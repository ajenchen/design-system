// @story-baseline: packages/design-system/src/components/AppShell/app-shell.stories.tsx#AsideFooterComposer (AppShell 主側欄佈局 + 右側面板)
// @story-baseline: packages/design-system/src/components/Dialog/dialog.stories.tsx#WithTabsInHeader (對話框標頭內含分頁:Tabs 包住整個 DialogContent、TabsContent 放進 DialogBody 並 mt-0)
import type { Meta, StoryObj } from '@storybook/react-vite'
import * as React from 'react'
import { flushSync } from 'react-dom'
import { WidthContainer } from './width-container'
import { AppShell, AppShellAside } from '@/design-system/components/AppShell/app-shell'
import { Dialog, DialogTrigger, DialogContent, DialogHeader, DialogTitle, DialogBody, DialogFooter, DialogClose } from '@/design-system/components/Dialog/dialog'
import { Sheet, SheetTrigger, SheetContent, SheetHeader, SheetTitle, SheetBody, SheetFooter, SheetClose } from '@/design-system/components/Sheet/sheet'
import { Popover, PopoverTrigger, PopoverContent, PopoverHeader, PopoverTitle, PopoverBody, PopoverFooter, PopoverClose } from '@/design-system/components/Popover/popover'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/design-system/components/Tabs/tabs'
import { DataTable, type DataTableColumnDef } from '@/design-system/components/DataTable/data-table'
import { AcmeSidebar, PageHeader, navLabel } from '@/design-system/components/AppShell/_demo-helpers'
import { SidebarProvider } from '@/design-system/components/Sidebar/sidebar'
import { Field, FieldLabel, FieldDescription, FieldError, FieldGroup } from '@/design-system/components/Field/field'
import { useFormValidation, type UseFormValidationReturn } from '@/design-system/components/Field/use-form-validation'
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
// 右側面板的寬度設定(app-shell.spec.md「四區與寬度設定」;最大 560 < 640 + 2 × loose → 面板裡永遠是「窄於門檻」那一格)
const INVITE_PANEL_WIDTH = { min: 320, initial: 360, max: 560 }
const MAIN_MIN_WIDTH = 600

const TIMEZONE_OPTIONS: SelectOption[] = [
  { value: 'Asia/Taipei', label: '(GMT+08:00)台北' },
  { value: 'Asia/Tokyo', label: '(GMT+09:00)東京' },
  { value: 'America/Los_Angeles', label: '(GMT−08:00)洛杉磯' },
  { value: 'Europe/London', label: '(GMT+00:00)倫敦' },
]
const ROLE_OPTIONS: SelectOption[] = [
  { value: 'member', label: '成員' },
  { value: 'admin', label: '管理員' },
  { value: 'guest', label: '訪客(只能看指派給他的專案)' },
]

// 本檔三張表單標了必填的欄位都接驗證:空白送不出去;更新表單沒改之前「儲存」停用(form-validation.spec.md「Submit Button 狀態」)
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
        <Button type="submit" variant="primary" loading={form.isSubmitting} disabled={form.submitDisabled}>儲存變更</Button>
      </ButtonGroup>
    </form>
  )
}

function InviteMemberForm({ onSent }: { onSent: () => void }) {
  const form = useFormValidation({
    initialValues: { email: '', role: 'member', note: '' },
    soleRequiredField: 'email', // 需要填的只有 Email:空白時「寄出邀請」停用(同 Dialog 展示「邀請成員」)
    validate: {
      email: (v) => (!String(v).trim() ? 'Email 必填' : /^\S+@\S+\.\S+$/.test(String(v)) ? undefined : 'Email 格式不正確'),
    },
    onSubmit: () => { toast({ variant: 'success', title: '邀請已寄出' }); onSent() },
  })
  return (
    <form aria-label="邀請成員" onSubmit={form.handleSubmit}>
      <FieldGroup>
        <Field required invalid={!!form.errors.email}>
          <FieldLabel>Email</FieldLabel>
          <Input inputMode="email" placeholder="name@acme.com" {...form.getInputProps('email')} />
          <FieldError>{form.errors.email}</FieldError>
        </Field>
        <Field>
          <FieldLabel>角色</FieldLabel>
          <Select options={ROLE_OPTIONS} {...form.getInputProps('role')} />
        </Field>
        <Field>
          <FieldLabel>附註</FieldLabel>
          <Textarea rows={3} placeholder="會附在邀請信裡,例:下週一的 Sprint 規劃會議前先加入" {...form.getInputProps('note')} />
        </Field>
      </FieldGroup>
      <ButtonGroup className="mt-[calc(var(--layout-space-loose)*2)]">
        <Button type="submit" variant="primary" loading={form.isSubmitting} disabled={form.submitDisabled}>寄出邀請</Button>
      </ButtonGroup>
    </form>
  )
}

/**
 * 設定頁主區(寬於門檻)+ 右側面板(窄於門檻),兩個表單用同一個最大寬:
 * 主區寬 → 表單停在 640、水平置中;面板 360 → 表單跟著縮、兩側固定 loose。
 * 兩個 WidthContainer 都直接宣告 data-layout-body="fill"(它就是那一塊內容;上下內距由容器自判,width-container.spec.md「版面規則」最後一條),
 * 主區與面板 body 都不再另寫 px-loose(WidthContainer 就是左右內距那一層)。
 * 量測:scripts/gates/browser/header-content-sides-invariant.mjs「版心」段(每一個實例:現況、壓到門檻以下、拿掉上限三次)。
 */
export const SettingsPageAndPanel: Story = {
  name: '設定頁與面板共用表單寬度',
  parameters: {
    docs: { description: { story: '主區和「邀請成員」面板的表單都以 640px 為上限。關掉面板，主區變寬，表單停在 640px 並置中。視窗夠寬時拖曳面板邊緣，表單跟著縮放，兩側留白不變。' } },
  },
  render: function SettingsPageAndPanelStory() {
    const [activeId, setActiveId] = React.useState<string>('settings')
    const [asideOpen, setAsideOpen] = React.useState(true)
    return (
      <SidebarProvider activeId={activeId} onActiveChange={setActiveId}>
        <AppShell
          layout="primary-sidebar"
          mainMinWidth={MAIN_MIN_WIDTH}
          sidebar={<AcmeSidebar />}
          header={
            <PageHeader
              title={navLabel(activeId)}
              actions={<Button size="sm" onClick={() => setAsideOpen(true)}>邀請成員</Button>}
            />
          }
          aside={
            <AppShellAside title="邀請成員" contentType="invite-member" widthRange={INVITE_PANEL_WIDTH}>
              <WidthContainer maxWidth={FORM_MAX_WIDTH} data-layout-body="fill">
                {/* 寄出就關(同 Dialog 展示「邀請成員」);再打開是空白的。焦點由 AppShell 還給開啟它的那顆 */}
                <InviteMemberForm onSent={() => setAsideOpen(false)} />
              </WidthContainer>
            </AppShellAside>
          }
          asideOpen={asideOpen}
          onAsideOpenChange={setAsideOpen}
        >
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
// 專案設定:「成員」分頁是一張六欄的成員表,大檔 lg 的 body 放不下 → 超大檔 xl(dialog.spec.md「寬度檔位」選檔規則)。
// 「一般」分頁只有四個欄位:撐滿 xl 的 body 欄位會長到 900 多 px,包 WidthContainer、用同一個產品表單最大寬(FORM_MAX_WIDTH)
// → 停在 640、在 body 裡水平置中。WidthContainer 直接放進 DialogBody(在 TabsContent 裡):DialogBody 已經給了兩側 loose,
// WidthContainer 不再多加一層;對話框被視窗夾窄時兩側仍只有一個 loose。「成員」分頁不包:表格要用滿寬(spec「何時不用」)。
type ProjectMember = { id: string; name: string; email: string; role: string; team: string; joined: string; lastSeen: string }
const PROJECT_MEMBERS: ProjectMember[] = [
  { id: 'm1', name: 'Alan Chen', email: 'alan.chen@acme.com', role: '管理員', team: '結帳', joined: '2025-03-04', lastSeen: '5 分鐘前' },
  { id: 'm2', name: 'Betty Wu', email: 'betty.wu@acme.com', role: '編輯者', team: '結帳', joined: '2025-06-18', lastSeen: '1 小時前' },
  { id: 'm3', name: 'Charlie Lee', email: 'charlie.lee@acme.com', role: '編輯者', team: '付款', joined: '2025-09-02', lastSeen: '昨天' },
  { id: 'm4', name: 'Diana Kim', email: 'diana.kim@acme.com', role: '檢視者', team: '設計', joined: '2026-01-12', lastSeen: '3 天前' },
  { id: 'm5', name: 'Ethan Park', email: 'ethan.park@acme.com', role: '檢視者', team: '資料', joined: '2026-04-27', lastSeen: '2 週前' },
]
const PROJECT_MEMBER_COLUMNS: DataTableColumnDef<ProjectMember>[] = [
  { accessorKey: 'name', header: '成員', meta: { type: 'string', width: 160 } },
  { accessorKey: 'email', header: 'Email', meta: { type: 'string', width: 232 } },
  { accessorKey: 'role', header: '角色', meta: { type: 'string', width: 96 } },
  { accessorKey: 'team', header: '團隊', meta: { type: 'string', width: 96 } },
  { accessorKey: 'joined', header: '加入日期', meta: { type: 'string', width: 120 } },
  { accessorKey: 'lastSeen', header: '最後上線', meta: { type: 'string', width: 120 } },
]
const PROJECT_VISIBILITY: SelectOption[] = [
  { value: 'team', label: '工作區成員都看得到' },
  { value: 'private', label: '只有專案成員看得到' },
]

const PROJECT_SETTINGS = { name: 'Q3 結帳流程改版', code: 'CHK', visibility: 'team', summary: '把結帳從四步收成兩步,並加入 Apple Pay 與 LINE Pay。' }
const PROJECT_REQUIRED = { name: requiredText('專案名稱'), code: requiredText('專案代號') }

function ProjectGeneralForm({ form }: { form: UseFormValidationReturn<typeof PROJECT_SETTINGS> }) {
  return (
    <FieldGroup>
      <Field required invalid={!!form.errors.name}>
        <FieldLabel>專案名稱</FieldLabel>
        <Input {...form.getInputProps('name')} />
        <FieldError>{form.errors.name}</FieldError>
      </Field>
      <Field required invalid={!!form.errors.code}>
        <FieldLabel>專案代號</FieldLabel>
        <Input {...form.getInputProps('code')} />
        <FieldDescription>議題編號的前綴(例:CHK-128);改了之後舊編號仍會轉到新編號</FieldDescription>
        <FieldError>{form.errors.code}</FieldError>
      </Field>
      <Field>
        <FieldLabel>誰看得到</FieldLabel>
        <Select options={PROJECT_VISIBILITY} {...form.getInputProps('visibility')} />
      </Field>
      <Field>
        <FieldLabel>專案簡介</FieldLabel>
        <Textarea rows={3} {...form.getInputProps('summary')} />
      </Field>
    </FieldGroup>
  )
}

/** initiallyOpen 只給 test-only「開啟狀態」用(參數不叫 defaultOpen,理由同 dialog.stories.tsx「長內容」那支的註解) */
function ProjectSettingsDialog({ initiallyOpen = false }: { initiallyOpen?: boolean }) {
  const [open, setOpen] = React.useState(initiallyOpen)
  const [tab, setTab] = React.useState('general')
  const form = useFormValidation({
    initialValues: PROJECT_SETTINGS,
    intent: 'update',
    validate: PROJECT_REQUIRED,
    onSubmit: () => {
      toast({ variant: 'success', title: '專案設定已儲存' })
      setOpen(false)
    },
  })
  const handleOpenChange = (next: boolean) => {
    if (next) { form.reset(); setTab('general') }
    setOpen(next)
  }
  const save = () => {
    // 必填的兩欄都在「一般」:人在「成員」時先切回去,錯誤才看得到、焦點才落得到那一欄(form-validation.spec.md 規則 8)
    if (PROJECT_REQUIRED.name(form.values.name) || PROJECT_REQUIRED.code(form.values.code)) flushSync(() => setTab('general'))
    void form.handleSubmit()
  }
  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button variant="tertiary">專案設定</Button>
      </DialogTrigger>
      <DialogContent width="xl">
        <Tabs value={tab} onValueChange={setTab}>
          <DialogHeader
            tabsSlot={
              <TabsList>
                <TabsTrigger value="general">一般</TabsTrigger>
                <TabsTrigger value="members">成員</TabsTrigger>
              </TabsList>
            }
          >
            <DialogTitle>專案設定</DialogTitle>
          </DialogHeader>
          <DialogBody>
            {/* mt-0:DialogBody 已給標頭 → 內容那段距離(同 dialog.stories.tsx「標頭內含分頁」) */}
            <TabsContent value="general" className="mt-0">
              <WidthContainer maxWidth={FORM_MAX_WIDTH}>
                <ProjectGeneralForm form={form} />
              </WidthContainer>
            </TabsContent>
            <TabsContent value="members" className="mt-0">
              <DataTable columns={PROJECT_MEMBER_COLUMNS} data={PROJECT_MEMBERS} getRowId={(r) => r.id} maxHeight="none" aria-label="專案成員" />
            </TabsContent>
          </DialogBody>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="tertiary">取消</Button>
            </DialogClose>
            <Button variant="primary" loading={form.isSubmitting} disabled={form.submitDisabled} onClick={save}>儲存</Button>
          </DialogFooter>
        </Tabs>
      </DialogContent>
    </Dialog>
  )
}

export const WideDialogPage: Story = {
  name: '同一個對話框裡的窄表單與寬表格',
  parameters: {
    layout: 'centered', // 這一則只有一顆觸發鈕,不是整頁版面(本檔預設 fullscreen 給設定頁)
    docs: { description: { story: '打開「專案設定」，切換「一般」與「成員」。對話框維持同一寬度，表單置中，成員表則使用整個內容區。' } },
  },
  render: () => (
    <>
      <Toaster />
      <ProjectSettingsDialog />
    </>
  ),
}

// 開啟狀態 —— 只給截圖 / 閘看(test-only,不進文件頁;story-rules.md「預設開啟的模態浮層 story」):讀者那則同一支元件,開在「一般」分頁。
// 量測:header-content-sides-invariant.mjs 版心段(所在區塊 = DialogBody 給兩側 loose 的那一層,中間的 TabsContent 沒有內距、跳過)。
export const WideDialogPageOpen: Story = {
  name: '超大對話框裡比較窄的一頁:開啟狀態',
  tags: ['test-only'],
  parameters: { layout: 'centered' },
  render: () => <ProjectSettingsDialog initiallyOpen />,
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

const ASSIGNEE_OPTIONS: SelectOption[] = PROJECT_MEMBERS.map((m) => ({ value: m.id, label: m.name }))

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
