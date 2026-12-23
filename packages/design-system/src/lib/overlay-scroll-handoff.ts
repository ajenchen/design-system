/**
 * @internal — 指標停在浮層上捲動、浮層自己沒得捲(沒有東西可捲,或那個方向已經到底)時,交給**錨點所在的捲動區**(規則住 `tokens/elevation/elevation.spec.md`「在浮層上捲動」)。
 *
 * ── 為什麼需要它 ──────────────────────────────────────────────────────
 * 錨定浮層 portal 到 `document.body`,瀏覽器的捲動只沿 DOM 祖先往外接 → 接不到錨點所在的捲動區。兩種結果都是「捲不動」:
 * - 錨點在 Dialog / Sheet 裡:浮層在捲動鎖外面,`react-remove-scroll` 把那一下擋掉;
 * - 錨點在頁面內部的捲動區:那一下接到文件,文件沒東西可捲。
 * 最容易遇到的是跟著選取文字走的小浮層:捲著捲著它移到指標底下,捲動就停住。
 *
 * ── 規則 ─────────────────────────────────────────────────────────────
 * 1. 指標到浮層根之間有這個方向還捲得動的捲動區 → 先捲它;到底了就照第 2 條往外接,跟瀏覽器對巢狀捲動區的預設一樣
 *    (浮層被可用高壓矮時,它自己常常只剩一小截可捲;到底就停 = 使用者眼中整個畫面捲不動)。
 *    那個捲動區宣告了 `overscroll-behavior: contain / none` → 到底也不外流。
 *    指標不在那個捲動區上(停在浮層的標題列、底列、搜尋框)→ 不算,捲外面;停在它的捲軸上算停在它上面。
 *    例外:這次手勢是從錨點所在的捲動區開始的(浮層捲著捲著才移到指標底下)→ 繼續捲原本那個,浮層不中途搶走。
 * 2. 浮層自己沒得捲 → 從錨點往外找第一個「這個方向還捲得動」的捲動區捲它;錨點住在另一層浮層裡就接著從那一層的錨點往外找。
 *    找不到 → 不接手,照瀏覽器原本的走(接到文件)。
 * 3. **使用者把指標移到那個捲動區上也捲不了的,不替他捲**:`inert`、`pointer-events: none`(模態浮層的背景)。
 * 4. 指標在浮層上:同一次手勢捲到底不換到更外面的捲動區(同瀏覽器的捲動鎖定,scroll latching)。第 7 條那一圈沒有這個鎖定,到底就接著捲外面那個。
 * 5. 內容根掛 `data-scroll-handoff="off"` → 不接手(右鍵選單:錨點是視窗上的一點,在外面捲動就收起)。
 * 6. 觸控落在自己管手勢的元件(`touch-action: none`,例:滑桿、拖曳把手)→ 不接手。
 * 7. 指標在浮層**邊緣外側一圈**、事件打到的是底下的內容 → 由這裡捲底下那個捲動區,不交給瀏覽器(原因見 `EDGE_PX`)。
 */

/**
 * 浮層邊緣外側多寬由這裡接手(px)。瀏覽器有兩套「指標底下是誰」:送事件的那套,跟決定捲誰的那套;在浮層邊緣兩套會差不到 1px ——
 * 事件給了底下的內容(沒有人擋),捲動卻找上浮層,浮層沒東西可捲就什麼都不動。浮層跟著錨點走,錨點不動它也不動,
 * 之後每一下都落在同一點 → 永遠捲不動。取到陰影外緣,不去賭各家瀏覽器差多少。
 */
const EDGE_PX = 24
/** 滾輪停多久算下一次手勢(毫秒):一次滑動的事件間隔在一兩個影格內,放開再滑一次遠大於它 */
const WHEEL_GESTURE_GAP_MS = 200
/** `deltaMode` = 行(Firefox 的滑鼠滾輪)時一行幾 px;Firefox 用捲動區的行高,這裡取內文一行 */
const WHEEL_LINE_PX = 20

type Axis = 'x' | 'y'

/** 浮層內容根 → 它的錨點(同一個節點重掛只換錨點,監聽只掛一次;節點卸載後 WeakMap 自動放掉) */
const anchors = new WeakMap<Element, () => Element | null>()

/** 每份文件目前這次滾輪手勢:從哪個元素開始、最近一下是什麼時候 */
const gestures = new WeakMap<Document, { start: EventTarget | null; at: number }>()

/** 記下手勢從哪裡開始(捕獲階段,早於浮層自己的監聽;只讀不擋) */
function trackGestures(doc: Document): void {
  if (gestures.has(doc)) return
  const gesture = { start: null as EventTarget | null, at: Number.NEGATIVE_INFINITY }
  gestures.set(doc, gesture)
  doc.addEventListener('wheel', (event) => {
    if (event.timeStamp - gesture.at >= WHEEL_GESTURE_GAP_MS) gesture.start = event.target
    gesture.at = event.timeStamp
  }, { capture: true, passive: true })
}

/**
 * 每份文件目前開著的浮層:定位框 → 內容根。關掉就拿掉,空了連監聽一起拿掉:非 passive 的 wheel 監聽會讓獨立的一下滾輪等主執行緒
 * (連續滑動從第二下起交回瀏覽器),沒有浮層開著時不能留著。
 */
const openBoxes = new WeakMap<Document, { boxes: Map<HTMLElement, HTMLElement>; stop: () => void }>()

/** 邊緣外側那一圈(EDGE_PX):事件打到底下的內容(頁面,或外層浮層)→ 捲從那裡往外第一個捲得動的,跟瀏覽器本來該做的一樣。回傳拿掉這一個的函式 */
function trackEdges(box: HTMLElement, root: HTMLElement): () => void {
  const doc = box.ownerDocument
  const opened = openBoxes.get(doc) ?? listenEdges(doc)
  opened.boxes.set(box, root)
  return () => {
    opened.boxes.delete(box)
    if (!opened.boxes.size) opened.stop()
  }
}

function listenEdges(doc: Document) {
  const boxes = new Map<HTMLElement, HTMLElement>()
  const onWheel = (event: WheelEvent) => {
    const { target, clientX: x, clientY: y } = event
    // 停在 ScrollArea 的捲軸上:由 Radix 自己捲,沒有「瀏覽器找錯對象」這回事
    if (event.defaultPrevented || !event.cancelable || event.ctrlKey || !(target instanceof Element) || onScrollbar(target)) return
    let near = false
    for (const [open, content] of boxes) {
      // 只看疊在這個目標上面的浮層:浮層依開啟順序接在 body 最後,文件順序在目標後面、又不包著它的才是
      if (open.contains(target) || !(target.compareDocumentPosition(open) & Node.DOCUMENT_POSITION_FOLLOWING) || isOff(content)) continue
      const rect = open.getBoundingClientRect()
      near ||= x > rect.left - EDGE_PX && x < rect.right + EDGE_PX && y > rect.top - EDGE_PX && y < rect.bottom + EDGE_PX
    }
    if (!near) return
    const { axis, raw } = mainDelta(event)
    if (!raw) return
    for (let el: Element | null = target; el && el !== doc.body && el !== doc.documentElement; el = el.parentElement) {
      if (!overflows(el, axis)) continue
      if (canScroll(el, axis, raw)) {
        event.preventDefault()
        scrollAxis(el, axis, raw * wheelUnit(event, el, axis))
        return
      }
      if (containsOverscroll(el, axis)) return
    }
  }
  doc.addEventListener('wheel', onWheel, { passive: false })
  const opened = { boxes, stop: () => { doc.removeEventListener('wheel', onWheel); openBoxes.delete(doc) } }
  openBoxes.set(doc, opened)
  return opened
}

/** 這一下主要往哪個方向、多少(原始單位) */
function mainDelta(event: WheelEvent): { axis: Axis; raw: number } {
  // 按著 Shift 滾 = 橫捲(瀏覽器的規則;有些平台把量留在 deltaY)
  const [dx, dy] = event.shiftKey && !event.deltaX ? [event.deltaY, 0] : [event.deltaX, event.deltaY]
  const axis: Axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'
  return { axis, raw: axis === 'x' ? dx : dy }
}

/** `deltaMode` 的一單位等於幾 px */
function wheelUnit(event: WheelEvent, scroller: Element, axis: Axis): number {
  if (event.deltaMode === WheelEvent.DOM_DELTA_LINE) return WHEEL_LINE_PX
  if (event.deltaMode === WheelEvent.DOM_DELTA_PAGE) return axis === 'x' ? scroller.clientWidth : scroller.clientHeight
  return 1
}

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

const containsOverscroll = (el: Element, axis: Axis) => {
  const style = getComputedStyle(el)
  return (axis === 'y' ? style.overscrollBehaviorY : style.overscrollBehaviorX) !== 'auto'
}

/** 停在 ScrollArea 的捲軸上 = 停在它的 viewport 上:捲軸是 viewport 的兄弟,不是祖先 */
const scrollerAt = (node: Element): Element => node.querySelector(':scope > [data-radix-scroll-area-viewport]') ?? node

/** 目標在 ScrollArea 的捲軸(不是 viewport)裡 */
function onScrollbar(target: Element): boolean {
  for (let el: Element | null = target; el; el = el.parentElement) {
    if (el.hasAttribute('data-radix-scroll-area-viewport')) return false
    if (scrollerAt(el) !== el) return true
  }
  return false
}

/** 指標到浮層根(含)之間,這一下是不是該留給浮層自己的捲動區 */
function scrollsItself(target: Element, root: Element, axis: Axis, delta: number): boolean {
  for (let node: Element | null = target; node && root.contains(node); node = node.parentElement) {
    const el = scrollerAt(node)
    if (overflows(el, axis) && (canScroll(el, axis, delta) || containsOverscroll(el, axis))) return true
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
      if (containsOverscroll(el, axis)) return null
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

/**
 * 聽的範圍 = 浮層內容根外面那層定位框(Radix popper 的 wrapper)。內容根的圓角不吃指標,落在圓角上的那一下打到的是定位框;
 * 只聽內容根的話,浮層停在「圓角剛好在指標底下」的位置就再也捲不動(每一下都落在同一點)。
 */
const listenedBox = (root: HTMLElement): HTMLElement => {
  const parent = root.parentElement
  return parent?.hasAttribute('data-radix-popper-content-wrapper') ? parent : root
}

/** 掛在浮層內容根上;同一個節點可以重複呼叫(只更新錨點)。浮層卸載時呼叫回傳的函式。 */
export function attachOverlayScrollHandoff(root: HTMLElement, anchor: () => Element | null): () => void {
  const known = anchors.has(root)
  anchors.set(root, anchor)
  const box = listenedBox(root)
  trackGestures(root.ownerDocument)
  const release = trackEdges(box, root)
  if (known) return release

  let wheel: { scroller: Element; axis: Axis; at: number } | null = null
  box.addEventListener('wheel', (event) => {
    // 不能取消 = 瀏覽器已經在捲這次手勢鎖定的捲動區,再捲就是兩倍
    if (!event.cancelable) return
    // ctrlKey = 縮放(觸控板捏合也是它);defaultPrevented = 裡面的元件自己處理了
    if (event.defaultPrevented || event.ctrlKey || isOff(root) || !(event.target instanceof Element)) return
    const { axis, raw } = mainDelta(event)
    if (!raw) return
    const latched = wheel && wheel.axis === axis && event.timeStamp - wheel.at < WHEEL_GESTURE_GAP_MS ? wheel.scroller : null
    const scroller = latched ?? anchorScroller(root, axis, raw)
    if (!scroller) return
    const start = gestures.get(root.ownerDocument)?.start
    const startedOutside = start instanceof Node && scroller.contains(start)
    if (!latched && !startedOutside && scrollsItself(event.target, root, axis, raw)) return
    wheel = { scroller, axis, at: event.timeStamp }
    event.preventDefault()
    // Radix 在 document 上把捲軸上的滾輪轉給它的 viewport,而且不看 defaultPrevented → 接手了就別讓它也收到(不然兩邊同一下一起動)
    if (onScrollbar(event.target)) event.stopPropagation()
    scrollAxis(scroller, axis, raw * wheelUnit(event, scroller, axis))
  }, { passive: false })

  let touch: { x: number; y: number; scroller?: Element; axis?: Axis } | null = null
  box.addEventListener('touchstart', (event) => {
    const point = event.touches.length === 1 ? event.touches[0] : null
    touch = point ? { x: point.clientX, y: point.clientY } : null
  }, { passive: true })
  box.addEventListener('touchmove', (event) => {
    const point = event.touches[0]
    if (!touch || !point || event.touches.length !== 1) return
    // 手指往上 = 內容往下捲
    const dx = touch.x - point.clientX
    const dy = touch.y - point.clientY
    if (!touch.scroller) {
      if (!dx && !dy) return
      const axis: Axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'
      const scroller = event.defaultPrevented || !event.cancelable || isOff(root) || !(event.target instanceof Element)
        || ownsTouch(event.target, root) || scrollsItself(event.target, root, axis, axis === 'x' ? dx : dy)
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
  box.addEventListener('touchend', endTouch, { passive: true })
  box.addEventListener('touchcancel', endTouch, { passive: true })
  return release
}

/** 手指落在自己管手勢的元件上(touch-action 不繼承,瀏覽器沿祖先取交集 → 逐層看) */
function ownsTouch(target: Element, root: Element): boolean {
  for (let el: Element | null = target; el && root.contains(el); el = el.parentElement) {
    if (getComputedStyle(el).touchAction === 'none' || el.matches('input[type="range"]')) return true
  }
  return false
}
