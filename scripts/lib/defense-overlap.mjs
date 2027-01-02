// 檢查重疊(BL-420;0.1.0-beta.162):
// 兩道 CI 步驟在驗同一件事時,出錯兩道一起紅 —— 兩道都「擋過東西」,零捕獲(defense-health.mjs zeroCatchCandidates)永遠列不到它們。
// 本檔量「A 紅的時候 B 是不是一定也紅」,列出候選交 /knowledge-prune 判合併或退場(SKILL.md D1「檢查版」);不自動刪任何東西。
//
// 本檔只放純函式(判定;scripts/tests/lib/test-defense-overlap.mjs 用判定表測)。讀 CI 歷史不另寫讀法:defense-health.mjs 的 readDefenseHealth
//(零捕獲那一份讀法)在同一次讀回裡把 run 清單與每次失敗的 job 清單(job 物件帶 steps)交給 measureOverlap,結果放 health.overlap,
// 防線健康的發現鍵 defense-health/overlap/<A 的步驟鍵>(讀數放 detail);量不到 = defense-health/unmeasured/overlap。
// 排程(nightly)同一套:readDefenseHealth 另讀每支排程 workflow 最近的排程 run,只取每段連紅的第一次(見檔頭 3h)。
//
// M37 三問:
// (1) 要保證的性質:「A 抓到的每一件事,B 也抓得到」(A 被 B 涵蓋 → A 沒有多抓到任何東西,才可能是可以合併或退場的那一道)。
// (2) 實際拿來判的值:
//     歷史 —— 最近 CI_HISTORY_WINDOW 次 PR CI(與零捕獲同一個窗)裡 A 新抓到東西的那幾次(同一條分支上它前一次被看到時不是紅的;
//     連紅好幾輪 = 同一件事,只算第一次):B 也新抓到 = a,B 有跑完而且綠 = b;B 新抓到、A 有跑完而且綠 = c。
//     連紅期間 A 還紅著、B 跑完而且綠 = stillAlone(B 沒抓到 A 還在抓的那件事)。它只當反證、不進樣本數:同一件事連紅好幾輪不得把 a + b 灌大。
//     候選 = a ≥ OVERLAP_MIN_TOGETHER 而且 A 從沒單獨紅過(b = 0、stillAlone = 0)。
//     突變 —— 候選對拿 A 的原始碼突變逐個套上、跑 B:每一個 B 都紅才判「A 被 B 涵蓋」(judgeMutationCoverage)。
// (3) 兩者何時分開(已知近似,方向寫明):
//     a. B 在 A 紅的那幾次沒跑完(同一個 job 前一步紅,後面全跳過;取消;逾時;依改動略過)→ 那一次對這一對是「看不到」,
//        不算 b 也不算 a(blind 欄)。看不到 ≠ 沒重疊,也 ≠ 有重疊(M37 第八個形狀)。
//     b. B 是彙整上游結果的 job(fan-in / 全套)→ 永遠跟著紅,不是在驗同一件事:整個 job 不算(skipJobs)。
//     c. 環境準備步驟(uses: 的動作、裝依賴 / 瀏覽器 / 系統套件)紅多半是環境;就算是供應鏈稽核真擋,它在每個 job 重複是
//        「每個 job 都得先裝」的結構,不是可以退場的重疊 → 不算(setupSteps,由 ci.yml 算,不手抄)。
//     d. 儀器失效(INSTRUMENT-FAIL 只在步驟日誌裡)沒有被自動重跑成綠、又跟真紅混在同一次 → 這裡不讀日誌,會被算成抓到。
//        全部都是儀器失效的那一次會被 ci-instrument-rerun.yml 重跑:重跑後綠 = 最後結論成功,不進來;重跑後仍紅 = 第 2 次以上嘗試,
//        整次不算(分不出儀器失效與真紅)。方向:多算 a / b 都可能 → 候選一律要突變確認才判重疊。
//     e. 同一個病根連推好幾次(同一條分支,修了幾輪才綠):只算新抓到的那一次;B 早就紅著時 A 新紅 = 看不到(historyRuns)。
//        殘留:窗口最早那一次之前的狀態看不到,一律當新抓到;兩件不相干的事剛好在同一次推送一起壞 → 仍會一起計。方向:多列候選。
//     f. B 只跑改到的那一部分(例:依改動挑的 harness 測試)→ B 綠不代表全套的 B 抓不到 → 多算 b、少列候選。方向:漏列,看不見。
//     g. 歷史只證明「到目前為止」;突變也只證明「這幾個突變」—— 所以只產生候選,合併或退場由 /knowledge-prune 逐項判。
//     h. 排程一支一天跑一次、常連紅很多天:每段連紅只讀第一次的 job 清單(請求數有上限),連紅中途才新紅的步驟看不到。
//        方向:少算 a / b → 漏列(看不見);連紅的第一次照樣算新抓到。「新抓到」以 workflow + 分支為單位,PR CI 與排程互不影響。
//     i. 步驟改名或拿掉後,歷史裡還是舊名字:現在的 workflow 沒有那個名字 → 不列候選、另印一行(gone);改名後的那一步從零累積。方向:少列。

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { FAN_IN_JOB, FULL_SUITE_JOB, SCOPE_JOB } from './ci-job-names.mjs'
import { FULL_SUITE_CHECK_NAME, FULL_SUITE_SELECTIVE_NAME } from './ci-full-suite.mjs'
import { isDirectRun } from './direct-run.mjs'
import { GATE_META_ENTRYPOINT, gateMetaCommandTargets } from './script-placement.mjs'

const REPO_ROOT = fileURLToPath(new URL('../..', import.meta.url))

/**
 * 一起紅幾次才列候選(k)。AI 推導,不是 user 定的值:一次一起紅可能只是一個壞 commit 同時弄壞兩件不相干的事;
 * 兩次以上、而且 A 從沒單獨紅過,才值得拿突變確認。候選不是判決 —— 列錯的由突變確認(多半「量不到」)與 /knowledge-prune 收,
 * 漏列的沒有人會再看到,所以取能排除單次巧合的最小值。觀察窗 = 零捕獲那一份讀法的窗(defense-health.mjs CI_HISTORY_WINDOW,同一次讀回)。
 */
// @value-source: packages/design-system/ds-canonical/skills/knowledge-prune/SKILL.md:85 「一起新紅至少 2 次、A 從沒單獨紅過」
export const OVERLAP_MIN_TOGETHER = 2
/** 步驟鍵:`<job 名(去掉分片後綴)> › <step 名>`。 */
export const STEP_SEPARATOR = ' › '
/** 分片後綴 ` (2/6)` / `(0/3)`:同一個 job 切成幾片跑同一組步驟,合成一步看(與 defense-health.mjs 假紅歸族去後綴同一個樣式)。 */
const SHARD_SUFFIX = /\s*\(\d+\/\d+\)$/
/**
 * GitHub 給 matrix job 顯示名加的格名後綴 ` (a)` / ` (a, chromium)`(前面有空格;BL-482 (3):verify-static 拆 (a)/(b) 後同一步被分成兩個鍵)。
 * 顯示名超過 100 字時 GitHub 從尾巴截掉、補 `...`,格名後綴就沒有右括號(實測 run 49331633863:
 * `Verify fresh consumer(packed release → mirror install → setup:all → build) (http-closed, up...`)—— 截掉的也是同一個後綴,
 * 不認的話整格對不回 job 鍵,零捕獲連兩版量不到(BL-526 讀數裡「最近幾個 PR 擋下幾次」跟著量不到)。
 */
const MATRIX_SUFFIX_SOURCE = ' \\([^()]*(?:\\)|\\.\\.\\.)'
const MATRIX_SUFFIX = new RegExp(`${MATRIX_SUFFIX_SOURCE}$`)
/** job 顯示名 → 同一個 job 的各格合成一個(去分片、去格名後綴)。重疊與假紅的鍵都用它;零捕獲另用 ci.yml 的 job 鍵(ciJobKeys)。純函式。 */
export const jobFamily = (jobName) => String(jobName).replace(SHARD_SUFFIX, '').replace(MATRIX_SUFFIX, '')
/** GitHub 自己加的步驟(不是 ci.yml 寫的檢查)。 */
const PLATFORM_STEP = /^(?:Set up job|Complete job|Post .+)$/
/** 只裝東西、不判對錯的指令(ci.yml run 每一行都是這幾種,那一步才算環境準備)。 */
const SETUP_LINE = /^(?:npm run --silent setup:dependencies|npx --no-install playwright install\b.*|node scripts\/gates\/static\/ci-install-cjk-font\.mjs|(?:sudo )?(?:DEBIAN_FRONTEND=\S+ )*apt-get\b.*)$/

/**
 * job 自己的建置前提(BL-490 (2)):每一行都是「建套件 / 建 Storybook / 打包或還原共用建置」的步驟。後面的檢查沒有它就跑不了,
 * 判它退場沒有意義(判了也永遠留)→ 不列零捕獲候選;擋下 / 跑完次數照算(rows,CI 成本以 job 加總要用)。混了別的指令的步驟不算。
 */
const BUILD_PREREQUISITE_LINE = /^(?:npm run build:lib|npm run build-storybook|node scripts\/lib\/browser-build-artifact\.mjs --(?:pack|restore)(?:-reference)?=\S+(?: --expect-commit=(?:"[^"]*"|[^\s;&|]+))?)$/

const lower = (value) => String(value ?? '').toLowerCase()
/** 一步 run 裡真的會跑的那幾行(去空行與整行註解) */
const commandLines = (run) => String(run ?? '').split('\n').map((line) => line.trim()).filter((line) => line && !line.startsWith('#'))

/** 步驟鍵:`<job 身分> › <步驟名>`。job 身分 = 顯示名去後綴(jobFamily);零捕獲傳 ci.yml 的 job 鍵(沒有後綴,jobFamily 不動它)—— 同一支函式、同一種鍵。 */
export const stepKey = (jobName, stepName) => `${jobFamily(jobName)}${STEP_SEPARATOR}${stepName}`

const escapeRegExp = (text) => String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
/**
 * ci.yml(已 parse)→ (job 顯示名) → job 鍵 或 null(BL-482 (1):名字 ≠ 身分,M37)。顯示名 = job 的 name 範本把 `${{ … }}` 代進值,
 * matrix job 的 name 沒用到 matrix 值時 GitHub 另加 ` (值, 值)` 後綴。範本裡的運算式:帶單引號字串的(`a && 'X' || 'Y'` 這種挑名字)
 * 只認那幾個字串,其餘認任何字;好幾個 job 都對得上 → 取字面最長的那個,一樣長 = 認不出(null,不猜)。純函式。
 */
export function ciJobKeys(doc) {
  const jobs = doc && typeof doc === 'object' && doc.jobs && typeof doc.jobs === 'object' ? doc.jobs : null
  if (!jobs) return null
  const matchers = Object.entries(jobs).map(([key, job]) => {
    const template = typeof job?.name === 'string' ? job.name : key
    let literal = 0
    const source = template.split(/(\$\{\{[\s\S]*?\}\})/).map((part) => {
      if (!part.startsWith('${{')) { literal += part.length; return escapeRegExp(part) }
      const choices = [...part.matchAll(/'([^']*)'/g)].map((match) => match[1])
      if (!choices.length || !/&&|\|\|/.test(part)) return '.*?'
      literal += Math.min(...choices.map((choice) => choice.length))
      return `(?:${choices.map(escapeRegExp).join('|')})`
    }).join('')
    return { key, pattern: new RegExp(`^${source}(?:${MATRIX_SUFFIX_SOURCE})?$`), literal }
  })
  return (displayName) => {
    const hits = matchers.filter((matcher) => matcher.pattern.test(String(displayName ?? '')))
    if (!hits.length) return null
    const best = Math.max(...hits.map((hit) => hit.literal))
    const top = hits.filter((hit) => hit.literal === best)
    return top.length === 1 ? top[0].key : null
  }
}

/**
 * ci.yml(已 parse)→ 哪些 job 是彙整(skipJobs:fan-in 與全套兩種名字)、哪些步驟名是環境準備(setupSteps:uses: 的動作,
 * 與 run 每一行都是 SETUP_LINE 的),以及每個步驟名對到的 run 原文(runsByStep;突變確認找 A 跑哪幾支腳本用)。純函式。
 */
export function ciStepRoles(doc) {
  const jobs = doc && typeof doc === 'object' && doc.jobs && typeof doc.jobs === 'object' ? doc.jobs : null
  if (!jobs) return null
  const skipJobs = new Set([FULL_SUITE_CHECK_NAME, FULL_SUITE_SELECTIVE_NAME])
  if (jobs[FAN_IN_JOB]) skipJobs.add(typeof jobs[FAN_IN_JOB].name === 'string' ? jobs[FAN_IN_JOB].name : FAN_IN_JOB)
  // BL-482 (6):CI scope 是路由(依改動選 job,其他 job 的 if 讀它的輸出),不是檢查 —— 零捕獲與重疊的母體都扣掉,跟彙整在同一處宣告
  if (jobs[SCOPE_JOB]) skipJobs.add(typeof jobs[SCOPE_JOB].name === 'string' ? jobs[SCOPE_JOB].name : SCOPE_JOB)
  const skipJobKeys = new Set([FAN_IN_JOB, FULL_SUITE_JOB, SCOPE_JOB])
  const setupSteps = new Set()
  const runsByStep = new Map()
  for (const job of Object.values(jobs)) {
    for (const step of Array.isArray(job?.steps) ? job.steps : []) {
      if (step?.uses) { setupSteps.add(typeof step.name === 'string' ? step.name : `Run ${step.uses}`); continue }
      if (typeof step?.name !== 'string') continue
      const lines = commandLines(step.run)
      if (lines.length && lines.every((line) => SETUP_LINE.test(line))) setupSteps.add(step.name)
      else runsByStep.set(step.name, [...(runsByStep.get(step.name) || []), String(step.run ?? '')])
    }
  }
  // 同一個步驟名在一處是準備、另一處是檢查 → 不當準備(寧可多量,不吃掉檢查)
  for (const name of runsByStep.keys()) setupSteps.delete(name)
  return { skipJobs, skipJobKeys, setupSteps, runsByStep }
}

/**
 * 一次 run 的 job 清單(GitHub「list jobs for a workflow run」的 jobs[],每個 job 帶 steps[])→ Map<步驟鍵, 'caught' | 'passed' | 'unobserved'>。
 * caught = 步驟 failure 且它的 job 結論也是 failure(逾時、取消、啟動失敗的 job 裡的紅不算抓到);passed = 步驟 success;
 * 其餘(skipped / cancelled / null)= unobserved。分片合併:任一片 caught → caught;否則任一片 unobserved → unobserved;全 passed → passed。
 * 清單裡沒有的步驟 = 看不到(呼叫端一律當 unobserved,不當 passed)。純函式。
 */
export function stepOutcomes(jobs, { skipJobs = new Set(), skipJobKeys = new Set(), setupSteps = new Set(), jobKeyOf = null, unresolved = null } = {}) {
  const rank = { passed: 0, unobserved: 1, caught: 2 }
  const out = new Map()
  for (const job of Array.isArray(jobs) ? jobs : []) {
    const jobName = String(job?.name ?? '')
    if (!jobName || skipJobs.has(jobName)) continue
    // jobKeyOf(顯示名) → ci.yml 的 job 鍵(零捕獲;BL-482 (1));認不出 → 整個 job 不算,記進 unresolved(不拿顯示名頂替身分)
    const identity = jobKeyOf ? jobKeyOf(jobName) : jobName
    if (identity === null || identity === undefined) { unresolved?.add(jobName); continue }
    if (jobKeyOf && skipJobKeys.has(identity)) continue
    const jobFailed = lower(job.conclusion) === 'failure'
    // BL-482 (5):同一個 job 裡前面有步驟被取消,後面 if: always() 的步驟拿不到前提接著紅 = 取消造成的,不算抓到
    let cancelledBefore = false
    let brokenBefore = false
    for (const step of Array.isArray(job.steps) ? job.steps : []) {
      const name = String(step?.name ?? '')
      const conclusion = lower(step?.conclusion)
      const marks = () => { if (conclusion === 'cancelled') cancelledBefore = true; if (conclusion === 'failure' || conclusion === 'cancelled') brokenBefore = true }
      if (!name || PLATFORM_STEP.test(name) || setupSteps.has(name)) { marks(); continue }
      // 前面沒有步驟紅 / 取消卻跳過 = 條件不成立(例 if: matrix.part == 'a' 在 (b) 格),這一格沒有這一步:不記,免得合格後把別格的「綠」蓋成看不到
      if (conclusion === 'skipped' && !brokenBefore) continue
      const outcome = conclusion === 'success' ? 'passed' : conclusion === 'failure' && jobFailed && !cancelledBefore ? 'caught' : 'unobserved'
      marks()
      const key = stepKey(identity, name)
      if (!out.has(key) || rank[outcome] > rank[out.get(key)]) out.set(key, outcome)
    }
  }
  return out
}

/**
 * 零捕獲的母體(BL-482 (1)(2)(6)):現行 ci.yml 每個檢查步驟一個鍵 stepKey(job 鍵, 步驟名) —— 與重疊同一種鍵,matrix 各格 / 分片同一步合成一個;
 * 扣掉彙整與路由 job(skipJobKeys)、uses: 動作與只裝東西的步驟(setupSteps)、沒有名字的步驟(GitHub 顯示名對不回 ci.yml)。
 * byRun = run 內容 → 現行鍵(步驟搬到別的 job 時,用「那一步跑的指令」對回現在跑它的步驟)。純函式;讀不懂 → null。
 */
export function ciStepUniverse(doc) {
  const roles = ciStepRoles(doc)
  if (!roles) return null
  const keys = []
  const byRun = new Map()
  const prerequisites = new Set()
  for (const [jobKey, job] of Object.entries(doc.jobs)) {
    if (roles.skipJobKeys.has(jobKey)) continue
    for (const step of Array.isArray(job?.steps) ? job.steps : []) {
      if (typeof step?.name !== 'string' || typeof step.run !== 'string' || roles.setupSteps.has(step.name) || PLATFORM_STEP.test(step.name)) continue
      const key = stepKey(jobKey, step.name)
      if (keys.includes(key)) continue
      keys.push(key)
      const lines = commandLines(step.run)
      if (lines.length && lines.every((line) => BUILD_PREREQUISITE_LINE.test(line))) prerequisites.add(key)
      const text = lines.join('\n')
      byRun.set(text, [...(byRun.get(text) || []), key])
    }
  }
  return { keys, byRun, prerequisites, roles }
}

/** ci.yml(已 parse)→ (job 鍵, 步驟名) → 那一步的 run 內容(去註解、去空行)。純函式。 */
function runTextOf(doc, jobKey, stepName) {
  const step = (doc?.jobs?.[jobKey]?.steps || []).find((item) => item?.name === stepName && typeof item.run === 'string')
  return step ? commandLines(step.run).join('\n') : null
}

/**
 * 零捕獲(BL-482):窗內每一次失敗或被取代(取消)的 PR CI,依那次 head_sha 的 ci.yml 把 job 顯示名還原成 job 鍵(ciJobKeys),
 * 每一步記 抓到 / 跑完(機會)。母體 = 現行 ci.yml 的步驟(ciStepUniverse);歷史上的鍵不在母體 → 用 run 內容對回現行唯一那一步,對不回就不算。
 * 候選 = 一次都沒抓到、而且跑完至少 minOpportunities 次;跑完不到 = 量不到(沒觀察到 ≠ 沒發生,M37 第八種形狀),另列、不當候選。
 * 抓到 / 看不到的判法與重疊同一支 stepOutcomes(取消後 always() 連帶紅不算、條件不成立的跳過不記)。
 * runs = [{ id, head_sha }];jobsByRun = Map(id → jobs);docsBySha = Map(sha → 那一版 ci.yml 或 null)。
 * 有 run 的 ci.yml 讀不到、或有紅的 job 顯示名認不出 → ok: false(那次可能藏著真擋,不讀成零捕獲)。純函式。
 */
export function zeroCatchSteps({ runs, jobsByRun, docsBySha, currentDoc, minOpportunities }) {
  const universe = ciStepUniverse(currentDoc)
  if (!universe) return { ok: false, reason: '現行 ci.yml 讀不懂(沒有 jobs),排不出母體' }
  const tally = new Map(universe.keys.map((key) => [key, { caught: 0, opportunities: 0 }]))
  const unreadableShas = new Set()
  const unresolvedFailed = new Set()
  for (const run of Array.isArray(runs) ? runs : []) {
    const jobs = jobsByRun instanceof Map ? jobsByRun.get(String(run.id)) : null
    const doc = docsBySha instanceof Map ? docsBySha.get(String(run.head_sha)) : null
    if (!Array.isArray(jobs)) return { ok: false, reason: `run ${run.id} 的 job 清單沒讀到` }
    if (!doc?.jobs) { unreadableShas.add(String(run.head_sha)); continue }
    const roles = ciStepRoles(doc)
    const jobKeyOf = ciJobKeys(doc)
    const unresolved = new Set()
    const outcomes = stepOutcomes(jobs, { skipJobs: roles.skipJobs, skipJobKeys: roles.skipJobKeys, setupSteps: roles.setupSteps, jobKeyOf, unresolved })
    for (const name of unresolved) if (jobs.some((job) => job?.name === name && lower(job.conclusion) === 'failure')) unresolvedFailed.add(name)
    // 一次 run 裡對回現行同一步的(舊版好幾個 job 各跑同一條指令,BL-499 收成一個 job 之前的瀏覽器建置)只算一次機會;
    // 其中任一個擋下 = 這一次擋下(0.1.0-beta.167:否則 build-browser-artifact 那一步的跑完次數是 497,其他步驟最多 52)
    const thisRun = new Map()
    for (const [key, outcome] of outcomes) {
      let current = tally.has(key) ? key : null
      if (!current) {
        const at = key.indexOf(STEP_SEPARATOR)
        const moved = universe.byRun.get(runTextOf(doc, key.slice(0, at), key.slice(at + STEP_SEPARATOR.length))) || []
        current = moved.length === 1 ? moved[0] : null
      }
      if (!current || outcome === 'unobserved') continue
      thisRun.set(current, thisRun.get(current) === 'caught' ? 'caught' : outcome)
    }
    for (const [current, outcome] of thisRun) {
      const row = tally.get(current)
      row.opportunities += 1
      if (outcome === 'caught') row.caught += 1
    }
  }
  if (unreadableShas.size) return { ok: false, reason: `${unreadableShas.size} 個 head_sha 的 ci.yml 讀不到(git 與 contents API 都沒有),還原不了 job 鍵` }
  if (unresolvedFailed.size) return { ok: false, reason: `紅過的 job 顯示名對不回那一版 ci.yml 的 job 鍵:${[...unresolvedFailed].sort().join('、')}` }
  const rows = [...tally.entries()].map(([key, row]) => ({ key, ...row }))
  return {
    ok: true,
    caught: rows.filter((row) => row.caught > 0).length,
    candidates: rows.filter((row) => row.caught === 0 && row.opportunities >= minOpportunities && !universe.prerequisites.has(row.key)).map((row) => row.key).sort(),
    prerequisites: universe.prerequisites.size,
    unmeasured: rows.filter((row) => row.caught === 0 && row.opportunities < minOpportunities && !universe.prerequisites.has(row.key)).map((row) => ({ key: row.key, opportunities: row.opportunities })).sort((a, b) => a.key.localeCompare(b.key)),
    universe: rows.length,
    // 每一步的擋下 / 跑完次數(BL-526:CI 各檢查的成本以 job 鍵加總,defense-health.mjs ciJobCost 讀)
    rows: rows.map((row) => ({ ...row })).sort((a, b) => a.key.localeCompare(b.key)),
  }
}

/**
 * 讀回的 run 清單 + 每次的 job 清單 → 可用的歷史與被排除的那幾次(每次附理由)。純函式。
 * 只看最後結論 failure 的 run(零捕獲「真的擋下過東西」同一個定義);第 2 次以上嘗試仍紅 → 整次不算(見檔頭 3d);
 * job 清單沒讀到 → 整次不算;一步 caught 都沒有(全是彙整 / 準備 / 取消 / 逾時)→ 整次不算。
 *
 * 「抓到東西」只算新抓到的那一次(fresh):同一條分支(head_branch)依時間排,一步上一次被看到時已經是 caught、這次還是 caught
 * = 同一件事還沒修好(stale),不是又抓到一次。沒這一條,一道一直紅著的步驟會跟之後每一道新紅的步驟「一起紅」,
 * 被讀成它涵蓋了它們(2026-12-11 真實歷史第一輪:9 個候選有 5 個的 B 是同一道連紅好幾輪的步驟)。
 * 每一步的「上一次被看到」= 這條分支上最近一次看得到它的 run:綠的 run 讓整條分支歸零(全部不是 caught);
 * 紅的 run 只更新它看得到的步驟;被排除的那幾次不更新(當作沒看到)。窗口最早那一次之前看不到 → 當作新抓到(近似,方向:多算 fresh)。
 */
export function historyRuns({ runs, jobsByRun, roles }) {
  const usable = []
  const excluded = []
  const ordered = (Array.isArray(runs) ? runs : []).filter((run) => run && run.id != null)
    .sort((x, y) => String(x.created_at ?? '').localeCompare(String(y.created_at ?? '')) || Number(x.id) - Number(y.id))
  const lastSeen = new Map()
  for (const run of ordered) {
    // 「新抓到」以 workflow + 分支為單位(PR CI 與排程同一條 main 也互不影響;檔頭 3h)
    const branch = `${run.workflow_id ?? ''}\u0000${String(run.head_branch ?? '')}`
    const conclusion = lower(run.conclusion)
    if (conclusion === 'success') { lastSeen.set(branch, new Map()); continue }
    // BL-482 (5):被下一次推送取代(取消)的 run 裡,job 自己跑完才紅的也是真擋(stepOutcomes 已排除取消造成的連帶紅)
    if (conclusion !== 'failure' && conclusion !== 'cancelled') continue
    const runId = String(run.id)
    if (Number(run.run_attempt) >= 2) { excluded.push({ runId, why: `第 ${run.run_attempt} 次嘗試仍紅:分不出儀器失效與真紅` }); continue }
    const jobs = jobsByRun instanceof Map ? jobsByRun.get(runId) : jobsByRun?.[runId]
    const superseded = conclusion === 'cancelled'
    // 取消的 run 大多沒有真紅:沒讀到 job 清單 / 沒有一步抓到就略過,不記成「不算的失敗」
    if (!Array.isArray(jobs)) { if (!superseded) excluded.push({ runId, why: 'job 清單沒讀到' }); continue }
    const outcomes = stepOutcomes(jobs, roles)
    if (![...outcomes.values()].includes('caught')) { if (!superseded) excluded.push({ runId, why: '沒有一步算得上抓到(紅的只有彙整 / 環境準備 / 取消 / 逾時)' }); continue }
    const prior = lastSeen.get(branch) || new Map()
    const fresh = new Set([...outcomes].filter(([key, outcome]) => outcome === 'caught' && prior.get(key) !== 'caught').map(([key]) => key))
    usable.push({ runId, branch: String(run.head_branch ?? ''), outcomes, fresh })
    const next = new Map(prior)
    for (const [key, outcome] of outcomes) if (outcome !== 'unobserved') next.set(key, outcome)
    lastSeen.set(branch, next)
  }
  return { usable, excluded }
}

/**
 * 每一對有序的步驟 (A, B),A 在窗內至少新抓到一次(fresh):a = 那一次 B 也新抓到、b = 那一次 B 有跑完而且綠、
 * c = B 新抓到的那幾次 A 有跑完而且綠、blind = A 新抓到時 B 看不到(沒跑完,或 B 早就紅著、這次的紅說明不了它抓不抓得到 A 的那件事)。
 * stillAlone = A 連紅期間(不是新抓到)B 有跑完而且綠的次數。
 * 只回 a + b ≥ 1 的對。純函式。usable 的每一筆 = { outcomes, fresh }(fresh 缺 = 每一個 caught 都算新抓到)。
 */
export function overlapCounts(usable) {
  const freshOf = (run) => run.fresh ?? new Set([...run.outcomes].filter(([, outcome]) => outcome === 'caught').map(([key]) => key))
  const caughtIn = new Map()
  const keys = new Set()
  usable.forEach((run, index) => {
    for (const key of run.outcomes.keys()) keys.add(key)
    for (const key of freshOf(run)) caughtIn.set(key, [...(caughtIn.get(key) || []), index])
  })
  const pairs = []
  for (const [a, aRuns] of caughtIn) {
    for (const b of keys) {
      if (b === a) continue
      let together = 0
      let onlyA = 0
      let blind = 0
      const blindRuns = []
      const togetherRuns = []
      for (const index of aRuns) {
        const run = usable[index]
        const outcome = run.outcomes.get(b)
        if (outcome === 'caught' && freshOf(run).has(b)) { together += 1; if (run.runId !== undefined) togetherRuns.push(String(run.runId)) }
        else if (outcome === 'passed') onlyA += 1
        else { blind += 1; if (run.runId !== undefined) blindRuns.push(String(run.runId)) }
      }
      if (!together && !onlyA) continue
      let onlyB = 0
      for (const index of caughtIn.get(b) || []) if (usable[index].outcomes.get(a) === 'passed') onlyB += 1
      const stillAlone = usable.filter((run) => run.outcomes.get(a) === 'caught' && run.outcomes.get(b) === 'passed' && !freshOf(run).has(a)).length
      // togetherRuns:一起紅的 run —— 判之前要逐輪讀兩邊紅的是不是同一件事
      // blindRuns(BL-482 (7)):A 新抓到、B 那次看不到的 run —— 反例的候選,要逐次讀內容才判得了涵蓋與否
      pairs.push({ a, b, together, onlyA, stillAlone, onlyB, blind, blindRuns, togetherRuns })
    }
  }
  return pairs.sort((x, y) => y.together - x.together || x.a.localeCompare(y.a) || x.b.localeCompare(y.b))
}

/**
 * 判定(純函式):
 *   unmeasured —— 沒有可用的失敗 run;或沒有任何一對「A 紅時 B 跑完」達到 minTogether 次(儀器沒有能力看到重疊,不等於沒重疊);
 *   measured   —— candidates = a ≥ minTogether 而且 A 從沒單獨紅過(b = 0、stillAlone = 0)的對(mutual = 反方向也是候選);
 *                 distinctPairs = 量得到而且 A 單獨紅過(抓過 B 沒抓到的東西 = 證明不涵蓋);insufficientPairs = a + b < minTogether(看不夠)。
 */
export function overlapVerdict({ usable, excluded = [], minTogether = OVERLAP_MIN_TOGETHER }) {
  const base = { usableRuns: usable.length, excluded, minTogether }
  if (!usable.length) {
    return { ...base, state: 'unmeasured', reason: excluded.length ? `窗內 ${excluded.length} 次失敗全部不算(${[...new Set(excluded.map((item) => item.why))].join(' / ')})` : '窗內沒有失敗的 PR CI(或資料是空的)—— 沒有東西可比,不等於沒重疊' }
  }
  const pairs = overlapCounts(usable)
  const measurable = pairs.filter((pair) => pair.together + pair.onlyA >= minTogether)
  if (!measurable.length) {
    return { ...base, state: 'unmeasured', reason: `沒有任何一步「抓到東西時另一步也有跑完」達 ${minTogether} 次 —— 看不到,不等於沒重疊`, insufficientPairs: pairs.length }
  }
  const wasAlone = (pair) => pair.onlyA > 0 || pair.stillAlone > 0
  const isCandidate = (pair) => pair.together >= minTogether && !wasAlone(pair)
  const candidateKeys = new Set(measurable.filter(isCandidate).map((pair) => `${pair.a}\u0000${pair.b}`))
  const candidates = measurable.filter(isCandidate).map((pair) => ({ ...pair, mutual: candidateKeys.has(`${pair.b}\u0000${pair.a}`) }))
  return {
    ...base,
    state: 'measured',
    candidates,
    measurablePairs: measurable.length,
    distinctPairs: measurable.filter(wasAlone).length,
    insufficientPairs: pairs.length - measurable.length,
  }
}

/**
 * 突變確認的判定(純函式;規格 (2)):baseline = 沒突變時跑 B 的結果、results = A 的每個突變套上後跑 B 的結果,
 * 形狀 { measured, red, detail }。沒有突變組 → 量不到(不判重疊);B 沒突變時就不綠 / 有一次沒量到 → 量不到;
 * 每個突變 B 都紅 → covered(A 被 B 涵蓋);有一個 B 沒紅 → not-covered(A 抓得到 B 抓不到的東西)。
 */
export function judgeMutationCoverage({ mutants, baseline, results }) {
  if (!Array.isArray(mutants) || !mutants.length) return { verdict: 'unmeasured', reason: 'A 沒有可跨跑的突變組', missed: [] }
  if (!baseline?.measured) return { verdict: 'unmeasured', reason: `B 沒突變時沒量到:${baseline?.detail || '沒有讀回'}`, missed: [] }
  if (baseline.red) return { verdict: 'unmeasured', reason: 'B 沒突變時就紅,交叉跑沒有意義', missed: [] }
  if (!Array.isArray(results) || results.length !== mutants.length) return { verdict: 'unmeasured', reason: `突變 ${mutants.length} 個、結果 ${Array.isArray(results) ? results.length : 0} 個,對不上`, missed: [] }
  const blind = results.map((result, index) => ({ result, id: mutants[index].id })).filter(({ result }) => !result?.measured)
  if (blind.length) return { verdict: 'unmeasured', reason: `${blind.length} 個突變跑 B 沒量到(${blind.map(({ id, result }) => `${id}:${result?.detail || '沒有讀回'}`).join(';')})`, missed: [] }
  const missed = results.map((result, index) => ({ result, id: mutants[index].id })).filter(({ result }) => !result.red).map(({ id }) => id)
  return missed.length ? { verdict: 'not-covered', reason: `B 沒抓到 A 的 ${missed.length} 個突變`, missed } : { verdict: 'covered', reason: `A 的 ${mutants.length} 個突變 B 全部紅`, missed: [] }
}

/**
 * 交叉跑(注入式):mutants = [{ id, file, apply(原文) → 突變後原文 }];runB() → { measured, red, detail };
 * readText / writeText 讀寫 file。先跑一次沒突變的 B,再逐個套上 → 跑 B → 寫回原文並讀回比對(寫回不一致就丟錯,不往下跑)。
 * 突變沒套上(apply 回原文)= 那一個量不到。回傳 { baseline, results },交給 judgeMutationCoverage。
 */
export function crossRunMutants({ mutants, runB, readText, writeText }) {
  const baseline = runB()
  const results = []
  for (const mutant of mutants) {
    const original = readText(mutant.file)
    if (typeof original !== 'string') { results.push({ measured: false, red: false, detail: `${mutant.file} 讀不到` }); continue }
    const mutated = mutant.apply(original)
    if (typeof mutated !== 'string' || mutated === original) { results.push({ measured: false, red: false, detail: '突變沒套上(找不到要改的那一段)' }); continue }
    writeText(mutant.file, mutated)
    try { results.push(runB()) } finally {
      writeText(mutant.file, original)
      if (readText(mutant.file) !== original) throw new Error(`${mutant.file} 寫回原文後讀回不一致,停止交叉跑`)
    }
  }
  return { baseline, results }
}

/** run 原文裡 `node scripts/….mjs` 與 `npm run <名>`(遞移展開 package.json scripts)跑到的腳本;經共用跑法點名的閘算那支閘,不算共用跑法自己。純函式。 */
export function scriptsOfRun(run, packageScripts = {}, depth = 0) {
  const found = new Set()
  for (const line of commandLines(run)) {
    for (const match of line.matchAll(/\bnode\s+(?:--\S+\s+)*(scripts\/[\w./-]+\.mjs)\b/g)) if (match[1] !== GATE_META_ENTRYPOINT) found.add(match[1])
    for (const gate of gateMetaCommandTargets(line)) found.add(gate)
    for (const match of line.matchAll(/\bnpm run\s+(?:--silent\s+)?([\w:.-]+)/g)) {
      const body = packageScripts[match[1]]
      if (typeof body === 'string' && depth < 5) for (const script of scriptsOfRun(body.replace(/&&/g, '\n'), packageScripts, depth + 1)) found.add(script)
    }
  }
  return [...found].sort()
}

/**
 * A 這一步有沒有可跨跑的突變組(只做靜態判斷,不 import 閘 —— 閘被 import 會直接跑起來)。純函式;readScript(路徑) → 原文或 null。
 * 可跨跑 = 這一步跑到的每一支腳本都 `export const MUTANTS`、而且有 isDirectRun 守門(import 不會跑起來);
 * 其餘一律量不到並附理由。多數閘的突變只在自己的量測裡注入(DOM / CSS / 記憶體裡的原文),別的檢查看不到,本來就跨不過去。
 */
export function stepMutantSource({ step, roles, packageScripts, readScript, sharedWith = null }) {
  const stepName = String(step).slice(String(step).indexOf(STEP_SEPARATOR) + STEP_SEPARATOR.length)
  const runs = [...new Set(roles?.runsByStep?.get(stepName) || [])]
  if (!runs.length) return { state: 'unmeasured', reason: 'ci.yml 找不到這個步驟名的 run', scripts: [] }
  if (runs.length > 1) return { state: 'unmeasured', reason: `ci.yml 有 ${runs.length} 段不同的 run 叫這個步驟名,對不出是哪一段`, scripts: [] }
  // BL-482 (7):B 也跑的腳本(兩邊共用的建置前提,例 build-storybook 的產生器)不算 A 的檢查 —— 突變它,B 紅只證明前提壞了
  const bRuns = sharedWith ? [...new Set(roles?.runsByStep?.get(String(sharedWith).slice(String(sharedWith).indexOf(STEP_SEPARATOR) + STEP_SEPARATOR.length)) || [])] : []
  const shared = new Set(bRuns.flatMap((run) => scriptsOfRun(run, packageScripts)))
  const scripts = scriptsOfRun(runs[0], packageScripts).filter((script) => !shared.has(script))
  if (!scripts.length) return { state: 'unmeasured', reason: '這一步沒有跑任何 scripts/*.mjs(對不到突變組)', scripts }
  const missing = []
  for (const script of scripts) {
    const text = readScript(script)
    if (typeof text !== 'string') missing.push(`${script}(讀不到)`)
    else if (!/^export const MUTANTS\b/m.test(text)) missing.push(`${script}(沒有匯出 MUTANTS)`)
    else if (!/isDirectRun\(import\.meta\.url\)/.test(text)) missing.push(`${script}(有匯出 MUTANTS,但沒有 isDirectRun 守門,import 會直接跑起來)`)
  }
  if (missing.length) return { state: 'unmeasured', reason: `突變組跨不過去:${missing.join('、')}`, scripts }
  return { state: 'importable', reason: '每支都匯出 MUTANTS 且 import 安全(載入後還要每個突變都是 { id, file, apply } 才跑得了)', scripts }
}

/**
 * 排程 run 該讀哪幾次的 job 清單(純函式;檔頭 3h):runs = 一支排程 workflow 的排程 run 清單。依時間排,
 * keep = 綠的每一次 + 每段連紅的第一次(窗口最早那一次就是紅 = 當作連紅的第一次),fetch = keep 裡紅的那幾次(要讀 job 清單)。
 * 連紅中途的那幾次不交給 historyRuns(交了會被算成「job 清單沒讀到」而排除,讀數看起來像讀不全)。
 */
export function scheduledRunsToRead(runs) {
  const ordered = (Array.isArray(runs) ? runs : []).filter((run) => run && run.id != null)
    .sort((x, y) => String(x.created_at ?? '').localeCompare(String(y.created_at ?? '')) || Number(x.id) - Number(y.id))
  const keep = []
  let previous = null
  for (const run of ordered) {
    const conclusion = lower(run.conclusion)
    if (conclusion === 'success') keep.push(run)
    else if (conclusion === 'failure' && previous !== 'failure') keep.push(run)
    if (conclusion === 'success' || conclusion === 'failure') previous = conclusion
  }
  return { keep, fetch: keep.filter((run) => lower(run.conclusion) === 'failure') }
}

/** 幾份 workflow 的角色合成一份(PR CI + 各支排程;任一份是彙整 / 準備就算)。純函式;任一份讀不懂 = null。 */
export function mergeStepRoles(rolesList) {
  if (!Array.isArray(rolesList) || !rolesList.length || rolesList.some((roles) => !roles)) return null
  const runsByStep = new Map()
  for (const roles of rolesList) for (const [name, runs] of roles.runsByStep) runsByStep.set(name, [...(runsByStep.get(name) || []), ...runs])
  const setupSteps = new Set(rolesList.flatMap((roles) => [...roles.setupSteps]).filter((name) => !runsByStep.has(name)))
  return { skipJobs: new Set(rolesList.flatMap((roles) => [...roles.skipJobs])), skipJobKeys: new Set(rolesList.flatMap((roles) => [...(roles.skipJobKeys || [])])), setupSteps, runsByStep }
}

/**
 * 判一次(純函式):history = { ok, window, runs, jobsByRun } 或 { ok: false, reason }(readDefenseHealth 交來,與零捕獲同一次讀回;
 * 零捕獲量不到它就交 ok: false,這裡照抄理由);doc = 已 parse 的 workflow(PR CI 一份,或連同排程的陣列)。讀不到 / 讀不懂 = 量不到。
 */
export function measureOverlap({ history, doc, minTogether = OVERLAP_MIN_TOGETHER }) {
  if (!history?.ok) return { state: 'unmeasured', reason: history?.reason || 'CI 歷史沒有讀回', candidates: [] }
  const roles = Array.isArray(doc) ? mergeStepRoles(doc.map((one) => ciStepRoles(one))) : ciStepRoles(doc)
  if (!roles) return { state: 'unmeasured', reason: 'workflow 讀不懂(沒有 jobs),分不出彙整與環境準備', candidates: [] }
  const { usable, excluded } = historyRuns({ runs: history.runs, jobsByRun: history.jobsByRun, roles })
  const verdict = overlapVerdict({ usable, excluded, minTogether })
  // 名字已經不在任何一支 workflow 的步驟:沒有東西可以退場或合併,也記不了判定(檔頭 3i)
  // 名字還在、但已經搬離那個 job 的也一樣;認不出是哪個 job(ciJobKeys 回 null)就照列,不默默丟
  const docs = [doc].flat()
  const jobKeyReaders = docs.map((one) => ciJobKeys(one))
  const isGone = (pair) => {
    const at = pair.a.indexOf(STEP_SEPARATOR)
    const [jobName, stepName] = [pair.a.slice(0, at), pair.a.slice(at + STEP_SEPARATOR.length)]
    if (!roles.runsByStep.has(stepName)) return true
    const homes = docs.map((one, index) => one?.jobs?.[jobKeyReaders[index]?.(jobName)]).filter(Boolean)
    return homes.length > 0 && !homes.some((home) => (home.steps || []).some((step) => step?.name === stepName))
  }
  const gone = [...new Set((verdict.candidates || []).filter(isGone).map((pair) => pair.a))]
  return { window: history.window, ...verdict, ...(verdict.candidates && { candidates: verdict.candidates.filter((pair) => !isGone(pair)), gone }), roles }
}

/** 給人看的幾行(候選逐對列 a / b / c 與突變確認的第一步)。純函式。 */
export function formatOverlapLines(result) {
  if (result?.state !== 'measured') return [`檢查重疊:量不到 —— ${result?.reason || '沒有讀回'}`]
  const scheduled = Array.isArray(result.scheduled) ? `;排程 ${result.scheduled.length} 支${result.scheduledUnread?.length ? `(讀不到 ${result.scheduledUnread.join('、')})` : ''}` : ''
  const lines = [`檢查重疊:最近 ${result.window ?? '?'} 次 PR CI${scheduled},可用的失敗 ${result.usableRuns ?? '?'} 次(不算 ${result.excluded?.length ?? '?'} 次);量得到 ${result.measurablePairs} 對,其中 ${result.distinctPairs} 對證明不涵蓋、候選 ${result.candidates?.length ?? 0} 對;看不夠 ${result.insufficientPairs} 對`]
  if (result.gone?.length) lines.push(`  不列(這個名字的步驟現在的 workflow 已經沒有,或已搬離那個 job;改名、搬家後從零累積):${result.gone.join('、')}`)
  for (const pair of result.candidates || []) {
    const source = pair.mutantSource ? `;突變確認:${pair.mutantSource.state === 'importable' ? '可跨跑' : '量不到'}(${pair.mutantSource.reason})` : ''
    const counter = pair.blindRuns?.length ? `;反例待讀(A 紅、B 看不到):run ${pair.blindRuns.join('、')}` : ''
    lines.push(`  候選:${pair.a} 紅時 ${pair.b} 也紅 —— a=${pair.together} b=${pair.onlyA} c=${pair.onlyB} 看不到=${pair.blind}${pair.mutual ? '(反方向也是)' : ''}${pair.togetherRuns?.length ? `;一起紅:run ${pair.togetherRuns.join('、')}` : ''}${counter}${source}`)
  }
  return lines
}

/** 讀本 repo 的 ci.yml(js-yaml);讀不到 = null。 */
export async function readCiDoc(root = REPO_ROOT, file = 'ci.yml') {
  try {
    const { load } = await import('js-yaml')
    return load(readFileSync(join(root, '.github', 'workflows', file), 'utf8'))
  } catch { return null }
}

/** 每個候選的突變確認第一步:A 這一步的突變組跨不跨得過去(靜態;見 stepMutantSource)。 */
export function candidateMutantSources(result, { packageScripts, readScript }) {
  return (result?.candidates || []).map((pair) => ({ ...pair, mutantSource: stepMutantSource({ step: pair.a, roles: result.roles, packageScripts, readScript, sharedWith: pair.b }) }))
}

// 直接跑:node scripts/lib/defense-overlap.mjs [--json] [--repo=<owner/repo>] —— 只讀,讀法 = release:status 防線健康那一份
//(release-orchestrator defenseHealthForReport → readDefenseHealth;每個請求都是 GET)。只是報告,不是閘:量得到 / 量不到都 exit 0;丟錯才非 0。
// 不用頂層 await:release-orchestrator → defense-health → 本檔是一個環,本檔還在求值時等它會卡死(Node 報 unsettled top-level await、exit 13);
// 用 then 讓本檔先求值完,環上再回來讀本檔時已經是求值完的模組。
if (isDirectRun(import.meta.url)) {
  const args = process.argv.slice(2)
  import('../tools/release-orchestrator.mjs').then(({ defenseHealthForReport, loadReleaseWorkflow, scheduledMonitorsForReport }) => {
    const repository = args.find((arg) => arg.startsWith('--repo='))?.slice('--repo='.length) || loadReleaseWorkflow().automation.repository
    const health = defenseHealthForReport(repository, scheduledMonitorsForReport(repository))
    if (health?.error) throw new Error(health.error)
    if (args.includes('--json')) console.log(JSON.stringify({ repository, ...health.overlap }, null, 2))
    else for (const line of formatOverlapLines(health.overlap)) console.log(line)
  }).catch((error) => { console.error(error?.stack || String(error)); process.exitCode = 1 })
}
