// @internal — Calendar 內部的月格陣(星期列 + 週列;calendar.spec.md「Cell 規則」「間距」「A11y 預設」;BL-018 由 calendar.tsx 拆出,JSX 逐字搬移);不從 index 匯出
// (scripts/gates/static/gen-component-indexes.mjs findFeatureSiblings:檔頭 10 行含 @internal 的 `calendar-*.tsx` 不 re-export)。只給 Calendar 資料夾裡的檔用。
// 狀態(停靠點、量到的欄寬與 k、「+N」清單開在哪一天、詳情)都在 Calendar 本體(calendar.tsx 與 ./calendar-month-keyboard.ts / ./calendar-month-measure.ts / ./calendar-detail-state.ts),本檔只畫。
import * as React from 'react'
import { format, isSameDay, isSameMonth } from 'date-fns'
import { cn } from '@/lib/utils'
import type { CategoricalColor } from '@/design-system/tokens/categorical-color'
import { ScrollArea } from '@/design-system/components/ScrollArea/scroll-area'
import { useScrollGround } from '@/design-system/components/ScrollArea/use-scroll-ground'
import { Skeleton } from '@/design-system/components/Skeleton/skeleton'
import { pressLandedInDom, pressLandedOnInner } from '@/design-system/lib/pointer-press'
import { layoutDay, type CalendarEventSegment, type CalendarLayoutPiece, type CalendarMonthLayout, type NormalizedCalendarEvent } from './calendar-layout'
import { CalendarMoreList } from './calendar-more-list'
import { MonthEventPiece, type EventPieceMode } from './calendar-event-piece'
import { CALENDAR_OWN_CLICK, closeOtherMoreList } from './calendar-grid-helpers'
import type { CalendarEvent, CalendarLabels } from './calendar-props'

/**
 * ── 消費的 SSOT ──(與 calendar.tsx 檔頭同一份,這裡只列本檔用到的)
 * - components: [ScrollArea(週列捲動區), Skeleton(載入中每格一條,skeleton.spec.md「禁止事項」「A11y 預設」), Popover(「+N」清單,經 ./calendar-more-list.tsx)]
 * - tokens: --tag-height-md(h-[var(--tag-height-md)] / min-w-[var(--tag-height-md)]:日期框、事件列高), --divider(格線), --info + --on-emphasis(今天), --fg-secondary(星期列、週數),
 *   --fg-muted(非當月的日期), --calendar-gap / --calendar-text-inset / --calendar-cell-min-h / --calendar-week-number-w(calendar-geometry.ts 元件內變數)
 * - 版面: ./calendar-layout.ts(layoutMonth 的結果由本體算好交進來;「+N」清單的一天 layoutDay)
 * - lib: lib/pointer-press.ts(pressLandedInDom / pressLandedOnInner:只認格內空白的點擊)
 * - spec refs: calendar.spec.md「Cell 規則」(星期列 / 週數欄 / 命中區 / 非當月格 / 滑過)「間距」「每格筆數與「+N」」「狀態與邊界案例」「A11y 預設」;
 *   hit-area-canonical.md「一、可以操作的東西」;focus-canonical.md「問題二」
 */

/**
 * 日期框與週數框共用的盒:高 = 列高單位、寬至少列高單位(24 × 24 起,--tag-height-md),內容上下左右置中
 *(calendar.spec.md「間距」日期框列;週數框同此【WEEKNUM-BOX(定)】)。兩邊讀同一個字串 → 週數框與日期框不會各長各的。
 */
export const DATE_BOX_LAYOUT = 'inline-flex items-center justify-center h-[var(--tag-height-md)] min-w-[var(--tag-height-md)]'

interface CalendarMonthGridProps {
  gridRef: React.MutableRefObject<HTMLDivElement | null>
  /** 週列格陣(Calendar 本體在它上面量欄寬與格高,calendar.spec.md「窄寬度」「每格筆數與「+N」」) */
  weeksGridRef: React.MutableRefObject<HTMLDivElement | null>
  /** 格子區有外框(不貼邊);貼邊 = false(calendar.spec.md「外殼」) */
  framed: boolean
  loading: boolean
  /** 工具列標題同一份月份字(格陣名稱 labels.grid 收它) */
  monthTitle: string
  labels: CalendarLabels
  /** grid navigation 與「滑鼠進格那一天」(./calendar-month-keyboard.ts) */
  onGridKeyDown: (event: React.KeyboardEvent<HTMLDivElement>) => void
  onGridPointerDown: (event: React.PointerEvent<HTMLDivElement>) => void
  /** 欄:週數欄(選用)+ 看得見的日子數(星期列與週列讀同一個字串) */
  gridTemplateColumns: string
  showWeekNumbers: boolean
  weekdays: readonly { day: number; short: string; narrow: string; long: string }[]
  /** 量到的欄寬 ≤ 窄門檻(calendar.spec.md「窄寬度」) */
  narrow: boolean
  weeks: readonly { visibleDays: Date[]; number: number | null }[]
  weekCount: number
  monthLayout: CalendarMonthLayout<CalendarEvent>
  /** 聚焦日期(哪一個月;非當月格的淡字) */
  refDate: Date
  today: Date
  dayLabel: (date: Date) => string
  formatters: { fullDate: Intl.DateTimeFormat; listTitle: Intl.DateTimeFormat }
  /** 目前的鍵盤停靠點(roving tabindex);焦點用任何方式落到某一天都同步過去 */
  focusedDate: Date
  onDayFocus: (date: Date) => void
  /** 停靠點在某一週的週數鈕上(那一週第一個看得見的日子 yyyy-MM-dd);null = 停靠點是 focusedDate 那一天 */
  focusedWeek: string | null
  onWeekFocus: (week: string) => void
  /** 點週數(整格或週數鈕)= 切到那一週的週檢視;null = 週數不是按鈕(沒開週檢視,calendar.spec.md「Cell 規則」週數欄) */
  onGoToWeek: ((date: Date) => void) | null
  /** 點格內空白 / 日期鈕 = 在這天新增;null = readOnlyDates(格子不接點擊、停靠點改成格子本身) */
  onDateClick: ((date: Date, details: { allDay: boolean }) => void) | null
  dayStopOf: (cell: HTMLElement) => HTMLElement | null
  dayStopByIso: (iso: string) => HTMLElement | null
  /** columns = 這一段橫跨幾欄(寬夠不夠寫時間);「+N」清單裡 = null,不看欄寬 */
  eventText: (entry: CalendarLayoutPiece<CalendarEvent>['entry'], segment: CalendarEventSegment, columns: number | null) => { time: string | null; name: string }
  eventModeOf: (event: CalendarEvent) => EventPieceMode
  eventColorOf: (event: CalendarEvent) => CategoricalColor
  barOf: (event: CalendarEvent) => { color: CategoricalColor; onFill: boolean }
  renderEventTile?: (event: CalendarEvent, segment: CalendarEventSegment) => React.ReactNode
  detailOpenIn: (host: 'grid' | 'list', id: string) => boolean
  /** 「+N」清單開在哪一天(狀態在 Calendar 本體,理由見 calendar.tsx moreListDay) */
  moreListDay: string | null
  /** 收更新函式(按下「+N」時 ./calendar-grid-helpers.ts closeOtherMoreList 先關別一份) */
  setMoreListDay: React.Dispatch<React.SetStateAction<string | null>>
  moreLabel: (count: number) => string
  columnWidth: number | null
  moreListMaxHeight?: number | string
  normalizedEvents: readonly NormalizedCalendarEvent<CalendarEvent>[]
  locale: string
}

export function CalendarMonthGrid({
  gridRef, weeksGridRef, framed, loading, monthTitle, labels, onGridKeyDown: handleGridKeyDown, onGridPointerDown: handleGridPointerDown,
  gridTemplateColumns, showWeekNumbers, weekdays, narrow, weeks, weekCount, monthLayout, refDate, today: resolvedToday, dayLabel, formatters,
  focusedDate, onDayFocus: setFocusedDateState, focusedWeek, onWeekFocus, onGoToWeek, onDateClick, dayStopOf, dayStopByIso, eventText, eventModeOf, eventColorOf, barOf, renderEventTile,
  detailOpenIn, moreListDay, setMoreListDay, moreLabel, columnWidth, moreListMaxHeight, normalizedEvents, locale,
}: CalendarMonthGridProps) {
  const ground = useScrollGround()
  // 可點與否只看明示的 readOnlyDates(Calendar 本體傳 null);M23(f)
  const datesInteractive = onDateClick !== null
  return (
      <div
        ref={gridRef}
        className={cn('flex flex-col flex-1 min-h-0 bg-surface overflow-hidden', framed && 'rounded-md border border-divider corner-notch:overflow-visible')}
        data-layout-region={framed ? 'bounded' : 'unbounded'}
        data-corner-frame={framed ? '' : undefined}
        role="grid"
        aria-label={labels.grid(monthTitle)}
        // 載入中(calendar.spec.md「狀態與邊界案例」;skeleton.spec.md「A11y 預設」aria-busy 由容器 own)
        aria-busy={loading || undefined}
        // grid navigation 掛在格陣上(事件委派):日期鈕與事件方塊都在這棵子樹裡,
        // 焦點在哪一層由 handler 自己判,不必每顆鈕各掛一份 handler。
        onKeyDown={handleGridKeyDown}
        // 滑鼠進格那一天:同樣委派在格陣上(見 ./calendar-month-keyboard.ts「滑鼠進格那一天」)。
        onPointerDown={handleGridPointerDown}
      >
        {/* 直角裁切:同 calendar-time-grid.tsx */}
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        {/* 星期列:不畫底色、字 text-fg-secondary text-body font-medium、置中、不畫直線、底線保留(calendar.spec.md「Cell 規則」星期列條
            【WEEKDAY-HEAD-PLAIN(定)】,2026-11-29 user「圖可以」;取代 bg-muted 灰底【總帳更正 #9】與 text-foreground【P6、總帳更正 #6】)。
            內距【AI 推導】:左右 = 格子內距、上下讓列高 = 4 + 列高單位 24 + 4 = 32
            (與日期列同一個列高單位;內容盒 h-[var(--tag-height-md)] 置中,所以列高不跟字型行高走)。2026-11-25 前寫死 px-2 py-1.5(列高 33)。
            看得見的字 = Intl weekday short(「週日」),窄的時候 narrow(「日」,calendar.spec.md「窄寬度」);讀屏名稱 = long(「星期日」)。
            欄由 gridTemplateColumns 給(週數欄 + 看得見的日子;與下方週列同一個字串)。容器 text-body 是 1dbaa68af 為了讓週數欄寬的 `ch` 在兩個格陣
            解析成同一個字級加的;2026-11-26 起欄寬改讀 --tag-height-md、不再用 ch【WEEKNUM-BOX(定)】,這兩個 text-body 沒有拿掉 —— 格內沒自帶字級的元素
            已經繼承它,拿掉要另外驗,不在週數欄那一包的範圍。 */}
        <div role="row" className="grid shrink-0 border-b border-divider text-body" style={{ gridTemplateColumns }}>
          {showWeekNumbers && (
            // 週數欄欄頭「週」(labels.weekNumberHeader):一般字重、fg-secondary、上下左右置中(calendar.spec.md「Cell 規則」週數欄【Q10b(定)】);
            // 跟著星期列不畫底色【WEEKDAY-HEAD-PLAIN(定)】。名稱由文字來(不另掛 aria-label)。
            <div role="columnheader" className="flex items-center justify-center p-[var(--calendar-gap)] text-body font-normal text-fg-secondary">
              <span className="flex items-center h-[var(--tag-height-md)]">{labels.weekNumberHeader}</span>
            </div>
          )}
          {weekdays.map((weekday) => (
            <div
              key={weekday.day}
              role="columnheader"
              aria-label={weekday.long}
              className="flex justify-center p-[var(--calendar-gap)] text-body text-fg-secondary font-medium"
            >
              <span className="flex items-center h-[var(--tag-height-md)]">{narrow ? weekday.narrow : weekday.short}</span>
            </div>
          ))}
        </div>

        {/* 週列:每一週等高(calendar.spec.md「每一週等高」【C3】),列 = minmax(格最小高, 1fr) —— 平分格陣高度、不被內容撐高;
            容器比「週數 × 格最小高」還矮時在 ScrollArea 裡捲,工具列與星期列不捲【AI 推導】。
            fillX:Radix Viewport 內層 display:table 改 block(scroll-area.tsx fillX);內層再給 h-full,週列的 h-full 才有確定高度可分
            (Root className 選到 Radix 的內層,同 sidebar.tsx 從 Root 選 Radix 捲軸的寫法)。內層同時至少「週數 × 格最小高」:要包得住全部週列,
            圓角外框的切角才對得上(styles/base.css「圓角外框裡的捲動內容自己切角」)。容器高度不確定時(外層沒給高)
            h-full 退成 auto,週列照內容排開、不捲。2026-11-25 前格陣直接 flex-1、列高 auto(被內容撐高,稽核 D7),
            根節點 overflow-hidden 把下面的週裁掉、沒有捲軸(稽核 D8)。 */}
        <ScrollArea
          fillX
          viewportTabIndex={null}
          ref={ground}
          className="flex-1 min-h-0 [&>[data-radix-scroll-area-viewport]>div]:h-full [&>[data-radix-scroll-area-viewport]>div]:min-h-[var(--calendar-weeks-min-h)]"
          style={{ '--calendar-weeks-min-h': `calc(${weekCount} * var(--calendar-cell-min-h))` } as React.CSSProperties}
        >
          <div
            ref={weeksGridRef}
            className="grid h-full text-body"
            style={{ gridTemplateColumns, gridTemplateRows: `repeat(${weekCount}, minmax(var(--calendar-cell-min-h), 1fr))` }}
          >
            {/* WAI-ARIA grid 要求 row > gridcell 階層:每一週包成 role="row"(display:contents 保 CSS grid 佈局) */}
            {weeks.map((week, rowIdx) => {
              // 這一週的版面(calendar-layout.ts layoutMonth;週的索引與 weeks 一一對應):每一段的 DOM 放在它起始那一格(startCol)
              const weekLayout = monthLayout.weeks[rowIdx]
              // 每一段涵蓋的日子(格內導覽依日子查用;yyyy-MM-dd 同 data-calendar-day)
              const isoOf = (col: number) => format(weekLayout.days[col], 'yyyy-MM-dd')
              return (
              <div key={rowIdx} role="row" style={{ display: 'contents' }}>
                {week.number !== null && (
                  // 週數格與日期格同一套結構【WEEKNUM-BOX(定)】(calendar.spec.md「Cell 規則」週數欄):格子四邊內距 4(--calendar-gap,同日期格),
                  // 週數放在與日期框同一個盒裡(DATE_BOX_LAYOUT:24 × 24 起、置中)、盒在格子左上 → 盒離格左 4、離格頂 4,與日期框相同;
                  // 欄寬 = 4 + 24 + 4 + 格線(--calendar-week-number-w)→ 盒剛好填滿內容框,週數在欄裡置中,離格線與日期數字同一套算法(內距 4 + 在 24 的框裡置中)。
                  // 字樣照【Q10b(定)】:一般字重、fg-secondary;等寬數字(1–53 每一個兩位數同寬)。格線跟日期格同一套(右 / 下各一條,最後一週不畫下線)【AI 推導】。
                  // rowheader【AI 推導】:名稱 labels.weekNumber(「第 27 週」)。沒開週檢視 = 不是操作目標(沒有 tabIndex、不進 roving 停靠點)。
                  // 開了週檢視(onGoToWeek)= 第二段【Q10b(定)】點了切到那一週的週檢視,寫法同日期格【AI 推導,同「命中區」】:目標是整格(手形游標、
                  // 整格 onClick,落在週數鈕上的由鈕自己做 —— CALENDAR_OWN_CLICK,不擋冒泡),週數鈕 = 鍵盤入口 + 焦點框幾何、沒有滑過樣式;
                  // 週數鈕是格陣 roving 的一站(data-calendar-week;按鍵在 ./calendar-month-keyboard.ts,user 2026-12-04 選「方向鍵走得到」)。
                  <div
                    role="rowheader"
                    aria-label={labels.weekNumber(week.number)}
                    {...(onGoToWeek && {
                      onClick: (e: React.MouseEvent<HTMLDivElement>) => {
                        if (!pressLandedInDom(e) || pressLandedOnInner(e, CALENDAR_OWN_CLICK)) return
                        onGoToWeek(week.visibleDays[0])
                      },
                    })}
                    className={cn(
                      'flex items-start justify-start p-[var(--calendar-gap)] text-body font-normal text-fg-secondary tabular-nums',
                      'border-r border-b border-divider',
                      framed && rowIdx === weekCount - 1 && 'border-b-0',
                      onGoToWeek && 'cursor-pointer',
                    )}
                  >
                    {onGoToWeek ? (
                      <button
                        type="button"
                        data-calendar-week={format(week.visibleDays[0], 'yyyy-MM-dd')}
                        tabIndex={focusedWeek === format(week.visibleDays[0], 'yyyy-MM-dd') ? 0 : -1}
                        aria-label={labels.goToWeek(week.number)}
                        onFocus={() => onWeekFocus(format(week.visibleDays[0], 'yyyy-MM-dd'))}
                        onClick={() => onGoToWeek(week.visibleDays[0])}
                        className={cn(DATE_BOX_LAYOUT, 'rounded-full cursor-pointer')}
                      >
                        {week.number}
                      </button>
                    ) : (
                      <span className={DATE_BOX_LAYOUT}>{week.number}</span>
                    )}
                  </div>
                )}
                {week.visibleDays.map((date, colIdx) => {
                  const inMonth = isSameMonth(date, refDate)
                  const isToday = isSameDay(date, resolvedToday)
                  const label = dayLabel(date)
                  // 比 24 寬的日期框:今天的實心底、1 號的「7月1日」→ 左右內距 8(calendar.spec.md「間距」日期框列【AI 推導】);窄的時候 1 號只寫「1」、不算
                  const wideDayBox = isToday || (date.getDate() === 1 && !narrow)
                  // 這一格的版面:畫在這一格上的段(含從左邊橫跨過來的長條)、要幾列 m、「+N」的 N(看最高佔用車道,calendar.spec.md「每格筆數與「+N」」)
                  const cellLayout = weekLayout.cells[colIdx]
                  // DOM 放在這一格的段(起始欄 = 這一欄;長條畫過後面幾格)
                  const ownPieces = weekLayout.pieces.filter((piece) => piece.startCol === colIdx)
                  // 從左邊格子橫跨過來的長條(DOM 在它這一週第一個看得見的日子,不在這一格;依車道由上而下)。日期格唯讀時格子的名稱由內容來,
                  // 這幾條的標題不在這一格的 DOM 裡 → 另補只給讀屏的標題(calendar.spec.md「A11y 預設」:readOnlyDates 時讀屏要念到每個事件標題)。
                  // 2026-11-25 前多日事件每涵蓋一天各畫一塊,每一格本來就念得到;改成一條長條後要補,否則第 2 天起的格子只念到筆數。
                  const carriedPieces = loading ? [] : cellLayout.pieces.filter((piece) => piece.startCol < colIdx)
                  // 事件區的列數:放得下就照最高佔用車道(m),放不下就是 k(第 k 列換「+N」)。經過這一格的長條佔的車道也算 ——
                  // 列先排好,長條(DOM 在別格)才對得上這一格的列,容器沒給高時格子也照這個列數撐開
                  const rowsShown = cellLayout.moreCount > 0 ? monthLayout.maxRows : cellLayout.rowsNeeded
                  // 這一天的事件筆數 = 畫在這一格的段 + 「+N」藏起來的(兩者不重疊:有「+N」時畫出來的段都在車道 k−2 以內)
                  const eventCount = cellLayout.pieces.length + cellLayout.moreCount
                  // 這一天的讀屏名稱:完整日期 + 筆數(含沒畫出來的),今天前面加前綴(calendar.spec.md「A11y 預設」;字串在 labels)。
                  // 1 號畫面上寫「7月1日」(dayLabel)不影響這裡。載入中不念筆數(還沒載完的筆數不是事實;格陣另有 aria-busy)【AI 推導】。
                  const fullDate = formatters.fullDate.format(date)
                  // 這一天的 yyyy-MM-dd(同 data-calendar-day;「+N」與清單用它認是哪一天)
                  const iso = format(date, 'yyyy-MM-dd')
                  const dayName = `${isToday ? labels.todayPrefix : ''}${loading ? fullDate : labels.day(fullDate, eventCount)}`
                  // 這一天的鍵盤停靠點屬性(roving tabindex):可點時掛在日期數字鈕上,唯讀時掛在格子本身。
                  // 兩處共用同一組屬性,只換掛的位置 —— handleGridKeyDown / moveFocusToDay 只認 data-calendar-day。
                  // 名稱**不**在這一組裡:日期鈕用 aria-label;唯讀的格子名稱由內容來(見下方 gridcell 的註解),格子上掛 aria-label 會蓋掉格內的事件標題。
                  const dayStop = {
                    // 只有今天帶 aria-current="date"(calendar.spec.md「A11y 預設」日期停靠點那條;可點時在日期鈕上、唯讀時在格子上)
                    'aria-current': isToday ? ('date' as const) : undefined,
                    // roving tabindex:整個格陣只有這一個(= 目前焦點日)進 Tab 序列,其餘 -1。
                    // APG Date Picker Dialog 逐字:「only one button in the calendar grid is in the Tab sequence」
                    //(https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/examples/datepicker-dialog/)。
                    'data-calendar-day': iso,
                    tabIndex: focusedWeek === null && isSameDay(date, focusedDate) ? 0 : -1,
                    // 焦點用任何方式落到某一天(Tab 進來 / 滑鼠點 / 程式化)都把停靠點同步過去,
                    // 免得下次 Tab 回來停在別天。
                    onFocus: () => setFocusedDateState(date),
                  }
                  const dayNumberClass = cn(
                    // 日期框 = 一列的高(h-[var(--tag-height-md)] 24,與事件列同一個列高單位;calendar.spec.md「間距」日期框列),左上【C10(改)】。
                    // 焦點框往外(= 不寫):日期框離格頂 4、格左 4,下方是 4 的列距 → 四周最小淨空 4.00 = canonical「算放得下」。
                    DATE_BOX_LAYOUT,
                    'rounded-full text-body font-medium',
                    wideDayBox && 'px-[var(--calendar-text-inset)]',
                    isToday && 'bg-info text-on-emphasis',
                    // 非當月 = 淡字 `fg-muted`,**不是** `fg-disabled`:這天跟當月格同一種可點性(可點就一樣可點,唯讀就一樣唯讀),
                    // 只是不在焦點月份(同 DateGrid「鄰月日子」的淡字,date-grid.spec.md outside 列;disabled 字色留給真的不可操作)。
                    !isToday && !inMonth && 'text-fg-muted',
                  )

                  return (
                    // 2026-06-11 a11y(user 拍板 2c 修 code):cell 從 <button role="gridcell"> 改非互動容器 —
                    // W3C button 語義禁止互動後代,cell 內含 role="button" 事件 tile = nested-interactive 違規。
                    // 對齊 Google Calendar:gridcell = 容器,日期數字按鈕 = 日期級 keyboard 入口,tile 各自為 button。
                    // @benchmark-unverified: 2026-12-03 BL-018 拆檔逐字搬移的舊句,一手來源未補(M22;原在 calendar.tsx 檔級撤回之下)
                    // div onClick 保留滑鼠「點 cell 空白處等同點日期」便利(keyboard 走日期數字按鈕,功能等價)。
                    // 點格內空白處也把**鍵盤位置**帶過來(2026-09-29,待辦總帳 N46):停靠點(roving tabindex)搬到這一天、
                    // 焦點落在這一天的日期鈕 —— 之後 Tab 回來停在剛點的那天、consumer 開的對話框關掉後焦點也回到它。
                    // 同一條規則 DataTable 試算表已做(「滑鼠點到哪一格,鍵盤位置就跟到哪一格」,data-table.spec.md「試算表模式」)。
                    //
                    // **日期格唯讀(readOnlyDates)時**(2026-09-26,待辦總帳 L8 / C15):格子不接點擊、不亮,日期數字只是文字;
                    // 格子裡於是只剩文字(與可點的事件方塊,若有)→ 依 APG Grid「A cell contains text or a single graphic and
                    // grid navigation keys set focus on the cell」(https://www.w3.org/WAI/ARIA/apg/patterns/grid/),鍵盤停靠點改成**格子本身**(dayStop 掛在這裡),
                    // 方向鍵 / Home / End / PageUp / PageDown 照舊。格與格之間沒有縫,焦點框往內畫(focus-canonical「問題二」)。
                    // 唯讀格的名稱由**內容**來(gridcell 的名稱可取自內容,ARIA 1.2「Name From: contents, author」):開頭一段只給讀屏的字
                    //(日期 / 今天 / 筆數)、看得見的日期數字 aria-hidden(不念兩次),其後是格內的事件 —— 焦點落在格子上時念得到每個事件標題
                    //(calendar.spec.md「A11y 預設」:格子的 aria-label 不得蓋掉格內文字)。2026-11-25 前格子掛 aria-label「2026-07-15,N 個事件」,事件標題念不到。
                    <div
                      key={date.toISOString()}
                      role="gridcell"
                      {...(datesInteractive
                        ? {
                          onClick: (e: React.MouseEvent<HTMLDivElement>) => {
                            // 只認格內空白處(內距、列與列的縫、日期列空白;calendar.spec.md「命中區」):
                            // 點到日期鈕、事件列 / 長條、「+N」→ 它們自己處理,格子略過(CALENDAR_OWN_CLICK;不靠它們擋冒泡,BL-214 (B))。
                            // 「+N」清單畫在 Portal 裡,React 的點擊照元件樹冒泡上來(點清單的標題列 / 內距也會到這裡)——
                            // 那不是點這一格,不新增:只認 DOM 上真的在這一格裡的點擊(判準全 DS 共用 lib/pointer-press.ts `pressLandedInDom`)。
                            if (!pressLandedInDom(e) || pressLandedOnInner(e, CALENDAR_OWN_CLICK)) return
                            dayStopOf(e.currentTarget)?.focus({ preventScroll: true })
                            setFocusedDateState(date)
                            onDateClick(date, { allDay: true })
                          },
                        }
                        : dayStop)}
                      className={cn(
                        // 格子四邊內距 4、日期框到第一列 4(都讀 --calendar-gap;calendar.spec.md「間距」【SPACING(定)】,
                        // 2026-11-25 前是 「p-1.5」 = 6,首版 86c5436c 寫的、沒有依據)。格高由週列的 grid 列決定(minmax(格最小高, 1fr)),
                        // 不寫 min-h;每格放幾列依量到的格高算(k),放不下的由「+N」取代,不撐高也不疊到下一週。
                        // 裁切只裁上下(overflow-y: clip),左右不裁(overflow-x: visible):跨日長條的 DOM 在第一格、往右畫過後面幾格
                        //(calendar.spec.md「跨日長條」實作備註),裁左右會把長條切成只剩第一格(POC 實測)。
                        // 左右的保險另放在日期列上(見下方日期列的 overflow-x-clip)與自訂事件方塊的外層上(MonthEventPiece 的 renderEventTile 那一支 overflow-clip:
                        // 回傳的內容比這一段寬 / 比一列高時裁在外層裡,不畫進隔壁格、不接走隔壁格的點擊)。2026-11-25 前是 overflow-hidden。
                        'flex flex-col gap-[var(--calendar-gap)] p-[var(--calendar-gap)] min-w-0 overflow-x-visible overflow-y-clip',
                        // 格線:每格右 / 下各一條;每一週最右那格不畫右線(每個 role=row 只裝自己那 7 格,last: 就是第 7 格);
                        // 最後一週不畫下線 —— 格子區外框已經是那一條,兩條疊成 2px 雙線(稽核 D6);貼邊(flush)沒有外框,
                        // 最後一週照畫底線收尾(同 DataTable「不加框時，最後一行保留底線自然收尾」)。
                        // 格子是 border-box,底線畫在格高裡面 → 格最小高把它算進去(calendar-geometry.ts CALENDAR_GRID_LINE_PX)。
                        'border-r border-b border-divider last:border-r-0',
                        framed && rowIdx === weekCount - 1 && 'border-b-0',
                        // 非當月格**不加底色**【維持 U3】(calendar.spec.md「Cell 規則」非當月格條:與當月格可點性相同,
                        // `bg-muted` 這類「不可操作」的底留給真的不能操作的東西);非當月只靠日期數字的淡字區分,見下方日期鈕。
                        // 日期格滑過不變色【CELL-HOVER(定)】(calendar.spec.md「Cell 規則」滑過條;hit-area-canonical.md 滑過原則一-2
                        //「點得到的地方不一定要有樣式變化」)。2026-11-26 前整格滑過上 --neutral-hover(先是 CSS 滑過,2026-11-25 起
                        // 改由屬性標記只亮指標底下那一格),已依 user 選擇拿掉。
                        // 點得到(點整格 = 在這天新增)→ 手形游標,是格子唯一的滑過訊號(hit-area-canonical.md 滑過原則一-3);
                        // 唯讀的格(readOnlyDates)不掛 = 箭頭。
                        datesInteractive && 'cursor-pointer',
                        !datesInteractive && 'focus-visible:focus-ring-inset',
                      )}
                    >
                      {/* Date number = keyboard 入口,在格子左上【C10(改)】(2026-11-25 前在右上)。24 的框是**列高**(與事件列同一個列高單位),
                          **不是**某條最小點擊尺寸(先前這裡寫的「WCAG 2.5.8 ≥24」已於 2026-09-24 撤回)—— 本 DS 以滑鼠精度為前提,不拿觸控尺寸建議當依據
                          (owner = `ds-canonical/references/hit-area-canonical.md`「本 DS 不採納觸控尺寸建議」)。
                          目標是**整格**:整格 div 的 onClick 就是同一個 onDateClick,格子滑過不變色(滑過原則一-2【CELL-HOVER(定)】),
                          手形游標的範圍 = 整格 = 命中區(上方 gridcell 的 cursor-pointer)。
                          這顆鈕本身沒有任何 hover 樣式、平日底色透明,所以它不是另一個獨立目標,而是同一個目標的鍵盤入口 + 焦點框幾何;
                          它完全落在宿主格內、動作與宿主相同,不會生出隱形帶也搶不走別人的點擊。
                          規格 → `calendar.spec.md`「Cell 規則」的「命中區」條;量測 → scripts/gates/browser/calendar-month-invariant.mjs(日期框離格邊 4 / 4、高 24)。
                          唯讀的格:日期數字是同一個盒、同一組字級與今天 pill,只是 <span>(不是按鈕、沒有手形游標) */}
                      {/* 日期列左右裁切:格子不裁左右(讓長條畫過去),比格子寬的日期框(窄欄的「7月1日」、長的語系月份字)改由這一層裁 ——
                          往兩側延伸一個格子內距(-mx + px),裁切邊 = 格子的內距框,與 2026-11-25 前整格 overflow-hidden 的裁切邊相同;
                          上下不裁(overflow-y 照 visible),焦點框往外畫的四周淨空不受影響。 */}
                      <div className="flex items-start justify-start -mx-[var(--calendar-gap)] px-[var(--calendar-gap)] overflow-x-clip">
                        {datesInteractive ? (
                          <button
                            type="button"
                            {...dayStop}
                            aria-label={dayName}
                            onClick={(e) => {
                              // 格子略過落在日期鈕上的點擊(CALENDAR_OWN_CLICK),不會再新增一次;不擋冒泡(BL-214 (B))。
                              // 點日期鈕也把焦點與停靠點帶過來,與格子空白處同一條路(calendar.spec.md「命中區」下方那段):
                              // Safari 點按鈕不給焦點,只靠 onFocus 同步的話停靠點留在別天。
                              e.currentTarget.focus({ preventScroll: true })
                              setFocusedDateState(date)
                              onDateClick(date, { allDay: true })
                            }}
                            className={dayNumberClass}
                          >
                            {label}
                          </button>
                        ) : (
                          // 唯讀:名稱由格子內容組成 —— 這段只給讀屏(sr-only,同 Command / DataTable 的讀屏用字寫法),看得見的數字不念
                          <>
                            <span className="sr-only">{dayName}</span>
                            <span aria-hidden className={dayNumberClass}>{label}</span>
                            {/* 橫跨過來的長條標題(見 carriedPieces):接在日期那一段之後、格內自己的事件之前,同樣只給讀屏 */}
                            {carriedPieces.map((piece) => (
                              <span key={`${piece.entry.event.id}@${piece.startCol}`} data-calendar-carried="" className="sr-only">{piece.entry.event.title}</span>
                            ))}
                          </>
                        )}
                      </div>

                      {/* 事件區 = CSS grid,一列一條車道(calendar.spec.md「跨日長條」車道分配:每一列在一週裡的 y 位置固定,長條才能在相鄰格對齊):
                          列高 = 事件列 Tag md(--tag-height-md 24)、列距 4(--calendar-gap;item-anatomy.spec.md「對照表」standalone pill ≥ 4)。
                          列數 = 這一格要顯示的列(rowsShown);每一段放在自己的車道那一列(gridRow = 車道 + 1),從左邊格子橫跨過來的長條佔的列
                          這裡空著、由那條長條蓋過來。欄 = minmax(0, 1fr):格子不裁左右(讓長條畫過去),單格的列不得被長標題撐寬。
                          shrink-0:列是固定高的單位,格子比內容矮時不壓扁列;k 由量到的格高算,放得下才畫(2026-11-25 首版這裡是 min-h-0,
                          最小高的週事件列只剩 23、格子再矮多筆的列縮到 21、「+N」縮到 15.6)。 */}
                      <div
                        className="grid gap-y-[var(--calendar-gap)] shrink-0"
                        style={{
                          gridTemplateColumns: 'minmax(0, 1fr)',
                          gridTemplateRows: !loading && rowsShown > 0 ? `repeat(${rowsShown}, var(--tag-height-md))` : undefined,
                        }}
                      >
                        {/* 載入中:事件區換成一條與事件列同高的骨架(calendar.spec.md「狀態與邊界案例」載入中【Q11(定);一條是 AI 推導】),
                            不畫事件與「+N」。形狀對齊事件列(高 h-[var(--tag-height-md)]、rounded-md,skeleton.spec.md「禁止事項」);aria-hidden(同檔「A11y 預設」),
                            格陣另帶 aria-busy。點空白新增、鍵盤走格不受影響(格子與日期鈕照畫)。 */}
                        {loading ? <Skeleton aria-hidden className="h-[var(--tag-height-md)] w-full" /> : <>
                        {ownPieces.map((piece) => {
                          const { event } = piece.entry
                          // 長相由版面的 kind 決定(長條 / 有時段);這裡決定顏色(事件自己的 → 所屬來源的 → 都沒有 / 認不得 = blue)、時間與名稱、點了開什麼(eventModeOf),
                          // 色表在 MonthEventPiece 裡按名字取(見 ./calendar-event-piece.tsx「事件的顏色」)
                          const { time, name } = eventText(piece.entry, piece.segment, piece.span)
                          return (
                            <MonthEventPiece
                              key={`${event.id}@${piece.startCol}`}
                              entry={piece.entry}
                              segment={piece.segment}
                              grid={{
                                lane: piece.lane,
                                covers: Array.from({ length: piece.span }, (_, i) => isoOf(piece.startCol + i)).join(' '),
                                span: piece.span,
                                endsAtLastColumn: piece.startCol + piece.span === weekLayout.days.length,
                              }}
                              color={eventColorOf(event)} bar={barOf(event)}
                              time={time}
                              name={name}
                              mode={eventModeOf(event)}
                              renderEventTile={renderEventTile}
                              detailOpen={detailOpenIn('grid', event.id)}
                            />
                          )
                        })}
                        {/* 「+N」列與當天清單(./calendar-more-list.tsx):「+N」佔第 k 列、與事件列同高 24、左右內距 8(calendar.spec.md「間距」「+N」列、
                            「每格筆數與「+N」」);N = 這一格車道 ≥ k−1 的筆數(看車道不看筆數,總帳更正 #7)。點它開當天完整清單、不會在這天新增(格子略過,CALENDAR_OWN_CLICK)。
                            清單開在這一天時,即使這一格已放得下(「+N」不畫)也留著 Popover 根(見 calendar.tsx moreListDay)。 */}
                        {(cellLayout.moreCount > 0 || moreListDay === iso) && (
                          <CalendarMoreList
                            day={iso}
                            open={moreListDay === iso}
                            onOpenChange={(next) => setMoreListDay(next ? iso : null)}
                            onTriggerPress={() => setMoreListDay(closeOtherMoreList(iso))}
                            trigger={cellLayout.moreCount > 0
                              ? { text: moreLabel(cellLayout.moreCount), name: labels.more(fullDate, cellLayout.moreCount), gridRow: monthLayout.maxRows }
                              : null}
                            title={formatters.listTitle.format(date)}
                            closeLabel={labels.moreListClose}
                            cellWidth={columnWidth}
                            maxHeight={moreListMaxHeight}
                            fallbackFocus={() => dayStopByIso(iso)}
                            renderRows={() => layoutDay({ day: date, events: normalizedEvents, locale }).map(({ entry, segment }) => {
                              // 清單的列 = 格內同一個元件(MonthEventPiece),只換宿主:原生 <button>;
                              // 順序同格內排序、跨日事件以「這一天」為範圍算兩端(calendar-layout.ts layoutDay)
                              const { time, name } = eventText(entry, segment, null)
                              return (
                                <div key={entry.event.id} role="listitem">
                                  <MonthEventPiece
                                    entry={entry}
                                    segment={segment}
                                    grid={null}
                                    color={eventColorOf(entry.event)} bar={barOf(entry.event)}
                                    time={time}
                                    name={name}
                                    mode={eventModeOf(entry.event)}
                                    renderEventTile={renderEventTile}
                                    detailOpen={detailOpenIn('list', entry.event.id)}
                                  />
                                </div>
                              )
                            })}
                          />
                        )}
                        </>}
                      </div>
                    </div>
                  )
                })}
              </div>
              )
            })}
          </div>
        </ScrollArea>
        </div>
      </div>
  )
}
