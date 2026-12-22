// @benchmark-unverified-blanket: file-level retraction per M22 (d) — claims herein not individually URL-cited; treat as unverified visual/usage rumor unless retrofit per-claim. Hook escape preserved.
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
import { H3, Desc, Td, Th, TokenCell } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { StoryLink, ExampleStack } from '@/design-system/stories-helpers/examples/tutorial-page'
import { AREA_FILL_OPACITY, AREA_STROKE_WIDTH, PIE_ANIMATION_BEGIN } from './_chart-style'
import { ScrollArea, ScrollBar } from '@/design-system/components/ScrollArea/scroll-area'

const meta: Meta = {
  title: 'Design System/Components/Chart/設計規格',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

// ── Sample data ────────────────────────────────────────────────────────────
// 真實業務場景:六個月網站流量(對標 Vercel Analytics dashboard)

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

// 訂閱方案分布(對標 Stripe dashboard)
const subscriptionData = [
  // nameKey='tier' 的值必須等於 subscriptionConfig 的 key(小寫);顯示標籤由 config.label 提供
  //   (shadcn pie canonical:data 的 nameKey 欄位 = 小寫 config key,如 { browser: 'chrome' })。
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

// ── Stories ────────────────────────────────────────────────────────────────

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <ExampleStack>
      <div>
        <H3>桌面版與行動版的月訪問量</H3>
        <Desc>圖表透過 <code>dataKey</code> 找到各系列的數值，提示與圖例則共用 <code>ChartConfig</code> 的名稱和配色。</Desc>
        <div className="max-w-2xl">
          <ChartContainer config={visitorConfig}>
            <BarChart accessibilityLayer data={visitorData}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={8} />
              <YAxis tickLine={false} axisLine={false} />
              <ChartTooltip content={<ChartTooltipContent indicator="dot" />} />
              <ChartLegend content={<ChartLegendContent />} />
              <Bar dataKey="desktop" fill="var(--color-desktop)" radius={4} />
              <Bar dataKey="mobile" fill="var(--color-mobile)" radius={4} />
            </BarChart>
          </ChartContainer>
        </div>
      </div>

      <div>
        <H3>API 速查</H3>
        <ScrollArea>
          <table className="text-caption border-collapse">
            <thead><tr><Th>Export</Th><Th>角色</Th><Th>說明</Th></tr></thead>
            <tbody>
              <tr><Td mono>ChartContainer</Td><Td>容器</Td><Td>自動產生各系列的顏色變數 --color-{'{key}'}</Td></tr>
              <tr><Td mono>ChartConfig</Td><Td>型別</Td><Td>{'{'}[key]: {'{'} label, color | theme, icon? {'}'}{'}'}</Td></tr>
              <tr><Td mono>ChartTooltip</Td><Td>Recharts Tooltip alias</Td><Td>直接 re-export Recharts Tooltip</Td></tr>
              <tr><Td mono>ChartTooltipContent</Td><Td>tooltip 視覺</Td><Td>以 indicator 切換標記，hideLabel 和 hideIndicator 可分別隱藏標題和標記</Td></tr>
              <tr><Td mono>ChartLegend</Td><Td>Recharts Legend alias</Td><Td>直接 re-export</Td></tr>
              <tr><Td mono>ChartLegendContent</Td><Td>legend 視覺</Td><Td>顯示各系列名稱和色塊</Td></tr>
              <tr><Td mono>ChartStyle</Td><Td>系列配色</Td><Td>由 ChartContainer 自動套用</Td></tr>
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </div>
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
  parameters: {
    docs: {
      description: {
        story:
          '長條圖、折線圖與面積圖使用同一份訪問量資料。圓餅圖改用訂閱方案人數，沒有座標網格。切換提示標記，查看圓點、實線與虛線的差別。',
      },
    },
  },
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
      <div className="max-w-2xl">
        {type === 'pie' && <Desc>{subscriptionData.map(({ tier, users }) => `${subscriptionConfig[tier].label} ${users} 人`).join('、')}</Desc>}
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
      </div>
    )
  },
}

export const CategoryTokens: Story = {
  name: '類別配色設計變數',
  render: () => (
    <div className="flex flex-col gap-8">
      <div>
        <H3>五種系列色</H3>
        <Desc>使用圖表專屬色，避免按鈕等互動元件換色時改變資料系列的意義。</Desc>
        <ScrollArea>
          <table className="text-caption border-collapse">
            <thead><tr><Th>Token</Th><Th>淺色</Th><Th>深色</Th><Th>建議</Th></tr></thead>
            <tbody>
              <tr><Td><TokenCell token="--chart-1" display="fill-chart-1" /></Td><Td mono>blue-6</Td><Td mono>blue-6</Td><Td>第一類別(主要)</Td></tr>
              <tr><Td><TokenCell token="--chart-2" display="fill-chart-2" /></Td><Td mono>purple-6</Td><Td mono>purple-6</Td><Td>第二類別</Td></tr>
              <tr><Td><TokenCell token="--chart-3" display="fill-chart-3" /></Td><Td mono>green-6</Td><Td mono>green-6</Td><Td>第三類別</Td></tr>
              <tr><Td><TokenCell token="--chart-4" display="fill-chart-4" /></Td><Td mono>yellow-7</Td><Td mono>yellow-6</Td><Td>第四類別</Td></tr>
              <tr><Td><TokenCell token="--chart-5" display="fill-chart-5" /></Td><Td mono>deep-orange-6</Td><Td mono>deep-orange-6</Td><Td>第五類別</Td></tr>
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </div>
    </div>
  ),
}

export const ColorMatrix: Story = {
  name: '色彩對照表',
  render: () => (
    <div className="flex flex-col gap-8">
      <div>
        <H3>座標、提示與圖例</H3>
        <Desc>長條圖以色帶標示指向的區域，折線圖則顯示一條比網格更深的線。</Desc>
        <ScrollArea>
          <table className="text-caption border-collapse">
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
              <tr><Td>Axis tick</Td><Td><TokenCell token="--fg-muted" display="fill-fg-muted" /></Td><Td>軸刻度標籤色</Td></tr>
              <tr><Td>滑過指示(長條圖的帶)</Td><Td><TokenCell token="--neutral-hover" display="fill-neutral-hover" /></Td><Td>與資料表格列的滑過同色</Td></tr>
              <tr><Td>滑過指示(折線等的線)</Td><Td><TokenCell token="--border" display="stroke-border" /></Td><Td>比網格線高一階,看得出是滑過指示、不是網格</Td></tr>
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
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
      {/* 標題 → 一段文字 = tight(內容之間本來就是 tight;A4 甲,寫死 mb-2 改 token、跟著密度) */}
      <h3 className="text-h5 text-foreground mb-[var(--layout-space-tight)]">無障礙設計</h3>
      <p>按 Tab 聚焦圖表後，用左右方向鍵逐點查看長條、折線或面積圖。Recharts 3 預設啟用 <code>accessibilityLayer</code>，提示以 <code>role="status"</code> 通知螢幕閱讀器目前的系列與數值。</p>
      <p>圓餅圖與環圈圖可聚焦，但方向鍵無法逐片瀏覽。請在圖旁提供數值摘要或資料表。多系列圖可用<StoryLink kind="Design System/Components/Chart/展示" name="折線圖看回應時間">實線與虛線</StoryLink>補足色彩差異。</p>
    </div>
  ),
}
