import type { Meta } from '@storybook/react-vite'
import { useState, useEffect, type ComponentProps } from 'react'
import { Combobox } from './combobox'
import { SegmentedControl, SegmentedControlItem } from '@/design-system/components/SegmentedControl/segmented-control'
import { Tag } from '@/design-system/components/Tag/tag'
import { BpZone, PropRow, Swatch, TkVal, TokenAnnotation } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { CATEGORY_OPTIONS_WITH_CLOTHING as categoryOptions } from '@/design-system/stories-helpers/data/product-catalog'
import { ExampleSection, ExampleStack } from '@/design-system/stories-helpers/examples/tutorial-page'
import { ScrollArea, ScrollBar } from '@/design-system/components/ScrollArea/scroll-area'

const meta: Meta = {
  title: 'Design System/Components/Combobox/設計規格',
  parameters: { layout: 'padded' },
}
export default meta

// 規格頁 / 原則頁 / 展示頁的樣本也要能操作(F-S2「畫面上看得到的按鈕都要能動」):受控元件自帶一份 state,改值會真的改
function LiveCombobox({ value: initial, ...rest }: ComponentProps<typeof Combobox>) {
  const [value, setValue] = useState(initial)
  return <Combobox {...rest} value={value} onChange={setValue} />
}


/* ═══════════════════════════════════════════════════════════════════════════
   Types & Data
   ═══════════════════════════════════════════════════════════════════════════ */

type ModeKey = 'edit' | 'readonly' | 'disabled'
type StateKey = 'default' | 'hover' | 'focus' | 'disabled'
type SizeKey = 'sm' | 'md' | 'lg'
type ColorSpec = { bg: string; text: string; border: string; icon: string }

const MODES: ModeKey[] = ['edit', 'readonly', 'disabled']
const SIZES: SizeKey[] = ['sm', 'md', 'lg']

/** Mode x State token map — traced from field-wrapper.tsx cva + combobox.tsx */
const TOKEN_MAP: Record<ModeKey, Record<StateKey, ColorSpec>> = {
  edit: {
    default:  { bg: '--surface', text: '--foreground', border: '--border',       icon: '--fg-muted' },
    hover:    { bg: '--surface', text: '--foreground', border: '--border-hover',  icon: '--fg-muted' },
    focus:    { bg: '--surface', text: '--foreground', border: '--primary',       icon: '--fg-muted' },
    disabled: { bg: '--bg-disabled', text: '--fg-disabled', border: 'transparent', icon: '--fg-disabled' },
  },
  readonly: {
    default:  { bg: '--bg-readonly', text: '--foreground', border: 'transparent', icon: '—' },
    hover:    { bg: '--bg-readonly', text: '--foreground', border: 'transparent', icon: '—' },
    // focus 欄 = 鍵盤聚焦 → 透明邊框轉主色;滑鼠點不變(field-wrapper.tsx readonly compound,2026-11-11;原寫透明自 2026-09-10 起已過時)
    focus:    { bg: '--bg-readonly', text: '--foreground', border: '--primary', icon: '—' },
    disabled: { bg: '--bg-readonly', text: '--foreground', border: 'transparent', icon: '—' },
  },
  disabled: {
    default:  { bg: '--bg-disabled', text: '--fg-disabled', border: 'transparent', icon: '--fg-disabled' },
    hover:    { bg: '--bg-disabled', text: '--fg-disabled', border: 'transparent', icon: '--fg-disabled' },
    focus:    { bg: '--bg-disabled', text: '--fg-disabled', border: 'transparent', icon: '--fg-disabled' },
    disabled: { bg: '--bg-disabled', text: '--fg-disabled', border: 'transparent', icon: '--fg-disabled' },
  },
}

/** Error state overrides (edit mode only) — traced from combobox.tsx error classes */
const ERROR_COLORS: Record<StateKey, ColorSpec> = {
  default: { bg: '--surface', text: '--foreground', border: '--error',       icon: '--fg-muted' },
  hover:   { bg: '--surface', text: '--foreground', border: '--error-hover', icon: '--fg-muted' },
  focus:   { bg: '--surface', text: '--foreground', border: '--error',       icon: '--fg-muted' },
  disabled:{ bg: '--bg-disabled', text: '--fg-disabled', border: 'transparent', icon: '--fg-disabled' },
}

interface SizeSpec {
  heightToken: string; height: string
  fontToken: string; font: string
  icon: number
  tagSize: string; tagHeight: string
  tagPaddingCalc: string; tagInset: string
  tagGap: string
}

const SIZE_SPECS: Record<SizeKey, SizeSpec> = {
  sm: {
    heightToken: 'h-field-sm', height: '28px',
    fontToken: 'text-body', font: '14px',
    icon: 16,
    tagSize: 'tag-sm', tagHeight: '20px',
    // 公式 SSOT = Field/field-wrapper.tsx fieldTagInsetX/Y(扣 2px 邊框;閘 scripts/gates/browser/tag-field-vertical-inset.mjs)
    tagPaddingCalc: '(field-height-sm − 2px − tag-height-sm) / 2', tagInset: '3px',
    tagGap: '4px',
  },
  md: {
    heightToken: 'h-field-md', height: '32px',
    fontToken: 'text-body', font: '14px',
    icon: 16,
    tagSize: 'tag-md', tagHeight: '24px',
    tagPaddingCalc: '(field-height-md − 2px − tag-height-md) / 2', tagInset: '3px',
    tagGap: '4px',
  },
  lg: {
    heightToken: 'h-field-lg', height: '36px',
    fontToken: 'text-body-lg', font: '16px',
    icon: 20,
    tagSize: 'tag-lg (=md)', tagHeight: '24px',
    tagPaddingCalc: '(field-height-lg − 2px − tag-height-lg) / 2', tagInset: '5px',
    tagGap: '4px',
  },
}

/* ═══════════════════════════════════════════════════════════════════════════
   Shared UI Components
   ═══════════════════════════════════════════════════════════════════════════ */

/*
 * NOTE: Kept local (not imported from `_anatomy/anatomy-utils`) because the
 * Button-family inspector layout diverges visually from the canonical helpers:
 * H3 `text-h6 font-semibold` (not `text-body font-bold mb-2`), Desc has no
 * bottom margin, Th/Td use `p-2 border-b border-divider` row style, and
 * Swatch defaults to `size="md"` for inline token chips.
 */
const Th = ({ children }: { children: React.ReactNode }) => (
  <th className="text-left p-2 border-b border-divider text-fg-muted font-medium text-caption whitespace-nowrap">{children}</th>
)
const Td = ({ children, mono }: { children: React.ReactNode; mono?: boolean }) => (
  <td className={`p-2 border-b border-divider align-top whitespace-nowrap text-caption ${mono ? 'font-mono' : ''}`}>{children}</td>
)

const TokenValue = ({ value }: { value: string }) => (
  <span className="inline-flex items-center gap-2"><Swatch value={value} size="md" /><span>{value}</span></span>
)

/* ═══════════════════════════════════════════════════════════════════════════
   Blueprint Zone helpers
   ═══════════════════════════════════════════════════════════════════════════ */

const Z = {
  pad:   { bg: 'rgba(194,225,154,0.6)', border: 'rgba(139,179,91,0.9)', text: '#5a7a2e' },
  icon:  { bg: 'rgba(166,208,245,0.6)', border: 'rgba(80,145,210,0.9)', text: '#2d6a9f' },
  gap:   { bg: 'rgba(253,218,158,0.6)', border: 'rgba(218,165,60,0.9)', text: '#8a6010' },
  label: { bg: 'rgba(199,178,230,0.6)', border: 'rgba(138,103,190,0.9)', text: '#6035a8' },
  tag:   { bg: 'rgba(255,199,199,0.6)', border: 'rgba(210,100,100,0.9)', text: '#a03030' },
  dim:   { text: '#d04040' },
}

/* ═══════════════════════════════════════════════════════════════════════════
   1. 元件總覽
   ═══════════════════════════════════════════════════════════════════════════ */

export const Overview = {
  name: '元件總覽',
  render: () => (
    <div className="flex flex-col gap-8">
      <ExampleSection title="欄位結構" description="桌機與觸控裝置都開啟 SelectMenu。可編輯時由左至右排列已選標籤、欄位內搜尋框、清除按鈕、儲存進度與展開箭頭。">
        <LiveCombobox
          options={categoryOptions}
          value={['electronics', 'food']}
          searchable
          searchIn="trigger"
          clearable
          width={320}
          aria-label="商品分類（欄位內搜尋）"
        />
        <p className="text-caption text-fg-secondary">欄位內搜尋框在空值時仍能輸入。唯讀與停用都隱藏移除和清除按鈕，只有停用時保留灰色箭頭。</p>
      </ExampleSection>

      {/* Props table */}
      <ExampleSection title="Props">
        <ScrollArea>
          <table className="text-caption border-collapse">
            <thead><tr><Th>Prop</Th><Th>Type</Th><Th>Default</Th><Th>說明</Th></tr></thead>
            <tbody>
              {[
                ['mode', "'edit'|'view'|'readonly'|'disabled'", "'edit'", '明確指定 mode 時，優先於 disabled'],
                ['size', "'sm'|'md'|'lg'", "'md'", '尺寸，與 Button 共用 field-height token'],
                ['options', 'ComboboxOption[]', '—', '每個選項需有 value 和 label，可附圖示、說明或群組'],
                ['groups', 'SelectMenuGroupConfig[]', '—', 'option.group 對應 groups 的 key'],
                ['unrestricted', 'boolean', 'false', '允許單獨選取「不限」，與具體選項互斥'],
                ['value', 'string[]', '[]', '已選值陣列，由外層保存並透過 onChange 更新'],
                ['onChange', '(value: string[]) => void', '—', '選值改變回呼'],
                ['error', 'boolean', 'false', '紅色邊框，只在 edit 模式有視覺效果'],
                ['wrap', 'boolean', 'false', '標籤換行，欄位隨內容增高'],
                ['clearable', 'boolean', 'false', '有值或欄位內有搜尋文字時，顯示清除按鈕'],
                ['loading', 'boolean', 'false', '讀取、驗證或儲存目前值時，欄位顯示進度與 aria-busy'],
                ['optionsLoading', 'boolean', 'false', '讀取選項時，清單內顯示載入提示'],
                ['suggestions', 'ComboboxOption[]', '—', '遠端搜尋尚未輸入時顯示的建議項目'],
                ['searchable', 'boolean', 'false', '開啟搜尋，位置由 searchIn 決定'],
                ['searchIn', "'menu' | 'trigger'", "'menu'", 'menu 在選單內搜尋，勾選後保留關鍵字。trigger 在欄位內搜尋，勾選後清空關鍵字'],
                ['placeholder', 'string', '—', '未選取時的提示文字，預設為「選擇…」'],
                ['disabled', 'boolean', 'false', '未指定 mode 時套用停用樣式'],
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
   2. 元件檢閱器
   ═══════════════════════════════════════════════════════════════════════════ */

const InspectorInner = () => {
  const [mode, setMode] = useState<ModeKey>('edit')
  const [size, setSize] = useState<SizeKey>('md')
  const [error, setError] = useState(false)
  const [wrap, setWrap] = useState(false)
  const [clearable, setClearable] = useState(false)
  const [value, setValue] = useState<string[]>(['electronics', 'food', 'lifestyle'])

  const isEdit = mode === 'edit'

  // error only visible in edit mode
  useEffect(() => { if (!isEdit) setError(false) }, [isEdit])

  const resolvedMode = mode
  const s = SIZE_SPECS[size]
  const colors = error ? ERROR_COLORS['default'] : TOKEN_MAP[resolvedMode]['default']

  return (
    <div className="flex flex-col gap-6">
      {/* Controls — 互斥切換消費 SegmentedControl(segmented-control.spec.md「何時用」2–5 個互斥選項;
          取代手刻 Tab:它靜止借 neutral-hover、hover 借 neutral-active,是 color.spec.md 成對 token 的錯配) */}
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-fg-secondary w-16 shrink-0">Mode</span>
          <SegmentedControl size="sm" aria-label="Mode" value={mode} onValueChange={(v) => setMode(v as ModeKey)}>
            {MODES.map((m) => <SegmentedControlItem key={m} value={m}>{m}</SegmentedControlItem>)}
          </SegmentedControl>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-fg-secondary w-16 shrink-0">Size</span>
          <SegmentedControl size="sm" aria-label="Size" value={size} onValueChange={(v) => setSize(v as SizeKey)}>
            {SIZES.map((sz) => <SegmentedControlItem key={sz} value={sz}>{sz}</SegmentedControlItem>)}
          </SegmentedControl>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-fg-secondary w-16 shrink-0">Error</span>
          {/* 停用項用元件自身 disabled(segmented-control.spec.md「disabled」);停用項不得是當前值 → value 取實際生效值 */}
          <SegmentedControl size="sm" aria-label="Error" value={error && isEdit ? 'on' : 'off'} onValueChange={(v) => setError(v === 'on')}>
            <SegmentedControlItem value="off">off</SegmentedControlItem>
            <SegmentedControlItem value="on" disabled={!isEdit}>on</SegmentedControlItem>
          </SegmentedControl>
          {!isEdit && <span className="text-[11px] text-fg-secondary">僅 edit 模式</span>}
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-fg-secondary w-16 shrink-0">Wrap</span>
          <SegmentedControl size="sm" aria-label="Wrap" value={wrap ? 'on' : 'off'} onValueChange={(v) => setWrap(v === 'on')}>
            <SegmentedControlItem value="off">off</SegmentedControlItem>
            <SegmentedControlItem value="on">on</SegmentedControlItem>
          </SegmentedControl>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-fg-secondary w-16 shrink-0">Clearable</span>
          <SegmentedControl size="sm" aria-label="Clearable" value={clearable ? 'on' : 'off'} onValueChange={(v) => setClearable(v === 'on')}>
            <SegmentedControlItem value="off">off</SegmentedControlItem>
            <SegmentedControlItem value="on">on</SegmentedControlItem>
          </SegmentedControl>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-fg-secondary w-16 shrink-0">Value</span>
          {/* 「有值 (3)」再點一次 = 還原成 3 筆(預覽裡移除過 tag 時);已選中項再點不會觸發 onValueChange(spec「點擊已選中 item:不取消選取」),故另掛 onClick */}
          <SegmentedControl size="sm" aria-label="Value" value={value.length > 0 ? 'filled' : 'empty'} onValueChange={(v) => setValue(v === 'filled' ? ['electronics', 'food', 'lifestyle'] : [])}>
            <SegmentedControlItem value="filled" onClick={() => setValue(['electronics', 'food', 'lifestyle'])}>有值 (3)</SegmentedControlItem>
            <SegmentedControlItem value="empty">空值</SegmentedControlItem>
          </SegmentedControl>
        </div>
      </div>

      {/* Preview + Panel */}
      <div className="flex gap-6 items-start">
        {/* Left: preview + blueprint */}
        <div className="flex flex-col gap-5 min-w-[340px]">
          <div className="px-10 py-8 rounded-md bg-canvas border border-divider flex items-center justify-center">
            <Combobox
              mode={mode}
              size={size}
              error={error}
              wrap={wrap}
              clearable={clearable}
              options={categoryOptions}
              value={value}
              onChange={setValue}
              placeholder="選擇分類"
              aria-label="產品分類"
              width={288}
            />
          </div>

          {/* Blueprint */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-4 text-[10px]">
              {[
                { c: Z.pad, l: 'tagPadding' },
                { c: Z.tag, l: 'Tag (dismiss)' },
                { c: Z.gap, l: 'tag gap' },
                { c: Z.icon, l: 'chevron / clear' },
              ].map(({ c, l }) => (
                <span key={l} className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-md" style={{ background: c.bg, border: `1px dashed ${c.border}` }} />
                  <span className="font-medium" style={{ color: c.text }}>{l}</span>
                </span>
              ))}
            </div>
            <div className="flex items-center">
              <div className="flex items-center rounded-md overflow-hidden" style={{ height: 52, outline: `2px solid ${Z.dim.text}22` }}>
                <BpZone w={36} color={Z.pad} label="tagPad" sub={s.tagPaddingCalc} />
                <BpZone w={64} color={Z.tag} label="Tag" sub={s.tagSize} />
                <BpZone w={24} color={Z.gap} label="gap" sub={s.tagGap} />
                <BpZone w={64} color={Z.tag} label="Tag" sub={s.tagSize} />
                <BpZone w={24} color={Z.gap} label="gap" sub={s.tagGap} />
                <BpZone w={36} color={Z.tag} label="+N" sub="overflow" />
                <BpZone w={24} color={Z.gap} label="gap" sub="8px" />
                <BpZone w={32} color={Z.icon} label={`${s.icon}px`} sub="chevron" />
                <BpZone w={36} color={Z.pad} label="pr" sub="12px" />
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
            <p className="text-[10px] text-fg-muted">寬度為示意比例，實際由內容決定。wrap 模式時 height: auto，高度隨 Tag 數量展開</p>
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
            <PropRow labelTone="secondary" label="Fill"><TokenValue value={colors.bg} /></PropRow>
            <PropRow labelTone="secondary" label="Text"><TokenValue value={colors.text} /></PropRow>
            <PropRow labelTone="secondary" label="Stroke"><TokenValue value={colors.border} /></PropRow>
            {mode !== 'readonly' && <PropRow labelTone="secondary" label="Icon"><TokenValue value={colors.icon} /></PropRow>}
          </div>

          {/* LAYOUT */}
          <div className="px-4 py-1">
            <div className="py-2 border-b border-divider"><span className="text-[10px] font-semibold text-fg-muted uppercase tracking-wider">Layout</span></div>
            <PropRow labelTone="secondary" label="高度" dot={Z.dim.text}>
              {wrap
                ? <span>auto (content)</span>
                : <TkVal token={s.heightToken} value={s.height} />
              }
            </PropRow>
            <PropRow labelTone="secondary" label="tagPadding" dot={Z.pad.text}><TkVal token="calc()" value={s.tagPaddingCalc} /></PropRow>
            <PropRow labelTone="secondary" label="右側內距">var(--field-px) (12px)</PropRow>
            <PropRow labelTone="secondary" label="Tag 間距" dot={Z.gap.text}>{s.tagGap}</PropRow>
            <PropRow labelTone="secondary" label="Icon 尺寸" dot={Z.icon.text}>{s.icon}px</PropRow>
            <PropRow labelTone="secondary" label="Tag 高度" dot={Z.tag.text}>{s.tagHeight} ({s.tagSize})</PropRow>
            {wrap && <PropRow labelTone="secondary" label="上下內距">{s.tagInset} ({s.tagPaddingCalc})</PropRow>}
          </div>

          {/* TYPOGRAPHY */}
          <div className="px-4 py-1">
            <div className="py-2 border-b border-divider"><span className="text-[10px] font-semibold text-fg-muted uppercase tracking-wider">Typography</span></div>
            <PropRow labelTone="secondary" label="Font"><TkVal token={s.fontToken} value={s.font} /></PropRow>
            <PropRow labelTone="secondary" label="Weight"><TkVal token="font-normal" value="400" /></PropRow>
          </div>

          {/* STYLE */}
          <div className="px-4 py-1 pb-3">
            <div className="py-2 border-b border-divider"><span className="text-[10px] font-semibold text-fg-muted uppercase tracking-wider">Style</span></div>
            <PropRow labelTone="secondary" label="Radius"><TkVal token="rounded-md" value="4px" /></PropRow>
            <PropRow labelTone="secondary" label="Border"><TkVal token="border" value="1px solid" /></PropRow>
            <PropRow labelTone="secondary" label="Focus"><TkVal token="border-primary" value="1px" /></PropRow>
          </div>
        </div>
      </div>
    </div>
  )
}

export const Inspector = {
  name: '元件檢閱器',
  render: () => (
    <ExampleSection title="元件檢閱器" description="切換模式、尺寸和換行設定，對照實際欄位與標籤間距。">
      <InspectorInner />
    </ExampleSection>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   3. 色彩對照表
   ═══════════════════════════════════════════════════════════════════════════ */

export const ColorMatrix = {
  name: '色彩對照表',
  render: () => {
    const editStates: StateKey[] = ['default', 'hover', 'focus', 'disabled']
    return (
      <ExampleStack>
        <ExampleSection title="各模式的欄位色彩" description="橫向比較預設、滑入與聚焦時的顏色。切換主題時色票同步更新。" />

        {/* edit mode */}
        <ExampleSection title="edit 模式">
          <ScrollArea>
            <table className="border-collapse">
              <thead><tr><Th>State</Th>{editStates.map((st) => <Th key={st}>{st}</Th>)}</tr></thead>
              <tbody>
                <tr>
                  <td className="p-3 border-b border-divider font-mono text-caption font-medium align-top">normal</td>
                  {editStates.map((st) => (
                    <td key={st} className="p-3 border-b border-divider align-top min-w-[180px]">
                      <LiveCombobox
                        options={categoryOptions}
                        value={['electronics', 'food']}
                        size="sm"
                        disabled={st === 'disabled'}
                        aria-label={`產品分類(${st})`}
                      />
                      <TokenAnnotation colors={st === 'disabled' ? TOKEN_MAP.disabled.default : TOKEN_MAP.edit[st]} />
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="p-3 border-b border-divider font-mono text-caption font-medium align-top">error</td>
                  {editStates.map((st) => (
                    <td key={st} className="p-3 border-b border-divider align-top min-w-[180px]">
                      <LiveCombobox
                        options={categoryOptions}
                        value={['electronics', 'food']}
                        size="sm"
                        error={st !== 'disabled'}
                        disabled={st === 'disabled'}
                        aria-label={`產品分類(錯誤態、${st})`}
                      />
                      <TokenAnnotation colors={st === 'disabled' ? TOKEN_MAP.disabled.default : ERROR_COLORS[st]} />
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
            <ScrollBar orientation="horizontal" />
          </ScrollArea>
        </ExampleSection>

        {/* readonly & disabled */}
        <ExampleSection title="readonly / disabled">
          <ScrollArea>
            <table className="border-collapse">
              <thead><tr><Th>Mode</Th><Th>有值</Th><Th>空值</Th><Th>Token</Th></tr></thead>
              <tbody>
                {(['readonly', 'disabled'] as const).map((m) => (
                  <tr key={m}>
                    <Td mono>{m}</Td>
                    <td className="p-3 border-b border-divider align-top min-w-[180px]">
                      <Combobox mode={m} options={categoryOptions} value={['electronics', 'food']} size="sm" aria-label={`產品分類(${m})`} />
                    </td>
                    <td className="p-3 border-b border-divider align-top min-w-[160px]">
                      <Combobox mode={m} options={categoryOptions} value={[]} size="sm" aria-label={`產品分類(${m}、空值)`} />
                    </td>
                    <td className="p-3 border-b border-divider align-top min-w-[160px]">
                      <TokenAnnotation colors={TOKEN_MAP[m].default} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <ScrollBar orientation="horizontal" />
          </ScrollArea>
        </ExampleSection>

        {/* Tag colors in disabled mode */}
        <ExampleSection title="disabled 模式的 Tag 色彩" description={<>disabled 時 Tag 使用 bg-disabled (neutral-2) + text-fg-disabled (neutral-6)，原本的顏色完全移除。</>}>
          <div className="flex items-center gap-4">
            <div className="flex flex-col gap-1 items-start">
              <span className="text-[11px] text-fg-secondary">正常 Tag</span>
              <Tag size="sm">Electronics</Tag>
            </div>
            <span className="text-fg-muted text-caption">vs</span>
            <div className="flex flex-col gap-1 items-start">
              <span className="text-[11px] text-fg-secondary">disabled Tag</span>
              {/* aria-disabled:這顆畫的是「停用中的 Tag」,明告 inactive 才不會被 axe 當一般文字誤報 color-contrast(2026-09-29,待辦總帳 OE21) */}
              <Tag size="sm" className="bg-disabled text-fg-disabled" aria-disabled="true">Electronics</Tag>
            </div>
          </div>
        </ExampleSection>
      </ExampleStack>
    )
  },
}

/* ═══════════════════════════════════════════════════════════════════════════
   4. 尺寸對照表
   ═══════════════════════════════════════════════════════════════════════════ */

export const SizeMatrix = {
  name: '尺寸對照表',
  render: () => (
    <ExampleStack>
      <ExampleSection title="Size Token 對照" description="每個 size 對應的 token 一覽。tagPadding 用 calc() 計算確保 Tag 四邊等距——公式為 (field-height − 2px 邊框 − tag-height) / 2，sm/md 3px、lg 5px。Tag 間距固定 4px。" />

      {/* Token comparison table */}
      <ScrollArea>
        <table className="border-collapse text-caption">
          <thead><tr>
            <Th>屬性</Th>
            {SIZES.map((sz) => <Th key={sz}>{sz}{sz === 'md' ? '（預設）' : ''}</Th>)}
          </tr></thead>
          <tbody>
            <tr>
              <Td>高度</Td>
              {SIZES.map((sz) => (
                <Td key={sz} mono>
                  <div className="text-fg-secondary">{SIZE_SPECS[sz].heightToken}</div>
                  <div className="text-fg-muted text-[10px]">{SIZE_SPECS[sz].height}</div>
                </Td>
              ))}
            </tr>
            <tr>
              <Td>Tag 尺寸</Td>
              {SIZES.map((sz) => (
                <Td key={sz} mono>
                  <div className="text-fg-secondary">{SIZE_SPECS[sz].tagSize}</div>
                  <div className="text-fg-muted text-[10px]">{SIZE_SPECS[sz].tagHeight}</div>
                </Td>
              ))}
            </tr>
            <tr>
              <Td>tagPadding (x)</Td>
              {SIZES.map((sz) => (
                <Td key={sz} mono>
                  <div className="text-fg-secondary">calc()</div>
                  <div className="text-fg-muted text-[10px]">{SIZE_SPECS[sz].tagPaddingCalc}</div>
                </Td>
              ))}
            </tr>
            <tr>
              <Td>右側內距</Td>
              {SIZES.map((sz) => (
                <Td key={sz} mono>
                  <div className="text-fg-secondary">paddingRight</div>
                  <div className="text-fg-muted text-[10px]">var(--field-px) (12px)</div>
                </Td>
              ))}
            </tr>
            <tr>
              <Td>Tag 間距</Td>
              {SIZES.map((sz) => (
                <Td key={sz} mono>
                  <div className="text-fg-secondary">GAP</div>
                  <div className="text-fg-muted text-[10px]">{SIZE_SPECS[sz].tagGap}</div>
                </Td>
              ))}
            </tr>
            <tr>
              <Td>字體</Td>
              {SIZES.map((sz) => (
                <Td key={sz} mono>
                  <div className="text-fg-secondary">{SIZE_SPECS[sz].fontToken}</div>
                  <div className="text-fg-muted text-[10px]">{SIZE_SPECS[sz].font}</div>
                </Td>
              ))}
            </tr>
            <tr>
              <Td>Icon 尺寸</Td>
              {SIZES.map((sz) => (
                <Td key={sz} mono>
                  <div className="text-fg-muted text-[10px]">{SIZE_SPECS[sz].icon}px</div>
                </Td>
              ))}
            </tr>
            <tr>
              <Td>wrap 上下內距</Td>
              {SIZES.map((sz) => (
                <Td key={sz} mono>
                  <div className="text-fg-secondary">{SIZE_SPECS[sz].tagInset}</div>
                  <div className="text-fg-muted text-[10px]">(field − 2 − tag) / 2</div>
                  <div className="text-fg-muted text-[10px]">height: auto</div>
                </Td>
              ))}
            </tr>
          </tbody>
        </table>
        <ScrollBar orientation="horizontal" />
      </ScrollArea>

      {/* Visual preview — edit */}
      <ExampleSection title="預覽 — 各尺寸 edit">
        <div className="flex flex-col gap-3">
          {SIZES.map((sz) => (
            <div key={sz} className="flex items-center gap-3">
              <LiveCombobox size={sz} options={categoryOptions} value={['electronics', 'food']} width={256} aria-label={`產品分類(size=${sz})`} />
              <span className="text-caption text-fg-secondary font-mono">size=&quot;{sz}&quot;</span>
            </div>
          ))}
        </div>
      </ExampleSection>

      {/* Visual preview — readonly */}
      <ExampleSection title="預覽 — 各尺寸 readonly">
        <div className="flex flex-col gap-3">
          {SIZES.map((sz) => (
            <div key={sz} className="flex items-center gap-3">
              <Combobox mode="readonly" size={sz} options={categoryOptions} value={['electronics', 'food']} width={256} aria-label={`商品分類(readonly ${sz} 範例)`} />
              <span className="text-caption text-fg-secondary font-mono">size=&quot;{sz}&quot;</span>
            </div>
          ))}
        </div>
      </ExampleSection>
    </ExampleStack>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   5. 狀態行為
   ═══════════════════════════════════════════════════════════════════════════ */

export const StateBehavior = {
  name: '狀態行為',
  render: () => {
    const allValues = ['electronics', 'furniture', 'food', 'lifestyle', 'clothing']
    const [overflowV, setOverflowV] = useState(allValues)
    const [wrapV, setWrapV] = useState(allValues)
    const [clearV, setClearV] = useState(['electronics', 'food', 'lifestyle'])
    const [dismissV, setDismissV] = useState(['electronics', 'food', 'lifestyle'])

    return (
      <ExampleStack>
        <ExampleSection title="單行溢出" description="依序量測標籤與 +N 的實際寬度，完整放不下的標籤收進 +N。欄位或內容寬度改變時重新計算。">
          <div className="w-64">
            <Combobox
              options={categoryOptions}
              value={overflowV}
              onChange={setOverflowV}
              aria-label="產品分類(單行溢出 +N 範例)"
            />
          </div>
        </ExampleSection>

        {/* Overflow readonly */}
        <ExampleSection title="唯讀時的溢出" description="指向 +N 仍能查看收起的標籤，但無法移除。">
          <div className="w-64">
            <Combobox
              mode="readonly"
              options={categoryOptions}
              value={overflowV}
              aria-label="商品分類(readonly 溢出範例)"
            />
          </div>
        </ExampleSection>

        {/* Wrap mode */}
        <ExampleSection title="換行（wrap）" description="全部標籤都可見，右側按鈕與第一行標籤對齊。調整左側選項可同步檢查唯讀外觀。">
          <div className="flex flex-wrap gap-6">
            <div className="flex flex-col gap-1">
              <span className="text-[11px] text-fg-secondary">edit wrap</span>
              <div className="w-56">
                <Combobox
                  options={categoryOptions}
                  value={wrapV}
                  onChange={setWrapV}
                  wrap
                  aria-label="產品分類(換行模式範例)"
                />
              </div>
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-[11px] text-fg-secondary">readonly wrap</span>
              <div className="w-56">
                <Combobox
                  mode="readonly"
                  options={categoryOptions}
                  value={wrapV}
                  wrap
                  aria-label="產品分類(readonly 換行模式範例)"
                />
              </div>
            </div>
          </div>
        </ExampleSection>

        <ExampleSection title="清除全部（clearable）" description="按欄位右側的 × 清空選項和搜尋字。若清單已展開，清除後會保持開啟並反白第一列。">
          <div className="flex items-center gap-4">
            <Combobox
              options={categoryOptions}
              value={clearV}
              onChange={setClearV}
              clearable
              width={256}
              aria-label="產品分類(清除全部範例)"
            />
          </div>
        </ExampleSection>

        <ExampleSection title="逐項移除" description="按標籤上的 ×，或在清單中取消勾選。移除按鈕原本有焦點時，焦點先移到下一個可見的移除按鈕，沒有下一個才移到前一個。最後一個移除後回到欄位。">
          <div className="flex items-center gap-4">
            <Combobox
              options={categoryOptions}
              value={dismissV}
              onChange={setDismissV}
              width={288}
              aria-label="產品分類(個別移除 Tag 範例)"
            />
          </div>
        </ExampleSection>
      </ExampleStack>
    )
  },
}

// ── Accessibility ─────────────────────────────────────────────────────────
// 2026-05-17 ship per audit Dim 13(story-rules.md 6-canonical 含 Accessibility)
export const Accessibility = {
  name: '無障礙與鍵盤',
  render: () => (
    <div className="max-w-3xl text-body text-fg-secondary">
      <h3 className="text-h5 text-foreground mb-[var(--layout-space-tight)]">無障礙設計</h3>
      <div className="flex flex-col gap-[var(--layout-space-tight)]">
        <p><b>鍵盤操作</b>　Tab 聚焦欄位，↑ / ↓ 移動反白，Enter 切換勾選，Esc 關閉清單。可搜尋時直接打字會展開清單。</p>
        <p><b>選單內搜尋</b>　預設 searchIn="menu"，觸發區標記 aria-haspopup="dialog"。展開後 Tab 和 Shift+Tab 在搜尋框、清單與全選按鈕之間循環。關閉搜尋功能時略過搜尋框。</p>
        <p><b>欄位內搜尋</b>　searchIn="trigger" 時，觸發區標記 aria-haspopup="listbox"。焦點留在欄位，Tab 依文件順序移動。欄位是最後一個可聚焦元素時，Tab 可進入浮層。</p>
        <p><b>選取</b>　按 Enter 或點選後，焦點留在搜尋框。aria-activedescendant 指向反白的選項，欄位內搜尋框與欄位共用讀屏名稱。</p>
        <p><b>移除</b>　欄位內沒有搜尋字時，按 Backspace 移除最後一個值，讀屏會朗讀移除訊息。其他模式要先關閉清單並聚焦欄位。浮層搜尋框中的 Backspace 只刪文字。</p>
      </div>
    </div>
  ),
}
