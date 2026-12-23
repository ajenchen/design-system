import type { Meta, StoryObj } from '@storybook/react-vite'
import { DocText, TutorialPage, UsageSection, TutorialList, StoryLink } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Internal/Notice/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <DocText>維護 Alert 或 Toast 時，讓 Notice 統一排列圖示、標題、說明與操作。標題只寫結果，原因、期限和補救方式放在可換行的說明。</DocText>
        <DocText><StoryLink kind="Design System/Internal/Notice/展示" name="重發成員邀請">重發邀請</StoryLink>會再寄一封信，關閉只收起提醒。兩個按鈕並列時，分隔線會自動出現。</DocText>
      </UsageSection>
      <UsageSection kind="whenNot">
        <DocText>產品頁面直接選用通知元件。Notice 只負責內容排版，沒有計時、移除或自動朗讀的行為。</DocText>
      </UsageSection>
      <UsageSection kind="siblings">
        <TutorialList>
          <li>等使用者處理的問題，用 <StoryLink kind="Design System/Components/Alert/設計原則" name="使用指引">Alert 說明扣款失敗的原因</StoryLink>。</li>
          <li>只需回報一次的結果，用 <StoryLink kind="Design System/Components/Toast/展示" name="點擊觸發通知">Toast 短暫顯示</StoryLink>。</li>
        </TutorialList>
      </UsageSection>
    </TutorialPage>
  ),
}
