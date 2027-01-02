/**
 * @internal — 元素被別的內容推動(上方多了一行、旁邊的面板打開)時叫一次 `onShift`(BL-1309、BL-1310 各寫一支,BL-1334 併成這一支);元素自己沒捲動、沒改寬高,瀏覽器不發任何事件,只能看它還在不在原地。
 * 看的是「露出來的那一塊」有沒有變(被捲動區、畫面邊裁掉的不算),一個變化一定落在這兩種之一,各掛一個觀察:
 * - 原本露出來的地方少了一角(移走、被裁掉更多)→ 把觀察範圍縮成那一塊,露出的比例一掉就通知(同 Floating UI `autoUpdate` 的 `layoutShift`)。
 * - 只有變多(外框長高、從邊上捲進來)→ 上面那一個看不出來,另外用整個畫面看露出的比例有沒有變大;整個都露出來時不用掛。
 * 停著不動時不花時間。變了就重新看;位置也變了才叫 `onShift`。邊界取整數 px,不到 1px 的推動可能不通知。
 * 觀察範圍的右、下邊是從視窗邊往內量的,視窗拉大它就跟著變大 → 視窗改大小時一律重新看。
 * 只看被推動:自己變寬變窄由呼叫端用 ResizeObserver 看。在裁切框裡捲動、露出來的那一塊剛好沒變時這裡收不到,呼叫端聽 `scroll`。
 */
export function watchShift(el: Element, onShift: () => void): () => void {
  if (typeof IntersectionObserver === 'undefined') return () => {}
  let observers: IntersectionObserver[] = []
  let at = el.getBoundingClientRect()
  /** 正在看的比例;null = 還不知道露出多少(剛開始、剛動過) */
  let seen: number | null = null
  const observe = (threshold: number[], rootMargin = '0px') => {
    const io = new IntersectionObserver(([entry]) => check(entry), { root: document, rootMargin, threshold })
    observers.push(io)
    io.observe(el)
  }
  const reset = () => { for (const io of observers) io.disconnect(); observers = [] }
  const check = (entry?: IntersectionObserverEntry) => {
    const now = el.getBoundingClientRect()
    const shifted = now.top !== at.top || now.left !== at.left || now.height !== at.height
    if (!shifted && entry && entry.intersectionRatio === seen) return
    reset()
    at = now
    if (entry && !shifted && seen === null) {
      const ratio = seen = entry.intersectionRatio
      const { top, left, right, bottom } = entry.intersectionRect
      const root = document.documentElement
      if (ratio > 0) observe([ratio], [top, root.clientWidth - right, root.clientHeight - bottom, left].map((px) => `${-Math.floor(px)}px`).join(' '))
      // 比例變大要跨過門檻才通知:門檻放在現在的比例再多一點點
      if (ratio < 1) observe([ratio, Math.min(1, ratio + 1e-4)])
    } else {
      seen = null
      observe([0])
    }
    if (shifted) onShift()
  }
  const onResize = () => check()
  observe([0])
  window.addEventListener('resize', onResize)
  return () => { reset(); window.removeEventListener('resize', onResize) }
}

/** @internal — 連續幾個影格沒動算停下(60Hz 約 0.2 秒):過場收尾每格移不到 0.1px,早一格停會差那一點 */
export const STILL_FRAMES = 12

/** @internal — 元素被推走時醒來,每個影格叫一次 `onFrame`,連續 `STILL_FRAMES` 格沒動就睡(`watchShift` 收不到收尾那不到 1px)。停著不動時不讀位置。 */
export function followShift(el: Element, onFrame: () => void): () => void {
  let at = el.getBoundingClientRect(), still = 0, frame = 0, done = false
  const follow = () => {
    const now = el.getBoundingClientRect()
    still = now.top === at.top && now.left === at.left ? still + 1 : 0
    at = now
    onFrame()
    if (done) return // `onFrame` 裡可能就收掉了:再排下一格就沒有人收
    frame = still < STILL_FRAMES ? requestAnimationFrame(follow) : 0
    if (!frame) { stop(); stop = watchShift(el, wake) }
  }
  const wake = () => { still = 0; if (!frame) follow() }
  let stop = watchShift(el, wake)
  return () => { done = true; cancelAnimationFrame(frame); stop() }
}
