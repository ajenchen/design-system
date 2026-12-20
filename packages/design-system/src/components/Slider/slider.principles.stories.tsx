// @benchmark-unverified-blanket: file-level retraction per M22 (d) — claims herein not individually URL-cited; treat as unverified visual/usage rumor unless retrofit per-claim. Hook escape preserved.
import React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Slider } from './slider'
import { Switch } from '@/design-system/components/Switch/switch'
import { SegmentedControl, SegmentedControlItem } from '@/design-system/components/SegmentedControl/segmented-control'
import { Field, FieldLabel, FieldDescription } from '@/design-system/components/Field/field'
import { ExampleCaption } from '@/design-system/stories-helpers/examples/example-captions'
import { TutorialPage, UsageSection, TutorialList, StoryLink, createTutorialRule } from '@/design-system/stories-helpers/examples/tutorial-page'

const meta: Meta = {
  title: 'Design System/Components/Slider/設計原則',
  parameters: { layout: 'padded' },
}
export default meta
type Story = StoryObj

const TutorialRule = createTutorialRule({ examples: true, examplesClassName: 'max-w-md' })

// ── UsageGuidance — 整合何時用 / 何時不用 / vs 近親(Polaris/Material/Ant 共識)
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
  name: '位置/長度是狀態,不是顏色',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="Disabled 用灰階 swap(不是 opacity)— 因為 state 載體是位置 / 長度"
        note="使用者看 disabled Slider 需要理解兩件事:thumb 在 track 哪個位置、range 填滿多長。這兩個資訊完全不依賴顏色——灰階 thumb 在灰階 track 上的位置跟 primary 版本一模一樣。失去藍色沒有資訊損失"
      >
        <div className="flex items-center">
          <div className="flex-1">
            <div className="text-caption text-fg-muted mb-[var(--layout-space-tight)]">Rest(primary)</div>
            <Slider defaultValue={[60]} aria-label="亮度" />
          </div>
        </div>
        <div className="flex items-center">
          <div className="flex-1">
            <div className="text-caption text-fg-muted mb-[var(--layout-space-tight)]">Disabled(灰階——位置/長度完全可辨)</div>
            <Slider defaultValue={[60]} disabled aria-label="亮度" />
          </div>
        </div>
        <ExampleCaption>↑ 灰階後 thumb 位置(60%)+ range 填滿長度(0-60%)仍然清楚。不需要保留藍色</ExampleCaption>
      </TutorialRule>

      <TutorialRule
        title="對照 Switch:必須用 opacity(顏色是主要 state 載體)"
        note="Switch 的 on/off 主要靠顏色(track bg-primary vs bg-border)承載——thumb 位移與 checked 勾號只是輔助訊號,單獨一顆、無左右對照時不易讀。若灰階 swap,disabled 的 ON 和 OFF track 同灰、主通道消失,使用者難以分辨。必須 opacity 保留顏色"
      >
        {/* 小標 w-24:w-16 裝不下「Disabled OFF」,小標折成兩行、開關落在兩行正中(比第一行中線低 7.8px,2026-10-27 全庫同族掃描);
            單行時 items-center = 對齊小標那一行的中線 */}
        <div className="flex items-center gap-[var(--layout-space-loose)]">
          {/* @layout-space-magic-ok: 狀態標籤 ↔ Switch 樣本 8px —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(ec7466f5 同值) */}
          <div className="flex items-center gap-2">
            <span className="text-caption text-fg-muted w-24">Rest ON</span>
            <Switch defaultChecked aria-label="啟用（開）" />
          </div>
          {/* @layout-space-magic-ok: 狀態標籤 ↔ Switch 樣本 8px —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(ec7466f5 同值) */}
          <div className="flex items-center gap-2">
            <span className="text-caption text-fg-muted w-24">Rest OFF</span>
            <Switch aria-label="啟用（關）" />
          </div>
        </div>
        <div className="flex items-center gap-[var(--layout-space-loose)]">
          {/* @layout-space-magic-ok: 狀態標籤 ↔ Switch 樣本 8px —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(ec7466f5 同值) */}
          <div className="flex items-center gap-2">
            <span className="text-caption text-fg-muted w-24">Disabled ON</span>
            <Switch defaultChecked disabled aria-label="啟用（停用、開）" />
          </div>
          {/* @layout-space-magic-ok: 狀態標籤 ↔ Switch 樣本 8px —— 規格沒寫這個值、不由 AI 補進規格(F-S7),沿用已發布值(ec7466f5 同值) */}
          <div className="flex items-center gap-2">
            <span className="text-caption text-fg-muted w-24">Disabled OFF</span>
            <Switch disabled aria-label="啟用（停用、關）" />
          </div>
        </div>
        <ExampleCaption>↑ Switch disabled 保留顏色(opacity),所以仍能分辨 ON/OFF</ExampleCaption>
      </TutorialRule>

      <TutorialRule
        title="判斷法:「什麼視覺載體承載 state?」"
        note="位置 / 形狀 → 灰階 swap(Slider/Checkbox/Button);純顏色 → opacity(Switch)。選錯讓使用者看不懂當前狀態"
      />
    </TutorialPage>
  ),
}

export const HoverUsesShadowRule: Story = {
  name: '滑過與拖曳的回饋',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="讓人看出正握住哪個把手"
        note="先將滑鼠移到把手上，再按住拖曳。注意把手的邊框顏色和陰影如何變化。白底和選取區間的填色維持不變。"
      >
        <Slider defaultValue={[50]} aria-label="音量" />
      </TutorialRule>
    </TutorialPage>
  ),
}

export const ThumbBindingRule: Story = {
  name: '辨認範圍的兩端',
  render: () => (
    <TutorialPage>
      <TutorialRule
        title="兩端靠近時仍要看得出上下限"
        note="把兩個把手往中間拖。白底讓把手和填色區間分開，靜止時同色的邊框則標出兩端。這裡保留 10 分的最小間距，避免兩端重疊。"
      >
        <Slider defaultValue={[30, 70]} minStepsBetweenThumbs={10} aria-label="分數範圍" />
      </TutorialRule>
    </TutorialPage>
  ),
}
