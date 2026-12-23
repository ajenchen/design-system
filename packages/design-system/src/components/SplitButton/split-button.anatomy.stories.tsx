// @anatomy-rationale:(依據 split-button.spec.md)
//   ColorMatrix N/A — 兩半的顏色就是 Button 各 variant 的顏色(button.anatomy.stories.tsx「色彩對照表」),本元件不另定色;
//     本頁「元件總覽」並排四型的靜止樣子,「狀態行為」列出滑過 / 開著 / 停用 / 直排 ButtonGroup 裡時哪一半變、誰往上疊。
//   Inspector:「元件檢閱器」切換型別與尺寸,看同一顆 SplitButton 量到的箭頭鈕寬高與交接處。
//   SizeMatrix:四個尺寸 × 有字 / 只有圖示,箭頭鈕的寬高都是頁面上量到的。
//   StateBehavior:見「狀態行為」。
import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { FileSpreadsheet, Highlighter, Plus, UserPlus } from 'lucide-react'
import { SplitButton, type SplitButtonSize } from './split-button'
import { Button } from '@/design-system/components/Button/button'
import { ButtonGroup } from '@/design-system/components/Button/button-group'
import { DropdownMenuItem, DropdownMenuRadioGroup, DropdownMenuRadioItem } from '@/design-system/components/DropdownMenu/dropdown-menu'
import { SegmentedControl, SegmentedControlItem } from '@/design-system/components/SegmentedControl/segmented-control'
import { DocTable, SpecLabel, Td, Th } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ExampleSection, ExampleStack, StoryLink, TutorialList } from '@/design-system/stories-helpers/examples/tutorial-page'

/**
 * SplitButton 設計規格 —— 四型的接縫、箭頭鈕的寬、選單以整組為基準。
 * 規則只住 `split-button.spec.md`;本頁的數字都是頁面上量到的(不是照公式填的)。
 */
const meta: Meta = {
  title: 'Design System/Components/SplitButton/設計規格',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

// ── 量測:整組寬、兩半寬高、交接處(間隔幾 px、共用的那一條框幾 px)───────────────────
type Geometry = { group: number; mainW: number; arrowW: number; arrowH: number; seam: number; edge: number; arrowIcon: number }

const round = (v: number) => Math.round(v * 10) / 10

function measure(root: HTMLElement | null): Geometry | null {
  const group = root?.querySelector<HTMLElement>('[data-split-button]')
  if (!group) return null
  const [main, arrow] = [...group.querySelectorAll('button')].map((b) => b.getBoundingClientRect())
  const arrowButton = group.querySelectorAll('button')[1]
  if (!main || !arrow || !arrowButton) return null
  const icon = arrowButton.querySelector('svg')?.getBoundingClientRect()
  return {
    group: round(group.getBoundingClientRect().width), mainW: round(main.width), arrowW: round(arrow.width), arrowH: round(arrow.height),
    seam: round(arrow.left - main.right), edge: parseFloat(getComputedStyle(arrowButton).borderLeftWidth) || 0, arrowIcon: round(icon?.width ?? 0),
  }
}

/** 量一顆 SplitButton(畫完、字型載入後再量一次) */
function useMeasured(ref: React.RefObject<HTMLDivElement | null>) {
  const [g, setG] = React.useState<Geometry | null>(null)
  React.useLayoutEffect(() => {
    const read = () => setG(measure(ref.current))
    read()
    void document.fonts?.ready.then(read)
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(read)
    if (ref.current) ro?.observe(ref.current)
    return () => ro?.disconnect()
  }, [ref])
  return g
}

const seamText = ({ seam, edge }: Geometry) => (seam > 0 ? `間隔 ${seam}` : edge > 0 ? `共用 ${edge} 的框` : '貼齊')

// 每顆按鈕配它自己那件事的其他做法:建立任務 → 其他建立方式、匯出報表 → 其他格式、螢光筆 → 換顏色、送出申請 → 其他送出方式
const CREATE_MENU = (
  <>
    <DropdownMenuItem>從範本建立</DropdownMenuItem>
    <DropdownMenuItem>從 CSV 匯入</DropdownMenuItem>
  </>
)

const EXPORT_MENU = (
  <>
    <DropdownMenuItem>匯出 PDF</DropdownMenuItem>
    <DropdownMenuItem>匯出 CSV</DropdownMenuItem>
  </>
)

const SUBMIT_MENU = (
  <>
    <DropdownMenuItem>送出並通知代理人</DropdownMenuItem>
    <DropdownMenuItem>排程明天上午送出</DropdownMenuItem>
  </>
)

const MARK_COLORS = ['黃色', '綠色', '粉紅色']

/** 螢光筆(只有圖示):主鈕套用目前的顏色,箭頭換顏色 */
function HighlighterSplit({ size }: { size?: SplitButtonSize }) {
  const [mark, setMark] = React.useState(MARK_COLORS[0])
  return (
    <SplitButton
      iconOnly
      size={size}
      startIcon={Highlighter}
      aria-label={`螢光筆(${mark})`}
      menuLabel="螢光筆顏色"
      menu={
        <DropdownMenuRadioGroup value={mark} onValueChange={setMark}>
          {MARK_COLORS.map((c) => <DropdownMenuRadioItem key={c} value={c}>{c}</DropdownMenuRadioItem>)}
        </DropdownMenuRadioGroup>
      }
    />
  )
}

type Kind = 'primary' | 'secondary' | 'tertiary' | 'text'

/** 一型一格:SplitButton + 量到的值 */
function KindCell({ kind, size = 'md' }: { kind: Kind; size?: SplitButtonSize }) {
  const ref = React.useRef<HTMLDivElement>(null)
  const g = useMeasured(ref)
  return (
    <div ref={ref} className="flex flex-col items-start gap-2">
      {kind === 'text'
        ? <HighlighterSplit size={size} />
        : <SplitButton variant={kind} size={size} startIcon={Plus} menuLabel="更多建立方式" menu={CREATE_MENU}>建立任務</SplitButton>}
      <SpecLabel>
        {g ? `箭頭鈕 ${g.arrowW} × ${g.arrowH} · 箭頭 ${g.arrowIcon} · ${seamText(g)}` : '量測中'}
      </SpecLabel>
    </div>
  )
}

const KINDS: { kind: Kind; label: string }[] = [
  { kind: 'primary', label: 'primary' },
  { kind: 'secondary', label: 'secondary' },
  { kind: 'tertiary', label: 'tertiary(有字的預設)' },
  { kind: 'text', label: 'text(iconOnly)' },
]

export const Overview: Story = {
  name: '元件總覽',
  render: () => (
    <ExampleStack>
      <ExampleSection
        title="四型的組成"
        description="主鈕與箭頭鈕都是 Button。交接處兩邊直角、外側維持 Button 圓角。primary 兩半之間空 1；secondary / tertiary 貼齊、共用一條框；只有圖示的 text 型貼齊，箭頭鈕寬同箭頭。"
      >
        <div className="grid grid-cols-2 gap-[var(--layout-space-loose)] sm:grid-cols-4">
          {KINDS.map(({ kind, label }) => (
            <div key={kind} className="flex flex-col gap-2">
              <SpecLabel mono>{label}</SpecLabel>
              <KindCell kind={kind} />
            </div>
          ))}
        </div>
      </ExampleSection>

      <ExampleSection title="Props 速查">
        <DocTable aria-label="SplitButton 屬性表">
          <thead><tr><Th>Prop</Th><Th>Type</Th><Th>Default</Th><Th>說明</Th></tr></thead>
          <tbody>
            {[
              ['children', 'ReactNode', '必填（有字的三型）', '主鈕的字，寫最常用的那個做法'],
              ['onClick', '(event) => void', '—', '按主鈕才執行。箭頭只開選單'],
              ['menu', 'ReactNode', '必填', '選單內容，放 DropdownMenuItem 等選單項目'],
              ['menuLabel', 'string', "'更多選項'", '箭頭鈕的名稱，滑過會顯示，讀屏也會念。寫出這組選單是什麼，例如「更多建立方式」'],
              ['variant', "'primary' | 'secondary' | 'tertiary' | 'text'", "'tertiary'", "只有圖示時固定是 'text'"],
              ['iconOnly', 'boolean', 'false', '只有圖示的那一型，要一起傳 startIcon 和 aria-label'],
              ['startIcon', 'LucideIcon', '—', '主鈕左側的圖示'],
              ['aria-label', 'string', '必填（只有圖示時）', '主鈕的名稱，滑過會顯示，讀屏也會念'],
              ['size', "'xs' | 'sm' | 'md' | 'lg'", "'md'", '沒有傳時，先跟著所在的欄位或區域'],
              ['disabled', 'boolean', 'false', '兩半一起停用，不能只停一半'],
              ['disabledReason', 'string', '—', '停用的原因，滑過任一半都看得到'],
              ['open / defaultOpen', 'boolean', '—', '由外部控制選單開關，或一開始就打開。都不傳時元件自己管'],
              ['onOpenChange', '(open: boolean) => void', '—', '選單打開或關上時呼叫'],
            ].map(([p, t, d, desc]) => (
              <tr key={p}><Td mono>{p}</Td><Td mono>{t}</Td><Td mono>{d}</Td><Td>{desc}</Td></tr>
            ))}
          </tbody>
        </DocTable>
      </ExampleSection>
    </ExampleStack>
  ),
}

const SIZES: SplitButtonSize[] = ['xs', 'sm', 'md', 'lg']

// ── Inspector ────────────────────────────────────────────────────────────────

function InspectorDemo() {
  const [kind, setKind] = React.useState<Kind>('primary')
  const [size, setSize] = React.useState<SplitButtonSize>('md')
  return (
    <div className="flex flex-col items-start gap-[var(--layout-space-loose)]">
      <div className="flex flex-wrap items-center gap-[var(--layout-space-tight)]">
        <SegmentedControl size="sm" aria-label="型別" value={kind} onValueChange={(v) => setKind(v as Kind)}>
          {KINDS.map((k) => <SegmentedControlItem key={k.kind} value={k.kind}>{k.kind}</SegmentedControlItem>)}
        </SegmentedControl>
        <SegmentedControl size="sm" aria-label="尺寸" value={size} onValueChange={(v) => setSize(v as SplitButtonSize)}>
          {SIZES.map((s) => <SegmentedControlItem key={s} value={s}>{s}</SegmentedControlItem>)}
        </SegmentedControl>
      </div>
      <KindCell key={`${kind}-${size}`} kind={kind} size={size} />
    </div>
  )
}

export const Inspector: Story = {
  name: '元件檢閱器',
  render: () => (
    <ExampleSection title="切換型別與尺寸" description={<>切到 text 看箭頭鈕寬度縮成箭頭本身；切 secondary / tertiary 看交接處共用一條框。按箭頭鈕打開選單，選單從整組的起點對齊。兩半的高度、字級和顏色都是 Button 的，到 Button 的<StoryLink kind="Design System/Components/Button/設計規格" name="元件檢閱器">元件檢閱器</StoryLink>對照。</>}>
      <InspectorDemo />
    </ExampleSection>
  ),
}

/** 尺寸表的一列:量到的箭頭鈕寬高 */
function SizeRow({ size }: { size: SplitButtonSize }) {
  const labeledRef = React.useRef<HTMLDivElement>(null)
  const iconRef = React.useRef<HTMLDivElement>(null)
  const labeled = useMeasured(labeledRef)
  const icon = useMeasured(iconRef)
  return (
    <tr>
      <Td mono>{size}{size === 'md' ? '(預設)' : ''}</Td>
      <Td><div ref={labeledRef}><SplitButton size={size} startIcon={FileSpreadsheet} menuLabel="其他匯出格式" menu={EXPORT_MENU}>匯出 Excel</SplitButton></div></Td>
      <Td mono>{labeled ? `${labeled.arrowW} × ${labeled.arrowH}` : '…'}</Td>
      <Td><div ref={iconRef}><HighlighterSplit size={size} /></div></Td>
      <Td mono>{icon ? `${icon.arrowW} × ${icon.arrowH}` : '…'}</Td>
      <Td mono>{icon ? icon.arrowIcon : '…'}</Td>
    </tr>
  )
}

export const SizeMatrix: Story = {
  name: '尺寸對照表',
  render: () => (
    <ExampleSection title="四個尺寸" description="高度、字級、主圖示與內距都是 Button 的。有字的箭頭鈕是正方形；只有圖示的箭頭鈕寬同箭頭（xs、sm、md 是 10，lg 是 12）。">
      <DocTable aria-label="SplitButton 尺寸表" align="middle">
          <thead><tr><Th>尺寸</Th><Th>有字(tertiary)</Th><Th>箭頭鈕 寬 × 高</Th><Th>只有圖示(text)</Th><Th>箭頭鈕 寬 × 高</Th><Th>箭頭盒</Th></tr></thead>
          <tbody>{SIZES.map((s) => <SizeRow key={s} size={s} />)}</tbody>
        </DocTable>
    </ExampleSection>
  ),
}

/** 選單基準:量開著的選單與整組的左緣、寬 */
function MenuAnchorDemo({ label, icon: Icon }: { label: string; icon: typeof Plus }) {
  const ref = React.useRef<HTMLDivElement>(null)
  const [reading, setReading] = React.useState('點箭頭打開選單')
  const onOpenChange = (open: boolean) => {
    if (!open) return
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const group = ref.current?.querySelector('[data-split-button]')?.getBoundingClientRect()
      const arrow = ref.current?.querySelectorAll('[data-split-button] button')[1] as HTMLElement | undefined
      const menu = arrow?.getAttribute('aria-controls') ? document.getElementById(arrow.getAttribute('aria-controls')!)?.getBoundingClientRect() : undefined
      if (!group || !menu) return
      setReading(`整組寬 ${round(group.width)} → 選單寬 ${round(menu.width)};左緣差 ${round(menu.left - group.left)};與整組間距 ${round(menu.top - group.bottom)}`)
    }))
  }
  return (
    <div ref={ref} className="flex flex-col items-start gap-2">
      <SplitButton variant="primary" startIcon={Icon} menuLabel="更多建立方式" onOpenChange={onOpenChange} menu={CREATE_MENU}>{label}</SplitButton>
      <SpecLabel aria-live="polite">{reading}</SpecLabel>
    </div>
  )
}

// 量測用:split-button-invariant 用短字與長字各量一次選單的位置和寬。讀者看展示「建立任務」的說明。
export const MenuAnchor: Story = {
  name: '選單基準',
  tags: ['test-only'],
  render: () => (
    <ExampleSection
      title="選單以整組為基準"
      description="選單開在整組下方、左緣對齊整組（不是箭頭鈕），間距 8。最窄是 180 與整組寬取大的那個，內容長再變寬。空間不夠時照 DropdownMenu 翻到上方。"
    >
      <div className="flex flex-wrap items-start gap-[var(--layout-space-loose)]">
        <MenuAnchorDemo label="建立任務" icon={Plus} />
        <MenuAnchorDemo label="建立任務並指派給整個團隊" icon={UserPlus} />
      </div>
    </ExampleSection>
  ),
}

/** 直排 ButtonGroup 裡(請假申請的送出區):整組撐滿、主鈕吃剩下的寬,箭頭鈕照舊 */
function VerticalGroupDemo() {
  const ref = React.useRef<HTMLDivElement>(null)
  const g = useMeasured(ref)
  return (
    <div ref={ref} className="flex flex-col items-start gap-2">
      <ButtonGroup orientation="vertical" className="w-full max-w-xs">
        <SplitButton variant="primary" menuLabel="其他送出方式" menu={SUBMIT_MENU}>送出申請</SplitButton>
        <Button variant="tertiary">儲存草稿</Button>
      </ButtonGroup>
      <SpecLabel>
        {g ? `整組 ${g.group} · 主鈕 ${g.mainW} · 箭頭鈕 ${g.arrowW} × ${g.arrowH}` : '量測中'}
      </SpecLabel>
    </div>
  )
}

export const StateBehavior: Story = {
  name: '狀態行為',
  render: () => (
    <ExampleSection title="哪一半變、誰往上疊" description="兩半各自是 Button 的狀態。滑過的那一半往上疊，四邊的框才完整；鍵盤聚焦和選單開著再高一層，焦點框畫在那一半裡面、不會被另一半蓋住。">
      <DocTable aria-label="SplitButton 狀態表" align="middle">
          <thead><tr><Th>狀態</Th><Th>主鈕</Th><Th>箭頭鈕</Th><Th>範例</Th></tr></thead>
          <tbody>
            <tr><Td>滑過主鈕</Td><Td>Button 的滑過,往上疊</Td><Td>不變</Td><Td>把滑鼠移到下方範例的左半</Td></tr>
            <tr><Td>滑過箭頭</Td><Td>不變</Td><Td>Button 的滑過,往上疊</Td><Td>把滑鼠移到箭頭</Td></tr>
            <tr><Td>選單開著</Td><Td>不變</Td><Td>維持滑過樣子,疊在滑過之上</Td><Td>點箭頭</Td></tr>
            <tr><Td>鍵盤聚焦其中一半</Td><Td>焦點框四邊完整,疊在滑過之上</Td><Td>同左</Td><Td>用 Tab 停到主鈕,再把滑鼠移到箭頭</Td></tr>
            <tr><Td>直排 ButtonGroup 裡</Td><Td>整組撐滿,主鈕吃剩下的寬</Td><Td>照舊(寬高不變)</Td><Td>看下方直排的「送出申請」</Td></tr>
            <tr><Td>停用</Td><Td>停用(兩半一起)</Td><Td>停用(兩半一起;不提供只停一半)</Td><Td><SplitButton variant="tertiary" size="sm" disabled disabledReason="報表還在產生中" menuLabel="其他匯出格式" menu={EXPORT_MENU}>匯出 Excel</SplitButton></Td></tr>
          </tbody>
        </DocTable>
      <div className="flex flex-wrap items-center gap-[var(--layout-space-loose)]">
        <SplitButton variant="tertiary" menuLabel="更多建立方式" menu={CREATE_MENU}>建立任務</SplitButton>
      </div>
      <VerticalGroupDemo />
    </ExampleSection>
  ),
}

export const Accessibility: Story = {
  name: '無障礙與鍵盤',
  render: () => (
    <ExampleSection title="無障礙設計" paragraph>
      <TutorialList>
        <li>兩個 Tab 停點：先主鈕、再箭頭鈕。兩半都是原生按鈕，Enter 或空白鍵觸發。放進 <code>Toolbar</code> 時整條工具列只有一個 Tab 停點，主鈕與箭頭鈕用 ← → 走到。</li>
        <li>箭頭鈕有 <code>aria-haspopup="menu"</code> 與 <code>aria-expanded</code>；主鈕沒有。</li>
        <li>只有圖示的主鈕念 <code>aria-label</code>，箭頭鈕念 <code>menuLabel</code>；滑過時顯示同一句提示。</li>
        <li>在箭頭鈕按 Enter、空白鍵或 ↓ 開選單，焦點到第一項；Esc 關選單，焦點回箭頭鈕。</li>
        <li>整組停用並寫了原因時，兩半都停得到，滑過或聚焦會顯示原因。按了不執行，也不開選單。</li>
      </TutorialList>
    </ExampleSection>
  ),
}
