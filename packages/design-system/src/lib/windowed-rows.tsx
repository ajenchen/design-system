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
 * **資料變動時,看到的那幾筆留在原處**(`seen`):捲動時記下看到的是哪幾筆、各在哪裡,畫完發現它們移了多少,捲動位置就跟多少。
 * 不靠瀏覽器的捲動錨定:它認的是 DOM 節點,這裡的列隨捲動進出 DOM。把看到的那幾列釘在 DOM 裡也不夠 —— 捲到底再跳回中間,前面多 30 筆
 * 照樣跟著跑(2026-12-26 實測,Chromium)。所以這一段關掉錨定(`overflowAnchor`),免得兩邊各補一次;上面另一段變動時仍由瀏覽器補。
 *
 * 為什麼不用已經裝著的 `@tanstack/react-virtual`:它進 Select / Combobox / Calendar 的必載碼,每個使用端都要付,
 * 而這是選用功能;這裡只需要「一段直向的列 + 空白」,用不到它的量測快取與水平軸。
 */

import * as React from 'react'
import { useLayoutEffect } from '@/design-system/hooks/effects'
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

/**
 * 這一列屬於哪一段(那一段的容器)。認「這一列是不是我的」一律用這個,不比「上一層元素就是我」:產品可以在一列外面包自己的元素;
 * 也不能只看在不在裡面:子選單的內容在 DOM 裡就在上層選單裡面、在 React 樹裡也冒泡到上層,它的列號是它自己那一段的。
 */
export const rowsOf = (row: Element) => row.closest('[data-windowed-rows]')

export const scrollAreaOf = (container: HTMLElement | null) => container?.closest<HTMLElement>('[data-radix-scroll-area-viewport]')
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
  const [heights] = React.useState(() => new RowHeights(estimatedRowHeight))
  const [range, setRange] = React.useState<[number, number]>([0, FIRST_PAINT_ROWS])
  // 記哪一筆、不記第幾列:資料重排或前面多出幾筆時,焦點那一列才留得住
  const [focusedKey, setFocusedKey] = React.useState<React.Key | null>(null)
  const [, redraw] = React.useReducer((n: number) => n + 1, 0)
  const positions = React.useRef(new Map<React.Key, WindowedRowPosition>())
  /** 看到的是哪幾筆、各在這一段的哪裡(上緣,px) */
  const seen = React.useRef(new Map<React.Key, number>())
  const scrolledTo = React.useRef(0)

  const all = count < WINDOWED_ROWS_MIN
  const offsets = rowOffsets(count, (i) => heights.of(rowKey(i), rowKind(i)))
  const now = { offsets, range, count, all, rowKey, rowKind }
  const latest = React.useRef(now)
  // 提交才換:捲動、尺寸的通知拿它去對畫面上的列,重畫時就換的話,資料換到一半(還沒換上)時一捲就跳走
  React.useInsertionEffect(() => { latest.current = now })

  /** 量列高、把看到的那幾筆留在原處、照捲動位置補畫。每次畫完、捲動、尺寸變了都走這一支;沒有要改的就不重畫。 */
  const follow = React.useCallback((sizeChanged: boolean) => {
    const container = containerRef.current
    const viewport = scrollAreaOf(container)
    const { offsets, count, all, range, rowKey, rowKind } = latest.current
    if (!container || !viewport) return
    // 量畫出來的列(getComputedStyle 的 height 不受開場縮放影響)。平常只量新出現的,尺寸變了才全部重量
    const measured: Array<{ key: React.Key; kind: string; height: number }> = []
    for (const row of container.querySelectorAll<HTMLElement>('[data-windowed-row]')) {
      const index = Number(row.dataset.windowedRow)
      if (index >= count || (!sizeChanged && heights.knows(rowKey(index))) || rowsOf(row) !== container) continue
      // 產品在外面包的元素也占高,量到最外面那一層;那一層沒有自己的框(display: contents)就留裡面的
      let height = 0
      for (let box = row; box !== container; box = box.parentElement!) height = parseFloat(getComputedStyle(box).height) || height
      if (height) measured.push({ key: rowKey(index), kind: rowKind(index), height })
    }
    if (heights.record(measured)) redraw()

    const viewportBox = viewport.getBoundingClientRect()
    // 開場動畫會縮放整個浮層:外框是縮放後的,除回來才是版面上的距離
    const scale = viewportBox.height / viewport.offsetHeight || 1
    let top = (viewportBox.top - container.getBoundingClientRect().top) / scale
    // 看到的那幾筆裡,新順序排最前面的那一筆移了多少 —— 跟每一列都畫時瀏覽器認的是同一筆(有一筆被移到最後時,認的是留下來的)。
    // 整份重排(上下反了、又沒有兩筆移一樣多)沒有原處,不動
    let shift = 0
    let first = 0
    let lastWas = -1
    let lastBy = NaN
    for (let i = 0; i < count; i++) {
      const was = seen.current.get(rowKey(i))
      if (was === undefined) continue
      const by = offsets[i] - was
      const agreed = Math.abs(by - lastBy) < 1
      if (lastWas < 0) first = by
      shift = agreed || was > lastWas ? first : 0
      if (agreed) break
      lastWas = was
      lastBy = by
    }
    if (Math.abs(shift) >= 1) {
      const before = viewport.scrollTop
      // 內容變短時,瀏覽器已經先把捲動位置夾到底:從原本捲到的地方算
      viewport.scrollTop = shift + (before + viewport.clientHeight < viewport.scrollHeight - 1 ? before : scrolledTo.current)
      top += viewport.scrollTop - before
    }
    scrolledTo.current = viewport.scrollTop
    // 看得到第幾列到第幾列;都看不到 → 最接近的那一列
    let from = 0
    let to = 0
    for (let i = 0; i < count; i++) {
      if (offsets[i] <= top) from = to = i
      else if (offsets[i] < top + viewport.clientHeight) to = i
    }
    seen.current.clear()
    // 停在最上面時不記(新的筆數出現在前面就該看得到);可視範圍的上緣不在這一段 = 由別段認
    if (scrolledTo.current > 0 && top >= 0 && top < offsets[count]) for (let i = from; i <= to; i++) seen.current.set(rowKey(i), offsets[i])
    const slack = OVERSCAN / 2
    const enough = all || (range[0] <= Math.max(0, from - slack) && range[1] >= Math.min(count - 1, to + slack))
    if (!enough) setRange([Math.max(0, from - OVERSCAN), Math.min(count - 1, to + OVERSCAN)])
  }, [heights, containerRef])

  useLayoutEffect(() => {
    const container = containerRef.current
    const viewport = scrollAreaOf(container)
    if (!container || !viewport) return
    // flushSync:捲動事件在繪製前送達,同一幀就補上新的列,不會先看到一段空白
    const onScroll = () => flushSync(() => follow(false))
    viewport.addEventListener('scroll', onScroll, { passive: true })
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => follow(true))
    observer?.observe(viewport)
    observer?.observe(container)
    return () => {
      viewport.removeEventListener('scroll', onScroll)
      observer?.disconnect()
    }
  }, [containerRef, follow])

  // 每次畫完、繪製前:量新出現的列;位置因此變了,或捲動位置已經不在畫出來的範圍裡(清單換了內容)→ 同一幀再畫一次
  // 刻意每次畫完都跑;量過的列不再量、範圍夠了就不設,所以會停(2026-12-22 新增)
  useLayoutEffect(() => follow(false))

  const onFocus = (event: React.FocusEvent<HTMLDivElement>) => {
    const row = (event.target as Element).closest<HTMLElement>('[data-windowed-row]')
    if (row && rowsOf(row) === event.currentTarget) setFocusedKey(rowKey(Number(row.dataset.windowedRow)))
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

  return <div ref={containerRef} role="presentation" data-windowed-rows="" onFocus={onFocus} style={{ overflowAnchor: 'none' }}>{children}</div>
}
