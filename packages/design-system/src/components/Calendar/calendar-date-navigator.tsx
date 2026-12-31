/**
 * Calendar 的導覽小月曆(BL-182,0.1.0-beta.160;規則 calendar-parts.spec.md「導覽小月曆」)
 *
 * 行事曆頁側欄的小月曆:點某一天 → 主行事曆換到含那天的期間(檢視種類不變);‹ › 只翻小月曆自己。
 * 只選中一天 = 主行事曆的基準日 `referenceDate`(user 2026-12-02 Q1 選甲;不標整段期間);放哪由產品定(Q3:產品自己的左欄)。
 * 傳 `events` 時,有事件的日子在數字正上方加一顆點(user 2026-12-30 定,取代 2026-12-02 Q2「不用」;calendar-parts.spec.md「標記有事件的日子」)。
 * user 2026-12-02(逐字,governance/backlog/items.json BL-182 source):「mini calendar如何跟 date picker的選單 SSOT」—— 所以格子就是 DatePicker 選單裡那一張。
 *
 * ── 消費的 SSOT ──
 * - components: [DateGrid(格子長相 / 今天 / 選中 / 鄰月日子 / 鍵盤 / 讀屏 / 月份標題與星期列的語系,date-grid.spec.md;DatePicker 選單同一張;標記點的畫法 = 同一個元件的 marked-days.ts)]
 * - lib: [date-locale(DEFAULT_DATE_LOCALE);週起始日跟語系由 DateGrid 推]
 * - calendar-layout.ts normalizeEvents / eventsWithVisibleSources / countEventsOnDay:哪些事件算哪幾天、藏起來的來源不算,跟 `<Calendar>` 同一份
 * - 讀屏的字:calendar-props.tsx `labels.day`(I18nProvider `calendar.day`),月檢視日期格念的同一句
 * - 再點已選的那天:react-day-picker 單選送 undefined,改用第二個參數 triggerDate。照樣交出去:這是「前往那天」,不是選值(選值的 DatePicker 重選同一天不通知)
 * - 不另寫格子、字串、間距或顏色:全部是 DateGrid 的;本零件只管「顯示哪個月」「點了交給誰」與「哪幾天有事件」。
 *
 * 世界級:Google 日曆左上的小月曆「Use the small calendar in the top left corner to select a date.」
 * (https://support.google.com/calendar/answer/6110849?hl=en&co=GENIE.Platform%3DDesktop);
 * MUI X Scheduler MiniCalendar 點日 `store.goToDate`、只標主檢視的那一天、‹ › 只翻自己、主檢視換期間時跟著換
 * (https://github.com/mui/mui-x/blob/c491e013ab52c2341e723fb3ec97f31810ef09cb/packages/x-scheduler/src/event-calendar/mini-calendar/MiniCalendar.tsx);
 * Outlook 網頁版 folder pane 的 Date Navigator「Use the calendar in the folder pane on the left to go from one date to another.」
 * (https://support.microsoft.com/en-us/outlook/calendar-in-outlook-web-app)。
 */
import * as React from 'react'
import { DateGrid } from '@/design-system/components/DateGrid/date-grid'
import { markedDays } from '@/design-system/components/DateGrid/marked-days'
import { DEFAULT_DATE_LOCALE, type WeekStartsOn } from '@/design-system/lib/date-locale'
import { useI18n } from '@/design-system/lib/i18n/i18n-context'
import { cn } from '@/lib/utils'
import { countEventsOnDay, eventsWithVisibleSources, normalizeEvents } from './calendar-layout'
import { useCalendarLabels, type CalendarEvent } from './calendar-props'

export interface CalendarDateNavigatorProps {
  /** 主行事曆目前的基準日(就是傳給 `<Calendar referenceDate>` 的那一個);小月曆只選中這一天 */
  referenceDate: Date
  /** 點某一天(滑鼠或 Enter / 空白鍵):把它交給 `<Calendar referenceDate>` —— 主檢視換到含那天的期間、檢視種類不變。必填(M23(f)) */
  onReferenceDateChange: (date: Date) => void
  /** 語系(同 `<Calendar locale>`):月份標題、星期列與週起始日跟它。不傳 = DEFAULT_DATE_LOCALE(zh-TW) */
  locale?: string
  /** 週起始日(同 `<Calendar weekStartsOn>`);不傳 = 跟語系 */
  weekStartsOn?: WeekStartsOn
  /** 「今天」是哪天(同 `<Calendar today>`;測試與範例固定日期用) */
  today?: Date
  /**
   * 事件(就是傳給 `<Calendar events>` 的那一份):有事件的日子在數字上方加一顆點,讀屏也念得到有幾個。不傳 = 不標。
   * 小月曆翻得到主行事曆沒載入的月份;產品只載入目前期間的話,用 `onMonthChange` 補載。
   */
  events?: readonly CalendarEvent[]
  /** 哪些來源要顯示(同 `<Calendar eventSourceVisibility>`,傳同一份):藏起來的來源,它的事件不算 */
  eventSourceVisibility?: Readonly<Record<string, boolean>>
  /** 使用者把小月曆翻到別的月(‹ ›、或鍵盤移到鄰月)時通知,收到那個月的 1 號。`referenceDate` 換月而跟著翻的不通知 */
  onMonthChange?: (month: Date) => void
  /** 讀屏名稱;不傳 = I18nProvider `calendar.dateNavigator` → 預設「日期導覽」 */
  'aria-label'?: string
  className?: string
}

const monthKey = (d: Date) => d.getFullYear() * 12 + d.getMonth()
const startOfMonth = (d: Date) => new Date(d.getFullYear(), d.getMonth(), 1)

/**
 * 導覽小月曆:`DateGrid` `mode="single"`,選中的那天 = `referenceDate`。
 * 顯示的月是自己的狀態(‹ › 只翻小月曆);`referenceDate` 換到別的月時跟著換過去(主行事曆按了 ‹ › / 今天、或點了鄰月的日子)。
 */
export function CalendarDateNavigator({
  referenceDate, onReferenceDateChange, locale = DEFAULT_DATE_LOCALE, weekStartsOn, today,
  events, eventSourceVisibility, onMonthChange, 'aria-label': ariaLabel, className,
}: CalendarDateNavigatorProps) {
  const { t } = useI18n()
  const [month, setMonth] = React.useState(() => startOfMonth(referenceDate))
  // 基準日換月 → 顯示月跟著換(render 期間比對上一次的值,不用 effect:同一輪就畫對,不閃一格舊月)
  const [shownFor, setShownFor] = React.useState(() => monthKey(referenceDate))
  if (monthKey(referenceDate) !== shownFor) {
    setShownFor(monthKey(referenceDate))
    setMonth(startOfMonth(referenceDate))
  }
  const normalizedEvents = React.useMemo(
    () => events && normalizeEvents(eventsWithVisibleSources(events, eventSourceVisibility)),
    [events, eventSourceVisibility],
  )
  const labels = useCalendarLabels(undefined)
  return (
    <DateGrid
      mode="single"
      locale={locale}
      weekStartsOn={weekStartsOn}
      selected={referenceDate}
      month={month}
      onMonthChange={(shown) => {
        setMonth(shown)
        onMonthChange?.(shown)
      }}
      {...(normalizedEvents && markedDays((date, fullDate) => {
        const count = countEventsOnDay(normalizedEvents, date.getTime())
        return count ? labels.day(fullDate, count) : undefined
      }))}
      today={today}
      // 再點已選的那天 = 照樣交出去(lib 單選送 undefined,改用 triggerDate)
      onSelect={(selectedDate, triggerDate) => onReferenceDateChange(selectedDate ?? triggerDate)}
      aria-label={ariaLabel ?? t('calendar', 'dateNavigator', '日期導覽')} // i18n-allow: DS 預設
      // 左右內距 = loose:小月曆住在行事曆頁的左欄(不是掛在欄位上的浮層),與同一欄的來源清單列、分組標題同一條左右邊
      // (layoutSpace.spec.md 規則 1「任何內容左右 padding 最終 = loose」;寫法同 Command `gutter="surface"` 把列的 `--item-px` 換成 loose)。
      // 上下不動(DateGrid 上下讀 `--field-px`),年月列中線仍 = 工具列中線(calendar-parts.spec.md 頂部對齊)【AI 推導;user 2026-12-05 採納,出處見 calendar-parts.spec.md「導覽小月曆」放哪、多寬】
      className={cn('[--item-px:var(--layout-space-loose)]', className)}
    />
  )
}
CalendarDateNavigator.displayName = 'CalendarDateNavigator'
