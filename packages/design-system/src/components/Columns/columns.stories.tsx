// @story-baseline: packages/design-system/src/components/WidthContainer/width-container.stories.tsx#SettingsPageAndPanel (AppShell 主側欄佈局 + 右側面板 + WidthContainer)
import type { Meta, StoryObj } from '@storybook/react-vite'
import * as React from 'react'
import { Columns } from './columns'
import { WidthContainer } from '@/design-system/components/WidthContainer/width-container'
import { AppShell, AppShellAside } from '@/design-system/components/AppShell/app-shell'
import { AcmeSidebar, PageHeader, navLabel } from '@/design-system/components/AppShell/_demo-helpers'
import { SidebarProvider } from '@/design-system/components/Sidebar/sidebar'
import { Field, FieldLabel } from '@/design-system/components/Field/field'
import { Checkbox } from '@/design-system/components/Checkbox/checkbox'
import { CheckboxGroup } from '@/design-system/components/Checkbox/checkbox-group'
import { Button } from '@/design-system/components/Button/button'

const meta: Meta<typeof Columns> = {
  title: 'Design System/Components/Columns/展示',
  tags: ['autodocs'],
  component: Columns,
  parameters: {
    layout: 'fullscreen',
    docs: { description: { component: '左右兩塊內容並排、放不下就改上下排:看放這兩塊的那一區自己多寬(標準密度 496 以上並排,寬鬆 504),不看整個螢幕;兩塊中間的間距並排時是左右、上下排時是上下,同一個值。用在一個區塊裡並列的兩塊(通知規則的 Email / 站內兩組、帳單 / 寄送地址);整塊內容要最大寬改用 WidthContainer,key / value 排兩欄改用 DescriptionList。' } },
  },
}
export default meta
type Story = StoryObj<typeof Columns>

// 同一個產品的表單 / 設定內容共用一個最大寬(產品自己的常數;width-container.spec.md「版面規則」)
const SETTINGS_MAX_WIDTH = 640
// 右側面板的寬度設定(app-shell.spec.md「四區與寬度設定」);拖到最寬時面板裡的卡片也放得下兩塊並排
const PROJECT_PANEL_WIDTH = { min: 320, initial: 360, max: 640 }
const MAIN_MIN_WIDTH = 600

/**
 * 通知規則卡片:Email 通知 / 站內通知兩組勾選,用 Columns 並排(放不下時上下排)。
 * 卡片四邊有框 = 一整塊,根部宣告邊緣 bounded,外面的 WidthContainer(data-layout-body)自己給頂 / 底 loose
 * (layoutSpace.spec.md 規則 4「容器自己判」;實作只住 layoutSpace.css,這裡不寫上下內距的值)。
 */
function NotificationRulesCard({ id, title, defaults }: { id: string; title: string; defaults: { email: string[]; inApp: string[] } }) {
  return (
    <section aria-labelledby={id} data-layout-region="bounded" className="flex flex-col gap-[var(--layout-space-tight)] rounded-md border border-border bg-surface p-[var(--layout-space-loose)]">
      <h2 id={id} className="text-h6 font-semibold text-foreground">{title}</h2>
      <Columns>
        <Field>
          <FieldLabel>Email 通知</FieldLabel>
          <CheckboxGroup>
            <Checkbox defaultChecked={defaults.email.includes('assigned')} label="有人指派議題給我" />
            <Checkbox defaultChecked={defaults.email.includes('comment')} label="有人在我負責的議題留言" />
            <Checkbox defaultChecked={defaults.email.includes('digest')} label="每週摘要(週一 09:00 寄出)" />
          </CheckboxGroup>
        </Field>
        <Field>
          <FieldLabel>站內通知</FieldLabel>
          <CheckboxGroup>
            <Checkbox defaultChecked={defaults.inApp.includes('assigned')} label="有人指派議題給我" />
            <Checkbox defaultChecked={defaults.inApp.includes('mention')} label="有人在留言裡 @ 提及我" />
            <Checkbox defaultChecked={defaults.inApp.includes('status')} label="我追蹤的議題狀態改變" />
          </CheckboxGroup>
        </Field>
      </Columns>
    </section>
  )
}

/**
 * 設定頁主區(寬)+ 右側面板(窄),同一張通知規則卡片:
 * 主區的卡片寬於門檻 → Email / 站內兩組並排;面板 360 寬 → 同一張卡片自動上下排,中間的間距同一個 loose。
 * 量測:scripts/gates/browser/header-content-sides-invariant.mjs 並排段(每一個實例在門檻兩側各量一次,含對照組)。
 */
export const SettingsPageAndPanel: Story = {
  name: '設定頁與右側面板:同一張卡片,寬了並排、窄了上下排',
  parameters: {
    docs: { description: { story: '設定頁主區夠寬:通知規則卡片裡 Email 通知與站內通知兩組並排、等寬。右側「專案通知」面板只有 360 寬:同一張卡片放不下兩塊各 240,自動改上下排,每組整條寬。把面板拖寬或縮放視窗,可以看到它在那一區寬到門檻時換回並排 —— 判斷看那一區自己多寬,不看整個螢幕。' } },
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
              actions={<Button size="sm" onClick={() => setAsideOpen(true)}>專案通知</Button>}
            />
          }
          aside={
            <AppShellAside title="專案通知:結帳流程改版" contentType="project-notifications" widthRange={PROJECT_PANEL_WIDTH}>
              <WidthContainer maxWidth={SETTINGS_MAX_WIDTH} data-layout-body="fill">
                <NotificationRulesCard id="project-rules" title="這個專案的通知規則" defaults={{ email: ['assigned'], inApp: ['assigned', 'mention', 'status'] }} />
              </WidthContainer>
            </AppShellAside>
          }
          asideOpen={asideOpen}
          onAsideOpenChange={setAsideOpen}
        >
          <WidthContainer maxWidth={SETTINGS_MAX_WIDTH} data-layout-body="fill">
            <NotificationRulesCard id="workspace-rules" title="通知規則" defaults={{ email: ['assigned', 'comment', 'digest'], inApp: ['assigned', 'mention'] }} />
          </WidthContainer>
        </AppShell>
      </SidebarProvider>
    )
  },
}
