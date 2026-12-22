import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Steps, StepItem, StepLabel, StepDescription } from './steps'
import { ExampleCaption, ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'
import { DocText, TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta<typeof Steps> = {
  title: 'Design System/Components/Steps/設計原則',
  component: Steps,
  parameters: { layout: 'padded' },
}
export default meta

type Story = StoryObj<typeof Steps>

const TutorialRule = createTutorialRule({ examples: true })

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <DocText>流程有明確起點、終點和目前位置時使用。標題要能辨認步驟，有額外準備事項才補說明，見<StoryLink kind="Design System/Components/Steps/設計規格" name="指示點與標題對齊">商家開通範例</StoryLink>。</DocText>
        <TutorialList>
          <li>
            <StoryLink kind="Design System/Components/Steps/展示" name="預設">申請帳號</StoryLink>要先填完聯絡資料，才能繼續設定帳號。
          </li>
          <li>
            <StoryLink kind="Design System/Components/Steps/展示" name="非線性">建立廣告活動</StoryLink>可直接跳到預算。略過的工作仍未完成，只有已完成的步驟連到下一步的線會變藍。
          </li>
          <li>
            <StoryLink kind="Design System/Components/Steps/展示" name="水平">結帳</StoryLink>時橫向顯示整段進度，方便回頭核對寄送地址。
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

export const ParentControlled: Story = {
  name: '付款失敗時保留哪些進度？',
  render: function PaymentProgress() {
    const [value, setValue] = React.useState('payment')
    return (
      <TutorialPage>
        <TutorialRule
          title="回頭核對時保留先前的進度"
          note="付款失敗時保留已完成的資料。只有修改後需要重新驗證，才移除該步驟的完成紀錄。"
        >
          <ExampleGroup className="w-full max-w-[360px]">
            <Steps
              aria-label="申請流程進度"
              value={value}
              onValueChange={setValue}
              completedValues={['info', 'review']}
              errorValues={['payment']}
            >
              <StepItem value="info">
                <StepLabel>基本資料</StepLabel>
              </StepItem>
              <StepItem value="review">
                <StepLabel>確認資料</StepLabel>
              </StepItem>
              <StepItem value="payment">
                <StepLabel>付款</StepLabel>
                <StepDescription>信用卡授權失敗，請確認卡號與有效期限。</StepDescription>
              </StepItem>
              <StepItem value="done">
                <StepLabel>完成</StepLabel>
              </StepItem>
            </Steps>
            <ExampleCaption>點「基本資料」再回到「付款」。外環跟著目前位置移動，勾號和錯誤標記留在原本的步驟。</ExampleCaption>
          </ExampleGroup>
        </TutorialRule>
      </TutorialPage>
    )
  },
}
