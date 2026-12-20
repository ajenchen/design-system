import type { Meta, StoryObj } from '@storybook/react-vite'
import { AspectRatio } from './aspect-ratio'
import { ItemContent } from '@/design-system/patterns/element-anatomy/item-anatomy'

const meta: Meta = {
  title: 'Design System/Components/AspectRatio/展示',
  tags: ['autodocs'],
  parameters: {
    layout: 'padded',
    docs: { description: { component: '圖片跟著欄寬縮放時，用 AspectRatio 預留高度，載入後就不會推動下方內容。圖片已有固定寬高時，直接使用 img 即可。' } },
  },
}
export default meta
type Story = StoryObj

export const ProductPhoto4x3: Story = {
  name: '商品縮圖載入前後',
  parameters: {
    docs: { description: { story: '縮窄商品列，三個圖片框會一起變矮。相機照片尚未載入，名稱與價格仍和其他商品對齊。' } },
  },
  render: () => (
    <div className="grid max-w-[900px] grid-cols-3 gap-[var(--layout-space-loose)]">
      {[
        { seed: 'demo-558', title: '黑膠唱盤', price: 'NT$ 9,990' },
        { seed: 'demo-110', title: '全尺寸鍵盤', price: 'NT$ 1,890' },
        { seed: null, title: '輕便相機', price: 'NT$ 12,800' },
      ].map(p => (
        <div key={p.title} className="flex flex-col gap-[var(--layout-space-tight)]">
          <AspectRatio ratio={4 / 3} className="bg-muted rounded-md overflow-hidden">
            {p.seed && (
              <img
                src={`https://picsum.photos/seed/${p.seed}/600/450`}
                alt={p.title}
                className="w-full h-full object-cover"
              />
            )}
          </AspectRatio>
          <ItemContent label={p.title} description={p.price} mode="scanning" descriptionTone="muted" labelClassName="text-body font-medium" />
        </div>
      ))}
    </div>
  ),
}
