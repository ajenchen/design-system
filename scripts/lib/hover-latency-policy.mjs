// ═══════════════════════════════════════════════════════════════════════════
// 列 hover 反應延遲閘的「判定政策」(純函式,供對照表驗)
// ═══════════════════════════════════════════════════════════════════════════
//
// **為什麼抽出來**(2026-09-20,main 因此紅了一次):
// 原本的判定是 `lost = 樣本數 - 量到數字的樣本數`,也就是**只要沒量到就算產品沒變色**。
// 但 `took = NaN` 只代表「1.5 秒內沒抓到變色的那張幀」,有兩種完全不同的成因:
//
//   (a) 有幀可看,每一張都沒變色  → 產品真的卡住,**這是真訊號**
//       (2026-09-12 CI 抓到的 3 次屬於這類,是真 bug)
//   (b) hover 之後串流**一張幀都沒送** → 儀器看不到
//       (2026-09-20 那次:送幀間隔最大 1461ms,而門檻正好 1500ms)
//
// 舊判定把兩者混為一談 ——「沒觀察到」被當成「沒發生」。那次 main 紅的時候,
// 同一份內容在分支上剛跑綠、前 11 次 CI 也全綠,而失敗訊息卻在指控產品。
// 閘自己的檔頭寫著「lost 與串流間隔無關」—— 那是**註解裡的斷言,程式沒有任何地方在執行它**。
//
// 現在分開:(a) 照舊紅;(b) 不得指控產品,但也**不准默默放行** ——
// 被吃掉太多樣本時這一輪證明不了任何事,要以**儀器失效**(starved)的名義紅。

/** 串流全盲會吃掉樣本;剩太少就證明不了任何事。 */
// @value-source: governance/planning/2026-12-07-threshold-source-measurements.md 「CI 一輪最少取樣 8 次,可用的要過半,中位數才代表這一輪:8 次的過半是 5 次。正常實量每一輪都全部可用(門檻取「過半」是 AI 推導)」
export const MIN_USABLE_SAMPLES = 5

/**
 * 這一次取樣是不是「串流全盲」——hover 之後**一張幀都沒送**。
 *
 * **2026-09-21 從閘裡抽出來的理由**:判定表把 `blindness` 當**輸入**餵進來,
 * 所以永遠測不到算這個值的那一行。把它硬寫成 `true`,2026-09-12 抓到的那個真 bug
 * 會從紅變綠而所有測試照樣全過 —— 這正是本 session 反覆踩到的同一條
 *(「吃參數的純函式,參數邊界就是測試的天然盲點」)。
 */
export function isStreamBlind({ hit, framesAfter, firstGap = NaN, maxGap = NaN }) {
  if (hit) return false
  if (framesAfter === 0) return true
  // 2026-09-23(同一天在兩個純治理 PR 上各紅一次):有幀,但串流在那 1.5 秒裡停頓超過門檻 —— 停頓期間瀏覽器同一顆
  // 主執行緒也在停(靜置期送幀間隔 1231 / 1490ms;門檻 1500ms),hover 事件根本沒被處理,那不是「列沒變色」,是「這段
  // 時間沒人在看」。綠燈輪的靜置期抖動實測 ≤ 355ms,誤紅輪 ≥ 1231ms,門檻取在中間偏嚴的 500ms。
  // 真 bug(2026-09-12)那一輪幀距正常、只是顏色沒變 —— 這條分不掉它,照樣 lost。
  return firstGap > STREAM_STALL_MS || maxGap > STREAM_STALL_MS
}

/** 幀距超過這個數字 = 串流(與同一顆主執行緒)在停頓;綠燈輪的抖動最大 355ms、誤紅輪最小 1231ms(2026-09-20 / 09-23 實測) */
// @value-source: governance/planning/2026-12-07-threshold-source-measurements.md 「門檻 500 毫秒在兩者之間(數字讀自程式註解 2026-09-20 / 09-23 的紀錄,沒有重量)」
export const STREAM_STALL_MS = 500

/**
 * 這一次取樣是不是「看不到」—— 串流全盲(isStreamBlind),**或取樣點不屬於那一列**(2026-09-25,待辦總帳 C12①)。
 *
 * `owned` 由閘的頁面端所有權檢查算出:elementFromPoint 點到的是那一列的子孫,而且中間沒有任何自己有底色的元素。
 * false = 這個像素被別的東西蓋住(實測:左釘選面板列的拖曳把手),量到的是蓋上來的東西,不是列 ——
 * **不論有沒有「命中」一律看不到**(命中的可能正是把手淡入造成的變化)。舊取樣點「列左緣 +6」捲動後那幾次
 * 「1.5 秒沒變色」就是這樣來的。`owned` 必須明確給 true / false:沒量就是沒量,不得當成「屬於」。
 */
export function isBlindSample({ owned, baseline = true, ...stream }) {
  if (typeof owned !== 'boolean') throw new TypeError(`isBlindSample:owned 必須是 true / false(取樣點有沒有證明屬於那一列),實得 ${JSON.stringify(owned)}`)
  if (typeof baseline !== 'boolean') throw new TypeError(`isBlindSample:baseline 必須是 true / false(hover 前串流有沒有送過圖),實得 ${JSON.stringify(baseline)}`)
  if (!owned) return true
  // 2026-09-27(M37):hover **之前**串流一張幀都沒送 → 串流沒在動 → 這一次什麼都看不到(2026-12-26 起基準是當場截圖,這一項只看串流)。
  // 先前閘在這裡 `continue`:樣本既不進 samples 也不進 blindness,判定表根本不知道有這一次 —— 樣本數默默變少,
  // starved(可用樣本不足 = 儀器失效)永遠算不到它。看不到就要記成看不到,不得跳過。
  if (!baseline) return true
  return isStreamBlind(stream)
}

/**
 * 這一次取樣的數字是不是**解析度受限**——命中的就是 hover 之後的第一張幀,
 * 而那張幀本身就晚於上限。
 *
 * 那代表變色在第一張幀**之前**就完成了,量到的其實是**截圖串流的送幀間隔**,
 * 真值只知道「≤ 這個數字」。拿它去指控列變慢 = 拿儀器的空窗當產品的反應時間
 *(2026-09-20 main 誤紅那次,送幀間隔最大 1461ms)。
 * 既有的 `firstGap` / `resolutionBound` 早就算出來了,但**只拿去印**,沒有參與判定。
 */
export function isResolutionBound({ hit, firstFrameIsHit, firstGap, assertMax }) {
  return Boolean(hit) && Boolean(firstFrameIsHit) && Number.isFinite(firstGap) && firstGap > assertMax
}

/**
 * 把逐次樣本分成三類。**判定與印出都必須用這一支** —— 各自數一遍就是兩份實作,必然漂移(M17)。
 * @returns {{ok:number[], lost:number, blind:number}}
 */
export function classifySamples({ samples = [], blindness = [], unresolved = [] } = {}) {
  // 解析度受限的樣本有數字,但那個數字是串流空窗不是列的反應時間 —— 不能拿去判產品快慢。
  const ok = samples.filter((x, i) => Number.isFinite(x) && unresolved[i] !== true)
  const bounded = samples.filter((x, i) => Number.isFinite(x) && unresolved[i] === true).length
  const blind = samples.filter((x, i) => !Number.isFinite(x) && blindness[i] === true).length
  return { ok, blind, bounded, lost: samples.length - ok.length - bounded - blind }
}

/**
 * @param {object} input
 * @param {number[]} input.samples    每次取樣量到的毫秒數;沒量到 = NaN
 * @param {boolean[]} input.blindness 與 samples 同序:該次 hover 之後串流是否「一張幀都沒到」
 * @param {number} input.assertMedian 中位數上限
 * @param {number} input.assertMax    單次上限
 * @param {boolean[]} input.unresolved 與 samples 同序:該次量到的數字是否只是串流空窗的上界
 * @returns {{verdict:'pass'|'lost'|'median'|'max'|'starved', usable:number, lost:number, blind:number, bounded:number, median:number, max:number}}
 */
export function hoverVerdict({ samples = [], blindness = [], unresolved = [], assertMedian, assertMax } = {}) {
  const { ok, blind, bounded, lost } = classifySamples({ samples, blindness, unresolved })
  const sorted = ok.slice().sort((a, b) => a - b)
  const median = sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.5))] : NaN
  const max = sorted.length ? sorted[sorted.length - 1] : NaN
  const base = { usable: ok.length, lost, blind, bounded, median, max }

  // 真訊號優先:有幀可看卻沒變色,比任何毫秒數都嚴重。
  if (lost > 0) return { verdict: 'lost', ...base }
  // 其次才是「這一輪到底量到東西沒有」。
  if (ok.length < MIN_USABLE_SAMPLES) return { verdict: 'starved', ...base }
  if (median > assertMedian) return { verdict: 'median', ...base }
  if (max > assertMax) return { verdict: 'max', ...base }
  return { verdict: 'pass', ...base }
}

// 「指標底下那一列」閘(data-table-row-under-pointer-invariant.mjs)一趟取樣最少要幾幀
// @value-source: packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md 「一趟至少取到 20 幀,而且指標底下至少換過 3 個不同的列(或出現過殼列),才拿來下判定。」
export const MIN_ROW_UNDER_POINTER_FRAMES = 20
// 同一趟裡,指標底下至少要換過幾個不同的列(證明畫面真的在捲)
// @value-source: packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md 「一趟至少取到 20 幀,而且指標底下至少換過 3 個不同的列(或出現過殼列),才拿來下判定。」
export const MIN_ROWS_PASSED = 3
// 取樣不夠時最多量幾趟(每趟全新瀏覽器與頁面)
// @value-source: packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md 「不夠的那一趟作廢、換全新頁面重跑,最多 3 趟;每一趟都不夠 = 儀器失效,照樣紅,但不算列沒有反應。」
export const MAX_ROW_UNDER_POINTER_ATTEMPTS = 3

/**
 * 「指標底下那一列永遠有 hover 反應」一趟取樣的判定(2026-12-22)。
 * 錨:run 51036597044 job 157575569231 —— 那台機器在同一段時間只取到 17 幀(同一趟的對照組 25 幀),17 幀每一幀都有反應,
 * 卻以「前提不成立」判紅,指控一個沒被量到的東西。幀數少是機器慢,不是列沒反應。
 *   · 看得到卻沒反應(dead > 0)→ 'dead':真訊號,不管取到幾幀都紅,不重跑。
 *   · 幀數不夠、或指標底下沒換過列也沒出現過殼 → 'starved':這一趟證明不了整段手勢,作廢重跑;每一趟都這樣 = 儀器失效(照樣紅)。
 *   · 其餘 → 'pass'。門檻一格不動。
 */
export function rowUnderPointerVerdict({ frames, shellFrames, rowsPassed, dead }) {
  if (![frames, shellFrames, rowsPassed, dead].every((n) => Number.isInteger(n) && n >= 0)) throw new TypeError(`rowUnderPointerVerdict:四個輸入都必須是非負整數,實得 ${JSON.stringify({ frames, shellFrames, rowsPassed, dead })}`)
  if (dead > 0) return 'dead'
  if (frames < MIN_ROW_UNDER_POINTER_FRAMES || !(shellFrames > 0 || rowsPassed >= MIN_ROWS_PASSED)) return 'starved'
  return 'pass'
}
