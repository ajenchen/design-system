// @anatomy-rationale:
//   Inspector / ColorMatrix / SizeMatrix / StateBehavior N/A — HoverCard 是
//   純行為 primitive(基於 Radix HoverCard),不含視覺樣式。bg / border /
//   shadow / padding / size 全由 consumer 透過 className 決定;無 own variant /
//   state / size。Overview + VisualVariants 兩個 story 已涵蓋 consumer 兩種
//   常見視覺(ProfileCard 亮色 vs OverflowIndicator 深色 tooltip)。
// @story-trait-allow: missing-opensnapshot — 同 hover-card.stories.tsx 檔頭 rationale:
//   hover-trigger 行為 primitive 的 anatomy doc 內多個 inline hover demo,forced defaultOpen
//   會讓多張浮層互疊蓋住規格表;open-state 視覺快照由 consumer canonical(ProfileCard /
//   OverflowIndicator)各自的 OpenSnapshot 涵蓋。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { HoverCard, HoverCardTrigger, HoverCardContent, HOVER_CARD_SURFACE_CLASS } from './hover-card'
import { Avatar } from '@/design-system/components/Avatar/avatar'
import { OverflowIndicator } from '@/design-system/components/OverflowIndicator/overflow-indicator'
import { Tag } from '@/design-system/components/Tag/tag'
import { DocTable, Td, Th } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { SAMPLE_PEOPLE, samplePersonCard } from '@/design-system/stories-helpers/scene/person-card'
import { demoNavigate } from '@/design-system/stories-helpers/scene/demo-actions'
import { ExampleSection, ExampleStack, TutorialList } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Internal/HoverCard/設計規格',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <ExampleStack>
      <ExampleSection title="觸發點與卡片" description="滑過或聚焦頭像即可預覽名片。卡片由 ProfileCard 排版，HoverCard 負責顯示與定位。">
        {/* 人員頭像一律走 Avatar 的 hoverCard(avatar.spec.md「Avatar HoverCard 原則」;頭像因此可用 Tab 聚焦開卡),
            內容是真的 ProfileCard(預設動作 + 查看更多,avatar.spec.md「onViewMore 為 hover context 必含」)—— 2026-10-20 前這裡是手刻的
            ItemContent 卡、頭像不可聚焦(獨立驗證 OV-06 / OV-V02) */}
        <div className="flex items-center gap-6">
          {/* 名片走全 DS 同一支建構器與同一份人員名錄(stories-helpers/scene/person-card.tsx;2026-10-28 前自組一張、動作接空函式) */}
          <Avatar
            src={SAMPLE_PEOPLE.ada.avatarSrc}
            alt={SAMPLE_PEOPLE.ada.name}
            size={40}
            hoverCard={samplePersonCard(SAMPLE_PEOPLE.ada)}
          />
        </div>
      </ExampleSection>

      <ExampleSection title="定位與動畫">
        <DocTable>
            <thead><tr><Th>職責</Th><Th>實作</Th></tr></thead>
            <tbody>
              <tr><Td>浮層層級</Td><Td mono>z-50</Td></tr>
              <tr><Td>進出場動畫</Td><Td>淡入淡出、縮放，並依實際方向滑動</Td></tr>
              <tr><Td>sideOffset（距觸發點）</Td><Td mono>8px</Td></tr>
            </tbody>
          </DocTable>
      </ExampleSection>

      <ExampleSection title="Props 速查">
        <DocTable>
            <thead><tr><Th>元件</Th><Th>主要 Props</Th></tr></thead>
            <tbody>
              <tr><Td mono>HoverCard</Td><Td mono>openDelay = 700ms，closeDelay = 200ms</Td></tr>
              <tr><Td mono>HoverCardTrigger</Td><Td mono>asChild（沿用可聚焦的子元素）</Td></tr>
              <tr><Td mono>HoverCardContent</Td><Td mono>side = bottom，align = center，collisionPadding = 8px</Td></tr>
            </tbody>
          </DocTable>
      </ExampleSection>
    </ExampleStack>
  ),
}

export const VisualVariants: Story = {
  name: '使用方的兩種常見視覺',
  render: () => (
    <ExampleStack>
      <ExampleSection
        title="跟隨主題的名片"
        description={<><code>HOVER_CARD_SURFACE_CLASS</code> 提供 bg-surface-raised、text-foreground、border、rounded-lg 與 elevation-200。ProfileCard 自帶寬度和內距。觸發點是頭像時，把 ProfileCard 傳給 Avatar 的 <code>hoverCard</code>，不必自己組外框。</>}
      >
        <div className="flex items-center gap-6">
          <p className="text-body">
            設計稿請找
            <HoverCard>
              <HoverCardTrigger asChild>
                {/* 行內 @mention 用可聚焦的連結(hover-card.spec.md A11y「Trigger 的可聚焦性需 consumer 自補」;Tab 到它就開卡) */}
                {/* 句子裡的人名連結:平常有底線、滑過換色(color.spec.md「連結 hover = 換色」講的是滑過狀態,不是拿掉平常的底線;corrections E);點下去 = 前往個人頁(範例裡記到 Actions 面板) */}
                <a
                  href="#member-ada-chen"
                  onClick={demoNavigate('Ada Chen 的個人頁')}
                  // @layout-space-magic-ok: 句子裡的行內人名連結左右 4px = 已發布版展示頁「連結預覽卡」同一種行內連結的值(F-S8),規格沒寫(放行章 (d))
                  className="text-primary underline underline-offset-2 hover:text-primary-hover mx-1"
                >
                  @Ada Chen
                </a>
              </HoverCardTrigger>
              <HoverCardContent align="start" className={HOVER_CARD_SURFACE_CLASS}>
                {samplePersonCard(SAMPLE_PEOPLE.ada)}
              </HoverCardContent>
            </HoverCard>
            確認。
          </p>
        </div>
      </ExampleSection>

      <ExampleSection
        title="固定深色的溢出清單"
        description={<>OverflowIndicator 在同一層套用 <code>HOVER_CARD_TOOLTIP_SURFACE_CLASS</code> 與 <code>data-theme="dark"</code>，讓 bg-tooltip 和 text-foreground 一起切換，維持對比。</>}
      >
        {/* 消費元件本身(M23(d) 最相近的同目的 canonical):2026-10-20 前這裡手仿一張深色卡,連同 OverflowIndicator 一起漏了字色,
            淺色頁上清單 1.92:1(獨立驗證 OV-02) */}
        {/* 「+N」前面一定有東西(overflow-indicator.spec.md「邊界案例」):這裡是審核人員標籤放不下的那幾位 */}
        {/* @layout-space-magic-ok: Tag 與 Tag 之間 gap 4px(tag.spec.md「圓角與間距」) */}
        <div className="flex items-center gap-1">
          <Tag>王怡君</Tag>
          <OverflowIndicator count={3} shape="tag" size="md">
            {/* 清單內容照正規用法直排、每人一列(overflow-indicator.stories.tsx「人員頭像疊合與 +N」同一個寫法) */}
            {/* @layout-space-magic-ok: +N 浮層內人員列之間 4px = 已發布版「溢出清單」同一份清單的值(F-S8),規格沒寫(放行章 (d);複查 2026-12-23) */}
            <div className="flex flex-col gap-1 min-w-[160px] text-caption">
              {['林思妤', '陳柏宇', 'Aisha Khan'].map((name) => (
                <span key={name}>{name}</span>
              ))}
            </div>
          </OverflowIndicator>
        </div>
      </ExampleSection>
    </ExampleStack>
  ),
}

// ── Accessibility ─────────────────────────────────────────────────────────
// 2026-05-17 ship per audit Dim 13(story-rules.md 6-canonical 含 Accessibility)
export const Accessibility = {
  name: '無障礙與鍵盤',
  render: () => (
    <ExampleSection title="焦點留在觸發點" paragraph>
      <TutorialList>
        <li>按 Tab 聚焦時開卡，按 Esc 關卡。觸發點須可聚焦，焦點框為 2px 實線（<code>--ring</code>）。</li>
        <li>Avatar 提供 <code>tabIndex=0</code>、<code>role="img"</code> 和 <code>aria-label</code>。沒有按鍵動作時，不宣告按鈕或 <code>aria-haspopup</code>。</li>
        <li>Radix 不設定彈出角色或 ARIA 關聯。卡內連結與按鈕設為 <code>tabIndex=-1</code>，仍可能被讀屏讀到，但無法按 Tab 進入。必要操作須在卡外也能完成。</li>
        <li>文字對比至少 4.5:1，介面元素至少 3:1（WCAG AA）。</li>
      </TutorialList>
    </ExampleSection>
  ),
}
