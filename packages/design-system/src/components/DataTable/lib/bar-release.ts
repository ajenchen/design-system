/**
 * 放開直捲軸的那一刻,滑鼠已經超過捲軸的一端 → 停在那一端;其他情況一個字都不動。
 * 見 data-table.spec.md「捲軸」表「拖直捲軸」列。
 *
 * 為什麼要自己補:Chromium 拖把手時一張畫面只處理一次滑鼠移動,同一張畫面裡後面的丟掉;放開時收了位置也不用
 * (cc/input/scrollbar_controller.cc `drag_processed_for_current_frame_`、`HandlePointerUp`)。頁面一忙,最後幾步被丟掉,把手就停在半路。
 *
 * 為什麼這樣判就夠:抓的點在把手上,把手到底時它的邊貼著軌道的邊,所以滑鼠超過整條捲軸的邊 = 把手一定到底了,不必估把手多長。
 * 拿不準的都照瀏覽器的,不補:
 * - 按下時不在把手上(按在軌道上是翻頁,不是拖)。36 = 一端的箭頭 17 + 把手最短 17,多留 2:內容很長時把手的位置最多差這麼多。
 * - 往旁邊拉遠:Windows 超過 8 倍捲軸寬會把把手送回原處(同檔 `SnapToDragOrigin`;往上下拉多遠都不會)。64 = 最窄的捲軸 8 × 8。
 */
export function snapBarEnd(bar: HTMLElement, from: number, down: { clientX: number; clientY: number }, up: { clientX: number; clientY: number }) {
  const r = bar.getBoundingClientRect(), h = bar.clientHeight, all = bar.scrollHeight
  const end = up.clientY > r.bottom ? all : up.clientY < r.top ? 0 : null
  if (end != null && Math.abs(up.clientX - down.clientX) < 64 && Math.abs((down.clientY - r.top) / r.height * all - from - h / 2) < h / 2 + 36 * all / h) bar.scrollTop = end
}
