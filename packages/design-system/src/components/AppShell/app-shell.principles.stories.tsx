import type { Meta, StoryObj } from '@storybook/react-vite'
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/AppShell/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

// 規則的內容是一段文字 / 清單(不是範例區),不給 caption
const TutorialRule = createTutorialRule()

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <p>不同頁面需要共用導覽時，用 AppShell 保留側欄和工作區。試著從<StoryLink kind="Design System/Components/AppShell/展示" name="主側欄佈局 + 頁面分頁">議題清單</StoryLink>切換分頁，再打開一筆詳情。</p>
      </UsageSection>
      <UsageSection kind="whenNot">
        <p>登入頁、產品介紹和全螢幕閱讀不需要常駐導覽。嵌入其他頁面的小工具也沿用外層版面。</p>
      </UsageSection>
      <UsageSection kind="siblings">
        <p>只需要導覽選項時用 Sidebar。需要安排導覽、主內容和詳情面板的空間時，用 AppShell。先看<StoryLink kind="Design System/Components/AppShell/設計原則" name="佈局模式怎麼選">兩種版面怎麼選</StoryLink>。</p>
      </UsageSection>
    </TutorialPage>
  ),
}

export const CompositionRules: Story = {
  name: '組合規則',
  render: () => (
    <TutorialPage>
      <TutorialRule title="每頁共用一個外框">
        <TutorialList>
          <li>將 SidebarProvider 放在 AppShell 外層。側欄使用可收合的 Sidebar，頁首使用 ChromeHeader 或相同的標頭結構。</li>
          <li>主內容的留白由頁面、清單或卡片決定，外框不重複加內距。</li>
        </TutorialList>
      </TutorialRule>
      <TutorialRule title="預留詳情面板的空間">
        <TutorialList>
          <li>用最窄的桌面寬度測試。主內容最小寬、側欄細列和詳情最小寬相加，應能放得下。可在<StoryLink kind="Design System/Components/AppShell/設計規格" name="狀態行為">四區版面</StoryLink>調整寬度。</li>
          <li>標題只放一行文字，說明放進內文。分頁和右側操作分別用 <code>tabsSlot</code> 和 <code>actions</code>，見<StoryLink kind="Design System/Components/AppShell/展示" name="右側面板標頭分頁:議題詳情 / 活動 / 附件">議題詳情面板</StoryLink>。</li>
        </TutorialList>
      </TutorialRule>
    </TutorialPage>
  ),
}

export const LayoutModeRule: Story = {
  name: '佈局模式怎麼選',
  render: () => (
    <TutorialPage>
      <TutorialRule title="最上面一列的操作，換頁後還需要嗎？">
        <TutorialList>
          <li>只操作目前這一頁，例如篩選議題，用<StoryLink kind="Design System/Components/AppShell/展示" name="主側欄佈局 — Linear 式議題追蹤">主側欄版面</StoryLink>（<code>primary-sidebar</code>）。品牌放在側欄頂部，帳號選單放底部。</li>
          <li>需要全站搜尋、通知等跨頁操作，用<StoryLink kind="Design System/Components/AppShell/展示" name="主標頭佈局 — 全域+本地兩層">主標頭版面</StoryLink>（<code>primary-header</code>）。全站標頭左側放品牌、右側放帳號，頁面工具列仍在主內容上方。</li>
        </TutorialList>
        <p>啟動時就選好版面。視窗變窄時讓側欄收合，保留單一品牌和帳號入口。<StoryLink kind="Design System/Components/AppShell/設計規格" name="兩種布局模式對照圖">對照兩種版面</StoryLink></p>
      </TutorialRule>
    </TutorialPage>
  ),
}
