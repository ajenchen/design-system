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
 * 並存(`persistentElements`)用同一套:遮罩、本體往外接的捲動區一樣只到整頁為止,底下的舞台不是它們的祖先,本來就接不到。
 * 常駐區可能住在頁面內部的捲動區裡(例:AppShell 變窄、整個殼可以橫捲)→ 會攔的監聽只掛在常駐區自己身上(`useKeptOverscroll`)。
 * 不能掛在那個捲動區上:瀏覽器看指標那一點底下**所有**圖層有沒有會攔的監聽,被對話框蓋住的也算,掛在殼上對話框照樣要等(實測 293 毫秒)。
 *
 * ── 留在 react-remove-scroll 那條的 ─────────────────────────────────────
 * - 手指為主的裝置:觸控要靠那支監聽擋背景(iOS)。
 * - 傳送進去的容器(`portalContainer` / `maskContainer`)放在頁面裡一個會捲的捲動區裡(宣告會捲就算,不看此刻有沒有東西可捲),或判不出來:
 *   捲到底會接到它,CSS 只鎖整頁、管不到。
 * - 打開時底下已經有別的 RemoveScroll 鎖著(上面那幾種、產品設成 `modal` 的選單):那支監聽只放過最上層的鎖,這一層不疊一個上去就捲不動;
 *   反正整頁已經在等它了,走原本那條不多花。
 */

import * as React from "react"
import * as DialogPrimitive from "@radix-ui/react-dialog"
import { useDismissableLayerSurface } from "@radix-ui/react-dismissable-layer"
import { Slot } from "@radix-ui/react-slot"
import { RemoveScroll } from "react-remove-scroll"
import { RemoveScrollBar } from "react-remove-scroll-bar"
import { useComposedRefs } from "@/design-system/lib/compose-refs"

/** Root 交下來的開關狀態(Radix 不外露);沒有 = 不是 DS 的 Root 包的,照 Radix 原本的 */
const ModalOpenContext = React.createContext<boolean | null>(null)
export const ModalOpenProvider = ModalOpenContext.Provider

type LockScope = {
  /** 一般 modal(遮罩蓋整頁);並存與非模態 = false */
  modal: boolean
  /** 本體、遮罩傳送進去的容器;`null` / `undefined` = body */
  within?: () => (Element | null | undefined)[]
}

/** body 上這個數字 = 掛著幾個 RemoveScrollBar;比我們自己掛的多,就是還有別的 RemoveScroll 鎖著 */
const heldByRemoveScroll = () => Number(document.body.getAttribute("data-scroll-locked") ?? 0) > cssLocks

/**
 * 在頁面內部某個會捲的捲動區裡(整頁不算,它由 CSS 鎖)。只看有沒有宣告會捲,不看此刻有沒有東西可捲 —— 資料載入後才變長的頁面,打開那一刻還捲不動。
 * 走不到 body(還沒掛上、在 shadow root 裡)= 判不出來,也算在裡面。
 */
function insideScroller(el: Element | null): boolean {
  let cur = el
  for (; cur && cur !== document.body; cur = cur.parentElement) {
    const { overflowX, overflowY } = getComputedStyle(cur)
    if (/auto|scroll/.test(overflowX + overflowY)) return true
  }
  return !cur
}

/** 從 `from` 到 `root`,有沒有人在這個方向(正負)還捲得動 */
function hasRoom(from: Element | null, root: Element, x: number, y: number): boolean {
  for (let cur = from; cur; cur = cur === root ? null : cur.parentElement) {
    const { overflowX, overflowY, direction } = getComputedStyle(cur)
    const room = (at: number, max: number, by: number) => (by > 0 ? at < max - 1 : by < 0 && at > 1)
    const wide = cur.scrollWidth - cur.clientWidth
    if (/auto|scroll/.test(overflowY) && room(cur.scrollTop, cur.scrollHeight - cur.clientHeight, y)) return true
    if (/auto|scroll/.test(overflowX) && room(cur.scrollLeft + (direction === "rtl" ? wide : 0), wide, x)) return true
  }
  return false
}

/** 這一次打開走不走 CSS 鎖。只給「打開才掛上」的元件用:掛上那一刻決定,開著時不換 */
function useCssScrollLock({ modal, within }: LockScope): boolean {
  const known = React.useContext(ModalOpenContext) !== null
  const [free] = React.useState(() => !(typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches) && !heldByRemoveScroll() && !within?.().some((el) => el && insideScroller(el)))
  return free && (known || !modal)
}

/** 這一層 modal 裡的滾輪是瀏覽器自己捲、沒有先被攔(DataTable 讀它決定要不要自己接 Shift+滾輪) */
const NativeWheelContext = React.createContext(false)
export const useNativeWheelInModal = () => React.useContext(NativeWheelContext)
/** 包住 modal 的內容,告訴裡面走的是哪一條(跟 `ModalMask` / `CoexistScrollLock` 同一輪掛上、同一個判斷) */
export const ModalWheelScope = ({ children, ...scope }: LockScope & { children: React.ReactNode }) => (
  <NativeWheelContext.Provider value={useCssScrollLock(scope)}>{children}</NativeWheelContext.Provider>
)

let cssLocks = 0
/** `html` 自己會捲(overflow 是 auto / scroll)時,body 的 overflow 管不到整頁 → 掛標記,styles/base.css 連它一起鎖;多層只看第一層、最後一層關掉才解 */
function useRootScrollLock() {
  // 在 render 讀,不等 effect:那時 body 剛鎖上、樣式是髒的,再讀一次 = 開啟多一次整頁樣式重算(dialog.spec.md「效能」第一條)。
  // 先看標記是保險:上一層還鎖著時,讀到的 overflow 是鎖過的 hidden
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

/** 鎖住整頁:body(拿掉捲軸、補寬)與自己會捲的 `html` */
function CssScrollLock() {
  useRootScrollLock()
  return <RemoveScrollBar />
}

type MaskProps = Omit<React.ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay>, "forceMount" | "asChild">

/** 掛著多久、何時卸載由外面 DS 傳送門裡的 Radix Presence 管(開 → 掛上;關 → 等收起動畫播完),跟 Radix 的 Overlay 同一個時機 */
const CssLockedMask = React.forwardRef<HTMLDivElement, MaskProps>(({ style, ...props }, ref) => {
  const open = React.useContext(ModalOpenContext)
  // 登記成「點了就關的表面」:產品把對話框包在會 stopPropagation 的列裡時,點遮罩照樣關
  const composedRef = useComposedRefs<HTMLDivElement>(ref, useDismissableLayerSurface())
  return (
    <>
      <CssScrollLock />
      <div data-state={open ? "open" : "closed"} {...props} ref={composedRef} style={{ pointerEvents: "auto", ...style }} />
    </>
  )
})
CssLockedMask.displayName = "ModalCssLockedMask"

/** 一般 modal 的遮罩;`modal` 為假時不畫(同 Radix)。樣式由各元件自己給(動畫、層級、底色照舊住各元件)。 */
export const ModalMask = React.forwardRef<HTMLDivElement, MaskProps & LockScope>(({ modal, within, ...props }, ref) => {
  const cssLock = useCssScrollLock({ modal, within })
  if (!modal) return null
  return cssLock ? <CssLockedMask {...props} ref={ref} /> : <DialogPrimitive.Overlay {...props} ref={ref} />
})
ModalMask.displayName = "ModalMask"

/** 常駐區住在頁面內部的捲動區裡時,在它裡面捲到底不帶動外面(滾輪與手指)。開著時改變視窗大小會重看一次。 */
function useKeptOverscroll(active: boolean, keep: () => Element[]) {
  const keepRef = React.useRef(keep)
  keepRef.current = keep
  React.useEffect(() => {
    if (!active) return
    let last = { x: 0, y: 0 }
    const stop = (event: Event, x: number, y: number) => {
      if (event.cancelable && !hasRoom(event.target as Element, event.currentTarget as Element, x, y)) event.preventDefault()
    }
    const wheel = (event: WheelEvent) => {
      if (event.ctrlKey) return // 捏合縮放
      if (event.shiftKey && !event.deltaX) stop(event, event.deltaY, 0)
      else stop(event, event.deltaX, event.deltaY)
    }
    const touch = (event: TouchEvent) => {
      const { clientX: x, clientY: y } = event.touches[0]
      const by = { x: last.x - x, y: last.y - y }
      last = { x, y }
      if (event.type === "touchstart" || event.touches.length > 1) return
      if (Math.abs(by.x) > Math.abs(by.y)) stop(event, by.x, 0)
      else stop(event, 0, by.y)
    }
    let kept: HTMLElement[] = []
    const release = () => kept.forEach((el) => {
      el.removeEventListener("wheel", wheel)
      el.removeEventListener("touchstart", touch)
      el.removeEventListener("touchmove", touch)
    })
    const arm = () => {
      release()
      kept = keepRef.current().filter((el): el is HTMLElement => insideScroller(el.parentElement))
      kept.forEach((el) => {
        el.addEventListener("wheel", wheel, { passive: false })
        el.addEventListener("touchstart", touch, { passive: true })
        el.addEventListener("touchmove", touch, { passive: false })
      })
    }
    arm()
    window.addEventListener("resize", arm)
    return () => {
      release()
      window.removeEventListener("resize", arm)
    }
  }, [active, keep]) // keep:常駐區可能在對話框打開之後才掛上(開著時才叫出 AI 面板),要重掛一次
}

/** 並存對話框的捲動鎖,包在本體外面、不多一層 DOM。`shards` 只有走 RemoveScroll 時用得到(鎖外、但准捲的常駐區)。 */
export const CoexistScrollLock = React.forwardRef<HTMLElement, { within: () => (Element | null | undefined)[]; keep: () => Element[]; shards: Array<React.RefObject<Element>>; children: React.ReactNode }>(
  ({ within, keep, shards, children, ...props }, ref) => {
    const cssLock = useCssScrollLock({ modal: false, within })
    useKeptOverscroll(cssLock, keep)
    return cssLock
      ? <><CssScrollLock /><Slot {...props} ref={ref}>{children}</Slot></>
      : <RemoveScroll as={Slot} allowPinchZoom shards={shards} {...props} ref={ref}>{children}</RemoveScroll>
  },
)
CoexistScrollLock.displayName = "CoexistScrollLock"
