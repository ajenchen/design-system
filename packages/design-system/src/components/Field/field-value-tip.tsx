// @internal — DS-internal 單元(Input / TimePicker / DatePicker / PeoplePicker 的值放不下時滑過看全文);不隨 index.ts re-export 進 npm public surface。
import * as React from 'react'

import { Tooltip, TooltipTrigger, TooltipContent } from '@/design-system/components/Tooltip/tooltip'

// ── 消費的 SSOT ──
// - components/Tooltip(Tooltip / TooltipTrigger / TooltipContent):時機、讓位與讀屏照它
// - spec: patterns/element-anatomy/truncated-text.spec.md「消費者變異點」
// @story-baseline-allow: 只負責值放不下時的全文提示;Input、TimePicker 的範例沒有值放不下的那一種,畫面由 escape-and-focus-contract 的全文提示那幾列量(2026-12-27 新增,BL-1407;怎麼畫照 patterns/element-anatomy/truncated-text.spec.md)

export type TipHandlers = Record<string, ((event: React.SyntheticEvent) => void) | undefined>
const HOVER = ['onPointerMove', 'onPointerLeave', 'onPointerDown', 'onClickCapture'], FOCUS = ['onFocus', 'onBlur']
/** 觸發點自己的事件先跑,再轉給提示:寫在觸發點的 `{...props}` 之後。滑過的在外框、焦點的在裡面的輸入框時,`part` 各接一半。`except` = 裡面自己另有浮層的那一塊(頭像的名片):滑到它那裡,等著的取消、開著的收掉。按下走 `onClickCapture`:外框是 div,掛 `onClick` 讀屏會把它當成可以點的東西 */
export const relayTip = (own: object, handlers: React.MutableRefObject<TipHandlers>, part?: 'hover' | 'focus', except?: string): Record<string, (event: React.SyntheticEvent) => void> =>
  Object.fromEntries((part === 'hover' ? HOVER : part ? FOCUS : [...HOVER, ...FOCUS]).map((name) => [name, (event: React.SyntheticEvent) => {
    ;(own as TipHandlers)[name]?.(event)
    const tip = handlers.current, frame = event.currentTarget, target = event.target as Element, inside = frame.contains(target)
    if (name === 'onPointerMove') {
      // 滑到畫在 body 的東西上(頭像的名片、提示自己):離開了欄位,React 卻不送「離開」→ 等著的取消,不然停在名片裡提示才跳出來
      if (!inside) return tip.onPointerLeave?.(event)
      // 只認外框裡面的那一塊;外層(分頁面板、可捲動區)或外框自己也可能是停點
      const own = except && target.closest(except)
      if (own && own !== frame && frame.contains(own)) { tip.onPointerLeave?.(event); tip.onClick?.(event); return }
    }
    // 提示畫在 body,在元件樹裡卻是外框的子孫:按在提示上的事件也冒到這裡。那不是按欄位,轉了會把提示關掉、選不到提示裡的字。
    // 離開照轉:滑進提示再離開時起點是提示,不轉的話下次滑過就不出
    if (name === 'onPointerLeave' || inside) tip[name.replace('Capture', '')]?.(event)
  }]))

/** 不畫東西。Radix 交給觸發點的 ref 與事件,由這裡轉給 `anchor` */
const TipAnchor = /* @__PURE__ */ React.forwardRef<HTMLElement, { anchor: React.RefObject<HTMLElement | null>; handlers: React.MutableRefObject<TipHandlers> }>(({ anchor, handlers, ...tip }, ref) => {
  React.useImperativeHandle(ref, () => anchor.current!)
  // 只轉事件,不寫 `data-state`:觸發點可能同時是彈出面板、選單的,那個屬性是它們的
  React.useLayoutEffect(() => { handlers.current = tip })
  React.useLayoutEffect(() => () => { handlers.current = {} }, [handlers])
  return null
})

/**
 * 值放不下才出全文,觸發點(`anchor`)不包:包著的話每個欄位打開、每換一次值都多算一層提示(200 個輸入框改值 4 → 16 毫秒);
 * 要用時才包,又會讓欄位重掛,焦點與選取都掉(BL-1407)。放不下過才掛,之後一直留著,收起來時照樣淡出。
 */
export function ValueTip({ open, text, anchor, handlers }: { open: boolean; text: React.ReactNode; anchor: React.RefObject<HTMLElement | null>; handlers: React.MutableRefObject<TipHandlers> }) {
  // 掛上那一次先壓住,下一次才放開:提示照這個認出自己是「截斷才出」的,外層已經有提示時讓位(tooltip.tsx `yields`)
  const [mounted, setMounted] = React.useState(false), [ready, setReady] = React.useState(false)
  if (open && !mounted) setMounted(true)
  React.useLayoutEffect(() => { if (mounted) setReady(true) }, [mounted])
  return mounted ? (
    <Tooltip open={ready && open ? undefined : false}>
      <TooltipTrigger asChild><TipAnchor anchor={anchor} handlers={handlers} /></TooltipTrigger>
      <TooltipContent>{text}</TooltipContent>
    </Tooltip>
  ) : null
}
