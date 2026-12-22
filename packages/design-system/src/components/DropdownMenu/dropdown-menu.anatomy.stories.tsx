import type { Meta } from '@storybook/react-vite'
import { useState, useEffect } from 'react'
import { Copy, Pencil, Trash2, Download, Monitor, ChevronDown, ChevronRight, Check, type LucideIcon } from 'lucide-react'
import { fn } from 'storybook/test'
import {
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuSeparator, DropdownMenuCheckboxItem,
  DropdownMenuSub, DropdownMenuSubTrigger, DropdownMenuSubContent,
} from './dropdown-menu'
import { Button } from '@/design-system/components/Button/button'
import { SegmentedControl, SegmentedControlItem } from '@/design-system/components/SegmentedControl/segmented-control'
import { BpZone, PropRow, Swatch, TkVal, TokenAnnotation } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ExampleSection, ExampleStack, StoryLink } from '@/design-system/stories-helpers/examples/tutorial-page'
import { ScrollArea, ScrollBar } from '@/design-system/components/ScrollArea/scroll-area'

const meta: Meta = {
  title: 'Design System/Components/DropdownMenu/設計規格',
  parameters: { layout: 'padded' },
}
export default meta

/* ═══════════════════════════════════════════════════════════════════════════
   Types & Data
   ═══════════════════════════════════════════════════════════════════════════ */

type ItemTypeKey = 'item' | 'checkbox' | 'subTrigger' | 'label' | 'separator'
type StateKey = 'default' | 'hover' | 'active/selected' | 'disabled'
type SizeKey = 'sm' | 'md' | 'lg'
type ColorSpec = { bg: string; text: string; border: string }

const STATES: StateKey[] = ['default', 'hover', 'active/selected', 'disabled']

const ITEM_TOKEN_MAP: Record<'item' | 'checkbox', Record<StateKey, ColorSpec>> = {
  item: {
    default:          { bg: '--surface-raised', text: '--foreground', border: 'transparent' },
    hover:            { bg: '--neutral-hover', text: '--foreground', border: 'transparent' },
    'active/selected': { bg: '--neutral-selected', text: '--foreground', border: 'transparent' },
    disabled:         { bg: '--surface-raised', text: '--fg-disabled', border: 'transparent' },
  },
  checkbox: {
    default:          { bg: '--surface-raised', text: '--foreground', border: 'transparent' },
    hover:            { bg: '--neutral-hover', text: '--foreground', border: 'transparent' },
    'active/selected': { bg: '--surface-raised', text: '--foreground', border: 'transparent' },
    disabled:         { bg: '--surface-raised', text: '--fg-disabled', border: 'transparent' },
  },
}

const DANGER_ITEM_MAP: Record<StateKey, ColorSpec> = {
  default:          { bg: '--surface-raised', text: '--error', border: 'transparent' },
  hover:            { bg: '--neutral-hover', text: '--error', border: 'transparent' },
  'active/selected': { bg: '--neutral-selected', text: '--error', border: 'transparent' },
  disabled:         { bg: '--surface-raised', text: '--fg-disabled', border: 'transparent' },
}

interface SizeSpec {
  heightToken: string; height: string
  paddingFormula: string
  fontToken: string; font: string
  lineHeight: string
  icon: number
  checkboxSize: string
}

const SIZE_SPECS: Record<SizeKey, SizeSpec> = {
  sm: { heightToken: '--field-height-sm', height: '28px', paddingFormula: '(field-height-sm − 一行文字高度) / 2', fontToken: 'text-body', font: '14px', lineHeight: 'leading-compact (1.3)', icon: 16, checkboxSize: 'sm (16px)' },
  md: { heightToken: '--field-height-md', height: '32px', paddingFormula: '(field-height-md − 一行文字高度) / 2', fontToken: 'text-body', font: '14px', lineHeight: 'leading-compact (1.3)', icon: 16, checkboxSize: 'md (16px)' },
  lg: { heightToken: '--field-height-lg', height: '36px', paddingFormula: '(field-height-lg − 一行文字高度) / 2', fontToken: 'text-body-lg', font: '16px', lineHeight: 'leading-compact (1.3)', icon: 20, checkboxSize: 'lg (20px)' },
}

const ITEM_TYPE_DESC: Record<ItemTypeKey, string> = {
  item: '執行一次性動作（複製、刪除），選完即關。selected=true 時作為單選項目（bg-neutral-selected）',
  checkbox: '切換開關狀態（顯示/隱藏），選單保持開啟',
  subTrigger: '展開下一層選單，自動附加 ChevronRight',
  label: '群組標題，不可互動',
  separator: '視覺分隔線，my-2 h-px',
}

/* ═══════════════════════════════════════════════════════════════════════════
   Shared UI Components

   區段標題 / 說明走共用 ExampleSection(標題 ↔ 說明 2px、標題區 → 內容 loose 跟密度;2026-10-28 A4,
   之前本檔自帶 H3 / Desc,標題 ↔ 說明 4px、標題區 → 內容寫死 12 / 16)。Th / Td 是本檔表格的列樣式,留在本檔。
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
   1. 元件總覽
   ═══════════════════════════════════════════════════════════════════════════ */

export const Overview = {
  name: '元件總覽',
  render: () => (
    <div className="flex flex-col gap-8">
      {/* Anatomy — Trigger -> Content -> Items */}
      <ExampleSection title="按鈕、浮層與選項" description="Trigger 開啟 Content。所有選項沿用浮層的尺寸，選單列由 MenuItem 排版。">
        <div className="flex gap-8 items-start">
          {/* Trigger -> Content flow */}
          <div className="flex flex-col gap-3">
            <span className="text-[11px] text-fg-muted font-medium">觸發流程</span>
            <div className="flex items-center gap-3">
              <div className="border-2 border-dashed border-primary/30 rounded-md px-3 py-2">
                <span className="rounded px-2 py-1 text-[11px] font-mono border border-dashed"
                  style={{ borderColor: 'var(--info)', backgroundColor: 'var(--info-subtle)', color: 'var(--info)' }}>Trigger</span>
              </div>
              <span className="text-fg-muted text-caption">→</span>
              <div className="border-2 border-dashed border-primary/30 rounded-md px-3 py-2 flex flex-col gap-1">
                <span className="text-[10px] font-mono text-fg-muted mb-1">Content (size={'{sm|md|lg}'})</span>
                {[
                  { name: 'Item', color: 'success' },
                  { name: 'CheckboxItem', color: 'warning' },
                  { name: 'SubTrigger', color: 'info' },
                  { name: 'Label', color: 'neutral' as const },
                  { name: 'Separator', color: 'neutral' as const },
                ].map((s) => (
                  <span key={s.name} className="rounded px-2 py-0.5 text-[11px] font-mono border border-dashed"
                    style={{
                      borderColor: s.color === 'neutral' ? 'var(--border)' : `var(--${s.color})`,
                      backgroundColor: s.color === 'neutral' ? 'var(--neutral-hover)' : `var(--${s.color}-subtle)`,
                      color: s.color === 'neutral' ? 'var(--fg-muted)' : `var(--${s.color})`,
                    }}>{s.name}</span>
                ))}
              </div>
            </div>
          </div>
          {/* Item layout */}
          <div className="flex flex-col gap-3">
            <span className="text-[11px] text-fg-muted font-medium">Item 佈局（via MenuItem）</span>
            <div className="border-2 border-dashed border-primary/30 rounded-md px-3 py-2 flex items-center gap-2">
              {[
                { name: 'prefix', color: 'info' },
                { name: 'label', color: 'success' },
                { name: 'suffix', color: 'warning' },
              ].map((s) => (
                <span key={s.name} className="rounded px-2 py-1 text-[11px] font-mono border border-dashed"
                  style={{ borderColor: `var(--${s.color})`, backgroundColor: `var(--${s.color}-subtle)`, color: `var(--${s.color})` }}>{s.name}</span>
              ))}
            </div>
            <div className="text-[10px] text-fg-muted font-mono flex flex-col gap-0.5">
              <span>prefix: startIcon (一行文字高度) or Checkbox</span>
              <span>label: flex-1, text content + description</span>
              <span>suffix: tag / badge / endIcon / shortcut (一行文字高度 ml-auto)</span>
            </div>
          </div>
        </div>
      </ExampleSection>

      {/* Item types */}
      <ExampleSection title="Item 類型一覽">
        <div className="flex flex-col gap-2">
          {(Object.keys(ITEM_TYPE_DESC) as ItemTypeKey[]).map((t) => (
            <div key={t} className="flex items-center gap-4">
              <span className="w-28 shrink-0 font-mono text-caption font-medium">{t}</span>
              <span className="text-caption text-fg-secondary">{ITEM_TYPE_DESC[t]}</span>
            </div>
          ))}
        </div>
      </ExampleSection>

      {/* Props */}
      <ExampleSection title="Props">
        <ScrollArea>
          <table className="text-caption border-collapse">
            <thead><tr><Th>元件</Th><Th>Prop</Th><Th>Type</Th><Th>Default</Th><Th>說明</Th></tr></thead>
            <tbody>
              {[
                ['Content', 'size', "'sm'|'md'|'lg'", "'md'", '統一設定選單項目的尺寸'],
                ['Content', 'sideOffset', 'number', '8', '浮層與觸發元件的間距 (px)'],
                ['Content', 'align', "'start'|'center'|'end'", "'start'", '浮層對齊方式'],
                ['Content', 'minWidth', 'number', 'max(180px, trigger-width)', '只能提高下限，至少與觸發按鈕等寬'],
                ['Content', 'maxHeight', 'number | string', '—', '上限取指定高度和可用高度的較小值。超出時捲動'],
                ['Item', 'startIcon', 'LucideIcon', '—', '前置圖示，預設與名稱同色'],
                ['Item', 'startIconClassName', 'string', '—', '調整圖示樣式，例如狀態色'],
                ['Item', 'avatar', 'AvatarData', '—', '人員頭像，與 startIcon、startContent 三選一'],
                ['Item', 'startContent', 'ReactNode', '—', '自訂前綴，例如工作類型徽章'],
                ['Item', 'description', 'ReactNode', '—', '名稱下方的說明'],
                ['Item', 'labelEndContent', 'ReactNode', '—', '緊接名稱'],
                ['Item', 'tag', 'ReactNode', '—', '第一行行尾的標記'],
                ['Item', 'badge', 'ReactNode', '—', '第一行行尾的計數，排在 tag 右側'],
                ['Item', 'descriptionLineEndContent', 'ReactNode', '—', '說明首行的行尾'],
                ['Item', 'endIcon', 'LucideIcon', '—', '列尾圖示（fg-muted）'],
                ['Item', 'shortcut', 'string', '—', '列尾快捷鍵提示，按鍵行為由應用程式處理'],
                ['Item', 'disabledReason', 'string', '—', '滑過或用方向鍵移到停用項目時顯示原因'],
                ['Item', 'selected', 'boolean', '—', '單選選中（bg-neutral-selected）'],
                ['SubTrigger', 'startIcon', 'LucideIcon', '—', '左側 icon'],
                ['SubTrigger', 'value', 'string', '—', '子選單目前狀態文字（如 "深色"）'],
                ['SubTrigger', 'badge', 'ReactNode', '—', '子選單狀態 badge'],
                ['CheckboxItem', 'indicator', "'checkbox' | 'switch'", "'checkbox'", '前置勾選框或列尾開關'],
                ['CheckboxItem', 'checked', "boolean | 'indeterminate'", '—', '開關只接受 true 或 false'],
                ['CheckboxItem', 'checkboxColor', 'MenuItemProps["checkboxColor"]', '—', '只用於勾選框，例如行事曆顏色圖例'],
                ['CheckboxItem', 'startIcon', 'LucideIcon', '—', '左側 icon'],
                ['CheckboxItem', 'description', 'ReactNode', '—', '次要說明文字'],
              ].map(([comp, p, t, d, desc], i) => (
                <tr key={i}><Td>{comp}</Td><Td mono>{p}</Td><Td mono>{t}</Td><Td mono>{d}</Td><Td>{desc}</Td></tr>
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

const Z = {
  pad:    { bg: 'rgba(194,225,154,0.6)', border: 'rgba(139,179,91,0.9)', text: '#5a7a2e' },
  icon:   { bg: 'rgba(166,208,245,0.6)', border: 'rgba(80,145,210,0.9)', text: '#2d6a9f' },
  gap:    { bg: 'rgba(253,218,158,0.6)', border: 'rgba(218,165,60,0.9)', text: '#8a6010' },
  label:  { bg: 'rgba(199,178,230,0.6)', border: 'rgba(138,103,190,0.9)', text: '#6035a8' },
  suffix: { bg: 'rgba(230,178,199,0.6)', border: 'rgba(190,103,138,0.9)', text: '#a83560' },
  dim:    { text: '#d04040' },
}

type ItemMode = 'item' | 'checkbox' | 'subTrigger'

const InspectorInner = () => {
  const [size, setSize] = useState<SizeKey>('md')
  const [itemMode, setItemMode] = useState<ItemMode>('item')
  const [danger, setDanger] = useState(false)
  const [state, setState] = useState<StateKey>('default')

  const canDanger = itemMode === 'item'
  useEffect(() => { if (!canDanger) setDanger(false) }, [canDanger])
  const hasDanger = danger && canDanger

  const s = SIZE_SPECS[size]

  // Checkbox active/selected: bg stays --surface-raised (no bg change), checkbox shows checked
  // Item active/selected: bg-neutral-selected
  const colors = hasDanger
    ? DANGER_ITEM_MAP[state]
    : ITEM_TOKEN_MAP[itemMode === 'subTrigger' ? 'item' : itemMode][state]

  // Whether the checkbox is visually checked in the preview
  const isCheckboxChecked = itemMode === 'checkbox' && state === 'active/selected'

  // Suffix gap info
  const suffixGapToken = itemMode === 'subTrigger' ? 'gap-1' : 'gap-2'
  const suffixGapPx = itemMode === 'subTrigger' ? '4px' : '8px'
  const suffixContent = itemMode === 'subTrigger' ? 'value + ChevronRight' : 'badge + endIcon'

  return (
    <div className="flex flex-col gap-6">
      {/* Controls — 互斥切換消費 SegmentedControl(segmented-control.spec.md「何時用」2–5 個互斥選項;
          取代手刻 Tab:它靜止借 neutral-hover、hover 借 neutral-active,是 color.spec.md 成對 token 的錯配) */}
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-fg-muted w-16 shrink-0">Size</span>
          <SegmentedControl size="sm" aria-label="Size" value={size} onValueChange={(v) => setSize(v as SizeKey)}>
            {(['sm', 'md', 'lg'] as const).map((sz) => <SegmentedControlItem key={sz} value={sz}>{sz}</SegmentedControlItem>)}
          </SegmentedControl>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-fg-muted w-16 shrink-0">Item</span>
          <SegmentedControl size="sm" aria-label="Item" value={itemMode} onValueChange={(v) => setItemMode(v as ItemMode)}>
            {(['item', 'checkbox', 'subTrigger'] as const).map((m) => <SegmentedControlItem key={m} value={m}>{m}</SegmentedControlItem>)}
          </SegmentedControl>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-fg-muted w-16 shrink-0">Danger</span>
          {/* 停用項用元件自身 disabled(segmented-control.spec.md「disabled」);停用項不得是當前值 → value 取 hasDanger */}
          <SegmentedControl size="sm" aria-label="Danger" value={hasDanger ? 'on' : 'off'} onValueChange={(v) => setDanger(v === 'on')}>
            <SegmentedControlItem value="off">off</SegmentedControlItem>
            <SegmentedControlItem value="on" disabled={!canDanger}>on</SegmentedControlItem>
          </SegmentedControl>
          {!canDanger && <span className="text-[11px] text-fg-muted">僅限 Item</span>}
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-fg-muted w-16 shrink-0">State</span>
          <SegmentedControl size="sm" aria-label="State" value={state} onValueChange={(v) => setState(v as StateKey)}>
            {STATES.map((st) => <SegmentedControlItem key={st} value={st}>{st}</SegmentedControlItem>)}
          </SegmentedControl>
        </div>
      </div>

      {/* Preview + Panel */}
      <div className="flex gap-6 items-start">
        {/* Left: preview + blueprint */}
        <div className="flex flex-col gap-5 min-w-[380px]">
          {/* Live preview (static rendering — no Radix context needed) */}
          <div className="px-10 py-6 rounded-md bg-canvas border border-divider">
            <div className="rounded-lg border border-border bg-surface-raised py-2" style={{ boxShadow: 'var(--elevation-200)', minWidth: 220 }}>
              {itemMode === 'item' && (
                <>
                  <ItemPreview size={size} danger={hasDanger} state={state} icon={Copy} label="複製" shortcut="⌘C" />
                  <ItemPreview size={size} danger={false} state="default" icon={Pencil} label="編輯" shortcut="⌘E" />
                  {hasDanger && (
                    <>
                      <div className="my-2 h-px bg-divider" />
                      <ItemPreview size={size} danger state={state} icon={Trash2} label="刪除" shortcut="⌘⌫" />
                    </>
                  )}
                </>
              )}
              {itemMode === 'checkbox' && (
                <>
                  <CheckboxPreview size={size} label="狀態" checked={isCheckboxChecked || true} state={state} />
                  <CheckboxPreview size={size} label="最近活動" checked={false} state="default" />
                </>
              )}
              {itemMode === 'subTrigger' && (
                <SubTriggerPreview size={size} state={state} icon={Monitor} label="主題" triggerValue="深色" />
              )}
            </div>
          </div>

          {/* Blueprint */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-4 text-[10px]">
              {[
                { c: Z.pad, l: '左右內距' },
                ...(itemMode === 'checkbox' ? [{ c: Z.icon, l: 'Checkbox' }] : [{ c: Z.icon, l: 'Icon' }]),
                { c: Z.gap, l: 'Gap' },
                { c: Z.label, l: 'Label' },
                ...(itemMode !== 'checkbox' ? [{ c: Z.suffix, l: 'Suffix' }] : []),
              ].map(({ c, l }) => (
                <span key={l} className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-md" style={{ background: c.bg, border: `1px dashed ${c.border}` }} />
                  <span className="font-medium" style={{ color: c.text }}>{l}</span>
                </span>
              ))}
            </div>
            <div className="flex items-center">
              <div className="flex items-center rounded-md overflow-hidden" style={{ height: 52, outline: `2px solid ${Z.dim.text}22` }}>
                <BpZone w={44} color={Z.pad} label="px-3" sub="12px" />
                <BpZone w={44} color={Z.icon} label={`${s.icon}px`} sub={itemMode === 'checkbox' ? 'checkbox' : 'icon'} />
                <BpZone w={32} color={Z.gap} label="gap-2" sub="8px" />
                <BpZone w={56} color={Z.label} label="Label" sub={s.fontToken} />
                {itemMode !== 'checkbox' && (
                  <>
                    <BpZone w={24} color={Z.gap} label="auto" sub="ml-auto" />
                    <BpZone w={56} color={Z.suffix} label={suffixGapToken} sub={`${suffixGapPx} ${suffixContent}`} />
                  </>
                )}
                <BpZone w={44} color={Z.pad} label="px-3" sub="12px" />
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
            <p className="text-[10px] text-fg-muted">
              py = (field-height − 一行文字高度) / 2 — 單行時總高度等於同 size 的 Button / Input
            </p>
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
            {hasDanger && <PropRow label="Danger"><span className="text-[11px] text-error">prefix icon + label both --error</span></PropRow>}
            {isCheckboxChecked && <PropRow label="Checkbox"><span className="text-[11px] text-primary">checked — bg-primary border-primary</span></PropRow>}
          </div>

          {/* LAYOUT */}
          <div className="px-4 py-1">
            <div className="py-2 border-b border-divider"><span className="text-[10px] font-semibold text-fg-muted uppercase tracking-wider">Layout</span></div>
            <PropRow label="Item 高度" dot={Z.dim.text}><TkVal token={s.heightToken} value={`${s.height} (single-line)`} /></PropRow>
            <PropRow label="Padding-y"><TkVal token={`calc((${s.heightToken} − 一行文字高度) / 2)`} /></PropRow>
            <PropRow label="Padding-x" dot={Z.pad.text}><TkVal token="px-3" value="12px" /></PropRow>
            <PropRow label="Gap" dot={Z.gap.text}><TkVal token="gap-2" value="8px" /></PropRow>
            <PropRow label="Icon" dot={Z.icon.text}>{s.icon}px</PropRow>
            {itemMode !== 'checkbox' && (
              <PropRow label="Suffix Gap" dot={Z.suffix.text}><TkVal token={suffixGapToken} value={`${suffixGapPx} — ${suffixContent}`} /></PropRow>
            )}
            <PropRow label="Prefix 對齊"><TkVal token="一行文字高度" value="items-center" /></PropRow>
          </div>

          {/* TYPOGRAPHY */}
          <div className="px-4 py-1">
            <div className="py-2 border-b border-divider"><span className="text-[10px] font-semibold text-fg-muted uppercase tracking-wider">Typography</span></div>
            <PropRow label="Font"><TkVal token={s.fontToken} value={s.font} /></PropRow>
            <PropRow label="Line-h"><TkVal token="leading-compact" value="1.3" /></PropRow>
            <PropRow label="Shortcut"><TkVal token="text-caption" value="12px" /></PropRow>
          </div>

          {/* STYLE — floating layer */}
          <div className="px-4 py-1 pb-3">
            <div className="py-2 border-b border-divider"><span className="text-[10px] font-semibold text-fg-muted uppercase tracking-wider">Floating Layer</span></div>
            <PropRow label="Background"><TokenValue value="--surface-raised" /></PropRow>
            <PropRow label="Shadow"><TkVal token="--elevation-200" /></PropRow>
            <PropRow label="Radius"><TkVal token="rounded-lg" value="8px" /></PropRow>
            <PropRow label="Border"><TkVal token="border border-border" value="1px solid" /></PropRow>
            <PropRow label="Offset"><TkVal token="sideOffset" value="8px" /></PropRow>
            <PropRow label="Padding-y"><TkVal token="py-2" value="8px" /></PropRow>
            <PropRow label="Min Width"><TkVal token="max(180px, trigger-width)" /></PropRow>
          </div>
        </div>
      </div>
    </div>
  )
}

/** Static item preview for inspector (not interactive) */
const ItemPreview = ({ size, danger, state, icon: Icon, label, shortcut }: {
  size: SizeKey; danger: boolean; state: StateKey; icon: LucideIcon; label: string; shortcut?: string
}) => {
  const iconPx = SIZE_SPECS[size].icon
  const bgClass = state === 'hover' ? 'bg-neutral-hover' : state === 'active/selected' ? 'bg-neutral-selected' : ''
  const textClass = danger ? 'text-error' : state === 'disabled' ? 'text-fg-disabled' : ''
  const fontClass = size === 'lg' ? 'text-body-lg' : 'text-body'
  return (
    // aria-disabled:靜態預覽畫的是「停用中的項目」,明告 inactive 才不會被 axe 當一般文字誤報 color-contrast(2026-09-29,待辦總帳 OE21;三個 Preview 同修)
    <div className={`flex items-start gap-2 px-3 ${fontClass} leading-compact ${bgClass} ${textClass}`}
      aria-disabled={state === 'disabled' || undefined}
      style={{ paddingTop: `calc((var(--field-height-${size}) - 1lh) / 2)`, paddingBottom: `calc((var(--field-height-${size}) - 1lh) / 2)` }}>
      <div className="line-slot shrink-0"><Icon size={iconPx} /></div>
      <span>{label}</span>
      {/* 後綴槽的 1lh 要用**列的字級**算(同 menu-item.tsx 的後綴槽:槽在列字級裡、caption 字放在槽內)。2026-10-27 前 text-caption 寫在槽上,
          1lh 變成 caption 的行高,⌘C / ⌘E 比標籤第一行中線高 1.3px(側欄群組動作「+」偏上的同族掃描,scripts/gates/browser/row-suffix-first-line-invariant.mjs) */}
      {shortcut && <span className="line-slot ml-auto shrink-0 gap-2"><span className="text-caption text-fg-muted">{shortcut}</span></span>}
    </div>
  )
}

/** Static subTrigger preview — suffix uses gap-1, shows value + ChevronRight */
const SubTriggerPreview = ({ size, state, icon: Icon, label, triggerValue }: {
  size: SizeKey; state: StateKey; icon: LucideIcon; label: string; triggerValue?: string
}) => {
  const iconPx = SIZE_SPECS[size].icon
  const bgClass = state === 'hover' || state === 'active/selected' ? 'bg-neutral-hover' : ''
  const textClass = state === 'disabled' ? 'text-fg-disabled' : ''
  const fontClass = size === 'lg' ? 'text-body-lg' : 'text-body'
  return (
    <div className={`flex items-start gap-2 px-3 ${fontClass} leading-compact ${bgClass} ${textClass}`}
      aria-disabled={state === 'disabled' || undefined}
      style={{ paddingTop: `calc((var(--field-height-${size}) - 1lh) / 2)`, paddingBottom: `calc((var(--field-height-${size}) - 1lh) / 2)` }}>
      <div className="line-slot shrink-0"><Icon size={iconPx} /></div>
      <span>{label}</span>
      <div className="line-slot gap-1 ml-auto shrink-0">
        {triggerValue && <span className="text-fg-muted">{triggerValue}</span>}
        <ChevronRight size={iconPx} className="text-fg-muted" />
      </div>
    </div>
  )
}

const CheckboxPreview = ({ size, label, checked, state }: {
  size: SizeKey; label: string; checked: boolean; state: StateKey
}) => {
  // Checkbox active/selected: show checkbox as checked, no bg change
  const isCheckedVisual = state === 'active/selected' ? true : checked
  const bgClass = state === 'hover' ? 'bg-neutral-hover' : ''
  const textClass = state === 'disabled' ? 'text-fg-disabled' : ''
  const fontClass = size === 'lg' ? 'text-body-lg' : 'text-body'
  const checkboxPx = SIZE_SPECS[size].icon
  return (
    <div className={`flex items-start gap-2 px-3 ${fontClass} leading-compact ${bgClass} ${textClass}`}
      aria-disabled={state === 'disabled' || undefined}
      style={{ paddingTop: `calc((var(--field-height-${size}) - 1lh) / 2)`, paddingBottom: `calc((var(--field-height-${size}) - 1lh) / 2)` }}>
      <div className="line-slot shrink-0">
        <div className={`rounded border flex items-center justify-center shrink-0 ${isCheckedVisual ? 'bg-primary border-primary' : 'border-border'}`}
          style={{ width: checkboxPx, height: checkboxPx }}>
          {isCheckedVisual && <Check size={checkboxPx * 0.65} className="text-white" strokeWidth={3} />}
        </div>
      </div>
      <span>{label}</span>
    </div>
  )
}

export const Inspector = {
  name: '元件檢閱器',
  render: () => (
    <ExampleSection title="元件檢閱器" description="切換尺寸與項目類型，查看對應的 token。上下內距各為欄位高度減去一行文字高度後的一半。">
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
    <div className="flex flex-col gap-8">
      <ExampleStack>
        <ExampleSection title="選項的狀態色彩" description="對照各種選項的背景和文字色。切換深色模式時，色塊會一起更新。" />
    {/* Item / Checkbox */}
    <ScrollArea>
      <table className="border-collapse">
        <thead><tr><Th>Item 類型</Th>{STATES.map((st) => <Th key={st}>{st}</Th>)}</tr></thead>
        <tbody>
          {(['item', 'checkbox'] as const).map((type) => (
            <tr key={type}>
              <td className="p-3 border-b border-divider font-mono text-caption font-medium align-top">{type}</td>
              {STATES.map((st) => {
                const isCheckboxSelected = type === 'checkbox' && st === 'active/selected'
                return (
                  <td key={st} className="p-3 border-b border-divider align-top min-w-[160px]">
                    {/* aria-disabled:disabled 那一格畫的是停用中的項目,明告 inactive 才不會被 axe 當一般文字誤報 color-contrast(2026-09-29,待辦總帳 OE21) */}
                    <div className="rounded px-3 py-1.5 text-body leading-compact border border-border flex items-center gap-2"
                      aria-disabled={st === 'disabled' || undefined}
                      style={{
                        backgroundColor: `var(${ITEM_TOKEN_MAP[type][st].bg})`,
                        color: `var(${ITEM_TOKEN_MAP[type][st].text})`,
                      }}>
                      {type === 'checkbox' && (
                        <div className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                          isCheckboxSelected ? 'bg-primary border-primary' : 'border-border'
                        }`}>
                          {isCheckboxSelected && <Check size={10} className="text-white" strokeWidth={3} />}
                        </div>
                      )}
                      {st === 'active/selected' ? (type === 'checkbox' ? 'checked' : 'selected') : type}
                    </div>
                    <TokenAnnotation colors={ITEM_TOKEN_MAP[type][st]} />
                    {isCheckboxSelected && (
                      <div className="flex items-center gap-1 mt-1 text-[10px]">
                        <span className="w-3 h-3 rounded-md shrink-0 bg-primary border border-black/10" />
                        <span className="text-fg-muted">checkbox: bg-primary</span>
                      </div>
                    )}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <ScrollBar orientation="horizontal" />
    </ScrollArea>

    {/* Danger */}
    <ExampleSection title="danger item (text-error)">
      <ScrollArea>
        <table className="border-collapse">
          <thead><tr><Th>Item 類型</Th>{STATES.map((st) => <Th key={st}>{st}</Th>)}</tr></thead>
          <tbody>
            <tr>
              <td className="p-3 border-b border-divider font-mono text-caption font-medium align-top">item + danger</td>
              {STATES.map((st) => (
                <td key={st} className="p-3 border-b border-divider align-top min-w-[160px]">
                  <div className="rounded px-3 py-1.5 text-body leading-compact border border-border flex items-center gap-2"
                    aria-disabled={st === 'disabled' || undefined}
                    style={{
                      backgroundColor: `var(${DANGER_ITEM_MAP[st].bg})`,
                      color: `var(${DANGER_ITEM_MAP[st].text})`,
                    }}>
                    <Trash2 size={16} />
                    刪除
                  </div>
                  <TokenAnnotation colors={DANGER_ITEM_MAP[st]} />
                </td>
              ))}
            </tr>
          </tbody>
        </table>
        <ScrollBar orientation="horizontal" />
      </ScrollArea>
    </ExampleSection>
      </ExampleStack>

      {/* Icon color rules */}
      <ExampleSection title="Icon 色彩原則">
        <ScrollArea>
          <table className="text-caption border-collapse">
            <thead><tr><Th>Icon 角色</Th><Th>顏色 Token</Th><Th>範例</Th></tr></thead>
            <tbody>
              {[
                ['prefix icon (content)', '--foreground', 'Mail, Settings, Copy — follows label color'],
                ['prefix icon (danger)', '--error', 'Trash2 — follows label text-error'],
                ['suffix icon (direction)', '--fg-muted', 'ChevronRight, ExternalLink — via endIcon prop'],
                ['suffix value text', '--fg-muted', '"深色", "已啟用"'],
                ['shortcut text', '--fg-muted', '⌘C, ⌘E — via shortcut prop'],
                ['prefix icon / label (disabled)', '--fg-disabled', 'startIcon 與 label 同步切 disabled'],
                ['suffix icon / shortcut (disabled)', '--fg-muted', '整列套 opacity-disabled 減淡,不換成 fg-disabled'],
              ].map(([role, token, ex], i) => (
                <tr key={i}>
                  <Td>{role}</Td>
                  <Td mono><span className="inline-flex items-center gap-1.5"><Swatch value={token} size="sm" />{token}</span></Td>
                  <Td>{ex}</Td>
                </tr>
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
   4. 尺寸對照表
   ═══════════════════════════════════════════════════════════════════════════ */

const SIZES: SizeKey[] = ['sm', 'md', 'lg']

// @overlay-open-skip: 規格表頁,各尺寸的選單按了才開;選單打開的樣子由 dropdown-menu.stories.tsx 的 OpenSnapshot(defaultOpen)負責,三個同時打開會互相蓋住也蓋住表
export const SizeMatrix = {
  name: '尺寸對照表',
  render: () => (
    <ExampleStack>
      <ExampleSection title="尺寸與間距" description="Content 的 size 統一控制選項尺寸，列高隨密度調整。" />
    {/* Token comparison table */}
    <ScrollArea>
      <table className="border-collapse text-caption">
        <thead><tr>
          <Th>屬性</Th>
          {SIZES.map((sz) => <Th key={sz}>{sz}{sz === 'md' ? '（預設）' : ''}</Th>)}
        </tr></thead>
        <tbody>
          {[
            { label: 'Item 高度 (single-line)', key: 'heightToken' as const, sub: 'height' as const },
            { label: 'Padding-y', key: 'paddingFormula' as const, sub: undefined },
            { label: 'Label 字體', key: 'fontToken' as const, subFn: (sp: SizeSpec) => sp.font },
            { label: '行高', key: 'lineHeight' as const, sub: undefined },
            { label: 'Icon', key: undefined, subFn: (sp: SizeSpec) => `${sp.icon}px` },
            { label: 'Checkbox 控件', key: 'checkboxSize' as const, sub: undefined },
          ].map((row) => (
            <tr key={row.label}>
              <Td>{row.label}</Td>
              {SIZES.map((sz) => {
                const spec = SIZE_SPECS[sz]
                const token = row.key ? spec[row.key] as string : undefined
                const sub = row.sub ? spec[row.sub] as string : row.subFn?.(spec)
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

    {/* Floating layer shared specs */}
    <ExampleSection title="浮層規格（所有 size 共用）">
      <ScrollArea>
        <table className="text-caption border-collapse">
          <thead><tr><Th>屬性</Th><Th>Token</Th><Th>值</Th></tr></thead>
          <tbody>
            {[
              ['背景', 'bg-surface-raised', '不透明，避免底層透出'],
              ['陰影', '--elevation-200', 'elevation level 2'],
              ['圓角', 'rounded-lg', '8px'],
              ['邊框', 'border border-border', '1px solid'],
              ['距離觸發器', 'sideOffset', '8px'],
              ['容器內距', 'py-2', '8px (top + bottom)'],
              ['最小寬度', 'max(180px, trigger-width)', 'follows trigger'],
              ['分隔線', 'my-2 h-px bg-divider', 'separator'],
            ].map(([attr, token, val], i) => (
              <tr key={i}><Td>{attr}</Td><Td mono>{token}</Td><Td>{val}</Td></tr>
            ))}
          </tbody>
        </table>
        <ScrollBar orientation="horizontal" />
      </ScrollArea>
    </ExampleSection>

    {/* Visual preview: all sizes side by side */}
    <ExampleSection title="預覽">
      <div className="flex gap-6 items-start">
        {SIZES.map((sz) => (
          <div key={sz} className="flex flex-col gap-2 items-start">
            <span className="text-[11px] text-fg-muted font-medium font-mono">{sz}</span>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="tertiary" size={sz} endIcon={ChevronDown}>操作</Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent size={sz}>
                <DropdownMenuItem startIcon={Copy}>
                  複製
                </DropdownMenuItem>
                <DropdownMenuItem startIcon={Pencil}>
                  編輯
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem startIcon={Trash2} className="text-error">
                  刪除
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        ))}
      </div>
    </ExampleSection>
    </ExampleStack>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   5. 狀態行為 — Overlay Open/Close + Submenu + Checkbox Toggle
   ═══════════════════════════════════════════════════════════════════════════ */

// Visual simulator of animation state frames
const AnimationFrame = ({
  label,
  state,
  desc,
}: {
  label: string
  state: 'closed' | 'opening' | 'open' | 'closing'
  desc: string
}) => {
  const opacity = state === 'closed' ? 0 : state === 'open' ? 1 : state === 'opening' ? 0.6 : 0.3
  const scale = state === 'closed' ? 0.95 : state === 'open' ? 1 : state === 'opening' ? 0.98 : 0.97
  const translate = state === 'closed' ? -8 : state === 'open' ? 0 : state === 'opening' ? -3 : -5
  return (
    <div className="flex flex-col gap-1.5 items-start">
      <span className="text-[10px] text-fg-muted font-mono">{label}</span>
      <div className="w-[180px] h-[140px] relative bg-canvas rounded-md border border-divider">
        {/* 觸發鈕用元件總覽「觸發流程」同一種虛線標籤畫(這是示意圖,不是可以按的按鈕) */}
        <span className="absolute top-3 left-3 rounded px-2 py-1 text-[11px] font-mono border border-dashed"
          style={{ borderColor: 'var(--info)', backgroundColor: 'var(--info-subtle)', color: 'var(--info)' }}>Trigger</span>
        <div
          className="absolute bg-surface-raised border border-border rounded-lg shadow-[var(--elevation-200)] text-caption"
          style={{
            top: 48,
            left: 12,
            width: 140,
            opacity,
            transform: `scale(${scale}) translateY(${translate}px)`,
            transformOrigin: 'top left',
            transition: 'none',
          }}
        >
          {/* 跟真的選單一樣:項目之間不畫線、字是 foreground(dropdown-menu.spec.md「DropdownMenuGroup 的自動分隔」:線只在群組之間) */}
          <div className="px-3 py-1.5 text-foreground">複製</div>
          <div className="px-3 py-1.5 text-foreground">編輯</div>
          <div className="px-3 py-1.5 text-error">刪除</div>
        </div>
      </div>
      <span className="text-[10px] text-fg-secondary">{desc}</span>
    </div>
  )
}

// @overlay-open-skip: 教的是開啟與收起、子選單展開、連續勾選,要從關著開始操作;選單打開的樣子由 dropdown-menu.stories.tsx 的 OpenSnapshot(defaultOpen)負責
const StateBehaviorInner = () => {
  const [showBudget, setShowBudget] = useState(true)
  const [showSpent, setShowSpent] = useState(false)
  const [showOwner, setShowOwner] = useState(true)

  return (
    <ExampleStack>
      <ExampleSection
      title="狀態行為"
      description={<>查看浮層開關、子選單和連續勾選。各選項的狀態顏色見<StoryLink kind="Design System/Components/DropdownMenu/設計規格" name="色彩對照表">色彩對照表</StoryLink>。</>} />

    {/* Overlay open/close animation */}
    <ExampleSection title="開啟與收起" description={<>開啟時淡入，從 95% 放大至原尺寸，依方向滑入 8 px。收起時淡出並縮至 95%。兩者都用 <code>--motion-duration-overlay</code>（150 ms），縮放原點為 <code>--radix-dropdown-menu-content-transform-origin</code>。</>}>
      <div className="flex gap-6 pt-2">
        <AnimationFrame label='data-state="closed"' state="closed" desc="透明度 0，縮放 95%" />
        <AnimationFrame label="opening" state="opening" desc="淡入並滑入" />
        <AnimationFrame label='data-state="open"' state="open" desc="透明度 1，縮放 100%" />
        <AnimationFrame label="closing" state="closing" desc="淡出並縮小" />
      </div>
    </ExampleSection>

    {/* Submenu expansion */}
    <ExampleSection title="展開子選單" description="滑過子選單入口約 100 ms 後展開。上一層保持開啟，右箭頭標示還有下一層。">
      <div className="flex gap-6 items-start">
        <div className="flex items-center justify-center px-6 py-8 rounded-md bg-canvas border border-divider min-w-[280px]">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="tertiary" size="sm" endIcon={ChevronDown}>檔案操作</Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              {/* 選了就做:範例在 Storybook「Actions」面板記一筆 */}
              <DropdownMenuItem startIcon={Copy} onSelect={fn().mockName('複製連結')}>複製連結</DropdownMenuItem>
              <DropdownMenuSub>
                <DropdownMenuSubTrigger startIcon={Download}>匯出為</DropdownMenuSubTrigger>
                <DropdownMenuSubContent>
                  <DropdownMenuItem onSelect={fn().mockName('匯出 PDF')}>PDF</DropdownMenuItem>
                  <DropdownMenuItem onSelect={fn().mockName('匯出 Excel')}>Excel (.xlsx)</DropdownMenuItem>
                  <DropdownMenuItem onSelect={fn().mockName('匯出 CSV')}>CSV</DropdownMenuItem>
                </DropdownMenuSubContent>
              </DropdownMenuSub>
              <DropdownMenuSeparator />
              <DropdownMenuItem startIcon={Trash2} className="text-error" onSelect={fn().mockName('刪除檔案')}>刪除</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        <div className="flex flex-col gap-2 text-[11px] text-fg-muted max-w-[280px]">
          <div>打開「檔案操作」，滑過「匯出為」。</div>
          <div>用右方向鍵展開，左方向鍵或 Esc 返回「匯出為」。</div>
        </div>
      </div>
    </ExampleSection>

    {/* CheckboxItem toggle */}
    <ExampleSection title="連續勾選" description="每次勾選都會觸發 onCheckedChange，選單保持開啟。">
      <div className="flex gap-6 items-start">
        <div className="flex items-center justify-center px-6 py-8 rounded-md bg-canvas border border-divider min-w-[280px]">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="tertiary" size="sm" endIcon={ChevronDown}>
                欄位({[showBudget, showSpent, showOwner].filter(Boolean).length})
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              <DropdownMenuCheckboxItem
                checked={showBudget}
                onCheckedChange={setShowBudget}
              >
                預算
              </DropdownMenuCheckboxItem>
              <DropdownMenuCheckboxItem
                checked={showSpent}
                onCheckedChange={setShowSpent}
              >
                實際支出
              </DropdownMenuCheckboxItem>
              <DropdownMenuCheckboxItem
                checked={showOwner}
                onCheckedChange={setShowOwner}
              >
                負責人
              </DropdownMenuCheckboxItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        <div className="flex flex-col gap-2 text-[11px] text-fg-muted max-w-[280px]">
          <div>連續勾選兩項，觀察「欄位」按鈕上的數字。</div>
        </div>
      </div>
    </ExampleSection>

    <ExampleSection title="選完是否收起" paragraph>
      <p>執行一般動作後收起選單。勾選、開關和單選都立即生效，選單維持開啟。各種關閉方式的焦點移動見<StoryLink kind="Design System/Components/DropdownMenu/設計規格" name="無障礙與鍵盤">鍵盤操作</StoryLink>。</p>
    </ExampleSection>
    </ExampleStack>
  )
}

export const StateBehavior = {
  name: '狀態行為',
  render: () => <StateBehaviorInner />,
}

// ── Accessibility ─────────────────────────────────────────────────────────
// 2026-05-17 ship per audit Dim 13(story-rules.md 6-canonical 含 Accessibility)
export const Accessibility = {
  name: '無障礙與鍵盤',
  render: () => (
    <div className="max-w-3xl text-body text-fg-secondary">
      <h3 className="text-h5 text-foreground mb-[var(--layout-space-tight)]">無障礙設計</h3>
      <ul className="list-disc pl-5">
        <li>用 Tab 移到觸發按鈕，按 Enter、空白鍵或向下鍵開啟。</li>
        <li>上下鍵移動，輸入首字跳到相符項目。Home、End 移到第一項或最後一項，PageUp、PageDown 也可以。</li>
        <li>按 Enter 或空白鍵選擇。執行一般動作後，焦點回到觸發按鈕。</li>
        <li>向右鍵進入子選單，向左鍵回到上一層的入口。</li>
        <li>Esc 每次只關閉一層，關閉主選單後焦點回到觸發按鈕。</li>
        <li>Tab 或 Shift+Tab 一次收起所有層，移到觸發按鈕的下一站或上一站。點選單外部則把焦點留在點擊處。</li>
      </ul>
      <p>用鍵盤移動時，焦點框標示目前項目。滑鼠移過時，項目以底色標示。</p>
      <p className="mt-4 text-fg-muted">完整 ARIA 細節參考 <a className="text-primary underline hover:text-primary-hover" href="https://www.radix-ui.com/primitives/docs/components/dropdown-menu#accessibility" target="_blank" rel="noreferrer">Radix Accessibility 文件</a>。</p>
    </div>
  ),
}
