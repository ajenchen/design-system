// @story-baseline: packages/design-system/src/components/DataTable/data-table.anatomy.stories.tsx#ColumnTypes — 商品列表平均分:唯讀元件放進 DataTable 自訂儲存格(同 ProgressBar「DataTable 儲存格內進度」)
// @story-baseline: packages/design-system/src/components/Slider/slider.stories.tsx#WithNumberInput — 包在 Field 內:一個欄位標籤配一個直接操作的控件
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fireEvent } from 'storybook/test'
import { Rating } from './rating'
import { Field, FieldLabel } from '@/design-system/components/Field/field'
import { DataTable, type DataTableColumnDef } from '@/design-system/components/DataTable/data-table'
import '@/design-system/components/DataTable/column-types' // ColumnMeta declaration merging

const meta: Meta<typeof Rating> = {
  title: 'Design System/Components/Rating/展示',
  component: Rating,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          '用 Rating 讓使用者給整星評分，或顯示已送出的分數與平均分。需要細調連續數值時用 Slider。',
      },
    },
  },
}

export default meta
type Story = StoryObj<typeof Rating>

export const InField: Story = {
  name: '包在 Field 內',
  parameters: { docs: { description: { story: '點另一顆星改分，或用方向鍵一次加減 1 星。' } } },
  render: () => (
    <Field required>
      <FieldLabel>整體滿意度</FieldLabel>
      <Rating defaultValue={4} />
    </Field>
  ),
}

/* ── 商品列表的平均分 —— 唯讀精簡版放進 DataTable 自訂儲存格,評論數走 count ── */
// 列表 = DataTable(data-table.spec.md「何時用」商品管理 /「簡單展示也用 DataTable」);
// 唯讀 Rating 在表格外沒有 Field,aria-label 必填且要說出分數與評論數(rating.spec.md「A11y 預設」)。

interface ProductRatingRow {
  name: string
  rating: number
  count: number
}

const productRatings: ProductRatingRow[] = [
  { name: 'AirPods Pro（第二代）', rating: 4.7, count: 12843 },
  { name: 'Kindle Paperwhite', rating: 4.5, count: 8921 },
  { name: 'Anker 快充行動電源 20000mAh', rating: 4.8, count: 23104 },
  { name: 'UNIQLO 輕量羽絨外套', rating: 4.2, count: 592 },
]

const productRatingColumns: DataTableColumnDef<ProductRatingRow>[] = [
  { accessorKey: 'name', header: '商品', meta: { width: 240 } },
  {
    id: 'rating',
    header: '平均評分',
    meta: { width: 180 },
    cell: ({ row }) => (
      <Rating
        value={row.original.rating}
        count={row.original.count}
        readOnly
        aria-label={`平均評分 ${row.original.rating} 星，共 5 星，${row.original.count.toLocaleString()} 則評論`}
      />
    ),
  },
]

// 測試專用:讀者看設計原則「使用指引」的「平均分要保留小數」;這一則給表格的像素基準量。
export const ReadOnlyProductRating: Story = {
  name: '商品列表平均分',
  tags: ['test-only'],
  render: () => (
    <div className="w-[420px]">
      <DataTable columns={productRatingColumns} data={productRatings} getRowId={(r) => r.name} maxHeight="none" />
    </div>
  ),
}

// 選填再點同一顆清除、必填不能清(rating.spec.md「清除」)
export const ClearOnlyWhenOptional: Story = {
  name: '選填可清除、必填不能清(回歸鎖)',
  tags: ['test-only'],
  render: () => (
    <>
      <Field><FieldLabel>餐點滿意度</FieldLabel><Rating defaultValue={3} /></Field>
      <Field required><FieldLabel>服務滿意度</FieldLabel><Rating defaultValue={3} /></Field>
    </>
  ),
  play: async ({ canvasElement }) => {
    const [optional, required] = [...canvasElement.querySelectorAll<HTMLElement>('[role="slider"]')]
    const now = (el: HTMLElement) => el.getAttribute('aria-valuenow')
    for (const [el, after] of [[optional, '0'], [required, '3']] as const) {
      const third = el.children[2]
      await fireEvent.mouseEnter(third)
      await fireEvent.click(third)
      await expect(now(el), '再點第 3 顆').toBe(after)
      await fireEvent.click(el.children[1])
      await expect(now(el), '改點第 2 顆').toBe('2')
      await fireEvent.keyDown(el, { key: 'Home' })
      await expect(now(el), '按 Home').toBe(after === '0' ? '0' : '1')
    }
  },
}

/* @story-history: AllSizes retired per F migration 2026-05-15 — anatomy.stories.tsx SizeMatrix auto-compile owns size showcase。 */
// @story-history: Disabled retired per audit Dim 24 —
//   disabled 覆蓋已由 anatomy.stories.tsx StateBehavior 的 disabled live case
//   (value=4 disabled)owns;對齊 Checkbox / Switch / RadioGroup 同 Family
//   已 retire 的獨立 Disabled story,不重複展示同一 state。
// @story-history: InteractiveReview(送出評分流程)retired 2026-09-30 —
//   手刻卡片 / 標題 / 間距、新建情境卻停用送出鈕(form-validation.spec.md「Submit Button 狀態」)、
//   按送出沒有任何後續、自創「很差…很棒」文字標籤(rating.spec.md Props 無此 API)。
//   送出流程看 Field 展示「表單驗證」;沒給分不能送出、送出後唯讀由 form-validation-contract-invariant.mjs 自己的表單驗。
