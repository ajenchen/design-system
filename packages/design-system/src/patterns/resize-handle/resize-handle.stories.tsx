// @story-baseline: components/DataTable/data-table.stories.tsx#ColumnResize — 對照欄頭右緣把手的實際用法。
import type { Meta, StoryObj } from '@storybook/react-vite'
import * as React from 'react'
import { ResizeHandle } from './resize-handle'
import { SegmentedControl, SegmentedControlItem } from '@/design-system/components/SegmentedControl/segmented-control'
import { SpecLabel } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ExampleCaption, ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'

const meta: Meta<typeof ResizeHandle> = {
  title: 'Design System/Patterns/Resize Handle',
  tags: ['autodocs'],
  component: ResizeHandle,
  parameters: {
    layout: 'centered',
    docs: { description: { component: '拖曳欄位或面板邊緣調整大小。用 Tab 聚焦把手後，也可以按方向鍵微調。' } },
  },
}
export default meta

type Story = StoryObj<typeof ResizeHandle>

/**
 * DataTable「訂單金額」欄頭右緣把手:可拖、聚焦後 ←/→ 每步 16、Home 最窄(無上限 → End 停用)。
 * 示範框不在表格裡,高 = 中尺寸表頭那一檔 --table-row-md、字置中(表格的格子內距 --table-cell-py 只在表格裡的格子上有值,
 * 2026-12-12 BL-447 起不在 :root 宣告;修前這裡讀 :root 的預設 8.5,框高一樣是 40)。線的上下內縮沒有表格內距可讀,用 8px。
 */
const ColumnDemo: React.FC<{ disabled?: boolean; max?: number }> = ({ disabled, max }) => {
  const [width, setWidth] = React.useState(200)
  return (
    <ExampleGroup>
      <div className="relative flex items-center h-[var(--table-row-md)] bg-surface border border-divider px-[var(--layout-space-loose)]" style={{ width }}>
        <span className="text-body font-medium">訂單金額</span>
        <ResizeHandle
          direction="horizontal"
          position="end"
          value={width}
          min={120}
          max={max}
          ariaLabel="調整「訂單金額」欄寬"
          disabled={disabled}
          lineInsetStart="var(--table-cell-py, 8px)"
          lineInsetEnd="var(--table-cell-py, 8px)"
          onValueChange={setWidth}
        />
      </div>
      <ExampleCaption>寬 {width}px</ExampleCaption>
    </ExampleGroup>
  )
}

function ColumnSizeDemo() {
  const [mode, setMode] = React.useState('free')
  return (
    <div className="flex flex-col items-start gap-[var(--layout-space-loose)]">
      <SegmentedControl aria-label="欄寬限制" value={mode} onValueChange={setMode}>
        <SegmentedControlItem value="free">無上限</SegmentedControlItem>
        <SegmentedControlItem value="limited">上限 320px</SegmentedControlItem>
        <SegmentedControlItem value="disabled">停用</SegmentedControlItem>
      </SegmentedControl>
      <ExampleGroup align="start" className="max-w-sm">
        <ColumnDemo key={mode} disabled={mode === 'disabled'} max={mode === 'limited' ? 320 : undefined} />
        <ExampleCaption>
          {mode === 'disabled'
            ? '只保留分隔線。無法拖曳，按 Tab 也會略過。'
            : '拖曳右側邊線，或聚焦後按左右鍵，每次移動 16px。按 Home 回到 120px。'}
          {mode === 'limited' && '按 End 跳到 320px。'}
          {mode === 'free' && '沒有上限時，按 End 不會改變欄寬。'}
        </ExampleCaption>
      </ExampleGroup>
    </div>
  )
}

export const Default: Story = {
  name: '調整欄寬',
  render: () => <ColumnSizeDemo />,
}

export const Vertical: Story = {
  name: '調整面板高度',
  render: function VerticalStory() {
    const [height, setHeight] = React.useState(120)
    return (
      <div className="relative bg-surface border border-divider px-[var(--layout-space-loose)] py-[var(--layout-space-tight)] w-[300px]" style={{ height }}>
        <span className="text-body">查詢結果面板 · 高 {height}px</span>
        <SpecLabel as="p" tone="secondary">拖曳下緣或按上下鍵調整高度。</SpecLabel>
        <ResizeHandle direction="vertical" position="end" value={height} min={80} max={240} ariaLabel="調整結果面板高度" onValueChange={setHeight} />
      </div>
    )
  },
}
