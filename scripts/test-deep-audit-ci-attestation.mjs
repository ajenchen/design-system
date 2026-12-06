#!/usr/bin/env node
// 深度稽核讀同一個 commit 的 PR CI 結果(BL-279 第 4 點)的判定表與兩面對照:scripts/lib/deep-audit-ci-attestation.mjs 的
// 對應 / 接受規則、scripts/run-deterministic-deep-audit.mjs --from-ci 的收據、scripts/verify-deep-audit-coverage.mjs 的驗收、
// scripts/schemas/deep-audit-evidence-contract.schema.json 的收據形狀。每一格都是兩面:該接受的接受、該擋的擋並指名原因 ——
// 「同一個 commit」「跑過那條指令」「那一步真的 success」任一不成立都不得被當成已驗(skipped 的 job 等於沒驗)。
// CI:ci.yml governance-control-plane 的 BL-279 那一步。
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import Ajv2020 from 'ajv/dist/2020.js'
import addFormats from 'ajv-formats'
import {
  ciAttestableDimension, judgeCiAttestation, loadCiAttestationContext, mapPlanCommandsToCiSteps, readCiRunForHead,
} from './lib/deep-audit-ci-attestation.mjs'
import { captureDeepAuditSnapshot } from './lib/deep-audit-evidence-contract.mjs'
import { canonicalDeterministicCiRunnerArgv, expandDeterministicCoverage, loadDeterministicDeepAuditPlan } from './lib/deep-audit-deterministic-plan.mjs'
import { defaultGitHubGet, deterministicRunnerTestHarness, parseDeterministicRunnerArgs } from './run-deterministic-deep-audit.mjs'
import { validateDeterministicReceipt } from './verify-deep-audit-coverage.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const HEAD = 'a'.repeat(40)
const TREE = 'b'.repeat(40)

const steps = [
  { job: 'verify-static', jobName: 'Verify static(tsc + tests + build)', matrix: null, step: 'Static gates', commands: ['node scripts/audit-spec-deadlinks.mjs --check', 'npm run --silent test:x'] },
  { job: 'shards', jobName: 'Verify browser(shards)', matrix: { shard: [0, 1] }, step: 'Sweep', commands: ['node scripts/sweep.mjs'] },
]
const packageScripts = { 'test:x': 'node --test scripts/test-x.mjs' }
const commands = [
  { id: 'deadlinks', argv: ['node', 'scripts/audit-spec-deadlinks.mjs', '--check'] },
  { id: 'x-expanded', argv: ['node', '--test', 'scripts/test-x.mjs'] },
  { id: 'sweep', argv: ['node', 'scripts/sweep.mjs'] },
  { id: 'local-only', argv: ['node', 'scripts/not-in-ci.mjs'] },
]
const mapping = mapPlanCommandsToCiSteps({ commands, steps, packageScripts })
const run = (overrides = {}) => ({ id: 7, head_sha: HEAD, head_commit: { tree_id: TREE }, path: '.github/workflows/ci.yml', status: 'completed', conclusion: 'success', run_attempt: 1, event: 'pull_request', html_url: 'u', ...overrides })
const job = (name, { conclusion = 'success', stepName, stepConclusion = 'success', id = 11 } = {}) => ({ id, name, conclusion, steps: [{ name: stepName, conclusion: stepConclusion }] })
const staticJob = (options = {}) => job('Verify static(tsc + tests + build)', { stepName: 'Static gates', ...options })
const judge = (dimension, overrides = {}) => judgeCiAttestation({
  dimension, mapping, run: run(), jobs: [staticJob(), job('Verify browser(shards) (0)', { stepName: 'Sweep', id: 12 }), job('Verify browser(shards) (1)', { stepName: 'Sweep', id: 13 })],
  jobsComplete: true, head: HEAD, tree: TREE, workflowFile: 'ci.yml', repository: 'acme/ds', ...overrides,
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
  const runner = readFileSync(resolve(ROOT, 'scripts/run-deterministic-deep-audit.mjs'), 'utf8')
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
  const ghGet = (headSha) => async (path) => path.startsWith('actions/workflows/')
    ? { workflow_runs: [run({ head_sha: headSha, id: 9 })] }
    : { total_count: jobs.length, jobs }
  const attest = (dims, dependencies = {}) => deterministicRunnerTestHarness.attestFromCi({
    repoRoot: ROOT, planState, dimensions: dims.map((dim) => planState.dimensionByNumber.get(dim)), now: new Date('2026-12-06T00:00:00Z'),
    dependencies: {
      loadActiveRun: async () => activeRun,
      expandCoverage: () => ({ inventoryPaths: ['scripts/audit-spec-deadlinks.mjs'] }),
      buildEnvelope: (value) => value,
      worktreeIsClean: () => true,
      ghGet: ghGet(HEAD),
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
  assert.deepEqual(envelope.payload.ci.steps.map((item) => item.commandId), places.map(() => 'spec-deadlinks'))
  assert.deepEqual(envelope.command.argv, ['node', 'scripts/run-deterministic-deep-audit.mjs', '--from-ci', '--dims=2'])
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
        head: snapshot.head, tree: snapshot.tree, conclusion: 'success', url: null,
        steps: places.map((place, index) => ({ commandId: 'spec-deadlinks', job: place.job, jobName: place.jobName, jobId: 100 + index, step: place.step, conclusion: 'success' })),
        ...ciOverrides,
      },
      observedAt: '2026-12-06T00:00:00.000Z',
      summary: 'Spec deadlinks: attested by PR CI',
    },
  })
  assert.deepEqual(validateDeterministicReceipt(receipt(), 2, active, planState, context), { status: 'CI_ATTESTED', reasonCode: null })
  assert.throws(() => validateDeterministicReceipt(receipt({ head: 'c'.repeat(40) }), 2, active, planState, context), /different commit/)
  assert.throws(() => validateDeterministicReceipt(receipt({ steps: [{ commandId: 'spec-deadlinks', job: 'verify-static', jobName: 'x', jobId: 1, step: '不存在的那一步', conclusion: 'success' }] }), 2, active, planState, context), /does not run it/)
  assert.throws(() => validateDeterministicReceipt(receipt({ workflow: 'nightly.yml' }), 2, active, planState, context), /different workflow/)
  assert.throws(() => validateDeterministicReceipt(receipt({}, ['node', 'scripts/run-deterministic-deep-audit.mjs', '--execute', '--dims=2']), 2, active, planState, context), /runner argv/)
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
})
