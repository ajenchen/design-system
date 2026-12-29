// @anatomy-rationale: (2026-12-23 複查)
//   StateBehavior N/A — 四種模式、滑過、聚焦與錯誤的外觀是輸入欄位共用的(正本 ../Field/field-controls.spec.md「Mode」),看 Field 展示「四種模式怎麼選」與 Field 設計規格「色彩對照表」;打開清單與鍵盤在本頁「無障礙與鍵盤」。
import type { Meta } from '@storybook/react-vite'
import { expect } from 'storybook/test'
import { useState, useEffect } from 'react'
import { Flag } from 'lucide-react'
import { Select, type SelectOption } from './select'
import { CATEGORICAL_HUES, CAT_SUBTLE_TOKENS, type CategoricalColor, type CategoricalHue } from '@/design-system/tokens/categorical-color'
import { SegmentedControl, SegmentedControlItem } from '@/design-system/components/SegmentedControl/segmented-control'
import { BpZone, DocTable, DocText, PropGroupTitle, PropRow, SpecLabel, Swatch, Td, Th, TkVal, ZONE_COLORS } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { WideFigure } from '@/design-system/stories-helpers/examples/document'
import { ExampleSection, ExampleStack, StoryLink, TutorialList } from '@/design-system/stories-helpers/examples/tutorial-page'
import { ExampleCaption } from '@/design-system/stories-helpers/examples/example-captions'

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

const MODES: ModeKey[] = ['edit', 'readonly', 'disabled']
const DISPLAYS: DisplayKey[] = ['plain', 'tag']
const SIZES: SizeKey[] = ['sm', 'md', 'lg']

const statusOptions = [
  { value: 'active', label: 'Active' },
  { value: 'pending', label: 'Pending' },
  { value: 'closed', label: 'Closed' },
]

interface ColorSpec { bg: string; text: string; border: string; icon: string }

// ── Token map(靜止狀態;滑過、聚焦與錯誤的外框色是欄位共用的,見 Field 設計規格「色彩對照表」)──
// Traced from field-wrapper.tsx cva (fieldWrapperStyles) + select.tsx
const TOKEN_MAP: Record<ModeKey, ColorSpec> = {
  edit:     { bg: '--surface',     text: '--foreground',  border: '--border',   icon: '--fg-muted' },
  readonly: { bg: '--bg-readonly', text: '--foreground',  border: 'transparent', icon: '—' },
  disabled: { bg: '--bg-disabled', text: '--fg-disabled', border: 'transparent', icon: '--fg-disabled' },
}

// 錯誤只在 edit 模式看得到 — traced from select.tsx#Select(trigger)
const ERROR_TOKENS: ColorSpec = { bg: '--surface', text: '--foreground', border: '--error', icon: '--fg-muted' }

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

const TokenValue = ({ value }: { value: string }) => (
  <span className="inline-flex items-center gap-2"><Swatch value={value} size="md" /><span>{value}</span></span>
)

/* ═══════════════════════════════════════════════════════════════════════════
   Blueprint colors
   ═══════════════════════════════════════════════════════════════════════════ */

const Z = {
  pad: ZONE_COLORS.lime,
  icon: ZONE_COLORS.blue,
  gap: ZONE_COLORS.amber,
  select: ZONE_COLORS.purple,
  action: ZONE_COLORS.red,
  tag: ZONE_COLORS.turquoise,
  dim: ZONE_COLORS.dim,
}

/* ═══════════════════════════════════════════════════════════════════════════
   1. 元件總覽
   ═══════════════════════════════════════════════════════════════════════════ */

export const Overview = {
  name: '元件總覽',
  render: () => (
    <ExampleStack>
      <ExampleSection title="選取值的顯示方式" description="點欄位展開清單，手機與桌機相同。">
        <div className="flex flex-col gap-2">
          {([
            { display: 'plain' as const, desc: '預設顯示文字。startIcon 代表欄位，option.icon 代表所選的值。' },
            { display: 'tag' as const, desc: '以 tagVariant 決定標籤顏色，不搭配 startIcon。' },
          ]).map(({ display, desc }) => (
            <div key={display} className="flex items-center gap-4">
              <div className="w-52 shrink-0">
                <Select aria-label={`狀態(display=${display})`} display={display} options={statusOptions} defaultValue="active" size="md" />
              </div>
              <SpecLabel>
                <SpecLabel strong mono>display="{display}"</SpecLabel> — {desc}
              </SpecLabel>
            </div>
          ))}
        </div>
      </ExampleSection>

      {/* ── Props table ── */}
      <ExampleSection title="Props">
        <DocTable>
            <thead><tr><Th>Prop</Th><Th>Type</Th><Th>Default</Th><Th>說明</Th></tr></thead>
            <tbody>
              {[
                ['mode', "'edit'|'view'|'readonly'|'disabled'", "'edit'", 'edit 可編輯，view 只顯示值，readonly 可聚焦唯讀，disabled 停用'],
                ['variant', "'default'", "'default'", '欄位外觀，預設繼承 Field 設定'],
                ['display', "'plain'|'tag'", "'plain'", '顯示模式——plain 純文字，tag 用 Tag 元件呈現'],
                ['size', "'sm'|'md'|'lg'", "'md'", '尺寸，與 Button 同 size 並排高度一致'],
                ['options', 'SelectOption[]', '—', '選項列表 { value, label }'],
                ['groups', 'SelectGroupConfig[]', '—', '分組顯示。每組寫 key 和 label（組名），選項的 group 填同一個 key'],
                ['value', 'string | null', '—', 'controlled 選中值'],
                ['defaultValue', 'string | null', '—', 'uncontrolled 初始值(同時傳 value 走 controlled)'],
                ['onChange', '(value: string) => void', '—', '值變更回呼'],
                ['placeholder', 'string', '—', '未選值時的提示文字'],
                ['showPlaceholderWhenDisabled', 'boolean', 'false', '停用又沒有值時顯示自己寫的 placeholder，不顯示「-」。提示字要說明為什麼還不能填，並在程式碼寫下理由'],
                ['clearable', 'boolean', 'false', '有值時顯示 clear 按鈕（僅 edit 模式）'],
                ['width', "'fill' | 'hug' | number", "'fill'", '撐滿容器、貼合內容，或固定寬度（px）'],
                ['minWidth', 'number', '—', '清單最小寬度，只能比預設的 240px 和欄位寬更寬'],
                ['maxHeight', 'number | string', '—', '清單高度上限，預設讓最後一列露出一半'],
                ['virtualScroll', 'boolean', 'false', '只畫看得到的選項，上千個時才開'],
                ['creatable', 'boolean', 'false', '搜尋不到同名選項時，清單底部可直接建立。需搭配 searchable'],
                ['onCreate', '(value: string) => void', '—', '建立新選項時呼叫，帶入打的字'],
                ['createLabel', '(query: string) => string', "直接使用「{query}」", '建立那一列的文字'],
                ['searchable', 'boolean', 'false', '在欄位裡打字篩選清單'],
                ['loading', 'boolean', 'false', '讀取、驗證或儲存目前值。在箭頭左側顯示進度並標記 aria-busy，仍可選取'],
                ['optionsLoading', 'boolean', 'false', '讀取清單。無可顯示的選項時顯示載入列，本機保留舊選項，遠端清空舊結果'],
                ['optionsError', '{ onRetry, message?, retryLabel? } | null', '—', '選項沒載入成功。清單寫一列「選項載入失敗，請重試」，按「重試」會呼叫 onRetry'],
                ['filterOption', 'boolean | (option, search) => boolean', 'true', '遠端搜尋傳 false，直接列出回傳結果。傳函式可以自訂哪些選項留下'],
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
          </DocTable>
      </ExampleSection>
    </ExampleStack>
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
  const [loading, setLoading] = useState(false)
  const [hasStartIcon, setHasStartIcon] = useState(false)
  const [value, setValue] = useState<string>('active')

  // startIcon only available in text mode — traced from spec: startIcon 不可用於 tag 模式
  useEffect(() => { if (display === 'tag') setHasStartIcon(false) }, [display])
  // error only visible in edit mode — traced from field.spec.md: 只在 edit 模式下有視覺效果
  useEffect(() => { if (mode !== 'edit') setError(false) }, [mode])

  const s = SIZE_SPECS[size]
  const colors = error ? ERROR_TOKENS : TOKEN_MAP[mode]
  const isTag = display === 'tag'
  // 轉圈在清除鈕與箭頭之間(select.tsx `loading`):結構圖與右側規格跟著多一格
  const showLoading = loading && mode === 'edit'

  return (
    <div className="flex flex-col gap-[var(--layout-space-loose)]">
      {/* Controls — 互斥切換消費 SegmentedControl(segmented-control.spec.md「何時用」2–5 個互斥選項;
          取代手刻 Tab:它靜止借 neutral-hover、hover 借 neutral-active,是 color.spec.md 成對 token 的錯配) */}
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center gap-2">
          <SpecLabel className="w-16 shrink-0">Mode</SpecLabel>
          <SegmentedControl size="sm" aria-label="Mode" value={mode} onValueChange={(v) => setMode(v as ModeKey)}>
            {MODES.map((m) => <SegmentedControlItem key={m} value={m}>{m}</SegmentedControlItem>)}
          </SegmentedControl>
        </div>
        <div className="flex items-center gap-2">
          <SpecLabel className="w-16 shrink-0">Display</SpecLabel>
          <SegmentedControl size="sm" aria-label="Display" value={display} onValueChange={(v) => setDisplay(v as DisplayKey)}>
            {DISPLAYS.map((d) => <SegmentedControlItem key={d} value={d}>{d}</SegmentedControlItem>)}
          </SegmentedControl>
        </div>
        <div className="flex items-center gap-2">
          <SpecLabel className="w-16 shrink-0">Size</SpecLabel>
          <SegmentedControl size="sm" aria-label="Size" value={size} onValueChange={(v) => setSize(v as SizeKey)}>
            {SIZES.map((sz) => <SegmentedControlItem key={sz} value={sz}>{sz}</SegmentedControlItem>)}
          </SegmentedControl>
        </div>
        <div className="flex items-center gap-2">
          <SpecLabel className="w-16 shrink-0">Error</SpecLabel>
          {/* 停用項用元件自身 disabled(segmented-control.spec.md「disabled」);停用項不得是當前值 → value 取實際生效值 */}
          <SegmentedControl size="sm" aria-label="Error" value={error && mode === 'edit' ? 'on' : 'off'} onValueChange={(v) => setError(v === 'on')}>
            <SegmentedControlItem value="off">off</SegmentedControlItem>
            <SegmentedControlItem value="on" disabled={mode !== 'edit'}>on</SegmentedControlItem>
          </SegmentedControl>
          {mode !== 'edit' && <SpecLabel>僅 edit 模式有效</SpecLabel>}
        </div>
        <div className="flex items-center gap-2">
          <SpecLabel className="w-16 shrink-0">Clearable</SpecLabel>
          <SegmentedControl size="sm" aria-label="Clearable" value={clearable ? 'on' : 'off'} onValueChange={(v) => setClearable(v === 'on')}>
            <SegmentedControlItem value="off">off</SegmentedControlItem>
            <SegmentedControlItem value="on">on</SegmentedControlItem>
          </SegmentedControl>
        </div>
        <div className="flex items-center gap-2">
          <SpecLabel className="w-16 shrink-0">Loading</SpecLabel>
          {/* 目前值正在儲存或讀取:轉圈排在箭頭左側,仍可改選;唯讀與停用不會有這個狀態 */}
          <SegmentedControl size="sm" aria-label="Loading" value={loading && mode === 'edit' ? 'on' : 'off'} onValueChange={(v) => setLoading(v === 'on')}>
            <SegmentedControlItem value="off">off</SegmentedControlItem>
            <SegmentedControlItem value="on" disabled={mode !== 'edit'}>on</SegmentedControlItem>
          </SegmentedControl>
          {mode !== 'edit' && <SpecLabel>僅 edit 模式有效</SpecLabel>}
        </div>
        <div className="flex items-center gap-2">
          <SpecLabel className="w-16 shrink-0">startIcon</SpecLabel>
          <SegmentedControl size="sm" aria-label="startIcon" value={hasStartIcon && !isTag ? 'on' : 'off'} onValueChange={(v) => setHasStartIcon(v === 'on')}>
            <SegmentedControlItem value="off">off</SegmentedControlItem>
            <SegmentedControlItem value="on" disabled={isTag}>on</SegmentedControlItem>
          </SegmentedControl>
          {display === 'tag' && <SpecLabel>tag 模式不支援 startIcon</SpecLabel>}
        </div>
      </div>

      {/* Preview + Panel */}
      <div className="spec-inspector flex gap-[var(--layout-space-loose)] items-start">
        {/* Left: preview + blueprint */}
        <div className="flex flex-col gap-[var(--layout-space-loose)] min-w-[340px]">
          <div className="p-[var(--layout-space-loose)] rounded-md bg-canvas border border-divider flex items-center justify-center">
            <Select aria-label="狀態(元件檢閱器)"
              mode={mode}
              display={display}
              size={size}
              error={error}
              clearable={clearable}
              loading={loading && mode === 'edit'}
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
                <SpecLabel as="div" className="flex items-center gap-4 flex-wrap">
                  {[
                    { c: Z.pad, l: '左右內距' },
                    ...(hasStartIcon ? [{ c: Z.icon, l: 'startIcon' }] : []),
                    { c: Z.gap, l: '元素間距' },
                    { c: Z.select, l: 'Select 文字' },
                    ...(clearable && value ? [{ c: Z.action, l: 'Clear' }] : []),
                    ...(showLoading ? [{ c: Z.icon, l: 'Loading' }] : []),
                    ...(mode !== 'readonly' ? [{ c: Z.icon, l: 'Chevron' }] : []),
                  ].map(({ c, l }) => (
                    <span key={l} className="inline-flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-sm" style={{ background: c.bg, border: `1px dashed ${c.border}` }} />
                      <SpecLabel strong style={{ color: c.text }}>{l}</SpecLabel>
                    </span>
                  ))}
                </SpecLabel>
                <WideFigure aria-label="尺寸示意圖">
                  <div className="flex w-max items-center">
                    <div className="flex shrink-0 items-center rounded-md overflow-hidden" style={{ height: 52, outline: `2px solid ${Z.dim.text}22` }}>
                      <BpZone w={44} color={Z.pad} label={s.pxToken} sub={s.px} />
                      {hasStartIcon && <BpZone w={44} color={Z.icon} label={`${s.icon}px`} sub="startIcon" />}
                      {hasStartIcon && <BpZone w={32} color={Z.gap} label={s.gapToken} sub={s.gap} />}
                      <BpZone w={80} color={Z.select} label="flex-1" sub="select 文字" />
                      {clearable && value && <BpZone w={36} color={Z.action} label={`${s.icon}px`} sub="clear" />}
                      {showLoading && <BpZone w={36} color={Z.icon} label={`${s.icon}px`} sub="loading" />}
                      {mode !== 'readonly' && <BpZone w={36} color={Z.icon} label={`${s.icon}px`} sub="chevron" />}
                      <BpZone w={44} color={Z.pad} label={s.pxToken} sub={s.px} />
                    </div>
                    <div className="ml-3 flex shrink-0 items-center" style={{ height: 52 }}>
                      <svg width="10" height="52" className="shrink-0">
                        <line x1="5" y1="2" x2="5" y2="50" stroke={Z.dim.text} strokeWidth="1" />
                        <line x1="1" y1="2" x2="9" y2="2" stroke={Z.dim.text} strokeWidth="1.5" />
                        <line x1="1" y1="50" x2="9" y2="50" stroke={Z.dim.text} strokeWidth="1.5" />
                      </svg>
                      <div className="ml-1.5"><TkVal token={s.heightToken} value={s.height} /></div>
                    </div>
                  </div>
                </WideFigure>
              </>
            ) : (
              /* ── tag mode blueprint ── */
              <>
                <SpecLabel as="div" className="flex items-center gap-4 flex-wrap">
                  {[
                    { c: Z.pad, l: 'tagPadding' },
                    { c: Z.tag, l: 'Tag' },
                    { c: Z.select, l: 'Select (hidden)' },
                    { c: Z.gap, l: 'Spacer' },
                    ...(clearable && value ? [{ c: Z.action, l: 'Clear' }] : []),
                    ...(showLoading ? [{ c: Z.icon, l: 'Loading' }] : []),
                    ...(mode !== 'readonly' ? [{ c: Z.icon, l: 'Chevron' }] : []),
                  ].map(({ c, l }) => (
                    <span key={l} className="inline-flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-sm" style={{ background: c.bg, border: `1px dashed ${c.border}` }} />
                      <SpecLabel strong style={{ color: c.text }}>{l}</SpecLabel>
                    </span>
                  ))}
                </SpecLabel>
                <WideFigure aria-label="尺寸示意圖">
                  <div className="flex w-max items-center">
                    <div className="flex shrink-0 items-center rounded-md overflow-hidden" style={{ height: 52, outline: `2px solid ${Z.dim.text}22` }}>
                      <BpZone w={44} color={Z.pad} label="tagPad" sub="calc()" />
                      <BpZone w={56} color={Z.tag} label="Tag" sub={s.tagHeight} />
                      <BpZone w={40} color={Z.select} label="select" sub="hidden" />
                      <BpZone w={36} color={Z.gap} label="flex-1" sub="spacer" />
                      {clearable && value && <BpZone w={36} color={Z.action} label={`${s.icon}px`} sub="clear" />}
                      {showLoading && <BpZone w={36} color={Z.icon} label={`${s.icon}px`} sub="loading" />}
                      {mode !== 'readonly' && <BpZone w={36} color={Z.icon} label={`${s.icon}px`} sub="chevron" />}
                      <BpZone w={44} color={Z.pad} label="12px" sub="pR fixed" />
                    </div>
                    <div className="ml-3 flex shrink-0 items-center" style={{ height: 52 }}>
                      <svg width="10" height="52" className="shrink-0">
                        <line x1="5" y1="2" x2="5" y2="50" stroke={Z.dim.text} strokeWidth="1" />
                        <line x1="1" y1="2" x2="9" y2="2" stroke={Z.dim.text} strokeWidth="1.5" />
                        <line x1="1" y1="50" x2="9" y2="50" stroke={Z.dim.text} strokeWidth="1.5" />
                      </svg>
                      <div className="ml-1.5"><TkVal token={s.heightToken} value={s.height} /></div>
                    </div>
                  </div>
                </WideFigure>
              </>
            )}
            <ExampleCaption>寬度為示意比例，實際由內容決定</ExampleCaption>
          </div>
        </div>

        {/* Right: inspect panel */}
        <div className="w-[300px] shrink-0 border border-divider rounded-md bg-surface overflow-hidden">
          <div className="px-4 py-2.5 border-b border-divider bg-neutral-hover">
            <SpecLabel tone="foreground" strong>Inspect</SpecLabel>
          </div>

          {/* COLOR */}
          <div className="px-4 py-1">
            <PropGroupTitle>Color</PropGroupTitle>
            <PropRow label="Fill"><TokenValue value={colors.bg} /></PropRow>
            <PropRow label="Text"><TokenValue value={colors.text} /></PropRow>
            <PropRow label="Stroke"><TokenValue value={colors.border} /></PropRow>
            {mode !== 'readonly' && <PropRow label="Icon"><TokenValue value={colors.icon} /></PropRow>}
            {showLoading && <PropRow label="Loading"><TokenValue value="--info" /></PropRow>}
          </div>

          {/* LAYOUT */}
          <div className="px-4 py-1">
            <PropGroupTitle>Layout</PropGroupTitle>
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
            {showLoading && <PropRow label="轉圈尺寸" dot={Z.icon.text}>{s.icon}px</PropRow>}
          </div>

          {/* TYPOGRAPHY */}
          <div className="px-4 py-1">
            <PropGroupTitle>Typography</PropGroupTitle>
            <PropRow label="Font"><TkVal token={s.fontToken} value={s.font} /></PropRow>
            <PropRow label="Weight"><TkVal token="font-normal" value="400" /></PropRow>
          </div>

          {/* STYLE */}
          <div className="px-4 py-1 pb-3">
            <PropGroupTitle>Style</PropGroupTitle>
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
    <ExampleSection title="元件檢閱器" description={<>切換尺寸、顯示方式與圖示，對照實際的高度與內距。高度、外框色與四種模式是輸入欄位共用的，對照見 <StoryLink kind="Design System/Components/Field/設計規格" name="尺寸對照表">Field 設計規格</StoryLink>。標籤的 12 種顏色見 <StoryLink kind="Design System/Components/Tag/設計規格" name="色彩對照表">Tag 設計規格</StoryLink>。</>}>
      <InspectorInner />
    </ExampleSection>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   3. 色彩對照表 — 停用時標籤的顏色(外框色各狀態共用,見 Field 設計規格「色彩對照表」)
   ═══════════════════════════════════════════════════════════════════════════ */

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
    <ExampleSection title="停用時標籤的顏色" description="欄位停用時底色變灰，標籤和純文字都跟著變淡。只是不給改、但要認得出標籤顏色時用唯讀。">
      <DocTable align="middle">
        <thead><tr><Th>模式</Th><Th>標籤</Th><Th>純文字</Th></tr></thead>
        <tbody>
          {MODES.map((m) => (
            <tr key={m}>
              <Td mono>{m}</Td>
              <Td><Select aria-label={`議題標籤(${m} · 標籤)`} mode={m} display="tag" options={issueLabelOptions} value="red" size="sm" /></Td>
              <Td><Select aria-label={`議題標籤(${m} · 純文字)`} mode={m} options={issueLabelOptions} value="red" size="sm" /></Td>
            </tr>
          ))}
        </tbody>
      </DocTable>
    </ExampleSection>
  ),
}

// 回歸鎖(play 斷言),不是給讀者看的範例:選項的 tagVariant 有沒有照樣轉到欄位上的標籤(select.tsx optionTagColor)。
// 12 種顏色本身的對照表在 Tag 設計規格「色彩對照表」。
export const TagColorContract = {
  name: '標籤顏色對照(回歸鎖)',
  tags: ['test-only'],
  render: () => (
    <ExampleStack>
      {/* ── tag 模式 × 全部類別色 ── */}
      <ExampleSection title="標籤色票" description="tagVariant 接受 neutral 或 12 種類別色。未指定或無法辨識時，欄位顯示中性標籤，清單顯示純文字。">
        <DocTable align="middle">
            <thead><tr><Th>tagVariant</Th><Th>編輯</Th><Th>唯讀</Th><Th>停用</Th><Th>底色</Th><Th>字色</Th></tr></thead>
            <tbody>
              {TAG_COLOR_ORDER.map((color) => (
                <tr key={color} data-tag-color-row={color}>
                  <Td mono>{color}</Td>
                  <Td><Select aria-label={`議題標籤(${ISSUE_LABEL_NAMES[color]} · 編輯)`} display="tag" options={issueLabelOptions} value={color} size="sm" /></Td>
                  <Td><Select aria-label={`議題標籤(${ISSUE_LABEL_NAMES[color]} · 唯讀)`} mode="readonly" display="tag" options={issueLabelOptions} value={color} size="sm" /></Td>
                  <Td><span data-disabled-tag=""><Select aria-label={`議題標籤(${ISSUE_LABEL_NAMES[color]} · 停用)`} mode="disabled" display="tag" options={issueLabelOptions} value={color} size="sm" /></span></Td>
                  <Td mono><TokenValue value={TAG_COLOR_TOKENS[color].bg} /></Td>
                  <Td mono><TokenValue value={TAG_COLOR_TOKENS[color].text} /></Td>
                </tr>
              ))}
            </tbody>
          </DocTable>
      </ExampleSection>
    </ExampleStack>
  ),
  // 停用那一顆不看選項顏色,一律是停用的底與字色(對照組:停用時照樣傳 color → 13 列都紅)。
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
      const tags = Array.from(canvasElement.querySelectorAll<HTMLElement>(`[data-tag-color-row="${color}"] [data-tag-root]`)).filter((tag) => !tag.closest('[data-disabled-tag]'))
      const off = canvasElement.querySelector<HTMLElement>(`[data-tag-color-row="${color}"] [data-disabled-tag] [data-tag-root]`)
      const offWant = { bg: resolveToken('backgroundColor', '--bg-disabled'), text: resolveToken('color', '--fg-disabled') }
      if (offWant.bg === 'rgba(0, 0, 0, 0)' || !off) problems.push(`${color}:停用那一顆沒量到(或停用底色解不出來)`)
      else if (getComputedStyle(off).backgroundColor !== offWant.bg || getComputedStyle(off).color !== offWant.text) problems.push(`${color}:停用時底 ${getComputedStyle(off).backgroundColor}、字 ${getComputedStyle(off).color},應為 ${offWant.bg}、${offWant.text}`)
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
   4. 尺寸對照表 — 標籤離邊框多遠
   ═══════════════════════════════════════════════════════════════════════════ */

// 高度、左右內距、間距、字級與圖示跟同尺寸的輸入欄位相同,不在這裡重列(Field 設計規格「尺寸對照表」);檢閱器切尺寸看得到實際值。
// 三種尺寸的標籤置中與四邊等距由 tag-field-vertical-inset.mjs 開這一則量,拿掉前先換量測對象。
export const SizeMatrix = {
  name: '尺寸對照表',
  render: () => (
    <ExampleSection title="標籤離邊框多遠" description="標籤離上緣、下緣和左緣一樣遠，編輯、唯讀和停用都相同。檢視沒有外框，標籤貼齊左緣。右側固定留 12px 給箭頭。欄位高度、字級與圖示大小，在元件檢閱器切換尺寸就看得到。">
      <DocTable align="middle">
        <thead><tr><Th>尺寸</Th><Th>標籤高度</Th><Th>離邊框的距離</Th><Th>預覽</Th></tr></thead>
        <tbody>
          {SIZES.map((sz) => (
            <tr key={sz}>
              <Td mono>{sz}</Td>
              <Td mono>{SIZE_SPECS[sz].tagHeight}</Td>
              <Td mono>{SIZE_SPECS[sz].tagPaddingFormula}</Td>
              <Td><Select aria-label={`狀態(${sz} · 標籤)`} display="tag" size={sz} options={statusOptions} value="active" /></Td>
            </tr>
          ))}
        </tbody>
      </DocTable>
    </ExampleSection>
  ),
}

// ── Accessibility ─────────────────────────────────────────────────────────
// 2026-05-17 ship per audit Dim 13(story-rules.md 6-canonical 含 Accessibility)
// 只供自動檢查(唯讀與停用時,三個尺寸的標籤離邊框多遠):讀者看上面的「尺寸對照表」
export const TagInsetProbe = {
  name: '標籤離邊框多遠:唯讀與停用(量測)',
  tags: ['test-only'],
  render: () => (
    <ExampleStack>
      {SIZES.flatMap((sz) => (['readonly', 'disabled'] as const).map((m) => (
        <Select key={`${sz}-${m}`} aria-label={`狀態(${m} · ${sz} · 標籤)`} mode={m} display="tag" size={sz} options={statusOptions} value="active" />
      )))}
    </ExampleStack>
  ),
}

export const Accessibility = {
  name: '無障礙與鍵盤',
  render: () => (
    <ExampleSection title="無障礙設計" paragraph>
      <DocText><b>角色</b>　觸發欄位標記 role="combobox"、aria-expanded 與 aria-haspopup="listbox"。可搜尋時焦點留在輸入框，由 aria-activedescendant 指向反白選項。</DocText>
      <DocText><b>欄位狀態</b>　由 Field 提供 aria-invalid、aria-required、aria-describedby 與 aria-errormessage。</DocText>
      <DocText><b>鍵盤操作</b></DocText>
      <TutorialList>
        <li>Tab 聚焦欄位，Enter 或空白鍵展開清單，↑ / ↓ 移動反白。</li>
        <li>可搜尋時直接打字就會展開並篩選。不可搜尋的清單不支援按字母跳到選項。</li>
        <li>Enter 選取反白項目並關閉。Tab 或 Shift+Tab 也會選取，再移到下一個或上一個可聚焦元素。</li>
        <li>Esc 關閉清單，保留原值。</li>
        <li>啟用 clearable 且搜尋字為空時，Backspace 清除選取並朗讀移除訊息。不可搜尋時須先收起清單。</li>
      </TutorialList>
    </ExampleSection>
  ),
}
