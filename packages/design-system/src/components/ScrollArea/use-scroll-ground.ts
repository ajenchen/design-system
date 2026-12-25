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
    // 實底是直角的:有圓角的外框(捲動區自己,或外面標了 `data-corner-frame` 的那一層)框線的弧會被它蓋掉,改由最上層一圈畫
    const frame = root.parentElement?.closest<HTMLElement>('[data-corner-frame]') ?? null
    const clear = () => {
      scroller.style.backgroundColor = ''
      for (const box of [root, frame]) box?.removeAttribute('data-corner-line')
    }
    const sync = () => {
      const { colors, image } = layersBehind(root), key = [image, ...colors, root.className, frame?.className].join('|')
      if (key === last) return
      last = key
      clear() // 先拿掉再讀:有這個標記時本體的框線是透明的
      if (image || !colors.length || translucent(colors[0])) return
      scroller.style.backgroundColor = colors.length === 1 ? colors[0] : flatten(colors) ?? ''
      for (const box of [root, frame]) {
        if (!box) continue
        const { borderRadius, borderTopWidth: width, borderTopStyle: style, borderTopColor: color } = getComputedStyle(box)
        if (borderRadius === '0px' || parseFloat(width) === 0) continue
        box.style.setProperty('--corner-line-w', width)
        box.style.setProperty('--corner-line', `${width} ${style} ${color}`)
        box.setAttribute('data-corner-line', '')
      }
    }
    const apply = () => {
      stop?.()
      stop = undefined
      last = ''
      clear()
      if (!low.matches) return
      sync()
      stop = watchSurfaces(root, sync)
    }
    apply()
    low.addEventListener('change', apply)
    return () => { low.removeEventListener('change', apply); stop?.() }
  }, [scroller, enabled])
}
