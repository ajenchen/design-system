// @internal — DS-internal 單元(Input / TimePicker / DatePicker / PeoplePicker 的值放不下時滑過看全文);不隨 index.ts re-export 進 npm public surface。
import * as React from 'react'
import { useLayoutEffect } from '@/design-system/hooks/effects'

import { Tooltip, TooltipTrigger, TooltipContent } from '@/design-system/components/Tooltip/tooltip'
import { frameSideOffset } from '@/design-system/tokens/elevation/overlay-geometry'
import { flushSoon } from '@/design-system/lib/flush-soon'
import { clippedTextInside, useFieldFocusTruncated } from '@/design-system/hooks/use-truncated'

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
    // 沒碰過的欄位由程式放上焦點(按 Enter 之後 `focus()`):這一下跑完,量好的提示才掛上 → 掛上再補送、當場畫完(`flushSoon`)。按 Tab 的,瀏覽器在捕獲與冒泡之間就讓它掛好了
    if (name === 'onFocus' && !tip.onFocus) flushSoon(() => { if (frame.contains(document.activeElement)) handlers.current.onFocus?.(Object.create(event, { currentTarget: { value: frame } })) })
    // 提示畫在 body,在元件樹裡卻是外框的子孫:按在提示上的事件也冒到這裡。那不是按欄位,轉了會把提示關掉、選不到提示裡的字。
    // 離開照轉:滑進提示再離開時起點是提示,不轉的話下次滑過就不出
    if (name === 'onPointerLeave' || inside) tip[name.replace('Capture', '')]?.(event)
  }]))

/** 不畫東西。Radix 交給觸發點的 ref 與事件,由這裡轉給 `anchor` */
const TipAnchor = /* @__PURE__ */ React.forwardRef<HTMLElement, { anchor: React.RefObject<HTMLElement | null>; handlers: React.MutableRefObject<TipHandlers> }>(({ anchor, handlers, ...tip }, ref) => {
  React.useImperativeHandle(ref, () => anchor.current!)
  // 只轉事件,不寫 `data-state`:觸發點可能同時是彈出面板、選單的,那個屬性是它們的
  useLayoutEffect(() => { handlers.current = tip })
  useLayoutEffect(() => () => { handlers.current = {} }, [handlers])
  return null
})

/**
 * 值放不下才出全文,觸發點(`anchor`)不包:包著的話每個欄位打開、每換一次值都多算一層提示(200 個輸入框改值 4 → 16 毫秒);
 * 要用時才包,又會讓欄位重掛,焦點與選取都掉(BL-1407)。放不下過才掛,之後一直留著,收起來時照樣淡出。
 */
export function ValueTip({ open, text, anchor, handlers }: { open: boolean; text: React.ReactNode; anchor: React.RefObject<HTMLElement | null>; handlers: React.MutableRefObject<TipHandlers> }) {
  // 掛上那一次先壓住,下一次才放開:提示照這個認出自己是「截斷才出」的,外層已經有提示時讓位(tooltip.tsx `yields`)
  const [mounted, setMounted] = React.useState(false), [ready, setReady] = React.useState(false), [inset, setInset] = React.useState(0)
  // 觸發點比外框矮(日期區間兩端的按鈕):照樣離外框 8px。提示畫出來的當下才量,還沒畫到螢幕就補好
  const fromFrame = React.useCallback((tip: HTMLElement | null) => {
    const frame = tip && anchor.current?.closest('[data-field-mode]')
    if (frame) setInset(anchor.current!.getBoundingClientRect().top - frame.getBoundingClientRect().top)
  }, [anchor])
  if (open && !mounted) setMounted(true)
  useLayoutEffect(() => { if (mounted) setReady(true) }, [mounted])
  return mounted ? (
    <Tooltip open={ready && open ? undefined : false}>
      <TooltipTrigger asChild><TipAnchor anchor={anchor} handlers={handlers} /></TooltipTrigger>
      <TooltipContent ref={fromFrame} sideOffset={frameSideOffset(inset)}>{text}</TooltipContent>
    </Tooltip>
  ) : null
}

/** 被截斷的那段字。畫的字可以跟選項的名稱不同(畫全名、名稱是代號),所以讀畫面上的;讀不到才用 `fallback`。開著時那一格換了字、換了另給的全文、或寬變了截斷的段落不同,都跟著換 */
function ClippedText({ slot, fallback }: { slot: React.RefObject<HTMLElement | null>; fallback: string }) {
  const read = React.useCallback(() => clippedTextInside(slot.current) ?? fallback, [slot, fallback])
  const [text, setText] = React.useState(read)
  useLayoutEffect(() => {
    const reread = () => setText(read())
    reread()
    const redrawn = new MutationObserver(reread), resized = new ResizeObserver(reread)
    if (slot.current) {
      redrawn.observe(slot.current, { childList: true, characterData: true, subtree: true, attributeFilter: ['data-full-text'] })
      resized.observe(slot.current)
    }
    return () => { redrawn.disconnect(); resized.disconnect() }
  }, [slot, read])
  return <>{text}</>
}

/**
 * 值由別人畫(單選的標籤、頭像 + 名字、產品自己的 `selectedItemRenderer`)的有框欄位:滑過任何一處、鍵盤停上去,都由整個欄位出全文,離外框 8px(truncated-text.spec.md「消費者變異點」)。
 * `slot` 給放值的那一格:裡面的 `TruncatedText`、`Tag` 認得它,不另外出、不多一個 Tab 停點;出的字是被截斷的那一段。滑到裡面自己另有浮層的(頭像的名片、清除 ×),由那一個出。`text` = 值的名稱,null = 這時不歸它。
 */
export function useRenderedValueTip<S extends HTMLElement>(text: string | null, closed = false) {
  const frame = React.useRef<HTMLDivElement>(null), handlers = React.useRef<TipHandlers>({}), on = text != null
  const { ref, focusProps, isTruncated } = useFieldFocusTruncated<S>(on, [closed, text])
  return {
    frame, slot: { ref, 'data-value-by-field': on ? '' : undefined },
    frameProps: (own: object) => (on ? { ...focusProps, ...relayTip(own, handlers, undefined, 'button, [tabindex="0"]') } : undefined),
    tip: on && <ValueTip open={isTruncated && !closed} text={<ClippedText slot={ref} fallback={text} />} anchor={frame} handlers={handlers} />,
  }
}
