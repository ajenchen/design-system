import type { Meta, StoryObj } from '@storybook/react-vite'
import { SpecLabel } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ExampleCaption, ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'
import { DocText, TutorialPage, TutorialSection } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Tokens/Typography',
  tags: ['autodocs'],
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component: '先依用途選字級與行高，再用字重區分強調程度。',
      },
    },
  },
}

export default meta
type Story = StoryObj

// ── Helpers ─────────────────────────────────────────────────────────────────

function TypeRow({ utility, meta, sample }: { utility: string; meta: string; sample: string }) {
  return (
    // @layout-space-magic-ok: 字級表同質列 —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 2eb5b433 同值)
    <div className="grid items-baseline gap-x-6 gap-y-1 border-b border-border py-4 last:border-0"
      style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 180px), 1fr))' }}>
      <div>
        <SpecLabel as="div" mono>{utility}</SpecLabel>
        <SpecLabel as="div">{meta}</SpecLabel>
      </div>
      <div className={utility}>{sample}</div>
    </div>
  )
}

function WeightRow({ cls, weight, sample }: { cls: string; weight: string; sample: string }) {
  return (
    // @layout-space-magic-ok: 字重表同質列 —— 規格沒寫這個值、不由 AI 補進規格(F-S7),與字級表同一列距(複查 2026-12-23)
    <div className="grid items-baseline gap-x-6 gap-y-1 border-b border-border py-4 last:border-0"
      style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 180px), 1fr))' }}>
      <div>
        <SpecLabel as="div" mono>{cls}</SpecLabel>
        <SpecLabel as="div">{weight}</SpecLabel>
      </div>
      <p className={`text-body ${cls}`}>{sample}</p>
    </div>
  )
}

// ── Stories ──────────────────────────────────────────────────────────────────

const WEIGHTS = [
  { cls: 'font-normal', weight: '400 · 預設', sample: '此操作會移除 12 筆草稿。' },
  { cls: 'font-medium', weight: '500', sample: '標題，或句子裡要先看到的幾個字。' },
  { cls: 'font-bold', weight: '700', sample: '刪除後無法復原。' },
]

export const TypeScale: Story = {
  name: '字級、行高與字重',
  render: () => (
    <TutorialPage>
      <TutorialSection title="依用途選字級">
        <DocText>選了字級，行高也一起決定。要連續讀的內文是 1.5，標題和附註是 1.3。</DocText>
        <div className="max-w-2xl">
          <TypeRow utility="text-h1"       meta="48px · 行高 1.3" sample="頁面主標題" />
          <TypeRow utility="text-h2"       meta="32px · 行高 1.3" sample="區塊標題" />
          <TypeRow utility="text-h3"       meta="24px · 行高 1.3" sample="子區塊標題" />
          <TypeRow utility="text-h4"       meta="20px · 行高 1.3" sample="小節標題" />
          <TypeRow utility="text-h5"       meta="16px · 行高 1.3" sample="元件標題" />
          <TypeRow utility="text-h6"       meta="14px · 行高 1.3" sample="最小標題" />
          <TypeRow utility="text-body-lg"  meta="16px · 行高 1.5" sample="以 16px 為主的版面內文" />
          <TypeRow utility="text-body"     meta="14px · 行高 1.5" sample="一般內文、列表與表單說明" />
          <TypeRow utility="text-caption"  meta="12px · 行高 1.3" sample="圖表附註與標籤" />
          <TypeRow utility="text-footnote" meta="10px · 行高 1.3" sample="來源標注這類附註，看不到也不影響操作" />
        </div>
      </TutorialSection>

      <TutorialSection title="再用字重區分輕重">
        <DocText>字級不含字重。16px 和 14px 的標題與內文一樣大，標題要再加 <code>font-medium</code> 才分得出來。</DocText>
        <div className="max-w-2xl">
          {WEIGHTS.map(({ cls, weight, sample }) => (
            <WeightRow key={cls} cls={cls} weight={weight} sample={sample} />
          ))}
        </div>
      </TutorialSection>

      <TutorialSection title="單行文字收緊行高">
        <DocText>固定高度的單行文字，或快速找的清單列，才把 <code>text-body</code> 和 <code>text-body-lg</code> 改成 <code>leading-compact</code>。其他字級不改行高。</DocText>
        <div className="flex max-w-2xl flex-wrap gap-[var(--layout-space-loose)]">
          <ExampleGroup className="w-64 max-w-full">
            <ExampleCaption>段落 · 預設行高 1.5</ExampleCaption>
            <p className="text-body rounded-md bg-neutral-hover px-[var(--layout-space-loose)] pt-[var(--layout-space-tight)] pb-[var(--layout-space-loose)]">
              匯出完成後，我們會將下載連結寄到你的信箱。連結有效期限為七天。
            </p>
          </ExampleGroup>
          <ExampleGroup>
            <ExampleCaption>固定高度的單行文字 · 行高 1.3</ExampleCaption>
            <div className="flex h-8 items-center rounded-md bg-neutral-hover px-[var(--layout-space-loose)]">
              <span className="text-body leading-compact">匯出完成</span>
            </div>
            <SpecLabel as="div" mono>text-body leading-compact</SpecLabel>
          </ExampleGroup>
        </div>
      </TutorialSection>
    </TutorialPage>
  ),
}
