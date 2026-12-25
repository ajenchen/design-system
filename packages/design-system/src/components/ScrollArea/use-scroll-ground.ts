import * as React from 'react'
import { flatten, layersBehind, translucent, watchSurfaces } from '@/design-system/lib/surface-behind'

/** 低於 1.5 倍的螢幕:瀏覽器為了保住次像素的字,不給透明底的捲動區自己一層,每捲一格都要主執行緒重畫 */
const LOW_RESOLUTION = '(max-resolution: 1.49dppx)'

/**
 * 頁面上的捲動區(側欄、右側面板、AI agent、行事曆)在低倍率螢幕墊一張實底,顏色 = 它底下看起來的顏色:瀏覽器才會給它自己一層,
 * 頁面忙的時候照樣捲得動,字也照樣是次像素的。1.5 倍以上本來就自己一層,不墊。底下是漸層或圖片時沒有單一顏色,不墊。
 * 浮層裡的捲動區不走這條(那裡的字本來就不是次像素,墊了反而會變):styles/base.css「浮層裡的捲動區自己一層」。
 */
export function useScrollGround(scroller: HTMLElement | null, enabled: boolean) {
  React.useLayoutEffect(() => {
    const root = scroller?.parentElement
    if (!scroller || !root || !enabled || typeof window.matchMedia !== 'function') return
    const low = window.matchMedia(LOW_RESOLUTION)
    let stop: (() => void) | undefined, last = ''
    const sync = () => {
      const { colors, image } = layersBehind(root), key = `${image}|${colors.join('|')}`
      if (key === last) return
      last = key
      const solid = !image && colors.length > 0 && !translucent(colors[0])
      scroller.style.backgroundColor = solid ? (colors.length === 1 ? colors[0] : flatten(colors) ?? '') : ''
    }
    const apply = () => {
      stop?.()
      stop = undefined
      last = ''
      scroller.style.backgroundColor = ''
      if (!low.matches) return
      sync()
      stop = watchSurfaces(root, sync)
    }
    apply()
    low.addEventListener('change', apply)
    return () => { low.removeEventListener('change', apply); stop?.() }
  }, [scroller, enabled])
}
