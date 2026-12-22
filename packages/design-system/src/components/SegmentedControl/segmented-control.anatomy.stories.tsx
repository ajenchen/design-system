// @anatomy-rationale:
//   ColorMatrix represented as StateBehavior「視覺狀態對照」段 — SegmentedControl
//     不分 variant 色彩(全 DS 統一 surface / fg-secondary unselected,primary
//     selected),色彩變化僅由 state 驅動。State 色彩矩陣(unselected / hover /
//     selected / disabled × bg / text / border / z-index)已由 StateBehavior(5.)
//     完整對照,獨立 ColorMatrix 會與 StateBehavior 重複。
import * as React from 'react'
import { useArgs } from 'storybook/preview-api'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { AlignLeft, AlignCenter, AlignRight, List, LayoutGrid, Calendar } from 'lucide-react'
import { SegmentedControl, SegmentedControlItem } from './segmented-control'
import { Badge } from '@/design-system/components/Badge/badge'
import { H3, Desc, Td, Th, TokenCell } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ScrollArea, ScrollBar } from '@/design-system/components/ScrollArea/scroll-area'

const meta: Meta<React.ComponentProps<typeof SegmentedControl> & { iconOnly?: boolean }> = {
  title: 'Design System/Components/SegmentedControl/設計規格',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj<typeof meta>

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <div className="flex flex-col gap-10">
      <div>
        <H3>群組與選項</H3>
        <Desc>一組放 2 至 5 個選項。每項依序放圖示、文字與計數，間距為 <code>gap-1</code>，文字兩側各留 <code>px-1</code>。</Desc>
        <div className="flex flex-col gap-3 border border-border rounded-md p-4 max-w-md">
          <SegmentedControl defaultValue="all">
            <SegmentedControlItem value="all" badge={<Badge count={12} variant="low" />}>全部</SegmentedControlItem>
            <SegmentedControlItem value="active" badge={<Badge count={3} variant="high" />}>進行中</SegmentedControlItem>
            <SegmentedControlItem value="done">已完成</SegmentedControlItem>
          </SegmentedControl>
        </div>
      </div>

      <div>
        <H3>Props 速查</H3>
        <ScrollArea>
          <table className="text-caption border-collapse">
            <thead><tr><Th>Prop</Th><Th>Type</Th><Th>Default</Th><Th>說明</Th></tr></thead>
            <tbody>
              {[
                ['SegmentedControl', '', '', ''],
                ['  value / defaultValue', 'string', '必填', '指定可選項目的值'],
                ['  onValueChange', '(value: string) => void', '—', '切換 callback'],
                ['  size', "'xs' | 'sm' | 'md' | 'lg'", "'md'", '對齊 --field-height-*(跟 Button / Input 同,field-height family 共享 default md)'],
                ['  width', "'hug' | 'fill'", "'hug'", 'hug 跟內容 vs fill 撐滿父容器並等分'],
                ['  iconOnly', 'boolean', 'false', '整組使用純圖示'],
                ['  disabled', 'boolean', 'false', '整個 SegmentedControl 停用'],
                ['SegmentedControlItem', '', '', ''],
                ['  value', 'string', '必填', '唯一識別碼'],
                ['  startIcon', 'LucideIcon', '—', 'label 左側 icon'],
                ['  badge', 'ReactNode', '—', 'label 右側 badge(計數指示器,如「全部 12」)'],
                ['  aria-label', 'string', '(iconOnly 必填)', '提供讀屏名稱與提示文字'],
                ['  disabled', 'boolean', 'false', '停用個別選項，避免停用目前的值'],
                ['  disabledReason', 'string', '—', '說明停用原因，方向鍵可停留查看'],
              ].map(([p, t, d, desc]) => (
                <tr key={p}><Td mono>{p}</Td><Td mono>{t}</Td><Td mono>{d}</Td><Td>{desc}</Td></tr>
              ))}
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </div>
    </div>
  ),
}

export const Inspector: Story = {
  name: '元件檢閱器',
  parameters: {
    docs: { description: { story: '切換選取值、尺寸和寬度，查看同一組選項的排列。' } },
  },
  args: {
    size: 'md',
    value: 'board',
    width: 'hug',
    iconOnly: false,
    disabled: false,
  },
  argTypes: {
    size: { control: 'radio', options: ['xs', 'sm', 'md', 'lg'] },
    value: {
      control: 'radio',
      options: ['list', 'board', 'calendar'],
      description: '目前檢視，點選下方項目也會同步。',
    },
    width: { control: 'inline-radio', options: ['hug', 'fill'], description: 'hug 按內容決定寬度，fill 等分整行。' },
    iconOnly: { control: 'boolean', description: '整組改為只顯示圖示。' },
    disabled: { control: 'boolean' },
  },
  render: function SegmentedControlInspector(args) {
    const [, updateArgs] = useArgs<{ value: string }>()
    return (
      <div className="max-w-md">
        <SegmentedControl {...args} aria-label="檢視模式" onValueChange={(value) => updateArgs({ value })}>
          {args.iconOnly ? (
            <>
              <SegmentedControlItem value="list" startIcon={List} aria-label="清單" />
              <SegmentedControlItem value="board" startIcon={LayoutGrid} aria-label="看板" />
              <SegmentedControlItem value="calendar" startIcon={Calendar} aria-label="行事曆" />
            </>
          ) : (
            <>
              <SegmentedControlItem value="list">清單</SegmentedControlItem>
              <SegmentedControlItem value="board">看板</SegmentedControlItem>
              <SegmentedControlItem value="calendar">行事曆</SegmentedControlItem>
            </>
          )}
        </SegmentedControl>
      </div>
    )
  },
}

export const SizeMatrix: Story = {
  name: '尺寸對照表',
  render: () => (
    <div className="flex flex-col gap-8">
      <div>
        <H3>四種尺寸與欄位高度</H3>
        <ScrollArea className="mb-4">
          <table className="text-caption border-collapse">
            <thead><tr><Th>Size</Th><Th>Token</Th><Th>Padding</Th><Th>字體</Th><Th>Icon</Th></tr></thead>
            <tbody>
              <tr><Td mono>xs</Td><Td mono>--field-height-xs(固定)</Td><Td mono>px-2</Td><Td>text-caption</Td><Td mono>16</Td></tr>
              <tr><Td mono>sm</Td><Td mono>--field-height-sm</Td><Td mono>px-3</Td><Td>text-body</Td><Td mono>16</Td></tr>
              <tr><Td mono>md ★default</Td><Td mono>--field-height-md</Td><Td mono>px-3</Td><Td>text-body</Td><Td mono>16</Td></tr>
              <tr><Td mono>lg</Td><Td mono>--field-height-lg</Td><Td mono>px-3</Td><Td>text-body-lg</Td><Td mono>20</Td></tr>
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
        <div className="flex flex-col gap-4">
          {(['xs', 'sm', 'md', 'lg'] as const).map(size => (
            <div key={size} className="flex items-center gap-4">
              <span className="text-caption text-fg-muted font-mono w-14">{size}</span>
              <SegmentedControl size={size} defaultValue="a">
                <SegmentedControlItem value="a">日</SegmentedControlItem>
                <SegmentedControlItem value="b">週</SegmentedControlItem>
                <SegmentedControlItem value="c">月</SegmentedControlItem>
              </SegmentedControl>
            </div>
          ))}
        </div>
      </div>
    </div>
  ),
}

export const StateBehavior: Story = {
  name: '狀態行為',
  render: () => (
    <div className="flex flex-col gap-8">
      <div>
        <H3>視覺狀態對照</H3>
        <ScrollArea className="mb-4">
          <table className="text-caption border-collapse">
            <thead><tr><Th>State</Th><Th>Bg</Th><Th>Text</Th><Th>Border</Th><Th>Z-index</Th></tr></thead>
            <tbody>
              <tr><Td>Unselected</Td><Td><TokenCell token="--surface" display="bg-surface" /></Td><Td><TokenCell token="--fg-secondary" display="text-fg-secondary" /></Td><Td><TokenCell token="--border" display="border-border" /></Td><Td>—</Td></tr>
              <tr><Td>Hover unselected</Td><Td><TokenCell token="--surface" display="bg-surface(不變)" /></Td><Td><TokenCell token="--foreground" display="text-foreground" /></Td><Td><TokenCell token="--border-hover" display="border-border-hover" /></Td><Td mono>z-[5](hover 邊框浮上)</Td></tr>
              <tr><Td>Selected</Td><Td><TokenCell token="--surface" display="bg-surface" /></Td><Td><TokenCell token="--primary" display="text-primary" /></Td><Td><TokenCell token="--primary" display="border-primary" /></Td><Td mono>z-10(浮在相鄰 item border 上)</Td></tr>
              <tr><Td>Disabled</Td><Td>bg-surface(不變)</Td><Td>text-fg-disabled</Td><Td>border-border(不變,hover 鎖定)</Td><Td>—</Td></tr>
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-4">
            <span className="text-caption text-fg-muted w-32">可選取</span>
            <SegmentedControl defaultValue="b">
              <SegmentedControlItem value="a">日</SegmentedControlItem>
              <SegmentedControlItem value="b">週</SegmentedControlItem>
              <SegmentedControlItem value="c">月</SegmentedControlItem>
            </SegmentedControl>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-caption text-fg-muted w-32">整組停用</span>
            <SegmentedControl defaultValue="b" disabled>
              <SegmentedControlItem value="a">日</SegmentedControlItem>
              <SegmentedControlItem value="b">週</SegmentedControlItem>
              <SegmentedControlItem value="c">月</SegmentedControlItem>
            </SegmentedControl>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-caption text-fg-muted w-32">單項停用</span>
            <SegmentedControl defaultValue="a">
              <SegmentedControlItem value="a">日</SegmentedControlItem>
              <SegmentedControlItem value="b">週</SegmentedControlItem>
              <SegmentedControlItem value="c" disabled>月</SegmentedControlItem>
            </SegmentedControl>
          </div>
        </div>
      </div>

      <div>
        <H3>相鄰選項的邊框</H3>
        <Desc>相鄰邊框重疊 1px，選中項目的邊框置頂。只有最外側兩端保留圓角。</Desc>
      </div>
    </div>
  ),
}

export const FullWidthMatrix: Story = {
  name: '寬度模式',
  render: () => (
    <div className="flex flex-col gap-8">
      <div>
        <H3>內容寬度與等分寬度</H3>
        <Desc>上方為預設的 <code>hug</code>，各項依文字決定寬度。下方的 <code>fill</code> 將同一行平均分配給各項。</Desc>
        <div className="flex flex-col gap-3 max-w-md">
          {(['hug', 'fill'] as const).map(width => (
            <div key={width} className="border border-dashed border-divider rounded-md p-4">
              <SegmentedControl aria-label="工作狀態" defaultValue="all" width={width}>
                <SegmentedControlItem value="all">全部</SegmentedControlItem>
                <SegmentedControlItem value="active">進行中</SegmentedControlItem>
                <SegmentedControlItem value="done">已完成</SegmentedControlItem>
              </SegmentedControl>
            </div>
          ))}
        </div>
      </div>
    </div>
  ),
}

export const IconOnlyMatrix: Story = {
  name: '純圖示（群組層）',
  render: () => (
    <div className="flex flex-col gap-8">
      <div>
        <H3>整組設為純圖示</H3>
        <Desc>在群組設定 <code>iconOnly</code>。每項都要提供 <code>aria-label</code>，同時作為讀屏名稱和提示文字。</Desc>
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-4">
            <span className="text-caption text-fg-muted w-24">對齊選擇</span>
            <SegmentedControl iconOnly defaultValue="left">
              <SegmentedControlItem value="left" startIcon={AlignLeft} aria-label="靠左" />
              <SegmentedControlItem value="center" startIcon={AlignCenter} aria-label="置中" />
              <SegmentedControlItem value="right" startIcon={AlignRight} aria-label="靠右" />
            </SegmentedControl>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-caption text-fg-muted w-24">檢視模式</span>
            <SegmentedControl iconOnly defaultValue="list">
              <SegmentedControlItem value="list" startIcon={List} aria-label="清單" />
              <SegmentedControlItem value="grid" startIcon={LayoutGrid} aria-label="格狀" />
              <SegmentedControlItem value="calendar" startIcon={Calendar} aria-label="行事曆" />
            </SegmentedControl>
          </div>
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
      <h3 className="text-h5 text-foreground mb-[var(--layout-space-tight)]">無障礙設計</h3>
      <div className="flex flex-col gap-[var(--layout-space-tight)]">
        <p><b>ARIA / Pattern</b>:繼承 Radix toggle-group primitive 的無障礙預設——整組 <code>role="radiogroup"</code>,每個 item <code>role="radio"</code>(type="single" 互斥選一,<code>aria-checked</code> 標選中),鍵盤導覽由 primitive 處理。整組的 role 隨 Radix 版本:@radix-ui/react-toggle-group 1.2.2 起是 <code>radiogroup</code>,1.1.x 是 <code>group</code>。詳 <a href="https://www.radix-ui.com/primitives/docs/components/toggle-group#accessibility" target="_blank" rel="noopener noreferrer">Radix Accessibility docs</a>。</p>
        {/* 根的 role 隨 Radix 版本變,是規格「繼承 Radix 預設」原則的直接結果(0.1.0-beta.160 起既有)。依據:1.2.2 dist/index.mjs:28(radiogroup)/ :155(radio);1.1.11 dist/index.mjs:107(group)。規格 segmented-control.spec.md「A11y 預設」同句 */}
        <ul className="list-disc pl-5 space-y-1">
          <li>按 Tab 進入選中項目。方向鍵只移動焦點，按 Enter 或空白鍵才會選取。</li>
          <li>在 Toolbar 內，左右鍵沿工具列移動，上下鍵在組內循環。</li>
          <li>有停用原因的選項能聚焦並讀出原因，不能選取。沒有原因的停用項會被略過。</li>
        </ul>
        <p>鍵盤焦點框向外延伸 2px，並以 <code>focus-visible:z-20</code> 顯示在相鄰選項上方。</p>
      </div>
    </div>
  ),
}
