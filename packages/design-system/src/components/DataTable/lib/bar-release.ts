/**
 * 放開直捲軸的那一刻,滑鼠已經超過捲軸的一端 → 停在那一端;其他情況一個字都不動。
 * 見 data-table.spec.md「捲軸」表「拖直捲軸」列。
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
export function snapBarEnd(bar: HTMLElement, from: number, down: { clientX: number; clientY: number }, up: { clientX: number; clientY: number }) {
  const r = bar.getBoundingClientRect(), h = bar.clientHeight, all = bar.scrollHeight
  const unit = (bar.offsetWidth - bar.clientWidth) / 15 || 1, arrow = /Mac|CrOS|px/.test(navigator.userAgent + getComputedStyle(bar, '::-webkit-scrollbar').width) ? 0 : 18 * unit
  const track = h - 2 * arrow, thumb = Math.max(17 * unit, track * h / all)
  /** 按下的點離把手上緣多遠 */
  const grab = (down.clientY - r.top) / r.height * h - arrow - from / (all - h) * (track - thumb)
  if (grab < 1 || grab > thumb - 1 || Math.abs(up.clientX - down.clientX) > 63) return
  if (up.clientY > r.bottom) bar.scrollTop = all
  if (up.clientY < r.top) bar.scrollTop = 0
}
