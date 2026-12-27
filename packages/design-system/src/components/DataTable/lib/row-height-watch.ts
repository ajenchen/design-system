/**
 * 格子內容不經過表格 render 自己改高(格子裡展開明細、圖片晚載入、多行輸入框打字)時,告訴 DataTable 重量三區等高。
 * 只有「有可能長高 × 有兩區以上」的表會用(data-table.tsx `rowsMayGrow` / `multiRegion`);平常不量:
 *
 * - **寬變** → 重量(換行取決於寬;觀察後必送的第一次回呼也走這條)。
 * - **長高**:沒有虛擬捲動時,任何一區的列長高都會讓列容器變高。容器高變了只讀每一區「最後一列的底」一次,底不齊才重量;
 *   加列、刪列、重量後寫回 min-height 也會改容器高,那時各區齊平,不重量。
 * - **變矮**:列被寫回的 min-height 撐著,列與容器都不會動,所以另外觀察「長高過的列」裡格子內容的盒(`data-dt-cell-box`,不隨列拉伸)。
 *   標準列高的列一個都不觀察。盒的高由回呼直接給,不另外讀版面;換算後等於上次量到的列高(= 重量已經算進去)就不重量。
 *
 * 換上字型時,「字型載完」(data-table.tsx 聽 loadingdone)一定重量一次,不為同一套字型量兩次。換好的排版跟那則通知誰先到都有:
 * 排版先到 → 先等通知,還不齊才量(還在載就只等兩個影格);通知先到、已經量過 → 等量到的高寫回畫面(兩個影格),還不齊才量(`hold`)。
 *
 * 一次回呼最多重量一次:瀏覽器每個畫面影格只送一次,連續變動(展開動畫)不會在同一影格重複量。
 * 虛擬捲動的表容器高 = 估計總高,捲動中一直在變,第二條改成看每一區掛著的列(`see`):列比寫回的 min-height 高 = 有一區自己長高,才重量。
 * 自己長高的列捲出去就卸下來,格子裡展開的東西跟著收掉 —— 交回那一列量過的高(`forget`),捲回來重新量,不停在長高後的高(2026-12-25)。
 */
import { layoutBorderBox } from '@/design-system/lib/layout-box'
import { OWN_ROW } from './own-table'

export interface RowHeightWatch {
  /** 每次對過此刻掛著的列之後呼叫;虛擬捲動的表從這裡開始看新掛上的列(看過的不重複)。 */
  see: (rows: readonly HTMLElement[]) => void
  /** 每次重量、min-height 還沒寫回去時呼叫:`rows[i]` 量到的自然高 `heights[i]`、那一列各區的最大值 `shared`、標準列高 `standard`。 */
  track: (rows: readonly HTMLElement[], heights: readonly number[], shared: ReadonlyMap<number, number>, standard: number) => void
  /** 「字型載完」重量之後呼叫:量到的高下一次重畫才寫回畫面,在那之前各區不齊是預期的,先不重量。 */
  hold: () => void
  disconnect: () => void
}

type TallRow = { height: number; chrome: number; boxes: Map<HTMLElement, number> }

/** 各區最後一列的底是不是齊的。每列的小數高各自取到 1/64px,列多時累積,所以容差跟著列數放寬。 */
const lanesLevel = (container: HTMLElement): boolean => {
  let min = Infinity
  let max = -Infinity
  let count = 0
  for (const lane of container.querySelectorAll<HTMLElement>(':scope > [data-datatable-panel]')) {
    const last = lane.lastElementChild
    if (!(last instanceof HTMLElement)) continue
    const bottom = last.offsetTop + last.offsetHeight
    min = Math.min(min, bottom)
    max = Math.max(max, bottom)
    count = Math.max(count, lane.childElementCount)
  }
  return max - min <= 1 + count / 64
}

export function watchRowHeights(container: HTMLElement, isVirtual: () => boolean, remeasure: () => void, forget: (rowIndex: number) => void): RowHeightWatch {
  if (typeof ResizeObserver === 'undefined') return { see() {}, track() {}, hold() {}, disconnect() {} }
  let lastWidth = -1
  let lastHeight = -1
  let stopped = false
  const tallRows = new WeakMap<HTMLElement, TallRow>()
  const rowOfBox = new WeakMap<Element, HTMLElement>()

  const observeBoxes = (row: HTMLElement, tall: TallRow) => {
    for (const box of row.querySelectorAll<HTMLElement>('[data-dt-cell-box]')) {
      // 格子裡再放一張表時,裡面那張表的盒不是這一列的
      if (tall.boxes.has(box) || box.closest('[data-row-auto]') !== row) continue
      tall.boxes.set(box, layoutBorderBox(box).height)
      rowOfBox.set(box, row)
      // 下一個影格才開始看:多半是在回呼裡重量完走到這裡,當場觀察的盒這一輪送不出去,瀏覽器會往頁面丟
      // 「ResizeObserver loop completed with undelivered notifications」,產品的錯誤監看會收到
      requestAnimationFrame(() => {
        if (!stopped && box.isConnected) ro.observe(box)
      })
    }
  }
  const tallestBox = (tall: TallRow) => Math.max(0, ...tall.boxes.values())
  // 列高 = 最高的盒 + 固定的內距與分隔線(chrome)。chrome 由「那次重量到的列高 − 當時最高的盒」得到;盒的高在量列高那一刻一起讀,
  // 不等觀察者送來:等它送來要再過一格畫面,格子剛好在這中間自己收矮就會拿收矮後的盒去算,那一列停在高的(2026-12-27)。
  const outdated = (row: HTMLElement) => {
    const tall = tallRows.get(row)!
    return Math.abs(tallestBox(tall) + tall.chrome - tall.height) > 0.5
  }
  const settle = (rows: Iterable<HTMLElement>) => {
    for (const row of rows) {
      const tall = tallRows.get(row)!
      tall.chrome = tall.height - tallestBox(tall)
    }
  }
  const seen = new WeakSet<Element>()
  const grown = new WeakSet<Element>()
  let arriving: HTMLElement[] = []
  /** 虛擬捲動:掛著的一列變了大小。比寫回的 min-height 高 → 這一區自己長高,要重量 */
  const rowGrew = (row: HTMLElement, height: number) => {
    if (!row.isConnected) {
      ro.unobserve(row)
      // 刪掉、排序走的列不算:那個列號現在是別的列,資料換了已經全部重量過
      const index = Number(row.dataset.rowIndex)
      if (grown.has(row) && !container.querySelector(`${OWN_ROW}[data-row-index="${index}"]`)) forget(index)
      return false
    }
    if (height <= (parseFloat(row.style.minHeight) || 0) + 0.5) return false
    grown.add(row)
    return true
  }
  const waiting = new Set<HTMLElement>()
  let queued = false
  // 還在載(可能很久):先看。已經載完:「字型載完」的通知還在路上,等它到了、重量過了再看
  const afterFonts = () => {
    if (document.fonts.status === 'loading') recheck()
    else void document.fonts.ready.then(() => requestAnimationFrame(recheck))
  }
  const recheck = () => {
    queued = false
    if (stopped || container.clientWidth === 0) return
    if ((!isVirtual() && !lanesLevel(container)) || [...waiting].some(outdated)) remeasure()
    settle(waiting)
    waiting.clear()
  }

  const ro = new ResizeObserver((entries) => {
    // 整張表藏起來(分頁籤 / 收合區塊切走,寬 0):量不到高,什麼都不做;再出現時寬從 0 變回來,走「寬變」重量一次
    if (container.clientWidth === 0) { lastWidth = 0; return }
    let stale = false
    let widthChanged = false
    const touched = new Set<HTMLElement>()
    for (const entry of entries) {
      if (entry.target === container) {
        const { width, height } = entry.contentRect
        if (width !== lastWidth) stale = widthChanged = true
        else if (height !== lastHeight && !isVirtual() && !lanesLevel(container)) stale = true
        lastWidth = width
        lastHeight = height
        continue
      }
      if (seen.has(entry.target)) {
        const row = entry.target as HTMLElement
        if (rowGrew(row, entry.borderBoxSize?.[0]?.blockSize ?? row.offsetHeight)) stale = true
        continue
      }
      const box = entry.target as HTMLElement
      const row = rowOfBox.get(box)
      const tall = row && tallRows.get(row)
      if (!row || !tall) continue
      if (!box.isConnected) {
        ro.unobserve(box)
        tall.boxes.delete(box)
        // 列還在、只有盒換了一個(出現 / 清掉錯誤訊息時格子換結構):接著看新的那個
        if (row.isConnected) observeBoxes(row, tall)
        continue
      }
      // 編輯中的格沒有這個記號、盒撐滿整格:高不是內容的高,不看。離開編輯時由 data-table.tsx 重量那一列
      if (!box.hasAttribute('data-dt-cell-box')) continue
      tall.boxes.set(box, entry.borderBoxSize?.[0]?.blockSize ?? box.offsetHeight)
      touched.add(row)
    }
    if ([...touched].some(outdated)) stale = true
    if (queued || (stale && !widthChanged && document.fonts?.status === 'loading')) {
      for (const row of touched) waiting.add(row)
      if (!queued) requestAnimationFrame(() => requestAnimationFrame(afterFonts))
      queued = true
      if (!widthChanged) return
    }
    if (stale) remeasure()
    settle(touched)
  })
  ro.observe(container)

  return {
    see(rows) {
      if (!isVirtual()) return
      const wasIdle = arriving.length === 0
      for (const row of rows) {
        // 格子裡再放一張表時,裡面那張表的列由它自己看
        if (seen.has(row) || row.closest('[data-datatable-rows]') !== container) continue
        seen.add(row)
        arriving.push(row)
      }
      // 下一個影格才開始看:理由同 observeBoxes
      if (wasIdle && arriving.length > 0) requestAnimationFrame(() => {
        for (const row of arriving) if (!stopped && row.isConnected) ro.observe(row)
        arriving = []
      })
    },
    track(rows, heights, shared, standard) {
      rows.forEach((row, i) => {
        const height = heights[i]
        const known = tallRows.get(row)
        if (known) { known.height = height; return }
        // 只看撐高這一列的那一區;比較矮的區怎麼變矮都不影響列高
        if (height <= standard + 0.5 || height < (shared.get(Number(row.dataset.rowIndex)) ?? 0) - 0.5) return
        const tall: TallRow = { height, chrome: 0, boxes: new Map() }
        tallRows.set(row, tall)
        observeBoxes(row, tall)
        settle([row])
      })
    },
    hold() {
      if (queued) return
      queued = true
      requestAnimationFrame(() => requestAnimationFrame(recheck))
    },
    disconnect() {
      stopped = true
      ro.disconnect()
    },
  }
}
