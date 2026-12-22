/**
 * column-meta — TanStack ColumnDef typed accessor helpers.
 *
 * **Scope:Internal-only — DataTable 自用,非 public API**(本檔不 re-export 出
 * `data-table-filter-panel.tsx` / `data-table.tsx`,consumer 透過 panel / sort-manager
 * 間接使用)。M21 (a) classification:lib/ folder 慣例 = internal helper。
 *
 * 為什麼存在:`ColumnDef<T, V>` 是 discriminated union(AccessorKey / AccessorFn /
 * Display / Group),每個 variant 有不同欄位,直接 `col.id` 在型別上不安全。
 * 既有 consumer 用 `(col as any).id` cast,3+ 處 hard-code = M17 違反。
 * 抽成 typed helper 統一型別 narrowing,消除 `any` cast。
 *
 * Why not annotate each `as any`:DRY + single SSOT for column field access。
 * 任一 helper 行為變更(e.g. 加 fallback 邏輯)只需改一處。
 *
 * 對齊 mindset #2 「優先消費既有」+ M17「同 hard-code 在 3+ consumer 必抽」。
 */

import type { ColumnDef, ColumnMeta, RowData } from '@tanstack/react-table'
import type { DataTableFeatures } from './table-features'

/** DataTable 的一欄定義(v9 起型別第一個參數是功能集合,這裡綁好 DataTable 的那一份) */
type AnyColumnDef<T extends RowData> = ColumnDef<DataTableFeatures, T, unknown>

/**
 * 取 column 的 stable identifier。
 *
 * 解析順序對齊 TanStack 內部行為:
 * 1. `col.id`(顯式設定優先)
 * 2. `col.accessorKey`(string version,fallback for accessor columns)
 *
 * 都無 → return undefined(display column 無 accessorKey 且未設 id)。
 */
export function getColumnId<T extends RowData>(
  col: AnyColumnDef<T>,
): string | undefined {
  if ('id' in col && typeof col.id === 'string' && col.id) return col.id
  if (
    'accessorKey' in col &&
    (typeof col.accessorKey === 'string' || typeof col.accessorKey === 'number')
  ) {
    return String(col.accessorKey)
  }
  return undefined
}

/**
 * 取 column 的 header 定義(可為 string / React node / function — TanStack 規約)。
 *
 * 注意:本 helper 不執行 header function。consumer 若需 rendered string,
 * 自行 narrow + call,或用 TanStack `flexRender` API。
 */
export function getColumnHeader<T extends RowData>(
  col: AnyColumnDef<T>,
): AnyColumnDef<T>['header'] {
  return 'header' in col ? col.header : undefined
}

/**
 * 取 column 的 meta(本 DS 的 ColumnMeta 已 extend 加上 type / align / wrap 等)。
 */
export function getColumnMeta<T extends RowData>(
  col: AnyColumnDef<T>,
): ColumnMeta<DataTableFeatures, T, unknown> | undefined {
  return col.meta
}

/**
 * 這一欄能不能新設篩選條件:`meta.filterable: false` 或只有時間的欄(還沒有自己的條件,`../filter-operators.spec.md`
 * 「2026-05-02 v3 datetime 拍板」第 13 項)不行。篩選面板的欄位選單與表頭 ⌄「依此欄篩選…」都讀這一支。
 */
export function canStartColumnFilter(meta: { filterable?: boolean; type?: string } | undefined): boolean {
  return meta?.filterable !== false && meta?.type !== 'time'
}

/**
 * 欄的名字字串(2026-12-01,BL-150;data-table.spec.md「A11y 預設」欄的名字):`meta.headerName` → 字串的 `header` → `fallbackId`。
 * `meta.headerName` 空字串 = 沒給。`header` 是函式 / 元素時不執行(避過 React render context)。
 * 表頭 ⌄ 的讀屏名、欄寬把手、排序播報、格內控件的預設名字(data-table.tsx `columnAccessibleName`)與
 * 篩選 / 排序面板的欄名(下方 `getColumnLabel`)都從這一支取,不各寫一份。
 */
export function resolveColumnName(header: unknown, meta: unknown, fallbackId: string): string {
  const headerName = (meta as { headerName?: unknown } | undefined)?.headerName
  if (typeof headerName === 'string' && headerName !== '') return headerName
  return typeof header === 'string' ? header : fallbackId
}

/**
 * 欄的名字(filter / sort UI 顯示用)= `resolveColumnName`:`meta.headerName` → 字串 header → fallback id。
 */
export function getColumnLabel<T extends RowData>(
  col: AnyColumnDef<T>,
  fallbackId?: string,
): string {
  return resolveColumnName(getColumnHeader(col), getColumnMeta(col), fallbackId ?? getColumnId(col) ?? '')
}
