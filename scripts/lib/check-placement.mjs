// 本機 / GitHub 檢查分工的判準(work-process.md「本機檢查」;0.1.0-beta.167 placement,cisplit BL-NEW-1 部分搬)。
// 判準、門檻怎麼算、理由只住這裡;讀者:
//   scripts/gates/static/ci-steps-for-changes.mjs --run --package —— 照它分本機跑哪幾步、其餘交 PR CI(收據 stepSeconds 逐步記秒數 = 下一次的實測);
//   scripts/tools/agent-token-readback.mjs --record --receipts —— 合回點帳本那一筆的 ciCost(cost 包 S5 的欄位)同時放兩半:
//     CI 那一半 ciCost.after = defense-health ciCostSnapshot 的形狀 { basis, runIds, wallMinutes, machineMinutes, jobs }(+ attempt);
//     本機那一半 ciCost.local.seconds = 各張收據 stepSeconds 的步驟鍵秒數(localSamples)。帳本的讀數兩半都只有這一份
//    (holistic-review-167 P5;placement 規格核對必修 1:欄位名只在 LEDGER_FIELD 一處對齊);
//   scripts/lib/defense-health.mjs classifyMergePoints —— 每個合回點用最新實測重算,分類變了列進 release:status「防線健康」(到期機制:
//     沒有未結待辦點名就停在合併前);只列出,不改規則文字 —— 下一版照實測落地。
// @implements packages/design-system/ds-canonical/rules/work-process.md#本機檢查 「本機 / GitHub 怎麼分由 `scripts/lib/check-placement.mjs` 從實測算」 sha:70144a2a75b0
// @implements-reviewed 2026-12-16: 「本機檢查」分工那一句的 DS repo 專用清單補「`node scripts/lib/implements-trace.mjs --check-files=<改到的檔>`」與「動到 ts 時 `npm run build:lib`」(協調者 12-15 22:55 做法;placement 規格核對必修 2);本檔引的句子一字未改,判定不用改
// @implements packages/design-system/ds-canonical/rules/work-process.md#本機檢查 「慢的、跨包的、要瀏覽器的交唯一 PR 的 GitHub CI 依改動選 job 跑(同一個裁決在哪裡先拿到就放哪裡)」 sha:70144a2a75b0
// @implements-reviewed 2026-12-16: 合回點 gate-reachability「改到的句子要有著落」逐句交代:分工那一句後半「慢的、跨包的、要瀏覽器的交唯一 PR 的 GitHub CI 依改動選 job 跑」就是本檔 classifyStep 的判序(要瀏覽器 / 只在 CI、跨包 → GitHub;其餘本機秒數 ≤ 門檻才本機),補宣告;判定沒改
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
// 準備(setup:dependencies、build:lib)不算進單步秒數:每個工作副本做一次、本機所有檢查共用(tsc 本身就要),不是哪一步的代價。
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
export const PLACE_LABEL = Object.freeze({ [LOCAL]: '本機', [GITHUB]: 'GitHub' })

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

/**
 * 純函式:收據(ci-steps-for-changes --receipt 的 JSON;草稿就取 localChecks)→ { 步驟鍵: 秒數 }。讀唯一的逐步秒數欄 stepSeconds,
 * 只算真的跑了的(OK / FAIL);同一個鍵拆成幾筆(--package 本包那幾行、hook 測試只跑幾支)就加總。沒有 stepSeconds(舊收據)→ null(量不到)。
 */
export function receiptSeconds(receipt) {
  const lc = receipt && typeof receipt === 'object' && receipt.localChecks ? receipt.localChecks : receipt
  if (!Array.isArray(lc?.stepSeconds)) return null
  const out = {}
  for (const row of lc.stepSeconds) {
    if (!['OK', 'FAIL'].includes(row?.status) || !Number.isFinite(row?.seconds) || typeof row?.job !== 'string' || typeof row?.step !== 'string') continue
    const key = stepKey(row.job, row.step, row.part ?? null)
    out[key] = Number(((out[key] ?? 0) + row.seconds).toFixed(1))
  }
  return out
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
  local: { label: '本機那一半沒有實測', detail: '合回點帳本沒有任何一筆 ciCost.local.seconds(記合回點都沒帶 --receipts,或帶的收據沒有 stepSeconds)', fix: '任一個合回點記帳時帶 --receipts=<ci-steps-for-changes --run --receipt 寫的收據>(有 stepSeconds 的;不帶 --package 的完整收據記得最全)' },
})
/**
 * 純函式:合回點帳本的 merges → 現行實測。兩半各自取窗(本機樣本不被只有 CI 讀數的合回點擠出窗,反之亦然):
 *   ciReadable  最近 window 個有實測的合回點裡至少一個有 CI 讀回(讀回停了 window 個合回點 → false → 全部本機)
 *   threshold   最近 window 個有合回後第一輪 CI 讀回的合回點的牆鐘中位數(沒有 = null)
 *   local       每一步各取最近 window 個有這一步本機實測的合回點的樣本中位數(Map 鍵 → { seconds, samples, from: [合回點代號] })
 *   blind       有可讀回的 CI 但秒數判不了的原因代號(PLACEMENT_BLIND 的鍵;沒有可讀回的 CI 時恆為空 —— 那時全部本機,不靠秒數)
 * 沒有任何一筆 → threshold null、local 空、ciReadable false、blind 空。
 */
export function measurementsOf(merges, { window = PLACEMENT_WINDOW } = {}) {
  const all = Array.isArray(merges) ? merges : []
  const recent = all.filter(measured).slice(-window)
  const ciReadable = recent.some((m) => ledgerCiRound(m) !== null)
  const rounds = all.map((m) => ({ id: m.id, ci: firstRound(m) })).filter(({ ci }) => ci).slice(-window)
  const perStep = new Map()
  for (const m of all) for (const [key, list] of Object.entries(localOf(m) ?? {})) perStep.set(key, [...(perStep.get(key) ?? []), { id: m.id, list }])
  const local = new Map([...perStep].map(([key, rows]) => {
    const last = rows.slice(-window)
    const samples = last.flatMap((row) => row.list)
    return [key, { seconds: median(samples), samples: samples.length, from: last.map((row) => row.id) }]
  }))
  const threshold = rounds.length ? { seconds: median(rounds.map(({ ci }) => ci.wallSeconds)), runs: rounds.map(({ id, ci }) => ({ id, runId: ci.runId, wallSeconds: ci.wallSeconds })) } : null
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
  if (!measurements?.ciReadable) return { place: LOCAL, why: '沒有可讀回的 CI(合回點帳本最近沒有整合分支 CI 的讀回)—— 照現行在本機跑完整檢查' }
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
  for (const [key, local] of measurements?.local ?? []) out.set(key, { place: classifyStep({ key }, measurements).place, ...stateOf(measurements, local.seconds) })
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
