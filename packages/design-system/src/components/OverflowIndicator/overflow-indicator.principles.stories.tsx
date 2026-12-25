import type { Meta, StoryObj } from '@storybook/react-vite'
import { DocText, TutorialPage, UsageSection, TutorialList, StoryLink } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Internal/OverflowIndicator/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <DocText>標籤或頭像放不下時，用 <code>+N</code> 告訴讀者還有幾項。滑過或聚焦數字就能查看收起的內容。</DocText>
        <TutorialList>
          <li>Combobox 和 PeoplePicker 會依欄寬自動收起多餘項目，不必自己算要顯示幾項。</li>
          <li><StoryLink kind="Design System/Internal/OverflowIndicator/展示" name="人員頭像疊合與 +N">審查名單</StoryLink>六人中若顯示三人，就寫「+3」，預覽只列其餘三人。</li>
          <li>計數外形和高度跟著前面的內容，標籤後接標籤形，頭像後接圓形。各尺寸見<StoryLink kind="Design System/Internal/OverflowIndicator/設計規格" name="尺寸對照表">尺寸對照表</StoryLink>。</li>
        </TutorialList>
      </UsageSection>

      <UsageSection kind="whenNot">
        <DocText>分頁或篩選條件放不下時，用橫向捲動，不收成 <code>+N</code>。需要直接跳到某一項時，在尾端加一顆按鈕，點開列出全部選項。</DocText>
      </UsageSection>

      <UsageSection kind="siblings">
        <DocText>少量項目可以一次預覽。數量未定，或讀者需要逐項瀏覽時，用 ScrollArea。</DocText>
      </UsageSection>
    </TutorialPage>
  ),
}
