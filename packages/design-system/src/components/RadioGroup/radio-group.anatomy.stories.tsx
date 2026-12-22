import type { Meta } from '@storybook/react-vite'
import { useState } from 'react'
import { RadioGroup, RadioGroupItem } from './radio-group'
import { SegmentedControl, SegmentedControlItem } from '@/design-system/components/SegmentedControl/segmented-control'
import { PropRow, Swatch, TkVal } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ExampleSection, ExampleStack, TutorialList } from '@/design-system/stories-helpers/examples/tutorial-page'
import { ScrollArea, ScrollBar } from '@/design-system/components/ScrollArea/scroll-area'

const meta: Meta = {
  title: 'Design System/Components/RadioGroup/設計規格',
  parameters: { layout: 'padded' },
}
export default meta

/* ═══════════════════════════════════════════════════════════════════════════
   Types & Data
   ═══════════════════════════════════════════════════════════════════════════ */

type StateKey = 'default' | 'hover' | 'disabled'
type CheckedKey = 'unchecked' | 'checked'
type SizeKey = 'sm' | 'md' | 'lg'
type ColorSpec = { border: string; bg: string; dot: string }

const STATES: StateKey[] = ['default', 'hover', 'disabled']
const CHECKED_STATES: CheckedKey[] = ['unchecked', 'checked']
const SIZES: SizeKey[] = ['sm', 'md', 'lg']

/** Radio color tokens per checked × state */
const TOKEN_MAP: Record<CheckedKey, Record<StateKey, ColorSpec>> = {
  unchecked: {
    default:  { border: '--border',      bg: '--surface',  dot: 'transparent' },
    hover:    { border: '--border-hover', bg: '--surface',  dot: 'transparent' },
    disabled: { border: 'transparent',   bg: '--bg-disabled', dot: 'transparent' },
  },
  checked: {
    default:  { border: '--primary',       bg: '--surface',     dot: '--primary' },
    hover:    { border: '--primary-hover',  bg: '--surface',     dot: '--primary-hover' },
    disabled: { border: 'transparent',     bg: '--bg-disabled', dot: '--fg-disabled' },
  },
}

interface SizeSpec {
  controlPx: number
  dotPx: number
  controlToken: string
}

const SIZE_SPECS: Record<SizeKey, SizeSpec> = {
  sm: { controlPx: 16, dotPx: 8,  controlToken: 'h-4 w-4' },
  md: { controlPx: 16, dotPx: 8,  controlToken: 'h-4 w-4' },
  lg: { controlPx: 20, dotPx: 10, controlToken: 'h-5 w-5' },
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
    {([['border', 'bdr'], ['bg', 'bg'], ['dot', 'dot']] as const).map(([key, label]) => (
      <span key={key} className="inline-flex items-center gap-1 text-[10px]">
        <Swatch value={colors[key]} size="sm" />
        <span className="text-fg-muted w-5 shrink-0">{label}</span>
        <span className="font-mono text-fg-secondary">{colors[key]}</span>
      </span>
    ))}
  </div>
)

const TokenValue = ({ value }: { value: string }) => (
  <span className="inline-flex items-center gap-2"><Swatch value={value} size="md" /><span>{value}</span></span>
)

/* ═══════════════════════════════════════════════════════════════════════════
   Blueprint Zone Colors
   ═══════════════════════════════════════════════════════════════════════════ */

const Z = {
  control: { bg: 'rgba(166,208,245,0.6)', border: 'rgba(80,145,210,0.9)', text: '#2d6a9f' },
  dot:     { bg: 'rgba(253,218,158,0.6)', border: 'rgba(218,165,60,0.9)', text: '#8a6010' },
  gap:     { bg: 'rgba(194,225,154,0.6)', border: 'rgba(139,179,91,0.9)', text: '#5a7a2e' },
  label:   { bg: 'rgba(199,178,230,0.6)', border: 'rgba(138,103,190,0.9)', text: '#6035a8' },
  dim:     { text: '#d04040' },
}

/* ═══════════════════════════════════════════════════════════════════════════
   1. 元件總覽
   ═══════════════════════════════════════════════════════════════════════════ */

export const Overview = {
  name: '元件總覽',
  render: () => (
    <div className="flex flex-col gap-8">
      <ExampleSection title="群組與選項" description="RadioGroup 管理目前的選擇。每個 RadioGroupItem 提供一個值、標籤與選填說明。">
        {/* Anatomy diagram */}
        <div className="flex gap-8">
          {/* RadioGroupItem standalone */}
          <div className="flex flex-col gap-2 items-start">
            <span className="text-[11px] text-fg-muted font-medium">RadioGroupItem（控件）</span>
            <div className="inline-flex items-center border-2 border-dashed border-primary/30 rounded-full px-3 py-2.5 gap-2">
              {[{ name: 'border', color: 'info' }, { name: 'dot (indicator)', color: 'warning' }].map((s) => (
                <span key={s.name} className="rounded px-2 py-1 text-[11px] font-mono border border-dashed"
                  style={{ borderColor: `var(--${s.color})`, backgroundColor: `var(--${s.color}-subtle)`, color: `var(--${s.color})` }}>{s.name}</span>
              ))}
            </div>
            <span className="text-[10px] text-fg-muted font-mono">rounded-full · grid place-content-center</span>
          </div>
          {/* With SelectionItem */}
          <div className="flex flex-col gap-2 items-start">
            <span className="text-[11px] text-fg-muted font-medium">搭配 SelectionItem</span>
            <div className="inline-flex items-center border-2 border-dashed border-primary/30 rounded-md px-3 py-2.5 gap-2">
              {/* magenta 為 primitive(無 --magenta semantic token)→ 顯式 --color-magenta-{6,1,7}(ProgressBar 同款修法) */}
              {[
                { name: 'control', border: 'var(--info)', bg: 'var(--info-subtle)', text: 'var(--info)' },
                { name: 'label', border: 'var(--success)', bg: 'var(--success-subtle)', text: 'var(--success)' },
                { name: 'description', border: 'var(--color-magenta-6)', bg: 'var(--color-magenta-1)', text: 'var(--color-magenta-7)' }, // @primitive-color-allow: 結構圖標註框的第 4 個顏色,semantic 只有 info / success / warning / error 四色可標,description 固定用洋紅,不是元件的顏色(2026-12-22)
              ].map((s, i) => (
                <span key={i} className="rounded px-2 py-1 text-[11px] font-mono border border-dashed"
                  style={{ borderColor: s.border, backgroundColor: s.bg, color: s.text }}>{s.name}</span>
              ))}
            </div>
            <span className="text-[10px] text-fg-muted font-mono">flex items-start gap-2 · control 在一行文字高度的容器內置中</span>
          </div>
        </div>
      </ExampleSection>

      {/* Props table */}
      <ExampleSection title="RadioGroupItem 屬性">
        <ScrollArea>
          <table className="text-caption border-collapse">
            <thead><tr><Th>Prop</Th><Th>Type</Th><Th>Default</Th><Th>說明</Th></tr></thead>
            <tbody>
              {[
                ['value', 'string', '(required)', 'RadioGroup 內的唯一值'],
                ['size', "'sm'|'md'|'lg'", "'md'", '控件尺寸（sm/md = 16px, lg = 20px）'],
                ['disabled', 'boolean', 'false', '不可互動，移除互動色'],
                ['label', 'ReactNode', '—', '選項名稱，點擊可選取'],
                ['description', 'ReactNode', '—', '次要說明文字（須與 label 搭配）'],
                ['readOnly', 'boolean', 'false', '鎖定單項並保留原色。整組唯讀用 RadioGroup 的 readonly 模式'],
                ['id', 'string', '—', '搭配 SelectionItem 的 htmlFor'],
              ].map(([p, t, d, desc]) => (
                <tr key={p}><Td mono>{p}</Td><Td mono>{t}</Td><Td mono>{d}</Td><Td>{desc}</Td></tr>
              ))}
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </ExampleSection>

      {/* Checkbox vs Radio comparison */}
      <ExampleSection title="多選與單選的辨識方式">
        <ScrollArea>
          <table className="text-caption border-collapse">
            <thead><tr><Th>項目</Th><Th>Checkbox</Th><Th>Radio</Th></tr></thead>
            <tbody>
              {[
                ['形狀', 'rounded-md（方）', 'rounded-full（圓）'],
                ['指示器', 'Check icon（白色）', 'Filled dot（互動色）'],
                ['語意', '各自勾選', '互斥選擇（單選）'],
                ['容器', '可獨立使用', '必須在 RadioGroup 內'],
              ].map(([label, cb, radio]) => (
                <tr key={label}><Td>{label}</Td><Td mono>{cb}</Td><Td mono>{radio}</Td></tr>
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

const BpZone = ({ w, h, color, label, sub, round }: { w: number; h?: number; color: typeof Z.control; label: string; sub?: string; round?: boolean }) => (
  <div className={`flex flex-col items-center justify-center shrink-0 gap-0.5 ${round ? 'rounded-full' : ''}`}
    style={{ width: w, height: h ?? '100%', background: color.bg, border: `1.5px dashed ${color.border}` }}>
    <span className="text-[11px] font-mono font-bold leading-none" style={{ color: color.text }}>{label}</span>
    {sub && <span className="text-[9px] font-mono leading-none text-fg-muted">{sub}</span>}
  </div>
)

const InspectorInner = () => {
  const [checked, setChecked] = useState<CheckedKey>('checked')
  const [state, setState] = useState<StateKey>('default')
  const [size, setSize] = useState<SizeKey>('md')
  const [withDescription, setWithDescription] = useState(false)

  const colors = TOKEN_MAP[checked][state]
  const s = SIZE_SPECS[size]

  return (
    <div className="flex flex-col gap-6">
      {/* Controls — 互斥切換消費 SegmentedControl(segmented-control.spec.md「何時用」2–5 個互斥選項;
          取代手刻 Tab:它靜止借 neutral-hover、hover 借 neutral-active,是 color.spec.md 成對 token 的錯配) */}
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-fg-muted w-16 shrink-0">Checked</span>
          <SegmentedControl size="sm" aria-label="Checked" value={checked} onValueChange={(v) => setChecked(v as CheckedKey)}>
            {CHECKED_STATES.map((c) => <SegmentedControlItem key={c} value={c}>{c}</SegmentedControlItem>)}
          </SegmentedControl>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-fg-muted w-16 shrink-0">State</span>
          <SegmentedControl size="sm" aria-label="State" value={state} onValueChange={(v) => setState(v as StateKey)}>
            {STATES.map((st) => <SegmentedControlItem key={st} value={st}>{st}</SegmentedControlItem>)}
          </SegmentedControl>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-fg-muted w-16 shrink-0">Size</span>
          <SegmentedControl size="sm" aria-label="Size" value={size} onValueChange={(v) => setSize(v as SizeKey)}>
            {SIZES.map((sz) => <SegmentedControlItem key={sz} value={sz}>{sz}</SegmentedControlItem>)}
          </SegmentedControl>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-fg-muted w-16 shrink-0">Description</span>
          <SegmentedControl size="sm" aria-label="Description" value={withDescription ? 'on' : 'off'} onValueChange={(v) => setWithDescription(v === 'on')}>
            <SegmentedControlItem value="off">off</SegmentedControlItem>
            <SegmentedControlItem value="on">on</SegmentedControlItem>
          </SegmentedControl>
          <span className="text-[11px] text-fg-muted">label 下方的次要說明</span>
        </div>
      </div>

      {/* Preview + Panel */}
      <div className="flex gap-6 items-start">
        {/* Left: preview + blueprint */}
        <div className="flex flex-col gap-5 min-w-[300px]">
          {/* Live preview */}
          <div className="px-10 py-8 rounded-md bg-canvas border border-divider flex items-center justify-center gap-6">
            <RadioGroup
              aria-label="付款方式"
              value={checked === 'checked' ? 'preview' : 'other'}
              onValueChange={(value) => setChecked(value === 'preview' ? 'checked' : 'unchecked')}
              orientation="horizontal"
            >
              <RadioGroupItem
                size={size}
                value="preview"
                label="信用卡"
                description={withDescription ? '支援 Visa / Mastercard / JCB,結帳時直接扣款' : undefined}
                disabled={state === 'disabled'}
              />
              <RadioGroupItem
                size={size}
                value="other"
                label="ATM 轉帳"
                description={withDescription ? '取得虛擬帳號後 3 天內完成付款' : undefined}
                disabled={state === 'disabled'}
              />
            </RadioGroup>
          </div>

          {/* Blueprint — control with label */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-4 text-[10px]">
              {[{ c: Z.control, l: 'Control' }, { c: Z.dot, l: 'Dot' }, { c: Z.gap, l: 'Gap' }, { c: Z.label, l: 'Label' }].map(({ c, l }) => (
                <span key={l} className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-md" style={{ background: c.bg, border: `1px dashed ${c.border}` }} />
                  <span className="font-medium" style={{ color: c.text }}>{l}</span>
                </span>
              ))}
            </div>
            <div className="flex items-center">
              <div className="flex items-center overflow-hidden" style={{ height: 48, outline: `2px solid ${Z.dim.text}22` }}>
                {/* Control zone */}
                <div className="flex items-center justify-center shrink-0"
                  style={{ width: 48, height: 48, background: Z.control.bg, border: `1.5px dashed ${Z.control.border}` }}>
                  <div className="flex flex-col items-center gap-0.5">
                    <span className="text-[11px] font-mono font-bold leading-none" style={{ color: Z.control.text }}>{s.controlToken.split(' ')[0]}</span>
                    <span className="text-[9px] font-mono leading-none text-fg-muted">{s.controlPx}px</span>
                    {checked === 'checked' && (
                      <div className="mt-0.5 rounded-full" style={{ width: 10, height: 10, background: Z.dot.bg, border: `1px dashed ${Z.dot.border}` }}>
                        <span className="text-[7px] font-mono font-bold flex items-center justify-center h-full" style={{ color: Z.dot.text }}></span>
                      </div>
                    )}
                  </div>
                </div>
                {/* Gap */}
                <BpZone w={32} color={Z.gap} label="gap-2" sub="8px" />
                {/* Label */}
                <BpZone w={80} color={Z.label} label="Label" sub={size === 'lg' ? 'text-body-lg' : 'text-body'} />
              </div>
              {/* Height annotation */}
              <div className="ml-3 flex items-center" style={{ height: 48 }}>
                <svg width="10" height="48" className="shrink-0">
                  <line x1="5" y1="2" x2="5" y2="46" stroke={Z.dim.text} strokeWidth="1" />
                  <line x1="1" y1="2" x2="9" y2="2" stroke={Z.dim.text} strokeWidth="1.5" />
                  <line x1="1" y1="46" x2="9" y2="46" stroke={Z.dim.text} strokeWidth="1.5" />
                </svg>
                <div className="ml-1.5"><TkVal token="一行文字高度" value="控件容器高度" /></div>
              </div>
            </div>
            <p className="text-[10px] text-fg-muted">控件包在一行文字高度的容器內，多行文字時對齊第一行。寬度為示意比例。</p>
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
            <PropRow label="Border"><TokenValue value={colors.border} /></PropRow>
            <PropRow label="Fill"><TokenValue value={colors.bg} /></PropRow>
            <PropRow label="Dot"><TokenValue value={colors.dot} /></PropRow>
          </div>

          {/* LAYOUT */}
          <div className="px-4 py-1">
            <div className="py-2 border-b border-divider"><span className="text-[10px] font-semibold text-fg-muted uppercase tracking-wider">Layout</span></div>
            <PropRow label="控件尺寸" dot={Z.control.text}><TkVal token={s.controlToken} value={`${s.controlPx}px`} /></PropRow>
            <PropRow label="Dot 尺寸" dot={Z.dot.text}><TkVal token={`${s.dotPx}px`} value={checked === 'unchecked' ? '(hidden)' : 'fill-current'} /></PropRow>
            <PropRow label="Item Gap" dot={Z.gap.text}><TkVal token="gap-2" value="8px" /></PropRow>
          </div>

          {/* STYLE */}
          <div className="px-4 py-1 pb-3">
            <div className="py-2 border-b border-divider"><span className="text-[10px] font-semibold text-fg-muted uppercase tracking-wider">Style</span></div>
            <PropRow label="Radius"><TkVal token="rounded-full" value="9999px" /></PropRow>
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
    <ExampleSection title="元件檢閱器" description="切換付款方式，檢閱「信用卡」選項的圓框與圓點。">
      <InspectorInner />
    </ExampleSection>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   3. 色彩對照表 — Checked × State Token Matrix
   ═══════════════════════════════════════════════════════════════════════════ */

export const ColorMatrix = {
  name: '色彩對照表',
  render: () => (
    <ExampleStack>
      <ExampleSection title="圓框與圓點" description="選取後底色維持不變，圓框與圓點改用主色。" />
      <ScrollArea>
        <table className="border-collapse">
          <thead><tr><Th>狀態</Th>{STATES.map((st) => <Th key={st}>{st}</Th>)}</tr></thead>
          <tbody>
            {CHECKED_STATES.map((c) => (
              <tr key={c}>
                <td className="p-3 border-b border-divider font-mono text-caption font-medium align-top">{c}</td>
                {STATES.map((st) => {
                  const isChecked = c === 'checked'
                  const isDisabled = st === 'disabled'
                  return (
                    <td key={st} className="p-3 border-b border-divider align-top min-w-[160px]">
                      <RadioGroup aria-label="選項色彩" defaultValue={isChecked ? 'demo' : undefined}>
                        <RadioGroupItem
                          value="demo"
                          disabled={isDisabled}
                          aria-label={`${c} ${st} Radio`}
                        />
                      </RadioGroup>
                      <TokenAnnotation colors={TOKEN_MAP[c][st]} />
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
        <ScrollBar orientation="horizontal" />
      </ScrollArea>

      {/* Token summary */}
      <ExampleSection title="Token 摘要">
        <ScrollArea>
          <table className="border-collapse text-caption">
            <thead><tr><Th>屬性</Th><Th>Unchecked</Th><Th>Checked</Th><Th>Disabled（共用）</Th></tr></thead>
            <tbody>
              {[
                ['邊框', '--border', '--primary', 'transparent'],
                ['底色', '--surface', '--surface', '--bg-disabled'],
                ['Dot', '(hidden)', '--primary', '--fg-disabled / (hidden)'],
                ['Hover 邊框', '--border-hover', '--primary-hover', '—'],
              ].map(([label, unchk, chk, dis]) => (
                <tr key={label}>
                  <Td>{label}</Td>
                  <Td mono>{unchk}</Td>
                  <Td mono>{chk}</Td>
                  <Td mono>{dis}</Td>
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
   4. 尺寸對照表 — Size Token Comparison
   ═══════════════════════════════════════════════════════════════════════════ */

export const SizeMatrix = {
  name: '尺寸對照表',
  render: () => (
    <ExampleStack>
      <ExampleSection title="尺寸與列高" description="sm 和 md 的圓框同為 16px，單行列高分別對齊相同尺寸的 Input。" />
      {/* Token table */}
      <ScrollArea>
        <table className="border-collapse text-caption">
          <thead><tr>
            <Th>屬性</Th>
            {SIZES.map((sz) => <Th key={sz}>{sz}{sz === 'md' ? '（預設）' : ''}</Th>)}
          </tr></thead>
          <tbody>
            {([
              { label: '控件尺寸', fn: (s: SizeSpec) => ({ token: s.controlToken, sub: `${s.controlPx}px` }) },
              { label: 'Dot 尺寸', fn: (s: SizeSpec) => ({ token: `${s.dotPx}px`, sub: 'filled circle' }) },
              { label: '形狀', fn: () => ({ token: 'rounded-full', sub: '9999px' }) },
              { label: 'Item 字體', fn: (_: SizeSpec, sz: SizeKey) => ({ token: sz === 'lg' ? 'text-body-lg' : 'text-body', sub: sz === 'lg' ? '16px' : '14px' }) },
              { label: 'Item 間距', fn: () => ({ token: 'gap-2', sub: '8px (control-label)' }) },
            ]).map((row) => (
              <tr key={row.label}>
                <Td>{row.label}</Td>
                {SIZES.map((sz) => {
                  const spec = SIZE_SPECS[sz]
                  const { token, sub } = row.fn(spec, sz)
                  return (
                    <Td key={sz} mono>
                      <div className="text-fg-secondary">{token}</div>
                      <div className="text-fg-muted text-[10px]">{sub}</div>
                    </Td>
                  )
                })}
              </tr>
            ))}
            {/* SelectionItem padding formula */}
            <tr>
              <Td>Item padding</Td>
              {SIZES.map((sz) => (
                <Td key={sz} mono>
                  <div className="text-fg-secondary">py = (field-height − 一行文字高度) / 2</div>
                  <div className="text-fg-muted text-[10px]">單行 = field-height-{sz}</div>
                </Td>
              ))}
            </tr>
          </tbody>
        </table>
        <ScrollBar orientation="horizontal" />
      </ScrollArea>

      {/* Visual preview */}
      <ExampleSection title="預覽">
        <div className="flex gap-8">
          {SIZES.map((sz) => (
            <div key={sz} className="flex flex-col gap-2">
              <span className="text-[11px] text-fg-muted font-mono">size="{sz}" ({SIZE_SPECS[sz].controlPx}px)</span>
              <RadioGroup aria-label="摘要頻率" defaultValue="a">
                <RadioGroupItem size={sz} value="a" label="即時" />
                <RadioGroupItem size={sz} value="b" label="每日摘要" description="每天晚上 9 點寄一次" />
                <RadioGroupItem size={sz} value="c" label="每週摘要" disabled />
              </RadioGroup>
            </div>
          ))}
        </div>
      </ExampleSection>
    </ExampleStack>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   5. 狀態行為 — Mutual Exclusion + Disabled Item Matrix
   ═══════════════════════════════════════════════════════════════════════════ */

const StateBehaviorInner = () => {
  const [plan, setPlan] = useState('starter')
  return (
    <ExampleStack className="max-w-md">
      <ExampleSection title="切換方案" description={<>整組共用一個值，目前的 <code>value</code> 是 <code>{plan}</code>。</>}>
        <RadioGroup aria-label="訂閱方案" value={plan} onValueChange={setPlan}>
          <RadioGroupItem value="starter" label="個人版" description="免費" />
          <RadioGroupItem value="pro" label="團隊版" description="每月 NT$360" />
        </RadioGroup>
      </ExampleSection>
      <ExampleSection title="停用單一選項" description="只在 RadioGroupItem 設定 disabled。方向鍵會略過該選項。">
        <RadioGroup aria-label="付款週期" defaultValue="monthly">
          <RadioGroupItem value="monthly" label="每月付款" />
          <RadioGroupItem value="yearly" label="每年付款" />
          <RadioGroupItem value="enterprise" label="企業年約" description="請聯繫業務開通" disabled />
        </RadioGroup>
      </ExampleSection>
      <ExampleSection title="停用整組" description="申請審核期間，在 RadioGroup 設定 disabled。已選項目仍有圓點。">
        <RadioGroup aria-label="審核中的方案" defaultValue="team" disabled>
          <RadioGroupItem value="individual" label="個人版" />
          <RadioGroupItem value="team" label="團隊版" />
        </RadioGroup>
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
    <TutorialList>
      <li>用 Field 標籤或 <code>aria-label</code> 為整個 <code>radiogroup</code> 命名，每個 <code>radio</code> 另有自己的選項名稱。</li>
      <li>整組只佔一個 Tab 停留點。焦點進入已選項，尚未選取時進入第一個可用項。再按 Tab 離開。</li>
      <li>方向鍵移動並選取，指定排列方向時只用該軸的方向鍵。按空白鍵選取焦點所在項目。</li>
      <li>鍵盤焦點外框寬 2px，外距 2px。Field 內的唯讀群組只顯示選中的名稱。</li>
    </TutorialList>
  ),
}
