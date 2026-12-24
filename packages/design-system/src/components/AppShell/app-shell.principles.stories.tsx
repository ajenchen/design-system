import type { Meta, StoryObj } from '@storybook/react-vite'
import { DocText, StoryLink, TutorialList, TutorialPage, UsageSection } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/AppShell/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <DocText>多頁共用導覽時，依<StoryLink kind="Design System/Components/AppShell/設計規格" name="兩種布局模式對照圖">頁首工具的用途</StoryLink>選版面。視窗變窄時收合側欄，保持品牌與帳號入口各一個。</DocText>
        <TutorialList>
          <li>只操作當前頁面，例如篩選議題，用<StoryLink kind="Design System/Components/AppShell/展示" name="主側欄佈局 — Linear 式議題追蹤">主側欄</StoryLink>。品牌在側欄頂部，帳號在底部。</li>
          <li>需要全站搜尋或通知，用<StoryLink kind="Design System/Components/AppShell/展示" name="主標頭佈局 — 全域+本地兩層">主標頭</StoryLink>。品牌靠左、帳號靠右，頁面工具列留在主內容上方。</li>
        </TutorialList>
      </UsageSection>
      <UsageSection kind="whenNot">
        <DocText>登入頁、產品介紹和全螢幕閱讀不需要常駐導覽。嵌入其他頁面的小工具也沿用外層版面。</DocText>
      </UsageSection>
      <UsageSection kind="siblings">
        <DocText>只需列出導覽選項時用 Sidebar。還要安排主內容和詳情面板時，先在<StoryLink kind="Design System/Components/AppShell/設計規格" name="狀態行為">四區版面</StoryLink>試最窄的桌面寬度，確認放得下收合後的側欄、主內容與詳情面板。</DocText>
        <TutorialList>
          <li><StoryLink kind="Design System/Components/AppShell/展示" name="主側欄佈局 — Linear 式議題追蹤">議題清單</StoryLink>用 SidebarProvider 包住整個外框。主內容自行留白，外框不再加內距。</li>
          <li>開著時還要操作清單、連續看好幾筆，用右側面板。看完或改完就關、期間不碰清單，用 Sheet。</li>
          <li>詳情面板的標題只放一行，說明放進內文。分頁和右側操作分別用 <code>tabsSlot</code> 與 <code>actions</code>，在<StoryLink kind="Design System/Components/AppShell/展示" name="主側欄佈局 — Linear 式議題追蹤">議題清單</StoryLink>打開「右側面板放分頁和留言」就看得到。</li>
        </TutorialList>
      </UsageSection>
    </TutorialPage>
  ),
}
