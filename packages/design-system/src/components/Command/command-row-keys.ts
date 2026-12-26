/**
 * @internal — Command 清單「列上可聚焦的東西」的鍵盤路(command.tsx 的根 onKeyDown 呼叫;由 command.tsx 搬出,行為不變)。
 */
import * as React from "react"
import { isImeComposing } from "@/design-system/lib/ime-composition"
// 「列上有小按鈕的一串」鍵盤路線的唯一判定(與 Sidebar / TreeView / FileUpload 共用)
import {
  adjustsWithVerticalKeys,
  isCaretAtEnd,
  isTextEntryElement,
  listRovingControls,
  releasesArrowRight,
  resolveRovingKey,
} from "@/design-system/lib/roving-list-keyboard"

// ── 鍵盤:列上可聚焦的東西(2026-09-25 待辦總帳 B9「路線乙」)──
// 決策出處 = governance/planning/2026-09-25-interaction-and-hover-remediation.md B9(該列點名「AI 面板對話紀錄列」與「多選找人頭像」,
// 兩者都是 cmdk 清單的列),user 逐字(附條件同意,條件查證成立記在同列):「確定建議符合我們一致的設計語言且不違背世界級的設計就照建議」。
// 規則 SSOT = ds-canonical/references/keyboard-model-canonical.md「列上有小按鈕的一串」;按鍵表住 command.spec.md「A11y」;
// 判定 = lib/roving-list-keyboard.ts `resolveRovingKey`(2026-09-26 與 Sidebar / TreeView / FileUpload 四份合一,同檔〇節「按鍵規則合併」)。
// 2026-09-25 前:列裡的東西(AgentPanel 歷史列的改名 / 刪除、SelectMenu 人員選項的頭像名片)每一個都各佔一站。
//
// cmdk 清單的「目前這一項」= 反白列(虛擬游標),DOM 焦點平常停在搜尋框(沒有搜尋框時停在清單)——這個位置叫 home。
// 所以路線乙的「焦點在項目上」= 焦點在 home、反白在那一列(AI 推導)。判定與其他三個宿主同一份,只有**執行**不同
// (反白由 cmdk 自己搬,這裡不代搬):
//   - home 上只接「→ 進反白列的第一個東西」;其餘鍵(↑↓ / Home / End / Enter / 打字)全部照舊交給 cmdk 與搜尋框。
//   - 列裡的東西上:換項類(↑↓ / Home / End)與 Tab 都是「回 home、**不擋預設**」—— cmdk 接著照常移反白 /
//     瀏覽器接著從 home 往下 / 往上走一站 = 一下離開這一串(同 Sidebar 的 Tab)。
//   - Enter / Space 在列裡的東西上屬於那個東西(按鈕照常啟動),不是「選這一列」—— cmdk 根的 Enter 要看 defaultPrevented 才不選列,
//     所以這裡擋預設後自己 click 按鈕 / 連結(全 DS 唯一一處;AgentPanel 歷史列原本另寫一份,2026-09-26 收回這裡)。
//     列以外、同一個面板裡的按鈕 / 連結(SelectMenu 底部的全選鈕與 `footer`)同一件事:2026-12-22 前 Enter 被 cmdk 拿去勾反白的那一列,
//     按鈕沒被按到(空白鍵正常,cmdk 不收空白鍵)。
//   - Esc 不接(規範「本檔不規定」),照舊由外殼(Popover / Dialog)處理。
// 只有列裡真的有可聚焦東西的清單才受影響;今天全 DS 只有 AgentPanel 歷史列與 SelectMenu 帶名片頭像的人員選項(PeoplePicker)。

/** cmdk 根自己會收的鍵(cmdk 1.1.1 Command 的 onKeyDown;n / j / p / k 是它的 vimBindings) */
const isCmdkKey = (event: React.KeyboardEvent) =>
  /^(ArrowUp|ArrowDown|Home|End|Enter)$/.test(event.key) || (event.ctrlKey && /^[njpk]$/.test(event.key))

/** `getActiveOption` = 反白列的唯一讀法(command.tsx),由呼叫端給(同 command-row-roles.ts useListTabStop) */
export function routeCommandRowKeys(event: React.KeyboardEvent<HTMLDivElement>, getActiveOption: (root: ParentNode | null | undefined) => HTMLElement | null) {
  if (isImeComposing(event)) return // 判準唯一住所 lib/ime-composition.ts(2026-09-30 前只看 isComposing)
  const root = event.currentTarget
  const target = event.target as HTMLElement
  const input = root.querySelector<HTMLInputElement>('[cmdk-input]')
  const home = input ?? root.querySelector<HTMLElement>('[cmdk-list]') ?? root
  const itemEl = target.closest('[cmdk-item]')
  const atHome = !itemEl && (target === input || target.hasAttribute('cmdk-list') || target.hasAttribute('cmdk-root'))
  if (!itemEl && !atHome) {
    if (event.key === 'Enter' && !event.defaultPrevented && target.matches('button, a[href]')) {
      event.preventDefault()
      target.click()
    }
    return
  }
  // 「這一項」:焦點在列裡時就是那一列;在 home 時是反白列
  const current = itemEl ?? getActiveOption(root)
  const controls = current ? listRovingControls(current) : []
  if (itemEl && !controls.includes(target)) return
  const onInput = !itemEl && target === input
  const action = resolveRovingKey({
    key: event.key,
    focus: itemEl ? 'control' : 'item',
    controlCount: controls.length,
    controlIndex: itemEl ? controls.indexOf(target) : -1,
    controlIsTextEntry: !!itemEl && isTextEntryElement(target),
    controlAdjustsVertically: !!itemEl && adjustsWithVerticalKeys(target),
    itemIsTextEntry: onInput,
    caretAtEnd: onInput ? isCaretAtEnd(target) : itemEl ? releasesArrowRight(target, event.repeat) : true,
    defaultPrevented: event.defaultPrevented,
    metaKey: event.metaKey,
    ctrlKey: event.ctrlKey,
    altKey: event.altKey,
    shiftKey: event.shiftKey,
  })
  // home 上:反白由 cmdk 管,本檔只接「→ 進反白列的第一個東西」
  if (!itemEl) {
    if (action.type === 'control') {
      event.preventDefault()
      controls[action.index]?.focus()
    }
    return
  }
  switch (action.type) {
    case 'control':
      event.preventDefault()
      controls[action.index]?.focus()
      return
    case 'item':
      event.preventDefault()
      home.focus()
      return
    case 'consume':
      event.preventDefault()
      return
    case 'item-prev':
    case 'item-next':
    case 'item-first':
    case 'item-last':
    case 'leave':
      // 回 home、不擋預設:cmdk 接著移反白 / 瀏覽器接著從 home 往外走一站
      home.focus()
      return
    case 'activate-control':
      event.preventDefault()
      if (target.matches('button, a[href]')) target.click()
      return
    default:
      // 列裡的輸入框自己用、cmdk 也會收的鍵:只在 React 這一層記成「有人處理了」,cmdk 看到就不搬反白、不選這一列;
      // 不真的擋瀏覽器預設,插入點照樣移。別的鍵(打字、⌘K、⌘S)不記,包在外面的快捷鍵照收
      if (isTextEntryElement(target) && isCmdkKey(event)) event.defaultPrevented = true
      return
  }
}
