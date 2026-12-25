/**
 * @internal — 頁面上的圓角外框:四個角用外框後面看起來的底色蓋住,外框就不用裁圓角(開始捲不等主執行緒,字也照樣是次像素的)。
 * 畫法住 styles/base.css `[data-corner-cover]`;為什麼不跟浮層一樣用位移切角,見 `data-table-scroll-performance.spec.md`「捲動開始不回主執行緒」。
 * 浮層裡不用:浮層後面是頁面內容,沒有單一顏色。AI 決策卡收到產品的 class 時外面沒有定位框,看不出在浮層裡,所以浮層外框一律認 class 跳過。
 */

import { OVERLAY_FRAME_CLASS, productPseudo, setVar } from './corner-notch'
import { flatten, groundOf, layersBehind, translucent, watchSurfaces } from './surface-behind'

/**
 * `box` 四個角外面看得到的單一底色;沒有(漸層、圖片)或 `box` 超出給底色的那一層(負邊距、位移、fixed:角外面其實是更外層的東西)= ''。
 * 根元素的底鋪滿整個視窗,不用比大小。
 */
function behindCorners(box: Element): string {
  const color = groundOf(box.parentElement), b = box.getBoundingClientRect()
  for (let el = box.parentElement; color && el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
    const { backgroundColor } = getComputedStyle(el)
    if (backgroundColor === 'rgba(0, 0, 0, 0)') continue
    const r = el.getBoundingClientRect()
    if (b.left < r.left - 1 || b.right > r.right + 1 || b.top < r.top - 1 || b.bottom > r.bottom + 1) return ''
    if (!translucent(backgroundColor)) break
  }
  return color
}

/** 蓋住 `box` 的四個角;後面不是單一顏色就拿掉記號,外框照舊自己裁圓角。 */
function cover(box: HTMLElement): void {
  const behind = behindCorners(box)
  box.removeAttribute('data-corner-cover') // 先拿掉再讀:有這個記號時本體的框線是透明的
  const { borderRadius, borderTopWidth: width, borderTopStyle: style, borderTopColor: color } = getComputedStyle(box)
  if (!behind || borderRadius === '0px' || productPseudo(box)) return
  setVar(box, '--corner-line-w', width)
  // 框線疊上外框自己的底,變成不透明:半透明的框線蓋不住弧底下的內容,捲動時弧上會透出一點內容的顏色
  const own = layersBehind(box)
  setVar(box, '--corner-line', `${width} ${style} ${own.image || color === 'rgba(0, 0, 0, 0)' ? color : flatten([...own.colors, color]) ?? color}`)
  setVar(box, '--corner-cover', behind)
  box.setAttribute('data-corner-cover', '')
}

/** `root` = ScrollArea 的 Root:它自己有圓角、或外面最近那一層 `data-corner-frame` 有圓角時蓋住。回傳收掉用的函式。 */
export function coverCorners(root: HTMLElement): () => void {
  const boxes = [root, root.parentElement?.closest<HTMLElement>('[data-corner-frame]')].filter((box): box is HTMLElement => !!box && !box.classList.contains(OVERLAY_FRAME_CLASS))
  let last = ''
  const sync = () => {
    const key = boxes.map((box) => { const { borderRadius, borderTopWidth } = getComputedStyle(box); return [behindCorners(box), box.className, borderRadius, borderTopWidth].join() }).join('|')
    if (key === last) return
    last = key
    boxes.forEach(cover)
  }
  sync()
  const stop = watchSurfaces(root, sync)
  return () => { stop(); for (const box of boxes) box.removeAttribute('data-corner-cover') }
}
