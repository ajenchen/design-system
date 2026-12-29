// visual-audit 的結束碼政策(2026-09-23 從 visual-audit.mjs 抽出,配判定表 scripts/tests/test-visual-baseline-review.mjs)。
//
// 一般模式:五個計數任一 > 0 就紅(2026-07-14 dim-66 fail-closed:render / diff error 進 gate;a11y 是 advisory)。
// --update-baseline 模式:pixel diff 是對「正要被取代的 baseline」算的 —— 換了渲染器、或內容真的改了,破預算是
// **必然**而不是訊號;contrast / geometry 是內容稽核,週跑(enforce 模式)本來就會再量一次。重拍唯一不能吞的是
// render error(story 404 / Storybook error display):壞掉的畫面不能被寫成 baseline。run #293(2026-09-23)就是
// 舊版把「對 7/28 baseline 破預算」也算失敗,參考 commit 的重拍寫完 baseline 卻 exit 1。
/**
 * 像素比對預算:與 baseline 不同的像素超過這個百分比,這個 scenario 算「破預算」(上面 diffBudgetBreached 的計數)。
 * 只住這裡:visual-audit.mjs 與 visual-baseline-diff-report.mjs(審核包 visual-baseline-review-package.mjs 經它)都 import 這一份
 * (0.1.0-beta.161 trig2c,BL-279:原本兩份同值同義)。
 */
// @value-source: governance/memory/feedback_ai_ground_truth_unreliable_mechanical_primary.md 「像素 ≤ 0.5%」
export const PIXEL_DIFF_PCT_BUDGET = 0.5

/**
 * 最大一塊相連的差異超過幾個像素,一樣算破預算。百分比是跟整張圖比:一個小元件整個換掉也佔不到 0.5%(16px 圖示換一個 ≈ 0.01%),只看百分比就放過。
 * 16 = 實測的空隙:165 張基準圖用同一版瀏覽器與字型重拍兩次,兩次逐點相同(雜訊是 0);真的改到的最小一塊是 47 個。
 */
// @value-source: governance/planning/2026-12-07-threshold-source-measurements.md 「超過 16 個點就紅(位置是 AI 推導)」
export const PIXEL_DIFF_BLOCK_BUDGET = 16
/**
 * 找最大一塊時的顏色門檻(pixelmatch)。比百分比那條的 0.1 細:0.1 在白底上要差 27 階(#e4e4e4)才看得到,骨架(#f5f5f5)、整列的滑過底色(#fafafa)整塊不見也算沒差。
 * 0.015 = 白底上差 4 階就看得到(#fafafa 差 5 階;0.03 要 8 階)。
 */
// @value-source: governance/planning/2026-12-07-threshold-source-measurements.md 「要看得到它,取 0.015」
const BLOCK_COLOR_THRESHOLD = 0.015
/** 相距幾 px 以內算同一塊(格子邊長):一行字的筆畫彼此不相連,逐點連會碎成一堆小塊 */
// @value-source: governance/planning/2026-12-07-threshold-source-measurements.md 「把畫面切成邊長 8px 的格子,相鄰格子裡的差異算同一塊(值是 AI 推導)」
const BLOCK_CELL_PX = 8

/**
 * 兩張同尺寸的 PNG 最大一塊相連的差異有幾個像素。`pixelmatch` 由呼叫端給(這支也被沒裝套件的 job 讀);它畫的差異圖:差異 = 純紅、沒變的是灰。
 * `includeAA`:反鋸齒的點也算差異。不算的話,圓弧細線的圖示(放大鏡、重新整理的箭頭)大半被當成反鋸齒,整顆不見只剩 13–16 點,不紅。
 * `data` 給了就畫進去(要存成差異圖的呼叫端用:很淡的那一塊也看得到)。
 */
export function largestDiffBlock(before, after, pixelmatch, data = new Uint8Array(before.width * before.height * 4)) {
  const { width, height } = before
  pixelmatch(before.data, after.data, data, width, height, { threshold: BLOCK_COLOR_THRESHOLD, includeAA: true })
  const cols = Math.ceil(width / BLOCK_CELL_PX), cells = new Map()
  for (let i = 0, n = width * height; i < n; i++) {
    if (data[i * 4] !== 255 || data[i * 4 + 1] !== 0 || data[i * 4 + 2] !== 0) continue
    const key = Math.floor(Math.floor(i / width) / BLOCK_CELL_PX) * cols + Math.floor((i % width) / BLOCK_CELL_PX)
    cells.set(key, (cells.get(key) ?? 0) + 1)
  }
  let largest = 0
  for (const start of cells.keys()) {
    let sum = 0
    const queue = [start]
    while (queue.length) {
      const cell = queue.pop()
      if (!cells.has(cell)) continue
      sum += cells.get(cell)
      cells.delete(cell)
      const x = cell % cols
      for (const dy of [-cols, 0, cols]) for (const dx of [-1, 0, 1]) if (x + dx >= 0 && x + dx < cols) queue.push(cell + dy + dx)
    }
    largest = Math.max(largest, sum)
  }
  return largest
}

/** 破預算 = 佔整張超過百分比,或最大一塊超過像素數。visual-audit.mjs、歸因報告(visual-baseline-diff-report.mjs)與發版前審核頁(user-review-page.mjs)同一個判法 */
export const pixelDiffExceedsBudget = ({ pct, largestBlock }, pctBudget = PIXEL_DIFF_PCT_BUDGET) => pct > pctBudget || largestBlock > PIXEL_DIFF_BLOCK_BUDGET

/**
 * 一般模式的五個計數分成兩個判定(BL-308,M37):儀器穩不穩(同一批圖重拍一次有沒有變、拍不拍得成)與畫面內容對不對(幾何 / 對比)。
 * 重拍 job 分兩步各判一半:內容紅不代表儀器不穩,審核包照樣產出;內容那一步排在審核包之後,照樣讓 job 紅。
 * 'all' = 兩半一起(週跑與本機預設)。兩半合起來剛好是五個計數、不重疊(判定表在 test-visual-baseline-review.mjs)。
 */
export const VISUAL_AUDIT_JUDGEMENTS = Object.freeze({
  all: Object.freeze(['contrastViolations', 'geometryViolations', 'diffBudgetBreached', 'renderErrors', 'diffErrors']),
  stability: Object.freeze(['diffBudgetBreached', 'renderErrors', 'diffErrors']),
  content: Object.freeze(['contrastViolations', 'geometryViolations']),
})

export function visualAuditExitCode({
  updateBaseline = false,
  judge = 'all',
  contrastViolations = 0,
  geometryViolations = 0,
  diffBudgetBreached = 0,
  renderErrors = 0,
  diffErrors = 0,
} = {}) {
  const counts = { contrastViolations, geometryViolations, diffBudgetBreached, renderErrors, diffErrors }
  if (!Object.hasOwn(VISUAL_AUDIT_JUDGEMENTS, judge)) throw new Error(`visual-audit exit policy:judge must be one of ${Object.keys(VISUAL_AUDIT_JUDGEMENTS).join(' / ')},got ${String(judge)}`)
  for (const [name, value] of Object.entries(counts)) {
    if (!Number.isInteger(value) || value < 0) throw new Error(`visual-audit exit policy:${name} must be a non-negative integer,got ${String(value)}`)
  }
  if (updateBaseline === true) return renderErrors > 0 ? 1 : 0
  return VISUAL_AUDIT_JUDGEMENTS[judge].some((name) => counts[name] > 0) ? 1 : 0
}

/**
 * 0 個 scenario 符合 scope 時,這一趟算不算通過(2026-09-25,待辦總帳 C5;M37「沒觀察到 ≠ 沒發生」)。
 * 原本一律印「跳過(exit 0)」—— `--scope=all` 在斷言檔壞掉 / 讀成空時,整支視覺稽核一張圖都沒截就綠了。
 * 只有 `--scope=changed` 可以合法地是 0(這次沒有動到有視覺 scenario 的元件);其餘都是儀器失效:
 *   all → 斷言檔沒有任何 scenario;component:X → X 打錯或沒有 scenario;未知 scope 會退回 all,同理;--urls 給了就不會是 0。
 * @param {{ scope?: string, urls?: string }} input
 * @returns {{ exitCode: 0 | 1, reason: string }}
 */
export function emptyScopeVerdict({ scope = 'changed', urls = '' } = {}) {
  if (urls) return { exitCode: 1, reason: `--urls 給了卻沒有任何 scenario(${urls})—— 解析壞了,這一趟什麼都沒截` }
  if (scope === 'changed') return { exitCode: 0, reason: 'scope=changed:這次沒有動到有視覺 scenario 的元件,不適用(exit 0)' }
  if (typeof scope === 'string' && scope.startsWith('component:')) {
    return { exitCode: 1, reason: `scope=${scope} 對不到任何 scenario —— 元件名打錯或該元件沒有視覺 scenario,這一趟什麼都沒截,不算通過` }
  }
  return { exitCode: 1, reason: `scope=${scope} 卻沒有任何 scenario —— 斷言檔是空的或讀錯了,這一趟什麼都沒截,不算通過` }
}
