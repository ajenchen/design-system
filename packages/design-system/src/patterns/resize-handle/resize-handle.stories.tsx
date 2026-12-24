// @story-baseline: components/DataTable/data-table.stories.tsx#ColumnResize — 欄頭右緣把手用同一個 DataTable;右側面板的組法照 components/AppShell/app-shell.anatomy.stories.tsx#ShellSnapshot。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, userEvent, within } from 'storybook/test'
import * as React from 'react'
import { ResizeHandle } from './resize-handle'
import { Button } from '@/design-system/components/Button/button'
import { DataTable, type DataTableProps } from '@/design-system/components/DataTable/data-table'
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

function PanelHeightDemo() {
  const [height, setHeight] = React.useState(120)
  return (
    <div className="relative bg-surface border border-divider px-[var(--layout-space-loose)] py-[var(--layout-space-tight)] w-[300px]" style={{ height }}>
      <span className="text-body">查詢結果面板 · 高 {height}px</span>
      <ResizeHandle direction="vertical" position="end" value={height} min={80} max={240} ariaLabel="調整結果面板高度" onValueChange={setHeight} />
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

// 測試專用:上下拖(direction="vertical")。DS 目前沒有元件用到這個方向,找不到真的畫面可以示範,
// 所以不給讀者看;留一則讓互動與無障礙測試仍跑得到這個方向。
export const PanelHeight: Story = {
  name: '調整高度(上下拖)',
  tags: ['test-only'],
  parameters: { demoFocus: 'keep' },
  render: () => <PanelHeightDemo />,
  play: async ({ canvasElement }) => {
    const handle = within(canvasElement).getByRole('separator', { name: '調整結果面板高度' })
    await expect(handle).toHaveAttribute('aria-orientation', 'horizontal')
    handle.focus()
    await userEvent.keyboard('{ArrowDown}')
    await expect(handle).toHaveAttribute('aria-valuenow', '136')
  },
}
