import React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Slider } from './slider'
import { Switch } from '@/design-system/components/Switch/switch'
import { SegmentedControl, SegmentedControlItem } from '@/design-system/components/SegmentedControl/segmented-control'
import { Field, FieldLabel, FieldDescription } from '@/design-system/components/Field/field'
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/Slider/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

const TutorialRule = createTutorialRule({ examples: true, examplesClassName: 'max-w-md' })

// ── UsageGuidance — 整合何時用 / 何時不用 / vs 近親
// 合併自舊 WhenToUse / WhenNotToUse(2026-04-26 v3 canonical)

export const UsageGuidance: Story = {
  name: '使用指引',
  render: () => {
    const [price, setPrice] = React.useState([500, 3500])
    return (
      <TutorialPage>
        <UsageSection kind="when">
          <TutorialRule
            title="用兩個把手調整預算範圍"
            note="選取價格區間時，兩個把手分別代表最低價與最高價。想縮小範圍，只要把兩端往內移。"
          >
            <Field>
              <FieldLabel>價格範圍</FieldLabel>
              <Slider value={price} onValueChange={setPrice} min={0} max={10000} step={100} aria-label="價格範圍" />
              <FieldDescription>NT${price[0]?.toLocaleString('zh-TW')} 至 NT${price[1]?.toLocaleString('zh-TW')}</FieldDescription>
            </Field>
          </TutorialRule>
          <TutorialList>
            <li>音量、亮度等可邊調邊確認效果的設定，用一個把手即可。</li>
            <li>每次變更都要重新查詢時，先顯示預覽，等<StoryLink kind="Design System/Components/Slider/展示" name="放開把手後套用價格上限">放開把手再套用</StoryLink>。</li>
          </TutorialList>
        </UsageSection>
        <UsageSection kind="whenNot">
          <TutorialRule title="少量選項直接攤開" note="只有小、中、大三種字級時，用 SegmentedControl 或 RadioGroup，讓每個選項都能直接點選。">
            <SegmentedControl defaultValue="md" aria-label="字級">
              <SegmentedControlItem value="sm">小</SegmentedControlItem>
              <SegmentedControlItem value="md">中</SegmentedControlItem>
              <SegmentedControlItem value="lg">大</SegmentedControlItem>
            </SegmentedControl>
          </TutorialRule>
        </UsageSection>
        <UsageSection kind="siblings">
          <TutorialList>
            <li>填寫採購數量時用 NumberInput。也可以<StoryLink kind="Design System/Components/Slider/展示" name="拖曳或輸入音量">搭配滑桿</StoryLink>先粗調，再輸入精確數字。</li>
            <li>開啟或關閉功能用 Switch，從一到五星給分用 Rating。</li>
          </TutorialList>
        </UsageSection>
      </TutorialPage>
    )
  },
}

export const PositionAsStateRule: Story = {
  name: '停用後如何辨認目前的值',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="滑桿靠位置表示數值"
        note="兩個亮度設定都從 60% 開始。停用後顏色變灰，仍能從把手位置和填色長度看出亮度。"
      >
        <div className="flex items-center">
          <div className="flex-1">
            <div className="text-caption text-fg-muted mb-[var(--layout-space-tight)]">可調整</div>
            <Slider defaultValue={[60]} aria-label="亮度" />
          </div>
        </div>
        <div className="flex items-center">
          <div className="flex-1">
            <div className="text-caption text-fg-muted mb-[var(--layout-space-tight)]">已停用</div>
            <Slider defaultValue={[60]} disabled aria-label="亮度" />
          </div>
        </div>
      </TutorialRule>

      <TutorialRule
        title="開關用顏色強調開啟或關閉"
        note="停用時整個開關變淡，保留原色、圓鈕位置和勾號。對照下排的兩個開關，看看哪一個原本是開的。"
      >
        <div className="flex items-center gap-[var(--layout-space-loose)]">
          {/* @layout-space-magic-ok: 狀態標籤 ↔ Switch 樣本 8px —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(ec7466f5 同值) */}
          <div className="flex items-center gap-2">
            <span className="text-caption text-fg-muted w-24">開啟</span>
            <Switch defaultChecked aria-label="啟用（開）" />
          </div>
          {/* @layout-space-magic-ok: 狀態標籤 ↔ Switch 樣本 8px —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(ec7466f5 同值) */}
          <div className="flex items-center gap-2">
            <span className="text-caption text-fg-muted w-24">關閉</span>
            <Switch aria-label="啟用（關）" />
          </div>
        </div>
        <div className="flex items-center gap-[var(--layout-space-loose)]">
          {/* @layout-space-magic-ok: 狀態標籤 ↔ Switch 樣本 8px —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(ec7466f5 同值) */}
          <div className="flex items-center gap-2">
            <span className="text-caption text-fg-muted w-24">停用前開啟</span>
            <Switch defaultChecked disabled aria-label="啟用（停用、開）" />
          </div>
          {/* @layout-space-magic-ok: 狀態標籤 ↔ Switch 樣本 8px —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(ec7466f5 同值) */}
          <div className="flex items-center gap-2">
            <span className="text-caption text-fg-muted w-24">停用前關閉</span>
            <Switch disabled aria-label="啟用（停用、關）" />
          </div>
        </div>
      </TutorialRule>
    </TutorialPage>
  ),
}

export const HoverUsesShadowRule: Story = {
  name: '滑過與拖曳的回饋',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="讓人看出正握住哪個把手"
        note={<>滑鼠移到把手上時，只強調即將移動的一端，保留整段填色。試著<StoryLink kind="Design System/Components/Slider/設計規格" name="區間填色與把手邊框">輪流滑過兩端</StoryLink>，再<StoryLink kind="Design System/Components/Slider/設計規格" name="狀態行為">按住拖曳</StoryLink>比較陰影。</>}
      />
    </TutorialPage>
  ),
}

export const ThumbBindingRule: Story = {
  name: '辨認範圍的兩端',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="兩端靠近時仍要看得出上下限"
        note="把兩個把手往中間拖。把手底色讓它和填色區間分開，靜止時同色的邊框則標出兩端。這裡保留 10 分的最小間距，避免兩端重疊。"
      >
        <Slider defaultValue={[30, 70]} minStepsBetweenThumbs={10} aria-label="分數範圍" />
      </TutorialRule>
    </TutorialPage>
  ),
}
