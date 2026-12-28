/**
 * @internal — 「連點的第二下以後,落在跟第一下不同的東西上」的唯一判斷(2026-12-28)。
 *
 * 根因:第一下讓畫面動了(對話框蓋上來、清單把選中的捲到中間、頁碼換一組),滑鼠沒動,底下已經是別的東西;連點的第二下就按在它身上。
 * 使用者只想點一次,所以那一下不算。次數用瀏覽器自己的(`MouseEvent.detail`,照系統設定的雙擊速度與位置),不自訂毫秒;
 * 同一個東西連點、隔久一點、換位置再按、鍵盤(`detail` 是 0)都照舊。
 * 各家對照住 `components/Dialog/dialog.spec.md`「A11y 預設」Overlay click。
 *
 * 使用者:`lib/overlay-modal-mask.ts`(點外面)、`components/TimePicker/time-columns.tsx`、
 * `patterns/horizontal-overflow/horizontal-overflow.tsx` `useRevealSelected`(分頁、標籤列、縮圖列)、`components/Pagination/pagination.tsx`(頁碼)。
 */

/** 這一串連點的第一下按在哪 */
let first: EventTarget | null = null
// 模組載入即掛:第一下按下時,第二下會落到的東西還沒出現,等它掛上才聽就漏掉了(同 hooks/use-input-modality.ts)
if (typeof window !== 'undefined') window.addEventListener('mousedown', (event) => { if (event.detail <= 1) first = event.target }, { capture: true })

/**
 * 這一下是連點的第二下以後,而且第一下不是按在 `thing`(一格、一項、一層)裡 → 不算按它。
 * 不給 `thing` = 比這一下按到的東西本身:點外面時按到的可能是包住第一下那顆鈕的外層,「裡面」會把它算成同一個。
 */
export const isStrayRepeat = (event: MouseEvent, thing?: Element): boolean =>
  event.detail > 1 && !(thing ? first instanceof Node && thing.contains(first) : event.target === first)
