// @principles-rationale: UsageGuidance merges WhenToUse + WhenNotToUse into single 使用指引 story per refactor task (2026-04-26)
// @story-baseline: packages/design-system/src/components/DataTable/data-table.anatomy.stories.tsx#AlignmentRule
import React from 'react'
import { DescriptionList, DescriptionItem } from '@/design-system/components/DescriptionList/description-list'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { createDataTableColumnHelper } from '@/design-system/components/DataTable/data-table'
import { NumberInput } from './number-input'
import { Input } from '@/design-system/components/Input/input'
import { DataTable } from '@/design-system/components/DataTable/data-table'
import '@/design-system/components/DataTable/column-types'
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/NumberInput/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj


const TutorialRule = createTutorialRule({ examples: true, examplesClassName: 'max-w-md' })

// ── Stories ───────────────────────────────────────────────────────────────────

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <TutorialRule
          title="要計算單價、件數或總額時，保留數值"
          note="單價和件數可以直接相乘，列出明細時再加上幣別和單位。"
        >
          <DescriptionList cols={3}>
            <DescriptionItem label="單價"><NumberInput mode="view" value={2490} prefix="NT$" /></DescriptionItem>
            <DescriptionItem label="數量"><NumberInput mode="view" value={3} suffix=" 件" /></DescriptionItem>
            <DescriptionItem label="小計"><NumberInput mode="view" value={2490 * 3} prefix="NT$" /></DescriptionItem>
          </DescriptionList>
        </TutorialRule>
      </UsageSection>
      <UsageSection kind="whenNot">
        <TutorialRule
          title="電話、郵遞區號與商品編號要保留原樣"
          note="電話一旦轉成數值，開頭的 0 就會消失，還會加上千分位。下方第二欄用 Input 搭配 type=&quot;tel&quot; 保留原樣。"
        >
          <NumberInput mode="readonly" value={912345678} aria-label="電話誤轉為數值" />
          <Input type="tel" defaultValue="0912-345-678" aria-label="聯絡電話" />
        </TutorialRule>
      </UsageSection>
      <UsageSection kind="siblings">
        <TutorialList>
          <li>調整音量時能邊聽邊拖曳，用 Slider。</li>
          <li>只需在<StoryLink kind="Design System/Components/NumberInput/展示" name="DataTable 整合">表格中比較金額或數量</StoryLink>，選用貨幣或數值欄即可。</li>
        </TutorialList>
      </UsageSection>
    </TutorialPage>
  ),
}

export const AlignmentRule: Story = {
  name: '對齊原則',
  render: () => {
    const [value, setValue] = React.useState<number | null>(2490)
    interface Row { product: string; price: number; stock: number }
    const data: Row[] = [
      { product: 'Headphones', price: 2490, stock: 12 },
      { product: 'Chair', price: 890, stock: 3 },
      { product: 'Green Tea', price: 35, stock: 120 },
      { product: 'USB Hub', price: 1290, stock: 0 },
    ]
    const col = createDataTableColumnHelper<Row>()
    const columns = [
      col.accessor('product', { header: 'Product', meta: { type: 'string', width: 160 } }),
      col.accessor('price', { header: 'Price', meta: { type: 'currency', prefix: '$', width: 120 } }),
      col.accessor('stock', { header: 'Stock', meta: { type: 'number', width: 100 } }),
    ]
    return (
      <TutorialPage>
        <TutorialRule
          title="輸入時靠左"
          note="游標從固定起點往右移，方便接著輸入。"
        >
          <NumberInput value={value} onChange={setValue} prefix="$" aria-label="價格" />
        </TutorialRule>

        <TutorialRule
          title="同欄比較時靠右"
          note="比較下方的單價和庫存。DataTable 的 currency 和 number 欄會自動靠右，方便逐列比較位數。"
        >
          <div className="w-full max-w-lg">
            <DataTable columns={columns} data={data} maxHeight="none" />
          </div>
        </TutorialRule>
      </TutorialPage>
    )
  },
}

export const FormatOptionsRule: Story = {
  name: '格式化選項使用',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="先決定數值的單位，再加符號"
        note="prefix 和 suffix 只加字，不換算數值。第一欄把 0.15 直接加上 %，只有正確折扣率的百分之一。第二欄先乘以 100，才得到原本的 15%。"
      >
        <NumberInput mode="readonly" value={0.15} suffix="%" aria-label="直接加上百分比符號的錯誤結果" />
        <NumberInput mode="readonly" value={0.15 * 100} suffix="%" aria-label="折扣率" />
      </TutorialRule>
      <TutorialRule
        title="帳單金額統一小數位數"
        note="以美元計價時，用 precision={2} 把整數金額也顯示到美分。"
      >
        <DescriptionList cols={3}>
          <DescriptionItem label="商品金額"><NumberInput mode="view" value={2490} prefix="US$" precision={2} /></DescriptionItem>
          <DescriptionItem label="運費"><NumberInput mode="view" value={12.5} prefix="US$" precision={2} /></DescriptionItem>
          <DescriptionItem label="含運總額"><NumberInput mode="view" value={2490 + 12.5} prefix="US$" precision={2} /></DescriptionItem>
        </DescriptionList>
      </TutorialRule>
    </TutorialPage>
  ),
}

// @story-history: DataTypeMatchRule(數字一律用 NumberInput)retired 2026-06-11 per audit Dim 24/25 —
//   與 UsageGuidance「vs 近親元件」段完整重複(✅ NumberInput-over-Input / ❌ 電話號碼非算術型);
//   唯一未覆蓋的「❌ 不用 Input 顯示數字」與「非算術型資料」完整 note 已折入 UsageGuidance。
