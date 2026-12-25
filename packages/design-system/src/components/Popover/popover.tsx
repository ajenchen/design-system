import * as React from "react"
import * as PopoverPrimitive from "@radix-ui/react-popover"
import { X as XIcon } from "lucide-react"

import { cn } from "@/lib/utils"
import { useComposedRefs } from "@/design-system/lib/compose-refs"
import { INERT_SPREAD } from "@/design-system/lib/inert"
import { SurfaceHeader, SurfaceBody, SurfaceFooter, COMPACT_HEADER_SLOT, type SurfaceHeaderProps } from "@/design-system/patterns/overlay-surface/overlay-surface"
import { TruncatedText } from "@/design-system/patterns/element-anatomy/truncated-text"
import { Button } from "@/design-system/components/Button/button"
import { OVERLAY_SIDE_OFFSET, OVERLAY_COLLISION_PADDING, OVERLAY_HIDE_WHEN_DETACHED, OVERLAY_VIEWPORT_MAX_WIDTH, OVERLAY_AVAILABLE_HEIGHT, OVERLAY_COVER_AVAILABLE_HEIGHT, OVERLAY_COVER_PLACEMENT, OVERLAY_PREFERRED_PLACEMENT, capHeight, coverAnchorHidden, coverAnchorPosition } from "@/design-system/tokens/elevation/overlay-geometry"
import { overlayMotion } from "@/design-system/tokens/motion/overlay-motion"
import { withOverlayEscape } from "@/design-system/lib/overlay-escape"
import { useExitStartFocusReturn, useTriggerlessFocusReturn } from "@/design-system/lib/overlay-focus-return"
import { isHandingBackToastFocus } from "@/design-system/lib/toast-focus"
import { firstOpenFocusTarget } from "@/design-system/lib/focus-after-trigger"
import { useI18n } from "@/design-system/lib/i18n/i18n-context"
import { OverlayAnchorScope, elementOfVirtual, regionSourceNode, useOverlayAnchorRegistry, useRegisterOverlayNode, useRegisterVirtualAnchor, useTriggerRegionDensity } from "@/design-system/lib/overlay-density"
import { isInChildLayer, useOverlayLayer } from "@/design-system/lib/overlay-nesting"
import { isOverlayDeaf, noteOverlayMounted, pointerDownOutsideEvent } from "@/design-system/lib/overlay-early-press"
import { ANCHOR_VISIBILITY_CLASS, clipEdgesOf, placementReferenceOf, useAnchorVisibility } from "@/design-system/lib/overlay-anchor-visibility"
import { FieldMenuAlignContext, useOverlayPlacement } from "@/design-system/lib/overlay-placement"
import { createOverlayPortal } from "@/design-system/lib/overlay-portal"
import { FieldSurfaceSizeBoundary, FieldSurfaceSizeProvider } from "@/design-system/components/Field/field-context"
import type { FieldSize } from "@/design-system/components/Field/field-context"
import { dsDevWarn } from '@/design-system/lib/dev-warnings'

/**
 * Popover — Radix Popover + 設計系統 token
 *
 * ── 視覺 ──
 * 與 Dialog 對齊：bg-surface-raised / rounded-lg / border-border / elevation-200。
 * layout-space 鎖 md（輕量浮層 header py-tight 保持精簡）；ui-size 跟觸發點那一區（內部控件對齊觸發點；2026-06-15 起不鎖、
 * 2026-11-11 起從「跟整頁」改成「跟觸發點」—— user「浮層密度:跟按鈕」,lib/overlay-density.tsx）。
 *
 * ── 結構 ──
 * PopoverContent：外殼（bg / border / radius / shadow / density），無內距。
 * PopoverHeader / PopoverBody / PopoverFooter：消費 overlay-surface pattern
 * 共用的 SurfaceHeader / SurfaceBody / SurfaceFooter primitives(padding SSOT)。
 *
 * ── Header dismiss X(2026-04-20 決策) ──
 * 所有 PopoverHeader 一律附右上 X 按鈕(對齊 Dialog 的 canonical)。Popover 雖是
 * non-modal + click-outside-to-close,但有 header 的 Popover 通常結構化程度高
 * (title / 多區塊),明確的「關閉」入口讓使用者更易退出。無 header 的簡單 Popover
 * 不加 X(click-outside / Esc 即可)。
 */

// 觸發點 / 錨點節點登記處(lib/overlay-density.tsx;Popover 自己一個 context,不與 Tooltip 等其他浮層共用):
// Root 開登記處、Trigger 與 Anchor 把節點登記進來。
// 兩個用途:(1) 密度跟觸發點 —— Content 從錨點(沒有就觸發點)那一區讀兩軸檔位(density.spec.md「浮層跟觸發點」);
// (2) 焦點歸還(2026-10-21,r1b fields N1)—— PopoverContent 在關閉的那一刻就要做 Radix 卸載時才做的「還給觸發點」
// (lib/overlay-focus-return.ts useExitStartFocusReturn),Radix 的 context 不外露。Root / Trigger / Anchor 的 props 與行為原樣轉給 Radix。
// 為什麼一定要「Popover 自己一個」:DatePicker 單日模式是 <Popover><Tooltip><PopoverTrigger>,共用時 PopoverTrigger 會被
// 中間那層 Tooltip 的登記處接走 → 焦點歸還拿到 null → Esc 收起後 Tab 掉到 body(2026-11-12 修;lib/overlay-density.tsx 檔頭)。
//
// 開關狀態由這一層持有(2026-12-05,BL-261):PopoverContent 要能在新版 Radix 弄丟「點外面關閉」時自己關(見下方 useDroppedOutsidePress),
// Radix 的 Popover 狀態不外露。對外行為照 Radix 自己的 useControllableState(@radix-ui/react-use-controllable-state 1.2.2):
// 傳了 open → 受控,照轉 onOpenChange;沒傳 → 這裡記,onOpenChange 等畫完才通知(同它的 useUncontrolledState 用 useEffect 通知)。
const PopoverDismissContext = React.createContext<(() => void) | null>(null)

const Popover = ({ children, open: openProp, defaultOpen, onOpenChange, ...props }: React.ComponentProps<typeof PopoverPrimitive.Root>) => {
  const [uncontrolledOpen, setUncontrolledOpen] = React.useState(defaultOpen ?? false)
  const controlled = openProp !== undefined
  const open = controlled ? openProp : uncontrolledOpen
  const latest = React.useRef({ controlled, open, onOpenChange })
  latest.current = { controlled, open, onOpenChange }
  const notified = React.useRef(uncontrolledOpen)
  React.useEffect(() => {
    if (controlled || notified.current === uncontrolledOpen) return
    notified.current = uncontrolledOpen
    latest.current.onOpenChange?.(uncontrolledOpen)
  })
  // Radix 只在值真的變了才呼叫這支(受控分支的 `value !== prop`)
  const handleOpenChange = React.useCallback((next: boolean) => {
    if (latest.current.controlled) latest.current.onOpenChange?.(next)
    else setUncontrolledOpen(next)
  }, [])
  const dismiss = React.useCallback(() => { if (latest.current.open) handleOpenChange(false) }, [handleOpenChange])
  return (
    <PopoverPrimitive.Root {...props} open={open} onOpenChange={handleOpenChange}>
      <PopoverDismissContext.Provider value={dismiss}>
        <OverlayAnchorScope family="popover">{children}</OverlayAnchorScope>
      </PopoverDismissContext.Provider>
    </PopoverPrimitive.Root>
  )
}
Popover.displayName = "Popover"

/**
 * 點外面關閉:補回新版 Radix 弄丟的那一下(2026-12-05,BL-261;閘 `scripts/gates/browser/inner-click-outside-dismiss-invariant.mjs` 的 A-delete;
 * 拿掉本段的突變 `popover-dropped-press-unguarded` 只在「延到 click 才判點外」的樹上紅。A-rename 自 2026-12-13 起沒有這個洞,原因見該閘檔頭)。
 *
 * 為什麼:Radix popover 1.3 起點外關閉延到 click 才判(`deferPointerDownOutside: true`,@radix-ui/react-dismissable-layer 1.2 的
 * `handleClickRef`)。同一下點擊在 click 冒泡到 document 之前就同步掛上一個蓋全頁的層(例:AgentPanel 歷史列的刪除鈕開刪除對話框),
 * 這一層「接不接受外面的指標事件」(`isPointerEventsEnabled`)由是變否;dismissable-layer 1.2.2 監聽點外的 effect 依賴它而重跑,
 * 清理時把等著 click 的那一筆丟掉 → 這一層永遠不關。實證:在 1.2.2 dist 插記錄點,click 捕獲之後、冒泡之前 effect 清理時那一筆仍在。
 * 鎖檔的 1.1.11 那個 effect 不依賴這個值,而且在按下那一刻就判完,沒有這個洞。
 *
 * 只補「弄丟」的那一種,其餘照 Radix:按下那一刻這一層接受外面的指標事件、按在這一層外(DOM 外、元件樹外、不是觸發點)、
 * 這一下的 click 走到 window(沒被擋下)而且 Radix 自己的 setTimeout 0 也跑完時,Radix 沒為這一下呼叫過 onInteractOutside、
 * 這一層還開著、而且已經變成不接受外面的指標事件(= 那個 effect 重跑的條件)→ 交給 `onDropped` 照 Radix 本來的順序處理。
 * Radix 有判(不論 consumer 擋不擋)、或那個 effect 沒重跑,一律不動。
 *
 * 第二種弄丟(BL-305):浮層剛掛上、Radix 還沒開始聽時就按在外面(原因與範圍住 lib/overlay-early-press.ts)→ 同樣在 click 時補,
 * 不看「變成不接受指標事件」那一條。
 */
function useDroppedOutsidePress(triggerRef: React.RefObject<HTMLElement | null> | null, onDropped: (press: PointerEvent) => void) {
  const pressRef = React.useRef<{ event: PointerEvent; enabled: boolean; early: boolean; insideTree: boolean; handled: boolean } | null>(null)
  const latest = React.useRef({ triggerRef, onDropped })
  latest.current = { triggerRef, onDropped }
  const release = React.useRef<(() => void) | null>(null)
  /** 掛在內容根元素上:掛上時開始聽、卸載時停(關著的 Popover 不在 document 上掛監聽) */
  const attach = React.useCallback((node: HTMLElement | null) => {
    release.current?.()
    release.current = null
    if (!node) return
    const doc = node.ownerDocument
    const win = doc.defaultView
    if (!win) return
    noteOverlayMounted(node)
    const timers = new Set<number>()
    const onPointerDown = (event: PointerEvent) => {
      // 按下那一刻這一層接不接受外面的指標事件:Radix 寫在這一層的 style.pointerEvents(上面有蓋全頁的層 = none)
      pressRef.current = { event, enabled: node.style.pointerEvents !== "none", early: isOverlayDeaf(node), insideTree: false, handled: false }
    }
    const onClick = () => {
      const press = pressRef.current
      if (!press) return
      // 排在 Radix 自己於 click 捕獲時排的 setTimeout 0 之後
      const id = win.setTimeout(() => {
        timers.delete(id)
        if (pressRef.current !== press) return
        pressRef.current = null
        const target = press.event.target
        // 剛掛上的那一刻這一層還沒登記進 Radix 的層疊,在 Dialog / Sheet 裡它自己也暫時是 none(不是上面有蓋全頁的層)→ 不看
        if (press.handled || press.insideTree || (!press.enabled && !press.early) || press.event.button !== 0) return
        if (!node.isConnected || node.getAttribute("data-state") !== "open" || (!press.early && node.style.pointerEvents !== "none")) return
        if (!(target instanceof Node) || node.contains(target) || latest.current.triggerRef?.current?.contains(target)) return
        latest.current.onDropped(press.event)
      }, 0)
      timers.add(id)
    }
    doc.addEventListener("pointerdown", onPointerDown, true)
    win.addEventListener("click", onClick)
    release.current = () => {
      doc.removeEventListener("pointerdown", onPointerDown, true)
      win.removeEventListener("click", onClick)
      for (const id of timers) win.clearTimeout(id)
      pressRef.current = null
    }
  }, [])
  return {
    attach,
    /** 元件樹裡的按下(含畫在 Portal 裡的子孫)—— 同 Radix 的 `isPointerInsideReactTreeRef` */
    onPointerDownCapture: React.useCallback(() => { if (pressRef.current) pressRef.current.insideTree = true }, []),
    /** Radix 為這一下呼叫了 onInteractOutside(它沒弄丟) */
    noteHandled: React.useCallback((event: Event) => { if (pressRef.current?.event === event) pressRef.current.handled = true }, []),
  }
}

const PopoverTrigger = React.forwardRef<
  React.ElementRef<typeof PopoverPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof PopoverPrimitive.Trigger>
>((props, ref) => {
  const composedRef = useRegisterOverlayNode("popover", "trigger", ref)
  return <PopoverPrimitive.Trigger ref={composedRef} {...props} />
})
PopoverTrigger.displayName = PopoverPrimitive.Trigger.displayName

const PopoverPortal = createOverlayPortal(PopoverPrimitive.Portal)

// ── 蓋在錨點上(PopoverContent `coverAnchor`;2026-11-24,總帳 Q2b(定))──
// Radix 只會把浮層貼在錨點某一側(side + align;floating-ui 的 offset / shift / flip),沒有「浮層中心 = 錨點中心」這種擺法。
// 做法(POC 2026-11-24:6 種錨點位置 × 3 種內容高,18 / 18 中心與推回量誤差 0px;改用 Radix 預設的對照組 0 / 18):
// consumer 給的 virtualRef 不直接交給 Radix,交的是包過一層的虛擬錨點 —— floating-ui 每次算位置都呼叫它的
// getBoundingClientRect(開啟、捲動、縮放視窗、浮層自己長高都會重算,`autoUpdate` 有觀察浮層尺寸):
//   - 這一組的內容沒開 coverAnchor → 原樣回錨點的矩形(畫面與改前相同);
//   - 開了 → 用「錨點當下的矩形 + 內容當下的尺寸 + 視窗」算出浮層左上角(`coverAnchorPosition`),回一個高 0 的矩形,
//     PopoverContent 同時改成 side=bottom / align=start / 間距 0 / 不由 Radix 推回 —— 浮層左上角就落在算好的位置。
//   - 錨點看不到(沒有版面 / 整個在視窗外 / 整個被捲動區等裁切祖先裁掉;`coverAnchorHidden`)→ 浮層藏起來(內容掛 `data-cover-anchor-hidden`),
//     不把浮層推回畫面上一個看不到錨點的地方(同 overlay-geometry.ts OVERLAY_HIDE_WHEN_DETACHED:沒有版面時量到的數字不代表任何事)。
//     **由 DS 對真的錨點判,不交給 Radix 的 hideWhenDetached**(2026-12-03 BL-214,下游回報 ws-1203-1):交給 Radix 的是上面那個高 0 的虛擬矩形,
//     `@radix-ui/react-popper` 1.4.0 起 hide 改對裁切祖先判定(1.2.8 只比視窗)→ 浮層上緣高過捲動區頂端就被當成錨點看不到 —— 月曆第一週「+N」清單開了卻 visibility:hidden。
// contextElement = 錨點真正的元素:floating-ui 用它找捲動祖先、裁切範圍(Floating UI「virtual elements」https://floating-ui.com/docs/virtual-elements )。
//
// **換錨點 = 換一個包裝物件**(2026-11-24 審查必修):Radix 只在 virtualRef.current 換了物件時才通知「錨點變了」、floating-ui 才換參考元素
// 並重算位置(@radix-ui/react-popper 1.4.3 dist/index.mjs:73-82 PopperAnchor 的 useEffect(沒有依賴陣列、沒有清理):
// `anchorRef.current = virtualRef.current`,與上一次不同才 `onAnchorChange`)。所以交給 Radix 的 ref 的 current 是 getter:consumer 的 current
// 是同一個東西 → 回同一個包裝;換成另一個 → 回一個綁定新錨點的新包裝;null → null。
// 只交一個永遠不變的包裝時:浮層還掛著(收起動畫中又被打開、或一直開著)consumer 改指另一個元素,Radix 不重算 → 浮層停在舊錨點、內容卻是新的
// (Calendar 示範殼開著時點另一個事件;閘 scripts/gates/browser/overlay-cover-anchor-invariant.mjs M 列,對照突變 = 那個寫法)。
//
// **重新接上 = 也換一個包裝**(2026-12-18,BL-665,workspace 回報:React 19 開發模式下,同一組有 PopoverAnchor virtualRef 又有 PopoverTrigger
// 的 Popover 開在視窗左上角 translate(0px, 8px))。同一組有 Trigger 時,Radix 的錨點會被 Trigger 外層蓋掉:
//   ① 第一次畫時 hasCustomAnchor 還是 false(@radix-ui/react-popover 1.3.4 dist/index.mjs:47),Trigger 外面包一層 PopperAnchor asChild(popover 1.3.4 dist/index.mjs:113),
//     它的 callback ref 掛上就 `onAnchorChange(按鈕)`(react-popper 1.4.3 dist/index.mjs:62-70);
//   ② 同一次提交的 effect 階段,虛擬錨點的 effect 把錨點換回虛擬的(react-popper 1.4.3 dist/index.mjs:73-82),Radix PopoverAnchor 的 effect 把 hasCustomAnchor 翻成 true(popover :86-89);
//   ③ effect 被「拔掉再接上」時 —— React 19 StrictMode 掛載重放(拔掉再掛回 ref、再跑一次 effect)、React 19 `<Activity>` 由藏到顯 ——
//     Trigger 外層的 ref 再掛一次、錨點又變回按鈕;虛擬錨點的 effect 重跑時看到 current 與上次同一個物件 → 不通知;
//   ④ 下一次畫 hasCustomAnchor = true,Trigger 不再包 PopperAnchor、元素型別變了、按鈕重掛 —— Radix 的錨點停在已經脫離文件的第一顆按鈕,
//     量出來全是 0 → 浮層定位在 (0, sideOffset)。(React 18 的 StrictMode 重放只重跑 effect、不重掛 ref,第 ③ 步不發生,所以 DS 鎖檔的 React 18 量不到。)
// 修法:這一層的 layout effect 每次接上(第一次掛上、StrictMode 重放、Activity 由藏到顯)把「接上次數」加一,getter 看到次數變了就回一個新包裝
// (同一個錨點)。layout effect 一律在同一輪的 effect 之前跑(重放與由藏到顯也是:先全部 layout、再全部 effect),所以 Radix 那支 effect 重跑時
// 拿到的是新物件 → 照它自己的規則 `onAnchorChange(虛擬錨點)`,蓋回 ③ 被 Trigger 外層改掉的錨點。第一次掛上時 Radix 還沒讀過,次數加一不多通知一次;
// 一般重畫次數不變、回同一個包裝 —— 正式建置(沒有重放、沒有 Activity)Radix 看到的「換了沒」與改前逐次相同。
// 閘:scripts/gates/browser/overlay-placement-invariant.mjs A 列(React 19 開發版 StrictMode / Activity,量浮層貼在虛擬錨點旁),對照突變 = 拿掉次數。
type CoverAwareAnchor = { getBoundingClientRect: () => DOMRect; readonly contextElement: Element | undefined }
type MeasurableSource = { getBoundingClientRect?: () => DOMRect }

function coverAwareAnchorOf(source: MeasurableSource, coverContent: () => HTMLElement | null | undefined): CoverAwareAnchor {
  return {
    get contextElement() { return elementOfVirtual(source) ?? undefined },
    getBoundingClientRect() {
      const rect = source.getBoundingClientRect?.() ?? new DOMRect()
      const content = coverContent()
      if (!content?.isConnected) return rect
      const root = content.ownerDocument.documentElement
      const viewport = { width: root.clientWidth, height: root.clientHeight }
      // 錨點本身看不看得到(不是虛擬矩形;見上方「蓋在錨點上」)。每次定位都重判:捲動、縮放視窗時定位引擎會再問一次
      const element = elementOfVirtual(source)
      const detached = coverAnchorHidden(rect, viewport, element ? clipEdgesOf(element) : [])
      content.toggleAttribute("data-cover-anchor-hidden", detached)
      if (detached) return rect
      const { x, y } = coverAnchorPosition(rect, { width: content.offsetWidth, height: content.offsetHeight }, viewport)
      return new DOMRect(x, y, rect.width, 0)
    },
  }
}

function useCoverAwareAnchor(virtualRef: React.RefObject<unknown> | undefined, registry: ReturnType<typeof useOverlayAnchorRegistry>) {
  const latest = React.useRef(virtualRef)
  latest.current = virtualRef
  const latestRegistry = React.useRef(registry)
  latestRegistry.current = registry
  // 接上次數(見上方「重新接上 = 也換一個包裝」):每次接上加一,Radix 的 effect 重跑時拿到新包裝、重新交一次錨點
  const connection = React.useRef(0)
  React.useLayoutEffect(() => {
    connection.current += 1
  }, [])
  const handle = React.useRef<{ readonly current: CoverAwareAnchor | null } | null>(null)
  if (!handle.current) {
    let source: MeasurableSource | null = null
    let wrappedAt = 0
    let wrapped: CoverAwareAnchor | null = null
    handle.current = {
      get current() {
        const next = (latest.current?.current ?? null) as MeasurableSource | null
        if (next !== source || wrappedAt !== connection.current) {
          source = next
          wrappedAt = connection.current
          wrapped = next ? coverAwareAnchorOf(next, () => latestRegistry.current?.coverContent.current) : null
        }
        return wrapped
      },
    }
  }
  return virtualRef ? handle.current : undefined
}

// ── 元素錨點交回自己(2026-12-19,BL-667)──
// 元素 `<PopoverAnchor asChild>` 寫在 `<PopoverTrigger>` 前面時,`@radix-ui/react-popper` 1.4.3 / 1.5.0(DS 鎖檔的 popover 1.3.4、範圍內的 1.4.0)上
// Radix 的錨點停在已脫離的舊觸發鈕,任何 React 版本(含正式建置)都是:
//   ① 第一次畫時 hasCustomAnchor 還是 false,Trigger 外面包一層 PopperAnchor asChild(popover 1.3.4 dist/index.mjs:113);子樹的 ref 依序接上 ——
//     元素錨點的 callback ref 先 `onAnchorChange(元素)`,Trigger 外層後接上、蓋成按鈕(react-popper 1.4.3 dist/index.mjs:62-70);
//   ② effect 階段 Radix PopoverAnchor 把 hasCustomAnchor 翻成 true(popover :86-89);
//   ③ 下一次畫 Trigger 拿掉外層、按鈕重掛 —— 元素錨點的節點沒換、callback ref 不再接一次,PopperAnchor 的 effect 也只在有 virtualRef 時才交回
//     (1.4.3 dist/index.mjs:73-82;1.5.1 起才每次重畫交回 `virtualRef?.current || ref.current`)→ 錨點停在已脫離的第一顆按鈕(量成 0×0)。
// 修法:元素錨點每次接上(第一次掛上、StrictMode 重放、Activity 由藏到顯)之後的 effect 把「交回次數」加一,交給 Radix 的 ref 換一個 callback ——
// React 拔掉舊的、接上新的,Radix PopperAnchor 的 callback ref 再接一次 → `onAnchorChange(元素)`。子元件的 effect 先跑,所以 hasCustomAnchor 翻成 true
// 與交回次數加一落在同一次重畫:Trigger 拿掉外層(舊外層拔掉時只清自己的 ref、不通知)在 commit 的變更階段,元素錨點重新接上在其後的版面階段 →
// 錨點是元素。交回的是同一個節點,Radix 的 setState 值沒變、不多畫;不寫 Trigger 的(DatePicker 區間)只多一次重畫、錨點不變。
// virtualRef 模式不經這裡(Radix 不畫元素,交錨走上方「重新接上 = 也換一個包裝」)。
// 閘:scripts/gates/browser/overlay-placement-invariant.mjs A-anchor-element-before-trigger(元素錨點寫在 Trigger 前面,鎖檔與範圍內最新依賴都要貼錨點),
// 對照突變 = 拿掉交回次數。
function useElementAnchorHandOff<T>(ref: (node: T | null) => void, enabled: boolean) {
  const [round, setRound] = React.useState(0)
  React.useEffect(() => {
    if (enabled) setRound((n) => n + 1)
  }, [enabled])
  // round 只用來換 callback 的身分(換了 React 才拔掉再接上這個 ref);內容與 ref 相同
  // eslint-disable-next-line react-hooks/exhaustive-deps -- 2026-12-20 複查:round 只用來換 callback 的身分(上一行),不是讀到的值,理由成立
  return React.useCallback((node: T | null) => ref(node), [ref, round])
}

// 整段標 `@__PURE__`(= 沒有副作用):只有自己指定錨點的浮層用得到它;不標的話打包工具不敢丟,每個用到 Popover 的元件(Combobox …)都白帶
// 這一段與它的三支錨點 hook(gzip 後約 0.7 kB)。同 tokens/elevation/overlay-geometry.ts 的 `listCaps`。
const PopoverAnchor = /* @__PURE__ */ (() => {
  const Anchor = React.forwardRef<
    React.ElementRef<typeof PopoverPrimitive.Anchor>,
    React.ComponentPropsWithoutRef<typeof PopoverPrimitive.Anchor>
  >(({ virtualRef, ...props }, ref) => {
    const composedRef = useRegisterOverlayNode("popover", "anchor", ref)
    // 元素錨點:每次接上之後再交一次給 Radix(見上方「元素錨點交回自己」)
    const handedRef = useElementAnchorHandOff(composedRef, !virtualRef)
    // virtualRef 時 Radix 不畫元素(callback ref 拿不到節點)→ 登記 ref 本身,密度改從它指到的元素那一區讀
    useRegisterVirtualAnchor("popover", virtualRef)
    // 交給 Radix 的是包過一層的虛擬錨點(見上方「蓋在錨點上」;consumer 換錨點 = 換一個包裝,Radix 才會重算);沒開 coverAnchor 時它原樣回 virtualRef 指到的那個東西的矩形
    const radixVirtualRef = useCoverAwareAnchor(virtualRef, useOverlayAnchorRegistry("popover"))
    return <PopoverPrimitive.Anchor ref={handedRef} {...props} virtualRef={radixVirtualRef as React.ComponentPropsWithoutRef<typeof PopoverPrimitive.Anchor>["virtualRef"]} />
  })
  Anchor.displayName = PopoverPrimitive.Anchor.displayName
  return Anchor
})()
const PopoverClose = PopoverPrimitive.Close

// AutoFocus canonical(對齊 Dialog / Sheet)—
// 開啟時 focus 落在 body 第一個有意義互動元素,避免 focus 到 close X 觸發 tooltip leak。
// 兩段查詢對齊 dialog.tsx handleOpenAutoFocus(2026-07-05 修):舊版單一混合清單按 DOM 序取
// 第一 match,header 內互動元素(非 data-dismiss)會搶走 body 首元素焦點,且 bare 段漏 select。
// 改為:先 body-scoped 查詢,查無才退 bare 全域清單(保留 naked popover — consumer 不用
// PopoverBody 自管結構 — 的 fallback 意圖;頁尾按鈕也在這一步的範圍裡),最後 content 容器。
// 比對只住 lib/focus-after-trigger.ts `firstOpenFocusTarget`(Dialog / Sheet 同一支):排除停用(含 `aria-disabled="true"`,2026-10-01:忙碌 / 握著焦點時
// 被停用的 Button 不轉原生 disabled)與不在 Tab 路上的(2026-12-04 前自寫選擇器,Select 的表單鏡像輸入框 aria-hidden + tabindex=-1 會被選中,b160 審查 N9)。
const handlePopoverOpenAutoFocus = (e: Event) => {
  e.preventDefault()
  const content = e.currentTarget as HTMLElement
  const firstBodyTarget = firstOpenFocusTarget(content, '[data-popover-body]')
  const firstBareTarget = firstOpenFocusTarget(content, null)
  ;(firstBodyTarget ?? firstBareTarget ?? content).focus({ preventScroll: true })
}

// ── PopoverTitle → aria-labelledby 自動接線(2026-07-05,照 Radix Dialog Title 機制補 DS 層)──
// Radix Popover 的 content 有 role="dialog",但沒有 Radix Dialog Title 式的自動 accessible name
// 接線 → 一般 Popover 預設無 accessible name。DS 層以 context 補同機制:PopoverContent 以 useId
// 建 titleId 供給 children;PopoverTitle 掛載時註冊,PopoverContent 偵測到有 title 註冊才設
// aria-labelledby。Consumer 自傳 aria-label / aria-labelledby 一律優先。PopoverTitle 亦被
// DataTable sort / filter panel 等非 PopoverContent 場景裸用(raw SurfaceHeader chrome)—
// context 為 null 時全部 no-op,行為與舊版一致。
interface PopoverTitleContextValue {
  titleId: string
  onTitleMount: () => void
  onTitleUnmount: () => void
}

const PopoverTitleContext = React.createContext<PopoverTitleContextValue | null>(null)

// asChild Omit(BL-705;同 DialogContent):子固定是 DS 的區域 provider,傳了合併到的是內部包裝、不是使用端元素
interface PopoverContentProps extends Omit<React.ComponentPropsWithoutRef<typeof PopoverPrimitive.Content>, 'asChild'> {
  /**
   * 浮層寬(2026-11-15;`ds-canonical/references/props-naming.md`「尺寸參數」= user「尺寸:甲」)。不傳 = 預設 18rem(`w-72`,畫面不變)。
   * - 數字 = px 固定寬,夾在視窗內(`OVERLAY_VIEWPORT_MAX_WIDTH`,左右各留 1rem)—— 視窗再窄也不超出畫面;
   * - `'hug'` = 跟內容(裡面的面板自己決定寬,例:表格三個工具面板 `DataTableSortManager` / `DataTableFilterPanel` / 指定了 `width` 的 `DataTableColumnVisibilityPanel`)。
   * 2026-11-15 前只能用 `className="w-80"` / `"w-auto"` 改(沒有型別;className 仍可用,但改寬走這個參數)。
   */
  width?: number | 'hug'
  /**
   * 最小寬(px;2026-12-02,BL-198;名字與「只能把下限往上拉」的契約同 `DropdownMenuContent` / `SelectMenu` 的 `minWidth`,
   * `ds-canonical/references/props-naming.md`「尺寸參數」)。跟 `width="hug"` 一起用 = 跟內容、但至少這麼寬 ——
   * 浮層的 body 是一份選單列時,照選單的下限給 240(= SelectMenu 預設下限 15rem,`../SelectMenu/select-menu.spec.md`「視覺 vs 語意」)。
   * 夾在視窗內(`OVERLAY_VIEWPORT_MAX_WIDTH`);視窗比下限還窄時下限優先(CSS min-width 勝 max-width,同 SelectMenu)。
   */
  minWidth?: number
  /**
   * 最大高度 —— **只能選更矮的上限**(2026-11-24;契約同 `DialogContent` 的 `maxHeight`)。預設上限 = 觸發點那一側的可用高
   * (Radix 算到碰撞邊界、已扣 collisionPadding;`OVERLAY_AVAILABLE_HEIGHT`);傳值時取 `min(可用高, 此值)`,傳再大也不會超出視窗。
   * 數字 = px;字串照原樣(`60svh` / `calc(100svh - 120px)`)。公式住 `tokens/elevation/overlay-geometry.ts` 的 `capHeight`。
   */
  maxHeight?: number | string
  /**
   * 蓋在錨點上(2026-11-24;「展開型」,`popover.spec.md`「蓋在錨點上(展開型)」):浮層中心 = 錨點中心(水平 + 垂直),
   * 碰到視窗邊推回、離邊 `collisionPadding` 8(`tokens/elevation/overlay-geometry.ts` `coverAnchorPosition`);
   * 高度上限的可用高改成「視窗高 − 上下各 8」(`OVERLAY_COVER_AVAILABLE_HEIGHT`),`maxHeight` 照樣只能往更矮調。
   * 錨點要用 `<PopoverAnchor virtualRef>` 給(例:月曆的那一格);開著時 `side` / `align` / `sideOffset` / `alignOffset` /
   * `avoidCollisions` / `collisionPadding` 不作用(位置由錨點與視窗決定)。用途:點格子裡的「+N」展開當天全部事件。
   */
  coverAnchor?: boolean
}


/**
 * Popover 外殼的 class —— PopoverContent 與 PopoverSurface 消費同一份(2026-12-01 抽出,BL-120;畫面不變)。
 * 只放兩者共用的部分:底色 / 邊框 / 圓角 / 陰影 / 層級 / 版面鏈 / 進出場動畫;從哪一側滑進來、從哪裡縮放(Radix 定位才有)留在 PopoverContent。
 */
const POPOVER_SURFACE_CLASS = [
  // @focus-suppress E — E 浮層程式落點;承擔者:浮層開啟時的程式落點;內部控件各自有指示
  "z-50 w-72 rounded-lg border border-border bg-surface-raised text-foreground shadow-[var(--elevation-200)] outline-none",
  // 2026-05-04 viewport-aware 高度上限(從 ProfileCard 升 DS-wide):header/footer 永遠 in-viewport,body 壓縮 scroll。
  // 上限本身寫在各自的 style.maxHeight(2026-11-24 起讀 overlay-geometry 的 capHeight;class 讀不到 TS 常數)
  // 2026-05-05 audit dim 35 補:加 `min-h-0` 完成 M25 chain invariant(flex item default min-h: auto 阻 shrink)
  "flex flex-col overflow-hidden min-h-0",
  // 內圓角(圓角 − 1px 邊框):給了它,內文的焦點框才疊在捲動內容上面再畫一次,並照它裁角、不凸出外殼(styles/base.css focus-ring-inset-over-scroll)
  "[--surface-inner-radius:calc(var(--radius-lg)-1px)]",
  overlayMotion,
  // 何時播 / 收尾 / 減少動態由 overlayMotion 負責(tokens/motion/overlay-motion.ts);這裡只寫幾何
  "data-[state=closed]:fade-out-0 not-data-[state=closed]:fade-in-0 data-[state=closed]:zoom-out-95 not-data-[state=closed]:zoom-in-95",
]

const PopoverContent = React.forwardRef<
  React.ElementRef<typeof PopoverPrimitive.Content>,
  PopoverContentProps
>(({ className, style, width, minWidth, maxHeight, coverAnchor = false, side = OVERLAY_PREFERRED_PLACEMENT.popover.side, align = OVERLAY_PREFERRED_PLACEMENT.popover.align, sideOffset = OVERLAY_SIDE_OFFSET, avoidCollisions = true, collisionPadding = OVERLAY_COLLISION_PADDING, hideWhenDetached = OVERLAY_HIDE_WHEN_DETACHED, onOpenAutoFocus, onCloseAutoFocus, onInteractOutside, onPointerDownOutside, onPointerDownCapture, onEscapeKeyDown, "aria-label": ariaLabel, "aria-labelledby": ariaLabelledBy, children, ...props }, ref) => {
  const titleId = React.useId()
  const [hasTitle, setHasTitle] = React.useState(false)
  const titleContext = React.useMemo<PopoverTitleContextValue>(
    () => ({ titleId, onTitleMount: () => setHasTitle(true), onTitleUnmount: () => setHasTitle(false) }),
    [titleId],
  )
  // Esc 守門要知道「焦點所在的控件在不在這一層裡面」(lib/overlay-escape.ts withOverlayEscape):內容節點走內部 ref,再合進 forwarded ref
  const contentRef = React.useRef<HTMLDivElement | null>(null)
  // 收起動畫不延後焦點歸還(lib/overlay-focus-return.ts useExitStartFocusReturn;2026-10-21 r1b fields N1):關閉的那一刻就跑 consumer 的 onCloseAutoFocus,沒被擋再走 Radix 非 modal 的預設 —— 沒互動過外面就還給觸發點(@radix-ui/react-popover 1.1.15 dist/index.mjs PopoverContentNonModal 的 onCloseAutoFocus / onInteractOutside,這裡照抄同一個判斷)。
  // 沒有 PopoverTrigger(PopoverAnchor 定位、普通按鈕 / 受控 open 開的)時 Radix 沒東西可還、焦點掉到 body → 開啟時記下開啟者、關閉時還(2026-11-27 H20,與 Dialog 同一支 useTriggerlessFocusReturn;非 modal:指標按在外面收起不搶;有觸發點照舊不經它;keyboard-model-canonical.md「關了之後焦點去哪」)
  const focusReturn = useTriggerlessFocusReturn(false)
  const anchorRegistry = useOverlayAnchorRegistry("popover")
  const triggerNodeRef = anchorRegistry?.trigger ?? null
  const interactedOutsideRef = React.useRef(false)
  const resolvedOpenAutoFocus = onOpenAutoFocus ?? handlePopoverOpenAutoFocus
  const exitFocus = useExitStartFocusReturn({
    onCloseAutoFocus: (e: Event) => { onCloseAutoFocus?.(e); if (!triggerNodeRef?.current) focusReturn.onCloseAutoFocus(e) },
    onOpenAutoFocus: resolvedOpenAutoFocus,
    radixDefault: () => {
      if (!interactedOutsideRef.current) triggerNodeRef?.current?.focus()
      interactedOutsideRef.current = false
    },
  })
  const attachExitFocus = exitFocus.ref
  // 這一層登記進浮層疊(lib/overlay-nesting.ts):錨點在這一層裡、比這一層晚開的另一層 = 從這一層開出來的,點它不關這一層(下方 onInteractOutside)
  const attachLayer = useOverlayLayer<HTMLDivElement>(() => regionSourceNode(anchorRegistry))
  // 與 Radix 同一個判準記「互動過外面」:consumer 沒擋 = 記(Radix 自己的那一份不外露)
  // 從這一層開出來的那一層(錨點在這一層裡、比這一層晚開;lib/overlay-nesting.ts)不算外面 —— 同 Radix 對元件樹裡的子孫,不轉呼叫 consumer
  const handleInteractOutside: NonNullable<PopoverContentProps["onInteractOutside"]> = (e) => {
    droppedPress.noteHandled(e.detail.originalEvent)
    if (isInChildLayer(contentRef.current, e.detail.originalEvent)) { e.preventDefault(); return }
    // 焦點在通知(Toast)裡時打開這一層:通知先把焦點還給頁面,那一下不是使用者離開(lib/toast-focus.ts);點通知本身照舊收起
    if (isHandingBackToastFocus()) { e.preventDefault(); return }
    onInteractOutside?.(e)
    if (!e.defaultPrevented) interactedOutsideRef.current = true
  }
  // 新版 Radix 弄丟的點外關閉(見 useDroppedOutsidePress):照 dismissable-layer 本來的順序 —— onPointerDownOutside → onInteractOutside → 沒被擋就關
  const dismiss = React.useContext(PopoverDismissContext)
  const droppedPress = useDroppedOutsidePress(triggerNodeRef, (press) => {
    const event = pointerDownOutsideEvent(press)
    onPointerDownOutside?.(event)
    handleInteractOutside(event)
    if (!event.defaultPrevented) dismiss?.()
  })
  const attachDroppedPress = droppedPress.attach
  const coverRef = React.useRef(coverAnchor)
  coverRef.current = coverAnchor
  // 錨點看不看得到由 DS 判(lib/overlay-anchor-visibility.ts;視窗那一關扣 collisionPadding、捲動區裡只露一小條也算看得到)。
  // 蓋在錨點上時不經它(上方 coverAwareAnchorOf 另判)
  const attachAnchorVisibility = useAnchorVisibility<HTMLDivElement>("popover", !coverAnchor && hideWhenDetached, collisionPadding)
  // 擺放(全 DS 一支,lib/overlay-placement.ts;規則 tokens/elevation/elevation.spec.md「擺放」):左右側兩側都放不下 → 改擺;
  // 包在 FieldMenuAlignScope 裡(欄位類選單)→ align 跟著欄位位置。collisionPadding 給逐邊物件 = consumer 自訂碰撞,不改擺;coverAnchor 不介入
  const fieldAlign = React.useContext(FieldMenuAlignContext)
  const overlayPlacement = useOverlayPlacement<HTMLDivElement>({
    enabled: !coverAnchor, side, align, sideOffset, avoidCollisions, collisionPadding, fieldAlign,
    reference: () => placementReferenceOf(anchorRegistry, "popover"),
  })
  const attachSideFallback = overlayPlacement.attach
  const placement = overlayPlacement.placement
  const innerRef = useComposedRefs<HTMLDivElement>(React.useCallback((node: HTMLDivElement | null) => {
    contentRef.current = node
    attachExitFocus(node)
    attachLayer(node)
    attachDroppedPress(node)
    attachAnchorVisibility(node)
    attachSideFallback(node)
    // 蓋在錨點上:PopoverAnchor 的虛擬錨點在定位計算的那一刻讀這個節點的尺寸(見 PopoverAnchor 上方「蓋在錨點上」)
    if (anchorRegistry) anchorRegistry.coverContent.current = node && coverRef.current ? node : null
  }, [attachExitFocus, attachLayer, attachDroppedPress, attachAnchorVisibility, attachSideFallback, anchorRegistry]), ref)
  // 開發期提醒:coverAnchor 的位置由 PopoverAnchor 的虛擬錨點算,沒有它就只是一般擺法(Anchor 的登記在 layout effect,這裡讀得到)
  React.useEffect(() => {
    if (process.env.NODE_ENV !== 'production' && coverAnchor && anchorRegistry && !anchorRegistry.virtualAnchor.current) {
      dsDevWarn('popover/cover-anchor-without-virtual-anchor', '[PopoverContent] coverAnchor 要用 <PopoverAnchor virtualRef> 指定錨點;目前沒有,浮層照一般擺法貼在觸發點旁。')
    }
  }, [coverAnchor, anchorRegistry])
  // 關掉 coverAnchor 之後,上一次蓋上時 DS 判的「錨點看不到」記號不能留著(之後由 Radix 的 hideWhenDetached 判)
  React.useEffect(() => {
    if (!coverAnchor) contentRef.current?.removeAttribute("data-cover-anchor-hidden")
  }, [coverAnchor])
  // 觸發點那一區的兩軸檔位(lib/overlay-density.tsx;內容根元素掛上去才讀、關著不讀);版面間距那一軸下面再鎖回 md
  const { attrs: regionDensity, ref: composedRef } = useTriggerRegionDensity("popover", innerRef)
  // Provider 必須包在 Portal **外面**(2026-10-13,待辦總帳 T11):Radix PopoverPortal 自己有一層 Presence
  // (@radix-ui/react-popover dist/index.mjs:110),它經 Slot 把 ref 交給 Portal 的**直接子元素**、靠那個 DOM 節點讀
  // animation-name 決定「等收起動畫播完才卸載」。eff41482(2026-07-07)把 Provider 夾在 Portal 與 Content 之間,
  // ref 落在 Provider 上拿不到節點 → 關閉當下整個卸載,收起動畫(overlayMotion 的 150ms 淡出)從來沒播過。
  // React context 本來就穿得過 Portal,搬到外面 PopoverTitle 照樣讀得到,行為不變。
  return (
    <PopoverTitleContext.Provider value={titleContext}>
      <PopoverPortal>
        <PopoverPrimitive.Content
          ref={composedRef}
          // 不必改擺 → consumer 傳的值原樣;左右都放不下 / 欄位類選單 → 改交 useOverlayPlacement 判的值,左右都放不下時內容掛 data-side-fallback = 改到哪一側
          side={placement?.side ?? side}
          align={placement?.align ?? align}
          sideOffset={placement?.sideOffset ?? sideOffset}
          avoidCollisions={avoidCollisions}
          collisionPadding={collisionPadding}
          data-side-fallback={placement?.fallbackSide}
          // 錨點失去版面時不畫(同 Tooltip;詳 tokens/elevation/overlay-geometry.ts)
          hideWhenDetached={hideWhenDetached}
          // 控制項大小跟觸發點那一區(2026-11-11 user「浮層密度:跟按鈕」;lib/overlay-density.tsx):
          // 標準密度頁面裡的寬鬆密度區塊打開的下拉,選項列 = 該區塊的值,跟觸發點對齊。
          {...regionDensity}
          // 版面間距鎖 md(2026-06-15 canonical,原 data-density="md" 改為只鎖 layout-space):Popover 是
          // 輕量浮層,header/footer 用 py-tight(layout-space)→ 鎖 layout-space=md 保持精簡 padding;寫在上面那組屬性之後,
          // 覆蓋讀到的版面間距檔位。[data-layout-space="md"] 有 reset selector(layoutSpace.css「鎖回標準密度」段)→ lg 上正確回到 md。
          data-layout-space="md"
          onOpenAutoFocus={(e) => { interactedOutsideRef.current = false; focusReturn.onOpenAutoFocus(e); resolvedOpenAutoFocus(e) }}
          onCloseAutoFocus={(e) => { exitFocus.onCloseAutoFocus(e); interactedOutsideRef.current = false }}
          onInteractOutside={handleInteractOutside}
          onPointerDownOutside={onPointerDownOutside}
          onPointerDownCapture={(e) => { onPointerDownCapture?.(e); droppedPress.onPointerDownCapture() }}
          aria-label={ariaLabel}
          // accessible name 自動接線:consumer 自傳優先;無 aria-label 且有 PopoverTitle 註冊才掛 titleId
          aria-labelledby={ariaLabelledBy ?? (ariaLabel == null && hasTitle ? titleId : undefined)}
          className={cn(
            // 外殼(底色 / 邊框 / 圓角 / 陰影 / 層級 / 版面鏈 / 進出場動畫)與 PopoverSurface 同一份(上方 POPOVER_SURFACE_CLASS)
            POPOVER_SURFACE_CLASS,
            // 蓋在錨點上:沒有「從哪一側滑進來」,從自己的中心(= 錨點中心)縮放展開;錨點看不到時藏起來、點不到(同 Radix 對 referenceHidden 的 visibility:hidden + pointer-events:none)
            coverAnchor
              ? "origin-center data-[cover-anchor-hidden]:invisible data-[cover-anchor-hidden]:pointer-events-none"
              : ["data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2",
                "origin-[var(--radix-popover-content-transform-origin)]",
                // 錨點看不到 → 藏;只露一小條、Radix 卻藏了外殼 → 蓋回可見(lib/overlay-anchor-visibility.ts)
                ANCHOR_VISIBILITY_CLASS],
            // width="hug":排在預設 w-72 之後、consumer className 之前(tailwind-merge 取後者;consumer 自己的 w-* 仍可蓋)
            width === "hug" && "w-auto",
            className
          )}
          // 高度上限 = capHeight(可用高, maxHeight)(tokens/elevation/overlay-geometry.ts;與 HoverCard / DropdownMenu / Dialog 同一條公式)。
          // width={數字}:inline style 勝過 class 的預設 w-72;夾限與表格工具面板同一份(OVERLAY_VIEWPORT_MAX_WIDTH)。consumer 的 style 最後展開,仍可蓋
          style={{
            maxHeight: capHeight(coverAnchor ? OVERLAY_COVER_AVAILABLE_HEIGHT : OVERLAY_AVAILABLE_HEIGHT, maxHeight),
            ...(typeof width === "number" ? { width: `${width}px`, maxWidth: OVERLAY_VIEWPORT_MAX_WIDTH } : null),
            // minWidth:下限,夾在視窗內(下限仍優先 —— CSS min-width 勝 max-width,同 SelectMenu)
            ...(minWidth != null ? { minWidth: `${minWidth}px`, maxWidth: OVERLAY_VIEWPORT_MAX_WIDTH } : null),
            ...style,
          }}
          {...props}
          asChild={false}
          {...(coverAnchor ? OVERLAY_COVER_PLACEMENT : null)}
          // 這一下 Esc 由誰處理(全 DS 一支,判準與出處住 lib/overlay-escape.ts withOverlayEscape):輸入法組字中不關;焦點所在控件宣告了自己還有一層
          // 且在這一層裡面(面板裡改過的欄位 / 鍵盤拖曳中的條件)→ 留給控件、不關;控件在外面(可打字的 DatePicker 欄位 + 它自己的日曆)→ 照舊關這一層
          {...withOverlayEscape(onEscapeKeyDown, () => contentRef.current)}
        >
          {/* 欄位類選單的 align 規則只管這一層,不往浮層裡面的浮層傳(lib/overlay-placement.ts FieldMenuAlignScope);
              外面區域(清單住 overlay-chrome-sizing.spec.md「沒寫 size 時由區域給」)給的預設尺寸也不往這一層傳(從 Popover 內文打開的另一個 Popover / 下拉用它自己的規格;field-context.ts FieldSurfaceSizeBoundary) */}
          <FieldMenuAlignContext.Provider value={false}><FieldSurfaceSizeBoundary>{children}</FieldSurfaceSizeBoundary></FieldMenuAlignContext.Provider>
        </PopoverPrimitive.Content>
      </PopoverPortal>
    </PopoverTitleContext.Provider>
  )
})
PopoverContent.displayName = PopoverPrimitive.Content.displayName

interface PopoverSurfaceProps extends React.HTMLAttributes<HTMLDivElement> {
  /** 開 / 關,寫成 `data-state`(進出場動畫與 PopoverContent 同一組 class)。Radix 的 Popover 狀態不外露,由使用端傳 —— 與包住它的 `<Popover open>` 同一個值 */
  open: boolean
  /** 可用高(CSS 長度,由 `tokens/elevation/overlay-geometry.ts` 算);高度上限 = `capHeight(availableHeight, maxHeight)`,公式同 PopoverContent */
  availableHeight: string
  /** 同 PopoverContent 的 `maxHeight`:只能往更矮調 */
  maxHeight?: number | string
}

/**
 * @internal —— 只給 DS 的 Coachmark 用,不是公開 API;不進 root barrel(2026-12-01,BL-120)。
 *
 * Popover 的外殼,但**不經 Radix 的定位、關閉層與焦點鎖**:Coachmark 不指定錨點、固定在畫面右下角時用
 * (`../Coachmark/coachmark.spec.md`「固定在畫面右下角(不指定錨點)」)。
 * 與 PopoverContent 相同:外殼 class(`POPOVER_SURFACE_CLASS`)、版面間距鎖 md、`role="dialog"`、PopoverTitle 自動接 aria-labelledby、
 * 進出場動畫 —— 節點是 `PopoverPortal` 的直接子元素,Portal 自己那層 Presence 經 Slot 讀它的動畫、等收起動畫播完才卸載
 * (同 PopoverContent 上方 2026-10-13 那段);收起動畫期間 `inert`(同 PopoverContent 經 useExitStartFocusReturn 的做法)。
 * 不同:沒有 DismissableLayer(不收全文件的 `Esc`、點外面或焦點離開都不關 —— 一直停在角落的卡片若照非 modal Popover 那樣,
 * 使用者在頁面裡按 Tab 或點任何地方就被關掉,而且它比 Dialog 晚掛上時會搶走 Dialog 的 `Esc`)、沒有 FocusScope(開啟不搶焦點)、
 * 沒有 Popper(位置由使用端的 class / style 決定;沒有觸發點可讀密度 → 控件大小跟所在處 = 頁面)。
 * `Esc`、鍵盤跳入、關閉後焦點歸還由使用端處理(Coachmark 經 `lib/overlay-escape.ts` `useEscapeRegion`、`lib/overlay-focus-return.ts` `returnFocusToOpener`)。
 * 必須放在 `<Popover>` 裡:Portal 與標題列的 ×(`PopoverPrimitive.Close` = `onOpenChange(false)`)讀 Radix 的 Popover 狀態。
 */
const PopoverSurface = React.forwardRef<HTMLDivElement, PopoverSurfaceProps>(
  ({ open, availableHeight, maxHeight, className, style, "aria-label": ariaLabel, "aria-labelledby": ariaLabelledBy, children, ...props }, ref) => {
    const titleId = React.useId()
    const [hasTitle, setHasTitle] = React.useState(false)
    const titleContext = React.useMemo<PopoverTitleContextValue>(
      () => ({ titleId, onTitleMount: () => setHasTitle(true), onTitleUnmount: () => setHasTitle(false) }),
      [titleId],
    )
    return (
      <PopoverTitleContext.Provider value={titleContext}>
        <PopoverPortal>
          <div
            ref={ref}
            role="dialog"
            // 鍵盤跳入時的程式落點(同 PopoverContent:FocusScope 給內容容器的 tabIndex -1)
            tabIndex={-1}
            data-state={open ? "open" : "closed"}
            // 版面間距鎖 md(同 PopoverContent;density.spec.md 情境 1「浮層跟觸發點」表 Popover 列)
            data-layout-space="md"
            {...(open ? null : INERT_SPREAD)}
            aria-label={ariaLabel}
            aria-labelledby={ariaLabelledBy ?? (ariaLabel == null && hasTitle ? titleId : undefined)}
            className={cn(POPOVER_SURFACE_CLASS, className)}
            style={{ maxHeight: capHeight(availableHeight, maxHeight), ...style }}
            {...props}
          >
            {/* 同 PopoverContent:外面區域給的預設尺寸不往這一層傳(field-context.ts FieldSurfaceSizeBoundary) */}
            <FieldSurfaceSizeBoundary>{children}</FieldSurfaceSizeBoundary>
          </div>
        </PopoverPortal>
      </PopoverTitleContext.Provider>
    )
  },
)
PopoverSurface.displayName = "PopoverSurface"

// PopoverHeader: SurfaceHeader + Close X(對齊 Dialog 的 canonical,見 docblock)
// justify-between 讓 children 與 Close 分左右。
interface PopoverHeaderProps extends React.HTMLAttributes<HTMLDivElement>, Pick<SurfaceHeaderProps, 'actions'> {
  /**
   * 隱藏右上 close X(預設 false,顯示)。
   * 只給自己另有關閉鈕的組合元件用;Coachmark 有標題列時照樣保留 ×(coachmark.tsx「不 hideClose」)。
   */
  hideClose?: boolean
  /**
   * × 的讀屏名稱(aria-label)。取值順序:本參數 > I18nProvider 的 `popover.close` > DS 預設「關閉」
   * (lib/i18n/README.md「Fallback chain」)。用在元件自己收讀屏字串的地方(例:Calendar 的 `labels` 換掉清單 / 詳情的關閉,
   * calendar.spec.md「字串可覆寫」)。規則與命名依據 → popover.spec.md「A11y 預設」的 × 讀屏名稱條。
   */
  closeAriaLabel?: string
}

// 關閉鈕的讀屏名稱:consumer 的 closeAriaLabel → I18nProvider 的 `popover.close` → DS 預設「關閉」(lib/i18n/README.md「Fallback chain」;user F1 預設中文、WM 要能傳英文)
function PopoverCloseButton({ ariaLabel }: { ariaLabel?: string }) {
  const { t } = useI18n()
  return (
    <PopoverPrimitive.Close asChild>
      <Button data-dismiss iconOnly dismiss size="sm" startIcon={XIcon} aria-label={ariaLabel ?? t('popover', 'close', '關閉')} />{/* i18n-allow: DS 預設 */}
    </PopoverPrimitive.Close>
  )
}

const PopoverHeader = React.forwardRef<HTMLDivElement, PopoverHeaderProps>(
  ({ className, children, hideClose = false, closeAriaLabel, actions, ...props }, ref) => (
    // Popover lightweight chrome canonical(2026-05-04 重思 v2;2026-06-16 slot 改衍生 + 收斂 SSOT):
    //   走 `COMPACT_HEADER_SLOT`(= calc(--font-body-size×1.5) = 14×1.5 = 21 = PopoverTitle text-body line-box,
    //   衍生非寫死,取代舊各自寫死的 1.25rem / 20 巧合值)→ slot = title 行高,title 字級改 slot 自動跟。
    //   Header 維持 padding-based:max(21 title, 21 slot) + py-tight(12*2) = 45 → 自然比 Dialog/Sheet 48 輕一級。
    //   Q10 穩定:title-only / title+close 都 = title + py 主導(slot=title)。無 min-h / 無 py override。
    <SurfaceHeader
      ref={ref}
      className={cn("justify-between", COMPACT_HEADER_SLOT, className)}
      {...props}
      // 右側〔actions〕〔分隔線〕〔×〕由 SurfaceHeader 的右側按鈕位排(overlay-surface.spec.md「SurfaceHeader」右側按鈕位);
      // Dismiss X = native sm,SurfaceHeader 負 my trick 讓 layout 佔位縮到 slot(21 = title line-box)
      actions={actions}
      dismiss={hideClose ? undefined : <PopoverCloseButton ariaLabel={closeAriaLabel} />}
    >
      {children}
    </SurfaceHeader>
  ),
)
PopoverHeader.displayName = "PopoverHeader"

// PopoverBody / PopoverFooter: wrap SurfaceBody / SurfaceFooter with data-popover-*
// attributes so handlePopoverOpenAutoFocus 可正確定位 body 內第一個 interactive 元素
//
// ── List-as-region 場景(menu / Cmd+K / nav)──
// 不再提供 `flush` variant(2026-05-01 移除,對齊 DialogBody / SheetBody canonical)。
// consumer 用 SurfaceBody className override 撤掉 chrome padding + 自管 list outer wrapper:
// `<PopoverBody className="!px-0 !py-0"><div className="py-2">{items}</div></PopoverBody>`
// 或乾脆不用 PopoverBody,直接 PopoverContent > 自管 list 結構(naked popover)。
// 詳 DialogBody comment + `tokens/layoutSpace/layoutSpace.spec.md`「List-as-region in overlay body」
//
// ── 內文與底部的控件尺寸 = sm(2026-12-18)──
// 不寫 size 的欄位、控件與按鈕 = sm;明寫的 size 永遠優先(escape hatch)。值 = overlay-chrome-sizing.spec.md「Size canonical」表 Popover 列
// (body sm / footer sm),機制住同檔「沒寫 size 時由區域給」段;傳遞走 field-context.ts FieldSurfaceSizeContext 的 region(不另開 context)。
// 標題列不在這裡(× 自己明寫 sm、標題列的動作鈕照 overlay-surface.spec.md「SurfaceHeader」)。
const POPOVER_REGION_SIZE: FieldSize = "sm"

const PopoverBody = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ children, ...props }, ref) => (
    <SurfaceBody ref={ref} data-popover-body {...props}>
      <FieldSurfaceSizeProvider size={POPOVER_REGION_SIZE} kind="region">{children}</FieldSurfaceSizeProvider>
    </SurfaceBody>
  ),
)
PopoverBody.displayName = "PopoverBody"

const PopoverFooter = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ children, ...props }, ref) => (
    <SurfaceFooter ref={ref} data-popover-footer {...props}>
      <FieldSurfaceSizeProvider size={POPOVER_REGION_SIZE} kind="region">{children}</FieldSurfaceSizeProvider>
    </SurfaceFooter>
  ),
)
PopoverFooter.displayName = "PopoverFooter"

// PopoverTitle(2026-04-22 v4 non-modal canonical):`text-body font-medium`(14px)
// Rationale:Popover / Coachmark 屬 **non-modal 輕量浮層**,跟 density 鎖 md 同源的視覺語言 —
// chrome 全體輕量:
//   - layout-space 鎖 md(ui-size 不鎖,2026-06-15;2026-11-11 起跟觸發點那一區,popover.spec.md「定位」、density.spec.md「浮層跟觸發點」)
//   - dismiss X 走 COMPACT_HEADER_SLOT 佔位 21(= title text-body line-box;見 PopoverHeader docblock)
//   - **title `text-body`(14px)跟 Dialog / Sheet modal 的 body-lg(16px)形成重量級 vs 輕量級視覺區分**
// 浮層的 header title 比 modal dialog title 小一級(16→14),視覺宣告「此浮層可忽略」
//
// Coachmark 同樣消費 PopoverTitle 作 header 小標籤(如「使用技巧」「新功能介紹」;步數在 footer、不在標題列),
// CoachmarkBody 的主 title 另走 text-body-lg(見 coachmark.tsx CoachmarkBody 主 title <h3>)。
const PopoverTitle = React.forwardRef<
  HTMLHeadingElement,
  React.HTMLAttributes<HTMLHeadingElement>
>(({ className, id, children, ...props }, ref) => {
  const titleCtx = React.useContext(PopoverTitleContext)
  // 掛載時向 PopoverContent 註冊 → content 自動設 aria-labelledby(見 PopoverTitleContext docblock)。
  // consumer 自傳 id 時不註冊:auto 接線指向 context titleId,自訂 id 下引用會斷 → aria 由 consumer 自管。
  const shouldRegister = id == null && titleCtx != null
  const onTitleMount = titleCtx?.onTitleMount
  const onTitleUnmount = titleCtx?.onTitleUnmount
  React.useLayoutEffect(() => {
    if (!shouldRegister) return
    onTitleMount?.()
    return onTitleUnmount
  }, [shouldRegister, onTitleMount, onTitleUnmount])
  return (
    <h2
      ref={ref}
      id={id ?? titleCtx?.titleId}
      className={cn("text-body font-medium truncate", className)}
      {...props}
    >
      {/* 2026-07-28:截斷必附 tooltip(tooltip.spec.md「截斷文字 → 用 tooltip 顯示完整內容」)——
          同 DialogTitle 同型修;id/aria-labelledby 留在 h2 本體不受影響。 */}
      <TruncatedText display="block">{children}</TruncatedText>
    </h2>
  )
})
PopoverTitle.displayName = "PopoverTitle"

// Story auto-compile metadata — Phase 1 mechanical migration(2026-04-24)
// Phase 2 fill needed: purpose descriptions + when rationale + world-class refs
export const popoverMeta = {
  component: 'Popover',
  family: null, // non-family composite / overlay / layout
  variants: {

  },
  sizes: {

  },
  states: ['default'], // 浮層容器 primitive,無自己的 variant/size/disabled 互動 state(對齊 separator.tsx meta canonical)
  tokens: {
    bg: ['bg-surface-raised'],
    fg: ['text-foreground'],
    ring: [],
  },
} as const

export {
  Popover,
  PopoverTrigger,
  PopoverAnchor,
  PopoverContent,
  PopoverSurface,
  PopoverClose,
  PopoverHeader,
  PopoverBody,
  PopoverFooter,
  PopoverTitle,
}
