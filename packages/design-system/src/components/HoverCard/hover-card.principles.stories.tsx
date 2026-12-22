// @principles-rationale: Merged WhenToUse + VsTooltipRule + NotForCriticalInfoRule
// into a single `UsageGuidance` story (3 sections) per 2026-04-26 user mandate to
// consolidate decision-related stories. PureBehaviorPrimitiveRule kept as separate principle.
// @story-trait-allow: missing-opensnapshot — 同 hover-card.stories.tsx 檔頭 rationale:
// 原則頁多個 inline hover demo,forced defaultOpen 會多張浮層互疊;open-state 快照由
// consumer canonical(ProfileCard / OverflowIndicator)的 OpenSnapshot 涵蓋。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ExternalLink } from 'lucide-react'
import { cn } from '@/lib/utils'
import { HoverCard, HoverCardTrigger, HoverCardContent, HOVER_CARD_SURFACE_CLASS } from './hover-card'
import { Avatar } from '@/design-system/components/Avatar/avatar'
import { Button } from '@/design-system/components/Button/button'
import { FieldLabel } from '@/design-system/components/Field/field'
import { ItemContent } from '@/design-system/patterns/element-anatomy/item-anatomy'
import { Toaster, toast } from '@/design-system/components/Toast/toast'
import { SAMPLE_PEOPLE, samplePersonCard } from '@/design-system/stories-helpers/scene/person-card'
import { demoNavigate } from '@/design-system/stories-helpers/scene/demo-actions'
import { ExampleCaption, ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Internal/HoverCard/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj


const TutorialRule = createTutorialRule({ examples: true, examplesClassName: 'max-w-md' })
// 範例是一顆觸發按鈕 / 掛著標記的按鈕:範例維持自然寬度(naturalWidth),不逐顆寫 self-start(T15)
const TriggerRule = createTutorialRule({ examples: true, naturalWidth: true, examplesClassName: 'max-w-md' })

// ── UsageGuidance — 使用指引(何時用 / 何時不用 + 替代 / vs 近親) ──

export const UsageGuidance: Story = {
  name: '使用指引',
  // 反例「刪除帳號」按下去跳的 Toast 要有地方出現(同 popover.principles 的 decorator 寫法;放在版面外,不吃 TutorialPage 的間距)
  decorators: [(Story) => (<><Story /><Toaster /></>)],
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <TutorialRule title="先看摘要，再決定是否開啟" note="滑過連結就能讀摘要。略過預覽，仍可直接開啟手冊。">
          <HoverCard>
            <HoverCardTrigger asChild>
              <a
                href="https://help.acme.com/user-manual"
                target="_blank"
                rel="noreferrer"
                className="text-primary underline hover:text-primary-hover inline-flex items-center gap-1"
              >
                使用者手冊 <ExternalLink size={12} />
              </a>
            </HoverCardTrigger>
            <HoverCardContent className={cn(HOVER_CARD_SURFACE_CLASS, 'px-[var(--layout-space-loose)] pt-[var(--layout-space-tight)] pb-[var(--layout-space-loose)]')}>
              <ItemContent className="w-64" label="使用者手冊" description="完整操作指南與常見問題" mode="scanning" labelClassName="text-body font-medium" descriptionTone="muted" />
            </HoverCardContent>
          </HoverCard>
        </TutorialRule>
        <TriggerRule title="在原處查看名片" note="滑過姓名後，可把滑鼠移進名片傳訊息。按 Tab 也能預覽名片，按 Enter 則開啟個人頁。">
          <HoverCard>
            <HoverCardTrigger asChild>
              {/* 觸發點要能用 Tab 抵達(hover-card.spec.md A11y「Tab — 進入 trigger」「Trigger 的可聚焦性需 consumer 自補」):
                  @mention 是連結 —— 2026-10-20 前是不可聚焦的 <span>,鍵盤使用者打不開這張卡(獨立驗證 OV-V02) */}
              {/* 句子裡的人名連結:平常有底線、滑過換色(color.spec.md「連結 hover = 換色」講的是滑過狀態;corrections E);帶連結的文字人名可以觸發名片(avatar.spec.md「何時用」,D11) */}
              <a href="#member-ada-chen" onClick={demoNavigate('Ada Chen 的個人頁')} className="text-primary underline underline-offset-2 hover:text-primary-hover">@Ada Chen</a>
            </HoverCardTrigger>
            {/* 人員內容一律 ProfileCard(內容與 chrome 的 owner)。外殼 = hover-card.tsx HOVER_CARD_SURFACE_CLASS(與 Avatar hoverCard 內建同一份):
                不設內距、不設寬度 —— 寬度由 ProfileCard 自己決定(profile-card.spec.md「寬度(元件級常數)」),外殼另給寬度會把卡片右側裁掉 */}
            <HoverCardContent className={HOVER_CARD_SURFACE_CLASS}>
              {samplePersonCard(SAMPLE_PEOPLE.ada)}
            </HoverCardContent>
          </HoverCard>
        </TriggerRule>
      </UsageSection>

      <UsageSection kind="whenNot">
        {/* 理由換成桌機事實(F8 甲:不拿觸控當理由,登記簿 C27 / C28)。反例照稽核 M019 改寫、不拿掉:觸發鈕 secondary + danger
            (登記簿 E14 破壞性按鈕不用 primary;DS 沒有 tertiary + danger),卡片內容用 DS 的 ItemContent、不再手刻紅框;
            按下去照反例的情境直接刪掉、跳 Toast(登記簿 A16:看得到的按鈕都要能動)—— 警告只在滑過的卡裡,沒停下來看的人就這樣刪了 */}
        <TriggerRule
          title="❌ 刪除警告只藏在預覽裡"
          note="直接按下按鈕就會錯過警告。永久刪除前，用 Dialog 清楚寫出後果並請使用者確認。"
        >
          <HoverCard>
            <HoverCardTrigger asChild>
              <Button variant="secondary" danger onClick={() => toast({ variant: 'success', title: '帳號已刪除' })}>刪除帳號</Button>
            </HoverCardTrigger>
            <HoverCardContent className={cn(HOVER_CARD_SURFACE_CLASS, 'px-[var(--layout-space-loose)] pt-[var(--layout-space-tight)] pb-[var(--layout-space-loose)]')}>
              <ItemContent className="w-64" label="永久刪除警告" description="此動作會永久刪除所有資料" mode="scanning" />
            </HoverCardContent>
          </HoverCard>
        </TriggerRule>
      </UsageSection>

      <UsageSection kind="siblings">
        <TutorialRule
          title="看提示、預覽內容，還是操作面板？"
          note="Tooltip 只放一句話。HoverCard 可讓滑鼠移進卡片操作。若鍵盤也必須能進入浮層，改用 Popover。"
        >
          {/* 兩組「範例在上、說明在下」並排:靠下對齊,兩則說明才在同一條線上(範例高度不同:頭像 32px、欄位標籤一行字)。
              2026-10-20 前 items-center → 說明差 9.5px(獨立驗證 OV-13;說明在上的並排則靠上對齊,見 hover-card.stories TriggerShowcase) */}
          <div className="flex items-end gap-[var(--layout-space-loose)]">
            <ExampleGroup align="start">
              <Avatar
                src={SAMPLE_PEOPLE.ada.avatarSrc}
                alt={SAMPLE_PEOPLE.ada.name}
                size={32}
                hoverCard={samplePersonCard(SAMPLE_PEOPLE.ada)}
              />
              <ExampleCaption>HoverCard(可點按鈕)</ExampleCaption>
            </ExampleGroup>
            <ExampleGroup align="start">
              {/* 純文字提示用 DS 的 Tooltip(FieldLabel 的 info ⓘ,同 tooltip.principles「使用指引」);
                  2026-10-20 前是瀏覽器原生 title 屬性 —— 不是 DS 元件,鍵盤也到不了(獨立驗證 OV-07) */}
              <FieldLabel info="這個設定會影響所有專案的預設值">預設時區</FieldLabel>
              <ExampleCaption>Tooltip(純文字提示)</ExampleCaption>
            </ExampleGroup>
          </div>
        </TutorialRule>
      </UsageSection>
    </TutorialPage>
  ),
}

export const PureBehaviorPrimitiveRule: Story = {
  name: '純行為元件——視覺由使用方決定',
  render: () => (
    <TutorialPage>
      <TutorialRule title="人員預覽沿用名片的寬度與內距" note={<>把 ProfileCard 傳給 Avatar 的 <code>hoverCard</code>，不用另設外框。滑過頭像查看效果。</>}>
        <Avatar src={SAMPLE_PEOPLE.ada.avatarSrc} alt={SAMPLE_PEOPLE.ada.name} size={40} hoverCard={samplePersonCard(SAMPLE_PEOPLE.ada)} />
      </TutorialRule>
      <TutorialList>
        <li>HoverCard 處理開關、定位與動畫。內容的外觀取決於用途。</li>
        <li>要展開疊放頭像末端的 <StoryLink kind="Design System/Internal/HoverCard/展示" name="溢出清單">+N 人員清單</StoryLink>，用 OverflowIndicator 的深色底。</li>
      </TutorialList>
      <StoryLink kind="Design System/Internal/HoverCard/設計規格" name="使用方的兩種常見視覺">比較名片與清單的樣式</StoryLink>
    </TutorialPage>
  ),
}
