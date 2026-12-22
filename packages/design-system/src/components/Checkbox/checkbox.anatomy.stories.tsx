import type { Meta } from '@storybook/react-vite'
import { useState } from 'react'
import { Checkbox } from './checkbox'
import { CheckboxGroup } from './checkbox-group'
import { SegmentedControl, SegmentedControlItem } from '@/design-system/components/SegmentedControl/segmented-control'
import { PropRow, TkVal } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ExampleSection, ExampleStack, TutorialList } from '@/design-system/stories-helpers/examples/tutorial-page'
import { ScrollArea, ScrollBar } from '@/design-system/components/ScrollArea/scroll-area'

const meta: Meta = {
  title: 'Design System/Components/Checkbox/設計規格',
  parameters: { layout: 'padded' },
}
export default meta

/* ═══════════════════════════════════════════════════════════════════════════
   Types & Data
   ═══════════════════════════════════════════════════════════════════════════ */

type CheckedState = 'unchecked' | 'checked' | 'indeterminate'
type InteractionState = 'default' | 'hover' | 'disabled'
type SizeKey = 'sm' | 'md' | 'lg'
type ColorSpec = { bg: string; border: string; indicator: string }

const SIZES: SizeKey[] = ['sm', 'md', 'lg']
const CHECKED_STATES: CheckedState[] = ['unchecked', 'checked', 'indeterminate']
const INTERACTION_STATES: InteractionState[] = ['default', 'hover', 'disabled']

const TOKEN_MAP: Record<CheckedState, Record<InteractionState, ColorSpec>> = {
  unchecked: {
    default:  { bg: '--surface',     border: '--border',       indicator: 'none' },
    hover:    { bg: '--surface',     border: '--border-hover',  indicator: 'none' },
    disabled: { bg: '--bg-disabled', border: 'transparent',    indicator: 'none' },
  },
  checked: {
    default:  { bg: '--primary',       border: '--primary',       indicator: '--on-emphasis' },
    hover:    { bg: '--primary-hover',  border: '--primary-hover', indicator: '--on-emphasis' },
    disabled: { bg: '--bg-disabled',   border: 'transparent',    indicator: '--fg-disabled' },
  },
  indeterminate: {
    default:  { bg: '--primary',       border: '--primary',       indicator: '--on-emphasis' },
    hover:    { bg: '--primary-hover',  border: '--primary-hover', indicator: '--on-emphasis' },
    disabled: { bg: '--bg-disabled',   border: 'transparent',    indicator: '--fg-disabled' },
  },
}

interface SizeSpec {
  controlSize: string
  controlPx: number
  iconPx: number
  label: string
}

const SIZE_SPECS: Record<SizeKey, SizeSpec> = {
  sm: { controlSize: 'h-4 w-4', controlPx: 16, iconPx: 12, label: 'sm = md（16px 控件）' },
  md: { controlSize: 'h-4 w-4', controlPx: 16, iconPx: 12, label: 'md（16px 控件，預設）' },
  lg: { controlSize: 'h-5 w-5', controlPx: 20, iconPx: 16, label: 'lg（20px 控件）' },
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

const Swatch = ({ value, size = 'md' }: { value: string; size?: 'sm' | 'md' }) => {
  const s = size === 'sm' ? 'w-3 h-3' : 'w-4 h-4'
  if (value === 'transparent' || value === 'none') {
    return <span className={`${s} rounded-md shrink-0 border border-border`}
      style={{ backgroundImage: 'linear-gradient(45deg,#ddd 25%,transparent 25%,transparent 75%,#ddd 75%),linear-gradient(45deg,#ddd 25%,transparent 25%,transparent 75%,#ddd 75%)', backgroundSize: '6px 6px', backgroundPosition: '0 0,3px 3px' }} />
  }
  return <span className={`${s} rounded-md shrink-0 border border-black/10`} style={{ backgroundColor: value === 'white' ? '#fff' : `var(${value})` }} />
}

const TokenAnnotation = ({ colors }: { colors: ColorSpec }) => (
  <div className="flex flex-col gap-0.5 mt-2">
    {([['bg', 'bg'], ['border', 'bdr'], ['indicator', 'icon']] as const).map(([key, label]) => (
      <span key={key} className="inline-flex items-center gap-1 text-[10px]">
        <Swatch value={colors[key]} size="sm" />
        <span className="text-fg-muted w-5 shrink-0">{label}</span>
        <span className="font-mono text-fg-secondary">{colors[key]}</span>
      </span>
    ))}
  </div>
)

const TokenValue = ({ value }: { value: string }) => (
  <span className="inline-flex items-center gap-2"><Swatch value={value} /><span>{value}</span></span>
)

/* ═══════════════════════════════════════════════════════════════════════════
   Blueprint Components
   ═══════════════════════════════════════════════════════════════════════════ */

const Z = {
  control: { bg: 'rgba(166,208,245,0.6)', border: 'rgba(80,145,210,0.9)', text: '#2d6a9f' },
  icon:    { bg: 'rgba(199,178,230,0.6)', border: 'rgba(138,103,190,0.9)', text: '#6035a8' },
  gap:     { bg: 'rgba(253,218,158,0.6)', border: 'rgba(218,165,60,0.9)', text: '#8a6010' },
  label:   { bg: 'rgba(194,225,154,0.6)', border: 'rgba(139,179,91,0.9)', text: '#5a7a2e' },
  dim:     { text: '#d04040' },
}

const BpZone = ({ w, h, color, label, sub }: { w: number; h?: number; color: typeof Z.control; label: string; sub?: string }) => (
  <div className="flex flex-col items-center justify-center shrink-0 gap-0.5"
    style={{ width: w, height: h ?? '100%', background: color.bg, borderLeft: `1.5px dashed ${color.border}`, borderRight: `1.5px dashed ${color.border}` }}>
    <span className="text-[11px] font-mono font-bold leading-none" style={{ color: color.text }}>{label}</span>
    {sub && <span className="text-[9px] font-mono leading-none text-fg-muted">{sub}</span>}
  </div>
)

/* ═══════════════════════════════════════════════════════════════════════════
   1. 元件總覽
   ═══════════════════════════════════════════════════════════════════════════ */

export const Overview = {
  name: '元件總覽',
  render: () => (
    <div className="flex flex-col gap-8">
      {/* Anatomy */}
      <ExampleSection title="勾選框與標籤" description="傳入 label 後，點標籤也能切換勾選。">
        <div className="flex gap-8">
          {/* Standalone checkbox */}
          <div className="flex flex-col gap-2 items-start">
            <span className="text-[11px] text-fg-muted font-medium">單獨使用</span>
            <div className="inline-flex items-center border-2 border-dashed border-primary/30 rounded-md p-3 gap-2">
              <div className="flex flex-col items-center gap-1">
                <span className="rounded px-2 py-1 text-[11px] font-mono border border-dashed"
                  style={{ borderColor: 'var(--info)', backgroundColor: 'var(--info-subtle)', color: 'var(--info)' }}>indicator</span>
                <span className="text-[9px] text-fg-muted font-mono">border + bg + check icon</span>
              </div>
            </div>
          </div>
          {/* With label prop */}
          <div className="flex flex-col gap-2 items-start">
            <span className="text-[11px] text-fg-muted font-medium">傳 label prop</span>
            <div className="inline-flex items-center border-2 border-dashed border-primary/30 rounded-md p-3 gap-2">
              {[{ name: 'control （Checkbox）', color: 'info' }, { name: 'label / content', color: 'success' }].map((s) => (
                <span key={s.name} className="rounded px-2 py-1 text-[11px] font-mono border border-dashed"
                  style={{ borderColor: `var(--${s.color})`, backgroundColor: `var(--${s.color}-subtle)`, color: `var(--${s.color})` }}>{s.name}</span>
              ))}
            </div>
            <span className="text-[10px] text-fg-muted font-mono">內部 SelectionItem 處理 label 對齊與 padding</span>
          </div>
        </div>
      </ExampleSection>

      {/* Size catalog */}
      <ExampleSection title="尺寸一覽" description="sm 和 md 的方框同為 16px，搭配標籤時列高跟著欄位尺寸變化。">
        <div className="flex flex-col gap-3">
          {SIZES.map((sz) => (
            <div key={sz} className="flex items-center gap-4">
              <div className="w-12 shrink-0 flex justify-center">
                <Checkbox size={sz} defaultChecked aria-label={`${sz} 尺寸已勾選 Checkbox`} />
              </div>
              <span className="text-caption text-fg-secondary">{SIZE_SPECS[sz].label}</span>
            </div>
          ))}
        </div>
      </ExampleSection>

      {/* Props table */}
      <ExampleSection title="Props">
        <ScrollArea>
          <table className="text-caption border-collapse">
            <thead><tr><Th>Prop</Th><Th>Type</Th><Th>Default</Th><Th>說明</Th></tr></thead>
            <tbody>
              {[
                ['size', "'sm'|'md'|'lg'", "'md'", '方框大小與標籤列高'],
                ['checked', "boolean | 'indeterminate'", '—', '受控值，部分勾選用 indeterminate'],
                ['defaultChecked', "boolean | 'indeterminate'", 'false', '非受控模式的初始選取狀態'],
                ['onCheckedChange', "(checked: boolean | 'indeterminate') => void", '—', '勾選變更時回傳新狀態'],
                ['disabled', 'boolean', 'false', '禁止互動'],
                ['required', 'boolean', 'false', '必填標記'],
                ['name', 'string', '—', '表單欄位名稱'],
                ['value', 'string', '—', '表單值'],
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
  const [checkedState, setCheckedState] = useState<CheckedState>('unchecked')
  const [interaction, setInteraction] = useState<InteractionState>('default')
  const [size, setSize] = useState<SizeKey>('md')
  const [withLabel, setWithLabel] = useState(false)
  const [withDescription, setWithDescription] = useState(false)

  const colors = TOKEN_MAP[checkedState][interaction]
  const spec = SIZE_SPECS[size]

  return (
    <div className="flex flex-col gap-6">
      {/* Controls — 互斥切換消費 SegmentedControl(segmented-control.spec.md「何時用」2–5 個互斥選項;
          取代手刻 Tab:它靜止借 neutral-hover、hover 借 neutral-active,是 color.spec.md 成對 token 的錯配) */}
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-fg-muted w-16 shrink-0">Checked</span>
          <SegmentedControl size="sm" aria-label="Checked" value={checkedState} onValueChange={(v) => setCheckedState(v as CheckedState)}>
            {CHECKED_STATES.map((cs) => <SegmentedControlItem key={cs} value={cs}>{cs}</SegmentedControlItem>)}
          </SegmentedControl>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-fg-muted w-16 shrink-0">State</span>
          <SegmentedControl size="sm" aria-label="State" value={interaction} onValueChange={(v) => setInteraction(v as InteractionState)}>
            {INTERACTION_STATES.map((st) => <SegmentedControlItem key={st} value={st}>{st}</SegmentedControlItem>)}
          </SegmentedControl>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-fg-muted w-16 shrink-0">Size</span>
          <SegmentedControl size="sm" aria-label="Size" value={size} onValueChange={(v) => setSize(v as SizeKey)}>
            {SIZES.map((sz) => <SegmentedControlItem key={sz} value={sz}>{sz}</SegmentedControlItem>)}
          </SegmentedControl>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-fg-muted w-16 shrink-0">Label</span>
          <SegmentedControl size="sm" aria-label="Label" value={withLabel ? 'on' : 'off'} onValueChange={(v) => setWithLabel(v === 'on')}>
            <SegmentedControlItem value="off">off</SegmentedControlItem>
            <SegmentedControlItem value="on">on</SegmentedControlItem>
          </SegmentedControl>
          <span className="text-[11px] text-fg-muted">label prop（內部 SelectionItem 組合）</span>
        </div>
        {withLabel && (
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-fg-muted w-16 shrink-0">Description</span>
            <SegmentedControl size="sm" aria-label="Description" value={withDescription ? 'on' : 'off'} onValueChange={(v) => setWithDescription(v === 'on')}>
              <SegmentedControlItem value="off">off</SegmentedControlItem>
              <SegmentedControlItem value="on">on</SegmentedControlItem>
            </SegmentedControl>
            <span className="text-[11px] text-fg-muted">label 下方的次要說明</span>
          </div>
        )}
      </div>

      {/* Preview + Panel */}
      <div className="flex gap-6 items-start">
        {/* Left: preview + blueprint */}
        <div className="flex flex-col gap-5 min-w-[340px]">
          <div className="px-10 py-8 rounded-md bg-canvas border border-divider flex items-center justify-center">
            {withLabel ? (
              /* 公開 API:`<Checkbox label>` 內部自動包 SelectionItem + wire id/htmlFor(selection-item.spec.md 禁裸用) */
              <Checkbox
                size={size}
                checked={checkedState === 'checked' ? true : checkedState === 'indeterminate' ? 'indeterminate' : false}
                disabled={interaction === 'disabled'}
                label="接收每週專案摘要"
                description={withDescription ? '每週一自動寄送專案進度與待辦事項摘要到你的信箱' : undefined}
              />
            ) : (
              <Checkbox
                size={size}
                checked={checkedState === 'checked' ? true : checkedState === 'indeterminate' ? 'indeterminate' : false}
                disabled={interaction === 'disabled'}
                aria-label={`${size} 尺寸 ${checkedState} ${interaction} Checkbox`}
              />
            )}
          </div>

          {/* Blueprint */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-4 text-[10px]">
              {[{ c: Z.control, l: '控件' }, { c: Z.icon, l: 'Check Icon' }, ...(withLabel ? [{ c: Z.gap, l: 'Gap' }, { c: Z.label, l: 'Label' }] : [])].map(({ c, l }) => (
                <span key={l} className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-md" style={{ background: c.bg, border: `1px dashed ${c.border}` }} />
                  <span className="font-medium" style={{ color: c.text }}>{l}</span>
                </span>
              ))}
            </div>
            <div className="flex items-center">
              <div className="flex items-center rounded-md overflow-hidden" style={{ height: 48, outline: `2px solid ${Z.dim.text}22` }}>
                <BpZone w={spec.controlPx * 2.5} color={Z.control} label={spec.controlSize.split(' ')[0]} sub={`${spec.controlPx}px`} />
                <BpZone w={40} color={Z.icon} label={`${spec.iconPx}px`} sub="check icon" />
                {withLabel && (
                  <>
                    <BpZone w={28} color={Z.gap} label="gap-2" sub="8px" />
                    <BpZone w={64} color={Z.label} label="Label" sub={size === 'lg' ? 'text-body-lg' : 'text-body'} />
                  </>
                )}
              </div>
              <div className="ml-3 flex items-center" style={{ height: 48 }}>
                <svg width="10" height="48" className="shrink-0">
                  <line x1="5" y1="2" x2="5" y2="46" stroke={Z.dim.text} strokeWidth="1" />
                  <line x1="1" y1="2" x2="9" y2="2" stroke={Z.dim.text} strokeWidth="1.5" />
                  <line x1="1" y1="46" x2="9" y2="46" stroke={Z.dim.text} strokeWidth="1.5" />
                </svg>
                <div className="ml-1.5"><TkVal token={`${spec.controlPx}px`} value={size === 'lg' ? 'w-5 h-5' : 'w-4 h-4'} /></div>
              </div>
            </div>
            <p className="text-[10px] text-fg-muted">控件為正方形，寬高相同</p>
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
            <PropRow label="Border"><TokenValue value={colors.border} /></PropRow>
            <PropRow label="Indicator">{colors.indicator === 'none' ? <span className="text-fg-muted">none</span> : <TokenValue value={colors.indicator} />}</PropRow>
          </div>

          {/* LAYOUT */}
          <div className="px-4 py-1">
            <div className="py-2 border-b border-divider"><span className="text-[10px] font-semibold text-fg-muted uppercase tracking-wider">Layout</span></div>
            <PropRow label="控件尺寸" dot={Z.control.text}><TkVal token={spec.controlSize} value={`${spec.controlPx}px`} /></PropRow>
            <PropRow label="Icon 尺寸" dot={Z.icon.text}>{spec.iconPx}px</PropRow>
            {withLabel && (
              <>
                <PropRow label="控件—文字間距" dot={Z.gap.text}><TkVal token="gap-2" value="8px" /></PropRow>
                <PropRow label="字體" dot={Z.label.text}><TkVal token={size === 'lg' ? 'text-body-lg' : 'text-body'} value={size === 'lg' ? '16px' : '14px'} /></PropRow>
              </>
            )}
          </div>

          {/* STYLE */}
          <div className="px-4 py-1 pb-3">
            <div className="py-2 border-b border-divider"><span className="text-[10px] font-semibold text-fg-muted uppercase tracking-wider">Style</span></div>
            <PropRow label="Radius"><TkVal token="rounded-md" value="4px" /></PropRow>
            <PropRow label="Border"><TkVal token="border" value="1px solid" /></PropRow>
            <PropRow label="Focus"><TkVal token=":focus-visible(全域規則,無 class)" value="outline: 2px solid var(--ring) / outline-offset: 2px" /></PropRow>
            <PropRow label="Transition"><TkVal token="duration-150" value="colors" /></PropRow>
          </div>
        </div>
      </div>
    </div>
  )
}

export const Inspector = {
  name: '元件檢閱器',
  render: () => (
    <ExampleSection title="元件檢閱器" description="切換勾選狀態，查看方框、邊框與圖示的顏色。">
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
    <ExampleSection title="勾選與互動狀態" description="半選與全選共用底色，以橫槓和勾號區分。">
      <ScrollArea>
        <table className="border-collapse">
          <thead><tr><Th>State</Th>{INTERACTION_STATES.map((st) => <Th key={st}>{st}</Th>)}</tr></thead>
          <tbody>
            {CHECKED_STATES.map((cs) => (
              <tr key={cs}>
                <td className="p-3 border-b border-divider font-mono text-caption font-medium align-top">{cs}</td>
                {INTERACTION_STATES.map((st) => (
                  <td key={st} className="p-3 border-b border-divider align-top min-w-[160px]">
                    <Checkbox
                      size="md"
                      checked={cs === 'checked' ? true : cs === 'indeterminate' ? 'indeterminate' : false}
                      disabled={st === 'disabled'}
                      aria-label={`${cs} ${st} Checkbox`}
                    />
                    <TokenAnnotation colors={TOKEN_MAP[cs][st]} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <ScrollBar orientation="horizontal" />
      </ScrollArea>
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
      <ExampleSection title="方框、圖示與列高" />

      {/* Token comparison table */}
      <ScrollArea>
        <table className="border-collapse text-caption">
          <thead><tr>
            <Th>屬性</Th>
            {SIZES.map((sz) => <Th key={sz}>{sz}{sz === 'md' ? '（預設）' : ''}</Th>)}
          </tr></thead>
          <tbody>
            {[
              { label: '控件尺寸', key: 'controlSize' as const, sub: (s: SizeSpec) => `${s.controlPx}px` },
              { label: 'Check Icon', key: undefined, sub: (s: SizeSpec) => `${s.iconPx}px` },
            ].map((row) => (
              <tr key={row.label}>
                <Td>{row.label}</Td>
                {SIZES.map((sz) => {
                  const s = SIZE_SPECS[sz]
                  return (
                    <Td key={sz} mono>
                      {row.key && <div className="text-fg-secondary">{s[row.key]}</div>}
                      <div className="text-fg-muted text-[10px]">{row.sub(s)}</div>
                    </Td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
        <ScrollBar orientation="horizontal" />
      </ScrollArea>

      {/* Visual preview: unchecked + checked per size */}
      <ExampleSection title="預覽">
        <ScrollArea>
          <table className="border-collapse">
            <thead><tr>
              <Th>Size</Th>
              <Th>Unchecked</Th>
              <Th>Checked</Th>
              <Th>label prop</Th>
            </tr></thead>
            <tbody>
              {SIZES.map((sz) => (
                <tr key={sz}>
                  <Td mono>{sz}</Td>
                  <Td><Checkbox size={sz} aria-label={`${sz} 尺寸未勾選 Checkbox`} /></Td>
                  <Td><Checkbox size={sz} defaultChecked aria-label={`${sz} 尺寸已勾選 Checkbox`} /></Td>
                  <Td>
                    {/* 公開 API:`<Checkbox label>` 內部自動包 SelectionItem + wire id/htmlFor(selection-item.spec.md 禁裸用) */}
                    <Checkbox size={sz} defaultChecked label="接收通知" />
                  </Td>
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
  render: () => (
    <ExampleStack>
      <ExampleSection title="停用時保留勾選結果" description="方框改用停用底色，勾號與橫槓仍可辨識。">
        <CheckboxGroup aria-label="匯出報表">
          <Checkbox label="全選" disabled checked="indeterminate" />
          <Checkbox label="銷售明細" disabled checked />
          <Checkbox label="退貨明細" disabled />
        </CheckboxGroup>
      </ExampleSection>

      {/* Vertical Group */}
      <ExampleSection title="直排列距" description="列距來自每列的上下內距，各為欄位高度減去一行文字高度後的一半。外層不用加間距。">
        <div className="flex gap-8">
          {(['md', 'lg'] as const).map((sz) => (
            <div key={sz} className="flex flex-col gap-1">
              <span className="text-[11px] text-fg-muted font-medium">size="{sz}"</span>
              <CheckboxGroup className="border border-dashed border-divider rounded-md p-2">
                <Checkbox size={sz} label="Email 通知" />
                <Checkbox size={sz} label="SMS 通知" description="每則訊息可能有費用" />
                <Checkbox size={sz} label="Push 通知" />
              </CheckboxGroup>
            </div>
          ))}
        </div>
      </ExampleSection>

      {/* Horizontal Group */}
      <ExampleSection title="橫排間距為 gap-4（16px）">
        {/* 水平間距由 CheckboxGroup orientation="horizontal" 自帶(checkbox.spec.md「Orientation」),不手刻 flex gap-4 */}
        <CheckboxGroup orientation="horizontal" className="border border-dashed border-divider rounded-md p-2">
          <Checkbox label="Email" />
          <Checkbox label="SMS" />
          <Checkbox label="Push" />
        </CheckboxGroup>
      </ExampleSection>

      {/* Multiline alignment */}
      <ExampleSection title="換行後仍對齊首行中心">
        <CheckboxGroup aria-label="活動通知" className="max-w-sm">
          <Checkbox label="活動前一天寄送提醒" />
          <Checkbox label="活動地點或報到時間異動時，同時寄送電子郵件和簡訊" />
          <Checkbox label="活動結束後寄送講義" description="僅提供講師授權分享的檔案" />
        </CheckboxGroup>
      </ExampleSection>
    </ExampleStack>
  ),
}

// ── Accessibility ─────────────────────────────────────────────────────────
// 2026-05-17 ship per audit Dim 13(story-rules.md 6-canonical 含 Accessibility)
export const Accessibility = {
  name: '無障礙與鍵盤',
  render: () => (
    <TutorialList>
      <li>用標籤或 <code>aria-label</code> 說明勾選內容。半選時，<code>aria-checked</code> 為 <code>mixed</code>。</li>
      <li>每個可操作的勾選框各佔一個 Tab 停留點。按空白鍵切換，鍵盤聚焦時顯示外框。</li>
      <li>獨立的唯讀或停用項目會跳過。Field 內的唯讀灰框可聚焦，鍵盤聚焦時邊框轉為主色。</li>
    </TutorialList>
  ),
}
