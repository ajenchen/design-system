// @story-baseline: tokens/density/density.stories.tsx#Overview — 整頁換密度的樣子在那一頁;各尺寸的 token 與兩種密度下量到的高度只列在本檔
import { useLayoutEffect, useRef, useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Download } from 'lucide-react'
import { ICON_SIZE } from './icon-size'
import { Select } from '@/design-system/components/Select/select'
import { SpecLabel } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ExampleCaption, ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'
import { DocTable, DocText, Td, Th, TutorialPage, TutorialSection } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Tokens/UiSize',
  tags: ['autodocs'],
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component: '按鈕、輸入框與選單共用高度。選好尺寸後，搭配對應大小的圖示，並用共用尺寸對齊旁邊的文字。',
      },
    },
  },
}

export default meta
type Story = StoryObj

// 兩種密度的高度當場量,不另抄一份數字(token-system.spec.md 規則 2)
function HeightRow({ token, usage, isDefault }: {
  token: string; usage: string; isDefault?: boolean
}) {
  return (
    // @layout-space-magic-ok: token 表同質列 —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 2eb5b433 同值)
    <div className="grid items-center gap-x-6 border-b border-border py-3 last:border-0"
      style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 145px), 1fr))' }}>
      <div>
        <SpecLabel as="div" mono>{token}</SpecLabel>
        {isDefault && <SpecLabel as="div">預設</SpecLabel>}
      </div>
      <div
        className="rounded-md bg-primary"
        style={{ height: `var(${token})`, width: '100%' }}
      />
      <div>
        <SpecLabel as="div" data-density="md">標準 <MeasuredLength token={token} inline /></SpecLabel>
        <SpecLabel as="div" data-density="lg">寬鬆 <MeasuredLength token={token} inline /></SpecLabel>
      </div>
      <DocText>{usage}</DocText>
    </div>
  )
}

function IconTierRow({ tier, iconPx, note }: { tier: string; iconPx: number; note: string }) {
  return (
    // @layout-space-magic-ok: token 表同質列 —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 2eb5b433 同值)
    <div className="grid items-center gap-x-6 border-b border-border py-3 last:border-0"
      style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 180px), 1fr))' }}>
      <SpecLabel mono>{tier}</SpecLabel>
      {/* @layout-space-magic-ok: 圖示 ↔ 尺寸標籤 —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 2eb5b433 同值) */}
      <span className="flex items-center gap-2">
        <Download size={iconPx} className="text-foreground" aria-hidden />
        <SpecLabel mono>{iconPx}px</SpecLabel>
      </span>
      <DocText>{note}</DocText>
    </div>
  )
}

// ── 產品對齊用的共用尺寸(user 2026-11-10 token 第 5 題「5甲」)──────────────────
// 畫面上的數字一律當場量(getBoundingClientRect),不在 story 裡另抄一份值 —— 同一個值只有一個住處
// (token-system.spec.md 規則 2)。誰可以讀的唯一一份資料是 tokens/token-registry.json 的 product 欄;這裡只是展示頁
// (token-system.spec.md「新增 / 搬家 / 退場時要做的事」第 6 條:產品可讀的共用刻度要有展示頁 = 下面的「總覽」)。

type DensityMode = 'md' | 'lg'

/**
 * 量一顆長度 token 在這個位置算出來幾 px。probeClass = 讀者的字級(--field-control-py-* 的 1lh 在使用端解析)。
 * 只負責量與印數字,不帶字級 / 字色:讀數是表格的一格,字樣由表格給。
 */
function MeasuredLength({ token, probeClass = 'text-body', inline = false }: { token: string; probeClass?: string; inline?: boolean }) {
  const probe = useRef<HTMLSpanElement>(null)
  const [px, setPx] = useState('')
  useLayoutEffect(() => {
    const h = probe.current?.getBoundingClientRect().height
    if (h != null) setPx(`${Math.round(h * 10) / 10}px`)
  }, [token])
  return (
    <span className={inline ? 'relative inline-block' : 'relative block'}>
      <span ref={probe} aria-hidden className={`invisible absolute left-0 top-0 block w-px ${probeClass}`} style={{ height: `var(${token})` }} />
      {px}
    </span>
  )
}

interface AlignmentFamily {
  title: string
  use: string
  tokens: { token: string; probeClass?: string }[]
}

// 輸入框高度那四顆列在「按鈕與輸入框高度」,這裡不再列一次
const ALIGNMENT_FAMILIES: AlignmentFamily[] = [
  {
    title: '表格列高',
    use: '讓自己排的「新增」列與同尺寸的表格列等高。',
    tokens: [{ token: '--table-row-sm' }, { token: '--table-row-md' }, { token: '--table-row-lg' }],
  },
  {
    title: '上下內距',
    use: '多行文字只有一行時，與同尺寸的輸入框等高。',
    tokens: [{ token: '--field-control-py-sm' }, { token: '--field-control-py-md' }, { token: '--field-control-py-lg', probeClass: 'text-body-lg' }],
  },
  {
    title: '左右內距',
    use: '文字起點與輸入框對齊，切換密度時維持不變。',
    tokens: [{ token: '--field-px' }],
  },
  {
    title: '堆疊間距',
    use: '用於堆疊元素之間的空隙。',
    tokens: [{ token: '--stack-gap' }],
  },
  {
    title: '樹狀縮排',
    use: '每層縮排與樹狀清單或表格一致，跟著元件尺寸變化。',
    tokens: [{ token: '--tree-indent-sm' }, { token: '--tree-indent-md' }, { token: '--tree-indent-lg' }],
  },
  {
    title: '外框標頭高',
    use: '頁首和側欄頂部等高。',
    tokens: [{ token: '--chrome-header-height' }],
  },
]

function AlignmentFamilyRows({ family }: { family: AlignmentFamily }) {
  return (
    <tbody>
      <tr>
        <Th colSpan={3} scope="rowgroup" className="whitespace-normal">
          {family.title}
          <SpecLabel as="div">{family.use}</SpecLabel>
        </Th>
      </tr>
      {family.tokens.map(({ token, probeClass }) => (
        <tr key={token}>
          <Td mono>{token}</Td>
          <Td mono><div data-density="md"><MeasuredLength token={token} probeClass={probeClass} /></div></Td>
          <Td mono><div data-density="lg"><MeasuredLength token={token} probeClass={probeClass} /></div></Td>
        </tr>
      ))}
    </tbody>
  )
}

const ROLE_OPTIONS = [
  { value: 'assignee', label: '負責人' },
  { value: 'reporter', label: '回報人' },
  { value: 'watcher', label: '關注者' },
]

const STATUS_OPTIONS = [
  { value: 'closed', label: '已關閉' },
  { value: 'in_review', label: '審核中' },
  { value: 'draft', label: '草稿' },
]

/** 產品的權限條件面板:條件文字是產品自己排的,讀 --field-height-sm 跟旁邊的 DS Select(size="sm")同高 */
function PermissionConditionsPanel({ density }: { density: DensityMode }) {
  const label = useRef<HTMLSpanElement>(null)
  const control = useRef<HTMLDivElement>(null)
  const [measured, setMeasured] = useState('')
  useLayoutEffect(() => {
    const a = label.current?.getBoundingClientRect().height
    const b = control.current?.getBoundingClientRect().height
    if (a != null && b != null) setMeasured(`量到:條件文字列 ${Math.round(a)}px・選單 ${Math.round(b)}px`)
  }, [])
  return (
    // 密度只套在面板本身:標示與量測讀數留在頁面密度,兩欄的面板頂端才會對齊
    <ExampleGroup className="min-w-0 flex-1">
      <ExampleCaption>{density === 'md' ? '標準密度' : '寬鬆密度'}</ExampleCaption>
      <div data-density={density} className="flex flex-col gap-[var(--layout-space-loose)] rounded-md border border-border bg-surface px-[var(--layout-space-loose)] pt-[var(--layout-space-tight)] pb-[var(--layout-space-loose)]">
        <span className="text-body font-medium text-foreground">權限條件</span>
        <p className="text-body text-foreground">專案管理員符合下列條件時，可編輯錯誤回報。</p>
        <div className="grid items-start gap-[var(--layout-space-tight)]" style={{ gridTemplateColumns: 'max-content minmax(0, 1fr)' }}>
          <span ref={label} className="flex min-h-[var(--field-height-sm)] items-center text-body text-fg-secondary">這個角色是</span>
          <div ref={control}>
            <Select size="sm" options={ROLE_OPTIONS} defaultValue="assignee" aria-label={`角色條件(${density === 'md' ? '標準密度' : '寬鬆密度'})`} />
          </div>
          <span className="flex min-h-[var(--field-height-sm)] items-center text-body text-fg-secondary">而且狀態不是</span>
          <Select size="sm" options={STATUS_OPTIONS} defaultValue="closed" aria-label={`狀態條件(${density === 'md' ? '標準密度' : '寬鬆密度'})`} />
        </div>
        <p className="text-caption text-fg-muted">條件設定好才會生效。</p>
      </div>
      <SpecLabel as="div" mono>{measured}</SpecLabel>
    </ExampleGroup>
  )
}

/** 兩種密度並排:條件文字列與選單各自等高 */
function PermissionConditions() {
  return (
    <div className="flex max-w-3xl flex-wrap gap-[var(--layout-space-loose)]">
      <PermissionConditionsPanel density="md" />
      <PermissionConditionsPanel density="lg" />
    </div>
  )
}

export const Overview: Story = {
  name: '總覽',
  render: () => (
    <TutorialPage>
      {/* 兩張表寬 = 原本的整頁 max-w-3xl(頁根不再自訂寬,BA-tutorial-width) */}
      <TutorialSection title="按鈕與輸入框高度">
        <DocText>
          一般表單預設用 md。核取方塊、開關和評分只佔內容高度，放進欄位時由欄位決定列高。每一種都列出標準與寬鬆密度的高度。
        </DocText>
        <div data-ui-size="md" className="max-w-3xl">
          <HeightRow token="--field-height-xs" usage="最小高度，切換密度時維持不變" />
          <HeightRow token="--field-height-sm" usage="浮動面板的內容與頁腳" />
          <HeightRow token="--field-height-md" usage="表單、對話框與一般頁面" isDefault />
          <HeightRow token="--field-height-lg" usage="需要較大點擊範圍時" />
        </div>
      </TutorialSection>

      <TutorialSection title="圖示跟著元件尺寸選">
        <div className="max-w-3xl">
          <IconTierRow
            tier="field-height-xs / sm / md"
            iconPx={ICON_SIZE.sm}
            note="搭配 14px 內文與 16px 的單選、核取方塊"
          />
          <IconTierRow
            tier="field-height-lg"
            iconPx={ICON_SIZE.lg}
            note="搭配 16px 內文與 20px 的單選、核取方塊"
          />
        </div>
        <DocText>線條圖示最小為 12px，只用在核取方塊等指示器內。有字按鈕的下拉箭頭例外：xs、sm、md 為 10px，lg 為 12px。</DocText>
      </TutorialSection>

      <TutorialSection title="讓自己排的內容和元件等高">
        <DocText>
          自訂內容可讀取共用尺寸來對齊元件。下面的條件文字用 <code>--field-height-sm</code> 當最小高度，並垂直置中，切換密度時和選單一起變高。要改元件大小時用 <code>size</code>，不要改共用尺寸。
        </DocText>
        <PermissionConditions />
      </TutorialSection>

      <TutorialSection title="其他可以讀來對齊的尺寸">
        <DocText>下表顯示目前瀏覽器實際量到的高度與間距。</DocText>
        <DocTable>
          <thead>
            <tr><Th>token</Th><Th>標準密度</Th><Th>寬鬆密度</Th></tr>
          </thead>
          {ALIGNMENT_FAMILIES.map((family) => <AlignmentFamilyRows key={family.title} family={family} />)}
        </DocTable>
      </TutorialSection>
    </TutorialPage>
  ),
}

// 只供量測(overlay-density-follows-trigger、field-text-left-edge 量兩種密度的選單):讀者看「總覽」
export const ProductAlignment: Story = {
  name: '產品對齊用的共用尺寸',
  tags: ['test-only'],
  render: () => <PermissionConditions />,
}
