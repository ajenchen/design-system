/**
 * Command 列的 DOM 同步(Command 根 observer 呼叫):列裡的東西不在 Tab 路上,以及 ——
 * 列上有操作鈕的清單:讀屏角色由 listbox / option 換成 grid / row / gridcell(2026-12-22,BL-790;規則 = command.spec.md「A11y 預設」
 * 「列上有操作鈕的清單是格狀清單」)。呼叫端只有 command.tsx 的 Command 根 observer(列隨搜尋重掛、列上的鈕可能後來才出現,所以跟其他三件事一樣由 observer 收)。
 *
 * 為什麼:option 裡面的東西讀屏當成一段字,放在裡面的改名 / 封存鈕念不到、操作不到(axe nested-interactive)。W3C APG Listbox 逐字
 * 「does not provide an accessible way to present a list of interactive elements」「To present a list of interactive elements, see the Grid Pattern」
 * (https://www.w3.org/WAI/ARIA/apg/patterns/listbox/);combobox 的彈出清單可以是 grid(https://www.w3.org/WAI/ARIA/apg/patterns/combobox/)。
 * 一列一格、字與鈕都在同一格 = React Aria GridList 的組法(https://github.com/adobe/react-spectrum/blob/main/packages/react-aria/src/gridlist/useGridListItem.ts
 * `role: 'row'` / `role: 'gridcell'`)。鍵盤本來就是 grid 的走法(↑↓ 換列、→ 進列裡的鈕,command-row-keys.ts routeCommandRowKeys),不改;畫面不改。
 *
 * 為什麼直接寫 DOM:cmdk 把 role 寫死在 consumer props 之後(cmdk 1.1.1 `dist/index.mjs` List `role:"listbox"`、Item `role:"option"`、
 * Group 內層 `role:"group"`),沒有參數可換。React 只在自己的值變了才寫回,這幾個值是常數,所以寫上去不會被蓋掉;新掛上的列由 observer 補。
 */
import * as React from 'react'
import { useLayoutEffect } from '@/design-system/hooks/effects'
import { removeRovingControlsFromTabOrder, scopeRovingSelector, setRovingTabIndex } from '@/design-system/lib/roving-list-keyboard'

// 不用 `:is()`:舊版 jsdom(單元測試)不認得
const COMMAND_ROW_CONTROLS_IN_ITEM = scopeRovingSelector('[cmdk-item]')
const ROW_ACTION_SELECTOR = '[cmdk-item] button, [cmdk-item] a[href], [cmdk-item] [role="button"]'

function setRole(el: Element | null, role: string) {
  if (el && el.getAttribute('role') !== role) el.setAttribute('role', role)
}

/**
 * 有任何一列放了操作鈕 → 整份清單是 grid;沒有 → cmdk 原本的 listbox。
 * 勾選列(aria-checked)維持 listbox:row 沒有 aria-checked,換了會丟掉勾選狀態;勾選清單的列上只有名片頭像、沒有操作鈕。
 */
function syncCommandRowRoles(root: HTMLElement) {
  const list = root.querySelector('[cmdk-list]')
  if (!list?.querySelector('[cmdk-item]')) return // 0 筆(搜尋沒有結果)時維持上一次的角色,不來回換
  const grid = !!list.querySelector(ROW_ACTION_SELECTOR) && !list.querySelector('[cmdk-item][aria-checked]')
  if (!grid && list.getAttribute('role') !== 'grid') return
  setRole(list, grid ? 'grid' : 'listbox')
  list.querySelectorAll('[cmdk-group-items]').forEach((el) => setRole(el, grid ? 'rowgroup' : 'group'))
  list.querySelectorAll('[cmdk-item]').forEach((item) => {
    setRole(item, grid ? 'row' : 'option')
    setRole(item.querySelector('[role="presentation"], [role="gridcell"]'), grid ? 'gridcell' : 'presentation')
  })
  // combobox 沒寫 aria-haspopup = listbox;彈出的是 grid 時要明說
  const input = root.querySelector('[cmdk-input]')
  if (grid) input?.setAttribute('aria-haspopup', 'grid')
  else input?.removeAttribute('aria-haspopup')
}

/** 列掛上 / 換了內容後要重做的兩件事。只在值不同時才寫(同值 setAttribute 也會產生 mutation,會讓 observer 自我觸發)。 */
export function syncCommandRows(root: HTMLElement) {
  // 列裡的東西一律不在 Tab 路上(B9;按鍵表住 command.spec.md「A11y 預設」)
  removeRovingControlsFromTabOrder(root.querySelectorAll<HTMLElement>(COMMAND_ROW_CONTROLS_IN_ITEM))
  syncCommandRowRoles(root)
}

/** 方向鍵停得到的列:可選的,加上帶原因的停用項(command-disabled-reason.tsx);沒有原因的停用項跳過 */
const REACHABLE_ROW_SELECTOR = '[cmdk-item]:not([aria-disabled="true"]), [cmdk-item][data-disabled-reason]'

/**
 * 沒有搜尋框的清單自己在 Tab 路上(command.spec.md「A11y 預設」「沒有搜尋框的清單」):Tab 停在清單、↑↓ 換列、Enter 或空白鍵選這一列。
 * 有搜尋框時焦點停在搜尋框,清單自己不佔一站;沒有一列停得到時(空的、載入中、全部停用)也不佔。
 * cmdk 把清單的 tabindex 寫死成 -1(1.1.1 `dist/index.mjs` List),所以直接寫 DOM(同本檔的角色)。
 * 使用端明寫 `tabIndex` 就照它:SelectMenu 傳 -1,它的 Tab 與空白鍵由觸發欄位那一套管(select-menu-keyboard.ts)。
 * 搜尋框與列都可能後來才出現、拿掉或換成停用,而且換的是別的小元件、這份清單沒有跟著重繪 → 看 Command 根的 DOM 變動重判,不靠重繪。
 * `isStop` = 清單自己是停點:外面的捲動區這時不再佔一站,長到要捲也只停一次(command.tsx 的 `viewportTabIndex`;scroll-area.spec.md「鍵盤捲動」`{-1}`);不是停點的照預設。
 */
export function useListTabStop(tabIndex: number | undefined, activeOptionOf: (list: HTMLElement) => HTMLElement | null) {
  const listRef = React.useRef<HTMLDivElement | null>(null)
  const [isStop, setIsStop] = React.useState(false)
  useLayoutEffect(() => {
    const list = listRef.current
    if (!list) return
    const root = list.closest('[cmdk-root]') ?? list
    const judge = () => {
      const ownStop = tabIndex === undefined ? !root.querySelector('[cmdk-input]') && !!list.querySelector(REACHABLE_ROW_SELECTOR) : tabIndex >= 0
      setRovingTabIndex(list, ownStop ? 0 : -1)
      setIsStop(ownStop)
    }
    judge()
    if (tabIndex !== undefined || typeof MutationObserver === 'undefined') return
    const observer = new MutationObserver(judge)
    observer.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-disabled', 'data-disabled-reason'] })
    return () => observer.disconnect()
  }, [tabIndex])
  const onSpace = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== ' ' || event.defaultPrevented || event.target !== event.currentTarget || event.currentTarget.tabIndex < 0) return
    event.preventDefault() // 不讓空白鍵捲動清單
    activeOptionOf(event.currentTarget)?.click()
  }
  return { listRef, onSpace, isStop }
}
