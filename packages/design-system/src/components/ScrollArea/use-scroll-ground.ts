import * as React from 'react'
import { coverCorners } from '@/design-system/lib/corner-cover'
import { LOW_RESOLUTION, OVERLAY, productPseudo } from '@/design-system/lib/corner-notch'
import { groundOf, translucent, watchSurfaces } from '@/design-system/lib/surface-behind'

const px = parseFloat

/** 直角的 `inner` 有沒有從 `box` 的圓角露出來。`fromEdge` = 從框線外緣算(框線會補在最上層),並放過一個像素的邊;否則從內緣算 */
function pokesOut(inner: DOMRect, box: Element, fromEdge = false): boolean {
  const c = getComputedStyle(box), b = box.getBoundingClientRect(), w = (v: string) => (fromEdge ? 0 : px(v)), slack = fromEdge ? 1.5 : 0
  const left = inner.left - b.left - w(c.borderLeftWidth), right = b.right - w(c.borderRightWidth) - inner.right
  const top = inner.top - b.top - w(c.borderTopWidth), bottom = b.bottom - w(c.borderBottomWidth) - inner.bottom
  const outside = (x: number, y: number, radius: string) => { const r = px(radius); return r > 0 && x < r && y < r && Math.hypot(r - x, r - y) > r + slack }
  return outside(left, top, c.borderTopLeftRadius) || outside(right, top, c.borderTopRightRadius) || outside(right, bottom, c.borderBottomRightRadius) || outside(left, bottom, c.borderBottomLeftRadius)
}

/** 這個樣式有沒有畫東西:底色、背景圖、框線、陰影、外框線 */
const draws = (s: CSSStyleDeclaration) =>
  s.backgroundColor !== 'rgba(0, 0, 0, 0)' || s.backgroundImage !== 'none' || s.boxShadow !== 'none' || s.borderImageSource !== 'none' ||
  [s.borderTopWidth, s.borderRightWidth, s.borderBottomWidth, s.borderLeftWidth, s.outlineStyle === 'none' ? '0' : s.outlineWidth].some((w) => px(w) > 0)

/**
 * 捲動區外面這一層(還沒過第一層不透明的底)自己畫的東西,會不會讓「底下看起來的顏色」不是單一一色:
 * 內陰影、框線圖、底色沒鋪滿,或中間有一層在混色、套濾鏡。`self` = 捲動區自己那一層
 */
function muddies(el: Element, s: CSSStyleDeclaration, inner: DOMRect, self: boolean): boolean {
  if (s.boxShadow.includes('inset') || s.borderImageSource !== 'none') return true
  if (self) return ['::before', '::after'].some((p) => { const c = getComputedStyle(el, p); return c.content !== 'none' && c.content !== 'normal' && px(c.zIndex) < 0 })
  if (s.backgroundColor === 'rgba(0, 0, 0, 0)') return s.mixBlendMode !== 'normal' || s.filter !== 'none' || (s.backdropFilter ?? 'none') !== 'none'
  const box = el.getBoundingClientRect(), clips = s.overflowX !== 'visible' && s.overflowY !== 'visible'
  return s.backgroundClip !== 'border-box' || (translucent(s.backgroundColor) && (s.opacity !== '1' || s.mixBlendMode !== 'normal' || s.filter !== 'none')) ||
    (!clips && (inner.left < box.left - 1 || inner.right > box.right + 1 || inner.top < box.top - 1 || inner.bottom > box.bottom + 1))
}

/** 自己不是方塊、裡面有沒有東西看不出來的元素:一律當作有畫(自訂元素也是:它的 shadow 何時畫、畫什麼,外面看不到) */
const OPAQUE_KIND = 'img, svg, canvas, video, picture, iframe, object, embed, input, textarea, select, progress, meter, audio'
/** 看這麼多個還沒看完就當作看不準(= 不墊) */
const LOOK_LIMIT = 3000

/** 在疊放順序裡自己算一份的元素(有定位、有 z、會自成一疊):回傳它的 z(auto 算 0);跟著父層一起畫的回傳 null */
function levelOf(s: CSSStyleDeclaration): number | null {
  const z = parseInt(s.zIndex, 10)
  if (!Number.isNaN(z)) return z
  return s.position !== 'static' || s.opacity !== '1' || s.transform !== 'none' || s.filter !== 'none' || s.isolation === 'isolate' || s.mixBlendMode !== 'normal' || s.willChange !== 'auto' ? 0 : null
}

const shown = (el: Element) => getComputedStyle(el).visibility !== 'hidden'

/** `inner` 跟 `r` 有沒有重疊超過一個像素;`grow` = `r` 往外多算幾個像素(陰影暈出去的範圍) */
const overlaps = (inner: DOMRect, r: DOMRect, grow = 0) =>
  Math.min(r.right + grow, inner.right) - Math.max(r.left - grow, inner.left) > 1 && Math.min(r.bottom + grow, inner.bottom) - Math.max(r.top - grow, inner.top) > 1
/** 陰影最多暈出去多遠:每個長度的絕對值加起來,寧可多算 */
const spill = (shadow: string) => (shadow === 'none' ? 0 : (shadow.match(/-?[\d.]+px/g) ?? []).reduce((sum, v) => sum + Math.abs(px(v)), 0))

/** `el` 的偽元素有沒有可能畫在捲動區底下。`level` = 捲動區這條線在這一層的 z */
function pseudoUnder(el: Element, pseudo: '::before' | '::after', level: number): boolean {
  const s = getComputedStyle(el, pseudo)
  if (s.content === 'none' || s.content === 'normal' || s.display === 'none' || (s.content === '""' && !draws(s))) return false
  const own = levelOf(s)
  return own === null || own < level || (own === level && pseudo === '::before')
}

/**
 * 捲動區底下確定什麼都沒有嗎(**確定**才能墊實底;看不準就當作有)。看 `el`(捲動區這條線上的一層)的父層裡、這條線以外的每一樣東西:
 * 偽元素、直接寫在裡面的字、兄弟元素與它們的子孫 —— 用畫面上的位置判斷有沒有跟捲動區重疊,不看名字。
 * 確定疊在捲動區上面的不算(z 比較大,或 z 一樣而排在後面):例如調寬把手、右下角的浮動按鈕。
 * `sealed` = 更裡面已經有一層不透明的底:沒有定位、又排在前面的東西被那一層蓋住了,不用看。
 */
function somethingUnder(el: Element, inner: DOMRect, level: number, sealed: boolean): boolean {
  const parent = el.parentElement
  if (!parent) return false
  if (pseudoUnder(parent, '::before', level) || pseudoUnder(parent, '::after', level)) return true
  let looked = 0
  /** `under` = 沒有自己算一份的東西跟著父層畫,父層在不在底下 */
  const look = (node: Element, before: boolean, under: boolean): boolean => {
    if (++looked > LOOK_LIMIT) return true
    const s = getComputedStyle(node)
    if (s.display === 'none') return false
    const own = levelOf(s)
    if (own !== null) {
      under = own < level || (own === level && before)
      if (!under && s.zIndex !== 'auto') return false // 整疊都在上面
    }
    // 排在底下、又會自己移動的(絕對定位、有位移)與還看不見的,不管現在在哪都算碰得到:用 `el.animate()` 移進來、變可見時沒有事件可以聽
    const roams = under && (s.position === 'absolute' || s.position === 'fixed' || s.transform !== 'none' || s.translate !== 'none')
    const r = node.getBoundingClientRect(), hit = roams || overlaps(inner, r, spill(s.boxShadow))
    if (hit && under) {
      if (draws(s) || node.shadowRoot || node.localName.includes('-') || node.matches(OPAQUE_KIND) || pseudoUnder(node, '::before', level + 1) || pseudoUnder(node, '::after', level + 1)) return true
    }
    // 碰不到捲動區、自己又裁切的,裡面的也碰不到
    if (!hit && s.position !== 'static' && s.overflowX !== 'visible' && s.overflowY !== 'visible') return false
    if (!hit && under && r.width * r.height === 0 && (pseudoUnder(node, '::before', level + 1) || pseudoUnder(node, '::after', level + 1))) return true // 自己沒有大小,偽元素畫到哪裡看不出來
    return kids(node, before, under)
  }
  const kids = (node: Element, before: boolean | null, under: boolean): boolean => {
    let passed = false
    for (const child of node.childNodes) {
      if (child === el) { passed = true; continue }
      const early = before ?? !passed, below = before === null ? !(sealed && early) : under
      if (child instanceof Element) {
        if (look(child, early, below)) return true
      } else if (below && shown(node) && child.nodeType === Node.TEXT_NODE && child.textContent?.trim()) {
        const range = document.createRange()
        range.selectNodeContents(child)
        if (overlaps(inner, range.getBoundingClientRect())) return true
      }
    }
    return false
  }
  return kids(parent, null, true)
}

/** 往外最多看幾層:點名的那幾處,不透明的底都在元件自己身上,走這麼遠還沒看到就不是我們認得的樣子 */
const DEPTH = 8

/**
 * 捲動區放得下一張直角的實底嗎。放得下 = 底色 + 承接底色的那一層(`seal`);**看不準一律回 `null`(不墊)**,畫面不變,只是那一處照舊會等。
 * 從捲動區往外看到第一層不透明的底為止,每一層都要:沒有東西畫在捲動區底下(`somethingUnder`)、沒有內陰影 / 混色 / 濾鏡(`muddies`)、
 * 捲動區沒有超出它、沒有蓋到它的框線、沒有從它的圓角露出來。任何一層祖先「圓角 + 裁切」也不墊:那一處本來就要等,字也本來就是灰階的。
 * `frame` = 會自己把框線補在最上層的那一層。
 */
function groundFor(scroller: HTMLElement, root: HTMLElement, frame: Element | null): { color: string; seal: Element } | null {
  if (productPseudo(root)) return null
  const own = getComputedStyle(scroller)
  if (draws(own) || ['::before', '::after'].some((p) => drawnPseudo(scroller, p as '::before'))) return null // 產品直接畫在捲動盒上
  const color = groundOf(root)
  if (!color) return null
  const inner = scroller.getBoundingClientRect()
  let level = 0, seal: Element | null = null, buried = false
  for (let el: Element | null = root, depth = 0; el; el = el.parentElement, depth++) {
    const style = getComputedStyle(el), clips = style.overflowX !== 'visible' || style.overflowY !== 'visible'
    if (clips && style.borderRadius !== '0px') return null
    if (seal) continue
    if (depth > DEPTH) return null
    level = levelOf(style) ?? level
    if (!buried) {
      if (el === root || el === frame) {
        // 四個角有東西蓋住(lib/corner-cover.ts)就露不出來
        if (!el.hasAttribute('data-corner-cover') && pokesOut(inner, el, true)) return null
      } else {
        const box = el.getBoundingClientRect(), over = (width: string, gap: number) => !clips && px(width) > 0 && gap < px(width) - 0.5
        if (over(style.borderLeftWidth, inner.left - box.left) || over(style.borderRightWidth, box.right - inner.right) || over(style.borderTopWidth, inner.top - box.top) || over(style.borderBottomWidth, box.bottom - inner.bottom) || pokesOut(inner, el)) return null
      }
      if (muddies(el, style, inner, el === root)) return null
    }
    const opaque = style.backgroundColor !== 'rgba(0, 0, 0, 0)' && !translucent(style.backgroundColor)
    buried ||= opaque
    if (buried && levelOf(style) !== null) seal = el
    else if (somethingUnder(el, inner, level, buried)) return null
  }
  return seal && { color, seal }
}

/** 偽元素有沒有畫東西(含文字) */
function drawnPseudo(el: Element, pseudo: '::before' | '::after'): boolean {
  const s = getComputedStyle(el, pseudo)
  return s.content !== 'none' && s.content !== 'normal' && s.display !== 'none' && (s.content !== '""' || draws(s))
}

/** 樣式檔晚一點才載入、換掉時要重看的:節點都沒動,畫面卻變了。整頁只聽一份,一個都不剩就收掉 */
const restyled = new Set<() => void>()
/** 最快多久重看一次(毫秒):有些產品邊打字邊產生樣式 */
const RESTYLE_GAP = 200
let styleTimer = 0, styledAt = -RESTYLE_GAP
const onStyles = () => {
  styleTimer ||= window.setTimeout(() => { styleTimer = 0; styledAt = performance.now(); for (const look of [...restyled]) look() }, Math.max(0, styledAt + RESTYLE_GAP - performance.now()))
}
const isStyle = (node: Node | null) => node instanceof HTMLStyleElement || node instanceof HTMLLinkElement
/** 只看樣式:換標題、加 `<meta>`、`<script>` 不算 */
const styleChanges = typeof MutationObserver === 'undefined' ? null : new MutationObserver((records) => {
  if (records.some((r) => isStyle(r.target) || isStyle(r.target.parentNode) || [...r.addedNodes, ...r.removedNodes].some(isStyle))) onStyles()
})
const onStyleLoad = (e: Event) => { if (isStyle(e.target as Node)) onStyles() }
function watchStyles(on: boolean): void {
  if (on) {
    styleChanges?.observe(document.head, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['media', 'disabled', 'href', 'rel'] })
    document.head.addEventListener('load', onStyleLoad, true)
    return
  }
  styleChanges?.disconnect()
  document.head.removeEventListener('load', onStyleLoad, true)
  window.clearTimeout(styleTimer)
  styleTimer = 0
}

/**
 * 開始看著;回傳收掉用的函式。`grounded` 沒給 = 只蓋圓角外框的四個角,不墊底。
 * 背景可能晚一點才出現(打開後才插進來、才變看得見、才移過來),所以承接底色的那一層裡面、捲動內容以外的每一個變動都重看。
 */
function lay(scroller: HTMLElement, grounded: boolean): (() => void) | undefined {
  const root = scroller.parentElement
  if (!root || typeof window.matchMedia !== 'function' || root.closest(OVERLAY)) return
  const uncover = coverCorners(root) // 圓角外框的四個角與框線由它畫在最上層
  if (!grounded) return uncover
  const low = window.matchMedia(LOW_RESOLUTION), frame = root.parentElement?.closest<HTMLElement>('[data-corner-frame]') ?? null
  const outside = (target: EventTarget | Node | null) => !(target instanceof Node) || target === root || !root.contains(target)
  let stop: (() => void) | undefined, seal: Element | null = null, look = 0
  const again = () => { look ||= requestAnimationFrame(() => { look = 0; sync() }) }
  /** 只看捲動內容以外的變動:捲動、捲動內容自己長出或換掉東西都不會重看 */
  const changes = new MutationObserver((records) => { if (records.some((r) => outside(r.target) || (r.target === scroller && r.attributeName === 'class'))) again() })
  /** 外面有東西在動(滑進來、淡進來):每一格重看,停了才停 */
  const onMove = (e: Event) => { if (outside(e.target)) follow() }
  const follow = () => {
    sync()
    if (seal?.getAnimations({ subtree: true }).some((a) => a.playState === 'running' && a.effect instanceof KeyframeEffect && outside(a.effect.target))) look ||= requestAnimationFrame(() => { look = 0; follow() })
  }
  /** 圖載完才有大小(`load` 不往外傳,用捕捉聽) */
  const onLoad = (e: Event) => { if (outside(e.target)) again() }
  const attach = (next: Element | null) => {
    if (next === seal) return
    changes.disconnect()
    for (const type of ['transitionrun', 'animationstart']) { seal?.removeEventListener(type, onMove); next?.addEventListener(type, onMove) }
    seal?.removeEventListener('load', onLoad, true); next?.addEventListener('load', onLoad, true)
    seal = next
    if (next) changes.observe(next, { subtree: true, childList: true, attributes: true, characterData: true })
  }
  const sync = () => {
    scroller.style.backgroundColor = '' // 先拿掉再讀:要看的是產品有沒有自己畫底
    const ground = groundFor(scroller, root, frame)
    if (ground) scroller.style.backgroundColor = ground.color
    attach(ground?.seal ?? seal)
  }
  const apply = () => {
    stop?.()
    stop = undefined
    attach(null)
    scroller.style.backgroundColor = ''
    if (!low.matches) return
    sync()
    const unwatch = watchSurfaces(root, sync)
    restyled.add(sync)
    if (restyled.size === 1) watchStyles(true)
    stop = () => { unwatch(); restyled.delete(sync); if (restyled.size === 0) watchStyles(false) }
  }
  apply()
  low.addEventListener('change', apply)
  return () => { low.removeEventListener('change', apply); cancelAnimationFrame(look); attach(null); stop?.(); uncover() }
}

/**
 * @internal — 低倍率螢幕上,設計系統自己點名的捲動區(標 `data-scroll-ground`:側欄、外殼右側面板、AI 面板的對話、行事曆)墊一張實底,
 * 顏色 = 元件自己那一層的底色(產品用 className 換掉也跟著):瀏覽器才會給它自己一層(低於 1.5 倍時為了保住次像素的字,透明底的捲動區
 * 沒有自己一層,每捲一格都要主執行緒重畫),頁面忙的時候照樣捲得動,字也照樣是次像素的。1.5 倍以上本來就自己一層,不墊。
 * 一般的 ScrollArea 一律不墊:底下是產品的東西,墊了可能蓋掉產品鋪的背景(2026-12-25 試過「看底下有沒有東西再決定」:產品的寫法列不完,
 * 晚一點才出現的背景看當下也判不準)。那些地方低倍率螢幕照舊會等,列在 scroll-area.spec.md。
 */
export function useScrollGround(scroller: HTMLElement | null, grounded: boolean) {
  React.useLayoutEffect(() => (scroller ? lay(scroller, grounded) : undefined), [scroller, grounded])
}
