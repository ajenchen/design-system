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
          <li><StoryLink kind="Design System/Internal/OverflowIndicator/展示" name="Combobox 標籤溢出">任務標籤</StoryLink>和 PeoplePicker 皆依欄寬自動收起多餘項目。</li>
          <li><StoryLink kind="Design System/Internal/OverflowIndicator/展示" name="人員頭像疊合與 +N">審查名單</StoryLink>六人中若顯示三人，就寫「+3」，預覽只列其餘三人。</li>
          <li>計數外形跟著內容。標籤後接標籤形，<StoryLink kind="Design System/Internal/OverflowIndicator/展示" name="DataTable 人員欄位">人員欄位</StoryLink>用與頭像同高的圓形。</li>
        </TutorialList>
      </UsageSection>

      <UsageSection kind="whenNot">
        <DocText>需要從收起的分頁或篩選條件中選一項時，用可點開的「更多」選單，讓鍵盤使用者也能操作。</DocText>
      </UsageSection>

      <UsageSection kind="siblings">
        <DocText>少量項目可以一次預覽。數量未定，或讀者需要逐項瀏覽時，用 ScrollArea。</DocText>
      </UsageSection>
    </TutorialPage>
  ),
}
