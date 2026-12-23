// @anatomy-rationale:(依據 packages/design-system/src/components/WidthContainer/width-container.spec.md;2026-12-23 複查)
//   ColorMatrix N/A — WidthContainer 本身不畫任何東西(沒有底色、邊框),沒有 color token。
//   SizeMatrix N/A — 唯一的尺寸是使用端給的 maxWidth 數字,loose 跟密度走;不是元件檔位。
//     版面關係在 Inspector 切換(寬於 / 等於 / 窄於門檻 + 不設上限)。
//   StateBehavior N/A — 非互動容器,沒有 hover / focus / active / disabled。
import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { WidthContainer } from './width-container'
import { Field, FieldLabel, FieldGroup } from '@/design-system/components/Field/field'
import { Input } from '@/design-system/components/Input/input'
import { SegmentedControl, SegmentedControlItem } from '@/design-system/components/SegmentedControl/segmented-control'
import { DocTable, DocText, SpecLabel, Td, Th } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { WideFigure } from '@/design-system/stories-helpers/examples/document'
import { ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'
import { ExampleSection, ExampleStack } from '@/design-system/stories-helpers/examples/tutorial-page'

/**
 * WidthContainer 設計規格 —— 內容區裡「有最大寬的內容」那一層。
 * 規則與狀態疊加表只住 `width-container.spec.md`;本頁把公式畫出來,數字都是頁面上量到的(不是照公式填的)。
 */
const meta: Meta = {
  title: 'Design System/Components/WidthContainer/設計規格',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

// ── 量測:區塊內緣 → 內容框(畫面上的數字一律量出來)───────────────────────────
type Geometry = { region: number; content: number; left: number; right: number; loose: number }

function useGeometry(regionRef: React.RefObject<HTMLDivElement | null>) {
  const [g, setG] = React.useState<Geometry | null>(null)
  React.useLayoutEffect(() => {
    const region = regionRef.current
    if (!region) return
    const read = () => {
      const box = region.querySelector<HTMLElement>('[data-width-container]')
      const num = (el: Element, p: string) => parseFloat(getComputedStyle(el).getPropertyValue(p)) || 0
      const r = region.getBoundingClientRect()
      const innerL = r.left + num(region, 'border-left-width'), innerR = r.right - num(region, 'border-right-width')
      const round = (v: number) => Math.round(v * 10) / 10
      if (!box) { setG(null); return }
      const b = box.getBoundingClientRect()
      const cL = b.left + num(box, 'padding-left'), cR = b.right - num(box, 'padding-right')
      setG({ region: round(innerR - innerL), content: round(cR - cL), left: round(cL - innerL), right: round(innerR - cR), loose: num(box, '--layout-space-loose') })
    }
    read()
    const ro = new ResizeObserver(read)
    ro.observe(region)
    return () => ro.disconnect()
  }, [regionRef])
  return g
}

/** 一個內容區(虛線框 = 區塊邊)+ 裡面的表單;寬度由呼叫端給(模擬主區 / 面板寬)。 */
function Region({ width, maxWidth, children }: { width: string; maxWidth: number | null; children?: React.ReactNode }) {
  const ref = React.useRef<HTMLDivElement>(null)
  const g = useGeometry(ref)
  const form = (
    <FieldGroup>
      <Field>
        <FieldLabel>工作區名稱</FieldLabel>
        <Input defaultValue="Acme 產品團隊" />
      </Field>
      <Field>
        <FieldLabel>工作區網址</FieldLabel>
        <Input defaultValue="acme-product" />
      </Field>
    </FieldGroup>
  )
  return (
    <ExampleGroup>
      <WideFigure aria-label={`寬 ${width} 的內容區`}>
        <div ref={ref} style={{ width }} className="rounded-md border border-dashed border-border pt-[var(--layout-space-tight)] pb-[var(--layout-space-loose)]">
          {maxWidth === null
            // 沒有最大寬 = 現況:使用端那一層自己給左右 loose(layoutSpace.spec.md 規則 1 的 B)
            ? <div className="px-[var(--layout-space-loose)]">{form}</div>
            : <WidthContainer maxWidth={maxWidth}>{form}</WidthContainer>}
        </div>
      </WideFigure>
      <SpecLabel as="p" mono>
        {children}
        {g && maxWidth !== null && ` · 可用 ${g.region}px，內容 ${g.content}px，左側 ${g.left}px，右側 ${g.right}px，置中門檻 ${maxWidth + 2 * g.loose}px`}
      </SpecLabel>
    </ExampleGroup>
  )
}

// ── Overview ─────────────────────────────────────────────────────────────────

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <ExampleStack>
      <ExampleSection title="結構" description={<>內容寬度取 <code>maxWidth</code> 與扣除兩側內距後的可用寬度兩者中較小的值。每側至少保留 <code>--layout-space-loose</code>，多出的空間左右平分。</>}>
        <Region width="720px" maxWidth={480}>工作區設定</Region>
      </ExampleSection>
      <ExampleSection title="屬性速查">
        <DocTable>
          <thead><tr><Th>屬性</Th><Th>型別</Th><Th>預設值</Th><Th>說明</Th></tr></thead>
          <tbody>
            <tr><Td mono>maxWidth</Td><Td mono>number</Td><Td>必填</Td><Td>內容寬度上限，單位為 px，不含兩側內距。</Td></tr>
            <tr><Td mono>其餘 div 屬性</Td><Td mono>HTMLAttributes</Td><Td mono>—</Td><Td>套用到容器。例如 <code>data-layout-body="fill"</code> 可交由版面決定上下內距。</Td></tr>
          </tbody>
        </DocTable>
      </ExampleSection>
    </ExampleStack>
  ),
}

// ── Inspector ────────────────────────────────────────────────────────────────

const THRESHOLD_WIDTH = 'calc(480px + 2 * var(--layout-space-loose) + 2px)' // +2 = 虛線框左右各 1px 框線
const PANEL_WIDTH = '360px'

const REGION_PRESETS = [
  { key: 'panel', label: '面板 360', width: PANEL_WIDTH, maxWidth: 480 },
  { key: 'threshold', label: '剛好門檻', width: THRESHOLD_WIDTH, maxWidth: 480 },
  { key: 'main', label: '主區 800', width: '800px', maxWidth: 480 },
  { key: 'unlimited', label: '不設上限', width: '800px', maxWidth: null },
]

function InspectorDemo() {
  const [preset, setPreset] = React.useState('main')
  const current = REGION_PRESETS.find((p) => p.key === preset) ?? REGION_PRESETS[2]
  // key:兩個 800 同寬,換選項時要重新掛上,量到的數字才會更新
  return (
    <div className="flex flex-col gap-[var(--layout-space-loose)]">
      <SegmentedControl size="sm" aria-label="區塊寬" value={preset} onValueChange={setPreset}>
        {REGION_PRESETS.map((p) => <SegmentedControlItem key={p.key} value={p.key}>{p.label}</SegmentedControlItem>)}
      </SegmentedControl>
      <Region key={current.key} width={current.width} maxWidth={current.maxWidth}>{current.label}</Region>
    </div>
  )
}

export const Inspector: Story = {
  name: '元件檢閱器',
  render: () => (
    <ExampleSection title="切換區塊寬度" description="表單上限為 480px。主區較寬時，多出的空間左右平分。面板較窄時，表單跟著縮，兩側內距不變。切到「剛好門檻」後改變密度，觀察兩側內距如何影響容器所需的最小寬度。切到「不設上限」，800px 寬的主區裡，表單會用滿兩側內距之間的空間。虛線框左右各占 1px，量測值已扣除框線。">
      <InspectorDemo />
    </ExampleSection>
  ),
}

// NOTE: 本元件無 ColorMatrix / SizeMatrix / StateBehavior —— rationale 見 width-container.spec.md「為何無 ColorMatrix / SizeMatrix / StateBehavior」。

// ── 寬窄對照(四種情況一次畫出來給瀏覽器檢查量;讀者在 Inspector 切換)──────────────

export const WidthStates: Story = {
  name: '寬窄對照',
  tags: ['test-only'],
  render: () => (
    <ExampleStack>
      <ExampleSection title="設定上限" description="表單最多寬 480px。容器更寬時，額外空間平均分到左右兩側。">
        <Region width="800px" maxWidth={480}>限制寬度</Region>
      </ExampleSection>
      <ExampleSection title="剛好等於門檻" description="容器寬等於上限加兩側內距時，表單仍是 480px，兩側只剩內距。">
        <Region width={THRESHOLD_WIDTH} maxWidth={480}>剛好門檻</Region>
      </ExampleSection>
      <ExampleSection title="窄於門檻" description="容器再窄，表單跟著縮，兩側內距不變。">
        <Region width={PANEL_WIDTH} maxWidth={480}>右側面板</Region>
      </ExampleSection>
      <ExampleSection title="填滿容器" description="移除 WidthContainer 後，表單用滿兩側內距之間的空間。">
        <Region width="800px" maxWidth={null}>由外層提供左右內距</Region>
      </ExampleSection>
    </ExampleStack>
  ),
}

// ── Accessibility ────────────────────────────────────────────────────────────
export const Accessibility: Story = {
  name: '無障礙與鍵盤',
  render: () => (
    <ExampleSection title="無障礙設計" paragraph>
      <DocText>容器不新增角色、地標或鍵盤停留點。需要為表單命名時，在 <code>form</code> 上使用 <code>aria-labelledby</code> 指向標題，或用 <code>aria-label</code> 提供名稱。</DocText>
    </ExampleSection>
  ),
}
