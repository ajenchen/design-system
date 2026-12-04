// @story-trait-rationale: hasInteractiveStates -> ProjectViews — 列的狀態只有三種且各自屬於一個情境:可點列的滑過與選中在「專案檢視清單」、鎖定在「看板欄位順序」、不可點列(無滑過)在「帶後綴的列」;另開狀態矩陣會把同一份清單再畫一次(sortable-list.spec.md「結構」「參數」)。
// @story-baseline: packages/design-system/src/components/DataTable/data-table.stories.tsx#ColumnVisibilityPanelStates
import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { CalendarDays, Eye, EyeOff, List, Plus, SquareKanban, type LucideIcon } from 'lucide-react'
import { SortableList, SortableListItem } from './sortable-list'
import { Button } from '@/design-system/components/Button/button'
import { Popover, PopoverBody, PopoverFooter, PopoverHeader, PopoverTitle } from '@/design-system/components/Popover/popover'
import { ItemInlineActionButton } from '@/design-system/patterns/element-anatomy/item-anatomy'

const meta: Meta<typeof SortableList> = {
  title: 'Design System/Components/SortableList/展示',
  tags: ['autodocs'],
  component: SortableList,
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          '面板裡一條可以拖曳排序的短清單:拖把手換順序,讀屏會念名稱與第幾項,拖曳中按 Esc 只取消拖曳。每一列可以點(切過去,目前那一列標選中)、可以帶一顆後綴小動作、也可以兩者都沒有。表格的列與欄直接拖改用 DataTable 自己的重排,有階層的改用 TreeView。',
      },
    },
  },
}
export default meta

type Story = StoryObj<typeof SortableList>

// ── 專案檢視清單:可點、選中、底部新增 ──
type ViewType = 'list' | 'calendar' | 'board'
interface ProjectView { id: string; name: string; type: ViewType }
const VIEW_ICONS: Record<ViewType, LucideIcon> = { list: List, calendar: CalendarDays, board: SquareKanban }
const PROJECT_VIEWS: ProjectView[] = [
  { id: 'list', name: '清單', type: 'list' },
  { id: 'calendar', name: '行事曆', type: 'calendar' },
  { id: 'due-this-week', name: '本週到期', type: 'list' },
  { id: 'sprint-board', name: 'Sprint 24 看板', type: 'board' },
]

function ProjectViewsPanel() {
  const [views, setViews] = React.useState(PROJECT_VIEWS)
  const [current, setCurrent] = React.useState('calendar')
  // 拖曳中 Esc 的範圍 = 整個面板(標題列 ×、底部「新增檢視」也在面板裡;sortable-list.spec.md「鍵盤」Esc 列)
  const [panelElement, setPanelElement] = React.useState<HTMLDivElement | null>(null)
  const addView = () => {
    const id = `view-${views.length + 1}`
    setViews((prev) => [...prev, { id, name: '未命名的清單檢視', type: 'list' }])
    setCurrent(id)
  }
  return (
    <Popover>
      <div ref={setPanelElement} className="flex w-72 flex-col">
        <PopoverHeader>
          <PopoverTitle>檢視</PopoverTitle>
        </PopoverHeader>
        <PopoverBody className="!px-0 !py-0">
          <SortableList
            items={views.map((v) => v.id)}
            onReorder={(next) => setViews(next.flatMap((id) => views.filter((v) => v.id === id)))}
            getItemName={(id) => views.find((v) => v.id === id)?.name}
            itemKind={{ text: '檢視' }}
            escapeLayerElement={panelElement}
          >
            {views.map((view) => (
              <SortableListItem
                key={view.id}
                id={view.id}
                startIcon={VIEW_ICONS[view.type]}
                selected={view.id === current}
                onSelect={() => setCurrent(view.id)}
                selectLabel={`切到「${view.name}」`}
                dragHandleLabel={`拖曳重排「${view.name}」`}
              >
                {view.name}
              </SortableListItem>
            ))}
          </SortableList>
        </PopoverBody>
        <PopoverFooter className="justify-start">
          <Button variant="tertiary" size="sm" startIcon={Plus} onClick={addView}>新增檢視</Button>
        </PopoverFooter>
      </div>
    </Popover>
  )
}

export const ProjectViews: Story = {
  name: '專案檢視清單',
  parameters: {
    docs: {
      description: {
        story:
          '專案管理工具的「檢視」面板:每一列 = 拖曳把手 + 檢視類型圖示 + 名稱。點一列(鍵盤:Tab 到那一列按 Enter)切到那個檢視,目前的檢視標選中;把手只拖曳,點把手不會切換。底部「新增檢視」固定在面板底部,清單太長時只有清單捲動。',
      },
    },
  },
  render: () => <ProjectViewsPanel />,
}

// ── 看板狀態欄:不能點、沒有後綴、第一欄鎖定 ──
const BOARD_COLUMNS = [
  { id: 'todo', name: '待處理' },
  { id: 'in-progress', name: '進行中' },
  { id: 'in-review', name: '待審核' },
  { id: 'blocked', name: '卡關' },
  { id: 'done', name: '已完成' },
]
/** 新卡片一律先進「待處理」,這一欄永遠在最前面 */
const LOCKED_BOARD_COLUMN = 'todo'

function BoardColumnsPanel() {
  const [columns, setColumns] = React.useState(BOARD_COLUMNS)
  const [panelElement, setPanelElement] = React.useState<HTMLDivElement | null>(null)
  return (
    <Popover>
      <div ref={setPanelElement} className="flex w-72 flex-col">
        <PopoverHeader>
          <PopoverTitle>看板欄位順序</PopoverTitle>
        </PopoverHeader>
        <PopoverBody className="!px-0 !py-0">
          <SortableList
            items={columns.filter((c) => c.id !== LOCKED_BOARD_COLUMN).map((c) => c.id)}
            // 鎖定欄不在 items 裡:搬完的順序接在它後面
            onReorder={(next) =>
              setColumns([...columns.filter((c) => c.id === LOCKED_BOARD_COLUMN), ...next.flatMap((id) => columns.filter((c) => c.id === id))])
            }
            getItemName={(id) => columns.find((c) => c.id === id)?.name}
            announceOrder={columns.map((c) => c.id)}
            itemKind="column"
            escapeLayerElement={panelElement}
          >
            {columns.map((column) => (
              <SortableListItem key={column.id} id={column.id} locked={column.id === LOCKED_BOARD_COLUMN} dragHandleLabel={`拖曳重排「${column.name}」`}>
                {column.name}
              </SortableListItem>
            ))}
          </SortableList>
        </PopoverBody>
      </div>
    </Popover>
  )
}

export const BoardColumns: Story = {
  name: '看板欄位順序',
  parameters: {
    docs: {
      description: {
        story:
          '只排順序的清單:每一列只有把手與名稱,不能點、沒有後綴(後綴不是必帶的)。「待處理」是新卡片進來的那一欄,鎖定在最前面 —— 把手位換成鎖頭、名稱停用色,別的欄排不到它前面。',
      },
    },
  },
  render: () => <BoardColumnsPanel />,
}

// ── 帶後綴:每一列一顆顯示 / 隱藏 ──
const DASHBOARD_WIDGETS = [
  { id: 'revenue', name: '本月營收' },
  { id: 'new-signups', name: '新註冊' },
  { id: 'churn', name: '流失率' },
  { id: 'open-tickets', name: '未結客服單' },
]

function DashboardWidgetsPanel() {
  const [widgets, setWidgets] = React.useState(DASHBOARD_WIDGETS)
  const [hidden, setHidden] = React.useState<Record<string, boolean>>({ churn: true })
  const [panelElement, setPanelElement] = React.useState<HTMLDivElement | null>(null)
  return (
    <Popover>
      <div ref={setPanelElement} className="flex w-72 flex-col">
        <PopoverHeader>
          <PopoverTitle>儀表板小工具</PopoverTitle>
        </PopoverHeader>
        <PopoverBody className="!px-0 !py-0">
          <SortableList
            items={widgets.map((w) => w.id)}
            onReorder={(next) => setWidgets(next.flatMap((id) => widgets.filter((w) => w.id === id)))}
            getItemName={(id) => widgets.find((w) => w.id === id)?.name}
            itemKind="item"
            escapeLayerElement={panelElement}
          >
            {widgets.map((widget) => {
              const visible = !hidden[widget.id]
              return (
                <SortableListItem
                  key={widget.id}
                  id={widget.id}
                  dragHandleLabel={`拖曳重排「${widget.name}」`}
                  endContent={
                    <ItemInlineActionButton
                      icon={visible ? Eye : EyeOff}
                      size="md"
                      aria-label={visible ? `隱藏「${widget.name}」` : `顯示「${widget.name}」`}
                      onClick={() => setHidden((prev) => ({ ...prev, [widget.id]: visible }))}
                    />
                  }
                >
                  {widget.name}
                </SortableListItem>
              )
            })}
          </SortableList>
        </PopoverBody>
      </div>
    </Popover>
  )
}

export const WithEndContent: Story = {
  name: '帶後綴的列',
  parameters: {
    docs: {
      description: {
        story:
          'SaaS 後台的儀表板:拖曳決定小工具的排列順序,每一列右端一顆眼睛切換顯示 / 隱藏(同 DataTable「欄位顯示」面板的列)。這種列不能點,所以沒有滑過底色;後綴與名稱的最小距離 = 列的右內距。',
      },
    },
  },
  render: () => <DashboardWidgetsPanel />,
}
