// @internal — Calendar 月格與週 / 日時間格共用的格陣小工具(BL-018 由 calendar.tsx 拆出,內容逐字搬移);不從 index 匯出
// (scripts/gen-component-indexes.mjs 只 re-export `calendar-*.tsx`,`.ts` 不進 index)。只給 Calendar 資料夾裡的檔用。
import { addDays, isSameWeek } from 'date-fns'
import type { WeekStartsOn } from '@/design-system/lib/date-locale'

/**
 * 格子裡另有自己動作(或刻意什麼都不做)的子元素:日期鈕、事件列 / 長條 / 方塊(可點與唯讀;`data-calendar-covers`)、「+N」、清單裡的列。
 * 點到它們不算點格子空白處 —— 格子的「點一下 = 在這裡新增」用 `pressLandedOnInner` 略過(calendar.spec.md「命中區」)。
 * 2026-12-03 前是這些子元素各自 `stopPropagation()`;`@radix-ui/react-popover` 1.3.1 起那樣會讓別的開著的浮層不關(BL-214 (B),下游 ws-1203-2;
 * 判準與出處在 lib/pointer-press.ts `pressLandedOnInner`)。
 */
export const CALENDAR_OWN_CLICK = 'button, [role="button"], [data-calendar-covers], [data-calendar-more], [data-calendar-list-row]'

/**
 * 從 `date` 起往 `step` 方向找第一個看得見的日子(含 `date` 自己)。逐日用 date-fns `addDays`(日曆日,不用固定毫秒)。
 * CLDR 的週末至多兩天、一週至少五天看得見 → 至多走 2 步;上限 7 只是防呆。
 */
export function nearestShownDay(date: Date, step: 1 | -1, isShown: (day: Date) => boolean): Date {
  let day = date
  for (let i = 0; i < 7 && !isShown(day); i++) day = addDays(day, step)
  return day
}

// ── 指標底下是哪一格(滑鼠點長條時的「進格那一天」)───────────────────────────────────────────
// 長條的 DOM 在它這一週第一個看得見的日子(calendar.spec.md「跨日長條」實作備註),所以「指標底下那一格」不能從 DOM 祖先找:
// 用 document.elementsFromPoint 取指標所在點由上到下的元素,長條蓋在格子上、它底下第一個 gridcell 就是指標所在那一格。
// POC(2026-11-25,團隊行事曆「Alex 休假」7/20–7/22 三段正中各量一次):elementsFromPoint 與「逐格比外框」都得到 7/20 / 7/21 / 7/22,
// 沿 DOM 祖先找(CSS :hover 的路徑)三次都是 7/20;選 elementsFromPoint —— 週數欄、隱藏週末、捲動、祖先縮放都由瀏覽器的命中測試處理,
// 不必自己算,也較快(1000 次平均 0.010 vs 0.016 ms)。只認同一個格陣裡的格子(巢狀月曆或旁邊別的格陣不算)。

/** 指標所在點底下的那一格(不論可不可點):由上到下的命中元素裡,第一個屬於這個格陣的格子;沒有 = null */
export function cellAtPoint(grid: HTMLElement, x: number, y: number): HTMLElement | null {
  for (const el of grid.ownerDocument.elementsFromPoint(x, y)) {
    if (el instanceof HTMLElement && el.getAttribute('role') === 'gridcell' && grid.contains(el)) return el
  }
  return null
}

/**
 * 今天剛好被藏時停靠點落在哪:同一週的下一個看得見的日子,這一週後面沒有了就前一個(週五後面只剩週末 → 週五)。
 * 「今天」鈕搬停靠點也走這一支。
 */
export function shownDayNearToday(today: Date, isShown: (day: Date) => boolean, weekStartsOn: WeekStartsOn): Date {
  if (isShown(today)) return today
  const later = nearestShownDay(today, 1, isShown)
  return isSameWeek(later, today, { weekStartsOn }) ? later : nearestShownDay(today, -1, isShown)
}
