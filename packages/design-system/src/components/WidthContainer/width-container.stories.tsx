// @story-baseline: packages/design-system/src/components/AppShell/app-shell.stories.tsx#PrimarySidebar (AppShell 主側欄佈局)
import type { Meta, StoryObj } from '@storybook/react-vite'
import * as React from 'react'
import { WidthContainer } from './width-container'
import { AppShell } from '@/design-system/components/AppShell/app-shell'
import { Dialog, DialogTrigger, DialogContent, DialogHeader, DialogTitle, DialogBody, DialogFooter, DialogClose } from '@/design-system/components/Dialog/dialog'
import { Sheet, SheetTrigger, SheetContent, SheetHeader, SheetTitle, SheetBody, SheetFooter, SheetClose } from '@/design-system/components/Sheet/sheet'
import { Popover, PopoverTrigger, PopoverContent, PopoverHeader, PopoverTitle, PopoverBody, PopoverFooter, PopoverClose } from '@/design-system/components/Popover/popover'
import { AcmeSidebar, PageHeader, navLabel } from '@/design-system/components/AppShell/_demo-helpers'
import { SidebarProvider } from '@/design-system/components/Sidebar/sidebar'
import { Field, FieldLabel, FieldDescription, FieldError, FieldGroup } from '@/design-system/components/Field/field'
import { useFormValidation } from '@/design-system/components/Field/use-form-validation'
import { Input } from '@/design-system/components/Input/input'
import { Textarea } from '@/design-system/components/Textarea/textarea'
import { Select, type SelectOption } from '@/design-system/components/Select/select'
import { Button } from '@/design-system/components/Button/button'
import { ButtonGroup } from '@/design-system/components/Button/button-group'
import { Toaster, toast } from '@/design-system/components/Toast/toast'

const meta: Meta<typeof WidthContainer> = {
  title: 'Design System/Components/WidthContainer/展示',
  tags: ['autodocs'],
  component: WidthContainer,
  parameters: {
    layout: 'fullscreen',
    docs: { description: { component: '表單或文章在寬螢幕上太長時，用 WidthContainer 限制內容寬度並置中。表格要用滿可用空間時，直接放在原本的容器內。' } },
  },
}
export default meta
type Story = StoryObj<typeof WidthContainer>

// 同一個產品所有表單共用一個最大寬(產品自己的常數;DS 不給預設值、不給檔位 —— width-container.spec.md「版面規則」)
const FORM_MAX_WIDTH = 640
const MAIN_MIN_WIDTH = 600

const TIMEZONE_OPTIONS: SelectOption[] = [
  { value: 'Asia/Taipei', label: '(GMT+08:00)台北' },
  { value: 'Asia/Tokyo', label: '(GMT+09:00)東京' },
  { value: 'America/Los_Angeles', label: '(GMT−08:00)洛杉磯' },
  { value: 'Europe/London', label: '(GMT+00:00)倫敦' },
]

// 標了必填的欄位都接驗證:空白送不出去;更新表單沒改之前「儲存」「還原」停用(form-validation.spec.md「Submit Button 狀態」)
const requiredText = (label: string) => (v: unknown) => (String(v).trim() ? undefined : `${label}必填`)

function WorkspaceSettingsForm() {
  const form = useFormValidation({
    initialValues: { name: 'Acme 產品團隊', url: 'acme-product', timezone: 'Asia/Taipei', summary: '負責結帳流程、行動版 App 與內部工具的產品與工程團隊。' },
    intent: 'update',
    validate: { name: requiredText('工作區名稱'), url: requiredText('工作區網址') },
    onSubmit: () => { toast({ variant: 'success', title: '工作區設定已儲存' }) },
  })
  return (
    <form aria-label="工作區設定" onSubmit={form.handleSubmit}>
      <FieldGroup>
        <Field required invalid={!!form.errors.name}>
          <FieldLabel>工作區名稱</FieldLabel>
          <Input {...form.getInputProps('name')} />
          <FieldError>{form.errors.name}</FieldError>
        </Field>
        <Field required invalid={!!form.errors.url}>
          <FieldLabel>工作區網址</FieldLabel>
          <Input {...form.getInputProps('url')} />
          <FieldDescription>成員用 acme-product.acme.app 登入;改了之後舊網址 30 天內會自動轉過來</FieldDescription>
          <FieldError>{form.errors.url}</FieldError>
        </Field>
        <Field>
          <FieldLabel>預設時區</FieldLabel>
          <Select options={TIMEZONE_OPTIONS} {...form.getInputProps('timezone')} />
          <FieldDescription>議題截止日與週報寄送時間都照這個時區算</FieldDescription>
        </Field>
        <Field>
          <FieldLabel>工作區說明</FieldLabel>
          <Textarea rows={3} {...form.getInputProps('summary')} />
        </Field>
      </FieldGroup>
      {/* 欄位 → 表單按鈕列 = loose × 2(layoutSpace.spec.md 規則 3「組 ↔ 組」;同 Field 展示「表單驗證」) */}
      <ButtonGroup className="mt-[calc(var(--layout-space-loose)*2)]">
        <Button type="submit" variant="primary" loading={form.isSubmitting} disabled={form.submitDisabled}>儲存</Button>
        <Button variant="tertiary" disabled={!form.isDirty} onClick={form.reset}>還原</Button>
      </ButtonGroup>
    </form>
  )
}

/**
 * 寬的主區放一份表單:表單停在 640、水平置中,按鈕緊接在欄位下方;區塊縮到比 640 窄時表單跟著縮、兩側固定 loose。
 * WidthContainer 直接宣告 data-layout-body="fill"(它就是那一塊內容;上下內距由容器自判,width-container.spec.md「版面規則」最後一條),
 * 主區不再另寫 px-loose(WidthContainer 就是左右內距那一層)。
 * 量測:scripts/gates/browser/header-content-sides-invariant.mjs「版心」段(每一個實例:現況、壓到門檻以下、撐到門檻以上、拿掉上限四次);
 * 右側面板 body 那一格由 Columns 展示「通知設定隨面板寬度換欄」量(同一個元件放在 360 寬的面板裡)。
 */
export const SettingsPage: Story = {
  name: '寬的主區放一份表單',
  parameters: {
    docs: { description: { story: '主區再寬，表單也停在 640px 並置中，按鈕緊接在欄位下方。視窗變窄時表單跟著縮，兩側留白不變。' } },
  },
  render: function SettingsPageStory() {
    const [activeId, setActiveId] = React.useState<string>('settings')
    return (
      <SidebarProvider activeId={activeId} onActiveChange={setActiveId}>
        <AppShell layout="primary-sidebar" mainMinWidth={MAIN_MIN_WIDTH} sidebar={<AcmeSidebar />} header={<PageHeader title={navLabel(activeId)} />}>
          <WidthContainer maxWidth={FORM_MAX_WIDTH} data-layout-body="fill">
            <WorkspaceSettingsForm />
          </WidthContainer>
        </AppShell>
        <Toaster />
      </SidebarProvider>
    )
  },
}

// ── 浮層 body 裡的最大寬(BL-630;width-container.spec.md「版面規則」最後一條、「狀態疊加」浮層 body 那一欄)───────────────
// 三則都只給閘量(test-only,不進文件頁):讀者照抄的寫法只有上面那一則;浮層的寬照內容選、預設填滿,不必包這一層。
// 對話框那一則 = 匯入訂單:後面「對照欄位」那一步是六欄的對照表,大檔 lg 放不下 → 超大檔 xl(dialog.spec.md「寬度檔位」);這一步只有兩個欄位,
// 撐滿 xl 會長到 900 多 px → 包 WidthContainer。量測:header-content-sides-invariant.mjs 版心段(所在區塊 = DialogBody 給兩側 loose 的那一層,
// 中間的 form 沒有內距、跳過)。
export const WideDialogPageOpen: Story = {
  name: '超大對話框裡比較窄的一頁:開啟狀態',
  tags: ['test-only'],
  parameters: { layout: 'centered' },
  render: () => (
    <Dialog defaultOpen>
      <DialogTrigger asChild>
        <Button variant="tertiary">匯入訂單</Button>
      </DialogTrigger>
      <DialogContent width="xl">
        <DialogHeader>
          <DialogTitle>匯入訂單</DialogTitle>
        </DialogHeader>
        <DialogBody>
          <form aria-label="選擇來源">
            <WidthContainer maxWidth={FORM_MAX_WIDTH}>
              <FieldGroup>
                <Field required>
                  <FieldLabel>試算表網址</FieldLabel>
                  <Input placeholder="貼上訂單試算表的分享連結" />
                </Field>
                <Field>
                  <FieldLabel>訂單時間的時區</FieldLabel>
                  <Select options={TIMEZONE_OPTIONS} defaultValue="Asia/Taipei" />
                </Field>
              </FieldGroup>
            </WidthContainer>
          </form>
        </DialogBody>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="tertiary">取消</Button>
          </DialogClose>
          <Button variant="primary">下一步:對照欄位</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  ),
}

// 側滑面板與彈出面板的 body 也自帶兩側 loose(SheetBody / PopoverBody = SurfaceBody),同一條規則 —— 只給閘量(test-only):
// 兩則的 WidthContainer 都是 body 的直接子層,body 拿掉宣告(--width-container-px)時窄於門檻兩側會變 2 × loose、版心段必紅。
export const SheetBodyOpen: Story = {
  name: '側滑面板主體裡的最大寬:開啟狀態',
  tags: ['test-only'],
  parameters: { layout: 'centered' },
  render: () => (
    <Sheet defaultOpen>
      <SheetTrigger asChild>
        <Button variant="tertiary">帳單資訊</Button>
      </SheetTrigger>
      <SheetContent width={720} className="flex flex-col">
        <SheetHeader>
          <SheetTitle>帳單資訊</SheetTitle>
        </SheetHeader>
        <SheetBody>
          <WidthContainer maxWidth={480}>
            <FieldGroup>
              <Field required>
                <FieldLabel>公司抬頭</FieldLabel>
                <Input defaultValue="艾可美股份有限公司" />
              </Field>
              <Field required>
                <FieldLabel>統一編號</FieldLabel>
                <Input defaultValue="24536806" />
              </Field>
              <Field>
                <FieldLabel>帳單寄送 Email</FieldLabel>
                <Input type="email" defaultValue="finance@acme.com" />
              </Field>
            </FieldGroup>
          </WidthContainer>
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

const ASSIGNEE_OPTIONS: SelectOption[] = [
  { value: 'm1', label: 'Alan Chen' },
  { value: 'm2', label: 'Betty Wu' },
  { value: 'm3', label: 'Charlie Lee' },
]

function QuickIssueForm() {
  const [assignee, setAssignee] = React.useState('m1')
  return (
    <FieldGroup>
      <Field required>
        <FieldLabel>標題</FieldLabel>
        <Input placeholder="例:結帳頁加入 LINE Pay" />
      </Field>
      <Field>
        <FieldLabel>指派給</FieldLabel>
        <Select options={ASSIGNEE_OPTIONS} value={assignee} onChange={setAssignee} />
      </Field>
    </FieldGroup>
  )
}

export const PopoverBodyOpen: Story = {
  name: '彈出面板主體裡的最大寬:開啟狀態',
  tags: ['test-only'],
  parameters: { layout: 'centered' },
  render: () => (
    <Popover defaultOpen>
      <PopoverTrigger asChild>
        <Button variant="tertiary">快速新增議題</Button>
      </PopoverTrigger>
      <PopoverContent width={400}>
        <PopoverHeader>
          <PopoverTitle>快速新增議題</PopoverTitle>
        </PopoverHeader>
        <PopoverBody>
          <WidthContainer maxWidth={320}>
            <QuickIssueForm />
          </WidthContainer>
        </PopoverBody>
        <PopoverFooter>
          <PopoverClose asChild>
            <Button variant="tertiary">取消</Button>
          </PopoverClose>
          <Button variant="primary">新增</Button>
        </PopoverFooter>
      </PopoverContent>
    </Popover>
  ),
}
