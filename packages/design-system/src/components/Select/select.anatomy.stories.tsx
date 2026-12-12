// @anatomy-rationale:
//   StateBehavior covered by ColorMatrix「Mode x State 色彩對照」段(3 mode ×
//     4 state + edit error 3 sub-states + text vs tag 模式色彩差異)。Select
//     的狀態本身就是 mode × state 的色彩 token 組合,集中於 ColorMatrix 比拆
//     5. 更直觀。
import type { Meta } from '@storybook/react-vite'
import { expect } from 'storybook/test'
import { useState, useEffect } from 'react'
import { Flag } from 'lucide-react'
import { Select, type SelectOption } from './select'
import { CATEGORICAL_HUES, CAT_SUBTLE_TOKENS, type CategoricalColor, type CategoricalHue } from '@/design-system/tokens/categorical-color'
import { SegmentedControl, SegmentedControlItem } from '@/design-system/components/SegmentedControl/segmented-control'
import { BpZone, PropRow, Swatch, TkVal } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ExampleSection, ExampleStack } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/Select/設計規格',
  parameters: { layout: 'padded' },
}
export default meta

/* ═══════════════════════════════════════════════════════════════════════════
   Types & Data
   ═══════════════════════════════════════════════════════════════════════════ */

type ModeKey = 'edit' | 'readonly' | 'disabled'
type DisplayKey = 'plain' | 'tag'
type SizeKey = 'sm' | 'md' | 'lg'
type StateKey = 'default' | 'hover' | 'focus' | 'error' | 'disabled'

const MODES: ModeKey[] = ['edit', 'readonly', 'disabled']
const DISPLAYS: DisplayKey[] = ['plain', 'tag']
const SIZES: SizeKey[] = ['sm', 'md', 'lg']

const statusOptions = [
  { value: 'active', label: 'Active' },
  { value: 'pending', label: 'Pending' },
  { value: 'closed', label: 'Closed' },
]

interface ColorSpec { bg: string; text: string; border: string; icon: string }

// ── Token map: mode x state ────────────────────────────────────────────────
// Traced from field-wrapper.tsx cva (fieldWrapperStyles) + select.tsx
const TOKEN_MAP: Record<ModeKey, Record<StateKey, ColorSpec>> = {
  edit: {
    default:  { bg: '--surface',     text: '--foreground',  border: '--border',       icon: '--fg-muted' },
    hover:    { bg: '--surface',     text: '--foreground',  border: '--border-hover', icon: '--fg-muted' },
    focus:    { bg: '--surface',     text: '--foreground',  border: '--primary',      icon: '--fg-muted' },
    error:    { bg: '--surface',     text: '--foreground',  border: '--error',        icon: '--fg-muted' },
    disabled: { bg: '--bg-disabled', text: '--fg-disabled', border: 'transparent',    icon: '--fg-disabled' },
  },
  // readonly wrapper 為 bg-readonly、無 hover;focus 欄 = **鍵盤**聚焦 → 透明邊框轉主色(field-wrapper.tsx readonly compound;
  // 滑鼠點不變,2026-11-11 field-controls.spec.md「Focus 行為」readonly 段;2026-09-10 起就該是主色,本表原寫透明已過時)。mode prop 勝 disabled
  readonly: {
    default:  { bg: '--bg-readonly', text: '--foreground',  border: 'transparent', icon: '—' },
    hover:    { bg: '--bg-readonly', text: '--foreground',  border: 'transparent', icon: '—' },
    focus:    { bg: '--bg-readonly', text: '--foreground',  border: '--primary',   icon: '—' },
    error:    { bg: '--bg-readonly', text: '--foreground',  border: 'transparent', icon: '—' },
    disabled: { bg: '--bg-readonly', text: '--foreground',  border: 'transparent', icon: '—' },
  },
  disabled: {
    default:  { bg: '--bg-disabled', text: '--fg-disabled', border: 'transparent', icon: '--fg-disabled' },
    hover:    { bg: '--bg-disabled', text: '--fg-disabled', border: 'transparent', icon: '--fg-disabled' },
    focus:    { bg: '--bg-disabled', text: '--fg-disabled', border: 'transparent', icon: '--fg-disabled' },
    error:    { bg: '--bg-disabled', text: '--fg-disabled', border: 'transparent', icon: '--fg-disabled' },
    disabled: { bg: '--bg-disabled', text: '--fg-disabled', border: 'transparent', icon: '--fg-disabled' },
  },
}

// Error state tokens (edit only) — traced from select.tsx#NativeSelect(兩處)+ select.tsx#CustomSelect(trigger)
// border-error hover:border-error-hover, focus-within:border-error
const ERROR_TOKENS: Record<StateKey, ColorSpec> = {
  default:  { bg: '--surface', text: '--foreground', border: '--error',       icon: '--fg-muted' },
  hover:    { bg: '--surface', text: '--foreground', border: '--error-hover', icon: '--fg-muted' },
  focus:    { bg: '--surface', text: '--foreground', border: '--error',       icon: '--fg-muted' },
  error:    { bg: '--surface', text: '--foreground', border: '--error',       icon: '--fg-muted' },
  disabled: { bg: '--bg-disabled', text: '--fg-disabled', border: 'transparent', icon: '--fg-disabled' },
}

interface SizeSpec {
  heightToken: string; height: string
  pxToken: string; px: string
  gapToken: string; gap: string
  fontToken: string; font: string
  icon: number
  tagHeight: string
  tagPaddingFormula: string
}

// Traced from field-wrapper.tsx cva (size variants) + select.tsx tagPadding
const SIZE_SPECS: Record<SizeKey, SizeSpec> = {
  sm: {
    heightToken: 'h-field-sm', height: '28px',
    pxToken: 'px-[var(--field-px)]', px: '12px',
    gapToken: 'gap-2', gap: '8px',
    fontToken: 'text-body', font: '14px',
    icon: 16,
    tagHeight: '20px (tag-sm)',
    // 公式 SSOT = Field/field-wrapper.tsx fieldTagInsetX(扣 2px 邊框;閘 scripts/gates/browser/tag-field-vertical-inset.mjs)
    tagPaddingFormula: '(field-height-sm − 2px − tag-height-sm) / 2 = 3px',
  },
  md: {
    heightToken: 'h-field-md', height: '32px',
    pxToken: 'px-[var(--field-px)]', px: '12px',
    gapToken: 'gap-2', gap: '8px',
    fontToken: 'text-body', font: '14px',
    icon: 16,
    tagHeight: '24px (tag-md)',
    tagPaddingFormula: '(field-height-md − 2px − tag-height-md) / 2 = 3px',
  },
  lg: {
    heightToken: 'h-field-lg', height: '36px',
    pxToken: 'px-[var(--field-px)]', px: '12px',
    gapToken: 'gap-2', gap: '8px',
    fontToken: 'text-body-lg', font: '16px',
    icon: 20,
    tagHeight: '24px (tag-lg)',
    tagPaddingFormula: '(field-height-lg − 2px − tag-height-lg) / 2 = 5px',
  },
}

/* ═══════════════════════════════════════════════════════════════════════════
   Shared UI Components

   NOTE: Kept local (not imported from `_anatomy/anatomy-utils`) because the
   Button-family inspector layout diverges visually from the 通用 helpers:
   H3 `text-h6 font-semibold` (not `text-body font-bold mb-2`), Desc has no
   bottom margin, Th/Td use `p-2 border-b border-divider` row style, and
   Swatch defaults to `size="md"` for inline token chips.
   ═══════════════════════════════════════════════════════════════════════════ */

const Th = ({ children }: { children: React.ReactNode }) => (
  <th className="text-left p-2 border-b border-divider text-fg-muted font-medium text-caption whitespace-nowrap">{children}</th>
)
const Td = ({ children, mono }: { children: React.ReactNode; mono?: boolean }) => (
  <td className={`p-2 border-b border-divider align-top whitespace-nowrap text-caption ${mono ? 'font-mono' : ''}`}>{children}</td>
)

const TokenAnnotation = ({ colors }: { colors: ColorSpec }) => (
  <div className="flex flex-col gap-0.5 mt-2">
    {([['bg', 'bg'], ['text', 'text'], ['border', 'bdr'], ['icon', 'icon']] as const).map(([key, label]) => (
      <span key={key} className="inline-flex items-center gap-1 text-[10px]">
        <Swatch value={colors[key]} size="sm" />
        <span className="text-fg-muted w-6 shrink-0">{label}</span>
        <span className="font-mono text-fg-secondary">{colors[key]}</span>
      </span>
    ))}
  </div>
)

const TokenValue = ({ value }: { value: string }) => (
  <span className="inline-flex items-center gap-2"><Swatch value={value} size="md" /><span>{value}</span></span>
)

/* ═══════════════════════════════════════════════════════════════════════════
   Blueprint colors
   ═══════════════════════════════════════════════════════════════════════════ */

const Z = {
  pad:     { bg: 'rgba(194,225,154,0.6)', border: 'rgba(139,179,91,0.9)', text: '#5a7a2e' },
  icon:    { bg: 'rgba(166,208,245,0.6)', border: 'rgba(80,145,210,0.9)', text: '#2d6a9f' },
  gap:     { bg: 'rgba(253,218,158,0.6)', border: 'rgba(218,165,60,0.9)', text: '#8a6010' },
  select:  { bg: 'rgba(199,178,230,0.6)', border: 'rgba(138,103,190,0.9)', text: '#6035a8' },
  action:  { bg: 'rgba(245,180,180,0.6)', border: 'rgba(200,100,100,0.9)', text: '#a03030' },
  tag:     { bg: 'rgba(180,220,230,0.6)', border: 'rgba(80,160,180,0.9)', text: '#2a7a8a' },
  dim:     { text: '#d04040' },
}

/* ═══════════════════════════════════════════════════════════════════════════
   1. 元件總覽
   ═══════════════════════════════════════════════════════════════════════════ */

export const Overview = {
  name: '元件總覽',
  render: () => (
    <div className="flex flex-col gap-8">
      {/* ── Anatomy: text mode ── */}
      <ExampleSection title="結構（Anatomy）— plain 模式" description={<>display="plain"（預設）。觸發點顯示選中值的純文字 + ChevronDown。可搭配 startIcon 代表 value 的圖示。clearable 有值時出現 clear 按鈕。「plain」表樸素文字呈現,跟 Button variant="text" 區隔(2026-05-01 從 'text' 改名,避免 prop value 跨元件衝突)。</>}>
        <div className="flex gap-8">
          <div className="flex flex-col gap-2 items-start">
            <span className="text-[11px] text-fg-muted font-medium">基本</span>
            <div className="inline-flex items-center border-2 border-dashed border-primary/30 rounded-md px-3 py-2.5 gap-2">
              {/* 各格名稱還原 b4711ec5(04-26 加序號時把同列各格都覆寫成第一格的名字)之前的原值;magenta 為 primitive(無 --magenta semantic token)→ 顯式 --color-magenta-{6,1,7}(同本頁 tag 模式那列) */}
              {[
                { name: '選中值文字', border: 'var(--success)', bg: 'var(--success-subtle)', text: 'var(--success)' },
                { name: 'chevron', border: 'var(--color-magenta-6)', bg: 'var(--color-magenta-1)', text: 'var(--color-magenta-7)' },
              ].map((s) => (
                <span key={s.name} className="rounded px-2 py-1 text-[11px] font-mono border border-dashed"
                  style={{ borderColor: s.border, backgroundColor: s.bg, color: s.text }}>{s.name}</span>
              ))}
            </div>
          </div>
          <div className="flex flex-col gap-2 items-start">
            <span className="text-[11px] text-fg-muted font-medium">startIcon + clearable</span>
            <div className="inline-flex items-center border-2 border-dashed border-primary/30 rounded-md px-3 py-2.5 gap-2">
              {[
                { name: 'startIcon', border: 'var(--info)', bg: 'var(--info-subtle)', text: 'var(--info)' },
                { name: '選中值文字', border: 'var(--success)', bg: 'var(--success-subtle)', text: 'var(--success)' },
                { name: 'clear', border: 'var(--warning)', bg: 'var(--warning-subtle)', text: 'var(--warning)' },
                { name: 'chevron', border: 'var(--color-magenta-6)', bg: 'var(--color-magenta-1)', text: 'var(--color-magenta-7)' },
              ].map((s) => (
                <span key={s.name} className="rounded px-2 py-1 text-[11px] font-mono border border-dashed"
                  style={{ borderColor: s.border, backgroundColor: s.bg, color: s.text }}>{s.name}</span>
              ))}
            </div>
          </div>
        </div>
      </ExampleSection>

      {/* ── Anatomy: tag mode ── */}
      <ExampleSection title="結構（Anatomy）— tag 模式" description={<>display="tag"。用一顆 Tag 元件呈現選中值,Tag 設為 pointer-events-none 讓點擊穿透到觸發點容器去開選單。startIcon 不可用於 tag 模式。</>}>
        <div className="flex gap-8">
          <div className="flex flex-col gap-2 items-start">
            <span className="text-[11px] text-fg-muted font-medium">edit</span>
            <div className="inline-flex items-center border-2 border-dashed border-primary/30 rounded-md px-3 py-2.5 gap-2">
              {/* turquoise/magenta 為 primitive(無 semantic token)→ 顯式 --color-{hue}-{6,1,7}(ProgressBar 同款修法) */}
              {[
                { name: 'Tag', border: 'var(--color-turquoise-6)', bg: 'var(--color-turquoise-1)', text: 'var(--color-turquoise-7)' },
                { name: 'select (hidden)', border: 'var(--success)', bg: 'var(--success-subtle)', text: 'var(--success)' },
                { name: 'spacer', border: 'var(--info)', bg: 'var(--info-subtle)', text: 'var(--info)' },
                { name: 'chevron', border: 'var(--color-magenta-6)', bg: 'var(--color-magenta-1)', text: 'var(--color-magenta-7)' },
              ].map((s, i) => (
                <span key={i} className="rounded px-2 py-1 text-[11px] font-mono border border-dashed"
                  style={{ borderColor: s.border, backgroundColor: s.bg, color: s.text }}>{s.name}</span>
              ))}
            </div>
            <span className="text-[10px] text-fg-muted font-mono">Tag: pointer-events-none · 點擊穿透到觸發點開選單</span>
          </div>
          <div className="flex flex-col gap-2 items-start">
            <span className="text-[11px] text-fg-muted font-medium">readonly / disabled</span>
            <div className="inline-flex items-center border-2 border-dashed border-primary/30 rounded-md px-3 py-2.5 gap-2">
              <span className="rounded px-2 py-1 text-[11px] font-mono border border-dashed"
                style={{ borderColor: 'var(--color-turquoise-6)', backgroundColor: 'var(--color-turquoise-1)', color: 'var(--color-turquoise-6)' }}>Tag</span>
            </div>
            <span className="text-[10px] text-fg-muted font-mono">chevron:readonly 不顯示 / disabled 保留(類型身份 indicator)· 不可開選單 · tagPadding 置中</span>
          </div>
        </div>
      </ExampleSection>

      {/* ── Display prop catalog ── */}
      <ExampleSection title="display 模式一覽">
        <div className="flex flex-col gap-2">
          {([
            { display: 'plain' as const, desc: '（預設）狀態、類別等純文字選項。桌面使用 custom trigger + SelectMenu；觸控裝置使用 NativeSelect + ChevronDown' },
            { display: 'tag' as const, desc: '需要視覺標記的選項。桌面以 custom trigger 開 SelectMenu；觸控裝置才在 Tag 上疊 native select overlay' },
          ]).map(({ display, desc }) => (
            <div key={display} className="flex items-center gap-4">
              <div className="w-52 shrink-0">
                <Select aria-label={`狀態(display=${display})`} display={display} options={statusOptions} value="active" size="md" />
              </div>
              <span className="text-caption text-fg-secondary">
                <span className="font-mono font-medium">display="{display}"</span> — {desc}
              </span>
            </div>
          ))}
        </div>
      </ExampleSection>

      {/* ── Props table ── */}
      <ExampleSection title="Props">
        <div className="overflow-x-auto">
          <table className="text-caption border-collapse">
            <thead><tr><Th>Prop</Th><Th>Type</Th><Th>Default</Th><Th>說明</Th></tr></thead>
            <tbody>
              {[
                ['mode', "'edit'|'view'|'readonly'|'disabled'", "'edit'", 'FieldMode 四模式——edit 可編輯 / view 純展示 / readonly 顯示值不可改 / disabled 灰化'],
                ['variant', "'default'", "'default'", 'Field chrome variant(預設繼承 context.variant;naked = @internal cell-as-input,2026-07-14 型別收窄至 FieldVariantInternal)'],
                ['display', "'plain'|'tag'", "'plain'", '顯示模式——plain 純文字，tag 用 Tag 元件呈現'],
                ['size', "'sm'|'md'|'lg'", "'md'", '尺寸，與 Button 同 size 並排高度一致'],
                ['options', 'SelectOption[]', '—', '選項列表 { value, label }'],
                ['groups', 'SelectGroupConfig[]', '—', '分組顯示(option.group 對應 groups[].key)'],
                ['value', 'string | null', '—', 'controlled 選中值'],
                ['defaultValue', 'string | null', '—', 'uncontrolled 初始值(同時傳 value 走 controlled)'],
                ['onChange', '(value: string) => void', '—', '值變更回呼'],
                ['placeholder', 'string', '—', '未選值時的提示文字'],
                ['clearable', 'boolean', 'false', '有值時顯示 clear 按鈕（僅 edit 模式）'],
                ['searchable', 'boolean', 'false', '啟用搜尋(desktop 時 field 變 input，打字即篩選)'],
                ['loading', 'boolean', 'false', '這個值在讀取 / 驗證 / 儲存(Field 家族 SSOT,與 Input loading 同義):觸發點右側、箭頭左邊放列圖示尺寸的轉圈 + aria-busy;選單照常可開,與選項有沒有載入無關'],
                ['optionsLoading', 'boolean', 'false', '選項清單載入中(2026-09-09 改名自 loading):指示只在選單內 —— 沒有任何可顯示選項時渲一列「載入選項中」訊息列(與一筆結果等高),觸發點不轉圈;本機過濾舊選項保留,遠端搜尋抓資料中舊選項不顯示'],
                ['filterOption', 'boolean', 'true', '遠端搜尋傳 false:不在本機用搜尋字過濾、伺服器回什麼列什麼;關鍵字空時列建議群組、抓資料中清舊清單'],
                ['onSearchChange', '(value: string) => void', '—', '搜尋字改變時回呼(含清空);遠端搜尋據此抓資料並切 optionsLoading'],
                ['suggestions', 'SelectOption[]', '—', '遠端搜尋、關鍵字空時顯示的建議清單(部分選項);DS 自動包成有標題的群組,讓使用者知道選項不只這幾筆'],
                ['suggestionsLabel', 'string', "'建議'", '建議群組標題'],
                ['searchHintText', 'string', "'輸入關鍵字搜尋'", '遠端搜尋、關鍵字空、沒有建議也沒在載入時的提示列文案'],
                ['emptyText', 'string', "'沒有選項'", '真的沒有任何可選時的訊息列文案(本機過濾無結果 / 打開就沒選項 / 遠端回傳空;一句到底、可覆寫)'],
                ['startIcon', 'LucideIcon', '—', '左側 field-level 指示 icon（muted，僅 plain 模式；代表 value 的圖示走 option.icon）'],
                ['error', 'boolean', 'false', '紅色邊框 + aria-invalid（僅 edit 模式有視覺效果）'],
                ['defaultOpen', 'boolean', 'false', 'uncontrolled 初始開啟(DataTable cell click→1 step open)'],
                ['onOpenChange', '(open: boolean) => void', '—', 'open 狀態變更 callback'],
                ['showDisplayEndIcon', 'boolean', 'false', 'view 模式渲 ChevronDown(opt-in 逃生門;2026-07-08 A 案後 DataTable 預設不傳 — view 態零恆顯 icon)'],
                ['selectedItemRenderer', '(opt: SelectOption) => ReactNode', '—', '已選項目客製 render;4 mode 共享(edit/view/readonly/disabled,contract (a))— view 態渲值內容無 chrome(PeoplePicker / status 欄用)'],
                ['disabled', 'boolean', '—', '原生屬性；未傳 mode 時 resolve 為 disabled 樣式（顯式 mode prop 恆優先，見 useResolvedFieldMode）'],
              ].map(([p, t, d, desc]) => (
                <tr key={p}><Td mono>{p}</Td><Td mono>{t}</Td><Td mono>{d}</Td><Td>{desc}</Td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </ExampleSection>
    </div>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   2. 元件檢閱器 — Interactive Inspector
   ═══════════════════════════════════════════════════════════════════════════ */

const InspectorInner = () => {
  const [mode, setMode] = useState<ModeKey>('edit')
  const [display, setDisplay] = useState<DisplayKey>('plain')
  const [size, setSize] = useState<SizeKey>('md')
  const [error, setError] = useState(false)
  const [clearable, setClearable] = useState(false)
  const [hasStartIcon, setHasStartIcon] = useState(false)
  const [value, setValue] = useState<string>('active')

  // startIcon only available in text mode — traced from spec: startIcon 不可用於 tag 模式
  useEffect(() => { if (display === 'tag') setHasStartIcon(false) }, [display])
  // error only visible in edit mode — traced from field.spec.md: 只在 edit 模式下有視覺效果
  useEffect(() => { if (mode !== 'edit') setError(false) }, [mode])

  const s = SIZE_SPECS[size]
  const colors = error ? ERROR_TOKENS.default : TOKEN_MAP[mode].default
  const isTag = display === 'tag'

  return (
    <div className="flex flex-col gap-6">
      {/* Controls — 互斥切換消費 SegmentedControl(segmented-control.spec.md「何時用」2–5 個互斥選項;
          取代手刻 Tab:它靜止借 neutral-hover、hover 借 neutral-active,是 color.spec.md 成對 token 的錯配) */}
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-fg-muted w-16 shrink-0">Mode</span>
          <SegmentedControl size="sm" aria-label="Mode" value={mode} onValueChange={(v) => setMode(v as ModeKey)}>
            {MODES.map((m) => <SegmentedControlItem key={m} value={m}>{m}</SegmentedControlItem>)}
          </SegmentedControl>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-fg-muted w-16 shrink-0">Display</span>
          <SegmentedControl size="sm" aria-label="Display" value={display} onValueChange={(v) => setDisplay(v as DisplayKey)}>
            {DISPLAYS.map((d) => <SegmentedControlItem key={d} value={d}>{d}</SegmentedControlItem>)}
          </SegmentedControl>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-fg-muted w-16 shrink-0">Size</span>
          <SegmentedControl size="sm" aria-label="Size" value={size} onValueChange={(v) => setSize(v as SizeKey)}>
            {SIZES.map((sz) => <SegmentedControlItem key={sz} value={sz}>{sz}</SegmentedControlItem>)}
          </SegmentedControl>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-fg-muted w-16 shrink-0">Error</span>
          {/* 停用項用元件自身 disabled(segmented-control.spec.md「disabled」);停用項不得是當前值 → value 取實際生效值 */}
          <SegmentedControl size="sm" aria-label="Error" value={error && mode === 'edit' ? 'on' : 'off'} onValueChange={(v) => setError(v === 'on')}>
            <SegmentedControlItem value="off">off</SegmentedControlItem>
            <SegmentedControlItem value="on" disabled={mode !== 'edit'}>on</SegmentedControlItem>
          </SegmentedControl>
          {mode !== 'edit' && <span className="text-[11px] text-fg-muted">僅 edit 模式有效</span>}
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-fg-muted w-16 shrink-0">Clearable</span>
          <SegmentedControl size="sm" aria-label="Clearable" value={clearable ? 'on' : 'off'} onValueChange={(v) => setClearable(v === 'on')}>
            <SegmentedControlItem value="off">off</SegmentedControlItem>
            <SegmentedControlItem value="on">on</SegmentedControlItem>
          </SegmentedControl>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-fg-muted w-16 shrink-0">startIcon</span>
          <SegmentedControl size="sm" aria-label="startIcon" value={hasStartIcon && !isTag ? 'on' : 'off'} onValueChange={(v) => setHasStartIcon(v === 'on')}>
            <SegmentedControlItem value="off">off</SegmentedControlItem>
            <SegmentedControlItem value="on" disabled={isTag}>on</SegmentedControlItem>
          </SegmentedControl>
          {display === 'tag' && <span className="text-[11px] text-fg-muted">tag 模式不支援 startIcon</span>}
        </div>
      </div>

      {/* Preview + Panel */}
      <div className="flex gap-6 items-start">
        {/* Left: preview + blueprint */}
        <div className="flex flex-col gap-5 min-w-[340px]">
          <div className="px-10 py-8 rounded-md bg-canvas border border-divider flex items-center justify-center">
            <Select aria-label="狀態(元件檢閱器)"
              mode={mode}
              display={display}
              size={size}
              error={error}
              clearable={clearable}
              startIcon={hasStartIcon ? Flag : undefined}
              options={statusOptions}
              value={value}
              onChange={setValue}
              placeholder="選擇狀態"
              width={208}
            />
          </div>

          {/* Blueprint */}
          <div className="flex flex-col gap-2">
            {!isTag ? (
              /* ── text mode blueprint ── */
              <>
                <div className="flex items-center gap-4 text-[10px]">
                  {[
                    { c: Z.pad, l: '左右內距' },
                    ...(hasStartIcon ? [{ c: Z.icon, l: 'startIcon' }] : []),
                    { c: Z.gap, l: '元素間距' },
                    { c: Z.select, l: 'Select 文字' },
                    ...(clearable && value ? [{ c: Z.action, l: 'Clear' }] : []),
                    ...(mode !== 'readonly' ? [{ c: Z.icon, l: 'Chevron' }] : []),
                  ].map(({ c, l }) => (
                    <span key={l} className="inline-flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-md" style={{ background: c.bg, border: `1px dashed ${c.border}` }} />
                      <span className="font-medium" style={{ color: c.text }}>{l}</span>
                    </span>
                  ))}
                </div>
                <div className="flex items-center">
                  <div className="flex items-center rounded-md overflow-hidden" style={{ height: 52, outline: `2px solid ${Z.dim.text}22` }}>
                    <BpZone w={44} color={Z.pad} label={s.pxToken} sub={s.px} />
                    {hasStartIcon && <BpZone w={44} color={Z.icon} label={`${s.icon}px`} sub="startIcon" />}
                    {hasStartIcon && <BpZone w={32} color={Z.gap} label={s.gapToken} sub={s.gap} />}
                    <BpZone w={80} color={Z.select} label="flex-1" sub="select 文字" />
                    {clearable && value && <BpZone w={36} color={Z.action} label={`${s.icon}px`} sub="clear" />}
                    {mode !== 'readonly' && <BpZone w={36} color={Z.icon} label={`${s.icon}px`} sub="chevron" />}
                    <BpZone w={44} color={Z.pad} label={s.pxToken} sub={s.px} />
                  </div>
                  <div className="ml-3 flex items-center" style={{ height: 52 }}>
                    <svg width="10" height="52" className="shrink-0">
                      <line x1="5" y1="2" x2="5" y2="50" stroke={Z.dim.text} strokeWidth="1" />
                      <line x1="1" y1="2" x2="9" y2="2" stroke={Z.dim.text} strokeWidth="1.5" />
                      <line x1="1" y1="50" x2="9" y2="50" stroke={Z.dim.text} strokeWidth="1.5" />
                    </svg>
                    <div className="ml-1.5"><TkVal token={s.heightToken} value={s.height} /></div>
                  </div>
                </div>
              </>
            ) : (
              /* ── tag mode blueprint ── */
              <>
                <div className="flex items-center gap-4 text-[10px]">
                  {[
                    { c: Z.pad, l: 'tagPadding' },
                    { c: Z.tag, l: 'Tag' },
                    { c: Z.select, l: 'Select (hidden)' },
                    { c: Z.gap, l: 'Spacer' },
                    ...(clearable && value ? [{ c: Z.action, l: 'Clear' }] : []),
                    ...(mode !== 'readonly' ? [{ c: Z.icon, l: 'Chevron' }] : []),
                  ].map(({ c, l }) => (
                    <span key={l} className="inline-flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-md" style={{ background: c.bg, border: `1px dashed ${c.border}` }} />
                      <span className="font-medium" style={{ color: c.text }}>{l}</span>
                    </span>
                  ))}
                </div>
                <div className="flex items-center">
                  <div className="flex items-center rounded-md overflow-hidden" style={{ height: 52, outline: `2px solid ${Z.dim.text}22` }}>
                    <BpZone w={44} color={Z.pad} label="tagPad" sub="calc()" />
                    <BpZone w={56} color={Z.tag} label="Tag" sub={s.tagHeight} />
                    <BpZone w={40} color={Z.select} label="select" sub="hidden" />
                    <BpZone w={36} color={Z.gap} label="flex-1" sub="spacer" />
                    {clearable && value && <BpZone w={36} color={Z.action} label={`${s.icon}px`} sub="clear" />}
                    {mode !== 'readonly' && <BpZone w={36} color={Z.icon} label={`${s.icon}px`} sub="chevron" />}
                    <BpZone w={44} color={Z.pad} label="12px" sub="pR fixed" />
                  </div>
                  <div className="ml-3 flex items-center" style={{ height: 52 }}>
                    <svg width="10" height="52" className="shrink-0">
                      <line x1="5" y1="2" x2="5" y2="50" stroke={Z.dim.text} strokeWidth="1" />
                      <line x1="1" y1="2" x2="9" y2="2" stroke={Z.dim.text} strokeWidth="1.5" />
                      <line x1="1" y1="50" x2="9" y2="50" stroke={Z.dim.text} strokeWidth="1.5" />
                    </svg>
                    <div className="ml-1.5"><TkVal token={s.heightToken} value={s.height} /></div>
                  </div>
                </div>
              </>
            )}
            <p className="text-[10px] text-fg-muted">寬度為示意比例，實際由內容決定</p>
          </div>
        </div>

        {/* Right: inspect panel */}
        <div className="w-[300px] shrink-0 border border-divider rounded-md bg-surface overflow-hidden">
          <div className="px-4 py-2.5 border-b border-divider bg-neutral-hover">
            <span className="text-[12px] font-semibold text-foreground">Inspect</span>
          </div>

          {/* COLOR */}
          <div className="px-4 py-1">
            <div className="py-2 border-b border-divider"><span className="text-[10px] font-semibold text-fg-muted uppercase tracking-wider">Color</span></div>
            <PropRow label="Fill"><TokenValue value={colors.bg} /></PropRow>
            <PropRow label="Text"><TokenValue value={colors.text} /></PropRow>
            <PropRow label="Stroke"><TokenValue value={colors.border} /></PropRow>
            {mode !== 'readonly' && <PropRow label="Icon"><TokenValue value={colors.icon} /></PropRow>}
          </div>

          {/* LAYOUT */}
          <div className="px-4 py-1">
            <div className="py-2 border-b border-divider"><span className="text-[10px] font-semibold text-fg-muted uppercase tracking-wider">Layout</span></div>
            <PropRow label="高度" dot={Z.dim.text}><TkVal token={s.heightToken} value={s.height} /></PropRow>
            {isTag ? (
              <>
                <PropRow label="tagPadding" dot={Z.pad.text}><TkVal token="calc()" value={s.tagPaddingFormula} /></PropRow>
                <PropRow label="右側 pR"><TkVal token="var(--field-px)" value="12px" /></PropRow>
                <PropRow label="Tag 高度" dot={Z.tag.text}>{s.tagHeight}</PropRow>
              </>
            ) : (
              <PropRow label="左右內距" dot={Z.pad.text}><TkVal token={s.pxToken} value={s.px} /></PropRow>
            )}
            <PropRow label="元素間距" dot={Z.gap.text}><TkVal token={s.gapToken} value={s.gap} /></PropRow>
            {mode !== 'readonly' && <PropRow label="Icon 尺寸" dot={Z.icon.text}>{s.icon}px</PropRow>}
          </div>

          {/* TYPOGRAPHY */}
          <div className="px-4 py-1">
            <div className="py-2 border-b border-divider"><span className="text-[10px] font-semibold text-fg-muted uppercase tracking-wider">Typography</span></div>
            <PropRow label="Font"><TkVal token={s.fontToken} value={s.font} /></PropRow>
            <PropRow label="Weight"><TkVal token="font-normal" value="400" /></PropRow>
          </div>

          {/* STYLE */}
          <div className="px-4 py-1 pb-3">
            <div className="py-2 border-b border-divider"><span className="text-[10px] font-semibold text-fg-muted uppercase tracking-wider">Style</span></div>
            <PropRow label="Radius"><TkVal token="rounded-md" value="4px" /></PropRow>
            <PropRow label="Border"><TkVal token="border" value="1px solid" /></PropRow>
            <PropRow label="Focus"><TkVal token="border-primary" value="1px (no ring)" /></PropRow>
          </div>
        </div>
      </div>
    </div>
  )
}

export const Inspector = {
  name: '元件檢閱器',
  render: () => (
    <ExampleSection title="元件檢閱器" description="選擇任意組合，即時查看所有 token。開發只需確認 token 正確——theme / density 的值解析由系統處理。">
      <InspectorInner />
    </ExampleSection>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   3. 色彩對照表 — Mode × State Token Matrix
   ═══════════════════════════════════════════════════════════════════════════ */

const COLOR_STATES: StateKey[] = ['default', 'hover', 'focus', 'disabled']

// ── tag 模式 × 全部類別色(2026-11-25)──────────────────────────────────────
// 消費的 SSOT:tokens/categorical-color.ts `CATEGORICAL_HUES` / `CategoricalColor` / `CAT_SUBTLE_TOKENS`(Tag 淡底 = step-1、字 = step-7);
// neutral 不是色相,Tag 自己用 --secondary 底 + --foreground 字(Tag/tag.tsx tagVariants)。表與 play 的期望值都由這兩處衍生,不另寫色值。
const TAG_COLOR_ORDER: CategoricalColor[] = ['neutral', ...CATEGORICAL_HUES]
const TAG_COLOR_TOKENS: Record<CategoricalColor, { bg: string; text: string }> = {
  neutral: { bg: '--secondary', text: '--foreground' },
  ...(Object.fromEntries(CATEGORICAL_HUES.map((h) => [h, {
    bg: CAT_SUBTLE_TOKENS[h].bg.replace(/^var\((.*)\)$/, '$1'),
    text: CAT_SUBTLE_TOKENS[h].text.replace(/^var\((.*)\)$/, '$1'),
  }])) as Record<CategoricalHue, { bg: string; text: string }>),
}
// 議題追蹤工具裡的議題標籤:每個標籤一個顏色
const ISSUE_LABEL_NAMES: Record<CategoricalColor, string> = {
  neutral: '待分類', blue: '前端', green: '後端', 'deep-orange': '資安', yellow: '設計', red: '線上事故', orange: '效能',
  amber: '文件', lime: '測試', turquoise: '資料', indigo: '基礎設施', purple: '行動版', magenta: '無障礙',
}
const issueLabelOptions: SelectOption[] = TAG_COLOR_ORDER.map((color) => ({ value: color, label: ISSUE_LABEL_NAMES[color], tagVariant: color }))
// 型別守門(`npm run typecheck:stories`,ci.yml「TypeScript project check」):tagVariant 只收 CategoricalColor —— 型別若放寬回 string,
// 下一行的 @ts-expect-error 變成沒用到而編不過(對照組)。
// @ts-expect-error 'pink' 不是 DS 的類別色,tagVariant 必須擋下(select.spec.md「tag 模式」)
void ({ value: 'growth', label: '成長', tagVariant: 'pink' } satisfies SelectOption)

export const ColorMatrix = {
  name: '色彩對照表',
  render: () => (
    <ExampleStack>
      <ExampleSection title="Mode x State 色彩對照" description="text 和 tag 模式共用同一組 wrapper 色彩 token（來自 fieldWrapperStyles）。差異在 tag 模式的 Tag 元件有自己的色彩（由 Tag variant 決定）。色塊即時渲染，切 dark mode 自動更新。" />

      {/* ── Normal: mode x state ── */}
      <div className="overflow-x-auto">
        <table className="border-collapse">
          <thead><tr><Th>Mode</Th>{COLOR_STATES.map((st) => <Th key={st}>{st}</Th>)}</tr></thead>
          <tbody>
            {MODES.map((m) => (
              <tr key={m}>
                <td className="p-3 border-b border-divider font-mono text-caption font-medium align-top">{m}</td>
                {COLOR_STATES.map((st) => {
                  const stateKey = m === 'disabled' ? 'disabled' : st
                  const resolvedMode = m === 'disabled' ? 'disabled' : m
                  return (
                    <td key={st} className="p-3 border-b border-divider align-top min-w-[180px]">
                      <Select aria-label={`狀態(${resolvedMode} · ${st})`}
                        mode={resolvedMode}
                        options={statusOptions}
                        value="active"
                        size="sm"
                        disabled={m === 'disabled'}
                      />
                      <TokenAnnotation colors={TOKEN_MAP[resolvedMode][stateKey]} />
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* ── Error state (edit only) ── */}
      <ExampleSection title="error = true（僅 edit 模式有視覺效果）">
        <div className="overflow-x-auto">
          <table className="border-collapse">
            <thead><tr><Th>State</Th>{(['default', 'hover', 'focus'] as const).map((st) => <Th key={st}>{st}</Th>)}</tr></thead>
            <tbody>
              <tr>
                <td className="p-3 border-b border-divider font-mono text-caption font-medium align-top">edit + error</td>
                {(['default', 'hover', 'focus'] as const).map((st) => (
                  <td key={st} className="p-3 border-b border-divider align-top min-w-[180px]">
                    <Select aria-label={`狀態(edit + error · ${st})`} options={statusOptions} value="active" size="sm" error />
                    <TokenAnnotation colors={ERROR_TOKENS[st]} />
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </ExampleSection>

      {/* ── Tag mode color comparison ── */}
      <ExampleSection title="text vs tag 模式色彩差異" description={<>wrapper 色彩相同，tag 模式的 Tag 元件有自己的底色和文字色（neutral = bg-secondary + text-foreground，tagVariant 時用對應色相）。disabled 時 wrapper 變 bg-disabled，Tag 本身色彩不變（Tag 元件無 disabled 樣式）。</>}>
        <div className="overflow-x-auto">
          <table className="border-collapse">
            <thead><tr><Th>Mode</Th><Th>text 模式</Th><Th>tag 模式</Th><Th>差異說明</Th></tr></thead>
            <tbody>
              {MODES.map((m) => (
                <tr key={m}>
                  <Td mono>{m}</Td>
                  <Td>
                    <Select aria-label={`狀態(${m} · text 模式)`} mode={m} display="plain" options={statusOptions} value="active" size="sm" disabled={m === 'disabled'} />
                  </Td>
                  <Td>
                    <Select aria-label={`狀態(${m} · tag 模式)`} mode={m} display="tag" options={statusOptions} value="active" size="sm" disabled={m === 'disabled'} />
                  </Td>
                  <Td>
                    {m === 'edit' && 'Wrapper 相同。Tag 用 Tag 元件色彩（neutral = bg-secondary + text-foreground）'}
                    {m === 'readonly' && 'Wrapper 相同（bg-readonly）。Tag 用 tagPadding 置中'}
                    {m === 'disabled' && 'Wrapper 變 bg-disabled。Tag 本身色彩不變（Tag 元件無 disabled 樣式）'}
                  </Td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ExampleSection>

      {/* ── tag 模式 × 全部類別色 ── */}
      <ExampleSection title="tag 模式的選項顏色(全部類別色)" description={<>選項的 <code>tagVariant</code> = Tag 的 <code>color</code>:<code>neutral</code> 或 12 個類別色相(<code>CategoricalColor</code>,<code>tokens/categorical-color.ts</code>)。編輯、唯讀、檢視、手機原生與選單列都從同一個值取色;沒給或認不得的值,欄位上是 neutral Tag、選單列是純文字。底色 = 該色相的淡底(step-1),字 = step-7,neutral = <code>--secondary</code> 底 + <code>--foreground</code> 字。</>}>
        <div className="overflow-x-auto">
          <table className="border-collapse">
            <thead><tr><Th>tagVariant</Th><Th>編輯</Th><Th>唯讀</Th><Th>底色</Th><Th>字色</Th></tr></thead>
            <tbody>
              {TAG_COLOR_ORDER.map((color) => (
                <tr key={color} data-tag-color-row={color}>
                  <Td mono>{color}</Td>
                  <Td><Select aria-label={`議題標籤(${ISSUE_LABEL_NAMES[color]} · 編輯)`} display="tag" options={issueLabelOptions} value={color} size="sm" /></Td>
                  <Td><Select aria-label={`議題標籤(${ISSUE_LABEL_NAMES[color]} · 唯讀)`} mode="readonly" display="tag" options={issueLabelOptions} value={color} size="sm" /></Td>
                  <Td mono><TokenValue value={TAG_COLOR_TOKENS[color].bg} /></Td>
                  <Td mono><TokenValue value={TAG_COLOR_TOKENS[color].text} /></Td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ExampleSection>
    </ExampleStack>
  ),
  // 量每一列兩顆 Tag(編輯 / 唯讀)的實際底色與字色 = 該列 token 解出的顏色(同一個主題下,用探針元素解 var())。
  // 對照組:select.tsx optionTagColor 只認舊的五色 → purple 等列變 neutral 灰底 → 這裡丟錯,storybook 的 play 失敗
  // (story-demo-focus 全 story 掃描判 INSTRUMENT-FAIL、exit 1,ci.yml「Demo focus sweep」)。
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const probe = document.createElement('div')
    canvasElement.appendChild(probe)
    const resolveToken = (prop: 'backgroundColor' | 'color', token: string) => {
      probe.style[prop] = `var(${token})`
      return getComputedStyle(probe)[prop]
    }
    // Tag 帶 transition-colors:主題在渲染後才切(深色)時,這一刻量到的是淺 → 深的過渡中間值。先讓樣式生效、等過渡跑完再量(穩態)
    const allTags = Array.from(canvasElement.querySelectorAll<HTMLElement>('[data-tag-color-row] [data-tag-root]'))
    for (const tag of allTags) void getComputedStyle(tag).backgroundColor
    await Promise.all(allTags.flatMap((tag) => tag.getAnimations().map((a) => a.finished.catch(() => undefined))))
    const problems: string[] = []
    let measured = 0
    for (const color of TAG_COLOR_ORDER) {
      const want = { bg: resolveToken('backgroundColor', TAG_COLOR_TOKENS[color].bg), text: resolveToken('color', TAG_COLOR_TOKENS[color].text) }
      // 期望值解不出來(token 不存在 → 透明)時 Tag 也可能是透明 —— 兩邊相等不代表對,先擋掉這種假綠
      if (want.bg === 'rgba(0, 0, 0, 0)' || want.bg === 'transparent') problems.push(`${color}:${TAG_COLOR_TOKENS[color].bg} 解不出顏色`)
      const tags = Array.from(canvasElement.querySelectorAll<HTMLElement>(`[data-tag-color-row="${color}"] [data-tag-root]`))
      if (tags.length !== 2) problems.push(`${color}:應有 2 顆 Tag(編輯、唯讀),量到 ${tags.length}`)
      for (const tag of tags) {
        const cs = getComputedStyle(tag)
        measured++
        if (cs.backgroundColor !== want.bg) problems.push(`${color}「${tag.textContent}」底色 ${cs.backgroundColor} ≠ ${TAG_COLOR_TOKENS[color].bg}(${want.bg})`)
        if (cs.color !== want.text) problems.push(`${color}「${tag.textContent}」字色 ${cs.color} ≠ ${TAG_COLOR_TOKENS[color].text}(${want.text})`)
      }
    }
    probe.remove()
    if (measured !== TAG_COLOR_ORDER.length * 2) problems.push(`量到 ${measured} 顆 Tag,應為 ${TAG_COLOR_ORDER.length * 2}`)
    await expect(problems).toEqual([])
  },
}

/* ═══════════════════════════════════════════════════════════════════════════
   4. 尺寸對照表 — Size Token Comparison
   ═══════════════════════════════════════════════════════════════════════════ */

export const SizeMatrix = {
  name: '尺寸對照表',
  render: () => (
    <ExampleStack>
      <ExampleSection title="Size Token 對照" description="每個 size 對應的 token 一覽。Field 高度使用 --field-height-* semantic token（rem），與 Button 共用。density 切換由系統自動處理。" />

      {/* ── text mode token table ── */}
      <ExampleSection title="text 模式">
        <div className="overflow-x-auto">
          <table className="border-collapse text-caption">
            <thead><tr>
              <Th>屬性</Th>
              {SIZES.map((sz) => <Th key={sz}>{sz}{sz === 'md' ? '（預設）' : ''}</Th>)}
            </tr></thead>
            <tbody>
              {([
                { label: '高度', get: (s: SizeSpec) => ({ token: s.heightToken, sub: s.height }) },
                { label: '左右內距', get: (s: SizeSpec) => ({ token: s.pxToken, sub: s.px }) },
                { label: '元素間距', get: (s: SizeSpec) => ({ token: s.gapToken, sub: s.gap }) },
                { label: '字體', get: (s: SizeSpec) => ({ token: s.fontToken, sub: s.font }) },
                { label: 'Icon 尺寸', get: (s: SizeSpec) => ({ token: undefined, sub: `${s.icon}px` }) },
              ]).map((row) => (
                <tr key={row.label}>
                  <Td>{row.label}</Td>
                  {SIZES.map((sz) => {
                    const { token, sub } = row.get(SIZE_SPECS[sz])
                    return (
                      <Td key={sz} mono>
                        {token && <div className="text-fg-secondary">{token}</div>}
                        {sub && <div className="text-fg-muted text-[10px]">{sub}</div>}
                      </Td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ExampleSection>

      {/* ── tag mode additional tokens ── */}
      <ExampleSection title="tag 模式額外 token" description={<>tag 模式的 padding 用 calc() 公式讓 Tag 四邊等距：px = (field-height − 2px 邊框 − tag-height) / 2（sm/md 3px、lg 5px）。右側 paddingRight 固定 12px（--field-px token）。</>}>
        <div className="overflow-x-auto">
          <table className="border-collapse text-caption">
            <thead><tr>
              <Th>屬性</Th>
              {SIZES.map((sz) => <Th key={sz}>{sz}</Th>)}
            </tr></thead>
            <tbody>
              <tr>
                <Td>Tag 尺寸</Td>
                {SIZES.map((sz) => (
                  <Td key={sz} mono>
                    <div className="text-fg-secondary">{sz === 'sm' ? 'tag-sm' : sz === 'md' ? 'tag-md' : 'tag-lg'}</div>
                    <div className="text-fg-muted text-[10px]">{SIZE_SPECS[sz].tagHeight}</div>
                  </Td>
                ))}
              </tr>
              <tr>
                <Td>tagPadding (px)</Td>
                {SIZES.map((sz) => (
                  <Td key={sz} mono>
                    <div className="text-fg-secondary">calc()</div>
                    <div className="text-fg-muted text-[10px]">{SIZE_SPECS[sz].tagPaddingFormula}</div>
                  </Td>
                ))}
              </tr>
              <tr>
                <Td>paddingRight</Td>
                {SIZES.map((sz) => (
                  <Td key={sz} mono>
                    <div className="text-fg-secondary">var(--field-px)</div>
                    <div className="text-fg-muted text-[10px]">12px（固定）</div>
                  </Td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </ExampleSection>

      {/* ── Visual preview: text mode ── */}
      <ExampleSection title="預覽 — text 模式">
        <div className="overflow-x-auto">
          <table className="border-collapse">
            <thead><tr>
              <Th>Mode</Th>
              {SIZES.map((sz) => <Th key={sz}>{sz}</Th>)}
            </tr></thead>
            <tbody>
              {MODES.map((m) => (
                <tr key={m}>
                  <Td mono>{m}</Td>
                  {SIZES.map((sz) => (
                    <Td key={sz}>
                      <Select aria-label={`狀態(${m} · ${sz} · text 模式)`} mode={m} display="plain" size={sz} options={statusOptions} value="active" disabled={m === 'disabled'} />
                    </Td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ExampleSection>

      {/* ── Visual preview: tag mode ── */}
      <ExampleSection title="預覽 — tag 模式">
        <div className="overflow-x-auto">
          <table className="border-collapse">
            <thead><tr>
              <Th>Mode</Th>
              {SIZES.map((sz) => <Th key={sz}>{sz}</Th>)}
            </tr></thead>
            <tbody>
              {MODES.map((m) => (
                <tr key={m}>
                  <Td mono>{m}</Td>
                  {SIZES.map((sz) => (
                    <Td key={sz}>
                      <Select aria-label={`狀態(${m} · ${sz} · tag 模式)`} mode={m} display="tag" size={sz} options={statusOptions} value="active" disabled={m === 'disabled'} />
                    </Td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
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
    <div className="max-w-3xl text-body text-fg-secondary">
      <h3 className="text-h5 text-foreground mb-[var(--layout-space-tight)]">無障礙設計</h3>
      <div className="flex flex-col gap-[var(--layout-space-tight)]">
        <p>無障礙行為依裝置分兩條路徑:</p>
        <p><b>ARIA / Pattern</b>:桌機(非觸控)觸發點是一個容器,標記  role="combobox"  +  aria-expanded  /  aria-haspopup="listbox" ,選項在浮層的 listbox 裡;searchable 模式時容器內另放一個可打字篩選的  &lt;input&gt; (開啟時焦點在它身上,帶  aria-activedescendant  指向反白的選項;滑鼠點選項與 Enter 相同,收起前焦點不離開它)。手機(觸控)改用瀏覽器原生的  &lt;select&gt;  element,直接取得作業系統內建的無障礙與 picker。Field wrapper 兩邊都補  aria-invalid  /  aria-required  /  aria-describedby  /  aria-errormessage ;手機原生  &lt;select&gt;  另由 FieldLabel 的  htmlFor  關聯取得 accessible name。</p>
        <p><b>Keyboard 行為</b>:</p>
        <ul className="list-disc pl-5 space-y-1">
          <li>Tab — 聚焦到觸發點</li>
          <li>Enter / Space — 展開選單(searchable 模式則直接進入打字篩選)</li>
          <li>↑ / ↓ — 選單展開後在選項間移動</li>
          <li>字母鍵 — searchable 模式為打字篩選(焦點在觸發點本身時打字 = 展開選單、字進搜尋框);手機原生 &lt;select&gt; 為平台內建 type-to-jump 逐字定位(桌機非 searchable combobox 無逐字定位)</li>
          <li>Backspace(clearable、關鍵字空白;不可搜尋時選單關著)— 清掉值,同按右側 clear 按鈕,讀屏念「已移除『X』」</li>
          <li>Enter — 選定目前 highlight 的選項並關閉</li>
          <li>Tab / Shift+Tab(選單展開時)— 同樣選定目前 highlight 的選項並關閉,焦點走到觸發點的下一個 / 上一個可 Tab 元素(= 選單關著時按 Tab 會到的同一格)</li>
          <li>Esc — 關閉選單、不選定(清除值走右側 clear 按鈕或 Backspace,非 Esc)</li>
        </ul>
        <p><b>Focus</b>:DS focus 藍框( focus-within:!border-primary )由 Field wrapper 提供;手機原生  &lt;select&gt;  另有系統 focus ring。</p>
        <p><b>驗證</b>:Storybook a11y addon panel 應 0 critical violation;鍵盤完整可操作(無需滑鼠)。WCAG AA contrast ≥ 4.5:1(text)/ 3:1(UI)。</p>
      </div>
    </div>
  ),
}
