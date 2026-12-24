import React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { within } from 'storybook/test'
import { Tag } from './tag'
import { Button } from '@/design-system/components/Button/button'
import { focusAfterCollectionRemoval } from '@/design-system/lib/collection-removal-focus'
import { ExampleSection } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta<typeof Tag> = {
  title: 'Design System/Components/Tag/展示',
  component: Tag,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component: '用簡短文字標示分類、狀態或多選欄位已選的項目。若點擊文字能切換篩選條件，請用 Chip。',
      },
    },
  },
}

export default meta
type Story = StoryObj<typeof Tag>

/* ── Dismiss ── */
const PRODUCT_CATEGORIES = ['電子產品', '廚房與餐廚用品的收納與整理配件', '食品']

function ProductCategories() {
  const [categories, setCategories] = React.useState(PRODUCT_CATEGORIES)
  const listRef = React.useRef<HTMLDivElement>(null)
  const restoreRef = React.useRef<HTMLButtonElement>(null)
  // 移除前先交出焦點:下一個標籤的 × → 上一個 → 「還原」(keyboard-model-canonical.md「鍵盤移除接力」)
  const remove = (name: string) => {
    focusAfterCollectionRemoval(listRef.current, { fallback: restoreRef.current })
    setCategories((prev) => prev.filter((x) => x !== name))
  }
  return (
    <div className="flex items-center gap-[var(--layout-space-tight)]">
      {/* @layout-space-magic-ok: Tag ↔ Tag gap 4px(tag.spec.md「圓角與間距」,元件 spec own)(layoutSpace.spec.md「親疏 3 級」同範疇 spec-own) */}
      <div ref={listRef} role="group" aria-label="商品分類" className="flex flex-wrap gap-1">
        {categories.map((name) => (
          <Tag key={name} color="neutral" onRemove={() => remove(name)}>{name}</Tag>
        ))}
      </div>
      <Button ref={restoreRef} variant="text" size="sm" onClick={() => setCategories(PRODUCT_CATEGORIES)}>還原</Button>
    </div>
  )
}

export const Dismissable: Story = {
  name: '可移除',
  parameters: { docs: { description: { story: '按 × 移除商品的分類。名稱太長被截斷時，× 仍留在尾端。用鍵盤移除時，焦點接到下一個標籤的 ×，可以連續移除，全部移除後停在「還原」。' } } },
  render: () => <ProductCategories />,
}

// neutral subtle Tag 是 beta.97 校正的 neutral host 分支:
// remove action 應由 fg-muted 只前進一階到 fg-secondary。
export const DismissHoverState: Story = {
  name: '移除標籤懸停狀態',
  tags: ['test-only'],
  render: () => (
    <div className="flex items-center gap-2">
      <Tag color="neutral" onRemove={() => {}}>付款待確認</Tag>
      <span className="text-caption text-fg-secondary">發票篩選條件</span>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const dismiss = await canvas.findByRole('button', { name: '移除 付款待確認' })
    dismiss.setAttribute('data-visual-hover-target', '')
  },
}

/* ── 截斷 + Tooltip ── 測試專用:讀者看「可移除」裡被截斷的分類;這一則給 overlay-story-contract-invariant.mjs 量 */
export const Truncation: Story = {
  name: '截斷 + Tooltip',
  tags: ['test-only'],
  render: () => (
    <ExampleSection description="只有超過 160px 的標籤會截斷，滑過或按 Tab 聚焦可讀取全文。">
      <div className="flex max-w-[300px] flex-col gap-[var(--layout-space-loose)]">
        <Tag color="neutral">Bug</Tag>
        <Tag color="blue">Q3 Checkout Funnel Redesign — Payment Step</Tag>
      </div>
    </ExampleSection>
  ),
}
