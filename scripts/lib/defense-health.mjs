// 防線健康(BL-279 第 5 點):`npm run release:status` / release:auto 每輪印的那一段 —— 防線有沒有在該出手的時候出手、
// 出手了有沒有成功、紅的是真紅還是假紅、哪些從來沒抓到過東西、哪些 AI 技能到期了。
// 規則(觸發層級 T1–T6、「連續 2 次排程沒綠」)唯一住處 = packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md
// 「觸發層級」一節;本檔只把它算出來。讀不到一律標「量不到」,不當成 0、不當成綠(M37 第八種形狀:沒觀察到 ≠ 沒發生)。
//
// 本檔分兩層:純函式(判定,test-defense-health.mjs 用判定表測)與 readDefenseHealth(讀 GitHub / git / 本機,注入式)。
// 只讀:每一個 GitHub 請求都是 GET。誰印:scripts/release-orchestrator.mjs printReport;誰擋:release:auto 合併前
//(排程升級沒有任何未結待辦點名 → 不合併)。

import { existsSync, readdirSync, readFileSync, realpathSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

/** 排程連續幾次沒綠就升級成必處理。@value-source: packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md(T3「連續 2 次排程沒綠」) */
export const DEFENSE_ESCALATE_NON_GREEN_STREAK = 2
/** 分支上幾個修正 commit 沒做相似 bug 掃描就列出 /scan-similar-bugs。@value-source: packages/design-system/ds-canonical/rules/meta-patterns.md(M10「session ≥2 fix commits」) */
export const SCAN_SIMILAR_BUGS_FIX_COMMITS = 2
/** 深度稽核多久沒跑就列出。AGENTS.md「# 稽核 canonical」Tier 3 寫「季度」;一季 = 90 天是 AI 換算,不是那裡寫的數字。 */
export const DEEP_AUDIT_DUE_DAYS = 90
/** /governance-health 多久沒跑就列出。該技能「When to run」第一條寫「月度 check(預設 cadence)」;一個月 = 30 天是 AI 換算,不是那裡寫的數字。 */
export const GOVERNANCE_HEALTH_DUE_DAYS = 30
/** 技能執行紀錄的住處(Git 擁有的 runtime evidence 根底下;不跟 clone 走,每台機器各自一份)。 */
export const SKILL_RUN_RELATIVE_DIR = 'skill-runs'
/** workflow_run 類防線「該出手 ≥ 這個次數、成功 0 次」就紅(BL-280:儀器失效重跑近 100 次 0 成功,沒人看見)。與排程升級同一個 2。 */
export const SHOULD_FIRE_MIN = DEFENSE_ESCALATE_NON_GREEN_STREAK
/** 零捕獲與假紅看最近幾次 PR CI。AI 推導的觀察窗,不是門檻:結果只是交給 /knowledge-prune 判的候選,不擋任何事。 */
export const CI_HISTORY_WINDOW = 50

const OPEN_STATUSES = new Set(['open', 'in-progress', 'blocked'])
const UNMEASURED_MONITOR_KINDS = new Set(['query-failed', 'unproven-empty', 'meta-unreadable', 'due-unknown'])
const lower = (value) => String(value ?? '').toLowerCase()

/** 未結待辦裡有點名 needle 的(整筆 JSON 文字包含它)。純函式。 */
export function openItemsMentioning(backlogItems, needle) {
  if (!Array.isArray(backlogItems) || !needle) return []
  return backlogItems.filter((item) => OPEN_STATUSES.has(item?.status) && JSON.stringify(item).includes(needle)).map((item) => item.id)
}

/**
 * 排程升級(T3):連續沒綠 ≥ 2 次 → 必處理;有未結待辦點名那支 workflow 檔 = 有人在處理,否則 blocking。
 * monitors = release-orchestrator readScheduledMonitors 的 monitors 值(每支 { file, name, verdict, kind, nonGreenStreak, nonGreenStreakIsLowerBound })。
 * backlogItems = null 代表讀不到待辦 —— 升級照列,但「有沒有人在處理」量不到,不擋也不說沒人處理。
 */
export function escalateScheduledMonitors({ monitors, backlogItems, threshold = DEFENSE_ESCALATE_NON_GREEN_STREAK }) {
  const escalated = []
  const unmeasured = []
  for (const monitor of Object.values(monitors || {})) {
    if (!monitor?.file) continue
    if (UNMEASURED_MONITOR_KINDS.has(monitor.kind)) { unmeasured.push({ file: monitor.file, reason: monitor.detail || monitor.kind }); continue }
    if (!(Number.isInteger(monitor.nonGreenStreak) && monitor.nonGreenStreak >= threshold)) continue
    const trackedBy = backlogItems ? openItemsMentioning(backlogItems, monitor.file) : null
    escalated.push({ file: monitor.file, name: monitor.name || monitor.file, streak: monitor.nonGreenStreak, lowerBound: Boolean(monitor.nonGreenStreakIsLowerBound), trackedBy })
  }
  return { escalated, unmeasured, blocking: escalated.filter((item) => Array.isArray(item.trackedBy) && !item.trackedBy.length).map((item) => item.file) }
}

/**
 * 該出手 vs 成功(workflow_run 類防線,BL-280 是第一個實例):每一次 run 都是「被觸發」,run 的結論 skipped = job 的 if 判定這次不該出手;
 * 其餘(success / failure / cancelled / timed_out …)= 該出手了。該出手 ≥ SHOULD_FIRE_MIN 而成功 0 次 = 這道防線從沒成功過。
 * runs = null 代表讀不到。回傳 verdict:never-succeeded / ok / idle(這段期間沒有該出手的)/ unmeasured。
 */
export function classifyShouldFire({ file, runs, min = SHOULD_FIRE_MIN }) {
  if (!Array.isArray(runs)) return { file, verdict: 'unmeasured', shouldFire: null, success: null }
  const completed = runs.filter((run) => lower(run?.status) === 'completed')
  const shouldFire = completed.filter((run) => lower(run.conclusion) !== 'skipped')
  const success = shouldFire.filter((run) => lower(run.conclusion) === 'success').length
  const verdict = !shouldFire.length ? 'idle' : success === 0 && shouldFire.length >= min ? 'never-succeeded' : 'ok'
  return { file, verdict, shouldFire: shouldFire.length, success, seen: completed.length }
}

/**
 * 假紅按病根歸族(BL-276):同一個 run 重跑後綠了 = 前一次失敗的 job 是假紅(同一份內容、沒改東西就過)。
 * 族 = job 名;有未結待辦點名那個 job 名就歸到那一項,沒有 = 未歸族(要開一項或併入既有一族)。
 * attempts = [{ runId, attempt, url, failedJobs: [名] }]。純函式。
 */
export function groupFalseReds({ attempts, backlogItems }) {
  const families = new Map()
  for (const attempt of attempts || []) {
    for (const job of new Set(attempt.failedJobs || [])) {
      const family = families.get(job) || { job, count: 0, runs: [] }
      family.count += 1
      family.runs.push({ runId: attempt.runId, attempt: attempt.attempt, url: attempt.url || null })
      families.set(job, family)
    }
  }
  return [...families.values()]
    .map((family) => ({ ...family, trackedBy: backlogItems ? openItemsMentioning(backlogItems, family.job.replace(/\s*\(\d+\/\d+\)$/, '')) : null }))
    .sort((a, b) => b.count - a.count || a.job.localeCompare(b.job))
}

/**
 * 零捕獲的退場候選:最近 CI_HISTORY_WINDOW 次 PR CI 裡,最後結論仍是失敗的那幾次(真的擋下過東西)一次都沒失敗過的 job。
 * universe = 最近一次跑完的 job 名;failedRuns = [{ runId, failedJobs }]。只是候選 —— 交給 /knowledge-prune 判,不擋。
 */
export function zeroCatchCandidates({ universe, failedRuns }) {
  const caught = new Set((failedRuns || []).flatMap((run) => run.failedJobs || []))
  return [...new Set(universe || [])].filter((job) => !caught.has(job)).sort()
}

/** 修正 commit(conventional `fix` 或中文「修」開頭)。純函式。 */
export const isFixCommit = (subject) => /^(?:fix(?:\(|:|!|\s)|修)/i.test(String(subject ?? '').trim())

/**
 * 到期的 T5 技能:觸發是機械條件(rule-placement.md 觸發層級 T5),由這裡提出。
 * branchCommits = null → 量不到(讀不到 origin/main..HEAD);deepAuditLastAt = null → 量不到(本機沒有 deep audit 證據)。
 */
export function dueAiSkills({ branchCommits, deepAuditLastAt, governanceHealthLastRun = { state: 'unreadable', reason: '沒有讀' }, now = new Date() }) {
  const out = []
  if (!Array.isArray(branchCommits)) {
    out.push({ skill: '/scan-similar-bugs', state: 'unmeasured', reason: '讀不到這條分支相對 origin/main 的 commit' })
  } else {
    const fixes = branchCommits.filter((commit) => isFixCommit(commit.subject))
    const scanned = branchCommits.some((commit) => `${commit.subject}\n${commit.body || ''}`.includes('scan-similar-bugs'))
    const due = fixes.length >= SCAN_SIMILAR_BUGS_FIX_COMMITS && !scanned
    out.push({
      skill: '/scan-similar-bugs', state: due ? 'due' : 'ok',
      reason: `這條分支 ${fixes.length} 個修正 commit${scanned ? ',已有一個 commit 記錄相似 bug 掃描' : ',沒有 commit 記錄相似 bug 掃描(commit 訊息寫 scan-similar-bugs)'}`,
    })
  }
  if (!(deepAuditLastAt instanceof Date) || Number.isNaN(deepAuditLastAt.getTime())) {
    out.push({ skill: '/design-system-audit', state: 'unmeasured', reason: '本機沒有 deep audit 證據(證據住 .git/governance-runtime/deep-audit,不跟 clone 走)—— 讀不到不代表最近跑過' })
  } else {
    const days = Math.floor((now.getTime() - deepAuditLastAt.getTime()) / 86400000)
    out.push({ skill: '/design-system-audit', state: days > DEEP_AUDIT_DUE_DAYS ? 'due' : 'ok', reason: `最後一次 deep audit 證據在 ${days} 天前(超過 ${DEEP_AUDIT_DUE_DAYS} 天列出;AGENTS.md 稽核表 Tier 3「季度」)` })
  }
  // /governance-health(月度):紀錄由該技能 Phase 5 寫(recordSkillRun)。本機一次紀錄都沒有 = 到期(紀錄的讀法讀得到、裡面是空的,
  // 不是「讀不到」—— 技能從沒在這台機器跑過,該提出);紀錄壞了 / 讀檔出錯 = 量不到,不當成最近跑過、也不當成到期。
  const health = governanceHealthLastRun
  if (health?.state === 'none') {
    out.push({ skill: '/governance-health', state: 'due', reason: `本機沒有任何一次執行紀錄(跑完照技能 Phase 5 記一筆;每 ${GOVERNANCE_HEALTH_DUE_DAYS} 天列一次)` })
  } else if (health?.state === 'read' && health.at instanceof Date && !Number.isNaN(health.at.getTime())) {
    const days = Math.floor((now.getTime() - health.at.getTime()) / 86400000)
    out.push({ skill: '/governance-health', state: days > GOVERNANCE_HEALTH_DUE_DAYS ? 'due' : 'ok', reason: `上次執行紀錄在 ${days} 天前(超過 ${GOVERNANCE_HEALTH_DUE_DAYS} 天列出;技能「月度 check」)` })
  } else {
    out.push({ skill: '/governance-health', state: 'unmeasured', reason: `讀不到執行紀錄(${health?.reason || '格式不對'})—— 不當成最近跑過` })
  }
  return out
}

/** 技能執行紀錄的檔案路徑(不檢查存在)。gitDirectory = `git rev-parse --absolute-git-dir`。 */
export function skillRunFile(gitDirectory, skill) {
  if (!/^[a-z][a-z0-9-]*$/.test(String(skill))) throw new Error(`技能名不合法:${skill}`)
  return join(gitDirectory, 'governance-runtime', 'evidence', SKILL_RUN_RELATIVE_DIR, `${skill}.json`)
}

/** 讀技能的上次執行紀錄 → { state: 'read', at } / { state: 'none' }(沒有紀錄)/ { state: 'unreadable', reason }。 */
export function lastSkillRun(gitDirectory, skill) {
  let file
  try { file = skillRunFile(gitDirectory, skill) } catch (error) { return { state: 'unreadable', reason: error.message } }
  if (!existsSync(file)) return { state: 'none' }
  try {
    const record = JSON.parse(readFileSync(file, 'utf8'))
    const at = new Date(record?.at)
    if (record?.skill !== skill || Number.isNaN(at.getTime())) return { state: 'unreadable', reason: `${file} 欄位不對` }
    return { state: 'read', at }
  } catch (error) {
    return { state: 'unreadable', reason: `${file}:${error.message}` }
  }
}


/** 印給人看的幾行(純函式)。 */
export function formatDefenseHealthLines(health) {
  const lines = ['   防線健康(規則 = rule-placement.md「觸發層級」;讀不到標「量不到」,不當成 0)']
  const schedule = health?.schedules
  if (!schedule) lines.push('   ⚠️ 排程升級:量不到(排程監看沒有讀回)')
  else {
    if (!schedule.escalated.length) lines.push(`   ⓘ 排程升級:沒有連續 ${DEFENSE_ESCALATE_NON_GREEN_STREAK} 次以上沒綠的排程`)
    for (const item of schedule.escalated) {
      const tracked = item.trackedBy === null ? '待辦讀不到,量不到有沒有人在處理'
        : item.trackedBy.length ? `處理中:${item.trackedBy.join('、')}` : '沒有任何未結待辦點名它 —— release:auto 不合併,先開一項待辦(點名這支 workflow 檔)或修好'
      lines.push(`   ${item.trackedBy && !item.trackedBy.length ? '🚫' : '🔴'} 排程 ${item.file} 連續${item.lowerBound ? '至少' : ''} ${item.streak} 次沒綠(必處理):${tracked}`)
    }
    for (const item of schedule.unmeasured) lines.push(`   ⚠️ 排程 ${item.file}:量不到(${item.reason})`)
  }
  for (const item of health?.shouldFire || []) {
    if (item.verdict === 'unmeasured') lines.push(`   ⚠️ ${item.file} 該出手 vs 成功:量不到(${item.reason || '讀不到 run 清單'})`)
    else if (item.verdict === 'never-succeeded') lines.push(`   🔴 ${item.file} 該出手 ${item.shouldFire} 次、成功 0 次(最近 ${item.seen} 次觸發)—— 這道防線從沒成功過`)
    else if (item.verdict === 'idle') lines.push(`   ⓘ ${item.file}:最近 ${item.seen} 次觸發都不需要出手`)
    else lines.push(`   ⓘ ${item.file} 該出手 ${item.shouldFire} 次、成功 ${item.success} 次`)
  }
  const falseReds = health?.falseReds
  if (!falseReds?.ok) lines.push(`   ⚠️ 假紅(重跑才綠):量不到(${falseReds?.reason || '沒有讀回'})`)
  else if (!falseReds.families.length) lines.push(`   ⓘ 假紅:最近 ${falseReds.window} 次綠的 PR CI 裡沒有重跑才綠的`)
  else {
    lines.push(`   ⚠️ 假紅(同一份內容重跑才綠;最近 ${falseReds.window} 次綠的 PR CI)按 job 歸族:`)
    for (const family of falseReds.families) {
      lines.push(`      ${family.job}:${family.count} 次 —— ${family.trackedBy === null ? '待辦讀不到' : family.trackedBy.length ? `歸 ${family.trackedBy.join('、')}` : '未歸族(開一項待辦或併入既有一族)'}`)
    }
  }
  const zero = health?.zeroCatch
  if (!zero?.ok) lines.push(`   ⚠️ 零捕獲退場候選:量不到(${zero?.reason || '沒有讀回'})`)
  else {
    lines.push(`   ⓘ 零捕獲退場候選(最近 ${zero.window} 次 PR CI 有 ${zero.failedRuns} 次失敗,下列 job 一次都沒擋過;交 /knowledge-prune 判,不擋):${zero.candidates.length} 個` +
      (zero.candidates.length ? `,例 ${zero.candidates.slice(0, 6).join('、')}${zero.candidates.length > 6 ? ' …' : ''}` : ''))
  }
  for (const item of health?.aiSkills || []) {
    const mark = item.state === 'due' ? '🔔' : item.state === 'unmeasured' ? '⚠️' : 'ⓘ'
    lines.push(`   ${mark} ${item.skill}:${item.state === 'due' ? '到期 —— 這一批收尾前跑一次。' : item.state === 'unmeasured' ? '量不到 —— ' : ''}${item.reason}`)
  }
  return lines
}

const parseJson = (response) => { try { return JSON.parse(response.text) } catch { return null } }

/**
 * 讀防線健康。全部注入:githubBatch(paths) → 與 paths 同序的 { ok, code, text };git(args) → { ok, stdout };
 * readBacklog() → items 陣列或 null;deepAuditLastAt() → Date 或 null;workflowRunFiles = on: workflow_run 的 workflow 檔名。
 * 篩選寫在網址上 ≠ 回來的就是那種東西(GitHub 對不認得的參數靜默忽略):每一筆都拿自己的欄位對一次篩選,對不上 = 量不到。
 */
export function readDefenseHealth({ repository, monitors, ciWorkflowFile = 'ci.yml', workflowRunFiles = [], githubBatch, git, readBacklog, deepAuditLastAt, governanceHealthLastRun = () => ({ state: 'unreadable', reason: '沒有注入讀法' }), now = new Date() }) {
  const backlogItems = (() => { try { return readBacklog() } catch { return null } })()
  const health = { schedules: monitors ? escalateScheduledMonitors({ monitors, backlogItems }) : null, shouldFire: [], falseReds: null, zeroCatch: null, aiSkills: [] }
  const base = `repos/${repository}/actions/workflows`
  const first = githubBatch([
    ...workflowRunFiles.map((file) => `${base}/${encodeURIComponent(file)}/runs?event=workflow_run&status=completed&per_page=100`),
    `${base}/${encodeURIComponent(ciWorkflowFile)}/runs?event=pull_request&status=completed&per_page=${CI_HISTORY_WINDOW}`,
  ])
  workflowRunFiles.forEach((file, index) => {
    const body = first[index]?.ok ? parseJson(first[index]) : null
    const runs = Array.isArray(body?.workflow_runs) && body.workflow_runs.every((run) => run.event === 'workflow_run' && lower(run.status) === 'completed') ? body.workflow_runs : null
    health.shouldFire.push({ ...classifyShouldFire({ file, runs }), reason: runs ? undefined : `HTTP ${first[index]?.code ?? '?'} 或篩選沒生效` })
  })
  const ciResponse = first[workflowRunFiles.length]
  const ciBody = ciResponse?.ok ? parseJson(ciResponse) : null
  const ciRuns = Array.isArray(ciBody?.workflow_runs) && ciBody.workflow_runs.every((run) => run.event === 'pull_request' && lower(run.status) === 'completed') ? ciBody.workflow_runs : null
  if (!ciRuns) {
    const reason = `讀不到最近的 PR CI(HTTP ${ciResponse?.code ?? '?'} 或篩選沒生效)`
    health.falseReds = { ok: false, reason }
    health.zeroCatch = { ok: false, reason }
  } else if (!ciRuns.length) {
    const reason = 'PR CI 查詢回 0 筆 —— 證明不了查詢拿得到資料,不讀成「沒有假紅 / 沒有失敗」'
    health.falseReds = { ok: false, reason }
    health.zeroCatch = { ok: false, reason }
  } else {
    const rerunGreen = ciRuns.filter((run) => lower(run.conclusion) === 'success' && Number(run.run_attempt) >= 2)
    const failed = ciRuns.filter((run) => lower(run.conclusion) === 'failure')
    const newestGreen = ciRuns.find((run) => lower(run.conclusion) === 'success')
    const paths = [
      ...rerunGreen.map((run) => `repos/${repository}/actions/runs/${run.id}/attempts/${Number(run.run_attempt) - 1}/jobs?per_page=100`),
      ...failed.map((run) => `repos/${repository}/actions/runs/${run.id}/jobs?filter=latest&per_page=100`),
      ...(newestGreen ? [`repos/${repository}/actions/runs/${newestGreen.id}/jobs?filter=latest&per_page=100`] : []),
    ]
    const second = githubBatch(paths)
    // 只讀第一頁(100 個 job):超過就照實講「不完整」,不當成讀全了
    const jobsOf = (index, runId) => {
      const body = second[index]?.ok ? parseJson(second[index]) : null
      if (!Array.isArray(body?.jobs) || !body.jobs.every((job) => String(job.run_id) === String(runId))) return null
      if (Number.isInteger(body.total_count) && body.total_count > body.jobs.length) return null
      return body.jobs
    }
    const failedNames = (jobs) => jobs.filter((job) => ['failure', 'timed_out'].includes(lower(job.conclusion))).map((job) => job.name)
    const attempts = []
    let unreadable = 0
    rerunGreen.forEach((run, index) => {
      const jobs = jobsOf(index, run.id)
      if (!jobs) { unreadable += 1; return }
      attempts.push({ runId: run.id, attempt: Number(run.run_attempt) - 1, url: run.html_url || null, failedJobs: failedNames(jobs) })
    })
    const greens = ciRuns.filter((run) => lower(run.conclusion) === 'success').length
    health.falseReds = unreadable
      ? { ok: false, reason: `${unreadable} 次重跑的前一次 job 清單讀不到或不完整` }
      : { ok: true, window: greens, families: groupFalseReds({ attempts, backlogItems }) }
    const failedRuns = []
    let failedUnreadable = 0
    failed.forEach((run, offset) => {
      const jobs = jobsOf(rerunGreen.length + offset, run.id)
      if (!jobs) { failedUnreadable += 1; return }
      failedRuns.push({ runId: run.id, failedJobs: failedNames(jobs) })
    })
    const universeJobs = newestGreen ? jobsOf(rerunGreen.length + failed.length, newestGreen.id) : null
    health.zeroCatch = failedUnreadable || !universeJobs
      ? { ok: false, reason: failedUnreadable ? `${failedUnreadable} 次失敗的 job 清單讀不到或不完整` : '讀不到最近一次綠的 PR CI 的 job 清單(或最近幾次沒有綠的)' }
      : { ok: true, window: ciRuns.length, failedRuns: failed.length, candidates: zeroCatchCandidates({ universe: universeJobs.filter((job) => lower(job.conclusion) !== 'skipped').map((job) => job.name), failedRuns }) }
  }
  let branchCommits = null
  const log = git(['log', '--format=%s%x1f%b%x1e', 'origin/main..HEAD'])
  if (log?.ok) branchCommits = String(log.stdout).split('\x1e').map((chunk) => chunk.trim()).filter(Boolean).map((chunk) => { const [subject, body] = chunk.split('\x1f'); return { subject, body } })
  let lastAudit = null
  try { lastAudit = deepAuditLastAt() } catch { lastAudit = null }
  let healthRun
  try { healthRun = governanceHealthLastRun() } catch (error) { healthRun = { state: 'unreadable', reason: error.message } }
  health.aiSkills = dueAiSkills({ branchCommits, deepAuditLastAt: lastAudit, governanceHealthLastRun: healthRun, now })
  return health
}

/** 本機 deep audit 證據的最新時間(.git/governance-runtime/deep-audit 底下最新的檔)。沒有 = null。 */
export function newestDeepAuditEvidence(gitCommonDir) {
  const root = join(gitCommonDir, 'governance-runtime', 'deep-audit')
  if (!existsSync(root)) return null
  let newest = 0
  const walk = (dir, depth) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name)
      const stat = statSync(path)
      if (stat.isDirectory()) { if (depth < 3) walk(path, depth + 1) } else newest = Math.max(newest, stat.mtimeMs)
    }
  }
  walk(root, 0)
  return newest ? new Date(newest) : null
}

/** governance/backlog/items.json 的 items。讀不到 = null。 */
export function readBacklogItems(root) {
  try { return JSON.parse(readFileSync(join(root, 'governance/backlog/items.json'), 'utf8')).items ?? null } catch { return null }
}

/**
 * 寫技能的執行紀錄(技能跑完那一步呼叫;目前只有 /governance-health 的 Phase 5)。路徑經 governance-runtime-evidence 的
 * 安全解析(只准寫在真實 Git 目錄的 governance-runtime/evidence 底下,拒絕 symlink / hard link)。回傳寫入的檔案路徑。
 */
export async function recordSkillRun({ repoRoot, skill, now = new Date() }) {
  if (!/^[a-z][a-z0-9-]*$/.test(String(skill))) throw new Error(`技能名不合法:${skill}`)
  const { ensureRuntimeEvidenceRoot, prepareRuntimeEvidenceFile } = await import('./governance-runtime-evidence.mjs')
  ensureRuntimeEvidenceRoot({ repoRoot })
  const file = prepareRuntimeEvidenceFile({ repoRoot, relativePath: `${SKILL_RUN_RELATIVE_DIR}/${skill}.json` })
  writeFileSync(file, `${JSON.stringify({ skill, at: now.toISOString() })}\n`, { mode: 0o600 })
  return file
}

const invokedDirectly = (() => {
  try { return Boolean(process.argv[1]) && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url)) } catch { return false }
})()
if (invokedDirectly) {
  const flag = process.argv.slice(2).find((arg) => arg.startsWith('--record-run='))
  if (!flag) { console.error('用法:node scripts/lib/defense-health.mjs --record-run=<技能名>(例:governance-health)'); process.exit(2) }
  recordSkillRun({ repoRoot: process.cwd(), skill: flag.slice('--record-run='.length) })
    .then((file) => console.log(`✓ 已記錄執行:${file}`))
    .catch((error) => { console.error(`✗ 記錄失敗:${error.message}`); process.exit(1) })
}
