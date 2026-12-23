// @anatomy-rationale: (2026-12-23 複查)
//   Inspector N/A — 只收 className,沒有可以調的參數;常用的形狀在 Overview。
//   ColorMatrix N/A — 底色固定 bg-muted,深淺色自動切換,寫在 Overview 的說明。
//   SizeMatrix N/A — 沒有尺寸可選,寬高由 className 決定;頭像、段落、封面怎麼寫在 Overview。
//   StateBehavior N/A — 不能互動,只有出現與拿掉兩種;什麼時候關掉脈動在 Accessibility。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Skeleton } from './skeleton'
import { ExampleSection, ExampleStack, TutorialList } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/Skeleton/設計規格',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <ExampleStack>
      <ExampleSection title="底色與形狀" description={<>預設為 <code>bg-muted</code>、<code>rounded-md</code> 和 <code>animate-pulse</code>。用 <code>className</code> 指定寬高，必要時覆寫圓角。</>}>
        <Skeleton className="h-4 w-48" />
      </ExampleSection>
      <ExampleSection title="圓形頭像" description={<>寬高相同，使用 <code>h-10 w-10 rounded-full</code> 預留 40px。</>}>
        <Skeleton className="h-10 w-10 rounded-full" />
      </ExampleSection>
      <ExampleSection title="可伸縮的段落" description={<>前兩行用 <code>w-full</code> 隨容器伸縮，最後一行用 <code>w-3/4</code> 留出行尾。</>}>
        <div className="flex flex-col gap-2 max-w-md">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-3/4" />
        </div>
      </ExampleSection>
      <ExampleSection title="封面或圖片" description={<>用 <code>h-32 w-full</code> 留出和圖片一樣的高度，圖片出現時，下方的內容不會移動。</>}>
        <div className="max-w-md">
          <Skeleton className="h-32 w-full" />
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
      <TutorialList>
        <li>載入中的容器設定 <code>aria-busy="true"</code>，資料就緒時移除這個屬性和骨架。</li>
        <li>骨架沒有鍵盤操作或內建朗讀角色。需要隱藏佔位圖形時，只在圖形外層設定 <code>aria-hidden="true"</code>。</li>
        <li>使用者偏好減少動態效果時，<code>motion-reduce:animate-none</code> 自動停止脈動。</li>
        <li>一次出現數百格、很快就消失的佔位（例如快速捲動表格），用 <code>animate-none</code> 關掉脈動，捲動才會順暢。</li>
      </TutorialList>
    </ExampleSection>
  ),
}
