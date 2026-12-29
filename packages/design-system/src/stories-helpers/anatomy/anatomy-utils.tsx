// @story-baseline-allow: 說明頁自己的排版小工具(標題、說明、表格、規格標註),不是產品元件,沒有可對照的範例;樣子的正本是 stories-helpers/document.css(複查 2026-12-22)
import React from 'react'
import { useLayoutEffect } from '@/design-system/hooks/effects'
import { cn } from '@/lib/utils'

export { DocDetails, DocPre, DocText, DocTable, Td, Th } from '../examples/document'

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

export interface SpecLabelProps extends React.HTMLAttributes<HTMLElement> {
  as?: 'span' | 'p' | 'div'
  /** 只給檢閱器面板的標題;不給 = 標籤的字色(color.spec.md「文字 / Icon 層級」的結構標籤)。 */
  tone?: 'foreground'
  /** 小標:替底下或右邊那一塊命名的標籤(面板標題、列名、圖例的名稱)。 */
  strong?: boolean
  /** token 名、prop 名與解析值。 */
  mono?: boolean
}

/**
 * 設計規格頁的標籤:列名、小標、token 名與解析值都用這一個。一句話以上的說明用 `DocText`,緊貼一塊範例的說明用 `ExampleCaption`。
 * 樣子 = 文件樣式的標籤(stories-helpers/document.css `document-label`)。
 * 之前各頁手寫 9 / 10 / 11 / 12px 四種任意值共四百多處,同一種標籤在同一頁就有兩種大小。
 * 粗細、字體、字色只有上面三個選項;跟上下文的距離由 `ExampleGroup` / `ExampleSection` 或外層的排版給。
 * `className` 只放寬度、排版與區塊外框(scripts/gates/static/story-layer-drift-invariant.mjs (f) 擋其餘)。
 */
export const SpecLabel = ({ as: Tag = 'span', tone, strong, mono, className, ...rest }: SpecLabelProps) => (
  <Tag
    className={cn('document-label', tone && 'document-label-foreground', strong && 'document-label-strong', mono && 'document-label-mono', className)}
    {...rest}
  />
)

/** 檢閱器面板裡一組屬性的小標(色彩 / 尺寸 / 文字 …)。 */
export const PropGroupTitle = ({ children }: { children: React.ReactNode }) => (
  <div className="py-2 border-b border-divider"><SpecLabel strong>{children}</SpecLabel></div>
)

/**
 * 長度 token(或 `calc(…)`)在目前密度下的 px。切換密度就跟著變,不把兩種密度的數字並列寫死(anatomy-standard.md「設計規格品質規則」)。
 * 量的是一個看不見的方塊的寬,值永遠跟 CSS 算出來的一樣。
 */
export const LivePx = ({ length }: { length: string }) => {
  const probe = React.useRef<HTMLSpanElement>(null)
  const [px, setPx] = React.useState<number>()
  useLayoutEffect(() => {
    const el = probe.current
    if (!el) return
    const measure = () => setPx(Math.round(el.getBoundingClientRect().width))
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [length])
  return (
    <span className="relative whitespace-nowrap">
      <span ref={probe} aria-hidden className="absolute invisible h-0" style={{ width: length.startsWith('--') ? `var(${length})` : length }} />
      {px === undefined ? '' : `${px} px`}
    </span>
  )
}

/** token 名(主)+ 解析值(次):檢閱器的值欄。 */
export const TkVal = ({ token, value }: { token: string; value?: React.ReactNode }) => (
  <div className="flex flex-col gap-0.5">
    <SpecLabel mono>{token}</SpecLabel>
    {value && <SpecLabel mono>{value}</SpecLabel>}
  </div>
)

/**
 * 檢閱器的一列:左欄標籤(可帶色點)+ 右欄值。
 */
export const PropRow = ({
  label,
  dot,
  labelClassName,
  children,
}: {
  label: string
  dot?: string
  /** 只給標籤欄寬(預設 `w-20`):標籤是一整個屬性名、放不下會斷行時加寬,同一組每一列給同一個值。 */
  labelClassName?: string
  children: React.ReactNode
}) => (
  <div className="flex items-start gap-3 py-2 border-b border-divider last:border-b-0">
    {/* 標籤與值同字級,第一行自然對齊(以前標籤 11px、值 12px,靠 pt-0.5 補) */}
    <SpecLabel strong className={cn('w-20 shrink-0 flex items-center gap-1.5', labelClassName)}>
      {dot && <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: dot }} />}
      {label}
    </SpecLabel>
    <SpecLabel as="div" mono className="flex-1 min-w-0">{children}</SpecLabel>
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
  lime: { bg: 'var(--color-lime-2)', border: 'var(--color-lime-6)', text: 'var(--color-lime-8)' }, // @primitive-color-allow: 結構圖區塊色的唯一來源(M17),三階隨深淺主題換
  blue: { bg: 'var(--color-blue-2)', border: 'var(--color-blue-6)', text: 'var(--color-blue-8)' }, // @primitive-color-allow: 結構圖區塊色的唯一來源(M17),三階隨深淺主題換
  amber: { bg: 'var(--color-amber-2)', border: 'var(--color-amber-6)', text: 'var(--color-amber-8)' }, // @primitive-color-allow: 結構圖區塊色的唯一來源(M17),三階隨深淺主題換
  purple: { bg: 'var(--color-purple-2)', border: 'var(--color-purple-6)', text: 'var(--color-purple-8)' }, // @primitive-color-allow: 結構圖區塊色的唯一來源(M17),三階隨深淺主題換
  red: { bg: 'var(--color-red-2)', border: 'var(--color-red-6)', text: 'var(--color-red-8)' }, // @primitive-color-allow: 結構圖區塊色的唯一來源(M17),三階隨深淺主題換
  magenta: { bg: 'var(--color-magenta-2)', border: 'var(--color-magenta-6)', text: 'var(--color-magenta-8)' }, // @primitive-color-allow: 結構圖區塊色的唯一來源(M17),三階隨深淺主題換
  turquoise: { bg: 'var(--color-turquoise-2)', border: 'var(--color-turquoise-6)', text: 'var(--color-turquoise-8)' }, // @primitive-color-allow: 結構圖區塊色的唯一來源(M17),三階隨深淺主題換
  dim: { bg: 'var(--error-subtle)', outline: 'var(--color-deep-orange-2)', text: 'var(--error-text)' }, // @primitive-color-allow: 結構圖區塊色的唯一來源(M17),三階隨深淺主題換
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
 * 小字註記用標籤的字色,不用透明度淡化(opacity.spec.md 的 opacity 只給 disabled 一個 role)。
 */
export const BpZone = ({ w, color, label, sub }: { w: number; color: ZoneColor; label: string; sub?: string }) => (
  <div className="flex flex-col items-center justify-center shrink-0 gap-0.5 px-1 whitespace-nowrap"
    style={{ minWidth: w, height: '100%', background: color.bg, borderLeft: `1.5px dashed ${color.border}`, borderRight: `1.5px dashed ${color.border}` }}>
    <SpecLabel strong mono style={{ color: color.text }}>{label}</SpecLabel>
    {sub && <SpecLabel mono>{sub}</SpecLabel>}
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
 * 色彩對照表格子底下的 token 註記,一列一個顏色。預設 bg / text / border(傳入的物件有 `icon` 時多一列 icon);
 * 元件的顏色不是這幾個(例:核取方塊的 indicator、輸入框的 placeholder)→ 用 `rows` 給「鍵, 標籤」。
 * 標籤與 token 名是兩種字體,同字級也要對基線;置中對齊會因字體量度不同差 1px。
 */
export function TokenAnnotation<K extends string>({ colors, rows }: { colors: Partial<Record<K, string>>; rows?: ReadonlyArray<readonly [K, string]> }) {
  const byKey = colors as Partial<Record<string, string>>
  const list = rows ?? ([['bg', 'bg'], ['text', 'text'], ['border', 'bdr'], ['icon', 'icon']] as const).filter(([key]) => key !== 'icon' || byKey.icon !== undefined)
  return (
    <div className="flex flex-col gap-0.5 mt-2">
      {list.map(([key, label]) => (
        <SpecLabel key={key} className="inline-flex items-center gap-1">
          <Swatch value={byKey[key] ?? ''} size="sm" />
          <span className="inline-flex items-baseline gap-1">
            <span className="min-w-7 shrink-0">{label}</span>
            <SpecLabel mono>{byKey[key]}</SpecLabel>
          </span>
        </SpecLabel>
      ))}
    </div>
  )
}
