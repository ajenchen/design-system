// @internal — Calendar 月格陣的量測(欄寬 → 窄寬旗標、格高 → 每格放得下幾列 k;BL-018 由 calendar.tsx 拆出,內容逐字搬移);不從 index 匯出
// (scripts/gates/static/gen-component-indexes.mjs 只 re-export `calendar-*.tsx`,`.ts` 不進 index)。只給 calendar.tsx 用。
// 規格 calendar.spec.md「窄寬度」(斷點看欄寬、不看視窗寬)、「每格筆數與「+N」」(k 依格高;算式住 ./calendar-geometry.ts calendarRowsThatFit)。
import * as React from 'react'
import { flushSync } from 'react-dom'
import { onFontsLoaded } from '@/design-system/lib/font-load'
import { layoutBorderBox } from '@/design-system/lib/layout-box'
import { type CalendarFont, calendarFontOf, calendarKeepFont, calendarRowsThatFit } from './calendar-geometry'
import type { CalendarView } from './calendar-toolbar-context'

export interface CalendarMonthMeasure {
  /** 掛在週列格陣上(./calendar-month-grid.tsx `weeksGridRef`) */
  weeksGridRef: React.MutableRefObject<HTMLDivElement | null>
  /** 量到的欄寬;還沒量到(SSR / 第一次 render 之前)= null */
  columnWidth: number | null
  /** 事件字的字型(canvas 量時間字用;同 ./calendar-time-grid.tsx);還沒量到 = null */
  font: CalendarFont | null
  /** 每格放得下幾列 k;還沒量到 = Infinity(不限,全部畫出來) */
  maxRows: number
}

/**
 * ── 量欄寬與格高(calendar.spec.md「窄寬度」:斷點看欄寬、不看視窗寬;「每格筆數與「+N」」:k 依格高)───────────────────
 * ResizeObserver 掛在週列格陣上;量一個日期格的外框(各週等高、各欄等寬,量一格就夠):寬 = 欄寬(含它自己的右格線),高 = 格高(含自己的底線)。
 * 欄是 minmax(0, 1fr)、列是 minmax(格最小高, 1fr):容器有高時兩者都只跟著容器走,不被內容撐 → 旗標與 k 不會來回跳。
 * 欄的組成(隱藏週末、週數欄)或週數(4–6 週)變了,格陣本身不一定變大小、觀察者不會叫,所以隨 gridTemplateColumns / weekCount 重掛並當場量一次。
 * useLayoutEffect:第一次量在畫面出來之前,窄容器不會先閃一下寬版的字、矮格子不會先畫出放不下的列。
 * 量版面尺寸、不量畫面尺寸(calendar.spec.md「窄寬度」:斷點看欄寬;「每格筆數」:k 看格高):Dialog / Popover 開場縮放時
 * getBoundingClientRect 會少算(欄寬 62 在 scale(0.95) 下量到 58.9 → 誤判成窄),縮放結束觀察者不再叫 —— 量法唯一住處 lib/layout-box.ts。
 * `texts`:會用 `font` 量寬的字;字寬變了 `font` 才換一份。
 * k 與上一次相同時 setState 不重畫(React 對同值 bail out)—— 容器高度在兩個整數 k 之間變動時元件不重畫。
 */
export function useCalendarMonthMeasure(gridTemplateColumns: string, weekCount: number, view: CalendarView, texts: readonly string[]): CalendarMonthMeasure {
  const weeksGridRef = React.useRef<HTMLDivElement | null>(null)
  const [columnWidth, setColumnWidth] = React.useState<number | null>(null)
  const [font, setFont] = React.useState<CalendarFont | null>(null)
  // 還沒量到(SSR / 第一次 render 之前)= 不限,全部畫出來
  const [maxRows, setMaxRows] = React.useState<number>(Infinity)
  React.useLayoutEffect(() => {
    const grid = weeksGridRef.current
    if (!grid) return
    const measure = () => {
      const cell = grid.querySelector<HTMLElement>('[role="gridcell"]')
      if (!cell) return
      const size = layoutBorderBox(cell)
      if (size.width === 0) return // 整塊藏著(例:切到別的分頁):留著原本的,切回來第一格才不會全收成「+N」
      setColumnWidth(size.width)
      setFont(calendarKeepFont(calendarFontOf(cell, texts)))
      // k 的算式住在 calendar-geometry.ts(與 CSS 讀同一批常數,M17);傳給 layoutMonth 的 maxRows 只有這一個來源。
      // 一列多高量日期那一列(格子的第一個子元素,高 = 日期框 = --tag-height-md,跟事件列、「+N」同高):瀏覽器字級調大時它跟著變高
      const dateRow = layoutBorderBox(cell.firstElementChild!)
      setMaxRows(calendarRowsThatFit(size.height, dateRow.height))
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => flushSync(measure)) // 繪製前送達,同一格就畫對(一開始藏著、第一次打開)
    observer.observe(grid)
    const stopFonts = onFontsLoaded(measure) // 字型檔晚到:格陣的寬沒變,觀察者不響
    return () => { observer.disconnect(); stopFonts() }
    // view:切到週 / 日 / 議程時月格陣卸載(觀察的是舊元素),切回月檢視要對新掛上的格陣重新量、重新觀察(calendar-views.spec.md「工具列」檢視切換)
  }, [gridTemplateColumns, weekCount, view, texts])
  return { weeksGridRef, columnWidth, font, maxRows }
}
