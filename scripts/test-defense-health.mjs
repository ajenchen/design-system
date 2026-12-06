// scripts/lib/defense-health.mjs 的判定表(BL-279 第 5 點「防線健康」)。每一格都是兩面:該紅 / 該列的要指名,該綠的不得出現;
// 讀不到的一律是「量不到」,不得被讀成 0 或綠(M37 第八種形狀)。readDefenseHealth 用假的 githubBatch / git 驗
// 「篩選寫在網址上 ≠ 回來的就是那種東西」與「0 筆 ≠ 沒有」。CI:ci.yml governance-control-plane 的 BL-279 那一步。
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import {
  classifyShouldFire, dueAiSkills, escalateScheduledMonitors, formatDefenseHealthLines, GOVERNANCE_HEALTH_DUE_DAYS, groupFalseReds, isFixCommit,
  lastSkillRun, openItemsMentioning, readDefenseHealth, recordSkillRun, skillRunFile, zeroCatchCandidates,
} from './lib/defense-health.mjs'

const items = [
  { id: 'BL-1', status: 'open', title: '修 governance-harnesses.yml 的預算' },
  { id: 'BL-2', status: 'done', title: 'a11y-and-size.yml 舊的那一次' },
  { id: 'BL-3', status: 'in-progress', title: 'Verify browser(escape-and-focus) 中文字型假紅' },
]
const monitor = (file, streak, extra = {}) => ({ file, name: file, verdict: 'red', kind: 'latest', nonGreenStreak: streak, nonGreenStreakIsLowerBound: false, ...extra })

test('排程升級:連續 2 次沒綠、沒有未結待辦點名 → blocking 指名那支;有未結待辦 → 只列不擋;已完成的待辦不算', () => {
  const out = escalateScheduledMonitors({
    monitors: { a: monitor('a11y-and-size.yml', 5), b: monitor('governance-harnesses.yml', 114), c: monitor('visual-regression.yml', 1) },
    backlogItems: items,
  })
  assert.deepEqual(out.blocking, ['a11y-and-size.yml'])
  assert.deepEqual(out.escalated.map((item) => [item.file, item.trackedBy]), [['a11y-and-size.yml', []], ['governance-harnesses.yml', ['BL-1']]])
})

test('排程升級:量不到的監看列成量不到、不升級也不放行成綠;待辦讀不到 → 不擋(量不到有沒有人處理)', () => {
  const out = escalateScheduledMonitors({
    monitors: { a: monitor('a11y-and-size.yml', 3), q: { file: 'packaging-canary.yml', kind: 'query-failed', detail: 'HTTP 502' } },
    backlogItems: null,
  })
  assert.deepEqual(out.blocking, [])
  assert.equal(out.escalated[0].trackedBy, null)
  assert.deepEqual(out.unmeasured, [{ file: 'packaging-canary.yml', reason: 'HTTP 502' }])
  assert.match(formatDefenseHealthLines({ schedules: out }).join('\n'), /packaging-canary\.yml:量不到/)
})

test('該出手 vs 成功(BL-280 形狀):該出手 ≥ 2、成功 0 → never-succeeded;skipped 不算該出手;讀不到 → unmeasured', () => {
  const run = (conclusion) => ({ status: 'completed', conclusion })
  assert.equal(classifyShouldFire({ file: 'x.yml', runs: [run('failure'), run('failure'), run('skipped')] }).verdict, 'never-succeeded')
  assert.equal(classifyShouldFire({ file: 'x.yml', runs: [run('failure'), run('success')] }).verdict, 'ok')
  assert.equal(classifyShouldFire({ file: 'x.yml', runs: [run('failure')] }).verdict, 'ok') // 只出手 1 次:還不能說「從沒成功過」
  assert.equal(classifyShouldFire({ file: 'x.yml', runs: [run('skipped'), run('skipped')] }).verdict, 'idle')
  assert.equal(classifyShouldFire({ file: 'x.yml', runs: null }).verdict, 'unmeasured')
})

test('假紅歸族:同一個 job 名歸一族;matrix 的 (i/n) 後綴不影響點名;沒人點名 = 未歸族', () => {
  const families = groupFalseReds({
    attempts: [
      { runId: 1, attempt: 1, failedJobs: ['Verify browser(escape-and-focus) (0/2)'] },
      { runId: 2, attempt: 1, failedJobs: ['Verify browser(escape-and-focus) (0/2)', 'Verify static'] },
    ],
    backlogItems: items,
  })
  assert.deepEqual(families.map((family) => [family.job, family.count, family.trackedBy]), [
    ['Verify browser(escape-and-focus) (0/2)', 2, ['BL-3']],
    ['Verify static', 1, []],
  ])
})

test('零捕獲候選:失敗過的 job 不列,沒失敗過的列;只是候選', () => {
  assert.deepEqual(zeroCatchCandidates({ universe: ['A', 'B', 'C'], failedRuns: [{ failedJobs: ['B'] }] }), ['A', 'C'])
})

test('到期的 T5 技能:2 個修正 commit 沒掃 → /scan-similar-bugs 到期;記了掃描 → 不到期;讀不到 → 量不到', () => {
  assert.equal(isFixCommit('fix(release): x'), true)
  assert.equal(isFixCommit('修 Tag 量具'), true)
  assert.equal(isFixCommit('feat: x'), false)
  const scan = (commits) => dueAiSkills({ branchCommits: commits, deepAuditLastAt: new Date(), now: new Date() })[0].state
  assert.equal(scan([{ subject: 'fix: a' }, { subject: '修 b' }]), 'due')
  assert.equal(scan([{ subject: 'fix: a' }, { subject: '修 b' }, { subject: 'chore', body: '跑了 /scan-similar-bugs' }]), 'ok')
  assert.equal(scan([{ subject: 'fix: a' }]), 'ok')
  assert.equal(scan(null), 'unmeasured')
  const audit = (lastAt, now) => dueAiSkills({ branchCommits: [], deepAuditLastAt: lastAt, now })[1].state
  assert.equal(audit(new Date('2026-08-01T00:00:00Z'), new Date('2026-12-06T00:00:00Z')), 'due')
  assert.equal(audit(new Date('2026-11-01T00:00:00Z'), new Date('2026-12-06T00:00:00Z')), 'ok')
  assert.equal(audit(null), 'unmeasured')
})

test('/governance-health 月度觸發(BL-279 #3):紀錄 > 30 天 → 到期;30 天內 → 不到期;沒有紀錄 → 到期;紀錄壞了 → 量不到', () => {
  const now = new Date()
  const daysAgo = (days) => new Date(now.getTime() - days * 86400000)
  const health = (record) => dueAiSkills({ branchCommits: [], deepAuditLastAt: now, governanceHealthLastRun: record, now })
    .find((item) => item.skill === '/governance-health')
  assert.equal(health({ state: 'read', at: daysAgo(GOVERNANCE_HEALTH_DUE_DAYS + 1) }).state, 'due')
  assert.equal(health({ state: 'read', at: daysAgo(1) }).state, 'ok')
  assert.equal(health({ state: 'none' }).state, 'due')
  assert.equal(health({ state: 'unreadable', reason: '壞檔' }).state, 'unmeasured')
  assert.equal(health(undefined).state, 'unmeasured')
})

test('/governance-health 執行紀錄真檔來回:記錄 → 讀到;把紀錄日期改舊 → 到期、改新 → 不到期;壞檔 → 量不到(不是到期也不是剛跑過)', async () => {
  const repo = mkdtempSync(join(tmpdir(), 'defense-health-skill-run-'))
  assert.ok(repo && repo.length > 5, 'mkdtemp 沒拿到目錄')
  try {
    assert.equal(spawnSync('git', ['init', '-q'], { cwd: repo }).status, 0)
    const gitDirectory = spawnSync('git', ['rev-parse', '--absolute-git-dir'], { cwd: repo, encoding: 'utf8' }).stdout.trim()
    assert.equal(lastSkillRun(gitDirectory, 'governance-health').state, 'none')
    const file = await recordSkillRun({ repoRoot: repo, skill: 'governance-health' })
    assert.equal(file, skillRunFile(gitDirectory, 'governance-health'))
    const now = new Date()
    const state = () => dueAiSkills({ branchCommits: [], deepAuditLastAt: now, governanceHealthLastRun: lastSkillRun(gitDirectory, 'governance-health'), now })
      .find((item) => item.skill === '/governance-health').state
    assert.equal(state(), 'ok')
    writeFileSync(file, JSON.stringify({ skill: 'governance-health', at: new Date(now.getTime() - (GOVERNANCE_HEALTH_DUE_DAYS + 5) * 86400000).toISOString() }))
    assert.equal(state(), 'due')
    writeFileSync(file, JSON.stringify({ skill: 'governance-health', at: new Date(now.getTime() - 2 * 86400000).toISOString() }))
    assert.equal(state(), 'ok')
    writeFileSync(file, '{壞')
    assert.equal(state(), 'unmeasured')
    writeFileSync(file, JSON.stringify({ skill: 'knowledge-prune', at: now.toISOString() }))
    assert.equal(state(), 'unmeasured', '別的技能的紀錄不得被當成 governance-health 跑過')
    assert.match(readFileSync(file, 'utf8'), /knowledge-prune/)
  } finally {
    rmSync(repo, { recursive: true, force: true })
  }
})

test('openItemsMentioning:只算未結(open / in-progress / blocked)', () => {
  assert.deepEqual(openItemsMentioning(items, 'a11y-and-size.yml'), [])
  assert.deepEqual(openItemsMentioning(items, 'governance-harnesses.yml'), ['BL-1'])
})

const fakeBatch = (routes) => (paths) => paths.map((path) => {
  const hit = routes.find(([pattern]) => pattern.test(path))
  return hit ? { ok: true, code: 200, text: JSON.stringify(hit[1]) } : { ok: false, code: 404, text: '' }
})
const base = { repository: 'o/r', monitors: {}, workflowRunFiles: ['rerun.yml'], git: () => ({ ok: true, stdout: '' }), readBacklog: () => items, deepAuditLastAt: () => null }

test('readDefenseHealth:篩選沒生效(回來的 event 不對)→ 量不到,不是 0 次', () => {
  const health = readDefenseHealth({
    ...base,
    githubBatch: fakeBatch([
      [/rerun\.yml\/runs/, { workflow_runs: [{ event: 'push', status: 'completed', conclusion: 'failure' }] }],
      [/ci\.yml\/runs/, { workflow_runs: [{ id: 9, event: 'push', status: 'completed', conclusion: 'success' }] }],
    ]),
  })
  assert.equal(health.shouldFire[0].verdict, 'unmeasured')
  assert.equal(health.falseReds.ok, false)
  assert.equal(health.zeroCatch.ok, false)
})

test('readDefenseHealth:PR CI 回 0 筆 → 量不到(證明不了查詢拿得到資料),不讀成「沒有假紅」', () => {
  const health = readDefenseHealth({ ...base, githubBatch: fakeBatch([[/rerun\.yml\/runs/, { workflow_runs: [] }], [/ci\.yml\/runs/, { workflow_runs: [] }]]) })
  assert.equal(health.shouldFire[0].verdict, 'idle')
  assert.match(health.falseReds.reason, /0 筆/)
  assert.match(formatDefenseHealthLines(health).join('\n'), /假紅\(重跑才綠\):量不到/)
})

test('readDefenseHealth:重跑才綠的前一次失敗 job 歸族;job 清單不完整 → 量不到', () => {
  const runs = { workflow_runs: [
    { id: 1, event: 'pull_request', status: 'completed', conclusion: 'success', run_attempt: 2 },
    { id: 2, event: 'pull_request', status: 'completed', conclusion: 'failure', run_attempt: 1 },
  ] }
  const ok = readDefenseHealth({
    ...base, workflowRunFiles: [],
    githubBatch: fakeBatch([
      [/ci\.yml\/runs/, runs],
      [/runs\/1\/attempts\/1\/jobs/, { total_count: 2, jobs: [{ run_id: 1, name: 'Verify static', conclusion: 'failure' }, { run_id: 1, name: 'Lint', conclusion: 'success' }] }],
      [/runs\/2\/jobs/, { total_count: 2, jobs: [{ run_id: 2, name: 'Lint', conclusion: 'failure' }, { run_id: 2, name: 'Verify static', conclusion: 'success' }] }],
      [/runs\/1\/jobs/, { total_count: 3, jobs: [{ run_id: 1, name: 'Verify static', conclusion: 'success' }, { run_id: 1, name: 'Lint', conclusion: 'success' }, { run_id: 1, name: 'Docs', conclusion: 'success' }] }],
    ]),
  })
  assert.deepEqual(ok.falseReds.families.map((family) => family.job), ['Verify static'])
  assert.deepEqual(ok.zeroCatch.candidates, ['Docs', 'Verify static'])
  const partial = readDefenseHealth({
    ...base, workflowRunFiles: [],
    githubBatch: fakeBatch([
      [/ci\.yml\/runs/, runs],
      [/runs\/1\/attempts\/1\/jobs/, { total_count: 150, jobs: [{ run_id: 1, name: 'Verify static', conclusion: 'failure' }] }],
      [/runs\/2\/jobs/, { total_count: 1, jobs: [{ run_id: 2, name: 'Lint', conclusion: 'failure' }] }],
      [/runs\/1\/jobs/, { total_count: 1, jobs: [{ run_id: 1, name: 'Lint', conclusion: 'success' }] }],
    ]),
  })
  assert.equal(partial.falseReds.ok, false)
})
