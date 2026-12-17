// @story-baseline: packages/design-system/src/components/AppShell/app-shell.stories.tsx#AsideFooterComposer (AppShell 主側欄佈局 + 右側面板)
import type { Meta, StoryObj } from '@storybook/react-vite'
import * as React from 'react'
import { WidthContainer } from './width-container'
import { AppShell, AppShellAside } from '@/design-system/components/AppShell/app-shell'
import { AcmeSidebar, PageHeader, navLabel } from '@/design-system/components/AppShell/_demo-helpers'
import { SidebarProvider } from '@/design-system/components/Sidebar/sidebar'
import { Field, FieldLabel, FieldDescription, FieldGroup } from '@/design-system/components/Field/field'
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
    docs: { description: { component: '內容區裡「有最大寬的內容」那一層:最大寬由使用端給數字,區塊夠寬時水平置中,窄了跟著縮、兩側固定 loose。用在頁面主區、右側面板這類比內容寬很多的區塊,不分內容種類(表單、設定頁、文件文章、總覽卡片清單);浮層裡的表單跟著浮層寬,不用它。' } },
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

function WorkspaceSettingsForm() {
  const [timezone, setTimezone] = React.useState('Asia/Taipei')
  return (
    <form aria-label="工作區設定" onSubmit={(e) => { e.preventDefault(); toast({ variant: 'success', title: '工作區設定已儲存' }) }}>
      <FieldGroup>
        <Field required>
          <FieldLabel>工作區名稱</FieldLabel>
          <Input defaultValue="Acme 產品團隊" />
        </Field>
        <Field required>
          <FieldLabel>工作區網址</FieldLabel>
          <Input defaultValue="acme-product" />
          <FieldDescription>成員用 acme-product.acme.app 登入;改了之後舊網址 30 天內會自動轉過來</FieldDescription>
        </Field>
        <Field>
          <FieldLabel>預設時區</FieldLabel>
          <Select options={TIMEZONE_OPTIONS} value={timezone} onChange={setTimezone} />
          <FieldDescription>議題截止日與週報寄送時間都照這個時區算</FieldDescription>
        </Field>
        <Field>
          <FieldLabel>工作區說明</FieldLabel>
          <Textarea rows={3} defaultValue="負責結帳流程、行動版 App 與內部工具的產品與工程團隊。" />
        </Field>
      </FieldGroup>
      {/* 欄位 → 表單按鈕列 = loose × 2(layoutSpace.spec.md 規則 3「組 ↔ 組」;同 Field 展示「表單驗證」) */}
      <ButtonGroup className="mt-[calc(var(--layout-space-loose)*2)]">
        <Button type="submit" variant="primary">儲存變更</Button>
      </ButtonGroup>
    </form>
  )
}

function InviteMemberForm() {
  const [role, setRole] = React.useState('member')
  return (
    <form aria-label="邀請成員" onSubmit={(e) => { e.preventDefault(); toast({ variant: 'success', title: '邀請已寄出' }) }}>
      <FieldGroup>
        <Field required>
          <FieldLabel>Email</FieldLabel>
          <Input type="email" placeholder="name@acme.com" />
        </Field>
        <Field>
          <FieldLabel>角色</FieldLabel>
          <Select options={ROLE_OPTIONS} value={role} onChange={setRole} />
        </Field>
        <Field>
          <FieldLabel>附註</FieldLabel>
          <Textarea rows={3} placeholder="會附在邀請信裡,例:下週一的 Sprint 規劃會議前先加入" />
        </Field>
      </FieldGroup>
      <ButtonGroup className="mt-[calc(var(--layout-space-loose)*2)]">
        <Button type="submit" variant="primary">寄出邀請</Button>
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
  name: '設定頁與右側面板:同一個最大寬',
  parameters: {
    docs: { description: { story: '同一個產品的表單共用一個最大寬 640。設定頁主區夠寬:表單停在 640、在主區裡水平置中;右側「邀請成員」面板只有 360 寬:表單跟著縮,兩側固定 loose。拖寬面板或縮放視窗可以看到兩種情況怎麼接上。' } },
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
                <InviteMemberForm />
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
