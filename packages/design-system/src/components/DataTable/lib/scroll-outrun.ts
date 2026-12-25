/**
 * 「捲得比重畫快」的判定(2026-12-17,BL-011;data-table-scroll-performance.spec.md「捲得比重畫快時不多掛」)。
 *
 * 捲動方向那一側多掛的列(SCROLL_LEAD_ROW_BUFFER)只有在「落地時還在畫面上」才有用。
 * 上一次重畫到這一次重畫之間,視窗移動的距離 ≥ 可視高度 + 那一側多掛的高度時,上一次掛出去的列落地時已經整批被捲過去:
 * 多掛的列一列也沒被看到,卻讓每一次重畫更長(更長 → 視窗移得更遠 → 更跟不上)。
 * 這時改成只掛可視範圍加捲動方向那一側的 2 列(呼叫端 SCROLL_OUTRUN_ROW_BUFFER),等視窗慢下來再恢復。
 *
 * 進入與退出用不同門檻(進入 = 可視 + 多掛;退出 = 不到一個可視高度):同一個門檻會在門檻附近來回切,每切一次列範圍就整個重算一次。
 * 位置沒變的重畫(圖片載入、別的狀態變動引起的)不是樣本,不進入也不退出。
 * 一次大位移(跳轉、End、點捲軸軌道)也算:那一次本來就整窗換新,少掛的列等停下來(或慢下來)那一次重畫補回,畫面上的列先到。
 *
 * 純函式:沒有時鐘、沒有 DOM;判定表 scripts/tests/test-data-table-scroll-outrun.mjs。
 */
export interface ScrollOutrunSample {
  /** 這一次重畫時表格是不是在捲動中(停捲、拖曳列、沒開虛擬捲動都算 false) */
  scrolling: boolean
  /** 上一次**已提交**的重畫到這一次重畫,捲動位置移動的距離(px,取絕對值);沒有上一次時給 0 */
  movedPx: number
  /** 捲動盒可視高度(px) */
  viewportPx: number
  /** 捲動方向那一側多掛的高度(px)= 列數 × 列高估計 */
  leadPx: number
}

/** `prev` = 上一次已提交的重畫是不是「捲得比重畫快」;回這一次的答案 */
export function nextScrollOutrun(prev: boolean, sample: ScrollOutrunSample): boolean {
  if (!sample.scrolling) return false
  if (!(sample.movedPx > 0)) return prev
  return prev ? sample.movedPx >= sample.viewportPx : sample.movedPx >= sample.viewportPx + sample.leadPx
}

/**
 * 捲動中,反向那一側(使用者正在離開的方向)掛幾列(2026-12-22)= 緊鄰可視範圍、**已經掛著**的那幾列,最多 `maxRows`;不新掛。
 *
 * 新掛的反向列使用者看不到,卻讓快捲的每一次重畫多畫一整側緩衝(同機快捲:一次 38 列對 28 列)。已經掛著的留著不花成本,
 * 慢慢捲時就一路留到滿,和「反向固定掛滿」的結果相同;停下來由呼叫端照常掛滿。
 *
 * `belowFold` = 下方那一側被黏頂表頭頂到可視窗外的列數:它們算在 `maxRows` 裡、但在可視範圍之內,呼叫端組範圍時會扣掉,所以這裡加回去。
 */
export function trailingRowsToKeep({ edgeIndex, step, maxRows, belowFold = 0, isMounted }: {
  /** 可視範圍在反向那一側的最後一列 */
  edgeIndex: number
  /** 往反向走一列:往下捲 -1、往上捲 +1 */
  step: 1 | -1
  maxRows: number
  belowFold?: number
  isMounted: (index: number) => boolean
}): number {
  const most = Math.max(0, maxRows - belowFold)
  let kept = 0
  while (kept < most && isMounted(edgeIndex + step * (kept + 1))) kept += 1
  return Math.min(maxRows, kept + belowFold)
}

export interface ScrollBatchSample {
  /** 這一次重畫時是不是還在捲(停捲、拖曳列、沒開虛擬捲動都算 false) */
  scrolling: boolean
  /** 上一次**已提交**的重畫到這一次,捲動位置移動的距離(px,取絕對值) */
  movedPx: number
  /** 上一次重畫到這一次的捲動速度(px / ms) */
  speed: number
  /** 新畫一列大約要多久(ms;含排版與繪製) */
  rowMs: number
  /** 可視範圍有幾列 */
  visibleRows: number
  viewportPx: number
}

/**
 * 快滾時要不要分批補列(BL-905)。
 *
 * 進入:一次重畫的時間裡,視窗真的移動了一整個視窗高以上 = 上一次畫的整批已經在視窗外,這一次又得整窗換新,再畫一樣追不上。
 * 不到一個視窗高 = 還有列留在畫面上、要補的比整窗少,追得上,不進入。(不能拿「每列成本 × 列數」預測:追得上的時候兩次重畫之間多半是閒著,
 * 算出來的每列成本剛好等於捲動速度,任何速度都像在門檻上。)
 * 退出:分批中每次畫的列數固定,量到的每列成本才可信 —— 照它算,整窗重畫的時間裡移動不到 0.7 個視窗高就退出。
 */
export function nextScrollBatch(prev: boolean, sample: ScrollBatchSample): boolean {
  if (!sample.scrolling) return false
  if (!prev) return sample.movedPx >= sample.viewportPx
  return sample.speed * sample.rowMs * sample.visibleRows >= sample.viewportPx * 0.7
}

/** 每列成本的平滑估計:上一次重畫**真的在忙**的時間 ÷ 那一次新畫的列數。沒量到(0)、或只畫 0–1 列的那幾次不當樣本。 */
export function nextRowCostMs(prev: number, busyMs: number, paintedRows: number): number {
  if (paintedRows < 2 || !(busyMs > 0)) return prev
  return Math.min(40, Math.max(1, 0.5 * prev + 0.5 * (busyMs / paintedRows)))
}

/**
 * 分批時這一次要掛的列(遞增)= 還看得到或在前方、已經掛著的列 + 新的 `batchRows` 列。
 * 新的那幾列從「畫完時的可視範圍中間」往捲動方向排:落點猜得不準時,前後都還有半個視窗的餘裕。
 * **但不超出此刻的可視範圍**:捲動若是程式帶著走的(每個畫面更新跳一大段),畫的時候位置不會再往前,推太遠就整批掛在看不到的地方。
 */
export function batchRowIndexes({ startIndex, endIndex, count, down, aheadRows, batchRows, mounted, always }: {
  startIndex: number
  endIndex: number
  count: number
  down: boolean
  /** 畫完這一批時,視窗大約又往前移動幾列 */
  aheadRows: number
  batchRows: number
  mounted: Iterable<number>
  /** 不管在哪都要掛著的列(編輯中) */
  always: readonly number[]
}): number[] {
  const rows = new Set<number>()
  for (const i of always) if (i >= 0 && i < count) rows.add(i)
  for (const i of mounted) if (i < count && (down ? i >= startIndex : i <= endIndex)) rows.add(i)
  const step = down ? 1 : -1
  const half = Math.floor((endIndex - startIndex + 1) / 2)
  const guess = (down ? startIndex : endIndex) + step * (aheadRows + half)
  const from = down ? Math.min(guess, Math.max(startIndex, endIndex - batchRows + 1)) : Math.max(guess, Math.min(endIndex, startIndex + batchRows - 1))
  let i = Math.min(count - 1, Math.max(0, from))
  for (let added = 0; added < batchRows && i >= 0 && i < count; i += step) {
    if (rows.has(i)) continue
    rows.add(i)
    added += 1
  }
  return [...rows].sort((a, b) => a - b)
}
