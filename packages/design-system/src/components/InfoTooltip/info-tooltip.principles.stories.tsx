import type { Meta, StoryObj } from '@storybook/react-vite'
import { TutorialPage, UsageSection, TutorialList, StoryLink } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/InfoTooltip/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <TutorialList>
          <li>在<StoryLink kind="Design System/Components/InfoTooltip/展示" name="數值標籤旁">用量旁解釋計算方式</StoryLink>，或在<StoryLink kind="Design System/Components/InfoTooltip/展示" name="區塊標題旁">帳單標題旁補充結算日</StoryLink>。</li>
          <li><StoryLink kind="Design System/Components/InfoTooltip/展示" name="設定區塊標題旁">設定群組</StoryLink>可以把還原方式放在 ⓘ，把「多久後封存」留在開關旁。</li>
        </TutorialList>
      </UsageSection>

      <UsageSection kind="whenNot">
        <TutorialList>
          <li>不看就會填錯的條件，直接寫在欄位下方。說明超過一句時，改用頁面文字。</li>
          <li>可點擊的列裡不要再放 ⓘ，以免在按鈕裡放另一個按鈕。</li>
        </TutorialList>
      </UsageSection>

      <UsageSection kind="siblings">
        <TutorialList>
          <li>欄位標籤已支援 <StoryLink kind="Design System/Components/Field/展示" name="標籤旁的說明圖示">FieldLabel info</StoryLink>，不用另加圖示。</li>
          <li>現有控制項只需要補充提示時，用 Tooltip。按下圖示要開啟說明文件時，用 Button 的 <code>iconOnly</code>。</li>
          <li>滑過要預覽內容並提供連結時，用 HoverCard。</li>
        </TutorialList>
      </UsageSection>
    </TutorialPage>
  ),
}
