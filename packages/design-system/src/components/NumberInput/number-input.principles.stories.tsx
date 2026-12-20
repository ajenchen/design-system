// @story-baseline: packages/design-system/src/components/DataTable/data-table.anatomy.stories.tsx#AlignmentRule
import React from 'react'
import { createDataTableColumnHelper, DataTable } from '@/design-system/components/DataTable/data-table'
import '@/design-system/components/DataTable/column-types'
import { ExampleCaption } from '@/design-system/stories-helpers/examples/example-captions'
import { DescriptionList, DescriptionItem } from '@/design-system/components/DescriptionList/description-list'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { NumberInput } from './number-input'
import { Input } from '@/design-system/components/Input/input'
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
          <li><StoryLink kind="Design System/Components/NumberInput/展示" name="四模式">輸入時靠左</StoryLink>，游標起點固定。<StoryLink kind="Design System/Components/NumberInput/展示" name="DataTable 整合">比較一欄金額或數量</StoryLink>時靠右，方便逐列比對位數。</li>
        </TutorialList>
      </UsageSection>
    </TutorialPage>
  ),
}

export const FormatOptionsRule: Story = {
  name: '百分比與小數位數',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="先決定數值的單位，再加符號"
        note="百分比符號只改變顯示方式。若折扣率存成 0.15，直接加上符號會顯示 0.15%。先乘以 100，才是正確的 15%。"
      >
        <NumberInput mode="readonly" value={0.15} suffix="%" aria-label="直接加上百分比符號的錯誤結果" />
        <NumberInput mode="readonly" value={0.15 * 100} suffix="%" aria-label="折扣率" />
      </TutorialRule>
      <TutorialRule
        title="帳單金額統一小數位數"
        note={<>美元金額統一顯示到美分。試著<StoryLink kind="Design System/Components/NumberInput/展示" name="格式化選項">調整報價稅率</StoryLink>，比較顯示與計算用的小數位數。</>}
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

// DataTable 像素基準比對輸入框和表格的數字對齊。
export const AlignmentRule: Story = {
  name: '對齊原則',
  tags: ['test-only'],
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
          title="Edit 模式 — 靠左(input 打字由左往右)"
          note="使用者打字是由左到右的連續動作,數字從左邊出現最自然。Edit 模式不需要比較位數"
        >
          <NumberInput value={value} onChange={setValue} prefix="$" aria-label="價格" />
        </TutorialRule>

        <TutorialRule
          title="Table cell — 靠右(縱向比較位數)"
          note="表格中同欄的數字需要對齊小數點/個位數,右對齊讓使用者一眼比較大小。由 DataTable 的 column meta type=number / currency 自動套用,不需要手動設對齊"
        >
          <div className="w-full max-w-lg">
            <DataTable columns={columns} data={data} maxHeight="none" />
          </div>
          <ExampleCaption>↑ price 和 stock 欄自動右對齊,小數點縱向對齊</ExampleCaption>
        </TutorialRule>

        <TutorialRule
          title="❌ 不要手動改動對齊方向"
          note="edit 左:輸入時視線跟著游標從左往右;table 右:欄內數字個位對齊,上下比大小一眼看完。手動反向會讓這兩種掃視都被打斷"
        >
          <NumberInput
            value={value}
            onChange={setValue}
            prefix="$"
            aria-label="價格（錯誤右對齊示範）"
            className="text-right"
          />
          <ExampleCaption warn>↑ Edit input 強制右對齊 → 打字時游標位置感變怪</ExampleCaption>
        </TutorialRule>
      </TutorialPage>
    )
  },
}
