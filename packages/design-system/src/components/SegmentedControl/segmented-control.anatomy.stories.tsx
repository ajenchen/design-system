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
import { DocTable, DocText, SpecLabel, Td, Th, TokenCell } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ExampleSection, ExampleStack, StoryLink, TutorialList } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta<React.ComponentProps<typeof SegmentedControl> & { iconOnly?: boolean }> = {
  title: 'Design System/Components/SegmentedControl/設計規格',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj<typeof meta>

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <ExampleStack>
      <ExampleSection title="群組與選項" description={<>一組放 2 至 5 個選項。每項依序放圖示、文字與計數，間距為 <code>gap-1</code>（<code>xs</code> 沒有間距），文字兩側各留 <code>px-1</code>。</>}>
        <div className="flex flex-col gap-3 border border-border rounded-md p-[var(--layout-space-loose)] max-w-md">
          <SegmentedControl defaultValue="all">
            <SegmentedControlItem value="all" badge={<Badge count={12} variant="low" />}>全部</SegmentedControlItem>
            <SegmentedControlItem value="active" badge={<Badge count={3} variant="high" />}>進行中</SegmentedControlItem>
            <SegmentedControlItem value="done">已完成</SegmentedControlItem>
          </SegmentedControl>
        </div>
      </ExampleSection>

      <ExampleSection title="Props 速查">
        <DocTable>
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
          </DocTable>
      </ExampleSection>
    </ExampleStack>
  ),
}

export const Inspector: Story = {
  name: '元件檢閱器',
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
      <ExampleSection
        title="元件檢閱器"
        description={<>切換選取值、尺寸、寬度和純圖示，查看同一組選項的排列。高度、字級和四種模式跟輸入欄位共用，對照見 Field 的<StoryLink kind="Design System/Components/Field/設計規格" name="尺寸對照表">設計規格</StoryLink>。</>}
      >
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
      </ExampleSection>
    )
  },
}

export const SizeMatrix: Story = {
  name: '尺寸對照表',
  render: () => (
    <ExampleStack>
      <ExampleSection title="四種尺寸" description="sm、md、lg 的高度和字級跟輸入欄位相同。xs 留給空間很小的工具列，以純圖示為主。選項有文字時從 sm 開始選。">
        <DocTable>
            <thead><tr><Th>屬性</Th><Th>xs</Th><Th>sm / md ★default / lg</Th></tr></thead>
            <tbody>
              <tr><Td>高度</Td><Td mono>--field-height-xs(固定)</Td><Td>跟輸入欄位相同，隨密度切換</Td></tr>
              <tr><Td>字級</Td><Td mono>text-caption</Td><Td>跟輸入欄位相同</Td></tr>
              <tr><Td>左右內距</Td><Td mono>px-2</Td><Td mono>px-3</Td></tr>
              <tr><Td>圖示、文字和計數之間</Td><Td mono>gap-0</Td><Td mono>gap-1</Td></tr>
              <tr><Td>純圖示</Td><Td>正方形，沒有內距</Td><Td>正方形，沒有內距</Td></tr>
            </tbody>
          </DocTable>
        <div className="flex flex-col gap-4">
          {(['xs', 'sm', 'md', 'lg'] as const).map(size => (
            <div key={size} className="flex items-center gap-4">
              <SpecLabel mono className="w-14">{size}</SpecLabel>
              <SegmentedControl iconOnly size={size} defaultValue="left" aria-label={`文字對齊 ${size}`}>
                <SegmentedControlItem value="left" startIcon={AlignLeft} aria-label="靠左" />
                <SegmentedControlItem value="center" startIcon={AlignCenter} aria-label="置中" />
                <SegmentedControlItem value="right" startIcon={AlignRight} aria-label="靠右" />
              </SegmentedControl>
              {size !== 'xs' && (
                <SegmentedControl size={size} defaultValue="a" aria-label={`統計期間 ${size}`}>
                  <SegmentedControlItem value="a">日</SegmentedControlItem>
                  <SegmentedControlItem value="b">週</SegmentedControlItem>
                  <SegmentedControlItem value="c">月</SegmentedControlItem>
                </SegmentedControl>
              )}
            </div>
          ))}
        </div>
      </ExampleSection>

      <ExampleSection title="內容寬度與等分寬度" description={<>上方為預設的 <code>hug</code>，各項依文字決定寬度。下方的 <code>fill</code> 將同一行平均分配給各項。</>}>
        <div className="flex flex-col gap-3 max-w-md">
          {(['hug', 'fill'] as const).map(width => (
            <div key={width} className="border border-dashed border-divider rounded-md p-[var(--layout-space-loose)]">
              <SegmentedControl aria-label="工作狀態" defaultValue="all" width={width}>
                <SegmentedControlItem value="all">全部</SegmentedControlItem>
                <SegmentedControlItem value="active">進行中</SegmentedControlItem>
                <SegmentedControlItem value="done">已完成</SegmentedControlItem>
              </SegmentedControl>
            </div>
          ))}
        </div>
      </ExampleSection>
    </ExampleStack>
  ),
}

export const StateBehavior: Story = {
  name: '狀態行為',
  render: () => (
    <ExampleStack>
      <ExampleSection title="視覺狀態對照">
        <DocTable>
            <thead><tr><Th>State</Th><Th>Bg</Th><Th>Text</Th><Th>Border</Th><Th>Z-index</Th></tr></thead>
            <tbody>
              <tr><Td>Unselected</Td><Td><TokenCell token="--surface" display="bg-surface" /></Td><Td><TokenCell token="--fg-secondary" display="text-fg-secondary" /></Td><Td><TokenCell token="--border" display="border-border" /></Td><Td>—</Td></tr>
              <tr><Td>Hover unselected</Td><Td><TokenCell token="--surface" display="bg-surface(不變)" /></Td><Td><TokenCell token="--foreground" display="text-foreground" /></Td><Td><TokenCell token="--border-hover" display="border-border-hover" /></Td><Td mono>z-[5](hover 邊框浮上)</Td></tr>
              <tr><Td>Selected</Td><Td><TokenCell token="--surface" display="bg-surface" /></Td><Td><TokenCell token="--primary" display="text-primary" /></Td><Td><TokenCell token="--primary" display="border-primary" /></Td><Td mono>z-10(浮在相鄰 item border 上)</Td></tr>
              <tr><Td>Hover selected</Td><Td><TokenCell token="--surface" display="bg-surface(不變)" /></Td><Td><TokenCell token="--primary-hover" display="text-primary-hover" /></Td><Td><TokenCell token="--primary-hover" display="border-primary-hover" /></Td><Td mono>z-10(同 Selected)</Td></tr>
              <tr><Td>Disabled</Td><Td mono>bg-surface(不變)</Td><Td mono>text-fg-disabled</Td><Td mono>border-border(不變,hover 鎖定)</Td><Td>—</Td></tr>
            </tbody>
          </DocTable>
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-4">
            <SpecLabel className="w-32">可選取</SpecLabel>
            <SegmentedControl defaultValue="b">
              <SegmentedControlItem value="a">日</SegmentedControlItem>
              <SegmentedControlItem value="b">週</SegmentedControlItem>
              <SegmentedControlItem value="c">月</SegmentedControlItem>
            </SegmentedControl>
          </div>
          <div className="flex items-center gap-4">
            <SpecLabel className="w-32">整組停用</SpecLabel>
            <SegmentedControl defaultValue="b" disabled>
              <SegmentedControlItem value="a">日</SegmentedControlItem>
              <SegmentedControlItem value="b">週</SegmentedControlItem>
              <SegmentedControlItem value="c">月</SegmentedControlItem>
            </SegmentedControl>
          </div>
          <div className="flex items-center gap-4">
            <SpecLabel className="w-32">單項停用</SpecLabel>
            <SegmentedControl defaultValue="a">
              <SegmentedControlItem value="a">日</SegmentedControlItem>
              <SegmentedControlItem value="b">週</SegmentedControlItem>
              <SegmentedControlItem value="c" disabled>月</SegmentedControlItem>
            </SegmentedControl>
          </div>
        </div>
      </ExampleSection>

      <ExampleSection title="相鄰選項的邊框" description="相鄰邊框重疊 1px，選中項目的邊框置頂。只有最外側兩端保留圓角。" />
    </ExampleStack>
  ),
}

// 量測用:overlay-story-contract-invariant.mjs(提示跟名稱同字)與 agent-message-overflow-invariant.mjs(純圖示的選中色)都開這一則。
// 讀者看「尺寸對照表」的純圖示那一欄,以及設計原則「使用指引」。
export const IconOnlyMatrix: Story = {
  name: '純圖示（群組層）',
  tags: ['test-only'],
  render: () => (
    <ExampleSection title="整組設為純圖示" description={<>在群組設定 <code>iconOnly</code>。每項都要提供 <code>aria-label</code>，同時作為讀屏名稱和提示文字。</>}>
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-4">
          <SpecLabel className="w-24">對齊選擇</SpecLabel>
          <SegmentedControl iconOnly defaultValue="left">
            <SegmentedControlItem value="left" startIcon={AlignLeft} aria-label="靠左" />
            <SegmentedControlItem value="center" startIcon={AlignCenter} aria-label="置中" />
            <SegmentedControlItem value="right" startIcon={AlignRight} aria-label="靠右" />
          </SegmentedControl>
        </div>
        <div className="flex items-center gap-4">
          <SpecLabel className="w-24">檢視模式</SpecLabel>
          <SegmentedControl iconOnly defaultValue="list">
            <SegmentedControlItem value="list" startIcon={List} aria-label="清單" />
            <SegmentedControlItem value="grid" startIcon={LayoutGrid} aria-label="格狀" />
            <SegmentedControlItem value="calendar" startIcon={Calendar} aria-label="行事曆" />
          </SegmentedControl>
        </div>
      </div>
    </ExampleSection>
  ),
}

// ── Accessibility ─────────────────────────────────────────────────────────
// 2026-05-17 ship per audit Dim 13(story-rules.md 6-canonical 含 Accessibility)
export const Accessibility = {
  name: '無障礙與鍵盤',
  render: () => (
    <ExampleSection title="無障礙設計" paragraph>
      <DocText><b>ARIA / Pattern</b>:繼承 Radix toggle-group primitive 的無障礙預設——整組 <code>role="radiogroup"</code>,每個 item <code>role="radio"</code>(type="single" 互斥選一,<code>aria-checked</code> 標選中),鍵盤導覽由 primitive 處理。整組的 role 隨 Radix 版本:@radix-ui/react-toggle-group 1.2.2 起是 <code>radiogroup</code>,1.1.x 是 <code>group</code>。詳 <a href="https://www.radix-ui.com/primitives/docs/components/toggle-group#accessibility" target="_blank" rel="noopener noreferrer">Radix Accessibility docs</a>。</DocText>
      {/* 根的 role 隨 Radix 版本變,是規格「繼承 Radix 預設」原則的直接結果(0.1.0-beta.160 起既有)。依據:1.2.2 dist/index.mjs:28(radiogroup)/ :155(radio);1.1.11 dist/index.mjs:107(group)。規格 segmented-control.spec.md「A11y 預設」同句 */}
      <TutorialList>
        <li>按 Tab 進入選中項目。方向鍵只移動焦點，按 Enter 或空白鍵才會選取。</li>
        <li>在 Toolbar 內，左右鍵沿工具列移動，上下鍵在組內循環。</li>
        <li>停用選項時，同時設 <code>disabled</code> 和 <code>disabledReason</code>。這樣的選項能聚焦並讀出原因，但不能選取。只設 <code>disabled</code> 的選項會被略過。</li>
      </TutorialList>
      <DocText>鍵盤焦點框向外延伸 2px，並以 <code>focus-visible:z-20</code> 顯示在相鄰選項上方。</DocText>
    </ExampleSection>
  ),
}
