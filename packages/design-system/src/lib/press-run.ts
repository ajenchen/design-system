/**
 * @internal — 「連點的第二下以後,落在跟第一下不同的東西上」的唯一判斷(2026-12-28)。
 *
 * 根因:第一下讓畫面動了(對話框蓋上來、清單把選中的捲到中間、頁碼換一組),滑鼠沒動,底下已經是別的東西;連點的第二下就按在它身上。
 * 使用者只想點一次,所以那一下不算。次數用瀏覽器自己的(`MouseEvent.detail`,照系統設定的雙擊速度與位置),不自訂毫秒;
 * 同一個東西連點、隔久一點、換位置再按、鍵盤(`detail` 是 0)都照舊。
 * 各家對照住 `components/Dialog/dialog.spec.md`「A11y 預設」Overlay click。同一支監聽也管「按在遮罩上焦點去哪」(同一節)。
 * 落在剛打開的對話框裡也一樣:連點「刪除」,第二下剛好按在確認框的「刪除」上,框一閃就真的刪了 → 裡面的東西收不到這一下的 mousedown、click、dblclick。
 *
 * 使用者:所有對話框裡面的那一下(本檔最後那個監聽)、浮層的「點外面」(本檔 `outsidePressGuard`,由 `lib/overlay-modal-mask.ts`、`lib/toast-focus.ts`、並存的 Dialog 與 FileViewer 接)、`components/TimePicker/time-columns.tsx`、
 * `patterns/horizontal-overflow/horizontal-overflow.tsx` `useRevealSelected`(分頁、標籤列、縮圖列)、`components/Pagination/pagination.tsx`(頁碼)。
 */

/**
 * 這一串連點的第一下按在哪、按下當時它在哪些東西裡;目前這一下是連點的後半段、而且按到的不是同一個東西 → 按到的那一個。
 * 「在不在裡面」問按下當時的路徑,不事後問:第一下按到的常當場被換掉(點字變成輸入框),那時它已經不在任何東西裡。
 * `home` = 第一下所在的那一層:導覽卡當場換成下一張是接著操作,不是新打開一層。只認導覽卡(兩張都有 `data-coachmark-content`),
 * 不比樣式:對話框的樣式全部一樣,「編輯」關掉換成「確定刪除?」會被當成同一張,第二下就真的刪了。
 */
let first: Element | undefined, home: Element | null, path: EventTarget[] = [], stray: Element | false | undefined, intruding: unknown
// 模組載入即掛:第一下按下時,第二下會落到的東西還沒出現,等它掛上才聽就漏掉了(同 hooks/use-input-modality.ts)
if (typeof window !== 'undefined') for (const type of ['mousedown', 'click', 'dblclick'] as const) window.addEventListener(type, (event) => {
  const target = event.target as Element
  if (type === 'mousedown') {
    if (event.detail <= 1) { first = target; home = target.closest?.('[role="dialog"]'); path = event.composedPath() }
    stray = target !== first && target
    const layer = stray && target.closest?.('[data-modal-mask], [data-coexistence-mask], [role="dialog"]')
    intruding = layer && !path.includes(layer) && !(home && !home.isConnected && [home, layer].every((el) => el.querySelector('[data-coachmark-content]')))
  }
  // 不交給那一層:在視窗上攔,比裡面任何一個處理函式都早。只擋第二下的 click、dblclick,第三下起照算。
  // mousedown 每一下都攔:焦點留在原本的落點(落在遮罩會掉到 body、空白處會移到外框),檢視器的圖正在縮到符合視窗也不會停在半路
  if (intruding && (type === 'mousedown' || event.detail === 2)) { event.preventDefault(); event.stopPropagation() }
  // 其餘按在遮罩上的(左、右、中鍵)當成按在對話框自己的空白處:照舊離開正在填的那一格,焦點到外框(遮罩的下一個兄弟)。
  // 照瀏覽器預設會掉到 body,而這一下不一定會關:右鍵不關;產品可以擋、可以先問「要捨棄嗎」。
  // 並存的遮罩可能分兩段,外段不在對話框旁邊,所以找此刻能用的那一張;AI 面板浮層的遮罩自己接(`agent-panel.tsx`):它開著時,底下對話框的遮罩連同上層都停用,找不到。`?.`:測試常對 `document` 派按下(`fireEvent.mouseDown(document)`),它沒有這兩支
  else if (type === 'mousedown') {
    const shell = target.matches?.('[data-modal-mask]') ? target.nextElementSibling
      : target.closest?.('[data-coexistence-mask]') && document.querySelector('[data-coexistence-mask]:not([inert], [inert] *) + [data-state="open"]')
    if (shell) {
      event.preventDefault();
      (shell as HTMLElement).focus({ preventScroll: true })
    }
  }
}, true)

/** 這一下是連點的第二下以後,而且第一下不是按在 `thing`(一格、一項、一顆)裡 → 不算按它 */
export const isStrayRepeat = (event: MouseEvent, thing: Element): boolean => event.detail > 1 && !path.includes(thing)

/**
 * 接浮層的「點外面」:連點的後半段 → 不關,也不交給使用端(那不是「點外面」);其餘使用端的先跑;沒擋、而且 `keeps` 認得這一下 → 不關。
 * 連點比的是按到的東西本身,不用 `isStrayRepeat`:按到的可能是包住第一下那顆鈕的外層,「裡面」會把它算成同一個。
 * 左鍵的點外面 Radix 等到 click 才問(`@radix-ui/react-dialog` 1.3 `deferPointerDownOutside`),那時這一下的 mousedown 已經來過;
 * 右鍵按下當場就問,觸控的連點次數各家瀏覽器給的不一樣 —— 兩種都照舊。
 */
export const outsidePressGuard = <P extends Event>(keeps: (press: P) => boolean) =>
  <E extends CustomEvent<{ originalEvent: P }>>(handler: ((event: E) => void) | undefined) => (event: E): void => {
    const press = event.detail.originalEvent as P & PointerEvent
    if (press.button || press.pointerType !== 'mouse' || press.target !== stray) {
      handler?.(event)
      if (event.defaultPrevented || !keeps(press)) return
    }
    event.preventDefault()
  }
