// @anatomy-rationale: 規則主人 = packages/design-system/src/components/Tooltip/tooltip.spec.md(2026-12-23 複查)
//   ColorMatrix N/A — 只有一種顏色(--tooltip 底、內層固定 data-theme="dark"),淺色與深色的色值列在 Inspector 的 Token Details。
//   SizeMatrix N/A — 沒有 size prop;字級、內距與 280px 上限列在 Inspector 的 Token Details。
//   StateBehavior N/A — 只有出現與消失:方向、換邊與動畫在 Inspector 切 side 就看得到,首次等待與連續查看寫在 Overview「連續查看提示」。
import type { Meta } from '@storybook/react-vite'
import { useState } from 'react'
import { Download, Settings } from 'lucide-react'
import { fn } from 'storybook/test'
import { Tooltip, TooltipContent, TooltipTrigger } from './tooltip'
import { Button } from '../Button/button'
import { SegmentedControl, SegmentedControlItem } from '@/design-system/components/SegmentedControl/segmented-control'
import { DocTable, DocText, PropRow, SpecLabel, Swatch, Td, Th, TkVal, ZONE_COLORS } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'
import { ExampleSection, ExampleStack, StoryLink, TutorialList } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/Tooltip/設計規格',
  parameters: { layout: 'padded' },
}
export default meta

/* Zone colors for blueprint */
const Z = {
  pad:     ZONE_COLORS.lime,
  content: ZONE_COLORS.purple,
  gap:     ZONE_COLORS.amber,
  trigger: ZONE_COLORS.blue,
  dim:     ZONE_COLORS.dim,
}

const BpZone = ({ w, h, color, label, sub }: { w: number; h?: number; color: typeof Z.pad; label: string; sub?: string }) => (
  <div className="flex flex-col items-center justify-center shrink-0 gap-0.5 px-1 whitespace-nowrap"
    style={{ minWidth: w, height: h ?? '100%', background: color.bg, borderLeft: `1.5px dashed ${color.border}`, borderRight: `1.5px dashed ${color.border}` }}>
    <span className="text-caption font-mono font-bold" style={{ color: color.text }}>{label}</span>
    {sub && <span className="text-caption font-mono" style={{ color: color.text }}>{sub}</span>}
  </div>
)

/* ═══════════════════════════════════════════════════════════════════════════
   1. 元件總覽
   ═══════════════════════════════════════════════════════════════════════════ */

export const Overview = {
  name: '元件總覽',
  render: () => (
    <ExampleStack>
      {/* Anatomy */}
      <ExampleSection title="觸發點與提示" description='TooltipTrigger 指定觸發點，sideOffset 控制間距。TooltipContent 以 data-theme="dark" 讓子元素配合深色背景。'>
        <div className="flex gap-8 items-start">
          {/* Anatomy diagram */}
          <div className="flex flex-col items-center gap-0">
            {/* Content */}
            <div className="inline-flex items-center border-2 border-dashed border-primary/30 rounded-md px-3 py-2">
              {[
                { name: 'Content', color: 'info' },
              ].map((s) => (
                <span key={s.name} className="rounded px-2 py-1 text-caption font-mono border border-dashed"
                  style={{ borderColor: `var(--${s.color})`, backgroundColor: `var(--${s.color}-subtle)`, color: `var(--${s.color}-text)` }}>{s.name}</span>
              ))}
            </div>
            {/* sideOffset */}
            <div className="flex flex-col items-center py-1">
              <SpecLabel mono>sideOffset 8px</SpecLabel>
              <div className="w-px h-3 bg-divider" />
            </div>
            {/* Trigger */}
            <ExampleGroup align="center">
              <div className="inline-flex items-center border-2 border-dashed rounded-md px-3 py-2"
                style={{ borderColor: 'var(--success)' }}>
                <span className="rounded px-2 py-1 text-caption font-mono border border-dashed"
                  style={{ borderColor: 'var(--success)', backgroundColor: 'var(--success-subtle)', color: 'var(--success-text)' }}>Trigger</span>
              </div>
              <SpecLabel mono>asChild — 套用至子元件</SpecLabel>
            </ExampleGroup>
          </div>

          {/* Live example */}
          <div className="flex flex-col gap-2 items-start">
            <SpecLabel strong>即時預覽</SpecLabel>
            {/* 觸發點是一個真的動作(按了記到 Actions 面板),Tooltip 補一句非必要的說明;只給資訊的 ⓘ 改用 FieldLabel info(tooltip.principles「使用指引」) */}
            <Tooltip defaultOpen>
              <TooltipTrigger asChild>
                <Button variant="tertiary" startIcon={Download} size="sm" onClick={fn().mockName('下載對帳單')}>下載對帳單</Button>
              </TooltipTrigger>
              {/* 預設打開:放右側,不蓋住上方的「即時預覽」標籤與說明 */}
              <TooltipContent side="right">PDF 格式，含本月全部撥款紀錄</TooltipContent>
            </Tooltip>
          </div>
        </div>
      </ExampleSection>

      {/* Composition parts */}
      <ExampleSection title="組合零件">
        <DocTable align="middle">
            <thead><tr><Th>零件</Th><Th>元素</Th><Th>說明</Th></tr></thead>
            <tbody>
              {[
                ['TooltipProvider', '<TooltipPrimitive.Provider>', '全站共用一個，控制連續查看提示時可略過延遲的時間'],
                ['Tooltip', '<TooltipPrimitive.Root>', '管理單一提示的開關與首次延遲，延遲設定優先於 Provider'],
                ['TooltipTrigger', '<TooltipPrimitive.Trigger>', '用 asChild 將事件交給可聚焦的子元素'],
                ['TooltipContent', '<TooltipPrimitive.Content>', '浮動內容區，透過 Portal 渲染'],
              ].map(([part, el, desc]) => (
                <tr key={part}><Td mono>{part}</Td><Td mono>{el}</Td><Td>{desc}</Td></tr>
              ))}
            </tbody>
          </DocTable>
      </ExampleSection>

      {/* Props */}
      <ExampleSection title="Props（TooltipContent）">
        <DocTable>
            <thead><tr><Th>Prop</Th><Th>Type</Th><Th>Default</Th><Th>說明</Th></tr></thead>
            <tbody>
              {[
                ['side', "'top'|'right'|'bottom'|'left'", "'top'", '浮動方向'],
                ['sideOffset', 'number', '8', '與觸發器的間距（px）'],
                ['align', "'start'|'center'|'end'", "'center'", '沿 side 軸的對齊'],
                ['className', 'string', '—', '額外 CSS class'],
                ['children', 'ReactNode', '—', '提示文字，空值時不顯示浮層'],
              ].map(([p, t, d, desc]) => (
                <tr key={p}><Td mono>{p}</Td><Td mono>{t}</Td><Td mono>{d}</Td><Td>{desc}</Td></tr>
              ))}
            </tbody>
          </DocTable>
      </ExampleSection>

      <ExampleSection title="連續查看提示" paragraph>
        <DocText>首次停留 500ms 後顯示（<code>delayDuration</code>）。關閉後 300ms 內移到下一個觸發點，提示立即出現（<code>skipDelayDuration</code>）。超過這段時間就要重新等待。</DocText>
      </ExampleSection>
    </ExampleStack>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   2. 元件檢閱器
   ═══════════════════════════════════════════════════════════════════════════ */

type SideKey = 'top' | 'right' | 'bottom' | 'left'

const InspectorInner = () => {
  const [side, setSide] = useState<SideKey>('top')

  return (
    <div className="flex flex-col gap-[var(--layout-space-loose)]">
      {/* Controls — 互斥切換消費 SegmentedControl(segmented-control.spec.md「何時用」2–5 個互斥選項;
          取代手刻 Tab:它靜止借 neutral-hover、hover 借 neutral-active,是 color.spec.md 成對 token 的錯配) */}
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center gap-2">
          <SpecLabel className="w-16 shrink-0">Side</SpecLabel>
          <SegmentedControl size="sm" aria-label="Side" value={side} onValueChange={(v) => setSide(v as SideKey)}>
            {(['top', 'right', 'bottom', 'left'] as const).map((s) => <SegmentedControlItem key={s} value={s}>{s}</SegmentedControlItem>)}
          </SegmentedControl>
        </div>
      </div>

      {/* Preview + Panel */}
      <div className="spec-inspector flex gap-[var(--layout-space-loose)] items-start">
        {/* Left: live preview */}
        <div className="flex flex-col gap-[var(--layout-space-loose)] min-w-[340px]">
          {/* @layout-space-magic-ok: 上下 64px 是留給展開的提示框的位置(提示框浮在按鈕外面),左右照 layoutSpace.spec.md 規則 1 */}
          <div className="px-[var(--layout-space-loose)] py-16 rounded-md bg-canvas border border-divider flex items-center justify-center">
            {/* key:換方向就重新掛上,提示才會在新的一側打開(defaultOpen 只看第一次掛上) */}
            <Tooltip key={side} defaultOpen>
              <TooltipTrigger asChild>
                <Button variant="tertiary" startIcon={Settings} size="sm" onClick={fn().mockName('開啟欄位設定')}>欄位設定</Button>
              </TooltipTrigger>
              <TooltipContent side={side}>顯示與排序</TooltipContent>
            </Tooltip>
          </div>

          {/* Blueprint: Content internal structure */}
          <div className="flex flex-col gap-2">
            <SpecLabel strong>Content 內部結構</SpecLabel>
            <SpecLabel as="div" className="flex items-center gap-4">
              {[{ c: Z.pad, l: '水平內距' }, { c: Z.content, l: '文字' }, { c: Z.gap, l: '垂直內距' }].map(({ c, l }) => (
                <span key={l} className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-sm" style={{ background: c.bg, border: `1px dashed ${c.border}` }} />
                  <SpecLabel strong style={{ color: c.text }}>{l}</SpecLabel>
                </span>
              ))}
            </SpecLabel>
            <div className="flex items-center">
              <div className="flex items-center rounded-md overflow-hidden" style={{ height: 44, outline: `2px solid ${Z.dim.outline}` }}>
                <BpZone w={44} color={Z.pad} label="px-3" sub="12px" />
                <BpZone w={80} color={Z.content} label="text-body" sub="14px" />
                <BpZone w={44} color={Z.pad} label="px-3" sub="12px" />
              </div>
              <div className="ml-3 flex items-center" style={{ height: 44 }}>
                <svg width="10" height="44" className="shrink-0">
                  <line x1="5" y1="2" x2="5" y2="42" stroke={Z.dim.text} strokeWidth="1" />
                  <line x1="1" y1="2" x2="9" y2="2" stroke={Z.dim.text} strokeWidth="1.5" />
                  <line x1="1" y1="42" x2="9" y2="42" stroke={Z.dim.text} strokeWidth="1.5" />
                </svg>
                <div className="ml-1.5"><TkVal token="py-2" value="8px top + 8px bottom" /></div>
              </div>
            </div>
          </div>
        </div>

        {/* Right: token panel */}
        <div className="flex flex-col gap-0 min-w-[260px] border border-divider rounded-md overflow-hidden">
          <div className="px-3 py-2 bg-surface-raised border-b border-divider">
            <SpecLabel strong>Token Details</SpecLabel>
          </div>

          <div className="px-3 py-1">
            <PropRow label="bg" dot="var(--tooltip)">
              <span className="inline-flex items-center gap-2">
                <Swatch value="--tooltip" size="md" />
                <span>--tooltip</span>
              </span>
              <SpecLabel as="div">light: --color-neutral-9-opaque</SpecLabel>
              <SpecLabel as="div">dark: --color-neutral-5-opaque</SpecLabel>
            </PropRow>
            <PropRow label="text">
              <TkVal token="text-on-emphasis" value="白色（深底反白文字）" />
            </PropRow>
            <PropRow label="font">
              <TkVal token="text-body" value="14px / font-normal" />
            </PropRow>
            <PropRow label="padding-x">
              <TkVal token="px-3" value="12px" />
            </PropRow>
            <PropRow label="padding-y">
              <TkVal token="py-2" value="8px" />
            </PropRow>
            <PropRow label="radius">
              <TkVal token="rounded-md" value="4px (--radius-md)" />
            </PropRow>
            <PropRow label="max-width">
              <TkVal token="max-w-[280px]" value="280px" />
            </PropRow>
            <PropRow label="sideOffset">
              <TkVal token="sideOffset={8}" value="8px" />
            </PropRow>
            <PropRow label="collision">
              <TkVal token="collisionPadding={8}" value="離視窗邊緣 8px，不夠就換到對側" />
            </PropRow>
            <PropRow label="motion">
              <TkVal token="fade-in-0 zoom-in-95" value="從觸發點那一側滑入 8px，離場淡出縮小" />
            </PropRow>
            <PropRow label="shadow">
              <TkVal token="--elevation-200" />
            </PropRow>
            <PropRow label="z-index">
              <TkVal token="z-[70]" value="70" />
            </PropRow>
            <PropRow label="theme">
              <span>data-theme="dark" (inner wrapper)</span>
            </PropRow>
          </div>
        </div>
      </div>
    </div>
  )
}

export const Inspector = {
  name: '元件檢閱器',
  render: () => (
    <ExampleSection
      title="切換方向"
      description={<>切換 side，提示會在新的一側打開。靠近視窗邊緣放不下時，自動換到對側。控制項停用時要說明原因，見 Button 的<StoryLink kind="Design System/Components/Button/展示" name="停用">停用</StoryLink>。</>}
    >
      <InspectorInner />
    </ExampleSection>
  ),
}

// ── Accessibility ─────────────────────────────────────────────────────────
// 2026-05-17 ship per audit Dim 13(story-rules.md 6-canonical 含 Accessibility)
export const Accessibility = {
  name: '無障礙與鍵盤',
  render: () => (
    <ExampleSection title="鍵盤與讀屏" paragraph>
      <TutorialList>
        <li>按 Tab 聚焦時立刻顯示提示，不用等待，焦點和焦點框都留在觸發點。按 Esc 關閉，或按 Tab 移往下一項。</li>
        <li>在觸控螢幕上按住觸發點，等同滑鼠停在上面。點一下則直接執行，不出現提示。</li>
        <li>觸發點以 <code>aria-describedby</code> 連到 <code>role="tooltip"</code>。若提示與讀屏名稱相同，省略這份描述，保留原有描述。</li>
      </TutorialList>
      <DocText><a href="https://www.radix-ui.com/primitives/docs/components/tooltip#accessibility" target="_blank" rel="noreferrer">Radix 鍵盤操作說明</a></DocText>
    </ExampleSection>
  ),
}
