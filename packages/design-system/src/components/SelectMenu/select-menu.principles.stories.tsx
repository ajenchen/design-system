// @benchmark-unverified-blanket: file-level retraction per M22 (d) — claims herein not individually URL-cited; treat as unverified visual/usage rumor unless retrofit per-claim. Hook escape preserved.
// v3 canonical(2026-05-01):≥ 2 stories(UsageGuidance + CompositionRules)取代原
// escape rationale,對齊 Polaris/Material/Ant 共識 internal primitive 仍應教 consumer pattern。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { TutorialPage, TutorialSection, UsageSection, TutorialList, StoryLink } from '@/design-system/stories-helpers/examples/tutorial-page'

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
        <p>工具列上的<StoryLink kind="Design System/Components/SelectMenu/展示" name="按鈕觸發">標籤篩選</StoryLink>一勾選就更新結果，還要能搜尋或管理標籤，直接用 SelectMenu。</p>
      </UsageSection>
      <UsageSection kind="whenNot">
        <p>若要先組好幾個條件，按「套用」才更新結果，用 Popover 面板保留尚未送出的選擇。拖曳排序或逐列編輯也用面板。</p>
      </UsageSection>
      <UsageSection kind="siblings">
        <TutorialList>
          <li>按鈕打開的清單只有動作或開關，例如匯出、顯示欄位，用 DropdownMenu。</li>
          <li>結果要填回表單欄位時，用 Select 單選、Combobox 多選，選人員則用 PeoplePicker。這些欄位會處理標籤、清除與錯誤提示。</li>
        </TutorialList>
      </UsageSection>
    </TutorialPage>
  ),
}

export const CompositionRules: Story = {
  name: '搜尋與底部動作',
  render: () => (
    <TutorialPage>
      <TutorialSection title="依下一步決定搜尋框放哪裡">
        <TutorialList>
          <li>要連續勾選同一批結果，把搜尋框放在選單內。試著<StoryLink kind="Design System/Components/SelectMenu/展示" name="多選 + 搜尋">搜尋配送地區</StoryLink>，勾選之後關鍵字仍在。</li>
          <li>每次選完都要找下一個值，把搜尋框放在多選欄位內。選取後關鍵字會清空，清單仍開著。</li>
          <li>只選一次就完成的欄位，<StoryLink kind="Design System/Components/SelectMenu/展示" name="搜尋">選定後關閉</StoryLink>，留下所選的值。</li>
        </TutorialList>
      </TutorialSection>
      <TutorialSection title="底部保留清單以外的操作">
        <p>「全選」只涵蓋目前可選項目，搜尋時隱藏。若未來新增的項目也要納入，用「不限」。像「管理標籤」這類附加動作在搜尋時仍可使用。</p>
      </TutorialSection>
    </TutorialPage>
  ),
}
