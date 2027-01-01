#!/usr/bin/env node
// @implements packages/design-system/ds-canonical/skills/design-system-audit/SKILL.md#When to run 「PR CI 已跑過的維度用 `run-deterministic-deep-audit.mjs --from-ci` 讀同一個 commit 的 CI 結果、不在本機重跑」
// 深度稽核讀同一個 commit 的 PR CI 結果(BL-279 第 4 點)的判定表與兩面對照:scripts/lib/deep-audit-ci-attestation.mjs 的
// 對應 / 接受規則、scripts/tools/run-deterministic-deep-audit.mjs --from-ci 的收據、scripts/tools/verify-deep-audit-coverage.mjs 的驗收、
// scripts/schemas/deep-audit-evidence-contract.schema.json 的收據形狀。每一格都是兩面:該接受的接受、該擋的擋並指名原因 ——
// 「同一個 commit」「跑過那條指令」「那一步真的 success」任一不成立都不得被當成已驗(skipped 的 job 等於沒驗)。
// CI:ci.yml governance-control-plane 的 BL-279 那一步。
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import Ajv2020 from 'ajv/dist/2020.js'
import addFormats from 'ajv-formats'
import {
  EXIT_IMPLIES_COMPLETION, SHARD_PARTITIONS, ciAttestableDimension, exitCodeImpliesCompletion, jobCheckoutKind, judgeCiAttestation, loadCiAttestationContext, mapPlanCommandsToCiSteps, readBaseBranchTips, readCiRunForHead, treeBindingOf, withPairedBaselines,
} from '../../lib/deep-audit-ci-attestation.mjs'
import { captureDeepAuditSnapshot, ciTreeBindingMatchesEvent } from '../../lib/deep-audit-evidence-contract.mjs'
import { canonicalDeterministicCiRunnerArgv, expandDeterministicCoverage, loadDeterministicDeepAuditPlan } from '../../lib/deep-audit-deterministic-plan.mjs'
import { defaultGitHubGet, deterministicRunnerTestHarness, parseDeterministicRunnerArgs, validateDeterministicCommandCompletion } from '../../tools/run-deterministic-deep-audit.mjs'
import { validateDeterministicReceipt } from '../../tools/verify-deep-audit-coverage.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const HEAD = 'a'.repeat(40)
const TREE = 'b'.repeat(40)

const steps = [
  { job: 'verify-static', jobName: 'Verify static(tsc + tests + build)', matrix: null, step: 'Static gates', commands: ['node scripts/gates/static/audit-spec-deadlinks.mjs --check', 'npm run --silent test:x'] },
  { job: 'shards', jobName: 'Verify browser(shards)', matrix: { shard: [0, 1] }, step: 'Sweep', commands: ['node scripts/sweep.mjs'] },
]
const packageScripts = { 'test:x': 'node --test scripts/test-x.mjs' }
const commands = [
  { id: 'deadlinks', argv: ['node', 'scripts/gates/static/audit-spec-deadlinks.mjs', '--check'] },
  { id: 'x-expanded', argv: ['node', '--test', 'scripts/test-x.mjs'] },
  { id: 'sweep', argv: ['node', 'scripts/sweep.mjs'] },
  { id: 'local-only', argv: ['node', 'scripts/not-in-ci.mjs'] },
]
const mapping = mapPlanCommandsToCiSteps({ commands, steps, packageScripts })
const BASE = 'e'.repeat(40)
// PR 物件的 base.sha 刻意放陳舊值(開 PR 時寫入、main 前進不更新):規則 6 只看 base 分支讀取當下的 tip(TIPS)
const STALE = 'f'.repeat(40)
const TIPS = { main: BASE }
const pr = (head = HEAD, base = STALE) => [{ number: 1, head: { sha: head }, base: { sha: base, ref: 'main' } }]
const run = (overrides = {}) => ({ id: 7, head_sha: HEAD, head_commit: { tree_id: TREE }, path: '.github/workflows/ci.yml', status: 'completed', conclusion: 'success', run_attempt: 1, event: 'pull_request', pull_requests: pr(overrides.head_sha ?? HEAD), html_url: 'u', ...overrides })
const job = (name, { conclusion = 'success', stepName, stepConclusion = 'success', id = 11 } = {}) => ({ id, name, conclusion, steps: [{ name: stepName, conclusion: stepConclusion }] })
const staticJob = (options = {}) => job('Verify static(tsc + tests + build)', { stepName: 'Static gates', ...options })
const judge = (dimension, overrides = {}) => judgeCiAttestation({
  dimension, mapping, run: run(), jobs: [staticJob(), job('Verify browser(shards) (0)', { stepName: 'Sweep', id: 12 }), job('Verify browser(shards) (1)', { stepName: 'Sweep', id: 13 })],
  jobsComplete: true, head: HEAD, tree: TREE, workflowFile: 'ci.yml', repository: 'acme/ds', baseAncestry: { [BASE]: true }, baseTips: TIPS, ...overrides,
})

test('對應:逐字相同、npm 別名兩個方向都算;ci.yml 沒有的指令 → 空(不能由 CI 作證)', () => {
  assert.deepEqual(mapping.get('deadlinks').map((item) => item.step), ['Static gates'])
  assert.deepEqual(mapping.get('x-expanded').map((item) => item.step), ['Static gates'], 'CI 寫 npm run test:x、計畫寫展開後的指令 → 同一條')
  assert.equal(mapping.get('local-only').length, 0)
  assert.equal(ciAttestableDimension({ commandIds: ['deadlinks', 'x-expanded'] }, mapping).attestable, true)
  assert.deepEqual(ciAttestableDimension({ commandIds: ['deadlinks', 'local-only'] }, mapping).missing, ['local-only'], '一維只要有一條不在 CI 就整維不能作證')
})

test('對應看工作目錄:根目錄的 build 不得被 apps/template 底下同名的 build 冒充(2026-12-07 規格核對 gates#2)', () => {
  const templateOnly = [{ job: 'template', jobName: 'Template build', matrix: null, step: 'Build template', workingDirectory: 'apps/template', commands: ['npm run build'] }]
  const rootBuild = { id: 'build-production-app', argv: ['npm', 'run', 'build'], cwd: '.' }
  assert.equal(mapPlanCommandsToCiSteps({ commands: [rootBuild], steps: templateOnly, packageScripts: {} }).get('build-production-app').length, 0, '不同目錄 = 不是同一條')
  assert.equal(mapPlanCommandsToCiSteps({ commands: [{ ...rootBuild, cwd: 'apps/template' }], steps: templateOnly, packageScripts: {} }).get('build-production-app').length, 1, '同目錄(./ 與尾斜線不算差)= 同一條')
  assert.equal(mapPlanCommandsToCiSteps({ commands: [{ ...rootBuild, cwd: './apps/template/' }], steps: templateOnly, packageScripts: {} }).get('build-production-app').length, 1)
  // 真 ci.yml:計畫的 build-production-app(根目錄)不得對到 apps/template 的那一步
  const planState = loadDeterministicDeepAuditPlan({ repoRoot: ROOT })
  const context = loadCiAttestationContext(ROOT)
  const real = mapPlanCommandsToCiSteps({ commands: planState.plan.commands, steps: context.steps, packageScripts: context.packageScripts })
  const byId = new Map(planState.plan.commands.map((command) => [command.id, command]))
  for (const [id, hits] of real) {
    const stepDirectories = hits.map((hit) => context.steps.find((step) => step.job === hit.job && step.step === hit.step)?.workingDirectory || '.')
    assert.ok(stepDirectories.every((directory) => directory.replace(/^\.\/+|\/+$/g, '') === String(byId.get(id).cwd || '.').replace(/^\.\/+|\/+$/g, '')), `${id} 對到別的目錄的 step:${stepDirectories.join(', ')}`)
  }
})

test('--from-ci 的預設讀法走 curl 共用讀取(不是 gh):路徑帶 repos/<repo>/;讀不到 / 不是 JSON → 丟錯(不寫收據)', async () => {
  const sent = []
  const get = defaultGitHubGet('acme/ds', { batch: (paths) => { sent.push(...paths); return [{ ok: true, code: 200, text: '{"workflow_runs":[]}' }] } })
  assert.deepEqual(await get('actions/workflows/ci.yml/runs?head_sha=x'), { workflow_runs: [] })
  assert.deepEqual(sent, ['repos/acme/ds/actions/workflows/ci.yml/runs?head_sha=x'])
  await assert.rejects(defaultGitHubGet('acme/ds', { batch: () => [{ ok: false, code: 0, text: '' }] })('actions/runs/1/jobs'), /GitHub read failed.*HTTP 0/)
  await assert.rejects(defaultGitHubGet('acme/ds', { batch: () => [{ ok: true, code: 200, text: '<html>' }] })('actions/runs/1/jobs'), /not JSON/)
  // 預設傳輸就是 release:status 在用的那一支(不另寫一份、不呼叫 gh)
  const runner = readFileSync(resolve(ROOT, 'scripts/tools/run-deterministic-deep-audit.mjs'), 'utf8')
  const body = runner.slice(runner.indexOf('export function defaultGitHubGet'), runner.indexOf('function worktreeIsClean'))
  assert.match(body, /import\('\.\/release-orchestrator\.mjs'\)\)\.curlGitHubParallel/)
  assert.doesNotMatch(body, /spawnSync\('gh'/)
  // 讀不到時 runner 不寫收據:ghGet 丟錯 → attestFromCi 拒絕(下一個 test 的 harness 不給 writeBatch,收據只會出現在 testPublications)
})

test('接受規則兩面:同一個 commit、執行 success、每個跑它的 job(matrix 每格)與那一步都 success → 接受;任一不成立 → 擋並指名', () => {
  const ok = judge({ commandIds: ['deadlinks', 'sweep'] })
  assert.equal(ok.ok, true, JSON.stringify(ok.reasons))
  assert.deepEqual(ok.steps.map((item) => `${item.commandId}@${item.jobName}`), ['deadlinks@Verify static(tsc + tests + build)', 'sweep@Verify browser(shards) (0)', 'sweep@Verify browser(shards) (1)'])
  const reject = (overrides, pattern, label) => {
    const verdict = judge({ commandIds: ['deadlinks', 'sweep'] }, overrides)
    assert.equal(verdict.ok, false, label)
    assert.ok(verdict.reasons.some((reason) => pattern.test(reason)), `${label}:${verdict.reasons.join(' / ')}`)
  }
  reject({ head: 'c'.repeat(40) }, /head_sha .* 不是稽核的 HEAD/, '別的 commit 的 CI 不算')
  reject({ tree: 'd'.repeat(40) }, /tree .* 不是稽核的 tree/, 'tree 對不上不算')
  reject({ run: run({ conclusion: 'failure' }) }, /不是 completed\/success/, 'CI 紅不算')
  reject({ run: run({ status: 'in_progress', conclusion: null }) }, /不是 completed\/success/, '還沒跑完不算')
  reject({ run: run({ path: '.github/workflows/nightly.yml' }) }, /不是 ci\.yml/, '別的 workflow 不算')
  reject({ jobsComplete: false }, /讀不完整/, 'job 清單不完整 = 量不到')
  reject({ jobs: [staticJob({ conclusion: 'skipped' }), job('Verify browser(shards) (0)', { stepName: 'Sweep' }), job('Verify browser(shards) (1)', { stepName: 'Sweep' })] }, /結論 skipped/, '路徑篩選跳過的 job = 沒驗')
  reject({ jobs: [staticJob({ stepConclusion: 'skipped' }), job('Verify browser(shards) (0)', { stepName: 'Sweep' }), job('Verify browser(shards) (1)', { stepName: 'Sweep' })] }, /step「Static gates」結論 skipped/, '跳過的 step = 沒驗')
  reject({ jobs: [staticJob(), job('Verify browser(shards) (0)', { stepName: 'Sweep' }), job('Verify browser(shards) (1)', { stepName: 'Sweep', conclusion: 'failure' })] }, /shards\) \(1\)」結論 failure/, 'matrix 一格紅 = 不算')
  reject({ jobs: [staticJob()] }, /沒有「Verify browser\(shards\)」/, '讀回少了跑它的 job')
  const local = judge({ commandIds: ['local-only'] })
  assert.equal(local.ok, false)
  assert.match(local.reasons.join(), /ci\.yml 沒有這條指令/)
})

test('讀回:篩選沒生效(回來的不是這個 commit)→ 錯;沒有執行 → 錯;job 分頁讀完、total_count 對上才算完整', async () => {
  const wrong = await readCiRunForHead({ ghGet: async () => ({ workflow_runs: [run({ head_sha: 'c'.repeat(40) })] }), workflowFile: 'ci.yml', head: HEAD })
  assert.match(wrong.error, /篩選沒生效/)
  const none = await readCiRunForHead({ ghGet: async () => ({ workflow_runs: [] }), workflowFile: 'ci.yml', head: HEAD })
  assert.match(none.error, /沒有 ci\.yml 的執行/)
  const pages = { 1: Array.from({ length: 100 }, (_, index) => ({ id: index + 1, name: `j${index}` })), 2: [{ id: 101, name: 'j100' }] }
  const read = await readCiRunForHead({
    ghGet: async (path) => path.startsWith('actions/workflows/')
      ? { workflow_runs: [run({ id: 6, created_at: '2026-12-01T00:00:00Z' }), run({ id: 7, created_at: '2026-12-02T00:00:00Z' })] }
      : { total_count: 101, jobs: pages[Number(/[?&]page=(\d+)/.exec(path)[1])] ?? [] },
    workflowFile: 'ci.yml', head: HEAD,
  })
  assert.equal(read.run.id, 7, '同一個 commit 有多次執行 → 取最新的')
  assert.equal(read.jobs.length, 101)
  assert.equal(read.jobsComplete, true)
})

test('runner --from-ci:同 commit 的 CI 綠 → 寫 CI_ATTESTED 收據、0 條指令在本機跑;髒工作樹 / 不在 CI 的維度 / 別的 commit → 丟錯、不寫', async () => {
  const planState = loadDeterministicDeepAuditPlan({ repoRoot: ROOT })
  const context = loadCiAttestationContext(ROOT)
  const realMapping = mapPlanCommandsToCiSteps({ commands: planState.plan.commands, steps: context.steps, packageScripts: context.packageScripts })
  const dimension = planState.dimensionByNumber.get(2)
  const places = realMapping.get('spec-deadlinks')
  assert.ok(places.length >= 1, 'dim 2 的指令在真 ci.yml 裡')
  const jobs = places.map((place, index) => ({ id: 100 + index, name: place.jobName, conclusion: 'success', steps: [{ name: place.step, conclusion: 'success' }] }))
  const activeRun = { manifest: { head: HEAD, tree: TREE } }
  const ghGet = (headSha, tip = BASE) => async (path) => path.startsWith('actions/workflows/')
    ? { workflow_runs: [run({ head_sha: headSha, id: 9 })] }
    : path === 'git/ref/heads/main'
      ? { ref: 'refs/heads/main', object: { sha: tip, type: 'commit' } }
      : { total_count: jobs.length, jobs }
  const attest = (dims, dependencies = {}) => deterministicRunnerTestHarness.attestFromCi({
    repoRoot: ROOT, planState, dimensions: dims.map((dim) => planState.dimensionByNumber.get(dim)), now: new Date('2026-12-06T00:00:00Z'),
    dependencies: {
      loadActiveRun: async () => activeRun,
      expandCoverage: () => ({ inventoryPaths: ['scripts/gates/static/audit-spec-deadlinks.mjs'] }),
      buildEnvelope: (value) => value,
      worktreeIsClean: () => true,
      ghGet: ghGet(HEAD),
      measureBaseAncestry: (_root, _run, _head, tips) => ({ [tips.main]: tips.main === BASE }),
      ...dependencies,
    },
  })
  const result = await attest([2])
  assert.equal(result.mode, 'from-ci')
  assert.equal(result.commandsExecuted, 0)
  const { envelope } = result.testPublications[0].items[0]
  assert.equal(envelope.payload.status, 'CI_ATTESTED')
  assert.equal(envelope.payload.ci.head, HEAD)
  assert.equal(envelope.payload.ci.runId, 9)
  assert.deepEqual(envelope.payload.ci.treeBinding, { kind: 'pull-request-base-ancestor', base: BASE }, '收據記下 CI 驗的那棵樹怎麼綁到稽核的樹')
  await assert.rejects(attest([2], { measureBaseAncestry: () => ({ [BASE]: false }) }), /不是 head 的祖先/, '分支落後 main:CI 驗的是合併後的另一棵樹 → 擋')
  // 必修 1(2026-12-07):寫入端量的是讀取當下 main 的 tip,不是 PR 物件的 base.sha —— tip 換成不是祖先的 commit → 擋;tip 讀不到 → 擋
  await assert.rejects(attest([2], { ghGet: ghGet(HEAD, 'd'.repeat(40)) }), /不是 head 的祖先/, 'main 已前進到不是 head 祖先的 commit → 擋(PR 物件 base 仍是祖先也不收)')
  await assert.rejects(attest([2], { ghGet: async (path) => path === 'git/ref/heads/main' ? (() => { throw new Error('HTTP 404') })() : ghGet(HEAD)(path) }), /tip 讀不到/, 'tip 讀不到 → 擋')
  assert.deepEqual(envelope.payload.ci.steps.map((item) => item.commandId), places.map(() => 'spec-deadlinks'))
  assert.deepEqual(envelope.command.argv, ['node', 'scripts/tools/run-deterministic-deep-audit.mjs', '--from-ci', '--dims=2'])
  assert.equal(dimension.commandIds[0], 'spec-deadlinks')
  await assert.rejects(attest([2], { worktreeIsClean: () => false }), /clean worktree/, '髒工作樹:CI 驗的不是稽核的內容')
  const local = [...planState.dimensionByNumber.values()].find((item) => !ciAttestableDimension(item, realMapping).attestable)
  await assert.rejects(attest([local.dim]), new RegExp(`not run by PR CI.*${local.dim}`), '不在 CI 的維度 → 要 --execute')
  await assert.rejects(attest([2], { ghGet: ghGet('c'.repeat(40)) }), /篩選沒生效|head_sha/, '別的 commit 的 CI → 擋')
  // 讀不到 CI(預設 curl 傳輸回 HTTP 0)→ 丟錯,不產出收據
  await assert.rejects(attest([2], { ghGet: defaultGitHubGet('acme/ds', { batch: () => [{ ok: false, code: 0, text: '' }] }) }), /GitHub read failed/, '讀不到 = 不寫收據')
  assert.throws(() => parseDeterministicRunnerArgs(['--from-ci']), /explicit --dims/)
  assert.throws(() => parseDeterministicRunnerArgs(['--from-ci', '--dims=2', '--execute']), /cannot be combined/)
})

test('verify:CI_ATTESTED 收據綁 commit、step 必須真的跑那條指令;收據形狀過 schema(oneOf 恰好一支)', () => {
  const planState = loadDeterministicDeepAuditPlan({ repoRoot: ROOT })
  const context = loadCiAttestationContext(ROOT)
  const realMapping = mapPlanCommandsToCiSteps({ commands: planState.plan.commands, steps: context.steps, packageScripts: context.packageScripts })
  const snapshot = captureDeepAuditSnapshot(ROOT)
  const active = { manifest: { head: snapshot.head, tree: snapshot.tree, inventory: snapshot.inventory } }
  const dimension = planState.dimensionByNumber.get(2)
  const places = realMapping.get('spec-deadlinks')
  const receipt = (ciOverrides = {}, argv = canonicalDeterministicCiRunnerArgv({ dims: [2] })) => ({
    command: { argv, exitCode: 0 },
    coverage: expandDeterministicCoverage(planState, active.manifest, 2),
    payload: {
      dim: 2, name: dimension.name, planDigest: planState.planDigest, capabilities: ['local'], commandIds: dimension.commandIds,
      status: 'CI_ATTESTED',
      ci: {
        repository: context.repository, workflow: context.workflowFile, runId: 9, runAttempt: 1, event: 'pull_request',
        head: snapshot.head, tree: snapshot.tree, treeBinding: { kind: 'pull-request-base-ancestor', base: BASE }, conclusion: 'success', url: null,
        steps: places.map((place, index) => ({ commandId: 'spec-deadlinks', job: place.job, jobName: place.jobName, jobId: 100 + index, step: place.step, conclusion: 'success' })),
        ...ciOverrides,
      },
      observedAt: '2026-12-06T00:00:00.000Z',
      summary: 'Spec deadlinks: attested by PR CI',
    },
  })
  // 驗收時 pull_request 的祖先關係在本機重量(不信收據自述):注入量測,兩面
  const contextAncestor = { ...context, measureBaseAncestry: () => ({ [BASE]: true }) }
  const contextBehind = { ...context, measureBaseAncestry: () => ({ [BASE]: false }) }
  const contextUnknown = { ...context, measureBaseAncestry: () => ({ [BASE]: null }) }
  assert.deepEqual(validateDeterministicReceipt(receipt(), 2, active, planState, contextAncestor), { status: 'CI_ATTESTED', reasonCode: null })
  assert.throws(() => validateDeterministicReceipt(receipt(), 2, active, planState, contextBehind), /not an ancestor/, 'base 不是 head 的祖先 → 擋')
  assert.throws(() => validateDeterministicReceipt(receipt(), 2, active, planState, contextUnknown), /unmeasurable/, '量不到 → 擋')
  assert.throws(() => validateDeterministicReceipt(receipt({ event: 'push' }), 2, active, planState, contextAncestor), /head-checkout/, 'push 收據必須是 head-checkout 綁定')
  assert.throws(() => validateDeterministicReceipt(receipt({ treeBinding: { kind: 'head-checkout' } }), 2, active, planState, contextAncestor), /base-ancestor/, 'pull_request 收據不得宣稱 head-checkout')
  assert.deepEqual(validateDeterministicReceipt(receipt({ event: 'push', treeBinding: { kind: 'head-checkout' } }), 2, active, planState, context), { status: 'CI_ATTESTED', reasonCode: null })
  assert.throws(() => validateDeterministicReceipt(receipt({ event: 'schedule', treeBinding: { kind: 'head-checkout' } }), 2, active, planState, context), /does not check out the audited head/)
  assert.throws(() => validateDeterministicReceipt(receipt({ head: 'c'.repeat(40) }), 2, active, planState, context), /different commit/)
  assert.throws(() => validateDeterministicReceipt(receipt({ steps: [{ commandId: 'spec-deadlinks', job: 'verify-static', jobName: 'x', jobId: 1, step: '不存在的那一步', conclusion: 'success' }] }), 2, active, planState, contextAncestor), /does not run it/)
  assert.throws(() => validateDeterministicReceipt(receipt({ workflow: 'nightly.yml' }), 2, active, planState, contextAncestor), /different workflow/)
  assert.throws(() => validateDeterministicReceipt(receipt({}, ['node', 'scripts/tools/run-deterministic-deep-audit.mjs', '--execute', '--dims=2']), 2, active, planState, contextAncestor), /runner argv/)
  assert.throws(() => validateDeterministicReceipt(receipt(), 2, active, planState, null), /needs the repository CI context/)

  const ajv = new Ajv2020({ allErrors: true, strict: false })
  addFormats(ajv)
  // 與 deep-audit-evidence-contract.mjs 的 DEEP_AUDIT_SCHEMA_PATHS 同一組(契約 schema 引用另外兩份)
  for (const extra of ['scripts/schemas/ci-evidence-observation.schema.json', 'scripts/schemas/standard-ci-evidence-observation.schema.json']) {
    ajv.addSchema(JSON.parse(readFileSync(resolve(ROOT, extra), 'utf8')))
  }
  ajv.addSchema(JSON.parse(readFileSync(resolve(ROOT, 'scripts/schemas/deep-audit-evidence-contract.schema.json'), 'utf8')), 'contract')
  const validatePayload = ajv.getSchema('contract#/$defs/deterministicPayload')
  assert.equal(validatePayload(receipt().payload), true, JSON.stringify(validatePayload.errors))
  assert.equal(validatePayload({ ...receipt().payload, ci: { ...receipt().payload.ci, conclusion: 'failure' } }), false, '結論不是 success 的收據形狀就不合格')
  assert.equal(validatePayload({ ...receipt().payload, ci: { ...receipt().payload.ci, head: 'HEAD' } }), false, 'head 必須是 40 碼')
  const { treeBinding: _dropped, ...withoutBinding } = receipt().payload.ci
  assert.equal(validatePayload({ ...receipt().payload, ci: withoutBinding }), false, '沒有 treeBinding 的收據形狀不合格')
  assert.equal(validatePayload({ ...receipt().payload, ci: { ...receipt().payload.ci, treeBinding: { kind: 'pull-request-base-ancestor' } } }), false, 'pull_request 綁定要寫 base')
})

test('接受規則 6:CI 驗的是稽核那棵樹(2026-12-07 規格核對 gates 非必修 8)—— 兩面判定表', () => {
  const ok = (overrides, ancestry, kind) => {
    const verdict = treeBindingOf({ run: run(overrides), head: HEAD, baseAncestry: ancestry, baseTips: TIPS })
    assert.equal(verdict.ok, true, verdict.reason)
    assert.equal(verdict.binding.kind, kind)
  }
  const no = (overrides, ancestry, pattern, label, tips = TIPS) => {
    const verdict = treeBindingOf({ run: run(overrides), head: HEAD, baseAncestry: ancestry, baseTips: tips })
    assert.equal(verdict.ok, false, label)
    assert.match(verdict.reason, pattern, label)
  }
  ok({ event: 'push', pull_requests: [] }, null, 'head-checkout')
  ok({ event: 'workflow_dispatch', pull_requests: [] }, null, 'head-checkout')
  ok({}, { [BASE]: true }, 'pull-request-base-ancestor')
  no({}, { [BASE]: false }, /不是 head 的祖先/, '分支落後 main:CI 驗的是合併結果')
  no({}, { [BASE]: null }, /量不到/, '本機沒有 base:量不到')
  no({}, null, /量不到/, '沒量祖先關係:量不到')
  no({ pull_requests: [] }, { [BASE]: true }, /讀不到 base/, 'PR 已關閉 / 讀不到 base')
  no({ pull_requests: pr('c'.repeat(40)) }, { [BASE]: true }, /讀不到 base/, '別的 head 的 PR 不算')
  no({ event: 'pull_request_target' }, { [BASE]: true }, /只接受/, 'pull_request_target 簽出的是 base')
  no({ event: 'schedule' }, null, /只接受/)
  // 必修 1(2026-12-07,PR #173 的形狀):PR 物件的 base.sha 陳舊且是祖先,main 當下的 tip 不是祖先 → 擋;反過來 tip 是祖先、陳舊 base 不是 → 收
  no({}, { [STALE]: true, [BASE]: false }, /不是 head 的祖先/, 'PR 物件 base 陳舊(是祖先)、main 當下 tip 不是祖先 → 擋')
  ok({}, { [STALE]: false, [BASE]: true }, 'pull-request-base-ancestor')
  no({}, { [BASE]: true }, /tip 讀不到/, 'base 分支 tip 讀不到 → 擋(不拿 PR 物件的 base.sha 代替)', {})
  no({}, { [STALE]: true }, /tip 讀不到/, '只有陳舊 base 量得到 → 擋', null)
  // 判定接上:judge 對 base 不是祖先的執行整維拒絕,並指名原因
  const behind = judge({ commandIds: ['deadlinks'] }, { baseAncestry: { [BASE]: false } })
  assert.equal(behind.ok, false)
  assert.ok(behind.reasons.some((reason) => /不是 head 的祖先/.test(reason)), behind.reasons.join(' / '))
  assert.deepEqual(judge({ commandIds: ['deadlinks'] }).treeBinding, { kind: 'pull-request-base-ancestor', base: BASE })
})

test('接受規則 6 的 tip 讀取(readBaseBranchTips):讀 base 分支當下的 tip;讀回的 ref 對不上 / 不是 sha / 讀不到 → null(量不到);非 pull_request 不讀', async () => {
  const paths = []
  const get = (response) => async (path) => { paths.push(path); if (response instanceof Error) throw response; return response }
  assert.deepEqual(await readBaseBranchTips({ ghGet: get({ ref: 'refs/heads/main', object: { sha: BASE } }), run: run(), head: HEAD }), { main: BASE })
  assert.deepEqual(paths, ['git/ref/heads/main'], '讀的是 base 分支的 ref,不是 PR 物件')
  assert.deepEqual(await readBaseBranchTips({ ghGet: get({ ref: 'refs/heads/main-old', object: { sha: BASE } }), run: run(), head: HEAD }), { main: null }, '讀回別的 ref → 量不到')
  assert.deepEqual(await readBaseBranchTips({ ghGet: get({ ref: 'refs/heads/main', object: { sha: 'zz' } }), run: run(), head: HEAD }), { main: null }, '不是 sha → 量不到')
  assert.deepEqual(await readBaseBranchTips({ ghGet: get(new Error('HTTP 404')), run: run(), head: HEAD }), { main: null }, '讀不到 → 量不到')
  assert.deepEqual(await readBaseBranchTips({ ghGet: get({}), run: run({ event: 'push' }), head: HEAD }), {}, 'push 不讀')
  assert.deepEqual(await readBaseBranchTips({ ghGet: get({}), run: run({ pull_requests: pr('c'.repeat(40)) }), head: HEAD }), {}, '別的 head 的 PR 不讀')
})

test('對應的等價寫法:`\\` 續行接成一行、`npm run x -- 參數` 展開;簽出別棵樹的 job 不算', () => {
  const scripts = { 'a11y:check': 'node scripts/gates/browser/audit-a11y.mjs' }
  const cont = [{ job: 'j', jobName: 'J', matrix: null, step: 'S', checkout: 'default', commands: ['node scripts/cf.mjs \\\n--a=1 \\\n--b'] }]
  assert.equal(mapPlanCommandsToCiSteps({ commands: [{ id: 'cf', argv: ['node', 'scripts/cf.mjs', '--a=1', '--b'] }], steps: cont, packageScripts: {} }).get('cf').length, 1, '續行 = 同一行')
  assert.equal(mapPlanCommandsToCiSteps({ commands: [{ id: 'cf', argv: ['node', 'scripts/cf.mjs', '--a=1'] }], steps: cont, packageScripts: {} }).get('cf').length, 0, '少一個參數 ≠ 同一行')
  const args = [{ job: 'j', jobName: 'J', matrix: null, step: 'S', checkout: 'default', commands: ['npm run a11y:check -- --gate'] }]
  assert.equal(mapPlanCommandsToCiSteps({ commands: [{ id: 'a', argv: ['node', 'scripts/gates/browser/audit-a11y.mjs', '--gate'] }], steps: args, packageScripts: scripts }).get('a').length, 1, '別名 + 參數展開後逐字相同')
  assert.equal(mapPlanCommandsToCiSteps({ commands: [{ id: 'a', argv: ['node', 'scripts/gates/browser/audit-a11y.mjs'] }], steps: args, packageScripts: scripts }).get('a').length, 0, '多帶參數 ≠ 同一條')
  const other = [{ ...args[0], checkout: 'other' }]
  assert.equal(mapPlanCommandsToCiSteps({ commands: [{ id: 'a', argv: ['node', 'scripts/gates/browser/audit-a11y.mjs', '--gate'] }], steps: other, packageScripts: scripts }).get('a').length, 0, '簽出別的 ref / repo / 子目錄的 job 驗的是別棵樹')
  assert.equal(jobCheckoutKind({ steps: [{ uses: 'actions/checkout@x', with: { 'fetch-depth': 0 } }] }), 'default')
  assert.equal(jobCheckoutKind({ steps: [{ uses: 'actions/checkout@x', with: { ref: '${{ github.event.pull_request.base.sha }}', path: 'trusted' } }] }), 'other')
  assert.equal(jobCheckoutKind({ steps: [{ run: 'echo no checkout' }] }), 'other', '沒簽出 repo 的 job 什麼樹都沒驗')
})

test('matrix:只在某一格跑的 step 只驗那一格;分片要整組 0/n…n-1/n、每格都 success、腳本在分片表(兩面)', () => {
  const partSteps = [{ job: 'tree', jobName: 'Tree', matrix: { part: ['a', 'b'] }, if: "matrix.part == 'b'", step: 'CF', checkout: 'default', commands: ['node scripts/cf.mjs'] }]
  const partMap = mapPlanCommandsToCiSteps({ commands: [{ id: 'cf', argv: ['node', 'scripts/cf.mjs'] }], steps: partSteps, packageScripts: {} })
  const partJobs = (bStep = 'success', bJob = 'success') => [
    { id: 1, name: 'Tree (a)', conclusion: 'success', steps: [{ name: 'CF', conclusion: 'skipped' }] },
    { id: 2, name: 'Tree (b)', conclusion: bJob, steps: [{ name: 'CF', conclusion: bStep }] },
  ]
  const partJudge = (jobs) => judgeCiAttestation({ dimension: { commandIds: ['cf'] }, mapping: partMap, run: run(), jobs, jobsComplete: true, head: HEAD, tree: TREE, workflowFile: 'ci.yml', repository: 'acme/ds', baseAncestry: { [BASE]: true }, baseTips: TIPS })
  const okPart = partJudge(partJobs())
  assert.equal(okPart.ok, true, okPart.reasons?.join(' / '))
  assert.deepEqual(okPart.steps.map((item) => item.jobName), ['Tree (b)'], '第 a 格本來就不跑這一步,不算也不擋')
  assert.equal(partJudge(partJobs('skipped')).ok, false, '該跑的那一格 skipped = 沒驗')
  assert.equal(partJudge(partJobs('success', 'failure')).ok, false, '該跑的那一格紅 = 不算')
  assert.match(partJudge([partJobs()[0]]).reasons.join(), /沒有 matrix\.part == 'b' 那一格/, '讀回少了該跑的那一格')

  const shardStep = (values, line = 'npm run a11y:check -- --gate --shard="$SHARD"', env = { SHARD: '${{ matrix.shard }}' }) => [{ job: 'a11y', jobName: 'A11y', matrix: { shard: values }, step: 'Gate', checkout: 'default', env, commands: [line] }]
  const scripts = { 'a11y:check': 'node scripts/gates/browser/audit-a11y.mjs' }
  const plan = [{ id: 'a11y-all-stories', argv: ['node', 'scripts/gates/browser/audit-a11y.mjs', '--gate'] }]
  const shardMap = (steps) => mapPlanCommandsToCiSteps({ commands: plan, steps, packageScripts: scripts }).get('a11y-all-stories')
  assert.deepEqual(shardMap(shardStep(['0/2', '1/2']))[0].shards, { key: 'shard', values: ['0/2', '1/2'] }, '整組分片 = 全掃')
  assert.equal(shardMap(shardStep(['0/2'])).length, 0, '只有 0/2 = 沒切完,不等於全掃')
  assert.equal(shardMap(shardStep(['0/3', '1/3', '1/3'])).length, 0, '重複 / 缺格的切法不算')
  assert.equal(shardMap(shardStep(['0/2', '1/2'], 'node scripts/other-sweep.mjs --gate --shard="$SHARD"')).length, 0, '不在分片表的腳本不得類推')
  assert.equal(shardMap(shardStep(['0/2', '1/2'], undefined, { SHARD: '0/2' })).length, 0, 'VAR 沒綁 matrix = 固定一片')
  const mapping2 = new Map([['a11y-all-stories', shardMap(shardStep(['0/2', '1/2']))]])
  const shardJobs = (second = 'success') => [
    { id: 5, name: 'A11y (0/2)', conclusion: 'success', steps: [{ name: 'Gate', conclusion: 'success' }] },
    { id: 6, name: 'A11y (1/2)', conclusion: second, steps: [{ name: 'Gate', conclusion: second }] },
  ]
  const shardJudge = (jobs) => judgeCiAttestation({ dimension: { commandIds: ['a11y-all-stories'] }, mapping: mapping2, run: run(), jobs, jobsComplete: true, head: HEAD, tree: TREE, workflowFile: 'ci.yml', repository: 'acme/ds', baseAncestry: { [BASE]: true }, baseTips: TIPS })
  assert.equal(shardJudge(shardJobs()).ok, true)
  assert.equal(shardJudge(shardJobs('failure')).ok, false, '一片紅 = 不算')
  assert.match(shardJudge([shardJobs()[0]]).reasons.join(), /分片 1\/2 沒有成功讀回/, '少一片 = 沒掃完')
  // 分片表每一列的出處真的在那個檔裡(審查讀它;這裡只擋「出處檔或函式不存在」)
  for (const [script, source] of Object.entries(SHARD_PARTITIONS)) {
    const [file, symbol] = source.split('#')
    assert.match(readFileSync(resolve(ROOT, file), 'utf8'), new RegExp(`export function ${symbol}\\b`), `${script} 的分片出處 ${source} 不存在`)
    assert.match(readFileSync(resolve(ROOT, script.replace(/^node /, '')), 'utf8'), new RegExp(symbol), `${script} 沒有用 ${symbol} 切片`)
  }
})

test('真 ci.yml:準備步驟(build:lib / build-storybook)、續行(composition-fidelity)、分片(a11y)、單格都對得到;根目錄 build 不被樣板冒充', () => {
  const planState = loadDeterministicDeepAuditPlan({ repoRoot: ROOT })
  const context = loadCiAttestationContext(ROOT)
  const real = mapPlanCommandsToCiSteps({ commands: planState.plan.commands, steps: context.steps, packageScripts: context.packageScripts })
  for (const id of ['build-library', 'build-storybook', 'composition-fidelity', 'a11y-all-stories']) assert.ok(real.get(id).length >= 1, `${id} 在 PR CI 跑卻對不到`)
  assert.ok(real.get('a11y-all-stories').every((place) => place.shards?.values.length >= 2), 'a11y 是分片跑的,每個位置都要帶整組分片')
  // 哪一條在哪一格會隨併格改變(2027-01-01 composition-fidelity 從第 b 格變成整個 job 一格),所以比的是「讀出來的格 = ci.yml 那一步自己寫的 if」,不寫死哪一條
  const places = [...real.values()].flat()
  const written = (place) => /^matrix\.part == '(\w+)'$/.exec(context.steps.find((step) => step.job === place.job && step.step === place.step)?.if ?? '')?.[1]
  assert.deepEqual(places.map((place) => place.onlyCell?.value), places.map(written), '只在某一格跑的 step,讀出來的格要等於它自己寫的 if')
  assert.ok(places.some((place) => place.onlyCell) && places.some((place) => !place.onlyCell), '兩種都要有,不然上一行比不出東西')
  assert.ok(context.steps.every((step) => ['default', 'other'].includes(step.checkout)))
  assert.ok(!real.get('spec-deadlinks').some((place) => place.job === 'verify-authority-candidate'), '簽出 base / 候選的 job 不得替指令作證')
})

test('接受規則 4c:CI 只列配對測試時,測試用 runGateBaseline 跑的那條指令也算(兩面)', () => {
  const read = (source) => () => source
  const line = 'node scripts/tests/gates/static/test-x.mjs'
  const good = "const GATE_ARGS = ['scripts/gates/static/x.mjs', '--check']\nrunGateBaseline(GATE_ARGS.slice())\n"
  assert.deepEqual(withPairedBaselines([line], read(good)), [line, 'node scripts/gates/static/x.mjs --check'])
  assert.deepEqual(withPairedBaselines([line], read(good.replace('runGateBaseline(', '// runGateBaseline('))), [line], '呼叫被註解掉 = 沒跑')
  assert.deepEqual(withPairedBaselines([line], read(good.replace(", '--check'", ', ...rest'))), [line], '參數讀不出來 = 不算')
  assert.deepEqual(withPairedBaselines([line], read('')), [line], '測試檔讀不到 = 不算')
  assert.deepEqual(withPairedBaselines(['node scripts/gates/static/y.mjs'], read(good)), ['node scripts/gates/static/y.mjs'], '不是配對測試的行不展開')
})

test('接受規則 7:CI 讀回只有結束碼 —— 計畫完成條件看輸出的指令,沒有「結束碼 0 ⇒ 成立」的出處就不得由 CI 作證(兩面)', () => {
  const step = [{ job: 'j', jobName: 'J', matrix: null, step: 'S', checkout: 'default', commands: ['node scripts/x.mjs --check'] }]
  const command = (id, completion) => ({ id, argv: ['node', 'scripts/x.mjs', '--check'], completion })
  const crashOnly = { acceptedExitCodes: [0], minimumOutputMatches: [], rejectOutputPatterns: ['Cannot find module', 'SyntaxError', 'ReferenceError'] }
  const needsOutput = { acceptedExitCodes: [0], minimumOutputMatches: [{ pattern: 'PASS', minimum: 1 }], rejectOutputPatterns: ['Cannot find module'] }
  const rejectsSkipped = { acceptedExitCodes: [0], minimumOutputMatches: [], rejectOutputPatterns: ['; [1-9][0-9]* skipped'] }
  const map = (cmd) => mapPlanCommandsToCiSteps({ commands: [cmd], steps: step, packageScripts: {} }).get(cmd.id).length
  assert.equal(map(command('x', crashOnly)), 1, '只有當機類條件:結束碼 0 = 完成')
  assert.equal(map(command('x', needsOutput)), 0, '還要輸出裡有 PASS:結束碼 0 不等於完成')
  assert.equal(map(command('x', rejectsSkipped)), 0, '拒絕 skipped(遷移欠債):CI 的棘輪結束碼 0 仍可能有 skipped')
  assert.equal(map(command('repository-hygiene', needsOutput)), 1, '出處表寫了「結束碼 0 ⇒ 印 PASS」的才算')
  assert.equal(exitCodeImpliesCompletion(command('x', { ...crashOnly, acceptedExitCodes: [0, 1] })), false, '計畫接受非零結束碼 = CI 的 success 對不上')
  // 真計畫:compile-stories 的完成條件拒絕 skipped;0.1.0-beta.161 meta 凍結名單清空、計畫指令帶 --migration-debt-ratchet(與 PR CI 逐字相同)
  // 後,棘輪結束碼 0 ⇒ 0 略過且 ≥ 1 支一致,出處表有它 → 可以(紅面見下一題「compile-stories 棘輪」);consumer-setup-governance 的「ℹ pass ≥ 1」
  // 由測試檔的 0 題守門給了出處(2026-12-07 規格核對必修 3)→ 可以
  const planState = loadDeterministicDeepAuditPlan({ repoRoot: ROOT })
  assert.equal(exitCodeImpliesCompletion(planState.commandById.get('compile-stories')), true)
  assert.ok(planState.commandById.get('compile-stories').argv.includes('--migration-debt-ratchet'), 'compile-stories 的計畫指令不帶棘輪 = 結束碼 0 不蘊含 0 略過')
  assert.equal(exitCodeImpliesCompletion(planState.commandById.get('consumer-setup-governance')), true)
  // 守門真的會擋(不只引句在):把題目全濾掉 → 結束碼非零並指名;這就是「結束碼 0 ⇒ ℹ pass ≥ 1」的紅面
  // 子行程不帶 NODE_TEST_CONTEXT(否則它把結果回報給外層 runner、自己結束碼 0);兩種跑法(node --test / 直接 node)守門都設 exitCode
  const { NODE_TEST_CONTEXT: _context, ...childEnv } = process.env
  const vacuous = spawnSync(process.execPath, ['--test-name-pattern=^no-such-test-trig2b$', '--', 'scripts/tests/test-setup-governance.mjs'], { cwd: ROOT, encoding: 'utf8', env: childEnv })
  assert.notEqual(vacuous.status, 0, 'test-setup-governance 0 題跑完卻結束碼 0')
  assert.match(vacuous.stdout + vacuous.stderr, /0 題跑完/, '0 題守門沒有指名原因')
  const packageScripts = JSON.parse(readFileSync(resolve(ROOT, 'package.json'), 'utf8')).scripts
  // 出處表每一列:那條指令真的在計畫裡、真的有輸出條件(沒有就不該列)、引的那幾句還在檔裡
  for (const [id, evidence] of Object.entries(EXIT_IMPLIES_COMPLETION)) {
    const planned = planState.commandById.get(id)
    assert.ok(planned, `出處表的 ${id} 不在計畫裡`)
    const argvText = planned.argv.join(' ')
    const alias = /^npm run (?:--silent )?(\S+)$/.exec(argvText)
    const ranText = alias ? `${argvText} ${packageScripts[alias[1]] ?? ''}` : argvText
    assert.ok(ranText.includes(evidence.file) || ranText.includes(evidence.file.replace(/^scripts\//, '')), `${id} 的出處檔 ${evidence.file} 不是那條指令跑的腳本`)
    const text = readFileSync(resolve(ROOT, evidence.file), 'utf8')
    for (const quote of evidence.quotes) assert.ok(text.includes(quote), `${id}:${evidence.file} 裡沒有「${quote}」—— 出處對不上就是沒有出處`)
  }
})

test('compile-stories 棘輪:計畫指令(= PR CI 那一行)結束碼 0 ⇒ 計畫完成條件成立;有任何略過 ⇒ 結束碼非零(兩面,假元件樹實跑)', () => {
  // 出處表的引句只證明那幾句還在;這題實跑同一支腳本,證明蘊含本身(0.1.0-beta.161 meta)。compile-stories 以 cwd 相對路徑讀元件,
  // 所以在暫存目錄造一棵只有假元件的樹:Alpha 已遷移(componentMeta + frontmatter)、Beta 沒有 componentMeta(遷移欠債)。
  const plan = loadDeterministicDeepAuditPlan({ repoRoot: ROOT }).commandById.get('compile-stories')
  const root = mkdtempSync(resolve(tmpdir(), 'compile-stories-ratchet-'))
  const component = (name, withMeta) => {
    const folder = resolve(root, 'packages/design-system/src/components', name)
    const kebab = name.toLowerCase()
    mkdirSync(folder, { recursive: true })
    writeFileSync(resolve(folder, `${kebab}.spec.md`), `---\ncomponent: ${name}\nfamily: self-contained\nvariants: {}\nsizes: {}\n---\n\n# ${name}\n`)
    // sizes 照 Tag 的寫法帶裡層的 `as const`:component-meta.mjs 漏拿掉它,這支就變成「讀不懂 = 略過」,下面 clean 那一趟會紅(2026-12-24)
    writeFileSync(resolve(folder, `${kebab}.tsx`), withMeta
      ? `export const ${kebab}Meta = {\n  component: '${name}',\n  family: 'self-contained',\n  variants: {},\n  sizes: (() => ({} as const))(),\n  states: ['default'],\n  tokens: { bg: [] },\n} as const\n`
      : `export function ${name}() { return null }\n`)
  }
  // 根出口與視覺場景(BL-757:公開元件至少一個場景):names = 根出口的公開元件,scenarioIds = 場景清單
  const publish = (names, scenarioIds) => {
    mkdirSync(resolve(root, 'packages/design-system/src'), { recursive: true })
    mkdirSync(resolve(root, 'scripts/data'), { recursive: true })
    writeFileSync(resolve(root, 'packages/design-system/src/index.ts'), names.map((name) => `export {\n  ${name},\n} from './components/${name}/index'\n`).join(''))
    writeFileSync(resolve(root, 'scripts/data/visual-assertions.json'), JSON.stringify({ scenarios: scenarioIds.map((id) => ({ id, file: `${id}.png` })) }))
  }
  // 子行程 argv 寫成字面陣列(harness-source-inventory 只收看得出來的 argv);下一行斷言它就是計畫那一條,兩邊不得各寫各的
  const compileStories = resolve(ROOT, 'scripts/gates/static/compile-stories.mjs')
  const settle = (result) => ({ exitCode: result.status, signal: result.signal, error: result.error ?? null, stdout: result.stdout, stderr: result.stderr })
  const runPlanned = () => settle(spawnSync(process.execPath, ['--', compileStories, '--all', '--check', '--migration-debt-ratchet'], { cwd: root, encoding: 'utf8' }))
  const runOne = () => settle(spawnSync(process.execPath, ['--', compileStories, 'Alpha', '--check'], { cwd: root, encoding: 'utf8' }))
  const runWithoutRatchet = () => settle(spawnSync(process.execPath, ['--', compileStories, '--all', '--check'], { cwd: root, encoding: 'utf8' }))
  try {
    assert.deepEqual(plan.argv, ['node', 'scripts/gates/static/compile-stories.mjs', '--all', '--check', '--migration-debt-ratchet'], '計畫指令變了:這題實跑的字面 argv 要跟著改')
    component('Alpha', true)
    publish(['Alpha'], ['design-system-components-alpha-展示--default'])
    const clean = runPlanned()
    assert.equal(clean.exitCode, 0, `全部已遷移卻非零結束:${clean.stderr}`)
    assert.equal(validateDeterministicCommandCompletion(plan, clean), true, '結束碼 0 但計畫完成條件不成立 = 出處表那一列是錯的')
    assert.equal(runOne().exitCode, 0, '單一元件 --check:有場景卻非零結束')
    // 公開元件沒有場景 → 紅並指名;別的元件的範例名裡剛好有這個字不算;編輯時的 hook(--all --check)不判;兩邊讀不到內容 = 儀器失效
    publish(['Alpha'], ['design-system-components-gamma-展示--with-alpha-column'])
    for (const [label, result] of [['計畫那一行', runPlanned()], ['單一元件', runOne()]]) {
      assert.notEqual(result.exitCode, 0, `${label}:公開元件沒有場景卻結束碼 0`)
      assert.match(result.stderr, /Alpha:沒有視覺場景/, `${label}:沒有指名缺場景的元件`)
    }
    assert.equal(runWithoutRatchet().exitCode, 0, '編輯時的 hook 不判場景')
    publish([], ['design-system-components-alpha-展示--default'])
    assert.match(runPlanned().stderr, /INSTRUMENT-FAIL.*0 個公開元件/, '根出口讀出 0 個 = 儀器失效')
    publish(['Alpha'], [])
    assert.match(runPlanned().stderr, /INSTRUMENT-FAIL.*0 個場景/, '場景清單讀出 0 個 = 儀器失效')
    publish(['Alpha'], ['design-system-components-alpha-展示--default'])
    component('Beta', false)
    const debt = runPlanned()
    assert.notEqual(debt.exitCode, 0, '有一支沒遷移、棘輪卻結束碼 0 —— 結束碼 0 不再蘊含 0 略過')
    assert.match(debt.stderr, /Beta:新增未遷移的元件/, '棘輪沒有指名略過的元件')
    // 對照組:不帶棘輪(舊計畫指令)同一棵樹結束碼 0,但計畫判準拒絕 —— 這就是計畫指令必須帶 --migration-debt-ratchet 的原因
    const withoutRatchet = runWithoutRatchet()
    assert.equal(withoutRatchet.exitCode, 0)
    assert.throws(() => validateDeterministicCommandCompletion(plan, withoutRatchet), /matched rejected infrastructure output/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('接受規則 6 的收據形狀:事件與綁定方式的判法只有一支(ciTreeBindingMatchesEvent),契約層與驗收端都叫它(兩面)', () => {
  const sha = 'f'.repeat(40)
  const cases = [
    [{ event: 'push', treeBinding: { kind: 'head-checkout' } }, true],
    [{ event: 'workflow_dispatch', treeBinding: { kind: 'head-checkout' } }, true],
    [{ event: 'pull_request', treeBinding: { kind: 'pull-request-base-ancestor', base: sha } }, true],
    [{ event: 'pull_request', treeBinding: { kind: 'head-checkout' } }, false],
    [{ event: 'push', treeBinding: { kind: 'pull-request-base-ancestor', base: sha } }, false],
    [{ event: 'pull_request', treeBinding: { kind: 'pull-request-base-ancestor' } }, false],
    [{ event: 'pull_request', treeBinding: { kind: 'pull-request-base-ancestor', base: 'abc' } }, false],
    [{ event: 'push', treeBinding: { kind: 'head-checkout', base: sha } }, false],
    [{ event: 'schedule', treeBinding: { kind: 'head-checkout' } }, false],
    [{ event: 'push' }, false],
  ]
  for (const [ci, expected] of cases) assert.equal(ciTreeBindingMatchesEvent(ci), expected, JSON.stringify(ci))
  // 接線:兩層都真的叫它(拿掉任一處呼叫 = 那一層不再看綁定)
  const contract = readFileSync(resolve(ROOT, 'scripts/lib/deep-audit-evidence-contract.mjs'), 'utf8')
  const payloadBody = contract.slice(contract.indexOf('function validatePayload('))
  assert.match(payloadBody, /if \(!ciTreeBindingMatchesEvent\(payload\.ci\)\) fail\(/, '契約層 validatePayload 必須用 ciTreeBindingMatchesEvent 擋')
  const verifier = readFileSync(resolve(ROOT, 'scripts/tools/verify-deep-audit-coverage.mjs'), 'utf8')
  assert.match(verifier, /if \(!ciTreeBindingMatchesEvent\(ci\)\) \{/, '驗收端 validateCiAttestedReceipt 必須用 ciTreeBindingMatchesEvent 擋')
})
