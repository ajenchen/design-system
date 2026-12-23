// @principles-rationale: UsageGuidance merges WhenToUse + WhenNotToUse(含近親對照)into single 使用指引 story per refactor task (2026-04-26)
import type { Meta, StoryObj } from '@storybook/react-vite'
import { DocText, TutorialPage, UsageSection, TutorialList, StoryLink } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/TreeView/設計原則',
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
        <DocText>需要逐層瀏覽資料，又要保留其他已展開的分支時，用 TreeView。</DocText>
        <TutorialList>
          <li><StoryLink kind="Design System/Components/TreeView/展示" name="檔案瀏覽">檔案瀏覽</StoryLink>可展開兩個資料夾比對。點箭頭只改變展開狀態，點名稱才會選取。</li>
          <li><StoryLink kind="Design System/Components/TreeView/展示" name="步驟引導">步驟引導</StoryLink>可展開大步驟，直接前往要修改的子步驟。</li>
          <li>資料夾、圖片、文件這些類型要一眼分得出來時，同一層每一列都放圖示。類型都一樣（例如全是頁面）就全部不放。只放一部分，沒有圖示的名稱會往左移，看起來像不同層。</li>
        </TutorialList>
      </UsageSection>

      <UsageSection kind="whenNot">
        <DocText>資料只有一層、以後也不會再分時，用清單就能列出所有項目。需要比較訂單金額、日期等欄位時，改用 DataTable。</DocText>
      </UsageSection>

      <UsageSection kind="siblings">
        <TutorialList>
          <li>固定的單層主導覽用 SidebarMenu。使用者可以建立或巢狀排列的專案，見<StoryLink kind="Design System/Components/Sidebar/設計原則" name="使用指引">側欄的使用指引</StoryLink>。</li>
          <li>展開標題閱讀內文用 Accordion。若一次只讀一段，可設定為單一展開。</li>
          <li>依序完成一組沒有子層的步驟，用 Steps 呈現進度。</li>
        </TutorialList>
      </UsageSection>
    </TutorialPage>
  ),
}
