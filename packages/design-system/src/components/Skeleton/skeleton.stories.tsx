// @benchmark-unverified-blanket: file-level retraction per M22 (d) — claims herein not individually URL-cited; treat as unverified visual/usage rumor unless retrofit per-claim. Hook escape preserved.
// @story-baseline: packages/design-system/src/components/DataTable/data-table.anatomy.stories.tsx#AlignmentRule
import { useState } from 'react'
import { SegmentedControl, SegmentedControlItem } from '@/design-system/components/SegmentedControl/segmented-control'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Skeleton } from './skeleton'
import { DataTable, type DataTableColumnDef } from '@/design-system/components/DataTable/data-table'
import '@/design-system/components/DataTable/column-types' // ColumnMeta declaration merging

/**
 * Skeleton 展示——在資料載入完成前，用灰色色塊模擬真實內容的形狀與排版。
 * 何時用、何時改用近親元件，見「設計原則」頁；各種形狀與屬性，見「設計規格」頁。
 *
 * 展示範例均對標世界級產品的真實載入情境（Linear task detail、Stripe dashboard、
 * Notion sidebar、GitHub PR list），讓讀者能直接類推到自己產品的佈局。
 */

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

// Default retired 2026-07-14 per audit Dim 24(story 重複性):「預設」的三行文字骨架
// pattern 與 DocumentLoading 段落骨架完全同構,且抽象「預設」違「範例必真實業務場景」;
// 由 UserProfileCard / TaskListLoading / DocumentLoading 等真實情境 story 覆蓋。

export const UserProfileCard: Story = {
  name: '個人資料卡載入',
  render: () => (
    // @layout-space-magic-ok: 頭像骨架 ↔ 文字區 = 載入後那一列的 prefix ↔ content,item-anatomy.spec.md「頁面列表（以 slot 零件組）」表「prefix ↔ content gap」12px(`gap-3`)(已發布同值)
    <div aria-busy="true" className="border border-border rounded-md p-[var(--layout-space-loose)] max-w-sm flex items-center gap-3">
      <Skeleton className="h-12 w-12 rounded-full" />
      {/* @layout-space-magic-ok: 骨架文字區兩行(名稱 / 副標)之間 8px —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(v0.1.0-beta.147 ec7466f5 同值) */}
      <div className="flex flex-col gap-2 flex-1">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-3 w-48" />
      </div>
    </div>
  ),
}

/* ── 任務列表載入 ──
   任務列表本身就是一張 DataTable(編號 / 標題 / 狀態 / 負責人):載入中傳 `loading`,表頭照欄位畫、表身的骨架由 DataTable 畫
   (data-table.spec.md「十三、狀態處理職責邊界」,2026-12-19 BL-723 起)。之前這裡塞 5 筆假資料、每格放 Skeleton —— 規格現在禁止:
   外層的骨架拿不到真表格的欄位定義(勾選欄、操作欄),少一欄,資料到了表頭就往右跳。
   2026-10-27 前這裡是手畫的外框 + 分隔線 + 自訂列內距(稽核 L049:不是 DS 清單或 DataTable 的形狀)。 */
interface TaskRow {
  id: string
  key: string
  title: string
  status: string
  assignee: string
}

const taskColumns: DataTableColumnDef<TaskRow>[] = [
  { accessorKey: 'key', header: '編號', meta: { width: 110 } },
  { accessorKey: 'title', header: '標題', meta: { width: 280 } },
  { accessorKey: 'status', header: '狀態', meta: { width: 120 } },
  { accessorKey: 'assignee', header: '負責人', meta: { width: 100 } },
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
  parameters: { docs: { description: { story: '兩種狀態都沒有資料列。只有查詢結束後，才顯示沒有任務。' } } },
  render: () => <TaskListPreview />,
}

/* ── 表格列載入 ──
   消費真 <DataTable> 的 `loading`(data-table.spec.md「十三、狀態處理職責邊界」):表頭可見、表身骨架、容器的 aria-busy 由 DataTable 自己標;
   對齊 MUI X `noRowsVariant=skeleton` / Carbon DataTableSkeleton「header 可見 + body skeleton」派。高度隨內容又沒分頁 → 骨架 10 列。 */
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
  parameters: { docs: { description: { story: '比較交易編號與金額。靠右的金額欄在載入時也靠右，與表頭對齊。' } } },
  render: () => (
    <div className="max-w-3xl">
      <DataTable columns={transactionColumns} data={[]} loading getRowId={(r) => r.id} maxHeight="none" />
    </div>
  ),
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
  name: '卡片網格載入',
  render: () => (
    <div aria-busy="true" className="grid grid-cols-3 gap-[var(--layout-space-loose)] max-w-4xl">
      {Array.from({ length: 3 }).map((_, i) => (
        <div key={i} className="border border-border rounded-md p-[var(--layout-space-loose)] flex flex-col gap-[var(--layout-space-tight)]">
          <Skeleton className="h-32 w-full rounded-md" />
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-3 w-1/2" />
        </div>
      ))}
    </div>
  ),
}
