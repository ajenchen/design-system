import * as React from 'react'

/** 圓角外框的記號。外框自己不裁圓角,由裡面的捲動內容切掉四個角(styles/base.css「圓角外框裡的捲動內容自己切角」)。 */
export const CORNER_FRAME = '[data-corner-frame]'
const CORNERS = [['tl', 'Left', 'Top'], ['tr', 'Right', 'Top'], ['br', 'Right', 'Bottom'], ['bl', 'Left', 'Bottom']] as const

/** 捲動區的四個角各貼到多圓的外框(px);沒貼到 = 0。外框的半徑扣掉框線 = 內緣的半徑。 */
function cornerRadii(scroller: HTMLElement): Record<string, number> {
  const inner = scroller.getBoundingClientRect(), radii: Record<string, number> = {}
  for (let frame = scroller.parentElement?.closest<HTMLElement>(CORNER_FRAME); frame; frame = frame.parentElement?.closest<HTMLElement>(CORNER_FRAME)) {
    const outer = frame.getBoundingClientRect(), style = getComputedStyle(frame)
    for (const [name, x, y] of CORNERS) {
      const wide = parseFloat(style[`border${x}Width`]), tall = parseFloat(style[`border${y}Width`])
      const near = (side: 'Left' | 'Right' | 'Top' | 'Bottom', border: number) => {
        const key = side.toLowerCase() as 'left' | 'right' | 'top' | 'bottom'
        return Math.abs(Math.abs(inner[key] - outer[key]) - border) < 0.5
      }
      const radius = parseFloat(style[`border${y}${x}Radius`]) - Math.max(wide, tall)
      if (!radii[name] && radius > 0 && near(x, wide) && near(y, tall)) radii[name] = radius
    }
  }
  return radii
}

/**
 * 捲動區貼到圓角外框的角時,讓捲動內容(`scroller` 的第一個子元素,要包住全部內容)自己切掉那幾個角。
 * 只量半徑與貼到哪幾個角,掛上與大小改變時各一次;切角跟著捲動走是 CSS 的事,不聽捲動事件。
 */
export function useCornerNotch(scroller: HTMLElement | null) {
  React.useLayoutEffect(() => {
    const content = scroller?.firstElementChild
    if (!scroller || !(content instanceof HTMLElement) || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => {
      const radii = cornerRadii(scroller)
      content.toggleAttribute('data-corner-notch', Object.keys(radii).length > 0)
      const corners = CORNERS.map(([name]) => [name, `${radii[name] ?? 0}px`])
      for (const [name, radius] of corners) content.style.setProperty(`--corner-${name}`, radius)
      // 焦點框圖層畫在外層(ScrollArea 的 Root),外框不裁了,框的角要跟著外框圓;Root 自己有圓角時照 Root 的
      const root = scroller.parentElement
      if (root && parseFloat(getComputedStyle(root).borderTopLeftRadius) === 0) root.style.setProperty('--corner-ring', corners.map(([, radius]) => radius).join(' '))
    })
    observer.observe(scroller)
    return () => observer.disconnect()
  }, [scroller])
}
