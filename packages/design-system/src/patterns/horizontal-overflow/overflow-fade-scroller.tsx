/**
 * @internal — 橫向捲動區 + 兩端淡出的共用零件,只給 Tabs / ChipGroup / FileViewer 用。
 *
 * ── 消費的 SSOT ──
 * - `horizontal-overflow.spec.md`「`scroll` 與 `menu` 共用的做法」(遮罩不掛在捲動盒上)
 * - `horizontal-overflow.tsx` 的 `buildFadeMask`(兩端淡出的寬與算法)
 * - `styles/base.css` 的 `overflow-fade-scroller`(可視窗與內容軌道的位移)
 */
import * as React from 'react'
import { cn } from '@/lib/utils'
import { buildFadeMask } from '@/design-system/patterns/horizontal-overflow/horizontal-overflow'

type FadeMaskArgs = Parameters<typeof buildFadeMask>[0]

/** @internal */
export interface OverflowFadeScrollerProps extends FadeMaskArgs {
  /** `useScrollEdges` 的 scrollRef */
  scrollRef: React.RefObject<HTMLDivElement>
  /** 捲動盒:寬度、外距。內距放 `trackClassName`(淡出只蓋得到裡面) */
  className?: string
  /** 內容軌道:捲動內容的內距、高、排列 */
  trackClassName?: string
  children: React.ReactNode
}

/**
 * @internal 橫向捲動區 + 兩端淡出 —— Tabs、ChipGroup、FileViewer 縮圖列共用。
 *
 * 淡出不掛在捲動盒上:Chromium 160 起,捲動區自己或祖先有遮罩時,每次開始捲都要等主執行緒(頁面忙的時候就是頓一下)。
 * 改成捲動盒 → 可視窗(寬 = 捲動盒,掛淡出)→ 內容軌道。可視窗跟著捲動往前移、軌道再移回來,所以淡出停在原位、內容照常捲;
 * 兩個位移都由瀏覽器跟捲動同一格算,頁面忙的時候淡出也不會慢一格(styles/base.css `overflow-fade-scroller`)。
 * 不支援捲動時間軸的瀏覽器、右到左的頁面,退回掛在捲動盒上,畫面相同。
 * 捲動盒上要有 `useRevealSelected`(或任何一個 passive 的 wheel 監聽):一個都沒有時,Chromium 160 的合成捲動手勢會停住、等下一次輸入才動。閘:`data-table-scroll-cost.mjs` S0j。
 */
export function OverflowFadeScroller({
  scrollRef,
  className,
  trackClassName,
  children,
  ...fade
}: OverflowFadeScrollerProps) {
  return (
    <div
      ref={scrollRef}
      className={cn(
        'overflow-x-auto overflow-y-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
        // 只在捲得動時套:放得下時多一層會讓字的邊緣從次像素變灰階
        fade.canScroll && 'overflow-fade-scroller',
        className,
      )}
      style={{ '--overflow-fade': buildFadeMask(fade) } as React.CSSProperties}
    >
      <div data-overflow-fade-window="" className="h-full">
        <div data-overflow-fade-track="" className={cn('w-fit min-w-full', trackClassName)}>{children}</div>
      </div>
    </div>
  )
}
