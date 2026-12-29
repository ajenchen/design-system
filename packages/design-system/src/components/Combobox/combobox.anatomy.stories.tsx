import type { Meta } from '@storybook/react-vite'
import { useState, useEffect, type ComponentProps } from 'react'
import { Combobox } from './combobox'
import { SegmentedControl, SegmentedControlItem } from '@/design-system/components/SegmentedControl/segmented-control'
import { Tag } from '@/design-system/components/Tag/tag'
import { BpZone, DocTable, DocText, PropGroupTitle, PropRow, SpecLabel, Swatch, Td, Th, TkVal, ZONE_COLORS } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { WideFigure } from '@/design-system/stories-helpers/examples/document'
import { CATEGORY_OPTIONS_WITH_CLOTHING as categoryOptions } from '@/design-system/stories-helpers/data/product-catalog'
import { ExampleSection, ExampleStack, StoryLink } from '@/design-system/stories-helpers/examples/tutorial-page'
import { ExampleCaption } from '@/design-system/stories-helpers/examples/example-captions'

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


const TokenValue = ({ value }: { value: string }) => (
  <span className="inline-flex items-center gap-2"><Swatch value={value} size="md" /><span>{value}</span></span>
)

/* ═══════════════════════════════════════════════════════════════════════════
   Blueprint Zone helpers
   ═══════════════════════════════════════════════════════════════════════════ */

const Z = {
  pad: ZONE_COLORS.lime,
  icon: ZONE_COLORS.blue,
  gap: ZONE_COLORS.amber,
  label: ZONE_COLORS.purple,
  tag: ZONE_COLORS.red,
  dim: ZONE_COLORS.dim,
}

/* ═══════════════════════════════════════════════════════════════════════════
   1. 元件總覽
   ═══════════════════════════════════════════════════════════════════════════ */

export const Overview = {
  name: '元件總覽',
  render: () => (
    <ExampleStack>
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
        <DocText>欄位內搜尋框在空值時仍能輸入。唯讀與停用都隱藏移除和清除按鈕，只有停用時保留灰色箭頭。</DocText>
      </ExampleSection>

      {/* Props table */}
      <ExampleSection title="Props">
        <DocTable>
            <thead><tr><Th>Prop</Th><Th>Type</Th><Th>Default</Th><Th>說明</Th></tr></thead>
            <tbody>
              {[
                ['mode', "'edit'|'view'|'readonly'|'disabled'", "'edit'", '明確指定 mode 時，優先於 disabled'],
                ['size', "'sm'|'md'|'lg'", "'md'", '尺寸，與 Button 共用 field-height token'],
                ['options', 'ComboboxOption[]', '—', '每個選項需有 value 和 label，可附圖示、說明或群組'],
                ['groups', 'SelectMenuGroupConfig[]', '—', '分組顯示。每組寫 key 和 label（組名），選項的 group 填同一個 key'],
                ['unrestricted', 'boolean', 'false', '允許單獨選取「不限」，與具體選項互斥'],
                ['value', 'string[]', '[]', '已選值陣列，由外層保存並透過 onChange 更新'],
                ['onChange', '(value: string[]) => void', '—', '選值改變回呼'],
                ['error', 'boolean', 'false', '紅色邊框，只在 edit 模式有視覺效果'],
                ['wrap', 'boolean', 'false', '標籤換行，欄位隨內容增高'],
                ['clearable', 'boolean', 'false', '有可移除的值或欄位內有搜尋文字時，顯示清除按鈕'],
                ['loading', 'boolean', 'false', '讀取、驗證或儲存目前值時，欄位顯示進度與 aria-busy'],
                ['minWidth', 'number', '—', '選單最小寬度（px），只能比預設的 240px 和欄位寬更寬。名稱較長時選單會自己變寬，不用設'],
                ['searchable', 'boolean', 'false', '開啟搜尋，位置由 searchIn 決定'],
                ['searchIn', "'menu' | 'trigger'", "'menu'", 'menu 在選單內搜尋，勾選後保留關鍵字。trigger 在欄位內搜尋，勾選後清空關鍵字'],
                ['searchPlaceholder', 'string', "'搜尋…'", '選單內搜尋框的提示文字。searchIn 為 trigger 時改用 placeholder'],
                ['onSearchChange', '(value: string) => void', '—', '搜尋文字改變時呼叫，清空也會呼叫'],
                ['filterOption', 'boolean | (option, search) => boolean', 'true', '選項由伺服器篩好時設為 false，元件不再自己篩。傳函式可以自訂哪些選項留下'],
                ['suggestions', 'ComboboxOption[]', '—', '遠端搜尋尚未輸入時顯示的建議項目'],
                ['optionsLoading', 'boolean', 'false', '讀取選項時，清單內顯示載入提示'],
                ['optionsError', '{ onRetry, message?, retryLabel? } | null', '—', '選項沒載入成功。清單寫一列「選項載入失敗，請重試」，按「重試」會呼叫 onRetry'],
                ['creatable', 'boolean', 'false', '可以新增選項。輸入文字且沒有完全同名的選項時，清單多一列「直接使用…」'],
                ['onCreate', '(value: string) => void', '—', '按下新增那一列時，傳出輸入的文字'],
                ['createLabel', '(query: string) => string', '—', '改寫新增那一列的文字'],
                ['tagRenderer', '(item, onRemove, state) => ReactNode', '—', '換掉已選的標籤，四種模式用同一支。不能移除時 onRemove 是 undefined。停用不會自動變灰，要看 state.mode 自己處理'],
                ['renderHiddenTag', '(item, onRemove) => ReactNode', '—', '換掉 +N 清單裡的標籤，四種模式用同一支'],
                ['placeholder', 'string', '—', '未選取時的提示文字，預設為「選擇…」'],
                ['showPlaceholderWhenDisabled', 'boolean', 'false', '停用又沒有值時顯示自己寫的 placeholder，不顯示「-」。提示字要說明為什麼還不能填，並在程式碼寫下理由'],
                ['disabled', 'boolean', 'false', '未指定 mode 時套用停用樣式'],
              ].map(([p, t, d, desc]) => (
                <tr key={p}><Td mono>{p}</Td><Td mono>{t}</Td><Td mono>{d}</Td><Td>{desc}</Td></tr>
              ))}
            </tbody>
          </DocTable>
        <DocText>選項在伺服器上時，<code>onSearchChange</code>、<code>filterOption</code>、<code>suggestions</code> 和 <code>optionsLoading</code> 一起用，單選與多選相同，畫面見 Select 的<StoryLink kind="Design System/Components/Select/展示" name="從伺服器搜尋">從伺服器搜尋</StoryLink>。</DocText>
        <DocText>標籤預設只寫名稱。要在欄位裡看到頭像就用 PeoplePicker，它用 <code>tagRenderer</code> 換掉標籤，畫面見<StoryLink kind="Design System/Components/PeoplePicker/展示" name="多人">多人</StoryLink>。</DocText>
      </ExampleSection>
    </ExampleStack>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   2. 元件檢閱器
   ═══════════════════════════════════════════════════════════════════════════ */

/** 搜尋框在哪裡:不搜尋 / 選單裡 / 欄位裡(`searchable` + `searchIn`) */
type SearchKey = 'off' | 'menu' | 'trigger'

const InspectorInner = () => {
  const [mode, setMode] = useState<ModeKey>('edit')
  const [size, setSize] = useState<SizeKey>('md')
  const [error, setError] = useState(false)
  const [wrap, setWrap] = useState(false)
  const [clearable, setClearable] = useState(false)
  const [loading, setLoading] = useState(false)
  const [search, setSearch] = useState<SearchKey>('off')
  const [value, setValue] = useState<string[]>(['electronics', 'food', 'lifestyle'])

  const isEdit = mode === 'edit'

  // error only visible in edit mode
  useEffect(() => { if (!isEdit) setError(false) }, [isEdit])

  const resolvedMode = mode
  const s = SIZE_SPECS[size]
  const colors = error ? ERROR_COLORS['default'] : TOKEN_MAP[resolvedMode]['default']
  // 轉圈在清除鈕與箭頭之間(combobox.tsx `loading`):結構圖跟著多一格
  const showLoading = loading && isEdit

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
          <SpecLabel className="w-16 shrink-0">Size</SpecLabel>
          <SegmentedControl size="sm" aria-label="Size" value={size} onValueChange={(v) => setSize(v as SizeKey)}>
            {SIZES.map((sz) => <SegmentedControlItem key={sz} value={sz}>{sz}</SegmentedControlItem>)}
          </SegmentedControl>
        </div>
        <div className="flex items-center gap-2">
          <SpecLabel className="w-16 shrink-0">Error</SpecLabel>
          {/* 停用項用元件自身 disabled(segmented-control.spec.md「disabled」);停用項不得是當前值 → value 取實際生效值 */}
          <SegmentedControl size="sm" aria-label="Error" value={error && isEdit ? 'on' : 'off'} onValueChange={(v) => setError(v === 'on')}>
            <SegmentedControlItem value="off">off</SegmentedControlItem>
            <SegmentedControlItem value="on" disabled={!isEdit}>on</SegmentedControlItem>
          </SegmentedControl>
          {!isEdit && <SpecLabel>僅 edit 模式</SpecLabel>}
        </div>
        <div className="flex items-center gap-2">
          <SpecLabel className="w-16 shrink-0">Wrap</SpecLabel>
          <SegmentedControl size="sm" aria-label="Wrap" value={wrap ? 'on' : 'off'} onValueChange={(v) => setWrap(v === 'on')}>
            <SegmentedControlItem value="off">off</SegmentedControlItem>
            <SegmentedControlItem value="on">on</SegmentedControlItem>
          </SegmentedControl>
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
          <SegmentedControl size="sm" aria-label="Loading" value={showLoading ? 'on' : 'off'} onValueChange={(v) => setLoading(v === 'on')}>
            <SegmentedControlItem value="off">off</SegmentedControlItem>
            <SegmentedControlItem value="on" disabled={!isEdit}>on</SegmentedControlItem>
          </SegmentedControl>
          {!isEdit && <SpecLabel>僅 edit 模式</SpecLabel>}
        </div>
        <div className="flex items-center gap-2">
          <SpecLabel className="w-16 shrink-0">SearchIn</SpecLabel>
          <SegmentedControl size="sm" aria-label="SearchIn" value={search} onValueChange={(v) => setSearch(v as SearchKey)}>
            <SegmentedControlItem value="off">off</SegmentedControlItem>
            <SegmentedControlItem value="menu">menu</SegmentedControlItem>
            <SegmentedControlItem value="trigger">trigger</SegmentedControlItem>
          </SegmentedControl>
        </div>
        <div className="flex items-center gap-2">
          <SpecLabel className="w-16 shrink-0">Value</SpecLabel>
          {/* 「有值 (3)」再點一次 = 還原成 3 筆(預覽裡移除過 tag 時);已選中項再點不會觸發 onValueChange(spec「點擊已選中 item:不取消選取」),故另掛 onClick */}
          <SegmentedControl size="sm" aria-label="Value" value={value.length > 0 ? 'filled' : 'empty'} onValueChange={(v) => setValue(v === 'filled' ? ['electronics', 'food', 'lifestyle'] : [])}>
            <SegmentedControlItem value="filled" onClick={() => setValue(['electronics', 'food', 'lifestyle'])}>有值 (3)</SegmentedControlItem>
            <SegmentedControlItem value="empty">空值</SegmentedControlItem>
          </SegmentedControl>
        </div>
      </div>

      {/* Preview + Panel */}
      <div className="spec-inspector flex gap-[var(--layout-space-loose)] items-start">
        {/* Left: preview + blueprint */}
        <div className="flex flex-col gap-[var(--layout-space-loose)] min-w-[340px]">
          <div className="p-[var(--layout-space-loose)] rounded-md bg-canvas border border-divider flex items-center justify-center">
            <Combobox
              mode={mode}
              size={size}
              error={error}
              wrap={wrap}
              clearable={clearable}
              loading={showLoading}
              searchable={search !== 'off'}
              searchIn={search === 'trigger' ? 'trigger' : 'menu'}
              searchPlaceholder="搜尋分類"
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
            <SpecLabel as="div" className="flex items-center gap-4">
              {[
                { c: Z.pad, l: 'tagPadding' },
                { c: Z.tag, l: 'Tag (dismiss)' },
                { c: Z.gap, l: 'tag gap' },
                { c: Z.icon, l: showLoading ? 'chevron / clear / loading' : 'chevron / clear' },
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
                  <BpZone w={36} color={Z.pad} label="tagPad" sub="calc()" />
                  <BpZone w={64} color={Z.tag} label="Tag" sub={s.tagSize} />
                  <BpZone w={24} color={Z.gap} label="gap" sub={s.tagGap} />
                  <BpZone w={64} color={Z.tag} label="Tag" sub={s.tagSize} />
                  <BpZone w={24} color={Z.gap} label="gap" sub={s.tagGap} />
                  <BpZone w={36} color={Z.tag} label="+N" sub="overflow" />
                  <BpZone w={24} color={Z.gap} label="gap" sub="8px" />
                  {showLoading && <BpZone w={36} color={Z.icon} label={`${s.icon}px`} sub="loading" />}
                  <BpZone w={32} color={Z.icon} label={`${s.icon}px`} sub="chevron" />
                  <BpZone w={36} color={Z.pad} label="pr" sub="12px" />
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
            <ExampleCaption>寬度為示意比例，實際由內容決定。wrap 模式時 height: auto，高度隨 Tag 數量展開</ExampleCaption>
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
            <PropRow label="高度" dot={Z.dim.text}>
              {wrap
                ? <span>auto (content)</span>
                : <TkVal token={s.heightToken} value={s.height} />
              }
            </PropRow>
            <PropRow label="tagPadding" dot={Z.pad.text}><TkVal token="calc()" value={s.tagPaddingCalc} /></PropRow>
            <PropRow label="右側內距">var(--field-px) (12px)</PropRow>
            <PropRow label="Tag 間距" dot={Z.gap.text}>{s.tagGap}</PropRow>
            <PropRow label="Icon 尺寸" dot={Z.icon.text}>{s.icon}px</PropRow>
            {showLoading && <PropRow label="轉圈尺寸" dot={Z.icon.text}>{s.icon}px</PropRow>}
            <PropRow label="Tag 高度" dot={Z.tag.text}>{s.tagHeight} ({s.tagSize})</PropRow>
            {wrap && <PropRow label="上下內距">{s.tagInset} ({s.tagPaddingCalc})</PropRow>}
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
            <PropRow label="Focus"><TkVal token="border-primary" value="1px" /></PropRow>
          </div>
        </div>
      </div>
    </div>
  )
}

export const Inspector = {
  name: '元件檢閱器',
  render: () => (
    <ExampleSection title="元件檢閱器" description={<>切換模式、尺寸、換行和搜尋位置，對照實際欄位與標籤間距。開啟 Loading 會在箭頭左側轉圈，表示正在儲存，仍可改選。高度、外框顏色與模式是所有輸入欄位共用的，顏色見 <StoryLink kind="Design System/Components/Field/設計規格" name="色彩對照表">Field 色彩對照表</StoryLink>，四種模式怎麼選看 <StoryLink kind="Design System/Components/Field/展示" name="四種模式怎麼選">Field 展示</StoryLink>。</>}>
      <InspectorInner />
    </ExampleSection>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   3. 色彩對照表
   ═══════════════════════════════════════════════════════════════════════════ */

export const ColorMatrix = {
  name: '色彩對照表',
  render: () => (
    <ExampleSection title="disabled 模式的 Tag 色彩" description={<>disabled 時 Tag 使用 bg-disabled (neutral-2) + text-fg-disabled (neutral-6)，原本的顏色完全移除。外框、文字與圖示的顏色和其他輸入欄位相同，切換「元件檢閱器」即可查看。</>}>
      <div className="flex items-center gap-4">
        <div className="flex flex-col gap-1 items-start">
          <SpecLabel>正常 Tag</SpecLabel>
          <Tag size="sm">Electronics</Tag>
        </div>
        <SpecLabel>vs</SpecLabel>
        <div className="flex flex-col gap-1 items-start">
          <SpecLabel>disabled Tag</SpecLabel>
          {/* aria-disabled:這顆畫的是「停用中的 Tag」,明告 inactive 才不會被 axe 當一般文字誤報 color-contrast(2026-09-29,待辦總帳 OE21) */}
          <Tag size="sm" className="bg-disabled text-fg-disabled" aria-disabled="true">Electronics</Tag>
        </div>
      </div>
    </ExampleSection>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   4. 尺寸對照表
   ═══════════════════════════════════════════════════════════════════════════ */

export const SizeMatrix = {
  name: '尺寸對照表',
  render: () => (
    <ExampleStack>
      <ExampleSection title="標籤的尺寸與內距" description="標籤在欄位裡四邊等距。tagPadding 用 calc() 計算，公式為 (field-height − 2px 邊框 − tag-height) / 2，sm/md 3px、lg 5px。Tag 間距固定 4px。">
        {/* Token comparison table */}
        <DocTable>
            <thead><tr>
              <Th>屬性</Th>
              {SIZES.map((sz) => <Th key={sz}>{sz}{sz === 'md' ? '（預設）' : ''}</Th>)}
            </tr></thead>
            <tbody>
              <tr>
                <Td>Tag 尺寸</Td>
                {SIZES.map((sz) => (
                  <Td key={sz} mono>
                    <div className="text-fg-secondary">{SIZE_SPECS[sz].tagSize}</div>
                    <SpecLabel as="div">{SIZE_SPECS[sz].tagHeight}</SpecLabel>
                  </Td>
                ))}
              </tr>
              <tr>
                <Td>tagPadding (x)</Td>
                {SIZES.map((sz) => (
                  <Td key={sz} mono>
                    <div className="text-fg-secondary">calc()</div>
                    <SpecLabel as="div">{SIZE_SPECS[sz].tagPaddingCalc}</SpecLabel>
                  </Td>
                ))}
              </tr>
              <tr>
                <Td>Tag 間距</Td>
                {SIZES.map((sz) => (
                  <Td key={sz} mono>
                    <div className="text-fg-secondary">GAP</div>
                    <SpecLabel as="div">{SIZE_SPECS[sz].tagGap}</SpecLabel>
                  </Td>
                ))}
              </tr>
              <tr>
                <Td>wrap 上下內距</Td>
                {SIZES.map((sz) => (
                  <Td key={sz} mono>
                    <div className="text-fg-secondary">{SIZE_SPECS[sz].tagInset}</div>
                    <SpecLabel as="div">(field − 2 − tag) / 2</SpecLabel>
                    <SpecLabel as="div">height: auto</SpecLabel>
                  </Td>
                ))}
              </tr>
            </tbody>
          </DocTable>

        <div className="flex flex-col gap-3">
          {SIZES.map((sz) => (
            <div key={sz} className="flex items-center gap-3">
              <LiveCombobox size={sz} options={categoryOptions} value={['electronics', 'food']} width={256} aria-label={`產品分類(size=${sz})`} />
              <SpecLabel mono>size=&quot;{sz}&quot;</SpecLabel>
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

const OVERFLOW_VALUES = ['electronics', 'furniture', 'food', 'lifestyle', 'clothing']

export const StateBehavior = {
  name: '狀態行為',
  render: () => (
    <ExampleStack>
      <ExampleSection
        title="單行溢出"
        description={<>依序量測標籤與 +N 的實際寬度，完整放不下的標籤收進 +N。欄位或內容寬度改變時重新計算。編輯時的樣子見<StoryLink kind="Design System/Components/Combobox/設計原則" name="何時讓標籤換行">何時讓標籤換行</StoryLink>。下面是唯讀，指向 +N 仍能查看收起的標籤，但無法移除。</>}
      >
        <div className="w-64">
          <Combobox
            mode="readonly"
            options={categoryOptions}
            value={OVERFLOW_VALUES}
            aria-label="商品分類(readonly 溢出範例)"
          />
        </div>
      </ExampleSection>

      <ExampleSection title="換行（wrap）">
        <DocText>全部標籤都可見，右側按鈕與第一行標籤對齊。在欄位內搜尋時，搜尋框接在最後一個標籤後面，字放不下才換到下一列。在<StoryLink kind="Design System/Components/Combobox/設計規格" name="元件檢閱器">元件檢閱器</StoryLink>打開 Wrap，可以對照編輯、唯讀與停用。</DocText>
      </ExampleSection>

      <ExampleSection title="逐項移除">
        <DocText>按標籤上的 ×，或在清單中取消勾選。設定 clearable 可一次清空。停用而已選的項目沒有 ×，一次清空時也會留著。移除按鈕原本有焦點時，焦點先移到下一個可見的移除按鈕，沒有下一個才移到前一個。最後一個移除後回到欄位。標籤不能改名或拖曳排序。</DocText>
      </ExampleSection>
    </ExampleStack>
  ),
}

// 只供量測(tag-overflow-room-invariant.mjs、tag-field-vertical-inset.mjs 量單行收合與換行內距):讀者看設計原則「何時讓標籤換行」與設計規格「元件檢閱器」
export const TagLayoutProbe = {
  name: '標籤溢出與換行(量測)',
  tags: ['test-only'],
  render: () => (
    <ExampleStack>
      <div className="w-64"><LiveCombobox options={categoryOptions} value={OVERFLOW_VALUES} aria-label="產品分類(單行溢出 +N 範例)" /></div>
      <div className="w-64"><Combobox mode="readonly" options={categoryOptions} value={OVERFLOW_VALUES} aria-label="商品分類(readonly 溢出範例)" /></div>
      <div className="w-56"><LiveCombobox options={categoryOptions} value={OVERFLOW_VALUES} wrap aria-label="產品分類(換行模式範例)" /></div>
      <div className="w-56"><Combobox mode="readonly" options={categoryOptions} value={OVERFLOW_VALUES} wrap aria-label="產品分類(readonly 換行模式範例)" /></div>
      {(['sm', 'md', 'lg'] as const).map((size) => <div key={size} className="w-56"><Combobox mode="disabled" size={size} options={categoryOptions} value={OVERFLOW_VALUES} wrap aria-label={`產品分類(停用換行 ${size})`} /></div>)}
    </ExampleStack>
  ),
}

// ── Accessibility ─────────────────────────────────────────────────────────
// 2026-05-17 ship per audit Dim 13(story-rules.md 6-canonical 含 Accessibility)
export const Accessibility = {
  name: '無障礙與鍵盤',
  render: () => (
    <ExampleSection title="無障礙設計" paragraph>
      <DocText><b>鍵盤操作</b>　Tab 聚焦欄位，↑ / ↓ 移動反白，Enter 切換勾選。清單開著時，Esc 只關閉清單，不改已選項目。欄位接了表單驗證又改過值時，清單關著按 Esc 會先回復成表單打開或上次儲存時的選擇，在對話框裡再按一次才關閉對話框。可搜尋時直接打字會展開清單。</DocText>
      <DocText><b>選單內搜尋</b>　預設 searchIn="menu"，觸發區標記 aria-haspopup="dialog"。展開後 Tab 和 Shift+Tab 在搜尋框、清單與全選按鈕之間循環。關閉搜尋功能時略過搜尋框。</DocText>
      <DocText><b>欄位內搜尋</b>　searchIn="trigger" 時，觸發區標記 aria-haspopup="listbox"。焦點留在欄位，Tab 依文件順序移動。欄位是最後一個可聚焦元素時，Tab 可進入浮層。</DocText>
      <DocText><b>選取</b>　按 Enter 或點選後，焦點留在搜尋框。aria-activedescendant 指向反白的選項，欄位內搜尋框與欄位共用讀屏名稱。</DocText>
      <DocText><b>移除</b>　欄位內沒有搜尋字時，按 Backspace 移除最後一個可移除的值，讀屏會朗讀移除訊息。不能在欄位裡打字時，要先關閉清單並聚焦欄位。浮層搜尋框中的 Backspace 只刪文字。</DocText>
    </ExampleSection>
  ),
}
