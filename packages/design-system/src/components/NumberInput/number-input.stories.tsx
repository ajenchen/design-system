// @story-baseline: packages/design-system/src/components/DataTable/data-table.stories.tsx#WithBulkActions
// (per .claude/references/story-baseline-registry.json#DataTable)
// @story-trait-rationale: isInputLike -> FormatOptions — 稅率超過 100 時欄位變紅,下方寫出可填的範圍,開始修改就先消失(form-validation.spec.md「驗證時機」)。
import React from 'react'
import { DescriptionList, DescriptionItem } from '@/design-system/components/DescriptionList/description-list'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { createDataTableColumnHelper } from '@/design-system/components/DataTable/data-table'
import { NumberInput } from './number-input'
import { DataTable } from '@/design-system/components/DataTable/data-table'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/design-system/components/Field/field'
import { ExampleSection, ExampleStack } from '@/design-system/stories-helpers/examples/tutorial-page'
import '@/design-system/components/DataTable/column-types'

const meta: Meta<typeof NumberInput> = {
  title: 'Design System/Components/NumberInput/展示',
  component: NumberInput,
  tags: ['autodocs'],
  parameters: {
    docs: { description: { component: '輸入單價、數量或稅率時只填數字。讀取時再加上千分位、幣別或單位。' } },
  },
}

export default meta
type Story = StoryObj<typeof NumberInput>

/* ── 格式化選項 ── */
// 上面兩欄是編輯(原始數字),報價單是檢視(幣別、千分位、固定小數位數),同一個值兩種樣子。
// 超出範圍的檢查照 Field 家族:離開欄位才檢查、開始修改就先清掉(form-validation.spec.md「驗證時機」);範圍外的數字不拿去算報價。
function QuoteWithTaxRate() {
  const [subtotal, setSubtotal] = React.useState<number | null>(12500)
  const [rate, setRate] = React.useState<number | null>(5)
  const [checked, setChecked] = React.useState(false)
  const inRange = rate !== null && rate >= 0 && rate <= 100
  const invalid = checked && rate !== null && !inRange
  const quotedRate = inRange ? rate : null
  const tax = subtotal === null || quotedRate === null ? null : subtotal * quotedRate / 100
  const total = subtotal === null || tax === null ? null : subtotal + tax
  return (
    <ExampleStack className="max-w-xs">{/* width-container-allow: 有說明文字的範例排版欄(ExampleStack / ExampleSection 疊好幾段範例,靠左對齊說明) */}
      <FieldGroup>
        <Field>
          <FieldLabel>未稅金額（美元）</FieldLabel>
          <NumberInput value={subtotal} onChange={setSubtotal} />
        </Field>
        <Field invalid={invalid}>
          <FieldLabel>稅率（%）</FieldLabel>
          <NumberInput
            value={rate}
            onChange={(next) => { setRate(next); setChecked(false) }}
            onBlur={() => setChecked(true)}
          />
          <FieldError>{invalid ? '稅率要在 0 到 100 之間' : undefined}</FieldError>
        </Field>
      </FieldGroup>
      <ExampleSection title="報價單">
        <DescriptionList cols={2}>
          <DescriptionItem label="未稅金額"><NumberInput mode="view" value={subtotal} prefix="US$" precision={2} /></DescriptionItem>
          <DescriptionItem label="稅率"><NumberInput mode="view" value={quotedRate} suffix="%" precision={2} /></DescriptionItem>
          <DescriptionItem label="稅額"><NumberInput mode="view" value={tax} prefix="US$" precision={2} /></DescriptionItem>
          <DescriptionItem label="含稅總額"><NumberInput mode="view" value={total} prefix="US$" precision={2} /></DescriptionItem>
        </DescriptionList>
      </ExampleSection>
    </ExampleStack>
  )
}

export const FormatOptions: Story = {
  name: '格式化選項',
  parameters: { docs: { description: { story: '輸入框裡是原始數字，報價單才加上幣別、千分位和固定的小數位數。稅率試填 7.125，報價單顯示到小數點後兩位，稅額仍按 7.125% 計算。填超過 100 再離開欄位，下方會寫出可填的範圍。' } } },
  render: () => <QuoteWithTaxRate />,
}

/* ── 四模式 ── */
// 量測依據:scripts/gates/browser/field-view-typography-invariant.mjs、readonly-focus-pointer-invariant.mjs 與視覺標準圖;
// 讀者看 Field 展示「四種模式怎麼選」;編輯是原始數字、其他模式才加幣別與千分位看「格式化選項」。
export const Modes: Story = {
  name: '四模式',
  tags: ['test-only'],
  parameters: { docs: { description: { story: '修改第一欄的價格，再按 Tab。下方三欄會同步更新，只有唯讀欄位能取得焦點。' } } },
  render: () => {
    const [value, setValue] = React.useState<number | null>(2490)
    return (
      <ExampleStack className="max-w-xs">
        <ExampleSection title="edit">
          <NumberInput value={value} onChange={setValue} prefix="$" aria-label="價格（可編輯）" />
        </ExampleSection>
        <ExampleSection title="view">
          <NumberInput mode="view" value={value} prefix="$" aria-label="價格（檢視）" />
        </ExampleSection>
        <ExampleSection title="readonly">
          <NumberInput mode="readonly" value={value} prefix="$" aria-label="價格（唯讀）" />
        </ExampleSection>
        <ExampleSection title="disabled">
          <NumberInput mode="disabled" value={value} prefix="$" aria-label="價格（停用）" />
        </ExampleSection>
      </ExampleStack>
    )
  },
}

// @story-history: 三種尺寸(SizeAlignment)退役 2026-10-28 —— 高度對照由設計規格「尺寸對照表」負責(稽核 L079 / L101)。

/* ── Display in DataTable ── */
// 量測依據:scripts/data/data-table-baseline-declared.json 的像素基準;讀者看 DataTable 設計規格「欄位類型」。
export const InDataTable: Story = {
  name: 'DataTable 整合',
  tags: ['test-only'],
  render: () => {
    interface Product {
      name: string
      price: number
      stock: number
      discount: number
    }

    const data: Product[] = [
      { name: 'Wireless Headphones', price: 2490, stock: 142, discount: 15 },
      { name: 'Office Chair', price: 8900, stock: 38, discount: 0 },
      { name: 'Green Tea 100 Bags', price: 350, stock: 520, discount: 10.5 },
      { name: 'USB-C Hub', price: 1290, stock: 0, discount: 20 },
    ]

    const col = createDataTableColumnHelper<Product>()

    const columns = [
      col.accessor('name', { header: 'Product', meta: { type: 'string', width: 200 } }),
      col.accessor('price', {
        header: 'Price',
        meta: { type: 'currency', prefix: '$', width: 120 },
      }),
      col.accessor('stock', {
        header: 'Stock',
        meta: { type: 'number', width: 100 },
      }),
      col.accessor('discount', {
        header: 'Discount',
        meta: { type: 'number', suffix: '%', width: 100 },
      }),
    ]

    return (
      <ExampleSection description={<>在欄位的 <code>meta</code> 設定數字類型、<code>prefix</code> 或 <code>suffix</code>，表格就會顯示千分位、幣別或百分比，不必自己寫儲存格。</>}>
        <DataTable columns={columns} data={data} maxHeight="none" />
      </ExampleSection>
    )
  },
}
