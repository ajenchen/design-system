// Slider 展示與設計規格共用的示範小工具(`_` 前綴 = 示範用的私有 helper,不進 index;同 FileUpload/_file-upload-demo.tsx)。
// @story-baseline: packages/design-system/src/components/Slider/slider.stories.tsx#WithNumberInput
// ────────────────────────────── 消費的 SSOT ──────────────────────────────
// - 元件:./slider、@/design-system/components/NumberInput/number-input(尺寸跟外層 Field,兩個都不寫 size)
// - 間距:../../tokens/layoutSpace/layoutSpace.spec.md「規則 5:橫排 Input Gap」(緊密相關 = 固定 8)
import * as React from 'react'
import { Slider } from './slider'
import { NumberInput } from '@/design-system/components/NumberInput/number-input'

/** Slider 與 NumberInput 綁同一個值(稽核 M053):拖 Slider 數字跟著變,改數字 Slider 跟著動;兩個都不寫 size,跟著外層 Field 的 size */
export function SyncedVolume() {
  const [volume, setVolume] = React.useState(40)
  return (
    // @layout-space-magic-ok: Slider ↔ 同步的 NumberInput = 同一個值的兩個橫排輸入,規則 5「緊密相關」gap 8px(layoutSpace.spec.md「規則 5:橫排 Input Gap」);規格給的就是固定 8,沒有同值的間距 token
    <div className="flex flex-1 min-w-0 items-center gap-2">
      <Slider value={[volume]} onValueChange={(v) => setVolume(v[0] ?? 0)} className="flex-1" />
      <NumberInput value={volume} onChange={(n) => setVolume(Math.min(100, Math.max(0, n ?? 0)))} aria-label="音量數值" width={80} className="shrink-0" />
    </div>
  )
}
