import type { Meta, StoryObj } from '@storybook/react-vite'
import { StatusFilterPopover } from '@/design-system/stories-helpers/scene/status-filter-popover'

const meta: Meta = {
  title: 'Design System/Components/Popover/展示',
  tags: ['autodocs'],
  parameters: {
    layout: 'centered',
    docs: { description: { component: '按一下就能在原處調整篩選條件。只有幾個選項、勾了就生效時，用 DropdownMenu。必須先確認才能繼續時，用 Dialog。' } },
  },
}
export default meta
type Story = StoryObj

// 狀態篩選面板 —— 篩選浮層的唯一一份內容住 stories-helpers/scene/status-filter-popover.tsx(設計規格 / 設計原則 / Coachmark / Sheet 也用它),
// 這裡的互動版與截圖版共用,避免只改一邊造成漂移。內容依據(清單走選單列、暫存 → 套用、footer 順序、align)寫在該檔檔頭。
export const FilterPanel: Story = {
  name: '篩選面板',
  parameters: { docs: { description: { story: '勾選狀態後按 Esc，再開啟面板。只有按下「套用」才會更新按鈕上的篩選條件。' } } },
  render: () => <StatusFilterPopover />,
}

// 開啟狀態 —— 只給截圖 / 閘看(test-only,不進文件頁):defaultOpen 讓浮層一掛上就開著,截得到 Header + × / Body / Footer。
// 情境沿用篩選面板(多選 + footer 套用),涵蓋 Header ×、可勾選清單、footer 兩顆按鈕整組 chrome。
export const OpenSnapshot: Story = {
  name: '開啟狀態',
  tags: ['test-only'],
  render: () => <StatusFilterPopover defaultOpen />,
}
