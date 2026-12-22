// @anatomy-rationale:
//   ColorMatrix N/A — AspectRatio 是 pure layout primitive,bg / radius 由
//     consumer 透過 className 決定,本身無色彩 token。
//   SizeMatrix N/A — 寬度由父層決定、高度由 ratio 算出;非離散 size tier。
//     5 個 DS 標準 ratio 由 StandardRatios 涵蓋。
//   StateBehavior N/A — 容器 primitive 無 hover / focus / active 狀態。
import React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { AspectRatio } from './aspect-ratio'
import { SegmentedControl, SegmentedControlItem } from '@/design-system/components/SegmentedControl/segmented-control'
import { DocTable, DocText, SpecLabel, Td, Th } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ExampleSection } from '@/design-system/stories-helpers/examples/tutorial-page'
import { ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'

/**
 * AspectRatio 設計規格——固定長寬比容器 primitive。
 *
 * 本元件極薄(Radix AspectRatio passthrough),無 variant / size / color token。
 * 結構僅:container 鎖 ratio + children 填滿。因此 anatomy 保留 Overview + Inspector
 * + 元件特有 StandardRatios(DS 慣用 5 ratio)+ Accessibility(2026-05-17 Dim 13)
 * ——無 ColorMatrix / SizeMatrix / StateBehavior,rationale 詳見
 * `aspect-ratio.spec.md`「為何無 ColorMatrix / SizeMatrix / StateBehavior」段。
 */

const meta: Meta = {
  title: 'Design System/Components/AspectRatio/設計規格',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

// ── Overview ──────────────────────────────────────────────────────────────────

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <ExampleSection title="比例框的尺寸" description="外框寬度跟隨父層，高度等於寬度除以 ratio。例如寬 320px、比例 16:9 時，高度是 180px。">
      <DocTable>
          <thead><tr><Th>屬性</Th><Th>型別</Th><Th>預設值</Th><Th>作用</Th></tr></thead>
          <tbody>
            <tr><Td mono>ratio</Td><Td mono>number</Td><Td mono>1</Td><Td>寬除以高，請傳入正數。</Td></tr>
            <tr><Td mono>asChild</Td><Td mono>boolean</Td><Td mono>false</Td><Td>以唯一的子元素取代內層容器，外層仍保留比例。</Td></tr>
            <tr><Td mono>className</Td><Td mono>string</Td><Td mono>—</Td><Td>套在內層容器，可設定底色、圓角與溢出裁切。</Td></tr>
            <tr><Td mono>children</Td><Td mono>ReactNode</Td><Td mono>—</Td><Td>內容不會自動填滿。圖片可用 <code>w-full h-full object-cover</code>。</Td></tr>
          </tbody>
        </DocTable>
    </ExampleSection>
  ),
}

// ── Inspector ─────────────────────────────────────────────────────────────────

// 固定同一張原圖，切換比例時只改變裁切範圍。
const PHOTO = 'https://picsum.photos/seed/demo-558/600/450'
const RATIO_PRESETS = [
  { label: '16/9', value: 16 / 9 },
  { label: '4/3', value: 4 / 3 },
  { label: '1/1', value: 1 },
  { label: '3/4', value: 3 / 4 },
  { label: '21/9', value: 21 / 9 },
]

const InspectorDemo = () => {
  const [preset, setPreset] = React.useState('16/9')
  const current = RATIO_PRESETS.find(r => r.label === preset) ?? RATIO_PRESETS[0]
  return (
    <div className="flex flex-col items-start gap-[var(--layout-space-loose)]">
      <SegmentedControl size="sm" aria-label="比例" value={preset} onValueChange={setPreset}>
        {RATIO_PRESETS.map(r => (
          <SegmentedControlItem key={r.label} value={r.label}>{r.label}</SegmentedControlItem>
        ))}
      </SegmentedControl>
      <div className="flex flex-wrap items-start gap-[var(--layout-space-loose)]">
        <div className="w-[420px] max-w-full">
          <AspectRatio ratio={current.value} className="bg-muted rounded-md overflow-hidden">
            <img src={PHOTO} alt="黑膠唱盤" className="w-full h-full object-cover" />
          </AspectRatio>
        </div>
        <DocTable>
          <thead><tr><Th>尺寸計算</Th><Th>值</Th></tr></thead>
          <tbody>
            <tr><Td mono>ratio</Td><Td mono>{current.label} ≈ {current.value.toFixed(4)}</Td></tr>
            <tr><Td mono>padding-bottom</Td><Td mono>{(100 / current.value).toFixed(2)}%</Td></tr>
            <tr><Td>寬 420px 時的高度</Td><Td mono>{Math.round(420 / current.value)}px</Td></tr>
          </tbody>
        </DocTable>
      </div>
    </div>
  )
}

export const Inspector: Story = {
  name: '元件檢閱器',
  render: () => (
    <ExampleSection title="切換長寬比" description="外框用相對於寬度的底部內距預留高度。切換比例，比較內距百分比和照片顯示的範圍。">
      <InspectorDemo />
    </ExampleSection>
  ),
}

export const StandardRatios: Story = {
  name: '標準比例視覺對照',
  render: () => (
    <ExampleSection title="同寬照片的裁切範圍" description="原圖為 4:3。框越寬扁，裁掉的上下邊緣越多。框越窄長，裁掉的左右邊緣越多。">
      <div className="flex flex-wrap gap-[var(--layout-space-loose)]">
        {RATIO_PRESETS.map(r => (
          <ExampleGroup key={r.label} className="w-[160px] max-w-full">
            <SpecLabel as="p" className="font-mono">{r.label}</SpecLabel>
            <AspectRatio ratio={r.value} className="bg-muted rounded-md overflow-hidden">
              <img src={PHOTO} alt="黑膠唱盤" className="w-full h-full object-cover" />
            </AspectRatio>
          </ExampleGroup>
        ))}
      </div>
    </ExampleSection>
  ),
}

// ── Accessibility ─────────────────────────────────────────────────────────
// 2026-05-17 ship per audit Dim 13(story-rules.md 6-canonical 含 Accessibility)
export const Accessibility = {
  name: '無障礙與鍵盤',
  render: () => (
    <ExampleSection title="無障礙設計" paragraph>
      <DocText>比例框本身沒有互動，也不取得焦點。圖片用 <code>alt</code> 描述內容，純裝飾圖則留空。若圖片是連結的唯一內容，替代文字要說明連結目的。</DocText>
    </ExampleSection>
  ),
}
