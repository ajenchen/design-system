// @story-history: 6 stories(Default/WithStartIcon/WithBadge/IconOnly/FullWidth/Disabled)
// 2026-05-17 retire per audit Dim 24:跟 anatomy.stories.tsx 4 個 matrix
// (Overview/IconOnlyMatrix/FullWidthMatrix/StateBehavior)完全 trait-grid 重複,無 unique teaching。
// 真實業務情境靠 principles.stories.tsx 的 UsageGuidance / IconOnlyRule / FullWidthRule;
// trait matrix 靠 anatomy.stories.tsx;本檔保留 1 典型「任務管理工具的檢視切換(清單 / 看板 / 時間軸)」入口情境。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { List, LayoutGrid, Calendar, GanttChart, AlignLeft, AlignCenter, AlignRight } from 'lucide-react'
import { SegmentedControl, SegmentedControlItem } from './segmented-control'

const meta: Meta<typeof SegmentedControl> = {
  title: 'Design System/Components/SegmentedControl/展示',
  tags: ['autodocs'],
  component: SegmentedControl,
  parameters: {
    layout: 'padded',
    docs: { description: { component: '以緊密相連的選項切換少量互斥模式，讓所有選擇持續可見。適合檢視模式、排序範圍等立即生效的切換；內容面板導覽改用 Tabs。' } },
  },
}
export default meta

type Story = StoryObj<typeof SegmentedControl>

// 典型「任務管理工具切換檢視(清單 / 看板 / 時間軸)」入口情境(對齊 mindset #4「真實業務場景」)
export const ViewSwitcher: Story = {
  name: '視圖切換器',
  render: () => {
    const [view, setView] = useState('list')
    return (
      <SegmentedControl value={view} onValueChange={setView}>
        <SegmentedControlItem value="list" startIcon={List}>清單</SegmentedControlItem>
        <SegmentedControlItem value="board" startIcon={LayoutGrid}>看板</SegmentedControlItem>
        <SegmentedControlItem value="calendar" startIcon={Calendar}>行事曆</SegmentedControlItem>
      </SegmentedControl>
    )
  },
}

// 停用的選項說明原因(BL-096;segmented-control.spec.md「狀態 › disabled」):營收報表的時間範圍,目前方案沒有季報 ——
// 「季」照畫、停用,滑過或方向鍵停到出 Tooltip 說原因,按了不切換;讀屏固定念原因。
export const DisabledWithReason: Story = {
  name: '停用的選項說明原因',
  parameters: {
    docs: {
      description: {
        story:
          '營收報表的時間範圍:目前的方案只有日、週、月報表,「季」照樣擺出來讓人知道有這個功能,但停用並說明原因 —— 滑鼠滑過或用方向鍵停到「季」,上方出現「升級到專業版即可查看季報表」;按 Enter / 空白或點它都不會切換。沒寫原因的停用項照舊跳過、不出提示。',
      },
    },
  },
  render: () => {
    const [range, setRange] = useState('month')
    return (
      <SegmentedControl value={range} onValueChange={setRange} aria-label="時間範圍">
        <SegmentedControlItem value="day">日</SegmentedControlItem>
        <SegmentedControlItem value="week">週</SegmentedControlItem>
        <SegmentedControlItem value="month">月</SegmentedControlItem>
        <SegmentedControlItem value="quarter" disabled disabledReason="升級到專業版即可查看季報表">季</SegmentedControlItem>
      </SegmentedControl>
    )
  },
}

// test-only:停用原因的瀏覽器閘(scripts/gates/browser/disabled-reason-invariant.mjs)量的那幾組 ——
// 文字組:「看板」停用沒給原因(對照:方向鍵跳過)、「時間軸」停用給原因(停得到、Enter 不切換、出原因);
// 只有圖示組:「靠右」停用給原因(Tooltip 同時寫名稱與原因)。
export const DisabledReasonProbe: Story = {
  name: '停用原因量測夾具',
  tags: ['test-only'],
  render: () => {
    const [view, setView] = useState('list')
    const [align, setAlign] = useState('left')
    return (
      // 垂直置中:上方留得出 Tooltip 的位置(閘量「Tooltip 在上方」;頂端放不下時 Radix 會翻到下方,那是撞邊規則、不是這裡要量的)。
      // 沒有頁首的內容區 = body:宣告 data-layout-body="fill"、只寫左右內距,上下交給容器(layoutSpace.spec.md 規則 1、2、4;layout-body-edges 閘)
      <div data-layout-body="fill" className="flex min-h-screen flex-col items-start justify-center gap-[var(--layout-space-loose)] px-[var(--layout-space-loose)]">
        <SegmentedControl value={view} onValueChange={setView} aria-label="檢視">
          <SegmentedControlItem value="list" startIcon={List}>清單</SegmentedControlItem>
          <SegmentedControlItem value="board" startIcon={LayoutGrid} disabled>看板</SegmentedControlItem>
          <SegmentedControlItem value="timeline" startIcon={GanttChart} disabled disabledReason="即將推出">時間軸</SegmentedControlItem>
          <SegmentedControlItem value="calendar" startIcon={Calendar}>行事曆</SegmentedControlItem>
        </SegmentedControl>
        <SegmentedControl iconOnly value={align} onValueChange={setAlign} aria-label="對齊">
          <SegmentedControlItem value="left" startIcon={AlignLeft} aria-label="靠左" />
          <SegmentedControlItem value="center" startIcon={AlignCenter} aria-label="置中" />
          <SegmentedControlItem value="right" startIcon={AlignRight} aria-label="靠右" disabled disabledReason="表格欄位不支援靠右" />
        </SegmentedControl>
      </div>
    )
  },
}
