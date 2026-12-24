// @anatomy-rationale:(依據 columns.spec.md)
//   ColorMatrix N/A — Columns 本身不畫任何東西(沒有底色、邊框),沒有 color token。
//   SizeMatrix N/A — 每欄下限 240 是 DS 的值,不是元件檔位;間距的三個建議值列在「元件總覽」。
//   Inspector N/A — 能調的只有兩個間距,值與什麼時候用列在「元件總覽」;剛好門檻、換列、比單欄下限還窄與自訂間距由只供量測的「寬窄對照」守著。
//   StateBehavior N/A — 非互動容器,沒有 hover / focus / active / disabled。
import type { Meta, StoryObj } from '@storybook/react-vite'
import * as React from 'react'
import { Columns, type ColumnsProps } from './columns'
import { CONTENT_BLOCK_WIDTH_MIN as MIN } from '@/design-system/lib/content-block-width'
import { Field, FieldLabel } from '@/design-system/components/Field/field'
import { Checkbox } from '@/design-system/components/Checkbox/checkbox'
import { CheckboxGroup } from '@/design-system/components/Checkbox/checkbox-group'
import { DocTable, DocText, SpecLabel, Td, Th } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { WideFigure } from '@/design-system/stories-helpers/examples/document'
import { ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'
import { ExampleSection, ExampleStack } from '@/design-system/stories-helpers/examples/tutorial-page'

/**
 * Columns 設計規格 —— 幾塊內容等寬並排、放不下就換到下一列。
 * 規則與狀態疊加表只住 `columns.spec.md`;本頁的數字都是頁面上量到的(不是照公式填的)。
 */
const meta: Meta = {
  title: 'Design System/Components/Columns/設計規格',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

// ── 量測:容器寬度、排幾欄、每欄寬、兩個方向的間距(畫面上的數字一律量出來)───────────
type Geometry = { region: number; perRow: number; width: number; gapX: number | null; gapY: number | null }

function useGeometry(ref: React.RefObject<HTMLDivElement | null>) {
  const [g, setG] = React.useState<Geometry | null>(null)
  React.useLayoutEffect(() => {
    const root = ref.current?.querySelector<HTMLElement>('[data-columns]')
    if (!root) return
    const read = () => {
      const boxes = [...root.children].map((el) => el.getBoundingClientRect())
      const round = (v: number) => Math.round(v * 10) / 10
      const [a] = boxes
      if (!a) { setG(null); return }
      const row = boxes.filter((b) => Math.abs(b.top - a.top) <= 0.5)
      const next = boxes[row.length]
      setG({
        region: round(root.getBoundingClientRect().width),
        perRow: row.length,
        width: round(a.width),
        gapX: row[1] ? round(row[1].left - a.right) : null,
        gapY: next ? round(next.top - Math.max(...row.map((b) => b.bottom))) : null,
      })
    }
    read()
    const ro = new ResizeObserver(read)
    ro.observe(root)
    return () => ro.disconnect()
  }, [ref])
  return g
}

const CHANNELS = [
  { name: 'Email 通知', options: [['有人指派議題給我', true], ['每週摘要', false]] },
  { name: '站內通知', options: [['有人 @ 提及我', true], ['議題狀態改變', true]] },
  { name: '推播通知', options: [['有人 @ 提及我', true], ['議題快到期', false]] },
] as const

const Channels = ({ count, ...gaps }: { count: 2 | 3 } & Pick<ColumnsProps, 'columnGap' | 'rowGap'>) => (
  <Columns {...gaps}>
    {CHANNELS.slice(0, count).map(({ name, options }) => (
      <Field key={name}>
        <FieldLabel>{name}</FieldLabel>
        <CheckboxGroup>
          {options.map(([label, checked]) => <Checkbox key={label} defaultChecked={checked} label={label} />)}
        </CheckboxGroup>
      </Field>
    ))}
  </Columns>
)

/** 一區(虛線框 = 那一區的邊)+ 裡面的 Columns;width = 容器寬度(px 或 CSS 長度,不含虛線框與框裡的留白)。 */
function Region({ width, children, count = 2, ...gaps }: { width: string; children?: React.ReactNode; count?: 2 | 3 } & Pick<ColumnsProps, 'columnGap' | 'rowGap'>) {
  const ref = React.useRef<HTMLDivElement>(null)
  const g = useGeometry(ref)
  return (
    <ExampleGroup>
      {/* box-content:寬只算內容,框裡四周的留白與 1px 框線都加在外面,所以 Columns 量到的可用寬就是 width。留白跟 WidthContainer 那一則同樣是頂 tight、兩側與底 loose */}
      <WideFigure aria-label={`寬 ${width} 的容器`}>
        <div ref={ref} className="box-content rounded-md border border-dashed border-border pt-[var(--layout-space-tight)] px-[var(--layout-space-loose)] pb-[var(--layout-space-loose)]" style={{ width }}>
          <Channels count={count} {...gaps} />
        </div>
      </WideFigure>
      <SpecLabel as="p" mono>
        {children}
        {g && ` · 可用 ${g.region}px，一列 ${g.perRow} 欄，每欄 ${g.width}px${g.gapX === null ? '' : `，左右間距 ${g.gapX}px`}${g.gapY === null ? '' : `，上下間距 ${g.gapY}px`}`}
      </SpecLabel>
    </ExampleGroup>
  )
}

/** 剛好放得下 n 欄的容器寬 = n × 每欄下限 + (n − 1) × loose(值從 lib/content-block-width.ts 與 token 來,不寫死 496) */
const thresholdWidth = (n: number) => `calc(${n * MIN}px + ${n - 1} * var(--layout-space-loose))`

// ── Overview ─────────────────────────────────────────────────────────────────

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <ExampleStack>
      <ExampleSection
        title="結構"
        description={<>並排時每欄至少 {MIN}px，中間留 <code>--layout-space-loose</code>。同一列的幾組等高，矮的會被撐高，不想撐高的那一組加 <code>self-start</code>。兩組的可用寬度小於 {2 * MIN + 16}px 時（寬鬆密度是 {2 * MIN + 24}px），每組各占一行。</>}
      >
        <Region width="720px">通知設定</Region>
      </ExampleSection>
      <ExampleSection
        title="三組以上"
        description="放得下幾欄就排幾欄，放不下的換到下一列，欄寬和上一列對齊。再窄就每組各占一行。"
      >
        <Region width="560px" count={3}>通知設定</Region>
      </ExampleSection>
      <ExampleSection
        title="間距"
        description={<>左右用 <code>columnGap</code>，上下用 <code>rowGap</code>，兩個方向各設各的。先從三個建議值裡選，它們會跟著密度變。真的需要別的距離時才填數字（px）或 CSS 長度，這兩種不會跟著密度變。左右間距越大，需要越寬才並排。</>}
      >
        <DocTable>
          <thead><tr><Th>建議值</Th><Th>標準密度</Th><Th>寬鬆密度</Th><Th>什麼時候用</Th></tr></thead>
          <tbody>
            <tr><Td mono>tight</Td><Td>12px</Td><Td>16px</Td><Td>互相配合的兩塊，例如切換和它控制的圖</Td></tr>
            <tr><Td mono>loose（預設）</Td><Td>16px</Td><Td>24px</Td><Td>並列的欄位或卡片</Td></tr>
            <tr><Td mono>loose-2x</Td><Td>32px</Td><Td>48px</Td><Td>主題不同、各有標題的區塊</Td></tr>
          </tbody>
        </DocTable>
      </ExampleSection>
      <ExampleSection title="屬性速查">
        <DocTable>
          <thead><tr><Th>屬性</Th><Th>型別</Th><Th>預設值</Th><Th>說明</Th></tr></thead>
          <tbody>
            <tr><Td mono>children</Td><Td mono>ReactNode</Td><Td mono>—</Td><Td>依序從左到右排，放不下的換到下一列。只顯示一組時會占滿整行。</Td></tr>
            <tr><Td mono>columnGap</Td><Td mono>{"'tight' | 'loose' | 'loose-2x' | number | string"}</Td><Td mono>{"'loose'"}</Td><Td>左右間距，也算進並排需要的寬度</Td></tr>
            <tr><Td mono>rowGap</Td><Td mono>{"'tight' | 'loose' | 'loose-2x' | number | string"}</Td><Td mono>{"'loose'"}</Td><Td>換列後的上下間距</Td></tr>
            <tr><Td mono>其餘 div 屬性</Td><Td mono>HTMLAttributes</Td><Td mono>—</Td><Td>套用到外層容器，例如 <code>aria-label</code></Td></tr>
          </tbody>
        </DocTable>
      </ExampleSection>
    </ExampleStack>
  ),
}

// NOTE: 本元件無 ColorMatrix / SizeMatrix / StateBehavior —— rationale 見 columns.spec.md「為何無 ColorMatrix / SizeMatrix / StateBehavior」。

// ── 寬窄對照(元件特有;spec「情境」與「狀態疊加」)───────────────────────────

/** 展示頁那張「通知設定」卡,換成三組:看三欄 → 兩欄加一 → 一欄,以及上下間距換一個值。外距與標題的理由同 `columns.stories.tsx`。 */
const Card = ({ id, width, ...gaps }: { id: string; width: number } & Pick<ColumnsProps, 'columnGap' | 'rowGap'>) => (
  <section
    aria-labelledby={id}
    data-layout-region="bounded"
    style={{ width }}
    className="flex max-w-full flex-col gap-[var(--layout-space-loose)] rounded-md border border-border bg-surface px-[var(--layout-space-loose)] pt-[var(--layout-space-tight)] pb-[var(--layout-space-loose)]"
  >
    <h3 id={id} className="text-h5 font-medium text-foreground">通知設定</h3>
    <Channels count={3} {...gaps} />
  </section>
)

// 只供量測(視覺標準圖 + 量測閘):讀者看「元件總覽」的門檻、三組與建議值
export const WidthStates: Story = {
  name: '寬窄對照',
  tags: ['test-only'],
  render: () => (
    <ExampleStack>
      <ExampleSection title="剛好放得下兩欄" description="並排門檻等於兩欄最小寬度加上欄距。標準密度為 496px，寬鬆密度為 504px。">
        <Region width={thresholdWidth(2)}>每欄 {MIN}px</Region>
      </ExampleSection>
      <ExampleSection title="容器比單欄下限還窄" description="換成單欄後，每組可以繼續縮小，無須水平捲動。">
        <Region width="200px">窄面板</Region>
      </ExampleSection>
      <ExampleSection title="三組：三欄、兩欄加一、一欄" description="同一張卡放在寬、中、窄三種位置。">
        <Card id="card-wide" width={840} />
        <Card id="card-medium" width={600} />
        <Card id="card-narrow" width={360} />
      </ExampleSection>
      <ExampleSection title="上下間距改成 loose-2x" description="左右不變，只有上下拉開。">
        <Card id="card-row-gap" width={600} rowGap="loose-2x" />
      </ExampleSection>
      <ExampleSection title="左右間距另外設" description="建議值、數字與 CSS 長度各一個。前兩格上下沒設，維持預設。">
        <Region width="560px" count={3} columnGap="tight">tight</Region>
        <Region width="560px" count={3} columnGap={40}>40</Region>
        <Region width="560px" count={3} columnGap="1.5rem" rowGap={8}>1.5rem、上下 8</Region>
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
