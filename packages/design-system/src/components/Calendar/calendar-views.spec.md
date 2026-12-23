# Calendar 週 / 日 / 議程檢視(calendar 的分節)

> **本檔是 Calendar 第二段(週 / 日 / 議程)的規格**(2026-11-28 新開:`calendar.spec.md` 扣掉自動維護段已近 `packages/design-system/ds-canonical/hooks/lib/_size_budget.sh` 一般規格的上限 500,月檢視那份只留指標)。四種檢視共用的部分(定位、資料語意、外殼、工具列共用規則、事件詳情浮層、「+N」清單浮層、禁止事項)住 `./calendar.spec.md`,本檔只寫週 / 日 / 議程多出來的;本檔內文沒寫檔名的節名(例「見「外殼」」)指 `./calendar.spec.md` 的節。
>
> **Layout Family**:同 `calendar.spec.md`(非 4-Family,屬 page-composite);本檔不另立 family。
>
> 標記同 `calendar.spec.md`:【VIEW-KB(定)】這類代號 = user 的決定,原話逐字收在 `./calendar-decision-ledger.spec.md`;【AI 推導】= 由既有規範或研究推出,user 可推翻。研究正本(一手來源逐字、選項與實拍):交接資料夾 `notes/decisions/research-calendar-views-2026-11-28.md`(下稱「研究」,D1–D27 = 它的推導表)。

## 實作狀態

0.1.0-beta.154 第一批:API、週 / 日時間格(版面、時間欄、全天列、事件方塊、重疊與「+N」、現在時間線、點空白新增、鍵盤)、議程、檢視切換。**第二批(未做,BL-004)**:拖選新增(拖選中的樣子已定,見「選取與拖拉」)、時間格跨天拖(開工前補一手研究,研究第五節)、顯示用時區 `timeZone`(研究 D14);月檢視週數點了切週檢視【Q10b(定)】0.1.0-beta.160 已做(`calendar.spec.md`「Cell 規則」週數欄、「A11y 預設」週數鈕列)。

## API(第二段新增)

```tsx
<Calendar
  views={['day', 'week', 'month', 'agenda']}  // 開哪幾種、切換鈕的順序(日 → 週 → 月、議程最後);預設 ['month'](只開一種 → 不畫切換)
  view="week" / defaultView="week"            // 目前的檢視;defaultView 預設 = 有月開月、沒有月開第一個沒停用的(BL-435);onViewChange 同慣例
  onViewChange={(view) => …}
  onDateClick={(date, { allDay }) => …}       // 月格與全天列 allDay: true(date = 那天 00:00);時間格 allDay: false(date = 被點那一格的開始時刻)
  scrollTime="07:00"                          // 週 / 日一開始捲到哪個時刻(HH:mm),預設 07:00(D21)
  agendaDayCount={7}                          // 議程一次列幾天,預設 7(研究 Q2 甲)
/>
```

- 型別 `CalendarView = 'month' | 'week' | 'day' | 'agenda'` 從根出口匯出。`views` 的一項也可以寫成 `{ view, disabled, disabledReason }`(型別 `CalendarViewOption`,0.1.0-beta.158,BL-096):照畫在切換裡、不能切,規則住 `./calendar-parts.spec.md`「檢視先開一種」。`view` 不在 `views` 裡或那一項停用了 → 開發期警告、畫預設檢視(下一條)。
- **預設檢視**【DEFAULT-MONTH(定)】(user 2026-12-11「我覺得ds可以預設開啟月？」,協調者問「預設開月、沒有月才開第一個」後回「可以」;原話與出處 `governance/backlog/items.json` BL-435 `source`):沒寫 `defaultView` 也沒受控 `view` 時,`views` 裡有月而且月沒停用 → 開月;否則開第一個沒停用的(全部停用 = 違反契約,仍畫第一項)。產品要別的起始檢視 → 寫 `defaultView`,或自己控制 `view`。判斷只住 `./calendar-layout.ts` `calendarDefaultView`(全在 `scripts/tests/test-calendar-layout.mjs`:判定表 V2、`calendar.tsx` 起始與退回只問它 V4、開發 / 正式兩份建置打開的檢視 V3)。0.1.0-beta.161 以前 = 第一個沒停用的(2026-12-01 前 = `views[0]`):沒寫預設、陣列第一個不是月的產品,升級後打開的檢視從第一個變成月。
- **`views` 的順序**【VIEWS-ORDER(定)】(user 2026-12-11「照你建議」= 協調者建議的乙:產品照舊用陣列決定順序,排錯時 DS 發開發提醒、算不能認領的寫錯;不採 DS 自動排序。出處同上 BL-435):順序必須照時間跨度由小到大 —— 日 → 週 → 月,議程放最後;停用的項目一樣算順序。DS 照陣列畫、不自動排序;排錯 → 開發提醒 `calendar/views-order`(寫錯類、不能認領,只在非正式建置檢查,出口 `../../lib/dev-warnings.ts`)。判斷只住 `./calendar-layout.ts` `calendarViewsOrderProblem`(同一支閘:判定表 V1、`calendar.tsx` 只在開發判斷底下問它 V4、開發模式建置兩面對照 V3)。世界級同一個先後:Google 日曆「In the top right, choose a view: Day, Week, Month, Year, Schedule, or 4 days.」(<https://support.google.com/calendar/answer/37189?hl=en&co=GENIE.Platform%3DDesktop>);Syncfusion Scheduler「By default, the Scheduler is configured with Day, Week, Work Week, Month, and Agenda views.」(<https://help.syncfusion.com/scheduler-sdk/react/schedule/views>);MUI X Scheduler 不傳時 `DEFAULT_VIEWS = ['day', 'week', 'month', 'agenda']`(<https://github.com/mui/mui-x/blob/c491e013ab52c2341e723fb3ec97f31810ef09cb/packages/x-scheduler-internals/src/use-event-calendar/EventCalendarStore.ts>)。
- **`views` 預設 `['month']`**【AI 推導】:不傳 `views` 的產品升級後畫面不變(0.1.0-beta.153 以前只有月檢視、沒有切換鈕),週 / 日 / 議程由產品明寫才開;留下的月檢視是 `calendar.spec.md`「何時用」放在哪裡已定的「月檢視是主區的主角」。週 / 日另外還要看產品的事件有沒有時段 —— 只有全天事件的行事曆(公司假日、休假表)開週 / 日只會是一片空的時間格,DS 不知道產品的資料(這一句只管週 / 日,議程列全天事件照樣有內容)。MUI X 不傳時四種全開、起始是週(`DEFAULT_VIEWS = ['day', 'week', 'month', 'agenda']`、`DEFAULT_VIEW = 'week'`,<https://github.com/mui/mui-x/blob/c491e013ab52c2341e723fb3ec97f31810ef09cb/packages/x-scheduler-internals/src/use-event-calendar/EventCalendarStore.ts#L22-L23>),DS 依上面的理由不照它。設計原則範例「使用指引」。
- `referenceDate` 在各檢視的意思:月 = 那個月;週 = 含它的那一週(週起始日照【WS(定)】);日 = 那一天;議程 = 從那一天起 `agendaDayCount` 天。
- **`onDateClick` 第二個參數 `{ allDay }`**【AI 推導】:時間格點空白 = 在那個時刻新增(D10),與月格的「在這天新增」是同一個動作,不另開回呼;多一個參數不破壞只收一個參數的寫法。同義先例 FullCalendar `dateClick`「Triggered when the user clicks on a date or a time.」、資訊帶 `allDay`(<https://fullcalendar.io/docs/dateClick>)。`readOnlyDates` 時時段與全天列也不能點(研究 D13)。
- 命名三重測試(三題都過才採用):

  | 名字 | ① 既有 DS 詞彙 | ② 世界級 | ③ 同字別義 |
  |---|---|---|---|
  | `view` / `defaultView` / `onViewChange` / `views` | DS 受控三件組 `value` / `defaultValue` / `onValueChange` 的同一形狀 | MUI X 同名(<https://mui.com/x/react-scheduler/event-calendar/views/>)、Mantine `view` / `onViewChange`(<https://mantine.dev/llms/schedule-schedule.md>) | 無(DS 原始碼沒有別的 `views` 參數) |
  | `scrollTime` | 本元件 `eventTimeFormat` 的 `*Time` 寫法 | FullCalendar `scrollTime`(<https://fullcalendar.io/docs/scrollTime>)、Mantine `startScrollTime`(<https://mantine.dev/schedule/week-view/>) | 無 |
  | `agendaDayCount` | DS「數量」參數用 `*Count`(`Skeleton` `count` 這類) | MUI X `viewConfig.agenda.dayCount`(<https://mui.com/x/react-scheduler/event-calendar/preferences/>);Syncfusion `agendaDaysCount`(<https://unpkg.com/@syncfusion/ej2-schedule@35.1.46/src/schedule/base/schedule-model.d.ts>) | 無 |

- `labels` 新增的鍵(預設繁中,逐鍵可覆寫):檢視名 `viewMonth` / `viewWeek` / `viewDay` / `viewAgenda`(「月 / 週 / 日 / 議程」,`../SegmentedControl/segmented-control.spec.md`「何時用」)、切換鈕組名 `viewSwitch`、窄時下拉鈕的名稱 `viewSwitchMenu`(收檢視名,預設「日,檢視」)與工具列末端「…」的名稱 `toolbarMore`(「更多操作」;兩鍵 0.1.0-beta.160)、工具列本身的名稱 `toolbar`(「行事曆工具列」;0.1.0-beta.168,`role="toolbar"`)、各檢視 ‹ › 的名稱(`weekPrev` / `weekNext` / `dayPrev` / `dayNext` / `agendaPrev` / `agendaNext`;月檢視照舊用 `prevAriaLabel` / `nextAriaLabel`)、導覽區名稱 `viewNav`、格陣 / 清單名稱 `weekGrid` / `dayGrid` / `agenda`、時段 `slot`、全天列 `allDay` / `allDayCell`、欄頭日期鈕 `goToDay`、月檢視週數鈕 `goToWeek`(0.1.0-beta.160)、議程空白 `agendaEmpty`(「沒有事件」【Q11(定)】)。時間格的「+N」讀屏名稱沿用 `more`(日期段多帶時間範圍)。

## 工具列(各檢視)【AI 推導,除非另標】

- **檢視切換**:`SegmentedControl` `sm`,放「新事件」左邊(`calendar.spec.md`「工具列」檢視切換條;工具列放不下時換成下拉鈕,同檔窄寬那條);項目順序 = `views` 的順序(下拉選單裡同順序;順序規則見「API」`views` 的順序);只開一種檢視時不畫。切檢視時 `referenceDate` 不變(週 → 日 = `referenceDate` 那一天)。
- **標題**【TITLE-MONTH(定)】(user 2026-12-02,原話見 `./calendar-decision-ledger.spec.md` TITLE-MONTH 列;取代研究推導的 D4 寫法「週 / 議程 = 起訖日期區間、日 = `dateStyle: 'full'`」):週 / 議程 = 這一段的年月(`{ year: 'numeric', month: 'long' }`,同 `calendar.spec.md` 月檢視標題那一支);第一天與最後一天不在同一個月(含跨年)= 月份區間;日 = 年月日、不寫星期(`dateStyle: 'long'`)。**月份區間的字樣要與單一月份標題一致**【AI 推導,依兩條前例:`./calendar-formatters.ts` 長條讀屏日期「不用 formatRange:zh-TW 的區間會換成…數字樣式、與單日…不一致」、`../DatePicker/range-format.ts` `formatRangeWithDateSegment`「日期段分屬兩端 → 兩端各自整段寫,中間接 Intl 這個語系的區間連接字」】:`Intl` `formatRange` 排出來的每一段(年 / 月與字面字,區間連接字除外)都與單一月份標題同樣式 → 照 formatRange;有任何一段不同(zh-TW / ja-JP 的區間換成數字式「2026/7至2026/8」)→ 兩端各用單一月份標題整段寫,中間接 Intl 這個語系的區間連接字(`rangeConnectorSpan`,不寫死「至」「–」)。2026-12-02 實測:zh-TW 同月「2026年7月」、跨月「2026年7月至2026年8月」、跨年「2026年12月至2027年1月」、日「2026年7月15日」(同月 / 跨月 / 日是 Storybook 的 Chromium 畫出來的字,閘 VT1–VT5);en-US 同月「July 2026」、跨月「July – August 2026」、跨年「December 2026 – January 2027」(連接字兩側是細空白)、日「July 15, 2026」;ja-JP 跨月「2026年7月～2026年8月」(zh-TW 跨年、en-US、ja-JP 是 Node 24 的 Intl,判定表 S8)。判斷住 `./calendar-layout.ts` `calendarPeriodTitle`(寫哪一種,判定表 `scripts/tests/test-calendar-layout.mjs` S7)與 `calendarMonthRangeText`(月份區間的字,S8);畫出來的字 `scripts/gates/browser/calendar-month-invariant.mjs` VT1–VT5。格陣 / 清單的讀屏名稱照舊收這個標題(`weekGrid` / `dayGrid` / `agenda`,見「週 / 日檢視」A11y),所以名稱一起變短;日期由欄頭 / 每一天的標題念。
- **‹ ›**(D3):週 ±1 週、日 ±1 天、議程 ±`agendaDayCount` 天。**今天**:跳到含今天的那一段(議程 = 從今天起),鍵盤停靠點落在今天。

## 週 / 日檢視

```
 [今天][‹][›] 2026年7月                     [日|週|月|議程][+ 新事件]   ← 工具列
┌──────────────────────────────────── ─ ─┐ ← 格子區外框(同月格)
│            週日 12     週一 13     週三 (15) │ ← 星期列:星期 + 日期框(今天實心底);無底色、不畫直線;不捲
├────────┬──────────┬──────────┬────── ─ ─┤ ← 星期列底線(保留)
│   全天 │ ███ 長條 ███████████  │           │ ← 全天列:同月格長條、上限 3 列(含「+N」);不捲
├────────┼──────────┼──────────┼────── ─ ─┤
│上午9時 │          │┌產品週會┐ │┌站會┐┌+3┐ │ ← 時間欄 / 時間格(只有這一塊捲)
│        │- - - - - │└────────┘ │└────┘└──┘ │   整點實線、半點淡虛線
│        │━━━━━━━━━━ 現在時間線(只在今天那一欄)━│
```

- **外殼**:框只圍「星期列 + 全天列 + 時間格」(D1;`calendar.spec.md`「外殼」第一條已寫【AI 推導:第二段照同一條】);`flush` 同月 —— 不貼邊一定有框、貼邊一定沒框(最後一格畫底線收尾)【FRAME-FLUSH(定)】。**只有時間格捲**,工具列、星期列、全天列不捲(D23)—— 全天列放在捲動區外,同月格星期列的做法(`calendar.spec.md`「Cell 規則」星期列「不跟週列捲、不做 sticky」),與 user 研究要求裡「sticky在header底下的全天事件格」看到的是同一個結果。日檢視 = 只有一欄的週檢視。`hideWeekends` 時週檢視拿掉那幾欄(研究 D25);日檢視與議程不受影響:週末那天照樣到得了、事件照列;週 / 日不畫週數(週數欄是月檢視的;週 / 日的日期在欄頭)【AI 推導】。
- **星期列**(D5):樣式同月【WEEKDAY-HEAD-PLAIN(定)】(`calendar.spec.md`「Cell 規則」星期列,user 2026-11-29「圖可以」):不畫底色;星期與日期框的字都是 `text-fg-secondary`、字重 500(今天的實心底照舊 `bg-info text-on-emphasis`);**每欄之間與左上角(時間欄頂)都不畫直線**(2026-11-29 前每欄 `border-r border-divider`、與時間格欄線對齊),時間格與全天列自己的欄線不動;保留星期列底與全天列底兩條橫線(固定區與捲動區的分界;時間欄本來就沒有整點線)。拿線的寫法【AI 推導】= 格線改透明、寬照舊 1(`border-transparent`):每格內容框與下方的格同寬,置中與左上角 `max-content` 欄寬都不因拿線位移。每欄 =「星期 + 日期框」中間隔 4、**整組水平置中**,跟月格星期列置中是同一條(月格【C10(改)】「…所以星期可能置中…」)【WEEK-HEAD-CENTER(定)】(2026-11-29 前靠左排 = 研究第十節實拍探針的排法)。世界級:MUI X 週 / 日標頭的星期與日期鈕 `alignItems: 'center',`(`DayTimeGridHeaderContent` / `DayTimeGridHeaderButton`,<https://github.com/mui/mui-x/blob/0a1818ddb6c8615bc9bc2acf0f9f065a5b01ddb6/packages/x-scheduler/src/internals/components/day-time-grid/DayTimeGrid.tsx>);FullCalendar `.fc th{text-align:center}`(<https://cdn.jsdelivr.net/npm/@fullcalendar/core@6.1.22/internal-common.js>);React Big Calendar `.rbc-header {` … `text-align: center;`(<https://cdn.jsdelivr.net/npm/react-big-calendar@1.20.0/lib/css/react-big-calendar.css>);Toast UI 週、月都靠左 `.toastui-calendar-day-name-item {` … `text-align: left;`(<https://cdn.jsdelivr.net/npm/@toast-ui/calendar@2.1.3/dist/toastui-calendar.css>)—— 四家三家置中。日期框 = 月格日期框(24、`rounded-full`、今天 `bg-info text-on-emphasis`、1 號「7月1日」)。**週檢視且有開日檢視時,日期框是按鈕,點了切到那一天的日檢視**(D19;MUI X「On a header cell: activates the day button (navigates to that day's view)」<https://github.com/mui/mui-x/blob/master/docs/data/scheduler/accessibility/accessibility.md>;Mantine `onViewChange?.('day')` <https://github.com/mantinedev/mantine/tree/master/packages/@mantine/schedule>);沒開日檢視或在日檢視裡是文字。按鈕不另加滑過底(同月格日期鈕,只有手形)。
- **全天列**(D6):同月格全天 / 跨日長條(`calendar.spec.md`「事件的兩種長相」左欄、「跨日長條」、「格內排序」),一列放幾條照月格車道;**上限 3 列,放不下時第 3 列換「+N」、點了開同一種清單浮層**(研究 Q5 甲;BL-004「全天列塞不下 = 月格 +N 清單」AI 直接定)【AI 推導】,清單列出那一天的全天事件【AI 推導】。沒有全天事件時仍留一列高(點了在那天新增全天事件)【AI 推導】。時間欄那一格寫「全天」(`labels.allDay`)。
- **時間欄**【TIMECOL-INSET(定)】:字左右各 8 = 格子內距 4 + 字的內距 4(同月格事件文字的兩層內距,`calendar.spec.md`「間距」),欄寬 = 8 + 最寬的刻度字 + 8 + 格線 1(標準密度 zh-TW 最寬「上午10時」→ 74;最寬字只算看得見的刻度字與「全天」);星期列左上角那格、全天列、時間格三個格陣容器各放一份同一個不可見的最寬字、欄寬用 `max-content`,三處一起改、欄線對齊;字樣同週數(`text-body` 一般字重 `text-fg-secondary`)、靠右、不截斷【AI 推導】。**字的中心壓在整點線上**【HOUR-LABEL-ON-LINE(定)】:24 高的框置中對準那條整點線的中心(整點線 = 上一格的底線,畫在那一格底部裡面;框往上移半個框、再往上半條線),各種密度都一樣;**0 時不寫字**(那條線就是捲動區頂,字會被切掉一半),24:00 也沒有字,所以刻度字是 1–23 時。世界級(字的上下位置,2026-12-09 實測週檢視):Toast UI 壓線 `transform: translateY(-50%);`、0 時那個字 `.toastui-calendar-timegrid-time-first {` … `visibility: hidden;`(<https://cdn.jsdelivr.net/npm/@toast-ui/calendar@2.1.3/dist/toastui-calendar.css>);MUI X 壓線(實測字的中心在線下 1)、0 時不畫 `{index === 0 ? null : formatTime(locale, hour * 60, ampm)}`(<https://github.com/mui/mui-x/blob/0a1818ddb6c8615bc9bc2acf0f9f065a5b01ddb6/packages/x-scheduler/src/internals/components/day-time-grid/DayTimeGrid.tsx#L585>);不採:FullCalendar 字在線下那一格裡置中 `.fc-timegrid-slot-label{vertical-align:middle}`(<https://cdn.jsdelivr.net/npm/@fullcalendar/timegrid@6.1.22/internal.js>)、React Big Calendar 字頂貼線(<https://cdn.jsdelivr.net/npm/react-big-calendar@1.20.0/lib/css/react-big-calendar.css>)。2026-11-29 前寫「照週數欄同一套」(user 追問「佔位邏輯是否應該跟週數類似」→ 研究 8.2)、左右各 4(欄寬 66):視覺上不成立 —— 週數字在 24 框裡置中,離格線約 7.3,靠右的時間字只離 4。世界級(字到欄邊):MUI X `paddingInline: theme.spacing(1),` `textAlign: 'end',`(= 8,<https://github.com/mui/mui-x/blob/0a1818ddb6c8615bc9bc2acf0f9f065a5b01ddb6/packages/x-scheduler/src/internals/components/day-time-grid/DayTimeGrid.tsx#L314-L315>);FullCalendar `.fc-timegrid-slot-label-cushion{padding:0 4px}`(<https://cdn.jsdelivr.net/npm/@fullcalendar/timegrid@6.1.22/internal.js>);React Big Calendar `.rbc-label {` `padding: 0 5px;`(<https://cdn.jsdelivr.net/npm/react-big-calendar@1.20.0/lib/css/react-big-calendar.css>);Toast UI `.toastui-calendar-timegrid-time {` … `right: 5px;`(<https://cdn.jsdelivr.net/npm/@toast-ui/calendar@2.1.3/dist/toastui-calendar.css>)。刻度只寫整點,寫法 `Intl` `{ hour: 'numeric' }`(zh-TW「上午9時」),`eventTimeFormat` 若指定 `hour12` / `hourCycle` 一起套用(D8)【AI 推導】。
- **時間格**:一格 = 半小時、高 29 = 上縫 2 + 事件列 24 + 下縫 2 + 格線 1(一小時 58)【SLOT-29(定)】—— 由事件推出:半小時事件方塊 = 月格事件列 24(2026-11-29 前直接等於列高單位 24、一小時 48(研究 D22),半小時方塊只剩 21);**29 是下限**(user 2026-12-08 澄清:不小於 29 都可接受),現行取 29、不因短事件加高(短事件的字由【SHORT-30(定)】解決,見「事件方塊」位置);整點線 = `border-divider` 實線,半點線 = 同色虛線(研究 Q6 乙;BL-004「整點線 + 半點淡虛線」先照建議做)【AI 推導】;欄與欄之間一條格線,最後一欄不畫右線、最後一格不畫底線(外框當那一條,同月格);有方塊畫過 24:00 時那一條照畫、底下多留一段(見「事件方塊」位置)【MIDNIGHT-EXTEND(定)】。上班時段不上色(D20)。每次切進週 / 日檢視時捲到 `scrollTime`(預設 07:00,研究 D21);按 ‹ › 換週 / 換天、按「今天」都維持目前的捲動位置。
- **空白時段**:滑過不變色、只有手形(研究 Q7 甲;BL-004 AI 直接定,同月格【CELL-HOVER(定)】)【AI 推導】;點了 `onDateClick(那一格的開始時刻, { allDay: false })`,也把鍵盤停靠點帶過來(同月格「點格內空白處也把鍵盤位置帶過來」)。點到事件、「+N」不新增(格子略過,同月格「命中區」;不擋冒泡)。

### 事件方塊【WEEK-LOOK(定)】

- **長相 = 丙**:淡底(= 月格全天長條 `CAT_EVENT`,step-1 底 / step-7 字 / 滑過 step-2;neutral = `CAT_EVENT_NEUTRAL`;唯讀 `CAT_SUBTLE`),**沒有色條**;全天列與時間格同一種長相。深色主題墊不透明底(= 月格長條的 `bg-canvas` + `--surface` 兩層,`calendar.tsx` 長條墊底那一段),格線不透出來【「不透出格線」是 user 第一輪的問句方向「可能不希望其底下分格線透出來？」;做法沿用月格長條是 AI 推導】。深色的淡底不變成實色(`CAT_EVENT` 第 1 階底 / 第 7 階字在深色自動換深色淡底 + 亮字,`../../tokens/color/color.spec.md`「Tag 為什麼是「primitive 靜態 + semantic 互動」混合存取」)。
- **來源色條**【CLICKUP-BAR(定)】:屬於某個來源的事件,全天列長條與時間格淡底方塊的字前面一律有一條來源色條(幾何見 `./calendar.spec.md`「色條的幾何」),畫法同月格長條(`./calendar.spec.md`「事件的兩種長相」前綴列與「色條永遠代表來源」;user 2026-12-01 定,原話見 `./calendar-decision-ledger.spec.md` CLICKUP-BAR 列);色條內縮後方塊圓角裁不到它,四角左右對稱(`./calendar.spec.md`「色條永遠代表來源」色條的幾何那一條)。與 WEEK-LOOK 原話「…其實事件都不會有左側垂直槓線…」(全句見 `./calendar-decision-ledger.spec.md` WEEK-LOOK 列)的關係【AI 解讀】:WEEK-LOOK 的「沒有色條」照舊管沒有來源的事件(有底色的長相不畫色條);有來源的事件依較晚的 CLICKUP-BAR(色條永遠代表來源)一律畫,前一版「縮小為不畫類別色條」的讀法隨 SOURCE-STRIP 一起失效。
- **位置**:上緣 = 開始時刻、高 = 長度(一小時 58);四周留縫 —— 四邊各 2(格內空隙的一半,並排兩筆之間 4;**上下量的是方塊到線**:開始那條線的下緣 → 方塊上緣 = 2、方塊下緣 → 結束那條線的上緣 = 2)【SLOT-29(定);左右 2 是 AI 推導,研究第十節實拍探針的值;上下 2026-11-29 前是 1】;`rounded-md`。格線是每一格自己的底線(畫在格高裡),所以高 = 長度 × 58 / 60 − 2 × 2 − 1(線寬),半小時 = 24;結束在 24:00 而有外框、且沒有方塊畫過 24:00 時那條線是外框(在捲動區外)、不扣線寬。算式只住 `calendar-geometry.ts` `calendarTimeBlockBox`,「+N」方塊同一支。2026-11-29 前高只扣 2、下緣貼著線(實量「衝刺規劃會議」14:00–15:30:上縫 1、下縫 0)。**不到 30 分的事件(含零長度的截止時刻)一律畫成 30 分鐘大小**(= 半小時方塊 24、寫一行正常大小的字,見下方「內容」)【SHORT-30(定)】;撐高的部分照舊算進排位置(`calendar-layout.ts` `layoutTimeDay`:結束 = 真正的結束與「開始 + 30 分」取晚的),不會蓋到下一筆 —— 緊接的短事件因此並排,放不下的照「重疊與「+N」」收進「+N」;開始在 23:30 之後的一樣畫成一整行,**往下畫過 24:00 那條線、不壓回 24:00**【MIDNIGHT-EXTEND(定)】(user 2026-12-09「確定不違背世界級的設計就照你建議」;協調者核對的條件:四家裡 FullCalendar、React Big Calendar、MUI X 往下畫過 24:00,Toast UI 裁到 24:00,沒有一家往上挪;三個做法與原話出處見 `./calendar-decision-ledger.spec.md` MIDNIGHT-EXTEND 列):時間格在 24:00 底下多留「最晚那一塊超出的高度」(看得見的日子裡算,最多 29 分 × 58 / 60 ≈ 28;方塊下緣離捲動區底 3 = 縫 2 + 線 1,同一般格子),沒有超出時多留 0、捲動高度不變;有超出時 24:00 那條線照畫(有外框也畫,外框在多留的那一段底下)。過夜事件開始那天的那一段同樣至少 30 分、可以畫過 24:00【AI 推導;user 選丙時問的是開始在 23:30 之後的短事件,給 user 看的對照圖裡沒有過夜事件,這句是把丙外推到過夜事件開始那天的那一段】。2026-12-09 前只畫到 24:00、方塊比 24 矮、字被裁掉、另出完整標題提示(AI 推導,已取代)。世界級(短事件怎麼畫;四家行事曆元件都一律寫字、格子不因短事件加高,靠事件方塊的最小高度):Google 日曆 2020-07-07 起短於 25 分的事件預設照實際長度畫,設定「Display shorter events the same size as 30 minute events」可改回同 30 分大小,而「To maintain clear legibility of characters, this is OFF by default for accounts in Arabic, Chinese, Japanese, and Korean.」—— 中文帳號預設 = 短事件畫成 30 分大小(<https://workspaceupdates.googleblog.com/2020/07/better-visualize-shorter-meetings-in-calendar.html>;Google 日曆說明中心同一個設定:「Make events that are less than 30 minutes the same size as 30-minute events.」(<https://support.google.com/calendar/answer/6084644?hl=en&co=GENIE.Platform%3DAndroid>,Android 版說明頁));Toast UI 最矮 = 一格半小時 `const minEventHeight = timeGridRows[0].height;`、預設一行「HH:mm 標題」(<https://cdn.jsdelivr.net/npm/@toast-ui/calendar@2.1.3/dist/toastui-calendar.mjs>)—— 本條同這兩家。**不採** FullCalendar(最矮 `eventMinHeight: 15,`、方塊不到 `eventShortHeight: 30,` px 改成短事件長相、標題縮成 `--fc-small-font-size:.85em`,<https://cdn.jsdelivr.net/npm/@fullcalendar/core@6.1.22/internal-common.js>)與 MUI X(最矮 `minHeight: 11.5,`、字縮到 `` `min(${fontSize}, 11px)` ``,<https://github.com/mui/mui-x/blob/83cf7d614af174dd5da13f06a1a580ccf561d949/packages/x-scheduler/src/internals/components/event/time-grid-event/TimeGridEvent.tsx>)的縮字做法:中文縮到 12px 以下不好讀,也就是 Google 公告裡中文帳號預設畫成 30 分大小的理由。世界級的縫(上 / 下 / 左 / 右)都在 0–3 之間、沒有統一值,我們的 2 / 2 / 2 / 2 在範圍內:

  | 家 | 上 | 下 | 左 | 右 / 並排間 | 原文 |
  |---|---|---|---|---|---|
  | FullCalendar | 0 | 1 | 2 | 2.5% | `.fc-timegrid-event{margin-bottom:1px}`、`.fc-direction-ltr .fc-timegrid-col-events{margin:0 2.5% 0 2px}`(<https://cdn.jsdelivr.net/npm/@fullcalendar/timegrid@6.1.15/internal.js>) |
  | MUI X | 1 | 0 | 0 | 右 12 | `top: 'calc(var(--y-position) + 1px)',`、`'--time-grid-event-column-gap': '12px',`(<https://github.com/mui/mui-x/blob/0a1818ddb6c8615bc9bc2acf0f9f065a5b01ddb6/packages/x-scheduler/src/internals/components/event/time-grid-event/TimeGridEvent.tsx#L133-L142>) |
  | Toast UI | 0 | 2 | 0(第一筆) | 並排間 2 | `defaultMarginBottom = 2`、`TIME_EVENT_CONTAINER_MARGIN_LEFT = 2`(<https://cdn.jsdelivr.net/npm/@toast-ui/calendar@2.1.3/dist/toastui-calendar.mjs>) |
  | Mantine | 1 | 1 | 1 | 1 | `.event {` `padding: 1px;`(<https://cdn.jsdelivr.net/npm/@mantine/schedule@9.8.3/esm/components/ScheduleEvent/ScheduleEvent.module.mjs.map>) |
- **內容**:**標題在前**(窄方塊實拍後的更正,研究第十節;MUI X `// Tall events stack the title over the full time range`,<https://github.com/mui/mui-x/blob/master/packages/x-scheduler/src/internals/components/event/time-grid-event/TimeGridEvent.tsx>;Syncfusion、DevExtreme 實拍同);長度 ≥ 1 小時:第一行標題(24 高、置中)、第二行時間區間(`formatRange`,`eventTimeFormat`);不到 1 小時:一行「標題 開始時間」一起截斷,截斷時滑過 / 聚焦出完整標題提示(同月格截斷提示);不到 30 分的照 30 分畫(見「位置」),一樣寫這一行、字級不縮【SHORT-30(定)】(2026-12-08 前不到 30 分不寫字、只有提示,是 AI 推導)。字級 `text-body` 一般字重、左右內距 8(同月格事件列)。
- **過夜事件**:時間格裡分兩天畫(各畫在那一天的部分,開始那天畫到 24 時、隔天從 0 時起),斷開那一端直角(同【Q3(定)】「一律」)【AI 推導;月格【Q7(定)】「只畫在開始那天」不變 —— 時間格的刻度只到 24 時(畫過 24:00 的只有撐到最短長度的那一段,見「事件方塊」位置)】。
- 點擊 / 滑過 / 唯讀 / 詳情 / `renderEventTile`:同月格(D7;`calendar.spec.md`「日期格與事件方塊」「事件詳情浮層」「renderEventTile 的鍵盤責任歸屬」)—— 自訂內容鋪滿方塊、裁在方塊裡。

### 重疊與「+N」【OVERLAP(定)、MORE-BLOCK(定)】

塞法照 FullCalendar `eventMaxStack`(研究 9.3 原始碼逐行):

1. 每一天一欄各自算。
2. 排序 = 開始早的在前 → 長的在前 → 標題(依 `locale`)—— FullCalendar `eventOrder: 'start,-duration,allDay,title'`,與月格「格內排序」同一套原則(時間格只有有時段的事件,「全天在前」用不到)。
3. 依序放進**最左邊空著的一道**;**只相接不算重疊**(10:00 結束與 10:00 開始不碰,`end` 不含)。
4. 一組(互相連鎖重疊的事件)要的道數 ≤ 欄寬放得下的道數 → 全部並排、平分欄寬;否則**讓出一道貼格子最右**放「+N」,左邊剩下的寬能放幾道就排幾道,其餘**整筆收起**(不切)。
5. 收起的依重疊連鎖併組(只相接不併),**一組一個「+N」**,高 = 那一組的時間聯集;數字 = 那一組的筆數,不設上限(同 `../OverflowIndicator/overflow-indicator.spec.md`「邊界案例」「大數值」)。
6. 點「+N」開同一種清單浮層(`calendar.spec.md`「「+N」清單浮層」外殼 / 標題 / 高度 / 鍵盤),**只列那一組被收起的事件**;位置 = 展開型、中心對齊那顆「+N」【AI 推導:月格的錨是格子,時間格的「格子」是半小時一格,改錨「+N」本身】。

- **上限依欄寬算**:一道最窄 60(= `calendar-geometry.ts` `CALENDAR_NARROW_COLUMN_MAX_PX`,月格「窄」門檻;user「…那事件最窄多寬可以照你建議」);放得下的道數 = ⌊(欄寬 − 讓出的那一道) ÷ 60⌋,至少 1。
- **「+N」長相** = tertiary 按鈕樣式(`../Button/button.tsx` tertiary:`bg-surface text-foreground border-border`、滑過字與框轉 `--primary-hover`)+ 事件同一套墊底(深色不透明)【AI 建議、依 SSOT 收斂:第七輪 user 是問句「用浮層底色跟用tertiary按鈕底色然後照事件邏輯一樣疊一層底，到底哪個比較合理比較SSOT?視覺有差異？」,協調者收斂為 tertiary + 墊底(「+N」是按鈕;浮層底色是浮層語意),實作圖給 user 看,不是 user 決定】;形狀同事件方塊(`rounded-md`、左右內距 8、第一行 24 高置頂、高 = 被收時段)【AI 推導】;**寬 = 內容寬**(字寬 + 左右內距 8 + 框),貼格子最右【MORE-BLOCK(定)】,同一組裡有幾顆「+N」時那一道取最寬那一顆【AI 推導】;左邊可顯示的事件填滿剩餘寬(每一組各自算)。月格「+N」不改【MORE-BTN(定)】。
- **為什麼不照 FullCalendar 疊上去**:我們並排不疊壓(= FullCalendar `slotEventOverlap: false` 那一種),「+N」讓出一道不蓋住看得到的事件(user「我比較傾向讓出一道」)。

### 現在時間線(D9)

今天那一欄、現在的時刻畫一條 `--info` 線(粗 2 = 兩條格線寬)【顏色由 DS 字典推得:`../../tokens/color/color.spec.md`「Status」表 `--info`「進行中」;粗細 AI 推導】;蓋在事件上、不擋點擊(`pointer-events: none`)。時刻讀 `today` 參數(釘住時線也釘住,範例與閘可重現);沒傳 `today` 時切進週 / 日當下取一次、之後每分鐘更新。

### 鍵盤【VIEW-KB(定):甲 方向鍵走得到每個時段】

整個格陣**一個 Tab 停靠點**(roving tabindex;同月格【維持 U7】多一個方向):星期列的日期鈕、全天列每一格、時間格每一格都是格陣裡的位置。

| 按鍵 | 行為 |
|---|---|
| `Tab` / `Shift+Tab` | 進 / 出格陣只停一次【VIEW-KB(定)】;預設停在今天(不在這一段則第一欄)的 `scrollTime` 那一格【AI 推導】 |
| `←` / `→` | 前 / 後一天,同一列【VIEW-KB(定)】;走出這一段就換段(週 ±1 週、日 ±1 天)【AI 推導】 |
| `↑` / `↓` | 上 / 下一格(半小時)【VIEW-KB(定)】;第一格往上 = 全天列,全天列往上 = 星期列日期鈕(有的話),反向同理【AI 推導】 |
| `Home` / `End` | 這一段第一天 / 最後一天,同一列【AI 推導,同月格的 Home / End】 |
| `PageUp` / `PageDown` | 上 / 下一段(週 / 日),同一列同一個星期位置【AI 推導,同月格的 PageUp / PageDown】 |
| `Enter` / `Space` | 時段:在這個時刻新增(`onDateClick(…, { allDay: false })`)【VIEW-KB(定)】;全天列:在這天新增全天事件;日期鈕:切到那一天的日檢視;`readOnlyDates`:`Enter` = 進格【這三項 AI 推導】 |
| `F2` | 進格【VIEW-KB(定)】:時段 → 這一天時間格裡的事件與「+N」(由上而下、由左而右),焦點落在蓋住這個時段的第一筆,沒有就之後的第一筆;全天列 → 那一天的長條與「+N」(同月格)【落點與順序 AI 推導】 |

詳情開著時事件被移走(`calendar.spec.md`「事件詳情浮層」點外面那條「再不在就給原日期的停靠點」):週 / 日的停靠點 = 進格那一格(同 `Esc` 出格),不是那天的第一格【AI 推導】。

格內:`↓` / `→` 下一個、`↑` / `←` 上一個(不繞回);`Esc` / `F2` 回進格那一格;事件 `Enter` / `Space` 開詳情;「+N」開清單(同月格格內模式,`data-escape-layer`)【進格的落點與順序 AI 推導】。世界級:Mantine「The weekdays row, all-day slots row and time slots grid each have only their first element in the tab order. All other elements can be reached with arrow keys.」(<https://mantine.dev/schedule/week-view/>)、Syncfusion「Arrow | Moves to the next available cell in the required direction.」(<https://help.syncfusion.com/scheduler-sdk/react/schedule/accessibility>);APG Grid(<https://www.w3.org/WAI/ARIA/apg/patterns/grid/>)。

### A11y 預設【AI 推導】

- 格陣 `role="grid"`(名稱 `labels.weekGrid` / `dayGrid`,收工具列標題);星期列、全天列、每個半小時各一個 `role="row"`;時間欄是 `rowheader`(名稱 = 那一格的開始時刻)。
- 時段格是 `gridcell`、焦點停在格子本身(APG Grid「A cell contains text or a single graphic and grid navigation keys set focus on the cell」,<https://www.w3.org/WAI/ARIA/apg/patterns/grid/>);名稱由內容來:開頭一段只給讀屏的字(`labels.slot`:完整日期 + 時刻,今天加前綴),其後是從這一格開始的事件 —— 不掛 `aria-label` 蓋掉事件標題(同月格唯讀格)。
- 事件方塊 `role="button"`、名稱 = `labels.event`(有時段 `when` = 時間區間);「+N」原生 `<button>`、`aria-haspopup="dialog"`。
- 載入中:時間格不畫骨架(事件位置未知,畫了是假形狀,D26;`../Skeleton/skeleton.spec.md`「禁止事項」),全天列每天一條骨架;格陣 `aria-busy`。

### 窄寬度(D24)

縮內容不換版面:欄寬 ≤ 60 時星期縮一字、1 號只寫「1」(同月格門檻);事件方塊照「內容」那條寫一行或兩行、截斷(每一塊至少一行,不因欄窄或事件短而不寫字【SHORT-30(定)】);並排上限本來就依欄寬。

## 議程【AGENDA(定)】

```
┌──────────────────────────────────────────────────┐
│ (7月15日 週三)    ███ 全天 Alex 休假 ████████        │ ← 每一天一格:左 = 日期框、右 = 那天的事件列
│                  ▍上午10:00至11:00 設計審查          │   四周 = loose;日期 → 事件 = loose;沒有直線
├──────────────────────────────────────────────────┤ ← 天與天:1px border-divider
│ (7月16日 週四)    ▍下午2:00至3:30 宏達工業季度回顧     │
└──────────────────────────────────────────────────┘
```

- **長相 = 丙**:日期放左邊一欄、同一天只寫一次、右邊是那天的事件列;沒有表頭。**間距全部 `--layout-space-loose`**(標準密度 16 / 寬鬆密度 24):每一天一格,格子四周 = loose,日期 → 事件 = loose,**日期與事件之間不畫直線**,日期框左右各 8 對稱 → 日期左右視覺等距;天與天 = loose + 1px `border-divider` + loose;框同月格外殼【AGENDA(定)】。日期欄寬 = 這一段最寬的日期框(各天對齊同一條線)【AI 推導】。
- **日期框** = 月格日期框(24、`rounded-full`、`text-body font-medium`、左右 8、今天 `bg-info text-on-emphasis`);寫法 = 「+N」清單標題(`{ month: 'long', day: 'numeric', weekday: 'short' }`,zh-TW「7月15日 週三」);與那天第一筆頂端對齊;**不可點**(D19)。
- **事件列** = 月格事件列(同幾何、同兩種長相 —— 有時段 = 無底 + 色條、全天 / 跨日 = 淡底長條,`calendar.spec.md`「事件的兩種長相」;列距 4),每筆一個原生 `<button>`、各一個 `Tab` 停靠點(D18,同「+N」清單的列)。時間寫**起訖**:有時段「上午10:00至11:00」(`formatRange` + `eventTimeFormat`)、全天寫「全天」、滿 24 小時的有時段長條寫起訖日期時刻(D17;寫法與語系同詳情的開始 / 結束兩欄,`eventDateFormat` 有傳就一起換,`calendar.spec.md`「事件詳情浮層」日期段格式)。跨日事件在涵蓋的每一天各列一次,這一天之前 / 之後還有的那一端直角(同「+N」清單)。
- **範圍**:從 `referenceDate` 起 `agendaDayCount` 天(預設 7,研究 Q2 甲)【AI 推導】;**不列空日子**(D16);整段沒有事件寫「沒有事件」(`labels.agendaEmpty`,【Q11(定)】)。載入中:三格骨架(日期框 + 一列)【AI 推導】。
- **框的高度與捲動**:不貼邊(有框)時**框跟著內容長** —— 框底收在最後一天底下(載入中 = 三格骨架底下),放不下才停在容器高、框裡捲(框 = 捲動範圍的邊界,同月格);整段沒有事件時框只包「沒有事件」那一列。user(2026-11-29,問句,逐字)「這個是否可以跟表格那種是類似的設計？當筆數沒有溢出時外框就是跟著內容內容長？你應該知道我的意思吧？這是有SSOT的？」—— DS 最接近的同類(M23(d))是 DataTable:「表格永遠跟著資料長高,這個參數只決定上限」(`../DataTable/data-table.spec.md`「二、高度模式」`maxHeight` 那段,原文兩處加粗)【AI 推導:照它落地;議程沒有高度參數,上限 = 容器剩下的高】。貼邊不變:沒有框、撐滿容器、最後一天畫底線收尾。月 / 週 / 日照舊撐滿(月格各週平分高度;時間格 48 格本來就比容器高)。
- **A11y**:整塊 `role="list"`(名稱 `labels.agenda`,收工具列標題),每一天一個 `listitem`,裡面的事件再一個 `role="list"`;日期是文字。
- **詳情開著時事件被移走**:還在這一段 → 焦點給它的新列;不在 → 議程沒有日期停靠點,照 `../../../ds-canonical/references/keyboard-model-canonical.md`「鍵盤移除接力」給下一列 → 上一列 → 議程本身(清空時)。依據(先下一個、沒有才上一個、清空給容器):[Angular Material chips](https://github.com/angular/components/blob/12166c2e95ccc6f9b855a3518ebeb53d13032cc6/src/material/chips/chip-set.ts#L310-L334)「Finds the next appropriate chip to move focus to」,取同一個位置、超過就取最後一個,一個都不剩時 `this.focus()`(容器自己);[React Aria](https://github.com/adobe/react-spectrum/blob/881262e6fd6c425207965b4f2d5d30388049db94/packages/react-stately/src/list/useListState.ts#L117-L130)「Walk forward in the old collection to find the next key that still exists」「If no such key exists, walk backward」;[Primer 焦點指引](https://github.com/primer/design/blob/87f799f202ec95df15c99f473c9c0c803da8e6b3/content/guides/accessibility/focus-management.mdx#L58)「the menu of the next comment. If there is no other comment, use the previous comment」。

## 選取與拖拉

拖選中的樣子 = DataTable 區間格的淡藍(`--primary-subtle`,`../DataTable/data-table.spec.md`「試算表模式」段「區間格 × 列被滑過」;不撞今天的實心底【C8(定)】;BL-004 AI 直接定)【AI 推導】;放開交回起訖、元件不開表單(D11)。實作排第二批(見「實作狀態」)。

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `calendar-decision-ledger.spec.md`
- `calendar.spec.md`
