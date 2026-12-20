// @benchmark-unverified-blanket: file-level retraction per M22 (d) — claims herein not individually URL-cited; treat as unverified visual/usage rumor unless retrofit per-claim. Hook escape preserved.
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Avatar } from '@/design-system/components/Avatar/avatar'
import { PersonDisplay } from '@/design-system/components/PeoplePicker/person-display'
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'
import { SAMPLE_PEOPLE, samplePersonCard, samplePersonData } from '@/design-system/stories-helpers/scene/person-card'

const meta: Meta = {
  title: 'Design System/Components/ProfileCard/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj


const TutorialRule = createTutorialRule({ examples: true })

// 範例人員讀共用名錄、名片走全 DS 同一支建構器(stories-helpers/scene/person-card.tsx;同一個人在全 DS 同一組資料,
// 預設動作接 Storybook action)。2026-10-28 前本檔自帶一份 ProfileCard + 接空函式的預設動作(點了沒反應,登記簿 A16)。
const alice = SAMPLE_PEOPLE.alice

// Canonical path(avatar.spec.md DS-wide rule;抄 profile-card.stories.tsx ProfileCardHover baseline):
// 透過 <Avatar hoverCard={...}> — Avatar 內部處理 HoverCardTrigger / Content / keyboard focus /
// 浮層 chrome,不在 story 層手刻 HoverCard 三件套(避免 raw button UA chrome 污染視覺)。
function InlineHoverExample() {
  return (
    <span className="inline-flex items-center gap-2">
      <Avatar src={alice.avatarSrc} alt={alice.name} size={32} hoverCard={samplePersonCard(alice)} />
      <span className="text-body">Alice Chen</span>
      <span className="text-body text-fg-muted">請在週五前確認付款頁的間距。</span>
    </span>
  )
}

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <TutorialRule title="回覆留言前先確認協作者的狀態" note="滑過 Alice 的頭像，看看現在適合通話還是留言。">
          <InlineHoverExample />
        </TutorialRule>
      </UsageSection>

      <UsageSection kind="whenNot">
        <TutorialRule title="成員清單只需方便找人" note="每列保留頭像與姓名，滑過頭像再看詳情，方便快速掃過整份名單。">
          <PersonDisplay value={samplePersonData(alice)} />
        </TutorialRule>
        <TutorialList>
          <li>點姓名要前往個人頁，請提供直接連結。編輯角色或權限用 Dialog 或專用頁面。</li>
          <li>切換自己的帳號或登出，用 AccountMenu。</li>
        </TutorialList>
      </UsageSection>

      <UsageSection kind="siblings">
        <TutorialList>
          <li>用 Avatar 辨識人員。要<StoryLink kind="Design System/Components/ProfileCard/展示" name="懸停展開 ProfileCard">展開名片</StoryLink>，把 ProfileCard 傳給 Avatar 的 <code>hoverCard</code> 即可。</li>
          <li>只補一句提示用 Tooltip。鍵盤需要操作卡內按鈕時，改用 Popover。</li>
        </TutorialList>
      </UsageSection>
    </TutorialPage>
  ),
}

export const TriggerContextRule: Story = {
  name: '觸發點:頭像懸停(不作獨立使用)',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="頭像和連結可預覽，內文姓名保持純文字"
        note="試著滑過頭像，再滑過旁邊的姓名。一般文字不會開卡，以免閱讀時意外遮住內文。"
      >
        <InlineHoverExample />
      </TutorialRule>
      <TutorialList>
        <li>人員頭像附上名片。帶連結的人名或提及也可以提供預覽，但仍要能直接開啟個人頁。</li>
        <li>需要常駐的介紹時，直接排在頁面上。名片的外框和定位來自浮層，單獨放在頁面上會缺少這些樣式。</li>
      </TutorialList>
    </TutorialPage>
  ),
}

// ── 寬度固定 ────────────────────────────────────────────────────────────────

export const FixedWidthRule: Story = {
  name: '寬度固定 320px',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="換人時讓卡片保持同寬"
        note="依序滑過兩個頭像。狀態訊息長短不同，長文字會換行，無須另設浮層寬度。"
      >
        <div className="flex items-center gap-[var(--layout-space-loose)]">
          <Avatar src={SAMPLE_PEOPLE.bob.avatarSrc} alt={SAMPLE_PEOPLE.bob.name} size={32} hoverCard={samplePersonCard(SAMPLE_PEOPLE.bob)} />
          <Avatar src={alice.avatarSrc} alt={alice.name} size={32} hoverCard={samplePersonCard(alice)} />
        </div>
      </TutorialRule>
    </TutorialPage>
  ),
}

// ── 結構選擇 ────────────────────────────────────────────────────────────

export const SectionRule: Story = {
  name: '區段的出現規則',
  render: () => (
    <TutorialPage>
      <TutorialRule title="狀態尚未載入時，先隱藏狀態區" note="滑過 Ada 的頭像。狀態未知時不顯示離線，仍可查看她的部門和員工編號。">
        <PersonDisplay value={{ ...samplePersonData(SAMPLE_PEOPLE.ada), status: undefined, statusMessage: undefined }} />
      </TutorialRule>
      <TutorialList>
        <li>頭像、姓名、ID 和員工編號一律顯示，缺值的欄位以「-」表示。</li>
        <li>保留「傳訊息」、「語音通話」及「查看更多」。只有一項暫時不可用時，<StoryLink kind="Design System/Components/ProfileCard/展示" name="暫時不能通話(說明原因)">只停用該項並說明原因</StoryLink>。</li>
      </TutorialList>
    </TutorialPage>
  ),
}
