<!-- Authority/status: governance/planning/registry.json -->
# BL-182 研究:行事曆左側欄的迷你月曆(Mini Calendar)

> 2026-12-02 研究員(只研究、沒改 repo)。DS 讀的是 `scratchpad/ds`(分支 pkg/b158)。
> user 原話(逐字,2026-12-02):「待辦要加入「研究行事曆產品那種左邊側欄會出現的Mini Calendar要如何實作以及如何與 calendar交互，確保符合我們一致的設計語言且不違背世界級的設計以及mini calendar如何跟 date picker的選單 SSOT」如果這個不會耗費很多 token也可以現在研究,反正下一個版本要跟列高第二步一起發佈」
> 標記:【一手】= 官方文件 / 原始碼 / 官方說明頁;【僅搜尋摘要】= 只拿到搜尋引擎摘要、沒讀到原頁;【AI 推導】= 由既有規範或研究推出,user 可推翻。

---

## 一、結論(一段)

迷你月曆**就是 DatePicker 選單裡那張日曆格(`DateGrid`)**,不是把 `Calendar` 月檢視縮小。四家設計系統的一手原始碼 / 文件全是這個結構:「選單裡的日曆面板」和「頁面上單獨擺的小月曆」是同一個元件(Fluent `Calendar`、MUI `DateCalendar`、Ant 的 `PickerPanel`、Atlassian `Calendar`)。所以 SSOT 的答案是:**格子長相、今天、選中、鍵盤、讀屏、週起始日全部照 `DateGrid`,一條都不另做**。DS 要新增的只是一個很薄的 Calendar 零件(暫名 `CalendarDateNavigator`),裡面放 `<DateGrid>`,負責兩件 DateGrid 不知道的事:①「點某天 → 主行事曆跳過去」②「把主行事曆正在顯示的那段期間畫出來」。狀態由產品持有(`referenceDate` + `view` 同時交給 `<Calendar>` 與這個零件),跟已經做好的「來源清單」同一套做法;不另做 Provider。放哪裡照既有決定交給產品(DS 示範放在行事曆頁自己的左欄)。真正要 user 拍板的只剩 3 題(第六節)。

---

## 二、世界級對照

### 2-1 行事曆產品(左側小月曆)

| 產品 | 顯示什麼 | 和主行事曆怎麼互動 | 鍵盤 / 讀屏 | 來源強度 |
|---|---|---|---|---|
| **Google Calendar** | 左側「Main drawer」裡的小月曆:「There's a small calendar in the Main drawer area.」「You can use the small calendar to change the dates in the current view or to review all days in a month.」 | 點某天 → 主檢視換到含那天的期間,檢視種類不變:「The main calendar view updates to include the date you choose.」;另有「Use the small calendar in the top left corner to select a date.」 | 「To find the desired date, use the Arrow keys.」「When you find the desired date, press Enter.」;小月曆在 Main drawer 收起時找不到 | 【一手】<https://support.google.com/calendar/answer/6101541>、<https://support.google.com/calendar/answer/6110849?hl=en&co=GENIE.Platform%3DDesktop>。**整週灰底、今天樣子、有沒有事件點、‹ › 是否獨立翻月:沒查到一手**(見第八節) |
| **Outlook**(網頁 / 新版) | folder pane 裡的 Date Navigator:「Shading indicates the period you're currently viewing, and darker shading marks the current date.」;可開週數:「week numbers can appear in the calendar month view and on the Date Navigator in the folder pane」(預設關);有事件的日子粗體:「Days in bold indicate a scheduled event.」 | 「Use the calendar in the folder pane on the left to go from one date to another.」;「On the month-by-month calendar, select a week to change the displayed week in the calendar.」 | 新版 Outlook Date Navigator 有 Alt+↑↓、Alt+Home/End 等快捷鍵 —— 【僅搜尋摘要】 | 【一手】<https://support.microsoft.com/en-us/outlook/calendar-in-outlook-web-app>(灰底=目前檢視期間)、<https://support.microsoft.com/en-US/outlook/calendar/turn-on-or-off-week-numbers-in-month-view-and-the-date-navigator-for-outlook>(週數)、<https://support.microsoft.com/en-us/outlook/training/welcome-to-your-outlook-calendar>(選一週換顯示週、粗體=有事件;此頁未標明是哪一版 Outlook) |
| **Notion Calendar**(前身 Cron,官方 changelog) | 「mini month navigator」:「It highlights the current day as well as the displayed days.」;2022-01-17「Shows week label at top-level (in addition to in mini month navigator and month view).」(有週標籤) | 「provides a high-level monthly overview and quickly navigates a few weeks or even months.」;2021-08-30「When navigating to another date, we highlight the day with an orange flash.」;2024-01-15 修過「date shifting in mini month navigator when hiding weekends」(藏週末會影響它) | 左欄用左上鈕或 `~` 鍵開關 | 【一手,但是 2021–2024 的 changelog,不保證是現況】<https://www.cron.com/changelog>(2021-02-15 `mini-month-navigator-and-cut-copy-paste-duplicate` 等條目) |
| **Apple 行事曆(Mac)** | 側欄底部的小月曆、往上拖可多顯示幾個月 | — | — | 【僅二手】O'Reilly《Mac Kung Fu》Tip 256、iMore;Apple 官方說明頁(<https://support.apple.com/guide/calendar/icl1010/mac>,macOS 27 版)**沒有提到小月曆**,不算數 |

**產品端共同點(3 家一手都成立)**:①點小月曆的某天 = 主行事曆跳到含那天的期間,檢視種類(週 / 月)不變;②小月曆會把「主行事曆正在看的那段」標出來(Outlook 灰底整段、Cron「displayed days」);③今天另有標示。**分歧**:有事件的日子 Outlook 用粗體,Google / Cron 沒查到。

### 2-2 設計系統:迷你月曆是不是「日期選擇器面板」同一個元件?

| 設計系統 | 單獨擺的月曆 | 和日期選擇器的關係 | 跟本題有關的參數 | 來源 |
|---|---|---|---|---|
| **Fluent UI**(微軟,Outlook 同家) | `Calendar` | **同一個**:DatePicker 直接 `import { Calendar, … } from '@fluentui/react-calendar-compat'`,當彈出層的日曆(`components: { …, calendar: Calendar … }`) | `dateRangeType`「how many days should be selected as the user selects days」(日 / 週 / 工作週 / 月 —— 就是 Outlook 整週灰底的那個能力);`showWeekNumbers`;`highlightCurrentMonth` / `highlightSelectedMonth`;`isMonthPickerVisible` | 【一手】<https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-calendar-compat/library/src/components/Calendar/Calendar.types.ts>、<https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-datepicker-compat/library/src/components/DatePicker/useDatePicker.tsx> |
| **MUI X**(Date Pickers) | `DateCalendar`:「lets users select a date without any input or popper / modal.」 | **同一個**:DatePicker 的檢視 `renderDateViewCalendar` 回傳 `<DateCalendar … />`(`import { DateCalendar } from '../DateCalendar'`) | `displayWeekNumber`;`referenceDate`;有事件的徽章是**範例**(「how to add a badge on some day based on server-side data」),整週選取也是範例(「select the whole week using the `day` component slot」),不是預設 | 【一手】<https://mui.com/x/react-date-pickers/date-calendar/>、<https://github.com/mui/mui-x/blob/master/packages/x-date-pickers/src/dateViewRenderers/dateViewRenderers.tsx> |
| **MUI X**(Scheduler / Event Calendar 的 `MiniCalendar`) | 事件行事曆內建側面板 = `MiniCalendar` + 來源樹 | **反例:自己另寫一套格子**,沒用 `DateCalendar`(28×28 鈕) | 點某天 `store.goToDate(day)`;自己的「顯示月份」是區域狀態,‹ › 只翻它;主行事曆換期間時「Sync displayed month when visibleDate changes externally」;固定 6 週;**只標一天**(`data-active` = visibleDate),不標整週;沒有事件點;今天 = 淡底 + 粗體主色字(主行事曆的今天是實心 → 同一頁兩種今天);**這個版本沒有方向鍵處理**(只有 roving tabIndex) | 【一手】原始碼 commit `c491e013`:<https://github.com/mui/mui-x/blob/c491e013ab52c2341e723fb3ec97f31810ef09cb/packages/x-scheduler/src/event-calendar/mini-calendar/MiniCalendar.tsx>、<https://github.com/mui/mui-x/blob/c491e013ab52c2341e723fb3ec97f31810ef09cb/packages/x-scheduler/src/event-calendar/EventCalendarRoot.tsx>(側面板 `<aside>`) |
| **Ant Design** | `Calendar` `fullscreen={false}`(卡片模式,「Nested inside a container element for rendering in limited space.」) | **同一個底層**:Calendar 原始碼 `import { PickerPanel as RCPickerPanel } from '@rc-component/picker'`,DatePicker 的面板也是這套 | `onSelect(date, info: { source: 'year' \| 'month' \| 'date' \| 'customize' })`(分得出「點日期」與「翻月」)、`onPanelChange`、`showWeek`、`cellRender`、`validRange` | 【一手】<https://ant.design/components/calendar>、<https://github.com/ant-design/ant-design/blob/master/components/calendar/generateCalendar.tsx> |
| **Atlassian** | `@atlaskit/calendar`「An interactive calendar for date selection experiences.」 | **同一個**:`@atlaskit/datetime-picker@19.5.5` 的 dependencies 有 `@atlaskit/calendar ^19.6.0`(npm registry 讀回) | `weekStartDay`、`disabled`、`defaultSelected` / `defaultPreviouslySelected` | 【一手】<https://atlassian.design/components/calendar/examples>、<https://registry.npmjs.org/@atlaskit/datetime-picker/latest> |
| **Carbon** | 沒有單獨的月曆元件(日期選擇器底層是 flatpickr) | — | — | 沿用 DS 既有引用 `calendar.spec.md:35`(<https://carbondesignsystem.com/components/date-picker/usage/>),本次沒再讀 |

**設計系統端結論**:4 家(Fluent / MUI Date Pickers / Ant / Atlassian)的「單獨擺的小月曆」和「日期選擇器選單裡的日曆」**是同一個元件或同一個底層面板**;唯一另寫一套的是 MUI X Scheduler 的 `MiniCalendar`(還缺方向鍵)。→ 本 DS 迷你月曆消費 `DateGrid` 是世界級主流,也正好回答 user 問的「跟 date picker 選單 SSOT」。

---

## 三、DS 現況與 SSOT

### 3-1 三個日曆格各是什麼

| 元件 | 是什麼 | 實作 | 公開? |
|---|---|---|---|
| `DateGrid` | 「選日期用的格網」:月份格 + ‹ › + 日格;DatePicker 選單裡就是它 | `react-day-picker@9` 薄包裝 + DS token(`date-grid.spec.md:24`) | **內部**:不在主入口,只能 subpath import(`src/index.ts:702-710`,「包裝後 + 自行確認」才可用) |
| `DatePicker`(含 `.Range`) | Field 家族的表單欄位:trigger + Popover + `DateGrid` | `date-picker.spec.md:28-31`:「DateGrid 主體:消費 `<DateGrid>`…**不是** `<Calendar>`」 | 公開 |
| `Calendar` 月檢視 | 「看事件」的頁面 canvas | 自建,**刻意不用 DayPicker**(`calendar.spec.md:27`) | 公開 |

### 3-2 三欄 owner 表(候選 owner / 規範句 / 衝突的程式或註解)

| 候選 owner spec | 規範句或表列 | 衝突的程式或註解 |
|---|---|---|
| `components/DateGrid/date-grid.spec.md:22` 定位 | 「DateGrid 是 **DatePicker 內部的 date-grid primitive**…**不直接面向 consumer**」 | 同檔 `:46`「何時用」又列「**Inline 月曆顯示**:dashboard / 行事曆小卡」—— 兩句有張力:說了可以 inline,卻沒有公開的 inline 入口(`src/index.ts:707` internal)。迷你月曆正好是第一個真需求,應由 DS 零件包起來,而不是讓產品去 subpath 拿 `DateGrid` |
| `date-grid.spec.md:88-128` 五種格狀態 + 組合狀態 + 鄰月日子 | 今天 = 主色短桿(`:99`)、選中 = 藍底白字圓、區間中段 = `neutral-selected` 灰底條(`:105`)、hover 藍圈、焦點內描邊;單月時鄰月日子淡字 | 無。**迷你月曆的格子視覺 owner 就是這裡**,不另立 |
| `date-grid.spec.md:392-406` 週起始日 + `lib/date-locale.ts` `resolveWeekStartsOn` | 有傳 `weekStartsOn` 就用,沒傳由語系經 CLDR 推;DatePicker / Calendar / 表格篩選讀同一支 | 無。迷你月曆讀同一支,週灰底才會和主行事曆的週對齊 |
| `date-grid.spec.md:418-428` A11y | RDP 方向鍵 / PageUp/Down / Home/End、`role="grid"`、讀屏「今天,」「,已選取」、I18nProvider `date-grid.*` | 無。這套鍵盤正好等於 Google 說明頁寫的「Arrow keys → Enter → 主檢視更新」(MUI X MiniCalendar 反而沒有) |
| `components/DatePicker/date-picker.spec.md:20-31` | DatePicker = 單一日期的 Field control(Family 4) | 無。**它不是迷你月曆的 owner**(迷你月曆不是欄位、沒有 trigger / 回填值);兩者共享的是 `DateGrid` |
| `components/Calendar/calendar.spec.md:27`、`:32` | 「自建 composite,不用 DayPicker」;`<DateGrid>`「DatePicker 內部的日曆格 primitive」 | 無。也排除了「把 Calendar 月檢視縮小當迷你月曆」(兩套格子) |
| `calendar.spec.md:65` 放在哪裡 | 「側欄 / 窄容器不放月檢視 —— 只要選日期用 `<DatePicker>`」 | **缺口(不是衝突)**:這句寫的是「選日期當表單值」;「在側欄用小月曆**導覽**主行事曆」沒有被涵蓋。加零件時要在這句後面補一個指向,說明側欄的小月曆用新零件、不用 DatePicker 也不用月檢視【AI 推導】 |
| `calendar.spec.md:233` 今天【C8(定)】 | 行事曆今天 = 實心 `bg-info`;「同一家的日期選擇器與事件月曆今天長得不同是常態…所以 `../DateGrid/date-grid.spec.md` 的今天短線不動」 | 無衝突,但**同一頁會並排出現兩種今天**(左欄短桿、主區實心)。MUI X Scheduler 同頁也是兩種(MiniCalendar 淡底粗體 vs 主格實心)。照 C8 不改,預覽時請 user 看一眼(第六節附註) |
| `calendar-views.spec.md:28` | 「`referenceDate` 在各檢視的意思:月 = 那個月;週 = 含它的那一週…;日 = 那一天;議程 = 從那一天起 `agendaDayCount` 天」 | **程式**:期間的算法目前寫在 `calendar.tsx` 裡面(`:1280` 月格起點、`:1328` 週起點),不是純函式。迷你月曆要畫同一段期間,必須先把它抽成 `calendar-layout.ts` 的一支純函式、Calendar 自己也改呼叫它 —— 否則就是兩份平行實作(M17、M37) |
| `calendar-parts.spec.md:25` | 「**零件只能放在 `<Calendar toolbar>` 裡**(讀的是那一個行事曆的期間、檢視與字串)」 | 無。這條只管工具列零件;迷你月曆住在 Calendar 外面(側欄),不能走這條 context 綁定 |
| `calendar-parts.spec.md:41`、`:46-47` 來源 | 「DS 只做零件,產品決定要不要放面板、放哪」;`eventSourceVisibility` 受控、「產品存成使用者偏好,清單與月曆讀同一份」;`CalendarEventSourceItem` 放常駐側欄 | 無。**這就是迷你月曆的先例**:獨立零件 + 產品持有共用狀態 |
| `calendar-parts.spec.md:55` | 「清單放工具列浮層或常駐側欄(研究 T1,user 交給產品)」 | 無。迷你月曆跟來源清單住同一條欄,放哪照這條交給產品 |
| `components/Sidebar/sidebar.spec.md:38`、`:144-145` | Sidebar =「應用程式的主導覽外殼」;內容只有兩種:`SidebarMenu`(扁平導覽)/ `TreeView`(階層樹) | 無,但表示**現行規格不允許把小月曆塞進全域 Sidebar**(它不是導覽列、也沒有細列模式的規則)。要放進去就得改 Sidebar 規格 → 第六節 Q3 |
| `sidebar.spec.md:164-168` 路徑 A 頁內左欄 | 頁面自己的左欄 = `<nav>` 寬 `w-[var(--sidebar-width)]`、與內容之間 `border-r border-divider` | 無。行事曆頁自己的左欄可沿用這個寫法(Outlook folder pane 同型) |
| `Sidebar/sidebar.css:36` vs `date-grid.spec.md:450` / `date-grid.tsx:28` | 側欄預設寬 `--sidebar-width: 15rem`(240px);DateGrid md 寬 = 7×28 + 6×4 縫 + 左右各 12 內距 = **244px**(lg 密度 272px) | **衝突【AI 算式,未實測渲染】**:在 240 寬的欄裡會多出約 4px。實作時要實測並在不縮格子的前提下解(例:欄內不再另加內距、或 DateGrid 在欄裡改用欄的內距);若只能把格子縮小,那是畫面改動,要停下來問 |

---

## 四、和 Calendar 的互動模型

### 4-1 狀態誰持有【AI 推導,工程決定】

```
產品頁
 ├─ const [date, setDate] = useState(today)      // = Calendar 的 referenceDate
 ├─ const [view, setView] = useState('week')     // = Calendar 的 view
 ├─ 左欄
 │   ├─ <CalendarDateNavigator referenceDate={date} onReferenceDateChange={setDate}
 │   │      view={view} weekStartsOn / locale / today / showWeekNumbers(與 Calendar 傳同一份) />
 │   └─ <CalendarEventSourceItem …/>(既有)
 └─ 主區 <Calendar referenceDate={date} onReferenceDateChange={setDate}
                    view={view} onViewChange={setView} … />
```

- **受控、產品持有,不做 Provider**:跟 `eventSourceVisibility` 同一套(`calendar-parts.spec.md:46`)。小月曆住在 Calendar 外面,工具列零件那種「只能放在 Calendar 裡」的 context 綁定用不上;另做 `CalendarProvider` 要包住整頁,AGENTS.md 失敗記憶「元件自包 Provider → 劫持全站」不鼓勵。MUI X 的 MiniCalendar 用 store context,是因為它被寫死在元件內建的側面板裡;本 DS 的側欄位置交給產品,所以走受控。
- **小月曆自己的「顯示月份」是區域狀態**(不必給參數):①‹ › 只翻小月曆、不動主行事曆(MUI X `setDisplayedMonth` 區域狀態;Ant `onPanelChange` 與 `onSelect` 分開);②主行事曆換期間、`referenceDate` 跑出小月曆正在顯示的月時,小月曆跟著換月(MUI X「Sync displayed month when visibleDate changes externally」);③回到「今天」同理。照 Calendar 既有「未實作的能力不預佔 API」,先不開受控的 `month` / `onMonthChange`。
- **風險與對策**:週起始日 / 語系兩邊傳不一樣,灰底就會跟主行事曆錯開 —— 兩邊都經 `resolveWeekStartsOn`,範例與規格寫明「與 Calendar 傳同一份」;判定表加一格「同 props → 同一段期間」。

### 4-2 互動規則【除註明外為 AI 推導,依據附在每條】

| 動作 | 結果 | 依據 |
|---|---|---|
| 點小月曆的某天 | `onReferenceDateChange(那天)`;**檢視種類不變**,主行事曆換到含那天的期間(週檢視 = 那一週、月 = 那個月、日 = 那天、議程 = 從那天起) | Google「The main calendar view updates to include the date you choose.」;Outlook「select a week to change the displayed week」;MUI X `goToDate`;期間定義照 `calendar-views.spec.md:28` |
| 再點同一天 | 不清空(DateGrid `mode="single"` 要加 `required`,否則 react-day-picker 會取消選取) | 導覽不是表單值,不能變成「沒有日期」 |
| 點淡字的鄰月日子 | 同上,小月曆換到那個月 | DateGrid 單月淡字「前後幾天可直接點」(`date-grid.spec.md:112`) |
| 小月曆 ‹ › | 只翻小月曆 | 見 4-1 ① |
| 主行事曆 ‹ › / 今天 / 換檢視 | 灰底跟著換;離開顯示月時小月曆換月 | 見 4-1 ② |
| 鍵盤 | 照 DateGrid:方向鍵移焦點、Enter / 空白鍵 = 點那天;按完焦點留在小月曆 | Google 說明頁「use the Arrow keys」「press Enter」;DateGrid A11y 既有 |
| 讀屏 | 照 DateGrid 名稱(「今天,」前綴);被標出的那天沿用「,已選取」或改成「,目前顯示」—— 字串細節實作時定 | 名稱住 DateGrid / I18nProvider `date-grid.*` |

### 4-3 要不要新元件(M21 三題)與命名

- **不是 `<Calendar mini>` 參數**:Calendar 是自建事件格(`calendar.spec.md:27`),小月曆是 DayPicker 格;同一個元件裝兩套渲染引擎 = 一個參數切兩種 DOM,過不了 M21 第 1 題的反面。
- **也不是直接公開 `DateGrid` 讓產品自己組**:「檢視 → 要標哪一段」的算法(週起始日、藏週末、議程天數)會被每個產品各抄一份(M17);這段算法的 owner 是 Calendar(`calendar-views.spec.md:28`)。
- **結論 = Calendar 家族的一個薄零件,內部就是 `<DateGrid>`**,API 只開導覽需要的幾個參數(不把 DayPicker 全部參數透傳出去);期間灰底用 DateGrid 既有的 `modifiers` + `modifiersClassNames` 機制,畫法取 DateGrid 已經擁有的 class(`RANGE_TRACK_CLASSNAMES`,`date-grid.tsx:75`)—— 這正是 `DatePicker.Range` 現在的做法(`date-picker.tsx:1597-1601`「mode='single' + manual modifiers」),零件只算「哪幾天」,DateGrid 擁有「怎麼畫」。
- **命名(工程,實作時跑三重測試定)**:傾向 `CalendarDateNavigator` —— ① Calendar 子零件 = 元件名 + 部位(`CalendarTitle`、`CalendarEventSourceItem`);② Outlook 官方叫「Date Navigator」、Cron 叫「mini month navigator」;③ 要避開 `Mini*`:DS 原始碼裡 `Mini*` 只出現在 Sidebar(`sidebar.tsx`、`sidebar.principles.stories.tsx` 的 MiniSidebar / MiniDrawer,指收合細列),會撞義。也要確認和既有 `CalendarNavigation`(‹ 今天 › 那一組)念起來不混淆;若混淆改 `CalendarMonthOverview` 一類。

---

## 五、建議(唯一方案)

1. **SSOT**:迷你月曆 = `DateGrid`(DatePicker 選單同一張格),格子長相 / 今天 / 選中 / 鍵盤 / 讀屏 / 週起始日 / 鄰月日子全部照 `date-grid.spec.md`,不得另寫(Fluent / MUI / Ant / Atlassian 四家同構)。
2. **元件**:新增 Calendar 家族薄零件(暫名 `CalendarDateNavigator`),規格寫進 `calendar-parts.spec.md`(「產品自己組的零件」正是那一檔的範圍),`date-grid.spec.md:46`「Inline 月曆顯示」補指向它;`calendar.spec.md:65` 補一句「側欄的導覽小月曆用這個零件」。
3. **互動**:照第四節 —— 受控、產品持有 `referenceDate` / `view`;點日跳轉、檢視不變;‹ › 獨立翻月;主行事曆換期間時跟著換月;鍵盤照 DateGrid。
4. **工程前置**:把「檢視 → 期間」算法從 `calendar.tsx` 抽成 `calendar-layout.ts` 純函式,Calendar 與新零件共用;判定表加「同 props → 同一段」與四種檢視各一格;實測 240 寬側欄裝不裝得下 244 寬的 DateGrid(第三節最後一列)。
5. **放哪**:照既有決定交給產品(`calendar-parts.spec.md:55`);DS 範例示範「行事曆頁自己的左欄」= 小月曆在上、來源清單在下(Google / Outlook / MUI X 側面板同順序),寫法沿用 Sidebar 路徑 A 頁內左欄。是否允許進全域 Sidebar 見 Q3。
6. **不做(第一版)**:有事件的日子標記(見 Q2)、多月並排(Apple 拖出多月是二手來源)、受控顯示月份、週數以外的新參數。
7. **發版**:目標 0.1.0-beta.160(原排 159;2026-12-02 159 範圍由 user 縮成緊急三項),和 BL-168 列高第二步同一版(user 原話);新零件屬新增 API,照 `props-naming.md`「相容政策」登記。

---

## 六、待 user 拍板(產品 / UI / UX 真取捨)

> **已全部定案(2026-12-02,逐字原話在 `governance/backlog/items.json` BL-182 `source`)**:Q1 = **甲 只標一天**(user「小月曆要標什麼，我選甲，跟 google calendar一樣」;下表「建議乙」是研究當時的 AI 建議,未採用)/ Q2 不標(「不用」)/ Q3 放 Calendar 產品自己的左側欄、不進全域 Sidebar。

### Q1. 小月曆要標「一天」還是「主行事曆正在看的整段」?

| 選項 | 長相 | 誰這樣做 |
|---|---|---|
| 甲 只標一天 | `referenceDate` 那天 = 藍底白字圓(= DatePicker 選中日) | MUI X Scheduler `MiniCalendar`(`data-active` 只比對 visibleDate) |
| **乙(建議)標整段** | 週 / 議程:整段淡灰底連續條(沿用 DateGrid 區間中段的 `neutral-selected` 條,兩端收圓,**不畫藍色端點**,以免看起來像「選了一個區間」);日檢視:那天 = 藍底白字圓;月檢視:不畫底(整張就是那個月)【這三個細節是 AI 推導】 | Outlook「Shading indicates the period you're currently viewing」;Cron / Notion Calendar「highlights … the displayed days」;Fluent `dateRangeType`(日 / 週 / 工作週 / 月);Google 沒查到一手 |

建議乙:3 家一手(Outlook、Cron、Fluent)都標整段,而且整段灰底**不需要新視覺** —— 就是 DateGrid 已有的區間灰條。甲只有一家,而且那家還在早期版本(連方向鍵都沒有)。

### Q2. 有事件的日子要不要在小月曆上標出來?

| 選項 | 誰這樣做 |
|---|---|
| **甲(建議)第一版不標,也不預留參數** | MUI X Scheduler `MiniCalendar`(原始碼沒有);Cron changelog 沒提;Google 沒查到一手 |
| 乙 粗體 | Outlook「Days in bold indicate a scheduled event.」 |
| 丙 小點 / 徽章 | MUI `DateCalendar` 只在**範例**示範(「add a badge on some day based on server-side data」),不是預設 |

建議甲:三種做法沒有共識,小月曆的工作是「跳日期」;粗體或小點都會碰到 DateGrid 既有的今天短桿(`date-grid.spec.md:99`)同一塊位置,要另外定疊加規則(M5)。有產品真的要再開題。

### Q3. 小月曆可不可以放進全域 Sidebar(AppShell 的 Menu)?

| 選項 | 說明 | 誰這樣做 |
|---|---|---|
| **甲(建議)只放行事曆頁自己的欄** | 全域 Sidebar 照舊只放導覽;行事曆頁在主區自己開一條左欄(小月曆 + 來源清單) | Outlook 新版:左邊模組列(郵件 / 行事曆…)+ 行事曆自己的 folder pane;DS 既有先例 = Sidebar 路徑 A 頁內左欄 |
| 乙 也允許放進全域 Sidebar | 適合「整個 App 就是行事曆」;要改 Sidebar 規格:多一種內容形態、收成細列時整段藏起(同 TreeView 規則 3)、寬度要裝得下 | Google Calendar(Main drawer 就是行事曆自己的)、Notion Calendar、Apple |
| 丙 放右側 Right panel | AppShell `AppShellAside` | ClickUp 的來源放右側(研究 BL-112) |

建議甲:本 DS 的 Sidebar 定位是「應用程式的主導覽外殼」(`sidebar.spec.md:38`),而 DS 的展示與下游 workspace 都是多模組產品(行事曆只是其中一項);Google 那種放法前提是「整個 App 就是行事曆」。乙不是錯,是另一種產品型態;要支援就要改 Sidebar 規格,建議等真有單一行事曆產品再開。

**附註(不用決定,預覽時看一眼)**:同一頁會出現兩種「今天」—— 左欄小月曆是 DatePicker 的短桿,主行事曆是實心底。這是 `calendar.spec.md:233`【C8(定)】已經定過的(「同一家的日期選擇器與事件月曆今天長得不同是常態」),MUI X Scheduler 同一頁也是兩種;如果你看了覺得並排很怪,再開題。

---

## 七、來源清單

**產品(一手)**
- Google Calendar 讀屏說明:<https://support.google.com/calendar/answer/6101541>
- Google Calendar 檢視說明:<https://support.google.com/calendar/answer/6110849?hl=en&co=GENIE.Platform%3DDesktop>
- Google Calendar 快捷鍵:<https://support.google.com/calendar/answer/37034>(g 跳日期、t 今天、1/2/3 換檢視;沒有「移到小月曆」的鍵)
- Outlook 網頁版行事曆:<https://support.microsoft.com/en-us/outlook/calendar-in-outlook-web-app>
- Outlook 週數(Date Navigator):<https://support.microsoft.com/en-US/outlook/calendar/turn-on-or-off-week-numbers-in-month-view-and-the-date-navigator-for-outlook>
- Outlook 行事曆入門:<https://support.microsoft.com/en-us/outlook/training/welcome-to-your-outlook-calendar>
- Cron(Notion Calendar 前身)changelog:<https://www.cron.com/changelog>

**設計系統(一手)**
- Fluent `Calendar.types.ts`:<https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-calendar-compat/library/src/components/Calendar/Calendar.types.ts>
- Fluent `useDatePicker.tsx`:<https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-datepicker-compat/library/src/components/DatePicker/useDatePicker.tsx>
- MUI `DateCalendar` 文件:<https://mui.com/x/react-date-pickers/date-calendar/>
- MUI `dateViewRenderers.tsx`:<https://github.com/mui/mui-x/blob/master/packages/x-date-pickers/src/dateViewRenderers/dateViewRenderers.tsx>
- MUI X Scheduler `MiniCalendar.tsx` / `EventCalendarRoot.tsx`(commit c491e013):見 2-2 表內連結
- Ant Design Calendar 文件:<https://ant.design/components/calendar>;原始碼 <https://github.com/ant-design/ant-design/blob/master/components/calendar/generateCalendar.tsx>
- Atlassian Calendar:<https://atlassian.design/components/calendar/examples>;datetime-picker 依賴 <https://registry.npmjs.org/@atlaskit/datetime-picker/latest>

**DS(唯讀)**:`date-grid.spec.md`、`date-grid.tsx`、`date-picker.spec.md`、`date-picker.tsx`、`calendar.spec.md`、`calendar-views.spec.md`、`calendar-parts.spec.md`、`calendar.tsx`、`calendar-layout.ts`、`sidebar.spec.md`、`sidebar.css`、`app-shell.spec.md`、`src/index.ts`、`governance/backlog/items.json`(BL-112 / BL-127 / BL-182);前次研究 `tmp/work-2026-11-25-backup/notes/decisions/research-112-calendar-sources-2026-12-01.md`(第 118、184、227 行:MUI X 側面板、側欄派、T1)。

---

## 八、沒查到的(缺口)

- **Google Calendar 的畫面細節沒有一手**:週檢視時小月曆是否整週灰底、今天長怎樣、有沒有事件點、‹ › 是否獨立翻月。官方說明頁只寫到「點日期 → 主檢視包含那天」與鍵盤。要確認得實機截圖(需要登入的帳號,本次沒做)。
- **Apple 行事曆**:官方說明頁(macOS 27 版)沒提小月曆,只有 O'Reilly / iMore 二手描述,不列入依據。
- **Notion Calendar 現況**:只讀到 Cron 2021–2024 changelog,不保證現在仍一樣。
- **新版 Outlook 鍵盤**(Alt+↑↓ 等)只有搜尋摘要,沒讀到原頁;新版 Outlook 是否仍有「粗體 = 有事件」:那頁沒標明版本。
- **Carbon**:沿用 DS 既有引用,本次沒再讀。
- **240 寬側欄 vs 244 寬 DateGrid**:是照規格數字算的,沒有實際渲染量;實作第一步要量。
- 本研究沒有跑 independent review(沒被要求),也沒有截圖驗證任何畫面。
