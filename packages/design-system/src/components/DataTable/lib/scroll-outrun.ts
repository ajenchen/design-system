/**
 * 「捲得比重畫快」的判定(2026-12-17,BL-011;data-table-scroll-performance.spec.md「捲得比重畫快時不多掛」)。
 *
 * 捲動方向那一側多掛的列(SCROLL_LEAD_ROW_BUFFER)只有在「落地時還在畫面上」才有用。
 * 上一次重畫到這一次重畫之間,視窗移動的距離 ≥ 可視高度 + 那一側多掛的高度時,上一次掛出去的列落地時已經整批被捲過去:
 * 多掛的列一列也沒被看到,卻讓每一次重畫更長(更長 → 視窗移得更遠 → 更跟不上)。
 * 這時改成只掛可視範圍加捲動方向那一側的基本緩衝,等視窗慢下來再恢復。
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
