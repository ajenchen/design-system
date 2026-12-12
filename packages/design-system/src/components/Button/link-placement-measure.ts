/**
 * @internal —— 連結三種樣子「擺錯位置」的開發提醒接線:掛載後量一次 → judgeLinkPlacement → dsDevWarn(2026-12-11 BL-432【剩餘】(2))。
 *
 * 規則住 button.spec.md「連結的三種樣子」的「擺錯位置時的開發提醒」;判斷式與字句住 ./link-placement.ts(純函式),本檔只量、只印。
 * 只在非正式建置跑(`process.env.NODE_ENV !== 'production'`,lib/dev-warnings.ts 檔頭):正式建置 `useLinkPlacementCheck` 是原樣交回 ref 的
 * 一行函式,量測、判斷式與字句整段連同 import 被打包器刪掉(兩面對照:scripts/gates/browser/button-variant-invariant.mjs R9)。
 * 只在瀏覽器端、掛載後量一次;只讀(getBoundingClientRect、Range、getComputedStyle),不寫任何樣式,量的結果不拿來改排版
 *(量只為提醒 —— 垂直置中原則同一句話)。量不到(沒畫出來、沒有字)= 不報。
 *
 * 量的是要保證的那件事本身(meta-patterns M37):
 *   - 同一行前後有沒有字:跟連結在**同一個行內排版**裡、排在連結前 / 後的非空白字(button.spec.md「同一行」的定義)。
 *     連結是行內的一段(不是被 flex / grid 父層改成區塊的子項),往上到第一個區塊為止;中間隔著區塊層級的盒子(另起一段)或 <br>(寫明的換行)就不算。
 *     不看畫出來的行框:原生 <button> 是不可拆的整塊,句尾的連結在窄欄會整顆換到下一行,但它仍是那個句子的一部分(視覺行框只是代理,
 *     寬度一變就跟「在不在句子裡」分開 —— M37)。別的按鈕的字、絕對定位(讀屏專用)與藏起來的字不算。
 *     區塊標題列右側的「查看全部」是 flex 子項,跟左邊的標題不在同一個行內排版 → 不算句子。
 *   - 同一行別的按鈕:連結所在那一塊的容器裡,跟連結的盒垂直重疊的按鈕 / 連結。
 *   - 擺法:盒比自己的內容寬(被撐開,例 ProfileCard 底部 w-full)= 整寬;否則看它在第一個比它寬的外層裡靠哪一邊。
 *   - 多縮的量與自己的留白:字邊 − 同容器上一個區塊的字邊、盒邊到字邊(靠起點量起點那一側、靠終點量終點那一側;右到左的版面左右對調)。
 */
import * as React from 'react'
import { dsDevSubjectOf, dsDevWarn, type DsDevWarningCode } from '@/design-system/lib/dev-warnings'
import { judgeLinkPlacement, linkPlacementMessage, LINK_PLACEMENT_TOLERANCE_PX, type LinkAlignment, type LinkPlacement, type LinkShape } from './link-placement'

/** 算「別的按鈕」的元素 */
const BUTTON_LIKE = 'button, [role="button"], a[href], input[type="button"], input[type="submit"], input[type="reset"]'

const displayOf = (el: Element) => getComputedStyle(el).display
/** 行內的一段(inline / inline-block / inline-flex …)或不產生盒子的包裝層(contents) */
const flowsInLine = (display: string) => display.startsWith('inline') || display === 'contents'

/** 兩個框垂直重疊超過矮的那個的一半 = 同一行 */
function sameLine(a: DOMRect, b: DOMRect): boolean {
  const overlap = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)
  return overlap > 0.5 * Math.min(a.height, b.height)
}

/** 一個文字節點去掉頭尾空白後的每一行框;整段空白 = [] */
function trimmedTextRects(node: Text): DOMRect[] {
  const text = node.data
  const start = text.search(/\S/)
  if (start < 0) return []
  const end = text.length - (text.length - text.trimEnd().length)
  const range = document.createRange()
  range.setStart(node, start)
  range.setEnd(node, end)
  return [...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0)
}

/** root 底下看得見的字的每一行框(文件順序);skip 裡的不算 */
function textRectsIn(root: Element, skip?: Element): DOMRect[] {
  const out: DOMRect[] = []
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (skip?.contains(n)) continue
    out.push(...trimmedTextRects(n as Text))
  }
  return out
}

/** 區塊層級的盒子或 <br>:在行內排版裡另起一段 / 一行(行內的一段、不產生盒子的、藏起來的、絕對定位的都不算) */
function breaksInlineRun(el: Element): boolean {
  if (el.tagName === 'BR') return true
  const style = getComputedStyle(el)
  if (flowsInLine(style.display) || style.display === 'none') return false
  return style.position !== 'absolute' && style.position !== 'fixed'
}

/** 這個文字節點跟連結在同一個行內排版、而且是一般的字(不在別的按鈕裡、不是絕對定位或藏起來的) */
function isSentenceText(node: Text, block: Element): boolean {
  for (let p = node.parentElement; p && p !== block; p = p.parentElement) {
    if (p.matches(BUTTON_LIKE)) return false
    const style = getComputedStyle(p)
    if (!flowsInLine(style.display)) return false
    if (style.position === 'absolute' || style.position === 'fixed') return false
  }
  return true
}

/** 跳過 display: contents 的包裝層,往上找真的有盒子的父層 */
function boxParent(el: Element): Element | null {
  let p = el.parentElement
  while (p && displayOf(p) === 'contents') p = p.parentElement
  return p
}

/** 內容框(盒扣掉框與內距) */
function contentBox(el: Element): { left: number; right: number; width: number } {
  const r = el.getBoundingClientRect()
  const s = getComputedStyle(el)
  const left = r.left + parseFloat(s.borderLeftWidth) + parseFloat(s.paddingLeft)
  const right = r.right - parseFloat(s.borderRightWidth) - parseFloat(s.paddingRight)
  return { left, right, width: right - left }
}

/**
 * 同容器上一個區塊的字:連結(行內時 = 它在那一行所在區塊裡的那一段)前面最近一個有字的兄弟(區塊或字);
 * 這一層沒有就往外一層(連結自己包在一層區塊裡、上一段內文在外面)。只看兩層,再外面不算同容器;都沒有 = [](量不到,不報)。
 */
function previousBlockText(el: Element, lineBlock: Element | null): DOMRect[] {
  let x: Element = el
  if (lineBlock) while (x.parentElement && x.parentElement !== lineBlock) x = x.parentElement
  for (let level = 0; level < 2 && x.parentElement; level++, x = x.parentElement) {
    for (let n = x.previousSibling; n; n = n.previousSibling) {
      const rects = n.nodeType === Node.TEXT_NODE ? trimmedTextRects(n as Text) : n.nodeType === Node.ELEMENT_NODE ? textRectsIn(n as Element) : []
      if (rects.length > 0) return rects
    }
  }
  return []
}

/** 掛載後量一次;量不到(沒畫出來、沒有字)→ null(不報) */
export function measureLinkPlacement(el: HTMLElement, shape: LinkShape): LinkPlacement | null {
  const box = el.getBoundingClientRect()
  if (box.width === 0 || box.height === 0) return null
  const own = textRectsIn(el)
  if (own.length === 0) return null
  const first = own[0]
  const last = own[own.length - 1]
  const rtl = getComputedStyle(el).direction === 'rtl'
  const T = LINK_PLACEMENT_TOLERANCE_PX

  // 同一行前後的字:連結是行內的一段時,往上找它那一行所在的區塊,照文件順序走一遍:
  // 連結之前(自上一個區塊層級的盒子或 <br> 之後)有字 = textBefore;連結之後(到下一個區塊層級的盒子或 <br> 之前)有字 = textAfter。
  let lineBlock: Element | null = null
  if (flowsInLine(displayOf(el))) {
    lineBlock = el.parentElement
    while (lineBlock && flowsInLine(displayOf(lineBlock))) lineBlock = lineBlock.parentElement
  }
  let textBefore = false
  let textAfter = false
  if (lineBlock) {
    let passedLink = false
    let pendingBefore = false
    const walker = document.createTreeWalker(lineBlock, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT)
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (n === el) { textBefore = pendingBefore; passedLink = true; continue }
      if (el.contains(n)) continue
      if (n.nodeType === Node.ELEMENT_NODE) {
        if (!breaksInlineRun(n as Element)) continue
        if (passedLink) break
        pendingBefore = false
        continue
      }
      if (!/\S/.test((n as Text).data) || !isSentenceText(n as Text, lineBlock)) continue
      if (passedLink) { textAfter = true; break }
      pendingBefore = true
    }
  }
  const base: LinkPlacement = { shape, textBefore, textAfter, otherButtonsOnLine: 0, alignment: 'start', textIndent: null, ownInset: 0 }
  // 底下幾欄只有按鈕型連結用得到(判斷式 a / d)
  if (shape !== 'button') return base

  // 同一行別的按鈕:連結所在的那一塊(行內 = 那一行所在的區塊;否則 = 自己)的父層裡找
  const container = boxParent(lineBlock ?? el)
  let otherButtonsOnLine = 0
  if (container) {
    for (const other of container.querySelectorAll(BUTTON_LIKE)) {
      if (other === el || el.contains(other) || other.contains(el)) continue
      const r = other.getBoundingClientRect()
      if (r.width > 0 && r.height > 0 && sameLine(r, box)) otherButtonsOnLine++
    }
  }

  // 擺法:盒比「自己的內容(子元素或字)+ 框與內距」與最小寬兩者較大的那個還寬 → 被撐開 = 整寬;否則看第一個比它寬的外層
  //(最小寬撐出來的不算整寬:字短的鈕被 min-w 撐寬、字置中,字邊照樣跟內文錯開)
  const s = getComputedStyle(el)
  const chrome = parseFloat(s.paddingLeft) + parseFloat(s.paddingRight) + parseFloat(s.borderLeftWidth) + parseFloat(s.borderRightWidth)
  const childRects = [...el.children].map((c) => c.getBoundingClientRect()).filter((r) => r.width > 0)
  const parts = childRects.length > 0 ? childRects : own
  const natural = Math.max(Math.max(...parts.map((r) => r.right)) - Math.min(...parts.map((r) => r.left)) + chrome, parseFloat(s.minWidth) || 0)
  let alignment: LinkAlignment = 'start'
  if (box.width - natural > T) alignment = 'fill'
  else {
    let outer = boxParent(el)
    while (outer && contentBox(outer).width <= box.width + T) outer = boxParent(outer)
    if (!outer) alignment = 'fill'
    else {
      const c = contentBox(outer)
      const startGap = rtl ? c.right - box.right : box.left - c.left
      const endGap = rtl ? box.left - c.left : c.right - box.right
      if (Math.abs(startGap - endGap) <= T && startGap > T) alignment = 'center'
      else if (endGap <= T && startGap > T) alignment = 'end'
    }
  }

  const prevText = previousBlockText(el, lineBlock)
  let textIndent: number | null = null
  let ownInset = 0
  const atEnd = alignment === 'end'
  // 量哪一側:靠起點 = 起點那一側(左到右 = 左),靠終點 = 終點那一側;右到左對調
  const measureLeft = atEnd === rtl
  if (measureLeft) {
    const linkEdge = rtl ? last.left : first.left
    ownInset = linkEdge - box.left
    if (prevText.length) textIndent = linkEdge - Math.min(...prevText.map((r) => r.left))
  } else {
    const linkEdge = rtl ? first.right : last.right
    ownInset = box.right - linkEdge
    if (prevText.length) textIndent = Math.max(...prevText.map((r) => r.right)) - linkEdge
  }
  return { ...base, otherButtonsOnLine, alignment, textIndent, ownInset }
}

function warnLinkPlacement(code: DsDevWarningCode, message: string, el: Element) {
  if (process.env.NODE_ENV !== 'production') dsDevWarn(code, message, { subject: dsDevSubjectOf(el), detail: el })
}

function useLinkPlacementCheckDev<T extends HTMLElement>(ref: React.ForwardedRef<T>, shape: LinkShape | null): React.Ref<T> {
  const node = React.useRef<T | null>(null)
  const measured = React.useRef(false)
  const merged = React.useCallback((el: T | null) => {
    node.current = el
    if (typeof ref === 'function') ref(el)
    else if (ref) ref.current = el
  }, [ref])
  React.useEffect(() => {
    if (process.env.NODE_ENV !== 'production') {
      const el = node.current
      // 掛載後量一次(StrictMode 重跑 effect 不重量)
      if (shape !== null && el && !measured.current) {
        measured.current = true
        const placement = measureLinkPlacement(el, shape)
        const verdict = placement && judgeLinkPlacement(placement)
        if (verdict) warnLinkPlacement(verdict.code, linkPlacementMessage(verdict), el)
      }
    }
  }, [shape])
  return merged
}

/**
 * Button 的 ref 經過這裡:非正式建置 → 包一層記下元素、掛載後量一次、擺錯就提醒;正式建置 → 原樣交回(不多一個 hook、不改 ref)。
 * `shape` = null(不是連結)時不量。
 */
export const useLinkPlacementCheck: <T extends HTMLElement>(ref: React.ForwardedRef<T>, shape: LinkShape | null) => React.Ref<T> =
  process.env.NODE_ENV !== 'production' ? useLinkPlacementCheckDev : (ref) => ref
