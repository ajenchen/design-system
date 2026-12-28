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
 * 進清單之前焦點在選單、小面板、下拉清單裡的,那一層跟著收掉,sonner 記的那一顆就不在了 → DS 自己另外記一份、跟浮層收起用同一套還法
 *(`rememberToastFocusOrigin`,2026-12-28;修前焦點掉到 body)。握著焦點的那一則時間到自己消失也一樣(`handBackFocusOfLeavingToast`)。
 * 還的時機:按動作鈕 / × 的那一刻(`components/Toast/toast.tsx`)、指標按在清單外面(同檔 `Toaster`)、
 * 經 `captureFocusOrigin` 的浮層(Dialog、Sheet、FileViewer、Popover 等;選單與下拉不經它)開啟前記開啟者
 * (`lib/overlay-focus-return.ts` `captureFocusOrigin` —— 記到的因此是頁面上的元素,不是等一下就消失的通知按鈕,關閉後才還得回去)。
 *
 * 「通知不算點外面」:modal 由遮罩判(`lib/overlay-modal-mask.ts`);沒有遮罩的非 modal Dialog / Sheet / FileViewer 用 `withToastInteraction`
 * 接 `onInteractOutside`(指標與焦點兩種框外事件都經它)。出處與世界級同 `overlay-modal-mask.ts` 檔頭(React Aria:通知區
 * 「doesn’t dismiss overlays when clicking on it, even though it is outside」)。點了就關的輕量浮層(Popover、選單、下拉)不在這條裡,照舊收起;
 * Popover 只問 `isHandingBackToastFocus`(打開它的那一刻通知把焦點還給頁面,不算使用者離開)。
 *
 * ── modal 開著時鍵盤也到得了通知(2026-12-22)────────────────────────────
 * Radix 的焦點鎖在 document 冒泡階段聽 `focusin` / `focusout`,目標不在對話框裡就搬回去(`@radix-ui/react-focus-scope` 1.3.4
 * `dist/index.mjs` `handleFocusIn` / `handleFocusOut`)→ 按 Alt+T 進通知清單當場被拉回,指標點得到的動作鈕鍵盤按不到。
 * `letKeyboardReachToastOverModal` 在 `<html>`(document 的前一站,React 的監聽都已跑完)把「焦點進通知」這兩種事件停住,焦點鎖看不到,
 * 就不搶;離開通知時 sonner 把焦點還給進清單之前的那一格 = 對話框裡。只在有 modal 遮罩時做,而且只管鍵盤:指標按在通知上焦點照舊留在對話框。
 * 從對話框裡的輕量浮層(選單、下拉)進通知不停:它們照舊收起。
 * 這時按 `Esc` 只離開通知、不關對話框(`ds-canonical/references/keyboard-model-canonical.md`「`Esc` 一次只關最內層」:焦點所在的通知清單
 * 自己有一層 —— 展開的清單,sonner 用同一下收合);下一下才輪到對話框。沒有遮罩的非 modal Dialog / Sheet / FileViewer 同一條(user 2026-12-22 拍板)。
 *
 * 閘:`scripts/gates/browser/escape-and-focus-contract-invariant.mjs` F-toast-*。
 */

import { claimEscape } from '@/design-system/lib/overlay-escape'
import { MODAL_MASK_ATTR } from '@/design-system/lib/overlay-modal-mask'
import { outsidePressGuard } from '@/design-system/lib/press-run'

/** sonner 的通知清單(`<ol>`;2.0.8 `dist/index.mjs`) */
const TOAST_LIST_SELECTOR = '[data-sonner-toaster]'

/** 正在請清單把焦點還回去 —— 那一下焦點落在頁面上不是使用者離開浮層 */
let handingBack = false
export const isHandingBackToastFocus = (): boolean => handingBack

/** @internal 在通知清單裡(`lib/overlay-focus-return.ts` 找落點時不算通知) */
export const inToastList = (target: EventTarget | null): boolean => target instanceof Element && !!target.closest(TOAST_LIST_SELECTOR)

/** 焦點離開清單時還回去的那一步(進清單時記的);沒有 = 進來之前焦點不在任何一顆上 */
let giveBack: (() => void) | null = null

/** 焦點若在通知清單裡,先還給進清單之前的元素;不在就什麼都不做。 */
export function handBackToastFocus(doc: Document = document): void {
  const active = doc.activeElement
  if (!(active instanceof HTMLElement) || !inToastList(active)) return
  const back = giveBack // 失焦的那一下就清掉了,先拿
  handingBack = true
  try {
    active.blur()
    // sonner 記的是那一刻握著焦點的元素:它在小面板裡的話已經跟著收掉,還不回去
    back?.()
  } finally { handingBack = false }
}

/** 握著焦點的那一則自己消失(時間到)→ 同樣還回去。它從畫面拿掉的那一刻呼叫,節點還在;拿掉之後才還。 */
export function handBackFocusOfLeavingToast(item: Element): void {
  const back = item.contains(item.ownerDocument.activeElement) && giveBack // 拿掉的那一下就清掉了,先拿
  if (back) queueMicrotask(() => { if (!item.isConnected) back() }) // 還在 = 嚴格模式的模擬卸載
}

/** 焦點進清單的那一刻記下還給誰。`returnerTo` = `lib/overlay-focus-return.ts` 同名那一支(那一檔用到本檔,由呼叫端給,不互相 import;只給它「在不在清單裡」,不給清單本身)。回傳解除函式。 */
export function rememberToastFocusOrigin(returnerTo: (related: EventTarget | null, list: Pick<Node, 'contains'>) => (() => void) | null, doc: Document = document): () => void {
  const onFocusIn = ({ target, relatedTarget }: FocusEvent) => {
    if (inToastList(target)) giveBack = returnerTo(relatedTarget, { contains: inToastList }) ?? giveBack
  }
  doc.addEventListener('focusin', onFocusIn, { capture: true })
  return () => doc.removeEventListener('focusin', onFocusIn, { capture: true })
}

/** 指標按在清單外面、焦點還在清單裡 → 先還,再讓瀏覽器把焦點交給被按的那一格。回傳解除函式。 */
export function handBackToastFocusOnOutsidePress(doc: Document = document): () => void {
  const onPointerDown = (event: PointerEvent) => { if (!inToastList(event.target)) handBackToastFocus(doc) }
  doc.addEventListener('pointerdown', onPointerDown, { capture: true })
  return () => doc.removeEventListener('pointerdown', onPointerDown, { capture: true })
}

/**
 * 焦點離開清單 → 收合,倒數才會恢復。sonner 按 Alt+T 時展開(展開 = 暫停倒數),卻只在按 `Esc`、滑鼠移開時收合;Tab 出去、點別處、按 × 都不收,
 * 剩下的與之後新來的都不會消失。沒有參數可關,所以照它自己收合的那條路:替它送一次「滑鼠移開」,只到清單的外框為止,外面的元素收不到。
 * 滑鼠真的停在通知上時不送 —— 移開時 sonner 自己收。回傳解除函式。
 */
export function collapseToastListOnFocusLeave(doc: Document = document): () => void {
  const onFocusOut = (event: FocusEvent) => {
    if (!(event.target instanceof Element) || !inToastList(event.target) || inToastList(event.relatedTarget)) return
    // 切到別的視窗也會收到,那時焦點還在它身上,沒有離開;不往下傳,sonner 才不會把焦點搬走(搬走後切回來就一直留著)
    if (doc.activeElement === event.target) { event.stopPropagation(); return }
    giveBack = null
    if (inToastList(Array.from(doc.querySelectorAll(':hover')).pop() ?? null)) return
    event.target.dispatchEvent(new MouseEvent('mouseout', { bubbles: true, relatedTarget: event.target.closest('section') }))
  }
  doc.addEventListener('focusout', onFocusOut, { capture: true })
  return () => doc.removeEventListener('focusout', onFocusOut, { capture: true })
}

/** modal 開著時讓鍵盤進得了通知清單;有對話框開著時 `Esc` 只離開清單(檔頭「modal 開著時鍵盤也到得了通知」)。回傳解除函式。 */
export function letKeyboardReachToastOverModal(doc: Document = document): () => void {
  const root = doc.documentElement
  const view = doc.defaultView ?? window
  const modalOpen = () => doc.querySelector(`[${MODAL_MASK_ATTR}]`) !== null
  // Esc 的對象:任何開著的對話框,有沒有遮罩都算
  const dialogOpen = () => doc.querySelector('[role$="dialog"][data-state="open"]') !== null
  let pressing = false
  const hideFromFocusTrap = (event: FocusEvent, from: EventTarget | null, to: EventTarget | null) => {
    if (pressing || !inToastList(to) || !modalOpen()) return
    if (from instanceof Element && from.closest('[data-radix-popper-content-wrapper]')) return
    event.stopPropagation()
  }
  const onFocusIn = (event: FocusEvent) => hideFromFocusTrap(event, event.relatedTarget, event.target)
  const onFocusOut = (event: FocusEvent) => hideFromFocusTrap(event, event.target, event.relatedTarget)
  const onPressStart = (event: PointerEvent) => { pressing = inToastList(event.target) }
  const onPressEnd = () => { pressing = false }
  // Esc:window 捕獲階段先認領(早於 Radix 在 document 捕獲的監聽)→ sonner 在 document 冒泡時收合清單 → window 冒泡時把焦點還給對話框
  let leaving: KeyboardEvent | null = null
  const onEscapeCapture = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || !inToastList(doc.activeElement) || !dialogOpen()) return
    claimEscape(event)
    leaving = event
  }
  const onEscapeBubble = (event: KeyboardEvent) => {
    if (event !== leaving) return
    leaving = null
    handBackToastFocus(doc)
  }
  root.addEventListener('focusin', onFocusIn)
  root.addEventListener('focusout', onFocusOut)
  doc.addEventListener('pointerdown', onPressStart, { capture: true })
  doc.addEventListener('pointerup', onPressEnd, { capture: true })
  doc.addEventListener('pointercancel', onPressEnd, { capture: true })
  view.addEventListener('keydown', onEscapeCapture, { capture: true })
  view.addEventListener('keydown', onEscapeBubble)
  return () => {
    root.removeEventListener('focusin', onFocusIn)
    root.removeEventListener('focusout', onFocusOut)
    doc.removeEventListener('pointerdown', onPressStart, { capture: true })
    doc.removeEventListener('pointerup', onPressEnd, { capture: true })
    doc.removeEventListener('pointercancel', onPressEnd, { capture: true })
    view.removeEventListener('keydown', onEscapeCapture, { capture: true })
    view.removeEventListener('keydown', onEscapeBubble)
  }
}

/** Radix `onInteractOutside` 的兩種框外事件(指標按下 / 焦點移出;同它的 PointerDownOutsideEvent | FocusOutsideEvent) */
type OutsideInteractEvent = CustomEvent<{ originalEvent: PointerEvent }> | CustomEvent<{ originalEvent: FocusEvent }>

/** 接非 modal 浮層內容的 `onInteractOutside`:連點的後半段 → 不關(`lib/press-run.ts`,同 modal);其餘使用端的先跑;沒擋、而且這一下落在通知上(或通知正在把焦點還回去)→ 不關 */
export const withToastInteraction = /* @__PURE__ */ outsidePressGuard<PointerEvent | FocusEvent, OutsideInteractEvent>((press) => handingBack || inToastList(press.target))
