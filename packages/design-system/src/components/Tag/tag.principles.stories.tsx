// @principles-rationale: UsageGuidance merges WhenToUse + Vs*Rule + 顏色不代表語意 into single 使用指引 story (2026-12-23 複查)
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Tag as TagIcon } from 'lucide-react'
import { Tag } from './tag'
import { Avatar } from '@/design-system/components/Avatar/avatar'
import { SAMPLE_PEOPLE, samplePersonCard, demoPersonPhoto } from '@/design-system/stories-helpers/scene/person-card'
import { ExampleCaption, ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/Tag/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

const TutorialRule = createTutorialRule({ examples: true, examplesClassName: 'max-w-md' })

// 人員頭像帶名片(稽核 M073;同 PeoplePicker 的 <Avatar size={16} hoverCard> 寫法)
function MemberTags() {
  return (
    // @layout-space-magic-ok: Tag 與 Tag 之間 gap 4px(tag.spec.md「圓角與間距」)(layoutSpace.spec.md「親疏 3 級」同範疇 spec-own)
    <div className="flex items-center gap-1 flex-wrap">
      <Tag color="neutral" avatar={<Avatar size={16} src={demoPersonPhoto('Ada Chen', 32)} alt="Ada Chen" hoverCard={samplePersonCard(SAMPLE_PEOPLE.ada)} />}>
        Ada Chen
      </Tag>
      {/* 沒有照片時，名片與頭像都顯示姓名首字。 */}
      <Tag color="neutral" avatar={<Avatar size={16} alt="Alice Chen" hoverCard={samplePersonCard({ ...SAMPLE_PEOPLE.alice, avatarSrc: undefined })} />}>
        Alice Chen
      </Tag>
    </div>
  )
}

// ── Stories ───────────────────────────────────────────────────────────────────

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <TutorialList>
          <li>用文字標示文章分類或工單狀態。只有能變更的項目才提供<StoryLink kind="Design System/Components/Tag/展示" name="可移除">移除鈕</StoryLink>，按鈕名稱要包含項目名稱。</li>
          <li>長名稱<StoryLink kind="Design System/Components/Tag/展示" name="可移除">截斷後</StoryLink>，滑過或按 Tab 聚焦可查看全文。</li>
        </TutorialList>
        <TutorialRule title="顏色幫忙找，意思寫成文字" note="同樣是紅色，在部門清單是行銷部，在工單是已封鎖。拿掉顏色，光看文字也要分得出來。">
          <ExampleGroup>
            <ExampleCaption>部門清單裡的標籤</ExampleCaption>
            {/* @layout-space-magic-ok: Tag 與 Tag 之間 gap 4px(tag.spec.md「圓角與間距」)(layoutSpace.spec.md「親疏 3 級」 同範疇 spec-own) */}
            <div className="flex items-center gap-1 flex-wrap">
              {/* 真實分類:部門標籤 —— 紅色是「行銷部」、綠色是「財務部」,跟狀態好壞無關(稽核 L063) */}
              <Tag color="red">行銷部</Tag>
              <Tag color="green">財務部</Tag>
              <Tag color="blue">工程部</Tag>
            </div>
          </ExampleGroup>
          <ExampleGroup>
            <ExampleCaption>工單清單裡的標籤</ExampleCaption>
            {/* @layout-space-magic-ok: Tag 與 Tag 之間 gap 4px(tag.spec.md「圓角與間距」)(layoutSpace.spec.md「親疏 3 級」同範疇 spec-own) */}
            <div className="flex items-center gap-1 flex-wrap">
              <Tag color="red">已封鎖</Tag>
              <Tag color="green">已完成</Tag>
              <Tag color="yellow">待審核</Tag>
            </div>
          </ExampleGroup>
        </TutorialRule>
        <TutorialRule title="文字前面放圖示或頭像，只選一種" note="已選成員在姓名前加頭像，滑過頭像查看名片。即使圖片載入失敗，仍要能從姓名辨識成員。">
          <MemberTags />
        </TutorialRule>
      </UsageSection>

      <UsageSection kind="whenNot">
        <TutorialList>
          <li>要開啟清單搜尋或新增選項時，用 Combobox。標籤只呈現選取結果。</li>
          <li>只顯示頭像和姓名，用 PersonDisplay。職務和聯絡方式放在滑過頭像才出現的 ProfileCard。</li>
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

export const SubtleVsSolidRule: Story = {
  name: '低調還是實心',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="一般分類使用預設樣式"
        note="工單討論串裡，分類和來源只需方便辨識。"
      >
        {/* @layout-space-magic-ok: Tag 與 Tag 之間 gap 4px(tag.spec.md「圓角與間距」)(layoutSpace.spec.md「親疏 3 級」同範疇 spec-own) */}
        <div className="flex items-center gap-1 flex-wrap">
          <Tag color="blue">付款問題</Tag>
          <Tag color="neutral">客服信箱</Tag>
        </div>
      </TutorialRule>

      <TutorialRule
        title="需要優先處理的項目才用實心"
        note="保留其他標籤的淡色底，讓「緊急」更容易被看見。"
      >
        {/* @layout-space-magic-ok: Tag 與 Tag 之間 gap 4px(tag.spec.md「圓角與間距」)(layoutSpace.spec.md「親疏 3 級」同範疇 spec-own) */}
        <div className="flex items-center gap-1 flex-wrap">
          <Tag color="red" solid>緊急</Tag>
          <Tag color="blue">付款問題</Tag>
          <Tag color="neutral">客服信箱</Tag>
        </div>
      </TutorialRule>
    </TutorialPage>
  ),
}

// 測試專用:讀者看「使用指引」;這一則給 test-devmode-visual.mjs 與 a11y 檢查量。
export const IconRule: Story = {
  name: '圖示與頭像的使用',
  tags: ['test-only'],
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="分類用圖示"
        note="圖示與文字同色，保留文字讓不熟悉圖示的人也能理解。"
      >
        {/* @layout-space-magic-ok: Tag 與 Tag 之間 gap 4px(tag.spec.md「圓角與間距」)(layoutSpace.spec.md「親疏 3 級」同範疇 spec-own) */}
        <div className="flex items-center gap-1 flex-wrap">
          <Tag color="blue" icon={TagIcon}>新功能</Tag>
          <Tag color="green" icon={TagIcon}>錯誤修正</Tag>
        </div>
      </TutorialRule>

      <TutorialRule
        title="人員用頭像"
        note="圖示和頭像共用文字前方的位置，只選一種。滑過頭像查看名片。即使圖片載入失敗，仍要能從姓名辨識成員。"
      >
        <MemberTags />
      </TutorialRule>
    </TutorialPage>
  ),
}
