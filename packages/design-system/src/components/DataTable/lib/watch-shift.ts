/**
 * 元素被別的內容推動(上方多了一行、旁邊的面板打開)時叫一次 `onShift`;元素自己沒捲動、沒改寬高,瀏覽器不發任何事件,只能看它還在不在原地。
 * 做法同 Floating UI `autoUpdate` 的 `layoutShift`:把觀察範圍縮成元素此刻看得到的那一塊,一離開原地、露出的比例就變,瀏覽器在同一次重畫裡通知。
 * 停著不動時不花時間;動了或露出的比例變了就照新的位置重新看。邊界取整數 px,不到 1px 的推動可能不通知。
 * `within` = 元素超出它的部分不算(橫向捲動的表格裡,列比表格寬)。
 */
export function watchShift(el: HTMLElement, within: HTMLElement, onShift: () => void): () => void {
  if (typeof IntersectionObserver === 'undefined') return () => {}
  let io: IntersectionObserver
  const watch = (seen: number) => {
    const at = el.getBoundingClientRect(), box = within.getBoundingClientRect(), root = document.documentElement
    // 一點都沒露出來:縮在原地就看不到它在別處露出來,改看整個畫面
    const inset = seen === 0 ? [0] : [Math.max(at.top, box.top), root.clientWidth - Math.min(at.right, box.right), root.clientHeight - Math.min(at.bottom, box.bottom), Math.max(at.left, box.left)]
    io = new IntersectionObserver(([entry]) => {
      const now = el.getBoundingClientRect()
      const shifted = now.top !== at.top || now.left !== at.left || now.height !== at.height
      if (!shifted && entry.intersectionRatio === seen) return
      io.disconnect()
      watch(entry.intersectionRatio)
      if (shifted) onShift()
    }, { root: document, rootMargin: inset.map((px) => `${-Math.floor(px)}px`).join(' '), threshold: seen })
    io.observe(el)
  }
  watch(1)
  return () => io.disconnect()
}
