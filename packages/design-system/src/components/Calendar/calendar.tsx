import * as React from 'react'
import { useControllable } from '@/design-system/hooks/use-controllable'
import { useLayoutEffect } from '@/design-system/hooks/effects'
import {
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  addDays,
  addMonths,
  startOfDay,
  getWeek,
  addWeeks, addYears,
  differenceInCalendarDays,
  isSameDay,
} from 'date-fns'
import { cn } from '@/lib/utils'
import type { CategoricalColor } from '@/design-system/tokens/categorical-color'
// 工具列的零件(Button / SegmentedControl / TruncatedText 的用法)住 ./calendar-toolbar.tsx(BL-137)
import {
  CalendarToolbarProvider,
  resolveCalendarViewOptions,
  useCalendarToolbar,
  useCalendarToolbarCollapse,
  type CalendarToolbarContextValue,
  type CalendarView,
  type CalendarViewOption,
} from './calendar-toolbar-context'
import {
  CalendarCreateButton,
  CalendarNavigation,
  CalendarNextButton,
  CalendarOverflowMenu,
  CalendarPrevButton,
  CalendarTitle,
  CalendarTodayButton,
  CalendarToolbarItem,
  CalendarViewSwitch,
} from './calendar-toolbar'
import {
  DEFAULT_DATE_LOCALE,
  resolveFirstWeekMinDays,
  resolveWeekend,
  resolveWeekStartsOn,
} from '@/design-system/lib/date-locale'
import {
  CALENDAR_DEFAULT_SCROLL_TIME,
  CALENDAR_GEOMETRY_STYLE,
  CALENDAR_NARROW_COLUMN_MAX_PX,
  CALENDAR_TITLE_MIN_WIDTH_PX,
  calendarFitsTime,
  calendarMonthDayMinPx,
  calendarTitleOnlyMaxPx,
  calendarWeekNumberColumnWidth,
} from './calendar-geometry'
import { CalendarToolbarOverflowMenu } from './calendar-toolbar-overflow'
import {
  calendarEventColor,
  calendarEventIsReadOnly,
  calendarEventBar,
  calendarEventOpensDetail,
  calendarMonthRangeText,
  calendarPeriodTitle,
  calendarDefaultView,
  calendarViewsOrderProblem,
  eventsWithVisibleSources,
  layoutMonth,
  normalizeEvents,
  type CalendarEventSegment,
  type CalendarLayoutPiece,
} from './calendar-layout'
import { CalendarEventDetailPopover } from './calendar-event-detail'
import { dateSegmentSlotOptions } from '@/design-system/components/DatePicker/range-format'
import { useI18n } from '@/design-system/lib/i18n/i18n-context'
import { isStrayRepeat } from '@/design-system/lib/press-run'
import { useCalendarLabels, type CalendarEvent, type CalendarLabels, type CalendarProps } from './calendar-props'
import { resolveEventColor, type EventPieceMode } from './calendar-event-piece'
import { shownDayNearToday } from './calendar-grid-helpers'
import { agendaTimeTextOf, dayRangeText, formatRangeText, timeOnlyRangeTextOf, timeRangeTextOf, useCalendarFormatters } from './calendar-formatters'
import { useCalendarMonthKeyboard } from './calendar-month-keyboard'
import { useCalendarEventDetail } from './calendar-detail-state'
import { useCalendarFocusKeep } from './calendar-focus-keep'
import { useCalendarMonthMeasure } from './calendar-month-measure'
import { CalendarMonthGrid } from './calendar-month-grid'
import { TimeGridView, alwaysShown } from './calendar-time-grid'
import { AgendaView } from './calendar-agenda'
import { YearView } from './calendar-year'
import { dsDevWarn } from '@/design-system/lib/dev-warnings'
import { useToolbarKeyboard } from '@/design-system/lib/toolbar-keyboard'
import { ToolbarRadiosContext } from '@/design-system/lib/toolbar-radios-context'

/**
 * Calendar — 月事件檢視 canvas
 *
 * 定位:看事件的 page-level canvas。
 * 完整 spec 見 `calendar.spec.md`。
 *
 * ── Layout Family ──
 * 非 4-Family,屬 page-composite(多區塊 Toolbar + Grid + EventTile)。
 *
 * ── 消費的 SSOT ──
 * - components: [Button, SegmentedControl(檢視切換 sm,segmented-control.spec.md:47 / :57), ScrollArea(格陣捲動區), Tooltip, Tag(列高,經 calendar-geometry.ts), Skeleton(載入中每格一條,skeleton.spec.md「禁止事項」「A11y 預設」),
 *   Popover(「+N」清單浮層,經 ./calendar-more-list.tsx;展開型 coverAnchor)]
 * - patterns: [action-bar(工具列排法:標題在左、按鈕靠右;action-bar.spec.md「對齊方向的決定」「全局排序」), element-anatomy/truncated-text]
 *   (工具列在格子區的框外、一列 sm 控件,同 DataTable 表格上方的工具列 —— layoutSpace.spec.md「標題塊」預設尺寸「表格上方的搜尋列 / 工具列 sm」;
 *   2026-11-27 前是框裡的 ChromeHeader 固定高 48 / 56,calendar.spec.md「外殼」)
 * - tokens: [--layout-space-tight(工具列 → 格子區)/ --layout-space-loose(貼邊擺法時工具列左右內距), --tag-height-md(h-[var(--tag-height-md)] / min-w-[var(--tag-height-md)]), --divider, --info, --neutral-hover,
 *   --fg-secondary / --foreground(有時段事件的時間 / 標題【TIMECOLOR(定)】;星期列的字 = --fg-secondary、不畫底色【WEEKDAY-HEAD-PLAIN(定)】), --calendar-accent-w / --calendar-accent-inset(色條寬 2、離方塊左 / 上 / 下 2,calendar-geometry.ts【BAR-2PX(定)】), --radius-sm(色條圓頭,radius.css 短邊 ≤ 10px),
 *   categorical-color.ts(長條 CAT_EVENT / 色條 CAT_ACCENT;neutral CAT_EVENT_NEUTRAL)]
 * - 幾何常數: ./calendar-geometry.ts(格內所有空隙、文字內距、色條寬、格最小高、週數欄寬、窄寬度門檻、每格列數 k 的算式、跨日長條的寬;元件內變數 --calendar-*)
 * - 時間字: Intl.DateTimeFormat(locale, eventTimeFormat ?? DatePicker/range-format.ts DEFAULT_TIME_FORMAT_OPTIONS = { hour: 'numeric', minute: '2-digit' })
 *   (12 / 24 跟語系,DATE-TIME(定)2026-11-26;calendar.spec.md「資料語意」時間顯示;zh-TW「上午10:00」)
 * - 事件版面: ./calendar-layout.ts(資料語意、長條判定、車道、切段、「+N」計數、格內排序、「+N」清單的一天 layoutDay、CalendarEventSegment 的唯一實作;本檔不另算)
 * - 「+N」與當天清單: ./calendar-more-list.tsx(@internal;按鈕、浮層外殼、半列上限);清單的列與格內同一個元件(MonthEventPiece,只換宿主)
 * - 事件詳情浮層: ./calendar-event-detail.tsx(@internal;Popover + PopoverTitle 標題列 + 標籤在左的 Field / InlineEdit / Switch / DatePicker(開始、結束各一)/ Select;產品可依事件挑內建欄位 eventDetail.fields);
 *   本檔只管錨在哪(被點的那一段;從清單開時左右取清單外框)—— 開向由詳情浮層照 DS 子選單擺法定(先開右、放不下翻左,popover.spec.md「禁止事項」用法 (2));
 *   從當下 events 依 id 取最新那一筆、全天切換的記憶、焦點歸還(lib/overlay-focus-return.ts returnFocusToOpener);
 *   開始 / 結束兩欄平常與編輯中的寫法 = DatePicker 的預設日期段(DatePicker/range-format.ts DATE_RANGE_DEFAULT_DATE_OPTIONS,兩位數月日)+ 月格同一份 eventTimeFormat;
 *   日期段可由 eventDateFormat(型別 = DatePicker 的 DateFormatOptions:formatOptions + locale + 日期段寫法函式 format)整段換掉,議程滿 24 小時的有時段事件共用同一份;
 *   詳情開著時那一段維持滑過色 = categorical-color.ts CAT_EVENT_OPEN / CAT_EVENT_NEUTRAL.open / --neutral-hover
 * - spec refs: calendar.spec.md「工具列」「Cell 規則」(隱藏週末 / 週數欄)「間距」「焦點框」「狀態與邊界案例」(載入中)「窄寬度」「A11y 預設」;
 *   header-canonical.spec.md「選哪個 header」「3. Vertical rhythm」「4. Dismiss icon button」;tag.spec.md「尺寸」;focus-canonical.md「問題二」;
 *   lib/date-locale.ts(週起始日 resolveWeekStartsOn、週末 resolveWeekend、第一週天數 resolveFirstWeekMinDays);週數 = 產品的 getWeekNumber,沒給 = date-fns getWeek
 * - 讀屏字串: `labels`(CalendarLabels,./calendar-props.tsx「讀屏字串」段;寫法同 BulkActionBar / AgentDecisionCard 的 `labels`);
 *   日期停靠點名稱 = Intl `dateStyle: 'full'` + 筆數(calendar.spec.md「A11y 預設」),今天加 aria-current="date" 與前綴(同 DateGrid「今天，」)
 * - 滑過與命中: color.spec.md「Hover 換色配對總則」(事件列 / 長條 /「+N」自己的滑過)、hit-area-canonical.md「一、可以操作的東西」
 *   第 1 條(滑過有樣式變化的位置,按下去必須觸發它)、第 2 條(點得到的地方不一定要有樣式變化)、第 3 條(點得到 → 手形游標)、
 *   motion.spec.md「hover 回饋不做過渡」;日期格滑過不變色、只有手形游標(calendar.spec.md「Cell 規則」滑過條【CELL-HOVER(定)】)
 * - 格內鍵盤: keyboard-model-canonical.md「焦點放在格上還是格裡的控件上,以及進格用什麼鍵」Calendar 列、「焦點所在的控件自己那一層也算一層」(lib/overlay-escape.ts)
 *
 * ── 檔案(BL-018,2026-12-03 拆檔;本檔 = Calendar 本體的狀態與接線)──
 * 參數與讀屏字串 ./calendar-props.tsx、一段事件 ./calendar-event-piece.tsx、月格陣 ./calendar-month-grid.tsx、月格鍵盤 ./calendar-month-keyboard.ts、
 * 月格量欄寬與格高 ./calendar-month-measure.ts、詳情狀態 ./calendar-detail-state.ts、格式化器 ./calendar-formatters.ts、格陣小工具 ./calendar-grid-helpers.ts、週 / 日 ./calendar-time-grid.tsx、議程 ./calendar-agenda.tsx
 * (都是 @internal;公開的型別由本檔轉出口)。
 *
 * ── 已實作範圍 ──
 * 月檢視(工具列 / 格陣 / 事件列與跨日長條 / 今天 / 非當月格 / 「+N」與當天清單浮層 / 事件詳情浮層 / 週數欄 / 隱藏週末 / 載入中骨架)。
 * 週 / 日(TimeGridView:星期列 + 全天列 + 時間格、事件方塊、重疊與「+N」方塊、現在時間線、點空白新增、鍵盤)與議程(AgendaView)—— 0.1.0-beta.154 第一批,
 * 規格 calendar-views.spec.md;版面 calendar-layout.ts layoutTimeDay。拖選新增、時間格跨天拖、timeZone、size 不預佔公開參數(calendar-views.spec.md「實作狀態」)。
 *
 * ── 與 DatePicker 的區分 ──
 * DatePicker 是「選日期」form control;Calendar 是「看事件」page canvas。
 * 名字相近但職責完全不同,spec 頂段明示分界。
 */

// ── Types(住 ./calendar-props.tsx,這裡轉出口)──────────────────────────────────────────────────────────────────
export type { CalendarEvent, CalendarLabels, CalendarProps }

export type { CalendarEventDetail, CalendarEventDetailField, CalendarEventPatch, CalendarCategory } from './calendar-event-detail'

/**
 * `renderEventTile` 的第二個參數:這一段事件的延續資訊(五個欄位的定義見 calendar-layout.ts `CalendarEventSegment`)。
 * isStart / isEnd = 這一段含事件真正的第一 / 最後一天(為假 = 斷開端,直角);continuesBefore / continuesAfter = 事件延續到可見範圍之前 / 之後;
 * isSegmentRepeat = 不是畫面上第一段(第二段起標題重複)。
 */
export type { CalendarEventSegment }

// 五種檢視(calendar.spec.md「五種檢視」【C5】;週 / 日 / 議程的規格住 calendar-views.spec.md)與 `views` 的一項(可帶停用與原因,BL-096)
// 的型別住 ./calendar-toolbar-context.ts(工具列的檢視切換零件也讀它),這裡轉出口。
export type { CalendarView, CalendarViewOption }
// 工具列的標準零件(BL-137;calendar-parts.spec.md「工具列」):產品經 `toolbar` 自己組時用
export {
  CalendarNavigation,
  CalendarPrevButton,
  CalendarTodayButton,
  CalendarNextButton,
  CalendarTitle,
  CalendarViewSwitch,
  CalendarCreateButton,
  // 窄寬時誰先收由產品定(2026-12-05,第 12 項;calendar-parts.spec.md「工具列」收合那條):產品自己的項目包一層參與收合、常駐的「…」
  CalendarToolbarItem,
  CalendarOverflowMenu,
}

/**
 * 預設排法(不傳 `toolbar` 時畫的那一份)= 拆零件前的長相、同一份 DOM:左〔今天〕〔‹〕〔›〕+ 標題,右〔檢視切換〕〔+ 新事件〕
 * (action-bar.spec.md「對齊方向的決定」標題在左、按鈕靠右;「全局排序」primary 在業務層最右)。閘 scripts/gates/browser/calendar-toolbar-parts-invariant.mjs TP1 / TP2。
 * 「新事件」只在頁面明示 `hideCreate` 時不畫 —— 看明示的旗標,不看回呼有沒有傳(M23(f))。不匯出。
 * 末端「…」不在這裡:產品沒放 `CalendarOverflowMenu` 時,Calendar 在工具列容器裡、內容之後接上(預設排法同一顆,calendar-toolbar-overflow.tsx)。
 */
function CalendarDefaultToolbarContent() {
  const { create } = useCalendarToolbar('CalendarDefaultToolbarContent')
  return (
    <>
      <CalendarNavigation>
        <CalendarTodayButton />
        <CalendarPrevButton />
        <CalendarNextButton />
      </CalendarNavigation>
      <CalendarTitle />
      <CalendarViewSwitch />
      {create !== 'hidden' && <CalendarCreateButton />}
    </>
  )
}
// 來源的零件與型別(BL-112 / BL-127;calendar-parts.spec.md「來源」)
export type { CalendarEventSource, CalendarEventSourceItemProps, CalendarAddEventSourceButtonProps } from './calendar-event-source'
export { CalendarEventSourceItem, CalendarAddEventSourceButton } from './calendar-event-source'
// 側欄的導覽小月曆(BL-182;calendar-parts.spec.md「導覽小月曆」)
export type { CalendarDateNavigatorProps } from './calendar-date-navigator'
export { CalendarDateNavigator } from './calendar-date-navigator'
/**
 * `views` 沒傳 = 只有月檢視【AI 推導,calendar-views.spec.md「API」views 那條】:不傳的產品升級後畫面不變,週 / 日 / 議程由產品明寫才開
 * (週 / 日另要看產品的事件有沒有時段);留下的是「主區的主角」月檢視(calendar.spec.md「何時用」放在哪裡)。
 */
const DEFAULT_VIEWS: readonly CalendarView[] = ['month']

// ── Helpers ────────────────────────────────────────────────────────────────
// 日期字串解析、事件資料語意、長條、車道、切段、「+N」都在 ./calendar-layout.ts(唯一實作);2026-11-25 前本檔另有一份 coerceDate
// 與逐日分桶 eventsByDate(每格最多 3 筆、每涵蓋一天各畫一塊),月檢視事件版面那一包接上 calendar-layout.ts 時刪掉(M37:不留兩份)。
// 格陣小工具(nearestShownDay / cellAtPoint / shownDayNearToday / CALENDAR_OWN_CLICK)住 ./calendar-grid-helpers.ts。

// ── 隱藏週末時的鍵盤落點(calendar.spec.md「A11y 預設」鍵盤表的 hideWeekends 那幾條【AI 推導】)──────────────
/** 不隱藏週末時的「週末」:空集合(每一天都看得見)。 */
const NO_HIDDEN_DAYS: ReadonlySet<number> = new Set()

/** `moreLabel` 的預設:一律「+N」【C6】(2026-11-26 前是 `+N more` —— 中文月曆裡唯一一句英文;FullCalendar 極窄時也只顯示「+2」) */
const defaultMoreLabel = (count: number) => `+${count}`

// ── Component ──────────────────────────────────────────────────────────────

const Calendar = React.forwardRef<HTMLDivElement, CalendarProps>(function Calendar({
  referenceDate: referenceDateProp,
  defaultReferenceDate,
  onReferenceDateChange,
  today: todayProp,
  events = [],
  eventSources,
  eventSourceVisibility,
  onEventClick,
  eventDetail,
  shouldOpenDetail,
  readOnlyDates,
  onDateClick,
  onCreateEvent,
  hideCreate = false,
  toolbar,
  weekStartsOn,
  hideWeekends = false,
  showWeekNumbers = false,
  getWeekNumber,
  loading = false,
  flush = false,
  titleAs: TitleTag = 'h2',
  titleMinWidth = CALENDAR_TITLE_MIN_WIDTH_PX,
  renderEventTile,
  className,
  locale = DEFAULT_DATE_LOCALE,
  eventTimeFormat,
  eventDateFormat,
  prevAriaLabel: prevAriaLabelProp,
  nextAriaLabel: nextAriaLabelProp,
  navAriaLabel: navAriaLabelProp,
  todayLabel: todayLabelProp,
  createLabel: createLabelProp,
  moreLabel = defaultMoreLabel,
  moreListMaxHeight,
  labels: labelsOverride,
  views = DEFAULT_VIEWS,
  view: viewProp,
  defaultView,
  onViewChange,
  scrollTime = CALENDAR_DEFAULT_SCROLL_TIME,
  agendaDayCount = 7,
  style,
  ...props
}, ref) {
  // 字串照 lib/i18n/README.md「Fallback chain」:consumer 參數 → I18nProvider `calendar.<鍵>` → DS 預設(2026-11-29 接上,產品 canary 回報第 2 點)。
  // labels 逐鍵合併(同 DataTable resolveDataTableLabels):字串鍵與函式鍵都是三層(2026-12-01 起 I18nProvider 也收函式;./calendar-props.tsx useCalendarLabels)。
  const { t } = useI18n()
  const labels: CalendarLabels = useCalendarLabels(labelsOverride)
  const prevAriaLabel = prevAriaLabelProp ?? t('calendar', 'previous', '上個月') // i18n-allow: DS 預設
  const nextAriaLabel = nextAriaLabelProp ?? t('calendar', 'next', '下個月') // i18n-allow: DS 預設
  const navAriaLabel = navAriaLabelProp ?? t('calendar', 'navigation', '行事曆月份導覽') // i18n-allow: DS 預設
  const todayLabel = todayLabelProp ?? t('calendar', 'today', '今天') // i18n-allow: DS 預設
  const createLabel = createLabelProp ?? t('calendar', 'create', '新事件') // i18n-allow: DS 預設
  // 外框跟著貼邊走(calendar.spec.md「外殼」):不貼邊 = 一定有框、貼邊 = 一定沒框;五種檢視讀同一個值
  const framed = !flush
  // ── 檢視(calendar-views.spec.md「API」):受控 / 非受控同慣例;不在 views 裡或停用了 → 開發期警告、畫預設檢視 ──
  // views 的一項可帶停用與原因(BL-096):viewOptions = 照畫在切換裡的全部(含停用),enabledViews = 切得過去的那幾種。
  const viewOptions = resolveCalendarViewOptions(views.length > 0 ? views : DEFAULT_VIEWS)
  const shownViews = viewOptions.map((item) => item.view)
  const enabledViews = viewOptions.filter((item) => !item.disabled).map((item) => item.view)
  // 預設檢視(BL-435):有月而且月沒停用 → 月;否則第一個沒停用的;全部停用 = 違反「停用項不得是目前的值」的契約,仍畫第一項、不讓畫面空掉
  //(只問 calendar-layout.ts calendarDefaultView;判定表 scripts/tests/test-calendar-layout.mjs V2)
  const fallbackView = calendarDefaultView(viewOptions) ?? shownViews[0]
  const [internalView, setInternalView] = React.useState<CalendarView>(() => defaultView ?? fallbackView)
  const requestedView = viewProp ?? internalView
  const view: CalendarView = enabledViews.includes(requestedView) ? requestedView : fallbackView
  if (process.env.NODE_ENV !== 'production' && view !== requestedView) {
    dsDevWarn('calendar/view-not-enabled', `[Calendar] view「${requestedView}」不在 views(${shownViews.join(' / ')})裡或已停用,先畫「${view}」。`)
  }
  // 檢視切換的順序(BL-435):產品照 views 陣列決定順序、DS 不自動排序;不是時間跨度由小到大(日 → 週 → 月 → 年)、議程最後 → 開發提醒(寫錯類)
  //(只問 calendar-layout.ts calendarViewsOrderProblem;判定表 scripts/tests/test-calendar-layout.mjs V1)
  if (process.env.NODE_ENV !== 'production') {
    const order = calendarViewsOrderProblem(shownViews)
    if (order) dsDevWarn('calendar/views-order', `[Calendar] views 的順序「${shownViews.join(' / ')}」不是時間跨度由小到大(日 → 週 → 月 → 年)、議程最後 → 改成「${order.expected.join(' / ')}」(停用的項目也照這個順序)。SSOT:calendar-views.spec.md「API」views。`)
  }
  const setView = (next: CalendarView) => {
    if (viewProp === undefined) setInternalView(next)
    onViewChange?.(next)
  }
  // 議程天數:小於 1 或不是數字當 1(一次至少一天)
  const agendaDays = Number.isFinite(agendaDayCount) ? Math.max(1, Math.floor(agendaDayCount)) : 7
  // 日期格可不可點只看明示的 readOnlyDates(M23(f);型別層保證沒宣告唯讀時回調一定在,見 ./calendar-props.tsx CalendarDateCellProps)。
  const datesInteractive = !readOnlyDates
  // 事件一律點得開(calendar.spec.md「日期格與事件方塊:可點或唯讀」):開內建詳情或交給產品二擇一(CalendarEventTileProps),
  // 分支只看明示的欄位 —— 開不開內建詳情(openDetail,./calendar-detail-state.ts)只問
  // calendar-layout.ts calendarEventOpensDetail(有 eventDetail、而且 shouldOpenDetail 沒有把這一筆排除);其餘一律交 onEventClick ——
  // 型別層保證這時它一定在(只有 onEventClick,或帶 shouldOpenDetail 時必填;M23(f) 不看回調在不在)。
  // 來源(calendar-parts.spec.md「來源」,BL-112):事件以 eventSourceId 指向 eventSources 的一筆;唯讀與顏色只經 calendar-layout.ts 的純函式判
  // (calendarEventIsReadOnly / calendarEventColor / calendarEventBar;判定表 scripts/tests/test-calendar-layout.mjs S1–S4、S6)。
  const sourceById = React.useMemo(() => new Map((eventSources ?? []).map((source) => [source.id, source] as const)), [eventSources])
  const eventSourceOf = (event: CalendarEvent) => (event.eventSourceId === undefined ? undefined : sourceById.get(event.eventSourceId))
  /** 這一筆畫出來的顏色:事件自己的 > 來源的 > blue(沒傳 / 認不得,resolveEventColor) */
  const eventColorOf = (event: CalendarEvent): CategoricalColor => resolveEventColor(calendarEventColor<CategoricalColor>(event.color, eventSourceOf(event)))
  /**
   * 色條(calendar.spec.md「事件的兩種長相」前綴列【CLICKUP-BAR(定)】,BL-161):色條永遠代表來源 —— 顏色與畫不畫只問
   * calendar-layout.ts calendarEventBar(判定表 S6);來源沒設色 / 沒來源又沒色 = blue(resolveEventColor 的最後一道 = 來源清單勾選框的預設色)。
   */
  const barOf = (event: CalendarEvent): { color: CategoricalColor; onFill: boolean } => {
    const bar = calendarEventBar<CategoricalColor>(event.color, eventSourceOf(event))
    return { color: resolveEventColor(bar.color), onFill: bar.onFill }
  }
  // 開內建詳情的事件多掛「按下」:詳情開著時按下另一筆照升版前的時序先關、click 再開(./calendar-detail-state.ts pressDetailOpener)。
  // 跟著 click 的去向走(去向 = openDetail 才掛),開不開詳情仍只由下面那一處 calendarEventOpensDetail 決定
  const withDetailPress = (mode: EventPieceMode): EventPieceMode =>
    mode.onEventClick === openDetail ? { ...mode, onEventPress: pressDetailOpener } : mode
  const eventModeOf = (event: CalendarEvent): EventPieceMode =>
    withDetailPress({ onEventClick: calendarEventOpensDetail(event, Boolean(eventDetail), shouldOpenDetail) ? openDetail : (onEventClick as NonNullable<typeof onEventClick>) })
  // 唯讀的那一筆(它自己或它的來源)照開內建詳情,每一欄只能看 = 同產品的 isEditable 回 false;產品自己的 isEditable 照問
  const detailEditable = (event: CalendarEvent) =>
    !calendarEventIsReadOnly(event, eventSourceOf(event)) && (eventDetail?.isEditable?.(event) ?? true)
  const resolvedToday = todayProp ?? new Date()
  // Controlled / uncontrolled refDate
  const [refDate, setRefDate] = useControllable({
    value: referenceDateProp ?? undefined, defaultValue: new Date(defaultReferenceDate ?? resolvedToday), onChange: onReferenceDateChange,
  })

  // 週起始日:有傳就用,沒傳從語系推(CLDR;lib/date-locale.ts 唯一實作,同 DatePicker / DateGrid)。
  // 格陣起訖、Home / End、星期列都讀這一個解析後的值,不各自再判一次。
  const resolvedWeekStartsOn = React.useMemo(() => resolveWeekStartsOn(locale, weekStartsOn), [locale, weekStartsOn])
  // 隱藏週末:週末 = 語系的週末(CLDR;lib/date-locale.ts resolveWeekend 唯一實作),0–6、週日 = 0,與 Date#getDay 同一套。
  // 星期列、週列、鍵盤落點都讀這一個 isShown,不各自再判一次。
  const hiddenDays = React.useMemo(() => (hideWeekends ? resolveWeekend(locale) : NO_HIDDEN_DAYS), [hideWeekends, locale])
  const isShown = React.useCallback((date: Date) => !hiddenDays.has(date.getDay()), [hiddenDays])
  // 週數:第一週至少幾天跟語系(CLDR minDays;lib/date-locale.ts resolveFirstWeekMinDays),週起始日用上面解析後的同一個值
  const firstWeekMinDays = React.useMemo(() => resolveFirstWeekMinDays(locale), [locale])

  // Build month grid
  const days = React.useMemo(() => {
    const monthStart = startOfMonth(refDate)
    const monthEnd = endOfMonth(refDate)
    const gridStart = startOfWeek(monthStart, { weekStartsOn: resolvedWeekStartsOn })
    const gridEnd = endOfWeek(monthEnd, { weekStartsOn: resolvedWeekStartsOn })
    return eachDayOfInterval({ start: gridStart, end: gridEnd })
  }, [refDate, resolvedWeekStartsOn])
  const weekCount = Math.ceil(days.length / 7)
  // 每一週:看得見的日子(隱藏週末時少那幾天)+ 這一週的第一天(週數用;被藏的那天也算 —— 週數是整週的)。
  // 事件版面(車道、長條、切段)只吃看得見的日子:只落在被藏日子的事件不畫、不佔車道,跨過被藏日子的長條在那裡切段(calendar.spec.md「隱藏週末」)。
  const weeks = React.useMemo(
    () => Array.from({ length: weekCount }, (_, i) => {
      const all = days.slice(i * 7, i * 7 + 7)
      return {
        visibleDays: all.filter(isShown),
        firstDay: all[0],
      }
    }),
    [days, weekCount, isShown],
  )
  // 週數:產品給了算法(getWeekNumber)就用它,沒給照語系算(calendar.spec.md「Cell 規則」週數欄)。
  // 不放進上面的 memo:產品多半傳行內函式,放進去每次 render 都是新的一份 weeks,事件版面跟著整份重排;這裡一次最多算 6 個。
  const weekNumbers = showWeekNumbers
    ? weeks.map(({ firstDay }) => getWeekNumber
      ? getWeekNumber(firstDay)
      : getWeek(firstDay, { weekStartsOn: resolvedWeekStartsOn, firstWeekContainsDate: firstWeekMinDays }))
    : null

  // 格式化器(星期 / 月份 / 完整日期 / 清單標題 / 日檢視標題、事件時間與日期、詳情開始 / 結束兩欄的寫法):依 locale / eventTimeFormat / eventDateFormat
  // 各 memo 一次,住 ./calendar-formatters.ts(註解與取捨在那裡)
  const { formatters, eventTimeFormatKey, eventFormatters, detailLocale, detailReadFormat } = useCalendarFormatters({ locale, eventTimeFormat, eventDateFormat })
  const monthTitle = formatters.monthTitle.format(refDate)

  // ── 週 / 日 / 議程這一段的日子與標題(calendar-views.spec.md「工具列」「API」referenceDate 那條)──
  //   週 = 含 referenceDate 的那一週(週起始日 = 解析後的那一個;隱藏週末時拿掉那幾天);日 = 那一天;議程 = 從那一天起 agendaDays 天。
  const refDayMs = startOfDay(refDate).getTime()
  const periodDays = React.useMemo(() => {
    const refDay = new Date(refDayMs)
    if (view === 'week') {
      const first = startOfWeek(refDay, { weekStartsOn: resolvedWeekStartsOn })
      return Array.from({ length: 7 }, (_, i) => addDays(first, i)).filter(isShown)
    }
    if (view === 'agenda') return Array.from({ length: agendaDays }, (_, i) => addDays(refDay, i))
    return [refDay]
  }, [view, refDayMs, resolvedWeekStartsOn, isShown, agendaDays])
  // 週 / 日 / 議程的標題【TITLE-MONTH(定)】:日 = 年月日;週 / 議程 = 年月,跨月 = 月份區間(calendar-layout.ts calendarPeriodTitle 決定寫哪一種)
  const periodTitleKind = view === 'month' || view === 'year' ? null : calendarPeriodTitle(view, periodDays, refDate)
  const periodTitle = view === 'year' ? formatters.yearTitle.format(refDate)
    : periodTitleKind === null ? monthTitle
    : periodTitleKind.kind === 'day' ? formatters.dayTitle.format(periodTitleKind.date)
    : periodTitleKind.kind === 'month' ? formatters.monthTitle.format(periodTitleKind.date)
    : calendarMonthRangeText(formatters.monthTitle, periodTitleKind.start, periodTitleKind.end)
  // 日期段寫法(函式,BL-095):詳情開始 / 結束兩欄(DatePicker `format`)與議程滿 24 小時那幾列都換成它寫的日期段;其餘的字照 detailLocale
  const detailDateFormat = eventDateFormat?.format

  // 星期列:取 `days[0..6]`(格陣起點開始 7 天,正好一週),隱藏週末時同步拿掉那幾天
  const weekdays = React.useMemo(
    () => days.slice(0, 7).filter(isShown).map((d) => ({
      day: d.getDay(),
      short: formatters.weekdayShort.format(d),
      narrow: formatters.weekdayNarrow.format(d),
      long: formatters.weekdayLong.format(d),
    })),
    [days, formatters, isShown],
  )
  // 欄:週數欄(選用)+ 看得見的日子數。欄數會變(隱藏週末 5 欄),所以寫在 style:Tailwind 只掃得到字面上的 grid-cols-N。
  // 星期列與週列是兩個格陣容器(星期列在捲動區外),兩邊讀同一個字串 → 欄寬一致;週數欄寬看這個月最長的週數有幾位(calendar-geometry.ts)。
  const gridTemplateColumns = `${weekNumbers ? `${calendarWeekNumberColumnWidth(weekNumbers)} ` : ''}repeat(${weekdays.length}, minmax(0, 1fr))`

  // 量欄寬與格高(窄寬旗標、每格放得下幾列 k):ResizeObserver 掛在週列格陣上,量法與理由見 ./calendar-month-measure.ts(BL-018 拆出)
  const { weeksGridRef, columnWidth, font, maxRows } = useCalendarMonthMeasure(gridTemplateColumns, weekCount, view)
  const titleOnlyMaxPx = React.useMemo(() => calendarTitleOnlyMaxPx(font, eventFormatters.time), [font, eventFormatters.time])
  // 窄:星期縮一字。1 號只顯示「1」、有時段的事件拿掉時間都更早開始(下一段與下方 eventText)。還沒量到(SSR / 第一次 render)= 寬版。
  const narrow = columnWidth !== null && columnWidth <= CALENDAR_NARROW_COLUMN_MAX_PX

  // 日期框裡的字:每月 1 號(含前後月溢出的那幾格)帶月份「7月1日」,其他日子只寫數字【Q15(定)】;放不下時 1 號也只寫「1」【總帳更正 #8】。
  // 平日不走 Intl:zh-TW 的 { day: 'numeric' } 會出「1日」(實測),數字直接用 getDate()。
  const monthDayMinPx = React.useMemo(() => calendarMonthDayMinPx(font, formatters.monthDay, days), [font, formatters, days])
  const showsMonth = !narrow && (columnWidth === null || columnWidth >= monthDayMinPx)
  const dayLabel = (date: Date) => (date.getDate() === 1 && showsMonth ? formatters.monthDay.format(date) : String(date.getDate()))

  // 一段事件畫在標題前的時間與讀屏名稱(calendar.spec.md「事件的兩種長相」內容列、「資料語意」時間顯示、「A11y 預設」事件列):
  //   時間 = 開始時間,畫在有時段事件(kind 'timed')的標題前;滿 24 小時的有時段長條只畫在含真起點的那一段(segment.isStart)【AI 推導】;
  //   全天不畫;這一段的寬(欄寬 × 橫跨幾欄)放不下時間 + 兩個字的標題時不畫,窄的時候都不畫(calendar.spec.md「窄寬度」)。
  //   名稱 = labels.event(標題, when, 全天):有時段 when = 開始時間(與畫面同一個格式),長條 when = 起訖日期(畫出來的第一天 – 最後一天,一天就一個日期);
  //   窄寬不影響名稱(同日期停靠點,讀屏名稱照舊)。
  //   「+N」清單裡(columns = null)不看欄寬:清單寬 ≥ Popover 預設寬,窄寬只影響格陣裡的列。
  //   週 / 日的全天列傳自己量到的欄寬與門檻(width、titleOnlyMax),同一支判斷。
  const eventText = (entry: CalendarLayoutPiece<CalendarEvent>['entry'], segment: CalendarEventSegment, columns: number | null = null, width: number | null = columnWidth, titleOnlyMax: number = titleOnlyMaxPx) => {
    const startTime = eventFormatters.time.format(entry.start)
    const hasTime = entry.kind === 'timed' || (!entry.allDay && segment.isStart)
    const when = entry.kind === 'timed' ? startTime : dayRangeText(eventFormatters.date, entry)
    return { time: hasTime && calendarFitsTime(width, columns, titleOnlyMax) ? startTime : null, nameOf: (title: string) => labels.event(title, when, entry.allDay) }
  }

  // ── 事件版面(calendar.spec.md「資料語意」「跨日長條」「格內排序」「每格筆數與「+N」」;唯一實作 calendar-layout.ts)──────────
  // 每筆事件只解析一次(normalizeEvents;異常資料的開發期警告也在那裡);版面吃「看得見的日子」(隱藏週末時已濾掉 —— 只落在週末的事件不畫、
  // 不佔車道,跨過週末的長條在被藏的日子切段)與量到的 k。events / 週 / k 沒變就不重算(數百到上千筆的真實規模,父層重畫不重付)。
  // 來源被藏起來的事件不畫(eventSourceVisibility;calendar-layout.ts eventsWithVisibleSources)—— 格陣、「+N」清單、週 / 日 / 議程讀同一份。
  // 詳情浮層照舊依 id 從 `events` 取(藏起來的那一筆詳情開著時不會突然找不到資料)。
  const visibleEvents = React.useMemo(() => eventsWithVisibleSources(events, eventSourceVisibility), [events, eventSourceVisibility])
  const normalizedEvents = React.useMemo(() => normalizeEvents(visibleEvents), [visibleEvents])
  const monthLayout = React.useMemo(
    () => layoutMonth({ weeks: weeks.map((week) => week.visibleDays), events: normalizedEvents, maxRows, locale }),
    [weeks, normalizedEvents, maxRows, locale],
  )

  // ── Grid 鍵盤(roving tabindex、格導覽、格內導覽、進格那一天;住 ./calendar-month-keyboard.ts)──
  // 今天 00:00 的毫秒數(primitive;理由見該檔 anchorDate 的相依)—— 週 / 日 / 議程的「今天」也讀這一個
  const todayDayMs = startOfDay(resolvedToday).getTime()
  // 月檢視週數欄的週數是按鈕:有週數欄、而且開了週檢視(沒停用)才是 —— 點了切到那一週的週檢視【Q10b(定)】,同週檢視日期鈕看有沒有開日檢視(D19)
  const weeksInteractive = showWeekNumbers && view === 'month' && enabledViews.includes('week')
  const { gridRef, focusedDate, focusedWeek, setFocusedDateState, setFocusedWeekState, dayStopOf, dayStopByIso, entryDayRef, handleGridKeyDown, handleGridPointerDown } = useCalendarMonthKeyboard({
    days, refDate, setRefDate, todayDayMs, isShown, resolvedWeekStartsOn, datesInteractive, weeksInteractive,
  })

  // ── 「+N」清單開在哪一天(calendar.spec.md「「+N」清單浮層」)──────────────────────────────────────────────
  // 狀態放在 Calendar 本體、不放在「+N」裡:清單開著時格子變高(視窗、容器、密度),k 重算後那一格不再溢出、「+N」卸載 ——
  // Popover 根若跟著「+N」卸載,清單會被關掉(實作前 POC 的情況)。所以「這一格溢出」或「清單開在這一天」都畫 Popover 根,
  // 清單留到使用者關掉為止(關掉時「+N」已不在 → 焦點回這一天的日期停靠點,calendar-more-list.tsx onCloseAutoFocus)【AI 推導】。
  // 同一時間最多開一天(開另一天 = 換)。換月後那一天不在格陣裡 → 沒有格子、Popover 一起卸載。
  const [moreListDay, setMoreListDay] = React.useState<string | null>(null)

  // ── 事件詳情浮層(calendar.spec.md「事件詳情浮層」;狀態住 ./calendar-detail-state.ts,外殼與欄位 ./calendar-event-detail.tsx)──
  const entrySlotRef = React.useRef<string | null>(null)
  const agendaPeriod = `${refDayMs}|${agendaDays}`
  const { openDetail, pressDetailOpener, isSwitchPress, closeDetail, detailTarget, detailEntry, handleDetailCloseAutoFocus, handleDetailChange, handleToggleAllDay, detailOpenIn, isDetailOpener } = useCalendarEventDetail({
    normalizedEvents, eventDetail, isEditable: detailEditable, moreListDay, monthLayout, period: agendaPeriod, gridRef, entryDayRef, entrySlotRef, dayStopByIso,
  })
  // 握著焦點的那一格被換掉(從外面換月 / 週 / 日 / 檢視、事件被拿掉)→ 新畫面的停靠點,不掉到 body(./calendar-focus-keep.ts)
  const focusKeep = useCalendarFocusKeep({ view, period: agendaPeriod, gridRef, entryDayRef, entrySlotRef, dayStopByIso, isDetailOpener })

  // 「今天」:跳到今天所在的月,鍵盤停靠點也搬到今天(calendar.spec.md「工具列」‹ › 與「今天」條)。
  // 只搬 roving tabindex 的停靠點、不搶 DOM 焦點(焦點留在「今天」鈕,下一次 Tab 進格陣才停在今天)。
  // 2026-11-25 前只換月:停靠點只有「舊值掉出格陣」才回落今天,舊值若仍畫在今天那個月的格陣裡(含溢出日),按了「今天」停靠點還在舊日子。
  const handleToday = () => {
    setRefDate(new Date(resolvedToday))
    // 今天被藏(隱藏週末)時停在同一週下一個看得見的日子、沒有就前一個,同 Tab 進來的規則(shownDayNearToday)
    setFocusedDateState(shownDayNearToday(startOfDay(resolvedToday), isShown, resolvedWeekStartsOn))
    // 週 / 日的停靠點由 TimeGridView 自己記;換一個號碼 = 回到預設(今天那一欄的 scrollTime 那一格)
    setTodayNonce((n) => n + 1)
  }
  // ‹ ›(calendar-views.spec.md「工具列」‹ ›,D3):月 ±1 個月、週 ±1 週、日 ±1 天、議程 ±agendaDays 天
  const stepPeriod = (direction: 1 | -1) => {
    const add = { month: addMonths, week: addWeeks, day: addDays, year: addYears, agenda: addDays }[view]
    setRefDate(add(refDate, view === 'agenda' ? direction * agendaDays : direction))
  }
  const handlePrev = () => stepPeriod(-1)
  const handleNext = () => stepPeriod(1)
  const [todayNonce, setTodayNonce] = React.useState(0)
  // ‹ › 與導覽區的讀屏名稱:月檢視照舊用個別參數,週 / 日 / 議程用 labels(calendar-views.spec.md「API」labels 那條)
  const viewName = { month: labels.viewMonth, week: labels.viewWeek, day: labels.viewDay, year: labels.viewYear, agenda: labels.viewAgenda }
  const navName = view === 'month' ? navAriaLabel : labels.viewNav(viewName[view])
  const [prevName, nextName] = {
    month: [prevAriaLabel, nextAriaLabel],
    week: [labels.weekPrev, labels.weekNext],
    day: [labels.dayPrev, labels.dayNext],
    year: [labels.yearPrev, labels.yearNext],
    agenda: [labels.agendaPrev(agendaDays), labels.agendaNext(agendaDays)],
  }[view]
  // 工具列窄寬(calendar.spec.md「工具列」窄寬那條;action-bar.spec.md 第七節,2026-12-04 D14 / BL-183 延伸):工具列容器 = 收合 hook 的容器。
  // 標題不註冊(列裡唯一可壓縮,hook 以下限計);檢視切換 priority 預設 0 + menuFallback(第一階換成下拉鈕、永遠不進「…」);
  // 「新事件」= 主按鈕:priority 預設 1、不給 iconOnlyFallback(保留字),收進末端「…」;產品包了 CalendarToolbarItem 的項目照它給的 priority 一起排
  //(2026-12-05 第 12 項;零件的 priority prop,數字越大越晚收)。今天 ‹ › 與沒包的產品按鈕不註冊(不收)。註冊與末端「…」的接線住 ./calendar-toolbar-context.ts。
  const toolbarCollapse = useCalendarToolbarCollapse()
  // 工具列的鍵盤(2026-12-19 BL-633;keyboard-model-canonical.md「工具列:整條一站 + ← →」):整條一個 Tab 停點、← → / Home / End 換控件,
  // 檢視切換的分段每一項也是控件(↑ ↓ 在組裡繞;W3C APG Toolbar 範例的 radio group,https://www.w3.org/WAI/ARIA/apg/patterns/toolbar/examples/toolbar/)。判定與執行只有一份 = lib/roving-list-keyboard.ts,同 Toolbar。
  const toolbarKeyboard = useToolbarKeyboard<HTMLDivElement>()
  const toolbarKeyboardRef = toolbarKeyboard.ref
  const toolbarContainerRef = toolbarCollapse.containerRef
  const setToolbarRoot = React.useCallback((el: HTMLDivElement | null) => {
    ;(toolbarContainerRef as React.MutableRefObject<HTMLDivElement | null>).current = el
    toolbarKeyboardRef(el)
  }, [toolbarContainerRef, toolbarKeyboardRef])
  // 工具列零件讀的那一份(./calendar-toolbar.tsx;預設排法與產品自己組的 `toolbar` 讀同一份)
  const toolbarContext: CalendarToolbarContextValue = {
    navName,
    prevName,
    nextName,
    onPrev: handlePrev,
    onNext: handleNext,
    onToday: handleToday,
    todayLabel,
    createLabel,
    // 「新事件」:型別層保證沒明示 hideCreate 時 onCreateEvent 一定在(CalendarCreateProps 二擇一)
    create: hideCreate ? 'hidden' : { onClick: onCreateEvent as NonNullable<typeof onCreateEvent> },
    title: periodTitle,
    titleAs: TitleTag,
    view,
    viewOptions,
    viewNames: viewName,
    viewSwitchName: labels.viewSwitch,
    onViewChange: setView,
    ...toolbarCollapse.value,
    viewSwitchAsMenu: toolbarCollapse.viewSwitchAsMenu,
    viewSwitchMenuName: labels.viewSwitchMenu(viewName[view]),
    titleMinWidth,
    moreLabel: labels.toolbarMore,
    moreAppliedLabel: labels.toolbarMoreApplied,
  }
  // 點了關掉開著的清單、切到那個檢視、那一天;沒開那個檢視(或停用,BL-096)= null,畫面上就不是按鈕
  const goTo = (to: CalendarView) => (enabledViews.includes(to) ? (date: Date) => { setMoreListDay(null); setRefDate(startOfDay(date)); setView(to) } : null)
  // 週檢視星期列的日期鈕、年檢視清單標題列的日曆圖示與點兩下日期(D19)
  const goToDay = view === 'week' || view === 'year' ? goTo('day') : null
  // 月檢視的週數鈕(weeksInteractive 才有):切到那一週(date = 那一週第一個看得見的日子)
  const goToWeek = weeksInteractive ? goTo('week') : null
  // 年檢視的月份名稱
  const goToMonth = goTo('month')
  // 現在時間線的時刻(calendar-views.spec.md「現在時間線」):釘了 today 就用它(範例與閘可重現),否則每分鐘重取
  const [clockMs, setClockMs] = React.useState(() => Date.now())
  const timeView = view === 'week' || view === 'day'
  // 切進週 / 日先取一次:月 / 議程檢視不計時,clockMs 還停在上次的時刻;layout effect = 畫上去之前就換好,線不會先畫在舊位置
  useLayoutEffect(() => {
    if (todayProp || !timeView) return
    setClockMs(Date.now())
    const id = setInterval(() => setClockMs(Date.now()), 60 * 1000)
    return () => clearInterval(id)
  }, [todayProp, timeView])
  const nowMs = todayProp ? todayProp.getTime() : clockMs
  // 事件的時間區間字(週 / 日方塊第二行、議程、讀屏名稱)
  const timeRangeText = React.useMemo(() => timeRangeTextOf(eventFormatters.time), [eventFormatters.time])
  // 週 / 日的方塊只寫時刻(calendar-views.spec.md「過夜事件」)
  const timeOnlyRangeText = React.useMemo(() => timeOnlyRangeTextOf(eventFormatters.time, timeRangeText), [eventFormatters.time, timeRangeText])
  // 議程一列的讀屏名稱(calendar-views.spec.md「議程」事件列):標題 + 完整起訖 + 第幾天、地點;起訖不在同一天的有時段事件,兩端寫日期時刻
  // (與詳情開始 / 結束兩欄同一份寫法與語系:eventDateFormat 有傳就一起換,calendar.spec.md「事件詳情浮層」開始 / 結束兩欄)
  const hasDetailDateFormat = detailDateFormat !== undefined
  const agendaDateTime = React.useMemo(
    () => new Intl.DateTimeFormat(detailLocale, hasDetailDateFormat ? dateSegmentSlotOptions(detailReadFormat.timed) : detailReadFormat.timed),
    [detailLocale, detailReadFormat, hasDetailDateFormat],
  )
  // 第二行只寫這一天要知道的(calendar-views.spec.md「議程」事件列):跨日的寫「第幾天」、滿 24 小時的有時段事件第一天「… 起」最後一天「至 …」、
  // 中間的日子「全天」;完整起訖在讀屏名稱裡。
  const agendaTimeText = React.useMemo(
    () => agendaTimeTextOf(locale, eventFormatters.time, JSON.parse(eventTimeFormatKey) as Intl.DateTimeFormatOptions, timeRangeText),
    [locale, eventFormatters.time, eventTimeFormatKey, timeRangeText],
  )
  /** 有時段事件的完整起訖(議程、週 / 日方塊與「+N」清單的讀屏名稱同一份):同一天只寫時刻,不在同一天的兩端寫日期時刻 */
  const fullRangeText = (entry: CalendarLayoutPiece<CalendarEvent>['entry']) => (entry.kind === 'timed' && isSameDay(entry.start, entry.end)
    ? timeRangeText(entry.start, entry.end)
    : formatRangeText(agendaDateTime, entry.start, entry.end, detailDateFormat))
  const agendaRowText = (entry: CalendarLayoutPiece<CalendarEvent>['entry'], day: Date) => {
    const { allDay } = entry // kind 'timed' 一定不是全天(calendar-layout.ts classifyEvent)
    const range = allDay ? dayRangeText(eventFormatters.date, entry) : fullRangeText(entry)
    const { dayCount } = entry
    const nth = differenceInCalendarDays(day, entry.firstDay) + 1
    const time = allDay ? labels.allDay
      : entry.kind === 'timed' ? agendaTimeText(entry.start, entry.end)
      : dayCount === 1 ? range
      : nth === 1 ? labels.agendaFrom(eventFormatters.time.format(entry.start))
      : nth === dayCount ? labels.agendaUntil(eventFormatters.time.format(entry.end))
      : labels.allDay
    const rest = [dayCount > 1 && labels.agendaDayOf(nth, dayCount), entry.event.location?.trim()].filter(Boolean).join(' · ')
    return { time: null, meta: { time, rest }, nameOf: (title: string) => [labels.event(title, range, allDay), rest].filter(Boolean).join(' · ') }
  }
  /** 各檢視共用的參數 */
  const viewProps = {
    events: normalizedEvents,
    eventText,
    gridRef, framed, loading, labels, locale, formatters, moreLabel, moreListMaxHeight, detailOpenIn,
    moreListKey: moreListDay, onMoreListKeyChange: setMoreListDay,
    look: { eventColorOf, barOf, eventModeOf, renderEventTile },
  }

  return (
    <div
      ref={ref}
      // 根節點 = 工具列 + 格子區兩塊(calendar.spec.md「外殼」,2026-11-27 user「表格是只畫在表格上，行事曆是把工具列也整個包起來」→ 照表格改):
      // 根節點不畫框、不畫底(工具列坐在容器上,同 DataTable 工具列在表格框外);工具列 → 格子區 = tight(layoutSpace.spec.md 規則 3
      // 「toolbar → table」tight;user 11-27 P12「目前工具列到表格 tight的距離我覺得很合理」)。不 overflow-hidden:工具列左右貼著根節點邊,
      // 裁掉會把頭尾兩顆鈕的焦點框裁掉(捲動與裁切由格子區自己做)。
      className={cn('flex flex-col w-full h-full gap-[var(--layout-space-tight)]', className)}
      {...props}
      // 換了檢視,滑鼠沒動:連點多出來的那一下按在新畫面上,第一下不在這塊格子區裡 → 不算。浮層裡的按鈕不歸這裡管
      onClickCapture={(e) => { props.onClickCapture?.(e); const grid = gridRef.current; if (grid?.contains(e.target as Node) && isStrayRepeat(e.nativeEvent, grid)) e.stopPropagation() }}
      onFocusCapture={(e) => { props.onFocusCapture?.(e); focusKeep.onFocusCapture(e) }}
      onBlurCapture={(e) => { props.onBlurCapture?.(e); focusKeep.onBlurCapture(e) }}
      // 幾何常數設成元件內變數(--calendar-*,全部住 calendar-geometry.ts CALENDAR_GEOMETRY_STYLE)。
      // consumer 傳的 style 照併進來;這些名字只有 Calendar 自己讀(元件內變數,不是 token)。
      style={{ ...CALENDAR_GEOMETRY_STYLE, ...style }}
    >
      {/* 工具列(calendar.spec.md「工具列」):在格子區的框外、一列 sm 控件(高 = sm 控件高,不另加上下內距)—— 與 DataTable 表格上方的工具列同一種
          (layoutSpace.spec.md「標題塊」預設尺寸「表格上方的搜尋列 / 工具列 sm」);2026-11-27 前是框裡的 ChromeHeader(固定高 48 / 56 + 底線)。
          左右內距:預設 0 → 第一顆鈕左緣 = 格子區左緣、「新事件」右緣 = 格子區右緣(同表格工具列對齊表格兩緣);貼邊擺法(flush)時格子區貼齊容器邊、
          容器不給內距,工具列自己帶 loose,字對齊內容左右邊距(一段距離只有一個主人:容器 0、工具列 loose)。
          排法:左 =〔今天〕〔‹〕〔›〕+ 標題,右 =〔+ 新事件〕(action-bar.spec.md「對齊方向的決定」標題在左、按鈕靠右;「全局排序」primary 在業務層最右)。
          子項間距 gap-2(8)= 原本 ChromeHeader 子項的 gap-2(utility-registry canonical_micro_geometry;calendar-geometry-invariant 只在帶 data-calendar-toolbar
          的工具列與 <nav> 上放行,所以 className 寫成一個字串、貼邊的內距用 data-flush 開,不經 cn)。
          元素用 div、不用 <header>:它不是 chrome 標頭了(header-canonical.spec.md B 家族已拿掉 Calendar 工具列),與 DataTable 上方的工具列同一種;
          <header> 會被版面閘當成 chrome 標頭、把下一塊(格子區)當成要給內距的容器(layout-body-edges (c))。 */}
      {/* 窄寬(2026-12-04):這個容器也是工具列收合 hook 的容器(寬由 Calendar 根節點給、不由內容決定);能收的都收了仍放不下 → data-overflowing
          (hook 的 overflowsAfterCollapse;再窄怎麼辦由產品定,action-bar.spec.md 七「空間連下限都放不下」C30)。末端「…」一律接在內容後面,只有收了東西才看得見。 */}
      <div
        ref={setToolbarRoot}
        role={toolbarKeyboard.role}
        aria-label={labels.toolbar}
        onKeyDownCapture={toolbarKeyboard.onKeyDownCapture}
        onFocusCapture={toolbarKeyboard.onFocusCapture}
        data-calendar-toolbar=""
        data-flush={flush || undefined}
        data-overflowing={toolbarCollapse.overflowsAfterCollapse || undefined}
        className="flex items-center gap-2 shrink-0 min-w-0 data-[flush]:px-[var(--layout-space-loose)]"
      >
        {/* 工具列的內容(BL-137,2026-12-01;calendar.spec.md「工具列」):產品傳 `toolbar` 就用產品組的,不傳 = 預設排法
            (本檔 CalendarDefaultToolbarContent = 拆零件前的長相、同一份 DOM:左〔今天〕〔‹〕〔›〕+ 標題,右〔檢視切換〕〔+ 新事件〕;
            action-bar.spec.md「對齊方向的決定」標題在左、按鈕靠右,「全局排序」primary 在業務層最右)。零件(nav landmark、‹ › 今天、標題、檢視切換、新事件)
            讀的期間、檢視與字串都由這裡算好放進 context,零件不另讀 I18nProvider。
            預設排法的「新事件」只在頁面明示 `hideCreate` 時不畫 —— 看明示的旗標,不看回呼有沒有傳(M23(f);2026-09-29 前寫成 `{onCreateEvent && …}`,
            唯讀月曆就沒這顆鈕 —— 已撤回,user 2026-09-29 原話見 CalendarCreateProps.onCreateEvent;hideCreate = user 2026-11-29 選「乙」,決策總帳 U1)。 */}
        <CalendarToolbarProvider value={toolbarContext}>
          {/* 檢視切換的分段改當工具列的控件(ToolbarRadiosContext;同 Toolbar) */}
          <ToolbarRadiosContext.Provider value={toolbarKeyboard.role}>
            {toolbar ?? <CalendarDefaultToolbarContent />}
            {/* 末端「…」只有一顆(action-bar.spec.md 第六節「末端溢出」):產品放了 CalendarOverflowMenu 就用它,沒放才由這裡接上
                (只有收了東西才出現;預設排法與沒放的產品工具列同一顆)。2026-12-05 前這裡一律接上,產品另有自己的「…」時窄寬會出現兩顆(BL-244) */}
            {!toolbarCollapse.productOverflow && <CalendarToolbarOverflowMenu owner="fallback" />}
          </ToolbarRadiosContext.Provider>
        </CalendarToolbarProvider>
      </div>

      {/* 格子區 = 月格陣(role="grid")= 星期列(第一個 row,不捲)+ 週列(在 ScrollArea 裡捲)。
          外框只圍這一塊(calendar.spec.md「外殼」;看起來跟 DataTable 外框一樣);
          框跟著貼邊走:不貼邊一定有框、貼邊(flush)框與圓角一起拿掉,格線保留。邊緣標記 data-layout-region="bounded" 跟著框走(layoutSpace.spec.md 規則 4「元件根部宣告自己的邊緣」——
          有完整外框的是這一塊;根節點沒有標記、容器自判穿得過去,layoutSpace.css 容器自判穿過沒有標記的包層,層數上限住產生器 scripts/gates/static/gen-layout-space-edge-selectors.mjs):放進 DialogBody / SheetBody 這類
          會自己給上下內距的容器且是最後一塊時,容器底自動 = loose。貼邊沒有外框 → 標 unbounded(沒有框的 region、格子自帶內距:容器底自動 = 0,
          = 貼邊「左右下都是邊距0」;layoutSpace.spec.md 總原則 ③ 第 6 條「自帶上下內距的清單」= unbounded,region 沒有視覺邊界【AI 推導 2026-11-29】)。
          星期列 2026-11-25 前在格陣外、沒有任何角色(稽核 D14);依 calendar.spec.md「A11y 預設」它是格陣的第一個 row、每格 columnheader。
          sticky 表頭不採用:星期列不畫底色(2026-11-29 起【WEEKDAY-HEAD-PLAIN(定)】;之前的灰底 --muted 也是半透明,semantic.css),
          捲過去的內容會從字底下透出來 —— 所以星期列放在捲動區外。
          ARIA 的 grid > row 之間夾著 ScrollArea 的三層 div(Radix Root / Viewport / 內層):都沒有角色、沒有 aria 屬性、不可聚焦
          → 讀屏與 axe 都穿透它們(viewportTabIndex={null}:格陣是 composite,捲動包層不得多一個 Tab 停靠點,scroll-area.tsx 註解)。
          週 / 日 / 議程(calendar-views.spec.md)用同一個外框寫法、同一個 gridRef(詳情浮層找事件新位置的方塊、焦點歸還都從這裡找),見 TimeGridView / AgendaView。
          月格陣的 JSX 住 ./calendar-month-grid.tsx(BL-018 拆檔),狀態與接線留在這裡。 */}
      {view === 'month' ? (
        <CalendarMonthGrid
          {...viewProps}
          weeksGridRef={weeksGridRef}
          monthTitle={monthTitle}
          onGridKeyDown={handleGridKeyDown}
          onGridPointerDown={handleGridPointerDown}
          gridTemplateColumns={gridTemplateColumns}
          weekNumbers={weekNumbers}
          weekdays={weekdays}
          narrow={narrow}
          showsMonth={showsMonth}
          weeks={weeks}
          weekCount={weekCount}
          monthLayout={monthLayout}
          refDate={refDate}
          today={resolvedToday}
          dayLabel={dayLabel}
          focusedDate={focusedDate}
          onDayFocus={setFocusedDateState}
          focusedWeek={focusedWeek}
          onWeekFocus={setFocusedWeekState}
          onGoToWeek={goToWeek}
          onDateClick={datesInteractive ? onDateClick : null}
          dayStopOf={dayStopOf}
          dayStopByIso={dayStopByIso}
          eventText={eventText}
          columnWidth={columnWidth}
          normalizedEvents={normalizedEvents}
        />
      ) : view === 'year' ? (
        <YearView
          {...viewProps}
          referenceDate={refDate}
          title={periodTitle}
          today={resolvedToday}
          weekStartsOn={resolvedWeekStartsOn}
          onGoToMonth={goToMonth}
          onGoToDay={goToDay}
          focusResetKey={todayNonce}
        />
      ) : view === 'agenda' ? (
        <AgendaView
          {...viewProps}
          days={periodDays}
          listName={labels.agenda(periodTitle)}
          todayMs={todayDayMs}
          rowText={agendaRowText}
        />
      ) : (
        <TimeGridView
          {...viewProps}
          entrySlotRef={entrySlotRef}
          view={view}
          days={periodDays}
          todayMs={todayDayMs}
          nowMs={nowMs}
          events={normalizedEvents}
          gridName={view === 'week' ? labels.weekGrid(periodTitle) : labels.dayGrid(periodTitle)}
          onDateActivate={datesInteractive ? (date, allDay) => onDateClick(date, { allDay }) : null}
          onGoToDay={goToDay}
          onNavigate={(date) => setRefDate(startOfDay(date))}
          isShown={view === 'week' ? isShown : alwaysShown}
          focusResetKey={todayNonce}
          scrollTime={scrollTime}
          eventTimeFormat={JSON.parse(eventTimeFormatKey) as Intl.DateTimeFormatOptions}
          timeFormat={eventFormatters.time}
          timeRangeText={timeOnlyRangeText}
          fullRangeText={fullRangeText}
          barText={eventText}
        />
      )}

      {/* 事件詳情浮層(只在 eventDetail 時;放在格陣外 —— 浮層裡的按鍵與點擊經 React 元件樹冒泡時不經過格陣的鍵盤 / 指標處理) */}
      {eventDetail && (
        <CalendarEventDetailPopover
          entry={detailEntry}
          anchor={detailTarget?.anchor ?? null}
          detail={{ ...eventDetail, isEditable: detailEditable }}
          labels={labels}
          locale={detailLocale}
          // 日期段換了語系時,編輯中日曆面的週起始日仍跟格陣同一個(eventDateFormat 只管寫法);沒換時照舊由 DatePicker 從語系推 —— 與 2026-11-29 前相同【AI 推導】
          weekStartsOn={eventDateFormat?.locale ? resolvedWeekStartsOn : undefined}
          readFormat={detailReadFormat}
          dateFormat={detailDateFormat}
          onClose={closeDetail}
          isSwitchPress={isSwitchPress}
          onCloseAutoFocus={handleDetailCloseAutoFocus}
          onChange={handleDetailChange}
          onToggleAllDay={handleToggleAllDay}
        />
      )}
    </div>
  )
})
Calendar.displayName = "Calendar"
// 畫格線的兩支內部元件。沒有匯出,產品放不出來,所以 Dev Mode 看到它們就確定格線是行事曆自己畫的
//(讀的人:packages/storybook-config/addons/ds-devmode/utils/component.ts `partsOf`;畫面與行為不看它)。
Object.assign(Calendar, { [Symbol.for('@qijenchen/design-system/parts')]: [CalendarMonthGrid, TimeGridView] })

// Story auto-compile metadata — Phase 1 mechanical migration(2026-04-24)
// Phase 2 fill needed: purpose descriptions + when rationale + world-class refs
export const calendarMeta = {
  component: 'Calendar',
  family: null, // non-family composite / overlay / layout
  variants: {

  },
  sizes: {

  },
  // 'active' 移除 — 日期格按壓視覺屬 DateGrid(其 meta 已 −active);nav 按壓屬內嵌 Button(2026-07-07 詞彙統一 DS-wide 按壓訊號盤點:檔內 0 active: utility / 0 *-active token)。
  // 沒有 disabled:Calendar 沒有停用參數(calendar.spec.md「API(第一段)」沒有 disabled;日期格唯讀用 readOnlyDates,事件唯讀用 readOnly)
  states: ['default', 'hover', 'focus-visible'],
  tokens: {
    // 2026-11-29 起星期列不畫底色【WEEKDAY-HEAD-PLAIN(定)】,bg-muted 不再是本元件的 token
    bg: ['bg-neutral-hover', 'bg-info', 'bg-surface'],
    fg: ['text-fg-muted', 'text-foreground', 'text-fg-secondary', 'text-on-emphasis'],
    ring: ['focus-ring-inset', '--ring'],
  },
} as const

export { Calendar }
