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
          <li>在數字的名稱旁補充怎麼計算，例如「本月 API 呼叫次數」旁寫「只計入成功的呼叫」，讓數字一眼就能讀完。</li>
          <li><StoryLink kind="Design System/Components/InfoTooltip/展示" name="區塊標題旁">帳單標題旁的 ⓘ</StoryLink>可以補充結算日。寄給誰會影響決定，直接寫在開關下方。</li>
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
          <li>欄位標籤已支援 <StoryLink kind="Design System/Components/Field/展示" name="標籤旁的說明圖示">說明圖示</StoryLink>，不用另加圖示。</li>
          <li>旁邊是按鈕或連結時，直接幫它加 <StoryLink kind="Design System/Components/Tooltip/設計原則" name="使用指引">Tooltip</StoryLink>。旁邊只有文字時，才加 ⓘ。按下圖示要做事時，用 Button 的 <code>iconOnly</code>。</li>
          <li>滑過要先看名片或摘要，用 HoverCard，裡面的連結只有滑鼠按得到。連結一定要能操作時，用按一下才打開的 Popover。</li>
        </TutorialList>
      </UsageSection>
    </TutorialPage>
  ),
}
