import type { Meta, StoryObj } from '@storybook/react-vite'
import { DocText, TutorialPage, UsageSection, TutorialList, StoryLink } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Internal/Menu/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <DocText>MenuItem 排列選項裡的內容。<StoryLink kind="Design System/Internal/Menu/展示" name="基本">名稱</StoryLink>足夠辨識時就只放名稱。</DocText>
        <TutorialList>
          <li>需要分辨通知方式，可加<StoryLink kind="Design System/Internal/Menu/展示" name="前置圖示 + 說明文字">圖示和說明</StoryLink>。工作類型用<StoryLink kind="Design System/Internal/Menu/展示" name="自訂前綴內容">徽章</StoryLink>。</li>
          <li>選人用<StoryLink kind="Design System/Internal/Menu/展示" name="頭像">頭像</StoryLink>，跨部門時再<StoryLink kind="Design System/Internal/Menu/展示" name="頭像 + 說明文字">補上部門</StoryLink>。<StoryLink kind="Design System/Internal/Menu/展示" name="多選成員">多選時</StoryLink>勾選框放在頭像前，按「全選」也會略過已離職的成員。</li>
        </TutorialList>
      </UsageSection>
      <UsageSection kind="whenNot">
        <DocText>不要單獨把 MenuItem 當成選單。開關、鍵盤操作和焦點移動都由外層元件處理。</DocText>
      </UsageSection>
      <UsageSection kind="siblings">
        <TutorialList>
          <li>選完就執行，用 <StoryLink kind="Design System/Components/DropdownMenu/展示" name="基本">DropdownMenu</StoryLink>。要填入欄位，單選用 <StoryLink kind="Design System/Components/Select/展示" name="建立新選項">Select</StoryLink>，多選用 <StoryLink kind="Design System/Components/Combobox/展示" name="四模式">Combobox</StoryLink>。</li>
          <li>表單選項的說明需要完整閱讀時，用 Checkbox 或 RadioGroup。頁面上的檔案清單用 FileItem。</li>
        </TutorialList>
      </UsageSection>
    </TutorialPage>
  ),
}
