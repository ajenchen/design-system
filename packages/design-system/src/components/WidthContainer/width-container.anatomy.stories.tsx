// @anatomy-rationale:(依據 width-container.spec.md)
//   ColorMatrix N/A — WidthContainer 本身不畫任何東西(沒有底色、邊框),沒有 color token。
//   SizeMatrix N/A — 唯一的尺寸是使用端給的 maxWidth 數字,loose 跟密度走;不是元件檔位。
//     版面關係由元件特有的 WidthStates(寬於 / 等於 / 窄於門檻 + 沒有最大寬)涵蓋。
//   StateBehavior N/A — 非互動容器,沒有 hover / focus / active / disabled。
import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { WidthContainer } from './width-container'
import { Field, FieldLabel, FieldGroup } from '@/design-system/components/Field/field'
import { Input } from '@/design-system/components/Input/input'
import { SegmentedControl, SegmentedControlItem } from '@/design-system/components/SegmentedControl/segmented-control'
import { H3, Desc, Td, Th } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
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
    <div className="flex flex-col gap-[var(--layout-space-tight)]">
      <div ref={ref} style={{ width }} className="rounded-md border border-dashed border-border py-[var(--layout-space-loose)]">
        {maxWidth === null
          // 沒有最大寬 = 現況:使用端那一層自己給左右 loose(layoutSpace.spec.md 規則 1 的 B)
          ? <div className="px-[var(--layout-space-loose)]">{form}</div>
          : <WidthContainer maxWidth={maxWidth}>{form}</WidthContainer>}
      </div>
      <p className="text-caption text-fg-muted font-mono">
        {children}
        {g && maxWidth !== null && ` —— 量到:區塊 ${g.region} / 內容 ${g.content} / 左 ${g.left} / 右 ${g.right}(loose ${g.loose},門檻 ${maxWidth + 2 * g.loose})`}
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
        <Desc>一層 <code>div</code>:兩側內距 = <code>--layout-space-loose</code>、框寬上限 = maxWidth + 2 × loose、<code>margin-inline: auto</code>。所在區塊寬於門檻時多出來的空間變成兩側相等的外距(置中);窄於門檻時框 = 區塊寬,兩側只剩 loose。</Desc>
        <Region width="720px" maxWidth={480}>maxWidth=480,區塊 720(寬於門檻)</Region>
      </div>
      <div>
        <H3>Props 速查</H3>
        <table className="text-caption border-collapse">
          <thead><tr><Th>Prop</Th><Th>Type</Th><Th>Default</Th><Th>說明</Th></tr></thead>
          <tbody>
            <tr><Td mono>maxWidth</Td><Td mono>number(px)</Td><Td mono>—(必填)</Td><Td>內容的最大寬,不含兩側 loose。不需要最大寬就不要包這一層(= 填滿)</Td></tr>
            <tr><Td mono>其餘 div 屬性</Td><Td mono>HTMLAttributes</Td><Td mono>—</Td><Td>原樣傳下去,例:<code>data-layout-body=&quot;fill&quot;</code>(上下內距由容器自判)、<code>aria-labelledby</code></Td></tr>
          </tbody>
        </table>
      </div>
    </ExampleStack>
  ),
}

// ── Inspector ────────────────────────────────────────────────────────────────

const REGION_PRESETS = [
  { key: 'panel', label: '右側面板 360', width: '360px' },
  { key: 'threshold', label: '剛好門檻', width: 'calc(480px + 2 * var(--layout-space-loose) + 2px)' }, // +2 = 虛線框左右各 1px 框線
  { key: 'main', label: '主區 800', width: '800px' },
]

function InspectorDemo() {
  const [preset, setPreset] = React.useState('main')
  const current = REGION_PRESETS.find((p) => p.key === preset) ?? REGION_PRESETS[2]
  return (
    <div className="flex flex-col gap-[var(--layout-space-loose)]">
      <SegmentedControl size="sm" aria-label="區塊寬" value={preset} onValueChange={setPreset}>
        {REGION_PRESETS.map((p) => <SegmentedControlItem key={p.key} value={p.key}>{p.label}</SegmentedControlItem>)}
      </SegmentedControl>
      <Region width={current.width} maxWidth={480}>maxWidth=480,{current.label}</Region>
    </div>
  )
}

export const Inspector: Story = {
  name: '元件檢閱器',
  render: () => (
    <div>
      <H3>換區塊寬</H3>
      <Desc>同一個 maxWidth=480,切換所在區塊的寬:寬於門檻 → 內容停在 480、左右相等;剛好門檻 → 兩側 = loose;窄於門檻 → 內容 = 區塊寬 − 2 × loose。切換頁面密度(標準 / 寬鬆)時 loose 與門檻一起變。</Desc>
      <InspectorDemo />
    </div>
  ),
}

// NOTE: 本元件無 ColorMatrix / SizeMatrix / StateBehavior —— rationale 見 width-container.spec.md「為何無 ColorMatrix / SizeMatrix / StateBehavior」。

// ── 寬窄對照(元件特有;spec「狀態疊加」表的四列)──────────────────────────────

export const WidthStates: Story = {
  name: '寬窄對照',
  render: () => (
    <ExampleStack>
      <ExampleSection title="有最大寬 × 寬於門檻" description="內容停在 maxWidth,左右留白相等、都大於 loose(多出來的是置中的外距)">
        <Region width="800px" maxWidth={480}>maxWidth=480,區塊 800</Region>
      </ExampleSection>
      <ExampleSection title="有最大寬 × 剛好等於門檻" description="內容 = maxWidth、兩側 = loose:兩條公式在這裡接上,沒有跳動">
        <Region width="calc(480px + 2 * var(--layout-space-loose) + 2px)" maxWidth={480}>maxWidth=480,區塊 = 480 + 2 × loose</Region>
      </ExampleSection>
      <ExampleSection title="有最大寬 × 窄於門檻" description="內容跟著縮,兩側固定 loose(右側面板常見寬度多半落在這一格)">
        <Region width="360px" maxWidth={480}>maxWidth=480,區塊 360</Region>
      </ExampleSection>
      <ExampleSection title="沒有最大寬(不包 WidthContainer)" description="現況:內容填滿區塊,左右由使用端那一層給 loose;DS 不給預設最大寬">
        <Region width="800px" maxWidth={null}>不包,區塊 800</Region>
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
      <p className="whitespace-pre-line">{'本元件無互動:不加 role、不加 landmark(它在 <main> 或面板裡面,landmark 由外層給),沒有鍵盤行為。\n需要替一塊表單命名時,在 WidthContainer 或裡面的 <form> 加 aria-labelledby / aria-label(屬性原樣傳下去)。'}</p>
    </div>
  ),
}
