/**
 * @internal — DS 內部共用(Tooltip、HoverCard、DropdownMenu 三個 Radix 包裝處;ContextMenu 用 DS DropdownMenu,一起涵蓋),不從 root 出口轉出(gen-design-system-barrel 模組層 @internal 排除)。
 */

import type * as React from 'react'

// ═══════════════════════════════════════════════════════════════════════════
// 觸控也走滑過 —— Radix 滑過型浮層的觸控略過,在 DS 包裝處拿掉(2026-12-04,BL-006)
// ═══════════════════════════════════════════════════════════════════════════
//
// user 原話(2026-09-26):「反而可能會考慮是否全面讓手機也有hover事件，然後整個行為都跟desktop web一樣，沒有任何客製。」;
// (2026-11-14):「我以為只是移除禁止這個行為而已」。樣式那一半在 styles/base.css `@custom-variant hover`。
//
// 禁止在哪:Radix 的滑過型元件讀到觸控指標就不理(版本照 package-lock.json;行號會隨升版漂,清單與數量由
// scripts/tests/test-hover-revealed-affordances.mjs 第 (4) 條逐套件數,升版多了 / 少了一處就紅)——
//   Tooltip 觸發點 onPointerMove 第一行 `if (event.pointerType === "touch") return;`(@radix-ui/react-tooltip 1.4.4 dist/index.mjs:192);
//   HoverCard 觸發點與內容的 onPointerEnter / onPointerLeave 都包 `excludeTouch`(@radix-ui/react-hover-card 1.2.4 dist/index.mjs:233 的定義);
//   選單(DropdownMenu / 右鍵選單共用的 @radix-ui/react-menu 2.2.4)的 `whenMouse`(dist/index.mjs:866-867 只放行 mouse):
//   內容的 onPointerMove(記指標往哪邊走,給子選單的寬限區)、項目的 onPointerMove(反白 + 聚焦)/ onPointerLeave(取消反白)、
//   子選單觸發項的 onPointerMove(停 100ms 打開子選單)/ onPointerLeave(寬限區)—— 2026-12-20 BL-006 通盤盤點時補上,
//   2026-12-04 第一版只盤到 Tooltip / HoverCard(待辦 BL-006 parts R94 的 user 原話「那每個元件都像這樣擋掉觸控，那加那一行的意義何在？」「為何不能通盤解決root cause就好」)。
// 做法:包裝處在 Radix 讀 `pointerType` 的那一次報成 'mouse' —— 觸控指標走跟滑鼠同一條路(開啟延遲、Provider 的略過延遲、離開的寬限區、
// 點擊 / 按下收起,全部照 Radix),不另寫觸控規則、不改任何計時;滑鼠 / 筆的事件一律原樣,桌機行為不變。
// 機制 = 下方 `readOnceAs`(radix-open-guard.ts `hideFromRadixOpen` 也用它):Radix 的 handler = composeEventHandlers(包裝處的 handler, Radix 的判斷),包裝處先跑
// → 只讓緊接著那一次讀取看到 'mouse',讀完當場還原成 'touch';沒人讀(consumer 擋掉 / 日後 Radix 改寫)就在這次派送結束時還原。
// **疊在同一顆事件上**(2026-12-20):同一次派送裡兩個包裝處各自補一次 —— 選單項外面包著停用原因的 Tooltip(dropdown-menu-disabled-reason.tsx
// useDisabledItem 的 explain;Slot 合併時項目自己的 handler 先跑、提示的後跑,接著才是選單的 whenMouse)—— 第二次不能自己去讀 `pointerType`
//(會把第一次補的那次讀走,兩個 Radix 都讀到 'touch'),改成「多留一次」:幾個包裝處補,就讓接下來幾次讀取看到 'mouse',讀完最後一次當場還原。
//
// 拿掉之後觸控上看得到什麼(2026-12-04 Playwright 觸控模擬 hasTouch + isMobile 實測,M2):
// 點一下的事件序 = pointerdown → pointerup → pointerleave(touch)→ 相容的 mouseover / mousemove / mousedown / mouseup → click,
// 中間沒有 pointermove —— 等於桌機「滑上去馬上按下去」:Tooltip 不出(Radix 按下 / 點擊本來就收起提示),HoverCard 的開啟計時在抬手時取消。
// 按住(手指停在觸發點上超過開啟延遲)才是觸控的「停在上面」。真機上的手感由 user 看預覽驗收(BL-006 R94 三題)。

/** 每顆事件、每個欄位還要給幾次改過的值;換回原值就清掉 */
const pending = new WeakMap<object, Map<PropertyKey, number>>()

/**
 * @internal — Radix 的 handler 接在 DS 包裝處的後面跑(composeEventHandlers),讀事件上的一個欄位決定要不要動作:讓緊接著的那一次讀取看到別的值,
 * 讀完當場換回原值;沒人讀,這一次派送結束時換回。這裡用在 `pointerType`,`radix-open-guard.ts` `hideFromRadixOpen` 用在 `defaultPrevented`。
 * 同一顆事件同一個欄位再呼叫一次 = 多給一次:幾個包裝處補,接下來幾次讀取就看到幾次。
 */
export function readOnceAs<T extends object, K extends keyof T>(event: T, key: K, value: T[K]): void {
  const reads = pending.get(event) ?? new Map<PropertyKey, number>()
  pending.set(event, reads)
  const left = reads.get(key)
  reads.set(key, (left ?? 0) + 1)
  if (left) return
  const original = event[key]
  const define = (now: PropertyDescriptor) => Object.defineProperty(event, key, { configurable: true, enumerable: true, ...now })
  const restore = () => { if (reads.delete(key)) define({ writable: true, value: original }) }
  define({ get() {
    const next = reads.get(key)! - 1
    if (next) reads.set(key, next)
    else restore()
    return value
  } })
  queueMicrotask(restore)
}

export function treatTouchAsHover(event: React.PointerEvent<Element>): void {
  // 前一個包裝處補過、還沒讀完 → 直接再補一次,不讀 `pointerType`(讀了就把它補的那一次用掉)
  if (pending.get(event)?.has('pointerType') || event.pointerType === 'touch') readOnceAs(event, 'pointerType', 'mouse')
}
