/**
 * 格子內容不經過表格 render 自己改高(格子裡展開明細、圖片晚載入、多行輸入框打字)時,告訴 DataTable 重量三區等高。
 * 只有「有可能長高 × 有兩區以上」的表會用(data-table.tsx `rowsMayGrow` / `multiRegion`);平常不量:
 *
 * - **寬變** → 重量(換行取決於寬)。表格量列高時記下當時的寬:接上後必送的第一次回呼寬沒變,不重量(BL-1418;修前打開一次量兩趟)。
 * - **長高**:沒有虛擬捲動時,任何一區的列長高都會讓列容器變高。容器高變了只讀每一區「最後一列的底」一次,底不齊才重量;
 *   加列、刪列、重量後寫回 min-height 也會改容器高,那時各區齊平,不重量。
 * - **變矮**:列被寫回的 min-height 撐著,列與容器都不會動,所以另外觀察「長高過的列」裡格子內容的盒(`data-dt-cell-box`,不隨列拉伸)。
 *   標準列高的列一個都不觀察。盒的高由回呼直接給,不另外讀版面;換算後等於上次量到的列高(= 重量已經算進去)就不重量。
 *   登記只有一個入口(`record`),每次重量都走:記的換算不回量到的高就整份重記 —— 錯誤訊息出現、藏欄再放回、換釘選區,盒都會換成別的元素。
 *
 * 換上字型時,「字型載完」(data-table.tsx 聽 loadingdone)一定重量一次,不為同一套字型量兩次。換好的排版跟那則通知誰先到都有:
 * 排版先到 → 先等通知,還不齊才量(還在載就只等兩個影格);通知先到、已經量過 → 等量到的高寫回畫面(兩個影格),還不齊才量(`hold`)。
 *
 * 一次回呼最多重量一次:瀏覽器每個畫面影格只送一次,連續變動(展開動畫)不會在同一影格重複量。
 * 虛擬捲動的表容器高 = 估計總高,捲動中一直在變,第二條改成看每一區掛著的列(`see`):列比寫回的 min-height 高 = 有一區自己長高,才重量。
 * 自己長高的列捲出去就卸下來,格子裡展開的東西跟著收掉 —— 交回那一列量過的高(`forget`),捲回來重新量,不停在長高後的高(2026-12-25)。
 * 其他高列捲回來是新的元素、列高還記著,不重量;「列高 − 盒高」記在哪一區第幾列上(`chromeAt`),直接接著看。
 */
import { flushSync } from 'react-dom'
import { layoutBorderBox } from '@/design-system/lib/layout-box'
import { OWN_ROW } from './own-table'
import { pauseWatch } from './pause-watch'

export interface RowHeightWatch {
  /** 每次對過此刻掛著的列之後呼叫;虛擬捲動的表從這裡開始看新掛上的列(看過的不重複)。 */
  see: (rows: readonly HTMLElement[]) => void
  /** 每次重量、min-height 還沒寫回去時呼叫:`rows[i]` 量到的自然高 `heights[i]`、那一列各區的最大值 `shared`、標準列高 `standard`;`all` = 掛著的列這一趟全都量了。 */
  track: (rows: readonly HTMLElement[], heights: readonly number[], shared: ReadonlyMap<number, number>, standard: number, all: boolean) => void
  /** 「字型載完」重量之後呼叫:量到的高下一次重畫才寫回畫面,在那之前各區不齊是預期的,先不重量。 */
  hold: () => void
  /** 虛擬化器正要在列的尺寸通知裡把列容器改高時呼叫(lib/pause-watch.ts)。虛擬捲動的表只看容器的寬,晚一格不少看到什麼。 */
  pause: () => void
  disconnect: () => void
}

type TallRow = { height: number; chrome: number; boxes: Map<HTMLElement, number> }

/** 各區最後一列的底是不是齊的。每列的小數高各自取到 1/64px,列多時累積,所以容差跟著列數放寬。 */
const lanesLevel = (container: HTMLElement): boolean => {
  const bottoms: number[] = []
  let count = 0
  for (const lane of container.querySelectorAll<HTMLElement>(':scope > [data-datatable-panel]')) {
    const last = lane.lastElementChild
    if (!(last instanceof HTMLElement)) continue
    bottoms.push(last.offsetTop + last.offsetHeight)
    count = Math.max(count, lane.childElementCount)
  }
  return Math.max(...bottoms) - Math.min(...bottoms) <= 1 + count / 64
}

export function watchRowHeights(container: HTMLElement, isVirtual: () => boolean, remeasure: () => void, forget: (rowIndex: number) => void): RowHeightWatch {
  if (typeof ResizeObserver === 'undefined') return { see() {}, track() {}, hold() {}, pause() {}, disconnect() {} }
  let lastWidth = -1
  let lastHeight = -1
  let stopped = false
  const tallRows = new WeakMap<HTMLElement, TallRow>()
  const rowOfBox = new WeakMap<Element, HTMLElement>()

  // 格子裡再放一張表時,裡面那張表的盒不是這一列的
  const boxesIn = (row: HTMLElement) => [...row.querySelectorAll<HTMLElement>('[data-dt-cell-box]')].filter((box) => box.closest('[data-row-auto]') === row)
  const startWatching = (row: HTMLElement, tall: TallRow) => {
    tallRows.set(row, tall)
    for (const box of tall.boxes.keys()) {
      if (rowOfBox.has(box)) continue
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
  /** 虛擬捲動的列捲走就換元素:哪一區第幾列的 chrome */
  const chromeAt = new Map<string, number>()
  const placeOf = (row: HTMLElement) => `${row.parentElement?.dataset.datatablePanel}|${row.dataset.rowIndex}`
  /** 量好一列就登記。記的換算得回量到的高 → 只換列高;換算不回去(盒換成別的元素、內距變了、剛長高)→ 當場把此刻的盒整份重記 */
  const record = (row: HTMLElement, height: number) => {
    let tall = tallRows.get(row)
    if (tall) tall.height = height
    if (!tall || outdated(row)) {
      tall = { height, chrome: 0, boxes: new Map(boxesIn(row).map((box) => [box, layoutBorderBox(box).height])) }
      tall.chrome = height - tallestBox(tall)
      startWatching(row, tall)
    }
    if (isVirtual()) chromeAt.set(placeOf(row), tall.chrome)
  }
  const seen = new Set<HTMLElement>()
  const grown = new WeakSet<Element>()
  let arriving: HTMLElement[] = []
  /** 虛擬捲動:卸下來的一列,連同它的盒都不再看。自己長高過的交回量過的高 */
  const drop = (row: HTMLElement) => {
    seen.delete(row)
    ro.unobserve(row)
    for (const box of tallRows.get(row)?.boxes.keys() ?? []) ro.unobserve(box)
    // 刪掉、排序走的列不算:那個列號現在是別的列,資料換了已經全部重量過
    const index = Number(row.dataset.rowIndex)
    if (grown.has(row) && !container.querySelector(`${OWN_ROW}[data-row-index="${index}"]`)) forget(index)
  }
  /** 虛擬捲動:掛著的一列變了大小。比寫回的 min-height 高 → 這一區自己長高,要重量 */
  const rowGrew = (row: HTMLElement, height: number) => {
    if (!row.isConnected) { drop(row); return false }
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
    waiting.clear()
  }

  const ro = new ResizeObserver((entries) => {
    // 整張表藏起來(分頁籤 / 收合區塊切走,寬 0):量不到高,什麼都不做;再出現時寬從 0 變回來,走「寬變」重量一次
    if (container.clientWidth === 0) { lastWidth = 0; return }
    const reshown = lastWidth === 0
    let stale = false
    let widthChanged = false
    const touched = new Set<HTMLElement>()
    for (const entry of entries) {
      if (entry.target === container) {
        const { width, height } = entry.contentRect
        if (Math.abs(width - lastWidth) > 0.01) stale = widthChanged = true // 量列高時記的寬只給到小數三位
        else if (height !== lastHeight && !isVirtual() && !lanesLevel(container)) stale = true
        lastWidth = width
        lastHeight = height
        continue
      }
      const box = entry.target as HTMLElement
      if (seen.has(box)) {
        if (rowGrew(box, entry.borderBoxSize?.[0]?.blockSize ?? box.offsetHeight)) stale = true
        continue
      }
      const row = rowOfBox.get(box)
      const tall = row && tallRows.get(row)
      if (!row || !tall) continue
      if (!box.isConnected) {
        ro.unobserve(box)
        if (tall.boxes.delete(box) && row.isConnected) touched.add(row)
        continue
      }
      // 編輯中的格沒有這個記號、盒撐滿整格:高不是內容的高,不看。進編輯、打字、離開由 data-table.tsx 重量那一列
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
    if (!stale) return
    // 剛再出現:量到的高在同一格就寫上去,不讓人先看到一格三區高低不齊(藏著時換了內容、密度、寬)
    if (reshown) flushSync(remeasure)
    else remeasure()
    // 量的時候清掉過 min-height,寫回去之後還沒排版。同一輪接著收到通知的虛擬化器,瀏覽器給它的還是清掉那一刻的高:先扣掉、下一輪再補回來,
    // 扣的時候跟補的時候算在「看得到的上面」的列不一樣,捲動位置就跑了(切到別的分頁籤再切回來,釘了欄的換行長表移 147px)→ 當場排好再讓出去
    if (isVirtual()) layoutBorderBox(container)
  })
  ro.observe(container)
  const watched = pauseWatch(ro, container)

  return {
    see(rows) {
      if (!isVirtual()) return
      // 列在尺寸通知裡卸下來時(拖換行欄的寬,列變高、放不下的卸掉),大小變成 0、又不在畫面上,瀏覽器那一輪送不到,同樣丟錯 → 卸下的同一次重畫就放掉
      for (const row of seen) if (!row.isConnected) drop(row)
      const wasIdle = arriving.length === 0
      for (const row of rows) {
        // 格子裡再放一張表時,裡面那張表的列由它自己看
        if (seen.has(row) || row.closest('[data-datatable-rows]') !== container) continue
        seen.add(row)
        arriving.push(row)
        // 帶著記住的高掛上來的(捲回來):盒的高等觀察者送來,不為它重排
        const chrome = chromeAt.size && row.style.minHeight && !tallRows.has(row) ? chromeAt.get(placeOf(row)) : undefined
        if (chrome !== undefined) startWatching(row, { height: parseFloat(row.style.minHeight), chrome, boxes: new Map(boxesIn(row).map((box) => [box, 0])) })
      }
      // 下一個影格才開始看:理由同 startWatching
      if (wasIdle && arriving.length > 0) requestAnimationFrame(() => {
        for (const row of arriving) if (!stopped && row.isConnected) ro.observe(row)
        arriving = []
      })
    },
    track(rows, heights, shared, standard, all) {
      // 這一趟就是在這個寬量的:觀察者接上後必送的第一次通知不必再重量一趟(BL-1418)。只量了幾列的不算:監看重接過(React 嚴格模式掛上兩次)時,
      // 其他列還沒登記進來,要靠那次通知全部重量,不然捲回來的列之後收起,三區停在高的
      if (all) lastWidth = layoutBorderBox(container).width
      rows.forEach((row, i) => {
        // 只看撐高這一列的那一區;比較矮的區怎麼變矮都不影響列高
        if (tallRows.has(row) || (heights[i] > standard + 0.5 && heights[i] >= (shared.get(Number(row.dataset.rowIndex)) ?? 0) - 0.5)) record(row, heights[i])
        else if (chromeAt.size) chromeAt.delete(placeOf(row))
      })
    },
    hold() {
      if (queued) return
      queued = true
      requestAnimationFrame(() => requestAnimationFrame(recheck))
    },
    pause: watched.pause,
    disconnect() {
      stopped = true
      watched.stop()
      ro.disconnect()
    },
  }
}
