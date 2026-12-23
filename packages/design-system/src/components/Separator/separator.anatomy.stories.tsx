// @anatomy-rationale: (2026-12-23 複查)
//   Inspector N/A — 只有 orientation 與 decorative 兩個參數,沒有要即時調的外觀,兩個方向都在 Overview。
//   ColorMatrix N/A — 線只用 --divider 一種顏色,跟外框 --border 的對照在 Overview。
//   SizeMatrix N/A — 厚度固定 1px,長度由容器決定,寫在 Overview 的說明。
//   StateBehavior N/A — 不能互動,沒有滑過、聚焦或停用。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Separator } from './separator'
import { DocTable, DocText, Td, Th } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ExampleSection, ExampleStack } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/Separator/設計規格',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <ExampleStack>
      <ExampleSection title="分隔線方向與長度" description="線條固定為 1px。水平線沿著容器的寬度延伸。垂直線的長度取自父層，父層沒有固定高度時看不到線。">
        <DocTable>
            <thead><tr><Th>屬性</Th><Th>可用值</Th><Th>預設值</Th><Th>作用</Th></tr></thead>
            <tbody>
              <tr><Td mono>orientation</Td><Td mono>horizontal | vertical</Td><Td mono>horizontal</Td><Td>決定線條方向。</Td></tr>
              <tr><Td mono>decorative</Td><Td mono>boolean</Td><Td mono>true</Td><Td>決定是否略過分隔語意，不影響外觀。</Td></tr>
            </tbody>
          </DocTable>
      </ExampleSection>

      <ExampleSection title="同一張卡片上的兩種線" description={<>外框用 <code>--border</code> 標出卡片範圍。裡面的分隔線用較淡的 <code>--divider</code> 劃分內容。</>}>
        <div className="flex max-w-md flex-col gap-[var(--layout-space-loose)] rounded-md border border-border px-[var(--layout-space-loose)] pt-[var(--layout-space-tight)] pb-[var(--layout-space-loose)] text-body">
          <div>訂單金額 NT$ 1,280</div>
          <Separator />
          <div className="flex h-4 items-center gap-[var(--layout-space-tight)] text-caption">
            <span>信用卡付款</span>
            <Separator orientation="vertical" />
            <span>已付款</span>
          </div>
        </div>
      </ExampleSection>
    </ExampleStack>
  ),
}

// ── Accessibility ─────────────────────────────────────────────────────────
// 2026-05-17 ship per audit Dim 13(story-rules.md 6-canonical 含 Accessibility)
export const Accessibility = {
  name: '無障礙與鍵盤',
  render: () => (
    <ExampleSection title="無障礙設計" paragraph>
      <DocText>分隔線不取得焦點，也沒有鍵盤操作。預設為 <code>role="none"</code>，螢幕閱讀器會略過。設定 <code>decorative=&#123;false&#125;</code> 後，角色為 <code>separator</code>。水平是預設方向，只有垂直線會加上 <code>aria-orientation="vertical"</code>。</DocText>
    </ExampleSection>
  ),
}
