// @story-trait-rationale: hasInteractiveStates -> ProjectViews — 列的狀態只有三種且各自屬於一個情境:可點列的滑過與選中在「專案檢視清單」、鎖定與不可點列(無滑過)在「看板欄位順序」;另開狀態矩陣會把同一份清單再畫一次(sortable-list.spec.md「結構」「參數」)。
// @story-baseline: packages/design-system/src/components/DataTable/data-table.stories.tsx#ColumnVisibilityPanelStates
import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { CalendarDays, Eye, EyeOff, List, MoreVertical, Plus, SquareKanban, type LucideIcon } from 'lucide-react'
import { expect, userEvent, waitFor, within } from 'storybook/test'
import { SortableList, SortableListItem } from './sortable-list'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/design-system/components/DropdownMenu/dropdown-menu'
import { Button } from '@/design-system/components/Button/button'
import { Input } from '@/design-system/components/Input/input'
import { Switch } from '@/design-system/components/Switch/switch'
import { Popover, PopoverBody, PopoverContent, PopoverFooter, PopoverHeader, PopoverTitle, PopoverTrigger } from '@/design-system/components/Popover/popover'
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
          '在面板中拖曳把手，調整一份短清單的順序。如果還要把項目移入不同資料夾，用 TreeView。',
      },
    },
  },
}
export default meta

type Story = StoryObj<typeof SortableList>

// 三則都是「觸發鈕 + 浮層面板」。單獨開這一則時面板先打開:畫面比對(scripts/data/visual-assertions.json)拍的是面板。
// 文件頁把公開的兩則畫在同一頁,同時打開會搶焦點、互相關掉 → 文件頁按了才開(story-rules.md「預設開啟的模態浮層 story」同一個理由)。
interface PanelProps { defaultOpen: boolean }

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

function ProjectViewsPanel({ defaultOpen }: PanelProps) {
  const [views, setViews] = React.useState(PROJECT_VIEWS)
  const [current, setCurrent] = React.useState('calendar')
  // 拖曳中 Esc 的範圍 = 整個面板(標題列 ×、底部「新增檢視」也在面板裡;sortable-list.spec.md「鍵盤」Esc 列)
  const [panelElement, setPanelElement] = React.useState<HTMLDivElement | null>(null)
  const addView = () => {
    const id = `view-${views.length + 1}`
    setViews((prev) => [...prev, { id, name: `清單檢視 ${prev.length + 1}`, type: 'list' }])
    setCurrent(id)
  }
  const currentView = views.find((v) => v.id === current)
  return (
    <Popover defaultOpen={defaultOpen}>
      <PopoverTrigger asChild>
        <Button variant="tertiary" startIcon={currentView && VIEW_ICONS[currentView.type]}>{`檢視：${currentView?.name ?? ''}`}</Button>
      </PopoverTrigger>
      <PopoverContent ref={setPanelElement} align="start">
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
      </PopoverContent>
    </Popover>
  )
}

export const ProjectViews: Story = {
  name: '專案檢視清單',
  parameters: {
    docs: {
      description: {
        story:
          '按「檢視」按鈕打開面板。點名稱切換檢視，拖曳把手調整順序。把「行事曆」移到第一列，仍會停留在原本選取的檢視。',
      },
    },
  },
  render: (_args, { viewMode }) => <ProjectViewsPanel defaultOpen={viewMode !== 'docs'} />,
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

function BoardColumnsPanel({ defaultOpen }: PanelProps) {
  const [columns, setColumns] = React.useState(BOARD_COLUMNS)
  const [panelElement, setPanelElement] = React.useState<HTMLDivElement | null>(null)
  return (
    <Popover defaultOpen={defaultOpen}>
      <PopoverTrigger asChild>
        <Button variant="tertiary">調整欄位順序</Button>
      </PopoverTrigger>
      <PopoverContent ref={setPanelElement} align="start">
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
      </PopoverContent>
    </Popover>
  )
}

export const BoardColumns: Story = {
  name: '看板欄位順序',
  parameters: {
    docs: {
      description: {
        story:
          '按「調整欄位順序」打開面板。新卡片一律先進入「待處理」，所以這一欄固定在最前面。試著把「卡關」移到「待審核」前面。',
      },
    },
  },
  render: (_args, { viewMode }) => <BoardColumnsPanel defaultOpen={viewMode !== 'docs'} />,
}

// ── 帶後綴:每一列一顆顯示 / 隱藏(只給畫面比對,scripts/data/visual-assertions.json;列尾放什麼看 Item Anatomy「列後面的三個位置」)──
const DASHBOARD_WIDGETS = [
  { id: 'revenue', name: '本月營收' },
  { id: 'new-signups', name: '新註冊' },
  { id: 'churn', name: '流失率' },
  { id: 'open-tickets', name: '未結客服單' },
]

function DashboardWidgetsPanel({ defaultOpen }: PanelProps) {
  const [widgets, setWidgets] = React.useState(DASHBOARD_WIDGETS)
  const [hidden, setHidden] = React.useState<Record<string, boolean>>({ churn: true })
  const [panelElement, setPanelElement] = React.useState<HTMLDivElement | null>(null)
  return (
    <Popover defaultOpen={defaultOpen}>
      <PopoverTrigger asChild>
        <Button variant="tertiary">編輯小工具</Button>
      </PopoverTrigger>
      <PopoverContent ref={setPanelElement} align="start">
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
      </PopoverContent>
    </Popover>
  )
}

export const WithEndContent: Story = {
  tags: ['test-only'],
  name: '帶後綴的列',
  render: (_args, { viewMode }) => <DashboardWidgetsPanel defaultOpen={viewMode !== 'docs'} />,
}

// 可點的列 + 後綴的 ⋯ 選單、連結、開關、輸入框:點它們、點選單項都不是「點這一列」(sortable-list.spec.md「行為」點整列);對照組 = 點名稱照常切換。
function ViewsWithMenu() {
  const [log, setLog] = React.useState<string[]>([])
  const add = (entry: string) => setLog((current) => [...current, entry])
  return (
    <div className="w-[320px]" data-testid="views-log" data-log={log.join(',')}>
      <SortableList items={['due', 'all', 'mine']} onReorder={() => {}} getItemName={(id) => ({ due: '本週到期', all: '全部任務', mine: '我負責的' })[id] ?? id} itemKind={{ text: '檢視' }}>
        <SortableListItem
          id="due"
          dragHandleLabel="拖曳重排「本週到期」"
          selectLabel="切到「本週到期」"
          onSelect={() => add('切換')}
          endContent={
            <DropdownMenu>
              <DropdownMenuTrigger asChild><ItemInlineActionButton icon={MoreVertical} size="md" aria-label="「本週到期」的更多操作" /></DropdownMenuTrigger>
              <DropdownMenuContent><DropdownMenuItem onSelect={() => add('複製')}>複製檢視</DropdownMenuItem></DropdownMenuContent>
            </DropdownMenu>
          }
        >
          本週到期
        </SortableListItem>
        <SortableListItem id="all" dragHandleLabel="拖曳重排「全部任務」" selectLabel="切到「全部任務」" onSelect={() => add('切換全部')}>全部任務</SortableListItem>
        <SortableListItem
          id="mine"
          dragHandleLabel="拖曳重排「我負責的」"
          selectLabel="切到「我負責的」"
          onSelect={() => add('切換我負責的')}
          endContent={
            <>
              <a href="#views-help" onClick={(e) => { e.preventDefault(); add('連結') }}>說明</a>
              <Switch aria-label="共用「我負責的」" onCheckedChange={() => add('開關')} />
              <Input aria-label="「我負責的」筆數上限" className="w-16" onChange={() => add('打字')} />
            </>
          }
        >
          我負責的
        </SortableListItem>
      </SortableList>
    </div>
  )
}

export const EndContentPressIsNotRowPress: Story = {
  name: '點後綴的控件不會切換這一列(回歸鎖)',
  tags: ['test-only'],
  render: () => <ViewsWithMenu />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const log = () => canvas.getByTestId('views-log').dataset.log
    await userEvent.click(canvas.getByRole('button', { name: '「本週到期」的更多操作' }))
    const item = await within(document.body).findByRole('menuitem', { name: '複製檢視' })
    await expect(log(), '點 ⋯ 不切換這一列').toBe('')
    await userEvent.click(item)
    await waitFor(() => expect(log(), '點選單項只做那一項的事').toBe('複製'))
    await waitFor(() => expect(document.querySelector('[role="menu"]')).toBeNull())
    await userEvent.click(canvas.getByText('本週到期'))
    await waitFor(() => expect(log(), '點名稱照常切換').toBe('複製,切換'))
    await userEvent.click(canvas.getByRole('link', { name: '說明' }))
    await waitFor(() => expect(log(), '點連結只做連結的事').toBe('複製,切換,連結'))
    await userEvent.click(canvas.getByRole('switch', { name: '共用「我負責的」' }))
    await waitFor(() => expect(log(), '點開關只切開關').toBe('複製,切換,連結,開關'))
    const limit = canvas.getByRole('textbox', { name: '「我負責的」筆數上限' })
    await userEvent.click(limit)
    await expect(log(), '點輸入框不切換這一列').toBe('複製,切換,連結,開關')
    await userEvent.type(limit, '5')
    await waitFor(() => expect(log(), '輸入框照常打字').toBe('複製,切換,連結,開關,打字'))
  },
}

// 型別守門(`npm run typecheck:stories`):清單自己不管載入,產品在它的位置放骨架列(sortable-list.spec.md「載入中」);開了 `loading`,下一行的 @ts-expect-error 變成沒用到而編不過。
// @ts-expect-error SortableList 沒有 loading(sortable-list.spec.md「載入中」)
void ({ items: [], onReorder: () => {}, getItemName: () => '清單', itemKind: 'item', loading: true } satisfies Omit<React.ComponentProps<typeof SortableList>, 'children'>)

// 固定在第一個的檢視:不能搬,但點了照樣切過去 → 名稱維持正文色,不能搬由鎖頭說;鎖定又不能點的列才是停用色(sortable-list.spec.md「結構」)。
export const LockedButClickable: Story = {
  name: '固定位置但可以點的列(回歸鎖)',
  tags: ['test-only'],
  render: () => (
    <div className="w-[320px]">
      <SortableList items={['due']} onReorder={() => {}} getItemName={() => '本週到期'} itemKind={{ text: '檢視' }}>
        <SortableListItem id="all" locked dragHandleLabel="拖曳重排「全部任務」" selectLabel="切到「全部任務」" onSelect={() => {}}>全部任務</SortableListItem>
        <SortableListItem id="due" dragHandleLabel="拖曳重排「本週到期」" selectLabel="切到「本週到期」" onSelect={() => {}}>本週到期</SortableListItem>
        <SortableListItem id="trash" locked dragHandleLabel="拖曳重排「垃圾桶」">垃圾桶</SortableListItem>
      </SortableList>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const color = (name: string) => getComputedStyle(within(canvasElement).getByText(name)).color
    await expect(color('全部任務'), '可點的鎖定列與一般列同色').toBe(color('本週到期'))
    await expect(color('垃圾桶'), '不能點的鎖定列是停用色').not.toBe(color('本週到期'))
    const canvas = within(canvasElement)
    await expect(canvas.getAllByRole('img', { name: '已鎖定' }), '兩個鎖定的列,讀屏都聽得出鎖定').toHaveLength(2)
    // toHaveAccessibleDescription 不採計 aria-label(瀏覽器採計),所以驗「說明指到的那個元素叫什麼」。
    const described = canvas.getByRole('button', { name: '切到「全部任務」' }).getAttribute('aria-describedby')
    await expect(document.getElementById(described ?? ''), 'Tab 停在可點的鎖定列也聽得到').toHaveAccessibleName('已鎖定')
    await expect(canvas.getByRole('button', { name: '切到「本週到期」' }), '沒鎖定的列不念').not.toHaveAttribute('aria-describedby')
  },
}
