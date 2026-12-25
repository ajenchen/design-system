import type { Meta, StoryObj } from '@storybook/react-vite'
import {
  Pie,
  PieChart,
} from 'recharts'
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from './chart'
import { ExampleCaption, ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'
import { createTutorialRule, DocText, StoryLink, TutorialList, TutorialPage, UsageSection } from '@/design-system/stories-helpers/examples/tutorial-page'
import { PIE_ANIMATION_BEGIN } from './_chart-style'

const meta: Meta = {
  title: 'Design System/Components/Chart/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj


const TutorialRule = createTutorialRule({ examples: true, layout: 'wrap' })

// ── Sample data (reused across rules) ────────────────────────────────────────

// 超過 5 類(違規示範)
const tooManyCategoriesData = [
  { team: 'eng', count: 42, fill: 'var(--color-eng)' },
  { team: 'design', count: 18, fill: 'var(--color-design)' },
  { team: 'pm', count: 12, fill: 'var(--color-pm)' },
  { team: 'sales', count: 28, fill: 'var(--color-sales)' },
  { team: 'marketing', count: 22, fill: 'var(--color-marketing)' },
  { team: 'support', count: 16, fill: 'var(--color-support)' },
  { team: 'hr', count: 8, fill: 'var(--color-hr)' },
]
const tooManyCategoriesConfig = {
  eng: { label: '工程', color: 'var(--chart-1)' },
  design: { label: '設計', color: 'var(--chart-2)' },
  pm: { label: '產品', color: 'var(--chart-3)' },
  sales: { label: '業務', color: 'var(--chart-4)' },
  marketing: { label: '行銷', color: 'var(--chart-5)' },
  // 第 6、7 類只能 reuse 既有 --chart-* → 視覺衝突
  support: { label: '客服', color: 'var(--chart-1)' },
  hr: { label: '人資', color: 'var(--chart-2)' },
} satisfies ChartConfig

// 正確:grouping「其他」
const groupedCategoriesData = [
  { team: 'eng', count: 42, fill: 'var(--color-eng)' },
  { team: 'sales', count: 28, fill: 'var(--color-sales)' },
  { team: 'marketing', count: 22, fill: 'var(--color-marketing)' },
  { team: 'design', count: 18, fill: 'var(--color-design)' },
  { team: 'other', count: 36, fill: 'var(--color-other)' },
]
const groupedCategoriesConfig = {
  eng: { label: '工程', color: 'var(--chart-1)' },
  sales: { label: '業務', color: 'var(--chart-2)' },
  marketing: { label: '行銷', color: 'var(--chart-3)' },
  design: { label: '設計', color: 'var(--chart-4)' },
  other: { label: '其他', color: 'var(--chart-5)' },
} satisfies ChartConfig

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <TutorialList>
          <li><StoryLink kind="Design System/Components/Chart/展示" name="長條圖看月營收">比較每月營收</StoryLink>用長條圖，同一指標維持<StoryLink kind="Design System/Components/Chart/設計規格" name="色彩對照表">同一個顏色</StoryLink>。</li>
          <li><StoryLink kind="Design System/Components/Chart/展示" name="折線圖看回應時間">追蹤回應時間</StoryLink>用折線圖，以實線、虛線和文字標明系列，黑白列印也能區分。想看數值集中在哪個範圍，改用直方圖或散佈圖。</li>
          <li><StoryLink kind="Design System/Components/Chart/展示" name="環圈圖看流量來源">比較流量占比</StoryLink>用環圈圖，各類不能重疊，旁邊列出數值讓讀者免用滑鼠核對。</li>
          <li><StoryLink kind="Design System/Components/Chart/展示" name="堆疊面積 — 部門支出">同時看總支出與部門組成</StoryLink>用堆疊面積圖。</li>
          <li>讓圖表隨容器縮放，把篩選放在圖外。指向資料點可查看數值，多個系列再加圖例。</li>
          <li>還沒有資料或正在載入時，圖表只保留高度，不會自己顯示提示。由頁面在外層放 Empty 或 Skeleton。</li>
        </TutorialList>
      </UsageSection>
      <UsageSection kind="whenNot">
        <DocText>只看今天的訂單總數就直接顯示數字。要逐筆核對或排序時用 DataTable。</DocText>
      </UsageSection>
      <UsageSection kind="siblings">
        <DocText>要顯示單一工作的完成程度，用 ProgressBar 或 CircularProgress。</DocText>
      </UsageSection>
    </TutorialPage>
  ),
}

export const FiveCategoryLimitRule: Story = {
  name: '最多 5 類別',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="超過五類時，哪些可以合併？"
        note="這 146 位同事分屬七個部門。若只想看人數最多的部門，保留前四名，將其餘人數合併。若每個部門都要逐一比較，改用表格。五是顏色的上限，所有長條同色時，項目可以更多。"
      >
        <ExampleGroup className="w-full max-w-sm">
          <ChartContainer config={tooManyCategoriesConfig}>
            <PieChart>
              <ChartTooltip content={<ChartTooltipContent hideLabel nameKey="team" />} />
              <Pie
                animationBegin={PIE_ANIMATION_BEGIN}
                data={tooManyCategoriesData}
                dataKey="count"
                nameKey="team"
                innerRadius={40}
                strokeWidth={2}
              />
              <ChartLegend content={<ChartLegendContent nameKey="team" />} />
            </PieChart>
          </ChartContainer>
          <ExampleCaption warn>工程和客服同色，無法單靠圖例找出客服所占的區塊。</ExampleCaption>
        </ExampleGroup>
        <ExampleGroup className="w-full max-w-sm">
          <ChartContainer config={groupedCategoriesConfig}>
            <PieChart>
              <ChartTooltip content={<ChartTooltipContent hideLabel nameKey="team" />} />
              <Pie
                animationBegin={PIE_ANIMATION_BEGIN}
                data={groupedCategoriesData}
                dataKey="count"
                nameKey="team"
                innerRadius={40}
                strokeWidth={2}
              />
              <ChartLegend content={<ChartLegendContent nameKey="team" />} />
            </PieChart>
          </ChartContainer>
          <ExampleCaption>產品、客服與人資合計 36 人，歸為「其他」。總人數不變。</ExampleCaption>
        </ExampleGroup>
      </TutorialRule>
    </TutorialPage>
  ),
}
