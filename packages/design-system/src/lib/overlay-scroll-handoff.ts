/**
 * @internal — 指標停在浮層上捲動、浮層自己沒得捲(沒有東西可捲,或那個方向已經到底)時,交給**錨點所在的捲動區**(規則住 `tokens/elevation/elevation.spec.md`「在浮層上捲動」)。
 *
 * ── 為什麼需要它 ──────────────────────────────────────────────────────
 * 錨定浮層 portal 到 `document.body`,瀏覽器的捲動只沿 DOM 祖先往外接 → 接不到錨點所在的捲動區。兩種結果都是「捲不動」:
 * - 錨點在 Dialog / Sheet 裡:背景鎖著,接到那裡也捲不動(還用 `react-remove-scroll` 的那幾種是直接擋掉,哪幾種見 `modal-scroll-lock.tsx`);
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
 * 4. 同一次手勢捲到底不換到更外面的捲動區;浮層跟著內容捲走、指標落到別的東西上,也繼續捲原本那個(同瀏覽器的捲動鎖定,scroll latching)。
 * 5. 內容根掛 `data-scroll-handoff="off"` → 不接手(右鍵選單:錨點是視窗上的一點,在外面捲動就收起)。
 * 6. 觸控落在自己管手勢的元件(`touch-action: none`,例:滑桿、拖曳把手)→ 不接手。
 * 7. 停在浮層上的第一下沒得捲、但這次手勢之後可能由這裡接手 → 也先擋下來(原因見 `holdsGesture`);整頁自己捲得動時不擋,那一下要留給整頁。
 * 8. 指標停在浮層左緣、上緣外側不到 1px 的那條線上 → 由這裡接手捲底下的內容(原因見 `watchEdge`)。
 * 除此之外,指標不在浮層上的捲動完全照瀏覽器的,這裡不管(1 倍螢幕上浮層開著就捲不動,是圖層的事,修在 `styles/base.css`,規則住同一份規格「浮層開著時底下照常捲動」)。
 *
 * ── 不能拖慢別處的捲動 ──────────────────────────────────────────────────
 * 會擋的(非 passive)滾輪監聽讓瀏覽器每一下都先等主執行緒,滑鼠滾輪一格一格地停。所以**只掛在浮層自己身上**;整份文件只掛不擋的,
 * 例外是這裡正在接手的那一次手勢(停手就拿掉)與規則 8(指標一動就拿掉)。提示、名片一直跟著指標開開關關,整份文件掛會擋的 = 滑到哪裡卡到哪裡
 * (user 2026-12-23 在 Windows 回報;第二、三版就是這樣)。
 * 浮層身上的那支也只在**下一下可能真的要交給外面、而且不擋就會出錯**時掛(`mustBlock`)。不掛的:錨點外面沒有捲得動的捲動區;停在浮層自己的清單上、哪個方向都不用交出去;
 * 清單已經到頂或到底、但瀏覽器自己判得出要捲誰(`ownLayerList`)→ 先放行,要交出去的那一下由 `takeFree` 接。指標進出、換到別的元素、捲動區的位置或大小變了就重判
 * (都用不擋的監聽);不知道時掛著 —— 錯的那一邊只是等一下,不是捲不動。
 */

/** 滾輪停多久算下一次手勢(毫秒):一次滑動的事件間隔在一兩個影格內,放開再滑一次遠大於它 */
const WHEEL_GESTURE_GAP_MS = 200
/** 放手給瀏覽器之後,多久還沒動就拿回來捲(毫秒):夠瀏覽器捲出第一格,人感覺不到停 */
const LET_GO_MS = 100
/** `deltaMode` = 行(Firefox 的滑鼠滾輪)時一行幾 px;Firefox 用捲動區的行高,這裡取內文一行 */
const WHEEL_LINE_PX = 20

type Axis = 'x' | 'y'
const DIRECTIONS = (['x', 'y'] as const).flatMap((axis) => [1, -1].map((delta) => ({ axis, delta })))

/** 浮層內容根 → 它的錨點(同一個節點重掛只換錨點,監聽只掛一次;節點卸載後 WeakMap 自動放掉) */
const anchors = new WeakMap<Element, () => Element | null>()

/** 這次滾輪手勢 */
interface WheelGesture {
  /** 從哪個元素開始 */
  start: EventTarget | null
  /** 最近一下是什麼時候 */
  at: number
  /**
   * 已經由這裡接手在捲哪一個。`free` = 瀏覽器放行的那種手勢(每一下都不能取消):`watch` 隨時準備放手、`ours` 放手過而瀏覽器沒接,之後都由我們捲;
   * `left` = 正在放手:瀏覽器可能去捲的每一個那時捲到哪、什麼時候
   */
  taken: { scroller: Element; axis: Axis; free?: 'watch' | 'ours'; left?: { positions: Map<Element, number>; at: number } } | null
  /** 這一次歸瀏覽器(浮層自己的清單捲過了、或外面由它在捲)→ `takeFree` 不插手 */
  native: boolean
  /** 接手期間才掛的那支會擋的監聽,停手多久後拿掉的計時 */
  release: ReturnType<typeof setTimeout> | null
}
/** 一份文件上正在看的東西 */
interface Watch {
  gesture: WheelGesture
  /** 開著的浮層(聽的範圍,見 `listenedBox`);同一個浮層重複登記就有重複的項 */
  boxes: HTMLElement[]
  onWheel: (event: WheelEvent) => void
  /** 規則 8 正在等下一下時,拿掉那支會擋的監聽 */
  leaveEdge: (() => void) | null
}
const watches = new WeakMap<Document, Watch>()

/** 有浮層開著時才看(捕獲階段,早於其他監聽;只讀不擋);最後一個浮層關掉就全部拿掉 */
function watch(doc: Document, box: HTMLElement): { gesture: WheelGesture; release: () => void } {
  let current = watches.get(doc)
  if (!current) {
    const gesture: WheelGesture = { start: null, at: Number.NEGATIVE_INFINITY, taken: null, native: false, release: null }
    const created: Watch = {
      gesture,
      boxes: [],
      leaveEdge: null,
      onWheel: (event) => {
        if (event.timeStamp - gesture.at >= WHEEL_GESTURE_GAP_MS) Object.assign(gesture, { start: event.target, taken: null, native: false })
        gesture.at = event.timeStamp
        if (!created.leaveEdge && !gesture.taken && onEdge(event, created.boxes)) watchEdge(doc, created)
      },
    }
    watches.set(doc, created)
    current = created
  }
  const { gesture, boxes, onWheel } = current
  if (!boxes.length) doc.addEventListener('wheel', onWheel, { capture: true, passive: true })
  boxes.push(box)
  return {
    gesture,
    release: () => {
      boxes.splice(boxes.indexOf(box), 1)
      if (boxes.length) return
      doc.removeEventListener('wheel', onWheel, { capture: true })
      watches.get(doc)?.leaveEdge?.()
    },
  }
}

/** 指標在某個浮層左緣或上緣外側那 1px 裡,而且事件沒有給那個浮層。滾輪事件的座標會被捨去小數,差 0.1px 也報成差 1px → 含等於 */
function onEdge({ target, clientX: x, clientY: y }: WheelEvent, boxes: HTMLElement[]): boolean {
  return target instanceof Element && boxes.some((box) => {
    if (box.contains(target)) return false
    const { left, top, right, bottom } = box.getBoundingClientRect()
    return x >= left - 1 && x < right && y >= top - 1 && y < bottom && (x < left || y < top)
  })
}

/**
 * 規則 8:瀏覽器有兩套「指標底下是誰」。指標座標帶小數(高解析度螢幕、觸控板)又停在浮層左緣、上緣外側不到 1px 時,
 * 事件給了底下的內容、捲動卻找上浮層;浮層不動,之後每一下都落在同一點 → 永遠捲不動。
 * 不讓擋的監聽攔不住第一下(攔了就要每一下都先等),所以第一下照瀏覽器的,從下一下起接手;指標一動、或浮層離開了就放掉。
 */
function watchEdge(doc: Document, current: Watch): void {
  const onWheel = (event: WheelEvent) => {
    if (event.defaultPrevented || event.ctrlKey || !event.cancelable) return
    if (!onEdge(event, current.boxes)) { leave(); return }
    const { axis, raw } = mainDelta(event)
    for (let el = event.target as Element | null; raw && el && el !== doc.body && el !== doc.documentElement; el = el.parentElement) {
      if (!overflows(el, axis)) continue
      if (canScroll(el, axis, raw)) { take(event, current.gesture, el, axis, raw); return }
      if (containsOverscroll(el, axis)) return
    }
  }
  const leave = () => {
    doc.removeEventListener('wheel', onWheel, { capture: true })
    doc.removeEventListener('pointermove', leave, { capture: true })
    current.leaveEdge = null
  }
  current.leaveEdge = leave
  // 掛上的這一刻瀏覽器還在派這一下:下一輪才掛,免得同一下就由這裡捲(瀏覽器也在捲 = 兩倍)
  setTimeout(() => {
    if (current.leaveEdge !== leave) return
    doc.addEventListener('wheel', onWheel, { capture: true, passive: false })
    doc.addEventListener('pointermove', leave, { capture: true, passive: true })
  }, 0)
}

/** 這次手勢從現在起歸這個捲動區:之後的每一下(指標落到哪裡都算)由 `onHeld` 接著捲,停手就放掉 */
function hold(doc: Document, gesture: WheelGesture, scroller: Element, axis: Axis): void {
  gesture.taken = { ...gesture.taken, scroller, axis }
  if (gesture.release) clearTimeout(gesture.release)
  else doc.addEventListener('wheel', onHeld, { capture: true, passive: false })
  gesture.release = setTimeout(() => {
    doc.removeEventListener('wheel', onHeld, { capture: true })
    gesture.release = null
  }, 2 * WHEEL_GESTURE_GAP_MS)
}

function onHeld(event: WheelEvent): void {
  const gesture = event.currentTarget instanceof Document ? watches.get(event.currentTarget)?.gesture : undefined
  const taken = gesture?.taken
  // 不能取消 = 瀏覽器可能正在捲它鎖定的那個;已經被擋下 = 這一下有人捲過了(指標停在浮層邊緣時是 `watchEdge`)。再捲就是兩倍
  if (!gesture || !taken?.scroller.isConnected || event.defaultPrevented || event.ctrlKey || (!event.cancelable && !taken.free)) return
  const { axis, raw } = mainDelta(event)
  if (raw && axis === taken.axis && !letGo(event, gesture, axis, raw)) take(event, gesture, taken.scroller, axis, raw)
}

/**
 * 放行的手勢接手後,浮層跟著內容移開、指標落在瀏覽器自己捲得動的地方 → 瀏覽器會直接去捲它,這裡放手(兩邊都捲就是兩倍)。
 * 放手後看它有沒有真的在動 —— 指標底下往外每一個都看(可能落在另一個捲動區上):動了,整次歸它;過了 `LET_GO_MS` 都沒動(有的裝置整次手勢鎖定同一個對象)→ 拿回來捲,不可以停住。
 */
function letGo(event: WheelEvent, gesture: WheelGesture, axis: Axis, raw: number): boolean {
  const taken = gesture.taken
  if (event.cancelable || taken?.free !== 'watch') return false
  const position = (el: Element) => (axis === 'y' ? el.scrollTop : el.scrollLeft)
  if (taken.left && [...taken.left.positions].some(([el, from]) => Math.abs(position(el) - from) > 1)) { gesture.taken = null; gesture.native = true; return true }
  const candidates = [...nativeScrollers(event.target, axis, raw)]
  if (!candidates.length) { taken.left = undefined; return false }
  taken.left ??= { positions: new Map([[taken.scroller, position(taken.scroller)]]), at: event.timeStamp }
  for (const el of candidates) if (!taken.left.positions.has(el)) { taken.left.positions.set(el, position(el)); taken.left.at = event.timeStamp }
  if (event.timeStamp - taken.left.at < LET_GO_MS) return true
  taken.free = 'ours'
  return false
}

/**
 * 瀏覽器放行的那一下(停在浮層自己的清單上),清單這個方向已經到底 → 由這裡捲外面。瀏覽器在這裡沒有東西可捲,不擋也不會捲兩倍。
 * 一次手勢裡清單自己捲過才到底的,同一次不往外換(規則 4)。放行的那一下瀏覽器先捲、我們才收到,現在讀到的「到底」可能就是這一下捲的
 * (一格比清單剩下的長就會),所以要問 `scrolledBy`:不問,同一格會清單捲一次、外面再捲一次。
 */
function takeFree(event: WheelEvent, root: HTMLElement, box: HTMLElement, gesture: WheelGesture, scrolledBy: (event: WheelEvent, axis: Axis) => boolean): void {
  if (gesture.taken || gesture.native || !box.contains(gesture.start as Node | null) || !(event.target instanceof Element) || !ownLayerList(event.target, root)) return
  const { axis, raw } = mainDelta(event)
  if (!raw) return
  const scroller = handoffTo(root, event.target, axis, raw, gesture)
  if (!scroller || nativeScrolls(event.target, axis, raw) || scrolledBy(event, axis)) { gesture.native = true; return }
  // 還能取消 = 別人在外面掛了會擋的(反正已經等了)。這裡是不擋的監聽,取消不了 → 在它往外傳的路上補一支;不取消的話,等完之後瀏覽器還會自己捲一次
  if (event.cancelable) root.ownerDocument.addEventListener('wheel', (same) => { if (same === event) same.preventDefault() }, { once: true, passive: false })
  gesture.taken = { scroller, axis, free: 'watch' }
  hold(root.ownerDocument, gesture, scroller, axis)
  scrollAxis(scroller, axis, raw * wheelUnit(event, scroller, axis))
}

/** 由這裡捲這一下,並記住這次手勢歸這個捲動區 */
function take(event: WheelEvent, gesture: WheelGesture, scroller: Element, axis: Axis, raw: number): void {
  hold(scroller.ownerDocument, gesture, scroller, axis)
  if (event.cancelable) event.preventDefault()
  // ScrollArea 的捲軸自己把停在它上面的滾輪轉給它的 viewport,而且不看 defaultPrevented → 接手了就別讓它也收到(不然兩邊同一下一起動)
  if (event.target instanceof Element && onScrollbar(event.target)) event.stopPropagation()
  scrollAxis(scroller, axis, raw * wheelUnit(event, scroller, axis))
}

/** 整頁(文件本身)現在捲得動。鎖住背景的浮層把 html / body 設成 overflow: hidden,那時不算 */
function pageScrolls(doc: Document): boolean {
  const page = doc.scrollingElement
  if (!page) return false
  return (['x', 'y'] as const).some((axis) => {
    const extent = axis === 'y' ? page.scrollHeight - page.clientHeight : page.scrollWidth - page.clientWidth
    return extent > 1 && [doc.documentElement, doc.body].every((el) => !/hidden|clip/.test(getComputedStyle(el)[axis === 'y' ? 'overflowY' : 'overflowX']))
  })
}

/**
 * 這一下沒得捲,但換個方向就會由這裡接手 → 也要擋下來。
 * 觸控板的第一下常常偏左右或是 0;Safari 看第一下有沒有被擋決定整次手勢還能不能擋,放過它,後面每一下都接不了手。
 * 整頁自己捲得動 → 不擋:那一下照瀏覽器原本的該去捲整頁(例:橫向捲得動的表格開出的浮層、頁面往下捲),擋了整頁就停住。
 */
const holdsGesture = (target: Element, root: HTMLElement): boolean =>
  !pageScrolls(root.ownerDocument)
  && (['x', 'y'] as const).every((axis) => [1, -1].every((delta) => !scrollsItself(target, root, axis, delta)))
  && (['x', 'y'] as const).some((axis) => [1, -1].some((delta) => anchorScroller(root, axis, delta)))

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

/** 樣式上是不是捲動區(不管現在內容夠不夠長) */
function isScroller(el: Element, axis: Axis): boolean {
  const style = getComputedStyle(el)
  return /auto|scroll/.test(axis === 'y' ? style.overflowY : style.overflowX)
}

function overflows(el: Element, axis: Axis): boolean {
  const extent = axis === 'y' ? el.scrollHeight - el.clientHeight : el.scrollWidth - el.clientWidth
  return extent > 1 && isScroller(el, axis)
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

/** 從這個元素往外(DOM 祖先,含整頁),瀏覽器自己這個方向捲得動的每一個 */
function* nativeScrollers(from: EventTarget | null, axis: Axis, delta: number): Generator<Element> {
  for (let el = from instanceof Element ? from : null; el; el = el.parentElement) {
    const doc = el.ownerDocument
    if (el === doc.body || el === doc.documentElement) {
      if (pageScrolls(doc) && canScroll(doc.scrollingElement!, axis, delta)) yield doc.scrollingElement!
      return
    }
    if (overflows(el, axis) && canScroll(el, axis, delta)) yield el
  }
}
const nativeScrolls = (from: EventTarget | null, axis: Axis, delta: number): boolean => !nativeScrollers(from, axis, delta).next().done

/**
 * 指標停在浮層自己的清單上,而且清單有自己一層(`will-change: scroll-position`,`styles/base.css`「浮層裡的捲動區自己一層」)、到浮層之間沒有圓角裁切或遮罩
 * = 瀏覽器自己判得出這一下要捲誰。不是這樣的,瀏覽器要回頭問主執行緒「指標底下是誰」;問到時我們可能已經捲了外面、浮層移開 → 它去捲外面那一塊,多捲一格
 * (2026-12-25 真滾輪:圓角裁切 32 次有 6 次,不裁切而且自己一層 224 次有 0 次)。產品自己做的清單沒有這些 → 照舊擋。
 */
function ownLayerList(target: Element, root: Element): boolean {
  let list: Element | null = null
  for (let node: Element | null = target; node && root.contains(node); node = node.parentElement) {
    if (!list && !overflows(node, 'x') && !overflows(node, 'y')) continue
    const style = getComputedStyle(node)
    if (!list && !style.willChange.includes('scroll-position')) return false
    list ??= node
    const clips = style.overflowX !== 'visible' || style.overflowY !== 'visible'
    if (style.maskImage !== 'none' || (clips && style.borderRadius !== '0px')) return false
  }
  return list !== null
}

/** 從錨點往外一個一個走;走到另一層浮層的內容根,接著從那一層的錨點往外走 */
function* outward(root: Element): Generator<Element> {
  const seen = new Set<Element>([root])
  let el = anchors.get(root)?.() ?? null
  while (el && el !== el.ownerDocument.body && el !== el.ownerDocument.documentElement) {
    yield el
    const outer = anchors.get(el)
    if (outer) {
      if (seen.has(el) || isOff(el)) return
      seen.add(el)
      el = outer()
    } else el = el.parentElement
  }
}

/** 從錨點往外第一個這個方向還捲得動的捲動區 */
function anchorScroller(root: Element, axis: Axis, delta: number): Element | null {
  for (const el of outward(root)) {
    if (!overflows(el, axis)) continue
    if (el.closest('[inert]') || getComputedStyle(el).pointerEvents === 'none') return null
    if (canScroll(el, axis, delta)) return el
    if (containsOverscroll(el, axis)) return null
  }
  return null
}

/** 指標停在浮層上的這一下該交給誰;浮層自己還有得捲、或沒有地方可交 → null */
function handoffTo(root: HTMLElement, target: Element, axis: Axis, raw: number, gesture: WheelGesture): Element | null {
  const scroller = anchorScroller(root, axis, raw)
  const startedOutside = gesture.start instanceof Node && !!scroller?.contains(gesture.start)
  return !startedOutside && scrollsItself(target, root, axis, raw) ? null : scroller
}

/**
 * 指標停在這裡的下一下,要不要讓瀏覽器先等我們。target = null:不知道停在浮層的哪裡,只看外面接不接得住。
 * `ongoing` = 有一次捲動可能還沒完:從浮層外面開始的(浮層移到指標底下時,不准自己的清單搶走,規則 1 的例外),或正由這裡接手的。
 * 有方向要交出去 → 要;例外是 `ownLayerList`:瀏覽器在那個方向自己沒有東西可捲,放行、由 `takeFree` 接。
 */
function mustBlock(root: HTMLElement, target: Element | null, ongoing: boolean): boolean {
  if (isOff(root)) return false
  const reachable = DIRECTIONS.filter(({ axis, delta }) => anchorScroller(root, axis, delta))
  if (!target || ongoing) return reachable.length > 0
  const handed = reachable.filter(({ axis, delta }) => !scrollsItself(target, root, axis, delta))
  return handed.length > 0 && (!ownLayerList(target, root) || handed.some(({ axis, delta }) => nativeScrolls(target, axis, delta)))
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

/**
 * 會擋的兩支什麼時候掛:滾輪見 `mustBlock`;手指碰到的那一刻瀏覽器就決定等不等,來不及看停在哪 → 錨點外面有捲動區就掛(看樣式:內容之後才變長也算)。
 * 指標還沒進來時先當成不知道:浮層可能直接開在指標底下。這裡自己用的監聽都不擋。回傳 stop = 浮層關掉時收掉整份文件上的那支。
 */
function watchPointer(root: HTMLElement, box: HTMLElement, gesture: WheelGesture, onWheel: (event: WheelEvent) => void, onTouchMove: (event: TouchEvent) => void): { judge: () => void; stop: () => void } {
  const doc = root.ownerDocument
  let target: Element | null = null
  let later: ReturnType<typeof setTimeout> | undefined
  let blocking = false
  // 指標底下到浮層之間,每一層各停在哪、從什麼時候起停在那裡
  const rests = new WeakMap<Element, Record<Axis, { position: number; since: number }>>()
  const noteRests = () => {
    const now = performance.now()
    for (let el = target; el && box.contains(el); el = el.parentElement) {
      const seen = rests.get(el)
      const rest = (axis: Axis, position: number) => (seen?.[axis].position === position ? seen[axis] : { position, since: now })
      rests.set(el, { x: rest('x', el.scrollLeft), y: rest('y', el.scrollTop) })
    }
  }
  /** 浮層裡有沒有哪一層是被這一下捲動的:位置跟上次記的不同;或記下的時間比這一下還晚(主執行緒忙完一次補派,記的已經是捲完的位置)。還能取消 = 瀏覽器在等我們,還沒捲 */
  const scrolledBy = (event: WheelEvent, axis: Axis): boolean => {
    for (let el = event.target instanceof Element ? event.target : null; el && box.contains(el); el = el.parentElement) {
      if (!overflows(el, axis)) continue
      const seen = rests.get(el)?.[axis]
      if (seen && seen.position !== (axis === 'y' ? el.scrollTop : el.scrollLeft)) return true
      if (!event.cancelable && (!seen || seen.since >= event.timeStamp)) return true
    }
    return false
  }
  // 同一支重複掛不會變成兩支。滾輪兩個階段都掛,由 `onWheel` 挑一個(停在 ScrollArea 的捲軸上時要搶在捲軸前面判)
  const listen = (type: 'wheel' | 'touchmove', on: boolean, handler: EventListener) => {
    for (const capture of type === 'wheel' ? [true, false] : [false]) {
      if (on) box.addEventListener(type, handler, { passive: false, capture })
      else box.removeEventListener(type, handler, { capture })
    }
  }
  const judge = () => {
    clearTimeout(later)
    noteRests()
    const rest = WHEEL_GESTURE_GAP_MS - (performance.now() - gesture.at)
    const ongoing = gesture.release !== null || (rest > 0 && !box.contains(gesture.start as Node | null))
    blocking = mustBlock(root, target, ongoing)
    listen('wheel', blocking, onWheel as EventListener)
    listen('touchmove', !isOff(root) && [...outward(root)].some((el) => isScroller(el, 'x') || isScroller(el, 'y')), onTouchMove as EventListener)
    if (ongoing && target) later = setTimeout(judge, Math.max(rest, WHEEL_GESTURE_GAP_MS))
  }
  const sizes = new ResizeObserver(judge)
  const stop = () => {
    clearTimeout(later)
    target = null
    sizes.disconnect()
    doc.removeEventListener('scroll', judge, { capture: true })
  }
  box.addEventListener('pointerover', ({ target: at }) => {
    if (at === target || !(at instanceof Element)) return
    target = at
    doc.addEventListener('scroll', judge, { capture: true, passive: true })
    sizes.disconnect()
    for (let el: Element | null = at; el && box.contains(el); el = el.parentElement) sizes.observe(el)
    judge()
  }, { passive: true })
  box.addEventListener('pointerleave', () => { stop(); judge() }, { passive: true })
  box.addEventListener('wheel', (event) => {
    if ((!blocking || !event.cancelable) && !event.defaultPrevented && !event.ctrlKey && !isOff(root)) takeFree(event, root, box, gesture, scrolledBy)
    // 漏了哪一種變化也只少這一次手勢:每一下都重判,下一次就對
    judge()
  }, { passive: true })
  judge()
  return { judge, stop }
}
const pointers = new WeakMap<Element, ReturnType<typeof watchPointer>>()

/** 掛在浮層內容根上;同一個節點可以重複呼叫(只更新錨點)。浮層卸載時呼叫回傳的函式。 */
export function attachOverlayScrollHandoff(root: HTMLElement, anchor: () => Element | null): () => void {
  const known = anchors.has(root)
  anchors.set(root, anchor)
  const box = listenedBox(root)
  const { gesture, release: unwatch } = watch(root.ownerDocument, box)
  const release = () => { unwatch(); pointers.get(root)?.stop() }
  if (known) { pointers.get(root)?.judge(); return release }

  const onWheel = (event: WheelEvent) => {
    // 停在 ScrollArea 的捲軸上 → 捕獲階段判:捲軸自己的監聽排在冒泡階段前面,等它捲完才判會把「剛捲到底」看成「沒得捲」,同一下連外面一起動。
    // 其餘 → 冒泡階段判:等裡面的元件先處理,再看有沒有人接
    if (event.target instanceof Element && onScrollbar(event.target) !== (event.eventPhase === Event.CAPTURING_PHASE)) return
    // 不能取消 = 瀏覽器可能正在捲這次手勢鎖定的捲動區,再捲就是兩倍
    if (!event.cancelable) return
    // ctrlKey = 縮放(觸控板捏合也是它);defaultPrevented = 裡面的元件自己處理了,或這次手勢已經由 onHeld 接著捲
    if (event.defaultPrevented || event.ctrlKey || isOff(root) || !(event.target instanceof Element)) return
    const { axis, raw } = mainDelta(event)
    const scroller = raw ? handoffTo(root, event.target, axis, raw, gesture) : null
    if (scroller) take(event, gesture, scroller, axis, raw)
    else if (holdsGesture(event.target, root)) event.preventDefault()
  }

  let touch: { x: number; y: number; scroller?: Element; axis?: Axis } | null = null
  box.addEventListener('touchstart', (event) => {
    const point = event.touches.length === 1 ? event.touches[0] : null
    touch = point ? { x: point.clientX, y: point.clientY } : null
  }, { passive: true })
  const onTouchMove = (event: TouchEvent) => {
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
  }
  const endTouch = () => { touch = null }
  box.addEventListener('touchend', endTouch, { passive: true })
  box.addEventListener('touchcancel', endTouch, { passive: true })
  pointers.set(root, watchPointer(root, box, gesture, onWheel, onTouchMove))
  return release
}

/** 手指落在自己管手勢的元件上(touch-action 不繼承,瀏覽器沿祖先取交集 → 逐層看) */
function ownsTouch(target: Element, root: Element): boolean {
  for (let el: Element | null = target; el && root.contains(el); el = el.parentElement) {
    if (getComputedStyle(el).touchAction === 'none' || el.matches('input[type="range"]')) return true
  }
  return false
}
