/**
 * @internal — 只給 SelectMenu 用,不進元件出口(gen-component-indexes 看檔頭 10 行的這個記號排除)。
 * 選值清單的本機搜尋:一條比對規則,搜尋框在浮層裡或在欄位裡都用它(規則 select-menu.spec.md「遠端搜尋」表格第一列)。
 * 比看得到的字(名稱、說明):含有打的那一段字就留下,去頭尾空白、不分大小寫;順序照原本的清單,不重排。
 */
import type { SelectMenuOption } from './select-menu-option'

/** 一個選項拿來比的字 = 畫面上看得到的名稱與說明;選項的 `value` 看不到,不比 */
export const searchTexts = (option: Pick<SelectMenuOption, 'label' | 'description'>) => (option.description ? [option.label, option.description] : [option.label])

/** 任何一段字含有關鍵字;關鍵字是空的 = 沒在搜尋,每一項都在 */
export function matchesSearch(texts: readonly string[], search: string): boolean {
  const query = search.trim().toLowerCase()
  return query === '' || texts.some((text) => text.toLowerCase().includes(query))
}

/** 交給 Command 的 `filter`:列帶 `keywords` 就比它們,沒帶(建立列)比自己的值。每一項同分,cmdk 就照原本的順序排 */
export function selectMenuFilter(value: string, search: string, keywords?: string[]): number {
  return matchesSearch(keywords?.length ? keywords : [value], search) ? 1 : 0
}
