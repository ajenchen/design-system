import React from 'react'
import { cn } from '@/lib/utils'
import { SectionTitle, SectionDescription, SPEC_HEADING_GAP, SPEC_HEADING_GAP_PARAGRAPH, specHeadingContent, specHeadingWatched, useHeadingContent } from '../examples/tutorial-page'

/**
 * Shared helper components for all `*.anatomy.stories.tsx` files.
 *
 * Canonical definitions picked from Button/button.anatomy.stories.tsx and
 * Slider/slider.anatomy.stories.tsx. Before duplicating these helpers locally,
 * consider whether the shared version meets your need — visual consistency
 * across anatomy stories is intentional.
 *
 * If you must diverge locally, add a comment explaining why.
 */

/**
 * 設計規格頁的小標與說明(2026-10-27 A4;長相與 `ExampleSection` 同一份 —— `SectionTitle` / `SectionDescription`)。
 * 這兩個是兄弟節點、各頁直接排在內容前面,所以間距用下方 margin 給(其他地方一律用 `ExampleSection` 的外層 gap):
 * - 小標 ↔ 它自己的說明 = 2px(`--item-gap-label-desc-scanning`,text-h6 + text-caption 正是 item-anatomy scanning 那一型);
 * - 區塊(預設):標題區(小標 + 說明)→ 內容看底下幾塊(2026-11-11,layoutSpace.spec.md 規則 3「標題區 → 內容」;2026-11-17 起規則是照順序問三題,
 *   「幾塊」是文件頁的自動近似):只有一塊(一張表、一張圖、一個元件 ≈ 那個位置只可能放一個東西)= `--layout-space-tight`;
 *   兩塊以上(會有好幾個的)= `--layout-space-loose`(user 2026-10-21 A4 甲;好幾個示範塊彼此只隔 tight 也算兩塊以上 —— user 2026-11-12)。
 *   幾塊由 tutorial-page.tsx `headingContentOf` 數(數「自己之後、下一個小標之前」的兄弟節點),值也只寫在那裡(`SPEC_HEADING_GAP`)。
 * - 段落(`<H3 paragraph>`):底下是一段純文字 / 清單 → 標題區 → 文字 = `--layout-space-tight`(內容之間本來就是 tight,
 *   同 tutorial-page.tsx `createTutorialRule` 不給 `examples` 那種規則)。之前寫死 `mb-2` / `mb-4`(8 / 16,不跟密度)。
 */
export const H3 = ({ children, paragraph }: { children: React.ReactNode; paragraph?: boolean }) => {
  const ref = React.useRef<HTMLHeadingElement>(null)
  // 緊接著自己的說明 → 標題區的尾巴是說明,幾塊由說明判;段落一律 tight,不判
  useHeadingContent(ref, (el) => (paragraph || el.nextElementSibling?.hasAttribute('data-spec-desc') ? null : specHeadingContent(el)), specHeadingWatched)
  return (
    <SectionTitle
      ref={ref}
      data-spec-heading={paragraph ? 'paragraph' : 'block'}
      className={cn(
        paragraph ? SPEC_HEADING_GAP_PARAGRAPH : SPEC_HEADING_GAP,
        // 緊接著自己的說明 → 2px(說明的下方再給標題區 → 內容的距離)
        'has-[+[data-spec-desc]]:mb-[var(--item-gap-label-desc-scanning)]',
      )}
    >
      {children}
    </SectionTitle>
  )
}

export const Desc = ({ children }: { children: React.ReactNode }) => {
  const ref = React.useRef<HTMLParagraphElement>(null)
  useHeadingContent(ref, (el) => (el.previousElementSibling?.getAttribute('data-spec-heading') === 'paragraph' ? null : specHeadingContent(el)), specHeadingWatched)
  return (
    <SectionDescription
      ref={ref}
      data-spec-desc=""
      className={cn(SPEC_HEADING_GAP, '[[data-spec-heading=paragraph]+&]:mb-[var(--layout-space-tight)]')}
    >
      {children}
    </SectionDescription>
  )
}

export const Td = ({ children, mono, className }: { children: React.ReactNode; mono?: boolean; className?: string }) => (
  <td className={`border border-border px-3 py-1.5 text-caption ${mono ? 'font-mono' : ''} ${className ?? ''}`}>{children}</td>
)

export const Th = ({ children }: { children?: React.ReactNode }) => (
  <th className="border border-border px-3 py-1.5 text-caption text-fg-secondary bg-muted text-left">{children}</th>
)

/**
 * Token color preview swatch.
 * - `transparent` / `none` / `—` → checkerboard pattern (communicates "no color")
 * - `white` → literal #fff (CSS var won't resolve to white in all themes)
 * - `--token-name` → `var(--token-name)` via backgroundColor(token 要存在而且是顏色;anatomy-chip-palette-invariant.mjs)
 * - 其他(`oklch(…)` 等色值)→ 直接當顏色畫
 */
export const Swatch = ({ value, size = 'sm' }: { value: string; size?: 'sm' | 'md' }) => {
  const s = size === 'sm' ? 'w-3 h-3' : 'w-4 h-4'
  if (value === 'transparent' || value === 'none' || value === '—') {
    return (
      <span
        className={`${s} rounded-md shrink-0 border border-border inline-block align-middle`}
        style={{
          backgroundImage:
            'linear-gradient(45deg,#ddd 25%,transparent 25%,transparent 75%,#ddd 75%),linear-gradient(45deg,#ddd 25%,transparent 25%,transparent 75%,#ddd 75%)',
          backgroundSize: '6px 6px',
          backgroundPosition: '0 0,3px 3px',
        }}
      />
    )
  }
  return (
    <span
      className={`${s} rounded-md shrink-0 border border-black/10 inline-block align-middle`} /* @token-registry-ok: 色票外框要在任何色票(含白、含暗色主題)上都看得到,刻意不跟主題換;語意框色 border-border 疊在同色色票上會消失;2026-12-20 複查:理由成立 */
      style={{ backgroundColor: value === 'white' ? '#fff' : value.startsWith('--') ? `var(${value})` : value }}
    />
  )
}

export const TokenCell = ({ token, display }: { token: string; display?: string }) => (
  <span className="inline-flex items-center gap-1.5">
    <Swatch value={token} size="sm" />
    <span className="font-mono">{display ?? token}</span>
  </span>
)

/* ═══════════════════════════════════════════════════════════════════════════
   設計規格頁「元件檢閱器 / 色彩對照表」的小工具(2026-10-27 BA-helper-dedup)
   原本各頁逐字抄一份(scripts/data/story-helper-duplication-baseline.json:TkVal 16 份、PropRow 12 + 2 份、BpZone 10 份、
   Swatch 9 + 3 + 2 份、TokenAnnotation 3 + 2 份、SizeSpec 3 份、Z 2 份)。收成這一份;各頁改 import 由各家族的 *-dedup 項做,
   改用後逐則像素 0 差(預設值與各抄本相同;抄本之間本來就不同的地方用參數保留,寫在各支的說明)。
   ═══════════════════════════════════════════════════════════════════════════ */

/** 說明小字的字色(color.spec.md「文字 / Icon 層級」):附註、標籤 = muted;token 名這類次要資訊 = secondary;面板標題 = foreground。 */
const SPEC_LABEL_TONE = { muted: 'text-fg-muted', secondary: 'text-fg-secondary', foreground: 'text-foreground' } as const

export interface SpecLabelProps extends React.HTMLAttributes<HTMLElement> {
  as?: 'span' | 'p' | 'div'
  tone?: keyof typeof SPEC_LABEL_TONE
}

/**
 * 設計規格頁的說明小字:列名、小標、附註、token 名與解析值都用這一個。
 * 字級只寫在這裡 = `text-caption`(typography.spec.md「Token 表」:圖表附註、標籤文字、元件內次要說明)。
 * 之前各頁手寫 9 / 10 / 11 / 12px 四種任意值共四百多處,同一種標籤在同一頁就有兩種大小。
 * `className` 只放寬度、排版與字重,不放字級(scripts/gates/static/story-layer-drift-invariant.mjs (d) 擋)。
 */
export const SpecLabel = ({ as: Tag = 'span', tone = 'muted', className, ...rest }: SpecLabelProps) => (
  <Tag className={cn('text-caption', SPEC_LABEL_TONE[tone], className)} {...rest} />
)

/** 檢閱器面板裡一組屬性的小標(色彩 / 尺寸 / 文字 …)。 */
export const PropGroupTitle = ({ children }: { children: React.ReactNode }) => (
  <div className="py-2 border-b border-divider"><SpecLabel className="font-semibold">{children}</SpecLabel></div>
)

/** token 名(主)+ 解析值(次):檢閱器的值欄。 */
export const TkVal = ({ token, value }: { token: string; value?: string }) => (
  <div className="flex flex-col gap-0.5">
    <SpecLabel tone="secondary" className="font-mono">{token}</SpecLabel>
    {value && <SpecLabel className="font-mono">{value}</SpecLabel>}
  </div>
)

/**
 * 檢閱器的一列:左欄標籤(可帶色點)+ 右欄值。
 * `labelTone`:12 份抄本的標籤是 `text-fg-muted`(預設);Combobox / Tag 兩份在 169c33de(2026-06-11 deep audit)改成
 * `text-fg-secondary` —— 兩種並存是既有的不一致,收成一份時用參數保留現況(要不要統一另案,不在 0 像素差的去重範圍)。
 */
export const PropRow = ({
  label,
  dot,
  labelTone = 'muted',
  labelClassName,
  children,
}: {
  label: string
  dot?: string
  labelTone?: 'muted' | 'secondary'
  /** 只給標籤欄寬(預設 `w-20`):標籤是一整個屬性名、放不下會斷行時加寬,同一組每一列給同一個值。 */
  labelClassName?: string
  children: React.ReactNode
}) => (
  <div className="flex items-start gap-3 py-2 border-b border-divider last:border-b-0">
    {/* 標籤與值同字級,第一行自然對齊(以前標籤 11px、值 12px,靠 pt-0.5 補) */}
    <SpecLabel tone={labelTone} className={cn('font-medium w-20 shrink-0 flex items-center gap-1.5', labelClassName)}>
      {dot && <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: dot }} />}
      {label}
    </SpecLabel>
    <SpecLabel as="div" tone="secondary" className="flex-1 min-w-0 font-mono">{children}</SpecLabel>
  </div>
)

/** 結構圖的區塊色(底 / 虛線框 / 字)。 */
export interface ZoneColor {
  bg: string
  border: string
  text: string
}

/**
 * 結構圖區塊色的唯一來源:底 = step-2、虛線框 = step-6、字 = step-8,三階都跟著深淺主題換(primitives.css)。
 * 各頁自己的色表只決定「哪個零件用哪個色相」,值從這裡取;寫死 hex / rgba 的字色在深色主題會變成深字疊深底
 * (機械:scripts/gates/static/anatomy-chip-palette-invariant.mjs)。
 * `dim` = 尺寸標註線與外框(不是區塊),`outline` 是它的淡色版。
 */
export const ZONE_COLORS = {
  lime: { bg: 'var(--color-lime-2)', border: 'var(--color-lime-6)', text: 'var(--color-lime-8)' }, // @primitive-color-allow: 結構圖區塊色的唯一來源,三階隨深淺主題換
  blue: { bg: 'var(--color-blue-2)', border: 'var(--color-blue-6)', text: 'var(--color-blue-8)' }, // @primitive-color-allow: 結構圖區塊色的唯一來源,三階隨深淺主題換
  amber: { bg: 'var(--color-amber-2)', border: 'var(--color-amber-6)', text: 'var(--color-amber-8)' }, // @primitive-color-allow: 結構圖區塊色的唯一來源,三階隨深淺主題換
  purple: { bg: 'var(--color-purple-2)', border: 'var(--color-purple-6)', text: 'var(--color-purple-8)' }, // @primitive-color-allow: 結構圖區塊色的唯一來源,三階隨深淺主題換
  red: { bg: 'var(--color-red-2)', border: 'var(--color-red-6)', text: 'var(--color-red-8)' }, // @primitive-color-allow: 結構圖區塊色的唯一來源,三階隨深淺主題換
  magenta: { bg: 'var(--color-magenta-2)', border: 'var(--color-magenta-6)', text: 'var(--color-magenta-8)' }, // @primitive-color-allow: 結構圖區塊色的唯一來源,三階隨深淺主題換
  turquoise: { bg: 'var(--color-turquoise-2)', border: 'var(--color-turquoise-6)', text: 'var(--color-turquoise-8)' }, // @primitive-color-allow: 結構圖區塊色的唯一來源,三階隨深淺主題換
  dim: { bg: 'var(--error-subtle)', outline: 'var(--color-deep-orange-2)', text: 'var(--error-text)' }, // @primitive-color-allow: 結構圖區塊色的唯一來源,三階隨深淺主題換
}

/**
 * Input / DatePicker 設計規格頁的區塊色(邊距 / 圖示 / 間距 / 輸入區 / 動作 / 尺寸標註);兩頁原本各抄一份逐字相同的 `Z`。
 * 其他頁的 `Z` 鍵各不相同(各頁自己的結構),鍵不併進來,值一律取 `ZONE_COLORS`。
 */
export const INPUT_ZONES = {
  pad: ZONE_COLORS.lime,
  icon: ZONE_COLORS.blue,
  gap: ZONE_COLORS.amber,
  input: ZONE_COLORS.purple,
  action: ZONE_COLORS.red,
  dim: ZONE_COLORS.dim,
}

/**
 * 結構圖的一個區塊(虛線左右框、置中標籤 + 小字註記)。`w` 是最小寬度:字放不下時區塊跟著字變寬,不裁字、不撐出框
 * (圖本來就是示意比例)。
 * 小字註記淡化 = 色彩 token `text-fg-muted`(2026-10-28 BA-opacity:原本區塊色 + `opacity-70`;opacity.spec.md 的 opacity 只給 disabled 一個 role)。
 */
export const BpZone = ({ w, color, label, sub }: { w: number; color: ZoneColor; label: string; sub?: string }) => (
  <div className="flex flex-col items-center justify-center shrink-0 gap-0.5 px-1 whitespace-nowrap"
    style={{ minWidth: w, height: '100%', background: color.bg, borderLeft: `1.5px dashed ${color.border}`, borderRight: `1.5px dashed ${color.border}` }}>
    <span className="text-caption font-mono font-bold" style={{ color: color.text }}>{label}</span>
    {sub && <SpecLabel className="font-mono">{sub}</SpecLabel>}
  </div>
)

/** Input / LinkInput / NumberInput 設計規格頁的尺寸列(三頁原本各抄一份逐字相同的 `SizeSpec`)。 */
export interface FieldSizeSpec {
  heightToken: string; height: string
  pxToken: string; px: number
  gapToken: string; gap: number
  fontToken: string; font: string
  icon: number
  actionHover: number
}

/**
 * 色彩對照表格子底下的 token 註記:bg / text / border(+ 有 `icon` 時多一列 icon)。
 * 兩種抄本的差別只在有沒有 icon 那一列(Combobox / DatePicker 的 ColorSpec 有 icon;Button / DropdownMenu / LinkInput 沒有),
 * 由傳入的物件有沒有 `icon` 決定,不另開參數。
 * 標籤與 token 名是兩種字體,同字級也要對基線;置中對齊會因字體量度不同差 1px。
 */
export const TokenAnnotation = ({ colors }: { colors: { bg: string; text: string; border: string; icon?: string } }) => (
  <div className="flex flex-col gap-0.5 mt-2">
    {(colors.icon === undefined
      ? ([['bg', 'bg'], ['text', 'text'], ['border', 'bdr']] as const)
      : ([['bg', 'bg'], ['text', 'text'], ['border', 'bdr'], ['icon', 'icon']] as const)
    ).map(([key, label]) => (
      <span key={key} className="inline-flex items-center gap-1 text-caption">
        <Swatch value={colors[key] ?? ''} size="sm" />
        <span className="inline-flex items-baseline gap-1">
          <span className="text-fg-muted w-7 shrink-0">{label}</span>
          <span className="font-mono text-fg-secondary">{colors[key]}</span>
        </span>
      </span>
    ))}
  </div>
)
