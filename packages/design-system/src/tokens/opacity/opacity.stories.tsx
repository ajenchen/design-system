import type { Meta, StoryObj } from '@storybook/react-vite'
import { Rating } from '@/design-system/components/Rating/rating'
import { ExampleCaption, ExampleGroup } from '@/design-system/stories-helpers/examples/example-captions'
import { DocText, TutorialPage, TutorialSection } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Tokens/Opacity',
  tags: ['autodocs'],
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component: '停用時，若要讓整個元件一起變淡，使用 `opacity-disabled`。只想調整背景或文字時，分別使用停用色，兩種做法擇一。還能操作的內容不降透明度，狀態用標籤或文字色表達，只有拖曳時和表格重新整理時例外。',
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
            <ExampleGroup key={label}>
              <ExampleCaption>{label}</ExampleCaption>
              <Rating defaultValue={4} disabled={disabled} aria-label={label} />
            </ExampleGroup>
          ))}
        </div>
        <DocText>評分停用時，整組星星套用 <code>opacity-disabled</code>（<code>--opacity-disabled</code>，不透明度 45%）。不再疊加停用色。</DocText>
      </TutorialSection>
    </TutorialPage>
  ),
}
