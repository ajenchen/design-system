import { flushSync } from 'react-dom'
import { DENSITY_ATTRIBUTES } from '@/design-system/lib/overlay-density'
import { watchChildSizes } from '@/design-system/lib/watch-child-sizes'
import type { TabsInlineActionClipRect, TabsInlineActionRect } from './tabs-inline-action-geometry'

// 一列分頁的 inlineAction 共用一份監看(BL-1307)。
// 小鈕畫在 tablist 外、照量到的座標擺;分頁被鄰居推開時自己的尺寸不變,各看各的就收不到。所以看的是整列:
// 每個分頁的尺寸、增減與順序、分頁列自己的內距與間距、密度、疊放層、分頁列自己的捲動。任何一個動了,整列一次量完、同一格畫好。

const CLIPPING_OVERFLOW = new Set(['auto', 'scroll', 'hidden', 'clip', 'overlay'])

/** 分頁列到外框之間會裁切的(scroll / menu 模式的捲動容器)。外框以外不看:小鈕就畫在外框裡,瀏覽器會連分頁一起裁切(BL-1319) */
function clippingAncestors(list: HTMLElement, wrapper: HTMLElement): HTMLElement[] {
  const ancestors: HTMLElement[] = []
  for (let el: HTMLElement | null = list; el && el !== wrapper; el = el.parentElement) {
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
  const wrapper = overlay.parentElement as HTMLElement
  const clips = clippingAncestors(list, wrapper)
  const read = () => ({ overlay: overlay.getBoundingClientRect(), clips: clips.map(toClipRect) })
  // flushSync:觀察者與捲動都在繪製前送達,同一格就畫對,不會先看到小鈕停在舊位置
  const update = () => {
    const frame = read()
    flushSync(() => places.forEach((place) => place(frame)))
  }
  const stopSizes = watchChildSizes(list, update, [overlay, ...clips])
  // 尺寸都沒變、只有間距變:分頁列自己的樣式,或密度
  const change = new MutationObserver(update)
  change.observe(list, { attributes: true, attributeFilter: ['class', 'style'] })
  change.observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: [...DENSITY_ATTRIBUTES] })
  window.addEventListener('resize', update)
  wrapper.addEventListener('scroll', update, true) // capture:外框裡的捲動容器捲了
  return {
    places,
    read,
    stop: () => {
      stopSizes()
      change.disconnect()
      window.removeEventListener('resize', update)
      wrapper.removeEventListener('scroll', update, true)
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
