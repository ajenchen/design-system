import type { Meta, StoryObj } from '@storybook/react-vite'
import { UsersRound } from 'lucide-react'
import { Badge } from './badge'
import { ItemContent, ItemIcon, ItemSuffix, ROW_TEXT_PADDING } from '@/design-system/patterns/element-anatomy/item-anatomy'
import { cn } from '@/lib/utils'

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

// 聊天的未讀 = critical(badge.spec.md「具體場景對照」)。一份清單只放一種徽章(BL-891)。
// 右邊只有徽章、沒有時間或人數 → 放列尾(row-suffix.spec.md「一翻兩瞪眼:這樣東西放哪」第 3 題)。
const GROUPS = [
  { name: '結帳流程改版', topic: '付款頁與退款流程的設計討論', unread: 0 },
  { name: '全公司公告', topic: '活動、休假與系統維護通知', unread: 128 },
  { name: '客服支援', topic: '客戶回報與處理進度', unread: 9 },
]
export const MaxCount: Story = {
  name: '未讀數量',
  args: { count: 128 },
  argTypes: { count: { name: '全公司公告的未讀數', control: { type: 'number', min: 1, step: 1 } } },
  parameters: { docs: { description: { story: '群組清單的未讀數最多寫到 99+，沒有未讀就不顯示。個位數是正圓，兩位數以上是膠囊。' } } },
  render: ({ count = 128 }) => (
    <ul aria-label="群組" className="flex w-[320px] flex-col rounded-md border border-border bg-surface px-[var(--layout-space-loose)] py-[var(--layout-space-tight)]">
      {GROUPS.map((g) => {
        const unread = g.unread === 128 ? count : g.unread
        return (
          <li key={g.name} className={cn('flex items-start gap-3', ROW_TEXT_PADDING.reading.md)}>
            <ItemIcon icon={UsersRound} />
            <ItemContent
              className="flex-1"
              label={g.name}
              labelClassName="font-medium"
              description={g.topic}
              descriptionWrap={false}
            />
            {unread > 0 && (
              <ItemSuffix rowPaddingEnd="var(--layout-space-loose)" rowColumnGap="0.75rem">
                <Badge count={unread} max={99} variant="critical" aria-label={`${unread} 則未讀`} />
              </ItemSuffix>
            )}
          </li>
        )
      })}
    </ul>
  ),
}
