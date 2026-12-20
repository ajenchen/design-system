// @benchmark-unverified-blanket: file-level retraction per M22 (d) — claims herein not individually URL-cited; treat as unverified visual/usage rumor unless retrofit per-claim. Hook escape preserved.
import type { Meta, StoryObj } from '@storybook/react-vite'
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Internal/OverflowIndicator/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

// 規則的內容是一段文字(不是範例區),不給 caption
const TutorialRule = createTutorialRule()

// ── WhenToUse — 何時使用 OverflowIndicator ──────────────────────


// ── UsageGuidance — 整合何時用 / 何時不用 / vs 近親(Polaris/Material/Ant 共識)
// 合併自舊 WhenToUse / VsScrollAreaRule(2026-04-26 v3 canonical)

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <p>標籤或頭像放不下時，用 <code>+N</code> 告訴讀者還有幾項。滑過或聚焦數字就能查看收起的內容。</p>
        <TutorialList>
          <li><StoryLink kind="Design System/Internal/OverflowIndicator/展示" name="Combobox 標籤溢出">任務標籤</StoryLink>只佔一行，避免選得越多，欄位就越高。</li>
          <li><StoryLink kind="Design System/Internal/OverflowIndicator/展示" name="人員頭像疊合與 +N">審查名單</StoryLink>先顯示三人，其他人可以在預覽內查找。</li>
        </TutorialList>
      </UsageSection>

      <UsageSection kind="whenNot">
        <p>需要從收起的分頁或篩選條件中選一項時，用可點開的「更多」選單，讓鍵盤使用者也能操作。</p>
      </UsageSection>

      <UsageSection kind="siblings">
        <p>少量項目可以一次預覽。數量未定，或讀者需要逐項瀏覽時，用 ScrollArea。</p>
      </UsageSection>
    </TutorialPage>
  ),
}

export const CompositionRules: Story = {
  name: '組合規則',
  render: () => (
    // 規則之間 / 規則標題 → 內容的間距由共用教學頁元件擁有(stories-helpers/examples/tutorial-page.tsx;原本的 <h4> 沒有任何樣式 —— 靠沒有安裝的 prose 外掛)
    <TutorialPage>
      <TutorialRule title="沿用欄位的單行顯示">
        <p><StoryLink kind="Design System/Components/Combobox/展示" name="四模式">Combobox</StoryLink> 和 PeoplePicker 已內建計數。由欄位依可用寬度決定收起幾項。</p>
      </TutorialRule>

      <TutorialRule title="自訂清單讓形狀跟著內容走">
        <p>標籤後面接標籤形計數，<StoryLink kind="Design System/Internal/OverflowIndicator/展示" name="DataTable 人員欄位">人員欄位</StoryLink>則用與頭像同高的圓形。六人中已顯示三人，計數就寫「+3」，預覽只列其餘三人。</p>
      </TutorialRule>
    </TutorialPage>
  ),
}
