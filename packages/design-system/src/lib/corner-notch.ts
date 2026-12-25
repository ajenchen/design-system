/**
 * @internal — 捲動區貼到圓角外框時自己切角的量測,加上浮層外框要不要裁圓角的判斷。只給 ScrollArea、SurfaceBody 與浮層元件用;產品用這些元件就有。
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
 *  外框就是捲動區自己的外層(ScrollArea 的 Root)時不扣:原本裁內容的是捲動區照抄 Root 的那個半徑。
 *  `bare` = 有哪個角沒有東西蓋住(外框沒標 `data-corner-cover`),要由內容自己切。 */
function cornerRadii(scroller: HTMLElement, frames: HTMLElement[]): { radii: Record<string, number>; bare: boolean } {
  const inner = scroller.getBoundingClientRect(), radii: Record<string, number> = {}
  let bare = false
  for (const frame of frames) {
    const outer = frame.getBoundingClientRect(), style = getComputedStyle(frame)
    if (style.overflowX !== 'visible') continue
    for (const [name, x, y] of CORNERS) {
      const wide = parseFloat(style[`border${x}Width`]), tall = parseFloat(style[`border${y}Width`])
      const near = (side: 'Left' | 'Right' | 'Top' | 'Bottom', border: number) => {
        const key = side.toLowerCase() as 'left' | 'right' | 'top' | 'bottom'
        return Math.abs(Math.abs(inner[key] - outer[key]) - border) < 1 // 小數倍率時兩邊的邊緣各自捨入
      }
      const radius = parseFloat(style[`border${y}${x}Radius`]) - (frame === scroller.parentElement ? 0 : Math.max(wide, tall))
      if (radii[name] || radius <= 0 || !near(x, wide) || !near(y, tall)) continue
      radii[name] = radius
      bare ||= !frame.hasAttribute('data-corner-cover')
    }
  }
  return { radii, bare }
}

export const setVar = (element: HTMLElement, name: string, value: string) => { if (element.style.getPropertyValue(name) !== value) element.style.setProperty(name, value) }

/** 貼到的角變了就重量:掛上、捲動區或外框大小改變(頁尾收起時捲動區大小不變,卻變成貼到下緣的角)、外框的屬性改變(只換圓角、大小沒變也算)。 */
function watchCorners(scroller: HTMLElement, root: HTMLElement | null, onChange: (corners: [string, string][], bare: boolean) => void): (() => void) | undefined {
  if (typeof ResizeObserver === 'undefined') return
  const frames = framesOf(scroller)
  const measure = () => {
    const { radii, bare } = cornerRadii(scroller, frames), corners = CORNERS.map(([name]): [string, string] => [name, `${radii[name] ?? 0}px`])
    onChange(corners, bare)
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

/** 讓 `content` 照貼到的角切;`clear()` 為真 = 內容碰不到角、不切。四個角已經有東西蓋住(`data-corner-cover`)也不切。 */
function notch(scroller: HTMLElement, root: HTMLElement | null, content: HTMLElement, clear: () => boolean): (() => void) | undefined {
  return watchCorners(scroller, root, (corners, bare) => {
    if (!bare || clear()) content.removeAttribute('data-corner-notch')
    else content.setAttribute('data-corner-notch', scroller.scrollWidth - scroller.clientWidth > 1 ? 'xy' : 'y')
    for (const [name, radius] of corners) setVar(content, `--corner-${name}`, radius)
    const view = getComputedStyle(scroller)
    setVar(content, '--corner-w', view.width)
    setVar(content, '--corner-h', view.height)
  })
}

/**
 * 捲動區貼到圓角外框的角時,讓捲動內容(`scroller` 的第一個子元素,要包住全部內容,裡面是 `[data-corner-window] > [data-corner-track]` 兩層)自己切掉那幾個角。
 * 內容整個包在兩側有內距的一層裡(DialogBody)、或 ScrollArea 標了 `data-corner-clear` = 碰不到角、不切:內容一切角,裡面別的捲動區開始捲又要等。
 * 只量半徑與貼到哪幾個角;切角跟著捲動走是 CSS 的事,不聽捲動事件。
 */
export function useCornerNotch(scroller: HTMLElement | null) {
  React.useLayoutEffect(() => {
    const content = scroller?.firstElementChild
    if (!scroller || !(content instanceof HTMLElement)) return
    const track = content.querySelector(':scope > [data-corner-window] > [data-corner-track]')
    if (!track) return
    return notch(scroller, scroller.parentElement, content, () => !!scroller.parentElement?.hasAttribute('data-corner-clear') || clearsCorners(track.childElementCount === 1 ? track.firstElementChild : null, framesOf(scroller)))
  }, [scroller])
}

/**
 * 浮層主體(SurfaceBody)自己就是捲動層、沒有內容包層,切不了角;兩側內距不小於外框的半徑時,內容本來就碰不到角。
 * 這時標 `data-corner-own`,浮層外框就不用裁圓角(styles/base.css「浮層外框」);使用端把內距改成 0 就不標,貼到角時照舊由外框裁。
 */
export function useBodyCorners(body: HTMLElement | null) {
  React.useLayoutEffect(() => { body?.toggleAttribute('data-corner-own', clearsCorners(body, framesOf(body))) })
}

/** 自己會處理角、也不會畫到外面的捲動區:ScrollArea 的捲動層、標了 `data-corner-own` 的 SurfaceBody 與捲軸 */
const OWN_CORNERS = '[data-radix-scroll-area-viewport], [data-corner-own]'
/** 標題列、頁尾,以及元件自己畫的固定一列(CommandInput 的搜尋列、ProfileCard 的上下兩段,標 `data-corner-part`) */
const PARTS = "[data-slot='surface-header'], [data-slot='surface-footer'], [data-corner-part]"
/** 只管排版與文字的類名。這張表以外的(底色、陰影、位移、產品自己的類名)一律當成不認得;值也要對得上,`my-header` 不是外距 */
const LENGTH = String.raw`(?:\d[\d./]*|px|auto|full|screen|fit|min|max|none|\[.*\]|\(.*\))`
const LAYOUT_CLASS = new RegExp(`^(?:${[
  'flex|inline-flex|block|grid|contents|hidden|relative|static|truncate|sr-only|outline-none|tabular-nums|shrink|grow|focus-ring-inset(?:-over-scroll)?|isolate',
  'border-divider|border-0|border-[trblxy](?:-0)?|rounded(?:-.*)?|(?:group|peer)(?:/.*)?|lucide(?:-.*)?|\\[--.*\\]',
  `(?:gap|gap-[xy]|space-[xy]|[pm][trblxyse]?|[wh]|size|(?:min|max)-[wh]|basis|flex|shrink|grow|order|z|leading|line-(?:clamp|bleed))-${LENGTH}(?:/.*)?`,
  'flex-(?:row|col|wrap|nowrap|row-reverse|col-reverse|initial)|grid-(?:cols|rows|flow)-.*|(?:col|row)-(?:span|start|end)-.*',
  '(?:items|justify|content|self|place)-(?:(?:items|self|content)-)?(?:start|end|center|between|around|evenly|baseline|stretch|normal|auto)',
  'overflow-(?:[xy]-)?(?:hidden|auto|scroll|clip|visible)|pointer-events-(?:none|auto)|select-(?:none|text|all|auto)|cursor-.*|touch-.*|will-change-.*',
  'whitespace-(?:normal|nowrap|pre.*)|break-(?:words|all|normal|keep)|text-.*|font-.*|leading-.*|tracking-.*',
].join('|')})$`)
/** 偽元素上的焦點框圖層(ScrollArea、SurfaceBody)多用到這兩個 */
const PSEUDO_LAYOUT_CLASS = /^(?:absolute|inset-0)$/

/** 類名拆成「條件」與「做什麼」:`data-[a:b]:hover:bg-x` → [`data-[a:b]:hover`, `bg-x`]。中括號裡的冒號不算。 */
function splitClass(token: string): [string, string] {
  let depth = 0, cut = -1
  for (let k = 0; k < token.length; k++) {
    if (token[k] === '[' || token[k] === '(') depth++
    else if (token[k] === ']' || token[k] === ')') depth--
    else if (token[k] === ':' && depth === 0) cut = k
  }
  return [cut < 0 ? '' : token.slice(0, cut), token.slice(cut + 1).replace(/^!|!$/g, '')]
}
const layoutOnly = (token: string) => {
  const [when, what] = splitClass(token)
  return LAYOUT_CLASS.test(what) || (/(?:^|:)(?:before|after)$/.test(when) && PSEUDO_LAYOUT_CLASS.test(what))
}
const PAINTING_STYLE = /(?:^|;)\s*(?:background|box-shadow|filter|backdrop-filter|outline|border|transform|translate|scale|rotate|inset|top|right|bottom|left|margin[\w-]*:\s*-|position:\s*(?:absolute|fixed|sticky))/

/** 會不會畫到自己的盒子外面:陰影、模糊、浮水印這類濾鏡 */
const spills = (style: CSSStyleDeclaration) => style.boxShadow !== 'none' || style.filter !== 'none'

/** 內容有沒有比外框還大(視窗很矮,或有東西擺到外框外)。 */
const overflowsFrame = (frame: HTMLElement) => frame.scrollHeight - frame.clientHeight > 1 || frame.scrollWidth - frame.clientWidth > 1

/**
 * 外框可不可以不裁圓角:裡面全是認得的東西才行 —— ScrollArea、兩側有內距的 SurfaceBody、標題列與頁尾,以及只有排版類名、裡面又全是這些的容器。
 * 看不出來的一律當成不行(照舊由外框裁,樣子不變,只是開始捲要等):滑過才上色的列、產品自己的類名、直接放內容的面板。
 * `watched` 收走過的元素,類名或 style 變了要重看。
 */
function onlyKnownParts(frame: HTMLElement, watched: Map<Element, boolean>): boolean {
  const outer = frame.getBoundingClientRect(), edge = getComputedStyle(frame)
  const corners = CORNERS.map(([name, x, y]) => {
    const wide = parseFloat(edge[`border${x}Width`]), tall = parseFloat(edge[`border${y}Width`]), radius = parseFloat(edge[`border${y}${x}Radius`]) - Math.max(wide, tall)
    return { name, reaches: (box: DOMRect) => {
      const dx = Math.max(0, (x === 'Left' ? box.left - outer.left : outer.right - box.right) - wide), dy = Math.max(0, (y === 'Top' ? box.top - outer.top : outer.bottom - box.bottom) - tall)
      return dx < radius && dy < radius && Math.hypot(radius - dx, radius - dy) > radius + 0.3
    } }
  })
  const unseen = (box: DOMRect) => box.width === 0 || box.height === 0 || (box.width <= 1 && box.height <= 1) // 後者 = 只給讀屏念的
  /** 這個元素自己:只有排版類名、角上沒畫東西、也不會畫到盒子外 */
  const plain = (element: Element, box: DOMRect) => {
    const classes = (element.getAttribute('class') ?? '').split(/\s+/).filter(Boolean)
    if (!classes.every(layoutOnly) || PAINTING_STYLE.test(element.getAttribute('style') ?? '')) return false
    return !spills(getComputedStyle(element)) && !corners.some(({ name, reaches }) => reaches(box) && paintsItself(element, name))
  }
  /** 標題列、頁尾裡面放什麼都可以,只要不畫到外框外、不貼到角:陰影、濾鏡、超出外框,或貼到角而又不只是排版 */
  const tame = (parent: Element): boolean => [...parent.children].every((child) => {
    const box = child.getBoundingClientRect()
    if (box.width > 0 && box.width <= 1 && box.height <= 1) return true
    if (!unseen(box)) {
      if (spills(getComputedStyle(child)) || /(?:^|\s)\S*:!?-?(?:shadow|drop-shadow|blur|scale|translate|rotate)-?/.test(child.getAttribute('class') ?? '')) return false
      if (box.top < outer.top - 1 || box.left < outer.left - 1 || box.right > outer.right + 1 || box.bottom > outer.bottom + 1) return false
      if (corners.some(({ reaches }) => reaches(box)) && !plain(child, box)) return false
    }
    return child instanceof SVGElement || child.matches(OWN_CORNERS) || tame(child)
  })
  const known = (element: Element): boolean => {
    const box = element.getBoundingClientRect()
    if (unseen(box)) return true
    const part = element.matches(PARTS)
    watched.set(element, part)
    if (!plain(element, box)) return false
    // ScrollArea 的外層:裡面只有捲動層與滑過才出現的捲軸,都是 DS 自己的,不用再往裡看
    if (element.matches(OWN_CORNERS) || element.querySelector(':scope > [data-radix-scroll-area-viewport]')) return true
    if (part) return tame(element)
    // 別的捲動層自己會裁內容,沒貼到角就沒事;貼到角的裡面會變,當成不行
    const { overflowX, overflowY } = getComputedStyle(element)
    if (/auto|scroll/.test(overflowX + overflowY)) return !corners.some(({ reaches }) => reaches(box))
    const text = [...element.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim())
    return !text && element.childElementCount > 0 && [...element.children].every(known)
  }
  // 寫在外框上、管子元素的類名(`[&>*]:shadow-lg`、`*:bg-x`)也要只是排版
  const onChildren = (frame.getAttribute('class') ?? '').split(/\s+/).filter((token) => /&[>_ ]|\*/.test(splitClass(token)[0]))
  return onChildren.every(layoutOnly) && [...frame.children].every(known)
}

/** 浮層外框的 class(取代 `overflow-hidden`)。跟 `data-corner-frame`、`useOverlayFrame()` 的 ref 三個一起用;浮層裡的捲動區開始捲要不要等主執行緒,由這三個決定。 */
export const OVERLAY_FRAME_CLASS = 'overlay-frame'

/**
 * 浮層外框的 ref(Dialog / Popover / HoverCard / DropdownMenu / 決策卡)。裡面全是認得的東西、內容也沒有比外框大時標 `data-corners-free`,
 * 外框就不裁圓角(styles/base.css「浮層外框」)。大小、捲動區以外的元素增減、那些元素的 class / style 變了就重看。
 */
export function useOverlayFrame() {
  const stop = React.useRef<(() => void) | null>(null)
  return React.useCallback((frame: HTMLElement | null) => {
    stop.current?.()
    stop.current = null
    if (!frame || typeof ResizeObserver === 'undefined') return
    const measure = () => {
      const watched = new Map<Element, boolean>()
      frame.toggleAttribute('data-corners-free', !overflowsFrame(frame) && onlyKnownParts(frame, watched))
      look.disconnect()
      look.observe(frame, { attributeFilter: ['class', 'style'] })
      for (const [element, subtree] of watched) look.observe(element, { subtree, attributeFilter: ['class', 'style', 'hidden', 'data-corner-own'] })
    }
    const size = new ResizeObserver(measure), look = new MutationObserver(measure)
    const watch = () => { size.disconnect(); for (const box of [frame, ...frame.children]) size.observe(box) }
    // 換掉的東西在捲動區裡就不用看(虛擬清單每捲一下都在換,捲軸滑過才出現)
    const tree = new MutationObserver((records) => { if (records.some(({ target }) => !(target as Element).closest(`${OWN_CORNERS}, :has(> [data-radix-scroll-area-viewport])`))) watch() })
    watch()
    tree.observe(frame, { childList: true, subtree: true })
    stop.current = () => { size.disconnect(); look.disconnect(); tree.disconnect() }
  }, [])
}
