import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, waitFor } from 'storybook/test'
import {
  Area,
  AreaChart,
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
  ChartLabelList,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from './chart'
import { AREA_FILL_OPACITY, AREA_STROKE_WIDTH, PIE_ANIMATION_BEGIN } from './_chart-style'
import { ExampleSection } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/Chart/展示',
  tags: ['autodocs'],
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          '看趨勢、比較差距或辨認組成比例時，用圖表。讀者只要一個數字時直接列出數值，逐筆核對時則用 DataTable。',
      },
    },
  },
}
export default meta
type Story = StoryObj

// ── Sample data ──────────────────────────────────────────────────────────────

// 月營收— Bar chart
const revenueData = [
  { month: '7 月', revenue: 128400 },
  { month: '8 月', revenue: 154200 },
  { month: '9 月', revenue: 142800 },
  { month: '10 月', revenue: 186300 },
  { month: '11 月', revenue: 203500 },
  { month: '12 月', revenue: 248900 },
]

const revenueConfig = {
  revenue: { label: '月營收', color: 'var(--chart-1)' },
} satisfies ChartConfig

// 伺服器回應時間 7 天趨勢(對標 Datadog dashboard)— Line chart
const responseTimeData = [
  { day: '週一', p50: 142, p95: 310 },
  { day: '週二', p50: 156, p95: 284 },
  { day: '週三', p50: 138, p95: 352 },
  { day: '週四', p50: 164, p95: 298 },
  { day: '週五', p50: 178, p95: 412 },
  { day: '週六', p50: 124, p95: 246 },
  { day: '週日', p50: 118, p95: 218 },
]

const responseTimeConfig = {
  p50: { label: 'p50 (中位數)', color: 'var(--chart-1)' },
  p95: { label: 'p95', color: 'var(--chart-5)' },
} satisfies ChartConfig

// 流量來源— Donut chart
const trafficSourceData = [
  { source: 'organic', visitors: 4820, fill: 'var(--color-organic)' },
  { source: 'direct', visitors: 2340, fill: 'var(--color-direct)' },
  { source: 'social', visitors: 1280, fill: 'var(--color-social)' },
  { source: 'referral', visitors: 642, fill: 'var(--color-referral)' },
]

const trafficSourceConfig = {
  organic: { label: '自然搜尋', color: 'var(--chart-1)' },
  direct: { label: '直接輸入', color: 'var(--chart-2)' },
  social: { label: '社群媒體', color: 'var(--chart-3)' },
  referral: { label: '外部引薦', color: 'var(--chart-4)' },
} satisfies ChartConfig

// 部門支出堆疊— Stacked area chart
const departmentExpenseData = [
  { month: '1 月', engineering: 42, marketing: 18, operations: 12 },
  { month: '2 月', engineering: 45, marketing: 22, operations: 14 },
  { month: '3 月', engineering: 48, marketing: 26, operations: 13 },
  { month: '4 月', engineering: 52, marketing: 24, operations: 16 },
  { month: '5 月', engineering: 56, marketing: 30, operations: 15 },
  { month: '6 月', engineering: 58, marketing: 34, operations: 17 },
]

const departmentExpenseConfig = {
  engineering: { label: '工程', color: 'var(--chart-1)' },
  marketing: { label: '行銷', color: 'var(--chart-2)' },
  operations: { label: '營運', color: 'var(--chart-3)' },
} satisfies ChartConfig

// 各通路訂單(堆疊,總數在上方)— Stacked bar chart with data labels
const channelOrderData = [
  { quarter: '第一季', web: 320, app: 210, store: 180, partner: 140 },
  { quarter: '第二季', web: 360, app: 280, store: 170, partner: 150 },
  { quarter: '第三季', web: 390, app: 340, store: 160, partner: 190 },
  { quarter: '第四季', web: 450, app: 430, store: 210, partner: 230 },
].map((row) => ({ ...row, total: row.web + row.app + row.store + row.partner }))

const channelOrderConfig = {
  web: { label: '官網', color: 'var(--chart-1)' },
  app: { label: 'App', color: 'var(--chart-2)' },
  store: { label: '門市', color: 'var(--chart-3)' },
  partner: { label: '經銷商', color: 'var(--chart-4)' },
} satisfies ChartConfig

// ── Stories ──────────────────────────────────────────────────────────────────

export const BarChartRevenue: Story = {
  name: '長條圖看月營收',
  render: () => (
    <ExampleSection title="下半年營收" description="9 月小幅回落，之後連續三個月成長。12 月營收達 248,900 元。">
      <div className="max-w-2xl">
        <ChartContainer config={revenueConfig}>
          <BarChart accessibilityLayer data={revenueData}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={8} />
            <YAxis
              tickLine={false}
              axisLine={false}
              tickFormatter={(value: number) => `$${(value / 1000).toFixed(0)}k`}
            />
            <ChartTooltip
              content={
                <ChartTooltipContent indicator="dashed" />
              }
            />
            <Bar dataKey="revenue" fill="var(--color-revenue)" radius={4} />
          </BarChart>
        </ChartContainer>
      </div>
    </ExampleSection>
  ),
}

export const StackedBarWithDataLabels: Story = {
  name: '長條圖直接標出數字',
  render: () => (
    <ExampleSection title="各通路每季訂單" description="App 訂單從第一季的 210 筆增加到第四季的 430 筆。每一段標出該通路的筆數，最上方是全季合計。">
      <div className="max-w-2xl">
        <ChartContainer config={channelOrderConfig}>
          <BarChart accessibilityLayer data={channelOrderData} margin={{ top: 24 }}>
            <XAxis dataKey="quarter" tickLine={false} axisLine={false} tickMargin={8} />
            <ChartTooltip content={<ChartTooltipContent />} />
            <ChartLegend content={<ChartLegendContent />} />
            <Bar dataKey="web" stackId="orders" fill="var(--color-web)" isAnimationActive={false}>
              <ChartLabelList dataKey="web" />
            </Bar>
            <Bar dataKey="app" stackId="orders" fill="var(--color-app)" isAnimationActive={false}>
              <ChartLabelList dataKey="app" />
            </Bar>
            <Bar dataKey="store" stackId="orders" fill="var(--color-store)" isAnimationActive={false}>
              <ChartLabelList dataKey="store" />
            </Bar>
            <Bar dataKey="partner" stackId="orders" fill="var(--color-partner)" isAnimationActive={false}>
              <ChartLabelList dataKey="partner" />
              <ChartLabelList dataKey="total" position="top" />
            </Bar>
          </BarChart>
        </ChartContainer>
      </div>
    </ExampleSection>
  ),
}

export const LineChartResponseTime: Story = {
  name: '折線圖看回應時間',
  render: () => (
    <ExampleSection title="本週伺服器回應時間" description="週五有一半的請求在 178 毫秒內完成，95% 在 412 毫秒內完成。實線表示中位數，虛線表示第 95 百分位。">
      <div className="max-w-2xl">
        <ChartContainer config={responseTimeConfig}>
          <LineChart accessibilityLayer data={responseTimeData}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="day" tickLine={false} axisLine={false} tickMargin={8} />
            <YAxis
              tickLine={false}
              axisLine={false}
              tickFormatter={(value: number) => `${value}ms`}
            />
            <ChartTooltip
              content={
                <ChartTooltipContent indicator="line" />
              }
            />
            <ChartLegend content={<ChartLegendContent />} />
            <Line
              dataKey="p50"
              type="monotone"
              stroke="var(--color-p50)"
              strokeWidth={2}
              dot={false}
            />
            <Line
              dataKey="p95"
              strokeDasharray="4 4"
              type="monotone"
              stroke="var(--color-p95)"
              strokeWidth={2}
              dot={false}
            />
          </LineChart>
        </ChartContainer>
      </div>
    </ExampleSection>
  ),
}

export const DonutChartTrafficSource: Story = {
  name: '環圈圖看流量來源',
  render: () => (
    <ExampleSection
      title="網站訪客來源"
      description="自然搜尋帶來 4,820 人，超過總訪客的一半。直接輸入網址有 2,340 人，社群媒體 1,280 人，外部引薦 642 人。"
    >
      <div className="max-w-sm">
        <ChartContainer config={trafficSourceConfig}>
          <PieChart>
            <ChartTooltip content={<ChartTooltipContent hideLabel nameKey="source" />} />
            <Pie
              animationBegin={PIE_ANIMATION_BEGIN}
              data={trafficSourceData}
              dataKey="visitors"
              nameKey="source"
              innerRadius={50}
              strokeWidth={2}
            />
            <ChartLegend content={<ChartLegendContent nameKey="source" />} />
          </PieChart>
        </ChartContainer>
      </div>
    </ExampleSection>
  ),
}

export const StackedAreaChartExpenses: Story = {
  name: '堆疊面積 — 部門支出',
  render: () => (
    <ExampleSection title="上半年部門支出（萬元）" description="月支出從 1 月的 72 萬元增加到 6 月的 109 萬元。最上方的線是總額，各色區塊的厚度代表部門支出。">
      <div className="max-w-2xl">
        <ChartContainer config={departmentExpenseConfig}>
          <AreaChart accessibilityLayer data={departmentExpenseData}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={8} />
            <YAxis
              tickLine={false}
              axisLine={false}
              tickFormatter={(value: number) => `${value}`}
            />
            <ChartTooltip content={<ChartTooltipContent indicator="dot" />} />
            <ChartLegend content={<ChartLegendContent />} />
            <Area
              dataKey="engineering"
              type="monotone"
              stackId="a"
              stroke="var(--color-engineering)"
              strokeWidth={AREA_STROKE_WIDTH}
              fill="var(--color-engineering)"
              fillOpacity={AREA_FILL_OPACITY}
            />
            <Area
              dataKey="marketing"
              type="monotone"
              stackId="a"
              stroke="var(--color-marketing)"
              strokeWidth={AREA_STROKE_WIDTH}
              fill="var(--color-marketing)"
              fillOpacity={AREA_FILL_OPACITY}
            />
            <Area
              dataKey="operations"
              type="monotone"
              stackId="a"
              stroke="var(--color-operations)"
              strokeWidth={AREA_STROKE_WIDTH}
              fill="var(--color-operations)"
              fillOpacity={AREA_FILL_OPACITY}
            />
          </AreaChart>
        </ChartContainer>
      </div>
    </ExampleSection>
  ),
}

// 一張圖只有一個 Tab 停點;圓餅那一層不可操作,不進 Tab 路(chart.spec.md「A11y 預設」)
export const PieHasOneTabStop: Story = {
  name: '圓餅圖只有一個停點(回歸鎖)',
  tags: ['test-only'],
  render: () => (
    <div className="max-w-sm">
      <ChartContainer config={trafficSourceConfig}>
        <PieChart><Pie data={trafficSourceData} dataKey="visitors" nameKey="source" isAnimationActive={false} /></PieChart>
      </ChartContainer>
    </div>
  ),
  play: async ({ canvasElement }) => {
    await waitFor(() => expect(canvasElement.querySelector('.recharts-pie')).not.toBeNull())
    await waitFor(() => expect(Array.from(canvasElement.querySelectorAll('[tabindex="0"]')).map((el) => el.classList[0])).toEqual(['recharts-surface']))
  },
}
