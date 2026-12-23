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
        <TutorialRule title="回覆留言前先確認協作者的狀態" note="滑過 Alice 的頭像，看看現在適合通話還是留言。再滑過旁邊的姓名，一般文字不會開卡，以免閱讀時遮住內文。">
          <InlineHoverExample />
        </TutorialRule>
        <TutorialList>
          <li>帶連結的人名或提及也可以附名片，點下去仍要直接開啟個人頁。</li>
        </TutorialList>
      </UsageSection>

      <UsageSection kind="whenNot">
        <TutorialRule title="成員清單只需方便找人" note="每列保留頭像與姓名，滑過頭像再看詳情，方便快速掃過整份名單。">
          <PersonDisplay value={samplePersonData(alice)} />
        </TutorialRule>
        <TutorialList>
          <li>需要常駐的介紹，直接排在頁面上。名片的外框和定位來自浮層，單獨放會缺少這些樣式。</li>
          <li>編輯角色或權限用 Dialog 或專用頁面。切換自己的帳號或登出，用 AccountMenu。</li>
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
