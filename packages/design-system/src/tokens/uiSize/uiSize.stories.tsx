// @story-baseline: tokens/density/density.stories.tsx#UISize — token bar 展示慣例同源;本頁展示 size-tier 軸(xs/sm/md/lg + icon 兩 tier),density md/lg 軸在 Tokens/Density 不重複
import { useLayoutEffect, useRef, useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Download } from 'lucide-react'
import { ICON_SIZE } from './icon-size'
import { Select } from '@/design-system/components/Select/select'
import { TutorialPage, TutorialSection, StoryLink } from '@/design-system/stories-helpers/examples/tutorial-page'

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

function HeightRow({ token, px, usage, isDefault }: {
  token: string; px: string; usage: string; isDefault?: boolean
}) {
  return (
    // @layout-space-magic-ok: token 表同質列 —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 2eb5b433 同值)
    <div className="grid items-center gap-x-6 border-b border-border py-3 last:border-0"
      style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 145px), 1fr))' }}>
      <div>
        <code className="block text-caption font-medium text-fg-secondary">{token}</code>
        {isDefault && <span className="text-caption text-fg-muted">預設</span>}
      </div>
      <div
        className="rounded-md bg-primary"
        style={{ height: `var(${token})`, width: '100%' }}
      />
      <span className="text-caption font-mono text-fg-muted">{px}</span>
      <span className="text-body text-foreground">{usage}</span>
    </div>
  )
}

function IconTierRow({ tier, iconPx, note }: { tier: string; iconPx: number; note: string }) {
  return (
    // @layout-space-magic-ok: token 表同質列 —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 2eb5b433 同值)
    <div className="grid items-center gap-x-6 border-b border-border py-3 last:border-0"
      style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 180px), 1fr))' }}>
      <code className="text-caption font-medium text-fg-secondary">{tier}</code>
      {/* @layout-space-magic-ok: 圖示 ↔ 尺寸標籤 —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 2eb5b433 同值) */}
      <div className="flex items-center gap-2">
        <Download size={iconPx} className="text-foreground" aria-hidden />
        <span className="text-caption font-mono text-fg-muted">{iconPx}px</span>
      </div>
      <span className="text-body text-foreground">{note}</span>
    </div>
  )
}

export const Overview: Story = {
  name: '總覽',
  render: () => (
    <TutorialPage>
      {/* 兩張表寬 = 原本的整頁 max-w-3xl(頁根不再自訂寬,BA-tutorial-width) */}
      <TutorialSection title="按鈕與輸入框高度">
        <div className="max-w-3xl">
          <p className="text-body text-fg-secondary mb-[var(--layout-space-tight)]">
            一般表單預設用 md。核取方塊、開關和評分只佔內容高度，放進欄位時由欄位決定列高。
            下表採標準密度，另見<StoryLink kind="Design System/Tokens/Density" name="UI 尺寸">兩種密度對照</StoryLink>。
          </p>

          <div data-ui-size="md">
            <HeightRow token="--field-height-xs" px="24px" usage="最小高度，切換密度時維持不變" />
            <HeightRow token="--field-height-sm" px="28px" usage="浮動面板的內容與頁腳" />
            <HeightRow token="--field-height-md" px="32px" usage="表單、對話框與一般頁面" isDefault />
            <HeightRow token="--field-height-lg" px="36px" usage="需要較大點擊範圍時" />
          </div>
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

          <p className="text-caption text-fg-muted mt-[var(--layout-space-tight)]">
            線條圖示最小為 12px，只用在核取方塊等指示器內。
          </p>
        </div>
      </TutorialSection>
    </TutorialPage>
  ),
}

// ── 產品對齊用的共用尺寸(user 2026-11-10 token 第 5 題「5甲」)──────────────────
// 畫面上的數字一律當場量(getBoundingClientRect),不在 story 裡另抄一份值 —— 同一個值只有一個住處
// (token-system.spec.md 規則 2)。誰可以讀的唯一一份資料是 tokens/token-registry.json 的 product 欄;這裡只是展示頁
// (token-system.spec.md「新增 / 搬家 / 退場時要做的事」第 6 條:產品可讀的共用刻度要有展示頁)。

type DensityMode = 'md' | 'lg'

/**
 * 量一顆長度 token 在這個位置算出來幾 px。probeClass = 讀者的字級(--field-control-py-* 的 1lh 在使用端解析)。
 * 只負責量與印數字,不帶字級 / 字色:讀數是表格的一格,字樣由表格那一列給(跟欄位標題同一處寫),
 * 它不是範例的說明(說明一律 ExampleCaption;tutorial-page-invariant R10)。
 */
function MeasuredLength({ token, probeClass = 'text-body' }: { token: string; probeClass?: string }) {
  const probe = useRef<HTMLSpanElement>(null)
  const [px, setPx] = useState('')
  useLayoutEffect(() => {
    const h = probe.current?.getBoundingClientRect().height
    if (h != null) setPx(`${Math.round(h * 10) / 10}px`)
  }, [token])
  return (
    // block:數字的行框用這一格(caption)自己的行高,跟同列 token 名字同一條基線(inline 的話會吃到外層 body 行高,往下掉 2px)
    <span className="relative block">
      <span ref={probe} aria-hidden className={`invisible absolute left-0 top-0 block w-px ${probeClass}`} style={{ height: `var(${token})` }} />
      {px}
    </span>
  )
}

/** 讀數格的字樣(表格這一欄的字樣,只寫這一處) */
const READING_CELL = 'text-caption font-mono text-fg-muted'

const ALIGN_COLS = 'minmax(0, 240px) minmax(4rem, 96px) minmax(4rem, 96px)'

interface AlignmentFamily {
  title: string
  use: string
  tokens: { token: string; probeClass?: string }[]
}

const ALIGNMENT_FAMILIES: AlignmentFamily[] = [
  {
    title: '輸入框高度',
    use: '讓同尺寸的按鈕、輸入框和自訂內容等高。',
    tokens: [{ token: '--field-height-xs' }, { token: '--field-height-sm' }, { token: '--field-height-md' }, { token: '--field-height-lg' }],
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
    <div className="flex flex-col border-b border-border py-[var(--layout-space-tight)] last:border-0">
      <span className="text-body font-medium text-foreground">{family.title}</span>
      <span className="text-caption text-fg-muted">{family.use}</span>
      {family.tokens.map(({ token, probeClass }) => (
        <div key={token} className="grid items-center gap-x-[var(--layout-space-loose)] pt-[var(--layout-space-tight)]" style={{ gridTemplateColumns: ALIGN_COLS }}>
          <code className="whitespace-normal wrap-anywhere text-caption font-medium text-fg-secondary">{token}</code>
          <div data-density="md" className={READING_CELL}><MeasuredLength token={token} probeClass={probeClass} /></div>
          <div data-density="lg" className={READING_CELL}><MeasuredLength token={token} probeClass={probeClass} /></div>
        </div>
      ))}
    </div>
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
    <div className="flex min-w-0 flex-1 flex-col gap-[var(--layout-space-tight)]">
      <span className="text-caption text-fg-muted">{density === 'md' ? '標準密度' : '寬鬆密度'}</span>
      <div data-density={density} className="flex flex-col gap-[var(--layout-space-loose)] rounded-md border border-border bg-surface p-[var(--layout-space-loose)]">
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
      <span className="text-caption font-mono text-fg-muted">{measured}</span>
    </div>
  )
}

export const ProductAlignment: Story = {
  name: '產品對齊用的共用尺寸',
  parameters: {
    docs: {
      description: {
        story: '自訂內容可讀取共用尺寸來對齊元件。需要改變元件大小時，請使用 `size`，保留原本的共用尺寸。',
      },
    },
  },
  render: () => (
    <TutorialPage>
      <TutorialSection title="讓權限條件和選單等高">
        <div className="flex max-w-3xl flex-col gap-[var(--layout-space-tight)]">
          <p className="text-body text-fg-secondary">
            條件文字的最小高度使用 <code>--field-height-sm</code>，並垂直置中。切換密度時，文字列和選單就會一起變高。
          </p>
          <div className="flex flex-wrap gap-[var(--layout-space-loose)]">
            <PermissionConditionsPanel density="md" />
            <PermissionConditionsPanel density="lg" />
          </div>
        </div>
      </TutorialSection>

      <TutorialSection title="可讀取的共用尺寸">
        <div className="max-w-3xl">
          <p className="text-body text-fg-secondary mb-[var(--layout-space-tight)]">
            下表顯示目前瀏覽器實際量到的高度與間距。
          </p>
          {/* 欄位標題 */}
          <div className="grid gap-x-[var(--layout-space-loose)] border-b border-border pb-[var(--layout-space-tight)]" style={{ gridTemplateColumns: ALIGN_COLS }}>
            <span className="text-caption text-fg-muted">token</span>
            <span className="text-caption text-fg-muted">標準密度</span>
            <span className="text-caption text-fg-muted">寬鬆密度</span>
          </div>
          {ALIGNMENT_FAMILIES.map((family) => <AlignmentFamilyRows key={family.title} family={family} />)}
        </div>
      </TutorialSection>
    </TutorialPage>
  ),
}
