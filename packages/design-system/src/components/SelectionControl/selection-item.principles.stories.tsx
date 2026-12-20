import type { Meta, StoryObj } from '@storybook/react-vite'
import { TutorialPage, UsageSection, TutorialList, StoryLink } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Internal/SelectionControl/設計原則',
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
          <li><StoryLink kind="Design System/Internal/SelectionControl/展示" name="前綴圖示">檔案權限</StoryLink>可以複選，用 Checkbox。圖示可區分類別，權限範圍或費用等說明要能換行讀完。</li>
          <li><StoryLink kind="Design System/Internal/SelectionControl/展示" name="方案選擇">付款週期</StoryLink>只能選一項，用 RadioGroup 搭配 RadioGroupItem。</li>
          <li><StoryLink kind="Design System/Internal/SelectionControl/展示" name="前綴頭像">審核人名單</StoryLink>用頭像辨認人物，不再搭配圖示。職稱、信箱等短資料可用 <code>readingMode="scanning"</code>。</li>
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
