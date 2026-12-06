/**
 * @internal — 「錨定浮層的錨點看不看得到」由 DS 判的唯一實作(2026-12-07;BL-233 依賴升版回歸,新項待編號)。
 *
 * 規則(`components/Popover/popover.spec.md`「錨點不在畫面上」;判準 = `tokens/elevation/overlay-geometry.ts` `coverAnchorHidden`):
 * 錨點沒有版面(0×0)、整個在視窗外,或整個在某一層裁切祖先(那一軸 overflow 不是 visible)的可見範圍外 → 浮層藏起來、點不到;
 * **只露一小條也算看得到,不扣邊距**。
 *
 * ── 為什麼不全交給 Radix 的 `hideWhenDetached` ──────────────────────────────────────────
 * Radix 的判法隨版本變,而 DS `package.json` 是 ^ 範圍,範圍下緣與最新版都會被消費端裝到:
 * - `@radix-ui/react-popper` 1.2.8:只比視窗,扣 `collisionPadding`(<https://unpkg.com/@radix-ui/react-popper@1.2.8/dist/index.mjs> `hide` 那一段)。
 * - 1.4.1:沒指定 `collisionBoundary` 時改對「會裁切的祖先」判,一樣扣 `collisionPadding`
 *   (<https://unpkg.com/@radix-ui/react-popper@1.4.1/dist/index.mjs> 171–186 行)→ 錨點只露 6px(DS 的 collisionPadding 8)就被藏:
 *   DataTable 篩選面板在 420 寬時「Owner filter value」只露 6px 在橫向捲動區裡,人員選單 `visibility:hidden`、焦點卻已移進去。
 * 做法:Radix 照開 `hideWhenDetached`(錨點 0×0 時「錯位那一幀不畫」的保證留給它,`OVERLAY_HIDE_WHEN_DETACHED`),
 * DS 在 Radix 每次寫 popper 外殼樣式(定位 / 藏)之後、捲動與縮放視窗時,對真的錨點再判一次,結果寫在**內容根元素**:
 * `data-anchor-hidden`(DS 判看不到 → 藏)、`data-anchor-shown`(DS 判看得到但 Radix 藏了外殼 → 內容自己蓋回可見;
 * visibility / pointer-events 是繼承的,子元素寫回 visible / auto 就蓋得掉)。樣式 = `ANCHOR_VISIBILITY_CLASS`。
 * 外殼樣式由 React 在 commit 寫入,MutationObserver 的回呼在同一輪 microtask、畫面畫出來之前跑 —— 不會先閃一下 Radix 的結果。
 *
 * 不經這支的:蓋在錨點上的浮層(PopoverContent `coverAnchor`)—— 交給 Radix 的是虛擬矩形,DS 另在定位計算的那一刻判(`popover.tsx` `coverAwareAnchorOf`)。
 * 使用者:PopoverContent(不蓋上時)/ DropdownMenuContent / HoverCardContent / TooltipContent(四個都帶 `hideWhenDetached`)。
 */

import * as React from "react"
import { coverAnchorHidden, type OverlayClipEdges } from "@/design-system/tokens/elevation/overlay-geometry"
import { elementOfVirtual, useOverlayAnchorRegistry, type OverlayFamily } from "@/design-system/lib/overlay-density"

/** 內容根元素上的兩個記號的樣式(四個使用者的 className 都放這一串) */
export const ANCHOR_VISIBILITY_CLASS =
  "data-[anchor-hidden]:invisible data-[anchor-hidden]:pointer-events-none data-[anchor-shown]:visible data-[anchor-shown]:pointer-events-auto"

/**
 * 錨點的裁切祖先在各軸的可見範圍(給 `coverAnchorHidden`;同 floating-ui 找裁切祖先的走法,簡化成三條):
 * 那一軸 overflow 不是 visible 才算裁那一軸;絕對定位元素只被它的包含區塊(定位過的祖先)以上裁,中間的靜態祖先不算;
 * 固定定位之後不再往上(包含區塊是視窗,視窗另外判)。`body` / `html` 不算(它們的 overflow 交給視窗)。
 * (2026-12-03 BL-214 寫在 `popover.tsx`,2026-12-07 搬來這裡給四種錨定浮層共用,內容不變)
 */
export function clipEdgesOf(anchor: Element): OverlayClipEdges[] {
  const view = anchor.ownerDocument.defaultView
  if (!view) return []
  const edges: OverlayClipEdges[] = []
  let position = view.getComputedStyle(anchor).position
  for (let el = anchor.parentElement; el && position !== "fixed" && el !== el.ownerDocument.body && el !== el.ownerDocument.documentElement; el = el.parentElement) {
    const style = view.getComputedStyle(el)
    if (position === "absolute" && style.position === "static") continue
    position = style.position
    const clipX = style.overflowX !== "visible"
    const clipY = style.overflowY !== "visible"
    if (!clipX && !clipY) continue
    const r = el.getBoundingClientRect()
    edges.push({ ...(clipX ? { left: r.left, right: r.right } : null), ...(clipY ? { top: r.top, bottom: r.bottom } : null) })
  }
  return edges
}

type Registry = NonNullable<ReturnType<typeof useOverlayAnchorRegistry>>

/** Radix 定位用的那個錨點(Anchor → virtualRef → Trigger,同 overlay-density.tsx `regionSourceNode` 的先後):當下的矩形 + 真的元素 */
function anchorOf(registry: Registry): { rect: DOMRect; element: Element | null } | null {
  const anchor = registry.anchor.current
  if (anchor) return { rect: anchor.getBoundingClientRect(), element: anchor }
  const virtual = registry.virtualAnchor.current?.current as { getBoundingClientRect?: () => DOMRect } | null | undefined
  if (virtual && typeof virtual.getBoundingClientRect === "function") return { rect: virtual.getBoundingClientRect(), element: elementOfVirtual(virtual) }
  const trigger = registry.trigger.current
  return trigger ? { rect: trigger.getBoundingClientRect(), element: trigger } : null
}

const HIDDEN = "data-anchor-hidden"
const SHOWN = "data-anchor-shown"

function watchAnchorVisibility(node: HTMLElement, registry: Registry, enabled: () => boolean): () => void {
  const parent = node.parentElement
  const wrapper = parent?.hasAttribute("data-radix-popper-content-wrapper") ? parent : null
  const view = node.ownerDocument.defaultView
  const judge = () => {
    if (!enabled()) { node.removeAttribute(HIDDEN); node.removeAttribute(SHOWN); return }
    const anchor = anchorOf(registry)
    if (!anchor) return
    const root = node.ownerDocument.documentElement
    const hidden = coverAnchorHidden(anchor.rect, { width: root.clientWidth, height: root.clientHeight }, anchor.element ? clipEdgesOf(anchor.element) : [])
    node.toggleAttribute(HIDDEN, hidden)
    node.toggleAttribute(SHOWN, !hidden && wrapper?.style.visibility === "hidden")
  }
  judge()
  const observer = wrapper && typeof MutationObserver !== "undefined" ? new MutationObserver(judge) : null
  if (observer && wrapper) observer.observe(wrapper, { attributes: true, attributeFilter: ["style"] })
  view?.addEventListener("scroll", judge, { capture: true, passive: true })
  view?.addEventListener("resize", judge)
  return () => {
    observer?.disconnect()
    view?.removeEventListener("scroll", judge, { capture: true })
    view?.removeEventListener("resize", judge)
  }
}

/**
 * Content 用:回傳要掛在內容根元素上的 callback ref。`enabled` = 這一刻交給 Radix 的 `hideWhenDetached`(關著 = 不判、拿掉記號)。
 * Radix 的浮層內容每次重繪都重掛 ref(先 null 再節點;overlay-density.tsx `useTriggerRegionDensity` 同一段說明)—— 同一個節點不重掛觀察者;
 * 收到 null 之後節點已不在文件裡(真的卸載)才拆。
 */
export function useAnchorVisibility<T extends HTMLElement>(family: OverlayFamily, enabled: boolean): (node: T | null) => void {
  const registry = useOverlayAnchorRegistry(family)
  const enabledRef = React.useRef(enabled)
  enabledRef.current = enabled
  const watching = React.useRef<{ node: T; stop: () => void } | null>(null)
  React.useEffect(() => () => { watching.current?.stop(); watching.current = null }, [])
  // 開著的期間改成不判(例:PopoverContent 切到 coverAnchor)→ 當下拿掉記號,不等下一次捲動 / 定位
  React.useLayoutEffect(() => {
    const node = watching.current?.node
    if (node && !enabled) { node.removeAttribute(HIDDEN); node.removeAttribute(SHOWN) }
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
    watching.current = registry ? { node, stop: watchAnchorVisibility(node, registry, () => enabledRef.current) } : null
  }, [registry])
}
