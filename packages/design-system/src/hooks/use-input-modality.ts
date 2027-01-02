import * as React from "react"
import { isTextEntryElement } from "@/design-system/lib/roving-list-keyboard"

/**
 * **最後一次搬動「反白」的是誰**(SSOT:ds-canonical/references/focus-canonical.md 規則一「兩類元件」+ 規則二)。
 *
 * 2026-09-26 起本檔只剩這一個訊號。原本的第一個訊號 `useInputModality()`(最近一次輸入是鍵盤還是指標,WICG `:focus-visible`
 * 啟發式,給常駐清單的虛擬游標)唯一的消費者是 TreeView 的 `showRing`;2026-09-25 TreeView 改成列上的真焦點(待辦總帳 B9、
 * 批次細節 X8「樹改真焦點」),框改由瀏覽器的 `:focus-visible` 決定,那個訊號就沒有任何消費者了 —— 留著 = 一份沒人讀的第二套判準,
 * 下一個人會以為常駐清單還有兩種畫框依據。刪除依據:待辦總帳〇節「09-26 同意清單回覆」(同意的清單含「按鍵規則合併」與 X8),
 * user 逐字:「確保符合我們一致的設計語言且不違背世界級的設計且都有確保整個ds 是SSOT,避免漂移就照你建議做」。
 * 常駐清單(TreeView / Sidebar / FileUpload 檔案清單)現在全部是真焦點 + `focus-visible:`,不需要這裡。
 * 2026-09-30 另加 `getLastUserInput()`(最近一次使用者輸入是鍵盤還是指標、按在哪個元素):**不是**第二套畫框判準 ——
 * 只給由程式放焦點的那幾步(浮層收起後還焦點、移除或搬走一項後接力)判斷這次是不是指標造成的(見下方該段)。
 *
 * `useCursorMover()` + `markPointerGrab()` —— 給會搶反白的浮層選單(cmdk / Radix Menu)。
 *    這類選單裡反白只有一個主人:滑鼠移過項目就把反白搶走(cmdk `onPointerMove → select()` /
 *    Radix `onPointerMove → item.focus()`),鍵盤方向鍵再搶回來;兩種畫法(滑鼠 → 底色、鍵盤 → 框)永遠不同時出現。
 *    所以這裡**滑鼠移過項目要算**(那就是搶),但**滑鼠停著不算**(只有移動才會觸發 pointermove)——
 *    這一點與瀏覽器的 `:focus-visible` 啟發式相反(那個只看按下,不看移動)。項目在 `onPointerMoveCapture` 呼叫 `markPointerGrab`,
 *    keydown 統一在 window 捕獲階段記成鍵盤 ——
 *    **但在文字輸入框裡打字不算搬游標**(2026-09-10 user:「我滑鼠點擊輸入框然後輸入a,在點擊鍵盤上的backspace按鈕，之後選單上會出現鍵盤焦點的藍色邊框？這是合理的嗎？」):
 *    字元 / Backspace / Delete / 空白 是在編輯文字,反白跳到第一個符合項是函式庫的自動落點(cmdk `search` 一變就
 *    `schedule(1, selectFirstItem)`),沒有人「搬」它;只有方向鍵 / Home / End / PageUp / PageDown / Tab / Esc 才算鍵盤搬游標。
 *    世界級同判:React Aria `useFocusVisible` 對文字輸入框只認 Tab / Escape 為會顯示焦點的鍵(`FOCUS_VISIBLE_INPUT_KEYS`);
 *    MUI Autocomplete 只在 `reason === 'keyboard'`(方向鍵)才加 `focusVisible`,打字後的 autoHighlight 不加;
 *    Ant rc-select 在 searchValue 一變就 `setActive(第一項)`、樣式是 `optionActiveBg` 底色、`outline: none`。
 *    所以打字後的自動落點用「開啟那一下」的來歷畫:滑鼠點進輸入框 → 底色;Tab 進來 → 框。
 *    DS 代發給 cmdk 根的鍵(`dispatchRelayedKey`,見下方)也不算:使用者按的那一下已經依上面的規則記過了(2026-09-30)。
 *    2026-09-09 user:「滑鼠會搶反白的元件,搶完之後,那鍵盤是否可以再搶回?且搶回去之後原本滑鼠的 hover 樣式即會消失
 *    直到滑鼠又搶回來才會再出現,且滑鼠的搶應該是包括鍵盤焦點一起搶吧?」—— 三題都是「對」,一手來源見 focus-canonical Sources。
 *
 * 由來(2026-09-08 user 抓到):滑鼠點開 Select,已選項立刻出現鍵盤焦點框。
 * 根因是 cmdk 開啟時把游標放在已選項上,而「已選 + 游標」的畫框規則沒有模態條件。
 * 同款在 DropdownMenu / AgentPanel 歷史清單各一份,TreeView 自帶一份 `isKeyboardRef` ——
 * 四份各自實作 = 四份 SSOT(M17),收攏到這裡(TreeView 那一份之後已隨改真焦點退役,見上)。
 *
 * 監聽掛在 **window** 的 capture 階段,**模組載入即安裝**(有 `window` 才裝,SSR 安全)。
 * 為什麼是 window 不是 document(2026-10-14 審查抓到):捕獲順序是 window → document → …,同一層照掛上的先後。
 * DS 有自己掛在 window 捕獲階段、而且**當場**讀 `getLastUserInput()` 的監聽(`lib/overlay-escape.ts` `useEscapeRegion` 收 Esc → AI agent 浮層關閉 →
 * `AgentPanelDock` 判斷這次是不是鍵盤關的、要不要把焦點還給入口鈕)。掛在 document 時,那一下 Esc 還沒被記下來就被讀了,讀到的是上一次輸入:
 * 先用滑鼠點進面板再按 Esc,焦點掉到 body。模組載入一定早於任何元件的 effect,所以掛在 window 就**結構上**先於所有 DS 的 window 監聽(不是靠運氣)。
 * 第一版是「第一個消費者掛載時才安裝」——實測會漏:鍵盤開啟選單時,Tab / ArrowDown 都發生在
 * 選單項目掛載**之前**,沒被觀察到,項目掛上時模態還是初始值 pointer,已選項就沒框
 * (2026-09-08 閘的 C 路徑當場紅)。WICG polyfill 也是載入即裝。
 *
 * 另外訂閱當下若還沒觀察到任何輸入(模組載入晚於使用者互動時會這樣),
 * 用瀏覽器自己的 `document.activeElement.matches(':focus-visible')` 當種子 ——
 * 「它就是『這次聚焦該不該給可見指示』的權威答案」。
 */
export type InputModality = "keyboard" | "pointer"

let cursorMover: InputModality = "pointer"
let observedAnyInput = false
const moverListeners = new Set<() => void>()
/** 純修飾鍵不搬反白;其餘任何鍵(含 cmdk 的 ⌘↓ / Ctrl+N、Radix 的 typeahead)都可能搬,所以不沿用 WICG 的修飾鍵排除 */
const MODIFIER_KEYS = new Set(["Shift", "Meta", "Alt", "Control", "CapsLock", "Fn", "OS"])
/** 在文字輸入框裡仍算「搬游標」的鍵;其餘(字元、Backspace、Delete、空白、Enter…)是在編輯文字,不改反白來歷。 */
const CURSOR_KEYS_IN_TEXT_ENTRY = new Set(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End", "PageUp", "PageDown", "Tab", "Escape"])
// 「是不是文字輸入」的判準與清單鍵盤共用一份(lib/roving-list-keyboard.ts `isTextEntryElement`;2026-09-26 前本檔另有一份)
const isTextEntryTarget = (target: EventTarget | null) => target instanceof Element && isTextEntryElement(target)
// Chromium 在內容捲動後會補發一個**座標不變**的 pointermove(讓 :hover 重新計算),那不是使用者在搶;
// 只有座標真的變了才算滑鼠在動。
let lastPointerX = NaN
let lastPointerY = NaN
let lastPointerMoveWasReal = false

function setMover(next: InputModality) {
  if (cursorMover === next) return
  cursorMover = next
  moverListeners.forEach((l) => l())
}

// ── DS 代發的鍵不是使用者按的(2026-09-30)──
// 觸發欄位與浮層清單分屬兩棵 DOM 子樹,DS 會把鍵「代發」給 cmdk 根:觸發欄位內搜尋框的 ↑ ↓ Enter
// (SelectMenu/select-menu-keyboard.ts `forwardKeyToListbox`)、打字 / 游標弄丟後把反白放回第一項的 Home
// (Command/command.tsx `moveCursorToFirstOption`)。使用者按的那一下已在觸發欄位上依上面的規則記過了(打字不算、方向鍵算),
// 代發的那一份目標是 cmdk 根(不是文字輸入框),不排除就會被記成「鍵盤搬了游標」—— 打字後的自動落點冒出鍵盤框,
// 正是檔頭 2026-09-10 user 抓的那件事。判準**只認 DS 自己代發的那一顆事件**(WeakSet 身分),不拿 `isTrusted` 當代理:
// 測試 / 自動化工具派送的鍵同樣 isTrusted=false,卻代表使用者在按(M37)。
const relayedKeyEvents = new WeakSet<Event>()

/**
 * @internal — 只給 DS 自己的鍵盤橋接用(SelectMenu `forwardKeyToListbox`、Command `moveCursorToFirstOption`):代發一顆 keydown 給 `target`
 * (冒泡、可取消),並標記為「不是使用者按的」;回傳該事件(呼叫端可看 defaultPrevented)。不進 root 出口 —— 公開它等於讓任何程式
 * 送出 DS 當成「不是使用者按的」鍵(r1b OTH-07)。
 */
export function dispatchRelayedKey(target: EventTarget, key: string): KeyboardEvent {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
  relayedKeyEvents.add(event)
  target.dispatchEvent(event)
  return event
}

/** @internal — 這顆 keydown 是不是 DS 自己代發的(`dispatchRelayedKey`);Command 用它分辨「程式把游標放回第一項」的 Home(BL-003)。 */
export function isRelayedKey(event: Event): boolean {
  return relayedKeyEvents.has(event)
}

// ── 最近一次「使用者」輸入是什麼、按在哪(2026-09-30)──
// 給由程式放焦點的那幾步(浮層收起後還給開啟者、移除或搬走一項後接力)判斷這次是不是指標造成的(lib/overlay-focus-return.ts `handFocusTo`):
// 指標 → 放焦點時不畫鍵盤框;鍵盤(Enter / Esc)→ 照瀏覽器啟發式畫框。與上面的反白來歷是兩件事:
// 在文字輸入框裡打字不搬反白,但仍是一次鍵盤輸入 —— 這裡記的是「使用者最後動的是哪一種輸入裝置、按在哪個元素上」,不排除打字。
// DS 代發的鍵(dispatchRelayedKey)同樣不算,理由同上。
/** `shortcut` = 那一鍵是快捷鍵(`isShortcutKey`),不是在打字。`path` = 那一下由內到外的每一層,各記同一層裡排在它前面的那一個:按在的那一顆同一下就被拿掉時,只剩它看得出原來在哪(lib/overlay-focus-return.ts `openerJustRemoved`)。`focus` = 按下(只有指標)那一刻握著焦點的是誰:選單、小面板在同一下就收掉,之後問不到了(同檔 `cameFrom`)。`focusAtClick` = 那一下的 click 送出時握著焦點的是誰(同檔 `lastPressed`)。`handed` / `back` / `standIn` = 同檔記在這一下上的:DS 自己交出去的焦點、其中浮層收起還回去的(不捲動畫面;刪掉一項後接力的照樣捲進來)、[格子(或重掛後的同一顆), 它暫時替著握焦點的那一顆];再按一下就是新的一份,不用清。 */
type LastUserInput = { readonly kind: InputModality | null; readonly target: EventTarget | null; readonly shortcut?: boolean; readonly path: readonly { readonly el: Element; readonly prev: Element | null }[]; readonly focus?: Element | null; focusAtClick?: Element | null; handed?: Element; back?: Element; standIn?: readonly [Element, HTMLElement] }
const pathOf = (e: Event): LastUserInput["path"] => e.composedPath().flatMap((node) => (node instanceof Element ? [{ el: node, prev: node.previousElementSibling }] : []))
let lastUserInput: LastUserInput = { kind: null, target: null, path: [] }
/**
 * @internal — 只給 DS 判斷「這次收起是不是指標造成的」用(`lib/overlay-focus-return.ts` `returnFocusToOpener`、AgentPanel 入口鈕):
 * 最近一次使用者輸入(keydown / pointerdown,都在 window capture 階段、模組載入即掛的監聽裡記 —— 早於任何 DS 監聽;還沒有任何輸入 → kind null)。
 */
export function getLastUserInput(): LastUserInput {
  return lastUserInput
}

/** 文字欄位自己的編輯組合(全選 / 剪貼 / 復原):按了 Ctrl / ⌘ 仍是在編輯,不是快捷鍵 */
const EDITING_COMBO_KEYS = new Set(["a", "c", "v", "x", "y", "z", "Backspace", "Delete"])
/** 帶 Ctrl / ⌘ / Alt 的組合或功能鍵。AltGr 與 Mac 的 ⌥ + 字母是在打特殊字元,不算。 */
function isShortcutKey(e: KeyboardEvent): boolean {
  if (/^F\d+$/.test(e.key)) return true
  if (MODIFIER_KEYS.has(e.key) || e.getModifierState("AltGraph")) return false
  if (e.ctrlKey || e.metaKey) return !EDITING_COMBO_KEYS.has(e.key.length === 1 ? e.key.toLowerCase() : e.key) && !CURSOR_KEYS_IN_TEXT_ENTRY.has(e.key)
  return e.altKey && /^[a-z0-9]$/i.test(e.key)
}

let keyCount = 0
/**
 * @internal — 到現在按過幾次功能鍵(Tab、方向鍵、Enter、退格、Esc …;打字與空白鍵不算,輸入法組字時瀏覽器報成 `Process` 的算)。拿兩個時間點的數字比 = 中間使用者有沒有再用鍵盤走動:
 * 程式把焦點放到一段字上時,`TruncatedText` 靠它分辨那段字是最後一次按鍵之前就在、還是之後才出現的。記次數不記 `LastUserInput` 那一份:那一份帶著元素,久存會讓換掉的畫面收不回記憶體。
 */
export const getKeyCount = () => keyCount
function onKeyDown(e: KeyboardEvent) {
  if (relayedKeyEvents.has(e)) return
  if (e.key?.length > 1) keyCount++
  observedAnyInput = true
  lastUserInput = { kind: "keyboard", target: e.target, shortcut: isShortcutKey(e), path: pathOf(e) }
  // 反白來歷:修飾鍵不算;在文字輸入框裡打字(非游標鍵)不算(見檔頭)
  const typing = isTextEntryTarget(e.target) && !CURSOR_KEYS_IN_TEXT_ENTRY.has(e.key)
  if (!MODIFIER_KEYS.has(e.key) && !typing) setMover("keyboard")
}
const onClick = () => { lastUserInput.focusAtClick = document.activeElement }
function onPointerDown(e: PointerEvent) {
  observedAnyInput = true
  lastUserInput = { kind: "pointer", target: e.target, path: pathOf(e), focus: document.activeElement }
  setMover("pointer")
}
function onPointerMove(e: PointerEvent) {
  // 每次滑鼠移動都會跑到這裡,所以不配置物件 —— 兩個數字分開存,省掉每一動一顆垃圾。
  lastPointerMoveWasReal = !isPointerStill(e)
  lastPointerX = e.clientX
  lastPointerY = e.clientY
}

// **keydown / pointerdown 掛在模組頂層;只有 pointermove 惰性掛。**
//
// 2026-09-14:我一度把三個都改成「有人訂閱才掛」,理由是「呼叫 markPointerGrab 的元件都在同一棵樹裡
// 呼叫 useCursorMover,語意等價」。**那是錯的**,CI 當場抓到(test:virtual-cursor-modality 的
// Select / SelectMenu / PeoplePicker F 三條):模組層監聽的存在意義正是**在任何元件訂閱之前就已經在看** ——
// 使用者「點開選單」那一下的 pointerdown 發生在選單掛載之前,惰性掛就漏掉它,模態沒被記成指標,
// 接著在搜尋列打字就被判成鍵盤,冒出不該有的焦點框。
//
// 這兩個只在真的按鍵 / 真的按下指標時開火,一次互動一次,成本可以忽略 —— 放回頂層。
// 真正貴的是 pointermove(隨滑鼠持續開火),而它只餵 `lastPointerMoveWasReal` 給 markPointerGrab;
// 呼叫 markPointerGrab 的 command.tsx / dropdown-menu.tsx 都在同一棵樹裡呼叫 useCursorMover,
// 所以它惰性掛是安全的 —— 指標搶得到反白時必定早已有訂閱者。掛上後不再卸載。
// 掛在 window(不是 document):理由見檔頭「監聽掛在 window 的 capture 階段」—— 必須早於元件 effect 掛上的 window 捕獲監聽。
if (typeof window !== "undefined") {
  window.addEventListener("keydown", onKeyDown, true)
  window.addEventListener("pointerdown", onPointerDown, true)
  window.addEventListener("click", onClick, true)
}
let _movingHooked = false
function ensureListening() {
  if (_movingHooked || typeof document === "undefined") return
  _movingHooked = true
  document.addEventListener("pointermove", onPointerMove, true)
}

function seedFromFocusVisible() {
  ensureListening()
  if (observedAnyInput || typeof document === "undefined") return
  const active = document.activeElement
  if (active && active !== document.body && active.matches(":focus-visible")) cursorMover = "keyboard"
}
function subscribeMover(cb: () => void) {
  seedFromFocusVisible()
  moverListeners.add(cb)
  return () => { moverListeners.delete(cb) }
}
const getMoverSnapshot = () => cursorMover
const getServerSnapshot = (): InputModality => "pointer"

/**
 * @internal — 同 `useCursorMover`,但在事件處理當下同步讀(不等 re-render):Radix Menu 滑鼠移過的那一下,
 * `markPointerGrab` 記下指標之後緊接著就把焦點搬到項目上,這時 hook 的值還是上一次 render 的(DropdownMenu 停用原因 Tooltip 用,BL-003)。
 */
export function getCursorMover(): InputModality {
  return cursorMover
}

/** 最後一次搬動反白的是鍵盤還是指標(給會搶反白的浮層選單:cmdk / Radix Menu 的項目)。 */
export function useCursorMover(): InputModality {
  return React.useSyncExternalStore(subscribeMover, getMoverSnapshot, getServerSnapshot)
}

/**
 * 會搶反白的項目在 `onPointerMoveCapture` 呼叫:滑鼠**移過**這一列 = 指標把反白搶走。
 * capture 階段是為了搶在 cmdk / Radix 自己的 `onPointerMove`(它們在這一下把反白搬過來)之前記下來歷,
 * 同一次 render 就能用對的畫法;cmdk 會覆寫 consumer 的 `onPointerMove`,capture 版不會被蓋掉。
 * 座標沒變的 pointermove(捲動後瀏覽器補發的)不算。
 */
export function markPointerGrab(_e?: { pointerType?: string }) {
  if (!isRealPointerMove()) return
  observedAnyInput = true
  setMover("pointer")
}

/**
 * @internal — 這一下 pointermove 是不是滑鼠真的在動(座標變了;捲動後瀏覽器補發的、座標不變的那一下不算)。只讀、不改反白來歷。
 * 與 markPointerGrab 同一個判準;Command 根判「指標移到停用項上 → 清掉反白」用(components/Command/command-pointer-release.ts `useCursorReleaseOnDisabledPointer`,BL-134)——
 * 捲動清單時指標底下換成停用項,不算使用者把指標移過去。呼叫端必須在已訂閱 `useCursorMover` 的樹裡(pointermove 監聽惰性掛,見上)。
 */
export function isRealPointerMove(): boolean {
  return lastPointerMoveWasReal
}

/**
 * @internal — 這一下的座標跟最後一次移動一樣:滑鼠「離開」某個元素、其實沒動,是內容在它底下動(瀏覽器補發的)。
 * 真的移開時,離開事件比 pointermove 早到、帶著新的座標,所以不一樣。手指抬起時座標也一樣,那是真的離開 —— 呼叫端看去處分辨(抬起沒有去處)。訂閱前提同 `isRealPointerMove`。
 */
export function isPointerStill({ clientX, clientY }: Pick<PointerEvent, "clientX" | "clientY">): boolean {
  return clientX === lastPointerX && clientY === lastPointerY
}
