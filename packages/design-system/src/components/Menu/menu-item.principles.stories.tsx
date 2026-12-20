import type { Meta, StoryObj } from '@storybook/react-vite'
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Internal/Menu/設計原則',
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
        <p>MenuItem 負責排好選單裡的一列。先看使用者點完要做什麼，再選外層元件。</p>
        <TutorialList>
          <li>複製或刪除檔案，用 <StoryLink kind="Design System/Components/DropdownMenu/展示" name="基本">DropdownMenu</StoryLink>。</li>
          <li>把選項填進欄位，用 <StoryLink kind="Design System/Components/Select/展示" name="四模式">Select</StoryLink>。需要輸入關鍵字時，用 <StoryLink kind="Design System/Components/Combobox/展示" name="四模式">Combobox</StoryLink>。</li>
        </TutorialList>
      </UsageSection>
      <UsageSection kind="whenNot">
        <p>產品頁面不要單獨放 MenuItem。選單的開關、鍵盤操作和焦點移動都由外層元件處理。</p>
      </UsageSection>
      <UsageSection kind="siblings">
        <p>選單裡的名稱和說明預設各一行。表單裡要讀完整的勾選或單選說明，交給 Checkbox 或 RadioGroup 裡的 SelectionItem。頁面上的檔案清單用 FileItem。</p>
      </UsageSection>
    </TutorialPage>
  ),
}

export const CompositionRules: Story = {
  name: '組合規則',
  render: () => (
    <TutorialPage>
      <TutorialRule title="名稱能分辨選項，就只放名稱">
        <p><StoryLink kind="Design System/Internal/Menu/展示" name="基本">信箱資料夾</StoryLink>只列名稱。要比較通知的時間和方式，才加上<StoryLink kind="Design System/Internal/Menu/展示" name="前置圖示 + 說明文字">圖示和說明</StoryLink>。</p>
      </TutorialRule>
      <TutorialRule title="依辨識線索選一種前綴">
        <p>動作用圖示，工作類型用<StoryLink kind="Design System/Internal/Menu/展示" name="自訂前綴內容">類型徽章</StoryLink>，人員用<StoryLink kind="Design System/Internal/Menu/展示" name="頭像">頭像</StoryLink>。跨部門選人時，<StoryLink kind="Design System/Internal/Menu/展示" name="頭像 + 說明文字">在姓名下補部門</StoryLink>。</p>
      </TutorialRule>
      <TutorialRule title="勾選表示選取狀態">
        <p><StoryLink kind="Design System/Internal/Menu/展示" name="多選">一次選多個通知管道</StoryLink>時，勾選框放在圖示前。試著按「全選」，停用的管道會維持原狀。</p>
      </TutorialRule>
    </TutorialPage>
  ),
}
