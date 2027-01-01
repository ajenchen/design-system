// 本機 / GitHub 檢查分工的判準(work-process.md「本機檢查」;0.1.0-beta.167 placement,BL-575 部分搬)。
// 判準、門檻怎麼算、理由只住這裡;讀者:
//   scripts/gates/static/ci-steps-for-changes.mjs --run --package —— 照它分本機跑哪幾步、其餘交 PR CI(收據 stepSeconds 逐步記秒數 = 下一次的實測);
//   scripts/tools/agent-token-readback.mjs --record --receipts —— 合回點帳本那一筆的 ciCost(cost 包 S5 的欄位)同時放兩半:
//     CI 那一半 ciCost.after = defense-health ciCostSnapshot 的形狀 { basis, runIds, wallMinutes, machineMinutes, jobs }(+ attempt);
//     本機那一半 ciCost.local.seconds = 各張收據 stepSeconds 的步驟鍵秒數(localSamples)。帳本的讀數兩半都只有這一份
//    (holistic-review-167 P5;placement 規格核對必修 1:欄位名只在 LEDGER_FIELD 一處對齊);
//   scripts/gates/static/ci-steps-for-changes.mjs --package / --merge-point --cheap-static —— 全庫靜態檢查哪幾支值得先在本機跑
//     (localFirstSelection:預期省下的 CI 秒數 > 自己花的,含前置建置),見檔尾那一段;
//   scripts/lib/defense-health.mjs classifyMergePoints —— 每個合回點用最新實測重算,分類變了列進 release:status「防線健康」(到期機制:
//     沒有未結待辦點名就停在合併前);只列出,不改規則文字 —— 下一版照實測落地。
// @implements packages/design-system/ds-canonical/rules/work-process.md#本機檢查 「本機 / GitHub 怎麼分由 `scripts/lib/check-placement.mjs` 從實測算」
// @implements packages/design-system/ds-canonical/rules/work-process.md#本機檢查 「慢的、跨包的、要瀏覽器的交唯一 PR 的 GitHub CI 依改動選 job 跑(同一個裁決在哪裡先拿到就放哪裡)」
// @implements packages/design-system/ds-canonical/rules/work-process.md#本機檢查 「輸入是全庫的靜態檢查,只先跑划算的:預期省下的 CI 時間多過自己花的(含前置建置)才在本機跑、不因跨包交 CI,其餘交 CI,一支都沒有就不用先跑」
// @implements packages/design-system/ds-canonical/rules/work-process.md#合回點 「本機跑得快」
//
// 判準(量測報告 (c)「同一個裁決在哪裡先拿到就放哪裡」,協調者 2026-12-15 轉 user 原話「會自動合理判準何時該放入 GitHub 何時本機？未來也會自動？」):
//   一步的裁決在本機要等「本機秒數」;交 GitHub 要等整合分支推送後那一輪 CI(依改動選 job)的牆鐘,含排隊。
//   本機秒數 ≤ 那一輪牆鐘 → 本機先拿到 → 本機;否則 GitHub。先看有沒有可讀回的 CI(work-process.md「本機檢查」的條件):
//   (0) 沒有 → 全部本機(現行完整檢查;沒接 GitHub 的使用端也是這一格)。這支工具的查證法 = 合回點帳本最近 PLACEMENT_WINDOW 個
//       有實測的合回點裡,至少一個有整合分支那一輪 CI 的讀回(ledgerCiRound 讀 ciCost.after;DS repo 的 main 受保護、必過檢查與讀回由
//       infra/governance/release-workflow.json 的五步守)。讀回停了三個合回點 → 回到全部本機。
//   有可讀回的 CI 時照下列順序判(classifyStep 的判序;(1)(2)(3) 不比秒數,直接 GitHub):
//   (1) 要瀏覽器、或有只在 CI 才有的行 / 環境 / 簽出 —— 本機拿不到同一個裁決;
//   (2) 跨包:裁決的輸入超出本包改動 —— 掃整個 repo、對不出讀什麼、共用設定或 job 環境改了(整步重跑)、hook 測試要全套、
//       讀各包只交草稿的共用檔(待辦正本、變更帳本、目標缺口表;合回時才套)、讀 Storybook 建置(每一包的 story 編成一份)
//       —— 別包合進整合分支後裁決才定,在本包工作副本上算出來的是另一個裁決(ci-steps-for-changes lineCross / runnerUnits 算);
//   (2.5) 秒數判不了(有可讀回的 CI,但本機那一半一個樣本都沒有 —— 例:合回點都只記 CI 讀數、沒帶收據;或門檻量不到 —— 有 CI 讀回的合回點
//   都只記到重跑那一輪)→ 只看秒數的步驟不改判,照現行在本機跑;(1)(2) 不看秒數,照上面交 GitHub。防線健康另列一項量不到
//  (鍵 PLACEMENT_UNMEASURED_KEY;meta-patterns M37 第八種形狀:沒量到 ≠ 沒發生,不得當成「沒有實測 → GitHub」整批改判)。
//   (3) 沒有實測:秒數判得了、只是這一步沒有本機秒數(新加的 CI 步驟、從沒在本機跑過的)—— 沒有數字不放本機,免得新步驟
//       因為沒人分類兩邊都不跑(GitHub 每輪照跑依改動選到的 job;合併前 exact head 全套由 scripts/lib/ci-full-suite.mjs classifyFullSuite 機器擋)。
// 兩半各自取窗(0.1.0-beta.167 placement 規格核對必修 5:協調者每個合回點都記、多半只有 CI 讀數,不得把本機樣本擠出窗):
// 門檻(秒)= 最近 PLACEMENT_WINDOW 個有「合回後第一次跑的那一輪 CI」讀回的合回點的牆鐘中位數(第一個 job 建立到最後一個
// job 結束,含排隊)= 一包合進整合分支後真的要等的那一輪;只重跑紅的那一次(attempt ≥ 2)不算、也不佔窗。合回點帳本那一欄本來就只記
// 合回點那一輪,main 推送與合併前 exact head 全套那幾輪不在帳本,不必另外篩。
// 本機秒數 = 每一步各取最近 PLACEMENT_WINDOW 個「有這一步本機實測」的合回點,各張收據那一步的實跑秒數(收據 stepSeconds → 帳本
// ciCost.local.seconds)的中位數。只有 CI 讀數的合回點不佔窗;--package 交 CI 的那一步收據不記秒數(SKIP),沿用它最後幾次的實測
// (門檻每個合回點重算,它照新門檻判,不因為交了 CI 就變成「沒有實測」)。一輪負載高(0.1.0-beta.166 負載 40–150)的樣本
// 不會單獨把一步翻邊,要連續兩個合回點都慢才翻 —— 窗取 3 的理由。從沒在本機跑過的步驟,新樣本只來自收據有它的合回點
// (完整收據 = 不帶 --package 跑的那一張,能跑的都記;記合回點時 agent-token-readback --record --receipts 帶上)。
// 準備(setup:dependencies、build:lib、build-storybook)不算進單步秒數:每個工作副本做一次、本機檢查共用,不是哪一步的代價;
// 建置的秒數另記一個鍵(prepKey),挑「哪幾支值得先在本機跑」時算進整組的花費(localFirstSelection)。
// 重判:defense-health 拿「不含最新一筆」與「含最新一筆」各算一次,有實測的步驟本機 / GitHub 換邊就列出哪一步、從哪邊到哪邊、依據的數字;
// 不看單步秒數的兩類(沒有本機實測的步驟、要瀏覽器 / 跨包的步驟)整類換邊也列一列(改判清單不只看有本機秒數的步驟);秒數判不了另列量不到。
// 從秒數判不了變成判得了的那個合回點是初次量測,不是換邊:照印讀數、不列發現(之後在判得了的狀態下再換邊才列)。

/**
 * 窗的大小(中位數;1 個也算):有沒有可讀回的 CI 看最近幾個有實測的合回點(0 個有 CI 讀回 = 全部本機);門檻看最近幾個有合回後
 * 第一輪 CI 讀回的合回點;每一步的本機秒數看最近幾個有那一步本機實測的合回點
 */
export const PLACEMENT_WINDOW = 3
/** 合回點帳本(= scripts/lib/defense-health.mjs 的 MERGE_POINT_LEDGER;不 import 它,免得把防線健康整串拉進 ci-steps 的閉包 —— 測試比對同一字串) */
export const PLACEMENT_LEDGER = 'governance/merge-points/ledger.json'
export const LOCAL = 'local'
export const GITHUB = 'github'
export const NO_CI_REASON = '沒有可讀回的 CI，改由本機跑完整檢查'
export const PLACE_LABEL = Object.freeze({ [LOCAL]: '本機', [GITHUB]: 'GitHub' })

import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { prepareRuntimeEvidenceFile, resolveRuntimeEvidencePath } from './governance-runtime-evidence.mjs'
import { FAN_IN_JOB, FULL_SUITE_JOB, SCOPE_JOB } from './ci-job-names.mjs'

const median = (values) => {
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b)
  if (!sorted.length) return null
  const mid = Math.floor(sorted.length / 2)
  return Number((sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2).toFixed(1))
}

/** 拆成幾筆時那一筆是哪一段(收據 stepSeconds 的 part;沒有 = 整步、本包那幾行、只跑幾支 hook 測試)→ 鍵的後綴 */
const PART_SUFFIX = Object.freeze({ cross: '(跨包)', full: '(全套)' })
/**
 * 一步的鍵:ci.yml 的 job 鍵 › 步驟名(跟 defense-health localVsCiSteps 配 CI 同一步的鍵同一套:job 鍵 + ci.yml 原步驟名)。
 * 跨包那幾行與 hook 測試全套另成一鍵 —— 全套與只跑幾支的秒數差一個量級,不混進同一個中位數;跨包那幾行 --package 交 CI,不看秒數。
 */
export const mergePointPart = (line) => `全庫行 ${line}`
/** 首紅紀錄的 localCommand 那一筆的標記:本機只跑窄版,跟整條那一行的鍵分開;拿它的秒數跟雲端整步比會偏低,所以對照不算它 */
export const NARROW_LABEL = '窄版'
export const narrowPart = (line) => `${mergePointPart(line)}(${NARROW_LABEL})`
export const isNarrowStep = (row) => String(row?.part ?? '').endsWith(`(${NARROW_LABEL})`)
/** 前置建置(ci-steps-for-changes AUTO_PREP:build:lib、build-storybook)在本機秒數裡的鍵;不是檢查,不參加本機 / GitHub 分工,只當花費 */
const PREP_KEY_PREFIX = '前置 › '
export const prepKey = (command) => `${PREP_KEY_PREFIX}${command}`
export const stepKey = (job, step, part = null) => `${job} › ${step}${part ? PART_SUFFIX[part] ?? `(${part})` : ''}`

/** 合回點帳本一筆裡本機 / CI 兩半的讀數住哪個欄位(cost 包 S5 寫、本檔只讀)。合回時欄位名對不上就只改這一處。 */
export const LEDGER_FIELD = 'ciCost'
/**
 * 純函式:合回點帳本一筆 → 整合分支那一輪 CI 的讀數 { runId, attempt, wallSeconds },沒有 / 形狀不合 = null(量不到,不猜)。
 * 讀 merge[LEDGER_FIELD].after = defense-health ciCostSnapshot 的真實形狀 { basis: 'merge-point-run', runIds: [<那一輪>], wallMinutes,
 * machineMinutes, jobs }(wallMinutes = 第一個 job 建立到最後一個結束,含排隊),readMergePointCiCost 另帶 attempt(GitHub run_attempt)。
 * basis 不是這個合回點讀回的那一輪、runIds 不是剛好一個數字 → null。attempt 沒有 = null(當第一次跑);有就要是 ≥ 1 的整數。
 */
export function ledgerCiRound(merge) {
  const r = merge?.[LEDGER_FIELD]?.after
  if (!r || typeof r !== 'object' || r.basis !== 'merge-point-run') return null
  if (!Array.isArray(r.runIds) || r.runIds.length !== 1 || !/^\d+$/.test(String(r.runIds[0]))) return null
  if (!Number.isFinite(r.wallMinutes) || r.wallMinutes <= 0) return null
  if (r.attempt !== undefined && r.attempt !== null && !(Number.isInteger(r.attempt) && r.attempt >= 1)) return null
  return { runId: String(r.runIds[0]), attempt: r.attempt ?? null, wallSeconds: Number((r.wallMinutes * 60).toFixed(1)) }
}

/** 合回點與 CI 對比、逐行分工與暫存都只取實際跑過、可比的計時。 */
export const measuredReceiptStep = (row) => ['OK', 'FAIL'].includes(row?.status) && Number.isFinite(row.seconds) && row.seconds >= 0
  && typeof row.job === 'string' && Boolean(row.job) && typeof row.step === 'string' && Boolean(row.step)
  && (row.part == null || typeof row.part === 'string')

/** 收據裡建成功、有秒數的前置 */
const measuredPrepRuns = (receipt) => (Array.isArray(receipt?.prepRuns) ? receipt.prepRuns : []).filter((r) => r?.status === 'OK' && typeof r.command === 'string' && Number.isFinite(r.seconds) && r.seconds >= 0)

/**
 * 純函式:收據(ci-steps-for-changes --receipt 的 JSON;草稿就取 localChecks)→ { 步驟鍵: 秒數 }。讀唯一的逐步秒數欄 stepSeconds,
 * 只算真的跑了的(OK / FAIL);同一個鍵拆成幾筆(--package 本包那幾行、hook 測試只跑幾支)就加總。沒有 stepSeconds(舊收據)→ null(量不到)。
 * 執行器自己跑的前置(prepRuns,建成功的)另記 prepKey(指令)。
 */
export function receiptSeconds(receipt) {
  const lc = receipt && typeof receipt === 'object' && receipt.localChecks ? receipt.localChecks : receipt
  if (!Array.isArray(lc?.stepSeconds)) return null
  const out = {}
  for (const row of lc.stepSeconds) {
    if (!measuredReceiptStep(row)) continue
    const key = stepKey(row.job, row.step, row.part ?? null)
    out[key] = Number(((out[key] ?? 0) + row.seconds).toFixed(1))
  }
  for (const { command, seconds } of measuredPrepRuns(lc)) out[prepKey(command)] = seconds
  return out
}

// BL-313：把已驗收據中可用的計時交給同一工作樹的 --record。不快取通過裁決、報告路徑或對話。
// 這是傳遞用的資料，分工仍只讀帳本 ciCost.local。按 commit 分開，換分支不會撿到同名包的舊秒數。
function timingPath(repoRoot, head) {
  if (!/^[0-9a-f]{40}$/.test(head)) throw new Error('收據 head 必須是完整 commit')
  return { repoRoot, relativePath: `check-placement/${head}.json` }
}

export function saveReceiptTiming(repoRoot, receipt) {
  if (receipt?.dirty !== false || !Array.isArray(receipt.stepSeconds)) return false
  const { head, stepSeconds } = receipt
  const rows = stepSeconds.filter(measuredReceiptStep).map(({ job, step, part, status, seconds }) => ({ job, step, part, status, seconds }))
  if (!rows.length) return false
  const prepRuns = measuredPrepRuns(receipt).map(({ command, status, seconds }) => ({ command, status, seconds }))
  writeFileSync(prepareRuntimeEvidenceFile(timingPath(repoRoot, head)), JSON.stringify({ head, stepSeconds: rows, ...(prepRuns.length ? { prepRuns } : {}) }), { mode: 0o600 })
  return true
}

export function readReceiptTiming(repoRoot, head) {
  const timing = JSON.parse(readFileSync(resolveRuntimeEvidencePath(timingPath(repoRoot, head)), 'utf8'))
  if (timing?.head !== head || !Array.isArray(timing.stepSeconds) || !timing.stepSeconds.length || !timing.stepSeconds.every(measuredReceiptStep)) throw new Error('快取的收據識別或秒數不符')
  return timing
}

/** 首紅紀錄:推前要先跑哪幾行、各幾秒,都由它決定(下面 firstRedLines 讀) */
export const FIRST_RED_DATA = 'scripts/data/first-red-lines.json'

// 推送前先跑的那份名單(BL-1021)全過 → 留一筆在這個工作樹自己的 git 目錄(不進版控);推送時下面六樣都跟那一筆相同就不重跑。
// 比的是:驗的內容(commit,而且沒有別的改動)、跟哪一版比(主線、發布標籤:公開介面那一支從最近的標籤比起)、拿什麼跑(裝好的套件)、跑哪幾支(名單)。少比一樣就會把別份內容的綠當成這一份的。
const passPath = (repoRoot) => ({ repoRoot, relativePath: 'check-placement/first-red-pass.json' })
const PASS_FACTS = { head: 'commit', clean: '工作樹', main: '主線', tags: '發布標籤', packages: '裝好的套件', list: '名單' }

/**
 * 那六樣現在的值;讀不到就丟例外或留空(呼叫端當成不能沿用)。main = 主線現在的 sha、tags = 全部標籤的清單(`git for-each-ref`),
 * 都由呼叫端讀:淺簽出的 job 也會載入這支,這裡不讀 git 歷史。
 */
export function firstRedState(repoRoot, { main, tags }) {
  const git = (...args) => execFileSync('git', args, { cwd: repoRoot, encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe'] }).trim()
  const sha256 = (body) => createHash('sha256').update(body).digest('hex')
  let installed = null // 沒裝、讀不到 → 不知道拿什麼跑的,不沿用
  try { installed = sha256(readFileSync(join(repoRoot, 'node_modules/.package-lock.json'))) } catch { /* 留空 */ }
  return {
    head: git('rev-parse', 'HEAD^{commit}'),
    clean: git('status', '--porcelain', '--untracked-files=normal') === '',
    main,
    tags: sha256(tags.trim()), // 兩個呼叫端讀法不同,結尾換行不算
    packages: installed,
    list: sha256(readFileSync(join(repoRoot, FIRST_RED_DATA))),
  }
}

/** 哪幾樣對不上(純函式;空 = 六樣都讀得到、都相同,而且工作樹乾淨) */
export const firstRedDrift = (pass, now) => Object.keys(PASS_FACTS).filter((key) => !pass?.[key] || pass[key] !== now?.[key]).map((key) => PASS_FACTS[key])

/** 全過的那一趟留一筆。before / after = 開跑前、跑完後的六樣;中途變了或工作樹不乾淨就不留,回對不上的那幾樣 */
export function saveFirstRedPass(repoRoot, before, after, at = new Date().toISOString()) {
  const drift = firstRedDrift(before, after)
  if (!drift.length) writeFileSync(prepareRuntimeEvidenceFile(passPath(repoRoot)), JSON.stringify({ ...before, at }), { mode: 0o600 })
  return drift
}

/** 推送時:上一筆全過的能不能沿用(now = 現在的六樣)。回 { at, drift };沒有紀錄、讀不懂 = at null */
export function priorFirstRedPass(repoRoot, now) {
  let pass = null
  try { pass = JSON.parse(readFileSync(resolveRuntimeEvidencePath(passPath(repoRoot)), 'utf8')) } catch { return { at: null, drift: [] } }
  return { at: pass?.at ?? null, drift: firstRedDrift(pass, now) }
}

/**
 * 純函式:一個合回點本機那一半的實測(寫進合回點帳本那一筆的 ciCost.local.seconds)。samples = 各張收據的 receiptSeconds。
 * 同一步幾張都跑 → 每張一個樣本(陣列)。
 */
export function localSamples(samples) {
  const out = {}
  for (const sample of samples) for (const [key, seconds] of Object.entries(sample ?? {})) (out[key] ??= []).push(seconds)
  return out
}

/** ciCost.local.seconds 的形狀(合回點帳本讀寫兩邊都用) */
export function localSecondsProblems(seconds, where = 'ciCost.local.seconds') {
  if (!seconds || typeof seconds !== 'object' || Array.isArray(seconds)) return [`${where} 要是 { 步驟鍵: [秒數…] }`]
  const errors = []
  for (const [key, list] of Object.entries(seconds)) if (!Array.isArray(list) || !list.length || !list.every((s) => Number.isFinite(s) && s >= 0)) errors.push(`${where}「${key}」要是非空的秒數陣列`)
  return errors
}

/** 一筆合回點的本機秒數(ciCost.local.seconds,形狀不合 = 沒有) */
const localOf = (m) => {
  const seconds = m?.[LEDGER_FIELD]?.local?.seconds
  return seconds && !localSecondsProblems(seconds).length ? seconds : null
}
/** 合回後第一次跑的那一輪(門檻只取它 = 一包合進整合分支後真的要等的那一輪;只重跑紅的那一次 attempt ≥ 2 不是)*/
const firstRound = (m) => {
  const ci = ledgerCiRound(m)
  return ci && (ci.attempt ?? 1) === 1 ? ci : null
}
/** 一筆合回點有沒有實測(本機那一半有秒數,或有 CI 那一輪的讀數) */
const measured = (m) => Boolean((localOf(m) && Object.keys(localOf(m)).length) || ledgerCiRound(m))
/**
 * 有可讀回的 CI、但秒數判不了的原因(measurementsOf 的 blind 記代號)。label = 給人看的短句;detail = 為什麼;fix = 補上讀數的做法。
 * 判不了時只看秒數的步驟不改判、照現行在本機跑,placementFindings 列一項量不到(PLACEMENT_UNMEASURED_KEY)。
 */
export const PLACEMENT_BLIND = Object.freeze({
  threshold: { label: '門檻量不到', detail: '帳本裡有 CI 讀回的合回點都只記到重跑紅的那一輪(attempt ≥ 2),沒有合回後第一次跑的那一輪', fix: '下一個合回點記到合回後第一次跑的那一輪(agent-token-readback --record --ci-run)' },
  local: { label: '本機那一半沒有實測', detail: '合回點帳本沒有任何一筆 ciCost.local.seconds(未取得有逐步秒數的收據)', fix: '任一個合回點記帳時帶 --receipts=<ci-steps-for-changes --run --receipt 寫的收據>(有 stepSeconds 的;不帶 --package 的完整收據記得最全)' },
})
/**
 * 純函式:合回點帳本的 merges → 現行實測。兩半各自取窗(本機樣本不被只有 CI 讀數的合回點擠出窗,反之亦然):
 *   ciReadable  最近 window 個有實測的合回點裡至少一個有 CI 讀回(讀回停了 window 個合回點 → false → 全部本機)
 *   threshold   最近 window 個有合回後第一輪 CI 讀回的合回點的牆鐘中位數(沒有 = null)
 *   local       每一步各取最近 window 個有這一步本機實測的合回點的樣本中位數(Map 鍵 → { seconds, samples, from: [合回點代號] })
 *   blind       有可讀回的 CI 但秒數判不了的原因代號(PLACEMENT_BLIND 的鍵;沒有可讀回的 CI 時恆為空 —— 那時全部本機,不靠秒數)
 * 沒有任何一筆 → threshold null、local 空、ciReadable false、blind 空。
 * 明示 --no-ci 時，帳本裡的歷史讀數不能證明本次有人接手。保留本機讀數，不啟用 CI。
 */
export function measurementsOf(merges, { window = PLACEMENT_WINDOW, noCi = false } = {}) {
  const all = Array.isArray(merges) ? merges : []
  const recent = all.filter(measured).slice(-window)
  const ciReadable = !noCi && recent.some((m) => ledgerCiRound(m) !== null)
  const rounds = all.map((m) => ({ id: m.id, ci: firstRound(m) })).filter(({ ci }) => ci).slice(-window)
  const perStep = new Map()
  for (const m of all) for (const [key, list] of Object.entries(localOf(m) ?? {})) perStep.set(key, [...(perStep.get(key) ?? []), { id: m.id, list }])
  const local = new Map([...perStep].map(([key, rows]) => {
    const last = rows.slice(-window)
    const samples = last.flatMap((row) => row.list)
    return [key, { seconds: median(samples), samples: samples.length, from: last.map((row) => row.id) }]
  }))
  const threshold = !noCi && rounds.length ? { seconds: median(rounds.map(({ ci }) => ci.wallSeconds)), runs: rounds.map(({ id, ci }) => ({ id, runId: ci.runId, wallSeconds: ci.wallSeconds })) } : null
  const blind = ciReadable ? [...(threshold ? [] : ['threshold']), ...(local.size ? [] : ['local'])] : []
  return { basis: recent.map((m) => m.id), ciReadable, threshold, local, blind }
}
const blindText = (blind) => blind.map((code) => PLACEMENT_BLIND[code]?.label ?? code).join('、')

export const PLACEMENT_FINDING_PREFIX = 'defense-health/check-placement/'
/** 秒數判不了那一項發現的鍵(固定一個,不帶合回點代號:補上讀數前每個合回點都是同一件事) */
export const PLACEMENT_UNMEASURED_KEY = `${PLACEMENT_FINDING_PREFIX}unmeasured`

/**
 * 純函式:判一步(或一步裡的幾行)放哪邊。input:
 *   key            步驟鍵(stepKey)
 *   ciOnly         要瀏覽器 / 只在 CI 才有的行、環境或簽出的說明(沒有 = null)
 *   crossPackage   跨包的說明(沒有 = null)
 * measurements = measurementsOf 的結果(沒有 = 沒有可讀回的 CI)。
 * 有可讀回的 CI 但秒數判不了(measurements.blind)→ 只看秒數的那一步留本機(量不到不改判);(1)(2) 不看秒數,照樣交 GitHub。
 * 回 { place, why }(why 寫明依據的數字)。
 */
export function classifyStep({ key, ciOnly = null, crossPackage = null }, measurements) {
  if (!measurements?.ciReadable) return { place: LOCAL, why: NO_CI_REASON }
  if (ciOnly) return { place: GITHUB, why: `要瀏覽器或只在 CI 才有:${ciOnly}` }
  if (crossPackage) return { place: GITHUB, why: `跨包(輸入超出本包改動):${crossPackage}` }
  const threshold = measurements.threshold
  const blind = [...(measurements.blind ?? []), ...(threshold && Number.isFinite(threshold.seconds) ? [] : ['threshold'])].filter((code, i, list) => list.indexOf(code) === i)
  if (blind.length) return { place: LOCAL, why: `有可讀回的 CI,但秒數判不了(${blindText(blind)})—— 量不到不改判,照現行在本機跑;防線健康列 ${PLACEMENT_UNMEASURED_KEY}` }
  const local = measurements.local?.get(key) ?? null
  if (!local || !Number.isFinite(local.seconds)) return { place: GITHUB, why: '沒有本機實測秒數(新步驟或從沒在本機跑過)—— 沒有數字不放本機' }
  const cost = local.seconds
  const basis = `本機 ${cost} 秒(${local.samples} 個樣本中位數${local.from?.length ? `,合回點 ${local.from.join('、')}` : ''})、門檻 ${threshold.seconds} 秒(CI ${threshold.runs.map((r) => `run ${r.runId} ${r.wallSeconds} 秒`).join('、')} 的中位數)`
  return cost <= threshold.seconds ? { place: LOCAL, why: `本機先拿到裁決:${basis}` } : { place: GITHUB, why: `GitHub 先拿到裁決:${basis}` }
}

/** 一份實測的狀態(重判前後各記一份;describe 用) */
const stateOf = (measurements, seconds = null) => ({ seconds, threshold: measurements.threshold?.seconds ?? null, ciReadable: Boolean(measurements.ciReadable), blind: [...(measurements.blind ?? [])] })

/**
 * 純函式:只看數字的判定(有本機秒數的步驟)→ Map(鍵 → { place, seconds, threshold, ciReadable, blind })。判定就是 classifyStep(不另寫一份)。
 */
export function timeVerdicts(measurements) {
  const out = new Map()
  for (const [key, local] of measurements?.local ?? []) if (!key.startsWith(PREP_KEY_PREFIX)) out.set(key, { place: classifyStep({ key }, measurements).place, ...stateOf(measurements, local.seconds) })
  return out
}

/**
 * 不看單步秒數的兩類,重判時整類列一列(規格核對必修 5:改判清單不只看有本機秒數的步驟)。probe = 丟給 classifyStep 的代表輸入
 *(鍵用 Symbol,保證不在任何實測裡 = 沒有本機實測)。
 */
const STEP_CLASSES = Object.freeze([
  { key: '沒有本機實測的步驟(整類)', probe: { key: Symbol('沒有本機實測') } },
  { key: '要瀏覽器 / 只在 CI / 跨包的步驟(整類)', probe: { key: Symbol('不看秒數'), crossPackage: '跨包' } },
])
/**
 * 純函式(defense-health 用):最新一筆有實測的合回點加進來之後,哪些步驟換邊 → 一項發現(鍵帶那個合回點代號);
 * 有可讀回的 CI 但秒數判不了 → 另一項量不到(PLACEMENT_UNMEASURED_KEY)。
 * 前一次 = 不含最新那一筆的 measurementsOf;新出現實測的步驟的前一次 = 那時「沒有本機實測的步驟」的判定。沒有任何實測 → 沒有發現。
 * 初次量測:前一次有可讀回的 CI 但秒數判不了、這一次判得了 → 這一點的改判是第一次量到,不是換邊(判不了 → 判得了不是政策改變,
 * M37 第八種形狀的另一面;協調者 2026-12-16 定,工程):照印讀數(firstMeasured),不列 <代號> 那一項;之後在判得了的狀態下再換邊才列。
 * 回 { changes(換邊,列發現), firstMeasured(初次量測,只印), findings, latest, now }。
 */
export function placementFindings(merges, { window = PLACEMENT_WINDOW } = {}) {
  const withData = (Array.isArray(merges) ? merges : []).filter(measured)
  if (!withData.length) return { changes: [], firstMeasured: [], findings: [], latest: null, now: measurementsOf([], { window }) }
  const latest = withData[withData.length - 1]
  const prior = measurementsOf(withData.slice(0, -1), { window })
  const before = timeVerdicts(prior)
  const now = measurementsOf(withData, { window })
  const after = timeVerdicts(now)
  const moved = []
  for (const [key, next] of after) {
    const prev = before.get(key) ?? { place: classifyStep(STEP_CLASSES[0].probe, prior).place, ...stateOf(prior) }
    if (prev.place !== next.place) moved.push({ key, from: prev.place, to: next.place, before: prev, after: next })
  }
  for (const { key, probe } of STEP_CLASSES) {
    const from = classifyStep(probe, prior).place
    const to = classifyStep(probe, now).place
    if (from !== to) moved.push({ key, from, to, group: true, before: { place: from, ...stateOf(prior) }, after: { place: to, ...stateOf(now) } })
  }
  // 兩邊都有可讀回的 CI(跨包 / 瀏覽器那一類不會動),只差在秒數從判不了變判得了 → 整批都是初次量測
  const firstTime = prior.ciReadable && now.ciReadable && prior.blind.length > 0 && now.blind.length === 0
  const changes = firstTime ? [] : moved
  const firstMeasured = firstTime ? moved : []
  const state = (v) => `${v.ciReadable ? '有' : '沒有'}可讀回的 CI${v.blind.length ? `、秒數判不了(${blindText(v.blind)})` : ''}`
  const ciChange = (c) => (c.before.ciReadable === c.after.ciReadable ? '' : `;可讀回的 CI ${c.before.ciReadable ? '有' : '沒有'} → ${c.after.ciReadable ? '有' : '沒有'}`)
  const blindChange = (c) => (blindText(c.before.blind) === blindText(c.after.blind) ? '' : `;秒數判不了 ${blindText(c.before.blind) || '無'} → ${blindText(c.after.blind) || '無'}`)
  const describe = (c) => (c.group
    ? `${c.key}:${PLACE_LABEL[c.from]} → ${PLACE_LABEL[c.to]}(${state(c.before)} → ${state(c.after)})`
    : `${c.key}:${PLACE_LABEL[c.from]} → ${PLACE_LABEL[c.to]}(本機 ${c.before.seconds ?? '沒有實測'} → ${c.after.seconds} 秒;門檻 ${c.before.threshold ?? '量不到'} → ${c.after.threshold ?? '量不到'} 秒${ciChange(c)}${blindChange(c)})`)
  const findings = changes.length ? [{ kind: 'check-placement', key: `${PLACEMENT_FINDING_PREFIX}${latest.id}`, detail: `本機 / GitHub 分工依合回點「${latest.id}」的實測改判 ${changes.length} 項(只列出,規則文字由下一版照實測落地):${changes.map(describe).join(';')}` }] : []
  if (now.blind.length) {
    findings.push({ kind: 'unmeasured', key: PLACEMENT_UNMEASURED_KEY, detail: `本機 / GitHub 分工量不到(lib/check-placement.mjs;帳本到合回點「${latest.id}」):有可讀回的 CI,但${now.blind.map((code) => `${PLACEMENT_BLIND[code].label} —— ${PLACEMENT_BLIND[code].detail};補法:${PLACEMENT_BLIND[code].fix}`).join(';')}。判不了的這段時間只看秒數的步驟不改判、照現行在本機跑,要瀏覽器 / 跨包的照規則交 GitHub(沒量到 ≠ 沒發生,不當成「沒有實測 → GitHub」)` })
  }
  return { changes, firstMeasured, findings, latest: latest.id, now }
}

// ── 合回點(ci-steps-for-changes --merge-point;0.1.0-beta.168 mpstatic,規格核對必修 1 + 協調者 12-19 判定)──────────────
// 合回點是串行的:本機跑完才推送,推送後那一輪 CI 照樣跑,所以上面「本機秒數 ≤ 一輪 CI 牆鐘」的門檻對它不成立(本機秒數直接加在牆鐘上)。
// 合回點自己的整組預算 B = P × CI 中位數:
//   P = 首輪失敗步驟含合回點收的那幾行的合回點數 ÷ 有記首輪紅步驟(帳本 ci.firstFailures measured,寫入者 agent-token-readback --record /
//       --backfill-first-failures)的合回點數 —— 合回點先跑那幾行,能省下的就是這一型首輪紅多跑的那一輪;
//   CI 中位數 = 同一批合回點合回後第一輪 CI 的牆鐘中位數(ledgerCiRound attempt 1;同一份帳本,不另讀)。
//   命中的判法:首輪紅的步驟(job 鍵 + 步驟名)是合回點收行的那幾步之一(GitHub 只給到步驟、不給到行;不讀 log)—— 那一步紅在沒收的行
//   也算命中,所以 P 是上限(寧可多給本機預算,不少抓)。job 鍵對不回(那一版 ci.yml 讀不到)的那幾列不算命中。
// 窗:最近 MERGE_POINT_BUDGET_WINDOW 個有記這一欄的合回點(一版約 40–50 個合回點,0.1.0-beta.168 記到 48 個;取 30 = 最近一版多半在窗裡,
//   流程改了以後一版內就換掉舊的);樣本少於 MERGE_POINT_BUDGET_MIN 個 → B 量不到,印「沒量到」。門檻 10 的理由:P 一次多一個命中就動
//   1 / 樣本數,10 個時一次動 10 個百分點 = 預算動 CI 中位數的 10%(約 3 分);再少一次命中就讓預算翻倍,判讀不穩。
// 逐行判(mergePointSelection):
//   沒有可讀回的 CI → 全部本機(同 classifyStep (0));
//   那一行沒有逐行本機樣本(帳本 ciCost.local.seconds 的鍵 = stepKey(job, step, '全庫行 <那一行>'))→ GitHub —— 合回點不套上面 (2.5)「判不了留本機」,
//     work-process.md「合回點」原本就是「全套只在 CI 跑」,本機只是提早拿到那幾行的裁決;
//   B 量不到 → 有樣本的行不改判(照現行留本機;量不到不改判),沒樣本的照上一條交 GitHub;
//   B 量得到 → 有樣本的行照實測秒數由小到大累加,累計 ≤ B 的本機,其餘 GitHub(寫明累計與 B)。
//   量測模式(measure)→ 收的行全部本機、逐行記秒數(之後的合回點才有逐行樣本;一次性,收據帶去 --record --receipts)。
// @value-source: governance/planning/2026-12-19-work-process-evidence-v22.md 「只取帳本最近 30 個有記首輪紅步驟的合回點」
export const MERGE_POINT_BUDGET_WINDOW = 30
// @value-source: governance/planning/2026-12-19-work-process-evidence-v22.md 「少於 10 個記沒量到」
export const MERGE_POINT_BUDGET_MIN = 10

const firstFailuresOf = (m) => (m?.ci?.firstFailures?.state === 'measured' && Array.isArray(m.ci.firstFailures.steps) ? m.ci.firstFailures.steps : null)
/** 只彙整上游結果的 job(ci-scope、fan-in、全套):上游一紅它就跟著紅,不是在驗東西 —— 算「首輪紅的步驟」時不算(同 defense-overlap skipJobKeys) */
export const AGGREGATE_JOBS = new Set([FAN_IN_JOB, FULL_SUITE_JOB, SCOPE_JOB])
/**
 * 純函式:合回點帳本 merges + 合回點收行的那幾步(Set of stepKey(job, step))→ 合回點預算。
 * 回 { state: 'measured' | 'unmeasured', why, recorded, hits: [代號], hitSteps: [[首輪紅的步驟鍵…]](跟 hits 一一對應), p, ciMedianSeconds, budgetSeconds, from: [代號] }。
 * saved(0.1.0-beta.168 wp21 規格核對必修 2,協調者採甲)=「每個合回點預期省下的 CI 秒數」(localFirstSelection 用):P 只算首輪紅的步驟
 *(匯總 job 除外)**全都**在收行的那幾步裡的合回點 —— 推前在本機把它們全抓到,那一輪 CI 才真的省下;還有別的紅,那一輪照樣要重跑。
 * 預設(不帶 saved)照原判法:首輪紅的步驟有一步在收行的那幾步裡就算命中(P 是上限,寧可多給本機預算)。
 */
export function mergePointBudget(merges, collectedSteps, { window = MERGE_POINT_BUDGET_WINDOW, min = MERGE_POINT_BUDGET_MIN, saved = false } = {}) {
  const rows = (Array.isArray(merges) ? merges : []).filter((m) => firstFailuresOf(m)).slice(-window)
  const failed = (m) => firstFailuresOf(m).filter((row) => typeof row?.job === 'string' && typeof row?.step === 'string')
  const inCollected = (row) => collectedSteps.has(stepKey(row.job, row.step))
  const real = (m) => failed(m).filter((row) => !AGGREGATE_JOBS.has(row.job))
  const hit = saved ? (m) => real(m).length > 0 && real(m).every(inCollected) : (m) => failed(m).some(inCollected)
  const hits = rows.filter(hit).map((m) => m.id)
  const hitSteps = rows.filter(hit).map((m) => [...new Set(real(m).map((row) => stepKey(row.job, row.step)))])
  const walls = rows.map((m) => firstRound(m)?.wallSeconds).filter(Number.isFinite)
  const base = { recorded: rows.length, hits, hitSteps, from: rows.map((m) => m.id), p: null, ciMedianSeconds: walls.length ? median(walls) : null, budgetSeconds: null }
  if (rows.length < min) return { ...base, state: 'unmeasured', why: `有記首輪紅步驟的合回點 ${rows.length} 個,少於門檻 ${min} 個(agent-token-readback --backfill-first-failures 補歷史筆、--record 每筆記)` }
  if (!walls.length) return { ...base, state: 'unmeasured', why: `那 ${rows.length} 個合回點都沒有合回後第一輪 CI 的牆鐘(ciCost.after,attempt 1)` }
  const p = hits.length / rows.length
  const budgetSeconds = Number((p * base.ciMedianSeconds).toFixed(1))
  const span = `合回點 ${rows[0].id}…${rows[rows.length - 1].id}`
  const why = saved
    ? `每個合回點預期省下的 CI 秒數 = P ${hits.length}/${rows.length}(首輪紅的步驟 —— 匯總 job 除外 —— 全在收行的那幾步裡)× CI 中位數 ${base.ciMedianSeconds} 秒 = ${budgetSeconds} 秒(${span})`
    : `B = P ${hits.length}/${rows.length} × CI 中位數 ${base.ciMedianSeconds} 秒 = ${budgetSeconds} 秒(${span})`
  return { ...base, state: 'measured', p: Number(p.toFixed(4)), budgetSeconds, why }
}

/**
 * 純函式:合回點收的行 → 每一行放哪邊。lines = [{ key }](key = 那一行的步驟鍵);measurements = measurementsOf;budget = mergePointBudget。
 * 回 Map(key → { place, why, seconds })。判法見上方「逐行判」。
 */
export function mergePointSelection(lines, measurements, budget, { measure = false } = {}) {
  const out = new Map()
  const inOrder = () => new Map(lines.map(({ key }) => [key, out.get(key)]))  // 照輸入的順序(讀者逐行印)
  if (!measurements?.ciReadable) { for (const { key } of lines) out.set(key, { place: LOCAL, why: NO_CI_REASON, seconds: null }); return out }
  if (measure) { for (const { key } of lines) out.set(key, { place: LOCAL, why: '量測模式:合回點收的行逐行跑一遍,收據逐行記秒數(帶去 agent-token-readback --record --receipts 才成為逐行樣本)', seconds: measurements.local?.get(key)?.seconds ?? null }); return out }
  const sampled = []
  for (const { key } of lines) {
    const local = measurements.local?.get(key) ?? null
    if (!local || !Number.isFinite(local.seconds)) out.set(key, { place: GITHUB, why: '合回點:這一行沒有逐行本機樣本 —— 交 CI(合回點不套「判不了留本機」;樣本靠一次量測模式 --measure-lines 的收據記進帳本)', seconds: null })
    else sampled.push({ key, seconds: local.seconds, samples: local.samples })
  }
  if (budget?.state !== 'measured') {
    for (const row of sampled) out.set(row.key, { place: LOCAL, why: `合回點預算沒量到(${budget?.why ?? '沒有算'})—— 有逐行樣本的行不改判,照現行留本機(${row.seconds} 秒)`, seconds: row.seconds })
    return inOrder()
  }
  let total = 0
  for (const row of [...sampled].sort((a, b) => a.seconds - b.seconds || String(a.key).localeCompare(String(b.key)))) {
    const next = Number((total + row.seconds).toFixed(1))
    if (next <= budget.budgetSeconds) { total = next; out.set(row.key, { place: LOCAL, why: `合回點預算內:本機 ${row.seconds} 秒(${row.samples} 個樣本中位數),累計 ${next} 秒 ≤ ${budget.why}`, seconds: row.seconds }) }
    else out.set(row.key, { place: GITHUB, why: `超過合回點預算:本機 ${row.seconds} 秒,累計會到 ${next} 秒 > ${budget.why}`, seconds: row.seconds })
  }
  return inOrder()
}

// ── 全庫靜態檢查哪幾支值得先在本機跑(work-process.md「本機檢查」「合回點」v33;localFirstSelection)──────────────────────────
// 讀者:scripts/gates/static/ci-steps-for-changes.mjs --package(包收據)與 --merge-point --cheap-static(推送前),同一套算法。
// 錨:0.1.0-beta.168 有 34 / 44 個合回點首輪紅,其中不少在包自己的 HEAD 就量得到(governance/planning/2026-12-19-work-process-evidence-v23.md),
// 所以先在本機跑一部分。v23 的收法(單行比 CI 最快的 job 快、合計 ≤ 預期省下的 CI 秒數)2026-12-23 實跑量出兩處高估
//(governance/planning/2026-12-23-work-process-evidence-v33.md):
//   (1) 花費沒算前置:29 行預估 130 秒,實跑檢查 156.1 秒,連 build:lib 與 build-storybook 全程 270 秒,比預期省下的 130 秒還多;
//   (2) 省下的算多了:帳本只記到「步」。那 130 秒來自兩個合回點,紅的都是 Verify the shipped Storybook manifest 那一步的 test:a11y-corpus,
//       本機先跑的卻是同一步的另一行 check:llms-txt —— 那兩輪先跑了照樣紅。
// 現在:整步每一行都能先在本機跑的步驟才算省得到(紅在那一步 = 一定是先跑的行抓得到);花費 = 那幾行 + 它們要的前置(同一種只建一次);
// 只收「省下的 > 花的」的組合,一組都沒有就不用先在本機跑。檢查一支都沒少:沒先跑的交 CI,CI 照跑。

/**
 * 純函式:全庫靜態檢查值得先在本機跑哪幾行。lines = [{ key, step, whole, prep: [前置指令] }]
 *(whole = 這一步的每一行都收得進來);cap = mergePointBudget(帳本, whole 的那幾步, { saved: true })。
 * 省下 = 首輪紅的步驟全在選到的步驟裡的合回點比例 × CI 中位數;花費 = 選到的行 + 它們要的前置(每種一次)。從「首輪只紅在這幾步」的
 * 組合裡一組一組加,每次加淨省最多的,再加也不會更省就停;淨省不到 0 秒以上 → 一行都不收。
 * 回 { state, why, savedSeconds, costSeconds, prepSeconds, placement: Map(key → { place, why, seconds }) }。state:
 *   worth 有值得先跑的;none 沒有(不用先在本機跑);unmeasured 省多少或花多少量不到(沒量到 ≠ 不值得);no-ci 沒有可讀回的 CI → 全部本機。
 */
/** 純函式:首紅紀錄(scripts/data/first-red-lines.json)→ 要推前先跑的行 Map(原文行 → { count, seconds, noStorybook, scriptHash, localCommand });寫了 notFixed 理由的不收,其餘不看秒數。localCommand = 本機改跑的窄版(整條太久,或要 Storybook / 瀏覽器),在紅的那個頭單獨跑過、也紅。short = 還沒紅過、單獨跑 5 秒內的(同一支檔的 short 那一段):也先跑,沒量到就交 CI;在沒建過任何東西的副本量的,所以不為它建 */
export function firstRedLines(data) {
  const out = new Map(Object.entries(data?.short?.lines ?? {}).map(([line, seconds]) => [line, { count: 0, seconds, short: true, noStorybook: true, scriptHash: null, localCommand: null, localPrep: [] }]))
  for (const { line, localSeconds, notFixed, readsStorybook, scriptHash, localCommand, localPrep } of data?.reds ?? []) {
    if (notFixed) continue
    const prior = out.get(line)?.short ? null : out.get(line)
    out.set(line, { count: (prior?.count ?? 0) + 1, seconds: localSeconds, short: false, noStorybook: readsStorybook === false && prior?.noStorybook !== false, scriptHash: scriptHash ?? prior?.scriptHash ?? null, localCommand: localCommand ?? prior?.localCommand ?? null, localPrep: localPrep ?? prior?.localPrep ?? [] })
  }
  return out
}

export function localFirstSelection(lines, measurements, cap, firstRed = new Map()) {
  const secondsOf = (key) => { const s = measurements?.local?.get(key)?.seconds; return Number.isFinite(s) ? s : null }
  // 第二個輸入:前幾輪在這一行先紅過幾次。省不省得到一輪只看時間;第一次讀回要綠,紅過的行一律先跑,要建置的由執行器先建(BL-1021)
  const red = lines.filter((line) => firstRed.has(String(line.command).trim()))
  const result = (state, why, chosen = new Set(), { saved = null, cost = null, prep = null } = {}) => {
    const forced = state === 'no-ci' ? new Set() : new Set(red.map((line) => line.key))
    const short = red.filter((line) => firstRed.get(String(line.command).trim()).short).length
    const text = forced.size ? `首輪紅過的 ${red.length - short} 行與 5 秒內的短檢查 ${short} 行一律先跑(先把 origin/main 抓到最新);其餘:${why}` : why
    return {
      state: forced.size ? 'worth' : state, why: text, savedSeconds: saved, costSeconds: cost, prepSeconds: prep,
      placement: new Map(lines.map(({ key, step }) => [key, { place: state === 'no-ci' || chosen.has(step) || forced.has(key) ? LOCAL : GITHUB, why: text, seconds: secondsOf(key) }])),
    }
  }
  if (!measurements?.ciReadable) return result('no-ci', NO_CI_REASON)
  if (cap?.state !== 'measured') return result('unmeasured', `先在本機跑能省多少沒量到(${cap?.why ?? '沒有算'})—— 交 CI`)
  const inStep = new Map()
  for (const line of lines) inStep.set(line.step, [...(inStep.get(line.step) ?? []), line])
  const usable = cap.hitSteps.filter((steps) => steps.every((step) => inStep.get(step)?.every((line) => line.whole)))
  const round = (n) => Number(n.toFixed(1))
  if (!usable.length) return result('none', `最近 ${cap.recorded} 個合回點,沒有一次首輪只紅在本機先跑得完整的步驟 —— 先跑省不下任何一輪 CI`, new Set(), { saved: 0, cost: 0, prep: 0 })
  const missing = new Set()
  const evaluate = (chosen) => {
    const picked = [...chosen].flatMap((step) => inStep.get(step))
    const preps = [...new Set(picked.flatMap((line) => line.prep ?? []))].map(prepKey)
    const unknown = [...picked.map((line) => line.key), ...preps].filter((key) => secondsOf(key) === null)
    if (unknown.length) { for (const key of unknown) missing.add(key); return null }
    const total = (keys) => keys.reduce((sum, key) => sum + secondsOf(key), 0)
    const prep = total(preps)
    const cost = total(picked.map((line) => line.key)) + prep
    const saved = (usable.filter((steps) => steps.every((step) => chosen.has(step))).length / cap.recorded) * cap.ciMedianSeconds
    return { chosen, saved: round(saved), cost: round(cost), prep: round(prep), net: saved - cost }
  }
  let best = { chosen: new Set(), saved: 0, cost: 0, prep: 0, net: 0 }
  for (;;) {
    const trials = [...usable, usable.flat()].map((steps) => new Set([...best.chosen, ...steps])).filter((chosen) => chosen.size > best.chosen.size)
    const next = trials.map(evaluate).filter((t) => t && t.net > best.net).sort((a, b) => b.net - a.net)[0]
    if (!next) break
    best = next
  }
  if (best.chosen.size) return result('worth', `預期每次省下 CI ${best.saved} 秒 > 自己花 ${best.cost} 秒(含前置 ${best.prep} 秒)`, best.chosen, best)
  if (missing.size) return result('unmeasured', `先跑要花多少沒量到(沒有本機秒數:${[...missing].join('、')})—— 交 CI`)
  return result('none', `最近 ${cap.recorded} 個合回點裡先跑省得到的有 ${usable.length} 個,但連前置算進去,花的都不比省的少`, new Set(), { saved: 0, cost: 0, prep: 0 })
}

/**
 * 純函式(閘):ci.yml 每一步都要落在本機或 GitHub 其中一邊。
 * rows = [{ key, place, runnableLocally, githubRuns }]:place 只能是 local / github;分到本機的本機要跑得了(沒有只在 CI 的行);
 * 分到 GitHub 的那一步所在 job 要在 PR 上跑(githubRuns)。兩邊都沒有 → 問題(紅)。
 */
export function placementCoverageProblems(rows) {
  const problems = []
  for (const row of rows) {
    if (![LOCAL, GITHUB].includes(row.place)) problems.push(`${row.key}:沒有分到本機或 GitHub(${row.place ?? '沒有分類'})`)
    else if (row.place === LOCAL && !row.runnableLocally) problems.push(`${row.key}:分到本機,但本機跑不了(${row.why ?? '只在 CI'})—— 兩邊都沒有`)
    else if (row.place === GITHUB && !row.githubRuns) problems.push(`${row.key}:分到 GitHub,但它的 job 不在 PR 上跑 —— 兩邊都沒有`)
  }
  return problems
}

export { median as placementMedian }
