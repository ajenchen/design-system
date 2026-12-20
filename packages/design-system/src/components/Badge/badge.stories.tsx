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

export const MaxCount: Story = {
  name: '數量上限與更新提醒',
  args: { count: 128 },
  argTypes: { count: { name: '未讀數量', control: { type: 'number', min: 1, step: 1 } } },
  parameters: { docs: { description: { story: '側欄最多顯示 99+，報表保留確切數量。把未讀數量從 9 改成 10，可看到正圓變成膠囊。' } } },
  render: ({ count = 128 }) => (
    <div className="flex flex-wrap items-center gap-[var(--layout-space-loose)]">
      <span className="inline-flex items-center gap-[var(--layout-space-tight)]">
        未讀通知<Badge count={count} max={99} variant="high" aria-label={`${count} 則未讀通知`} />
      </span>
      <span className="inline-flex items-center gap-[var(--layout-space-tight)]">報表筆數<Badge count={count} /></span>
      <span className="inline-flex items-center gap-[var(--layout-space-tight)]">
        功能更新<Badge dot variant="high" aria-label="有新功能" />
      </span>
    </div>
  ),
}
