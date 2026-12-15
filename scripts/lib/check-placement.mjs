// 本機 / GitHub 檢查分工的判準(work-process.md「本機檢查」;0.1.0-beta.167 placement,cisplit BL-NEW-1 部分搬)。
// 判準、門檻怎麼算、理由只住這裡;讀者:
//   scripts/gates/static/ci-steps-for-changes.mjs --run --package —— 照它分本機跑哪幾步、其餘交 PR CI(收據逐步記秒數 = 下一次的實測);
//   scripts/tools/agent-token-readback.mjs --record --receipts —— 把各包收據的逐步秒數記進合回點帳本那一筆的 placement 欄(本機那一半);
//     CI 那一半不在這裡讀:合回點帳本同一筆裡 cost 包以 defense-health ciJobCost 寫的整合分支那一輪讀數(holistic-review-167 P5:
//     改後讀數只有一份;ledgerCiRound 是唯一對齊點);
//   scripts/lib/defense-health.mjs classifyMergePoints —— 每個合回點用最新實測重算,分類變了列進 release:status「防線健康」(到期機制:
//     沒有未結待辦點名就停在合併前);只列出,不改規則文字 —— 下一版照實測落地。
// @implements packages/design-system/ds-canonical/rules/work-process.md#本機檢查 「本機 / GitHub 怎麼分由 `scripts/lib/check-placement.mjs` 從實測算」 sha:bcc9fc0953f3
//
// 判準(量測報告 (c)「同一個裁決在哪裡先拿到就放哪裡」,協調者 2026-12-15 轉 user 原話「會自動合理判準何時該放入 GitHub 何時本機？未來也會自動？」):
//   一步的裁決在本機要等「本機秒數」;交 GitHub 要等整合分支推送後那一輪 CI(依改動選 job)的牆鐘,含排隊。
//   本機秒數 ≤ 那一輪牆鐘 → 本機先拿到 → 本機;否則 GitHub。先看有沒有可讀回的 CI(work-process.md「本機檢查」的條件):
//   (0) 沒有 → 全部本機(現行完整檢查;沒接 GitHub 的使用端也是這一格)。這支工具的查證法 = 合回點帳本最近 PLACEMENT_WINDOW 個
//       有實測的合回點裡,至少一個有整合分支那一輪 CI 的讀回(ledgerCiRound;DS repo 的 main 受保護、必過檢查與讀回由
//       infra/governance/release-workflow.json 的五步守)。讀回停了三個合回點 → 回到全部本機。
//   有可讀回的 CI 時,下列三種不比秒數,直接 GitHub:
//   (1) 要瀏覽器、或有只在 CI 才有的行 / 環境 / 簽出 —— 本機拿不到同一個裁決;
//   (2) 跨包:裁決的輸入超出本包改動 —— 掃整個 repo、對不出讀什麼、共用設定或 job 環境改了(整步重跑)、hook 測試要全套、
//       讀各包只交草稿的共用檔(待辦正本、變更帳本、目標缺口表;合回時才套)、讀 Storybook 建置(每一包的 story 編成一份)
//       —— 別包合進整合分支後裁決才定,在本包工作副本上算出來的是另一個裁決(ci-steps-for-changes lineCross / runnerUnits 算);
//   (3) 沒有實測:沒有本機秒數(新加的 CI 步驟、從沒在本機跑過的)—— 沒有數字不放本機,免得新步驟因為沒人分類兩邊都不跑
//       (GitHub 每輪照跑依改動選到的 job,合併前 exact head 全套)。
// 門檻(秒)= 最近 PLACEMENT_WINDOW 個有實測的合回點裡,合回後第一次跑的那一輪 CI 的牆鐘中位數(第一個 job 建立到最後一個
// job 結束,含排隊)= 一包合進整合分支後真的要等的那一輪;只重跑紅的那一次(attempt ≥ 2)不算。合回點帳本那一欄本來就只記合回點那一輪,
// main 推送與合併前 exact head 全套那幾輪不在帳本,不必另外篩。
// 本機秒數 = 同一批合回點裡,各包收據那一步的實跑秒數(收據 timings)的中位數;一輪負載高(0.1.0-beta.166 負載 40–150)的樣本
// 不會單獨把一步翻邊,要連續兩個合回點都慢才翻 —— 窗取 3 的理由。
// 準備(setup:dependencies、build:lib)不算進單步秒數:每個工作副本做一次、本機所有檢查共用(tsc 本身就要),不是哪一步的代價。
// 重判:defense-health 拿「不含最新一筆」與「含最新一筆」各算一次,有實測的步驟本機 / GitHub 換邊就列出哪一步、從哪邊到哪邊、依據的數字。

/** 門檻與本機秒數取最近幾個有實測的合回點(中位數;1 個也算;0 個 = 沒有可讀回的 CI → 全部本機) */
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

/** 一步的鍵:ci.yml 的 job 名(原文,含 ${{ }})› 步驟名。執行器加在步驟名後面的拆分說明不算(stepKeyOfLabel 去掉) */
export const stepKey = (jobName, stepName) => `${jobName} › ${stepName}`
const RUNNER_SUFFIX = /\((?:本機只跑改到的檔引用的 \d+ \/ \d+ 支|其餘 \d+ 支|0 \/ \d+ 支|本機跑的 \d+ 行|交 PR CI 的 \d+ 行)\)$/
/** hook 測試全套另成一鍵(全套與只跑幾支的秒數差一個量級,不混進同一個中位數) */
const RUNNER_FULL_SUITE = /\(全套 \d+ 支\)$/

/**
 * 合回點帳本一筆裡 CI 那一輪的讀數放在哪個欄位(P5:cost 包 ciJobCost 寫,本檔只讀)。合回時兩包欄位名對不上就只改這一處。
 */
export const CI_READING_FIELD = 'ciCost'
/**
 * 純函式:合回點帳本一筆 → 整合分支那一輪 CI 的讀數 { runId, attempt, wallSeconds, queueMaxSeconds },沒有 / 形狀不合 = null(量不到,不猜)。
 * 讀 merge[CI_READING_FIELD].after —— 合回後那一輪(ciJobCost 一輪的摘要 { id, wallMinutes, … }:wallMinutes = 第一個 job 建立到
 * 最後一個結束,含排隊)。attempt(第幾次跑,GitHub run_attempt)沒有 = null(帳本那一欄記的是合回後第一次讀回);有就要是整數。
 */
export function ledgerCiRound(merge) {
  const r = merge?.[CI_READING_FIELD]?.after
  if (!r || typeof r !== 'object') return null
  const runId = r.runId ?? r.id
  if (!/^\d+$/.test(String(runId ?? '')) || !Number.isFinite(r.wallMinutes) || r.wallMinutes <= 0) return null
  if (r.attempt !== undefined && r.attempt !== null && !(Number.isInteger(r.attempt) && r.attempt >= 1)) return null
  return { runId: String(runId), attempt: r.attempt ?? null, wallSeconds: Number((r.wallMinutes * 60).toFixed(1)), queueMaxSeconds: Number.isFinite(r.queueMaxMinutes) ? Number((r.queueMaxMinutes * 60).toFixed(1)) : null }
}

/**
 * 純函式:收據(ci-steps-for-changes --receipt 的 JSON;草稿就取 localChecks)→ { 步驟鍵: 秒數 }。只算真的跑了的(OK / FAIL);
 * 同一步拆成幾筆(--package、hook 測試只跑幾支)就加總。沒有 timings(舊收據)→ null(量不到)。
 */
export function receiptSeconds(receipt) {
  const lc = receipt && typeof receipt === 'object' && receipt.localChecks ? receipt.localChecks : receipt
  if (!Array.isArray(lc?.timings)) return null
  const out = {}
  for (const t of lc.timings) {
    if (!['OK', 'FAIL'].includes(t?.status) || !Number.isFinite(t?.seconds) || typeof t?.key !== 'string') continue
    out[t.key] = Number(((out[t.key] ?? 0) + t.seconds).toFixed(1))
  }
  return out
}

/**
 * 純函式:舊收據沒有 timings 時,執行器自己印的逐步結果行(「OK   [5/38] <job 名> › <步驟名>(53.6s,exit 0)…」)→ { 步驟鍵: 秒數 }。
 * 只認執行器的格式(同一支程式印的);認不出任何一行 → null。
 */
export function runnerOutputSeconds(text) {
  const out = {}
  let n = 0
  for (const line of String(text ?? '').split('\n')) {
    const m = /^(?:OK {2}|FAIL) \[\d+\/\d+\] (.+?) › (.+)\((\d+(?:\.\d+)?)s,exit /.exec(line)
    if (!m) continue
    const key = stepKey(m[1], m[2].replace(RUNNER_FULL_SUITE, '(全套)').replace(RUNNER_SUFFIX, ''))
    out[key] = Number(((out[key] ?? 0) + Number(m[3])).toFixed(1))
    n += 1
  }
  return n ? out : null
}

/**
 * 純函式:一個合回點本機那一半的實測(寫進合回點帳本那一筆的 placement 欄)。samples = 各包收據的 { 步驟鍵: 秒數 }。
 * 同一步多包都跑 → 每包一個樣本(陣列)。CI 那一半是同一筆的 CI_READING_FIELD(cost 包寫)。
 */
export function placementRecord({ samples }) {
  const local = {}
  for (const sample of samples) for (const [key, seconds] of Object.entries(sample ?? {})) (local[key] ??= []).push(seconds)
  return { local, receipts: samples.length }
}

/** 形狀檢查(合回點帳本的讀寫兩邊都用;undefined / null = 這一筆沒有記實測) */
export function placementProblems(placement, where = 'placement') {
  if (placement === undefined || placement === null) return []
  const errors = []
  if (typeof placement !== 'object') return [`${where} 要是物件`]
  for (const k of Object.keys(placement)) if (!['local', 'receipts'].includes(k)) errors.push(`${where} 不認得的欄位「${k}」(只有 local、receipts;CI 那一輪的讀數在同一筆的 ${CI_READING_FIELD})`)
  if (!placement.local || typeof placement.local !== 'object' || Array.isArray(placement.local)) errors.push(`${where}.local 要是 { 步驟鍵: [秒數…] }`)
  else for (const [key, list] of Object.entries(placement.local)) if (!Array.isArray(list) || !list.length || !list.every((s) => Number.isFinite(s) && s >= 0)) errors.push(`${where}.local「${key}」要是非空的秒數陣列`)
  if (!Number.isInteger(placement.receipts) || placement.receipts < 0) errors.push(`${where}.receipts 要是 ≥ 0 的整數`)
  return errors
}

/** 一筆合回點有沒有實測(本機那一半形狀合格,或有 CI 那一輪的讀數) */
const measured = (m) => Boolean((m?.placement && !placementProblems(m.placement).length) || ledgerCiRound(m))
/**
 * 純函式:合回點帳本的 merges → 現行實測:門檻(最近 window 個有實測的合回點的 CI 牆鐘中位數)與每步本機秒數(同一批的中位數)。
 * 沒有任何一筆 → threshold null(量不到)、local 空、ciReadable false。
 */
export function measurementsOf(merges, { window = PLACEMENT_WINDOW } = {}) {
  const recent = (Array.isArray(merges) ? merges : []).filter(measured).slice(-window)
  // 門檻只取合回後第一次跑的那一輪 = 一包合進整合分支後真的要等的那一輪(只重跑紅的那一次不是)
  const rounds = recent.map((m) => ({ id: m.id, ci: ledgerCiRound(m) })).filter(({ ci }) => ci && (ci.attempt ?? 1) === 1)
  const walls = rounds.map(({ ci }) => ci.wallSeconds)
  const lists = new Map()
  for (const m of recent) for (const [key, list] of Object.entries(m.placement?.local ?? {})) lists.set(key, [...(lists.get(key) ?? []), ...list])
  return {
    basis: recent.map((m) => m.id),
    ciReadable: recent.some((m) => ledgerCiRound(m) !== null),
    threshold: walls.length ? { seconds: median(walls), runs: rounds.map(({ id, ci }) => ({ id, runId: ci.runId, wallSeconds: ci.wallSeconds, queueMaxSeconds: ci.queueMaxSeconds ?? null })) } : null,
    local: new Map([...lists].map(([key, list]) => [key, { seconds: median(list), samples: list.length }])),
  }
}

/**
 * 純函式:判一步(或一步裡的幾行)放哪邊。input:
 *   key            步驟鍵(stepKey)
 *   ciOnly         要瀏覽器 / 只在 CI 才有的行、環境或簽出的說明(沒有 = null)
 *   crossPackage   跨包的說明(沒有 = null)
 * measurements = measurementsOf 的結果(沒有 = 沒有可讀回的 CI)。
 * 回 { place, why }(why 寫明依據的數字)。
 */
export function classifyStep({ key, ciOnly = null, crossPackage = null }, measurements) {
  if (!measurements?.ciReadable) return { place: LOCAL, why: '沒有可讀回的 CI(合回點帳本最近沒有整合分支 CI 的讀回)—— 照現行在本機跑完整檢查' }
  if (ciOnly) return { place: GITHUB, why: `要瀏覽器或只在 CI 才有:${ciOnly}` }
  if (crossPackage) return { place: GITHUB, why: `跨包(輸入超出本包改動):${crossPackage}` }
  const local = measurements?.local?.get(key) ?? null
  if (!local || !Number.isFinite(local.seconds)) return { place: GITHUB, why: '沒有本機實測秒數(新步驟或從沒在本機跑過)—— 沒有數字不放本機' }
  const threshold = measurements?.threshold
  if (!threshold || !Number.isFinite(threshold.seconds)) return { place: GITHUB, why: '門檻量不到(有 CI 讀回,但最近沒有合回後第一次跑的一輪)—— 沒有數字不放本機' }
  const cost = local.seconds
  const basis = `本機 ${cost} 秒(${local.samples} 個樣本中位數)、門檻 ${threshold.seconds} 秒(CI ${threshold.runs.map((r) => `run ${r.runId} ${r.wallSeconds} 秒`).join('、')} 的中位數)`
  return cost <= threshold.seconds ? { place: LOCAL, why: `本機先拿到裁決:${basis}` } : { place: GITHUB, why: `GitHub 先拿到裁決:${basis}` }
}

/**
 * 純函式:只看數字的判定(有本機秒數的步驟;靜態屬性 —— 瀏覽器、跨包 —— 不隨實測變,不在重判範圍)→ Map(鍵 → { place, seconds })。
 */
export function timeVerdicts(measurements) {
  const out = new Map()
  for (const [key, local] of measurements?.local ?? []) {
    const t = measurements.threshold?.seconds
    const place = !measurements.ciReadable || (Number.isFinite(t) && local.seconds <= t) ? LOCAL : GITHUB
    out.set(key, { place, seconds: local.seconds, threshold: Number.isFinite(t) ? t : null, ciReadable: Boolean(measurements.ciReadable) })
  }
  return out
}

export const PLACEMENT_FINDING_PREFIX = 'defense-health/check-placement/'
/**
 * 純函式(defense-health 用):最新一筆有實測的合回點加進來之後,哪些步驟換邊 → 一項發現(鍵帶那個合回點代號)。
 * 前一次 = 不含最新那一筆的 measurementsOf;新出現實測的步驟算「GitHub(沒有實測)→ 本機 / GitHub」。沒有任何實測 → 沒有發現。
 */
export function placementFindings(merges, { window = PLACEMENT_WINDOW } = {}) {
  const withData = (Array.isArray(merges) ? merges : []).filter(measured)
  if (!withData.length) return { changes: [], findings: [], latest: null, now: measurementsOf([], { window }) }
  const latest = withData[withData.length - 1]
  const prior = measurementsOf(withData.slice(0, -1), { window })
  const before = timeVerdicts(prior)
  const now = measurementsOf(withData, { window })
  const after = timeVerdicts(now)
  const changes = []
  for (const [key, next] of after) {
    // 前一次沒有這一步的實測:有可讀回的 CI 時它在 GitHub(沒有數字不放本機),沒有時全部本機
    const prev = before.get(key) ?? { place: prior.ciReadable ? GITHUB : LOCAL, seconds: null, threshold: prior.threshold?.seconds ?? null, ciReadable: prior.ciReadable }
    if (prev.place !== next.place) changes.push({ key, from: prev.place, to: next.place, before: prev, after: next })
  }
  const describe = (c) => `${c.key}:${PLACE_LABEL[c.from]} → ${PLACE_LABEL[c.to]}(本機 ${c.before.seconds ?? '沒有實測'} → ${c.after.seconds} 秒;門檻 ${c.before.threshold ?? '量不到'} → ${c.after.threshold ?? '量不到'} 秒${c.before.ciReadable === c.after.ciReadable ? '' : `;可讀回的 CI ${c.before.ciReadable ? '有' : '沒有'} → ${c.after.ciReadable ? '有' : '沒有'}`})`
  const findings = changes.length ? [{ kind: 'check-placement', key: `${PLACEMENT_FINDING_PREFIX}${latest.id}`, detail: `本機 / GitHub 分工依合回點「${latest.id}」的實測改判 ${changes.length} 步(只列出,規則文字由下一版照實測落地):${changes.map(describe).join(';')}` }] : []
  return { changes, findings, latest: latest.id, now }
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

export { median as placementMedian, RUNNER_SUFFIX }
