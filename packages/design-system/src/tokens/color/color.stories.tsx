import { useEffect, useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { TutorialPage, TutorialSection, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/design-system/components/Tooltip/tooltip'
import { SegmentedControl, SegmentedControlItem } from '@/design-system/components/SegmentedControl/segmented-control'
import { setDocumentTheme, type DocumentTheme } from '@/design-system/tokens/color/document-theme'

const meta: Meta = {
  title: 'Design System/Tokens/Color',
  tags: ['autodocs'],
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component: `
色彩 token 系統。互動 / 狀態語意一律使用語義 token；categorical 靜態多色場景（Tag / Avatar / Calendar event）直接消費 primitive 色票。
        `,
      },
    },
  },
}

export default meta
type Story = StoryObj


// ── Helpers ──────────────────────────────────────────────────────────────────

// 規則的內容是示範 + 它的 token 註記,子節點照順序以 tight 排
const TutorialRule = createTutorialRule()

function SwatchBg({
  bg,
  label,
  desc,
  bordered = false,
}: {
  bg: string
  label: string
  desc: string
  bordered?: boolean
}) {
  return (
    // @layout-space-magic-ok: 色票方塊 ↔ token 名 ↔ 值三行(同一個色票格) —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 2eb5b433 同值)
    <div className="space-y-1.5">
      <div
        className={`h-14 w-full rounded-md ${bordered ? 'border border-border' : ''}`}
        style={{ background: bg }}
      />
      <code className="block text-caption font-medium">{label}</code>
      <span className="block text-caption text-fg-muted">{desc}</span>
    </div>
  )
}

function SwatchText({
  className,
  label,
  desc,
}: {
  className: string
  label: string
  desc: string
}) {
  return (
    // @layout-space-magic-ok: 文字色票同質列 —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 2eb5b433 同值)
    <div className="border-b border-border py-3 last:border-0">
      {/* @layout-space-magic-ok: 列內 範例句 ↔ token 名 —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 2eb5b433 同值) */}
      <p className={`text-body mb-1 ${className}`}>
        此操作將永久刪除該筆資料，確認後無法復原。
      </p>
      {/* @layout-space-magic-ok: 列內 token 名 ↔ 說明 12px —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 2eb5b433 同值) */}
      <div className="flex gap-3">
        <code className="text-caption font-medium">{label}</code>
        <span className="text-caption text-fg-muted">{desc}</span>
      </div>
    </div>
  )
}


/** 「底」三種層色 × 三個狀態(互動色 story 用;color.spec.md「Hover 換色配對總則」「底」列,待辦總帳 B8) */
const BASE_SURFACE_DEMOS = [
  { base: 'bg-canvas', name: 'canvas' },
  { base: 'bg-surface', name: 'surface' },
  { base: 'bg-surface-raised', name: 'surface-raised' },
] as const
const BASE_STATE_DEMOS = [
  { state: '平常', layer: '' },
  { state: '滑過', layer: 'bg-interaction-hover' },
  { state: '按住', layer: 'bg-interaction-active' },
] as const


// ── 1. Primitives ────────────────────────────────────────────────────────────

export const Primitives: Story = {
  name: '原始色票',
  parameters: {
    docs: {
      description: {
        story:
          '原始色票（Layer 1）。互動 / 狀態語意**不得直接使用** primitive，一律透過語義 token；例外：Tag / Avatar / Calendar 等 categorical 多色區分場景直接消費 primitive。\n\n' +
          '**已映射為語義 token 的色相：** blue → primary、deep-orange → error + notification、green → success、yellow → warning\n\n' +
          '**其餘色相（orange、amber、lime、turquoise、indigo、purple、magenta、red）** 保留給 data visualization、categorization tag、avatar 等需要多色區分的場景。',
      },
    },
  },
  render: () => {
    const SEMANTIC_MAP: Record<string, string> = {
      blue: 'primary',
      'deep-orange': 'error + notification',
      green: 'success',
      yellow: 'warning',
    }
    const HUES: Array<{ name: string; suffix?: string }> = [
      { name: 'neutral', suffix: '-opaque' },
      { name: 'blue' },
      { name: 'deep-orange' },
      { name: 'orange' },
      { name: 'amber' },
      { name: 'yellow' },
      { name: 'lime' },
      { name: 'green' },
      { name: 'turquoise' },
      { name: 'indigo' },
      { name: 'purple' },
      { name: 'magenta' },
      { name: 'red' },
    ]
    return (
      <div className="max-w-2xl space-y-[var(--layout-space-tight)]">
        {/* @layout-space-magic-ok: primitive 色階表同質列距 —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 2eb5b433 同值) */}
        <div className="space-y-1">
          {/* @layout-space-magic-ok: 色階表表頭列幾何 —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 2eb5b433 同值) */}
          <div className="grid pb-2 border-b border-border mb-2" style={{ gridTemplateColumns: '160px repeat(9, 1fr)' }}>
            <span className="text-caption text-fg-muted">hue</span>
            {[1,2,3,4,5,6,7,8,9].map(n => (
              <span key={n} className="text-caption text-fg-muted text-center">{n}</span>
            ))}
          </div>
          {HUES.map(({ name, suffix = '' }) => {
            const semantic = SEMANTIC_MAP[name]
            return (
              // @layout-space-magic-ok: 色階表同質列(欄距 / 列內距) —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 2eb5b433 同值)
              <div key={name} className="grid items-center gap-x-1 py-0.5" style={{ gridTemplateColumns: '160px repeat(9, 1fr)' }}>
                {/* @layout-space-magic-ok: 色階名 ↔ 「→ 語義 token」行內註記 —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 2eb5b433 同值) */}
                <div className="flex items-center gap-1.5 truncate">
                  <span className="text-caption text-fg-muted">{name}</span>
                  {semantic && <span className="text-footnote text-[var(--primary)] font-medium">→ {semantic}</span>}
                </div>
                {/* 滑過色票顯示它的 token 全名(已發布版用瀏覽器原生 title,改用 DS Tooltip —— 登記簿 B07 有元件就用元件)。
                    列名 + 欄號推不出 neutral 這列的全名(畫的是 -opaque 版,另有一顆同名不帶 -opaque 的),畫面不夠清楚 → 用 tooltip 補充
                    (tooltip.spec.md「何時用」);全名不是只靠 tooltip:頁尾那句也寫了 neutral 顯示 opaque 版 */}
                {[1,2,3,4,5,6,7,8,9].map(n => (
                  <Tooltip key={n}>
                    <TooltipTrigger asChild>
                      <div
                        className="h-6 rounded-md border border-[var(--black-a06)]"
                        style={{ background: `var(--color-${name}-${n}${suffix})` }}
                      />
                    </TooltipTrigger>
                    <TooltipContent>{`--color-${name}-${n}${suffix}`}</TooltipContent>
                  </Tooltip>
                ))}
              </div>
            )
          })}
        </div>
        <p className="text-caption text-fg-muted">
          neutral 顯示 opaque 版本。-6 為基底色，其餘由相對色語法推導。無 → 標記的色相保留給 data visualization / categorization。
        </p>
      </div>
    )
  },
}


// ── 2. Surface ───────────────────────────────────────────────────────────────

export const Surface: Story = {
  name: '表面層',
  parameters: {
    docs: {
      description: {
        story:
          'Surface = 空間容器（內容坐在上面的背景），不帶語義。' +
          'canvas → surface → surface-raised 三層由底到高疊加。overlay / tooltip 也屬於 surface（空間用途）。',
      },
    },
  },
  render: () => (
    <div className="max-w-xl space-y-[var(--layout-space-loose)]">
      <div className="grid grid-cols-3 gap-[var(--layout-space-loose)]">
        <SwatchBg bg="var(--canvas)"         bordered label="bg-canvas"         desc="頁面最底層背景" />
        <SwatchBg bg="var(--surface)"        bordered label="bg-surface"        desc="card、sidebar、table" />
        <SwatchBg bg="var(--surface-raised)" bordered label="bg-surface-raised" desc="modal、popover、dropdown" />
      </div>
      <div className="grid grid-cols-2 gap-[var(--layout-space-loose)] max-w-sm">
        {/* @layout-space-magic-ok: 色票方塊 ↔ token 名 ↔ 值三行(同一個色票格) —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 2eb5b433 同值) */}
        <div className="space-y-1.5">
          <div className="h-14 w-full rounded-md border border-border" style={{ background: 'var(--overlay)' }} />
          <code className="block text-caption font-medium">bg-overlay</code>
          <span className="block text-caption text-fg-muted">dialog backdrop 遮罩</span>
        </div>
        {/* @layout-space-magic-ok: 色票方塊 ↔ token 名 ↔ 值三行(同一個色票格) —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 2eb5b433 同值) */}
        <div className="space-y-1.5">
          <div className="h-14 w-full rounded-md flex items-center justify-center" style={{ background: 'var(--tooltip)' }}>
            <span className="text-caption text-on-emphasis">tooltip</span>
          </div>
          <code className="block text-caption font-medium">bg-tooltip</code>
          <span className="block text-caption text-fg-muted">tooltip 深色底（不透明）</span>
        </div>
      </div>
    </div>
  ),
}


// ── 3. Text ──────────────────────────────────────────────────────────────────

export const Text: Story = {
  name: '文字色',
  parameters: {
    docs: {
      description: {
        story:
          '文字從主要資訊到 disabled 的四個層級。主要文字是實色(同段文字裡的彩色 emoji 不會跟著變淡);次要、弱化、停用三級用 neutral alpha token,疊加在任何背景都能維持對比。',
      },
    },
  },
  render: () => (
    <div className="max-w-xl">
      <SwatchText className="text-foreground"   label="text-foreground"   desc="主要文字、一般資訊" />
      <SwatchText className="text-fg-secondary" label="text-fg-secondary" desc="次要資訊、helper text" />
      <SwatchText className="text-fg-muted"     label="text-fg-muted"     desc="placeholder、caption、弱化 icon" />
      <SwatchText className="text-fg-disabled"  label="text-fg-disabled"  desc="disabled 文字" />
      {/* @layout-space-magic-ok: 反白文字示範條自身內距 / 槽距(樣本微幾何) —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 2eb5b433 同值) */}
      <div className="mt-[var(--layout-space-loose)] flex items-center gap-3 px-3 py-2 rounded-md" style={{ backgroundColor: 'var(--primary)' }}>
        <span style={{ color: 'var(--on-emphasis)' }} className="text-body font-medium">text-on-emphasis</span>
        <span style={{ color: 'var(--on-emphasis)' }} className="text-caption">Avatar color variant / Steps filled indicator 等飽和色底的對比文字</span>
      </div>
    </div>
  ),
}


// ── 4. Semantic ──────────────────────────────────────────────────────────────

export const Semantic: Story = {
  name: '語義色',
  parameters: {
    docs: {
      description: {
        story:
          'Primary = 互動入口（按鈕、連結）。Info = 系統狀態（in-progress、active）。subtle 為淡底填充，用於 badge、banner、checked 背景（Tag 的多色淡底走 categorical primitive step-1，非 semantic subtle，見「原始色票」）。',
      },
    },
  },
  render: () => (
    // 段落 = 共用教學頁元件的 TutorialSection(2026-10-20 T7 甲:Tokens / Patterns 文件頁與教學頁同一層段落;原本 space-y-loose 讓段落之間與段落內一樣 16px)
    <TutorialPage>

      {/* Action */}
      <TutorialSection title="Action — Primary">
        <div className="grid grid-cols-2 gap-[var(--layout-space-loose)] max-w-xs">
          <SwatchBg bg="var(--primary)"        label="bg-primary"        desc="按鈕、連結、focus ring" />
          <SwatchBg bg="var(--primary-subtle)" bordered label="bg-primary-subtle" desc="淡底 / checked 底" />
        </div>
      </TutorialSection>

      {/* Status */}
      <TutorialSection title="Status">
        {/* 並列色票格之間與上方 Primary / 下方各段的色票格同一個 loose(原本 inline style 寫死 8px,閘看不到、畫面上比其他段擠一半) */}
        {/* 色票表寬 = 原本的整頁 max-w-2xl(頁根不再自訂寬,BA-tutorial-width);1fr 欄不跟著頁拉寬 */}
        <div className="grid max-w-2xl items-start gap-[var(--layout-space-loose)]" style={{ gridTemplateColumns: '44px 1fr 1fr 1fr 1fr' }}>
          <div />
          {['Info', 'Error', 'Success', 'Warning'].map(n => (
            <span key={n} className="text-caption text-fg-muted text-center block">{n}</span>
          ))}
          <span className="text-caption text-fg-muted self-center">Base</span>
          <SwatchBg bg="var(--info)"    label="bg-info"    desc="資訊 / 進行中 / active" />
          <SwatchBg bg="var(--error)"   label="bg-error"   desc="錯誤 / 危險" />
          <SwatchBg bg="var(--success)" label="bg-success" desc="成功" />
          <SwatchBg bg="var(--warning)" label="bg-warning" desc="警告" />
          <span className="text-caption text-fg-muted self-center">Subtle</span>
          <SwatchBg bg="var(--info-subtle)"    bordered label="bg-info-subtle"    desc="淡底" />
          <SwatchBg bg="var(--error-subtle)"   bordered label="bg-error-subtle"   desc="淡底" />
          <SwatchBg bg="var(--success-subtle)" bordered label="bg-success-subtle" desc="淡底" />
          <SwatchBg bg="var(--warning-subtle)" bordered label="bg-warning-subtle" desc="淡底" />
        </div>
      </TutorialSection>

      {/* Other */}
      <TutorialSection title="Other">
        <div className="grid grid-cols-2 gap-[var(--layout-space-loose)] max-w-xs">
          <SwatchBg bg="var(--notification)" label="bg-notification" desc="未讀計數 / 通知紅點" />
          <SwatchBg bg="var(--brand)"        label="bg-brand"        desc="品牌色，固定色" />
        </div>
      </TutorialSection>

      {/* Border */}
      <TutorialSection title="Border">
        {/* @layout-space-magic-ok: 邊框樣本兩列同質列距 10px —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 2eb5b433 同值) */}
        <div className="space-y-2.5">
          {[
            { label: 'border-border',  desc: '元件標準邊框',   style: { border: '2px solid var(--border)' } },
            { label: 'border-divider', desc: '分隔線（比 border 更淡）', style: { borderBottom: '2px solid var(--divider)' } },
          ].map(({ label, desc, style }) => (
            // @layout-space-magic-ok: 邊框樣本列列內(樣本 ↔ 名稱) —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 2eb5b433 同值)
            <div key={label} className="flex items-center gap-4">
              <div className="h-10 w-24 rounded-md bg-surface" style={style} />
              <div>
                <code className="text-caption font-medium">{label}</code>
                {/* @layout-space-magic-ok: 行內 token 名 ↔ 說明 8px,與 radius.stories 各段標頭同值 —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 2eb5b433 同值) */}
                <span className="ml-2 text-caption text-fg-muted">{desc}</span>
              </div>
            </div>
          ))}
        </div>
      </TutorialSection>

    </TutorialPage>
  ),
}


// ── 5. Interactive ───────────────────────────────────────────────────────────

export const Interactive: Story = {
  name: '互動色',
  parameters: {
    docs: {
      description: {
        story:
          '互動色的三種狀態。使用語義 token（`bg-primary-hover`），不直接引用 primitive step。\n\n' +
          '```tsx\n' +
          '<a className="text-primary hover:text-primary-hover">連結</a>\n' +
          // @anatomy-exempt-next 這一行是 docs 說明裡的程式碼範例字串,不是渲染出來的原生按鈕(R1 A.5 管的是真控件)
          '<button className="bg-primary hover:bg-primary-hover active:bg-primary-active" />\n' +
          '```\n\n' +
          '> 色盤對應（內部實作）：-1 = subtle、-5 = hover、-6 = base、-7 = active。\n\n' +
          '---\n\n' +
          '#### Neutral Interaction\n\n' +
          '低調互動背景，用於 list row、tree node。\n\n' +
          '#### 依平常底色決定滑過 / 按住\n\n' +
          '透明 → 換成 `bg-neutral-hover` / `bg-neutral-active`;' +
          '「底」(`bg-canvas` / `bg-surface` / `bg-surface-raised`)→ 底色不換,疊 `bg-interaction-hover` / `bg-interaction-active`;' +
          '元件自己的填色(例 `bg-secondary`)→ 換成自己的 `-hover` / `-active`。下方靜態列直接畫出各狀態。',
      },
    },
  },
  render: () => (
    // 段落 = TutorialSection(2026-10-20 T7 甲);開頭五組語義色互動狀態沒有段名,是頁裡的第一塊,五組之間照舊 loose
    // 各塊寬 = 原本的整頁 max-w-lg(頁根不再自訂寬,BA-tutorial-width):三欄色票 / 示範列不跟著頁拉寬
    <TutorialPage>
      <div className="flex max-w-lg flex-col gap-[var(--layout-space-loose)]">
        {[
          { name: 'Primary', prefix: 'primary', hover: '--primary-hover', base: '--primary', active: '--primary-active' },
          { name: 'Info',    prefix: 'info',    hover: '--info-hover',    base: '--info',    active: '--info-active' },
          { name: 'Error',   prefix: 'error',   hover: '--error-hover',   base: '--error',   active: '--error-active' },
          { name: 'Success', prefix: 'success', hover: '--success-hover', base: '--success', active: '--success-active' },
          { name: 'Warning', prefix: 'warning', hover: '--warning-hover', base: '--warning', active: '--warning-active' },
        ].map(({ name, prefix, hover, base, active }) => (
          <div key={name}>
            <span className="text-caption text-fg-muted mb-[var(--layout-space-tight)] block">{name}</span>
            <div className="grid grid-cols-3 gap-[var(--layout-space-loose)]">
              <SwatchBg bg={`var(${hover})`}  label="hover"  desc={`bg-${prefix}-hover`} />
              <SwatchBg bg={`var(${base})`}   label="base"   desc={`bg-${prefix}`} />
              <SwatchBg bg={`var(${active})`} label="active" desc={`bg-${prefix}-active`} />
            </div>
          </div>
        ))}
      </div>

      {/* Ghost */}
      <TutorialSection title="Neutral Interaction — Default family（hover/active）+ Selected family（持續選中）">
        {/* @layout-space-magic-ok: Neutral Interaction 同質示範列列距 —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 2eb5b433 同值) */}
        <div className="max-w-lg space-y-1">
          {[
            { label: '正常狀態（無背景）', bg: 'transparent',                    token: '' },
            { label: 'Hover 回饋',         bg: 'var(--neutral-hover)',        token: 'bg-neutral-hover' },
            { label: 'Active 回饋（:active click）', bg: 'var(--neutral-active)', token: 'bg-neutral-active' },
            { label: 'Selected 持續選中',   bg: 'var(--neutral-selected)',     token: 'bg-neutral-selected' },
            { label: 'Selected + Hover（切換鈕專屬，深一階）', bg: 'var(--neutral-selected-hover)', token: 'bg-neutral-selected-hover' },
            { label: 'Selected + Active（按壓專屬）', bg: 'var(--neutral-selected-active)', token: 'bg-neutral-selected-active' },
            { label: 'Disabled 狀態',      bg: 'var(--bg-disabled)',          token: 'bg-disabled' },
          ].map(({ label, bg, token }) => (
            <div
              key={label}
              // @layout-space-magic-ok: 同質互動示範列(列內距 / 槽距) —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 2eb5b433 同值)
              className="flex items-center gap-3 rounded-md px-3 py-2 text-body"
              style={{ background: bg }}
            >
              <span className="h-4 w-4 shrink-0 rounded-md bg-[var(--fg-disabled)]" />
              <span className="flex-1 text-fg-disabled">{label}</span>
              {token && <code className="text-caption text-fg-muted">{token}</code>}
            </div>
          ))}
        </div>
      </TutorialSection>

      {/* 2026-09-25 待辦總帳 B8:依平常底色決定滑過 / 按住。靜態列直接把狀態 class 疊上去畫出來(M15:不必真人滑過也截得到);
          不放「只會亮、點了沒反應」的示範卡 —— B12「要點了會有反應的才加」 */}
      <TutorialSection title="「底」的滑過 / 按住 — 底色不換,疊一層(bg-interaction-hover / -active)">
        <div className="grid max-w-lg grid-cols-3 gap-[var(--layout-space-loose)]">
          {BASE_SURFACE_DEMOS.map(({ base, name }) => (
            // @layout-space-magic-ok: 同一底色的三個狀態示範條(平常 / 滑過 / 按住)同質列距 —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 2eb5b433 同值)
            <div key={name} className="space-y-1">
              {BASE_STATE_DEMOS.map(({ state, layer }) => (
                <div
                  key={state}
                  data-color-demo={`${name}-${state}`}
                  // 狀態名 / token 名上下兩行(同本頁色票格 SwatchBg「名稱 → 說明」的堆疊),token 名拿整條寬、只在「-」處換行;
                  // 兩行之間 = 同一個文字塊的 label ↔ desc(body + caption = scanning,item-anatomy.spec.md「兩種閱讀模式」)。
                  // 2026-10-01 前是同一行左右排 + break-all:欄寬 160px 時 token 名被切在字中間(bg-interactio|n-hover)。
                  // @layout-space-magic-ok: 疊層示範條自身內距(樣本微幾何) —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 2eb5b433 同值)
                  className={`${base} ${layer} flex flex-col items-start gap-[var(--item-gap-label-desc-scanning)] rounded-md border border-border px-3 py-2 text-body`}
                >
                  <span>{state}</span>
                  {/* whitespace-normal:說明頁的 <code> 一律不斷行(src/globals.css);這裡的 token 名比示範條還寬,照上面的設計只在「-」處換行(2026-11-21 SIB-PV) */}
                  <code className="whitespace-normal text-caption text-fg-muted">{layer || base}</code>
                </div>
              ))}
            </div>
          ))}
        </div>
      </TutorialSection>

      <TutorialSection title="元件自己的填色 — 換成自己的下一階(以 secondary 為例)">
        <div className="grid max-w-lg grid-cols-3 gap-[var(--layout-space-loose)]">
          <SwatchBg bg="var(--secondary)"        label="平常" desc="bg-secondary(neutral-3)" />
          <SwatchBg bg="var(--secondary-hover)"  label="滑過" desc="bg-secondary-hover(neutral-4)" />
          <SwatchBg bg="var(--secondary-active)" label="按住" desc="bg-secondary-active(neutral-5)" />
        </div>
      </TutorialSection>
    </TutorialPage>
  ),
}
export const FunctionalHighlight: Story = {
  name: '反白與搜尋配對',
  render: () => (
    // 規則外框 = 共用教學頁元件(2026-10-20 T7 甲 / T8:原本手寫 section + h3 教學框)
    <TutorialPage>
      <TutorialRule paragraph={false} title="文字反白(::selection)">
        {/* 示範框寬 = 原本的整頁 max-w-xl(頁根不再自訂寬,BA-tutorial-width) */}
        <p data-selection-demo className="max-w-xl rounded-md border border-border bg-surface p-[var(--layout-space-loose)] text-body">
          第三季營收報告已於 10 月 14 日送交財務委員會審閱,附件包含分區銷售明細與年度預測修正。
        </p>
        <span className="block text-caption text-fg-muted">
          此段由 play 自動反白 — 底色 <code>--text-selection</code>(blue-5 @ 30% 半透明,字色不變)
        </span>
      </TutorialRule>
      <TutorialRule paragraph={false} title="頁內搜尋配對(Ctrl+F)">
        <p className="max-w-xl rounded-md border border-border bg-surface p-[var(--layout-space-loose)] text-body">
          搜尋「報表」:月度<mark className="rounded-md bg-search-match text-inherit">報表</mark>
          已歸檔;季度<mark className="rounded-md bg-search-match-current text-inherit">報表</mark>
          為目前所在配對,尚待審核;年度<mark className="rounded-md bg-search-match text-inherit">報表</mark>
          排定下週產出。
        </p>
        <span className="block text-caption text-fg-muted">
          全部配對 <code>bg-search-match</code>(amber-3)/ 目前這一筆 <code>bg-search-match-current</code>(淺色 amber-5;深色 amber 基準色 45% 半透明)— 雙檔制對齊 VS Code find 與瀏覽器原生慣例
        </span>
      </TutorialRule>
    </TutorialPage>
  ),
  play: async ({ canvasElement }) => {
    const target = canvasElement.querySelector('[data-selection-demo]')
    if (target) {
      const range = document.createRange()
      range.selectNodeContents(target)
      const selection = window.getSelection()
      selection?.removeAllRanges()
      selection?.addRange(range)
    }
  },
}

// ── 主題自管量測(test-only)───────────────────────────────────────────────
// color.spec.md「主題」的量測對象:`scripts/gates/browser/theme-switch-invariant.mjs` (b)。情境 = 產品的設定頁(BL-358 evidence[1]:
// Settings › Appearance 選 Light / Dark / 跟著系統):範例自己寫 `<html data-theme>`,寫法同平台 —— 算出的主題變了才寫
//(「跟著系統」與「深色」在系統深色下算出同一個值,不會再寫一次)。只給量測(story-rules.md「Technical probe visibility」)。
type ThemePreference = 'system' | 'light' | 'dark'
const DARK_SCHEME_QUERY = '(prefers-color-scheme: dark)'

function useSystemDark() {
  const [dark, setDark] = useState(() => typeof window !== 'undefined' && window.matchMedia(DARK_SCHEME_QUERY).matches)
  useEffect(() => {
    const query = window.matchMedia(DARK_SCHEME_QUERY)
    const update = () => setDark(query.matches)
    update()
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])
  return dark
}

function ThemePreferenceScene() {
  const [preference, setPreference] = useState<ThemePreference>('system')
  const systemDark = useSystemDark()
  const theme: DocumentTheme = preference === 'system' ? (systemDark ? 'dark' : 'light') : preference
  useEffect(() => {
    setDocumentTheme(theme)
  }, [theme])
  return (
    <SegmentedControl value={preference} onValueChange={(value) => setPreference(value as ThemePreference)} aria-label="主題">
      <SegmentedControlItem value="system">跟著系統</SegmentedControlItem>
      <SegmentedControlItem value="light">淺色</SegmentedControlItem>
      <SegmentedControlItem value="dark">深色</SegmentedControlItem>
    </SegmentedControl>
  )
}

/** 宣告自管主題:共用 decorator 不寫主題,工具列切換不蓋掉範例選的值 */
export const ThemeOwnedByStoryProbe: Story = {
  name: '主題自管量測',
  tags: ['test-only'],
  parameters: { themes: { disable: true } },
  render: () => <ThemePreferenceScene />,
}

/** 對照組:同一個範例沒宣告 —— decorator 照工具列寫,掛載時就把範例寫的主題蓋掉(theme-switch 閘 --selftest 必紅) */
export const ThemeOwnedByStoryUndeclaredProbe: Story = {
  name: '主題自管量測(對照組:沒宣告)',
  tags: ['test-only'],
  render: () => <ThemePreferenceScene />,
}
