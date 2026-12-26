/**
 * @internal — 錨定浮層「擺在哪」由 DS 判的唯一一支掛法(2026-12-08 BL-352;規則住 `tokens/elevation/elevation.spec.md`「擺放」)。
 *
 * 使用者:PopoverContent / DropdownMenuContent / DropdownMenuSubContent / HoverCardContent / TooltipContent(每個錨定浮層的 Radix `*Content`;
 * ContextMenu、SelectMenu、日期與時間選擇、Coachmark、行事曆事件詳情都經它們)。算式全在 `tokens/elevation/overlay-geometry.ts`(純函式),
 * 這裡只量:定位用的錨點矩形、浮層寬與自然高、視窗、觸發點所在的容器,然後決定要不要改交給 Radix 的 side / align / sideOffset(/ alignOffset)。
 *
 * 兩件事(各浮層用到哪幾件由參數決定,畫面與改前相同的情況一律回 null = 交給 Radix 的值原樣):
 * 1. **左右兩側都放不下**(`sideFallbackPlacement`;擺放第 3 條):side 是 left / right、沒關碰撞、collisionPadding 是數字時。
 *    side 被 Radix 鎖死的子選單(`lockedSide`)改交位移(`lockedSideOffsets`)。
 * 2. **欄位類選單的 align 跟著欄位位置**(`fieldMenuAlign`;擺放第 2 條):包在 `FieldMenuAlignScope` 裡的 PopoverContent(SelectMenu / DatePicker / TimePicker),與對齊觸發區的右鍵選單(ContextMenu 的 DropdownMenuContent)。
 *
 * 何時判:內容掛上的那一刻(提交階段,畫出來之前 —— setState 在同一輪同步重繪)、Radix 每次重算位置(寫在 popper 外殼 style 上 —— 捲動、縮放視窗、
 * 錨點或浮層變大小都會)、浮層自己變大小、視窗縮放。判定只看錨點、寬、自然高、視窗與容器,與改到哪一側無關,不會來回跳。
 * 裡面正在捲(含平滑捲動)時照判,不會打斷它(BL-1361;`naturalHeightOf`)。
 * 沒有啟用的浮層不掛任何監聽、不讀 DOM(Tooltip 包在表格每一格裡,關著時只多幾個 hook)。
 */

import * as React from "react"
import {
  OVERLAY_AVAILABLE_HEIGHT_VAR, OVERLAY_COLLISION_PADDING, fieldMenuAlign, lockedSideOffsets, sideFallbackPlacement,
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

/**
 * 不受可用高限制時的高(同一個工作階段內暫時放寬上限量完放回,畫面不會畫出中間狀態;不改 React 管的值)。回傳 = 實際的高;還沒攤開完 = 使用端自己給的 `maxHeight`(最高就那麼高),沒給就是 1e6。
 * - **只放寬到每個捲過的地方都還留得住**(沒露出的高 − 已經捲的量);沒有東西捲過就全部放開。整個拿掉的話,捲動區變高、瀏覽器把捲動位置夾回 0,
 *   放回去那一下會打斷正在播的平滑捲動(BL-1339、BL-1361)。
 * - 放寬後沒有跟著長滿 = 量到的就是實際的高。長滿了 = 還沒攤開完,照最高的那個數字判;沒有那個數字 = 當作哪裡都放不下 → 換到空間最大、上限也最高(視窗高 − 上下邊距)的一側,在那裡再量一次。
 *   不拿看得到的部分去估:估低了會在那一側一點一點長高。
 * - **Radix 給的可用高也一起放開**:裡面的東西可以自己拿它當上限(ProfileCard)。不放開的話,量到的高會跟著擺在哪裡變,擺法與高互相追,整頁卡死。
 *   捲過時同樣先只放寬留得住的量,到了外框的上限(長滿了、或使用端自己給的)就有答案;還沒到才全部放開。
 *   不能看「有沒有長高」:裡面拿可用高的一半當上限時,放寬 1px 看起來就是沒長高。
 * - 使用端自己給的 `maxHeight` 留著:換到哪一側都一樣矮,浮層最高就是那麼高。
 * - 至少放寬 1px:捲到底時也分得出「剛好放得下」與「被壓住」。只有這時捲動位置會被夾掉 1px,才放回去(有捲動錨定的瀏覽器自己會補回來,Safari 不會)。
 */
export function naturalHeightOf(node: HTMLElement): number {
  const scrolled = [node, ...node.querySelectorAll("*")].filter((el) => el.scrollTop).map((el) => [el, el.scrollTop] as const)
  // 倒著排的捲動區位置是負的;多留 1px 給小數
  const room = Math.min(1e6, ...scrolled.map(([el, top]) => Math.max(1, Math.floor(el.scrollHeight - el.clientHeight - Math.abs(top)) - 1)))
  const limit = node.offsetHeight + room
  const available = getComputedStyle(node).getPropertyValue(OVERLAY_AVAILABLE_HEIGHT_VAR) || "100vh" // 剛掛上、Radix 還沒寫:照 OVERLAY_AVAILABLE_HEIGHT 的後備值
  const previous = node.style.maxHeight
  node.style.maxHeight = `min(${limit}px, ${previous})` // 使用端自己給的 maxHeight 留著;沒有上限的(Tooltip)這一句無效,等於不動
  let height = 0, capped = false
  for (const more of scrolled.length ? [room, 1e6] : [1e6]) if (!capped) {
    node.style.setProperty(OVERLAY_AVAILABLE_HEIGHT_VAR, `calc(${available} + ${more}px)`)
    height = node.offsetHeight
    capped = height >= Math.floor(parseFloat(getComputedStyle(node).maxHeight))
  }
  node.style.maxHeight = previous
  if (height >= limit) {
    node.style.setProperty(OVERLAY_AVAILABLE_HEIGHT_VAR, "1e6px") // 只讀樣式、不排版,捲動位置不會動
    height = parseFloat(getComputedStyle(node).maxHeight) || 1e6
  }
  node.style.removeProperty(OVERLAY_AVAILABLE_HEIGHT_VAR)
  for (const [el, top] of scrolled) if (el.scrollTop !== top) el.scrollTo({ top, behavior: "instant" }) // instant:捲動區寫了 scroll-behavior: smooth 時也不變成一段動畫
  return height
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

/** 定位框被 Radix 挪動(寫在外殼的 style)、或視窗換大小 → 呼叫 `onChange`。擺放與「錨點看不看得到」(lib/overlay-anchor-visibility.ts)同一支 */
export function watchPopper(node: HTMLElement, onChange: () => void): () => void {
  const win = node.ownerDocument.defaultView
  const moved = typeof MutationObserver === "undefined" ? null : new MutationObserver(onChange)
  if (node.parentElement) moved?.observe(node.parentElement, { attributes: true, attributeFilter: ["style"] })
  win?.addEventListener("resize", onChange)
  return () => { moved?.disconnect(); win?.removeEventListener("resize", onChange) }
}

/** 純判定(量好的值進、擺法出);null = 交給 Radix 的值原樣。`size.height` = 不設高度上限時的高,左右兩側都放不下才讀 */
export function resolvePlacement(o: Options, reference: OverlayReference, size: OverlaySize, viewport: OverlaySize): ResolvedOverlayPlacement | null {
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
  return align !== o.align ? { side: o.side, align, sideOffset: o.sideOffset } : null
}

/**
 * Content 用:回傳展開在 Radix Content 上的那一包(`contentProps`:不必改擺 → 使用端的值原樣;要改 → 判出來的值,左右都放不下時
 * 掛 `data-side-fallback` = 改到哪一側)與要掛在內容根元素上的 callback ref。`placement` = 判出來的擺法(null = 原樣),給自己組屬性的子選單用。
 * Radix 的浮層內容每次重繪都重掛 ref(先 null 再節點),每次重掛都重判一次;值沒變不重繪。
 */
export function useOverlayPlacement<T extends HTMLElement>(options: Options) {
  const active = options.enabled && (!!options.fieldAlign || mayLeaveSide(options))
  const [placement, setPlacement] = React.useState<ResolvedOverlayPlacement | null>(null)
  const latest = React.useRef({ ...options, active })
  latest.current = { ...options, active }
  const release = React.useRef<(() => void) | null>(null)
  const nodeRef = React.useRef<HTMLElement | null>(null)
  const evaluate = React.useCallback(() => {
    const node = nodeRef.current
    const o = latest.current
    const reference = o.active && node?.isConnected ? o.reference(node) : null
    // 錨點沒有版面(量到 0×0)時不拿來做決定(overlay-geometry.ts OVERLAY_HIDE_WHEN_DETACHED)
    let height: number | undefined
    const next = node && reference?.laidOut
      ? resolvePlacement(o, reference, { width: node.offsetWidth, get height() { return (height ??= naturalHeightOf(node)) } }, viewportOf(node))
      : null
    setPlacement((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next))
  }, [])
  const attach = React.useCallback((node: T | null) => {
    release.current?.()
    release.current = null
    nodeRef.current = node
    if (!node || !latest.current.active) return
    const stop = watchPopper(node, evaluate)
    const resized = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(evaluate)
    resized?.observe(node)
    release.current = () => { stop(); resized?.disconnect() }
    evaluate()
  }, [evaluate])
  // 參數變了(例:consumer 改 side)→ 重判;關掉時回原樣
  const { side, align, sideOffset, avoidCollisions, fieldAlign, lockedSide } = options
  const padding = typeof options.collisionPadding === "number" ? options.collisionPadding : "object"
  React.useLayoutEffect(() => {
    if (!active) { release.current?.(); release.current = null; setPlacement(null); return }
    if (nodeRef.current && !release.current) attach(nodeRef.current as T)
    else evaluate()
  }, [active, side, align, sideOffset, avoidCollisions, padding, fieldAlign, lockedSide, attach, evaluate])
  React.useEffect(() => () => { release.current?.() }, [])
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
