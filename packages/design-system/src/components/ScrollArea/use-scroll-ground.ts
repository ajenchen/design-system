import * as React from 'react'
import { flatten, layersBehind, translucent, watchSurfaces } from '@/design-system/lib/surface-behind'

/** 低於 1.5 倍的螢幕:瀏覽器為了保住次像素的字,不給透明底的捲動區自己一層,每捲一格都要主執行緒重畫 */
const LOW_RESOLUTION = '(max-resolution: 1.49dppx)'
const px = parseFloat

/**
 * 直角的實底會不會蓋到外面某一層的框線,或從它的圓角露出來。`frame` = 會自己把框線補在最上層的那一層,不算。
 * 看到第一層不透明的底為止(含它自己):更外面的早就被它蓋住了。自己會裁切的那一層露不出去,也不算。
 */
function spillsOver(scroller: HTMLElement, frame: Element | null): boolean {
  const inner = scroller.getBoundingClientRect()
  for (let el = scroller.parentElement?.parentElement; el; el = el.parentElement) {
    const style = getComputedStyle(el), box = el.getBoundingClientRect()
    if (el !== frame && style.overflowX === 'visible' && style.overflowY === 'visible') {
      const left = inner.left - box.left - px(style.borderLeftWidth), right = box.right - px(style.borderRightWidth) - inner.right
      const top = inner.top - box.top - px(style.borderTopWidth), bottom = box.bottom - px(style.borderBottomWidth) - inner.bottom
      if ((px(style.borderLeftWidth) > 0 && left < -0.5) || (px(style.borderRightWidth) > 0 && right < -0.5) || (px(style.borderTopWidth) > 0 && top < -0.5) || (px(style.borderBottomWidth) > 0 && bottom < -0.5)) return true
      const outside = (x: number, y: number, radius: string) => { const r = px(radius); return x < r && y < r && Math.hypot(r - x, r - y) > r }
      if (outside(left, top, style.borderTopLeftRadius) || outside(right, top, style.borderTopRightRadius) || outside(right, bottom, style.borderBottomRightRadius) || outside(left, bottom, style.borderBottomLeftRadius)) return true
    }
    if (style.backgroundColor !== 'rgba(0, 0, 0, 0)' && !translucent(style.backgroundColor)) return false
  }
  return false
}

/** 開始墊實底;回傳收掉用的函式 */
function lay(root: HTMLElement): (() => void) | undefined {
  const scroller = root.querySelector<HTMLElement>(':scope > [data-radix-scroll-area-viewport]')
  if (!scroller || typeof window.matchMedia !== 'function') return
  const low = window.matchMedia(LOW_RESOLUTION)
  let stop: (() => void) | undefined, last = ''
  // 有圓角的外框(捲動區自己,或外面標了 `data-corner-frame` 的那一層)框線的弧會被實底蓋掉,改由最上層一圈畫
  const frame = root.parentElement?.closest<HTMLElement>('[data-corner-frame]') ?? null
  const clear = () => {
    scroller.style.backgroundColor = ''
    for (const box of [root, frame]) box?.removeAttribute('data-corner-line')
  }
  const sync = () => {
    const { colors, image } = layersBehind(root), solid = !image && colors.length > 0 && !translucent(colors[0]) && !spillsOver(scroller, frame)
    const key = [solid, ...colors, root.className, frame?.className].join('|')
    if (key === last) return
    last = key
    clear() // 先拿掉再讀:有這個標記時本體的框線是透明的
    if (!solid) return
    scroller.style.backgroundColor = colors.length === 1 ? colors[0] : flatten(colors) ?? ''
    for (const box of [root, frame]) {
      if (!box) continue
      const { borderRadius, borderTopWidth: width, borderTopStyle: style, borderTopColor: color } = getComputedStyle(box)
      if (borderRadius === '0px' || px(width) === 0) continue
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
}

/**
 * @internal — 頁面上的捲動區(側欄、右側面板、AI agent、行事曆)在低倍率螢幕墊一張實底,顏色 = 它底下看起來的顏色:瀏覽器才會給它自己一層,
 * 頁面忙的時候照樣捲得動,字也照樣是次像素的。1.5 倍以上本來就自己一層,不墊。底下是漸層或圖片(沒有單一顏色)、
 * 或實底會蓋到外面盒子的框線與圓角時也不墊:畫面不變,只是那一處照舊會等。
 * 用法:回傳的函式給 `<ScrollArea ref={…}>`。由放在頁面上的那幾處自己掛,不放進 ScrollArea —— 浮層裡的捲動區用不到,不用帶著它。
 * 浮層裡的捲動區走 styles/base.css「浮層裡的捲動區自己一層」(那裡的字本來就不是次像素,墊了反而會變)。
 */
export function useScrollGround(): (root: HTMLElement | null) => void {
  const stop = React.useRef<(() => void) | undefined>(undefined)
  return React.useCallback((root: HTMLElement | null) => {
    stop.current?.()
    stop.current = root ? lay(root) : undefined
  }, [])
}
