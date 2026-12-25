import type { Meta, StoryObj } from '@storybook/react-vite'
import { DocText, TutorialPage, UsageSection, TutorialList, StoryLink } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/SortableList/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

// 使用指引 —— 何時用 / 何時不用 / 近親分界(內容對齊 sortable-list.spec.md「何時用」「何時不用」「近親分界」,不另寫一套)
export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <DocText>面板裡有一份同層級的短清單，使用者需要自行安排先後順序。先決定拖曳以外還能做什麼。</DocText>
        <TutorialList>
          <li><StoryLink kind="Design System/Components/SortableList/展示" name="專案檢視清單">切換專案檢視</StoryLink>時，保留整列點擊，把手只負責排序。</li>
          <li>只需調整<StoryLink kind="Design System/Components/SortableList/展示" name="看板欄位順序">看板欄位順序</StoryLink>時，點名稱不觸發動作。</li>
          <li>還要逐列顯示或隱藏時，用 <code>endContent</code> 把按鈕放在<StoryLink kind="Design System/Patterns/Item Anatomy" name="列後面的三個位置">列尾</StoryLink>，排序仍用把手。點按鈕不會觸發整列的動作。成品看 DataTable 的<StoryLink kind="Design System/Components/DataTable/展示" name="欄位顯示面板 — 各種狀態">欄位顯示面板</StoryLink>。</li>
        </TutorialList>
      </UsageSection>

      <UsageSection kind="whenNot">
        <DocText>順序固定、只需點選項目時，用 DropdownMenu 或 SelectMenu。需要保留父子關係時，用 TreeView。</DocText>
      </UsageSection>

      <UsageSection kind="siblings">
        <TutorialList>
          <li>直接拖動<StoryLink kind="Design System/Components/Tabs/展示" name="專案檢視分頁">專案分頁</StoryLink>用 Tabs。在面板中垂直排列同一批檢視，才用 SortableList。</li>
          <li>直接移動表格的列或欄，用 DataTable 內建排序。管理欄位顯示時，用它的欄位顯示面板。</li>
        </TutorialList>
      </UsageSection>
    </TutorialPage>
  ),
}
