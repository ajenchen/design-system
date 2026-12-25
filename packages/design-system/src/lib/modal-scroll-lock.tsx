/**
 * @internal — 一般 modal(Dialog / Sheet / FileViewer)的遮罩與背景捲動鎖(2026-12-25,BL-907;規則住 `components/Dialog/dialog.spec.md`「效能」)。
 *
 * ── 為什麼不用 Radix 的 Overlay ────────────────────────────────────────
 * Radix 的遮罩一定包 `react-remove-scroll`(2.7.2),它掛上時在 document 掛 `passive: false` 的滾輪監聽,沒有參數能關。瀏覽器每次開始捲都要先等它
 * 跑完才敢動,頁面正忙(剛載入、大表在算)時,對話框裡滾一下要等幾百毫秒。監聽自己只花 1–2 毫秒,等的是排在它前面的工作。
 *
 * ── 做法 ─────────────────────────────────────────────────────────────
 * 遮罩自己畫,背景用 CSS 鎖:`react-remove-scroll-bar`(同一套,body 的 overflow、補捲軸寬、變數都跟以前一樣)+ `html` 自己會捲時一起鎖 ——
 * 只鎖 body 時,`html { overflow-y: scroll }` 的頁面背景會被捲走。對話框傳送到 body 底下,捲到底往外接只會接到這兩層,都鎖著就不外流。
 * 別家也是這樣鎖,鎖捲動的程式沒有滾輪監聽:MUI(捲的是 html 就鎖 html,
 * https://github.com/mui/material-ui/blob/v9.6.0/packages/mui-material/src/Modal/ModalManager.ts)、Ant Design 的
 * https://github.com/react-component/portal/blob/master/src/useScrollLocker.tsx、React Aria 的
 * https://github.com/adobe/react-spectrum/blob/main/packages/react-aria/src/overlays/usePreventScroll.ts。
 *
 * ── 留在 Radix 原本那條的 ────────────────────────────────────────────
 * - 手指為主的裝置:觸控要靠那支監聽擋背景(iOS)。
 * - 傳了 `portalContainer`:遮罩只蓋舞台,指標規則也跟整頁不同(`overlay-modal-mask.ts`),這次沒有動它。
 * - 並存(`persistentElements`):舞台要鎖、常駐區要能捲,由 dialog.tsx 自己包 RemoveScroll,不經這裡。
 * - 打開時底下已經有別的 RemoveScroll 鎖著(並存對話框、產品設成 `modal` 的選單):那支監聽只放過最上層的鎖,這一層不疊一個上去就捲不動;
 *   反正整頁已經在等它了,走原本那條不多花。
 */

import * as React from "react"
import * as DialogPrimitive from "@radix-ui/react-dialog"
import { useDismissableLayerSurface } from "@radix-ui/react-dismissable-layer"
import { RemoveScrollBar } from "react-remove-scroll-bar"
import { useComposedRefs } from "@/design-system/lib/compose-refs"

/** Root 交下來的開關狀態(Radix 不外露);沒有 = 不是 DS 的 Root 包的,照 Radix 原本的 */
const ModalOpenContext = React.createContext<boolean | null>(null)
export const ModalOpenProvider = ModalOpenContext.Provider

type LockScope = { modal: boolean; portalContainer?: Element | null }

/** body 上這個數字 = 掛著幾個 RemoveScrollBar;比我們自己掛的多,就是還有別的 RemoveScroll 鎖著 */
const heldByRemoveScroll = () => Number(document.body.getAttribute("data-scroll-locked") ?? 0) > cssLocks

/** 這一次打開走不走 CSS 鎖。只給「打開才掛上」的元件用:掛上那一刻決定,開著時不換 */
function useCssScrollLock({ modal, portalContainer }: LockScope): boolean {
  const known = React.useContext(ModalOpenContext) !== null
  const [free] = React.useState(() => !(typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches) && !heldByRemoveScroll())
  return modal && known && !portalContainer && free
}

/** 這一層 modal 裡的滾輪是瀏覽器自己捲、沒有先被攔(DataTable 讀它決定要不要自己接 Shift+滾輪) */
const NativeWheelContext = React.createContext(false)
export const useNativeWheelInModal = () => React.useContext(NativeWheelContext)
/** 包住 modal 的內容,告訴裡面走的是哪一條(跟 `ModalMask` 同一輪掛上、同一個判斷) */
export const ModalWheelScope = ({ children, ...scope }: LockScope & { children: React.ReactNode }) => (
  <NativeWheelContext.Provider value={useCssScrollLock(scope)}>{children}</NativeWheelContext.Provider>
)

let cssLocks = 0
/** `html` 自己會捲(overflow 是 auto / scroll)時,body 的 overflow 管不到整頁 → 掛標記,styles/base.css 連它一起鎖;多層只看第一層、最後一層關掉才解 */
function useRootScrollLock() {
  // 在 render 讀,不等 effect:那時 body 剛鎖上、樣式是髒的,再讀一次 = 開啟多一次整頁樣式重算(dialog.spec.md「效能」第一條)。
  // 先看標記:換手時(舊的關、新的同一輪開)上一層還鎖著,讀到的 overflow 是鎖過的 hidden
  const [rootScrolls] = React.useState(() => {
    const root = document.documentElement
    return root.hasAttribute("data-modal-scroll-lock") || /auto|scroll/.test(getComputedStyle(root).overflowY)
  })
  React.useEffect(() => {
    const root = document.documentElement
    if (cssLocks++ === 0 && rootScrolls) root.setAttribute("data-modal-scroll-lock", "")
    return () => { if (--cssLocks === 0) root.removeAttribute("data-modal-scroll-lock") }
  }, [rootScrolls])
}

type MaskProps = Omit<React.ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay>, "forceMount" | "asChild">

/** 掛著多久、何時卸載由外面 DS 傳送門裡的 Radix Presence 管(開 → 掛上;關 → 等收起動畫播完),跟 Radix 的 Overlay 同一個時機 */
const CssLockedMask = React.forwardRef<HTMLDivElement, MaskProps>(({ style, ...props }, ref) => {
  const open = React.useContext(ModalOpenContext)
  // 登記成「點了就關的表面」:產品把對話框包在會 stopPropagation 的列裡時,點遮罩照樣關
  const composedRef = useComposedRefs<HTMLDivElement>(ref, useDismissableLayerSurface())
  useRootScrollLock()
  return (
    <>
      <RemoveScrollBar />
      <div data-state={open ? "open" : "closed"} {...props} ref={composedRef} style={{ pointerEvents: "auto", ...style }} />
    </>
  )
})
CssLockedMask.displayName = "ModalCssLockedMask"

/** 一般 modal 的遮罩;`modal` 為假時不畫(同 Radix)。樣式由各元件自己給(動畫、層級、底色照舊住各元件)。 */
export const ModalMask = React.forwardRef<HTMLDivElement, MaskProps & LockScope>(({ modal, portalContainer, ...props }, ref) => {
  const cssLock = useCssScrollLock({ modal, portalContainer })
  if (!modal) return null
  return cssLock ? <CssLockedMask {...props} ref={ref} /> : <DialogPrimitive.Overlay {...props} ref={ref} />
})
ModalMask.displayName = "ModalMask"
