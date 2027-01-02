// scripts/lib/defense-health.mjs 的判定表(BL-279 第 5 點「防線健康」)。每一格都是兩面:該紅 / 該列的要指名,該綠的不得出現;
// 讀不到的一律是「量不到」,不得被讀成 0 或綠(M37 第八種形狀)。readDefenseHealth 用假的 githubBatch / git 驗
// 「篩選寫在網址上 ≠ 回來的就是那種東西」與「0 筆 ≠ 沒有」。CI:ci.yml governance-control-plane 的 BL-279 那一步。
// @implements packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md#觸發層級 「**連續 2 次排程沒綠**」
// @implements packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md#觸發層級 「連續 3 次排程沒綠起,點名還要對得上最近一次紅在哪」
// @implements packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md#觸發層級 「**只列、不停的只有兩個**:`a11y-and-size.yml` 的 `Platform-dependent browser checks` 與 `Windows browser checks`」
// @implements packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md#觸發層級 「該出手 ≥ 2、成功 0 又沒有未結待辦點名 → 與 T3 同一個合併前停點」
// @implements packages/design-system/ds-canonical/rules/meta-patterns.md#M10 「batch-end(session ≥2 fix commits)跑一次 `/scan-similar-bugs`」
import assert from 'node:assert/strict'
import { mergePointPart, narrowPart } from '../../lib/check-placement.mjs'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { judgeDue, judgeFrozenLists, locateList } from '../../lib/frozen-list-due.mjs'
import { summarizeReleaseReport } from '../../lib/output-summary.mjs'
import {
  classifyMergePoints, classifyShouldFire, defenseFindings, defenseMergeStop, dueAiSkills, frozenListGrowth, dueHumanReviews, scheduleCauses, escalateScheduledMonitors, formatDefenseHealthLines, GOVERNANCE_HEALTH_DUE_DAYS, groupFalseReds, isFixCommit,
  lastSkillRun, lastSkillRunAcross, newestDeepAuditEvidenceAcross, newestSkillRun, remoteRepositoryKey, mergePointCovers, newestDeepAuditEvidence, openItemsMentioning, openItemsNaming, parseBranchChanges, readDefenseHealth, recordSkillRun, recordsSimilarBugsScan, recordsReleasePrune, releasePruneDue, releaseQuotedDone, skillRunFile, windowByPrs,
  readThresholdLedger,
  formatRepositoryIaLines, readRepositoryIaViaGate, repositoryIaDiscoveries, frozenListDueFindings,
  FROZEN_LIST_FILES, GOAL_COVERAGE_FILE, goalCoverageHealth, goalsHealth, alignmentReadings, readDerivedLinesDiff, readGoalReviewBase, goalReviewVerdicts, goalGapHandover,
  checkLedger, formatCheckLedgerLines, governanceShare, STOP_REWORD_SAMPLE_MIN, ZERO_TRUE_BLOCK_VERSIONS, GOAL_REVIEW_PACKAGE, countLedgerReadings, versionStops, versionSkills,
  CHECK_TOTAL_GROWTH_MIN, checkTotalGrowth, countCiJobs, countRuleSections, declaredListGrowth, countScriptsMjs, formatCheckTotalLines, readCheckTotal,
  formatHandinLines, formatHookDebtLines, handinsAwaitingReview, HOOK_REPLAY_BASELINE_FILE, hookDebtCounts, readHandinFolders,
  contextCostTrend, formatContextCostLines, formatMainFolderLagLines, formatTimingTableLines, readTimingRecords, timingTableHealth, mainFolderLag, readMainFolderLag, adapterFailureGitDir, mainFolderGitDir, batchWithPendingRounds,
} from '../../lib/defense-health.mjs'
import { recordCompletedAudit } from '../../tools/verify-deep-audit-coverage.mjs'
import {
  alignmentRowLines, mergePointCounts, formatMergePointCounts, promiseReadings, PROMISE_NOTICE_MINUTES, currentSessionFile, formatHookLoadLines, formatVersionProgressLines, readReleaseCadence, hookLoadOf, hookLoadState, startLoadsHooks, versionProgress,
  ciJobCost, ciRedUnread, claudeProjectTranscriptDir, describeUnreadJobLists, formatCiCostLines, formatCiRedUnreadLines, formatHookLatencyLines, governanceCostFindings, governanceTimeText,
  hookLatencyReading, ledgerHookLatency, readLocalHookLatency, hookLatencySamplesFromText, jobListProblem, onlyAdvisoryRed, readCiRedUnread, readHookLatency, readJobPages,
  CI_COST_PR_RATIO, CI_COST_PR_RUNS, ciCostAgainstMain, formatPrCiCostLines, readCiCost, readPrCiCost,
  ciCostDelta, ciCostSnapshot, localVsCiSteps, readRunJobCost,
  applyDefenseVerdicts, formatPreToolStopLine, preToolStopReading, ciJobFingerprint, DEFENSE_VERDICTS_FILE, formatVerdictLines, judgeByVerdicts, recordDefenseVerdict, verdictFingerprint, verdictRecordProblems,
} from '../../lib/defense-health.mjs'
import { ensureRuntimeEvidenceDirectory, resolveRuntimeEvidencePath } from '../../lib/governance-runtime-evidence.mjs'
import { defenseHealthForReport, readBranchProtections, shimCheckRows, skillRunGitDirectories, withGitHubReadBudget } from '../../tools/release-orchestrator.mjs'
import { settledReadStore, settledReads } from '../../lib/settled-github-reads.mjs'
import { TIMING_VERSION } from '../../lib/timing-table.mjs'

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

// 「只列、不停」的只有 Mac 與 Windows 那兩個:連紅不停、各自照列;同一支別的 job 連紅照停;它的紅不得讓別的 job 提早停
test('Mac 與 Windows 連紅 → 各自照列、不停;同一支別的 job 連紅 → 停;各算各的次數;分不出是誰紅 → 照停', () => {
  const mac = (lane = 'iphone', failedStep = 'iPhone simulator Safari, row skeleton') => ({ name: `Platform-dependent browser checks (${lane})`, conclusion: 'failure', failedStep })
  const size = { name: 'Monitor bundle size drift', conclusion: 'failure', failedStep: 'Run size-limit' }
  const run = (redRuns, file = 'a11y-and-size.yml', streak = redRuns.length, backlog = []) => {
    const schedules = escalateScheduledMonitors({ monitors: { a: monitor(file, streak, { failedJobs: redRuns[0], redRuns, url: 'https://github.com/o/r/actions/runs/9' }) }, backlogItems: backlog })
    const health = fullHealth({ schedules })
    return { keys: stopOf(health, backlog).findings.map((item) => item.key), stop: stopOf(health, backlog).stop, schedules, lines: formatDefenseHealthLines({ ...health, findings: defenseFindings(health, backlog) }) }
  }
  const key = 'defense-health/schedule/a11y-and-size.yml'
  const macOnly = run([[mac()], [mac(), mac('desktop', 'Desktop Safari, row skeleton (safaridriver)')]])
  assert.equal(macOnly.stop, false, 'Mac 連紅兩次 → 不停')
  const shown = macOnly.lines.find((line) => line.includes('Platform-dependent browser checks'))
  assert.match(shown, /^ {3}🔴 排程 a11y-and-size\.yml 的 Platform-dependent browser checks 連續 2 次沒綠\(只列出,不擋合併\):最近一次紅在 Platform-dependent browser checks \(iphone\)\/iPhone simulator Safari, row skeleton\(還沒有待辦接手\);https:/)
  // 紅因有待辦接手 → 那一行看得出是哪一件、接手的是哪一項(不擋合併,只記錄的項也列);已結的、別的步驟的不算
  const cause = (step) => `defense-health/schedule-cause/a11y-and-size.yml/Platform-dependent browser checks (iphone)/${step}`
  const taker = (id, status, step) => ({ id, status, valueGate: 'recordOnly', title: `${id} 的標題`, evidence: [cause(step)] })
  const shownWith = (backlog) => run([[mac()], [mac()]], undefined, undefined, backlog).lines.find((line) => line.includes('Platform-dependent browser checks'))
  assert.match(shownWith([taker('BL-7', 'open', 'iPhone simulator Safari, row skeleton'), taker('BL-8', 'done', 'iPhone simulator Safari, row skeleton'), taker('BL-9', 'open', 'Calendar')]), /row skeleton\(接手:BL-7 BL-7 的標題\);https:/)
  assert.match(shownWith(null), /row skeleton\(待辦讀不到\);https:/)
  assert.ok(summarizeReleaseReport(['標題', ...macOnly.lines]).lines.includes(shown), '本機的精簡輸出也看得到那一行')
  assert.equal(run([[mac()], [mac()], [mac()], [mac()], [mac()]], undefined, 70).stop, false, '連紅很多次也不停')
  assert.match(run([[mac()], [mac()], [mac()], [mac()], [mac()]], undefined, 70).lines.join('\n'), /連續至少 5 次沒綠\(只列出/)
  assert.deepEqual(run([[size], [size]]).keys, [key], '別的 job 連紅兩次 → 停')
  assert.deepEqual(run([[size, mac()], [size, mac()]]).keys, [key], '兩個一起連紅 → 停(為了別的 job)')
  assert.equal(run([[size, mac()], [mac()]]).stop, false, '別的 job 只紅這一次,前一次是 Mac 紅 → 不得湊成兩次')
  assert.equal(run([[mac()], [size], [size]]).stop, false, '別的 job 最近一次已經綠了')
  assert.deepEqual(run([[size, mac()], [size], [size]]).keys, [key, 'defense-health/schedule-cause/a11y-and-size.yml/Monitor bundle size drift/Run size-limit'], '連 3 次的紅因不列 Mac')
  const win = { name: 'Windows browser checks', conclusion: 'failure', failedStep: 'Header tabs slot geometry (system CJK font)' }
  const winOnly = run([[win], [win]])
  assert.equal(winOnly.stop, false, 'Windows 連紅兩次 → 不停')
  assert.match(winOnly.lines.join('\n'), /🔴 排程 a11y-and-size\.yml 的 Windows browser checks 連續 2 次沒綠\(只列出,不擋合併\):最近一次紅在 .*Header tabs slot geometry/)
  assert.deepEqual(run([[mac(), win], [mac(), win], [mac()]]).schedules.notices.map((item) => [item.job, item.streak]), [['Platform-dependent browser checks', 3], ['Windows browser checks', 2]], '各算各的次數')
  assert.equal(run([[mac()], [win], [mac()], [win]]).schedules.notices.length, 0, '輪流紅,誰都沒有連續兩次;也不停')
  assert.equal(run([[mac()], [win], [mac()], [win]]).stop, false)
  assert.deepEqual(run([[size, win], [size]]).keys, [key], '別的 job 跟 Windows 一起紅,連兩次 → 停')
  for (const unclear of [null, []]) assert.deepEqual(run([unclear, unclear]).keys, [key], '讀不到 job、或沒有 job 跑起來 → 分不出是誰紅,照停')
  assert.deepEqual(run([[mac()], [mac()]], 'nightly.yml').keys, ['defense-health/schedule/nightly.yml'], '別支 workflow 裡同名的 job 不算例外')
  assert.deepEqual(run([[{ ...mac(), name: 'Platform-dependent browser checks v2 (iphone)' }], [{ ...mac(), name: 'Platform-dependent browser checks v2 (iphone)' }]]).keys, [key], '名字不一樣的 job 不算例外')
  assert.equal(run([[mac()]]).schedules.notices.length, 0, '紅一次:排程監看那一段已經列了')
})

test('一週以上才跑一次的排程:1 次沒綠就升級;每晚的 1 次不升級', () => {
  const out = escalateScheduledMonitors({ monitors: { a: monitor('weekly.yml', 1, { weekly: true }), b: monitor('nightly.yml', 1), c: monitor('weekly-green.yml', 0, { weekly: true }) }, backlogItems: [] })
  assert.deepEqual(out.blocking, ['weekly.yml'])
})

// 排程紅因(T3「連續 3 次」):只點名 workflow 檔不夠,最近一次紅在哪要有人接手;紅因換了,舊點名對不上 → 再停
test('排程紅因:連 3 次沒綠、最近一次的紅因沒人點名 → 停;點名了 → 只印不停;紅因換了 → 再停;連 2 次不要求紅因;讀不到 job → 停', () => {
  const failed = (name, failedStep, conclusion = 'failure') => ({ name, failedStep, conclusion })
  const run = (streak, failedJobs, backlog) => {
    const health = fullHealth({ schedules: escalateScheduledMonitors({ monitors: { a: monitor('nightly.yml', streak, { failedJobs }) }, backlogItems: backlog }) })
    return { stop: stopOf(health, backlog), lines: formatDefenseHealthLines({ ...health, findings: defenseFindings(health, backlog) }).join('\n') }
  }
  const named = (...keys) => [{ id: 'BL-9', status: 'open', evidence: ['defense-health/schedule/nightly.yml', ...keys] }]
  const jobs = [failed('Harness(browser)', 'Run suite')]
  const key = 'defense-health/schedule-cause/nightly.yml/Harness(browser)/Run suite'
  const unnamed = run(3, jobs, named())
  assert.deepEqual(unnamed.stop.findings.map((item) => item.key), [key], '只點名 workflow 檔 → 停,指名紅因')
  assert.ok(unnamed.lines.includes(key), '防線健康印出要點名的鍵')
  const taken = run(3, jobs, named(key))
  assert.equal(taken.stop.stop, false, '有人接手最近一次的紅因 → 不停')
  assert.match(taken.lines, /連續 3 次沒綠/, '不停但照印')
  assert.deepEqual(run(4, [failed('Harness(static)', 'Lint')], named(key)).stop.findings.map((item) => item.key), ['defense-health/schedule-cause/nightly.yml/Harness(static)/Lint'], '紅因換了 → 舊點名不算')
  assert.deepEqual(run(3, [...jobs, failed('Harness(static)', 'Lint')], named(key)).stop.findings.map((item) => item.key), ['defense-health/schedule-cause/nightly.yml/Harness(static)/Lint'], '兩個紅因只接手一個 → 停在另一個')
  // GitHub 把跑到逾時的 job 記成 cancelled:同一次另有 job 失敗時也要列,否則沒人知道它逾時
  const withTimeout = [...jobs, failed('Harness(deep)', 'Deep sweep', 'cancelled')]
  const timeoutKey = 'defense-health/schedule-cause/nightly.yml/Harness(deep)/Deep sweep'
  assert.deepEqual(run(3, withTimeout, named()).stop.findings.map((item) => item.key).sort(), [key, timeoutKey].sort(), '一個失敗、一個逾時 → 兩條都列')
  assert.deepEqual(run(3, withTimeout, named(key)).stop.findings.map((item) => item.key), [timeoutKey], '只接手失敗那條 → 停在逾時那條')
  assert.equal(run(3, withTimeout, named(key, timeoutKey)).stop.stop, false, '兩條都接手 → 不停')
  assert.equal(run(2, jobs, named()).stop.stop, false, '連 2 次:照舊只要點名 workflow 檔')
  assert.deepEqual(run(2, jobs, []).stop.findings.map((item) => item.key), ['defense-health/schedule/nightly.yml'], '連 2 次沒人點名:照舊停(沒有放寬)')
  assert.equal(run(1, jobs, []).stop.stop, false, '紅一次不停')
  assert.equal(run(3, null, named()).stop.findings[0].key, 'defense-health/schedule-cause/nightly.yml/unreadable', '讀不到 job 明細 ≠ 有人接手')
  assert.deepEqual(scheduleCauses({ failedJobs: [] }), ['no-job'])
  assert.deepEqual(scheduleCauses({ failedJobs: [failed('A', 'x', 'cancelled')] }), ['A/x'], '全部都是取消時照列')
})

test('排程升級:量不到的監看列成量不到、不升級也不放行成綠;待辦讀不到 → blocking 不列(合併前停不停由 defenseMergeStop 判:待辦讀不到也停)', () => {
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

// BL-313 閉合:防線健康的每一種發現要嘛有未結待辦的 evidence 有一條「整條等於」它的鍵、要嘛 release:auto 合併前停。判定表逐種:
// 沒人點名 → 停並指名那個鍵;evidence 整條等於鍵 → 不停;敘述 / title 提到、前綴相撞(多一個字、少一個字)都不算;已完成的待辦不算;
// 待辦讀不到 → 停(證明不了有人處理)。
const fullHealth = (extra = {}) => ({
  schedules: { escalated: [], unmeasured: [], blocking: [] }, shouldFire: [], falseReds: { ok: true, window: 3, families: [] },
  zeroCatch: { ok: true, window: 3, failedRuns: 0, candidates: [] }, aiSkills: [], humanReviews: [], frozenLists: [{ ok: true, file: 'f.json', grew: [] }],
  mergePoints: { ok: true, findings: [], trend: [] }, ...extra,
})
const stopOf = (health, backlog = items) => defenseMergeStop({ ...health, findings: defenseFindings(health, backlog) })
const never = (file, trackedBy) => ({ file, verdict: 'never-succeeded', shouldFire: 53, success: 0, seen: 60, trackedBy })
const FINDING_CASES = [
  ['排程升級', { schedules: { escalated: [{ file: 'a11y-and-size.yml', name: 'a', streak: 5, lowerBound: false, trackedBy: [] }], unmeasured: [], blocking: ['a11y-and-size.yml'] } }, 'defense-health/schedule/a11y-and-size.yml'],
  ['從沒成功過', { shouldFire: [never('ci-instrument-rerun.yml', [])] }, 'defense-health/never-succeeded/ci-instrument-rerun.yml'],
  ['量不到(workflow_run)', { shouldFire: [{ file: 'x.yml', verdict: 'unmeasured', reason: 'HTTP 502' }] }, 'defense-health/unmeasured/x.yml'],
  ['量不到(排程)', { schedules: { escalated: [], unmeasured: [{ file: 'packaging-canary.yml', reason: 'HTTP 502' }], blocking: [] } }, 'defense-health/unmeasured/packaging-canary.yml'],
  ['量不到(假紅)', { falseReds: { ok: false, reason: 'HTTP 502' } }, 'defense-health/unmeasured/false-reds'],
  ['假紅', { falseReds: { ok: true, window: 3, families: [{ job: 'Lint (0/2)', count: 2, runs: [] }] } }, 'defense-health/false-red/Lint'],
  ['零捕獲退場候選', { zeroCatch: { ok: true, window: 3, failedRuns: 1, candidates: ['Docs'] } }, 'defense-health/zero-catch'],
  ['技能到期', { aiSkills: [{ skill: '/governance-health', state: 'due', reason: '31 天前' }] }, 'defense-health/skill-due/governance-health'],
  ['量不到(技能)', { aiSkills: [{ skill: '/design-system-audit', state: 'unmeasured', reason: '本機沒有證據' }] }, 'defense-health/unmeasured/design-system-audit'],
  ['該由人看', { humanReviews: [{ id: 'skill:canonical-reviewer', skill: 'canonical-reviewer', state: 'due', reason: '改了 AGENTS.md', files: [] }] }, 'defense-health/human-due/canonical-reviewer'],
  ['凍結名單變長', { frozenLists: [{ ok: true, file: 'f.json', grew: [{ file: 'f.json', list: 'unsourcedThresholds', before: 137, now: 163 }] }] }, 'defense-health/list-growth/unsourcedThresholds/163'],
  ['量不到(凍結名單)', { frozenLists: [{ ok: false, reason: '讀不到 origin/main', grew: [] }] }, 'defense-health/unmeasured/frozen-lists'],
  ['合回點超預算', { mergePoints: { ok: true, trend: [], findings: [{ kind: 'merge-point', key: 'defense-health/merge-point/over-budget', detail: 'x' }] } }, 'defense-health/merge-point/over-budget'],
  ['量不到(合回點)', { mergePoints: { ok: false, reason: '1 個合回 merge commit 不在任何一筆的涵蓋範圍', reading: '0123456789ab', findings: [], trend: [] } }, 'defense-health/unmeasured/merge-points/0123456789ab'],
  ['CI 時間餘裕', { ciHeadroom: { ok: true, near: [{ name: 'Verify static' }], trend: { flagged: [] } } }, 'defense-health/ci-headroom'],
  ['GitHub 端保護設定跟登記的不同', { protections: [{ repository: 'o/r', ok: false, failures: ['missing managed branch ruleset:fleet/x'] }] }, 'defense-health/protection/o/r'],
  ['量不到(GitHub 端保護設定)', { protections: [{ repository: 'o/r', ok: null, reason: 'HTTP 403' }] }, 'defense-health/unmeasured/protection'],
  ['量不到(CI 時間餘裕)', { ciHeadroom: { ok: false, reason: 'HTTP 502' } }, 'defense-health/unmeasured/ci-headroom'],
  ['目標缺口變多(BL-341 G2)', { frozenLists: [{ ok: true, file: 'governance/backlog/goal-coverage.json', grew: [{ file: 'governance/backlog/goal-coverage.json', list: 'gaps', before: 18, now: 19 }] }] }, 'defense-health/list-growth/gaps/19'],
  ['檢查重疊候選(BL-420)', { overlap: { state: 'measured', candidates: [{ a: 'Verify static › Focus (static)', b: 'Verify browser (a) › Overlay', together: 2, onlyA: 0, onlyB: 1, blind: 0, mutantSource: { state: 'unmeasured', reason: '沒有匯出 MUTANTS' } }], scheduledUnread: [] } }, 'defense-health/overlap/Verify static › Focus (static)'],
  ['量不到(檢查重疊)', { overlap: { state: 'unmeasured', reason: '沒有任何一步「抓到東西時另一步也有跑完」達 2 次', candidates: [] } }, 'defense-health/unmeasured/overlap'],
  ['量不到(檢查重疊的排程)', { overlap: { state: 'measured', candidates: [], scheduledUnread: ['governance-harnesses.yml'] } }, 'defense-health/unmeasured/overlap/scheduled'],
  ['檢查的總量變多(BL-440)', { checkTotal: { ok: true, baseRef: 'v0.1.0-beta.161', min: 1, items: [{ id: 'scripts-mjs', plain: 'scripts', base: 834, now: 866, grew: true }, { id: 'ci-jobs', plain: 'ci', base: 45, now: 45, grew: false }] } }, 'defense-health/check-total/scripts-mjs/866'],
  ['量不到(檢查的總量,沒有 tag)', { checkTotal: { ok: false, reason: '讀不到上一個發布點' } }, 'defense-health/unmeasured/check-total'],
  ['量不到(檢查的總量,其中一樣)', { checkTotal: { ok: true, baseRef: 'v1', min: 1, items: [{ id: 'scripts-mjs', plain: 's', base: 10, now: 10, grew: false }, { id: 'ci-jobs', plain: 'c', base: null, now: 45, grew: null }] } }, 'defense-health/unmeasured/check-total/ci-jobs'],
]

test('合併前停點(defenseMergeStop,BL-313):每一種發現 —— 沒人點名 → 停並指名鍵;未結待辦逐字寫了鍵 → 不停;已完成的不算;待辦讀不到 → 停', () => {
  assert.equal(stopOf(fullHealth()).stop, false, '對照組:沒有任何發現 → 不停')
  assert.deepEqual(defenseFindings(fullHealth(), items), [])
  for (const [name, extra, key] of FINDING_CASES) {
    const health = fullHealth(extra)
    const out = stopOf(health)
    assert.equal(out.stop, true, `${name}:沒人點名 → 停`)
    assert.deepEqual(out.findings.map((item) => item.key), [key], `${name}:停的時候指名那一個鍵`)
    assert.equal(stopOf(health, [...items, { id: 'BL-9', status: 'open', evidence: [key] }]).stop, false, `${name}:未結待辦 evidence 一條整條等於鍵 → 不停`)
    assert.equal(stopOf(health, [...items, { id: 'BL-9', status: 'blocked', evidence: [`  ${key} `] }]).stop, false, `${name}:頭尾空白不影響;blocked 也是未結`)
    assert.equal(stopOf(health, [...items, { id: 'BL-9', status: 'open', evidence: [`離線實測印出 ${key} 等鍵`] }]).stop, true, `${name}:敘述裡提到鍵不算點名`)
    assert.equal(stopOf(health, [...items, { id: 'BL-9', status: 'open', title: key, evidence: [] }]).stop, true, `${name}:title 寫鍵不算(只認 evidence 的整條)`)
    assert.equal(stopOf(health, [...items, { id: 'BL-9', status: 'open', evidence: [`${key}s`, key.slice(0, -1)] }]).stop, true, `${name}:前綴相撞(多一個字 / 少一個字的鍵)不算`)
    assert.equal(stopOf(health, [...items, { id: 'BL-9', status: 'done', evidence: [key] }]).stop, true, `${name}:已完成的待辦不算`)
    // BL-421 (7):只記(recordOnly)= 判了不修,不算有人在處理;同一項改成 ③ 就算
    assert.equal(stopOf(health, [...items, { id: 'BL-9', status: 'open', kind: 'engineering', valueGate: 'recordOnly', evidence: [key] }]).stop, true, `${name}:只記的待辦點名不算`)
    assert.equal(stopOf(health, [...items, { id: 'BL-9', status: 'open', kind: 'engineering', valueGate: '③', evidence: [key] }]).stop, false, `${name}:對照組 —— 同一項價值閘 ③ 就算點名`)
    assert.equal(stopOf(health, [...items, { id: 'BL-8', status: 'open', evidence: ['defense-health/other/kind-x'] }]).stop, true, `${name}:寫的是別的鍵不算(鍵逐字比,不認同前綴)`)
    assert.equal(stopOf(health, null).stop, true, `${name}:待辦讀不到 → 停`)
    assert.match(formatDefenseHealthLines({ ...health, findings: defenseFindings(health, items) }).join('\n'), new RegExp(`🚫 發現 1 項[\\s\\S]*${key.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}`), `${name}:印出來的那一行指名鍵、講清楚會擋`)
  }
  // 舊的寫法(title 提到排程檔名 / 假紅的 job 名)2026-12-07 起不算點名:文字裡出現 ≠ 有人在處理(cost 規格核對必修 2)
  assert.equal(stopOf(fullHealth({ schedules: { escalated: [{ file: 'governance-harnesses.yml', streak: 114 }], unmeasured: [], blocking: [] } })).stop, true, 'BL-1 title 提到 governance-harnesses.yml 不算')
  assert.equal(stopOf(fullHealth({ falseReds: { ok: true, window: 3, families: [{ job: 'Verify browser(escape-and-focus) (1/2)', count: 1 }] } })).stop, true, 'BL-3 title 提到 job 名不算')
  // 前綴相撞的實例:merge-point(最新一點量不到)與 merge-points(紀錄缺)只差一個字
  const both2 = fullHealth({ mergePoints: { ok: true, trend: [], findings: [{ kind: 'unmeasured', key: 'defense-health/unmeasured/merge-point', detail: 'x' }] } })
  assert.equal(stopOf(both2, [...items, { id: 'BL-9', status: 'open', evidence: ['defense-health/unmeasured/merge-points'] }]).stop, true, '寫 merge-points 點不掉 merge-point')
  assert.deepEqual(openItemsNaming([{ id: 'BL-9', status: 'open', evidence: ['defense-health/zero-catch/1'] }], 'defense-health/zero-catch/12'), [], '讀數不同的鍵不算')
  // BL-348(2026-12-08)兩面:讀數變了照樣算已點名(ci-headroom / zero-catch 的鍵不帶數字);鍵不同照擋;凍結名單長度刻意留在鍵裡
  for (const [name, change] of [['CI 時間餘裕', (n) => ({ ciHeadroom: { ok: true, near: Array.from({ length: n }, (_, i) => ({ name: `job-${i}` })), trend: { flagged: [] } } })], ['零捕獲退場候選', (n) => ({ zeroCatch: { ok: true, window: 3, failedRuns: 1, candidates: Array.from({ length: n }, (_, i) => `c-${i}`) } })]]) {
    const named = [...items, { id: 'BL-9', status: 'open', evidence: [name === 'CI 時間餘裕' ? 'defense-health/ci-headroom' : 'defense-health/zero-catch'] }]
    for (const n of [1, 18, 19, 22]) assert.equal(stopOf(fullHealth(change(n)), named).stop, false, `${name}:${n} 個照樣算已點名`)
    assert.match(defenseFindings(fullHealth(change(19)), named).map((item) => item.detail).join('\n'), /19/, `${name}:數字留在 detail`)
    assert.equal(stopOf(fullHealth(change(19)), [...items, { id: 'BL-9', status: 'open', evidence: ['defense-health/ci-headroom/19', 'defense-health/zero-catch/19'].filter((key) => !key.startsWith(name === 'CI 時間餘裕' ? 'defense-health/ci-headroom' : 'defense-health/zero-catch')) }]).stop, true, `${name}:寫別的鍵照擋`)
  }
  const grew = (now) => fullHealth({ frozenLists: [{ ok: true, file: 'f.json', grew: [{ file: 'f.json', list: 'copiedValues', before: 60, now }] }] })
  assert.equal(stopOf(grew(67), [...items, { id: 'BL-9', status: 'open', evidence: ['defense-health/list-growth/copiedValues/67'] }]).stop, false, '凍結名單:點名的長度 → 不停')
  assert.equal(stopOf(grew(68), [...items, { id: 'BL-9', status: 'open', evidence: ['defense-health/list-growth/copiedValues/67'] }]).stop, true, '凍結名單:再變長 → 要重新點名')
  // 沒有 findings(舊形狀)/ 整段丟錯 / null → 停:證明不了每一項發現都有人點名
  assert.equal(defenseMergeStop({ schedules: { blocking: [] }, shouldFire: [] }).stop, true)
  assert.equal(defenseMergeStop({ error: '讀防線健康時丟錯' }).stop, true)
  assert.equal(defenseMergeStop(null).stop, true)
  assert.match(defenseMergeStop({ error: '讀防線健康時丟錯' }).findings[0].detail, /丟錯/)
  // 舊欄位(給人看):排程與從沒成功過的檔名,去重、排序
  const both = stopOf(fullHealth({ schedules: { escalated: [{ file: 'b.yml', streak: 2 }, { file: 'a.yml', streak: 2 }], unmeasured: [], blocking: ['b.yml', 'a.yml'] }, shouldFire: [never('a.yml', [])] }))
  assert.deepEqual(both.workflows, ['a.yml', 'b.yml'])
  assert.deepEqual(both.schedules, ['a.yml', 'b.yml'])
  assert.deepEqual(both.neverSucceeded, ['a.yml'])
  // 印出來的那一行要講清楚會擋
  assert.match(formatDefenseHealthLines({ schedules: null, shouldFire: [never('ci-instrument-rerun.yml', [])] }).join('\n'), /🚫 ci-instrument-rerun\.yml 該出手 53 次、成功 0 次.*release:auto 不合併/)
  assert.match(formatDefenseHealthLines({ schedules: null, shouldFire: [never('ci-instrument-rerun.yml', ['BL-280'])] }).join('\n'), /🔴 ci-instrument-rerun\.yml .*處理中:BL-280/)
})

test('合回點趨勢(classifyMergePoints):0 筆 / 讀不到 → 量不到;最新一點超預算;必修數連續上升兩次;CI 第一次讀回連續 2 次沒綠', () => {
  const pkg = (name, extra = {}) => ({ name, tokens: { input: 1, output: 2, cacheRead: 100, cacheWrite: 3 }, over: [], unmeasured: [], requiredFixes: 0, ...extra })
  const merge = (id, packages, ci = 'success') => ({ id, at: '2026-12-07T00:00:00Z', covers: [`merge-of-${id}`], packages, ci: { runId: '1', firstReadback: ci } })
  assert.equal(classifyMergePoints(null, { branchMerges: [] }).ok, false)
  assert.match(classifyMergePoints({ schemaVersion: 1, merges: [] }, { branchMerges: [{ sha: 'a'.repeat(40), subject: '合回 a 包' }] }).reason, /0 筆/, '分支上有合回而 0 筆 → 量不到')
  const keys = (merges) => classifyMergePoints({ schemaVersion: 1, merges }, { branchMerges: [] }).findings.map((item) => item.key)
  assert.deepEqual(keys([merge('m1', [pkg('a')])]), [], '對照組:沒超、有量到、綠')
  assert.deepEqual(keys([merge('m1', [pkg('a', { over: ['tokens'] })])]), ['defense-health/merge-point/over-budget'])
  assert.deepEqual(keys([merge('m1', [pkg('a', { over: ['tokens'] })]), merge('m2', [pkg('a')])]), [], '只看最新一點的超預算')
  assert.deepEqual(keys([merge('m1', [pkg('a', { unmeasured: ['budget'] })])]), ['defense-health/unmeasured/merge-point'])
  assert.deepEqual(keys([merge('m1', [pkg('a', { requiredFixes: null })])]), ['defense-health/unmeasured/merge-point'])
  const fixes = (...counts) => counts.map((count, index) => merge(`m${index}`, [pkg('a', { requiredFixes: count })]))
  assert.deepEqual(keys(fixes(1, 2, 3)), ['defense-health/merge-point/required-fixes-rising'])
  assert.deepEqual(keys(fixes(1, 3, 2)), [], '升了又降 ≠ 連續上升')
  assert.deepEqual(keys(fixes(2, 2, 3)), [], '持平不算上升')
  assert.deepEqual(keys(fixes(2, 3)), [], '只有兩點 = 只上升一次')
  assert.deepEqual(keys([merge('m1', [pkg('a')], 'failure'), merge('m2', [pkg('a')], 'failure')]), ['defense-health/merge-point/ci-first-red'])
  assert.deepEqual(keys([merge('m1', [pkg('a')], 'failure'), merge('m2', [pkg('a')], 'success')]), [], '最新一次綠 → 不算連續')
  assert.deepEqual(keys([merge('m1', [pkg('a')], 'failure')]), [], '只有一次紅')
  const trend = classifyMergePoints({ schemaVersion: 1, merges: [merge('m1', [pkg('a'), pkg('b')])] }, { branchMerges: [] }).trend[0]
  assert.deepEqual([trend.fresh, trend.total, trend.requiredFixes], [12, 212, 0], '新處理的 = input + output + 快取寫入;四項合計含快取讀取')
})

test('本機 / GitHub 分工(classifyMergePoints 接 check-placement):帳本一筆的 ciCost 兩半 —— after = ciCostSnapshot 真的跑出來的輸出、local.seconds = 收據秒數 → 換邊列一項、印出門檻;無 CI 讀回 → 全部本機', () => {
  const K = 'verify-static › Focus and drag invariants (static)'
  const pkg = { name: 'a', tokens: { input: 1, output: 1, cacheRead: 1, cacheWrite: 1 }, over: [], unmeasured: [], requiredFixes: 0 }
  // CI 那一半不手寫形狀:ciJobCost 一輪 → ciCostSnapshot(cost 包 readMergePointCiCost 寫進帳本的就是這一份;placement 規格核對必修 1)
  const T0 = Date.parse('2026-12-15T03:00:00Z')
  const at = (minutes) => new Date(T0 + minutes * 60_000).toISOString()
  const doc = { jobs: { 'verify-static': { name: 'Verify static', steps: [{ name: 'Focus and drag invariants (static)', run: 'true' }] } } }
  const after = (wallMinutes) => ciCostSnapshot(ciJobCost({ runs: [{ id: 49488141664, headSha: 'a'.repeat(40), doc, jobs: [{ name: 'Verify static', created_at: at(0), started_at: at(1), completed_at: at(wallMinutes), conclusion: 'success' }] }], catches: null }), { basis: 'merge-point-run', runIds: ['49488141664'] })
  assert.deepEqual(Object.keys(after(19.25)).sort(), ['basis', 'jobs', 'machineMinutes', 'runIds', 'wallMinutes'], '量具:夾具就是 ciCostSnapshot 的真實形狀')
  const merge = (id, seconds, wallMinutes) => ({ id, at: '2026-12-15T00:00:00Z', covers: [`merge-of-${id}`], packages: [pkg], ci: { runId: '1', firstReadback: 'success' },
    ciCost: { after: wallMinutes ? after(wallMinutes) : null, before: null, delta: null, local: { receipts: 1, heads: [null], seconds: { [K]: [seconds] }, vsCi: null }, unmeasured: [] } })
  const run = (merges) => classifyMergePoints({ schemaVersion: 1, merges }, { branchMerges: [] })
  // 兩個合回點都慢(2000 秒 > 門檻 19.25 分 = 1155 秒)→ 本機 → GitHub 列一項,鍵帶最新那個合回點
  const slow = run([merge('m1', 100, 19.25), merge('m2', 2000, 19.25), merge('m3', 2100, 19.25)])
  assert.deepEqual(slow.findings.map((item) => item.key), ['defense-health/check-placement/m3'])
  assert.deepEqual([slow.placement.ciReadable, slow.placement.threshold, slow.placement.changes.length], [true, 1155, 1])
  assert.match(formatDefenseHealthLines({ mergePoints: slow }).join('\n'), /🔴 本機 \/ GitHub 分工\(lib\/check-placement\.mjs\):門檻 1155 秒、有本機實測的 1 步;合回點「m3」改判 1 項/)
  assert.deepEqual(defenseMergeStop({ ...fullHealth({ mergePoints: slow }), findings: defenseFindings(fullHealth({ mergePoints: slow }), items) }).findings.map((item) => item.key), ['defense-health/check-placement/m3'], '換邊沒有待辦點名 → 合併前停(同其他防線健康發現)')
  // 對照組:只慢一輪不翻 → 沒有發現
  assert.deepEqual(run([merge('m1', 100, 19.25), merge('m2', 110, 19.25), merge('m3', 2000, 19.25)]).findings, [])
  // 無 CI 讀回(cost 那一欄都沒有)→ 全部本機、沒有換邊、印「全部本機」
  const none = run([merge('m1', 5000, null)])
  assert.deepEqual([none.findings, none.placement.ciReadable], [[], false])
  assert.match(formatDefenseHealthLines({ mergePoints: none }).join('\n'), /帳本沒有可讀回的 CI → 全部本機/)
  // 規格核對必修 5:協調者每個合回點都只記 CI 讀數(沒帶 --receipts → ciCost.local = null)→ 本機那一半 0 樣本:列一項量不到、印出來、
  // 沒有待辦點名就合併前停(不是靜默整批改判 GitHub、0 項發現)
  const ciOnly = (id) => ({ ...merge(id, 0, 19), ciCost: { ...merge(id, 0, 19).ciCost, local: null } })
  const blind = run([ciOnly('c1'), ciOnly('c2')])
  assert.deepEqual([blind.placement.ciReadable, blind.placement.threshold, blind.placement.local, blind.placement.blind], [true, 1140, 0, ['本機那一半沒有實測']])
  assert.deepEqual(blind.findings.map((item) => item.key), ['defense-health/check-placement/unmeasured'])
  assert.match(formatDefenseHealthLines({ mergePoints: blind }).join('\n'), /🔴 本機 \/ GitHub 分工\(lib\/check-placement\.mjs\):門檻 1140 秒、有本機實測的 0 步;秒數判不了\(本機那一半沒有實測\)→ 只看秒數的步驟留本機、列一項量不到/)
  assert.deepEqual(defenseMergeStop({ ...fullHealth({ mergePoints: blind }), findings: defenseFindings(fullHealth({ mergePoints: blind }), items) }).findings.map((item) => item.key), ['defense-health/check-placement/unmeasured'], '量不到沒有待辦點名 → 合併前停')
  // 對照組:前面有一筆帶收據的合回點 → 後面兩筆只有 CI 讀數也照秒數判(樣本不被擠出窗)、沒有量不到
  const healed = run([merge('m1', 100, 19.25), ciOnly('c1'), ciOnly('c2'), ciOnly('c3')])
  assert.deepEqual([healed.findings, healed.placement.local, healed.placement.blind], [[], 1, []])
  assert.match(formatDefenseHealthLines({ mergePoints: healed }).join('\n'), /ⓘ 本機 \/ GitHub 分工\(lib\/check-placement\.mjs\):門檻 1140 秒、有本機實測的 1 步$/m)
  // 初次量測(協調者 2026-12-16 定):判不了之後第一筆帶收據的合回點 —— 慢的那一步與沒有實測那一類第一次量到 → 只印不列,不停
  const first = run([ciOnly('c1'), merge('m1', 2000, 19)])
  assert.deepEqual([first.findings, first.placement.changes.length, first.placement.firstMeasured.length, first.placement.blind], [[], 0, 2, []])
  assert.match(formatDefenseHealthLines({ mergePoints: first }).join('\n'), /ⓘ 本機 \/ GitHub 分工\(lib\/check-placement\.mjs\):門檻 1140 秒、有本機實測的 1 步;合回點「m1」初次量測 2 項\(秒數判不了 → 判得了,不是換邊、不列發現\)/)
  assert.deepEqual(defenseMergeStop({ ...fullHealth({ mergePoints: first }), findings: defenseFindings(fullHealth({ mergePoints: first }), items) }).findings, [], '初次量測不讓合併前停')
  // 對照:有樣本之後再換邊照列、照停
  const later = run([ciOnly('c1'), merge('m1', 100, 19), merge('m2', 2000, 19), merge('m3', 2100, 19)])
  assert.deepEqual([later.findings.map((item) => item.key), later.placement.firstMeasured], [['defense-health/check-placement/m3'], []])
})

test('每個合回點都要有一筆(classifyMergePoints;一筆 = 一個合回點,不是一個 merge commit):多包一次合回不假停、真缺紀錄仍停、鍵帶讀數', () => {
  const sha = (c) => c.repeat(40)
  const pkg = (name, requiredFixes = 0) => ({ name, tokens: { input: 1, output: 1, cacheRead: 1, cacheWrite: 1 }, over: [], unmeasured: [], requiredFixes })
  const entry = (id, covers, { version = '0.1.0-beta.161', packages = [pkg('a')], ci = 'success' } = {}) => ({ id, at: '2026-12-07T00:00:00Z', version, head: covers[covers.length - 1], covers, packages, ci: { runId: '1', firstReadback: ci } })
  // 一個合回點:合回三包(三個 merge commit)、推一次、同一個 CI run 讀回一次(紅一次)
  const branch = [{ sha: sha('a'), subject: '合回 trig 包' }, { sha: sha('b'), subject: '合回 cost 包' }, { sha: sha('c'), subject: '合回 ia 包' }]
  const once = { schemaVersion: 1, merges: [entry('r1', [sha('a'), sha('b'), sha('c')], { packages: [pkg('trig', 1), pkg('cost', 2), pkg('ia', 3)], ci: 'failure' })] }
  const ok = classifyMergePoints(once, { branchMerges: branch, version: '0.1.0-beta.161' })
  assert.equal(ok.ok, true, '多包一次合回記一筆 → 不停(舊判法要三筆)')
  assert.deepEqual(ok.findings, [], '一筆 = 一點:不會生出「必修數連續上升 1 → 2 → 3」「CI 第一次讀回連續 2 次沒綠」')
  assert.equal(ok.trend.length, 1, '趨勢以合回點算')
  // 對照組:照舊判法每個 merge commit 各記一筆 → 一點變三點,生出不存在的趨勢發現(再驗 B 的實測)
  const perCommit = { schemaVersion: 1, merges: ['a', 'b', 'c'].map((c, index) => entry(`m${c}`, [sha(c)], { packages: [pkg('x', index + 1)], ci: 'failure' })) }
  assert.deepEqual(classifyMergePoints(perCommit, { branchMerges: branch }).findings.map((item) => item.key), ['defense-health/merge-point/required-fixes-rising', 'defense-health/merge-point/ci-first-red'])
  // 真缺紀錄:第二個合回點(d、e)合回、推送、讀回之後沒記 → 停,讀數 = 最新一個沒被涵蓋的 merge commit
  const later = [...branch, { sha: sha('d'), subject: '合回 vis 包' }, { sha: sha('e'), subject: '合回點 CI 紅修正' }]
  const gap = classifyMergePoints(once, { branchMerges: later, version: '0.1.0-beta.161' })
  assert.equal(gap.ok, false)
  assert.match(gap.reason, /2 個合回 merge commit 不在任何一筆的涵蓋範圍:dddddddd「合回 vis 包」、eeeeeeee「合回點 CI 紅修正」/)
  assert.equal(gap.reading, 'e'.repeat(12))
  assert.equal(gap.trend.length, 1, '漏記仍顯示已量到的點')
  const partial = classifyMergePoints(perCommit, { branchMerges: later })
  assert.ok(partial.partialFindings.some((item) => item.key.endsWith('ci-first-red')), '漏記仍顯示已記錄的首輪失敗')
  assert.deepEqual(partial.findings, [], '缺資料不能斷言連續失敗')
  const states = [false, true].map((green) => ({ ...once.merges[0], covers: [String(green)], ci: { rounds: 2, roundsRead: { state: 'measured', green } } }))
  const trend = classifyMergePoints({ merges: states }, { branchMerges: [] })
  const lines = formatDefenseHealthLines(fullHealth({ mergePoints: trend })).join('\n')
  assert.match(lines, /2 輪仍未綠.*2 輪到綠/)
  assert.match(lines, /次數\(全部版本,2 個合回點\):CI 輪數 自己算出來 2 筆共 4 輪\(到綠 1 筆、範圍收了仍未綠 1 筆\)/, '次數跟趨勢印在一起')
  assert.deepEqual(stopOf(fullHealth({ mergePoints: gap })).findings.map((item) => item.key), [`defense-health/unmeasured/merge-points/${'e'.repeat(12)}`])
  // 點名一次之後再缺:讀數變了 → 舊的點名對不上、再停一次(再驗 B:不帶讀數的鍵點一次就永遠不停)
  const tracked = [...items, { id: 'BL-9', status: 'open', evidence: [`defense-health/unmeasured/merge-points/${'e'.repeat(12)}`] }]
  assert.equal(stopOf(fullHealth({ mergePoints: gap }), tracked).stop, false, '對照組:點名了這一次的缺 → 不停')
  const again = classifyMergePoints(once, { branchMerges: [...later, { sha: sha('f'), subject: '合回 ui 包' }], version: '0.1.0-beta.161' })
  assert.equal(stopOf(fullHealth({ mergePoints: again }), tracked).stop, true, '又一個合回點沒記 → 讀數 ffff… ≠ eeee… → 再停')
  assert.equal(classifyMergePoints({ schemaVersion: 1, merges: [...once.merges, entry('r2', [sha('d'), sha('e')])] }, { branchMerges: later, version: '0.1.0-beta.161' }).ok, true, '對照組:第二個合回點記了一筆')
  // 一筆沒涵蓋任何 merge commit / 同一個 merge commit 記兩次 → 量不到(一筆 = 一個合回點)
  const twice = classifyMergePoints({ schemaVersion: 1, merges: [...once.merges, entry('r1b', [sha('c')])] }, { branchMerges: branch })
  assert.match(twice.reason, /cccccccc 同時記在第 1 筆與第 2 筆/)
  assert.match(classifyMergePoints({ schemaVersion: 1, merges: [{ ...once.merges[0], covers: [] }] }, { branchMerges: [] }).reason, /第 1 筆「r1」沒有涵蓋任何合回 merge commit/)
  // 不拆包的版(分支上 0 個合回 merge commit,再驗 2 B):沒有合回點可記,寫入者也記不進去 → 不要求這一版有一筆、不停
  const noSplit = classifyMergePoints(once, { branchMerges: [], version: '0.1.0-beta.162' })
  assert.equal(noSplit.ok, true, '0 個合回 → 不停(舊判法:這一版沒有紀錄 → 永遠停在這一格)')
  assert.equal(stopOf(fullHealth({ mergePoints: noSplit })).stop, false)
  const noSplitEmpty = classifyMergePoints({ schemaVersion: 1, merges: [] }, { branchMerges: [], version: '0.1.0-beta.162', head: '0123456789abcdef' })
  assert.deepEqual([noSplitEmpty.ok, noSplitEmpty.findings, noSplitEmpty.trend], [true, [], []], '0 筆的 ledger、0 個合回 → 沒有要記的')
  // 對照組:這一版有合回而沒記 → 仍停並指名鍵(讀數 = 沒被涵蓋的 merge commit + 版號)
  const g = { sha: 'g'.repeat(40), subject: '合回 cost 包' }
  const nextVersion = classifyMergePoints(once, { branchMerges: [g], version: '0.1.0-beta.162' })
  assert.match(nextVersion.reason, /1 個合回 merge commit 不在任何一筆的涵蓋範圍:gggggggg「合回 cost 包」/)
  assert.match(nextVersion.reason, /這一版 0\.1\.0-beta\.162 沒有任何合回點紀錄/)
  assert.deepEqual(stopOf(fullHealth({ mergePoints: nextVersion })).findings.map((item) => item.key), [`defense-health/unmeasured/merge-points/${'g'.repeat(12)}+version-0.1.0-beta.162`])
  // 對照組:合回都被涵蓋、但涵蓋它的那筆不是這一版 → 版號這道後備仍會停
  const mislabeled = classifyMergePoints({ schemaVersion: 1, merges: [entry('r9', [g.sha], { version: '0.1.0-beta.161' })] }, { branchMerges: [g], version: '0.1.0-beta.162' })
  assert.equal(mislabeled.reading, 'version-0.1.0-beta.162')
  const blind = classifyMergePoints(once, { branchMerges: null, head: '0123456789abcdef', version: '0.1.0-beta.161' })
  assert.match(blind.reason, /讀不到這條分支的合回 merge commit/, '讀不到 ≠ 沒有合回點')
  assert.equal(blind.reading, 'branch-unreadable@0123456789ab', '讀不到時帶 HEAD:換一個 HEAD 就要重新點名')
  assert.equal(classifyMergePoints(null, { head: '0123456789abcdef' }).reading, 'ledger-unreadable@0123456789ab')
})

test('mergePointCovers(寫入者):新的一筆只涵蓋還沒被任何一筆涵蓋的合回 merge commit;沒有 = 不是新的合回點', () => {
  const sha = (c) => c.repeat(40)
  const reachable = ['a', 'b', 'c', 'd'].map((c) => ({ sha: sha(c), subject: c }))
  assert.deepEqual(mergePointCovers({ schemaVersion: 1, merges: [] }, reachable), reachable.map((merge) => merge.sha), '第一筆涵蓋全部')
  assert.deepEqual(mergePointCovers({ schemaVersion: 1, merges: [{ covers: [sha('a'), sha('b')] }] }, reachable), [sha('c'), sha('d')])
  assert.deepEqual(mergePointCovers({ schemaVersion: 1, merges: [{ covers: reachable.map((merge) => merge.sha) }] }, reachable), [], 'CI 紅修正再推、沒有新的合回 → 空(不寫)')
  assert.equal(mergePointCovers({ schemaVersion: 1, merges: [] }, null), null, '讀不到 ≠ 沒有')
})

test('凍結名單變長(frozenListGrowth):陣列比長度、物件比裡面共幾筆;新出現的名單從 0 算;讀不到 → 量不到', () => {
  const base = { note: 'x', count: 3, orphans: ['a'], manualOnly: { a: '理由一' }, unsourcedThresholds: ['t1', 't2'] }
  assert.deepEqual(frozenListGrowth({ file: 'f.json', base, head: base }).grew, [], '對照組:一樣長')
  assert.deepEqual(frozenListGrowth({ file: 'f.json', base, head: { ...base, unsourcedThresholds: ['t1'] } }).grew, [], '變短不算')
  assert.deepEqual(frozenListGrowth({ file: 'f.json', base, head: { ...base, unsourcedThresholds: ['t1', 't2', 't3'], manualOnly: { a: '理由一', b: '理由二' }, gatesWithoutImplements: ['x'] } }).grew.map((item) => `${item.list} ${item.before}→${item.now}`),
    ['manualOnly 1→2', 'unsourcedThresholds 2→3', 'gatesWithoutImplements 0→1'])
  assert.equal(frozenListGrowth({ file: 'f.json', base: null, head: base }).ok, false)
})

test('每一份登記為只准縮的名單都跟 origin/main 比(G-26):陣列 / 程式碼常數 / 每檔幾筆的總數變長 → 紅;變短、record、整檔已比過的兩個檔 → 不列;讀不到 → 量不到', () => {
  const entry = { kind: 'shrink-only', why: '合成:還清不掉的理由' }
  const registry = { frozenListDue: { 'a.json#debt': entry, 'b.json#files': entry, 'c.mjs#KNOWN': entry, 'd.json#log': { kind: 'record', why: '合成:紀錄,不是名單' }, 'scripts/data/gate-reachability-baseline.json#orphans': entry } }
  const was = { 'a.json': '{"debt":["x"]}', 'b.json': '{"files":{"p":3,"q":1}}', 'c.mjs': "const KNOWN = new Set(['x'])", 'd.json': '{"log":[]}' }
  const run = (now, base = was) => declaredListGrowth({ registry, readText: (file) => now[file], readBase: (file) => (base[file] === undefined ? { state: 'absent', text: null } : { state: base[file] === null ? 'unreadable' : 'read', text: base[file] }) })
  assert.deepEqual([run(was).ok, run(was).total, run(was).grew.length], [true, 3, 0], '對照組:一樣長')
  const longer = { 'a.json': '{"debt":["x","y"]}', 'b.json': '{"files":{"p":5,"q":1}}', 'c.mjs': "const KNOWN = new Set(['x', 'y'])", 'd.json': '{"log":[1,2,3]}' }
  assert.deepEqual(run(longer).grew.map((item) => `${item.list} ${item.before}→${item.now}`), ['a.json#debt 1→2', 'b.json#files 4→6', 'c.mjs#KNOWN 1→2'], '同一個檔多幾筆、鍵沒變多也算變長')
  assert.deepEqual(run(was, longer).grew, [], '變短不算')
  assert.deepEqual(run(was, { ...was, 'a.json': undefined }).grew.map((item) => item.list), ['a.json#debt'], '這條分支新加的名單從 0 算')
  assert.match(run(was, { ...was, 'a.json': null }).reason, /a\.json#debt/, 'origin/main 讀不到 → 量不到')
  assert.match(run({ ...was, 'c.mjs': 'const OTHER = []' }).reason, /c\.mjs#KNOWN/, '這一份找不到了 → 量不到')
  assert.equal(declaredListGrowth({ registry: null }).ok, false)
  assert.deepEqual(defenseFindings(fullHealth({ frozenLists: [run(longer)] }), []).filter((item) => item.kind === 'list-growth').map((item) => item.key), ['defense-health/list-growth/a.json#debt/2', 'defense-health/list-growth/b.json#files/6', 'defense-health/list-growth/c.mjs#KNOWN/2'])
  // 接線:readDefenseHealth 真的把登記的名單比進 findings
  const git = (args) => (args[0] === 'show' ? { ok: true, stdout: args[1].endsWith('a.json') ? was['a.json'] : '{}' } : { ok: true, stdout: '' })
  const health = readDefenseHealth({ ...base, workflowRunFiles: [], githubBatch: (paths) => paths.map(() => ({ ok: false, code: 0, text: '' })), git, readFailureRegistry: () => ({ frozenListDue: { 'a.json#debt': entry } }), readRepoText: (file) => longer[file] ?? '{}' })
  assert.ok(health.findings.some((item) => item.key === 'defense-health/list-growth/a.json#debt/2'))
})

test('名單的同一格多一筆也算變長(G-26):指紋陣列、巢狀 count、gate-reachability 每檔幾段;一樣多不算', () => {
  const grew = (before, now) => declaredListGrowth({ registry: { frozenListDue: { 'a.json#cells': { kind: 'shrink-only', why: '合成:還清不掉的理由' } } }, readText: () => JSON.stringify({ cells: now }), readBase: () => ({ state: 'read', text: JSON.stringify({ cells: before }) }) }).grew.map((item) => `${item.before}→${item.now}`)
  assert.deepEqual(grew({ p: ['x'], q: ['y'] }, { p: ['x', 'z'], q: ['y'] }), ['2→3'])
  assert.deepEqual(grew({ p: { rule: { count: 3, hits: ['a'] } } }, { p: { rule: { count: 8, hits: ['a'] } } }), ['3→8'])
  assert.deepEqual(grew({ p: '理由一', q: ['y'] }, { p: '理由改寫', q: ['w'] }), [])
  assert.deepEqual(grew({ _note: '說明', nightlyOnly: 1, pairs: ['x'] }, { _note: '說明', nightlyOnly: 2, pairs: ['x', 'y'] }), ['3→5'], '說明、計數、名單放在一起的也看得到變長')
  const file = 'scripts/data/gate-reachability-baseline.json'
  assert.deepEqual(frozenListGrowth({ file, base: { ruleCoveragePending: { a: 4 } }, head: { ruleCoveragePending: { a: 14 } } }).grew.map((item) => `${item.before}→${item.now}`), ['4→14'])
  assert.deepEqual(frozenListGrowth({ file, base: { ruleCoveragePending: { a: 4 } }, head: { ruleCoveragePending: { a: 4 } } }).grew, [])
  assert.deepEqual(frozenListGrowth({ file, base: { ruleCoveragePending: ['a', 'b'] }, head: { ruleCoveragePending: { a: 14 } } }).grew, [], '名單換形狀:比有幾項')
})

test('名單變長時 origin/main 的待辦讀不到 → 量不到,不當成點名有效(G-26)', () => {
  const git = (args) => (args[0] !== 'show' ? { ok: true, stdout: '' } : args[1].endsWith('items.json') ? { ok: true, stdout: '壞掉的 JSON' } : { ok: true, stdout: '{"unsourcedThresholds":["t1"]}' })
  const health = readDefenseHealth({ ...base, workflowRunFiles: [], githubBatch: (paths) => paths.map(() => ({ ok: false, code: 0, text: '' })), git, readFrozenList: () => ({ unsourcedThresholds: ['t1', 't2'] }) })
  assert.ok(health.frozenLists.some((list) => !list.ok && /items\.json 讀不到/.test(list.reason ?? '')))
})

test('凍結名單的到期日可寫可不寫(G-15):沒寫 = 只准縮、不過期;寫了就要格式對、90 天內;沒寫理由照紅', () => {
  const today = '2026-12-22'
  const due = { none: { why: '合成:只准縮、不訂期限的名單' }, past: { expires: '2026-12-21', why: '合成:寫了到期日而且過了' }, far: { expires: '2027-06-01', why: '合成:寫了太遠的到期日的名單' }, bad: { expires: '下個月', why: '合成:到期日格式不對的名單' }, noWhy: {} }
  const out = judgeDue({ ids: Object.keys(due), due, today })
  assert.deepEqual([out.missing, out.beyond.map((item) => item.id), out.expired.map((item) => item.id)], [['bad', 'noWhy'], ['far'], ['past']])
})

test('推最後一輪前的知識整理(BL-1573,兩面):沒有紀錄、別版的紀錄、整理之後又做完的項 → 到期;都整理過 → 不出聲;讀不到 → 量不到', () => {
  const version = '0.1.0-beta.90'
  const quoted = [{ date: '2026-12-30', quote: '可以' }]
  const item = (id, extra = {}) => ({ id, status: 'done', doneRef: version, source: quoted, ...extra })
  const now = [
    item('BL-1'), item('BL-2', { doneRef: 'abc1234', orderReason: `排 ${version}。已做完` }),
    item('BL-3', { source: [] }), item('BL-4', { doneRef: '0.1.0-beta.89', orderReason: `排 ${version}` }), item('BL-5', { status: 'open', orderReason: `排 ${version}` }),
  ]
  assert.deepEqual(releaseQuotedDone(now, version), ['BL-1', 'BL-2'], '沒有原話、別版做完、還沒做完的都不算')
  const log = (...messages) => messages.map((message, index) => `${String(index).repeat(40)}\x1f${message}\n\x1e\n`).join('')
  const due = (text, then = now, extra = {}) => releasePruneDue({ version, backlogItems: now, log: text, itemsAt: () => then, ...extra })
  const mark = `prune: 整理\n\nPrune-Release: ${version}\n\nCo-Authored-By: x`
  assert.equal(due(log('fix: a', mark)).state, 'ok')
  const none = due(log('fix: a', '提到 Prune-Release: 0.1.0-beta.90 但不在行首'))
  assert.equal(none.state, 'due')
  assert.match(none.reason, /2 項.*BL-1、BL-2/)
  assert.equal(due(log(mark.replace(version, '0.1.0-beta.9'))).state, 'due', '別版的紀錄不算')
  const later = due(log(mark), [now[0]])
  assert.equal(later.state, 'due', '整理那個 commit 之後才做完的項,整理沒看過它')
  assert.ok(later.reason.includes('BL-2') && !later.reason.includes('BL-1、'), later.reason)
  assert.equal(releasePruneDue({ version, backlogItems: [now[2]], log: '', itemsAt: () => null }).state, 'ok', '沒有帶原話的項 = 不用跑')
  for (const [why, state] of [['分支讀不到', due(null)], ['那時的正本讀不到', due(log(mark), null)], ['版號讀不到', due('', now, { version: null })], ['正本讀不到', due('', now, { backlogItems: null })]]) assert.equal(state.state, 'unmeasured', why)
  assert.equal(recordsReleasePrune(`Prune-Release: ${version} 多的字`, version), false)

  // 接線:readDefenseHealth 讀 git、點名進 findings、印得出來;有未結待辦點名才放行
  const batch = (paths) => paths.map(() => ({ ok: false, code: 0, text: '' }))
  const git = (text) => (args) => (args[0] === 'log' && args[1] === '--format=%H%x1f%B%x1e' ? { ok: true, stdout: text } : args[0] === 'show' && args[1].endsWith(':governance/backlog/items.json') ? { ok: true, stdout: JSON.stringify({ items: now }) } : { ok: true, stdout: '' })
  const read = (text) => readDefenseHealth({ ...base, workflowRunFiles: [], githubBatch: batch, git: git(text), readBacklog: () => now, version })
  const key = `defense-health/skill-due/knowledge-prune/release-${version}`
  const red = read(log('fix: a'))
  assert.ok(red.findings.some((finding) => finding.key === key && finding.trackedBy.length === 0))
  assert.ok(formatDefenseHealthLines(red).some((line) => line.includes('🔔 /knowledge-prune') && line.includes('Prune-Release')))
  assert.ok(!read(log(mark)).findings.some((finding) => finding.key === key))
})

test('readDefenseHealth(BL-313 接線):合回點紀錄、凍結名單(git show origin/main)、CI 時間餘裕都進 findings;每一項帶 trackedBy', () => {
  const batch = fakeBatch([[/ci\.yml\/runs/, { workflow_runs: [] }]])
  const head = { unsourcedThresholds: ['t1', 't2'] }
  const git = (args) => (args[0] === 'show' ? { ok: true, stdout: JSON.stringify({ unsourcedThresholds: ['t1'] }) } : { ok: true, stdout: '' })
  const health = readDefenseHealth({ ...base, workflowRunFiles: [], githubBatch: batch, git, readFrozenList: () => head, readMergeLedger: () => ({ schemaVersion: 1, merges: [] }), ciHeadroom: { ok: true, near: [], trend: { flagged: [{ name: 'Verify static' }] } } })
  const keys = health.findings.map((item) => item.key)
  for (const key of ['defense-health/list-growth/unsourcedThresholds/2', 'defense-health/ci-headroom', 'defense-health/unmeasured/false-reds']) assert.ok(keys.includes(key), `findings 有 ${key}`)
  assert.ok(health.findings.every((item) => Array.isArray(item.trackedBy)))
  assert.ok(!keys.some((key) => key.includes('merge-points')), '分支上 0 個合回、ledger 0 筆 → 合回點沒有要記的,不列')
  assert.equal(defenseMergeStop(health).stop, true)
  const noOrigin = readDefenseHealth({ ...base, workflowRunFiles: [], githubBatch: batch, git: (args) => (args[0] === 'show' ? { ok: false, stdout: '' } : { ok: true, stdout: '' }), readFrozenList: () => head })
  assert.ok(noOrigin.findings.some((item) => item.key === 'defense-health/unmeasured/frozen-lists'), 'origin/main 讀不到 → 量不到,不當成沒變長')
  assert.equal(noOrigin.ciHeadroom, undefined, '沒注入 CI 時間餘裕 → 不列(release:status 一律注入)')
  // 分支上的合回 merge commit(git rev-list)與版號接進 classifyMergePoints;第二個 parent 已在 origin/main 上的(把 main 合進來)不算合回點
  const A = 'a'.repeat(40)
  const B = 'b'.repeat(40)
  const gitMerges = (args) => {
    if (args[0] === 'show') return { ok: true, stdout: JSON.stringify(head) }
    if (args[0] === 'rev-list') return { ok: true, stdout: [
      ['c'.repeat(40), 'p1', '包分支'],
      [A, `p1 ${'c'.repeat(40)}`, '合回 a 包'],
      [B, `p1 ${'d'.repeat(40)}`, '合進 main'],
    ].map((row) => row.join('\x00')).join('\n') }
    return { ok: true, stdout: '' }
  }
  const entryOf = (merge) => ({ id: `m-${merge.slice(0, 1)}`, at: '2026-12-07T00:00:00Z', version: '0.1.0-beta.161', head: merge, covers: [merge], packages: [], ci: { runId: '1', firstReadback: 'success' } })
  const wired = readDefenseHealth({ ...base, workflowRunFiles: [], githubBatch: batch, git: gitMerges, readFrozenList: () => head, readMergeLedger: () => ({ schemaVersion: 1, merges: [entryOf('f'.repeat(40))] }), version: '0.1.0-beta.161' })
  assert.match(wired.mergePoints.reason, /1 個合回 merge commit 不在任何一筆的涵蓋範圍:aaaaaaaa「合回 a 包」/, 'A 沒有被涵蓋')
  assert.doesNotMatch(wired.mergePoints.reason, /bbbbbbbb/, 'B 的第二個 parent 在 origin/main 上(把 main 合進來)不算合回')
  assert.ok(wired.findings.some((item) => item.key === `defense-health/unmeasured/merge-points/${A.slice(0, 12)}`), '鍵帶讀數接到 findings')
  const gitBlind = (args) => (args[0] === 'rev-list' ? { ok: false, stdout: '' } : args[0] === 'rev-parse' ? { ok: true, stdout: `${'9'.repeat(40)}\n` } : gitMerges(args))
  const blindWired = readDefenseHealth({ ...base, workflowRunFiles: [], githubBatch: batch, git: gitBlind, readFrozenList: () => head, readMergeLedger: () => ({ schemaVersion: 1, merges: [entryOf(A)] }), version: '0.1.0-beta.161' })
  assert.equal(blindWired.mergePoints.reading, `branch-unreadable@${'9'.repeat(12)}`, 'HEAD(git rev-parse)接得進來')
  const wiredOk = readDefenseHealth({ ...base, workflowRunFiles: [], githubBatch: batch, git: gitMerges, readFrozenList: () => head, readMergeLedger: () => ({ schemaVersion: 1, merges: [entryOf(A)] }), version: '0.1.0-beta.161' })
  assert.equal(wiredOk.mergePoints.ok, true, '對照組:A 記了;B 不是合回點,不必記')
  const wrongVersion = readDefenseHealth({ ...base, workflowRunFiles: [], githubBatch: batch, git: gitMerges, readFrozenList: () => head, readMergeLedger: () => ({ schemaVersion: 1, merges: [entryOf(A)] }), version: '0.1.0-beta.162' })
  assert.match(wrongVersion.mergePoints.reason, /這一版 0\.1\.0-beta\.162/, '版號接得進來')
  // 顯示用的 trackedBy 跟停點同一個判法:BL-1 的 title 提到 governance-harnesses.yml,舊判法算「處理中」,停點不算 —— 兩邊要一致
  const shown = readDefenseHealth({ ...base, monitors: { a: monitor('governance-harnesses.yml', 114) }, workflowRunFiles: [], githubBatch: batch, git: gitMerges, readFrozenList: () => head, readMergeLedger: () => ({ schemaVersion: 1, merges: [entryOf(A)] }), version: '0.1.0-beta.161' })
  assert.deepEqual(shown.schedules.escalated[0].trackedBy, [], '排程那一行不再說「處理中:BL-1」')
  assert.match(formatDefenseHealthLines(shown).join('\n'), /🚫 排程 governance-harnesses\.yml/)
})

test('合併前停點的停點登記在機器正本:release-workflow.json 合併那一步 stops 有它、release-orchestrator 呼叫 defenseMergeStop', () => {
  const workflow = JSON.parse(readFileSync(new URL('../../../infra/governance/release-workflow.json', import.meta.url), 'utf8'))
  // 0.1.0-beta.167(BL-545):合併那一步另登記產品候選驗證的停點(判定在 release-orchestrator.mjs productCandidateCoverage);防線健康這一個照舊要在
  // 0.1.0-beta.168:再加「公開文字還沒掃」的停點(判定在 scripts/tools/public-push-check.mjs 的紀錄)
  assert.deepEqual(workflow.steps.find((step) => step.id === 'merge').stops, ['defense-escalation-untracked', 'product-verification-missing', 'public-text-unscanned'])
  assert.equal(workflow.steps.filter((step) => step.stops).length, 1, '只有合併那一步有停點')
  const orchestrator = readFileSync(new URL('../../tools/release-orchestrator.mjs', import.meta.url), 'utf8')
  assert.match(orchestrator, /defenseMergeStop\(report\.defenseHealth\)/)
})

test('推送前預看(BL-1513):還在跑的輪與要開的那一輪先算進窗,最舊的被擠出去 → 看得到跑完才會冒出來的重疊候選', async () => {
  const { measureOverlap } = await import('../../lib/defense-overlap.mjs')
  const at = (n) => new Date(Date.UTC(2026, 11, 1) + n * 3600e3).toISOString()
  const make = (id, over = {}) => ({ id, workflow_id: 1, event: 'pull_request', status: 'completed', conclusion: 'success', run_attempt: 1, head_branch: 'p', head_sha: 's', created_at: at(id), ...over })
  // 300 次剛好滿窗;最舊那一次 A 單獨紅(= 反例),後面兩次 A、B 一起紅
  const reds = { 1: ['failure', 'success'], 100: ['failure', 'failure'], 200: ['failure', 'failure'] }
  const runs = Array.from({ length: 300 }, (_, i) => make(300 - i, reds[300 - i] ? { conclusion: 'failure' } : {}))
  const jobsBody = (id, [a, b], over = {}) => ({ total_count: 2, jobs: [['A', a], ['B', b]].map(([name, conclusion], i) => ({ id: id * 10 + i, run_id: id, name, status: 'completed', conclusion, steps: [{ name: `${name} check`, conclusion }], ...over })) })
  const extra = {}
  const raw = (paths) => paths.map((path) => {
    const page = /&page=(\d+)$/.exec(path)
    const id = Number(/runs\/(\d+)\/jobs/.exec(path)?.[1])
    const body = id ? extra[id] ?? jobsBody(id, reds[id]) : { workflow_runs: runs.slice((page[1] - 1) * 100, page[1] * 100) }
    return { ok: true, code: 200, text: JSON.stringify(body) }
  })
  const list = (n) => `repos/o/r/actions/workflows/ci.yml/runs?event=pull_request&status=completed&per_page=100&page=${n}`
  const doc = { jobs: { a: { name: 'A', steps: [{ name: 'A check', run: 'x' }] }, b: { name: 'B', steps: [{ name: 'B check', run: 'y' }] } } }
  const measure = (batch) => {
    const seen = [1, 2, 3].flatMap((n) => JSON.parse(batch([list(n)])[0].text).workflow_runs)
    const jobsByRun = new Map(seen.filter((run) => run.conclusion !== 'success').map((run) => {
      const response = batch([`repos/o/r/actions/runs/${run.id}/jobs?filter=latest&per_page=100`])[0]
      assert.equal(jobListProblem(response, run.id), null, '還沒跑完的 job 也要讀得進來')
      return [String(run.id), JSON.parse(response.text).jobs]
    }))
    return { seen, result: measureOverlap({ history: { ok: true, window: seen.length, runs: seen, jobsByRun }, doc }) }
  }
  const candidates = (batch) => measure(batch).result.candidates.map((pair) => pair.a).sort()
  const upcoming = make(999, { head_branch: 'p' })
  assert.deepEqual(candidates(raw), ['B › B check'], '修前(照現在的讀數):A 還有一次單獨紅,不是候選')
  assert.deepEqual(candidates(batchWithPendingRounds(raw, { upcoming })), ['A › A check', 'B › B check'], '這一推跑完、最舊那次被擠掉 → A 會變成沒人點名的候選,推之前就看得到')
  const { seen } = measure(batchWithPendingRounds(raw, { upcoming }))
  assert.deepEqual([seen.length, new Set(seen.map((run) => run.id)).size, seen[0].id, seen.at(-1).id], [300, 300, 999, 2], '跨頁不重複、不漏')
  // 還在跑的那一輪:已經紅的步驟算數(A 單獨紅 = 反例回來了),還沒跑到的不猜
  extra[500] = jobsBody(500, ['failure', 'success'])
  const live = [make(500, { status: 'in_progress', conclusion: null, head_branch: 'q' })]
  assert.deepEqual(candidates(batchWithPendingRounds(raw, { live, upcoming })), ['B › B check'])
  extra[500] = jobsBody(500, [null, null], { status: 'in_progress', steps: [{ name: 'A check', conclusion: null }] })
  assert.deepEqual(candidates(batchWithPendingRounds(raw, { live, upcoming })), ['A › A check', 'B › B check'], '還沒有結果的步驟不當成反例')
  const down = () => [{ ok: false, code: 502, text: '' }]
  assert.equal(batchWithPendingRounds(down, { upcoming })([list(1)])[0].ok, false, '讀不到照舊是讀不到')
})

test('跑完的那幾輪讀過就沿用(settledReads):第二次不重讀;讀不到、還在跑、不完整、重跑過的都不沿用;讀不到照實回、同一段只試一遍', () => {
  const dir = mkdtempSync(join(tmpdir(), 'settled-reads-'))
  try {
    const listPath = 'repos/o/r/actions/workflows/ci.yml/runs?event=pull_request&status=completed&per_page=100&page=1'
    const jobsPath = (id) => `repos/o/r/actions/runs/${id}/jobs?filter=latest&per_page=100`
    const runs = { 1: 1, 2: 1, 3: 1, 4: 1, 5: 1 } // id → 第幾次嘗試
    const unfinished = new Set()
    const short = new Set()
    const broken = new Map() // id → 一頁最多幾筆才讀得到(0 = 怎麼讀都 502)
    let asked = []
    const github = (paths) => paths.map((path) => {
      asked.push(path)
      const ok = (body) => ({ ok: true, code: 200, text: JSON.stringify(body) })
      if (path === listPath) return ok({ workflow_runs: Object.entries(runs).map(([id, attempt]) => ({ id: Number(id), status: unfinished.has(id) ? 'in_progress' : 'completed', run_attempt: attempt })) })
      const [, id, size, page = 1] = /runs\/(\d+)\/.*per_page=(\d+)(?:&page=(\d+))?/.exec(path)
      if (broken.has(id) && Number(size) > broken.get(id)) return { ok: false, code: 502, text: '' }
      const jobs = Array.from({ length: 60 }, (_, at) => ({ id: at, run_id: Number(id), run_attempt: runs[id], name: `j${at}`, status: 'completed', conclusion: 'success' }))
      return ok({ total_count: short.has(id) ? 61 : 60, jobs: jobs.slice((page - 1) * size, page * size) })
    })
    const store = settledReadStore(dir)
    // 一次 = 一段新的讀(像再推一次);回每一輪的問題(null = 讀全)
    const once = (ids, make = () => settledReads(github, { store })) => {
      const reader = make()
      asked = []
      reader.read([listPath])
      const problems = reader.read(ids.map(jobsPath)).map((response, at) => jobListProblem(response, ids[at]))
      return { reader, problems, jobs: asked.filter((path) => path.includes('/jobs')) }
    }
    broken.set('2', 50)
    broken.set('3', 0)
    const first = once(['1', '2', '3'])
    assert.deepEqual(first.problems, [null, null, 'HTTP 502'], '一頁太大才 502 的,換小一點的頁讀得到;怎麼讀都 502 → 照實讀不到')
    assert.deepEqual(first.jobs.filter((path) => path.includes('/runs/3/')).map((path) => /per_page=(\d+)/.exec(path)[1]), ['100', '50', '25'], '同一個網址不重讀,三種頁各一次就定論')
    assert.deepEqual(first.reader.unread(), [{ runId: '3', problem: 'HTTP 502' }], '指名是哪一輪')
    // 別的段落再問同一輪:直接照實回,不再等一遍
    asked = []
    assert.equal(jobListProblem(first.reader.read([jobsPath('3')])[0], '3'), 'HTTP 502')
    assert.deepEqual(asked, [])
    // 再推一次:讀過的兩輪一個請求都不送,只重讀上次讀不到的;好了就讀得到
    broken.delete('3')
    const second = once(['1', '2', '3'])
    assert.deepEqual([second.problems, [...new Set(second.jobs.map((path) => /runs\/(\d+)/.exec(path)[1]))]], [[null, null, null], ['3']])
    assert.deepEqual(once(['1', '2', '3']).jobs, [])
    // 重跑過 = 另一次嘗試:不拿舊的那一次
    runs[1] = 2
    const rerun = once(['1'])
    assert.equal(rerun.jobs.length, 1)
    assert.equal(JSON.parse(rerun.reader.read([jobsPath('1')])[0].text).jobs[0].run_attempt, 2)
    // 清單說還在跑、讀回不完整:每次都重讀
    unfinished.add('4')
    short.add('5')
    for (const round of [1, 2]) {
      const again = once(['4', '5'])
      assert.deepEqual(again.problems.map((problem) => problem === null), [true, false], `第 ${round} 次`)
      assert.ok(['4', '5'].every((id) => again.jobs.some((path) => path.includes(`/runs/${id}/`))), `第 ${round} 次都要重讀`)
    }
    // 沒讀過 run 清單 = 不知道跑完沒有 → 不沿用
    asked = []
    settledReads(github, { store }).read([jobsPath('2')])
    assert.equal(asked.length, 1)
    // 存檔壞掉 = 沒存過
    for (const name of readdirSync(dir)) writeFileSync(join(dir, name), 'x')
    assert.deepEqual([once(['2']).problems, once(['2']).jobs.length], [[null], 0], '壞檔重讀、讀到就補好')
    // 只留最近用到的幾份
    settledReadStore(dir, { keep: 1 }).prune()
    assert.equal(readdirSync(dir).length, 1)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('某個 commit 的檔案內容不會變:讀過就沿用;收到一半的(對不上 git blob)不存', () => {
  const dir = mkdtempSync(join(tmpdir(), 'settled-files-'))
  try {
    const sha = 'a'.repeat(40)
    const content = Buffer.from('jobs: {}\n')
    const blob = createHash('sha1').update(`blob ${content.length}\0`).update(content).digest('hex')
    const path = `repos/o/r/contents/.github/workflows/ci.yml?ref=${sha}`
    let asked = 0
    let body = { encoding: 'base64', content: content.subarray(0, 4).toString('base64'), sha: blob }
    const read = (of = path) => settledReads((paths) => paths.map(() => { asked += 1; return { ok: true, code: 200, text: JSON.stringify(body) } }), { store: settledReadStore(dir) }).read([of])[0]
    read()
    body = { ...body, content: content.toString('base64') }
    read()
    assert.equal(asked, 2, '收到一半的那次沒有存')
    assert.equal(Buffer.from(JSON.parse(read().text).content, 'base64').toString(), 'jobs: {}\n')
    assert.equal(asked, 2)
    read(path.replace(sha, 'main'))
    read(path.replace(sha, 'main'))
    assert.equal(asked, 4, '分支名會動,不沿用')
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('讀 GitHub 有總時限(withGitHubReadBudget):時間到 → 防線健康量不到、指名哪幾輪、合併前照樣停;開始就印;巢狀沿用外層', () => {
  const ids = [11, 12, 13]
  let clock = 0
  const printed = []
  const fetched = []
  const answer = (body) => ({ ok: true, code: 200, text: JSON.stringify(body) })
  const jobs = (id) => ({ total_count: 1, jobs: [{ id: 1, run_id: id, run_attempt: 1, name: 'A', status: 'completed', conclusion: 'failure', steps: [] }] })
  // 每個 job 清單 60 秒;job 清單的時限一到就照傳輸端的樣子回 timedOut
  const fetch = (paths, { deadline = Infinity } = {}) => paths.map((path) => {
    assert.match(printed[0] ?? '', /^⏳ 測試:讀 GitHub/, '送出第一個請求之前就印')
    fetched.push(path)
    const id = Number(/runs\/(\d+)\/jobs/.exec(path)?.[1])
    if (!id) return path.includes('event=pull_request') ? answer({ workflow_runs: ids.map((run) => ({ id: run, event: 'pull_request', status: 'completed', conclusion: 'failure', run_attempt: 1, head_sha: 'a'.repeat(40), head_branch: 'p' })) }) : { ok: false, code: 404, text: '' }
    if (clock + 60_000 > deadline) return { ok: false, code: 0, text: '', timedOut: true }
    clock += 60_000
    return answer(jobs(id))
  })
  const options = { ms: 100_000, now: () => clock, print: (line) => printed.push(line), store: { get: () => null, set() {}, prune() {} }, fetch }
  const health = withGitHubReadBudget('測試', () => {
    assert.deepEqual(printed, [], '一個請求都還沒送')
    assert.equal(withGitHubReadBudget('裡面', () => 'x', { print: () => assert.fail('巢狀不另開一段') }), 'x')
    return defenseHealthForReport('o/settled-budget', null, { ciHeadroom: { ok: false, reason: 'x' } })
  }, options)
  assert.equal(health.zeroCatch.ok, false)
  assert.match(health.zeroCatch.reason, /run 12 時限內沒讀到、run 13 時限內沒讀到/)
  assert.ok(stopOf(health).findings.some((item) => item.key === 'defense-health/unmeasured/zero-catch'), '讀不到照樣停')
  assert.ok(printed.some((line) => /讀不到 2 輪.*12\(時限內沒讀到\)、13\(時限內沒讀到\)/.test(line)), printed.join('\n'))
  assert.equal(fetched.filter((path) => /runs\/1[23]\/jobs/.test(path)).length, 2, '時間到就不換頁再試')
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

// 修前量法(a1ed7755 scripts/lib/defense-health.mjs zeroCatchCandidates 逐字):最近一次綠的 job 顯示名 vs 失敗 run 的 job 顯示名逐字比。
// 留在測試裡當兩面對照的「修前」那一面(BL-482:拿它跑判定表前兩格要紅 —— 拆格與分片造出假候選);程式裡已換成 zeroCatchSteps。
const legacyZeroCatch = ({ universe, failedRuns }) => {
  const caught = new Set((failedRuns || []).flatMap((run) => run.failedJobs || []))
  return [...new Set(universe || [])].filter((job) => !caught.has(job)).sort()
}

test('零捕獲兩面對照(BL-482):修前量法在「拆格前舊名失敗」「分片 0/6 擋」兩格造出假候選;修後同一份歷史不列', async () => {
  const { zeroCatchSteps } = await import('../../lib/defense-overlap.mjs')
  const oldDoc = { jobs: { 'verify-static': { name: 'Verify static(tsc + tests + build)', steps: [{ name: 'Lint', run: 'npm run lint' }] }, hooks: { name: 'Hook CI replay(${{ matrix.shard }})', steps: [{ name: 'Replay', run: 'node replay.mjs' }] } } }
  const newDoc = { jobs: { 'verify-static': { name: 'Verify static(tsc + tests + build)', strategy: { matrix: { part: ['a', 'b'] } }, steps: [{ name: 'Lint', run: 'npm run lint' }] }, hooks: { name: 'Hook CI replay(${{ matrix.shard }})', steps: [{ name: 'Replay', run: 'node replay.mjs' }] } } }
  const failedJobs = [{ name: 'Verify static(tsc + tests + build)', conclusion: 'failure', steps: [{ name: 'Lint', conclusion: 'failure' }] }, { name: 'Hook CI replay(0/6)', conclusion: 'failure', steps: [{ name: 'Replay', conclusion: 'failure' }] }]
  const greenNames = ['Verify static(tsc + tests + build) (a)', 'Verify static(tsc + tests + build) (b)', 'Hook CI replay(0/6)', 'Hook CI replay(1/6)']
  // 修前:拆格後的 (a)/(b) 與分片 1/6 沒有一個名字逐字對得上失敗清單 → 3 個假候選(紅)
  assert.deepEqual(legacyZeroCatch({ universe: greenNames, failedRuns: [{ failedJobs: failedJobs.map((job) => job.name) }] }), ['Hook CI replay(1/6)', 'Verify static(tsc + tests + build) (a)', 'Verify static(tsc + tests + build) (b)'])
  // 修後:依 head_sha 那一版還原 job 鍵、以步驟為單位 → 兩步都擋過,0 個候選(綠)
  const result = zeroCatchSteps({ runs: [{ id: 1, head_sha: 'old' }], jobsByRun: new Map([['1', failedJobs]]), docsBySha: new Map([['old', oldDoc]]), currentDoc: newDoc, minOpportunities: 1 })
  assert.equal(result.ok, true, JSON.stringify(result))
  assert.deepEqual(result.candidates, [])
  assert.equal(result.caught, 2)
})

test('零捕獲兩面對照(BL-526 讀數前提):GitHub 把超過 100 字的 matrix job 顯示名截成「… (http-closed, up...」→ 改前對不回 job 鍵、整份量不到;改後認得', async () => {
  const { zeroCatchSteps, ciJobKeys, jobFamily } = await import('../../lib/defense-overlap.mjs')
  // 實測 run 49331633863(pkg/hotfix-164 a91c2746)的顯示名與那一版 ci.yml 的 name 範本
  const template = 'Verify fresh consumer(packed release → mirror install → setup:all → build)'
  const doc = { jobs: { 'verify-fresh-consumer': { name: template, strategy: { matrix: { mode: ['http-closed'], round: ['upgrade'] } }, steps: [{ name: 'Install', run: 'node consumer.mjs' }] } } }
  const truncated = `${template} (http-closed, up...`
  const jobs = [{ name: truncated, conclusion: 'failure', steps: [{ name: 'Install', conclusion: 'failure' }] }]
  // 改前的格名後綴樣式(要右括號)= 認不出 → zeroCatchSteps 回 ok: false(紅)
  assert.equal(new RegExp(`^${template.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?: \\([^()]*\\))?$`).test(truncated), false, '對照組:舊樣式真的認不出截斷的名字')
  assert.equal(ciJobKeys(doc)(truncated), 'verify-fresh-consumer')
  assert.equal(ciJobKeys(doc)(`${template} (http-closed, up`), null, '沒有 ... 的半截後綴不是 GitHub 的截斷,不認')
  assert.equal(jobFamily(truncated), template, '假紅 / 重疊歸族也去掉截斷的後綴')
  const result = zeroCatchSteps({ runs: [{ id: 1, head_sha: 's' }], jobsByRun: new Map([['1', jobs]]), docsBySha: new Map([['s', doc]]), currentDoc: doc, minOpportunities: 1 })
  assert.equal(result.ok, true, JSON.stringify(result))
  assert.equal(result.caught, 1)
  assert.deepEqual(result.rows, [{ key: 'verify-fresh-consumer › Install', caught: 1, opportunities: 1 }], 'rows = 每一步的擋下 / 跑完次數(ciJobCost 讀)')
})

test('windowByPrs:最近 N 個 PR(head_branch 第一次出現的順序)的全部 run;不夠 N 個就照實回幾個', () => {
  const runs = [{ id: 6, head_branch: 'c' }, { id: 5, head_branch: 'b' }, { id: 4, head_branch: 'c' }, { id: 3, head_branch: 'a' }, { id: 2, head_branch: 'z' }, { id: 1, head_branch: 'b' }]
  assert.deepEqual(windowByPrs(runs, 3), { runs: runs.filter((run) => run.id !== 2), prs: 3 })
  assert.deepEqual(windowByPrs(runs.slice(0, 2), 3).prs, 2)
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

test('/design-system-audit 的「上次跑」只認驗證器判過「齊」的那一筆,不看證據資料夾裡檔案的時間(BL-1048)', async () => {
  const repo = mkdtempSync(join(tmpdir(), 'defense-health-deep-audit-'))
  assert.ok(repo && repo.length > 5, 'mkdtemp 沒拿到目錄')
  try {
    assert.equal(spawnSync('git', ['init', '-q'], { cwd: repo }).status, 0)
    const gitDirectory = spawnSync('git', ['rev-parse', '--absolute-git-dir'], { cwd: repo, encoding: 'utf8' }).stdout.trim()
    assert.equal(newestDeepAuditEvidence(gitDirectory), null, '還沒有證據 = null(量不到)')
    // 開了頭沒做完:資料夾裡有剛寫的檔(路徑由寫入端自己算,不是本測試手寫)→ 不算稽核過
    ensureRuntimeEvidenceDirectory({ repoRoot: repo, relativePath: 'deep-audit/runs/r1' })
    writeFileSync(resolveRuntimeEvidencePath({ repoRoot: repo, relativePath: 'deep-audit/runs/r1/run-manifest.json' }), '{}')
    assert.equal(newestDeepAuditEvidence(gitDirectory), null, '不完整的紀錄不算數')
    // 驗證器:不齊不記、看的是別處的證據不記;齊了才記,時間 = 驗齊那一刻
    assert.equal(await recordCompletedAudit({ coverageStatus: 'incomplete' }, { repoRoot: repo }), null)
    assert.equal(await recordCompletedAudit({ coverageStatus: 'complete' }, { repoRoot: repo, explicitRoot: '/elsewhere' }), null)
    assert.equal(newestDeepAuditEvidence(gitDirectory), null)
    await recordCompletedAudit({ coverageStatus: 'complete' }, { repoRoot: repo })
    const at = newestDeepAuditEvidence(gitDirectory)
    assert.ok(at instanceof Date && Math.abs(Date.now() - at.getTime()) < 60000, `驗齊的那一筆要讀得到(實得 ${at})`)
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

// BL-479:162 發版在乾淨副本跑,/canonical-reviewer、/governance-health 的紀錄只在 session 專案的 git 目錄 → 防線健康誤判到期、合併前停。
test('remoteRepositoryKey:https / ssh / scp 式 / 帶帳密 / 大小寫 → 同一個鍵;認不得 → null', () => {
  const key = 'github.com/ajenchen/design-system'
  for (const url of ['https://github.com/ajenchen/design-system.git', 'git@github.com:ajenchen/design-system.git', 'ssh://git@github.com/AJenChen/design-system',
    'https://x-access-token:t@github.com/ajenchen/design-system/', 'https://github.com/ajenchen/design-system\n']) assert.equal(remoteRepositoryKey(url), key, url)
  assert.notEqual(remoteRepositoryKey('https://github.com/ajenchen/workspace.git'), key)
  for (const url of ['', null, 'not a url', '/local/path/repo.git']) assert.equal(remoteRepositoryKey(url), null, String(url))
})

test('newestSkillRun 判定表:取最新一筆並寫明來源;讀不到不當成沒有紀錄;都沒有 → none', () => {
  const old = new Date('2026-11-01T00:00:00Z')
  const fresh = new Date('2026-12-12T00:00:00Z')
  assert.deepEqual(newestSkillRun([{ gitDirectory: '/own', result: { state: 'read', at: old } }, { gitDirectory: '/session', result: { state: 'read', at: fresh } }]),
    { state: 'read', at: fresh, from: '/session' })
  assert.deepEqual(newestSkillRun([{ gitDirectory: '/own', result: { state: 'unreadable', reason: '壞檔' } }, { gitDirectory: '/session', result: { state: 'read', at: fresh } }]),
    { state: 'read', at: fresh, from: '/session' })
  assert.deepEqual(newestSkillRun([{ gitDirectory: '/own', result: { state: 'none' } }, { gitDirectory: '/session', result: { state: 'unreadable', reason: '壞檔' } }]),
    { state: 'unreadable', reason: '壞檔' })
  assert.deepEqual(newestSkillRun([{ gitDirectory: '/own', result: { state: 'none' } }, { gitDirectory: '/session', result: { state: 'none' } }]), { state: 'none' })
  assert.deepEqual(newestSkillRun([{ gitDirectory: '/own', result: { state: 'read', at: new Date('x') } }]), { state: 'none' }, '日期壞掉的不算讀到')
  assert.equal(lastSkillRunAcross([], 'governance-health').state, 'unreadable')
  // 同族:deep audit 證據各份取最新;都沒有 / 日期壞掉 → null(量不到,不是剛跑過)
  const audits = { '/own': null, '/session': fresh, '/old': old, '/bad': new Date('x') }
  assert.equal(newestDeepAuditEvidenceAcross(['/own', '/session', '/old'], { read: (dir) => audits[dir] }), fresh)
  assert.equal(newestDeepAuditEvidenceAcross(['/own', '/bad'], { read: (dir) => audits[dir] }), null)
  assert.equal(newestDeepAuditEvidenceAcross([], { read: () => fresh }), null)
  let reads = 0
  lastSkillRunAcross(['/a', '/a', null], 'governance-health', { read: () => { reads += 1; return { state: 'none' } } })
  assert.equal(reads, 1, '重複的目錄只讀一次、空值略過')
})

test('技能紀錄跨副本真檔來回:只在 session 專案記 → 只讀副本到期(162 的失敗)、讀兩份不到期;同一個 repo 才收', async () => {
  const base = mkdtempSync(join(tmpdir(), 'defense-health-skill-across-'))
  assert.ok(base && base.length > 5, 'mkdtemp 沒拿到目錄')
  try {
    const makeRepo = (name, origin) => {
      const dir = join(base, name)
      mkdirSync(dir)
      assert.equal(spawnSync('git', ['init', '-q'], { cwd: dir }).status, 0)
      if (origin) assert.equal(spawnSync('git', ['remote', 'add', 'origin', origin], { cwd: dir }).status, 0)
      return { dir, gitDirectory: spawnSync('git', ['rev-parse', '--absolute-git-dir'], { cwd: dir, encoding: 'utf8' }).stdout.trim() }
    }
    const session = makeRepo('session', 'git@github.com:ajenchen/design-system.git')
    const clone = makeRepo('clone', 'https://github.com/ajenchen/design-system.git')
    const stranger = makeRepo('stranger', 'https://github.com/ajenchen/workspace.git')
    const bare = makeRepo('bare', null)
    await recordSkillRun({ repoRoot: session.dir, skill: 'canonical-reviewer' })
    // /canonical-reviewer 的到期由 dueHumanReviews 判(failure-class-registry 的 humanDue 列;AI 執行 → 鍵 skill-due/canonical-reviewer)
    const row = { id: 'skill:canonical-reviewer', humanDue: { when: 'touched', paths: ['AGENTS.md'], runBy: 'ai', source: { file: 'AGENTS.md', quote: 'x' } } }
    const touchedAt = new Date(Date.now() - 3600000)
    const state = (lastRun) => dueHumanReviews({ rows: [row], branchChanges: [{ at: touchedAt, files: [{ path: 'AGENTS.md', status: 'M' }] }], lastRun })
      .find((item) => item.skill === 'canonical-reviewer')?.state
    // 對照組:修前只讀副本自己的 git 目錄 → 沒有紀錄 → 到期(162 合併前停的那一項)
    assert.equal(lastSkillRun(clone.gitDirectory, 'canonical-reviewer').state, 'none')
    assert.equal(state((skill) => lastSkillRun(clone.gitDirectory, skill)), 'due')
    // 發版同意指向 session 專案(收據目錄 = <repo>/.git/governance-runtime/release-consent)
    const consentOf = (repo) => ({ GOVERNANCE_RELEASE_CONSENT_DIR: join(repo.gitDirectory, 'governance-runtime', 'release-consent') })
    const dirs = skillRunGitDirectories(clone.gitDirectory, { env: consentOf(session) })
    assert.deepEqual(dirs, [clone.gitDirectory, session.gitDirectory], 'https 與 ssh 寫法的同一個 repo 要收')
    const across = lastSkillRunAcross(dirs, 'canonical-reviewer')
    assert.equal(across.state, 'read')
    assert.equal(across.from, session.gitDirectory)
    assert.equal(state((skill) => lastSkillRunAcross(dirs, skill)), 'ok')
    // 不是同一個 repo / 讀不到 origin / 沒設開關 → 只讀自己的
    assert.deepEqual(skillRunGitDirectories(clone.gitDirectory, { env: consentOf(stranger) }), [clone.gitDirectory])
    assert.deepEqual(skillRunGitDirectories(clone.gitDirectory, { env: consentOf(bare) }), [clone.gitDirectory])
    assert.deepEqual(skillRunGitDirectories(bare.gitDirectory, { env: consentOf(session) }), [bare.gitDirectory], '自己讀不到 origin 也不收別份')
    assert.deepEqual(skillRunGitDirectories(clone.gitDirectory, { env: {} }), [clone.gitDirectory])
    assert.deepEqual(skillRunGitDirectories(null, { env: consentOf(session) }), [])
  } finally {
    rmSync(base, { recursive: true, force: true })
  }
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
  // newFolder:新增的檔落在 origin/main 已經有的資料夾(把既有規格拆成兩檔)→ 不列;新資料夾(新元件)→ 照列;讀不到 origin/main 的樹 → 照列(BL-460)
  const newComponent = { ...gate, humanDue: { ...gate.humanDue, newFolder: true } }
  const split = [{ at: at('2026-12-05T00:00:00Z'), files: [{ status: 'A', path: 'fixture/components/Field/field-interaction.spec.md' }] }]
  const onMain = (dir) => dir === 'fixture/components/Field'
  const dueSkills = (args) => dueHumanReviews({ lastRun: none, ...args }).map((item) => item.skill)
  assert.deepEqual(dueSkills({ rows: [newComponent], branchChanges: split, folderOnMain: onMain }), [], '只搬子規格不是新元件')
  assert.deepEqual(dueSkills({ rows: [gate], branchChanges: split, folderOnMain: onMain }), ['component-quality-gate'], '對照組:沒有 newFolder 時同一筆會列(修前)')
  assert.deepEqual(dueSkills({ rows: [newComponent], branchChanges: changes, folderOnMain: onMain }), ['component-quality-gate'], '新元件資料夾照列')
  assert.deepEqual(dueSkills({ rows: [newComponent], branchChanges: split, folderOnMain: () => null }), ['component-quality-gate'], '讀不到 origin/main 的樹 → 不當成舊資料夾')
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
  assert.match(bothDue, /👀 \/component-quality-gate:該由人看 —— .*連帶該跑.*\/ux-audit/)
  assert.doesNotMatch(bothDue, /\/ux-audit:該由人看/, 'chained 列不印成「該由人看」')
  assert.equal(bothDue.split('\n').filter((line) => line.includes('/ux-audit')).length, 1, 'child 併在 parent 那一行,不另起一行')
  assert.match(formatDefenseHealthLines({ schedules: null, humanReviews: chainedOut, humanRowsDeclared: 2 }).join('\n'), /ⓘ \/component-quality-gate:.*連帶該跑.*\/ux-audit/, 'parent 跑過、child 沒跑 → parent 那一行仍帶連帶該跑')
  const allRan = dueHumanReviews({ rows: [gate, child], branchChanges: changes, lastRun: () => ({ state: 'read', at: at('2026-12-08T00:00:00Z') }) })
  assert.doesNotMatch(formatDefenseHealthLines({ schedules: null, humanReviews: allRan, humanRowsDeclared: 2 }).join('\n'), /ux-audit/, 'child 跑過 → 不再出現')
  assert.match(formatDefenseHealthLines({ schedules: null, humanReviews: [chainedOut[1]], humanRowsDeclared: 1 }).join('\n'), /🔧 \/ux-audit:該跑\(AI 執行;跟著 \/component-quality-gate\)/)
  const orphanChild = { ...child, humanDue: { ...child.humanDue, parent: 'skill:design-system-audit' } }
  assert.deepEqual(dueHumanReviews({ rows: [orphanChild], branchChanges: changes, lastRun: none }), [], 'parent 是機械觸發(不在人為列裡)→ 跟著 parent 跑,不另提')
  // runBy: 'ai'(0.1.0-beta.161 trig2c 價值閘 ③;canonical-reviewer「use after material canonical edits」):路徑條件照常算,
  // 但印「🔧 該跑(AI 執行)」,不印「👀 該由人看」;跑過 → ⓘ;讀不到 → 量不到
  const aiReviewer = { ...reviewer, humanDue: { ...reviewer.humanDue, runBy: 'ai' } }
  const aiOut = dueHumanReviews({ rows: [aiReviewer], branchChanges: changes, lastRun: none })
  assert.deepEqual(aiOut.map((item) => [item.skill, item.state, item.runBy]), [['canonical-reviewer', 'due', 'ai']])
  const aiLines = formatDefenseHealthLines({ schedules: null, humanReviews: aiOut, humanRowsDeclared: 1 }).join('\n')
  assert.match(aiLines, /🔧 \/canonical-reviewer:該跑\(AI 執行\).*work-process\.md.*--record-run=canonical-reviewer/)
  assert.doesNotMatch(aiLines, /canonical-reviewer:該由人看/, 'runBy ai 不印成「該由人看」')
  const aiHealth = fullHealth({ humanReviews: [...aiOut, chainedOut[1]] })
  const aiStop = defenseMergeStop({ ...aiHealth, findings: defenseFindings(aiHealth, items) })
  assert.deepEqual(aiStop.findings.map((item) => item.key), ['defense-health/skill-due/canonical-reviewer', 'defense-health/skill-due/ux-audit'], 'AI 執行的列沒跑也沒點名 → 停,鍵是 skill-due(BL-313 閉合 + trig2c 不叫該由人看)')
  assert.ok(aiStop.findings.every((item) => !/該由人看/.test(item.detail)), '停點列出的說明不寫「該由人看」')
  assert.match(formatDefenseHealthLines({ schedules: null, humanReviews: dueHumanReviews({ rows: [aiReviewer], branchChanges: changes, lastRun: ran('2026-12-06T01:00:00Z') }), humanRowsDeclared: 1 }).join('\n'), /ⓘ \/canonical-reviewer:上次執行紀錄晚於/)
  assert.match(formatDefenseHealthLines({ schedules: null, humanReviews: dueHumanReviews({ rows: [aiReviewer], branchChanges: null, lastRun: none }), humanRowsDeclared: 1 }).join('\n'), /⚠️ \/canonical-reviewer:量不到/)
  // requested:只在 user 要求時跑,沒有檔案改動可比 → 不提(也不量不到)
  const service = { id: 'skill:prototype', humanDue: { when: 'requested', source: { file: 'x/SKILL.md', quote: 'Invoke via /prototype ONLY when user explicitly uses the words' } } }
  assert.deepEqual(dueHumanReviews({ rows: [service], branchChanges: changes, lastRun: none }), [])
  assert.deepEqual(dueHumanReviews({ rows: [service], branchChanges: null, lastRun: none }), [], 'requested 不靠分支改動,讀不到分支也不列')
  // 印出來:👀 + 記錄指令;這一項發現進 defenseFindings(沒有未結待辦點名、也沒有執行紀錄 → 合併前停,BL-313)
  const lines = formatDefenseHealthLines({ schedules: null, shouldFire: [], humanReviews: out, humanRowsDeclared: 2 }).join('\n')
  assert.match(lines, /👀 \/component-quality-gate:該由人看 —— .*rating\.spec\.md.*--record-run=component-quality-gate/)
  const humanHealth = fullHealth({ humanReviews: out })
  assert.deepEqual(defenseMergeStop({ ...humanHealth, findings: defenseFindings(humanHealth, items) }).findings.map((item) => item.key), ['defense-health/human-due/component-quality-gate', 'defense-health/human-due/canonical-reviewer'], 'due 的每一列沒人點名 → 停並逐列指名')
  assert.match(formatDefenseHealthLines({ schedules: null, humanReviews: [], humanRowsDeclared: 3 }).join('\n'), /宣告了到期條件的 3 列,這條分支都沒碰到/)
  assert.match(formatDefenseHealthLines({ schedules: null }).join('\n'), /人為觸發\(該由人看\):量不到/)
})

test('parseBranchChanges:git log -z --format=%x1e%cI --name-status 的真輸出;檔名有中文與空白照樣讀對;改名取新路徑;時間讀不出 → null(量不到)', () => {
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
    assert.equal(git('mv', 'docs/a.md', 'docs/丙 丁.md').status, 0); assert.equal(git('commit', '-qm', 'rename').status, 0)
    const log = git('log', '-z', '--format=%x1e%cI', '--name-status', 'main..HEAD')
    assert.equal(log.status, 0)
    const parsed = parseBranchChanges(log.stdout)
    assert.equal(parsed.length, 2)
    assert.deepEqual(parsed.flatMap((commit) => commit.files).map((file) => `${file.status} ${file.path}`).sort(), ['A docs/b.spec.md', 'R docs/丙 丁.md'])
    assert.ok(parsed.every((commit) => commit.at instanceof Date && !Number.isNaN(commit.at.getTime())))
    assert.equal(parseBranchChanges('\x1enot-a-date\0\nM\0x\0'), null)
    assert.equal(parseBranchChanges(git('log', '--format=%x1e%cI', '--name-status', 'main..HEAD').stdout), null, '對照組:不帶 -z 的輸出讀不懂 → 量不到,不是 0 個檔')
    assert.deepEqual(parseBranchChanges(''), [])
  } finally {
    rmSync(repo, { recursive: true, force: true })
  }
})

test('readDefenseHealth:人為觸發列交給 dueHumanReviews;git log 讀不到 → 量不到', () => {
  const rows = [{ id: 'skill:canonical-reviewer', humanDue: { when: 'changed', paths: ['fixture/AGENTS.md'], source: { file: 'x', quote: 'use after material canonical edits' } } }]
  const batch = fakeBatch([[/ci\.yml\/runs/, { workflow_runs: [] }]])
  const git = (ok) => (args) => (args.includes('--name-status') ? { ok, stdout: '\x1e2026-12-06T00:00:00+08:00\0\nM\0fixture/AGENTS.md\0' } : { ok: true, stdout: '' })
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
    { id: 1, event: 'pull_request', status: 'completed', conclusion: 'success', run_attempt: 2, head_branch: 'feature/a', head_sha: 'b'.repeat(40) },
    { id: 2, event: 'pull_request', status: 'completed', conclusion: 'failure', run_attempt: 1, head_branch: 'feature/a', head_sha: 'a'.repeat(40) },
  ] }
  const CURRENT_CI = { jobs: {
    static: { name: 'Verify static', steps: [{ name: 'Unit tests', run: 'npm test' }] },
    lint: { name: 'Lint', steps: [{ name: 'ESLint', run: 'npm run lint' }] },
    docs: { name: 'Docs', steps: [{ name: 'Build docs', run: 'npm run docs' }] },
  } }
  const attemptJobs = { total_count: 2, jobs: [{ run_id: 1, name: 'Verify static', conclusion: 'failure' }, { run_id: 1, name: 'Lint', conclusion: 'success' }] }
  const failedJobs = { total_count: 3, jobs: [
    { run_id: 2, name: 'Lint', conclusion: 'failure', steps: [{ name: 'ESLint', conclusion: 'failure' }] },
    { run_id: 2, name: 'Verify static', conclusion: 'success', steps: [{ name: 'Unit tests', conclusion: 'success' }] },
    { run_id: 2, name: 'Docs', conclusion: 'success', steps: [{ name: 'Build docs', conclusion: 'success' }] },
  ] }
  const ok = readDefenseHealth({
    ...base, workflowRunFiles: [], readWorkflowDoc: () => CURRENT_CI,
    readCiDocsAt: (shas) => new Map(shas.map((sha) => [sha, sha === 'a'.repeat(40) ? CURRENT_CI : null])),
    githubBatch: fakeBatch([[/ci\.yml\/runs/, runs], [/runs\/1\/attempts\/1\/jobs/, attemptJobs], [/runs\/2\/jobs/, failedJobs]]),
  })
  assert.deepEqual(ok.falseReds.families.map((family) => family.job), ['Verify static'])
  // 零捕獲:母體 = 現行 ci.yml 的步驟;失敗那一次依 head_sha 讀那一版 ci.yml(這裡注入)還原 job 鍵 —— Lint 擋過,Docs / Verify static 跑完 1 次 < 門檻 → 量不到
  assert.equal(ok.zeroCatch.ok, true, JSON.stringify(ok.zeroCatch))
  assert.deepEqual(ok.zeroCatch.candidates, [])
  assert.deepEqual(ok.zeroCatch.unmeasured.map((row) => row.key), ['docs › Build docs', 'static › Unit tests'])
  assert.equal(ok.zeroCatch.caught, 1)
  assert.equal(ok.zeroCatch.prs, 1)
  assert.match(formatDefenseHealthLines(ok).join('\n'), /零捕獲量不到\(跑完不到 3 次/)
  // 那一版 ci.yml 讀不到(git 與 contents API 都沒有)→ 量不到,不讀成零捕獲
  const blind = readDefenseHealth({ ...base, workflowRunFiles: [], readWorkflowDoc: () => CURRENT_CI, githubBatch: fakeBatch([[/ci\.yml\/runs/, runs], [/runs\/1\/attempts\/1\/jobs/, attemptJobs], [/runs\/2\/jobs/, failedJobs]]) })
  assert.equal(blind.zeroCatch.ok, false)
  assert.match(blind.zeroCatch.reason, /ci\.yml 讀不到/)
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

test('readDefenseHealth:CI 一輪超過 100 個 job → 補讀第 2 頁讀全(BL-499 之後 101 個);第 2 頁讀不到或回成第 1 頁 → 照舊量不到', () => {
  // 0.1.0-beta.165 合回 main 時改寫:原題(main d74b0a35)對的是 main 那一版零捕獲(以 job 名算候選);本分支 BL-482 把零捕獲改成依 head_sha
  // 讀那一版 ci.yml、以步驟算,所以 fixture 補上 head_branch / head_sha / 那一版 ci.yml。要保證的性質不變:第 2 頁補讀到 → 讀全、第 2 頁失敗的 job 有算進去;
  // 第 2 頁讀不到或回成第 1 頁 → 不完整、量不到。
  const runs = { workflow_runs: [
    { id: 1, event: 'pull_request', status: 'completed', conclusion: 'success', run_attempt: 1, head_branch: 'feature/a', head_sha: 'b'.repeat(40) },
    { id: 2, event: 'pull_request', status: 'completed', conclusion: 'failure', run_attempt: 1, head_branch: 'feature/a', head_sha: 'a'.repeat(40) },
  ] }
  const CURRENT_CI = { jobs: {
    lint: { name: 'Lint', steps: [{ name: 'ESLint', run: 'npm run lint' }] },
    docs: { name: 'Docs', steps: [{ name: 'Build docs', run: 'npm run docs' }] },
  } }
  const page1 = { total_count: 101, jobs: Array.from({ length: 100 }, (_, i) => ({ id: 2000 + i, run_id: 2, name: `Job ${i}`, conclusion: 'success' })) }
  const green = [/runs\/1\/jobs/, { total_count: 2, jobs: [{ id: 1, run_id: 1, name: 'Docs', conclusion: 'success' }, { id: 2, run_id: 1, name: 'Lint', conclusion: 'success' }] }]
  const read = (routes) => readDefenseHealth({
    ...base, workflowRunFiles: [], readWorkflowDoc: () => CURRENT_CI,
    readCiDocsAt: (shas) => new Map(shas.map((sha) => [sha, sha === 'a'.repeat(40) ? CURRENT_CI : null])),
    githubBatch: fakeBatch([[/ci\.yml\/runs/, runs], ...routes, green]),
  })
  const full = read([
    [/runs\/2\/jobs\?filter=latest&per_page=100&page=2$/, { total_count: 101, jobs: [{ id: 2100, run_id: 2, name: 'Docs', conclusion: 'failure', steps: [{ name: 'Build docs', conclusion: 'failure' }] }] }],
    [/runs\/2\/jobs\?filter=latest&per_page=100$/, page1],
  ])
  assert.equal(full.zeroCatch.ok, true, `第 2 頁補讀到 → 讀全,不是量不到:${JSON.stringify(full.zeroCatch)}`)
  assert.equal(full.zeroCatch.caught, 1, '第 2 頁那個失敗的 job(Docs › Build docs)有算進去')
  const missing = read([[/runs\/2\/jobs\?filter=latest&per_page=100$/, page1]])
  assert.equal(missing.zeroCatch.ok, false, '第 2 頁讀不到(404)→ 不完整、量不到')
  assert.match(missing.zeroCatch.reason, /1 次失敗或被取代的 job 清單讀不到或不完整/)
  const repeated = read([[/runs\/2\/jobs/, page1]])
  assert.equal(repeated.zeroCatch.ok, false, '第 2 頁回成第 1 頁 → 依 id 去重後仍 100 < 101,不當成讀全')
})

test('門檻名單摘要(readThresholdLedger):沒有出處幾個、@value-role 標記幾個各類幾個;讀不到 → 量不到(0.1.0-beta.161 trig2c N3)', () => {
  const root = mkdtempSync(join(tmpdir(), 'threshold-ledger-'))
  try {
    assert.equal(readThresholdLedger(root).state, 'unreadable', '沒有 baseline → 量不到,不當成 0')
    mkdirSync(join(root, 'scripts', 'data'), { recursive: true })
    writeFileSync(join(root, 'scripts', 'data', 'gate-reachability-baseline.json'), JSON.stringify({ unsourcedThresholds: ['a.mjs:X_MAX=1'] }))
    assert.equal(readThresholdLedger(root).state, 'unreadable', '沒有 valueRoles 陣列 → 量不到')
    writeFileSync(join(root, 'scripts', 'data', 'gate-reachability-baseline.json'), JSON.stringify({ unsourcedThresholds: ['a.mjs:X_MAX=1', 'b.mjs:Y_MS=2'], valueRoles: ['c.mjs:W_PX=fixture', 'd.mjs:Z_MS=control-injection', 'e.mjs:V_PX=fixture'] }))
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

test('凍結名單的檔壞掉(不是 JSON)→ 紅並指名那一份,不當成沒有名單(BL-1551)', () => {
  const id = 'scripts/x-baseline.json#debt'
  const judged = (text) => judgeFrozenLists({ units: [], declared: { [id]: { kind: 'record', why: '量測紀錄,不是只准縮的名單' } }, today: '2026-01-01', locate: (one) => locateList(one, text) }).errors
  assert.deepEqual(judged('{"debt":[1]}'), [])
  assert.ok(judged('{壞掉').some((line) => line.startsWith(`${id}:宣告有、實際沒有`)))
})

test('凍結名單到期 → 合併前停(G5):只看 shrink-only、到期日當天不算過期、鍵 defense-health/frozen-list-due/<檔>#<欄位>;registry 讀不到 = 量不到', () => {
  const reader = { path: 'scripts/lib/defense-health.mjs', does: '合成:印長度與到期日,過期停' }
  const registry = { frozenListDue: {
    'scripts/x-baseline.json#debt': { kind: 'shrink-only', expires: '2027-03-07', why: '合成:三月初到期的名單', reader },
    'scripts/x-baseline.json#later': { kind: 'shrink-only', expires: '2027-06-01', why: '合成:六月才到期的名單', reader },
    'scripts/x-baseline.json#totals': { kind: 'record', why: '合成:合計,不是名單' },
  } }
  const K = 'defense-health/frozen-list-due/scripts/x-baseline.json#debt'
  assert.deepEqual(frozenListDueFindings({ registry, today: '2027-03-07', backlogItems: [] }).expired, [], '到期日當天不算過期')
  const texts = { 'scripts/x-baseline.json': JSON.stringify({ debt: ['a', 'b', 'c'], later: { k1: 1 }, totals: { n: 3 } }) }
  const found = frozenListDueFindings({ registry, today: '2027-03-08', backlogItems: [], readText: (file) => texts[file] })
  assert.equal(found.total, 2, 'record 不算一份只准縮的名單')
  assert.deepEqual(found.lists.map((item) => `${item.id}=${item.length}@${item.expires}`), ['scripts/x-baseline.json#debt=3@2027-03-07', 'scripts/x-baseline.json#later=1@2027-06-01'], '逐份量長度(陣列算元素、物件算鍵)')
  assert.deepEqual(found.unmeasured, [])
  const blind = frozenListDueFindings({ registry, today: '2027-03-01', backlogItems: [], readText: () => { throw new Error('讀不到') } })
  assert.deepEqual(blind.unmeasured, ['scripts/x-baseline.json#debt', 'scripts/x-baseline.json#later'], '檔讀不到 → 長度量不到,不當 0')
  assert.deepEqual(defenseFindings({ frozenListDue: blind }, []).map((item) => item.key).filter((key) => key.includes('frozen-list-')), ['defense-health/unmeasured/frozen-list-length'])
  assert.deepEqual(found.expired.map((item) => item.key), [K], '只有過期的那一份;還沒到期與 record 不列')
  const ours = (frozenListDue, items = []) => defenseFindings({ frozenListDue }, items).filter((item) => item.kind === 'frozen-list-due' || item.key === 'defense-health/unmeasured/frozen-list-due')
  assert.equal(defenseMergeStop({ findings: ours(found) }).stop, true, '過期又沒人點名 → 停')
  assert.deepEqual(defenseMergeStop({ findings: ours(found) }).findings.map((item) => item.key), [K])
  const named = frozenListDueFindings({ registry, today: '2027-03-08', backlogItems: [{ id: 'BL-20', status: 'open', evidence: [K] }] })
  assert.equal(defenseMergeStop({ findings: ours(named, [{ id: 'BL-20', status: 'open', evidence: [K] }]) }).stop, false, '未結待辦整條點名 → 不停')
  assert.equal(frozenListDueFindings({ registry: null, today: '2027-03-08', backlogItems: [] }), null)
  assert.deepEqual(ours(null).map((item) => item.key), ['defense-health/unmeasured/frozen-list-due'], 'registry 讀不到 → 量不到(不是 0 份)')
  const printed = formatDefenseHealthLines({ schedules: null, frozenListDue: found }).join('\n')
  assert.match(printed, /🚫 凍結名單到期:只准縮的名單 2 份、寫了到期日 2 份,過期 1 份/)
  assert.match(printed, /scripts\/x-baseline\.json#debt:3 筆,到期 2027-03-07/, '逐份印長度與到期日')
  assert.match(printed, /scripts\/x-baseline\.json#later:1 筆,到期 2027-06-01/)
  assert.match(formatDefenseHealthLines({ schedules: null, frozenListDue: blind }).join('\n'), /#debt:長度量不到,到期 2027-03-07/)
  assert.match(formatDefenseHealthLines({ schedules: null, frozenListDue: null }).join('\n'), /凍結名單到期:量不到/)
})

test('失效類別的發現收進合併前停點(G8 接 cost 的 defenseFindings):protected 類沒有會紅的防線 → 停並指名;都有證明 → 沒有這種發現;表讀不到 → 量不到', () => {
  const coverage = (proven) => ({ rows: [{ id: 'cls-a', status: 'protected', defenses: ['check:x'], proven: proven ? [{ id: 'check:x', via: 'selftest', evidence: 'scripts/x.mjs --selftest' }] : [] }, { id: 'cls-j', status: 'judgment', defenses: ['skill:y'], proven: [] }], errors: [], totals: {} })
  const ours = (failureClasses) => defenseFindings({ failureClasses }, []).filter((item) => item.kind === 'failure-class' || item.key === 'defense-health/unmeasured/failure-classes')
  assert.deepEqual(ours(coverage(false)).map((item) => item.key), ['defense-health/failure-class/cls-a'], 'protected 沒證明 → 一項;judgment 不要求證明')
  assert.equal(defenseMergeStop({ findings: ours(coverage(false)) }).stop, true)
  assert.deepEqual(ours(coverage(true)), [], '都有證明 → 沒有這種發現')
  assert.deepEqual(ours({ error: '讀不到 registry' }).map((item) => item.key), ['defense-health/unmeasured/failure-classes'])
  assert.deepEqual(defenseFindings({}, []).filter((item) => item.key.includes('failure-class')), [], '沒讀這一段(undefined)不憑空生出發現')
})

test('readDefenseHealth 實際順序(G5 / G8):失效類別與凍結名單在算 findings 之前讀進來 → 進得了合併前停點;逐份印長度與到期日', () => {
  const batch = fakeBatch([[/ci\.yml\/runs/, { workflow_runs: [] }]])
  const git = () => ({ ok: true, stdout: '' })
  const coverage = { rows: [{ id: 'cls-a', status: 'protected', defenses: ['check:x'], proven: [] }], errors: [], totals: {} }
  const registry = { frozenListDue: { 'scripts/x-baseline.json#debt': { kind: 'shrink-only', expires: '2027-03-07', why: '合成:三月初到期的名單', reader: { path: 'scripts/lib/defense-health.mjs', does: '合成:印長度與到期日' } } } }
  const texts = { 'scripts/x-baseline.json': JSON.stringify({ debt: ['a', 'b', 'c'] }) }
  const read = (overrides = {}) => readDefenseHealth({ ...base, workflowRunFiles: [], githubBatch: batch, git, readFailureClasses: () => coverage, readFailureRegistry: () => registry, readRepoText: (file) => texts[file], now: new Date('2027-03-08T00:00:00Z'), ...overrides })
  const health = read()
  const stop = defenseMergeStop(health)
  assert.equal(stop.stop, true)
  const stopKeys = stop.findings.map((item) => item.key)
  assert.ok(stopKeys.includes('defense-health/failure-class/cls-a'), `失效類別的發現在停點裡(實得 ${stopKeys.join(' | ')})`)
  assert.ok(stopKeys.includes('defense-health/frozen-list-due/scripts/x-baseline.json#debt'), '過期的凍結名單在停點裡')
  assert.deepEqual(health.frozenListDue.lists, [{ id: 'scripts/x-baseline.json#debt', expires: '2027-03-07', length: 3 }])
  assert.match(formatDefenseHealthLines(health).join('\n'), /scripts\/x-baseline\.json#debt:3 筆,到期 2027-03-07/)
  const proven = read({ readFailureClasses: () => ({ ...coverage, rows: [{ ...coverage.rows[0], proven: [{ id: 'check:x', via: 'selftest', evidence: 'x' }] }] }) })
  assert.ok(!proven.findings.some((item) => item.key.startsWith('defense-health/failure-class/')), '都有證明 → 停點裡沒有失效類別')
  const broken = read({ readFailureClasses: () => { throw new Error('讀不到 registry') } })
  assert.ok(broken.findings.some((item) => item.key === 'defense-health/unmeasured/failure-classes'), '讀失效類別丟錯 → 量不到,照樣點名')
})

test('目標缺口表(BL-341 G2):缺口 18 → 19 沒點名 → 停、點名 → 過;這一版沒有覆蓋核對 → 發現、有 → 無、檔讀不到 → 量不到;release:status 那一行', () => {
  assert.ok(FROZEN_LIST_FILES.includes(GOAL_COVERAGE_FILE), '目標缺口表在只准縮的名單檔裡')
  const table = (gaps, reviewVersion = '0.1.0-beta.162') => ({
    goals: [{ id: 'G1', verdict: '合理' }], goalLimit: 20,
    blocks: [{ id: 'speed', rank: 4, plain: '快、如期' }, { id: 'no-miss', rank: 1, plain: '不用你追問' }],
    gaps: Array.from({ length: gaps }, (_, index) => ({ id: `G-${String(index + 1).padStart(2, '0')}`, block: index < 3 ? 'no-miss' : 'speed' })),
    review: { version: reviewVersion, model: 'claude-fable-5-2' },
  })
  // 18 → 19:frozenListGrowth 原樣數到 gaps 變長,鍵 list-growth/gaps/19
  const growth = frozenListGrowth({ file: GOAL_COVERAGE_FILE, base: table(18), head: table(19) })
  assert.deepEqual(growth.grew.map((item) => `${item.list} ${item.before}→${item.now}`), ['gaps 18→19'])
  const grownHealth = fullHealth({ frozenLists: [growth] })
  assert.deepEqual(stopOf(grownHealth).findings.map((item) => item.key), ['defense-health/list-growth/gaps/19'], '沒點名 → 停並指名')
  assert.equal(stopOf(grownHealth, [...items, { id: 'BL-341', status: 'open', evidence: ['defense-health/list-growth/gaps/19'] }]).stop, false, '點名 → 過')
  assert.deepEqual(frozenListGrowth({ file: GOAL_COVERAGE_FILE, base: table(18), head: table(17) }).grew, [], '變少不是發現')
  // 版號:相符 → 無;不符 → goal-review/version-<版號>;版號讀不到 / 表讀不到 → 量不到(不當成有做)
  const keysOf = (goalCoverage) => defenseFindings(fullHealth({ goalCoverage }), items).map((item) => item.key)
  assert.deepEqual(keysOf(goalCoverageHealth({ head: table(18), base: table(18), version: '0.1.0-beta.162' })), [], '對照組:這一版做過')
  assert.deepEqual(keysOf(goalCoverageHealth({ head: table(18), base: table(18), version: '0.1.0-beta.163' })), ['defense-health/goal-review/version-0.1.0-beta.163'])
  assert.deepEqual(keysOf(goalCoverageHealth({ head: table(18), version: null })), ['defense-health/unmeasured/goal-review'])
  assert.deepEqual(keysOf(goalCoverageHealth({ head: null, version: '0.1.0-beta.162' })), ['defense-health/unmeasured/goal-coverage'])
  assert.deepEqual(keysOf(goalCoverageHealth({ head: { blocks: [] }, version: '0.1.0-beta.162' })), ['defense-health/unmeasured/goal-coverage'], '沒有 gaps 陣列 ≠ 0 個缺口')
  // release:status 那一行(比輸出字串):N 個(origin/main M 個);最大的一塊 = rank 1
  const line = (goalCoverage) => formatDefenseHealthLines({ schedules: null, goalCoverage }).find((text) => text.includes('目標缺口')) ?? ''
  assert.equal(line(goalCoverageHealth({ head: table(18), base: table(18), version: '0.1.0-beta.162' })), '   ⓘ 目標缺口:18 個(origin/main 18 個);最大的一塊:不用你追問(3 個缺口);每版覆蓋核對:0.1.0-beta.162(claude-fable-5-2)')
  assert.match(line(goalCoverageHealth({ head: table(19), base: table(18), version: '0.1.0-beta.162' })), /^ {3}🔴 目標缺口:19 個\(origin\/main 18 個\).*缺口變多,要點名/)
  assert.match(line(goalCoverageHealth({ head: table(18), baseState: 'absent', version: '0.1.0-beta.162' })), /目標缺口:18 個\(origin\/main 還沒有這張表,算 0 個\)/)
  assert.match(line(goalCoverageHealth({ head: table(18), base: table(18), version: '0.1.0-beta.163' })), /🔴 .*這一版 0\.1\.0-beta\.163 還沒做/)
  assert.match(line(goalCoverageHealth({ head: null })), /⚠️ 目標缺口:量不到/)
})

test('目標句自己整理(2026-12-15):goals 不算凍結名單;超過 goalLimit → /knowledge-prune 到期;拿掉一列、調高上限 → 要點名;讀數那一行', () => {
  const goal = (id, extra = {}) => ({ id, verdict: '合理', ...extra })
  const sheet = (goals, goalLimit = 3, extra = {}) => ({ blocks: [], gaps: [], review: { version: '0.1.0-beta.167' }, goals, goalLimit, ...extra })
  const three = [goal('G1'), goal('G2'), goal('G3')]
  // goals 變長不是凍結名單的發現(由 goalLimit 管);gaps 照舊
  assert.deepEqual(frozenListGrowth({ file: GOAL_COVERAGE_FILE, base: sheet(three.slice(0, 1)), head: sheet(three) }).grew, [], 'goals 1 → 3:不算變長')
  assert.deepEqual(frozenListGrowth({ file: 'other.json', base: { goals: [1] }, head: { goals: [1, 2] } }).grew.map((item) => item.list), ['goals'], '別的檔的 goals 照算(豁免只給目標缺口表)')
  const keysOf = (head, base = head, baseState = 'read') => defenseFindings(fullHealth({ goalCoverage: goalCoverageHealth({ head, base, baseState, version: '0.1.0-beta.167' }) }), items).map((item) => item.key)
  assert.deepEqual(keysOf(sheet(three)), [], '對照組:3 句、上限 3')
  assert.deepEqual(keysOf(sheet([...three, goal('G4')])), ['defense-health/skill-due/knowledge-prune/goals-4'], '4 句 > 上限 3 → /knowledge-prune 到期')
  assert.deepEqual(keysOf(sheet([...three, goal('G4', { supersededBy: { goal: 'G3', date: '2026-12-15', how: '收窄' } }), goal('G5', { verdict: '不合理' })])), [], '被取代、判不合理的不算現行句')
  assert.deepEqual(keysOf(sheet(three.slice(0, 2)), sheet(three)), ['defense-health/goal-removed/G3'], '拿掉 G3 → 要點名(該用 supersededBy)')
  assert.deepEqual(keysOf(sheet(three, 5), sheet(three, 3)), ['defense-health/goal-limit-raised/5'], '上限 3 → 5 → 要點名')
  assert.deepEqual(keysOf(sheet(three, 3), sheet(three, 5)), [], '上限調低不是發現')
  assert.deepEqual(keysOf(sheet(three), null, 'unreadable'), [], 'origin/main 讀不到 → 不另出發現(同一個檔的凍結名單那一道已出 unmeasured/frozen-lists),那一行印量不到')
  assert.match(formatDefenseHealthLines({ schedules: null, goalCoverage: goalCoverageHealth({ head: sheet(three), base: null, baseState: 'unreadable', version: '0.1.0-beta.167' }) }).join('\n'), /目標句:現行 3 句.*origin\/main 讀不到,判不了有沒有拿掉/)
  assert.deepEqual(keysOf(sheet(three), null, 'absent'), [], 'origin/main 還沒有這張表 → 從 0 算')
  assert.deepEqual(keysOf(sheet(three), { gaps: [], goal: { text: '舊形狀' } }), [], 'origin/main 是舊形狀(單一 goal)→ 沒有列可拿掉')
  assert.equal(goalsHealth({ head: { gaps: [] } }).ok, false, '沒有 goals 陣列 → 量不到')
  assert.match(formatDefenseHealthLines({ schedules: null, goalCoverage: goalCoverageHealth({ head: sheet([...three, goal('G4')]), base: sheet(three), version: '0.1.0-beta.167' }) }).join('\n'), /🔴 目標句:現行 4 句 \/ 上限 3.*整理 goals/)
  // 讀數:goalLink none 比例與理由、這一版包 × 目標表的 basis c 與使用端量不到
  const backlog = [{ id: 'BL-1', goalLink: { none: '集合項' } }, { id: 'BL-2', goalLink: { none: '集合項' } }, { id: 'BL-3', goalLink: { block: 'speed', component: 'x' } }, { id: 'BL-4' }]
  const ledger = { merges: [{ version: '0.1.0-beta.167' }], alignments: [{ version: '0.1.0-beta.167', packages: [{ pkg: 'a', basis: { a: 0, b: 1, c: 2 }, consumerImpact: { files: 0, unmeasured: false } }, { pkg: 'b', basis: { a: 1, b: 0, c: 1 }, consumerImpact: { files: 0, unmeasured: true } }], conflicts: [] }] }
  const r = alignmentReadings({ ledger, version: '0.1.0-beta.167', backlogItems: backlog })
  assert.deepEqual([r.goalLink.none, r.goalLink.total, r.goalLink.topReasons[0][0], r.table.basisC, r.table.consumerUnmeasured.join()], [2, 3, '集合項', 3, 'b'])
  const alignKeys = (alignment) => defenseFindings(fullHealth({ alignment }), items).map((item) => item.key)
  assert.deepEqual(alignKeys(r), ['defense-health/consumer-impact-unmeasured/0.1.0-beta.167'], '有包的使用端欄量不到 → 要點名')
  assert.deepEqual(alignKeys(alignmentReadings({ ledger: { merges: [{ version: '0.1.0-beta.167' }] }, version: '0.1.0-beta.167', backlogItems: backlog })), ['defense-health/unmeasured/alignments/0.1.0-beta.167'], '這一版有合回點卻沒有表 → 量不到')
  assert.deepEqual(alignKeys(alignmentReadings({ ledger: { merges: [] }, version: '0.1.0-beta.167', backlogItems: backlog })), [], '這一版還沒有合回點 → 沒有要記的')
  assert.deepEqual(alignKeys(alignmentReadings({ ledger: null, version: '0.1.0-beta.167', backlogItems: backlog })), ['defense-health/unmeasured/alignments/0.1.0-beta.167'], '帳本讀不到 → 量不到')
  assert.match(formatDefenseHealthLines({ schedules: null, alignment: r }).join('\n'), /goalLink 判 none 2\/3\(最常見:「集合項」×2\).*basis 判 c 3 個、使用端欄量不到 1 包/)

  // 每包一列(BL-707 / BL-708 / BL-752):讀得到的列出包名,量不到的照列、不當成 0
  const rows = [
    { pkg: 'a', at: 'T', goals: { G1: '部分', G2: '滿足' }, items: { G1: 'BL-1' }, stateCompare: { required: true, submitted: false, receipts: [] }, review: { reports: 1, overreach: 2, where: ['a-review.md'] } },
    { pkg: 'b', at: 'T', goals: { G1: '違反', G2: '部分' }, items: { G1: 'BL-2', G2: 'BL-NEW-1' }, stateCompare: { required: true, submitted: true, receipts: [{ diffs: null, unexplained: null }] }, review: { reports: 1, overreach: null, reason: '沒寫' } },
    { pkg: 'c', at: 'T', goals: { G1: '滿足' }, items: {}, stateCompare: { required: false, submitted: false, receipts: [] }, review: { reports: 0, overreach: null } },
    { pkg: 'old', goals: {}, items: {} },
  ]
  const read = (backlogItems) => alignmentReadings({ ledger: { merges: [], alignments: [{ version: 'v', packages: rows, conflicts: [] }] }, version: 'v', backlogItems })
  const lines = formatDefenseHealthLines({ schedules: null, alignment: read([{ id: 'BL-1', status: 'open' }, { id: 'BL-2', status: 'done' }]) }).join('\n')
  assert.match(lines, /判部分 \/ 違反 3 列,接手項還沒結 1 列\(G1:BL-1\);對不回正本 1 列\(b G2 BL-NEW-1\);沒記時間\(舊列\)1 包\(old\)/)
  assert.match(lines, /⚠️ 逐狀態對照收據:改到畫面卻沒交 1 包\(a\)、量不到 2 包\(b、old\)/)
  assert.match(lines, /⚠️ 規格核對判做多:a 2 處\(a-review\.md\)、量不到 2 包\(b、old\)、沒有核對報告 1 包/)
  assert.match(formatDefenseHealthLines({ schedules: null, alignment: read(null) }).join('\n'), /待辦正本讀不到,接手項結了沒判不了/)
  assert.deepEqual(alignKeys(read(backlog)), [], '只印,不多一種要點名的發現')
})

test('凍結名單那一行印檔名(修「凍結名單 undefined」);origin/main 還沒有這個檔 → 從 0 算;origin/main 讀不到 → 量不到(BL-341 G2)', () => {
  const printed = formatDefenseHealthLines({ schedules: null, frozenLists: [frozenListGrowth({ file: 'scripts/data/gate-reachability-baseline.json', base: { a: [1] }, head: { a: [1] } })] }).join('\n')
  assert.match(printed, /凍結名單 scripts\/data\/gate-reachability-baseline\.json:沒有一份比 origin\/main 長/)
  assert.doesNotMatch(printed, /undefined/)
  const batch = fakeBatch([[/ci\.yml\/runs/, { workflow_runs: [] }]])
  const real = JSON.parse(readFileSync(new URL(`../../../${GOAL_COVERAGE_FILE}`, import.meta.url), 'utf8'))
  const heads = { [GOAL_COVERAGE_FILE]: real, 'scripts/data/gate-reachability-baseline.json': { a: [1] } }
  // origin/main 是 commit、ls-tree 沒有目標缺口表(這條分支新加)→ 從 0 算;baseline 讀得到
  const gitNew = (args) => {
    if (args[0] === 'show') return args[1].endsWith(GOAL_COVERAGE_FILE) ? { ok: false, stdout: '' } : { ok: true, stdout: JSON.stringify({ a: [1] }) }
    if (args[0] === 'cat-file') return { ok: true, stdout: 'commit\n' }
    // git-path-at-rev 兩端比對認不出時會逐個 commit 追改名,先問是不是淺 clone(0.1.0-beta.162 加):完整 clone 答 false,其餘(log / diff / ls-tree)空輸出
    if (args[0] === 'rev-parse' && args[1] === '--is-shallow-repository') return { ok: true, stdout: 'false\n' }
    return { ok: true, stdout: '' }
  }
  const fresh = readDefenseHealth({ ...base, workflowRunFiles: [], githubBatch: batch, git: gitNew, readFrozenList: (file) => heads[file], version: real.review.version, readGoalDeferralCorpus: () => [] })
  const goalList = fresh.frozenLists.find((list) => list.file === GOAL_COVERAGE_FILE)
  assert.equal(goalList.ok, true)
  assert.ok(goalList.grew.some((item) => item.list === 'gaps' && item.before === 0 && item.now === real.gaps.length), '每一份從 0 算')
  assert.deepEqual([fresh.goalCoverage.gaps, fresh.goalCoverage.baseGaps, fresh.goalCoverage.baseState], [real.gaps.length, 0, 'absent'])
  assert.ok(fresh.findings.some((item) => item.key === `defense-health/list-growth/gaps/${real.gaps.length}`), '新加的缺口全部要點名')
  // 這一版有核對紀錄 → 沒有 version- 那一項;BL-719 起,這份紀錄沒有 base / verdicts(舊格式)→ stale + verdicts;測試的待辦裡沒有缺口接手項 → 每一列 gap-;全部點名不能放行
  const goalKeys = fresh.findings.filter((item) => item.key.startsWith('defense-health/goal-review/'))
  const v = real.review.version
  assert.ok(!goalKeys.some((item) => item.key === `defense-health/goal-review/version-${v}`), '這一版有核對紀錄 → 沒有 version- 那一項')
  if (real.review.base === undefined) {
    assert.ok(goalKeys.some((item) => item.key === `defense-health/goal-review/stale-${v}`), '舊格式(沒有 base)→ stale')
    assert.ok(goalKeys.some((item) => item.key === `defense-health/goal-review/verdicts-${v}`), '舊格式(沒有 verdicts)→ verdicts')
  }
  assert.deepEqual(goalKeys.filter((item) => item.key.includes('/gap-')).map((item) => item.key).sort(), real.gaps.filter((gap) => gap.backlog.length).map((gap) => `defense-health/goal-review/gap-${v}/${gap.id}`).sort(), '測試待辦裡沒有接手項 → 每一列都出')
  assert.ok(goalKeys.every((item) => item.untrackable === true && Array.isArray(item.trackedBy) && item.trackedBy.length === 0), '每版覆蓋核對那一段點名不能放行')
  assert.match(formatDefenseHealthLines(fresh).join('\n'), new RegExp(`目標缺口:${real.gaps.length} 個\\(origin/main 還沒有這張表,算 0 個\\)`))
  // 對照組:origin/main 本身讀不到(cat-file 不是 commit)→ 量不到,不當成新檔
  const gitBlind = (args) => (args[0] === 'show' ? { ok: false, stdout: '' } : { ok: false, stdout: '' })
  const blind = readDefenseHealth({ ...base, workflowRunFiles: [], githubBatch: batch, git: gitBlind, readFrozenList: (file) => heads[file], version: real.review.version })
  assert.equal(blind.frozenLists.find((list) => list.file === GOAL_COVERAGE_FILE).ok, false)
  assert.equal(blind.goalCoverage.baseState, 'unreadable')
  assert.ok(blind.findings.some((item) => item.key === 'defense-health/unmeasured/frozen-lists'))
})

// ── BL-719:每版目標覆蓋核對綁最終 head、目標達標才放行(三問在 scripts/lib/defense-health.mjs 檔頭)──
const GV = '0.1.0-beta.168'
const goalSheet = ({ goals = [{ id: 'G1', verdict: '合理' }, { id: 'G2', verdict: '部分合理' }], gaps = [], review = {} } = {}) => ({
  reviewerModel: 'claude-fable-5-2', goalLimit: 20, goals, blocks: [{ id: 'speed', rank: 1, plain: '快' }], gaps,
  review: { version: GV, model: 'claude-fable-5-2', ...review },
})
const SHA = 'a'.repeat(40)
const freshBase = { ok: true, state: 'checked', base: SHA, outstanding: [], own: [] }
const goalKeysOf = (goalCoverage, backlog = items) => defenseFindings(fullHealth({ goalCoverage }), backlog).map((item) => item.key)

test('BL-719 (1) 核對基準(readGoalReviewBase,真 git):基準在最後一包合回之前 → stale;在最終 head 重做 → 綠;核對自己那一輪、協調者記帳、合進 origin/main 的不算;基準不在分支上 / 找不到 / 不是 40 碼 / 沒寫 → stale;git 讀不到 → 量不到', () => {
  const repo = mkdtempSync(join(tmpdir(), 'defense-health-goal-base-'))
  assert.ok(repo && repo.length > 5, 'mkdtemp 沒拿到目錄')
  try {
    const sh = (...args) => spawnSync('git', ['-c', 'user.email=t@example.invalid', '-c', 'user.name=t', ...args], { cwd: repo, encoding: 'utf8' })
    const ok = (...args) => { const out = sh(...args); assert.equal(out.status, 0, `git ${args.join(' ')}:${out.stderr}`); return out.stdout.trim() }
    const commit = (file, text, message) => { mkdirSync(join(repo, file, '..'), { recursive: true }); writeFileSync(join(repo, file), text); ok('add', '-A'); ok('commit', '-qm', message); return ok('rev-parse', 'HEAD') }
    const mergePkg = (branch, file, text) => { ok('switch', '-qc', branch, 'chain'); commit(file, text, `${branch} 實作`); ok('switch', '-q', 'chain'); ok('merge', '--no-ff', '-qm', `合回 ${branch}`, branch); return ok('rev-parse', 'HEAD') }
    const git = (args) => { const out = spawnSync('git', args, { cwd: repo, encoding: 'utf8' }); return { ok: out.status === 0, stdout: out.stdout, stderr: out.stderr } }
    ok('init', '-q', '-b', 'main')
    commit('src/base.txt', 'base\n', 'base')
    ok('update-ref', 'refs/remotes/origin/main', 'HEAD')
    ok('switch', '-qc', 'chain')
    const m1 = mergePkg('pkg-a', 'src/a.txt', 'a\n')
    const m2 = mergePkg('pkg-b', 'src/b.txt', 'b\n')
    // 核對那一包:被合進來那一側只改目標缺口表 → 核對自己那一輪(own),不算沒看過的成果
    const m3 = mergePkg('goal-review', GOAL_COVERAGE_FILE, '{"review":{}}\n')
    const read = (base) => readGoalReviewBase(git, base)
    const outstandingOf = (base) => read(base).outstanding.map((entry) => entry.sha)
    // 兩面:基準 = 第一包合回(最後一包 pkg-b 之前)→ 紅,指名 pkg-b 那一個 merge;重做(基準 = 最後一包合回後)→ 綠
    assert.deepEqual(outstandingOf(m1), [m2], '基準在最後一包之前 → pkg-b 的合回沒被看過')
    assert.deepEqual(read(m1).own.map((entry) => entry.sha), [m3], '核對那一輪另列,不算沒看過')
    assert.match(read(m1).outstanding[0].subject, /合回 pkg-b/)
    assert.deepEqual(outstandingOf(m2), [], '重做:基準 = 最後一包合回 → 綠')
    assert.deepEqual(outstandingOf(m3), [], '基準 = HEAD → 綠')
    assert.deepEqual(goalKeysOf(goalCoverageHealth({ head: goalSheet(), version: GV, reviewBase: read(m1) })), [`defense-health/goal-review/stale-${GV}`])
    assert.deepEqual(goalKeysOf(goalCoverageHealth({ head: goalSheet(), version: GV, reviewBase: read(m2) })), [], '對照組:重做後沒有 stale')
    // 協調者記帳(一般 commit,改共用檔)在基準之後 → 不算(dispatch:協調者記帳除外)
    commit('governance/backlog/items.json', '{"items":[]}\n', '合回第 n 輪:套草稿')
    assert.deepEqual(outstandingOf(m2), [], '協調者記帳的一般 commit 不算')
    // 側邊同時改了目標缺口表與別的檔 → 不是核對自己那一輪
    ok('switch', '-qc', 'goal-plus-code', 'chain'); commit(GOAL_COVERAGE_FILE, '{"review":{"x":1}}\n', '核對 + 順手改程式'); commit('src/c.txt', 'c\n', '順手'); ok('switch', '-q', 'chain'); ok('merge', '--no-ff', '-qm', '合回 goal-plus-code', 'goal-plus-code')
    const m4 = ok('rev-parse', 'HEAD')
    assert.deepEqual(outstandingOf(m2), [m4], '側邊不只改目標缺口表 → 算一包的成果')
    // origin/main 前進後合進整合鏈(第二個 parent 在 origin/main 上)→ 不是這一版的包
    ok('switch', '-q', 'main'); const mainTip = commit('src/hotfix.txt', 'h\n', 'hotfix on main'); ok('update-ref', 'refs/remotes/origin/main', mainTip)
    ok('switch', '-q', 'chain'); ok('merge', '--no-ff', '-qm', '合進 origin/main', 'main')
    assert.deepEqual(outstandingOf(m4), [], '合進 origin/main 的 merge 不算一包')
    // 基準不在這條分支上(核對的是別條重建的鏈;0.1.0-beta.168 的 921df5f5 就是這種)/ 找不到 / 不是 40 碼 / 沒寫 → stale
    ok('switch', '-qc', 'rebuilt', m1); const elsewhere = commit('src/rebuilt.txt', 'r\n', '別條鏈'); ok('switch', '-q', 'chain')
    assert.equal(read(elsewhere).state, 'not-ancestor')
    assert.equal(read('f'.repeat(40)).state, 'unknown-commit')
    assert.equal(read(m2.slice(0, 9)).state, 'malformed')
    assert.equal(read(undefined).state, 'missing')
    for (const base of [elsewhere, 'f'.repeat(40), m2.slice(0, 9), undefined]) {
      assert.deepEqual(goalKeysOf(goalCoverageHealth({ head: goalSheet(), version: GV, reviewBase: read(base) })), [`defense-health/goal-review/stale-${GV}`], `${base}:stale`)
    }
    // git 讀不到 → 量不到(不當成新鮮)
    const broken = readGoalReviewBase(() => ({ ok: false, stdout: '' }), m2)
    assert.equal(broken.ok, false)
    assert.deepEqual(goalKeysOf(goalCoverageHealth({ head: goalSheet(), version: GV, reviewBase: broken })), [`defense-health/unmeasured/goal-review-base/${GV}`])
    const listFails = readGoalReviewBase((args) => (args[0] === 'rev-list' ? { ok: false, stdout: '' } : git(args)), m2)
    assert.equal(listFails.ok, false, 'rev-list 失敗 → 量不到,不當成沒有合回')
  } finally {
    rmSync(repo, { recursive: true, force: true })
  }
})

test('BL-719 (2) 逐句判定(goalReviewVerdicts):每句滿足 → 綠;判部分且接手項沒做完 → 紅;接手項這一版 done → 綠;別版 done / 沒寫 items / 漏判 / 判兩次 / 判了不是現行的句 / 舊格式 → 紅;待辦讀不到 → 量不到', () => {
  const backlog = [
    { id: 'BL-81', status: 'open', orderReason: `排 ${GV}` },
    { id: 'BL-82', status: 'done', doneRef: GV },
    { id: 'BL-83', status: 'done', doneRef: '0.1.0-beta.167' },
  ]
  const run = (verdicts, goals) => goalReviewVerdicts({ head: goalSheet({ goals, review: { base: SHA, verdicts } }), version: GV, backlogItems: backlog })
  const keys = (verdicts, goals) => goalKeysOf(goalCoverageHealth({ head: goalSheet({ goals, review: { base: SHA, verdicts } }), version: GV, reviewBase: freshBase, backlogItems: backlog, deferralCorpus: [] }), backlog)
  const S = (goal) => ({ goal, verdict: '滿足' })
  assert.deepEqual(keys([S('G1'), S('G2')]), [], '對照組:每句滿足、基準新鮮 → 沒有發現')
  assert.deepEqual(run([S('G1'), S('G2')]).counts, { 滿足: 2, 部分: 0, 違反: 0 })
  assert.deepEqual(keys([S('G1'), { goal: 'G2', verdict: '部分', items: ['BL-81'] }]), [`defense-health/goal-review/unmet-${GV}/G2`], '判部分、接手項還 open → 紅')
  assert.match(run([S('G1'), { goal: 'G2', verdict: '部分', items: ['BL-81'] }]).unmet[0].reason, /BL-81\(open,排 0\.1\.0-beta\.168\) 不是這一版\(0\.1\.0-beta\.168\)done/)
  assert.deepEqual(keys([S('G1'), { goal: 'G2', verdict: '部分', items: ['BL-82'] }]), [], '接手項這一版 done → 綠')
  assert.deepEqual(keys([S('G1'), { goal: 'G2', verdict: '違反', items: ['BL-83'] }]), [`defense-health/goal-review/unmet-${GV}/G2`], '別版 done 不算這一版做完')
  assert.deepEqual(keys([S('G1'), { goal: 'G2', verdict: '違反' }]), [`defense-health/goal-review/unmet-${GV}/G2`], '判違反沒指項 → 紅')
  assert.deepEqual(keys([S('G1'), { goal: 'G2', verdict: '部分', items: ['BL-99'] }]), [`defense-health/goal-review/unmet-${GV}/G2`], '指到正本沒有的項 → 紅')
  assert.deepEqual(keys([S('G1')]), [`defense-health/goal-review/unmet-${GV}/G2`], '漏判一句 → 紅(goals 新加的句也要重判)')
  assert.deepEqual(keys([S('G1'), { goal: 'G2', verdict: '大致' }]), [`defense-health/goal-review/unmet-${GV}/G2`], '判定不是三種之一 → 紅')
  assert.deepEqual(keys([S('G1'), S('G2'), S('G2')]), [`defense-health/goal-review/verdicts-${GV}`], '判兩次 → 格式不對')
  assert.deepEqual(keys([S('G1'), S('G2'), S('G3')], [{ id: 'G1', verdict: '合理' }, { id: 'G2', verdict: '合理' }, { id: 'G3', verdict: '不合理' }]), [`defense-health/goal-review/verdicts-${GV}`], '判了不合理的句 → 格式不對')
  assert.deepEqual(keys([S('G1')], [{ id: 'G1', verdict: '合理' }, { id: 'G2', verdict: '合理', supersededBy: { goal: 'G1' } }]), [], '被取代的句不用判')
  // 舊格式(沒有 base、沒有 verdicts):stale + verdicts,不冒充新格式
  const old = goalCoverageHealth({ head: goalSheet(), version: GV, reviewBase: { ok: true, state: 'missing' }, backlogItems: backlog, deferralCorpus: [] })
  assert.equal(old.verdicts.format, 'old')
  assert.deepEqual(goalKeysOf(old, backlog), [`defense-health/goal-review/stale-${GV}`, `defense-health/goal-review/verdicts-${GV}`])
  // 待辦讀不到 → 量不到
  assert.deepEqual(goalKeysOf(goalCoverageHealth({ head: goalSheet({ review: { base: SHA, verdicts: [S('G1'), S('G2')] } }), version: GV, reviewBase: freshBase, backlogItems: null, deferralCorpus: [] }), null), [`defense-health/unmeasured/goal-review-verdicts/${GV}`, `defense-health/unmeasured/goal-review-gaps/${GV}`])
  // review 不是這一版 → 只出 version- 那一項(基準與逐句不判;缺口照判)
  assert.deepEqual(goalKeysOf(goalCoverageHealth({ head: goalSheet({ review: { version: '0.1.0-beta.167' } }), version: GV, reviewBase: freshBase, backlogItems: backlog, deferralCorpus: [] }), backlog), [`defense-health/goal-review/version-${GV}`])
})

test('BL-719 (2) 逐句判定收 user 原話同意延後:判部分、接手項帶真原話延後且登記在缺口表 → 綠(counts 照實仍是部分);假原話 / 依賴 / 沒登記成缺口 / 同句另一項沒做完 / 語料讀不到 → 照紅', () => {
  const quote = '這一項下一版再做沒關係'
  const deferred = { id: 'BL-71', title: 't', status: 'open', orderReason: `排 0.1.0-beta.169;延後理由(user 原話):「${quote}」(出處:BL-90 source[0])` }
  const gaps = [{ id: 'G-01', block: 'speed', backlog: ['BL-71'] }]
  const run = ({ items = ['BL-71'], item = deferred, corpus = [quote], sheetGaps = gaps, extra = [] } = {}) => goalReviewVerdicts({
    head: goalSheet({ gaps: sheetGaps, review: { base: SHA, verdicts: [{ goal: 'G1', verdict: '滿足' }, { goal: 'G2', verdict: '部分', items }] } }),
    version: GV, backlogItems: [item, ...extra], corpusTexts: corpus,
  })
  const ok = run()
  assert.deepEqual(ok.unmet, [], '真原話延後 → 綠')
  assert.deepEqual(ok.deferred, ['BL-71'])
  assert.deepEqual(ok.counts, { 滿足: 1, 部分: 1, 違反: 0 }, '延後不算成滿足')
  assert.equal(run({ corpus: [] }).unmet.length, 1, '假原話 → 紅')
  assert.equal(run({ corpus: null }).unmet.length, 1, '語料讀不到 → 照紅,不放行')
  assert.equal(run({ sheetGaps: [{ id: 'G-01', block: 'speed', backlog: ['BL-72'] }] }).unmet.length, 1, '沒登記成缺口 → 紅')
  assert.equal(run({ item: { ...deferred, orderReason: '排 0.1.0-beta.169;延後理由(依賴):BL-720 先做' }, extra: [{ id: 'BL-720', status: 'open' }] }).unmet.length, 1, '依賴不是 user 同意 → 紅')
  assert.equal(run({ item: { ...deferred, orderReason: `排 ${GV}` } }).unmet.length, 1, '還排這一版、沒做完 → 紅')
  const mixed = run({ items: ['BL-71', 'BL-81'], extra: [{ id: 'BL-81', status: 'open', orderReason: `排 ${GV}` }] })
  assert.equal(mixed.unmet.length, 1, '同一句還有沒做完的項 → 紅')
  assert.match(mixed.unmet[0].reason, /BL-81/)
  assert.doesNotMatch(mixed.unmet[0].reason, /BL-71/, '只點名沒做完的那一項')
})

test('BL-719 (2) 缺口接手項(goalGapHandover,延後判法重用 schedule-deferral.mjs):這一版 done → 綠;沒做完 → 紅;user 原話延後(原話在語料裡)→ 綠;假原話 / 依賴 / human-only / 沒理由 → 紅;語料讀不到 → 量不到', () => {
  const quote = '這一項下一版再做沒關係'
  const gaps = [{ id: 'G-01', block: 'speed', backlog: ['BL-71'] }]
  const run = (item, corpusTexts = [], extra = []) => goalGapHandover({ head: goalSheet({ gaps }), version: GV, backlogItems: [{ id: 'BL-71', title: 't', ...item }, ...extra], corpusTexts })
  const keys = (item, corpusTexts = [], extra = []) => {
    const backlog = [{ id: 'BL-71', title: 't', ...item }, ...extra]
    return goalKeysOf(goalCoverageHealth({ head: goalSheet({ gaps, review: { base: SHA, verdicts: [{ goal: 'G1', verdict: '滿足' }, { goal: 'G2', verdict: '滿足' }] } }), version: GV, reviewBase: freshBase, backlogItems: backlog, deferralCorpus: corpusTexts }), backlog)
  }
  const RED = [`defense-health/goal-review/gap-${GV}/G-01`]
  assert.deepEqual(keys({ status: 'done', doneRef: GV }), [], '這一版 done → 綠')
  assert.deepEqual(keys({ status: 'in-progress', orderReason: `排 ${GV}` }), RED, '排這一版、還沒做完 → 紅')
  assert.match(run({ status: 'in-progress', orderReason: `排 ${GV}` }).open[0].problems[0].state, /in-progress,排 0\.1\.0-beta\.168,這一版還沒做完/)
  assert.deepEqual(keys({ status: 'open', orderReason: '排 0.1.0-beta.167' }), RED, '排在已過的版本 → 紅')
  assert.deepEqual(keys({ status: 'done', doneRef: '0.1.0-beta.167' }), RED, '別版 done → 紅')
  assert.deepEqual(keys({ status: 'dropped' }), RED, 'dropped 不算做完')
  assert.deepEqual(keys({ status: 'open', orderReason: '排 0.1.0-beta.169' }), RED, '往後排、沒有延後理由 → 紅')
  // user 原話同意延後:原話逐字在語料(記憶檔 / 逐字稿)→ 綠;在正本某一項的 source 裡也算(deferrals 自己收)
  const deferred = { status: 'open', orderReason: `排 0.1.0-beta.169;延後理由(user 原話):「${quote}」(出處:BL-90 source[0])` }
  assert.deepEqual(keys(deferred, [`user 原話:「${quote}」`]), [], 'user 原話延後、原話在語料裡 → 綠')
  assert.deepEqual(run(deferred, [quote]).deferred, ['BL-71'])
  assert.deepEqual(keys(deferred, [], [{ id: 'BL-90', status: 'done', source: [{ quote }] }]), [], '原話在正本 source → 綠')
  assert.deepEqual(keys(deferred, []), RED, '假原話(語料裡沒有)→ 紅')
  assert.match(run(deferred, []).open[0].problems[0].state, /延後理由不合格/)
  assert.deepEqual(keys({ status: 'open', orderReason: `排 0.1.0-beta.169;延後理由(user 原話):「短」(出處:x)` }, ['短']), RED, '原話不到 6 字 → 紅')
  // schedule-deferral 另兩種合格理由排程閘收,缺口接手項不收(不是 user 同意目標不達標)
  const dep = { status: 'open', orderReason: '排 0.1.0-beta.169;延後理由(依賴):BL-720 先做' }
  assert.deepEqual(keys(dep, [], [{ id: 'BL-720', status: 'open' }]), RED, '依賴 → 紅')
  assert.match(run(dep, [], [{ id: 'BL-720', status: 'open' }]).open[0].problems[0].state, /延後理由是「依賴」—— 缺口接手項只收 user 原話同意延後/)
  assert.deepEqual(keys({ status: 'open', kind: 'user-decision', scope: 'billing', orderReason: '排 0.1.0-beta.169;延後理由(human-only):billing' }), RED, 'human-only → 紅')
  assert.deepEqual(keys({ status: 'open', orderReason: `排 ${GV}` }, null), [`defense-health/unmeasured/goal-review-gaps/${GV}`], '語料讀不到 → 量不到')
  assert.equal(goalGapHandover({ head: goalSheet({ gaps }), version: 'v-next', backlogItems: [], corpusTexts: [] }).ok, false, '版號讀不出 beta.N → 量不到')
  assert.deepEqual(goalKeysOf(goalCoverageHealth({ head: goalSheet({ gaps: [{ id: 'G-02', block: 'speed', backlog: ['BL-44'] }], review: { base: SHA, verdicts: [{ goal: 'G1', verdict: '滿足' }, { goal: 'G2', verdict: '滿足' }] } }), version: GV, reviewBase: freshBase, backlogItems: [], deferralCorpus: [] }), []), [`defense-health/goal-review/gap-${GV}/G-02`], '接手項正本沒有 → 紅')
})

test('BL-719:每版覆蓋核對那一段點名不能放行(untrackable)—— 未結待辦逐字寫了鍵也照停;目標句整理那一段照舊可點名;release:status 那一行與發現那一行講清楚', () => {
  const cases = [
    ['這一版沒有覆蓋核對', goalCoverageHealth({ head: goalSheet({ review: { version: '0.1.0-beta.167' } }), version: GV }), `defense-health/goal-review/version-${GV}`],
    ['量不到(目標缺口表)', { ok: false, reason: '讀不到' }, 'defense-health/unmeasured/goal-coverage'],
    ['基準 stale', goalCoverageHealth({ head: goalSheet(), version: GV, reviewBase: { ok: true, state: 'missing' } }), `defense-health/goal-review/stale-${GV}`],
  ]
  for (const [name, goalCoverage, key] of cases) {
    const health = fullHealth({ goalCoverage })
    assert.deepEqual(stopOf(health).findings.map((item) => item.key), [key], `${name}:沒人點名 → 停`)
    const named = stopOf(health, [...items, { id: 'BL-9', status: 'open', evidence: [key] }])
    assert.equal(named.stop, true, `${name}:未結待辦 evidence 整條等於鍵 → 照停(BL-719)`)
    assert.deepEqual(named.findings[0].trackedBy, [], `${name}:trackedBy 固定空`)
    assert.match(named.findings[0].detail, /點名不能放行,BL-719/)
    assert.equal(stopOf(health, null).stop, true, `${name}:待辦讀不到 → 停`)
    assert.equal(defenseFindings(health, null)[0].trackedBy, null, `${name}:待辦讀不到 → trackedBy null(同其他發現)`)
    assert.match(formatDefenseHealthLines({ ...health, findings: defenseFindings(health, items) }).join('\n'), /🚫 發現 1 項.*其中 1 項是每版目標覆蓋核對,點名不能放行/)
  }
  // 對照組:目標句整理(goal-removed)不是覆蓋核對,照 BL-313 可點名
  const removed = fullHealth({ goalCoverage: goalCoverageHealth({ head: goalSheet({ goals: [{ id: 'G1', verdict: '合理' }] }), base: goalSheet(), version: GV }) })
  assert.deepEqual(stopOf(removed).findings.map((item) => item.key), ['defense-health/goal-removed/G2'])
  assert.equal(stopOf(removed, [...items, { id: 'BL-9', status: 'open', evidence: ['defense-health/goal-removed/G2'] }]).stop, false, '目標句整理那一段照舊點名就放行')
  // release:status 那一行
  const line = (goalCoverage) => formatDefenseHealthLines({ schedules: null, goalCoverage }).find((text) => text.includes('綁最終 head')) ?? ''
  const all = { head: goalSheet({ gaps: [{ id: 'G-01', block: 'speed', backlog: ['BL-71'] }], review: { base: SHA, verdicts: [{ goal: 'G1', verdict: '滿足' }, { goal: 'G2', verdict: '部分', items: ['BL-71'] }] } }), version: GV, reviewBase: freshBase, deferralCorpus: [] }
  assert.equal(line(goalCoverageHealth({ ...all, backlogItems: [{ id: 'BL-71', status: 'done', doneRef: GV }] })), `   ⓘ 每版覆蓋核對綁最終 head、目標達標(BL-719):基準 ${SHA.slice(0, 12)},之後沒有別包合回;逐句判定 滿足 1 / 部分 1 / 違反 0,沒達標 0 句;缺口接手 1 列裡 0 列有接手項沒做完也沒有 user 原話延後`)
  assert.match(line(goalCoverageHealth({ ...all, backlogItems: [{ id: 'BL-71', status: 'open', orderReason: `排 ${GV}` }] })), /^ {3}🔴 .*沒達標 1 句;缺口接手 1 列裡 1 列.*release:auto 不合併,點名不能放行$/)
  assert.match(line(goalCoverageHealth({ head: goalSheet(), version: GV, reviewBase: { ok: true, state: 'missing' }, backlogItems: [], deferralCorpus: [] })), /🔴 .*基準 沒寫\(舊格式\);逐句判定 沒有\(舊格式\)/)
  assert.equal(line(goalCoverageHealth({ head: goalSheet(), version: GV })), '', '三樣都沒讀 → 不印')
})

// ── C2(BL-338;規劃 2.C「兩面對照」):檢查的帳 + 三種新發現 + 核對模型比對 ──
const stopRow = (blocks, rewordOnly, amended = 0, acted = 0, noReply = blocks - rewordOnly - amended - acted) => ({ blocks, amended, acted, rewordOnly, noReply, fresh: blocks * 100 })
const ledgerPkg = (name, { backlog = ['BL-341'], product = 0, tool = 1000, readOnly = 0, stops = {}, review = 1, requiredFixes = 1, models = ['claude-opus-5-5'], agents = undefined } = {}) => ({ name, ...(agents ? { agents } : {}), backlog, models, stops, split: { product, tool, readOnly }, roles: { implement: 1, review }, perRole: { implement: { fresh: tool }, review: { fresh: readOnly } }, requiredFixes })
// 合成紀錄預設每筆是不同的對話紀錄(協調者 session、每包 agents 都帶這一筆的編號);要測同一份紀錄記好幾筆(BL-706)就明寫 session / agents
const ledgerMerge = (id, version, packages, coordinator = { tokens: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }, since: null, stops: {} }, at = '2026-12-08T10:00:00Z') => ({
  id, at, version, packages: packages.map((pkg) => ('agents' in pkg ? pkg : { ...pkg, agents: [`${id}:${pkg.name}`] })),
  coordinator: coordinator && !('session' in coordinator) ? { ...coordinator, session: `syn-${id}` } : coordinator, coordinatorAgents: [], skills: [],
})
// 合成編號用組字串拼(寫死會被 backlog --check 的單一住處防線當成「指向不存在的待辦」)
const FAKE_RECORD_ONLY = `BL-${'500'}`
const backlogFor = [{ id: 'BL-341', status: 'open', kind: 'engineering', valueGate: '③' }, { id: FAKE_RECORD_ONLY, status: 'open', kind: 'engineering', valueGate: 'recordOnly' }, { id: 'BL-313', status: 'in-progress', kind: 'user-directed' }]
const keysOfLedger = (args) => checkLedger({ backlogItems: backlogFor, stopChecks: { M13: { judges: 'reply-text' }, M6: { judges: 'deliverable' } }, ...args }).findings.map((item) => item.key)

test('檢查的帳:判回覆文字的檢查擋 12 次、只改說法 8 次 → 發現;3 次 → 無;樣本 4 次 → 不判(印樣本不足);判交付物的不判;沒登記的照判回覆文字算', () => {
  assert.equal(STOP_REWORD_SAMPLE_MIN, 10)
  const caps = { versions: { '0.1.0-beta.162': { freshTokens: 1000, otherSharePercent: 100, reason: '合成' } } }
  const with162 = (stops) => ({ schemaVersion: 1, caps, merges: [ledgerMerge('m1', '0.1.0-beta.162', [ledgerPkg('a', { stops })])] })
  const ver = '0.1.0-beta.162'
  assert.deepEqual(keysOfLedger({ ledger: with162({ M13: stopRow(12, 8) }), version: ver }), ['defense-health/stop-reword/M13'])
  assert.deepEqual(keysOfLedger({ ledger: with162({ M13: stopRow(12, 3, 9) }), version: ver }), [], '只改說法 3 次 → 無')
  assert.deepEqual(keysOfLedger({ ledger: with162({ M13: stopRow(12, 6, 6) }), version: ver }), [], '剛好一半不算過半')
  assert.deepEqual(keysOfLedger({ ledger: with162({ M13: stopRow(4, 4) }), version: ver }), [], '樣本 4 次、紀錄只有這一版 → 不判')
  assert.match(formatCheckLedgerLines(checkLedger({ ledger: with162({ M13: stopRow(4, 4) }), version: ver, backlogItems: backlogFor })).join('\n'), /\[M13\] 0\.1\.0-beta\.162 這一版 擋 4、只改說法 4\(100%\)—— 紀錄全加起來仍不滿 10 次,不判/)
  assert.deepEqual(keysOfLedger({ ledger: with162({ M6: stopRow(12, 12) }), version: ver }), [], '判交付物的(stopChecks judges deliverable)不受這條管')
  assert.deepEqual(keysOfLedger({ ledger: with162({ X9: stopRow(12, 8) }), version: ver }), ['defense-health/stop-reword/X9'], '沒登記的不當成判交付物')
  // 協調者那一份的擋下也算進來;沒有標籤 → 量不到是哪一支
  const coord = { schemaVersion: 1, caps, merges: [ledgerMerge('m1', ver, [ledgerPkg('a')], { tokens: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }, since: null, stops: { M13: stopRow(10, 6), untagged: stopRow(3, 1) } })] }
  assert.deepEqual(keysOfLedger({ ledger: coord, version: ver }).sort(), ['defense-health/stop-reword/M13', 'defense-health/unmeasured/stop-untagged'])
  const health = fullHealth({ checkLedger: checkLedger({ ledger: with162({ M13: stopRow(12, 8) }), version: ver, backlogItems: backlogFor, stopChecks: {} }) })
  assert.deepEqual(stopOf(health).findings.map((item) => item.key), ['defense-health/stop-reword/M13'], '進合併前停點')
  assert.equal(stopOf(health, [...items, { id: 'BL-330', status: 'open', evidence: ['defense-health/stop-reword/M13'] }]).stop, false, '點名 → 過')
})

// 「檢查的帳」10%:超過就印建議,不進合併前停點;過半照舊停
test('檢查的帳:只改說法超過 10% → 只印建議、不停;剛好 10% / 樣本不足 / 退場 / 判交付物 → 不印;過半 → 照舊點名並停', () => {
  const ver = '0.1.0-beta.162'
  const account = (row, id = 'M13', extra = {}) => checkLedger({ ledger: { schemaVersion: 1, caps: { default: { otherSharePercent: 100 } }, merges: [ledgerMerge('m1', ver, [ledgerPkg('a', { stops: { [id]: row } })])] }, version: ver, backlogItems: backlogFor, stopChecks: { M13: { judges: 'reply-text', ...extra }, M6: { judges: 'deliverable' } } })
  const says = (item) => /建議改判或降成提醒\(只印,不擋發版\)/.test(formatCheckLedgerLines(item).join('\n'))
  const over = account(stopRow(66, 25, 41))
  assert.ok(says(over), '38% → 印')
  assert.deepEqual(over.findings, [], '38% → 不是發現,不擋發版')
  assert.ok(says(account(stopRow(19, 2, 17))), '10.5%(四捨五入 11%)→ 印')
  assert.ok(says(account(stopRow(100, 11, 89))))
  assert.ok(!says(account(stopRow(10, 1, 9))), '剛好 10% → 不印')
  assert.ok(!says(account(stopRow(9, 4, 5))), '樣本 9 次 → 不印')
  assert.ok(!says(account(stopRow(66, 25, 41), 'M13', { retiredIn: ver })), '已退場 → 不印')
  assert.ok(!says(account(stopRow(66, 25, 41), 'M6')), '判交付物的不受這條管')
  const half = account(stopRow(12, 8, 4))
  assert.ok(!says(half))
  assert.deepEqual(half.findings.map((item) => item.key), ['defense-health/stop-reword/M13'], '過半照舊點名')
})

// BL-338(0.1.0-beta.167,holistic-review-167 S13):單版樣本常年不滿 10 次 → 往前逐版加總到滿 10 次再判。
// 讀數取 0.1.0-beta.162–165 合回點紀錄裡 M13 在改量具之前的實況(擋 4/2/7/2、只改說法 3/2/4/1):只看單版 = 四版都「樣本不足不判」。
// 2026-12-16(規格核對必修 2)M13 照 M12 的撤回判法重算後,163–166 只改說法都是 0 —— 本格最後用重算後的讀數對照。
test('檢查的帳:判回覆文字的檢查往前逐版加總 —— 163–165 合計擋 11、只改說法 7 → 點名;只看單版不判;剛滿一半不點名;退場的不點名;判交付物的不加', () => {
  const real = { '0.1.0-beta.162': stopRow(4, 3, 0, 1), '0.1.0-beta.163': stopRow(2, 2), '0.1.0-beta.164': stopRow(7, 4, 1, 2), '0.1.0-beta.165': stopRow(2, 1, 1) }
  const ledgerOf = (rows, extra = {}) => ({ schemaVersion: 1, caps: {}, merges: Object.entries(rows).map(([v, row], index) => ledgerMerge(`m${index}`, v, [ledgerPkg('a', { stops: { M13: row, ...(extra[v] || {}) } })])) })
  const reply = { M13: { judges: 'reply-text' }, M12: { judges: 'deliverable' } }
  const account = checkLedger({ ledger: ledgerOf(real), version: '0.1.0-beta.165', backlogItems: backlogFor, stopChecks: reply })
  const m13 = account.pooled.find((reading) => reading.id === 'M13')
  assert.deepEqual([m13.versions, m13.blocks, m13.rewordOnly, m13.percent, m13.enough], [['0.1.0-beta.163', '0.1.0-beta.164', '0.1.0-beta.165'], 11, 7, 64, true], '從 165 往前加到 163 才滿 10 次,不再往前')
  assert.ok(account.findings.some((item) => item.key === 'defense-health/stop-reword/M13'), '64% 過半 → 點名')
  assert.match(formatCheckLedgerLines(account).join('\n'), /\[M13\] 0\.1\.0-beta\.163 到 165 共 3 版合計 擋 11、只改說法 7\(64%\)—— 過半 → 點名/, '讀數照實印')
  // 對照組:只看這一版(舊判法)= 165 擋 2 次,樣本不足不判 —— 用只有 165 一版的紀錄重現
  assert.ok(!checkLedger({ ledger: ledgerOf({ '0.1.0-beta.165': real['0.1.0-beta.165'] }), version: '0.1.0-beta.165', backlogItems: backlogFor, stopChecks: reply }).findings.some((item) => item.key.startsWith('defense-health/stop-reword/')), '只有單版 → 不判')
  // 這一版還沒有合回點紀錄(版號不在紀錄裡)→ 從紀錄最後一版往前加
  assert.ok(checkLedger({ ledger: ledgerOf(real), version: '0.1.0-beta.167', backlogItems: backlogFor, stopChecks: reply }).findings.some((item) => item.key === 'defense-health/stop-reword/M13'), '167 還沒記 → 照 165 往前的讀數')
  // 剛好一半:加到滿 10 次時 10 次只改說法 5 次 → 不點名
  assert.ok(!checkLedger({ ledger: ledgerOf({ '0.1.0-beta.164': stopRow(6, 3, 3), '0.1.0-beta.165': stopRow(4, 2, 2) }), version: '0.1.0-beta.165', backlogItems: backlogFor, stopChecks: reply }).findings.some((item) => item.key === 'defense-health/stop-reword/M13'), '10 次只改說法 5 次 = 剛好一半 → 不點名')
  // 重算後的實況(governance/merge-points/ledger.json mp13 / mp14 / 165-mp1 / 166-mp1,agent-token-readback.mjs STOP_WITHDRAWAL_RULES.M13):
  // 從 166 往前加到 164 滿 10 次、只改說法 0 → 不點名;同一份紀錄換回舊讀數(上面)→ 點名(兩面)
  const recounted = { '0.1.0-beta.163': stopRow(2, 0, 2), '0.1.0-beta.164': stopRow(7, 0, 5, 2), '0.1.0-beta.165': stopRow(2, 0, 2), '0.1.0-beta.166': stopRow(1, 0, 1) }
  const now = checkLedger({ ledger: ledgerOf(recounted), version: '0.1.0-beta.167', backlogItems: backlogFor, stopChecks: reply })
  const m13Now = now.pooled.find((reading) => reading.id === 'M13')
  assert.deepEqual([m13Now.versions, m13Now.blocks, m13Now.rewordOnly, m13Now.enough], [['0.1.0-beta.164', '0.1.0-beta.165', '0.1.0-beta.166'], 10, 0, true])
  assert.ok(!now.findings.some((item) => item.key.includes('/M13')), '重算後 → 不點名、也不是零真擋')
  // 退場(stopChecks 記 retiredIn;合成,M13 沒有退場)→ 印讀數、不點名;把 retiredIn 拿掉 → 照點名(兩面)
  const retired = checkLedger({ ledger: ledgerOf(real), version: '0.1.0-beta.167', backlogItems: backlogFor, stopChecks: { ...reply, M13: { judges: 'reply-text', retiredIn: '0.1.0-beta.167' } } })
  assert.ok(!retired.findings.some((item) => item.key.includes('/M13')), '退場 → 不點名(連續零真擋也不點)')
  assert.match(formatCheckLedgerLines(retired).join('\n'), /\[M13\] 0\.1\.0-beta\.163 到 165 共 3 版合計 擋 11、只改說法 7\(64%\)—— 已在 0\.1\.0-beta\.167 退場/)
  // 判交付物的不加(M12 每版都只改說法,也不點名)
  const withM12 = checkLedger({ ledger: ledgerOf(real, Object.fromEntries(Object.keys(real).map((v) => [v, { M12: stopRow(5, 5) }]))), version: '0.1.0-beta.165', backlogItems: backlogFor, stopChecks: reply })
  assert.ok(!withM12.pooled.some((reading) => reading.id === 'M12') && !withM12.findings.some((item) => item.key === 'defense-health/stop-reword/M12'))
})

test('檢查的帳:兩版都有出手、真擋都是 0 → 發現;第二版真擋 1 → 無;規格核對兩版必修都 0 → 發現;只有一版 / 前一版量不到 → 不判', () => {
  assert.equal(ZERO_TRUE_BLOCK_VERSIONS, 2)
  const caps = { versions: { '0.1.0-beta.162': { freshTokens: 1000, otherSharePercent: 100, reason: '合成' } } }
  const two = (second, { firstFixes = 1, secondFixes = 1 } = {}) => ({ schemaVersion: 1, caps, merges: [
    ledgerMerge('m161', '0.1.0-beta.161', [ledgerPkg('a', { stops: { M13: stopRow(3, 3) }, requiredFixes: firstFixes })]),
    ledgerMerge('m162', '0.1.0-beta.162', [ledgerPkg('b', { stops: { M13: second }, requiredFixes: secondFixes })]),
  ] })
  const ver = '0.1.0-beta.162'
  assert.deepEqual(keysOfLedger({ ledger: two(stopRow(2, 2)), version: ver }), ['defense-health/zero-true-block/M13'])
  assert.deepEqual(keysOfLedger({ ledger: two(stopRow(2, 1, 1)), version: ver }), [], '第二版真擋 1 → 無')
  assert.deepEqual(keysOfLedger({ ledger: two(stopRow(2, 1, 0, 1)), version: ver }), [], '擋下後有別的工具呼叫 → 不算零真擋(量不到是不是真擋)')
  assert.deepEqual(keysOfLedger({ ledger: two(stopRow(2, 2), { firstFixes: 0, secondFixes: 0 }), version: ver }).sort(), ['defense-health/zero-true-block/M13', 'defense-health/zero-true-block/spec-review'])
  assert.deepEqual(keysOfLedger({ ledger: two(stopRow(1, 0, 1), { firstFixes: 0, secondFixes: 1 }), version: ver }), [], '規格核對第二版必修 1 → 無')
  // 每版一次的目標覆蓋核對不是規格核對(work-process.md「合回點」):兩版都只記到 goal-review 那一包(必修 0)→ 不判規格核對零真擋;
  // 同一份資料把包名換掉(= 拿掉排除)→ 照樣發現(對照組:0.1.0-beta.163 / 164 的實況就是這一格)
  const goalOnly = (name) => ({ schemaVersion: 1, caps, merges: [
    ledgerMerge('m161', '0.1.0-beta.161', [ledgerPkg(name, { stops: {}, requiredFixes: 0 })]),
    ledgerMerge('m162', '0.1.0-beta.162', [ledgerPkg(name, { stops: {}, requiredFixes: 0 })]),
  ] })
  assert.deepEqual(keysOfLedger({ ledger: goalOnly(GOAL_REVIEW_PACKAGE), version: ver }), [], '兩版都只有覆蓋核對那一包 → 不是規格核對,不判')
  assert.deepEqual(keysOfLedger({ ledger: goalOnly('spec'), version: ver }), ['defense-health/zero-true-block/spec-review'], '同一份資料換成一般包名 → 發現')
  const old161 = two(stopRow(2, 2)); delete old161.merges[0].packages[0].stops; old161.merges[0].coordinator = null
  assert.deepEqual(keysOfLedger({ ledger: old161, version: ver }).filter((key) => key.includes('zero-true-block/M13')), [], '前一版沒有擋下帳(C1 之前)→ 不判')
  assert.deepEqual(keysOfLedger({ ledger: { ...two(stopRow(2, 2)), merges: two(stopRow(2, 2)).merges.slice(1) }, version: ver }), [], '只有一版 → 不判')
})

test('檢查的帳:治理佔比 —— 計畫 60%、實際 80% → 發現;55% → 無;沒計畫沒預設 → 量不到的發現;有預設就用預設;讀不到 BL / 待辦 → 量不到', () => {
  const ver = '0.1.0-beta.162'
  // 產品 100、user 點名(BL-341 ③)named、其餘 = recordOnly 那包 + 協調者
  const ledgerOf = (otherPkg, coordinatorFresh, caps) => ({ schemaVersion: 1, caps, merges: [ledgerMerge('m1', ver, [ledgerPkg('ui', { product: 100, tool: 0 }), ledgerPkg('gov', { tool: 100 }), ledgerPkg('misc', { backlog: [FAKE_RECORD_ONLY], tool: otherPkg })],
    { tokens: { input: 0, output: coordinatorFresh, cacheRead: 999999, cacheWrite: 0 }, since: null, stops: {} })] })
  const plan = (percent) => ({ versions: { [ver]: { freshTokens: 10_000, otherSharePercent: percent, reason: '合成' } } })
  assert.deepEqual(keysOfLedger({ ledger: ledgerOf(600, 200, plan(60)), version: ver }), ['defense-health/governance-share/0.1.0-beta.162'], '其餘 800 / 1000 = 80% > 60%')
  assert.deepEqual(keysOfLedger({ ledger: ledgerOf(244, 0, plan(60)), version: ver }), [], '其餘 244 / 444 = 55% ≤ 60%')
  assert.deepEqual(keysOfLedger({ ledger: ledgerOf(600, 200, { versions: {} }), version: ver }), ['defense-health/unmeasured/governance-share/0.1.0-beta.162'], '沒計畫沒預設 → 量不到的發現(不當成沒超)')
  assert.deepEqual(keysOfLedger({ ledger: ledgerOf(600, 200, { versions: { [ver]: { freshTokens: null, otherSharePercent: null, reason: '量不到' } }, default: { otherSharePercent: 90, reason: '合成預設' } }), version: ver }), [], '這一版寫 null、有預設 90% → 用預設')
  assert.deepEqual(keysOfLedger({ ledger: ledgerOf(600, 200, { versions: {}, default: { otherSharePercent: 70, reason: '合成預設' } }), version: ver }), ['defense-health/governance-share/0.1.0-beta.162'])
  const share = governanceShare({ merges: ledgerOf(600, 200).merges, backlogItems: backlogFor })
  assert.deepEqual([share.productPercent, share.namedPercent, share.otherPercent, share.total], [10, 10, 80, 1000], '快取讀取不算進新處理 token')
  assert.equal(governanceShare({ merges: ledgerOf(600, 200).merges, backlogItems: null }).ok, false, '待辦讀不到 → 量不到')
  const noBl = ledgerOf(600, 200); delete noBl.merges[0].packages[2].backlog
  assert.match(governanceShare({ merges: noBl.merges, backlogItems: backlogFor }).reason, /misc\(沒有 BL 編號欄/, '舊紀錄沒有 BL 編號 → 量不到,不猜')
  assert.equal(governanceShare({ merges: [], backlogItems: backlogFor }).ok, false, '這一版 0 筆 → 量不到')
  const reviewOnly = ledgerOf(600, 200)
  reviewOnly.merges[0].packages[2].roles = { implement: 0, review: 1 }
  assert.match(governanceShare({ merges: reviewOnly.merges, backlogItems: backlogFor }).reason, /misc\(實作花費沒讀到/, '只讀到核對那一支、分類寫產品類 0 → 量不到,不當成沒做產品')
  // 每版目標覆蓋核對那一包本來就只有核對者 → 照算,不當成沒讀到
  const goalOnly163 = ledgerOf(600, 200)
  goalOnly163.merges[0].packages.push({ ...ledgerPkg(GOAL_REVIEW_PACKAGE, { backlog: [], tool: 0, readOnly: 100 }), roles: { implement: 0, review: 1 }, agents: ['goal'] })
  const withGoal = governanceShare({ merges: goalOnly163.merges, backlogItems: backlogFor })
  assert.deepEqual([withGoal.ok, withGoal.total], [true, 1100], withGoal.reason)
  const coordinatorOf = (session, output) => ({ tokens: { input: 0, output, cacheRead: 0, cacheWrite: 0 }, since: null, session })
  // hotfix 形狀(BL-338):包只有每版覆蓋核對、主體由協調者自己做 → 協調者那一份不拿來判治理超標,核對那一包照判;多一個別的包 → 協調者照算其餘
  const hotfix = (reviewTool, extra = []) => ({ schemaVersion: 1, caps: { versions: {}, default: { otherSharePercent: 30, reason: '合成預設' } }, merges: [ledgerMerge('m1', ver, [ledgerPkg(GOAL_REVIEW_PACKAGE, { backlog: [], tool: reviewTool }), ...extra], coordinatorOf('S1', 800))] })
  assert.deepEqual(keysOfLedger({ ledger: hotfix(200), version: ver }), [], '核對 200 / 1000 = 20% ≤ 30%,協調者 80% 不當成治理')
  assert.deepEqual(keysOfLedger({ ledger: hotfix(800), version: ver }), ['defense-health/governance-share/0.1.0-beta.162'], '核對 800 / 1600 = 50% > 30% → 照樣發現')
  assert.deepEqual(keysOfLedger({ ledger: hotfix(200, [ledgerPkg('ui', { product: 100, tool: 0 })]), version: ver }), ['defense-health/governance-share/0.1.0-beta.162'], '有別的包 → 協調者照算其餘(1000 / 1100)')
  // 同一個協調者工作階段記兩筆(後一筆 since 為空 = 從頭累計)→ 只算最後一筆;兩個工作階段 → 各取最後再相加(BL-706 判定表在下面)
  const overlap = governanceShare({ merges: [ledgerMerge('a', ver, [ledgerPkg('x', { tool: 0, product: 10 })], coordinatorOf('S1', 100), '2026-12-08T01:00:00Z'), ledgerMerge('b', ver, [ledgerPkg('y', { tool: 0, product: 10 })], coordinatorOf('S1', 300), '2026-12-08T02:00:00Z')], backlogItems: backlogFor })
  assert.deepEqual([overlap.coordinatorFresh, overlap.coordinatorSessions, overlap.coordinatorSuperseded], [300, 1, 1])
  const twoSessions = governanceShare({ merges: [ledgerMerge('a', ver, [ledgerPkg('x', { tool: 0, product: 10 })], coordinatorOf('S1', 100), '2026-12-08T01:00:00Z'), ledgerMerge('b', ver, [ledgerPkg('y', { tool: 0, product: 10 })], coordinatorOf('S2', 300), '2026-12-08T02:00:00Z')], backlogItems: backlogFor })
  assert.deepEqual([twoSessions.coordinatorFresh, twoSessions.coordinatorSessions, twoSessions.coordinatorSuperseded], [400, 2, 0], '兩個工作階段 → 相加(舊判法取最大一筆 = 300,把另一個工作階段藏掉)')
  const printed = formatCheckLedgerLines(checkLedger({ ledger: ledgerOf(600, 200, plan(60)), version: ver, backlogItems: backlogFor })).join('\n')
  assert.match(printed, /治理佔比:產品類 10%、user 點名的治理 10%、其餘 80%.*總量 1,000;版預算 總量 10,000、其餘佔比 60%;上限 60%/)
  assert.match(formatCheckLedgerLines({ ok: false, reason: '讀不到' }).join('\n'), /檢查的帳:量不到/)
})

// ── BL-706:同一份對話紀錄記了好幾筆,擋下數與花費共用 countLedgerReadings 的判斷 ──
// 0.1.0-beta.168 三個協調者工作階段記了 36 筆、每筆都是從頭累計(since 空),舊判法擋下數逐筆相加([M10] 印 26 / 25,實際 6 / 5)、花費取全版最大一筆。
// 判定表四格 + 跨版 + 包 + 168 實況;每格同一份資料都附舊判法的讀數(對照組:改前紅在哪裡)。
const BL706 = '0.1.0-beta.168'
const t = (hour, minute = 0) => `2026-12-18T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00.000Z`
// session 一律帶這個鍵(undefined = 判不出是哪一份紀錄;ledgerMerge 只在沒有這個鍵時補合成的)
const coordWith = (session, { since = null, until = null, output = 0, stops = {} } = {}) => ({ tokens: { input: 0, output, cacheRead: 0, cacheWrite: 0 }, since, until, session, stops })
const reading = (id, at, coordinator, packages = [ledgerPkg('p', { tool: 0, product: 0, agents: [] })], version = BL706) => ({ ...ledgerMerge(id, version, packages, coordinator, at) })
const m10Of = (merges, version = BL706) => { const row = versionStops(merges, countLedgerReadings(merges), version)?.M10; return row ? [row.blocks, row.rewordOnly, row.unmeasured ?? null] : null }
const shareOf = (merges, version = BL706) => governanceShare({ merges, version, backlogItems: backlogFor })
// 舊判法(BL-706 之前的 stopsOf):這一版每筆的協調者與每包擋下帳逐筆相加
const oldSum = (merges, version = BL706) => merges.filter((merge) => merge.version === version).flatMap((merge) => [merge.coordinator?.stops, ...(merge.packages || []).map((pkg) => pkg?.stops)]).reduce((sum, table) => [sum[0] + (table?.M10?.blocks ?? 0), sum[1] + (table?.M10?.rewordOnly ?? 0)], [0, 0])
const reply = { M10: { judges: 'reply-text' } }
// 只看協調者那幾筆(每筆合回點另有一包的讀數)
const coordinatorsOf = (merges) => countLedgerReadings(merges).filter((item) => item.kind === 'coordinator')

test('BL-706 判定表:單一工作階段重疊 → 取最後一筆;兩個工作階段各自累計 → 各取最後再相加;不重疊的增量 → 相加;判不出工作階段 → 量不到', () => {
  // ① 單一工作階段、從頭累計記三筆:擋下數與花費都等於最後一筆
  const one = [
    reading('a', t(1), coordWith('S1', { output: 100, stops: { M10: stopRow(2, 2) } })),
    reading('b', t(2), coordWith('S1', { output: 250, stops: { M10: stopRow(4, 3) } })),
    reading('c', t(3), coordWith('S1', { output: 300, stops: { M10: stopRow(5, 4) } })),
  ]
  assert.deepEqual(m10Of(one), [5, 4, null], '① 取最後一筆')
  assert.deepEqual(oldSum(one), [11, 9], '① 對照組:舊判法逐筆相加 = 11 / 9')
  assert.equal(shareOf(one).coordinatorFresh, 300)
  // ② 兩個工作階段各自從頭累計:各取最後一筆再相加(不是全版取最大一筆 —— 那是下限,會把第二個工作階段藏掉)
  const two = [...one, reading('d', t(4), coordWith('S2', { output: 50, stops: { M10: stopRow(1, 1) } })), reading('e', t(5), coordWith('S2', { output: 80, stops: { M10: stopRow(2, 2) } }))]
  assert.deepEqual(m10Of(two), [7, 6, null], '② 5 / 4 + 2 / 2')
  assert.equal(shareOf(two).coordinatorFresh, 380, '② 花費同一支判斷:300 + 80(全版取最大一筆 = 300)')
  assert.deepEqual([shareOf(two).coordinatorSessions, shareOf(two).coordinatorSuperseded], [2, 3])
  // ③ 同一個工作階段、since 接上一筆窗尾的增量:不重疊 → 相加
  const increments = [
    reading('a', t(2), coordWith('S1', { until: t(2), output: 100, stops: { M10: stopRow(2, 1) } })),
    reading('b', t(3), coordWith('S1', { since: t(2), until: t(3), output: 200, stops: { M10: stopRow(3, 3) } })),
  ]
  assert.deepEqual(m10Of(increments), [5, 4, null], '③ 2 / 1 + 3 / 3')
  // ③ 的邊:since 只寫到秒、前一筆記帳時間帶毫秒(0.1.0-beta.167 167-mp2 的實況:since 19:22:54Z、前一筆 at 19:22:54.468Z)→ 同一秒算接上;早一整秒 → 交錯、量不到
  const secondOf = (since) => [reading('a', '2026-12-18T02:00:00.468Z', coordWith('S1', { output: 100, stops: { M10: stopRow(2, 1) } })), reading('b', t(3), coordWith('S1', { since, until: t(3), output: 200, stops: { M10: stopRow(3, 3) } }))]
  assert.deepEqual(m10Of(secondOf('2026-12-18T02:00:00Z')), [5, 4, null], '③ 同一秒 → 增量相加')
  assert.match(m10Of(secondOf('2026-12-18T01:59:59Z'))[2], /時間窗交錯/, '③ 早一整秒 → 量不到')
  assert.equal(shareOf(increments).coordinatorFresh, 300)
  // ④ 一筆判不出是哪一份紀錄(協調者沒有 session)而且帶值 → 那一支量不到;不當成 0、也不當成沒過半
  const blind = [reading('a', t(1), coordWith(undefined, { output: 100, stops: { M10: stopRow(12, 12) } }))]
  assert.deepEqual(m10Of(blind), [12, 12, '判不出是哪一份對話紀錄(協調者沒有 session、包沒有 agents)'])
  assert.match(shareOf(blind).reason, /協調者 a\(判不出是哪一份對話紀錄/)
  const blindAccount = checkLedger({ ledger: { schemaVersion: 1, caps: {}, merges: blind }, version: BL706, backlogItems: backlogFor, stopChecks: reply })
  assert.ok(blindAccount.findings.some((item) => item.key === 'defense-health/unmeasured/stop-reword/M10'), '④ 量不到 → 列一項量不到')
  assert.ok(!blindAccount.findings.some((item) => item.key === 'defense-health/stop-reword/M10'), '④ 值不可信 → 不據以點名過半')
  assert.match(formatCheckLedgerLines(blindAccount).join('\n'), /\[M10\] 量不到\(判不出是哪一份對話紀錄/)
  // ④ 的邊:判不出的那一筆沒擋過(那一欄是 0)→ 不論怎麼重疊都是 0,不列量不到
  assert.equal(m10Of([reading('a', t(1), coordWith(undefined, { output: 0, stops: { M13: stopRow(1, 0, 1) } }))]), null)
  // ④ 的邊:時間窗交錯(後一筆 since 落在前一筆窗內)→ 量不到;之後同一版有一筆從頭累計的包住兩筆 → 解除(合計 = 最後那一筆)
  const crossed = [
    reading('a', t(2), coordWith('S1', { output: 100, stops: { M10: stopRow(2, 1) } })),
    reading('b', t(3), coordWith('S1', { since: t(1), until: t(3), output: 150, stops: { M10: stopRow(3, 2) } })),
  ]
  assert.match(m10Of(crossed)[2], /時間窗交錯/)
  assert.deepEqual(m10Of([...crossed, reading('c', t(4), coordWith('S1', { output: 400, stops: { M10: stopRow(6, 5) } }))]), [6, 5, null])
})

test('BL-706 跨版與每包:同一個工作階段跨版 → 後一版只算多出來的;判不出的被別版包住 → 包住它的那一筆也量不到;同一批代理記兩筆 → 包與規格核對只算一次', () => {
  const versions = [
    reading('m167', t(1), coordWith('S1', { output: 100, stops: { M10: stopRow(1, 1) } }), undefined, '0.1.0-beta.167'),
    reading('m168', t(2), coordWith('S1', { output: 350, stops: { M10: stopRow(4, 2) } })),
  ]
  assert.deepEqual(m10Of(versions, '0.1.0-beta.167'), [1, 1, null])
  assert.deepEqual(m10Of(versions), [3, 1, null], '168 = 4 / 2 − 167 的 1 / 1')
  assert.equal(shareOf(versions).coordinatorFresh, 250)
  // 167 那一筆窗交錯(判不出)、168 從頭累計包住它 → 分不出哪些屬於哪一版 → 168 也量不到
  const crossedOld = [
    reading('x', t(1), coordWith('S1', { output: 10, stops: { M10: stopRow(1, 0, 1) } }), undefined, '0.1.0-beta.167'),
    reading('y', t(2), coordWith('S1', { since: t(0), until: t(2), output: 20, stops: { M10: stopRow(1, 0, 1) } }), undefined, '0.1.0-beta.167'),
    reading('z', t(3), coordWith('S1', { output: 30, stops: { M10: stopRow(2, 1, 1) } })),
  ]
  assert.match(m10Of(crossedOld)[2], /包住別版量不到的讀數/)
  // 每包:同一批代理(agents 相同)在 mp1 與 mp4 各記一次(0.1.0-beta.168 apt / cons / comp 的實況)→ 擋下、花費、規格核對只算一次
  const pkgOf = (fresh, stops, fixes) => ledgerPkg('apt', { tool: fresh, readOnly: fresh, stops, requiredFixes: fixes, agents: ['agent-apt-1', 'agent-apt-2'] })
  const twice = [
    reading('mp1', t(1), coordWith('S1', { output: 0 }), [pkgOf(100, { M13: stopRow(2, 1, 1) }, 2)]),
    reading('mp4', t(4), coordWith('S1', { output: 0 }), [pkgOf(160, { M13: stopRow(3, 1, 2) }, 1)]),
  ]
  const account = checkLedger({ ledger: { schemaVersion: 1, caps: {}, merges: twice }, version: BL706, backlogItems: backlogFor, stopChecks: { M13: { judges: 'reply-text' } } })
  assert.deepEqual([account.stops.M13.blocks, account.stops.M13.rewordOnly], [3, 1], '包的擋下帳 = 最後一筆(舊判法 5 / 2)')
  assert.deepEqual([account.reviews.packages, account.reviews.reviewed, account.reviews.requiredFixes, account.reviews.fresh], [2, 1, 3, 160], '核對 1 包、花費 160(舊判法 2 包、260);必修是每個合回點各自判的,照加')
  assert.equal(shareOf(twice).named, 320, '包的花費分類也只算一次(舊判法 520)')
  // G-14:寫了補不回的理由 → 同一個理由併成一句,整版仍是量不到(有核對者的讀數也不當成那一包的花費)
  const noted = governanceShare({ merges: [reading('n1', t(1), coordWith('S1', { output: 0 }), [{ ...pkgOf(100, {}, 0), name: 'p1', usageUnmeasured: '那台的紀錄已回收' }, { ...pkgOf(100, {}, 0), name: 'p2', tokens: null, split: null, agents: [], usageUnmeasured: '那台的紀錄已回收' }])], version: BL706, backlogItems: backlogFor })
  assert.deepEqual([noted.ok, noted.reason], [false, '量不到:2 包次(p1、p2):那台的紀錄已回收'])
  // G-14:報告沒帶核對花費(reviewUnmeasured)→ 算核對過一包、花費另列,不當成 0;全部沒帶 → 花費量不到
  const unread = (name) => ({ ...pkgOf(0, {}, 0), name, agents: [`impl-${name}`], roles: { implement: 1, review: null }, perRole: { implement: { fresh: 5 }, review: null }, reviewUnmeasured: 'r.md:沒帶核對花費' })
  const reviewsWith = (...packages) => {
    const checks = checkLedger({ ledger: { schemaVersion: 1, caps: {}, merges: [reading('r1', t(1), coordWith('S1', { output: 0 }), packages)] }, version: BL706, backlogItems: backlogFor, stopChecks: {} })
    return [checks.reviews.reviewed, checks.reviews.fresh, checks.reviews.costUnread]
  }
  assert.deepEqual(reviewsWith(pkgOf(100, {}, 0), unread('u1')), [2, 100, 1])
  assert.deepEqual(reviewsWith(unread('u1'), unread('u2')), [2, null, 2])
  assert.deepEqual(reviewsWith(pkgOf(100, {}, 0)), [1, 100, 0])
  // 技能:同一次執行(同技能、同開始時間)在兩筆都出現 → 只算一次,取最後記到的花費
  assert.deepEqual(versionSkills([{ skills: [{ skill: 's', at: t(1), fresh: 10 }] }, { skills: [{ skill: 's', at: t(1), fresh: 25 }, { skill: 's', at: t(3), fresh: 5 }] }]), { runs: 2, fresh: 30 })
})

test('BL-706 168 實況(合回點紀錄到 168-mp55 為止,工作階段由 --fill-sessions 從對話紀錄補):[M10] 6 / 5、不點名過半;往前加到 167 碰到開頭沒讀到 → 量不到;162 的 mp10 → mp11 空檔;舊判法逐筆相加重現 26 / 25', () => {
  const ledger = JSON.parse(readFileSync(new URL('../../../governance/merge-points/ledger.json', import.meta.url), 'utf8'))
  const last = ledger.merges.findIndex((merge) => merge.id === '168-mp55')
  assert.ok(last > 0, '紀錄裡有 168-mp55(證明儀器拿得到資料)')
  const merges = ledger.merges.slice(0, last + 1)
  assert.ok(merges.filter((merge) => merge.version === BL706).every((merge) => typeof merge.coordinator?.session === 'string'), '168 每筆協調者都有 session')
  assert.deepEqual(oldSum(merges), [26, 25], '對照組:舊判法逐筆相加 = 這一版 release:status 印的 26 / 25')
  assert.deepEqual(m10Of(merges), [6, 5, null], '每個工作階段取最後一筆、相加 = 6 / 5(52112fe1 的 5 / 4 + 4bd070fa 的 1 / 1)')
  const account = checkLedger({ ledger: { ...ledger, merges }, version: BL706, backlogItems: [], stopChecks: { M10: { judges: 'reply-text' }, M13: { judges: 'reply-text' } } })
  const m10 = account.pooled.find((item) => item.id === 'M10')
  assert.equal(m10.enough, false, '168 只有 6 次、不滿 10 次 → 不判過半')
  assert.deepEqual([m10.blocks, m10.unmeasured?.version], [6, '0.1.0-beta.167'], '再往前加到 167:167-mp1 是那份紀錄的第一筆、卻從中途讀起(BL-338;改前照加成 7,一路加到 162 才停)')
  assert.match(m10.unmeasured.reason, /2026-12-15T07:31:06Z 之前那一段沒被任何一筆讀到\(合回點 167-mp1 從中途讀起,前面沒有別筆讀過\)/)
  assert.ok(!account.findings.some((item) => item.key === 'defense-health/stop-reword/M10'), '不再點名 defense-health/stop-reword/M10')
  assert.ok(account.findings.some((item) => item.key === 'defense-health/unmeasured/stop-reword/M10'), '空檔裡擋過幾次 M10 沒看到 → 量不到(不當成 0 照加)')
  const readings = countLedgerReadings(merges)
  assert.deepEqual(readings.filter((item) => item.gap).map((item) => merges[item.merge].id), ['mp11', 'mp12', 'mp14', '165-mp1', '167-mp1'], '兩筆之間有空檔的只有 162 mp11(167 的增量、168-mp44 起帶 until 的都接得上);其餘四筆是那份紀錄的第一筆就從中途讀起(b161-final 也是,後面同一版有從頭累計的一筆包住 → 解除)')
  assert.match(readings.find((item) => item.gap && merges[item.merge].id === 'mp11').gap, /2026-12-11T16:01:00Z 到 2026-12-11T17:52:14Z 沒被任何一筆讀到\(合回點 mp10 的窗尾到 mp11 的 since 之間有空檔\)/, '162:同一份紀錄 6af75281 在 mp10 的 until 與 mp11 的 since 之間有一段沒讀到')
  assert.equal(versionStops(merges, readings, BL706).unmeasured, undefined, '168 這一版本身沒有空檔')
})

test('BL-706 空檔與毫秒交錯:同一份紀錄前後兩筆之間沒讀到的一段 → 那一版每一支擋下帳與花費都量不到並指名;交錯 800 毫秒 → 量不到;接上 → 照加', () => {
  const older = reading('m167', t(0), coordWith('S0', { output: 10, stops: { M9: stopRow(3, 3) } }), undefined, '0.1.0-beta.167')
  // 空檔:a 讀到 01:00,b 從 02:00 讀起 —— 01:00–02:00 沒被任何一筆讀到;b 自己沒擋過 M10,空檔裡擋過幾次也沒看到
  const gapOf = (since) => [older, reading('a', t(1), coordWith('S1', { output: 100, stops: { M10: stopRow(2, 1) } })), reading('b', t(3), coordWith('S1', { since, until: t(3), output: 50, stops: { M13: stopRow(1, 0, 1) } }))]
  const gapped = gapOf(t(2))
  const readings = countLedgerReadings(gapped)
  assert.match(coordinatorsOf(gapped)[2].gap, /同一份紀錄 2026-12-18T01:00:00\.000Z 到 2026-12-18T02:00:00\.000Z 沒被任何一筆讀到\(合回點 a 的窗尾到 b 的 since 之間有空檔\)/, '指名哪一段、哪兩筆')
  const table = versionStops(gapped, readings, BL706)
  assert.match(table.unmeasured, /沒被任何一筆讀到/, '整張表量不到(空檔裡擋過的那一支可能不在表上)')
  assert.match(table.M10.unmeasured, /空檔/, 'b 沒擋過 M10 也量不到 —— 不當成 0 照加')
  assert.deepEqual(Object.keys(table).sort(), ['M10', 'M13'], '表的量不到不列舉(呼叫端逐列走不會多出一列)')
  const account = checkLedger({ ledger: { schemaVersion: 1, caps: {}, merges: gapped }, version: BL706, backlogItems: backlogFor, stopChecks: { M9: { judges: 'reply-text' }, M10: { judges: 'reply-text' }, M13: { judges: 'reply-text' } } })
  assert.deepEqual(account.findings.filter((item) => item.key.includes('stop-reword/')).map((item) => item.key).sort(), ['defense-health/unmeasured/stop-reword/M10', 'defense-health/unmeasured/stop-reword/M13', 'defense-health/unmeasured/stop-reword/M9'], '168 表上沒有 M9 也停在 168(不往 167 加)')
  assert.match(formatCheckLedgerLines(account).join('\n'), /結束前檢查:每一支都量不到\(同一份紀錄/)
  assert.match(shareOf(gapped).reason, /協調者 b\(同一份紀錄 .* 沒被任何一筆讀到/, '花費同一支判斷 → 量不到')
  // 還原:b 從 a 的窗尾讀起 → 接上,照加,無空檔
  const joined = gapOf(t(1))
  assert.equal(coordinatorsOf(joined)[2].gap, null)
  assert.deepEqual(m10Of(joined), [2, 1, null])
  assert.equal(shareOf(joined).coordinatorFresh, 150)
  assert.ok(!checkLedger({ ledger: { schemaVersion: 1, caps: {}, merges: joined }, version: BL706, backlogItems: backlogFor, stopChecks: reply }).findings.some((item) => item.key.includes('stop-reword/')))
  // 交錯 800 毫秒:a 讀到 10:00:00.900,b 從 10:00:00.100 讀起(帶小數秒)→ 交錯 → 量不到;舊判法比到秒會當成接上、中間那段算兩次
  const cross = (since) => [reading('a', '2026-12-18T10:00:00.900Z', coordWith('S1', { output: 100, stops: { M10: stopRow(2, 1) } })), reading('b', t(11), coordWith('S1', { since, until: t(11), output: 50, stops: { M10: stopRow(1, 1) } }))]
  assert.match(m10Of(cross('2026-12-18T10:00:00.100Z'))[2], /時間窗交錯/, '帶小數秒照毫秒比:早 800 毫秒 = 交錯')
  assert.match(m10Of(cross('2026-12-18T10:00:00.000Z'))[2], /時間窗交錯/, '帶小數秒(即使是 .000)不放寬到秒 —— 比到秒只給只寫到秒的 since')
  assert.deepEqual(m10Of(cross('2026-12-18T10:00:00.900Z')), [3, 2, null], '還原:同一刻 → 接上')
  assert.deepEqual(m10Of(cross('2026-12-18T10:00:00Z')), [3, 2, null], '只寫到秒、跟窗尾同一秒 → 接上(b162-mp4、mp6、167-mp2 的形狀)')
  assert.equal(coordinatorsOf(cross('2026-12-18T10:00:01Z'))[1].gap?.includes('沒被任何一筆讀到'), true, '只寫到秒、晚一秒 → 空檔')
})

test('BL-706 空檔只跟窗尾最晚的那一筆比:增量鏈接得上就不是空檔;跟最後一筆交錯是交錯;同一版包住空檔 → 解除,別版包住 → 留著', () => {
  // 167 的形狀:a 從頭累計、b since 只寫到秒、c since 帶毫秒等於 b 的 at —— c 跟 a 比是「後面」,跟 b 接上 → 沒有空檔
  const chain = [
    reading('a', '2026-12-18T01:00:00.468Z', coordWith('S1', { output: 100, stops: { M10: stopRow(1, 1) } })),
    reading('b', '2026-12-18T02:00:00.684Z', coordWith('S1', { since: '2026-12-18T01:00:00Z', output: 50, stops: { M10: stopRow(1, 0, 1) } })),
    reading('c', t(3), coordWith('S1', { since: '2026-12-18T02:00:00.684Z', output: 25, stops: { M10: stopRow(1, 1) } })),
  ]
  assert.deepEqual(coordinatorsOf(chain).map((item) => [item.gap, item.unclear]), [[null, null], [null, null], [null, null]])
  assert.deepEqual(m10Of(chain), [3, 2, null])
  // c 的 since 落在 b 的窗內、晚於 a 的窗尾 → 跟最後一筆 b 交錯,不是跟 a 之間的空檔
  const overlapLast = [chain[0], reading('b', t(3), coordWith('S1', { since: '2026-12-18T01:00:00.468Z', until: t(3), output: 50 })), reading('c', t(4), coordWith('S1', { since: t(2), until: t(4), output: 25, stops: { M10: stopRow(1, 1) } }))]
  assert.deepEqual([coordinatorsOf(overlapLast)[2].gap, /時間窗交錯/.test(coordinatorsOf(overlapLast)[2].unclear)], [null, true])
  // 同一版後來有一筆從頭累計包住空檔 → 解除(合計 = 那一筆);別版包住 → 前一版留著量不到、包住它的那一筆也量不到
  const gapThen = (version) => [reading('a', t(1), coordWith('S1', { output: 100, stops: { M10: stopRow(2, 1) } }), undefined, '0.1.0-beta.167'), reading('b', t(3), coordWith('S1', { since: t(2), until: t(3), output: 50 }), undefined, '0.1.0-beta.167'), reading('c', t(4), coordWith('S1', { output: 400, stops: { M10: stopRow(6, 5) } }), undefined, version)]
  const same = gapThen('0.1.0-beta.167')
  assert.deepEqual([coordinatorsOf(same).map((item) => item.gap), m10Of(same, '0.1.0-beta.167')], [[null, null, null], [6, 5, null]], '同一版包住 → 解除')
  const cross = gapThen(BL706)
  assert.match(versionStops(cross, countLedgerReadings(cross), '0.1.0-beta.167').unmeasured, /沒被任何一筆讀到/, '167 的空檔還在')
  assert.match(m10Of(cross)[2], /包住別版量不到的讀數\(0\.1\.0-beta\.167 合回點 b:同一份紀錄/, '168 包住 167 的空檔 → 168 那一筆也量不到')
})

test('BL-338 空檔漏判:被包住的那一筆窗尾最晚也看得到前面的空檔;跟更晚的一筆交錯時照樣看開頭;某份紀錄第一筆就從中途讀起 → 量不到,從頭讀的那一筆包住 → 解除', () => {
  const at = (id, end, since, output = 50, version = BL706) => reading(id, end, coordWith('S1', { since, until: end, output, stops: { M10: stopRow(1, 1) } }), undefined, version)
  const gapsOf = (merges) => coordinatorsOf(merges).map((item) => item.gap)
  // 讀到 10:00;11:00–12:00;10:30–13:00 → 10:00–10:30 沒人讀到。改前只跟窗尾最晚的(被包住的)那一筆比、又把它的空檔清掉 → 三筆都是空
  const contained = [at('a', t(10), null), at('b', t(12), t(11)), at('c', t(13), t(10, 30))]
  assert.match(gapsOf(contained)[2], /2026-12-18T10:00:00\.000Z 到 2026-12-18T10:30:00\.000Z 沒被任何一筆讀到\(合回點 a 的窗尾到 c 的 since 之間有空檔\)/, '指名沒讀到的那一段,跟 a 比、不跟被包住的 b 比')
  assert.equal(gapsOf(contained)[1], null, 'b 的空檔由包住它的 c 標')
  assert.match(m10Of(contained)[2], /空檔/)
  assert.match(shareOf(contained).reason, /協調者 c\(同一份紀錄/)
  // 同一個起點記兩次(b 與 c 都從 10:30 讀起):b 被 c 包住、空檔解除,前面那一段改由 c 標;第一筆就從中途讀起的也一樣
  assert.deepEqual(gapsOf([at('a', t(10), null), at('b', t(12), t(10, 30)), at('c', t(13), t(10, 30))]).map((gap) => /10:00:00\.000Z 到 2026-12-18T10:30/.test(gap ?? '')), [false, false, true])
  assert.deepEqual(gapsOf([at('b', t(12), t(10, 30)), at('c', t(13), t(10, 30))]).map((gap) => /10:30:00\.000Z 之前那一段/.test(gap ?? '')), [false, true])
  // 還原:c 從 10:00 讀起 → 蓋滿 → 沒有空檔,合計 = a + c
  const filled = [at('a', t(10), null), at('b', t(12), t(11)), at('c', t(13), t(10), 70)]
  assert.deepEqual([gapsOf(filled), m10Of(filled), shareOf(filled).coordinatorFresh], [[null, null, null], [2, 2, null], 120])
  // c 跟更晚的 b 交錯(10:30–11:30):開頭之前那一段照樣沒讀到 —— 起點比 c 還晚的 b 不能拿來比
  const crossing = [at('a', t(10), null), at('b', t(12), t(11)), at('c', t(11, 30), t(10, 30))]
  assert.match(gapsOf(crossing)[2], /2026-12-18T10:00:00\.000Z 到 2026-12-18T10:30:00\.000Z/)
  // 某份紀錄在帳本第一筆就帶 since → 開頭那段沒讀到;接上它的增量不重複標,但那一版整張量不到
  const headless = [at('a', t(2), t(1), 100), at('b', t(3), t(2), 200)]
  assert.match(gapsOf(headless)[0], /2026-12-18T01:00:00\.000Z 之前那一段沒被任何一筆讀到\(合回點 a 從中途讀起,前面沒有別筆讀過\)/)
  assert.equal(gapsOf(headless)[1], null)
  assert.match(m10Of(headless)[2], /從中途讀起/)
  assert.match(shareOf(headless).reason, /協調者 a\(同一份紀錄/)
  assert.deepEqual(m10Of([at('a', t(2), null, 100), at('b', t(3), t(2), 200)]), [2, 2, null], '還原:第一筆從頭讀起(since 空)→ 照加')
  // 同一版後來有一筆從頭累計包住它 → 解除(b161-final → b161-pagefix 的形狀)
  assert.deepEqual([gapsOf([...headless, at('c', t(4), null, 400)]), m10Of([...headless, at('c', t(4), null, 400)])], [[null, null, null], [1, 1, null]])
  // 每包的窗是協調者的:協調者接得上、包第一次出現 → 不標(代理是窗內才開的)
  const later = [at('a', t(2), null), { ...at('b', t(3), t(2)), packages: [ledgerPkg('q', { tool: 5, agents: ['agent-q'] })] }]
  assert.deepEqual(countLedgerReadings(later).map((item) => item.gap), [null, null, null, null])
})

test('BL-338 包的讀數前面有空檔:規格核對花費 → 量不到、治理佔比點名那一包;接得上 → 照算', () => {
  // 協調者換了一個工作階段(各自從頭讀),包 apt 的同一支代理在 01:00 讀到、下一次從 02:00 讀起 → 空檔只在包的那一筆
  const pkgOf = (fresh) => ledgerPkg('apt', { tool: fresh, readOnly: fresh, stops: { M13: stopRow(1, 1) }, agents: ['agent-apt'] })
  const mergesOf = (since) => [
    reading('mp1', t(1), coordWith('S1', { until: t(1) }), [pkgOf(100)]),
    { ...reading('mp2', t(3), coordWith('S1', { since: t(1), until: t(3) }), []), packages: [] },
    reading('mp3', t(3), coordWith('S1', { since, until: t(3) }), [pkgOf(60)]),
  ]
  const accountOf = (merges) => checkLedger({ ledger: { schemaVersion: 1, caps: {}, merges }, version: BL706, backlogItems: backlogFor, stopChecks: { M13: { judges: 'reply-text' } } })
  const gapped = mergesOf(t(2))
  const rows = countLedgerReadings(gapped)
  assert.deepEqual(rows.filter((item) => item.gap).map((item) => [item.kind, gapped[item.merge].id]), [['package', 'mp3']], '只有包那一筆有空檔(協調者 01:00–03:00 有人讀)')
  assert.equal(accountOf(gapped).reviews.fresh, null, '規格核對花費:有一段沒讀到 → 量不到,不印 160')
  assert.match(shareOf(gapped).reason, /apt\(同一份紀錄 .* 沒被任何一筆讀到/, '治理佔比:點名那一包')
  const joined = mergesOf(t(1))
  assert.deepEqual(countLedgerReadings(joined).filter((item) => item.kind === 'package').map((item) => item.gap), [null, null])
  assert.equal(accountOf(joined).reviews.fresh, 160, '還原:接得上 → 照算')
})

test('核對跑過的證據(BL-341 規劃 2.0 第 4 列;BL-753 ① 不再比模型):goal-review 那一包在帳本 → 無(不論模型);這一版沒有那一包 → 量不到;review 版號不符時只出版號那一項', () => {
  const ver = '0.1.0-beta.162'
  const table = { blocks: [], gaps: [], goals: [{ id: 'G1', verdict: '合理' }], goalLimit: 20, review: { version: ver, model: 'claude-fable-5-2' } }
  const withReview = (models) => ({ schemaVersion: 1, merges: [ledgerMerge('m1', ver, [ledgerPkg('goal-review', { models })])] })
  const keys = (ledger, version = ver, head = table) => defenseFindings(fullHealth({ goalCoverage: goalCoverageHealth({ head, base: head, version, ledger }) }), items).map((item) => item.key)
  assert.deepEqual(keys(withReview(['claude-fable-5-2'])), [], '帳本有那一包 → 無')
  // 兩面對照(BL-753 ①):舊版這一格是 goal-review/model-<版號>(模型不等於 reviewerModel);沒參與規劃的別的模型跑的,不再是發現
  assert.deepEqual(keys(withReview(['claude-opus-5-5'])), [], '別的模型跑的 → 無(不指定模型)')
  assert.deepEqual(keys(withReview(['claude-opus-5-5']), ver, { ...table, reviewerModel: 'claude-fable-5-2' }), [], '舊表還帶 reviewerModel(合回點拿掉之前)→ 也不拿它比')
  assert.deepEqual(keys(withReview([])), [], '模型讀不到 → 不比模型,只看那一包在不在')
  assert.ok(!('reviewerModel' in goalCoverageHealth({ head: { ...table, reviewerModel: 'x' }, version: ver })), '讀數不再帶 reviewerModel')
  assert.deepEqual(keys({ schemaVersion: 1, merges: [ledgerMerge('m1', ver, [ledgerPkg('ledger')])] }), ['defense-health/unmeasured/goal-review-model/0.1.0-beta.162'], '這一版沒有 goal-review 那一包 → 量不到')
  assert.deepEqual(keys(null), ['defense-health/unmeasured/goal-review-model/0.1.0-beta.162'], 'ledger 讀不到 → 量不到')
  assert.deepEqual(keys(withReview(['claude-opus-5-5']), '0.1.0-beta.163'), ['defense-health/goal-review/version-0.1.0-beta.163'], '版號不符時只出版號那一項')
})

test('檢查的帳讀真的合回點紀錄(161 的兩筆,C1 之前的形狀):讀得到、擋下帳與治理佔比照實印量不到', () => {
  const ledger = JSON.parse(readFileSync(new URL('../../../governance/merge-points/ledger.json', import.meta.url), 'utf8'))
  const account = checkLedger({ ledger, version: '0.1.0-beta.161', backlogItems: [], stopChecks: null })
  assert.equal(account.ok, true)
  assert.equal(account.stops, null, '161 的紀錄沒有擋下帳 → 量不到(不是 0 次)')
  assert.match(account.share.reason, /沒有 BL 編號欄/)
  assert.ok(account.reviews.reviewed > 0, '規格核對讀得到(證明儀器拿得到資料)')
})

// ── 只印不擋的三個讀數:BL-337 入口出錯 / BL-350 下游回報趨勢 / BL-341 G-13 user 追問才查出 ──
// 兩面:讀得到的照實數、讀不到的印「量不到」;三個都不得進 findings(不進合併前停點,rule-placement.md「檢查的帳」沒列成發現)。
import {
  ADAPTER_FAILURE_DIR, consumerReportTrend, INSTALL_BROKEN_MARKER, formatAdapterFailureLines, formatConsumerReportLines, formatUserFollowupLines, itemReceivedAt, itemReceivedOn,
  parseReleaseTagDates, readAdapterFailureLog, summarizeAdapterFailures, USER_FOLLOWUP_MARKER, userFollowupCount, versionOfDate,
} from '../../lib/defense-health.mjs'

test('BL-337:入口出錯 / 降級的帳 —— 全部紀錄分兩種、原因排序、最早 / 最近;沒有目錄 = absent(不是 0 次);讀不到 git 目錄 = 量不到', () => {
  const summary = summarizeAdapterFailures([
    { at: '2026-12-10T01:00:00Z', kind: 'entry-error', cause: 'event/group payload mismatch' },
    { at: '2026-12-10T02:00:00Z', kind: 'entry-error', cause: 'event/group payload mismatch' },
    { at: '2026-12-09T02:00:00Z', kind: 'hook-degraded', cause: 'check_x.sh' },
    { at: '2026-11-01T00:00:00Z', kind: 'entry-error', cause: 'old' },
    { at: 'not a date', kind: 'entry-error' },
  ])
  assert.equal(summary.total, 4, '時間讀不懂的那行不算')
  assert.equal(summary.entryErrors, 3, '沒有自訂的天數窗:一個月前那筆照算')
  assert.equal(summary.degraded, 1)
  assert.deepEqual(summary.causes[0], ['event/group payload mismatch', 2])
  assert.deepEqual([summary.firstAt, summary.lastAt], ['2026-11-01T00:00:00Z', '2026-12-10T02:00:00Z'])
  const root = mkdtempSync(join(tmpdir(), 'adapter-failures-'))
  try {
    assert.equal(readAdapterFailureLog(root).state, 'absent')
    assert.match(formatAdapterFailureLines(readAdapterFailureLog(root))[0], /沒紀錄 ≠ 沒出錯/)
    const dir = join(root, 'governance-runtime', ADAPTER_FAILURE_DIR)
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, '2026-12-10.jsonl'), `${JSON.stringify({ at: '2026-12-10T01:00:00Z', kind: 'entry-error', cause: 'prompt must be a string' })}\n{broken\n`)
    const log = readAdapterFailureLog(root)
    assert.equal(log.total, 1)
    assert.equal(log.bad, 1, '讀不懂的行照實數出來')
    assert.match(formatAdapterFailureLines(log)[0], /共 1 次\(入口出錯 1、單支降級 0\);最多:prompt must be a string 1 次;最早 2026-12-10T01:00:00Z、最近 2026-12-10T01:00:00Z/)
  } finally { rmSync(root, { recursive: true, force: true }) }
  assert.match(formatAdapterFailureLines(readAdapterFailureLog(null))[0], /量不到/)
  assert.deepEqual(formatAdapterFailureLines(undefined), [], '沒注入讀法 = 不印(測試與舊呼叫端)')
})

const tagOut = 'v0.1.0-beta.9\t2026-11-20\nv0.1.0-beta.10\t2026-12-02\nv0.1.0-beta.11\t2026-12-07\nnot-a-tag\t2026-12-01\n'
test('BL-350 / G-13 分版:tag 依版號排(beta.10 在 beta.9 後面);收到那天對到第一個發布日 ≥ 那天的版,比最新 tag 晚 = 這一版', () => {
  const tags = parseReleaseTagDates(tagOut)
  assert.deepEqual(tags.map((tag) => tag.version), ['0.1.0-beta.9', '0.1.0-beta.10', '0.1.0-beta.11'])
  assert.equal(versionOfDate('2026-12-01', tags, '0.1.0-beta.12'), '0.1.0-beta.10')
  assert.equal(versionOfDate('2026-12-07', tags, '0.1.0-beta.12'), '0.1.0-beta.11', '發布當天收到的算那一版')
  assert.equal(versionOfDate('2026-12-09', tags, '0.1.0-beta.12'), '0.1.0-beta.12')
  assert.equal(versionOfDate(null, tags, '0.1.0-beta.12'), null)
  assert.equal(itemReceivedOn({ source: [{ date: '2026-12-08' }, { date: '2026-12-03' }], evidence: ['2026-11-01'] }), '2026-12-03', 'source 取最早')
  assert.equal(itemReceivedOn({ evidence: ['workspace 2026-12-05 回報', '2026-11-01 舊事'] }), '2026-12-05', '沒有 source 取 evidence 第一個日期')
})

test('分版:同一天發布前、後各收一件 → 分到兩版;ref 沒有時刻的照舊算發布那一版', () => {
  const tags = parseReleaseTagDates('v0.1.0-beta.11\t2026-12-07\t2026-12-07T14:43:51+09:00\nv0.1.0-beta.12\t2026-12-08\t2026-12-08T13:02:26+08:00\n')
  const got = (id, ...refs) => ({ id, kind: 'consumer-report', status: 'open', title: id, source: refs.map((ref) => ({ date: '2026-12-07', ref })), evidence: [USER_FOLLOWUP_MARKER] })
  const before = got('BL-01', 'session x 2026-12-07T03:45:50.434Z')
  const after = got('BL-02', 'session x 約 2026-12-07T07:10Z(對話)')
  const dayOnly = got('BL-03', 'session x user 訊息')
  const other = got('BL-04', 'session x(答的是 2026-12-06T01:00:00Z 那一題)')
  const both = got('BL-05', '2026-12-07T09:00:00Z', '2026-12-07T05:43:00Z')
  assert.equal(itemReceivedAt(other), '2026-12-07', 'ref 提到別天的時刻不算')
  assert.equal(itemReceivedAt(both), '2026-12-07T05:43:00Z', '好幾則取最早')
  const items = [before, after, dayOnly, other, both]
  const want = [['0.1.0-beta.11', ['BL-01', 'BL-03', 'BL-04', 'BL-05']], ['0.1.0-beta.12', ['BL-02']], ['0.1.0-beta.13', []]]
  assert.deepEqual(userFollowupCount({ items, tags, version: '0.1.0-beta.13' }).rows.map((row) => [row.version, row.ids]), want)
  assert.deepEqual(consumerReportTrend({ items, tags, version: '0.1.0-beta.13' }).rows.map((row) => row.received), [4, 1, 0], '下游回報的新收同一個判法')
  assert.equal(versionOfDate('2026-12-07T07:10Z', parseReleaseTagDates(tagOut), 'x'), '0.1.0-beta.11', 'tag 讀不到時刻 → 退回比日期')
})

test('收到那天:資料夾名裡的日期不算(162 規格核對必修 1),檔名裡的照算;只有資料夾名裡有日期 = 分不了版,照實印', () => {
  const tags = parseReleaseTagDates(tagOut)
  // 真實形狀(BL-253 / BL-258):evidence 第一個日期在備份資料夾名 work-2026-11-25-backup/ 裡 —— 修前讀成 2026-11-25(落在 beta.10),
  // 修後取下游原文存檔檔名的 2026-12-05(beta.11)
  const folderFirst = { id: 'BL-76', kind: 'consumer-report', status: 'open', title: 'Calendar 週檢視', evidence: ['下游原文:notes/work-2026-11-25-backup/consumer-feedback/2026-12-05-workspace-160-upgrade.md 第 1 條', '協調者 2026-12-06 判定'] }
  assert.equal(itemReceivedOn(folderFirst), '2026-12-05', '資料夾名 work-2026-11-25-backup 不是收到那天;存檔檔名的日期是')
  assert.equal(itemReceivedOn({ evidence: ['見 notes/work-2026-11-25-backup 底下;workspace 2026-12-03 回報'] }), '2026-12-03', '路徑最後一段沒有副檔名 = 當資料夾')
  assert.equal(itemReceivedOn({ evidence: ['todo-consolidated-2026-11-28.md:175 本條'] }), '2026-11-28', '不在資料夾裡的檔名照算')
  assert.equal(itemReceivedOn({ evidence: ['上游 2026-12-01T01:30 發布'] }), '2026-12-01', '時間戳照算')
  assert.equal(itemReceivedOn({ evidence: ['區間 2026-11-26~12-06'] }), '2026-11-26', '區間照算')
  // 真實形狀(BL-329):唯一的完整日期在資料夾名裡,敘述裡只有「12-07」沒有年 —— 修前讀成 2026-11-25,修後分不了版(不猜)
  const folderOnly = { id: 'BL-77', kind: 'consumer-report', status: 'open', title: 'Tabs 溢出', evidence: ['work-2026-11-25-backup/notes/NEXT-SESSION-161.md 第 13 行(user 12-07 問)', USER_FOLLOWUP_MARKER] }
  assert.equal(itemReceivedOn(folderOnly), null, '只有資料夾名裡的日期 = 分不了版')
  const trend = consumerReportTrend({ items: [folderFirst, folderOnly], tags, version: '0.1.0-beta.12' })
  assert.deepEqual(trend.rows.map((row) => [row.version, row.received]), [['0.1.0-beta.10', 0], ['0.1.0-beta.11', 1], ['0.1.0-beta.12', 0]], '修前兩筆都落在 beta.10')
  assert.deepEqual(trend.undated, ['BL-77'])
  assert.match(formatConsumerReportLines(trend).join('\n'), /收到那天分不了版.*BL-77/, '分不了版的照實印,不默默掉出各版新收')
  assert.deepEqual(userFollowupCount({ items: [folderOnly], tags, version: '0.1.0-beta.12' }).undated, ['BL-77'], 'G-13 同一個判法:修前被算進 2026-11-25 那版、也不在分不了版')
})

test('BL-350:下游回報每版新收 / 做完 / 仍未結 + 同一個元件或根因第二次回來;讀不到 = 量不到', () => {
  const tags = parseReleaseTagDates(tagOut)
  const reports = [
    { id: 'BL-71', kind: 'consumer-report', status: 'done', doneRef: '0.1.0-beta.10', rootCause: 'calendar-popover', title: 'Calendar 月檢視 +N 不顯示', evidence: ['workspace 2026-12-01 回報'] },
    { id: 'BL-72', kind: 'consumer-report', status: 'open', rootCause: 'calendar-popover', title: 'Calendar 浮層不關', evidence: ['workspace 2026-12-05 回報'] },
    { id: 'BL-73', kind: 'consumer-report', status: 'done', doneRef: 'abc1234', rootCause: 'table-x', title: 'DataTable 列高', evidence: ['workspace 2026-12-09 回報'] },
    { id: 'BL-74', kind: 'consumer-report', status: 'dropped', rootCause: 'other', title: 'DataTable 欄寬', evidence: ['workspace 2026-12-09 回報'] },
    { id: 'BL-75', kind: 'engineering', status: 'open', title: 'Calendar 不是下游回報', evidence: ['2026-12-09'] },
  ]
  const trend = consumerReportTrend({ items: reports, tags, version: '0.1.0-beta.12', components: ['Calendar', 'DataTable', 'Table'] })
  assert.equal(trend.ok, true)
  assert.equal(trend.total, 4, 'engineering 不算')
  assert.deepEqual(trend.rows.map((row) => [row.version, row.received, row.done, row.stillOpen]), [
    ['0.1.0-beta.10', 1, 1, []],
    ['0.1.0-beta.11', 1, 0, ['BL-72']],
    ['0.1.0-beta.12', 2, 0, []],
  ])
  assert.deepEqual(trend.doneWithoutVersion, ['BL-73'], 'doneRef 是 commit 的照實列「分不了版」')
  const subjects = trend.recurring.map((group) => group.subject)
  assert.ok(subjects.includes('元件 Calendar') && subjects.includes('根因 calendar-popover') && subjects.includes('元件 DataTable'))
  assert.ok(!subjects.includes('元件 Table'), '整字比對:DataTable 不算 Table')
  const lines = formatConsumerReportLines(trend)
  assert.match(lines[0], /0\.1\.0-beta\.11 新收 1 \/ 做完 0 \/ 仍未結 1/)
  assert.match(lines[1], /元件 Calendar 2 次\(BL-71、BL-72\)/)
  // BL-518:裝不起來 / 升不上去單獨計數 —— 不分 kind、只認整條標記;一筆都沒標 = 量不到,不印 0
  assert.match(lines.at(-1), /下游裝不起來 \/ 升不上去:量不到/)
  const broken = consumerReportTrend({ items: [...reports, { id: 'BL-78', kind: 'user-directed', status: 'open', title: '升不上去', evidence: ['2026-12-09', INSTALL_BROKEN_MARKER] }, { id: 'BL-79', kind: 'engineering', status: 'done', title: '敘述提到', evidence: [`2026-12-09 提到 ${INSTALL_BROKEN_MARKER}`] }], tags, version: '0.1.0-beta.12' })
  assert.deepEqual([broken.installBroken.total, broken.installBroken.open, broken.installBroken.rows.at(-1).ids], [1, ['BL-78'], ['BL-78']])
  assert.match(formatConsumerReportLines(broken).at(-1), /共 1 筆、未結 1:BL-78;不分誰先發現\).*0\.1\.0-beta\.12 1 件\(BL-78\)/)
  assert.match(formatConsumerReportLines(consumerReportTrend({ items: null, tags, version: 'x' }))[0], /量不到\(待辦正本讀不到\)/)
  assert.match(formatConsumerReportLines(consumerReportTrend({ items: reports, tags: [], version: 'x' }))[0], /量不到\(讀不到發布 tag/)
  assert.match(formatConsumerReportLines(consumerReportTrend({ items: [], tags, version: 'x' }))[0], /0 筆 consumer-report/, '0 筆 ≠ 沒有回報(查詢拿不到資料)')
})

test('BL-341 G-13:user 追問才查出 —— 只數整條等於標記的 evidence(寫在敘述裡不算),分版', () => {
  const tags = parseReleaseTagDates(tagOut)
  const list = [
    { id: 'BL-81', evidence: ['user 2026-12-09 追問', USER_FOLLOWUP_MARKER] },
    { id: 'BL-82', evidence: ['2026-12-01 ...', USER_FOLLOWUP_MARKER] },
    { id: 'BL-83', evidence: [`2026-12-09 敘述裡提到 ${USER_FOLLOWUP_MARKER}`] },
    { id: 'BL-84', evidence: [USER_FOLLOWUP_MARKER] },
  ]
  const count = userFollowupCount({ items: list, tags, version: '0.1.0-beta.12' })
  assert.equal(count.total, 3)
  assert.deepEqual(count.rows.map((row) => [row.version, row.ids]), [['0.1.0-beta.10', ['BL-82']], ['0.1.0-beta.11', []], ['0.1.0-beta.12', ['BL-81']]])
  assert.deepEqual(count.undated, ['BL-84'])
  assert.match(formatUserFollowupLines(count)[0], /0\.1\.0-beta\.12 1 項\(BL-81\)/)
  assert.match(formatUserFollowupLines(userFollowupCount({ items: list, tags: null, version: 'x' }))[0], /量不到/)
})

test('三個讀數接進 readDefenseHealth / 印出,但不進 findings(只印不擋)', () => {
  const reports = [
    { id: 'BL-91', kind: 'consumer-report', status: 'open', title: 'Calendar 浮層', rootCause: 'r', evidence: ['2026-12-09'] },
    { id: 'BL-92', kind: 'consumer-report', status: 'done', doneRef: '0.1.0-beta.11', title: 'Calendar 月檢視', rootCause: 'r', evidence: ['2026-12-03', USER_FOLLOWUP_MARKER] },
  ]
  const git = (args) => (args[0] === 'for-each-ref' ? { ok: true, stdout: tagOut } : { ok: true, stdout: '' })
  const batch = (paths) => paths.map(() => ({ ok: false, code: 0, text: '' }))
  const health = readDefenseHealth({ ...base, workflowRunFiles: [], githubBatch: batch, git, readBacklog: () => reports, version: '0.1.0-beta.12', componentNames: () => ['Calendar'], readAdapterFailures: () => ({ state: 'unreadable', reason: '測試' }) })
  assert.equal(health.consumerReports.ok, true)
  assert.equal(health.userFollowups.total, 1)
  assert.equal(health.adapterFailures.state, 'unreadable')
  const text = formatDefenseHealthLines(health).join('\n')
  assert.match(text, /下游回報趨勢/)
  assert.match(text, /user 追問才查出/)
  assert.match(text, /hook 入口出錯 \/ 降級.*量不到/)
  assert.ok(!(health.findings || []).some((item) => /consumer|followup|adapter/.test(item.key)), '只印不擋:不得產生發現鍵')
  const noTags = readDefenseHealth({ ...base, workflowRunFiles: [], githubBatch: batch, git: (args) => (args[0] === 'for-each-ref' ? { ok: false, stdout: '' } : { ok: true, stdout: '' }), readBacklog: () => reports, version: '0.1.0-beta.12', componentNames: () => [] })
  assert.equal(noTags.consumerReports.ok, false, 'tag 讀不到 → 量不到,不當成 0')
  assert.equal(noTags.adapterFailures, undefined, '沒注入讀法 → 不印')
})

test('BL-421 (7):0.1.0-beta.161 BL-327 那種 —— 一項只記的待辦點名四個到期技能 → 照停並逐一指名;價值閘改 ③ → 放行', () => {
  const skills = ['scan-similar-bugs', 'canonical-reviewer', 'governance-health']
  const health = fullHealth({ aiSkills: [...skills.map((skill) => ({ skill: `/${skill}`, state: 'due', reason: '到期' })), { skill: '/design-system-audit', state: 'unmeasured', reason: '本機沒有證據' }] })
  const keys = [...skills.map((skill) => `defense-health/skill-due/${skill}`), 'defense-health/unmeasured/design-system-audit']
  const parked = { id: 'BL-327', status: 'open', kind: 'engineering', valueGate: 'recordOnly', evidence: keys }
  const out = stopOf(health, [...items, parked])
  assert.equal(out.stop, true, '只記項點名 → 照停')
  assert.deepEqual(out.findings.map((item) => item.key).sort(), [...keys].sort(), '四個鍵逐一指名')
  assert.equal(stopOf(health, [...items, { ...parked, valueGate: '③' }]).stop, false, '對照組:價值閘 ③ → 放行')
  assert.deepEqual(openItemsNaming([parked], keys[0]), [], 'openItemsNaming 本身就不認只記項')
  assert.deepEqual(openItemsNaming([{ id: 'BL-313', status: 'in-progress', kind: 'user-directed', evidence: [keys[0]] }], keys[0]), ['BL-313'], 'user 類沒有價值閘,照算')
})

test('BL-440 檢查的總量:數法同 sus-checks 的 measure(兩邊都讀 git 物件)、跟上一個發布點(版號最大的 tag)比;變多 → 發現帶讀數;一樣多 → 沒有;讀不到 → 量不到', () => {
  assert.equal(CHECK_TOTAL_GROWTH_MIN, 1, '多 1 個就列(knowledge-prune SKILL「When to run」那一句)')
  assert.equal(countScriptsMjs('scripts/a.mjs\0scripts/lib/乙 丙.mjs\0scripts/c.sh\0scripts/d.json\0'), 2, '含子資料夾、只數 .mjs')
  assert.equal(countScriptsMjs(''), null, '0 支 = 證明不了讀得到,不是 0')
  assert.equal(countCiJobs({ jobs: { a: {}, b: {} } }), 2)
  assert.equal(countCiJobs({ name: 'x' }), null, '沒有 jobs = 量不到')
  const tree = (n) => Array.from({ length: n }, (_, i) => `scripts/s${i}.mjs`).join('\0')
  const yaml = (n) => `jobs:\n${Array.from({ length: n }, (_, i) => `  j${i}:\n    runs-on: x\n`).join('')}`
  const rulesOf = (rev, counts) => counts[rev] && Array.from({ length: counts[rev].rules ?? 4 }, (_, i) => `## 段 ${i}\n\n第 ${i} 條。`).join('\n\n').split('\n')
  const gitAt = (counts) => (args) => {
    if (args[0] === 'ls-tree' && args[6] === 'AGENTS.md') return counts[args[4]] ? { ok: true, stdout: 'AGENTS.md\0' } : { ok: false, stdout: '' }
    if (args[0] === 'grep') { const rev = args[7]; return counts[rev] ? { ok: true, stdout: rulesOf(rev, counts).map((line, i) => `${rev}:AGENTS.md\0${i + 1}\0${line}`).join('\n') + '\n' } : { ok: false, stdout: '' } }
    if (args[0] === 'ls-tree') return counts[args[4]] ? { ok: true, stdout: tree(counts[args[4]].mjs) } : { ok: false, stdout: '' }
    if (args[0] === 'show') { const rev = args[1].split(':')[0]; return counts[rev] ? { ok: true, stdout: yaml(counts[rev].jobs) } : { ok: false, stdout: '' } }
    return { ok: false, stdout: '' }
  }
  const tags = [{ version: '0.1.0-beta.160', date: '2026-12-06' }, { version: '0.1.0-beta.161', date: '2026-12-07' }]
  // 紅面:HEAD 比 v0.1.0-beta.161 多 2 支 .mjs → 指名那一樣、鍵帶現在的數;job 數一樣 → 不列
  const grew = readCheckTotal({ git: gitAt({ HEAD: { mjs: 12, jobs: 3 }, 'v0.1.0-beta.161': { mjs: 10, jobs: 3 }, 'v0.1.0-beta.160': { mjs: 1, jobs: 1 } }), tags })
  assert.equal(grew.baseRef, 'v0.1.0-beta.161', '上一個發布點 = 版號最大的 tag')
  assert.deepEqual(defenseFindings({ checkTotal: grew }, items).filter((f) => f.key.includes('check-total')).map((f) => f.key), ['defense-health/check-total/scripts-mjs/12'])
  assert.match(formatCheckTotalLines(grew).join('\n'), /🔴 檢查的總量\(比上一個發布點 v0\.1\.0-beta\.161.*10 → 12\(\+2\).*3 → 3\(\+0\)/)
  // 規則段數(BL-311 第 3 件的 G-25):多一段 → 指名、帶現在的數、叫去看能不能併;少一段 → 不列;樹上有規則檔、全文讀不到 → 量不到
  const ruleKeys = (now, was) => defenseFindings({ checkTotal: readCheckTotal({ git: gitAt({ HEAD: { mjs: 10, jobs: 3, rules: now }, 'v0.1.0-beta.161': { mjs: 10, jobs: 3, rules: was } }), tags }) }, items).filter((f) => f.key.includes('check-total'))
  assert.deepEqual(ruleKeys(5, 4).map((f) => f.key), ['defense-health/check-total/rule-sections/5'])
  assert.match(ruleKeys(5, 4)[0].detail, /規則檔的段數.*4 → 現在 5\(多 1\).*併進既有的/)
  assert.deepEqual(ruleKeys(3, 4), [])
  const only = gitAt({ HEAD: { mjs: 1, jobs: 1, rules: 6 } })
  assert.equal(countRuleSections(only, 'HEAD'), 6)
  assert.equal(countRuleSections((args) => (args[0] === 'grep' ? { ok: false, stdout: '' } : only(args)), 'HEAD'), null)
  // 綠面(對照組):一樣多、變少 → 沒有發現
  const same = readCheckTotal({ git: gitAt({ HEAD: { mjs: 10, jobs: 2 }, 'v0.1.0-beta.161': { mjs: 10, jobs: 3 } }), tags })
  assert.deepEqual(defenseFindings({ checkTotal: same }, items).filter((f) => f.key.includes('check-total')), [], '沒變多 → 不列')
  assert.match(formatCheckTotalLines(same)[0], /^   ⓘ 檢查的總量/)
  // 量不到:沒有 tag、tag 那一份讀不到 → 量不到(要點名),不當成沒變多
  assert.deepEqual(defenseFindings({ checkTotal: readCheckTotal({ git: gitAt({ HEAD: { mjs: 10, jobs: 3 } }), tags: [] }) }, items).map((f) => f.key).filter((key) => key.includes('check-total')), ['defense-health/unmeasured/check-total'])
  assert.deepEqual(defenseFindings({ checkTotal: readCheckTotal({ git: gitAt({ HEAD: { mjs: 10, jobs: 3 } }), tags }) }, items).map((f) => f.key).filter((key) => key.includes('check-total')).sort(), ['defense-health/unmeasured/check-total/ci-jobs', 'defense-health/unmeasured/check-total/rule-sections', 'defense-health/unmeasured/check-total/scripts-mjs'])
  assert.equal(checkTotalGrowth({ baseRef: null }).ok, false)
  assert.deepEqual(formatCheckTotalLines(undefined), [], '沒讀 = 不印')
  // 接線:readDefenseHealth 讀 for-each-ref 的 tag、把總量接進 findings 與防線健康那一行
  const git = (args) => (args[0] === 'for-each-ref' ? { ok: true, stdout: 'v0.1.0-beta.161\t2026-12-07\n' } : gitAt({ HEAD: { mjs: 11, jobs: 3 }, 'v0.1.0-beta.161': { mjs: 10, jobs: 3 } })(args))
  const health = readDefenseHealth({ ...base, workflowRunFiles: [], githubBatch: (paths) => paths.map(() => ({ ok: false, code: 0, text: '' })), git })
  assert.ok(health.findings.some((f) => f.key === 'defense-health/check-total/scripts-mjs/11'), 'findings 有總量那一項')
  assert.match(formatDefenseHealthLines(health).join('\n'), /檢查的總量\(比上一個發布點 v0\.1\.0-beta\.161/)
})

// ── BL-500:context 成本趨勢、主資料夾落後 origin/main(只印不擋)────────────────────────────────────
const cost = (over = {}) => ({ calls: 10, toolCalls: 20, contextTokens: 1_000_000, over300kTokens: 100_000, subagentContextTokens: 800_000, fixedLoad: { at: '2026-12-14T00:00:00Z', instructionsChars: 62_000, instructionsCjk: 7_000, estTokens: 40_000 }, hookContext: { count: 5, chars: 5_000 }, hookLatency: { calls: 4, p50Ms: 300, p90Ms: 2_000, byEvent: {} }, ...over })
const mergeWith = (id, version, contextCost) => ({ id, version, ...(contextCost === undefined ? {} : { contextCost }) })

test('BL-500 context 成本趨勢:這一版最後一筆對上一版最後一筆;沒有 contextCost 的筆略過(量不到,不當成 0)', () => {
  const ledger = { merges: [
    mergeWith('m1', '0.1.0-beta.162', cost({ contextTokens: 1_000_000, over300kTokens: 50_000 })),
    mergeWith('m2', '0.1.0-beta.162', cost({ fixedLoad: { at: '2026-12-10T00:00:00Z', instructionsChars: 60_000, instructionsCjk: 7_000, estTokens: 50_000 } })),
    mergeWith('m3', '0.1.0-beta.163', cost()),
    mergeWith('m4', '0.1.0-beta.163'),
  ] }
  const trend = contextCostTrend(ledger, '0.1.0-beta.163')
  assert.equal(trend.ok, true)
  assert.equal(trend.current.id, 'm3', 'm4 沒有 contextCost → 略過,不當成 0')
  assert.equal(trend.previous.id, 'm2', '上一版取最後一筆')
  assert.equal(trend.current.over300kPercent, 10)
  assert.equal(trend.current.subagentPercent, 80)
  const text = formatContextCostLines(trend).join('\n')
  assert.match(text, /固定載入約 40,000 token\(上一版 50,000,-20%\)/, '比上一版的變化照實印')
  assert.match(text, /樣本 4 次 \/ 工具呼叫 20 次/, 'hook 延遲印樣本數(沒有輸出的 hook 不留紀錄)')
  // 對照組:這一版沒有任何一筆記 contextCost → 量不到(不是 0、不是沿用上一版)
  const none = contextCostTrend({ merges: [mergeWith('m1', '0.1.0-beta.162', cost()), mergeWith('m3', '0.1.0-beta.163')] }, '0.1.0-beta.163')
  assert.equal(none.current, null)
  assert.match(formatContextCostLines(none).join('\n'), /量不到 —— 0\.1\.0-beta\.163 還沒有記了 contextCost/)
  assert.equal(contextCostTrend(null, '0.1.0-beta.163').ok, false, 'ledger 讀不到 → 量不到')
  assert.match(formatContextCostLines(contextCostTrend({ merges: [mergeWith('m3', '0.1.0-beta.163', cost())] }, '0.1.0-beta.163')).join('\n'), /上一版沒有記 contextCost,比不了/)
  assert.deepEqual(formatContextCostLines(undefined), [], '沒讀 = 不印')
})

test('BL-500 主資料夾落後:HEAD 已含 origin/main → 0 天;缺 commit → 最舊那一個到現在幾天;讀不到 → 量不到', () => {
  const now = new Date('2026-12-14T00:00:00Z')
  assert.deepEqual(mainFolderLag({ folder: '/m', head: 'a'.repeat(40), missing: [], originMain: 'a'.repeat(40), now }).days, 0)
  const lag = mainFolderLag({ folder: '/m', head: 'a'.repeat(40), missing: [{ sha: 'b', at: '2026-12-07T00:00:00Z' }, { sha: 'c', at: '2026-12-13T00:00:00Z' }], originMain: 'c'.repeat(40), now })
  assert.equal(lag.behind, 2)
  assert.equal(lag.days, 7, '最舊那一個(12-07)到現在 7 天,不是最新那一個')
  assert.match(formatMainFolderLagLines(lag).join('\n'), /落後 origin\/main:2 個 commit,最舊一個 7 天前/)
  assert.equal(mainFolderLag({ folder: '/m', now }).state, 'unreadable', 'HEAD 讀不到 → 量不到')
  assert.equal(mainFolderLag({ folder: '/m', head: 'a'.repeat(40), missing: null, now }).state, 'unreadable', 'log 讀不到 → 量不到,不當成 0 天')
  assert.match(formatMainFolderLagLines(mainFolderLag({ folder: '/m', head: 'a'.repeat(40), missing: null, now })).join('\n'), /量不到/)
})

test('BL-500 readMainFolderLag:主資料夾 = GOVERNANCE_RELEASE_CONSENT_DIR 往上兩層的 git 目錄;HEAD 物件不在這份 → 改用主資料夾自己的 origin/main', () => {
  const now = new Date('2026-12-14T00:00:00Z')
  const calls = []
  const head = 'a'.repeat(40)
  const fake = ({ hereHasHead }) => (args) => {
    calls.push(args)
    const inMain = args[0] === '--git-dir'
    const rest = inMain ? args.slice(2) : args
    if (rest[0] === 'rev-parse' && rest[1] === 'HEAD') return inMain ? { ok: true, stdout: `${head}\n` } : { ok: true, stdout: `${'f'.repeat(40)}\n` }
    if (rest[0] === 'cat-file') return { ok: hereHasHead, stdout: '' }
    if (rest[0] === 'rev-parse' && rest[1] === 'origin/main') return { ok: true, stdout: `${inMain ? 'd' : 'c'}${'0'.repeat(39)}\n` }
    if (rest[0] === 'log') return { ok: true, stdout: `${'c'.repeat(40)}\t2026-12-12T00:00:00Z\n` }
    return { ok: false, stdout: '' }
  }
  const env = { GOVERNANCE_RELEASE_CONSENT_DIR: '/main/.git/governance-runtime/release-consent' }
  const here = readMainFolderLag({ env, git: fake({ hereHasHead: true }), now })
  assert.equal(here.folder, '/main')
  assert.equal(here.head, head, 'HEAD 讀主資料夾那一份,不是這一份')
  assert.equal(here.via, 'this-checkout')
  assert.equal(here.days, 2)
  assert.ok(calls.some((args) => args[0] === '--git-dir' && args[1] === '/main/.git'), '經 --git-dir 讀主資料夾')
  const there = readMainFolderLag({ env, git: fake({ hereHasHead: false }), now })
  assert.equal(there.via, 'main-folder-origin', '這一份沒有那個 HEAD 物件 → 改用主資料夾自己的 origin/main,並記下來')
  assert.match(formatMainFolderLagLines(there).join('\n'), /主資料夾自己的 origin\/main,可能沒 fetch/)
  const self = readMainFolderLag({ env: {}, git: fake({ hereHasHead: true }), now })
  assert.equal(self.head, 'f'.repeat(40), '沒設 GOVERNANCE_RELEASE_CONSENT_DIR → 這一份就是主資料夾')
})

test('BL-500 兩個讀數接進 readDefenseHealth / 印出,但不進 findings(只印不擋)', () => {
  const batch = (paths) => paths.map(() => ({ ok: false, code: 0, text: '' }))
  const ledger = { schemaVersion: 1, merges: [mergeWith('m3', '0.1.0-beta.163', cost())] }
  const health = readDefenseHealth({ ...base, workflowRunFiles: [], githubBatch: batch, readMergeLedger: () => ledger, version: '0.1.0-beta.163', readMainFolder: () => mainFolderLag({ folder: '/m', head: 'a'.repeat(40), missing: [], originMain: 'a'.repeat(40) }) })
  assert.equal(health.contextCost.current.id, 'm3')
  assert.equal(health.mainFolderLag.behind, 0)
  const text = formatDefenseHealthLines(health).join('\n')
  assert.match(text, /context 成本\(合回點 m3/)
  assert.match(text, /主資料夾落後 origin\/main:0 天/)
  assert.ok(!(health.findings || []).some((item) => /context|main-folder|mainFolder/.test(item.key)), '只印不擋:不得產生發現鍵')
  const broken = readDefenseHealth({ ...base, workflowRunFiles: [], githubBatch: batch, readMergeLedger: () => ledger, version: '0.1.0-beta.163', readMainFolder: () => { throw new Error('git 壞了') } })
  assert.equal(broken.mainFolderLag.state, 'unreadable', '讀法丟錯 → 量不到,不讓整段失敗')
})

test('表格反應快慢的整張表:這一版改過表格 → 沒有表、起點不是上一版、量完又改、建置不乾淨都列出並印出指令;量對了才算量過;只印不擋', () => {
  const sha = (c) => c.repeat(40)
  const TABLE = 'packages/design-system/src/components/DataTable/data-table.tsx', STORY = 'packages/design-system/src/components/DataTable/data-table.stories.tsx', OTHER = 'packages/design-system/src/components/Chart/chart.tsx'
  // 每個 commit 上那幾支檔的內容;兩個 commit 的差 = 內容不同的檔
  const at = { 'v0.1.0-beta.169': { [TABLE]: 1, [STORY]: 1, [OTHER]: 1 }, [sha('a')]: { [TABLE]: 1, [STORY]: 9, [OTHER]: 1 }, [sha('b')]: { [TABLE]: 2, [STORY]: 1, [OTHER]: 5 }, [sha('c')]: { [TABLE]: 1.5, [STORY]: 1, [OTHER]: 1 }, HEAD: { [TABLE]: 2, [STORY]: 1, [OTHER]: 2 } }
  const git = ([, , , from, to]) => (at[from] && at[to] ? { ok: true, stdout: Object.keys(at.HEAD).filter((path) => at[from][path] !== at[to][path]).map((path) => `${path}\0`).join('') } : { ok: false, stdout: '' })
  const tags = [{ version: '0.1.0-beta.168' }, { version: '0.1.0-beta.169' }], version = '0.1.0-beta.170'
  const cell = (op, state) => ({ op, state: 'idle', metric: 'enter', versus: { base: { state } } })
  const record = (over = {}) => ({ version: TIMING_VERSION, whole: true, at: '2027-01-01T08:00:00Z', base: { commit: sha('a'), version: '0.1.0-beta.169', dirty: [] }, head: { commit: sha('b'), version, dirty: [] }, cells: [cell('hovercell', 'ok'), cell('hoverrow', 'unclear')], ...over })
  const judge = (records, over = {}) => timingTableHealth({ git, version, tags, records, ...over })
  const due = (records, over) => { const table = judge(records, over), text = formatTimingTableLines(table).join('\n'); assert.equal(table.state, 'due', text); assert.match(text, /node scripts\/tools\/state-compare\.mjs --timing --base=<v0\.1\.0-beta\.169 建的 storybook-static>/, '列出來的時候要印出要跑的那一行'); return text }
  assert.match(due([]), /該量 —— v0\.1\.0-beta\.169 之後改了 .*DataTable\/data-table\.tsx;還沒有一張完整的表/)
  assert.match(due([record({ whole: false })]), /還沒有一張完整的表/, '只跑一部分的不算')
  assert.match(due([record({ base: { commit: sha('c'), version: '0.1.0-beta.168', dirty: [] } })]), /起點不是上一個發布版/)
  assert.match(due([record({ head: { commit: sha('c'), version, dirty: [] } })]), /量完之後又改了 .*data-table\.tsx/)
  assert.match(due([record({ head: { commit: sha('b'), version, dirty: ['x.tsx'] } })]), /沒提交的改動/)
  assert.match(due([record({ head: { commit: sha('d'), version, dirty: [] } })]), /commit 不在這個 repo/, '讀不到那個 commit ≠ 沒有差別')
  for (const old of [TIMING_VERSION - 1, undefined]) assert.match(due([record({ version: old })]), /舊版工具量的\(第 .+ 版,現在是第 \d+ 版\)/, '量的工具不是現在這一版 → 舊紀錄不算量過')
  const good = formatTimingTableLines(judge([record({ at: '2027-01-02T00:00:00Z', base: { commit: sha('c'), dirty: [] } }), record()])).join('\n')
  assert.match(good, /這一版量過\(2027-01-01,0\.1\.0-beta\.169\(aaaaaaaaa\) → 0\.1\.0-beta\.170\(bbbbbbbbb\)\);沒變慢 1 \/ 2 格;看不出來 1 格:滑過列/, '別張量錯的比較新也沒關係,有一張量對就算;範例與別的元件改了不算表格改過')
  assert.match(formatTimingTableLines(judge([], { git: (args) => git([...args.slice(0, 3), 'HEAD', args[4]]) })).join('\n'), /沒改到表格與共用浮層,不用量/, '這一版沒改到 → 不列')
  for (const over of [{ tags: [] }, { tags: null }, { records: null }, { git: () => ({ ok: false }) }]) assert.match(formatTimingTableLines(judge([], over)).join('\n'), /量不到/, '讀不到 → 量不到,不當成量過、也不當成該量')
  // 執行紀錄跟工作樹走:在別份工作樹量的也讀得到;壞掉的檔略過
  const files = { '/r/.git/worktrees/x/governance-runtime/evidence/timing-table/1.json': '{"at":"1"}', '/r/.git/governance-runtime/evidence/timing-table/2.json': '{"at":"2"}', '/r/.git/worktrees/y/governance-runtime/evidence/timing-table/3.json': '{"at":"3"}', '/r/.git/worktrees/y/governance-runtime/evidence/timing-table/4.json': '{' }
  const under = (dir) => [...new Set(Object.keys(files).filter((file) => file.startsWith(`${dir}/`)).map((file) => file.slice(dir.length + 1).split('/')[0]))]
  assert.deepEqual(readTimingRecords(['/r/.git/worktrees/x'], { fs: { existsSync: (dir) => under(dir).length > 0, readdirSync: under, readFileSync: (file) => files[file] } }).map((r) => r.at).sort(), ['1', '2', '3'])
  // 接進 readDefenseHealth 與印出,但不進發現(只列出、不擋)
  const batch = (paths) => paths.map(() => ({ ok: false, code: 0, text: '' }))
  const withTags = (args) => (args[0] === 'for-each-ref' ? { ok: true, stdout: 'v0.1.0-beta.169\t2026-12-31\t2026-12-31T00:00:00Z\n' } : args[0] === 'diff' ? git(args) : base.git(args))
  const health = readDefenseHealth({ ...base, git: withTags, workflowRunFiles: [], githubBatch: batch, version, readTimingTables: () => [] })
  assert.equal(health.timingTable.state, 'due')
  assert.match(formatDefenseHealthLines(health).join('\n'), /🔔 表格反應快慢:該量/)
  assert.ok(!health.findings.some((item) => /timing|快慢/.test(`${item.key}${item.detail}`)), '只列出:不得產生發現鍵')
  assert.equal(readDefenseHealth({ ...base, git: withTags, workflowRunFiles: [], githubBatch: batch, version, readTimingTables: () => { throw new Error('壞了') } }).timingTable.state, 'unreadable')
})

test('BL-500 hook 入口出錯的紀錄:副本跑(設了 GOVERNANCE_RELEASE_CONSENT_DIR)讀主資料夾那一份;沒設讀這一份', () => {
  const env = { GOVERNANCE_RELEASE_CONSENT_DIR: '/main/.git/governance-runtime/release-consent' }
  assert.equal(adapterFailureGitDir('/copy/.git', env), '/main/.git', '寫入端寫在 hook 跑的那一份(主資料夾)')
  assert.equal(adapterFailureGitDir('/copy/.git', {}), '/copy/.git', '對照組:沒設 → 這一份就是主資料夾')
  assert.equal(adapterFailureGitDir(null, {}), null, 'git 目錄讀不到 → null(讀者記量不到)')
  assert.equal(mainFolderGitDir(env), '/main/.git')
  // 真的讀得到:主資料夾那一份有紀錄、副本沒有 → 改前(直接讀副本)是 absent,改後讀到 1 次
  const root = mkdtempSync(join(tmpdir(), 'bl500-adapter-'))
  try {
    const main = join(root, 'main', '.git')
    const copy = join(root, 'copy', '.git')
    mkdirSync(join(main, 'governance-runtime', 'adapter-failures'), { recursive: true })
    mkdirSync(copy, { recursive: true })
    writeFileSync(join(main, 'governance-runtime', 'adapter-failures', '2026-12-13.jsonl'), `${JSON.stringify({ at: '2026-12-13T01:00:00.000Z', kind: 'entry-error', cause: 'x', reason: 'x' })}\n`)
    const mainEnv = { GOVERNANCE_RELEASE_CONSENT_DIR: join(main, 'governance-runtime', 'release-consent') }
    assert.equal(readAdapterFailureLog(copy).state, 'absent', '改前讀法:副本沒有紀錄')
    assert.equal(readAdapterFailureLog(adapterFailureGitDir(copy, mainEnv)).total, 1, '改後讀法:讀到主資料夾那 1 次')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── BL-531:job 清單讀不到 / 不完整 → 再讀一次;仍不行就指名哪一輪、缺什麼(同一輪下次讀全就自動消掉)──────────────────────
const jobsBody = (runId, n, total = n, status = 'completed') => ({ total_count: total, jobs: Array.from({ length: n }, (_, i) => ({ id: runId * 1000 + i, run_id: runId, name: `J${i}`, status, conclusion: 'success', steps: [] })) })
const ok = (body) => ({ ok: true, code: 200, text: JSON.stringify(body) })

test('BL-531 jobListProblem 判定表:讀全 = null;HTTP 幾 / 不是清單 / run_id 對不上 / 缺幾個 / 幾個還沒跑完 各自指名', () => {
  assert.equal(jobListProblem(ok(jobsBody(7, 3)), 7), null)
  assert.equal(jobListProblem({ ok: false, code: 403, text: '' }, 7), 'HTTP 403')
  assert.equal(jobListProblem(ok({ message: 'x' }), 7), '回應不是 job 清單')
  assert.equal(jobListProblem(ok(jobsBody(8, 2)), 7), 'job 的 run_id 對不上')
  assert.equal(jobListProblem(ok(jobsBody(7, 100, 101)), 7), '讀到 100 / 101(缺 1 個 job)')
  assert.equal(jobListProblem(ok(jobsBody(7, 2, 2, 'in_progress')), 7), '2 個 job 還沒跑完')
  assert.match(describeUnreadJobLists([{ runId: 7, problem: 'HTTP 403' }, { runId: 9, problem: '讀到 100 / 101(缺 1 個 job)' }], '失敗或被取代'), /^2 次失敗或被取代的 job 清單讀不到或不完整:run 7 HTTP 403、run 9 讀到 100 \/ 101\(缺 1 個 job\)/)
})

test('BL-531 readJobPages 兩面:第一次 403、第二次讀全 → 改後讀全;不重讀(改前)= 讀不到;一直 403 → 照實回 403', () => {
  const flaky = () => { let calls = 0; return (paths) => paths.map(() => { calls += 1; return calls === 1 ? { ok: false, code: 403, text: '{"message":"secondary rate limit"}' } : ok(jobsBody(7, 2)) }) }
  assert.equal(jobListProblem(readJobPages(['runs/7/jobs'], flaky(), { retries: 0 })[0], 7), 'HTTP 403', '對照組(改前 = 不重讀):一次失敗就定論')
  assert.equal(jobListProblem(readJobPages(['runs/7/jobs'], flaky())[0], 7), null, '改後:同一輪再讀一次就讀全')
  assert.equal(jobListProblem(readJobPages(['runs/7/jobs'], (paths) => paths.map(() => ({ ok: false, code: 403, text: '' })))[0], 7), 'HTTP 403', '一直讀不到 → 照實回,不當成讀全')
  // 第 2 頁第一次讀不到、再讀一次讀到 → 合成 101 個
  let pageTwo = 0
  const paged = (paths) => paths.map((path) => (/page=2/.test(path) ? ((pageTwo += 1) === 1 ? { ok: false, code: 502, text: '' } : ok({ total_count: 101, jobs: [{ id: 99_999, run_id: 7 }] })) : ok(jobsBody(7, 100, 101))))
  assert.equal(jobListProblem(readJobPages(['runs/7/jobs?per_page=100'], paged)[0], 7), null)
  // 實測 run 49376821584:per_page=100 固定 5xx、per_page=50 讀得到 → 再讀那一次改小頁、翻到第 3 頁讀全
  const bigPageFails = (paths) => paths.map((path) => {
    if (/per_page=100/.test(path)) return { ok: false, code: 500, text: '{"message":"Server Error"}' }
    const page = Number(/[?&]page=(\d+)/.exec(path)?.[1] || 1)
    return ok({ total_count: 101, jobs: Array.from({ length: page < 3 ? 50 : 1 }, (_, i) => ({ id: page * 1000 + i, run_id: 7, status: 'completed' })) })
  })
  assert.equal(jobListProblem(readJobPages(['runs/7/jobs?filter=latest&per_page=100'], bigPageFails, { retries: 0 })[0], 7), 'HTTP 500', '對照組:同一個網址重讀幾次都一樣')
  const reread = readJobPages(['runs/7/jobs?filter=latest&per_page=100'], bigPageFails)[0]
  assert.equal(jobListProblem(reread, 7), null)
  assert.equal(JSON.parse(reread.text).jobs.length, 101)
})

test('BL-531 readDefenseHealth:一輪失敗 run 的 job 清單一直 403 → 零捕獲與重疊的量不到理由指名 run 與 HTTP 碼;再讀讀到 → 沒有 unmeasured/overlap', () => {
  const run = { id: 5, event: 'pull_request', status: 'completed', conclusion: 'failure', head_sha: 'a'.repeat(40), head_branch: 'feat', run_attempt: 1 }
  const runs = [run, { ...run, id: 6, conclusion: 'success' }]
  const health = (jobsResponse) => readDefenseHealth({
    ...base,
    githubBatch: (paths) => paths.map((path) => (/rerun\.yml\/runs/.test(path) ? ok({ workflow_runs: [] }) : /ci\.yml\/runs/.test(path) ? ok({ workflow_runs: runs }) : /runs\/5\/jobs/.test(path) ? jobsResponse() : { ok: false, code: 404, text: '' })),
    readCiDocsAt: () => new Map([[run.head_sha, { jobs: { lint: { name: 'Lint', steps: [{ name: 'Lint', run: 'npm run lint' }] } } }]]),
    readWorkflowDoc: () => ({ jobs: { lint: { name: 'Lint', steps: [{ name: 'Lint', run: 'npm run lint' }] } } }),
  })
  const forbidden = health(() => ({ ok: false, code: 403, text: '' }))
  assert.equal(forbidden.zeroCatch.ok, false)
  assert.match(forbidden.zeroCatch.reason, /run 5 HTTP 403/, '指名哪一輪、讀不到的原因')
  assert.ok(forbidden.findings.some((item) => item.key === 'defense-health/unmeasured/overlap' && /run 5 HTTP 403/.test(item.detail)))
  let calls = 0
  const recovered = health(() => ((calls += 1) === 1 ? { ok: false, code: 403, text: '' } : ok({ total_count: 1, jobs: [{ id: 1, run_id: 5, name: 'Lint', status: 'completed', conclusion: 'failure', steps: [{ name: 'Lint', conclusion: 'failure' }] }] })))
  assert.equal(recovered.zeroCatch.ok, true, JSON.stringify(recovered.zeroCatch))
  assert.ok(!recovered.findings.some((item) => /unmeasured\/(?:overlap|zero-catch)$/.test(item.key) && /讀不到或不完整/.test(item.detail)), '再讀讀到 → 不留讀不到的發現')
})

// ── BL-538:推送後的 CI 讀到終局 ─────────────────────────────────────────────────────────────────────────────
// 兩次實際事故(0.1.0-beta.165,pkg/b163):① run 49207885909(ab1512e9)03:55Z 紅、約 19 小時後才讀到;② BL-497 合回後 run 49186749923(83c0c975)01:01Z 紅、約兩小時後才被撞到
const incidentRun = (id, sha, conclusion = 'failure', status = 'completed', at = '2026-12-14T03:55:44Z') => ({ id, head_sha: sha, head_branch: 'pkg/b163', event: 'pull_request', status, conclusion, run_attempt: 1, created_at: at, updated_at: at, html_url: `https://github.com/o/r/actions/runs/${id}` })
const INCIDENT_1 = incidentRun(49207885909, 'ab1512e9c0ffee00000000000000000000000000')
const INCIDENT_2 = incidentRun(49186749923, '83c0c97500000000000000000000000000000000', 'failure', 'completed', '2026-12-14T01:01:00Z')

test('BL-538 ciRedUnread 判定表:最新一輪紅、沒再推、合回點紀錄沒讀回 → 列;還在跑 / 綠 / 取消 / 已讀回 / 又推了新的 → 不列', () => {
  const ledger = { merges: [{ ci: { runId: '49411655405', firstReadback: 'failure' } }] }
  const red1 = ciRedUnread({ runs: [INCIDENT_1], headSha: INCIDENT_1.head_sha, ledger })
  assert.equal(red1.state, 'red-unread')
  assert.equal(red1.key, 'defense-health/ci-red-unread/49207885909')
  assert.equal(red1.localAhead, false)
  assert.equal(ciRedUnread({ runs: [INCIDENT_2], headSha: 'f'.repeat(40), ledger }).state, 'red-unread', '本機 HEAD 往前走(接著合回別包、還沒推)不算讀過')
  assert.equal(ciRedUnread({ runs: [INCIDENT_2], headSha: 'f'.repeat(40), ledger }).localAhead, true)
  assert.equal(ciRedUnread({ runs: [{ ...INCIDENT_1, conclusion: 'timed_out' }], ledger }).state, 'red-unread')
  assert.equal(ciRedUnread({ runs: [incidentRun(1, 'x', null, 'in_progress')] }).state, 'running')
  assert.equal(ciRedUnread({ runs: [incidentRun(1, 'x', 'success')] }).state, 'green')
  assert.equal(ciRedUnread({ runs: [incidentRun(1, 'x', 'cancelled')] }).state, 'cancelled')
  assert.equal(ciRedUnread({ runs: [incidentRun(49411655405, 'x')], ledger }).state, 'read-back', '合回點紀錄記了那一輪 = 讀回')
  assert.equal(ciRedUnread({ runs: [incidentRun(2, 'new', 'success'), INCIDENT_1] }).state, 'green', '又推了新的(最新一輪換成它的)→ 舊的紅被取代')
  assert.equal(ciRedUnread({ runs: [] }).state, 'none')
})

test('BL-538 兩次事故重播:改前(沒有這個讀數)findings 列不出;改後列出並指名紅的 job,沒點名 → 合併前停', () => {
  const failed = { 49207885909: ['Verify browser(agent demo + toolbar + detached anchor) (b)'], 49186749923: ['Governance control plane(套件測試 + provider-neutral 殘留)', 'Verify browser(DataTable pixel gates) (b)', 'Verify browser(agent demo + toolbar + detached anchor) (b)'] }
  for (const run of [INCIDENT_1, INCIDENT_2]) {
    const gh = (paths) => paths.map((path) => (/runs\?branch=pkg%2Fb163/.test(path) ? ok({ workflow_runs: [run] })
      : new RegExp(`runs/${run.id}/jobs`).test(path) ? ok({ total_count: 2 + failed[run.id].length, jobs: [...failed[run.id].map((name, i) => ({ id: i, run_id: run.id, name, status: 'completed', conclusion: 'failure' })), { id: 98, run_id: run.id, name: 'Lint', status: 'completed', conclusion: 'success' }, { id: 99, run_id: run.id, name: 'Verify', status: 'completed', conclusion: 'failure' }] }) : { ok: false, code: 404, text: '' }))
    const git = (args) => (args.join(' ') === 'rev-parse --abbrev-ref HEAD' ? { ok: true, stdout: 'pkg/b163\n' } : args.join(' ') === 'rev-parse HEAD' ? { ok: true, stdout: `${run.head_sha}\n` } : { ok: false, stdout: '' })
    const readout = readCiRedUnread({ repository: 'o/r', githubBatch: gh, git, ledger: { merges: [] } })
    assert.equal(readout.state, 'red-unread')
    assert.deepEqual(readout.failedJobs, [...failed[run.id], 'Verify'])
    const before = defenseFindings({ ...fullHealth() }, items).map((item) => item.key)
    assert.ok(!before.some((key) => key.includes('ci-red-unread')), '改前:沒有這一格,列不出')
    const after = defenseFindings({ ...fullHealth(), ciRedUnread: readout }, items)
    const finding = after.find((item) => item.key === `defense-health/ci-red-unread/${run.id}`)
    assert.ok(finding, '改後列出')
    assert.match(finding.detail, new RegExp(failed[run.id][0].replace(/[()+]/g, '\\$&')))
    assert.equal(defenseMergeStop({ findings: after }).stop, true, '沒有未結待辦點名 → 合併前停')
    assert.match(formatCiRedUnreadLines(readout).join('\n'), /🔴 推送後的 CI 讀到終局/)
  }
})

test('BL-1513 上一輪紅、修好要推:推送前預看把要開的那一輪算進去 → 這一項不停;別的停點、別條分支、現在的讀數照停', () => {
  const fix = 'f'.repeat(40)
  const gh = (paths) => paths.map((path) => ok(/\/jobs\?/.test(path)
    ? { total_count: 1, jobs: [{ id: 1, run_id: INCIDENT_1.id, name: 'Verify', status: 'completed', conclusion: 'failure', steps: [] }] }
    : { workflow_runs: [INCIDENT_1] }))
  const git = (args) => ({ ok: true, stdout: args.includes('--abbrev-ref') ? 'pkg/b163' : fix })
  const upcoming = { ...INCIDENT_1, id: 999, head_sha: fix, conclusion: 'success', created_at: '2026-12-14T09:00:00Z' }
  const keys = (githubBatch) => defenseFindings({ ...fullHealth(), ciRedUnread: readCiRedUnread({ repository: 'o/r', githubBatch, git, ledger: { merges: [] } }) }, items).map((item) => item.key)
  const red = `defense-health/ci-red-unread/${INCIDENT_1.id}`
  const now = keys(gh)
  assert.ok(now.includes(red), '現在的讀數(開整輪前、合併那一步)照停')
  assert.deepEqual(keys(batchWithPendingRounds(gh, { upcoming })), now.filter((key) => key !== red), '只少這一項,別的停點一項不少')
  assert.ok(keys(batchWithPendingRounds(gh, { upcoming: { ...upcoming, head_branch: 'q' } })).includes(red), '推的是別條分支 → 清不掉這一項')
  const down = () => [{ ok: false, code: 502, text: '' }]
  assert.ok(keys(batchWithPendingRounds(down, { upcoming })).includes('defense-health/unmeasured/ci-red-unread'), '讀不到照舊是讀不到')
})

test('BL-538 readCiRedUnread:不在分支上 → skipped(不出發現);查詢回別條分支的 run → 量不到;沒有 run → none(不出發現)', () => {
  const gitOn = (branch) => (args) => (args.join(' ') === 'rev-parse --abbrev-ref HEAD' ? { ok: true, stdout: `${branch}\n` } : { ok: true, stdout: 'a'.repeat(40) })
  assert.equal(readCiRedUnread({ repository: 'o/r', githubBatch: () => [], git: gitOn('HEAD') }).state, 'skipped')
  const other = readCiRedUnread({ repository: 'o/r', githubBatch: (paths) => paths.map(() => ok({ workflow_runs: [{ ...INCIDENT_1, head_branch: 'main' }] })), git: gitOn('pkg/b163') })
  assert.equal(other.state, 'unreadable')
  assert.deepEqual(governanceCostFindings({ ciRedUnread: other }).map((item) => item.key), ['defense-health/unmeasured/ci-red-unread'])
  const none = readCiRedUnread({ repository: 'o/r', githubBatch: (paths) => paths.map(() => ok({ workflow_runs: [] })), git: gitOn('pkg/b166-cost') })
  assert.equal(none.state, 'none')
  assert.deepEqual(governanceCostFindings({ ciRedUnread: none }), [])
})

// 0.1.0-beta.167 合回點實際事故:pkg/b166 run 49730870440(d2e5f391)97 個 job 只有提示性的 verify-authority-candidate 紅
// (ci-full-suite.mjs:放行要看的那一組以外,結論不擋)。改前照 red-unread 點名 → 記讀回要推新 commit → 新一輪同一支又紅、換 run id → 自鎖
test('0.1.0-beta.167 readCiRedUnread:紅的只有放行要看的那一組以外的提示性 job → advisory-red 不點名;名單讀不到 / 必過的紅 / 本機往前走 → 照舊點名', () => {
  const ADVISORY = 'Verify authority candidate without credentials'
  const GATING = ['CI scope', 'Verify static(tsc + tests + build) (b)', 'Verify', 'Full suite(合併前 exact head 全套)']
  assert.equal(onlyAdvisoryRed([ADVISORY], GATING), true)
  assert.equal(onlyAdvisoryRed([ADVISORY, 'Verify'], GATING), false, '放行要看的那一組有一個紅 → 照舊')
  assert.equal(onlyAdvisoryRed([ADVISORY], null), false, '名單讀不到 → 從嚴')
  assert.equal(onlyAdvisoryRed([ADVISORY], []), false, '名單空的 → 從嚴')
  assert.equal(onlyAdvisoryRed([], GATING), false, '紅的清單空的 → 從嚴')
  assert.equal(onlyAdvisoryRed(null, GATING), false, '紅的清單讀不到 → 從嚴')
  const run = { ...incidentRun(49730870440, 'd2e5f391d96a4634462daf02ce60d8f755976868'), head_branch: 'pkg/b166' }
  const jobsOf = (failed) => ({ total_count: GATING.length + 1, jobs: [ADVISORY, ...GATING].map((name, i) => ({ id: i, run_id: run.id, name, status: 'completed', conclusion: failed.includes(name) ? 'failure' : 'success' })) })
  const ghFor = (failed) => (paths) => paths.map((path) => (/runs\?branch=pkg%2Fb166/.test(path) ? ok({ workflow_runs: [run] }) : /runs\/49730870440\/jobs/.test(path) ? ok(jobsOf(failed)) : { ok: false, code: 404, text: '' }))
  const gitAt = (sha) => (args) => (args.join(' ') === 'rev-parse --abbrev-ref HEAD' ? { ok: true, stdout: 'pkg/b166\n' } : args.join(' ') === 'rev-parse HEAD' ? { ok: true, stdout: `${sha}\n` } : { ok: false, stdout: '' })
  const read = (failed, gatingNames, sha = run.head_sha) => readCiRedUnread({ repository: 'o/r', githubBatch: ghFor(failed), git: gitAt(sha), ledger: { merges: [] }, gatingNames })
  const keyOf = (readout) => defenseFindings({ ...fullHealth(), ciRedUnread: readout }, items).filter((item) => item.key.includes('ci-red-unread')).map((item) => item.key)
  // 改前(沒有必過名單)= 這一次實際停下的那一格
  const before = read([ADVISORY], null)
  assert.equal(before.state, 'red-unread')
  assert.deepEqual(keyOf(before), ['defense-health/ci-red-unread/49730870440'])
  // 改後:只有提示性 job 紅 → 不點名,讀數照列
  const after = read([ADVISORY], GATING)
  assert.equal(after.state, 'advisory-red')
  assert.deepEqual(after.failedJobs, [ADVISORY])
  assert.deepEqual(keyOf(after), [], '提示性 job 紅不點名')
  assert.match(formatCiRedUnreadLines(after).join('\n'), /ⓘ 推送後的 CI 讀到終局.*提示性 job.*Verify authority candidate/)
  // 對照組:放行要看的那一組也紅 → 照舊點名;本機 HEAD 往前走(名單可能不是那一輪的)→ 照舊點名
  assert.equal(read([ADVISORY, 'Verify'], GATING).state, 'red-unread')
  assert.deepEqual(keyOf(read([ADVISORY, 'Verify'], GATING)), ['defense-health/ci-red-unread/49730870440'])
  const ahead = read([ADVISORY], GATING, 'f'.repeat(40))
  assert.equal(ahead.state, 'red-unread')
  assert.equal(ahead.localAhead, true)
})

// ── BL-526:CI 各檢查的成本 ────────────────────────────────────────────────────────────────────────────────
const COST_DOC = { jobs: {
  'ci-scope': { name: 'CI scope', steps: [] },
  verify: { name: 'Verify', steps: [] },
  slow: { name: 'Slow browser', strategy: { matrix: { part: ['a', 'b'] } }, steps: [{ name: 'Gate', run: 'node slow.mjs' }] },
  cheap: { name: 'Cheap lint', steps: [{ name: 'Lint', run: 'npm run lint' }] },
  catcher: { name: 'Catcher', steps: [{ name: 'Test', run: 'npm test' }] },
  fresh: { name: 'Fresh gate', steps: [{ name: 'New', run: 'node new.mjs' }] },
} }
const t0 = Date.parse('2026-12-15T03:00:00Z')
const cell = (name, startMin, endMin, queueMin = 0) => ({ name, created_at: new Date(t0 + (startMin - queueMin) * 60_000).toISOString(), started_at: new Date(t0 + startMin * 60_000).toISOString(), completed_at: new Date(t0 + endMin * 60_000).toISOString(), conclusion: 'success', status: 'completed' })
const costRun = (id) => ({ id, headSha: 's', doc: COST_DOC, jobs: [
  cell('CI scope', 0, 1), cell('Slow browser (a)', 1, 31, 0.5), cell('Slow browser (b)', 1, 30, 2), cell('Cheap lint', 1, 3), cell('Catcher', 1, 20), cell('Fresh gate', 1, 25), cell('Verify', 31, 32),
] })
const catchRows = (slowCaught) => ({ ok: true, rows: [
  { key: 'slow › Gate', caught: slowCaught, opportunities: 5 }, { key: 'cheap › Lint', caught: 0, opportunities: 5 },
  { key: 'catcher › Test', caught: 2, opportunities: 5 }, { key: 'fresh › New', caught: 0, opportunities: 1 },
] })

test('BL-526 ciJobCost 判定表:貴又零捕獲 → 到期;便宜的零捕獲、有擋過的、跑完不夠次數的 → 不列;排序以離最長路徑為主', () => {
  const cost = ciJobCost({ runs: [costRun(1), costRun(2)], catches: catchRows(0), minOpportunities: 3 })
  assert.equal(cost.ok, true, JSON.stringify(cost))
  const byKey = Object.fromEntries(cost.rows.map((row) => [row.key, row]))
  assert.deepEqual(Object.keys(byKey).sort(), ['catcher', 'cheap', 'fresh', 'slow'], '彙整(verify)與路由(ci-scope)不列')
  assert.equal(byKey.slow.machineMinutes, 59, 'matrix 兩格相加(30 + 29)')
  assert.equal(byKey.slow.cells, 2)
  assert.equal(byKey.slow.queueMinutes, 2, '排隊取最晚開始那一格')
  assert.equal(byKey.slow.slackMinutes, 0, '最晚結束的檢查 job = 最長路徑')
  assert.equal(byKey.slow.criticalRuns, 2)
  assert.equal(byKey.fresh.slackMinutes, 6)
  assert.deepEqual(cost.rows.map((row) => row.key), ['slow', 'fresh', 'catcher', 'cheap'], '依牆鐘影響(離最長路徑近的在前)')
  assert.deepEqual(cost.due.map((row) => row.key), ['slow'], '貴(中位數以上)又零捕獲 → 只有 slow')
  assert.equal(byKey.cheap.state, 'zero-catch')
  assert.equal(byKey.cheap.due, false, '便宜的零捕獲不列')
  assert.equal(byKey.catcher.due, false, '有擋過的不列')
  assert.equal(byKey.catcher.minutesPerCatch, 9.5)
  assert.equal(byKey.fresh.state, 'unmeasured', '跑完不到 3 次 = 量不到,不當零捕獲')
  assert.equal(byKey.fresh.due, false)
  assert.equal(cost.wallMinutes, 33, '牆鐘從最早建立的那一格算(slow (b) 排隊 2 分)到最後結束')
  assert.equal(cost.machineMinutes, 1 + 30 + 29 + 2 + 19 + 24 + 1)
  // 兩面:同一份成本,slow 擋過一次 → 不列
  assert.deepEqual(ciJobCost({ runs: [costRun(1)], catches: catchRows(1), minOpportunities: 3 }).due, [])
  // 發現:一個鍵、不帶讀數(同 zero-catch),明細指名 job;沒點名 → 合併前停
  const findings = governanceCostFindings({ ciCost: cost })
  assert.deepEqual(findings.map((item) => item.key), ['defense-health/ci-cost'])
  assert.match(findings[0].detail, /貴又零捕獲 1 個 job.*slow 機器 59\.0 分/)
  assert.equal(defenseMergeStop({ findings: defenseFindings({ ...fullHealth(), ciCost: cost }, items) }).stop, true)
  assert.match(formatCiCostLines(cost).join('\n'), /🔴 slow:機器 59\.0 分/)
})

test('BL-526 ciJobCost:擋下次數量不到 → 成本照算、不列到期(量不到已由 zero-catch 點名);main CI 讀不到 → ok: false → unmeasured/ci-cost', () => {
  const cost = ciJobCost({ runs: [costRun(1)], catches: { ok: false, reason: '紅過的 job 顯示名對不回' } })
  assert.equal(cost.ok, true)
  assert.equal(cost.catchesUnmeasured, '紅過的 job 顯示名對不回')
  assert.deepEqual(cost.due, [])
  assert.ok(cost.rows.every((row) => row.state === 'unmeasured'))
  assert.deepEqual(governanceCostFindings({ ciCost: cost }), [])
  assert.match(governanceTimeText({ ciCost: cost }), /一輪 CI 牆鐘 33\.0 分、機器 106\.0 分.*貴又零捕獲 量不到/)
  const none = ciJobCost({ runs: [], catches: catchRows(0) })
  assert.equal(none.ok, false)
  assert.deepEqual(governanceCostFindings({ ciCost: none }).map((item) => item.key), ['defense-health/unmeasured/ci-cost'])
  assert.deepEqual(governanceCostFindings({}), [], '沒讀(欄位沒有)= 不出發現')
})

// ── 0.1.0-beta.167 S4:判定紀錄(BL-490 (1):零捕獲 / 檢查重疊 / CI 貴又零捕獲)──
test('S4 判定紀錄:判過 keep 且被判的定義沒變 → 不再列、發現消失;定義變了 / 判 retire 還在 / 沒判過 → 照列;紀錄讀不到 → 全列(讀不到 ≠ 都判過)', () => {
  const cost = ciJobCost({ runs: [costRun(1), costRun(2)], catches: catchRows(0), minOpportunities: 3 })
  assert.deepEqual(cost.due.map((row) => row.key), ['slow'])
  const fp = ciJobFingerprint(COST_DOC, 'slow')
  assert.match(fp, /^[0-9a-f]{16}$/)
  assert.equal(ciJobFingerprint({ jobs: { slow: { steps: COST_DOC.jobs.slow.steps, strategy: COST_DOC.jobs.slow.strategy, name: COST_DOC.jobs.slow.name } } }, 'slow'), fp, '鍵順序不影響')
  assert.equal(ciJobFingerprint(COST_DOC, 'nope'), null)
  // 步驟鍵:零捕獲用 job 鍵、重疊用 job 顯示名去後綴 —— 同一步同一個雜湊
  const stepFp = verdictFingerprint('zero-catch', COST_DOC, 'slow › Gate')
  assert.match(stepFp, /^[0-9a-f]{16}$/)
  assert.equal(verdictFingerprint('overlap', COST_DOC, 'Slow browser › Gate'), stepFp, '顯示名對回 job 鍵')
  assert.equal(verdictFingerprint('zero-catch', COST_DOC, 'slow › Nope'), null)
  // 分片寫在 name 樣板裡的 job:重疊的鍵已去掉分片,照樣對得到;同一族兩個 job 都有這一步 → 認不出來,不猜
  const sharded = { jobs: { replay: { name: 'Replay(${{ matrix.shard }})', steps: [{ name: 'Gate', run: 'x' }] }, 'pixel-a': { name: 'Pixel (a)', steps: [{ name: 'Gate', run: 'x' }, { name: 'Only A', run: 'y' }] }, 'pixel-b': { name: 'Pixel (b)', steps: [{ name: 'Gate', run: 'x' }] } } }
  assert.equal(verdictFingerprint('overlap', sharded, 'Replay › Gate'), verdictFingerprint('zero-catch', sharded, 'replay › Gate'))
  assert.ok(verdictFingerprint('overlap', sharded, 'Pixel › Only A'))
  assert.equal(verdictFingerprint('overlap', sharded, 'Pixel › Gate'), null)
  assert.notEqual(verdictFingerprint('zero-catch', COST_DOC, 'cheap › Lint'), stepFp)
  // 只改 run 裡的整行註解 / 空行 = 說明變了、定義沒變,判過的不必重判;指令、if、env 變了才算。here-document 裡 # 開頭的一行可能是資料 → 照原文算
  const stepWith = (step) => ({ jobs: { ...COST_DOC.jobs, slow: { ...COST_DOC.jobs.slow, steps: [{ name: 'Gate', ...step }] } } })
  const prints = (step) => [verdictFingerprint('zero-catch', stepWith(step), 'slow › Gate'), ciJobFingerprint(stepWith(step), 'slow')]
  const plain = prints({ run: 'node a.mjs\nnode b.mjs' })
  assert.deepEqual(prints({ run: '# 為什麼先跑 a\nnode a.mjs\n\n  # 改了一行說明\nnode b.mjs\n' }), plain, '只改註解 / 空行 → 指紋不變')
  for (const [label, step] of Object.entries({
    '指令換旗標': { run: 'node a.mjs --all\nnode b.mjs' }, '少一行指令': { run: 'node a.mjs' }, '指令被註解掉': { run: 'node a.mjs\n# node b.mjs' }, '換順序': { run: 'node b.mjs\nnode a.mjs' },
    '加 if': { run: 'node a.mjs\nnode b.mjs', if: "matrix.part == 'a'" }, '加 env': { run: 'node a.mjs\nnode b.mjs', env: { X: '1' } },
  })) prints(step).forEach((value, index) => assert.notEqual(value, plain[index], `${label} → 指紋要變`))
  // `# ci-parallel: <N>` 是程式讀的標記(同時跑幾支):改了時間、沒改擋什麼 → 成本那種要重判,步驟那種不用
  const parallel = (limit) => prints({ run: `# ci-parallel: ${limit}\n# 說明\nnode a.mjs\nnode b.mjs` })
  const [stepParallel, jobParallel] = parallel(2)
  assert.equal(stepParallel, plain[0], '加並行標記 → 步驟擋的東西沒變')
  for (const [label, other] of [['拿掉標記', plain], ['改同時跑幾支', parallel(3)]]) assert.notEqual(jobParallel, other[1], `${label} → 成本的指紋要變`)
  assert.deepEqual(prints({ run: '# ci-parallel: 2\nnode a.mjs\n# 換一句說明\nnode b.mjs' }), parallel(2), '標記沒動、只改說明 → 指紋不變')
  const heredoc = (line) => prints({ run: `cat > x.conf <<'EOF'\n${line}\nEOF\nnode a.mjs` })
  heredoc('# a=1').forEach((value, index) => assert.notEqual(value, heredoc('# a=2')[index], 'here-document 裡的 # 可能是資料,不當註解'))
  // BL-941:引號跨行時,裡面 # 開頭的一行、空行與縮排都是資料;引號收掉之後照舊
  for (const [label, run] of Object.entries({
    '單引號': (data) => `node -e '\n${data}\n'\nnode a.mjs`, '雙引號': (data) => `body="\n${data}\n"\nnode a.mjs`, "$' 引號": (data) => `body=$'it\\'s\n${data}\n'\nnode a.mjs`,
    '指令替換裡的引號': (data) => `x="$(node -e '\n${data}\n')"\nnode a.mjs`,
  })) for (const [from, to] of [['# a=1', '# a=2'], ['a', '  a'], ['a', 'a\n']]) {
    const after = prints({ run: run(to) })
    prints({ run: run(from) }).forEach((value, index) => assert.notEqual(value, after[index], `${label}裡「${from}」改成「${JSON.stringify(to)}」→ 指紋要變`))
  }
  for (const [label, run] of Object.entries({
    '引號收掉之後': (note) => `node -e '\n1\n'\n${note}\nnode a.mjs`, '行尾註解裡的撇號不是引號': (note) => `node a.mjs # it's\n${note}\nnode b.mjs`,
    '跳脫的引號不是引號': (note) => `echo it\\'s\n${note}\nnode b.mjs`, '引號裡的另一種引號': (note) => `echo "it's" '"'\n${note}\nnode b.mjs`,
    '跨行的指令替換裡': (note) => `x="$(node a.mjs "$Y" \\\n--all\n${note}\n)"\nnode b.mjs`,
  })) assert.deepEqual(prints({ run: run('# 說明一') }), prints({ run: run('# 說明二\n') }), `${label},整行註解照舊不算`)
  const row = (overrides = {}) => ({ kind: 'ci-cost', key: 'slow', verdict: 'keep', reason: '唯一擋 Windows 捲軸幾何的閘', window: { prs: 3, runs: 48 }, commit: 'c'.repeat(40), fingerprint: fp, at: '2026-12-15T05:00:00Z', ...overrides })
  const record = (...rows) => ({ schemaVersion: 1, verdicts: rows })
  const zeroCatch = { ok: true, candidates: ['cheap › Lint', 'slow › Gate'] }
  const overlap = { state: 'measured', candidates: [{ a: 'Slow browser › Gate', b: 'Catcher › Test', together: 3, onlyA: 0, onlyB: 0, blind: 0 }, { a: 'Cheap lint › Lint', b: 'Catcher › Test', together: 3, onlyA: 0, onlyB: 1, blind: 0 }] }
  const all = record(row(), row({ kind: 'zero-catch', key: 'slow › Gate', fingerprint: stepFp }), row({ kind: 'overlap', key: 'Slow browser › Gate', fingerprint: stepFp }))
  const applied = applyDefenseVerdicts({ zeroCatch, overlap, ciCost: cost }, { record: all, doc: COST_DOC })
  assert.deepEqual(applied.ciCost.due, [])
  assert.deepEqual(applied.zeroCatch.candidates, ['cheap › Lint'], '判過的那一步拿掉,沒判過的照列')
  assert.deepEqual(applied.overlap.candidates.map((pair) => pair.a), ['Cheap lint › Lint'])
  assert.deepEqual(Object.fromEntries(Object.entries(applied.verdicts.judged).map(([kind, rows]) => [kind, rows.map((item) => item.key)])), { 'zero-catch': ['slow › Gate'], overlap: ['Slow browser › Gate'], 'ci-cost': ['slow'] })
  assert.deepEqual(governanceCostFindings({ ciCost: applied.ciCost }), [], '判過留下 → CI 貴不再是發現')
  const keys = (health) => defenseFindings({ ...fullHealth(), ...health }, items).map((item) => item.key)
  assert.ok(keys({ zeroCatch: { ...zeroCatch, candidates: ['slow › Gate'] } }).includes('defense-health/zero-catch'), '對照組:沒套判定 → 零捕獲是發現')
  assert.ok(!keys({ zeroCatch: applyDefenseVerdicts({ zeroCatch: { ok: true, candidates: ['slow › Gate'] } }, { record: all, doc: COST_DOC }).zeroCatch }).includes('defense-health/zero-catch'), '全判過 → 零捕獲不再是發現')
  assert.ok(!keys({ overlap: applied.overlap }).includes('defense-health/overlap/Slow browser › Gate'))
  assert.ok(keys({ overlap: applied.overlap }).includes('defense-health/overlap/Cheap lint › Lint'))
  assert.match(formatVerdictLines(applied.verdicts).join('\n'), /判過留下、定義沒變而不再列 —— 零捕獲 1 個\(slow › Gate\);檢查重疊 1 個/)
  // 對照組:同一列,job 的指令改了 → 照列、說明判定過期
  const changedDoc = { jobs: { ...COST_DOC.jobs, slow: { ...COST_DOC.jobs.slow, steps: [{ name: 'Gate', run: 'node slow.mjs --all' }] } } }
  const changed = applyDefenseVerdicts({ zeroCatch, ciCost: cost }, { record: all, doc: changedDoc })
  assert.deepEqual(changed.ciCost.due.map((item) => [item.key, item.staleVerdict]), [['slow', '定義在判定之後變了']])
  assert.deepEqual(changed.zeroCatch.candidates, ['cheap › Lint', 'slow › Gate'], '那一步的指令變了 → 照列')
  assert.deepEqual(governanceCostFindings({ ciCost: changed.ciCost }).map((item) => item.key), ['defense-health/ci-cost'])
  assert.match(formatCiCostLines(changed.ciCost).join('\n'), /🔴 slow\(判過:定義在判定之後變了\)/)
  assert.match(judgeByVerdicts(['slow'], { kind: 'ci-cost', record: record(row({ verdict: 'retire' })), doc: COST_DOC }).stale.slow, /判了 retire,還在、定義沒變/)
  assert.deepEqual(judgeByVerdicts(['slow'], { kind: 'ci-cost', record: record(row(), row({ verdict: 'merge' })), doc: COST_DOC }).due, ['slow'], '同一個鍵最後一列算')
  assert.deepEqual(judgeByVerdicts(['slow'], { kind: 'zero-catch', record: record(row()), doc: COST_DOC }).due, ['slow'], '種類不同不算')
  const unread = applyDefenseVerdicts({ zeroCatch, ciCost: cost }, { record: null, recordError: 'ENOENT', doc: COST_DOC })
  assert.deepEqual([unread.ciCost.due.map((item) => item.key), unread.zeroCatch.candidates.length, unread.verdicts.ok], [['slow'], 2, false])
  assert.match(formatVerdictLines(unread.verdicts).join('\n'), /量不到.*照全部列/)
  assert.equal(judgeByVerdicts(['slow'], { kind: 'ci-cost', record: record(row({ fingerprint: 'x' })), doc: COST_DOC }).ok, false, '形狀錯 = 量不到')
  assert.deepEqual(judgeByVerdicts(['slow'], { kind: 'ci-cost', record: record(row()), doc: null }).due, ['slow'], '現在的 ci.yml 讀不到 → 不拿掉')
  assert.deepEqual(applyDefenseVerdicts({ zeroCatch: { ok: false, reason: 'x' } }, { record: all, doc: COST_DOC }).zeroCatch, { ok: false, reason: 'x' }, '量不到的那一份不動')
  // 形狀
  assert.match(verdictRecordProblems(record(row({ kind: 'false-red' }))).join('\n'), /kind 要是 ci-cost \/ zero-catch \/ overlap/)
  assert.deepEqual(verdictRecordProblems(JSON.parse(readFileSync(join(process.cwd(), DEFENSE_VERDICTS_FILE), 'utf8'))), [], 'repo 裡那一份形狀對')
  // 寫入者:commit 與 fingerprint 由程式算;找不到被判的那一段不寫
  const dir = mkdtempSync(join(tmpdir(), 'verdicts-'))
  try {
    mkdirSync(join(dir, 'governance/defense-verdicts'), { recursive: true })
    writeFileSync(join(dir, DEFENSE_VERDICTS_FILE), '{"schemaVersion":1,"verdicts":[]}\n')
    const git = () => ({ ok: true, stdout: `${'d'.repeat(40)}\n` })
    const written = recordDefenseVerdict({ repoRoot: dir, kind: 'ci-cost', key: 'slow', verdict: 'keep', reason: ' 唯一擋 Windows 捲軸幾何 ', prs: '3', runs: '48', git, readDoc: () => COST_DOC, now: new Date('2026-12-15T06:00:00Z') })
    assert.deepEqual(written, { kind: 'ci-cost', key: 'slow', verdict: 'keep', reason: '唯一擋 Windows 捲軸幾何', window: { prs: 3, runs: 48 }, commit: 'd'.repeat(40), fingerprint: fp, at: '2026-12-15T06:00:00.000Z' })
    assert.equal(recordDefenseVerdict({ repoRoot: dir, kind: 'overlap', key: 'Slow browser › Gate', verdict: 'keep', reason: 'B 不涵蓋 A 的捲軸量測', prs: 3, runs: 48, git, readDoc: () => COST_DOC }).fingerprint, stepFp)
    // 重判同一個鍵:舊的那一列換掉,別的鍵(與同名、不同種類的)不動
    recordDefenseVerdict({ repoRoot: dir, kind: 'ci-cost', key: 'slow', verdict: 'keep', reason: '重判:仍是唯一擋捲軸幾何的', prs: 3, runs: 60, git, readDoc: () => COST_DOC })
    const saved = JSON.parse(readFileSync(join(dir, DEFENSE_VERDICTS_FILE), 'utf8'))
    assert.deepEqual(verdictRecordProblems(saved), [])
    assert.deepEqual(saved.verdicts.map((item) => [item.kind, item.key, item.reason]), [['overlap', 'Slow browser › Gate', 'B 不涵蓋 A 的捲軸量測'], ['ci-cost', 'slow', '重判:仍是唯一擋捲軸幾何的']])
    assert.deepEqual(applyDefenseVerdicts({ ciCost: cost, overlap }, { record: saved, doc: COST_DOC }).ciCost.due, [])
    assert.throws(() => recordDefenseVerdict({ repoRoot: dir, kind: 'ci-cost', key: 'gone', verdict: 'keep', reason: 'x', prs: 3, runs: 1, git, readDoc: () => COST_DOC }), /找不到「gone」/)
    assert.throws(() => recordDefenseVerdict({ repoRoot: dir, kind: 'ci-cost', key: 'slow', verdict: 'maybe', reason: 'x', prs: 3, runs: 1, git, readDoc: () => COST_DOC }), /verdict 要是/)
    assert.throws(() => recordDefenseVerdict({ repoRoot: dir, kind: 'false-red', key: 'slow', verdict: 'keep', reason: 'x', prs: 3, runs: 1, git, readDoc: () => COST_DOC }), /--record-verdict 要是/)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

// ── BL-526:只讀 main 時,做到一半的這一版變慢要等合併後才看得到 ──
test('這個 PR 的 CI 比 main:82 分對 33 分 → 到期、指名長在哪個 job 幾格;一樣快 → 不列;拿最慢的一輪比;讀不到 / 沒有 PR 各兩面', () => {
  // slow 從 2 格變 4 格、最久一格 80 分;另外多一個 main 沒有的 job
  const doc = { jobs: { ...COST_DOC.jobs, slow: { ...COST_DOC.jobs.slow, strategy: { matrix: { part: ['a', 'b', 'c', 'd'] } } }, extra: { name: 'Extra', steps: [] } } }
  const slowRun = [cell('CI scope', 0, 1), ...['a', 'b', 'c', 'd'].map((part) => cell(`Slow browser (${part})`, 1, 81)), cell('Cheap lint', 1, 3), cell('Catcher', 1, 20), cell('Fresh gate', 1, 25), cell('Extra', 1, 6), cell('Verify', 81, 82)]
  const branch = 'claude/topic'
  const api = ({ pr, main = [{ id: 1 }], jobsOf = () => costRun(0).jobs }) => (paths) => paths.map((path) => {
    const run = (row, event, head_branch) => ({ status: 'completed', conclusion: 'success', event, head_branch, head_sha: `s${row.id}`, ...row })
    if (path.includes('/runs?branch=main&event=push')) return ok({ workflow_runs: main.map((row) => run(row, 'push', 'main')) })
    if (path.includes(`/runs?branch=${encodeURIComponent(branch)}&event=pull_request`)) return pr ? ok({ workflow_runs: pr.map((row) => run(row, 'pull_request', branch)) }) : { ok: false, code: 500, text: '' }
    const id = Number(/runs\/(\d+)\/jobs/.exec(path)?.[1])
    const jobs = jobsOf(id).map((job, index) => ({ ...job, id: index + 1, run_id: id }))
    return ok({ total_count: jobs.length, jobs })
  })
  const read = (setup, head = branch) => {
    const args = { repository: 'o/r', githubBatch: api(setup), git: () => ({ ok: true, stdout: `${head}\n` }), readCiDocsAt: (shas) => new Map(shas.map((sha) => [sha, sha === 's1' ? COST_DOC : doc])) }
    const main = readCiCost({ ...args, catches: catchRows(1) })
    assert.equal(main.ok, true, JSON.stringify(main))
    return readPrCiCost({ ...args, main })
  }
  const jobsOf = (id) => (id === 9 ? slowRun : costRun(0).jobs)
  const keys = (ciCostPr) => governanceCostFindings({ ciCostPr }).map((item) => item.key)

  // 該列的:紅的那一輪也算;另外兩輪是少跑的草稿輪,不能把它蓋掉
  const over = read({ pr: [{ id: 11 }, { id: 9, conclusion: 'failure' }, { id: 12 }], jobsOf })
  assert.deepEqual([over.over, over.runId, over.rounds, over.wallMinutes, over.mainWallMinutes], [true, 9, CI_COST_PR_RUNS, 82, 33])
  assert.deepEqual(over.grew.map((row) => [row.key, row.delta]), [['slow', 320 - 59]])
  assert.deepEqual(over.onlyPr.map((row) => row.key), ['extra'])
  assert.deepEqual(keys(over), ['defense-health/ci-cost-pr'], '鍵不帶讀數')
  const text = formatPrCiCostLines(over).join('\n')
  assert.match(text, /🔴 .*run 9.*牆鐘 82\.0 分,main 33\.0 分 = 2\.48 倍.*slow 多 261\.0 分\(main 2 格、最久一格 30\.0 分 → 這個 PR 4 格、最久一格 80\.0 分\).*main 沒有的:extra 5\.0 分/)
  assert.equal(defenseMergeStop({ findings: defenseFindings({ ...fullHealth(), ciCostPr: over }, items) }).stop, true, '沒有待辦點名 → 合併前停')

  // 不該列的:一樣快;慢的那一輪在窗外或被取消(時間是被切斷的)
  for (const pr of [[{ id: 11 }], [{ id: 11 }, { id: 12 }, { id: 13 }, { id: 9 }], [{ id: 9, conclusion: 'cancelled' }, { id: 11 }]]) {
    const same = read({ pr, jobsOf })
    assert.deepEqual([same.ok, same.over, same.grew.length], [true, false, 0], JSON.stringify(pr))
    assert.deepEqual(keys(same), [])
    assert.match(formatPrCiCostLines(same)[0], /ⓘ/)
  }
  // 門檻兩側:剛好到倍數 → 列;差一點 → 不列
  const base = { ok: true, wallMinutes: 100, machineMinutes: 100, rows: [], runs: [{ id: 1 }] }
  const at = (wallMinutes, machineMinutes = 100) => ciCostAgainstMain(base, [{ ...base, wallMinutes, machineMinutes }]).over
  assert.deepEqual([at(100 * CI_COST_PR_RATIO), at(100 * CI_COST_PR_RATIO - 0.1), at(100, 100 * CI_COST_PR_RATIO)], [true, false, true])

  // 沒有東西要比 → 不出聲
  for (const [setup, head] of [[{ pr: [{ id: 9 }], jobsOf }, 'main'], [{ pr: [{ id: 9 }], jobsOf }, 'HEAD'], [{ pr: [] }]]) assert.equal(read(setup, head), null)
  assert.deepEqual(keys(null), [])
  // 讀不到 → 量不到,不當成沒變慢
  for (const [setup, reason] of [[{ pr: null }, /HTTP 500/], [{ pr: [{ id: 9, conclusion: 'cancelled' }] }, /都沒跑完/], [{ pr: [{ id: 9, head_branch: 'other' }] }, /篩選沒生效/], [{ pr: [{ id: 9 }], jobsOf: (id) => (id === 9 ? [] : costRun(0).jobs) }, /這個 PR\(run 9\).*一輪都讀不到/]]) {
    const unread = read(setup)
    assert.equal(unread.ok, false, JSON.stringify(setup))
    assert.match(unread.reason, reason)
    assert.deepEqual(keys(unread), ['defense-health/unmeasured/ci-cost-pr'])
  }
  // main 那一邊讀不到:已由 unmeasured/ci-cost 點名,這裡印出來、不再出一項
  const noMain = ciCostAgainstMain({ ok: false, reason: 'x' }, [base])
  assert.deepEqual([noMain.ok, keys(noMain)], [false, []])
  assert.match(formatPrCiCostLines(noMain)[0], /量不到/)
})

// ── 0.1.0-beta.167 S5:合回點的 CI 成本(合回前後每個 job 的機器分鐘、本機對 CI 同一步)──
test('S5 合回點的 CI 成本:readRunJobCost 與 ciJobCost 同一支算;合回前後每個 job 的差(一邊沒跑記 null);本機對 CI 同一步;讀不到 → 量不到', () => {
  const sha = 'a'.repeat(40)
  const step = (name, startMin, endMin, conclusion = 'success') => ({ name, conclusion, started_at: new Date(t0 + startMin * 60_000).toISOString(), completed_at: new Date(t0 + endMin * 60_000).toISOString() })
  const stepsOf = { 'Slow browser (a)': [step('Gate', 1, 31)], 'Slow browser (b)': [step('Gate', 1, 30)], 'Cheap lint': [step('Lint', 1, 3), step('Skipped', 3, 3, 'skipped')], Catcher: [step('Test', 1, 20)] }
  const jobs = costRun(7).jobs.map((job, index) => ({ ...job, id: index + 1, run_id: 7, status: 'completed', conclusion: 'success', steps: stepsOf[job.name] || [] }))
  const batchFor = (run) => (paths) => paths.map((path) => (path === 'repos/o/r/actions/runs/7' ? ok(run) : path.startsWith('repos/o/r/actions/runs/7/jobs') ? ok({ total_count: jobs.length, jobs }) : { ok: false, code: 404, text: '' }))
  const docs = () => new Map([[sha, COST_DOC]])
  const read = readRunJobCost({ repository: 'o/r', runId: '7', githubBatch: batchFor({ id: 7, status: 'completed', head_sha: sha }), git: () => ({ ok: false }), readCiDocsAt: docs })
  assert.equal(read.ok, true, JSON.stringify(read))
  assert.deepEqual(read.cost.rows, ciJobCost({ runs: [{ id: 7, headSha: sha, jobs, doc: COST_DOC }], catches: null }).rows, '與 ciJobCost 同一支算(job 鍵、matrix 合併、略過彙整 job)')
  const after = ciCostSnapshot(read.cost, { basis: 'merge-point-run', runIds: ['7'] })
  assert.deepEqual(after, { basis: 'merge-point-run', runIds: ['7'], wallMinutes: 33, machineMinutes: 106, jobs: { catcher: 19, cheap: 2, fresh: 24, slow: 59 } })
  const before = { basis: 'main-median', runIds: ['1', '2'], wallMinutes: 30, machineMinutes: 100, jobs: { slow: 50, cheap: 2, gone: 3 } }
  const delta = ciCostDelta(before, after)
  assert.deepEqual(delta.jobs.map((row) => [row.key, row.delta]), [['slow', 9], ['cheap', 0], ['catcher', null], ['fresh', null], ['gone', null]], '|差| 大到小,一邊沒跑的 null 在後')
  assert.deepEqual([delta.sameJobs, delta.sameJobsBefore, delta.sameJobsAfter, delta.sameJobsDelta, delta.wallMinutes], [2, 52, 61, 9, 3])
  assert.deepEqual([delta.onlyBefore, delta.onlyAfter], [['gone'], ['catcher', 'fresh']])
  assert.equal(ciCostDelta(null, after), null, '合回前量不到 → 差也量不到,不當成沒變')
  assert.equal(ciCostSnapshot({ ok: false, reason: 'x' }, { basis: 'main-median' }), null)
  // 本機對 CI:slow 的 Gate 兩格相加(1800 + 1740 秒);skipped 那一步不算;一邊才有的只記數量
  const local = localVsCiSteps({ jobs: read.jobs, doc: read.doc, stepSeconds: [
    { job: 'slow', step: 'Gate', seconds: 3000, status: 'OK' }, { job: 'cheap', step: 'Lint', seconds: 60, status: 'OK' }, { job: 'cheap', step: 'Skipped', seconds: 4, status: 'OK' }, { job: 'local-only', step: 'X', seconds: 5, status: 'FAIL' },
  ] })
  assert.deepEqual(local.steps, [{ job: 'slow', step: 'Gate', local: 3000, ci: 3540, cells: 2 }, { job: 'cheap', step: 'Lint', local: 60, ci: 120, cells: 1 }])
  assert.deepEqual([local.matched, local.localSeconds, local.ciSeconds, local.ratio, local.onlyLocal, local.onlyCi, local.localTotalSeconds], [2, 3060, 3660, 0.84, 2, 1, 3069])
  assert.equal(localVsCiSteps({ jobs: read.jobs, doc: read.doc, stepSeconds: undefined }), null, '收據沒有 stepSeconds = 量不到')
  // 本機只跑窄版的不拿去比整條(雲端 3540 秒那一步,本機窄版 60 秒 → 會讀成「本機快 59 倍」);整條自己有量到的照比
  const narrow = { job: 'slow', step: 'Gate', part: narrowPart('node gate.mjs'), seconds: 60, status: 'OK' }
  assert.equal(localVsCiSteps({ jobs: read.jobs, doc: read.doc, stepSeconds: [narrow] }).matched, 0)
  assert.equal(localVsCiSteps({ jobs: read.jobs, doc: read.doc, stepSeconds: [narrow, { job: 'slow', step: 'Gate', part: mergePointPart('node gate.mjs'), seconds: 3000, status: 'OK' }] }).steps[0].local, 3000)
  // 讀不到的幾種:還沒跑完 / 不是數字 / run 讀不到 / ci.yml 讀不到
  assert.match(readRunJobCost({ repository: 'o/r', runId: '7', githubBatch: batchFor({ id: 7, status: 'in_progress', head_sha: sha }), git: () => ({ ok: false }), readCiDocsAt: docs }).reason, /還沒跑完/)
  assert.match(readRunJobCost({ repository: 'o/r', runId: 'abc', githubBatch: () => { throw new Error('不該讀') } }).reason, /不是數字/)
  assert.match(readRunJobCost({ repository: 'o/r', runId: '8', githubBatch: batchFor({}), git: () => ({ ok: false }), readCiDocsAt: docs }).reason, /讀不到 run 8/)
  assert.match(readRunJobCost({ repository: 'o/r', runId: '7', githubBatch: batchFor({ id: 7, status: 'completed', head_sha: sha }), git: () => ({ ok: false }), readCiDocsAt: () => new Map() }).reason, /ci\.yml 讀不到/)
})

// ── BL-526:hook 延遲 ───────────────────────────────────────────────────────────────────────────────────────
const stopLine = (at, ms) => JSON.stringify({ type: 'system', subtype: 'stop_hook_summary', timestamp: at, hookInfos: [{ command: 'command hook 1', durationMs: 90 }, { command: 'command hook 2', durationMs: ms }, { command: 'callback' }] })
const transcript = (count, ms, from = '2026-12-15T06:00:00Z') => Array.from({ length: count }, (_, i) => stopLine(new Date(Date.parse(from) + i * 60_000).toISOString(), ms)).join('\n')
const BASELINE = { regressionRatio: 2, minSamples: 30, groups: { Stop: { p50Ms: 4900, p90Ms: 18100 } } }

test('BL-526 hook 延遲兩面:造一組變慢的對話紀錄 → 列到期;正常的不列;樣本不足 / 沒有紀錄 / 基準讀不到 → 儀器量不到', () => {
  const slow = hookLatencySamplesFromText(transcript(40, 40_000))
  const normal = hookLatencySamplesFromText(transcript(40, 3_000))
  const slowReading = hookLatencyReading({ baseline: BASELINE, ...slow })
  assert.deepEqual(slowReading.regressed.map((row) => row.group), ['Stop'], '變慢(p50 40 秒 > 4.9 秒 × 2)→ 到期')
  assert.deepEqual(governanceCostFindings({ hookLatency: slowReading }).map((item) => item.key), ['defense-health/hook-latency/Stop'])
  const normalReading = hookLatencyReading({ baseline: BASELINE, ...normal })
  assert.deepEqual(normalReading.regressed, [])
  assert.deepEqual(governanceCostFindings({ hookLatency: normalReading }), [], '正常的不列')
  assert.equal(normalReading.rows[0].p50, 3000, 'Stop 等待 = 各組並行取最慢(callback 不算)')
  const few = hookLatencyReading({ baseline: BASELINE, ...hookLatencySamplesFromText(transcript(5, 40_000)) })
  assert.deepEqual(few.regressed, [], '樣本不足不判變慢')
  assert.deepEqual(governanceCostFindings({ hookLatency: few }).map((item) => item.key), ['defense-health/unmeasured/hook-latency/Stop'], '也不當成沒變慢')
  assert.equal(hookLatencyReading({ baseline: BASELINE, samples: [] }).ok, false)
  assert.deepEqual(governanceCostFindings({ hookLatency: hookLatencyReading({ baseline: BASELINE, samples: [] }) }).map((item) => item.key), ['defense-health/unmeasured/hook-latency'])
  assert.equal(hookLatencyReading({ baseline: null, samples: slow.samples }).ok, false, '基準讀不到 = 量不到')
  assert.match(formatHookLatencyLines(slowReading).join('\n'), /🔴 hook 延遲.*Stop p50 40,000 \/ p90 40,000 ms.*變慢/)
  assert.match(governanceTimeText({ hookLatency: normalReading }), /每次 Stop 等 hook p50 3,000 \/ p90 3,000 ms\(40 次\)/)
})

test('BL-526 hookLatencySamplesFromText:有一組沒記 durationMs 的 Stop 不當成短(另計);附件只記有出聲的(biased);入口 fail-open 不算;窗外不算', () => {
  const text = [
    stopLine('2026-12-15T06:00:00Z', 2000),
    JSON.stringify({ type: 'system', subtype: 'stop_hook_summary', timestamp: '2026-12-15T06:01:00Z', hookInfos: [{ command: 'command hook 1', durationMs: 90 }, { command: 'command hook 2' }] }),
    JSON.stringify({ type: 'attachment', timestamp: '2026-12-15T06:02:00Z', attachment: { type: 'hook_success', hookName: 'PreToolUse:Bash', hookEvent: 'PreToolUse', command: 'command hook 4', durationMs: 700, stdout: 'ok' } }),
    JSON.stringify({ type: 'attachment', timestamp: '2026-12-15T06:03:00Z', attachment: { type: 'hook_success', hookName: 'PreToolUse:Bash', hookEvent: 'PreToolUse', command: 'command hook 4', durationMs: 9000, stderr: 'run-provider-hook fail-open: x' } }),
    JSON.stringify({ type: 'attachment', timestamp: '2026-12-15T06:00:00Z', attachment: { type: 'hook_blocking_error', hookName: 'Stop', hookEvent: 'Stop', command: 'command hook 2', durationMs: 2000, stderr: 'x' } }),
    stopLine('2026-12-01T00:00:00Z', 99_000),
    'not json "durationMs"',
  ].join('\n')
  const read = hookLatencySamplesFromText(text, { from: Date.parse('2026-12-14T00:00:00Z') })
  assert.equal(read.incompleteStops, 1)
  assert.deepEqual(read.samples.filter((sample) => sample.group === 'Stop').map((sample) => sample.ms), [2000])
  assert.deepEqual(read.samples.filter((sample) => sample.biased).map((sample) => [sample.group, sample.ms]), [['PreToolUse:Bash command hook 4', 700]], 'Stop 的附件不重收(summary 已記)')
  assert.deepEqual(read.samples.filter((sample) => sample.group === 'Stop command hook 2').map((sample) => sample.ms), [2000])
  assert.equal(claudeProjectTranscriptDir('/Users/alice/我的雲端硬碟/my-project/', '/h'), '/h/.claude/projects/-Users-alice--------my-project')
})

test('BL-526 readHookLatency:讀注入的資料夾;找不到對話紀錄資料夾 → 儀器量不到', () => {
  const dir = mkdtempSync(join(tmpdir(), 'hook-latency-'))
  try {
    const folder = '/fake/project'
    const projects = join(dir, '.claude', 'projects', '-fake-project')
    mkdirSync(join(projects, 'sub'), { recursive: true })
    writeFileSync(join(projects, 'a.jsonl'), transcript(20, 40_000))
    writeFileSync(join(projects, 'sub', 'b.jsonl'), transcript(20, 40_000, '2026-12-15T08:00:00Z'))
    const realFs = { existsSync, readdirSync, readFileSync, statSync }
    const reading = readHookLatency({ folders: [folder], readBaseline: () => ({ ...BASELINE, measuredFrom: '2026-12-14T00:00:00Z', windowDays: 7 }), now: new Date('2026-12-15T12:00:00Z'), fs: realFs, home: dir })
    assert.equal(reading.ok, true, JSON.stringify(reading))
    assert.equal(reading.rows[0].n, 40, '子資料夾(子代理)的紀錄也讀')
    assert.deepEqual(reading.regressed.map((row) => row.group), ['Stop'])
    const missing = readHookLatency({ folders: ['/no/such'], readBaseline: () => BASELINE, now: new Date('2026-12-15T12:00:00Z'), fs: realFs, home: dir })
    assert.equal(missing.ok, false)
    assert.match(missing.reason, /儀器量不到/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('BL-497 (1) hookDebtCounts:既有違規依 hook 分組;多一筆 cell → 那一支 +1;名單形狀不對 = 量不到,不當成 0', () => {
  const cells = { 'a.sh\tPreToolUse\tx.tsx': ['1'], 'b.sh\tPostToolUse\tx.tsx': ['1'], 'b.sh\tPostToolUse\ty.tsx': ['1'] }
  const before = hookDebtCounts({ cells })
  assert.deepEqual(before, { ok: true, total: 3, hooks: [{ hook: 'b.sh', count: 2 }, { hook: 'a.sh', count: 1 }] })
  const after = hookDebtCounts({ cells: { ...cells, 'a.sh\tPreToolUse\tz.tsx': ['1'] } })
  assert.equal(after.hooks.find((item) => item.hook === 'a.sh').count, 2, '造一筆 cell → 該支 +1')
  assert.equal(after.hooks.find((item) => item.hook === 'b.sh').count, 2, '別支不動')
  assert.match(formatHookDebtLines(before).join('\n'), /3 筆 —— b\.sh 2、a\.sh 1/)
  assert.match(formatHookDebtLines(hookDebtCounts({})).join('\n'), /量不到/)
  const real = hookDebtCounts(JSON.parse(readFileSync(HOOK_REPLAY_BASELINE_FILE, 'utf8')))
  assert.equal(real.total, JSON.parse(readFileSync(HOOK_REPLAY_BASELINE_FILE, 'utf8')).cellCount, '真的名單讀得到,總數 = 名單自己寫的 cellCount')
})

test('BL-744 handinsAwaitingReview:有草稿 + 交件報告、沒有核對報告 → 列出並附交件時間;有核對報告 / 已合回 / 還沒交件 → 不列', () => {
  const root = mkdtempSync(join(tmpdir(), 'handin-'))
  try {
    const put = (path) => { mkdirSync(join(root, 'tmp', path, '..'), { recursive: true }); writeFileSync(join(root, 'tmp', path), '{}') }
    for (const path of ['merge168/waiting/waiting.json', 'merge168/waiting/waiting-handin-report.md', 'merge168/reviewed/reviewed.json', 'merge168/reviewed/handin.md', 'merge168/reviewed/reviewed-review.md',
      'merge168/merged/merged.json', 'merge168/merged/handin.md', 'merge168/working/working.json', 'merge168/split/manifest.json', 'merge168/split/handin.md', 'other/x/x.json', 'other/x/handin.md']) put(path)
    const folders = readHandinFolders([root, join(root, 'no-tmp')])
    const ledger = { merges: [{ version: '1', packages: [{ name: 'merged' }] }] }
    const out = handinsAwaitingReview({ folders, ledger, version: '1' })
    assert.deepEqual(out.waiting.map((item) => item.name), ['waiting'])
    assert.equal(out.waiting[0].handedInAt, new Date(Math.max(statSync(join(root, 'tmp/merge168/waiting/waiting.json')).mtimeMs, statSync(join(root, 'tmp/merge168/waiting/waiting-handin-report.md')).mtimeMs)).toISOString())
    assert.match(formatHandinLines(out).join('\n'), /1 個.*waiting\(.+ 交件\)/)
    assert.deepEqual(handinsAwaitingReview({ folders, ledger: { merges: [{ version: '0', packages: [{ name: 'merged' }] }] }, version: '1' }).waiting.map((item) => item.name).sort(), ['merged', 'waiting'], '上一版同名的包不算已合回')
    assert.deepEqual(formatHandinLines({ ok: true, waiting: [] }), [], '沒有就不出聲')
    assert.match(formatHandinLines({ ok: false, reason: 'x' }).join(''), /量不到/)
    assert.match(formatHandinLines(handinsAwaitingReview({ folders: readHandinFolders([join(root, 'no-tmp')]), ledger, version: '1' })).join(''), /量不到/, '一個交件夾都沒看到(各包在分開的副本)→ 量不到,不是沒有包在等')
  } finally { rmSync(root, { recursive: true, force: true }) }
})
test('BL-501 寫入前 hook 擋下帳:同一份紀錄記兩次只算一次;只回文字 / 過半重送要點名;零紀錄的動作守門不得當退場理由;讀不到 = 量不到', () => {
  const row = (over) => ({ blocks: 0, retried: 0, switched: 0, acted: 0, rewordOnly: 0, noReply: 0, fresh: 0, ...over })
  const coordinator = (until, table) => ({ session: 's1', since: null, until, preToolStops: table })
  const merges = [
    { id: 'm1', version: 'v1', at: '2026-01-01T00:00:00Z', coordinator: coordinator('2026-01-01T00:00:00Z', { check_a: row({ blocks: 2, acted: 2 }) }), packages: [] },
    // 同一份紀錄從頭再記一次:只加多出來的那一次
    { id: 'm2', version: 'v1', at: '2026-01-02T00:00:00Z', coordinator: coordinator('2026-01-02T00:00:00Z', { check_a: row({ blocks: 3, acted: 3 }), check_words: row({ blocks: 2, rewordOnly: 1, noReply: 1 }) }), packages: [
      { name: 'p', agents: ['x1'], preToolStops: { check_again: row({ blocks: 3, retried: 2, acted: 1 }) } },
      { name: 'q', agents: [], preToolStops: { check_a: row({ blocks: 9, acted: 9 }) } }, // 判不出是哪一份紀錄 → 不加,只數筆數
    ] },
  ]
  const reading = preToolStopReading({ merges, registered: ['check_a.sh', 'check_again.sh', 'check_words.sh', 'check_guard.sh', 'check_content.sh'], guards: ['check_a.sh', 'check_guard.sh', 'stop_x.sh'] })
  assert.deepEqual(reading.rows.map((r) => [r.hook, r.blocks, r.verdict, r.guard]).sort(), [['check_a', 3, 'acted', true], ['check_again', 3, 'retried', false], ['check_words', 2, 'words', false]])
  assert.equal(reading.skipped, 1)
  assert.deepEqual(reading.floor, [], '每一段都讀到 → 不標下限')
  assert.doesNotMatch(formatPreToolStopLine(reading), /下限/)
  // 有一段沒讀到(BL-338):整筆沒有對話紀錄的合回點、從中途讀起的那一筆 → 次數標下限並點名,跟結束前檢查同一套判斷;別版的不標
  const partial = preToolStopReading({ merges: [...merges, { id: 'm3', version: 'v1', at: '2026-01-03T00:00:00Z', packages: [], unmeasured: { transcript: '那份對話紀錄不在這台' } }, { id: 'm4', version: 'v1', at: '2026-01-04T00:00:00Z', coordinator: { ...coordinator('2026-01-04T00:00:00Z', {}), session: 's2', since: '2026-01-03T12:00:00Z' }, packages: [] }, { id: 'm5', version: 'v2', at: '2026-01-05T00:00:00Z', packages: [], unmeasured: { transcript: '那份對話紀錄不在這台' } }], registered: [], guards: [] })
  assert.deepEqual([...partial.floor].sort(), ['m3', 'm4'])
  assert.match(formatPreToolStopLine(partial), /次數是下限:合回點 m4、m3 有一段沒讀到/)
  assert.deepEqual(reading.silent, { guards: ['check_guard'], others: ['check_content'] })
  const line = formatPreToolStopLine(reading)
  assert.match(line, /check_words 2 次.*判改判或降成提醒/)
  assert.match(line, /動作守門 1 支\(沒有 CI 那一份,不得據以退場\):check_guard/)
  assert.match(formatPreToolStopLine(preToolStopReading({ merges: null, registered: [], guards: [] })), /量不到/)
  assert.match(formatPreToolStopLine(preToolStopReading({ merges: [{ id: 'old', version: 'v0', packages: [] }], registered: [], guards: [] })), /沒有任何一筆帶 preToolStops/)
})

test('BL-279 GitHub 端保護設定每輪唯讀讀回:讀到相同 / 不同 / 讀不到三種;讀不到不當成相同,也不影響別的 repo', () => {
  const calls = []
  const batch = (paths) => { calls.push(paths); return paths.map((path) => (path.includes('/o/b/actions') ? { ok: false, code: 403, text: '' } : { ok: true, code: 200, text: path.includes('/rulesets?') ? '[{"id":7}]' : '{"id":7}' })) }
  const observe = ({ repository, ghJson }) => {
    ghJson(['api', `/repos/${repository}/actions/permissions/workflow`])
    assert.equal(ghJson(['api', `/repos/${repository}/rulesets/7`]).id, 7)
    return { ok: repository !== 'o/c', failures: repository === 'o/c' ? ['missing managed branch ruleset:fleet/x'] : [] }
  }
  const rows = readBranchProtections({ repositories: ['o/a', 'o/b', 'o/c'], integrations: ['app'], batch, observe })
  assert.deepEqual(rows.map((row) => row.ok), [true, null, false])
  assert.match(rows[1].reason, /HTTP 403/)
  assert.equal(calls.length, 2, '兩批平行讀完,判定時不再逐支打')
  const text = formatDefenseHealthLines({ protections: rows }).join('\n')
  assert.match(text, /量不到.*o\/b/)
  assert.match(text, /🔴 o\/c .*fleet\/x/)
  assert.match(formatDefenseHealthLines({ protections: [rows[0]] }).join('\n'), /1 個 repo 都跟登記的相同/)
})

// 合成的待辦編號(拼出來的,不進「指向不存在的項」)
const NO = 'BL-'
test('G-09 這一版走到哪(兩面):各段數量、卡在哪、最久三包、推估從既有資料算;讀不到 = 量不到', () => {
  const version = '0.1.0-beta.168'
  const item = (id, over = {}) => ({ id, status: 'open', orderReason: `排 ${version}`, source: [{ date: '2026-12-10' }], ...over })
  const done = Array.from({ length: 10 }, (_, i) => ({ id: `${NO}8${i}`, status: 'done', doneRef: version }))
  const items = [item(`${NO}901`), item(`${NO}902`, { askUser: true, source: [{ date: '2026-12-01' }] }), item(`${NO}903`, { orderReason: '排 0.1.0-beta.169' }), ...done]
  const pkg = (name, wallMinutes, requiredFixes) => ({ name, wallMinutes, requiredFixes })
  const ledger = { merges: [
    { id: 'm1', version, packages: [pkg('a', 600, null), pkg('b', 60, 1)], ci: { rounds: 2, firstReadback: 'failure' }, ciCost: { after: { wallMinutes: 30 } } },
    { id: 'm2', version, packages: [pkg('a', null, 3), pkg('c', null, null)], ci: { rounds: null, firstReadback: 'success', roundsRead: { state: 'pending' } } },
  ] }
  const read = (over = {}) => versionProgress({ version, backlogItems: items, ledger, releasedAt: '2026-12-15T00:00:00Z', now: new Date('2026-12-20T00:00:00Z'), ...over })
  const progress = read()
  assert.deepEqual(progress.stages, { implement: 1, review: 1, ci: 1, user: 1 }, 'a 後來核對過、c 沒有;排別版的那一項不算')
  assert.equal(progress.at, 'implement')
  assert.deepEqual([progress.days, progress.open, progress.done, progress.etaDays], [5, 2, 10, 1])
  assert.deepEqual(progress.asked, { medianDays: 14.5, oldest: { id: `${NO}902`, on: '2026-12-01', days: 19 }, undated: 0 })
  assert.deepEqual([progress.slowest.map((x) => x.name), progress.untimed], [['a', 'b'], 1], '後一筆沒量到時間 → 沿用前一筆,不丟掉')
  assert.deepEqual(progress.ci, { merges: 2, waitHours: 1, cancelled: 0, unmeasured: 1 })
  const cut = read({ ledger: { merges: [ledger.merges[0], { ...ledger.merges[1], ci: { rounds: null, firstReadback: 'failure', roundsRead: { state: 'cancelled' } } }] } })
  assert.deepEqual([cut.ci.cancelled, cut.ci.unmeasured, cut.stages.ci], [1, 0, 0], '被取消的單獨一欄,不混進量不到')
  // 對照:實作做完就往後一段;全結了 = 可以收尾
  assert.equal(read({ backlogItems: [items[1], ...done] }).at, 'review')
  assert.equal(read({ backlogItems: [items[1], ...done], ledger: { merges: [ledger.merges[0]].map((m) => ({ ...m, packages: [pkg('a', 1, 0)] })) } }).at, 'user')
  assert.equal(read({ backlogItems: done, ledger: { merges: [] } }).at, null)
  assert.equal(read({ ciRedUnread: { state: 'green' } }).stages.ci, 0, '帳本還沒收、但最新一次推送已讀到終局 = 不在等 CI')
  assert.match(formatVersionProgressLines(progress).join('\n'), new RegExp(`現在卡在等實作.*等使用者 1 項:${NO}902`))
  assert.match(formatVersionProgressLines(read({ releasedAt: null })).join('\n'), /第 量不到 天[\s\S]*還要約 量不到/)
  assert.match(formatVersionProgressLines(read({ backlogItems: null })).join('\n'), /走到哪:量不到/)
})

test('BL-313 交付節奏(兩面):兩版並排;取消不進分母;壓成一筆的不當成 1 個;讀不到標籤寫量不到、不當 0', () => {
  const version = '0.1.0-beta.90'
  const replies = {
    'rev-list --count v0.1.0-beta.89..HEAD': '40', 'rev-list --count --no-merges v0.1.0-beta.89..HEAD': '30', 'log --format=%s v0.1.0-beta.89..HEAD': Array(40).fill('fix: 對齊').join('\n'),
    'rev-list --count v0.1.0-beta.88..v0.1.0-beta.89': '1', 'rev-list --count --no-merges v0.1.0-beta.88..v0.1.0-beta.89': '1', 'log --format=%s v0.1.0-beta.88..v0.1.0-beta.89': '0.1.0-beta.89 (#12)',
    'log -1 --format=%cI v0.1.0-beta.89': '2026-12-15T00:00:00Z', 'log -1 --format=%cI v0.1.0-beta.88': '2026-12-13T12:00:00Z', 'log -1 --format=%cI v0.1.0-beta.90': '2026-12-18T00:00:00Z',
    'rev-list --count v0.1.0-beta.89..v0.1.0-beta.90': '2', 'rev-list --count --no-merges v0.1.0-beta.89..v0.1.0-beta.90': '2', 'log --format=%s v0.1.0-beta.89..v0.1.0-beta.90': 'a (#13)\nb',
  }
  const git = (args) => (args.join(' ') in replies ? { ok: true, stdout: `${replies[args.join(' ')]}\n` } : { ok: false })
  const tags = (...names) => names.map((n) => ({ version: `0.1.0-beta.${n}` }))
  const item = (id, kind, doneRef, date) => ({ id, kind, status: 'done', doneRef, source: [{ date }] })
  const backlogItems = [item('u1', 'user-directed', version, '2026-12-10'), item('u2', 'user-decision', version, '2026-12-18'), item('e1', 'engineering', version, '2026-01-01'), item('u0', 'user-directed', '0.1.0-beta.89', '2026-12-14')]
  const merge = (firstReadback, v = version) => ({ version: v, packages: [], ci: { firstReadback } })
  const ledger = { merges: [merge('success'), merge('failure'), merge('failure'), merge('cancelled'), merge(null)] }
  const read = (list) => versionProgress({ version, backlogItems, ledger, releasedAt: null, spans: readReleaseCadence({ git, tags: list, version }), now: new Date('2026-12-20T00:00:00Z') })
  const { current, previous } = read(tags(88, 89)).cadence
  assert.deepEqual([current.commits, current.noMerges, current.days, current.released, current.squashed], [40, 30, 5, false, false])
  assert.deepEqual(current.firstRead, { green: 1, judged: 3, percent: 33, cancelled: 1, unread: 1 })
  assert.deepEqual(current.lead, { items: 2, medianDays: 6, longest: { id: 'u1', days: 10 }, undated: 0 }, '工程項不算')
  assert.deepEqual([previous.days, previous.squashed, previous.lead.medianDays], [1.5, true, 1])
  const text = formatVersionProgressLines(read(tags(88, 89))).join('\n')
  assert.match(text, /累積 commit 40 個\(扣掉合併 30\),上一版 0\.1\.0-beta\.89 比不了\(合進主線時壓成 1 筆\)/)
  assert.match(text, /第一次讀回就綠 1 ÷ 3 = 33%,另取消 1,沒讀回 1,上一版 0\.1\.0-beta\.89 沒有紀錄/)
  // 發布之後改用兩版標籤的時間差,天數不再跟著今天長
  const after = read(tags(88, 89, 90)).cadence.current
  assert.deepEqual([after.released, after.days, after.commits, after.squashed, after.lead.longest.days], [true, 3, 2, false, 8])
  // 有標籤但 git 讀不到:量不到,不是 0
  const broken = readReleaseCadence({ git: () => ({ ok: false }), tags: tags(88, 89), version }).current
  assert.deepEqual([broken.commits, broken.noMerges, broken.since], [null, null, null])
  assert.match(broken.reason, /git 讀不到/)
  // 對照:沒有標籤(淺複製)
  const none = read([])
  assert.deepEqual([none.cadence.current.commits, none.cadence.current.days, none.cadence.previous], [null, null, null])
  assert.match(formatVersionProgressLines(none).join('\n'), /累積 commit 量不到\(讀不到前一版的標籤[^)]*\),上一版 沒有紀錄;距前一版 量不到/)
})

test('G-05 沒載入 hook 要講出來(兩面):起點沒掛 = 沒載入;跑過結束前檢查 = 有載入;證據不足 = 量不到;舊筆只在四個條件都成立時推定', () => {
  assert.deepEqual([hookLoadState({ start: false, stopRuns: 0 }), hookLoadState({ start: true, stopRuns: 0 }), hookLoadState({ start: null, stopRuns: 2 }), hookLoadState({})], ['absent', 'unknown', 'loaded', 'unknown'])
  const old = { id: 'm1', version: 'v', coordinator: { stops: {} }, contextCost: { toolCalls: 9, hookContext: { chars: 0 }, hookLatency: { byEvent: { SessionStart: {} } } } }
  assert.equal(hookLoadOf(old), 'absent')
  assert.equal(hookLoadOf({ ...old, contextCost: { ...old.contextCost, hookContext: { chars: 5 } } }), 'unknown')
  assert.equal(hookLoadOf({ ...old, coordinator: { stops: { M10: { blocks: 1 } } } }), 'unknown')
  assert.equal(hookLoadOf({ ...old, contextCost: { ...old.contextCost, hookLoad: { start: true, stopRuns: 3 } } }), 'loaded')
  assert.equal(hookLoadOf({ id: 'x' }), 'unknown')
  assert.match(formatHookLoadLines([old, { ...old, version: 'w' }], 'v').join(''), /沒載入 hook 的合回點 1 筆\(m1\)/)
  assert.deepEqual(formatHookLoadLines([{ ...old, contextCost: null }], 'v'), [])
  // 擋下帳:那一段的 0 次不得讀成沒犯
  const stops = { M10: { blocks: 2, amended: 2, acted: 0, rewordOnly: 0, noReply: 0, fresh: 1 } }
  const seen = { id: 'm0', version: 'v', at: '2026-12-01T00:00:00Z', coordinator: { session: 's0', stops, tokens: {} }, packages: [] }
  assert.match(versionStops([seen, old].map((m) => ({ packages: [], ...m })), countLedgerReadings([seen, { packages: [], ...old }]), 'v').M10.unmeasured ?? '', /m1 的工作階段沒載入 hook/)
  const dir = mkdtempSync(join(tmpdir(), 'hook-load-'))
  try {
    assert.equal(startLoadsHooks(dir), false)
    mkdirSync(join(dir, '.claude/projects/p'), { recursive: true })
    writeFileSync(join(dir, '.claude/settings.json'), '{"hooks":{"Stop":[{"command":"node run-provider-hook.mjs"}]}}')
    assert.equal(startLoadsHooks(dir), true)
    assert.equal(startLoadsHooks(join(dir, 'gone')), null)
    writeFileSync(join(dir, '.claude/projects/p/s1.jsonl'), '{}\n')
    assert.equal(currentSessionFile({ env: { CLAUDE_CODE_SESSION_ID: 's1' }, home: dir }), join(dir, '.claude/projects/p/s1.jsonl'))
    assert.equal(currentSessionFile({ env: {}, home: dir }), null)
  } finally { rmSync(dir, { recursive: true, force: true }) }
  const latency = (session) => formatHookLatencyLines({ ok: false, reason: 'x', session }).join('\n')
  assert.match(latency({ state: 'absent', stopRuns: 0 }), /這個工作階段沒載入本 repo 的 hook/)
  assert.match(latency({ state: 'loaded', stopRuns: 2 }), /有載入本 repo 的 hook/)
  assert.match(latency(null), /量不到\(找不到/)
})

test('hook 延遲這台量不到 → 改列合回點帳本的讀數並寫明來源;不當成量到(兩面)', () => {
  const at = (id, byEvent) => ({ id, at: '2026-12-29T00:00:00Z', contextCost: { hookLatency: { calls: 9, p50Ms: 1, p90Ms: 2, byEvent } } })
  const ledger = ledgerHookLatency({ merges: [at('m1', { Stop: { calls: 40, p50Ms: 5000, p90Ms: 9000 }, SessionStart: { calls: 4, p50Ms: 7, p90Ms: 9 } }), at('m2', { SessionStart: { calls: 10, p50Ms: 8, p90Ms: 13 } }), { id: 'm3', contextCost: null }] })
  assert.deepEqual(ledger.map((row) => [row.event, row.p90, row.n, row.from]), [['Stop', 9000, 40, 'm1'], ['SessionStart', 13, 10, 'm2']], '每個事件取最近一次')
  assert.equal(ledgerHookLatency({ merges: [{ id: 'm3', contextCost: null }] }), null)
  const env = { CLAUDE_CODE_SESSION_ID: 'none' }
  const printed = formatHookLatencyLines({ ok: false, reason: 'x', ledger, session: null }).join('\n')
  assert.match(printed, /儀器量不到\(x\)[\s\S]*來源 = governance\/merge-points\/ledger\.json[\s\S]*Stop p50 5,000 \/ p90 9,000 ms\(40 次,m1\)/)
  assert.doesNotMatch(formatHookLatencyLines({ ok: false, reason: 'x', session: null }).join('\n'), /帳本/, '帳本也沒有 = 照舊只寫量不到')
  assert.deepEqual(governanceCostFindings({ hookLatency: { ok: false, reason: 'x', ledger } }).map((item) => item.key), ['defense-health/unmeasured/hook-latency'], '發現照列,沒有放寬')
  const read = readLocalHookLatency({ env, now: new Date('2099-01-01T00:00:00Z'), readLedger: () => ({ merges: [at('m1', { Stop: { calls: 1, p50Ms: 1, p90Ms: 1 } })] }) })
  assert.deepEqual([read.ok, read.ledger?.[0].from], [false, 'm1'], '真的那支讀法接到帳本')
})

test('G-33 AI 推導的設計決定印得出是哪一個;只有個數的舊列 = 列出包名,不說成沒有', () => {
  const rows = (basis) => alignmentRowLines(alignmentReadings({ version: 'v', backlogItems: [{ id: `${NO}901`, status: 'open' }], ledger: { alignments: [{ version: 'v', packages: [{ pkg: 'p', basis }] }] } }).table.rows).at(-1)
  assert.match(rows({ a: 0, b: 0, c: 1, derived: [{ decision: '間距取 8', item: `${NO}901` }] }), new RegExp(`1 個有記是哪一個\\(p「間距取 8」→${NO}901 open\\)、只存個數的舊列 0 包`))
  assert.match(rows({ a: 0, b: 0, c: 1 }), /0 個有記是哪一個、只存個數的舊列 1 包\(p\)$/)
  // 查過、補不回來的要跟沒記的分開印,個數照印、不當成 0;空白理由 = 沒記;有 derived 就不看理由
  assert.match(rows({ a: 0, b: 0, c: 3, derivedUnmeasured: '草稿沒留下' }), /0 個有記是哪一個、只存個數的舊列 0 包、1 包共 3 個查過、補不回來是哪幾個\(草稿沒留下:p\)$/)
  assert.match(rows({ a: 0, b: 0, c: 1, derivedUnmeasured: ' ' }), /只存個數的舊列 1 包\(p\)$/)
  assert.doesNotMatch(rows({ a: 0, b: 0, c: 1, derived: [{ decision: '間距取 8', item: null }], derivedUnmeasured: '草稿沒留下' }), /補不回來/)
})

test('BL-862 AI 推的畫面還沒給使用者看過:逐件列、說停在哪與怎麼清;不是 0 → 合併前停,點名也不放行;清到 0 才放行', () => {
  const derived = (...rows) => ({ pkg: 'p', at: '2026-01-01', basis: { c: rows.length, derived: rows.map(([decision, shown]) => ({ decision, item: `${NO}901`, ...(shown ? { shown } : {}) })) } })
  const seen = (row, at = '2026-01-02') => ({ pkg: 'q', at, basis: { c: 0 }, derivedShown: [{ pkg: 'p', ...row }] })
  const healthOf = (packages) => fullHealth({ alignment: alignmentReadings({ version: 'v', backlogItems: [], ledger: { alignments: [{ version: 'v', packages }] } }) })
  const linesOf = (packages) => { const health = healthOf(packages); return formatDefenseHealthLines({ ...health, findings: defenseFindings(health, items) }).join('\n') }
  const key = 'defense-health/derived-shown/v'
  const waiting = derived(['分隔線撐滿', '還沒:頁首的線變長'], ['存檔的格式', '看不到:只改內部格式'], ['按鈕變矮', '看過:第 2 張圖'])
  assert.match(linesOf([waiting]), /🚫 AI 推的畫面,還沒給使用者看過:1 件 —— 現在不能發版\(看過 1 件、畫面看不出來 1 件\)\n +1\. 分隔線撐滿 —— 頁首的線變長\(包 p,.*901\)\n +停在哪:合併前.*\n +怎麼清:.*derivedShown/)
  for (const named of [items, [...items, { id: 'BL-9', status: 'open', evidence: [key] }]]) assert.deepEqual(stopOf(healthOf([waiting]), named).findings.map((item) => item.key), [key], '還有一件沒看過 → 停;未結待辦點名也照停')
  // 沒寫 shown 的不當成看不到
  assert.match(linesOf([derived(['舊草稿的決定'])]), /:0 件,另有 1 件沒寫看不看得到 —— 現在不能發版/)
  assert.equal(stopOf(healthOf([derived(['舊草稿的決定'])])).stop, true)
  // 看過要帶原話才算清掉
  const row = { decision: '分隔線撐滿', shown: '看過:頁首那張圖' }
  assert.equal(stopOf(healthOf([waiting, seen(row)])).stop, true, '改寫成看過沒帶原話 → 照停')
  assert.equal(stopOf(healthOf([waiting, seen({ ...row, quote: '可以' })])).stop, false, '帶原話 → 放行')
  assert.match(linesOf([waiting, seen({ ...row, quote: '可以' })]), /ⓘ AI 推的畫面,還沒給使用者看過:0 件\(只算登記過的;看過 2 件、畫面看不出來 1 件\)/)
  // 只存個數的舊包照印,不說成 0 件都看過
  assert.match(linesOf([{ pkg: 'old', basis: { c: 2 } }]), /0 件\(.*另有 1 個舊包只存了個數,認不出是哪幾個\)/)
  // 查過、補不回來的分開印,而且說清楚那幾個有沒有沒看過的畫面量不到
  const lost = (pkg, c, derivedUnmeasured) => ({ pkg, basis: { c, derivedUnmeasured } })
  const both = linesOf([{ pkg: 'old', basis: { c: 2 } }, lost('x', 1, '草稿沒留下'), lost('y', 3, '草稿沒留下'), lost('z', 1, '草稿對不上')])
  assert.match(both, /另有 1 個舊包只存了個數,認不出是哪幾個;另有 3 包共 5 個查過、補不回來是哪幾個\(草稿沒留下:x、y;草稿對不上:z\),裡面有沒有還沒看過的畫面量不到\)/)
  assert.doesNotMatch(linesOf([lost('x', 1, '草稿沒留下')]), /認不出是哪幾個/)
})

test('規格新寫的 AI 推導沒有登記:逐句列、合併前停、點名也不放行;ref 寫到那一行就放行;原本就有的不算新;讀不到 = 量不到', () => {
  const spec = 'packages/design-system/src/components/X/x.spec.md'
  const diffOf = (added, removed = []) => ['--- a/' + spec, '+++ b/' + spec, '@@ -1 +1 @@', ...removed.map((line) => '-' + line), ...added.map((line) => '+' + line)].join('\n')
  const healthOf = (derivedDiff, ...refs) => fullHealth({ alignment: alignmentReadings({ version: 'v', backlogItems: [], derivedDiff, ledger: { alignments: [{ version: 'v', packages: [{ pkg: 'p', at: '2026-01-01', basis: { c: 0, derived: [] }, derivedShown: refs.map((ref, i) => ({ decision: `決定 ${i}`, shown: '看不到:只有讀屏聽得到', ref })) }] }] } }) })
  const keysOf = (health, named = items) => stopOf(health, named).findings.map((item) => item.key)
  const linesOf = (health) => formatDefenseHealthLines({ ...health, findings: defenseFindings(health, items) }).join('\n')
  const key = 'defense-health/derived-lines/v'
  const one = '- 連點「刪除」只算一下【AI 推導 2026-01-02】。閘 `x.mjs`。'
  const missing = healthOf(diffOf([one, '- 沒有標記的句子。']))
  for (const named of [items, [...items, { id: 'BL-9', status: 'open', evidence: [key] }]]) assert.deepEqual(keysOf(missing, named), [key], '沒登記 → 停;未結待辦點名也照停')
  assert.match(linesOf(missing), /沒有登記使用者看過沒有:1 句 —— 現在不能發版\n +- packages.*x\.spec\.md:.*只算一下/)
  assert.match(linesOf(missing), /還沒給使用者看過:0 件\(只算登記過的;/)
  // 登記到那一行(引文裡有「」也認)→ 放行;寫到別的檔、別的句子 → 照停
  const done = healthOf(diffOf([one]), `${spec} 「連點「刪除」只算一下」`)
  assert.deepEqual(keysOf(done), [])
  assert.match(linesOf(done), /還沒給使用者看過:0 件/)
  for (const ref of [`${spec} 「另外一句完全不同的話」`, 'packages/design-system/src/components/Y/y.spec.md 「連點「刪除」只算一下」', spec]) assert.deepEqual(keysOf(healthOf(diffOf([one]), ref)), [key], ref)
  // 逐句看:同一行登記了哪一句就只清哪一句,別句多一段引文、舊句的錨點都抵不掉它;標記寫在句號後面、AI 判斷也算
  const two = '- 關掉後焦點留在原處。【AI 判斷】另外一種情形是接到下一列【AI 推導】。'
  const [first, second] = [`${spec} 「關掉後焦點留在原處」`, `${spec} 「另外一種情形是接到下一列」`]
  assert.deepEqual(keysOf(healthOf(diffOf([two]), first, `${spec} 「關掉後焦點留在原處。【AI 判斷】」`)), [key])
  assert.deepEqual(keysOf(healthOf(diffOf([two], ['- 關掉後焦點留在原處。【AI 判斷】']), first)), [key], '舊句登記過,同一行再加一句')
  assert.deepEqual(keysOf(healthOf(diffOf([two]), `${first}、${second}`)), [])
  // 標記的其他寫法:括號、標記裡前後有別的字、沒有空白、兩個標記中間沒有句號、標記自己佔表格一格、標記寫在條目開頭
  const countOf = (added, removed = [], ...refs) => healthOf(diffOf(added, removed), ...refs).alignment.unregistered.length
  for (const mark of ['【AI推導】', '(AI 推導:見下)', '(AI 判斷)', '【分界為 AI 推導 2026-01-02】', '【這句判準是 AI 推導】']) assert.equal(countOf([`- 關掉後焦點留在原處${mark}。`]), 1, mark)
  assert.equal(countOf(['- 關掉後焦點留在原處【AI 推導】,刪掉的那一列接到下一列【AI 推導】。'], [], first), 1)
  assert.equal(countOf(['| 雙擊 | 只算一次 |【AI 推導】|'], ['| 拖曳 | 取消 |【AI 推導】|']), 1)
  assert.equal(countOf(['- 【AI 推導】拖到一半按 Esc 就取消。'], ['- 【AI 推導】拖到一半按 Esc 就送出。']), 1)
  assert.equal(countOf(['- 【AI 推導】拖到一半按 Esc 就取消。'], [], `${spec} 「拖到一半按 Esc 就取消」`), 0)
  // 這一版還沒有合回過任何一包(沒有表)→ 照列、照停
  const bare = fullHealth({ alignment: alignmentReadings({ version: 'v', backlogItems: [], derivedDiff: diffOf([one]), ledger: { alignments: [], merges: [] } }) })
  assert.deepEqual([bare.alignment.table, keysOf(bare)], [null, [key]])
  assert.match(linesOf(bare), /沒有登記使用者看過沒有:1 句/)
  // 那一句原本就有,只改了同一行別的句子,或整句搬到別處 → 不算新的;那一句自己改了 → 算
  assert.deepEqual(keysOf(healthOf(diffOf(['- 連點「刪除」只算一下【AI 推導 2026-01-02】。閘 `y.mjs`。'], [one]))), [])
  assert.deepEqual(keysOf(healthOf(diffOf(['- 連點「刪除」算兩下【AI 推導 2026-01-02】。閘 `x.mjs`。'], [one]))), [key])
  const blind = healthOf(null)
  assert.deepEqual(keysOf(blind), ['defense-health/unmeasured/derived-lines/v'])
  assert.match(linesOf(blind), /讀不到,不知道有沒有漏登/)
})

test('起算點:在這條分支上、還沒併進 main 才用;否則從跟 main 分開的地方;git 讀不到 = null', () => {
  const ask = (ancestorOf, ok = true) => { const seen = []; const text = readDerivedLinesDiff((args) => { if (args[0] === 'merge-base') return { ok: ancestorOf.includes(args.at(-1)) }; seen.push(args); return { ok, stdout: 'x' } }); return [text, seen[0].slice(seen[0].indexOf('--no-color') + 1, seen[0].indexOf('--')).length] }
  assert.deepEqual(ask(['HEAD']), ['x', 2])
  assert.deepEqual([ask([]), ask(['HEAD', 'origin/main'])], [['x', 1], ['x', 1]])
  assert.equal(ask(['HEAD'], false)[0], null)
})

test('凍結名單同一個長度第二次出現要重新點名(G-26):main 上早就有的點名不算', () => {
  const key = 'defense-health/list-growth/gaps/24'
  const named = (...evidence) => [{ id: 'BL-9', status: 'open', evidence }]
  const grown = (baseItems) => fullHealth({ frozenLists: [{ ok: true, file: 'f.json', grew: [{ file: 'f.json', list: 'gaps', before: 23, now: 24 }] }], listNamings: { baseItems, version: '0.1.0-beta.168' } })
  assert.equal(stopOf(grown([]), [...items, ...named(key)]).stop, false, '第一次:這條分支點名 → 過')
  assert.deepEqual(stopOf(grown(named(key)), [...items, ...named(key)]).findings.map((item) => item.key), [`${key}/0.1.0-beta.168`], '第二次:main 上的舊點名蓋不住 → 停')
  assert.equal(stopOf(grown(named(key)), [...items, ...named(key, `${key}/0.1.0-beta.168`)]).stop, false, '帶版號重新點名 → 過')
})

test('G-22 這一版的次數(兩面):算出來、手填、取消、還沒收、量不到各自數;退回重做沒記過 = 量不到,不印 0 次', () => {
  const version = '0.1.0-beta.90'
  const merge = (ci, packages = [{}], v = version) => ({ version: v, ci, packages })
  const merges = [
    merge({ rounds: 2, roundsRead: { state: 'measured', green: true, earlier: [{ attempts: 1 }, { attempts: 2 }] } }, [{ returns: 1 }, { returns: 0 }]),
    merge({ rounds: 1, roundsRead: { state: 'measured', green: false } }, [{ returns: null, returnsUnmeasured: '草稿沒寫' }]),
    merge({ rounds: 3 }), merge({ rounds: null, roundsRead: { state: 'cancelled', earlier: [] } }), merge({ rounds: null, roundsRead: { state: 'pending' } }),
    merge({ rounds: null, roundsRead: { state: 'unmeasured' } }), merge({ rounds: null }), merge({ rounds: 9 }, [{ returns: 9 }], '0.1.0-beta.89'),
  ]
  const counts = mergePointCounts(merges, version)
  assert.deepEqual(counts.rounds, { read: 2, sum: 3, green: 1, notGreen: 1, earlier: 3, earlierBlind: 1, hand: 1, handSum: 3, cancelled: 1, pending: 1, unmeasured: 2 })
  assert.deepEqual(counts.returns, { packages: 2, sum: 1, unmeasured: 6 })
  assert.match(formatMergePointCounts(counts).join(''), /量不到 2 筆;退回重做:2 包次量到、共 1 次、量不到 6 包次/)
  assert.match(formatMergePointCounts(mergePointCounts([merge({ rounds: 1 })], version)).join(''), /退回重做:量不到\(沒有一包記過\)、量不到 1 包次/)
})

test('G-09 有沒有趕上說好的時間(兩面):趕上 / 晚了 / 還沒到 / 過了還沒做完;改期不讓舊的那次消失;沒紀錄 = 量不到', () => {
  const version = '0.1.0-beta.90'
  const row = (id, to, doneAt = null, v = version) => ({ version: v, id, what: `事情 ${id}`, due: { from: to, to }, doneAt })
  const now = new Date('2026-12-23T00:00:00Z')
  const read = (promises) => promiseReadings({ promises, version, now })
  assert.deepEqual(read([row('a', '2026-12-22T10:00Z', '2026-12-22T10:00Z'), row('b', '2026-12-24T00:00Z')]), { total: 2, moved: 0, kept: 1, waiting: 1, late: [], notice: [] })
  const moved = read([row('a', '2026-12-22T10:00Z'), row('a', '2026-12-22T12:00Z', '2026-12-22T11:30Z')])
  assert.deepEqual([moved.total, moved.moved, moved.kept, moved.late.map((item) => [item.minutes, item.done])], [2, 1, 1, [[90, true]]], '第一次說的照它自己的時間判:晚 90 分;改期後那次趕上')
  assert.deepEqual(read([row('a', '2026-12-22T22:00Z')]).late.map((item) => [item.minutes, item.done]), [[120, false]], '過了還沒做完 = 晚了,算到現在')
  assert.equal(read(undefined), null)
  assert.equal(read([row('a', '2026-12-22T10:00Z', '2026-12-22T09:00Z', '0.1.0-beta.89')]), null, '別版的不算')
  const line = (promises) => formatVersionProgressLines(versionProgress({ version, backlogItems: [], ledger: { merges: [], promises }, releasedAt: null, now })).find((text) => text.includes('說好的時間'))
  assert.match(line(undefined), /說好的時間:量不到/)
  assert.doesNotMatch(line(undefined), /趕上/)
  assert.match(line([row('a', '2026-12-22T22:00Z')]), /說好 1 次\(其中改期 0 次\)、趕上 0 次、晚了 1 次\(事情 a 晚 2 小時,帳本沒記做完\)、還沒到 0 次/)
})

test('G-09 說好的時間快到了或過了就提醒先告訴使用者(兩面):不到 20 分 / 過了還沒做完 → 點名;還早 / 做完了 / 記了新時間 → 不出聲;精簡輸出也看得到', () => {
  const version = '0.1.0-beta.90'
  const row = (id, to, doneAt = null, v = version) => ({ version: v, id, what: `事情 ${id}`, due: { from: to, to }, doneAt })
  const now = new Date('2026-12-23T00:00:00Z')
  const lines = (promises) => formatVersionProgressLines(versionProgress({ version, backlogItems: [], ledger: { merges: [], promises }, releasedAt: null, now })).filter((text) => text.includes('🔔'))
  const said = (promises) => lines(promises).map((text) => /說好的時間(.+?),(?:還沒做完|帳本沒記做完):「(.+?)」\(說好 (.+?)\)/.exec(text)?.slice(1, 4))
  assert.equal(PROMISE_NOTICE_MINUTES, 20)
  assert.deepEqual(said([row('a', '2026-12-23T00:19:00Z')]), [['只剩 19 分', '事情 a', '2026-12-23T00:19:00Z']])
  assert.deepEqual(said([row('a', '2026-12-22T22:00Z')]), [['已經過了 2 小時', '事情 a', '2026-12-22T22:00Z']])
  for (const [why, promises] of [
    ['還有 20 分以上', [row('a', '2026-12-23T00:20:00Z')]],
    ['做完了(趕上)', [row('a', '2026-12-23T00:05:00Z', '2026-12-22T23:50Z')]],
    ['做完了(晚了照樣算晚,不用再提醒)', [row('a', '2026-12-22T22:00Z', '2026-12-22T23:00Z')]],
    ['過了,但記了新的時間 = 已經告訴使用者', [row('a', '2026-12-22T22:00Z'), row('a', '2026-12-23T03:00Z')]],
    ['別版的', [row('a', '2026-12-22T22:00Z', null, '0.1.0-beta.89')]],
    ['沒有紀錄', undefined],
  ]) assert.deepEqual(lines(promises), [], why)
  assert.deepEqual(said([row('a', '2026-12-22T20:00Z'), row('b', '2026-12-23T00:10:00Z'), row('a', '2026-12-22T22:00Z')]), [['只剩 10 分', '事情 b', '2026-12-23T00:10:00Z'], ['已經過了 2 小時', '事情 a', '2026-12-22T22:00Z']], '改期又過了:同一件事只點名最後說的那次')
  const [text] = lines([row('a', '2026-12-22T22:00Z')])
  assert.match(text, /帳本沒記做完.*--promise=a --version=0\.1\.0-beta\.90 --done-at=/, '過了:先要求補做完的時間,不說成還沒做完')
  const [soon] = lines([row('a', '2026-12-23T00:19:00Z')])
  assert.ok(soon.includes('還沒做完') && !soon.includes('--done-at='), '還沒到:照舊')
  for (const part of ['協調者先告訴使用者新的時間與原因', '--promise=a … --reason=', '先不做哪幾項只能由使用者決定']) assert.ok(text.includes(part), `要寫出該做的事:${part}`)
  assert.ok(summarizeReleaseReport([text, '   ⓘ 一般資訊']).lines.includes(text), '本機預設只印要處理的行:這一行要留著')
})

test('合併前讀 check 清單:沒讀齊 = 讀不到(null),不得拿讀到的那幾個當全部', () => {
  const answer = (body) => ({ ok: true, code: 200, text: JSON.stringify(body) })
  const run = (name) => ({ name, status: 'completed', conclusion: 'success', app: { name: 'GitHub Actions' } })
  assert.equal(shimCheckRows('o/r', 'sha', () => answer({ total_count: 150, check_runs: [run('a'), run('b')] })), null, '總數 150、只回 2 筆')
  assert.equal(shimCheckRows('o/r', 'sha', () => answer({ message: 'x' })), null, '回應沒有清單')
  assert.equal(shimCheckRows('o/r', 'sha', () => answer({ total_count: 1, check_runs: [run('a')] })).length, 1, '讀齊就照列')
  const forbidden = (runs) => (method, path) => {
    if (path.includes('check-runs')) return { ok: false, code: 403, text: '' }
    if (path.includes('/jobs')) return answer({ total_count: 1, jobs: [run('Verify consumer')] })
    return answer(runs)
  }
  assert.equal(shimCheckRows('o/r', 'sha', forbidden({ total_count: 25, workflow_runs: [{ id: 1 }] })), null, '403 退路:輪次沒讀齊')
  assert.equal(shimCheckRows('o/r', 'sha', forbidden({ total_count: 1, workflow_runs: [{ id: 1, name: 'ci' }] })).length, 1, '403 退路:讀齊就照列')
})
