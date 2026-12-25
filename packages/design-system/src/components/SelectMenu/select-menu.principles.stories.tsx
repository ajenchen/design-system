import type { Meta, StoryObj } from '@storybook/react-vite'
import { DocText, TutorialPage, UsageSection, TutorialList, StoryLink } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/SelectMenu/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

// ── Stories ───────────────────────────────────────────────────────────────────

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <TutorialList>
          <li>工具列的<StoryLink kind="Design System/Components/SelectMenu/展示" name="按鈕觸發">標籤篩選</StoryLink>若要勾選後立即生效，還能搜尋或管理標籤，就用 SelectMenu。</li>
          <li>要連選同一批結果，把搜尋框放在選單內，勾選後關鍵字仍在。每次都要找下一個值時，把搜尋框放進多選欄位，選完就清空關鍵字。兩種可以在 Combobox <StoryLink kind="Design System/Components/Combobox/展示" name="搜尋">切換比較</StoryLink>。</li>
          <li>「全選」只涵蓋目前可選項目，搜尋時隱藏。若未來新增的項目也要納入，用「不限」。底部的「管理標籤」在搜尋時仍可使用。</li>
        </TutorialList>
      </UsageSection>
      <UsageSection kind="whenNot">
        <DocText>若要先組好幾個條件，按「套用」才更新結果，用 Popover 面板保留尚未送出的選擇。拖曳排序或逐列編輯也用面板。</DocText>
      </UsageSection>
      <UsageSection kind="siblings">
        <TutorialList>
          <li>按鈕打開的清單只有動作或開關，例如匯出、顯示欄位，用 DropdownMenu。</li>
          <li>結果要填回表單欄位時，用 Select <StoryLink kind="Design System/Components/Select/展示" name="搜尋">單選後關閉</StoryLink>、Combobox 多選，選人員則用 PeoplePicker。這些欄位會處理標籤、清除與錯誤提示。</li>
        </TutorialList>
      </UsageSection>
    </TutorialPage>
  ),
}
