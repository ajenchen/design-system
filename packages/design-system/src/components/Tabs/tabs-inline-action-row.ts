import { flushSync } from 'react-dom'
import { DENSITY_ATTRIBUTES } from '@/design-system/lib/overlay-density'
import type { TabsInlineActionClipRect, TabsInlineActionRect } from './tabs-inline-action-geometry'

// 一列分頁的 inlineAction 共用一份監看(BL-1307)。
// 小鈕畫在 tablist 外、照量到的座標擺;分頁被鄰居推開時自己的尺寸不變,各看各的就收不到。所以看的是整列:
// 每個分頁的尺寸、增減與順序、分頁列自己的內距與間距、密度、疊放層與捲動容器、捲動與視窗。任何一個動了,整列一次量完、同一格畫好。

const CLIPPING_OVERFLOW = new Set(['auto', 'scroll', 'hidden', 'clip', 'overlay'])

function clippingAncestors(list: HTMLElement): HTMLElement[] {
  const ancestors: HTMLElement[] = []
  for (let el: HTMLElement | null = list; el; el = el.parentElement) {
    const style = window.getComputedStyle(el)
    if (CLIPPING_OVERFLOW.has(style.overflowX) || CLIPPING_OVERFLOW.has(style.overflowY)) ancestors.push(el)
  }
  return ancestors
}

function toClipRect(element: HTMLElement): TabsInlineActionClipRect {
  const { left, right, top, bottom } = element.getBoundingClientRect()
  const style = window.getComputedStyle(element)
  return { left, right, top, bottom, clipX: CLIPPING_OVERFLOW.has(style.overflowX), clipY: CLIPPING_OVERFLOW.has(style.overflowY) }
}

/** 整列共用的量測:疊放層與裁切範圍,每一輪只讀一次 */
export interface TabsActionRowFrame {
  overlay: TabsInlineActionRect
  clips: TabsInlineActionClipRect[]
}
type Place = (frame: TabsActionRowFrame) => void

interface Row { places: Set<Place>; read: () => TabsActionRowFrame; stop: () => void }
const rows = new WeakMap<HTMLElement, Row>()

function watchRow(overlay: HTMLElement, list: HTMLElement): Row {
  const places = new Set<Place>()
  const clips = clippingAncestors(list)
  const read = () => ({ overlay: overlay.getBoundingClientRect(), clips: clips.map(toClipRect) })
  // flushSync:觀察者與捲動都在繪製前送達,同一格就畫對,不會先看到小鈕停在舊位置
  const update = () => {
    const frame = read()
    flushSync(() => places.forEach((place) => place(frame)))
  }
  const size = new ResizeObserver(update)
  const watchTabs = () => { for (const tab of list.children) size.observe(tab) }
  for (const el of new Set([overlay, list, ...clips])) size.observe(el)
  watchTabs()
  const change = new MutationObserver((records) => {
    if (records.some((r) => r.type === 'childList')) watchTabs()
    update()
  })
  change.observe(list, { childList: true, attributes: true, attributeFilter: ['class', 'style'] })
  change.observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: [...DENSITY_ATTRIBUTES] })
  window.addEventListener('resize', update)
  window.addEventListener('scroll', update, true) // capture:含 scroll-mode 捲動容器內部捲動
  return {
    places,
    read,
    stop: () => {
      size.disconnect()
      change.disconnect()
      window.removeEventListener('resize', update)
      window.removeEventListener('scroll', update, true)
    },
  }
}

/** 登記一顆小鈕的擺放:當下先擺一次,之後整列有東西動了再擺;回傳取消。最後一顆取消時整份監看拆掉。 */
export function followTabsRow(overlay: HTMLElement, list: HTMLElement, place: Place): () => void {
  const row = rows.get(overlay) ?? watchRow(overlay, list)
  rows.set(overlay, row)
  row.places.add(place)
  place(row.read())
  return () => {
    row.places.delete(place)
    if (row.places.size > 0) return
    row.stop()
    rows.delete(overlay)
  }
}
