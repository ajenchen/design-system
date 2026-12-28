/**
 * @internal 決策卡的高度上限(只給 `agent-panel.tsx` 用,不進 index)。
 * 卡片貼底往上長,定位父層是輸入區,CSS 的百分比高度讀不到面板 —— 所以量:
 * 上限 = 卡片底到面板頂,寫在卡片上;產品自己給了上限(`max-h-*`、`style`)時兩個取矮的。放得下時不影響畫面;放不下時標題列與按鈕留著,選項區自己捲(`./agent-decision-card.spec.md` 產題守則 13「面板太矮、整張卡放不下時」)。
 */
import * as React from 'react'
import { useLayoutEffect } from '@/design-system/hooks/effects'
import { useOncePer } from '@/design-system/hooks/use-once-per'
import { watchChildSizes } from '@/design-system/lib/watch-child-sizes'

const optionsAreaOf = (card: HTMLElement | null) => card?.querySelector('[data-radix-scroll-area-viewport]')

export function useDecisionCardBounds(cardRef: React.RefObject<HTMLElement | null>, step: number, className?: string, ownMaxHeight?: React.CSSProperties['maxHeight']): void {
  // 換題從頭看起(捲動區跨題沿用同一個節點)
  const isNewStep = useOncePer()
  useLayoutEffect(() => {
    const viewport = optionsAreaOf(cardRef.current)
    if (viewport && isNewStep(step)) viewport.scrollTop = 0
  }, [cardRef, step, isNewStep])
  useLayoutEffect(() => {
    const card = cardRef.current
    const panel = card?.closest<HTMLElement>('[role="complementary"]')
    if (!card || !panel || typeof ResizeObserver === 'undefined') return
    const release = () => { card.style.maxHeight = typeof ownMaxHeight === 'number' ? `${ownMaxHeight}px` : ownMaxHeight ?? '' }
    const measure = () => {
      // 面板藏起來(display:none)時沒有定位父層;再打開時觀察器會重量
      const anchor = card.offsetParent
      if (!(anchor instanceof HTMLElement)) return
      const room = anchor.getBoundingClientRect().bottom - panel.getBoundingClientRect().top
      const { position, bottom } = getComputedStyle(card)
      const limit = `${room - (position === 'absolute' ? Math.max(0, parseFloat(bottom) || 0) : 0)}px`
      // 產品自己的上限要拿掉我們寫的才讀得到。這一刻只讀 max-height(不必排版)就寫回去,選項區不會變高、捲到一半的也不會停下來
      release()
      const { maxHeight } = getComputedStyle(card)
      card.style.maxHeight = maxHeight === 'none' ? limit : `min(${maxHeight}, ${limit})`
    }
    measure()
    // 輸入區下面多了東西、變高時,卡片跟著往上移,面板與卡片的大小都沒變 → 從輸入區外面到面板,每一層的直屬子元素都看(BL-1318)
    // 面板自己的大小另外看:卡片直接放在面板底下時,中間沒有別層可看
    const panelSize = new ResizeObserver(measure)
    panelSize.observe(panel)
    const unwatch = [() => panelSize.disconnect()]
    for (let level = card.parentElement; level && level !== panel;) unwatch.push(watchChildSizes(level = level.parentElement as HTMLElement, measure))
    // 上限留著不拿掉:整塊藏起再打開(React `Activity`)時,排版那一刻選項區不會先變高、捲到一半的位置不會不見
    return () => { for (const stop of unwatch) stop() }
  }, [cardRef, className, ownMaxHeight])
}
