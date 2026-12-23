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
        <DocText>MenuItem 排列選項裡的內容。名稱足夠辨識時就只放名稱，不夠時再加圖示、徽章或頭像。五種做法見<StoryLink kind="Design System/Internal/Menu/展示" name="名稱旁要放什麼">名稱旁要放什麼</StoryLink>。</DocText>
        <TutorialList>
          <li><StoryLink kind="Design System/Components/PeoplePicker/展示" name="多人">多選</StoryLink>時，勾選框一律放在最前面，圖示或頭像接在後面。</li>
        </TutorialList>
      </UsageSection>
      <UsageSection kind="whenNot">
        <DocText>不要單獨把 MenuItem 當成選單。開關、鍵盤操作和焦點移動都由外層元件處理。</DocText>
      </UsageSection>
      <UsageSection kind="siblings">
        <TutorialList>
          <li>選完就執行，用 <StoryLink kind="Design System/Components/DropdownMenu/展示" name="基本">DropdownMenu</StoryLink>。要填入欄位，單選用 <StoryLink kind="Design System/Components/Select/展示" name="建立新選項">Select</StoryLink>，多選用 <StoryLink kind="Design System/Components/Combobox/展示" name="搜尋">Combobox</StoryLink>。</li>
          <li>表單選項的說明需要完整閱讀時，用 Checkbox 或 RadioGroup。頁面上的檔案清單用 FileItem。</li>
        </TutorialList>
      </UsageSection>
    </TutorialPage>
  ),
}
