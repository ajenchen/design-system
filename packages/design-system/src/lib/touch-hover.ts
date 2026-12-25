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
// 機制同 radix-open-guard.ts `hideFromRadixOpen`:Radix 的 handler = composeEventHandlers(包裝處的 handler, Radix 的判斷),包裝處先跑
// → 只讓緊接著那一次讀取看到 'mouse',讀完當場還原成 'touch';沒人讀(consumer 擋掉 / 日後 Radix 改寫)就在這次派送結束時還原。
// **疊在同一顆事件上**(2026-12-20):同一次派送裡兩個包裝處各自補一次 —— 選單項外面包著停用原因的 Tooltip(dropdown-menu-disabled-reason.tsx
// withDisabledReason;Slot 合併時項目自己的 handler 先跑、提示的後跑,接著才是選單的 whenMouse)—— 第二次不能自己去讀 `pointerType`
//(會把第一次補的那次讀走,兩個 Radix 都讀到 'touch'),改成「多留一次」:幾個包裝處補,就讓接下來幾次讀取看到 'mouse',讀完最後一次當場還原。
//
// 拿掉之後觸控上看得到什麼(2026-12-04 Playwright 觸控模擬 hasTouch + isMobile 實測,M2):
// 點一下的事件序 = pointerdown → pointerup → pointerleave(touch)→ 相容的 mouseover / mousemove / mousedown / mouseup → click,
// 中間沒有 pointermove —— 等於桌機「滑上去馬上按下去」:Tooltip 不出(Radix 按下 / 點擊本來就收起提示),HoverCard 的開啟計時在抬手時取消。
// 按住(手指停在觸發點上超過開啟延遲)才是觸控的「停在上面」。真機上的手感由 user 看預覽驗收(BL-006 R94 三題)。
/** 這一顆事件還留著幾次「讀到 mouse」(只在補過、還沒還原時有;key = 事件物件本身) */
const pendingReads = new WeakMap<object, { left: number }>()

export function treatTouchAsHover(event: React.PointerEvent<Element>): void {
  const pending = pendingReads.get(event)
  if (pending) {
    pending.left += 1
    return
  }
  if (event.pointerType !== 'touch') return
  const state = { left: 1 }
  pendingReads.set(event, state)
  let restored = false
  const restore = () => {
    if (restored) return
    restored = true
    pendingReads.delete(event)
    Object.defineProperty(event, 'pointerType', { configurable: true, enumerable: true, writable: true, value: 'touch' })
  }
  Object.defineProperty(event, 'pointerType', {
    configurable: true,
    enumerable: true,
    get() {
      state.left -= 1
      if (state.left <= 0) restore()
      return 'mouse'
    },
  })
  queueMicrotask(restore)
}
