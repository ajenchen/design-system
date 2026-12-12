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
    docs: { description: { component: '在連續範圍內以拖曳方式調整單一數值，並提供鍵盤操作。適合音量、強度或大致偏好等即時回饋情境；需要精確輸入時搭配 NumberInput。' } },
  },
}
export default meta

type Story = StoryObj<typeof Slider>


// @story-history: Default / Range retired 2026-05-17 per audit Dim 24 —
//   anatomy.stories.tsx Overview(含 Anatomy + Range mode 子段)已 cover baseline + range showcase。
//   展示層保留 typical 情境(SizeAlignment / MinMaxStep / Disabled 等),避免跟 anatomy 重複。

// ── Sizes(容器對齊)───────────────────────────────────────────────────

// Slider 與 NumberInput 綁同一個值(稽核 M053):拖 Slider 數字跟著變,改數字 Slider 跟著動
function SyncedVolume({ size }: { size: 'sm' | 'md' | 'lg' }) {
  const [volume, setVolume] = React.useState(40)
  return (
    // @layout-space-magic-ok: Slider ↔ 同步的 NumberInput = 同一個值的兩個橫排輸入,規則 5「緊密相關」gap 8px(layoutSpace.spec.md:246 規則 5)
    <div className="flex flex-1 min-w-0 items-center gap-2">
      <Slider size={size} value={[volume]} onValueChange={(v) => setVolume(v[0] ?? 0)} className="flex-1" />
      <NumberInput size={size} value={volume} onChange={(n) => setVolume(Math.min(100, Math.max(0, n ?? 0)))} aria-label="音量數值" width={80} className="shrink-0" />
    </div>
  )
}

export const SizeAlignment: Story = {
  name: '容器尺寸對齊',
  render: () => (
    <div className="w-[420px] flex flex-col gap-[var(--layout-space-tight)]">
      <p className="text-caption text-fg-secondary max-w-[480px]">
        三個 size 下 track 厚度與 thumb 直徑一致——只有容器外高跟著
        <code>--field-height-*</code> 變。這讓 Slider 能在同一列跟 NumberInput 等 field
        控件並排、field-height 完美對齊,同時保持自己的視覺身分不變。
      </p>
      {/* 三個尺寸示範並列 = loose;說明 → 示範群 = tight */}
      <div className="flex flex-col gap-[var(--layout-space-loose)]">
        {(['sm', 'md', 'lg'] as const).map(size => (
          <div key={size} className="flex flex-col gap-[var(--layout-space-tight)]">
            <div className="text-caption text-fg-muted">size = {size}</div>
            {/* 標籤 ↔ 控件 消費 Field 水平模式(slider.spec.md「跟 Field 整合」:在 Field 裡不寫 size 就跟著 Field 的 size 走;這裡兩個控件另外明寫的 size 與 Field 相同,prop 優先、結果一樣)。 */}
            <Field orientation="horizontal" size={size}>
              <FieldLabel>音量</FieldLabel>
              <SyncedVolume size={size} />
            </Field>
          </div>
        ))}
      </div>
    </div>
  ),
}

// ── Min / Max / Step ─────────────────────────────────────────────────────

export const MinMaxStep: Story = {
  name: '最小 / 最大 / 步階',
  render: () => {
    const [quality, setQuality] = React.useState([80])
    return (
      <div className="w-[360px] flex flex-col gap-[var(--layout-space-tight)]">
        <p className="text-caption text-fg-secondary">
          匯出圖片品質——限制在 10–100% 之間,每次以 5% 為一階(min / max / step)
        </p>
        {/* 標籤 / 顯示值消費 Field(slider.spec.md「跟 Field 整合」+「搭配顯示值」) */}
        <Field>
          <FieldLabel>匯出圖片品質</FieldLabel>
          <Slider
            value={quality}
            onValueChange={setQuality}
            min={10}
            max={100}
            step={5}
          />
          <FieldDescription>目前 {quality[0]}%</FieldDescription>
        </Field>
      </div>
    )
  },
}

// @story-history: Disabled retired 2026-05-17 per audit Dim 24 —
//   anatomy.stories.tsx StateBehavior 已 cover disabled state(單值 + 範圍)。展示層保留 SizeAlignment + MinMaxStep + OnCommit。
//   2026-06-11:刪除 zombie export `Disabled_REMOVED`,對齊 DS-wide comment-only 退役慣例(deep-audit dim25)。

// ── With live value commit ──────────────────────────────────────────────

export const OnCommit: Story = {
  name: '提交數值回呼',
  render: () => {
    const [preview, setPreview] = React.useState([3000])
    const [applied, setApplied] = React.useState([3000])
    return (
      <div className="w-[360px] flex flex-col gap-[var(--layout-space-tight)]">
        <p className="text-caption text-fg-secondary">
          價格上限篩選——拖曳時即時預覽,放開才送出查詢(適合昂貴操作如 API
          query、重新載入結果)
        </p>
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
          <span className="text-fg-secondary">即時預覽:${preview[0]}</span>
          <span className="text-foreground font-medium">已套用查詢:${applied[0]}</span>
        </div>
      </div>
    )
  },
}
