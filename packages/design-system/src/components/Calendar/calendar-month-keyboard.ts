// @internal — Calendar 月格陣的鍵盤(roving tabindex、格導覽、格內導覽、進格那一天;BL-018 由 calendar.tsx 拆出,內容逐字搬移);不從 index 匯出
// (scripts/gates/static/gen-component-indexes.mjs 只 re-export `calendar-*.tsx`,`.ts` 不進 index)。只給 calendar.tsx 用。
// 規格:calendar.spec.md「A11y 預設」(按鍵表的逐字出處與每一條的取捨理由住那裡,此處不重述第二份);
// 跨元件規則:ds-canonical/references/keyboard-model-canonical.md「焦點放在格上還是格裡的控件上,以及進格用什麼鍵」Calendar 列、
// 「焦點所在的控件自己那一層也算一層」(lib/overlay-escape.ts)。
import * as React from 'react'
import { useLayoutEffect } from '@/design-system/hooks/effects'
import { addDays, addMonths, endOfWeek, format, isSameMonth, startOfDay, startOfMonth, startOfWeek } from 'date-fns'
import { isEscapeForControl } from '@/design-system/lib/overlay-escape'
import { hasModifier } from '@/design-system/lib/modifier-keys'
import type { WeekStartsOn } from '@/design-system/lib/date-locale'
import { parseEventDate } from './calendar-layout'
import { cellAtPoint, nearestShownDay, shownDayNearToday } from './calendar-grid-helpers'

/**
 * 月格陣的鍵盤狀態與處理(Calendar 本體呼叫一次;週 / 日時間格的鍵盤在 ./calendar-time-grid.tsx TimeGridView 自己那一份)。
 * 回傳的 ref / 函式由 Calendar 本體交給月格陣(./calendar-month-grid.tsx)、詳情浮層的焦點歸還(./calendar-detail-state.ts)與「今天」鈕。
 */
export function useCalendarMonthKeyboard({
  days,
  refDate,
  setRefDate,
  todayDayMs,
  isShown,
  resolvedWeekStartsOn,
  datesInteractive,
  weeksInteractive,
}: {
  /** 畫出來的格陣日子(含上 / 下月溢出的那幾格) */
  days: readonly Date[]
  refDate: Date
  setRefDate: (next: Date) => void
  /** 今天 00:00 的毫秒數(primitive,見下方 anchorDate 的相依) */
  todayDayMs: number
  isShown: (date: Date) => boolean
  resolvedWeekStartsOn: WeekStartsOn
  /** 日期格可點(沒有 readOnlyDates):Enter 是「啟用這一天」;唯讀時 Enter 也是進格 */
  datesInteractive: boolean
  /**
   * 週數欄是按鈕(有週數欄、而且開了週檢視;calendar.spec.md「Cell 規則」週數欄):週數是格陣裡的一欄 ——
   * 一週第一個看得見的日子按 ← 到週數,Home / End 仍只在日子之間(user 2026-12-04 選「方向鍵走得到」,BL-004)
   */
  weeksInteractive: boolean
}) {
  // ── Grid 鍵盤(APG Data Grid;2026-09-24 補實作)───────────────────────────
  // 本元件宣告 role="grid" 就必須真的實作那套鍵盤 —— 只寫角色不接方向鍵 = 對輔助科技的空頭承諾
  //(SSOT:`ds-canonical/references/keyboard-model-canonical.md`「鐵律」)。按鍵表的逐字出處與
  // 每一條的取捨理由寫在 `calendar.spec.md`「A11y 預設」,此處不重述第二份。
  //
  // 模型 = roving tabindex(不是 aria-activedescendant):格內那顆日期 <button> 是真焦點,
  // SR 因此會報「按鈕」。APG 逐字(https://www.w3.org/WAI/ARIA/apg/patterns/grid/):「A cell contains one widget whose operation does not require
  // arrow keys and grid navigation keys set focus on that widget. Examples of such widgets include
  // link, button, ...」;參考實作 APG Date Picker Dialog 的 setFocusDay() 也是 dayNode.tabIndex = -1 /
  // 命中日 = 0(https://www.w3.org/WAI/content-assets/wai-aria-practices/patterns/dialog-modal/examples/js/datepicker-dialog.js)。
  const gridRef = React.useRef<HTMLDivElement | null>(null)
  /** 換月後要補焦點的那顆(選擇器:日期停靠點 data-calendar-day 或週數鈕 data-calendar-week) */
  const pendingFocus = React.useRef<string | null>(null)
  const [focusedDateState, setFocusedDateStateRaw] = React.useState<Date | null>(null)
  // 週數鈕當停靠點(值 = 那一週第一個看得見的日子 yyyy-MM-dd,同週數鈕的 data-calendar-week)。焦點落到任何一天就清掉 ——
  // 停靠點只有一個:不是某一天就是某一週的週數
  const [focusedWeekState, setFocusedWeekState] = React.useState<string | null>(null)
  const setFocusedDateState = React.useCallback((date: Date | null) => {
    setFocusedDateStateRaw(date)
    setFocusedWeekState(null)
  }, [])

  // Tab 進來時停在哪一天:今天在這個月就是今天,否則這個月 1 號
  //(APG Date Picker Dialog 範例:「If no date has been selected, places focus on the current date.」,
  // https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/examples/datepicker-dialog/)。
  // 相依用「今天 00:00 的毫秒數」(primitive),不用 resolvedToday 物件:沒傳 `today` 時它每次 render 都是
  // 新的 new Date(),拿物件當相依 = memo 每次都重算(eslint exhaustive-deps 抓的就是這個)。
  // 不把 new Date() 包進 useMemo 凍在掛載時:行事曆分頁常掛好幾天,跨過午夜「今天」的 pill、Today 鈕目標
  // 都要在下一次 render 跟著走(react-day-picker 9.14 DayPicker.js:131 同樣每次 render 重取 today)。
  // 隱藏週末時【AI 推導】:今天被藏 → 同一週下一個看得見的日子(沒有就前一個,shownDayNearToday);
  // 1 號被藏(落在週末)→ 1 號之後第一個看得見的日子(仍在這個月)。
  const anchorDate = React.useMemo(
    () => (isSameMonth(todayDayMs, refDate)
      ? shownDayNearToday(new Date(todayDayMs), isShown, resolvedWeekStartsOn)
      : nearestShownDay(startOfMonth(refDate), 1, isShown)),
    [todayDayMs, refDate, isShown, resolvedWeekStartsOn],
  )
  // 已畫出來的日期範圍(含上/下月 outside day —— 本元件的 outside day 是有事件、可點的真格,
  // 與 APG 範例把 outside day 清空 disable 的做法不同,所以「跨月」的界線是格陣邊界而非月份邊界)。
  const gridFirstMs = days.length > 0 ? startOfDay(days[0]).getTime() : 0
  const gridLastMs = days.length > 0 ? startOfDay(days[days.length - 1]).getTime() : 0
  const isRendered = React.useCallback(
    (date: Date) => {
      const ms = startOfDay(date).getTime()
      return ms >= gridFirstMs && ms <= gridLastMs
    },
    [gridFirstMs, gridLastMs],
  )
  // 停靠點恆為「畫得出來的那一天」:換月後掉出格陣的舊值、或剛被藏起來的日子(開了 hideWeekends)自動回落 anchor,
  // 保證任何一刻**剛好一顆**日期鈕 tabIndex=0(不會 0 顆,也不會 2 顆)。
  const focusedDate = focusedDateState !== null && isRendered(focusedDateState) && isShown(focusedDateState) ? focusedDateState : anchorDate
  // 某一天所在那一週(格陣的一列)第一個看得見的日子 = 那一列週數鈕的 data-calendar-week
  const rowFirstShown = React.useCallback(
    (date: Date) => nearestShownDay(startOfWeek(date, { weekStartsOn: resolvedWeekStartsOn }), 1, isShown),
    [resolvedWeekStartsOn, isShown],
  )
  // 週數鈕當停靠點:週數欄可操作、而且那一週還畫在格陣裡(換月後掉出去 / 週數欄關了 → 回到日子的停靠點,仍只有一個)
  const focusedWeek = weeksInteractive && focusedWeekState !== null && isRendered(parseEventDate(focusedWeekState)) ? focusedWeekState : null

  // 換月那一步的目標鈕是下一次 render 才存在,所以焦點在 render 後、paint 前補上。
  useLayoutEffect(() => {
    const selector = pendingFocus.current
    if (selector === null) return
    pendingFocus.current = null
    gridRef.current?.querySelector<HTMLElement>(selector)?.focus()
  })

  const moveFocusToDay = React.useCallback(
    (next: Date) => {
      const target = startOfDay(next)
      setFocusedDateState(target)
      // 落在已畫出來的格(含 outside day)→ 月份不動;掉出格陣才換月,
      // 換完月它必定被畫出來 → 「跨月移動時焦點落到正確的那一天」恆成立。
      if (!isRendered(target)) setRefDate(target)
      pendingFocus.current = `[data-calendar-day="${format(target, 'yyyy-MM-dd')}"]`
    },
    [isRendered, setRefDate, setFocusedDateState],
  )
  // 移到某一週的週數鈕(`date` = 那一週任一天):日子的停靠點同時記成那一週第一個看得見的日子(→ 從週數按 → 回到它);
  // 掉出格陣才換月,同 moveFocusToDay
  const moveFocusToWeek = (date: Date) => {
    const first = startOfDay(rowFirstShown(date))
    const iso = format(first, 'yyyy-MM-dd')
    setFocusedDateStateRaw(first)
    setFocusedWeekState(iso)
    if (!isRendered(first)) setRefDate(first)
    pendingFocus.current = `[data-calendar-week="${iso}"]`
  }

  // 一格的「日期停靠點」:日期格可點時是格內的日期數字鈕,唯讀時是格子本身(見 ./calendar-month-grid.tsx gridcell 的註解)。
  // 兩種都掛 `data-calendar-day`;querySelector 不含自己,所以先看格子本身。
  const dayStopOf = (cell: HTMLElement) =>
    cell.matches('[data-calendar-day]') ? cell : cell.querySelector<HTMLElement>('[data-calendar-day]')
  // 某一天的格內 widget(事件列 / 長條,唯讀的也在內),依車道由上而下。**依日子查,不只查格子自己的子孫**:跨日長條的 DOM 只放在它這一週
  // 第一個看得見的日子(calendar.spec.md「跨日長條」實作備註),從它涵蓋的其他日子進格也要走得到它(「A11y 預設」格內那段);
  // 每一段帶 data-calendar-covers(涵蓋的日子)與 data-calendar-lane(車道)。
  // 「+N」也是格內 widget、排在這一天的事件之後(calendar.spec.md「A11y 預設」格內那段「這一天的事件列 / 長條(依車道)→「+N」」;
  // 「+N」帶 data-calendar-more = 它那一天,不帶 data-calendar-covers —— 它不是一段事件,不算進格子的事件裡)。
  const widgetsOfDay = (iso: string | null) => {
    const grid = gridRef.current
    if (!grid || iso === null) return []
    const tiles = Array.from(grid.querySelectorAll<HTMLElement>(`[data-calendar-tile][data-calendar-covers~="${iso}"]`))
      .sort((a, b) => Number(a.dataset.calendarLane) - Number(b.dataset.calendarLane))
    const more = grid.querySelector<HTMLElement>(`[data-calendar-more="${iso}"]`)
    return more ? [...tiles, more] : tiles
  }
  // 某一天的日期停靠點(日期格可點 = 日期鈕、唯讀 = 格子本身;兩者都帶 data-calendar-day)
  const dayStopByIso = (iso: string) => gridRef.current?.querySelector<HTMLElement>(`[data-calendar-day="${iso}"]`) ?? null

  // ── 進格那一天(calendar.spec.md「A11y 預設」格內那段:Escape / F2 回到**進格那一天**的日期停靠點【AI 推導】)──────
  // 跨日長條的 DOM 只在它這一週第一個看得見的日子,從第 X 天 F2 進來的焦點落在那一格的 DOM 裡 —— 出格時不能照 DOM 找回去
  //(2026-11-25 前是 dayStopOf(焦點所在那一格),從第 3 天進格、按 Esc 回到第 1 天)。所以進格時把那一天記下來:
  //   鍵盤:F2(唯讀格的 Enter)從哪一天的停靠點進來;滑鼠:按在長條的哪一天那段(cellAtPoint,指標所在點的命中測試)。
  // 只是記憶、不是狀態(不需要重畫)→ ref。讀的時候先驗:記下的日子不在焦點所在這一段涵蓋的日子裡(過期,例:程式化 focus 到別的方塊)
  // → 改用這一段的第一天,不會回到一個跟這個方塊無關的日子。
  const entryDayRef = React.useRef<string | null>(null)

  const handleGridKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (hasModifier(event)) return
    const target = event.target as HTMLElement | null
    // ── 週數鈕(週數欄是格陣裡的一欄;user 2026-12-04 選「方向鍵走得到」,calendar.spec.md「A11y 預設」按鍵表)──
    // → / Home = 這一週第一個看得見的日子、End = 最後一個(Home / End 仍只落在日子上);↑ ↓ = 上 / 下一週的週數;
    // PageUp / PageDown = 上 / 下個月同一個位置的那一週(同日子);← 不動(已是這一列最左)。Enter / Space 是按鈕本身的點擊(切週檢視)。
    const weekValue = target?.getAttribute('data-calendar-week') ?? null
    if (weekValue !== null) {
      const first = parseEventDate(weekValue)
      switch (event.key) {
        case 'ArrowRight':
        case 'Home':
          moveFocusToDay(first)
          break
        case 'End':
          moveFocusToDay(nearestShownDay(endOfWeek(first, { weekStartsOn: resolvedWeekStartsOn }), -1, isShown))
          break
        case 'ArrowUp':
          moveFocusToWeek(addDays(first, -7))
          break
        case 'ArrowDown':
          moveFocusToWeek(addDays(first, 7))
          break
        case 'PageUp':
        case 'PageDown':
          moveFocusToWeek(addMonths(first, (event.key === 'PageUp' ? -1 : 1) * (event.shiftKey ? 12 : 1)))
          break
        case 'ArrowLeft':
          break
        default:
          return
      }
      event.preventDefault()
      event.stopPropagation()
      return
    }
    const cell = target?.closest<HTMLElement>('[role="gridcell"]')
    if (!target || !cell) return
    // 格內 widget = 可點的事件方塊或「+N」(「+N」的那一天就是 data-calendar-more 的值)
    const tile = target.closest<HTMLElement>('[data-calendar-tile], [data-calendar-more]')

    // ── 格內模式:grid navigation 已停用,方向鍵改在格內的 widget 之間走 ──
    // APG「Editing and Navigating Inside a Cell」逐字(https://www.w3.org/WAI/ARIA/apg/patterns/grid/):「Right Arrow or Down Arrow: If the cell
    // contains multiple widgets, moves focus to the next widget inside the cell」/「Escape: restores
    // grid navigation.」
    if (tile) {
      // 這一次是從哪一天進格的(見 entryDayRef);widget 順序與出格的落點都照那一天,不照方塊的 DOM 在哪一格
      const covers = (tile.getAttribute('data-calendar-covers') ?? tile.getAttribute('data-calendar-more'))?.split(' ') ?? []
      const entry = entryDayRef.current
      const day = entry !== null && covers.includes(entry) ? entry : covers[0] ?? null
      const tiles = widgetsOfDay(day)
      const index = tiles.indexOf(tile)
      // 出格:回進格那一天的停靠點(那一天沒畫出來 —— 例:進格後換了月 —— 才退回方塊所在那一格)
      const exitTo = () => (day !== null ? dayStopByIso(day) : null) ?? dayStopOf(cell)
      let nextNode: HTMLElement | null | undefined
      switch (event.key) {
        case 'Escape':
          // 格內模式是焦點所在控件自己的一層(方塊帶 data-escape-layer):放在 Dialog 裡第一下 Esc 只出格、不關對話框;
          // 這一下若已被 Radix 用來關掉別的浮層就不動(lib/overlay-escape.ts)
          if (!isEscapeForControl(event)) return
          nextNode = exitTo()
          entryDayRef.current = null
          break
        case 'F2':
          nextNode = exitTo()
          entryDayRef.current = null
          break
        case 'ArrowDown':
        case 'ArrowRight':
          nextNode = tiles[Math.min(index + 1, tiles.length - 1)]
          break
        case 'ArrowUp':
        case 'ArrowLeft':
          nextNode = tiles[Math.max(index - 1, 0)]
          break
        default:
          return
      }
      event.preventDefault()
      event.stopPropagation()
      nextNode?.focus()
      return
    }

    const dayValue = target.getAttribute('data-calendar-day')
    if (dayValue === null) return

    // F2 = 進格(APG:「F2: ... If the cell contains one or more widgets, places focus on the first
    // widget.」)。日期格可點時不用 Enter 當進格鍵,因為在月曆格陣裡 Enter 已經是「啟用這一天」——
    // APG Date Picker Dialog 的 Date Grid 把 Space/Enter 指派給選日期。兩者都是 APG 明文列的
    // 慣例,這裡取不會互相蓋掉的那一組(https://www.w3.org/WAI/ARIA/apg/patterns/grid/、
    // https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/examples/datepicker-dialog/)。
    // 日期格唯讀時焦點在格子本身、格子沒有主要動作 → Enter 也是進格(跨元件規則
    // `ds-canonical/references/keyboard-model-canonical.md`「`Enter` 恆為「啟動焦點上的東西」—— 焦點在格上時那就等於進格」,
    // 與 DataTable 檢視態儲存格同一條;不是另立的例外)。
    if (event.key === 'F2' || (event.key === 'Enter' && !datesInteractive)) {
      const firstTile = widgetsOfDay(dayValue)[0]
      if (firstTile === undefined) return
      event.preventDefault()
      event.stopPropagation()
      // 記下進格那一天:出格回這一天(見 entryDayRef;從長條的第 X 天進來,firstTile 的 DOM 可能在第 1 天那格)
      entryDayRef.current = dayValue
      firstTile.focus()
      return
    }

    // data-calendar-day 是 'yyyy-MM-dd'(只有日期 = 本地那一天):與事件的日期字串同一支解析(calendar-layout.ts parseEventDate,不走 new Date(str) 的 UTC 午夜)
    const current = parseEventDate(dayValue)
    // 隱藏週末時,落點是被藏的日子就往移動方向找最近一個看得見的(nearestShownDay;沒藏時每一天都看得見,原樣回傳)【AI 推導】
    let next: Date
    // 週數欄可操作時,一週第一個看得見的日子按 ← 到這一週的週數(週數是這一列最左一欄)
    let toWeek = false
    switch (event.key) {
      case 'ArrowRight':
        next = nearestShownDay(addDays(current, 1), 1, isShown)
        break
      case 'ArrowLeft':
        toWeek = weeksInteractive && startOfDay(current).getTime() === startOfDay(rowFirstShown(current)).getTime()
        next = toWeek ? current : nearestShownDay(addDays(current, -1), -1, isShown)
        break
      case 'ArrowDown':
        next = nearestShownDay(addDays(current, 7), 1, isShown)
        break
      case 'ArrowUp':
        next = nearestShownDay(addDays(current, -7), -1, isShown)
        break
      case 'Home':
        // 該列第一個 / 最後一個看得見的日子
        next = nearestShownDay(startOfWeek(current, { weekStartsOn: resolvedWeekStartsOn }), 1, isShown)
        break
      case 'End':
        next = nearestShownDay(endOfWeek(current, { weekStartsOn: resolvedWeekStartsOn }), -1, isShown)
        break
      case 'PageUp':
      case 'PageDown': {
        // date-fns addMonths 溢位自動夾到當月最後一天,正好等於 APG 的
        //「If that day does not exist, moves focus to the last day of the month.」
        const months = (event.key === 'PageUp' ? -1 : 1) * (event.shiftKey ? 12 : 1)
        const target = addMonths(current, months)
        // 落在被藏的日子:往同方向找;找到的那天跑出目標月(例:1/31 是週六,往後找會到 2 月)就改往反方向,停在目標月裡
        const step = months < 0 ? -1 : 1
        const along = nearestShownDay(target, step, isShown)
        next = isSameMonth(along, target) ? along : nearestShownDay(target, step === 1 ? -1 : 1, isShown)
        break
      }
      default:
        return
    }
    event.preventDefault()
    event.stopPropagation()
    if (toWeek) moveFocusToWeek(next)
    else moveFocusToDay(next)
  }

  // ── 滑鼠進格那一天(calendar.spec.md「跨日長條」滑過 / 點擊 / 焦點條、「A11y 預設」格內那段)─────────────────────
  // 滑鼠按在可點的一段上 = 從指標底下那一天進格(entryDayRef;按下就會把焦點給那一段)。按在別處不動記憶。
  // 「哪一天」用指標所在點的命中測試(cellAtPoint),不沿 DOM 祖先找:長條的 DOM 在第一格,按在第 3 天那段的祖先是第 1 格。
  // 日期格本身滑過不變色、沒有滑過的狀態要追(calendar.spec.md「Cell 規則」滑過條【CELL-HOVER(定)】;2026-11-26 前這一段另有
  // data-hovered 標「指標底下那一格」的整套邏輯,隨格子的滑過底色一起拿掉)。
  const handleGridPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    const grid = gridRef.current
    if (!grid || !(event.target instanceof Element) || !event.target.closest('[data-calendar-tile]')) return
    const at = cellAtPoint(grid, event.clientX, event.clientY)
    entryDayRef.current = at ? dayStopOf(at)?.getAttribute('data-calendar-day') ?? null : null
  }

  return { gridRef, focusedDate, focusedWeek, setFocusedDateState, setFocusedWeekState, dayStopOf, dayStopByIso, entryDayRef, handleGridKeyDown, handleGridPointerDown }
}
