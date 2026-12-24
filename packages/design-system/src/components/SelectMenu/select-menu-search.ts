/**
 * @internal — 只給 SelectMenu 用,不進元件出口(gen-component-indexes 看檔頭 10 行的這個記號排除)。
 * 選值清單的本機搜尋:一條比對規則,搜尋框在浮層裡或在欄位裡都用它(規則 select-menu.spec.md「遠端搜尋」表格前兩列)。
 * 預設比看得到的字(名稱、說明):含有打的那一段字就留下,去頭尾空白、不分大小寫。產品給了比對函式就由它決定。
 * 一律從資料篩、順序照原本的清單;cmdk 不過濾(列不一定在 DOM,搜尋字也可能不在它的搜尋框裡)。
 */
import type { SelectMenuFilterOption, SelectMenuOption } from './select-menu-option'

/** 任何一段字含有關鍵字;關鍵字是空的 = 沒在搜尋,都算有。「不限」列也用這一支 */
export function matchesSearch(texts: readonly string[], search: string): boolean {
  const query = search.trim().toLowerCase()
  return query === '' || texts.some((text) => text.toLowerCase().includes(query))
}

/** 本機清單打了字之後留下哪幾項(`filterOption` 是 `false` 的遠端清單不經過這裡) */
export function searchOptions(options: SelectMenuOption[], search: string, filterOption: SelectMenuFilterOption): SelectMenuOption[] {
  const query = search.trim()
  if (query === '') return options
  return options.filter((o) => typeof filterOption === 'function' ? filterOption(o, query) : matchesSearch(o.description ? [o.label, o.description] : [o.label], query))
}
