// @internal — DS-internal 單元(列搬移的 context、「移到…」對話框、DS 自動補的列 ⋯ 鈕;只被 data-table.tsx 與 data-table-row-move.tsx 消費),
// 不隨 index.ts re-export 進 npm public surface。公開的只有 `DataTableRowMoveItems`(data-table-row-move.tsx)。
// 規格:data-table.spec.md「Row drag」的「樹狀搬移」「點得到的替代路徑」(2026-12-04,0.1.0-beta.160,BL-084 + BL-029)。
// ────────────────────────────── 消費的 SSOT ──────────────────────────────
// - 對話框:Dialog + DialogContent height="hug"(兩個欄位的短表單、開啟期間高度不變;dialog.spec.md「高度軸」)
//   + DialogHeader / DialogTitle + DialogBody 裡 Field 一欄疊(gap = --layout-space-loose)+ DialogFooter(DialogClose tertiary「取消」+ primary)
//   —— 同 ../Dialog/dialog.stories.tsx「表單」(CreateProjectDialogForm)
// - 欄位:Field + FieldLabel + Select(上層 searchable;選項 description = 那一列自己的上層,SelectMenuOption.description)
// - 列 ⋯ 鈕:Button variant="text" size="xs" iconOnly MoreVertical(data-table.spec.md「九、Row Actions」canonical)+ DropdownMenu
// - 停用原因:DropdownMenuItem `disabledReason`(dropdown-menu.tsx;方向鍵停得到、滑過出 Tooltip、讀屏念)
// - 樹的判斷:./lib/row-move.ts(位置換算、子孫、原位;拖曳與選單共用)

import * as React from 'react'
import { MoreVertical } from 'lucide-react'
import { Button } from '@/design-system/components/Button/button'
// 這個對話框從不跟常駐區並存(沒有 persistentElements)→ 用不帶並存那一套的主體,表格的包就不必帶它(dialog.tsx `PlainDialogContent`)
import { Dialog, PlainDialogContent as DialogContent, DialogHeader, DialogTitle, DialogBody, DialogFooter, DialogClose } from '@/design-system/components/Dialog/dialog'
import { DropdownMenu, DropdownMenuTrigger, PlainDropdownMenuContent as DropdownMenuContent, DropdownMenuItem } from '@/design-system/components/DropdownMenu/dropdown-menu'
import { Field, FieldLabel } from '@/design-system/components/Field/field'
import { Select, type SelectOption } from '@/design-system/components/Select/select'
import { ROW_TREE_ROOT, isRowInSubtree, isRowMoveNoop, rowMoveSlot, type DataTableRowMoveAction, type DataTableRowMovePosition, type RowTree } from './lib/row-move'

/** 一個搬移項此刻的狀態:停用時帶原因;可用時 `run` 執行 */
export interface RowMoveItemState {
  disabled: boolean
  disabledReason?: string
  run: () => void
}

/**
 * 一列的搬移項(`null` = 這一列沒有搬移項:沒開列拖曳、沒有寫回回呼、子列但沒開 `enableSubRowDrag`)。
 * 產品的 `getRowCanDrag` 回 false 的列照樣有,每一項停用、帶同一句原因(`getRowDragDisabledReason`;2026-12-08 BL-316)
 */
export interface RowMoveItems {
  up: RowMoveItemState
  down: RowMoveItemState
  /** 只有樹狀模式(`onRowMove`)才有 */
  moveTo?: RowMoveItemState
}

/**
 * 選單項與 ⋯ 鈕要用的字。`DataTableLabels` extends 這一份(2026-12-05 BL-261 前在那邊重複宣告一次);
 * 元件拿到的是 DataTable 解析好的那一份(`labels` prop → I18nProvider `data-table` → 預設)。
 */
export interface RowMoveMenuLabels {
  /** DS 自動補的列 ⋯ 鈕的讀屏名(開了列拖曳又沒傳 `rowActions` 時;2026-12-04 BL-029) */
  rowMoreActions: string
  /** 列選單的搬移項(`DataTableRowMoveItems`;2026-12-04 BL-084 + BL-029):上移 / 下移 / 移到…(樹狀模式) */
  moveRowUp: string
  moveRowDown: string
  moveRowTo: string
}

export interface RowMoveController {
  /**
   * 這一列有沒有搬移項 = 有沒有把手(便宜,每一列每次畫都問:決定 DS 自動補的 ⋯ 畫不畫)。
   * 產品說不能搬的列(`getRowCanDrag` 回 false)也算有 —— 項目照列、停用帶原因(BL-316)
   */
  hasMoveItems: (rowId: string) => boolean
  /** 選單放哪幾項、什麼順序(DataTable `rowMoveActions`,已略過非樹狀模式的「移到…」;BL-257 (e)) */
  actions: readonly DataTableRowMoveAction[]
  /** 每一項此刻的狀態(選單打開才算:「移到…」要掃一遍可放的上層) */
  itemsFor: (rowId: string) => RowMoveItems | null
  labels: RowMoveMenuLabels
}

/** 表格層:每一列的搬移項怎麼算(DataTable 提供) */
export const DataTableRowMoveControllerContext = React.createContext<RowMoveController | null>(null)
/** 列層:`rowActions` 的輸出包在這一層,選單項自己知道是哪一列(rowActions 只收 row.original,沒有列 id) */
export const DataTableRowIdContext = React.createContext<string | null>(null)

/** 讀「這一列」的搬移項(不在 DataTable 的 rowActions 裡 / 這一列沒有搬移項 → null) */
export function useRowMoveItems(): { items: RowMoveItems; labels: RowMoveMenuLabels; actions: readonly DataTableRowMoveAction[] } | null {
  const controller = React.useContext(DataTableRowMoveControllerContext)
  const rowId = React.useContext(DataTableRowIdContext)
  if (!controller || rowId == null || controller.actions.length === 0) return null
  const items = controller.itemsFor(rowId)
  return items ? { items, labels: controller.labels, actions: controller.actions } : null
}

/** 選單項本體(公開的 `DataTableRowMoveItems` 與自動 ⋯ 共用同一份):照 `actions` 的項目與順序 */
export function RowMoveMenuItems({ items, labels, actions }: { items: RowMoveItems; labels: RowMoveMenuLabels; actions: readonly DataTableRowMoveAction[] }) {
  const entry = (key: DataTableRowMoveAction, label: string, state: RowMoveItemState) => (
    <DropdownMenuItem key={key} data-row-move-item={key} disabled={state.disabled} disabledReason={state.disabledReason} onSelect={state.run}>
      {label}
    </DropdownMenuItem>
  )
  return (
    <>
      {actions.map((action) => {
        if (action === 'up') return entry('up', labels.moveRowUp, items.up)
        if (action === 'down') return entry('down', labels.moveRowDown, items.down)
        return items.moveTo ? entry('move-to', labels.moveRowTo, items.moveTo) : null
      })}
    </>
  )
}

/**
 * DS 自動補的列 ⋯(開了列拖曳、有寫回回呼、沒傳 `rowActions` 時當作 rowActions 用;data-table.spec.md「點得到的替代路徑」)。
 * 這一列沒有搬移項(子列沒開 `enableSubRowDrag`)→ 不畫鈕(空選單沒有意義)。產品說不能搬的列(`getRowCanDrag` 回 false)照畫,
 * 裡面的搬移項停用、帶原因(2026-12-08 BL-316;同 TreeView 移動選單「停用項一律帶原因」)。
 */
export function DataTableAutoRowMoveMenu() {
  const controller = React.useContext(DataTableRowMoveControllerContext)
  const rowId = React.useContext(DataTableRowIdContext)
  if (!controller || rowId == null || !controller.hasMoveItems(rowId)) return null
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="text" size="xs" iconOnly startIcon={MoreVertical} aria-label={controller.labels.rowMoreActions} data-row-move-menu="" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <AutoMenuItems />
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** 選單打開才掛上:這時才算每一項的狀態 */
function AutoMenuItems() {
  const resolved = useRowMoveItems()
  return resolved ? <RowMoveMenuItems items={resolved.items} labels={resolved.labels} actions={resolved.actions} /> : null
}

/** 「移到…」對話框的字。`DataTableLabels` extends 這一份(同上方 `RowMoveMenuLabels`) */
export interface RowMoveDialogLabels {
  /** 「移到…」對話框:標題(列名沒有就是 undefined)、上層欄位、「沒有上層」選項、上層選項的說明行(它自己的上層)、位置欄位與選項、按鈕 */
  moveRowDialogTitle: (name?: string) => string
  moveRowParentLabel: string
  moveRowNoParent: string
  moveRowParentDescription: (parent: string) => string
  moveRowPositionLabel: string
  /** 位置選項「在某一列之前」(那一列沒有名字時念第幾個;position 1 起算) */
  moveRowPositionBefore: (name: string | undefined, position: number) => string
  moveRowPositionLast: string
  moveRowCancel: string
  moveRowSubmit: string
}

// 上層下拉的值:最上層 / 某一列(列 id 是產品給的任意字串,加前綴免得撞到最上層那一項)
const ROOT_VALUE = 'root'
const rowValue = (id: string) => `row:${id}`
const parentOfValue = (value: string) => (value === ROOT_VALUE ? ROW_TREE_ROOT : value.slice('row:'.length))

export interface RowMoveDialogProps {
  /** 要搬的列;null = 關著 */
  sourceId: string | null
  onClose: () => void
  tree: RowTree
  /** 依資料順序的全部列 id(上層下拉照這個順序) */
  orderedIds: readonly string[]
  /** 列名(沒有名字回 undefined) */
  nameOf: (id: string) => string | undefined
  /** 沒有名字的列在選單裡的字(依資料順序第幾列) */
  unnamed: (id: string) => string
  /** 判斷回呼(不傳 = 結構合法就可以) */
  canDrop: (sourceId: string, targetId: string, position: DataTableRowMovePosition) => boolean
  /** 送出:寫回 + 播報(由 DataTable 做) */
  onMove: (sourceId: string, targetId: string, position: DataTableRowMovePosition) => void
  labels: RowMoveDialogLabels
}

/** 上層 parentId 底下每個允許的位置(index 0 起算、不含來源;判斷回呼說不行的不列) */
function allowedSlots(tree: RowTree, sourceId: string, parentId: string, canDrop: RowMoveDialogProps['canDrop']) {
  const siblings = (tree.childrenOf.get(parentId) ?? []).filter((id) => id !== sourceId)
  const slots: { index: number; before?: string }[] = []
  for (let index = 0; index <= siblings.length; index++) {
    const slot = rowMoveSlot(tree, sourceId, parentId, index)
    if (slot && canDrop(sourceId, slot.targetId, slot.position)) slots.push({ index, before: siblings[index] })
  }
  return slots
}

/** 可以放的上層(判斷回呼允許放在它底下任一位置:某個子列之前,或放進去 = 最後;排除自己與子孫);最上層 = 最上層任一位置允許 */
export function rowMoveParentCandidates(tree: RowTree, orderedIds: readonly string[], sourceId: string, canDrop: RowMoveDialogProps['canDrop']): string[] {
  const out: string[] = []
  if (allowedSlots(tree, sourceId, ROW_TREE_ROOT, canDrop).length > 0) out.push(ROW_TREE_ROOT)
  for (const id of orderedIds) {
    if (isRowInSubtree(tree, id, sourceId)) continue
    if (allowedSlots(tree, sourceId, id, canDrop).length > 0) out.push(id)
  }
  return out
}

/** 「移到…」對話框(data-table.spec.md「點得到的替代路徑」;長相【AI 推導 2026-12-04】) */
export function DataTableRowMoveDialog({ sourceId, onClose, tree, orderedIds, nameOf, unnamed, canDrop, onMove, labels }: RowMoveDialogProps) {
  const open = sourceId != null
  // 關閉動畫期間 sourceId 已是 null:標題沿用最後開啟的那一列,不在淡出時跳成「移動列」
  // (React 文件「Storing information from previous renders」的寫法:渲染中比對、只在換了才 setState)
  const [shownId, setShownId] = React.useState<string | null>(sourceId)
  if (sourceId != null && sourceId !== shownId) setShownId(sourceId)
  const currentParent = sourceId != null ? tree.parentOf.get(sourceId) ?? ROW_TREE_ROOT : ROW_TREE_ROOT
  const label = (id: string) => nameOf(id) ?? unnamed(id)
  const parents = React.useMemo(() => (sourceId != null ? rowMoveParentCandidates(tree, orderedIds, sourceId, canDrop) : []), [tree, orderedIds, sourceId, canDrop])
  const [parentValue, setParentValue] = React.useState<string>(ROOT_VALUE)
  const [slotValue, setSlotValue] = React.useState<string>('')
  const parentId = parentOfValue(parentValue)
  const slots = React.useMemo(() => (sourceId != null ? allowedSlots(tree, sourceId, parentId, canDrop) : []), [tree, sourceId, parentId, canDrop])
  // 開啟時:上層 = 目前的上層(沒有可放的就第一個可放的),位置 = 預設最後(研究 158 §4.4 第 2 點)
  React.useEffect(() => {
    if (sourceId == null) return
    const start = parents.includes(currentParent) ? currentParent : parents[0] ?? ROW_TREE_ROOT
    setParentValue(start === ROW_TREE_ROOT ? ROOT_VALUE : rowValue(start))
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 只在換一列開啟時重設,parents 跟著同一次開啟算出來(2026-12-04 新增;data-table.spec.md「點得到的替代路徑」上層預設目前的上層)
  }, [sourceId])
  // 換上層 → 位置回到最後一個允許的位置
  React.useEffect(() => {
    const last = slots[slots.length - 1]
    setSlotValue(last ? String(last.index) : '')
  }, [slots])
  const parentOptions: SelectOption[] = parents.map((id) => {
    if (id === ROW_TREE_ROOT) return { value: ROOT_VALUE, label: labels.moveRowNoParent }
    const grand = tree.parentOf.get(id)
    return { value: rowValue(id), label: label(id), description: grand && grand !== ROW_TREE_ROOT ? labels.moveRowParentDescription(label(grand)) : undefined }
  })
  const siblingCount = (tree.childrenOf.get(parentId) ?? []).filter((id) => id !== sourceId).length
  const slotOptions: SelectOption[] = slots.map(({ index, before }) => ({
    value: String(index),
    label: index === siblingCount ? labels.moveRowPositionLast : labels.moveRowPositionBefore(before != null ? nameOf(before) : undefined, index + 1),
  }))
  const chosen = sourceId != null && slotValue !== '' ? rowMoveSlot(tree, sourceId, parentId, Number(slotValue)) : null
  const unchanged = !chosen || (sourceId != null && isRowMoveNoop(tree, sourceId, chosen.targetId, chosen.position))
  const submit = () => {
    if (sourceId == null || !chosen || unchanged) return
    onMove(sourceId, chosen.targetId, chosen.position)
    onClose()
  }
  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) onClose() }}>
      {/* 兩個欄位的短表單、開啟期間高度不變 → hug;欄位疊成一欄 → 預設寬(同 Dialog 範例「表單」) */}
      <DialogContent height="hug" data-row-move-dialog="">
        <DialogHeader>
          <DialogTitle>{labels.moveRowDialogTitle(shownId != null ? nameOf(shownId) : undefined)}</DialogTitle>
        </DialogHeader>
        <DialogBody>
          <div className="flex flex-col gap-[var(--layout-space-loose)]">
            <Field>
              <FieldLabel>{labels.moveRowParentLabel}</FieldLabel>
              <Select searchable options={parentOptions} value={parentValue} onChange={setParentValue} />
            </Field>
            <Field>
              <FieldLabel>{labels.moveRowPositionLabel}</FieldLabel>
              <Select options={slotOptions} value={slotValue} onChange={setSlotValue} />
            </Field>
          </div>
        </DialogBody>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="tertiary">{labels.moveRowCancel}</Button>
          </DialogClose>
          <Button variant="primary" disabled={unchanged} onClick={submit} data-row-move-submit="">{labels.moveRowSubmit}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
