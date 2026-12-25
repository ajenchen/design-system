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
          <li>可以複選，用 Checkbox。只能選一項，用 RadioGroup 搭配 RadioGroupItem。兩者的選項排版相同。</li>
          <li>檔案權限的說明要讀完，審核人名單的職稱只用來認人，排法不同，見<StoryLink kind="Design System/Internal/SelectionControl/展示" name="說明要讀完，還是只用來認人">兩種說明的對照</StoryLink>。</li>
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
