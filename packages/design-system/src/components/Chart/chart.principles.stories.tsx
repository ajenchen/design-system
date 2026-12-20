// @benchmark-unverified-blanket: file-level retraction per M22 (d) — claims herein not individually URL-cited; treat as unverified visual/usage rumor unless retrofit per-claim. Hook escape preserved.
import type { Meta, StoryObj } from '@storybook/react-vite'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  Pie,
  PieChart,
  XAxis,
  YAxis,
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
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'
import { PIE_ANIMATION_BEGIN } from './_chart-style'

const meta: Meta = {
  title: 'Design System/Components/Chart/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj


const TutorialRule = createTutorialRule({ examples: true, layout: 'wrap' })

// ── Sample data (reused across rules) ────────────────────────────────────────

// Bar = 類別對比(各國銷量)
const countrySalesData = [
  { country: '美國', sales: 1240 },
  { country: '日本', sales: 892 },
  { country: '德國', sales: 684 },
  { country: '英國', sales: 512 },
  { country: '法國', sales: 428 },
]
const countrySalesConfig = {
  sales: { label: '銷量', color: 'var(--chart-1)' },
} satisfies ChartConfig

// Line = 趨勢(7 天活躍使用者)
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

// Stories ─────────────────────────────────────────────────────────────────────

// ── WhenToUse — 何時使用 Chart ──────────────────────

// ── UsageGuidance — 整合何時用 / 何時不用 / vs 近親(Polaris/Material/Ant 共識)
// 合併自舊 WhenToUse / WhenNotToUse(2026-04-26 v3 canonical)

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => (
    <TutorialPage>
      <UsageSection kind="when">
        <p>要知道哪個月份營收最高、回應時間有沒有變慢，或訪客主要從哪裡來時，用圖表呈現數字之間的關係。</p>
      </UsageSection>
      <UsageSection kind="whenNot">
        <p>只需知道今天有幾張訂單時，直接顯示數字。要核對每張訂單或依金額排序時，用 DataTable。</p>
      </UsageSection>
      <UsageSection kind="siblings">
        <p>如果問題是「這次匯入完成多少」，改用 ProgressBar 或 CircularProgress 顯示單一工作的完成程度。</p>
      </UsageSection>
    </TutorialPage>
  ),
}

export const ImplementationRule: Story = {
  name: '實作準則',
  render: () => (
    <TutorialPage>
      <TutorialList>
        <li>讓圖表跟著容器寬度縮放。ChartContainer 預設為 16:9，若版面已指定高度，再改用固定高度。</li>
        <li>用 ChartTooltipContent 顯示指向的數值。多個系列需要對照時，加上 ChartLegendContent。單一營收數列已有標題，可省略圖例。</li>
        <li>日期範圍與部門篩選放在圖表外的工具列，避免擋住資料點或提示內容。</li>
      </TutorialList>
    </TutorialPage>
  ),
}

export const ChartTypeRule: Story = {
  name: '依問題選擇圖表',
  render: () => (
    <TutorialPage>
      <TutorialList>
        <li>哪個月比上個月少？用<StoryLink kind="Design System/Components/Chart/展示" name="長條圖看月營收">長條圖</StoryLink>從同一條基準線比較高度。</li>
        <li>回應時間何時開始變長？用<StoryLink kind="Design System/Components/Chart/展示" name="折線圖看回應時間">折線圖</StoryLink>追蹤變化。</li>
        <li>自然搜尋占多少？來源彼此不重疊、合計為整體時，用<StoryLink kind="Design System/Components/Chart/展示" name="環圈圖看流量來源">環圈圖</StoryLink>。</li>
        <li>哪些部門帶動支出增加？用<StoryLink kind="Design System/Components/Chart/展示" name="堆疊面積 — 部門支出">堆疊面積圖</StoryLink>同時觀察總額和組成。</li>
      </TutorialList>
    </TutorialPage>
  ),
}

export const CategoryTokenRule: Story = {
  name: '讓同一個指標維持同色',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="各地區的銷量共用一個顏色"
        note="橫軸已標明地區，所有長條都表示銷量，使用同一個顏色就夠了。將顏色集中在 ChartConfig，切換主題時能維持系列的對應關係。"
      >
        <ExampleGroup className="w-full max-w-xl">
          <ChartContainer config={countrySalesConfig}>
            <BarChart accessibilityLayer data={countrySalesData}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="country" tickLine={false} axisLine={false} tickMargin={8} />
              <YAxis tickLine={false} axisLine={false} />
              <ChartTooltip content={<ChartTooltipContent indicator="dashed" />} />
              <Bar dataKey="sales" fill="var(--color-sales)" radius={4} />
            </BarChart>
          </ChartContainer>
          <ExampleCaption>
            在 <code>ChartConfig</code> 將 <code>sales</code> 設為 <code>var(--chart-1)</code>，再讓長條使用 <code>fill="var(--color-sales)"</code>。
          </ExampleCaption>
        </ExampleGroup>
      </TutorialRule>
    </TutorialPage>
  ),
}

export const FiveCategoryLimitRule: Story = {
  name: '最多 5 類別',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="超過五類時，哪些可以合併？"
        note="這 146 位同事分屬七個部門。若只想看人數最多的部門，保留前四名，將其餘人數合併。若每個部門都要逐一比較，改用表格。"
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

export const A11yRule: Story = {
  name: '顏色不是區分類別的唯一手段',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="移除顏色後，還能看出兩條線各代表什麼嗎？"
        note="這張圖比較兩個平台每月的活躍人數（千人）。同時用線型和文字標示系列，黑白列印時仍能辨識。"
      >
        <ExampleGroup className="w-full max-w-xl">
          <ChartContainer config={{
            ios: { label: 'iOS', color: 'var(--chart-1)' },
            android: { label: 'Android', color: 'var(--chart-2)' },
          } satisfies ChartConfig}>
            <LineChart
              accessibilityLayer
              data={[
                { month: '1 月', ios: 42, android: 38 },
                { month: '2 月', ios: 45, android: 40 },
                { month: '3 月', ios: 48, android: 44 },
                { month: '4 月', ios: 52, android: 46 },
                { month: '5 月', ios: 55, android: 50 },
                { month: '6 月', ios: 58, android: 54 },
              ]}
            >
              <CartesianGrid vertical={false} />
              <XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={8} />
              <YAxis tickLine={false} axisLine={false} />
              <ChartTooltip content={<ChartTooltipContent indicator="line" />} />
              <ChartLegend content={<ChartLegendContent />} />
              <Line
                dataKey="ios"
                type="monotone"
                stroke="var(--color-ios)"
                strokeWidth={2}
                dot={false}
              />
              <Line
                dataKey="android"
                type="monotone"
                stroke="var(--color-android)"
                strokeWidth={2}
                strokeDasharray="4 4"
                dot={false}
              />
            </LineChart>
          </ChartContainer>
          <ExampleCaption>
            iOS 使用實線，Android 使用虛線。
          </ExampleCaption>
        </ExampleGroup>
      </TutorialRule>

    </TutorialPage>
  ),
}
