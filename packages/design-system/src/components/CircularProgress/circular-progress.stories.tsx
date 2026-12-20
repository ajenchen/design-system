// @benchmark-unverified-blanket: file-level retraction per M22 (d) — claims herein not individually URL-cited; treat as unverified visual/usage rumor unless retrofit per-claim. Hook escape preserved.
// @story-baseline: packages/design-system/src/components/DataTable/data-table.stories.tsx#WithBulkActions
// (per .claude/references/story-baseline-registry.json#DataTable)
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Search } from 'lucide-react'
import { CircularProgress } from './circular-progress'
import { Input } from '@/design-system/components/Input/input'
import { Empty } from '@/design-system/components/Empty/empty'
import { DataTable, type DataTableColumnDef } from '@/design-system/components/DataTable/data-table'

/**
 * CircularProgress 展示——整個設計系統 circular 形式進度的 SSOT。
 *
 * - 無 value → indeterminate 旋轉(取代舊 Spinner 用法)
 * - 有 value → determinate arc + track(可量化進度,如 inline 上傳 %)
 *
 * 範例均對標世界級產品的真實使用場景(GitHub 儲存庫搜尋、雲端同步狀態表格、workspace 切換載入)。
 * 設計規則詳見 `circular-progress.spec.md`。
 */

const meta: Meta = {
  title: 'Design System/Components/CircularProgress/展示',
  tags: ['autodocs'],
  parameters: {
    layout: 'padded',
    docs: { description: { component: '在按鈕、欄位等小空間顯示工作進度。能算出比例時顯示完成百分比，否則用旋轉表示等待。需要整行呈現進度時用 ProgressBar。' } },
  },
}
export default meta
type Story = StoryObj

export const Default: Story = {
  name: '預設',
  render: () => (
    <div className="flex items-center gap-[var(--layout-space-loose)]">
      <CircularProgress label="正在連線" />
      <CircularProgress value={60} affix="value" label="下載報表" />
    </div>
  ),
}

// Retired 2026-07-04 audit Dim 24:`ButtonLoading` 全程只 demo `<Button loading>`(0 個直接 `<CircularProgress>`),
// 跟 button.stories.tsx「載入中」重複且較弱(那邊有 原始→loading 對照 + iconOnly + startIcon 替換)。
// Button loading 消費 CircularProgress 的關係由 spec「何時用」+ Size canonical 段記載,story home 在 Button。

// 欄位內載入:搜尋欄位一邊打一邊查,欄位自己帶轉圈(Input loading)。
// 2026-10-27 前這一則還有一段「上傳佇列」(檔名列尾放圓形進度):上傳的範例住在 FileItem / FileUpload,它們用 ProgressBar,
// 這裡再示範一次是另一套不存在的上傳列(稽核 H15);名稱也從「行內操作」改掉,不跟 inline action 撞名。
export const InlineAction: Story = {
  name: '欄位內載入',
  render: () => (
    <div className="max-w-sm">
      <Input
        startIcon={Search}
        loading
        defaultValue="react-"
        placeholder="搜尋 GitHub repositories..."
        aria-label="搜尋 GitHub repositories"
      />
    </div>
  ),
}

type SyncRow = { file: string; modified: string; sync: 'syncing' | 'synced' }

const syncColumns: DataTableColumnDef<SyncRow>[] = [
  { accessorKey: 'file', header: '檔案' },
  {
    accessorKey: 'modified',
    header: '最後修改',
    cell: ({ row }) => <span className="text-fg-muted">{row.original.modified}</span>,
  },
  {
    accessorKey: 'sync',
    header: '同步狀態',
    cell: ({ row }) =>
      row.original.sync === 'syncing' ? (
        // DataTable cell vertical 對齊規則:cell 本體 `flex items-center` 已把內容垂直
        // 置中,consumer 的 inline 指示器外層也走 inline-flex items-center 即可,不要
        // 再加 leading-none 嘗試「壓縮行高」——那會讓 svg(16px) 與 text line box 互搶
        // 基線,反而歪掉。
        <span className="inline-flex items-center gap-2 text-fg-muted">
          <CircularProgress size={16} aria-label="同步中" />
          同步中
        </span>
      ) : (
        <span className="text-fg-muted">已同步</span>
      ),
  },
]

const syncData: SyncRow[] = [
  { file: 'Design System v2', modified: '2 分鐘前', sync: 'syncing' },
  { file: 'Onboarding Flow', modified: '1 小時前', sync: 'synced' },
]

export const InlineCellLoading: Story = {
  name: '儲存格局部載入',
  render: () => (
    <div className="max-w-2xl">
      <DataTable columns={syncColumns} data={syncData} />
    </div>
  ),
}

export const FullScreenOverlay: Story = {
  name: '全頁浮層',
  render: () => (
    <div className="relative border border-border rounded-md w-full h-80 overflow-hidden flex flex-col">
      {/* 有框、定高 → placement="framed" 撐滿框、置中(empty.spec.md「垂直定位」有框那一列;不在框上手寫 items-center / justify-center) */}
      <Empty
        placement="framed"
        icon={<CircularProgress size={48} aria-label="正在切換工作區" />}
        title="正在切換工作區"
        description="正在載入 Acme 的專案與成員名單。"
      />
    </div>
  ),
}
