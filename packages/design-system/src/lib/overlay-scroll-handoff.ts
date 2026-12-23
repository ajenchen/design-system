/**
 * @internal — 指標停在浮層上捲動、浮層自己沒東西可捲時,交給**錨點所在的捲動區**(規則住 `tokens/elevation/elevation.spec.md`「在浮層上捲動」)。
 *
 * ── 為什麼需要它 ──────────────────────────────────────────────────────
 * 錨定浮層 portal 到 `document.body`,瀏覽器的捲動只沿 DOM 祖先往外接 → 接不到錨點所在的捲動區。兩種結果都是「捲不動」:
 * - 錨點在 Dialog / Sheet 裡:浮層在捲動鎖外面,`react-remove-scroll` 把那一下擋掉;
 * - 錨點在頁面內部的捲動區:那一下接到文件,文件沒東西可捲。
 * 最容易遇到的是跟著選取文字走的小浮層:捲著捲著它移到指標底下,捲動就停住。
 *
 * ── 規則 ─────────────────────────────────────────────────────────────
 * 1. 指標到浮層根之間有捲得動的捲動區(那個方向的內容比框長)→ 不接手,到底也不外流(清單捲到底不帶著背景跑)。
 * 2. 沒有 → 從錨點往外找第一個「這個方向還捲得動」的捲動區捲它;錨點住在另一層浮層裡就接著從那一層的錨點往外找。
 *    找不到 → 不接手,照瀏覽器原本的走(接到文件)。
 * 3. **使用者把指標移到那個捲動區上也捲不了的,不替他捲**:`inert`、`pointer-events: none`(模態浮層的背景)。
 * 4. 同一次手勢捲到底不換到更外面的捲動區(同瀏覽器的捲動鎖定,scroll latching)。
 * 5. 內容根掛 `data-scroll-handoff="off"` → 不接手(右鍵選單:錨點是視窗上的一點,在外面捲動就收起)。
 * 6. 觸控落在自己管手勢的元件(`touch-action: none`,例:滑桿、拖曳把手)→ 不接手。
 */

/** 滾輪停多久算下一次手勢(毫秒):一次滑動的事件間隔在一兩個影格內,放開再滑一次遠大於它 */
const WHEEL_GESTURE_GAP_MS = 200
/** `deltaMode` = 行(Firefox 的滑鼠滾輪)時一行幾 px;Firefox 用捲動區的行高,這裡取內文一行 */
const WHEEL_LINE_PX = 20

type Axis = 'x' | 'y'

/** 浮層內容根 → 它的錨點(同一個節點重掛只換錨點,監聽只掛一次;節點卸載後 WeakMap 自動放掉) */
const anchors = new WeakMap<Element, () => Element | null>()

const isOff = (node: Element) => node.getAttribute('data-scroll-handoff') === 'off'

function overflows(el: Element, axis: Axis): boolean {
  const extent = axis === 'y' ? el.scrollHeight - el.clientHeight : el.scrollWidth - el.clientWidth
  if (extent <= 1) return false
  const style = getComputedStyle(el)
  return /auto|scroll/.test(axis === 'y' ? style.overflowY : style.overflowX)
}

function canScroll(el: Element, axis: Axis, delta: number): boolean {
  const position = axis === 'y' ? el.scrollTop : el.scrollLeft
  const extent = axis === 'y' ? el.scrollHeight - el.clientHeight : el.scrollWidth - el.clientWidth
  // 右到左排版的 scrollLeft 是 0 到負值:用離起點 / 終點的距離判
  if (axis === 'x' && getComputedStyle(el).direction === 'rtl') return delta < 0 ? position > 1 - extent : position < -1
  return delta < 0 ? position > 1 : position < extent - 1
}

/** 指標到浮層根(含)之間有沒有自己捲得動的捲動區 */
function scrollsItself(target: Element, root: Element, axis: Axis): boolean {
  for (let el: Element | null = target; el; el = el.parentElement) {
    if (overflows(el, axis)) return true
    if (el === root) return false
  }
  return false
}

/** 從錨點往外第一個這個方向還捲得動的捲動區 */
function anchorScroller(root: Element, axis: Axis, delta: number): Element | null {
  const seen = new Set<Element>([root])
  let el = anchors.get(root)?.() ?? null
  while (el && el !== el.ownerDocument.body && el !== el.ownerDocument.documentElement) {
    if (overflows(el, axis)) {
      if (el.closest('[inert]') || getComputedStyle(el).pointerEvents === 'none') return null
      if (canScroll(el, axis, delta)) return el
      const style = getComputedStyle(el)
      if ((axis === 'y' ? style.overscrollBehaviorY : style.overscrollBehaviorX) !== 'auto') return null
    }
    const outer = anchors.get(el)
    if (outer) {
      if (seen.has(el) || isOff(el)) return null
      seen.add(el)
      el = outer()
    } else el = el.parentElement
  }
  return null
}

const scrollAxis = (el: Element, axis: Axis, delta: number) =>
  el.scrollBy({ left: axis === 'x' ? delta : 0, top: axis === 'y' ? delta : 0, behavior: 'instant' })

/** 掛在浮層內容根上;同一個節點可以重複呼叫(只更新錨點)。 */
export function attachOverlayScrollHandoff(root: HTMLElement, anchor: () => Element | null): void {
  const known = anchors.has(root)
  anchors.set(root, anchor)
  if (known) return

  let wheel: { scroller: Element; axis: Axis; at: number } | null = null
  root.addEventListener('wheel', (event) => {
    // ctrlKey = 縮放(觸控板捏合也是它);defaultPrevented = 裡面的元件自己處理了
    if (event.defaultPrevented || event.ctrlKey || isOff(root) || !(event.target instanceof Element)) return
    const axis: Axis = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? 'x' : 'y'
    const raw = axis === 'x' ? event.deltaX : event.deltaY
    if (!raw || scrollsItself(event.target, root, axis)) return
    const latched = wheel && wheel.axis === axis && event.timeStamp - wheel.at < WHEEL_GESTURE_GAP_MS ? wheel.scroller : null
    const scroller = latched ?? anchorScroller(root, axis, raw)
    if (!scroller) return
    const page = axis === 'x' ? scroller.clientWidth : scroller.clientHeight
    const unit = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? WHEEL_LINE_PX : event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? page : 1
    wheel = { scroller, axis, at: event.timeStamp }
    event.preventDefault()
    scrollAxis(scroller, axis, raw * unit)
  }, { passive: false })

  let touch: { x: number; y: number; scroller?: Element; axis?: Axis } | null = null
  root.addEventListener('touchstart', (event) => {
    const point = event.touches.length === 1 ? event.touches[0] : null
    touch = point ? { x: point.clientX, y: point.clientY } : null
  }, { passive: true })
  root.addEventListener('touchmove', (event) => {
    const point = event.touches[0]
    if (!touch || !point || event.touches.length !== 1) return
    // 手指往上 = 內容往下捲
    const dx = touch.x - point.clientX
    const dy = touch.y - point.clientY
    if (!touch.scroller) {
      if (!dx && !dy) return
      const axis: Axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'
      const scroller = event.defaultPrevented || !event.cancelable || isOff(root) || !(event.target instanceof Element)
        || ownsTouch(event.target, root) || scrollsItself(event.target, root, axis)
        ? null : anchorScroller(root, axis, axis === 'x' ? dx : dy)
      // 第一下就決定這一次歸誰,整個手勢不換
      if (!scroller) { touch = null; return }
      touch.scroller = scroller
      touch.axis = axis
    }
    if (event.cancelable) event.preventDefault()
    scrollAxis(touch.scroller, touch.axis!, touch.axis === 'x' ? dx : dy)
    touch.x = point.clientX
    touch.y = point.clientY
  }, { passive: false })
  const endTouch = () => { touch = null }
  root.addEventListener('touchend', endTouch, { passive: true })
  root.addEventListener('touchcancel', endTouch, { passive: true })
}

/** 手指落在自己管手勢的元件上(touch-action 不繼承,瀏覽器沿祖先取交集 → 逐層看) */
function ownsTouch(target: Element, root: Element): boolean {
  for (let el: Element | null = target; el; el = el.parentElement) {
    if (getComputedStyle(el).touchAction === 'none' || el.matches('input[type="range"]')) return true
    if (el === root) return false
  }
  return false
}
