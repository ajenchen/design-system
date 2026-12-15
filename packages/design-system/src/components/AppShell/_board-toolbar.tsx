// 看板檢視頁範例:工具列(左搜尋 / 右 篩選、排序、⋮)。`_` 前綴 = 示範用的私有 helper,不進 index。
// 照抄下游 Tasks `pages/work-items/BoardToolbar.tsx` + `FilterPanel.tsx`(篩選鈕與求值)+ `components/ProjectViewTabs.tsx`(⋮ 的編輯 / 刪除檢視)。
// 改動:專案檢視的編輯 / 刪除對話框與匯出對話框範例沒有 → 點了用 Toast 說明;面板文字改由頁面外層的 I18nProvider(EN_US_LABELS)給。
// ── 消費的 SSOT ──
// - 工具列擺法:../../patterns/action-bar/action-bar.spec.md「搜尋框」(左搜尋、右操作;搜尋框 min-w-40 max-w-xs flex-1,同 stories-helpers/scene/data-toolbar.tsx)
// - 篩選 / 排序面板:../DataTable/data-table-filter-panel.tsx DataTableFilterPanel、../DataTable/data-table-sort-manager.tsx DataTableSortManager(Popover width="hug" + p-0)
// - ⋮:../DropdownMenu/dropdown-menu.tsx(開關項 = CheckboxItem indicator="switch";停用說原因 = disabledReason)
// - Overflow 圖示:MoreVertical(ui-development.md「Icon canonical」)
import { useState, type RefObject } from 'react'
import type { ColumnDef, SortingState } from '@tanstack/react-table'
import type { DataTableFeatures } from '@/design-system/components/DataTable/data-table'
import { ArrowUpDown, CircleX, Download, Filter as FilterIcon, Layers, MoreVertical, Pencil, Search, Trash2 } from 'lucide-react'
import { Button } from '@/design-system/components/Button/button'
import { ButtonGroup } from '@/design-system/components/Button/button-group'
import { Input } from '@/design-system/components/Input/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/design-system/components/Popover/popover'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/design-system/components/DropdownMenu/dropdown-menu'
import { DataTableFilterPanel, isFilterTreeActive, type FilterTree } from '@/design-system/components/DataTable/data-table-filter-panel'
import { evaluateTree } from '@/design-system/components/DataTable/filter-tree'
import { DataTableSortManager } from '@/design-system/components/DataTable/data-table-sort-manager'
import { toast } from '@/design-system/components/Toast/toast'
import type { PersonData } from '@/design-system/components/PeoplePicker/person-display'
import type { Member, Status, WorkItem, WorkItemType } from './_board-data'
import { PRIORITIES, toPersonValue } from './_board-meta'
import { BOARD_SORT_COLUMNS, type BoardPrefs } from './_board-model'

/** 一筆工作項目符不符合篩選(工作項目 → 篩選列的投影;key 對齊下方篩選欄位的 id) */
export function evaluateWorkItemFilter(tree: FilterTree, item: WorkItem, personOf: (id: string) => PersonData | null): boolean {
  const assignees = item.assigneeIds.map(personOf).filter((person): person is PersonData => person !== null)
  return evaluateTree(tree, {
    title: `${item.title} ${item.index}`,
    type: item.typeId,
    status: item.statusId,
    priority: item.priority ?? '',
    dueDate: item.dueDate ?? '',
    assignees: assignees.length ? assignees : '',
  })
}

/** 篩選鈕:套用條件後 pressed(Tasks 另有條件數徽章,它的計數函式不在轉來的檔裡,範例不自己發明一份) */
function FilterPanel({
  value,
  onChange,
  types,
  statuses,
  members,
}: {
  value: FilterTree
  onChange: (next: FilterTree) => void
  types: WorkItemType[]
  statuses: Status[]
  members: Member[]
}) {
  const [open, setOpen] = useState(false)
  const people = members.map(toPersonValue)
  const filterColumns: Array<ColumnDef<DataTableFeatures, WorkItem>> = [
    { id: 'title', header: 'Title', meta: { type: 'string' } },
    { id: 'type', header: 'Work item type', meta: { type: 'select', options: types.map((type) => ({ value: type.id, label: type.name })) } },
    { id: 'status', header: 'Status', meta: { type: 'select', options: statuses.map((status) => ({ value: status.id, label: status.name })) } },
    { id: 'priority', header: 'Priority', meta: { type: 'select', options: PRIORITIES.map((priority) => ({ value: priority, label: priority })) } },
    { id: 'dueDate', header: 'Due date', meta: { type: 'date' } },
    { id: 'assignees', header: 'Assignees', meta: { type: 'multiPerson', people } },
  ]
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="text"
          size="sm"
          iconOnly
          startIcon={FilterIcon}
          aria-label="Filter"
          pressed={isFilterTreeActive(value)}
        />
      </PopoverTrigger>
      <PopoverContent align="end" width="hug" className="p-0">
        <DataTableFilterPanel columns={filterColumns} value={value} onChange={onChange} onClose={() => setOpen(false)} />
      </PopoverContent>
    </Popover>
  )
}

export function BoardToolbar({
  search,
  setSearch,
  searchInputRef,
  filterTree,
  setFilterTree,
  filterTypes,
  filterStatuses,
  filterMembers,
  sorting,
  setSorting,
  prefs,
  updatePrefs,
}: {
  search: string
  setSearch: (value: string) => void
  searchInputRef: RefObject<HTMLInputElement>
  filterTree: FilterTree
  setFilterTree: (next: FilterTree) => void
  filterTypes: WorkItemType[]
  filterStatuses: Status[]
  filterMembers: Member[]
  sorting: SortingState
  setSorting: (next: SortingState) => void
  prefs: BoardPrefs
  updatePrefs: (patch: Partial<BoardPrefs>) => void
}) {
  const [sortOpen, setSortOpen] = useState(false)
  return (
    <div className="flex min-w-0 items-center justify-between gap-[var(--layout-space-loose)] pb-[var(--layout-space-tight)]">
      <div className="min-w-40 max-w-xs flex-1">
        <Input
          ref={searchInputRef}
          size="sm"
          startIcon={Search}
          placeholder="Search title or index"
          aria-label="Search work items"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </div>
      <ButtonGroup className="shrink-0">
        <FilterPanel value={filterTree} onChange={setFilterTree} types={filterTypes} statuses={filterStatuses} members={filterMembers} />
        <Popover open={sortOpen} onOpenChange={setSortOpen}>
          <PopoverTrigger asChild>
            <Button variant="text" size="sm" iconOnly startIcon={ArrowUpDown} aria-label="Sort" pressed={sorting.length > 0} />
          </PopoverTrigger>
          <PopoverContent align="end" width="hug" className="p-0">
            <DataTableSortManager
              columns={[...BOARD_SORT_COLUMNS]}
              sorting={sorting}
              onSortingChange={setSorting}
              onClose={() => setSortOpen(false)}
            />
          </PopoverContent>
        </Popover>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="text" size="sm" iconOnly startIcon={MoreVertical} aria-label="More actions" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem startIcon={Pencil} onSelect={() => toast({ title: 'Edit view opens the view settings dialog in the product' })}>
              Edit view…
            </DropdownMenuItem>
            {/* 切了立刻生效的設定 = 列尾開關;每一項都有前綴圖示(同一組前綴一致) */}
            <DropdownMenuCheckboxItem
              indicator="switch"
              startIcon={Layers}
              checked={prefs.groupByTaskGroup}
              onCheckedChange={(checked) => updatePrefs({ groupByTaskGroup: Boolean(checked) })}
            >
              Group by task group
            </DropdownMenuCheckboxItem>
            <DropdownMenuCheckboxItem
              indicator="switch"
              startIcon={CircleX}
              checked={prefs.showCancelled}
              onCheckedChange={(checked) => updatePrefs({ showCancelled: Boolean(checked) })}
            >
              Show cancelled
            </DropdownMenuCheckboxItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem startIcon={Download} onSelect={() => toast({ title: 'Export opens the export dialog in the product' })}>
              Export…
            </DropdownMenuItem>
            <DropdownMenuItem
              startIcon={Trash2}
              className="text-error"
              onSelect={() => toast({ title: 'Delete view asks for confirmation in the product' })}
            >
              Delete view…
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </ButtonGroup>
    </div>
  )
}
