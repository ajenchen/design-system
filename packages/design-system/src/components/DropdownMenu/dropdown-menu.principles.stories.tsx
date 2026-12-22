import type { Meta, StoryObj } from '@storybook/react-vite'
import { DocText, StoryLink, TutorialList, TutorialPage, UsageSection } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/DropdownMenu/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <DocText>把次要動作收進選單。複製檔案等一次性操作選完就收起。調整設定時選單保持開啟，變更立即生效。</DocText>
        <TutorialList>
          <li><StoryLink kind="Design System/Components/DropdownMenu/展示" name="勾選項">挑選多個欄位</StoryLink>用勾選框，<StoryLink kind="Design System/Components/DropdownMenu/展示" name="開關項">全寬顯示</StoryLink>用開關，<StoryLink kind="Design System/Components/DropdownMenu/展示" name="單選">排序方式</StoryLink>只能選一項，用單選。關閉後仍要看見的設定可寫在按鈕上。</li>
          <li><StoryLink kind="Design System/Components/DropdownMenu/展示" name="群組">不同用途分組</StoryLink>後會自動分隔。同組的刪除動作排最後，另加分隔線。圖示和文字一起標紅，快捷鍵維持次要色。</li>
          <li>每列右側只放一種提示。<StoryLink kind="Design System/Components/DropdownMenu/展示" name="基本">檔案操作</StoryLink>可放快捷鍵、留言數或外開圖示，<StoryLink kind="Design System/Components/DropdownMenu/展示" name="子選單">子選單</StoryLink>會自動顯示箭頭。快捷鍵要由應用程式另行處理。</li>
        </TutorialList>
      </UsageSection>
      <UsageSection kind="whenNot">
        <DocText>儲存、送出等主要動作直接放按鈕。需要持續看見各個檢視時，用 Tabs。要按「套用」才生效，用 <StoryLink kind="Design System/Components/Popover/展示" name="篩選面板">Popover</StoryLink>。</DocText>
      </UsageSection>
      <UsageSection kind="siblings">
        <TutorialList>
          <li>列本身已有點擊用途，可另提供<StoryLink kind="Design System/Components/ContextMenu/展示" name="檔案清單右鍵">右鍵選單</StoryLink>。個人資料、設定和登出用 <StoryLink kind="Design System/Components/AccountMenu/展示" name="全域標頭帳號入口">AccountMenu</StoryLink>。</li>
          <li>需要搜尋框或底部按鈕，用 SelectMenu。填寫表單欄位用 Select 或 Combobox。</li>
        </TutorialList>
      </UsageSection>
    </TutorialPage>
  ),
}
