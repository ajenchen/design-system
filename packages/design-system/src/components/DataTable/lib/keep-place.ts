/**
 * 上面的列多了、少了,看得到的列留在原處(data-table.spec.md「二、高度模式」)。
 * 不虛擬的表由瀏覽器自己留(捲動錨定);虛擬捲動的表關掉了瀏覽器那一套,交給 TanStack Virtual 的 `anchorTo: 'end'`:
 * 換資料時照列 id 找回原本在最上面的那一列(`@tanstack/virtual-core` 3.22.2 的 `setOptions`)。這裡只決定「這一次要不要留」。
 * 列數跨過虛擬捲動門檻的那一次,兩邊都剛開或剛關、接不起來,由這裡從換之前的畫面讀出那一列在哪裡(heldBeforeCrossing)。
 */
import * as React from 'react'
import type { VirtualItem, Virtualizer } from '@tanstack/react-virtual'
import { layoutBorderBox } from '@/design-system/lib/layout-box'

type RowLike = { id: string }

/** 只有增加、刪除(留下來的列前後順序沒變)。換位、排序、整份換掉都不是。 */
export function onlyAddedOrRemoved(before: readonly RowLike[], after: readonly RowLike[]): boolean {
  const place = new Map(after.map((row, i) => [row.id, i]))
  let last = -1
  for (const { id } of before) {
    const at = place.get(id)
    if (at === undefined) continue
    if (at < last) return false
    last = at
  }
  return last >= 0
}

/**
 * `ids` = 列的順序;每一列的 id 都沒變時是同一份(內容更新不必重排整張)。`before` = 上一次的。`keep` = 這一次重畫要把看得到的列留在原處。
 * 捲在最上面時不留(`scrolled` 回 false):新的列要看得到,同瀏覽器。
 */
export function useKeepPlace<R extends RowLike>(rows: readonly R[], scrolled: () => boolean): { ids: readonly R[]; before: readonly R[]; keep: boolean } {
  const held = React.useRef({ seen: rows, ids: rows, before: rows, keep: false })
  if (held.current.seen !== rows) {
    const { ids } = held.current
    const same = ids.length === rows.length && rows.every((row, i) => row.id === ids[i]!.id)
    held.current = { seen: rows, ids: same ? ids : rows, before: ids, keep: !same && scrolled() && onlyAddedOrRemoved(ids, rows) }
  }
  const { ids, before, keep } = held.current
  // 提交了才算用掉:提交之前可能重畫好幾遍(StrictMode、重畫中又更新狀態),每一遍要拿到同一個答案
  React.useLayoutEffect(() => { held.current.before = held.current.ids; held.current.keep = false })
  return { ids, before, keep }
}

/**
 * 虛擬化器只認最上面看得到的那一列;它自己被拿掉時,換成看得到的列裡還在的第一列:交給虛擬化器之前先把位置移到那一列的上緣,
 * 算完再移回來(回傳的函式)。最上面那一列還在、或看得到的都不在了 → null,不必換。
 */
export function standInForTop(virtualizer: Virtualizer<HTMLDivElement, Element>, rows: readonly RowLike[]): (() => void) | null {
  const from = virtualizer.scrollOffset ?? 0
  const until = from + (virtualizer.scrollRect?.height ?? 0)
  const left = new Set<unknown>(rows.map((row) => row.id))
  const first = virtualizer.getVirtualItems().find((item) => item.end > from && item.start < until && left.has(item.key))
  if (!first || first.start <= from) return null
  virtualizer.scrollOffset = first.start
  return () => { virtualizer.scrollOffset = Math.max(0, (virtualizer.scrollOffset ?? 0) - (first.start - from)) }
}

/** 中間那一區此刻在畫面上的列:第幾列、上緣(從第一列的上緣算起)、高 */
function rowsDrawn(box: HTMLElement): { index: number; start: number; size: number }[] {
  const lane = box.querySelector('[data-datatable-rows]')?.querySelector(':scope > [data-datatable-panel="center"]')
  let end = 0
  return Array.from(lane?.querySelectorAll<HTMLElement>(':scope > [role="presentation"]') ?? [], (el) => {
    // 虛擬捲動的列寫著自己的上緣,整張都畫的列一列接一列
    const start = parseFloat(el.style.top) || end, size = layoutBorderBox(el).height
    end = start + size
    return { index: Number(el.querySelector<HTMLElement>('[data-row-index]')?.dataset.rowIndex), start, size }
  })
}

/** 要停在原處的那一列、它的上緣離表頭多遠;`sizes` = 還在的列量好的高,換成虛擬捲動時交給虛擬化器 */
export interface HeldRow { id: string; below: number; sizes: VirtualItem[] }

/**
 * 列數跨過虛擬捲動門檻的那一次:虛擬化器剛開(或剛關),上面那一套接不起來。畫面還是舊的時候先記下看得到、還在的第一列在哪裡;
 * 看得到的都不在了、或整張表藏著 → null。
 */
export function heldBeforeCrossing(box: HTMLElement, before: readonly RowLike[], after: readonly RowLike[]): HeldRow | null {
  if (box.clientHeight === 0) return null
  const place = new Map(after.map((row, i) => [row.id, i])), from = box.scrollTop, until = from + box.clientHeight
  const left = rowsDrawn(box).flatMap((row) => { const id = before[row.index]?.id, at = id === undefined ? undefined : place.get(id); return id === undefined || at === undefined ? [] : [{ ...row, id, at }] })
  const first = left.find((row) => row.start + row.size > from && row.start < until)
  return first ? { id: first.id, below: first.start - from, sizes: left.map(({ id, at, start, size }) => ({ key: id, index: at, start, size, end: start + size, lane: 0 })) } : null
}

/** 換回整張都畫之後:那一列現在的上緣要捲到哪裡才停在原處 */
export function scrollTopFor(box: HTMLElement, held: HeldRow, rows: readonly RowLike[]): number | null {
  const row = rowsDrawn(box).find(({ index }) => rows[index]?.id === held.id)
  return row ? row.start - held.below : null
}

/** 量好的列高照「第幾列」記;列換了位置,跟著列 id 搬過去 —— 不搬的話每一列都先換成別列的高,瀏覽器看到列高變了就不留位置 */
export function heightsByRow(heights: Map<number, number>, before: readonly RowLike[], after: readonly RowLike[]): Map<number, number> {
  if (heights.size === 0) return heights
  const of = new Map<string, number>()
  for (const [i, h] of heights) if (before[i]) of.set(before[i].id, h)
  const next = new Map<number, number>()
  after.forEach((row, i) => { const h = of.get(row.id); if (h !== undefined) next.set(i, h) })
  return next
}
