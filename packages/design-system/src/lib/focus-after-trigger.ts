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
 * 關閉動畫期間仍掛著的隱形焦點護欄上(@radix-ui/react-popover 的 PopoverContentImpl 也呼叫 useFocusGuards),
 * 焦點消失一站。合一後兩者都照正本那一句:頁面上已經沒有下一站時,焦點留在觸發點。
 */

import { pickRovingTabStop } from '@/design-system/lib/roving-list-keyboard'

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
  const order = tabbableOrder(scope ?? trigger.ownerDocument.body, exclude)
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

/**
 * 浮層開啟落點認的控件:輸入框 / 文字框 / 原生下拉 / 按鈕 / DS 下拉的觸發欄位(Select / Combobox / DatePicker / TimePicker 是 `role="combobox"` 的 div,
 * 2026-12-04 前漏認 —— `select` 只比得到原生 `<select>`)。
 */
const OPEN_FOCUS_CONTROLS = ['input', 'textarea', 'select', 'button', '[role="combobox"]']

/**
 * roving 複合元件(Radix roving focus:RadioGroup = `radiogroup` 裡的 `radio`、SegmentedControl = toggle-group 的 `radiogroup` 裡的 `radio`(`@radix-ui/react-toggle-group` 1.2.2 起;1.1.x 的根是 `group`,所以根仍認 `group`)、
 * Tabs = `tablist` 裡的 `tab`)的項目與根。這類群組還沒被聚焦過時**每一項都是 tabindex=-1**(`@radix-ui/react-roving-focus` 項目
 * `tabIndex: isCurrentTabStop ? 0 : -1`,初始沒有 current),Tab 路上那一站是群組根(根 `tabIndex` 0,聚焦根時 Radix 把焦點轉給選中的那一項)——
 * 逐項看 tabindex 會把整組當成不在 Tab 路上(2026-12-05 b160 misc 規格核對 M1)。只認明寫 `role` 的項目:原生 `<input type="radio">` 照 `isTabbableElement` 的同名規則。
 */
const ROVING_ITEM = '[role="radio"],[role="tab"]'
const ROVING_ROOT = '[role="radiogroup"],[role="tablist"],[role="group"]'
const isSelectedRovingItem = (el: HTMLElement) => el.getAttribute('aria-checked') === 'true' || el.getAttribute('aria-selected') === 'true'
/** 群組裡能當落點的項目:可用、看得見(tabindex 不看 —— 那正是 roving 自己管的東西) */
const isUsableRovingItem = (el: HTMLElement) =>
  !el.matches(':disabled,[aria-disabled="true"]') && !el.closest('[inert],[aria-hidden="true"]') &&
  el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden'

/**
 * `el` 是 roving 複合元件的一項 → 回整組在 Tab 路上的停靠項:選中的那一項,沒有選中的落第一個可用項
 * (= 用 Tab 走進群組落的那一項;W3C APG 單選群組 / 分頁的鍵盤說明,原文與出處在 `components/Dialog/dialog.spec.md`「A11y 預設」開啟落點)。
 * 排序呼叫 `roving-list-keyboard.ts` `pickRovingTabStop`(全 DS「整串唯一的 Tab 停靠點」那一支),不另寫。
 * 不看「上次停過的那一項」:浮層內容每次打開重新掛上,Radix 的 current tab stop 也跟著歸零。
 * 整組沒有可用項(例:整組停用 —— Radix 根此時 tabIndex -1)→ null,往下一個控件找。
 * 不判根此刻的 tabIndex:開啟落點在內容剛掛上的那一刻跑,Radix 根的 tabIndex 要等項目登記完下一次 render 才從 -1 變 0。
 */
function rovingTabStopOf(el: HTMLElement): HTMLElement | null {
  if (!el.matches(ROVING_ITEM)) return null
  const root = el.parentElement?.closest<HTMLElement>(ROVING_ROOT)
  if (!root) return null
  const items = Array.from(root.querySelectorAll<HTMLElement>(ROVING_ITEM)).filter((item) => item.parentElement?.closest(ROVING_ROOT) === root)
  return pickRovingTabStop(items, { isCurrent: isSelectedRovingItem, isNavigable: isUsableRovingItem })
}

/**
 * Dialog / Sheet / Popover 開啟落點的唯一比對(2026-12-04 由三份選擇器合一;順序與理由住 `components/Dialog/dialog.spec.md`「A11y 預設」開啟落點,
 * Sheet / Popover 同一套):`scope` 裡(給了 `region` 就只看那一區)按文件順序第一個**此刻在 Tab 路上**的控件;`kind: 'button'` 只認按鈕(頁尾那一步)。
 * roving 複合元件(RadioGroup / SegmentedControl / Tabs)整組算一個控件,落它的停靠項(`rovingTabStopOf`,2026-12-05)。
 * 不算:停用(`:disabled` / `aria-disabled="true"`)、標題列的 ×(`data-dismiss`)、不在 Tab 路上(`isTabbableElement`:tabindex=-1、type=hidden、
 * 隱藏、inert)、在 `aria-hidden` 子樹裡。修前各寫一份 `input:not([disabled])…`:Select 給表單提交用的鏡像輸入框(aria-hidden + tabindex=-1)
 * 排在觸發欄位前面就被選中 —— 讀屏念不到名字、Enter / 方向鍵打不開清單、Tab 跳過那一格(b160 審查 N9 探針實測)。
 */
export function firstOpenFocusTarget(scope: HTMLElement, region: string | null, kind: 'control' | 'button' = 'control'): HTMLElement | null {
  const selector = (kind === 'button' ? ['button'] : OPEN_FOCUS_CONTROLS).map((k) => (region ? `${region} ${k}` : k)).join(',')
  for (const el of Array.from(scope.querySelectorAll<HTMLElement>(selector))) {
    if (el.matches('[aria-disabled="true"],[data-dismiss]') || el.closest('[aria-hidden="true"]')) continue
    if (isTabbableElement(el)) return el
    const rovingStop = rovingTabStopOf(el)
    if (rovingStop) return rovingStop
  }
  return null
}

/**
 * 呼叫端**先把彈出框同步關掉**(flushSync:modal 的 FocusScope 焦點鎖要先解除,可打字的輸入框要先換回顯示值),
 * 再呼叫這一支:焦點落到觸發點的下一站 / 上一站;頁面上已經沒有下一站 → 留在觸發點(X20)。
 * 呼叫端負責 preventDefault(瀏覽器預設的 Tab 會從彈出框的位置 —— 頁尾 —— 往下走)。
 * 回傳最後拿到焦點的元素。
 */
export function focusFromTrigger(trigger: HTMLElement, backward: boolean, exclude?: TabStopExclude): HTMLElement {
  const next = tabStopFromTrigger(trigger, backward, exclude) ?? trigger
  next.focus()
  // 焦點被同一個 task 裡的關閉流程拉走時(modal 選單的焦點鎖卸載),下一個 macrotask 再給一次
  if (next.ownerDocument.activeElement !== next) window.setTimeout(() => next.focus(), 0)
  return next
}
