// @story-baseline: packages/design-system/src/components/DataTable/data-table.anatomy.stories.tsx#ColumnTypes — 商品列表平均分:唯讀元件放進 DataTable 自訂儲存格(同 ProgressBar「DataTable 儲存格內進度」)
// @story-baseline: packages/design-system/src/components/Field/field.stories.tsx#FormValidation — 包在 Field 內:CreateProjectForm 同款 useFormValidation 建立表單
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useEffect, useRef, useState } from 'react'
import { expect, fireEvent } from 'storybook/test'
import { Rating } from './rating'
import { Button } from '@/design-system/components/Button/button'
import { ButtonGroup } from '@/design-system/components/Button/button-group'
import { Field, FieldLabel, FieldError, useFormValidation } from '@/design-system/components/Field/field'
import { Toaster, toast } from '@/design-system/components/Toast/toast'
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

/* ── 送出評分 —— Rating 包在 Field 內,驗證走 useFormValidation(同 field.stories.tsx CreateProjectForm)── */
// 送出前 = interactive,送出後 = 同一欄切成唯讀精簡版(rating.spec.md「Interactive vs ReadOnly」判斷法;
// 走 <Field mode="readonly">,rating.spec.md「放入 Field 的可組合性」)。

function ServiceRatingForm() {
  // 送出成功 → Toast(user 2026-10-01 逐字:「以上噎一律處理到完美，然後送出成功跳提示」;form-validation.spec.md「A11y 預設 › Submit 成功宣告」),
  // 讀屏由 Toaster 的 polite 朗讀區宣讀;送出後同一欄切唯讀(rating.spec.md「Interactive vs ReadOnly」:送出前 = interactive,送出後 = readOnly)
  const [submitted, setSubmitted] = useState(false)
  // 送出後送出鈕收掉(評分只送一次);按下的就是它,焦點交給整張表單,不掉到 <body>(keyboard-model-canonical.md「焦點不可因 DOM unmount 掉到 body」)
  const formRef = useRef<HTMLFormElement>(null)
  useEffect(() => { if (submitted) formRef.current?.focus() }, [submitted])
  const form = useFormValidation({
    initialValues: { rating: 0 },
    // 需要填的只有評分、唯一擋住送出的是沒給分 → 沒給分時「送出評分」停用(form-validation.spec.md「Submit Button 狀態」第三列,優先於「新建」);
    // Rating 的 0 = 未評分(rating.spec.md「邊界案例」),是值域內的值,所以用 emptyValue 指名
    soleRequiredField: { name: 'rating', emptyValue: 0 },
    validate: { rating: (v) => (v === 0 ? '請至少給 1 星' : undefined) },
    onSubmit: () => { setSubmitted(true); toast({ variant: 'success', title: '評分已送出' }) },
  })
  return (
    // 表單放進卡片(同 field.stories.tsx「表單驗證」兩張):按鈕下方 = 卡片自己的底內距(layoutSpace.spec.md 規則 4)
    // @focus-suppress N — 不適用(不可操作 → 問題一):表單只是焦點交接的程式落點,不能按、不在 Tab 順序 —— 用鍵盤送出時也不畫焦點框
    <form ref={formRef} tabIndex={submitted ? -1 : undefined} onSubmit={form.handleSubmit} className="w-80 border border-border rounded-md px-[var(--layout-space-loose)] pt-[var(--layout-space-tight)] pb-[var(--layout-space-loose)] focus-visible:outline-none" aria-label="為這次服務評分">
      <Field required invalid={!!form.errors.rating} mode={submitted ? 'readonly' : 'edit'}>
        <FieldLabel>整體滿意度</FieldLabel>
        <Rating {...form.getInputProps('rating')} />
        <FieldError>{form.errors.rating}</FieldError>
      </Field>
      {/* 欄位 → 表單按鈕列 = loose × 2(layoutSpace.spec.md 規則 3「組 ↔ 組」,同 field.stories.tsx「表單驗證」;規則 4 核心:「內容 → 按鈕」走規則 3,跟「最後一個東西 → 容器底邊」是兩回事) */}
      {!submitted && (
        <ButtonGroup className="mt-[calc(var(--layout-space-loose)*2)]">
          <Button type="submit" variant="primary" disabled={form.submitDisabled}>送出評分</Button>
        </ButtonGroup>
      )}
    </form>
  )
}

export const InField: Story = {
  name: '包在 Field 內',
  parameters: {
    docs: {
      description: {
        story:
          '至少給 1 星才能送出。試著先離開未評分的欄位，再選取星數並送出，觀察錯誤提示與唯讀結果。',
      },
    },
  },
  // Toaster:每個獨立 story root 掛一個(toast.spec.md「app-level-one」合約允許)
  render: () => (
    <>
      <Toaster />
      <ServiceRatingForm />
    </>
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
//   送出評分情境改由「包在 Field 內」承擔(useFormValidation 建立表單 + 送出後唯讀),story-rules.md earn-existence 兩題皆否。
//   (2026-11-17 起規格第三列「需要填的欄位只有一個」改為沒給分時停用,由 hook 的 soleRequiredField 算 —— 不是回到當年手寫的 `rating === 0`)
