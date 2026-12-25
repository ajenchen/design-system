/**
 * @internal — 捲動區貼到圓角外框時自己切角的量測,只給 ScrollArea 與 SurfaceBody 用;產品用這兩個元件就有。
 */

import * as React from 'react'

/** 圓角外框的記號。外框自己不裁圓角,由裡面的捲動內容切掉四個角(styles/base.css「圓角外框裡的捲動內容自己切角」)。 */
export const CORNER_FRAME = '[data-corner-frame]'
const CORNERS = [['tl', 'Left', 'Top'], ['tr', 'Right', 'Top'], ['br', 'Right', 'Bottom'], ['bl', 'Left', 'Bottom']] as const

function framesOf(scroller: HTMLElement): HTMLElement[] {
  const frames: HTMLElement[] = []
  for (let frame = scroller.parentElement?.closest<HTMLElement>(CORNER_FRAME); frame; frame = frame.parentElement?.closest<HTMLElement>(CORNER_FRAME)) frames.push(frame)
  return frames
}

/** 計算後的顏色是不是全透明(CSSOM 序列化:`rgba(…, 0)`,或斜線後面是 0;`rgb(255, 0, 0)` 最後的 0 是藍色,不算) */
const transparent = (color: string) => color === 'transparent' || /^rgba\(.*,\s*0(?:\.0+)?\)$|\/\s*0(?:\.0+)?%?\)$/.test(color)
const SIDES = { tl: ['Top', 'Left'], tr: ['Top', 'Right'], br: ['Bottom', 'Right'], bl: ['Bottom', 'Left'] } as const
type Corner = keyof typeof SIDES
const PAINTED_TAGS = new Set(['IMG', 'VIDEO', 'CANVAS', 'svg', 'IFRAME', 'EMBED', 'OBJECT'])

/** 這個元素自己(不含子元素)在那個角的兩邊有沒有畫東西:底色、底圖、框線、圖片。偽元素有底色也算(它在哪裡讀不到,寧可當成有)。 */
function paintsItself(element: Element, corner: Corner): boolean {
  const style = getComputedStyle(element)
  if (PAINTED_TAGS.has(element.tagName) || !transparent(style.backgroundColor) || style.backgroundImage !== 'none') return true
  if (SIDES[corner].some((side) => parseFloat(style[`border${side}Width`]) > 0 && !transparent(style[`border${side}Color`]))) return true
  return ['::before', '::after'].some((pseudo) => {
    const drawn = getComputedStyle(element, pseudo)
    return drawn.content !== 'none' && drawn.content !== 'normal' && (!transparent(drawn.backgroundColor) || drawn.backgroundImage !== 'none')
  })
}
const paintsAnyCorner = (element: Element) => CORNERS.some(([corner]) => paintsItself(element, corner))

/** 兩側內距不小於外框的半徑、自己也沒有畫東西 = 裡面的內容碰不到角(上下捲到邊也一樣)。 */
function clearsCorners(padded: Element | null, frames: HTMLElement[]): boolean {
  if (!padded) return false
  const style = getComputedStyle(padded), radius = Math.max(0, ...frames.map((frame) => parseFloat(getComputedStyle(frame).borderBottomLeftRadius)))
  return Math.min(parseFloat(style.paddingLeft), parseFloat(style.paddingRight)) >= radius && !paintsAnyCorner(padded)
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

/** 內容有沒有比外框還大(視窗很矮、或有東西擺到外框外)。往上、往左超出的不算進 scrollHeight / scrollWidth,只看直接子元素。 */
function overflowsFrame(frame: HTMLElement): boolean {
  if (frame.scrollHeight - frame.clientHeight > 1 || frame.scrollWidth - frame.clientWidth > 1) return true
  const { top, left } = frame.getBoundingClientRect()
  return [...frame.children].some((child) => { const box = child.getBoundingClientRect(); return box.width > 0 && box.height > 0 && (box.top < top - 1 || box.left < left - 1) })
}

/** 自己會處理角的捲動區:ScrollArea 的捲動層、標了 `data-corner-own` 的 SurfaceBody 與捲軸 */
const OWN_CORNERS = '[data-radix-scroll-area-viewport], [data-corner-own]'
/** 看超過這麼多個元素還沒看完,就當成角上有東西(照舊由外框裁),不拖慢打開 */
const LOOK_CAP = 1500

/**
 * 四個角的圓弧外側有沒有畫東西。伸進圓弧外側的元素記進 `seen`。沒伸進去的也往裡看:有內距的標題列裡,貼邊的進度條是絕對定位的。
 * 自己會處理角的捲動區不往裡看;別的捲動層貼到角時,裡面會變,一律當成有。
 */
function paintsCorners(frame: HTMLElement, seen: Set<Element>): boolean {
  const outer = frame.getBoundingClientRect(), edge = getComputedStyle(frame)
  const corners = CORNERS.map(([name, x, y]) => {
    const wide = parseFloat(edge[`border${x}Width`]), tall = parseFloat(edge[`border${y}Width`]), radius = parseFloat(edge[`border${y}${x}Radius`]) - Math.max(wide, tall)
    const reaches = (box: DOMRect, insetX = 0, insetY = 0) => {
      const dx = Math.max(0, insetX + (x === 'Left' ? box.left - outer.left : outer.right - box.right) - wide), dy = Math.max(0, insetY + (y === 'Top' ? box.top - outer.top : outer.bottom - box.bottom) - tall)
      return dx < radius && dy < radius && Math.hypot(radius - dx, radius - dy) > radius + 0.3
    }
    return { name, x, y, reaches }
  })
  let looked = 0
  const walk = (parent: Element): boolean => [...parent.children].some((child) => {
    if (++looked > LOOK_CAP) return true
    const box = child.getBoundingClientRect(), own = child.matches(OWN_CORNERS)
    if (box.width > 0 && box.width <= 1 && box.height <= 1) return false // 只給讀屏念的(sr-only):裁成 1×1,看不到
    const reached = box.width > 0 && box.height > 0 ? corners.filter(({ reaches }) => reaches(box)) : []
    if (reached.length > 0) {
      seen.add(child)
      const style = getComputedStyle(child)
      if (style.visibility !== 'hidden') {
        if (reached.some(({ name }) => paintsItself(child, name))) return true
        if (!own && /auto|scroll/.test(style.overflowY + style.overflowX)) return true
        const text = [...child.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim())
        if (text && reached.some(({ x, y, reaches }) => reaches(box, parseFloat(style[`padding${x}`]), parseFloat(style[`padding${y}`])))) return true
      }
    }
    return !own && walk(child)
  })
  return walk(frame)
}

/**
 * 浮層外框的 ref(Dialog / Popover / HoverCard / DropdownMenu / 決策卡)。四個角上沒有畫東西、內容也沒有比外框大時標 `data-corners-free`,
 * 外框就不裁圓角(styles/base.css「浮層外框」)。大小、捲動區以外的元素增減、角上那幾個元素的 class / style 變了就重看;滑過才出現的底色看不到。
 */
export function useOverlayFrame() {
  const stop = React.useRef<(() => void) | null>(null)
  return React.useCallback((frame: HTMLElement | null) => {
    stop.current?.()
    stop.current = null
    if (!frame || typeof ResizeObserver === 'undefined') return
    let seen = new Set<Element>()
    const measure = () => {
      seen = new Set()
      frame.toggleAttribute('data-corners-free', !overflowsFrame(frame) && !paintsCorners(frame, seen))
      look.disconnect()
      for (const element of [frame, ...seen]) look.observe(element, { attributeFilter: ['class', 'style', 'hidden', 'data-state', 'data-corner-own'] })
    }
    const size = new ResizeObserver(measure), look = new MutationObserver(measure)
    const watch = () => { size.disconnect(); for (const box of [frame, ...frame.children]) size.observe(box) }
    // 換掉的東西在捲動區裡就不用看(虛擬清單每捲一下都在換)
    const tree = new MutationObserver((records) => { if (records.some(({ target }) => !(target as Element).closest(OWN_CORNERS))) watch() })
    // 底色用漸變換上的:class 變的那一刻還是舊顏色,走完再看一次
    const onFade = (event: TransitionEvent) => { if (seen.has(event.target as Element)) measure() }
    frame.addEventListener('transitionend', onFade)
    watch()
    tree.observe(frame, { childList: true, subtree: true })
    stop.current = () => { size.disconnect(); look.disconnect(); tree.disconnect(); frame.removeEventListener('transitionend', onFade) }
  }, [])
}
