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
/** 裡面有 `position: fixed` 的東西(styles/base.css「圓角外框裡的捲動內容自己切角」同一份清單;拖曳套件給讀屏念的那一塊 1×1、看不到,不算) */
const HOLDS_FIXED = "[data-radix-popper-content-wrapper], .fixed, [class*=':fixed'], [class*='!fixed'], [class*='fixed!'], [style*='position: fixed']:not([data-row-drag-handle], [data-fixed-origin-probe], [id^='DndLiveRegion'])"
/** 裡面有這些時外框暫時自己裁:fixed 的東西,或內容還沒接手切角(下面 `notch`) */
const CLIPS_FOR_NOW = `${HOLDS_FIXED}, [data-corner-wait]`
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
/** 產品在這個外框上自己用了 `::before` / `::after`(墊底色、色條、淡出):一律不接手,外框照舊自己裁圓角。要在我們畫上去之前問:我們自己也用這兩層。 */
export function productPseudo(box: Element): boolean {
  if (box.hasAttribute('data-product-pseudo')) return true
  const { content } = getComputedStyle(box, '::before')
  return !box.matches('[data-corner-cover], [data-corner-cap]') && content !== 'none' && content !== 'normal'
}
const paintsAnyCorner = (element: Element) => CORNERS.some(([corner]) => paintsItself(element, corner))

/** 裡面自己就是一個捲動區的:超出它的東西由它裁掉,不用往下看 */
const CLIPS_INSIDE = '[data-radix-scroll-area-viewport], [data-datatable-hscroll]'
/** 看超過這麼多個元素就不看了:內容每次變高都要重看一遍 */
const BLEED_CAP = 2000
/** 內容有沒有伸進兩側的內距(負外距、滿版的列),而且畫得出東西。`view` = 捲動區的範圍;只看左右,上下捲著捲著就會到邊。 */
function bleeds(padded: Element, view: DOMRect, radius: number): boolean {
  const left = view.left + radius - 0.5, right = view.right - radius + 0.5
  const outside = (box: DOMRect) => box.width > 1 && box.height > 1 && (box.left < left || box.right > right)
  const clippedBy = (parent: Element): boolean => parent !== padded && ((getComputedStyle(parent).overflowX !== 'visible' && !outside(parent.getBoundingClientRect())) || (!!parent.parentElement && clippedBy(parent.parentElement)))
  const draws = (element: Element) => getComputedStyle(element).visibility !== 'hidden' && (paintsAnyCorner(element)
    || [...element.classList].some((token) => !layoutOnly(token)) || [...element.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim()))
  let looked = 0
  const inside = (parent: Element): boolean => {
    let clipped: boolean | undefined
    for (const child of parent.children) {
      if (++looked > BLEED_CAP) return true // 內容太多就不看完,當成會:切了不會少畫東西
      if (outside(child.getBoundingClientRect())) {
        clipped ??= clippedBy(parent)
        if (clipped) return false
        if (draws(child)) return true
      }
      if (!(child instanceof SVGElement) && !child.matches(CLIPS_INSIDE) && inside(child)) return true
    }
    return false
  }
  return inside(padded)
}

/** 兩側內距不小於外框的半徑、自己也沒有畫東西 = 裡面的內容碰不到角(上下捲到邊也一樣)。 */
function clearsCorners(padded: Element | null, frames: HTMLElement[]): boolean {
  if (!padded) return false
  const style = getComputedStyle(padded)
  return Math.min(parseFloat(style.paddingLeft), parseFloat(style.paddingRight)) >= largestRadius(frames) && !paintsAnyCorner(padded)
}
const largestRadius = (frames: HTMLElement[]) => Math.max(0, ...frames.map((frame) => parseFloat(getComputedStyle(frame).borderBottomLeftRadius)))
/** 同上,再加「捲過去也碰不到」:不能橫著捲(捲過去內距就不在邊上了)、裡面也沒有伸進內距的東西。 */
function staysClear(padded: Element | null, frames: HTMLElement[], scroller: HTMLElement): boolean {
  return scroller.scrollWidth - scroller.clientWidth <= 1 && clearsCorners(padded, frames) && !!padded && !bleeds(padded, scroller.getBoundingClientRect(), largestRadius(frames))
}

/** 捲動區的四個角各貼到多圓的外框(px);沒貼到、或外框自己在裁圓角(浮層外框的條件不成立)= 0。外框的半徑扣掉框線 = 內緣的半徑;
 *  外框就是捲動區自己的外層(ScrollArea 的 Root)時不扣:原本裁內容的是捲動區照抄 Root 的那個半徑。
 *  `bare` = 有哪個角沒有東西蓋住(外框沒標 `data-corner-cover`),要由內容自己切。 */
function cornerRadii(scroller: HTMLElement, frames: HTMLElement[]): { radii: Record<string, number>; bare: boolean } {
  const inner = scroller.getBoundingClientRect(), radii: Record<string, number> = {}
  let bare = false
  for (const frame of frames) {
    const outer = frame.getBoundingClientRect(), style = getComputedStyle(frame)
    // 外框只是暫時自己裁時量法不變:讓它改回來的那一刻,沒有東西會叫這裡重量
    if (style.overflowX !== 'visible' && !((!frame.classList.contains(OVERLAY_FRAME_CLASS) || frame.hasAttribute('data-corners-free')) && frame.querySelector(CLIPS_FOR_NOW))) continue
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

/** 沒貼到角(全是 0)就不寫:寫了會讓整個內容重算一次樣式 */
const setCorners = (element: HTMLElement, name: string, value: string) => { if (/[1-9]/.test(value)) setVar(element, name, value); else if (element.style.getPropertyValue(name)) element.style.removeProperty(name) }

/** 等著量的捲動區。同一輪全部讀完才一起寫:一個寫完換下一個讀,每一個都要整棵重算一次樣式。畫出來之前就會跑完 */
const due = new Set<() => () => void>()
const later = (measure: () => () => void) => {
  if (due.size === 0) queueMicrotask(() => { const all = [...due]; due.clear(); for (const write of all.map((read) => read())) write() })
  due.add(measure)
}

/** 貼到的角變了就重量:掛上、捲動區或外框大小改變(頁尾收起時捲動區大小不變,卻變成貼到下緣的角)、外框的屬性改變(只換圓角、大小沒變也算)。
 *  `read` 只讀,回傳要寫的事。 */
function watchCorners(scroller: HTMLElement, root: HTMLElement | null, content: HTMLElement, read: (corners: [string, string][], bare: boolean) => () => void): (() => void) | undefined {
  if (typeof ResizeObserver === 'undefined') return
  const frames = framesOf(scroller)
  const measure = () => {
    const { radii, bare } = cornerRadii(scroller, frames), corners = CORNERS.map(([name]): [string, string] => [name, `${radii[name] ?? 0}px`])
    const write = read(corners, bare), [tl, tr, br, bl] = corners.map(([, radius]) => radius)
    // `root` = ScrollArea 的 Root。焦點框圖層畫在它上面,外框不裁了,框的角要跟著外框圓;它自己有圓角時照它自己的
    const ring = root && parseFloat(getComputedStyle(root).borderTopLeftRadius) === 0 ? `${tl} ${tr} ${br} ${bl}` : ''
    return () => {
      write()
      if (!root) return
      setCorners(root, '--corner-ring', ring)
      // 捲軸也畫在外層,捲到頂、底時滑塊的一端會露出圓角外:直的切右邊兩個角、橫的切下面兩個角
      setCorners(root, '--corner-bar-y', `0px ${tr} ${br} 0px`)
      setCorners(root, '--corner-bar-x', `0px 0px ${br} ${bl}`)
    }
  }
  const changed = () => later(measure), size = new ResizeObserver(changed), look = new MutationObserver(changed)
  for (const box of [scroller, content, ...frames]) size.observe(box) // 內容:變寬到可以橫著捲、多出滿版的一列時,碰不碰得到角會變
  for (const frame of frames) look.observe(frame, { attributes: true })
  return () => { due.delete(measure); size.disconnect(); look.disconnect() }
}

/** 沒有打開動畫時,換手前等多久(為什麼要等:styles/base.css「圓角外框裡的捲動內容自己切角」) */
const HANDOVER_MS = 150
/** 打開動畫已經播完的外框:字早就畫好了,不用再等上面那一段 */
const arrived = new WeakSet<Element>()
/** 讓 `content` 照貼到的角切;`clear()` 為真 = 內容碰不到角、不切。四個角已經有東西蓋住(`data-corner-cover`)也不切。
 *  剛要切的時候先標 `data-corner-wait`,外框照舊裁;等畫面停下來才換手,換手時兩邊疊兩格,中間沒有一刻是兩邊都不裁的。 */
function notch(scroller: HTMLElement, root: HTMLElement | null, content: HTMLElement, clear: () => boolean): (() => void) | undefined {
  let axes = 'y', frame = 0, timer = 0
  const settle = () => { cancelAnimationFrame(frame); window.clearTimeout(timer); frame = 0; if (content.hasAttribute('data-corner-wait')) content.removeAttribute('data-corner-wait') }
  // 先切好,外框多裁兩格再放手:剛掛上的位移要下一格才跟得上捲動,同一刻放手的話,正在捲時會有一格露出直角
  const take = () => { content.setAttribute('data-corner-notch', axes); frame = requestAnimationFrame(() => { frame = requestAnimationFrame(settle) }) }
  const wait = () => {
    if (frame) return
    content.setAttribute('data-corner-wait', '')
    frame = requestAnimationFrame(() => { frame = requestAnimationFrame(() => { timer = window.setTimeout(take, framesOf(scroller).some((outer) => arrived.has(outer)) ? 0 : HANDOVER_MS) }) })
  }
  const unwatch = watchCorners(scroller, root, content, (corners, bare) => {
    const cut = bare && !clear(), axis = cut && scroller.scrollWidth - scroller.clientWidth > 1 ? 'xy' : 'y', view = getComputedStyle(scroller), size = [['w', view.width], ['h', view.height]]
    return () => {
      axes = axis
      // 要切時四個都寫,包括 0:不寫的會繼承外面那一層捲動區的
      for (const [name, value] of [...corners, ...size]) { if (cut) setVar(content, `--corner-${name}`, value); else if (content.style.getPropertyValue(`--corner-${name}`)) content.style.removeProperty(`--corner-${name}`) }
      if (!cut) { settle(); if (content.hasAttribute('data-corner-notch')) content.removeAttribute('data-corner-notch') }
      else if (!content.hasAttribute('data-corner-notch')) wait()
      else if (content.getAttribute('data-corner-notch') !== axis) content.setAttribute('data-corner-notch', axis)
    }
  })
  return () => { unwatch?.(); settle() }
}

/**
 * 捲動區貼到圓角外框的角時,讓捲動內容(`scroller` 的第一個子元素,要包住全部內容,裡面是 `[data-corner-window] > [data-corner-track]` 兩層)自己切掉那幾個角。
 * 內容整個包在兩側有內距的一層裡、捲到哪裡都碰不到角(DialogBody)、或 ScrollArea 標了 `data-corner-clear` = 碰不到角、不切:內容一切角,裡面別的捲動區開始捲又要等。
 * 只量半徑與貼到哪幾個角;切角跟著捲動走是 CSS 的事,不聽捲動事件。
 */
export function useCornerNotch(scroller: HTMLElement | null) {
  React.useLayoutEffect(() => {
    const content = scroller?.firstElementChild
    if (!scroller || !(content instanceof HTMLElement)) return
    const track = content.querySelector(':scope > [data-corner-window] > [data-corner-track]')
    if (!track) return
    const root = scroller.parentElement
    // 產品自己用了偽元素的:浮層外框會照舊裁(`whatToFix`),內容就不切,疊放順序才跟原本一樣
    const leftAlone = () => !!root && productPseudo(root) && !!root.parentElement?.closest(CORNER_FRAME)?.classList.contains(OVERLAY_FRAME_CLASS)
    return notch(scroller, root, content, () => !!root?.hasAttribute('data-corner-clear') || leftAlone() || staysClear(track.childElementCount === 1 ? track.firstElementChild : null, framesOf(scroller), scroller))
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
/** 自己就是捲動層的主體:沒有內容包層可以切角,裡面有滿版的東西時由外框裁 */
const BODY = "[data-slot='surface-body']"
/** 裡面有這些才需要不裁;沒有捲動區的浮層不裁也沒有好處,一律照舊 */
const SCROLLERS = "[data-radix-scroll-area-viewport], [data-slot='surface-body'], [data-datatable-hscroll], textarea"
/** 滑過、選取這類條件成立才畫到盒子外(陰影、位移、縮放、濾鏡),現在的樣子看不出來:`hover:shadow-lg`、`data-[state=open]:scale-105` */
const SPILLS_LATER = /(?:^|\s)[^\s:]+:(?:\S*:)?!?-?(?:shadow|drop-shadow|blur|backdrop|translate|scale|rotate|skew|\[(?:box-shadow|filter|transform|translate|scale):)/
/** 陰影最多往外暈這麼多(tokens/elevation 最大一級) */
const SHADOW_REACH = 48
/** 看超過這麼多個元素還沒看完,就照舊由外框裁,不拖慢打開 */
const LOOK_CAP = 600

/** 只管排版與文字的類名。貼到角的元素類名全是這些 = 之後也不會上色;產品自己的類名(`my-header`)看不出來,不算 */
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

/** 標題列、頁尾,以及元件自己畫的固定一列(CommandInput 的搜尋列、ProfileCard 的上下兩段,標 `data-corner-part`) */
const PARTS = "[data-slot='surface-header'], [data-slot='surface-footer'], [data-corner-part]"
/** DS 自己的滿版提示條(Alert):裡面沒有捲動區,貼到角時裁它自己就好 */
const BANNER = '[data-corner-banner]'
/** 要替哪個元素寫什麼 style 才不會露角 */
type Fixes = Map<HTMLElement, Map<string, string>>
/** 看的時候記下來的:`corner` 貼到角的元素(變色也要重看);`closed` 沒往裡看的元素,它們裡面怎麼變都不影響角 */
type Seen = { corner: Set<Element>; closed: Set<Element> }
/** 內容有沒有比外框還大(視窗很矮,或有東西擺到外框外)。 */
const overflowsFrame = (frame: HTMLElement) => frame.scrollHeight - frame.clientHeight > 1 || frame.scrollWidth - frame.clientWidth > 1
/**
 * 外框自己有沒有用偽元素畫東西(壓在邊上的箭頭、整塊蓋色),或替子元素寫了會畫到外面的類名。不認得的類名本身不算:產品常拿來找元素,沒有樣式。
 * `::before` 是 DS 的陰影那一層(elevation-200-apart),大小跟外框一樣才是它(比沒縮放的大小:淡入動畫正在縮放)。
 */
function frameDraws(frame: HTMLElement): boolean {
  if ([...frame.classList].some((token) => { const [when] = splitClass(token); return /(?:^|:)(?:before|after)(?:$|:)/.test(when) || (/&[>_ ]|\*/.test(when) && !layoutOnly(token)) })) return true
  return ['::before', '::after'].some((part) => {
    const drawn = getComputedStyle(frame, part)
    if (drawn.content === 'none' || drawn.content === 'normal') return false
    const shadow = part === '::before' && frame.classList.contains('elevation-200-apart') && Math.abs(parseFloat(drawn.width) - frame.offsetWidth) <= 8 && Math.abs(parseFloat(drawn.height) - frame.offsetHeight) <= 8
    return !shadow
  })
}
const radiusName = { tl: 'border-top-left-radius', tr: 'border-top-right-radius', br: 'border-bottom-right-radius', bl: 'border-bottom-left-radius' } as const

/**
 * 外框不裁圓角時,裡面會不會有東西露出來。一個一個看捲動區以外的元素;回 null = 會,照舊由外框裁。
 * - 沒貼到角的:放什麼都可以,只要不畫到外框外(陰影、濾鏡、超出外框)。自己裁得住的(DataTable 的捲動層)不看裡面。
 * - 貼到角的:ScrollArea 與兩側有內距的 SurfaceBody 自己會處理;標題列、頁尾與容器要只有排版類名、沒畫東西。
 *   滑過才上色的列、產品自己的類名現在看不出來,一律當成會露。
 * - 例外兩種,回傳要替它寫的 style:自己有底色、裡面是捲動區的欄(例:對話框右欄 `border-l bg-*`)加上同一個圓角 —— 圓角不是裁切,開始捲不用等;
 *   DS 的滿版提示條裡面沒有捲動區,直接裁它自己。
 */
function whatToFix(frame: HTMLElement, seen: Seen): Fixes | null {
  const outer = frame.getBoundingClientRect(), edge = getComputedStyle(frame), fixes: Fixes = new Map()
  const corners = CORNERS.map(([name, x, y]) => {
    const wide = parseFloat(edge[`border${x}Width`]), tall = parseFloat(edge[`border${y}Width`]), radius = parseFloat(edge[`border${y}${x}Radius`]) - Math.max(wide, tall)
    const away = (box: DOMRect) => [(x === 'Left' ? box.left - outer.left : outer.right - box.right) - wide, (y === 'Top' ? box.top - outer.top : outer.bottom - box.bottom) - tall]
    return {
      name, x, y, radius,
      reaches: (box: DOMRect, padX = 0, padY = 0) => {
        const [dx, dy] = away(box).map((d, k) => Math.max(0, d) + (k ? padY : padX))
        return dx < radius && dy < radius && Math.hypot(radius - dx, radius - dy) > radius + 0.3
      },
      fills: (box: DOMRect) => away(box).every((d) => Math.abs(d) < 0.6) && box.width >= radius && box.height >= radius,
    }
  })
  let looked = 0
  // 自己裁得住的元素裡,有沒有東西的定位跳出它:往下找到第一層有定位的為止
  const escapes = (parent: Element): boolean => [...parent.children].some((child) => {
    if (++looked > LOOK_CAP) return true
    const { position, display, width } = getComputedStyle(child)
    return display !== 'none' && (position === 'absolute' || position === 'fixed' ? parseFloat(width) > 1 : position === 'static' && escapes(child))
  })
  const safe = (element: Element): boolean => {
    if (++looked > LOOK_CAP) return false
    const box = element.getBoundingClientRect()
    if (box.width > 0 && box.width <= 1 && box.height <= 1) return true // 只給讀屏念的(sr-only):裁成 1×1,看不到
    // 現在是 0 寬、0 高或縮到 0,但有顏色(進度條、展開動畫):會長到裝它的那一塊那麼大,那一塊貼到角就當成會露
    if (box.width === 0 || box.height === 0) {
      const { display, position } = getComputedStyle(element), holder = position === 'absolute' && element instanceof HTMLElement ? element.offsetParent : element.parentElement
      if (display !== 'none' && display !== 'contents' && holder && corners.some(({ reaches }) => reaches(holder.getBoundingClientRect())) && paintsAnyCorner(element)) return false
    }
    // 離外框四邊超過最大那一級陰影的範圍:自己畫什麼都出不去,不用讀樣式(讀樣式最花時間)
    if (box.top - outer.top > SHADOW_REACH && box.left - outer.left > SHADOW_REACH && outer.right - box.right > SHADOW_REACH && outer.bottom - box.bottom > SHADOW_REACH) return element instanceof SVGElement || children(element)
    const style = getComputedStyle(element)
    if (style.display === 'none') return true
    const own = element.matches(OWN_CORNERS), area = !own && !!element.querySelector(':scope > [data-radix-scroll-area-viewport]')
    if (box.width > 0 && box.height > 0 && style.visibility !== 'hidden') {
      if (style.boxShadow !== 'none' || style.filter !== 'none' || SPILLS_LATER.test(element.getAttribute('class') ?? '')) { seen.corner.add(element); return false }
      if (box.top < outer.top - 1 || box.left < outer.left - 1 || box.right > outer.right + 1 || box.bottom > outer.bottom + 1) return false
      const reached = corners.filter(({ reaches }) => reaches(box))
      // 自己裁得住(DataTable 的捲動層、產品的 `overflow-auto`)又沒貼到角:裡面的東西畫不出它的範圍
      if (reached.length === 0 && !own && !area && style.overflowX !== 'visible' && style.overflowY !== 'visible' && (style.position !== 'static' || !escapes(element))) { seen.closed.add(element); return true }
      if (reached.length > 0) {
        seen.corner.add(element)
        const scrolls = /auto|scroll/.test(style.overflowX + style.overflowY)
        if (scrolls && !own) return false
        const painted = reached.filter(({ name }) => paintsItself(element, name))
        // 捲動區自己有底色時不加圓角:它的外層一圓,就變成「圓角 + 裁切」
        if (area && productPseudo(element)) return false
        if (own || area) return painted.length === 0 && !(element.matches(BODY) && bleeds(element, box, Math.max(...corners.map(({ radius }) => radius))))
        if ([...element.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim()) && reached.some(({ x, y, reaches }) => reaches(box, parseFloat(style[`padding${x}`]), parseFloat(style[`padding${y}`])))) return false
        const edges = element instanceof HTMLElement && reached.every(({ fills }) => fills(box))
        if (edges && element.matches(BANNER)) {
          // 只在貼到角的那幾邊剛好裁齊,其他邊往外放 9px:停在半個像素時那些邊才不會變模糊
          const at = (name: Corner) => { const hit = reached.find((corner) => corner.name === name); return hit ? `${hit.radius}px` : '0px' }, on = (side: string) => (reached.some(({ name }) => SIDES[name].some((s) => s === side)) ? '0px' : '-9px')
          fixes.set(element, new Map([['clip-path', `inset(${on('Top')} ${on('Right')} ${on('Bottom')} ${on('Left')} round ${at('tl')} ${at('tr')} ${at('br')} ${at('bl')})`]]))
          return true
        }
        const classes = [...element.classList], pseudo = ['::before', '::after'].some((part) => { const { content } = getComputedStyle(element, part); return content !== 'none' && content !== 'normal' })
        if (painted.length > 0) {
          const column = edges && !element.matches(PARTS) && !!element.querySelector(SCROLLERS) && style.overflowX === 'visible' && !pseudo && style.backgroundImage === 'none'
            && classes.every((token) => layoutOnly(token) || /^bg-(?!gradient|linear|radial|conic|\[url)/.test(token))
            && reached.every(({ name }) => parseFloat(style.getPropertyValue(radiusName[name])) === 0 && SIDES[name].every((side) => parseFloat(style[`border${side}Width`]) === 0))
          if (!column) return false
          fixes.set(element as HTMLElement, new Map(reached.map(({ name, radius }) => [radiusName[name], `${radius}px`])))
        } else if (pseudo || !classes.every(layoutOnly)) return false
      }
    }
    if (own || area) { seen.closed.add(element); return true }
    return element instanceof SVGElement || children(element)
  }
  const children = (parent: Element) => [...parent.children].every(safe)
  if (!frame.querySelector(SCROLLERS) || frameDraws(frame) || !children(frame)) return null
  return fixes
}

const SETTLED = ['transitionend', 'transitioncancel', 'animationend', 'animationcancel']

/** 浮層外框的 class(取代 `overflow-hidden`)。跟 `data-corner-frame`、`useOverlayFrame()` 的 ref 三個一起用;浮層裡的捲動區開始捲要不要等主執行緒,由這三個決定。 */
export const OVERLAY_FRAME_CLASS = 'overlay-frame'

/**
 * 浮層外框的 ref(Dialog / Popover / HoverCard / DropdownMenu / 決策卡)。不裁圓角也不會有東西露出來時標 `data-corners-free`,
 * 外框就不裁(styles/base.css「浮層外框」)。大小、捲動區以外的元素增減、它們的 class / style / hidden 變了、漸變或動畫停下來,就重看。
 * 打開時先照舊裁,打開動畫播完、瀏覽器閒下來才看:點下去到看得到不會變慢;動畫途中換的話,量到的是縮小的大小,字也會停在途中的高低(1.25 倍、頁面忙的時候差一個像素)。已經不裁的,一有變動就在畫出來之前重看,不會先露一下。
 */
export function useOverlayFrame() {
  const stop = React.useRef<(() => void) | null>(null)
  return React.useCallback((frame: HTMLElement | null) => {
    stop.current?.()
    stop.current = null
    if (!frame || typeof ResizeObserver === 'undefined') return
    let given: Fixes = new Map() // 這支寫上去的 style;不需要了就收回
    const apply = (wanted: Fixes) => {
      for (const [element, styles] of given) for (const name of styles.keys()) if (!wanted.get(element)?.has(name)) element.style.removeProperty(name)
      for (const [element, styles] of wanted) for (const [name, value] of styles) setVar(element, name, value)
      given = wanted
    }
    let seen: Seen = { corner: new Set(), closed: new Set() }
    const measure = () => {
      cancel()
      look.disconnect()
      apply(new Map()) // 先收回再看:看的是元素本來的樣子
      seen = { corner: new Set(), closed: new Set() }
      const wanted = overflowsFrame(frame) ? null : whatToFix(frame, seen)
      apply(wanted ?? new Map())
      // 不裁之後大小會變(最小高度被寫成 auto)= 照舊裁:不然變大 → 重量 → 又裁 → 變小 → 重量,每一格來回換,頁面停不下來。
      // 每次重量都重新試一次,放得下了就又不裁
      const span = () => `${frame.offsetWidth} ${frame.offsetHeight}`
      frame.removeAttribute('data-corners-free')
      const clipped = wanted && span()
      frame.toggleAttribute('data-corners-free', wanted !== null)
      if (wanted && clipped !== span()) { frame.removeAttribute('data-corners-free'); apply(new Map()) }
      look.observe(frame, { subtree: true, attributeFilter: ['class', 'style', 'hidden', 'data-corner-own'] })
    }
    let waiting = 0, next = 0
    const idle = typeof requestIdleCallback === 'function'
    const cancel = () => { cancelAnimationFrame(next); if (waiting) (idle ? cancelIdleCallback : clearTimeout)(waiting); waiting = next = 0 }
    // 正在進場的動畫;無限循環的、只管陰影換手的那一條(比進場長一倍)不等
    const entering = () => frame.getAnimations().filter((animation) => animation.playState === 'running' && animation.effect?.getComputedTiming().endTime !== Infinity && (animation as CSSAnimation).animationName !== 'overlay-own-shadow')
    let gone = false
    const whenStill = () => {
      const playing = entering()
      if (playing.length === 0) return measure()
      void Promise.allSettled(playing.map(({ finished }) => finished)).then(() => { waiting = 0; arrived.add(frame); if (!gone) changed() })
    }
    // 先等一格:閒置的空檔可能排在第一格畫出來之前
    const wait = () => { next = 0; waiting ||= idle ? requestIdleCallback(whenStill, { timeout: 500 }) : window.setTimeout(whenStill, 200) }
    const changed = () => {
      if (frame.hasAttribute('data-corners-free')) measure()
      else if (!waiting) next ||= requestAnimationFrame(wait)
    }
    // 捲動區裡面怎麼變都不用看(虛擬清單每捲一下都在換)。捲動區自己:ScrollArea 的 style 是切角與捲軸在寫,也不用看
    const matters = (target: Element, attribute?: string | null) => {
      if (attribute === 'style' && (target.matches(OWN_CORNERS) || seen.closed.has(target)) && !target.matches('[data-corner-own]')) return false
      for (let up = target === frame ? null : target.parentElement; up && up !== frame; up = up.parentElement) if (seen.closed.has(up) || up.matches(OWN_CORNERS)) return false
      return true
    }
    const size = new ResizeObserver(changed)
    const look = new MutationObserver((records) => { if (records.some(({ target, attributeName }) => matters(target as Element, attributeName))) changed() })
    // 外面那一層也看:高度上限寫在它身上時,不裁的外框撐著不縮,自己的大小不會變
    const watch = () => { size.disconnect(); for (const box of [frame.parentElement, frame, ...frame.children]) if (box) size.observe(box) }
    // SurfaceBody 自己切不了角:裡面多一列滿版的,也要重看
    const added = (target: Element) => target.closest(OWN_CORNERS)?.matches(BODY) || (!seen.closed.has(target) && !target.matches(OWN_CORNERS) && matters(target))
    const tree = new MutationObserver((records) => { if (records.some(({ target }) => added(target as Element))) watch() })
    // 漸變、動畫從中間滑到角上時,過程中沒有屬性改變可以聽;停下來再看一次。只換顏色的,只有本來就貼到角的才要看
    const settled = (event: Event) => {
      const target = event.target as Element, property = (event as TransitionEvent).propertyName
      if (target === frame) { if (!frame.hasAttribute('data-corners-free')) changed() } // 淡入做完:放大途中看不準的再看一次
      else if ((!property || !/color|fill|stroke|opacity|shadow/.test(property) || seen.corner.has(target)) && matters(target)) changed()
    }
    for (const name of SETTLED) frame.addEventListener(name, settled)
    watch()
    tree.observe(frame, { childList: true, subtree: true })
    stop.current = () => { gone = true; cancel(); size.disconnect(); look.disconnect(); tree.disconnect(); for (const name of SETTLED) frame.removeEventListener(name, settled); apply(new Map()) }
  }, [])
}
