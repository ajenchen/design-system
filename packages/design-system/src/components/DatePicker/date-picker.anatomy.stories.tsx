// @anatomy-exempt: anatomy specs / token 對照表格用 raw <table>,非業務資料表。業務資料表才用 <DataTable>。
import type { Meta } from '@storybook/react-vite'
import { useState, useEffect, type ComponentProps } from 'react'
import { DatePicker } from './date-picker'
import {
  DATE_GRID_CLASSNAMES,
  EMPHASIS_FOCUS_RING_CLASSNAME,
  RANGE_PREVIEW_CLASSNAMES,
  dateGridHeaderClassNames,
} from '@/design-system/components/DateGrid/date-grid'
import { SegmentedControl, SegmentedControlItem } from '@/design-system/components/SegmentedControl/segmented-control'
import { BpZone, PropRow, Swatch, TkVal, TokenAnnotation, INPUT_ZONES as Z } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ExampleSection, ExampleStack, StoryLink } from '@/design-system/stories-helpers/examples/tutorial-page'
import { ScrollArea, ScrollBar } from '@/design-system/components/ScrollArea/scroll-area'

const meta: Meta = {
  title: 'Design System/Components/DatePicker/設計規格',
  parameters: { layout: 'padded' },
}
export default meta

// 規格頁 / 原則頁 / 展示頁的樣本也要能操作(F-S2「畫面上看得到的按鈕都要能動」):受控元件自帶一份 state,改值會真的改
function LiveDatePicker({ value: initial, ...rest }: ComponentProps<typeof DatePicker>) {
  const [value, setValue] = useState(initial)
  return <DatePicker {...rest} value={value} onChange={setValue} />
}


/* ═══════════════════════════════════════════════════════════════════════════
   Types & Data
   ═══════════════════════════════════════════════════════════════════════════ */

type ModeKey = 'edit' | 'readonly' | 'disabled'
type StateKey = 'default' | 'hover' | 'focus' | 'error' | 'disabled'
type SizeKey = 'sm' | 'md' | 'lg'
type ColorSpec = { bg: string; text: string; border: string; icon: string }

const MODES: ModeKey[] = ['edit', 'readonly', 'disabled']
const EDIT_STATES: StateKey[] = ['default', 'hover', 'focus', 'error', 'disabled']
const SIZES: SizeKey[] = ['sm', 'md', 'lg']

const COLOR_MAP: Record<ModeKey, Partial<Record<StateKey, ColorSpec>>> = {
  edit: {
    default:  { bg: '--surface',     text: '--foreground',  border: '--border',       icon: '--fg-muted' },
    hover:    { bg: '--surface',     text: '--foreground',  border: '--border-hover',  icon: '--fg-muted' },
    focus:    { bg: '--surface',     text: '--foreground',  border: '--primary',       icon: '--fg-muted' },
    error:    { bg: '--surface',     text: '--foreground',  border: '--error',         icon: '--fg-muted' },
    disabled: { bg: '--bg-disabled', text: '--fg-disabled', border: 'transparent',     icon: '--fg-disabled' },
  },
  readonly: {
    default:  { bg: '--bg-readonly', text: '--foreground',  border: 'transparent',     icon: '—' },
  },
  disabled: {
    default:  { bg: '--bg-disabled', text: '--fg-disabled', border: 'transparent',     icon: '--fg-disabled' },
  },
}

interface SizeSpec {
  heightToken: string; height: string
  pxToken: string; px: number
  gapToken: string; gap: number
  fontToken: string; font: string
  icon: number
  clearHover: number
}

const SIZE_SPECS: Record<SizeKey, SizeSpec> = {
  sm: { heightToken: 'h-field-sm', height: '28px', pxToken: 'px-[var(--field-px)]', px: 12, gapToken: 'gap-2', gap: 8, fontToken: 'text-body',    font: '14px', icon: 16, clearHover: 18 },
  md: { heightToken: 'h-field-md', height: '32px', pxToken: 'px-[var(--field-px)]', px: 12, gapToken: 'gap-2', gap: 8, fontToken: 'text-body',    font: '14px', icon: 16, clearHover: 18 },
  lg: { heightToken: 'h-field-lg', height: '36px', pxToken: 'px-[var(--field-px)]', px: 12, gapToken: 'gap-2', gap: 8, fontToken: 'text-body-lg', font: '16px', icon: 20, clearHover: 22 },
}

// DatePicker.Range view 的 formatRange 範例:判定表四種情況 + 一端空 + 一列 en-US(date-picker.spec.md「區間檢視合併(formatRange)」)
const RANGE_VIEW_SAMPLES: { label: string; value: [string | null, string | null]; showTime: boolean; locale?: string }[] = [
  { label: '產品週會（同一天有時段）', value: ['2026-07-15T10:00:00', '2026-07-15T11:00:00'], showTime: true },
  { label: '台中客戶拜訪出差（跨日全天）', value: ['2026-07-15', '2026-07-17'], showTime: false },
  { label: '資料庫遷移維護窗口（跨日有時段）', value: ['2026-07-15T22:00:00', '2026-07-16T01:00:00'], showTime: true },
  { label: 'v2.4 正式上線（同一刻）', value: ['2026-07-15T10:00:00', '2026-07-15T10:00:00'], showTime: true },
  { label: '季度預算審查（結束時間未定）', value: ['2026-07-15T10:00:00', null], showTime: true },
  { label: '產品週會（locale en-US）', value: ['2026-07-15T10:00:00', '2026-07-15T11:00:00'], showTime: true, locale: 'en-US' },
]

const RANGE_VIEW_PLACEHOLDER: [string, string] = ['開始時間', '結束時間']

const MODE_DESC: Record<ModeKey, string> = {
  edit:     'button trigger + Calendar icon — bg-surface + border + hover/focus 回饋,點擊開啟 Calendar Popover',
  readonly: '格式化日期文字 — bg-readonly(neutral-2) + 無邊框 + 文字正常色',
  disabled: '格式化日期文字 — bg-disabled(neutral-2) + 無邊框 + 文字灰化',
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

// 「月曆與日期格配色」對照表的 class 欄:直接讀 DateGrid 畫格陣用的那一份(DATE_GRID_CLASSNAMES 等),不手抄 ——
// 先前手抄的星期列 h-7、面板 p-3 在實作改掉後一直留在這張表上(BL-384)。`pick` 只從同一串裡挑出這一列要看的那幾個 class。
// 不換行(同 Td):長 class 串由表格外層的 ScrollArea 橫向捲動;break-all 會把這一欄擠成一字一行(實量頁高 911 → 6634)。
const pick = (classes: string, keep: (token: string) => boolean = () => true) =>
  classes.split(/\s+/).filter((token) => token && keep(token)).join(' ')
const ClassTd = ({ entries }: { entries: Array<[key: string, classes: string]> }) => (
  <td className="p-2 border-b border-divider align-top whitespace-nowrap text-caption font-mono">
    {entries.map(([key, classes]) => (
      <span key={key} className="block">{key}: {classes}</span>
    ))}
  </td>
)

const TokenValue = ({ value }: { value: string }) => (
  <span className="inline-flex items-center gap-2"><Swatch value={value} size="md" /><span>{value}</span></span>
)

/* ═══════════════════════════════════════════════════════════════════════════
   1. 元件總覽
   ═══════════════════════════════════════════════════════════════════════════ */

export const Overview = {
  name: '元件總覽',
  render: () => (
    <div className="flex flex-col gap-8">
      {/* Anatomy */}
      <ExampleSection title="欄位結構" description="可編輯時，點日期或月曆圖示展開面板。唯讀時只顯示日期，停用時保留月曆圖示。">
        <div className="flex gap-8">
          {/* Edit layout */}
          <div className="flex flex-col gap-2 items-start">
            <span className="text-[11px] text-fg-muted font-medium">edit</span>
            <div className="inline-flex items-center border-2 border-dashed border-primary/30 rounded-md px-3 py-2.5 gap-2">
              {[
                { name: '日期文字 （flex-1）', color: 'success' },
                { name: 'Calendar icon', color: 'info' },
              ].map((s) => (
                <span key={s.name} className="rounded px-2 py-1 text-[11px] font-mono border border-dashed"
                  style={{ borderColor: `var(--${s.color})`, backgroundColor: `var(--${s.color}-subtle)`, color: `var(--${s.color})` }}>{s.name}</span>
              ))}
            </div>
            <span className="text-[10px] text-fg-muted font-mono">可點擊觸發列（Input 外觀）→ 點任意位置展開日期面板</span>
          </div>
          {/* Edit + clearable layout */}
          <div className="flex flex-col gap-2 items-start">
            <span className="text-[11px] text-fg-muted font-medium">edit + clearable（有值）</span>
            <div className="inline-flex items-center border-2 border-dashed border-primary/30 rounded-md px-3 py-2.5 gap-2">
              {[
                { name: '日期文字 （flex-1）', color: 'success' },
                { name: 'X clear', color: 'error' },
                { name: 'Calendar icon', color: 'info' },
              ].map((s) => (
                <span key={s.name} className="rounded px-2 py-1 text-[11px] font-mono border border-dashed"
                  style={{ borderColor: `var(--${s.color})`, backgroundColor: `var(--${s.color}-subtle)`, color: `var(--${s.color})` }}>{s.name}</span>
              ))}
            </div>
            <span className="text-[10px] text-fg-muted font-mono">clearable && value → X 在 Calendar 左側</span>
          </div>
          {/* Readonly/Disabled layout */}
          <div className="flex flex-col gap-2 items-start">
            <span className="text-[11px] text-fg-muted font-medium">readonly / disabled</span>
            <div className="inline-flex items-center border-2 border-dashed border-primary/30 rounded-md px-3 py-2.5">
              <span className="rounded px-2 py-1 text-[11px] font-mono border border-dashed"
                style={{ borderColor: 'var(--success)', backgroundColor: 'var(--success-subtle)', color: 'var(--success)' }}>formatted text (flex-1)</span>
            </div>
            <span className="text-[10px] text-fg-muted font-mono">Intl.DateTimeFormat · null 顯示 - (hyphen)</span>
          </div>
        </div>
      </ExampleSection>

      {/* Mode catalog */}
      <ExampleSection title="FieldMode 一覽">
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-2">
            {MODES.map((m) => (
              <div key={m} className="flex items-center gap-4">
                <div className="w-64 shrink-0">
                  <LiveDatePicker mode={m} value="2026-04-02" />
                </div>
                <span className="text-caption text-fg-secondary">{MODE_DESC[m]}</span>
              </div>
            ))}
          </div>
          <div className="border-t border-divider pt-2 mt-1 flex flex-col gap-2">
            <span className="text-[11px] text-fg-muted font-medium">+ error prop（僅 edit 模式生效）</span>
            <div className="flex items-center gap-4">
              <div className="w-64 shrink-0">
                <LiveDatePicker error value="2026-04-02" />
              </div>
              <span className="text-caption text-fg-secondary">border-error — 錯誤訊息由 Form help text 提供</span>
            </div>
          </div>
        </div>
      </ExampleSection>

      {/* Props table */}
      <ExampleSection title="Props">
        <ScrollArea aria-label="DatePicker 屬性表">
          <table className="text-caption border-collapse">
            <thead><tr><Th>Prop</Th><Th>Type</Th><Th>Default</Th><Th>說明</Th></tr></thead>
            <tbody>
              {[
                ['mode', "'edit' | 'view' | 'readonly' | 'disabled'", "'edit'", "顯示模式；view 為純內容輸出（DataTable cell 用）。優先序：顯式 mode prop 永遠最優先，未傳 mode 時 disabled 才升 disabled（useResolvedFieldMode）；disabled 以 aria-disabled 表達（trigger 為 div role=combobox，非原生 disabled 屬性）"],
                ['error', 'boolean', 'false', '紅色邊框 + aria-invalid，僅 edit 模式生效'],
                ['size', "'sm' | 'md' | 'lg'", "'md'", '高度與字體，與 Button 共用 field-height token'],
                ['value', 'string | null', '—', 'ISO date string（YYYY-MM-DD）'],
                ['onChange', '(value: string) => void', '—', '值變更回調'],
                ['clearable', 'boolean', 'false', '有值時顯示 X 清除按鈕，僅 edit 模式'],
                ['formatOptions', 'Intl.DateTimeFormatOptions', '—', '未傳 → 預設 YYYY/MM/DD 直接組（locale-independent）；傳此 prop / locale 才走 Intl.DateTimeFormat（內部 fallback options 為 year:numeric / month,day:2-digit）'],
                ['locale', 'string', "'zh-TW'", '文字格式只在傳 formatOptions / locale 啟用 Intl 時生效（沒傳 = zh-TW）；未傳任何格式 prop 時直接組 YYYY/MM/DD。日曆面的週首日也由它推（語系的 CLDR）'],
                ['weekStartsOn', '0 | 1 | 2 | 3 | 4 | 5 | 6', '由 locale 推', '日曆面一週從哪天開始（0 = 週日）；沒傳 = 語系的 CLDR（zh-TW = 週日）'],
                ['formatRange', 'boolean', 'false', '僅 DatePicker.Range：mode="view" 兩端都有值時寫成一段（Intl formatRange：同一天合併、跨日寫兩端、起訖相同只寫一個值）；只有一端有值等合併不了時照兩段版面，日期寫法與合併相同（兩位數月日、時間跟語系）；edit / readonly / disabled 不變。範例見「狀態行為」'],
                ['labels', 'Partial<DatePickerLabels>', '—', '面板上的字（與 DS 預設合併，寫法同 Calendar / Pagination）：panelLabel / rangePanelLabel 是面板的讀屏名稱（預設「日期選擇」／「日期區間選擇」），nowDisabledReason 是「此刻」在今天不可選時停用的原因（預設「今天不可選」）；DatePicker.Range 收同一個 labels'],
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
  const [size, setSize] = useState<SizeKey>('md')
  const [error, setError] = useState(false)
  const [clearable, setClearable] = useState(false)
  const [value, setValue] = useState('2026-04-02')

  const isEdit = mode === 'edit'
  useEffect(() => { if (!isEdit) { setError(false); setClearable(false) } }, [isEdit])

  const s = SIZE_SPECS[size]
  const colorState: StateKey = !isEdit ? 'default' : error ? 'error' : 'default'
  const colors = mode === 'disabled'
    ? COLOR_MAP.edit.disabled!
    : COLOR_MAP[mode][colorState]!

  const showClear = clearable && !!value && isEdit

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
          <span className="text-[11px] text-fg-muted w-16 shrink-0">Size</span>
          <SegmentedControl size="sm" aria-label="Size" value={size} onValueChange={(v) => setSize(v as SizeKey)}>
            {SIZES.map((sz) => <SegmentedControlItem key={sz} value={sz}>{sz}</SegmentedControlItem>)}
          </SegmentedControl>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-fg-muted w-16 shrink-0">Error</span>
          {/* 停用項用元件自身 disabled(segmented-control.spec.md「disabled」);停用項不得是當前值 → value 取實際生效值 */}
          <SegmentedControl size="sm" aria-label="Error" value={error && isEdit ? 'on' : 'off'} onValueChange={(v) => setError(v === 'on')}>
            <SegmentedControlItem value="off">off</SegmentedControlItem>
            <SegmentedControlItem value="on" disabled={!isEdit}>on</SegmentedControlItem>
          </SegmentedControl>
          {!isEdit && <span className="text-[11px] text-fg-muted">僅 edit 模式</span>}
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-fg-muted w-16 shrink-0">Clearable</span>
          <SegmentedControl size="sm" aria-label="Clearable" value={clearable && isEdit ? 'on' : 'off'} onValueChange={(v) => setClearable(v === 'on')}>
            <SegmentedControlItem value="off">off</SegmentedControlItem>
            <SegmentedControlItem value="on" disabled={!isEdit}>on</SegmentedControlItem>
          </SegmentedControl>
          {!isEdit && <span className="text-[11px] text-fg-muted">僅 edit 模式</span>}
        </div>
      </div>

      {/* Preview + Panel */}
      <div className="flex gap-6 items-start">
        {/* Left: preview + blueprint */}
        <div className="flex flex-col gap-5 min-w-[380px]">
          <div className="px-10 py-8 rounded-md bg-canvas border border-divider flex items-center justify-center">
            <DatePicker
              mode={mode}
              size={size}
              error={error}
              clearable={clearable}
              value={value}
              onChange={setValue}
              width={288}
            />
          </div>

          {/* Blueprint */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-4 text-[10px]">
              {[
                { c: Z.pad, l: '左右內距' },
                ...(isEdit ? [{ c: Z.input, l: 'trigger text' }] : [{ c: Z.input, l: 'formatted text' }]),
                ...(showClear ? [{ c: Z.action, l: 'X clear' }] : []),
                ...(mode !== 'readonly' ? [{ c: Z.icon, l: 'Calendar' }] : []),
              ].map(({ c, l }) => (
                <span key={l} className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-md" style={{ background: c.bg, border: `1px dashed ${c.border}` }} />
                  <span className="font-medium" style={{ color: c.text }}>{l}</span>
                </span>
              ))}
            </div>
            <div className="flex items-center">
              <div className="flex items-center rounded-md overflow-hidden" style={{ height: 52, outline: `2px solid ${Z.dim.text}22` }}>
                <BpZone w={44} color={Z.pad} label={s.pxToken} sub={`${s.px}px`} />
                <BpZone w={80} color={Z.input} label="flex-1" sub={isEdit ? 'trigger text' : 'text'} />
                {showClear && (
                  <>
                    <BpZone w={32} color={Z.gap} label={s.gapToken} sub={`${s.gap}px`} />
                    <BpZone w={44} color={Z.action} label={`${s.icon}px`} sub="clear" />
                  </>
                )}
                {mode !== 'readonly' && (
                  <>
                    <BpZone w={32} color={Z.gap} label={s.gapToken} sub={`${s.gap}px`} />
                    <BpZone w={44} color={Z.icon} label={`${s.icon}px`} sub="Calendar" />
                  </>
                )}
                <BpZone w={44} color={Z.pad} label={s.pxToken} sub={`${s.px}px`} />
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
            <p className="text-[10px] text-fg-muted">寬度為示意比例，trigger 文字 span 實際 flex-1 填滿剩餘空間</p>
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
            <PropRow label="Border"><TokenValue value={colors.border} /></PropRow>
            {mode !== 'readonly' && (
              <PropRow label="Calendar">
                <TokenValue value={colors.icon} />
              </PropRow>
            )}
            {showClear && (
              <PropRow label="X clear">
                <span className="flex flex-col gap-0.5">
                  <span className="inline-flex items-center gap-1 text-[10px]">
                    <Swatch value="--fg-muted" size="sm" /><span className="font-mono text-fg-secondary">--fg-muted</span><span className="text-fg-muted">default</span>
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px]">
                    <Swatch value="--fg-secondary" size="sm" /><span className="font-mono text-fg-secondary">--fg-secondary</span><span className="text-fg-muted">hover</span>
                  </span>
                </span>
              </PropRow>
            )}
            {!isEdit && mode === 'readonly' && !value && (
              <PropRow label="Empty">
                <TokenValue value="--foreground" />
                <span className="text-[10px] text-fg-muted ml-1">hyphen -</span>
              </PropRow>
            )}
          </div>

          {/* LAYOUT */}
          <div className="px-4 py-1">
            <div className="py-2 border-b border-divider"><span className="text-[10px] font-semibold text-fg-muted uppercase tracking-wider">Layout</span></div>
            <PropRow label="高度" dot={Z.dim.text}><TkVal token={s.heightToken} value={s.height} /></PropRow>
            <PropRow label="左右內距" dot={Z.pad.text}><TkVal token={s.pxToken} value={`${s.px}px`} /></PropRow>
            <PropRow label="元素間距" dot={Z.gap.text}><TkVal token={s.gapToken} value={`${s.gap}px`} /></PropRow>
            {mode !== 'readonly' && (
              <PropRow label="Calendar" dot={Z.icon.text}>{s.icon}px</PropRow>
            )}
            {showClear && (
              <>
                <PropRow label="Clear 尺寸" dot={Z.action.text}>{s.icon}px</PropRow>
                <PropRow label="Hover 背景">{s.clearHover}px (icon + 2)</PropRow>
              </>
            )}
            <PropRow label="Trigger text">flex-1 min-w-0 · truncate</PropRow>
          </div>

          {/* TYPOGRAPHY */}
          <div className="px-4 py-1">
            <div className="py-2 border-b border-divider"><span className="text-[10px] font-semibold text-fg-muted uppercase tracking-wider">Typography</span></div>
            <PropRow label="Font"><TkVal token={s.fontToken} value={s.font} /></PropRow>
            <PropRow label="Inherit">text-[inherit] font-[inherit]</PropRow>
          </div>

          {/* STYLE */}
          <div className="px-4 py-1 pb-3">
            <div className="py-2 border-b border-divider"><span className="text-[10px] font-semibold text-fg-muted uppercase tracking-wider">Style</span></div>
            <PropRow label="Radius"><TkVal token="rounded-md" value="4px" /></PropRow>
            <PropRow label="Border"><TkVal token="border" value="1px solid" /></PropRow>
            <PropRow label="Focus"><TkVal token="border-primary" value="1px — 無 ring" /></PropRow>
            <PropRow label="Transition"><TkVal token="transition-colors" value="150ms" /></PropRow>
            {isEdit && (
              <PropRow label="Popup"><TkVal token="<Popover align='start'>" value="w-auto p-0" /></PropRow>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export const Inspector = {
  name: '元件檢閱器',
  render: () => (
    <ExampleSection title="元件檢閱器" description="切換模式、尺寸與清除設定，查看對應的顏色和間距。">
      <InspectorInner />
    </ExampleSection>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   3. 色彩對照表 — Mode × State Token Matrix
   ═══════════════════════════════════════════════════════════════════════════ */

export const ColorMatrix = {
  name: '色彩對照表',
  render: () => (
    <ExampleStack>
      <ExampleSection title="Mode × State 色彩對照" description="唯讀時，鍵盤聚焦會讓框線轉為主色，滑鼠點選則保持原色。" />

      {/* Edit mode states */}
      <ExampleSection title="edit 模式 — 狀態變化">
        <ScrollArea>
          <table className="border-collapse">
            <thead><tr><Th>State</Th><Th>預覽</Th><Th>色彩 Token</Th></tr></thead>
            <tbody>
              {EDIT_STATES.map((st) => {
                const colors = st === 'disabled' ? COLOR_MAP.edit.disabled! : COLOR_MAP.edit[st]!
                return (
                  <tr key={st}>
                    <td className="p-3 border-b border-divider font-mono text-caption font-medium align-top w-24">{st}</td>
                    <td className="p-3 border-b border-divider align-top min-w-[240px]">
                      <LiveDatePicker
                        mode={st === 'disabled' ? 'disabled' : 'edit'}
                        error={st === 'error'}
                        value="2026-04-02"
                      />
                    </td>
                    <td className="p-3 border-b border-divider align-top">
                      <TokenAnnotation colors={colors} />
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </ExampleSection>

      {/* readonly & disabled */}
      <ExampleSection title="readonly / disabled — 單一視覺狀態">
        <ScrollArea>
          <table className="border-collapse">
            <thead><tr><Th>Mode</Th><Th>預覽</Th><Th>色彩 Token</Th></tr></thead>
            <tbody>
              {(['readonly', 'disabled'] as const).map((m) => (
                <tr key={m}>
                  <td className="p-3 border-b border-divider font-mono text-caption font-medium align-top w-24">{m}</td>
                  <td className="p-3 border-b border-divider align-top min-w-[240px]">
                    <DatePicker mode={m} value="2026-04-02" />
                  </td>
                  <td className="p-3 border-b border-divider align-top">
                    <TokenAnnotation colors={COLOR_MAP[m].default!} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </ExampleSection>

      {/* Icon color rules */}
      <ExampleSection title="Icon 色彩規則">
        <ScrollArea>
          <table className="border-collapse text-caption">
            <thead><tr><Th>元素</Th><Th>角色</Th><Th>default</Th><Th>hover</Th><Th>disabled</Th></tr></thead>
            <tbody>
              <tr>
                <Td mono>Calendar</Td>
                <Td>指示用途（開啟 picker）</Td>
                <Td><span className="inline-flex items-center gap-1"><Swatch value="--fg-muted" size="sm" /><span className="font-mono">--fg-muted</span></span></Td>
                <Td><span className="text-fg-muted">不變</span></Td>
                <Td><span className="inline-flex items-center gap-1"><Swatch value="--fg-disabled" size="sm" /><span className="font-mono">--fg-disabled</span></span></Td>
              </tr>
              <tr>
                <Td mono>X clear</Td>
                <Td>清除已選日期</Td>
                <Td><span className="inline-flex items-center gap-1"><Swatch value="--fg-muted" size="sm" /><span className="font-mono">--fg-muted</span></span></Td>
                <Td><span className="inline-flex items-center gap-1"><Swatch value="--fg-secondary" size="sm" /><span className="font-mono">--fg-secondary</span></span></Td>
                <Td><span className="text-fg-muted">不渲染</span></Td>
              </tr>
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </ExampleSection>
    </ExampleStack>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   4. 尺寸對照表 — Size Token Comparison
   ═══════════════════════════════════════════════════════════════════════════ */

export const SizeMatrix = {
  name: '尺寸對照表',
  render: () => (
    <ExampleStack>
      <ExampleSection title="Size Token 對照" description="欄位與同尺寸按鈕等高。lg 的圖示從 16px 增至 20px。" />

      {/* Token comparison table */}
      <ScrollArea>
        <table className="border-collapse text-caption">
          <thead><tr>
            <Th>屬性</Th>
            {SIZES.map((sz) => <Th key={sz}>{sz}{sz === 'md' ? '（預設）' : ''}</Th>)}
          </tr></thead>
          <tbody>
            {([
              { label: '高度', key: 'heightToken' as const, subKey: 'height' as const },
              { label: '左右內距', key: 'pxToken' as const, subFn: (sp: SizeSpec) => `${sp.px}px` },
              { label: '元素間距', key: 'gapToken' as const, subFn: (sp: SizeSpec) => `${sp.gap}px` },
              { label: '字體', key: 'fontToken' as const, subFn: (sp: SizeSpec) => sp.font },
              { label: 'Icon 尺寸（Calendar / X）', subFn: (sp: SizeSpec) => `${sp.icon}px` },
              { label: 'Clear hover 背景', subFn: (sp: SizeSpec) => `${sp.clearHover}px (icon+2)` },
            ] as const).map((row) => (
              <tr key={row.label}>
                <Td>{row.label}</Td>
                {SIZES.map((sz) => {
                  const spec = SIZE_SPECS[sz]
                  const token = 'key' in row && row.key ? spec[row.key] as string : undefined
                  const sub = 'subKey' in row && row.subKey ? spec[row.subKey] as string : 'subFn' in row ? row.subFn?.(spec) : undefined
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

      {/* Visual preview — all sizes × all modes */}
      <ExampleSection title="預覽 — Size × Mode">
        <ScrollArea>
          <table className="border-collapse">
            <thead><tr>
              <Th>Size</Th>
              {MODES.map((m) => <Th key={m}>{m}</Th>)}
              <Th>edit + clearable</Th>
            </tr></thead>
            <tbody>
              {SIZES.map((sz) => (
                <tr key={sz}>
                  <Td mono>{sz}</Td>
                  {MODES.map((m) => (
                    <td key={m} className="p-2 border-b border-divider">
                      <LiveDatePicker mode={m} size={sz} value="2026-04-02" width={192} />
                    </td>
                  ))}
                  <td className="p-2 border-b border-divider">
                    <LiveDatePicker size={sz} value="2026-04-02" clearable width={192} />
                  </td>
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

/* ═══════════════════════════════════════════════════════════════════════════
   5. 狀態行為 — Clearable / Format / Empty
   ═══════════════════════════════════════════════════════════════════════════ */

export const StateBehavior = {
  name: '狀態行為',
  render: () => {
    const [clearVal, setClearVal] = useState('2026-05-15')

    return (
      <ExampleStack>
        {/* Clearable behavior */}
        <ExampleSection title="Clearable — 有值時顯示 X，清除後消失">
          <div className="flex flex-col gap-3 max-w-sm">
            <DatePicker value={clearVal} onChange={setClearVal} clearable />
            <span className="text-[11px] text-fg-muted font-mono">value: {clearVal ? `"${clearVal}"` : 'empty'}</span>
          </div>
        </ExampleSection>

        {/* Clearable only in edit */}
        <ExampleSection title="Clearable — 僅 edit 模式渲染">
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-3">
              <LiveDatePicker value="2026-04-02" clearable width={224} />
              <span className="text-fg-muted text-caption">→</span>
              <DatePicker mode="readonly" value="2026-04-02" width={224} />
              <span className="text-fg-muted text-caption">→</span>
              <DatePicker mode="disabled" value="2026-04-02" width={224} />
            </div>
            <span className="text-[11px] text-fg-muted">左：edit（有 X）→ 中：readonly（無 X、無 Calendar，純文字）→ 右：disabled（無 X，保留 Calendar，與文字切 fg-disabled）</span>
          </div>
        </ExampleSection>

        {/* Trigger opens Calendar Popover */}
        <ExampleSection title="點日期或圖示展開月曆">
          <LiveDatePicker value="2026-05-15" className="max-w-sm" aria-label="專案截止日" />
        </ExampleSection>

        {/* Format options */}
        <ExampleSection title="日期格式與語系">
          <ScrollArea>
            <table className="border-collapse text-caption">
              <thead><tr><Th>設定</Th><Th>readonly 預覽</Th><Th>view 預覽</Th></tr></thead>
              <tbody>
                <tr>
                  <Td>預設（YYYY/MM/DD）</Td>
                  <td className="p-2 border-b border-divider"><DatePicker mode="readonly" value="2026-04-02" /></td>
                  <td className="p-2 border-b border-divider"><DatePicker mode="view" value="2026-04-02" /></td>
                </tr>
                <tr>
                  <Td mono>month: 'short' · locale: 'en-US'</Td>
                  <td className="p-2 border-b border-divider">
                    <DatePicker mode="readonly" value="2026-04-02" locale="en-US" formatOptions={{ year: 'numeric', month: 'short', day: 'numeric' }} />
                  </td>
                  <td className="p-2 border-b border-divider">
                    <DatePicker mode="view" value="2026-04-02" locale="en-US" formatOptions={{ year: 'numeric', month: 'short', day: 'numeric' }} />
                  </td>
                </tr>
                <tr>
                  <Td mono>month: 'long' · locale: 'en-US'</Td>
                  <td className="p-2 border-b border-divider">
                    <DatePicker mode="readonly" value="2026-04-02" locale="en-US" formatOptions={{ year: 'numeric', month: 'long', day: 'numeric' }} />
                  </td>
                  <td className="p-2 border-b border-divider">
                    <DatePicker mode="view" value="2026-04-02" locale="en-US" formatOptions={{ year: 'numeric', month: 'long', day: 'numeric' }} />
                  </td>
                </tr>
                <tr>
                  <Td mono>locale: 'zh-TW'</Td>
                  <td className="p-2 border-b border-divider">
                    <DatePicker mode="readonly" value="2026-04-02" locale="zh-TW" formatOptions={{ year: 'numeric', month: 'long', day: 'numeric' }} />
                  </td>
                  <td className="p-2 border-b border-divider">
                    <DatePicker mode="view" value="2026-04-02" locale="zh-TW" formatOptions={{ year: 'numeric', month: 'long', day: 'numeric' }} />
                  </td>
                </tr>
              </tbody>
            </table>
            <ScrollBar orientation="horizontal" />
          </ScrollArea>
        </ExampleSection>

        {/* DatePicker.Range view:formatRange(date-picker.spec.md「區間檢視合併(formatRange)」) */}
        <ExampleSection
          title="區間檢視 — formatRange 把起訖寫成一段（同一天合併）"
          description="formatRange 僅在 view 且兩端都有值時合併。相同的日期只顯示一次，跨日保留兩個日期。"
        >
          <ScrollArea>
            <table className="border-collapse text-caption">
              <thead><tr><Th>行程</Th><Th>預設（兩段）</Th><Th>formatRange</Th></tr></thead>
              <tbody>
                {RANGE_VIEW_SAMPLES.map(({ label, value, showTime, locale }) => (
                  <tr key={label}>
                    <Td>{label}</Td>
                    <td className="p-2 border-b border-divider"><DatePicker.Range mode="view" value={value} showTime={showTime} locale={locale} placeholder={RANGE_VIEW_PLACEHOLDER} /></td>
                    <td className="p-2 border-b border-divider"><DatePicker.Range mode="view" value={value} showTime={showTime} locale={locale} placeholder={RANGE_VIEW_PLACEHOLDER} formatRange /></td>
                  </tr>
                ))}
              </tbody>
            </table>
            <ScrollBar orientation="horizontal" />
          </ScrollArea>
          <span className="text-[11px] text-fg-muted">合併與退回兩段時日期都寫成兩位數月日（瀏覽器在區間裡丟掉的零補回）、時間 12 / 24 小時跟語系（zh-TW「上午10:00」、en-US「10:00 AM」）—— 與預設兩段同一套寫法；判定表見 date-picker.spec.md「區間檢視合併（formatRange）」。結束日照舊是「含」。</span>
        </ExampleSection>

        {/* Empty value display */}
        <ExampleSection title="空值 — 統一半形 hyphen（-）+ foreground">
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-3">
              <span className="text-[11px] text-fg-muted w-20 shrink-0">readonly</span>
              <DatePicker mode="readonly" value={null} width={192} />
            </div>
            <div className="flex items-center gap-3">
              <span className="text-[11px] text-fg-muted w-20 shrink-0">disabled</span>
              <DatePicker mode="disabled" value={null} width={192} />
            </div>
            <div className="flex items-center gap-3">
              <span className="text-[11px] text-fg-muted w-20 shrink-0">view</span>
              <DatePicker mode="view" value={null} />
            </div>
          </div>
        </ExampleSection>
      </ExampleStack>
    )
  },
}

/* ═══════════════════════════════════════════════════════════════════════════
   6. Calendar 內部 token — Popup 視覺規格
   ═══════════════════════════════════════════════════════════════════════════ */

export const CalendarTokens = {
  name: '月曆與日期格配色',
  render: () => {
    const [deadline, setDeadline] = useState<string>('2026-05-15') // 專案截止日
    return (
      <ExampleStack>
        <ExampleSection title="日期面板" description="DateGrid 負責換月與選日，Popover 提供浮層外框。" />

        {/* Live preview */}
        <div className="flex flex-wrap gap-8 items-start">
          {/* 真的 DatePicker 浮層(play 點開,同展示頁「浮層展開狀態」那幾則),不手刻浮層外殼(稽核 L058;overlay-surface 外殼屬 Popover);
              下方留出浮層落點的畫布空間 */}
          {/* @layout-space-magic-ok: 展開快照在欄位下方保留 360px 畫布高度,讓開著的月曆落在 story 畫布內(畫布留白,不是元素間距;layoutSpace.spec.md:278 判準) */}
          <div className="flex flex-col gap-2 w-[300px] pb-[360px]">
            <span className="text-caption font-medium text-fg-secondary">實際渲染</span>
            <DatePicker value={deadline} onChange={setDeadline} aria-label="專案截止日" />
          </div>

          <div className="min-w-0 flex-1 basis-96">
            <p className="text-body">
              日期格的<StoryLink kind="Design System/Internal/DateGrid/設計規格" name="色彩對照表">狀態色</StoryLink>與<StoryLink kind="Design System/Internal/DateGrid/設計規格" name="尺寸對照表">格距、內距</StoryLink>沿用 DateGrid。
              選取日期時，實心底色跟著選取移動，底線留在今天。
            </p>
            <p className="text-body mt-[var(--layout-space-tight)]">
              選取範圍時，灰底表示已選日期，細框表示<StoryLink kind="Design System/Components/DatePicker/展示" name="範圍預覽｜提早結束">套用後的新範圍</StoryLink>。今天如果是端點，底線會換成 on-emphasis。
            </p>
            <details className="mt-[var(--layout-space-loose)]">
              <summary className="cursor-pointer text-body font-medium text-primary">查看 DateGrid 實際套用的樣式</summary>
              <span className="text-caption font-medium text-fg-secondary block mb-2">日期格狀態</span>
              <ScrollArea aria-label="日期格狀態設計變數表">
                <table className="border-collapse text-caption w-full">
                  <thead><tr><Th>State</Th><Th>視覺</Th><Th>Token / Class</Th><Th>備註</Th></tr></thead>
                  <tbody>
                    <tr>
                      <Td>正常(未 hover)</Td>
                      <Td>黑字透明底</Td>
                      <ClassTd entries={[['day_button', pick(DATE_GRID_CLASSNAMES.day_button, (t) => !t.startsWith('hover:') && !t.startsWith('focus-visible:'))]]} />
                      <Td>base state</Td>
                    </tr>
                    <tr>
                      <Td>today</Td>
                      <Td>文字下方藍色底線</Td>
                      <ClassTd entries={[['today', DATE_GRID_CLASSNAMES.today]]} />
                      <Td>after 偽元素 bar(非 text-decoration underline、非 ring circle):today 是持續參考點,不與 hover 的瞬時圈共用形狀,避免混淆</Td>
                    </tr>
                    <tr>
                      <Td>disabled</Td>
                      <Td>灰底圓圈 + 淺灰字</Td>
                      <ClassTd entries={[['disabled', DATE_GRID_CLASSNAMES.disabled]]} />
                      <Td>與 outside month 視覺略有區隔</Td>
                    </tr>
                    <tr>
                      <Td>selected(single / range 端點)</Td>
                      <Td>藍底白字圓</Td>
                      <ClassTd entries={[['selected', DATE_GRID_CLASSNAMES.selected]]} />
                      <Td>range_start / range_end 共用此視覺</Td>
                    </tr>
                    <tr>
                      <Td>range track(端點與中間日期)</Td>
                      <Td>灰底矩形橫條</Td>
                      <ClassTd entries={[['range_start', DATE_GRID_CLASSNAMES.range_start], ['range_middle', DATE_GRID_CLASSNAMES.range_middle], ['range_end', DATE_GRID_CLASSNAMES.range_end]]} />
                      <Td>與端點圓接縫形成連續 bar(day 容器層 before 偽元素)</Td>
                    </tr>
                    <tr>
                      <Td>hover(未選中)</Td>
                      <Td>藍圈 outline 無 fill</Td>
                      <ClassTd entries={[['day_button', pick(DATE_GRID_CLASSNAMES.day_button, (t) => t.startsWith('hover:'))]]} />
                      <Td>滑過只畫外圈，選取才填色</Td>
                    </tr>
                    <tr>
                      <Td>range 預覽框(停留 / 焦點,只在 DatePicker.Range)</Td>
                      <Td>藍色細框框出「點下去會變成」的區間,停留日是框的半圓端點</Td>
                      <ClassTd entries={Object.entries(RANGE_PREVIEW_CLASSNAMES)} />
                      <Td>與單日 hover 圈同色同粗;停留日不再畫單格圈(2026-09-23 user 拍板);不用 border,1.5px 會被取整</Td>
                    </tr>
                    <tr>
                      <Td>focus-visible(鍵盤焦點)</Td>
                      <Td>非藍底格:往內 2px 藍線;藍底格(選中日 / 端點):1px 白線退 3px,外圈留藍</Td>
                      <ClassTd entries={[['day_button', pick(DATE_GRID_CLASSNAMES.day_button, (t) => t.startsWith('focus-visible:'))], ['藍底格另掛', EMPHASIS_FOCUS_RING_CLASSNAME]]} />
                      <Td>焦點框向內畫，避免蓋住格距裡的區間預覽框。</Td>
                    </tr>
                    <tr>
                      <Td>outside month</Td>
                      <Td>弱化字色</Td>
                      <ClassTd entries={[['outside', DATE_GRID_CLASSNAMES.outside]]} />
                      <Td>上下月溢出日期;不套 disabled 灰底圓(outside 只是「非當月」不是「禁選」)。一條原則:只在同一天不會被畫兩次時顯示 —— 一張月曆淡字(選中日落在鄰月位置仍是藍底白字)、兩張以上並排不渲染(DateGrid numberOfMonths &gt; 1 強制)</Td>
                    </tr>
                  </tbody>
                </table>
                <ScrollBar orientation="horizontal" />
              </ScrollArea>

              <span className="text-caption font-medium text-fg-secondary block mb-2 mt-6">其他區塊</span>
              <ScrollArea aria-label="日期面板區塊設計變數表">
                <table className="border-collapse text-caption w-full">
                  <thead><tr><Th>區塊</Th><Th>Token / Class</Th><Th>說明</Th></tr></thead>
                  <tbody>
                    <tr>
                      <Td>月份 caption</Td>
                      <ClassTd entries={[['caption_label', DATE_GRID_CLASSNAMES.caption_label], ['month_caption(單月)', dateGridHeaderClassNames(true).month_caption]]} />
                      <Td>如「2026年5月」(跟 locale,見 date-grid.spec.md「語系」),視覺上與 SelectMenu 標題同一層級</Td>
                    </tr>
                    <tr>
                      <Td>Nav 按鈕(prev / next)</Td>
                      <ClassTd entries={[['nav(單月 ‹ › 容器)', DATE_GRID_CLASSNAMES.nav], ['button_previous(兩張並排)', dateGridHeaderClassNames(false).button_previous], ['button_next(兩張並排)', dateGridHeaderClassNames(false).button_next]]} />
                      <Td>按鈕本身消費 Button variant=&quot;text&quot; size=&quot;xs&quot; iconOnly — 色彩走 Button 預設 text-foreground(neutral-9),不另開 fg-muted tier;單月 caption 靠左、‹ › 一起靠右,兩張並排 caption 置中、‹ › 分在兩端(date-grid.spec.md「Nav button canonical」)</Td>
                    </tr>
                    <tr>
                      <Td>星期標頭</Td>
                      <ClassTd entries={[['weekday', DATE_GRID_CLASSNAMES.weekday]]} />
                      <Td>日 / 一 / 二…與 caption「2026年5月」同視覺權重(都屬 calendar header 區),不弱化;高與日格同一個 token</Td>
                    </tr>
                    <tr>
                      <Td>日格</Td>
                      <ClassTd entries={[['day', DATE_GRID_CLASSNAMES.day]]} />
                      <Td>28×28 @ md / 32×32 @ lg,容納點擊區 + 視覺指示</Td>
                    </tr>
                    <tr>
                      <Td>每張月曆的內距</Td>
                      <ClassTd entries={[['month', DATE_GRID_CLASSNAMES.month], ['month_grid', DATE_GRID_CLASSNAMES.month_grid]]} />
                      <Td>內距住在每張月曆身上(根不帶內距):左右讀 --item-px、上下讀 --field-px;month_grid 的 -m-1 抵銷最外圈格距 —— chevron 到面板邊距 = 最邊欄日期格到面板邊距(數值與理由見 date-grid.spec.md「Spacing canonical」)</Td>
                    </tr>
                  </tbody>
                </table>
                <ScrollBar orientation="horizontal" />
              </ScrollArea>

            </details>
          </div>
        </div>
      </ExampleStack>
    )
  },
  // 打開真的浮層給讀者看實際渲染(同展示頁 OpenSnapshot 的做法)
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    canvasElement.querySelector<HTMLElement>('[role="combobox"]')?.click()
    await new Promise((r) => setTimeout(r, 200))
  },
}

/* ═══════════════════════════════════════════════════════════════════════════
   7. Accessibility — ARIA roles + keyboard map
   ═══════════════════════════════════════════════════════════════════════════ */

export const Accessibility = {
  name: '無障礙與鍵盤',
  render: () => (
    <ExampleStack className="max-w-3xl text-body">
      <ExampleSection title="讀屏標記" paragraph>
        <ul className="list-disc list-inside text-caption text-fg-secondary space-y-1">
          <li>用 Field 標籤或 <code>aria-label</code> 命名欄位。可打字時 <code>combobox</code> 在輸入框，其餘單日欄位由外框承擔。</li>
          <li>以 <code>aria-haspopup="dialog"</code> 和 <code>aria-expanded</code> 表示開合。單日面板開啟時才用 <code>aria-controls</code> 指向「日期選擇」。</li>
          <li>區間共用「日期區間選擇」面板，起訖按鈕各自讀出名稱和所選日期。只有正在修改的一端標為展開。</li>
        </ul>
      </ExampleSection>
      <ExampleSection title="鍵盤與焦點" paragraph>
        <ul className="list-disc list-inside text-caption text-fg-secondary space-y-1">
          <li>按 Enter 或空白鍵展開。可打字時按向下鍵進入月曆，Enter 用來確認輸入。</li>
          <li>方向鍵移動日期，Page Up 和 Page Down 換月，Home 和 End 移至週首或週末。選區間時焦點會帶出預覽。</li>
          <li>有時間欄時用 Tab 切換欄位，上下鍵選值。</li>
          <li>按 Esc 關閉，焦點回到原欄位、輸入框或正在修改的區間端點。</li>
        </ul>
      </ExampleSection>
    </ExampleStack>
  ),
}
