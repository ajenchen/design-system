// @anatomy-rationale:
//   Inspector / ColorMatrix / SizeMatrix / StateBehavior N/A — Separator 是
//   最薄的語意 primitive(Radix Separator passthrough),只有 orientation 與
//   decorative 兩個 prop;1px 固定厚度、永遠走 --divider token、非互動。本檔
//   僅保留 Overview + TokenMatrix 兩個 story 教 SSOT 分工(--divider vs
//   --border),完整設計規則見 separator.spec.md。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Separator } from './separator'
import { H3, Desc, Td, Th } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ScrollArea, ScrollBar } from '@/design-system/components/ScrollArea/scroll-area'

const meta: Meta = {
  title: 'Design System/Components/Separator/設計規格',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <div>
      <H3>分隔線方向與長度</H3>
      <Desc>線條固定為 1px。水平線沿著容器的寬度延伸，垂直線則需要父層提供高度。</Desc>
      <ScrollArea>
        <table className="text-caption border-collapse">
          <thead><tr><Th>屬性</Th><Th>可用值</Th><Th>預設值</Th><Th>作用</Th></tr></thead>
          <tbody>
            <tr><Td mono>orientation</Td><Td mono>horizontal | vertical</Td><Td mono>horizontal</Td><Td>決定線條方向。</Td></tr>
            <tr><Td mono>decorative</Td><Td mono>boolean</Td><Td mono>true</Td><Td>決定是否略過分隔語意，不影響外觀。</Td></tr>
          </tbody>
        </table>
        <ScrollBar orientation="horizontal" />
      </ScrollArea>
    </div>
  ),
}

export const TokenMatrix: Story = {
  name: '分隔線與外框顏色',
  render: () => (
    <div>
      <H3>同一張卡片上的兩種線</H3>
      <Desc>外框用 <code>--border</code> 標出卡片範圍。裡面的分隔線用較淡的 <code>--divider</code> 劃分內容。</Desc>
      <div className="flex max-w-md flex-col gap-[var(--layout-space-loose)] rounded-md border border-border p-[var(--layout-space-loose)] text-body">
        <div>訂單金額 NT$ 1,280</div>
        <Separator />
        <div className="flex h-4 items-center gap-[var(--layout-space-tight)] text-caption">
          <span>信用卡付款</span>
          <Separator orientation="vertical" />
          <span>已付款</span>
        </div>
      </div>
    </div>
  ),
}

// ── Accessibility ─────────────────────────────────────────────────────────
// 2026-05-17 ship per audit Dim 13(story-rules.md 6-canonical 含 Accessibility)
export const Accessibility = {
  name: '無障礙與鍵盤',
  render: () => (
    <div className="max-w-3xl text-body text-fg-secondary">
      {/* 標題 → 一段文字 = tight(純文字的內容之間是 tight,A4;原本寫死 mb-2 = 8、不跟密度) */}
      <h3 className="text-h5 text-foreground mb-[var(--layout-space-tight)]">無障礙設計</h3>
      <p>分隔線不取得焦點，也沒有鍵盤操作。預設為 <code>role="none"</code>，螢幕閱讀器會略過。設定 <code>decorative=&#123;false&#125;</code> 後，角色為 <code>separator</code>。水平是預設方向，只有垂直線會加上 <code>aria-orientation="vertical"</code>。</p>
    </div>
  ),
}
