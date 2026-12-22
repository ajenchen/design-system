import { DescriptionList, DescriptionItem } from '@/design-system/components/DescriptionList/description-list'
import type { Meta } from '@storybook/react-vite'
import { useState } from 'react'
import { X } from 'lucide-react'
import { NumberInput, type NumberInputProps } from './number-input'
import { SegmentedControl, SegmentedControlItem } from '@/design-system/components/SegmentedControl/segmented-control'
import type { FieldMode } from '@/design-system/components/Field/field-types'
import { BpZone, PropRow, type FieldSizeSpec as SizeSpec, Swatch, TkVal } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ExampleSection, ExampleStack, TutorialList } from '@/design-system/stories-helpers/examples/tutorial-page'
import { ScrollArea, ScrollBar } from '@/design-system/components/ScrollArea/scroll-area'

const meta: Meta = {
  title: 'Design System/Components/NumberInput/設計規格',
  parameters: { layout: 'padded' },
}
export default meta

/* ═══════════════════════════════════════════════════════════════════════════
   Types & Data
   ═══════════════════════════════════════════════════════════════════════════ */

type ModeKey = FieldMode
type StateKey = 'default' | 'hover' | 'focus' | 'error' | 'disabled'
type SizeKey = 'sm' | 'md' | 'lg'
type ColorSpec = { bg: string; text: string; border: string }

const MODES: ModeKey[] = ['edit', 'view', 'readonly', 'disabled']
const SIZES: SizeKey[] = ['sm', 'md', 'lg']

const TOKEN_MAP: Record<ModeKey, Record<StateKey, ColorSpec>> = {
  edit: {
    default:  { bg: '--surface',      text: '--foreground',   border: '--border' },
    hover:    { bg: '--surface',      text: '--foreground',   border: '--border-hover' },
    focus:    { bg: '--surface',      text: '--foreground',   border: '--primary' },
    error:    { bg: '--surface',      text: '--foreground',   border: '--error' },
    disabled: { bg: '--bg-disabled',  text: '--fg-disabled',  border: 'transparent' },
  },
  view: {
    default:  { bg: 'transparent',    text: '--foreground',   border: 'transparent' },
    hover:    { bg: 'transparent',    text: '--foreground',   border: 'transparent' },
    focus:    { bg: 'transparent',    text: '--foreground',   border: 'transparent' },
    error:    { bg: 'transparent',    text: '--foreground',   border: 'transparent' },
    disabled: { bg: 'transparent',    text: '--fg-disabled',  border: 'transparent' },
  },
  readonly: {
    // readonly cva = `bg-readonly border border-transparent`(field-wrapper.tsx#fieldDefaultChromeCompounds)—— 鎖定,無 hover / error bg 轉換;
    // focus 欄 = 鍵盤聚焦 → 透明邊框轉主色、滑鼠點不變(2026-11-11;原寫透明自 2026-09-10 起已過時)
    default:  { bg: '--bg-readonly',  text: '--foreground',   border: 'transparent' },
    hover:    { bg: '--bg-readonly',  text: '--foreground',   border: 'transparent' },
    focus:    { bg: '--bg-readonly',  text: '--foreground',   border: '--primary' },
    error:    { bg: '--bg-readonly',  text: '--foreground',   border: 'transparent' },
    disabled: { bg: '--bg-readonly',  text: '--foreground',   border: 'transparent' },
  },
  disabled: {
    default:  { bg: '--bg-disabled',  text: '--fg-disabled',  border: 'transparent' },
    hover:    { bg: '--bg-disabled',  text: '--fg-disabled',  border: 'transparent' },
    focus:    { bg: '--bg-disabled',  text: '--fg-disabled',  border: 'transparent' },
    error:    { bg: '--bg-disabled',  text: '--fg-disabled',  border: 'transparent' },
    disabled: { bg: '--bg-disabled',  text: '--fg-disabled',  border: 'transparent' },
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

const TokenValue = ({ value }: { value: string }) => (
  <span className="inline-flex items-center gap-2"><Swatch value={value} size="md" /><span>{value}</span></span>
)

/* ═══════════════════════════════════════════════════════════════════════════
   Blueprint Zone
   ═══════════════════════════════════════════════════════════════════════════ */

const Z = {
  pad:   { bg: 'rgba(194,225,154,0.6)', border: 'rgba(139,179,91,0.9)', text: '#5a7a2e' },
  input: { bg: 'rgba(199,178,230,0.6)', border: 'rgba(138,103,190,0.9)', text: '#6035a8' },
  gap:   { bg: 'rgba(253,218,158,0.6)', border: 'rgba(218,165,60,0.9)', text: '#8a6010' },
  action:{ bg: 'rgba(166,208,245,0.6)', border: 'rgba(80,145,210,0.9)', text: '#2d6a9f' },
  dim:   { text: '#d04040' },
}

/* ═══════════════════════════════════════════════════════════════════════════
   1. 元件總覽
   ═══════════════════════════════════════════════════════════════════════════ */

function PricePreview(props: Omit<NumberInputProps, 'value' | 'onChange'>) {
  const [value, setValue] = useState<number | null>(2490)
  return <NumberInput {...props} value={value} onChange={setValue} />
}

export const Overview = {
  name: '元件總覽',
  render: () => (
    <ExampleStack>
      <ExampleSection title="欄位結構" description="編輯時輸入數值，右側可放操作按鈕。其他模式把輸入框換成格式化文字，才會加上前後綴。">
        <PricePreview width={240} aria-label="單價（新台幣）" />
      </ExampleSection>
      <ExampleSection title="三種顯示方式" description="同一筆金額在明細、唯讀欄位和停用欄位都會套用格式，只有唯讀欄位可用 Tab 聚焦。" className="max-w-xs">
        <NumberInput mode="view" value={2490} prefix="NT$" aria-label="明細金額" />
        <NumberInput mode="readonly" value={2490} prefix="NT$" aria-label="唯讀金額" />
        <NumberInput mode="disabled" value={2490} prefix="NT$" aria-label="停用金額" />
      </ExampleSection>
      <ExampleSection title="小數位與地區格式" description="同一個 1245.5，在美國和德國的千分位與小數點符號相反。precision 可以指定四捨五入後顯示幾位小數。" className="max-w-md">
        <DescriptionList cols={2}>
          <DescriptionItem label="en-US，預設位數"><NumberInput mode="view" value={1245.5} locale="en-US" /></DescriptionItem>
          <DescriptionItem label="de-DE，預設位數"><NumberInput mode="view" value={1245.5} locale="de-DE" /></DescriptionItem>
          <DescriptionItem label="en-US，整數"><NumberInput mode="view" value={1245.5} precision={0} /></DescriptionItem>
          <DescriptionItem label="en-US，兩位小數"><NumberInput mode="view" value={1245.5} precision={2} /></DescriptionItem>
        </DescriptionList>
      </ExampleSection>

      {/* Props table */}
      <ExampleSection title="屬性">
        <ScrollArea aria-label="NumberInput 屬性表(可橫向捲動)">
          <table className="text-caption border-collapse">
            <thead><tr><Th>屬性</Th><Th>型別</Th><Th>預設</Th><Th>說明</Th></tr></thead>
            <tbody>
              {[
                ['mode', "'edit'|'view'|'readonly'|'disabled'", "'edit'", '顯示模式'],
                ['error', 'boolean', 'false', '紅色邊框 + aria-invalid（僅 edit 生效）'],
                ['size', "'sm'|'md'|'lg'", "'md'", '尺寸，與 Button 同 size 對齊'],
                ['width', "'fill' | number", "'fill'", '填滿容器或指定像素寬度'],
                ['value', 'number | null', '—', '受控數值，空值用 null，零元用 0'],
                ['onChange', '(value: number | null) => void', '—', '每次輸入有效數字時回傳數值，清空時回傳 null'],
                ['prefix', 'string', '—', '前綴字串（如 $ NT$）'],
                ['suffix', 'string', '—', '後綴字串（如 % 元）'],
                ['precision', 'number', '—', '固定顯示的小數位數'],
                ['locale', 'string', "'en-US'", '數字格式 locale'],
                ['endAction', 'InlineActionConfig | InlineActionConfig[]', '—', '右側操作可傳一個或多個，能分別停用'],
                ['endSlot', 'ReactNode', '—', '自訂右側內容，僅編輯時顯示，優先於 endAction'],
                ['disabled', 'boolean', 'false', '未指定 mode 時，設為 true 會停用欄位'],
                ['readOnly', 'boolean', 'false', '優先順序依序為 mode、停用狀態、Field 的 view 或 readonly、readOnly'],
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
   2. 元件檢閱器
   ═══════════════════════════════════════════════════════════════════════════ */

const InspectorInner = () => {
  const [mode, setMode] = useState<ModeKey>('edit')
  const [size, setSize] = useState<SizeKey>('md')
  const [error, setError] = useState(false)
  const [hasEndAction, setHasEndAction] = useState(false)
  const [hasPrefix, setHasPrefix] = useState(true)
  const [value, setValue] = useState<number | null>(2490)

  const isEdit = mode === 'edit'
  const resolvedError = isEdit && error

  // Determine visible state for the inspect panel
  const visibleState: StateKey = mode === 'disabled' ? 'disabled' : resolvedError ? 'error' : 'default'
  const colors = TOKEN_MAP[mode][visibleState]
  const s = SIZE_SPECS[size]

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
          <SegmentedControl size="sm" aria-label="錯誤" value={resolvedError ? 'on' : 'off'} onValueChange={(v) => setError(v === 'on')}>
            <SegmentedControlItem value="off">off</SegmentedControlItem>
            <SegmentedControlItem value="on" disabled={!isEdit}>on</SegmentedControlItem>
          </SegmentedControl>
          {!isEdit && <span className="text-[11px] text-fg-muted">僅編輯時顯示</span>}
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-fg-muted w-16 shrink-0">前綴</span>
          <SegmentedControl size="sm" aria-label="前綴" value={hasPrefix ? 'on' : 'off'} onValueChange={(v) => setHasPrefix(v === 'on')}>
            <SegmentedControlItem value="off">off</SegmentedControlItem>
            <SegmentedControlItem value="on">$</SegmentedControlItem>
          </SegmentedControl>
          {isEdit && <span className="text-caption text-fg-muted">切換到檢視或唯讀模式可查看前綴</span>}
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-fg-muted w-16 shrink-0">endAction</span>
          <SegmentedControl size="sm" aria-label="endAction" value={isEdit && hasEndAction ? 'on' : 'off'} onValueChange={(v) => setHasEndAction(v === 'on')}>
            <SegmentedControlItem value="off">off</SegmentedControlItem>
            <SegmentedControlItem value="on" disabled={!isEdit}>on</SegmentedControlItem>
          </SegmentedControl>
          {!isEdit && <span className="text-[11px] text-fg-muted">僅編輯時顯示</span>}
        </div>
      </div>

      {/* Preview + Panel */}
      <div className="flex flex-wrap gap-6 items-start">
        {/* Left: preview + blueprint */}
        <div className="flex flex-col gap-5 min-w-[340px]">
          <div className="px-10 py-8 rounded-md bg-canvas border border-divider flex items-center justify-center">
            <NumberInput
              mode={mode}
              size={size}
              error={resolvedError}
              value={value}
              onChange={setValue}
              prefix={hasPrefix ? '$' : undefined}
              aria-label="價格（互動檢閱器）"
              endAction={isEdit && hasEndAction ? { icon: X, label: '清除', disabled: value === null, onClick: () => setValue(null) } : undefined}
              width={240}
            />
          </div>

          {/* Blueprint */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-4 text-[10px]">
              {[{ c: Z.pad, l: '左右內距' }, { c: Z.input, l: 'Input' }, ...(isEdit && hasEndAction ? [{ c: Z.gap, l: 'gap' }, { c: Z.action, l: 'endAction' }] : [])].map(({ c, l }) => (
                <span key={l} className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-md" style={{ background: c.bg, border: `1px dashed ${c.border}` }} />
                  <span className="font-medium" style={{ color: c.text }}>{l}</span>
                </span>
              ))}
            </div>
            <div className="flex items-center">
              <div className="flex items-center rounded-md overflow-hidden" style={{ height: 52, outline: `2px solid ${Z.dim.text}22` }}>
                <BpZone w={44} color={Z.pad} label={s.pxToken} sub={`${s.px}px`} />
                <BpZone w={isEdit && hasEndAction ? 100 : 160} color={Z.input} label={isEdit ? 'input' : 'formatted'} sub={`flex-1 · ${s.fontToken}`} />
                {isEdit && hasEndAction && (
                  <>
                    <BpZone w={32} color={Z.gap} label={s.gapToken} sub={`${s.gap}px`} />
                    <BpZone w={44} color={Z.action} label={`${s.icon}px`} sub="endAction" />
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
            <p className="text-[10px] text-fg-muted">圖中寬度為示意，預覽欄位寬 240px。</p>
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
            {resolvedError && <PropRow label="錯誤邊框"><TokenValue value="--error" /></PropRow>}
            {isEdit && (
              <PropRow label="提示文字">
                <span className="inline-flex items-center gap-2"><Swatch value="--fg-muted" size="md" /><span>--fg-muted</span></span>
              </PropRow>
            )}
          </div>

          {/* LAYOUT */}
          <div className="px-4 py-1">
            <div className="py-2 border-b border-divider"><span className="text-[10px] font-semibold text-fg-muted uppercase tracking-wider">尺寸</span></div>
            <PropRow label="高度" dot={Z.dim.text}><TkVal token={s.heightToken} value={s.height} /></PropRow>
            <PropRow label="寬度">240px</PropRow>
            <PropRow label="左右內距" dot={Z.pad.text}><TkVal token={s.pxToken} value={`${s.px}px`} /></PropRow>
            <PropRow label="元素間距" dot={Z.gap.text}><TkVal token={s.gapToken} value={`${s.gap}px`} /></PropRow>
            {isEdit && hasEndAction && (
              <PropRow label="操作圖示" dot={Z.action.text}>{s.icon}px (hover bg: {s.actionHover}px)</PropRow>
            )}
          </div>

          {/* TYPOGRAPHY */}
          <div className="px-4 py-1">
            <div className="py-2 border-b border-divider"><span className="text-[10px] font-semibold text-fg-muted uppercase tracking-wider">文字</span></div>
            <PropRow label="字級"><TkVal token={s.fontToken} value={s.font} /></PropRow>
            <PropRow label="字重"><TkVal token="font-normal" value="400" /></PropRow>
          </div>

          {/* STYLE */}
          <div className="px-4 py-1 pb-3">
            <div className="py-2 border-b border-divider"><span className="text-[10px] font-semibold text-fg-muted uppercase tracking-wider">外觀</span></div>
            <PropRow label="圓角"><TkVal token="rounded-md" value="4px" /></PropRow>
            <PropRow label="邊框"><TkVal token={isEdit ? 'border' : 'border-transparent'} value={isEdit ? '1px solid' : 'none'} /></PropRow>
            {isEdit && <PropRow label="聚焦"><TkVal token="border-primary" value="1px solid (no ring)" /></PropRow>}
          </div>
        </div>
      </div>
    </div>
  )
}

export const Inspector = {
  name: '元件檢閱器',
  render: () => (
    <ExampleSection title="元件檢閱器" description="切換尺寸和模式，再移入滑鼠或按 Tab 查看邊框變化。">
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
    <ExampleStack>
      <ExampleSection title="編輯與驗證" description="在 hover 列滑過欄位，在 focus 列聚焦，對照右側邊框色。">
        <ScrollArea aria-label="編輯與驗證對照表">
          <table className="border-collapse">
            <thead>
              <tr>
                <Th>狀態</Th>
                <Th>預覽</Th>
                <Th>背景</Th>
                <Th>文字</Th>
                <Th>邊框</Th>
              </tr>
            </thead>
            <tbody>
              {(['default', 'hover', 'focus', 'error'] as const).map((st) => {
                const c = TOKEN_MAP.edit[st]
                return (
                  <tr key={st}>
                    <Td mono>{st}</Td>
                    <Td>
                      <div className="w-[180px]">
                        <PricePreview
                          error={st === 'error'}
                          aria-label={`價格（${st} 狀態）`}
                        />
                      </div>
                    </Td>
                    <Td><span className="inline-flex items-center gap-1.5"><Swatch value={c.bg} size="sm" /><span className="font-mono text-[11px]">{c.bg}</span></span></Td>
                    <Td><span className="inline-flex items-center gap-1.5"><Swatch value={c.text} size="sm" /><span className="font-mono text-[11px]">{c.text}</span></span></Td>
                    <Td><span className="inline-flex items-center gap-1.5"><Swatch value={c.border} size="sm" /><span className="font-mono text-[11px]">{c.border}</span></span></Td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </ExampleSection>

      {/* Readonly + Disabled */}
      <ExampleSection title="唯讀與停用" description="唯讀欄位用鍵盤聚焦時邊框變色，停用欄位維持原色。">
        <ScrollArea aria-label="唯讀與停用對照表">
          <table className="border-collapse">
            <thead>
              <tr>
                <Th>模式</Th>
                <Th>預覽</Th>
                <Th>背景</Th>
                <Th>文字</Th>
                <Th>邊框</Th>
              </tr>
            </thead>
            <tbody>
              {(['readonly', 'disabled'] as ModeKey[]).map((m) => {
                const c = TOKEN_MAP[m].default
                return (
                  <tr key={m}>
                    <Td mono>{m}</Td>
                    <Td>
                      <div className="w-[180px]">
                        <NumberInput mode={m} value={2490} prefix="$" aria-label={`價格（${m} 模式）`} />
                      </div>
                    </Td>
                    <Td><span className="inline-flex items-center gap-1.5"><Swatch value={c.bg} size="sm" /><span className="font-mono text-[11px]">{c.bg}</span></span></Td>
                    <Td><span className="inline-flex items-center gap-1.5"><Swatch value={c.text} size="sm" /><span className="font-mono text-[11px]">{c.text}</span></span></Td>
                    <Td><span className="inline-flex items-center gap-1.5"><Swatch value={c.border} size="sm" /><span className="font-mono text-[11px]">{c.border}</span></span></Td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </ExampleSection>

      {/* endAction icon colors */}
      <ExampleSection title="尾端操作的圖示色彩">
        <ScrollArea aria-label="尾端操作的圖示色彩對照表">
          <table className="border-collapse">
            <thead><tr><Th>狀態</Th><Th>Icon 色</Th><Th>Hover bg</Th></tr></thead>
            <tbody>
              <tr>
                <Td mono>default</Td>
                <Td><span className="inline-flex items-center gap-1.5"><Swatch value="--fg-muted" size="sm" /><span className="font-mono text-[11px]">--fg-muted</span></span></Td>
                <Td><span className="font-mono text-[11px]">transparent</span></Td>
              </tr>
              <tr>
                <Td mono>hover</Td>
                <Td><span className="inline-flex items-center gap-1.5"><Swatch value="--fg-secondary" size="sm" /><span className="font-mono text-[11px]">--fg-secondary</span></span></Td>
                <Td><span className="inline-flex items-center gap-1.5"><Swatch value="--neutral-hover" size="sm" /><span className="font-mono text-[11px]">--neutral-hover</span></span></Td>
              </tr>
              <tr>
                <Td mono>active</Td>
                <Td><span className="inline-flex items-center gap-1.5"><Swatch value="--fg-secondary" size="sm" /><span className="font-mono text-[11px]">--fg-secondary</span></span></Td>
                <Td><span className="inline-flex items-center gap-1.5"><Swatch value="--neutral-active" size="sm" /><span className="font-mono text-[11px]">--neutral-active</span></span></Td>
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
   4. 尺寸對照表
   ═══════════════════════════════════════════════════════════════════════════ */

export const SizeMatrix = {
  name: '尺寸對照表',
  render: () => (
    <ExampleStack>
      <ExampleSection title="各尺寸的高度與內距" description="與按鈕並排時，使用相同的 size 即可對齊高度。">
        <ScrollArea aria-label="尺寸比較">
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
                { label: 'Icon (endAction)', subFn: (sp: SizeSpec) => `${sp.icon}px` },
                { label: 'Action hover bg', subFn: (sp: SizeSpec) => `${sp.actionHover}px` },
              ] as const).map((row) => (
                <tr key={row.label}>
                  <Td>{row.label}</Td>
                  {SIZES.map((sz) => {
                    const spec = SIZE_SPECS[sz]
                    const token = 'key' in row && row.key ? spec[row.key] as string : undefined
                    const sub = 'subKey' in row && row.subKey ? spec[row.subKey] as string : 'subFn' in row && row.subFn ? row.subFn(spec) : undefined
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

      {/* Visual preview — all modes × sizes */}
      <ExampleSection title="各尺寸的顯示模式">
        <ScrollArea aria-label="各尺寸的顯示模式對照表">
          <table className="border-collapse">
            <thead><tr>
              <Th>模式</Th>
              {SIZES.map((sz) => <Th key={sz}>{sz}</Th>)}
            </tr></thead>
            <tbody>
              {MODES.map((m) => (
                <tr key={m}>
                  <Td mono>{m}</Td>
                  {SIZES.map((sz) => (
                    <Td key={sz}>
                      <div className="w-[180px]">
                        <PricePreview
                          mode={m}
                          size={sz}
                          prefix="$"
                          aria-label={`價格（${m} 模式、${sz} 尺寸）`}
                        />
                      </div>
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

/* ═══════════════════════════════════════════════════════════════════════════
   5. 狀態行為
   ═══════════════════════════════════════════════════════════════════════════ */

export const StateBehavior = {
  name: '狀態行為',
  render: () => {
    const [value, setValue] = useState<number | null>(2490)
    return (
      <ExampleStack className="max-w-md">
        <ExampleSection title="編輯單價" description="試打 1. 或單獨的負號，再按 Enter。輸入時會保留原文，離開欄位或按 Enter 後顯示最後回傳的數值。">
          <NumberInput
            value={value}
            onChange={setValue}
            aria-label="單價"
            endAction={value === null ? undefined : { icon: X, label: '清除單價', onClick: () => setValue(null) }}
          />
        </ExampleSection>
        <ExampleSection title="已回傳的單價" description="清空或只輸入負號會回傳 null，顯示短橫線。輸入 0 則保留零元。無法轉成數字的文字不觸發 onChange。">
          <NumberInput mode="readonly" value={value} prefix="NT$" aria-label="已回傳的單價" />
        </ExampleSection>
        <ExampleSection title="核對空值、零元和負數" description="清空時沒有幣別或單位。零元是有效金額，負數則保留負號。">
          <DescriptionList cols={3}>
            <DescriptionItem label="尚未報價"><NumberInput mode="view" value={null} suffix=" 元" /></DescriptionItem>
            <DescriptionItem label="免費贈品"><NumberInput mode="view" value={0} suffix=" 元" /></DescriptionItem>
            <DescriptionItem label="折讓金額"><NumberInput mode="view" value={-200} suffix=" 元" /></DescriptionItem>
          </DescriptionList>
        </ExampleSection>
      </ExampleStack>
    )
  },
}

export const Accessibility = {
  name: '無障礙與鍵盤',
  render: () => (
    <TutorialList>
      <li>用 FieldLabel 或 aria-label 標明數值與單位。編輯時看不到前後綴，單位要寫在標籤裡。</li>
      <li>編輯欄位使用 <code>inputMode="decimal"</code> 提示裝置顯示小數鍵盤，沒有上下步進按鈕。</li>
      <li>按 Tab 可移入編輯和唯讀欄位，跳過純展示與停用的值。</li>
      <li>Enter、Escape 或離開欄位都會結束文字草稿。Escape 會保留已回傳的數值，無法還原編輯前的值。</li>
    </TutorialList>
  ),
}
