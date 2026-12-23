// @anatomy-rationale: (2026-12-23 複查)
//   SizeMatrix N/A — 軌道高度固定 4px、沒有尺寸可選,寫在 Overview 的說明與 Inspector 的面板。
//   StateBehavior N/A — 進度條不能互動:三種狀態的顏色在 ColorMatrix,右側四種內容在 Inspector 切換。
import type { Meta } from '@storybook/react-vite'
import { useState } from 'react'
import { X } from 'lucide-react'
import { ProgressBar } from './progress-bar'
import { Button } from '@/design-system/components/Button/button'
import { SegmentedControl, SegmentedControlItem } from '@/design-system/components/SegmentedControl/segmented-control'
import { Slider } from '@/design-system/components/Slider/slider'
import { DocTable, DocText, PropGroupTitle, PropRow, SpecLabel, Td, Th, TokenCell } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ExampleSection, ExampleStack, TutorialList } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/ProgressBar/設計規格',
  parameters: { layout: 'padded' },
}
export default meta

/* ═══════════════════════════════════════════════════════════════════════════
   Types & Data (與 progress-bar.tsx 的 cva 對應表一致)
   ═══════════════════════════════════════════════════════════════════════════ */

type StatusKey = 'inProgress' | 'success' | 'error'
type AffixKey = 'none' | 'value' | 'status-icon' | 'cancel'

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
    <ExampleStack>
      <ExampleSection title="軌道、填色與右側內容" description={<>軌道高 4px，填色寬度依 value 決定。有右側內容時，進度條占用扣除內容和 <code>gap-2</code> 後的剩餘寬度。</>}>
        <ProgressBar value={45} affix="value" aria-label="報表匯出進度" />
      </ExampleSection>
      {/* Props 速查 */}
      <ExampleSection title="Props">
        <DocTable>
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
          </DocTable>
      </ExampleSection>
    </ExampleStack>
  ),
}

/* ═══════════════════════════════════════════════════════════════════════════
   2. 元件檢閱器
   ═══════════════════════════════════════════════════════════════════════════ */

const InspectorInner = () => {
  const [status, setStatus] = useState<StatusKey>('inProgress')
  const [affix, setAffix] = useState<AffixKey>('value')
  const [value, setValue] = useState(45)
  const [cancelled, setCancelled] = useState(false) // 按過取消鈕;改任一項設定就重來

  const sTok = STATUS_TOKEN[status]
  const hasIcon = affix === 'status-icon' && status !== 'inProgress'
  const hasAffix = affix === 'value' || affix === 'cancel' || hasIcon
  const trackHeightPx = 4  // 固定(無 size prop)
  const affixNode =
    affix === 'value' ? ('value' as const) :
    affix === 'status-icon' ? ('status-icon' as const) :
    affix === 'cancel' ? <Button variant="text" size="xs" iconOnly startIcon={X} aria-label="取消匯出" onClick={() => setCancelled(true)} /> :
    undefined

  return (
    <div className="flex flex-col gap-[var(--layout-space-loose)]">
      {/* Controls — 互斥切換消費 SegmentedControl(segmented-control.spec.md「何時用」2–5 個互斥選項;
          取代手刻 Tab:它靜止借 neutral-hover、hover 借 neutral-active,是 color.spec.md 成對 token 的錯配) */}
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center gap-2">
          <SpecLabel className="w-16 shrink-0">狀態</SpecLabel>
          <SegmentedControl size="sm" aria-label="狀態" value={status} onValueChange={(v) => { setStatus(v as StatusKey); setCancelled(false) }}>
            {STATUSES.map((s) => <SegmentedControlItem key={s} value={s}>{s}</SegmentedControlItem>)}
          </SegmentedControl>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SpecLabel className="w-16 shrink-0">右側內容</SpecLabel>
          <SegmentedControl size="sm" aria-label="右側內容" value={affix} onValueChange={(v) => { setAffix(v as AffixKey); setCancelled(false) }}>
            <SegmentedControlItem value="none">none</SegmentedControlItem>
            <SegmentedControlItem value="value">value</SegmentedControlItem>
            <SegmentedControlItem value="status-icon">status-icon</SegmentedControlItem>
            <SegmentedControlItem value="cancel">取消按鈕</SegmentedControlItem>
          </SegmentedControl>
        </div>
        <div className="flex items-center gap-2">
          <SpecLabel className="w-16 shrink-0">進度</SpecLabel>
          {/* 原生 range 換 DS Slider(稽核 E1 native-control:story 不用原生控件) */}
          <Slider min={0} max={100} value={[value]} onValueChange={([v]) => { setValue(v ?? 0); setCancelled(false) }} className="w-[240px] min-w-0" aria-label="調整進度值" />
          <SpecLabel mono className="tabular-nums w-10">{value}%</SpecLabel>
        </div>
      </div>

      {/* Preview + Panel */}
      <div className="spec-inspector flex flex-wrap gap-[var(--layout-space-loose)] items-start">
        {/* Left: preview */}
        <div className="flex flex-col gap-[var(--layout-space-loose)] w-[360px] max-w-full">
          <div className="p-[var(--layout-space-loose)] rounded-md bg-canvas border border-divider">
            {cancelled
              ? <span className="text-caption text-fg-secondary">已取消匯出</span>
              : <ProgressBar value={value} status={status} affix={affixNode} aria-label="即時預覽進度" />}
          </div>

          <DocText>
            {cancelled
              ? '改任一項設定，進度條就會回來。'
              : hasAffix
                ? '先扣除右側內容和間距，再依剩餘寬度計算進度。'
                : affix === 'status-icon'
                  ? '進行中沒有狀態圖示，軌道會占滿整行。'
                  : '軌道占滿整行。'}
          </DocText>
        </div>

        {/* Right: inspect panel */}
        <div className="w-[300px] max-w-full border border-divider rounded-md bg-surface overflow-hidden">
          <div className="px-4 py-2.5 border-b border-divider bg-neutral-hover">
            <SpecLabel tone="foreground" strong>目前規格</SpecLabel>
          </div>

          <div className="px-4 py-1">
            <PropGroupTitle>色彩</PropGroupTitle>
            <PropRow label="填色"><TokenCell token={sTok.fill} /></PropRow>
            <PropRow label="軌道"><TokenCell token="--secondary" /></PropRow>
            {hasIcon && (
              <PropRow label="圖示色"><TokenCell token={sTok.affixIcon!} /></PropRow>
            )}
          </div>

          <div className="px-4 py-1">
            <PropGroupTitle>尺寸與間距</PropGroupTitle>
            <PropRow label="軌道高度">{trackHeightPx}px（固定）</PropRow>
            <PropRow label="填色寬度">{`${value}%`}</PropRow>
            {hasAffix && (
              <>
                <PropRow label="右側間距">gap-2（8px）</PropRow>
                <PropRow label="軌道寬度">flex-1 min-w-0</PropRow>
              </>
            )}
          </div>

          <div className="px-4 py-1 pb-3">
            <PropGroupTitle>樣式與朗讀</PropGroupTitle>
            <PropRow label="圓角">rounded-full（軌道與填色）</PropRow>
            <PropRow label="過渡動畫">寬度與顏色 300ms，偏好減少動態效果時取消</PropRow>
            <PropRow label="朗讀">role=progressbar · aria-valuenow={value}</PropRow>
            {affix === 'value' && (
              <PropRow label="百分比">四捨五入為整數 · text-caption · tabular-nums · text-foreground</PropRow>
            )}
            {hasIcon && (
              <PropRow label="圖示">16px · shrink-0</PropRow>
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
    <ExampleSection title="元件檢閱器" description="拖動滑桿調整進度，再切換狀態和右側內容，觀察填色寬度與顏色。選「取消按鈕」後可以直接按下它。">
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
      <ExampleSection title="Status × Token 對照" description="軌道顏色固定，成功和失敗時可在右側顯示同色圖示。">
      <DocTable align="middle">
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
        </DocTable>
      </ExampleSection>

    </ExampleStack>
  ),
}

export const Accessibility = {
  name: '無障礙與鍵盤',
  render: () => (
    <ExampleSection title="無障礙設計" paragraph>
      <TutorialList>
        <li>每條進度都要能辨識工作名稱，例如 <code>aria-label="報表匯出進度"</code>。元件會設定 <code>role="progressbar"</code> 和 aria-valuenow、aria-valuemin（0）、aria-valuemax（100）。</li>
        <li>需要補充單位時，可以提供 <code>aria-valuetext="已匯出 45 筆，共 100 筆"</code>。</li>
        <li>進度條本身不取得焦點，右側的取消按鈕可用鍵盤操作。</li>
      </TutorialList>
    </ExampleSection>
  ),
}
