// @story-baseline: components/DataTable/data-table.stories.tsx#ColumnResize — 欄頭右緣把手用同一個 DataTable;右側面板的組法照 components/AppShell/app-shell.anatomy.stories.tsx#ShellSnapshot。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, userEvent, within } from 'storybook/test'
import * as React from 'react'
import { ResizeHandle } from './resize-handle'
import { Button } from '@/design-system/components/Button/button'
import { DataTable, type DataTableProps } from '@/design-system/components/DataTable/data-table'
import { Field, FieldLabel } from '@/design-system/components/Field/field'
import { ScrollArea } from '@/design-system/components/ScrollArea/scroll-area'
import { Textarea } from '@/design-system/components/Textarea/textarea'
import { AppShell, AppShellAside } from '@/design-system/components/AppShell/app-shell'
import { ActiveSprintView, ISSUES, ISSUE_DETAIL_WIDTH, IssueDetail, PageHeader } from '@/design-system/components/AppShell/_demo-helpers'
import { SegmentedControl, SegmentedControlItem } from '@/design-system/components/SegmentedControl/segmented-control'
import { DocText } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ExampleSection, ExampleStack } from '@/design-system/stories-helpers/examples/tutorial-page'
import { SimulatedBrowser } from '@/design-system/stories-helpers/scene/simulated-browser'

const meta: Meta<typeof ResizeHandle> = {
  title: 'Design System/Patterns/Resize Handle',
  tags: ['autodocs'],
  component: ResizeHandle,
  parameters: {
    layout: 'padded',
    docs: { description: { component: '拖曳欄位或面板邊緣調整大小。用 Tab 聚焦把手後，按哪個方向鍵，邊線就往哪移，所以右側面板的左緣按左鍵會變寬。對話框和 Sheet 不能拖邊調整，改選固定寬度。' } },
  },
}
export default meta

type Story = StoryObj<typeof ResizeHandle>

type OrderRow = { id: string; amount: number; customer: string }

const ORDERS: OrderRow[] = [
  { id: 'SO-20481', amount: 128000, customer: '宏遠貿易' },
  { id: 'SO-20482', amount: 46500, customer: '森田設計' },
  { id: 'SO-20483', amount: 9800, customer: '青禾選物' },
]

/** 三欄用同一組限制:最窄 120(Home 到這裡),`max` 有給才有最寬(End 到那裡)。 */
function orderColumns(max?: number): DataTableProps<OrderRow>['columns'] {
  const limits = { minWidth: 120, maxWidth: max }
  return [
    { accessorKey: 'id', header: '訂單編號', meta: { type: 'string', width: 160, ...limits } },
    { accessorKey: 'amount', header: '訂單金額', meta: { type: 'currency', prefix: '$', width: 200, ...limits } },
    { accessorKey: 'customer', header: '客戶', meta: { type: 'string', width: 200, ...limits } },
  ]
}

const COLUMNS_FREE = orderColumns()
const COLUMNS_LIMITED = orderColumns(320)

function ColumnSizeDemo() {
  const [mode, setMode] = React.useState('free')
  return (
    <div className="flex flex-col items-start gap-[var(--layout-space-loose)]">
      <SegmentedControl aria-label="欄寬限制" value={mode} onValueChange={setMode}>
        <SegmentedControlItem value="free">無上限</SegmentedControlItem>
        <SegmentedControlItem value="limited">上限 320px</SegmentedControlItem>
        <SegmentedControlItem value="disabled">停用</SegmentedControlItem>
      </SegmentedControl>
      <DocText>
        {mode === 'disabled'
          ? '滑過不變色，游標也不變。按 Tab 會略過這些線。'
          : '拖曳欄名右側的線，或聚焦後按左右鍵，每次移動 16px。按 Home 回到 120px。'}
        {mode === 'limited' && '按 End 跳到 320px。'}
        {mode === 'free' && '沒有上限時，按 End 不會改變欄寬。'}
      </DocText>
      <div className="w-full max-w-3xl">
        <DataTable
          key={mode}
          columns={mode === 'limited' ? COLUMNS_LIMITED : COLUMNS_FREE}
          data={ORDERS}
          maxHeight="none"
          enableColumnResize={mode !== 'disabled'}
          aria-label="本週訂單"
        />
      </div>
    </div>
  )
}

// 右側面板:把手貼在左緣,由 AppShellAside 自己畫。關掉面板後,頁首的「議題詳情」把它叫回來。
function PanelWidthDemo() {
  const [asideOpen, setAsideOpen] = React.useState(true)
  return (
    <SimulatedBrowser url="/sprints/42" height={400}>
      <AppShell
        layout="primary-sidebar"
        className="h-full"
        mainMinWidth={360}
        skipToMain={false}
        header={
          <PageHeader
            title="Sprint 42"
            includeSidebarTrigger={false}
            actions={<Button variant="tertiary" size="sm" onClick={() => setAsideOpen(true)}>議題詳情</Button>}
          />
        }
        aside={
          <AppShellAside title={ISSUES[0].id} contentType="issue-detail" widthRange={ISSUE_DETAIL_WIDTH}>
            <IssueDetail issue={ISSUES[0]} />
          </AppShellAside>
        }
        asideOpen={asideOpen}
        onAsideOpenChange={setAsideOpen}
      >
        <ActiveSprintView />
      </AppShell>
    </SimulatedBrowser>
  )
}

const RUN_LOG: { at: string; text: string }[] = [
  { at: '14:02:10', text: '連線到訂單資料庫' },
  { at: '14:02:10', text: '檢查查詢語法，沒有錯誤' },
  { at: '14:02:11', text: '讀取 orders，共 12,480 筆' },
  { at: '14:02:12', text: '讀取 customers，共 3,216 筆' },
  { at: '14:02:13', text: '合併兩張表，12,480 筆都對得上' },
  { at: '14:02:14', text: '依金額由大到小排序' },
  { at: '14:02:14', text: '取出前 100 筆' },
  { at: '14:02:15', text: '幣別都是新台幣，不用換算' },
  { at: '14:02:15', text: '寫入暫存結果，保留 24 小時' },
  { at: '14:02:16', text: '通知訂閱這份報表的 4 位成員' },
  { at: '14:02:16', text: '完成，共花 6.1 秒' },
]

/** 執行紀錄在下半部,把手貼在它的上緣;面板拉高就多看到幾行,上面的查詢語法跟著縮。 */
function PanelHeightDemo() {
  const [height, setHeight] = React.useState(200)
  return (
    <div className="flex h-[440px] w-full max-w-3xl flex-col rounded-md border border-divider bg-surface">
      <div className="flex min-h-0 flex-1 flex-col px-[var(--layout-space-loose)] py-[var(--layout-space-tight)]">
        <Field className="min-h-0 flex-1">
          <FieldLabel>查詢語法</FieldLabel>
          <Textarea
            height="fill"
            rows={2}
            defaultValue={'SELECT o.id, o.amount, c.name\nFROM orders o JOIN customers c ON c.id = o.customer_id\nORDER BY o.amount DESC\nLIMIT 100'}
          />
        </Field>
      </div>
      <div className="relative flex shrink-0 flex-col gap-[var(--layout-space-tight)] py-[var(--layout-space-tight)]" style={{ height }}>
        <ResizeHandle direction="vertical" position="start" value={height} min={120} max={320} ariaLabel="調整執行紀錄高度" onValueChange={setHeight} />
        <span className="px-[var(--layout-space-loose)] text-body font-medium">執行紀錄</span>
        <ScrollArea className="min-h-0 flex-1">
          <ol className="flex flex-col gap-1 px-[var(--layout-space-loose)] text-body">
            {RUN_LOG.map((line) => (
              <li key={line.text} className="flex gap-[var(--layout-space-tight)]">
                <span className="shrink-0 tabular-nums text-fg-secondary">{line.at}</span>
                <span>{line.text}</span>
              </li>
            ))}
          </ol>
        </ScrollArea>
      </div>
    </div>
  )
}

export const Default: Story = {
  name: '調整欄寬或面板寬度',
  render: () => (
    <ExampleStack>
      <ExampleSection title="調整欄寬" description="把手貼在欄位右緣。不開放調整時切到「停用」：線看起來一樣，但滑過沒有反應，也拖不動。">
        <ColumnSizeDemo />
      </ExampleSection>
      <ExampleSection title="調整面板寬度" description="把手貼在右側面板的左緣。往左拖，或聚焦後按左鍵，面板會變寬。">
        <PanelWidthDemo />
      </ExampleSection>
    </ExampleStack>
  ),
}

export const PanelHeight: Story = {
  name: '調整面板高度',
  parameters: {
    // 互動測試要連按兩下,焦點不能在中途被收走;最後自己放開,讀者打開時看不到鍵盤框
    demoFocus: 'keep',
    docs: { description: { story: '把手貼在下方面板的上緣，設 `direction="vertical"` 和 `position="start"`。往上拖，或聚焦後按上鍵，面板會變高，多看到幾行紀錄，上方的查詢語法跟著變矮。`min` 是 120px、`max` 是 320px，按 Home 和 End 直接跳到兩端。面板改放在上方時，把手貼它的下緣，設 `position="end"`，往下拖會變高。調寬度時改設 `direction="horizontal"`：把手貼右緣用 `position="end"`，貼左緣用 `position="start"`，鍵盤改按左右鍵。' } },
  },
  render: () => <PanelHeightDemo />,
  // 上鍵變高、下鍵變回來;最後把焦點放開,畫面回到初始狀態
  play: async ({ canvasElement }) => {
    const handle = within(canvasElement).getByRole('separator', { name: '調整執行紀錄高度' })
    await expect(handle).toHaveAttribute('aria-orientation', 'horizontal')
    handle.focus()
    await userEvent.keyboard('{ArrowUp}')
    await expect(handle).toHaveAttribute('aria-valuenow', '216')
    await userEvent.keyboard('{ArrowDown}')
    await expect(handle).toHaveAttribute('aria-valuenow', '200')
    handle.blur()
  },
}
