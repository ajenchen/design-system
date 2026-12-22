import * as React from 'react'

import { cn } from '@/lib/utils'
import { Tooltip, TooltipTrigger, TooltipContent } from '@/design-system/components/Tooltip/tooltip'
import { useTruncated } from '@/design-system/hooks/use-truncated'

// ── 消費的 SSOT ──
// - hooks/use-truncated（useTruncated）：截斷偵測引擎 + isTruncated 狀態（本 primitive 的量測核心）
// - components/Tooltip（Tooltip/TooltipTrigger/TooltipContent）：截斷才顯示完整文字的補救 overlay
// - lib/utils（cn）：className 合併
// - spec: patterns/element-anatomy/truncated-text.spec.md（本 primitive「何時用/為什麼」）
// - governing: components/Tooltip/tooltip.principles.stories.tsx「沒被截斷就不該顯示 tooltip」→ 由 open 控制機械保證

// ── TruncatedText — 單行截斷 + 截斷才顯示 tooltip 的組合式 primitive ──────────────
// 消費 `useTruncated`(量測引擎 SSOT)+ 封裝「永遠 wrap Tooltip、以 `open` 控制可見」的正解結構。
// 收斂 Breadcrumb `TruncatedLabel` 與 DataTable `TruncateCell` 兩處同構的 truncate-span+tooltip presentation。
// Tag 因 trigger≠量測元素(整個 tag root vs 內層 text span)+ Canvas measure + 自訂 a11y,正當地
//   只消費 `useTruncated` hook、不走本 component(見 tag.tsx)。
//
// 「永遠 wrap + `open={isTruncated?undefined:false}`」而非「未截斷回裸 span、截斷才 wrap」:
//   後者切換 JSX 樹會讓 span unmount/remount → ref 換到新 DOM、useEffect[] 不重跑 → 觀察的 DOM 與
//   實際 DOM 對不上(Breadcrumb 2026-05-11 抓的 bug)。always-wrap 保 DOM 節點生命週期穩定;
//   `open={false}` 時 TooltipTrigger asChild 只把 handler/data-state 合併到同一 span(無多餘 DOM、
//   tooltip 靜默),與裸 span 視覺行為等價。

/** `TruncatedText` 的 props(公開,root 出口;2026-12-05 前標 @internal、只有子路徑)。 */
export interface TruncatedTextProps {
  children: React.ReactNode
  /** 附加到截斷 span 的 className(如 DataTable 的 text-align)。 */
  className?: string
  /**
   * Tooltip 顯示內容,預設 = `children`。當 `children` 為非字串 ReactNode(icon+text 等)、
   * 但已知完整文字時傳入(Breadcrumb 的 `fullText`)。
   */
  tooltip?: React.ReactNode
  /**
   * 怎麼排:`'inline'`(預設)= 跟同一行的字排在一起,寬 = 字寬、最寬到父層;`'block'` = 自己佔一整行寬。
   * 兩種都由這個 span 自己截斷、自己量:`'inline'` 是行內方塊,不是純行內 —— 純行內的盒子沒有自己的寬,
   * 截不了字、`clientWidth` / `scrollWidth` 恆為 0,放在外層已經截斷的欄位裡時提示永遠不開(BL-816)。
   */
  display?: 'block' | 'inline'
}

/** `display="inline"` 的盒子:行內方塊,寬 = 字寬、最寬到父層,跟同一行的字同一條基線 */
const INLINE_BOX = 'inline-block max-w-full overflow-x-clip overflow-y-visible'

/**
 * 單行截斷 + 截斷才顯示全文的組合 primitive(公開,root 出口,2026-12-05)。DS 內 Breadcrumb / DataTable / 浮層標題用它,
 * 產品自己的標題列(`action-bar.spec.md`「搜尋框 / 標題」)、DataTable 自訂 cell 的單行文字也直接用它,不要自己再寫一份「截斷才出提示」。
 * 截斷 span 本身就是提示的觸發點時用本元件;觸發點 ≠ 量測元素(如 Tag)才改用 `useTruncated` 自組。
 * 規則 `truncated-text.spec.md`;2026-12-05 前標 @internal、只經子路徑取用,而 0.1.0-beta.151 / 160 的規則已要求消費端用它(下游回報)。
 */
export function TruncatedText({ children, className, tooltip, display = 'inline' }: TruncatedTextProps) {
  const { ref, isTruncated } = useTruncated<HTMLSpanElement>()
  return (
    <Tooltip open={isTruncated ? undefined : false}>
      <TooltipTrigger asChild>
        {/* 行內那一種只裁左右、不裁上下(overflow-x: clip + overflow-y: visible):行內方塊上下也裁的話基線會改到盒底,跟同一行的字錯開、
            把那一行撐高(CSS 2 visudet「inline-block 的基線」)。父層是 flex 時它本來就是區塊子項,長相不變 */}
        <span ref={ref} className={cn('truncate min-w-0', display === 'block' ? 'block' : INLINE_BOX, className)}>
          {children}
        </span>
      </TooltipTrigger>
      <TooltipContent>{tooltip ?? children}</TooltipContent>
    </Tooltip>
  )
}
TruncatedText.displayName = 'TruncatedText'
