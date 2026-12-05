// 看板檢視頁範例的資料規則(只有資料,不碰畫面;`_` 前綴 = 示範用的私有 helper,不進 index)。
// 照抄下游 Tasks `pages/work-items/board-model.ts` + `board-prefs.ts`(併成一檔)。
// 改動:Tasks 的狀態流轉檢查(WorkItemTable `isStatusTransitionAllowed`)範例沒有 → 只看類型有沒有那個狀態。

import { useCallback, useState } from 'react'
import type { SortingState } from '@tanstack/react-table'
import type { Status, StatusCategory, WorkItem, WorkItemType } from './_board-data'
import { PRIORITIES } from './_board-meta'

// ── 欄 ──

/** 預設三欄(Unstarted / Started / Done);Cancelled 欄預設不顯示,從工具列 ⋮ 打開 */
export const DEFAULT_BOARD_CATEGORIES: StatusCategory[] = ['unstarted', 'started', 'done']

/** 一欄 = 一個狀態分類 */
export function categoryOf(item: WorkItem, statusById: (id: string) => Status | undefined): StatusCategory | undefined {
  return statusById(item.statusId)?.category
}

/**
 * 拖到另一欄時要變成的狀態:這個類型在那個分類裡的狀態,有系統預設的先用它,否則取第一個。
 * 同一欄 = 不換狀態;一個都不能去 = undefined(那一欄在拖曳中不能放)。
 */
export function boardTargetStatus(
  item: WorkItem,
  category: StatusCategory,
  type: WorkItemType | undefined,
  statusById: (id: string) => Status | undefined,
): Status | undefined {
  const current = statusById(item.statusId)
  if (current?.category === category) return current
  if (!type) return undefined
  const allowed = type.statusIds
    .map((id) => statusById(id))
    .filter((status): status is Status => Boolean(status) && status!.category === category && !status!.isDeprecated)
  return allowed.find((status) => status.isSystemDefault) ?? allowed[0]
}

// ── 卡片與泳道 ──

/** 不分泳道時的唯一一列 */
export const ALL_LANE_ID = '__all__'
/** 依 Task group 分泳道時,不屬於任何 Task group 的項目 */
export const NO_TASK_GROUP_LANE_ID = '__no-task-group__'

/** Task group 本身不是卡片(依 Task group 分泳道時它就是泳道) */
export function isBoardCard(item: WorkItem, typeById: (id: string) => WorkItemType | undefined): boolean {
  return typeById(item.typeId)?.level !== 'task-group'
}

/** 這個項目屬於哪個 Task group:往上找第一個 Task group 層級的上層 */
export function taskGroupOf(
  item: WorkItem,
  byId: Map<string, WorkItem>,
  typeById: (id: string) => WorkItemType | undefined,
): string | undefined {
  const visited = new Set<string>()
  let parentId = item.parentId
  while (parentId && !visited.has(parentId)) {
    visited.add(parentId)
    const parent = byId.get(parentId)
    if (!parent) return undefined
    if (typeById(parent.typeId)?.level === 'task-group') return parent.id
    parentId = parent.parentId
  }
  return undefined
}

export interface BoardLane {
  id: string
  /** 依 Task group 分泳道時,這個泳道的 Task group(「No task group」與不分泳道時沒有) */
  taskGroup?: WorkItem
  /** 分類 → 這一格的卡片(照目前的排序) */
  cells: Map<StatusCategory, WorkItem[]>
  count: number
}

export function buildBoardLanes({
  cards,
  allItems,
  categories,
  groupByTaskGroup,
  showEmptyLanes,
  statusById,
  typeById,
}: {
  /** 篩選後要畫的卡片(已排好) */
  cards: WorkItem[]
  /** 看得到的全部項目(找 Task group 與泳道順序用) */
  allItems: WorkItem[]
  categories: StatusCategory[]
  groupByTaskGroup: boolean
  /** 沒有任何篩選時,沒有卡片的 Task group 也畫出泳道(才能從那裡新增) */
  showEmptyLanes: boolean
  statusById: (id: string) => Status | undefined
  typeById: (id: string) => WorkItemType | undefined
}): BoardLane[] {
  const emptyCells = () => new Map(categories.map((category) => [category, [] as WorkItem[]]))
  if (!groupByTaskGroup) {
    const lane: BoardLane = { id: ALL_LANE_ID, cells: emptyCells(), count: 0 }
    for (const card of cards) {
      const cell = lane.cells.get(categoryOf(card, statusById) as StatusCategory)
      if (!cell) continue
      cell.push(card)
      lane.count += 1
    }
    return [lane]
  }
  const byId = new Map(allItems.map((item) => [item.id, item]))
  const lanes = new Map<string, BoardLane>()
  for (const item of allItems) {
    if (typeById(item.typeId)?.level === 'task-group') {
      lanes.set(item.id, { id: item.id, taskGroup: item, cells: emptyCells(), count: 0 })
    }
  }
  const noGroup: BoardLane = { id: NO_TASK_GROUP_LANE_ID, cells: emptyCells(), count: 0 }
  for (const card of cards) {
    const groupId = taskGroupOf(card, byId, typeById)
    const lane = (groupId && lanes.get(groupId)) || noGroup
    const cell = lane.cells.get(categoryOf(card, statusById) as StatusCategory)
    if (!cell) continue
    cell.push(card)
    lane.count += 1
  }
  // 「No task group」放最後
  return [...lanes.values(), noGroup].filter((lane) => lane.count > 0 || (showEmptyLanes && lane.taskGroup))
}

// ── 排序(工具列的排序鈕;每一欄各自照同一個規則排)──

export const BOARD_SORT_COLUMNS: ReadonlyArray<{ id: string; header: string }> = [
  { id: 'workItem', header: 'Work item' },
  { id: 'index', header: 'ID' },
  { id: 'status', header: 'Status' },
  { id: 'priority', header: 'Priority' },
  { id: 'startDate', header: 'Start date' },
  { id: 'dueDate', header: 'Due date' },
  { id: 'createTime', header: 'Create time' },
  { id: 'updateTime', header: 'Update time' },
]

function indexNumber(item: WorkItem): number {
  const match = /(\d+)$/.exec(item.index)
  return match ? Number(match[1]) : Number.POSITIVE_INFINITY
}

/** 一個欄位的比較值;空值一律排在最後 */
function sortValue(item: WorkItem, columnId: string, statusOrder: Map<string, number>): string | number | undefined {
  switch (columnId) {
    case 'workItem':
      return item.title.toLocaleLowerCase()
    case 'index':
      return indexNumber(item)
    case 'status':
      return statusOrder.get(item.statusId)
    case 'priority':
      return item.priority ? PRIORITIES.indexOf(item.priority) : undefined
    case 'startDate':
      return item.startDate
    case 'dueDate':
      return item.dueDate
    case 'createTime':
      return item.createdAt
    case 'updateTime':
      return item.updatedAt
    default:
      return undefined
  }
}

export function sortBoardCards(cards: WorkItem[], sorting: SortingState, statuses: Status[]): WorkItem[] {
  if (sorting.length === 0) return cards
  const statusOrder = new Map(statuses.map((status, index) => [status.id, index]))
  const original = new Map(cards.map((card, index) => [card.id, index]))
  return [...cards].sort((a, b) => {
    for (const rule of sorting) {
      const left = sortValue(a, rule.id, statusOrder)
      const right = sortValue(b, rule.id, statusOrder)
      if (left === right) continue
      if (left === undefined) return 1
      if (right === undefined) return -1
      const compared = left < right ? -1 : 1
      return rule.desc ? -compared : compared
    }
    return (original.get(a.id) ?? 0) - (original.get(b.id) ?? 0)
  })
}

// ── 看板設定(分泳道、Cancelled 欄、收起的泳道)──

export interface BoardPrefs {
  groupByTaskGroup: boolean
  showCancelled: boolean
  collapsedLanes: string[]
}

const DEFAULT_BOARD_PREFS: BoardPrefs = { groupByTaskGroup: false, showCancelled: false, collapsedLanes: [] }

/** 範例只記在這一則 story 裡(Tasks 是每個 Board 檢視各記一份) */
export function useBoardPrefs(initialPrefs?: Partial<BoardPrefs>) {
  const [prefs, setPrefs] = useState<BoardPrefs>({ ...DEFAULT_BOARD_PREFS, ...initialPrefs })
  const update = useCallback((patch: Partial<BoardPrefs>) => setPrefs((previous) => ({ ...previous, ...patch })), [])
  return [prefs, update] as const
}
