// @story-baseline: packages/design-system/src/components/Dialog/dialog.stories.tsx#WithForm(「撐滿對話框的高度」的對話框表單照它:useFormValidation、打開時 reset、footer 取消 / 主要鈕、送出成功 Toast 再關)
import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Textarea } from './textarea'
import { Field, FieldLabel, FieldDescription, FieldError, FieldGroup, useFormValidation } from '@/design-system/components/Field/field'
import { Dialog, DialogTrigger, DialogContent, DialogHeader, DialogBody, DialogFooter, DialogTitle } from '@/design-system/components/Dialog/dialog'
import { Button } from '@/design-system/components/Button/button'
import { Select, type SelectOption } from '@/design-system/components/Select/select'
import { Toaster, toast } from '@/design-system/components/Toast/toast'
import { WidthContainer } from '@/design-system/components/WidthContainer/width-container'
import { DiscardChangesDialog } from '@/design-system/stories-helpers/scene/discard-changes-dialog'

const meta: Meta<typeof Textarea> = {
  title: 'Design System/Components/Textarea/展示',
  component: Textarea,
  tags: ['autodocs'],
  parameters: {
    layout: 'padded',
    docs: { description: { component: '用 Textarea 填寫多行純文字。按 Enter 換行，拖曳右下角調整高度。只填一行字時用 Input，需要粗體、清單或圖片時用富文字編輯器。' } },
  },
}
export default meta

type Story = StoryObj<typeof Textarea>

export const InField: Story = {
  name: '多行輸入與字數限制',
  args: { rows: 4, placeholder: '說明專案目的與預計時程' },
  parameters: {
    layout: 'fullscreen',
    docs: { description: { story: '在專案說明按 Enter 換行，達到上限後就不能再輸入。分享摘要可以先貼上長文，離開欄位時再看要刪幾字。' } },
  },
  render: (args) => (
    <WidthContainer maxWidth={448} data-layout-body="hug">
      <FieldGroup>
        <Field>
          <FieldLabel>專案說明</FieldLabel>
          <Textarea {...args} maxLength={200} showCount />
          <FieldDescription>會顯示在專案列表</FieldDescription>
        </Field>
        <Field>
          <FieldLabel>分享摘要</FieldLabel>
          <Textarea
            defaultValue="2026 年度使用者大會將於 3 月 14 日在南港展覽館舉行，現場有產品路線圖發表、八場實作工作坊與客戶案例分享，名額有限，請於 2 月底前完成報名。"
            rows={3}
            maxLength={60}
            showCount
            allowOverLimit
          />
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
  const [discardOpen, setDiscardOpen] = useState(false)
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
    else if (form.isDirty) return setDiscardOpen(true) // 還沒存就關 → 先問(dialog.spec.md「還沒存就關」)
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
          <Button variant="tertiary" onClick={() => setOpen(false)}>取消</Button>
          <Button variant="primary" disabled={form.submitDisabled} loading={form.isSubmitting} onClick={() => void form.handleSubmit()}>匯入</Button>
        </DialogFooter>
        <DiscardChangesDialog open={discardOpen} onOpenChange={setDiscardOpen} onConfirm={() => setOpen(false)}>
          名單還沒匯入,關閉會遺失貼上的內容。
        </DiscardChangesDialog>
      </DialogContent>
    </Dialog>
  )
}

export const FillDialogHeight: Story = {
  name: '撐滿對話框的高度',
  parameters: {
    docs: {
      description: { story: '貼上多筆 Email，每行一筆。縮短視窗時，輸入區會先縮到最少行數，再由對話框內文捲動。' },
    },
  },
  render: () => (
    <>
      <Toaster />
      <BatchImportMembersDialog />
    </>
  ),
}

// visual-assertions.json 固定量測這個案例。
export const Default: Story = {
  tags: ['test-only'],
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
