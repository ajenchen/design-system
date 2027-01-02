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
 * 3. **打開後內容變大變小**(擺放「打開後不換邊」;上下左右同一條,判式只有 `overlay-geometry.ts` 的 `staysOn` 一支):內容變小之後,現在這一側還放得下就不換。
 *    上下側拿這次打開以來最高的一次重判(`verticalSide`),第 1 件改到上下側的也是;左右側拿現在的寬重判(`sideFallbackPlacement`)。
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

import { useLatest, useLayoutEffect } from '@/design-system/hooks/effects'
import * as React from "react"
import { flushSync } from "react-dom"
import {
  OVERLAY_AVAILABLE_HEIGHT_VAR, OVERLAY_COLLISION_PADDING, OVERLAY_PREFERRED_PLACEMENT, fieldMenuAlign, lockedSideOffsets, sideFallbackPlacement, verticalSide,
  type OverlayAlign, type OverlayRect, type OverlaySide, type OverlaySize,
} from "@/design-system/tokens/elevation/overlay-geometry"

/** 交給 Radix 的擺法(只在要改的時候有值);`fallbackSide` = 左右都放不下時實際改到哪一側(內容掛 `data-side-fallback`);`collisionPadding` = 側邊被鎖死的留在對側時用的 */
export interface ResolvedOverlayPlacement { side: OverlaySide; align: OverlayAlign; sideOffset: number; collisionPadding?: Options['collisionPadding']; alignOffset?: number; fallbackSide?: OverlaySide; stale?: string }

/**
 * 定位用的錨點:矩形 = Radix 定位用的那一個;元素 = 找容器用(沒有元素 = 容器是視窗);
 * `laidOut` = DS 的錨點有沒有版面(右鍵選單定位用的是寬高 0 的那一點,版面看整個觸發區;`overlay-anchor-visibility.ts` 同一套先後)
 */
export interface OverlayReference { rect: OverlayRect; element: Element | null; laidOut: boolean }

/** 包在這裡面的 PopoverContent(欄位類選單)/ DropdownMenuContent(右鍵選單對齊觸發區)的 align 跟著觸發點位置(`fieldMenuAlign`)。Content 對自己的內容重設成 false,不往下傳。 */
export const FieldMenuAlignContext = /* @__PURE__ */ React.createContext<typeof fieldMenuAlign | false>(false)

/** SelectMenu / DatePicker / TimePicker / ContextMenu 用:把自己的 Content 包起來(`enabled={false}` = 使用端指定了 align,照指定) */
export function FieldMenuAlignScope({ enabled = true, children }: { enabled?: boolean; children?: React.ReactNode }) {
  return React.createElement(FieldMenuAlignContext.Provider, { value: enabled && fieldMenuAlign }, children)
}

/** 視窗 = 碰撞邊界(Radix 沒給 collisionBoundary 時 floating-ui 用的版面視窗,不含捲軸) */
export function viewportOf(node: Element): OverlaySize {
  const root = node.ownerDocument.documentElement
  return { width: root.clientWidth, height: root.clientHeight }
}

/** 容器的選擇器:對話框 / 側板(Dialog、Sheet、AlertDialog)與浮層面板(PopoverContent 也是 role="dialog")—— 擺放第 2 條「容器」 */
export const PLACEMENT_CONTAINER_SELECTOR = '[role$="dialog"]'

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
  /** 欄位類選單(擺放第 2 條)的算式,由 `FieldMenuAlignScope` 帶進來:沒包的浮層(例:提示)不打包它 */
  fieldAlign?: typeof fieldMenuAlign | false
  /** side 被 Radix 鎖死(子選單)→ 給 `subMenuOffsets`;其他浮層不給,也就不打包它 */
  lockedSide?: typeof subMenuOffsets
  /** 定位用的錨點;拿得到內容節點(子選單靠它找自己的 SubTrigger) */
  reference: (node: HTMLElement) => OverlayReference | null
}

/** 子選單改擺時交的位移(side 被 Radix 鎖在 `OVERLAY_PREFERRED_PLACEMENT.subMenu.side`) */
export const subMenuOffsets = (at: Omit<Parameters<typeof lockedSideOffsets>[0], "locked">) => lockedSideOffsets({ ...at, locked: OVERLAY_PREFERRED_PLACEMENT.subMenu.side })

/** 由 DS 判開哪一側(左右兩側都放不下要不要改擺、上下側要不要換邊):consumer 沒有關掉避讓、也沒有各邊各給的才判 */
const judgesSide = (o: Options) => (o.avoidCollisions ?? true) && typeof o.collisionPadding === "number"

/** Radix 每次定位寫在外殼上的一個大小;還沒定位過 = 沒有值 → NaN */
export const popperSize = (wrapper: HTMLElement | null, name: string): number => parseFloat(wrapper?.style.getPropertyValue(`--radix-popper-${name}`) ?? "")

/** 定位框被 Radix 挪動(寫在外殼的 style)、開關狀態變了(收到一半又打開)、或視窗換大小 → 呼叫 `onChange`。擺放與「錨點看不看得到」(lib/overlay-anchor-visibility.ts)同一支 */
export function watchPopper(node: HTMLElement, onChange: () => void): () => void {
  const win = node.ownerDocument.defaultView
  const moved = new MutationObserver(onChange)
  if (node.parentElement) moved.observe(node.parentElement, { attributeFilter: ["style"] })
  moved.observe(node, { attributeFilter: ["data-state"] })
  win?.addEventListener("resize", onChange)
  return () => { moved.disconnect(); win?.removeEventListener("resize", onChange) }
}

/** 同一格最多換幾次擺法 */
const MAX_TURNS_PER_FRAME = 10

/** 打開後這幾格畫面之內換的擺法,下次打開還會再來一次(內容掛上後才變大);更晚的是縮放視窗、內容晚到,不一定再來。數格數不數毫秒:機器慢時一格變長,格數不變 */
const OPENING_FRAMES = 5

/** 首選就在上下側、要由 DS 判換不換邊 */
const opensVertically = (o: Options): o is Options & { side: "top" | "bottom"; collisionPadding: number } =>
  judgesSide(o) && (o.side === "top" || o.side === "bottom")

/** Radix 判上下側用的邊(floating-ui `getViewportRect`):手機鍵盤打開、兩指放大時是看得到的那一塊,不是整個版面視窗 */
function visibleEdgesOf(node: Element, viewport: OverlaySize): { top: number; bottom: number } {
  const visual = node.ownerDocument.defaultView?.visualViewport
  const top = visual?.offsetTop ?? 0
  return { top, bottom: top + (visual?.height ?? viewport.height) }
}

/** 這次打開以來的高。`pressed` = 上一次看的時候正被可用高壓著;`side` = DS 擺在哪一側(左右側交給 Radix 時沒有值)*/
interface OpenHeight { anchor: Element | null; closing?: boolean; pressed?: boolean; tallest: number; widest: number; side?: OverlaySide }

/** 每個內容節點自己一份;弱引用:不留住關掉的那一份 */
const openHeights = new WeakMap<HTMLElement, OpenHeight>()

/** 量好的大小:`height` = 現在內容全部攤開的高(左右兩側都放不下才讀);`tallest` = 這次打開以來最高的一次;`widest` = 這次打開以來最寬的一次;`now` = 現在開在哪一側;`drawn` = 開在上下側時現在的內容多高(被可用高壓著 = 放不下,給無限大);`edges` = `visibleEdgesOf` */
type MeasuredSize = OverlaySize & { tallest: number; widest: number; now?: OverlaySide; drawn: number; edges: { top: number; bottom: number } }

/** 純判定(量好的值進、擺法出);null = 交給 Radix 的值原樣 */
export function resolvePlacement(o: Options, reference: OverlayReference, size: MeasuredSize, viewport: OverlaySize): ResolvedOverlayPlacement | null {
  const container = placementContainerOf(reference.element, viewport)
  const align = o.fieldAlign ? o.fieldAlign(reference.rect, size.width, container) : o.align
  const padding = typeof o.collisionPadding === "number" ? o.collisionPadding : OVERLAY_COLLISION_PADDING
  const at = { anchor: reference.rect, size, viewport, sideOffset: o.sideOffset, padding }
  const fallback = judgesSide(o) ? sideFallbackPlacement({ ...at, side: o.side, align, container }) : null
  if (fallback?.align) {
    const placed = o.lockedSide ? { side: o.side, align: o.align, ...o.lockedSide({ ...at, placement: fallback }) } : fallback
    return { ...placed, fallbackSide: fallback.side }
  }
  const side = opensVertically(o) ? verticalSide({ ...at, side: o.side }) : o.side
  return fallback || align !== o.align || side !== o.side ? { side, align, sideOffset: o.sideOffset, ...fallback } : null
}

/**
 * Content 用:回傳展開在 Radix Content 上的那一包(`contentProps`:不必改擺 → 使用端的值原樣;要改 → 判出來的值,左右都放不下時
 * 掛 `data-side-fallback` = 改到哪一側)與要掛在內容根元素上的 callback ref。`placement` = 判出來的擺法(null = 原樣),給自己組屬性的子選單用。
 * Radix 的浮層內容每次重繪都重掛 ref(先 null 再節點),每次重掛都重判一次;值沒變不重繪。
 */
export function useOverlayPlacement<T extends HTMLElement>(options: Options) {
  const active = options.enabled && (!!options.fieldAlign || judgesSide(options))
  const [placement, setPlacement] = React.useState<ResolvedOverlayPlacement | null>(null)
  const latest = useLatest({ ...options, active })
  const watching = React.useRef<{ node: HTMLElement; stop: () => void } | null>(null)
  const unwatch = React.useCallback(() => { watching.current?.stop(); watching.current = null }, [])
  const nodeRef = React.useRef<HTMLElement | null>(null)
  /** 現在的擺法(`shown`)、這一格換了幾次;`seen` = 這次打開、擺好之後換過擺法(記當時的寬);`turned` = 剛打開那幾格的 `seen` → 下次打開先不露出來(`held`) */
  const paced = React.useRef<{ shown: string; seen?: number; turned?: number; frame?: unknown; turns: number; later?: ReturnType<typeof setTimeout> }>({ shown: "null", turns: 0 })
  const [held, hold] = React.useState(0)
  const evaluate = React.useCallback(() => {
    const node = nodeRef.current
    const o = latest.current
    const reference = o.active && node?.isConnected ? o.reference(node) : null
    // 錨點沒有版面(量到 0×0)時不拿來做決定(overlay-geometry.ts OVERLAY_HIDE_WHEN_DETACHED)
    const viewport = reference?.laidOut ? viewportOf(node!) : null
    let ownCap = false, seen: number | undefined
    let next: ResolvedOverlayPlacement | null = null
    if (node && viewport) {
      const spread = () => {
        ownCap = true
        node.style.setProperty(OVERLAY_AVAILABLE_HEIGHT_VAR, `${viewport.height - 2 * (o.collisionPadding as number)}px`)
        return node.offsetHeight
      }
      // 重新打開(換一個節點,或收到一半又打開)、換錨點 → 重新記
      const closing = node.dataset.state === "closed"
      let open = openHeights.get(node)
      if (!open || open.anchor !== reference!.element || (open.closing && !closing)) openHeights.set(node, open = { anchor: reference!.element, tallest: 0, widest: 0 })
      open.closing = closing
      // Radix 還沒擺過(外殼上沒有可用高)→ 高還不算數:第一次提交常比停下後高(選項清單的搜尋列下一輪才收掉),記下來就會開錯邊
      const cap = popperSize(node.parentElement, "available-height")
      // 還沒記過寬、內容卻已經帶著 `data-side-fallback`(關掉或關到一半再打開,帶的是上次的)→ 寬是跟著它變窄的,不拿來判:
      // 這一次當成還沒擺過,留在這一側、先拿掉記號,下一次再記
      const placed = cap > -Infinity && !(node.dataset.sideFallback && !open.widest)
      const remember = (height: number) => (placed ? (open.tallest = Math.max(open.tallest, height)) : height)
      if (opensVertically(o) && placed) {
        const pressed = node.offsetHeight + 1 > cap
        // 剛被壓到才放寬量一次(之前整份都露得出來,沒有捲過),量完交回;一直被壓著就不再放寬 —— 會把裡面捲到一半的推回去(BL-1361)
        remember(pressed && !open.pressed && open.tallest <= cap ? spread() : node.offsetHeight)
        open.pressed = pressed
        ownCap = false
      }
      seen = open.widest
      if (placed) open.widest = Math.max(seen, node.offsetWidth)
      next = resolvePlacement(o, reference!, {
        width: node.offsetWidth,
        // 已經改到上下側 → 要不要回左右側拿它判。拿現在的寬判,內容的寬跟著開在哪一側變時會來回換個不停,又都是同步換,整頁凍住
        widest: placed ? open.widest : Infinity,
        get height() { return spread() },
        get tallest() { return opensVertically(o) ? open.tallest : remember(spread()) },
        // 左右側 DS 沒在擺 = 由 Radix 翻,翻到哪一側寫在內容上;讀當下的:記著上一次的,內容的寬跟著側別變時會被拉回去、來回換個不停
        now: open.side ?? node.dataset.side as OverlaySide,
        drawn: open.pressed ? Infinity : node.offsetHeight,
        edges: visibleEdgesOf(node, viewport),
      }, viewport)
      if (placed) open.side = next?.fallbackSide ?? next?.side ?? (opensVertically(o) ? o.side : undefined)
      // Radix 還沒擺過就先不掛 `data-side-fallback`:內容的寬跟著它變的,一掛就變窄、判回左右側,多交給 Radix 一次舊的擺法 —— 那一次可能比新的晚算完、
      // 蓋掉新的(floating-ui 不分先後),打開時就多換一次側。擺過的那一刻寬已經記下,再掛。不改成「先記下寬」:內容掛上後自己收窄的,要照新的寬判
      else if (next) { delete next.fallbackSide; next.stale = node.dataset.sideFallback }
    }
    if (!ownCap) node?.style.removeProperty(OVERLAY_AVAILABLE_HEIGHT_VAR) // 交回 Radix 擺 → 上限也交回
    const pace = paced.current
    const shown = JSON.stringify(next)
    if (shown === pace.shown) return
    // 換一次擺法,Radix 重擺、又回來重判,全是同步的:判定要是停不下來(例:產品的虛擬錨點跟著浮層走),擠在同一格裡整頁就凍住 → 同一格換滿了,剩的下一輪再判
    const now = document.timeline?.currentTime
    if (now !== pace.frame) { pace.frame = now; pace.turns = 0 }
    clearTimeout(pace.later)
    if (++pace.turns > MAX_TURNS_PER_FRAME) { pace.later = setTimeout(evaluate); return }
    pace.shown = shown
    pace.seen = seen
    setPlacement(next)
  }, [latest])
  const attach = React.useCallback((node: T | null) => {
    nodeRef.current = node
    if (!node) { queueMicrotask(() => { if (!nodeRef.current) unwatch() }); return }
    if (!latest.current.active) return
    // 重繪時先掛 null 再掛回同一個節點 → 監看沿用、不重建(重建會把「第一次通知」又算一次)
    if (watching.current?.node === node) return evaluate()
    unwatch()
    const pace = paced.current
    hold(pace.turned || 0)
    pace.seen = 0
    const wait = (frames: number) => { if (frames) requestAnimationFrame(() => wait(frames - 1)); else pace.turned = pace.seen }
    wait(OPENING_FRAMES)
    // 自己變大小的那一格就換好位置:等 React 排到下一格的話,那一格會畫出「已經變長、還在舊位置」。
    // 外殼被改樣式時也一樣:觸發元素變大小時 `overlay-anchor-visibility.ts` 在版面算之前就寫,這時換好邊,尺寸通知裡就沒有東西再變。判定只看錨點與大小,結果沒變就不重畫,不會在同一格裡追個沒完
    const resized = () => flushSync(evaluate)
    const stop = watchPopper(node, resized)
    const sizes = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(resized)
    sizes?.observe(node)
    watching.current = { node, stop: () => { stop(); sizes?.disconnect() } }
    evaluate()
  }, [evaluate, latest, unwatch])
  // 參數變了(例:consumer 改 side)→ 重判;關掉時回原樣。`stale` = 剛拿掉上次的記號:內容大小與外殼位置不一定跟著變、沒有通知會再叫,
  // 不補這一次就停在沒有記號、寬也沒記到的半套狀態。只在那一次補:每次換擺法都補,Radix 還沒擺好就多換一次側,會多畫一格
  const judgedBy = active && JSON.stringify(options) // 各邊各給的 collisionPadding 每次重繪都是新的物件,照值比才不會一直重判
  useLayoutEffect(() => {
    const node = nodeRef.current
    node?.parentElement?.style.setProperty("opacity", active && held ? "0" : "") // 藏著的時候被停用也要放回來,不然一直看不見
    if (active && node) attach(node as T)
    else { unwatch(); evaluate() } // 沒啟用 → 不讀 DOM,只把擺法與上限交回
  }, [active, judgedBy, placement?.stale, held, attach, evaluate, unwatch])
  React.useEffect(() => unwatch, [unwatch])
  // 內容在 effect 裡才變寬:React 18 的 effect 裡的更新比擺位置的 flushSync 晚一輪,中間會照窄的寬畫一格(React 19 兩種一起做,沒有這一格)。
  // 這裡也在 effect 裡放開,跟內容那一次更新同一批提交;藏外殼不藏內容:焦點照樣進得去,使用端自己的樣式不動
  React.useEffect(() => hold(0), [held])
  const moved = active ? placement : null
  const used = moved ?? options // 判出來的擺法三個值一定都有
  return {
    placement: moved,
    attach,
    contentProps: {
      side: used.side, align: used.align, sideOffset: used.sideOffset,
      avoidCollisions: options.avoidCollisions, collisionPadding: options.collisionPadding, 'data-side-fallback': moved?.fallbackSide,
    },
  }
}
