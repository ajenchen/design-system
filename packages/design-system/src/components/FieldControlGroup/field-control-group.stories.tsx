import React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Phone } from 'lucide-react'
import { FieldControlGroup } from './field-control-group'
import { ProductSearchDemo } from './_field-control-group-demo'
import { Field, FieldLabel, FieldDescription } from '@/design-system/components/Field/field'
import { Select } from '@/design-system/components/Select/select'
import { Input } from '@/design-system/components/Input/input'
import { OPERATOR_REGISTRY } from '@/design-system/components/DataTable/filter-operators'

const meta: Meta<typeof FieldControlGroup> = {
  title: 'Design System/Components/FieldControlGroup/展示',
  component: FieldControlGroup,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component: '兩個欄位合起來才是一個答案時，把它們接成一排。例如國碼加電話號碼，或幣別加金額。各自獨立的欄位分成多個 Field，再用 FieldGroup 排列。',
      },
    },
    layout: 'padded',
  },
}

export default meta
type Story = StoryObj<typeof FieldControlGroup>

const COUNTRY_CODES = [
  { value: '+886', label: '+886' },
  { value: '+1',   label: '+1' },
  { value: '+81',  label: '+81' },
  { value: '+86',  label: '+86' },
  { value: '+852', label: '+852' },
]

/* ── 電話輸入(國碼 + 號碼)── */
export const PhoneNumber: Story = {
  name: '電話',
  parameters: { docs: { description: { story: '國碼固定寬度，號碼用剩下的寬度。說明寫在整組下方，兩格共用。' } } },
  render: () => {
    const [code, setCode] = React.useState('+886')
    const [num, setNum] = React.useState('')
    return (
      <div className="max-w-[360px]">
        <Field>
          <FieldLabel>聯絡電話</FieldLabel>
          {/* 固定寬走 Select 自己的 width(數字 = px;2026-11-15 前要用 `!w-[]` 硬蓋 trigger 的 w-full);120px 容「+886」+ phone icon + chevron */}
          <FieldControlGroup width="fill">
            <Select
              aria-label="國碼"
              width={120}
              className="flex-shrink-0"
              options={COUNTRY_CODES}
              value={code}
              onChange={setCode}
              startIcon={Phone}
            />
            <Input
              className="!flex-1 !min-w-0"
              aria-label="電話號碼"
              value={num}
              onChange={(e) => setNum(e.target.value)}
              placeholder="912 345 678"
            />
          </FieldControlGroup>
          <FieldDescription>選擇 +886 時，請省略手機號碼開頭的 0。</FieldDescription>
        </Field>
      </div>
    )
  },
}

/* ── 搜尋 + 提交按鈕 ── */
export const SearchSubmit: Story = {
  name: '搜尋與提交',
  parameters: { docs: { description: { story: '按「搜尋」或 Enter 都會列出符合的商品。清空關鍵字後，按鈕會停用。' } } },
  render: () => (
    <div className="max-w-[440px]">
      <ProductSearchDemo />
    </div>
  ),
}

/* ── DataTable Filter row(Field + Op + Value)── */
const FILTER_FIELDS = [
  { value: 'sku', label: 'SKU' },
  { value: 'name', label: '名稱' },
  { value: 'category', label: '類別' },
  { value: 'stock', label: '庫存' },
]
// op 選項消費 OPERATOR_REGISTRY SSOT(DataTable/filter-operators.ts;audit dim 32 — 禁 hardcode op 字串)
const STRING_OPS = OPERATOR_REGISTRY.string
  .filter((o) => o.valueShape === 'text')
  .map((o) => ({ value: o.op, label: o.label }))

// 量測依據:scripts/gates/browser/field-open-border-invariant.mjs 量中間那格開著時的四邊框;讀者看設計規格「元件總覽」的「共用邊框」(同一排欄位)。
export const FilterRow: Story = {
  name: '資料表篩選條件',
  tags: ['test-only'],
  render: () => {
    const [field, setField] = React.useState('name')
    const [op, setOp] = React.useState('contains')
    const [value, setValue] = React.useState('')
    return (
      <div className="max-w-[640px]">
        <FieldControlGroup width="fill">
          <Select aria-label="篩選欄位" width={160} className="flex-shrink-0" options={FILTER_FIELDS} value={field} onChange={setField} />
          <Select aria-label="篩選條件" width={120} className="flex-shrink-0" options={STRING_OPS} value={op} onChange={setOp} />
          <Input aria-label="篩選值" className="!flex-1 !min-w-0" value={value} onChange={(e) => setValue(e.target.value)} placeholder="輸入篩選值" />
        </FieldControlGroup>
      </div>
    )
  },
}

/* @story-history: AllSizes retired per F migration 2026-05-15 — anatomy.stories.tsx 的
   ChildSizeAlignment 只展示 children 尺寸接合；FieldControlGroup 本身不擁有 size API。 */
