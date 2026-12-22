import { useEffect, useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { SpecLabel } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ExampleCaption, ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'
import { DocText, TutorialPage, TutorialSection, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'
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
        component: '按鈕、狀態與文字依用途選色。只有標籤、頭像等單純區分類別的情境才直接選用原始色票。',
      },
    },
  },
}

export default meta
type Story = StoryObj

// ── Helpers ──────────────────────────────────────────────────────────────────

// 規則的內容是示範 + 它的 token 註記
const TutorialRule = createTutorialRule({ examples: true })

/** 色票 + 它的說明:狀態名 → token 名 → 用途,有什麼寫什麼 */
function SwatchBg({
  bg,
  state,
  token,
  desc,
  bordered = false,
}: {
  bg: string
  state?: string
  token: string
  desc?: string
  bordered?: boolean
}) {
  return (
    <ExampleGroup>
      <div
        className={`h-14 w-full rounded-md ${bordered ? 'border border-border' : ''}`}
        style={{ background: bg }}
      />
      {state && <SpecLabel as="div" tone="foreground">{state}</SpecLabel>}
      <SpecLabel as="div" className="font-mono">{token}</SpecLabel>
      {desc && <SpecLabel as="div">{desc}</SpecLabel>}
    </ExampleGroup>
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
    <ExampleGroup className="border-b border-border py-3 last:border-0">
      <p className={`text-body ${className}`}>
        此專案將永久刪除。
      </p>
      {/* @layout-space-magic-ok: 列內 token 名 ↔ 說明 12px —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 2eb5b433 同值) */}
      <SpecLabel as="div" className="flex gap-3">
        <SpecLabel className="font-mono whitespace-nowrap">{label}</SpecLabel>
        {desc}
      </SpecLabel>
    </ExampleGroup>
  )
}

/** 「底」三種層色 × 三個狀態(互動色 story 用;color.spec.md「Hover 換色配對總則」「底」列,待辦總帳 B8) */
const BASE_SURFACE_DEMOS = [
  { base: 'bg-canvas', name: 'canvas' },
  { base: 'bg-surface', name: 'surface' },
  { base: 'bg-surface-raised', name: 'surface-raised' },
] as const
const BASE_STATE_DEMOS = [
  { state: '平常', suffix: '', layer: '' },
  { state: '滑過', suffix: '-hover', layer: 'bg-interaction-hover' },
  { state: '按住', suffix: '-active', layer: 'bg-interaction-active' },
] as const

// ── 1. Primitives ────────────────────────────────────────────────────────────

export const Primitives: Story = {
  name: '原始色票',
  parameters: {
    docs: {
      description: {
        story: '第 6 階是各色的基準。滑過色票可查看完整名稱，箭頭標出對應的用途。',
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
      <TutorialPage>
        {/* @layout-space-magic-ok: primitive 色階表同質列距 —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 2eb5b433 同值) */}
        <div className="max-w-176 space-y-1">
          {/* @layout-space-magic-ok: 色階表表頭列幾何 —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 2eb5b433 同值) */}
          <div className="grid pb-2 border-b border-border mb-2" style={{ gridTemplateColumns: '224px repeat(9, 1fr)' }}>
            <SpecLabel>色相</SpecLabel>
            {[1,2,3,4,5,6,7,8,9].map(n => (
              <SpecLabel key={n} className="text-center">{n}</SpecLabel>
            ))}
          </div>
          {HUES.map(({ name, suffix = '' }) => {
            const semantic = SEMANTIC_MAP[name]
            return (
              // @layout-space-magic-ok: 色階表同質列(欄距 / 列內距) —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 2eb5b433 同值)
              <div key={name} className="grid items-center gap-x-1 py-0.5" style={{ gridTemplateColumns: '224px repeat(9, 1fr)' }}>
                {/* @layout-space-magic-ok: 色階名 ↔ 「→ 語義 token」行內註記 —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 2eb5b433 同值) */}
                <div className="flex items-center gap-1.5 truncate">
                  <SpecLabel>{name}</SpecLabel>
                  {semantic && <SpecLabel>→ {semantic}</SpecLabel>}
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
        <DocText>neutral 顯示不透明色票（-opaque）。沒有箭頭的顏色可用來區分圖表或標籤類別。</DocText>
      </TutorialPage>
    )
  },
}

// ── 2. Surface ───────────────────────────────────────────────────────────────

export const Surface: Story = {
  name: '表面層',
  parameters: {
    docs: {
      description: {
        story: '從下到上依序是頁面、內容區和浮層。遮罩、提示框與照片上的按鈕另有專用底色。',
      },
    },
  },
  render: () => (
    <div className="max-w-xl space-y-[var(--layout-space-loose)]">
      <div className="grid grid-cols-3 gap-[var(--layout-space-loose)]">
        <SwatchBg bg="var(--canvas)"         bordered token="bg-canvas"         desc="頁面最底層背景" />
        <SwatchBg bg="var(--surface)"        bordered token="bg-surface"        desc="卡片、側欄、表格" />
        <SwatchBg bg="var(--surface-raised)" bordered token="bg-surface-raised" desc="對話框、浮動面板、選單" />
      </div>
      <div className="grid grid-cols-3 gap-[var(--layout-space-loose)]">
        <SwatchBg bg="var(--overlay)" bordered token="bg-overlay" desc="對話框後方的遮罩" />
        <ExampleGroup>
          <div className="h-14 w-full rounded-md flex items-center justify-center" style={{ background: 'var(--tooltip)' }}>
            <span className="text-caption text-on-emphasis">提示文字</span>
          </div>
          <SpecLabel as="div" className="font-mono">bg-tooltip</SpecLabel>
          <SpecLabel as="div">提示框的不透明底色</SpecLabel>
        </ExampleGroup>
        {/* 半透明的白,墊在深色上才看得出透明度 */}
        <SwatchBg
          bg="linear-gradient(var(--surface-on-photo), var(--surface-on-photo)), var(--tooltip)"
          token="bg-surface-on-photo"
          desc="照片、影片上的按鈕"
        />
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
        story: '用同一句話比較主要、次要、弱化與停用文字。深色底上的文字另用 `text-on-emphasis`。',
      },
    },
  },
  render: () => (
    <div className="max-w-xl">
      <SwatchText className="text-foreground"   label="text-foreground"   desc="主要文字、一般資訊" />
      <SwatchText className="text-fg-secondary" label="text-fg-secondary" desc="次要資訊、輔助說明" />
      <SwatchText className="text-fg-muted"     label="text-fg-muted"     desc="輸入提示、附註、次要圖示" />
      <SwatchText className="text-fg-disabled"  label="text-fg-disabled"  desc="停用文字" />
      {/* @layout-space-magic-ok: 反白文字示範條自身內距 / 槽距(樣本微幾何) —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 2eb5b433 同值) */}
      <div className="mt-[var(--layout-space-loose)] flex items-center gap-3 px-3 py-2 rounded-md" style={{ backgroundColor: 'var(--primary)' }}>
        <span style={{ color: 'var(--on-emphasis)' }} className="text-body font-medium">text-on-emphasis</span>
        <SpecLabel style={{ color: 'var(--on-emphasis)' }}>用於彩色頭像、步驟編號等飽和底色</SpecLabel>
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
        story: '主要操作用 `primary`，進行中等資訊狀態用 `info`。要鋪淡色背景時，選相對應的 `-subtle`。',
      },
    },
  },
  render: () => (
    // 段落 = 共用教學頁元件的 TutorialSection(2026-10-20 T7 甲:Tokens / Patterns 文件頁與教學頁同一層段落;原本 space-y-loose 讓段落之間與段落內一樣 16px)
    <TutorialPage>

      {/* Action */}
      <TutorialSection title="主要操作">
        <div className="grid grid-cols-2 gap-[var(--layout-space-loose)] max-w-xs">
          <SwatchBg bg="var(--primary)"        token="bg-primary"        desc="按鈕、連結與焦點框" />
          <SwatchBg bg="var(--primary-subtle)" bordered token="bg-primary-subtle" desc="選取時的淡色背景" />
        </div>
      </TutorialSection>

      {/* Status */}
      <TutorialSection title="狀態">
        <div className="grid max-w-2xl grid-cols-2 gap-[var(--layout-space-loose)] sm:grid-cols-4">
          {[
            ['info', '資訊與進度'],
            ['error', '錯誤與危險'],
            ['success', '成功'],
            ['warning', '警告'],
          ].map(([role, label]) => (
            <div key={role} className="flex flex-col gap-[var(--layout-space-tight)]">
              <SwatchBg bg={`var(--${role})`} token={`bg-${role}`} desc={label} />
              <SwatchBg bg={`var(--${role}-subtle)`} bordered token={`bg-${role}-subtle`} desc={`${label}的淡底`} />
            </div>
          ))}
        </div>
      </TutorialSection>

      {/* Other */}
      <TutorialSection title="通知與品牌">
        <div className="grid grid-cols-2 gap-[var(--layout-space-loose)] max-w-xs">
          <SwatchBg bg="var(--notification)" token="bg-notification" desc="未讀數與通知點" />
          <SwatchBg bg="var(--brand)"        token="bg-brand"        desc="固定品牌色" />
        </div>
      </TutorialSection>

      {/* Border */}
      <TutorialSection title="邊框與分隔線">
        {/* @layout-space-magic-ok: 邊框樣本兩列同質列距 10px —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 2eb5b433 同值) */}
        <div className="space-y-2.5">
          {[
            { label: 'border-border',  desc: '元件標準邊框',   style: { border: '2px solid var(--border)' } },
            { label: 'border-divider', desc: '分隔線', style: { borderBottom: '2px solid var(--divider)' } },
          ].map(({ label, desc, style }) => (
            // @layout-space-magic-ok: 邊框樣本列列內(樣本 ↔ 名稱) —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 2eb5b433 同值)
            <div key={label} className="flex items-center gap-4">
              <div className="h-10 w-24 rounded-md bg-surface" style={style} />
              <div>
                <SpecLabel className="font-mono">{label}</SpecLabel>
                {/* @layout-space-magic-ok: 行內 token 名 ↔ 說明 8px,與 radius.stories 各段標頭同值 —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 2eb5b433 同值) */}
                <SpecLabel className="ml-2">{desc}</SpecLabel>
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
        story: '先看原本的背景，再比較滑過與按住。透明區塊加底色，頁面與浮層疊一層色，已有填色的元件換成對應的狀態色。',
      },
    },
  },
  render: () => (
    // 段落 = TutorialSection(2026-10-20 T7 甲);開頭五組語義色互動狀態沒有段名,是頁裡的第一塊,五組之間照舊 loose
    // 各塊寬 = 原本的整頁 max-w-lg(頁根不再自訂寬,BA-tutorial-width):三欄色票 / 示範列不跟著頁拉寬
    <TutorialPage>
      <div className="flex max-w-lg flex-col gap-[var(--layout-space-loose)]">
        {[
          ['primary', '主要操作'],
          ['info', '資訊'],
          ['error', '錯誤'],
          ['success', '成功'],
          ['warning', '警告'],
        ].map(([prefix, name]) => (
          <ExampleGroup key={prefix}>
            <SpecLabel as="div" tone="foreground">{name}</SpecLabel>
            <div className="grid grid-cols-3 gap-[var(--layout-space-loose)]">
              {BASE_STATE_DEMOS.map(({ state, suffix }) => {
                const token = prefix + suffix
                return <SwatchBg key={token} bg={`var(--${token})`} state={state} token={`bg-${token}`} />
              })}
            </div>
          </ExampleGroup>
        ))}
      </div>

      {/* Ghost */}
      <TutorialSection title="透明背景與持續選取">
        {/* @layout-space-magic-ok: Neutral Interaction 同質示範列列距 —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 2eb5b433 同值) */}
        <div className="max-w-lg space-y-1">
          {[
            { label: '平常（透明）', bg: 'transparent',                    token: '' },
            { label: '滑過',         bg: 'var(--neutral-hover)',        token: 'bg-neutral-hover' },
            { label: '按住', bg: 'var(--neutral-active)', token: 'bg-neutral-active' },
            { label: '已選取',   bg: 'var(--neutral-selected)',     token: 'bg-neutral-selected' },
            { label: '已選取再滑過（切換鈕）', bg: 'var(--neutral-selected-hover)', token: 'bg-neutral-selected-hover' },
            { label: '已選取再按住', bg: 'var(--neutral-selected-active)', token: 'bg-neutral-selected-active' },
            { label: '停用',      bg: 'var(--bg-disabled)',          token: 'bg-disabled' },
          ].map(({ label, bg, token }) => (
            <div
              key={label}
              // @layout-space-magic-ok: 同質互動示範列(列內距 / 槽距) —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 2eb5b433 同值)
              className="flex items-center gap-3 rounded-md px-3 py-2 text-body"
              style={{ background: bg }}
            >
              <span className="h-4 w-4 shrink-0 rounded-md bg-[var(--fg-disabled)]" />
              <span className="flex-1"><SpecLabel tone="foreground">{label}</SpecLabel></span>
              {token && <SpecLabel className="font-mono">{token}</SpecLabel>}
            </div>
          ))}
        </div>
      </TutorialSection>

      {/* 2026-09-25 待辦總帳 B8:依平常底色決定滑過 / 按住。靜態列直接把狀態 class 疊上去畫出來(M15:不必真人滑過也截得到);
          不放「只會亮、點了沒反應」的示範卡 —— B12「要點了會有反應的才加」 */}
      <TutorialSection title="頁面與容器保留底色，再疊上互動色">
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
                  <span><SpecLabel tone="foreground">{state}</SpecLabel></span>
                  <SpecLabel className="font-mono">{layer || base}</SpecLabel>
                </div>
              ))}
            </div>
          ))}
        </div>
      </TutorialSection>

      <TutorialSection title="已有填色的元件直接換色">
        <div className="grid max-w-lg grid-cols-3 gap-[var(--layout-space-loose)]">
          <SwatchBg bg="var(--secondary)"        state="平常" token="bg-secondary" />
          <SwatchBg bg="var(--secondary-hover)"  state="滑過" token="bg-secondary-hover" />
          <SwatchBg bg="var(--secondary-active)" state="按住" token="bg-secondary-active" />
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
      <TutorialRule title="選取文字">
        {/* 示範框寬 = 原本的整頁 max-w-xl(頁根不再自訂寬,BA-tutorial-width) */}
        <p data-selection-demo className="max-w-xl rounded-md border border-border bg-surface px-[var(--layout-space-loose)] pt-[var(--layout-space-tight)] pb-[var(--layout-space-loose)] text-body">
          第三季營收報告已送交審閱。
        </p>
        <ExampleCaption>
          反白只改底色（<code>--text-selection</code>），保留字色。
        </ExampleCaption>
      </TutorialRule>
      <TutorialRule title="頁內搜尋「報表」">
        <p className="max-w-xl rounded-md border border-border bg-surface px-[var(--layout-space-loose)] pt-[var(--layout-space-tight)] pb-[var(--layout-space-loose)] text-body">
          月度<mark className="rounded-md bg-search-match text-inherit">報表</mark>
          已歸檔，季度<mark className="rounded-md bg-search-match-current text-inherit">報表</mark>
          待審核，年度<mark className="rounded-md bg-search-match text-inherit">報表</mark>
          排定下週產出。
        </p>
        <ExampleCaption>
          一般結果用 <code>bg-search-match</code>。目前停在第二筆，改用 <code>bg-search-match-current</code>。
        </ExampleCaption>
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
