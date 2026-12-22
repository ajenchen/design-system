/**
 * @internal — 通知(Toast)與頁面之間的焦點交接,以及「通知不算點外面」在非 modal 浮層上的唯一實作(2026-12-22,產品端回報)。
 * 規則住 `components/Toast/toast.spec.md`「A11y 預設」焦點交接那一條與「層級」。
 *
 * ── 為什麼需要它 ──────────────────────────────────────────────────────
 * sonner 的通知清單進入時記下焦點從哪來,離開時**不管焦點要去哪**都搬回那裡(sonner 2.0.8 `dist/index.mjs` 清單的 `onBlur`:
 * `lastFocusedElementRef.current.focus({ preventScroll: true })`,沒有參數可關;DS 其他浮層都經 `lib/overlay-focus-return.ts`,
 * 「焦點已經被別的東西接走就不搶」)。三個後果,根因同一個:
 * 1. 通知的動作鈕開對話框:對話框剛把焦點放進第一格,清單又把它搬回頁面 —— 非 modal(並存 `persistentElements` / `modal={false}`)當成
 *    「焦點跑到外面」就關掉;modal 不關,但焦點停在遮罩底下的頁面。
 * 2. 點過通知之後點頁面上別的輸入框:第一下被搬走,要點第二次。
 * 3. 焦點在通知裡時用快捷鍵開對話框:同 1。
 *
 * ── 做法 ─────────────────────────────────────────────────────────────
 * 在別人要拿焦點**之前**先請清單把焦點還回去(`handBackToastFocus`:讓清單裡握著焦點的那一顆失焦,sonner 照自己的規則還給進來之前的元素、
 * 把紀錄清掉),之後的焦點移動就與清單無關。不改寫 sonner 的 `onBlur`(攔掉它,清單會一直以為焦點還在裡面,卸載時再搶一次)。
 * 三個時機:按動作鈕 / × 的那一刻(`components/Toast/toast.tsx`)、指標按在清單外面(同檔 `Toaster`)、
 * 經 `captureFocusOrigin` 的浮層(Dialog、Sheet、FileViewer、Popover 等;選單與下拉不經它)開啟前記開啟者
 * (`lib/overlay-focus-return.ts` `captureFocusOrigin` —— 記到的因此是頁面上的元素,不是等一下就消失的通知按鈕,關閉後才還得回去)。
 *
 * 「通知不算點外面」:modal 由遮罩判(`lib/overlay-modal-mask.ts`);沒有遮罩的非 modal Dialog / Sheet / FileViewer 用 `withToastInteraction`
 * 接 `onInteractOutside`(指標與焦點兩種框外事件都經它)。出處與世界級同 `overlay-modal-mask.ts` 檔頭(React Aria:通知區
 * 「doesn’t dismiss overlays when clicking on it, even though it is outside」)。點了就關的輕量浮層(Popover、選單、下拉)不在這條裡,照舊收起;
 * Popover 只問 `isHandingBackToastFocus`(打開它的那一刻通知把焦點還給頁面,不算使用者離開)。
 *
 * 閘:`scripts/gates/browser/escape-and-focus-contract-invariant.mjs` F-toast-*。
 */

/** sonner 的通知清單(`<ol>`;2.0.8 `dist/index.mjs`) */
const TOAST_LIST_SELECTOR = '[data-sonner-toaster]'

/** 正在請清單把焦點還回去 —— 那一下焦點落在頁面上不是使用者離開浮層 */
let handingBack = false
export const isHandingBackToastFocus = (): boolean => handingBack

const inToastList = (target: EventTarget | null): boolean => target instanceof Element && !!target.closest(TOAST_LIST_SELECTOR)

/** 焦點若在通知清單裡,先還給進清單之前的元素;不在就什麼都不做。 */
export function handBackToastFocus(doc: Document = document): void {
  const active = doc.activeElement
  if (!(active instanceof HTMLElement) || !inToastList(active)) return
  handingBack = true
  try { active.blur() } finally { handingBack = false }
}

/** 指標按在清單外面、焦點還在清單裡 → 先還,再讓瀏覽器把焦點交給被按的那一格。回傳解除函式。 */
export function handBackToastFocusOnOutsidePress(doc: Document = document): () => void {
  const onPointerDown = (event: PointerEvent) => { if (!inToastList(event.target)) handBackToastFocus(doc) }
  doc.addEventListener('pointerdown', onPointerDown, { capture: true })
  return () => doc.removeEventListener('pointerdown', onPointerDown, { capture: true })
}

/** Radix `onInteractOutside` 的兩種框外事件(指標按下 / 焦點移出;同它的 PointerDownOutsideEvent | FocusOutsideEvent) */
type OutsideInteractEvent = CustomEvent<{ originalEvent: PointerEvent }> | CustomEvent<{ originalEvent: FocusEvent }>

/** 接非 modal 浮層內容的 `onInteractOutside`:使用端的先跑;沒擋、而且這一下落在通知上(或通知正在把焦點還回去)→ 不關 */
export function withToastInteraction(handler: ((event: OutsideInteractEvent) => void) | undefined) {
  return (event: OutsideInteractEvent) => {
    handler?.(event)
    if (!event.defaultPrevented && (handingBack || inToastList(event.detail.originalEvent.target))) event.preventDefault()
  }
}
