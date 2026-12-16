import {
  canonicalize,
  diagnostic,
  humanResult,
  readStdin,
  result,
  stableJson,
} from './common.mjs'
import { resolve } from 'node:path'
import { inspectContract } from './contract.mjs'
import { materializeProviderWriteStates, normalizeProviderHookInput, providerHookIssueMessage } from './provider-hook-normalization.mjs'

const FAILING_OUTCOMES = new Set(['FAIL', 'BLOCK', 'ERROR'])
const failingDiagnostics = (items) => items.filter((item) => FAILING_OUTCOMES.has(item.outcome))

// BL-NEW-4(0.1.0-beta.167):合約在磁碟上不合規時,本 hook 原本一律擋 —— 連修正那份正本的寫入也擋(2026-12-15 錨例:
// providers.json 先加了 schema 還不認得的欄位,之後改 schema、改回 providers.json 的 Edit 全被 GOV-CONTRACT-001 擋,只能 git stash 解)。
// 改成:磁碟上不合規時,把這次寫入在記憶體裡套上去(materializeProviderWriteStates,不寫檔)再檢查一次合約 ——
//   寫入後合規 → 照一般流程判(寫生成檔照擋);
//   寫入後仍不合規,但不合規只減不增(每一種 ruleId / kind / 檔的條數都不多於寫入前、總數變少;schema 錯誤一條算 ajv 回報的筆數)→ 放行並附上剩下的;
//   其餘(沒變、變多、多出新的一種、讀不出寫入內容)→ 照擋,與改前相同(fail closed)。
function violationWeights(items) {
  const weights = new Map()
  for (const item of failingDiagnostics(items)) {
    const key = JSON.stringify([item.ruleId, item.evidence?.kind ?? '', item.evidence?.path ?? ''])
    const weight = Array.isArray(item.evidence?.actual) && item.evidence.actual.length ? item.evidence.actual.length : 1
    weights.set(key, (weights.get(key) || 0) + weight)
  }
  return weights
}

export function contractViolationsReduced(before, after) {
  const was = violationWeights(before)
  const now = violationWeights(after)
  let total = 0
  for (const [key, weight] of now) {
    if (weight > (was.get(key) || 0)) return false
    total += weight
  }
  let beforeTotal = 0
  for (const weight of was.values()) beforeTotal += weight
  return total < beforeTotal
}

async function inspectAfterWrite({ inspected, provider, input, options }) {
  const contract = inspected.contract
  const providerContract = contract?.providers?.find((item) => item.id === provider)
  if (!providerContract || !input || typeof input !== 'object' || Array.isArray(input)) return null
  let states
  try {
    const { mutation, issues } = normalizeProviderHookInput({ provider: providerContract, input, repoRoot: contract.repoRoot })
    if (!mutation || issues.length) return null
    const paths = [...new Set(mutation.operations.map((operation) => operation.path))]
    states = materializeProviderWriteStates({ repoRoot: contract.repoRoot, mutation, paths })
  } catch {
    return null
  }
  if (!states.length || states.some((state) => state.kind !== 'text' || typeof state.content !== 'string')) return null
  const sourceOverlay = new Map(states.map((state) => [resolve(contract.repoRoot, state.path), state.content]))
  return inspectContract({ ...options, verifySources: false, sourceOverlay })
}

export function normalizeProviderEvent(contract, providerId, input) {
  const provider = contract.providers.find((item) => item.id === providerId)
  if (!provider) return canonicalize({ provider: null, event: '', tool: '', operation: 'read', paths: [], blocked: true, evidence: [] })
  return canonicalize(normalizeProviderHookInput({ provider, input, repoRoot: contract.repoRoot }).normalized)
}

// diskOnlyContract 只給測試的對照組用(預設 false = 上面的「判套用這次寫入之後的合約」;CLI 與 runHookCli 都不傳,CLI 也解析不出這個鍵):
// true = 舊判法「磁碟上的合約不合規就一律擋」,用來重現錨例、證明判定表真的靠寫入後判法(改用參數,不改壞原始碼再載入)。
export async function evaluateHook({
  provider,
  input,
  repoRoot = process.cwd(),
  manifestPath,
  role,
  outputDirectory,
  lockFile,
  diskOnlyContract = false,
} = {}) {
  const options = { repoRoot, manifestPath, role, outputDirectory, lockFile }
  let inspected = await inspectContract({ ...options, verifySources: false })
  let diagnostics = [...inspected.diagnostics]
  if (!inspected.contract || failingDiagnostics(diagnostics).length) {
    if (diskOnlyContract) return { result: result('hook', diagnostics), exitCode: 2, normalized: null }
    const after = await inspectAfterWrite({ inspected, provider, input, options })
    const afterFailing = after?.contract ? failingDiagnostics(after.diagnostics) : null
    if (!afterFailing || (afterFailing.length && !contractViolationsReduced(diagnostics, after.diagnostics))) {
      return { result: result('hook', diagnostics), exitCode: 2, normalized: null }
    }
    // 寫入後合規,或不合規只減不增:用寫入後的合約續判;剩下的不合規照實附上(info,不擋),讓下一筆寫入接著修
    inspected = after
    diagnostics = [
      ...after.diagnostics.filter((item) => !FAILING_OUTCOMES.has(item.outcome)),
      ...afterFailing.map((item) => ({ ...item, severity: 'info', outcome: 'PASS', message: `Still failing after this write (fewer than before, so the write is allowed): ${item.message}` })),
    ]
  }
  const contract = inspected.contract
  const providerContract = contract.providers.find((item) => item.id === provider)
  if (!providerContract) {
    diagnostics.push(diagnostic({ ruleId: 'GOV-PROVIDER-001', severity: 'critical', kind: 'provider-unknown', path: provider || '', outcome: 'BLOCK', message: 'Hook provider is not registered.' }))
    return { result: result('hook', diagnostics), exitCode: 2, normalized: null }
  }
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    diagnostics.push(diagnostic({ ruleId: 'GOV-PROVIDER-001', severity: 'critical', kind: 'hook-input-invalid', path: provider, outcome: 'BLOCK', message: 'Hook input must be a JSON object.' }))
    return { result: result('hook', diagnostics), exitCode: providerContract.blockingExitCode || 2, normalized: null }
  }

  const hookInput = normalizeProviderHookInput({ provider: providerContract, input, repoRoot: contract.repoRoot })
  let normalized = canonicalize(hookInput.normalized)
  for (const issue of hookInput.issues) {
    diagnostics.push(diagnostic({
      ruleId: 'GOV-PROVIDER-001',
      severity: 'critical',
      ...issue.evidence,
      outcome: 'BLOCK',
      message: providerHookIssueMessage(issue),
    }))
  }
  if (normalized.operation === 'write') {
    const protectedPaths = [contract.lockFile, contract.outputDirectory]
    const generatedRule = contract.rules.find((rule) => rule.ruleId === 'GOV-GENERATED-001')
    for (const path of normalized.paths) {
      const protectedPath = protectedPaths.find((candidate) => path === candidate || path.startsWith(`${candidate}/`))
      if (!protectedPath) continue
      diagnostics.push(diagnostic({
        ruleId: generatedRule?.ruleId || 'GOV-GENERATED-001',
        severity: generatedRule?.severity || 'critical',
        kind: 'generated-artifact-write',
        path,
        expected: 'edit canonical source then regenerate',
        actual: normalized.tool || normalized.event,
        outcome: 'BLOCK',
        message: 'Direct writes to generated governance artifacts are blocked.',
      }))
    }
  }

  if (!diagnostics.length) diagnostics.push(diagnostic({ ruleId: 'GOV-GENERATED-001', severity: 'info', kind: 'hook-pass', path: normalized.paths.join(',') || '<none>', outcome: 'PASS', message: 'Normalized provider operation does not write a protected generated artifact.' }))
  const blocked = diagnostics.some((item) => ['BLOCK', 'FAIL', 'ERROR'].includes(item.outcome))
  const ordered = result('hook', diagnostics).diagnostics
  normalized = canonicalize({
    ...normalized,
    blocked,
    evidence: ordered
      .filter((item) => ['BLOCK', 'FAIL', 'ERROR'].includes(item.outcome))
      .map((item) => item.evidence),
  })
  const value = result('hook', diagnostics, { provider, normalized })
  return { result: value, exitCode: blocked ? (providerContract.blockingExitCode || 2) : 0, normalized }
}

export function nativeHookStreams(evaluated) {
  if (evaluated.exitCode === 0) return { stdout: '', stderr: '' }
  return { stdout: '', stderr: `${humanResult(evaluated.result)}\n` }
}

export async function runHookCli({ provider, repoRoot, manifestPath, role, outputDirectory, lockFile, json = false } = {}) {
  let input
  try {
    const raw = await readStdin()
    input = raw.trim() ? JSON.parse(raw) : {}
  } catch (error) {
    input = null
  }
  const evaluated = await evaluateHook({ provider, input, repoRoot, manifestPath, role, outputDirectory, lockFile })
  if (json) process.stdout.write(stableJson(evaluated.result))
  else {
    const streams = nativeHookStreams(evaluated)
    if (streams.stdout) process.stdout.write(streams.stdout)
    if (streams.stderr) process.stderr.write(streams.stderr)
  }
  process.exitCode = evaluated.exitCode
  return evaluated
}
