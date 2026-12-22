import type { Meta } from '@storybook/react-vite'
import { useState, useEffect } from 'react'
import * as React from 'react'
import { Search, Mail, X } from 'lucide-react'
import { Input } from './input'
import { Field, FieldError } from '@/design-system/components/Field/field'
import { SegmentedControl, SegmentedControlItem } from '@/design-system/components/SegmentedControl/segmented-control'
import { BpZone, PropRow, type FieldSizeSpec as SizeSpec, Swatch, TkVal, INPUT_ZONES as Z } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ExampleSection, ExampleStack, TutorialList } from '@/design-system/stories-helpers/examples/tutorial-page'
import { ScrollArea, ScrollBar } from '@/design-system/components/ScrollArea/scroll-area'

const meta: Meta = {
  title: 'Design System/Components/Input/設計規格',
  parameters: { layout: 'padded' },
}
export default meta

/* ═══════════════════════════════════════════════════════════════════════════
   Types & Data
   ═══════════════════════════════════════════════════════════════════════════ */

type ModeKey = 'edit' | 'view' | 'readonly' | 'disabled'
type StateKey = 'default' | 'hover' | 'focus' | 'error' | 'disabled'
type SizeKey = 'sm' | 'md' | 'lg'
type ColorSpec = { bg: string; text: string; border: string; placeholder: string }

const MODES: ModeKey[] = ['edit', 'view', 'readonly', 'disabled']
const EDIT_STATES = ['default', 'hover', 'focus', 'error'] as const
const SIZES: SizeKey[] = ['sm', 'md', 'lg']

const COLOR_MAP: Record<ModeKey, Partial<Record<StateKey, ColorSpec>>> = {
  edit: {
    default:  { bg: '--surface',      text: '--foreground',  border: '--border',        placeholder: '--fg-muted' },
    hover:    { bg: '--surface',      text: '--foreground',  border: '--border-hover',  placeholder: '--fg-muted' },
    focus:    { bg: '--surface',      text: '--foreground',  border: '--primary',       placeholder: '--fg-muted' },
    error:    { bg: '--surface',      text: '--foreground',  border: '--error',         placeholder: '--fg-muted' },
    disabled: { bg: '--bg-disabled',  text: '--fg-disabled', border: 'transparent',     placeholder: '--fg-disabled' },
  },
  view: {
    default:  { bg: 'transparent',    text: '--foreground',  border: 'transparent',     placeholder: '--fg-muted' },
  },
  readonly: {
    default:  { bg: '--bg-readonly',  text: '--foreground',  border: 'transparent',     placeholder: '--fg-muted' },
  },
  disabled: {
    default:  { bg: '--bg-disabled',  text: '--fg-disabled', border: 'transparent',     placeholder: '--fg-disabled' },
  },
}

const SIZE_SPECS: Record<SizeKey, SizeSpec> = {
  sm: { heightToken: 'h-field-sm', height: '28px', pxToken: 'px-[var(--field-px)]', px: 12, gapToken: 'gap-2', gap: 8, fontToken: 'text-body',    font: '14px', icon: 16, actionHover: 18 },
  md: { heightToken: 'h-field-md', height: '32px', pxToken: 'px-[var(--field-px)]', px: 12, gapToken: 'gap-2', gap: 8, fontToken: 'text-body',    font: '14px', icon: 16, actionHover: 18 },
  lg: { heightToken: 'h-field-lg', height: '36px', pxToken: 'px-[var(--field-px)]', px: 12, gapToken: 'gap-2', gap: 8, fontToken: 'text-body-lg', font: '16px', icon: 20, actionHover: 22 },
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
    {([['bg', '背景'], ['text', '文字'], ['border', '邊框'], ['placeholder', '提示']] as const).map(([key, label]) => (
      <span key={key} className="inline-flex items-center gap-1 text-[10px]">
        <Swatch value={colors[key]} size="sm" />
        <span className="text-fg-muted w-8 shrink-0">{label}</span>
        <span className="font-mono text-fg-secondary">{colors[key]}</span>
      </span>
    ))}
  </div>
)

const TokenValue = ({ value }: { value: string }) => (
  <span className="inline-flex items-center gap-2"><Swatch value={value} size="md" /><span>{value}</span></span>
)

// 尾端「清除」真的會清空(F-S2「畫面上看得到的按鈕都要能動」):自帶一份值,有值才出現 ×(同 input.spec.md「endAction 的常見模式」清除搜尋)
function ClearableInput({ defaultValue = '', ...rest }: Omit<React.ComponentProps<typeof Input>, 'value' | 'onChange' | 'endAction' | 'defaultValue'> & { defaultValue?: string }) {
  const [value, setValue] = useState(defaultValue)
  return <Input {...rest} value={value} onChange={(e) => setValue(e.target.value)} endAction={value ? { icon: X, label: '清除', onClick: () => setValue('') } : undefined} />
}

/* ═══════════════════════════════════════════════════════════════════════════
   1. 元件總覽
   ═══════════════════════════════════════════════════════════════════════════ */

export const Overview = {
  name: '元件總覽',
  render: () => (
    <ExampleStack>
      <ExampleSection title="欄位結構" description="輸入搜尋詞後，按右側的清除鈕。文字區會自動填滿剩餘寬度。">
        <ClearableInput width={280} defaultValue="無線耳機" startIcon={Search} aria-label="搜尋商品" />
        <div className="flex w-[280px] max-w-full items-center justify-between text-caption">
          {[
            { name: '前置圖示', prop: 'startIcon', color: 'info' },
            { name: '輸入文字', prop: 'value', color: 'success' },
            { name: '尾端操作', prop: 'endAction', color: 'error' },
          ].map((part) => (
            <div key={part.prop} className="flex flex-col items-center">
              <span className="rounded-md" style={{ backgroundColor: `var(--${part.color}-subtle)` }}>{part.name}</span>
              <code className="text-fg-secondary">{part.prop}</code>
            </div>
          ))}
        </div>
      </ExampleSection>
      <ExampleSection title="純文字結果" description="只列出商品名稱時用 view，省去輸入框、圖示和操作。">
        <Input mode="view" value="無線耳機" aria-label="商品名稱" />
      </ExampleSection>

      {/* Props table */}
      <ExampleSection title="屬性">
        <ScrollArea aria-label="Input 屬性表">
          <table className="text-caption border-collapse">
            <thead><tr><Th>屬性</Th><Th>型別</Th><Th>預設</Th><Th>說明</Th></tr></thead>
            <tbody>
              {[
                ['mode', "'edit' | 'view' | 'readonly' | 'disabled'", "'edit'", '指定模式優先。未指定時依序看停用狀態、Field 的檢視或唯讀模式與 readOnly'],
                ['variant', "'default'", "'default'", '標準欄位外觀'],
                ['error', 'boolean', 'false', '編輯時顯示紅框，輸入元素帶 aria-invalid'],
                ['size', "'sm' | 'md' | 'lg'", "'md'", '與同尺寸按鈕等高'],
                ['startIcon', 'LucideIcon', '—', '表示欄位用途，優先於 startContent'],
                ['startContent', 'ReactNode', '—', '補充這筆資料的資訊，編輯時隱藏'],
                ['endAction', 'InlineActionConfig | InlineActionConfig[]', '—', '編輯時顯示一個或多個操作，可個別停用'],
                ['endSlot', 'ReactNode', '—', '自訂尾端內容，優先於 endAction'],
                ['loading', 'boolean', 'false', '載入指示取代尾端操作，仍可輸入文字'],
                ['width', "'fill' | 'hug' | number", "'fill'", '撐滿、跟隨內容或指定像素寬度'],
                ['maxLength', 'number', '—', '字數上限，預設達上限就停止輸入'],
                ['showCount', 'boolean', 'false', '顯示字數，檢視模式隱藏'],
                ['allowOverLimit', 'boolean', 'false', '允許超過上限，離開欄位或送出時顯示錯誤'],
              ].map(([p, t, d, desc]) => (
                <tr key={p}><Td mono>{p}</Td><Td mono>{t}</Td><Td mono>{d}</Td><Td>{desc}</Td></tr>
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
   2. 元件檢閱器 — Interactive Inspector
   ═══════════════════════════════════════════════════════════════════════════ */

const InspectorInner = () => {
  const [mode, setMode] = useState<ModeKey>('edit')
  const [size, setSize] = useState<SizeKey>('md')
  const [error, setError] = useState(false)
  const [hasStartIcon, setHasStartIcon] = useState(true)
  const [hasEndAction, setHasEndAction] = useState(true)
  // 檢閱器的「清除」真的會清空(F-S2):值由這裡持有,各 mode 共用同一份
  const [inspectValue, setInspectValue] = useState('無線降噪耳機')

  const isEdit = mode === 'edit'
  useEffect(() => { if (!isEdit) setError(false) }, [isEdit])

  const s = SIZE_SPECS[size]
  const colorState: StateKey = !isEdit ? 'default' : error ? 'error' : 'default'
  const colors = mode === 'disabled'
    ? COLOR_MAP.edit.disabled!
    : COLOR_MAP[mode][colorState]!

  return (
    <div className="flex flex-col gap-6">
      {/* Controls — 互斥切換消費 SegmentedControl(segmented-control.spec.md「何時用」2–5 個互斥選項;
          取代手刻 Tab:它靜止借 neutral-hover、hover 借 neutral-active,是 color.spec.md 成對 token 的錯配) */}
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-fg-muted w-16 shrink-0">模式</span>
          <SegmentedControl size="sm" aria-label="模式" value={mode} onValueChange={(v) => setMode(v as ModeKey)}>
            {MODES.map((m) => <SegmentedControlItem key={m} value={m}>{m}</SegmentedControlItem>)}
          </SegmentedControl>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-fg-muted w-16 shrink-0">尺寸</span>
          <SegmentedControl size="sm" aria-label="尺寸" value={size} onValueChange={(v) => setSize(v as SizeKey)}>
            {SIZES.map((sz) => <SegmentedControlItem key={sz} value={sz}>{sz}</SegmentedControlItem>)}
          </SegmentedControl>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-fg-muted w-16 shrink-0">錯誤</span>
          {/* 停用項用元件自身 disabled(segmented-control.spec.md「disabled」);停用項不得是當前值 → value 取實際生效值 */}
          <SegmentedControl size="sm" aria-label="錯誤" value={error && isEdit ? 'on' : 'off'} onValueChange={(v) => setError(v === 'on')}>
            <SegmentedControlItem value="off">off</SegmentedControlItem>
            <SegmentedControlItem value="on" disabled={!isEdit}>on</SegmentedControlItem>
          </SegmentedControl>
          {!isEdit && <span className="text-[11px] text-fg-muted">僅 edit 模式</span>}
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-fg-muted w-16 shrink-0">startIcon</span>
          <SegmentedControl size="sm" aria-label="startIcon" value={hasStartIcon ? 'on' : 'off'} onValueChange={(v) => setHasStartIcon(v === 'on')}>
            <SegmentedControlItem value="off">off</SegmentedControlItem>
            <SegmentedControlItem value="on">on</SegmentedControlItem>
          </SegmentedControl>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-fg-muted w-16 shrink-0">endAction</span>
          {/* 同上:停用項不得是當前值 → value 取實際生效值(預覽也是 hasEndAction && isEdit) */}
          <SegmentedControl size="sm" aria-label="endAction" value={hasEndAction && isEdit ? 'on' : 'off'} onValueChange={(v) => setHasEndAction(v === 'on')}>
            <SegmentedControlItem value="off">off</SegmentedControlItem>
            <SegmentedControlItem value="on" disabled={!isEdit}>on</SegmentedControlItem>
          </SegmentedControl>
          {!isEdit && <span className="text-[11px] text-fg-muted">僅 edit 模式</span>}
        </div>
      </div>

      {/* Preview + Panel */}
      <div className="flex flex-wrap gap-6 items-start">
        {/* Left: preview + blueprint */}
        <div className="flex flex-col gap-5 min-w-[380px]">
          <div className="px-10 py-8 rounded-md bg-canvas border border-divider flex items-center justify-center">
            <Input
              mode={mode}
              size={size}
              error={error}
              aria-label="商品名稱（互動檢閱器）"
              startIcon={hasStartIcon ? Search : undefined}
              endAction={hasEndAction && isEdit ? { icon: X, label: '清除', disabled: !inspectValue, onClick: () => setInspectValue('') } : undefined}
              value={inspectValue}
              onChange={(e) => setInspectValue(e.target.value)}
              width={288}
            />
          </div>

          {/* Blueprint */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-4 text-[10px]">
              {[
                { c: Z.pad, l: '左右內距' },
                ...(hasStartIcon ? [{ c: Z.icon, l: 'startIcon' }] : []),
                { c: Z.gap, l: '元素間距' },
                { c: Z.input, l: 'input' },
                ...(hasEndAction && isEdit ? [{ c: Z.action, l: 'endAction' }] : []),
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
                {hasStartIcon && (
                  <>
                    <BpZone w={44} color={Z.icon} label={`${s.icon}px`} sub="icon" />
                    <BpZone w={32} color={Z.gap} label={s.gapToken} sub={`${s.gap}px`} />
                  </>
                )}
                <BpZone w={80} color={Z.input} label="flex-1" sub="input" />
                {hasEndAction && isEdit && (
                  <>
                    <BpZone w={32} color={Z.gap} label={s.gapToken} sub={`${s.gap}px`} />
                    <BpZone w={44} color={Z.action} label={`${s.icon}px`} sub="action" />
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
            <p className="text-[10px] text-fg-muted">寬度為示意比例，input 實際 flex-1 填滿剩餘空間</p>
          </div>
        </div>

        {/* Right: inspect panel */}
        <div className="w-[300px] shrink-0 border border-divider rounded-md bg-surface overflow-hidden">
          <div className="px-4 py-2.5 border-b border-divider bg-neutral-hover">
            <span className="text-[12px] font-semibold text-foreground">檢閱</span>
          </div>

          {/* COLOR */}
          <div className="px-4 py-1">
            <div className="py-2 border-b border-divider"><span className="text-[10px] font-semibold text-fg-muted uppercase tracking-wider">色彩</span></div>
            <PropRow label="背景"><TokenValue value={colors.bg} /></PropRow>
            <PropRow label="文字"><TokenValue value={colors.text} /></PropRow>
            <PropRow label="邊框"><TokenValue value={colors.border} /></PropRow>
            <PropRow label="提示文字"><TokenValue value={colors.placeholder} /></PropRow>
            {hasStartIcon && (
              <PropRow label="startIcon">
                <TokenValue value={mode === 'disabled' ? '--fg-disabled' : '--fg-muted'} />
              </PropRow>
            )}
            {hasEndAction && isEdit && (
              <PropRow label="endAction">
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
          </div>

          {/* LAYOUT */}
          <div className="px-4 py-1">
            <div className="py-2 border-b border-divider"><span className="text-[10px] font-semibold text-fg-muted uppercase tracking-wider">尺寸</span></div>
            <PropRow label="高度" dot={Z.dim.text}><TkVal token={s.heightToken} value={s.height} /></PropRow>
            <PropRow label="左右內距" dot={Z.pad.text}><TkVal token={s.pxToken} value={`${s.px}px（view 只留右側,左側 0）`} /></PropRow>
            <PropRow label="元素間距" dot={Z.gap.text}><TkVal token={s.gapToken} value={`${s.gap}px`} /></PropRow>
            {hasStartIcon && (
              <PropRow label="Icon 尺寸" dot={Z.icon.text}>{s.icon}px</PropRow>
            )}
            {hasEndAction && isEdit && (
              <>
                <PropRow label="Action 尺寸" dot={Z.action.text}>{s.icon}px</PropRow>
                <PropRow label="Hover 背景">{s.actionHover}px (icon + 2)</PropRow>
              </>
            )}
            <PropRow label="Input">flex-1 min-w-0</PropRow>
          </div>

          {/* TYPOGRAPHY */}
          <div className="px-4 py-1">
            <div className="py-2 border-b border-divider"><span className="text-[10px] font-semibold text-fg-muted uppercase tracking-wider">文字</span></div>
            <PropRow label="字級"><TkVal token={s.fontToken} value={s.font} /></PropRow>
            <PropRow label="Inherit">text-[inherit] font-[inherit]</PropRow>
          </div>

          {/* STYLE */}
          <div className="px-4 py-1 pb-3">
            <div className="py-2 border-b border-divider"><span className="text-[10px] font-semibold text-fg-muted uppercase tracking-wider">外觀</span></div>
            <PropRow label="圓角"><TkVal token="rounded-md" value="4px" /></PropRow>
            <PropRow label="邊框"><TkVal token="border" value="1px solid" /></PropRow>
            <PropRow label="聚焦"><TkVal token="border-primary" value="1px — 無外框（readonly 同樣是 1px 邊框轉主色,WCAG 2.4.7）" /></PropRow>
            <PropRow label="Transition"><TkVal token="transition-colors" value="150ms" /></PropRow>
          </div>
        </div>
      </div>
    </div>
  )
}

export const Inspector = {
  name: '元件檢閱器',
  render: () => (
    <ExampleSection title="元件檢閱器" description="切換模式、尺寸和圖示，對照文字區寬度與欄位色彩。">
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
      <ExampleSection title="編輯與驗證" description="在 hover 列滑過欄位，在 focus 列聚焦，對照右側的邊框色。">
        <ScrollArea aria-label="編輯與驗證對照表">
          <table className="border-collapse">
            <thead><tr><Th>狀態</Th><Th>預覽</Th><Th>色彩 Token</Th></tr></thead>
            <tbody>
              {EDIT_STATES.map((st) => {
                const colors = COLOR_MAP.edit[st]!
                return (
                  <tr key={st}>
                    <td className="p-3 border-b border-divider font-mono text-caption font-medium align-top w-24">{st}</td>
                    <td className="p-3 border-b border-divider align-top min-w-[240px]">
                      <Input
                        mode="edit"
                        error={st === 'error'}
                        defaultValue="無線降噪耳機"
                        size="md"
                        aria-label={`商品名稱（${st} 狀態）`}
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
      <ExampleSection title="唯讀與停用" description="下表顯示靜止狀態。唯讀欄位用鍵盤聚焦時，邊框轉為主色。停用欄位無法聚焦。">
        <ScrollArea aria-label="唯讀與停用對照表">
          <table className="border-collapse">
            <thead><tr><Th>模式</Th><Th>預覽</Th><Th>色彩 Token</Th></tr></thead>
            <tbody>
              {(['readonly', 'disabled'] as const).map((m) => (
                <tr key={m}>
                  <td className="p-3 border-b border-divider font-mono text-caption font-medium align-top w-24">{m}</td>
                  <td className="p-3 border-b border-divider align-top min-w-[240px]">
                    <Input
                      mode={m}
                      defaultValue="無線降噪耳機"
                      size="md"
                      aria-label={`商品名稱（${m} 模式）`}
                    />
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
      <ExampleSection title="圖示色彩">
        <ScrollArea aria-label="圖示色彩對照表">
          <table className="border-collapse text-caption">
            <thead><tr><Th>元素</Th><Th>角色</Th><Th>default</Th><Th>hover</Th><Th>disabled</Th></tr></thead>
            <tbody>
              <tr>
                <Td mono>startIcon</Td>
                <Td>指示用途（如 Search）</Td>
                <Td><span className="inline-flex items-center gap-1"><Swatch value="--fg-muted" size="sm" /><span className="font-mono">--fg-muted</span></span></Td>
                <Td><span className="text-fg-muted">不變</span></Td>
                <Td><span className="inline-flex items-center gap-1"><Swatch value="--fg-disabled" size="sm" /><span className="font-mono">--fg-disabled</span></span></Td>
              </tr>
              <tr>
                <Td mono>endAction</Td>
                <Td>操作（如清除）</Td>
                <Td><span className="inline-flex items-center gap-1"><Swatch value="--fg-muted" size="sm" /><span className="font-mono">--fg-muted</span></span></Td>
                <Td><span className="inline-flex items-center gap-1"><Swatch value="--fg-secondary" size="sm" /><span className="font-mono">--fg-secondary</span></span></Td>
                <Td><span className="text-fg-muted">隱藏</span></Td>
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
      <ExampleSection title="高度與圖示" description="欄位和同尺寸的按鈕等高。lg 的圖示由 16px 放大到 20px。">
        <ScrollArea aria-label="尺寸比較">
          <table className="border-collapse text-caption">
            <thead><tr>
              <Th>屬性</Th>
              {SIZES.map((sz) => <Th key={sz}>{sz}{sz === 'md' ? '（預設）' : ''}</Th>)}
            </tr></thead>
            <tbody>
              {([
                { label: '高度', key: 'heightToken' as const, subKey: 'height' as const },
                { label: '左右內距', key: 'pxToken' as const, subFn: (s: SizeSpec) => `${s.px}px` },
                { label: '元素間距', key: 'gapToken' as const, subFn: (s: SizeSpec) => `${s.gap}px` },
                { label: '字體', key: 'fontToken' as const, subFn: (s: SizeSpec) => s.font },
                { label: 'Icon 尺寸', subFn: (s: SizeSpec) => `${s.icon}px` },
                { label: 'Action hover', subFn: (s: SizeSpec) => `${s.actionHover}px (icon+2)` },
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
      </ExampleSection>

      {/* Visual preview — all sizes × all modes */}
      <ExampleSection title="各尺寸的四種模式">
        <ScrollArea aria-label="各尺寸的四種模式對照表">
          <table className="border-collapse">
            <thead><tr>
              <Th>尺寸</Th>
              {MODES.map((m) => <Th key={m}>{m}</Th>)}
              <Th>edit + startIcon + endAction</Th>
            </tr></thead>
            <tbody>
              {SIZES.map((sz) => (
                <tr key={sz}>
                  <Td mono>{sz}</Td>
                  {MODES.map((m) => (
                    <td key={m} className="p-2 border-b border-divider">
                      <Input
                        mode={m}
                        size={sz}
                        defaultValue="Headphones"
                        aria-label={`商品名稱（${sz} 尺寸、${m} 模式）`}
                        width={192}
                      />
                    </td>
                  ))}
                  <td className="p-2 border-b border-divider">
                    <ClearableInput
                      size={sz}
                      startIcon={Search}
                      defaultValue="Headphones"
                      aria-label={`商品搜尋（${sz} 尺寸）`}
                      width={192}
                    />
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
   5. 狀態行為 — Focus / Error / Disabled
   ═══════════════════════════════════════════════════════════════════════════ */

export const StateBehavior = {
  name: '狀態行為',
  render: () => (
    <ExampleStack className="max-w-sm">
      <ExampleSection title="點擊與聚焦" description="點前置圖示、內距或邊框都會聚焦輸入區，邊框轉為主色。">
        <ClearableInput startIcon={Mail} defaultValue="alice@example.com" aria-label="電子郵件" />
      </ExampleSection>
      <ExampleSection title="錯誤時聚焦" description="還沒聚焦時，滑鼠移過會顯示 border-error-hover。聚焦後維持 border-error。">
        <Field invalid>
          <Input defaultValue="lin@" aria-label="Email（錯誤狀態）" />
          <FieldError>請在 @ 後填入完整網域，例如 lin@example.com</FieldError>
        </Field>
      </ExampleSection>
      <ExampleSection title="停用後隱藏尾端操作" description="前置圖示與值一起變淡，清除按鈕不顯示。">
        <ClearableInput mode="disabled" startIcon={Mail} defaultValue="alice@example.com" aria-label="電子郵件（停用）" />
      </ExampleSection>
      <ExampleSection title="允許超過字數上限" description="繼續輸入到第 9 個字，觀察計數顏色。離開欄位後會顯示超出的字數。">
        <Input defaultValue="春季優惠活動" aria-label="活動名稱" maxLength={8} allowOverLimit showCount />
      </ExampleSection>
    </ExampleStack>
  ),
}

export const Accessibility = {
  name: '無障礙與鍵盤',
  render: () => (
    <TutorialList>
      <li>FieldLabel 透過 <code>htmlFor</code> 連結原生輸入框的 <code>id</code>。獨立使用時提供可辨識的名稱。</li>
      <li><code>aria-required</code> 標示必填，<code>aria-describedby</code> 連結說明。驗證失敗時，<code>aria-invalid</code> 和 <code>aria-errormessage</code> 指出錯誤與訊息。</li>
      <li>按 Tab 移入欄位，選取、刪除與方向鍵沿用瀏覽器的文字編輯操作。有值的唯讀欄位可聚焦並複製文字。</li>
    </TutorialList>
  ),
}
