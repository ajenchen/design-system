import type { Meta, StoryObj } from '@storybook/react-vite'
import { TutorialPage, UsageSection, TutorialList, StoryLink } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/Switch/設計原則',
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
          <li>藍牙、自動儲存等設定只有開和關，切換後立即生效。</li>
          <li>點<StoryLink kind="Design System/Components/Switch/展示" name="搭配標籤">通知設定的標籤</StoryLink>也能切換。關閉總開關後，子項變淡，仍可從顏色和圓鈕位置看出恢復後的設定。</li>
          <li>由管理員代為設定時用<StoryLink kind="Design System/Components/Switch/設計規格" name="狀態行為">唯讀</StoryLink>，保留開關原色，並寫明誰能變更。缺少必要條件時才停用，並寫出下一步，例如先驗證手機號碼。設定列裡的 Checkbox 和 RadioGroup 也這樣做。</li>
        </TutorialList>
      </UsageSection>
      <UsageSection kind="whenNot">
        <TutorialList>
          <li>外觀可選淺色、深色或跟隨系統時，改用 RadioGroup 列出三個選項。</li>
          <li>啟動後需要等待的工作，例如匯出報表，用能顯示載入狀態的 Button。</li>
        </TutorialList>
      </UsageSection>
      <UsageSection kind="siblings">
        <TutorialList>
          <li>同樣是通知，立即開啟推播用 Switch。勾選多種通知管道再一併儲存，用<StoryLink kind="Design System/Components/Checkbox/設計原則" name="使用指引">Checkbox</StoryLink>。</li>
        </TutorialList>
      </UsageSection>
    </TutorialPage>
  ),
}
