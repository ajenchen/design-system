/**
 * @internal 時間面板底的「此刻」(TimePicker、DatePicker 單日與區間共用一顆),不進 index。
 * 現在不可選時停用,Tooltip 說明原因(`../DatePicker/date-picker.spec.md`「不可選日期」、`./time-picker.spec.md`「驗證時機」)。
 * 停用走 Button `aria-disabled`(不是原生 disabled):保留指標事件與 Tab 停靠,Tooltip 才出得來;不接 onClick = 按了不做事
 * (tooltip.spec.md「觸發點是停用的控件」)。
 *
 * ── 消費的 SSOT ──
 * - 鈕: `../Button/button.tsx`(size 固定 sm;單日面板 `text`、時間面板與區間 `tertiary` 由呼叫端傳);靠左 = `mr-auto`,與「確定」分在底列兩端
 * - 原因提示: `../Tooltip/tooltip.tsx`;字由呼叫端照 `lib/i18n` 解好再傳(`now` / `nowDisabledReason`),本檔不寫字面
 *
 * @story-baseline: packages/design-system/src/components/DatePicker/date-picker.stories.tsx#NowUnavailable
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
