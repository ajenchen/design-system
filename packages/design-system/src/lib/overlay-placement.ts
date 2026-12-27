/**
 * @internal — 錨定浮層「擺在哪」由 DS 判的唯一一支掛法(2026-12-08 BL-352;規則住 `tokens/elevation/elevation.spec.md`「擺放」)。
 *
 * 使用者:PopoverContent / DropdownMenuContent / DropdownMenuSubContent / HoverCardContent / TooltipContent(每個錨定浮層的 Radix `*Content`;
 * ContextMenu、SelectMenu、日期與時間選擇、Coachmark、行事曆事件詳情都經它們)。算式全在 `tokens/elevation/overlay-geometry.ts`(純函式),
 * 這裡只量:定位用的錨點矩形、浮層寬與自然高、視窗、觸發點所在的容器,然後決定要不要改交給 Radix 的 side / align / sideOffset(/ alignOffset)。
 *
 * 三件事(各浮層用到哪幾件由參數決定,畫面與改前相同的情況一律回 null = 交給 Radix 的值原樣):
 * 1. **左右兩側都放不下**(`sideFallbackPlacement`;擺放第 3 條):side 是 left / right、沒關碰撞、collisionPadding 是數字時。
 *    side 被 Radix 鎖死的子選單(`lockedSide`)改交位移(`lockedSideOffsets`)。
 * 2. **欄位類選單的 align 跟著欄位位置**(`fieldMenuAlign`;擺放第 2 條):包在 `FieldMenuAlignScope` 裡的 PopoverContent(SelectMenu / DatePicker / TimePicker),與對齊觸發區的右鍵選單(ContextMenu 的 DropdownMenuContent)。
 * 3. **開在上方或下方的浮層,打開後內容變多變少**(`verticalSide`;擺放「打開後不換邊」):拿這次打開以來最高的一次判上下側,第 1 件改到上下側的也是;內容變少之後,現在這一側還放得下就不換。
 *    只放寬上限、讓 Radix 自己重判也試過:內容變多時換得過去,變少時仍會跳到另一側。
 *
 * 何時判:內容掛上的那一刻(提交階段,畫出來之前 —— setState 在同一輪同步重繪)、Radix 每次重算位置(寫在 popper 外殼 style 上 —— 捲動、縮放視窗、
 * 錨點或浮層變大小都會)、浮層自己變大小、視窗縮放。判定只看錨點、寬、最高的一次、視窗與容器,與改到哪一側無關,不會來回跳;內容變少之後才看現在在哪一側,而且只會讓它留著。
 *
 * 高怎麼量(2026-12-26,BL-1361):左右都放不下時擺法由這裡決定,可用高就不用 Radix 按「現在擺在哪」算的,固定成視窗高 − 上下邊距(擺放第 3 條的高度上限),
 * `offsetHeight` 就是該用的高。Radix 那個數字跟著擺法變:浮層剛好貼到邊時它等於現在的高,內容變長外框也不長、沒有東西通知重判;
 * 裡面的東西自己拿它當上限(ProfileCard)時,擺法與高還會互相追。暫時放寬上限再量也不行:捲動位置會被夾掉,打斷正在播的平滑捲動。
 * 沒有啟用的浮層不掛任何監聽、不讀 DOM(Tooltip 包在表格每一格裡,關著時只多幾個 hook)。
 */

import * as React from "react"
import { flushSync } from "react-dom"
import {
  OVERLAY_AVAILABLE_HEIGHT_VAR, OVERLAY_COLLISION_PADDING, fieldMenuAlign, lockedSideOffsets, sideFallbackPlacement, verticalSide,
  type OverlayAlign, type OverlayRect, type OverlaySide, type OverlaySize,
} from "@/design-system/tokens/elevation/overlay-geometry"

/** 交給 Radix 的擺法(只在要改的時候有值);`fallbackSide` = 左右都放不下時實際改到哪一側(內容掛 `data-side-fallback`) */
export interface ResolvedOverlayPlacement { side: OverlaySide; align: OverlayAlign; sideOffset: number; alignOffset?: number; fallbackSide?: OverlaySide }

/**
 * 定位用的錨點:矩形 = Radix 定位用的那一個;元素 = 找容器用(沒有元素 = 容器是視窗);
 * `laidOut` = DS 的錨點有沒有版面(右鍵選單定位用的是寬高 0 的那一點,版面看整個觸發區;`overlay-anchor-visibility.ts` 同一套先後)
 */
export interface OverlayReference { rect: OverlayRect; element: Element | null; laidOut: boolean }

/** 包在這裡面的 PopoverContent(欄位類選單)/ DropdownMenuContent(右鍵選單對齊觸發區)的 align 跟著觸發點位置(`fieldMenuAlign`)。Content 對自己的內容重設成 false,不往下傳。 */
export const FieldMenuAlignContext = /* @__PURE__ */ React.createContext(false)

/** SelectMenu / DatePicker / TimePicker / ContextMenu 用:把自己的 Content 包起來(`enabled={false}` = 使用端指定了 align,照指定) */
export function FieldMenuAlignScope({ enabled = true, children }: { enabled?: boolean; children?: React.ReactNode }) {
  return React.createElement(FieldMenuAlignContext.Provider, { value: enabled }, children)
}

/** 視窗 = 碰撞邊界(Radix 沒給 collisionBoundary 時 floating-ui 用的版面視窗,不含捲軸) */
export function viewportOf(node: Element): OverlaySize {
  const root = node.ownerDocument.documentElement
  return { width: root.clientWidth, height: root.clientHeight }
}

/** 容器的選擇器:對話框 / 側板(Dialog、Sheet、AlertDialog)與浮層面板(PopoverContent 也是 role="dialog")—— 擺放第 2 條「容器」 */
export const PLACEMENT_CONTAINER_SELECTOR = '[role="dialog"], [role="alertdialog"]'

/** 觸發點所在的容器矩形(夾在視窗內);不在任何容器裡 = 視窗 */
export function placementContainerOf(element: Element | null, viewport: OverlaySize): OverlayRect {
  const whole = { left: 0, top: 0, ...viewport }
  const box = element?.closest(PLACEMENT_CONTAINER_SELECTOR)?.getBoundingClientRect()
  if (!box) return whole
  const left = Math.max(0, box.left)
  const top = Math.max(0, box.top)
  const width = Math.min(viewport.width, box.right) - left
  const height = Math.min(viewport.height, box.bottom) - top
  return width > 0 && height > 0 ? { left, top, width, height } : whole
}

interface Options {
  /** 這一刻要不要判(例:Popover 開了 coverAnchor → 不判) */
  enabled: boolean
  side: OverlaySide
  align: OverlayAlign
  sideOffset: number
  avoidCollisions?: boolean
  collisionPadding: number | Partial<Record<OverlaySide, number>>
  /** 欄位類選單(擺放第 2 條) */
  fieldAlign?: boolean
  /** side 被 Radix 鎖死(子選單) */
  lockedSide?: "left" | "right"
  /** 定位用的錨點;拿得到內容節點(子選單靠它找自己的 SubTrigger) */
  reference: (node: HTMLElement) => OverlayReference | null
}

/** 左右兩側都放不下要不要改擺:只有 side 是左右、consumer 沒有關掉避讓、也沒有各邊各給的才判 */
const mayLeaveSide = (o: Options) => (o.avoidCollisions ?? true) && typeof o.collisionPadding === "number" && (o.side === "left" || o.side === "right")

/** 定位框被 Radix 挪動(寫在外殼的 style)、開關狀態變了(收到一半又打開)、或視窗換大小 → 呼叫 `onChange`。擺放與「錨點看不看得到」(lib/overlay-anchor-visibility.ts)同一支 */
export function watchPopper(node: HTMLElement, onChange: () => void): () => void {
  const win = node.ownerDocument.defaultView
  const moved = typeof MutationObserver === "undefined" ? null : new MutationObserver(onChange)
  if (node.parentElement) moved?.observe(node.parentElement, { attributes: true, attributeFilter: ["style"] })
  moved?.observe(node, { attributes: true, attributeFilter: ["data-state"] })
  win?.addEventListener("resize", onChange)
  return () => { moved?.disconnect(); win?.removeEventListener("resize", onChange) }
}

/** 首選就在上下側、要由 DS 判換不換邊:沒有關掉避讓、也沒有各邊各給的 */
const opensVertically = (o: Options): o is Options & { side: "top" | "bottom"; collisionPadding: number } =>
  (o.avoidCollisions ?? true) && typeof o.collisionPadding === "number" && (o.side === "top" || o.side === "bottom")

/** Radix 判上下側用的邊(floating-ui `getViewportRect`):手機鍵盤打開、兩指放大時是看得到的那一塊,不是整個版面視窗 */
function visibleEdgesOf(node: Element, viewport: OverlaySize): { top: number; bottom: number } {
  const visual = node.ownerDocument.defaultView?.visualViewport
  const top = visual?.offsetTop ?? 0
  return { top, bottom: top + (visual?.height ?? viewport.height) }
}

/** 這次打開以來的高。`pressed` = 上一次看的時候正被可用高壓著;`side` = 現在開在上下哪一側 */
interface OpenHeight { node: HTMLElement; anchor: Element | null; closing: boolean; pressed: boolean; tallest: number; side?: "top" | "bottom" }

/** 量好的大小:`height` = 現在內容全部攤開的高(左右兩側都放不下才讀);`tallest` = 這次打開以來最高的一次;`now` = 現在開在上下哪一側;`drawn` = 開在上下側時現在的內容多高(被可用高壓著 = 放不下,給無限大);`edges` = `visibleEdgesOf` */
type MeasuredSize = OverlaySize & { tallest: number; now?: "top" | "bottom"; drawn: number; edges: { top: number; bottom: number } }

/** 純判定(量好的值進、擺法出);null = 交給 Radix 的值原樣 */
export function resolvePlacement(o: Options, reference: OverlayReference, size: MeasuredSize, viewport: OverlaySize): ResolvedOverlayPlacement | null {
  const container = placementContainerOf(reference.element, viewport)
  const align = o.fieldAlign ? fieldMenuAlign(reference.rect, size.width, container) : o.align
  const padding = typeof o.collisionPadding === "number" ? o.collisionPadding : OVERLAY_COLLISION_PADDING
  const fallback = mayLeaveSide(o)
    ? sideFallbackPlacement({ anchor: reference.rect, size, viewport, side: o.side, align, sideOffset: o.sideOffset, padding, container })
    : null
  if (fallback && o.lockedSide) {
    const offsets = lockedSideOffsets({ placement: fallback, locked: o.lockedSide, anchor: reference.rect, size, viewport, padding })
    return { side: o.side, align: o.align, ...offsets, fallbackSide: fallback.side }
  }
  if (fallback) return { ...fallback, fallbackSide: fallback.side }
  const side = opensVertically(o) ? verticalSide({ anchor: reference.rect, height: size.tallest, now: size.now && { side: size.now, height: size.drawn }, edges: size.edges, side: o.side, sideOffset: o.sideOffset, padding }) : o.side
  return align !== o.align || side !== o.side ? { side, align, sideOffset: o.sideOffset } : null
}

/**
 * Content 用:回傳展開在 Radix Content 上的那一包(`contentProps`:不必改擺 → 使用端的值原樣;要改 → 判出來的值,左右都放不下時
 * 掛 `data-side-fallback` = 改到哪一側)與要掛在內容根元素上的 callback ref。`placement` = 判出來的擺法(null = 原樣),給自己組屬性的子選單用。
 * Radix 的浮層內容每次重繪都重掛 ref(先 null 再節點),每次重掛都重判一次;值沒變不重繪。
 */
export function useOverlayPlacement<T extends HTMLElement>(options: Options) {
  const active = options.enabled && (!!options.fieldAlign || mayLeaveSide(options) || opensVertically(options))
  const [placement, setPlacement] = React.useState<ResolvedOverlayPlacement | null>(null)
  const latest = React.useRef({ ...options, active })
  latest.current = { ...options, active }
  const watching = React.useRef<{ node: HTMLElement; anchor: Element | null; sizes: ResizeObserver | null; stop: () => void } | null>(null)
  const unwatch = React.useCallback(() => { watching.current?.stop(); watching.current = null }, [])
  const nodeRef = React.useRef<HTMLElement | null>(null)
  const openHeight = React.useRef<OpenHeight | null>(null)
  const evaluate = React.useCallback(() => {
    const node = nodeRef.current
    const o = latest.current
    const reference = o.active && node?.isConnected ? o.reference(node) : null
    // 錨點沒有版面(量到 0×0)時不拿來做決定(overlay-geometry.ts OVERLAY_HIDE_WHEN_DETACHED)
    const viewport = reference?.laidOut ? viewportOf(node!) : null
    const watch = watching.current
    if (watch && reference?.element && watch.anchor !== reference.element) {
      if (watch.anchor) watch.sizes?.unobserve(watch.anchor)
      watch.sizes?.observe((watch.anchor = reference.element))
    }
    let ownCap = false
    let next: ResolvedOverlayPlacement | null = null
    if (node && reference && viewport) {
      const spread = () => {
        ownCap = true
        node.style.setProperty(OVERLAY_AVAILABLE_HEIGHT_VAR, `${viewport.height - 2 * (o.collisionPadding as number)}px`)
        return node.offsetHeight
      }
      // 重新打開(換一個節點,或收到一半又打開)、換錨點 → 重新記
      const closing = node.dataset.state === "closed"
      let open = openHeight.current
      if (open?.node !== node || open.anchor !== reference.element || (open.closing && !closing)) open = { node, anchor: reference.element, closing, pressed: false, tallest: 0 }
      openHeight.current = open
      open.closing = closing
      // Radix 還沒擺過(外殼上沒有可用高)→ 高還不算數:第一次提交常比停下後高(選項清單的搜尋列下一輪才收掉),記下來就會開錯邊
      const cap = parseFloat(node.parentElement?.style.getPropertyValue(OVERLAY_AVAILABLE_HEIGHT_VAR) ?? "")
      const placed = !Number.isNaN(cap)
      const remember = (height: number) => (placed ? (open.tallest = Math.max(open.tallest, height)) : height)
      if (opensVertically(o) && placed) {
        const drawn = node.offsetHeight
        const pressed = drawn + 1 > cap
        // 剛被壓到才放寬量一次(之前整份都露得出來,沒有捲過),量完交回;一直被壓著就不再放寬 —— 會把裡面捲到一半的推回去(BL-1361)
        remember(pressed && !open.pressed && open.tallest <= cap ? spread() : drawn)
        open.pressed = pressed
        ownCap = false
      }
      next = resolvePlacement(o, reference, {
        width: node.offsetWidth,
        get height() { return spread() },
        get tallest() { return opensVertically(o) ? open.tallest : remember(spread()) },
        now: open.side,
        drawn: open.pressed ? Infinity : node.offsetHeight,
        edges: visibleEdgesOf(node, viewport),
      }, viewport)
      const at = opensVertically(o) ? next?.side ?? o.side : next?.fallbackSide
      if (placed) open.side = at === "top" || at === "bottom" ? at : undefined
    }
    if (!ownCap) node?.style.removeProperty(OVERLAY_AVAILABLE_HEIGHT_VAR) // 交回 Radix 擺 → 上限也交回
    setPlacement((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next))
  }, [])
  const attach = React.useCallback((node: T | null) => {
    nodeRef.current = node
    if (!node) { queueMicrotask(() => { if (watching.current && watching.current.node !== nodeRef.current) unwatch() }); return }
    if (!latest.current.active) return
    // 重繪時先掛 null 再掛回同一個節點 → 監看沿用、不重建(重建會把「第一次通知」又算一次)
    if (watching.current?.node === node) return evaluate()
    unwatch()
    const stop = watchPopper(node, evaluate)
    // 自己變大小的那一格就換好位置:等 React 排到下一格的話,那一格會畫出「已經變長、還在舊位置」。只有這裡同步換 —— ResizeObserver 一格只通知一輪,不會在同一格裡追個沒完
    const resized = () => flushSync(evaluate)
    // 觸發元素變大小 → 這一輪先不看浮層,下一格再接著看:Floating UI 這時在通知裡改浮層的寬,瀏覽器那一輪送不完,會往頁面丟「ResizeObserver loop」錯誤
    // (Floating UI 自己也這樣做:https://github.com/floating-ui/floating-ui/blob/%40floating-ui/dom%401.8.1/packages/dom/src/autoUpdate.ts)。掛上時的第一次通知不算變大小
    let started = false
    let again = 0
    const sizes = typeof ResizeObserver === "undefined" ? null : new ResizeObserver((entries, observer) => {
      if (started && entries.some((entry) => entry.target !== node)) {
        observer.unobserve(node)
        cancelAnimationFrame(again)
        again = requestAnimationFrame(() => observer.observe(node))
      }
      started = true
      resized()
    })
    sizes?.observe(node)
    watching.current = { node, anchor: null, sizes, stop: () => { stop(); cancelAnimationFrame(again); sizes?.disconnect() } }
    evaluate()
  }, [evaluate, unwatch])
  // 參數變了(例:consumer 改 side)→ 重判;關掉時回原樣
  const { side, align, sideOffset, avoidCollisions, fieldAlign, lockedSide } = options
  const padding = typeof options.collisionPadding === "number" ? options.collisionPadding : "object"
  React.useLayoutEffect(() => {
    if (!active) { unwatch(); evaluate(); return } // 沒啟用 → 不讀 DOM,只把擺法與上限交回
    if (nodeRef.current && !watching.current) attach(nodeRef.current as T)
    else evaluate()
  }, [active, side, align, sideOffset, avoidCollisions, padding, fieldAlign, lockedSide, attach, evaluate, unwatch])
  React.useEffect(() => unwatch, [unwatch])
  const moved = active ? placement : null
  return {
    placement: moved,
    attach,
    contentProps: {
      side: moved?.side ?? side, align: moved?.align ?? align, sideOffset: moved?.sideOffset ?? sideOffset,
      avoidCollisions, collisionPadding: options.collisionPadding, 'data-side-fallback': moved?.fallbackSide,
    },
  }
}
