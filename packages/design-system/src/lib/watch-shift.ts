/**
 * @internal — 元素被別的內容推動(上方多了一行、旁邊的面板打開)時叫一次 `onShift`(BL-1309、BL-1310 各寫一支,BL-1334 併成這一支);元素自己沒捲動、沒改寬高,瀏覽器不發任何事件,只能看它還在不在原地。
 * 做法同 Floating UI `autoUpdate` 的 `layoutShift`:把觀察範圍縮成元素此刻看得到的那一塊,一離開原地、露出的比例就變,瀏覽器在同一次重畫裡通知。
 * 停著不動時不花時間;動了或露出的比例變了就照新的位置重新看。邊界取整數 px,不到 1px 的推動可能不通知。
 * 圈的右邊與下邊是從視窗邊往內量的,視窗拉大它就跟著變大、元素動了還在圈裡 → 視窗改大小時一律重圈(BL-1334)。
 * `within` = 元素超出它的部分不算(橫向捲動的表格裡,列比表格寬);`null` = 只看畫面。
 * 只看被推動:自己變寬變窄由呼叫端用 ResizeObserver 看。
 */
export function watchShift(el: Element, within: HTMLElement | null, onShift: () => void): () => void {
  if (typeof IntersectionObserver === 'undefined') return () => {}
  let io: IntersectionObserver
  let at: DOMRect
  let seen: number
  // `shown` = 上一次通知時露出來的那一塊。被捲動區裁掉的部分不圈進來:圈進來的話,整塊一起被推時露出的比例不變、收不到
  const watch = (ratio: number, shown?: DOMRectReadOnly) => {
    const root = document.documentElement
    at = el.getBoundingClientRect()
    seen = ratio
    const box = shown ?? within?.getBoundingClientRect() ?? { top: 0, left: 0, right: root.clientWidth, bottom: root.clientHeight }
    // 一點都沒露出來:縮在原地就看不到它在別處露出來,改看整個畫面
    const inset = ratio === 0 ? [0] : [Math.max(at.top, box.top), root.clientWidth - Math.min(at.right, box.right), root.clientHeight - Math.min(at.bottom, box.bottom), Math.max(at.left, box.left)]
    io = new IntersectionObserver(([entry]) => check(entry), { root: document, rootMargin: inset.map((px) => `${-Math.floor(px)}px`).join(' '), threshold: ratio })
    io.observe(el)
  }
  const check = (entry?: IntersectionObserverEntry) => {
    const now = el.getBoundingClientRect()
    const shifted = now.top !== at.top || now.left !== at.left || now.height !== at.height
    if (entry && !shifted && entry.intersectionRatio === seen) return
    io.disconnect()
    if (entry && !shifted) watch(entry.intersectionRatio, entry.intersectionRect)
    else watch(1)
    if (shifted) onShift()
  }
  const onResize = () => check()
  watch(1)
  window.addEventListener('resize', onResize)
  return () => { io.disconnect(); window.removeEventListener('resize', onResize) }
}
