// @anatomy-rationale:
//   Inspector / ColorMatrix / SizeMatrix / StateBehavior N/A — Skeleton 是極簡
//   animation primitive(單一 div + pulse animation),刻意沒有 size / color /
//   variant prop。形狀 / 尺寸完全由 consumer 的 className 決定;色彩透過
//   bg-muted 從 theme 繼承(2026-05-20 修 drift,實際 skeleton.tsx:10 用 bg-muted);
//   loading 是唯一狀態(無 hover / focus / active)。
//   本檔保留 Overview + CommonShapes + DesignPrinciple + Accessibility 四個 story。
//   2026-11-21 複查仍成立:skeleton.tsx 仍只收 className 與 HTML 屬性(沒有 size / color / variant prop)、底色仍是 bg-muted(見 skeleton.spec.md)。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Skeleton } from './skeleton'
import { ExampleStack, TutorialList } from '@/design-system/stories-helpers/examples/tutorial-page'
import { H3, Desc } from '@/design-system/stories-helpers/anatomy/anatomy-utils'

/**
 * Skeleton 是極簡 animation primitive——單一 div + pulse animation,
 * **刻意沒有 size / color / variant**。形狀 / 尺寸完全由 consumer 的 className
 * (Tailwind utilities)決定。底色固定用 `bg-muted`,換主題(亮 / 暗)時自動跟著切換。
 *
 * 因此本 spec 只有 Overview + 常見形狀 + 設計原則 + 無障礙四個 story,沒有 SizeMatrix /
 * ColorMatrix / StateMatrix——這些概念對 Skeleton 不適用。
 */

const meta: Meta = {
  title: 'Design System/Components/Skeleton/設計規格',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <div>
      <H3>底色與形狀</H3>
      <Desc>預設為 <code>bg-muted</code>、<code>rounded-md</code> 和 <code>animate-pulse</code>。用 <code>className</code> 指定寬高，必要時覆寫圓角。</Desc>
      <Skeleton className="h-4 w-48" />
    </div>
  ),
}

export const CommonShapes: Story = {
  name: '常見形狀',
  render: () => (
    <ExampleStack>
      <div>
        <H3>圓形頭像</H3>
        <Desc>寬高相同，使用 <code>h-10 w-10 rounded-full</code> 預留 40px。</Desc>
        <Skeleton className="h-10 w-10 rounded-full" />
      </div>
      <div>
        <H3>可伸縮的段落</H3>
        <Desc>前兩行用 <code>w-full</code> 隨容器伸縮，最後一行用 <code>w-3/4</code> 留出行尾。</Desc>
        <div className="flex flex-col gap-2 max-w-md">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-3/4" />
        </div>
      </div>
    </ExampleStack>
  ),
}

export const DesignPrinciple: Story = {
  name: '載入區域的尺寸與動畫',
  render: () => (
    <div>
      <H3>快速捲動時省去脈動</H3>
      <Desc>大量儲存格只在快速捲動時短暫出現，用 <code>animate-none</code> 停止脈動。下方兩個色塊尺寸相同，第二個不播放動畫。</Desc>
      <div className="flex flex-wrap gap-[var(--layout-space-loose)]" aria-hidden="true">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-4 w-32 animate-none" />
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
      <h3 className="text-h5 text-foreground mb-[var(--layout-space-tight)]">無障礙設計</h3>
      <TutorialList>
        <li>載入中的容器設定 <code>aria-busy="true"</code>，資料就緒時移除這個屬性和骨架。</li>
        <li>骨架沒有鍵盤操作或內建朗讀角色。需要隱藏佔位圖形時，只在圖形外層設定 <code>aria-hidden="true"</code>。</li>
        <li>使用者偏好減少動態效果時，<code>motion-reduce:animate-none</code> 自動停止脈動。</li>
      </TutorialList>
    </div>
  ),
}
