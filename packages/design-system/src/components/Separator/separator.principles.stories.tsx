// @benchmark-unverified-blanket: file-level retraction per M22 (d) — claims herein not individually URL-cited; treat as unverified visual/usage rumor unless retrofit per-claim. Hook escape preserved.
import type { Meta, StoryObj } from '@storybook/react-vite'
import { TutorialPage, UsageSection, TutorialList, StoryLink } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/Separator/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj


export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <p>閱讀內容時，哪裡需要停一下？上下兩組設定之間用<StoryLink kind="Design System/Components/Separator/展示" name="水平">水平線</StoryLink>。同一列的作者、頁數和檔案大小之間用<StoryLink kind="Design System/Components/Separator/展示" name="垂直">垂直線</StoryLink>。</p>
      </UsageSection>
      <UsageSection kind="whenNot">
        <p>對話框的標題列、卡片的輪廓都由元件自己畫。MenuGroup 和 SidebarGroup 也會自動分隔相鄰群組，再加一條線就會重複。</p>
      </UsageSection>
      <UsageSection kind="siblings">
        <TutorialList>
          <li>工具列裡的按鈕要分組，用 ButtonGroup 搭配 ButtonDivider，線的長度會跟著按鈕高度調整。</li>
          <li>選單項目之間要手動分隔，用 DropdownMenuSeparator。</li>
        </TutorialList>
      </UsageSection>
    </TutorialPage>
  ),
}

export const DecorativeSemanticRule: Story = {
  name: '何時讓螢幕閱讀器讀出分隔線',
  render: () => (
    <TutorialPage>
      <p>試著把兩邊的內容連著念。少了停頓，還聽得出來它們屬於哪一組嗎？</p>
      <TutorialList>
        <li>「12 頁，2.4 MB」仍在描述同一份文件。保留預設值，讓螢幕閱讀器略過分隔線。</li>
        <li>從個人資料切換到團隊資訊時，設 <code>decorative=&#123;false&#125;</code>，讓螢幕閱讀器能辨識<StoryLink kind="Design System/Components/Separator/展示" name="在 DescriptionList 區塊之間">兩個區段的分界</StoryLink>。</li>
      </TutorialList>
    </TutorialPage>
  ),
}
