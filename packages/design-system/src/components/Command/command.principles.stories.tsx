// @benchmark-unverified-blanket: file-level retraction per M22 (d) — claims herein not individually URL-cited; treat as unverified visual/usage rumor unless retrofit per-claim. Hook escape preserved.
import type { Meta, StoryObj } from '@storybook/react-vite'
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Internal/Command/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

// 規則的內容是一段文字 / 清單(不是範例區),不給 caption
const TutorialRule = createTutorialRule()

// ── UsageGuidance — 整合何時用 / 何時不用 / vs 近親(Polaris/Material/Ant 共識)
// 合併自舊 WhenToUse / VsSelectMenuRule(2026-04-26 v3 canonical)

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <p>讀者知道關鍵字，卻不確定文件在哪一頁時，可用<StoryLink kind="Design System/Internal/Command/展示" name="全域指令面板">全域指令面板</StoryLink>搜尋並跳轉。同一份清單也能提供建立文件等快速動作。</p>
      </UsageSection>
      <UsageSection kind="whenNot">
        <p>只有複製、匯出、刪除等幾個固定動作，直接用 DropdownMenu，省去搜尋步驟。</p>
      </UsageSection>
      <UsageSection kind="siblings">
        <TutorialList>
          <li>搜尋後立即執行，例如封存目前頁面，用<StoryLink kind="Design System/Internal/Command/展示" name="純動作指令">指令清單</StoryLink>。</li>
          <li>搜尋後保留欄位值，單選用 <StoryLink kind="Design System/Components/Select/展示" name="搜尋">Select</StoryLink>，多選用 <StoryLink kind="Design System/Components/Combobox/展示" name="四模式">Combobox</StoryLink>。選人員用 PeoplePicker。</li>
        </TutorialList>
      </UsageSection>
    </TutorialPage>
  ),
}

export const CompositionRules: Story = {
  name: '全域面板或頁內搜尋',
  render: () => (
    <TutorialPage>
      <TutorialRule title="跨頁搜尋時，讓使用者留在原本的位置">
        <p>用 <code>CommandDialog</code> 暫時展開搜尋。取消後焦點回到原來的入口，使用者可以繼續手上的工作。</p>
      </TutorialRule>
      <TutorialRule title="清單是頁面主體時，讓搜尋框常駐">
        <p>像<StoryLink kind="Design System/Internal/Command/展示" name="行內搜尋清單">瀏覽頻道</StoryLink>這類頁面，搜尋框和結果放在同一個有邊框的區塊。清單<StoryLink kind="Design System/Internal/Command/展示" name="無結果狀態">找不到結果</StoryLink>時，保留關鍵字讓使用者直接改。</p>
      </TutorialRule>
    </TutorialPage>
  ),
}
