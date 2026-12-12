/**
 * @internal
 * 「切換項目包在 Tooltip 裡,選中記號仍是切換項目自己的」的唯一實作(2026-12-01,BL-146 規格核對必修 1)。
 *
 * 不變式:ToggleGroup 項目的 `data-state` 只有一個寫入者 = Radix Toggle(`on` / `off`),DS 的選中樣式
 * (`data-[state=on]:…`)與「選到就露出來」(useRevealSelected)都認它。
 * 根因:`<TooltipTrigger asChild>` 經 Slot 把 Tooltip 自己的 `data-state`(`closed` / `delayed-open` / `instant-open`)合併進子元素的
 * props;Radix Toggle 把收到的 props 展開在自己的 `data-state` **之後** → 選中記號被提示的狀態蓋掉,選中與未選同色。
 * (觸發鈕本身的 `data-state` 由觸發鈕展開在後面的情形,DS 的解法是把 TooltipTrigger 放最內側 —— `../components/DatePicker/date-picker.tsx`;
 * Toggle 是展開在前,放哪一側都會被蓋,所以在這一層把注入的那一份丟掉。Button 的 `pressed` 另以 `aria-pressed` 鏡像樣式兜底,`../components/Button/button.tsx`。)
 *
 * 消費者:`../components/Chip/chip.tsx`(長標籤截斷才開的 Tooltip,恆包)、`../components/SegmentedControl/segmented-control.tsx`(純圖示款的 Tooltip)。
 * 閘:`scripts/gates/browser/agent-message-overflow-invariant.mjs` E / F(filter Chip、SegmentedControl 純圖示款選中那顆 `data-state="on"` 且框 / 字 = primary)。
 */

import * as React from 'react'
import * as ToggleGroupPrimitive from '@radix-ui/react-toggle-group'

type ToggleGroupItemProps = React.ComponentPropsWithoutRef<typeof ToggleGroupPrimitive.Item>

/**
 * ToggleGroupPrimitive.Item,但外層 TooltipTrigger asChild 合併進來的 `data-state` 不寫到 `data-state`(選中記號只認 Toggle 自己那一份);
 * 提示自己的開關狀態改掛在 `data-tooltip-state`(closed / delayed-open / instant-open;沒包 Tooltip 時不出現),
 * 「這個觸發點的提示開著」照樣讀得到(閘 scripts/gates/browser/overlay-story-contract-invariant.mjs R26 認它)。
 */
export const ToggleGroupItemUnderTooltip = React.forwardRef<
  React.ElementRef<typeof ToggleGroupPrimitive.Item>,
  ToggleGroupItemProps
>((props, ref) => {
  const { 'data-state': tooltipState, ...itemProps } = props as ToggleGroupItemProps & { 'data-state'?: string }
  return <ToggleGroupPrimitive.Item ref={ref} {...itemProps} data-tooltip-state={tooltipState} />
})
ToggleGroupItemUnderTooltip.displayName = 'ToggleGroupItemUnderTooltip'
