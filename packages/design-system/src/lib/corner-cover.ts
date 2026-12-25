/**
 * @internal — 頁面上的圓角外框:四個角用外框後面看起來的底色蓋住,外框就不用裁圓角(開始捲不等主執行緒,字也照樣是次像素的)。
 * 畫法住 styles/base.css `[data-corner-cover]`;為什麼不跟浮層一樣用位移切角,見 `data-table-scroll-performance.spec.md`「捲動開始不回主執行緒」。
 * 浮層裡不用:浮層後面是頁面內容,沒有單一顏色。
 */

import { setVar } from './corner-notch'
import { flatten, layersBehind, translucent, watchSurfaces } from './surface-behind'

/** `start` 往外看起來是哪一個不透明的顏色;中間有漸層或圖片、或一路都沒有底色 = 空字串 */
function plainBehind(start: Element | null): string {
  const { colors, image } = layersBehind(start)
  if (image || colors.length === 0 || translucent(colors[0])) return ''
  return colors.length === 1 ? colors[0] : flatten(colors) ?? ''
}

/** 蓋住 `box` 的四個角;後面不是單一顏色就拿掉記號,外框照舊自己裁圓角。 */
function cover(box: HTMLElement): void {
  const behind = plainBehind(box.parentElement)
  box.removeAttribute('data-corner-cover') // 先拿掉再讀:有這個記號時本體的框線是透明的
  const { borderRadius, borderTopWidth: width, borderTopStyle: style, borderTopColor: color } = getComputedStyle(box)
  if (!behind || borderRadius === '0px') return
  setVar(box, '--corner-line-w', width)
  // 框線疊上外框自己的底,變成不透明:半透明的框線蓋不住弧底下的內容,捲動時弧上會透出一點內容的顏色
  const own = layersBehind(box)
  setVar(box, '--corner-line', `${width} ${style} ${own.image || color === 'rgba(0, 0, 0, 0)' ? color : flatten([...own.colors, color]) ?? color}`)
  setVar(box, '--corner-cover', behind)
  box.setAttribute('data-corner-cover', '')
}

/** `root` = ScrollArea 的 Root:它自己有圓角、或外面最近那一層 `data-corner-frame` 有圓角時蓋住。回傳收掉用的函式。 */
export function coverCorners(root: HTMLElement): () => void {
  const boxes = [root, root.parentElement?.closest<HTMLElement>('[data-corner-frame]')].filter((box): box is HTMLElement => !!box)
  let last = ''
  const sync = () => {
    const key = boxes.map((box) => { const { borderRadius, borderTopWidth } = getComputedStyle(box); return [plainBehind(box.parentElement), box.className, borderRadius, borderTopWidth].join() }).join('|')
    if (key === last) return
    last = key
    boxes.forEach(cover)
  }
  sync()
  const stop = watchSurfaces(root, sync)
  return () => { stop(); for (const box of boxes) box.removeAttribute('data-corner-cover') }
}
