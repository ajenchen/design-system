// @internal — Calendar 的參數型別、事件型別、讀屏字串與其預設(BL-018 由 calendar.tsx 拆出,內容逐字搬移);不從 index 匯出
// (scripts/gates/static/gen-component-indexes.mjs findFeatureSiblings:檔頭 10 行含 @internal 的 `calendar-*.tsx` 不 re-export)。
// 公開的型別(CalendarEvent / CalendarLabels / CalendarProps)由 calendar.tsx 轉出口,root barrel 照舊只從 calendar.tsx 拿。
import * as React from 'react'
import type { CategoricalColor } from '@/design-system/tokens/categorical-color'
import type { WeekStartsOn } from '@/design-system/lib/date-locale'
import type { DateFormatOptions } from '@/design-system/components/DatePicker/date-picker'
import { useI18nLabels } from '@/design-system/lib/i18n/i18n-context'
import type { CalendarViewOption, CalendarView } from './calendar-toolbar-context'
import type { CalendarEventSource } from './calendar-event-source'
import type { CalendarEventSegment } from './calendar-layout'
import type { CalendarEventDetail, CalendarEventDetailLabels } from './calendar-event-detail'
import { formatCount } from '@/design-system/lib/format-count'

/**
 * ── 消費的 SSOT ──(與 calendar.tsx 檔頭同一份,這裡只列本檔用到的)
 * - tokens: categorical-color.ts `CategoricalColor`(事件 `color` 的型別)
 * - 型別: lib/date-locale.ts `WeekStartsOn`、DatePicker `DateFormatOptions`(`eventDateFormat`)、./calendar-event-source.tsx `CalendarEventSource`、
 *   ./calendar-layout.ts `CalendarEventSegment`、./calendar-event-detail.tsx `CalendarEventDetail` / `CalendarEventDetailLabels`
 * - 字串: lib/i18n/i18n-context.tsx `useI18nLabels`(`labels` 參數 → I18nProvider `calendar.<鍵>` → 下方 DEFAULT_LABELS;lib/i18n/README.md「Fallback chain」)
 * - spec refs: calendar.spec.md「API(第一段)」「資料語意」「日期格與事件方塊:可點或唯讀」「A11y 預設」字串可覆寫;calendar-views.spec.md「API」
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
   *(品牌紅 hue 25),各自獨立。`null` = 沒有自己的顏色,同沒傳(詳情清空類別時交回 `null`,2026-12-22)。
   */
  color?: CategoricalColor | null
  /**
   * 這一筆唯讀(例:團隊月曆裡的公司假日):長相與點擊跟別筆一樣,點了照開詳情,每一欄只能看 = 這一筆的 `eventDetail.isEditable` 回 false
   *(calendar.spec.md「日期格與事件方塊:可點或唯讀」)。`eventDetail.actions` / `renderExtra` 照樣會問這一筆:產品給的「刪除」、可以改的欄位,
   * 要自己依唯讀決定給不給。走 `onEventClick` 的照樣呼叫產品。
   */
  readOnly?: boolean
  /** 地點(詳情「地點」欄;calendar.spec.md「CalendarEvent」) */
  location?: string
  /** 說明(詳情「說明」欄,多行) */
  description?: string
  /** 類別(`eventDetail.categories` 裡某一個的 id;詳情「類別」欄,沒傳清單時不顯示)【COLORFIELD(定)】;`null` = 沒有類別,同沒傳(清空時交回)【COLOR-CLEAR(定)】 */
  categoryId?: string | null
  /**
   * 這一筆從哪個來源來(`eventSources` 裡某一個的 id;BL-112,2026-12-01;calendar-parts.spec.md「來源」)。來源給:沒指定 `color` 時的顏色、
   * 整個來源唯讀、顯示 / 隱藏(`eventSourceVisibility`)。沒寫 / 對不到 = 不屬於任何來源,照舊。類別(`categoryId`)與來源並存、不互相取代。
   * 依來源分流「點了開什麼」不另開 API:`shouldOpenDetail={(e) => e.eventSourceId !== 'tasks'}` + `onEventClick`(任務開產品自己的任務框)。
   * 命名:不叫 `sourceId` —— DS 拖曳回呼的 `sourceId` 是「被拖的那一項」(TreeView `onDragEnd`、DataTable 列拖曳),同字別義;
   * 照本元件的 `event*` 前綴與 FullCalendar `eventSources`(https://fullcalendar.io/docs/eventSources)。
   */
  eventSourceId?: string
  metadata?: Record<string, unknown>
}

// ── 日期格 / 事件方塊:可點或唯讀(2026-09-26,待辦總帳 L8 / C15;calendar.spec.md「日期格與事件方塊:可點或唯讀」)──
// 日期格與事件方塊各自擇一,由型別層逼出來 —— 不拿「回調有沒有傳」當渲染閘(meta-patterns M23(f)):
//   日期格 = `onDateClick`(可點,在這天新增)或 `readOnlyDates`(唯讀,**不可以**傳回調;不是按鈕、滑過不變、游標不變)。
//   事件方塊 = `eventDetail`(內建詳情)或 `onEventClick`(產品自己處理);一律點得開,沒有「點不開」的選項 —— 畫得出來的事件就有資訊可看。
// 先前(2026-09-25 批次)把兩個回調改成無條件必填,等於規定月曆一定可點,與「沒有新增功能的月曆格子不亮」相反(C15),已撤回。
// 命名:沿用 DS 既有的 `readOnly`(Rating `readOnly`、Field 家族 readonly 模式),日期格的加上作用對象 `readOnlyDates`;
// 事件的 `readOnly`(單筆 / 來源)= 內容不能改,照樣點得開看(Field 家族 readonly 同義:看得到、改不了)。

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
 * 事件方塊點了開什麼(calendar.spec.md「日期格與事件方塊:可點或唯讀」):內建詳情 `eventDetail` / 產品自己開 `onEventClick`,必擇一。同上,不單獨匯出;
 * 每一段事件的去向由 Calendar 本體的 eventModeOf 依這一份決定,分支只看明示的欄位(M23(f))。
 * 內建詳情可以依事件分流 —— `shouldOpenDetail(event)` 回 false 的那幾筆改呼叫 `onEventClick`(這時 `onEventClick` 必填;
 * 去向的判斷只有 calendar-layout.ts `calendarEventOpensDetail` 一支)。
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
    }
  | {
      eventDetail: CalendarEventDetail<CalendarEvent>
      /**
       * 依事件分流:回 true 的那一筆點了開內建詳情,回 false 的點了呼叫 `onEventClick`(例:同一個月曆裡會議開內建詳情、任務開產品自己的任務對話框)。
       * 唯讀的那一筆照同一條分流,只是內建詳情只能看。命名三重測試見 calendar.spec.md「日期格與事件方塊:可點或唯讀」依事件分流。
       */
      shouldOpenDetail: (event: CalendarEvent) => boolean
      /** `shouldOpenDetail` 回 false 的那幾筆點了呼叫這一支;參數同下方「產品自己開」那一種(`{ anchor }` = 被點的那一列 / 那一段) */
      onEventClick: (event: CalendarEvent, details: { anchor: HTMLElement }) => void
    }
  | {
      eventDetail?: never
      shouldOpenDetail?: never
      /**
       * 點 event tile 回調。不用內建詳情時**必填**:畫得出來的事件一律點得開。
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
       * 無內建 fallback 的 callback 必填。日期格唯讀(`readOnlyDates`)一樣要傳。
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
// 命名(AGENTS.md「3 重 test」):(1) 本 DS 既有寫法 —— BulkActionBar `labels?: Partial<BulkActionBarLabels>`、AgentDecisionCard / Coachmark /
// FileViewer / ProfileCard 同一形狀;鍵名的「前 / 後綴」用 `…Prefix` / `…Suffix`(AgentDecisionCard `recommendedSuffix`);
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
   * 週數欄很窄(兩位以內的週數 4 + 24 + 4 + 格線 1 = 33;欄寬跟週數的位數長,不跟欄頭):覆寫時用一兩個字(例 'W'),長字會溢出到旁邊的星期欄。
   */
  weekNumberHeader: string
  /** 每一週週數格(`rowheader`)的讀屏名稱,收到週數(照語系算是 1–53;產品給了 `getWeekNumber` 就是它回的數字);看得見的只有數字(calendar.spec.md「A11y 預設」週數欄的名稱由 `labels` 給【AI 推導】)。 */
  weekNumber: (week: number) => string
  /**
   * 可點的事件列 / 長條(含 `renderEventTile` 的外層)的讀屏名稱(calendar.spec.md「A11y 預設」事件列那條「{標題}，{開始時間 或 起訖日期}{，全天}」【AI 推導】)。
   * 收到事件標題(自訂方塊 = 方塊上看得到的字)、`when` 與是否全天:`when` 在有時段(未滿 24 小時)的事件 = 開始時間(與畫面上的時間同一個格式,依 `locale` / `eventTimeFormat`,
   * zh-TW「上午10:00」);在長條(全天,或有時段且滿 24 小時)= 起訖日期(Intl `{ month: 'long', day: 'numeric' }`,一天 =「7月3日」、多天 =「7月20日 – 7月22日」,
   * 結束日是畫出來的最後一天)。
   */
  event: (title: string, when: string, allDay: boolean) => string
  /**
   * 「+N」的讀屏名稱(calendar.spec.md「A11y 預設」「+N」那條「{日期}，還有 {N} 個事件」)。收到完整日期(同 `day`,Intl `dateStyle: 'full'`)與
   * 這一格沒畫出來的筆數 N。看得見的字是 `moreLabel`(預設「+N」)。
   */
  more: (fullDate: string, count: number) => string
  /** 「+N」清單浮層右上角 × 的讀屏名稱(calendar.spec.md「A11y 預設」字串可覆寫「清單 / 詳情的關閉」;經 PopoverHeader `closeAriaLabel`) */
  moreListClose: string
  // 詳情浮層的鍵(detailClose … detailCategoryPlaceholder)住 calendar-event-detail.tsx CalendarEventDetailLabels,這裡只繼承、不重抄
  // ── 第二段(週 / 日 / 議程;2026-11-28,calendar-views.spec.md「API」labels 那條)──
  /** 檢視切換鈕上的字(segmented-control.spec.md:47「日 / 週 / 月」) */
  viewMonth: string
  viewWeek: string
  viewDay: string
  viewYear: string
  viewAgenda: string
  /** 檢視切換鈕組(SegmentedControl)的讀屏名稱;窄時換成下拉鈕,選單的名稱也是它 */
  viewSwitch: string
  /**
   * 檢視切換窄時換成的下拉鈕的讀屏名稱,收到目前的檢視名(2026-12-04 D14)。「目前值, 控件名」的順序照 Primer SegmentedControl 下拉版
   * `aria-label={ariaLabel && \`${getChildText(selectedChild)}, ${ariaLabel}\`}`
   * (https://github.com/primer/react/blob/2cd07c3840298950d5d8ae677c88b38cf7594ea0/packages/react/src/SegmentedControl/SegmentedControl.tsx#L167-L172):
   * 按鈕上看得到的字在名稱開頭(WCAG 2.5.3 Label in Name)
   */
  viewSwitchMenu: (viewName: string) => string
  /** 工具列末端「…」的讀屏名稱(窄到「新事件」收進去時才出現;2026-12-04) */
  toolbarMore: string
  /** 收進「…」的項目裡有套用中的(`CalendarToolbarItem` 的 `applied`)時,「…」的名稱;`label` = `toolbarMore`(同 `Toolbar` 的 `labels.moreApplied`) */
  toolbarMoreApplied: (label: string, applied: string[]) => string
  /**
   * 工具列(`role="toolbar"`:整條一個 Tab 停點、← → 換控件;2026-12-19 BL-633,calendar.spec.md「A11y 預設」)的讀屏名稱。
   * W3C APG Toolbar:沒有看得見的標題時「the toolbar element has a label provided by aria-label」(https://www.w3.org/WAI/ARIA/apg/patterns/toolbar/)
   */
  toolbar: string
  /** 週 / 日 / 年 / 議程工具列 ‹ › 的讀屏名稱(月檢視照舊用 `prevAriaLabel` / `nextAriaLabel`) */
  weekPrev: string
  weekNext: string
  dayPrev: string
  dayNext: string
  yearPrev: string
  yearNext: string
  agendaPrev: (days: number) => string
  agendaNext: (days: number) => string
  /** 週 / 日 / 年 / 議程工具列導覽區(`<nav>`)的讀屏名稱,收到檢視名(月檢視照舊用 `navAriaLabel`) */
  viewNav: (viewName: string) => string
  /** 週 / 日格陣、年檢視整塊、議程清單的名稱,收到工具列標題(週 / 議程 = 年月(跨月 = 月份區間),日 = 年月日,年 = 只有年;TITLE-MONTH) */
  weekGrid: (title: string) => string
  dayGrid: (title: string) => string
  year: (title: string) => string
  agenda: (title: string) => string
  /** 時間格一格(半小時)只給讀屏的名稱開頭:完整日期(今天已加 `todayPrefix`)+ 那一格的開始時刻 */
  slot: (fullDate: string, time: string) => string
  /** 全天列:時間欄那一格看得見的字 / 一天的全天格只給讀屏的名稱開頭(完整日期 + 全天事件筆數);議程裡全天事件的時間字也用 `allDay` */
  allDay: string
  allDayCell: (fullDate: string, eventCount: number) => string
  /** 週檢視星期列的日期鈕(點了切到那一天的日檢視)的讀屏名稱 */
  goToDay: (fullDate: string) => string
  /** 月檢視週數鈕(有開週檢視時;點了切到那一週的週檢視,calendar.spec.md「Cell 規則」週數欄)的讀屏名稱 */
  goToWeek: (week: number) => string
  /** 年檢視的月份名稱(有開月檢視時;點了切到那個月的月檢視)的讀屏名稱,收到月檢視標題同一份月份字 */
  goToMonth: (monthTitle: string) => string
  /** 議程一列的第二行:跨日事件今天是第幾天、共幾天 */
  agendaDayOf: (day: number, total: number) => string
  /** 議程一列的第二行:滿 24 小時的有時段事件,第一天寫開始時間、最後一天寫結束時間(`agendaUntil` 也用在週 / 日檢視過夜事件的隔天那一塊:不到 1 小時,或整段起訖放不下) */
  agendaFrom: (time: string) => string
  agendaUntil: (time: string) => string
  /** 議程整段沒有事件時的字【Q11(定)】 */
  agendaEmpty: string
}

// i18n-allow: DS 預設文案(中文);consumer 經 `labels` 覆寫
const DEFAULT_LABELS: CalendarLabels = {
  // 2026-11-25 前寫死在格陣上
  grid: (monthTitle) => `月行事曆，${monthTitle}`,
  // 2026-11-25 前是「2026-07-15,N 個事件」(yyyy-MM-dd,不念星期、不分今天)
  day: (fullDate, eventCount) => `${fullDate}，${formatCount(eventCount)} 個事件`,
  // 同 DateGrid 的日期鈕名稱(date-grid.tsx labelDayButton「今天，」前綴)
  todayPrefix: '今天，',
  // 2026-11-25 加(週數欄):欄頭「週」照規格字面;週數格念「第 27 週」(只念數字聽不出是週數)
  weekNumberHeader: '週',
  // 週數是編號不是數量,不加千分位(lib/format-count.ts):跟畫面上的數字同一個寫法
  weekNumber: (week) => `第 ${String(week)} 週`,
  // 2026-11-25 前寫死在事件方塊上「事件:{標題}」(只有標題,聽不到時間與日期)
  event: (title, when, allDay) => `${title}，${when}${allDay ? '，全天' : ''}`,
  // 2026-11-26 加(「+N」改成按鈕):規格字面「{日期}，還有 {N} 個事件」;日期用日期停靠點同一個完整日期【AI 推導】
  more: (fullDate, count) => `${fullDate}，還有 ${formatCount(count)} 個事件`,
  // 同 Popover × 的 DS 預設(popover.tsx PopoverCloseButton「關閉」);浮層本身的名稱 = 標題日期,讀屏先念到是哪一天的清單【AI 推導】
  moreListClose: '關閉',
  // 2026-11-26 加(事件詳情浮層):× 同 Popover 預設「關閉」;欄位名與佔位字【AI 推導】(佔位照 InlineEdit 空值的「加上…」寫法,inline-edit.spec.md「空值」)
  detailClose: '關閉',
  detailTitle: '標題', // 內文「標題」欄的標籤(可改時才有;2026-11-27 前是標題列就地編輯的讀屏名稱「事件標題」)【欄位本身 DT-TITLE(定);標籤字 AI 推導】
  // 2026-12-08 起訖拆成兩欄(BL-353):「時間」一欄 → 「開始」「結束」兩欄【字 AI 推導:DatePicker.Range 兩端的預設讀屏名「開始日期 / 結束日期」的前兩字,date-picker.tsx DEFAULT_LABELS】
  detailStart: '開始',
  detailEnd: '結束',
  // 結束改成比開始早時結束欄下方的錯誤說明(2026-12-08 BL-353;form-validation.spec.md 紅框之外必有文字訊息)【字 AI 推導】
  detailErrorEndBeforeStart: '結束不能早於開始',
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
  viewYear: '年',
  viewAgenda: '議程',
  viewSwitch: '檢視',
  // 2026-12-04 加(窄寬:檢視切換換成下拉鈕、「新事件」收進「…」)【字串 AI 推導;「更多操作」同 action-bar.stories.tsx 標題列的「…」】
  viewSwitchMenu: (viewName) => `${viewName}，檢視`,
  toolbarMore: '更多操作',
  toolbarMoreApplied: (label, applied) => `${label}(已套用:${applied.join('、')})`,
  // 2026-12-19 加(工具列 role="toolbar",BL-633)【字串 AI 推導;同導覽區「行事曆月份導覽」的「行事曆」開頭】
  toolbar: '行事曆工具列',
  weekPrev: '上一週',
  weekNext: '下一週',
  dayPrev: '前一天',
  dayNext: '後一天',
  yearPrev: '上一年',
  yearNext: '下一年',
  agendaPrev: (days) => `前 ${formatCount(days)} 天`,
  agendaNext: (days) => `後 ${formatCount(days)} 天`,
  viewNav: (viewName) => `行事曆${viewName}導覽`,
  weekGrid: (title) => `週行事曆，${title}`,
  dayGrid: (title) => `日行事曆，${title}`,
  year: (title) => `年行事曆，${title}`,
  agenda: (title) => `議程，${title}`,
  slot: (fullDate, time) => `${fullDate} ${time}`,
  allDay: '全天',
  allDayCell: (fullDate, eventCount) => `${fullDate}，全天，${formatCount(eventCount)} 個事件`,
  goToDay: (fullDate) => `${fullDate}，切到日檢視`,
  goToWeek: (week) => `第 ${String(week)} 週，切到週檢視`,
  goToMonth: (monthTitle) => `${monthTitle}，切到月檢視`,
  agendaDayOf: (day, total) => `第 ${formatCount(day)} 天，共 ${formatCount(total)} 天`,
  agendaFrom: (time) => `${time} 起`,
  agendaUntil: (time) => `至 ${time}`,
  agendaEmpty: '沒有事件',
}

/**
 * `labels` 參數與 I18nProvider、預設值合併成一份(每個鍵各自取;同 data-table.tsx resolveDataTableLabels):
 * 參數 → I18nProvider `calendar.<鍵>` → 預設;字串與函式(帶參數的句子)同一條路(2026-12-01 起 I18nProvider 也收函式,BL-086)。
 * 鍵清單就是 `DEFAULT_LABELS` 的鍵 —— 新增一個字只要在介面與預設值各加一行。
 * hook 版(lib/i18n/i18n-context.tsx `useI18nLabels`,依 I18nProvider 字表與 `labels` 參數 memo);2026-12-03 前 calendar.tsx 自己
 * `React.useMemo(() => resolveI18nLabels(t, 'calendar', DEFAULT_LABELS, labels), [labels, t])`,同一份計算(BL-018 拆檔時換成 hook)。
 */
export function useCalendarLabels(overrides: Partial<CalendarLabels> | undefined): CalendarLabels {
  return useI18nLabels('calendar', DEFAULT_LABELS, overrides)
}

/** 檢視切換的五個名稱,與這一個檢視的導覽區、‹ › 讀屏名稱。月檢視用 Calendar 的個別參數(`month`),其他檢視用 labels(calendar-views.spec.md「API」labels 那條) */
export function calendarNavNames(labels: CalendarLabels, view: CalendarView, agendaDays: number, month: { nav: string; prev: string; next: string }) {
  const viewNames = { month: labels.viewMonth, week: labels.viewWeek, day: labels.viewDay, year: labels.viewYear, agenda: labels.viewAgenda }
  const [prevName, nextName] = {
    month: [month.prev, month.next],
    week: [labels.weekPrev, labels.weekNext],
    day: [labels.dayPrev, labels.dayNext],
    year: [labels.yearPrev, labels.yearNext],
    agenda: [labels.agendaPrev(agendaDays), labels.agendaNext(agendaDays)],
  }[view]
  return { viewNames, navName: view === 'month' ? month.nav : labels.viewNav(viewNames[view]), prevName, nextName }
}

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
   * 來源清單(BL-112,2026-12-01;calendar-parts.spec.md「來源」):`{ id, name, color?, readOnly? }[]`,事件以 `eventSourceId` 指向其中一筆。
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
   * 年底那一週 en-GB 是第 53 週、en-US 是第 1 週。欄頭不是操作目標;週數格在沒開週檢視時也不是,
   * 開了週檢視(`views` 含 `week`)時週數是按鈕(名稱 `labels.goToWeek`):點整格或按 Enter 切到那一週的週檢視,一週第一個看得見的日子按 ← 走得到它
   * (calendar.spec.md「A11y 預設」週數鈕列;user 2026-12-04 選「方向鍵走得到」)。字串在 `labels`。
   */
  showWeekNumbers?: boolean

  /**
   * 週數怎麼數由產品決定(選填;只在開了 `showWeekNumbers` 時用到)。收到那一週的第一天(當地時間 00:00;照週起始日算,`hideWeekends` 藏起來的也算),
   * 回傳要寫的週數。不傳 = 照語系算(見 `showWeekNumbers`)。例:公司週從開工那一週起一路累計、每年不歸零 ——
   * `getWeekNumber={(firstDay) => Math.ceil(differenceInCalendarDays(firstDay, openedOn) / 7) + 1}`。
   * 三位以上的週數,週數欄會跟著變寬(calendar.spec.md「間距」週數欄寬列)。命名見 calendar.spec.md「API(第一段)」新增的名字。
   */
  getWeekNumber?: (firstDay: Date) => number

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
   *   layoutSpace.spec.md「五條怎麼一起用」第 2 題【AI 推導 2026-11-29】),格線保留、最後一週 / 最後一格 / 議程最後一天畫底線收尾
   *  (同 DataTable「不加框時，最後一行保留底線自然收尾」);工具列自己帶左右內距 `--layout-space-loose`,字對齊內容的左右邊距。
   *   容器那三邊不給內距(DS 既有「子元件貼齊有內距容器邊」的做法:容器撤內距、子元件自己帶 —— overlay-surface.spec.md「List-as-region in overlay body」)。
   * 0.1.0-beta.153 的 `bordered` 已移除(框跟著貼邊走,不再分開設;0.x 相容政策不留舊名)。
   */
  flush?: boolean

  /**
   * 工具列由產品自己組(BL-137,2026-12-01;calendar.spec.md「工具列」):傳了就整列換成這裡的內容,放在同一個工具列容器裡
   * (一列 sm、子項 gap-2、貼邊時左右 loose —— 容器與間距照舊由 Calendar 給,不另訂排法)。用 DS 的標準零件組:`CalendarNavigation`
   * (包住 `CalendarTodayButton` / `CalendarPrevButton` / `CalendarNextButton`)、`CalendarTitle`、`CalendarViewSwitch`、`CalendarCreateButton`,
   * 再加產品自己的按鈕(篩選、⋮、來源…)、拿掉不要的;不傳 = 預設排法(左 今天 ‹ › + 標題,右 檢視切換 + 新事件 = 拆零件前的長相)。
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
   * 工具列期間標題的下限(px;預設 `128`,calendar.spec.md「工具列」標題條)。標題是工具列裡唯一可壓縮的項目:空間不夠時它先縮到這個寬、
   * 縮到了按鈕才開始收(檢視切換換成下拉鈕 → 「新事件」收進「…」);比這個寬長的標題截斷、出完整文字提示。
   * 下限的原則(user 2026-12-04 D13,逐字見 action-bar.spec.md 第七節「搜尋框 / 標題」下限列):越小越好,取「這個寬顯示出來的內容在這個情境還能接受」;
   * 內容越可控、越短,下限可以越小 —— 行事曆的標題可預測(預設 128 = zh-TW 必須完整的標題裡最長的日檢視「2026年10月30日」125;英文介面又開日檢視時傳 156;這些字寬是 macOS 系統 UI 字型實量,DS 不載入字型檔、換平台字型寬度就變,規格同條),產品依自己的語系與提供的檢視調:一個行事曆一個值、不隨目前檢視切換(階梯只看工具列寬);只有月檢視的 zh-TW 行事曆可傳 96(月 89 完整)。
   * 標題本身沒有保護用的下限(任何寬都畫得出來,只是截斷),所以這個值就是有效下限,可以比預設小(props-naming.md 尺寸表「子部位的下限」)。
   * 命名:子部位前綴 `title`(同 `titleAs`)+ DS 上下限的名字 `minWidth`(props-naming.md「尺寸參數」);
   * Ant Design Table 欄位 `minWidth`「Min width of this column」(https://github.com/ant-design/ant-design/blob/bf317a2426fa5a8465bb54f6d0f6e7825dcf0d01/components/table/index.en-US.md#L226)、
   * Adobe React Spectrum style props `minWidth`(https://react-spectrum.adobe.com/react-spectrum/styling.html)。
   */
  titleMinWidth?: number

  /**
   * 自訂事件方塊的內容。每一段呼叫一次:跨日長條換週切開、被「+N」切開時,同一筆事件會收到好幾次,第二個參數 `segment` 說明這一段的
   * 延續(isStart / isEnd / continuesBefore / continuesAfter / isSegmentRepeat;畫延續或重複標題用)。
   * 外層(位置、寬、命中、按鈕角色、Enter / Space、焦點框)由本元件擁有;回傳的內容要放得進一列的高度(`--tag-height-md`,
   * 車道等距)、鋪滿外層、不可再巢狀按鈕或連結(calendar.spec.md「renderEventTile 的鍵盤責任歸屬」「滑過責任歸屬」)。
   */
  renderEventTile?: (event: CalendarEvent, segment: CalendarEventSegment) => React.ReactNode

  className?: string

  /** locale(預設 'zh-TW' = DS 日期元件共用的 `DEFAULT_DATE_LOCALE`) */
  locale?: string

  /**
   * 事件開始時間的格式(`Intl.DateTimeFormat` 的選項,與 `locale` 一起用;傳了就整份取代預設,不合併)。
   * 預設 `{ hour: 'numeric', minute: '2-digit' }`(DS 日期元件共用的時間寫法,12 / 24 跟語系):zh-TW「上午10:00」、en-US「10:00 AM」、
   * en-GB「10:00」(calendar.spec.md「資料語意」時間顯示)。詳情開始 / 結束兩欄(平常與編輯中)的時間段也用這一份。
   * 月格只顯示開始時間:有時段的事件在標題前、滿 24 小時的有時段長條在含真起點的那一段標題前;窄寬時不顯示(calendar.spec.md「窄寬度」(1))。
   * 事件的讀屏名稱用同一個格式(`labels.event` 收到的 `when`)。時區一律是瀏覽器的時區 —— 顯示用時區參數第二段再定(calendar.spec.md「API(第一段)」)。
   * 命名同 FullCalendar `eventTimeFormat`(<https://fullcalendar.io/docs/eventTimeFormat>)。
   */
  eventTimeFormat?: Intl.DateTimeFormatOptions

  /**
   * 事件的**日期段**寫法 —— 與 DatePicker 同一組設定(`DateFormatOptions` = `formatOptions` + `locale` + 日期段寫法函式 `format`,產品給 DatePicker 的那一份可以原樣傳進來)。
   * 套用的地方:詳情開始 / 結束兩欄(平常與編輯中的字;編輯中那兩個 `DatePicker` 的語系也是它)、議程裡滿 24 小時的有時段事件讀屏名稱的起訖日期時刻
   * (兩處同一份寫法,calendar.spec.md「事件詳情浮層」開始 / 結束;看得見的第二行只寫這一天的時間)。不套用:格陣與工具列的標題、星期名、議程左欄的日期(月 + 日 + 星期的標題寫法)、
   * 其他讀屏名稱裡的日期 —— 那些跟 `locale` 走。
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
   * 開哪幾種檢視,也是工具列切換鈕的順序;預設 `['month']`(週 / 日 / 年 / 議程看產品的資料決定開不開,理由見 calendar.tsx DEFAULT_VIEWS)——
   * 只開一種時不畫切換鈕(看 `views` 有幾項,不看回呼有沒有傳)【AI 推導】。
   * 順序必須照時間跨度由小到大(日 → 週 → 月 → 年)、議程放最後,停用的項目一樣算;DS 照陣列畫、不自動排序,排錯 → 開發提醒 `calendar/views-order`
   *(寫錯類,不能認領;BL-435,user 2026-12-11 採乙;規則 calendar-views.spec.md「API」)。
   * 一項可以寫成 `{ view: 'week', disabled: true, disabledReason: '即將推出' }`:照畫在切換裡、不能切過去,給了原因的方向鍵停得到、
   * 滑過與聚焦出原因、讀屏念得到(BL-096,2026-12-01;規則 segmented-control.spec.md「狀態 › disabled」)。停用的項目也算一項 ——
   * 月 + 停用的週 / 日 = 3 項,照畫切換。
   */
  views?: readonly CalendarViewOption[]
  /**
   * 目前的檢視(受控);`defaultView` 預設 = `views` 裡有月而且月沒停用 → 月,否則第一個沒停用的(BL-435,user 2026-12-11
   * 「我覺得ds可以預設開啟月？」+「可以」;2026-12-01 到 0.1.0-beta.161 = 第一個沒停用的,更早 = `views[0]`)。
   * 不在 `views` 裡或那一項停用了 → 開發期警告、畫同一條規則的預設檢視(停用項不得是目前的檢視,同 SegmentedControl 契約)。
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
