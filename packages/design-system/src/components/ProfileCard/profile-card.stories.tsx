import type { Meta } from '@storybook/react-vite'
import { Avatar } from '@/design-system/components/Avatar/avatar'
import { HOVER_CARD_SURFACE_CLASS } from '@/design-system/components/HoverCard/hover-card'
import { buildPersonProfileCard } from '@/design-system/components/PeoplePicker/person-display'
import { cn } from '@/lib/utils'
import { SAMPLE_PEOPLE, samplePersonCard, samplePersonData, type SamplePerson } from '@/design-system/stories-helpers/scene/person-card'

const meta: Meta = {
  title: 'Design System/Components/ProfileCard/展示',
  tags: ['autodocs'],
  parameters: {
    layout: 'padded',
    docs: { description: { component: '滑過或聚焦協作者的頭像，查看職務、聯絡方式和目前狀態。切換自己的帳號或登出，請用 AccountMenu。' } },
  },
}
export default meta

// ProfileCard canonical(2026-04-23):單一結構(Profile + Actions + Status + Fields + View more);人員頭像走
// `<Avatar hoverCard>`(avatar.spec.md DS-wide rule,Avatar 內部處理 HoverCardTrigger / 外殼 / 鍵盤聚焦)。
// 2026-10-28(稽核 M102):每個人各用自己的部門 / ID / 員工編號,狀態與狀態訊息成對,名字一般長度(原本「花水木雪乃芽」與 Alice 共用同一個副標、
// 三人同一句 OOO);名片走全 DS 同一支建構器與同一份名錄(stories-helpers/scene/person-card.tsx),傳訊息 / 語音通話 / 查看更多都有反應
// (記到 Storybook Actions 面板;profile-card.tsx「預設鈕必可接線,未傳 = dev-warn」)。
function ProfileCardHover({ person }: { person: SamplePerson }) {
  return (
    <span className="inline-flex items-center gap-2">
      <Avatar src={person.avatarSrc} alt={person.name} size={32} hoverCard={samplePersonCard(person)} />
      <span className="text-body">{person.name}</span>
    </span>
  )
}

export const Default = {
  name: '懸停展開 ProfileCard',
  parameters: {
    docs: { description: { story: '滑鼠停在頭像上，或用 Tab 移到頭像，約 0.7 秒後展開名片。移開或按 Esc 就收起。換人時名片一樣寬，長的狀態訊息自動換行。把名片傳給 Avatar 的 `hoverCard` 就有這些行為。開關、位置和外框由 HoverCard 處理，ProfileCard 只排卡裡的內容。' } },
  },
  render: () => (
    // @layout-space-magic-ok: 四周 64px 畫布留白是範例原值(與已發布版同值,F-S8),讓開著的人員卡落在 story 畫布內;規格沒寫這個值(放行章 (d))
    <div className="p-16 flex flex-col gap-[var(--layout-space-loose)]">
      <ProfileCardHover person={SAMPLE_PEOPLE.ada} />
      <ProfileCardHover person={SAMPLE_PEOPLE.alice} />
      <ProfileCardHover person={SAMPLE_PEOPLE.bob} />
    </div>
  ),
}

// 名片上個別停用一顆動作並說明原因(2026-12-04,BL-185;下游回報「名片的 Chat / 通話 / View more 不能單獨停用或加提示」;
// 規則 keyboard-model-canonical.md「單獨的按鈕與 assist chip」)。名片照樣走 buildPersonProfileCard,停用狀態由 PersonData.actionStates 帶進去。
// 讀者看 Button 展示「停用」,以及設計規格「元件總覽」屬性表的 actions。
// 開著的樣子直接放在浮層外殼裡(同設計規格頁的外殼寫法:HOVER_CARD_SURFACE_CLASS,不另加內距或框),截圖看得到(M15)。
export const ActionDisabledWithReason = {
  name: '暫時不能通話(說明原因)',
  tags: ['test-only'],
  render: () => (
    <div className={cn(HOVER_CARD_SURFACE_CLASS, 'w-fit overflow-hidden')}>
      {buildPersonProfileCard({
        ...samplePersonData(SAMPLE_PEOPLE.bella),
        actionStates: { call: { disabled: true, disabledReason: '對方離線中,上線後才能撥打語音通話' } },
      })}
    </div>
  ),
}
