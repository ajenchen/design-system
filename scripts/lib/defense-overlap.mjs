// 檢查重疊(CI 檢查重疊偵測;0.1.0-beta.162,規格 = 協調者草稿「CI 檢查重疊偵測」的 (1)(2)(5)(6)):
// 兩道 CI 步驟在驗同一件事時,出錯兩道一起紅 —— 兩道都「擋過東西」,零捕獲(defense-health.mjs zeroCatchCandidates)永遠列不到它們。
// 本檔量「A 紅的時候 B 是不是一定也紅」,列出候選交 /knowledge-prune 判合併或退場;不自動刪任何東西。
//
// 分兩層,同 defense-health.mjs:純函式(判定,scripts/test-defense-overlap.mjs 用判定表測)與讀法(注入式)。
// 讀 CI 歷史不另寫讀法:readStepHistory 把 defense-health.mjs 的 readDefenseHealth(零捕獲那一份讀法)整支叫一次,
// 只在它的 githubBatch 外面包一層記下回應 —— 篩選、驗證、0 筆 ≠ 沒有、讀不全 = 量不到,全照它;它判零捕獲量不到,這裡就量不到。
// 它沒有把每一步(job › step)的結果交出來(只交失敗的 job 名),所以這層轉接從它讀回的同一份 job 清單取 steps;
// 接防線健康(規格 (3))時改成由它直接交出,見 overlap-impl 報告「接防線健康要改的行」。
//
// M37 三問:
// (1) 要保證的性質:「A 抓到的每一件事,B 也抓得到」(A 被 B 涵蓋 → A 沒有多抓到任何東西,才可能是可以合併或退場的那一道)。
// (2) 實際拿來判的值:
//     歷史 —— 最近 CI_HISTORY_WINDOW 次 PR CI(與零捕獲同一個窗)裡 A 新抓到東西的那幾次(同一條分支上它前一次被看到時不是紅的;
//     連紅好幾輪 = 同一件事,只算第一次):B 也新抓到 = a,B 有跑完而且綠 = b;B 新抓到、A 有跑完而且綠 = c。
//     候選 = a ≥ OVERLAP_MIN_TOGETHER 且 b = 0。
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
// 讀數鍵(接防線健康時用,規格 (3)):defense-health/overlap/<A 的步驟鍵>,讀數放 detail。

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { CI_HISTORY_WINDOW, readDefenseHealth } from './defense-health.mjs'
import { FAN_IN_JOB } from './ci-job-names.mjs'
import { FULL_SUITE_CHECK_NAME, FULL_SUITE_SELECTIVE_NAME } from './ci-full-suite.mjs'
import { isDirectRun } from './direct-run.mjs'

const REPO_ROOT = fileURLToPath(new URL('../..', import.meta.url))

/**
 * 一起紅幾次才列候選(k)。AI 推導,不是 user 定的值:一次一起紅可能只是一個壞 commit 同時弄壞兩件不相干的事;
 * 兩次以上、而且 A 從沒單獨紅過,才值得拿突變確認。候選不是判決 —— 列錯的由突變確認(多半「量不到」)與 /knowledge-prune 收,
 * 漏列的沒有人會再看到,所以取能排除單次巧合的最小值。
 */
export const OVERLAP_MIN_TOGETHER = 2
/** 觀察窗 = 零捕獲那一份讀法的窗(同一次讀回,不另開一個窗;值與理由住 defense-health.mjs CI_HISTORY_WINDOW)。 */
export const OVERLAP_WINDOW = CI_HISTORY_WINDOW
/** 步驟鍵:`<job 名(去掉分片後綴)> › <step 名>`。 */
export const STEP_SEPARATOR = ' › '
/** 分片後綴 ` (2/6)` / `(0/3)`:同一個 job 切成幾片跑同一組步驟,合成一步看(與 defense-health.mjs 假紅歸族去後綴同一個樣式)。 */
const SHARD_SUFFIX = /\s*\(\d+\/\d+\)$/
/** GitHub 自己加的步驟(不是 ci.yml 寫的檢查)。 */
const PLATFORM_STEP = /^(?:Set up job|Complete job|Post .+)$/
/** 只裝東西、不判對錯的指令(ci.yml run 每一行都是這幾種,那一步才算環境準備)。 */
const SETUP_LINE = /^(?:npm run --silent setup:dependencies|npx --no-install playwright install\b.*|node scripts\/ci-install-cjk-font\.mjs|(?:sudo )?(?:DEBIAN_FRONTEND=\S+ )*apt-get\b.*)$/

const lower = (value) => String(value ?? '').toLowerCase()
const commandLines = (run) => String(run ?? '').split('\n').map((line) => line.trim()).filter((line) => line && !line.startsWith('#'))

export const stepKey = (jobName, stepName) => `${String(jobName).replace(SHARD_SUFFIX, '')}${STEP_SEPARATOR}${stepName}`

/**
 * ci.yml(已 parse)→ 哪些 job 是彙整(skipJobs:fan-in 與全套兩種名字)、哪些步驟名是環境準備(setupSteps:uses: 的動作,
 * 與 run 每一行都是 SETUP_LINE 的),以及每個步驟名對到的 run 原文(runsByStep;突變確認找 A 跑哪幾支腳本用)。純函式。
 */
export function ciStepRoles(doc) {
  const jobs = doc && typeof doc === 'object' && doc.jobs && typeof doc.jobs === 'object' ? doc.jobs : null
  if (!jobs) return null
  const skipJobs = new Set([FULL_SUITE_CHECK_NAME, FULL_SUITE_SELECTIVE_NAME])
  if (jobs[FAN_IN_JOB]) skipJobs.add(typeof jobs[FAN_IN_JOB].name === 'string' ? jobs[FAN_IN_JOB].name : FAN_IN_JOB)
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
  return { skipJobs, setupSteps, runsByStep }
}

/**
 * 一次 run 的 job 清單(GitHub「list jobs for a workflow run」的 jobs[],每個 job 帶 steps[])→ Map<步驟鍵, 'caught' | 'passed' | 'unobserved'>。
 * caught = 步驟 failure 且它的 job 結論也是 failure(逾時、取消、啟動失敗的 job 裡的紅不算抓到);passed = 步驟 success;
 * 其餘(skipped / cancelled / null)= unobserved。分片合併:任一片 caught → caught;否則任一片 unobserved → unobserved;全 passed → passed。
 * 清單裡沒有的步驟 = 看不到(呼叫端一律當 unobserved,不當 passed)。純函式。
 */
export function stepOutcomes(jobs, { skipJobs = new Set(), setupSteps = new Set() } = {}) {
  const rank = { passed: 0, unobserved: 1, caught: 2 }
  const out = new Map()
  for (const job of Array.isArray(jobs) ? jobs : []) {
    const jobName = String(job?.name ?? '')
    if (!jobName || skipJobs.has(jobName)) continue
    const jobFailed = lower(job.conclusion) === 'failure'
    for (const step of Array.isArray(job.steps) ? job.steps : []) {
      const name = String(step?.name ?? '')
      if (!name || PLATFORM_STEP.test(name) || setupSteps.has(name)) continue
      const conclusion = lower(step.conclusion)
      const outcome = conclusion === 'success' ? 'passed' : conclusion === 'failure' && jobFailed ? 'caught' : 'unobserved'
      const key = stepKey(jobName, name)
      if (!out.has(key) || rank[outcome] > rank[out.get(key)]) out.set(key, outcome)
    }
  }
  return out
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
    const branch = String(run.head_branch ?? '')
    const conclusion = lower(run.conclusion)
    if (conclusion === 'success') { lastSeen.set(branch, new Map()); continue }
    if (conclusion !== 'failure') continue
    const runId = String(run.id)
    if (Number(run.run_attempt) >= 2) { excluded.push({ runId, why: `第 ${run.run_attempt} 次嘗試仍紅:分不出儀器失效與真紅` }); continue }
    const jobs = jobsByRun instanceof Map ? jobsByRun.get(runId) : jobsByRun?.[runId]
    if (!Array.isArray(jobs)) { excluded.push({ runId, why: 'job 清單沒讀到' }); continue }
    const outcomes = stepOutcomes(jobs, roles)
    if (![...outcomes.values()].includes('caught')) { excluded.push({ runId, why: '沒有一步算得上抓到(紅的只有彙整 / 環境準備 / 取消 / 逾時)' }); continue }
    const prior = lastSeen.get(branch) || new Map()
    const fresh = new Set([...outcomes].filter(([key, outcome]) => outcome === 'caught' && prior.get(key) !== 'caught').map(([key]) => key))
    usable.push({ runId, branch, outcomes, fresh })
    const next = new Map(prior)
    for (const [key, outcome] of outcomes) if (outcome !== 'unobserved') next.set(key, outcome)
    lastSeen.set(branch, next)
  }
  return { usable, excluded }
}

/**
 * 每一對有序的步驟 (A, B),A 在窗內至少新抓到一次(fresh):a = 那一次 B 也新抓到、b = 那一次 B 有跑完而且綠、
 * c = B 新抓到的那幾次 A 有跑完而且綠、blind = A 新抓到時 B 看不到(沒跑完,或 B 早就紅著、這次的紅說明不了它抓不抓得到 A 的那件事)。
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
      for (const index of aRuns) {
        const run = usable[index]
        const outcome = run.outcomes.get(b)
        if (outcome === 'caught' && freshOf(run).has(b)) together += 1
        else if (outcome === 'passed') onlyA += 1
        else blind += 1
      }
      if (!together && !onlyA) continue
      let onlyB = 0
      for (const index of caughtIn.get(b) || []) if (usable[index].outcomes.get(a) === 'passed') onlyB += 1
      pairs.push({ a, b, together, onlyA, onlyB, blind })
    }
  }
  return pairs.sort((x, y) => y.together - x.together || x.a.localeCompare(y.a) || x.b.localeCompare(y.b))
}

/**
 * 判定(純函式):
 *   unmeasured —— 沒有可用的失敗 run;或沒有任何一對「A 紅時 B 跑完」達到 minTogether 次(儀器沒有能力看到重疊,不等於沒重疊);
 *   measured   —— candidates = a ≥ minTogether 且 b = 0 的對(mutual = 反方向也是候選);
 *                 distinctPairs = 量得到而且 b > 0(A 抓過 B 沒抓到的東西 = 證明不涵蓋);insufficientPairs = a + b < minTogether(看不夠)。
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
  const isCandidate = (pair) => pair.together >= minTogether && pair.onlyA === 0
  const candidateKeys = new Set(measurable.filter(isCandidate).map((pair) => `${pair.a}\u0000${pair.b}`))
  const candidates = measurable.filter(isCandidate).map((pair) => ({ ...pair, mutual: candidateKeys.has(`${pair.b}\u0000${pair.a}`) }))
  return {
    ...base,
    state: 'measured',
    candidates,
    measurablePairs: measurable.length,
    distinctPairs: measurable.filter((pair) => pair.onlyA > 0).length,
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

/** run 原文裡 `node scripts/….mjs` 與 `npm run <名>`(遞移展開 package.json scripts)跑到的腳本。純函式。 */
export function scriptsOfRun(run, packageScripts = {}, depth = 0) {
  const found = new Set()
  for (const line of commandLines(run)) {
    for (const match of line.matchAll(/\bnode\s+(?:--\S+\s+)*(scripts\/[\w./-]+\.mjs)\b/g)) found.add(match[1])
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
export function stepMutantSource({ step, roles, packageScripts, readScript }) {
  const stepName = String(step).slice(String(step).indexOf(STEP_SEPARATOR) + STEP_SEPARATOR.length)
  const runs = [...new Set(roles?.runsByStep?.get(stepName) || [])]
  if (!runs.length) return { state: 'unmeasured', reason: 'ci.yml 找不到這個步驟名的 run', scripts: [] }
  if (runs.length > 1) return { state: 'unmeasured', reason: `ci.yml 有 ${runs.length} 段不同的 run 叫這個步驟名,對不出是哪一段`, scripts: [] }
  const scripts = scriptsOfRun(runs[0], packageScripts)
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
 * 讀 CI 歷史(轉接層):整支叫 readDefenseHealth(零捕獲那一份讀法),在它的 githubBatch 外面記下每個請求與回應。
 * 它判零捕獲量不到 → 這裡也量不到(理由照抄);讀得到 → 從它讀回的同一份 run 清單與 `jobs?filter=latest` 清單取 steps。
 * 重跑綠的前一次(`/attempts/<n>/jobs`)是假紅,不取。回 { ok, window, runs, jobsByRun } 或 { ok: false, reason }。
 */
export function readStepHistory({ repository, githubBatch, ciWorkflowFile = 'ci.yml', read = readDefenseHealth }) {
  const seen = []
  const tap = (paths) => {
    const responses = githubBatch(paths)
    paths.forEach((path, index) => seen.push({ path, response: responses?.[index] }))
    return responses
  }
  let health
  try {
    health = read({
      repository, ciWorkflowFile, workflowRunFiles: [], githubBatch: tap,
      // 下面這些只餵 CI 歷史以外的段落(這裡不用),給不讀檔、不跑 git 的版本
      git: () => ({ ok: false, stdout: '' }), readBacklog: () => null, deepAuditLastAt: () => null,
      readMergeLedger: () => null, readFrozenList: () => null, readFailureRegistry: () => null, readImplementsDebt: () => null,
      readRepoText: () => null, readFailureClasses: () => ({ error: '這裡不讀' }),
    })
  } catch (error) {
    return { ok: false, reason: `零捕獲那一份讀法丟錯:${error instanceof Error ? error.message : error}` }
  }
  if (!health?.zeroCatch?.ok) return { ok: false, reason: `零捕獲那一份讀法量不到:${health?.zeroCatch?.reason || '沒有讀回'}` }
  const listPrefix = `repos/${repository}/actions/workflows/${encodeURIComponent(ciWorkflowFile)}/runs?`
  const parse = (response) => { try { return JSON.parse(response?.text) } catch { return null } }
  const list = seen.find(({ path }) => path.startsWith(listPrefix))
  const runs = parse(list?.response)?.workflow_runs
  if (!Array.isArray(runs)) return { ok: false, reason: '零捕獲讀回了,但轉接層找不到同一份 run 清單' }
  const jobsByRun = new Map()
  const jobsPath = new RegExp(`^repos/${repository.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/actions/runs/(\\d+)/jobs\\?filter=latest`)
  for (const { path, response } of seen) {
    const match = jobsPath.exec(path)
    const jobs = match ? parse(response)?.jobs : null
    if (match && Array.isArray(jobs)) jobsByRun.set(match[1], jobs)
  }
  return { ok: true, window: health.zeroCatch.window, runs, jobsByRun }
}

/** 讀 + 判一次(注入式):history = readStepHistory 的結果、doc = ci.yml。讀不到 / ci.yml 讀不懂 = 量不到。 */
export function measureOverlap({ history, doc, minTogether = OVERLAP_MIN_TOGETHER }) {
  if (!history?.ok) return { state: 'unmeasured', reason: history?.reason || 'CI 歷史沒有讀回', candidates: [] }
  const roles = ciStepRoles(doc)
  if (!roles) return { state: 'unmeasured', reason: 'ci.yml 讀不懂(沒有 jobs),分不出彙整與環境準備', candidates: [] }
  const { usable, excluded } = historyRuns({ runs: history.runs, jobsByRun: history.jobsByRun, roles })
  return { window: history.window, ...overlapVerdict({ usable, excluded, minTogether }), roles }
}

/** 給人看的幾行(候選逐對列 a / b / c)。純函式。 */
export function formatOverlapLines(result) {
  if (result?.state !== 'measured') return [`檢查重疊:量不到 —— ${result?.reason || '沒有讀回'}`]
  const lines = [`檢查重疊:最近 ${result.window ?? '?'} 次 PR CI,可用的失敗 ${result.usableRuns} 次(不算 ${result.excluded.length} 次);量得到 ${result.measurablePairs} 對,其中 ${result.distinctPairs} 對證明不涵蓋、候選 ${result.candidates.length} 對;看不夠 ${result.insufficientPairs} 對`]
  for (const pair of result.candidates) lines.push(`  候選:${pair.a} 紅時 ${pair.b} 也紅 —— a=${pair.together} b=${pair.onlyA} c=${pair.onlyB} 看不到=${pair.blind}${pair.mutual ? '(反方向也是)' : ''}`)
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
  return (result?.candidates || []).map((pair) => ({ ...pair, mutantSource: stepMutantSource({ step: pair.a, roles: result.roles, packageScripts, readScript }) }))
}

// 直接跑:node scripts/lib/defense-overlap.mjs [--json] [--repo=<owner/repo>] —— 只讀(每個請求都是 GET,傳輸 = release-orchestrator 的 curlGitHubParallel)。
// 只是報告,不是閘:量得到 / 量不到都 exit 0;丟錯才非 0。
if (isDirectRun(import.meta.url)) {
  const args = process.argv.slice(2)
  const { curlGitHubParallel, loadReleaseWorkflow } = await import('../release-orchestrator.mjs')
  const workflow = loadReleaseWorkflow()
  const repository = args.find((arg) => arg.startsWith('--repo='))?.slice('--repo='.length) || workflow.automation.repository
  const ciWorkflowFile = workflow.automation.ciWorkflow.file
  const history = readStepHistory({ repository, ciWorkflowFile, githubBatch: (paths) => curlGitHubParallel(paths) })
  const result = measureOverlap({ history, doc: await readCiDoc(REPO_ROOT, ciWorkflowFile) })
  const packageScripts = JSON.parse(readFileSync(join(REPO_ROOT, 'package.json'), 'utf8')).scripts || {}
  const readScript = (path) => { try { return readFileSync(join(REPO_ROOT, path), 'utf8') } catch { return null } }
  const candidates = candidateMutantSources(result, { packageScripts, readScript })
  if (args.includes('--json')) {
    const { roles, ...rest } = result
    console.log(JSON.stringify({ repository, ...rest, candidates }, null, 2))
  } else {
    for (const line of formatOverlapLines(result)) console.log(line)
    for (const pair of candidates) console.log(`    突變確認 ${pair.a}:${pair.mutantSource.state === 'unmeasured' ? '量不到' : pair.mutantSource.state} —— ${pair.mutantSource.reason}`)
  }
}
