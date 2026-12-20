// @benchmark-unverified-blanket: file-level retraction per M22 (d) — claims herein not individually URL-cited; treat as unverified visual/usage rumor unless retrofit per-claim. Hook escape preserved.
// @principles-rationale: UsageGuidance merges WhenToUse + Vs*Rule into single 使用指引 story per refactor task (2026-04-26)
import React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Tag as TagIcon } from 'lucide-react'
import { Tag } from './tag'
import { Avatar } from '@/design-system/components/Avatar/avatar'
import { SAMPLE_PEOPLE, samplePersonCard, demoPersonPhoto } from '@/design-system/stories-helpers/scene/person-card'
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/Tag/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj


const TutorialRule = createTutorialRule({ examples: true, examplesClassName: 'max-w-md' })

// ── Stories ───────────────────────────────────────────────────────────────────

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <TutorialList>
          <li>標示文章分類、工單狀態，或在多選欄位裡顯示<StoryLink kind="Design System/Components/Tag/展示" name="可移除">已選的項目</StoryLink>。</li>
          <li>已選成員可以<StoryLink kind="Design System/Components/Tag/展示" name="頭像">在姓名前加頭像</StoryLink>。長名稱<StoryLink kind="Design System/Components/Tag/展示" name="截斷 + Tooltip">截斷後可查看全文</StoryLink>。</li>
        </TutorialList>
      </UsageSection>

      <UsageSection kind="whenNot">
        <TutorialList>
          <li>要開啟清單搜尋或新增選項時，用 Combobox。標籤只呈現選取結果。</li>
          <li>通訊錄要顯示職務或聯絡方式時，用 Avatar 搭配 ProfileCard。</li>
        </TutorialList>
      </UsageSection>

      <UsageSection kind="siblings">
        <TutorialList>
          <li>點擊整個項目切換篩選條件，用 Chip。</li>
          <li>角落只需顯示數量或新訊息圓點，用 Badge，避免標籤遮住圖示。</li>
        </TutorialList>
      </UsageSection>
    </TutorialPage>
  ),
}

export const VariantNotSemanticRule: Story = {
  name: '變體色彩不代表語意',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="用顏色協助找分類"
        note="同一份部門清單中，紅色可代表行銷部、綠色可代表財務部。顏色本身不表示工作成果。"
      >
        {/* @layout-space-magic-ok: Tag 與 Tag 之間 gap 4px(tag.spec.md:234)(layoutSpace.spec.md:166 同範疇 spec-own) */}
        <div className="flex items-center gap-1 flex-wrap">
          {/* 真實分類:部門標籤 —— 紅色是「行銷部」、綠色是「財務部」,跟狀態好壞無關(稽核 L063) */}
          <Tag color="red">行銷部</Tag>
          <Tag color="green">財務部</Tag>
          <Tag color="blue">工程部</Tag>
        </div>
      </TutorialRule>

      <TutorialRule
        title="用文字說明狀態"
        note="拿掉顏色，讀者也應能判斷工作是否完成。"
      >
        {/* @layout-space-magic-ok: Tag 與 Tag 之間 gap 4px(tag.spec.md:234)(layoutSpace.spec.md:166 同範疇 spec-own) */}
        <div className="flex items-center gap-1">
          <Tag color="red">已封鎖</Tag>
          <Tag color="green">已完成</Tag>
          <Tag color="yellow">待審核</Tag>
        </div>
      </TutorialRule>
    </TutorialPage>
  ),
}

export const SubtleVsSolidRule: Story = {
  name: '低調還是實心',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="一般分類使用預設樣式"
        note="工單討論串裡，分類和來源只需方便辨識。"
      >
        {/* @layout-space-magic-ok: Tag 與 Tag 之間 gap 4px(tag.spec.md:234)(layoutSpace.spec.md:166 同範疇 spec-own) */}
        <div className="flex items-center gap-1 flex-wrap">
          <Tag color="blue">付款問題</Tag>
          <Tag color="neutral">客服信箱</Tag>
        </div>
      </TutorialRule>

      <TutorialRule
        title="需要優先處理的項目才用實心"
        note="保留其他標籤的淡色底，讓「緊急」更容易被看見。"
      >
        {/* @layout-space-magic-ok: Tag 與 Tag 之間 gap 4px(tag.spec.md:234)(layoutSpace.spec.md:166 同範疇 spec-own) */}
        <div className="flex items-center gap-1 flex-wrap">
          <Tag color="red" solid>緊急</Tag>
          <Tag color="blue">付款問題</Tag>
          <Tag color="neutral">客服信箱</Tag>
        </div>
      </TutorialRule>
    </TutorialPage>
  ),
}

export const DismissRule: Story = {
  name: '移除按鈕的行為',
  render: () => {
    const [colored, setColored] = React.useState<{ label: string; color: 'blue' | 'green' | 'red' | 'neutral' }[]>([
      { label: 'React', color: 'blue' },
      { label: 'TypeScript', color: 'green' },
      { label: 'Storybook', color: 'red' },
      { label: 'Design System', color: 'neutral' },
    ])
    return (
      <TutorialPage>
        <TutorialRule
        title="讓使用者逐一移除已選值"
        note="傳入 onRemove，標籤會顯示有讀屏名稱的移除鈕。按一下只移除對應項目。"
        >
          {/* @layout-space-magic-ok: Tag 與 Tag 之間 gap 4px(tag.spec.md:234)(layoutSpace.spec.md:166 同範疇 spec-own) */}
          <div className="flex items-center gap-1 flex-wrap">
            {colored.map((t) => (
              <Tag key={t.label} color={t.color} onRemove={() => setColored((prev) => prev.filter((x) => x.label !== t.label))}>{t.label}</Tag>
            ))}
          </div>
        </TutorialRule>
      </TutorialPage>
    )
  },
}

export const IconRule: Story = {
  name: '圖示與頭像的使用',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="分類用圖示"
        note="圖示與文字同色，保留文字讓不熟悉圖示的人也能理解。"
      >
        {/* @layout-space-magic-ok: Tag 與 Tag 之間 gap 4px(tag.spec.md:234)(layoutSpace.spec.md:166 同範疇 spec-own) */}
        <div className="flex items-center gap-1 flex-wrap">
          <Tag color="blue" icon={TagIcon}>新功能</Tag>
          <Tag color="green" icon={TagIcon}>錯誤修正</Tag>
        </div>
      </TutorialRule>

      <TutorialRule
        title="人員用頭像"
        note="圖示和頭像共用文字前方的位置，只選一種。即使圖片載入失敗，仍要能從姓名辨識成員。"
      >
        {/* @layout-space-magic-ok: Tag 與 Tag 之間 gap 4px(tag.spec.md:234)(layoutSpace.spec.md:166 同範疇 spec-own) */}
        <div className="flex items-center gap-1 flex-wrap">
          {/* 人員頭像帶名片(稽核 M073;同 PeoplePicker 的 <Avatar size={16} hoverCard> 寫法) */}
          <Tag color="neutral" avatar={<Avatar size={16} src={demoPersonPhoto('Ada Chen', 32)} alt="Ada Chen" hoverCard={samplePersonCard(SAMPLE_PEOPLE.ada)} />}>
            Ada Chen
          </Tag>
          {/* 沒有照片時，名片與頭像都顯示姓名首字。 */}
          <Tag color="neutral" avatar={<Avatar size={16} alt="Alice Chen" hoverCard={samplePersonCard({ ...SAMPLE_PEOPLE.alice, avatarSrc: undefined })} />}>
            Alice Chen
          </Tag>
        </div>
      </TutorialRule>
    </TutorialPage>
  ),
}
