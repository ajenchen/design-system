/**
 * DataTable 向 TanStack Table v9 註冊的功能集合(2026-12-03,BL-011 升級 8.21.3 → 9.3.1)。
 *
 * 為什麼要這一檔:v9 不再預設帶齊所有功能 —— 表格只有在 `tableFeatures({...})` 裡註冊過的功能才有對應的
 * API、狀態與選項;列模型(排序 / 展開 / 分頁 / 篩選)也從 v8 的 `get*RowModel()` 表格選項搬到功能裡的
 * `*RowModel` 槽(TanStack 官方 v8 → v9 升級指南,
 * https://github.com/TanStack/table/blob/v9.3.1/docs/framework/react/guide/migrating.md)。
 * 這份集合 = v8 時代 DataTable 實際呼叫到的功能,一個不多、一個不少;型別 `DataTableFeatures` 由它推出,
 * 欄定義、列、欄的型別都帶它(v9 所有核心型別第一個型別參數都是功能集合)。
 *
 * 不註冊 `columnResizingFeature`:欄寬把手是 DS 自己的 `ResizeHandle`,TanStack 那一套拖拉沒有人呼叫,註冊了只會白白打包進來。
 * 逐欄關掉把手的 `enableResizing` 是欄定義的寫法,型別在 `../column-types.ts` 補回來。
 *
 * 必須是**模組層的常數**:v9 在建表格時讀一次功能集合(`useTable` 第一次 render 的 `constructTable`),
 * 之後換身分不會重建;官方也要求「Define it statically outside render」。
 *
 * 篩選一律註冊(v8 時要產品自己在 `tableOptions` 傳 `getFilteredRowModel`):沒有任何篩選狀態時篩選列模型直接回
 * 篩選前的列(`createFilteredRowModel` 沒有欄篩選也沒有全域篩選就原樣回傳),與 v8 沒傳時同一組列;
 * 產品要篩選只傳 `state.globalFilter` / `globalFilterFn`(或欄篩選),不再傳列模型。
 *
 * 分頁一律註冊、沒開分頁時以 `manualPagination` 略過(`data-table.tsx` 建表處):v9 的分頁列模型一註冊就套預設
 * `pageSize: 10`,略過開關是 v9 唯一不改註冊、又讓列模型原樣通過的寫法(`coreRowModelsFeature.utils` 的
 * `manualPagination || !paginatedRowModel` 判斷)。
 *
 * 排序 / 篩選的內建函式整包註冊(`sortFns` / `filterFns`):沒寫 `meta.type` 的欄走 TanStack 的 `'auto'`
 * 自動判斷,v9 的 `'auto'` 只會選到有註冊的內建函式;整包註冊,`'auto'` 才選得到 `text` / `alphanumeric` / `datetime`。
 * 與 v8 的差別只在 v8 的自動判斷跳過前 10 列:沒寫 `meta.type` 的字串欄在 ≤ 10 列的表,v8 分大小寫、v9 不分
 * (`./column-sorting.ts` 檔頭;帳本 0.1.0-beta.163 `DataTable.untyped-string-sort`)。
 */
import {
  columnFilteringFeature,
  columnOrderingFeature,
  columnPinningFeature,
  columnSizingFeature,
  columnVisibilityFeature,
  createColumnHelper,
  createExpandedRowModel,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  filterFns,
  globalFilteringFeature,
  rowExpandingFeature,
  rowPaginationFeature,
  rowSortingFeature,
  sortFns,
  tableFeatures,
  type ColumnHelper,
  type RowData,
} from '@tanstack/react-table'

export const dataTableFeatures = tableFeatures({
  columnVisibilityFeature,
  columnOrderingFeature,
  columnPinningFeature,
  columnSizingFeature,
  columnFilteringFeature,
  globalFilteringFeature,
  rowSortingFeature,
  rowExpandingFeature,
  rowPaginationFeature,
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
  expandedRowModel: createExpandedRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  filterFns,
  sortFns,
})

/** DataTable 的 TanStack 功能集合型別;欄定義 / 列 / 欄的 v9 型別第一個參數 */
export type DataTableFeatures = typeof dataTableFeatures

/**
 * 欄定義產生器(v9 的 `createColumnHelper<功能集合, 列>()` 綁好 DataTable 的功能集合)。
 * 產品寫 `const col = createDataTableColumnHelper<Row>()`,不必知道也不必安裝 TanStack 的功能集合型別;
 * 寫法同 TanStack v9 官方 `createTableHook` 回傳的 `createAppColumnHelper`(把功能集合綁進 helper)。
 */
export function createDataTableColumnHelper<TData extends RowData>(): ColumnHelper<DataTableFeatures, TData> {
  return createColumnHelper<DataTableFeatures, TData>()
}
