/**
 * @internal — ScrollArea 的捲軸(軌道、滑塊、角落)。Root / Viewport 仍是 Radix 的,對外入口是 `scroll-area.tsx` 的 `ScrollBar`。
 *
 * ── 為什麼不用 Radix 的捲軸 ─────────────────────────────────────────────
 * Radix 的捲軸只要在畫面上,就在**整份文件**掛一支會攔的(`passive: false`)滾輪監聽,只為了「滑鼠停在捲軸上滾」那一種情況
 * (`@radix-ui/react-scroll-area` 的 `ScrollAreaScrollbarImpl`)。瀏覽器因此每一次開始捲,不論捲的是哪裡,都要先等主執行緒;
 * 套件沒有開關能關。這裡把同一支監聽掛在軌道自己身上,別的地方不用等(規格 `scroll-area.spec.md`「捲軸」,
 * 閘 `scripts/gates/static/scroll-area-scrollbar-invariant.mjs`)。
 *
 * ── 其餘照 Radix ────────────────────────────────────────────────────────
 * DOM、`data-*`、CSS 變數名、四種 `type` 的出現時機、延遲、最小長度、拖曳與點軌道的換算、右到左、離場動畫都與 Radix 相同
 * (行為出處 https://github.com/radix-ui/primitives/blob/main/packages/react/scroll-area/src/scroll-area.tsx ,MIT)。
 *
 * ── 消費的 SSOT ──
 * - `scroll-area.spec.md`「捲軸」(什麼時候出現、粗細、在哪一層)
 * - 顏色與 class 由 `scroll-area.tsx` 的 `ScrollBar` 給,這裡不寫
 */
import * as React from 'react'
import { flushSync } from 'react-dom'
import { useComposedRefs } from '@/design-system/lib/compose-refs'

type Axis = 'x' | 'y'
export type ScrollAreaType = 'auto' | 'always' | 'scroll' | 'hover'

/** 量尺寸前等版面靜下來的時間;捲動停下、判定「這次捲完了」的時間(毫秒,同 Radix) */
const RESIZE_SETTLE_MS = 10
const BAR_SCROLL_END_MS = 100
/** 滑塊最短(px,同 Radix):內容再長也抓得到 */
const MIN_THUMB_PX = 18

interface ScrollAreaContextValue {
  type: ScrollAreaType
  hideDelay: number
  root: HTMLElement | null
  viewport: HTMLElement | null
  bars: Record<Axis, HTMLElement | null>
  setBar: (axis: Axis, bar: HTMLElement | null) => void
  setEnabled: (axis: Axis, on: boolean) => void
  setCorner: (size: CornerSize) => void
}
interface CornerSize { width: number; height: number }

const ScrollAreaContext = React.createContext<ScrollAreaContextValue | null>(null)
const NO_CORNER: CornerSize = { width: 0, height: 0 }

/** Root 那一層:捲軸要知道的狀態,以及要寫回 Root / Viewport 的 style */
export function useScrollAreaScrollbars(type: ScrollAreaType, hideDelay: number) {
  const [root, setRoot] = React.useState<HTMLElement | null>(null)
  const [viewport, setViewport] = React.useState<HTMLElement | null>(null)
  const [bars, setBars] = React.useState<Record<Axis, HTMLElement | null>>({ x: null, y: null })
  const [enabled, setEnabledAxes] = React.useState<Record<Axis, boolean>>({ x: false, y: false })
  const [corner, setCorner] = React.useState(NO_CORNER)
  const setBar = React.useCallback((axis: Axis, bar: HTMLElement | null) => setBars((now) => (now[axis] === bar ? now : { ...now, [axis]: bar })), [])
  const setEnabled = React.useCallback((axis: Axis, on: boolean) => setEnabledAxes((now) => (now[axis] === on ? now : { ...now, [axis]: on })), [])
  const context = React.useMemo(
    () => ({ type, hideDelay, root, viewport, bars, setBar, setEnabled, setCorner }),
    [type, hideDelay, root, viewport, bars, setBar, setEnabled],
  )
  return {
    context,
    setRoot,
    setViewport,
    rootStyle: {
      '--radix-scroll-area-corner-width': `${corner.width}px`,
      '--radix-scroll-area-corner-height': `${corner.height}px`,
    } as React.CSSProperties,
    // Radix 只在自己的捲軸掛著時才讓那一軸捲得動;捲軸換成這裡的,就由這裡寫
    viewportStyle: { overflowX: enabled.x ? 'scroll' : 'hidden', overflowY: enabled.y ? 'scroll' : 'hidden' } as React.CSSProperties,
  }
}
export const ScrollAreaScrollbarsProvider = ScrollAreaContext.Provider

function useScrollAreaContext(): ScrollAreaContextValue {
  const context = React.useContext(ScrollAreaContext)
  if (!context) throw new Error('`ScrollBar` 要放在 `ScrollArea` 裡')
  return context
}

/** 文字方向:Radix 的 Root 把算好的方向寫在自己的 `dir` 上;捲軸在畫面上時方向換了也要跟著 */
function useRtl(): boolean {
  const { root } = useScrollAreaContext()
  const [rtl, setRtl] = React.useState(root?.dir === 'rtl')
  React.useLayoutEffect(() => {
    if (!root) return
    const read = () => setRtl(root.dir === 'rtl')
    read()
    const observer = new MutationObserver(read)
    observer.observe(root, { attributeFilter: ['dir'] })
    return () => observer.disconnect()
  }, [root])
  return rtl
}

/** 永遠是同一支函式,呼叫時跑最新的那一版 */
function useLatest<A extends unknown[], R>(callback: (...args: A) => R): (...args: A) => R {
  const ref = React.useRef(callback)
  React.useEffect(() => { ref.current = callback })
  return React.useCallback((...args: A) => ref.current(...args), [])
}

/** 兩個元素任一個尺寸變了(含剛開始看的那一次)→ 下一幀通知;給了 `settle` 就等版面靜下來那麼久再通知一次 */
function useOnResize(a: Element | null | undefined, b: Element | null | undefined, callback: () => void, settle = 0): void {
  const latest = useLatest(callback)
  React.useLayoutEffect(() => {
    let frame = 0
    let timer = 0
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        window.clearTimeout(timer)
        if (settle) timer = window.setTimeout(latest, settle)
        else latest()
      })
    })
    if (a) observer.observe(a)
    if (b) observer.observe(b)
    return () => {
      cancelAnimationFrame(frame)
      window.clearTimeout(timer)
      observer.disconnect()
    }
  }, [a, b, settle, latest])
}

const animationOf = (node: HTMLElement) => {
  const style = getComputedStyle(node)
  return style.display === 'none' ? 'none' : style.animationName || 'none'
}

/** 該不該留在畫面上:`present` 變成 false 時,有離場動畫(換了 `data-state` 之後動畫名跟在場時不同)就等它播完再拿掉 */
function usePresence(present: boolean, node: HTMLElement | null): boolean {
  const [mounted, setMounted] = React.useState(present)
  const shownAnimation = React.useRef('none')
  React.useLayoutEffect(() => {
    if (present) {
      setMounted(true)
      shownAnimation.current = node ? animationOf(node) : 'none'
      return
    }
    const leaving = node ? animationOf(node) : 'none'
    if (!node || leaving === 'none' || leaving === shownAnimation.current) {
      setMounted(false)
      return
    }
    // 同步拿掉:等下一輪才拿,動畫播完到拿掉之間會閃回原樣一幀
    const done = (event: AnimationEvent) => { if (event.target === node) flushSync(() => setMounted(false)) }
    node.addEventListener('animationend', done)
    node.addEventListener('animationcancel', done)
    return () => {
      node.removeEventListener('animationend', done)
      node.removeEventListener('animationcancel', done)
    }
  }, [present, node])
  return present || mounted
}

/** `hover`:指標進到 Root 就出現,離開後過 `hideDelay` 才收 */
function usePointerInside(active: boolean): boolean {
  const { root, hideDelay } = useScrollAreaContext()
  const [inside, setInside] = React.useState(false)
  React.useEffect(() => {
    if (!active || !root) return
    let timer = 0
    const enter = () => { window.clearTimeout(timer); setInside(true) }
    const leave = () => { timer = window.setTimeout(() => setInside(false), hideDelay) }
    root.addEventListener('pointerenter', enter)
    root.addEventListener('pointerleave', leave)
    return () => {
      window.clearTimeout(timer)
      root.removeEventListener('pointerenter', enter)
      root.removeEventListener('pointerleave', leave)
    }
  }, [active, root, hideDelay])
  return inside
}

/** `scroll`:這一軸捲動時出現,停下過 `hideDelay` 才收;指標停在捲軸上就先不收,離開才開始算 */
function useScrolling(active: boolean, axis: Axis): [boolean, (over: boolean) => void] {
  const { viewport, hideDelay } = useScrollAreaContext()
  const [shown, setShown] = React.useState(false)
  const over = React.useRef(false)
  const timer = React.useRef(0)
  const hideIn = React.useCallback((delay: number) => {
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setShown(false), delay)
  }, [])
  React.useEffect(() => {
    if (!active || !viewport) return
    const read = () => (axis === 'x' ? viewport.scrollLeft : viewport.scrollTop)
    let last = read()
    const onScroll = () => {
      const now = read()
      if (now !== last && !over.current) {
        setShown(true)
        hideIn(BAR_SCROLL_END_MS + hideDelay)
      }
      last = now
    }
    viewport.addEventListener('scroll', onScroll)
    return () => viewport.removeEventListener('scroll', onScroll)
  }, [active, viewport, axis, hideDelay, hideIn])
  React.useEffect(() => () => window.clearTimeout(timer.current), [])
  const hover = (entered: boolean) => {
    if (!shown || over.current === entered) return
    over.current = entered
    if (entered) window.clearTimeout(timer.current)
    else hideIn(hideDelay)
  }
  return [shown, hover]
}

/** 這一軸的內容放不放得下;`active` 變成 false 就忘掉,下次重量 */
function useOverflows(active: boolean, axis: Axis): boolean {
  const { viewport } = useScrollAreaContext()
  const [overflows, setOverflows] = React.useState(false)
  const box = active ? viewport : null
  useOnResize(box, box?.firstElementChild, () => {
    if (box) setOverflows(axis === 'x' ? box.offsetWidth < box.scrollWidth : box.offsetHeight < box.scrollHeight)
  }, RESIZE_SETTLE_MS)
  React.useEffect(() => { if (!active) setOverflows(false) }, [active])
  return active && overflows
}

export interface ScrollAreaScrollbarProps extends React.HTMLAttributes<HTMLDivElement> {
  orientation?: 'horizontal' | 'vertical'
  forceMount?: true
  thumbClassName?: string
}

/** 一條捲軸:這裡只管該不該在畫面上,畫與拖在 `Track` */
export const ScrollAreaScrollbar = React.forwardRef<HTMLDivElement, ScrollAreaScrollbarProps>(function ScrollAreaScrollbar(
  { orientation = 'vertical', forceMount, onPointerEnter, onPointerLeave, ...props }, forwardedRef,
) {
  const { type, setEnabled, setBar } = useScrollAreaContext()
  const axis: Axis = orientation === 'horizontal' ? 'x' : 'y'
  React.useEffect(() => {
    setEnabled(axis, true)
    return () => setEnabled(axis, false)
  }, [axis, setEnabled])

  const [bar, setOwnBar] = React.useState<HTMLElement | null>(null)
  const publishBar = React.useCallback((node: HTMLElement | null) => setBar(axis, node), [axis, setBar])
  const ref = useComposedRefs<HTMLDivElement>(setOwnBar, publishBar, forwardedRef)

  const inside = usePointerInside(type === 'hover')
  const [scrolling, hover] = useScrolling(type === 'scroll', axis)
  const shown = type === 'hover' ? inside : type === 'scroll' ? scrolling : true
  const kept = usePresence(shown || (forceMount === true && type !== 'auto'), bar)
  const watchesSize = type === 'hover' || type === 'auto'
  const overflows = useOverflows(watchesSize && kept, axis)
  const needed = usePresence(!watchesSize || overflows || (forceMount === true && type === 'auto'), bar)
  if (!kept || !needed) return null

  const visible = type === 'auto' ? overflows : shown
  return (
    <Track
      data-state={visible ? 'visible' : 'hidden'}
      onPointerEnter={(event) => { onPointerEnter?.(event); if (!event.defaultPrevented) hover(true) }}
      onPointerLeave={(event) => { onPointerLeave?.(event); if (!event.defaultPrevented) hover(false) }}
      {...props}
      axis={axis}
      bar={bar}
      ref={ref}
    />
  )
})

interface Sizes { content: number; viewport: number; track: number; start: number; end: number }
const NO_SIZES: Sizes = { content: 0, viewport: 0, track: 0, start: 0, end: 0 }

const thumbRatio = ({ viewport, content }: Sizes) => viewport / content || 0
const thumbSize = (sizes: Sizes) => Math.max((sizes.track - sizes.start - sizes.end) * thumbRatio(sizes), MIN_THUMB_PX)
/** 把 `value` 從一段範圍換到另一段;任一段沒有長度時停在起點 */
const scale = (value: number, [from, to]: readonly [number, number], [start, end]: readonly [number, number]) =>
  (from === to || start === end ? start : start + ((end - start) / (to - from)) * (value - from))
/** 這一軸捲動量的範圍;右到左排版的 scrollLeft 是負的到 0 */
const scrollRange = ({ content, viewport }: Sizes, rtl: boolean): readonly [number, number] => (rtl ? [viewport - content, 0] : [0, content - viewport])

function thumbOffset(position: number, sizes: Sizes, rtl: boolean): number {
  const [min, max] = scrollRange(sizes, rtl)
  return scale(Math.min(max, Math.max(min, position)), [0, sizes.content - sizes.viewport], [0, sizes.track - sizes.start - sizes.end - thumbSize(sizes)])
}
/** 指標在軌道上的位置 → 捲動量;`grip` = 抓在滑塊的哪一點,0 = 點在軌道上,滑塊的中間對到指標 */
function scrollAt(pointer: number, grip: number, sizes: Sizes, rtl: boolean): number {
  const size = thumbSize(sizes)
  const held = grip || size / 2
  return scale(pointer, [sizes.start + held, sizes.track - sizes.end - (size - held)], scrollRange(sizes, rtl))
}

interface TrackProps extends React.HTMLAttributes<HTMLDivElement> {
  axis: Axis
  bar: HTMLElement | null
  thumbClassName?: string
}

const Track = React.forwardRef<HTMLDivElement, TrackProps>(function ScrollAreaTrack(
  { axis, bar, thumbClassName, style, onPointerDown, onPointerMove, onPointerUp, onPointerCancel, ...props }, ref,
) {
  const { viewport } = useScrollAreaContext()
  const horizontal = axis === 'x'
  const [sizes, setSizes] = React.useState(NO_SIZES)
  const [thumb, setThumb] = React.useState<HTMLDivElement | null>(null)
  const rtl = useRtl()

  useOnResize(bar, viewport?.firstElementChild, () => {
    if (!bar || !viewport) return
    const { paddingLeft, paddingRight, paddingTop, paddingBottom } = getComputedStyle(bar)
    const px = (value: string) => parseInt(value, 10) || 0
    setSizes(horizontal
      ? { content: viewport.scrollWidth, viewport: viewport.offsetWidth, track: bar.clientWidth, start: px(paddingLeft), end: px(paddingRight) }
      : { content: viewport.scrollHeight, viewport: viewport.offsetHeight, track: bar.clientHeight, start: px(paddingTop), end: px(paddingBottom) })
  }, RESIZE_SETTLE_MS)

  // 滑塊跟著捲動量走。捲動事件一幀最多一次、可能晚一幀 → 捲動期間自己逐幀讀,停下 BAR_SCROLL_END_MS 後放掉
  const place = useLatest(() => {
    if (!viewport || !thumb) return
    const offset = thumbOffset(horizontal ? viewport.scrollLeft : viewport.scrollTop, sizes, horizontal && rtl)
    thumb.style.transform = horizontal ? `translate3d(${offset}px, 0, 0)` : `translate3d(0, ${offset}px, 0)`
  })
  React.useEffect(place, [place, sizes, thumb, rtl])
  React.useEffect(() => {
    if (!viewport || !thumb) return
    let frame = 0
    let timer = 0
    const follow = () => { place(); frame = requestAnimationFrame(follow) }
    const stop = () => { cancelAnimationFrame(frame); frame = 0 }
    const onScroll = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(stop, BAR_SCROLL_END_MS)
      if (!frame) follow()
    }
    viewport.addEventListener('scroll', onScroll)
    return () => {
      viewport.removeEventListener('scroll', onScroll)
      window.clearTimeout(timer)
      stop()
    }
  }, [viewport, thumb, place])

  // 停在捲軸上滾:捲軸是 viewport 的兄弟,瀏覽器找不到要捲誰,這裡自己捲。監聽只掛在軌道上(檔頭);React 的 onWheel 是 passive,攔不下來。
  // 還在中間時攔下(不然外面的捲動區會一起動),捲到頭、尾的那一下與之後放給瀏覽器往外接
  // 不能取消 = 瀏覽器已經自己在捲了。那一次是從捲軸上開始的(捲到底往外接、同一次又滾回來)才繼續捲;
  // 不是的話,是外面的捲動區把捲軸捲到指標底下,再捲就是裡外一起動
  const startedHere = React.useRef(false)
  const onWheel = useLatest((event: WheelEvent) => {
    if (event.cancelable) startedHere.current = true
    if (!viewport || !startedHere.current) return
    const next = horizontal ? viewport.scrollLeft + event.deltaX : viewport.scrollTop + event.deltaY
    if (horizontal) viewport.scrollLeft = next
    else viewport.scrollTop = next
    if (next > 0 && next < sizes.content - sizes.viewport) event.preventDefault()
  })
  React.useEffect(() => {
    if (!bar) return
    const leave = () => { startedHere.current = false }
    bar.addEventListener('wheel', onWheel, { passive: false })
    bar.addEventListener('pointerleave', leave)
    return () => {
      bar.removeEventListener('wheel', onWheel)
      bar.removeEventListener('pointerleave', leave)
    }
  }, [bar, onWheel])

  /** 拖曳中:軌道的位置(按下時量一次)、抓在滑塊的哪一點、放開時還原 body 的選字設定 */
  const drag = React.useRef<{ origin: number; grip: number; userSelect: string } | null>(null)
  const pointerOf = (event: React.PointerEvent) => (horizontal ? event.clientX : event.clientY)
  const follow = (event: React.PointerEvent) => {
    if (!drag.current || !viewport) return
    const next = scrollAt(pointerOf(event) - drag.current.origin, drag.current.grip, sizes, horizontal && rtl)
    if (horizontal) viewport.scrollLeft = next
    else viewport.scrollTop = next
  }
  const release = useLatest(() => {
    if (!drag.current) return
    document.body.style.webkitUserSelect = drag.current.userSelect
    if (viewport) viewport.style.scrollBehavior = ''
    drag.current = null
  })
  // 拖到一半捲軸不見了(內容變短)也要還原,不然整頁從此選不了字
  React.useEffect(() => release, [release])

  const size = `${thumbSize(sizes)}px`
  const ratio = thumbRatio(sizes)
  return (
    <div
      data-orientation={horizontal ? 'horizontal' : 'vertical'}
      {...props}
      ref={ref}
      style={{
        position: 'absolute',
        ...(horizontal
          ? {
            bottom: 0,
            left: rtl ? 'var(--radix-scroll-area-corner-width)' : 0,
            right: rtl ? 0 : 'var(--radix-scroll-area-corner-width)',
            '--radix-scroll-area-thumb-width': size,
          }
          : {
            top: 0,
            right: rtl ? undefined : 0,
            left: rtl ? 0 : undefined,
            bottom: 'var(--radix-scroll-area-corner-height)',
            '--radix-scroll-area-thumb-height': size,
          }),
        ...style,
      } as React.CSSProperties}
      onPointerDown={(event) => {
        onPointerDown?.(event)
        if (event.defaultPrevented || event.button !== 0 || !(event.target instanceof Element)) return
        const box = event.currentTarget.getBoundingClientRect()
        const held = thumb?.contains(event.target) ? thumb.getBoundingClientRect() : null
        event.target.setPointerCapture(event.pointerId)
        drag.current = {
          origin: horizontal ? box.left : box.top,
          grip: held ? pointerOf(event) - (horizontal ? held.left : held.top) : 0,
          userSelect: document.body.style.webkitUserSelect,
        }
        document.body.style.webkitUserSelect = 'none'
        if (viewport) viewport.style.scrollBehavior = 'auto'
        follow(event)
      }}
      onPointerMove={(event) => {
        onPointerMove?.(event)
        if (!event.defaultPrevented) follow(event)
      }}
      onPointerUp={(event) => {
        onPointerUp?.(event)
        if (!event.defaultPrevented) release()
      }}
      onPointerCancel={(event) => {
        onPointerCancel?.(event)
        release()
      }}
    >
      {ratio > 0 && ratio < 1 && (
        <div
          data-state="visible"
          ref={setThumb}
          className={thumbClassName}
          style={{ width: 'var(--radix-scroll-area-thumb-width)', height: 'var(--radix-scroll-area-thumb-height)' }}
        />
      )}
    </div>
  )
})

/** 兩條捲軸都在時右下角(右到左排版在左下角)空出來的那一格;尺寸寫回 Root 的 CSS 變數,兩條捲軸各自讓開 */
export function ScrollAreaCorner() {
  const { type, bars } = useScrollAreaContext()
  return type !== 'scroll' && bars.x && bars.y ? <Corner x={bars.x} y={bars.y} /> : null
}
function Corner({ x, y }: { x: HTMLElement; y: HTMLElement }) {
  const { setCorner } = useScrollAreaContext()
  const rtl = useRtl()
  const [size, setSize] = React.useState(NO_CORNER)
  useOnResize(x, y, () => {
    const next = { width: y.offsetWidth, height: x.offsetHeight }
    setSize(next)
    setCorner(next)
  })
  React.useEffect(() => () => setCorner(NO_CORNER), [setCorner])
  if (!size.width || !size.height) return null
  return <div style={{ ...size, position: 'absolute', ...(rtl ? { left: 0 } : { right: 0 }), bottom: 0 }} />
}
