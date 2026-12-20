import type { Meta, StoryObj } from '@storybook/react-vite'
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Internal/SelectionControl/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

const TutorialRule = createTutorialRule()

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <TutorialList>
          <li><StoryLink kind="Design System/Internal/SelectionControl/展示" name="通知偏好">通知類型</StoryLink>可以複選，用 Checkbox。</li>
          <li><StoryLink kind="Design System/Internal/SelectionControl/展示" name="方案選擇">付款週期</StoryLink>只能選一項，用 RadioGroup 搭配 RadioGroupItem。</li>
        </TutorialList>
      </UsageSection>
      <UsageSection kind="whenNot">
        <TutorialList>
          <li>產品頁面不要直接使用 SelectionItem。它只負責排版，無法單獨提供勾選狀態、鍵盤操作或表單值。</li>
        </TutorialList>
      </UsageSection>
      <UsageSection kind="siblings">
        <TutorialList>
          <li>說明只適用於單一選項時，放在該選項下方。整組共用的標題、提示與錯誤訊息交給 Field。</li>
        </TutorialList>
      </UsageSection>
    </TutorialPage>
  ),
}

export const CompositionRules: Story = {
  name: '組合規則',
  render: () => (
    <TutorialPage>
      <TutorialRule title="圖示辨認類別，頭像辨認人物">
        <p>在選項的 <code>icon</code> 和 <code>avatar</code> 中擇一。像<StoryLink kind="Design System/Internal/SelectionControl/展示" name="前綴圖示">檔案權限</StoryLink>可配圖示，<StoryLink kind="Design System/Internal/SelectionControl/展示" name="前綴頭像">審核人名單</StoryLink>可配頭像。</p>
      </TutorialRule>
      <TutorialRule title="說明要讀完，還是用來快速找人？">
        <p>權限範圍、費用等完整句子沿用預設排版並允許換行。職稱、信箱等辨認身分的短資料可設 <code>readingMode="scanning"</code>。</p>
      </TutorialRule>
    </TutorialPage>
  ),
}
