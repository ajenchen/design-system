// ────────────────────────────── 消費的 SSOT ──────────────────────────────
// - 選單項:DropdownMenuItem(停用帶 `disabledReason`;dropdown-menu.tsx)—— 本體與 DS 自動補的 ⋯ 共用一份(data-table-row-move-dialog.tsx RowMoveMenuItems)
// - 哪一列、每一項此刻能不能用:DataTable 提供的 context(rowActions 的輸出由 DataTable 包一層列 id)
// 規格:data-table.spec.md「Row drag」的「點得到的替代路徑」(2026-12-04,0.1.0-beta.160,BL-084 + BL-029)

import { RowMoveMenuItems, useRowMoveItems } from './data-table-row-move-dialog'

/**
 * 列的搬移項 —— 「上移 / 下移」,樹狀模式(`onRowMove`)另有「移到…」(開對話框選上層與位置)。
 *
 * 放進產品自己 `rowActions` 裡的 ⋯ `DropdownMenuContent`;自己知道是哪一列、每一項能不能用(停用時帶原因),不用傳參數。
 * 放哪幾項、什麼順序照 DataTable `rowMoveActions`(預設全放;同 TreeView `moveActions` 之於 `TreeItemMoveItems`)。
 * 拖曳的單指標替代路徑(WCAG 2.2 2.5.7):開了 `enableRowDrag` 又傳了 `rowActions` 時,⋯ 選單裡要放它;沒傳 `rowActions` 時 DS 自動補一顆只有這幾項的 ⋯。
 * 這一列沒有搬移項(子列但沒開 `enableSubRowDrag`、表格沒開列拖曳或沒有寫回回呼)或 `rowMoveActions={[]}` → 什麼都不畫。
 * 產品的 `getRowCanDrag` 回 false 的列照列、每一項停用、帶同一句原因(`getRowDragDisabledReason`;2026-12-08 BL-316)。
 *
 * ```tsx
 * rowActions={(task) => (
 *   <DropdownMenu>
 *     <DropdownMenuTrigger asChild><Button variant="text" size="xs" iconOnly startIcon={MoreVertical} aria-label="更多操作" /></DropdownMenuTrigger>
 *     <DropdownMenuContent align="end">
 *       <DropdownMenuItem onSelect={() => copyLink(task)}>複製連結</DropdownMenuItem>
 *       <DataTableRowMoveItems />
 *       <DropdownMenuSeparator />
 *       <DropdownMenuItem className="text-error" onSelect={() => remove(task)}>刪除</DropdownMenuItem>
 *     </DropdownMenuContent>
 *   </DropdownMenu>
 * )}
 * ```
 */
export function DataTableRowMoveItems() {
  const resolved = useRowMoveItems()
  if (!resolved) return null
  return <RowMoveMenuItems items={resolved.items} labels={resolved.labels} actions={resolved.actions} />
}
