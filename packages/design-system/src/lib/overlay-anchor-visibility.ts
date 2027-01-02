/**
 * @internal — 「錨定浮層的錨點看不看得到」由 DS 判的唯一實作(2026-12-07;BL-233 依賴升版回歸,新項待編號)。
 *
 * 規則(`components/Popover/popover.spec.md`「錨點只露一小條」):兩關,任一關看不到 → 浮層藏起來、點不到。
 * 1. **視窗**:Radix 定位用的那個參考(`positionRectOf`)對視窗、四邊各扣這個浮層的 `collisionPadding`,任一軸整個在範圍外(含剛好貼齊)
 *    = 看不到 —— 錨點有一截在視窗外、露出來的不到 collisionPadding 就藏。**整個在視窗裡的不管離邊多近都看得到**(2026-12-26):
 *    右鍵選單只錨在按下的那一點,貼邊的細把手、文字游標也很窄,扣了邊距會整個落在範圍外 —— 選單開了卻看不見。
 *    其餘 = 升版前(`@radix-ui/react-popper` 1.2.8)`hideWhenDetached` 原樣:
 *    `boundary` 預設空陣列 → 只比視窗、`padding: collisionPadding`(<https://unpkg.com/@radix-ui/react-popper@1.2.8/dist/index.mjs> 82–87、126 行;
 *    Floating UI `hide` referenceHidden 任一邊 overflow ≥ 0 即藏,<https://floating-ui.com/docs/hide>)。
 * 2. **裁切祖先與版面**:DS 的錨點(`anchorOf`)沒有版面(0×0),或整個在某一層裁切祖先(那一軸 overflow 不是 visible)的可見範圍外
 *    = 看不到,**不扣邊距**(`tokens/elevation/overlay-geometry.ts` `coverAnchorHidden`)—— 錨點在捲動區裡只露一小條照畫,= 升版前
 *    (1.2.8 不看裁切祖先);整個被捲動區裁掉才藏,= 現行鎖檔 1.5.1 的行為(1.4.3 起)(1.2.8 照畫),依 `components/ContextMenu/context-menu.spec.md`
 *    「DS 的錨定浮層在錨點不在畫面上時藏起來、不指著別處」。
 *
 * ── 為什麼不全交給 Radix 的 `hideWhenDetached` ──────────────────────────────────────────
 * Radix 的判法隨版本變,而 DS `package.json` 是 ^ 範圍,範圍下緣與最新版都會被消費端裝到:
 * - 1.2.8:上面第 1 關,不看裁切祖先。
 * - 1.4.1:沒指定 `collisionBoundary` 時改對「會裁切的祖先」判,一樣扣 `collisionPadding`
 *   (<https://unpkg.com/@radix-ui/react-popper@1.4.1/dist/index.mjs> 171–186 行)→ 錨點在捲動區裡只露 6px(DS 的 collisionPadding 8)就被藏:
 *   DataTable 篩選面板在 420 寬時「Owner filter value」只露 6px 在橫向捲動區裡,人員選單 `visibility:hidden`、焦點卻已移進去。
 * 做法:Radix 照開 `hideWhenDetached`(錨點 0×0 時「錯位那一幀不畫」的保證留給它,`OVERLAY_HIDE_WHEN_DETACHED`),
 * DS 在 Radix 每次寫 popper 外殼樣式(定位 / 藏)之後、捲動與縮放視窗時再判一次,結果寫在**內容根元素**:
 * `data-anchor-hidden`(DS 判看不到 → 藏)、`data-anchor-shown`(DS 判看得到但 Radix 藏了外殼 → 內容自己蓋回可見;
 * visibility / pointer-events 是繼承的,子元素寫回 visible / auto 就蓋得掉)。樣式 = `ANCHOR_VISIBILITY_CLASS`;焦點在裡面時改用全透明藏,不把焦點丟掉(BL-1234)。
 * **蓋回可見的前提 = DS 判的就是 Radix 定位用的那一個**(2026-12-18,BL-665;`radixAnchorLost`):Radix 的錨點(context)不外露,DS 讀的是登記處。
 * 兩者分開時(BL-665 修前:React 19 重掛 ref 後 Radix 的錨點停在已脫離的舊觸發鈕;BL-667 修前:元素 PopoverAnchor 寫在 PopoverTrigger 前面,popper 1.4.3 / 1.5.0;
 * 浮層開著時 consumer 只改 virtualRef.current、沒有重畫 —— Radix 只在 PopoverAnchor 重畫時讀它),
 * Radix 量自己的錨點是 0×0、定位算成 `(0, sideOffset)` 並藏起外殼,DS 量登記處的卻看得到 —— 蓋回可見就畫在視窗左上角。
 * 所以 Radix 寫在外殼上的錨點大小寬高都是 0、DS 判的那一個卻有大小時,不蓋回(讓 Radix 藏著)。
 * 外殼樣式由 React 在 commit 寫入,MutationObserver 的回呼在同一輪 microtask、畫面畫出來之前跑 —— 不會先閃一下 Radix 的結果。
 *
 * 錨點記在這裡,所以另外幾件要跟著它的也在這支:錨點被推走時叫浮層重算位置(`watchAnchorVisibility`;elevation.spec.md「擺放」)、觸發元素變大小時先把寬、高與剩下的高寫給浮層、才剛打開錨點就捲走時收起(`followAnchorSize`)。
 *
 * 判看不看得到時不經這支的:蓋在錨點上的浮層(PopoverContent `coverAnchor`)—— 交給 Radix 的是虛擬矩形,DS 另在定位計算的那一刻判(`popover.tsx` `coverAwareAnchorOf`)。
 * 使用者:PopoverContent(不蓋上時)/ DropdownMenuContent / HoverCardContent / TooltipContent(四個都帶 `hideWhenDetached`)。
 */

import { useLatest, useLayoutEffect } from '@/design-system/hooks/effects'
import * as React from "react"
import { coverAnchorHidden, type OverlayClipEdges, type OverlayRect, type OverlaySize } from "@/design-system/tokens/elevation/overlay-geometry"
import { isKeyboardModalityKey } from "@/design-system/lib/pointer-focus-guard"
import { isTextEntryElement } from "@/design-system/lib/roving-list-keyboard"
import { popperSize, viewportOf, watchPopper } from "@/design-system/lib/overlay-placement"
import { elementOfVirtual, useOverlayAnchorRegistry, type OverlayFamily } from "@/design-system/lib/overlay-density"
import { STILL_FRAMES, followShift } from "@/design-system/lib/watch-shift"

/** 內容根元素上的兩個記號的樣式(四個使用者的 className 都放;怎麼藏寫在 styles/base.css `@utility anchor-visibility`) */
export const ANCHOR_VISIBILITY_CLASS = "anchor-visibility"

/** 浮層的 `collisionPadding`(Radix 的形狀:數字 = 四邊同值;物件 = 沒給的邊 0) */
type CollisionPadding = number | Partial<Record<"top" | "right" | "bottom" | "left", number>>

/**
 * 第 1 關(純函式):參考矩形有一截在視窗外,而且在視窗四邊各扣 `padding` 的範圍外 = 看不到。換算與判法照 1.2.8 原樣(dist/index.mjs 82 行把數字 / 物件換成四邊;
 * Floating UI `hide` 的 referenceHidden:任一邊「整個在範圍外」含剛好貼齊)。
 */
function outsidePaddedViewport(rect: OverlayRect, viewport: OverlaySize, padding: CollisionPadding): boolean {
  if (rect.top >= 0 && rect.left >= 0 && rect.top + rect.height <= viewport.height && rect.left + rect.width <= viewport.width) return false
  const inset = (side: "top" | "right" | "bottom" | "left") => (typeof padding === "number" ? padding : padding[side] ?? 0)
  return rect.top + rect.height <= inset("top") || rect.left + rect.width <= inset("left") || rect.top >= viewport.height - inset("bottom") || rect.left >= viewport.width - inset("right")
}

/**
 * 錨點的裁切祖先在各軸的可見範圍(給 `coverAnchorHidden`;同 floating-ui 找裁切祖先的走法,簡化成三條):
 * 那一軸 overflow 不是 visible 才算裁那一軸;絕對定位元素只被它的包含區塊(定位過的祖先)以上裁,中間的靜態祖先不算;
 * 固定定位之後不再往上(包含區塊是視窗,視窗另外判)。`body` / `html` 不算(它們的 overflow 交給視窗)。
 * (2026-12-03 BL-214 寫在 `popover.tsx`,2026-12-07 搬來這裡給四種錨定浮層共用,內容不變)
 *
 * **黏在捲動區邊上的東西蓋住的那幾條也算看不到**(2026-12-23):掛 `COVERED_EDGES_ATTR` 的捲動區,`scroll-padding` 就是被蓋住的寬
 * (CSS Scroll Snap「exclude regions of the scrollport that are obscured by other content」,<https://www.w3.org/TR/css-scroll-snap-1/#scroll-padding>)。
 * 表格三區同在一個捲動盒,格子捲到釘選欄底下時仍在盒子範圍內 —— 只看 overflow 會判成看得到,選單浮在釘選欄上面。
 * 錨點自己就在黏住的那一塊裡(釘選欄的「⋮」、黏頂表頭的選單)= 它是蓋人的那一個,那一軸不扣。要掛記號才算,別處拿 scroll-padding 當留白不受影響。
 */
export const COVERED_EDGES_ATTR = "data-covered-edges"

/**
 * `overflow` 對行內元素與 `display: contents` 沒有作用(<https://www.w3.org/TR/css-overflow-3/#overflow-control>「Applies to」),這兩種裁不到東西,也不是捲動框。
 * Floating UI 同樣跳過(`isOverflowElement`,https://github.com/floating-ui/floating-ui/blob/%40floating-ui/utils%400.2.13/packages/utils/src/dom.ts#L64-L71)
 */
const overflowApplies = ({ display }: CSSStyleDeclaration) => display !== "inline" && display !== "contents"

export function clipEdgesOf(anchor: Element): OverlayClipEdges[] {
  const edges: OverlayClipEdges[] = []
  const anchorStyle = getComputedStyle(anchor)
  let position = anchorStyle.position
  const stuck = { x: false, y: false }
  const noteSticky = (s: CSSStyleDeclaration) => {
    if (s.position !== "sticky") return
    if (s.left !== "auto" || s.right !== "auto") stuck.x = true
    if (s.top !== "auto" || s.bottom !== "auto") stuck.y = true
  }
  noteSticky(anchorStyle)
  for (let el = anchor.parentElement; el && position !== "fixed" && el !== el.ownerDocument.body && el !== el.ownerDocument.documentElement; el = el.parentElement) {
    const style = getComputedStyle(el)
    if (style.display === "contents") continue // 沒有外框:`position` 也沒有作用,不能當成絕對定位的包含區塊
    if (position === "absolute" && style.position === "static") continue
    position = style.position
    const clips = overflowApplies(style)
    const clipX = clips && style.overflowX !== "visible"
    const clipY = clips && style.overflowY !== "visible"
    if (!clipX && !clipY) { noteSticky(style); continue }
    const r = el.getBoundingClientRect()
    const covered = (value: string, isStuck: boolean) => (!isStuck && el.hasAttribute(COVERED_EDGES_ATTR) ? Number.parseFloat(value) || 0 : 0)
    edges.push({
      ...(clipX && { left: r.left + covered(style.scrollPaddingLeft, stuck.x), right: r.right - covered(style.scrollPaddingRight, stuck.x) }),
      ...(clipY && { top: r.top + covered(style.scrollPaddingTop, stuck.y), bottom: r.bottom - covered(style.scrollPaddingBottom, stuck.y) }),
    })
    // 黏住只對最近的那一個捲動區有意義;這一層自己黏在更外面的捲動區時從這裡重新記
    stuck.x = stuck.y = false
    noteSticky(style)
  }
  return edges
}

type Registry = NonNullable<ReturnType<typeof useOverlayAnchorRegistry>>

/**
 * Radix 定位用的錨點量不到、DS 判的參考卻量得到 = 兩者不是同一個(檔頭「蓋回可見的前提」)。
 * Radix 量到的大小 = popper 外殼上的 `--radix-popper-anchor-width` / `--radix-popper-anchor-height`:react-popper 的 `size` 中介層每次定位
 * 把 floating-ui 的 `rects.reference` 寫進去(<https://unpkg.com/@radix-ui/react-popper@1.5.1/dist/index.mjs> 186–193 行),
 * 跟同一次定位算出的 `transform` 與 `hide` 的 `visibility` 是同一個錨點。還沒定位過(外殼上沒有這兩個值)→ 讀不到數字,不算。
 * 量不到 = 寬高**都是** 0:已脫離文件的元素 getBoundingClientRect 全是 0;游標類的虛擬錨點(文字裡 @ 提及的位置)寬 0、高一行字,照判、不誤藏。
 * DS 的參考自己也是 0×0(右鍵選單指標打開時定位用的那一點,`components/ContextMenu/context-menu.tsx` `ContextMenuAnchor`)= 兩邊一致,不算。
 * 比的是 DS 認定的 Radix 參考(`positionRectOf`),不是第 2 關判的登記處錨點(右鍵選單那是整個觸發區,本來就跟定位點不同)。
 */
function radixAnchorLost(wrapper: HTMLElement | null, reference: DOMRect): boolean {
  const radix = (axis: "width" | "height") => popperSize(wrapper, `anchor-${axis}`)
  return radix("width") === 0 && radix("height") === 0 && (reference.width > 0 || reference.height > 0)
}

/** virtualRef 的 current 量得到就回它(Floating UI 虛擬元素只要有 getBoundingClientRect) */
function measurableVirtual(registry: Registry): { getBoundingClientRect: () => DOMRect } | null {
  const virtual = registry.virtualAnchor.current?.current as { getBoundingClientRect?: () => DOMRect } | null | undefined
  return virtual?.getBoundingClientRect ? (virtual as { getBoundingClientRect: () => DOMRect }) : null
}

/**
 * 第 2 關判的錨點:登記處的 anchor → virtualRef → Trigger(同 overlay-density.tsx `regionSourceNode` 的先後):當下的矩形 + 真的元素。
 * Popover 的 anchor = PopoverAnchor,與 Radix 定位用的是同一個;**右鍵選單的 anchor = 整個觸發區**(ContextMenuTrigger 為了密度登記的),
 * 不是 Radix 定位用的那一點(`components/ContextMenu/context-menu.tsx` `ContextMenuAnchor`:指標打開時寬高都是 0 的透明點,登記成 Trigger)——
 * 判那一點會被「沒有版面」(0×0)判成看不到,滑鼠打開的右鍵選單就一律隱形。
 */
function anchorOf(registry: Registry): { rect: DOMRect; element: Element | null } | null {
  const anchor = registry.anchor.current
  const virtual = anchor ? null : measurableVirtual(registry)
  const element = virtual ? elementOfVirtual(virtual) : anchor ?? registry.trigger.current
  const source = virtual ?? element
  return source && { rect: source.getBoundingClientRect(), element }
}

/**
 * 第 1 關判的參考 = Radix 定位用的那一個:Popover 有 PopoverAnchor 就是它(元素或 virtualRef),否則 Trigger;
 * DropdownMenu / HoverCard / Tooltip 是 Trigger(右鍵選單的 Trigger = 按下那一點,見 `anchorOf`)。
 * 這裡讀的是登記處,**不是** Radix 的 context(它不外露)—— 平常兩者一致(Popover 同時有 Anchor 與 Trigger 時,
 * react-popper 1.5.1 起每次重畫把錨點交回 Anchor);不一致時不蓋回可見由 `watchAnchorVisibility` 直接量(`radixAnchorLost`)。
 */
export function positionRectOf(registry: Registry, family: OverlayFamily): DOMRect | undefined {
  // Popover 的先後(anchor → virtualRef → Trigger)與 `anchorOf` 相同
  return family === "popover" ? anchorOf(registry)?.rect : registry.trigger.current?.getBoundingClientRect()
}

/**
 * 擺放判定用的錨點(`lib/overlay-placement.ts`):矩形 = Radix 定位用的那一個(`positionRectOf`),元素 = DS 的錨點(`anchorOf`,找所在容器),
 * `laidOut` = DS 的錨點有沒有版面 —— 右鍵選單定位用的那一點寬高 0,版面看整個觸發區(同第 2 關的先後)。
 */
export function placementReferenceOf(registry: Registry | null, family: OverlayFamily): { rect: DOMRect; element: Element | null; laidOut: boolean } | null {
  if (!registry) return null
  const rect = positionRectOf(registry, family)
  const anchor = anchorOf(registry)
  if (!rect || !anchor) return null
  return { rect, element: anchor.element, laidOut: anchor.rect.width > 0 || anchor.rect.height > 0 }
}

const MOVES = ["pointerover", "pointerout", "transitionstart", "animationstart"]
const HIDDEN = "data-anchor-hidden"
const SHOWN = "data-anchor-shown"

/** 這個元素此刻整個看不到(在視窗外,或被捲動區等裁切祖先整個裁掉);給 `padding` = 指著它、`collisionPadding` 是這個數的浮層此刻會不會藏(檔頭兩關) */
export const isOutOfSight = (el: Element, padding = 0): boolean => {
  const rect = el.getBoundingClientRect(), viewport = viewportOf(el)
  return outsidePaddedViewport(rect, viewport, padding) || coverAnchorHidden(rect, viewport, clipEdgesOf(el))
}

/** 浮層裡按下的鍵先給它看(`useAnchorVisibility` 第 5 個參數);`anchor` = 錨點元素 */
type LayerKeyGuard = (event: KeyboardEvent, node: HTMLElement, anchor: Element | null | undefined) => void

/**
 * 看不到時不能執行看不到的東西:Esc、Tab 照常,其他鍵只把錨點捲回畫面、這一下不往裡送(文字欄裡打的字照收,Enter 除外)。
 * 焦點進得去的浮層都要帶(Popover、選單、名片 —— 滑鼠點過名片裡的按鈕,焦點就在裡面);只有提示不帶:裡面沒有可以點的東西,每顆 Button 都含提示,體積算在它頭上。
 */
export const guardUnseenKeys: LayerKeyGuard = (event, node, anchor) => {
  // 錨點看不到、藏起來的浮層(一般擺法與蓋在錨點上)才擋
  if (!node.matches(`[${HIDDEN}],[data-cover-anchor-hidden]`) || event.key === "Escape" || event.key === "Tab" || !isKeyboardModalityKey(event)) return
  anchor?.scrollIntoView?.({ block: "nearest", inline: "nearest" })
  if (event.key !== "Enter" && event.target instanceof Element && isTextEntryElement(event.target)) return
  event.preventDefault()
  event.stopPropagation()
}

const unmark = (node: HTMLElement) => { node.removeAttribute(HIDDEN); node.removeAttribute(SHOWN) }

interface Settings { enabled: boolean; collisionPadding: CollisionPadding; onAnchorGone?: (() => void) | null }

interface AnchorSizeFollower {
  /** Radix 剛定位完:這一次的觸發元素 */
  placedAt: (rect: DOMRect | undefined) => void
  stop: () => void
}

/**
 * 觸發元素變大小(打字、換了標籤、多一行字、外層被推窄)→ 版面算之前就把寬、高與剩下的高寫給浮層(選項清單、選單的最小寬跟著它,內容的最高跟著剩下的高),
 * 擺放判定(`lib/overlay-placement.ts`)看著同一個外殼,換不換邊也在這時判完。等 Floating UI 的尺寸通知才寫的話,浮層在通知裡變大變小,
 * 瀏覽器那一輪送不完,會往頁面丟「ResizeObserver loop」錯誤(BL-1375、BL-1450)。哪裡動了會推到它猜不到 → 看整頁;動完可能還有過場,逐格看到不變了才睡(同 `followShift`)。
 * 三個都是 Radix 每次定位自己寫的值(出處見 `radixAnchorLost`);剩下的高 = 上次的加減觸發元素那一邊移了多少,邊距、避讓 Radix 都已經算在裡面。
 * 剩下的高只在上下側跟著觸發元素;各邊各給留白的不寫 —— 那種由 Floating UI 換邊,先縮好它就看不出放不下。
 * Radix 還沒寫、或它量到 0(錨點不見了)時不寫,那兩種要留給 `radixAnchorLost` 判。
 * 大小跟著觸發元素的浮層帶進來(`useAnchorVisibility` 第 4 個參數);提示不跟著,不帶 —— 每顆 Button 都含提示,體積算在它頭上。
 */
export const followAnchorSize = (node: HTMLElement, wrapper: HTMLElement | null, registry: Registry, family: OverlayFamily, settings: () => Settings): AnchorSizeFollower => {
  let frame = 0
  let still = 0
  /** Radix 上一次定位時的觸發元素 */
  let placed: DOMRect | undefined
  const write = (name: string, size: number) => {
    if (popperSize(wrapper, name) === size) return
    wrapper?.style.setProperty(`--radix-popper-${name}`, `${size}px`)
    still = 0
  }
  const writeSize = () => {
    const now = positionRectOf(registry, family), { side } = node.dataset
    still++
    if (now?.width && placed && popperSize(wrapper, "anchor-width") > 0) {
      if (now.height !== popperSize(wrapper, "anchor-height") && typeof settings().collisionPadding === "number") write("available-height", popperSize(wrapper, "available-height") + (side === "bottom" ? placed.bottom - now.bottom : side === "top" ? now.top - placed.top : 0))
      write("anchor-width", now.width)
      write("anchor-height", now.height)
      placed = now
      changed.takeRecords() // 自己寫的不叫醒自己:錨點的大小跟著浮層變時(虛擬錨點)會在同一格裡追個沒完
    }
    frame = still < STILL_FRAMES ? requestAnimationFrame(writeSize) : 0
  }
  const wake = () => { cancelAnimationFrame(frame); still = 0; writeSize() }
  // 還在捲就打開(甩完馬上點列上的「⋯」):才剛打開,錨點就捲到看不到 = 還沒給人看過 → 收起,不留一份看不到的(BL-1629;popover.spec.md「才剛打開,錨點就捲到看不到」)。
  // 看過一陣子才捲走的照舊只是藏起來;打開時錨點本來就看不到的(由程式打開、捲遠了才按鍵)不管,捲回來或按任何一鍵就看得到。
  // 瀏覽器先把畫面捲走、主執行緒慢一兩格才知道,所以不能只看打開的那一格。右鍵選單(錨點另外登記了觸發區)不算:它自己一捲就收起,縮小視窗只是藏
  let fresh = STILL_FRAMES
  /** `later` = 逐格排進來的(瀏覽器給的時間);剛掛上、第一次判完的那一次沒有 */
  const settle = (later?: number) => {
    const { onAnchorGone } = settings()
    if (!fresh-- || node.dataset.state === "closed" || (family === "dropdown-menu" && registry.anchor.current)) return
    if (!node.hasAttribute(HIDDEN)) requestAnimationFrame(settle)
    else if (later) onAnchorGone?.()
  }
  queueMicrotask(settle)
  const changed = new MutationObserver(wake)
  changed.observe(node.ownerDocument.body, { subtree: true, childList: true, characterData: true, attributes: true })
  // 頁面內容沒改也會變寬的:滑過那一列才出現的按鈕(滑鼠移到清單上就收回)、晚一點才開始的過場與動畫
  for (const type of MOVES) node.ownerDocument.addEventListener(type, wake, true)
  return {
    placedAt: (rect) => { placed = rect },
    stop: () => {
      changed.disconnect()
      for (const type of MOVES) node.ownerDocument.removeEventListener(type, wake, true)
      cancelAnimationFrame(frame)
    },
  }
}
function watchAnchorVisibility(node: HTMLElement, registry: Registry, family: OverlayFamily, settings: () => Settings, followSize?: typeof followAnchorSize, guardKeys?: LayerKeyGuard): () => void {
  const parent = node.parentElement
  const wrapper = parent?.hasAttribute("data-radix-popper-content-wrapper") ? parent : null
  const view = node.ownerDocument.defaultView
  // 觸發元素只露一部分、整塊被內容推走時,Radix 預設的跟法收不到(它的觀察範圍圈整個觸發元素,露出的比例沒變;BL-1359)→ 由 followShift 看,
  // 推的時候才逐格叫 Floating UI 重算:對裁住觸發元素的捲動框發 `resize`,它打開時就聽著每一層
  // (https://github.com/floating-ui/floating-ui/blob/%40floating-ui/dom%401.8.1/packages/dom/src/autoUpdate.ts#L188-L191);不叫 window、`visualViewport`,產品自己也會聽。
  // 沒有捲動框就不看:超出視窗的部分在它的觀察範圍裡,它自己跟得上
  let followed: Element | null = null
  let stopFollow: (() => void) | undefined
  const anchorSize = followSize?.(node, wrapper, registry, family, settings)
  const follow = (el: Element | null) => {
    if (el === followed) return
    stopFollow?.()
    followed = el
    let box = el?.parentElement
    for (; box; box = box.parentElement) {
      const style = getComputedStyle(box)
      if (/auto|scroll|hidden|clip/.test(style.overflow) && overflowApplies(style)) break
    }
    stopFollow = el && box ? followShift(el, () => {
      follow(anchorOf(registry)?.element ?? null) // 觸發元素換成新的一顆、位置不變時,只有舊的那顆離開頁面會叫醒這裡
      box.dispatchEvent(new Event("resize"))
    }) : undefined
  }
  /** 上一次判的時候頁面上真的有的那一顆(觸發鈕,或包著錨點的元素)。產品自己給的虛擬錨點不算:換目標時會先空一下 */
  let held: Element | null = null
  const judge = () => {
    const { enabled, collisionPadding } = settings()
    const anchor = anchorOf(registry)
    // DS 認定的「Radix 定位用的那一個」(第 1 關判它;也拿來跟 Radix 自己量到的錨點比,見下方)。不判看不看得到時也要記
    const reference = positionRectOf(registry, family)
    anchorSize?.placedAt(reference)
    follow(anchor?.element ?? null)
    if (!enabled) { unmark(node); return }
    // 觸發鈕整個不見、浮層還開著:沒有東西可以指,收起來,焦點由關閉那一步接到它原來位置的下一站(keyboard-model-canonical.md「關了之後焦點去哪」)。
    // 只是藏起來(`Suspense` 重新載入、`<Activity>`)時觸發鈕也量不到,但它還在文件裡、等一下會放回來 → 不收。
    // 只叫一次;已經在收起的(選了「刪除」,那一列跟著不見)不叫:產品常在 `onOpenChange` 裡存檔、送出
    if (!anchor) {
      if (!held || held.isConnected) return
      held = null
      if (node.dataset.state !== "closed") settings().onAnchorGone?.()
      return
    }
    held = registry.anchor.current ?? registry.trigger.current
    const viewport = viewportOf(node)
    const position = reference ?? anchor.rect
    const hidden = outsidePaddedViewport(position, viewport, collisionPadding)
      || coverAnchorHidden(anchor.rect, viewport, anchor.element ? clipEdgesOf(anchor.element) : [])
    // 蓋回可見只限 DS 判的就是 Radix 定位用的那一個(檔頭「蓋回可見的前提」);Radix 的錨點量不到時讓它藏著,不畫在 (0, sideOffset)
    const lost = reference && radixAnchorLost(wrapper, reference)
    node.toggleAttribute(HIDDEN, hidden)
    node.toggleAttribute(SHOWN, !(hidden || lost) && wrapper?.style.visibility === "hidden")
  }
  // 掛原生的 capture:要在選單項目自己的 Enter 之前擋下
  const onKeyDown = (event: KeyboardEvent) => guardKeys?.(event, node, anchorOf(registry)?.element)
  node.addEventListener("keydown", onKeyDown, true)
  judge()
  const stop = watchPopper(node, judge)
  view?.addEventListener("scroll", judge, { capture: true, passive: true })
  return () => {
    node.removeEventListener("keydown", onKeyDown, true)
    follow(null)
    anchorSize?.stop()
    stop()
    view?.removeEventListener("scroll", judge, true)
  }
}

/**
 * Content 用:回傳要掛在內容根元素上的 callback ref。`enabled` = 這一刻交給 Radix 的 `hideWhenDetached`(關著 = 不判、拿掉記號);
 * `collisionPadding` = 交給 Radix 的同一個值(第 1 關扣它);`followSize` = 大小跟著觸發元素的浮層給 `followAnchorSize`;`guardKeys` = 焦點進得去的浮層給 `guardUnseenKeys`;`onAnchorGone` = 觸發鈕整個不見、或才剛打開就捲到看不到時收起自己,同樣是焦點進得去的才給。
 * Radix 的浮層內容每次重繪都重掛 ref(先 null 再節點;overlay-density.tsx `useTriggerRegionDensity` 同一段說明)—— 同一個節點不重掛觀察者;
 * 收到 null 之後節點已不在文件裡(真的卸載)才拆。
 */
export function useAnchorVisibility<T extends HTMLElement>(family: OverlayFamily, enabled: boolean, collisionPadding: CollisionPadding, followSize?: typeof followAnchorSize, guardKeys?: LayerKeyGuard, onAnchorGone?: (() => void) | null): (node: T | null) => void {
  const registry = useOverlayAnchorRegistry(family)
  const settingsRef = useLatest<Settings>({ enabled, collisionPadding, onAnchorGone })
  const watching = React.useRef<{ node: T; stop: () => void } | null>(null)
  React.useEffect(() => () => { watching.current?.stop(); watching.current = null }, [])
  // 開著的期間改成不判(例:PopoverContent 切到 coverAnchor)→ 當下拿掉記號,不等下一次捲動 / 定位
  useLayoutEffect(() => {
    const node = watching.current?.node
    if (node && !enabled) unmark(node)
  }, [enabled])
  return React.useCallback((node: T | null) => {
    if (!node) {
      queueMicrotask(() => {
        const w = watching.current
        if (w && !w.node.isConnected) { w.stop(); watching.current = null }
      })
      return
    }
    if (watching.current?.node === node) return
    watching.current?.stop()
    watching.current = registry ? { node, stop: watchAnchorVisibility(node, registry, family, () => settingsRef.current, followSize, guardKeys) } : null
  }, [registry, family, followSize, guardKeys, settingsRef])
}
