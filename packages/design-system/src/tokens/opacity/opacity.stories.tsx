import type { Meta, StoryObj } from '@storybook/react-vite'
import { Rating } from '@/design-system/components/Rating/rating'
import { TutorialPage, TutorialSection } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Tokens/Opacity',
  tags: ['autodocs'],
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component: '停用時，若要讓整個元件一起變淡，使用 `opacity-disabled`。只想調整背景或文字時，分別使用停用色，兩種做法擇一。',
      },
    },
  },
}

export default meta
type Story = StoryObj

export const Overview: Story = {
  name: '總覽',
  render: () => (
    <TutorialPage>
      <TutorialSection title="停用時保留原色">
        <div className="flex flex-wrap gap-[var(--layout-space-loose)]">
          {[{ label: '可評分', disabled: false }, { label: '已停用', disabled: true }].map(({ label, disabled }) => (
            <div key={label} className="flex flex-col gap-[var(--layout-space-tight)]">
              <span className="text-caption text-fg-secondary">{label}</span>
              <Rating defaultValue={4} disabled={disabled} aria-label={label} />
            </div>
          ))}
        </div>
        <p>評分停用時，整組星星套用 <code>opacity-disabled</code>（<code>--opacity-disabled</code>，不透明度 45%）。不再疊加停用色。</p>
      </TutorialSection>
    </TutorialPage>
  ),
}
