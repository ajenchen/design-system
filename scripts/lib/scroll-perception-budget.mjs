/**
 * 感知量測的重試預算 —— 父子行程**共用同一份**。
 *
 * 2026-09-21:父行程(test-data-table-scroll-perception.mjs)與子行程
 * (data-table-scroll-perception.mjs)各自寫 `?? 5`,於是「父的逾時由子的重試次數推導」
 * 這句話只存在於註解裡。改掉任一邊,另一邊不會跟著動,而 #143 修掉的那個缺陷
 * (父 120s < 子 5×38s)可以無聲復發。
 *
 * 現在只有這一份;兩邊都 import。
 */
export const MAX_ATTEMPTS = Number(process.env.DT_PERCEPTION_MAX_ATTEMPTS ?? 5)

/** CI 實測每次約 38 秒,取 60 秒(1.5×)當每次預算。 */
// @value-source: governance/planning/2026-12-07-threshold-source-measurements.md 「每次預算取 60000 毫秒,約 1.5 倍(數字讀自程式註解,沒有重量)」
export const PER_ATTEMPT_MS = 60000

/**
 * 作廢重跑前的退避(2026-09-29,3a9d1efc:4500 dpr1 連續 5 次整窗跳轉、0 次擷取有效 → 紅;本機同一份建置一次就過)。
 * 連續停頓多半是 runner 那幾秒在忙別的事,立刻重跑等於在同一段忙碌裡再量一次;第 n 次作廢後等 1.5s × n。
 * 只是重跑節奏,不改任何判準;父行程逾時把它算進去,免得 #143 那種「父的逾時 < 子的最壞時間」復發。
 */
// @value-source: governance/planning/2026-12-07-threshold-source-measurements.md 「CI 紀錄裡截圖串流停頓最長 1461 毫秒(2026-09-20);第一次重跑前等 1500 毫秒,剛好讓那麼長的停頓過去(數字讀自程式註解,位置是 AI 推導)」
export const RETRY_BACKOFF_STEP_MS = 1500
export const retryBackoffMs = (attempt) => RETRY_BACKOFF_STEP_MS * attempt
const totalBackoffMs = (attempts) => Array.from({ length: Math.max(0, attempts - 1) }, (_, i) => retryBackoffMs(i + 1)).reduce((a, b) => a + b, 0)

/** 父行程 spawnSync 的逾時:子行程最壞跑完所有重試(含各次退避)+ 收尾餘裕。 */
export const controlTimeoutMs = (attempts = MAX_ATTEMPTS) => attempts * PER_ATTEMPT_MS + totalBackoffMs(attempts) + 30000

/**
 * 冷卻後再一輪(2026-11-17,A26)【AI 推導 2026-11-17】:一輪 MAX_ATTEMPTS 次**全部**整窗跳轉、且沒有一次擷取有效
 * (= 走到 INSTRUMENT-FAIL)時,同一步裡冷卻後把整段再跑一輪;判準一格不動,只是多一輪量的機會。
 * 錨:41622d91 dpr1(398 / 398 / 420 / 431 / 403px)、ca46a310 dpr2(510 / 554 / 553 / 441 / 454px)兩支都是 5 次全作廢,
 * 每一次的殼 / 滿列留白都是 0 —— 紅的是「量不到」,不是表格。
 *
 * **只在知道 job 還剩多少時間時才開**:截止時刻由呼叫端(ci.yml 該步)以 `DT_PERCEPTION_DEADLINE_EPOCH`(epoch 秒)給;
 * 沒給 / 解不開 → 不開(「不知道會不會超時 = 不開」,與 lib/fast-scroll-gate-policy.mjs nextExtraRound 同一條)。
 * 一輪的估計 = 冷卻 + 次數 × **本次執行最慢那一次**的牆鐘(CI 上同一步的嘗試是 9–11 秒或 38–41 秒雙峰,取最慢才不低估)
 * + 各次退避。輪中每次重跑前再問一次 `attemptFits`,所以就算後面幾次比估計慢,超出截止也頂多一次的散布。
 */
// @value-source: governance/planning/2026-12-07-threshold-source-measurements.md 「前一輪五次之間已經等過 1.5 + 3 + 4.5 + 6 = 15 秒還是全作廢,再等同樣久沒有新意;取兩倍 = 30000 毫秒(倍數是 AI 推導,還沒有「冷卻後就好了」的紀錄可以對)」
export const EXTENSION_COOLDOWN_MS = 30000
export const deadlineMsFromEnv = (raw = process.env.DT_PERCEPTION_DEADLINE_EPOCH) => {
  const s = raw == null || raw === '' ? NaN : Number(raw)
  return Number.isFinite(s) && s > 0 ? s * 1000 : NaN
}
/** 冷卻後再一輪要不要開。回 { go, why, estMs }。 */
export function extensionRoundPlan({ nowMs, deadlineMs, slowestAttemptMs, attempts = MAX_ATTEMPTS, cooldownMs = EXTENSION_COOLDOWN_MS }) {
  if (!Number.isFinite(deadlineMs)) return { go: false, why: 'no-deadline', estMs: NaN }
  if (!(Number.isFinite(slowestAttemptMs) && slowestAttemptMs > 0)) return { go: false, why: 'no-estimate', estMs: NaN }
  const estMs = cooldownMs + attempts * slowestAttemptMs + totalBackoffMs(attempts)
  if (!Number.isFinite(nowMs) || nowMs + estMs > deadlineMs) return { go: false, why: 'budget', estMs }
  return { go: true, why: 'go', estMs }
}
/** 延長輪裡,下一次(含它之前的退避)還放得進截止嗎。截止不明 → false。 */
export const attemptFits = ({ nowMs, deadlineMs, slowestAttemptMs, backoffMs = 0 }) =>
  Number.isFinite(deadlineMs) && Number.isFinite(nowMs) && Number.isFinite(slowestAttemptMs) && nowMs + backoffMs + slowestAttemptMs <= deadlineMs

/**
 * 整窗跳轉(停頓)判準:單一 scroll 事件跳過視窗高的這個比例 → 那一次作廢(data-table-scroll-perception.mjs;2026-09-10 918a2821 讀回定的 3/4)。
 * 父子共用這一份:對照組的停頓容忍度由它推導。
 */
export const STALL_FRACTION = 0.75

/**
 * 對照組的捲動條件(BL-345,0.1.0-beta.162)【AI 推導 2026-12-10】。對照組要證明的是「偵測器會紅」,不是測速度 ——
 * 所以要選**停頓不會讓那一次作廢**的速度,讓弄壞的 160ms 延遲在一般判準下量得到,而不是被機器停頓蓋掉。
 * 一次停頓讓 scroll 事件跳 ≈ 速度 × 停頓時間;跳過視窗高 × STALL_FRACTION 才作廢 → 這個速度下容忍的停頓 = stallToleranceMs。
 * 3000px/s(2026-09-10 起)只容忍 467 × 0.75 / 3000 ≈ 117ms,而 runner 上量到的停頓換算是 118–130ms:
 * 0.1.0-beta.161 check run 146665980116 跳 354 / 391 / 356px、pkg/b162 run 48532880287 跳 366 / 365px、run 48554004740 跳 378 / 367 / 385px
 * (都在 3000px/s;最大 391px ≈ 130ms)。停頓的那幾次作廢,最後一次又是停頓時閘改走慢機器判準(容許先出殼)→ 160ms 延遲量不到。
 * 跳距 = 兩個 scroll 事件之間的捲動量 = 速度 × 間隔,同樣的停頓在一半速度下跳一半(本機 dpr2 實測:主執行緒忙等 150ms 時 3000 → 243px、1500 → 117px;
 * 忙等 333ms 時 239 → 119px;不忙等 131 → 50px)。
 * 1500px/s = 一般速度閘在 CI 斷言的最低速(ci.yml dpr1 / dpr2 迴圈的第一格),容忍 ≈ 233ms,是上面最大停頓的 1.8 倍;
 * 弄壞的延遲(160ms 殼)與一般判準(零殼)都與速度無關,所以換速度不改這格要證明的東西(本機 1500 dpr2 --sabotage=on:殼 18 幀、延遲 150ms,照紅)。
 */
// @value-source: .github/workflows/ci.yml:1808 「for peak in 1500 3000 4500; do dpr2_run "perception-$peak"」(dpr2 迴圈第一格)
export const CONTROL_PEAK_PX_S = 1500
export const CONTROL_DPR = 2
/** 這個速度下,停頓多久才會讓那一次被判整窗跳轉(毫秒)。 */
export const stallToleranceMs = ({ peakPxS, viewportHeightPx, stallFraction = STALL_FRACTION }) => (stallFraction * viewportHeightPx * 1000) / peakPxS
/** CI 上量到的整窗跳轉(都在 3000px/s;出處見 CONTROL_PEAK_PX_S 說明)。換算成停頓毫秒 = 跳距 / 3000 × 1000。 */
export const OBSERVED_RUNNER_STALL_JUMPS_AT_3000 = [354, 391, 356, 366, 365, 378, 367, 385]

/**
 * 對照組(--sabotage=…)這一跑怎麼讀(BL-345,2026-12-08)。回 'red' | 'slow-path' | 'detector-failed'。
 * 錨:0.1.0-beta.161 第 23 輪 check run 146665980116 的 artifact(datatable-scroll-perception-controls)—— --sabotage=on 五次子行程**每一次都 exit 1**
 * (殼 45–50 幀、延遲 408–476ms,偵測器每次都量到),但五次都被作廢(送幀缺口 2 次、整窗跳轉 3 次),最後一次是整窗跳轉 → 閘改用慢機器判準;
 * 慢機器判準照 AD62 設計容許「先出殼不留白」,於是 160ms 的延遲內容判綠、exit 0,對照組報「偵測器失效」。
 * 停頓的那幾次,沒弄壞的產品也會先出殼 —— 那一跑分不出「延遲是弄壞的」還是「機器慢」:是**量不到**,不是偵測器失效(M37)。
 * 只有 'on' 會這樣:'ink'(藏墨跡 = 留白)在慢機器判準下照樣紅,exit 0 就是偵測器失效。沒有嘗試紀錄不得當成慢機器。
 */
export function controlRunOutcome({ mode, status, attempts = [] }) {
  if (status === 1) return 'red'
  if (status === 0 && mode === 'on' && attempts.length > 0 && attempts.at(-1)?.stalled === true) return 'slow-path'
  return 'detector-failed'
}
