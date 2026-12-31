---
component: Calendar
family: composite
variants: {}
sizes: {}
traits:
  - hasInteractiveStates
benchmark:
  - FullCalendar DayGrid: github.com/fullcalendar/fullcalendar/tree/main/packages/preact/src/daygrid
  - MUI X Scheduler month view: github.com/mui/mui-x/tree/master/packages/x-scheduler/src/month-view
  - Toast UI Calendar: github.com/nhn/tui.calendar
  - W3C APG Grid Pattern: www.w3.org/WAI/ARIA/apg/patterns/grid/
---

# Calendar 設計原則

> 標記:【C1】【Q6(定)】這類代號 = user 的決定,原話與選項逐字收在 `./calendar-decision-ledger.spec.md`(決定來源總帳);【總帳更正 #n】= 2026-11-24 草稿核對後 AI 依已定決定字面推出的判定(不是 user 新決定;#1–#9 原文逐字收在同一檔的「總帳更正 #1–#9」表);【AI 推導】= 由既有規範或已驗證的世界級證據推出,user 可推翻。

## 定位

Calendar 是**看事件的頁面 canvas**:在一段日期範圍裡瀏覽、定位、新增事件,並在詳情浮層裡就地修改。五種檢視(月 / 週 / 日 / 年 / 議程;前四種一次定案、分兩段實作【C5】,年後加【YEAR(定)】);本檔只寫各檢視共用的與月檢視,週 / 日 / 年 / 議程住 `./calendar-views.spec.md`(user 原話見 `./calendar-decision-ledger.spec.md`)。**實作狀態**:月檢視在 0.1.0-beta.151、週 / 日 / 議程第一批在 0.1.0-beta.154(範圍與第二批見 `./calendar-views.spec.md`「實作狀態」);相對改寫前程式的變更逐條登記在變更帳本 `../../../ds-changes.json` 的 `Calendar.*` / `CalendarEvent.*` / `CalendarEventSegment` / `CalendarLabels*` / `CAT_*` 條目(登記規則 `../../../ds-canonical/references/props-naming.md`「相容政策」)。

**Layout Family**:**非 4-Family,屬 page-composite**(`../../patterns/element-anatomy/element-anatomy.spec.md`「Page-composite」段)。多區塊:工具列 / 格陣 / 事件列 / 「+N」清單浮層 / 事件詳情浮層,各自 own 自己的 anatomy。

**實作基礎**:自建 composite,不用 DayPicker —— DayPicker 是「選日期」的 form control primitive(`../DateGrid/date-grid.spec.md`),本元件是「看事件」的頁面版面,語意不同。消費的 DS primitive:工具列 `Button`、`SegmentedControl` / `DropdownMenu`(檢視切換);清單與詳情浮層 `PopoverContent` / `PopoverHeader` / `PopoverTitle` / `PopoverBody`;詳情欄位 `Field` + `InlineEdit` + `Switch` + `DatePicker`(開始 / 結束各一個)+ `Select`;載入 `Skeleton`;格陣捲動 `ScrollArea`;事件列盒高讀 Tag 的 `--tag-height-md`;類別色讀 `../../tokens/categorical-color.ts`。日期運算用 `date-fns`(不自造 date math);語系、星期名與時間格式用 `Intl`。

| 元件 | 定位 | 互動模型 |
|------|------|---------|
| `<DatePicker>` | **選日期**的 form control | 點 trigger → 浮層日曆 → 選一個 → 回填欄位 |
| `<DateGrid>` | DatePicker 內部的日曆格 primitive(不直接面向 consumer) | — |
| **`<Calendar>`** | **看事件**的頁面 canvas | 在檢視裡瀏覽事件、點空白新增、點事件看詳情與就地改 |

**世界級對照從哪來**:設計系統沒有事件月曆可對照 —— Atlassian 的 calendar 只選日期(<https://registry.npmjs.org/@atlaskit/calendar/latest>)、Material 3 查到的是日期選擇器(<https://github.com/material-components/material-components-android/blob/master/docs/components/DatePicker.md>)、Fluent 2 沒有事件月曆(<https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-calendar-compat/library/README.md>)、Carbon 沒有(<https://carbondesignsystem.com/components/date-picker/usage/>)、Polaris 沒有(<https://shopify.dev/docs/api/app-home/polaris-web-components/forms/datepicker>)、Primer 連日期選擇器都沒有(<https://github.com/primer/react>)。所以各段的對照來自事件月曆產品與事件月曆元件庫,逐項附一手來源,只引 2026-11-24 研究裡驗證成立的部分;DS 既有規範優先於外部(M23)。

## 五種檢視【C5】

| 檢視 | 拿來做什麼【AI 推導】 |
|---|---|
| 月 | 看整月分布、找某一天與空檔;每格只放摘要(開始時間 + 標題),細節在詳情浮層 |
| 週 | 一週的時段安排與衝突:縱向時間軸,全天 / 跨日事件在頂部一列 |
| 日 | 單日的時段細節(只有一欄的週檢視) |
| 年 | 一頁看一整年,有事件的日子標一顆點;找某一天、跳到某個月 |
| 議程 | 依時間順序列出事件,讀得到完整標題;線性閱讀 |

世界級的檢視種類:Google Calendar 有日 / 週 / 月 / Schedule 等檢視、右上角切換(<https://support.google.com/calendar/answer/37189?hl=en&co=GENIE.Platform%3DDesktop>);new Outlook 有 Day / Work Week / Week / Month(<https://support.microsoft.com/en-us/office/change-how-you-view-your-outlook-calendar-a4e0dfd2-89a1-4770-9197-a3e786f4cd8f>);Apple 行事曆有日 / 週 / 月 / 年(<https://support.apple.com/en-au/guide/calendar/ical002/27.0/mac/27>);MUI X Scheduler 有 day / week / month / agenda,agenda 預設 12 天(<https://mui.com/x/react-scheduler/event-calendar/views/>);React Big Calendar 預設 month / week / day / agenda(<https://github.com/jquense/react-big-calendar/blob/master/src/Calendar.js>)。

- **檢視的 API**【AI 推導】:`view` / `defaultView` / `onViewChange` / `views`(與 MUI X 同名,<https://mui.com/x/react-scheduler/event-calendar/views/>)、`scrollTime`、`agendaDayCount`、`onDateClick` 第二個參數 `{ allDay }` —— 住 `./calendar-views.spec.md`「API」;`views` 預設只有月。
- **不在五種裡**:自訂天數、資源檢視、手機版面(手機版面見「窄寬度」【Q8(定)】)。

## 何時用

| 情境 | 範例 |
|------|------|
| 團隊會議 / 行程總覽 | 團隊行事曆:這個月有哪些會議、誰請假 |
| 內容發佈排程 | 社群 / 部落格的發文月曆 |
| 專案 milestone | sprint 截止日、上線日、程式碼凍結 |
| 唯讀的參考月曆 | 公司假日行事曆(日期格不能點來新增;假日點得開、詳情只能看;新增仍走右上角「新事件」) |

**放在哪裡**(AI 建議,user 2026-11-27 有條件同意,條件查證成立):月檢視是主區的主角(預設佔滿主區);側欄 / 窄容器不放月檢視 —— 只要選日期用 `<DatePicker>`、要逐筆看用 `<DataTable>`(見下方「何時不用」;議程檢視見 `./calendar-views.spec.md`「議程」)。不寫「佔畫面幾成」這種數字(沒有出處)。行事曆頁側欄要放導覽用的小月曆,用 `CalendarDateNavigator`(`./calendar-parts.spec.md`「導覽小月曆」),不是縮小的月檢視。範例「行事曆頁:填滿主畫面或留外框」就是住在 AppShell 主區的行事曆頁(「視窗」可以切成分割畫面的窄視窗)。世界級:Ant Design Calendar 的 `fullscreen`「Whether to display in full-screen」預設 `true`,放進窄處的是另一則 Card 範例「Nested inside a container element for rendering in limited space.」(<https://ant.design/components/calendar>);Appian「Use the month view when users need to see the overall distribution of events and navigate across a longer time range.」、「The month view supports a detail panel alongside the calendar grid」(<https://docs.appian.com/suite/help/26.10/sail/calendar.html>)。

## 何時不用

| 場景 | 改用 | 原因 |
|------|------|------|
| 表單裡「選一個日期」或「選一個日期範圍」 | `<DatePicker>`、`<DatePicker.Range>` | Calendar 是檢視 canvas,不是 form control |
| 事件要依欄位排序、篩選、批次處理 | `<DataTable>` | 列表是線性瀏覽;Calendar 是依日期的空間瀏覽 |

## 常見誤解

| 誤解 | 正解 |
|------|------|
| 「Calendar 是 DatePicker 的內部格子」 | 那是 `DateGrid`;本元件是頁面上看事件的 canvas |
| 「今天要跟日期選擇器一樣用數字下方短線」 | 行事曆的今天用實心底【C8(定)】;同一家的選擇器與事件月曆今天長得不同是常態(見「Cell 規則」) |
| 「傳了 `view="week"` 就會出現檢視切換」 | 切換看 `views` 有幾種;`views` 預設只有月(見 `./calendar-views.spec.md`「API」) |

## API(第一段)

```tsx
<Calendar
  referenceDate={Date}                    // 目前顯示的那個月;defaultReferenceDate / onReferenceDateChange 同慣例
  today={Date}                            // 今天標示 / 「今天」鈕 / 預設月份的同一個時間來源(可釘 SSR / 測試)
  events={CalendarEvent[]}
  onDateClick={(date, { allDay }) => …}   // 日期格:二擇一 —— 可點(在這天新增;月格 allDay 恆 true,時間格見 calendar-views.spec.md)或 readOnlyDates(唯讀)
  eventDetail={{ onEventChange, isEditable?, actions?, fields?, renderExtra?, categories? }}  // 事件方塊:二擇一、一律點得開 —— 內建詳情浮層(fields = 依事件挑內建欄位,見「事件詳情浮層」挑欄位)
  onEventClick={(event, { anchor }) => …} //   或產品自己開(anchor = 被點的那一列 / 那一段);再加 shouldOpenDetail={(event) => boolean} = 兩者並用、依事件分流
  onCreateEvent={() => …}                 // 右上角「新事件」;二擇一 —— 或 hideCreate(新增入口由頁面提供,工具列不畫)【維持 U1】
  renderEventTile={(event, segment) => ReactNode}
  loading                                 // 格內骨架【Q11(定)】
  hideWeekends                            // 隱藏週末,預設關【Q10(定)】
  showWeekNumbers                         // 左側週數欄,預設關【Q10(定)、Q10b(定)】
  getWeekNumber={(firstDay) => number}    // 週數怎麼數由產品決定(例:一路累計、每年不歸零的公司週);不傳 = 照語系算【WEEKNUM-CUSTOM】
  flush                                   // 貼邊與外框合成一個設定,預設關 = 不貼邊、一定有框;開 = 格子區貼齊容器左右下、不畫框、工具列自帶左右 loose(見「外殼」)【FRAME-FLUSH(定)】
  moreListMaxHeight={number | string}     // 「+N」清單浮層的高度上限,只能往更矮調【C9】
  locale="zh-TW"                          // 預設 zh-TW【Q9(定)】
  weekStartsOn={0 | 1 | 2 | 3 | 4 | 5 | 6} // 沒傳 = 從語系推【WS(定)】
  eventTimeFormat={Intl.DateTimeFormatOptions}  // 事件開始時間的格式,預設 { hour: 'numeric', minute: '2-digit' }(見「資料語意」時間顯示);日期段另用 eventDateFormat={{ formatOptions?, locale?, format? }}(= DatePicker 的 DateFormatOptions,見「事件詳情浮層」日期段格式)
  titleAs="h2"                            // 工具列標題層級 h1–h3
  labels={Partial<CalendarLabels>}        // 讀屏字串與檢視名稱,預設繁中、逐鍵可覆寫
  prevAriaLabel / nextAriaLabel / navAriaLabel / todayLabel / createLabel  // 既有 i18n 參數;沒傳時讀 I18nProvider `calendar.previous` / `next` / `navigation` / `today` / `create`(見「A11y 預設」字串可覆寫)
  moreLabel={(count) => string}           // 計數列文字,預設 `+N`【C6】
  titleMinWidth={number}                  // 工具列標題的下限,預設 128(見「工具列」標題)
  toolbar={ReactNode}                     // 工具列由產品自己組(calendar-parts.spec.md「工具列」)
  eventSources / eventSourceVisibility    // 來源與顯示 / 隱藏(calendar-parts.spec.md「來源」)
  className
/>
```

- 檢視相關的參數(`views` / `view` / `defaultView` / `scrollTime` / `agendaDayCount`)見 `./calendar-views.spec.md`「API」。
- **`eventDetail.onEventChange(event, patch)`** 必填(M23(f):沒有內建 fallback 的回呼必填)。`event` = 當下 `events` 裡最新的那一筆;`patch` 只帶這一次改到的欄位(`title` / `start` / `end` / `allDay` / `location` / `description` / `categoryId` + `color`)。時間一律是本地牆上時間字串(全天的 `end` 照舊不含)。清空類別時 `categoryId` 與 `color` 一起是 `null`,不是 `undefined` —— 寫成 JSON 送後端時 `undefined` 的欄位會不見,等於沒清【COLOR-CLEAR(定)】。
- **`eventDetail.isEditable(event)`** 預設全部可編;回 `false` = 詳情照開、每一欄只能看;這一筆或它的來源標了 `readOnly` 的一律只能看,不再問它(DS 就地編輯既有的權限鎖,`../InlineEdit/inline-edit.spec.md`「editable 閘」)【AI 推導;user 2026-11-26 問過為何要分只能看、看過說明後點選「了解,照這樣做」】。
  - 用在看得到、但沒有權限改的那一筆【AI 推導】:共享行事曆只有檢視權限(Google 日曆「See event details」權限,<https://support.google.com/calendar/answer/37082?hl=en>;Outlook「Can view all details」,<https://support.microsoft.com/en-us/office/share-your-calendar-in-outlook-on-the-web-7ecef8ae-139c-40d9-bae2-a23977ee58d5>);只是受邀者且主辦人沒開放修改(Google Calendar API `guestsCanModify`「The default is False.」,<https://developers.google.com/workspace/calendar/api/v3/reference/events>);從外部行事曆同步進來、本產品寫不回去。**誰決定**:產品 —— 誰對哪一筆有權限、事件從哪裡來,只有產品的資料知道,Calendar 不猜,每次開詳情問一次(常見寫法:看事件記在 `metadata` 裡的來源行事曆或權限)。只能看的那一筆(標了 `readOnly` 的也一樣),`actions(event)` 照樣會問,由產品依同一個判斷決定給什麼(例:沒有權限就不給「刪除」「延後一週」;「複製連結」這類不改內容的可以留);一個操作都不給時回 `null` —— 回空的 Fragment 也算有內容,× 前面會多一條孤立的分隔線【AI 推導】。範例 `calendar.stories.tsx`「團隊行事曆:切換日、週、月、議程」,控制面板切「客戶會議只能看」。
- `eventDetail` 其餘:`actions(event)` 放標題列操作位;`renderExtra(event)` 放標準欄位下方的額外欄位(同一個 FieldGroup 裡);`fields(event)` 見「事件詳情浮層」挑欄位;`categories` = 類別清單 `{ id, name, color }[]`,沒傳就沒有「類別」欄【COLORFIELD(定)】。型別 `CalendarEventDetail` / `CalendarEventDetailField` / `CalendarEventPatch` / `CalendarCategory` 從根出口匯出。
- **顯示用時區 `timeZone` 第二段再定,第一段不開**【AI 推導;決策總帳 2026-11-25 AI 判定(工程,照「五種檢視」的「未實作的能力不預佔 API」)】:只讓時間字跟著另一個時區、格子與「今天」照瀏覽器時區分,兩者會互相矛盾 —— 23:30+08:00 的事件在 `Asia/Tokyo` 顯示「上午12:30」,卻畫在 7/15 那格;要做就得讓格子、「今天」與時間字一起換時區(`@date-fns/tz` 要加成直接依賴,目前只是 react-day-picker 帶進來的),屬於第二段的範圍。第一段的格子、「今天」與時間字一律用瀏覽器時區(見「資料語意」時區那條)。
- 新增的名字【AI 推導】:`moreListMaxHeight` 照 `../../../ds-canonical/references/props-naming.md`「尺寸參數」的「子部位」與「上下限」兩列推得;詳情這一批的名字過 AGENTS.md「3 重 test」(① 對齊既有 DS 詞彙 ② ≥ 2 家世界級用此詞 ③ 同字在 DS 別處有沒有別義),結果如下(三題都過才採用):

  | 名字 | ① 既有 DS 詞彙 | ② 世界級 | ③ 同字別義 |
  |---|---|---|---|
  | `eventDetail` | 沿用本元件既有的 `event*` 前綴(`onEventClick` / `renderEventTile`);`detail` = `../InlineEdit/inline-edit.spec.md`「何時用」的「detail pane」 | Toast UI `eventDetailPopup`(<https://github.com/nhn/tui.calendar/blob/main/apps/calendar/src/components/popup/eventDetailPopup.tsx>);Syncfusion Schedule `getEventDetails`(<https://ej2.syncfusion.com/react/documentation/api/schedule#geteventdetails>) | 無(DS 原始碼沒有別的 `eventDetail`) |
  | `onEventChange` / `CalendarEventPatch` | DS 回呼 = `on` + 名詞 + `Change`(`onOpenChange` / `onValueChange`);patch 只帶改到的欄位 | FullCalendar `eventChange`「Called after an event has been modified in some way.」(<https://fullcalendar.io/docs/eventChange>);JSON Merge Patch 的「只送改到的欄位」(RFC 7396,<https://www.rfc-editor.org/rfc/rfc7396>) | 無 |
  | `isEditable` | 與 InlineEdit `editable` 同義(能不能改);函式形加 `is` | FullCalendar `editable`「Determines whether the events on the calendar can be modified.」(<https://fullcalendar.io/docs/editable>);MUI X `isCellEditable`「define which individual cells the user can edit」(<https://mui.com/x/react-data-grid/editing/>) | 無 |
  | `CalendarCategory` / `categories` / `categoryId` | DS 沒有既有的「類別」API 型別;`*Id` 指向清單裡的一筆 = Select `value` 存 id 的同一種寫法 | Outlook `outlookCategory`(名稱 + 顏色的主清單,<https://github.com/microsoftgraph/microsoft-graph-docs-contrib/blob/main/api-reference/v1.0/resources/outlookcategory.md>);Google 行事曆 API 事件的 `colorId`「This is an ID referring to an entry in the `event` section of the colors definition」(<https://developers.google.com/workspace/calendar/api/v3/reference/events>) | 無:DS 元件沒有叫 `category` 的參數;原始碼裡的 `category` 只見於範例資料(`stories-helpers/data/product-catalog.ts` 的商品類別,同義)與治理用的元件分類表 |
  | `eventDetail.fields` / `CalendarEventDetailField` | 回傳「要哪幾個內建欄位」的清單、不傳 = 全部;值 = 本元件既有的欄位名(`data-calendar-detail-field`);與 `isEditable` / `renderExtra` 同一種「收事件、回這一筆的設定」函式形【AI 推導】 | 用 `fields` 挑元件內建的欄位:Stripe Payment Element `fields`「Pass an object to specify payment `fields` you don't want to collect with the Payment Element.」(<https://docs.stripe.com/js/elements_object/create_payment_element>);Braintree Hosted Fields `fields`「A set of options for each field.」(<https://braintree.github.io/braintree-web/current/module-braintree-web_hosted-fields.html>)。只畫挑中的內建欄位(不叫 `fields`):DevExtreme Scheduler `editing.form.items`「Configures items within the appointment edit form.」(<https://js.devexpress.com/React/Documentation/ApiReference/UI_Components/dxScheduler/Configuration/editing/form/>);MUI X Scheduler 事件對話框「Render the built-in sections you want to keep — anything you leave out is gone」(<https://mui.com/x/react-scheduler/components/event-dialog/>)—— 這兩家的清單同時決定順序,本元件順序固定(理由見「事件詳情浮層」挑欄位) | 同字不同形、不算別義【AI 判定】:`../PeoplePicker/person-display.tsx` / `../ProfileCard/profile-card.tsx` 的 `fields` = 產品自己給的 `{ label, value }` 列,意思同樣是「這張卡顯示哪些欄位」;本元件自己的欄位用 `renderExtra` 放 |
  | `getWeekNumber` | 依某一筆取值的函式 = `get` + 那一筆 + 取的東西(`../../../ds-canonical/references/props-naming.md`「逐列函式」);`weekNumber` = 本元件 `showWeekNumbers`、`labels.weekNumber` 的同一個字 | MUI X 日期選擇器的日期函式庫介面 `getWeekNumber`「Get the number of the week of the given date.」(<https://github.com/mui/mui-x/blob/master/packages/x-date-pickers/src/models/adapters.ts>);flatpickr `getWeek`(<https://github.com/flatpickr/flatpickr/blob/master/src/types/options.ts>) | 無 |
  | `labels.detail*`(十二個鍵:`detailClose` / `detailTitle` / `detailStart` / `detailEnd` / `detailAllDay` / `detailLocation` / `detailLocationPlaceholder` / `detailDescription` / `detailDescriptionPlaceholder` / `detailCategory` / `detailCategoryPlaceholder` / `detailErrorEndBeforeStart`) | 本元件 `labels` 既有寫法 = 部位前綴 + 名詞(`moreListClose`);`*Placeholder` = Field 家族既有參數名;錯誤說明 = 部位前綴 + `Error` + 情況(DS 既有 `renameErrorEmpty`、`decisionErrorSingle`) | 字串鍵不是對外概念名,② 以 DS 內既有 `labels` 寫法為準(本表第一欄) | 無:`close` / `title` 這類單字在 DS 有別的意思,所以一律帶 `detail` 前綴,不收裸字 |

### 日期格與事件方塊:可點或唯讀

日期格(點一下 = 在這天新增)與事件方塊(點一下 = 打開事件)是**兩個獨立的點擊目標**,各自在型別層擇一(discriminated union):

| 目標 | 選項 | 結果 |
|---|---|---|
| 日期格 | `onDateClick`(必填) | 整格可點、手形游標、滑過不變色【CELL-HOVER(定)】;日期數字是 `<button>`(Enter / Space → `onDateClick`) |
| 日期格 | `readOnlyDates`(不可以傳 `onDateClick`) | 整格不是點擊目標、日期數字是一般文字、游標不變(箭頭);鍵盤停靠點改為格子本身(見「A11y 預設」) |
| 事件方塊 | `eventDetail` | 點了開內建詳情浮層(見「事件詳情浮層」);再加 `shouldOpenDetail` 與 `onEventClick` = 依事件分流(見表下) |
| 事件方塊 | `onEventClick` | 點了呼叫產品的回呼,多帶 `{ anchor }` = 被點的那一列 / 那一段【總帳更正 #4】 |
| 唯讀的事件 | `CalendarEvent.readOnly`,或它的來源 `readOnly` | 點了照開詳情、每一欄只能看【EVENT-OPEN(定)】;走 `onEventClick` 的照樣呼叫產品;長相、游標、滑過、按鈕名稱、鍵盤都跟別筆一樣【AI 推導】 |

- **事件一律點得開**【EVENT-OPEN(定)】:畫得出來的事件就有資訊可看,點了就要看得到;沒有「點不開」的選項,`eventDetail` 與 `onEventClick` 必擇一。世界級也是照開、只能看:MUI X Scheduler「Events with `readOnly: true` (or belonging to a read-only resource) open the dialog in view-only mode.」(<https://mui.com/x/react-scheduler/event-calendar/editing/>);Apple 行事曆訂閱來的不能改「You can’t edit calendars you are subscribed to (for example, the Holidays calendar).」(<https://support.apple.com/guide/calendar/subscribe-to-calendars-icl1022/16.0/mac/26>),看詳情的做法不分哪一本「To view event details, double-click an event, or force click it.」(<https://support.apple.com/guide/calendar/symbls/mac>)。
- **`readOnly` 與 `isEditable` 回 `false` 是同一個結果**(詳情只能看,見「API(第一段)」):資料本身就知道不能改的寫 `readOnly`(公司假日、訂閱來的行事曆);要看權限逐筆算的用 `isEditable`;任一個說不能改就不能改。
- **依事件分流**(2026-11-29,下游回報需求;工程):同時傳 `eventDetail`、`shouldOpenDetail(event)` 與 `onEventClick`,三者一起才成立(型別層擇一)—— 回 true 的那一筆開內建詳情,回 false 的點了呼叫 `onEventClick`。例:同一個月曆裡會議開內建詳情、任務開產品自己的任務對話框;沒有新外觀。優先順序:`shouldOpenDetail` 沒排除 → 內建詳情 > `onEventClick`,唯讀的那一筆照同一條;判斷只有 `calendar-layout.ts` `calendarEventOpensDetail` 一支。判斷式不放進 `CalendarEventDetail`:用出口型別宣告的詳情設定照樣能單獨傳。
  - 命名三重測試【AI 推導】:① DS 詞彙 —— `open` 是 DS 浮層開關的字(`open` / `defaultOpen` / `onOpenChange`)、`Detail` = 本元件 `eventDetail`;② 世界級 —— 逐筆決定內建行為的判斷式用 `should` + 動詞:MUI X `shouldDisableDate`「Disable specific date.」(<https://mui.com/x/api/date-pickers/date-calendar/>);行事曆逐筆決定內建彈窗開不開:Syncfusion Scheduler `popupOpen` 的 `cancel`(<https://help.syncfusion.com/scheduler-sdk/react/schedule/editor-template>)、DevExtreme Scheduler `onAppointmentClick` 的 `e.cancel`(<https://js.devexpress.com/React/Documentation/ApiReference/UI_Components/dxScheduler/Configuration/#onAppointmentClick>);整個月曆一起開關:Toast UI Calendar `useDetailPopup`(<https://github.com/nhn/tui.calendar/blob/main/docs/en/apis/options.md>);③ 同字別義 —— DS 原始碼沒有 `shouldOpen*`。不用 `available` / `availability`:行事曆領域常指有空 / 忙碌,容易讀歪。
- **為什麼擇一、不是可省略**:元件沒有內建的「新增」行為(不自動開表單);回呼若可省略、又拿「有沒有傳」決定長相,忘了傳的 consumer 會得到看起來能點、點了沒反應的月曆 —— M23(f) 禁的就是這件事。
- **為什麼日期格要有唯讀**:沒有「點日子新增」的月曆(新增走右上角、純看的假日行事曆)若照樣整格手形游標、日期照樣是按鈕,就是「看起來能點、點了沒反應」。只有「點了會有反應」的地方才是手形、才有底色的滑過回饋(`../../../ds-canonical/references/hit-area-canonical.md`「一、可以操作的東西」第 3 條、第 5 條、「四、其他東西滑過不變」)。
- **命名**:沿用 DS 的 `readOnly` 語彙(`../Rating/rating.tsx` 的 `readOnly`、Field 家族的 readonly 模式);日期格的加上作用對象(`readOnlyDates`),事件的寫在事件或來源自己身上(`readOnly`)。世界級同語意:[MUI X `FormProps.readOnly`](https://github.com/mui/mui-x/blob/v9.14.0/packages/x-date-pickers/src/internals/models/formProps.ts#L8-L13)(「When read-only, the value cannot be changed but the user can interact with the interface.」)、[React Aria `useCalendarCell.ts#L207-L212`](https://github.com/adobe/react-spectrum/blob/4dd44e0f400636a87a9ad4390903e78c5ae6113c/packages/react-aria/src/calendar/useCalendarCell.ts#L207-L212)(唯讀的日期格按下只移焦點,格陣導覽照常)。
- **`onCreateEvent` 也必填(除非明示 `hideCreate`,二擇一),而且沒有唯讀版本**:右上角「新事件」是全域新增入口、工具列的固定元素,與日期格 / 事件方塊可不可點無關;哪些日期不能新增由新增流程自己擋【維持 U1】。只有一種情況不畫:頁面自己已有新增入口(例:頁首主按鈕「建立」,同一畫面不放兩顆主按鈕)→ 頁面明示 `hideCreate`(點日期新增不受影響)【U1 第二種情境,user 2026-11-29 選定】。型別二擇一(不可同時傳、也不可都不傳)【AI 推導】。`hideCreate` 命名三重測試【AI 推導】:① DS「hide + 部位」(`hideClose` / `hideWeekends`)+ 本元件「新事件」的部位前綴 `create`(`createLabel` / `onCreateEvent`);② 外部同形 Ant Design Tabs `hideAdd`(<https://ant.design/components/tabs>)、MUI X DataGrid `hideFooter`(<https://mui.com/x/api/data-grid/data-grid/>);③ DS 原始碼沒有別的 `hideCreate`、沒有同字別義。

### CalendarEvent

```tsx
interface CalendarEvent {
  id: string
  title: string
  start: string | Date        // "YYYY-MM-DD"(只有日期)或 "YYYY-MM-DDTHH:mm"(本地時間)或帶 offset / Z 的絕對時間
  end: string | Date          // 一律「不含」(見「資料語意」)
  allDay?: boolean
  color?: CategoricalColor | null  // null = 沒有自己的顏色(同沒傳);12 類別色相 + 'neutral'(與 Tag / Avatar 共用,型別在 categorical-color.ts);neutral 的長條 / 滑過 / 色條在同檔 CAT_EVENT_NEUTRAL
  location?: string           // 詳情的「地點」
  description?: string        // 詳情的「說明」
  eventSourceId?: string      // 屬於哪個來源,見 calendar-parts.spec.md「來源」
  categoryId?: string | null  // 詳情的「類別」= eventDetail.categories 裡某一個的 id【COLORFIELD(定)】;null = 沒有類別(同沒傳)
  readOnly?: boolean          // 這一筆唯讀:照樣點得開,詳情只能看
  metadata?: Record<string, unknown>  // 自由資料,renderEventTile 讀
}
```

沒傳 `color`(或 `null`)時用所屬來源的顏色(`eventSourceId` 指到的那一筆,`./calendar-parts.spec.md`「來源」),都沒有才是 blue(現況預設);傳了認不得的值 = blue(不改用來源色)。重複事件不在資料模型裡【AI 推導】:產品先展開成一筆筆事件再傳入。

## 資料語意【AI 推導,除非另標】

- **`end` 一律不含**:全天與有時段都一樣,與 iCalendar 相同 ——「The "DTEND" property for a "VEVENT" calendar component specifies the non-inclusive end of the event.」(RFC 5545 §3.6.1,<https://www.rfc-editor.org/rfc/rfc5545#section-3.6.1>)。例:`start: '2026-07-20', end: '2026-07-23'` = 20、21、22 三天。開發期偵測到全天事件 `end === start`(多半還在用「含」的資料)時警告。
- **什麼算跨日長條**【Q7(定)】:標全天(一天或多天)或有時段且**滿 24 小時** → 長條;有時段、未滿 24 小時(含過夜,例 22:00 – 01:00)→ 只畫在開始那天,詳情顯示完整區間。Google Calendar 同:過夜不滿 24 小時只畫在開始那天、詳情顯示完整區間(<https://calendar.google.com/calendar/embed?src=3haig2m9msslkpf2tn1h56nn9g%40group.calendar.google.com&mode=MONTH&dates=20261201%2F20261228&ctz=UTC&hl=en>)。例外:週 / 日檢視的時間格分兩天畫(`./calendar-views.spec.md`「事件方塊」過夜事件)。
- **只有日期、沒寫 `allDay`** → 當全天(有時段的長相要顯示時間,只有日期的事件沒有時間可顯示);明寫 `allDay: false` 照舊。
- **午夜結束**(22:00 – 隔天 00:00):`end` 不含,所以只畫在開始那天;不可把「午夜結束」當成全天。
- **時區**:帶 offset 或 `Z` = 絕對時間;不帶 offset 的時刻 = 本地時間;只有日期 = 不帶時區的「那一天」。第一段的格子、「今天」與時間字一律用瀏覽器時區;顯示用時區參數 `timeZone` 第二段再定(見「API(第一段)」下方那條)。逐日計算一律用日曆日(`date-fns` `addDays`),不用「+ 86400000 毫秒」(日光節約那天會錯一天);「滿 24 小時」用實際時間差判。
- **異常資料**:`start` 晚於 `end` → 當成開始那一刻的零長度事件畫在開始那天,開發期警告。
- **時間顯示**:月格只顯示**開始時間**,詳情顯示完整起訖。寫法:預設 `Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' })`(zh-TW「上午10:00」、en-US「10:00 AM」),12 / 24 小時跟語系(CLDR:zh-TW、en-US 12 小時,en-GB 24 小時)【DATE-TIME(定)】,與 DatePicker / TimePicker 讀同一份常數(`../DatePicker/range-format.ts` `DEFAULT_TIME_FORMAT_OPTIONS`)。`eventTimeFormat` 可覆寫(傳了就整份取代預設、不合併;同名參數 FullCalendar `eventTimeFormat`,<https://fullcalendar.io/docs/eventTimeFormat>)。數字日期一律補零、不給補零開關【DATE-TIME(定)】。
  - 畫在哪【AI 推導】:有時段事件的標題前;滿 24 小時的有時段長條只在含真起點的那一段(`segment.isStart`)標題前;全天不畫;寬度不夠時不畫(「窄寬度」)。事件的讀屏名稱(「A11y 預設」事件列)、詳情開始 / 結束兩欄的時間都用同一份(`eventTimeFormat` 或預設):同一個畫面只有一種時間寫法【AI 推導】。
- **語系**【Q9(定)】:`locale` 預設 `'zh-TW'`(Calendar / DatePicker / TimePicker 同一批改);標題、星期名、時間格式都跟 `locale` 走。
- **週起始日**【WS(定)】:`weekStartsOn` 是本元件自己的參數,有傳就用;沒傳時照 `../DateGrid/date-grid.spec.md`「週起始日」從語系的 CLDR 週資料推(規則、後備表與世界級對照都住那一節;唯一實作 `../../lib/date-locale.ts` `resolveWeekStartsOn`),日期選擇器與表格「本週」篩選同一條 —— 不讀 `date-fns` 語系物件的週起始日【總帳更正 #2】。

## 外殼(五種檢視共用)【AI 推導:既有規則落地,除非另標】

- **長相**【SHELL-FRAME(定)】(預設 = 不貼邊 = 有框;貼邊見下方 `flush` 兩條):外框只圍**格子區**(月檢視 = 星期列 + 週列;週 / 日檢視 = 星期列 + 時間格【AI 推導:第二段照同一條】)—— 格子區 `bg-surface rounded-md border border-divider overflow-hidden`,看起來與 DataTable 外框一樣(1px `--divider`、`rounded-md`;DataTable 那條線畫在最上面一層,寫法不同,見 `../../tokens/color/color.spec.md`「T-junction connectivity 原則」的「實作」)。**工具列在框外**、坐在容器上(根節點不畫框、不畫底),同 DataTable 的工具列在表格框外(`../DataTable/data-table.spec.md`「十、與 Toolbar 的關係」「DataTable 不內建 toolbar」)。
- **工具列 → 格子區 = `tight`**:規則 3「toolbar → table」(`../../tokens/layoutSpace/layoutSpace.spec.md`「親疏 3 級」表;user 對表格這一段的原話在同檔規則 3「出處」條);由根節點的間距一個主人給。工具列兩端預設對齊格子區兩緣(第一顆鈕左緣 = 框左緣、「新事件」右緣 = 框右緣,工具列不帶左右內距)【AI 推導:照 DataTable 整頁範例 `data-table.stories.tsx` WithBulkActions,工具列與表格同一條左右線】。
- **為什麼要框**:與 DataTable 同一個理由 ——「邊框標記「這裡有使用者看不到的內容」」(`../DataTable/data-table.spec.md`「六、外框規則」)。容器比「週數 × 格最小高」矮時格子區會捲動(「Cell 規則」每一週等高那條),框就是捲動範圍的邊界。
- **框跟著貼邊走:只有 `flush` 一個設定**【FRAME-FLUSH(定)】,所以只有兩種組合(「不貼邊又不加框」「貼邊又加框」不存在【AI 推導】;年檢視除外,見下)。0.1.0-beta.153 的 `bordered` 已移除,升版照變更帳本 `0.1.0-beta.154/CalendarOwnProps.bordered`(`../../../ds-canonical/references/props-naming.md`「相容政策」)。DataTable 只有有框 / 無框、沒有貼邊擺法。
  - **不貼邊(預設)= 一定有框**(上面「長相」):格子區標 `data-layout-region="bounded"`;容器左右、底給 `loose`;工具列左右內距 0(兩端對齊格子區兩緣)。**年檢視除外:不貼邊也沒有框**,只在頂端留一條 1px `border-divider`,也就沒有自己的底(下一條:有框才有底),格子區標 `unbounded`、容器底給 0、內容捲到容器底邊;左右與工具列照不貼邊(`loose`、對齊格子區兩緣),切換檢視時位置不動。user 2026-12-30(問「年檢視拿掉四周的框，只留工具列下面那條線，可以嗎？」,看過並排圖)「可以」。理由:要框的兩個用處在年檢視都不成立 —— 「標記這裡有看不到的內容」只在要捲時成立(上面「為什麼要框」),整年放得下時只是多一圈線;「當最外圈格線」(下面「最外圈格線交給外框」)要有格線,年檢視沒有。
  - **貼邊 = 一定沒有框,也沒有自己的底**:有框才是一塊 `bg-surface` 的容器(`../../tokens/color/color.spec.md`「卡片、側欄、表格」);貼邊時格子區就是頁面,底透明、露出頁面底 `--canvas`【FLUSH-SURFACE(定)】。每一種檢視同一條、同一份寫法(`calendar-geometry.ts` `calendarFrameClass`)。事件長條、時間格方塊與「+N」的不透明墊底跟著換:有框 = `--canvas` 疊一層 `--surface`,貼邊 = 只有 `--canvas`(格子區自己告訴裡面的墊底,使用端沒有要設的)。所以**貼邊只放在頁面底上**(AppShell 主區);要放進卡片或對話框,用不貼邊的【AI 推導】。淺色這幾個底都是白的,看不出差別。同類:FullCalendar 6.1.22 `.fc`、`.fc-view` 沒有底色,多月檢視每個月的底是頁面色 `background:var(--fc-page-bg-color)`(<https://unpkg.com/@fullcalendar/multimonth@6.1.22/index.js>);React Big Calendar 1.20.0 `.rbc-calendar`、`.rbc-month-view`、`.rbc-time-view`、`.rbc-agenda-view` 都沒有 background(<https://unpkg.com/react-big-calendar@1.20.0/lib/css/react-big-calendar.css>)。**貼邊的框線**:框與圓角拿掉、格線保留,最後一週改畫底線收尾,議程另有一條頂線(`./calendar-views.spec.md`「議程」捲動)(同 DataTable「不加框時，最後一行保留底線自然收尾」,`../DataTable/data-table.spec.md`「六、外框規則」);格子區標 `data-layout-region="unbounded"` = 沒有框的 region、格子自帶內距(`../../tokens/layoutSpace/layoutSpace.spec.md`「五條怎麼一起用」第 2 題)【AI 推導】;容器左右、底給 0;工具列自己帶左右 `loose`(字對齊內容的左右邊距)。
- **貼邊擺法 `flush`(預設 `false`)**:格子區左、右、下貼齊容器的邊,那條邊就是捲動範圍的邊。機制【AI 推導】:容器那三邊不給內距、子元件自己帶 —— DS 既有「子元件貼齊有內距容器邊」的做法 `../../patterns/overlay-surface/overlay-surface.spec.md`「List-as-region in overlay body」判定條件「body 撤掉左右 chrome padding(`!px-0`)」「列的左右內距 = loose」;一段距離只有一個主人(容器 0、工具列 `loose`),不用負邊距把容器的內距吃回來(`../../patterns/header-canonical/header-canonical.spec.md` Rule W4「無 negative margin」)。格子左右**不內縮**:第一欄的日期離容器邊 4 = 格子自己的內距(見「間距」)—— user 2026-11-27 逐字「1. 不要」。
  - 命名三重測試:① DS 既有詞 `../../patterns/element-anatomy/item-anatomy.spec.md`「公式(3 條)」「flush full-width:item 貼父容器邊」;② Bootstrap「Add `.list-group-flush` to remove some borders and rounded corners to render list group items edge-to-edge in a parent container」(<https://getbootstrap.com/docs/5.3/components/list-group/>)、Polaris IndexTable `Cell` 的 `flush`「Whether the cell padding should be removed」(<https://github.com/Shopify/polaris/blob/main/polaris-react/src/components/IndexTable/components/Cell/Cell.tsx>)、Carbon Accordion `isFlush`「Specify whether Accordion text should be flush」(<https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/Accordion/Accordion.tsx>);③ DS 現役元件沒有別的 `flush`。
- **最外圈格線交給外框**:有框時,每一週最右那格不畫右線、最後一週不畫下線,那一條由格子區的框當 —— 不然兩條疊成 2px 雙線(與 DataTable「加框時最後一行底線去掉，避免與外框 double border」同一條,`../DataTable/data-table.spec.md`「六、外框規則」)。**格陣貼齊外框**:格子區左、右、下三邊不留內距,格子直接貼到框線;格內的空隙由格子自己的內距給(見「間距」)。
- **四周距離:元件不帶外距,由容器給**:同一段距離只由一層給 ——「容器給內距,元件不再加外距去推容器」(`../../tokens/layoutSpace/layoutSpace.spec.md` 規則 4「核心」)。議程有框時框跟著內容長、收在最後一天底下(`./calendar-views.spec.md`「議程」)。四邊各給多少(規則編號都是 layoutSpace.spec 的):
  - **上**(頁首底下,或沒有頁首的容器頂)= `tight`,貼邊、不貼邊都一樣:規則 2,第一個東西是工具列的按鈕(element);格子區的框在工具列下面,不套第 1 列 `loose`【AI 推導】。
  - **左右** = 不貼邊 `loose`(規則 1「讓內容對齊 `loose`，同一側只給一次」)、貼邊 0(工具列自己帶 `loose`)。**下**(容器裡最後一塊)= 不貼邊 `loose`、貼邊 0:規則 4,格子區有完整外框(bounded)→ `loose`、沒有框(unbounded)→ 0,都不是一般元素的 `bottom` 48。
  - **上下由容器自己判,不手寫值**:DialogBody / SheetBody 這類容器本來就會判;沒有頁首的內容區(範例外層)本身就是 body,宣告 `data-layout-body="fill"`(撐滿畫布;規則 2 開頭「沒有頁首的內容區」,user 2026-11-29 原話在那裡);左右由容器給。容器認得出這一塊,靠格子區的邊緣標記 `data-layout-region`(規則 4「容器自己判」段「元件根部宣告自己的邊緣」);Calendar 根節點沒有標記,容器穿過它看到格子區(層數上限住規則 2 開頭)。
  - 展示「行事曆頁:填滿主畫面或留外框」(「月曆四周」選「留外框」)= 有頁首、不貼邊。機械:`scripts/gates/browser/calendar-month-invariant.mjs` T1 / T5 / T6 / T7(有框)、FL-*(貼邊)、V12(五種檢視 × 貼邊 / 不貼邊)、V12P(沒有頁首;外層的頂只由它守)量像素;`scripts/gates/browser/layout-body-edges-invariant.mjs` 全部 story 驗標記實不實(`--selftest` κ)。
- **世界級的三種畫法**(背景;DS 照上面的規則):框只圍格子區、工具列在框外(DS 屬這一派):React Big Calendar 月檢視 `.rbc-month-view` 1px 框(<https://unpkg.com/react-big-calendar@1.19.4/lib/css/react-big-calendar.css>);MUI X Scheduler 月檢視外層 1px `palette.divider` + 圓角 + `overflow: 'hidden'`(<https://github.com/mui/mui-x/blob/542cd5511402a67693008684a6d00a22c977a014/packages/x-scheduler/src/month-view/MonthView.tsx#L32-L45>);FullCalendar v6 的框由 `.fc-scrollgrid`(上、左)與區段格(右、下)拼成,內層表格藏起最外圈的線(<https://unpkg.com/@fullcalendar/core@6.1.19/index.global.js>)。框連工具列一起圍:Syncfusion Schedule 根節點 1px 框(<https://unpkg.com/@syncfusion/ej2-schedule@31.1.17/styles/material.css>);FullCalendar v7 breezy 主題工具列與格子區分段畫框、拼成一圈 `border-radius: 8px` 的框(<https://unpkg.com/fullcalendar@7.1.5/themes/breezy/theme.css>)。不畫外框、只畫格線:Toast UI Calendar(<https://unpkg.com/@toast-ui/calendar@2.1.3/dist/toastui-calendar.css>)。把外框做成選項的:FullCalendar v7 `borderless`「Removes all outer borders from the calendar.」,「Boolean, default: `false`」(<https://fullcalendar.io/docs/borderless>)。

## 工具列(五種檢視共用)【AI 推導,除非另標】

- **一列 `sm` 控件,在格子區的框外**(user 2026-11-27 確認,逐字「2. 可以」;見「外殼」):與 DataTable 表格上方的工具列同一種 —— `../../tokens/layoutSpace/layoutSpace.spec.md`「標題塊」預設尺寸「表格上方的搜尋列 / 工具列 sm」。高 = `sm` 控件高(標準密度 28 / 寬鬆密度 32),不另加上下內距:工具列 → 格子區的 `tight` 量的是控件到框,固定高的帶子會在控件上下多出空白【AI 推導】。不畫底色、不畫底線,坐在容器上;子項間距 `gap-2`;左右內距預設 0、貼邊擺法 `loose`(見「外殼」)。
- **排法**:左 =〔今天〕〔‹〕〔›〕+ 期間標題(「今天」在 ‹ 左邊【TODAY-FIRST(定)】);右 =〔檢視切換〕〔+ 新事件〕。標題在左、按鈕靠右(`../../patterns/action-bar/action-bar.spec.md`「二、標準結構」「對齊方向的決定」),primary 在業務層最右(同檔「業務操作」「全局排序」)。
- **標題**:`text-body-lg font-medium`(`header-canonical.spec.md`「5. Title typography」);截斷才顯完整文字提示(消費 `<TruncatedText>`);層級由 `titleAs` 指定(預設 `h2`)。月檢視標題 = `Intl` `{ year: 'numeric', month: 'long' }`(zh-TW「2026年7月」)。它是工具列裡**唯一可壓縮**的項目(`../../patterns/action-bar/action-bar.spec.md` 第七節「搜尋框 / 標題」,行事曆沒有例外):`flex-1`、沒有上限、下限 = `titleMinWidth`(px,**預設 128**,`calendar-geometry.ts` `CALENDAR_TITLE_MIN_WIDTH_PX`);與右邊零件之間 = `--layout-space-loose`(標題補 `margin-inline-end` 到 loose,同表「間距」列)。
  - **下限怎麼取**【TITLE-MIN-WIDTH(定)】:越小越好,只要「必須完整」的標題都放得下。產品依自己的語系與**提供的檢視**取,一個行事曆一個值、不隨目前檢視切換 —— 收合階梯只看工具列寬(下方「窄寬」條)。不共用一般標題列的 160:行事曆的標題短、最長多寬可以預測(user 原話見 action-bar 同表「下限」列)。
  - **必須完整**【AI 推導】= 那個標題是畫面上唯一寫出年月(日)的地方:月檢視與同月的週 / 議程(最長 zh-TW、ja-JP 89「2034年10月」,en-US 126「September 2034」)、日檢視(125「2034年10月30日」,154「September 30, 2034」)。**可以截** = 跨月或跨年的週 / 議程(跨月 192「2034年10月至2034年11月」/ 210,跨年 183 / 237):看得到第一個月、下方格頭仍看得到日期、截斷有全文提示。
  - 預設 128 = zh-TW 必須完整的最長(日 125)取 Tailwind 刻度 `min-w-32`【AI 推導,user 2026-12-05 採納】;不取 156 / 160,因為 zh-TW 必須完整的標題一個字也不多,工具列卻在 600 / 480 / 400 早一階收。英文介面又開日檢視 → 傳 `titleMinWidth={156}`;zh-TW 只有月檢視 → 傳 `titleMinWidth={96}`(範例「行事曆頁:填滿主畫面或留外框」切成窄視窗時就是這樣傳)。其他組合自己量:值 ≥ 最寬那個標題的字寬就夠(小數往上取整),不必湊 4 的倍數【AI 推導】。
  - **字寬只對量的那個字型成立**:上面的字寬在 macOS Chromium 量(2024–2035 每一個實例逐一量、取最長),量到的是系統 UI 字型 —— DS 不隨附字型檔(`../../tokens/typography/typography.css` `--font-sans`「假設系統已有」),換平台就變:沒有 Roboto 的 Linux Chromium 量到 en-US 日 158,傳 156 會差 2px、結尾截成「…」(有全文提示)。產品要在自己的目標平台上完整,照那個平台的字型量一次再取值;要不要由 DS 載入字型檔讓各平台同寬是產品決定(BL-284),本段不定。
  - **工具列收完仍放不下時**,先看下限是不是照這個行事曆提供的檢視取的【AI 推導,user 2026-12-06 採納:「可以」】;已經是可接受的最小值仍放不下(例:主區有左欄的行事曆頁,Main 太窄),是 Main 最小寬的事(`../AppShell/app-shell.spec.md`「版面規則」§8 消費者指引),不是把下限調到截掉必須完整的標題【AI 推導】。
- **‹ › 與「今天」**:月檢視 ±1 個月;「今天」跳到今天所在的月,鍵盤停靠點落在今天。週 / 日 / 年 / 議程各自的跳幅與標題格式見 `./calendar-views.spec.md`「工具列」。
- **「新事件」**:`<Button variant="primary" startIcon={Plus}>`,全域新增入口、`onCreateEvent` 與 `hideCreate` 二擇一(頁面已有新增入口時明示不畫,見「日期格與事件方塊」)、文字由 `createLabel` 換【維持 U1】。
- **檢視切換**:`SegmentedControl` `sm`,放「新事件」左邊 —— DS 已明列「Filter / toolbar 的分段切換:…日 / 週 / 月」(`../SegmentedControl/segmented-control.spec.md`「何時用」);五種檢視共用同一條工具列、切的是內容不是整塊容器,所以不是 Tabs(同檔「何時不用」)。只開一種檢視時不畫(看 `views` 有幾個,不是看回呼有沒有傳)。窄寬時換成寫著目前檢視的下拉鈕(下一條)。不內建單字母快捷鍵(會與產品自己的快捷鍵打架;產品要做就用 `onViewChange` / `onReferenceDateChange` 接)。
- **窄寬(工具列放不下時)**【VIEW-SWITCH-NARROW(定)】:① 標題先縮到下限 → ② 檢視切換換成下拉鈕(`Button tertiary sm` 寫目前檢視 + `ChevronDown`,寬跟著目前那幾個字;點開 `DropdownMenu` 單選、選完就關、停用項照帶原因;讀屏名稱 `labels.viewSwitchMenu(檢視名)`),寬回來變回分段,它永遠不進「…」(`../../patterns/action-bar/action-bar.spec.md` 第七節「列裡有單選分段時」)→ ③「新事件」(主按鈕,保留字、不收成圖示)收進工具列末端的「…」(`MoreVertical`,讀屏名稱 `labels.toolbarMore`;只有收了東西才出現)→ ④ 仍放不下 = 工具列帶 `data-overflowing`,再窄怎麼辦由產品定(同檔第七節「空間連下限都放不下」C30)。今天 ‹ › 不收。階梯只看工具列寬、與標題長短和目前選哪一種檢視都無關(同寬下月檢視與跨月週同一階;下拉鈕以最寬那一種檢視留位,目前那一種比較窄時多出來的給標題;user 2026-12-30T16:51:47Z(整則「好」));收合只由 `../../hooks/use-overflow-items.ts` 決定(工具列容器 = hook 的容器,`calendar.tsx`)。
  - **操作零件一律不被擠**:零件是工具列容器的直屬子項(沒有包一層操作群),每一顆各自不縮(同檔第七節「操作群不可壓縮」)。Button 由 Button 自己保證(`../Button/button.spec.md`「橫排裡不被擠」),產品自己加的 Button 不必另寫;**非 Button** 的零件(導覽區、檢視切換的分段、產品自己加的分段切換)要自己 `shrink-0`。
  - **誰先收由產品定、「…」一列只有一顆**:②③ 的先後是不傳 `priority` 時的預設(檢視切換 0、「新事件」1);產品自己組的 `toolbar` 只要放了 `CalendarViewSwitch` / `CalendarCreateButton` 就一樣會換、會收。要改先後、讓自己的按鈕一起收、固定放在「…」裡的項目,照 `./calendar-parts.spec.md`「工具列」的「窄寬時誰先收」與「末端「…」一列只有一顆」兩條。閘 `scripts/gates/browser/calendar-toolbar-parts-invariant.mjs`「窄寬」段(逐 1px 縮放兩向)與 PO1 / PR1(產品自己組的先後)。

## 月檢視

### Anatomy

```
 [今天][‹][›] 2026年7月                              [+ 新事件]   ← 工具列(框外,一列 sm)
                                                                  ↕ tight
┌────────────────────────────────────────────┐ ← 格子區外框;星期列(格陣第一列,置中、無底色、不畫直線)
│週  週日   週一   週二   週三   週四   週五   週六 │
├──┬─────────────────────────────────────────┤
│27│ (5)  ← 日期框 24,左上                          │ ← 每一週等高
│  │ ████ 跨日長條(車道 0,可橫跨多格)████            │
│  │ ▍上午10:00 設計審查 ← 有時段:無底 + 色條 + 時間 + 標題│
│  │ +3               ← 放不下時最後一列換成「+N」       │
└──┴───────────────────────────────────────────┘
```

### Cell 規則

- **格子是非互動容器**:`role="gridcell"`,格內有日期鈕、事件列、「+N」各自的目標(button 語意禁互動後代)【維持 U4】。
- **日期數字在左上**【C10(改)】:今天的實心底與 1 號的「7月1日」一起在左上。這是 user 的可讀性判斷;研究查不到任何來源寫過「數字置左或置右」的理由,數字在左上的事件月曆有 Mantine(<https://github.com/mantinedev/mantine/blob/master/packages/@mantine/schedule/src/components/MonthView/MonthView.module.css>)、Toast UI(<https://unpkg.com/@toast-ui/calendar@2.1.3/dist/toastui-calendar.css>)、Syncfusion(<https://unpkg.com/@syncfusion/ej2-schedule@31.1.17/styles/material.css>)、FullCalendar v7 breezy / forma 主題(<https://unpkg.com/fullcalendar@7.1.5/themes/breezy/index.js>),只當背景。
- **今天 = 實心底**【C8(定)】:日期框 `bg-info text-on-emphasis`(`--info`,不得改用 `--primary` 家族,`scripts/gates/static/status-color-invariant.mjs` 守)【U12,AI 推導】;讀屏見「A11y 預設」。日後行事曆加「選取日期」時,選取的樣子**不得**與今天的實心底相同(拖選中 = DataTable 區間格淡藍,`./calendar-views.spec.md`「選取與拖拉」)。
  - 事件月曆今天用實心的:MUI X 實心圓角方塊(<https://github.com/mui/mui-x/blob/master/packages/x-scheduler/src/month-view/month-view-row/MonthViewCell.tsx#L53-L109>)、Mantine 實心圓(<https://github.com/mantinedev/mantine/blob/master/packages/@mantine/schedule/src/components/MonthView/MonthView.module.css#L76-L131>)、Google Calendar 藍色實心圓(<https://workspaceupdates.googleblog.com/2024/10/new-look-and-feel-and-dark-mode-google-calendar.html>)、Apple 行事曆紅色實心圓(官方截圖是週檢視,<https://support.apple.com/guide/calendar/icl1010/mac>)、Notion 資料庫月曆紅色實心圓(<https://www.notion.com/help/calendars>)。**同一家的日期選擇器與事件月曆今天長得不同是常態**,所以 `../DateGrid/date-grid.spec.md` 的今天短線不動:MUI(<https://github.com/mui/mui-x/blob/master/packages/x-date-pickers/src/PickerDay/PickerDay.tsx#L93-L141>)、Ant Design(<https://github.com/ant-design/ant-design/blob/5d2ba41768697a3bc8912e9ab84590db44dc9b4c/components/calendar/style/index.ts#L133-L218>)、Mantine(<https://github.com/mantinedev/mantine/blob/master/packages/@mantine/dates/src/components/Day/Day.module.css#L58-L109>)。
- **每月 1 號帶月份**【Q15(定)】:每月 1 號(含前後月溢出的那幾格)顯示 `Intl` `{ month: 'short', day: 'numeric' }`(zh-TW「7月1日」);今天剛好是 1 號時實心底包住整段字。放不下時只顯示「1」、不折行(「窄寬度」)【總帳更正 #8】。讀屏名稱不受影響。世界級:Google Calendar「Nov 1」(<https://calendar.google.com/calendar/embed?src=j7gov1cmnqr9tvg14k621j7t5c%40group.calendar.google.com&src=3haig2m9msslkpf2tn1h56nn9g%40group.calendar.google.com&mode=MONTH&dates=20261101%2F20261128&ctz=UTC&hl=en>)、MUI X 1 號顯示「月 日」(<https://github.com/mui/mui-x/blob/master/packages/x-scheduler/src/month-view/month-view-row/MonthViewCell.tsx>)、Notion 資料庫「Feb 1」(<https://www.notion.com/help/calendars>)、Trello「Jun 1」(<https://support.atlassian.com/trello/docs/calendar-view/>)。
- **非當月格**:只用淡字(日期數字 `fg-muted`),**不加底色** —— 非當月格與當月格可點性相同(一樣手形游標、滑過一樣不變色、點了一樣在那天新增),disabled 字色與 `bg-muted`(「不可操作」的底,`../../tokens/color/color.spec.md`「Static Subtle Background」)留給真的不能操作的東西【維持 U3】。
- **星期列**:是格陣的第一列(每格 `role="columnheader"`,見「A11y 預設」);文字**置中**【C10(改)】;**不畫底色、字 `text-fg-secondary text-body font-medium`(字重維持 500)、不畫直線、底線保留**【WEEKDAY-HEAD-PLAIN(定);原話與它推翻的舊規則見 `./calendar-decision-ledger.spec.md`】,月 / 週 / 日三種檢視同一條(週 / 日見 `./calendar-views.spec.md`「星期列」)。內距【AI 推導,預覽時回報 user】:每格四邊 = 格子內距 4,內容盒高 = 列高單位 24(`h-[var(--tag-height-md)]`,字在盒內垂直置中)→ 列高 = 4 + 24 + 4 = 32,與日期列同一個列高單位,不跟字型行高走。星期列不跟週列捲、不做 sticky:它沒有底色,捲過去的內容會從字底下透出來。
- **週末不加底**【Q10(定)】(Google Calendar 週末無底色,<https://calendar.google.com/calendar/embed?src=j7gov1cmnqr9tvg14k621j7t5c%40group.calendar.google.com&src=3haig2m9msslkpf2tn1h56nn9g%40group.calendar.google.com&mode=MONTH&dates=20261101%2F20261128&ctz=UTC&hl=en>)。假日由產品傳入**單筆唯讀的全天事件**,不做特殊日期樣式。
- **隱藏週末 `hideWeekends`**【Q10(定)】:預設關;開了以後那兩欄不畫。細節【AI 推導】:「週末」= 語系的週末(`Intl` weekInfo,由 `lib/date-locale.ts` `resolveWeekend(locale)` 給;zh-TW 週六日、en-IL 週五六);星期列同步拿掉那幾欄。月 / 週檢視裡只落在週末的事件不畫;跨過週末的長條在週五收、週一起,兩端直角(「跨日長條」);車道只用看得見的日子分配,只在週末的事件不佔車道(否則平白多出「+1」)。鍵盤跳過被藏的日子,落點規則見「A11y 預設」鍵盤表。
  - 世界級:Notion Calendar 可選顯示週末(<https://www.notion.com/help/notion-calendar-settings>)、MUI X 可藏週末(<https://github.com/mui/mui-x/blob/master/packages/x-scheduler/src/month-view/month-view-row/MonthViewCell.tsx>)、FullCalendar `weekends`(<https://github.com/fullcalendar/fullcalendar/blob/main/packages/preact/src/themes/classic/index.tsx>)、Mantine(<https://github.com/mantinedev/mantine/blob/master/packages/@mantine/schedule/src/components/MonthView/MonthView.module.css>)。
- **週數欄 `showWeekNumbers`**【Q10(定)、Q10b(定)、WEEKNUM-BOX(定)】:預設關;左側獨立窄欄。**週數格與日期格同一套結構**:週數放在與日期框同一個 24 的框裡、框內置中(高 24、寬至少 24,`h-[var(--tag-height-md)]` / `min-w-[var(--tag-height-md)]`,與日期框讀同一個盒樣式),框離格左 4、離格頂 4。欄寬 33(算式見「間距」週數欄寬列;實作 `calc(2 × --calendar-gap + --tag-height-md + --calendar-grid-line)`,三項都讀既有的值,`calendar-geometry.ts`),星期列與週列讀同一個欄設定【AI 推導】。
  - **週數怎麼數可以由產品決定 `getWeekNumber`**【WEEKNUM-CUSTOM】:收到那一週的第一天(當地時間 00:00;照週起始日算,`hideWeekends` 藏起來的也算),回傳要寫的數字;不傳 = 照語系算(下方「第一週怎麼算」)。例:從開工那一週起一路累計、每年不歸零的公司週,或從會計年度第一週起算的週。細節【AI 推導】:只收數字(要寫「W626」這種帶前綴的字,目前沒有);週數是編號不是數量,畫面(1024)與讀屏名稱(預設「第 1024 週」,由 `labels.weekNumber` / `labels.goToWeek` 組)都不加千分位逗號;點了切到那一週、方向鍵都不變;只管月檢視的週數欄。**三位以上的週數,整欄變寬**【AI 推導】:欄寬照這個月看得到的最長週數算(「間距」週數欄寬列),框填滿欄的內容寬、週數照樣置中,所以同一個月裡的 99 與 100 對齊同一條中線;兩位以內照舊 33。
  - 週數 `text-body` 一般字重 `text-fg-secondary`、等寬數字【Q10b(定)】;欄頭「週」(`labels` 可換)`text-body` 一般字重 `text-fg-secondary`、上下左右置中,跟著星期列不畫底色【WEEKDAY-HEAD-PLAIN(定)】。週數格的格線與日期格同一套(右 / 下各一條、最後一週不畫下線)。可不可點:開了週檢視(沒停用)才是按鈕、點了切到該週的週檢視,沒開不可點;目標是整格、手形游標、沒有滑過樣式,同日期格「命中區」【AI 推導】。鍵盤見「A11y 預設」按鍵表「週數鈕」列。
  - 第一週怎麼算跟語系走,資料來源由工程定(`Intl` weekInfo 沒有「第一週最少幾天」,不得自編規則)—— 定為 CLDR `minDays`(`lib/date-locale.ts` `resolveFirstWeekMinDays`),週數 = 該週第一天的 `date-fns` `getWeek`、週起始日用本元件解析後的那一個【AI 推導】。例:2026 年底那一週(含 2027-01-01)en-GB 是第 53 週、en-US 與 zh-TW 是第 1 週。
  - 世界級:MUI X 左側獨立 28px 欄、欄頭「W」、不可點(<https://github.com/mui/mui-x/tree/master/packages/x-scheduler>),第一週依 CLDR(<https://github.com/mui/mui-x/tree/master/packages/x-scheduler-internals>);Syncfusion 左側 36px 欄、欄頭空白、不可點(<https://help.syncfusion.com/scheduler-sdk/react/schedule/views>);Mantine 左側 42px 欄、點了切週檢視(<https://mantine.dev/schedule/month-view/>);Outlook 官方說週數在月檢視的左邊界、預設關(<https://support.microsoft.com/en-US/outlook/calendar/turn-on-or-off-week-numbers-in-month-view-and-the-date-navigator-for-outlook>);FullCalendar 開 `navLinks` 時點週數切週檢視(<https://fullcalendar.io/docs/weekNumberCalculation>)。週數讓產品自己算:FullCalendar `weekNumberCalculation` 可以給函式「You may also specify a function, which must accept a single Date and return an integer week number.」(<https://fullcalendar.io/docs/weekNumberCalculation>);flatpickr `getWeek` 收日期、回數字或字串(<https://github.com/flatpickr/flatpickr/blob/master/src/types/options.ts>);react-datepicker `formatWeekNumber` 收那一週的第一天、回數字(<https://github.com/Hacker0x01/react-datepicker/blob/main/src/week.tsx>)。Ant Design 的月曆只能開關(`showWeek`),不能換算法(<https://github.com/ant-design/ant-design/blob/master/components/calendar/index.en-US.md>)。
- **每一週等高**【C3】:週列平分格陣高度,格高不被內容撐高(MUI X 週列 `minmax(0,1fr)`,<https://github.com/mui/mui-x/blob/master/packages/x-scheduler/src/month-view/MonthView.tsx>)。月有幾週就畫幾週(4–6 列)。矮的時候【AI 推導】:
  - 格最小高 = 上內距 + 日期框 + 日期到第一列 + 一列 + 下內距 + 格線(4 + 24 + 4 + 24 + 4 + 1 = 61;兩個 24 跟著瀏覽器字級變):至少看得到完整的一列或「+N」、下內距完整 4;格子的底線畫在格高裡面,要算進去。**事件列不被壓扁**:格子比內容矮時,放不下的列由格子裁掉,看得到的列一律高 24(放幾列見「每格筆數」)。容器比「週數 × 格最小高」還矮時,格陣區在 Calendar 殼裡用 `ScrollArea` 捲動,工具列與星期列不捲。
- **滑過**【CELL-HOVER(定)】:日期格可點時**滑過不變色**,只有手形游標告訴你「點了在這天新增」—— 依據 `../../../ds-canonical/references/hit-area-canonical.md`「一、可以操作的東西」第 2 條「點得到的地方不一定要有樣式變化。〔user N50〕」與第 3 條(點得到 → 手形);原話見總帳 CELL-HOVER 列。**只涵蓋月檢視的日期格**:週 / 日空白時段另外查證後結論相同(`./calendar-views.spec.md`「週 / 日檢視」空白時段);其他格狀元件不外推,換一類東西要重新查證(meta-patterns M8「跨類別外推本身就是新主張」)。
  - 三件事照舊、不能少:(1) 手形游標蓋滿整格(格內空白、日期鈕;第 3 條);(2) 鍵盤焦點框(日期鈕走全域 `:focus-visible`,見「焦點框」);(3) 格內的事件列 / 長條 / 「+N」有自己的滑過,瞬間切換、不做過渡【維持 U2】(第 1 條:畫面有變化的地方按下去都要觸發它)。`readOnlyDates` 時游標不變(箭頭)。
  - 世界級:事件月曆的空白格多數滑過沒有底色 —— FullCalendar v7 經典主題(<https://raw.githubusercontent.com/fullcalendar/fullcalendar/v7.1.5/packages/preact/src/themes/classic/index.tsx>)、Toast UI(<https://raw.githubusercontent.com/nhn/tui.calendar/main/apps/calendar/src/css/daygrid/dayGrid.css>)、React Big Calendar(<https://raw.githubusercontent.com/bigcalendar/react-big-calendar/master/src/sass/month.scss>)、MUI X(只有鍵盤焦點底色,<https://raw.githubusercontent.com/mui/mui-x/master/packages/x-scheduler/src/month-view/month-view-row/MonthViewCell.tsx>)、Kendo(<https://raw.githubusercontent.com/telerik/kendo-themes/develop/packages/core/scss/components/scheduler/_theme.scss>)、SAP OpenUI5(只有已選取的格子有滑過,<https://raw.githubusercontent.com/SAP/openui5/master/src/sap.m/src/sap/m/themes/base/SinglePlanningCalendarMonthGrid.less>);有底色的是 Syncfusion(<https://cdn.jsdelivr.net/npm/@syncfusion/ej2-schedule@31.2.15/styles/schedule/_theme.scss>)與 DevExtreme(<https://raw.githubusercontent.com/DevExpress/DevExtreme/main/packages/devextreme-scss/scss/widgets/generic/scheduler/_index.scss>)。沒有一家把不做的理由寫成文字。
- **命中區**【Q6(定)、總帳更正 #3】:滑過有樣式變化的位置,按下去就必須觸發它(`../../../ds-canonical/references/hit-area-canonical.md`「一、可以操作的東西」第 1 條);日期格本身滑過不變,它的訊號是手形游標 —— 手形的範圍 = 命中區(格內空白與日期鈕是手形、點了在這天新增;事件一律是手形、點了開詳情)。

| 位置 | 點了 | 滑過 / 游標 |
|---|---|---|
| 事件列 / 長條(含唯讀) | 開詳情(或呼叫 `onEventClick`);**不新增**(格子略過) | 自己的配對(淡底 step-1 → step-2;透明列 → `--neutral-hover`,`color.spec.md`「Hover 換色配對總則」);格子不變;手形 |
| 「+N」 | 開「+N」清單浮層;**不新增**(格子略過) | `--neutral-hover`;格子不變;手形 |
| 日期數字鈕 | `onDateClick`(在這天新增) | 自己不亮、格子不變;手形(它是同一個目標的鍵盤入口,不是第二個目標:沒有自己的滑過、底色透明、完全落在格內;24 的框是列高,不是最小點擊尺寸 —— DS 不採觸控尺寸建議,`hit-area-canonical.md`「本 DS 不採納觸控尺寸建議」)【維持 U4】 |
| 格內其他地方(內距、列與列的縫、日期列空白) | `onDateClick`(在這天新增) | 格子不變;手形 |

**點格內空白處也把鍵盤位置帶過來**:格陣的停靠點(roving tabindex)搬到這一天、焦點落在這一天的日期鈕,之後 `Tab` 回來停在剛點的那天、consumer 開的對話框關掉後焦點也回到它(與 DataTable 試算表模式同一條,`../DataTable/data-table.spec.md`「試算表模式」);點日期鈕也走同一條路(Safari 點按鈕不給焦點,要主動給)。

**「不新增」由格子自己判,不擋冒泡**:格子的點擊落在日期鈕、事件列 / 長條、「+N」上就略過(`calendar-grid-helpers.ts` `CALENDAR_OWN_CLICK`、判準 `lib/pointer-press.ts` `pressLandedOnInner`),點擊照常冒泡到頁面。為什麼不擋冒泡:頁面上別的開著的浮層要等點擊冒泡到 document 才照「點外面關閉」關掉(`@radix-ui/react-popover` 1.3.1 起的非 modal 浮層),擋冒泡 = 叫它別關(BL-214)。為什麼一定要略過長條:長條的 DOM 放在它這一週第一個可見日的格子裡(見「跨日長條」),點擊會落到第一格;不略過的話,點第 3 天那段會在第 1 天新增。單擊空白即新增的世界級:Google Calendar 點空白時段跳快速新增(說明頁寫的是時段,沒有專寫月檢視;<https://support.google.com/calendar/answer/72143?hl=en&co=GENIE.Platform%3DDesktop>)、MUI X 單擊空格新增(<https://github.com/mui/mui-x/blob/master/docs/data/scheduler/event-calendar/editing/editing.md>)、Syncfusion 單擊開快速新增(<https://help.syncfusion.com/scheduler-sdk/react/schedule/editor-template>)。

### 間距【SPACING(定)】

整套間距從 Tag 的尺寸與 item-anatomy 的列距規則推:**格內所有空隙 = 4,事件列 = Tag md**。依據:`../Tag/tag.spec.md`「尺寸」表(Tag md 盒高 24、`text-body` 14px `font-normal`、「Tag px」4、「Text px」4)、`../../patterns/element-anatomy/item-anatomy.spec.md`「連續 item 貼邊合法性」對照表 standalone pill 列(有底色 + 圓角 + 內縮的 standalone pill,清單必 gap ≥ 4)。選項與數值是 AI 擬的,user 選定事件列用 Tag md、其餘照提案(起因與原話見 `./calendar-decision-ledger.spec.md` SPACING 列)。

| 部位 | 值 | 依據 |
|---|---|---|
| 事件列 | 高 24(`--tag-height-md`)、`text-body` 14px `font-normal`、`rounded-md` | Tag md(`tag.spec.md`「尺寸」表) |
| 事件文字左內距 | 8 = 4 + 4 | Tag 的「Tag px」4 + 「Text px」4(`tag.spec.md`「尺寸」表;結構見同檔「內部結構」) |
| 有時段的色條 | 離列左 2 + 色條寬 2 + 間隔 4,文字同在 8(議程的兩行列間隔 8,文字在 12,`./calendar-views.spec.md`「議程」事件列【AGENDA-ROW(定)】);色條離列上 / 下各 2、高 = 列高 − 4(24 的列 = 20)、圓角(`rounded-sm`)【BAR-2PX(定)】 | 離左 2 + 寬 2 佔「Tag px」那 4、間隔 = 「Text px」4 → 有沒有色條的字左緣在同一條線;寬 / 離邊 = `calendar-geometry.ts` `CALENDAR_ACCENT_WIDTH_PX` / `CALENDAR_ACCENT_INSET_PX`;圓角 = `../../tokens/radius/radius.css` sm「短邊 ≤ 10px 的色塊 / 標記」(寬 2 時兩端半圓);與有底色長相的來源色條同一套(「事件的兩種長相」) |
| 有時段的時間 → 標題 | 4 | = 格內空隙;時間與標題是同一行文字,一起截斷、省略號在行尾(放不下先截到標題;標題連兩個字都放不下,就改成不寫時間,見「窄寬度」)【AI 推導】 |
| 列距(格內與「+N」清單) | 4 | `item-anatomy.spec.md`「連續 item 貼邊合法性」對照表 standalone pill 列;混合清單取最保守的 gap(同檔「混合視覺語言 list」那一條);也等於 Tag 與 Tag 之間 4(`tag.spec.md`「圓角與間距」) |
| 格子左右內距 | 4 | 與列距同值 → 格邊到事件列 = 事件列到事件列,四邊等距(同 Tag 放進欄位時「四邊等距」的做法,`tag.spec.md`「圓角與間距」) |
| 格子上 / 下內距 | 上 4(日期框離格頂);下 4【AI 推導:四邊等距】 | 同上 |
| 日期框 | 24 × 24(高 = 一列的高),離格頂 4、離格左 4;內容置中,比 24 寬時(「7月1日」、今天的實心底)左右內距 8【AI 推導:同事件文字左內距】;字樣 `text-body font-medium`、框 `rounded-full`(今天的實心底跟著這個圓角) | 日期列與事件列用同一個列高單位,格高算式只有一個列高;週數框同此(「Cell 規則」週數欄【WEEKNUM-BOX(定)】) |
| 日期框 → 第一列 | 4 | = 列距 |
| 「+N」列 | 高 24、左右內距 8、`rounded-md` | 與事件列同高【C3】;內距與圓角同事件列【AI 推導】 |
| 週數欄寬 | 兩位以內 33 = 格子內距 4 + 週數框 24 + 格子內距 4 + 格線 1;這個月有三位以上的週數(`getWeekNumber`)= 格子內距 4 + 左右內距各 8 + 最長那個週數的字寬 + 格子內距 4 + 格線 1;週數在框內置中 | 【WEEKNUM-BOX(定)】與日期格同一套(格子內距 4 + 24 框置中);三位以上【AI 推導】:比 24 寬時左右內距 8,同日期框 |

- 數值的唯一住處是 `calendar-geometry.ts`(列高 24 = Tag md 盒高,與 `../Tag/tag.tsx` 的 `TAG_HEIGHT_PX.md` 同值、由閘鎖住;空隙 4、文字內距 8、格線 1、格最小高 61),設成 Calendar 根節點上的元件內變數(名字一律 `--calendar-` 開頭;有哪些變數以 `CALENDAR_GEOMETRY_STYLE` 為準,本處不逐一列舉),class 一律寫 `p-[var(--calendar-gap)]` 這種形式。只有 Calendar 讀、不隨密度切換 → 元件自己的值,不開 token(`../../tokens/token-system.spec.md` 判斷流程第 0 題)【AI 推導】。閘 `scripts/gates/static/calendar-geometry-invariant.mjs`:Calendar 元件檔(不含範例)的 class 字串出現數字型的內距 / 外距 / 間距 / 寬高 / 最小最大值 / 邊框寬或 `[Npx]` 就紅(工具列 `<nav>` 的按鈕群 `gap-2` 照 `utility-registry.json` canonical_micro_geometry 放行),並核對上一條的常數與算式、class 讀到的 `--calendar-*` 都有設值;畫出來的像素由 `scripts/gates/browser/calendar-month-invariant.mjs` 量(S4:最小高的週,事件列 24、下內距 4;S5:容器再矮,事件列與「+N」列仍是 24)。
- 世界級的列距:MUI X 4(<https://mui.com/x/react-scheduler/event-calendar/views/>)、Mantine 4(<https://mantine.dev/schedule/month-view/>);Google Calendar 是 2(<https://calendar.google.com/calendar/embed>)—— DS 的 standalone pill 規則要 ≥ 4,DS 規則優先(M23)。

### 事件的兩種長相【C2】

| | 全天 / 跨日長條(判定見「資料語意」) | 有時段(未滿 24 小時) |
|---|---|---|
| 底 | 淡底 step-1(`../../tokens/categorical-color.ts` `CAT_EVENT`),顏色 = 類別色 → 來源色 → blue | 無底(透明) |
| 前綴 | 屬於某個來源:字前面一條**來源色條**【CLICKUP-BAR(定)】—— 來源 step-6(`CAT_ACCENT`);幾何見下方「色條的幾何」【BAR-2PX(定)】;跨週每一段都有;沒有來源:無(照舊)(見下方「色條永遠代表來源」) | 左側色條:**來源** step-6(`CAT_ACCENT`,只給顏色;沒有來源 → 事件的顏色);幾何與左欄同一套【BAR-2PX(定)】;設了類別也是來源色(類別不在格子上顯示,詳情看得到)【CLICKUP-BAR(定)】 |
| 內容 | 標題;滿 24 小時的有時段事件,含真起點的那一段(`segment.isStart`)前面加開始時間【AI 推導】 | 開始時間 + 標題(同一行,一起截斷、省略號在行尾)【一起截斷是 AI 推導】 |
| 字色 | 類別字色 step-7【維持 U10】 | 時間 `text-fg-secondary`、標題 `text-foreground`【TIMECOLOR(定)】 |
| 滑過(可點時) | 同色深一格 step-2(`CAT_EVENT`) | `--neutral-hover`(透明底的配對,`../../tokens/color/color.spec.md`「Hover 換色配對總則」);格子本身不變(「Cell 規則」滑過條) |
| 形狀 | `rounded-md`;斷開那一端直角(「跨日長條」) | `rounded-md`,只在滑過 / 焦點時看得見(permanent transparent,`item-anatomy.spec.md`「關鍵定義」) |

- **時間灰、標題主色**【TIMECOLOR(定)】:色條已帶顏色,文字不再上色;時間是次要資訊。兩個主題、靜止與滑過的實量對比都 ≥ 4.5(時間最低 6.92、標題最低 14.69;`scripts/gates/browser/calendar-month-invariant.mjs` CR)。
- **色條永遠代表來源**【CLICKUP-BAR(定)】:色條永遠是來源色;設了類別換的是底色。依據是 user 對一款專案管理工具行事曆的觀察,不寫成外部文件的規定(原話與經過見 `./calendar-decision-ledger.spec.md`「user 決定(2026-12-01,BL-161 來源色)」)。

  | 長相 | 沒設類別 | 設了類別 |
  |---|---|---|
  | 有底色(月格長條、週 / 日全天列與時間格淡底方塊、「+N」清單與議程裡的長條) | 來源色淡底 + 字前面一條來源色條 | 類別色淡底 + 字前面一條來源色條 |
  | 沒有底色(有時段的透明列) | 色條 = 來源色 | 色條 = 來源色(類別不在格子上顯示,詳情看得到) |
  | 事件沒有來源(產品沒用來源,或這一筆沒填) | 照舊:有底色的沒有色條、底 = 類別色或 blue;有時段的色條 = 事件的 `color` → blue | 同左 |

  - **色條的幾何【BAR-2PX(定)】**:有底色的長相(來源色條)與只有色條的有時段列**同一套** —— 寬 2(`--calendar-accent-w`)、離方塊左 / 上 / 下各 2(`--calendar-accent-inset`)、高 = 方塊高 − 4、圓角(`rounded-sm`,寬 2 時兩端半圓);有沒有底色只差在底色。接續段方塊左緣照舊直角,色條照樣內縮。色條整條落在方塊 4px 圓角裡面,方塊那一層裁不裁都碰不到它,四角左右對稱(`scripts/gates/browser/calendar-month-invariant.mjs` SS1–SS3 / SS6 幾何、SS8 / SS9 左右對稱)。原話與它取代的舊幾何見 `./calendar-decision-ledger.spec.md`。
  - 字的左緣不動:離左 2 + 色條 2 佔方塊左邊那 4、後面接文字自己的左內距 4,第一個字照舊離方塊左緣 `--calendar-text-inset`(8);同一格裡有 / 沒有色條的長條、有時段的透明列,字的起點都在同一條線(`scripts/gates/browser/calendar-month-invariant.mjs` SS4)。週 / 日時間格的高方塊,色條一樣離上下各 2(高 = 方塊高 − 4),字那一欄在色條右邊【AI 推導 / 協調者細節】。
  - 色條與其他狀態的組合【AI 推導】:滑過 / 詳情開著只換底色(step-2,neutral 換 `--secondary-hover`),色條不變;深色主題用 step-6 的深色那一階;中性灰類別 + 有來源 → 灰底 + 來源色條;沒來源的中性灰有時段事件 → 色條 `--color-neutral-9`;來源沒設色 → 色條 blue(來源清單勾選框的預設色)。實作【AI 推導】:色條是畫顏色那一層裡的 flex 子項(`self-stretch`);**畫顏色那一層不能是定位元素** —— 清單列 / 議程列的焦點框往內 2px 畫在外層按鈕上(「焦點框」),那一層鋪滿整列、定位了會整個蓋住它(SS5)。
  - 裝飾,讀屏不念(`aria-hidden`)。`renderEventTile` 的自訂內容由產品自己畫,元件不加。判斷只住 `./calendar-layout.ts` `calendarEventBar`(色條顏色與有底色的長相畫不畫;判定表 `scripts/tests/test-calendar-layout.mjs` S6;接線 S4),底色照舊 `calendarEventColor`。範例「多個來源:會議、任務與公司活動」:「v2.0 上線」與跨週的「上線前程式碼凍結」(紅底 + 綠色條)、「結帳頁改版設計稿」(綠底 + 綠色條)、「下半年規劃日」(藍底 + 藍色條)、有時段的「上線演練」(設了類別,只看到綠色條)。
- 選色條不選圓點:DS 的圓點已被 Badge 的 dot 模式佔用(`../Badge/badge.spec.md`「何時用」「狀態紅點」、同檔「Dot 變體」)。
- 唯讀的事件沒有自己的長相:底色、滑過、游標都跟別筆一樣,能不能改在詳情裡看得出來【AI 推導,從 EVENT-OPEN(定)「一律可點」推得】。
- 中性灰事件(`color: 'neutral'`,不屬於任何類別,例:全公司的假日)【AI 推導】:`categorical-color.ts` 的 `CAT_EVENT_NEUTRAL`(不進 12 色相的表;放在 categorical-color.ts 是決策總帳 2026-11-25 的 AI 判定)—— 長條 `--secondary` 底 + `--foreground` 字、滑過換它自己的配對 `--secondary-hover`;色條 `--color-neutral-9`。依據:`../../tokens/color/color.spec.md`「Static Subtle Background」bg-secondary 列(站在這個底上而且可點的,滑過換 `--secondary-hover`)、Tag neutral 同底同字(`../Tag/tag.tsx#tagVariants`)、可點時的滑過先例 FileItem 靜態小膠囊(`../FileItem/file-item.tsx#FileItem`)、色條同 Tag / Avatar neutral solid 的 neutral-9。
- 世界級:全天 = 有底的條、有時段 = 無底 —— Google Calendar(<https://calendar.google.com/calendar/embed?src=j7gov1cmnqr9tvg14k621j7t5c%40group.calendar.google.com&src=3haig2m9msslkpf2tn1h56nn9g%40group.calendar.google.com&mode=MONTH&dates=20261101%2F20261128&ctz=UTC&hl=en>)、FullCalendar(<https://fullcalendar.io/docs/eventDisplay>)、MUI X(<https://github.com/mui/mui-x/blob/master/packages/x-scheduler/src/internals/components/event/day-grid-event/DayGridEvent.tsx>)、Toast UI(<https://github.com/nhn/tui.calendar/blob/main/apps/calendar/src/components/events/horizontalEvent.tsx>);有時段改用左側色條 —— Apple 行事曆的 macOS 指南:全天 = 淡色底長條、有時段 = 左側色條(<https://support.apple.com/guide/calendar/symbls/27.0/mac/27>)。

### 跨日長條【C1、Q3(定)】

- **換週切段**:每一週列畫一段,第二段起重複標題;起點在可見範圍之前的,用斷開端表示延續【C1】。Google Calendar:跨日畫長條、遇週換行切段、第二段重複標題、長條佔上方的列、單日排下面(<https://calendar.google.com/calendar/embed?src=j7gov1cmnqr9tvg14k621j7t5c%40group.calendar.google.com&src=3haig2m9msslkpf2tn1h56nn9g%40group.calendar.google.com&mode=MONTH&dates=20260501%2F20260528&ctz=UTC&hl=en>)。
- **斷開那一端一律直角**【Q3(定)】:換週的兩端、起點在可見範圍前、終點在可見範圍後(以上 = Q3(定) 備註的「換週與超出可見範圍」);被溢出格的「+N」切開時靠那一格的那一端、「+N」清單裡這一天之前 / 之後還有的那一端【AI 推導:依 Q3(定)「一律」】—— 一律拿掉該端圓角,只有事件真正的起點 / 終點留 `rounded-md`;不新增箭頭等形狀。FullCalendar 只有真起點 / 終點圓角(<https://fullcalendar.io/docs/eventSlicing>)、React Big Calendar 斷開那端直角(<https://unpkg.com/react-big-calendar@1.20.0/lib/css/react-big-calendar.css>)、Toast UI 接續段直角(<https://github.com/nhn/tui.calendar/blob/main/apps/calendar/src/components/events/horizontalEvent.tsx>)。
- **車道分配**【AI 推導】:每一週列各自分配;依「格內排序」逐筆放進「它涵蓋的每一天都還空著」的最低車道,同一個事件在同一週每一天保持同一條車道;單日事件照同一規則補進空著的車道。每一列在一週裡的 y 位置固定(列高 24 + 列距 4 的等距),長條才能在相鄰格對齊。
- **放不下時逐格切**【AI 推導】:同一條長條在有空間的格照畫,在溢出的那一格被「+N」取代(FullCalendar 預設也這樣切,<https://fullcalendar.io/docs/eventSlicing>)。
- **滑過 / 點擊 / 焦點**【AI 推導】:整段是一個目標;點哪一段,詳情就錨在那一段。指標在長條上時只有長條自己變,格子不變(「Cell 規則」滑過條【CELL-HOVER(定)】)。長條不一定是指標底下那一格的 DOM 子孫,所以「按在哪一段 = 從哪一天進格」由實作用指標所在點的命中測試認,不沿 DOM 祖先找。
- **實作備註**【AI 推導;POC 已做(M2,2026-11-25,`calendar-geometry.ts` `calendarPieceWidth` 上方的量測紀錄)】:ARIA 規定 `row` 底下只能是 `gridcell`,所以長條的 DOM 放在它這一週第一個可見日的格子裡、用定位畫過後面幾格;從它涵蓋的其他日子進格也走得到同一個元素(「A11y 預設」)。

### 格內排序【AI 推導】

同一天由上而下:(1) 開始日期早的在上;(2) 同一天開始的,長的在上(跨日長條因此在上);(3) 全天在有時段之前;(4) 有時段的依開始時間;(5) 最後依標題。「+N」清單浮層用同一個順序。

### 每格筆數與「+N」【C3、C6】

- **依格高自動決定**【C3】:可放列數(算式【AI 推導】)k = max(1, ⌊(格高 − 格線 − 上內距 − 日期框高 − 日期到第一列 − 下內距 + 列距) ÷ (列高 + 列距)⌋)(格高 = 量到的格子外框,含自己的底線 1;列高、日期框高 = 量到的日期那一列,瀏覽器字級 16 = 24、字級調大跟著變高;最後一週沒有底線,照同一式算只是下方多 1px 空白);格高變了(視窗、容器、密度)就重算(ResizeObserver)。剛好放滿不出現「+N」。
- **看最高佔用的車道,不看筆數**【總帳更正 #7】:這一格要的列數 m = 這一格最高佔用的車道序號 + 1。m ≤ k → 全畫;m > k → 車道 0 … k−2 照畫,第 k 列換成「+N」,N = 這一格車道 ≥ k−1 的事件筆數。被換掉的那一列在這一格本來就空著時會出現「+1」【AI 推導】(藏起來的是固定在更高車道的長條,不能挪進空著的那一列);那一列有事件時 N ≥ 2。
- **「+N」那一列**:一律「+N」【C6】(`moreLabel` 可覆寫);與事件同高、無底【C3】;原生 `<button>`(`aria-haspopup="dialog"`、`aria-expanded`);`rounded-md`、靜止透明,滑過 `--neutral-hover`、手形游標;字色 `text-fg-secondary`【AI 推導:改成可點的控件後,文字角色是次要資訊,不動 `--fg-muted` 這個 token(維持 U11)】;字級同事件列 `text-body`【AI 推導】;格內導覽排在這一天的事件之後(「A11y 預設」格內那段);點了開「+N」清單浮層、不新增(格子略過,見「命中區」)。窄時「+N」的字不另換、自訂的長字由產品負責【AI 推導】。
- 世界級:Google Calendar 格高決定列數、溢出時最後一列換成「N more」、剛好放滿不出現(<https://calendar.google.com/calendar/embed?src=j7gov1cmnqr9tvg14k621j7t5c%40group.calendar.google.com&src=3haig2m9msslkpf2tn1h56nn9g%40group.calendar.google.com&src=en.usa%23holiday%40group.v.calendar.google.com&src=en.christian%23holiday%40group.v.calendar.google.com&mode=MONTH&dates=20261201%2F20261228&ctz=UTC&hl=en>),「N more」純文字、無底、與事件約同高(<https://calendar.google.com/calendar/embed?src=j7gov1cmnqr9tvg14k621j7t5c%40group.calendar.google.com&src=3haig2m9msslkpf2tn1h56nn9g%40group.calendar.google.com&src=en.usa%23holiday%40group.v.calendar.google.com&mode=MONTH&dates=20261201%2F20261228&ctz=UTC&hl=en>);FullCalendar `dayMaxEventRows: true` 依格高、列數含 +more(<https://fullcalendar.io/docs/dayMaxEventRows>),極窄時只顯示「+2」(<https://github.com/fullcalendar/fullcalendar/blob/main/packages/preact/src/common/MoreLinkContainer.tsx>);MUI X 用 ResizeObserver 量格高、最少 1(<https://github.com/mui/mui-x/blob/master/packages/x-scheduler/src/month-view/MonthView.tsx>)、「n more..」佔一個事件列(<https://github.com/mui/mui-x/blob/master/packages/x-scheduler/src/month-view/month-view-row/MonthViewCell.tsx>);React Big Calendar 依高度、最少 1(<https://github.com/jquense/react-big-calendar/blob/master/src/Month.js>)。

### 焦點框【AI 推導】

格陣裡的事件列、長條、「+N」、自訂方塊外層一律**往外**畫:四周最小淨空(列距 4、格子內距 4)≥ 4 → 往外(`../../../ds-canonical/references/focus-canonical.md`「問題二:畫在外面還是裡面?」;4.00 算放得下)。「+N」清單浮層裡的列往內:第一列貼著內文捲動區的頂邊(標題列在捲動區外、body 頂部 0【Q4(定)】)→ 淨空 0。`readOnlyDates` 時焦點在格子本身、格與格零間距 → 維持往內。

## 「+N」清單浮層

- **內容**:**當天全部事件**(含格內已畫出來的),與格內同樣式、同互動,順序同「格內排序」;清單 `role="list"`。跨日事件在清單裡是一列,這一天之前 / 之後還有的那一端直角【AI 推導:依 Q3(定)「一律」】。唯讀的事件照樣列出、一樣點得開。世界級:Google Calendar 疊在格上列出當天全部(<https://calendar.google.com/calendar/embed?src=j7gov1cmnqr9tvg14k621j7t5c%40group.calendar.google.com&src=3haig2m9msslkpf2tn1h56nn9g%40group.calendar.google.com&src=en.usa%23holiday%40group.v.calendar.google.com&mode=MONTH&dates=20261201%2F20261228&ctz=UTC&hl=en>)、FullCalendar 預設 popover 列出當天全部(<https://fullcalendar.io/docs/moreLinkClick>)。
- **外殼**:消費 `PopoverContent` / `PopoverHeader` / `PopoverTitle` / `PopoverBody`,不手刻浮層標題列(M23;閘 `scripts/gates/browser/calendar-month-invariant.mjs` 在瀏覽器裡找清單的 `[data-slot="surface-header"]`(`PopoverHeader` 才有),找不到 = 儀器失效 exit 1,另量 ML-head;寫入當下另有 hook `lib/_overlay_handcraft.sh` 第 1 條)。標題文字 = 日期 + 星期,`Intl` 跟 `locale` 走(zh-TW `{ month: 'long', day: 'numeric', weekday: 'short' }` =「7月15日 週三」;月日與星期之間有沒有空白隨瀏覽器的 ICU 版本變,範例與閘不寫死這串字)【AI 推導】;`PopoverTitle` 自動接 `aria-labelledby`。
- **位置 = 展開型**【Q2(定)、Q2b(定)】:定位依據是那一格的外框(不是「+N」那顆鈕),**浮層中心 = 格子中心(水平 + 垂直)**,蓋在那一格上;寬 ≥ 格寬(= max(格寬, Popover 預設寬))【寬的取法 AI 推導;Toast UI 同一種取法 max(格寬 + 10, 280),<https://github.com/nhn/tui.calendar/blob/main/apps/calendar/src/components/dayGridMonth/gridCell.tsx>】;關閉後焦點回「+N」。其餘(碰到視窗邊推回留 8、可用高 = 視窗高 − 上下各 8、不套觸發距離與 align 兩條、世界級對照)全照 `../Popover/popover.spec.md`「蓋在錨點上(展開型)」,用 `PopoverContent` 的 `coverAnchor`。
- **標題列與內距**【Q4(定)、總帳更正 #1】:照決策卡做法(`../AgentPanel/agent-decision-card.spec.md`「8. AgentDecisionCard(決策卡)」),**標題列底下不畫分隔線、body 頂部 0**。標題列 = 標準 `PopoverHeader`(SurfaceHeader)、內建 ×,標準密度高 45 = 標題行高 21 + 上下 `--layout-space-tight` 12。
  - 標題 → 第一筆 12,只由標題列的下內距給(`../../tokens/layoutSpace/layoutSpace.spec.md` 規則 2「適用範圍與量法三點」(2));最後一筆 → 底 12(同檔規則 4 列號對照第 4 列 = 總原則 ③ 第 1 條預設:容器不擋頁面、高度貼著內容 → 與頂部同值);左右 16(`--layout-space-loose`,SurfaceBody 預設),列的前緣因此對齊標題左緣。
  - 世界級:Google Calendar 標題是星期 + 日期 + Close(<https://calendar.google.com/calendar/embed?src=j7gov1cmnqr9tvg14k621j7t5c%40group.calendar.google.com&src=3haig2m9msslkpf2tn1h56nn9g%40group.calendar.google.com&src=en.usa%23holiday%40group.v.calendar.google.com&mode=MONTH&dates=20261201%2F20261228&ctz=UTC&hl=en>);Toast UI 的標題列在捲動區外(<https://github.com/nhn/tui.calendar/blob/main/apps/calendar/src/components/dayGridMonth/gridCell.tsx>)、Syncfusion 也是(<https://cdn.jsdelivr.net/npm/@syncfusion/ej2-schedule/styles/material.css>)。
- **列距 4**【Q4b(定)】:清單是上 12 / 列與列 4 / 下 12。列距跟格子裡一樣是 4,為了跟格子裡的視覺語言一致(user 原話見總帳 Q4b)。4 = 本元件定的縫,照 `../../tokens/layoutSpace/layoutSpace.spec.md` 總原則 ③ 第 3 條仍是一串 → 上下照預設 12、不比縫窄。列距 4 只住本檔。
- **高度與捲動**【C9】:實際高 = min(可用高, 上限)。**上限 = 標題列 + 9 ×(列高 + 列距)+ 0.5 × 列高**:最後一列只露一半,看得出下面還有(半列原則);標準密度 = 框 2 + 標題列 45 + 9 ×(24 + 4)+ 12 = 311px。9 列【MORE-CAP(定)】= DS 清單型浮層單行列的同一個值(`../../tokens/elevation/overlay-geometry.ts` `OVERLAY_LIST_ROWS.single`,由來在那裡;本元件常數 `calendar-more-list.tsx` `CALENDAR_MORE_LIST_ROWS`)。body 頂部 0、底部內距在捲動區裡,只有捲到底才看得到【AI 推導】(通用規則 → `../ScrollArea/scroll-area.spec.md`「捲動區撐到邊界」)。`moreListMaxHeight`(數字 px 或字串)只能往更矮調,與 `PopoverContent` 的 `maxHeight` 同一個契約(公式 `../../tokens/elevation/overlay-geometry.ts` `capHeight`)。
  - **標題列固定、只有清單捲**:標題列不縮、不被捲走,內容在內文區頂邊被裁、不會滑到標題列底下(`../../patterns/overlay-surface/overlay-surface.spec.md`「Viewport-aware scroll chain invariant」)。
  - 世界級:Google Calendar 清單容器 max-height 480 自捲(結構,<https://calendar.google.com/calendar/embed?src=j7gov1cmnqr9tvg14k621j7t5c%40group.calendar.google.com&src=3haig2m9msslkpf2tn1h56nn9g%40group.calendar.google.com&src=en.usa%23holiday%40group.v.calendar.google.com&src=en.uk%23holiday%40group.v.calendar.google.com&mode=MONTH&dates=20261201%2F20261228&ctz=UTC&hl=en>);Syncfusion 內容 max-height 150 自捲、標題列在捲動區外(<https://cdn.jsdelivr.net/npm/@syncfusion/ej2-schedule/styles/material.css>);反例 MUI X 標題跟著捲(讀原始碼推得,<https://github.com/mui/material-ui/blob/master/packages/mui-material/src/Popover/Popover.js>)。
- **鍵盤與焦點**:清單裡的事件列是原生 `<button>`(不在格陣裡,沒有 gridcell 的限制)【AI 推導】,所以開啟時焦點落在第一筆事件(DS 規則:body 第一個表單控件,`../Popover/popover.spec.md`「A11y 預設」)。`Tab` 在浮層裡繞圈;`Esc` 關清單、焦點回「+N」;點外面關清單、焦點留在點的地方(`../../../ds-canonical/references/keyboard-model-canonical.md`「關了之後焦點去哪」)。清單開著時格子變高(視窗、容器、密度)、那一格不再溢出、「+N」不畫:清單留著,關掉時焦點回這一天的日期停靠點(「+N」已不在)【AI 推導】。MUI X 的 More Events 浮層也是 Esc 關(<https://github.com/mui/mui-x/blob/master/docs/data/scheduler/accessibility/accessibility.md>)。
- **點清單裡的事件**【C4、總帳更正 #4】:**在旁邊再開詳情浮層,清單留著**;被點那一列在詳情開著時維持它自己的滑過色【AI 推導】。Esc 一次關一層。浮層疊浮層的總則:`../Popover/popover.spec.md`「禁止事項」(少用、不寫死層數【C4b】)。`eventDetail` 與 `onEventClick` 兩條路都一樣:清單不先關,`onEventClick` 帶 `{ anchor }` = 被點的那一列。內建詳情的錨點元素就是那一列(上下取那一列、左右取清單外框,見「事件詳情浮層」位置)。
  - 產品自己開的浮層會不會把清單關掉,看它用什麼做:**DS 浮層(`Popover` 等)、錨在那一列上** → 算清單那一層的內部,點它、點它裡面欄位自己的浮層都不關清單(判準 `../../lib/overlay-nesting.ts`:錨點在清單裡、而且比清單晚開;規則住 `../../patterns/overlay-surface/overlay-surface.spec.md`「A11y 預設」的「Esc / 點外面關閉」條);**非 DS 的浮層**(直接用 Radix 或別的套件)→ 清單會被關,沒登記的浮層一律不算子層。這件事寫在 `onEventClick` 的說明裡。
  - 世界級:Google Calendar 從 overview 點事件,詳情緊貼 overview 旁、overview 保留、Esc 一次只關最上層(<https://calendar.google.com/calendar/embed?src=j7gov1cmnqr9tvg14k621j7t5c%40group.calendar.google.com&src=3haig2m9msslkpf2tn1h56nn9g%40group.calendar.google.com&src=en.usa%23holiday%40group.v.calendar.google.com&mode=MONTH&dates=20261201%2F20261228&ctz=UTC&hl=en>);Toast UI 兩層並存(<https://github.com/nhn/tui.calendar/blob/main/apps/calendar/src/slices/popup.ts>);Syncfusion 從 more 浮層點不關 more(<https://github.com/syncfusion/ej2-javascript-ui-controls/blob/master/controls/schedule/src/schedule/popups/quick-popups.ts>);MUI X dialog 在旁邊、浮層留在後面(<https://github.com/mui/mui-x/blob/master/docs/data/scheduler/accessibility/accessibility.md>)。反面教材:FullCalendar 與 React Big Calendar 的 more 浮層一遇到外部 mousedown 就關,開發者自己的詳情一被點,清單就關(<https://github.com/fullcalendar/fullcalendar/blob/main/packages/preact/src/common/MorePopover.tsx>、<https://github.com/jquense/react-big-calendar/blob/master/src/Month.js>)。

## 事件詳情浮層

- **定位**【C7、Q5(定)】:閱讀為主、偶爾就地改一欄 —— 正是 `../InlineEdit/inline-edit.spec.md`「何時用」「detail pane metadata 就地編輯」「這個值大部分時間是被閱讀的,偶爾才編輯」。所以詳情浮層由 `Field` 組成,可編輯的欄位走 `InlineEdit`;「全天」是自己一個 Field(開關),**只能看時不畫**(時間那兩欄的寫法已分得出全天:全天只寫日期,有時段寫到幾點)【ALLDAY-VIEW(定),原話見 `./calendar-decision-ledger.spec.md`】。不是表單:InlineEdit「何時不用」「多欄位一次編輯 → 用表單(進入一次編輯全部欄位)」講的是一次進入編輯全部欄位,不適用這裡。也不是「內容多」:內容多 = 在浮層裡還要再開一層才放得下的表單(`../Popover/popover.spec.md`「禁止事項」)。
  - 世界級:Notion Calendar 在面板就地改欄位(<https://www.notion.com/help/manage-your-calendars-and-events>)、MUI X 點事件開對話框直接改、有全天開關(<https://mui.com/x/react-scheduler/event-calendar/editing/>)、Apple 打開事件後直接改時間地點(<https://support.apple.com/guide/calendar/add-modify-or-delete-events-icalwr13-events/27.0/mac/27>)。反例:Google Calendar 要按 Edit event 進編輯再存(<https://support.google.com/calendar/answer/72143?hl=en&co=GENIE.Platform%3DDesktop>)、Outlook 選事件後按 Edit(<https://support.microsoft.com/en-US/outlook/create-modify-or-delete-a-meeting-request-or-appointment-in-outlook-on-the-web>)。
- **外殼**:`PopoverContent`(非 modal)+ `PopoverHeader` + `PopoverBody`;寬見下方「寬」(344),不新增寬度檔位。字級吃整頁預設字級 14px【F1(定)】,欄位的字由 Field / InlineEdit 自帶。**本元件的客製**【DT-CUSTOM(定)】只寫在這裡,不改 Popover / overlay-surface 通則、不套回其他元件;偏離通則的每一處在程式碼寫 `@layout-space-magic-ok:` 理由。user 2026-11-27(逐字,問句)「…用不著把所有客製化的部分都push 回main component吧？也用不著每次都要把客製化的原則都套回所有元件吧？…如果要客製化的部分是很niche的，其實用不著推回主幹吧？⏎而且第二題基於上述，也不是沒有不能變更架構的空間吧？」。各段的值(兩種密度相同):
  - **版面間距照 Popover 鎖標準**:左右 = `loose`(16)、最上面 = `tight`(12),都是通則;**欄與欄 = `loose`(16)**,照 `../Field/field-group.spec.md`,不另外寫。
  - **標題字底 → 第一欄頂 = `loose`(16)**,跟欄與欄同一個值(通則 `tight`,`../../tokens/layoutSpace/layoutSpace.spec.md` 規則 2);只由標題列下內距給、內文頂 0。
  - **最後一欄 → 底 = `loose`(16)**,跟左右一樣:最後一欄點開就有框,框對容器的框 = `loose`(`../../tokens/layoutSpace/layoutSpace.spec.md` 總原則 ③ 第 5 條)。容器自己只認平常就有框的控件,就地編輯平常沒有框,所以由本元件寫定;只能看時也用同一個值,換事件時底不變。
  - 原話見 `./calendar-decision-ledger.spec.md` DT-CUSTOM(定) 列。
- **標題列**【DT-TITLE(定)】:跟一般浮層一樣 —— 標準 `PopoverHeader` + `PopoverTitle` 放**事件名稱**,可改與只能看都一樣,不在標題列就地編輯(兩輪討論的原話見總帳 DT-TITLE)。
  - **本元件客製**【DT-CUSTOM(定)】:標題字 16(`text-body-lg font-medium`,同 Dialog / Sheet 標題;通則 `../Popover/popover.spec.md`「Title typography canonical」14 不動)—— 標題列沒有底線,第一欄的值又是同樣 14、同樣字色,標題靠大一級的字分出主次;只適用事件詳情,有底線的浮層與「+N」清單照通則 14【範圍為 AI 推導】;右側按鈕佔位跟著改成標題那一行的高 24(`../../patterns/overlay-surface/overlay-chrome-sizing.spec.md`「可編輯標題的標題列」「slot = 標題那一行的高」,= Dialog 那一級)→ ⋯ / × 中線 = 標題中線(閘 DT-center);標題列**不畫底線**(原話見決策總帳 DT-CUSTOM(定) 列)。標題列高 = 上 `tight` 12 + 一行標題 24 + 下 `loose` 16 = 52,兩種密度相同。
  - 浮層的名字 = 事件名稱(`PopoverTitle` 自動接 `aria-labelledby`)。可改時改名字的地方是內文第一欄「標題」(見下表),**提交後**標題列與浮層名字才換成新名稱;編輯中照舊顯示已存的名稱【AI 推導】。代價:可改時名稱會出現兩次(標題列 + 「標題」欄),已告知 user。標題清空後提交 = 還原原值。
  - 標題列操作位(〔操作〕〔分隔線〕〔×〕)放 `eventDetail.actions(event)` 的內容,元件不強制放什麼【DT-DELETE(定)】。刪除這類破壞性動作預設收進「⋯」選單(`../../patterns/action-bar/action-bar.spec.md`「業務操作」「danger 可見性」),刪除後給復原(Toast 的 action,`../Toast/toast.spec.md`「何時用」)—— 範例的示範殼這樣做。沒有「儲存」鈕、沒有 footer(每個欄位自己提交)。

**內文欄位**(**標籤在左、值在右**:`Field` + `FieldLabel`,包在一個 `<FieldGroup orientation="horizontal">` 裡;可改與只能看都一樣)【由 Field 組成、可編輯欄位走 InlineEdit、全天自己一個 Field = Q5(定);標籤在左 = FIELD-HORIZONTAL(定);有哪些欄位、各欄平常 / 編輯的長相 = AI 推導,除非另標】。放左邊的理由只有一個:在這個情境比較省空間;只限這裡,別的詳情與表單照 `../Field/field.spec.md`「Orientation」。組裡有就地編輯 = **閱讀情境**(標籤次要色、同組同高),規則與理由的唯一住所是 `../Field/field.spec.md`「閱讀情境」,本元件不另寫。同一組不混放純顯示與就地編輯:不能改的值一律 `InlineEdit editable={false}`(`../InlineEdit/inline-edit.spec.md`「editable 閘」、同檔「何時不用」)。

**標籤欄多寬**:整組等寬、跟著最長的標籤、太長換行,都照共用規則(`../Field/field-group.spec.md`「標籤欄寬」),換語言不用調。行事曆只多定一個上限:寬到「編輯中的日期加時間不被切」為止 = 內容寬 310(浮層 344 − 框線 2 − 左右內距 32)− 標籤與值的距離 12 − 編輯框(框自己 50 + 最寬的字)。**最寬的字由瀏覽器量**:每次打開照當下的語言、字型與實際用的時制(產品用 `eventTimeFormat` 指定的也算)算,不寫死數字。例(2026-12-24 量):12 小時制繁中 94、英文 91;24 小時制英文 118、德文 120。

- **出處**:AI 建議(BL-1056)。user 2026-12-24 看過算法:「這個方向感覺可以」;再答「1，2，3確認是最佳實務就照你建議」(3 = 上限只寫在行事曆)。別家的共用層也沒有上限數字(`../Field/field-group.spec.md`「標籤欄寬」出處)。
- 量的是內建的日期寫法(兩位數月日)。產品自己換成更長的寫法(例:加星期)時,框裡照既有規則截成「…」。編輯中不被切由閘守:本元件的範例 = `scripts/gates/browser/calendar-month-invariant.mjs` DT-time-fit,字最寬的語言 = `calendar-detail-viewport-invariant.mjs` L。
- 內建欄位的標籤都是一行:繁中、英、日、德(範例「任務用內建詳情」可切換)裡最長的是德文「Beschreibung」90。產品加的欄位標籤更長就換行(範例裡會議自己加的那一欄:英文 12 小時制 100、德文 24 小時制 136 都是兩行,德文在連字號斷開),其他列不動。
- 值太長照就地編輯的既有規則:單行欄位截成「…」、滑過看全文,說明多行換行(`../InlineEdit/inline-edit.spec.md`「單行 view 恆一行」)。標題欄截斷時,標題列本來就有全名。

| 欄位 | 平常 | 編輯 | 依據 |
|---|---|---|---|
| 標題 | 文字(事件名稱);**可改時才列**、排第一;只能看時不列(名稱已在標題列,同「全天」只能看時不畫) | InlineEdit 預設 `<Input>`;提交後標題列跟著換;清空提交 = 還原原值 | 可改時才列、只能看時不列 = 【DT-TITLE(定)】;排第一、提交後才換、清空 = 還原、標籤字 `labels.detailTitle` 預設「標題」=【AI 推導】;`../InlineEdit/inline-edit.spec.md`「何時用」「標題就地編輯」 |
| 開始 | 一行字:`DatePicker` 檢視(`mode="view"`);全天只寫日期、有時段寫到幾點 —— 例「2026/07/15 上午10:00」、全天「2026/07/15」。日期段 = DatePicker 的預設日期寫法(可用 `eventDateFormat` 換,見表下「日期段格式」)、時間段 = 月格同一份 `eventTimeFormat`【DATE-TIME(定)】 | InlineEdit → 一個 `DatePicker`,有時段時加 `showTime`(按「確定」才交回);**改開始 = 整筆移過去、長度不變**(結束跟著移;全天 = 天數不變);看和改同一種寫法 | 起訖拆成兩個 Field:見表下;改開始整筆移【DT-START-SHIFT(定)】,只適用行事曆事件,一般日期區間不外推 |
| 結束 | 同「開始」(全天 = 最後一天,含) | 同「開始」;**只改結束**;不能早於開始(怎麼擋見表下) | 全天的 `end` 不含、這一欄的日期含 → 進出換算一天(`calendar-layout.ts` `detailRangeOf` / `startChangePatch` / `endChangePatch`) |
| 全天 | 可改時 `Switch`,**直接切換**(不走 InlineEdit 的檢視 / 編輯兩態);**只能看時不畫**(整個 Field 不渲染,讀屏與 `Tab` 順序跟著少一欄、不留空位) | 同左 | 【Q5(定)】自己一個 Field;直接切換 = `../Switch/switch.spec.md`「定位」「Switch 是**即時套用的布林開關**——切換即生效」、DS 就地編輯對 boolean 的既有規則(`../DataTable/data-table.spec.md`「Inline Edit — per-column opt-in」boolean 列);世界級:Atlassian toggle「Toggles should never require people to press a button to apply the settings.」(<https://atlassian.design/components/toggle/usage>)、Carbon toggle「Ideal for settings or preferences that can be immediately applied.」(<https://carbondesignsystem.com/components/toggle/usage/>);只能看時不畫【ALLDAY-VIEW(定)】 |
| 地點 | 文字;空值顯示「加上地點…」 | InlineEdit 預設 `<Input>` | `inline-edit.spec.md`「空值」 |
| 說明 | 多行文字;空值顯示「加上說明…」 | InlineEdit `multiline` | `inline-edit.spec.md`「型別化 view + 多行 + 鍵盤 SSOT」 |
| 類別 | 類別 Tag(字 = 類別名、色 = 類別色;`Select` 檢視 `display="tag"`);空值顯示「選擇類別…」 | InlineEdit → `Select`(`display="tag"`,選項帶類別色 = `SelectOption.tagVariant`、`clearable`);選了 → `categoryId` 與 `color` 一起交回;清空(×)→ 兩個一起交回 `null`,欄位回到「選擇類別…」、事件的顏色回到來源色 → blue | 【COLORFIELD(定)】欄名「類別」、產品傳 `{ id, name, color }` 清單、沒傳就不顯示;【COLOR-CLEAR(定)】可以清空(類別一定要填的產品,在 `onEventChange` 收到 `null` 時不寫回);`color` 一起換【AI 推導:月格畫的是 `event.color`,同一下換才不會一筆事件兩種顏色】;不用圓點(Badge dot 已佔用) |
| 額外 | `eventDetail.renderExtra(event)` | 產品自己放 | 例:與會者、會議連結、任務的截止日 / 負責人 / 狀態;放在同一個 FieldGroup 裡(同一個閱讀情境範圍),用 `Field` + `InlineEdit` 組成(連結照 `../InlineEdit/inline-edit.spec.md`「值是連結」,`renderRead` 放 `<LinkInput mode="view">`);標籤在左、標籤欄等寬由組往下帶,產品不用寫(直接回 `Field`,好幾欄用 `<>…</>` 包,不包 `div`) |

- 欄位順序 = 上表由上而下【AI 推導】。可編輯時空欄位照樣列出(顯示 placeholder);`isEditable` 為 false 時空欄位不列、各欄位 InlineEdit `editable={false}`(不亮、不灰)【AI 推導】;「標題」「全天」只能看時不列(見上表)。
- **起訖為什麼是兩個 Field**【DT-SPLIT(定);原話見總帳】:一個 Field 只有一個控件槽(`../Field/field.spec.md`,`FieldContext` 一個 id,標籤只指一個控件),`../DatePicker/date-picker.spec.md` 的 `DatePicker.Range` 只有橫排兩端一種排法 —— 所以不是一個 Field 兩列【AI 推導】。
- **結束早於開始怎麼擋**:早於開始的**日子**,日曆把開始日之前畫成不可選(`disabledDate`),同 `DatePicker.Range` 的既有規則(`../DatePicker/date-picker.spec.md` showTime 行為「Range cell disable」)。同一天、比開始早的**時刻**,DatePicker 沒有停用時刻的參數,走錯誤態:按「確定」不提交、**留在編輯中**,結束欄紅框(DatePicker `error`)+ 欄下一句「結束不能早於開始」(`labels.detailErrorEndBeforeStart`,畫在 Field 的錯誤區,離開編輯即收回);改成不早於開始再按「確定」才提交。Esc = 取消、回到原值;帶著錯的值離開(點外面)= 不交回、回到原值【AI 推導:InlineEdit 點外面一律結算】。
  - 依據:`../InlineEdit/inline-edit.spec.md`「驗證」(edit 態的驗證經 `renderEdit` 傳帶 `error` 的 Field 控件,reject 時不呼叫真正的資料更新)、`../Field/form-validation.spec.md`「驗證分層」(紅框之外必有文字訊息)。世界級同樣擋:MUI X「an invalid, unparseable, or inverted range blocks the save.」(<https://mui.com/x/react-scheduler/components/event-dialog/>)、Outlook 增益集 API 回錯誤 `InvalidEndTime`「The appointment end time is before the appointment start time.」(<https://learn.microsoft.com/en-us/javascript/api/outlook/office.time?view=outlook-js-1.11>)。
- **挑欄位 `eventDetail.fields(event)`**(2026-12-08 BL-353;user「詳情的部分照你建議選a讓產品挑要顯示哪些」):產品依事件回要哪幾個內建欄位 —— `'title'` / `'start'` / `'end'` / `'allDay'` / `'location'` / `'description'` / `'category'`(= 上表由上而下)。**不傳或回 `undefined` = 全部**;回 `[]` = 一個內建欄位都不要(只剩「額外」)。每次打開詳情問一次,同一個月曆裡會議與任務可以不同(例:任務只留 `['title', 'description']`,截止日 / 負責人 / 狀態用 `renderExtra` 放;展示「任務用內建詳情，會議同一個月曆」)。
  - 清單只決定有沒有、不決定順序,順序照上表【AI 推導】:同一個月曆裡會議與任務的欄位不會換位置,「開始」「結束」也不會被排反。先例:Stripe Payment Element 的 `fields` 也沒有排序參數(<https://docs.stripe.com/js/elements_object/create_payment_element>)。各欄自己的規則照舊(只能看時不列標題與全天、空的不列、沒傳 `categories` 沒有類別)。產品自己的欄位一律接在 `renderExtra`(同一個 FieldGroup、排在最後)。
  - 欄名「開始」「結束」(`labels.detailStart` / `detailEnd` 預設字)= `DatePicker.Range` 兩端預設字「開始日期 / 結束日期」去掉「日期」:有時段時這兩欄還寫到幾點。命名與世界級見「API」命名表 `eventDetail.fields` 列。閘 `scripts/gates/browser/calendar-month-invariant.mjs` DT-fields。
- **寬** = 344(`PopoverContent` 的 `width` 數字 = 常數 `CALENDAR_EVENT_DETAIL_WIDTH_PX`,`./calendar-geometry.ts`;`../Popover/popover.spec.md`「寬度」的數字固定寬;只在本元件傳,Popover 的預設 288 與寬度檔位不動)【DT-WIDTH-344(定)】。左右內距收 16,寬跟著收 16,內容寬照舊 310。編輯中的日期加時間在值那一欄放得下,靠標籤欄的上限(上面「標籤欄多寬」);DT-width 量浮層寬 = 344。不隨編輯或全天切換變;視窗不夠寬時照浮層通則縮(Popover 的寬夾在 `OVERLAY_VIEWPORT_MAX_WIDTH` = `calc(100vw - 2rem)`,`../../tokens/elevation/overlay-geometry.ts`)。
  - 不要再提的舊值(經過見 `./calendar-decision-ledger.spec.md`):起訖同一列時的 432;拆成兩列後的 **寬** = Popover 預設 18rem = 288(DT-SPLIT(定));左右內距 24 時的 360(DT-WIDTH-360(定)),由本條取代。
- **日期段格式 `eventDateFormat`**(2026-11-29 BL-069)【AI 推導】:值與 DatePicker 同一組 `DateFormatOptions`(`formatOptions` + `locale` + 日期段寫法函式 `format`),產品給 DatePicker 的那一份原樣傳進來;沒傳 = DatePicker 的預設日期寫法。**套用**:開始 / 結束兩欄平常與編輯中的字、編輯中 `DatePicker` 的語系(日曆面的週起始日仍跟格陣)、議程與週 / 日檢視裡起訖不在同一天的有時段事件讀屏名稱的起訖日期時刻(看得見的只寫時間,週 / 日見 `./calendar-views.spec.md`「過夜事件」;議程的第二行只寫這一天的時間;例外是只涵蓋一天的滿 24 小時事件,第二行寫完整起訖、同樣套用【AI 推導】,`./calendar-views.spec.md`「議程」)。**不套用**(跟 `locale` 走):工具列標題、星期名、議程左欄的日期與星期、其他讀屏名稱裡的日期。
  - `formatOptions` 只取日期欄位(年 / 月 / 日 / 星期 / 紀元,或 `dateStyle`);時間段照 `eventTimeFormat`、時區欄位不收(格子與時間字一律瀏覽器時區)。一邊寫 `dateStyle` / `timeStyle`、另一邊寫欄位時,另一邊改成 short 的 style(Intl 不准混寫;時間段保留 `hour12` / `hourCycle`)。`locale` 管整串字(同一個 Intl 格式化器排日期與時間);議程裡起訖寫成一段區間的那幾列,連接字也跟它(zh-TW 跨日寫「至」)。`format`(函式)= 日期段整段由它寫、`formatOptions` 的日期欄位不再作用;時間段、日期與時間之間的字、區間連接字仍照 `locale`(規則同 `../DatePicker/date-picker.spec.md`「格式化」日期段寫法)。
  - 例(en-US、24 小時的 `eventTimeFormat`):沒傳 → 開始欄「07/15/2026, 10:30」;傳 `eventDateFormat={{ locale: 'en-US', format: 寫成 2026/07/15 的函式 }}` → 開始欄「2026/07/15, 10:30」、結束欄「2026/07/15, 11:30」,全天跨日的開始欄「2026/07/08」、結束欄「2026/07/09」。閘 `scripts/gates/browser/calendar-month-invariant.mjs` DF1(沒傳)/ DF2(有傳,詳情實量);`scripts/tools/date-segment-format-invariant.mjs` FN-CAL / CAL-WIRE(議程那幾列沒有中文、詳情接線)。命名三重測試:

  | 名字 | ① 既有 DS 詞彙 | ② 世界級 | ③ 同字別義 |
  |---|---|---|---|
  | `eventDateFormat` | 同本元件 `eventTimeFormat`(事件 + 部位 + `Format`,前者管時間段、這個管日期段);值的型別 = DatePicker 匯出的 `DateFormatOptions`(`formatOptions` + `locale` + `format`,`../DatePicker/date-picker.tsx#DateFormatOptions`),產品給 DatePicker 的那一份可原樣傳 | 日期 / 時間格式成對的參數:Syncfusion Schedule `dateFormat`「It is also possible to manually set specific date format by using the `dateFormat` property.」與 `timeFormat`(<https://github.com/syncfusion/ej2-javascript-ui-controls/blob/master/controls/schedule/src/schedule/base/schedule.ts>),編輯視窗的日期欄也讀它(<https://github.com/syncfusion/ej2-javascript-ui-controls/blob/master/controls/schedule/src/schedule/popups/event-window.ts>);Mobiscroll Eventcalendar `dateFormat`「The format for parsed and displayed dates:」與 `timeFormat`(<https://mobiscroll.com/docs/react/eventcalendar/api>);值用 Intl 選項同 FullCalendar「Date formatting configs have the same properties as the native DateTimeFormat」(<https://fullcalendar.io/docs/date-formatting>) | 無:`eventDateFormat` 在 DS 0 處;`dateFormat` 只在 `../DatePicker/date-picker.tsx` 的 v1 限制註解(將來打字解析的樣式字串,不是公開參數) |

- **切換「全天」時的時間**【Q16(定)】:有時段切成全天 → 只留日期,記住原本的時間;切回有時段 → 記得就還原;原本就是全天的事件切成有時段 → 開始日 09:00 起、長度一小時(一小時為【AI 推導】)。切換時「開始」「結束」兩欄的編輯控件跟著換(有 / 沒有時間)。記住的時間是 **UI 記憶、不是事件資料**:只存在 Calendar 存活期間(重新整理就沒了)【AI 推導】,不違反「禁止事項」第 2 條 —— 詳情顯示的一律是 `events` 裡那一筆的值,consumer 沒把 patch 寫回時詳情照舊。切換一律從當下最新的那一筆算(`calendar-layout.ts` `toggleAllDayPatch`;寫回的時刻是牆上時間字串,不是加毫秒,日光節約那天也是 09:00 – 10:00)。世界級:MUI X 切全天只隱藏時間欄、值留著,關掉後原時間回來(<https://mui.com/x/react-scheduler/event-calendar/preferences/>);Syncfusion 編輯既有事件時切全天值不動、會還原(<https://github.com/syncfusion/ej2-javascript-ui-controls/blob/master/controls/schedule/src/schedule/popups/event-window.ts>)。
- **位置**【DT-DIRECTION(定)2026-11-26】:格陣與「+N」清單都照 DS 子選單擺法 —— **開在被點那一項的右側、上緣對齊**(`side="right"`、`align="start"`,其餘用 Popover 預設;`../Popover/popover.spec.md`「禁止事項」允許的用法 (2)),不依那一天在星期的哪一半換邊。右側放不下 → 由 Popover 的碰撞翻面翻到左側;**左右兩側都放不下**(窄視窗、整週長條、日檢視整欄寬的時段方塊)→ 改開哪一側、怎麼對齊全照 `../../tokens/elevation/elevation.spec.md`「擺放」第 3 條(Popover 本體做,本元件不寫自己的方向邏輯;寬不變)。詳情比可用高還高時內文捲(閘 `scripts/gates/browser/calendar-detail-viewport-invariant.mjs`:六種視窗 × 月 / 週 / 日)。
  - 錨點【AI 推導】= 被點的那個元素(格內事件列、那一段長條、清單裡那一列)。從清單打開時水平貼著清單浮層的外緣(同樣先右、放不下翻左)、垂直對齊被點那一列的上緣(虛擬錨點:左右取清單外框、上下取那一列,錨點元素 = 那一列)。改了日期讓事件移到別天:新位置還在畫面上 → 跟過去;不在 → 留在原位(回上一次量到的矩形,不回 0×0)。實作:換一個新的錨點物件,Radix 只在錨點物件換了才重算(`../Popover/popover.tsx` PopoverAnchor 上方「換錨點 = 換一個包裝物件」)。
  - 被點的那一段 / 那一列在詳情開著時維持自己的滑過色,格陣裡與清單裡都套(`data-detail-open`;色表 `../../tokens/categorical-color.ts` `CAT_EVENT_OPEN` / `CAT_EVENT_NEUTRAL.open`、透明列 `--neutral-hover`)【AI 推導】。世界級:Google Calendar 詳情在事件旁、頂端對齊(<https://calendar.google.com/calendar/embed?src=j7gov1cmnqr9tvg14k621j7t5c%40group.calendar.google.com&mode=MONTH&dates=20261201%2F20261228&ctz=UTC&hl=en>);Toast UI 開在右側、放不下翻左(<https://github.com/nhn/tui.calendar/blob/main/apps/calendar/src/components/popup/eventDetailPopup.tsx>)。
- **本元件的層次**:清單浮層 → 詳情浮層 → 欄位自己的日曆 / 時間浮層(欄位控件自己開的彈出層,與表格篩選面板裡的下拉同一類)。產品真的需要一次填很多欄位(邀請與會者、重複規則)時,才改對話框 / 側邊面板 —— 由產品在 `actions` 放「開完整編輯」【AI 推導】。
- **Esc(一次少一層)**(`keyboard-model-canonical.md`「`Esc` 一次只關最內層」、「焦點所在的控件自己那一層也算一層」):欄位的日曆 / 時間浮層開著 → 只關那個浮層、草稿不動;欄位在編輯中 → 取消編輯、焦點回那個欄位;詳情開著 → 關詳情、焦點回打開它的那一列 / 方塊;清單開著 → 關清單、焦點回「+N」。
- **點外面**【AI 推導】:點到另一筆會開詳情的事件 = 先提交、換成那一筆,不必點兩下(「+N」清單裡的列同)。其他地方 = **先提交、再關**:InlineEdit 點外面 = 提交、Popover 點外面 = 關;同一下發生時,浮層卸載前草稿一定已經提交(規則住 `../InlineEdit/inline-edit.spec.md`「互動模型」「宿主卸載時仍在編輯 = 以草稿提交」)。點在清單浮層上 = 詳情的外面 → 只關詳情、清單留著;點在頁面上 → 兩層都關、焦點留在點的地方。打開詳情的元素不在了(事件被移走)→ 焦點改給事件新位置的方塊,再不在就給原日期的停靠點,那一天也不在畫面上就給新畫面的停靠點。

## 狀態與邊界案例

- **載入中 `loading`**【Q11(定)】:工具列、星期列、日期數字照畫;每格事件區換成**一條**與事件列同高的 DS `Skeleton`【一條是 AI 推導】;格陣 `aria-busy="true"`、骨架 `aria-hidden`(`../Skeleton/skeleton.spec.md`「A11y 預設」;形狀對齊真實內容,同檔「禁止事項」)。載入中仍可點空白新增、鍵盤走格【AI 推導】;日期停靠點的讀屏名稱只念日期、不念筆數(還沒載完的筆數不是事實;格陣已有 `aria-busy`)【AI 推導】。世界級:MUI X 每格一條骨架、不轉圈、不加遮罩(<https://github.com/mui/mui-x/blob/master/packages/x-scheduler/src/month-view/month-view-row/MonthViewCell.tsx#L261>);Atlassian:骨架尺寸和形狀對齊真實內容(<https://atlassian.design/components/skeleton/usage>)。
- **載入失敗**【Q11(定)】:元件不內建;產品在月曆外放 DS `Alert`。FullCalendar 只有失敗回呼(<https://fullcalendar.io/docs/eventSourceFailure>)。
- **沒有事件**【Q11(定)】:月檢視不提示,空白就是常態(不用 `<Empty>`);議程寫「沒有事件」。MUI X 月檢視沒有空白提示、agenda 才有「No upcoming events」(<https://github.com/mui/mui-x/blob/master/packages/x-scheduler/src/locales/enUS.ts#L174>);FullCalendar 的「No events to display」只用在 list 檢視(<https://fullcalendar.io/docs/no-events-render-hooks>)。
- **極長標題**:事件列單行截斷,不換行不撐高;實際截斷時滑過 / 焦點顯示完整標題提示(`../Tooltip/tooltip.spec.md`「截斷文字 → 用 tooltip 顯示完整內容。」,SSOT `../../patterns/element-anatomy/truncated-text.spec.md`;事件列是互動宿主 → 自組 `useTruncated`、量內層文字)。
- **跨月多日事件**:照日期範圍畫進前後月溢出的格子與翻月後的新月份(長條在可見範圍邊界直角)。
- **舊資料 / 失敗後**:照常渲染當下傳入的 `events`,互動不自動停用。
- **從右到左排版**:不支援(全域 owner `packages/design-system/README.md#compatibility-matrix`)。

## 窄寬度(桌機 RWD)【Q8(定)、總帳更正 #8】

- DS 以桌機為準(`../../../ds-canonical/rules/ui-development.md`「以桌機為準,不為手機另做」)。只做桌機 RWD:容器變窄時**縮減內容**,不換版面、也不自動切議程【AI 推導】;不做手機版面與「月格 + 當天清單」。
- **欄寬 ≤ 60 = 窄**(`calendar-geometry.ts` `CALENDAR_NARROW_COLUMN_MAX_PX`;起點取 FullCalendar 的 micro 門檻 60)【AI 推導】。看**欄寬**、不看視窗寬:欄寬 = 一個日期格的外框寬,ResizeObserver 量版面上的寬,不量畫面上被祖先縮放後的寬(Dialog / Popover 開場有 `zoom-in-95`,欄寬 62 會被量成 58.9);欄是 `minmax(0, 1fr)`,縮內容不改欄寬,旗標不會來回跳。**縮什麼**:星期縮一字(`Intl` `weekday: 'narrow'`,zh-TW「日」;週檢視放不下「星期 + 日期框」時也縮)、1 號只顯示「1」;1 號與事件的時間更寬時就開始縮,見下兩條。「+N」與筆數不隨欄寬變(筆數依格高,見「每格筆數」)。工具列另外看自己的寬(「工具列」窄寬那條)。範例「行事曆頁:填滿主畫面或留外框」把「視窗」切成「分割畫面的窄視窗」(視窗 500,欄寬約 64),看得到 1 號與事件縮了的樣子。
- **1 號的「7月1日」放不下就只寫「1」**,不折行、不切字【AI 推導】:要多寬照當下的語言與字型量;同一個畫面有兩個 1 號時照寬的那一個算,寫法一致(`calendar-geometry.ts` `calendarMonthDayMinPx`)。週檢視的日期框前面還有星期,一起算。
- **寬度不夠時先留標題、拿掉時間**(AI 建議,使用者 2026-12-24「不違背世界級的設計的話就照你建議」;查證後不違背,見下方「世界級同類」;門檻 134 是量出來的):時間放不下就整個不寫,刪節號只會是標題的(週 / 日檢視同一條【AI 推導】,寫兩行的方塊先退成只寫開始時間【TIME-STEPS(定)】,見 `./calendar-views.spec.md`「事件方塊」)。標題被截斷才出提示、內容是完整標題,每一筆同一條規則(議程兩行列另見 `./calendar-views.spec.md`「議程」事件列)(`../../patterns/element-anatomy/truncated-text.spec.md`)【EVENT-OPEN(定)】。時間換別的地方拿得到:讀屏名稱照舊寫時間,點開看得到時間。放不放得下怎麼看:週 / 日的事件方塊標題在前,看那一行放不放得下(`./calendar-views.spec.md`「事件方塊」);月格與週 / 日的全天列時間在前,看寬度(`calendarFitsTime`)—— **欄寬 ≤ 134**(`calendar-geometry.ts` `CALENDAR_TITLE_ONLY_COLUMN_MAX_PX`)時,有時段列只留色條 + 標題;跨日的長條看自己那一段的寬(欄寬 × 橫跨幾欄,同一個 134):滿 24 小時的有時段長條,第一段夠寬就照寫開始時間;欄寬 ≤ 60 時一律不寫。
  - **為什麼是 134**:時間與標題並排時,標題連兩個中文字都放不下的最寬欄寬。一列可放字的寬 = 欄寬 − 25(格線 1 + 格子左右內距 8 + 色條與間隔 8 + 右內距 8);最長的時間字「上午10:00」連間隔約 68,加兩個字 28 與省略號約 14 = 約 110,所以欄寬 135 起才放得下。不提早拿掉的話,欄寬 61 到約 119 只看得到時間、看不到是什麼事件。時間寫法較短時(例:24 小時制「10:00」、英文)不另算,照 134。
  - **時間字比「上午10:00」長時**(語言或字型;「上午10:00」加刪節號照上面算的 78 起算):長多少,134 就加多少,所以寫了時間時標題一樣看得到兩個字(BL-1061,`calendar-geometry.ts` `calendarTitleOnlyMaxPx`)【AI 推導】。寬度由瀏覽器照當下的語言、時制與字型量,只加不減;繁中、英文、日文、德文在一般系統字型下門檻不變。
- 世界級同類(只縮內容;放不下時先留標題的四家,2026-12-24 查各家發布的程式):FullCalendar 7.2.0 欄寬 ≤ 60px 為 micro,拿掉時間、只顯示「+N」、星期縮成一個字(<https://github.com/fullcalendar/fullcalendar/blob/v7.2.0/packages/preact/src/daygrid/components/DayGridLayoutNormal.tsx#L78>、<https://github.com/fullcalendar/fullcalendar/blob/v7.2.0/packages/preact/src/daygrid/components/DayGridRow.tsx#L541>);Syncfusion 36.1.30 月檢視在手機、平板模式把時間藏起來、只留標題(<https://unpkg.com/@syncfusion/ej2-schedule@36.1.30/src/schedule/event-renderer/month.js> 第 541–547 行);React Big Calendar 1.20.0 與 Mantine Schedule 9.9.1 的月檢視預設就只放標題(<https://github.com/jquense/react-big-calendar/blob/v1.20.0/src/EventCell.js#L42-L59>、<https://github.com/mantinedev/mantine/blob/9.9.1/packages/@mantine/schedule/src/components/ScheduleEvent/ScheduleEvent.tsx#L215>);MUI X 窄寬主要縮字級、月格仍放事件(<https://github.com/mui/mui-x/blob/master/docs/data/scheduler/event-calendar/responsiveness/responsiveness.md>)。

## 選取與拖拉【Q14(定)】

第一段不做任何選取或拖拉;第二段做拖選多天新增(拖選中的樣子與放開後的回呼見 `./calendar-views.spec.md`「選取與拖拉」,實作排第二批);拖曳移動 / 拉長之後再議。第二段實作提醒:單擊空白新增與拖選共存,點擊或拖曳一律看「放開點離按下點的距離」(AGENTS.md 失敗記憶索引)。世界級:Apple 月檢視從開始日拖到結束日建多日事件(<https://support.apple.com/guide/calendar/icl1018/mac>)、React Big Calendar `selectable`(<https://github.com/jquense/react-big-calendar/blob/master/src/Calendar.js>)。

## 禁止事項

- ❌ 不用 `<DayPicker>` 為底層;不把月格寫成 `<table>`(長條與第二段的時間軸需要 grid 自由佈局)
- ❌ 不把事件資料存在元件內部 state —— 事件是 consumer 責任;詳情改動經 `onEventChange` 交回
- ❌ 不自動打開「新事件」表單;不拿回呼有沒有傳決定畫不畫「新事件」(M23(f);不畫只看明示的 `hideCreate`)
- ❌ 點「+N」、事件列(含唯讀)、長條不得變成「在這天新增」—— 由格子略過,不擋冒泡(見「命中區」)【Q6(定)】
- ❌ 不手刻浮層標題列 —— 清單與詳情浮層一律消費 `PopoverHeader`(M23;閘 `scripts/gates/browser/calendar-month-invariant.mjs`:清單找不到 `[data-slot="surface-header"]` = 儀器失效、詳情量不到標題列 = DT-head 紅;見「「+N」清單浮層」外殼)
- ❌ 格內不寫死尺寸(`p-1.5` / `gap-0.5` / `min-h-28` 這類)—— 一律從「間距」表的 token / 元件規格推【SPACING(定)】
- ❌ 不重造 date math —— 一律 `date-fns`;唯一例外是每 render 分桶事件的 hot path 可用原生 timestamp 迭代(限縮在 memo 內),逐日仍用日曆日不用固定毫秒;週起始日不讀 `date-fns` 語系物件【WS(定)】

## Anatomy N/A rationale

- **無 `SizeMatrix`**:Calendar 沒有 size 檔位;密度只經 token(`--layout-space-*`、`--tag-height-md`、`--field-height-sm`(工具列控件))影響,不為未實作視覺保留空 `size` prop。

## 相關

`./calendar-views.spec.md`(週 / 日 / 年 / 議程)、`../DatePicker/date-picker.spec.md`(選日期的 form control)、`../DateGrid/date-grid.spec.md`(DatePicker 內部日曆格)、`../Popover/popover.spec.md`(清單與詳情浮層的外殼、展開型例外、浮層疊浮層)、`../InlineEdit/inline-edit.spec.md`(詳情就地編輯)、`../Tag/tag.spec.md`(事件列尺寸)、`../../patterns/overlay-surface/overlay-surface.spec.md`(浮層標題列 / 內文 / 點外面關閉)、`../../patterns/header-canonical/header-canonical.spec.md`(工具列)、`../../patterns/action-bar/action-bar.spec.md`(工具列分組與排序)、`../../patterns/element-anatomy/element-anatomy.spec.md`(Page-composite 分類)。 本檔搬出的經過、量測與當時的原話 → `governance/archive/2026-12-23-spec-moved/calendar.md`。

## A11y 預設

**ARIA / Pattern**【本段各條 AI 推導,除非另標】:對齊 [W3C ARIA Authoring Practices Guide](https://www.w3.org/WAI/ARIA/apg/patterns/) 的 Grid Pattern。

- 工具列的月份導覽用 `<nav aria-label>`(預設「行事曆月份導覽」,`navAriaLabel` 可換)。
- 工具列容器 `role="toolbar"`、名稱 `labels.toolbar`(預設「行事曆工具列」;2026-12-19 BL-633,鍵盤見下方「工具列是格陣外的一站」)。
- 月格陣 `role="grid"`;**星期列是格陣的第一個 `role="row"`**,每格 `role="columnheader"`、名稱用完整星期名;週數欄打開時,欄頭(星期列第一格 `columnheader`,字 = `labels.weekNumberHeader`,預設「週」)與每週的週數格(該列第一格 `rowheader`,看得見的是數字,名稱 = `labels.weekNumber`,預設「第 27 週」)在沒開週檢視時不是操作目標:沒有 `tabindex`、不進格陣的停靠點【AI 推導】;開了週檢視(`views` 含 `week`、沒停用),週數格裡的週數是按鈕(名稱 = `labels.goToWeek`,預設「第 27 週，切到週檢視」),是格陣的一站(下方按鍵表「週數鈕」列)。
- 每格 `role="gridcell"`(非互動容器)【維持 U4】。日期停靠點的名稱 = 完整日期(`Intl` `dateStyle: 'full'`,zh-TW「2026年7月15日 星期三」)+ 筆數;**今天**加 `aria-current="date"`、名稱前加「今天，」(DS 的 DateGrid 已這樣做;MUI X 今天也是 `aria-current=date`,<https://github.com/mui/mui-x/blob/master/docs/data/scheduler/accessibility/accessibility.md>)。1 號顯示「7月1日」不影響名稱。
- 事件列 / 長條 `role="button"`,名稱「{標題}，{開始時間 或 起訖日期}{，全天}」:有時段(未滿 24 小時)= 開始時間(與畫面上同一個格式,依 `locale` / `eventTimeFormat`),例「設計審查，上午10:00」;長條(全天,或有時段且滿 24 小時)= 起訖日期(`Intl` `{ month: 'long', day: 'numeric' }`,結束日 = 畫出來的最後一天,一天只寫一個日期),例「Alex 休假，7月20日 – 7月22日，全天」「公司創立紀念日，7月3日，全天」;窄寬拿掉畫面上的時間時名稱照舊;字串由 `labels.event(title, when, allDay)` 組(可覆寫);`renderEventTile` 的外層同一個格式,標題那一段換成方塊上看得到的字,例「P1 OPS-142 資料庫遷移，7月7日，全天」;方塊沒寫出完整標題時後面補上標題(比的時候不看大小寫與空白),只有圖就只念標題(看得到的字要在名稱裡,WCAG 2.5.3,<https://www.w3.org/WAI/WCAG22/Understanding/label-in-name.html>)【AI 推導】。唯讀的事件一樣是按鈕、同一種名稱。`readOnlyDates` 時焦點在格子上,讀屏要念到日期、今天、筆數**與每個事件標題**(格子的 `aria-label` 不得蓋掉格內文字)。Outlook 的讀屏也是標題後接時間、日期(<https://support.microsoft.com/en-US/accessibility/outlook/basic-tasks-using-a-screen-reader-with-the-calendar-in-outlook>)。
- 「+N」原生 `<button>`,名稱「{日期}，還有 {N} 個事件」(`labels` 可換);`aria-haspopup="dialog"`、`aria-expanded`。Google Calendar 的「N more」是 `role=button`、名稱「N more events」(<https://calendar.google.com/calendar/embed?src=j7gov1cmnqr9tvg14k621j7t5c%40group.calendar.google.com&src=3haig2m9msslkpf2tn1h56nn9g%40group.calendar.google.com&src=en.usa%23holiday%40group.v.calendar.google.com&mode=MONTH&dates=20261201%2F20261228&ctz=UTC&hl=en>),讀屏使用者到 More 按鈕按 Enter / Space 看被藏的事件(<https://support.google.com/calendar/answer/6101541?hl=en>)。
- 載入中格陣 `aria-busy="true"`,骨架 `aria-hidden`;日期停靠點名稱不念筆數(見「狀態與邊界案例」)。
- **字串可覆寫**:`labels` 收讀屏字串與檢視名稱(格陣、日期、事件、+N、清單 / 詳情的關閉、週數欄欄頭與週數、檢視切換與各檢視的 ‹ ›),預設繁中、逐鍵可覆寫,元件裡不寫死 `aria-label`。已有個別參數的字串不收進 `labels`、照用那些參數 —— 第一段月檢視的 ‹ › 用 `prevAriaLabel` / `nextAriaLabel`,另有 `navAriaLabel` / `todayLabel` / `createLabel` / `moreLabel`(決策總帳 2026-11-25 AI 判定「labels 不收已有個別參數的字串」)。**也讀 I18nProvider**(2026-11-29,下游回報;照 `../../lib/i18n/README.md`「Fallback chain」):參數 → I18nProvider componentKey `calendar` → DS 預設;`labels` 的字串鍵用同名鍵(`calendar.todayPrefix`…),函式鍵(帶參數的句子)同一條路(同檔「帶參數的句子 = 函式」);五個個別參數的鍵 = `previous` / `next` / `navigation` / `today` / `create`(同 Pagination / Breadcrumb 的鍵名)。預設字不變。

**Keyboard(月檢視)**【維持 U7】([來源](https://github.com/w3c/aria-practices/blob/0f765e4dc33e966026114ac12a8380db1de3b787/content/patterns/grid/grid-pattern.html#L205-L221)):整個月格陣是**一個 Tab 停靠點**(roving tabindex)—— APG 原文:"Since only one element in the entire grid is included in the tab sequence, grouping with a grid can dramatically reduce the number of tab stops on a page."。真焦點是**日期數字 `<button>`**(格裡唯一不需方向鍵的控件):"A cell contains one widget whose operation does not require arrow keys and grid navigation keys set focus on that widget."。`readOnlyDates` 時焦點改放格子本身:"A cell contains text or a single graphic and grid navigation keys set focus on the cell."(跨元件規則 `../../../ds-canonical/references/keyboard-model-canonical.md`「本 DS 的兩個消費者」)。

| 按鍵 | 行為 | 一手出處 |
|---|---|---|
| `Tab` / `Shift+Tab` | 進 / 出整個格陣,只停一次;停在今天(今天不在本月則停在 1 號)。`hideWeekends` 時【AI 推導】:今天被藏 → 同一週下一個看得見的日子,這一週後面沒有就前一個;1 號被藏 → 1 號之後第一個看得見的日子;「今天」鈕搬停靠點同一條 | APG Date Picker Dialog:"only one button in the calendar grid is in the Tab sequence"([來源](https://github.com/w3c/aria-practices/blob/0f765e4dc33e966026114ac12a8380db1de3b787/content/patterns/dialog-modal/examples/datepicker-dialog.html#L249)) |
| `←` / `→`、`↑` / `↓` | 前 / 後一天;上 / 下一週同一天。`hideWeekends` 時落點被藏就往移動方向找最近一個看得見的日子(週五按 `→` 到下週一)【AI 推導】 | 同上 Keyboard Support 表 |
| `Home` / `End` | 該週第一天 / 最後一天(依週起始日);`hideWeekends` 時 = 該列第一個 / 最後一個看得見的日子【AI 推導】 | 同上 |
| `PageUp` / `PageDown`、`Shift+PageUp` / `Shift+PageDown` | 上 / 下一個月(去年 / 明年同月)同一日號,不存在則落當月最後一天;`hideWeekends` 時落點被藏就往同方向找,找到的那天跑出目標月就改往反方向(停在目標月裡)【AI 推導】 | 同上 |
| `Enter` / `Space` | 日期格可點:在這一天新增(`onDateClick`);`readOnlyDates`:`Enter` = 進格、`Space` 無動作 | 鍵位同 APG 日期選擇器,動作是新增;唯讀依 `keyboard-model-canonical.md`「進格用什麼鍵」 |
| `F2` | **進格**:焦點移到本格第一個 widget | APG Grid:"F2: ... If the cell contains one or more widgets, places focus on the first widget." |
| 週數鈕(週數欄 + 開了週檢視) | 週數欄是格陣最左一欄:一週第一個看得見的日子按 `←` 到這一週的週數鈕,`Enter` / `Space` = 切到那一週的週檢視,`Home` / `End` 只落在日子上(週數鈕上按 = 這一週第一個 / 最後一個看得見的日子)【WEEKNUM-KB(定)】。週數鈕上 `→` = 這一週第一個看得見的日子、`↑` / `↓` = 上 / 下一週的週數鈕、`PageUp` / `PageDown` = 上 / 下個月同一個位置那一週、`←` 不動;停靠點落在週數鈕上時它就是格陣唯一的 Tab 停靠點【AI 推導,同日子的按鍵】 | APG Grid:"Left Arrow: Moves focus one cell to the left. If focus is on the left-most cell in the row, focus does not move."([來源](https://github.com/w3c/aria-practices/blob/0f765e4dc33e966026114ac12a8380db1de3b787/content/patterns/grid/grid-pattern.html#L92-L93)) |

- **格內**(焦點在格內 widget 時 grid navigation 停用,[來源](https://github.com/w3c/aria-practices/blob/0f765e4dc33e966026114ac12a8380db1de3b787/content/patterns/grid/grid-pattern.html#L341-L346))【維持 U7;本段為「+N」與跨日長條補的順序、從每一天進格、`Esc` 回進格那一天是 AI 推導】:widget 的順序 = 畫面由上而下 —— 這一天的事件列 / 長條(依車道)→「+N」。`↓` / `→` 下一個、`↑` / `←` 上一個(到底不繞回);`Escape` / `F2` 出格,回到**進格那一天**的日期停靠點(從第 X 天走到長條再按 Esc,回第 X 天,不是長條起點那一天);事件列 `Enter` / `Space` 開詳情(或 `onEventClick`);「+N」`Enter` / `Space` 開清單。跨日長條從它涵蓋的**每一天**進格都走得到,焦點框畫在整段上。格內模式是焦點所在控件自己的一層(帶 `data-escape-layer`):月曆放在 Dialog 裡,第一下 `Escape` 只出格(`keyboard-model-canonical.md`「焦點所在的控件自己那一層也算一層」)。
  - **為什麼進格用 `F2` 不用 `Enter`**:`Enter` 被「在這天新增」佔走;跨元件規則「`F2` 恆為進格;`Enter` 在該格的主要動作沒有佔走它時也是進格」(`keyboard-model-canonical.md`「進格用什麼鍵」)。**跨月的界線是格陣邊界**:非當月的格是有事件、可點的真格,方向鍵走到那裡月份不動,只有走出整個格陣才換月。
  - **刻意不實作**([來源](https://github.com/w3c/aria-practices/blob/0f765e4dc33e966026114ac12a8380db1de3b787/content/patterns/grid/grid-pattern.html#L219-L220)):`Control+Home` / `Control+End`(月格的第一 / 最後一格是溢出日)、`Shift+方向鍵` 切月切年(APG 定義為延伸選取,跨月由 PageUp / PageDown 承接)、選取鍵(第一段沒有選取模型)、型別前導搜尋(APG 月曆範例沒有)。
- **工具列是格陣外的一站**(跨元件規則 `keyboard-model-canonical.md`「工具列:整條一站 + ← →」,user 原話在該節):整條工具列一個 Tab 停靠點(上次停的那一顆,沒停過 = 第一顆),`←` `→` / `Home` / `End` 在 今天 / ‹ / › / 檢視切換的每一項 / 新事件 之間移動、到頭停住;檢視切換的分段上 `↑` `↓` 在分段裡繞(W3C APG 工具列範例的 radio group)。
- **浮層的鍵盤**見「「+N」清單浮層」與「事件詳情浮層」的 Esc / 焦點條。
- **`renderEventTile` 的分界**【TILE-BOUNDARY(定)】:外層(位置、寬、命中、按鈕角色、鍵盤、焦點框)由本元件擁有;方塊裡的**內容由產品畫,DS 不提供自訂方塊的版型或零件**(沒有「工單方塊」「任務方塊」這類現成排法),產品用既有的文字樣式與元件(例:`Tag`)自己排。展示「自訂事件方塊:工單編號與優先度」只示範內容放在哪,不是一個版型。
- **`renderEventTile` 的鍵盤責任歸屬**:自訂方塊的外層 wrapper 由本元件統一 own `role="button"`、`tabIndex={-1}`、`data-calendar-tile`、焦點框與 Enter/Space activation —— 自訂視覺不會把鍵盤責任推給 consumer。回傳內容必為 presentational(不可再巢狀 button / link),而且必須放得進一列的高度(車道等距)【AI 推導】;第二個參數 `segment` 帶這一段的延續資訊【AI 推導】。
- **`renderEventTile` 的滑過責任歸屬**:外層 wrapper 只 own 鍵盤與命中、不畫滑過(它不知道自訂內容的靜止底);滑過由 consumer 在回傳內容上畫,規則與內建事件列同一份;滑過值 = 自己靜止底的配對(`color.spec.md`「Hover 換色配對總則」);亮起來的形狀 = 命中區,回傳內容要鋪滿 wrapper(`hit-area-canonical.md`「一-4 細則」);宿主格本身不上滑過底(「Cell 規則」滑過條【CELL-HOVER(定)】)。
- **Focus**:鍵盤聚焦時(`focus-visible`)畫外描邊,幾何見 `focus-canonical.md`「框怎麼畫」;日期數字鈕走全域 `:focus-visible`;格陣裡的事件列、長條、「+N」、自訂外層往外,「+N」清單浮層裡的列往內(見「焦點框」);`readOnlyDates` 的格子往內。
- **握著焦點的那一格不見了,焦點不掉出格子區**(BL-1354;`calendar-focus-keep.ts`)【AI 推導】:產品從外面換月 / 換週 / 換日 / 換檢視、換成載入中、把事件拿掉,或格子變矮變高(事件收進「+N」、「+N」不見)——
  - 焦點在日期 / 週數 → 新畫面的停靠點(上次那天還畫得出來就是它 → 今天 → 第一天),同 DateGrid(`../DateGrid/date-grid.spec.md`「顯示的月份被換掉時,焦點不掉出月曆」)。
  - 焦點在事件或「+N」→ 同一筆還畫著就是它 → 進格那一天 → 停靠點(同「事件詳情浮層」點外面那條)。「+N」清單、詳情,或產品從格子打開的對話框開著時換月,關掉之後也落在停靠點。週 / 日 / 議程見 `./calendar-views.spec.md`「鍵盤」「議程」。
  - 不搶:焦點在格子區外面(含「今天」、‹ ›)、或已經離開。使用者自己按方向鍵、`PageUp` / `PageDown` 照上表。不捲動頁面。
  - 別家:React Aria 停靠日換了就聚焦它([來源](https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria/src/calendar/useCalendarCell.ts#L322-L338))、react-day-picker([來源](https://github.com/gpbl/react-day-picker/blob/v10.0.3/packages/react-day-picker/src/useFocus.ts))、MUI X([來源](https://github.com/mui/mui-x/blob/v9.14.0/packages/x-date-pickers/src/DateCalendar/DayCalendar.tsx#L257-L324))。
- **驗證**:Storybook a11y addon 0 critical violation。對比:文字 4.5:1 / UI 3:1,已知例外兩條 ——(1)淺色主題類別淡底上 step-7 的字有 5 個色相不到 4.5【維持 U10】(2026-11-27 axe 實測:green 3.70 / yellow 2.45 / orange 3.82 / amber 3.10 / lime 2.78,與 `../../tokens/color/color.spec.md` 記的 2.46–3.82 是同一組,2.45 / 2.46 是工具捨入差);(2)淺色主題非當月日期的淡字 `fg-muted`(#8c8c8c)在白底上 3.36(同一次 axe 實測)【維持 U11】(見「Cell 規則」非當月格)。

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `calendar-decision-ledger.spec.md`
- `calendar-parts.spec.md`
- `date-picker.spec.md`
- `header-canonical.spec.md`
- `layoutSpace.spec.md`
