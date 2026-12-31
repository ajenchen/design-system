// @internal — Calendar 月格與週 / 日時間格共用的格陣小工具(BL-018 由 calendar.tsx 拆出,內容逐字搬移);不從 index 匯出
// (scripts/gates/static/gen-component-indexes.mjs 只 re-export `calendar-*.tsx`,`.ts` 不進 index)。只給 Calendar 資料夾裡的檔用。
import { addDays, isSameWeek } from 'date-fns'
import type { WeekStartsOn } from '@/design-system/lib/date-locale'
import { isEscapeForControl } from '@/design-system/lib/overlay-escape'
import { CALENDAR_SLOT_MINUTES } from './calendar-geometry'

/**
 * 格子裡另有自己動作的子元素:日期鈕、事件列 / 長條 / 方塊(`data-calendar-covers`)、「+N」、清單裡的列。
 * 點到它們不算點格子空白處 —— 格子的「點一下 = 在這裡新增」用 `pressLandedOnInner` 略過(calendar.spec.md「命中區」)。
 * 2026-12-03 前是這些子元素各自 `stopPropagation()`;`@radix-ui/react-popover` 1.3.1 起那樣會讓別的開著的浮層不關(BL-214 (B),下游 ws-1203-2;
 * 判準與出處在 lib/pointer-press.ts `pressLandedOnInner`)。
 */
export const CALENDAR_OWN_CLICK = 'button, [role="button"], [data-calendar-covers], [data-calendar-more], [data-calendar-list-row]'

/**
 * 按下某一份的「+N」(滑鼠主鍵、click 之前):開著的是別一份 → 先關(月格與時間格的「+N」都經它;交給 setState 的更新函式)。
 * 為什麼:@radix-ui/react-popover 1.3 起點外關閉延到 click 才判(dismissable-layer 1.2 deferPointerDownOutside)。清單 X 開著時點另一份的「+N」Y,
 * Y 的 click 先打開 Y、同一刻 X 跟著關;X 收起時焦點還給它自己的「+N」(Radix 非 modal 預設:那時還沒判到「點過外面」),
 * 焦點離開剛打開的 Y → Y 判「焦點移到外面」也關掉 → 兩份都不見(BL-233 升版回歸,新項待編號)。
 * 鎖檔的 popover 1.1.15 按下那一刻就關 X、click 再開 Y,結果是換成 Y、焦點在 Y 第一列 —— 這裡照那個時序在按下時先關。
 */
export const closeOtherMoreList = (key: string) => (current: string | null): string | null =>
  current !== null && current !== key ? null : current

/**
 * 格內模式的按鍵(月格與時間格同一份):方向鍵在這一格的 widget 之間走;Escape / F2 = 出格(焦點去 `exitTo`,忘掉從哪裡進格的)。
 * 回傳焦點要去的地方(沒有 = null);undefined = 這個鍵不歸格內模式管。
 */
export function inCellKeyTarget(
  event: React.KeyboardEvent,
  widgets: HTMLElement[],
  widget: HTMLElement,
  exitTo: () => HTMLElement | null,
  entryRef: React.MutableRefObject<string | null>,
): HTMLElement | null | undefined {
  const index = widgets.indexOf(widget)
  switch (event.key) {
    case 'Escape':
    case 'F2':
      // 格內模式是焦點所在控件自己的一層(方塊與「+N」帶 data-escape-layer):放在 Dialog 裡第一下 Esc 只出格、不關對話框;
      // 這一下若已被 Radix 用來關掉別的浮層就不動(lib/overlay-escape.ts)
      if (event.key === 'Escape' && !isEscapeForControl(event)) return undefined
      entryRef.current = null
      return exitTo()
    case 'ArrowDown':
    case 'ArrowRight':
      return widgets[Math.min(index + 1, widgets.length - 1)] ?? null
    case 'ArrowUp':
    case 'ArrowLeft':
      return widgets[Math.max(index - 1, 0)] ?? null
    default:
      return undefined
  }
}

/** 時間格一格的停靠點鍵(`data-calendar-slot`):有開始分鐘 = 那半小時一格,沒有 = 那天的全天格 */
export const calendarSlotKey = (iso: string, startMinute: number | undefined): string =>
  `${iso}|${startMinute === undefined ? 'allday' : Math.floor(startMinute / CALENDAR_SLOT_MINUTES)}`

/** 格陣此刻的 Tab 停靠點:月格 = 日期 / 週數鈕,週 / 日 = 一格,年 = 第一張月曆的那一天(每張各一個);議程沒有(每一列各一個)= null */
export const calendarTabStop = (root: HTMLElement | null): HTMLElement | null =>
  root?.querySelector<HTMLElement>(':is([data-calendar-day], [data-calendar-week], [data-calendar-slot], td > button)[tabindex="0"]') ?? null

/**
 * 從 `date` 起往 `step` 方向找第一個看得見的日子(含 `date` 自己)。逐日用 date-fns `addDays`(日曆日,不用固定毫秒)。
 * CLDR 的週末至多兩天、一週至少五天看得見 → 至多走 2 步;上限 7 只是防呆。
 */
export function nearestShownDay(date: Date, step: 1 | -1, isShown: (day: Date) => boolean): Date {
  let day = date
  for (let i = 0; i < 7 && !isShown(day); i++) day = addDays(day, step)
  return day
}

/**
 * 某一天的格內 widget(月格的一天、時間格的全天列與時間格共用):涵蓋那一天的事件段,`filter` 再縮小或加別的;先比開始、再比第幾道
 *(月格與全天列的段沒有開始 = NaN,只比第幾道)。`moreLast` = 那一天的「+N」排最後;時間格的「+N」一塊一個,由 `filter` 選進來一起排、全天列那一顆不算。
 */
export function dayWidgets(grid: HTMLElement, iso: string, filter = '', moreLast = true): HTMLElement[] {
  const start = (el: HTMLElement) => Number(el.dataset.calendarStart), lane = (el: HTMLElement) => Number(el.dataset.calendarLane)
  const tiles = Array.from(grid.querySelectorAll<HTMLElement>(`[data-calendar-tile][data-calendar-covers~="${iso}"]${filter}`))
    .sort((a, b) => start(a) - start(b) || lane(a) - lane(b))
  const more = moreLast && grid.querySelector<HTMLElement>(`[data-calendar-more="${iso}"]`)
  return more ? [...tiles, more] : tiles
}

// ── 指標底下是哪一格(滑鼠點長條時的「進格那一天」)───────────────────────────────────────────
// 長條的 DOM 在它這一週第一個看得見的日子(calendar.spec.md「跨日長條」實作備註),所以「指標底下那一格」不能從 DOM 祖先找:
// 用 document.elementsFromPoint 取指標所在點由上到下的元素,長條蓋在格子上、它底下第一個 gridcell 就是指標所在那一格。
// POC(2026-11-25,團隊行事曆「Alex 休假」7/20–7/22 三段正中各量一次):elementsFromPoint 與「逐格比外框」都得到 7/20 / 7/21 / 7/22,
// 沿 DOM 祖先找(CSS :hover 的路徑)三次都是 7/20;選 elementsFromPoint —— 週數欄、隱藏週末、捲動、祖先縮放都由瀏覽器的命中測試處理,
// 不必自己算,也較快(1000 次平均 0.010 vs 0.016 ms)。只認同一個格陣裡的格子(巢狀月曆或旁邊別的格陣不算)。

/** 指標所在點底下的那一格(不論可不可點):由上到下的命中元素裡,第一個屬於這個格陣的格子;沒有 = null */
export function cellAtPoint(grid: HTMLElement, x: number, y: number): HTMLElement | null {
  for (const el of grid.ownerDocument.elementsFromPoint?.(x, y) ?? []) {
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
