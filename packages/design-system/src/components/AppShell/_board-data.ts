// 看板檢視頁範例的型別與示範資料(`_` 前綴 = 示範用的私有 helper,不進 index)。
// 型別是下游 Tasks `data/types.ts` 裡看板用得到的最小子集(只當參考對過欄位名,未逐字引進);
// 資料是一個行動 App 改版專案:兩個任務群組、三種類型、五個狀態。
// 「需求單」類型沒有完成類的狀態 → 拖它時 Done 欄放不進(範例用資料示範「不能放的欄」,不另寫規則)。

export type StatusCategory = 'unstarted' | 'started' | 'done' | 'cancelled'
export type Priority = 'Urgent' | 'High' | 'Medium' | 'Low'
export type TypeLevel = 'task-group' | 'task' | 'subtask'

export interface Status {
  id: string
  name: string
  category: StatusCategory
  isSystemDefault?: boolean
  isDeprecated?: boolean
}

export interface WorkItemType {
  id: string
  name: string
  level: TypeLevel
  color: 'purple' | 'blue' | 'orange' | 'turquoise'
  statusIds: string[]
}

export interface Member {
  id: string
  name: string
}

export interface WorkItem {
  id: string
  index: string
  title: string
  typeId: string
  statusId: string
  parentId?: string
  priority?: Priority
  startDate?: string
  dueDate?: string
  createdAt: string
  updatedAt: string
  assigneeIds: string[]
}

export const BOARD_STATUSES: Status[] = [
  { id: 'st-todo', name: 'To do', category: 'unstarted', isSystemDefault: true },
  { id: 'st-progress', name: 'In progress', category: 'started', isSystemDefault: true },
  { id: 'st-review', name: 'In review', category: 'started' },
  { id: 'st-done', name: 'Completed', category: 'done', isSystemDefault: true },
  { id: 'st-cancelled', name: 'Cancelled', category: 'cancelled', isSystemDefault: true },
]

const ALL_STATUS_IDS = BOARD_STATUSES.map((status) => status.id)

export const BOARD_TYPES: WorkItemType[] = [
  { id: 'ty-group', name: 'Task group', level: 'task-group', color: 'purple', statusIds: ALL_STATUS_IDS },
  { id: 'ty-task', name: 'Task', level: 'task', color: 'blue', statusIds: ALL_STATUS_IDS },
  { id: 'ty-request', name: 'Request', level: 'task', color: 'orange', statusIds: ['st-todo', 'st-progress', 'st-review', 'st-cancelled'] },
  { id: 'ty-subtask', name: 'Subtask', level: 'subtask', color: 'turquoise', statusIds: ALL_STATUS_IDS },
]

export const BOARD_MEMBERS: Member[] = [
  { id: 'm-alan', name: 'Alan Chen' },
  { id: 'm-ada', name: 'Ada Chen' },
  { id: 'm-bob', name: 'Bob Lin' },
  { id: 'm-carol', name: 'Carol Lee' },
  { id: 'm-dave', name: 'Dave Lin' },
]

const item = (
  index: number,
  title: string,
  typeId: string,
  statusId: string,
  extra: Partial<WorkItem> = {},
): WorkItem => ({
  id: `wi-${index}`,
  index: `MA-${index}`,
  title,
  typeId,
  statusId,
  createdAt: `2026-11-${String(index).padStart(2, '0')}T09:00:00Z`,
  updatedAt: `2026-12-${String((index % 4) + 1).padStart(2, '0')}T09:00:00Z`,
  assigneeIds: [],
  ...extra,
})

export const BOARD_ITEMS: WorkItem[] = [
  item(1, 'Checkout redesign', 'ty-group', 'st-progress'),
  item(2, 'Push notification settings', 'ty-group', 'st-todo'),
  item(3, 'Move the promo code field above the order summary', 'ty-task', 'st-progress', { parentId: 'wi-1', priority: 'High', dueDate: '2026-12-12', assigneeIds: ['m-ada'] }),
  item(4, 'Show saved cards first on the payment step', 'ty-task', 'st-todo', { parentId: 'wi-1', priority: 'Medium', dueDate: '2026-12-18', assigneeIds: ['m-bob', 'm-carol'] }),
  item(5, 'Write copy for the payment failed message', 'ty-subtask', 'st-review', { parentId: 'wi-3', priority: 'Low', assigneeIds: ['m-dave'] }),
  item(6, 'Apple Pay button does not respond on the second tap', 'ty-task', 'st-done', { parentId: 'wi-1', priority: 'Urgent', dueDate: '2026-12-03', assigneeIds: ['m-alan'] }),
  item(7, 'Legal review for the new refund policy text', 'ty-request', 'st-todo', { parentId: 'wi-1', dueDate: '2026-12-20', assigneeIds: ['m-carol'] }),
  item(8, 'Quiet hours toggle in notification settings', 'ty-task', 'st-progress', { parentId: 'wi-2', priority: 'Medium', dueDate: '2026-12-15', assigneeIds: ['m-bob', 'm-ada', 'm-alan'] }),
  item(9, 'Group notifications by project', 'ty-task', 'st-todo', { parentId: 'wi-2', priority: 'Low', assigneeIds: ['m-dave'] }),
  item(10, 'Translate notification categories for Japanese', 'ty-request', 'st-review', { parentId: 'wi-2', priority: 'Medium', dueDate: '2026-12-10', assigneeIds: ['m-ada'] }),
  item(11, 'Crash report: app closes when opening an expired invite link', 'ty-task', 'st-progress', { priority: 'Urgent', dueDate: '2026-12-06', assigneeIds: ['m-alan'] }),
  item(12, 'Update the App Store screenshots', 'ty-task', 'st-done', { priority: 'Low', assigneeIds: ['m-carol'] }),
  item(13, 'Old onboarding carousel', 'ty-task', 'st-cancelled', { assigneeIds: ['m-dave'] }),
]
