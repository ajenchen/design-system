// @story-baseline: packages/design-system/src/components/WidthContainer/width-container.stories.tsx#SettingsPage (AppShell 主側欄佈局 + WidthContainer)
// @story-baseline: packages/design-system/src/components/AppShell/app-shell.stories.tsx#AsideFooterComposer (右側面板)
import type { Meta, StoryObj } from '@storybook/react-vite'
import * as React from 'react'
import { Columns } from './columns'
import { WidthContainer } from '@/design-system/components/WidthContainer/width-container'
import { AppShell, AppShellAside } from '@/design-system/components/AppShell/app-shell'
import { AcmeSidebar, PageHeader, navLabel } from '@/design-system/components/AppShell/_demo-helpers'
import { SidebarProvider } from '@/design-system/components/Sidebar/sidebar'
import { Field, FieldLabel } from '@/design-system/components/Field/field'
import { useFormValidation } from '@/design-system/components/Field/use-form-validation'
import { Checkbox } from '@/design-system/components/Checkbox/checkbox'
import { CheckboxGroup } from '@/design-system/components/Checkbox/checkbox-group'
import { Button } from '@/design-system/components/Button/button'
import { Toaster, toast } from '@/design-system/components/Toast/toast'
import { SaveButtons } from '@/design-system/stories-helpers/scene/save-buttons'

const meta: Meta<typeof Columns> = {
  title: 'Design System/Components/Columns/展示',
  tags: ['autodocs'],
  component: Columns,
  parameters: {
    layout: 'fullscreen',
    docs: { description: { component: '兩組獨立的內容要並排時，用 Columns。它依容器的可用寬度切換成一欄。只供閱讀的一筆資料要分欄時，改用 DescriptionList。' } },
  },
}
export default meta
type Story = StoryObj<typeof Columns>

// 同一個產品的表單 / 設定內容共用一個最大寬(產品自己的常數;width-container.spec.md「版面規則」)
const SETTINGS_MAX_WIDTH = 640
// 右側面板的寬度設定(app-shell.spec.md「四區與寬度設定」);拖到最寬時面板裡的卡片也放得下兩塊並排
const PROJECT_PANEL_WIDTH = { min: 320, initial: 360, max: 640 }
const MAIN_MIN_WIDTH = 600

const NOTIFICATION_RULES = {
  email: [
    { value: 'assigned', label: '有人指派議題給我' },
    { value: 'comment', label: '有人在我負責的議題留言' },
    { value: 'digest', label: '每週摘要(週一 09:00 寄出)' },
  ],
  inApp: [
    { value: 'assigned', label: '有人指派議題給我' },
    { value: 'mention', label: '有人在留言裡 @ 提及我' },
    { value: 'status', label: '我追蹤的議題狀態改變' },
  ],
}
type NotificationChannel = keyof typeof NOTIFICATION_RULES

/**
 * 通知規則卡片:Email 通知 / 站內通知兩組勾選,用 Columns 並排(放不下時上下排)。
 * 勾選框要按「儲存」才生效(checkbox.spec.md「何時用 Checkbox」:通知類型按儲存才套用),所以卡片就是一張表單、按鈕列在最後。
 * 卡片四邊有框 = 一整塊,根部宣告邊緣 bounded,外面的 WidthContainer(data-layout-body)自己給頂 / 底 loose
 * (layoutSpace.spec.md 規則 4「容器自己判」;實作只住 layoutSpace.css,這裡不寫上下內距的值)。
 */
function NotificationRulesCard({ id, title, defaults }: { id: string; title: string; defaults: Record<NotificationChannel, string[]> }) {
  const form = useFormValidation({
    initialValues: defaults,
    intent: 'update',
    onSubmit: () => { toast({ variant: 'success', title: `「${title}」已儲存` }) },
  })
  // 勾選的值照選項順序存:取消再勾回來 = 沒改過
  const toggle = (channel: NotificationChannel, value: string, on: boolean) =>
    form.setFieldValue(channel, NOTIFICATION_RULES[channel].map((rule) => rule.value).filter((v) => (v === value ? on : form.values[channel].includes(v))))
  const checkboxes = (channel: NotificationChannel) => (
    <CheckboxGroup>
      {NOTIFICATION_RULES[channel].map(({ value, label }) => (
        <Checkbox key={value} label={label} checked={form.values[channel].includes(value)} onCheckedChange={(c) => toggle(channel, value, c === true)} />
      ))}
    </CheckboxGroup>
  )
  return (
    <form aria-labelledby={id} onSubmit={form.handleSubmit} data-layout-region="bounded" className="flex flex-col gap-[var(--layout-space-tight)] rounded-md border border-border bg-surface px-[var(--layout-space-loose)] pt-[var(--layout-space-tight)] pb-[var(--layout-space-loose)]">
      <h2 id={id} className="text-h6 font-medium text-foreground">{title}</h2>
      <div>
        <Columns>
          <Field>
            <FieldLabel>Email 通知</FieldLabel>
            {checkboxes('email')}
          </Field>
          <Field>
            <FieldLabel>站內通知</FieldLabel>
            {checkboxes('inApp')}
          </Field>
        </Columns>
        <SaveButtons form={form} />
      </div>
    </form>
  )
}

/**
 * 設定頁主區(寬)+ 右側面板(窄),同一張通知規則卡片:
 * 主區的卡片寬於門檻 → Email / 站內兩組並排;面板 360 寬 → 同一張卡片自動上下排,中間的間距同一個 loose。
 * 量測:scripts/gates/browser/header-content-sides-invariant.mjs 並排段(每一個實例在門檻兩側各量一次,含對照組)。
 */
export const SettingsPageAndPanel: Story = {
  name: '通知設定隨面板寬度換欄',
  parameters: {
    docs: { description: { story: '比較主區與「專案通知」的兩組勾選項。拖寬右側面板，觀察電子郵件與站內通知何時能並排。勾選後按「儲存」才會生效。' } },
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
              // 面板開關:開著時鈕有按下的樣子、再按一次收起(button.spec.md「pressed(toggle)」的面板開關;同 FileViewer 詳細資訊鈕)
              actions={<Button size="sm" pressed={asideOpen} onClick={() => setAsideOpen((open) => !open)}>專案通知</Button>}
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
        <Toaster />
      </SidebarProvider>
    )
  },
}
