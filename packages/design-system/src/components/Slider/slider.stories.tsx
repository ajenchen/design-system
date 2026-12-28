// @story-history: hasSizes 由 anatomy.stories.tsx SizeMatrix auto-compile owns size showcase(2026-05-15 F-migration)。
import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Slider } from './slider'
import { SyncedVolume } from './_slider-demo'
import { Field, FieldLabel, FieldDescription } from '@/design-system/components/Field/field'

const meta: Meta<typeof Slider> = {
  title: 'Design System/Components/Slider/展示',
  tags: ['autodocs'],
  component: Slider,
  parameters: {
    layout: 'padded',
    docs: { description: { component: '拖動一個把手調整音量，或用兩個把手選取價格區間。需要指定精確數字時，可搭配 NumberInput。' } },
  },
}
export default meta

type Story = StoryObj<typeof Slider>

export const WithNumberInput: Story = {
  name: '拖曳或輸入音量',
  parameters: { docs: { description: { story: '拖動滑桿，再輸入 43，確認音量同步改變。輸入 150 後按 Tab，數值會回到上限 100。' } } },
  render: () => (
    <Field orientation="horizontal" size="md" className="max-w-[420px]">
      <FieldLabel>音量</FieldLabel>
      <SyncedVolume />
    </Field>
  ),
}

// 店裡的商品價格:放開把手後,用它算出這個上限內有幾件
const PRODUCT_PRICES = [390, 490, 680, 790, 890, 980, 1180, 1280, 1490, 1680, 1980, 2280, 2480, 2680, 2980, 3280, 3680, 4280, 4980, 5680, 6480, 7280, 8480, 9800]

export const OnCommit: Story = {
  name: '放開把手後套用價格上限',
  parameters: { docs: { description: { story: '拖動時金額跟著變，放開才重新篩選商品，件數那時才更新。按方向鍵每次調整 100 元，立即篩選。' } } },
  render: () => {
    const [price, setPrice] = React.useState([3000])
    const [applied, setApplied] = React.useState([3000])
    const matches = PRODUCT_PRICES.filter((p) => p <= applied[0]!).length
    return (
      <div className="max-w-[360px] flex flex-col gap-[var(--layout-space-tight)]">
        <Field>
          <FieldLabel>價格上限</FieldLabel>
          <Slider
            value={price}
            onValueChange={setPrice}
            onValueCommit={setApplied}
            min={0}
            max={10000}
            step={100}
          />
          <FieldDescription>NT${price[0]?.toLocaleString('zh-TW')} 以下</FieldDescription>
        </Field>
        <p className="text-body text-foreground">符合 {matches} 件商品</p>
      </div>
    )
  },
}
