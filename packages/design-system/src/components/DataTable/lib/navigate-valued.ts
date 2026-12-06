/**
 * @internal — 「值裡有開啟目標」的格(data-table.spec.md「Navigate-valued cell 通用類別」):網址欄(`url`)與可開啟的文字欄(`title`)。
 *
 * 規格寫「新型別只在上表登記一行,其餘全繼承,禁逐型別重刻」—— 表格裡凡是「這種格」的判斷(不是 Tab 停靠點、試算表第一下只選格、
 * Enter / F2 進格裡的控件、點格不進編輯)一律問這三支,不在 data-table.tsx 寫 `colType === 'url'` / `'title'`。
 * 2026-11-29 抽出:加 `title` 時表格裡有 6 處寫死 `'url'`,逐處補 `|| 'title'` 就是規格禁止的逐型別重刻。
 * 三支各答一題:這一欄是不是這一類(`isNavigateValuedType`)/ 這一格此刻有沒有可開的目標(`cellHasOpenTarget`)/
 * 這一格畫的是不是「值 + 鉛筆」那一套外殼(`cellDrawsNavigateShell`)。第三題與第二題不同:網址格沒有連結時照樣是外殼(鉛筆還在),
 * 可開啟的文字欄沒有可開的目標時就是文字格(0.1.0-beta.155 規格核對:原本表格裡用 `colType === 'url' || …` 答第三題)。
 * 另有第四支 `cellStartContent`(標題欄字前的前置節點,0.1.0-beta.160 BL-201):不是「這一類」的判斷,放這裡是因為同樣只有 title 讀、
 * 表格同樣不寫 `colType === 'title'`。
 */
import type React from 'react'
import { isLinkInputValueLinkable } from '@/design-system/components/LinkInput/link-input'
import type { ColumnType } from '../column-types'

/** 這一欄是不是「值裡有開啟目標」的型別 */
export function isNavigateValuedType(type: ColumnType | undefined): boolean {
  return type === 'url' || type === 'title'
}

/**
 * 這一格此刻有沒有可開的目標(有 → 格裡鉛筆以外點了就開,不是「點格即編輯」的格;沒有 → 照其他可編輯格點格進編輯)。
 * - url:值畫得成連結(與 LinkInput 畫不畫連結同一支 `isLinkInputValueLinkable`)
 * - title:這一格有字,而且欄定義有 `meta.onRowOpen` 或這一列有網址(`titleRowHref`)—— cell-registry.tsx TitleCell 畫不畫「開詳情」連結 / 按鈕同一個條件
 * `row` = 這一列的原始資料(TanStack `row.original`;`meta.getRowHref(row)` 用)。
 */
export function cellHasOpenTarget(
  type: ColumnType | undefined,
  value: unknown,
  // any-allow: column meta free-form bag(同 CellComponentProps.meta;data-table.spec.md「Navigate-valued cell 通用類別」)
  meta: Record<string, any> | undefined,
  row: unknown,
): boolean {
  if (type === 'url') return isLinkInputValueLinkable(value)
  if (type === 'title') return titleCellText(value) !== '' && (typeof meta?.onRowOpen === 'function' || titleRowHref(meta, row) != null)
  return false
}

/**
 * title 格這一列的網址(`meta.getRowHref(row)`;2026-11-29 user「為何不能另開新分頁？我覺得要可以吧？」):
 * 只收 LinkInput 畫得成連結的值(https / 看起來像網址 / 站內路徑,`isLinkInputValueLinkable`,同網址欄);其餘(空、`javascript:`…)= 沒有網址。
 */
export function titleRowHref(
  // any-allow: column meta free-form bag(同 CellComponentProps.meta;data-table.spec.md「Navigate-valued cell 通用類別」)
  meta: Record<string, any> | undefined,
  row: unknown,
): string | null {
  const href = typeof meta?.getRowHref === 'function' ? meta.getRowHref(row) : undefined
  return isLinkInputValueLinkable(href) ? (href as string) : null
}

/**
 * 這一格畫的是不是「值 + 鉛筆」那一套外殼(LinkInput 外殼,cell-registry.tsx UrlCell / TitleCell 有可開目標的那一支)。
 * 是 → 鍵盤走格裡的連結 / 按鈕與鉛筆,格本身不是 Tab 停靠點;值不包文字截斷(外殼自己截);按著拖過字再放開 = 選字、不算點格;
 *      試算表模式有「第一下只選格」與格內模式那一層。
 * 不是 → 照它實際畫的格(title 沒有可開的目標 = 文字格,data-table.spec.md「可開啟的文字欄」:跟文字欄一模一樣)。
 * - url:一律是(沒有連結時外殼照樣畫值與鉛筆,data-table.spec.md「Navigate-valued cell 通用類別」第 1–2 條)
 * - title:有可開的目標才是(`cellHasOpenTarget`;TitleCell 沒有目標時畫 StringCell)
 */
export function cellDrawsNavigateShell(
  type: ColumnType | undefined,
  value: unknown,
  // any-allow: column meta free-form bag(同 CellComponentProps.meta;data-table.spec.md「Navigate-valued cell 通用類別」)
  meta: Record<string, any> | undefined,
  row: unknown,
): boolean {
  if (type === 'url') return true
  return isNavigateValuedType(type) && cellHasOpenTarget(type, value, meta, row)
}

/**
 * 這一格字前的前置節點(只有 title 欄:`meta.getRowStartContent(row)`;0.1.0-beta.160 BL-201):null / undefined / false = 沒有。
 * TitleCell 畫不畫、data-table.tsx renderCellContent 包不包文字截斷同一支(前置槽在欄位外框裡;換不換行照 `meta.wrap`);
 * 表格不寫 `colType === 'title'`(本檔檔頭)。
 */
export function cellStartContent(
  type: ColumnType | undefined,
  // any-allow: column meta free-form bag(同 CellComponentProps.meta;data-table.spec.md「Navigate-valued cell 通用類別」)
  meta: Record<string, any> | undefined,
  row: unknown,
): React.ReactNode {
  if (type !== 'title') return null
  const node: React.ReactNode = typeof meta?.getRowStartContent === 'function' ? meta.getRowStartContent(row) : null
  return node == null || node === false ? null : node
}

/** title 格顯示的字(null / undefined = 空;其他轉字串)—— TitleCell 與 cellHasOpenTarget 共用 */
export function titleCellText(value: unknown): string {
  return value == null ? '' : String(value)
}
