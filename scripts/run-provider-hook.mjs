#!/usr/bin/env node
// Provider transport adapter. It maps one provider event payload and legacy environment variables
// into the GOVERNANCE_* contract, then dispatches its registered canonical hook group in order.
// Policy remains in the hook corpus and hook-independent CI; this adapter never invents a rule.

import {
  accessSync,
  chmodSync,
  closeSync,
  constants as fsConstants,
  fchmodSync,
  fstatSync,
  fsyncSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readFileSync,
  readdirSync,
  readSync,
  realpathSync,
  rmSync,
  statSync,
  writeFileSync,
  writeSync,
} from 'node:fs'
import { spawn, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { tmpdir } from 'node:os'
import { dirname, isAbsolute, join, relative, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { TextDecoder } from 'node:util'
import { isContainedPath } from './lib/canonical-path-containment.mjs'
import {
  CLOSED_HOOK_TOOL_LABELS,
  materializeClosedHookToolProfile,
  resolveClosedPrivateRuntimeBase,
  runClosedGit,
} from './lib/closed-tool-execution.mjs'
import { compareUtf8Bytes } from '../packages/governance/src/canonical-order.mjs'
const CORPUS_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
// Resolved lazily and memoized. An unusable private runtime base (restricted or non-writable
// TMPDIR, which is common on containerized hosts) must surface through the fail-open handler
// declared below — one warning line, exit 0 — instead of throwing at module scope, where it
// escapes every protection and crashes the adapter before a single hook is dispatched.
let closedPrivateRuntimeBaseCache = null
const closedPrivateRuntimeBase = () => (
  closedPrivateRuntimeBaseCache ??= resolveClosedPrivateRuntimeBase()
)
// Hooks are write-time accelerators, not the trust boundary — final enforcement lives in
// the provider-neutral verifier, protected CI, and required checks. By default an adapter
// or infrastructure failure degrades to one warning line and skips the hook batch
// (fail-open, exit 0); a failure attributable to ONE hook (crash, timeout, malformed output, its own
// integrity marker, or a hook tool it actually invoked that is not installed) degrades only that hook,
// and the model is told, through the provider context channel, which checks did not run (never a
// silent pass). One exception is fail-closed even here: a PreToolUse hook whose job is to block
// (outputMode blocking / governance-context-or-block) that cannot run because a tool it needs is
// missing blocks the tool call when that call is one it exists to judge — otherwise a missing jq would
// silently switch the approval gate off. Read-only commands and installing the missing tool always pass
// (classifyBlindHookCall), so the gate can never lock the agent out of restoring it (G4 複核二).
// GOVERNANCE_HOOK_STRICT=1 (implied under NODE_ENV=test) restores the fail-closed integrity
// semantics, and the strict lane also keeps the sealed corpus, pinned tool profile, and
// transcript guards of the high-assurance deployment.
const hookStrictIntegrity = process.env.GOVERNANCE_HOOK_STRICT === '1'
  || process.env.NODE_ENV === 'test'
const sealedHookGuardsEnabled = process.env.GOVERNANCE_HOOK_SEALED_CORPUS === '1'
  || hookStrictIntegrity
const transcriptSnapshotRoots = new Set()
const hookCorpusSnapshotRoots = new Set()
const activeHookChildren = new Set()
// fail() 讀這三個值,宣告一律放在任何可能呼叫 fail / failIntegrity 的程式之前(含下方模組頂層載入契約的 try):
// 宣告在後面 = TDZ,一般模式本該「警告 + 放行 exit 0」卻拋 ReferenceError、exit 1(BL-768;同族 F3:payloadStopHookActive)。
// failureNoticeEvent:一般模式失敗通知走哪個 event 的 context(知道 event 後才設);providerStdoutCommitted:stdout 是否已開始輸出(再寫一筆 JSON 會壞)。
let failureNoticeEvent = null
let providerStdoutCommitted = false
// Stop payload 的 stop_hook_active(布林才算數;讀到 payload 之前一律 undefined → Stop 的通知只給 user 看,見 transport 註解)。
let payloadStopHookActive
const TRANSCRIPT_SNAPSHOT_ATTEMPTS = 3
const TRANSCRIPT_RETRY_BACKOFF_MS = 4
const TRANSCRIPT_TEST_TRANSITION_TIMEOUT_MS = 2000
const TRANSCRIPT_TEST_SIGNAL_TIMEOUT_MS = 2000
const MAX_PROVIDER_HOOK_INPUT_BYTES = 64 * 1024 * 1024
const MAX_PROVIDER_HOOK_CHILD_INPUT_BYTES = 16 * 1024 * 1024
const MAX_PROVIDER_HOOK_SESSION_IDENTIFIER_BYTES = 4096
const MAX_PROVIDER_HOOK_CWD_BYTES = 4096
const MAX_PROVIDER_HOOK_CHILD_OUTPUT_BYTES = 1024 * 1024
const MAX_PROVIDER_HOOK_CHANGED_FILE_COUNT = 256
const MAX_PROVIDER_HOOK_DESCRIPTOR_COUNT = 64
const MAX_PROVIDER_HOOK_INVOCATION_COUNT = 1024
const MAX_PROVIDER_HOOK_PATH_CANDIDATE_COUNT = 1024
const MAX_PROVIDER_HOOK_MUTATION_OPERATION_COUNT = 1024
const MAX_PROVIDER_HOOK_MUTATION_EDIT_COUNT = 1024
const MAX_PROVIDER_HOOK_PATCH_LINE_COUNT = 16_384
const MAX_PROVIDER_HOOK_PROPOSED_AFTER_IMAGE_BYTES = 16 * 1024 * 1024
const MAX_PROVIDER_HOOK_AGGREGATE_OUTPUT_BYTES = 8 * 1024 * 1024
const MAX_PROVIDER_HOOK_EMITTED_OUTPUT_BYTES = 8 * 1024 * 1024
const PROVIDER_HOOK_CHILD_TIMEOUT_MS = 45_000
const PROVIDER_HOOK_BATCH_RUNTIME_MS = 120_000
const PROVIDER_HOOK_SIGNAL_GRACE_MS = 150
const PROVIDER_HOOK_SIGNAL_KILL_WAIT_MS = 100
const MAX_HOOK_CORPUS_ENTRY_BYTES = 4 * 1024 * 1024
const MAX_HOOK_CORPUS_SNAPSHOT_BYTES = 64 * 1024 * 1024
const MAX_HOOK_CORPUS_SNAPSHOT_ENTRIES = 4096
const HOOK_CORPUS_TEST_RELEASE_TIMEOUT_MS = 2000
// Turn anchor (N47 ⑤, 2026-10-07): when the bounded tail holds no record of the user's own voice,
// the latest one is looked up in the bytes before the tail — at most this far back, in these steps.
const TRANSCRIPT_TURN_ANCHOR_SCAN_BYTES = 256 * 1024 * 1024
const TRANSCRIPT_TURN_ANCHOR_CHUNK_BYTES = 8 * 1024 * 1024
const AUTHORITY_DECISION_RECEIPT_CONTRACT_PATH = 'packages/governance/src/authority-decision-evidence.mjs'
const PYTHON_ISOLATED_HOOK_BOOTSTRAP = [
  'import os, runpy, sys',
  'target = os.path.realpath(sys.argv[1])',
  'sys.path.insert(0, os.path.dirname(target))',
  'sys.argv = [target]',
  'runpy.run_path(target, run_name="__main__")',
].join('\n')
const transcriptTestTransitionProbeEnabled = process.env.NODE_ENV === 'test'
  && process.argv.includes('--test-transcript-transition-probe')
// Same test-only probe, applied to every snapshot attempt instead of the first one only. A growing
// transcript is rejected (stable-required) only when every bounded attempt observes growth; with the
// single-shot probe the later attempts were unprobed, so a writer the scheduler delayed past one
// retry backoff handed the runner a legal quiescent cut and the "growing transcript ⇒ 70" test went
// green-or-red on scheduling (CI 2026-09-27 and 2026-10-13, M37). Mutually exclusive with the
// single-shot probe, whose poison tests need the retry after their one transition to run unprobed.
const transcriptTestTransitionProbeEveryAttempt = process.env.NODE_ENV === 'test'
  && process.argv.includes('--test-transcript-transition-probe-every-attempt')
const transcriptTestSignalProbeEnabled = process.env.NODE_ENV === 'test'
  && process.argv.includes('--test-transcript-snapshot-signal-probe')
const hookCorpusTestReleaseProbeEnabled = process.env.NODE_ENV === 'test'
  && process.argv.includes('--test-hook-corpus-snapshot-probe')
const providerHookBatchRuntimeLimitMs = process.env.NODE_ENV === 'test'
  && process.argv.includes('--test-short-batch-runtime')
  ? 750
  : PROVIDER_HOOK_BATCH_RUNTIME_MS
const providerHookBatchStartedAt = process.hrtime.bigint()
let providerHookBatchDeadline = null
const transcriptRetryClock = new Int32Array(new SharedArrayBuffer(4))
let transcriptTestTransitionProbeConsumed = false

function makePrivateTreeRemovable(root) {
  let info
  try {
    info = lstatSync(root)
  } catch {
    return
  }
  if (info.isSymbolicLink() || !info.isDirectory()) return
  try { chmodSync(root, 0o700) } catch {}
  let names = []
  try { names = readdirSync(root) } catch {}
  for (const name of names) {
    const child = join(root, name)
    let childInfo
    try { childInfo = lstatSync(child) } catch { continue }
    if (childInfo.isDirectory() && !childInfo.isSymbolicLink()) makePrivateTreeRemovable(child)
  }
}

function cleanupPrivateSnapshots() {
  for (const root of transcriptSnapshotRoots) {
    try {
      makePrivateTreeRemovable(root)
      rmSync(root, { recursive: true, force: true })
    } catch {}
    transcriptSnapshotRoots.delete(root)
  }
  for (const root of hookCorpusSnapshotRoots) {
    try {
      makePrivateTreeRemovable(root)
      rmSync(root, { recursive: true, force: true })
    } catch {}
    hookCorpusSnapshotRoots.delete(root)
  }
}

function signalChildTree(child, signal = 'SIGKILL') {
  if (!child || !Number.isSafeInteger(child.pid) || child.pid <= 0) return
  try {
    process.kill(-child.pid, signal)
  } catch {
    try { child.kill(signal) } catch {}
  }
}

function hookProcessGroupState(child) {
  if (!child || !Number.isSafeInteger(child.pid) || child.pid <= 0) return 'unverifiable:pid'
  try {
    process.kill(-child.pid, 0)
    return 'alive'
  } catch (error) {
    if (error?.code === 'ESRCH') return 'absent'
    return `unverifiable:${error?.code || 'UNKNOWN'}`
  }
}

function verifiedHookProcessGroupQuiescence(child) {
  if (!child || !Number.isSafeInteger(child.pid) || child.pid <= 0) return 'unverifiable:pid'
  const result = spawnSync('/bin/ps', ['-axo', 'pid=,pgid=,stat='], {
    encoding: 'utf8',
    env: { PATH: '/usr/bin:/bin', LC_ALL: 'C' },
    maxBuffer: 1024 * 1024,
    timeout: 1000,
  })
  if (result.error || result.status !== 0 || typeof result.stdout !== 'string') {
    return `unverifiable:ps:${result.error?.code || result.status || 'UNKNOWN'}`
  }
  const members = []
  for (const line of result.stdout.split('\n')) {
    if (!line.trim()) continue
    const match = line.match(/^\s*([0-9]+)\s+([0-9]+)\s+(\S+)\s*$/)
    if (!match) return 'unverifiable:ps-output'
    if (Number(match[2]) === child.pid) members.push({ pid: Number(match[1]), state: match[3] })
  }
  if (!members.length) return 'absent'
  return members.every((member) => member.state.startsWith('Z'))
    ? 'zombie-only'
    : `live:${members.map((member) => `${member.pid}:${member.state}`).join(',')}`
}

async function awaitHookProcessGroupExit(child, timeoutMs) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() <= deadline) {
    const state = hookProcessGroupState(child)
    if (state !== 'alive') return state
    await boundedDelay(Math.min(20, Math.max(1, deadline - Date.now())))
  }
  return hookProcessGroupState(child)
}

async function cleanupCompletedHookProcessGroup(child, hookName) {
  const initial = hookProcessGroupState(child)
  if (initial === 'absent') return
  if (initial === 'unverifiable:EPERM') {
    const quiescence = verifiedHookProcessGroupQuiescence(child)
    if (quiescence === 'absent' || quiescence === 'zombie-only') return
    // A denied read-only probe is not success. Continue into bounded TERM/KILL cleanup;
    // the final branch still requires a fresh absence or quiescence proof.
  }
  if (initial.startsWith('unverifiable:') && initial !== 'unverifiable:EPERM') {
    failIntegrity(`provider hook child process group cannot be verified after close:${hookName}:${initial}`)
  }
  try {
    process.kill(-child.pid, 'SIGTERM')
  } catch (error) {
    if (error?.code !== 'ESRCH') {
      failIntegrity(`provider hook child process group cannot receive SIGTERM:${hookName}:${error?.code || 'UNKNOWN'}`)
    }
    return
  }
  const afterTerm = await awaitHookProcessGroupExit(child, PROVIDER_HOOK_SIGNAL_GRACE_MS)
  if (afterTerm === 'absent') return
  if (afterTerm === 'unverifiable:EPERM') {
    const quiescence = verifiedHookProcessGroupQuiescence(child)
    if (quiescence === 'absent' || quiescence === 'zombie-only') return
    if (!quiescence.startsWith('unverifiable:')) {
      failIntegrity(`provider hook child process group remains live after SIGTERM:${hookName}:${afterTerm}:${quiescence}`)
    }
    // Some managed macOS sandboxes deny both signal-0 process-group probes and /bin/ps
    // inspection while still allowing the owner to signal the detached child group.
    // Never reinterpret EPERM as success: escalate to uncatchable SIGKILL, then require
    // a fresh absence/quiescence proof below.
  }
  if (afterTerm.startsWith('unverifiable:') && afterTerm !== 'unverifiable:EPERM') {
    failIntegrity(`provider hook child process group cannot be verified after SIGTERM:${hookName}:${afterTerm}`)
  }
  try {
    process.kill(-child.pid, 'SIGKILL')
  } catch (error) {
    if (error?.code !== 'ESRCH') {
      failIntegrity(`provider hook child process group cannot receive SIGKILL:${hookName}:${error?.code || 'UNKNOWN'}`)
    }
    return
  }
  const afterKill = await awaitHookProcessGroupExit(child, PROVIDER_HOOK_SIGNAL_KILL_WAIT_MS)
  if (afterKill === 'absent') return
  const quiescence = verifiedHookProcessGroupQuiescence(child)
  if (quiescence === 'absent' || quiescence === 'zombie-only') return
  failIntegrity(`provider hook child process group survived bounded cleanup:${hookName}:${afterKill}:${quiescence}`)
}

function terminateActiveHookChildren(signal = 'SIGKILL') {
  for (const child of activeHookChildren) signalChildTree(child, signal)
}

const boundedDelay = (milliseconds) => new Promise((accept) => {
  setTimeout(accept, milliseconds)
})

let signalShutdownStarted = false
async function shutdownForSignal(signal, exitCode) {
  if (signalShutdownStarted) return
  signalShutdownStarted = true
  if (providerHookBatchDeadline) clearTimeout(providerHookBatchDeadline)
  const children = [...activeHookChildren]
  for (const child of children) signalChildTree(child, signal)
  if (children.length) {
    await boundedDelay(PROVIDER_HOOK_SIGNAL_GRACE_MS)
    for (const child of children) signalChildTree(child, 'SIGKILL')
    await boundedDelay(PROVIDER_HOOK_SIGNAL_KILL_WAIT_MS)
  }
  cleanupPrivateSnapshots()
  process.exit(exitCode)
}

process.once('exit', cleanupPrivateSnapshots)
process.once('SIGINT', () => { void shutdownForSignal('SIGTERM', 130) })
process.once('SIGTERM', () => { void shutdownForSignal('SIGTERM', 143) })

function containedCanonicalPath(repositoryPath, label) {
  const absolute = resolve(CORPUS_ROOT, repositoryPath)
  const rel = relative(CORPUS_ROOT, absolute)
  if (!rel || rel === '..' || rel.startsWith(`..${process.platform === 'win32' ? '\\' : '/'}`) || isAbsolute(rel)) {
    throw new Error(`${label} escapes the repository root`)
  }
  let cursor = CORPUS_ROOT
  for (const segment of rel.split(/[\\/]/).filter(Boolean)) {
    cursor = join(cursor, segment)
    if (!existsSync(cursor)) break
    if (lstatSync(cursor).isSymbolicLink()) throw new Error(`${label} crosses a symbolic link:${relative(CORPUS_ROOT, cursor)}`)
  }
  return absolute
}

// ── 入口前段的兩個早退(2026-11-26,gate-census C 組判定 B1 與 log_governance_fires)──────────────────
// 只在一般模式(非 strict)的批次派工生效,而且都在載入任何治理模組、複製 hook 語料快照之前判斷 —— 省下的是
// 入口自己的成本,不碰任何一支 hook 的判準。strict / CI lane 照舊走完整流程(改到 repo 外照舊拒絕)。
// (1) 改的檔不在任何 git 工作樹或 git 目錄裡(scratch 筆記、研究檔)→ 沒有東西要檢查,靜默結束。判準是
//     「往上找得到 .git 嗎」,不是路徑字串:別的 repo(例:work-management)找得到 .git,照舊走完整流程、
//     「改到 repo 外」的通知照送;本專案的另一份副本也找得到,交給後段的副本改根(siblingCheckoutRoot)。
// (2) 這一群只登記 activation telemetry-opt-in 的 hook(registrations.json 是哪些 hook 屬於這類的唯一住處,
//     provider-runtime-contract 限定只能標在 outputMode diagnostic 上),而遙測沒開 → 結束。
const earlyBatchSelection = !hookStrictIntegrity
  && argumentValues('--hook').length === 0
  && argumentValues('--authority-decision').length === 0
  && argumentValues('--event').length === 1
  && argumentValues('--group').length === 1
const FILE_WRITE_TOOLS = new Set(['Write', 'Edit', 'MultiEdit', 'NotebookEdit'])
let preReadProviderInput = null

async function readProviderHookInput() {
  const chunks = []
  let bytes = 0
  for await (const chunk of process.stdin) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
    bytes += buffer.length
    if (bytes > MAX_PROVIDER_HOOK_INPUT_BYTES) return { chunks: [], bytes, overflow: true }
    chunks.push(buffer)
  }
  return { chunks, bytes, overflow: false }
}

function parsedPreReadPayload() {
  if (!preReadProviderInput || preReadProviderInput.overflow) return null
  try {
    const value = JSON.parse(Buffer.concat(preReadProviderInput.chunks, preReadProviderInput.bytes).toString('utf8') || '{}')
    return value && typeof value === 'object' && !Array.isArray(value) ? value : null
  } catch {
    return null
  }
}

// 檔案寫入工具(Claude 形狀)帶的絕對路徑;其他工具、相對路徑、形狀不對一律回空 = 不做早退與改根。
function absoluteWriteTargets(payload) {
  if (!payload || !FILE_WRITE_TOOLS.has(payload.tool_name)) return []
  const toolInput = payload.tool_input
  if (!toolInput || typeof toolInput !== 'object' || Array.isArray(toolInput)) return []
  const value = toolInput.file_path ?? toolInput.notebook_path
  if (typeof value !== 'string' || !isAbsolute(value) || value.includes('\0')) return []
  return [value]
}

function nearestExistingDirectory(path) {
  let cursor = resolve(path)
  for (;;) {
    try {
      if (statSync(cursor).isDirectory()) return realpathSync(cursor)
    } catch (error) {
      if (error?.code !== 'ENOENT' && error?.code !== 'ENOTDIR') return null
    }
    const parent = dirname(cursor)
    if (parent === cursor) return null
    cursor = parent
  }
}

// 往上任何一層是 .git 本身、或底下有 .git(目錄 = 一般 checkout;檔案 = worktree / submodule)→ 在 git 裡。
// 讀不到(權限等)一律當成「可能在」,交給完整流程。
function insideAnyGitCheckout(directory) {
  let cursor = directory
  for (;;) {
    if (cursor.split(/[\\/]/).pop() === '.git') return true
    try {
      lstatSync(join(cursor, '.git'))
      return true
    } catch (error) {
      if (error?.code !== 'ENOENT' && error?.code !== 'ENOTDIR') return true
    }
    const parent = dirname(cursor)
    if (parent === cursor) return false
    cursor = parent
  }
}

async function telemetryOnlyGroupWhileTelemetryOff() {
  if (process.env.GOVERNANCE_TELEMETRY_OPT_IN === '1' && process.env.GOVERNANCE_READ_ONLY !== '1') return false
  try {
    const rawRegistry = JSON.parse(readFileSync(
      containedCanonicalPath('packages/governance/canonical/providers.json', 'provider registry'),
      'utf8',
    ))
    const rawRegistrations = JSON.parse(readFileSync(
      containedCanonicalPath(rawRegistry.canonical.hookRegistrations, 'provider hook registrations'),
      'utf8',
    ))
    const event = argumentValues('--event')[0]
    let group = rawRegistrations.hooks?.[event]?.[Number(argumentValues('--group')[0])]
    // 設定帶穩定 id 時照 id 找群組(B2,同 resolveRequestedGroupIndex);找不到就不早退,交給後段送「沒登記」通知。
    const groupIds = argumentValues('--group-id')
    if (groupIds.length) {
      const { providerHookGroupId } = await import('./lib/provider-hook-output-transport.mjs')
      const matches = (rawRegistrations.hooks?.[event] || []).filter((candidate) =>
        providerHookGroupId(event, candidate) === groupIds[0])
      group = matches.length === 1 ? matches[0] : null
    }
    return Array.isArray(group?.hooks) && group.hooks.length > 0
      && group.hooks.every((descriptor) => descriptor?.activation === 'telemetry-opt-in'
        && descriptor?.outputMode === 'diagnostic')
  } catch {
    return false
  }
}

if (earlyBatchSelection) {
  preReadProviderInput = await readProviderHookInput()
  if (await telemetryOnlyGroupWhileTelemetryOff()) process.exit(0)
  const earlyTargets = absoluteWriteTargets(parsedPreReadPayload())
  if (earlyTargets.length && earlyTargets.every((target) => {
    const directory = nearestExistingDirectory(target)
    return directory !== null && !insideAnyGitCheckout(directory)
  })) process.exit(0)
}

let registry
let registrations
let hasUsableVersionedTranscript
let normalizeProviderHookInput
let providerHookIssueMessage
let formatProviderHookContext
let formatProviderStopDecision
let interpretProviderHookChildResult
let classifyProviderHookChildFailure
let classifyBlindHookCall
let buildProviderHookStdinInvocation
let sanitizeProviderHookEnvironment
let providerHookExecutablePath
let materializeProviderWriteStates
let resolveProviderHookEligibility
let validateHookRegistrations
let validateProviderRegistryDocument
try {
  // Keep every repository-owned import behind this boundary. Contract modules compile their
  // JSON Schemas during initialization; missing, tampered, symlinked, or Ajv-invalid schemas must
  // therefore produce the hook blocking code (2), never Node's ordinary import failure code (1).
  let validators
  try {
    validators = await import('./lib/provider-contract-validation.mjs')
  } catch (error) {
    // A clean Claude/Codex plugin cache intentionally has no repository node_modules. Only the
    // missing Ajv package may select the dependency-free runtime guard; missing/tampered corpus
    // modules remain a hard bootstrap failure.
    if (error?.code !== 'ERR_MODULE_NOT_FOUND' || !String(error.message).includes("package 'ajv'")) throw error
    validators = await import('./lib/provider-runtime-validation.mjs')
  }
  const {
    hasUsableVersionedTranscript: usableVersionedTranscript,
    validateHookRegistrations: hookRegistrationValidator,
    validateProviderRegistryDocument: providerRegistryValidator,
  } = validators
  hasUsableVersionedTranscript = usableVersionedTranscript
  validateHookRegistrations = hookRegistrationValidator
  validateProviderRegistryDocument = providerRegistryValidator
  if (typeof hasUsableVersionedTranscript !== 'function') throw new TypeError('provider transcript contract guard is invalid')
  if (typeof validateHookRegistrations !== 'function'
    || typeof validateProviderRegistryDocument !== 'function') {
    throw new TypeError('provider registry validators are invalid')
  }
  const outputTransport = await import('./lib/provider-hook-output-transport.mjs')
  buildProviderHookStdinInvocation = outputTransport.buildProviderHookStdinInvocation
  sanitizeProviderHookEnvironment = outputTransport.sanitizeProviderHookEnvironment
  providerHookExecutablePath = outputTransport.providerHookOutputContract?.executablePath
  formatProviderHookContext = outputTransport.formatProviderHookContext
  formatProviderStopDecision = outputTransport.formatProviderStopDecision
  interpretProviderHookChildResult = outputTransport.interpretProviderHookChildResult
  classifyProviderHookChildFailure = outputTransport.classifyProviderHookChildFailure
  classifyBlindHookCall = outputTransport.classifyBlindHookCall
  if (typeof buildProviderHookStdinInvocation !== 'function'
    || typeof sanitizeProviderHookEnvironment !== 'function'
    || typeof formatProviderHookContext !== 'function'
    || typeof formatProviderStopDecision !== 'function'
    || typeof interpretProviderHookChildResult !== 'function'
    || typeof classifyProviderHookChildFailure !== 'function'
    || typeof classifyBlindHookCall !== 'function'
    || typeof providerHookExecutablePath !== 'string'
    || !providerHookExecutablePath) {
    throw new TypeError('provider hook output transport exports are invalid')
  }
  const reviewBindingPath = containedCanonicalPath('packages/governance/src/provider-review-binding.mjs', 'provider review binding resolver')
  const reviewBinding = await import(pathToFileURL(reviewBindingPath).href)
  resolveProviderHookEligibility = reviewBinding.resolveProviderHookEligibility
  if (typeof resolveProviderHookEligibility !== 'function') {
    throw new TypeError('provider review binding resolver exports are invalid')
  }
  const normalizerPath = containedCanonicalPath('packages/governance/src/provider-hook-normalization.mjs', 'provider hook normalizer')
  const normalizer = await import(pathToFileURL(normalizerPath).href)
  normalizeProviderHookInput = normalizer.normalizeProviderHookInput
  providerHookIssueMessage = normalizer.providerHookIssueMessage
  materializeProviderWriteStates = normalizer.materializeProviderWriteStates
  if (typeof normalizeProviderHookInput !== 'function'
    || typeof providerHookIssueMessage !== 'function'
    || typeof materializeProviderWriteStates !== 'function') {
    throw new TypeError('provider hook normalizer exports are invalid')
  }
  const registryPath = containedCanonicalPath('packages/governance/canonical/providers.json', 'provider registry')
  registry = validateProviderRegistryDocument(JSON.parse(readFileSync(registryPath, 'utf8')))
  const registrationsPath = containedCanonicalPath(registry.canonical.hookRegistrations, 'provider hook registrations')
  registrations = validateHookRegistrations(JSON.parse(readFileSync(registrationsPath, 'utf8')))
} catch (error) {
  failIntegrity(`provider hook adapter blocked:invalid canonical provider contract:${error.message}`)
}

function argumentValues(name) {
  const values = []
  for (let index = 0; index < process.argv.length; index += 1) {
    if (process.argv[index] === name) values.push(process.argv[index + 1] ?? null)
  }
  return values
}

function writeStderrRecord(text) {
  const record = Buffer.from(`${text}\n`, 'utf8')
  let offset = 0
  try {
    while (offset < record.length) {
      const count = writeSync(2, record, offset, record.length - offset)
      if (count <= 0) break
      offset += count
    }
  } catch {}
}

function warnDegraded(message) {
  writeStderrRecord(`GOVERNANCE_WARNING: ${String(message).slice(0, 900)}`)
}

// fail() 讀的三個 let(failureNoticeEvent / providerStdoutCommitted / payloadStopHookActive)宣告在檔頭(activeHookChildren 旁),
// 不在這裡:模組頂層 try(載入 canonical 契約)失敗就呼叫 failIntegrity → fail,宣告在 try 之後會撞 TDZ(BL-768)。

function fail(message) {
  const rawDetail = String(message).startsWith('GOVERNANCE_INTEGRITY:')
    ? String(message)
    : `GOVERNANCE_INTEGRITY: ${message}`
  // Fatal diagnostics must not depend on an asynchronous stream flush followed by process.exit().
  // Keep the record below a small fixed pipe write and write fd 2 synchronously.
  const detail = rawDetail.length > 900
    ? `${rawDetail.slice(0, 900)}...[truncated]`
    : rawDetail
  terminateActiveHookChildren('SIGKILL')
  cleanupPrivateSnapshots()
  if (!hookStrictIntegrity) {
    const reason = detail.replace(/^GOVERNANCE_INTEGRITY: /, '')
    writeStderrRecord(`GOVERNANCE_WARNING: hooks skipped (fail-open): ${reason}`)
    recordAdapterFailure('entry-error', reason)
    // stderr alone is invisible to the model on exit 0 (N34 複核):the skipped batch is also announced
    // through the provider context channel, unless batch output has already started on stdout.
    if (failureNoticeEvent && !providerStdoutCommitted) {
      emitGovernanceNotice(
        failureNoticeEvent,
        `⚠️ 治理檢查這次整批沒有執行(執行入口出錯,依一般模式放行):${reason.slice(0, 600).replace(/。$/, '')}。`
          + '這一批 hook 的檢查等於沒做,不能當成「檢查通過」。',
        { stderr: false },
      )
    }
    process.exit(0)
  }
  writeStderrRecord(detail)
  process.exit(70)
}

function failIntegrity(message) {
  fail(message)
}

// BL-337:一般模式下「檢查等於沒做」照實記一筆 —— 改前只在當次 context 提醒,沒有任何統計讀得到發生幾次。
// 兩種:entry-error(入口出錯、整批放行,fail())與 hook-degraded(一支 hook 沒跑完、只降級它自己,recordDegradedHook)。
// 寫在 PROJECT_ROOT(還沒解析就用 cwd)的 <git 共用目錄>/governance-runtime/adapter-failures/<UTC 日期>.jsonl,一行一次
//(功能狀態,不看遙測開關;一行遠小於 PIPE_BUF,同時多個入口追加不會交錯)。讀者 = scripts/lib/defense-health.mjs
// readAdapterFailures(release:status「防線健康」);目錄名與欄位兩邊要一致(packages/governance/test/plugin-hook-runtime.test.mjs「BL-337」斷言)。
// 唯讀模式(CI replay / hooks:test)不寫;記不下來只吞掉,不改變放行結果(寫入失敗不得讓一般模式變成擋)。
function recordAdapterFailure(kind, reason) {
  if (process.env.GOVERNANCE_READ_ONLY === '1') return
  try {
    let root = null
    try { root = PROJECT_ROOT } catch {}
    // 共用 git 目錄(同一個 clone 的各 worktree 寫同一處;release:status 在哪個 worktree 跑都讀得到)
    const gitDirectory = gitOutput(root || process.cwd(), ['rev-parse', '--path-format=absolute', '--git-common-dir']).trim()
    if (!gitDirectory) return
    const runtime = resolve(realpathSync(gitDirectory), 'governance-runtime')
    const directory = resolve(runtime, 'adapter-failures')
    for (const segment of [runtime, directory]) {
      try {
        if (lstatSync(segment).isSymbolicLink()) return
      } catch {}
    }
    mkdirSync(directory, { recursive: true, mode: 0o700 })
    const at = new Date().toISOString()
    const file = resolve(directory, `${at.slice(0, 10)}.jsonl`)
    try {
      if (lstatSync(file).isSymbolicLink()) return
    } catch {}
    const text = String(reason)
    const cause = text.replace(/^provider hook adapter blocked:/, '').split(':')[0].slice(0, 80)
    let event = null
    try { event = failureNoticeEvent } catch {}
    const record = Buffer.from(`${JSON.stringify({ at, kind, cause, event, reason: text.slice(0, 300) })}\n`, 'utf8')
    const descriptor = openSync(file, 'a', 0o600)
    try {
      writeSync(descriptor, record)
    } finally {
      closeSync(descriptor)
    }
  } catch {}
}


const unexpectedFailureDetail = (error) => {
  const code = typeof error?.code === 'string' ? error.code : error?.name || 'UNKNOWN'
  const message = typeof error?.message === 'string' ? error.message.trim().slice(0, 1000) : ''
  return `${code}${message ? `:${message}` : ''}`
}
process.on('uncaughtException', (error) => {
  failIntegrity(`provider hook adapter internal failure:${unexpectedFailureDetail(error)}`)
})
process.on('unhandledRejection', (error) => {
  failIntegrity(`provider hook adapter internal rejection:${unexpectedFailureDetail(error)}`)
})

function providerHookBatchElapsedMs() {
  return Number(process.hrtime.bigint() - providerHookBatchStartedAt) / 1_000_000
}

function remainingProviderHookBatchMs(label) {
  const remaining = providerHookBatchRuntimeLimitMs - providerHookBatchElapsedMs()
  if (remaining <= 0) {
    failIntegrity(`provider hook batch exceeded ${providerHookBatchRuntimeLimitMs}ms:${label}`)
  }
  return Math.max(1, Math.floor(remaining))
}

providerHookBatchDeadline = setTimeout(() => {
  failIntegrity(`provider hook batch exceeded ${providerHookBatchRuntimeLimitMs}ms:deadline`)
}, Math.max(1, providerHookBatchRuntimeLimitMs - providerHookBatchElapsedMs()))
providerHookBatchDeadline.unref?.()

function assertNoExistingSymlink(root, target, label) {
  const absoluteRoot = resolve(root)
  const absoluteTarget = resolve(target)
  if (!isContainedPath(absoluteRoot, absoluteTarget, { allowRoot: true })) {
    fail(`provider hook adapter blocked:${label} escapes its trusted root`)
  }
  const rel = relative(absoluteRoot, absoluteTarget)
  let cursor = absoluteRoot
  if (existsSync(cursor) && lstatSync(cursor).isSymbolicLink()) {
    fail(`provider hook adapter blocked:${label} crosses a symbolic link:${cursor}`)
  }
  for (const segment of rel.split(/[\\/]/).filter(Boolean)) {
    cursor = join(cursor, segment)
    if (!existsSync(cursor)) break
    if (lstatSync(cursor).isSymbolicLink()) fail(`provider hook adapter blocked:${label} crosses a symbolic link:${relative(absoluteRoot, cursor)}`)
  }
}

function canonicalRepositoryRelativePath(repositoryPath, label) {
  const absolute = containedCanonicalPath(repositoryPath, label)
  const normalized = relative(CORPUS_ROOT, absolute).split(/[\\/]/).join('/')
  if (!normalized
    || normalized.includes('\0')
    || normalized.split('/').some((segment) => !segment || segment === '.' || segment === '..')) {
    failIntegrity(`provider hook adapter blocked:${label} has an unsafe repository path`)
  }
  return normalized
}

function sameCorpusEntryMetadata(left, right) {
  return [
    'dev',
    'ino',
    'mode',
    'nlink',
    'size',
    'mtimeNs',
    'ctimeNs',
  ].every((key) => left[key] === right[key])
}

function enumerateCanonicalCorpusPath(repositoryPath, entries, traversal) {
  traversal.visited += 1
  if (traversal.visited > MAX_HOOK_CORPUS_SNAPSHOT_ENTRIES) {
    failIntegrity(`provider hook corpus traversal exceeds ${MAX_HOOK_CORPUS_SNAPSHOT_ENTRIES} entries`)
  }
  const normalized = canonicalRepositoryRelativePath(repositoryPath, 'hook corpus authority path')
  const absolute = resolve(CORPUS_ROOT, normalized)
  let info
  try {
    info = lstatSync(absolute, { bigint: true })
  } catch (error) {
    failIntegrity(`provider hook corpus authority path is unavailable:${normalized}:${error.code || error.message}`)
  }
  if (info.isSymbolicLink()) {
    failIntegrity(`provider hook corpus authority path crosses a symbolic link:${normalized}`)
  }
  if (info.isFile()) {
    if (info.nlink !== 1n) {
      failIntegrity(`provider hook corpus entry is aliased:${normalized}`)
    }
    entries.add(normalized)
    return
  }
  if (!info.isDirectory()) {
    failIntegrity(`provider hook corpus authority path has an unsupported type:${normalized}`)
  }
  let children
  try {
    children = readdirSync(absolute).sort(compareUtf8Bytes)
  } catch (error) {
    failIntegrity(`provider hook corpus directory cannot be enumerated:${normalized}:${error.code || error.message}`)
  }
  for (const child of children) {
    enumerateCanonicalCorpusPath(`${normalized}/${child}`, entries, traversal)
  }
}

function hookCorpusAuthorityPaths(canonicalRegistry) {
  const roots = canonicalRegistry?.canonical?.roots
  if (!roots || typeof roots !== 'object' || Array.isArray(roots)) {
    failIntegrity('provider hook corpus canonical roots are unavailable')
  }
  const paths = [
    'AGENTS.md',
    AUTHORITY_DECISION_RECEIPT_CONTRACT_PATH,
    roots.hooks,
    roots.references,
    roots.rules,
    roots.skills,
    'packages/governance/canonical/providers.json',
    'packages/design-system/src/tokens/utility-registry.json',
    // check_consumer_code_quality.sh 的「已移除名字」段(lib/_ds_removed_names.sh)在 DS 作者角色讀帳本並用
    // 唯一實作當場投影;少了這兩個檔,外掛路徑上每次寫消費端程式都會因儀器失效被擋(2026-11-16 CI 7029f58f)。
    'packages/design-system/ds-changes.json',
    'packages/design-system/tools/changes/ledger.mjs',
    // stop_self_audit.sh Mechanism 13(lib/ask-route.mjs)從 corpus 讀發版同意的 gate;少了這個檔,密封語料模式
    // (GOVERNANCE_HOOK_SEALED_CORPUS=1 / STRICT / NODE_ENV=test)每次 Stop 都回 70,整支 stop_self_audit 降級(2026-11-21 WP-06)。
    'infra/governance/release-workflow.json',
    // check_bash_command_shape.sh 拿 provider deny 清單做「照動作意思」的比對(hooks/lib/_deny_norm.py);密封語料模式
    // 少了這個檔就每次 Bash 都報「沒比對」(2026-11-21 PROC-H)。
    'packages/design-system/ds-canonical/adapters/claude-settings-base.json',
    // check_propose_without_benchmark.sh 的問句提醒「一題只答一次」用這支問句判準(它讀上面的 release-workflow.json);
    // 密封模式少了它,每則 prompt 都會報「問句判斷沒有跑成」(2026-11-21 PROC-H)。
    'scripts/lib/release-consent-language.mjs',
    // BL-733: the native consumer-quality hook imports the batch rule from this snapshot.
    'scripts/lint-ds-internal-imports.mjs',
    'scripts/lib/consumer-output-roots.mjs',
    'scripts/lib/source-comments.mjs',
    // 上一支判「是不是被直接執行」改用 direct-run.mjs 的 isDirectRun(BL-325),direct-run.mjs 再 import 瀏覽器閘標記檔;
    // 兩支不在密封語料裡,上一支在密封模式一載入就失敗、輸出空白,一樣每則 prompt 都報「問句判斷沒有跑成」(0.1.0-beta.162 CI)。
    // 本清單裡的 .mjs 用相對路徑 import 的檔都要在清單裡;這一條由 provider-adapter-generator.test.mjs「bounded tail from large transcripts」
    // 那題的 'Hi' 一格守(測試檔頭設 GOVERNANCE_HOOK_STRICT=1 → 密封模式;漏一支 → 印「問句判斷沒有跑成」→ 紅)。
    'scripts/lib/direct-run.mjs',
    'scripts/lib/browser-gate-markers.mjs',
  ]
  if (paths.some((value) => typeof value !== 'string' || !value)) {
    failIntegrity('provider hook corpus authority path declaration is invalid')
  }
  return [...new Set(paths)]
}

function canonicalHookCorpusFiles(canonicalRegistry) {
  const entries = new Set()
  const traversal = { visited: 0 }
  for (const authorityPath of hookCorpusAuthorityPaths(canonicalRegistry)) {
    enumerateCanonicalCorpusPath(authorityPath, entries, traversal)
    if (entries.size > MAX_HOOK_CORPUS_SNAPSHOT_ENTRIES) {
      failIntegrity(`provider hook corpus exceeds ${MAX_HOOK_CORPUS_SNAPSHOT_ENTRIES} entries`)
    }
  }
  return [...entries].sort(compareUtf8Bytes)
}

function readAuthenticatedHookCorpusEntry(repositoryPath) {
  const absolute = resolve(CORPUS_ROOT, repositoryPath)
  let pathBefore
  let handle = null
  try {
    pathBefore = lstatSync(absolute, { bigint: true })
    if (pathBefore.isSymbolicLink()
      || !pathBefore.isFile()
      || pathBefore.nlink !== 1n
      || pathBefore.size > BigInt(MAX_HOOK_CORPUS_ENTRY_BYTES)
      || pathBefore.size > BigInt(Number.MAX_SAFE_INTEGER)
      || realpathSync(absolute) !== absolute) {
      failIntegrity(`provider hook corpus entry is unsafe or exceeds ${MAX_HOOK_CORPUS_ENTRY_BYTES} bytes:${repositoryPath}`)
    }
    const noFollow = typeof fsConstants.O_NOFOLLOW === 'number' ? fsConstants.O_NOFOLLOW : 0
    handle = openSync(absolute, fsConstants.O_RDONLY | noFollow)
    const opened = fstatSync(handle, { bigint: true })
    if (!opened.isFile() || opened.nlink !== 1n || !sameCorpusEntryMetadata(pathBefore, opened)) {
      failIntegrity(`provider hook corpus entry changed while being opened:${repositoryPath}`)
    }
    const body = Buffer.alloc(Number(opened.size))
    let offset = 0
    while (offset < body.length) {
      const count = readSync(handle, body, offset, body.length - offset, offset)
      if (count <= 0) {
        failIntegrity(`provider hook corpus entry changed while being read:${repositoryPath}`)
      }
      offset += count
    }
    const openedAfter = fstatSync(handle, { bigint: true })
    const pathAfter = lstatSync(absolute, { bigint: true })
    if (!sameCorpusEntryMetadata(opened, openedAfter)
      || !sameCorpusEntryMetadata(opened, pathAfter)
      || pathAfter.isSymbolicLink()
      || realpathSync(absolute) !== absolute) {
      failIntegrity(`provider hook corpus entry changed during authentication:${repositoryPath}`)
    }
    return Object.freeze({
      body,
      metadata: opened,
      path: repositoryPath,
      sha256: createHash('sha256').update(body).digest('hex'),
    })
  } catch (error) {
    if (String(error?.message || '').startsWith('GOVERNANCE_INTEGRITY:')) throw error
    failIntegrity(`provider hook corpus entry cannot be authenticated:${repositoryPath}:${error.code || error.message}`)
  } finally {
    if (handle !== null) {
      try { closeSync(handle) } catch {}
    }
  }
}

function writePrivateHookCorpusEntry(snapshotRoot, entry) {
  const target = resolve(snapshotRoot, entry.path)
  if (!isContainedPath(snapshotRoot, target)) {
    failIntegrity(`provider hook snapshot entry escapes its private root:${entry.path}`)
  }
  const parent = dirname(target)
  mkdirSync(parent, { recursive: true, mode: 0o700 })
  chmodSync(parent, 0o700)
  const noFollow = typeof fsConstants.O_NOFOLLOW === 'number' ? fsConstants.O_NOFOLLOW : 0
  let handle = null
  try {
    handle = openSync(
      target,
      fsConstants.O_WRONLY | fsConstants.O_CREAT | fsConstants.O_EXCL | noFollow,
      0o400,
    )
    let offset = 0
    while (offset < entry.body.length) {
      const count = writeSync(handle, entry.body, offset, entry.body.length - offset, offset)
      if (count <= 0) {
        failIntegrity(`provider hook snapshot write did not advance:${entry.path}`)
      }
      offset += count
    }
    fchmodSync(handle, 0o400)
  } catch (error) {
    if (String(error?.message || '').startsWith('GOVERNANCE_INTEGRITY:')) throw error
    failIntegrity(`provider hook snapshot entry could not be written:${entry.path}:${error.code || error.message}`)
  } finally {
    if (handle !== null) {
      try { closeSync(handle) } catch {}
    }
  }
  const snapshotInfo = lstatSync(target, { bigint: true })
  const snapshotBody = readFileSync(target)
  if (snapshotInfo.isSymbolicLink()
    || !snapshotInfo.isFile()
    || snapshotInfo.nlink !== 1n
    || snapshotInfo.size !== BigInt(entry.body.length)
    || (snapshotInfo.mode & 0o277n) !== 0n
    || realpathSync(target) !== target
    || createHash('sha256').update(snapshotBody).digest('hex') !== entry.sha256) {
    failIntegrity(`provider hook snapshot readback differs from authenticated source:${entry.path}`)
  }
}

function sealPrivateHookCorpusDirectories(snapshotRoot, current = snapshotRoot) {
  for (const name of readdirSync(current)) {
    const child = join(current, name)
    const info = lstatSync(child)
    if (info.isDirectory() && !info.isSymbolicLink()) {
      sealPrivateHookCorpusDirectories(snapshotRoot, child)
    }
  }
  chmodSync(current, 0o500)
}

function createAuthenticatedHookCorpusSnapshot(canonicalRegistry) {
  if (!sealedHookGuardsEnabled) {
    // Ordinary path: hooks run from the live repository corpus; no snapshot, no re-hash.
    return Object.freeze({ root: CORPUS_ROOT, sha256: 'unsealed' })
  }
  remainingProviderHookBatchMs('hook-corpus-snapshot-start')
  const filesBefore = canonicalHookCorpusFiles(canonicalRegistry)
  const authenticated = []
  let totalBytes = 0
  for (const file of filesBefore) {
    const entry = readAuthenticatedHookCorpusEntry(file)
    totalBytes += entry.body.length
    if (totalBytes > MAX_HOOK_CORPUS_SNAPSHOT_BYTES) {
      failIntegrity(`provider hook corpus exceeds ${MAX_HOOK_CORPUS_SNAPSHOT_BYTES} bytes`)
    }
    authenticated.push(entry)
  }
  const filesAfter = canonicalHookCorpusFiles(canonicalRegistry)
  if (filesAfter.length !== filesBefore.length
    || filesAfter.some((file, index) => file !== filesBefore[index])) {
    failIntegrity('provider hook corpus inventory changed during authentication')
  }
  for (const entry of authenticated) {
    const closingRead = readAuthenticatedHookCorpusEntry(entry.path)
    if (closingRead.sha256 !== entry.sha256) {
      failIntegrity(`provider hook corpus entry bytes changed during closed inventory authentication:${entry.path}`)
    }
  }

  let snapshotRoot = ''
  try {
    snapshotRoot = realpathSync(mkdtempSync(join(closedPrivateRuntimeBase(),'governance-hook-corpus-')))
    hookCorpusSnapshotRoots.add(snapshotRoot)
    chmodSync(snapshotRoot, 0o700)
    for (const entry of authenticated) writePrivateHookCorpusEntry(snapshotRoot, entry)
    sealPrivateHookCorpusDirectories(snapshotRoot)
    const digest = createHash('sha256')
    for (const entry of authenticated) {
      digest.update(entry.path)
      digest.update('\0')
      digest.update(entry.sha256)
      digest.update('\n')
    }
    remainingProviderHookBatchMs('hook-corpus-snapshot-complete')
    return Object.freeze({
      root: snapshotRoot,
      sha256: digest.digest('hex'),
    })
  } catch (error) {
    if (snapshotRoot) {
      hookCorpusSnapshotRoots.delete(snapshotRoot)
      try {
        makePrivateTreeRemovable(snapshotRoot)
        rmSync(snapshotRoot, { recursive: true, force: true })
      } catch {}
    }
    if (String(error?.message || '').startsWith('GOVERNANCE_INTEGRITY:')) throw error
    failIntegrity(`provider hook corpus snapshot failed:${error.code || error.message}`)
  }
}

async function awaitHookCorpusTestRelease(snapshotRoot) {
  if (!hookCorpusTestReleaseProbeEnabled) return
  await new Promise((accept, reject) => {
    const timer = setTimeout(() => {
      process.removeListener('SIGUSR1', release)
      reject(new Error('HOOK_CORPUS_TEST_RELEASE_NOT_OBSERVED'))
    }, HOOK_CORPUS_TEST_RELEASE_TIMEOUT_MS)
    const release = () => {
      clearTimeout(timer)
      accept()
    }
    process.once('SIGUSR1', release)
    writeSync(2, `provider hook adapter test probe:HOOK_CORPUS_SNAPSHOT_READY:${snapshotRoot}\n`)
  }).catch((error) => {
    failIntegrity(`provider hook corpus test release failed:${error.message}`)
  })
}

function sameTranscriptIdentity(left, right) {
  return [
    'dev',
    'ino',
    'mode',
    'nlink',
  ].every((key) => left[key] === right[key])
}

function sameTranscriptStableMetadata(left, right) {
  return ['size', 'mtimeNs', 'ctimeNs'].every((key) => left[key] === right[key])
}

function readExactAt(handle, length, position, descriptor) {
  const body = Buffer.allocUnsafe(length)
  let offset = 0
  while (offset < length) {
    const count = readSync(handle, body, offset, length - offset, position + offset)
    if (count <= 0) fail(`provider hook adapter blocked:${descriptor.hook}:TRANSCRIPT_CHANGED_DURING_VERIFICATION`)
    offset += count
  }
  return body
}

function awaitFailClosedTestTranscriptTransition(handle, captured, descriptor) {
  if (transcriptTestTransitionProbeEnabled && transcriptTestTransitionProbeEveryAttempt) {
    fail(`provider hook adapter blocked:${descriptor.hook}:TRANSCRIPT_TEST_TRANSITION_PROBE_MODES_EXCLUSIVE`)
  }
  if (!transcriptTestTransitionProbeEveryAttempt) {
    if (!transcriptTestTransitionProbeEnabled || transcriptTestTransitionProbeConsumed) return
    transcriptTestTransitionProbeConsumed = true
  }
  // This test-only scheduling probe cannot make a transcript acceptable. It waits for a real
  // metadata transition after the first fixed-range read and blocks if the bounded observation
  // window expires. The poison test uses the ready marker to place a rewrite deterministically
  // between the two production reads instead of making an impossible continuous-history claim.
  writeSync(2, `provider hook adapter test probe:${descriptor.hook}:TRANSCRIPT_TEST_TRANSITION_PROBE_READY\n`)
  const deadline = Date.now() + TRANSCRIPT_TEST_TRANSITION_TIMEOUT_MS
  while (Date.now() <= deadline) {
    const observed = fstatSync(handle, { bigint: true })
    if (!observed.isFile() || observed.nlink !== 1n || !sameTranscriptIdentity(captured, observed)
      || observed.size < captured.size || observed.size > BigInt(Number.MAX_SAFE_INTEGER)) {
      fail(`provider hook adapter blocked:${descriptor.hook}:TRANSCRIPT_CHANGED_DURING_VERIFICATION`)
    }
    if (!sameTranscriptStableMetadata(captured, observed)) return
    Atomics.wait(transcriptRetryClock, 0, 0, 1)
  }
  fail(`provider hook adapter blocked:${descriptor.hook}:TRANSCRIPT_TEST_TRANSITION_NOT_OBSERVED`)
}

function readTranscriptTailRange(handle, sourceBytes, access, descriptor, captured) {
  // maximumRecordBytes is the UTF-8 JSON body without its line terminator. Two extra bytes cover
  // the largest accepted input delimiter (CRLF) on the discarded prefix record.
  const readBudget = access.maximumMaterializedBytes + access.maximumRecordBytes + 2
  const readLength = Math.min(sourceBytes, readBudget)
  const readStart = sourceBytes - readLength
  const firstRead = readExactAt(handle, readLength, readStart, descriptor)
  awaitFailClosedTestTranscriptTransition(handle, captured, descriptor)
  const secondRead = readExactAt(handle, readLength, readStart, descriptor)
  if (!firstRead.equals(secondRead)) {
    fail(`provider hook adapter blocked:${descriptor.hook}:TRANSCRIPT_CHANGED_DURING_VERIFICATION`)
  }
  return { body: firstRead, readStart }
}

function parsedTranscriptTail(range, sourceBytes, access, descriptor) {
  if (sourceBytes === 0) {
    if (access.emptyState !== 'allowed-zero-byte') {
      fail(`provider hook adapter blocked:${descriptor.hook}:TRANSCRIPT_EMPTY`)
    }
    return { incomplete: null, records: [] }
  }

  let tail = range.body
  const discardedPrefix = range.readStart > 0
  if (discardedPrefix) {
    const firstNewline = tail.indexOf(0x0a)
    // The prefix may include one CR byte before LF. Its JSON-body fragment can therefore occupy at
    // most maximumRecordBytes + 1 bytes before the LF delimiter.
    if (firstNewline < 0 || firstNewline > access.maximumRecordBytes + 1) {
      fail(`provider hook adapter blocked:${descriptor.hook}:TRANSCRIPT_RECORD_TOO_LARGE`)
    }
    // The first record began outside the bounded read and is deliberately discarded. Canonical
    // hooks receive only complete records whose bytes were parsed by this adapter.
    tail = tail.subarray(firstNewline + 1)
  }

  const records = []
  const parseLine = (rawLine, index, { trailing = false } = {}) => {
    const line = rawLine.endsWith('\r') ? rawLine.slice(0, -1) : rawLine
    if (!line.trim()) return { ok: true }
    if (Buffer.byteLength(line, 'utf8') > access.maximumRecordBytes) {
      fail(`provider hook adapter blocked:${descriptor.hook}:TRANSCRIPT_RECORD_TOO_LARGE:${index + 1}`)
    }
    try {
      const record = JSON.parse(line)
      if (!record || typeof record !== 'object' || Array.isArray(record)) throw new TypeError('record is not an object')
    } catch (error) {
      if (trailing) return { ok: false, detail: error.message }
      fail(`provider hook adapter blocked:${descriptor.hook}:TRANSCRIPT_JSONL_INVALID:${index + 1}:${error.message}`)
    }
    records.push(line)
    return { ok: true }
  }

  const endsWithNewline = tail.at(-1) === 0x0a
  const finalNewline = tail.lastIndexOf(0x0a)
  const completeBytes = endsWithNewline
    ? tail
    : finalNewline >= 0
      ? tail.subarray(0, finalNewline + 1)
      : Buffer.alloc(0)
  const trailingBytes = endsWithNewline
    ? Buffer.alloc(0)
    : finalNewline >= 0
      ? tail.subarray(finalNewline + 1)
      : tail

  let completeText
  try {
    completeText = new TextDecoder('utf-8', { fatal: true }).decode(completeBytes)
  } catch {
    fail(`provider hook adapter blocked:${descriptor.hook}:TRANSCRIPT_JSONL_INVALID:UTF8`)
  }
  for (const [index, rawLine] of completeText.split('\n').entries()) parseLine(rawLine, index)

  let incomplete = null
  if (trailingBytes.length) {
    const allowedDanglingCr = trailingBytes.length === access.maximumRecordBytes + 1
      && trailingBytes.at(-1) === 0x0d
    if (trailingBytes.length > access.maximumRecordBytes && !allowedDanglingCr) {
      fail(`provider hook adapter blocked:${descriptor.hook}:TRANSCRIPT_RECORD_TOO_LARGE:TRAILING`)
    }
    let trailingText
    try {
      trailingText = new TextDecoder('utf-8', { fatal: true }).decode(trailingBytes)
    } catch {
      incomplete = { detail: 'UTF8', line: completeText.split('\n').length }
    }
    if (trailingText !== undefined) {
      const result = parseLine(trailingText, completeText.split('\n').length - 1, { trailing: true })
      if (!result.ok) incomplete = { detail: result.detail, line: completeText.split('\n').length }
    }
  }

  return { incomplete, records }
}

// The user's own voice, judged by the one predicate the authorization helper uses
// (hooks/lib/approval-evidence.mjs#userVoiceText); loaded before transcript verification. A load
// failure only matters when the snapshot actually drops records — then the snapshot can no longer
// promise it still holds the current turn's user message (strict: exit 70; open: one warning).
let transcriptUserVoiceText = null
let transcriptAnchorUnavailable = ''
let transcriptAnchorWarned = false
function isUserVoiceLine(line) {
  // 便宜的預篩:role=user 的紀錄有 "user";中途送來的 user 訊息是 queued_command 附件、沒有 "user"(BL-274(4))
  if (!transcriptUserVoiceText || (!line.includes('"user"') && !line.includes('"queued_command"'))) return false
  try {
    return transcriptUserVoiceText(JSON.parse(line)) !== ''
  } catch {
    return false
  }
}

// N47 ⑤ root cause: "the last 1200 records" was standing in for "the current turn" (M37). After a
// long autonomous turn (2026-09-26/27: 2,804 and 3,723 records after the user's message) the user's
// message fell outside the snapshot, so every governed write was blocked as NO_USER_MESSAGE no
// matter what the user had said. The snapshot now keeps that message: first among the records the
// bounded read already parsed but the cap dropped, then in the append-only bytes before the read
// (bounded backward scan, each window read twice and compared). Not found → no anchor (unchanged).
function transcriptTurnAnchor({ handle, range, excludedRecords, access, descriptor, captured }) {
  for (let index = excludedRecords.length - 1; index >= 0; index -= 1) {
    if (isUserVoiceLine(excludedRecords[index])) return excludedRecords[index]
  }
  if (range.readStart === 0) return null
  const firstNewline = range.body.indexOf(0x0a)
  if (firstNewline < 0) return null
  let end = range.readStart + firstNewline + 1
  let carry = Buffer.alloc(0)
  let scanned = 0
  while (end > 0 && scanned < TRANSCRIPT_TURN_ANCHOR_SCAN_BYTES) {
    const start = Math.max(0, end - TRANSCRIPT_TURN_ANCHOR_CHUNK_BYTES)
    const chunk = readExactAt(handle, end - start, start, descriptor)
    scanned += chunk.length
    const window = carry.length ? Buffer.concat([chunk, carry]) : chunk
    let completeFrom = 0
    if (start > 0) {
      const newline = window.indexOf(0x0a)
      if (newline < 0) {
        if (window.length > access.maximumRecordBytes + 2) return null
        carry = window
        end = start
        continue
      }
      completeFrom = newline + 1
      carry = window.subarray(0, newline + 1)
    } else {
      carry = Buffer.alloc(0)
    }
    const lines = window.subarray(completeFrom).toString('utf8').split('\n')
    for (let index = lines.length - 1; index >= 0; index -= 1) {
      const line = lines[index].endsWith('\r') ? lines[index].slice(0, -1) : lines[index]
      if (!line || Buffer.byteLength(line, 'utf8') > access.maximumRecordBytes) continue
      if (!isUserVoiceLine(line)) continue
      const reread = readExactAt(handle, chunk.length, start, descriptor)
      const after = fstatSync(handle, { bigint: true })
      if (!reread.equals(chunk) || !sameTranscriptIdentity(captured, after) || after.size < captured.size) return null
      return line
    }
    end = start
  }
  return null
}

function materializeTranscriptRecords(records, access, descriptor, { anchorFor = null, excludesEarlierBytes = false } = {}) {
  if (records.length === 0) fail(`provider hook adapter blocked:${descriptor.hook}:TRANSCRIPT_EMPTY`)
  const selectTail = (maximumCount, maximumBytes) => {
    const tail = []
    let tailBytes = 0
    let startIndex = records.length
    for (let index = records.length - 1; index >= 0 && tail.length < maximumCount; index -= 1) {
      const lineBytes = Buffer.byteLength(records[index], 'utf8') + 1
      if (tailBytes + lineBytes > maximumBytes) break
      tail.unshift(records[index])
      tailBytes += lineBytes
      startIndex = index
    }
    return { tail, startIndex }
  }
  let { tail: selected, startIndex } = selectTail(access.maximumRetainedRecordCount, access.maximumMaterializedBytes)
  if (selected.length === 0) {
    fail(`provider hook adapter blocked:${descriptor.hook}:TRANSCRIPT_TAIL_BUDGET_EXCEEDED`)
  }
  if (anchorFor && !transcriptUserVoiceText && (startIndex > 0 || excludesEarlierBytes)) {
    const detail = `${descriptor.hook}:TRANSCRIPT_TURN_ANCHOR_UNAVAILABLE:${transcriptAnchorUnavailable || 'unknown'}`
    if (hookStrictIntegrity) failIntegrity(`provider hook adapter blocked:${detail}`)
    if (!transcriptAnchorWarned) {
      transcriptAnchorWarned = true
      warnDegraded(`transcript turn anchor unavailable; hooks see only the bounded tail:${detail}`)
    }
  }
  // Newest first: in an ordinary turn the user's message sits near the end and the scan stops there.
  let tailHasUserVoice = false
  for (let index = selected.length - 1; index >= 0 && anchorFor && transcriptUserVoiceText; index -= 1) {
    if (isUserVoiceLine(selected[index])) {
      tailHasUserVoice = true
      break
    }
  }
  if (anchorFor && transcriptUserVoiceText && !tailHasUserVoice) {
    const anchor = anchorFor(records.slice(0, startIndex))
    if (anchor) {
      const anchored = selectTail(
        access.maximumRetainedRecordCount - 1,
        access.maximumMaterializedBytes - (Buffer.byteLength(anchor, 'utf8') + 1),
      )
      if (anchored.tail.length > 0) selected = [anchor, ...anchored.tail]
    }
  }
  const materialized = Buffer.from(`${selected.join('\n')}\n`, 'utf8')
  if (materialized.length > access.maximumMaterializedBytes) {
    fail(`provider hook adapter blocked:${descriptor.hook}:TRANSCRIPT_TAIL_BUDGET_EXCEEDED`)
  }
  return materialized
}

function stableTrailingFailure(descriptor, incomplete) {
  fail(`provider hook adapter blocked:${descriptor.hook}:TRANSCRIPT_JSONL_INVALID:${incomplete.line}:${incomplete.detail}`)
}

function boundedTranscriptRetryBackoff() {
  // Atomics.wait is a closed synchronous delay: at most two retries × 4 ms. It gives an append-only
  // writer time to finish its current record without introducing an unbounded hook wait.
  Atomics.wait(transcriptRetryClock, 0, 0, TRANSCRIPT_RETRY_BACKOFF_MS)
}

function awaitFailClosedTestSnapshotSignal(descriptor) {
  if (!transcriptTestSignalProbeEnabled) return
  // Test-only deterministic signal point: the private transcript exists and
  // the production SIGTERM handler is installed, but no canonical hook has
  // started. A missing signal times out closed instead of becoming a hang.
  writeSync(2, `provider hook adapter test probe:${descriptor.hook}:TRANSCRIPT_TEST_SNAPSHOT_SIGNAL_READY\n`)
  Atomics.wait(transcriptRetryClock, 0, 0, TRANSCRIPT_TEST_SIGNAL_TIMEOUT_MS)
  fail(`provider hook adapter blocked:${descriptor.hook}:TRANSCRIPT_TEST_SNAPSHOT_SIGNAL_NOT_OBSERVED`)
}

function writePrivateTranscriptSnapshot(body, descriptor) {
  let root = ''
  let handle = null
  try {
    root = mkdtempSync(join(closedPrivateRuntimeBase(),'governance-transcript-tail-'))
    transcriptSnapshotRoots.add(root)
    const rootInfo = lstatSync(root, { bigint: true })
    if (rootInfo.isSymbolicLink() || !rootInfo.isDirectory() || (rootInfo.mode & 0o077n) !== 0n || realpathSync(root) !== root) {
      throw new Error('private transcript snapshot directory is unsafe')
    }
    const path = join(root, 'verified-tail.jsonl')
    const noFollow = typeof fsConstants.O_NOFOLLOW === 'number' ? fsConstants.O_NOFOLLOW : 0
    handle = openSync(path, fsConstants.O_WRONLY | fsConstants.O_CREAT | fsConstants.O_EXCL | noFollow, 0o600)
    fchmodSync(handle, 0o600)
    let offset = 0
    while (offset < body.length) {
      const count = writeSync(handle, body, offset, body.length - offset)
      if (count <= 0) throw new Error('private transcript snapshot write did not advance')
      offset += count
    }
    fsyncSync(handle)
    fchmodSync(handle, 0o400)
    closeSync(handle)
    handle = null
    chmodSync(root, 0o500)
    const rootAfterSeal = lstatSync(root, { bigint: true })
    const info = lstatSync(path, { bigint: true })
    if (info.isSymbolicLink() || !info.isFile() || info.nlink !== 1n || (info.mode & 0o077n) !== 0n
      || (info.mode & 0o200n) !== 0n || info.size !== BigInt(body.length) || realpathSync(path) !== path
      || rootAfterSeal.isSymbolicLink() || !rootAfterSeal.isDirectory()
      || (rootAfterSeal.mode & 0o777n) !== 0o500n || realpathSync(root) !== root) {
      throw new Error('private transcript snapshot file is unsafe')
    }
    return Object.freeze({
      path,
      root,
      sha256: createHash('sha256').update(body).digest('hex'),
      fileMetadata: info,
      rootMetadata: rootAfterSeal,
    })
  } catch (error) {
    if (handle !== null) {
      try { closeSync(handle) } catch {}
    }
    if (root) {
      transcriptSnapshotRoots.delete(root)
      try {
        makePrivateTreeRemovable(root)
        rmSync(root, { recursive: true, force: true })
      } catch {}
    }
    fail(`provider hook adapter blocked:${descriptor.hook}:TRANSCRIPT_SNAPSHOT_FAILED:${error.message}`)
  }
}

function samePrivateSnapshotMetadata(left, right, keys) {
  return keys.every((key) => left?.[key] === right?.[key])
}

function verifyPrivateTranscriptSnapshot(snapshot, descriptor) {
  if (!snapshot || typeof snapshot.path !== 'string' || typeof snapshot.root !== 'string') {
    fail(`provider hook adapter blocked:${descriptor.hook}:TRANSCRIPT_SNAPSHOT_UNAVAILABLE`)
  }
  let handle = null
  let rootInfo
  let fileInfo
  let openedInfo
  let openedAfter
  let rootAfter
  let fileAfter
  let body
  try {
    rootInfo = lstatSync(snapshot.root, { bigint: true })
    fileInfo = lstatSync(snapshot.path, { bigint: true })
    const noFollow = typeof fsConstants.O_NOFOLLOW === 'number' ? fsConstants.O_NOFOLLOW : 0
    handle = openSync(snapshot.path, fsConstants.O_RDONLY | noFollow)
    openedInfo = fstatSync(handle, { bigint: true })
    if (openedInfo.size > BigInt(Number.MAX_SAFE_INTEGER)) {
      throw new Error('snapshot size exceeds the readable range')
    }
    body = Buffer.alloc(Number(openedInfo.size))
    let offset = 0
    while (offset < body.length) {
      const count = readSync(handle, body, offset, body.length - offset, offset)
      if (count <= 0) throw new Error('snapshot changed while being read')
      offset += count
    }
    openedAfter = fstatSync(handle, { bigint: true })
    fileAfter = lstatSync(snapshot.path, { bigint: true })
    rootAfter = lstatSync(snapshot.root, { bigint: true })
  } catch (error) {
    fail(`provider hook adapter blocked:${descriptor.hook}:TRANSCRIPT_SNAPSHOT_CHANGED:${error?.code || error.message}`)
  } finally {
    if (handle !== null) {
      try { closeSync(handle) } catch {}
    }
  }
  if (rootInfo.isSymbolicLink() || !rootInfo.isDirectory()
    || fileInfo.isSymbolicLink() || !fileInfo.isFile() || fileInfo.nlink !== 1n
    || (rootInfo.mode & 0o777n) !== 0o500n || (fileInfo.mode & 0o777n) !== 0o400n
    || realpathSync(snapshot.root) !== snapshot.root || realpathSync(snapshot.path) !== snapshot.path
    || !openedInfo.isFile() || openedInfo.nlink !== 1n
    || !samePrivateSnapshotMetadata(
      snapshot.rootMetadata,
      rootInfo,
      ['dev', 'ino', 'mode', 'nlink', 'mtimeNs', 'ctimeNs'],
    )
    || !samePrivateSnapshotMetadata(
      snapshot.fileMetadata,
      fileInfo,
      ['dev', 'ino', 'mode', 'nlink', 'size', 'mtimeNs', 'ctimeNs'],
    )
    || !samePrivateSnapshotMetadata(
      snapshot.fileMetadata,
      openedInfo,
      ['dev', 'ino', 'mode', 'nlink', 'size', 'mtimeNs', 'ctimeNs'],
    )
    || !samePrivateSnapshotMetadata(
      openedInfo,
      openedAfter,
      ['dev', 'ino', 'mode', 'nlink', 'size', 'mtimeNs', 'ctimeNs'],
    )
    || !samePrivateSnapshotMetadata(
      openedInfo,
      fileAfter,
      ['dev', 'ino', 'mode', 'nlink', 'size', 'mtimeNs', 'ctimeNs'],
    )
    || !samePrivateSnapshotMetadata(
      rootInfo,
      rootAfter,
      ['dev', 'ino', 'mode', 'nlink', 'mtimeNs', 'ctimeNs'],
    )
    || createHash('sha256').update(body).digest('hex') !== snapshot.sha256) {
    fail(`provider hook adapter blocked:${descriptor.hook}:TRANSCRIPT_SNAPSHOT_CHANGED`)
  }
}

function verifiedVersionedTranscript(provider, descriptor, candidate) {
  if (typeof candidate !== 'string' || !candidate.trim()) {
    if (descriptor.transcript === 'stable-required') fail(`provider hook adapter blocked:${descriptor.hook}:VERSIONED_TRANSCRIPT_REQUIRED`)
    return ''
  }
  const contract = provider.runtime?.transcript
  if (!hasUsableVersionedTranscript(contract)) {
    if (descriptor.transcript === 'stable-required') fail(`provider hook adapter blocked:${descriptor.hook}:STABLE_TRANSCRIPT_CONTRACT_UNAVAILABLE`)
    return ''
  }
  const requested = resolve(candidate.trim())
  let canonical
  let pathBefore
  try {
    pathBefore = lstatSync(requested, { bigint: true })
    canonical = realpathSync(requested)
  } catch (error) {
    fail(`provider hook adapter blocked:${descriptor.hook}:TRANSCRIPT_UNVERIFIED:${error.message}`)
  }
  if (pathBefore.isSymbolicLink() || !pathBefore.isFile() || pathBefore.nlink !== 1n || canonical !== requested) {
    fail(`provider hook adapter blocked:${descriptor.hook}:TRANSCRIPT_NOT_UNIQUE_REGULAR_FILE`)
  }
  let handle = null
  let materialized
  let optionalTranscriptUnavailable = false
  try {
    const noFollow = typeof fsConstants.O_NOFOLLOW === 'number' ? fsConstants.O_NOFOLLOW : 0
    handle = openSync(requested, fsConstants.O_RDONLY | noFollow)
    const openedIdentity = fstatSync(handle, { bigint: true })
    if (!openedIdentity.isFile() || openedIdentity.nlink !== 1n || !sameTranscriptIdentity(pathBefore, openedIdentity)
      || openedIdentity.size > BigInt(Number.MAX_SAFE_INTEGER)) {
      fail(`provider hook adapter blocked:${descriptor.hook}:TRANSCRIPT_NOT_UNIQUE_REGULAR_FILE`)
    }
    if (openedIdentity.size < pathBefore.size) {
      fail(`provider hook adapter blocked:${descriptor.hook}:TRANSCRIPT_CHANGED_DURING_VERIFICATION`)
    }

    let minimumObservedSize = openedIdentity.size
    for (let attempt = 0; attempt < TRANSCRIPT_SNAPSHOT_ATTEMPTS; attempt += 1) {
      const captured = attempt === 0 ? openedIdentity : fstatSync(handle, { bigint: true })
      if (!captured.isFile() || captured.nlink !== 1n || !sameTranscriptIdentity(openedIdentity, captured)
        || captured.size < minimumObservedSize || captured.size > BigInt(Number.MAX_SAFE_INTEGER)) {
        fail(`provider hook adapter blocked:${descriptor.hook}:TRANSCRIPT_CHANGED_DURING_VERIFICATION`)
      }
      const sourceBytes = Number(captured.size)
      const range = readTranscriptTailRange(handle, sourceBytes, contract.access, descriptor, captured)
      const openedAfter = fstatSync(handle, { bigint: true })
      const pathAfter = lstatSync(requested, { bigint: true })
      const canonicalAfter = realpathSync(requested)
      if (!openedAfter.isFile() || openedAfter.nlink !== 1n || !sameTranscriptIdentity(openedIdentity, openedAfter)
        || openedAfter.size < captured.size || openedAfter.size > BigInt(Number.MAX_SAFE_INTEGER)
        || pathAfter.isSymbolicLink() || !pathAfter.isFile() || pathAfter.nlink !== 1n
        || !sameTranscriptIdentity(openedIdentity, pathAfter) || pathAfter.size < captured.size
        || pathAfter.size > BigInt(Number.MAX_SAFE_INTEGER) || canonicalAfter !== requested) {
        fail(`provider hook adapter blocked:${descriptor.hook}:TRANSCRIPT_CHANGED_DURING_VERIFICATION`)
      }
      const grew = openedAfter.size > captured.size || pathAfter.size > captured.size
      if (!grew && (!sameTranscriptStableMetadata(captured, openedAfter)
        || !sameTranscriptStableMetadata(captured, pathAfter))) {
        fail(`provider hook adapter blocked:${descriptor.hook}:TRANSCRIPT_CHANGED_DURING_VERIFICATION`)
      }
      minimumObservedSize = [minimumObservedSize, openedAfter.size, pathAfter.size]
        .reduce((largest, value) => value > largest ? value : largest)

      // A fixed range is internally consistent but is not the latest transcript once either the
      // open inode or its canonical path has grown. Never label that stale cut trusted. Retry to a
      // complete quiescent cut; a stable-required hook fails closed when the bounded attempts are
      // exhausted, while an optional hook receives no transcript rather than stale evidence.
      if (grew) {
        if (attempt + 1 < TRANSCRIPT_SNAPSHOT_ATTEMPTS) {
          boundedTranscriptRetryBackoff()
          continue
        }
        if (descriptor.transcript === 'stable-required') {
          fail(`provider hook adapter blocked:${descriptor.hook}:TRANSCRIPT_CHANGED_DURING_VERIFICATION`)
        }
        optionalTranscriptUnavailable = true
        break
      }

      const parsed = parsedTranscriptTail(range, sourceBytes, contract.access, descriptor)
      if (!parsed.incomplete) {
        materialized = sourceBytes === 0
          ? Buffer.alloc(0)
          : materializeTranscriptRecords(parsed.records, contract.access, descriptor, {
            excludesEarlierBytes: range.readStart > 0,
            anchorFor: (excludedRecords) => transcriptTurnAnchor({
              handle,
              range,
              excludedRecords,
              access: contract.access,
              descriptor,
              captured,
            }),
          })
        break
      }
      stableTrailingFailure(descriptor, parsed.incomplete)
    }
    if (materialized === undefined && !optionalTranscriptUnavailable) {
      fail(`provider hook adapter blocked:${descriptor.hook}:TRANSCRIPT_UNVERIFIED`)
    }
  } catch (error) {
    if (String(error?.message || '').startsWith('provider hook adapter blocked:')) throw error
    fail(`provider hook adapter blocked:${descriptor.hook}:TRANSCRIPT_UNVERIFIED:${error.message}`)
  } finally {
    if (handle !== null) {
      try { closeSync(handle) } catch {}
    }
  }
  if (optionalTranscriptUnavailable) return null
  const verifiedSnapshot = writePrivateTranscriptSnapshot(materialized, descriptor)
  awaitFailClosedTestSnapshotSignal(descriptor)
  return verifiedSnapshot
}

const providerArguments = argumentValues('--provider')
const hookArguments = argumentValues('--hook')
const eventArguments = argumentValues('--event')
const groupArguments = argumentValues('--group')
const groupIdArguments = argumentValues('--group-id')
const targetRoleArguments = argumentValues('--target-role')
const authorityDecisionArguments = argumentValues('--authority-decision')
if (providerArguments.length !== 1 || !providerArguments[0]) {
  fail('provider hook adapter blocked:exactly one provider is required')
}
if (targetRoleArguments.length > 1 || (targetRoleArguments.length === 1 && !targetRoleArguments[0])) {
  fail('provider hook adapter blocked:target role selector is invalid')
}
const providerId = providerArguments[0]
const targetRole = targetRoleArguments[0] || null
if (authorityDecisionArguments.length > 1
  || (authorityDecisionArguments.length === 1
    && !['prepare', 'verify'].includes(authorityDecisionArguments[0]))) {
  fail('provider hook adapter blocked:authority decision mode must be prepare or verify')
}
const authorityDecisionMode = authorityDecisionArguments[0] || null
const singleHookMode = hookArguments.length === 1
  && eventArguments.length === 0
  && groupArguments.length === 0
const batchMode = hookArguments.length === 0
  && eventArguments.length === 1
  && groupArguments.length === 1
const selectedModeCount = [singleHookMode, batchMode, Boolean(authorityDecisionMode)].filter(Boolean).length
if (selectedModeCount !== 1
  || (authorityDecisionMode && (
    hookArguments.length !== 0
    || eventArguments.length !== 0
    || groupArguments.length !== 0
    || targetRole
  ))
  || (!batchMode && groupIdArguments.length !== 0)
  || groupIdArguments.length > 1) {
  fail('provider hook adapter blocked:select exactly one hook, event/group batch, or authority decision mode')
}
const hookName = singleHookMode ? hookArguments[0] : null
const requestedEvent = batchMode ? eventArguments[0] : null
const requestedGroupText = batchMode ? groupArguments[0] : null
if (singleHookMode && !/^[A-Za-z0-9_.-]+$/.test(hookName || '')) {
  fail('provider hook adapter blocked:invalid hook name')
}
const requestedGroupId = batchMode ? (groupIdArguments[0] ?? null) : null
if (batchMode && (!/^[A-Za-z][A-Za-z0-9]*$/.test(requestedEvent || '')
  || !/^(?:0|[1-9][0-9]*)$/.test(requestedGroupText || '')
  || (requestedGroupId !== null && !/^g[0-9a-f]{16}$/.test(requestedGroupId)))) {
  fail('provider hook adapter blocked:invalid event/group batch selector')
}
const hookCorpusSnapshot = createAuthenticatedHookCorpusSnapshot(registry)
await awaitHookCorpusTestRelease(hookCorpusSnapshot.root)
try {
  const snapshotRegistryPath = resolve(
    hookCorpusSnapshot.root,
    'packages/governance/canonical/providers.json',
  )
  if (!isContainedPath(hookCorpusSnapshot.root, snapshotRegistryPath)) {
    throw new Error('authenticated provider registry escaped the private corpus')
  }
  registry = validateProviderRegistryDocument(JSON.parse(readFileSync(
    snapshotRegistryPath,
    'utf8',
  )))
  const snapshotRegistrationsPath = resolve(
    hookCorpusSnapshot.root,
    registry.canonical.hookRegistrations,
  )
  if (!isContainedPath(hookCorpusSnapshot.root, snapshotRegistrationsPath)) {
    throw new Error('authenticated hook registrations escaped the private corpus')
  }
  registrations = validateHookRegistrations(JSON.parse(readFileSync(
    snapshotRegistrationsPath,
    'utf8',
  )))
} catch (error) {
  failIntegrity(`provider hook adapter blocked:authenticated hook corpus contract is invalid:${error.message}`)
}
const provider = registry.providers.find((item) => item.id === providerId)
if (!provider) fail(`provider hook adapter blocked:unknown provider:${providerId || '<missing>'}`)
if (!authorityDecisionMode && (!provider.adapter?.generate || !provider.capabilities?.nativeHooks)) {
  fail(`provider hook adapter blocked:native hooks unavailable:${provider.id}`)
}
const marketplaceTransport = registry.canonical.compatibilityProjections.marketplacePluginTransport
if (targetRole && (
  !batchMode
  || provider.id !== marketplaceTransport.providerId
  || targetRole !== marketplaceTransport.governanceRole
  || marketplaceTransport.repositoryRole !== 'authority'
  || marketplaceTransport.projection !== 'full-canonical-registrations'
)) {
  fail('provider hook adapter blocked:target role selector does not match the canonical marketplace transport')
}
const payloadFreeProcessEnvironment = sanitizeProviderHookEnvironment({
  environment: process.env,
  registry,
})
payloadFreeProcessEnvironment.PATH = providerHookExecutablePath
const providerHookNormalizationLimits = Object.freeze({
  maximumPathCandidates: MAX_PROVIDER_HOOK_PATH_CANDIDATE_COUNT,
  maximumMutationOperations: MAX_PROVIDER_HOOK_MUTATION_OPERATION_COUNT,
  maximumMutationEdits: MAX_PROVIDER_HOOK_MUTATION_EDIT_COUNT,
  maximumPatchLines: MAX_PROVIDER_HOOK_PATCH_LINE_COUNT,
  maximumAggregateTextBytes: MAX_PROVIDER_HOOK_PROPOSED_AFTER_IMAGE_BYTES,
})
const batchTestObservationEnabled = process.env.NODE_ENV === 'test'
  && process.argv.includes('--test-batch-observe')
const observeBatch = (detail) => {
  if (batchTestObservationEnabled) writeSync(2, `provider hook batch test probe:${detail}\n`)
}

function verifiedProjectRoot(candidate) {
  // Project-root discovery is exactly `git rev-parse --show-toplevel` on a real directory.
  // It must not depend on repository-local git configuration hygiene: standard tooling
  // (husky hooksPath, LFS filters, worktrees) lives in ordinary repositories and rejecting
  // it here bricked every hook event on developer checkouts.
  try {
    const canonicalCandidate = realpathSync(resolve(candidate))
    const candidateInfo = lstatSync(canonicalCandidate)
    if (!candidateInfo.isDirectory() || candidateInfo.isSymbolicLink()) return ''
    // Resolve git by absolute path: hook launch environments may run with a scrubbed
    // or empty PATH, and root discovery must not depend on it.
    const gitExecutable = ['/usr/bin/git', '/opt/homebrew/bin/git', '/usr/local/bin/git']
      .find((candidatePath) => existsSync(candidatePath)) || 'git'
    // A minimal child environment: the launch environment may carry multi-megabyte
    // provider payload aliases that would overflow the child argv/env budget (E2BIG).
    const result = spawnSync(gitExecutable, ['rev-parse', '--show-toplevel'], {
      cwd: canonicalCandidate,
      env: {
        PATH: process.env.PATH || '/usr/bin:/bin',
        HOME: process.env.HOME || '',
        GIT_OPTIONAL_LOCKS: '0',
        GIT_TERMINAL_PROMPT: '0',
      },
      encoding: 'utf8',
      timeout: 5000,
      maxBuffer: 1024 * 1024,
    })
    if (result.error || result.signal || result.status !== 0 || !result.stdout?.trim()) return ''
    const root = realpathSync(resolve(result.stdout.trim()))
    const rootInfo = lstatSync(root)
    if (!rootInfo.isDirectory() || rootInfo.isSymbolicLink()) return ''
    return root
  } catch {
    return ''
  }
}

// The executable/canonical corpus may live in an ephemeral plugin cache while all policy reads,
// changed paths, cwd, and runtime state belong to the target consumer checkout.
const legacyProjectVariable = provider.adapter.environmentMap?.GOVERNANCE_PROJECT_DIR
const explicitProjectHints = [
  process.env.GOVERNANCE_PROJECT_DIR,
  legacyProjectVariable ? process.env[legacyProjectVariable] : '',
].filter((value) => typeof value === 'string' && value.trim()).map((value) => value.trim())
// On the ordinary path a hint that fails verification (stale worktree, deleted
// checkout, foreign path) is ignored with a warning instead of poisoning the whole
// batch — the current working directory remains the authoritative fallback. The
// strict integrity lane keeps the historical hard failure.
const projectRoots = []
// 代碼後面接白話:只多說明,結束的條件與結束碼不變。代碼留在最前面、用冒號隔開(recordAdapterFailure 的 cause 取冒號前那一段)。
// 一般模式照舊放行,但要讓 AI 讀得到(BL-883):event 只在這裡先交給 fail(),不提早全設 —— 後段「沒登記」靠它還沒設來只通知一次。
const failProjectRoot = (code, why, returnTo) => {
  failureNoticeEvent = requestedEvent
  fail(`provider hook adapter blocked:${code}:這次沒檢查:${why}。請回到 ${returnTo || '專案的 git 資料夾'} 再做,並告訴使用者這次沒檢查。`)
}
for (const hint of explicitProjectHints) {
  const verifiedHint = verifiedProjectRoot(hint)
  if (verifiedHint) projectRoots.push(verifiedHint)
  else if (hookStrictIntegrity) failProjectRoot('PROJECT_ROOT_UNVERIFIED', `專案根變數指到 ${hint},那裡讀不到 git 專案`, verifiedProjectRoot(process.cwd()))
  else warnDegraded(`ignoring unverifiable project root hint:${hint}`)
}
if (new Set(projectRoots).size > 1) {
  // 兩個都驗過才會超過一個:第一個是 GOVERNANCE_PROJECT_DIR,第二個是 provider 自己給的(開工作階段的資料夾)。
  failProjectRoot(
    'PROJECT_ROOT_MISMATCH',
    `GOVERNANCE_PROJECT_DIR 指到 ${projectRoots[0]},${legacyProjectVariable} 卻指到 ${projectRoots[1]},兩個是不同的 checkout`,
    projectRoots[1],
  )
}
// let:一般模式下改到「同一個專案的另一份 git 副本」時,後段 siblingCheckoutRoot 會把它換成副本的根目錄。
let PROJECT_ROOT = projectRoots[0] || verifiedProjectRoot(process.cwd())
if (!PROJECT_ROOT) {
  // 經外掛派工時入口在外掛快取,不是要回去的專案,不報它的位置。
  failProjectRoot('PROJECT_ROOT_UNVERIFIED', `目前資料夾 ${process.cwd()} 不在 git 專案裡`, targetRole ? '' : verifiedProjectRoot(CORPUS_ROOT))
}

// ── BL-457(2026-12-12):提示指向的副本 ≠ 正在執行的這份入口所在的副本 ────────────────────────────────────────
// session 用 change_directory 換到同一專案的另一份 checkout 之後,CLAUDE_PROJECT_DIR 仍是開 session 時的資料夾,
// 而設定檔的指令先從目前資料夾往上找專案根(transport buildRepositoryHookLaunchArgv)→ 執行的入口與 hook 是新 cwd 那一份、專案根卻是舊的那一份:
// stop_repository_text_checks.sh 等 6 支用 $PROJECT_DIR/scripts/… 的 hook 去舊資料夾找程式(舊資料夾沒有就 Cannot find module、
// 整支沒跑),record_release_consent.sh 讀舊資料夾的分支、收據卻寫進新資料夾(BL-455 第二例 recordedOnBranch 記成 main)。
// 提示是「專案在哪」的代理值,要保證的是「專案根 = 跑這批 hook 的那份程式所在的 checkout」(M37)。
// 判法:入口本身就在一份 git checkout 的最上層(CORPUS_ROOT 是 toplevel)、那份與提示指向的不是同一個資料夾、
// 兩份的根 commit 相同(同一個專案的兩份副本)→ 以入口那份為準,同一 session 警告一次(takeProjectRootSwitchNotice)。
// 維持現行:經 marketplace 外掛派工(--target-role,入口在外掛快取、專案是消費者)、入口不在 checkout 最上層
// (外掛快取這類非 checkout)、根 commit 不同(別的專案)、讀不到根 commit。
let projectRootSwitch = null
if (!targetRole && projectRoots.length) {
  const runningCheckout = verifiedProjectRoot(CORPUS_ROOT)
  let corpusReal = ''
  try { corpusReal = realpathSync(CORPUS_ROOT) } catch { corpusReal = '' }
  if (runningCheckout && runningCheckout === corpusReal && runningCheckout !== PROJECT_ROOT) {
    const hintRoots = gitRootCommits(PROJECT_ROOT)
    if (hintRoots && gitRootCommits(runningCheckout) === hintRoots) {
      projectRootSwitch = { hint: PROJECT_ROOT, running: runningCheckout }
      PROJECT_ROOT = runningCheckout
    }
  }
}
// 送出那一刻才記「本 session 已通知」(與 takeLegacyViewNotice 同一套);stderr 每次照寫(模型看不到,留給人查)。
const takeProjectRootSwitchNotice = () => {
  if (!projectRootSwitch) return null
  warnDegraded(`project root hint ${projectRootSwitch.hint} is another checkout of this project;using the running checkout ${projectRootSwitch.running}`)
  return firstAdapterNotice(`project-root-switch\0${projectRootSwitch.hint}\0${projectRootSwitch.running}`)
    ? `專案根提示(GOVERNANCE_PROJECT_DIR / CLAUDE_PROJECT_DIR)指向 ${projectRootSwitch.hint},`
      + `但這批 hook 的程式是 ${projectRootSwitch.running} 那一份(同一專案的另一份 checkout,多半是 session 換過資料夾)。`
      + '已改用正在執行的那一份當專案根,hook 讀的程式、分支與寫的收據都在同一份;同一 session 只通知一次(BL-457)。'
    : null
}

// 與 verifiedProjectRoot 同一套 git 呼叫方式(絕對路徑的 git、最小環境);失敗一律回空字串。
function gitOutput(cwd, args) {
  const gitExecutable = ['/usr/bin/git', '/opt/homebrew/bin/git', '/usr/local/bin/git']
    .find((candidatePath) => existsSync(candidatePath)) || 'git'
  const result = spawnSync(gitExecutable, args, {
    cwd,
    env: {
      PATH: process.env.PATH || '/usr/bin:/bin',
      HOME: process.env.HOME || '',
      GIT_OPTIONAL_LOCKS: '0',
      GIT_TERMINAL_PROMPT: '0',
    },
    encoding: 'utf8',
    timeout: 5000,
    maxBuffer: 1024 * 1024,
  })
  if (result.error || result.signal || result.status !== 0) return ''
  return result.stdout
}

function gitRootCommits(root) {
  return gitOutput(root, ['rev-list', '--max-parents=0', 'HEAD'])
    .split('\n').map((line) => line.trim()).filter(Boolean).sort().join(',')
}

// 入口自己的通知去重(功能狀態,不看遙測開關):同一 session + 同一個 key 只回一次 true。
// 記在 PROJECT_ROOT 的 .git/governance-runtime/adapter-notices/(與 hook 功能狀態同一個 Git 擁有的 root);
// 沒有 session、唯讀(CI replay / hooks:test)、記不下來 → 一律回 true:寧可重複通知,不可漏通知。
function firstAdapterNotice(key) {
  const payload = parsedPreReadPayload()
  const session = typeof payload?.session_id === 'string' ? payload.session_id : ''
  if (!session || process.env.GOVERNANCE_READ_ONLY === '1') return true
  try {
    const gitDirectory = gitOutput(PROJECT_ROOT, ['rev-parse', '--absolute-git-dir']).trim()
    if (!gitDirectory) return true
    const parent = realpathSync(gitDirectory)
    const runtime = resolve(parent, 'governance-runtime')
    const directory = resolve(runtime, 'adapter-notices')
    for (const segment of [runtime, directory]) {
      try {
        if (lstatSync(segment).isSymbolicLink()) return true
      } catch {}
    }
    mkdirSync(directory, { recursive: true, mode: 0o700 })
    const marker = resolve(directory, createHash('sha256').update(`${session}\0${key}`).digest('hex').slice(0, 32))
    closeSync(openSync(marker, 'wx', 0o600))
    return true
  } catch (error) {
    return error?.code !== 'EEXIST'
  }
}

// ── 同一個專案的另一份 git 副本(2026-11-26,gate-census C 組判定甲)─────────────────────────────────────
// 代理常在 repo 根目錄外的副本(scratchpad/<名字>/,本身是這個 repo 的 git clone)裡改檔。改前入口只認得 session
// 的那一個專案根目錄,副本路徑一律記成「改到 repo 外」整批放行 —— 一天 600 多次 DS 原始碼寫入在寫檔當下零檢查。
// 現在:改檔路徑落在 PROJECT_ROOT 外、而它所在的 git 工作樹與 PROJECT_ROOT 有同一組根 commit(同一個專案的歷史)
// → 這一批改用副本的根目錄當 PROJECT_ROOT,跑同一套 hook。執行的入口與 hook 本身(.sh 與 hooks/lib)仍是 session
// 專案這一份(hook 語料快照照舊取自 CORPUS_ROOT)。但下列 hook 會執行或載入 PROJECT_ROOT 底下的程式,副本模式下
// 執行 / 載入的就是副本裡、代理寫得到的那一份(F3 核對更正改前「副本只當資料讀」與再驗前「只有三支」的錯誤說法):
//   governance_control_plane.sh(PreToolUse 第 0 群,副本裡每次 Edit / Write 寫檔前都跑)
//                           → node 執行 governance/generated/adapters/<provider>-hook.mjs,再經副本的 node_modules
//                             載入 @qijenchen/governance/hook(副本的 node_modules 若是連結,載入的是連結指向的那一份);
//   post_edit_dispatcher.sh → scripts/tools/audit-preflight.mjs(lib/_governance_coverage_check.sh)、
//                             scripts/gates/static/compile-stories.mjs(lib/_story_compile_drift.sh);
//   auto_regen_ds_barrel.sh → scripts/gates/static/gen-component-indexes.mjs、scripts/gates/static/gen-design-system-barrel.mjs;
//   check_audit_post_report_validator.sh → scripts/tools/verify-deep-audit-coverage.mjs;
//   check_item_list_gap.sh 與 lib/_app_shell_primary_header_consistency.sh、_header_with_tabs_border.sh、
//   _chrome_header_handcraft.sh → hooks/lib/tsx-governance-analysis.mjs(本身取自 session 專案)從副本的
//                             node_modules 載入 typescript(createRequire 以 cwd 的 package.json 為準)。
// 信任範圍跟在 session 專案裡相同(代理一樣寫得到 session 專案的 scripts/,也能自己 npm run 這些腳本),只是延伸到
// 臨時副本;hook 本來就不是信任邊界(CLAUDE.md「Hooks」段),最終判定在 CI。
// 只在一般模式;strict / CI lane 照舊拒絕改到 repo 外。別的 repo(根 commit 不同)照舊送「整批沒有執行」通知。
function siblingCheckoutRoot(payload) {
  const sibling = siblingRootForTargets(absoluteWriteTargets(payload))
  return sibling ? { root: sibling.root, realTarget: sibling.realTargets[sibling.realTargets.length - 1] } : null
}

// 寫這個檔的人自己的對話紀錄:子代理(payload 帶 agent_id)的紀錄在 <主 session 紀錄去掉 .jsonl>/subagents/agent-<agent_id>.jsonl
//(Claude Code 的存放位置;payload 的 transcript_path 是主 session 那一份,看不到子代理讀過什麼);不是子代理 = transcript_path 本身。
// 找不到 → 空字串(那幾支照舊延後並通知,不猜)。
function siblingWriterTranscript(payload) {
  const own = typeof payload.transcript_path === 'string' ? payload.transcript_path.trim() : ''
  if (!own) return ''
  if (payload.agent_id === undefined || payload.agent_id === null) return own
  if (typeof payload.agent_id !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(payload.agent_id) || !own.endsWith('.jsonl')) return ''
  const candidate = join(own.slice(0, -'.jsonl'.length), 'subagents', `agent-${payload.agent_id}.jsonl`)
  return existsSync(candidate) ? candidate : ''
}

// 每一個寫入目標都落在同一份副本(同一組根 commit、不是 session 專案、不在 session 專案底下)才回副本根目錄;
// 有任何一個落在 session 專案或別處 → null(照 session 專案的規則跑)。Edit / Write 一個目標,Bash 可能多個(BL-222)。
function siblingRootForTargets(targets) {
  if (!targets.length) return null
  let sibling = null
  const realTargets = []
  for (const target of targets) {
    const directory = nearestExistingDirectory(target)
    if (!directory) return null
    const root = verifiedProjectRoot(directory)
    if (!root || root === PROJECT_ROOT || (sibling && root !== sibling)) return null
    sibling = root
    // 路徑用實際路徑表示(/tmp → /private/tmp 這類符號連結),之後的正規化與 hook 才會把它算在副本裡。
    const realTarget = resolve(directory, relative(nearestExistingAncestorLiteral(target), target))
    if (isContainedPath(PROJECT_ROOT, realTarget)) return null
    realTargets.push(realTarget)
  }
  const ownRoots = gitRootCommits(PROJECT_ROOT)
  if (!ownRoots || gitRootCommits(sibling) !== ownRoots) return null
  if (targetRole) {
    try {
      if (targetGovernanceRole(sibling, marketplaceTransport.targetRoleManifest) !== targetRole) return null
    } catch {
      return null
    }
  }
  return { root: sibling, realTargets }
}

// BL-222(2026-12-03):副本裡 Bash 與 Edit / Write 同一規則。Bash 指令會寫到的受管檔(核准閘自己的 helper 算,
// 與 hook 同一套判法)全部落在同一份副本 → 回副本根目錄;沒有受管寫入、有任何一個在 session 專案、或 helper 載不到
// → null(照舊在 session 專案的規則下跑,不會更鬆)。cwd 的取法與後段轉交給 hook 的 normalizedBase.cwd 相同。
// BL-274(2026-12-06):協調者實測 `emulate sh` 換行 + `cd <副本> && git show HEAD:x > x` 在副本被擋、同一個寫入走 Edit 卻延後 ——
// 「同一規則」那句與實測不符。根因在 helper 的開頭 cd 判定(開頭有 `emulate sh` 就不認 cd,目標連 session 專案的同名路徑一起算),
// 已在 approval-evidence.mjs#leadingChangeDirectory 修;這裡的判法不變。
async function bashSiblingCheckoutRoot(payload) {
  const command = typeof payload?.tool_input?.command === 'string' ? payload.tool_input.command : ''
  if (!command) return null
  const cwd = typeof payload.cwd === 'string' && isAbsolute(payload.cwd) && !payload.cwd.includes('\0')
    && Buffer.byteLength(payload.cwd, 'utf8') <= MAX_PROVIDER_HOOK_CWD_BYTES
    ? payload.cwd
    : PROJECT_ROOT
  try {
    const helperRoot = resolve(hookCorpusSnapshot.root, registry.canonical.roots.hooks)
    const helperPath = resolve(helperRoot, 'lib/approval-evidence.mjs')
    if (!isContainedPath(helperRoot, helperPath)) return null
    const helper = await import(pathToFileURL(helperPath).href)
    if (typeof helper.governedWriteTargets !== 'function' || typeof helper.bashCommandWriteAnalysis !== 'function') return null
    // 判不出實際寫到哪(沒展開的 $X / ~- 落在受管範圍的樣子、cd - / popd 回到原目錄)→ 不延後,照修前擋(BL-222 必修 1(c))
    const analysis = helper.bashCommandWriteAnalysis(command, cwd)
    if (!analysis || analysis.uncertain !== false || !Array.isArray(analysis.targets)) return null
    const targets = helper.governedWriteTargets(analysis.targets, { command })
    return siblingRootForTargets(targets)
  } catch {
    return null
  }
}

function nearestExistingAncestorLiteral(path) {
  let cursor = resolve(path)
  for (;;) {
    try {
      if (statSync(cursor).isDirectory()) return cursor
    } catch {}
    const parent = dirname(cursor)
    if (parent === cursor) return cursor
    cursor = parent
  }
}

function targetGovernanceRole(root, repositoryPath) {
  const parts = String(repositoryPath || '').split('/')
  if (!repositoryPath || isAbsolute(repositoryPath) || repositoryPath.includes('\\')
    || parts.some((part) => !part || part === '.' || part === '..')) {
    throw new Error('target role manifest path is unsafe')
  }
  const target = resolve(root, repositoryPath)
  if (!isContainedPath(root, target)) throw new Error('target role manifest escapes the project root')
  if (!existsSync(target)) return null
  let cursor = root
  for (const part of parts) {
    cursor = join(cursor, part)
    const info = lstatSync(cursor)
    if (info.isSymbolicLink()) throw new Error('target role manifest crosses a symbolic link')
  }
  const info = lstatSync(target)
  if (!info.isFile() || info.nlink !== 1 || info.size > 1024 * 1024 || realpathSync(target) !== target) {
    throw new Error('target role manifest is not one bounded canonical regular file')
  }
  const document = JSON.parse(readFileSync(target, 'utf8'))
  if (!document || typeof document !== 'object' || Array.isArray(document)
    || typeof document.defaultRole !== 'string' || !document.defaultRole) {
    throw new Error('target role manifest has no valid defaultRole')
  }
  return document.defaultRole
}

let targetRoleActive = true
if (targetRole) {
  let observedTargetRole
  try {
    observedTargetRole = targetGovernanceRole(PROJECT_ROOT, marketplaceTransport.targetRoleManifest)
  } catch (error) {
    failIntegrity(`provider hook adapter blocked:target role manifest is invalid:${error.message}`)
  }
  if (observedTargetRole !== targetRole) {
    targetRoleActive = false
  }
}
function createOpenHookToolProfile() {
  const firstExisting = (candidates) => candidates.find((candidate) => existsSync(candidate)) || ''
  const executablePath = process.env.PATH
    || '/usr/bin:/bin:/usr/sbin:/sbin:/usr/local/bin:/opt/homebrew/bin'
  // Hooks call git / jq / perl / python3 BY NAME, so the property that must hold is "the name
  // resolves on the PATH the child receives" — not "a file exists at one hard-coded location"
  // (M37). Before 2026-10-07 nothing checked it: with jq absent every jq-reading hook got empty
  // fields, took its early `exit 0`, and reported a clean pass (58 bash hooks call jq; exactly one
  // guarded it, silently). One declared tool set (CLOSED_HOOK_TOOL_LABELS, shared with the sealed
  // profile) is verified once here instead of 58 per-hook guards.
  const resolvesOnHookPath = (label) => executablePath.split(':').some((directory) => {
    if (!directory || !isAbsolute(directory)) return false
    const candidate = join(directory, label)
    try {
      if (!statSync(candidate).isFile()) return false
      accessSync(candidate, fsConstants.X_OK)
      return true
    } catch {
      return false
    }
  })
  const executables = Object.freeze({
    bash: firstExisting(['/bin/bash', '/usr/bin/bash']),
    git: firstExisting(['/usr/bin/git', '/opt/homebrew/bin/git', '/usr/local/bin/git']),
    jq: firstExisting(['/usr/bin/jq', '/opt/homebrew/bin/jq', '/usr/local/bin/jq']),
    node: process.execPath,
    python3: firstExisting(['/usr/bin/python3', '/opt/homebrew/bin/python3', '/usr/local/bin/python3']),
  })
  const missingTools = CLOSED_HOOK_TOOL_LABELS.filter((label) => {
    if (label === 'node') return !executables.node
    if (label === 'bash') return !executables.bash || !resolvesOnHookPath('bash')
    return !resolvesOnHookPath(label)
  })
  // G4 複核(2026-10-07):缺工具時**不再整批跳過**(那樣連只需要 bash / jq / node 的核准閘也一起失效)。
  // 判準改成「這支 hook 這次**實際呼叫了**缺的工具」—— 直接量要保證的性質,而不是猜它需要什麼(M37):
  // 每個缺的工具在 PATH 最後放一支探針,被呼叫就留下記錄並以 127 結束(與找不到指令同一個結束碼),
  // 派送迴圈在每支 hook 跑完後讀記錄。沒用到缺的工具的 hook 照常執行、照常擋。
  const probes = materializeMissingToolProbes(missingTools.filter((label) => !['bash', 'node'].includes(label)))
  return Object.freeze({
    executables,
    executablePath: probes ? `${executablePath}:${probes.bin}` : executablePath,
    homeDirectory: process.env.HOME || tmpdir(),
    tempDirectory: tmpdir(),
    profileSha256: 'unsealed',
    missingTools: Object.freeze(missingTools),
    missingToolHits: probes?.hits || null,
    verify: () => {},
  })
}

const missingToolProbeRoots = new Set()
process.on('exit', () => {
  for (const root of missingToolProbeRoots) {
    try { rmSync(root, { recursive: true, force: true }) } catch {}
  }
})
function materializeMissingToolProbes(labels) {
  if (!labels.length) return null
  const root = mkdtempSync(join(tmpdir(), 'governance-hook-tool-probe-'))
  missingToolProbeRoots.add(root)
  const bin = join(root, 'bin')
  const hits = join(root, 'hits')
  mkdirSync(bin, { mode: 0o700 })
  mkdirSync(hits, { mode: 0o700 })
  const quoted = (value) => `'${String(value).replaceAll("'", "'\\''")}'`
  // 旁路呼叫(hooks/_log-fire.sh 的紀錄:檔頭寫明「失敗也不影響 hook」)會設 GOVERNANCE_TOOL_PROBE_SIDE_CHANNEL=1;
  // 那種呼叫不算「這支 hook 需要這個工具」—— 否則開了紀錄又缺 python3 時,只是紀錄寫不成,核准閘就被當成跑不起來
  //(G4 複核二)。這個變數不在子行程環境白名單裡,外部帶不進來,只有 hook 自己的旁路程式碼能設。
  for (const label of labels) {
    writeFileSync(join(bin, label), [
      '#!/bin/sh',
      'if [ "${GOVERNANCE_TOOL_PROBE_SIDE_CHANNEL:-}" != 1 ]; then',
      `  : > ${quoted(join(hits, label))} 2>/dev/null`,
      `  printf '%s\\n' ${quoted(`GOVERNANCE_WARNING: hook tool missing: ${label}`)} >&2`,
      'fi',
      'exit 127',
      '',
    ].join('\n'), { mode: 0o700 })
  }
  return { bin, hits }
}

// Labels of missing tools the last child actually invoked; the record is cleared for the next child.
function takeMissingToolHits() {
  const hits = hookToolProfile.missingToolHits
  if (!hits) return []
  let labels = []
  try {
    labels = readdirSync(hits).sort()
    for (const label of labels) rmSync(join(hits, label), { force: true })
  } catch {
    labels = ['<probe-unreadable>']
  }
  return labels
}

let hookToolProfile
try {
  hookToolProfile = sealedHookGuardsEnabled
    ? materializeClosedHookToolProfile({ repoRoot: PROJECT_ROOT })
    : createOpenHookToolProfile()
} catch (error) {
  // The sealed lane pins the same tool set; a missing interpreter there is named, not an
  // anonymous "internal failure".
  failIntegrity(`provider hook adapter blocked:HOOK_TOOL_PROFILE_UNAVAILABLE:${error?.message || 'unknown'}`)
}
hookToolProfile.verify()

const registeredDescriptors = Object.entries(registrations.hooks || {}).flatMap(([event, groups]) =>
  groups.flatMap((group, groupIndex) => group.hooks.map((descriptor) => ({
    event,
    groupIndex,
    matcher: group.matcher,
    descriptor,
  }))))
if (singleHookMode
  && !registeredDescriptors.some((item) =>
    item.descriptor.kind === 'hook' && item.descriptor.hook === hookName)) {
  fail(`provider hook adapter blocked:hook is not registered:${hookName}`)
}
// 2026-11-26(gate-census C 組判定 B2):設定帶 `--group-id` 時,群組照穩定 id 找,序號只是舊入口的相容欄位 ——
// 只認序號時,session 載入的設定與工作樹版本一錯開就可能靜默派到另一組 hook。id 由 provider-hook-output-transport
// 的 providerHookGroupId 算(產生器、本入口、可達性閘同一支)。找不到(群組內容變了或已刪)→ 走下面「沒登記」通知。
// 沒帶 id 的設定(舊設定檔、consumer 的舊檢視):照登記身分對應 —— BL-349(2026-12-08)改前照序號,主資料夾被平台鎖住的
// 舊 .claude/settings.json(PreToolUse 8 組)對上 161 的登記表(9 組,第 3 組新插)後,第 3–7 組每次都 payload mismatch、
// 整批放行。現在讀 session 專案裡 provider 的設定檔(providers.json 的 hookConfig),用設定檔裡這一組的 matcher 與它在同
// matcher 各組中的序位對到登記表(transport 的 resolveLegacyProviderHookGroup);設定檔讀不到才照序號(舊行為)。
// 現況(0.1.0-beta.152 起):DS repo 產生的 provider 檢視每條派工命令都帶 `--group-id`(開關 = transport 的
// PROVIDER_HOOK_GROUP_ID_IN_VIEWS = true),可達性閘同時要求每條都帶,所以 DS repo 的 session 都照 id 派工。
// 經過(F3-fix-anchor,2026-11-26):PR #174 的 governance-anchor 用 protected main 那份 contract.mjs 驗候選樹,當時那份
// 不認得 `--group-id`,所以 0.1.0-beta.151 先讓入口(這裡)與驗證器認得 id、產出不帶;main 認得之後才打開輸出。
const {
  providerHookGroupId,
  projectProviderHookMatcher,
  providerPatchWrites,
  resolveLegacyProviderHookGroup,
  resolveLegacyProviderHookDispatch,
  legacyUnreachableProviderHookGroups,
} = await import('./lib/provider-hook-output-transport.mjs')
function readLegacyViewHooks() {
  try {
    if (typeof provider?.hookConfig !== 'string' || !provider.hookConfig || isAbsolute(provider.hookConfig)) return null
    const configPath = resolve(PROJECT_ROOT, provider.hookConfig)
    if (!isContainedPath(PROJECT_ROOT, configPath) || lstatSync(configPath).isSymbolicLink()) return null
    const hooks = JSON.parse(readFileSync(configPath, 'utf8'))?.hooks
    return hooks && typeof hooks === 'object' && Array.isArray(hooks[requestedEvent]) ? hooks : null
  } catch {
    return null
  }
}
const legacyViewHooks = batchMode && requestedGroupId === null ? readLegacyViewHooks() : null
const resolveLegacyGroupFor = (event, groupIndex) => resolveLegacyProviderHookGroup({
  event,
  groupIndex,
  viewGroups: legacyViewHooks?.[event] || [],
  registrationGroups: registrations.hooks?.[event] || [],
  matcherAliases: provider?.adapter?.hookView?.matcherAliases || {},
})
const legacyGroupResolution = legacyViewHooks ? resolveLegacyGroupFor(requestedEvent, Number(requestedGroupText)) : null
// BL-536(2026-12-15):舊設定檔(沒帶 --group-id、讀得到設定檔)改在工具已知之後照登記表派工(transport 的
// resolveLegacyProviderHookDispatch):這個入口跑自己認領的組,命中這個工具的入口裡位置最前面的那一個再代跑沒人認領的組。
// 主資料夾被平台鎖住的舊設定因此不必跟著登記表改組號 —— 登記表在某個 matcher 多加一組,改前那個 matcher 的每個入口都「沒登記」、
// 那幾組全部不跑;改後照跑。「沒登記」的紅因此延到工具已知之後才判(下面 legacyDispatch 那段)。
const legacyDispatchMode = batchMode && requestedGroupId === null && legacyViewHooks !== null
let legacyDispatch = null
const requestedGroupIndex = !batchMode
  ? null
  : requestedGroupId === null
    ? (legacyGroupResolution ? legacyGroupResolution.index : Number(requestedGroupText))
    : (() => {
        const matches = (registrations.hooks?.[requestedEvent] || [])
          .map((group, index) => [index, group])
          .filter(([, group]) => providerHookGroupId(requestedEvent, group) === requestedGroupId)
        return matches.length === 1 ? matches[0][0] : null
      })()
const requestedGroup = batchMode && requestedGroupIndex !== null
  ? registrations.hooks?.[requestedEvent]?.[requestedGroupIndex] ?? null
  : null
// BL-498(2026-12-14):舊設定檔某個 matcher 只有 1 組、登記表同 matcher 拆成多組 → 這個入口照登記表順序把那幾組都跑
//(transport 的 resolveLegacyProviderHookGroup「聯集」;那幾組共用同一個投影後的 matcher,下面的 matcher 檢查用第一組即可)。
// 其餘情況(帶 id、照序號、一般的舊設定對應)都是單一組。
const requestedGroupIndices = new Set(requestedGroupId === null && legacyGroupResolution?.index !== null && legacyGroupResolution?.indices
  ? legacyGroupResolution.indices
  : (requestedGroupIndex === null ? [] : [requestedGroupIndex]))
function failNotRegistered() {
  // 2026-11-26(gate-census C 組判定 B2):改前這裡發生在 failureNoticeEvent 設定之前,一般模式只寫 stderr,
  // exit 0 時模型看不到 —— 11-23 到 11-25 用 shell 寫產品檔的那條批准閘路徑整整兩天沒跑,代理不知道。
  // 現在送模型看得到的通知並附修法;同一 session、同一 event/群組只送一次(連續上千次呼叫不灌爆 context)。
  if (!hookStrictIntegrity && firstAdapterNotice(`not-registered\0${requestedEvent}\0${requestedGroupText}`)) {
    failureNoticeEvent = requestedEvent
  }
  fail(`provider hook adapter blocked:event/group is not registered:${requestedEvent}:${requestedGroupText}${requestedGroupId ? `#${requestedGroupId}` : ''}`
    + (legacyGroupResolution?.reason ? `(舊設定檔照登記身分對不上:${legacyGroupResolution.reason})` : '')
    + '(session 載入的 hook 設定與工作樹的 registrations.json 版本不一致:把工作樹更新到與設定同一版,或重開 session;'
    + '這一群在本 session 都不會執行,同一 session 只通知一次)')
}
if (batchMode && !requestedGroup && !legacyDispatchMode) failNotRegistered()
// BL-349:舊設定檔對得上、但跟登記表不同步(插過組 / 有組沒入口)→ 大聲說,同一 session 只說一次(下面派工前送出);
// 沒入口的群組逐 event 列(每個 event 各算一次,同一支純函式)。
// BL-536:只列真的不會跑的組 —— 設定檔裡沒有任何入口會對它的工具觸發(其餘沒入口的組由 legacyDispatch 代跑)。
const legacyUncovered = legacyDispatchMode
  ? Object.keys(registrations.hooks || {}).flatMap((event) => legacyUnreachableProviderHookGroups({
    viewGroups: legacyViewHooks?.[event] || [],
    registrationGroups: registrations.hooks?.[event] || [],
  }).map((item) => `${event} 第 ${item.index} 組「${item.matcher || '(全部)'}」`))
  : []
const legacyViewOutOfSync = legacyDispatchMode
  && (!legacyGroupResolution?.inSync || legacyUncovered.length > 0)
// 送出那一刻才記「本 session 已通知」(中途早退的呼叫不吃掉這一次)。
const takeLegacyViewNotice = () => (legacyViewOutOfSync && firstAdapterNotice(`legacy-view\0${provider?.id || ''}`)
  ? `硬碟上的 ${provider?.hookConfig || 'provider 設定檔'} 比工作樹的登記表(registrations.json)舊:派工命令沒帶 --group-id,`
    + `已在執行時照登記表派工(例:${requestedEvent} 第 ${requestedGroupText} 組 → 登記表第 ${(legacyDispatch?.indices ?? legacyGroupResolution?.indices ?? []).join('、') || '(本次由同工具的其他入口代跑)'} 組`
    + `${legacyDispatch?.adopted?.length ? `,其中第 ${legacyDispatch.adopted.join('、')} 組沒有對得上的入口,由這個入口代跑` : ''}`
    + `${legacyGroupResolution?.union ? ',登記表拆成幾組的,這個入口依序全跑、不並行' : ''}),檢查照跑。`
    + (legacyUncovered.length
      ? `登記表有、這份設定檔沒有入口、本 session 不會跑的群組:${legacyUncovered.join('、')}。`
      : '')
    + '修法:把設定檔更新到與工作樹同一版(被平台鎖住時見待辦 BL-349);同一 session 只通知一次。'
  : null)
// From here on an ordinary-lane failure is announced on this event's context channel (fail()).
failureNoticeEvent = requestedEvent
  ?? registeredDescriptors.find((item) => item.descriptor.hook === hookName)?.event
  ?? null

// A degraded or skipped hook must never read as a clean pass. In the ordinary lane the adapter is
// fail-open by design (hooks accelerate; protected CI is the trust boundary), so the honest outcome
// is a model-visible notice through the provider's own context channel — stderr alone is invisible
// to the model on exit 0 (M37: 沒觀察到 ≠ 沒發生).
function emitGovernanceNotice(event, message, { stderr = true } = {}) {
  if (stderr) writeStderrRecord(`GOVERNANCE_WARNING: ${String(message).slice(0, 900)}`)
  let output = null
  try {
    output = formatProviderHookContext({
      transport: provider.runtime?.contextOutputTransport,
      event,
      message,
      stopHookActive: payloadStopHookActive,
    })
  } catch {
    output = null
  }
  if (!output) return
  // Runs before the batch output budget exists; the notice is one small fixed record, so it is
  // written synchronously like writeStderrRecord instead of through writeBoundedProviderOutput.
  const record = Buffer.from(`${JSON.stringify(output)}\n`, 'utf8')
  let offset = 0
  while (offset < record.length) {
    const count = writeSync(1, record, offset, record.length - offset)
    if (count <= 0) break
    offset += count
  }
}

// 一般模式的批次派工已在入口前段讀過 stdin(早退要看 payload);其餘模式在這裡才讀,順序與改前相同。
const providerInput = preReadProviderInput ?? await readProviderHookInput()
if (providerInput.overflow) {
  fail(`provider hook adapter blocked:input exceeds ${MAX_PROVIDER_HOOK_INPUT_BYTES} bytes`)
}
const inputChunks = providerInput.chunks
const inputBytes = providerInput.bytes
if (!targetRoleActive) {
  clearTimeout(providerHookBatchDeadline)
  cleanupPrivateSnapshots()
  process.exit(0)
}
let raw
try {
  raw = new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(inputChunks, inputBytes))
} catch {
  fail('provider hook adapter blocked:input is not strict UTF-8')
}
let input
try {
  input = JSON.parse(raw || '{}')
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new TypeError('payload must be an object')
  }
} catch (error) {
  fail(`provider hook adapter blocked:invalid JSON payload:${error.message}`)
}
if (typeof input.stop_hook_active === 'boolean') payloadStopHookActive = input.stop_hook_active

if (authorityDecisionMode) {
  const expectedKeys = [
    'operationText',
    'runtimeSurface',
    'schemaVersion',
    'scopeNonce',
    'sessionId',
    'target',
    'userMessages',
    ...(authorityDecisionMode === 'verify' ? ['receipt'] : []),
  ].sort(compareUtf8Bytes)
  const actualKeys = Object.keys(input).sort(compareUtf8Bytes)
  if (input.schemaVersion !== 1
    || actualKeys.length !== expectedKeys.length
    || actualKeys.some((key, index) => key !== expectedKeys[index])) {
    fail('provider hook adapter blocked:authority decision input has an open or incomplete shape')
  }
  try {
    const receiptContractPath = resolve(
      hookCorpusSnapshot.root,
      AUTHORITY_DECISION_RECEIPT_CONTRACT_PATH,
    )
    const classifierPath = resolve(
      hookCorpusSnapshot.root,
      'packages/design-system/ds-canonical/hooks/lib/approval-evidence.mjs',
    )
    const authorityPolicyPath = resolve(hookCorpusSnapshot.root, 'AGENTS.md')
    const snapshotProviderRegistryPath = resolve(
      hookCorpusSnapshot.root,
      'packages/governance/canonical/providers.json',
    )
    for (const [path, label] of [
      [receiptContractPath, 'authority receipt contract'],
      [classifierPath, 'authority classifier'],
      [authorityPolicyPath, 'authority policy'],
      [snapshotProviderRegistryPath, 'provider registry'],
    ]) {
      if (!isContainedPath(hookCorpusSnapshot.root, path)) {
        fail(`provider hook adapter blocked:${label} escaped the authenticated corpus`)
      }
    }
    const receiptContract = await import(pathToFileURL(receiptContractPath).href)
    const classifier = await import(pathToFileURL(classifierPath).href)
    const evidenceInput = {
      authorityPolicyBytes: readFileSync(authorityPolicyPath),
      classifierSourceBytes: readFileSync(classifierPath),
      receiptContractSourceBytes: readFileSync(receiptContractPath),
      classifier,
      providerRegistry: registry,
      providerId: provider.id,
      runtimeSurface: input.runtimeSurface,
      sessionId: input.sessionId,
      scopeNonce: input.scopeNonce,
      target: input.target,
      operationText: input.operationText,
      userMessages: input.userMessages,
    }
    let receipt
    if (authorityDecisionMode === 'prepare') {
      receipt = receiptContract.prepareAuthorityDecisionReceipt(evidenceInput)
    } else {
      receiptContract.verifyAuthorityDecisionReceipt({
        receipt: input.receipt,
        ...evidenceInput,
      })
      receipt = input.receipt
    }
    const body = Buffer.from(`${JSON.stringify(receipt, null, 2)}\n`, 'utf8')
    let offset = 0
    while (offset < body.length) {
      const count = writeSync(1, body, offset, body.length - offset)
      if (count <= 0) fail('provider hook adapter blocked:authority decision receipt output did not advance')
      offset += count
    }
    cleanupPrivateSnapshots()
    process.exit(receipt.classification.decision === 'approved'
      ? 0
      : (provider.blockingExitCode || 2))
  } catch (error) {
    fail(`provider hook adapter blocked:authority decision receipt rejected:${error?.code || error?.message || 'UNKNOWN'}`)
  }
}

let siblingCheckoutActive = false
// 副本裡不派工的「讀對話紀錄」hook,併進後段給模型看的降級名單(degradedHooks 在後面才宣告)。
const siblingDeferredRecords = []
if (!hookStrictIntegrity && batchMode) {
  const sibling = siblingCheckoutRoot(input)
  if (sibling) {
    siblingCheckoutActive = true
    PROJECT_ROOT = sibling.root
    input.tool_input = {
      ...input.tool_input,
      ...(typeof input.tool_input.file_path === 'string' ? { file_path: sibling.realTarget } : { notebook_path: sibling.realTarget }),
    }
    observeBatch(`sibling-checkout:${PROJECT_ROOT}`)
  }
}
// ── BL-450(2026-12-12):發布工具不是寫 repo 檔,參數要原樣交給判內容的 hook ─────────────────────────────────
// 改前:下方 compactToolInput 對非寫檔工具只留 command / prompt / script / skill / args —— publish_version 的 content 被丟掉,
// 檢視頁發布閘(check_review_page_publish.sh)真頁假頁都判「沒有字串 content」而擋;publish_files 的 files[].path 被正規化
// 當成「改到的檔」(providers.json 的 pathArrayFields 含 tool_input.files / tool_input.edits),路徑在 repo 外 → OUTSIDE_REPOSITORY,
// 一般模式整批放行、閘根本沒跑。哪些工具算發布、閘讀哪些欄位,只住閘自己的 lib(review-page-guard.mjs 的 PUBLISH_TOOLS /
// DOCS_TOOLS 與 publishedTexts / allStrings),這裡讀同一份清單,不另抄工具名:
//   - 正規化時把這些工具的 tool_input 換成空物件(它們不寫 repo 檔,不得產生「改到的檔」);
//   - 轉交:artifact 發布工具照閘自己列的欄位(PUBLISH_TOOL_FIELDS);Claude Docs 三支的參數形狀不固定、閘讀全部字串(allStrings),整份轉交。
// 載不到閘的 lib → 照改前(publish_version 會被閘以「判不到內容」擋、不會變鬆)。
let publishToolKind = null
let publishToolFields = []
// SendUserFile(BL-725):傳檔也是發布,files 是要送的檔不是「改到的檔」—— 同一個理由原樣轉交(files / caption),由閘判是不是檢視頁。
// Artifact(BL-725):Claude Code 內建的發布工具,file_path 是要發的頁,同一個理由。
// 這一行只是省下別的工具載入閘的 lib;漏了哪一支,test_check_review_page_publish.sh「每一種發布工具都跑三面」會紅。
if (typeof input.tool_name === 'string' && /^(?:mcp__|SendUserFile$|Artifact$)/.test(input.tool_name)) {
  try {
    const guardRoot = resolve(hookCorpusSnapshot.root, registry.canonical.roots.hooks)
    const guardPath = resolve(guardRoot, 'lib/review-page-guard.mjs')
    if (isContainedPath(guardRoot, guardPath) && existsSync(guardPath)) {
      const guard = await import(pathToFileURL(guardPath).href)
      if (Array.isArray(guard.PUBLISH_TOOLS) && guard.PUBLISH_TOOLS.includes(input.tool_name)) {
        publishToolKind = 'artifact'
        publishToolFields = guard.PUBLISH_TOOL_FIELDS?.[input.tool_name] ?? []
      } else if (typeof guard.SEND_FILE_TOOL === 'string' && guard.SEND_FILE_TOOL === input.tool_name) publishToolKind = 'send-file'
      else if (typeof guard.isDocsTool === 'function' ? guard.isDocsTool(input.tool_name) : (Array.isArray(guard.DOCS_TOOLS) && guard.DOCS_TOOLS.includes(input.tool_name))) publishToolKind = 'docs'
    }
  } catch {
    publishToolKind = null
  }
}
const hookInput = normalizeProviderHookInput({
  provider,
  input: publishToolKind ? { ...input, tool_input: {} } : input,
  repoRoot: PROJECT_ROOT,
  limits: providerHookNormalizationLimits,
  checkpoint: (label) => remainingProviderHookBatchMs(`normalize:${label}`),
})
observeBatch(`normalized:${inputBytes}`)
if (hookInput.issues.length) fail(providerHookIssueMessage(hookInput.issues[0]))
if (hookInput.records.length > MAX_PROVIDER_HOOK_CHANGED_FILE_COUNT) {
  fail(`provider hook adapter blocked:changed-file count exceeds ${MAX_PROVIDER_HOOK_CHANGED_FILE_COUNT}`)
}
const { event, tool, operation } = hookInput.normalized
failureNoticeEvent = event || failureNoticeEvent
// BL-467:provider 別名裡寫成 `^…$` 的值是「工具名形狀」(例 claude 的 Claude Docs:connector 名每個環境不同,
// 別名 ^mcp__.+__update$)。provider 設定檔照它派工(Claude Code:matcher 含這類字元就當正規式比),入口這裡用同一份別名判,
// 不另抄形狀;登記表本身仍只寫全名(registrations.schema.json 的 matcher pattern)。
const isShapeAlias = (token) => typeof token === 'string' && token.length > 2 && token.startsWith('^') && token.endsWith('$')
const shapeAliasesFor = (token) => (provider?.adapter?.hookView?.matcherAliases?.[token] || []).filter(isShapeAlias)
const matchesShape = (token) => shapeAliasesFor(token).some((pattern) => {
  try { return new RegExp(pattern).test(tool) } catch { return false }
})
const patchWrites = providerPatchWrites({
  event, tool, mutation: hookInput.mutation, matcherAliases: provider?.adapter?.hookView?.matcherAliases,
})
const readsConversation = (item) => typeof item.descriptor.transcript === 'string' && item.descriptor.transcript !== 'none'
const matchesWrite = (matcher) => Boolean(matcher?.split('|').includes('Write'))
const matcherMatches = (matcher) => !matcher || matcher.split('|').includes(tool)
  || (patchWrites !== null && matchesWrite(matcher)) || matcher.split('|').some(matchesShape)
// 只讀的檢視頁工具。會寫檔、上傳、刪除的(upload_asset / copy_file / create_from_type / db_write_files / delete_artifact …)與不認得的都不在裡面:
// 它們沒跑到發布檢查時照舊提醒「檢查跳過」(BL-1266)
const READ_ONLY_PAGE_TOOL = /^(?:ArtifactComments|mcp__claude-artifacts__(?:guide|(?:get|list|read|describe)_[a-z_]+|db_(?:get|list|query|profiles|rules_get|usage|whoami)))$/u
const looselyMatches = (matcher) => {
  if (!matcher?.split('|').some((token) => shapeAliasesFor(token).length)) return false
  return new RegExp(projectProviderHookMatcher(matcher, provider.adapter.hookView.matcherAliases), 'i').test(tool)
}
let selectedRegistrations
if (singleHookMode) {
  selectedRegistrations = registeredDescriptors.filter((item) => (
    item.descriptor.kind === 'hook'
    && item.descriptor.hook === hookName
    && item.event === event
    && matcherMatches(item.matcher)
  ))
  if (selectedRegistrations.length !== 1) {
    fail(`provider hook adapter blocked:${hookName}:event/tool registration mismatch:${event || '<missing>'}:${tool || '<missing>'}`)
  }
} else {
  if (legacyDispatchMode && event === requestedEvent) {
    legacyDispatch = resolveLegacyProviderHookDispatch({
      event: requestedEvent,
      groupIndex: Number(requestedGroupText),
      tool,
      patchWrite: patchWrites !== null,
      viewGroups: legacyViewHooks?.[requestedEvent] || [],
      registrationGroups: registrations.hooks?.[requestedEvent] || [],
      matcherAliases: provider?.adapter?.hookView?.matcherAliases || {},
    })
    // 沒有要跑的組:不是最前面的入口而且自己的組對不上 → 那幾組由最前面的入口代跑,這個入口安靜結束;
    // 最前面的入口也沒有任何組 = 這個工具在登記表真的沒有組 → 照舊「沒登記」紅。
    if (!legacyDispatch.indices.length) {
      if (legacyDispatch.owner || legacyGroupResolution?.index !== null) failNotRegistered()
      process.exit(0)
    }
    requestedGroupIndices.clear()
    for (const index of legacyDispatch.indices) requestedGroupIndices.add(index)
  } else if (event !== requestedEvent || !matcherMatches(requestedGroup?.matcher)) {
    // BL-913:設定檔這一組的 matcher 帶「工具名形狀」(上面 shapeAliasesFor)時,整串被 Claude Code 當成不鎖頭尾的正規式,
    // 沒登記的工具(例 ArtifactComments 比中 Artifact)也會叫進來。設定帶 id、工具只讀、而且那串字照這種比法真的比得中它 = 是比對太鬆叫進來的,
    // 不是派錯組 → 這一組不適用,安靜結束。比不中的(Write 派到這一組)、沒有形狀別名的組、沒帶 id 的舊設定照舊紅。
    // 不分大小寫:實際看過 mcp__claude-artifacts__guide 被叫進來,它只有不分大小寫才比得中。
    if (requestedGroupId !== null && event === requestedEvent && READ_ONLY_PAGE_TOOL.test(tool) && looselyMatches(requestedGroup?.matcher)) process.exit(0)
    if (legacyDispatchMode && !requestedGroup) failNotRegistered()
    fail(`provider hook adapter blocked:event/group payload mismatch:${requestedEvent}:${requestedGroupText}:${event || '<missing>'}:${tool || '<missing>'}`)
  }
  selectedRegistrations = registeredDescriptors
    .filter((item) => item.event === requestedEvent && requestedGroupIndices.has(item.groupIndex))
    .map((item) => ({
      ...item,
      eligibility: resolveProviderHookEligibility({
        registry,
        providerId: provider.id,
        descriptor: item.descriptor,
        hasUsableVersionedTranscript,
      }),
    }))
    .filter((item) => item.eligibility.eligible)
  // 副本裡要讀 **user 授權** 的 hook(registrations.json 宣告 transcript: stable-required 的檔案寫入閘 = 核准閘)不派工。
  // 依據:F3 落地前的小樣本離線重放(gate-census C 組風險 ①)—— 今天工作流程子代理在副本改 DS 原始碼的真實 Edit / Write
  // 抽 20 筆,不論拿子代理自己的對話紀錄、還是官方文件寫的主 session 對話紀錄餵核准閘,20 筆全擋
  //(EXACT_UI_UX_TARGET_BINDING_MISSING 等):子代理的授權證據還沒有傳進來的方式。直接打開 = 所有工作流程的
  // DS 改動卡死;所以核准閘在副本的覆蓋維持改前(沒有),判準一個字都沒動,session 專案裡照常擋。
  // 不是靜默:同一 session、同一群告訴模型一次(firstAdapterNotice)。授權證據帶得進來之後拿掉這段即可。
  // transcript: optional 的寫入閘(check_ds_anchor_preflight.sh)看的不是授權,是「寫的人自己先讀過 DS 規格沒有」——
  // 證據就在寫的人自己的對話紀錄裡(siblingWriterTranscript),照跑(BL-798,2026-12-22;先前一起被拿掉,副本裡等於沒這道檢查)。
  let siblingDeferredHooks = []
  if (siblingCheckoutActive) {
    const writerTranscript = siblingWriterTranscript(input)
    const deferred = (item) => readsConversation(item) && (item.descriptor.transcript !== 'optional' || !writerTranscript)
    if (writerTranscript) input.transcript_path = writerTranscript
    siblingDeferredHooks = selectedRegistrations.filter(deferred).map((item) => item.descriptor.hook)
    selectedRegistrations = selectedRegistrations.filter((item) => !deferred(item))
  } else if (tool === 'Bash' && !hookStrictIntegrity) {
    // BL-222(2026-12-03):同一道閘對 Bash 的判定也照上面延後 —— 只限「Edit / Write 在副本裡會被延後的那幾支」
    //(讀對話紀錄、且也登記在檔案寫入工具上:核准閘),而且這個 Bash 指令的受管寫入全在同一份副本裡。
    // 只登記在 Bash 上、讀對話紀錄的 hook(例:check_solo_workflow.sh)不在此列,照常執行。
    // 改前:副本裡用 Edit 改 DS 原始碼不檢查、用 shell 改卻被擋(且 shell 寫入沒有任何 transcript 能放行),
    // 授權改由協調者合回時的規格核對判(rules/work-process.md「每一包」第 2 點),與 Edit 相同。
    const sameRuleAsFileWrite = (item) => readsConversation(item)
      && String(item.matcher || '').split('|').some((name) => FILE_WRITE_TOOLS.has(name))
    if (selectedRegistrations.some(sameRuleAsFileWrite) && await bashSiblingCheckoutRoot(input)) {
      siblingDeferredHooks = selectedRegistrations.filter(sameRuleAsFileWrite).map((item) => item.descriptor.hook)
      selectedRegistrations = selectedRegistrations.filter((item) => !sameRuleAsFileWrite(item))
      observeBatch('sibling-checkout-bash')
    }
  }
  if (siblingDeferredHooks.length
    && firstAdapterNotice(`sibling-deferred\0${requestedEvent}\0${requestedGroupText}`)) {
    const notice = `副本寫檔:${siblingDeferredHooks.join('、')} 要讀對話紀錄,子代理的證據帶不進副本(核准閘讀 user 授權;其他幾支找不到寫的人自己的對話紀錄才會列在這裡),`
      + '這幾支在副本裡不執行(Bash 寫入照同一支 helper 算出寫到哪,全部落在同一份副本才延後,任何一個在 session 專案或算不出來就照擋;'
      + '判準未動;授權由合回時的規格核對判)。'
      + '同組其他 hook 照常執行。同一 session 只通知一次。'
    if (selectedRegistrations.length) {
      for (const hookName of siblingDeferredHooks) siblingDeferredRecords.push({ hookName, detail: `${hookName}:SIBLING_CHECKOUT_CONVERSATION_EVIDENCE_NOT_CARRIED` })
      warnDegraded(notice)
    } else {
      emitGovernanceNotice(requestedEvent, notice)
    }
  }
  // 有 hook 要跑 → 通知併進這一批給模型看的 context(檔尾 batchDegradationNotice 旁);沒有 → 這裡就送(之後直接結束)。
  if (!selectedRegistrations.length) {
    const notice = takeLegacyViewNotice()
    if (notice) emitGovernanceNotice(requestedEvent, notice)
    const rootNotice = takeProjectRootSwitchNotice()
    if (rootNotice) emitGovernanceNotice(requestedEvent, rootNotice, { stderr: false })
  }
  if (!selectedRegistrations.length) {
    // Zero eligible hooks for this event payload is an ordinary no-op (for example a
    // transcript-bound or peer-bound hook in an environment without that capability),
    // never an integrity failure.
    clearTimeout(providerHookBatchDeadline)
    cleanupPrivateSnapshots()
    process.exit(0)
  }
}
if (selectedRegistrations.length > MAX_PROVIDER_HOOK_DESCRIPTOR_COUNT) {
  fail(`provider hook adapter blocked:descriptor count exceeds ${MAX_PROVIDER_HOOK_DESCRIPTOR_COUNT}`)
}
observeBatch(`selected:${selectedRegistrations.map((item) => item.descriptor.hook).join(',')}`)

const rawToolInput = input.tool_input && typeof input.tool_input === 'object' && !Array.isArray(input.tool_input)
  ? input.tool_input
  : {}
const compactToolInput = {}
if (operation !== 'write') {
  // effort(BL-750,2026-12-20):派工的算力檔。check_audit_sample_escape.sh(BL-571)比對 prompt 裡「<檔名>算力」與 tool_input.effort,
  // 改前這裡沒轉 effort → 子 hook 一律讀成「沒寫」,派工寫了 effort 仍被誤擋(錨:0.1.0-beta.168 協調者 2026-12-19T14:25:57Z 派工 effort xhigh,
  // hook 回「這次派工 effort = 沒寫」)。
  for (const field of ['command', 'prompt', 'script', 'skill', 'args', 'effort']) {
    if (typeof rawToolInput[field] === 'string') compactToolInput[field] = rawToolInput[field]
  }
}
// BL-1548:背景代理的報告在它自己呼叫 SubagentHandback 的 message;只為這個工具轉交,別的工具的 message(例:傳訊)不帶進來
if (tool === 'SubagentHandback' && typeof rawToolInput.message === 'string') compactToolInput.message = rawToolInput.message
// Keep question details only for the dedicated PreToolUse registration.
if (event === 'PreToolUse' && selectedRegistrations.some(({ descriptor }) => descriptor.hook === 'check_user_question.sh')) {
  compactToolInput.questions = rawToolInput.questions
}
// BL-450:發布工具的參數(見上方 publishToolKind 的說明;形狀由閘自己判,形狀不認得閘會擋並指名)
if (publishToolKind === 'docs') {
  Object.assign(compactToolInput, rawToolInput)
} else if (publishToolKind === 'artifact') {
  for (const field of publishToolFields) {
    if (rawToolInput[field] !== undefined) compactToolInput[field] = rawToolInput[field]
  }
} else if (publishToolKind === 'send-file') {
  for (const field of ['files', 'caption']) {
    if (rawToolInput[field] !== undefined) compactToolInput[field] = rawToolInput[field]
  }
}
const changedFiles = hookInput.records.map((record) => {
  const source = record.source && typeof record.source === 'object' && !Array.isArray(record.source)
    ? record.source
    : {}
  return {
    path: record.path,
    ...(typeof record.content === 'string' && record.content.length
      ? { content: record.content }
      : {}),
    ...(typeof source.old_string === 'string' ? { old_string: source.old_string } : {}),
    // 一次全部取代也要轉:少了它,自己算「寫完的樣子」的 hook 只會換掉第一處
    ...(source.replace_all === true ? { replace_all: true } : {}),
  }
})

// 這個工作階段是不是別的工作階段派出去的(2027-01-01;user:「你可以請你的子session若沒有要我決定的事情不要一直傳手機推播通知給我嗎？」;
// 規則正本 rules/work-process.md「派工單」)。hook 拿到的對話紀錄只有尾端一段,長對話看不到第一則,所以在入口判、只把結論轉交。
// 平台的直接欄位(get_session 的 lineage.depth)不在 hook 輸入與對話紀錄裡(2027-01-01 實查),改認下面幾種(M37:都是代理):
//   peer   = 第一則訊息的來源欄位寫明是別的代理送的(turnOrigin / origin.kind = peer);
//   prompt = 第一則訊息有派工單規定要寫的那一行;brief = 它指到的 .md 有那一行。兩邊同一支判斷(hasDispatchRulesLine):
//            「共用規則:<路徑/>work-process.md「派工單」」整句都在才算;只提到檔名與段名、或緊接在引號後面(引用它)都不算 ——
//            使用者貼給新協調者的交接訊息、協調者的交接檔都會這樣提到它,認成派出去的 = 使用者收不到推播。
//   seed   = 第一則訊息是開工作階段的工具(create_session)帶進來的:紀錄寫 clientPlatform = claude_code_mcp_seed(2027-01-01 在派出去的一台讀到;
//            欄位沒有公開文件,換版可能變 → 變了就退回上面幾種)。派工漏寫那一行也認得出來;使用者之後自己在那一台打過字(spokenByUser,整份紀錄都看)→ 不算。
// 會分開的情況:不是那個工具開的、派工又沒寫那一行或換句話講 → 判不出,照使用者直接對話(派工單另有「不推播」一條);使用者自己貼一份派工單開工、
// 引用時沒加引號、或後來直接在派出去的那一台說話 → 仍算派出去的;使用者請 AI 用那個工具開一台給他自己用,他打第一句之前也算。讀不到、解析不了 → 空字串(hook 放行)。
// 紀錄從壓縮摘要開始(真正的第一則不在了)→ 也判不出:摘要的來源欄位沿用上一回合的,不是第一則的(2027-01-01 核對)。
const DISPATCH_RULES_LINE = /(?<![「『"'`“‘])共用規則\s*[:：]\s*`?(?:[^\s`「」]*\/)?work-process\.md`?\s*「派工單」/u
const hasDispatchRulesLine = (text) => DISPATCH_RULES_LINE.test(text)
const DISPATCH_HEAD_BYTES = 4 * 1024 * 1024
const DISPATCH_BRIEF_BYTES = 1024 * 1024
function readHead(path, maximumBytes) {
  const handle = openSync(path, fsConstants.O_RDONLY | (fsConstants.O_NOFOLLOW ?? 0) | (fsConstants.O_NONBLOCK ?? 0))
  try {
    const info = fstatSync(handle)
    if (!info.isFile()) return ''
    const body = Buffer.allocUnsafe(Math.min(info.size, maximumBytes))
    return body.subarray(0, readSync(handle, body, 0, body.length, 0)).toString('utf8')
  } finally {
    closeSync(handle)
  }
}
/** 這一筆是不是使用者自己打的:一般訊息,或 AI 忙時打的(排隊訊息是 attachment、沒有 role;形狀見 hooks/lib/_turn_boundary.sh)。 */
function spokenByUser(record) {
  const queued = record?.type === 'attachment' ? record.attachment : null
  if (queued) return queued.type === 'queued_command' && queued.commandMode === 'prompt' && queued.isMeta !== true && queued.origin?.kind === 'human'
  return (record?.type ?? 'user') === 'user' && record?.message?.role === 'user' && (record.turnOrigin === 'human' || record.origin?.kind === 'human')
}
/** 認出 seed 之後才看整份:他第一次打字可能在開頭那 4MB 之後。讀不完就當他打過(不擋)。 */
function userSpoke(transcriptPath) {
  try {
    return readHead(transcriptPath, Infinity).split('\n').some((line) => {
      if (!line.includes('"human"')) return false
      try { return spokenByUser(JSON.parse(line)) } catch { return false }
    })
  } catch { return true }
}
function dispatchedSessionEvidence(transcriptPath) {
  if (typeof transcriptPath !== 'string' || !isAbsolute(transcriptPath.trim())) return ''
  let head
  try { head = readHead(transcriptPath.trim(), DISPATCH_HEAD_BYTES) } catch { return '' }
  for (const line of head.split('\n')) {
    if (!line.includes('"role":"user"')) continue
    let record
    try { record = JSON.parse(line) } catch { continue }
    if ((record?.type ?? 'user') !== 'user' || record.message?.role !== 'user') continue
    if (record.isCompactSummary === true) return ''
    const fromPeer = record.turnOrigin === 'peer' || record.origin?.kind === 'peer'
    if (!fromPeer && record.isMeta === true) continue
    const content = record.message.content
    const text = typeof content === 'string' ? content
      : Array.isArray(content) ? content.map((item) => (item?.type === 'text' && typeof item.text === 'string' ? item.text : '')).join('\n') : ''
    if (!text.trim()) continue
    if (fromPeer) return 'peer'
    if (hasDispatchRulesLine(text)) return 'prompt'
    const briefs = [...new Set(text.match(/[^\s`「」『』"'()（）<>,，。;；:：、]+\.md(?![\w-])/gu) ?? [])].slice(0, 8)
    if (briefs.some((brief) => {
      try { return hasDispatchRulesLine(readHead(resolve(PROJECT_ROOT, brief), DISPATCH_BRIEF_BYTES)) } catch { return false }
    })) return 'brief'
    return record.clientPlatform === 'claude_code_mcp_seed' && !userSpoke(transcriptPath.trim()) ? 'seed' : ''
  }
  return ''
}

function copyOptionalString(target, key, value) {
  if (value === undefined || value === null) return
  if (typeof value !== 'string') fail(`provider hook adapter blocked:${key} must be a string`)
  target[key] = value
}

const normalizedBase = {
  hook_event_name: event,
  event,
  tool_name: tool,
  tool,
  operation,
  tool_input: compactToolInput,
}
if (input.session_id !== undefined && input.session_id !== null) {
  if (typeof input.session_id !== 'string') {
    fail('provider hook adapter blocked:session_id must be a string')
  }
  if (Buffer.byteLength(input.session_id, 'utf8') > MAX_PROVIDER_HOOK_SESSION_IDENTIFIER_BYTES) {
    fail(`provider hook adapter blocked:session_id exceeds ${MAX_PROVIDER_HOOK_SESSION_IDENTIFIER_BYTES} bytes`)
  }
  normalizedBase.session_id = input.session_id
}
if (event === 'UserPromptSubmit') copyOptionalString(normalizedBase, 'prompt', input.prompt)
if (event === 'Stop') copyOptionalString(normalizedBase, 'last_assistant_message', input.last_assistant_message)
// BL-497 / BL-338(2026-12-14):hook 要分得出「協調者」與「子代理」、「開場」與「壓縮後重跑」。
// agent_id = Claude Code 在子代理裡觸發 hook 時帶的共用欄位(code.claude.com/docs/en/hooks.md「agent_id and agent_type」);
// source = SessionStart 的 startup / resume / clear / compact / fork。兩個都只是「少說話」的提示:形狀不對就不轉交
// (hook 視為協調者、開場,與改前相同),不擋整批。
if (typeof input.agent_id === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(input.agent_id)) normalizedBase.agent_id = input.agent_id
// prompt_id(2026-12-18,排程提示含「發版」被記成發版同意):UserPromptSubmit 也在排程、背景代理回報、別的 session 傳訊時觸發,
// stdin 沒有來源欄位;來源只寫在對話紀錄裡 promptId 等於它的那一筆(hook 當下還沒寫進檔)。record_release_consent.sh 記下它,
// 讀同意時再對那一筆(scripts/lib/user-prompt-quotes.mjs consentPromptProvenance)。共用欄位(hooks.md「Common input fields」);
// 形狀不對就不轉交 —— 收據沒有它就不算數(fail closed),不會更鬆。
if (event === 'UserPromptSubmit' && typeof input.prompt_id === 'string' && /^[A-Za-z0-9_-]{8,128}$/.test(input.prompt_id)) normalizedBase.prompt_id = input.prompt_id
// 只有問推播的兩支要:Stop(stop_self_audit.sh Mechanism 6)與 PreToolUse 推播(check_session_message_route.sh)。
if (event === 'Stop' || tool === 'PushNotification') {
  const dispatched = dispatchedSessionEvidence(input.transcript_path)
  if (dispatched) normalizedBase.dispatched_session = dispatched
}
if (event === 'SessionStart' && typeof input.source === 'string' && /^[a-z]{1,32}$/.test(input.source)) normalizedBase.source = input.source
// N47 ①(2026-10-07 複核):Bash 指令在 provider 延續的工作目錄裡執行,相對路徑要依它解析。原本這裡沒有轉交
// cwd,hook 只能退回專案根目錄 —— 於是在 packages/design-system 底下下 `sed -i … src/x.tsx` 經正式入口放行、
// 直接呼叫 hook 才擋(測試繞過入口 = 假綠)。只轉交「絕對路徑、無 NUL、有長度上限」的字串;其餘一律不轉交
//(hook 視為沒有 cwd,退回專案根目錄 —— 與改前相同,不會更鬆)。
// 派工(Agent / Task / Workflow)同樣要轉交(2026-12-22):check_audit_sample_escape.sh 依 cwd 讀派工單指到的交接檔;沒轉交時
// 工作目錄不在專案根的派工,相對路徑的交接檔一律讀不到、不判。形狀、長度檢查相同。
if (['Bash', 'Agent', 'Task', 'Workflow'].includes(tool) && input.cwd !== undefined && input.cwd !== null) {
  if (typeof input.cwd !== 'string') fail('provider hook adapter blocked:cwd must be a string')
  if (Buffer.byteLength(input.cwd, 'utf8') > MAX_PROVIDER_HOOK_CWD_BYTES) {
    fail(`provider hook adapter blocked:cwd exceeds ${MAX_PROVIDER_HOOK_CWD_BYTES} bytes`)
  }
  if (isAbsolute(input.cwd) && !input.cwd.includes('\0')) normalizedBase.cwd = input.cwd
}
if (event === 'PostToolUse' && ['Agent', 'Task', 'Workflow'].includes(tool)) {
  if (typeof input.tool_response === 'string') {
    normalizedBase.tool_response = input.tool_response
  } else if (input.tool_response && typeof input.tool_response === 'object' && !Array.isArray(input.tool_response)) {
    const response = {}
    // 0.1.0-beta.161(2026-12-07 實測):Claude Code 的 Agent 回傳 content 改成內容區塊陣列
    // [{ type: 'text', text }],原本只收字串 → 整批 hook 跳過(check_audit_sample_escape 的子代理輸出檢查等於沒做)。
    // 陣列只取 text 區塊接成一段字串;text 區塊的 text 不是字串仍照舊擋(形狀不明不猜)。
    const content = Array.isArray(input.tool_response.content)
      ? input.tool_response.content
        .filter((block) => block && typeof block === 'object' && block.type === 'text')
        .map((block) => {
          if (typeof block.text !== 'string') fail('provider hook adapter blocked:content text block must be a string')
          return block.text
        })
        .join('\n')
      : input.tool_response.content
    copyOptionalString(response, 'content', content)
    if (Object.keys(response).length) normalizedBase.tool_response = response
  }
}

const hookRoot = resolve(hookCorpusSnapshot.root, registry.canonical.roots.hooks)
if (!isContainedPath(hookCorpusSnapshot.root, hookRoot)) {
  fail('provider hook adapter blocked:authenticated hook root escaped its private corpus')
}
const preparedDescriptors = selectedRegistrations.map((registered) => {
  const { descriptor } = registered
  const selectedHookName = descriptor.hook
  const outputMode = descriptor.outputMode ?? 'diagnostic'
  const inputContract = descriptor.inputContract ?? 'event-v1'
  if (!['event-v1', 'proposed-text-v1'].includes(inputContract)) {
    fail(`provider hook adapter blocked:${selectedHookName}:unsupported input contract:${inputContract}`)
  }
  if (inputContract === 'proposed-text-v1'
    && (registered.event !== 'PreToolUse' || operation !== 'write')) {
    fail(`provider hook adapter blocked:${selectedHookName}:proposed-text input contract requires a PreToolUse write`)
  }
  const hookPath = resolve(hookRoot, selectedHookName)
  if (!isContainedPath(hookRoot, hookPath)) {
    fail('provider hook adapter blocked:hook path escaped canonical root')
  }
  const hookInfo = existsSync(hookPath) ? lstatSync(hookPath) : null
  if (!hookInfo
    || hookInfo.isSymbolicLink()
    || !hookInfo.isFile()
    || hookInfo.nlink !== 1) {
    fail(`provider hook adapter blocked:canonical hook executable is missing or unsafe:${selectedHookName}`)
  }
  const runtime = hookToolProfile.executables[descriptor.runtime]
  // An interpreter the open profile could not find is a missing hook tool for THIS hook (G4 複核),
  // handled in the dispatch loop like any other missing tool — not a reason to skip the whole batch.
  const missingRuntime = !runtime && hookToolProfile.missingTools?.includes(descriptor.runtime)
    ? descriptor.runtime
    : ''
  if (!runtime && !missingRuntime) fail(`provider hook adapter blocked:unsupported runtime:${descriptor.runtime}`)
  const runtimeArguments = descriptor.runtime === 'python3'
    ? ['-I', '-c', PYTHON_ISOLATED_HOOK_BOOTSTRAP, hookPath]
    : [hookPath]
  return {
    registered,
    descriptor,
    hookName: selectedHookName,
    hookPath,
    runtime,
    runtimeArguments,
    missingRuntime,
    outputMode,
    inputContract,
  }
})

const transcriptDescriptors = preparedDescriptors
  .filter((item) => item.descriptor.transcript && item.descriptor.transcript !== 'none')
const transcriptVerifier = transcriptDescriptors.find((item) =>
  item.descriptor.transcript === 'stable-required') ?? transcriptDescriptors[0] ?? null
if (transcriptVerifier) {
  // One predicate for "the user's own voice" (M17): the same export the authorization helper uses.
  try {
    const helperPath = resolve(hookRoot, 'lib/approval-evidence.mjs')
    if (!isContainedPath(hookRoot, helperPath)) throw new Error('approval evidence helper escaped the hook root')
    const helper = await import(pathToFileURL(helperPath).href)
    if (typeof helper.userVoiceText !== 'function') throw new TypeError('userVoiceText export is missing')
    transcriptUserVoiceText = helper.userVoiceText
  } catch (error) {
    transcriptAnchorUnavailable = String(error?.message || 'unknown').slice(0, 300)
  }
}
const verifiedTranscriptSnapshot = transcriptVerifier
  ? verifiedVersionedTranscript(provider, transcriptVerifier.descriptor, input.transcript_path)
  : null
const verifiedTranscriptPath = verifiedTranscriptSnapshot?.path || ''

const environment = {
  ...payloadFreeProcessEnvironment,
  HOME: hookToolProfile.homeDirectory,
  LANG: 'C',
  LC_ALL: 'C',
  NO_COLOR: '1',
  PATH: hookToolProfile.executablePath,
  TMPDIR: hookToolProfile.tempDirectory,
  XDG_CONFIG_HOME: hookToolProfile.homeDirectory,
  GOVERNANCE_PROVIDER: provider.id,
  GOVERNANCE_TOOL_PROFILE_SHA256: hookToolProfile.profileSha256,
}
for (const [canonical, legacy] of Object.entries(provider.adapter.environmentMap || {})) {
  // The full payload is normalized from stdin below. A native tool-input alias
  // is registry metadata for sanitization, never a second payload transport.
  if (canonical === 'GOVERNANCE_TOOL_INPUT') continue
  if (legacy && process.env[legacy] !== undefined) environment[canonical] = process.env[legacy]
}
// The runner's verified repository root and native event payload outrank inherited neutral env.
// This prevents a shell profile from redirecting scans/telemetry into a different checkout.
environment.GOVERNANCE_PROJECT_DIR = PROJECT_ROOT
environment.GOVERNANCE_CORPUS_ROOT = hookCorpusSnapshot.root
environment.GOVERNANCE_HOOK_CORPUS_SHA256 = hookCorpusSnapshot.sha256
environment.GOVERNANCE_PROVIDER_REGISTRY = 'packages/governance/canonical/providers.json'
const gitDirectoryResult = runClosedGit(['rev-parse', '--absolute-git-dir'], {
  cwd: PROJECT_ROOT,
  maxOutputBytes: 1024 * 1024,
  timeoutMs: 5000,
})
let runtimeParent
let runtimeRoot
try {
  if (gitDirectoryResult.status === 0 && gitDirectoryResult.stdout.trim()) {
    runtimeParent = realpathSync(gitDirectoryResult.stdout.trim())
    runtimeRoot = resolve(runtimeParent, 'governance-runtime')
  } else {
    runtimeParent = realpathSync(hookToolProfile.tempDirectory)
    runtimeRoot = resolve(
      runtimeParent,
      'governance-runtime',
      createHash('sha256').update(PROJECT_ROOT).digest('hex').slice(0, 16),
    )
  }
} catch (error) {
  fail(`provider hook adapter blocked:GOVERNANCE_RUNTIME_ROOT_UNVERIFIED:${error.message}`)
}
// Validate the lexical path before any hook can read or write it. realpath(runtimeRoot) would
// silently bless a pre-existing symlink and let provider telemetry escape the repository.
assertNoExistingSymlink(runtimeParent, runtimeRoot, 'governance runtime root')
const telemetryOptIn = process.env.GOVERNANCE_TELEMETRY_OPT_IN === '1'
  && process.env.GOVERNANCE_READ_ONLY !== '1'
let stateDirectory = runtimeRoot
if (telemetryOptIn
  && typeof process.env.GOVERNANCE_STATE_DIR === 'string'
  && process.env.GOVERNANCE_STATE_DIR.trim()) {
  stateDirectory = resolve(process.env.GOVERNANCE_STATE_DIR.trim())
  if (!isContainedPath(runtimeRoot, stateDirectory, { allowRoot: true })) {
    fail('provider hook adapter blocked:GOVERNANCE_STATE_DIR_OUTSIDE_RUNTIME_ROOT')
  }
  assertNoExistingSymlink(runtimeRoot, stateDirectory, 'governance state directory')
}
environment.GOVERNANCE_RUNTIME_ROOT = runtimeRoot
environment.GOVERNANCE_STATE_DIR = stateDirectory
environment.GOVERNANCE_TELEMETRY_OPT_IN = telemetryOptIn ? '1' : '0'

// Provider identity, peer resolution, runtime discovery, and branch namespaces are registry-owned.
// Always overwrite inherited values so a shell profile cannot invert or spoof the review matrix.
environment.GOVERNANCE_SELF_PROVIDER = provider.id
// Runtime capability declared by the registry, consumed by the Stop hook's push-notification gate.
// Registry-owned so a provider without the tool is never blocked for not calling it; overwritten
// unconditionally for the same anti-spoof reason as the identity fields above.
// 2026-09-06:在此之前該 gate 依賴的環境變數無人設定,整個 mechanism 形同休眠 —— 把它從 WARNING
// 升成 BLOCKER 的那次 commit 因此並未實際生效。這一行才是真正把它接上的地方。
environment.GOVERNANCE_PUSH_NOTIFICATION_AVAILABLE = provider.capabilities?.pushNotification ? '1' : '0'
environment.GOVERNANCE_SELF_DISPLAY_NAME = provider.displayName
environment.GOVERNANCE_INSTRUCTION_ENTRY = provider.instructionEntry
environment.GOVERNANCE_SHARED_INSTRUCTION_ENTRY = provider.sharedInstructionEntry
environment.GOVERNANCE_SKILL_DIRECTORY = provider.skillDirectory
environment.GOVERNANCE_CANONICAL_HOOK_ROOT = registry.canonical.roots.hooks
environment.GOVERNANCE_MEMORY_SYNC_SCRIPT = provider.runtime?.memorySyncScript || ''
environment.GOVERNANCE_TRANSCRIPT_CONTRACT = provider.runtime?.transcript?.contract || ''
environment.GOVERNANCE_BRANCH_NAMESPACES_JSON = JSON.stringify(
  registry.providers.map((item) => item.runtime?.branchNamespace).filter(Boolean),
)
environment.GOVERNANCE_REGISTERED_HOOK_COUNT = String(new Set(
  registeredDescriptors
    .filter((item) => item.descriptor.kind === 'hook')
    .filter((item) => resolveProviderHookEligibility({
      registry,
      providerId: provider.id,
      descriptor: item.descriptor,
      hasUsableVersionedTranscript,
    }).eligible)
    .map((item) => item.descriptor.hook),
).size)

const invocationFiles = operation === 'write' && changedFiles.length ? changedFiles : [null]
const invocationCount = preparedDescriptors.length * invocationFiles.length
if (!Number.isSafeInteger(invocationCount) || invocationCount > MAX_PROVIDER_HOOK_INVOCATION_COUNT) {
  fail(`provider hook adapter blocked:invocation count exceeds ${MAX_PROVIDER_HOOK_INVOCATION_COUNT}`)
}
// Write-only 入口也可能收到混合補丁。只還原新增檔涉及的操作，無關的修改
// 不得讓路徑檢查失效。原本就要驗整批 after-image 的組仍只還原一次。
const proposedDescriptor = preparedDescriptors.find((item) => item.inputContract === 'proposed-text-v1')
const patchDescriptor = patchWrites?.size && preparedDescriptors.find((item) =>
  (item.registered.matcher === 'Write' || (singleHookMode && matchesWrite(item.registered.matcher)))
  && item.inputContract === 'event-v1' && !readsConversation(item))
let proposedStates = new Map()
if (proposedDescriptor || patchDescriptor) {
  const owner = proposedDescriptor ?? patchDescriptor
  if (!hookInput.mutation || invocationFiles.some((changedFile) => !changedFile)) {
    fail(`provider hook adapter blocked:${owner.hookName}:PROPOSED_TEXT_MUTATION_UNAVAILABLE`)
  }
  try {
    const materialized = materializeProviderWriteStates({
      repoRoot: PROJECT_ROOT,
      mutation: proposedDescriptor ? hookInput.mutation : {
        ...hookInput.mutation,
        operations: hookInput.mutation.operations.filter(({ path }) => patchWrites.has(path)),
      },
      paths: proposedDescriptor ? invocationFiles.map((changedFile) => changedFile.path) : [...patchWrites],
      limits: providerHookNormalizationLimits,
      checkpoint: (label) => remainingProviderHookBatchMs(`materialize:${label}`),
    })
    let totalAfterImageBytes = 0
    for (const state of materialized) {
      if (typeof state?.content === 'string') {
        totalAfterImageBytes += Buffer.byteLength(state.content, 'utf8')
      }
      if (!Number.isSafeInteger(totalAfterImageBytes)
        || totalAfterImageBytes > MAX_PROVIDER_HOOK_PROPOSED_AFTER_IMAGE_BYTES) {
        fail(`provider hook adapter blocked:proposed after-image bytes exceed ${MAX_PROVIDER_HOOK_PROPOSED_AFTER_IMAGE_BYTES}`)
      }
    }
    proposedStates = new Map(materialized.map((state) => [state.path, state]))
    observeBatch(`materialized:${materialized.length}`)
  } catch (error) {
    if (error?.code === 'AGGREGATE_TEXT_TOO_LARGE') {
      fail(`provider hook adapter blocked:proposed after-image bytes exceed ${MAX_PROVIDER_HOOK_PROPOSED_AFTER_IMAGE_BYTES}`)
    }
    fail(`provider hook adapter blocked:${owner.hookName}:PROPOSED_TEXT_MATERIALIZATION_FAILED:${error?.code || 'UNKNOWN'}`)
  }
}

function descriptorEnvironment(prepared) {
  const transcriptPath = prepared.descriptor.transcript
    && prepared.descriptor.transcript !== 'none'
    ? verifiedTranscriptPath
    : ''
  return {
    ...environment,
    GOVERNANCE_TRANSCRIPT_PATH: transcriptPath,
    GOVERNANCE_TRANSCRIPT_TRUST: transcriptPath
      ? 'tested-versioned-jsonl-quiescent-tail'
      : 'unavailable',
    // A trusted proposed state exists only when this runner materializes it from the
    // registry-selected provider transport. An inherited marker can never grant trust.
    GOVERNANCE_WRITE_STATE_TRUST: prepared.inputContract === 'proposed-text-v1'
      ? 'runner-v1'
      : 'unavailable',
  }
}

function strictChildOutput(value, channel, selectedHookName) {
  if (!Buffer.isBuffer(value)) {
    failIntegrity(`provider hook child ${channel} capture is not a byte buffer:${selectedHookName}`)
  }
  try {
    return { text: new TextDecoder('utf-8', { fatal: true }).decode(value) }
  } catch {
    // One hook's malformed output is attributable to that hook (N34): the dispatch loop degrades it.
    return { failure: `provider hook child ${channel} is not strict UTF-8:${selectedHookName}` }
  }
}

let aggregateChildOutputBytes = 0
let emittedProviderOutputBytes = 0

async function writeBoundedProviderOutput(stream, value, label) {
  const text = String(value)
  emittedProviderOutputBytes += Buffer.byteLength(text, 'utf8')
  if (!Number.isSafeInteger(emittedProviderOutputBytes)
    || emittedProviderOutputBytes > MAX_PROVIDER_HOOK_EMITTED_OUTPUT_BYTES) {
    failIntegrity(`provider hook emitted output exceeds ${MAX_PROVIDER_HOOK_EMITTED_OUTPUT_BYTES} bytes:${label}`)
  }
  await new Promise((accept, reject) => {
    const onError = (error) => {
      stream.removeListener('error', onError)
      reject(error)
    }
    stream.once('error', onError)
    stream.write(text, (error) => {
      stream.removeListener('error', onError)
      if (error) reject(error)
      else accept()
    })
  }).catch((error) => {
    failIntegrity(`provider hook output flush failed:${label}:${error?.code || error?.message || 'UNKNOWN'}`)
  })
  remainingProviderHookBatchMs(`after-output:${label}`)
}

function appendBoundedChildOutput({ chunks, channel, state, chunk, prepared, child }) {
  const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
  channel.bytes += bytes.length
  aggregateChildOutputBytes += bytes.length
  if (channel.bytes > MAX_PROVIDER_HOOK_CHILD_OUTPUT_BYTES) {
    state.failure ||= `provider hook child ${channel.name} exceeds ${MAX_PROVIDER_HOOK_CHILD_OUTPUT_BYTES} bytes:${prepared.hookName}`
  }
  if (!Number.isSafeInteger(aggregateChildOutputBytes)
    || aggregateChildOutputBytes > MAX_PROVIDER_HOOK_AGGREGATE_OUTPUT_BYTES) {
    // The aggregate budget belongs to the whole batch, not to the child that happened to cross it.
    state.batchFailure ||= `provider hook aggregate child output exceeds ${MAX_PROVIDER_HOOK_AGGREGATE_OUTPUT_BYTES} bytes`
  }
  if (state.failure || state.batchFailure) {
    signalChildTree(child, 'SIGKILL')
    return
  }
  chunks.push(bytes)
}

async function runProviderHookChild({ prepared, environment: childEnvironment, input: childInput }) {
  const remainingBatchMs = remainingProviderHookBatchMs(`before-child:${prepared.hookName}`)
  const timeoutMs = Math.min(PROVIDER_HOOK_CHILD_TIMEOUT_MS, remainingBatchMs)
  const batchDeadlineOwnsTimeout = remainingBatchMs <= PROVIDER_HOOK_CHILD_TIMEOUT_MS
  hookToolProfile.verify()
  const child = spawn(prepared.runtime, prepared.runtimeArguments, {
    cwd: childEnvironment.GOVERNANCE_PROJECT_DIR,
    env: childEnvironment,
    detached: true,
    stdio: ['pipe', 'pipe', 'pipe'],
  })
  activeHookChildren.add(child)
  const stdoutChunks = []
  const stderrChunks = []
  const state = {
    failure: '',
    batchFailure: '',
    launchError: null,
    timedOut: false,
    stdout: { bytes: 0, name: 'stdout' },
    stderr: { bytes: 0, name: 'stderr' },
  }
  child.stdout?.on('data', (chunk) => appendBoundedChildOutput({
    chunks: stdoutChunks,
    channel: state.stdout,
    state,
    chunk,
    prepared,
    child,
  }))
  child.stderr?.on('data', (chunk) => appendBoundedChildOutput({
    chunks: stderrChunks,
    channel: state.stderr,
    state,
    chunk,
    prepared,
    child,
  }))
  child.once('error', (error) => {
    state.launchError = error
  })
  child.stdin?.on('error', (error) => {
    if (error.code !== 'EPIPE') {
      state.failure ||= `provider hook child stdin failed:${prepared.hookName}:${error.code || error.message}`
      signalChildTree(child, 'SIGKILL')
    }
  })
  const completion = new Promise((accept) => {
    child.once('close', (status, signal) => accept({ signal, status }))
  })
  const timer = setTimeout(() => {
    state.timedOut = true
    signalChildTree(child, 'SIGKILL')
  }, timeoutMs)
  try {
    child.stdin?.end(childInput)
  } catch (error) {
    state.failure ||= `provider hook child stdin failed:${prepared.hookName}:${error.code || error.message}`
    signalChildTree(child, 'SIGKILL')
  }

  let completionResult
  try {
    completionResult = await completion
    await cleanupCompletedHookProcessGroup(child, prepared.hookName)
  } finally {
    clearTimeout(timer)
    activeHookChildren.delete(child)
    hookToolProfile.verify()
  }
  if (signalShutdownStarted) await new Promise(() => {})
  // N34(2026-10-07):a failure attributable to THIS child (could not launch, own timeout, own
  // output over budget, stdin error, killed by a signal) degrades only this hook in the ordinary
  // lane; the rest of the settings group keeps enforcing. Before, each of these killed the whole
  // group (UserPromptSubmit: one broken hook → all three skipped). Strict lanes and children that
  // emit the reserved integrity marker still fail closed; batch-level budgets still end the batch.
  const capturedStderr = Buffer.concat(stderrChunks, state.stderr.bytes).toString('utf8')
  const childFailure = (detail) => {
    if (classifyProviderHookChildFailure({ strict: hookStrictIntegrity, stderr: capturedStderr }) !== 'degrade-hook') {
      failIntegrity(detail)
    }
    remainingProviderHookBatchMs(`after-child:${prepared.hookName}`)
    return { degraded: detail }
  }
  if (state.launchError) {
    return childFailure(`provider hook child execution failed:${prepared.hookName}:${state.launchError.code || 'UNKNOWN'}`)
  }
  if (state.timedOut) {
    if (batchDeadlineOwnsTimeout) {
      failIntegrity(`provider hook batch exceeded ${providerHookBatchRuntimeLimitMs}ms:during-child:${prepared.hookName}`)
    }
    return childFailure(`provider hook child timed out after ${PROVIDER_HOOK_CHILD_TIMEOUT_MS}ms:${prepared.hookName}`)
  }
  if (state.batchFailure) failIntegrity(state.batchFailure)
  if (state.failure) return childFailure(state.failure)
  if (completionResult.status === null || completionResult.signal) {
    return childFailure(`provider hook child terminated without an exit record:${prepared.hookName}:${completionResult.signal || 'unknown'}`)
  }
  remainingProviderHookBatchMs(`after-child:${prepared.hookName}`)
  return {
    status: completionResult.status,
    stdout: Buffer.concat(stdoutChunks, state.stdout.bytes),
    stderr: Buffer.concat(stderrChunks, state.stderr.bytes),
  }
}

let governanceDecision = null
// Every hook that did not complete its check this batch (N34). None of them is a clean pass, so the
// list is surfaced to the model with the batch result instead of living only on stderr.
const degradedHooks = [...siblingDeferredRecords]
function recordDegradedHook(hookName, detail) {
  warnDegraded(`hook degraded (this hook only): ${detail}`)
  degradedHooks.push({ hookName, detail: String(detail).slice(0, 300) })
  recordAdapterFailure('hook-degraded', `${hookName}:${detail}`)
}
const missingHookToolLabels = new Set()
function missingToolInstallHint() {
  if (!missingHookToolLabels.size) return ''
  const labels = [...missingHookToolLabels].sort().join(' ')
  return `請安裝缺的工具後再繼續(macOS:brew install ${labels};Debian/Ubuntu:sudo apt-get install -y ${labels})。`
}
// G4 複核二:閘看不見時,用來判「這次呼叫在不在它的管轄範圍」的資料。只在真的有閘缺工具時才算一次。
// 受管目標的判斷沿用核准閘自己的 helper(hooks/lib/approval-evidence.mjs,與 hook 的 case 同一套規則);
// helper 載不到 → governedTargets 為 null,classifyBlindHookCall 保守視為在範圍內。
let blindGateCallContext = null
async function blindGateContext() {
  if (blindGateCallContext) return blindGateCallContext
  const command = tool === 'Bash' && typeof rawToolInput.command === 'string' ? rawToolInput.command : ''
  let governedTargets = null
  try {
    const helperPath = resolve(hookRoot, 'lib/approval-evidence.mjs')
    if (!isContainedPath(hookRoot, helperPath)) throw new Error('approval evidence helper escaped the hook root')
    const helper = await import(pathToFileURL(helperPath).href)
    if (typeof helper.governedWriteTargets !== 'function' || typeof helper.bashCommandWriteTargets !== 'function') {
      throw new TypeError('approval evidence scope exports are missing')
    }
    const candidates = [
      ...changedFiles.map((file) => resolve(PROJECT_ROOT, file.path)),
      ...(command ? helper.bashCommandWriteTargets(command, normalizedBase.cwd || PROJECT_ROOT) : []),
    ]
    governedTargets = helper.governedWriteTargets(candidates, { command })
  } catch (error) {
    warnDegraded(`missing-tool scope helper unavailable (gate treated as in scope): ${String(error?.message || error).slice(0, 200)}`)
    governedTargets = null
  }
  blindGateCallContext = { command, governedTargets }
  return blindGateCallContext
}
const BLIND_GATE_LANE_TEXT = Object.freeze({
  restore: '這次是安裝缺的工具,放行',
  'read-only': '這次是唯讀指令,放行',
  'outside-gate-scope': '這次的呼叫不在這道閘的範圍內,放行',
})
function degradationNotice() {
  if (!degradedHooks.length) return ''
  const names = [...new Set(degradedHooks.map((item) => item.hookName))]
  const hint = missingToolInstallHint()
  return `⚠️ 治理檢查降級:這一批有 ${names.length} 支 hook 沒有跑完(${names.join('、')}),`
    + '它們這次的檢查等於沒做,不能當成通過;同組其他 hook 照常執行。'
    + (hint ? ` ${hint}` : '')
    + ` 細節:${degradedHooks.map((item) => item.detail).join(' | ')}`
}
// G4 複核(2026-10-07):一支 hook 用到沒裝的工具時,只有它受影響。
// - PreToolUse 上負責擋的 hook(outputMode blocking / governance-context-or-block):它跑不起來時放行,等於這道閘
//   在缺工具的機器上整個關掉(核准閘缺 jq 就是這樣)→ 這次呼叫若落在它要判的範圍內,擋下(fail closed)。
// - G4 複核二:但「範圍」只到它要判的寫入為止。唯讀指令、只安裝缺的工具的指令、以及不在這道閘範圍內的呼叫
//   一律放行(classifyBlindHookCall,判斷在 node 裡做、不依賴缺的工具)—— 上一版缺 jq 時連 `ls`、`git status`、
//   `brew install jq` 都擋,AI 沒辦法自己把工具裝回來(M36(b) 自鎖)。放行時這道閘仍記成「沒有跑」並告訴模型。
// - 其餘 hook:只降級它自己,列進給模型看的降級名單,同組其他 hook 照常執行。
async function handleMissingHookTools(prepared, labels) {
  for (const label of labels) missingHookToolLabels.add(label)
  const detail = `HOOK_TOOL_MISSING:${labels.join(',')}:${prepared.hookName}`
  const blocksWrites = prepared.registered.event === 'PreToolUse'
    && ['blocking', 'governance-context-or-block'].includes(prepared.outputMode)
  if (!blocksWrites) {
    recordDegradedHook(prepared.hookName, detail)
    return
  }
  const context = await blindGateContext()
  const verdict = classifyBlindHookCall({
    hookName: prepared.hookName,
    tool,
    command: context.command,
    missingTools: hookToolProfile.missingTools || [],
    scope: {
      governedTargets: context.governedTargets,
    },
  })
  if (!verdict.block) {
    recordDegradedHook(prepared.hookName, `${detail}(${BLIND_GATE_LANE_TEXT[verdict.lane] || verdict.lane})`)
    return
  }
  const notice = degradationNotice()
  await writeBoundedProviderOutput(
    process.stderr,
    '🚨 BLOCKER: 治理閘缺工具,這次寫入先擋下(fail closed)\n'
      + `  - 閘:${prepared.hookName}(寫入前把關;它這次跑不起來,而這次呼叫落在它要判的範圍內 —— 看不見就不能放行)\n`
      + `  - 缺的工具:${labels.join('、')}(hook 的查找路徑:${hookToolProfile.executablePath})\n`
      + `  - 怎麼裝:${missingToolInstallHint()}\n`
      + '  - 不會被擋:唯讀指令(ls、cat、grep、git status / log / diff 等)與只安裝缺的工具的指令照常放行;裝好後重試這次寫入即可。\n'
      + `  [GOVERNANCE_WARNING ${detail}]\n${notice ? `\n${notice}\n` : ''}`,
    `missing-tool:${prepared.hookName}`,
  )
  process.exit(provider.blockingExitCode)
}
const governanceContexts = []
dispatch:
for (const prepared of preparedDescriptors) {
  const descriptorContexts = []
  const descriptorHasTranscript = prepared.descriptor.transcript
    && prepared.descriptor.transcript !== 'none'
  const descriptorBase = {
    ...normalizedBase,
    transcript_path: descriptorHasTranscript ? verifiedTranscriptPath : '',
  }
  const childEnvironment = descriptorEnvironment(prepared)
  for (const changedFile of invocationFiles) {
    const absolutePath = changedFile ? resolve(PROJECT_ROOT, changedFile.path) : ''
    const invocationContent = changedFile
      ? (changedFile.content || hookInput.sharedContent)
      : ''
    // proposed-text-v1 consumes only the exact trusted after-image. Do not duplicate the raw
    // provider edit body beside it; event-v1 retains the legacy path-local fragment contract.
    const materializedFile = changedFile
      ? prepared.inputContract === 'proposed-text-v1'
        ? { file_path: absolutePath, path: absolutePath }
        : {
            ...changedFile,
            file_path: absolutePath,
            path: absolutePath,
            ...(invocationContent
              ? { content: invocationContent }
              : {}),
          }
      : null
    const invocationToolInput = { ...descriptorBase.tool_input }
    for (const field of ['edits', 'changed_paths', 'changes', 'files']) {
      delete invocationToolInput[field]
    }
    const governanceWriteState = changedFile
      ? proposedStates.get(changedFile.path) ?? null
      : null
    if (prepared.inputContract === 'proposed-text-v1' && !governanceWriteState) {
      fail(`provider hook adapter blocked:${prepared.hookName}:PROPOSED_TEXT_STATE_MISSING`)
    }
    // 同一批內的修改、刪除及僅有 changed_paths 的檔案都不是 Write。新增又刪除也不算。
    const patchAddition = patchWrites?.has(changedFile?.path) && governanceWriteState?.kind === 'text'
    if (patchWrites && prepared.registered.matcher === 'Write' && !patchAddition) continue
    const pathWrite = patchAddition && prepared.inputContract === 'event-v1'
      && matchesWrite(prepared.registered.matcher) && !descriptorHasTranscript
    const normalized = changedFile
      ? {
          ...descriptorBase,
          ...(pathWrite ? { tool: 'Write', tool_name: 'Write' } : {}),
          tool_input: {
            ...invocationToolInput,
            ...materializedFile,
            ...(pathWrite ? { content: governanceWriteState.content } : {}),
            ...(proposedDescriptor && !pathWrite && governanceWriteState ? { governance_write_state: governanceWriteState } : {}),
          },
          changed_paths: [absolutePath],
        }
      : descriptorBase
    // Keep only the current child payload alive. A per-path cache retains one complete copy of
    // shared metadata for every changed path and turns a bounded input into O(paths × metadata)
    // live heap. Descriptor order remains outer-first and file order remains inner-first.
    const serializedInput = buildProviderHookStdinInvocation({
      environment: {},
      payload: normalized,
      registry,
    }).input
    const serializedInputBytes = Buffer.byteLength(serializedInput, 'utf8')
    if (serializedInputBytes > MAX_PROVIDER_HOOK_CHILD_INPUT_BYTES) {
      fail(`provider hook adapter blocked:${prepared.hookName}:child input exceeds ${MAX_PROVIDER_HOOK_CHILD_INPUT_BYTES} bytes`)
    }
    observeBatch(`serialized:${prepared.hookName}:${changedFile?.path || '<event>'}:${serializedInputBytes}`)
    const invocationEnvironment = sanitizeProviderHookEnvironment({
      environment: childEnvironment,
      registry,
    })
    invocationEnvironment.HOME = hookToolProfile.homeDirectory
    invocationEnvironment.LANG = 'C'
    invocationEnvironment.LC_ALL = 'C'
    invocationEnvironment.NO_COLOR = '1'
    invocationEnvironment.PATH = hookToolProfile.executablePath
    invocationEnvironment.TMPDIR = hookToolProfile.tempDirectory
    invocationEnvironment.XDG_CONFIG_HOME = hookToolProfile.homeDirectory
    invocationEnvironment.PYTHONNOUSERSITE = '1'
    invocationEnvironment.PYTHONDONTWRITEBYTECODE = '1'
    if (verifiedTranscriptSnapshot && descriptorHasTranscript) {
      verifyPrivateTranscriptSnapshot(verifiedTranscriptSnapshot, prepared.descriptor)
    }
    if (prepared.missingRuntime) {
      await handleMissingHookTools(prepared, [prepared.missingRuntime])
      continue dispatch
    }
    observeBatch(`invoke:${prepared.hookName}:${changedFile?.path || '<event>'}`)
    takeMissingToolHits()
    const result = await runProviderHookChild({
      prepared,
      environment: invocationEnvironment,
      input: serializedInput,
    })
    if (verifiedTranscriptSnapshot && descriptorHasTranscript) {
      verifyPrivateTranscriptSnapshot(verifiedTranscriptSnapshot, prepared.descriptor)
    }
    // G4:這支 hook 實際呼叫了沒裝的工具 → 它這次的結果(含「沒事」)都不可信
    const missingToolsInvoked = takeMissingToolHits()
    if (missingToolsInvoked.length) {
      await handleMissingHookTools(prepared, missingToolsInvoked)
      continue dispatch
    }
    if (result.degraded) {
      recordDegradedHook(prepared.hookName, result.degraded)
      continue
    }
    const decodedStdout = strictChildOutput(result.stdout, 'stdout', prepared.hookName)
    const decodedStderr = strictChildOutput(result.stderr, 'stderr', prepared.hookName)
    const outputFailure = decodedStdout.failure || decodedStderr.failure
    if (outputFailure) {
      if (hookStrictIntegrity) failIntegrity(outputFailure)
      recordDegradedHook(prepared.hookName, outputFailure)
      continue
    }
    const stdout = decodedStdout.text
    const stderr = decodedStderr.text
    const status = result.status
    if (prepared.outputMode === 'diagnostic') {
      if (status !== 0) {
        const detail = String(stderr || stdout || `child exited ${status}`).trim().slice(0, 4000)
        if (classifyProviderHookChildFailure({ strict: hookStrictIntegrity, stderr }) === 'degrade-hook') {
          // One crashed diagnostic hook must not silence its whole settings group
          // (baton §7 item 8): warn for this hook only, keep enforcing the rest.
          recordDegradedHook(prepared.hookName, `${prepared.hookName}: exit-${status}: ${detail || 'no diagnostic'}`)
          continue
        }
        failIntegrity(`provider diagnostic hook failed:${prepared.hookName}:exit-${status}:${detail || 'no diagnostic'}`)
      }
      if (stdout.length) {
        const detail = `provider hook adapter blocked:${prepared.hookName}:raw success stdout is forbidden`
        if (classifyProviderHookChildFailure({ strict: hookStrictIntegrity, stderr }) !== 'degrade-hook') failIntegrity(detail)
        recordDegradedHook(prepared.hookName, detail)
        continue
      }
      if (stderr.includes('GOVERNANCE_INTEGRITY:')) {
        const detail = `provider diagnostic hook emitted the reserved integrity marker:${prepared.hookName}`
        if (hookStrictIntegrity) failIntegrity(detail)
        recordDegradedHook(prepared.hookName, detail)
        continue
      }
      if (stderr) await writeBoundedProviderOutput(process.stderr, stderr, `diagnostic:${prepared.hookName}`)
      continue
    }

    let interpreted
    try {
      interpreted = interpretProviderHookChildResult({
        status,
        outputMode: prepared.outputMode,
        event: prepared.registered.event,
        stdout,
        stderr,
      })
    } catch (error) {
      const detail = `${prepared.hookName}:${error?.code || 'PROVIDER_HOOK_CHILD_RESULT_INTEGRITY_FAILURE'}:exit-${status}`
      if (classifyProviderHookChildFailure({ strict: hookStrictIntegrity, stderr }) === 'degrade-hook') {
        // Crashed/malformed enforcement output is never reported as success: it
        // surfaces as a per-hook degradation warning while the remaining hooks in
        // the group still run (previously the whole group was skipped silently).
        recordDegradedHook(prepared.hookName, detail)
        continue
      }
      failIntegrity(`provider hook adapter blocked:${detail}`)
    }
    if (interpreted.kind === 'policy-block') {
      const notice = degradationNotice()
      await writeBoundedProviderOutput(
        process.stderr,
        `${interpreted.reason}\n${notice ? `\n${notice}\n` : ''}`,
        `policy:${prepared.hookName}`,
      )
      process.exit(provider.blockingExitCode)
    }
    if (interpreted.kind === 'governance-context') {
      descriptorContexts.push(interpreted.message)
    } else if (interpreted.kind === 'governance-decision') {
      governanceDecision = {
        governanceDecision: interpreted.decision,
        reason: interpreted.reason,
      }
    } else if (interpreted.kind !== 'clean') {
      failIntegrity(`provider hook adapter blocked:${prepared.hookName}:unknown interpreted child result`)
    }
    if (governanceDecision) break dispatch
  }
  if (descriptorContexts.length) {
    governanceContexts.push([...new Set(descriptorContexts)].join('\n\n'))
  }
}

const batchDegradationNotice = degradationNotice()
if (batchDegradationNotice) {
  if (governanceDecision) governanceDecision.reason = `${governanceDecision.reason}\n\n${batchDegradationNotice}`
  else governanceContexts.push(batchDegradationNotice)
}
const legacyViewNotice = takeLegacyViewNotice()
if (legacyViewNotice) {
  if (governanceDecision) governanceDecision.reason = `${governanceDecision.reason}\n\n${legacyViewNotice}`
  else governanceContexts.push(legacyViewNotice)
}
const projectRootSwitchNotice = takeProjectRootSwitchNotice()
if (projectRootSwitchNotice) {
  if (governanceDecision) governanceDecision.reason = `${governanceDecision.reason}\n\n${projectRootSwitchNotice}`
  else governanceContexts.push(projectRootSwitchNotice)
}
if (governanceDecision) {
  const transport = provider.runtime?.stopDecisionTransport
  const output = formatProviderStopDecision({ transport, reason: governanceDecision.reason })
  if (output) {
    providerStdoutCommitted = true
    await writeBoundedProviderOutput(process.stdout, `${JSON.stringify(output)}\n`, 'stop-decision')
    process.exit(0)
  }
  if (transport === 'blocking-exit') {
    await writeBoundedProviderOutput(process.stderr, `${governanceDecision.reason}\n`, 'stop-decision')
    process.exit(provider.blockingExitCode)
  }
  failIntegrity('provider hook adapter blocked:STOP_DECISION_TRANSPORT_UNAVAILABLE')
}
if (governanceContexts.length) {
  const message = governanceContexts.join('\n\n')
  const transport = provider.runtime?.contextOutputTransport
  const output = formatProviderHookContext({ transport, event, message, stopHookActive: payloadStopHookActive })
  if (output) {
    providerStdoutCommitted = true
    await writeBoundedProviderOutput(process.stdout, `${JSON.stringify(output)}\n`, 'governance-context')
    process.exit(0)
  }
  if (transport === 'stderr') {
    await writeBoundedProviderOutput(process.stderr, `${message}\n`, 'governance-context')
    process.exit(0)
  }
  failIntegrity('provider hook adapter blocked:CONTEXT_OUTPUT_TRANSPORT_UNAVAILABLE')
}
process.exit(0)
