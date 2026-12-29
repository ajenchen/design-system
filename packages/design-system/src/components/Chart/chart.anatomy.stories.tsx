// @anatomy-rationale:
//   SizeMatrix N/A — Chart 寬度由 ResponsiveContainer 自動填滿父層,高度由
//     consumer className 決定(無離散 size tier)。資料密度由 categorical token
//     --chart-1..5 限制,不靠 size。
//   StateBehavior N/A — Chart 是 data viz 容器,互動(hover tooltip / legend
//     toggle)由 Recharts library 處理且為內部行為。已由 Inspector 的 tooltip
//     indicator 切換涵蓋,無 DS 層級的 hover / focus / disabled state。
import type { Meta, StoryObj } from '@storybook/react-vite'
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
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent,
  type ChartConfig,
} from './chart'
import { DocTable, DocText, Td, Th, TokenCell } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ExampleSection, ExampleStack, StoryLink } from '@/design-system/stories-helpers/examples/tutorial-page'
import { AREA_FILL_OPACITY, AREA_STROKE_WIDTH, PIE_ANIMATION_BEGIN } from './_chart-style'
import { ExampleCaption, ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'

const meta: Meta = {
  title: 'Design System/Components/Chart/設計規格',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

// ── Sample data ────────────────────────────────────────────────────────────
// 真實業務場景:六個月網站流量

const visitorData = [
  { month: '1 月', desktop: 186, mobile: 80 },
  { month: '2 月', desktop: 305, mobile: 200 },
  { month: '3 月', desktop: 237, mobile: 120 },
  { month: '4 月', desktop: 73,  mobile: 190 },
  { month: '5 月', desktop: 209, mobile: 130 },
  { month: '6 月', desktop: 214, mobile: 140 },
]

const visitorConfig = {
  desktop: { label: '桌面版', color: 'var(--chart-1)' },
  mobile:  { label: '行動版',  color: 'var(--chart-2)' },
} satisfies ChartConfig

// 訂閱方案分布
const subscriptionData = [
  // nameKey='tier' 的值必須等於 subscriptionConfig 的 key(小寫);顯示標籤由 config.label 提供
  //   (data 的 nameKey 欄位 = 小寫 config key,如 { browser: 'chrome' })。
  //   曾用大寫 'Free' → getPayloadConfig 以 'Free' 查 config 落空 → 圖例標籤全空(2026-07-13 修)。
  { tier: 'free',       users: 820, fill: 'var(--color-free)' },
  { tier: 'pro',        users: 340, fill: 'var(--color-pro)' },
  { tier: 'team',       users: 180, fill: 'var(--color-team)' },
  { tier: 'enterprise', users: 42,  fill: 'var(--color-enterprise)' },
] satisfies { tier: keyof typeof subscriptionConfig; users: number; fill: string }[]

const subscriptionConfig = {
  free:       { label: 'Free',       color: 'var(--chart-1)' },
  pro:        { label: 'Pro',        color: 'var(--chart-2)' },
  team:       { label: 'Team',       color: 'var(--chart-3)' },
  enterprise: { label: 'Enterprise', color: 'var(--chart-4)' },
} satisfies ChartConfig

// formatter 換掉整列:色塊、名稱、數字都要回傳。長相照 ChartTooltipContent 自己的那一列(chart.tsx)
const revenueData = [
  { month: '10 月', revenue: 186300 },
  { month: '11 月', revenue: 203500 },
  { month: '12 月', revenue: 248900 },
]
const revenueConfig = { revenue: { label: '營收', color: 'var(--chart-1)' } } satisfies ChartConfig
const revenueRow = (value: unknown) => (
  <>
    <div className="h-2.5 w-2.5 shrink-0 rounded-sm bg-[var(--color-revenue)]" />
    <div className="flex flex-1 items-center justify-between">
      <span className="text-fg-secondary">{revenueConfig.revenue.label}</span>
      <span className="font-mono font-medium tabular-nums text-foreground">${Number(value).toLocaleString()}</span>
    </div>
  </>
)

// ── Stories ────────────────────────────────────────────────────────────────

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <ExampleStack>
      <ExampleSection
        title="API 速查"
        description={<>圖表透過 <code>dataKey</code> 找到各系列的數值，提示與圖例則共用 <code>ChartConfig</code> 的名稱和配色。畫面見<StoryLink kind="Design System/Components/Chart/設計規格" name="元件檢閱器">元件檢閱器</StoryLink>，長條圖、折線圖、面積圖與圓餅圖都能切換。</>}
      >
        <DocTable>
            <thead><tr><Th>Export</Th><Th>角色</Th><Th>說明</Th></tr></thead>
            <tbody>
              <tr><Td mono>ChartContainer</Td><Td>容器</Td><Td>自動產生各系列的顏色變數 --color-{'{key}'}</Td></tr>
              <tr><Td mono>ChartConfig</Td><Td>型別</Td><Td>{'{'}[key]: {'{'} label, color | theme, icon? {'}'}{'}'}</Td></tr>
              <tr><Td mono>ChartTooltip</Td><Td>Recharts Tooltip alias</Td><Td>直接 re-export Recharts Tooltip</Td></tr>
              <tr><Td mono>ChartTooltipContent</Td><Td>tooltip 視覺</Td><Td>以 indicator 切換標記，hideLabel 和 hideIndicator 可分別隱藏標題和標記</Td></tr>
              <tr><Td mono>ChartTooltipContent.formatter</Td><Td>提示裡的數字</Td><Td>改寫提示裡的每一列，例如加上幣別。色塊、名稱和數字要一起回傳</Td></tr>
              <tr><Td mono>ChartLegend</Td><Td>Recharts Legend alias</Td><Td>直接 re-export</Td></tr>
              <tr><Td mono>ChartLegendContent</Td><Td>legend 視覺</Td><Td>顯示各系列名稱和色塊</Td></tr>
              <tr><Td mono>ChartStyle</Td><Td>系列配色</Td><Td>由 ChartContainer 自動套用</Td></tr>
            </tbody>
          </DocTable>
      </ExampleSection>
      <ExampleSection title="用 formatter 加上幣別" description="滑過 12 月的長條，提示寫「$248,900」。">
        <div className="max-w-md">
          <ChartContainer config={revenueConfig}>
            <BarChart accessibilityLayer data={revenueData}>
              <XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={8} />
              <ChartTooltip content={<ChartTooltipContent formatter={revenueRow} />} />
              <Bar dataKey="revenue" fill="var(--color-revenue)" radius={4} />
            </BarChart>
          </ChartContainer>
        </div>
      </ExampleSection>
    </ExampleStack>
  ),
}

type ChartType = 'bar' | 'line' | 'area' | 'pie'

interface InspectorArgs {
  type: ChartType
  showLegend: boolean
  showGrid: boolean
  tooltipIndicator: 'dot' | 'line' | 'dashed'
}

export const Inspector: Story = {
  name: '元件檢閱器',
  args: {
    type: 'bar',
    showLegend: true,
    showGrid: true,
    tooltipIndicator: 'dot',
  },
  argTypes: {
    type: {
      control: 'select',
      options: ['bar', 'line', 'area', 'pie'],
      description: '切換長條圖、折線圖、面積圖或圓餅圖',
    },
    showLegend: { control: 'boolean', description: '顯示底部圖例' },
    showGrid: { control: 'boolean', if: { arg: 'type', neq: 'pie' }, description: '顯示座標網格' },
    tooltipIndicator: {
      control: 'select',
      options: ['dot', 'line', 'dashed'],
      description: '提示中的標記形狀',
    },
  },
  render: (args) => {
    const { type, showLegend, showGrid, tooltipIndicator } = args as InspectorArgs
    return (
      <ExampleSection title="元件檢閱器" description="長條圖、折線圖與面積圖用同一份訪問量，圓餅圖改用訂閱方案人數，沒有座標網格。滑過圖表，比較圓點、實線與虛線三種標記。">
        <ExampleGroup className="max-w-2xl">
          {type === 'pie' && <ExampleCaption>{subscriptionData.map(({ tier, users }) => `${subscriptionConfig[tier].label} ${users} 人`).join('、')}</ExampleCaption>}
          <ChartContainer config={type === 'pie' ? subscriptionConfig : visitorConfig}>
            {type === 'bar' ? (
              <BarChart accessibilityLayer data={visitorData}>
                {showGrid && <CartesianGrid vertical={false} />}
                <XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={8} />
                <YAxis tickLine={false} axisLine={false} />
                <ChartTooltip content={<ChartTooltipContent indicator={tooltipIndicator} />} />
                {showLegend && <ChartLegend content={<ChartLegendContent />} />}
                <Bar dataKey="desktop" fill="var(--color-desktop)" radius={4} />
                <Bar dataKey="mobile" fill="var(--color-mobile)" radius={4} />
              </BarChart>
            ) : type === 'line' ? (
              <LineChart accessibilityLayer data={visitorData}>
                {showGrid && <CartesianGrid vertical={false} />}
                <XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={8} />
                <YAxis tickLine={false} axisLine={false} />
                <ChartTooltip content={<ChartTooltipContent indicator={tooltipIndicator} />} />
                {showLegend && <ChartLegend content={<ChartLegendContent />} />}
                <Line dataKey="desktop" type="monotone" stroke="var(--color-desktop)" strokeWidth={2} dot={false} />
                <Line dataKey="mobile" type="monotone" stroke="var(--color-mobile)" strokeWidth={2} strokeDasharray="4 4" dot={false} />
              </LineChart>
            ) : type === 'area' ? (
              <AreaChart accessibilityLayer data={visitorData}>
                {showGrid && <CartesianGrid vertical={false} />}
                <XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={8} />
                <YAxis tickLine={false} axisLine={false} />
                <ChartTooltip content={<ChartTooltipContent indicator={tooltipIndicator} />} />
                {showLegend && <ChartLegend content={<ChartLegendContent />} />}
                <Area dataKey="desktop" type="monotone" stroke="var(--color-desktop)" fill="var(--color-desktop)" fillOpacity={AREA_FILL_OPACITY} strokeWidth={AREA_STROKE_WIDTH} stackId="visitors" />
                <Area dataKey="mobile" type="monotone" stroke="var(--color-mobile)" fill="var(--color-mobile)" fillOpacity={AREA_FILL_OPACITY} strokeWidth={AREA_STROKE_WIDTH} stackId="visitors" />
              </AreaChart>
            ) : (
              <PieChart>
                <ChartTooltip content={<ChartTooltipContent hideLabel nameKey="tier" indicator={tooltipIndicator} />} />
                <Pie animationBegin={PIE_ANIMATION_BEGIN} data={subscriptionData} dataKey="users" nameKey="tier" innerRadius={40} strokeWidth={2} />
                {showLegend && <ChartLegend content={<ChartLegendContent nameKey="tier" />} />}
              </PieChart>
            )}
          </ChartContainer>
        </ExampleGroup>
      </ExampleSection>
    )
  },
}

export const ColorMatrix: Story = {
  name: '色彩對照表',
  render: () => (
    <ExampleStack>
      <ExampleSection title="五種系列色" description="使用圖表專屬色，避免按鈕等互動元件換色時改變資料系列的意義。">
        <DocTable>
            <thead><tr><Th>Token</Th><Th>淺色</Th><Th>深色</Th><Th>建議</Th></tr></thead>
            <tbody>
              <tr><Td><TokenCell token="--chart-1" display="fill-chart-1" /></Td><Td mono>blue-6</Td><Td mono>blue-6</Td><Td>第一類別(主要)</Td></tr>
              <tr><Td><TokenCell token="--chart-2" display="fill-chart-2" /></Td><Td mono>purple-6</Td><Td mono>purple-6</Td><Td>第二類別</Td></tr>
              <tr><Td><TokenCell token="--chart-3" display="fill-chart-3" /></Td><Td mono>green-6</Td><Td mono>green-6</Td><Td>第三類別</Td></tr>
              <tr><Td><TokenCell token="--chart-4" display="fill-chart-4" /></Td><Td mono>yellow-7</Td><Td mono>yellow-6</Td><Td>第四類別</Td></tr>
              <tr><Td><TokenCell token="--chart-5" display="fill-chart-5" /></Td><Td mono>deep-orange-6</Td><Td mono>deep-orange-6</Td><Td>第五類別</Td></tr>
            </tbody>
          </DocTable>
      </ExampleSection>
      <ExampleSection title="座標、提示與圖例" description="長條圖以色帶標示指向的區域，折線圖則顯示一條比網格更深的線。">
        <DocTable>
            <thead><tr><Th>區塊</Th><Th>Token / utility</Th><Th>說明</Th></tr></thead>
            <tbody>
              <tr><Td>整體文字</Td><Td mono>text-caption</Td><Td>所有 chart 內部文字(axis / legend / tooltip)預設 caption 大小</Td></tr>
              <tr><Td>Tooltip bg</Td><Td><TokenCell token="--surface-raised" display="bg-surface-raised" /></Td><Td>浮層底色(與 Popover / Dialog 同源)</Td></tr>
              <tr><Td>Tooltip border</Td><Td><TokenCell token="--border" display="border-border" /></Td><Td>標準邊框</Td></tr>
              <tr><Td>Tooltip shadow</Td><Td mono>shadow-[var(--elevation-200)]</Td><Td>浮層 elevation(與 Popover / Dialog 同級)</Td></tr>
              <tr><Td>Tooltip label</Td><Td mono>font-medium</Td><Td>上方 label(系列名 / x 軸值)</Td></tr>
              <tr><Td>Tooltip 值</Td><Td mono>font-mono font-medium tabular-nums</Td><Td>數字用 mono + tabular-nums 對齊</Td></tr>
              <tr><Td>Tooltip 類別</Td><Td><TokenCell token="--fg-secondary" display="text-fg-secondary" /></Td><Td>類別名稱(Desktop / Mobile...)</Td></tr>
              <tr><Td>Legend 文字</Td><Td><TokenCell token="--fg-secondary" display="text-fg-secondary" /></Td><Td>與 Tooltip 類別同</Td></tr>
              <tr><Td>Grid line</Td><Td><TokenCell token="--divider" display="stroke-divider" /></Td><Td>Cartesian 網格線(比 border 更淡,不搶視覺)</Td></tr>
              <tr><Td>Axis tick</Td><Td><TokenCell token="--fg-secondary" display="fill-fg-secondary" /></Td><Td>軸刻度標籤色</Td></tr>
              <tr><Td>軸標題</Td><Td><TokenCell token="--foreground" display="fill-foreground" /></Td><Td>整條軸的小標,加 font-medium</Td></tr>
              <tr><Td>滑過指示(長條圖的帶)</Td><Td><TokenCell token="--neutral-hover" display="fill-neutral-hover" /></Td><Td>與資料表格列的滑過同色</Td></tr>
              <tr><Td>滑過指示(折線等的線)</Td><Td><TokenCell token="--border" display="stroke-border" /></Td><Td>比網格線高一階,看得出是滑過指示、不是網格</Td></tr>
            </tbody>
          </DocTable>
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
      <DocText>按 Tab 聚焦圖表後，用左右方向鍵逐點查看長條、折線或面積圖。Recharts 3 預設啟用 <code>accessibilityLayer</code>，提示以 <code>role="status"</code> 通知螢幕閱讀器目前的系列與數值。</DocText>
      <DocText>圓餅圖與環圈圖聚焦後也可以用左右方向鍵逐片看。資料多時，在圖旁提供數值摘要或資料表。多系列圖可用<StoryLink kind="Design System/Components/Chart/展示" name="折線圖看回應時間">實線與虛線</StoryLink>補足色彩差異。</DocText>
    </ExampleSection>
  ),
}
