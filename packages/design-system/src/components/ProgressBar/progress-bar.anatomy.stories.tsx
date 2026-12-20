// @benchmark-unverified-blanket: file-level retraction per M22 (d) — claims herein not individually URL-cited; treat as unverified visual/usage rumor unless retrofit per-claim. Hook escape preserved.
// @anatomy-rationale:
//   SizeMatrix N/A — Track 高度固定 4px(無 size prop),與 Material / Carbon /
//     Atlassian 共識一致(progress bar 是 micro-indicator,size 由 affix 文字 /
//     icon 決定行高,track 本體不縮放)。
//   StateBehavior represented as AffixBehavior — ProgressBar 的非互動元件,沒
//     有 hover / focus / active / disabled。實際「狀態」是 status prop(inProgress /
//     success / error)的色彩切換已於 ColorMatrix 展示;affix 三種模式(value /
//     status-icon / ReactNode)的行為差異由 AffixBehavior(4.)涵蓋。
import type { Meta } from '@storybook/react-vite'
import { useState } from 'react'
import { X } from 'lucide-react'
import { ProgressBar } from './progress-bar'
import { Button } from '@/design-system/components/Button/button'
import { SegmentedControl, SegmentedControlItem } from '@/design-system/components/SegmentedControl/segmented-control'
import { Slider } from '@/design-system/components/Slider/slider'
import { H3, Desc, Th, Td, TokenCell } from '@/design-system/stories-helpers/anatomy/anatomy-utils'

const meta: Meta = {
  title: 'Design System/Components/ProgressBar/設計規格',
  parameters: { layout: 'padded' },
}
export default meta

/* ═══════════════════════════════════════════════════════════════════════════
   Types & Data (與 progress-bar.tsx 的 cva 對應表一致)
   ═══════════════════════════════════════════════════════════════════════════ */

type StatusKey = 'inProgress' | 'success' | 'error'
type AffixKey = 'none' | 'value' | 'status-icon'

const STATUSES: StatusKey[] = ['inProgress', 'success', 'error']

const STATUS_TOKEN: Record<StatusKey, { fill: string; desc: string; affixIcon?: string }> = {
  inProgress: { fill: '--info', desc: '匯出中' },
  success: { fill: '--success', desc: '匯出完成', affixIcon: '--success' },
  error:   { fill: '--error',   desc: '匯出失敗', affixIcon: '--error' },
}

/* ═══════════════════════════════════════════════════════════════════════════
   1. 元件總覽
   ═══════════════════════════════════════════════════════════════════════════ */

export const Overview = {
  name: '元件總覽',
  render: () => (
    <div className="flex flex-col gap-10">
      <div>
        <H3>軌道、填色與右側內容</H3>
        <Desc>軌道高 4px，填色寬度依 value 決定。有右側內容時，進度條占用扣除內容和 <code>gap-2</code> 後的剩餘寬度。</Desc>
        <ProgressBar value={45} affix="value" aria-label="報表匯出進度" />
      </div>
      <div>
        <H3>Status 一覽</H3>
        <div className="flex flex-col gap-3">
          {STATUSES.map((s) => (
            <div key={s} className="flex items-center gap-4">
              <div className="w-28 shrink-0">
                <ProgressBar value={s === 'success' ? 100 : s === 'error' ? 60 : 45} status={s} aria-label={STATUS_TOKEN[s].desc} />
              </div>
              <span className="font-mono text-caption w-20 text-fg-secondary">{s}</span>
              <span className="text-caption text-fg-secondary">{STATUS_TOKEN[s].desc}</span>
            </div>
          ))}
        </div>
      </div>
      {/* Props 速查 */}
      <div>
        <H3>Props</H3>
        <div className="overflow-x-auto">
          <table className="text-caption border-collapse">
            <thead>
              <tr>
                <Th>Prop</Th>
                <Th>Type</Th>
                <Th>Default</Th>
                <Th>說明</Th>
              </tr>
            </thead>
            <tbody>
              {[
                ['value', 'number (0-100)', '—', '超出範圍的值限制在 0 到 100 之間'],
                ['status', "'inProgress' | 'success' | 'error'", "'inProgress'", '決定填色和狀態圖示'],
                ['affix', "'value' | 'status-icon' | ReactNode", '—', '右側百分比、狀態圖示或自訂內容'],
              ].map(([p, t, d, desc]) => (
                <tr key={p}>
                  <Td mono>{p}</Td>
                  <Td mono>{t}</Td>
                  <Td mono>{d}</Td>
                  <Td>{desc}</Td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   2. 元件檢閱器
   ═══════════════════════════════════════════════════════════════════════════ */

const PropRow = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="flex items-start gap-3 py-2 border-b border-divider last:border-b-0">
    <span className="text-[11px] text-fg-muted font-medium w-[72px] shrink-0 pt-0.5">{label}</span>
    <div className="flex-1 text-[12px] font-mono text-fg-secondary">{children}</div>
  </div>
)

const InspectorInner = () => {
  const [status, setStatus] = useState<StatusKey>('inProgress')
  const [affix, setAffix] = useState<AffixKey>('value')
  const [value, setValue] = useState(45)

  const sTok = STATUS_TOKEN[status]
  const trackHeightPx = 4  // 固定(無 size prop)
  const affixNode =
    affix === 'value' ? ('value' as const) :
    affix === 'status-icon' ? ('status-icon' as const) :
    undefined

  return (
    <div className="flex flex-col gap-6">
      {/* Controls — 互斥切換消費 SegmentedControl(segmented-control.spec.md「何時用」2–5 個互斥選項;
          取代手刻 Tab:它靜止借 neutral-hover、hover 借 neutral-active,是 color.spec.md 成對 token 的錯配) */}
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-fg-muted w-16 shrink-0">Status</span>
          <SegmentedControl size="sm" aria-label="Status" value={status} onValueChange={(v) => setStatus(v as StatusKey)}>
            {STATUSES.map((s) => <SegmentedControlItem key={s} value={s}>{s}</SegmentedControlItem>)}
          </SegmentedControl>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-fg-muted w-16 shrink-0">Affix</span>
          <SegmentedControl size="sm" aria-label="Affix" value={affix} onValueChange={(v) => setAffix(v as AffixKey)}>
            <SegmentedControlItem value="none">none</SegmentedControlItem>
            <SegmentedControlItem value="value">value</SegmentedControlItem>
            <SegmentedControlItem value="status-icon">status-icon</SegmentedControlItem>
          </SegmentedControl>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-fg-muted w-16 shrink-0">Value</span>
          {/* 原生 range 換 DS Slider(稽核 E1 native-control:story 不用原生控件) */}
          <Slider min={0} max={100} value={[value]} onValueChange={([v]) => setValue(v ?? 0)} className="w-[240px]" aria-label="調整進度值" />
          <span className="text-[11px] font-mono text-fg-secondary tabular-nums w-10">{value}%</span>
        </div>
      </div>

      {/* Preview + Panel */}
      <div className="flex gap-6 items-start">
        {/* Left: preview */}
        <div className="flex flex-col gap-5 min-w-[360px]">
          <div className="px-6 py-10 rounded-md bg-canvas border border-divider">
            <ProgressBar value={value} status={status} affix={affixNode} aria-label="即時預覽進度" />
          </div>

          {/* Blueprint:顯示 track 高度 + fill 寬度 */}
          <div className="flex flex-col gap-2">
            <span className="text-[10px] text-fg-muted font-medium">Blueprint</span>
            <div className="relative rounded-md overflow-hidden bg-[rgba(253,218,158,0.3)] border-2 border-dashed border-[rgba(218,165,60,0.6)] px-2 py-3">
              <div className="relative">
                <div className="rounded-full bg-secondary overflow-hidden" style={{ height: trackHeightPx }}>
                  <div className="h-full rounded-full transition-all duration-300"
                    style={{ width: `${value}%`, backgroundColor: `var(${sTok.fill})` }} />
                </div>
                <span className="absolute left-0 -bottom-5 text-[10px] font-mono text-fg-muted">
                  track h={trackHeightPx}px · fill {value}%
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Right: inspect panel */}
        <div className="w-[300px] shrink-0 border border-divider rounded-md bg-surface overflow-hidden">
          <div className="px-4 py-2.5 border-b border-divider bg-neutral-hover">
            <span className="text-[12px] font-semibold text-foreground">Inspect</span>
          </div>

          <div className="px-4 py-1">
            <div className="py-2 border-b border-divider">
              <span className="text-[10px] font-semibold text-fg-muted uppercase tracking-wider">Color</span>
            </div>
            <PropRow label="Fill"><TokenCell token={sTok.fill} /></PropRow>
            <PropRow label="Track"><TokenCell token="--secondary" /></PropRow>
            {affix === 'status-icon' && status !== 'inProgress' && (
              <PropRow label="Affix"><TokenCell token={sTok.affixIcon!} /></PropRow>
            )}
          </div>

          <div className="px-4 py-1">
            <div className="py-2 border-b border-divider">
              <span className="text-[10px] font-semibold text-fg-muted uppercase tracking-wider">Layout</span>
            </div>
            <PropRow label="高度">{trackHeightPx}px(固定,無 size prop)</PropRow>
            <PropRow label="Fill width">{`${value}%`}</PropRow>
            {affix !== 'none' && (
              <>
                <PropRow label="Wrapper">flex items-center gap-2</PropRow>
                <PropRow label="Bar container">flex-1 min-w-0</PropRow>
              </>
            )}
          </div>

          <div className="px-4 py-1 pb-3">
            <div className="py-2 border-b border-divider">
              <span className="text-[10px] font-semibold text-fg-muted uppercase tracking-wider">Style</span>
            </div>
            <PropRow label="Radius">rounded-full(track & fill)</PropRow>
            <PropRow label="Transition">all 300ms(fill width + status color)</PropRow>
            <PropRow label="A11y">role=progressbar · aria-valuenow=value</PropRow>
            {affix === 'value' && (
              <PropRow label="Value text">text-caption · tabular-nums · text-foreground</PropRow>
            )}
            {affix === 'status-icon' && (
              <PropRow label="Icon">16px · shrink-0</PropRow>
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
    // H3 / Desc 自己帶下方距離(anatomy-utils:標題 ↔ 說明 2px、標題區 → 內容 loose),外層不再加 gap(A-S1 同一段距離只由一層給)
    <div>
      <H3>元件檢閱器</H3>
      <Desc>
        拖動滑桿調整進度，再切換狀態，觀察填色寬度與顏色。
      </Desc>
      <InspectorInner />
    </div>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   3. 色彩對照表
   ═══════════════════════════════════════════════════════════════════════════ */

export const ColorMatrix = {
  name: '色彩對照表',
  render: () => (
    <div className="flex flex-col gap-8">
      {/* H3 / Desc 自己帶下方距離,放在沒有 gap 的那一層(A-S1 同一段距離只由一層給) */}
      <div>
      <H3>Status × Token 對照</H3>
      <Desc>軌道顏色固定，成功和失敗時可在右側顯示同色圖示。</Desc>
      <div className="overflow-x-auto">
        <table className="border-collapse text-caption">
          <thead>
            <tr>
              <Th>Status</Th>
              <Th>預覽</Th>
              <Th>Track</Th>
              <Th>Fill</Th>
              <Th>Affix icon</Th>
            </tr>
          </thead>
          <tbody>
            {STATUSES.map((s) => (
              <tr key={s}>
                <Td mono>{s}</Td>
                <Td>
                  <div className="w-[180px]">
                    <ProgressBar value={s === 'success' ? 100 : 60} status={s} affix="status-icon" aria-label={STATUS_TOKEN[s].desc} />
                  </div>
                </Td>
                <Td><TokenCell token="--secondary" /></Td>
                <Td><TokenCell token={STATUS_TOKEN[s].fill} /></Td>
                <Td>
                  {STATUS_TOKEN[s].affixIcon
                    ? <TokenCell token={STATUS_TOKEN[s].affixIcon!} />
                    : <span className="text-fg-muted">—</span>}
                </Td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      </div>

    </div>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   4. Affix 行為
   ═══════════════════════════════════════════════════════════════════════════ */

/** Affix 行為的取消鈕:真的取消(稽核 E1:互動示範本來就要能動;user 2026-09-08 F-S2) */
function CancellableUpload() {
  const [cancelled, setCancelled] = useState(false)
  if (cancelled) return <span className="text-caption text-fg-secondary">已取消下載</span>
  return (
    <ProgressBar
      value={42}
      status="inProgress"
      aria-label="下載報表進度"
      affix={<Button variant="text" size="xs" iconOnly startIcon={X} aria-label="取消下載" onClick={() => setCancelled(true)} />}
    />
  )
}

export const AffixBehavior = {
  name: '進度條右側的內容',
  render: () => (
    <div>
      <H3>百分比、狀態圖示與自訂操作</H3>
      <Desc>affix 設為 value 時，讀數四捨五入為整數。設為 status-icon 時，成功與失敗分別顯示 16px 的勾與叉，進行中則省略圖示和間距。</Desc>
      <div className="flex flex-col gap-[var(--layout-space-loose)] max-w-md">
        <ProgressBar value={45.6} affix="value" aria-label="報表匯出進度" />
        <ProgressBar value={100} status="success" affix="status-icon" aria-label="報表匯出完成" />
        <CancellableUpload />
      </div>
    </div>
  ),
}

export const Accessibility = {
  name: '無障礙與鍵盤',
  render: () => (
    <div className="max-w-3xl text-body text-fg-secondary">
      <h3 className="text-h5 text-foreground mb-[var(--layout-space-tight)]">無障礙設計</h3>
      <ul className="ml-5 list-disc space-y-1">
        <li>每條進度都要能辨識工作名稱，例如 <code>aria-label="報表匯出進度"</code>。元件會設定 <code>role="progressbar"</code> 和 aria-valuenow、aria-valuemin（0）、aria-valuemax（100）。</li>
        <li>需要補充單位時，可以提供 <code>aria-valuetext="已匯出 45 筆，共 100 筆"</code>。</li>
        <li>進度條本身不取得焦點，右側的取消按鈕可用鍵盤操作。</li>
      </ul>
    </div>
  ),
}
