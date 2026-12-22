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
import { ScrollArea, ScrollBar } from '@/design-system/components/ScrollArea/scroll-area'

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
      <ExampleSection title="選取值的顯示方式" description="桌機以 SelectMenu 展開選項。主要指標為觸控時使用原生選擇器，透明的 select 覆蓋在標籤上。">
        <div className="flex flex-col gap-2">
          {([
            { display: 'plain' as const, desc: '預設顯示文字。startIcon 代表欄位，option.icon 代表所選的值。' },
            { display: 'tag' as const, desc: '以 tagVariant 決定標籤顏色，不搭配 startIcon。' },
          ]).map(({ display, desc }) => (
            <div key={display} className="flex items-center gap-4">
              <div className="w-52 shrink-0">
                <Select aria-label={`狀態(display=${display})`} display={display} options={statusOptions} defaultValue="active" size="md" />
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
        <ScrollArea>
          <table className="text-caption border-collapse">
            <thead><tr><Th>Prop</Th><Th>Type</Th><Th>Default</Th><Th>說明</Th></tr></thead>
            <tbody>
              {[
                ['mode', "'edit'|'view'|'readonly'|'disabled'", "'edit'", 'edit 可編輯，view 只顯示值，readonly 可聚焦唯讀，disabled 停用'],
                ['variant', "'default'", "'default'", '欄位外觀，預設繼承 Field 設定'],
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
                ['loading', 'boolean', 'false', '讀取、驗證或儲存目前值。在箭頭左側顯示進度並標記 aria-busy，仍可選取'],
                ['optionsLoading', 'boolean', 'false', '讀取清單。無可顯示的選項時顯示載入列，本機保留舊選項，遠端清空舊結果'],
                ['filterOption', 'boolean', 'true', '遠端搜尋傳 false，直接列出回傳結果'],
                ['onSearchChange', '(value: string) => void', '—', '搜尋字變更或清空時呼叫'],
                ['suggestions', 'SelectOption[]', '—', '遠端搜尋尚未輸入時的建議群組'],
                ['suggestionsLabel', 'string', "'建議'", '建議群組標題'],
                ['searchHintText', 'string', "'輸入關鍵字搜尋'", '遠端搜尋、關鍵字空、沒有建議也沒在載入時的提示列文案'],
                ['emptyText', 'string', "'沒有選項'", '選項為空或搜尋無結果時顯示的文字'],
                ['startIcon', 'LucideIcon', '—', '固定欄位圖示，限 plain。代表選項的圖示用 option.icon'],
                ['error', 'boolean', 'false', '紅色邊框 + aria-invalid（僅 edit 模式有視覺效果）'],
                ['defaultOpen', 'boolean', 'false', '初次呈現時展開清單'],
                ['onOpenChange', '(open: boolean) => void', '—', 'open 狀態變更 callback'],
                ['showDisplayEndIcon', 'boolean', 'false', 'view 模式顯示向下箭頭'],
                ['selectedItemRenderer', '(opt: SelectOption) => ReactNode', '—', '自訂四種模式的已選內容，view 僅顯示值'],
                ['disabled', 'boolean', '—', '未指定 mode 時套用停用樣式'],
              ].map(([p, t, d, desc]) => (
                <tr key={p}><Td mono>{p}</Td><Td mono>{t}</Td><Td mono>{d}</Td><Td>{desc}</Td></tr>
              ))}
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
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
    <ExampleSection title="元件檢閱器" description="切換尺寸、模式與圖示，對照欄位實際使用的外觀和間距。">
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
      <ExampleSection title="各模式的欄位色彩" description="plain 與 tag 共用欄位外框色彩。切換主題可對照實際顏色。" />

      {/* ── Normal: mode x state ── */}
      <ScrollArea>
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
        <ScrollBar orientation="horizontal" />
      </ScrollArea>

      {/* ── Error state (edit only) ── */}
      <ExampleSection title="error = true（僅 edit 模式有視覺效果）">
        <ScrollArea>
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
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </ExampleSection>

      {/* ── Tag mode color comparison ── */}
      <ExampleSection title="純文字與標籤的色彩差異">
        <ScrollArea>
          <table className="border-collapse">
            <thead><tr><Th>Mode</Th><Th>plain 模式</Th><Th>tag 模式</Th><Th>差異說明</Th></tr></thead>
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
                    {m === 'edit' && '標籤依 tagVariant 取色'}
                    {m === 'readonly' && '欄位背景改為 bg-readonly'}
                    {m === 'disabled' && '欄位背景改為 bg-disabled，標籤維持原色'}
                  </Td>
                </tr>
              ))}
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </ExampleSection>

      {/* ── tag 模式 × 全部類別色 ── */}
      <ExampleSection title="標籤色票" description="tagVariant 接受 neutral 或 12 種類別色。未指定或無法辨識時，欄位顯示中性標籤，清單顯示純文字。">
        <ScrollArea>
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
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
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
        <ScrollArea>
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
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </ExampleSection>

      {/* ── tag mode additional tokens ── */}
      <ExampleSection title="tag 模式額外 token" description={<>tag 模式的 padding 用 calc() 公式讓 Tag 四邊等距：px = (field-height − 2px 邊框 − tag-height) / 2（sm/md 3px、lg 5px）。右側 paddingRight 固定 12px（--field-px token）。</>}>
        <ScrollArea>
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
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </ExampleSection>

      {/* ── Visual preview: text mode ── */}
      <ExampleSection title="預覽 — text 模式">
        <ScrollArea>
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
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </ExampleSection>

      {/* ── Visual preview: tag mode ── */}
      <ExampleSection title="預覽 — tag 模式">
        <ScrollArea>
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
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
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
        <p><b>桌機</b>　觸發欄位標記 role="combobox"、aria-expanded 與 aria-haspopup="listbox"。可搜尋時焦點留在輸入框，由 aria-activedescendant 指向反白選項。</p>
        <p><b>觸控</b>　原生 &lt;select&gt; 透過 FieldLabel 的 htmlFor 取得名稱。兩種介面都由 Field 提供 aria-invalid、aria-required、aria-describedby 與 aria-errormessage。</p>
        <p><b>鍵盤操作（桌機）</b></p>
        <ul className="list-disc pl-5 space-y-1">
          <li>Tab 聚焦欄位，Enter 或空白鍵展開清單，↑ / ↓ 移動反白。</li>
          <li>可搜尋時直接打字就會展開並篩選。一般桌機清單不支援按字母跳到選項。</li>
          <li>Enter 選取反白項目並關閉。Tab 或 Shift+Tab 也會選取，再移到下一個或上一個可聚焦元素。</li>
          <li>Esc 關閉清單，保留原值。</li>
          <li>啟用 clearable 且搜尋字為空時，Backspace 清除選取並朗讀移除訊息。不可搜尋時須先收起清單。</li>
        </ul>
        <p><b>焦點</b>　Field 以主色邊框標示聚焦，原生選擇器另有系統焦點框。</p>
        <p><b>驗證</b>:Storybook a11y addon panel 應 0 critical violation;鍵盤完整可操作(無需滑鼠)。WCAG AA contrast ≥ 4.5:1(text)/ 3:1(UI)。</p>
      </div>
    </div>
  ),
}
