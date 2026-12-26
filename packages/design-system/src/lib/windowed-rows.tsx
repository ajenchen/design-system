/**
 * @internal 只給 DS 元件用(DropdownMenu / SelectMenu 的 `virtualScroll`),不進 root 出口。
 *
 * # 長清單只把看得到的列放進 DOM(BL-505;2026-12-14 user 選「做成選用、預設關」)
 *
 * 規則、取捨與什麼時候開:`components/SelectMenu/select-menu.spec.md`「長清單只畫看得到的列(`virtualScroll`)」。
 *
 * 做法:一段同類的列(`WindowedRows`)留在原本的位置、原本的父層,沒畫的那幾段換成等高的空白。清單的群組、標題、分隔線、
 * 內距全部照舊是真的 DOM —— 所以不必另外排版、也不必改任何一列的樣式。
 *
 * **永遠留在 DOM 的列**(`pinned`):頭尾各幾列、游標(焦點 / 反白)所在的列與它前後可到的列、最寬的那一列。
 * cmdk 與 Radix Menu 的鍵盤都是「從 DOM 裡現有的列找第一個 / 最後一個 / 下一個」,把這幾列釘住,Home / End / 方向鍵
 * 就走到真正的頭尾與下一列,不必另寫一套鍵盤;最寬的那一列釘住,浮層的寬就不會隨捲動變。
 *
 * 為什麼不用已經裝著的 `@tanstack/react-virtual`:它進 Select / Combobox / Calendar 的必載碼,每個使用端都要付,
 * 而這是選用功能;這裡只需要「一段直向的列 + 空白」,用不到它的量測快取與水平軸。
 */

import * as React from 'react'
import { flushSync } from 'react-dom'

/** 列在整份清單裡的位置,由列自己讀出來掛到 DOM(使用端包一層自己的元件也收得到)。 */
export interface WindowedRowPosition {
  /** 這一段裡的第幾列(0 起),量高與找焦點用 */
  index: number
  /** 讀屏的「第幾項」(1 起)與「共幾項」:沒畫的列不在 DOM,瀏覽器算不出來(WAI-ARIA 1.2 aria-setsize) */
  posInSet: number
  setSize: number
}
export const WindowedRowContext = React.createContext<WindowedRowPosition | null>(null)

/** 列元件把它展開到自己的 DOM 節點;沒開 `virtualScroll` 時是空的,DOM 與以前相同。 */
export function useWindowedRowAttributes(): { 'data-windowed-row'?: number; 'aria-posinset'?: number; 'aria-setsize'?: number } {
  const position = React.useContext(WindowedRowContext)
  if (!position) return {}
  return { 'data-windowed-row': position.index, 'aria-posinset': position.posInSet, 'aria-setsize': position.setSize }
}

/** 這一段不到這麼多列就全部畫:少畫省不到時間,多的是空白與重畫。 */
export const WINDOWED_ROWS_MIN = 60
/** 看得到的範圍上下各多畫幾列(滾輪一格約 3 列;剩不到一半才補,不是每捲一列就重畫)。 */
const OVERSCAN = 12
/** 還沒量到捲動區以前先畫幾列(清單高度上限約 10 列)。 */
const FIRST_PAINT_ROWS = 20
/** 頭、尾、游標前後各釘幾列。 */
const PIN_AROUND = 2

/** 從 `from` 往 `step` 方向找第一個到得了的列;沒有 → -1。純函式。 */
function nextReachable(count: number, from: number, step: 1 | -1, unreachable: (index: number) => boolean): number {
  for (let i = from; i >= 0 && i < count; i += step) if (!unreachable(i)) return i
  return -1
}

/** 永遠留在 DOM 的列(見檔頭)。純函式。 */
export function pinnedRows(count: number, active: number, always: readonly number[], unreachable: (index: number) => boolean): Set<number> {
  const pinned = new Set<number>()
  const add = (index: number) => { if (index >= 0 && index < count) pinned.add(index) }
  for (let i = 0; i < PIN_AROUND; i++) { add(i); add(count - 1 - i) }
  add(nextReachable(count, 0, 1, unreachable))
  add(nextReachable(count, count - 1, -1, unreachable))
  always.forEach(add)
  if (active >= 0) {
    for (let i = active - PIN_AROUND; i <= active + PIN_AROUND; i++) add(i)
    add(nextReachable(count, active + 1, 1, unreachable))
    add(nextReachable(count, active - 1, -1, unreachable))
  }
  return pinned
}

/** 那一筆現在在第幾列;不在了 → -1。純函式。 */
function indexOfKey(count: number, rowKey: (index: number) => React.Key, key: React.Key | null): number {
  if (key !== null) for (let i = 0; i < count; i++) if (rowKey(i) === key) return i
  return -1
}

/** 每一列的上緣(最後一格 = 總高)。純函式。 */
export function rowOffsets(count: number, heightOf: (index: number) => number): Float64Array {
  const offsets = new Float64Array(count + 1)
  for (let i = 0; i < count; i++) offsets[i + 1] = offsets[i] + heightOf(i)
  return offsets
}

/** 落在 [top, bottom) 裡的列 [first, last];都不在 → 最接近的那一列。純函式。 */
export function rowsWithin(offsets: Float64Array, top: number, bottom: number): [number, number] {
  const count = offsets.length - 1
  const rowAt = (y: number) => {
    let low = 0
    let high = count - 1
    while (low < high) {
      const mid = (low + high + 1) >> 1
      if (offsets[mid] <= y) low = mid
      else high = mid - 1
    }
    return low
  }
  return [rowAt(top), rowAt(Math.max(top, bottom - 1))]
}

export interface WindowedRowsProps {
  count: number
  rowKey: (index: number) => React.Key
  renderRow: (index: number) => React.ReactNode
  /** 還沒量到之前的列高(px);每一種列量到一列之後換成實量 */
  estimatedRowHeight: number
  /** 高度會不同的列分開估(例:有沒有說明文字);同一種列當作一樣高 */
  rowKind?: (index: number) => string
  /** 游標(反白)所在的列;焦點在列上的清單不必傳,自己認得 */
  activeIndex?: number
  /** 鍵盤到不了的列(停用、又沒有說明原因) */
  isUnreachable?: (index: number) => boolean
  /** 另外要一直畫著的列(最寬的那一列 `widestTextIndex`、打字正要跳去的那一列);-1 = 沒有 */
  alwaysDrawn?: readonly number[]
  /** 這一段的容器,呼叫端要認得「焦點是不是在這一段」時傳 */
  containerRef?: React.MutableRefObject<HTMLDivElement | null>
  /** 這一段前面已經有幾項 */
  positionOffset?: number
  /** 整份共幾項 */
  setSize?: number
}

/** 字最寬的那一列(全形字算兩格);沒有字 → -1。純函式。 */
export function widestTextIndex(count: number, textOf: (index: number) => string): number {
  let widest = -1
  let most = 0
  for (let i = 0; i < count; i++) {
    let width = 0
    for (const char of textOf(i)) width += char.charCodeAt(0) > 0xff ? 2 : 1
    if (width > most) { most = width; widest = i }
  }
  return widest
}

/** 列高的帳:量到的逐列記,沒量到的照同一種列上一次量到的高。 */
class RowHeights {
  // 在建構式裡給值:寫在欄位上的話,建置會為舊瀏覽器在每個用到清單的元件裡多塞一段相容小工具
  private declare byKey: Map<React.Key, number>
  private declare byKind: Map<string, number>
  constructor(private readonly estimate: number) {
    this.byKey = new Map()
    this.byKind = new Map()
  }
  of(key: React.Key, kind: string) { return this.byKey.get(key) ?? this.byKind.get(kind) ?? this.estimate }
  knows(key: React.Key) { return this.byKey.has(key) }
  /** 記一批量到的高;有任何一列的位置要重算 → true。同一列的高變了(密度、寬度換行)→ 舊的量測全部作廢。 */
  record(measured: ReadonlyArray<{ key: React.Key; kind: string; height: number }>): boolean {
    const moved = measured.some(({ key, kind, height }) => this.of(key, kind) !== height)
    if (measured.some(({ key, height }) => this.byKey.has(key) && this.byKey.get(key) !== height)) {
      this.byKey.clear()
      this.byKind.clear()
    }
    for (const { key, kind, height } of measured) {
      this.byKey.set(key, height)
      if (!this.byKind.has(kind)) this.byKind.set(kind, height)
    }
    return moved
  }
}

const NEVER = () => false
const ONE_KIND = () => ''
const NONE: readonly number[] = []

/** 一段同類的列,只畫看得到的與釘住的。列要經 `useWindowedRowAttributes` 把屬性掛到自己的 DOM 節點。 */
export function WindowedRows({
  count, rowKey, renderRow, estimatedRowHeight, rowKind = ONE_KIND, activeIndex, isUnreachable = NEVER, alwaysDrawn = NONE,
  containerRef: givenRef, positionOffset = 0, setSize = count,
}: WindowedRowsProps) {
  const ownRef = React.useRef<HTMLDivElement | null>(null)
  const containerRef = givenRef ?? ownRef
  const viewportRef = React.useRef<HTMLElement | null>(null)
  const [heights] = React.useState(() => new RowHeights(estimatedRowHeight))
  const [range, setRange] = React.useState<[number, number]>([0, FIRST_PAINT_ROWS])
  // 記哪一筆、不記第幾列:資料重排或前面多出幾筆時,焦點那一列才留得住
  const [focusedKey, setFocusedKey] = React.useState<React.Key | null>(null)
  const [, redraw] = React.useReducer((n: number) => n + 1, 0)
  const positions = React.useRef(new Map<React.Key, WindowedRowPosition>())

  const all = count < WINDOWED_ROWS_MIN
  const offsets = rowOffsets(all ? 0 : count, (i) => heights.of(rowKey(i), rowKind(i)))
  const latest = React.useRef({ offsets, range, count, all, rowKey, rowKind })
  latest.current = { offsets, range, count, all, rowKey, rowKind }

  /** 照此刻的捲動位置要畫的範圍;null = 現在畫的還夠,不重畫。 */
  const rangeForScroll = React.useCallback((): [number, number] | null => {
    const container = containerRef.current
    const viewport = viewportRef.current
    const now = latest.current
    if (!container || !viewport || now.all) return null
    const viewportBox = viewport.getBoundingClientRect()
    // 開場動畫會縮放整個浮層:外框是縮放後的,除回來才是版面上的距離
    const scale = viewport.offsetHeight > 0 && viewportBox.height > 0 ? viewportBox.height / viewport.offsetHeight : 1
    const top = (viewportBox.top - container.getBoundingClientRect().top) / scale
    const [first, last] = rowsWithin(now.offsets, top, top + viewport.clientHeight)
    const slack = OVERSCAN / 2
    const enough = now.range[0] <= Math.max(0, first - slack) && now.range[1] >= Math.min(now.count - 1, last + slack)
    return enough ? null : [Math.max(0, first - OVERSCAN), Math.min(now.count - 1, last + OVERSCAN)]
  }, [containerRef])

  /** 量畫出來的列(getComputedStyle 的 height 不受開場縮放影響)。捲動時只量新出現的,尺寸變了才全部重量。 */
  const measure = React.useCallback((onlyNew: boolean): boolean => {
    const container = containerRef.current
    const now = latest.current
    if (!container || now.all) return false
    const measured: Array<{ key: React.Key; kind: string; height: number }> = []
    for (const row of container.querySelectorAll<HTMLElement>(':scope > [data-windowed-row]')) {
      const index = Number(row.dataset.windowedRow)
      if (!(index < now.count)) continue
      const key = now.rowKey(index)
      if (onlyNew && heights.knows(key)) continue
      const height = Number.parseFloat(getComputedStyle(row).height)
      if (height > 0) measured.push({ key, kind: now.rowKind(index), height })
    }
    return heights.record(measured)
  }, [heights, containerRef])

  React.useLayoutEffect(() => {
    const container = containerRef.current
    const viewport = container?.closest<HTMLElement>('[data-radix-scroll-area-viewport]') ?? null
    viewportRef.current = viewport
    if (all || !container || !viewport) return
    // flushSync:捲動事件在繪製前送達,同一幀就補上新的列,不會先看到一段空白
    const onScroll = () => {
      const next = rangeForScroll()
      if (next) flushSync(() => setRange(next))
    }
    viewport.addEventListener('scroll', onScroll, { passive: true })
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => {
      if (measure(false)) redraw()
      const next = rangeForScroll()
      if (next) setRange(next)
    })
    observer?.observe(viewport)
    observer?.observe(container)
    return () => {
      viewport.removeEventListener('scroll', onScroll)
      observer?.disconnect()
    }
  }, [all, containerRef, measure, rangeForScroll])

  // 每次畫完、繪製前:量新出現的列;位置因此變了,或捲動位置已經不在畫出來的範圍裡(清單換了內容)→ 同一幀再畫一次
  // eslint-disable-next-line react-hooks/exhaustive-deps -- 刻意每次畫完都跑;量過的列不再量、範圍夠了就回 null,所以會停(2026-12-22 新增)
  React.useLayoutEffect(() => {
    if (measure(true)) redraw()
    const next = rangeForScroll()
    if (next) setRange(next)
  })

  const onFocus = (event: React.FocusEvent<HTMLDivElement>) => {
    // 子選單的內容 Portal 出去、在 React 樹裡也冒泡到這裡,只收真的在這一段裡的
    if (!(event.target instanceof Element) || !event.currentTarget.contains(event.target)) return
    const row = event.target.closest<HTMLElement>('[data-windowed-row]')
    if (row) setFocusedKey(rowKey(Number(row.dataset.windowedRow)))
  }

  const children: React.ReactNode[] = []
  const drawRow = (index: number) => {
    const key = rowKey(index)
    const posInSet = positionOffset + index + 1
    let position = positions.current.get(key)
    // 同一列位置沒變就給同一個物件:捲動時已經在畫面上的列不必重畫
    if (!position || position.index !== index || position.posInSet !== posInSet || position.setSize !== setSize) {
      position = { index, posInSet, setSize }
      positions.current.set(key, position)
    }
    children.push(<WindowedRowContext.Provider key={key} value={position}>{renderRow(index)}</WindowedRowContext.Provider>)
  }
  if (all) for (let i = 0; i < count; i++) drawRow(i)
  else {
    const drawn = pinnedRows(count, activeIndex ?? indexOfKey(count, rowKey, focusedKey), alwaysDrawn, isUnreachable)
    for (let i = Math.min(range[0], count - 1); i <= Math.min(range[1], count - 1); i++) drawn.add(i)
    let next = 0
    for (const index of Array.from(drawn).sort((a, b) => a - b)) {
      if (index > next) children.push(<div key={`blank-before-${index}`} aria-hidden style={{ height: offsets[index] - offsets[next] }} />)
      drawRow(index)
      next = index + 1
    }
  }

  return <div ref={containerRef} role="presentation" onFocus={onFocus}>{children}</div>
}
