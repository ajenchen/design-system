/**
 * @internal — 「彈出框開著按 Tab:收起,焦點從觸發點往下 / 往上走一站」的**唯一**落點計算(2026-09-26 由兩份合一)。
 *
 * ── 規則住所 ─────────────────────────────────────────────────────────────────
 * `ds-canonical/references/keyboard-model-canonical.md`「彈出框開著時的 Tab 與 Esc」:
 *   「下一站一律從觸發點算」—— 彈出內容掛在 <body> 最末端(Portal),從選單項 / 選項往下走會掉到頁尾;
 *   「觸發點在對話框 / 面板裡時,照那個框的規則在框內繞圈;頁面上已經沒有下一站時,焦點留在觸發點」。
 * 消費者:`components/DropdownMenu/dropdown-menu-keyboard.ts`(選單,待辦總帳 B11)、
 *        `components/SelectMenu/select-menu-keyboard.ts`(單選下拉 Tab 選定後離開、多選面板內繞圈,B11)。
 *
 * ── 決定來源 ─────────────────────────────────────────────────────────────────
 * B11(`governance/planning/2026-09-25-interaction-and-hover-remediation.md`),user 逐字(附條件同意):
 * 「你確定這個符合我們一致的設計語言且不違背世界級的設計就這樣做」;合併為一份 = 同檔〇節「09-26 同意清單回覆」
 * 「按鍵規則合併」,user 逐字:「確保符合我們一致的設計語言且不違背世界級的設計且都有確保整個ds 是SSOT,避免漂移就照你建議做」。
 * 批次細節 X20(同意清單):「選單在對話框裡 Tab 繞圈;無下一站時留觸發鈕」。
 *
 * 2026-09-26 之前兩份平行實作各差一點:選單版認正 tabindex 排序、單選鈕群組、觸發點本身不在 Tab 路上的情形,
 * 到頁面邊緣時焦點留在觸發鈕;下拉版三者都不認,到頁面邊緣時交還瀏覽器 —— 那一下會落在 Radix 插在 <body> 首尾、
 * 關閉動畫期間仍掛著的隱形焦點護欄上(Popover 的由 DS 放,`components/Popover/popover.tsx` PageEdgeGuards),
 * 焦點消失一站。合一後兩者都照正本那一句:頁面上已經沒有下一站時,焦點留在觸發點。
 */

import { clipEdgesOf } from '@/design-system/lib/overlay-anchor-visibility'
import { compositeTabStopOf } from '@/design-system/lib/roving-list-keyboard'

/** 瀏覽器可能放進 Tab 順序的元素(候選;再經 `isTabbableElement` 過濾) */
const TABBABLE_CANDIDATES = [
  'a[href]', 'area[href]', 'button', 'input', 'select', 'textarea', 'iframe', 'summary', 'details',
  'audio[controls]', 'video[controls]', '[contenteditable]:not([contenteditable="false"])', '[tabindex]',
].join(',')

/** 呼叫端要排除的元素(例:正在關的那個彈出框本身 —— 關閉動畫期間還在 DOM 裡) */
export type TabStopExclude = (el: HTMLElement) => boolean

const hasTabIndexAttribute = (el: HTMLElement) => !Number.isNaN(Number.parseInt(el.getAttribute('tabindex') ?? '', 10))
const isEditableAttribute = (el: HTMLElement) => {
  const v = el.getAttribute('contenteditable')?.toLowerCase()
  return v === '' || v === 'true' || v === 'plaintext-only'
}

/**
 * 元素在 Tab 順序裡實際用的 tabindex 值(2026-11-27,workspace 第七輪 H39)。
 * 沒寫 tabindex 屬性的可編輯區(contenteditable)、`<details>`、有 controls 的影音:瀏覽器的 `tabIndex` 可能回 -1,
 * 自己按 Tab 卻照樣停在上面 —— 視為 0;寫了 `tabindex="-1"` 的照舊不在 Tab 路上。
 * 依據:focus-trap/tabbable `getTabIndex`
 * (https://github.com/focus-trap/tabbable/blob/7b065abbbfd4dc78b3d74ffc23648c9a9c60475c/src/index.js#L235-L258):
 * 「Also browsers do not return `tabIndex` correctly for contentEditable nodes;
 *  so if they don't have a tabindex attribute specifically set, assume it's 0.」
 * 實測 Chromium 147:沒寫 tabindex 的 contenteditable(含 plaintext-only)與沒有 summary 的 details 回 -1 但 Tab 會停;
 * audio / video[controls] 已回 0(tabbable 註解裡的舊 Chrome 行為),照同一範圍一併處理、不影響結果。
 * 修前用 `el.tabIndex < 0` 直接濾掉:選單開著按 Tab,焦點越過觸發鈕後面的富文字編輯區。
 */
function tabIndexOf(el: HTMLElement): number {
  if (el.tabIndex < 0 && !hasTabIndexAttribute(el) && (/^(AUDIO|VIDEO|DETAILS)$/.test(el.tagName) || isEditableAttribute(el))) return 0
  return el.tabIndex
}

/**
 * 這個元素此刻在不在頁面的 Tab 路上(照瀏覽器規則;判準對齊 Radix FocusScope `getTabbableCandidates` + `isHidden`)。
 * Radix 焦點護欄(body 首尾 tabindex=0 的隱形 span)不是頁面上的一站。
 */
export function isTabbableElement(el: HTMLElement): boolean {
  if (tabIndexOf(el) < 0) return false
  // 有 summary 的 details:停的是 summary,不是 details 本身(tabbable `isDetailsWithSummary`,同上檔 #L292-L299)
  if (el.tagName === 'DETAILS' && Array.from(el.children).some((c) => c.tagName === 'SUMMARY')) return false
  if (el.matches(':disabled')) return false
  if (el instanceof HTMLInputElement && el.type === 'hidden') return false
  if (el.closest('[inert],[data-radix-focus-guard]')) return false
  if (el.getClientRects().length === 0) return false
  if (getComputedStyle(el).visibility === 'hidden') return false
  // 同名單選鈕:有勾選的那顆才在 Tab 路上(全未勾時整組都算,往下落第一顆、往上落最後一顆 —— 瀏覽器行為)
  if (el instanceof HTMLInputElement && el.type === 'radio' && el.name && !el.checked) {
    const group = Array.from(el.ownerDocument.getElementsByName(el.name))
    if (group.some((n) => n instanceof HTMLInputElement && n.type === 'radio' && n.form === el.form && n.checked)) return false
  }
  return true
}

/** 範圍內的 Tab 順序:正 tabindex 先(由小到大),其餘照文件順序 */
export function tabbableOrder(scope: HTMLElement, exclude?: TabStopExclude): HTMLElement[] {
  const candidates = Array.from(scope.querySelectorAll<HTMLElement>(TABBABLE_CANDIDATES)).filter(
    (el) => isTabbableElement(el) && !exclude?.(el),
  )
  const positive = candidates.filter((el) => tabIndexOf(el) > 0).sort((a, b) => tabIndexOf(a) - tabIndexOf(b))
  return [...positive, ...candidates.filter((el) => tabIndexOf(el) === 0)]
}

/** 自己排 Tab 順序的區塊(DataTable 的捲動盒:捲動區停點的 DOM 位置不是它排的那一站) */
interface TabOrderRegion {
  /** 這一區在 DOM 裡的停點 → 真的走的順序(同一批元素,只換先後) */
  order: (stops: HTMLElement[]) => HTMLElement[]
  /** 就要把焦點放到這一區的這一站:回要帶的選項(例:停點不捲) */
  beforeFocus: (stop: HTMLElement) => FocusOptions | undefined
}
const tabOrderRegions = new Map<HTMLElement, TabOrderRegion>()

/** 登記一個自己排 Tab 順序的區塊,回傳取消登記。登記了,從彈出框離開時算的下一站就跟在那一區裡按 Tab 走的是同一份順序。 */
export function registerTabOrder(box: HTMLElement, region: TabOrderRegion): () => void {
  tabOrderRegions.set(box, region)
  return () => { if (tabOrderRegions.get(box) === region) tabOrderRegions.delete(box) }
}

/** `tabbableOrder` 再套上各區自己的順序;外層的區先排(格子裡再放一張表時,內層照自己的) */
function pageTabOrder(scope: HTMLElement, exclude?: TabStopExclude): HTMLElement[] {
  const order = tabbableOrder(scope, exclude)
  const regions = [...tabOrderRegions].filter(([box]) => scope.contains(box))
    .sort(([a], [b]) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))
  for (const [box, region] of regions) {
    const at = order.flatMap((el, i) => (box.contains(el) ? [i] : []))
    const moved = region.order(at.map((i) => order[i]))
    at.forEach((i, k) => { order[i] = moved[k] })
  }
  return order
}

/** 觸發點外層的對話框 / 面板(`role="dialog"` / `"alertdialog"`):Tab 本來就在那個框裡繞圈(W3C dialog pattern) */
function dialogScopeOf(trigger: HTMLElement): HTMLElement | null {
  return trigger.parentElement?.closest<HTMLElement>('[role="dialog"],[role="alertdialog"]') ?? null
}

/**
 * 從觸發點往下(或往上)的那一站 —— 等於「彈出框關著時,在觸發點上按同一個鍵會到的那一格」。
 * 觸發點在對話框 / 面板裡 → 只在那個框裡找,到頭繞回(W3C:"Like non-modal dialogs, modal dialogs contain their tab sequence."
 * https://github.com/w3c/aria-practices/blob/3f094fde1c81b25dfa69162563bf28d093f854d4/content/patterns/dialog-modal/dialog-modal-pattern.html#L28-L31
 * ;Radix Dialog / Popover 的 FocusScope loop);頁面層沒有下一站 → null。
 */
export function tabStopFromTrigger(trigger: HTMLElement, backward: boolean, exclude?: TabStopExclude): HTMLElement | null {
  const scope = dialogScopeOf(trigger)
  const order = pageTabOrder(scope ?? trigger.ownerDocument.body, exclude)
  const at = order.indexOf(trigger)
  let target: HTMLElement | undefined
  if (at !== -1) {
    target = order[backward ? at - 1 : at + 1]
  } else {
    // 觸發點本身不在 Tab 路上(例:tabindex=-1 的列上小按鈕)→ 跟瀏覽器一樣,以它在文件裡的位置為起點
    const flow = order.filter((el) => tabIndexOf(el) === 0)
    target = backward
      ? [...flow].reverse().find((el) => trigger.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_PRECEDING)
      : flow.find((el) => trigger.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING)
  }
  if (target) return target
  if (scope && order.length > 0) return backward ? order[order.length - 1] : order[0]
  return null
}

const fitsNow = (text: Element | null): boolean => text !== null && text.scrollWidth <= text.clientWidth

/**
 * 欄位裡握著焦點的零件不見了、欄位裡又沒有別的停點 → 焦點交給誰:欄位本身;欄位自己也停不住(停用)→ 它原來位置的下一站,沒有才上一站
 *(keyboard-model-canonical.md「關了之後焦點去哪」同一個順序;對話框的關閉鈕 × 不算)。
 */
export function focusTargetOutside(part: HTMLElement): HTMLElement | null {
  // 剛放回來的標籤還記著收起來前的截斷,重量完停點就拿掉:自己裡面的不算,同時變寬的隔壁標籤列裡、此刻字放得下的也不算(列外的標籤 = 產品自己設的停點,照算)
  const skip: TabStopExclude = (el) => part.contains(el) || el.matches('[data-dismiss]') || fitsNow(el.querySelector('[data-overflow-list] :scope[data-tag-root] > [data-tag-text]'))
  return part.closest<HTMLElement>('[tabindex="0"]') ?? tabStopFromTrigger(part, false, skip) ?? tabStopFromTrigger(part, true, skip)
}

/**
 * 浮層開啟落點認的控件:輸入框 / 文字框 / 原生下拉 / 按鈕 / DS 下拉的觸發欄位(Select / Combobox / DatePicker / TimePicker 是 `role="combobox"` 的 div,
 * 2026-12-04 前漏認 —— `select` 只比得到原生 `<select>`)/ 沒有搜尋框的 Command 清單(它自己在 Tab 路上,`components/Command/command-row-roles.ts` `useListTabStop`;有搜尋框的 tabindex 是 -1,不算)/
 * 滑桿與評分(`role="slider"`)/ 上傳拖放區(BL-1450:修前漏認這三種,放第一欄時焦點跳到第二欄)。
 */
const OPEN_FOCUS_CONTROLS = ['input', 'textarea', 'select', 'button', '[role="combobox"]', '[role="slider"]', '[data-file-upload-owner]', '[cmdk-list]']
const OPEN_FOCUS_INFO = '[data-slot="info-tooltip"]'
/**
 * 上面那一份裡「可以填的欄位」:DS 的欄位控件(單選鈕的狀態是 checked / unchecked;分段按鈕也是 `role="radio"`、狀態是 on / off,放在 `Field` 外面 = 換看法,不算);還在檢視樣子的欄位停的是一顆按鈕(就地編輯;已經有值的連結欄 = 欄位框裡的鉛筆,`data-field-orientation` 是 Field 那一層、不是框),也算;
 * 放在 `Field` 控件格裡的一律算。唯讀的不能填;表格的列(列首選取框、格子)、導覽列(分頁列的「每頁筆數」)、工具列的按鈕與下拉(排序、檢視切換)不是表單欄位
 */
const OPEN_FOCUS_FIELDS = 'input,textarea,select,[role="combobox"],[role="radiogroup"] [data-state$="checked"],[role="checkbox"],[role="switch"],[role="slider"],[data-file-upload-owner],[data-editable] > button,[data-field-mode="edit"]:not([data-field-orientation]) button,[data-field-slot="control"] *'
const NOT_TO_FILL = '[readonly],[aria-readonly="true"],[role="row"],tr,nav,[data-toolbar] :is(button,[role="combobox"]:not(input))'
/** 按一下就改掉的(開關、勾選框、標籤鈕):不為了它越過前面的按鈕、分頁。按住 Enter 打開浮層時,停在上面會順手把它切掉;單選、評分、滑桿實測不會 */
const TOGGLES = '[role="checkbox"],[role="switch"],[type="checkbox"],[aria-pressed]'

/** 打開當下不用捲就看得到(露出一半以上):中心點在每一層捲動區裡。不看視窗 —— 滑進來的面板、還沒定位的浮層此刻整個在畫面外 */
const seenOnOpen = (el: HTMLElement): boolean => {
  const { left, right, top, bottom } = el.getBoundingClientRect(), x = (left + right) / 2, y = (top + bottom) / 2
  return clipEdgesOf(el).every((clip) => x >= (clip.left ?? x) && x <= (clip.right ?? x) && y >= (clip.top ?? y) && y <= (clip.bottom ?? y))
}

/**
 * Dialog / Sheet / Popover 開啟落點的唯一比對(2026-12-04 由三份選擇器合一;順序與理由住 `components/Dialog/dialog.spec.md`「A11y 預設」開啟落點,
 * Sheet / Popover 同一套):`scope` 裡(給了 `region` 就只看那一區)按文件順序第一個**此刻在 Tab 路上**、看得到的可填欄位(`OPEN_FOCUS_FIELDS`),沒有(或那一欄是開關、勾選框)才第一個控件;`kind: 'first'` 不讓欄位優先、就是第一個控件;`kind: 'button'` 只認按鈕(頁尾那一步)。
 * roving 複合元件(RadioGroup / SegmentedControl / Tabs)整組算一個控件,落它的停靠項(選中的 → 第一個可用的;`lib/roving-list-keyboard.ts` `compositeTabStopOf`,
 * W3C APG 單選群組 / 分頁的鍵盤說明,原文與出處在 `components/Dialog/dialog.spec.md`「A11y 預設」開啟落點)。
 * 說明圖示 ⓘ(InfoTooltip,`FieldLabel info` 那一顆)不算控件(BL-1450:它是給資訊的,打開表單是要填欄位);各浮層的其他步驟都落空才用 `kind: 'info'` 找它。
 * 不算:停用(`:disabled` / `aria-disabled="true"`;清單 = 沒有一列可選)、標題列的 ×(`data-dismiss`)、不在 Tab 路上(`isTabbableElement`:tabindex=-1、type=hidden、
 * 隱藏、inert)、在 `aria-hidden` 子樹裡。修前各寫一份 `input:not([disabled])…`:Select 給表單提交用的鏡像輸入框(aria-hidden + tabindex=-1)
 * 排在觸發欄位前面就被選中 —— 讀屏念不到名字、Enter / 方向鍵打不開清單、Tab 跳過那一格(b160 審查 N9 探針實測)。
 */
export function firstOpenFocusTarget(scope: HTMLElement, region: string | null, kind: 'control' | 'first' | 'button' | 'info' = 'control'): HTMLElement | null {
  const selector = { control: OPEN_FOCUS_CONTROLS, first: OPEN_FOCUS_CONTROLS, button: ['button'], info: [OPEN_FOCUS_INFO] }[kind].map((k) => (region ? `${region} ${k}` : k)).join(',')
  let first: HTMLElement | null = null
  for (const el of Array.from(scope.querySelectorAll<HTMLElement>(selector))) {
    if (el.matches('[aria-disabled="true"],[data-dismiss]') || el.closest('[aria-hidden="true"]')) continue
    if (el.hasAttribute('cmdk-list') && !el.querySelector('[cmdk-item]:not([aria-disabled="true"])')) continue
    if (kind !== 'info' && el.matches(OPEN_FOCUS_INFO)) continue
    const stop = isTabbableElement(el) ? el : compositeTabStopOf(el)
    if (!stop) continue
    if (kind !== 'control') return stop
    if (stop.matches(OPEN_FOCUS_FIELDS) && !stop.closest(NOT_TO_FILL) && seenOnOpen(stop)) return stop.matches(TOGGLES) ? first ?? stop : stop
    first ??= stop
  }
  return first
}

/**
 * 用 `close` **把彈出框同步關掉**(要包 flushSync:modal 的 FocusScope 焦點鎖要先解除,可打字的輸入框要先換回顯示值),
 * 焦點再落到觸發點的下一站 / 上一站;頁面上已經沒有下一站 → 留在觸發點(X20)。
 * 觸發點跟著彈出框一起卸掉(表格的格子:選好就換回顯示的樣子)→ 用關掉之前算好的那一站。關掉之後才拿它去比先後不行:
 * 它已經不在文件裡,誰先誰後由瀏覽器自己決定,每次不一定(https://dom.spec.whatwg.org/#dom-node-comparedocumentposition)。
 * 呼叫端負責 preventDefault(瀏覽器預設的 Tab 會從彈出框的位置 —— 頁尾 —— 往下走)。
 */
export function focusFromTrigger(trigger: HTMLElement, backward: boolean, close: () => void, exclude: TabStopExclude): void {
  const stop = (skip: TabStopExclude) => tabStopFromTrigger(trigger, backward, skip)
  const before = stop((el) => exclude(el) || trigger.contains(el.parentElement)) // 欄位裡面的(搜尋框)會一起卸掉,不算
  close()
  const next = (trigger.isConnected ? stop(exclude) : before) ?? trigger
  const land = () => next.focus({ preventScroll: [...tabOrderRegions].filter(([box, region]) => box.contains(next) && region.beforeFocus(next)).length > 0 })
  land()
  // 焦點被同一個 task 裡的關閉流程拉走時(modal 選單的焦點鎖卸載),下一個 macrotask 再給一次
  if (next.ownerDocument.activeElement !== next) window.setTimeout(land, 0)
}
