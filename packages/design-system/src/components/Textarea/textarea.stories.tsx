// @story-trait-rationale: isInputLike -> InField — InField 已同時渲染 invalid Field chrome 與 FieldError；另開 error-only story 會重複相同表單情境。(2026-11-21 複查仍成立:InField 的「退件原因」欄是 `<Field invalid>` + FieldError;規則見 check_story_invariants.sh R3)
// @story-history: hasSizes 由 textarea.anatomy.stories.tsx SizeMatrix auto-compile owns size showcase(2026-05-15 F-migration)。
// @story-baseline: packages/design-system/src/components/Dialog/dialog.stories.tsx#WithForm(「撐滿對話框的高度」的對話框表單照它:useFormValidation、打開時 reset、footer 取消 / 主要鈕、送出成功 Toast 再關)
import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Textarea } from './textarea'
import { Field, FieldLabel, FieldDescription, FieldError, FieldGroup, useFormValidation } from '@/design-system/components/Field/field'
import { Dialog, DialogTrigger, DialogContent, DialogHeader, DialogBody, DialogFooter, DialogTitle, DialogClose } from '@/design-system/components/Dialog/dialog'
import { Button } from '@/design-system/components/Button/button'
import { Select, type SelectOption } from '@/design-system/components/Select/select'
import { Toaster, toast } from '@/design-system/components/Toast/toast'
import { WidthContainer } from '@/design-system/components/WidthContainer/width-container'

const meta: Meta<typeof Textarea> = {
  title: 'Design System/Components/Textarea/展示',
  component: Textarea,
  tags: ['autodocs'],
  parameters: {
    layout: 'padded',
    docs: { description: { component: '多行文字輸入控制項，支援不同尺寸、驗證與表單 Field 組合。需要輸入描述、備註或段落內容時使用；短且單行的資料改用 Input。' } },
  },
}
export default meta

type Story = StoryObj<typeof Textarea>

export const Default: Story = {
  name: '基本用法',
  args: {
    placeholder: '例:需要法務審核的條款、預計的上線時程',
  },
  // 真實情境 + 欄位名稱(稽核 L074)
  render: (args) => (
    <Field className="max-w-md">
      <FieldLabel>補充說明</FieldLabel>
      <Textarea {...args} />
    </Field>
  ),
}

// @story-history: AllSizes / Modes / WithError retired per F migration 2026-05-15+17 —
//   textarea.anatomy.stories.tsx SizeMatrix + ModeMatrix own trait matrices(state/mode/size 全 cover)。
//   展示層保留 typical real-product 情境(Default + InField),避免跟 anatomy trait grid 重複。
export const InField: Story = {
  name: '在 Field 內',
  parameters: { layout: 'fullscreen' },
  render: () => (
    // 表單限寬 = WidthContainer(width-container.spec.md「範例怎麼寫」;不寫在 FieldGroup 上)
    <WidthContainer maxWidth={448} data-layout-body="hug">
      <FieldGroup>
        {/* 字數計數(field-controls.spec.md「字數計數」):有說明時計數在說明那一行的右端;摘要欄最多 200 字,打到上限就擋住 */}
        <Field required>
          <FieldLabel>專案說明</FieldLabel>
          <Textarea placeholder="描述這個專案的目的、時程、關鍵議題..." rows={5} maxLength={200} showCount />
          <FieldDescription>會顯示在專案列表的摘要欄</FieldDescription>
        </Field>

        {/* 錯誤的值與錯誤訊息對得上(稽核 L074):退件原因只寫了 4 個字,規則是至少 10 字 */}
        <Field invalid>
          <FieldLabel>退件原因</FieldLabel>
          <Textarea defaultValue="資料不全" rows={3} />
          <FieldError>退件原因至少 10 字</FieldError>
        </Field>

        {/* 沒有說明時那一行只有計數(右端)。同一組欄位同一種方向(field-group.spec.md;2026-11-27 前這一列是水平排、沒有理由,改成跟前兩列一樣) */}
        <Field>
          <FieldLabel>補充說明</FieldLabel>
          <Textarea placeholder="例:需要法務審核的條款" rows={4} maxLength={500} showCount />
        </Field>

        {/* 先貼再刪(allowOverLimit;field-controls.spec.md「字數計數」超過上限,2026-12-01 BL-139 乙):從企劃書整段貼進來的活動介紹比分享卡片的 60 字長,
            整段照樣進得來、計數當下變紅;離開欄位時才出現紅框與「超過上限 16 字」,刪到 60 字以內就消失 */}
        <Field>
          <FieldLabel>分享摘要</FieldLabel>
          <Textarea
            defaultValue="2026 年度使用者大會將於 3 月 14 日在南港展覽館舉行,現場有產品路線圖發表、八場實作工作坊與客戶案例分享,名額有限,請於 2 月底前完成報名。"
            rows={3}
            maxLength={60}
            showCount
            allowOverLimit
          />
          <FieldDescription>會顯示在報名頁的分享卡片;可以先整段貼上再刪短</FieldDescription>
        </Field>
      </FieldGroup>
    </WidthContainer>
  ),
}

// 撐滿對話框的高度(height="fill";textarea.spec.md「Rows / 高度控制」,2026-12-01 BL-154 甲):批次匯入成員 —— 上面選角色、下面貼一整串 Email。
// 對話框高度用預設的撐滿(dialog.spec.md「高度軸」:貼上前後內容高度會變),主體寫 flex flex-col(欄位間距 = 表單的 loose,同 Dialog「表單」),
// 名單框 height="fill":從標籤下方長到底部按鈕列上方(留主體底部內距),視窗變矮時縮到 rows 行後由主體捲動。
// 表單接 useFormValidation(form-validation.spec.md 規則 4 末句:DS 自己的對話框表單範例一律接 hook);角色永遠有值,需要填的只有名單 →
// 名單空白時「匯入」停用(「Submit Button 狀態」第三列);每次打開回到空白(同 Dialog「表單」)。
const MEMBER_ROLE_OPTIONS: SelectOption[] = [
  { value: 'member', label: '成員' },
  { value: 'viewer', label: '檢視者' },
  { value: 'admin', label: '管理員' },
]
const emailLines = (raw: unknown) => String(raw ?? '').split('\n').map((line) => line.trim()).filter(Boolean)

function BatchImportMembersDialog() {
  const [open, setOpen] = useState(false)
  const form = useFormValidation({
    initialValues: { role: 'member', emails: '' },
    soleRequiredField: 'emails',
    validate: {
      emails: (v) => {
        const invalid = emailLines(v).filter((line) => !/^\S+@\S+\.\S+$/.test(line))
        return invalid.length ? `有 ${invalid.length} 行不是 Email,例:${invalid[0]}` : undefined
      },
    },
    onSubmit: (values) => {
      const role = MEMBER_ROLE_OPTIONS.find((option) => option.value === values.role)?.label ?? ''
      toast({ variant: 'success', title: `已匯入 ${emailLines(values.emails).length} 位成員`, description: `角色:${role}` })
      setOpen(false)
    },
  })
  const handleOpenChange = (next: boolean) => {
    if (next) form.reset()
    setOpen(next)
  }
  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button variant="tertiary">批次匯入成員</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>批次匯入成員到「Q3 設計改版」</DialogTitle>
        </DialogHeader>
        <DialogBody className="flex flex-col gap-[var(--layout-space-loose)]">
          <Field>
            <FieldLabel>角色</FieldLabel>
            <Select options={MEMBER_ROLE_OPTIONS} {...form.getInputProps('role')} />
          </Field>
          <Field required invalid={!!form.errors.emails}>
            <FieldLabel>Email(一行一個)</FieldLabel>
            <Textarea height="fill" placeholder={'alan.chen@acme.com\nbetty.wu@acme.com'} {...form.getInputProps('emails')} />
            <FieldError>{form.errors.emails}</FieldError>
          </Field>
        </DialogBody>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="tertiary">取消</Button>
          </DialogClose>
          <Button variant="primary" disabled={form.submitDisabled} loading={form.isSubmitting} onClick={() => void form.handleSubmit()}>匯入</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export const FillDialogHeight: Story = {
  name: '撐滿對話框的高度',
  parameters: {
    docs: {
      description: { story: '批次匯入成員:貼一整串 Email 的大框寫 `height="fill"`,對話框主體寫 `flex flex-col`。框從標籤下方長到底部按鈕列上方,不留一大片空白 —— 框(含錯誤那一行)到主體底 16,跟左右一樣、不留收尾的 48(撐滿的欄位不收尾);視窗變矮時框縮到最少行數,再矮由對話框主體捲動。產品自己做的控件要同一個行為,在 Field 裡呼叫 `useFieldFillHeight()`。' },
    },
  },
  render: () => (
    <>
      <Toaster />
      <BatchImportMembersDialog />
    </>
  ),
}
