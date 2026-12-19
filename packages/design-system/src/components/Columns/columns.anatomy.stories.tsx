// @anatomy-rationale:(依據 columns.spec.md)
//   ColorMatrix N/A — Columns 本身不畫任何東西(沒有底色、邊框),沒有 color token。
//   SizeMatrix N/A — 每塊下限 240 與間距 loose 是 DS 的值,不是元件檔位;loose 跟密度走。
//     版面關係由元件特有的 WidthStates(門檻兩側、剛好門檻、比下限還窄)涵蓋。
//   StateBehavior N/A — 非互動容器,沒有 hover / focus / active / disabled。
import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Columns } from './columns'
import { CONTENT_BLOCK_WIDTH_MIN as MIN } from '@/design-system/lib/content-block-width'
import { Field, FieldLabel } from '@/design-system/components/Field/field'
import { Checkbox } from '@/design-system/components/Checkbox/checkbox'
import { CheckboxGroup } from '@/design-system/components/Checkbox/checkbox-group'
import { SegmentedControl, SegmentedControlItem } from '@/design-system/components/SegmentedControl/segmented-control'
import { H3, Desc, Td, Th } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ExampleSection, ExampleStack } from '@/design-system/stories-helpers/examples/tutorial-page'

/**
 * Columns 設計規格 —— 左右兩塊內容並排、放不下就改上下排。
 * 規則與狀態疊加表只住 `columns.spec.md`;本頁的數字都是頁面上量到的(不是照公式填的)。
 */
const meta: Meta = {
  title: 'Design System/Components/Columns/設計規格',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

// ── 量測:那一區寬、兩塊寬、間距、排法(畫面上的數字一律量出來)───────────────────
type Geometry = { region: number; first: number; second: number; gap: number; stacked: boolean; loose: number }

function useGeometry(ref: React.RefObject<HTMLDivElement | null>) {
  const [g, setG] = React.useState<Geometry | null>(null)
  React.useLayoutEffect(() => {
    const root = ref.current?.querySelector<HTMLElement>('[data-columns]')
    if (!root) return
    const read = () => {
      const [a, b] = [...root.children].map((el) => el.getBoundingClientRect())
      const round = (v: number) => Math.round(v * 10) / 10
      if (!a || !b) { setG(null); return }
      const stacked = b.top >= a.bottom - 0.5
      setG({
        region: round(root.getBoundingClientRect().width),
        first: round(a.width),
        second: round(b.width),
        gap: round(stacked ? b.top - a.bottom : b.left - a.right),
        stacked,
        loose: parseFloat(getComputedStyle(root).getPropertyValue('--layout-space-loose')) || 0,
      })
    }
    read()
    const ro = new ResizeObserver(read)
    ro.observe(root)
    return () => ro.disconnect()
  }, [ref])
  return g
}

/** 一區(虛線框 = 那一區的邊)+ 裡面的 Columns;width = 那一區寬(px 或 CSS 長度,不含虛線框)。 */
function Region({ width, children }: { width: string; children?: React.ReactNode }) {
  const ref = React.useRef<HTMLDivElement>(null)
  const g = useGeometry(ref)
  return (
    <div className="flex flex-col gap-[var(--layout-space-tight)]">
      {/* 虛線框畫在外面一層(box-content + 1px 框線),裡面那一層的寬 = 那一區寬,Columns 量到的就是它 */}
      <div ref={ref} className="box-content rounded-md border border-dashed border-border" style={{ width }}>
        <Columns>
          <Field>
            <FieldLabel>Email 通知</FieldLabel>
            <CheckboxGroup>
              <Checkbox defaultChecked label="有人指派議題給我" />
              <Checkbox label="每週摘要" />
            </CheckboxGroup>
          </Field>
          <Field>
            <FieldLabel>站內通知</FieldLabel>
            <CheckboxGroup>
              <Checkbox defaultChecked label="有人 @ 提及我" />
              <Checkbox defaultChecked label="議題狀態改變" />
            </CheckboxGroup>
          </Field>
        </Columns>
      </div>
      <p className="text-caption text-fg-muted font-mono">
        {children}
        {g && ` —— 量到:那一區 ${g.region} / 兩塊 ${g.first}、${g.second} / ${g.stacked ? '上下排,上下' : '並排,左右'}間距 ${g.gap}(loose ${g.loose},門檻 ${2 * MIN + g.loose})`}
      </p>
    </div>
  )
}

// ── Overview ─────────────────────────────────────────────────────────────────

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <ExampleStack>
      <div>
        <H3>結構</H3>
        <Desc>一層 <code>div</code>(CSS Grid):每欄最少 240、最多平分;間距 = <code>--layout-space-loose</code>,並排時左右、上下排時上下同一個值。那一區寬 ≥ 2 × 240 + loose 時兩塊並排、等寬;窄了第二塊換到下一列,每塊整條寬。</Desc>
        <Region width="720px">那一區 720(寬於門檻)</Region>
      </div>
      <div>
        <H3>Props 速查</H3>
        <table className="text-caption border-collapse">
          <thead><tr><Th>Prop</Th><Th>Type</Th><Th>Default</Th><Th>說明</Th></tr></thead>
          <tbody>
            <tr><Td mono>children</Td><Td mono>兩個 ReactNode</Td><Td mono>—</Td><Td>左右兩塊;先寫的在左,上下排時在上。三塊以上沒有定義(開發提醒 <code>columns/child-count</code>)</Td></tr>
            <tr><Td mono>其餘 div 屬性</Td><Td mono>HTMLAttributes</Td><Td mono>—</Td><Td>原樣傳下去,例:<code>aria-label</code></Td></tr>
          </tbody>
        </table>
      </div>
    </ExampleStack>
  ),
}

// ── Inspector ────────────────────────────────────────────────────────────────

// 門檻 = 2 × 每塊下限 + loose(值從 lib/content-block-width.ts 與 token 來,不寫死 496)
const THRESHOLD = `calc(${2 * MIN}px + var(--layout-space-loose))`
const REGION_PRESETS = [
  { key: 'panel', label: '右側面板 360', width: '360px' },
  { key: 'below', label: '門檻 − 1', width: `calc(${2 * MIN}px + var(--layout-space-loose) - 1px)` },
  { key: 'threshold', label: '剛好門檻', width: THRESHOLD },
  { key: 'main', label: '主區 900', width: '900px' },
]

function InspectorDemo() {
  const [preset, setPreset] = React.useState('main')
  const current = REGION_PRESETS.find((p) => p.key === preset) ?? REGION_PRESETS[3]
  return (
    <div className="flex flex-col gap-[var(--layout-space-loose)]">
      <SegmentedControl size="sm" aria-label="那一區寬" value={preset} onValueChange={setPreset}>
        {REGION_PRESETS.map((p) => <SegmentedControlItem key={p.key} value={p.key}>{p.label}</SegmentedControlItem>)}
      </SegmentedControl>
      <Region width={current.width}>{current.label}</Region>
    </div>
  )
}

export const Inspector: Story = {
  name: '元件檢閱器',
  render: () => (
    <div>
      <H3>換那一區寬</H3>
      <Desc>切換放兩塊的那一區寬:剛好門檻 → 並排、每塊 240;門檻 − 1 → 上下排、每塊整條寬;主區 900 → 並排、每塊 (900 − loose) / 2。切換頁面密度(標準 / 寬鬆)時 loose 與門檻一起變。</Desc>
      <InspectorDemo />
    </div>
  ),
}

// NOTE: 本元件無 ColorMatrix / SizeMatrix / StateBehavior —— rationale 見 columns.spec.md「為何無 ColorMatrix / SizeMatrix / StateBehavior」。

// ── 寬窄對照(元件特有;spec「七個情境」與「狀態疊加」)───────────────────────────

export const WidthStates: Story = {
  name: '寬窄對照',
  render: () => (
    <ExampleStack>
      <ExampleSection title="寬於門檻" description="並排,兩塊等寬 = (那一區 − loose) / 2,中間左右空 loose">
        <Region width="900px">那一區 900</Region>
      </ExampleSection>
      <ExampleSection title="剛好等於門檻" description="並排,每塊剛好 240:門檻 = 2 × 240 + loose,兩條規則在這裡接上">
        <Region width={THRESHOLD}>那一區 = 2 × 240 + loose</Region>
      </ExampleSection>
      <ExampleSection title="窄於門檻" description="上下排,每塊 = 那一區寬,中間上下空 loose(與並排時同一個值;右側面板常見寬度都在這一格)">
        <Region width="360px">那一區 360</Region>
      </ExampleSection>
      <ExampleSection title="比每塊下限還窄" description="仍然上下排,每塊 = 那一區寬,不撐出水平捲動">
        <Region width="200px">那一區 200</Region>
      </ExampleSection>
    </ExampleStack>
  ),
}

// ── Accessibility ────────────────────────────────────────────────────────────
export const Accessibility: Story = {
  name: '無障礙與鍵盤',
  render: () => (
    <div className="max-w-3xl text-body text-fg-secondary">
      <h3 className="text-h5 text-foreground mb-[var(--layout-space-tight)]">無障礙設計</h3>
      <p className="whitespace-pre-line">{'本元件無互動:不加 role、不加 landmark,沒有鍵盤行為。\n閱讀順序 = 原始碼順序:並排時左 → 右、上下排時上 → 下,兩種排法讀屏與 Tab 順序一樣(只靠 CSS Grid 自動換列,不用 order 改位置)。'}</p>
    </div>
  ),
}
