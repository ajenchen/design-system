// scripts/lib/defense-health.mjs 的判定表(BL-279 第 5 點「防線健康」)。每一格都是兩面:該紅 / 該列的要指名,該綠的不得出現;
// 讀不到的一律是「量不到」,不得被讀成 0 或綠(M37 第八種形狀)。readDefenseHealth 用假的 githubBatch / git 驗
// 「篩選寫在網址上 ≠ 回來的就是那種東西」與「0 筆 ≠ 沒有」。CI:ci.yml governance-control-plane 的 BL-279 那一步。
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import {
  classifyShouldFire, defenseMergeStop, dueAiSkills, dueHumanReviews, readThresholdLedger, escalateScheduledMonitors, formatDefenseHealthLines, GOVERNANCE_HEALTH_DUE_DAYS, groupFalseReds, isFixCommit,
  lastSkillRun, newestDeepAuditEvidence, openItemsMentioning, parseBranchChanges, readDefenseHealth, recordSkillRun, recordsSimilarBugsScan, skillRunFile, zeroCatchCandidates,
  formatRepositoryIaLines, readRepositoryIaViaGate, repositoryIaDiscoveries,
} from './lib/defense-health.mjs'
import { ensureRuntimeEvidenceDirectory, resolveRuntimeEvidencePath } from './lib/governance-runtime-evidence.mjs'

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
  // 0 筆 ≠ 沒發生:被跟的 workflow 每跑完一次它就該被觸發一次;0 筆 = 量不到(也可能是 workflows: 名字寫錯、從沒被觸發)
  assert.equal(classifyShouldFire({ file: 'x.yml', runs: [] }).verdict, 'unmeasured')
})

test('合併前停點(defenseMergeStop):排程升級沒人點名 / 從沒成功過沒人點名 → 停並指名;有人點名、量不到、讀不到 → 不停', () => {
  const never = (file, trackedBy) => ({ file, verdict: 'never-succeeded', shouldFire: 53, success: 0, seen: 60, trackedBy })
  const stop = (health) => defenseMergeStop(health)
  assert.deepEqual(stop({ schedules: { blocking: ['a11y-and-size.yml'] }, shouldFire: [] }), { stop: true, workflows: ['a11y-and-size.yml'], schedules: ['a11y-and-size.yml'], neverSucceeded: [] })
  assert.deepEqual(stop({ schedules: { blocking: [] }, shouldFire: [never('ci-instrument-rerun.yml', [])] }).workflows, ['ci-instrument-rerun.yml'])
  assert.equal(stop({ schedules: { blocking: [] }, shouldFire: [never('ci-instrument-rerun.yml', ['BL-280'])] }).stop, false, '有未結待辦點名 = 處理中,不停')
  assert.equal(stop({ schedules: { blocking: [] }, shouldFire: [never('ci-instrument-rerun.yml', null)] }).stop, false, '待辦讀不到 = 量不到有沒有人處理,不停也不說沒人處理')
  assert.equal(stop({ schedules: { blocking: [] }, shouldFire: [{ file: 'x.yml', verdict: 'unmeasured' }, { file: 'y.yml', verdict: 'ok', trackedBy: [] }] }).stop, false)
  assert.equal(stop({ schedules: null, shouldFire: [] }).stop, false)
  assert.equal(stop(null).stop, false)
  assert.equal(stop({ error: '讀防線健康時丟錯' }).stop, false)
  assert.deepEqual(stop({ schedules: { blocking: ['b.yml', 'a.yml'] }, shouldFire: [never('a.yml', [])] }).workflows, ['a.yml', 'b.yml'], '去重、排序')
  // 印出來的那一行要講清楚會擋
  assert.match(formatDefenseHealthLines({ schedules: null, shouldFire: [never('ci-instrument-rerun.yml', [])] }).join('\n'), /🚫 ci-instrument-rerun\.yml 該出手 53 次、成功 0 次.*release:auto 不合併/)
  assert.match(formatDefenseHealthLines({ schedules: null, shouldFire: [never('ci-instrument-rerun.yml', ['BL-280'])] }).join('\n'), /🔴 ci-instrument-rerun\.yml .*處理中:BL-280/)
})

test('合併前停點的停點登記在機器正本:release-workflow.json 合併那一步 stops 有它、release-orchestrator 呼叫 defenseMergeStop', () => {
  const workflow = JSON.parse(readFileSync(new URL('../infra/governance/release-workflow.json', import.meta.url), 'utf8'))
  assert.deepEqual(workflow.steps.find((step) => step.id === 'merge').stops, ['defense-escalation-untracked'])
  assert.equal(workflow.steps.filter((step) => step.stops).length, 1, '只有合併那一步有停點')
  const orchestrator = readFileSync(new URL('./release-orchestrator.mjs', import.meta.url), 'utf8')
  assert.match(orchestrator, /defenseMergeStop\(report\.defenseHealth\)/)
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
  // 本 repo 現行的標題寫法(BL 編號開頭;2026-12-07 規格核對抓到舊判定在這種標題下 0 命中)
  assert.equal(isFixCommit('BL-279:本機照 CI 跑抓到的四紅修掉(閘宣告、移動的行號引用、夜間 harness 登記、治理快照)'), true)
  assert.equal(isFixCommit('cui 規格核對必修 3 條(內容不實):header-canonical contentRow 命名句照實'), true)
  assert.equal(isFixCommit('BL-272 新閘 SETTLE_FRAMES 對齊全庫 10;governance:generate 重生'), false)
  assert.equal(isFixCommit('BL-200: hotfixes for prefix'), false, 'fix 要是獨立的字,hotfixes / prefix 不算')
  assert.equal(isFixCommit('BL-200: fixes the drag preview'), true)
  const scan = (commits) => dueAiSkills({ branchCommits: commits, deepAuditLastAt: new Date(), now: new Date() })[0].state
  assert.equal(scan([{ subject: 'fix: a' }, { subject: '修 b' }]), 'due')
  assert.equal(scan([{ subject: 'BL-279:四紅修掉' }, { subject: 'cui 規格核對必修 3 條' }]), 'due', '現行標題寫法也要算得到')
  assert.equal(scan([{ subject: 'fix: a' }, { subject: '修 b' }, { subject: 'chore', body: '掃描結果\nSimilar-Bugs-Scan: DS-wide grep 3 處同族,已一起修' }]), 'ok')
  // 「掃過」只認獨立一行的紀錄;訊息裡提到技能名不算(2026-12-07 規格核對:本包自己的 commit 提到這個字就讓它成立)
  assert.equal(scan([{ subject: 'fix: a' }, { subject: '修 b' }, { subject: 'BL-279', body: 'M10 機械面改成 /scan-similar-bugs 到期提醒' }]), 'due')
  assert.equal(recordsSimilarBugsScan('x\nSimilar-Bugs-Scan:'), false, '空的紀錄不算')
  assert.equal(recordsSimilarBugsScan('see Similar-Bugs-Scan: later'), false, '不在行首不算')
  assert.equal(scan([{ subject: 'fix: a' }]), 'ok')
  assert.equal(scan(null), 'unmeasured')
  const audit = (lastAt, now) => dueAiSkills({ branchCommits: [], deepAuditLastAt: lastAt, now })[1].state
  assert.equal(audit(new Date('2026-08-01T00:00:00Z'), new Date('2026-12-06T00:00:00Z')), 'due')
  assert.equal(audit(new Date('2026-11-01T00:00:00Z'), new Date('2026-12-06T00:00:00Z')), 'ok')
  assert.equal(audit(null), 'unmeasured')
})

test('/design-system-audit 的「上次跑」讀寫入端真正寫的那個資料夾(governance-runtime-evidence 解析的 evidence/deep-audit)', () => {
  const repo = mkdtempSync(join(tmpdir(), 'defense-health-deep-audit-'))
  assert.ok(repo && repo.length > 5, 'mkdtemp 沒拿到目錄')
  try {
    assert.equal(spawnSync('git', ['init', '-q'], { cwd: repo }).status, 0)
    const gitDirectory = spawnSync('git', ['rev-parse', '--absolute-git-dir'], { cwd: repo, encoding: 'utf8' }).stdout.trim()
    assert.equal(newestDeepAuditEvidence(gitDirectory), null, '還沒有證據 = null(量不到)')
    // 寫入端的路徑由它自己算(deep-audit-evidence-contract 經 governance-runtime-evidence),不是本測試手寫
    ensureRuntimeEvidenceDirectory({ repoRoot: repo, relativePath: 'deep-audit/runs/r1' })
    const manifest = resolveRuntimeEvidencePath({ repoRoot: repo, relativePath: 'deep-audit/runs/r1/run-manifest.json' })
    writeFileSync(manifest, '{}')
    const at = newestDeepAuditEvidence(gitDirectory)
    assert.ok(at instanceof Date && Date.now() - at.getTime() < 60000, `寫入端放的證據要讀得到(實得 ${at})`)
    // 反面:只放在舊的錯路徑(少一層 evidence/)→ 讀不到
    const other = mkdtempSync(join(tmpdir(), 'defense-health-deep-audit-wrong-'))
    mkdirSync(join(other, 'governance-runtime', 'deep-audit', 'runs', 'r1'), { recursive: true })
    writeFileSync(join(other, 'governance-runtime', 'deep-audit', 'runs', 'r1', 'run-manifest.json'), '{}')
    assert.equal(newestDeepAuditEvidence(other), null)
    rmSync(other, { recursive: true, force: true })
  } finally {
    rmSync(repo, { recursive: true, force: true })
  }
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

// 夾具路徑一律用 fixture/ 底下的假路徑(純函式只比前綴與副檔名;不寫任何真實元件檔名)
test('人為觸發的「該由人看」(dueHumanReviews):碰到宣告的路徑、之後沒執行紀錄 → due;紀錄較新 → ok;沒碰到 → 不列;讀不到 → 量不到', () => {
  const gate = { id: 'skill:component-quality-gate', humanDue: { when: 'added', paths: ['fixture/components/'], endsWith: ['.spec.md'], source: { file: 'AGENTS.md', quote: 'merge 前 invoke `/component-quality-gate`' } } }
  const reviewer = { id: 'skill:canonical-reviewer', humanDue: { when: 'changed', paths: ['fixture/AGENTS.md', 'fixture/rules/'], source: { file: 'x/SKILL.md', quote: 'use after material canonical edits' } } }
  const at = (iso) => new Date(iso)
  const changes = [
    { at: at('2026-12-05T00:00:00Z'), files: [{ status: 'A', path: 'fixture/components/Rating/rating.spec.md' }, { status: 'A', path: 'fixture/components/Rating/index.ts' }] },
    { at: at('2026-12-06T00:00:00Z'), files: [{ status: 'M', path: 'fixture/rules/work-process.md' }] },
  ]
  const none = () => ({ state: 'none' })
  const out = dueHumanReviews({ rows: [gate, reviewer], branchChanges: changes, lastRun: none })
  assert.deepEqual(out.map((item) => [item.skill, item.state]), [['component-quality-gate', 'due'], ['canonical-reviewer', 'due']])
  assert.deepEqual(out[0].files, ['fixture/components/Rating/rating.spec.md'], 'endsWith 只認 spec.md')
  // 只改既有的(M)、不是新增 → component-quality-gate 不列;路徑前綴不得只靠字串開頭(rules-extra/ 不是 rules/)
  const edits = [{ at: at('2026-12-05T00:00:00Z'), files: [{ status: 'M', path: 'fixture/components/Old/old.spec.md' }, { status: 'M', path: 'fixture/rules-extra/x.md' }] }]
  assert.deepEqual(dueHumanReviews({ rows: [gate, reviewer], branchChanges: edits, lastRun: none }), [])
  // 執行紀錄晚於最後一個碰到的 commit → ok;早於 → due(看過之後又改了)
  const ran = (iso) => () => ({ state: 'read', at: at(iso) })
  assert.equal(dueHumanReviews({ rows: [reviewer], branchChanges: changes, lastRun: ran('2026-12-06T01:00:00Z') })[0].state, 'ok')
  assert.equal(dueHumanReviews({ rows: [reviewer], branchChanges: changes, lastRun: ran('2026-12-05T12:00:00Z') })[0].state, 'due')
  // 讀不到:分支讀不到 / 紀錄壞了 / 讀法丟錯 → 量不到,不當成沒到期也不當成看過
  assert.equal(dueHumanReviews({ rows: [reviewer], branchChanges: null, lastRun: none })[0].state, 'unmeasured')
  assert.equal(dueHumanReviews({ rows: [reviewer], branchChanges: changes, lastRun: () => ({ state: 'unreadable', reason: '壞檔' }) })[0].state, 'unmeasured')
  assert.equal(dueHumanReviews({ rows: [reviewer], branchChanges: changes, lastRun: () => { throw new Error('EACCES') } })[0].state, 'unmeasured')
  // chained:沿用 parent 的路徑條件、比自己的執行紀錄(parent 自己跑過不算 child 跑過);parent 不在 rows(機械觸發)→ 不另提
  //(BL-279 0.1.0-beta.161 trig2c:humanRowsWithoutDue 收掉時加的兩種寫法)
  const child = { id: 'skill:ux-audit', humanDue: { when: 'chained', parent: 'skill:component-quality-gate', source: { file: 'x/SKILL.md', quote: 'auto-invoked by `/component-quality-gate` Phase 4.5' } } }
  const lastRunOf = (skill) => (skill === 'component-quality-gate' ? { state: 'read', at: at('2026-12-07T00:00:00Z') } : { state: 'none' })
  const chainedOut = dueHumanReviews({ rows: [gate, child], branchChanges: changes, lastRun: lastRunOf })
  assert.deepEqual(chainedOut.map((item) => [item.skill, item.state]), [['component-quality-gate', 'ok'], ['ux-audit', 'due']], 'child 比自己的紀錄,不吃 parent 的')
  assert.deepEqual(chainedOut[1].files, ['fixture/components/Rating/rating.spec.md'], 'child 沿用 parent 的 added + endsWith')
  assert.match(chainedOut[1].reason, /跟著 skill:component-quality-gate 的條件/)
  assert.deepEqual(dueHumanReviews({ rows: [gate, child], branchChanges: edits, lastRun: none }), [], 'parent 條件不成立 → child 也不列')
  // N5(0.1.0-beta.161 trig2c 規格核對;user 2026-12-07「確保不需要我看的就不要給我看」):chained 是 AI 執行的稽核,
  // 併進 parent 那一行寫「連帶該跑」,不另印「該由人看」;child 跑過就不再出現;parent 不在結果裡時自己一行、字樣「該跑」
  assert.equal(chainedOut[1].chainedTo, 'component-quality-gate')
  const bothDue = formatDefenseHealthLines({ schedules: null, humanReviews: dueHumanReviews({ rows: [gate, child], branchChanges: changes, lastRun: none }), humanRowsDeclared: 2 }).join('\n')
  assert.match(bothDue, /👀 \/component-quality-gate:該由人看\(不擋\).*連帶該跑.*\/ux-audit/)
  assert.doesNotMatch(bothDue, /\/ux-audit:該由人看/, 'chained 列不印成「該由人看」')
  assert.equal(bothDue.split('\n').filter((line) => line.includes('/ux-audit')).length, 1, 'child 併在 parent 那一行,不另起一行')
  assert.match(formatDefenseHealthLines({ schedules: null, humanReviews: chainedOut, humanRowsDeclared: 2 }).join('\n'), /ⓘ \/component-quality-gate:.*連帶該跑.*\/ux-audit/, 'parent 跑過、child 沒跑 → parent 那一行仍帶連帶該跑')
  const allRan = dueHumanReviews({ rows: [gate, child], branchChanges: changes, lastRun: () => ({ state: 'read', at: at('2026-12-08T00:00:00Z') }) })
  assert.doesNotMatch(formatDefenseHealthLines({ schedules: null, humanReviews: allRan, humanRowsDeclared: 2 }).join('\n'), /ux-audit/, 'child 跑過 → 不再出現')
  assert.match(formatDefenseHealthLines({ schedules: null, humanReviews: [chainedOut[1]], humanRowsDeclared: 1 }).join('\n'), /🔧 \/ux-audit:該跑\(AI 執行,不擋;跟著 \/component-quality-gate\)/)
  const orphanChild = { ...child, humanDue: { ...child.humanDue, parent: 'skill:design-system-audit' } }
  assert.deepEqual(dueHumanReviews({ rows: [orphanChild], branchChanges: changes, lastRun: none }), [], 'parent 是機械觸發(不在人為列裡)→ 跟著 parent 跑,不另提')
  // runBy: 'ai'(0.1.0-beta.161 trig2c 價值閘 ③;canonical-reviewer「use after material canonical edits」):路徑條件照常算,
  // 但印「🔧 該跑(AI 執行)」,不印「👀 該由人看」;跑過 → ⓘ;讀不到 → 量不到
  const aiReviewer = { ...reviewer, humanDue: { ...reviewer.humanDue, runBy: 'ai' } }
  const aiOut = dueHumanReviews({ rows: [aiReviewer], branchChanges: changes, lastRun: none })
  assert.deepEqual(aiOut.map((item) => [item.skill, item.state, item.runBy]), [['canonical-reviewer', 'due', 'ai']])
  const aiLines = formatDefenseHealthLines({ schedules: null, humanReviews: aiOut, humanRowsDeclared: 1 }).join('\n')
  assert.match(aiLines, /🔧 \/canonical-reviewer:該跑\(AI 執行,不擋\).*work-process\.md.*--record-run=canonical-reviewer/)
  assert.doesNotMatch(aiLines, /canonical-reviewer:該由人看/, 'runBy ai 不印成「該由人看」')
  assert.match(formatDefenseHealthLines({ schedules: null, humanReviews: dueHumanReviews({ rows: [aiReviewer], branchChanges: changes, lastRun: ran('2026-12-06T01:00:00Z') }), humanRowsDeclared: 1 }).join('\n'), /ⓘ \/canonical-reviewer:上次執行紀錄晚於/)
  assert.match(formatDefenseHealthLines({ schedules: null, humanReviews: dueHumanReviews({ rows: [aiReviewer], branchChanges: null, lastRun: none }), humanRowsDeclared: 1 }).join('\n'), /⚠️ \/canonical-reviewer:量不到/)
  // requested:只在 user 要求時跑,沒有檔案改動可比 → 不提(也不量不到)
  const service = { id: 'skill:prototype', humanDue: { when: 'requested', source: { file: 'x/SKILL.md', quote: 'Invoke via /prototype ONLY when user explicitly uses the words' } } }
  assert.deepEqual(dueHumanReviews({ rows: [service], branchChanges: changes, lastRun: none }), [])
  assert.deepEqual(dueHumanReviews({ rows: [service], branchChanges: null, lastRun: none }), [], 'requested 不靠分支改動,讀不到分支也不列')
  // 印出來:👀 + 記錄指令;不擋(不進 defenseMergeStop)
  const lines = formatDefenseHealthLines({ schedules: null, shouldFire: [], humanReviews: out, humanRowsDeclared: 2 }).join('\n')
  assert.match(lines, /👀 \/component-quality-gate:該由人看\(不擋\).*rating\.spec\.md.*--record-run=component-quality-gate/)
  assert.equal(defenseMergeStop({ schedules: { blocking: [] }, shouldFire: [], humanReviews: out }).stop, false)
  assert.match(formatDefenseHealthLines({ schedules: null, humanReviews: [], humanRowsDeclared: 3 }).join('\n'), /宣告了到期條件的 3 列,這條分支都沒碰到/)
  assert.match(formatDefenseHealthLines({ schedules: null }).join('\n'), /人為觸發\(該由人看\):量不到/)
})

test('parseBranchChanges:git log --format=%x1e%cI --name-status 的真輸出;改名取新路徑;時間讀不出 → null(量不到)', () => {
  const repo = mkdtempSync(join(tmpdir(), 'defense-health-branch-'))
  assert.ok(repo && repo.length > 5, 'mkdtemp 沒拿到目錄')
  try {
    const git = (...args) => spawnSync('git', ['-c', 'user.email=t@example.invalid', '-c', 'user.name=t', ...args], { cwd: repo, encoding: 'utf8' })
    assert.equal(git('init', '-q', '-b', 'main').status, 0)
    mkdirSync(join(repo, 'docs'), { recursive: true })
    writeFileSync(join(repo, 'docs', 'a.md'), 'a\n')
    assert.equal(git('add', '-A').status, 0); assert.equal(git('commit', '-qm', 'base').status, 0)
    assert.equal(git('switch', '-qc', 'work').status, 0)
    writeFileSync(join(repo, 'docs', 'b.spec.md'), 'b\n')
    assert.equal(git('add', '-A').status, 0); assert.equal(git('commit', '-qm', 'add b').status, 0)
    assert.equal(git('mv', 'docs/a.md', 'docs/c.md').status, 0); assert.equal(git('commit', '-qm', 'rename').status, 0)
    const log = git('log', '--format=%x1e%cI', '--name-status', 'main..HEAD')
    assert.equal(log.status, 0)
    const parsed = parseBranchChanges(log.stdout)
    assert.equal(parsed.length, 2)
    assert.deepEqual(parsed.flatMap((commit) => commit.files).map((file) => `${file.status} ${file.path}`).sort(), ['A docs/b.spec.md', 'R docs/c.md'])
    assert.ok(parsed.every((commit) => commit.at instanceof Date && !Number.isNaN(commit.at.getTime())))
    assert.equal(parseBranchChanges('\x1enot-a-date\nM\tx'), null)
    assert.deepEqual(parseBranchChanges(''), [])
  } finally {
    rmSync(repo, { recursive: true, force: true })
  }
})

test('readDefenseHealth:人為觸發列交給 dueHumanReviews;git log 讀不到 → 量不到', () => {
  const rows = [{ id: 'skill:canonical-reviewer', humanDue: { when: 'changed', paths: ['fixture/AGENTS.md'], source: { file: 'x', quote: 'use after material canonical edits' } } }]
  const batch = fakeBatch([[/ci\.yml\/runs/, { workflow_runs: [] }]])
  const git = (ok) => (args) => (args.includes('--name-status') ? { ok, stdout: '\x1e2026-12-06T00:00:00+08:00\n\nM\tfixture/AGENTS.md\n' } : { ok: true, stdout: '' })
  const due = readDefenseHealth({ ...base, workflowRunFiles: [], githubBatch: batch, git: git(true), humanRows: rows, skillLastRun: () => ({ state: 'none' }) })
  assert.deepEqual(due.humanReviews.map((item) => item.state), ['due'])
  assert.equal(due.humanRowsDeclared, 1)
  const unreadable = readDefenseHealth({ ...base, workflowRunFiles: [], githubBatch: batch, git: git(false), humanRows: rows, skillLastRun: () => ({ state: 'none' }) })
  assert.deepEqual(unreadable.humanReviews.map((item) => item.state), ['unmeasured'])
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
  assert.equal(health.shouldFire[0].verdict, 'unmeasured', 'workflow_run 類 0 筆 = 量不到,不是「不需要出手」')
  assert.match(formatDefenseHealthLines(health).join('\n'), /rerun\.yml 該出手 vs 成功:量不到\(最近 0 次觸發/)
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

test('門檻名單摘要(readThresholdLedger):沒有出處幾個、@value-role 標記幾個各類幾個;讀不到 → 量不到(0.1.0-beta.161 trig2c N3)', () => {
  const root = mkdtempSync(join(tmpdir(), 'threshold-ledger-'))
  try {
    assert.equal(readThresholdLedger(root).state, 'unreadable', '沒有 baseline → 量不到,不當成 0')
    mkdirSync(join(root, 'scripts'))
    writeFileSync(join(root, 'scripts', 'gate-reachability-baseline.json'), JSON.stringify({ unsourcedThresholds: ['a.mjs:X_MAX=1'] }))
    assert.equal(readThresholdLedger(root).state, 'unreadable', '沒有 valueRoles 陣列 → 量不到')
    writeFileSync(join(root, 'scripts', 'gate-reachability-baseline.json'), JSON.stringify({ unsourcedThresholds: ['a.mjs:X_MAX=1', 'b.mjs:Y_MS=2'], valueRoles: ['c.mjs:W_PX=fixture', 'd.mjs:Z_MS=control-injection', 'e.mjs:V_PX=fixture'] }))
    const ledger = readThresholdLedger(root)
    assert.deepEqual(ledger, { state: 'read', unsourced: 2, roles: 3, byKind: { fixture: 2, 'control-injection': 1, 'output-cap': 0 } })
    const lines = formatDefenseHealthLines({ schedules: null, thresholds: ledger }).join('\n')
    assert.match(lines, /門檻出處:沒有出處的 2 個.*@value-role\)的 3 個\(fixture 2 \/ control-injection 1 \/ output-cap 0\)/)
    assert.match(formatDefenseHealthLines({ schedules: null, thresholds: { state: 'unreadable', reason: '壞檔' } }).join('\n'), /⚠️ 門檻出處:量不到\(壞檔\)/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('資訊架構(BL-315):讀不到 = 量不到(不當成 0);有違規 = 🔴 並逐條給發現鍵;全綠只印數量;快到期 = 🔔', () => {
  const unreadable = readRepositoryIaViaGate('/nonexistent', { spawn: () => ({ status: 1, stdout: '', stderr: 'boom' }) })
  assert.match(unreadable.error, /沒有拿到資訊架構段.*boom/)
  assert.match(formatRepositoryIaLines(unreadable).join('\n'), /資訊架構\(BL-315\):量不到/)
  const summary = { areas: 73, unclassified: 1, orphans: 2, orphansListed: 1, mixed: 3, mixedListed: 3, crowded: 1, duplicateGroups: 5, declaredDuplicateGroups: 5, untracked: 0, expired: 0, dueSoon: 1, nearestExpiry: '2027-01-31', lists: { dueSoon: [{ id: 'area:scripts', date: '2027-01-31' }] } }
  const violations = [{ rule: 'R5', path: 'stray-home', message: 'unclassified' }, { rule: 'R6', path: 'scripts/x.mjs', message: 'orphan' }]
  const red = readRepositoryIaViaGate('/repo', { spawn: () => ({ status: 1, stdout: JSON.stringify({ informationArchitecture: summary, violations }) }) })
  assert.equal(red.violations, 2)
  assert.deepEqual(red.discoveries, ['defense-health/repository-ia/R5:stray-home', 'defense-health/repository-ia/R6:scripts/x.mjs', 'defense-health/repository-ia/due-soon:area:scripts'])
  const redLines = formatRepositoryIaLines(red).join('\n')
  assert.match(redLines, /🔴 資訊架構.*未分類 1.*孤兒 2\(已登記到期日 1\).*2 條違規,PR CI 會紅/)
  assert.match(redLines, /defense-health\/repository-ia\/R5:stray-home/)
  assert.match(redLines, /擠成一層 1;/)
  const green = { ...summary, unclassified: 0, orphans: 1, orphansListed: 1, dueSoon: 0, lists: { dueSoon: [] }, violations: 0, discoveries: repositoryIaDiscoveries([], { lists: { dueSoon: [] } }) }
  const greenLines = formatRepositoryIaLines(green)
  assert.equal(greenLines.length, 1)
  assert.match(greenLines[0], /^ {3}ⓘ 資訊架構.*最近 2027-01-31/)
  assert.match(formatRepositoryIaLines({ ...green, dueSoon: 1 })[0], /🔔/)
  assert.deepEqual(formatRepositoryIaLines(undefined), [])
})

test('資訊架構:readDefenseHealth 注入的讀法丟錯 → 量不到,不讓整段防線健康丟錯', () => {
  const health = readDefenseHealth({
    repository: 'o/r', monitors: null, githubBatch: (paths) => paths.map(() => ({ ok: false, code: 0, text: '' })),
    git: () => ({ ok: false, stdout: '' }), readBacklog: () => null, deepAuditLastAt: () => null,
    readRepositoryIa: () => { throw new Error('讀不到分類檔') },
  })
  assert.deepEqual(health.repositoryIa, { error: '讀不到分類檔' })
  assert.match(formatDefenseHealthLines(health).join('\n'), /資訊架構\(BL-315\):量不到\(讀不到分類檔\)/)
})
