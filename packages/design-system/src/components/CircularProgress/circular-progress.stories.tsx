// @story-baseline: packages/design-system/src/components/DataTable/data-table.stories.tsx#WithBulkActions
// (per .claude/references/story-baseline-registry.json#DataTable)
import type { Meta, StoryObj } from '@storybook/react-vite'
import { CircularProgress } from './circular-progress'
import { Empty } from '@/design-system/components/Empty/empty'
import { DataTable, type DataTableColumnDef } from '@/design-system/components/DataTable/data-table'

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

type SyncRow = { file: string; modified: string; sync: 'connecting' | 'synced' | number }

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
    cell: ({ row }) => {
      const { file, sync } = row.original
      if (sync === 'synced') return <span className="text-fg-muted">已同步</span>
      if (sync === 'connecting') return <CircularProgress size={16} label="正在連線" aria-label={`${file} 正在連線`} />
      return <CircularProgress size={16} value={sync} label="下載中" affix="value" aria-label={`${file} 下載進度`} />
    },
  },
]

const syncData: SyncRow[] = [
  { file: '專案提案.pdf', modified: '剛剛', sync: 'connecting' },
  { file: '季度報表.csv', modified: '2 分鐘前', sync: 60 },
  { file: '會議紀錄.pdf', modified: '1 小時前', sync: 'synced' },
]

export const InlineCellLoading: Story = {
  name: '儲存格局部載入',
  parameters: { docs: { description: { story: '連線時還算不出進度，先顯示旋轉圓環。知道檔案大小後，在同一個圓環上顯示下載比例，中途不換成長條。完成時改成「已同步」。' } } },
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

// visual-assertions.json 比對固定畫面，公開範例使用可操作的情境。
export const Default: Story = {
  tags: ['test-only'],
  name: '預設',
  render: () => (
    <div className="flex items-center gap-[var(--layout-space-loose)]">
      <CircularProgress aria-label="載入中" />
      <CircularProgress value={60} aria-label="進度 60%" />
      <CircularProgress value={90} affix="value" aria-label="進度 90%" />
    </div>
  ),
}
