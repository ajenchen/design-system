import type { Meta, StoryObj } from '@storybook/react-vite'
import { SpecLabel } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { ExampleCaption, ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'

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
        <SpecLabel as="div" className="font-mono">{utility}</SpecLabel>
        <SpecLabel as="div">{meta}</SpecLabel>
      </div>
      <div className={utility}>{sample}</div>
    </div>
  )
}

// ── Stories ──────────────────────────────────────────────────────────────────

export const TypeScale: Story = {
  name: '字型尺寸',
  parameters: {
    docs: {
      description: {
        story: '對照各用途的字級與行高，樣字一律使用預設字重。',
      },
    },
  },
  render: () => (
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
      <TypeRow utility="text-footnote" meta="10px · 行高 1.3" sample="法律文字與來源" />
    </div>
  ),
}

export const FontWeight: Story = {
  name: '字重',
  parameters: {
    docs: {
      description: {
        story: '同一句話依序使用一般、中等與粗體。',
      },
    },
  },
  render: () => (
    // @layout-space-magic-ok: 字重表同質列距 —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 2eb5b433 同值)
    <div className="max-w-lg space-y-1">
      {[
        { label: '（預設）font-normal', cls: 'font-normal', weight: '400' },
        { label: 'font-medium',         cls: 'font-medium', weight: '500' },
        { label: 'font-bold',           cls: 'font-bold',   weight: '700' },
      ].map(({ label, cls, weight }) => (
        // @layout-space-magic-ok: 字重表列內(樣字 ↔ 名稱)/ 列內距 —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 2eb5b433 同值)
        <div key={weight} className="flex flex-wrap items-baseline gap-6 border-b border-border py-3 last:border-0">
          <div className="w-44 shrink-0">
            <SpecLabel className="font-mono">{label}</SpecLabel>
            {/* @layout-space-magic-ok: 樣字 ↔ 字重名行內 8px —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 2eb5b433 同值) */}
            <SpecLabel className="ml-2">{weight}</SpecLabel>
          </div>
          <p className={`text-body ${cls}`}>
            此專案將永久刪除。
          </p>
        </div>
      ))}
    </div>
  ),
}

export const LineHeight: Story = {
  name: '行高',
  parameters: {
    docs: {
      description: {
        story: '只有 `text-body` 和 `text-body-lg` 能在固定高度的單行容器，或快速找的清單列（可換行）改用 `leading-compact`。標題和附註的行高固定為 1.3。',
      },
    },
  },
  render: () => (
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
        <SpecLabel as="div" className="font-mono">text-body leading-compact</SpecLabel>
      </ExampleGroup>
    </div>
  ),
}
