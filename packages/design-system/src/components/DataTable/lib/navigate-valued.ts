/**
 * @internal — 「值裡有開啟目標」的格(data-table.spec.md「Navigate-valued cell 通用類別」):網址欄(`url`)與可開啟的文字欄(`title`)。
 *
 * 規格寫「新型別只在上表登記一行,其餘全繼承,禁逐型別重刻」—— 表格裡凡是「這種格」的判斷(不是 Tab 停靠點、試算表第一下只選格、
 * Enter / F2 進格裡的控件、點格不進編輯)一律問這兩支,不再各處寫 `colType === 'url'`。
 * 2026-11-29 抽出:加 `title` 時表格裡有 6 處寫死 `'url'`,逐處補 `|| 'title'` 就是規格禁止的逐型別重刻。
 */
import { isLinkInputValueLinkable } from '@/design-system/components/LinkInput/link-input'
import type { ColumnType } from '../column-types'

/** 這一欄是不是「值裡有開啟目標」的型別 */
export function isNavigateValuedType(type: ColumnType | undefined): boolean {
  return type === 'url' || type === 'title'
}

/**
 * 這一格此刻有沒有可開的目標(有 → 格裡鉛筆以外點了就開,不是「點格即編輯」的格;沒有 → 照其他可編輯格點格進編輯)。
 * - url:值畫得成連結(與 LinkInput 畫不畫連結同一支 `isLinkInputValueLinkable`)
 * - title:欄定義有 `meta.onOpen`、而且這一格有字(cell-registry.tsx TitleCell 畫不畫「開詳情」按鈕同一個條件)
 */
export function cellHasOpenTarget(
  type: ColumnType | undefined,
  value: unknown,
  // any-allow: column meta free-form bag(同 CellComponentProps.meta)
  meta: Record<string, any> | undefined,
): boolean {
  if (type === 'url') return isLinkInputValueLinkable(value)
  if (type === 'title') return typeof meta?.onOpen === 'function' && titleCellText(value) !== ''
  return false
}

/** title 格顯示的字(null / undefined = 空;其他轉字串)—— TitleCell 與 cellHasOpenTarget 共用 */
export function titleCellText(value: unknown): string {
  return value == null ? '' : String(value)
}
