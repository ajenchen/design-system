import type { Meta, StoryObj } from '@storybook/react-vite'
import { SpecLabel } from '@/design-system/stories-helpers/anatomy/anatomy-utils'
import { DocText, TutorialPage, TutorialSection } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Tokens/Elevation',
  tags: ['autodocs'],
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component: '卡片用第一層陰影，浮在內容上的面板用第二層。切換明暗主題可比較陰影。',
      },
    },
  },
}

export default meta
type Story = StoryObj

function ShadowSamples({ raised }: { raised: boolean }) {
  const token = raised ? '--elevation-200' : '--elevation-100'
  const surface = raised ? 'rounded-lg bg-surface-raised' : 'rounded-md bg-surface'
  return (
    // @layout-space-magic-ok: 依 layoutSpace.spec.md「刻意固定」的視覺平衡原則，樣本間留 32px 避免陰影重疊。比較的陰影見 elevation.spec.md「層級」。
    <div className="flex flex-wrap gap-8">
      {[
        { name: token, label: '一般' },
        { name: `${token}-hover`, label: raised ? '游標移入' : '游標移入或拖曳' },
      ].map(({ name, label }) => (
        <div
          key={name}
          className={`flex h-24 w-56 flex-col justify-end border border-border p-[var(--layout-space-loose)] ${surface}`}
          style={{ boxShadow: `var(${name})` }}
        >
          <SpecLabel tone="foreground">{label}</SpecLabel>
          <SpecLabel tone="secondary" className="font-mono">{name}</SpecLabel>
        </div>
      ))}
    </div>
  )
}

export const Overview: Story = {
  name: '總覽',
  render: () => (
    <TutorialPage>
      <TutorialSection title="卡片 · 第一層">
        <ShadowSamples raised={false} />
      </TutorialSection>
      <TutorialSection title="對話框、選單與浮動面板 · 第二層">
        <ShadowSamples raised />
      </TutorialSection>
      <TutorialSection title="面板蓋住卡片時">
        <div className="relative flex h-52 w-full max-w-lg items-center justify-center rounded-md bg-canvas">
          <div
            className="absolute left-8 top-8 h-28 w-40 rounded-md border border-border bg-surface px-[var(--layout-space-loose)] pt-[var(--layout-space-tight)] pb-[var(--layout-space-loose)]"
            style={{ boxShadow: 'var(--elevation-100)' }}
          >
            <SpecLabel>Card（100）</SpecLabel>
          </div>
          {/* Popover 疊在 Card 右下角上(左上角落在 Card 內 64 × 64px),才看得出「浮在上」:陰影落在 Card 上、邊框蓋過 Card 的邊。
              2026-10-20 前兩張卡水平相距 120px、完全不重疊,標題說的「浮在上」看不到(獨立驗證 OV-V06) */}
          <div
            className="absolute left-[min(8rem,35%)] top-20 h-28 w-44 max-w-[65%] rounded-lg border border-border bg-surface-raised px-[var(--layout-space-loose)] pt-[var(--layout-space-tight)] pb-[var(--layout-space-loose)]"
            style={{ boxShadow: 'var(--elevation-200)' }}
          >
            <SpecLabel>Popover（200）</SpecLabel>
          </div>
        </div>
        <DocText>面板底色使用不透明的 <code>bg-surface-raised</code>，避免透出下方的內容。</DocText>
      </TutorialSection>
    </TutorialPage>
  ),
}
