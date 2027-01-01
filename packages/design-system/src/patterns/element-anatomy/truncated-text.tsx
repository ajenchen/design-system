import * as React from 'react'
import { flushSync } from 'react-dom'

import { cn } from '@/lib/utils'
import { Tooltip, TooltipTrigger, TooltipContent } from '@/design-system/components/Tooltip/tooltip'
import { markFocusWithin } from '@/design-system/lib/radix-open-guard'
import { isCut, useTruncated } from '@/design-system/hooks/use-truncated'

// ── 消費的 SSOT ──
// - hooks/use-truncated（useTruncated）：截斷偵測引擎 + isTruncated 狀態（本 primitive 的量測核心）
// - components/Tooltip（Tooltip/TooltipTrigger/TooltipContent）：截斷才顯示完整文字的補救 overlay
// - lib/utils（cn）：className 合併
// - spec: patterns/element-anatomy/truncated-text.spec.md（本 primitive「何時用/為什麼」）
// - governing: components/Tooltip/tooltip.principles.stories.tsx「只有名稱顯示不全時才補全文」→ 由 open 控制機械保證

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
  /**
   * @internal 這段字放在連結或按鈕裡、焦點停在那個連結或按鈕上時傳:回傳包著這段字的那一個,由它當提示的觸發點。
   * 焦點在外層,不會經過裡面的字;不傳的話滑過看得到全文、鍵盤停上去看不到(BL-1336)。量的照舊是這段字。
   */
  host?: (text: React.ReactElement) => React.ReactElement
}

// 給了 `host` 的字:按下導覽鍵(Tab、方向鍵 …)的那一刻先量好。表格這類自己搬焦點的地方,在按鍵處理裡就呼叫 focus(),
// 等焦點到了才量,React 來不及先畫,第一次停上去就沒有提示(BL-1336)。全站一支監聽,量過就退出;捲動、首次渲染照舊不量
const waitingForKey = new Set<() => void>()
const wakeOnKey = (event: KeyboardEvent) => { if (event.key.length > 1) waitingForKey.forEach((wake) => wake()) }
function measureBeforeKeyboardFocus(wake: () => void): () => void {
  if (!waitingForKey.size) document.addEventListener('keydown', wakeOnKey, true)
  waitingForKey.add(wake)
  return () => { waitingForKey.delete(wake); if (!waitingForKey.size) document.removeEventListener('keydown', wakeOnKey, true) }
}

/** 還沒量過時,由外面那一個在滑過、拿到焦點的當下叫量;產品自己寫在它上面的同名處理先跑,不能被蓋掉 */
function measuredByHost(el: React.ReactElement<React.DOMAttributes<Element>>, measure: () => void, measureIfCut: () => void) {
  const { onPointerMoveCapture, onFocusCapture } = el.props
  return React.cloneElement(el, {
    onPointerMoveCapture: (event) => { onPointerMoveCapture?.(event); measureIfCut() },
    onFocusCapture: (event) => { onFocusCapture?.(event); measure() },
  })
}

/** `display="inline"` 的盒子:行內方塊,寬 = 字寬、最寬到父層,跟同一行的字同一條基線 */
const INLINE_BOX = 'inline-block max-w-full overflow-x-clip overflow-y-visible'

/**
 * 單行截斷 + 截斷才顯示全文的組合 primitive(公開,root 出口,2026-12-05)。DS 內 Breadcrumb / DataTable / 浮層標題用它,
 * 產品自己的標題列(`action-bar.spec.md`「搜尋框 / 標題」)、DataTable 自訂 cell 的單行文字也直接用它,不要自己再寫一份「截斷才出提示」。
 * 截斷 span 本身就是提示的觸發點時用本元件;觸發點 ≠ 量測元素(如 Tag)才改用 `useTruncated` 自組。
 * 規則 `truncated-text.spec.md`;2026-12-05 前標 @internal、只經子路徑取用,而 0.1.0-beta.151 / 160 的規則已要求消費端用它(下游回報)。
 */
export function TruncatedText({ children, className, tooltip, display = 'inline', host }: TruncatedTextProps) {
  // 指標進到這段字之前不量、不掛提示的觸發層:一次掛上一整批(表格篩選、排序、捲動、首次渲染)時,沒有人滑過的字不必為了提示再重畫一輪。
  // 在「指標移動」的捕獲階段同步量完、掛好(flushSync):同一個事件到冒泡階段時 Radix 的 onPointerMove 已經在這段字上,只動一下就停住也照樣出提示。
  // 不用 pointerenter:指標不動、字從底下捲過去時瀏覽器也會補送它,捲動中每經過一段字就重畫一次(閘 data-table-scroll-cost R4 紅)。
  const [engaged, setEngaged] = React.useState(false)
  const { ref, isTruncated } = useTruncated<HTMLSpanElement>({ enabled: engaged, timing: 'layoutEffect' })
  // 放在有框欄位的值裡 → 全文由整個欄位出(Field/field-value-tip.tsx `useRenderedValueTip`),這段字不量也不出
  const engage = React.useCallback(() => { if (!ref.current?.closest('[data-value-by-field]')) setEngaged(true) }, [ref])
  // 裡面有元素(例:連結)時可能由鍵盤聚焦進來,沒有指標可等 → 第一次畫完就量。這時還沒有元素、之後才換出連結的(交進來的內容換了,或裡面的
  // 元件自己換的,後者這裡根本不會重畫)→ 焦點第一次進到裡面的那一下才量(下方 onFocusCapture);沒人碰的字照樣不量
  React.useEffect(() => {
    if (engaged || !ref.current?.firstElementChild) return
    const raf = requestAnimationFrame(engage)
    return () => cancelAnimationFrame(raf)
  }, [ref, engaged, engage])
  // 字放得下就沒有提示可出,不重畫:以前每段字第一次滑過都先重畫完,格子的外框才畫得出來,晚一格畫面
  const engageIfCut = React.useCallback(() => { const el = ref.current; if (el && isCut(el)) flushSync(engage) }, [ref, engage])
  const hosted = !!host
  React.useEffect(() => (hosted && !engaged ? measureBeforeKeyboardFocus(engage) : undefined), [hosted, engaged, engage])
  const text = (
    <span ref={ref} data-full-text={typeof tooltip === 'string' ? tooltip : undefined} onPointerMoveCapture={engaged ? undefined : engageIfCut} onFocusCapture={engaged ? undefined : engage} className={cn('truncate min-w-0', display === 'block' ? 'block' : INLINE_BOX, className)}>
      {children}
    </span>
  )
  return (
    <Tooltip open={isTruncated ? undefined : false}>
      {/* 裡面的連結拿到鍵盤焦點 → 一樣看得到全文(這個 span 自己聚焦不了) */}
      <TooltipTrigger asChild onFocus={markFocusWithin}>
        {/* 焦點這一條不用 flushSync:使用者按 Tab 時,瀏覽器在捕獲與冒泡兩個監聽之間先跑完 microtask,React 就在那裡同步畫完、量完,冒泡到 Radix 的 onFocus 時
            提示已經掛好;程式放的焦點(浮層打開、就地編輯)可能正在 React 的 effect 裡,flushSync 在那裡用不了、開發模式會報錯 —— 這時照常排進下一次重畫 */}
        {/* 行內那一種只裁左右、不裁上下(overflow-x: clip + overflow-y: visible):行內方塊上下也裁的話基線會改到盒底,跟同一行的字錯開、
            把那一行撐高(CSS 2 visudet「inline-block 的基線」)。父層是 flex 時它本來就是區塊子項,長相不變 */}
        {host ? (engaged ? host(text) : measuredByHost(host(text) as React.ReactElement<React.DOMAttributes<Element>>, engage, engageIfCut)) : text}
      </TooltipTrigger>
      <TooltipContent>{tooltip ?? children}</TooltipContent>
    </Tooltip>
  )
}
TruncatedText.displayName = 'TruncatedText'
