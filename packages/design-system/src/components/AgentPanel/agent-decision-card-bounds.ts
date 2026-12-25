/**
 * @internal 決策卡的高度上限(只給 `agent-panel.tsx` 用,不進 index)。
 * 卡片貼底往上長,定位父層是輸入區,CSS 的百分比高度讀不到面板 —— 所以量:
 * 上限 = 卡片底到面板頂,寫在卡片上;產品自己給了上限(`max-h-*`、`style`)時兩個取矮的。放得下時不影響畫面;放不下時標題列與按鈕留著,選項區自己捲(`./agent-decision-card.spec.md` 產題守則 13「面板太矮、整張卡放不下時」)。
 */
import * as React from 'react'

export function useDecisionCardBounds(cardRef: React.RefObject<HTMLElement | null>, step: number, className?: string, ownMaxHeight?: React.CSSProperties['maxHeight']): void {
  // 換題從頭看起(捲動區跨題沿用同一個節點)
  React.useLayoutEffect(() => {
    const viewport = cardRef.current?.querySelector('[data-radix-scroll-area-viewport]')
    if (viewport) viewport.scrollTop = 0
  }, [cardRef, step])
  React.useLayoutEffect(() => {
    const card = cardRef.current
    const panel = card?.closest<HTMLElement>('[role="complementary"]')
    if (!card || !panel || typeof ResizeObserver === 'undefined') return
    const release = () => { card.style.maxHeight = typeof ownMaxHeight === 'number' ? `${ownMaxHeight}px` : ownMaxHeight ?? '' }
    const measure = () => {
      // 面板藏起來(display:none)時沒有定位父層;再打開時觀察器會重量
      const anchor = card.offsetParent
      if (!(anchor instanceof HTMLElement)) return
      const room = anchor.getBoundingClientRect().bottom - panel.getBoundingClientRect().top
      release()
      const { maxHeight, position, bottom } = getComputedStyle(card)
      const limit = `${room - (position === 'absolute' ? Math.max(0, parseFloat(bottom) || 0) : 0)}px`
      card.style.maxHeight = maxHeight === 'none' ? limit : `min(${maxHeight}, ${limit})`
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(panel)
    return () => {
      observer.disconnect()
      release()
    }
  }, [cardRef, className, ownMaxHeight])
}
