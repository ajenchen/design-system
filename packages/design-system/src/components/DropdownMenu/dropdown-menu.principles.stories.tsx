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
        <DocText>把次要動作收進選單。複製檔案等一次性操作和單選，選完就收起。勾選、開關、要連著換來看效果的單選，以及同一個選單裡有好幾組要一起調的單選（例如寬和高），選單保持開啟，變更立即生效。</DocText>
        <TutorialList>
          <li><StoryLink kind="Design System/Components/DropdownMenu/展示" name="勾選項">挑選多個欄位</StoryLink>用列首的勾選框，單獨一個設定（<StoryLink kind="Design System/Components/DropdownMenu/展示" name="開關項">全寬顯示</StoryLink>）用列尾的開關，只能選一項的<StoryLink kind="Design System/Components/DropdownMenu/展示" name="子選單">列密度</StoryLink>用單選。關閉後仍要看見的設定可寫在按鈕上。</li>
          <li><StoryLink kind="Design System/Components/DropdownMenu/展示" name="開關項">動作和設定</StoryLink>各成一組，中間會自動加線。刪除排最後，另加分隔線，圖示和文字一起標紅，快捷鍵維持次要色。封存、登出等可以復原的動作不標紅。</li>
          <li><StoryLink kind="Design System/Components/DropdownMenu/展示" name="基本">同一組的右側</StoryLink>放同一種提示。<StoryLink kind="Design System/Components/DropdownMenu/展示" name="子選單">子選單</StoryLink>會自動顯示箭頭。快捷鍵要由應用程式另行處理。</li>
        </TutorialList>
      </UsageSection>
      <UsageSection kind="whenNot">
        <TutorialList>
          <li>頁面上不到三個動作時直接放按鈕。列尾、卡片角落放不下按鈕的地方，兩個動作也可以收進選單。</li>
          <li>儲存、送出等主要動作直接放按鈕。需要持續看見各個檢視時，用 Tabs。要按「套用」才生效，用 <StoryLink kind="Design System/Components/Popover/展示" name="篩選面板">Popover</StoryLink>。</li>
          <li>沒有可用的動作時，放一列停用的「無可用動作」，不要打開空的選單。</li>
        </TutorialList>
      </UsageSection>
      <UsageSection kind="siblings">
        <TutorialList>
          <li>列本身已有點擊用途，可另提供<StoryLink kind="Design System/Components/ContextMenu/展示" name="檔案清單右鍵">右鍵選單</StoryLink>。個人資料、設定和登出用 <StoryLink kind="Design System/Components/AccountMenu/展示" name="全域標頭帳號入口">AccountMenu</StoryLink>。</li>
          <li>需要搜尋框或底部按鈕，用 SelectMenu。項目多到要打字找時也一樣。填寫表單欄位用 Select 或 Combobox。</li>
        </TutorialList>
      </UsageSection>
    </TutorialPage>
  ),
}
