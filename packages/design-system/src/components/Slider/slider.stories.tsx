// @story-history: hasSizes 由 anatomy.stories.tsx SizeMatrix auto-compile owns size showcase(2026-05-15 F-migration)。
import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Slider } from './slider'
import { NumberInput } from '@/design-system/components/NumberInput/number-input'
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


// @story-history: Default / Range retired 2026-05-17 per audit Dim 24 —
//   anatomy.stories.tsx Overview(含 Anatomy + Range mode 子段)已 cover baseline + range showcase。
//   展示層保留 typical 情境(SizeAlignment / MinMaxStep / Disabled 等),避免跟 anatomy 重複。

// ── Sizes(容器對齊)───────────────────────────────────────────────────

// Slider 與 NumberInput 綁同一個值(稽核 M053):拖 Slider 數字跟著變,改數字 Slider 跟著動
function SyncedVolume() {
  const [volume, setVolume] = React.useState(40)
  return (
    // @layout-space-magic-ok: Slider ↔ 同步的 NumberInput = 同一個值的兩個橫排輸入,規則 5「緊密相關」gap 8px(layoutSpace.spec.md:246 規則 5)
    <div className="flex flex-1 min-w-0 items-center gap-2">
      <Slider value={[volume]} onValueChange={(v) => setVolume(v[0] ?? 0)} className="flex-1" />
      <NumberInput value={volume} onChange={(n) => setVolume(Math.min(100, Math.max(0, n ?? 0)))} aria-label="音量數值" width={80} className="shrink-0" />
    </div>
  )
}

export const SizeAlignment: Story = {
  name: '拖曳或輸入音量',
  parameters: { docs: { description: { story: '先拖動滑桿，再輸入 43。兩種操作共用同一個音量，範圍為 0 到 100。' } } },
  render: () => (
    <Field orientation="horizontal" size="md" className="max-w-[420px]">
      <FieldLabel>音量</FieldLabel>
      <SyncedVolume />
    </Field>
  ),
}

// ── Min / Max / Step ─────────────────────────────────────────────────────

export const MinMaxStep: Story = {
  name: '設定圖片匯出品質',
  render: () => {
    const [quality, setQuality] = React.useState([80])
    return (
      <Field className="max-w-[360px]">
        <FieldLabel>匯出圖片品質</FieldLabel>
        <Slider value={quality} onValueChange={setQuality} min={10} max={100} step={5} />
        <FieldDescription>目前 {quality[0]}%，可選 10% 到 100%，每次調整 5 個百分點。</FieldDescription>
      </Field>
    )
  },
}

// @story-history: Disabled retired 2026-05-17 per audit Dim 24 —
//   anatomy.stories.tsx StateBehavior 已 cover disabled state(單值 + 範圍)。展示層保留 SizeAlignment + MinMaxStep + OnCommit。
//   2026-06-11:刪除 zombie export `Disabled_REMOVED`,對齊 DS-wide comment-only 退役慣例(deep-audit dim25)。

// ── With live value commit ──────────────────────────────────────────────

export const OnCommit: Story = {
  name: '放開把手後套用價格上限',
  parameters: { docs: { description: { story: '拖動時先預覽，放開才套用價格上限。改用方向鍵時，每次有效調整都會立即套用。' } } },
  render: () => {
    const [preview, setPreview] = React.useState([3000])
    const [applied, setApplied] = React.useState([3000])
    return (
      <div className="max-w-[360px] flex flex-col gap-[var(--layout-space-tight)]">
        <Field>
          <FieldLabel>價格上限</FieldLabel>
          <Slider
            value={preview}
            onValueChange={setPreview}
            onValueCommit={setApplied}
            min={0}
            max={10000}
            step={100}
          />
        </Field>
        {/* @layout-space-magic-ok: 兩行讀數(即時預覽 / 已套用查詢)同一文字塊 4px —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(ec7466f5 同值) */}
        <div className="flex flex-col gap-1 text-caption">
          <span className="text-fg-secondary">預覽 NT${preview[0]?.toLocaleString('zh-TW')}</span>
          <span className="text-foreground font-medium">已套用 NT${applied[0]?.toLocaleString('zh-TW')}</span>
        </div>
      </div>
    )
  },
}
