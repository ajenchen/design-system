// @story-baseline: packages/design-system/src/components/DataTable/data-table.stories.tsx#WithBulkActions
// (per .claude/references/story-baseline-registry.json#DataTable)
import React from 'react'
import { DescriptionList, DescriptionItem } from '@/design-system/components/DescriptionList/description-list'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { createDataTableColumnHelper } from '@/design-system/components/DataTable/data-table'
import { NumberInput } from './number-input'
import { DataTable } from '@/design-system/components/DataTable/data-table'
import { Field, FieldError, FieldLabel } from '@/design-system/components/Field/field'
import { ExampleSection, ExampleStack } from '@/design-system/stories-helpers/examples/tutorial-page'
import '@/design-system/components/DataTable/column-types'
import { ExampleCaption, ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'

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

/* ── 四模式 ── */
export const Modes: Story = {
  name: '四模式',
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

// 只示範錯誤長相:固定 invalid + 固定錯誤字,不隨值變(稽核 L008:隨值即時切換 = 邊打邊驗,違反 form-validation.spec.md「Blur 時驗證」)
function NumberInputErrorExample() {
  const [value, setValue] = React.useState<number | null>(null)
  return (
    <Field required invalid className="max-w-xs">
      <FieldLabel>採購數量</FieldLabel>
      <NumberInput value={value} onChange={setValue} aria-label="採購數量" />
      <FieldError>請輸入至少 1 件商品</FieldError>
    </Field>
  )
}

export const WithError: Story = {
  name: '驗證錯誤',
  parameters: { docs: { description: { story: '此處固定顯示採購數量未填的錯誤。實際表單等使用者離開欄位或送出後再驗證。' } } },
  render: () => <NumberInputErrorExample />,
}

// @story-history: 三種尺寸(SizeAlignment)退役 2026-10-28 —— 高度對照由設計規格「尺寸對照表」負責(稽核 L079 / L101)。

/* ── 格式化選項 ── */
export const FormatOptions: Story = {
  name: '格式化選項',
  parameters: { docs: { description: { story: '試填 7.125，觀察報價單。稅率顯示到小數點後兩位，稅額仍按輸入的 7.125% 計算。' } } },
  render: () => {
    const [rate, setRate] = React.useState<number | null>(5)
    const subtotal = 10000
    const tax = rate === null ? null : subtotal * rate / 100
    return (
      <ExampleStack className="max-w-xs">
        <ExampleSection title="稅率（%）">
          <NumberInput value={rate} onChange={setRate} aria-label="稅率（%）" />
        </ExampleSection>
        <ExampleSection title="報價單">
          <DescriptionList cols={2}>
            <DescriptionItem label="未稅金額"><NumberInput mode="view" value={subtotal} prefix="US$" precision={2} /></DescriptionItem>
            <DescriptionItem label="稅率"><NumberInput mode="view" value={rate} suffix="%" precision={2} /></DescriptionItem>
            <DescriptionItem label="稅額"><NumberInput mode="view" value={tax} prefix="US$" precision={2} /></DescriptionItem>
            <DescriptionItem label="含稅總額"><NumberInput mode="view" value={tax === null ? null : subtotal + tax} prefix="US$" precision={2} /></DescriptionItem>
          </DescriptionList>
        </ExampleSection>
      </ExampleStack>
    )
  },
}

/* ── Display in DataTable ── */
export const InDataTable: Story = {
  name: 'DataTable 整合',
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
      <ExampleGroup>
        <ExampleCaption>在欄位的 <code>meta</code> 設定數字類型、<code>prefix</code> 或 <code>suffix</code>，表格就會顯示千分位、幣別或百分比，不必自己寫儲存格。</ExampleCaption>
        <DataTable columns={columns} data={data} maxHeight="none" />
      </ExampleGroup>
    )
  },
}
