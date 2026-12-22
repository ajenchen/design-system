import type { Meta, StoryObj } from '@storybook/react-vite'
import { DocText, StoryLink, TutorialList, TutorialPage, UsageSection } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Internal/Command/設計原則',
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
          <li>跨頁找文件或執行指令，用<StoryLink kind="Design System/Internal/Command/展示" name="全域指令面板">全域面板</StoryLink>。取消後焦點回到原來的位置。</li>
          <li>要反覆<StoryLink kind="Design System/Internal/Command/展示" name="行內搜尋清單">搜尋頁內頻道</StoryLink>，就讓搜尋框留在清單上方。<StoryLink kind="Design System/Internal/Command/展示" name="無結果狀態">找不到結果</StoryLink>時保留關鍵字，方便直接修改。</li>
        </TutorialList>
      </UsageSection>
      <UsageSection kind="whenNot">
        <DocText>只有複製、編輯等少數固定動作，用 <StoryLink kind="Design System/Components/DropdownMenu/展示" name="基本">DropdownMenu</StoryLink>，省去搜尋步驟。</DocText>
      </UsageSection>
      <UsageSection kind="siblings">
        <DocText>選完立即<StoryLink kind="Design System/Internal/Command/展示" name="純動作指令">執行指令</StoryLink>才用 Command。要填入欄位，單選用 <StoryLink kind="Design System/Components/Select/展示" name="搜尋">Select</StoryLink>，多選用 <StoryLink kind="Design System/Components/Combobox/展示" name="四模式">Combobox</StoryLink>，選人用 PeoplePicker。</DocText>
      </UsageSection>
    </TutorialPage>
  ),
}
