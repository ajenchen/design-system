// @anatomy-rationale: (2026-12-23 複查)
//   Inspector N/A — 只收 className,沒有可以調的參數;常用的形狀在 Overview。
//   ColorMatrix N/A — 底色固定 bg-muted,深淺色自動切換,寫在 Overview 的說明。
//   SizeMatrix N/A — 沒有尺寸可選,寬高由 className 決定;頭像、段落、封面怎麼寫在 Overview。
//   StateBehavior N/A — 不能互動,只有出現與拿掉兩種;什麼時候關掉脈動在 Accessibility。
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Skeleton } from './skeleton'
import { DocTable, Td, Th } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ExampleSection, TutorialList } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/Skeleton/設計規格',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <ExampleSection title="底色與形狀" description={<>預設為 <code>bg-muted</code>、<code>rounded-md</code> 和 <code>animate-pulse</code>。用 <code>className</code> 指定寬高，必要時覆寫圓角。</>}>
      <DocTable aria-label="Skeleton 形狀表" align="middle">
        <thead><tr><Th>用在哪</Th><Th>className</Th><Th>預覽</Th><Th>說明</Th></tr></thead>
        <tbody>
          <tr>
            <Td>圓形頭像</Td>
            <Td mono>h-10 w-10 rounded-full</Td>
            <Td><div className="w-60"><Skeleton className="h-10 w-10 rounded-full" /></div></Td>
            <Td>寬高相同，預留 40px。</Td>
          </tr>
          <tr>
            <Td>段落</Td>
            <Td mono>h-4 w-full，最後一行 h-4 w-3/4</Td>
            <Td>
              <div className="flex w-60 flex-col gap-2">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-3/4" />
              </div>
            </Td>
            <Td>隨容器伸縮，最後一行留出行尾。</Td>
          </tr>
          <tr>
            <Td>封面或圖片</Td>
            <Td mono>h-32 w-full</Td>
            <Td><div className="w-60"><Skeleton className="h-32 w-full" /></div></Td>
            <Td>和圖片一樣高，圖片出現時，下方的內容不會移動。</Td>
          </tr>
        </tbody>
      </DocTable>
    </ExampleSection>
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
