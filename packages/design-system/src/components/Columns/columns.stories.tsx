import type { Meta, StoryObj } from '@storybook/react-vite'
import * as React from 'react'
import { Columns } from './columns'
import { Region, THRESHOLD_WIDTH } from './_region'
import { CONTENT_BLOCK_WIDTH_MIN as MIN } from '@/design-system/lib/content-block-width'
import { SegmentedControl, SegmentedControlItem } from '@/design-system/components/SegmentedControl/segmented-control'
import { WideFigure } from '@/design-system/stories-helpers/examples/document'

const meta: Meta<typeof Columns> = {
  title: 'Design System/Components/Columns/展示',
  tags: ['autodocs'],
  component: Columns,
  parameters: {
    layout: 'padded',
    docs: { description: { component: '兩組獨立的內容要並排時，用 Columns。它依容器的可用寬度切換成一欄。只供閱讀的一筆資料要分欄時，改用 DescriptionList。' } },
  },
}
export default meta
type Story = StoryObj<typeof Columns>

// ── 切換容器寬度 ──────────────────────────────────────────────────────────────
// 同一組通知設定,只換外面那一塊的寬:哪裡並排、哪裡改成上下排,在同一格看完(寬窄對照的量測版在設計規格頁,只給檢查用)。
const REGION_PRESETS = [
  { key: 'tiny', label: '窄面板 200', width: '200px' },
  { key: 'panel', label: '右側面板 360', width: '360px' },
  { key: 'below', label: '門檻 − 1', width: `calc(${2 * MIN}px + var(--layout-space-loose) - 1px)` },
  { key: 'threshold', label: '剛好門檻', width: THRESHOLD_WIDTH },
  { key: 'main', label: '主區 900', width: '900px' },
]

function ContainerWidthDemo() {
  const [preset, setPreset] = React.useState('main')
  const current = REGION_PRESETS.find((p) => p.key === preset) ?? REGION_PRESETS[REGION_PRESETS.length - 1]
  return (
    <div className="flex flex-col gap-[var(--layout-space-loose)]">
      <WideFigure aria-label="容器寬度的切換">
        <SegmentedControl size="sm" aria-label="容器寬度" value={preset} onValueChange={setPreset}>
          {REGION_PRESETS.map((p) => <SegmentedControlItem key={p.key} value={p.key}>{p.label}</SegmentedControlItem>)}
        </SegmentedControl>
      </WideFigure>
      <Region width={current.width}>{current.label}</Region>
    </div>
  )
}

export const SwitchContainerWidth: Story = {
  name: '切換容器寬度',
  parameters: {
    docs: { description: { story: '從「剛好門檻」切到「門檻 − 1」，看少了 1px 如何改變欄數。比單欄下限還窄時，每組會繼續縮小，不會出現水平捲動。切換密度時，間距和門檻會一起改變。' } },
  },
  render: () => <ContainerWidthDemo />,
}
