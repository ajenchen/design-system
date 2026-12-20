import type { Meta, StoryObj } from '@storybook/react-vite'
import { Badge } from './badge'

const meta: Meta<typeof Badge> = {
  title: 'Design System/Components/Badge/展示',
  component: Badge,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component: '用數字顯示未讀或待辦數量。只需要提醒有新內容時用圓點，需要寫出狀態名稱時用 Tag。',
      },
    },
  },
}

export default meta
type Story = StoryObj<typeof Badge>

/* ── 形狀：正圓 vs 膠囊 ── */
export const Shape: Story = {
  name: '正圓 vs 膠囊',
  render: () => (
    <div className="flex flex-wrap items-center gap-[var(--layout-space-loose)]">
      <span className="inline-flex items-center gap-[var(--layout-space-tight)]">草稿<Badge count={9} /></span>
      <span className="inline-flex items-center gap-[var(--layout-space-tight)]">已寄出<Badge count={10} /></span>
    </div>
  ),
}

/* ── Dot 模式 ── */
export const Dot: Story = {
  name: '圓點模式',
  render: () => (
    <div className="flex flex-wrap items-center gap-[var(--layout-space-loose)]">
      <span className="inline-flex items-center gap-[var(--layout-space-tight)]">
        <Badge dot variant="high" aria-label="有新功能" />功能更新
      </span>
      <span className="inline-flex items-center gap-[var(--layout-space-tight)]">
        <Badge dot variant="critical" aria-label="有未讀私訊" />私訊
      </span>
    </div>
  ),
}

/* ── Max 上限 ── */
export const MaxCount: Story = {
  name: '數量上限',
  parameters: { docs: { description: { story: '同樣有 128 筆資料。通知只需提醒未讀很多，報表則要保留精確筆數。' } } },
  render: () => (
    <div className="flex flex-wrap items-center gap-[var(--layout-space-loose)]">
      <span className="inline-flex items-center gap-[var(--layout-space-tight)]">
        未讀通知<Badge count={128} max={99} variant="high" aria-label="128 則未讀通知" />
      </span>
      <span className="inline-flex items-center gap-[var(--layout-space-tight)]">報表筆數<Badge count={128} /></span>
    </div>
  ),
}
