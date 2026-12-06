/**
 * @internal — DS 內部共用(Tooltip、HoverCard 兩個 Radix 包裝處),不從 root 出口轉出(gen-design-system-barrel 模組層 @internal 排除)。
 */

import type * as React from 'react'

// ═══════════════════════════════════════════════════════════════════════════
// 觸控也走滑過 —— Radix 滑過型浮層的觸控略過,在 DS 包裝處拿掉(2026-12-04,BL-006)
// ═══════════════════════════════════════════════════════════════════════════
//
// user 原話(2026-09-26):「反而可能會考慮是否全面讓手機也有hover事件，然後整個行為都跟desktop web一樣，沒有任何客製。」;
// (2026-11-14):「我以為只是移除禁止這個行為而已」。樣式那一半在 styles/base.css `@custom-variant hover`。
//
// 禁止在哪:Radix 的滑過型浮層讀到觸控指標就不理 ——
//   Tooltip 觸發點 onPointerMove 第一行 `if (event.pointerType === "touch") return;`(本 repo 鎖的 @radix-ui/react-tooltip 1.2.8 dist/index.mjs:185);
//   HoverCard 觸發點與內容的 onPointerEnter / onPointerLeave 都包 `excludeTouch`(@radix-ui/react-hover-card 1.1.15 dist/index.mjs:89-90、:120-121)。
// 做法:包裝處在 Radix 讀 `pointerType` 的那一次報成 'mouse' —— 觸控指標走跟滑鼠同一條路(開啟延遲、Provider 的略過延遲、離開的寬限區、
// 點擊 / 按下收起,全部照 Radix),不另寫觸控規則、不改任何計時;滑鼠 / 筆的事件一律原樣,桌機行為不變。
// 機制同 tooltip.tsx `hideFromRadixOpen`:Radix 的 handler = composeEventHandlers(包裝處的 handler, Radix 的判斷),包裝處先跑
// → 只讓緊接著那一次讀取看到 'mouse',讀完當場還原成 'touch';沒人讀(consumer 擋掉 / 日後 Radix 改寫)就在這次派送結束時還原。
//
// 拿掉之後觸控上看得到什麼(2026-12-04 Playwright 觸控模擬 hasTouch + isMobile 實測,M2):
// 點一下的事件序 = pointerdown → pointerup → pointerleave(touch)→ 相容的 mouseover / mousemove / mousedown / mouseup → click,
// 中間沒有 pointermove —— 等於桌機「滑上去馬上按下去」:Tooltip 不出(Radix 按下 / 點擊本來就收起提示),HoverCard 的開啟計時在抬手時取消。
// 按住(手指停在觸發點上超過開啟延遲)才是觸控的「停在上面」。真機上的手感由 user 看預覽驗收(BL-006 R94 三題)。
export function treatTouchAsHover(event: React.PointerEvent<Element>): void {
  if (event.pointerType !== 'touch') return
  let restored = false
  const restore = () => {
    if (restored) return
    restored = true
    Object.defineProperty(event, 'pointerType', { configurable: true, enumerable: true, writable: true, value: 'touch' })
  }
  Object.defineProperty(event, 'pointerType', {
    configurable: true,
    enumerable: true,
    get() {
      restore()
      return 'mouse'
    },
  })
  queueMicrotask(restore)
}
