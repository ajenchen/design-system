/**
 * @internal — 捲動區貼到圓角外框時自己切角的量測,只給 ScrollArea 與 SurfaceBody 用;產品用這兩個元件就有。
 */

import * as React from 'react'

/** 圓角外框的記號。外框自己不裁圓角,由裡面的捲動內容切掉四個角(styles/base.css「圓角外框裡的捲動內容自己切角」)。 */
export const CORNER_FRAME = '[data-corner-frame]'
/** 低於 1.5 倍的螢幕:瀏覽器為了保住次像素的字,不給透明底的捲動區自己一層(components/ScrollArea/use-scroll-ground.ts) */
export const LOW_RESOLUTION = '(max-resolution: 1.49dppx)'
/** 浮層:裡面的字本來就不是次像素的(同 styles/base.css「浮層裡的捲動區自己一層」) */
export const OVERLAY = '[data-radix-popper-content-wrapper], [role="dialog"], [role="alertdialog"], [data-shadow-apart]'
const CORNERS = [['tl', 'Left', 'Top'], ['tr', 'Right', 'Top'], ['br', 'Right', 'Bottom'], ['bl', 'Left', 'Bottom']] as const

function framesOf(scroller: HTMLElement): HTMLElement[] {
  const frames: HTMLElement[] = []
  for (let frame = scroller.parentElement?.closest<HTMLElement>(CORNER_FRAME); frame; frame = frame.parentElement?.closest<HTMLElement>(CORNER_FRAME)) frames.push(frame)
  return frames
}

/** 兩側內距不小於外框的半徑 = 裡面的內容碰不到角(上下捲到邊也一樣)。 */
function clearsCorners(padded: Element | null, frames: HTMLElement[]): boolean {
  if (!padded) return false
  const style = getComputedStyle(padded), radius = Math.max(0, ...frames.map((frame) => parseFloat(getComputedStyle(frame).borderBottomLeftRadius)))
  return Math.min(parseFloat(style.paddingLeft), parseFloat(style.paddingRight)) >= radius
}

/** 捲動區的四個角各貼到多圓的外框(px);沒貼到、或外框自己在裁圓角(浮層外框的條件不成立)= 0。外框的半徑扣掉框線 = 內緣的半徑;
 *  外框就是捲動區自己的外層(ScrollArea 的 Root)時不扣:原本裁內容的是捲動區照抄 Root 的那個半徑。 */
function cornerRadii(scroller: HTMLElement, frames: HTMLElement[]): Record<string, number> {
  const inner = scroller.getBoundingClientRect(), radii: Record<string, number> = {}
  for (const frame of frames) {
    const outer = frame.getBoundingClientRect(), style = getComputedStyle(frame)
    if (style.overflowX !== 'visible') continue
    for (const [name, x, y] of CORNERS) {
      const wide = parseFloat(style[`border${x}Width`]), tall = parseFloat(style[`border${y}Width`])
      const near = (side: 'Left' | 'Right' | 'Top' | 'Bottom', border: number) => {
        const key = side.toLowerCase() as 'left' | 'right' | 'top' | 'bottom'
        return Math.abs(Math.abs(inner[key] - outer[key]) - border) < 0.5
      }
      const radius = parseFloat(style[`border${y}${x}Radius`]) - (frame === scroller.parentElement ? 0 : Math.max(wide, tall))
      if (!radii[name] && radius > 0 && near(x, wide) && near(y, tall)) radii[name] = radius
    }
  }
  return radii
}

const setVar = (element: HTMLElement, name: string, value: string) => { if (element.style.getPropertyValue(name) !== value) element.style.setProperty(name, value) }

/** 貼到的角變了就重量:掛上、捲動區或外框大小改變(頁尾收起時捲動區大小不變,卻變成貼到下緣的角)、外框的屬性改變(只換圓角、大小沒變也算)。 */
function watchCorners(scroller: HTMLElement, root: HTMLElement | null, onChange: (corners: [string, string][]) => void): (() => void) | undefined {
  if (typeof ResizeObserver === 'undefined') return
  const frames = framesOf(scroller)
  const measure = () => {
    const radii = cornerRadii(scroller, frames), corners = CORNERS.map(([name]): [string, string] => [name, `${radii[name] ?? 0}px`])
    onChange(corners)
    // `root` = ScrollArea 的 Root。焦點框圖層畫在它上面,外框不裁了,框的角要跟著外框圓;它自己有圓角時照它自己的
    const [tl, tr, br, bl] = corners.map(([, radius]) => radius)
    if (!root) return
    if (parseFloat(getComputedStyle(root).borderTopLeftRadius) === 0) setVar(root, '--corner-ring', `${tl} ${tr} ${br} ${bl}`)
    else root.style.removeProperty('--corner-ring')
    // 捲軸也畫在外層,捲到頂、底時滑塊的一端會露出圓角外:直的切右邊兩個角、橫的切下面兩個角
    setVar(root, '--corner-bar-y', `0px ${tr} ${br} 0px`)
    setVar(root, '--corner-bar-x', `0px 0px ${br} ${bl}`)
  }
  const size = new ResizeObserver(measure), look = new MutationObserver(measure)
  for (const box of [scroller, ...frames]) size.observe(box)
  for (const frame of frames) look.observe(frame, { attributes: true })
  return () => { size.disconnect(); look.disconnect() }
}

/** 讓 `content` 照貼到的角切;`clear()` 為真 = 內容碰不到角、不切。 */
function notch(scroller: HTMLElement, root: HTMLElement | null, content: HTMLElement, clear: () => boolean): (() => void) | undefined {
  return watchCorners(scroller, root, (corners) => {
    content.toggleAttribute('data-corner-notch', !clear() && corners.some(([, radius]) => radius !== '0px'))
    for (const [name, radius] of corners) setVar(content, `--corner-${name}`, radius)
  })
}

/**
 * 捲動區貼到圓角外框的角時,讓捲動內容(`scroller` 的第一個子元素,要包住全部內容)自己切掉那幾個角。
 * 內容整個包在兩側有內距的一層裡(DialogBody)、或 ScrollArea 標了 `data-corner-clear` = 碰不到角、不切:內容一切角,裡面別的捲動區開始捲又要等。
 * 只量半徑與貼到哪幾個角;切角跟著捲動走是 CSS 的事,不聽捲動事件。
 */
export function useCornerNotch(scroller: HTMLElement | null) {
  React.useLayoutEffect(() => {
    const content = scroller?.firstElementChild
    if (!scroller || !(content instanceof HTMLElement)) return
    return notch(scroller, scroller.parentElement, content, () => !!scroller.parentElement?.hasAttribute('data-corner-clear') || clearsCorners(content.childElementCount === 1 ? content.firstElementChild : null, framesOf(scroller)))
  }, [scroller])
}

/**
 * 浮層主體(SurfaceBody)自己就是捲動層,沒有內容包層。兩側內距不小於外框的半徑 → 內容碰不到角;
 * 內距全是 0 而且只有一個子元素(清單那種寫法)→ 那個子元素就是全部內容,由它切角。這兩種標 `data-corner-own`,
 * 浮層外框就不用裁圓角(styles/base.css「浮層外框」);其餘照舊由外框裁。子元素換了也重看。
 */
export function useBodyCorners(body: HTMLElement | null) {
  React.useLayoutEffect(() => {
    if (!body) return
    let whole: HTMLElement | null = null, stop: (() => void) | undefined
    const unnotch = () => { stop?.(); stop = undefined; whole?.removeAttribute('data-corner-notch'); whole = null }
    const sync = () => {
      const style = getComputedStyle(body), only = body.childElementCount === 1 ? body.firstElementChild : null
      const flush = (['paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft'] as const).every((side) => parseFloat(style[side]) === 0)
      const next = flush && only instanceof HTMLElement ? only : null
      body.toggleAttribute('data-corner-own', next !== null || clearsCorners(body, framesOf(body)))
      if (next === whole) return
      unnotch()
      whole = next
      stop = next ? notch(body, null, next, () => false) : undefined
    }
    sync()
    const look = new MutationObserver(sync)
    look.observe(body, { childList: true, attributeFilter: ['class', 'style'] })
    return () => { look.disconnect(); unnotch() }
  }, [body])
}

/**
 * 內容比浮層外框還大、被內層直角裁掉一截時(視窗很矮),貼到角的是被裁到一半的東西,不是捲動區的邊,切角對不到 ——
 * 在外框標 `data-overlay-cut`,外框改回照圓角裁(styles/base.css「浮層外框」);放得下就拿掉。
 */
export function useOverlayCut(inner: HTMLElement | null) {
  React.useLayoutEffect(() => {
    const frame = inner?.parentElement
    if (!inner || !frame || typeof ResizeObserver === 'undefined') return
    const measure = () => { frame.toggleAttribute('data-overlay-cut', inner.scrollHeight - inner.clientHeight > 1 || inner.scrollWidth - inner.clientWidth > 1) }
    const size = new ResizeObserver(measure)
    const watch = () => { size.disconnect(); for (const box of [inner, ...inner.children]) size.observe(box) }
    watch()
    const look = new MutationObserver(watch)
    look.observe(inner, { childList: true })
    return () => { size.disconnect(); look.disconnect() }
  }, [inner])
}
