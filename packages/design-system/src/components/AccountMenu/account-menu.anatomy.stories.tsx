// @anatomy-rationale: ColorMatrix + SizeMatrix N/A — AccountMenu 是固定的
// chrome identity composite，沒有 color / size variant；trigger avatar 依
// header-canonical.spec.md 固定 24px，選單色彩、尺寸與互動狀態由 DropdownMenu
// canonical 擁有。本檔保留 Overview / Inspector / StateBehavior / Accessibility。
// @story-baseline: packages/design-system/src/components/AccountMenu/account-menu.stories.tsx#GlobalHeaderEntry
import type { Meta, StoryObj } from '@storybook/react-vite'
import { AccountMenu } from './account-menu'
import { demoPersonPhoto } from '@/design-system/stories-helpers/scene/person-card'
import { fn } from 'storybook/test'
import { H3, Desc, Td, Th } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ScrollArea, ScrollBar } from '@/design-system/components/ScrollArea/scroll-area'

const meta: Meta<typeof AccountMenu> = {
  title: 'Design System/Components/AccountMenu/設計規格',
  component: AccountMenu,
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj<typeof AccountMenu>


const DEMO_USER = {
  name: 'Alan Chen',
  avatar: { src: demoPersonPhoto('Alan Chen', 48), color: 'blue' as const },
}

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <div className="flex flex-col gap-8 max-w-3xl">
      <section>
        <H3>帳號入口</H3>
        <Desc>頭像按鈕固定為 24px，選單預設與按鈕右緣對齊。開啟後先顯示 user.name。</Desc>
        <AccountMenu
          user={DEMO_USER}
          onViewProfile={fn().mockName('個人資料')}
          onOpenSettings={fn().mockName('設定')}
          onSignOut={fn().mockName('登出')}
        />
      </section>

      <section>
        <H3>固定結構</H3>
        <ScrollArea>
          <table className="text-caption border-collapse">
            <thead><tr><Th>部位</Th><Th>設定</Th><Th>作用</Th></tr></thead>
            <tbody>
              <tr><Td>頭像</Td><Td mono>user.avatar.status</Td><Td>有值時顯示狀態點，讀屏名稱附上狀態。</Td></tr>
              <tr><Td>姓名</Td><Td mono>DropdownMenuLabel</Td><Td>標示登入者，無法聚焦。</Td></tr>
              <tr><Td>預設動作</Td><Td mono>DropdownMenuGroup</Td><Td>個人資料與設定同組，登出獨立一組。</Td></tr>
              <tr><Td>自訂動作</Td><Td mono>children</Td><Td>取代預設動作，保留姓名。</Td></tr>
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </section>
    </div>
  ),
}

export const Inspector: Story = {
  name: '元件檢閱器',
  args: {
    user: DEMO_USER,
    align: 'end',
    triggerAriaLabel: '帳號與設定',
    onViewProfile: fn(),
    onOpenSettings: fn(),
    onSignOut: fn(),
  },
  argTypes: {
    align: { name: '選單對齊', control: 'inline-radio', options: ['start', 'center', 'end'] },
    triggerAriaLabel: { control: 'text' },
    defaultOpen: { control: false },
    children: { control: false },
  },
  render: args => (
    // items-start:容器只示範放置,不得成為 anchor 幾何的一部分(flex 預設 stretch 曾把
    // trigger 撐成 96px 高,選單因此離 avatar 44px;根因層已在 account-menu.tsx 把寬高鎖成頭像尺寸 CHROME_HEADER_AVATAR_PX)
    // 檢閱時要在兩側留出空間。靠右時，浮層避開視窗邊界會把 start 和 center 推到同一處。
    <div className="flex min-h-32 items-start justify-center rounded-md border border-dashed border-divider p-4">
      <AccountMenu {...args} />
    </div>
  ),
}

export const StateBehavior: Story = {
  name: '狀態行為',
  render: () => (
    // 標題 → 清單 = tight(純文字 / 清單的內容之間是 tight,A4;原本寫死 space-y-4 = 16、不跟密度)
    <div className="max-w-3xl space-y-[var(--layout-space-tight)] text-body">
      <h3 className="text-h5">開合與動作</h3>
      <ul className="list-disc space-y-2 pl-5 text-fg-secondary">
        <li><code>defaultOpen</code> 只設定初始狀態。由外部控制時搭配 <code>open</code> 和 <code>onOpenChange</code>。</li>
        <li>選取個人資料、設定或登出，分別執行 <code>onViewProfile</code>、<code>onOpenSettings</code> 或 <code>onSignOut</code>，隨後關閉選單。</li>
      </ul>
    </div>
  ),
}

export const Accessibility: Story = {
  name: '無障礙與鍵盤',
  render: () => (
    // 標題 → 清單 = tight(同上)
    <div className="max-w-3xl space-y-[var(--layout-space-tight)] text-body text-fg-secondary">
      <h3 className="text-h5 text-foreground">鍵盤操作與讀屏名稱</h3>
      <ul className="list-disc space-y-2 pl-5">
        <li>頭像按鈕預設讀作「帳號與設定」，可用 <code>triggerAriaLabel</code> 修改。</li>
        <li>按 Enter、空白鍵或向下鍵開啟。開啟時頭像暫時退出 Tab 順序。</li>
        <li>方向鍵逐項移動，也可輸入文字定位。焦點略過姓名，落在 <code>menuitem</code>。按 Esc 關閉並回到頭像。</li>
      </ul>
    </div>
  ),
}
