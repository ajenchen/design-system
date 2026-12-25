import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { chmodSync, copyFileSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, relative, resolve } from 'node:path'
import test from 'node:test'
import {
  buildHarnessExecutionPlan,
  captureHarnessCommandIdentity,
  captureRegisteredLocalSourceProjection,
  createAllHarnessReceipt,
  deriveAllHarnessLocalSourcePaths,
  executeHarnessCommand,
  observeAllHarnessReceipt,
  prepareIsolatedHarnessEnvironment,
  runHarnessRegistry,
  sanitizeHarnessEnvironment,
  validateAllHarnessReceipt,
  writeAllHarnessReceipt,
  HARNESS_REST_PART,
  HARNESS_REST_SPLIT_PART,
  HARNESS_REST_SPLIT_SUITES,
  harnessExecutionParts,
} from '../lib/harness-runner.mjs'
import {
  DEFAULT_REPO_ROOT,
  HARNESS_AUTHORITY_CONTRACT_PATH,
  HARNESS_AUTHORITY_CONTRACT_SCHEMA_PATH,
  readHarnessRegistry,
} from '../lib/harness-registry.mjs'
import { harnessSuiteCommand, readHarnessSourceInventory } from '../lib/harness-source-inventory.mjs'
import { playwrightBrowserCacheCandidate, resolveProvisionedPlaywrightRuntime } from '../lib/playwright-runtime.mjs'
import { sha256, stableStringify } from '../lib/common.mjs'
import {
  assertGitVisibleWorktreeUnchanged,
  captureGitVisibleWorktree,
} from '../../../scripts/lib/worktree-fingerprint.mjs'

const registry = readHarnessRegistry()
const inventory = readHarnessSourceInventory()
const executionOwnedLocalSources = new Set([
  ...inventory.suites.flatMap(suite => suite.members),
  ...inventory.pairedMeta.lanes.flatMap(lane => lane.members),
  ...inventory.direct,
])
const expectedExecutionOwnedLocalSources = executionOwnedLocalSources.size
const expectedLocalSources = new Set([
  ...executionOwnedLocalSources,
  HARNESS_AUTHORITY_CONTRACT_PATH,
  HARNESS_AUTHORITY_CONTRACT_SCHEMA_PATH,
]).size

// BL-393:直接起入口子行程(spawnSync)判結束碼的兩題,原本固定 5 秒逾時;機器忙時子行程還沒跑完就被殺,status = null,
// 印成「actual null expected 2」—— 指控入口回了錯的結束碼,其實入口根本沒跑完(2026-12-09 本機負載 9.5 時 :424 紅、單獨重跑 0.32 秒 exit 2;
// 2026-12-08 be31aeff 同檔這兩題一起紅)。M32 第四問「機器慢的時候還會綠嗎」:逾時放寬到正常耗時的百倍以上;真的逾時(或起不來)
// 判成儀器失效、印 INSTRUMENT-FAIL(.github/workflows/ci-instrument-rerun.yml 認這個標記重跑),照樣紅、不指控入口,也不默默放行(M37 第八個形狀)。
const CHILD_RUN_TIMEOUT_MS = 120_000
/** 行程已經結束。容器的 1 號行程不一定馬上收屍,已死的殭屍(stat = Z)仍收得到 kill(pid, 0),所以看行程狀態 */
function assertProcessEnded(pid) {
  const stat = spawnSync('ps', ['-o', 'stat=', '-p', String(pid)], { encoding: 'utf8' })
  assert.ok(!stat.error, `讀不到行程狀態:${stat.error?.message}`)
  assert.match(stat.stdout.trim(), /^(?:Z.*)?$/, `行程 ${pid} 還活著(${stat.stdout.trim()})`)
}
function expectEntrypointExit(result, expected, claim) {
  if (result.status === null) {
    const why = result.error?.code === 'ETIMEDOUT' ? `逾時被殺(signal ${result.signal ?? '無'})` : result.error ? `起不來(${result.error.code ?? result.error.message})` : `被 signal ${result.signal} 結束`
    assert.fail(`INSTRUMENT-FAIL 子行程沒有跑完、沒有結束碼:${why} —— 這是量具沒量到,不是入口的判定(要驗的是「${claim}」,這次沒驗到)`)
  }
  assert.equal(result.status, expected, claim)
}
// 同族(M10):executeHarnessCommand 跑「應該正常結束」的探針也用固定 2–5 秒,機器忙被逾時砍掉時印成「'timed-out' !== 'passed'」,
// 指控的是被測的執行器(隔離 / 清 HOME);放寬到同一個上限,真的逾時判儀器失效。故意逾時的探針(expected = 'timed-out')不受影響。
function expectProbeStatus(result, expected, claim) {
  if (result.status === 'timed-out' && expected !== 'timed-out') {
    assert.fail(`INSTRUMENT-FAIL 探針子行程逾時被砍(${result.durationMs}ms)—— 這是量具沒量到,不是執行器的判定(要驗的是「${claim}」,這次沒驗到)`)
  }
  assert.equal(result.status, expected, claim)
}

test('receipt source closure always includes the fixed authority contract and schema', () => {
  const paths = deriveAllHarnessLocalSourcePaths([
    { sourcePaths: ['scripts/test-fixture.mjs', HARNESS_AUTHORITY_CONTRACT_PATH] },
  ])
  assert.deepEqual(paths, [
    HARNESS_AUTHORITY_CONTRACT_PATH,
    HARNESS_AUTHORITY_CONTRACT_SCHEMA_PATH,
    'scripts/test-fixture.mjs',
  ].sort())
})

test('all-Harness entrypoint rejects recursive invocation before building a plan', () => {
  const result = spawnSync(process.execPath, ['infra/governance/bin/run-harnesses.mjs'], {
    cwd: DEFAULT_REPO_ROOT,
    env: { ...process.env, GOVERNANCE_HARNESS_ACTIVE: '1' },
    encoding: 'utf8',
    timeout: CHILD_RUN_TIMEOUT_MS,
  })
  expectEntrypointExit(result, 1, 'nested all-Harness execution exits 1')
  assert.match(result.stderr, /nested all-Harness execution is forbidden/)
})

test('entrypoint child timeout is reported as an instrument failure, never as a wrong exit code (BL-393 two-sided control)', async () => {
  const probeRoot = mkdtempSync(resolve(tmpdir(), 'governance-harness-slow-entrypoint-'))
  try {
    // 故意拖慢的入口:逾時 → 儀器失效,訊息不得說成入口回了錯的結束碼
    const slow = join(probeRoot, 'slow-entrypoint.mjs')
    writeFileSync(slow, 'setTimeout(() => process.exit(2), 30_000)\n')
    const timedOut = spawnSync(process.execPath, ['--', slow], { encoding: 'utf8', timeout: 300 })
    assert.equal(timedOut.status, null, '對照組前提:拖慢的入口真的被逾時殺掉')
    assert.throws(() => expectEntrypointExit(timedOut, 2, 'slow probe exits 2'), (error) => /^INSTRUMENT-FAIL /.test(error.message) && /逾時被殺/.test(error.message) && !/expected|Expected/.test(error.message))
    // 正常但結束碼錯的入口:照樣紅、指名結束碼,不得被當成儀器失效放過
    const wrong = join(probeRoot, 'wrong-exit-entrypoint.mjs')
    writeFileSync(wrong, 'process.exit(3)\n')
    const wrongExit = spawnSync(process.execPath, ['--', wrong], { encoding: 'utf8', timeout: CHILD_RUN_TIMEOUT_MS })
    assert.throws(() => expectEntrypointExit(wrongExit, 2, 'wrong probe exits 2'), (error) => !/INSTRUMENT-FAIL/.test(error.message) && error.actual === 3 && error.expected === 2)
    // 正常入口:exit 2 → 過
    const { GOVERNANCE_HARNESS_ACTIVE: _nested, ...cliEnv } = process.env
    const cli = spawnSync(process.execPath, ['infra/governance/bin/run-harnesses.mjs', '--part=core', 'extra'], { cwd: DEFAULT_REPO_ROOT, encoding: 'utf8', timeout: CHILD_RUN_TIMEOUT_MS, env: cliEnv })
    expectEntrypointExit(cli, 2, 'the entrypoint takes at most one --part=<id>')
    // 同族的執行器探針:真執行器把拖慢的探針砍成 timed-out(值由被測的執行器自己算,M37)→ 期待 passed 時判儀器失效;
    // 期待 timed-out 的(故意逾時那幾題)照樣過;結束碼錯的照樣紅、不當成儀器失效
    const hung = await executeHarnessCommand(['node', slow], { repoRoot: DEFAULT_REPO_ROOT, timeoutMs: 1_000, environment: { PATH: process.env.PATH }, stdio: 'ignore' })
    assert.equal(hung.status, 'timed-out', '對照組前提:執行器真的把拖慢的探針砍成 timed-out')
    assert.throws(() => expectProbeStatus(hung, 'passed', 'slow probe passes'), (error) => /^INSTRUMENT-FAIL /.test(error.message) && !/expected|Expected/.test(error.message))
    expectProbeStatus(hung, 'timed-out', 'deliberately hanging probe times out')
    const failed = await executeHarnessCommand(['node', wrong], { repoRoot: DEFAULT_REPO_ROOT, timeoutMs: CHILD_RUN_TIMEOUT_MS, environment: { PATH: process.env.PATH }, stdio: 'ignore' })
    assert.throws(() => expectProbeStatus(failed, 'passed', 'wrong probe passes'), (error) => !/INSTRUMENT-FAIL/.test(error.message) && error.actual === 'failed' && error.expected === 'passed')
  } finally {
    rmSync(probeRoot, { recursive: true, force: true })
  }
})

test('all-Harness plan de-duplicates exact argv in first-registration order', () => {
  const plan = buildHarnessExecutionPlan(registry, { repoRoot: DEFAULT_REPO_ROOT })
  const registered = registry.entries.flatMap(entry => entry.commands)
  const expected = [...new Map(registered.map(argv => [JSON.stringify(argv), argv])).values()]
  assert.deepEqual(plan.map(item => item.argv), expected)
  assert.equal(plan.length, new Set(registered.map(JSON.stringify)).size)
  assert.ok(plan.some(item => item.registeredBy.length > 1), 'fixture must exercise cross-domain de-duplication')
  assert.equal(new Set(plan.flatMap(item => item.sourcePaths)).size, expectedExecutionOwnedLocalSources)
  assert.equal(plan.filter(item => item.sourcePaths.length === 0).length, 1, 'only the read-only coverage inventory has no source execution owner')
  assert.ok(plan.every(item => item.entrypointIdentity.path === (item.argv[1] === '--test' ? item.argv[2] : item.argv[1])))
  assert.ok(plan.every(item => /^[a-f0-9]{64}$/.test(item.entrypointIdentity.sha256)))
  const hookSuite = plan.find(item => item.argv.at(-1) === 'canonical-hook-behavioral')
  assert.ok(hookSuite, 'canonical hook behavioral suite is absent from the actual execution plan')
  assert.equal(hookSuite.timeoutMs, 1_860_000)
  assert.deepEqual(hookSuite.registeredBy.map(item => item.domain), ['fake-green'])
})

test('execution plan rejects a missing timeout contract with a governed error, never a TypeError', () => {
  const missing = structuredClone(registry)
  delete missing.runner.timeoutOverrides
  assert.throws(
    () => buildHarnessExecutionPlan(missing, { repoRoot: DEFAULT_REPO_ROOT }),
    error => !(error instanceof TypeError) && /invalid or open shape|timeout overrides/.test(error.message),
  )
})

test('runner executes every unique argv once and never upgrades external certification claims', async () => {
  const observed = []
  const summary = await runHarnessRegistry({
    registry,
    repoRoot: DEFAULT_REPO_ROOT,
    execute: async (argv, options) => {
      observed.push({ argv, options })
      return { status: 'passed', exitCode: 0, signal: null, durationMs: 1, error: null }
    },
  })
  assert.equal(summary.status, 'passed')
  assert.equal(summary.executedCommandCount, new Set(registry.entries.flatMap(entry => entry.commands).map(JSON.stringify)).size)
  assert.equal(observed.length, summary.executedCommandCount)
  const timeoutByArgv = new Map(registry.runner.timeoutOverrides.map(override => [JSON.stringify(override.command), override.timeoutMs]))
  assert.ok(observed.every(item => item.options.timeoutMs === (timeoutByArgv.get(JSON.stringify(item.argv)) ?? registry.runner.defaultTimeoutMs)))
  assert.equal(summary.certificationUpgradeGranted, false)
  assert.equal(summary.externalClaimsPreserved, true)
  assert.equal(summary.hardGateContractId, 'provider-neutral-governance-harness-v2')
  assert.match(summary.harnessRegistrySha256, /^[a-f0-9]{64}$/)
  assert.equal(summary.registeredLocalSourceCount, expectedLocalSources)
  assert.equal(summary.passedLocalSourceCount, expectedLocalSources)
  assert.equal(summary.schemaVersion, 2)
  assert.equal(summary.localSourceProjection.sourceCount, expectedLocalSources)
  assert.equal(summary.localSourceProjection.sources.length, expectedLocalSources)
  assert.deepEqual(
    summary.localSourceProjection.sources.map(source => source.path),
    [...summary.localSourceProjection.sources.map(source => source.path)].sort(),
  )
  assert.ok(summary.localSourceProjection.sources.every(source => /^[a-f0-9]{64}$/.test(source.sha256)))
  assert.match(summary.localSourceProjection.aggregateSha256, /^[a-f0-9]{64}$/)
  assert.equal(
    summary.localSourceProjection.aggregateSha256,
    sha256(`provider-neutral-governance-harness-local-source-projection-v1\n${stableStringify(summary.localSourceProjection.sources, 0)}`),
  )
  assert.equal(summary.externalExcludedSourceCount, inventory.externalExclusions.length)
  assert.equal(summary.nonGovernanceSourceCount, 1)
  assert.equal(summary.harnessSourceInventorySha256, registry.sourceInventory.sha256)
  assert.equal(summary.entries.find(entry => entry.domain === 'cloud').certificationOutcome, 'not-certified')
  for (const domain of ['mirror', 'release', 'fleet', 'evidence']) {
    assert.equal(summary.entries.find(entry => entry.domain === domain).certificationOutcome, 'external-readback-required')
  }
  assert.throws(
    () => createAllHarnessReceipt({
      repoRoot: DEFAULT_REPO_ROOT,
      summary,
    }),
    /production executor/,
    'an injected executor returning pass for every command must not mint a receipt',
  )
})

test('runner refuses an in-memory registry that is not the exact digest-bound canonical file', async () => {
  const diluted = structuredClone(registry)
  diluted.runner.defaultTimeoutMs += 1
  await assert.rejects(
    () => runHarnessRegistry({ registry: diluted, repoRoot: DEFAULT_REPO_ROOT, execute: async () => ({ status: 'passed' }) }),
    /differs from the canonical digest-bound bytes/,
  )
})

test('All-Harness receipt rejects forged executors and validation binds every active source digest', () => {
  const receiptRoot = mkdtempSync(resolve(tmpdir(), 'all-harness-receipt-'))
  const receiptPath = join(receiptRoot, 'runtime', 'receipt.json')
  const rehashProjection = projection => {
    projection.aggregateSha256 = sha256(`provider-neutral-governance-harness-local-source-projection-v1\n${stableStringify(projection.sources, 0)}`)
  }
  const rehashReceipt = receipt => {
    receipt.result.localSourceProjectionSha256 = receipt.runSummary.localSourceProjection.aggregateSha256
    receipt.result.runSummarySha256 = sha256(stableStringify(receipt.runSummary, 0))
    const unsigned = structuredClone(receipt)
    delete unsigned.receiptSha256
    receipt.receiptSha256 = sha256(`provider-neutral-all-harness-receipt-v3\n${stableStringify(unsigned, 0)}`)
  }
  try {
    const localSourceProjection = captureRegisteredLocalSourceProjection({ repoRoot: DEFAULT_REPO_ROOT })
    const gitVisibleWorktree = captureGitVisibleWorktree(DEFAULT_REPO_ROOT)
    const summary = {
      schemaVersion: 2,
      kind: 'provider-neutral-governance-harness-run-summary',
      runnerId: 'all-registered-local-harnesses',
      hardGateContractId: 'provider-neutral-governance-harness-v2',
      harnessRegistrySha256: sha256(readFileSync(resolve(DEFAULT_REPO_ROOT, 'infra/governance/providers/harness-registry.json'))),
      harnessSourceInventorySha256: sha256(readFileSync(resolve(DEFAULT_REPO_ROOT, 'infra/governance/providers/harness-source-inventory.json'))),
      status: 'passed',
      executedCommandCount: 10,
      registeredLocalSourceCount: localSourceProjection.sourceCount,
      passedLocalSourceCount: localSourceProjection.sourceCount,
      localSourceProjection,
      commands: Array.from({ length: 10 }, (_, index) => ({ argv: ['node', `fixture-${index}.mjs`], status: 'passed' })),
    }
    const startedAt = new Date('2026-07-21T00:00:00.000Z')
    const completedAt = new Date('2026-07-21T00:30:00.000Z')
    assert.throws(
      () => createAllHarnessReceipt({ repoRoot: DEFAULT_REPO_ROOT, summary }),
      /production executor/,
      'a caller-fabricated passing summary must never mint a production receipt',
    )
    const gitValue = (...args) => {
      const result = spawnSync('git', args, { cwd: DEFAULT_REPO_ROOT, encoding: 'utf8', shell: false })
      assert.equal(result.status, 0, result.stderr)
      return result.stdout.trim()
    }
    const receipt = {
      schemaVersion: 3,
      kind: 'provider-neutral-local-all-harness-receipt',
      subject: {
        repositoryRole: 'design-system-authority',
        head: gitValue('rev-parse', '--verify', 'HEAD'),
        tree: gitValue('rev-parse', '--verify', 'HEAD^{tree}'),
        controlPlane: {
          path: 'governance/control-plane.lock.json',
          sha256: sha256(readFileSync(resolve(DEFAULT_REPO_ROOT, 'governance/control-plane.lock.json'))),
        },
        harnessRegistry: {
          path: 'infra/governance/providers/harness-registry.json',
          sha256: summary.harnessRegistrySha256,
        },
        harnessSourceInventory: {
          path: 'infra/governance/providers/harness-source-inventory.json',
          sha256: summary.harnessSourceInventorySha256,
        },
        localSourceProjection: {
          schemaVersion: localSourceProjection.schemaVersion,
          kind: localSourceProjection.kind,
          algorithm: localSourceProjection.algorithm,
          sourceCount: localSourceProjection.sourceCount,
          aggregateSha256: localSourceProjection.aggregateSha256,
        },
        gitVisibleWorktree: {
          schemaVersion: gitVisibleWorktree.schemaVersion,
          kind: gitVisibleWorktree.kind,
          indexSha256: gitVisibleWorktree.indexSha256,
          entryCount: gitVisibleWorktree.entries.length,
          digest: gitVisibleWorktree.digest,
        },
      },
      runner: {
        argv: ['node', 'infra/governance/bin/run-harnesses.mjs'],
        runnerId: summary.runnerId,
        hardGateContractId: summary.hardGateContractId,
        executedCommandCount: summary.executedCommandCount,
        registeredLocalSourceCount: summary.registeredLocalSourceCount,
      },
      result: {
        pass: true,
        status: 'passed',
        runSummarySha256: sha256(stableStringify(summary, 0)),
        localSourceProjectionSha256: localSourceProjection.aggregateSha256,
      },
      startedAt: startedAt.toISOString(),
      completedAt: completedAt.toISOString(),
      expiresAt: new Date(completedAt.getTime() + 86_400_000).toISOString(),
      ttlSeconds: 86_400,
      runSummary: structuredClone(summary),
      receiptSha256: '',
    }
    rehashReceipt(receipt)
    assert.equal(receipt.schemaVersion, 3)
    assert.equal(receipt.runSummary.localSourceProjection.sources.length, expectedLocalSources)
    assert.equal(validateAllHarnessReceipt(receipt, { repoRoot: DEFAULT_REPO_ROOT, now: completedAt }), true)
    assert.throws(
      () => writeAllHarnessReceipt(receipt, { repoRoot: DEFAULT_REPO_ROOT, receiptPath }),
      /production receipt/,
      'a structurally valid caller-built receipt must not pass the production writer capability',
    )
    mkdirSync(resolve(receiptPath, '..'), { recursive: true })
    writeFileSync(receiptPath, `${stableStringify(receipt)}\n`)
    const observed = observeAllHarnessReceipt({ repoRoot: DEFAULT_REPO_ROOT, receiptPath, now: new Date('2026-07-21T01:00:00.000Z') })
    assert.equal(observed.pass, true)
    assert.equal(observed.receiptSha256, receipt.receiptSha256)
    assert.deepEqual(observed.runnerArgv, ['node', 'infra/governance/bin/run-harnesses.mjs'])
    assert.equal(observed.registeredLocalSourceCount, expectedLocalSources)
    assert.equal(observed.localSourceProjectionSha256, receipt.runSummary.localSourceProjection.aggregateSha256)

    const postReceiptPoison = resolve(DEFAULT_REPO_ROOT, `.all-harness-post-receipt-poison-${process.pid}`)
    writeFileSync(postReceiptPoison, 'post-receipt Git-visible mutation\n')
    try {
      const staleObservation = observeAllHarnessReceipt({
        repoRoot: DEFAULT_REPO_ROOT,
        receiptPath,
        now: new Date('2026-07-21T01:00:00.000Z'),
      })
      assert.equal(staleObservation.pass, false)
      assert.match(staleObservation.detail, /subject differs from the current/)
    } finally {
      rmSync(postReceiptPoison, { force: true })
    }

    const wrongArgv = structuredClone(receipt)
    wrongArgv.runner.argv = ['npm', 'test']
    assert.throws(() => validateAllHarnessReceipt(wrongArgv, { repoRoot: DEFAULT_REPO_ROOT, now: completedAt }), /runner argv is invalid/)
    const forgedPass = structuredClone(receipt)
    forgedPass.result.pass = false
    assert.throws(() => validateAllHarnessReceipt(forgedPass, { repoRoot: DEFAULT_REPO_ROOT, now: completedAt }), /does not record a content-addressed pass/)
    const stretchedTtl = structuredClone(receipt)
    stretchedTtl.expiresAt = '2026-07-23T00:30:00.000Z'
    assert.throws(() => validateAllHarnessReceipt(stretchedTtl, { repoRoot: DEFAULT_REPO_ROOT, now: completedAt }), /TTL binding is invalid/)
    assert.throws(() => validateAllHarnessReceipt(receipt, { repoRoot: DEFAULT_REPO_ROOT, now: new Date(receipt.expiresAt) }), /not currently fresh/)

    const contentStale = structuredClone(receipt)
    contentStale.runSummary.localSourceProjection.sources[0].sha256 = '0'.repeat(64)
    rehashProjection(contentStale.runSummary.localSourceProjection)
    contentStale.subject.localSourceProjection.aggregateSha256 = contentStale.runSummary.localSourceProjection.aggregateSha256
    rehashReceipt(contentStale)
    assert.throws(
      () => validateAllHarnessReceipt(contentStale, { repoRoot: DEFAULT_REPO_ROOT, now: completedAt }),
      /subject differs from the current/,
      'a fully rehashed stale source digest must not validate against current source bytes',
    )

    const sourceRemoved = structuredClone(receipt)
    sourceRemoved.runSummary.localSourceProjection.sources.pop()
    sourceRemoved.runSummary.localSourceProjection.sourceCount -= 1
    sourceRemoved.runSummary.registeredLocalSourceCount -= 1
    sourceRemoved.runSummary.passedLocalSourceCount -= 1
    sourceRemoved.runner.registeredLocalSourceCount -= 1
    sourceRemoved.subject.localSourceProjection.sourceCount -= 1
    rehashProjection(sourceRemoved.runSummary.localSourceProjection)
    sourceRemoved.subject.localSourceProjection.aggregateSha256 = sourceRemoved.runSummary.localSourceProjection.aggregateSha256
    rehashReceipt(sourceRemoved)
    assert.throws(
      () => validateAllHarnessReceipt(sourceRemoved, { repoRoot: DEFAULT_REPO_ROOT, now: completedAt }),
      /subject differs from the current/,
      'a fully rehashed removed-source projection must fail closed',
    )

    const sourceAdded = structuredClone(receipt)
    sourceAdded.runSummary.localSourceProjection.sources.push({ path: 'zzz-fixture/test-added.test.mjs', sha256: 'f'.repeat(64) })
    sourceAdded.runSummary.localSourceProjection.sourceCount += 1
    sourceAdded.runSummary.registeredLocalSourceCount += 1
    sourceAdded.runSummary.passedLocalSourceCount += 1
    sourceAdded.runner.registeredLocalSourceCount += 1
    sourceAdded.subject.localSourceProjection.sourceCount += 1
    rehashProjection(sourceAdded.runSummary.localSourceProjection)
    sourceAdded.subject.localSourceProjection.aggregateSha256 = sourceAdded.runSummary.localSourceProjection.aggregateSha256
    rehashReceipt(sourceAdded)
    assert.throws(
      () => validateAllHarnessReceipt(sourceAdded, { repoRoot: DEFAULT_REPO_ROOT, now: completedAt }),
      /subject differs from the current/,
      'a fully rehashed added-source projection must fail closed',
    )

    const controlPlaneStale = structuredClone(receipt)
    controlPlaneStale.subject.controlPlane.sha256 = 'e'.repeat(64)
    rehashReceipt(controlPlaneStale)
    assert.throws(() => validateAllHarnessReceipt(controlPlaneStale, { repoRoot: DEFAULT_REPO_ROOT, now: completedAt }), /subject differs from the current/)
  } finally {
    rmSync(receiptRoot, { recursive: true, force: true })
  }
})

test('worktree baseline preserves pre-existing dirt but rejects any Harness file, inventory, or staging mutation', () => {
  const probeRoot = mkdtempSync(resolve(tmpdir(), 'governance-worktree-fingerprint-'))
  const git = (...args) => {
    const result = spawnSync('git', args, { cwd: probeRoot, encoding: 'utf8', shell: false })
    assert.equal(result.status, 0, result.stderr)
  }
  try {
    git('init', '--quiet')
    writeFileSync(join(probeRoot, 'existing-dirty.json'), '{"state":"indexed"}\n')
    writeFileSync(join(probeRoot, 'future-governance-source.mjs'), 'export const state = "safe"\n')
    git('add', 'existing-dirty.json', 'future-governance-source.mjs')
    writeFileSync(join(probeRoot, 'existing-dirty.json'), '{"state":"already-dirty"}\n')
    writeFileSync(join(probeRoot, 'existing-untracked.json'), '{"state":"already-untracked"}\n')
    const baseline = captureGitVisibleWorktree(probeRoot)
    assert.doesNotThrow(() => assertGitVisibleWorktreeUnchanged(probeRoot, baseline))

    writeFileSync(join(probeRoot, 'future-governance-source.mjs'), 'export const state = "poisoned"\n')
    assert.throws(
      () => assertGitVisibleWorktreeUnchanged(probeRoot, baseline, { label: 'poison Harness' }),
      /mutated the Git-visible caller worktree/,
    )
    writeFileSync(join(probeRoot, 'future-governance-source.mjs'), 'export const state = "safe"\n')
    assert.doesNotThrow(() => assertGitVisibleWorktreeUnchanged(probeRoot, baseline))

    writeFileSync(join(probeRoot, 'new-output.json'), '{"unexpected":true}\n')
    assert.throws(() => assertGitVisibleWorktreeUnchanged(probeRoot, baseline), /mutated the Git-visible caller worktree/)
    rmSync(join(probeRoot, 'new-output.json'))

    git('add', 'existing-dirty.json')
    assert.throws(() => assertGitVisibleWorktreeUnchanged(probeRoot, baseline), /mutated the Git index\/staging area/)
  } finally {
    rmSync(probeRoot, { recursive: true, force: true })
  }
})

test('a part run executes only that part, reports the part, and never mints the All-Harness receipt (BL-055)', async () => {
  const parts = harnessExecutionParts(registry, { repoRoot: DEFAULT_REPO_ROOT })
  const key = command => JSON.stringify(command)
  assert.equal(parts.at(-1).part, HARNESS_REST_PART)
  assert.deepEqual(parts.flatMap(item => item.commands).map(key).sort(), [...new Set(registry.entries.flatMap(entry => entry.commands).map(key))].sort())
  // 從其餘那一段切出來的 suite:列名的每一支都在那一段、只在那一段;沒列名的全部留在 rest(改名或拿掉列名只會回到 rest,上一行的總數照樣驗)
  const split = parts.find(item => item.part === HARNESS_REST_SPLIT_PART)
  assert.deepEqual(split?.commands.map(key).sort(), HARNESS_REST_SPLIT_SUITES.map(id => key(harnessSuiteCommand(id))).sort(), 'every split-off suite must be registered and run in its own part')
  for (const { part, commands } of [parts[0], split, parts.at(-1)]) {
    const observed = []
    const summary = await runHarnessRegistry({
      registry,
      repoRoot: DEFAULT_REPO_ROOT,
      part,
      execute: async argv => {
        observed.push(argv)
        return { status: 'passed', exitCode: 0, signal: null, durationMs: 1, error: null }
      },
    })
    assert.deepEqual(observed.map(key), commands.map(key), `part ${part} must execute exactly its own commands in plan order`)
    assert.equal(summary.part, part)
    assert.equal(summary.status, 'passed')
    assert.equal(summary.executedCommandCount, commands.length)
    assert.ok(summary.passedLocalSourceCount < summary.registeredLocalSourceCount, 'a part never covers every registered source')
    assert.ok(summary.entries.every(entry => registry.entries.find(item => item.id === entry.id).commands.some(argv => commands.map(key).includes(key(argv)))),
      'a part summary lists only entries it ran')
    assert.throws(() => createAllHarnessReceipt({ repoRoot: DEFAULT_REPO_ROOT, summary }), /production executor|in-process|cover every/)
  }
  // 對照:不帶 part = 整份(現行路徑不變);未知段名 → 擋下、不執行任何指令
  const full = await runHarnessRegistry({ registry, repoRoot: DEFAULT_REPO_ROOT, execute: async () => ({ status: 'passed', exitCode: 0, signal: null, durationMs: 1, error: null }) })
  assert.equal(Object.hasOwn(full, 'part'), false)
  assert.equal(full.executedCommandCount, parts.reduce((sum, item) => sum + item.commands.length, 0))
  let ran = 0
  await assert.rejects(
    runHarnessRegistry({ registry, repoRoot: DEFAULT_REPO_ROOT, part: 'not-a-part', execute: async () => { ran += 1; return { status: 'passed', exitCode: 0, signal: null, durationMs: 1, error: null } } }),
    /not a registered part/,
  )
  assert.equal(ran, 0)
  // 子行程不繼承 GOVERNANCE_HARNESS_ACTIVE:這支測試本身在 harness 裡跑(夜間)時該變數 = 1,入口會先以「巢狀執行」exit 1,
  // 根本走不到參數檢查 —— 2026-12-06 夜間第一次讀回就是這樣紅的(本機不在 harness 裡跑,所以本機綠)。BL-055。
  const { GOVERNANCE_HARNESS_ACTIVE: _nested, ...cliEnv } = process.env
  const cli = spawnSync(process.execPath, ['infra/governance/bin/run-harnesses.mjs', '--part=core', 'extra'], { cwd: DEFAULT_REPO_ROOT, encoding: 'utf8', timeout: CHILD_RUN_TIMEOUT_MS, env: cliEnv })
  expectEntrypointExit(cli, 2, 'the entrypoint takes at most one --part=<id>')
})

test('runner reports timeout/failure, continues the closed plan, and preserves not-certified outcomes', async () => {
  let calls = 0
  const summary = await runHarnessRegistry({
    registry,
    repoRoot: DEFAULT_REPO_ROOT,
    execute: async () => {
      calls += 1
      return { status: calls === 1 ? 'timed-out' : 'passed', exitCode: calls === 1 ? null : 0, signal: calls === 1 ? 'SIGTERM' : null, durationMs: 1, error: null }
    },
  })
  assert.equal(calls, summary.executedCommandCount, 'run-all policy stopped after the first failure')
  assert.equal(summary.status, 'failed')
  assert.equal(summary.entries.find(entry => entry.domain === 'cloud').certificationOutcome, 'not-certified')
  assert.equal(summary.entries.find(entry => entry.domain === 'release').certificationOutcome, 'external-readback-required')
})

test('real executor has a bounded timeout and strips external credentials/process injection', async () => {
  const poisonedHome = mkdtempSync(resolve(tmpdir(), 'governance-harness-poison-home-'))
  const isolatedHome = mkdtempSync(resolve(tmpdir(), 'governance-harness-test-home-'))
  try {
    writeFileSync(join(poisonedHome, '.netrc'), 'machine example.test login poison password poison\n')
    writeFileSync(join(poisonedHome, '.npmrc'), '//registry.example.test/:_authToken=poison\n')
    const sanitized = sanitizeHarnessEnvironment({
      PATH: process.env.PATH,
      HOME: poisonedHome,
      SAFE_VALUE: 'kept',
      GH_TOKEN: 'secret',
      OPENAI_API_KEY: 'secret',
      CODEX_HOME: '/tmp/poison-codex-home',
      CLAUDE_CONFIG_DIR: '/tmp/poison-claude-config',
      NODE_OPTIONS: '--require poison',
      CUSTOM_CLIENT_SECRET: 'secret',
      NPM_CONFIG_USERCONFIG: '/tmp/poison',
      PLAYWRIGHT_BROWSERS_PATH: '/tmp/poison-browser-cache',
      SSH_AUTH_SOCK: '/tmp/poison-agent.sock',
      GIT_ASKPASS: '/tmp/poison-askpass',
      AWS_WEB_IDENTITY_TOKEN_FILE: '/tmp/poison-oidc',
      ACTIONS_ID_TOKEN_REQUEST_URL: 'https://metadata.invalid/token',
      HTTPS_PROXY: 'https://poison:poison@proxy.invalid',
    }, { isolatedHome })
    assert.equal(sanitized.SAFE_VALUE, 'kept')
    assert.equal(sanitized.GOVERNANCE_HARNESS_MODE, 'offline-local-only')
    assert.equal(sanitized.HOME, isolatedHome)
    assert.equal(sanitized.CODEX_HOME, join(isolatedHome, '.codex'))
    assert.equal(sanitized.CLAUDE_CONFIG_DIR, join(isolatedHome, '.claude'))
    assert.equal(readFileSync(sanitized.NPM_CONFIG_USERCONFIG, 'utf8'), '')
    assert.equal(readFileSync(sanitized.GIT_CONFIG_GLOBAL, 'utf8'), '')
    assert.equal(sanitized.GIT_CONFIG_NOSYSTEM, '1')
    assert.equal(sanitized.GIT_CONFIG_KEY_0, 'credential.helper')
    assert.equal(sanitized.GIT_CONFIG_VALUE_0, '')
    for (const key of [
      'GH_TOKEN', 'OPENAI_API_KEY', 'NODE_OPTIONS', 'CUSTOM_CLIENT_SECRET', 'SSH_AUTH_SOCK',
      'GIT_ASKPASS', 'AWS_WEB_IDENTITY_TOKEN_FILE', 'ACTIONS_ID_TOKEN_REQUEST_URL', 'HTTPS_PROXY',
      'PLAYWRIGHT_BROWSERS_PATH',
    ]) assert.equal(key in sanitized, false, `${key} leaked into the local Harness process`)
  } finally {
    rmSync(poisonedHome, { recursive: true, force: true })
    rmSync(isolatedHome, { recursive: true, force: true })
  }

  const childPoisonedHome = mkdtempSync(resolve(tmpdir(), 'governance-harness-child-poison-home-'))
  writeFileSync(join(childPoisonedHome, '.netrc'), 'machine example.test login poison password poison\n')
  // PLAYWRIGHT_BROWSERS_PATH is intentionally NOT in the probe's forbidden-presence list:
  // executeHarnessCommand forwards the validated, lock-matched provisioned runtime into
  // every child by design (asserted positively by the next test), so on hosts where the
  // repo-local browser cache is provisioned — CI installs with PLAYWRIGHT_BROWSERS_PATH=0 —
  // the child legitimately sees the executor's own validated value. The injection
  // invariant is that no CALLER-supplied browser path reaches the child: an explicit
  // poison value is refused outright (assert.throws above), and here the child value must
  // byte-match the executor's validated forwarding (EXPECTED_PLAYWRIGHT_BROWSERS_PATH,
  // computed from the same inputs) or be absent when nothing is provisioned.
  const expectedChildPlaywrightRuntime = resolveProvisionedPlaywrightRuntime({
    repoRoot: DEFAULT_REPO_ROOT,
    environment: { PATH: process.env.PATH, HOME: childPoisonedHome },
  })
  const environmentProbe = join(childPoisonedHome, 'environment-probe.cjs')
  writeFileSync(environmentProbe, [
    "const fs = require('node:fs')",
    "const path = require('node:path')",
    "const forbidden = ['GH_TOKEN','OPENAI_API_KEY','NODE_OPTIONS','SSH_AUTH_SOCK','GIT_ASKPASS','AWS_WEB_IDENTITY_TOKEN_FILE','ACTIONS_ID_TOKEN_REQUEST_URL','HTTPS_PROXY']",
    "if ((process.env.PLAYWRIGHT_BROWSERS_PATH ?? '') !== (process.env.EXPECTED_PLAYWRIGHT_BROWSERS_PATH ?? '')) process.exit(19)",
    "if (process.env.HOME === process.env.ORIGINAL_HOME_SENTINEL) process.exit(11)",
    "if (process.env.CODEX_HOME !== path.join(process.env.HOME, '.codex')) process.exit(17)",
    "if (process.env.CLAUDE_CONFIG_DIR !== path.join(process.env.HOME, '.claude')) process.exit(18)",
    "if (forbidden.some(name => Object.hasOwn(process.env, name))) process.exit(12)",
    "if (fs.existsSync(path.join(process.env.HOME, '.netrc'))) process.exit(13)",
    "if (fs.readFileSync(process.env.NPM_CONFIG_USERCONFIG, 'utf8') !== '') process.exit(14)",
    "if (fs.readFileSync(process.env.GIT_CONFIG_GLOBAL, 'utf8') !== '') process.exit(15)",
    "if (process.env.GIT_CONFIG_NOSYSTEM !== '1' || process.env.GIT_TERMINAL_PROMPT !== '0') process.exit(16)",
  ].join('\n'))
  try {
    assert.throws(
      () => executeHarnessCommand(['node', environmentProbe], {
        repoRoot: DEFAULT_REPO_ROOT,
        timeoutMs: 5_000,
        environment: { PATH: process.env.PATH, PLAYWRIGHT_BROWSERS_PATH: '/tmp/poison-browser-cache' },
        stdio: 'ignore',
      }),
      /Playwright runtime blocked/,
    )
    const isolated = await executeHarnessCommand(['node', environmentProbe], {
      repoRoot: DEFAULT_REPO_ROOT,
      timeoutMs: CHILD_RUN_TIMEOUT_MS,
      environment: {
        PATH: process.env.PATH,
        HOME: childPoisonedHome,
        ORIGINAL_HOME_SENTINEL: childPoisonedHome,
        ...(expectedChildPlaywrightRuntime
          ? { EXPECTED_PLAYWRIGHT_BROWSERS_PATH: expectedChildPlaywrightRuntime.environmentValue }
          : {}),
        GH_TOKEN: 'secret',
        OPENAI_API_KEY: 'secret',
        CODEX_HOME: '/tmp/poison-codex-home',
        CLAUDE_CONFIG_DIR: '/tmp/poison-claude-config',
        NODE_OPTIONS: '--require poison',
        SSH_AUTH_SOCK: '/tmp/poison-agent.sock',
        GIT_ASKPASS: '/tmp/poison-askpass',
        AWS_WEB_IDENTITY_TOKEN_FILE: '/tmp/poison-oidc',
        ACTIONS_ID_TOKEN_REQUEST_URL: 'https://metadata.invalid/token',
        HTTPS_PROXY: 'https://poison:poison@proxy.invalid',
      },
      stdio: 'ignore',
    })
    expectProbeStatus(isolated, 'passed', 'isolated environment probe exits 0')
    assert.equal(isolated.isolatedHomeRemoved, true)
  } finally {
    rmSync(childPoisonedHome, { recursive: true, force: true })
  }

  const timeoutRoot = mkdtempSync(resolve(tmpdir(), 'governance-harness-timeout-probe-'))
  try {
    const timeoutProbe = join(timeoutRoot, 'timeout-probe.mjs')
    writeFileSync(timeoutProbe, 'setInterval(() => {}, 1000)\n')
    const result = await executeHarnessCommand(['node', timeoutProbe], {
      repoRoot: DEFAULT_REPO_ROOT,
      timeoutMs: 1_000,
      environment: { PATH: process.env.PATH },
      stdio: 'ignore',
    })
    assert.equal(result.status, 'timed-out')
    assert.equal(result.isolatedHomeRemoved, true)
  } finally {
    rmSync(timeoutRoot, { recursive: true, force: true })
  }
})

test('isolated HOME cleanup repairs owner permissions a killed command left read-only, without following symlinks', async () => {
  // 2026-09-22 → 09-28:run-gate-meta-tests 在 45 分鐘被砍,closed hook tool profile 的 0o500 根目錄沒機會收尾,
  // harness 清 HOME 一律 EACCES(isolatedHomeRemoved: false)。這裡重現同一個形狀:唯讀目錄裡有檔 + 指向外部檔的 symlink,
  // 而且一面正常結束、一面被逾時砍掉 —— 兩面都必須刪得乾淨,外部檔的權限不得被改。
  const probeRoot = mkdtempSync(resolve(tmpdir(), 'governance-harness-readonly-residue-'))
  try {
    const outsideTarget = join(probeRoot, 'outside-target.txt')
    writeFileSync(outsideTarget, 'outside\n')
    chmodSync(outsideTarget, 0o444)
    for (const [label, tail, expectedStatus, timeoutMs] of [
      ['exits', '', 'passed', CHILD_RUN_TIMEOUT_MS],
      ['hangs', 'setInterval(() => {}, 1000)', 'timed-out', 2_000],
    ]) {
      const probe = join(probeRoot, `readonly-residue-${label}.mjs`)
      writeFileSync(probe, [
        "import { chmodSync, mkdirSync, symlinkSync, writeFileSync } from 'node:fs'",
        "import { join } from 'node:path'",
        "const locked = join(process.env.HOME, 'tmp', 'qijenchen-closed-hook-tools-probe')",
        "mkdirSync(join(locked, 'nested'), { recursive: true })",
        "writeFileSync(join(locked, 'nested', 'residue.txt'), 'x')",
        `symlinkSync(${JSON.stringify(outsideTarget)}, join(locked, 'git'))`,
        "chmodSync(join(locked, 'nested'), 0o500)",
        'chmodSync(locked, 0o500)',
        tail,
      ].join('\n'))
      const result = await executeHarnessCommand(['node', probe], {
        repoRoot: DEFAULT_REPO_ROOT,
        timeoutMs,
        environment: { PATH: process.env.PATH },
        stdio: 'ignore',
      })
      expectProbeStatus(result, expectedStatus, `${label}:${result.error}`)
      assert.equal(result.isolatedHomeRemoved, true, `${label}:${result.error}`)
      assert.equal(result.error, null)
    }
    assert.equal(lstatSync(outsideTarget).mode & 0o777, 0o444, 'cleanup followed a symlink and changed the target mode')
  } finally {
    chmodSync(probeRoot, 0o700)
    rmSync(probeRoot, { recursive: true, force: true })
  }
})

test('real executor forwards only the validated exact-revision Playwright cache into isolated HOME', async () => {
  const runtime = resolveProvisionedPlaywrightRuntime({ repoRoot: DEFAULT_REPO_ROOT, environment: process.env })
  assert.ok(runtime, 'test environment must provision the lock-matched Playwright runtime')
  const probeRoot = mkdtempSync(resolve(tmpdir(), 'governance-harness-playwright-probe-'))
  try {
    const probe = join(probeRoot, 'playwright-probe.mjs')
    writeFileSync(probe, [
      "if (process.env.HOME === process.env.ORIGINAL_HOME_SENTINEL) process.exit(21)",
      "if (process.env.PLAYWRIGHT_BROWSERS_PATH !== process.env.EXPECTED_PLAYWRIGHT_BROWSERS_PATH) process.exit(22)",
    ].join('\n'))
    const result = await executeHarnessCommand(['node', probe], {
      repoRoot: DEFAULT_REPO_ROOT,
      timeoutMs: CHILD_RUN_TIMEOUT_MS,
      environment: {
        ...process.env,
        ORIGINAL_HOME_SENTINEL: process.env.HOME,
        EXPECTED_PLAYWRIGHT_BROWSERS_PATH: runtime.environmentValue,
      },
      stdio: 'ignore',
    })
    expectProbeStatus(result, 'passed', 'Playwright cache probe exits 0')
    assert.equal(result.isolatedHomeRemoved, true)
  } finally {
    rmSync(probeRoot, { recursive: true, force: true })
  }
})

test('shared isolated environment keeps the validated HOME browser cache that HOME isolation hides; sanitize alone loses it', () => {
  // 0.1.0-beta.162 PR #190 eefd50dc:PR 上跑夜間測試的 runner 只叫 sanitizeHarnessEnvironment,Chromium 裝在 HOME 快取,
  // 子行程隔離 HOME 後解析不到 → 上一支測試 :616 紅。這裡用夾具 repo(沒有 repo 內 .local-browsers)+ 夾具 HOME 快取兩面對照,
  // 不依賴主機快取裝在哪裡:夜間 / PR 共用的 prepareIsolatedHarnessEnvironment 必須帶著它,只 sanitize 必須解析不到。
  const real = resolveProvisionedPlaywrightRuntime({ repoRoot: DEFAULT_REPO_ROOT, environment: process.env })
  assert.ok(real, 'test environment must provision the lock-matched Playwright runtime')
  const probeRoot = realpathSync(mkdtempSync(resolve(tmpdir(), 'governance-harness-shared-isolation-')))
  try {
    const repo = join(probeRoot, 'repo')
    const home = join(probeRoot, 'home')
    for (const path of [
      'package-lock.json',
      'node_modules/playwright/package.json',
      'node_modules/playwright-core/package.json',
      'node_modules/playwright-core/browsers.json',
    ]) {
      mkdirSync(dirname(join(repo, path)), { recursive: true })
      copyFileSync(join(DEFAULT_REPO_ROOT, path), join(repo, path))
    }
    const outer = { PATH: process.env.PATH, HOME: home }
    const cache = playwrightBrowserCacheCandidate({ repoRoot: repo, environment: outer }).path
    for (const [directory, executable] of [
      [`chromium-${real.chromiumRevision}`, real.chromiumExecutablePath],
      [`chromium_headless_shell-${real.headlessShellRevision}`, real.headlessShellExecutablePath],
    ]) {
      mkdirSync(join(cache, directory), { recursive: true })
      writeFileSync(join(cache, directory, 'INSTALLATION_COMPLETE'), '')
      const target = join(cache, relative(real.canonicalRoot, executable))
      mkdirSync(dirname(target), { recursive: true })
      writeFileSync(target, 'fixture browser\n')
      chmodSync(target, 0o755)
    }

    const isolation = prepareIsolatedHarnessEnvironment(outer, { repoRoot: repo })
    assert.equal(isolation.playwrightRuntime?.canonicalRoot, realpathSync(cache), 'outer environment must resolve the HOME cache fixture')
    const isolatedHome = join(probeRoot, 'isolated-shared')
    const child = isolation.childEnvironment(isolatedHome)
    assert.equal(child.HOME, isolatedHome)
    assert.equal(child.GOVERNANCE_HARNESS_ACTIVE, '1')
    assert.equal(child.PLAYWRIGHT_BROWSERS_PATH, realpathSync(cache))
    const inChild = resolveProvisionedPlaywrightRuntime({ repoRoot: repo, environment: child })
    assert.equal(inChild?.chromiumRevision, real.chromiumRevision, 'child of the shared isolated environment lost the browser cache')
    assert.throws(() => isolation.childEnvironment(''), /isolated home must be an explicit path/)

    // 對照組(修前 PR runner 的組法):只 sanitize、不帶快取 → 子行程解析不到
    const sanitizedOnly = sanitizeHarnessEnvironment(outer, { isolatedHome: join(probeRoot, 'isolated-sanitize-only') })
    assert.equal(resolveProvisionedPlaywrightRuntime({ repoRoot: repo, environment: sanitizedOnly }), null)
  } finally {
    rmSync(probeRoot, { recursive: true, force: true })
  }
})

test('real executor revalidates the exact entrypoint path and digest immediately before spawn', () => {
  const probeRoot = mkdtempSync(resolve(tmpdir(), 'governance-harness-identity-'))
  try {
    const path = join(probeRoot, 'probe.mjs')
    writeFileSync(path, 'process.exit(0)\n')
    const argv = ['node', 'probe.mjs']
    const entrypointIdentity = captureHarnessCommandIdentity(argv, { repoRoot: probeRoot })
    writeFileSync(path, 'process.exit(23)\n')
    assert.throws(
      () => executeHarnessCommand(argv, {
        repoRoot: probeRoot,
        timeoutMs: 5_000,
        environment: { PATH: process.env.PATH },
        stdio: 'ignore',
        entrypointIdentity,
      }),
      /path or digest changed after validation/,
    )
  } finally {
    rmSync(probeRoot, { recursive: true, force: true })
  }
})

test('real executor reaps background descendants even when the top-level command exits cleanly', { skip: process.platform === 'win32' }, async () => {
  const probeRoot = mkdtempSync(resolve(tmpdir(), 'governance-harness-descendant-'))
  const pidFile = join(probeRoot, 'pid')
  let descendantPid = null
  try {
    const descendantScript = join(probeRoot, 'descendant.mjs')
    const parentScript = join(probeRoot, 'parent.mjs')
    writeFileSync(descendantScript, 'setInterval(() => {}, 1000)\n')
    writeFileSync(parentScript, [
      "import { spawn } from 'node:child_process'",
      "import { writeFileSync } from 'node:fs'",
      "const child = spawn(process.execPath, ['--', process.env.HARNESS_DESCENDANT_SCRIPT], { stdio: 'ignore' })",
      "writeFileSync(process.env.HARNESS_DESCENDANT_PID, String(child.pid))",
      'child.unref()',
    ].join('\n'))
    const result = await executeHarnessCommand(['node', parentScript], {
      repoRoot: DEFAULT_REPO_ROOT,
      timeoutMs: CHILD_RUN_TIMEOUT_MS,
      environment: {
        PATH: process.env.PATH,
        HARNESS_DESCENDANT_PID: pidFile,
        HARNESS_DESCENDANT_SCRIPT: descendantScript,
      },
      stdio: 'ignore',
    })
    expectProbeStatus(result, 'passed', 'parent with a background descendant exits 0')
    descendantPid = Number.parseInt(readFileSync(pidFile, 'utf8'), 10)
    assert.ok(Number.isInteger(descendantPid) && descendantPid > 1)
    assertProcessEnded(descendantPid)
  } finally {
    if (descendantPid) {
      try { process.kill(descendantPid, 'SIGKILL') } catch {}
    }
    rmSync(probeRoot, { recursive: true, force: true })
  }
})

test('timeout cleanup sends process-group SIGTERM and then SIGKILL to resistant descendants', { skip: process.platform === 'win32' }, async () => {
  const probeRoot = mkdtempSync(resolve(tmpdir(), 'governance-harness-resistant-descendant-'))
  const pidFile = join(probeRoot, 'pid')
  const termFile = join(probeRoot, 'term-observed')
  let descendantPid = null
  try {
    const descendantScript = join(probeRoot, 'resistant-descendant.mjs')
    const parentScript = join(probeRoot, 'resistant-parent.mjs')
    writeFileSync(descendantScript, [
      "import { writeFileSync } from 'node:fs'",
      "process.on('SIGTERM', () => writeFileSync(process.env.HARNESS_TERM_FILE, 'observed'))",
      'setInterval(() => {}, 1000)',
    ].join('\n'))
    writeFileSync(parentScript, [
      "import { spawn } from 'node:child_process'",
      "import { writeFileSync } from 'node:fs'",
      "process.on('SIGTERM', () => {})",
      "const child = spawn(process.execPath, ['--', process.env.HARNESS_DESCENDANT_SCRIPT], { stdio: 'ignore', env: process.env })",
      "writeFileSync(process.env.HARNESS_DESCENDANT_PID, String(child.pid))",
      'setInterval(() => {}, 1000)',
    ].join('\n'))
    const result = await executeHarnessCommand(['node', parentScript], {
      repoRoot: DEFAULT_REPO_ROOT,
      timeoutMs: 1_000,
      environment: {
        PATH: process.env.PATH,
        HARNESS_DESCENDANT_PID: pidFile,
        HARNESS_DESCENDANT_SCRIPT: descendantScript,
        HARNESS_TERM_FILE: termFile,
      },
      stdio: 'ignore',
    })
    assert.equal(result.status, 'timed-out')
    descendantPid = Number.parseInt(readFileSync(pidFile, 'utf8'), 10)
    assert.equal(readFileSync(termFile, 'utf8'), 'observed')
    assertProcessEnded(descendantPid)
  } finally {
    if (descendantPid) {
      try { process.kill(descendantPid, 'SIGKILL') } catch {}
    }
    rmSync(probeRoot, { recursive: true, force: true })
  }
})
