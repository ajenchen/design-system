import * as React from 'react'
import { LOW_RESOLUTION, OVERLAY } from '@/design-system/lib/corner-notch'
import { flatten, layersBehind, translucent, watchSurfaces } from '@/design-system/lib/surface-behind'

const px = parseFloat

/** 直角的 `inner` 有沒有從 `box` 的圓角露出來。`fromEdge` = 從框線外緣算(框線會補在最上層),並放過一個像素的邊;否則從內緣算 */
function pokesOut(inner: DOMRect, box: Element, fromEdge = false): boolean {
  const c = getComputedStyle(box), b = box.getBoundingClientRect(), w = (v: string) => (fromEdge ? 0 : px(v)), slack = fromEdge ? 1.5 : 0
  const left = inner.left - b.left - w(c.borderLeftWidth), right = b.right - w(c.borderRightWidth) - inner.right
  const top = inner.top - b.top - w(c.borderTopWidth), bottom = b.bottom - w(c.borderBottomWidth) - inner.bottom
  const outside = (x: number, y: number, radius: string) => { const r = px(radius); return r > 0 && x < r && y < r && Math.hypot(r - x, r - y) > r + slack }
  return outside(left, top, c.borderTopLeftRadius) || outside(right, top, c.borderTopRightRadius) || outside(right, bottom, c.borderBottomRightRadius) || outside(left, bottom, c.borderBottomLeftRadius)
}

/** 貼到外面圓角盒子的角時,在實底上面照那個盒子再畫一次框線與圓角外面的顏色(styles/base.css「貼到圓角的實底蓋住四個角」) */
interface Cap { '--corner-cap-inset': string; '--corner-cap-radius': string; '--corner-cover': string; '--corner-line': string }

/**
 * 直角的實底放得下去嗎。會改到畫面就回 `null`(不墊):蓋到外面某一層的框線、蓋掉墊在底下的別的東西(畫在前面的兄弟元素)、
 * 碰到的圓角外面沒有單一顏色或有陰影、超出那個圓角盒子。碰到不裁切的圓角 = 回傳要補畫的那一圈;不用補 = 空物件。
 * 任何一層祖先「圓角 + 裁切」也不墊:那一處本來就要等主執行緒,裡面的字也本來就是灰階的,墊了會變成次像素。
 * `frame` = 會自己把框線補在最上層的那一層。其餘看到第一層不透明的底為止(含它自己):更外面的早就被它蓋住了。
 */
function fits(scroller: HTMLElement, frame: Element | null, ground: string): Cap | Record<string, never> | null {
  const inner = scroller.getBoundingClientRect(), root = scroller.parentElement
  let cap: Cap | Record<string, never> = {}, buried = false // 已經過了第一層不透明的底
  for (let el: Element | null = root; el; el = el.parentElement) {
    const style = getComputedStyle(el), clips = style.overflowX !== 'visible' || style.overflowY !== 'visible'
    if (clips && style.borderRadius !== '0px') return null
    if (buried) continue
    if (el === root || el === frame) {
      // 只有外面是別的顏色或有陰影,露出來的角才看得到
      if (pokesOut(inner, el, true) && (style.boxShadow !== 'none' || groundOf(el.parentElement) !== ground)) return null
    } else {
      const box = el.getBoundingClientRect(), over = (width: string, gap: number) => !clips && px(width) > 0 && gap < px(width) - 0.5
      if (over(style.borderLeftWidth, inner.left - box.left) || over(style.borderRightWidth, box.right - inner.right) || over(style.borderTopWidth, inner.top - box.top) || over(style.borderBottomWidth, box.bottom - inner.bottom)) return null
      if (pokesOut(inner, el)) {
        const cover = groundOf(el.parentElement), line = [style.borderTopWidth, style.borderTopStyle, style.borderTopColor].join(' ')
        const even = [style.borderRightWidth, style.borderBottomWidth, style.borderLeftWidth].every((w) => w === style.borderTopWidth)
        const inside = inner.left > box.left - 0.5 && inner.right < box.right + 0.5 && inner.top > box.top - 0.5 && inner.bottom < box.bottom + 0.5
        if (!inside || !cover || !even || style.boxShadow !== 'none' || '--corner-cover' in cap) return null
        cap = { '--corner-cover': cover, '--corner-line': line, '--corner-cap-radius': style.borderRadius, '--corner-cap-inset': [box.top - inner.top, inner.right - box.right, inner.bottom - box.bottom, box.left - inner.left].map((v) => `${v}px`).join(' ') }
      }
    }
    if (paintedBehind(el, inner)) return null
    buried = style.backgroundColor !== 'rgba(0, 0, 0, 0)' && !translucent(style.backgroundColor)
  }
  return cap
}

/** `el` 前面的兄弟有沒有畫著東西、又跟捲動區重疊(例如鋪在訊息後面的花紋):實底會把它蓋掉 */
function paintedBehind(el: Element, inner: DOMRect): boolean {
  for (let other = el.previousElementSibling; other; other = other.previousElementSibling) {
    const r = other.getBoundingClientRect()
    if (Math.min(r.right, inner.right) - Math.max(r.left, inner.left) <= 1 || Math.min(r.bottom, inner.bottom) - Math.max(r.top, inner.top) <= 1) continue
    const { zIndex, visibility, backgroundColor, backgroundImage } = getComputedStyle(other)
    if (px(zIndex) > 0 || visibility === 'hidden') continue
    if (backgroundColor !== 'rgba(0, 0, 0, 0)' || backgroundImage !== 'none' || other.matches('img, svg, canvas, video, picture') || other.childElementCount > 0) return true
  }
  return false
}

/** `start` 底下看起來的單一顏色;沒有(漸層、圖片、只有半透明)= '' */
export function groundOf(start: Element | null): string {
  const { colors, image } = layersBehind(start)
  if (image || !colors.length || translucent(colors[0])) return ''
  return colors.length === 1 ? colors[0] : flatten(colors) ?? ''
}

/** 開始墊實底;回傳收掉用的函式 */
function lay(scroller: HTMLElement): (() => void) | undefined {
  const root = scroller.parentElement
  if (!root || typeof window.matchMedia !== 'function' || root.closest(OVERLAY)) return
  const low = window.matchMedia(LOW_RESOLUTION)
  let stop: (() => void) | undefined, last = ''
  // 有圓角的外框(捲動區自己,或外面標了 `data-corner-frame` 的那一層)框線的弧會被實底蓋掉,改由最上層一圈畫
  const frame = root.parentElement?.closest<HTMLElement>('[data-corner-frame]') ?? null
  const clear = () => {
    scroller.style.backgroundColor = ''
    root.removeAttribute('data-corner-cap')
    for (const box of [root, frame]) box?.removeAttribute('data-corner-line')
  }
  const sync = () => {
    const color = groundOf(root), cap = color ? fits(scroller, frame, color) : null, ground = cap ? color : ''
    const key = [ground, ...Object.values(cap ?? {}), root.className, frame?.className].join('|')
    if (key === last) return
    last = key
    clear() // 先拿掉再讀:有這個標記時本體的框線是透明的
    if (!ground) return
    scroller.style.backgroundColor = ground
    for (const [name, value] of Object.entries(cap ?? {})) root.style.setProperty(name, value)
    root.toggleAttribute('data-corner-cap', '--corner-cover' in (cap ?? {}))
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
 * @internal — 頁面上的捲動區在低倍率螢幕墊一張實底,顏色 = 它底下看起來的顏色:瀏覽器才會給它自己一層(低於 1.5 倍時為了保住次像素的字,
 * 透明底的捲動區沒有自己一層,每捲一格都要主執行緒重畫),頁面忙的時候照樣捲得動,字也照樣是次像素的。1.5 倍以上本來就自己一層,不墊。
 * 底下是漸層或圖片(沒有單一顏色)、或墊了會改到畫面時(`fits`)也不墊:畫面不變,只是那一處照舊會等。
 * 每一個 ScrollArea 都掛,產品不用做任何事;浮層裡的不墊(那裡的字本來就不是次像素,墊了反而會變),走 styles/base.css「浮層裡的捲動區自己一層」。
 */
export function useScrollGround(scroller: HTMLElement | null) {
  React.useLayoutEffect(() => (scroller ? lay(scroller) : undefined), [scroller])
}
