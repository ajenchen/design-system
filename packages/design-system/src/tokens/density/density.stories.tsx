import type { Meta, StoryObj } from '@storybook/react-vite'
import { Input } from '@/design-system/components/Input/input'
import { Button } from '@/design-system/components/Button/button'
import { Toaster, toast } from '@/design-system/components/Toast/toast'
import { ExampleStack, StoryLink, TutorialPage, TutorialSection } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Tokens/Density',
  tags: ['autodocs'],
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component: '用 `data-density` 同時調整元件高度和版面間距。標準密度（md）適合資訊較多的頁面，寬鬆密度（lg）讓操作區和留白更大。',
      },
    },
  },
}

export default meta
type Story = StoryObj

// ── Helpers ──────────────────────────────────────────────────────────────────

const columns = 'minmax(0, 2fr) 1fr 5ch 1fr 5ch'

function ColHeader() {
  return (
    // @layout-space-magic-ok: token 表表頭列幾何 —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 2eb5b433 同值)
    <div className="grid gap-x-4 pb-2 border-b border-border mb-1" style={{ gridTemplateColumns: columns }}>
      <span />
      <span className="text-caption text-fg-muted">標準 md</span>
      <span />
      <span className="text-caption text-fg-muted">寬鬆 lg</span>
      <span />
    </div>
  )
}

function TokenRow({ token, md, lg }: { token: string; md: string; lg: string }) {
  return (
    // @layout-space-magic-ok: token 表同質列 —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(main 2eb5b433 同值)
    <div className="grid items-center gap-x-4 border-b border-border py-3 last:border-0"
      style={{ gridTemplateColumns: columns }}>
      <code className="block whitespace-normal wrap-anywhere text-caption font-medium text-fg-secondary">{token}</code>
      <div data-ui-size="md" className="rounded-md bg-primary" style={{ height: `var(${token})` }} />
      <span className="text-caption text-fg-muted text-right">{md}</span>
      <div data-ui-size="lg" className="rounded-md bg-primary" style={{ height: `var(${token})` }} />
      <span className="text-caption text-fg-muted text-right">{lg}</span>
    </div>
  )
}

const Page = ({ mode, keepSize = false }: { mode: 'md' | 'lg'; keepSize?: boolean }) => (
  <div data-density={mode} data-ui-size={keepSize ? 'md' : undefined} className="min-w-0 border border-border rounded-md overflow-hidden">
    <div
      className="border-b border-border bg-surface flex items-center"
      style={{ paddingLeft: 'var(--layout-space-loose)', paddingRight: 'var(--layout-space-loose)', paddingTop: 'var(--layout-space-tight)', paddingBottom: 'var(--layout-space-tight)' }}
    >
      <span className="text-caption font-medium text-fg-secondary">
        {keepSize ? '只增加間距' : mode === 'md' ? '標準密度（md）' : '寬鬆密度（lg）'}
      </span>
    </div>
    <ExampleStack className="px-[var(--layout-space-loose)] pt-[var(--layout-space-tight)]">
      <Input aria-label="專案名稱" defaultValue="行動版改版" />
      <div className="flex">
        <Button variant="primary" onClick={() => toast({ variant: 'success', title: '已儲存變更' })}>儲存變更</Button>
      </div>
    </ExampleStack>
    {/* 按鈕 → 整頁底 = bottom 48:整頁高度撐滿、最後是一般元素(layoutSpace.spec.md 規則 4 第 1 列;user 2026-10-28 對整頁 Main 改 48
        回「這個沒問題」)。2026-07-14 audit Dim 68 之後這段 48 一度畫在「內容 → 按鈕」之間,照規則 4 改回 body 最後一個元素之下。 */}
    <div style={{ height: 'var(--layout-space-bottom)', borderTop: '1px dashed var(--border)' }}
      className="flex items-center justify-center">
      <span className="text-caption text-fg-muted">按鈕下方固定留 48px</span>
    </div>
  </div>
)

export const Overview: Story = {
  name: '總覽',
  render: () => (
    <>
      <TutorialPage>
        <TutorialSection title="只增加留白，還是同步放大按鈕">
          <div className="grid grid-cols-1 gap-[var(--layout-space-loose)] md:grid-cols-3">
            <Page mode="md" />
            <Page mode="lg" keepSize />
            <Page mode="lg" />
          </div>
          <p>只增加間距時，用 <code>data-density="lg"</code> 搭配 <code>data-ui-size="md"</code>。欄位和按鈕維持原高，<StoryLink kind="Design System/Tokens/LayoutSpace" name="總覽">頁面留白</StoryLink>依寬鬆密度調整。</p>
        </TutorialSection>
      </TutorialPage>
      <Toaster />
    </>
  ),
}

export const UISize: Story = {
  name: 'UI 尺寸',
  parameters: {
    docs: {
      description: {
        story: '比較兩種密度下的元件高度。最小尺寸 xs 固定為 24px。',
      },
    },
  },
  render: () => (
    // 段落 = 共用教學頁元件的 TutorialSection(2026-10-20 T7 甲:原本兩組表格之間只有 loose,與組內「標題 → 表格」同一個量級)
    <TutorialPage>
      {/* 表格寬 = 原本的整頁 max-w-2xl(頁根不再自訂寬,BA-tutorial-width) */}
      <TutorialSection title="按鈕與輸入框高度">
        <div className="max-w-2xl">
          <ColHeader />
          <TokenRow token="--field-height-xs" md="24px" lg="24px" />
          <TokenRow token="--field-height-sm" md="28px" lg="32px" />
          <TokenRow token="--field-height-md" md="32px" lg="36px" />
          <TokenRow token="--field-height-lg" md="36px" lg="40px" />
        </div>
      </TutorialSection>
      <TutorialSection title="表格列高">
        <div className="max-w-2xl">
          <ColHeader />
          <TokenRow token="--table-row-sm" md="32px" lg="40px" />
          <TokenRow token="--table-row-md" md="40px" lg="48px" />
          <TokenRow token="--table-row-lg" md="48px" lg="56px" />
        </div>
      </TutorialSection>
    </TutorialPage>
  ),
}
