import type { Meta, StoryObj } from '@storybook/react-vite'
import { RadioGroup, RadioGroupItem } from './radio-group'
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/RadioGroup/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

const TutorialRule = createTutorialRule({ examples: true, examplesClassName: 'max-w-md' })

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <TutorialList>
          <li>需要比較 2 至 5 個選項再選一項時，將說明放在<StoryLink kind="Design System/Components/RadioGroup/展示" name="直式群組">每個選項下方</StoryLink>。各項依同一順序列出費用和時程，方便比較。</li>
          <li>名稱簡短、無須附註時，可以像<StoryLink kind="Design System/Components/RadioGroup/展示" name="水平排列">外觀主題</StoryLink>一樣並排。</li>
        </TutorialList>
      </UsageSection>
      <UsageSection kind="whenNot">
        <TutorialList>
          <li>使用者已知道要找哪個名稱、選項超過五個或空間有限，用 Select。選項多時可開啟搜尋。</li>
          <li>在工具列快速切換檢視方式，用 SegmentedControl。</li>
        </TutorialList>
      </UsageSection>
      <UsageSection kind="siblings">
        <TutorialList>
          <li>通知可以同時寄到信箱和手機，用 Checkbox 讓人分別勾選。</li>
          <li>只問是否開啟通知，且切換後立即生效，用 Switch。</li>
        </TutorialList>
      </UsageSection>
    </TutorialPage>
  ),
}

export const MustBeInGroupRule: Story = {
  name: '單選按鈕不可單獨使用',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="需要明確答覆時，列出兩種選擇"
        note="讓出席與缺席都能被記錄。初始不預選，才能區分「尚未回覆」和「不出席」。若只需要勾選同意條款，用一個 Checkbox。"
      >
        <RadioGroup aria-label="是否出席年度會議" required>
          <RadioGroupItem value="yes" label="我會出席年度會議" />
          <RadioGroupItem value="no" label="我不出席" />
        </RadioGroup>
      </TutorialRule>
    </TutorialPage>
  ),
}
