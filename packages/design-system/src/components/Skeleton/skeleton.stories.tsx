// @benchmark-unverified-blanket: file-level retraction per M22 (d) — claims herein not individually URL-cited; treat as unverified visual/usage rumor unless retrofit per-claim. Hook escape preserved.
// @story-baseline: packages/design-system/src/components/DataTable/data-table.anatomy.stories.tsx#AlignmentRule
import { useState } from 'react'
import { SegmentedControl, SegmentedControlItem } from '@/design-system/components/SegmentedControl/segmented-control'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Skeleton } from './skeleton'
import { DataTable, type DataTableColumnDef } from '@/design-system/components/DataTable/data-table'
import '@/design-system/components/DataTable/column-types' // ColumnMeta declaration merging

const meta: Meta = {
  title: 'Design System/Components/Skeleton/展示',
  tags: ['autodocs'],
  parameters: {
    layout: 'padded',
    docs: { description: { component: '資料還在載入，但已知標題、頭像或圖片會放在哪裡時，用 Skeleton 預留空間。只有按鈕正在處理操作時，用 CircularProgress。' } },
  },
}
export default meta
type Story = StoryObj

// 讓 DataTable 從欄位定義產生表頭與骨架，欄位數量、寬度及對齊才會一致。
interface TaskRow {
  id: string
  key: string
  title: string
  hours: number
  assignee: string
}

const taskColumns: DataTableColumnDef<TaskRow>[] = [
  { accessorKey: 'key', header: '編號', meta: { width: 110 } },
  { accessorKey: 'title', header: '標題', meta: { width: 280 } },
  { accessorKey: 'assignee', header: '負責人', meta: { width: 100 } },
  { accessorKey: 'hours', header: '工時', meta: { width: 120, align: 'right' } },
]

function TaskListPreview() {
  const [phase, setPhase] = useState('loading')
  return (
    <div className="flex flex-col items-start gap-[var(--layout-space-loose)] max-w-2xl">
      <SegmentedControl aria-label="任務查詢狀態" value={phase} onValueChange={setPhase}>
        <SegmentedControlItem value="loading">查詢中</SegmentedControlItem>
        <SegmentedControlItem value="empty">查無任務</SegmentedControlItem>
      </SegmentedControl>
      <div className="w-full">
        <DataTable columns={taskColumns} data={[]} loading={phase === 'loading'} getRowId={(r) => r.id} maxHeight={240} />
      </div>
    </div>
  )
}

export const TaskListLoading: Story = {
  name: '任務列表載入',
  parameters: { docs: { description: { story: '查詢時，工時欄的表頭靠左，骨架依數值欄設定靠右。查詢結束後才顯示空白狀態。' } } },
  render: () => <TaskListPreview />,
}

export const DocumentLoading: Story = {
  name: '文件載入',
  render: () => (
    // 標題區(標題 + 作者列)→ 內文 = loose:標題是整份文件的標題,不是第一段的小標(user 2026-10-21 A4 甲;
    // layoutSpace.spec.md 規則 3「標題區 → 內容」:兩段以上並列 = loose);段與段並列 = loose。
    // 標題 → 作者列 = tight(同一個標題區,沿用)。2026-10-27 前整個標題區 → 內文也是 tight(註解寫「functional 鏈」)。
    <div aria-busy="true" className="flex flex-col gap-[var(--layout-space-loose)] max-w-2xl">
      <div className="flex flex-col gap-[var(--layout-space-tight)]">
        <Skeleton className="h-8 w-1/2" />
        {/* @layout-space-magic-ok: 作者列 頭像 ↔ 名字 8px —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(v0.1.0-beta.147 ec7466f5 同值) */}
        <div className="flex items-center gap-2">
          <Skeleton className="h-5 w-5 rounded-full" />
          <Skeleton className="h-3 w-32" />
        </div>
      </div>
      {/* @layout-space-magic-ok: 依 layoutSpace.spec.md「刻意固定」的元件內部間距原則，同一段骨架文字的行距固定為 8px，模擬正文行距。 */}
      <div className="flex flex-col gap-2">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-4/5" />
      </div>
    </div>
  ),
}

export const CardGridLoading: Story = {
  name: '成員卡片載入',
  parameters: { docs: { description: { story: '先留出封面、頭像和兩行文字的位置。調整視窗寬度，觀察卡片如何換行。' } } },
  render: () => (
    <div aria-busy="true" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-[var(--layout-space-loose)] max-w-4xl">
      {Array.from({ length: 3 }).map((_, i) => (
        <div key={i} className="border border-border rounded-md p-[var(--layout-space-loose)] flex flex-col gap-[var(--layout-space-tight)]">
          <Skeleton className="h-32 w-full rounded-md" />
          <div className="flex items-center gap-[var(--layout-space-tight)]">
            <Skeleton className="h-12 w-12 shrink-0 rounded-full" />
            <div className="flex flex-1 flex-col gap-[var(--layout-space-tight)]">
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-3 w-3/4" />
            </div>
          </div>
        </div>
      ))}
    </div>
  ),
}

// DataTable 像素基準使用未限制高度的交易列表。
interface TransactionRow {
  id: string
  txn: string
  amount: number
  customer: string
  date: string
}

const transactionColumns: DataTableColumnDef<TransactionRow>[] = [
  { accessorKey: 'txn', header: '交易編號', meta: { width: 160 } },
  { accessorKey: 'amount', header: '金額', meta: { width: 110, align: 'right' } },
  { accessorKey: 'customer', header: '客戶', meta: { width: 200 } },
  { accessorKey: 'date', header: '日期', meta: { width: 130 } },
]

export const TableRowLoading: Story = {
  name: '表格列載入',
  tags: ['test-only'],
  render: () => (
    <div className="max-w-3xl">
      <DataTable columns={transactionColumns} data={[]} loading getRowId={(r) => r.id} maxHeight="none" />
    </div>
  ),
}
