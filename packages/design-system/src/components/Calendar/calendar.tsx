// @benchmark-unverified-blanket: file-level retraction per M22 (d) — claims herein not individually URL-cited; treat as unverified visual/usage rumor unless retrofit per-claim. Hook escape preserved.
// code-quality-allow: file-size — Calendar 本體一個函式約 940 行(格陣 roving tabindex、格內導覽、「+N」清單與詳情兩層浮層的焦點交接、ResizeObserver 列數互相讀同一組 state / ref),純搬移降不到 800;拆成 hooks 是重構、不在發版前做(2026-11-27 R8 稽核 E12,記追蹤)。已拆出的:版面 calendar-layout.ts、幾何 calendar-geometry.ts、清單 calendar-more-list.tsx、詳情 calendar-event-detail.tsx。
import * as React from 'react'
import { escapeLayerProps, isEscapeForControl } from '@/design-system/lib/overlay-escape'
import {
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  format,
  isSameMonth,
  isSameDay,
  addDays,
  addMonths,
  subMonths,
  startOfDay,
  getWeek,
  isSameWeek,
  addWeeks,
} from 'date-fns'
import { cn } from '@/lib/utils'
import { CAT_EVENT, CAT_EVENT_OPEN, CAT_SUBTLE, CAT_ACCENT, CAT_EVENT_NEUTRAL, type CategoricalColor } from '@/design-system/tokens/categorical-color'
// 工具列的零件(Button / SegmentedControl / TruncatedText 的用法)住 ./calendar-toolbar.tsx(BL-137)
import {
  CalendarToolbarProvider,
  resolveCalendarViewOptions,
  useCalendarToolbar,
  type CalendarToolbarContextValue,
  type CalendarView,
  type CalendarViewOption,
} from './calendar-toolbar-context'
import {
  CalendarCreateButton,
  CalendarNavigation,
  CalendarNextButton,
  CalendarPrevButton,
  CalendarTitle,
  CalendarTodayButton,
  CalendarViewSwitch,
} from './calendar-toolbar'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/design-system/components/Tooltip/tooltip'
import { useTruncated } from '@/design-system/hooks/use-truncated'
import {
  DEFAULT_DATE_LOCALE,
  resolveFirstWeekMinDays,
  resolveWeekend,
  resolveWeekStartsOn,
  type WeekStartsOn,
} from '@/design-system/lib/date-locale'
import { ScrollArea } from '@/design-system/components/ScrollArea/scroll-area'
import { Skeleton } from '@/design-system/components/Skeleton/skeleton'
import {
  CALENDAR_ALL_DAY_MAX_ROWS,
  CALENDAR_DEFAULT_SCROLL_TIME,
  CALENDAR_GEOMETRY_STYLE,
  CALENDAR_NARROW_COLUMN_MAX_PX,
  CALENDAR_PX_PER_MINUTE,
  CALENDAR_SLOT_HEIGHT_PX,
  CALENDAR_SLOT_MINUTES,
  CALENDAR_SLOTS_PER_DAY,
  CALENDAR_TIME_EVENT_MIN_MINUTES,
  calendarMoreBlockWidth,
  calendarPieceWidth,
  calendarRowsThatFit,
  calendarTimeBlockBox,
} from './calendar-geometry'
import type { CalendarEventSource } from './calendar-event-source'
import {
  calendarEventColor,
  calendarEventIsReadOnly,
  calendarEventBar,
  calendarEventOpensDetail,
  calendarMonthRangeText,
  calendarPeriodTitle,
  eventsWithVisibleSources,
  detailRangeOf,
  layoutDay,
  layoutMonth,
  layoutTimeDay,
  normalizeEvents,
  parseEventDate,
  toggleAllDayPatch,
  type CalendarEventSegment,
  type CalendarLayoutPiece,
  type CalendarRememberedTimes,
  type NormalizedCalendarEvent,
} from './calendar-layout'
import { CalendarMoreList } from './calendar-more-list'
import {
  CalendarEventDetailPopover,
  createDetailAnchor,
  type CalendarDetailAnchor,
  type CalendarEventDetail,
  type CalendarEventDetailEntry,
  type CalendarEventDetailLabels,
  type CalendarEventPatch,
} from './calendar-event-detail'
// 詳情時間欄的日期段 = DatePicker 的預設日期寫法(兩位數月日);月格時間的預設 = DS 日期元件共用的時間寫法(12 / 24 跟語系)——
// 同一份常數,不在 Calendar 另寫一份(DATE-TIME(定)2026-11-26;calendar.spec.md「資料語意」時間顯示、「事件詳情浮層」時間欄)
import { DATE_RANGE_DEFAULT_DATE_OPTIONS, DEFAULT_TIME_FORMAT_OPTIONS, dateSegmentSlotOptions, formatRangeWithDateSegment, formatWithDateSegment } from '@/design-system/components/DatePicker/range-format'
import type { DateFormatOptions } from '@/design-system/components/DatePicker/date-picker'
import { returnFocusToOpener } from '@/design-system/lib/overlay-focus-return'
import { pressLandedInDom, pressLandedOnInner } from '@/design-system/lib/pointer-press'
import { layoutBorderBox } from '@/design-system/lib/layout-box'
import { resolveI18nLabels, useI18n, type I18nHookResult } from '@/design-system/lib/i18n/i18n-context'

/**
 * Calendar — 月事件檢視 canvas
 *
 * 定位:看事件的 page-level canvas,對齊 Notion Calendar / Google Calendar。
 * 完整 spec 見 `calendar.spec.md`。
 *
 * ── Layout Family ──
 * 非 4-Family,屬 page-composite(多區塊 Toolbar + Grid + EventTile)。
 *
 * ── 消費的 SSOT ──
 * - components: [Button, SegmentedControl(檢視切換 sm,segmented-control.spec.md:47 / :57), ScrollArea(格陣捲動區), Tooltip, Tag(列高,經 calendar-geometry.ts), Skeleton(載入中每格一條,skeleton.spec.md:64、:86-87),
 *   Popover(「+N」清單浮層,經 ./calendar-more-list.tsx;展開型 coverAnchor)]
 * - patterns: [action-bar(工具列排法:標題在左、按鈕靠右;action-bar.spec.md:109 / :121), element-anatomy/truncated-text]
 *   (工具列在格子區的框外、一列 sm 控件,同 DataTable 表格上方的工具列 —— layoutSpace.spec.md「標題塊」預設尺寸「表格上方的搜尋列 / 工具列 sm」;
 *   2026-11-27 前是框裡的 ChromeHeader 固定高 48 / 56,calendar.spec.md「外殼」)
 * - tokens: [--layout-space-tight(工具列 → 格子區)/ --layout-space-loose(貼邊擺法時工具列左右內距), --tag-height-md(h-tag-md / min-w-tag-md), --divider, --info, --neutral-hover,
 *   --fg-secondary / --foreground(有時段事件的時間 / 標題【TIMECOLOR(定)】;星期列的字 = --fg-secondary、不畫底色【WEEKDAY-HEAD-PLAIN(定)】), --calendar-accent-w / --calendar-accent-inset(色條寬 2、離方塊左 / 上 / 下 2,calendar-geometry.ts【BAR-2PX(定)】), --radius-sm(色條圓頭,radius.css 短邊 ≤ 10px),
 *   categorical-color.ts(長條 CAT_EVENT / 唯讀 CAT_SUBTLE / 色條 CAT_ACCENT;neutral CAT_EVENT_NEUTRAL)]
 * - 幾何常數: ./calendar-geometry.ts(格內所有空隙、文字內距、色條寬、格最小高、週數欄寬、窄寬度門檻、每格列數 k 的算式、跨日長條的寬;元件內變數 --calendar-*)
 * - 時間字: Intl.DateTimeFormat(locale, eventTimeFormat ?? DatePicker/range-format.ts DEFAULT_TIME_FORMAT_OPTIONS = { hour: 'numeric', minute: '2-digit' })
 *   (12 / 24 跟語系,DATE-TIME(定)2026-11-26;calendar.spec.md「資料語意」時間顯示;zh-TW「上午10:00」)
 * - 事件版面: ./calendar-layout.ts(資料語意、長條判定、車道、切段、「+N」計數、格內排序、「+N」清單的一天 layoutDay、CalendarEventSegment 的唯一實作;本檔不另算)
 * - 「+N」與當天清單: ./calendar-more-list.tsx(@internal;按鈕、浮層外殼、半列上限);清單的列與格內同一個元件(MonthEventPiece,只換宿主)
 * - 事件詳情浮層: ./calendar-event-detail.tsx(@internal;Popover + PopoverTitle 標題列 + 垂直排 Field / InlineEdit / Switch / DatePicker.Range / Select);
 *   本檔只管錨在哪(被點的那一段;從清單開時左右取清單外框)—— 開向由詳情浮層照 DS 子選單擺法定(先開右、放不下翻左,popover.spec.md「禁止事項」用法 (2));
 *   從當下 events 依 id 取最新那一筆、全天切換的記憶、焦點歸還(lib/overlay-focus-return.ts returnFocusToOpener);
 *   時間欄平常與編輯中的寫法 = DatePicker 的預設日期段(DatePicker/range-format.ts DATE_RANGE_DEFAULT_DATE_OPTIONS,兩位數月日)+ 月格同一份 eventTimeFormat;
 *   日期段可由 eventDateFormat(型別 = DatePicker 的 DateFormatOptions:formatOptions + locale + 日期段寫法函式 format)整段換掉,議程滿 24 小時的有時段事件共用同一份;
 *   詳情開著時那一段維持滑過色 = categorical-color.ts CAT_EVENT_OPEN / CAT_EVENT_NEUTRAL.open / --neutral-hover
 * - spec refs: calendar.spec.md「工具列」「Cell 規則」(隱藏週末 / 週數欄)「間距」「焦點框」「狀態與邊界案例」(載入中)「窄寬度」「A11y 預設」;
 *   header-canonical.spec.md:26 / :68 / :73;tag.spec.md「尺寸」;focus-canonical.md「問題二」;
 *   lib/date-locale.ts(週起始日 resolveWeekStartsOn、週末 resolveWeekend、第一週天數 resolveFirstWeekMinDays);週數 = date-fns getWeek
 * - 讀屏字串: `labels`(CalendarLabels,下方「讀屏字串」段;寫法同 BulkActionBar / AgentDecisionCard 的 `labels`);
 *   日期停靠點名稱 = Intl `dateStyle: 'full'` + 筆數(calendar.spec.md「A11y 預設」),今天加 aria-current="date" 與前綴(同 DateGrid「今天,」)
 * - 滑過與命中: color.spec.md「Hover 換色配對總則」(事件列 / 長條 /「+N」自己的滑過)、hit-area-canonical.md「一、可以操作的東西」
 *   第 1 條(滑過有樣式變化的位置,按下去必須觸發它)、第 2 條(點得到的地方不一定要有樣式變化)、第 3 條(點得到 → 手形游標)、
 *   motion.spec.md「hover 回饋不做過渡」;日期格滑過不變色、只有手形游標(calendar.spec.md「Cell 規則」滑過條【CELL-HOVER(定)】)
 * - 格內鍵盤: keyboard-model-canonical.md「焦點放在格上還是格裡的控件上,以及進格用什麼鍵」Calendar 列、「焦點所在的控件自己那一層也算一層」(lib/overlay-escape.ts)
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

// ── Types ──────────────────────────────────────────────────────────────────

export interface CalendarEvent {
  id: string
  title: string
  /**
   * 開始:"YYYY-MM-DD"(只有日期 = 那一天)、"YYYY-MM-DDTHH:mm"(不帶 offset = 本地時間)、帶 offset / `Z` 的絕對時間,或 Date
   *(calendar.spec.md「資料語意」;解析的唯一實作 calendar-layout.ts `parseEventDate`)。
   */
  start: string | Date
  /**
   * 結束,**一律不含**(同 iCalendar DTEND,calendar.spec.md「資料語意」):7/20–7/22 三天的全天事件寫 start '2026-07-20'、end '2026-07-23';
   * 10:00–11:00 寫 end '…T11:00'。2026-11-25 前全天事件的 end 是「含」(寫 '2026-07-22'),舊資料要加一天;
   * 全天事件 end 與 start 相同時開發期警告、當成零長度畫在開始那天。
   */
  end: string | Date
  /** 全天。沒寫時兩端都是只有日期的字串("YYYY-MM-DD")才當全天;Date 物件不推斷,要全天就明寫 `true`。 */
  allDay?: boolean
  /**
   * 事件類別色:12 個類別色相(1:1 對 `--color-{hue}-*`)或 `'neutral'`(不屬於任何類別,例:全公司的假日)。**消費 categorical-color SSOT**,
   * 與 Tag / Avatar 共用同一組色相;neutral 的長條 / 色條在 `CAT_EVENT_NEUTRAL`(calendar.spec.md「事件的兩種長相」)。沒傳 → 所屬來源的顏色(`eventSourceId`)→ 都沒有才是 blue。
   * 2026-11-25 前只收 12 色相(`CategoricalHue`);在 `renderEventTile` 裡拿 `event.color` 去查 12 色相的表(例 `CAT_SUBTLE[event.color]`)的,
   * 要先處理 `'neutral'`。2026-06-04 修:原 `orange` 與 `red` 都誤接 deep-orange;改消費 SSOT 後 orange→`--color-orange-*`、red→`--color-red-*`
   *(品牌紅 hue 25),各自獨立。
   */
  color?: CategoricalColor
  /**
   * 只有這一筆唯讀(例:可點的團隊月曆裡的公司假日):不是按鈕、不亮、不進格內導覽,點了什麼都不發生(也不在這天新增)。
   * 整個月曆的事件都唯讀用 `readOnlyEvents`(calendar.spec.md「日期格與事件方塊:可點或唯讀」單筆事件那一列【AI 推導】)。
   */
  readOnly?: boolean
  /** 地點(詳情「地點」欄;calendar.spec.md「CalendarEvent」) */
  location?: string
  /** 說明(詳情「說明」欄,多行) */
  description?: string
  /** 類別(`eventDetail.categories` 裡某一個的 id;詳情「類別」欄,沒傳清單時不顯示)【COLORFIELD(定)】 */
  categoryId?: string
  /**
   * 這一筆從哪個來源來(`eventSources` 裡某一個的 id;BL-112,2026-12-01;calendar.spec.md「來源」)。來源給:沒指定 `color` 時的顏色、
   * 整個來源唯讀、顯示 / 隱藏(`eventSourceVisibility`)。沒寫 / 對不到 = 不屬於任何來源,照舊。類別(`categoryId`)與來源並存、不互相取代。
   * 依來源分流「點了開什麼」不另開 API:`shouldOpenDetail={(e) => e.eventSourceId !== 'tasks'}` + `onEventClick`(任務開產品自己的任務框)。
   * 命名:不叫 `sourceId` —— DS 拖曳回呼的 `sourceId` 是「被拖的那一項」(TreeView `onDragEnd`、DataTable 列拖曳),同字別義;
   * 照本元件的 `event*` 前綴與 FullCalendar `eventSources`(https://fullcalendar.io/docs/eventSources)。
   */
  eventSourceId?: string
  metadata?: Record<string, unknown>
}

export type { CalendarEventDetail, CalendarEventPatch, CalendarCategory } from './calendar-event-detail'

/**
 * `renderEventTile` 的第二個參數:這一段事件的延續資訊(五個欄位的定義見 calendar-layout.ts `CalendarEventSegment`)。
 * isStart / isEnd = 這一段含事件真正的第一 / 最後一天(為假 = 斷開端,直角);continuesBefore / continuesAfter = 事件延續到可見範圍之前 / 之後;
 * isSegmentRepeat = 不是畫面上第一段(第二段起標題重複)。
 */
export type { CalendarEventSegment }

// ── 日期格 / 事件方塊:可點或唯讀(2026-09-26,待辦總帳 L8 / C15;calendar.spec.md「日期格與事件方塊:可點或唯讀」)──
// 日期格二擇一、事件方塊三擇一,由型別層逼出來 —— 不拿「回調有沒有傳」當渲染閘(meta-patterns M23(f)):
//   可點(預設)= 必傳回調(日期格 `onDateClick`;事件方塊 `eventDetail` 內建詳情或 `onEventClick` 產品自己處理);長成可點的樣子(按鈕、滑過換色、手形游標、Enter / Space)。
//   唯讀      = 寫 `readOnlyDates` / `readOnlyEvents`、**不可以**傳回調;不是按鈕、滑過不變、游標不變。
// 先前(2026-09-25 批次)把兩個回調改成無條件必填,等於規定月曆一定可點,與「沒有新增功能的月曆格子不亮」相反(C15),已撤回。
// 命名:沿用 DS 既有的 `readOnly`(Rating `readOnly`「唯讀:…不響應 hover / click / 鍵盤」、Field 家族 readonly 模式),
// 加上作用對象 —— 日期格與事件方塊是兩個獨立的點擊目標,要能分開宣告(內容排程月曆:事件點得開、日子不能點來新增)。

/** 日期格(整格 + 日期數字)可點與否。不單獨匯出:consumer 一律用 CalendarProps(root barrel 只列 CalendarProps / CalendarEvent)。 */
type CalendarDateCellProps =
  | {
      /** 日期格唯讀:不可點、不亮、日期數字不是按鈕;鍵盤仍可在格陣內走動(焦點改停在格子本身)。 */
      readOnlyDates?: false
      /**
       * 點月 cell / 日期數字鈕回調(用於在這天新增)。日期格可點時**必填**:元件沒有內建的「新增」行為(spec「禁止事項」:不自動開表單)。
       * 第二個參數(2026-11-28 第二段加,只收一個參數的寫法照樣能用;calendar-views.spec.md「API」):月格與週 / 日的全天列 `{ allDay: true }`、
       * `date` = 那天 00:00;週 / 日時間格點空白 `{ allDay: false }`、`date` = 被點那一格(半小時)的開始時刻。同義先例 FullCalendar `dateClick`
       *(<https://fullcalendar.io/docs/dateClick>,資訊帶 `allDay`)。
       */
      onDateClick: (date: Date, details: { allDay: boolean }) => void
    }
  | {
      /** 日期格唯讀:不可點、不亮、日期數字不是按鈕;鍵盤仍可在格陣內走動(焦點改停在格子本身)。宣告了就不可以傳 `onDateClick`。 */
      readOnlyDates: true
      onDateClick?: never
    }

/**
 * 事件方塊三擇一(calendar.spec.md「日期格與事件方塊:可點或唯讀」;2026-11-26 由二擇一擴成三擇一):內建詳情 `eventDetail` / 產品自己開 `onEventClick` /
 * 唯讀 `readOnlyEvents`。同上,不單獨匯出;每一段事件的可點 / 唯讀由 Calendar 本體的 eventModeOf 依這一份(加上單筆 readOnly)決定,
 * 分支只看明示的欄位(M23(f))。2026-11-29 加第四種組合:內建詳情依事件分流 —— `shouldOpenDetail(event)` 回 false 的那幾筆改呼叫
 * `onEventClick`(這時 `onEventClick` 必填;去向的判斷只有 calendar-layout.ts `calendarEventOpensDetail` 一支)。
 * 分流的判斷放在自己的分支、不放進 `CalendarEventDetail`:用出口型別宣告的詳情設定(`const detail: CalendarEventDetail<CalendarEvent>`)照樣能單獨傳。
 */
type CalendarEventTileProps =
  | {
      /**
       * 點事件開內建詳情浮層(calendar.spec.md「事件詳情浮層」):閱讀為主、每一欄就地改,改了經 `onEventChange(event, patch)` 交回(必填)。
       * 詳情一律依 id 從當下的 `events` 取最新那一筆(元件不存事件)。
       */
      eventDetail: CalendarEventDetail<CalendarEvent>
      shouldOpenDetail?: never
      onEventClick?: never
      readOnlyEvents?: false
    }
  | {
      eventDetail: CalendarEventDetail<CalendarEvent>
      /**
       * 依事件分流:回 true 的那一筆點了開內建詳情,回 false 的點了呼叫 `onEventClick`(例:同一個月曆裡會議開內建詳情、任務開產品自己的任務對話框)。
       * 單筆 `readOnly` / `readOnlyEvents` 仍最優先(什麼都不開)。命名三重測試見 calendar.spec.md「日期格與事件方塊:可點或唯讀」事件方塊 `eventDetail` 那一列。
       */
      shouldOpenDetail: (event: CalendarEvent) => boolean
      /** `shouldOpenDetail` 回 false 的那幾筆點了呼叫這一支;參數同下方「產品自己開」那一種(`{ anchor }` = 被點的那一列 / 那一段) */
      onEventClick: (event: CalendarEvent, details: { anchor: HTMLElement }) => void
      readOnlyEvents?: false
    }
  | {
      eventDetail?: never
      shouldOpenDetail?: never
      /** 事件方塊唯讀:不可點、不亮、不是按鈕(只顯示事件,例如公司假日這類沒有詳情可開的標記)。 */
      readOnlyEvents?: false
      /**
       * 點 event tile 回調。事件方塊可點時**必填**:元件沒有內建的「打開事件」行為。
       * 第二個參數 `{ anchor }` = 被點的那一列 / 那一段(事件方塊的外層元素;跨日長條換週切開時是被點的那一段)—— 滑鼠點與格內導覽的
       * `Enter` / `Space` 都一樣(calendar.spec.md「API」`onEventClick={(event, { anchor }) => …}`、命中區表事件方塊列【總帳更正 #4】)。
       * 產品自己開詳情浮層時拿它當錨點(例:Popover 的 `PopoverAnchor virtualRef`)。不要改從 `document.activeElement` 反推:
       * 焦點所在的元素只是「剛好」常常是被點的那一段(程式化 `click()`、按下時不搬焦點的內容都會分開),anchor 直接就是被點的那一個。
       * 只收一個參數的寫法照樣能用。
       * 從「+N」清單點的:清單不先關,`anchor` = 清單裡那一列;產品用 DS 的浮層(Popover 等)錨在這一列上,點它、點它裡面的欄位都不關清單
       *(lib/overlay-nesting.ts「從這一層開出來的另一層」);用非 DS 的浮層(直接用 Radix 或別的套件)時清單會被關 —— 沒登記的浮層一律不算子層
       *(同檔:27「寧可多關,不可不關」;calendar.spec.md「點清單裡的事件」)。
       */
      onEventClick: (event: CalendarEvent, details: { anchor: HTMLElement }) => void
    }
  | {
      eventDetail?: never
      shouldOpenDetail?: never
      /** 事件方塊唯讀:不可點、不亮、不是按鈕(只顯示事件)。宣告了就不可以傳 `onEventClick` / `eventDetail`。 */
      readOnlyEvents: true
      onEventClick?: never
    }

/**
 * 右上角「新事件」二擇一(calendar.spec.md「日期格與事件方塊:可點或唯讀」「新事件」那條【維持 U1】;2026-11-29 加第二種)。不單獨匯出,同上。
 * 不以回呼有沒有傳當渲染閘(meta-patterns M23(f)):要不畫就明示 `hideCreate`,型別層逼出擇一。產品自己組工具列(`toolbar`,BL-137)時同一條:
 * 工具列裡的 `CalendarCreateButton` 按了呼叫這裡的 `onCreateEvent`;產品換成自己的「新增 ▾」選單 = 明示 `hideCreate`(新增入口由產品提供)。
 */
type CalendarCreateProps =
  | {
      /**
       * 右上角「新事件」CTA 的回調 —— 全域新增入口;日期能不能新增由新增流程自己擋,不由這顆鈕的有無表達
       *(user 2026-09-29:「右上角那是全域新增，表示點了之後要先選了日期才能新增啊，那肯定會擋住不能新增的日期啊」)。
       * 元件沒有內建的「新增」行為,所以畫這顆鈕時必填:meta-patterns M23(f)—— 固定元素不以 callback 有無當渲染閘、
       * 無內建 fallback 的 callback 必填。唯讀月曆(`readOnlyDates` / `readOnlyEvents`)一樣要傳。
       */
      onCreateEvent: () => void
      hideCreate?: false
    }
  | {
      /**
       * 宣告「新增入口由頁面提供」→ 工具列不畫「新事件」(例:專案頁的頁首已有主按鈕「建立」,同一畫面不放兩顆主按鈕)。
       * 宣告了就不可以傳 `onCreateEvent`。點日期新增(`onDateClick`)不受影響。user 2026-11-29 選「乙」(決策總帳 U1)。
       * 命名:DS 的「hide + 部位」(`hideClose` / `hideWeekends`)+ 本元件「新事件」的部位前綴 `create`(`createLabel` / `onCreateEvent`);
       * 外部同形:Ant Design Tabs `hideAdd`(<https://ant.design/components/tabs>「Hide plus icon or not」)、
       * MUI X DataGrid `hideFooter`(<https://mui.com/x/api/data-grid/data-grid/>「If `true`, the footer component is hidden.」)。
       */
      hideCreate: true
      onCreateEvent?: never
    }

// ── 讀屏字串(labels)────────────────────────────────────────────────────────
// calendar.spec.md「A11y 預設」「字串可覆寫」:元件裡的讀屏字串都從這一份取,預設繁中、逐鍵可覆寫(Partial 傳入、與預設合併),
// 元件裡不另寫死 aria-label。已有個別參數的字串(prevAriaLabel / nextAriaLabel / navAriaLabel / todayLabel / createLabel / moreLabel)
// 不收進來、照用那些參數(決策總帳 2026-11-25「labels 不收已有個別參數的字串」);事件、「+N」、清單與詳情的關閉等鍵隨各自的功能加進來
//(週數欄的兩個鍵 weekNumberHeader / weekNumber 2026-11-25 隨 showWeekNumbers 加進來)。
// 命名(AGENTS.md「命名 3 重 test」):(1) 本 DS 既有寫法 —— BulkActionBar `labels?: Partial<BulkActionBarLabels>`、AgentDecisionCard / Coachmark /
// FileViewer / ProfileCard 同一形狀;鍵名的「前 / 後綴」用 `…Prefix` / `…Suffix`(AgentDecisionCard `recommendedSuffix`、BulkActionBar `hiddenSuffix`);
// (2) 外部同名同義:Mantine Schedule `labels`(<https://github.com/mantinedev/mantine/blob/master/packages/@mantine/schedule/src/labels.ts>)、
// react-day-picker `labels`(格陣 `labelGrid`、日期鈕 `labelDayButton`,今天在完整日期前加「Today, 」:
// <https://github.com/gpbl/react-day-picker/blob/v9.14.0/src/labels/labelDayButton.ts#L25-L26>);
// (3) `todayLabel`(工具列「今天」鈕的字)是另一個字串:這裡的 `todayPrefix` 只接在日期停靠點名稱前面,兩者語意不同、不共用。

/** Calendar 的讀屏字串(全部可覆寫;`labels` 以 Partial 傳入、與 DS 預設合併)。 */
export interface CalendarLabels extends CalendarEventDetailLabels {
  /** 月格陣(`role="grid"`)的名稱。收到工具列標題同一份月份字(Intl `{ year: 'numeric', month: 'long' }`,zh-TW「2026年7月」)。 */
  grid: (monthTitle: string) => string
  /**
   * 日期停靠點的名稱 —— 日期格可點時是日期鈕的名稱,唯讀時是格子開頭只給讀屏的那段字(其後接格內的事件)。
   * 收到完整日期(Intl `dateStyle: 'full'`,zh-TW「2026年7月15日 星期三」;1 號畫面上寫「7月1日」不影響這裡)與這一天的事件筆數
   *(含格子放不下、沒畫出來的)。
   */
  day: (fullDate: string, eventCount: number) => string
  /** 今天的日期停靠點名稱前綴,接在 `day` 的結果前面(今天另帶 `aria-current="date"`)。 */
  todayPrefix: string
  /**
   * 週數欄(`showWeekNumbers`)的欄頭:看得見的字,也是欄頭(`columnheader`)的讀屏名稱(calendar.spec.md「Cell 規則」週數欄「欄頭「週」(`labels` 可換)」)。
   * 週數欄很窄(4 + 24 + 4 + 格線 1 = 33):覆寫時用一兩個字(例 'W'),長字會溢出到旁邊的星期欄。
   */
  weekNumberHeader: string
  /** 每一週週數格(`rowheader`)的讀屏名稱,收到週數(1–53);看得見的只有數字(calendar.spec.md「A11y 預設」週數欄的名稱由 `labels` 給【AI 推導】)。 */
  weekNumber: (week: number) => string
  /**
   * 可點的事件列 / 長條(含 `renderEventTile` 的外層)的讀屏名稱(calendar.spec.md「A11y 預設」事件列那條「{標題},{開始時間 或 起訖日期}{,全天}」【AI 推導】)。
   * 收到事件標題、`when` 與是否全天:`when` 在有時段(未滿 24 小時)的事件 = 開始時間(與畫面上的時間同一個格式,依 `locale` / `eventTimeFormat`,
   * zh-TW「上午10:00」);在長條(全天,或有時段且滿 24 小時)= 起訖日期(Intl `{ month: 'long', day: 'numeric' }`,一天 =「7月3日」、多天 =「7月20日 – 7月22日」,
   * 結束日是畫出來的最後一天)。唯讀的事件不命名(沒有角色,標題與時間就是它的文字內容)。
   */
  event: (title: string, when: string, allDay: boolean) => string
  /**
   * 「+N」的讀屏名稱(calendar.spec.md「A11y 預設」「+N」那條「{日期},還有 {N} 個事件」)。收到完整日期(同 `day`,Intl `dateStyle: 'full'`)與
   * 這一格沒畫出來的筆數 N。看得見的字是 `moreLabel`(預設「+N」)。
   */
  more: (fullDate: string, count: number) => string
  /** 「+N」清單浮層右上角 × 的讀屏名稱(calendar.spec.md「A11y 預設」字串可覆寫「清單 / 詳情的關閉」;經 PopoverHeader `closeAriaLabel`) */
  moreListClose: string
  // 詳情浮層的 10 個鍵(detailClose … detailCategoryPlaceholder)住 calendar-event-detail.tsx CalendarEventDetailLabels,這裡只繼承、不重抄
  // ── 第二段(週 / 日 / 議程;2026-11-28,calendar-views.spec.md「API」labels 那條)──
  /** 檢視切換鈕上的字(segmented-control.spec.md:47「日 / 週 / 月」) */
  viewMonth: string
  viewWeek: string
  viewDay: string
  viewAgenda: string
  /** 檢視切換鈕組(SegmentedControl)的讀屏名稱 */
  viewSwitch: string
  /** 週 / 日 / 議程工具列 ‹ › 的讀屏名稱(月檢視照舊用 `prevAriaLabel` / `nextAriaLabel`) */
  weekPrev: string
  weekNext: string
  dayPrev: string
  dayNext: string
  agendaPrev: (days: number) => string
  agendaNext: (days: number) => string
  /** 週 / 日 / 議程工具列導覽區(`<nav>`)的讀屏名稱,收到檢視名(月檢視照舊用 `navAriaLabel`) */
  viewNav: (viewName: string) => string
  /** 週 / 日格陣、議程清單的名稱,收到工具列標題(週 / 議程 = 年月(跨月 = 月份區間),日 = 年月日;TITLE-MONTH) */
  weekGrid: (title: string) => string
  dayGrid: (title: string) => string
  agenda: (title: string) => string
  /** 時間格一格(半小時)只給讀屏的名稱開頭:完整日期(今天已加 `todayPrefix`)+ 那一格的開始時刻 */
  slot: (fullDate: string, time: string) => string
  /** 全天列:時間欄那一格看得見的字 / 一天的全天格只給讀屏的名稱開頭(完整日期 + 全天事件筆數);議程裡全天事件的時間字也用 `allDay` */
  allDay: string
  allDayCell: (fullDate: string, eventCount: number) => string
  /** 週檢視星期列的日期鈕(點了切到那一天的日檢視)的讀屏名稱 */
  goToDay: (fullDate: string) => string
  /** 議程整段沒有事件時的字【Q11(定)】 */
  agendaEmpty: string
}

// i18n-allow: DS 預設文案(中文);consumer 經 `labels` 覆寫
const DEFAULT_LABELS: CalendarLabels = {
  // 2026-11-25 前寫死在格陣上
  grid: (monthTitle) => `月行事曆,${monthTitle}`,
  // 2026-11-25 前是「2026-07-15,N 個事件」(yyyy-MM-dd,不念星期、不分今天)
  day: (fullDate, eventCount) => `${fullDate},${eventCount} 個事件`,
  // 同 DateGrid 的日期鈕名稱(date-grid.tsx labelDayButton「今天,」前綴)
  todayPrefix: '今天,',
  // 2026-11-25 加(週數欄):欄頭「週」照規格字面;週數格念「第 27 週」(只念數字聽不出是週數)
  weekNumberHeader: '週',
  weekNumber: (week) => `第 ${week} 週`,
  // 2026-11-25 前寫死在事件方塊上「事件:{標題}」(只有標題,聽不到時間與日期)
  event: (title, when, allDay) => `${title},${when}${allDay ? ',全天' : ''}`,
  // 2026-11-26 加(「+N」改成按鈕):規格字面「{日期},還有 {N} 個事件」;日期用日期停靠點同一個完整日期【AI 推導】
  more: (fullDate, count) => `${fullDate},還有 ${count} 個事件`,
  // 同 Popover × 的 DS 預設(popover.tsx PopoverCloseButton「關閉」);浮層本身的名稱 = 標題日期,讀屏先念到是哪一天的清單【AI 推導】
  moreListClose: '關閉',
  // 2026-11-26 加(事件詳情浮層):× 同 Popover 預設「關閉」;欄位名與佔位字【AI 推導】(佔位照 InlineEdit 空值的「加上…」寫法,inline-edit.spec.md「空值」)
  detailClose: '關閉',
  detailTitle: '標題', // 內文「標題」欄的標籤(可改時才有;2026-11-27 前是標題列就地編輯的讀屏名稱「事件標題」)【欄位本身 DT-TITLE(定);標籤字 AI 推導】
  detailTime: '時間',
  detailAllDay: '全天',
  detailLocation: '地點',
  detailLocationPlaceholder: '加上地點…',
  detailDescription: '說明',
  detailDescriptionPlaceholder: '加上說明…',
  detailCategory: '類別',
  detailCategoryPlaceholder: '選擇類別…',
  // 2026-11-28 加(第二段;calendar-views.spec.md「API」labels 那條)【字串 AI 推導;檢視名照 segmented-control.spec.md:47、「沒有事件」照 Q11(定)】
  viewMonth: '月',
  viewWeek: '週',
  viewDay: '日',
  viewAgenda: '議程',
  viewSwitch: '檢視',
  weekPrev: '上一週',
  weekNext: '下一週',
  dayPrev: '前一天',
  dayNext: '後一天',
  agendaPrev: (days) => `前 ${days} 天`,
  agendaNext: (days) => `後 ${days} 天`,
  viewNav: (viewName) => `行事曆${viewName}導覽`,
  weekGrid: (title) => `週行事曆,${title}`,
  dayGrid: (title) => `日行事曆,${title}`,
  agenda: (title) => `議程,${title}`,
  slot: (fullDate, time) => `${fullDate} ${time}`,
  allDay: '全天',
  allDayCell: (fullDate, eventCount) => `${fullDate},全天,${eventCount} 個事件`,
  goToDay: (fullDate) => `${fullDate},切到日檢視`,
  agendaEmpty: '沒有事件',
}

/**
 * `labels` 參數與 I18nProvider、預設值合併成一份(每個鍵各自取;同 data-table.tsx resolveDataTableLabels):
 * 參數 → I18nProvider `calendar.<鍵>` → 預設;字串與函式(帶參數的句子)同一條路(2026-12-01 起 I18nProvider 也收函式,BL-086)。
 * 鍵清單就是 `DEFAULT_LABELS` 的鍵 —— 新增一個字只要在介面與預設值各加一行。
 */
function resolveCalendarLabels(overrides: Partial<CalendarLabels> | undefined, t: I18nHookResult['t']): CalendarLabels {
  return resolveI18nLabels(t, 'calendar', DEFAULT_LABELS, overrides)
}

// 四種檢視(calendar.spec.md「四種檢視」【C5】;週 / 日 / 議程的規格住 calendar-views.spec.md)與 `views` 的一項(可帶停用與原因,BL-096)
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
}

/**
 * 預設排法(不傳 `toolbar` 時畫的那一份)= 拆零件前的長相、同一份 DOM:左〔‹〕〔今天〕〔›〕+ 標題,右〔檢視切換〕〔+ 新事件〕
 * (action-bar.spec.md:109 標題在左、按鈕靠右;:121 primary 在業務層最右)。閘 scripts/calendar-toolbar-parts-invariant.mjs TP1 / TP2。
 * 「新事件」只在頁面明示 `hideCreate` 時不畫 —— 看明示的旗標,不看回呼有沒有傳(M23(f))。不匯出。
 */
function CalendarDefaultToolbarContent() {
  const { create } = useCalendarToolbar('CalendarDefaultToolbarContent')
  return (
    <>
      <CalendarNavigation>
        <CalendarPrevButton />
        <CalendarTodayButton />
        <CalendarNextButton />
      </CalendarNavigation>
      <CalendarTitle />
      <CalendarViewSwitch />
      {create !== 'hidden' && <CalendarCreateButton />}
    </>
  )
}
// 來源的零件與型別(BL-112 / BL-127;calendar.spec.md「來源」)
export type { CalendarEventSource, CalendarEventSourceItemProps, CalendarAddEventSourceButtonProps } from './calendar-event-source'
export { CalendarEventSourceItem, CalendarAddEventSourceButton } from './calendar-event-source'
/**
 * `views` 沒傳 = 只有月檢視【AI 推導,calendar-views.spec.md「API」views 那條】:不傳的產品升級後畫面不變,週 / 日 / 議程由產品明寫才開
 * (週 / 日另要看產品的事件有沒有時段);留下的是「主區的主角」月檢視(calendar.spec.md「何時用」放在哪裡)。
 */
const DEFAULT_VIEWS: readonly CalendarView[] = ['month']

interface CalendarOwnProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'onSelect'> {
  /** 聚焦日期(月 view 的那個月) */
  referenceDate?: Date
  defaultReferenceDate?: Date
  onReferenceDateChange?: (date: Date) => void
  /**
   * 「今天」的時間來源。預設為呼叫端當下時間；傳入可讓 SSR、測試與視覺快照完全
   * deterministic。此值同時擁有 today highlight、Today button target，以及未提供
   * referenceDate/defaultReferenceDate 時的初始月份。
   */
  today?: Date

  /** 事件資料 */
  events?: CalendarEvent[]

  /**
   * 來源清單(BL-112,2026-12-01;calendar.spec.md「來源」):`{ id, name, color?, readOnly? }[]`,事件以 `eventSourceId` 指向其中一筆。
   * Calendar 從這裡讀:事件沒指定 `color` 時的顏色(事件自己的 > 來源的 > blue)、整個來源唯讀。有哪些來源、資料從哪來由產品定;
   * 清單的列與新增入口是另外的零件(`CalendarEventSourceItem` / `CalendarAddEventSourceButton`),放哪由產品定。
   * 命名同 FullCalendar `eventSources`(https://fullcalendar.io/docs/eventSources)。
   */
  eventSources?: readonly CalendarEventSource[]
  /**
   * 哪些來源要顯示(受控;產品存成使用者偏好):`{ [來源 id]: false }` = 藏起那個來源的事件,沒寫 = 顯示
   * (同 DataTable 欄位顯示 `columnVisibility` 的形狀與「沒寫 = 顯示」)。來源清單的勾選框讀寫同一份。
   * 世界級同形:MUI X Event Calendar `visibleResources` / `onVisibleResourcesChange`(https://mui.com/x/react-scheduler/event-calendar/resources/)。
   */
  eventSourceVisibility?: Readonly<Record<string, boolean>>

  /**
   * 一週從哪天開始:0 = 週日 … 6 = 週六。有傳就用;沒傳時從 `locale` 推(CLDR 週資料;zh-TW 週日、en-GB / zh-CN 週一)——
   * 唯一實作 `lib/date-locale.ts` `resolveWeekStartsOn`,不讀 date-fns 語系物件(calendar.spec.md「資料語意」週起始日【WS(定)】)。
   */
  weekStartsOn?: WeekStartsOn

  /**
   * 隱藏週末(預設關;calendar.spec.md「Cell 規則」隱藏週末【Q10(定)】)。週末 = 語系的週末(`lib/date-locale.ts` `resolveWeekend`,
   * CLDR 週資料:zh-TW 週六、週日,en-IL 週五、週六)【AI 推導】;那幾欄不畫、星期列同步拿掉,只落在週末的事件不畫。
   * 鍵盤跳過被藏的日子(方向鍵 / Home / End / PageUp / PageDown 的落點、今天被藏時停在哪,見 calendar.spec.md「A11y 預設」【AI 推導】)。
   */
  hideWeekends?: boolean

  /**
   * 左側週數欄(預設關;calendar.spec.md「Cell 規則」週數欄【Q10(定)、Q10b(定)】)。週數 = 該週第一天的 date-fns `getWeek`,
   * 週起始日 = 本元件解析後的那一個、第一週至少幾天跟語系(`lib/date-locale.ts` `resolveFirstWeekMinDays`,CLDR `minDays`)——
   * 年底那一週 en-GB 是第 53 週、en-US 是第 1 週。週數格與欄頭不是操作目標(不進格陣的 Tab 停靠點,第一段不可點);字串在 `labels`。
   */
  showWeekNumbers?: boolean

  /**
   * 載入中(預設關;calendar.spec.md「狀態與邊界案例」載入中【Q11(定)】):工具列、星期列、日期數字照畫,每格的事件區換成一條與事件列同高的
   * `Skeleton`(不畫事件與「+N」);格陣 `aria-busy="true"`。點空白新增、鍵盤走格照常【AI 推導】;日期停靠點的讀屏名稱載入中不念筆數【AI 推導】。
   */
  loading?: boolean

  /**
   * 貼邊與外框合成這一個設定(預設 `false`;calendar.spec.md「外殼」;user 2026-11-29「然後貼邊就是左右下都是邊距0然後不得有框,」
   * 「然後不貼邊就是必須要有外框」「然後我覺得預設都給不貼邊的好了」)。
   * - `false`(不貼邊,預設):格子區有外框(`rounded-md border border-divider`,同 DataTable 外框),標 `data-layout-region="bounded"`;
   *   框只圍格子區,工具列在框外(同 DataTable 工具列在表格框外)、兩端對齊框的兩緣;元件不帶外距,四周距離由容器照 layoutSpace.spec.md 給
   *  (左右規則 1、頂規則 2、底規則 4;會給上下內距的容器 `data-layout-body` 看邊緣標記自己判)。
   * - `true`(貼邊):格子區左、右、下貼齊容器的邊、不畫框,標 `data-layout-region="unbounded"`(沒有框的 region、格子自帶內距 → 容器那一側給 0,
   *   layoutSpace.spec.md「六條怎麼一起用」第 2 題【AI 推導 2026-11-29】),格線保留、最後一週 / 最後一格 / 議程最後一天畫底線收尾
   *  (同 DataTable「不加框時，最後一行保留底線自然收尾」);工具列自己帶左右內距 `--layout-space-loose`,字對齊內容的左右邊距。
   *   容器那三邊不給內距(DS 既有「子元件貼齊有內距容器邊」的做法:容器撤內距、子元件自己帶 —— overlay-surface.spec.md「List-as-region in overlay body」)。
   * 0.1.0-beta.153 的 `bordered` 已移除(框跟著貼邊走,不再分開設;0.x 相容政策不留舊名)。
   */
  flush?: boolean

  /**
   * 工具列由產品自己組(BL-137,2026-12-01;calendar.spec.md「工具列」):傳了就整列換成這裡的內容,放在同一個工具列容器裡
   * (一列 sm、子項 gap-2、貼邊時左右 loose —— 容器與間距照舊由 Calendar 給,不另訂排法)。用 DS 的標準零件組:`CalendarNavigation`
   * (包住 `CalendarPrevButton` / `CalendarTodayButton` / `CalendarNextButton`)、`CalendarTitle`、`CalendarViewSwitch`、`CalendarCreateButton`,
   * 再加產品自己的按鈕(篩選、⋮、來源…)、拿掉不要的;不傳 = 預設排法(左 ‹ 今天 › + 標題,右 檢視切換 + 新事件 = 拆零件前的長相)。
   * 「新事件」照舊由 `onCreateEvent` / `hideCreate` 二擇一:`CalendarCreateButton` 按了呼叫 `onCreateEvent`;產品換成自己的「新增 ▾」選單時明示 `hideCreate`。
   * 命名:DS 既有 `toolbar`(AgentMessage 的訊息工具列,同一個意思:那一列工具列的內容);React Big Calendar `components.toolbar`
   * (https://github.com/jquense/react-big-calendar/blob/master/src/Calendar.js)、FullCalendar `headerToolbar`(https://fullcalendar.io/docs/headerToolbar)。
   */
  toolbar?: React.ReactNode

  /**
   * 工具列月份標題的標題層級(預設 `'h2'`)。字樣不隨層級變(`text-body-lg font-medium`,header-canonical.spec.md「Title typography」);
   * 只換文件大綱的層級,讓 Calendar 放在頁面上時接得上頁面自己的標題階層(calendar.spec.md「工具列」標題條)。
   * 命名:子部位前綴 `title` + 本 DS 既有的「換語意標籤」寫法 `as`(InlineEdit `as`,`inline-edit.tsx#InlineEditProps`)。
   */
  titleAs?: 'h1' | 'h2' | 'h3'

  /**
   * 自訂事件方塊的內容。每一段呼叫一次:跨日長條換週切開、被「+N」切開時,同一筆事件會收到好幾次,第二個參數 `segment` 說明這一段的
   * 延續(isStart / isEnd / continuesBefore / continuesAfter / isSegmentRepeat;畫延續或重複標題用)。
   * 外層(位置、寬、命中、按鈕角色、Enter / Space、阻止冒泡、焦點框)由本元件擁有;回傳的內容要放得進一列的高度(`--tag-height-md`,
   * 車道等距)、鋪滿外層、不可再巢狀按鈕或連結(calendar.spec.md「renderEventTile 的鍵盤責任歸屬」「滑過責任歸屬」)。
   */
  renderEventTile?: (event: CalendarEvent, segment: CalendarEventSegment) => React.ReactNode

  className?: string

  /** locale(預設 'zh-TW' = DS 日期元件共用的 `DEFAULT_DATE_LOCALE`) */
  locale?: string

  /**
   * 事件開始時間的格式(`Intl.DateTimeFormat` 的選項,與 `locale` 一起用;傳了就整份取代預設,不合併)。
   * 預設 `{ hour: 'numeric', minute: '2-digit' }`(DS 日期元件共用的時間寫法,12 / 24 跟語系):zh-TW「上午10:00」、en-US「10:00 AM」、
   * en-GB「10:00」(calendar.spec.md「資料語意」時間顯示)。詳情時間欄(平常與編輯中)的時間段也用這一份。
   * 月格只顯示開始時間:有時段的事件在標題前、滿 24 小時的有時段長條在含真起點的那一段標題前;窄寬時不顯示(calendar.spec.md「窄寬度」(1))。
   * 事件的讀屏名稱用同一個格式(`labels.event` 收到的 `when`)。時區一律是瀏覽器的時區 —— 顯示用時區參數第二段再定(calendar.spec.md「API(第一段)」)。
   * 命名同 FullCalendar `eventTimeFormat`(<https://fullcalendar.io/docs/eventTimeFormat>)。
   */
  eventTimeFormat?: Intl.DateTimeFormatOptions

  /**
   * 事件的**日期段**寫法 —— 與 DatePicker 同一組設定(`DateFormatOptions` = `formatOptions` + `locale` + 日期段寫法函式 `format`,產品給 DatePicker 的那一份可以原樣傳進來)。
   * 套用的地方:詳情時間欄(平常與編輯中的字;編輯中那個 `DatePicker.Range` 的語系也是它)、議程裡滿 24 小時的有時段事件的起訖日期時刻
   * (兩處同一份寫法,calendar.spec.md「事件詳情浮層」時間欄)。不套用:格陣與工具列的標題、星期名、議程左欄的日期(月 + 日 + 星期的標題寫法)、
   * 讀屏名稱裡的日期 —— 那些跟 `locale` 走。
   * `formatOptions` 只取日期欄位(年 / 月 / 日 / 星期 / 紀元 / `dateStyle`),時間段一律照 `eventTimeFormat`、時區一律是瀏覽器的【AI 推導】;
   * `locale` 管這一段整串字(Intl 一個格式化器排日期與時間,區間的連接字也跟它;例 zh-TW 跨日寫「至」)。
   * `format`(函式)= 日期段整段由它寫(`formatOptions` 的日期欄位不再作用),時間段、日期與時間之間的字、區間連接字仍照 `locale`(DatePicker 同一條)。
   * 沒傳 = 現行寫法:DatePicker 的預設日期寫法(兩位數月日)+ `locale`(en-US「07/15/2026, 10:30 – 11:30」)。
   * 例:英文介面、平台統一 `2026/07/15` → `eventDateFormat={{ format: 寫成 2026/07/15 的函式 }}`(配 `eventTimeFormat` 24 小時 →「2026/07/15, 10:30 – 11:30」、
   * 跨日「2026/07/08 – 2026/07/09」,連接字是英文的;2026-12-01 前只能借 `locale: 'zh-TW'`,連接字跟著變成「至」—— BL-095)。
   */
  eventDateFormat?: DateFormatOptions

  /**
   * 月檢視 ‹ › 的讀屏名稱。這五個工具列字串(含下面的 `navAriaLabel` / `todayLabel` / `createLabel`)照 lib/i18n/README.md「Fallback chain」:
   * 這裡的參數 → I18nProvider `calendar.previous` / `.next` / `.navigation` / `.today` / `.create` → DS 預設繁中(2026-11-29 接上;鍵名同 Pagination `previous` / `next`、Breadcrumb `navigation`)。
   */
  prevAriaLabel?: string
  nextAriaLabel?: string
  /** 月份導覽 <nav> landmark 的 aria-label。 */
  navAriaLabel?: string
  todayLabel?: string
  /** 「新事件」CTA 文字。CTA 是工具列的固定元素(spec Toolbar 段;`onCreateEvent` 與 `hideCreate` 二擇一)。 */
  createLabel?: string
  /**
   * 一格放不下時,最後一列「+N」的計數文字(收到的是這一格沒畫出來的筆數;每格放幾列依格高,calendar.spec.md「每格筆數與「+N」」)。
   * 預設 `+N`【C6】(2026-11-26 前是 `+N more`);讀屏名稱另由 `labels.more` 給。窄時不另換字,自訂的長字由產品負責(放不下的字裁掉)。
   */
  moreLabel?: (count: number) => string
  /**
   * 「+N」清單浮層的高度上限(數字 = px;字串照原樣,例 `'60svh'`)—— **只能往更矮調**,與 `PopoverContent` 的 `maxHeight` 同一個契約
   *(`tokens/elevation/overlay-geometry.ts` `capHeight`;calendar.spec.md「「+N」清單浮層」高度與捲動【C9】)。
   * 不傳 = 半列原則的預設:標題列 + 9 列 + 半列(最後一列切在一半,看得出下面還有、要捲;calendar-more-list.tsx `CALENDAR_MORE_LIST_ROWS`)。
   * 命名:子部位前綴 `moreList` + 上下限 `max*`(props-naming.md「尺寸參數」)。
   */
  moreListMaxHeight?: number | string
  /**
   * 讀屏字串與浮層字串(格陣、日期停靠點、今天的前綴、事件、「+N」、清單與詳情、週數欄…),預設繁中、逐鍵可覆寫(calendar.spec.md「A11y 預設」字串可覆寫;全部的鍵見 `CalendarLabels`)。
   * 上面那幾個已有個別參數的字串(‹ › 的名稱、月份導覽、「今天」、「新事件」、計數文字)照用那些參數,不在這裡。
   * 每個鍵也讀 I18nProvider `calendar.<鍵>`(這裡的值 → I18nProvider → 預設;函式鍵同一條路,2026-12-01 起 I18nProvider 也收函式,同 DataTable `labels`)。
   */
  labels?: Partial<CalendarLabels>

  // ── 第二段:週 / 日 / 議程(calendar-views.spec.md「API」;命名三重測試在同一節)──
  /**
   * 開哪幾種檢視,也是工具列切換鈕的順序;預設 `['month']`(週 / 日 / 議程看產品的資料決定開不開,理由見 DEFAULT_VIEWS)——
   * 只開一種時不畫切換鈕(看 `views` 有幾項,不看回呼有沒有傳)【AI 推導】。
   * 一項可以寫成 `{ view: 'week', disabled: true, disabledReason: '即將推出' }`:照畫在切換裡、不能切過去,給了原因的方向鍵停得到、
   * 滑過與聚焦出原因、讀屏念得到(BL-096,2026-12-01;規則 segmented-control.spec.md「狀態 › disabled」)。停用的項目也算一項 ——
   * 月 + 停用的週 / 日 = 3 項,照畫切換。
   */
  views?: readonly CalendarViewOption[]
  /**
   * 目前的檢視(受控);`defaultView` 預設 = `views` 裡第一個沒停用的(BL-096;2026-12-01 前 = `views[0]`)。
   * 不在 `views` 裡或那一項停用了 → 開發期警告、畫第一個沒停用的(停用項不得是目前的檢視,同 SegmentedControl 契約)。
   */
  view?: CalendarView
  defaultView?: CalendarView
  onViewChange?: (view: CalendarView) => void
  /** 週 / 日一開始捲到哪個時刻("HH:mm",預設 "07:00";研究 D21)。命名同 FullCalendar `scrollTime`(<https://fullcalendar.io/docs/scrollTime>)。 */
  scrollTime?: string
  /** 議程一次列幾天(預設 7,從 `referenceDate` 那天起;‹ › 一次跳這麼多天;研究 Q2 甲)。 */
  agendaDayCount?: number
}

export type CalendarProps = CalendarOwnProps & CalendarDateCellProps & CalendarEventTileProps & CalendarCreateProps

// ── 事件的顏色(calendar.spec.md「事件的兩種長相」【C2】)──────────────────────────────────
// **消費 categorical-color SSOT**,與 Tag / Avatar 共用色相,key X 一律對 `--color-X-*`(1:1):
//   長條(全天 / 跨日)= CAT_EVENT(淡底 step-1 + 字 step-7 + 滑過 step-2);唯讀的長條 = CAT_SUBTLE(同底同字、**不帶滑過** ——
//   點了沒反應的東西不給滑過回饋,color.spec.md「Hover 換色配對總則」;待辦總帳 L8);
//   有時段 = 透明列 + 左側色條 CAT_ACCENT(step-6,只給顏色;寬由 calendar-geometry.ts 給);
//   neutral(不是色相)= CAT_EVENT_NEUTRAL 的同三鍵(--secondary 底 / --foreground 字 / --secondary-hover;色條 --color-neutral-9)。
//   色條永遠代表來源(user 2026-12-01 定 CLICKUP-BAR,calendar-decision-ledger.spec.md;calendar.spec.md 同表「前綴」列):
//   色條的顏色 = 來源色(沒有來源 → 事件的顏色),底色 = 類別色 → 來源色 → blue;屬於某個來源的事件,有底色的長相(長條、時間格方塊)
//   也在字前面畫一條來源色條(寬 2、離方塊左 / 上 / 下各 2,與有時段列的色條同一套 CALENDAR_BAR_GEOMETRY【BAR-2PX(定)】;判斷 calendar-layout.ts calendarEventBar)。
// 2026-11-25 前全天事件是淡底 + 左側 3px 實心邊框(CAT_ACCENT 當時是 `border-l-[3px]`),有時段是淡底。
// 色條的幾何【BAR-2PX(定),user 2026-12-02「…所以有事件沒事件只差在底色」→「都改這個樣式」;calendar.spec.md「事件的兩種長相」】:
// 有底色的長相(來源色條 data-calendar-source-bar)與只有色條的有時段列(data-calendar-accent)同一份 class —— 寬 --calendar-accent-w(2)、
// 離方塊左 / 上 / 下各 --calendar-accent-inset(2)、高 = 方塊高 − 4(flex 子項 self-stretch + 上下外距)、圓角 rounded-sm(寬 2 時兩端半圓)。
// 色條後面接間隔 4 → 字左緣 2 + 2 + 4 = --calendar-text-inset(8),與沒有色條的長條同一條線(calendar-geometry.ts「離左 + 色條寬 + 間隔 = 文字內距」)。
// 色條內縮後完全落在方塊的 4px 圓角裡面,方塊那一層裁不裁都碰不到它(四角對稱不再靠「那一層不裁切」,時間格方塊還原成那一層裁切;實量見 SS8 / SS9)。
const CALENDAR_BAR_GEOMETRY = 'shrink-0 self-stretch w-[var(--calendar-accent-w)] my-[var(--calendar-accent-inset)] ms-[var(--calendar-accent-inset)] rounded-sm'
// 色表在 MonthEventPiece 裡直接按名字取(不先包成物件再當 prop 傳下去):hover class 住在 .ts 的色表裡,scripts/hover-instant-invariant.mjs
// 靠名字追「帶著 hover class 的識別字」進到同一個 cn() —— 包一層 prop 就追不到,有人在那裡加 transition-colors 也不會紅。
/**
 * 最後一道:收到的是「事件自己的 ?? 來源的」顏色(eventColorOf 先經 calendar-layout.ts calendarEventColor),兩者都沒有 = blue
 * (calendar.spec.md「CalendarEvent」下方);認不得的值(JS 或 `as` 繞過型別)也當沒傳,不畫成沒有底色的長條。
 */
function resolveEventColor(color: CategoricalColor | undefined): CategoricalColor {
  if (color === 'neutral') return color
  return color !== undefined && Object.prototype.hasOwnProperty.call(CAT_EVENT, color) ? color : 'blue'
}

/**
 * 事件開始時間的預設格式 = DS 日期元件共用的時間寫法(DatePicker/range-format.ts;12 / 24 跟語系,DATE-TIME(定)2026-11-26;
 * calendar.spec.md「資料語意」時間顯示;zh-TW「上午10:00」)。`eventTimeFormat` 傳了就整份取代。
 */
const DEFAULT_EVENT_TIME_FORMAT: Readonly<Intl.DateTimeFormatOptions> = DEFAULT_TIME_FORMAT_OPTIONS

/**
 * 區間字(週 / 議程標題、時間格方塊與議程的時間區間;calendar-views.spec.md「工具列」標題、「事件方塊」內容、「議程」事件列):
 * `Intl.DateTimeFormat#formatRange` 是 ES2021,本套件 tsconfig 的 lib 是 ES2020 —— 型別上沒有它、執行環境也另外判斷(同 DatePicker/range-format.ts
 * 的 RangeCapableFormatter 寫法);沒有時寫兩端。
 */
/**
 * `eventDateFormat.formatOptions` 的日期段:只留日期欄位(年 / 月 / 日 / 星期 / 紀元,或 `dateStyle`)【AI 推導】——
 * 時間段一律照 `eventTimeFormat`(產品給 DatePicker 的 formatOptions 常帶時分,原樣傳進來也不會讓全天事件多出 00:00),
 * 時區欄位不收(格子、「今天」與時間字一律瀏覽器時區,calendar.spec.md「資料語意」時區)。寫了 `dateStyle` 只留它(Intl 不准與年月日混寫)。
 */
const DATE_SEGMENT_FIELDS = ['era', 'year', 'month', 'day', 'weekday'] as const
function pickDateSegment(options: Intl.DateTimeFormatOptions): Intl.DateTimeFormatOptions {
  if (options.dateStyle) return { dateStyle: options.dateStyle }
  const picked: Intl.DateTimeFormatOptions = {}
  for (const field of DATE_SEGMENT_FIELDS) if (options[field] !== undefined) Object.assign(picked, { [field]: options[field] })
  return picked
}

function formatRangeText(formatter: Intl.DateTimeFormat, start: Date, end: Date, dateFormat?: (date: Date) => string): string {
  // 給了日期段寫法(`eventDateFormat.format`,BL-095):日期段換成它寫的字,其餘照 Intl(formatter 的選項已先經 dateSegmentSlotOptions);退路同下方兩端各寫一次
  if (dateFormat) return formatRangeWithDateSegment(formatter, start, end, dateFormat) ?? `${formatWithDateSegment(formatter, start, dateFormat)} – ${formatWithDateSegment(formatter, end, dateFormat)}`
  const capable = formatter as Intl.DateTimeFormat & { formatRange?: (startDate: Date, endDate: Date) => string }
  return typeof capable.formatRange === 'function' ? capable.formatRange(start, end) : `${formatter.format(start)} – ${formatter.format(end)}`
}

// ── Helpers ────────────────────────────────────────────────────────────────
// 日期字串解析、事件資料語意、長條、車道、切段、「+N」都在 ./calendar-layout.ts(唯一實作);2026-11-25 前本檔另有一份 coerceDate
// 與逐日分桶 eventsByDate(每格最多 3 筆、每涵蓋一天各畫一塊),月檢視事件版面那一包接上 calendar-layout.ts 時刪掉(M37:不留兩份)。

// ── 隱藏週末時的鍵盤落點(calendar.spec.md「A11y 預設」鍵盤表的 hideWeekends 那幾條【AI 推導】)──────────────
/** 不隱藏週末時的「週末」:空集合(每一天都看得見)。 */
const NO_HIDDEN_DAYS: ReadonlySet<number> = new Set()

/**
 * 格子裡另有自己動作(或刻意什麼都不做)的子元素:日期鈕、事件列 / 長條 / 方塊(可點與唯讀;`data-calendar-covers`)、「+N」、清單裡的列。
 * 點到它們不算點格子空白處 —— 格子的「點一下 = 在這裡新增」用 `pressLandedOnInner` 略過(calendar.spec.md「命中區」)。
 * 2026-12-03 前是這些子元素各自 `stopPropagation()`;`@radix-ui/react-popover` 1.3.1 起那樣會讓別的開著的浮層不關(BL-214 (B),下游 ws-1203-2;
 * 判準與出處在 lib/pointer-press.ts `pressLandedOnInner`)。
 */
const CALENDAR_OWN_CLICK = 'button, [role="button"], [data-calendar-covers], [data-calendar-more], [data-calendar-list-row]'

/**
 * 從 `date` 起往 `step` 方向找第一個看得見的日子(含 `date` 自己)。逐日用 date-fns `addDays`(日曆日,不用固定毫秒)。
 * CLDR 的週末至多兩天、一週至少五天看得見 → 至多走 2 步;上限 7 只是防呆。
 */
function nearestShownDay(date: Date, step: 1 | -1, isShown: (day: Date) => boolean): Date {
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
function cellAtPoint(grid: HTMLElement, x: number, y: number): HTMLElement | null {
  for (const el of grid.ownerDocument.elementsFromPoint(x, y)) {
    if (el instanceof HTMLElement && el.getAttribute('role') === 'gridcell' && grid.contains(el)) return el
  }
  return null
}

/**
 * 今天剛好被藏時停靠點落在哪:同一週的下一個看得見的日子,這一週後面沒有了就前一個(週五後面只剩週末 → 週五)。
 * 「今天」鈕搬停靠點也走這一支。
 */
function shownDayNearToday(today: Date, isShown: (day: Date) => boolean, weekStartsOn: WeekStartsOn): Date {
  if (isShown(today)) return today
  const later = nearestShownDay(today, 1, isShown)
  return isSameWeek(later, today, { weekStartsOn }) ? later : nearestShownDay(today, -1, isShown)
}

// ── Component ──────────────────────────────────────────────────────────────

// ── 一段事件(格內一列,或跨格長條)────────────────────────────────────────────────────
// 外層 = 位置(車道 = 事件區第幾列)、寬(跨格長條畫過後面幾格)、命中、角色、鍵盤 —— 預設方塊與 renderEventTile 自訂方塊共用這一個外層
//(calendar.spec.md「renderEventTile 的鍵盤責任歸屬」);裡面才是長相。

/** 一段事件可點(開事件)或唯讀(什麼都不發生)。唯讀 = readOnlyEvents 或這一筆的 readOnly,由 Calendar 本體的 eventModeOf 一支判斷。 */
type EventPieceMode = { readOnly: true } | { readOnly: false; onEventClick: (event: CalendarEvent, details: { anchor: HTMLElement }) => void }

/**
 * 一段事件放在哪(宿主):
 *   格陣裡(grid)= 車道、涵蓋的日子、跨格寬 —— 可點時是 `role="button"` 的 div(格陣只有一個 Tab 停靠點,經格內導覽走到);
 *   「+N」清單裡(placement 為 null)= 一列一筆、鋪滿清單寬 —— 可點時是原生 `<button>`(不在格陣裡,沒有 gridcell 的限制;
 *   calendar.spec.md「「+N」清單浮層」鍵盤與焦點【AI 推導】)。長相、命中與點擊結果兩邊同一份(calendar.spec.md 同段內容「與格內同樣式、同互動」)。
 */
interface MonthEventPiecePlacement {
  kind?: undefined
  /** 車道(0 起)= 事件區第幾列 */
  lane: number
  /** 這一段涵蓋的看得見的日子(yyyy-MM-dd,空白分隔):格內導覽依日子查這一段(長條的 DOM 只在第一格) */
  covers: string
  /** 跨格長條的寬(calendar-geometry.ts calendarPieceWidth);只在一格裡 = undefined */
  width: string | undefined
}

/**
 * 週 / 日時間格裡的一塊(calendar-views.spec.md「事件方塊」):DOM 放在開始那一格(半小時)裡、絕對定位畫過後面幾格(同月格長條「DOM 在第一格」的做法 ——
 * ARIA 規定 row 底下只能是 gridcell)。位置與寬(並排第幾道)由 TimeGridView 依 calendar-layout.ts layoutTimeDay 算好交進來。
 */
interface TimeEventPiecePlacement {
  kind: 'time'
  lane: number
  /** 這一天(yyyy-MM-dd):格內導覽依日子與時刻查這一塊 */
  covers: string
  /** 這一天裡的開始 / 結束(牆上分鐘):格內導覽的順序與「進格落在蓋住這個時段的第一筆」 */
  startMinute: number
  endMinute: number
  /** 上緣 / 高 / 左 / 寬(相對開始那一格) */
  style: React.CSSProperties
}

interface MonthEventPieceShellProps extends React.HTMLAttributes<HTMLElement> {
  event: CalendarEvent
  segment: CalendarEventSegment
  /** 格陣裡的位置;null = 「+N」清單 / 議程裡的一列 */
  placement: MonthEventPiecePlacement | TimeEventPiecePlacement | null
  /** 底下墊一層不透明的格子底(預設長相的長條,見 MonthEventPiece) */
  underlay: boolean
  mode: EventPieceMode
  /** 可點時的讀屏名稱(labels.event 的結果,Calendar 本體算好);唯讀時不用(沒有角色的元素禁止命名) */
  name: string
  /** 詳情是從這一段 / 這一列開的、而且還開著(掛 data-detail-open;維持滑過色,calendar.spec.md「點清單裡的事件」【AI 推導】) */
  detailOpen: boolean
}

const MonthEventPieceShell = React.forwardRef<HTMLElement, MonthEventPieceShellProps>(function MonthEventPieceShell(
  { event, segment, placement, underlay, mode, name, detailOpen, className, style, onClick, onKeyDown, children, ...restProps },
  ref,
) {
  // 每一段 / 每一列都帶事件 id:詳情關掉時打開它的那一段不在了(事件被移走)→ 焦點改給事件新位置的方塊(calendar.spec.md「點外面」最後一句)
  const rest = { ...restProps, 'data-calendar-event-id': event.id, 'data-detail-open': detailOpen ? '' : undefined }
  // 外形 = 事件列 = Tag md(calendar.spec.md「間距」【SPACING(定)】):高 h-tag-md(24)、rounded-md。
  // 斷開那一端直角【Q3(定)】:斷開 = 這一段不含事件真正的起點 / 終點(segment.isStart / isEnd 為假 —— 換週、可見範圍外、被「+N」切開、
  // 被藏起來的日子切開都是;calendar-layout.ts CalendarEventSegment 的定義)。只拿掉該端圓角,不新增箭頭等形狀。
  // relative:長條畫過後面幾格,後面的格子是它的兄弟、DOM 順序在後 —— 不定位時後畫的格子(含滑過底)會蓋在長條上、點擊也落到格子
  //(POC 實測:不定位時長條第 3 天那段的命中是第 3 格)。定位元素在同一層疊順序裡晚於所有不定位的格子,所以格子本身**不得**是定位元素。
  // 時間格的一塊(placement.kind 'time'):絕對定位、高 = 長度;斷開端是上 / 下兩端(過夜事件分兩天畫,calendar-views.spec.md「過夜事件」)。
  // z-1:後面的格子(同一層的定位元素、DOM 在後)不會蓋住從前面格子畫下來的方塊。
  const isTime = placement?.kind === 'time'
  const shape = cn(
    isTime ? 'absolute z-1 rounded-md' : 'relative h-tag-md rounded-md',
    !segment.isStart && (isTime ? 'rounded-t-none' : 'rounded-s-none'),
    !segment.isEnd && (isTime ? 'rounded-b-none' : 'rounded-e-none'),
    // 不透明的格子底 = Calendar 根節點的 --surface 疊在頁面底 --canvas 上(兩層背景:surface 是圖層、canvas 是底色)。
    // 深色主題的類別淡底 step-1 與 --surface 都是半透明(primitives.css 深色 step-1..4 的 alpha 公式、semantic.css 深色 --surface),
    // 長條直接蓋在格線上會透出格線(研究 research3 BAR mock BARM-X1);墊這一層後,長條底下是跟格子一樣的底,格線被蓋掉。
    // 淺色主題兩者都不透明,畫面不變。消費既有 token,不另調顏色【AI 推導】。
    underlay && 'bg-canvas bg-[image:linear-gradient(var(--surface),var(--surface))]',
    className,
  )
  // 「+N」清單裡的一列:原生 <button>(可點)或純文字(唯讀),不帶格陣的屬性(不是格內導覽的 widget、不算在格子的事件裡)
  if (!placement) {
    if (mode.readOnly) {
      // 唯讀照樣列出(清單的目的是讓藏起來的事件看得到),列是純文字、不可點【AI 推導】
      return (
        <div ref={ref as React.Ref<HTMLDivElement>} {...rest} style={style} data-calendar-list-row="" onClick={onClick} className={cn(shape, 'cursor-default')}>
          {children}
        </div>
      )
    }
    return (
      <button
        ref={ref as React.Ref<HTMLButtonElement>}
        type="button"
        {...rest}
        style={style}
        data-calendar-list-row=""
        onClick={(e) => {
          onClick?.(e)
          // anchor = 被點的那一列(calendar.spec.md「點清單裡的事件」:onEventClick 帶 { anchor } = 被點的那一列)
          mode.onEventClick(event, { anchor: e.currentTarget })
        }}
        aria-label={name}
        // 焦點框往內(focus-canonical.md「問題二」:淨空 < 4 → 往內):清單只有內文區會捲,標題列在捲動區外、底部內距捲到底才看得到,
        // 第一列(鍵盤打開清單時焦點落在它)貼著捲動區頂邊 → 淨空 0;往外畫的話上緣被捲動區裁掉(2026-11-27 R8 實量:上緣 0 px 可見)
        // block:列的外框高 = h-tag-md,與字型無關(calendar.spec.md「「+N」清單浮層」高度與捲動的半列原則以列高 24 算)。<button> 預設 inline-block,
        // 放在 listitem 裡會坐在一行文字的基線上,listitem 高 = max(24, 按鈕基線以上 + 那一行字型的下緣),下緣大的字型把每列撐高 ——
        // 2026-11-26 Linux CI 每個有時段列 25(色條是空 span,按鈕基線落在色條底),9 列累積 7px,最後一列切在 5 不是 12(calendar-month ML-rowh / ML-half)。
        // 唯讀列是 div,本來就是 block。
        className={cn(shape, 'block w-full text-start cursor-pointer focus-visible:not-data-pointer-focus:focus-ring-inset')}
      >
        {children}
      </button>
    )
  }
  const placed = placement.kind === 'time'
    ? {
      ...rest,
      style: { ...style, ...placement.style },
      'data-calendar-covers': placement.covers,
      'data-calendar-lane': placement.lane,
      // 時間格的一塊多帶開始 / 結束(牆上分鐘):格內導覽排順序、F2 進格找蓋住那個時段的第一筆(calendar-views.spec.md「鍵盤」)
      'data-calendar-start': placement.startMinute,
      'data-calendar-end': placement.endMinute,
    }
    : {
      ...rest,
      // 車道 = 事件區第幾列(事件區是 grid、列高 h-tag-md、列距 --calendar-gap),寬 = 這一段畫過的格數
      style: { ...style, gridRow: placement.lane + 1, width: placement.width },
      'data-calendar-covers': placement.covers,
      'data-calendar-lane': placement.lane,
    }
  if (mode.readOnly) {
    // 唯讀(readOnlyEvents 或單筆 readOnly):不是按鈕、不進格內導覽(沒有 data-calendar-tile,F2 找不到它)、游標不變(cursor-default 蓋掉可點格子的手形)。
    // 點它什麼都不發生 —— 不會變成在這天新增【總帳更正 #3】(長條的 DOM 在第一格,格子不略過的話點第 3 天會在第 1 天新增):
    // 由格子略過(CALENDAR_OWN_CLICK 的 data-calendar-covers),不擋冒泡(擋了會讓別的開著的浮層不關,BL-214 (B))。
    // 不寫 aria-label:沒有角色的 div 禁止命名(ARIA 1.2 generic 的 name prohibited),事件標題就是它的文字內容。
    return (
      <div
        ref={ref as React.Ref<HTMLDivElement>}
        {...placed}
        onClick={onClick}
        onKeyDown={onKeyDown}
        className={cn(shape, 'cursor-default')}
      >
        {children}
      </div>
    )
  }
  return (
    <div
      ref={ref as React.Ref<HTMLDivElement>}
      {...placed}
      role="button"
      // 2026-09-24:tile 從 tabIndex=0 改 -1。role="grid" 要求整個格陣只有一個 Tab 停靠點
      //(W3C APG Grid Pattern「only one element in the entire grid is included in the tab sequence」);
      // tile 改由格內導覽抵達(F2 進格、Escape 出格),詳 calendar.spec.md「A11y 預設」。
      tabIndex={-1}
      data-calendar-tile=""
      {...escapeLayerProps(true)}
      onClick={(e) => {
        onClick?.(e)
        // 點事件不會變成在這天新增【Q6(定)】:格子略過落在事件上的點擊(CALENDAR_OWN_CLICK;長條的 DOM 在它這一週第一個看得見的日子,
        // 不略過會在錯的日子新增 —— calendar.spec.md「命中區」下方那段)。不擋冒泡:擋了別的開著的浮層不關(BL-214 (B))
        // anchor = 這一段的外層(被點的那一列 / 那一段;calendar.spec.md「API」【總帳更正 #4】)
        mode.onEventClick(event, { anchor: e.currentTarget })
      }}
      onKeyDown={(e) => {
        onKeyDown?.(e)
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          e.stopPropagation()
          mode.onEventClick(event, { anchor: e.currentTarget })
        }
      }}
      // 讀屏名稱 =「{標題},{開始時間 或 起訖日期}{,全天}」(calendar.spec.md「A11y 預設」事件列那條【AI 推導】;字串在 labels.event)。
      // 2026-11-25 前是「事件:{標題}」—— 聽不到時間與日期,格內兩筆同名事件分不出來。
      aria-label={name}
      // 焦點框往外(= 不寫 class,走全域 :focus-visible):四周最小淨空 = 列距 4、格子內距 4 ≥ 4(calendar.spec.md「焦點框」、focus-canonical.md「問題二」)。
      // 跨日長條同一條:框畫在整段外層上(calendar.spec.md「A11y 預設」格內那段「焦點框畫在整段上」;量測 calendar-month-invariant E4)。
      className={cn(shape, 'cursor-pointer')}
    >
      {children}
    </div>
  )
})

/**
 * 一段事件:預設長相或 renderEventTile 自訂內容,外層都是 MonthEventPieceShell。預設長相分兩種(calendar.spec.md「事件的兩種長相」【C2】):
 *   長條(全天,或有時段且滿 24 小時;版面 kind 'bar')= 類別淡底 + 標題(滿 24 小時的有時段長條在含真起點的那一段標題前加開始時間);
 *   有時段(未滿 24 小時;kind 'timed')= 透明列 + 左側色條 + 開始時間 + 標題。
 * 截斷 → tooltip 顯完整標題(tooltip.spec.md:30,僅實際截斷時);外層是 interactive host → trigger = 外層本體、量測內層文字 span ——
 * useTruncated 自組 pattern(truncated-text.spec.md「兩層架構(對齊世界級聯集)」;範本 inline-edit.tsx:260 + tag.tsx)。
 */
function MonthEventPiece({
  entry,
  segment,
  grid,
  color,
  bar,
  time,
  name,
  mode,
  renderEventTile,
  detailOpen = false,
  block = null,
}: {
  entry: CalendarLayoutPiece<CalendarEvent>['entry']
  segment: CalendarEventSegment
  /**
   * 週 / 日時間格裡的一塊(calendar-views.spec.md「事件方塊」【WEEK-LOOK(定)】):給了就不看 `grid`,畫成絕對定位的方塊 ——
   * 淡底(長條同一組色)、標題在前;屬於某個來源時字前面有一條來源色條(同長條,CLICKUP-BAR;與 WEEK-LOOK「沒有色條」的關係見
   * calendar-views.spec.md「事件方塊」【AI 解讀】);`lines` = 寫幾行字(長度 ≥ 1 小時 2 行:標題 / 時間區間;30 分起 1 行「標題 開始時間」;不到 30 分不寫字)。
   */
  block?: { placement: TimeEventPiecePlacement; lines: 0 | 1 | 2; startText: string; rangeText: string } | null
  /**
   * 格陣裡的這一段:車道、涵蓋的日子、橫跨幾格、最後一格是不是這一列最右那一格(那格不畫右格線,寬度式子少扣一條)。
   * null = 「+N」清單裡的一列(calendar-layout.ts layoutDay;一筆一列、鋪滿清單寬)。
   */
  grid: { lane: number; covers: string; span: number; endsAtLastColumn: boolean } | null
  /** 這筆事件的顏色(eventColorOf 解析過:事件自己的 → 所屬來源的 → 都沒有 / 認不得 = blue) */
  color: CategoricalColor
  /**
   * 色條(Calendar 的 barOf → calendar-layout.ts calendarEventBar;calendar.spec.md「事件的兩種長相」前綴列【CLICKUP-BAR(定)】):
   * `color` = 色條的顏色(來源色;沒有來源 → 事件的顏色;解析過,認不得 / 都沒有 = blue);`onFill` = 有底色的長相要不要畫(屬於某個來源才畫)。
   * 有時段的透明列一律畫;兩種長相同一套幾何:寬 2、離方塊左 / 上 / 下 2、高 = 方塊高 − 4、圓頭(CALENDAR_BAR_GEOMETRY,BAR-2PX(定))。
   */
  bar: { color: CategoricalColor; onFill: boolean }
  /** 畫在標題前的開始時間(已依 locale / eventTimeFormat 格式化);null = 這一段不畫時間(全天、長條的非起點段、窄寬) */
  time: string | null
  /** 可點時的讀屏名稱(labels.event) */
  name: string
  mode: EventPieceMode
  renderEventTile?: (event: CalendarEvent, segment: CalendarEventSegment) => React.ReactNode
  /** 詳情從這一段 / 這一列開、還開著:維持自己的滑過色(CAT_EVENT_OPEN / CAT_EVENT_NEUTRAL.open / 透明列 --neutral-hover) */
  detailOpen?: boolean
}) {
  const { event } = entry
  // 時間出現 / 消失(窄寬切換)也會改變文字寬,一起當重量的依據
  const { ref: truncationRef, isTruncated } = useTruncated<HTMLSpanElement>({ deps: [event.title, time, block?.lines, block?.startText] })
  const shell = {
    event,
    segment,
    placement: block ? block.placement : grid ? { lane: grid.lane, covers: grid.covers, width: calendarPieceWidth(grid.span, grid.endsAtLastColumn) } : null,
    mode,
    name,
    detailOpen,
  }
  // 「詳情開著」的記號也掛在畫顏色的內層(Tailwind data-[detail-open]: 看元素自己);自訂內容只有外層帶,由 consumer 自己畫
  const openMark = detailOpen ? { 'data-detail-open': '' } : null
  // 色條的顏色(來源 step-6,CAT_ACCENT;neutral 是 --color-neutral-9 —— 只有沒來源的中性灰事件的有時段色條會用到)
  const accentClass = bar.color === 'neutral' ? CAT_EVENT_NEUTRAL.accent : CAT_ACCENT[bar.color]
  // 有底色的長相裡的來源色條(calendar.spec.md「事件的兩種長相」前綴列【CLICKUP-BAR(定)】,幾何【BAR-2PX(定)】= 上方 CALENDAR_BAR_GEOMETRY,
  // 與有時段列的色條同一份):字前面、離方塊左 / 上 / 下各 2、寬 2、圓角;接續段方塊左緣維持直角(user 2026-12-02「還是維持現狀好了？」),色條照樣內縮。
  // 字的左緣照舊離方塊左緣 --calendar-text-inset(8):離左 2 + 色條 2 + 文字自己的左內距 4(--calendar-gap)。**不定位**:色條是畫顏色那一層裡的
  // flex 子項,那一層與色條都不是定位元素 —— 清單列 / 議程列的焦點框往內畫在外層按鈕上(MonthEventPieceShell 的 focus-ring-inset),
  // 定位的那一層會蓋住它(2026-12-01 規格核對實量;量測 scripts/calendar-month-invariant.mjs SS5)。滑過 / 詳情開著 / 唯讀只換底色,色條不變。
  // 裝飾,讀屏不念(aria-hidden)。
  const fillBar = bar.onFill ? (
    <span aria-hidden data-calendar-source-bar={bar.color} className={cn(CALENDAR_BAR_GEOMETRY, accentClass)} />
  ) : null
  if (block && !renderEventTile) {
    // 時間格的方塊(calendar-views.spec.md「事件方塊」):長相 = 月格長條同一組色(CAT_EVENT 淡底 step-1 / 字 step-7 / 滑過 step-2;neutral / 唯讀同長條),
    // 沒有來源的事件沒有色條【WEEK-LOOK(定)】;屬於某個來源時字前面有來源色條(上方 fillBar,同長條【CLICKUP-BAR(定)】;與 WEEK-LOOK 原話的關係
    // calendar-views.spec.md「事件方塊」【AI 解讀】);外層墊不透明底(深色不透出格線,同長條)。字:標題在前(研究第十節);左右內距 8 = 事件列的文字內距。
    // 有色條時那一層改成橫排:色條(離左 / 上 / 下各 2、寬 2)、字那一欄自帶左內距 4(2 + 2 + 4 = 8,字的起點不跳)。
    // 那一層照舊裁切(overflow-hidden):色條內縮後整條落在方塊 4px 圓角裡面,裁切碰不到它,四角對稱(user 2026-12-02「圖一這裡的圓角沒有對稱欸」
    // 那時色條貼邊撐滿、被方塊圓角裁到;BAR-2PX 之後不再發生,量測 SS9)。
    // 不到 30 分不寫字:截斷提示恆可出現(滑過 / 聚焦看完整標題,calendar-views.spec.md「內容」)。
    const blockClass = color === 'neutral'
      ? (mode.readOnly ? CAT_EVENT_NEUTRAL.subtle : cn(CAT_EVENT_NEUTRAL.event, CAT_EVENT_NEUTRAL.open))
      : (mode.readOnly ? CAT_SUBTLE[color] : cn(CAT_EVENT[color], CAT_EVENT_OPEN[color]))
    const lines = block.lines === 2 ? (
      <>
        <div className="flex items-center h-tag-md"><span ref={truncationRef} className="min-w-0 truncate">{event.title}</span></div>
        <div data-calendar-time="" className="truncate">{block.rangeText}</div>
      </>
    ) : block.lines === 1 ? (
      // 字列 24 高、但不超過方塊:半小時方塊只有 24 − 2 − 1 = 21 高,固定 24 會讓字偏下 1.5(2026-11-29 user 審核頁問「是否因為格子太小導致…文字…偏下」)
      <div className="flex items-center h-tag-md max-h-full">
        <span ref={truncationRef} className="min-w-0 truncate">{event.title}<span data-calendar-time="" className="ms-[var(--calendar-gap)]">{block.startText}</span></span>
      </div>
    ) : null
    return (
      <Tooltip open={isTruncated || block.lines === 0 ? undefined : false}>
        <TooltipTrigger asChild>
          <MonthEventPieceShell {...shell} underlay>
            <div {...openMark} data-calendar-block="" className={cn('h-full rounded-[inherit] overflow-hidden text-body font-normal', fillBar ? 'flex pe-[var(--calendar-text-inset)]' : 'px-[var(--calendar-text-inset)]', blockClass)}>
              {fillBar}
              {fillBar ? <div className="min-w-0 flex-1 ps-[var(--calendar-gap)]">{lines}</div> : lines}
            </div>
          </MonthEventPieceShell>
        </TooltipTrigger>
        <TooltipContent>{event.title}</TooltipContent>
      </Tooltip>
    )
  }
  if (renderEventTile) {
    // 自訂內容:外層只 own 位置、命中與鍵盤,不畫滑過、不墊底(它不知道自訂內容的靜止底;calendar.spec.md「renderEventTile 的滑過責任歸屬」)。
    // 第二段起照樣呼叫,segment 帶這一段的延續資訊(isSegmentRepeat = 不是畫面上第一段)。
    // overflow-clip:自訂內容裁在這一段的外形裡(含圓角與斷開端直角)。格子只裁上下、不裁左右(讓長條畫過去),所以「別畫出這一段」由外層負責 ——
    // 回傳比一列高、或比這一段寬又不自己截斷的內容(例:不換行的長字),不裁的話會畫到下一列 / 隔壁格,而且外層是定位元素,
    // 下一列與隔壁格的點擊也被它接走(2026-11-25 規格核對實測:60 高的內容底 190、外層底 154;不換行內容右緣 1133、格右緣 907)。
    // 用 clip 不用 hidden:只裁不捲,外層不會變成捲動容器。外層自己的焦點框(全域 :focus-visible 的 outline)畫在外框外面,不受自己的 overflow 影響。
    // 只加在自訂內容這一支:預設長相的內層與外層同大小、同圓角,本來就不會畫出去;加了反而在圓角上再裁一次、四角各 2–3 個畫素變淡
    //(實測團隊行事曆角落畫素差最多 55 / 255),所以預設長相不加 —— 量測 scripts/calendar-month-invariant.mjs CT1–CT3。
    return <MonthEventPieceShell {...shell} underlay={false} className="overflow-clip">{renderEventTile(event, segment)}</MonthEventPieceShell>
  }
  // 預設長相:事件列 = Tag md(calendar.spec.md「間距」【SPACING(定)】)—— text-body 14px font-normal,字左緣離列左緣 8(兩種長相同一條線)。
  // 被「+N」切開或換週切開的片段一樣畫標題【AI 推導:只剩色塊沒有標題的片段讀不出是哪件事;calendar-layout.ts CalendarEventSegment】。
  // 時間與標題是同一行文字(時間在前,中間隔一個格內空隙 4【AI 推導】):一起截斷、省略號只在行尾 —— 欄寬不夠時先吃標題,時間仍在;
  // 不拆成兩個各自截斷的盒子(那樣時間會被裁成半個字,或標題寬度歸零)。時間的元素帶 data-calendar-time、色條帶 data-calendar-accent(量測用)。
  const isBar = entry.kind === 'bar'
  // 長條的色:可點 = CAT_EVENT(帶滑過 step-2),唯讀 = CAT_SUBTLE(不帶);neutral = CAT_EVENT_NEUTRAL 的同兩鍵。色條 = CAT_ACCENT / CAT_EVENT_NEUTRAL.accent。
  // 詳情開著時維持滑過色:CAT_EVENT_OPEN / CAT_EVENT_NEUTRAL.open(只在可點時;唯讀沒有詳情)
  const barClass = color === 'neutral'
    ? (mode.readOnly ? CAT_EVENT_NEUTRAL.subtle : cn(CAT_EVENT_NEUTRAL.event, CAT_EVENT_NEUTRAL.open))
    : (mode.readOnly ? CAT_SUBTLE[color] : cn(CAT_EVENT[color], CAT_EVENT_OPEN[color]))
  const timeSpan = time === null ? null : (
    // 時間 text-fg-secondary、標題 text-foreground【TIMECOLOR(定)】(長條裡兩者都是類別字色 step-7,同一張表的左欄)
    <span data-calendar-time="" className={cn('me-[var(--calendar-gap)]', !isBar && 'text-fg-secondary')}>{time}</span>
  )
  return (
    // 恆 wrap、未截斷 open={false} 靜默(truncated-text.spec.md always-wrap:條件 wrap 會 remount 丟 RO 訂閱)。
    // 唯讀方塊照樣掛:截斷提示是「資訊揭露」,不是點擊回饋(tooltip.spec.md「截斷文字 → 用 tooltip 顯示完整內容。」不分可不可點)。
    // 用滑鼠關掉詳情後焦點由程式還給這一段:不跳提示由 DS Tooltip 統一處理(程式搬來、不是 :focus-visible 的焦點不開;
    // ../../patterns/element-anatomy/truncated-text.spec.md「A11y 預設」),本檔不另寫。
    <Tooltip open={isTruncated ? undefined : false}>
      <TooltipTrigger asChild>
        {/* 墊底只在格陣裡(蓋住格線);清單裡沒有格線,長條直接疊在浮層底上【AI 推導】 */}
        <MonthEventPieceShell {...shell} underlay={isBar && grid !== null}>
          {isBar ? (
            // 長條(左欄):類別淡底 + 字 step-7,可點時滑過 step-2(CAT_EVENT)、唯讀不帶滑過(CAT_SUBTLE)【維持 U10】;屬於某個來源時字前面有來源色條(上方 fillBar【CLICKUP-BAR(定)】)。
            // 文字左右內距 8 用 Tag 的兩層結構表示(外層 4 + 文字 4,同 tag.tsx 的 size md 與 data-tag-text 那兩層),兩層都讀 --calendar-gap;
            // 有色條時色條佔外層左邊那 4(離左 2 + 寬 2,外層左內距 0),字的起點一樣是 8。
            // 顏色畫在內層(圓角跟外層 rounded-[inherit]):外層是長條墊底那一層(深色主題不透出格線),內層疊類別淡底與滑過。
            <div {...openMark} className={cn('flex items-center h-full rounded-[inherit] text-body font-normal', fillBar ? 'pe-[var(--calendar-gap)]' : 'px-[var(--calendar-gap)]', barClass)}>
              {fillBar}
              <span ref={truncationRef} className="min-w-0 truncate px-[var(--calendar-gap)]">{timeSpan}{event.title}</span>
            </div>
          ) : (
            // 有時段(右欄):透明列(permanent transparent,只在滑過 / 焦點時看得見 rounded-md 的形狀),可點時滑過 = 透明底的配對 --neutral-hover
            //(color.spec.md「Hover 換色配對總則」;瞬間切換、不做過渡【維持 U2】);唯讀不亮(游標由外層給)。
            // 左側色條佔 Tag 的「Tag px」那 4(離左 2 + 寬 2,calendar-geometry.ts)、後接列內間隔 4(gap,=「Text px」)→ 字左緣 8,
            // 與長條同一條線(calendar.spec.md「間距」有時段的色條列;修 2026-11-25 前有色條的字右偏 3px)。
            // 幾何與有底色的來源色條同一份(CALENDAR_BAR_GEOMETRY:離列左 / 上 / 下各 2、寬 2、高 = 列高 − 4、圓角)【BAR-2PX(定),
            // 2026-12-02 取代 BAR(定) 的「字高、上下置中」】;顏色 = 來源 step-6(色條永遠代表來源【CLICKUP-BAR(定)】;沒有來源 → 事件的顏色,
            // CAT_ACCENT;neutral 是 --color-neutral-9)。有沒有底色只差在底色。裝飾,讀屏不念(aria-hidden)。
            <div {...openMark} className={cn('flex items-center h-full rounded-[inherit] gap-[var(--calendar-gap)] pe-[var(--calendar-text-inset)] text-body font-normal', !mode.readOnly && 'hover:bg-neutral-hover data-[detail-open]:bg-neutral-hover')}>
              <span aria-hidden data-calendar-accent="" className={cn(CALENDAR_BAR_GEOMETRY, accentClass)} />
              <span ref={truncationRef} className="min-w-0 truncate text-foreground">{timeSpan}{event.title}</span>
            </div>
          )}
        </MonthEventPieceShell>
      </TooltipTrigger>
      <TooltipContent>{event.title}</TooltipContent>
    </Tooltip>
  )
}

/** `moreLabel` 的預設:一律「+N」【C6】(2026-11-26 前是 `+N more` —— 中文月曆裡唯一一句英文;FullCalendar 極窄時也只顯示「+2」) */
const defaultMoreLabel = (count: number) => `+${count}`

/**
 * 日期框與週數框共用的盒:高 = 列高單位、寬至少列高單位(24 × 24 起,--tag-height-md),內容上下左右置中
 *(calendar.spec.md「間距」日期框列;週數框同此【WEEKNUM-BOX(定)】)。兩邊讀同一個字串 → 週數框與日期框不會各長各的。
 */
const DATE_BOX_LAYOUT = 'inline-flex items-center justify-center h-tag-md min-w-tag-md'

const Calendar = React.forwardRef<HTMLDivElement, CalendarProps>(function Calendar({
  referenceDate: referenceDateProp,
  defaultReferenceDate,
  onReferenceDateChange,
  today: todayProp,
  events = [],
  eventSources,
  eventSourceVisibility,
  readOnlyEvents,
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
  loading = false,
  flush = false,
  titleAs: TitleTag = 'h2',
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
  // labels 逐鍵合併(同 DataTable resolveDataTableLabels):字串鍵與函式鍵都是三層(2026-12-01 起 I18nProvider 也收函式)。
  const { t } = useI18n()
  const labels: CalendarLabels = React.useMemo(() => resolveCalendarLabels(labelsOverride, t), [labelsOverride, t])
  const prevAriaLabel = prevAriaLabelProp ?? t('calendar', 'previous', '上個月') // i18n-allow: DS 預設
  const nextAriaLabel = nextAriaLabelProp ?? t('calendar', 'next', '下個月') // i18n-allow: DS 預設
  const navAriaLabel = navAriaLabelProp ?? t('calendar', 'navigation', '行事曆月份導覽') // i18n-allow: DS 預設
  const todayLabel = todayLabelProp ?? t('calendar', 'today', '今天') // i18n-allow: DS 預設
  const createLabel = createLabelProp ?? t('calendar', 'create', '新事件') // i18n-allow: DS 預設
  // 外框跟著貼邊走(calendar.spec.md「外殼」):不貼邊 = 一定有框、貼邊 = 一定沒框;四種檢視讀同一個值
  const framed = !flush
  // ── 檢視(calendar-views.spec.md「API」):受控 / 非受控同慣例;不在 views 裡或停用了 → 開發期警告、畫第一個沒停用的 ──
  // views 的一項可帶停用與原因(BL-096):viewOptions = 照畫在切換裡的全部(含停用),enabledViews = 切得過去的那幾種。
  const viewOptions = resolveCalendarViewOptions(views.length > 0 ? views : DEFAULT_VIEWS)
  const shownViews = viewOptions.map((item) => item.view)
  const enabledViews = viewOptions.filter((item) => !item.disabled).map((item) => item.view)
  // 全部停用 = 違反「停用項不得是目前的值」的契約;仍畫第一項、不讓畫面空掉(開發期警告見下)
  const firstEnabledView = enabledViews[0] ?? shownViews[0]
  const [internalView, setInternalView] = React.useState<CalendarView>(() => defaultView ?? firstEnabledView)
  const requestedView = viewProp ?? internalView
  const view: CalendarView = enabledViews.includes(requestedView) ? requestedView : firstEnabledView
  if (process.env.NODE_ENV !== 'production' && view !== requestedView) {
    console.warn(`[Calendar] view「${requestedView}」不在 views(${shownViews.join(' / ')})裡或已停用,先畫「${view}」。`)
  }
  const setView = (next: CalendarView) => {
    if (viewProp === undefined) setInternalView(next)
    onViewChange?.(next)
  }
  // 議程天數:小於 1 或不是數字當 1(一次至少一天)
  const agendaDays = Number.isFinite(agendaDayCount) ? Math.max(1, Math.floor(agendaDayCount)) : 7
  // 可點與否只看明示的 readOnlyDates / readOnlyEvents(M23(f);型別層保證沒宣告唯讀時回調一定在,
  // 見 CalendarDateCellProps / CalendarEventTileProps)。
  const datesInteractive = !readOnlyDates
  // 「這一筆唯讀」只用這一支判斷(M37:直接量性質 = 整個月曆的事件唯讀 readOnlyEvents,或這一筆唯讀 event.readOnly):
  // 唯讀 = 不是按鈕、不亮、不進格內導覽、點了什麼都不發生(calendar.spec.md「日期格與事件方塊:可點或唯讀」)。
  // 可點時:三擇一(CalendarEventTileProps),分支只看明示的欄位 —— 開不開內建詳情(openDetail,下方「事件詳情浮層」)只問
  // calendar-layout.ts calendarEventOpensDetail(有 eventDetail、而且 shouldOpenDetail 沒有把這一筆排除);其餘一律交 onEventClick ——
  // 型別層保證這時它一定在(只有 onEventClick,或帶 shouldOpenDetail 時必填;M23(f) 不看回調在不在)。
  // 來源(calendar.spec.md「來源」,BL-112):事件以 eventSourceId 指向 eventSources 的一筆;唯讀與顏色只經 calendar-layout.ts 的純函式判
  // (calendarEventIsReadOnly / calendarEventColor / calendarEventBar;判定表 scripts/test-calendar-layout.mjs S1–S4、S6)。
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
  const eventModeOf = (event: CalendarEvent): EventPieceMode =>
    calendarEventIsReadOnly(event, eventSourceOf(event), readOnlyEvents)
      ? { readOnly: true }
      : { readOnly: false, onEventClick: calendarEventOpensDetail(event, Boolean(eventDetail), shouldOpenDetail) ? openDetail : (onEventClick as NonNullable<typeof onEventClick>) }
  const resolvedToday = todayProp ?? new Date()
  // Controlled / uncontrolled refDate
  const [internalRef, setInternalRef] = React.useState<Date>(
    () => new Date((defaultReferenceDate ?? resolvedToday).getTime()),
  )
  const refDate = referenceDateProp ?? internalRef
  const setRefDate = React.useCallback(
    (next: Date) => {
      if (referenceDateProp === undefined) setInternalRef(next)
      onReferenceDateChange?.(next)
    },
    [referenceDateProp, onReferenceDateChange],
  )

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
  // 每一週:看得見的日子(隱藏週末時少那幾天)+ 週數(用這一週的第一天算,被藏的那天也算 —— 週數是整週的)。
  // 事件版面(車道、長條、切段)只吃看得見的日子:只落在被藏日子的事件不畫、不佔車道,跨過被藏日子的長條在那裡切段(calendar.spec.md「隱藏週末」)。
  const weeks = React.useMemo(
    () => Array.from({ length: weekCount }, (_, i) => {
      const all = days.slice(i * 7, i * 7 + 7)
      return {
        visibleDays: all.filter(isShown),
        number: showWeekNumbers ? getWeek(all[0], { weekStartsOn: resolvedWeekStartsOn, firstWeekContainsDate: firstWeekMinDays }) : null,
      }
    }),
    [days, weekCount, isShown, showWeekNumbers, resolvedWeekStartsOn, firstWeekMinDays],
  )

  // Intl.DateTimeFormat 的建構子貴:每個格式依 locale 各 memo 一次,render 時只呼叫 .format()(cheap)。
  // 2026-11-25 前星期名在 map 裡每一天 new 一個(稽核 D19-j),這裡的註解卻寫「已 memo」—— 已改成真的 memo。
  // 星期:看得見的字用 short(zh-TW「週日」),讀屏名稱用 long(「星期日」,calendar.spec.md「A11y 預設」columnheader 名稱用完整星期名);
  // narrow(「日」)給窄寬度(calendar.spec.md「窄寬度」)。1 號:{ month: 'short', day: 'numeric' }(zh-TW「7月1日」,Q15(定))。
  // 日期停靠點的讀屏名稱:{ dateStyle: 'full' }(zh-TW「2026年7月15日 星期三」,calendar.spec.md「A11y 預設」)。
  const formatters = React.useMemo(
    () => ({
      monthTitle: new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'long' }),
      weekdayShort: new Intl.DateTimeFormat(locale, { weekday: 'short' }),
      weekdayLong: new Intl.DateTimeFormat(locale, { weekday: 'long' }),
      weekdayNarrow: new Intl.DateTimeFormat(locale, { weekday: 'narrow' }),
      monthDay: new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric' }),
      fullDate: new Intl.DateTimeFormat(locale, { dateStyle: 'full' }),
      // 「+N」清單的標題(calendar.spec.md「「+N」清單浮層」外殼【AI 推導】;zh-TW「7月15日 週三」,月日與星期之間有沒有空白隨 ICU 版本變)
      listTitle: new Intl.DateTimeFormat(locale, { month: 'long', day: 'numeric', weekday: 'short' }),
      // 日檢視的工具列標題 = 年月日、不寫星期(zh-TW「2026年7月15日」;calendar-views.spec.md「工具列」標題【TITLE-MONTH(定)】)。
      // 週 / 議程的標題用上面的 monthTitle(同月 = 一個月份;跨月 = 月份區間,字樣與單一月份標題一致:calendar-layout.ts calendarMonthRangeText;
      // 寫哪一種:calendarPeriodTitle)
      dayTitle: new Intl.DateTimeFormat(locale, { dateStyle: 'long' }),
    }),
    [locale],
  )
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
  const periodTitleKind = view === 'month' ? null : calendarPeriodTitle(view, periodDays, refDate)
  const periodTitle = periodTitleKind === null
    ? monthTitle
    : periodTitleKind.kind === 'day'
      ? formatters.dayTitle.format(periodTitleKind.date)
      : periodTitleKind.kind === 'month'
        ? formatters.monthTitle.format(periodTitleKind.date)
        : calendarMonthRangeText(formatters.monthTitle, periodTitleKind.start, periodTitleKind.end)
  // 事件的時間與日期(calendar.spec.md「資料語意」時間顯示、「A11y 預設」事件列名稱):同上,依 locale 與 eventTimeFormat 各 memo 一次。
  // eventTimeFormat 常是 consumer 每次 render 新寫的物件字面值 → 以內容(JSON)當相依,內容沒變就不重建 formatter。
  const eventTimeFormatKey = JSON.stringify(eventTimeFormat ?? DEFAULT_EVENT_TIME_FORMAT)
  const eventFormatters = React.useMemo(
    () => ({
      time: new Intl.DateTimeFormat(locale, JSON.parse(eventTimeFormatKey) as Intl.DateTimeFormatOptions),
      // 長條讀屏名稱的起訖日期(zh-TW「7月20日」);不用 formatRange:zh-TW 的區間會換成「7/20至7/22」數字樣式、與單日「7月3日」不一致(Node 24 實測)
      date: new Intl.DateTimeFormat(locale, { month: 'long', day: 'numeric' }),
    }),
    [locale, eventTimeFormatKey],
  )
  // 詳情時間欄的寫法(DatePicker.Range `formatOptions`;平常經 `formatRange` 同一天自動合併【TIMEFIELD(定)】,編輯中的兩端也傳同一份):
  //   日期段 = DatePicker 的預設日期寫法(DATE_RANGE_DEFAULT_DATE_OPTIONS,兩位數月日;ICU 在區間丟掉的零由 range-format.ts 補回);
  //   時間段 = 月格同一份 eventTimeFormat(預設 zh-TW「上午10:00」)—— 同一個畫面只有一種寫法(月格、詳情平常、詳情編輯中)。
  //   DATE-TIME(定)2026-11-26:日期一律補零、時間 12 / 24 跟語系(eventTimeFormat 是本元件的覆寫參數)。
  //   eventTimeFormat 用 timeStyle 時不能和年月日欄位混寫(Intl 規定)→ 日期段改 dateStyle short(語系自己的數字日期,不保證補零),
  //   同一套「consumer 寫了就照它」。
  //   日期段可由 eventDateFormat 換(2026-11-29 BL-069,產品回報:英文介面要 2026/11/30;calendar.spec.md「事件詳情浮層」時間欄):
  //   formatOptions 只取日期欄位(pickDateSegment)、取代 DatePicker 預設;locale 管整串字(一個 Intl 格式化器排日期與時間,formatRange 才能合併同一天)。
  //   反過來的衝突同一條處理【AI 推導】:日期段寫 dateStyle、時間段寫欄位 → 時間段改 timeStyle short(保留 hour12 / hourCycle,Intl 准兩者並用)。
  //   沒傳 eventDateFormat 時三條路徑與 2026-11-29 前逐字相同(dateOptions = DATE_RANGE_DEFAULT_DATE_OPTIONS、語系 = locale)。
  const eventDateFormatKey = JSON.stringify(eventDateFormat?.formatOptions ?? null)
  const detailLocale = eventDateFormat?.locale ?? locale
  // 日期段寫法(函式,BL-095):詳情時間欄(DatePicker.Range `format`)與議程滿 24 小時那幾列都換成它寫的日期段;其餘的字照 detailLocale
  const detailDateFormat = eventDateFormat?.format
  const detailReadFormat = React.useMemo(() => {
    const timeFormat = JSON.parse(eventTimeFormatKey) as Intl.DateTimeFormatOptions
    const custom = JSON.parse(eventDateFormatKey) as Intl.DateTimeFormatOptions | null
    // 沒寫任何日期欄位(例:只傳了時分)= 日期段照 DatePicker 預設,不讓 Intl 退回它自己的預設寫法
    const picked = custom ? pickDateSegment(custom) : null
    const dateOptions: Intl.DateTimeFormatOptions = picked && Object.keys(picked).length > 0 ? picked : { ...DATE_RANGE_DEFAULT_DATE_OPTIONS }
    const usesStyle = 'timeStyle' in timeFormat || 'dateStyle' in timeFormat
    const dateStyle = dateOptions.dateStyle
    const timed: Intl.DateTimeFormatOptions = usesStyle
      ? { dateStyle: dateStyle ?? 'short', ...timeFormat }
      : dateStyle
        ? { dateStyle, timeStyle: 'short', ...(timeFormat.hour12 !== undefined && { hour12: timeFormat.hour12 }), ...(timeFormat.hourCycle !== undefined && { hourCycle: timeFormat.hourCycle }) }
        : { ...dateOptions, ...timeFormat }
    return { timed, allDay: dateOptions }
  }, [eventTimeFormatKey, eventDateFormatKey])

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
  // 星期列與週列是兩個格陣容器(星期列在捲動區外),兩邊讀同一個字串 → 欄寬一致;週數欄寬 = --calendar-week-number-w(calendar-geometry.ts)。
  const gridTemplateColumns = `${showWeekNumbers ? 'var(--calendar-week-number-w) ' : ''}repeat(${weekdays.length}, minmax(0, 1fr))`

  // ── 量欄寬與格高(calendar.spec.md「窄寬度」:斷點看欄寬、不看視窗寬;「每格筆數與「+N」」:k 依格高)───────────────────
  // ResizeObserver 掛在週列格陣上;量一個日期格的外框(各週等高、各欄等寬,量一格就夠):寬 = 欄寬(含它自己的右格線),高 = 格高(含自己的底線)。
  // 欄是 minmax(0, 1fr)、列是 minmax(格最小高, 1fr):容器有高時兩者都只跟著容器走,不被內容撐 → 旗標與 k 不會來回跳。
  // 欄的組成(隱藏週末、週數欄)或週數(4–6 週)變了,格陣本身不一定變大小、觀察者不會叫,所以隨 gridTemplateColumns / weekCount 重掛並當場量一次。
  // useLayoutEffect:第一次量在畫面出來之前,窄容器不會先閃一下寬版的字、矮格子不會先畫出放不下的列。
  // 量版面尺寸、不量畫面尺寸(calendar.spec.md「窄寬度」:斷點看欄寬;「每格筆數」:k 看格高):Dialog / Popover 開場縮放時
  // getBoundingClientRect 會少算(欄寬 62 在 scale(0.95) 下量到 58.9 → 誤判成窄),縮放結束觀察者不再叫 —— 量法唯一住處 lib/layout-box.ts。
  // k 與上一次相同時 setState 不重畫(React 對同值 bail out)—— 容器高度在兩個整數 k 之間變動時元件不重畫。
  const weeksGridRef = React.useRef<HTMLDivElement | null>(null)
  const [columnWidth, setColumnWidth] = React.useState<number | null>(null)
  // 還沒量到(SSR / 第一次 render 之前)= 不限,全部畫出來
  const [maxRows, setMaxRows] = React.useState<number>(Infinity)
  React.useLayoutEffect(() => {
    const grid = weeksGridRef.current
    if (!grid) return
    const measure = () => {
      const cell = grid.querySelector<HTMLElement>('[role="gridcell"]')
      if (!cell) return
      const size = layoutBorderBox(cell)
      setColumnWidth(size.width)
      // k 的算式住在 calendar-geometry.ts(與 CSS 讀同一批常數,M17);傳給 layoutMonth 的 maxRows 只有這一個來源
      setMaxRows(calendarRowsThatFit(size.height))
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(grid)
    return () => observer.disconnect()
    // view:切到週 / 日 / 議程時月格陣卸載(觀察的是舊元素),切回月檢視要對新掛上的格陣重新量、重新觀察(calendar-views.spec.md「工具列」檢視切換)
  }, [gridTemplateColumns, weekCount, view])
  // 窄:星期縮一字、1 號只顯示「1」(有時段列拿掉時間在事件長相那一包接同一個旗標)。還沒量到(SSR / 第一次 render)= 寬版。
  const narrow = columnWidth !== null && columnWidth <= CALENDAR_NARROW_COLUMN_MAX_PX

  // 日期框裡的字:每月 1 號(含前後月溢出的那幾格)帶月份「7月1日」,其他日子只寫數字【Q15(定)】;窄的時候 1 號也只寫「1」【總帳更正 #8】。
  // 平日不走 Intl:zh-TW 的 { day: 'numeric' } 會出「1日」(實測),數字直接用 getDate()。
  const dayLabel = (date: Date) => (date.getDate() === 1 && !narrow ? formatters.monthDay.format(date) : String(date.getDate()))

  // 一段事件畫在標題前的時間與讀屏名稱(calendar.spec.md「事件的兩種長相」內容列、「資料語意」時間顯示、「A11y 預設」事件列):
  //   時間 = 開始時間,畫在有時段事件(kind 'timed')的標題前;滿 24 小時的有時段長條只畫在含真起點的那一段(segment.isStart)【AI 推導】;
  //   全天不畫;窄的時候都不畫(calendar.spec.md「窄寬度」(1);同一個 narrow 旗標)。
  //   名稱 = labels.event(標題, when, 全天):有時段 when = 開始時間(與畫面同一個格式),長條 when = 起訖日期(畫出來的第一天 – 最後一天,一天就一個日期);
  //   窄寬不影響名稱(同日期停靠點,讀屏名稱照舊)。
  //   「+N」清單裡(inList)不看窄寬:清單寬 ≥ Popover 預設寬,窄寬只影響格陣裡的列。
  const eventText = (entry: CalendarLayoutPiece<CalendarEvent>['entry'], segment: CalendarEventSegment, inList = false) => {
    const startTime = eventFormatters.time.format(entry.start)
    const showsTime = (inList || !narrow) && (entry.kind === 'timed' || (!entry.allDay && segment.isStart))
    const first = eventFormatters.date.format(entry.firstDay)
    const last = eventFormatters.date.format(entry.lastDay)
    const when = entry.kind === 'timed' ? startTime : first === last ? first : `${first} – ${last}`
    return { time: showsTime ? startTime : null, name: labels.event(entry.event.title, when, entry.allDay) }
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

  // ── Grid 鍵盤(APG Data Grid;2026-09-24 補實作)───────────────────────────
  // 本元件宣告 role="grid" 就必須真的實作那套鍵盤 —— 只寫角色不接方向鍵 = 對輔助科技的空頭承諾
  //(SSOT:`ds-canonical/references/keyboard-model-canonical.md`「鐵律」)。按鍵表的逐字出處與
  // 每一條的取捨理由寫在 `calendar.spec.md`「A11y 預設」,此處不重述第二份。
  //
  // 模型 = roving tabindex(不是 aria-activedescendant):格內那顆日期 <button> 是真焦點,
  // SR 因此會報「按鈕」。APG 逐字:「A cell contains one widget whose operation does not require
  // arrow keys and grid navigation keys set focus on that widget. Examples of such widgets include
  // link, button, ...」;參考實作 APG Date Picker Dialog 的 setFocusDay() 也是 dayNode.tabIndex = -1 /
  // 命中日 = 0。
  const gridRef = React.useRef<HTMLDivElement | null>(null)
  const pendingFocusIso = React.useRef<string | null>(null)
  const [focusedDateState, setFocusedDateState] = React.useState<Date | null>(null)

  // Tab 進來時停在哪一天:今天在這個月就是今天,否則這個月 1 號
  //(APG Date Picker Dialog 範例:「If no date has been selected, places focus on the current date.」)。
  // 相依用「今天 00:00 的毫秒數」(primitive),不用 resolvedToday 物件:沒傳 `today` 時它每次 render 都是
  // 新的 new Date(),拿物件當相依 = memo 每次都重算(eslint exhaustive-deps 抓的就是這個)。
  // 不把 new Date() 包進 useMemo 凍在掛載時:行事曆分頁常掛好幾天,跨過午夜「今天」的 pill、Today 鈕目標
  // 都要在下一次 render 跟著走(react-day-picker 9.14 DayPicker.js:131 同樣每次 render 重取 today)。
  const todayDayMs = startOfDay(resolvedToday).getTime()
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

  // 換月那一步的目標鈕是下一次 render 才存在,所以焦點在 render 後、paint 前補上。
  React.useLayoutEffect(() => {
    const iso = pendingFocusIso.current
    if (iso === null) return
    pendingFocusIso.current = null
    gridRef.current?.querySelector<HTMLElement>(`[data-calendar-day="${iso}"]`)?.focus()
  })

  const moveFocusToDay = React.useCallback(
    (next: Date) => {
      const target = startOfDay(next)
      setFocusedDateState(target)
      // 落在已畫出來的格(含 outside day)→ 月份不動;掉出格陣才換月,
      // 換完月它必定被畫出來 → 「跨月移動時焦點落到正確的那一天」恆成立。
      if (!isRendered(target)) setRefDate(target)
      pendingFocusIso.current = format(target, 'yyyy-MM-dd')
    },
    [isRendered, setRefDate],
  )

  // 一格的「日期停靠點」:日期格可點時是格內的日期數字鈕,唯讀時是格子本身(見下方 gridcell 的註解)。
  // 兩種都掛 `data-calendar-day`;querySelector 不含自己,所以先看格子本身。
  const dayStopOf = (cell: HTMLElement) =>
    cell.matches('[data-calendar-day]') ? cell : cell.querySelector<HTMLElement>('[data-calendar-day]')
  // 某一天的格內 widget(可點的事件列 / 長條),依車道由上而下。**依日子查,不只查格子自己的子孫**:跨日長條的 DOM 只放在它這一週
  // 第一個看得見的日子(calendar.spec.md「跨日長條」實作備註),從它涵蓋的其他日子進格也要走得到它(「A11y 預設」格內那段);
  // 每一段帶 data-calendar-covers(涵蓋的日子)與 data-calendar-lane(車道)。唯讀的列沒有 data-calendar-tile,不在裡面。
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

  // ── 「+N」清單開在哪一天(calendar.spec.md「「+N」清單浮層」)──────────────────────────────────────────────
  // 狀態放在 Calendar 本體、不放在「+N」裡:清單開著時格子變高(視窗、容器、密度),k 重算後那一格不再溢出、「+N」卸載 ——
  // Popover 根若跟著「+N」卸載,清單會被關掉(實作前 POC 的情況)。所以「這一格溢出」或「清單開在這一天」都畫 Popover 根,
  // 清單留到使用者關掉為止(關掉時「+N」已不在 → 焦點回這一天的日期停靠點,calendar-more-list.tsx onCloseAutoFocus)【AI 推導】。
  // 同一時間最多開一天(開另一天 = 換)。換月後那一天不在格陣裡 → 沒有格子、Popover 一起卸載。
  const [moreListDay, setMoreListDay] = React.useState<string | null>(null)

  // ── 事件詳情浮層(calendar.spec.md「事件詳情浮層」;外殼與欄位 ./calendar-event-detail.tsx)──────────────────────────────
  // 只記「開的是哪一筆、錨在哪、從哪裡開」;事件本身一律依 id 從當下的 events 取最新那一筆(元件不存事件,calendar.spec.md「禁止事項」第 2 條)。
  //   anchor = 交給 PopoverAnchor 的虛擬錨點(換錨點 = 換物件,Radix 才重算);opener = 打開它的那一段 / 那一列(焦點歸還、維持滑過色);
  //   originIso = 打開時是哪一天(打開它的元素與事件新位置都不在時,焦點回這一天的停靠點);host = 從格陣或「+N」清單開的。
  type DetailTarget = { eventId: string; anchor: CalendarDetailAnchor; opener: HTMLElement; originIso: string | null; host: 'grid' | 'list' }
  const [detailTarget, setDetailTarget] = React.useState<DetailTarget | null>(null)
  // 關閉的那一刻 detailTarget 已是 null,焦點歸還與卸載時的提交(InlineEdit 卸載仍在編輯 = 提交)讀這一份最後的目標
  const lastDetailTargetRef = React.useRef<DetailTarget | null>(null)
  if (detailTarget) lastDetailTargetRef.current = detailTarget
  // 切成全天前記下的時間(UI 記憶,不是事件資料;期限 = Calendar 存活期間【AI 推導】;calendar-layout.ts CalendarRememberedTimes)
  const rememberedTimesRef = React.useRef(new Map<string, CalendarRememberedTimes>())
  // 「從最新那一筆算」:就地編輯的提交可能晚一拍(blur 的 rAF、點外面的 setTimeout、卸載),讀 ref 不讀 render 當下的閉包
  const latestNormalizedRef = React.useRef(normalizedEvents)
  latestNormalizedRef.current = normalizedEvents
  const latestOfDetail = () => {
    const target = lastDetailTargetRef.current
    return target ? latestNormalizedRef.current.find((entry) => entry.event.id === target.eventId) ?? null : null
  }

  // 點事件(滑鼠點與格內導覽的 Enter / Space 同一條,MonthEventPieceShell 交出被點的元素):
  //   本檔只給錨點,開向不在這裡算 —— 詳情一律照 DS 子選單擺法先開右側、放不下由碰撞翻左(calendar.spec.md「事件詳情浮層」位置
  //   【DT-DIRECTION(定)】,calendar-event-detail.tsx;2026-11-26 前這裡依「那一天在星期的哪一半」朝格陣中央開,已撤);
  //   格陣裡 = 錨在被點的那一段;originIso(焦點後備)= 進格那一天(滑鼠按下的那一天 / F2 進來的那一天),不在這一段裡取第一天;
  //   清單裡 = 左右取清單外框、上下取那一列(水平貼著清單外緣、垂直對齊那一列),錨點元素 = 那一列(lib/overlay-nesting.ts 才認得「從清單開出來的」,清單不關)。
  const openDetail = (event: CalendarEvent, { anchor }: { anchor: HTMLElement }) => {
    const list = anchor.closest<HTMLElement>('[data-calendar-more-list]')
    const covers = anchor.getAttribute('data-calendar-covers')?.split(' ') ?? []
    const entry = entryDayRef.current
    const iso = list ? list.getAttribute('data-calendar-more-list') : (entry !== null && covers.includes(entry) ? entry : covers[0] ?? null)
    setDetailTarget({ eventId: event.id, anchor: createDetailAnchor(anchor, list), opener: anchor, originIso: iso, host: list ? 'list' : 'grid' })
  }
  const detailNormalized = detailTarget ? normalizedEvents.find((entry) => entry.event.id === detailTarget.eventId) ?? null : null
  // 時間欄的值依 start / end 字面 memo:同一筆沒改就是同一個陣列(InlineEdit 以參照比對草稿有沒有變,每次新陣列會被當成改過)
  const detailRangeKey = detailNormalized ? detailRangeOf(detailNormalized).join('|') : null
  // 陣列只隨字面變(events 換了別筆、父層重畫都不換陣列;編輯中換陣列會讓沒改的草稿被當成改過)
  const detailRange = React.useMemo(() => (detailRangeKey === null ? null : (detailRangeKey.split('|') as [string, string])), [detailRangeKey])
  const detailEntry = React.useMemo<CalendarEventDetailEntry<CalendarEvent> | null>(
    () => (detailNormalized && detailRange ? { event: detailNormalized.event, allDay: detailNormalized.allDay, range: detailRange } : null),
    [detailNormalized, detailRange],
  )
  // 事件不在了(產品刪掉 / 換了 id)→ 關掉;打開它的那一段被換掉(改了日期、換週、清單那一列卸載)→ 新位置在畫面上就跟過去(換一個新錨點),
  // 不在就留在原位(錨點回上一次量到的矩形,calendar-event-detail.tsx createDetailAnchor)
  // 依賴 = 會讓那一段 / 那一列換掉或消失的每一個來源:目標本身、這一筆的最新資料(events 換了)、清單開在哪一天(清單那一列)、
  // 事件版面(週、量到的 k、語系變了,方塊重排或收進「+N」)。其他重畫不會換掉 DOM,不必重查(2026-11-26 前無依賴 = 每次重畫都跑)。
  React.useLayoutEffect(() => {
    if (!detailTarget) return
    if (!detailNormalized) { setDetailTarget(null); return }
    if (detailTarget.opener.isConnected) return
    const id = CSS.escape(detailTarget.eventId)
    const inList = detailTarget.host === 'list' && moreListDay !== null
      ? document.querySelector<HTMLElement>(`[data-calendar-more-list="${moreListDay}"] [data-calendar-event-id="${id}"]`)
      : null
    const next = inList ?? gridRef.current?.querySelector<HTMLElement>(`[data-calendar-tile][data-calendar-event-id="${id}"]`) ?? null
    if (next) {
      const list = next.closest<HTMLElement>('[data-calendar-more-list]')
      setDetailTarget({ ...detailTarget, opener: next, anchor: createDetailAnchor(next, list), host: list ? 'list' : 'grid' })
    }
  }, [detailTarget, detailNormalized, moreListDay, monthLayout])
  const closeDetail = () => setDetailTarget(null)
  // 焦點歸還(calendar.spec.md「事件詳情浮層」Esc / 點外面):回打開它的那一列 / 那一段;它不在了 → 事件新位置的方塊,再不在 → 原日期的停靠點。
  // 指標在外面關的不搶焦點(returnFocusToOpener 的非 modal 規則)。
  const handleDetailCloseAutoFocus = (e: Event) => {
    const target = lastDetailTargetRef.current
    if (!target) return
    returnFocusToOpener(e, target.opener, {
      noTrigger: true,
      fallback: () =>
        gridRef.current?.querySelector<HTMLElement>(`[data-calendar-tile][data-calendar-event-id="${CSS.escape(target.eventId)}"]`)
        ?? (target.originIso ? dayStopByIso(target.originIso) : null),
    })
  }
  const handleDetailChange = (patch: CalendarEventPatch) => {
    const latest = latestOfDetail()
    if (latest && eventDetail) eventDetail.onEventChange(latest.event, patch)
  }
  const handleToggleAllDay = (nextAllDay: boolean) => {
    const latest = latestOfDetail()
    if (!latest || !eventDetail || latest.allDay === nextAllDay) return
    const id = latest.event.id
    const { patch, remember } = toggleAllDayPatch(latest, nextAllDay, rememberedTimesRef.current.get(id))
    if (remember) rememberedTimesRef.current.set(id, remember)
    else if (!nextAllDay) rememberedTimesRef.current.delete(id)
    eventDetail.onEventChange(latest.event, patch)
  }
  const detailOpenIn = (host: 'grid' | 'list', id: string) => detailTarget !== null && detailTarget.host === host && detailTarget.eventId === id

  const handleGridKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement | null
    const cell = target?.closest<HTMLElement>('[role="gridcell"]')
    if (!target || !cell) return
    // 格內 widget = 可點的事件方塊或「+N」(「+N」的那一天就是 data-calendar-more 的值)
    const tile = target.closest<HTMLElement>('[data-calendar-tile], [data-calendar-more]')

    // ── 格內模式:grid navigation 已停用,方向鍵改在格內的 widget 之間走 ──
    // APG「Editing and Navigating Inside a Cell」逐字:「Right Arrow or Down Arrow: If the cell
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
    // 慣例,這裡取不會互相蓋掉的那一組。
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
    switch (event.key) {
      case 'ArrowRight':
        next = nearestShownDay(addDays(current, 1), 1, isShown)
        break
      case 'ArrowLeft':
        next = nearestShownDay(addDays(current, -1), -1, isShown)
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
    moveFocusToDay(next)
  }

  // 「今天」:跳到今天所在的月,鍵盤停靠點也搬到今天(calendar.spec.md「工具列」‹ › 與「今天」條)。
  // 只搬 roving tabindex 的停靠點、不搶 DOM 焦點(焦點留在「今天」鈕,下一次 Tab 進格陣才停在今天)。
  // 2026-11-25 前只換月:停靠點只有「舊值掉出格陣」才回落今天,舊值若仍畫在今天那個月的格陣裡(含溢出日),按了「今天」停靠點還在舊日子。
  const handleToday = () => {
    setRefDate(new Date(resolvedToday.getTime()))
    // 今天被藏(隱藏週末)時停在同一週下一個看得見的日子、沒有就前一個,同 Tab 進來的規則(shownDayNearToday)
    setFocusedDateState(shownDayNearToday(startOfDay(resolvedToday), isShown, resolvedWeekStartsOn))
    // 週 / 日的停靠點由 TimeGridView 自己記;換一個號碼 = 回到預設(今天那一欄的 scrollTime 那一格)
    setTodayNonce((n) => n + 1)
  }
  // ‹ ›(calendar-views.spec.md「工具列」‹ ›,D3):月 ±1 個月、週 ±1 週、日 ±1 天、議程 ±agendaDays 天
  const stepPeriod = (direction: 1 | -1) => {
    if (view === 'month') setRefDate(direction === 1 ? addMonths(refDate, 1) : subMonths(refDate, 1))
    else if (view === 'week') setRefDate(addWeeks(refDate, direction))
    else setRefDate(addDays(refDate, direction * (view === 'agenda' ? agendaDays : 1)))
  }
  const handlePrev = () => stepPeriod(-1)
  const handleNext = () => stepPeriod(1)
  const [todayNonce, setTodayNonce] = React.useState(0)
  // ‹ › 與導覽區的讀屏名稱:月檢視照舊用個別參數,週 / 日 / 議程用 labels(calendar-views.spec.md「API」labels 那條)
  const viewName = { month: labels.viewMonth, week: labels.viewWeek, day: labels.viewDay, agenda: labels.viewAgenda }
  const navName = view === 'month' ? navAriaLabel : labels.viewNav(viewName[view])
  const prevName = view === 'month' ? prevAriaLabel : view === 'week' ? labels.weekPrev : view === 'day' ? labels.dayPrev : labels.agendaPrev(agendaDays)
  const nextName = view === 'month' ? nextAriaLabel : view === 'week' ? labels.weekNext : view === 'day' ? labels.dayNext : labels.agendaNext(agendaDays)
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
  }
  // 週檢視星期列的日期鈕:有開日檢視(而且沒停用,BL-096)才是按鈕,點了切到那一天的日檢視(D19)
  const goToDay = view === 'week' && enabledViews.includes('day')
    ? (date: Date) => { setRefDate(startOfDay(date)); setView('day') }
    : null
  // 現在時間線的時刻(calendar-views.spec.md「現在時間線」):釘了 today 就用它(範例與閘可重現),否則每分鐘重取
  const [clockMs, setClockMs] = React.useState(() => Date.now())
  const timeView = view === 'week' || view === 'day'
  React.useEffect(() => {
    if (todayProp || !timeView) return
    const id = setInterval(() => setClockMs(Date.now()), 60 * 1000)
    return () => clearInterval(id)
  }, [todayProp, timeView])
  const nowMs = todayProp ? todayProp.getTime() : clockMs
  // 事件的時間區間字(週 / 日方塊第二行、議程、讀屏名稱):formatRange + eventTimeFormat;零長度只寫一個時刻
  const timeRangeText = (start: Date, end: Date) =>
    end.getTime() === start.getTime() ? eventFormatters.time.format(start) : formatRangeText(eventFormatters.time, start, end)
  // 議程一列的時間字與讀屏名稱(calendar-views.spec.md「議程」事件列,D17):有時段寫起訖、全天寫「全天」、滿 24 小時的有時段長條寫起訖日期時刻
  // (與詳情時間欄同一份寫法與語系:eventDateFormat 有傳就一起換,calendar.spec.md「事件詳情浮層」時間欄)
  const hasDetailDateFormat = detailDateFormat !== undefined
  const agendaDateTime = React.useMemo(
    () => new Intl.DateTimeFormat(detailLocale, hasDetailDateFormat ? dateSegmentSlotOptions(detailReadFormat.timed) : detailReadFormat.timed),
    [detailLocale, detailReadFormat, hasDetailDateFormat],
  )
  const agendaRowText = (entry: CalendarLayoutPiece<CalendarEvent>['entry']) => {
    const { title } = entry.event
    if (entry.kind === 'timed') {
      const range = timeRangeText(entry.start, entry.end)
      return { time: range, name: labels.event(title, range, false) }
    }
    if (entry.allDay) {
      const first = eventFormatters.date.format(entry.firstDay)
      const last = eventFormatters.date.format(entry.lastDay)
      return { time: labels.allDay, name: labels.event(title, first === last ? first : `${first} – ${last}`, true) }
    }
    const range = formatRangeText(agendaDateTime, entry.start, entry.end, detailDateFormat)
    return { time: range, name: labels.event(title, range, false) }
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

  return (
    <div
      ref={ref}
      // 根節點 = 工具列 + 格子區兩塊(calendar.spec.md「外殼」,2026-11-27 user「表格是只畫在表格上，行事曆是把工具列也整個包起來」→ 照表格改):
      // 根節點不畫框、不畫底(工具列坐在容器上,同 DataTable 工具列在表格框外);工具列 → 格子區 = tight(layoutSpace.spec.md 規則 3
      // 「toolbar → table」tight;user 11-27 P12「目前工具列到表格 tight的距離我覺得很合理」)。不 overflow-hidden:工具列左右貼著根節點邊,
      // 裁掉會把頭尾兩顆鈕的焦點框裁掉(捲動與裁切由格子區自己做)。
      className={cn('flex flex-col w-full h-full gap-[var(--layout-space-tight)]', className)}
      {...props}
      // 幾何常數設成元件內變數(--calendar-*,全部住 calendar-geometry.ts CALENDAR_GEOMETRY_STYLE)。
      // consumer 傳的 style 照併進來;這些名字只有 Calendar 自己讀(元件內變數,不是 token)。
      style={{ ...CALENDAR_GEOMETRY_STYLE, ...style }}
    >
      {/* 工具列(calendar.spec.md「工具列」):在格子區的框外、一列 sm 控件(高 = sm 控件高,不另加上下內距)—— 與 DataTable 表格上方的工具列同一種
          (layoutSpace.spec.md「標題塊」預設尺寸「表格上方的搜尋列 / 工具列 sm」);2026-11-27 前是框裡的 ChromeHeader(固定高 48 / 56 + 底線)。
          左右內距:預設 0 → 第一顆鈕左緣 = 格子區左緣、「新事件」右緣 = 格子區右緣(同表格工具列對齊表格兩緣);貼邊擺法(flush)時格子區貼齊容器邊、
          容器不給內距,工具列自己帶 loose,字對齊內容左右邊距(一段距離只有一個主人:容器 0、工具列 loose)。
          排法:左 =〔‹〕〔今天〕〔›〕+ 標題,右 =〔+ 新事件〕(action-bar.spec.md:109 標題在左、按鈕靠右;:121 primary 在業務層最右)。
          子項間距 gap-2(8)= 原本 ChromeHeader 子項的 gap-2(utility-registry canonical_micro_geometry;calendar-geometry-invariant 只在帶 data-calendar-toolbar
          的工具列與 <nav> 上放行,所以 className 寫成一個字串、貼邊的內距用 data-flush 開,不經 cn)。
          元素用 div、不用 <header>:它不是 chrome 標頭了(header-canonical.spec.md B 家族已拿掉 Calendar 工具列),與 DataTable 上方的工具列同一種;
          <header> 會被版面閘當成 chrome 標頭、把下一塊(格子區)當成要給內距的容器(layout-body-edges (c))。 */}
      <div data-calendar-toolbar="" data-flush={flush || undefined} className="flex items-center gap-2 shrink-0 min-w-0 data-[flush]:px-[var(--layout-space-loose)]">
        {/* 工具列的內容(BL-137,2026-12-01;calendar.spec.md「工具列」):產品傳 `toolbar` 就用產品組的,不傳 = 預設排法
            (./calendar-toolbar.tsx CalendarDefaultToolbarContent = 拆零件前的長相、同一份 DOM:左〔‹〕〔今天〕〔›〕+ 標題,右〔檢視切換〕〔+ 新事件〕;
            action-bar.spec.md:109 標題在左、按鈕靠右,:121 primary 在業務層最右)。零件(nav landmark、‹ › 今天、標題、檢視切換、新事件)
            讀的期間、檢視與字串都由這裡算好放進 context,零件不另讀 I18nProvider。
            預設排法的「新事件」只在頁面明示 `hideCreate` 時不畫 —— 看明示的旗標,不看回呼有沒有傳(M23(f);2026-09-29 前寫成 `{onCreateEvent && …}`,
            唯讀月曆就沒這顆鈕 —— 已撤回,user 2026-09-29 原話見 CalendarCreateProps.onCreateEvent;hideCreate = user 2026-11-29 選「乙」,決策總帳 U1)。 */}
        <CalendarToolbarProvider value={toolbarContext}>
          {toolbar ?? <CalendarDefaultToolbarContent />}
        </CalendarToolbarProvider>
      </div>

      {/* 格子區 = 月格陣(role="grid")= 星期列(第一個 row,不捲)+ 週列(在 ScrollArea 裡捲)。
          外框只圍這一塊(calendar.spec.md「外殼」;同 DataTable dataTableVariants:bg-surface rounded-md overflow-hidden + 預設 border border-divider);
          框跟著貼邊走:不貼邊一定有框、貼邊(flush)框與圓角一起拿掉,格線保留。邊緣標記 data-layout-region="bounded" 跟著框走(layoutSpace.spec.md:225「元件根部宣告自己的邊緣」——
          有完整外框的是這一塊;根節點沒有標記、容器自判穿得過去,layoutSpace.css 容器自判穿過沒有標記的包層,層數上限住產生器 scripts/gen-layout-space-edge-selectors.mjs):放進 DialogBody / SheetBody 這類
          會自己給上下內距的容器且是最後一塊時,容器底自動 = loose。貼邊沒有外框 → 標 unbounded(沒有框的 region、格子自帶內距:容器底自動 = 0,
          = 貼邊「左右下都是邊距0」;layoutSpace.spec.md「六條怎麼一起用」第 2 題 region 沒有視覺邊界 → unbounded【AI 推導 2026-11-29】)。
          星期列 2026-11-25 前在格陣外、沒有任何角色(稽核 D14);依 calendar.spec.md「A11y 預設」它是格陣的第一個 row、每格 columnheader。
          sticky 表頭不採用:星期列不畫底色(2026-11-29 起【WEEKDAY-HEAD-PLAIN(定)】;之前的灰底 --muted 也是半透明,semantic.css),
          捲過去的內容會從字底下透出來 —— 所以星期列放在捲動區外。
          ARIA 的 grid > row 之間夾著 ScrollArea 的三層 div(Radix Root / Viewport / 內層):都沒有角色、沒有 aria 屬性、不可聚焦
          → 讀屏與 axe 都穿透它們(viewportTabIndex={null}:格陣是 composite,捲動包層不得多一個 Tab 停靠點,scroll-area.tsx 註解)。
          週 / 日 / 議程(calendar-views.spec.md)用同一個外框寫法、同一個 gridRef(詳情浮層找事件新位置的方塊、焦點歸還都從這裡找),見 TimeGridView / AgendaView。 */}
      {view === 'month' ? (
      <div
        ref={gridRef}
        className={cn('flex flex-col flex-1 min-h-0 bg-surface overflow-hidden', framed && 'rounded-md border border-divider')}
        data-layout-region={framed ? 'bounded' : 'unbounded'}
        role="grid"
        aria-label={labels.grid(monthTitle)}
        // 載入中(calendar.spec.md「狀態與邊界案例」;skeleton.spec.md:86 aria-busy 由容器 own)
        aria-busy={loading || undefined}
        // grid navigation 掛在格陣上(事件委派):日期鈕與事件方塊都在這棵子樹裡,
        // 焦點在哪一層由 handler 自己判,不必每顆鈕各掛一份 handler。
        onKeyDown={handleGridKeyDown}
        // 滑鼠進格那一天:同樣委派在格陣上(見上方「滑鼠進格那一天」)。
        onPointerDown={handleGridPointerDown}
      >
        {/* 星期列:不畫底色、字 text-fg-secondary text-body font-medium、置中、不畫直線、底線保留(calendar.spec.md「Cell 規則」星期列條
            【WEEKDAY-HEAD-PLAIN(定)】,2026-11-29 user「圖可以」;取代 bg-muted 灰底【總帳更正 #9】與 text-foreground【P6、總帳更正 #6】)。
            內距【AI 推導】:左右 = 格子內距、上下讓列高 = 4 + 列高單位 24 + 4 = 32
            (與日期列同一個列高單位;內容盒 h-tag-md 置中,所以列高不跟字型行高走)。2026-11-25 前寫死 px-2 py-1.5(列高 33)。
            看得見的字 = Intl weekday short(「週日」),窄的時候 narrow(「日」,calendar.spec.md「窄寬度」);讀屏名稱 = long(「星期日」)。
            欄由 gridTemplateColumns 給(週數欄 + 看得見的日子;與下方週列同一個字串)。容器 text-body 是 1dbaa68af 為了讓週數欄寬的 `ch` 在兩個格陣
            解析成同一個字級加的;2026-11-26 起欄寬改讀 --tag-height-md、不再用 ch【WEEKNUM-BOX(定)】,這兩個 text-body 沒有拿掉 —— 格內沒自帶字級的元素
            已經繼承它,拿掉要另外驗,不在週數欄那一包的範圍。 */}
        <div role="row" className="grid shrink-0 border-b border-divider text-body" style={{ gridTemplateColumns }}>
          {showWeekNumbers && (
            // 週數欄欄頭「週」(labels.weekNumberHeader):一般字重、fg-secondary、上下左右置中(calendar.spec.md「Cell 規則」週數欄【Q10b(定)】);
            // 跟著星期列不畫底色【WEEKDAY-HEAD-PLAIN(定)】。名稱由文字來(不另掛 aria-label)。
            <div role="columnheader" className="flex items-center justify-center p-[var(--calendar-gap)] text-body font-normal text-fg-secondary">
              <span className="flex items-center h-tag-md">{labels.weekNumberHeader}</span>
            </div>
          )}
          {weekdays.map((weekday) => (
            <div
              key={weekday.day}
              role="columnheader"
              aria-label={weekday.long}
              className="flex justify-center p-[var(--calendar-gap)] text-body text-fg-secondary font-medium"
            >
              <span className="flex items-center h-tag-md">{narrow ? weekday.narrow : weekday.short}</span>
            </div>
          ))}
        </div>

        {/* 週列:每一週等高(calendar.spec.md「每一週等高」【C3】),列 = minmax(格最小高, 1fr) —— 平分格陣高度、不被內容撐高;
            容器比「週數 × 格最小高」還矮時在 ScrollArea 裡捲,工具列與星期列不捲【AI 推導】。
            fillX:Radix Viewport 內層 display:table 改 block(scroll-area.tsx fillX);內層再給 h-full,週列的 h-full 才有確定高度可分
            (Root className 選到 Radix 的內層,同 sidebar.tsx 從 Root 選 Radix 捲軸的寫法)。容器高度不確定時(外層沒給高)
            h-full 退成 auto,週列照內容排開、不捲。2026-11-25 前格陣直接 flex-1、列高 auto(被內容撐高,稽核 D7),
            根節點 overflow-hidden 把下面的週裁掉、沒有捲軸(稽核 D8)。 */}
        <ScrollArea fillX viewportTabIndex={null} className="flex-1 min-h-0 [&>[data-radix-scroll-area-viewport]>div]:h-full">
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
                  // rowheader【AI 推導】:不是操作目標 —— 沒有 tabIndex、不進 roving 停靠點,第一段不可點;名稱 labels.weekNumber(「第 27 週」)。
                  <div
                    role="rowheader"
                    aria-label={labels.weekNumber(week.number)}
                    className={cn(
                      'flex items-start justify-start p-[var(--calendar-gap)] text-body font-normal text-fg-secondary tabular-nums',
                      'border-r border-b border-divider',
                      framed && rowIdx === weekCount - 1 && 'border-b-0',
                    )}
                  >
                    <span className={DATE_BOX_LAYOUT}>{week.number}</span>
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
                    // APG Date Picker Dialog 逐字:「only one button in the calendar grid is in the Tab sequence」。
                    'data-calendar-day': iso,
                    tabIndex: isSameDay(date, focusedDate) ? 0 : -1,
                    // 焦點用任何方式落到某一天(Tab 進來 / 滑鼠點 / 程式化)都把停靠點同步過去,
                    // 免得下次 Tab 回來停在別天。
                    onFocus: () => setFocusedDateState(date),
                  }
                  const dayNumberClass = cn(
                    // 日期框 = 一列的高(h-tag-md 24,與事件列同一個列高單位;calendar.spec.md「間距」日期框列),左上【C10(改)】。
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
                    // div onClick 保留滑鼠「點 cell 空白處等同點日期」便利(keyboard 走日期數字按鈕,功能等價)。
                    // 點格內空白處也把**鍵盤位置**帶過來(2026-09-29,待辦總帳 N46):停靠點(roving tabindex)搬到這一天、
                    // 焦點落在這一天的日期鈕 —— 之後 Tab 回來停在剛點的那天、consumer 開的對話框關掉後焦點也回到它。
                    // 同一條規則 DataTable 試算表已做(「滑鼠點到哪一格,鍵盤位置就跟到哪一格」,data-table.spec.md「試算表模式」)。
                    //
                    // **日期格唯讀(readOnlyDates)時**(2026-09-26,待辦總帳 L8 / C15):格子不接點擊、不亮,日期數字只是文字;
                    // 格子裡於是只剩文字(與可點的事件方塊,若有)→ 依 APG Grid「A cell contains text or a single graphic and
                    // grid navigation keys set focus on the cell」,鍵盤停靠點改成**格子本身**(dayStop 掛在這裡),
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
                            // 點到日期鈕、事件列 / 長條(可點與唯讀)、「+N」→ 它們自己處理,格子略過(CALENDAR_OWN_CLICK;不靠它們擋冒泡,BL-214 (B))。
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
                        // 2026-11-25 前是 p-1.5 = 6,首版 86c5436c 寫的、沒有依據)。格高由週列的 grid 列決定(minmax(格最小高, 1fr)),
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
                        // 唯讀的格(readOnlyDates)不掛 = 箭頭。格內唯讀的列自己寫 cursor-default 蓋掉(見 MonthEventPiece 唯讀那一支)。
                        datesInteractive && 'cursor-pointer',
                        !datesInteractive && 'focus-visible:focus-ring-inset',
                      )}
                    >
                      {/* Date number = keyboard 入口,在格子左上【C10(改)】(2026-11-25 前在右上)。24 的框是**列高**(與事件列同一個列高單位),
                          **不是**某條最小點擊尺寸(先前這裡寫的「WCAG 2.5.8 ≥24」已於 2026-09-24 撤回)—— 本 DS 以滑鼠精度為前提,不拿觸控尺寸建議當依據
                          (owner = `ds-canonical/references/hit-area-canonical.md`「本 DS 不採納觸控尺寸建議」)。
                          目標是**整格**:整格 div 的 onClick 就是同一個 onDateClick,格子滑過不變色(滑過原則一-2【CELL-HOVER(定)】),
                          手形游標的範圍 = 整格 = 命中區(上方 gridcell 的 cursor-pointer)。指在唯讀的列上點了什麼都不發生,游標也是箭頭(cursor-default)。
                          這顆鈕本身沒有任何 hover 樣式、平日底色透明,所以它不是另一個獨立目標,而是同一個目標的鍵盤入口 + 焦點框幾何;
                          它完全落在宿主格內、動作與宿主相同,不會生出隱形帶也搶不走別人的點擊。
                          規格 → `calendar.spec.md`「Cell 規則」的「命中區」條;量測 → scripts/calendar-month-invariant.mjs(日期框離格邊 4 / 4、高 24)。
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
                          列高 = 事件列 Tag md(--tag-height-md 24)、列距 4(--calendar-gap;item-anatomy.spec.md:467 standalone pill ≥ 4)。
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
                            不畫事件與「+N」。形狀對齊事件列(高 h-tag-md、rounded-md,skeleton.spec.md:64);aria-hidden(同檔 :86-87),
                            格陣另帶 aria-busy。點空白新增、鍵盤走格不受影響(格子與日期鈕照畫)。 */}
                        {loading ? <Skeleton aria-hidden className="h-tag-md w-full" /> : <>
                        {ownPieces.map((piece) => {
                          const { event } = piece.entry
                          // 長相由版面的 kind 決定(長條 / 有時段);這裡決定顏色(事件自己的 → 所屬來源的 → 都沒有 / 認不得 = blue)、時間與名稱、可點 / 唯讀(eventModeOf),
                          // 色表在 MonthEventPiece 裡按名字取(見檔頭「事件的顏色」)
                          const { time, name } = eventText(piece.entry, piece.segment)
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
                            「每格筆數與「+N」」);N = 這一格車道 ≥ k−1 的筆數(看車道不看筆數,總帳更正 #7)。點它開當天完整清單、不會在這天新增(阻止冒泡)。
                            清單開在這一天時,即使這一格已放得下(「+N」不畫)也留著 Popover 根(見上方 moreListDay)。 */}
                        {(cellLayout.moreCount > 0 || moreListDay === iso) && (
                          <CalendarMoreList
                            day={iso}
                            open={moreListDay === iso}
                            onOpenChange={(next) => setMoreListDay(next ? iso : null)}
                            trigger={cellLayout.moreCount > 0
                              ? { text: moreLabel(cellLayout.moreCount), name: labels.more(fullDate, cellLayout.moreCount), gridRow: monthLayout.maxRows }
                              : null}
                            title={formatters.listTitle.format(date)}
                            closeLabel={labels.moreListClose}
                            cellWidth={columnWidth}
                            maxHeight={moreListMaxHeight}
                            fallbackFocus={() => dayStopByIso(iso)}
                            renderRows={() => layoutDay({ day: date, events: normalizedEvents, locale }).map(({ entry, segment }) => {
                              // 清單的列 = 格內同一個元件(MonthEventPiece),只換宿主:可點的是原生 <button>、唯讀是純文字;
                              // 順序同格內排序、跨日事件以「這一天」為範圍算兩端(calendar-layout.ts layoutDay)
                              const { time, name } = eventText(entry, segment, true)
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
      ) : view === 'agenda' ? (
        <AgendaView
          days={periodDays}
          events={normalizedEvents}
          locale={locale}
          labels={labels}
          listName={labels.agenda(periodTitle)}
          framed={framed}
          loading={loading}
          todayMs={todayDayMs}
          dayTitle={formatters.listTitle}
          rowText={agendaRowText}
          eventModeOf={eventModeOf}
          eventColorOf={eventColorOf}
          barOf={barOf}
          renderEventTile={renderEventTile}
          detailOpenIn={detailOpenIn}
        />
      ) : (
        <TimeGridView
          gridRef={gridRef}
          view={view}
          days={periodDays}
          todayMs={todayDayMs}
          nowMs={nowMs}
          events={normalizedEvents}
          locale={locale}
          labels={labels}
          gridName={view === 'week' ? labels.weekGrid(periodTitle) : labels.dayGrid(periodTitle)}
          framed={framed}
          loading={loading}
          onDateActivate={datesInteractive ? (date, allDay) => onDateClick(date, { allDay }) : null}
          onGoToDay={goToDay}
          onNavigate={(date) => setRefDate(startOfDay(date))}
          isShown={view === 'week' ? isShown : alwaysShown}
          focusResetKey={todayNonce}
          scrollTime={scrollTime}
          eventTimeFormat={JSON.parse(eventTimeFormatKey) as Intl.DateTimeFormatOptions}
          timeFormat={eventFormatters.time}
          timeRangeText={timeRangeText}
          formatters={formatters}
          barText={eventText}
          moreLabel={moreLabel}
          moreListKey={moreListDay}
          onMoreListKeyChange={setMoreListDay}
          moreListMaxHeight={moreListMaxHeight}
          eventModeOf={eventModeOf}
          eventColorOf={eventColorOf}
          barOf={barOf}
          renderEventTile={renderEventTile}
          detailOpenIn={detailOpenIn}
        />
      )}

      {/* 事件詳情浮層(只在 eventDetail 時;放在格陣外 —— 浮層裡的按鍵與點擊經 React 元件樹冒泡時不經過格陣的鍵盤 / 指標處理) */}
      {eventDetail && (
        <CalendarEventDetailPopover
          entry={detailEntry}
          anchor={detailTarget?.anchor ?? null}
          detail={eventDetail}
          labels={labels}
          locale={detailLocale}
          // 日期段換了語系時,編輯中日曆面的週起始日仍跟格陣同一個(eventDateFormat 只管寫法);沒換時照舊由 DatePicker 從語系推 —— 與 2026-11-29 前相同【AI 推導】
          weekStartsOn={eventDateFormat?.locale ? resolvedWeekStartsOn : undefined}
          readFormat={detailReadFormat}
          dateFormat={detailDateFormat}
          onClose={closeDetail}
          onCloseAutoFocus={handleDetailCloseAutoFocus}
          onChange={handleDetailChange}
          onToggleAllDay={handleToggleAllDay}
        />
      )}
    </div>
  )
})
Calendar.displayName = "Calendar"

// ── 週 / 日時間格(calendar-views.spec.md「週 / 日檢視」)────────────────────────────────────────────────────────────
// 格陣 = 星期列 + 全天列(兩列都在捲動區外,同月格星期列不跟著捲)+ 時間格(48 格半小時,在 ScrollArea 裡捲)。三塊各是一個 CSS grid,
// 欄 = 時間欄(max-content)+ 每一天一欄;三塊的時間欄都放同一份不可見的最寬字(TimeColumnSizer),欄寬因此對齊:
// 欄寬 = 8 + 最寬刻度字 + 8 + 格線 1(8 = 格子內距 4 + 字的內距 4,同月格事件文字的兩層內距;calendar-views.spec.md「時間欄」,
// 2026-11-29 前是左右各 4 —— 「照週數欄同一套」視覺上不成立:週數字在 24 框裡置中,離格線約 7.3)。
// 事件方塊的 DOM 放在開始那一格、絕對定位畫過後面幾格(同月格長條「DOM 在第一格」)。

/** 時間格的一列:'head' = 星期列(日期鈕)、'allday' = 全天列、數字 = 第幾格(半小時,0–47) */
type TimeRow = 'head' | 'allday' | number
const parseTimeRow = (value: string): TimeRow => (value === 'head' || value === 'allday' ? value : Number(value))
/** 日檢視 / 不隱藏週末:每一天都看得見 */
const alwaysShown = () => true

interface TimeGridViewProps {
  gridRef: React.MutableRefObject<HTMLDivElement | null>
  view: 'week' | 'day'
  /** 這一段看得見的日子(週檢視隱藏週末時已拿掉) */
  days: readonly Date[]
  /** 今天 00:00 */
  todayMs: number
  /** 現在這一刻(現在時間線) */
  nowMs: number
  events: readonly NormalizedCalendarEvent<CalendarEvent>[]
  locale: string
  labels: CalendarLabels
  gridName: string
  /** 格子區有外框(不貼邊);貼邊 = false(calendar.spec.md「外殼」) */
  framed: boolean
  loading: boolean
  /** 點空白 / Enter 新增;null = readOnlyDates(時段與全天列不能點,D13) */
  onDateActivate: ((date: Date, allDay: boolean) => void) | null
  /** 星期列日期鈕 → 日檢視;null = 不是按鈕 */
  onGoToDay: ((date: Date) => void) | null
  /** 鍵盤走出這一段 → 換段(referenceDate 換成那一天) */
  onNavigate: (date: Date) => void
  isShown: (date: Date) => boolean
  /** 「今天」鈕每按一次換一個號碼:停靠點回到預設 */
  focusResetKey: number
  scrollTime: string
  eventTimeFormat: Intl.DateTimeFormatOptions
  timeFormat: Intl.DateTimeFormat
  timeRangeText: (start: Date, end: Date) => string
  formatters: { weekdayShort: Intl.DateTimeFormat; weekdayNarrow: Intl.DateTimeFormat; monthDay: Intl.DateTimeFormat; fullDate: Intl.DateTimeFormat; listTitle: Intl.DateTimeFormat }
  /** 全天列長條的時間字與讀屏名稱(Calendar 本體的 eventText,同月格) */
  barText: (entry: CalendarLayoutPiece<CalendarEvent>['entry'], segment: CalendarEventSegment, inList?: boolean) => { time: string | null; name: string }
  moreLabel: (count: number) => string
  /** 「+N」清單開在哪(Calendar 本體同一個狀態;全天列 = 那一天 yyyy-MM-dd,時間格 = 「yyyy-MM-ddTHH:mm」那一組的開始) */
  moreListKey: string | null
  onMoreListKeyChange: (key: string | null) => void
  moreListMaxHeight?: number | string
  eventModeOf: (event: CalendarEvent) => EventPieceMode
  /** 這一筆畫出來的顏色(事件自己的 > 來源的 > blue;Calendar 本體的 eventColorOf 一支判斷) */
  eventColorOf: (event: CalendarEvent) => CategoricalColor
  /** 色條的顏色與有底色的長相畫不畫(Calendar 本體的 barOf 一支判斷,CLICKUP-BAR) */
  barOf: (event: CalendarEvent) => { color: CategoricalColor; onFill: boolean }
  renderEventTile?: (event: CalendarEvent, segment: CalendarEventSegment) => React.ReactNode
  detailOpenIn: (host: 'grid' | 'list', id: string) => boolean
}

/** 不可見的最寬字:三塊的時間欄各放一份(高 0),max-content 欄寬因此相同 */
function TimeColumnSizer({ texts }: { texts: readonly string[] }) {
  return (
    <span aria-hidden className="flex flex-col h-0 overflow-hidden invisible">
      {texts.map((text) => <span key={text} className="whitespace-nowrap">{text}</span>)}
    </span>
  )
}

function TimeGridView({
  gridRef, view, days, todayMs, nowMs, events, locale, labels, gridName, framed, loading, onDateActivate, onGoToDay, onNavigate,
  isShown, focusResetKey, scrollTime, eventTimeFormat, timeFormat, timeRangeText, formatters, barText, moreLabel,
  moreListKey, onMoreListKeyChange, moreListMaxHeight, eventModeOf, eventColorOf, barOf, renderEventTile, detailOpenIn,
}: TimeGridViewProps) {
  const isoOf = (date: Date) => format(date, 'yyyy-MM-dd')
  const isos = days.map(isoOf)
  const todayIso = format(todayMs, 'yyyy-MM-dd')
  // 一開始捲到 / 預設停靠的那一格(scrollTime "HH:mm";讀不懂就 07:00)
  const scrollSlot = React.useMemo(() => {
    const match = /^(\d{1,2}):(\d{2})$/.exec(scrollTime) ?? /^(\d{1,2}):(\d{2})$/.exec(CALENDAR_DEFAULT_SCROLL_TIME)
    const minutes = match ? Number(match[1]) * 60 + Number(match[2]) : 0
    return Math.min(CALENDAR_SLOTS_PER_DAY - 1, Math.max(0, Math.floor(minutes / CALENDAR_SLOT_MINUTES)))
  }, [scrollTime])
  const gridTemplateColumns = `max-content repeat(${days.length}, minmax(0, 1fr))`

  // 時間欄刻度:整點、Intl { hour: 'numeric' }(zh-TW「上午9時」);eventTimeFormat 指定的 12 / 24 一起套用(D8)【AI 推導】
  const hourFormat = React.useMemo(() => {
    const options: Intl.DateTimeFormatOptions = { hour: 'numeric' }
    if (eventTimeFormat.hour12 !== undefined) options.hour12 = eventTimeFormat.hour12
    if (eventTimeFormat.hourCycle !== undefined) options.hourCycle = eventTimeFormat.hourCycle
    return new Intl.DateTimeFormat(locale, options)
  }, [locale, eventTimeFormat.hour12, eventTimeFormat.hourCycle])
  const hourLabels = React.useMemo(() => Array.from({ length: 24 }, (_, hour) => hourFormat.format(new Date(2026, 0, 1, hour))), [hourFormat])
  const sizerTexts = React.useMemo(() => [...new Set([...hourLabels, labels.allDay])], [hourLabels, labels.allDay])
  const slotStart = (day: Date, slot: number) =>
    new Date(day.getFullYear(), day.getMonth(), day.getDate(), Math.floor(slot / 2), (slot % 2) * CALENDAR_SLOT_MINUTES)

  // ── 量欄寬(並排上限依欄寬算,calendar-views.spec.md「重疊與「+N」」)與字型(「+N」寬 = 內容寬)──
  const bodyRef = React.useRef<HTMLDivElement | null>(null)
  const scrollRef = React.useRef<HTMLDivElement | null>(null)
  const [column, setColumn] = React.useState<{ inner: number; outer: number } | null>(null)
  const [font, setFont] = React.useState<string | null>(null)
  React.useLayoutEffect(() => {
    const body = bodyRef.current
    if (!body) return
    const measure = () => {
      const cell = body.querySelector<HTMLElement>('[role="gridcell"]')
      if (!cell) return
      const style = getComputedStyle(cell)
      const outer = layoutBorderBox(cell).width
      setColumn({ inner: outer - parseFloat(style.borderLeftWidth) - parseFloat(style.borderRightWidth), outer })
      // canvas 量字用同一個字型;不用 `font` 簡寫(有的瀏覽器取不到簡寫的計算值),自己組
      setFont(`${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`)
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(body)
    return () => observer.disconnect()
  }, [days.length])
  const narrow = column !== null && column.outer <= CALENDAR_NARROW_COLUMN_MAX_PX
  const moreWidth = React.useMemo(() => {
    const context = font && typeof document !== 'undefined' ? document.createElement('canvas').getContext('2d') : null
    if (context && font) context.font = font
    return (count: number) => calendarMoreBlockWidth(context ? context.measureText(moreLabel(count)).width : 0)
  }, [font, moreLabel])

  // ── 版面:每一天一欄各自算(calendar-layout.ts layoutTimeDay);全天列 = 月格長條同一支(layoutMonth,上限 3 列)──
  const rangeFirst = days[0]
  const rangeLast = days[days.length - 1]
  const dayLayouts = React.useMemo(
    () => days.map((day) => layoutTimeDay({
      day, events, locale,
      columnWidth: column ? column.inner : Infinity,
      minLaneWidth: CALENDAR_NARROW_COLUMN_MAX_PX,
      moreWidth,
      minMinutes: CALENDAR_TIME_EVENT_MIN_MINUTES,
      rangeFirstDay: rangeFirst,
      rangeLastDay: rangeLast,
    })),
    [days, events, locale, column, moreWidth, rangeFirst, rangeLast],
  )
  const barEvents = React.useMemo(() => events.filter((entry) => entry.kind === 'bar'), [events])
  const allDayLayout = React.useMemo(
    () => layoutMonth({ weeks: [days], events: barEvents, maxRows: CALENDAR_ALL_DAY_MAX_ROWS, locale }).weeks[0],
    [days, barEvents, locale],
  )

  // ── 一開始捲到 scrollTime(每次切進週 / 日)──
  React.useLayoutEffect(() => {
    const viewport = scrollRef.current?.querySelector<HTMLElement>('[data-radix-scroll-area-viewport]')
    if (viewport) viewport.scrollTop = scrollSlot * CALENDAR_SLOT_HEIGHT_PX
    // 只在切檢視時捲;換週 / 換天保留位置(使用者正在看的時段)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 只看 view(2026-11-29 新增;calendar-views.spec.md「週 / 日檢視」一開始捲到 scrollTime)
  }, [view])

  // ── 鍵盤停靠點(roving tabindex;calendar-views.spec.md「鍵盤」【VIEW-KB(定)】)──
  const rows: TimeRow[] = React.useMemo(
    () => [...(onGoToDay ? (['head'] as const) : []), 'allday', ...Array.from({ length: CALENDAR_SLOTS_PER_DAY }, (_, i) => i)],
    [onGoToDay],
  )
  const [focusState, setFocusState] = React.useState<{ iso: string; row: TimeRow } | null>(null)
  React.useEffect(() => { setFocusState(null) }, [focusResetKey])
  const focus = focusState && isos.includes(focusState.iso) && rows.includes(focusState.row)
    ? focusState
    : { iso: isos.includes(todayIso) ? todayIso : isos[0], row: scrollSlot as TimeRow }
  const focusKey = `${focus.iso}|${focus.row}`
  const pendingFocus = React.useRef<string | null>(null)
  React.useLayoutEffect(() => {
    const key = pendingFocus.current
    if (key === null) return
    pendingFocus.current = null
    gridRef.current?.querySelector<HTMLElement>(`[data-calendar-slot="${key}"]`)?.focus()
  })
  /** 進格那一格(Esc / F2 回這裡);滑鼠按在方塊上 = 指標底下那一格 */
  const entryRef = React.useRef<string | null>(null)
  const moveTo = (iso: string, row: TimeRow) => {
    setFocusState({ iso, row })
    pendingFocus.current = `${iso}|${row}`
    if (!isos.includes(iso)) onNavigate(parseEventDate(iso))
  }
  /** 某一格的格內 widget:時段 = 這一天時間格的方塊與「+N」(由上而下、由左而右);全天 = 那一天的長條與「+N」(同月格) */
  const widgetsOf = (iso: string, row: TimeRow): HTMLElement[] => {
    const grid = gridRef.current
    if (!grid || row === 'head') return []
    if (row === 'allday') {
      const tiles = Array.from(grid.querySelectorAll<HTMLElement>(`[data-calendar-tile][data-calendar-covers~="${iso}"]:not([data-calendar-start])`))
        .sort((a, b) => Number(a.dataset.calendarLane) - Number(b.dataset.calendarLane))
      const more = grid.querySelector<HTMLElement>(`[data-calendar-more="${iso}"]`)
      return more ? [...tiles, more] : tiles
    }
    return Array.from(grid.querySelectorAll<HTMLElement>(`[data-calendar-tile][data-calendar-covers~="${iso}"][data-calendar-start], [data-calendar-more-day="${iso}"]`))
      .sort((a, b) => Number(a.dataset.calendarStart) - Number(b.dataset.calendarStart) || Number(a.dataset.calendarLane) - Number(b.dataset.calendarLane))
  }
  const enterCell = (iso: string, row: TimeRow) => {
    const widgets = widgetsOf(iso, row)
    if (widgets.length === 0) return false
    let target = widgets[0]
    if (typeof row === 'number') {
      const from = row * CALENDAR_SLOT_MINUTES
      const to = from + CALENDAR_SLOT_MINUTES
      target = widgets.find((w) => Number(w.dataset.calendarStart) < to && Number(w.dataset.calendarEnd) > from)
        ?? widgets.find((w) => Number(w.dataset.calendarStart) >= from)
        ?? widgets[widgets.length - 1]
    }
    entryRef.current = `${iso}|${row}`
    target.focus()
    return true
  }

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement | null
    if (!target) return
    // ── 格內模式(焦點在方塊或「+N」上;同月格格內模式)──
    const widget = target.closest<HTMLElement>('[data-calendar-tile], [data-calendar-more], [data-calendar-more-day]')
    if (widget) {
      const entry = entryRef.current ?? (() => {
        const iso = widget.getAttribute('data-calendar-covers')?.split(' ')[0] ?? widget.getAttribute('data-calendar-more-day') ?? widget.getAttribute('data-calendar-more')
        const start = widget.dataset.calendarStart
        return iso ? `${iso}|${start === undefined ? 'allday' : Math.floor(Number(start) / CALENDAR_SLOT_MINUTES)}` : null
      })()
      if (entry === null) return
      const [iso, rowText] = entry.split('|')
      const widgets = widgetsOf(iso, parseTimeRow(rowText))
      const index = widgets.indexOf(widget)
      const exit = () => gridRef.current?.querySelector<HTMLElement>(`[data-calendar-slot="${entry}"]`) ?? null
      let next: HTMLElement | null | undefined
      switch (event.key) {
        case 'Escape':
          if (!isEscapeForControl(event)) return
          next = exit()
          entryRef.current = null
          break
        case 'F2':
          next = exit()
          entryRef.current = null
          break
        case 'ArrowDown':
        case 'ArrowRight':
          next = widgets[Math.min(index + 1, widgets.length - 1)]
          break
        case 'ArrowUp':
        case 'ArrowLeft':
          next = widgets[Math.max(index - 1, 0)]
          break
        default:
          return
      }
      event.preventDefault()
      event.stopPropagation()
      next?.focus()
      return
    }
    // ── 格導覽(焦點在日期鈕 / 全天格 / 時段格)──
    const key = target.getAttribute('data-calendar-slot')
    if (key === null) return
    const [iso, rowText] = key.split('|')
    const row = parseTimeRow(rowText)
    const day = parseEventDate(iso)
    const rowIndex = rows.indexOf(row)
    const stepDay = (step: 1 | -1, count = 1) => isoOf(nearestShownDay(addDays(day, step * count), step, isShown))
    switch (event.key) {
      case 'F2':
        if (enterCell(iso, row)) { event.preventDefault(); event.stopPropagation() }
        return
      case 'Enter':
      case ' ':
        // 日期鈕:交給原生按鈕(Enter / Space → 點擊 → 切到日檢視)
        if (row === 'head') return
        event.preventDefault()
        event.stopPropagation()
        if (onDateActivate) {
          onDateActivate(row === 'allday' ? day : slotStart(day, row), row === 'allday')
        } else if (event.key === 'Enter') {
          // readOnlyDates:格沒有主要動作 → Enter 也是進格(keyboard-model-canonical.md「進格用什麼鍵」)
          enterCell(iso, row)
        }
        return
      case 'ArrowUp':
        moveTo(iso, rows[Math.max(0, rowIndex - 1)])
        break
      case 'ArrowDown':
        moveTo(iso, rows[Math.min(rows.length - 1, rowIndex + 1)])
        break
      case 'ArrowLeft':
        moveTo(stepDay(-1), row)
        break
      case 'ArrowRight':
        moveTo(stepDay(1), row)
        break
      case 'Home':
        moveTo(isos[0], row)
        break
      case 'End':
        moveTo(isos[isos.length - 1], row)
        break
      case 'PageUp':
        moveTo(stepDay(-1, view === 'week' ? 7 : 1), row)
        break
      case 'PageDown':
        moveTo(stepDay(1, view === 'week' ? 7 : 1), row)
        break
      default:
        return
    }
    event.preventDefault()
    event.stopPropagation()
  }
  // 滑鼠按在方塊上 = 從指標底下那一格進格(Esc 回那一格;同月格「滑鼠進格那一天」)
  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    const grid = gridRef.current
    if (!grid || !(event.target instanceof Element) || !event.target.closest('[data-calendar-tile]')) return
    entryRef.current = cellAtPoint(grid, event.clientX, event.clientY)?.getAttribute('data-calendar-slot') ?? null
  }
  // 格的鍵盤停靠點屬性(同一組給日期鈕 / 全天格 / 時段格)
  const stopProps = (iso: string, row: TimeRow) => ({
    'data-calendar-slot': `${iso}|${row}`,
    tabIndex: focusKey === `${iso}|${row}` ? 0 : -1,
    onFocus: () => setFocusState({ iso, row }),
  })
  // 點格內空白 = 在那裡新增,也把停靠點帶過來(同月格);浮層裡的點擊經元件樹冒泡上來不算(pressLandedInDom);
  // 點到事件方塊 / 長條 / 「+N」由它們自己處理,格子略過(CALENDAR_OWN_CLICK;不靠它們擋冒泡,BL-214 (B))
  const activateFrom = (e: React.MouseEvent<HTMLElement>, iso: string, row: TimeRow, date: Date, allDay: boolean) => {
    if (!onDateActivate || !pressLandedInDom(e) || pressLandedOnInner(e, CALENDAR_OWN_CLICK)) return
    e.currentTarget.focus({ preventScroll: true })
    setFocusState({ iso, row })
    onDateActivate(date, allDay)
  }
  // 現在的牆上分鐘(同格子的刻度;日光節約那天也畫在時鐘上的那個時刻)
  const now = new Date(nowMs)
  const nowMinute = now.getHours() * 60 + now.getMinutes()

  return (
    <div
      ref={gridRef}
      className={cn('flex flex-col flex-1 min-h-0 bg-surface overflow-hidden', framed && 'rounded-md border border-divider')}
      data-layout-region={framed ? 'bounded' : 'unbounded'}
      data-calendar-view={view}
      role="grid"
      aria-label={gridName}
      aria-busy={loading || undefined}
      onKeyDown={handleKeyDown}
      onPointerDown={handlePointerDown}
    >
      {/* 星期列(D5):字樣同月 —— 不畫底色、字 text-fg-secondary(星期與日期都是;今天的實心底照舊 text-on-emphasis)、字重 500、
          不畫直線、底線保留【WEEKDAY-HEAD-PLAIN(定)】(calendar-views.spec.md「星期列」);每欄 =「星期 + 日期框」整組水平置中
          (同月格星期列置中 C10)。週檢視有開日檢視時日期框是按鈕(D19)。
          直線拿掉的寫法 = 格線改透明、寬照舊 1(`border-transparent`):這一列的每一格(含左上角)內容框與下方全天列 / 時間格同寬,
          置中與欄寬都不因拿線移動半格 —— 左上角那格是 max-content 欄,少 1 會讓整列欄線與下方錯開 1【AI 推導】。
          時間欄三格(這一格、全天列、時間格)左右內距一律 --calendar-text-inset 8 = 格子內距 4 + 字的內距 4(同月格事件文字的兩層內距),
          三格各放同一份不可見的最寬字 → max-content 欄寬相同、欄線對齊(calendar-views.spec.md「時間欄」) */}
      <div role="row" className="grid shrink-0 border-b border-divider text-body text-fg-secondary" style={{ gridTemplateColumns }}>
        <div aria-hidden className="px-[var(--calendar-text-inset)] border-r border-transparent"><TimeColumnSizer texts={sizerTexts} /></div>
        {days.map((day, col) => {
          const iso = isos[col]
          const isToday = iso === todayIso
          const fullDate = formatters.fullDate.format(day)
          const label = day.getDate() === 1 && !narrow ? formatters.monthDay.format(day) : String(day.getDate())
          const boxClass = cn(
            DATE_BOX_LAYOUT,
            'rounded-full text-body font-medium',
            (isToday || (day.getDate() === 1 && !narrow)) && 'px-[var(--calendar-text-inset)]',
            isToday && 'bg-info text-on-emphasis',
          )
          return (
            <div
              key={iso}
              role="columnheader"
              aria-label={`${isToday ? labels.todayPrefix : ''}${fullDate}`}
              className="flex items-center justify-center gap-[var(--calendar-gap)] min-w-0 p-[var(--calendar-gap)] overflow-hidden border-r border-transparent last:border-r-0"
            >
              <span aria-hidden className="font-medium whitespace-nowrap">
                {narrow ? formatters.weekdayNarrow.format(day) : formatters.weekdayShort.format(day)}
              </span>
              {onGoToDay ? (
                <button
                  type="button"
                  {...stopProps(iso, 'head')}
                  aria-label={labels.goToDay(fullDate)}
                  aria-current={isToday ? 'date' : undefined}
                  onClick={() => onGoToDay(day)}
                  className={cn(boxClass, 'cursor-pointer')}
                >
                  {label}
                </button>
              ) : (
                <span aria-hidden className={boxClass}>{label}</span>
              )}
            </div>
          )
        })}
      </div>

      {/* 全天列(D6):同月格長條、車道、上限 3 列(放不下第 3 列換「+N」);在捲動區外、不捲(D23) */}
      <div role="row" className="grid shrink-0 border-b border-divider text-body" style={{ gridTemplateColumns }}>
        <div role="rowheader" className="flex flex-col items-end px-[var(--calendar-text-inset)] py-[var(--calendar-gap)] border-r border-divider text-body font-normal text-fg-secondary">
          <span className="flex items-center h-tag-md whitespace-nowrap">{labels.allDay}</span>
          <TimeColumnSizer texts={sizerTexts} />
        </div>
        {days.map((day, col) => {
          const iso = isos[col]
          const cell = allDayLayout.cells[col]
          const ownPieces = allDayLayout.pieces.filter((piece) => piece.startCol === col)
          const rowsShown = Math.max(1, cell.moreCount > 0 ? CALENDAR_ALL_DAY_MAX_ROWS : cell.rowsNeeded)
          const fullDate = `${iso === todayIso ? labels.todayPrefix : ''}${formatters.fullDate.format(day)}`
          return (
            <div
              key={iso}
              role="gridcell"
              {...stopProps(iso, 'allday')}
              onClick={(e) => activateFrom(e, iso, 'allday', day, true)}
              className={cn(
                'flex flex-col min-w-0 p-[var(--calendar-gap)] overflow-x-visible overflow-y-clip border-r border-divider last:border-r-0 focus-visible:focus-ring-inset',
                onDateActivate && 'cursor-pointer',
              )}
            >
              <span className="sr-only">{labels.allDayCell(fullDate, loading ? 0 : cell.pieces.length + cell.moreCount)}</span>
              <div
                className="grid gap-y-[var(--calendar-gap)] shrink-0"
                style={{ gridTemplateColumns: 'minmax(0, 1fr)', gridTemplateRows: `repeat(${rowsShown}, var(--tag-height-md))` }}
              >
                {loading ? <Skeleton aria-hidden className="h-tag-md w-full" /> : <>
                  {ownPieces.map((piece) => {
                    const { time, name } = barText(piece.entry, piece.segment, true)
                    return (
                      <MonthEventPiece
                        key={`${piece.entry.event.id}@${piece.startCol}`}
                        entry={piece.entry}
                        segment={piece.segment}
                        grid={{
                          lane: piece.lane,
                          covers: Array.from({ length: piece.span }, (_, i) => isos[piece.startCol + i]).join(' '),
                          span: piece.span,
                          endsAtLastColumn: piece.startCol + piece.span === days.length,
                        }}
                        color={eventColorOf(piece.entry.event)} bar={barOf(piece.entry.event)}
                        time={time}
                        name={name}
                        mode={eventModeOf(piece.entry.event)}
                        renderEventTile={renderEventTile}
                        detailOpen={detailOpenIn('grid', piece.entry.event.id)}
                      />
                    )
                  })}
                  {(cell.moreCount > 0 || moreListKey === iso) && (
                    <CalendarMoreList
                      day={iso}
                      open={moreListKey === iso}
                      onOpenChange={(next) => onMoreListKeyChange(next ? iso : null)}
                      trigger={cell.moreCount > 0 ? { text: moreLabel(cell.moreCount), name: labels.more(fullDate, cell.moreCount), gridRow: CALENDAR_ALL_DAY_MAX_ROWS } : null}
                      title={formatters.listTitle.format(day)}
                      closeLabel={labels.moreListClose}
                      cellWidth={column ? column.outer : null}
                      maxHeight={moreListMaxHeight}
                      fallbackFocus={() => gridRef.current?.querySelector<HTMLElement>(`[data-calendar-slot="${iso}|allday"]`) ?? null}
                      renderRows={() => layoutDay({ day, events: barEvents, locale }).map(({ entry, segment }) => {
                        const { time, name } = barText(entry, segment, true)
                        return (
                          <div key={entry.event.id} role="listitem">
                            <MonthEventPiece entry={entry} segment={segment} grid={null} color={eventColorOf(entry.event)} bar={barOf(entry.event)} time={time} name={name}
                              mode={eventModeOf(entry.event)} renderEventTile={renderEventTile} detailOpen={detailOpenIn('list', entry.event.id)} />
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

      {/* 時間格:48 格半小時、格高 29 = 2 + 事件列 24 + 2 + 格線 1(一小時 58)【SLOT-29(定)】;整點實線、半點同色虛線(研究 Q6 乙)【AI 推導】;只有這一塊捲(D23) */}
      <ScrollArea ref={scrollRef} fillX viewportTabIndex={null} className="flex-1 min-h-0">
        <div
          ref={bodyRef}
          className="grid text-body"
          style={{ gridTemplateColumns, gridTemplateRows: `repeat(${CALENDAR_SLOTS_PER_DAY}, ${CALENDAR_SLOT_HEIGHT_PX}px)` }}
        >
          {Array.from({ length: CALENDAR_SLOTS_PER_DAY }, (_, slot) => {
            const hourLine = slot % 2 === 1
            const lastRow = slot === CALENDAR_SLOTS_PER_DAY - 1
            return (
              <div key={slot} role="row" style={{ display: 'contents' }}>
                {/* 時間欄:刻度只寫整點、靠右、左右各 8(格子內距 4 + 字的內距 4)、整點線下 4、24 高的框裡置中、不截斷;讀屏名稱 = 這一格的開始時刻 */}
                <div
                  role="rowheader"
                  aria-label={timeFormat.format(slotStart(days[0] ?? new Date(todayMs), slot))}
                  className="flex flex-col items-end px-[var(--calendar-text-inset)] pt-[var(--calendar-gap)] border-r border-divider text-body font-normal text-fg-secondary"
                >
                  {slot % 2 === 0 && <span aria-hidden className="flex items-center h-tag-md whitespace-nowrap">{hourLabels[slot / 2]}</span>}
                  {slot === 0 && <TimeColumnSizer texts={sizerTexts} />}
                </div>
                {days.map((day, col) => {
                  const iso = isos[col]
                  const from = slot * CALENDAR_SLOT_MINUTES
                  const layout = dayLayouts[col]
                  const pieces = loading ? [] : layout.pieces.filter((piece) => piece.startMinute >= from && piece.startMinute < from + CALENDAR_SLOT_MINUTES)
                  const mores = loading ? [] : layout.more.filter((m) => m.startMinute >= from && m.startMinute < from + CALENDAR_SLOT_MINUTES)
                  const isToday = iso === todayIso
                  const date = slotStart(day, slot)
                  // 一塊的上緣與高:四邊各離線 2【SLOT-29(定)】(calendar-views.spec.md「事件方塊」位置;算式只住 calendar-geometry.ts calendarTimeBlockBox)
                  const box = (start: number, end: number) => calendarTimeBlockBox(start, end, from, framed)
                  return (
                    <div
                      key={iso}
                      role="gridcell"
                      {...stopProps(iso, slot)}
                      onClick={(e) => activateFrom(e, iso, slot, date, false)}
                      className={cn(
                        'relative min-w-0 border-b border-r border-divider last:border-r-0 focus-visible:focus-ring-inset',
                        !hourLine && '[border-bottom-style:dashed]',
                        framed && lastRow && 'border-b-0',
                        onDateActivate && 'cursor-pointer',
                      )}
                    >
                      <span className="sr-only">{labels.slot(`${isToday ? labels.todayPrefix : ''}${formatters.fullDate.format(day)}`, timeFormat.format(date))}</span>
                      {pieces.map((piece) => {
                        const rangeText = timeRangeText(piece.entry.start, piece.entry.end)
                        const minutes = piece.endMinute - piece.startMinute
                        const area = `(100% - ${piece.reserve}px)`
                        return (
                          <MonthEventPiece
                            key={piece.entry.event.id}
                            entry={piece.entry}
                            segment={piece.segment}
                            grid={null}
                            block={{
                              placement: {
                                kind: 'time',
                                lane: piece.lane,
                                covers: iso,
                                startMinute: piece.startMinute,
                                endMinute: piece.endMinute,
                                style: {
                                  ...box(piece.startMinute, piece.endMinute),
                                  left: `calc(${area} * ${piece.lane / piece.lanes} + var(--calendar-time-inset-x))`,
                                  width: `calc(${area} / ${piece.lanes} - 2 * var(--calendar-time-inset-x))`,
                                },
                              },
                              lines: minutes >= 2 * CALENDAR_SLOT_MINUTES ? 2 : minutes >= CALENDAR_SLOT_MINUTES ? 1 : 0,
                              startText: timeFormat.format(piece.entry.start),
                              rangeText,
                            }}
                            color={eventColorOf(piece.entry.event)} bar={barOf(piece.entry.event)}
                            time={null}
                            name={labels.event(piece.entry.event.title, rangeText, false)}
                            mode={eventModeOf(piece.entry.event)}
                            renderEventTile={renderEventTile}
                            detailOpen={detailOpenIn('grid', piece.entry.event.id)}
                          />
                        )
                      })}
                      {mores.map((more) => {
                        const startDate = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, more.startMinute)
                        const endDate = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, more.endMinute)
                        // 清單開在哪一組:那一天 + 那一組的開始時刻(同一天兩組「+N」各自一個)
                        const key = `${iso}T${format(startDate, 'HH:mm')}`
                        return (
                          <CalendarMoreList
                            key={key}
                            day={key}
                            open={moreListKey === key}
                            onOpenChange={(next) => onMoreListKeyChange(next ? key : null)}
                            trigger={{
                              text: moreLabel(more.entries.length),
                              name: labels.more(`${formatters.fullDate.format(day)} ${timeRangeText(startDate, endDate)}`, more.entries.length),
                              block: {
                                day: iso,
                                startMinute: more.startMinute,
                                endMinute: more.endMinute,
                                style: {
                                  ...box(more.startMinute, more.endMinute),
                                  left: `calc(100% - ${more.reserve}px + var(--calendar-time-inset-x))`,
                                  width: `calc(${more.reserve}px - 2 * var(--calendar-time-inset-x))`,
                                },
                              },
                            }}
                            title={formatters.listTitle.format(day)}
                            closeLabel={labels.moreListClose}
                            cellWidth={column ? column.outer : null}
                            maxHeight={moreListMaxHeight}
                            fallbackFocus={() => gridRef.current?.querySelector<HTMLElement>(`[data-calendar-slot="${iso}|${slot}"]`) ?? null}
                            renderRows={() => more.entries.map((entry) => {
                              const rangeText = timeRangeText(entry.start, entry.end)
                              return (
                                <div key={entry.event.id} role="listitem">
                                  <MonthEventPiece entry={entry} segment={{ isStart: true, isEnd: true, continuesBefore: false, continuesAfter: false, isSegmentRepeat: false }}
                                    grid={null} color={eventColorOf(entry.event)} bar={barOf(entry.event)} time={timeFormat.format(entry.start)}
                                    name={labels.event(entry.event.title, rangeText, false)} mode={eventModeOf(entry.event)}
                                    renderEventTile={renderEventTile} detailOpen={detailOpenIn('list', entry.event.id)} />
                                </div>
                              )
                            })}
                          />
                        )
                      })}
                      {/* 現在時間線(D9):今天那一欄、現在的時刻;--info、粗 2;不擋點擊 */}
                      {isToday && nowMinute >= from && nowMinute < from + CALENDAR_SLOT_MINUTES && (
                        <div
                          aria-hidden
                          data-calendar-now=""
                          className="absolute inset-x-0 z-2 h-[var(--calendar-now-line-w)] -translate-y-1/2 bg-info pointer-events-none"
                          style={{ top: (nowMinute - from) * CALENDAR_PX_PER_MINUTE }}
                        />
                      )}
                    </div>
                  )
                })}
              </div>
            )
          })}
        </div>
      </ScrollArea>
    </div>
  )
}

// ── 議程(calendar-views.spec.md「議程」【AGENDA(定)】)────────────────────────────────────────────────────────────
// 丙:日期放左邊一欄、同一天只寫一次;間距全部 --layout-space-loose(格子四周、日期 → 事件、天與天 = loose + 1px + loose),日期與事件之間沒有直線。
// 一個 CSS grid(欄 = max-content 日期 + 事件)+ 每一天一個 subgrid 列:各天的日期欄對齊同一條線、寬 = 這一段最寬的日期框。
// 事件列 = 「+N」清單同一種列(MonthEventPiece 清單宿主:可點是原生 <button>、各一個 Tab 停靠點,D18)。

interface AgendaViewProps {
  days: readonly Date[]
  events: readonly NormalizedCalendarEvent<CalendarEvent>[]
  locale: string
  labels: CalendarLabels
  listName: string
  /** 有外框(不貼邊):框跟著內容長(calendar-views.spec.md「議程」捲動);貼邊 = false */
  framed: boolean
  loading: boolean
  todayMs: number
  dayTitle: Intl.DateTimeFormat
  rowText: (entry: CalendarLayoutPiece<CalendarEvent>['entry']) => { time: string; name: string }
  eventModeOf: (event: CalendarEvent) => EventPieceMode
  eventColorOf: (event: CalendarEvent) => CategoricalColor
  barOf: (event: CalendarEvent) => { color: CategoricalColor; onFill: boolean }
  renderEventTile?: (event: CalendarEvent, segment: CalendarEventSegment) => React.ReactNode
  detailOpenIn: (host: 'grid' | 'list', id: string) => boolean
}

/** 議程載入中畫幾格骨架(日期框 + 一列)【AI 推導】 */
const AGENDA_LOADING_DAYS = 3

function AgendaView({ days, events, locale, labels, listName, framed, loading, todayMs, dayTitle, rowText, eventModeOf, eventColorOf, barOf, renderEventTile, detailOpenIn }: AgendaViewProps) {
  // 只列有事件的日子(D16);跨日事件在涵蓋的每一天各列一次(calendar-layout.ts layoutDay:順序同格內排序、這一天之前 / 之後還有的那一端直角)
  const dayRows = React.useMemo(
    () => (loading ? days.slice(0, AGENDA_LOADING_DAYS).map((day) => ({ day, rows: [] })) : days.map((day) => ({ day, rows: layoutDay({ day, events, locale }) })).filter((d) => d.rows.length > 0)),
    [days, events, locale, loading],
  )
  // 高度(calendar-views.spec.md「議程」捲動):有框時框跟著內容長 —— 收在最後一天底下(「沒有事件」只包那一列),放不下才停在容器高、框裡捲
  //(同 DataTable「表格永遠跟著資料長高,這個參數只決定上限」,data-table.spec.md「二、高度模式」;M23(d) 最接近的同類)。
  // 做法:框與捲動區都不撐(flex 0 1 auto = 內容高)、可以縮(min-h-0)—— 內容比根節點剩下的高還高時,框被縮到剩下的高、捲動區跟著縮、裡面捲。
  // 貼邊(沒有框)照舊撐滿(flex-1),最後一天畫底線收尾。月 / 週 / 日不在此列:格子平分高度,本來就撐滿。
  return (
    <div
      className={cn('flex flex-col min-h-0 bg-surface overflow-hidden', framed ? 'rounded-md border border-divider' : 'flex-1')}
      data-layout-region={framed ? 'bounded' : 'unbounded'}
      data-calendar-view="agenda"
    >
      <ScrollArea fillX viewportTabIndex={null} className={cn('min-h-0', !framed && 'flex-1')}>
        {dayRows.length === 0 ? (
          // 整段沒有事件【Q11(定)】
          <p className="p-[var(--layout-space-loose)] text-body text-fg-secondary">{labels.agendaEmpty}</p>
        ) : (
          <div role="list" aria-label={listName} aria-busy={loading || undefined} className="grid" style={{ gridTemplateColumns: 'max-content minmax(0, 1fr)' }}>
            {dayRows.map(({ day, rows }) => {
              const iso = format(day, 'yyyy-MM-dd')
              const isToday = startOfDay(day).getTime() === todayMs
              return (
                <div
                  key={iso}
                  role="listitem"
                  data-calendar-agenda-day={iso}
                  className={cn(
                    'grid grid-cols-subgrid col-span-2 items-start gap-x-[var(--layout-space-loose)] p-[var(--layout-space-loose)] border-b border-divider',
                    framed && 'last:border-b-0',
                  )}
                >
                  {/* 日期框 = 月格日期框(24、全圓、左右 8 對稱、今天實心底);寫法同「+N」清單標題;不可點(D19) */}
                  <span
                    aria-current={isToday ? 'date' : undefined}
                    className={cn(DATE_BOX_LAYOUT, 'rounded-full px-[var(--calendar-text-inset)] text-body font-medium whitespace-nowrap', isToday && 'bg-info text-on-emphasis')}
                  >
                    {dayTitle.format(day)}
                  </span>
                  <div role="list" className="flex flex-col gap-[var(--calendar-gap)] min-w-0">
                    {loading ? (
                      <div role="listitem"><Skeleton aria-hidden className="h-tag-md w-full" /></div>
                    ) : rows.map(({ entry, segment }) => {
                      const { time, name } = rowText(entry)
                      return (
                        <div key={entry.event.id} role="listitem">
                          <MonthEventPiece entry={entry} segment={segment} grid={null} color={eventColorOf(entry.event)} bar={barOf(entry.event)} time={time} name={name}
                            mode={eventModeOf(entry.event)} renderEventTile={renderEventTile} detailOpen={detailOpenIn('grid', entry.event.id)} />
                        </div>
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </ScrollArea>
    </div>
  )
}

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
  // 沒有 disabled:Calendar 沒有停用參數(calendar.spec.md「API(第一段)」沒有 disabled;唯讀用 readOnlyDates / readOnlyEvents)
  states: ['default', 'hover', 'focus-visible'],
  tokens: {
    // 2026-11-29 起星期列不畫底色【WEEKDAY-HEAD-PLAIN(定)】,bg-muted 不再是本元件的 token
    bg: ['bg-neutral-hover', 'bg-info', 'bg-surface'],
    fg: ['text-fg-muted', 'text-foreground', 'text-fg-secondary', 'text-on-emphasis'],
    ring: ['focus-ring-inset', '--ring'],
  },
} as const

export { Calendar }
