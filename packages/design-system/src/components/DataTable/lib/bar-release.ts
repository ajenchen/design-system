/**
 * 放開捲軸(直的、橫的)的那一刻,滑鼠已經超過捲軸的一端 → 停在那一端;其他情況一個字都不動。
 * 見 data-table.spec.md「捲軸」表「拖直捲軸、橫捲軸」列。
 *
 * 為什麼要自己補:Chromium 拖把手時一張畫面只處理一次滑鼠移動,同一張畫面裡後面的丟掉;放開時收了位置也不用
 * (cc/input/scrollbar_controller.cc `drag_processed_for_current_frame_`、`HandlePointerUp`)。頁面一忙,最後幾步被丟掉,把手就停在半路。
 *
 * 為什麼這樣判就夠:抓的點在把手上,把手到底時它的邊貼著軌道的邊,所以滑鼠超過整條捲軸的邊 = 把手一定到底了。
 * 拿不準的都照瀏覽器的,不補:
 * - 按下時不在把手上:按箭頭是捲一點、按軌道是翻頁,都不是拖。把手在哪照瀏覽器自己的算法算(blink scrollbar_theme.cc `ThumbLength` / `ThumbPosition`):
 *   捲軸寬 15、一端的箭頭 18、把手最短 17(ui/native_theme/native_theme_fluent.h),縮放時一起變;Mac、ChromeOS 與產品用 `::-webkit-scrollbar`
 *   自訂寬度的捲軸沒有箭頭(沒自訂時這裡讀到 `auto`,自訂了是 px)。捲軸浮在上面時量不到寬,當 15。
 *   位置與長度各取到整數,所以把手兩頭各讓 1px。
 * - 往旁邊拉遠:Windows 超過 8 倍捲軸寬會把把手送回原處(同檔 `SnapToDragOrigin`;往上下拉多遠都不會)。64 = 最窄的捲軸 8 × 8。
 */
export function snapBarEnd(bar: HTMLElement, from: number, down: { clientX: number; clientY: number }, up: { clientX: number; clientY: number }, x?: boolean) {
  // 直橫同一套算法,只換量哪一邊(橫的:BL-1598)
  const [Size, Cross, start, end, at, main, side] = x ? (['Width', 'Height', 'left', 'right', 'scrollLeft', 'clientX', 'clientY'] as const) : (['Height', 'Width', 'top', 'bottom', 'scrollTop', 'clientY', 'clientX'] as const)
  const r = bar.getBoundingClientRect(), h = bar[`client${Size}`], all = bar[`scroll${Size}`]
  const unit = (bar[`offset${Cross}`] - bar[`client${Cross}`]) / 15 || 1, arrow = /Mac|CrOS|px/.test(navigator.userAgent + getComputedStyle(bar, '::-webkit-scrollbar').width) ? 0 : 18 * unit
  const track = h - 2 * arrow, thumb = Math.max(17 * unit, track * h / all)
  /** 按下的點離把手起端多遠 */
  const grab = (down[main] - r[start]) / (r[end] - r[start]) * h - arrow - from / (all - h) * (track - thumb)
  if (grab < 1 || grab > thumb - 1 || Math.abs(up[side] - down[side]) > 63) return
  if (up[main] > r[end]) bar[at] = all
  if (up[main] < r[start]) bar[at] = 0
}
