/**
 * 上面的列多了、少了,看得到的列留在原處(data-table.spec.md「二、高度模式」)。
 * 不虛擬的表由瀏覽器自己留(捲動錨定);虛擬捲動的表關掉了瀏覽器那一套,交給 TanStack Virtual 的 `anchorTo: 'end'`:
 * 換資料時照列 id 找回原本在最上面的那一列(`@tanstack/virtual-core` 3.22.2 的 `setOptions`)。這裡只決定「這一次要不要留」。
 * 列數跨過虛擬捲動門檻的那一次、整張表藏著的時候,兩邊都接不起來,由這裡從換之前的列找出那一列在哪裡(heldAmong)。
 */
import * as React from 'react'
import { useLayoutEffect } from '@/design-system/hooks/effects'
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
 * `ids` = 列的順序;每一列的 id 都沒變時是同一份(內容更新不必重排整張)。`before` = 畫面上此刻那一份。
 * `keep` = 這一次的列跟畫面上那一份對得起來,看得到的列要留在原處(捲在最上面時不留,呼叫的人看:新的列要看得到,同瀏覽器)。
 * 重畫到一半可能被丟掉(`startTransition` 換資料,中途來了別的更新):每一遍都跟畫面上那一份比,不跟上一遍比。
 */
export function useKeepPlace<R extends RowLike>(rows: readonly R[]): { ids: readonly R[]; before: readonly R[]; keep: boolean } {
  const held = React.useRef({ seen: rows, ids: rows, before: rows, keep: false })
  if (held.current.seen !== rows) {
    const { before } = held.current, same = before.length === rows.length && rows.every((row, i) => row.id === before[i]!.id)
    // eslint-disable-next-line repo/no-ref-write-in-render -- 只有重畫自己讀;每一遍都跟提交過的那一份比,被丟掉的不留影響(2026-12-27 新增)
    held.current = { seen: rows, ids: same ? before : rows, before, keep: same || onlyAddedOrRemoved(before, rows) }
  }
  const { ids, before, keep } = held.current
  // 提交了才算用掉:提交之前可能重畫好幾遍(StrictMode、重畫中又更新狀態、被別的更新打斷),每一遍要拿到同一個答案
  useLayoutEffect(() => { held.current.before = ids; held.current.keep = false })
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

/** 一列在哪裡:第幾列、上緣(從第一列的上緣算起)、高 */
type Placed = { index: number; start: number; size: number }

/** 中間那一區此刻在畫面上的列 */
export function rowsDrawn(box: HTMLElement): Placed[] {
  const lane = box.querySelector('[data-datatable-rows]')?.querySelector(':scope > [data-datatable-panel="center"]')
  let end = 0
  return Array.from(lane?.querySelectorAll<HTMLElement>(':scope > [role="presentation"]') ?? [], (el) => {
    // 虛擬捲動的列寫著自己的上緣,整張都畫的列一列接一列
    const start = parseFloat(el.style.top) || end, size = layoutBorderBox(el).height
    end = start + size
    return { index: Number(el.querySelector<HTMLElement>('[data-row-index]')?.dataset.rowIndex), start, size }
  })
}

/** 版面量不到時(整張表藏著)一列接一列算:高照列 id 找,沒記到的用估計值 */
export function rowsStacked(rows: readonly RowLike[], heights: ReadonlyMap<unknown, number>, estimate: number): Placed[] {
  let end = 0
  return rows.map(({ id }, index) => {
    const start = end, size = heights.get(id) ?? estimate
    end += size
    return { index, start, size }
  })
}

/** 要停在原處的那一列、它的上緣離表頭多遠;`sizes` = 還在的列量好的高,換成虛擬捲動時交給虛擬化器 */
export interface HeldRow { id: string; below: number; sizes: VirtualItem[] }

/**
 * 列數跨過虛擬捲動門檻(虛擬化器剛開或剛關)、或整張表藏著時資料變了:上面那一套接不起來。從換之前的列(`was`)、位置(`from`)、看得到的高,
 * 找看得到、還在的第一列;看得到的都不在了 → null。
 */
export function heldAmong(was: readonly Placed[], from: number, height: number, before: readonly RowLike[], after: readonly RowLike[]): HeldRow | null {
  const place = new Map<string | undefined, number>(after.map((row, i) => [row.id, i]))
  const sizes = was.flatMap(({ index, start, size }) => {
    const key = before[index]?.id, at = place.get(key)
    return at === undefined ? [] : [{ key: key!, index: at, start, size, end: start + size, lane: 0 }]
  })
  const first = sizes.find((row) => row.end > from && row.start < from + height)
  return first ? { id: first.key, below: first.start - from, sizes } : null
}

/** 換完之後(`now`)要捲到哪裡,那一列才停在原處;它還沒有位置 → null */
export function scrollTopFor(now: readonly Placed[], held: HeldRow, rows: readonly RowLike[]): number | null {
  const row = now.find(({ index }) => rows[index]?.id === held.id)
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

/**
 * 捲動盒跟著內容挪到 `to`,不寫 `scrollTop`:一寫,產品同一刻叫的平滑捲(`behavior: 'smooth'`)就被取消,停在原處(BL-1450)。
 * 看得見的地方放一個標記、把它往下推這麼多,瀏覽器的捲動錨定(CSS `overflow-anchor`)會挪捲動盒留住它,正在跑的平滑捲照跑。
 * 錨定平常關著,只在這裡開一下、只認這個標記。回「挪到了沒」;瀏覽器沒有捲動錨定時挪不動,由呼叫端照舊寫。
 */
export function scrollWithContent(box: HTMLElement, to: number): boolean {
  const from = box.scrollTop, middle = from + box.clientHeight / 2
  if (Math.abs(to - from) < 1) return true
  const probe = document.createElement('div'), push = document.createElement('div'), mark = document.createElement('div')
  const rest = [...box.children] as HTMLElement[], was = box.style.overflowAnchor
  for (const el of [push, ...rest]) el.style.overflowAnchor = 'none'
  probe.style.height = '0'
  mark.style.height = '1px'
  push.style.height = `${middle}px`
  probe.append(push, mark)
  box.prepend(probe)
  box.style.overflowAnchor = 'auto'
  void box.scrollTop // 先排一次版,瀏覽器才有「推之前」的位置可以比
  push.style.height = `${middle + to - from}px`
  const moved = Math.abs(box.scrollTop - to) < 1
  probe.remove()
  box.style.overflowAnchor = was
  for (const el of rest) el.style.overflowAnchor = ''
  return moved
}
