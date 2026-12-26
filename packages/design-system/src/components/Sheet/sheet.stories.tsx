import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import {
  Sheet,
  SheetTrigger,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetBody,
  SheetFooter,
  SheetClose,
} from './sheet'
import { Button } from '@/design-system/components/Button/button'
import { Field, FieldLabel, FieldDescription, FieldError, useFormValidation } from '@/design-system/components/Field/field'
import { Input } from '@/design-system/components/Input/input'
import { Toaster, toast } from '@/design-system/components/Toast/toast'
import { Textarea } from '@/design-system/components/Textarea/textarea'
import { Checkbox } from '@/design-system/components/Checkbox/checkbox'
import { CheckboxGroup } from '@/design-system/components/Checkbox/checkbox-group'
import { Empty } from '@/design-system/components/Empty/empty'
import { FolderGit2, History } from 'lucide-react'
import { DiscardChangesDialog } from '@/design-system/stories-helpers/scene/discard-changes-dialog'

const meta: Meta = {
  title: 'Design System/Components/Sheet/展示',
  tags: ['autodocs'],
  parameters: {
    layout: 'centered',
    docs: { description: { component: '在清單上查看或修改一筆資料時，用 Sheet 從右側展開詳情，關閉後回到原頁。只需確認一個決定時，用 Dialog。' } },
  },
}
export default meta
type Story = StoryObj

/**
 * 更新表單(同上接 hook):沒改不能存(form-validation.spec.md「Submit Button 狀態」更新列),Esc 第一下回復改過的欄位、第二下才關。
 * 送出成功 → Toast 再關閉;存下的值成為新的比對基準,下次打開(`reset()`)就是存下的值。
 */
function EditUserSheet() {
  const [open, setOpen] = useState(false)
  const [discardOpen, setDiscardOpen] = useState(false)
  // 標題 = 存下的顯示名稱(2026-10-20 前寫死「Ada Chen」:改名存檔後再打開,欄位是新名字、標題還是舊名字;獨立驗證 OV-V04)
  const [savedName, setSavedName] = useState('Ada Chen')
  // 進階權限也是表單值(勾選改過也算改過,才能存):Checkbox 走 setFieldValue 自接(checkbox.spec.md「表單驗證接線」)
  const form = useFormValidation({
    initialValues: {
      displayName: 'Ada Chen',
      title: 'Design Engineer',
      email: 'ada.chen@example.com',
      manageMembers: true,
      editWorkspace: true,
      deleteProjects: false,
    },
    intent: 'update',
    validate: {
      displayName: (v) => (String(v).trim() ? undefined : '顯示名稱必填'),
      email: (v) => (!String(v).trim() ? 'Email 必填' : /^\S+@\S+\.\S+$/.test(String(v)) ? undefined : 'Email 格式不正確'),
    },
    onSubmit: (values) => {
      setSavedName(String(values.displayName).trim())
      toast({ variant: 'success', title: '成員資料已儲存' })
      setOpen(false)
    },
  })
  const handleOpenChange = (next: boolean) => {
    if (next) form.reset()
    else if (form.isDirty) return setDiscardOpen(true) // 還沒存就關 → 先問(dialog.spec.md「還沒存就關」)
    setOpen(next)
  }
  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetTrigger asChild>
        {/* 觸發鈕說的是它會打開什麼:編輯表單(2026-10-20 前寫「檢視成員詳情」,打開的卻是編輯表單;獨立驗證 OV-V04) */}
        <Button variant="tertiary">編輯 {savedName}</Button>
      </SheetTrigger>
      <SheetContent side="right" className="flex flex-col">
        <SheetHeader>
          <SheetTitle>{savedName}</SheetTitle>
        </SheetHeader>
        {/* Field-to-field gap = `--layout-space-loose`:form 用 `flex-col gap-*` 單值,保守選 loose
            讓「非 fw ↔ 非 fw」Input↔Input 合規(規則 3 per-transition 原意 loose);
            fw-adjacent 的微 tight 視覺損失 < 非 fw-adjacent 的 loose 破壞。
            詳 `layoutSpace.spec.md` 規則 3 caveat。 */}
        <SheetBody className="flex flex-col gap-[var(--layout-space-loose)]">
          <Field required invalid={!!form.errors.displayName}>
            <FieldLabel>顯示名稱</FieldLabel>
            <Input {...form.getInputProps('displayName')} />
            <FieldError>{form.errors.displayName}</FieldError>
          </Field>
          <Field>
            <FieldLabel>職稱</FieldLabel>
            <Input {...form.getInputProps('title')} />
          </Field>
          <Field required invalid={!!form.errors.email}>
            <FieldLabel>Email</FieldLabel>
            <Input type="email" {...form.getInputProps('email')} />
            <FieldError>{form.errors.email}</FieldError>
          </Field>
          <Field>
            <FieldLabel>進階權限</FieldLabel>
            <FieldDescription>可勾選多項</FieldDescription>
            <CheckboxGroup>
              <Checkbox label="管理其他成員帳號" checked={form.values.manageMembers} onCheckedChange={(c) => form.setFieldValue('manageMembers', c === true)} />
              <Checkbox label="編輯工作區設定" checked={form.values.editWorkspace} onCheckedChange={(c) => form.setFieldValue('editWorkspace', c === true)} />
              <Checkbox label="刪除專案與資料" checked={form.values.deleteProjects} onCheckedChange={(c) => form.setFieldValue('deleteProjects', c === true)} />
            </CheckboxGroup>
          </Field>
        </SheetBody>
        <SheetFooter>
          <Button variant="tertiary" onClick={() => setOpen(false)}>取消</Button>
          <Button variant="primary" loading={form.isSubmitting} disabled={form.submitDisabled} onClick={() => void form.handleSubmit()}>儲存變更</Button>
        </SheetFooter>
        <DiscardChangesDialog open={discardOpen} onOpenChange={setDiscardOpen} onConfirm={() => setOpen(false)}>
          「{savedName}」的修改還沒儲存,關閉會遺失這些修改。
        </DiscardChangesDialog>
      </SheetContent>
    </Sheet>
  )
}

export const EditUserRight: Story = {
  name: '編輯成員詳情（右側滑入）',
  parameters: {
    docs: { description: { story: '改過資料才能按「儲存變更」。存完面板關閉並跳出通知，標題和按鈕也換成新名字。把 Email 改成 ada@ 再儲存，錯誤會留在欄位下方。這時按第一下 Esc 只還原欄位，第二下才關閉面板。改過還沒儲存就按 × 或點外面，會先問要不要放棄；按「取消」直接關閉。' } },
  },
  render: () => (
    <>
      <Toaster />
      <EditUserSheet />
    </>
  ),
}

/**
 * 側板裡的表單走 `useFormValidation`(2026-10-01;form-validation.spec.md 可執行層):改過的欄位第一下 Esc 回復、第二下才關側板
 * (keyboard-model-canonical.md「焦點所在的控件自己那一層也算一層」);沒有表單引擎的 `<Input>` 沒有「原值」可回復,Esc 直接關 ——
 * DS 自己的表單範例因此一律接 hook,預覽看到的就是裁示的行為。沒有 `<form>`:footer 鈕 `onClick={() => void form.handleSubmit()}`(規則 8b 的寫法)。
 * 送出成功 → Toast 再關閉(form-validation.spec.md「Submit 成功宣告」;user 2026-10-01 逐字「…然後送出成功跳提示」,文案是 AI 依 toast.spec 句型擬的)。
 * 每次打開那一刻 `reset()`(AI 推導):建立表單回到空白、更新表單回到最後存下的值;關閉當下不清,收起動畫期間欄位不會先閃掉。
 */
function CreateProjectSheet() {
  const [open, setOpen] = useState(false)
  const [discardOpen, setDiscardOpen] = useState(false)
  const form = useFormValidation({
    initialValues: { name: '', description: '', viewContent: true, editTasks: true, manageMembers: false },
    validate: { name: (v) => (String(v).trim() ? undefined : '專案名稱必填') },
    onSubmit: () => {
      toast({ variant: 'success', title: '專案已建立' })
      setOpen(false)
    },
  })
  const handleOpenChange = (next: boolean) => {
    if (next) form.reset()
    else if (form.isDirty) return setDiscardOpen(true) // 還沒存就關 → 先問(dialog.spec.md「還沒存就關」)
    setOpen(next)
  }
  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetTrigger asChild>
        {/* 單獨的觸發鈕一律 tertiary(story-rules.md「按鈕 variant 的選擇」;主要動作在側板 footer) */}
        <Button variant="tertiary">建立新專案</Button>
      </SheetTrigger>
      <SheetContent side="right" width={512} className="flex flex-col">
        <SheetHeader>
          <SheetTitle>建立新專案</SheetTitle>
        </SheetHeader>
        {/* Field-to-field gap = `--layout-space-loose`:form 用 `flex-col gap-*` 單值,保守選 loose
            讓「非 fw ↔ 非 fw」Input↔Input 合規(規則 3 per-transition 原意 loose);
            fw-adjacent 的微 tight 視覺損失 < 非 fw-adjacent 的 loose 破壞。
            詳 `layoutSpace.spec.md` 規則 3 caveat。 */}
        <SheetBody className="flex flex-col gap-[var(--layout-space-loose)]">
          <Field required invalid={!!form.errors.name}>
            <FieldLabel>專案名稱</FieldLabel>
            <Input placeholder="例:Q2 產品路線圖" {...form.getInputProps('name')} />
            <FieldError>{form.errors.name}</FieldError>
          </Field>
          <Field>
            <FieldLabel>描述</FieldLabel>
            <Textarea placeholder="簡述此專案的目標與範圍" rows={4} {...form.getInputProps('description')} />
            <FieldDescription>選填,可在建立後補上</FieldDescription>
          </Field>
          {/* 多選場景:初始成員權限(專案建立流程的典型多選欄位)
              label 明確是「多選權限」;若要做「開 / 關通知」這種 binary toggle,用 Switch 不用 CheckboxGroup。 */}
          <Field>
            <FieldLabel>初始成員權限</FieldLabel>
            <FieldDescription>可勾選多項,所有成員預設獲得這些權限</FieldDescription>
            <CheckboxGroup>
              <Checkbox label="檢視專案內容" checked={form.values.viewContent} onCheckedChange={(c) => form.setFieldValue('viewContent', c === true)} />
              <Checkbox label="新增與編輯任務" checked={form.values.editTasks} onCheckedChange={(c) => form.setFieldValue('editTasks', c === true)} />
              <Checkbox label="管理成員與設定" checked={form.values.manageMembers} onCheckedChange={(c) => form.setFieldValue('manageMembers', c === true)} />
            </CheckboxGroup>
          </Field>
        </SheetBody>
        <SheetFooter>
          <Button variant="tertiary" onClick={() => setOpen(false)}>取消</Button>
          <Button variant="primary" loading={form.isSubmitting} onClick={() => void form.handleSubmit()}>建立專案</Button>
        </SheetFooter>
        <DiscardChangesDialog open={discardOpen} onOpenChange={setDiscardOpen} onConfirm={() => setOpen(false)}>
          「建立新專案」填的內容還沒儲存,關閉會遺失這些內容。
        </DiscardChangesDialog>
      </SheetContent>
    </Sheet>
  )
}

// 只給檢查看(test-only):填的時候不用對照清單的新增表單,公開範例在 Dialog 展示「表單」(sheet.spec.md「Sheet vs Dialog 的分界」)
export const CreateProjectRight: Story = {
  name: '建立新專案（右側滑入）',
  tags: ['test-only'],
  // Toast 的 Toaster:每個獨立 story root 掛一個(toast.spec.md「app-level-one 是強制合約」允許 Storybook 各 story root 一個)
  render: () => (
    <>
      <Toaster />
      <CreateProjectSheet />
    </>
  ),
}

// LeftNavigation 範例移除(AR35):消費者 Sheet API **只能用 side="right"**。
// 左側 / 頂部 / 底部為 DS 內部基建用(如 AppShell 的 Menu 浮層:Sidebar 放不下並排時從 left 滑入),
// 需 user 明示授權。本 stories 檔不提供未授權用法示範。

// 開啟狀態 —— 只給截圖 / 閘看(test-only,不進文件頁):defaultOpen 讓 Sheet 一掛上就開著,截得到 Header / Body / Footer。
export const OpenSnapshot: Story = {
  name: '開啟狀態',
  tags: ['test-only'],
  render: () => (
    <Sheet defaultOpen>
      <SheetTrigger asChild>
        <Button>編輯個人資料</Button>
      </SheetTrigger>
      <SheetContent className="flex flex-col sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>編輯個人資料</SheetTitle>
        </SheetHeader>
        <SheetBody className="flex flex-col gap-[var(--layout-space-loose)]">
          <Field>
            <FieldLabel>顯示名稱</FieldLabel>
            <Input defaultValue="Alan Chen" />
          </Field>
          <Field>
            <FieldLabel>職稱</FieldLabel>
            <Input defaultValue="資深設計師" />
          </Field>
          <Field>
            <FieldLabel>自我介紹</FieldLabel>
            <Textarea defaultValue="設計師,專注於設計系統與設計工具。" rows={3} />
          </Field>
        </SheetBody>
        <SheetFooter>
          <SheetClose asChild>
            <Button variant="tertiary">取消</Button>
          </SheetClose>
          <Button variant="primary">儲存</Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  ),
}

// 主體只有空狀態的兩種側滑面板(2026-12-12;empty.spec.md「垂直定位」判準第 2 條)—— 只給閘量(test-only,不進文件頁;開著的畫面依
// story-rules.md「預設開啟的模態浮層 story」放 test-only)。閘:header-first-gap 的 sheet-empty-no-footer / sheet-empty-with-footer
// 與姊妹閘 header-content-sides。兩則都不寫上下的 class:位置由 layoutSpace.css 認出形狀。
// ① 沒有底部列:任務的活動紀錄(唯讀面板,沒有要送出的東西)。主體下緣是視窗底、不是畫出來的邊 → 靠上(標頭底 → 空狀態頂 = 2 × bottom)。
export const EmptyBodyNoFooter: Story = {
  name: '主體只有空狀態(沒有底部列)',
  tags: ['test-only'],
  render: () => (
    <Sheet defaultOpen>
      <SheetTrigger asChild>
        <Button variant="tertiary">WM-208 活動紀錄</Button>
      </SheetTrigger>
      <SheetContent className="flex flex-col sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>WM-208 活動紀錄</SheetTitle>
        </SheetHeader>
        <SheetBody>
          <Empty icon={History} title="還沒有活動紀錄" description="有人指派、留言或變更這張任務的狀態時,紀錄會出現在這裡" />
        </SheetBody>
      </SheetContent>
    </Sheet>
  ),
}

// ② 有底部列:連結程式碼儲存庫,還沒有可選的儲存庫。主體上緣是標頭、下緣是底部列 → 置中(在主體可視高正中)。
//    「連結」在沒有可選的儲存庫時不能按;安裝應用程式是外部步驟,不放成 Empty 的動作(dialog.spec.md「Footer 按鈕」同一條:整個表單的動作在底部列)。
export const EmptyBodyWithFooter: Story = {
  name: '主體只有空狀態(有底部列)',
  tags: ['test-only'],
  render: () => (
    <Sheet defaultOpen>
      <SheetTrigger asChild>
        <Button variant="tertiary">連結儲存庫</Button>
      </SheetTrigger>
      <SheetContent className="flex flex-col sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>連結 GitHub 儲存庫</SheetTitle>
        </SheetHeader>
        <SheetBody>
          <Empty icon={FolderGit2} title="還沒有可連結的儲存庫" description="先在 GitHub 組織裡安裝 Acme 應用程式,儲存庫才會出現在這裡" />
        </SheetBody>
        <SheetFooter>
          <SheetClose asChild>
            <Button variant="tertiary">取消</Button>
          </SheetClose>
          <Button variant="primary" disabled>連結</Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  ),
}
