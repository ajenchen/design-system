// @benchmark-unverified-blanket: file-level retraction per M22 (d) — claims herein not individually URL-cited; treat as unverified visual/usage rumor unless retrofit per-claim. Hook escape preserved.
// v3 canonical(2026-05-01):≥ 2 stories(UsageGuidance + CompositionRules)對齊
// Polaris/Material/Ant 共識,取代原 escape rationale。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Internal/Notice/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

// 規則的內容是一段文字 / 清單(不是範例區),不給 caption
const TutorialRule = createTutorialRule()

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <p>維護 Alert 或 Toast 時，讓 Notice 統一排列圖示、標題、說明與操作。即使說明換行，按鈕也會對齊標題。</p>
      </UsageSection>
      <UsageSection kind="whenNot">
        <p>產品頁面直接選用通知元件。Notice 只負責內容排版，沒有計時、移除或自動朗讀的行為。</p>
      </UsageSection>
      <UsageSection kind="siblings">
        <TutorialList>
          <li>等使用者處理的問題，用 <StoryLink kind="Design System/Components/Alert/展示" name="含說明文字">Alert 說明扣款失敗的原因</StoryLink>。</li>
          <li>只需回報一次的結果，用 <StoryLink kind="Design System/Components/Toast/展示" name="有標題與描述">Toast 短暫顯示</StoryLink>。</li>
        </TutorialList>
      </UsageSection>
    </TutorialPage>
  ),
}

export const CompositionRules: Story = {
  name: '組合規則',
  render: () => (
    <TutorialPage>
      <TutorialRule title="讓標題單獨就能說清狀態" note="通知變窄時標題會截斷。把原因、期限和補救方式放進可換行的說明。">
        <StoryLink kind="Design System/Internal/Notice/展示" name="工作區付款失敗">看付款期限與補救方式如何分行</StoryLink>
      </TutorialRule>
      <TutorialRule title="分清楚執行動作與關閉通知" note="重發邀請會寄出新信，關閉只會收起提醒。兩者並列時，Notice 會自動加上分隔線。">
        <StoryLink kind="Design System/Internal/Notice/展示" name="重發成員邀請">試著重發邀請</StoryLink>
      </TutorialRule>
    </TutorialPage>
  ),
}
