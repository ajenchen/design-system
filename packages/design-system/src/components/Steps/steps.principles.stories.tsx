import type { Meta, StoryObj } from '@storybook/react-vite'
import { Steps } from './steps'
import { DocText, TutorialPage, UsageSection, TutorialList, StoryLink } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta<typeof Steps> = {
  title: 'Design System/Components/Steps/設計原則',
  component: Steps,
  parameters: { layout: 'padded' },
}
export default meta

type Story = StoryObj<typeof Steps>

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <DocText>流程有明確起點、終點和目前位置時使用。標題要能辨認步驟，有額外準備事項才補說明，見<StoryLink kind="Design System/Components/Steps/設計規格" name="尺寸對照表">商家開通範例</StoryLink>。</DocText>
        <TutorialList>
          <li>
            <StoryLink kind="Design System/Components/Steps/展示" name="預設">申請帳號</StoryLink>要先填完聯絡資料，才能繼續設定帳號。
          </li>
          <li>
            <StoryLink kind="Design System/Components/Steps/展示" name="非線性">建立廣告活動</StoryLink>可直接跳到預算。略過的工作仍未完成，只有已完成的步驟連到下一步的線會變藍。
          </li>
          <li>
            <StoryLink kind="Design System/Components/Steps/設計規格" name="狀態行為">結帳</StoryLink>不超過五步，每步的內容又放在步驟條外，可以橫向排列。手機上、超過五步，或要在步驟下方展開內容時，用垂直排列。
          </li>
          <li>物流追蹤只能查看進度，設成唯讀後每一步都不能點。</li>
          <li>
            <StoryLink kind="Design System/Components/Steps/設計規格" name="狀態行為">付款失敗</StoryLink>或資料被退回時，只把那一步標成錯誤，其他步驟的完成紀錄留著。
          </li>
        </TutorialList>
      </UsageSection>

      <UsageSection kind="whenNot">
        <TutorialList>
          <li>步數未定或超過七步，考慮改用進度條搭配計數。</li>
          <li>步驟下還有子步驟，改用 TreeView 保留層級。</li>
        </TutorialList>
      </UsageSection>

      <UsageSection kind="siblings">
        <TutorialList>
          <li>在同一個對象底下的平行內容之間切換用 Tabs，單純選值用 SegmentedControl 或 Select。</li>
          <li>讀者可以自行開合的安裝指南用 Accordion。即使標題有編號，也沒有需要追蹤的目前步驟。</li>
        </TutorialList>
      </UsageSection>
    </TutorialPage>
  ),
}
