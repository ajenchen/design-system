#!/usr/bin/env node
// @implements packages/design-system/ds-canonical/references/engineering-check-rules.md#供應鏈與安裝 「PR CI 替候選版裝依賴時,只用受信任那一份的 npm、關掉安裝腳本、驗簽章,並擋下候選新增的弱點,裝完兩邊的檔案都不得被改動。」
// @gate-contract
//   保證: PR CI 替候選版裝依賴時,npm 來自受信任的那一份、安裝腳本關掉、簽章驗過,而且沒有帶進 main 沒有的弱點
//   紅: 候選路徑跑出工作區或是連結、自帶 shrinkwrap、改過 npm 設定、npm 少了安全修補層、宣告有證明的套件一份證明都沒回、弱點稽核比 main 多一筆 → 指名並紅
//   綠: 弱點與 main 相同、或候選修掉一筆 → 綠(test-install-candidate-dependencies.mjs 兩面都跑)

import { spawnSync } from 'node:child_process'
import { lstatSync, realpathSync } from 'node:fs'
import { dirname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  assertClosedProjectNpmConfig,
  assertNoRootNpmShrinkwrap,
  createIsolatedGovernanceNpmEnvironment,
  GOVERNANCE_CLOSED_PROJECT_NPM_CONFIG_LINES,
  governanceDependencyNpmSteps,
  runDifferentialVulnerabilityAudit,
  runNpmSignatureAudit,
} from '../../lib/governance-dependency-bootstrap.mjs'
// 差集式弱點稽核的實作住在共用 lib(consumer 升級交易也用同一份);這裡保留原本的匯出名給既有呼叫端與測試。
export { diffAuditFindings, parseAuditFindings, runDifferentialVulnerabilityAudit } from '../../lib/governance-dependency-bootstrap.mjs'
import {
  assertVerifiedExactNpmRuntimeCapability,
  prepareVerifiedExactNpmRuntime,
  resolveExactNpmRuntimeContract,
  verifiedNpmNodeArgv,
} from '../../lib/verified-exact-npm-runtime.mjs'
import {
  assertGitVisibleWorktreeUnchanged,
  captureGitVisibleWorktree,
} from '../../lib/worktree-fingerprint.mjs'

const TRUSTED_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const REGISTRY = 'https://registry.npmjs.org/'

function invariant(condition, message) {
  if (!condition) throw new Error(`GOV-CANDIDATE-DEPS-001:${message}`)
}

function inside(parent, child) {
  return child !== parent && child.startsWith(`${parent}${sep}`)
}

const npmEnvironment = (environment) => ({
  ...environment,
  NPM_CONFIG_REGISTRY: REGISTRY,
  NPM_CONFIG_IGNORE_SCRIPTS: 'true',
  NPM_CONFIG_STRICT_SSL: 'true',
})

function runNpm(cli, args, { candidate, environment, runner }) {
  const result = runner(process.execPath, verifiedNpmNodeArgv(cli, args), {
    cwd: candidate,
    env: npmEnvironment(environment),
    shell: false,
    stdio: 'inherit',
    timeout: 30 * 60 * 1_000,
    windowsHide: true,
  })
  if (result?.error) throw result.error
  invariant(Number.isInteger(result?.status) && result.status === 0, `verified npm ${args.join(' ')} failed with exit ${String(result?.status)}`)
}

export async function installCandidateDependencies({
  trustedRoot: requestedTrustedRoot = TRUSTED_ROOT,
  workspaceRoot: requestedWorkspaceRoot = process.env.GITHUB_WORKSPACE,
  candidatePath,
  environment = process.env,
  runner = spawnSync,
  runtimeFactory = prepareVerifiedExactNpmRuntime,
  attestationRequest = null,
} = {}) {
  invariant(typeof requestedWorkspaceRoot === 'string' && requestedWorkspaceRoot.length > 0, 'GITHUB_WORKSPACE is required')
  invariant(typeof candidatePath === 'string' && candidatePath.length > 0 && !candidatePath.includes('\0'), 'candidate path is required')
  const trustedRoot = realpathSync(resolve(requestedTrustedRoot))
  const workspaceRoot = realpathSync(resolve(requestedWorkspaceRoot))
  const candidateLexical = resolve(workspaceRoot, candidatePath)
  const candidateInfo = lstatSync(candidateLexical)
  const candidate = realpathSync(candidateLexical)
  invariant(candidateInfo.isDirectory() && !candidateInfo.isSymbolicLink() && candidate === candidateLexical, 'candidate must be a real directory with no symlink ancestry')
  invariant(inside(workspaceRoot, candidate), 'candidate escapes GITHUB_WORKSPACE')
  invariant(candidate !== trustedRoot, 'candidate must be distinct from trusted verifier source')
  assertNoRootNpmShrinkwrap(candidate, { errorPrefix: 'GOV-CANDIDATE-DEPS-001' })
  assertClosedProjectNpmConfig(
    candidate,
    GOVERNANCE_CLOSED_PROJECT_NPM_CONFIG_LINES,
    { errorPrefix: 'GOV-CANDIDATE-DEPS-001' },
  )

  const trustedBefore = captureGitVisibleWorktree(trustedRoot)
  const candidateBefore = captureGitVisibleWorktree(candidate)
  const expectedNpm = resolveExactNpmRuntimeContract(trustedRoot)
  const isolated = createIsolatedGovernanceNpmEnvironment(environment, {
    errorPrefix: 'GOV-CANDIDATE-DEPS-001',
  })
  let runtime = null
  let installedOverlayReceipt = null
  let auditReceipt = null
  try {
    runtime = await runtimeFactory({ repositoryRoot: trustedRoot, env: isolated.env, runner })
    try {
      assertVerifiedExactNpmRuntimeCapability(runtime, expectedNpm)
    } catch {
      invariant(false, `verified npm ${expectedNpm.version} capability with the exact security overlay is required`)
    }
    runNpm(runtime.cli, ['ci', '--legacy-peer-deps', '--ignore-scripts', `--registry=${REGISTRY}`], { candidate, environment: isolated.env, runner })
    runtime.applyInstalledSecurityOverlay(candidate)
    installedOverlayReceipt = runtime.verifyInstalledSecurityOverlay(candidate)
    assertClosedProjectNpmConfig(candidate, GOVERNANCE_CLOSED_PROJECT_NPM_CONFIG_LINES, { errorPrefix: 'GOV-CANDIDATE-DEPS-001' })
    assertGitVisibleWorktreeUnchanged(trustedRoot, trustedBefore, { label: 'trusted verifier after candidate install' })
    assertGitVisibleWorktreeUnchanged(candidate, candidateBefore, { label: 'candidate after dependency install' })
    // 跟產品安裝同一支:宣告有證明卻一份都沒回 → 擋;只少發布證明 → 列出來(BL-1294)
    await runNpmSignatureAudit(runtime.cli, governanceDependencyNpmSteps(REGISTRY)[1], {
      root: candidate, environment: npmEnvironment(isolated.env), runner, errorPrefix: 'GOV-CANDIDATE-DEPS-001', timeoutMs: 30 * 60 * 1_000,
      recheck: { environment, ...(attestationRequest ? { request: attestationRequest } : {}) },
    })
    // 差集式弱點稽核(見檔頭「差集式弱點稽核」):base 與候選各跑一次同樣的 npm audit --json,只擋候選新增的。
    auditReceipt = runDifferentialVulnerabilityAudit({
      cli: runtime.cli,
      trustedRoot,
      candidate,
      environment: isolated.env,
      runner,
    })
    assertClosedProjectNpmConfig(candidate, GOVERNANCE_CLOSED_PROJECT_NPM_CONFIG_LINES, { errorPrefix: 'GOV-CANDIDATE-DEPS-001' })
    assertGitVisibleWorktreeUnchanged(trustedRoot, trustedBefore, { label: 'trusted verifier after candidate audit' })
    assertGitVisibleWorktreeUnchanged(candidate, candidateBefore, { label: 'candidate after dependency audit' })
    return {
      candidate,
      npm: runtime.toolchain.npm,
      securityOverlay: installedOverlayReceipt,
      vulnerabilityAudit: auditReceipt,
      status: 'passed',
    }
  } finally {
    try { runtime?.cleanup?.() } finally { isolated.cleanup() }
  }
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  try {
    const args = process.argv.slice(2)
    invariant(args.length === 2 && args[0] === '--candidate', 'usage: install-candidate-dependencies.mjs --candidate <workspace-relative-path>')
    const result = await installCandidateDependencies({ candidatePath: args[1] })
    console.log(`✅ candidate dependencies verified with npm ${result.npm}`)
  } catch (error) {
    console.error(`❌ candidate dependency verification failed:${error.message}`)
    process.exit(1)
  }
}
