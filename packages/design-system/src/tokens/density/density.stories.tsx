import type { Meta, StoryObj } from '@storybook/react-vite'
import { Input } from '@/design-system/components/Input/input'
import { Button } from '@/design-system/components/Button/button'
import { Toaster, toast } from '@/design-system/components/Toast/toast'
import { SpecLabel } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { DocText, StoryLink, TutorialPage, TutorialSection } from '@/design-system/stories-helpers/examples/tutorial-page'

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

const Page = ({ mode, keepSize = false }: { mode: 'md' | 'lg'; keepSize?: boolean }) => (
  // 兩軸同檔用 data-density;要分開就只寫兩個單軸屬性(density.spec.md「解耦用法」)
  <div {...(keepSize ? { 'data-layout-space': mode, 'data-ui-size': 'md' } : { 'data-density': mode })} className="min-w-0 border border-border rounded-md overflow-hidden">
    <div
      className="border-b border-border bg-surface flex items-center"
      style={{ paddingLeft: 'var(--layout-space-loose)', paddingRight: 'var(--layout-space-loose)', paddingTop: 'var(--layout-space-tight)', paddingBottom: 'var(--layout-space-tight)' }}
    >
      <SpecLabel strong>
        {keepSize ? '只增加間距' : mode === 'md' ? '標準密度（md）' : '寬鬆密度（lg）'}
      </SpecLabel>
    </div>
    <div className="flex flex-col px-[var(--layout-space-loose)] pt-[var(--layout-space-tight)]">
      <Input aria-label="專案名稱" defaultValue="行動版改版" />
      <div className="flex mt-[calc(var(--layout-space-loose)*2)]">
        <Button variant="primary" onClick={() => toast({ variant: 'success', title: '已儲存變更' })}>儲存變更</Button>
      </div>
    </div>
    {/* 按鈕 → 整頁底 = bottom 48:整頁高度撐滿、最後是一般元素(layoutSpace.spec.md 規則 4 第 1 列;user 2026-10-28 對整頁 Main 改 48
        回「這個沒問題」)。2026-07-14 audit Dim 68 之後這段 48 一度畫在「內容 → 按鈕」之間,照規則 4 改回 body 最後一個元素之下。 */}
    <div style={{ height: 'var(--layout-space-bottom)', borderTop: '1px dashed var(--border)' }}
      className="flex items-center justify-center">
      <SpecLabel>按鈕下方固定留 48px</SpecLabel>
    </div>
  </div>
)

export const Overview: Story = {
  name: '總覽',
  render: () => (
    <>
      <TutorialPage>
        <TutorialSection title="只增加留白，還是同步放大按鈕">
          <div className="grid grid-cols-1 items-start gap-[var(--layout-space-loose)] md:grid-cols-3">
            <Page mode="md" />
            <Page mode="lg" keepSize />
            <Page mode="lg" />
          </div>
          <DocText>只增加間距時，用 <code>data-layout-space="lg"</code> 搭配 <code>data-ui-size="md"</code>。欄位和按鈕維持原高，<StoryLink kind="Design System/Tokens/LayoutSpace" name="總覽">頁面留白</StoryLink>依寬鬆密度調整。</DocText>
          <DocText>各尺寸在兩種密度下的實際高度，見<StoryLink kind="Design System/Tokens/UiSize" name="總覽">共用尺寸對照表</StoryLink>。</DocText>
        </TutorialSection>
      </TutorialPage>
      <Toaster />
    </>
  ),
}
