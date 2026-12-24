// @anatomy-rationale:(依據 columns.spec.md)
//   ColorMatrix N/A — Columns 本身不畫任何東西(沒有底色、邊框),沒有 color token。
//   SizeMatrix N/A — 每塊下限 240 與間距 loose 是 DS 的值,不是元件檔位;loose 跟密度走。
//   Inspector N/A — 沒有能調的屬性;換欄門檻寫在「元件總覽」,剛好門檻與比單欄下限還窄由只供量測的「寬窄對照」守著。
//   StateBehavior N/A — 非互動容器,沒有 hover / focus / active / disabled。
import type { Meta, StoryObj } from '@storybook/react-vite'
import * as React from 'react'
import { Columns } from './columns'
import { CONTENT_BLOCK_WIDTH_MIN as MIN } from '@/design-system/lib/content-block-width'
import { Field, FieldLabel } from '@/design-system/components/Field/field'
import { Checkbox } from '@/design-system/components/Checkbox/checkbox'
import { CheckboxGroup } from '@/design-system/components/Checkbox/checkbox-group'
import { DocTable, DocText, SpecLabel, Td, Th } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { WideFigure } from '@/design-system/stories-helpers/examples/document'
import { ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'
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

// ── 量測:容器寬度、兩塊寬、間距、排法(畫面上的數字一律量出來)───────────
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

/** 一區(虛線框 = 那一區的邊)+ 裡面的 Columns;width = 容器寬度(px 或 CSS 長度,不含虛線框與框裡的留白)。 */
function Region({ width, children }: { width: string; children?: React.ReactNode }) {
  const ref = React.useRef<HTMLDivElement>(null)
  const g = useGeometry(ref)
  return (
    <ExampleGroup>
      {/* box-content:寬只算內容,框裡四周的留白與 1px 框線都加在外面,所以 Columns 量到的可用寬就是 width。留白跟 WidthContainer 那一則同樣是頂 tight、兩側與底 loose */}
      <WideFigure aria-label={`寬 ${width} 的容器`}>
        <div ref={ref} className="box-content rounded-md border border-dashed border-border pt-[var(--layout-space-tight)] px-[var(--layout-space-loose)] pb-[var(--layout-space-loose)]" style={{ width }}>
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
      </WideFigure>
      <SpecLabel as="p" mono>
        {children}
        {g && ` · 可用 ${g.region}px，${g.stacked ? "上下排" : "並排"}，兩組各寬 ${g.first}px、${g.second}px，間距 ${g.gap}px，並排門檻 ${2 * MIN + g.loose}px`}
      </SpecLabel>
    </ExampleGroup>
  )
}

/** 剛好放得下兩塊的容器寬 = 2 × 每塊下限 + loose(值從 lib/content-block-width.ts 與 token 來,不寫死 496) */
const THRESHOLD_WIDTH = `calc(${2 * MIN}px + var(--layout-space-loose))`

// ── Overview ─────────────────────────────────────────────────────────────────

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <ExampleStack>
      <ExampleSection
        title="結構"
        description={<>並排時每欄至少 {MIN}px，中間留 <code>--layout-space-loose</code>。並排時兩組等高，矮的會被撐高，不想撐高的那一組加 <code>self-start</code>。可用寬度小於 {2 * MIN + 16}px 時（寬鬆密度是 {2 * MIN + 24}px），每組各占一行，垂直間距與原本的欄距相同。</>}
      >
        <Region width="720px">通知設定</Region>
      </ExampleSection>
      <ExampleSection title="屬性速查">
        <DocTable>
          <thead><tr><Th>屬性</Th><Th>型別</Th><Th>預設值</Th><Th>說明</Th></tr></thead>
          <tbody>
            <tr><Td mono>children</Td><Td mono>ReactNode</Td><Td mono>—</Td><Td>兩個子元素依序從左到右或從上到下排列。只顯示一組時會占滿整行。</Td></tr>
            <tr><Td mono>其餘 div 屬性</Td><Td mono>HTMLAttributes</Td><Td mono>—</Td><Td>套用到外層容器，例如 <code>aria-label</code></Td></tr>
          </tbody>
        </DocTable>
      </ExampleSection>
    </ExampleStack>
  ),
}

// NOTE: 本元件無 ColorMatrix / SizeMatrix / StateBehavior —— rationale 見 columns.spec.md「為何無 ColorMatrix / SizeMatrix / StateBehavior」。

// ── 寬窄對照(元件特有;spec「七個情境」與「狀態疊加」)───────────────────────────

// 只供量測(視覺標準圖):讀者看「元件總覽」的門檻與使用指引的窄處
export const WidthStates: Story = {
  name: '寬窄對照',
  tags: ['test-only'],
  render: () => (
    <ExampleStack>
      <ExampleSection title="剛好放得下兩欄" description="並排門檻等於兩欄最小寬度加上欄距。標準密度為 496px，寬鬆密度為 504px。">
        <Region width={THRESHOLD_WIDTH}>每欄 {MIN}px</Region>
      </ExampleSection>
      <ExampleSection title="容器比單欄下限還窄" description="換成單欄後，每組可以繼續縮小，無須水平捲動。">
        <Region width="200px">窄面板</Region>
      </ExampleSection>
    </ExampleStack>
  ),
}

// ── Accessibility ────────────────────────────────────────────────────────────
export const Accessibility: Story = {
  name: '無障礙與鍵盤',
  render: () => (
    <ExampleSection title="無障礙設計" paragraph>
      <DocText>容器不新增角色或鍵盤停留點。螢幕閱讀器與 Tab 鍵依原始碼順序移動，並排時從左到右，換行後從上到下。</DocText>
    </ExampleSection>
  ),
}
