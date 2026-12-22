/**
 * @internal 時間面板底的「此刻」(TimePicker、DatePicker 單日與區間共用一顆),不進 index。
 * 現在不可選時停用,Tooltip 說明原因(`../DatePicker/date-picker.spec.md`「不可選日期」、`./time-picker.spec.md`「驗證時機」)。
 * 停用走 Button `aria-disabled`(不是原生 disabled):保留指標事件與 Tab 停靠,Tooltip 才出得來;不接 onClick = 按了不做事
 * (tooltip.spec.md「觸發點是停用的控件」)。
 *
 * ── 消費的 SSOT ──
 * - Button(`aria-disabled` 的停用樣子)、Tooltip:兩個元件原樣用,本檔不自己畫
 * - 位置:面板底左側(`mr-auto`),跟右側的「確認」同一列(time-picker.spec.md「Spacing + 結構」)
 * @story-baseline: packages/design-system/src/components/TimePicker/time-picker.stories.tsx#MeetingSlot
 */
import { Button } from '@/design-system/components/Button/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/design-system/components/Tooltip/tooltip'

export function NowButton({ variant, unavailable, label, reason, onNow }: { variant: 'text' | 'tertiary'; unavailable: boolean; label: string; reason: string; onNow: () => void }) {
  if (!unavailable) return <Button variant={variant} size="sm" onClick={onNow} className="mr-auto">{label}</Button>
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button variant={variant} size="sm" aria-disabled="true" className="mr-auto">{label}</Button>
      </TooltipTrigger>
      <TooltipContent>{reason}</TooltipContent>
    </Tooltip>
  )
}
