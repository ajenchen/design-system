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

Calendar 是**看事件的頁面 canvas**:在一段日期範圍裡瀏覽、定位、新增事件,並在詳情浮層裡就地修改。本規格一次定**月 / 週 / 日 / 議程**四種檢視,實作分兩段 —— 第一段重做月檢視並發一版,第二段做週 / 日 / 議程【C5】。週 / 日 / 議程的規格住 `./calendar-views.spec.md`(2026-11-28 user 定案後寫成,原話見 `./calendar-decision-ledger.spec.md`;本檔只寫四種共用的與月檢視)。

**實作狀態**:第一段(月檢視)已在 0.1.0-beta.151 實作,相對改寫前程式的破壞性、新增與畫面變更逐條登記在變更帳本 `../../../ds-changes.json` 的 `Calendar.*` / `CalendarEvent.*` / `CalendarEventSegment` / `CalendarLabels*` / `CAT_*` 條目(登記規則 `../../../ds-canonical/references/props-naming.md`「相容政策」);週 / 日 / 議程第一批在 0.1.0-beta.154(範圍與第二批見 `./calendar-views.spec.md`「實作狀態」)。

**Layout Family**:**非 4-Family,屬 page-composite**(`../../patterns/element-anatomy/element-anatomy.spec.md`「Page-composite」段)。多區塊:工具列 / 格陣 / 事件列 / 「+N」清單浮層 / 事件詳情浮層,各自 own 自己的 anatomy。

**實作基礎**:自建 composite,不用 DayPicker —— DayPicker 是「選日期」的 form control primitive(`../DateGrid/date-grid.spec.md`),本元件是「看事件」的頁面版面,語意不同。消費的 DS primitive:工具列 `Button`(第二段加 `SegmentedControl`;2026-11-27 前外包 `ChromeHeader`,見「工具列」);清單與詳情浮層 `PopoverContent` / `PopoverHeader` / `PopoverTitle` / `PopoverBody`;詳情欄位 `Field` + `InlineEdit` + `Switch` + `DatePicker.Range` + `Select`;載入 `Skeleton`;格陣捲動 `ScrollArea`;事件列盒高讀 Tag 的 `--tag-height-md`;類別色讀 `../../tokens/categorical-color.ts`。日期運算用 `date-fns`(不自造 date math);語系、星期名與時間格式用 `Intl`。

| 元件 | 定位 | 互動模型 |
|------|------|---------|
| `<DatePicker>` | **選日期**的 form control | 點 trigger → 浮層日曆 → 選一個 → 回填欄位 |
| `<DateGrid>` | DatePicker 內部的日曆格 primitive(不直接面向 consumer) | — |
| **`<Calendar>`** | **看事件**的頁面 canvas | 在檢視裡瀏覽事件、點空白新增、點事件看詳情與就地改 |

**世界級對照從哪來**:設計系統沒有事件月曆可對照 —— Atlassian 的 calendar 只選日期(<https://registry.npmjs.org/@atlaskit/calendar/latest>)、Material 3 查到的是日期選擇器(<https://github.com/material-components/material-components-android/blob/master/docs/components/DatePicker.md>)、Fluent 2 沒有事件月曆(<https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-calendar-compat/library/README.md>)、Carbon 沒有(<https://carbondesignsystem.com/components/date-picker/usage/>)、Polaris 沒有(<https://shopify.dev/docs/api/app-home/polaris-web-components/forms/datepicker>)、Primer 連日期選擇器都沒有(<https://github.com/primer/react>)。

所以各段的對照來自事件月曆產品與事件月曆元件庫,逐項附一手來源,只引 2026-11-24 研究裡驗證成立的部分;DS 既有規範優先於外部(M23)。

---

## 四種檢視【C5】

| 檢視 | 拿來做什麼【AI 推導】 | 段 |
|---|---|---|
| 月 | 看整月分布、找某一天與空檔;每格只放摘要(開始時間 + 標題),細節在詳情浮層 | 第一段 |
| 週 | 一週的時段安排與衝突:縱向時間軸,全天 / 跨日事件在頂部一列 | 第二段 |
| 日 | 單日的時段細節(只有一欄的週檢視) | 第二段 |
| 議程 | 依時間順序列出事件,讀得到完整標題;線性閱讀 | 第二段 |

四種都有的世界級:Google Calendar 有日 / 週 / 月 / Schedule 等檢視、右上角切換(<https://support.google.com/calendar/answer/37189?hl=en&co=GENIE.Platform%3DDesktop>);new Outlook 有 Day / Work Week / Week / Month(<https://support.microsoft.com/en-us/office/change-how-you-view-your-outlook-calendar-a4e0dfd2-89a1-4770-9197-a3e786f4cd8f>);Apple 行事曆有日 / 週 / 月 / 年(<https://support.apple.com/en-au/guide/calendar/ical002/27.0/mac/27>);MUI X Scheduler 有 day / week / month / agenda,agenda 預設 12 天(<https://mui.com/x/react-scheduler/event-calendar/views/>);React Big Calendar 預設 month / week / day / agenda(<https://github.com/jquense/react-big-calendar/blob/master/src/Calendar.js>)。

- **第一段不開 `view` 參數**【AI 推導】:只有一個值的參數沒有用;第二段加上是新增、不破壞(未實作的能力不預佔 API)。
- **第二段 API**【AI 推導】:`view` / `defaultView` / `onViewChange` / `views`(與 MUI X 同名,<https://mui.com/x/react-scheduler/event-calendar/views/>)、`scrollTime`、`agendaDayCount`、`onDateClick` 第二個參數 `{ allDay }` —— 住 `./calendar-views.spec.md`「API」;`views` 預設只有月,不傳就跟第一段一樣。
- **不在四種裡**:年檢視、自訂天數、資源檢視、手機版面(手機版面見「窄寬度」【Q8(定)】)。

## 何時用

| 情境 | 範例 |
|------|------|
| 團隊會議 / 行程總覽 | 團隊行事曆:這個月有哪些會議、誰請假 |
| 內容發佈排程 | 社群 / 部落格的發文月曆 |
| 專案 milestone | sprint 截止日、上線日、程式碼凍結 |
| 唯讀的參考月曆 | 公司假日行事曆(日期格與事件都唯讀,新增仍走右上角「新事件」) |

**放在哪裡**(2026-11-27 定):月檢視是主區的主角(預設佔滿主區);側欄 / 窄容器不放月檢視 —— 只要選日期用 `<DatePicker>`、要逐筆看用 `<DataTable>`(見下方「何時不用」;議程檢視見 `./calendar-views.spec.md`「議程」)。不寫「佔畫面幾成」這種數字(沒有出處)。展示「填滿主畫面」「窄視窗(分割畫面)」都是住在 AppShell 主區的行事曆頁。出處(交接資料夾 `notes/decisions/decide152-answers.md`「2026-11-27 晚」,逐字):user 問(問句)「再者是這類型的行事曆通常也不會放進這麼小的容器裡面，感覺根本看不到事件，我隨便猜的感覺至少都要佔據畫面的一半以上才能看得出有什麼資訊吧？所以其實這個行事曆非常多數的情況根本不會放在側邊欄內？反而佔滿整個畫面的情況更多？」;AI 提議這一句後,user(條件式)「你確定有查證過且符合我們ds一致的設計語言且不違背世界級的設計就照你建議」—— 條件由 AI 查證(下列兩家原頁逐字;DS 一致:指向既有「何時不用」,不另立規則)【條件成立 → 定】。世界級:Ant Design Calendar 的 `fullscreen`「Whether to display in full-screen」預設 `true`,放進窄處的是另一則 Card 範例「Nested inside a container element for rendering in limited space.」(<https://ant.design/components/calendar>);Appian「Use the month view when users need to see the overall distribution of events and navigate across a longer time range.」、「The month view supports a detail panel alongside the calendar grid」(<https://docs.appian.com/suite/help/26.10/sail/calendar.html>)。行事曆頁側欄要放導覽用的小月曆,用 `CalendarDateNavigator`(`./calendar-parts.spec.md`「導覽小月曆」),不是縮小的月檢視。

## 何時不用

| 場景 | 改用 | 原因 |
|------|------|------|
| 表單裡「選一個日期」 | `<DatePicker>` | Calendar 是檢視 canvas,不是 form control |
| 表單裡「選一個日期範圍」 | `<DatePicker.Range>` | 同上 |
| 事件要依欄位排序、篩選、批次處理 | `<DataTable>` | 列表是線性瀏覽;Calendar 是依日期的空間瀏覽 |

## 常見誤解

| 誤解 | 正解 |
|------|------|
| 「Calendar 是 DatePicker 的內部格子」 | 那是 `DateGrid`;本元件是頁面上看事件的 canvas |
| 「點『+N』就是在這天新增」 | 點「+N」打開當天完整清單,不會新增 —— 格子略過落在事件列與「+N」上的點擊(不擋冒泡,見「命中區」)【Q6(定)】 |
| 「今天要跟日期選擇器一樣用數字下方短線」 | 行事曆的今天用實心底【C8(定)】;同一家的選擇器與事件月曆今天長得不同是常態(見「Cell 規則」) |
| 「多日事件每一天各畫一條」 | 畫成橫跨多格的長條、換週切段【C1】 |
| 「整月沒事件要放 `<Empty>`」 | 月檢視空白就是常態,不提示【Q11(定)】 |
| 「傳了 `view="week"` 就會出現檢視切換」 | 切換看 `views` 有幾種;`views` 預設只有月(見 `./calendar-views.spec.md`「API」) |

---

## API(第一段)

```tsx
<Calendar
  referenceDate={Date}                    // 目前顯示的那個月;defaultReferenceDate / onReferenceDateChange 同慣例
  today={Date}                            // 今天標示 / 「今天」鈕 / 預設月份的同一個時間來源(可釘 SSR / 測試)
  events={CalendarEvent[]}
  onDateClick={(date, { allDay }) => …}   // 日期格:二擇一 —— 可點(在這天新增;月格 allDay 恆 true,時間格見 calendar-views.spec.md)
  readOnlyDates                           //   或唯讀
  eventDetail={{ onEventChange, isEditable?, actions?, fields?, renderExtra?, categories? }}  // 事件方塊:三擇一 —— 內建詳情浮層(fields = 依事件挑內建欄位,見「事件詳情浮層」挑欄位)
  onEventClick={(event, { anchor }) => …} //   或產品自己開(anchor = 被點的那一列 / 那一段);再加 shouldOpenDetail={(event) => boolean} = 兩者並用、依事件分流
  readOnlyEvents                          //   或整個月曆的事件唯讀
  onCreateEvent={() => …}                 // 右上角「新事件」;二擇一 —— 或 hideCreate(新增入口由頁面提供,工具列不畫)【維持 U1】
  renderEventTile={(event, segment) => ReactNode}
  loading                                 // 格內骨架【Q11(定)】
  hideWeekends                            // 隱藏週末,預設關【Q10(定)】
  showWeekNumbers                         // 左側週數欄,預設關【Q10(定)、Q10b(定)】
  flush                                   // 貼邊與外框合成一個設定,預設關 = 不貼邊、一定有框;開 = 格子區貼齊容器左右下、不畫框、工具列自帶左右 loose(見「外殼」)【FRAME-FLUSH(定)】
  moreListMaxHeight={number | string}     // 「+N」清單浮層的高度上限,只能往更矮調【C9】
  locale="zh-TW"                          // 預設 zh-TW【Q9(定)】
  weekStartsOn={0 | 1 | 2 | 3 | 4 | 5 | 6} // 沒傳 = 從語系推【WS(定)】
  eventTimeFormat={Intl.DateTimeFormatOptions}  // 事件開始時間的格式,預設 { hour: 'numeric', minute: '2-digit' }(見「資料語意」時間顯示);日期段另用 eventDateFormat={{ formatOptions?, locale?, format? }}(= DatePicker 的 DateFormatOptions,見「事件詳情浮層」日期段格式)
  titleAs="h2"                            // 工具列標題層級 h1–h3
  labels={Partial<CalendarLabels>}        // 讀屏字串與檢視名稱,預設繁中、逐鍵可覆寫
  prevAriaLabel / nextAriaLabel / navAriaLabel / todayLabel / createLabel  // 既有 i18n 參數;沒傳時讀 I18nProvider `calendar.previous` / `next` / `navigation` / `today` / `create`(見「A11y 預設」字串可覆寫)
  moreLabel={(count) => string}           // 計數列文字,預設 `+N`【C6】
  className
/>
```

- `eventDetail.onEventChange(event, patch)` 必填(M23(f):沒有內建 fallback 的回呼必填);`patch` 只帶這一次改到的欄位(`title` / `start` / `end` / `allDay` / `location` / `description` / `categoryId` + `color`),時間一律是本地牆上時間字串(全天的 `end` 照舊不含);`event` = 當下 `events` 裡最新的那一筆。`isEditable(event)` 預設全部可編,`false` = 詳情照開、每一欄只能看 —— 用在看得到、但沒有權限改的那一筆:共享行事曆只有檢視權限(Google 日曆「See event details」權限,<https://support.google.com/calendar/answer/37082?hl=en>;Outlook「Can view all details」,<https://support.microsoft.com/en-us/office/share-your-calendar-in-outlook-on-the-web-7ecef8ae-139c-40d9-bae2-a23977ee58d5>)、只是受邀者且主辦人沒開放修改(Google Calendar API `guestsCanModify`「The default is False.」,<https://developers.google.com/workspace/calendar/api/v3/reference/events>)、從外部行事曆同步進來、本產品寫不回去【AI 推導】【`isEditable` 本身是 AI 推導:6c21636b(2026-11-24)寫進規格,2026-11-24 決策總帳沒有 user 原話;2026-11-26 決策卡 user 留言(問句)「這個詳情不是 就地編輯嗎？為何還會有分只能看的時候？」,看過 AI 說明(保留,即 DS 就地編輯既有的權限鎖 `../InlineEdit/inline-edit.spec.md:54`、`:142`)後點選「了解,照這樣做」】;**誰決定**:產品 —— 誰對哪一筆有權限、事件從哪裡來,只有產品的資料知道,Calendar 不猜,每次開詳情問一次 `isEditable(event)`(常見寫法:看事件記在 `metadata` 裡的來源行事曆或權限);只能看的那一筆,標題列操作位 `actions(event)` 也由產品依同一個判斷決定給什麼(例:沒有權限就不給「刪除」),一個操作都不給時回 `null`(回空的 Fragment 也算有內容,× 前面會多一條孤立的分隔線)【AI 推導 2026-11-26,R9】;範例 `calendar.stories.tsx`「團隊行事曆:共享進來的事件只能看」;`actions(event)` 放標題列操作位;`renderExtra(event)` 放標準欄位下方的額外欄位(同一個 FieldGroup 裡);`categories` = 類別清單 `{ id, name, color }[]`,沒傳就沒有「類別」欄【COLORFIELD(定)】。型別 `CalendarEventDetail` / `CalendarEventPatch` / `CalendarCategory` 從根出口匯出。
- **顯示用時區 `timeZone` 第二段再定,第一段不開**【AI 推導;決策總帳 2026-11-25 AI 判定(工程,照「四種檢視」的「未實作的能力不預佔 API」)】:只讓時間字跟著另一個時區、格子與「今天」照瀏覽器時區分,兩者會互相矛盾 —— 23:30+08:00 的事件在 `Asia/Tokyo` 顯示「上午12:30」,卻畫在 7/15 那格;要做就得讓格子、「今天」與時間字一起換時區(`@date-fns/tz` 要加成直接依賴,目前只是 react-day-picker 帶進來的),屬於第二段的範圍。第一段的格子、「今天」與時間字一律用瀏覽器時區(見「資料語意」時區那條)。
- 新增的名字【AI 推導】:`moreListMaxHeight` 照 `../../../ds-canonical/references/props-naming.md`「尺寸參數」的「子部位」與「上下限 `max*`」兩列推得;詳情這一批的名字過 AGENTS.md「命名 3 重 test」(① 對齊既有 DS 詞彙 ② ≥ 2 家世界級用此詞 ③ 同字在 DS 別處有沒有別義),結果如下(三題都過才採用):

  | 名字 | ① 既有 DS 詞彙 | ② 世界級 | ③ 同字別義 |
  |---|---|---|---|
  | `eventDetail` | 沿用本元件既有的 `event*` 前綴(`onEventClick` / `readOnlyEvents` / `renderEventTile`);`detail` = `../InlineEdit/inline-edit.spec.md`「何時用」的「detail pane」 | Toast UI `eventDetailPopup`(<https://github.com/nhn/tui.calendar/blob/main/apps/calendar/src/components/popup/eventDetailPopup.tsx>);Syncfusion Schedule `getEventDetails`(<https://ej2.syncfusion.com/react/documentation/api/schedule#geteventdetails>) | 無(DS 原始碼沒有別的 `eventDetail`) |
  | `onEventChange` / `CalendarEventPatch` | DS 回呼 = `on` + 名詞 + `Change`(`onOpenChange` / `onValueChange`);patch 只帶改到的欄位 | FullCalendar `eventChange`「Called after an event has been modified in some way.」(<https://fullcalendar.io/docs/eventChange>);JSON Merge Patch 的「只送改到的欄位」(RFC 7396,<https://www.rfc-editor.org/rfc/rfc7396>) | 無 |
  | `isEditable` | 與 InlineEdit `editable` 同義(能不能改);函式形加 `is` | FullCalendar `editable`「Determines whether the events on the calendar can be modified.」(<https://fullcalendar.io/docs/editable>);MUI X `isCellEditable`「define which individual cells the user can edit」(<https://mui.com/x/react-data-grid/editing/>) | 無 |
  | `CalendarCategory` / `categories` / `categoryId` | DS 沒有既有的「類別」API 型別;`*Id` 指向清單裡的一筆 = Select `value` 存 id 的同一種寫法 | Outlook `outlookCategory`(名稱 + 顏色的主清單,<https://github.com/microsoftgraph/microsoft-graph-docs-contrib/blob/main/api-reference/v1.0/resources/outlookcategory.md>);Google 行事曆 API 事件的 `colorId`「This is an ID referring to an entry in the `event` section of the colors definition」(<https://developers.google.com/workspace/calendar/api/v3/reference/events>) | 無:DS 元件沒有叫 `category` 的參數;原始碼裡的 `category` 只見於範例資料(`stories-helpers/data/product-catalog.ts` 的商品類別,同義)與治理用的元件分類表 |
  | `eventDetail.fields` / `CalendarEventDetailField` | 回傳「要哪幾個內建欄位」的清單、不傳 = 全部;值用本元件既有的欄位名(`data-calendar-detail-field`、本節「內文欄位」表的欄:`title` / `start` / `end` / `allDay` / `location` / `description` / `category`);在 `eventDetail.*` 底下、與 `isEditable` / `renderExtra` 同一種「收事件、回這一筆的設定」函式形;清單只決定有沒有、順序固定(理由見「事件詳情浮層」挑欄位)【AI 推導】 | 用 `fields` 這個字挑元件內建的欄位:Stripe Payment Element `fields`「Pass an object to specify payment `fields` you don't want to collect with the Payment Element.」(<https://docs.stripe.com/js/elements_object/create_payment_element>);Braintree Hosted Fields `fields`「A set of options for each field.」,其中 `cvv` 一列寫「omit all other fields to only collect CVV」(<https://braintree.github.io/braintree-web/current/module-braintree-web_hosted-fields.html>)(兩家 2026-12-08 讀;兩家都是逐欄給設定的物件,本元件是清單)。只顯示挑中的內建欄位這件事(兩家不叫 `fields`):DevExtreme Scheduler `editing.form.items`「Configures items within the appointment edit form.」,預先定義的項目有 `subjectGroup` / `startDateGroup` / `endDateGroup` / `descriptionGroup` 等(<https://js.devexpress.com/React/Documentation/ApiReference/UI_Components/dxScheduler/Configuration/editing/form/>);MUI X Scheduler 事件對話框「Render the built-in sections you want to keep — anything you leave out is gone」(<https://mui.com/x/react-scheduler/components/event-dialog/>,2026-12-08 讀)。這兩家的清單 / 排法同時決定順序,本元件順序固定 —— 跟它們不同,是【AI 推導】(見挑欄位) | 同字不同形:`../PeoplePicker/person-display.tsx` / `../ProfileCard/profile-card.tsx` 的 `fields` = 產品自己給的 `{ label, value }` 列;意思同樣是「這張卡顯示哪些欄位」,只是那兩個元件沒有內建欄位、只能自己給;本元件內建欄位用 `fields` 挑、自己的欄位用 `renderExtra` 放【AI 判定 ③ 不算別義,記在這裡給 review】 |
  | `labels.detail*`(十二個鍵:`detailClose` / `detailTitle` / `detailStart` / `detailEnd` / `detailAllDay` / `detailLocation` / `detailLocationPlaceholder` / `detailDescription` / `detailDescriptionPlaceholder` / `detailCategory` / `detailCategoryPlaceholder` / `detailErrorEndBeforeStart`) | 本元件 `labels` 既有寫法 = 部位前綴 + 名詞(`moreListClose`);`*Placeholder` = Field 家族既有參數名;錯誤說明 = 部位前綴 + `Error` + 情況(DS 既有 `renameErrorEmpty`、`decisionErrorSingle`) | 字串鍵不是對外概念名,② 以 DS 內既有 `labels` 寫法為準(本表第一欄) | 無:`close` / `title` 這類單字在 DS 有別的意思,所以一律帶 `detail` 前綴,不收裸字 |

### 日期格與事件方塊:可點或唯讀

日期格(點一下 = 在這天新增)與事件方塊(點一下 = 打開事件)是**兩個獨立的點擊目標**,各自在型別層擇一(discriminated union):

| 目標 | 選項 | 結果 |
|---|---|---|
| 日期格 | `onDateClick`(必填) | 整格可點、手形游標、滑過不變色【CELL-HOVER(定)】;日期數字是 `<button>`(Enter / Space → `onDateClick`) |
| 日期格 | `readOnlyDates`(不可以傳 `onDateClick`) | 整格不是點擊目標、日期數字是一般文字、游標不變(箭頭);鍵盤停靠點改為格子本身(見「A11y 預設」) |
| 事件方塊 | `eventDetail` | 點了開內建詳情浮層(見「事件詳情浮層」)。**依事件分流**(2026-11-29,下游回報需求;工程):同時傳 `eventDetail`、`shouldOpenDetail(event)` 與 `onEventClick` —— 回 true 的那一筆開內建詳情,回 false 的點了呼叫 `onEventClick`(三者一起才成立,型別層擇一;判斷不放進 `CalendarEventDetail`,用出口型別宣告的詳情設定照樣能單獨傳)。例:同一個月曆裡會議開內建詳情、任務開產品自己的任務對話框;沒有新外觀。優先順序:唯讀(`readOnlyEvents` / 單筆 `readOnly`)> `shouldOpenDetail` 沒排除 → 內建詳情 > `onEventClick`;判斷只有 `calendar-layout.ts` `calendarEventOpensDetail` 一支。**命名三重測試**【AI 推導】:① DS 詞彙 —— `open` 是 DS 浮層開關的字(`open` / `defaultOpen` / `onOpenChange`)、`Detail` = 本元件 `eventDetail`;② 世界級 —— 逐筆決定內建行為的判斷式用 `should` + 動詞:MUI X `shouldDisableDate`「Disable specific date.」(<https://mui.com/x/api/date-pickers/date-calendar/>);行事曆逐筆決定內建彈窗開不開:Syncfusion Scheduler `popupOpen` 事件「To prevent the editor or quick info popup from appearing, set the `cancel` property to `true`」(<https://help.syncfusion.com/scheduler-sdk/react/schedule/editor-template>)、DevExtreme Scheduler `onAppointmentClick` 的 `e.cancel`「If true, hides the appointment tooltip.」(<https://js.devexpress.com/React/Documentation/ApiReference/UI_Components/dxScheduler/Configuration/#onAppointmentClick>);整個月曆開關的對照 Toast UI Calendar `useDetailPopup`「Specifies whether to use the event details popup provided by default in the calendar.」(<https://github.com/nhn/tui.calendar/blob/main/docs/en/apis/options.md>);③ 同字別義 —— DS 原始碼沒有 `shouldOpen*`。不用 `available` / `availability`:行事曆領域常指有空 / 忙碌,容易讀歪 |
| 事件方塊 | `onEventClick` | 點了呼叫產品的回呼,多帶 `{ anchor }` = 被點的那一列 / 那一段【總帳更正 #4】 |
| 事件方塊 | `readOnlyEvents` | 方塊不可點、不亮、不是按鈕、沒有詳情;截斷時仍有完整標題提示 |
| 單筆事件 | `CalendarEvent.readOnly` | 同上一列,只作用在這一筆(例:假日)【AI 推導:原本唯讀只能整個月曆一起設,假日要「單筆唯讀、其他可點」】 |

- **為什麼擇一、不是可省略**:元件沒有內建的「新增」行為(不自動開表單);回呼若可省略、又拿「有沒有傳」決定長相,忘了傳的 consumer 會得到看起來能點、點了沒反應的月曆 —— M23(f) 禁的就是這件事。
- **為什麼要有唯讀**:沒有「點日子新增」的月曆(新增走右上角、純看的假日行事曆)若照樣整格手形游標、日期照樣是按鈕,就是「看起來能點、點了沒反應」。只有「點了會有反應」的地方才是手形、才有底色的滑過回饋(`../../../ds-canonical/references/hit-area-canonical.md`「一、可以操作的東西」第 3 條、第 5 條、「四、其他東西滑過不變」)。
- **命名**:沿用 DS 的 `readOnly` 語彙(`../Rating/rating.tsx` 的 `readOnly`、Field 家族的 readonly 模式),加上作用對象。世界級同語意:[MUI X `FormProps.readOnly`](https://github.com/mui/mui-x/blob/v9.14.0/packages/x-date-pickers/src/internals/models/formProps.ts#L8-L13)(「When read-only, the value cannot be changed but the user can interact with the interface.」)、[React Aria `useCalendarCell.ts#L207-L212`](https://github.com/adobe/react-spectrum/blob/4dd44e0f400636a87a9ad4390903e78c5ae6113c/packages/react-aria/src/calendar/useCalendarCell.ts#L207-L212)(唯讀時按下只移焦點,格陣導覽照常)。
- **`onCreateEvent` 也必填(除非明示 `hideCreate`,二擇一),而且沒有唯讀版本**:右上角「新事件」是全域新增入口、工具列的固定元素,與日期格 / 事件方塊可不可點無關;哪些日期不能新增由新增流程自己擋【維持 U1】。只有一種情況不畫:頁面自己已有新增入口(例:頁首主按鈕「建立」,同一畫面不放兩顆主按鈕)→ 頁面明示 `hideCreate`(點日期新增不受影響)【U1 第二種情境:AI 提的方案乙、user 選定 —— 方案原文「加一個明示參數，讓頁面宣告「新增入口在頁首」，這時工具列就不畫「新事件」。這樣也守住你 9 月定的規則：不用「有沒有傳回呼」來決定畫不畫。」,user 2026-11-29 回「「1 可以、2 乙」」】。型別二擇一(`onCreateEvent` 與 `hideCreate` 不可同時傳、也不可都不傳)【AI 推導】。命名三重測試【AI 推導】:① DS「hide + 部位」(`hideClose` / `hideWeekends`)+ 本元件「新事件」的部位前綴 `create`(`createLabel` / `onCreateEvent`);② 外部同形 Ant Design Tabs `hideAdd`(<https://ant.design/components/tabs>)、MUI X DataGrid `hideFooter`(<https://mui.com/x/api/data-grid/data-grid/>);③ DS 原始碼沒有別的 `hideCreate`、沒有同字別義。
- **唯讀事件與「詳情只能看」是兩件事**:`readOnlyEvents` / `readOnly` = 沒有詳情可開;`eventDetail.isEditable(event) === false` = 詳情照開、每個欄位只能看【`isEditable` 是 AI 推導,出處見「API(第一段)」`eventDetail` 那條】(MUI X Scheduler 官方文件原句「Events with `readOnly: true` (or belonging to a read-only resource) open the dialog in view-only mode.」,<https://mui.com/x/react-scheduler/event-calendar/editing/>;2026-11-26 前這裡引的 `dialog-utils.ts` 只有算浮層位置的 `calculatePosition`、沒有唯讀邏輯,出處不實,已換)。

### CalendarEvent

```tsx
interface CalendarEvent {
  id: string
  title: string
  start: string | Date        // "YYYY-MM-DD"(只有日期)或 "YYYY-MM-DDTHH:mm"(本地時間)或帶 offset / Z 的絕對時間
  end: string | Date          // 一律「不含」(見「資料語意」)
  allDay?: boolean
  color?: CategoricalColor    // 12 類別色相 + 'neutral'(與 Tag / Avatar 共用,型別在 categorical-color.ts);neutral 的長條 / 滑過 / 色條在同檔 CAT_EVENT_NEUTRAL
  location?: string           // 詳情的「地點」
  description?: string        // 詳情的「說明」
  categoryId?: string         // 詳情的「類別」= eventDetail.categories 裡某一個的 id【COLORFIELD(定)】
  readOnly?: boolean          // 只有這一筆唯讀
  metadata?: Record<string, unknown>  // 自由資料,renderEventTile 讀
}
```

沒傳 `color` 時用所屬來源的顏色(`eventSourceId` 指到的那一筆,`./calendar-parts.spec.md`「來源」),都沒有才是 blue(現況預設)。重複事件不在資料模型裡【AI 推導】:產品先展開成一筆筆事件再傳入。

## 資料語意【AI 推導,除非另標】

- **`end` 一律不含**:全天與有時段都一樣,與 iCalendar 相同 ——「The "DTEND" property for a "VEVENT" calendar component specifies the non-inclusive end of the event.」(RFC 5545 §3.6.1,<https://www.rfc-editor.org/rfc/rfc5545#section-3.6.1>)。例:`start: '2026-07-20', end: '2026-07-23'` = 20、21、22 三天。開發期偵測到全天事件 `end === start`(多半還在用「含」的資料)時警告。
- **什麼算跨日長條**【Q7(定)】:標全天(一天或多天)或有時段且**滿 24 小時** → 長條;有時段、未滿 24 小時(含過夜,例 22:00 – 01:00)→ 只畫在開始那天,詳情顯示完整區間。Google Calendar 同:過夜不滿 24 小時只畫在開始那天、詳情顯示完整區間(<https://calendar.google.com/calendar/embed?src=3haig2m9msslkpf2tn1h56nn9g%40group.calendar.google.com&mode=MONTH&dates=20261201%2F20261228&ctz=UTC&hl=en>)。
- **只有日期、沒寫 `allDay`** → 當全天(有時段的長相要顯示時間,只有日期的事件沒有時間可顯示);明寫 `allDay: false` 照舊。
- **午夜結束**(22:00 – 隔天 00:00):`end` 不含,所以只畫在開始那天;不可把「午夜結束」當成全天。
- **時區**:帶 offset 或 `Z` = 絕對時間;不帶 offset 的時刻 = 本地時間;只有日期 = 不帶時區的「那一天」。第一段的格子、「今天」與時間字一律用瀏覽器時區;顯示用時區參數 `timeZone` 第二段再定(見「API(第一段)」下方那條)。逐日計算一律用日曆日(`date-fns` `addDays`),不用「+ 86400000 毫秒」(日光節約那天會錯一天);「滿 24 小時」用實際時間差判。
- **異常資料**:`start` 晚於 `end` → 當成開始那一刻的零長度事件畫在開始那天,開發期警告。
- **時間顯示**:月格只顯示**開始時間**,詳情顯示完整起訖;預設 `Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' })`(zh-TW「上午10:00」、en-US「10:00 AM」),`eventTimeFormat` 可覆寫(傳了就整份取代預設、不合併;同名參數 FullCalendar `eventTimeFormat`,<https://fullcalendar.io/docs/eventTimeFormat>)。畫在哪【AI 推導】:有時段事件的標題前;滿 24 小時的有時段長條只在含真起點的那一段(`segment.isStart`)標題前;全天不畫;窄寬時都不畫(「窄寬度」(1))。事件的讀屏名稱用同一個格式(「A11y 預設」事件列)。詳情時間欄的時間也用同一份(`eventTimeFormat` 或預設),同一個畫面只有一種時間寫法(見「事件詳情浮層」時間欄)【AI 推導】。【DATE-TIME(定)2026-11-26:時間 12 / 24 跟語系(CLDR:zh-TW、en-US 12 小時,en-GB 24 小時)、用既有參數覆寫(本元件 = `eventTimeFormat`)—— 月格預設本來就是這樣,2026-11-26 起與 DatePicker / TimePicker 讀同一份常數(`../DatePicker/range-format.ts` `DEFAULT_TIME_FORMAT_OPTIONS`);數字日期一律補零、不給補零開關 —— 詳情時間欄 2026-11-26 已實作(見「事件詳情浮層」時間欄)】
- **語系**【Q9(定)】:`locale` 預設 `'zh-TW'`(Calendar / DatePicker / TimePicker 同一批改);標題、星期名、時間格式都跟 `locale` 走。
- **週起始日**【WS(定)】:`weekStartsOn` 是本元件自己的參數,有傳就用;沒傳時照 `../DateGrid/date-grid.spec.md`「週起始日」從語系的 CLDR 週資料推(規則、後備表與世界級對照都住那一節;唯一實作 `../../lib/date-locale.ts` `resolveWeekStartsOn`),日期選擇器與表格「本週」篩選同一條 —— 不讀 `date-fns` 語系物件的週起始日【總帳更正 #2】。

## 外殼(四種檢視共用)【AI 推導:既有規則落地,除非另標】

起因(2026-11-26):user 問(逐字,問句,不是決定)「行事曆應該一整個像是一個 table 元件用邊框圈出範圍嗎？ 若是的話，那其上下左右是否也應該要保留邊距？我看分割畫面側欄的範例沒有保留下邊距 此外我也好奇世界級的設計是如何畫這個元件的邊？或是如何定義它的邊」。

**2026-11-27 改成「框只圍格子區、工具列在框外」(同 DataTable)**。user 原話(逐字,交接資料夾 `notes/decisions/decide152-answers.md`「2026-11-27 晚」):「2.但其實這個行事曆的組合，其實更像是 table 加上其上方工具列的概念吧？就只是差在行事曆本身左右下到底應該延伸到容器邊界還是應該像table一樣是一個框起來的範圍，世界級的設計也差不多不脫離此吧？」(問句);「但關於第二題，我看你畫框的方式其實是不一樣的欸，表格是只畫在表格上，行事曆是把工具列也整個包起來，其實這就是我之前要你研究的東西…」;「然後我們表格其實沒有定義延伸到邊界的部分吧？只有有框與無框的樣式差異而已吧？⏎⏎但行事曆確實在市面上很常看到延伸到容器邊界緊貼著左右下邊的，如果畫框那應該就是長得跟表格十分類似吧」(問句)。**被取代**:2026-11-26 版的「工具列在框裡(與 DataTable 唯一的差別)」是 AI 選的、沒有 user 原話。

- **長相**(預設 = 不貼邊 = 有框;貼邊見下方 `flush` 兩條):外框只圍**格子區**(月檢視 = 星期列 + 週列;週 / 日檢視 = 星期列 + 時間格【AI 推導:第二段照同一條】)—— 格子區 `bg-surface rounded-md border border-divider overflow-hidden`,與 DataTable 外框同一套(`../DataTable/data-table.tsx` `dataTableVariants`:`bg-surface rounded-md overflow-hidden` + 預設 `border border-divider`)。**工具列在框外**、坐在容器上(根節點不畫框、不畫底),同 DataTable 的工具列在表格框外(`../DataTable/data-table.spec.md`「禁止事項」「Toolbar 不內建在 DataTable 裡——toolbar 是外部組合，職責分離」)。
- **工具列 → 格子區 = `tight`**:規則 3「toolbar → table」(`../../tokens/layoutSpace/layoutSpace.spec.md`「親疏 3 級」表),user 對表格的這一段(同檔規則 3 的「出處」條)「目前工具列到表格 tight的距離我覺得很合理視覺上也很好」(節錄);由根節點的間距一個主人給。工具列兩端預設對齊格子區兩緣(第一顆鈕左緣 = 框左緣、「新事件」右緣 = 框右緣,工具列不帶左右內距)【AI 推導:照 DataTable 整頁範例 `data-table.stories.tsx` WithBulkActions,工具列與表格同一條左右線】。
- **為什麼要框**:與 DataTable 同一個理由 ——「邊框標記「這裡有使用者看不到的內容」」(`../DataTable/data-table.spec.md`「六、外框規則」)。容器比「週數 × 格最小高」矮時格子區會捲動(「Cell 規則」每一週等高那條),框就是捲動範圍的邊界。
- **框跟著貼邊走:只有 `flush` 一個設定(2026-11-29 起)**【FRAME-FLUSH(定)】:不貼邊(預設)= 一定有框(上一條的長相;格子區標 `data-layout-region="bounded"`;容器左右下給 `loose`,見「四周距離」);貼邊 = 一定沒框(框與圓角拿掉、格線保留,最後一週改畫底線收尾,同 DataTable「不加框時，最後一行保留底線自然收尾」`../DataTable/data-table.spec.md`「六、外框規則」;格子區標 `unbounded` = 沒有框的 region、格子自帶內距 → 容器那一側給 0,`../../tokens/layoutSpace/layoutSpace.spec.md`「五條怎麼一起用」第 2 題【AI 推導 2026-11-29】)。「不貼邊又不加框」「貼邊又加框」兩種組合不存在【AI 推導:照下面原話「貼邊…不得有框」「不貼邊就是必須要有外框」】。user 原話(2026-11-29 154 決策頁留言,逐字;句尾問號的是問句):「可以貼邊也可以不貼邊吧？這部分是消費者自己可以決定吧？」「然後貼邊就是左右下都是邊距0然後不得有框,」「然後不貼邊就是必須要有外框，然後行事曆就會跟表格很類似吧？左右和底部都是距離邊距loose吧？這之前不是講過嗎？然後我覺得預設都給不貼邊的好了」;合成一個參數、拿掉 `bordered` 是 AI 的建議,user 回「第六題先選甲，其他照你建議」採納。**取代**:152 決策頁第 6 題的「甲 預設有框 + bordered 可拿掉」(交接資料夾 `notes/decisions/decide152-db/answers/latest.json` q7)與 11-27 記的「貼邊自動無框維持甲(手動)」(交接資料夾 `notes/decisions/decide152-answers.md`「2026-11-27 晚」);0.1.0-beta.153 的 `bordered` 已移除,升版照變更帳本 `0.1.0-beta.154/CalendarOwnProps.bordered`(`../../../ds-canonical/references/props-naming.md`「相容政策」)。DataTable 只有有框 / 無框、沒有貼邊擺法,這次不改。
- **貼邊擺法 `flush`(預設 `false`)**:格子區左、右、下貼齊容器的邊,工具列自己帶左右 `loose`,字對齊內容的左右邊距(user 上面第三句的「延伸到容器邊界緊貼著左右下邊」;DataTable 沒有這種擺法、這次不改)。機制【AI 推導】:容器那三邊不給內距、子元件自己帶 —— DS 既有「子元件貼齊有內距容器邊」的做法 `../../patterns/overlay-surface/overlay-surface.spec.md`「List-as-region in overlay body」判定條件「body 撤掉左右 chrome padding(`!px-0`)… item 自帶 `px-loose`」;一段距離只有一個主人(容器 0、工具列 `loose`),不用負邊距把容器的內距吃回來(`../../patterns/header-canonical/header-canonical.spec.md` Rule W4「無 negative margin」)。貼邊同時拿掉框(上一條【FRAME-FLUSH(定)】;容器的邊就是捲動範圍的邊)。命名過三重測試:① DS 既有詞 `../../patterns/element-anatomy/item-anatomy.spec.md`「公式(3 條)」「flush full-width:item 貼父容器邊」;② Bootstrap「Add `.list-group-flush` to remove some borders and rounded corners to render list group items edge-to-edge in a parent container」(<https://getbootstrap.com/docs/5.3/components/list-group/>)、Polaris IndexTable `Cell` 的 `flush`「Whether the cell padding should be removed」(<https://github.com/Shopify/polaris/blob/main/polaris-react/src/components/IndexTable/components/Cell/Cell.tsx>)、Carbon Accordion `isFlush`「Specify whether Accordion text should be flush」(<https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/Accordion/Accordion.tsx>);③ DS 現役元件沒有別的 `flush`(2026-05-01 退役的 `DialogBody flush` = 容器撤自己的內距,同一個「貼邊」意思的容器那一面,已不存在)。**user 確認(2026-11-27,逐字,交接資料夾同檔「2026-11-27 晚」)**:貼邊時格子左右**不內縮**(第一欄的日期離容器邊 4 = 格子自己的內距,見「間距」)——「1. 不要」;工具列改成框外一列 `sm`(高 48 → 標準密度 28 / 寬鬆密度 32,見「工具列」)——「2. 可以」。
- **最外圈格線交給外框**:每一週最右那格不畫右線、最後一週不畫下線,那一條由外框當(`calendar-month-grid.tsx` 格子 class 的註解「最後一週不畫下線 —— 根節點外框已經是那一條,兩條疊成 2px 雙線(稽核 D6)」;2026-11-27 起「根節點外框」= 格子區的框)—— 與 DataTable「加框時最後一行底線去掉，避免與外框 double border」同一條(`../DataTable/data-table.spec.md`「六、外框規則」)。
- **格陣貼齊外框**:格子區左、右、下三邊不留內距,格子直接貼到框線;格內的空隙由格子自己的內距給(見「間距」)。
- **四周距離:元件不帶外距,由容器給**:同一段距離只由一層給 ——「容器給內距,元件不再加外距去推容器」(`../../tokens/layoutSpace/layoutSpace.spec.md` 規則 4「核心」)。不貼邊時左右 = `loose`(同檔規則 1「任何內容左右 padding 最終 = `loose`」);底:格子區是有完整外框的 bounded region → 容器底 = `loose`(議程有框時框跟著內容長、收在最後一天底下,見 `./calendar-views.spec.md`「議程」)。容器認得出這一點,靠格子區的邊緣標記 `data-layout-region="bounded"`(同檔規則 4「容器自己判」段「元件根部宣告自己的邊緣」;與 DataTable 外框同一個標記;根節點沒有標記,容器穿過這一層包層看到它 —— 容器穿過沒有標記的包層,層數上限住 `../../tokens/layoutSpace/layoutSpace.spec.md` 規則 2 開頭)—— 放進 DialogBody / SheetBody 這類會自己給上下內距的容器、又是最後一塊時,底自動 = `loose`,不是一般元素的 `bottom` 48;貼邊時格子區標 `unbounded` → 底自動 = 0。範例外層 = 沒有頁首的內容區,本身就是 body:宣告 `data-layout-body`,上下由容器自己判 —— 頂照 `../../tokens/layoutSpace/layoutSpace.spec.md` 規則 2 開頭「頂部也由容器自己判」、底照規則 4「容器自己判」,左右照規則 1(貼邊時外層不給),範例不寫上下的值(user 2026-11-29 晚,交接資料夾 `notes/decisions/user-decisions-2026-11-29-evening.md` 第 2 節,逐字:「他就只是把header拿掉本身也還是body吧？那為何不直接按著layout space設計原則就好？有很難推斷嗎？哪裡有矛盾呢？」(問句)「確認不要漂移」;取代 eb985952 AI 自寫的「範例外層一律 p-loose」)。放在頁面標頭(chrome 標頭)底下時,上方照 `../../tokens/layoutSpace/layoutSpace.spec.md` 規則 2:第一個東西是工具列的按鈕(element)→ `tight`,貼邊、不貼邊都一樣(格子區的框在工具列下面,標頭底下第一個東西不是有框的一塊,不套第 1 列 `loose`;2026-11-29 產品 canary 回報後更正,原範例給 `loose`)【AI 推導】;不貼邊的行事曆頁 = 主區上 `tight`、左右下 `loose`(展示「從頁首建立第一筆事件」)。機械:`scripts/gates/browser/calendar-month-invariant.mjs` T1 / T5 / T6 / T7(有框)、FL-*(貼邊)、V12(四種檢視 × 貼邊 / 不貼邊;V12P = 沒有頁首時容器宣告 `data-layout-body`、內緣 → 第一個控件 = `tight`)量像素;`scripts/gates/browser/layout-body-edges-invariant.mjs` 全部 story 驗標記實不實,`--selftest` κ 量到底 = `loose`、對照組拿掉格子區的標記 → 底 48、紅「缺標記」。沒有頁首時外層的頂只由 V12P 守(對照組:外層改回手寫四邊 `loose` → 16 格全紅);layout-body-edges 原本全 DS 通用的 (d)「沒宣告卻自己寫上內距」與它的 ψ 對照組 2026-12-03 拿掉(BL-093,見 `../../tokens/layoutSpace/layoutSpace.spec.md` 規則 2 開頭)。
- **世界級的三種畫法**(背景;DS 照上面的 DS 規則,M23):
  - 甲 框只圍格子區、工具列在框外(DS 2026-11-27 起屬這一派)—— React Big Calendar 月檢視 `.rbc-month-view { position: relative; border: 1px solid #ddd;`(<https://unpkg.com/react-big-calendar@1.19.4/lib/css/react-big-calendar.css>);MUI X Scheduler 月檢視外層 `borderRadius: theme.shape.borderRadius,` + ``border: `1px solid ${(theme.vars || theme).palette.divider}`,`` + `overflow: 'hidden',`(<https://github.com/mui/mui-x/blob/542cd5511402a67693008684a6d00a22c977a014/packages/x-scheduler/src/month-view/MonthView.tsx#L32-L45>);FullCalendar v6 格子區外框由 `.fc-scrollgrid` 本身(上、左)與區段格(右、下)拼成 —— `.fc-theme-standard .fc-scrollgrid{border:1px solid var(--fc-border-color)}` 再 `.fc .fc-scrollgrid{border-bottom-width:0;border-collapse:separate;border-right-width:0}`,`.fc-theme-standard td,.fc-theme-standard th{border:1px solid var(--fc-border-color)}` 再 `.fc .fc-scrollgrid-section>*{border-left-width:0;border-top-width:0}`;內層格子表把最外圈藏起來 `.fc .fc-scrollgrid table{border-left-style:hidden;border-right-style:hidden;border-top-style:hidden}`、`.fc .fc-scrollgrid-section-body table,.fc .fc-scrollgrid-section-footer table{border-bottom-style:hidden}`(<https://unpkg.com/@fullcalendar/core@6.1.19/index.global.js>)。
  - 乙 框連工具列一起圍(2026-11-26 版 DS 屬這一派,已被取代)—— Syncfusion Schedule 根節點 `.e-schedule { background: #fff; border: 1px solid rgba(0, 0, 0, 0.12); }`(<https://unpkg.com/@syncfusion/ej2-schedule@31.1.17/styles/material.css>);FullCalendar v7 breezy 主題工具列與格子區分段畫框、拼成一圈 `border-radius: 8px` 的框(<https://unpkg.com/fullcalendar@7.1.5/themes/breezy/theme.css>)。
  - 丙 不畫外框、只畫格線 —— Toast UI Calendar 外層 `.toastui-calendar-layout { box-sizing: border-box; position: relative; white-space: nowrap; }`、月檢視 `.toastui-calendar-layout.toastui-calendar-month { height: 100%; }`,都沒有框(<https://unpkg.com/@toast-ui/calendar@2.1.3/dist/toastui-calendar.css>)。
  - FullCalendar v7 把外框做成選項 `borderless`「Removes all outer borders from the calendar.」,「Boolean, default: `false`」(<https://fullcalendar.io/docs/borderless>)。

## 工具列(四種檢視共用)【AI 推導,除非另標】

- **一列 `sm` 控件,在格子區的框外**(2026-11-27 起,見「外殼」;user「2. 可以」確認,原話在「外殼」貼邊擺法那條):與 DataTable 表格上方的工具列同一種 —— `../../tokens/layoutSpace/layoutSpace.spec.md`「標題塊」預設尺寸「表格上方的搜尋列 / 工具列 sm」;高 = `sm` 控件高(標準密度 28 / 寬鬆密度 32),不另加上下內距(工具列 → 格子區的 `tight` 量的是控件到框);不畫底色、不畫底線,坐在容器上;子項間距 `gap-2`。2026-11-27 前是框裡的 `<ChromeHeader>`(固定高 48 / 56 + 底線),框移出工具列後,工具列 → 框的 `tight` 要從控件量,固定高的帶子會多出上下 8【AI 推導】。左右內距預設 0、貼邊擺法 `loose`(見「外殼」)。
- **排法**:左 =〔今天〕〔‹〕〔›〕+ 期間標題(「今天」在 ‹ 左邊:user 2026-12-10 逐字「另外我想要把calendar的今天按鈕移到向左箭頭的左邊跟google calendar 一樣？」;2026-12-10 前是〔‹〕〔今天〕〔›〕,AI 推導);右 =〔檢視切換(第二段)〕〔+ 新事件〕。標題在左、按鈕靠右(`../../patterns/action-bar/action-bar.spec.md`「二、標準結構」「對齊方向的決定」),primary 在業務層最右(同檔「業務操作」「全局排序」)。
- **標題**:`text-body-lg font-medium`(`header-canonical.spec.md`「5. Title typography」);截斷才顯完整文字提示(消費 `<TruncatedText>`);層級由 `titleAs` 指定(預設 `h2`)。月檢視標題 = `Intl` `{ year: 'numeric', month: 'long' }`(zh-TW「2026年7月」)。標題是工具列裡**唯一可壓縮**的項目(2026-12-04 BL-183 標題列規則延伸到行事曆,沒有行事曆例外;`../../patterns/action-bar/action-bar.spec.md` 第七節「搜尋框 / 標題」):`flex-1`、沒有上限、下限 = `titleMinWidth`(px,**預設 128**,`calendar-geometry.ts` `CALENDAR_TITLE_MIN_WIDTH_PX`;同表「下限」列:越小越好、各處可以不同,產品依自己的語系與**提供的檢視**調 —— 一個行事曆一個值、不隨目前檢視切換,因為階梯只看工具列寬(下方「窄寬」條));與右邊零件之間 = `--layout-space-loose`(標題補 `margin-inline-end` 到 loose,同表「間距」列)。**行事曆自己的下限 = 128(2026-12-05 AI 推導、user 採納,原話「都照你建議」(交接資料夾 `notes/b160/decisions-morning.md`「2026-12-05 上午」第 9 項);依 D13 原則:下限越小越好,取這個寬度下顯示出來的內容在該情境是否可接受(協調者整理;user 原話見 `../../patterns/action-bar/action-bar.spec.md` 第七節「下限」列);一般標題列的 160 不共用,user 原話(問句)「像這種月曆的標題都短短吧,且完全可以預測最長會是多寬，不可能共用常數吧？」)**:標題字寬實量(`text-body-lg font-medium`,macOS Chromium,2024–2035 每一個實例逐一量、取最長;**量到的是系統 UI 字型**:DS 字型堆疊第一順位 Roboto 不隨 DS 載入字型檔(`../../tokens/typography/typography.css` `--font-sans`「假設系統已有」),量的那台沒有 Roboto、落到 `system-ui`(2026-12-12 BL-284 同一台 Chromium 複量:沒有 Roboto、整串堆疊與 `system-ui` 同寬,en-US 日 153.9))—— zh-TW 月 89(「2034年10月」;2026 年最長「2026年10月」89)、日 125(「2034年10月30日」;2026 年「2026年10月30日」125)、跨月週 192(「2034年10月至2034年11月」)、跨年週 183;ja-JP 同 zh-TW;en-US 月 126(「September 2034」)、日 154(「September 30, 2034」)、跨月週 210、跨年週 237。可接受的判法:月檢視、同月的週 / 議程、日檢視的標題是畫面上唯一寫出年月(日)的地方,**必須完整**;跨月的週 / 議程**可以截**(看得到第一個月、下方格頭仍看得到日期、截斷有全文提示)。zh-TW 必須完整的裡面最長 = 日 125 → 取 Tailwind 刻度 128(`min-w-32`),只截跨月週。候選 156 / 160 多出來的寬:en-US 多保住日檢視的年份;zh-TW 必須完整的標題一個字也不多,只多露出可截的跨月週後半(「2026年10月至2…」→「2026年10月至2026…」),卻讓工具列在 600 / 480 / 400 早一階收;英文介面又開日檢視的產品傳 `titleMinWidth={156}`(en-US 日 154 完整)。上面的字寬只對量的那個字型成立,換一套字型就變:沒有 Roboto 的雲端 Linux Chromium 量到 en-US 日 158(workspace 2026-12-06 回報,BL-284),傳 156 的話,工具列窄到下限時差 2px 放不下、結尾截成「…」、有全文提示;產品要在自己的目標平台上完整,照那個平台的字型量一次再取值。要不要由 DS 載入字型檔讓各平台同寬是產品決定(BL-284),本段不定。工具列收完仍放不下時,先看下限是不是照這個行事曆提供的檢視取的(例:只有月檢視 → 必須完整的最長 = 月 89 → `titleMinWidth={96}`,展示「窄視窗」;2026-12-06 BL-249 丁,user 條件同意,原話「確保此方式足夠通用且符合我們ds一致的設計語言就照你建議「丁」」;本句寫法 AI 推導(依上方 D13「越小越好、每個地方可以不同」)、user 採納:2026-12-06 檢視頁「0.1.0-beta.160 A 題改完實量:行事曆窄視窗」對這句改寫留言,原話「可以」);已經是可接受的最小值仍放不下(例:主區有左欄的行事曆頁,Main 太窄)是 Main 最小寬的事(`../AppShell/app-shell.spec.md`「版面規則」§8 消費者指引),不是把下限調到截掉必須完整的標題。
- **‹ › 與「今天」**:月檢視 ±1 個月;「今天」跳到今天所在的月,鍵盤停靠點落在今天。週 / 日 / 議程各自的跳幅與標題格式見 `./calendar-views.spec.md`「工具列」。
- **「新事件」**:`<Button variant="primary" startIcon={Plus}>`,全域新增入口、`onCreateEvent` 與 `hideCreate` 二擇一(頁面已有新增入口時明示不畫,見「日期格與事件方塊」)、文字由 `createLabel` 換【維持 U1】。
- **檢視切換(第二段)**:`SegmentedControl` `sm`,放「新事件」左邊 —— DS 已明列「Filter / toolbar 的分段切換:…日 / 週 / 月」(`../SegmentedControl/segmented-control.spec.md`「何時用」);四種檢視共用同一條工具列、切的是內容不是整塊容器,所以不是 Tabs(同檔「何時不用」)。只開一種檢視時不畫(看 `views` 有幾個,不是看回呼有沒有傳)。窄寬時換成寫著目前檢視的下拉鈕(下一條)。不內建單字母快捷鍵(會與產品自己的快捷鍵打架;產品要做就用 `onViewChange` / `onReferenceDateChange` 接)。
- **窄寬(工具列放不下時;2026-12-04 D14 = 乙 + BL-183 延伸)**:階梯只看工具列寬、與標題長短無關(同寬下月檢視與跨月週同一階):① 標題先縮到下限 → ② 檢視切換換成下拉鈕(`Button tertiary sm` 寫目前檢視 + `ChevronDown`,寬取最長那一項;點開 `DropdownMenu` 單選、停用項照帶原因;讀屏名稱 `labels.viewSwitchMenu(檢視名)`),寬回來變回分段 —— 它永遠不進「…」(`../../patterns/action-bar/action-bar.spec.md` 第七節「列裡有單選分段時」)→ ③ 「新事件」(主按鈕,保留字、不收成圖示)收進工具列末端的「…」(`MoreVertical`,讀屏名稱 `labels.toolbarMore`;只有收了東西才出現)→ 仍放不下 = 工具列帶 `data-overflowing`,再窄怎麼辦由產品定(同檔第七節「空間連下限都放不下」C30)。今天 ‹ › 不收。**操作零件一律不被擠**:零件是工具列容器的直屬子項(沒有包一層操作群),每一顆各自不縮(同檔第七節「操作群不可壓縮」)。Button 零件(下拉鈕、新事件、「…」)由 Button 自己保證(`../Button/button.spec.md`「橫排裡不被擠」,BL-243;起因 2026-12-04 user 抓到「新事件」被擠扁);**非 Button** 的零件(導覽區、檢視切換的分段)各自 `shrink-0`。產品自己加進工具列的 Button 一樣不必另寫(範例「工具列由產品自己組」);加的若不是 Button(例:自己的分段切換),要自己 `shrink-0`。收合只由 `../../hooks/use-overflow-items.ts` 決定(工具列容器 = hook 的容器,`calendar.tsx`);產品自己組的 `toolbar` 只要放了 `CalendarViewSwitch` / `CalendarCreateButton` 就一樣會換、會收。**誰先收由產品定、「…」一列只有一顆**(2026-12-05 第 12 項):上面的階梯是不傳 `priority` 時的預設(檢視切換 0、「新事件」1);產品可以改零件的 `priority`、把自己的按鈕包進 `CalendarToolbarItem` 一起收,固定放在「…」裡的項目放進 `CalendarOverflowMenu`(放了它,Calendar 就不接自己的「…」,不會出現兩顆;2026-12-05 前的「限制」—— 產品得明示 `hideCreate` 把新增放進自己的「更多」—— 因此取消,BL-244)。規則與要讓主按鈕最後收時怎麼給數字見 `./calendar-parts.spec.md`「工具列」的「窄寬時誰先收」與「末端「…」一列只有一顆」兩條。閘 `scripts/gates/browser/calendar-toolbar-parts-invariant.mjs`「窄寬」段(逐 1px 縮放兩向)與 PO1 / PR1(產品自己組的先後)。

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

週數欄(最左一欄)選用、預設關。

### Cell 規則

- **格子是非互動容器**:`role="gridcell"`,格內有日期鈕、事件列、「+N」各自的目標(button 語意禁互動後代)【維持 U4】。
- **日期數字在左上**【C10(改)】:今天的實心底與 1 號的「7月1日」一起在左上。這是 user 的可讀性判斷;研究查不到任何來源寫過「數字置左或置右」的理由,數字在左上的事件月曆有 Mantine(<https://github.com/mantinedev/mantine/blob/master/packages/@mantine/schedule/src/components/MonthView/MonthView.module.css>)、Toast UI(<https://unpkg.com/@toast-ui/calendar@2.1.3/dist/toastui-calendar.css>)、Syncfusion(<https://unpkg.com/@syncfusion/ej2-schedule@31.1.17/styles/material.css>)、FullCalendar v7 breezy / forma 主題(<https://unpkg.com/fullcalendar@7.1.5/themes/breezy/index.js>),只當背景。
- **今天 = 實心底**【C8(定)】:日期框 `bg-info text-on-emphasis`(`--info`,不得改用 `--primary` 家族,`scripts/gates/static/status-color-invariant.mjs` 守)【維持 U12】;讀屏見「A11y 預設」。事件月曆今天用實心的:MUI X 實心圓角方塊(<https://github.com/mui/mui-x/blob/master/packages/x-scheduler/src/month-view/month-view-row/MonthViewCell.tsx#L53-L109>)、Mantine 實心圓(<https://github.com/mantinedev/mantine/blob/master/packages/@mantine/schedule/src/components/MonthView/MonthView.module.css#L76-L131>)、Google Calendar 藍色實心圓(<https://workspaceupdates.googleblog.com/2024/10/new-look-and-feel-and-dark-mode-google-calendar.html>)、Apple 行事曆紅色實心圓(官方截圖是週檢視,<https://support.apple.com/guide/calendar/icl1010/mac>)、Notion 資料庫月曆紅色實心圓(<https://www.notion.com/help/calendars>)。**同一家的日期選擇器與事件月曆今天長得不同是常態**:MUI(<https://github.com/mui/mui-x/blob/master/packages/x-date-pickers/src/PickerDay/PickerDay.tsx#L93-L141>)、Ant Design(<https://github.com/ant-design/ant-design/blob/5d2ba41768697a3bc8912e9ab84590db44dc9b4c/components/calendar/style/index.ts#L133-L218>)、Mantine(<https://github.com/mantinedev/mantine/blob/master/packages/@mantine/dates/src/components/Day/Day.module.css#L58-L109>)—— 所以 `../DateGrid/date-grid.spec.md` 的今天短線不動。日後行事曆加「選取日期」時,選取的樣子**不得**與今天的實心底相同(拖選中 = DataTable 區間格淡藍,`./calendar-views.spec.md`「選取與拖拉」)。
- **每月 1 號帶月份**【Q15(定)】:每月 1 號(含前後月溢出的那幾格)顯示 `Intl` `{ month: 'short', day: 'numeric' }`(zh-TW「7月1日」);今天剛好是 1 號時實心底包住整段字。窄到拿掉時間時只顯示「1」【總帳更正 #8】。讀屏名稱不受影響。世界級:Google Calendar「Nov 1」(<https://calendar.google.com/calendar/embed?src=j7gov1cmnqr9tvg14k621j7t5c%40group.calendar.google.com&src=3haig2m9msslkpf2tn1h56nn9g%40group.calendar.google.com&mode=MONTH&dates=20261101%2F20261128&ctz=UTC&hl=en>)、MUI X 1 號顯示「月 日」(<https://github.com/mui/mui-x/blob/master/packages/x-scheduler/src/month-view/month-view-row/MonthViewCell.tsx>)、Notion 資料庫「Feb 1」(<https://www.notion.com/help/calendars>)、Trello「Jun 1」(<https://support.atlassian.com/trello/docs/calendar-view/>)。
- **非當月格**:只用淡字(日期數字 `fg-muted`),**不加底色** —— 非當月格與當月格可點性相同(一樣手形游標、滑過一樣不變色、點了一樣在那天新增),disabled 字色與 `bg-muted`(「不可操作」的底,`../../tokens/color/color.spec.md`「Static Subtle Background」)留給真的不能操作的東西【維持 U3】。
- **星期列**:是格陣的第一列(每格 `role="columnheader"`,見「A11y 預設」);文字**置中**【C10(改)】;**不畫底色、字 `text-fg-secondary text-body font-medium`(字重維持 500)、不畫直線、底線保留**【WEEKDAY-HEAD-PLAIN(定)】—— user 2026-11-29 看過確認頁 <https://claude.ai/artifact/UpQ5ixK4MuaWeUKh37uyuq> 回「圖可以」(逐字;交接資料夾 `notes/decisions/user-decisions-2026-11-29-evening.md` 第 1 節),月 / 週 / 日三種檢視同一條(週 / 日見 `./calendar-views.spec.md`「星期列」)。被它推翻:字樣 `text-foreground`【P6,總帳更正 #6】、灰底條 `bg-muted`【總帳更正 #9】(兩者 2026-11-29 前「維持」)與 154 決策頁第 6 題甲(出處見 `./calendar-decision-ledger.spec.md` WEEKDAY-HEAD-PLAIN 列)。內距【AI 推導,預覽時回報 user】:每格四邊 = 格子內距 4,內容盒高 = 列高單位 24(`h-[var(--tag-height-md)]`,字在盒內垂直置中)→ 列高 = 4 + 24 + 4 = 32,與日期列同一個列高單位,不跟字型行高走(「間距」表沒有列到這一格;改前寫死 `px-2 py-1.5`,列高 33)。星期列不跟週列捲、不做 sticky:星期列沒有底色,捲過去的內容會從字底下透出來(2026-11-29 前的灰底 `--muted` 也是半透明,同一個結論)。
- **週末不加底**【Q10(定)】(Google Calendar 週末無底色,<https://calendar.google.com/calendar/embed?src=j7gov1cmnqr9tvg14k621j7t5c%40group.calendar.google.com&src=3haig2m9msslkpf2tn1h56nn9g%40group.calendar.google.com&mode=MONTH&dates=20261101%2F20261128&ctz=UTC&hl=en>)。假日由產品傳入**單筆唯讀的全天事件**,不做特殊日期樣式。
- **隱藏週末 `hideWeekends`**【Q10(定)】:預設關;開了以後那兩欄不畫。【AI 推導】「週末」= 語系的週末(`Intl` weekInfo);只落在週末的事件不畫;跨過週末的長條在週五收、週一起,兩端直角(「跨日長條」);車道只用看得見的日子分配,只在週末的事件不佔車道(否則平白多出「+1」);週末由 `lib/date-locale.ts` `resolveWeekend(locale)` 給(zh-TW 週六日、en-IL 週五六),星期列同步拿掉那幾欄;鍵盤跳過被藏的日子,落點規則見「A11y 預設」鍵盤表。世界級:Notion Calendar 可選顯示週末(<https://www.notion.com/help/notion-calendar-settings>)、MUI X 可藏週末(<https://github.com/mui/mui-x/blob/master/packages/x-scheduler/src/month-view/month-view-row/MonthViewCell.tsx>)、FullCalendar `weekends`(<https://github.com/fullcalendar/fullcalendar/blob/main/packages/preact/src/themes/classic/index.tsx>)、Mantine(<https://github.com/mantinedev/mantine/blob/master/packages/@mantine/schedule/src/components/MonthView/MonthView.module.css>)。
- **週數欄 `showWeekNumbers`**【Q10(定)、Q10b(定)、WEEKNUM-BOX(定)】:預設關;左側獨立窄欄。**週數格與日期格同一套結構**【WEEKNUM-BOX(定)】:格子內距 4、週數放在與日期框同一個 24 寬的框裡(高 24、寬至少 24,`h-[var(--tag-height-md)]` / `min-w-[var(--tag-height-md)]`,週數在框內置中),框離格左 4、離格頂 4,與日期框相同;欄寬 = 格子內距 4 + 框 24 + 格子內距 4 + 格線 1 = 33(數值見「間距」週數欄寬列)→ 週數與日期離格線用同一套算法(格子內距 4 + 在 24 的框裡置中;兩位數週數離格線約 7.3,日期數字是比例字寬,依字形差零點幾 px)。起因:user 問「你確定目前 calendar 週數欄位的寬度是取決於最大週數的寬度加上左右邊距？然後左右邊距跟日期距離左邊的邊距是一樣的？」—— 實量不是:原本欄寬 = 2 × 4 + `2ch`(Q10b 的「格子左內距 × 2 + 最寬週數」),週數左右各約 3.6,日期數字卻因為放在 24 的框裡置中、離格線約 7.2。選項由 AI 提,user 選「跟日期格同一套」並回「所以現在日期已經放在24*24格子裡了？若是的話，照你建議」(已確認日期框就是 24 × 24)。週數 `text-body` 一般字重 `text-fg-secondary`、等寬數字【Q10b(定),不變】;欄頭「週」(`labels` 可換)`text-body` 一般字重 `text-fg-secondary`、上下左右置中。週數格的格線與日期格同一套(右 / 下各一條、最後一週不畫下線);欄頭「週」跟著星期列不畫底色【WEEKDAY-HEAD-PLAIN(定)】(2026-11-29 前是「星期列的灰底條延伸到欄頭」【AI 推導】)。第一段不可點,第二段點了切到該週的週檢視(0.1.0-beta.160 落地:開了週檢視才是按鈕,沒開照舊不可點;目標是整格、手形游標、沒有滑過樣式,同日期格「命中區」【AI 推導】;鍵盤見「A11y 預設」按鍵表「週數鈕」列)。第一週怎麼算跟語系走,資料來源由工程定(`Intl` weekInfo 沒有「第一週最少幾天」,不得自編規則)—— 定為 CLDR `minDays`(`lib/date-locale.ts` `resolveFirstWeekMinDays`),週數 = 該週第一天的 `date-fns` `getWeek`、週起始日用本元件解析後的那一個【AI 推導】:2026 年底那一週(含 2027-01-01)en-GB 是第 53 週、en-US 與 zh-TW 是第 1 週。欄寬實作 = `calc(2 × --calendar-gap + --tag-height-md + --calendar-grid-line)`(三項都讀既有的值,不寫死數字;`calendar-geometry.ts`),週數框與日期框讀同一個盒樣式;星期列與週列讀同一個欄設定【AI 推導】。世界級:MUI X 左側獨立 28px 欄、欄頭「W」、不可點(<https://github.com/mui/mui-x/tree/master/packages/x-scheduler>),第一週依 CLDR(<https://github.com/mui/mui-x/tree/master/packages/x-scheduler-internals>);Syncfusion 左側 36px 欄、欄頭空白、不可點(<https://help.syncfusion.com/scheduler-sdk/react/schedule/views>);Mantine 左側 42px 欄、點了切週檢視(<https://mantine.dev/schedule/month-view/>);Outlook 官方說週數在月檢視的左邊界、預設關(<https://support.microsoft.com/en-US/outlook/calendar/turn-on-or-off-week-numbers-in-month-view-and-the-date-navigator-for-outlook>);FullCalendar 開 `navLinks` 時點週數切週檢視(<https://fullcalendar.io/docs/weekNumberCalculation>)。
- **每一週等高**【C3】:週列平分格陣高度,格高不被內容撐高(MUI X 週列 `minmax(0,1fr)`,<https://github.com/mui/mui-x/blob/master/packages/x-scheduler/src/month-view/MonthView.tsx>)。月有幾週就畫幾週(4–6 列)。【AI 推導】格最小高 = 上內距 + 日期框 + 日期到第一列 + 一列 + 下內距 + 格線(4 + 24 + 4 + 24 + 4 + 1 = 61,至少看得到完整的一列或「+N」、下內距完整 4;格子的底線畫在格高裡面,不算進去時內容只剩 59);**事件列不被壓扁**:格子比內容矮時,放不下的列由格子裁掉,看得到的列一律高 24(放幾列見「每格筆數」);容器比「週數 × 格最小高」還矮時,格陣區在 Calendar 殼裡用 `ScrollArea` 捲動,工具列與星期列不捲;最後一週的格子不畫底線(避免與外框疊成雙線)。
- **滑過**【CELL-HOVER(定)】:日期格可點時**滑過不變色**,只有手形游標告訴你「點了在這天新增」—— 依據 `../../../ds-canonical/references/hit-area-canonical.md`「一、可以操作的東西」第 2 條「點得到的地方不一定要有樣式變化。〔user N50〕」與第 3 條(點得到 → 手形);user 2026-11-26 第五輪決策卡點選「A:拿掉日期格的滑過底色,只留手形游標」(選項由 AI 擬)。三件事照舊、不能少:(1) 手形游標蓋滿整格(格內空白、日期鈕;第 3 條);(2) 鍵盤焦點框照舊(日期鈕走全域 `:focus-visible`,見「焦點框」);(3) 格內可點的事件列 / 長條 / 「+N」照舊有自己的滑過,瞬間切換、不做過渡【維持 U2】(第 1 條:畫面有變化的地方按下去都要觸發它)。`readOnlyDates` 時游標不變(箭頭)。2026-11-26 前整格滑過上 `--neutral-hover`(2026-04-21 首版 86c5436c 由 AI 放入、沒有出處,之後沒有一列決定過它)。只管月檢視的日期格,不延伸到其他格狀元件或日後有時段的週 / 日檢視(換一類東西要重新查證,meta-patterns M8「跨類別外推本身就是新主張」)。世界級:事件月曆的空白格多數滑過沒有底色 —— FullCalendar v7 經典主題格子只有今天 / 停用的底(<https://raw.githubusercontent.com/fullcalendar/fullcalendar/v7.1.5/packages/preact/src/themes/classic/index.tsx>)、Toast UI(<https://raw.githubusercontent.com/nhn/tui.calendar/main/apps/calendar/src/css/daygrid/dayGrid.css>)、React Big Calendar(<https://raw.githubusercontent.com/bigcalendar/react-big-calendar/master/src/sass/month.scss>)、MUI X(格子只有鍵盤焦點底色,<https://raw.githubusercontent.com/mui/mui-x/master/packages/x-scheduler/src/month-view/month-view-row/MonthViewCell.tsx>)、Kendo(<https://raw.githubusercontent.com/telerik/kendo-themes/develop/packages/core/scss/components/scheduler/_theme.scss>)、SAP OpenUI5(只有已選取的格子有滑過,<https://raw.githubusercontent.com/SAP/openui5/master/src/sap.m/src/sap/m/themes/base/SinglePlanningCalendarMonthGrid.less>);有底色的是 Syncfusion(<https://cdn.jsdelivr.net/npm/@syncfusion/ej2-schedule@31.2.15/styles/schedule/_theme.scss>)與 DevExtreme(<https://raw.githubusercontent.com/DevExpress/DevExtreme/main/packages/devextreme-scss/scss/widgets/generic/scheduler/_index.scss>)。沒有一家把不做的理由寫成文字。
- **命中區**【Q6(定)、總帳更正 #3】:滑過有樣式變化的位置,按下去就必須觸發它(`../../../ds-canonical/references/hit-area-canonical.md`「一、可以操作的東西」第 1 條);日期格本身滑過不變,它的訊號是手形游標 —— 手形的範圍 = 命中區(格內空白與日期鈕是手形、點了在這天新增;唯讀的列與長條是箭頭、點了什麼都不發生)。

| 位置 | 點了 | 滑過 / 游標 |
|---|---|---|
| 可點的事件列 / 長條 | 開詳情(或呼叫 `onEventClick`);**不新增**(格子略過) | 自己的配對(淡底 step-1 → step-2;透明列 → `--neutral-hover`,`color.spec.md`「Hover 換色配對總則」);格子不變;手形 |
| 「+N」 | 開「+N」清單浮層;**不新增**(格子略過) | `--neutral-hover`;格子不變;手形 |
| 唯讀事件列 / 唯讀長條 | **什麼都不發生**(不開詳情、不新增;格子略過) | 自己不亮、格子不變;**箭頭**(蓋掉格子的手形) |
| 日期數字鈕 | `onDateClick`(在這天新增) | 自己不亮、格子不變;手形(它是同一個目標的鍵盤入口,不是第二個目標:沒有自己的滑過、底色透明、完全落在格內;24 的框是列高,不是最小點擊尺寸 —— DS 不採觸控尺寸建議,`hit-area-canonical.md`「本 DS 不採納觸控尺寸建議」)【維持 U4】 |
| 格內其他地方(內距、列與列的縫、日期列空白) | `onDateClick`(在這天新增) | 格子不變;手形 |

**點格內空白處也把鍵盤位置帶過來**:格陣的停靠點(roving tabindex)搬到這一天、焦點落在這一天的日期鈕,之後 `Tab` 回來停在剛點的那天、consumer 開的對話框關掉後焦點也回到它(與 DataTable 試算表模式同一條:滑鼠點到哪一格,鍵盤位置就跟到哪一格,`../DataTable/data-table.spec.md`「試算表模式」);點日期鈕也走同一條路(Safari 點按鈕不給焦點,要主動給)。**「不新增」由格子自己判,不擋冒泡**:格子的點擊落在日期鈕、事件列 / 長條(可點與唯讀)、「+N」上就略過(`calendar-grid-helpers.ts` `CALENDAR_OWN_CLICK`、判準 `lib/pointer-press.ts` `pressLandedOnInner`),點擊照常冒泡到頁面 —— 頁面上別的開著的浮層才會照「點外面關閉」關掉(`@radix-ui/react-popover` 1.3.1 起非 modal 浮層要等點擊冒泡到 document 才決定關不關,擋冒泡 = 叫它別關;2026-12-03 下游回報,BL-214。之前三者各自 `stopPropagation`,DS 鎖的 1.1.15 在按下時就關,測不到)。同時解掉一個錯日問題:長條的 DOM 放在它這一週第一個可見日的格子裡(見「跨日長條」),點擊會落到第一格 —— 格子一律略過落在長條上的點擊,點第 3 天那段不會在第 1 天新增。單擊空白即新增的世界級:Google Calendar 點空白時段跳快速新增(說明頁寫的是時段,沒有專寫月檢視;<https://support.google.com/calendar/answer/72143?hl=en&co=GENIE.Platform%3DDesktop>)、MUI X 單擊空格新增(<https://github.com/mui/mui-x/blob/master/docs/data/scheduler/event-calendar/editing/editing.md>)、Syncfusion 單擊開快速新增(<https://help.syncfusion.com/scheduler-sdk/react/schedule/editor-template>)。

### 間距【SPACING(定)】

起因:user 問日期框左邊距 6px 的依據 —— 6px 是 2026-04-21 首版(86c5436c)AI 寫的 `p-1.5`,沒有依據;同時盤點出格內一串寫死的尺寸。整套間距改成從 Tag 的尺寸與 item-anatomy 的列距規則推:**格內所有空隙 = 4,事件列 = Tag md**。依據:`../Tag/tag.spec.md`「尺寸」表(Tag md 盒高 24、`text-body` 14px `font-normal`、「Tag px」4、「Text px」4)、`../../patterns/element-anatomy/item-anatomy.spec.md`「連續 item 貼邊合法性」對照表 standalone pill 列(有底色 + 圓角 + 內縮的 standalone pill,清單必 gap ≥ 4)。選項與數值是 AI 擬的,user 對事件列選「Tag md:24px、14px 字」,其餘照提案。

| 部位 | 值 | 依據 |
|---|---|---|
| 事件列 | 高 24(`--tag-height-md`)、`text-body` 14px `font-normal`、`rounded-md` | Tag md(`tag.spec.md`「尺寸」表) |
| 事件文字左內距 | 8 = 4 + 4 | Tag 的「Tag px」4 + 「Text px」4(`tag.spec.md`「尺寸」表;結構見同檔「內部結構」) |
| 有時段的色條 | 離列左 2 + 色條寬 2 + 間隔 4,文字同在 8;色條離列上 / 下各 2、高 = 列高 − 4(24 的列 = 20)、圓角(`rounded-sm`)【BAR-2PX(定)】(2026-12-02 前:寬 4、高 = 字高置中【BAR(定)】) | 離左 2 + 寬 2 佔「Tag px」那 4、間隔 = 「Text px」4 → 有沒有色條的字左緣在同一條線;寬 / 離邊 = `calendar-geometry.ts` `CALENDAR_ACCENT_WIDTH_PX` / `CALENDAR_ACCENT_INSET_PX`;圓角 = `../../tokens/radius/radius.css`「短邊 ≤ 10px 用 sm」(寬 2 時兩端半圓);與有底色長相的來源色條同一套(「事件的兩種長相」) |
| 有時段的時間 → 標題 | 4 | = 格內空隙;時間與標題是同一行文字,一起截斷、省略號在行尾(欄寬不夠時先吃標題,時間仍在)【AI 推導】 |
| 列距(格內與「+N」清單) | 4 | `item-anatomy.spec.md`「連續 item 貼邊合法性」對照表 standalone pill 列;混合清單取最保守的 gap(同檔「混合視覺語言 list」那一條);也等於 Tag 與 Tag 之間 4(`tag.spec.md`「圓角與間距」) |
| 格子左右內距 | 4 | 與列距同值 → 格邊到事件列 = 事件列到事件列,四邊等距(同 Tag 放進欄位時「四邊等距」的做法,`tag.spec.md`「圓角與間距」) |
| 格子上 / 下內距 | 上 4(日期框離格頂);下 4【AI 推導:四邊等距】 | 同上 |
| 日期框 | 24 × 24(高 = 一列的高),離格頂 4、離格左 4;內容置中,比 24 寬時(「7月1日」、今天的實心底)左右內距 8【AI 推導:同事件文字左內距】;字樣 `text-body font-medium`、框 `rounded-full`(今天的實心底跟著這個圓角) | 日期列與事件列用同一個列高單位,格高算式只有一個列高;週數框同此(「Cell 規則」週數欄【WEEKNUM-BOX(定)】) |
| 日期框 → 第一列 | 4 | = 列距 |
| 「+N」列 | 高 24、左右內距 8、`rounded-md` | 與事件列同高【C3】;內距與圓角同事件列【AI 推導】 |
| 週數欄寬 | 33 = 格子內距 4 + 週數框 24 + 格子內距 4 + 格線 1;週數在框內置中 | 【WEEKNUM-BOX(定)】與日期格同一套(格子內距 4 + 24 框置中),取代 Q10b 的「格子左內距 × 2 + 最寬週數」;user 原話見「Cell 規則」週數欄 |

- 全部寫死的尺寸(`p-1.5`、`gap-0.5`、`min-h-28`、`h-6` / `min-w-6`、`px-1.5 py-0.5`、色條 3px 等)改從 token / 既有元件規格推。數值的唯一住處是 `calendar-geometry.ts`(列高 24 = Tag md 盒高,與 `../Tag/tag.tsx` 的 `TAG_HEIGHT_PX.md` 同值、由閘鎖住;空隙 4、文字內距 8、格線 1、格最小高 61),設成 Calendar 根節點上的元件內變數(名字一律 `--calendar-` 開頭;有哪些變數以 `calendar-geometry.ts` `CALENDAR_GEOMETRY_STYLE` 為準,本處不逐一列舉 —— 逐一列舉會跟著加減漂移),class 一律寫 `p-[var(--calendar-gap)]` 這種形式;只有 Calendar 讀、不隨密度切換 → 元件自己的值,不開 token(`../../tokens/token-system.spec.md` 判斷流程第 0 題)【AI 推導】。閘 `scripts/gates/static/calendar-geometry-invariant.mjs`:Calendar 元件檔(不含範例)的 class 字串出現數字型的內距 / 外距 / 間距 / 寬高 / 最小最大值 / 邊框寬或 `[Npx]` 就紅(工具列 `<nav>` 的按鈕群 `gap-2` 照 `utility-registry.json` canonical_micro_geometry 放行),並核對列高常數與 `TAG_HEIGHT_PX.md` 同值、空隙 = 4、格線 = 1、文字內距與格最小高照算式(格最小高含格線)、class 讀到的 `--calendar-*` 都有設值;畫出來的像素由 `scripts/gates/browser/calendar-month-invariant.mjs` 在瀏覽器量(含「最小高的週:事件列 24、下內距 4」與「容器再矮,事件列與「+N」列仍是 24」)。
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

- **色條 = 字高、圓頭**【BAR(定);**2026-12-02 由 BAR-2PX(定) 取代**,見下方「色條永遠代表來源」;以下保留原紀錄】:user 原話「選 a 字高+圓頭好了，把色條視為字的一部分也一樣是有韻律的，且撐滿的話跟文字的落差有點太大且事件之間的間隔也不明顯」(三個對照版本 A 字高圓頭 / B 撐滿圓頭 / C 撐滿直角是 AI 做的對照圖)。實作:高 = `text-body` 的字級 token `--font-body-size`(14,不寫死)、在 24 的列裡上下置中(上下各 5,相鄰兩條色條之間 4 + 5 + 5 = 14);圓頭 = `rounded-sm`(`../../tokens/radius/radius.css`「短邊 ≤ 10px 用 sm」,寬 4 的 2px 圓角 = 兩端半圓)。世界級:Apple 行事曆 macOS 26 / 27 月檢視有時段事件 = 約一行字高的圓頭短豎條、上下置中(<https://support.apple.com/guide/calendar/symbols-used-in-calendar-symbls/27.0/mac/27>);另一種做法 Cron(2022 官方月檢視圖)撐滿列高(<https://www.cron.com/changelog/2022-01-17-month-view>)。
- **時間灰、標題主色**【TIMECOLOR(定)】:user 選「時間灰、標題主色 (Recommended)」(選項由 AI 提供)。色條已帶顏色(2026-12-01 起是來源色,CLICKUP-BAR),文字不再上色;時間是次要資訊。兩個主題實量對比(2026-11-26 格子不再疊滑過底之後重量,團隊行事曆「設計審查」那一列,`scripts/gates/browser/calendar-month-invariant.mjs` CR):時間字靜止 7.00 / 滑過 6.92(淺色)、12.41 / 11.36(深色);標題 15.13 / 14.69、16.86 / 15.13,都 ≥ 4.5(2026-11-25 格子還疊滑過底時,滑過那一欄是時間 6.73 / 10.14、標題 14.06 / 13.39)。
- **色條永遠代表來源**【CLICKUP-BAR(定)】(2026-12-01 取代 SOURCE-STRIP 的「露一截」):user 依自己對一款專案管理工具行事曆的觀察定(逐字原話與經過在 `./calendar-decision-ledger.spec.md`「user 決定(2026-12-01,BL-161 來源色)」;依據是 user 的觀察,不寫成外部文件的規定)。色條永遠是來源色;設了類別換的是底色:

  | 長相 | 沒設類別 | 設了類別 |
  |---|---|---|
  | 有底色(月格長條、週 / 日全天列與時間格淡底方塊、「+N」清單與議程裡的長條) | 來源色淡底 + 字前面一條來源色條 | 類別色淡底 + 字前面一條來源色條 |
  | 沒有底色(有時段的透明列) | 色條 = 來源色 | 色條 = 來源色(類別不在格子上顯示,詳情看得到) |
  | 事件沒有來源(產品沒用來源) | 照舊:有底色的沒有色條、底 = 類別色或 blue;有時段的色條 = 事件的 `color` → blue | 同左 |

  - **色條的幾何【BAR-2PX(定)】**(2026-12-02 取代 CLICKUP-BAR 形狀列的「撐滿方塊高、寬 4、四角圓」與 BAR(定) 的「字高、上下置中」):有底色的長相(來源色條)與只有色條的有時段列**同一套** —— 寬 2(`--calendar-accent-w`)、離方塊左 / 上 / 下各 2(`--calendar-accent-inset`)、高 = 方塊高 − 4、圓角(`rounded-sm`,寬 2 時兩端半圓);有沒有底色只差在底色。user 2026-12-02(逐字):「我想看一下如果把一律都槓線都改成2px,然後距離底色的左上下都是2px,會長怎樣，包括有時間的事件的槓線也是同樣對齊的規格，所以有事件沒事件只差在底色」;看過示意圖後:「都改這個樣式」。接續段方塊左緣照舊直角(user 2026-12-02「還是維持現狀好了？」),色條照樣內縮。色條內縮後整條落在方塊 4px 圓角裡面,方塊那一層裁不裁都碰不到它,四角左右對稱(user 2026-12-02「圖一這裡的圓角沒有對稱欸」那時色條貼邊撐滿、被方塊圓角裁到;BAR-2PX 之後不再發生,時間格方塊那一層還原成裁切)(量測 `scripts/gates/browser/calendar-month-invariant.mjs` SS1–SS3 / SS6 幾何、SS8 / SS9 左右對稱)。
  - 字的左緣不動:離左 2 + 色條 2 佔方塊左邊那 4、後面接文字自己的左內距 4,第一個字照舊離方塊左緣 `--calendar-text-inset`(8);同一格裡有 / 沒有色條的長條、有時段的透明列,字的起點都在同一條線(`scripts/gates/browser/calendar-month-invariant.mjs` SS4)。週 / 日時間格的高方塊,色條一樣離上下各 2(高 = 方塊高 − 4),字那一欄在色條右邊【AI 推導 / 協調者細節】。
  - 以下組合(M5)都是【AI 推導 / 協調者細節】:畫法 = 畫顏色那一層裡的 flex 子項(`self-stretch`);**畫顏色那一層不能是定位元素** —— 清單列 / 議程列的焦點框往內 2px 畫在外層按鈕上(「焦點框」),那一層鋪滿整列、定位了會整個蓋住它(2026-12-01 規格核對實量,SS5);色條離列邊 2、在焦點框那 2px 帶的內側、與框不重疊,它本身定位也不會蓋住框(2026-12-02 BAR-2PX 規格核對兩面實量:色條設定位 → 框照樣看得見;畫顏色那一層設定位 → 全被蓋、SS5 紅),現行實作色條仍不定位;滑過 / 詳情開著只換底色(step-2,neutral 換 `--secondary-hover`),色條不變;唯讀(`CAT_SUBTLE` / neutral 唯讀)照畫;深色主題用 step-6 的深色那一階(SS1–SS3 兩個主題);中性灰類別 + 有來源 → 灰底 + 來源色條;沒來源的中性灰有時段事件 → 色條 `--color-neutral-9`(照舊);來源沒設色 → 色條 blue(來源清單勾選框的預設色)。
  - 裝飾,讀屏不念(`aria-hidden`)。`renderEventTile` 的自訂內容由產品自己畫,元件不加。
  - 判斷只住 `./calendar-layout.ts` `calendarEventBar`(色條顏色與有底色的長相畫不畫;判定表 `scripts/tests/test-calendar-layout.mjs` S6;接線 S4),底色照舊 `calendarEventColor`。範例「多個來源:會議、任務與公司活動」:「v2.0 上線」與跨週的「上線前程式碼凍結」(紅底 + 綠色條)、「結帳頁改版設計稿」(綠底 + 綠色條)、「下半年規劃日」(藍底 + 藍色條)、有時段的「上線演練」(設了類別,只看到綠色條)。
- 選色條不選圓點:DS 的圓點已被 Badge 的 dot 模式佔用(`../Badge/badge.spec.md`「何時用」「狀態紅點」、同檔「Dot 變體」)。
- 唯讀(`readOnlyEvents` 或單筆 `readOnly`):同色、不帶滑過(`CAT_SUBTLE`),透明列不亮、不是手形。
- 中性灰事件(`color: 'neutral'`,不屬於任何類別,例:全公司的假日)【AI 推導】:`categorical-color.ts` 的 `CAT_EVENT_NEUTRAL`(不進 12 色相的表;放在 categorical-color.ts 是決策總帳 2026-11-25 的 AI 判定)—— 長條 `--secondary` 底 + `--foreground` 字、可點時滑過換它自己的配對 `--secondary-hover`、唯讀只有底與字;色條 `--color-neutral-9`。依據:`../../tokens/color/color.spec.md`「Static Subtle Background」bg-secondary 列(站在這個底上而且可點的,滑過換 `--secondary-hover`)、Tag neutral 同底同字(`../Tag/tag.tsx#tagVariants`)、可點時的滑過先例 FileItem 靜態小膠囊(`../FileItem/file-item.tsx#FileItem`)、色條同 Tag / Avatar neutral solid 的 neutral-9。
- 沒傳 `color` → 所屬來源的顏色(`./calendar-parts.spec.md`「來源」)→ 都沒有才是 blue;傳了認不得的值 = blue(不改用來源色)。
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

- **依格高自動決定**【C3】:可放列數(算式【AI 推導】)k = max(1, ⌊(格高 − 格線 − 上內距 − 日期框高 − 日期到第一列 − 下內距 + 列距) ÷ (列高 + 列距)⌋)(格高 = 量到的格子外框,含自己的底線 1;最後一週沒有底線,照同一式算只是下方多 1px 空白);格高變了(視窗、容器、密度)就重算(ResizeObserver)。剛好放滿不出現「+N」。
- **看最高佔用的車道,不看筆數**【總帳更正 #7】:這一格要的列數 m = 這一格最高佔用的車道序號 + 1。m ≤ k → 全畫;m > k → 車道 0 … k−2 照畫,第 k 列換成「+N」,N = 這一格車道 ≥ k−1 的事件筆數。被換掉的那一列在這一格本來就空著時會出現「+1」【AI 推導】(藏起來的是固定在更高車道的長條,不能挪進空著的那一列);那一列有事件時 N ≥ 2。
- **「+N」那一列**:一律「+N」【C6】(`moreLabel` 可覆寫);與事件同高、無底【C3】;原生 `<button>`(`aria-haspopup="dialog"`、`aria-expanded`);`rounded-md`、靜止透明,滑過 `--neutral-hover`、手形游標;字色 `text-fg-secondary`【AI 推導:改成可點的控件後,文字角色是次要資訊,不動 `--fg-muted` 這個 token(維持 U11)】;字級同事件列 `text-body`【AI 推導】;格內導覽排在這一天的事件之後(「A11y 預設」格內那段);點了開「+N」清單浮層、不新增(格子略過,見「命中區」)。窄時「+N」的字不另換、自訂的長字由產品負責【AI 推導】。
- 舊的「每格最多 3 筆」撤掉;被藏起來的事件從此有路:進格 → 「+N」→ 清單。
- 世界級:Google Calendar 格高決定列數、溢出時最後一列換成「N more」、剛好放滿不出現(<https://calendar.google.com/calendar/embed?src=j7gov1cmnqr9tvg14k621j7t5c%40group.calendar.google.com&src=3haig2m9msslkpf2tn1h56nn9g%40group.calendar.google.com&src=en.usa%23holiday%40group.v.calendar.google.com&src=en.christian%23holiday%40group.v.calendar.google.com&mode=MONTH&dates=20261201%2F20261228&ctz=UTC&hl=en>),「N more」純文字、無底、與事件約同高(<https://calendar.google.com/calendar/embed?src=j7gov1cmnqr9tvg14k621j7t5c%40group.calendar.google.com&src=3haig2m9msslkpf2tn1h56nn9g%40group.calendar.google.com&src=en.usa%23holiday%40group.v.calendar.google.com&mode=MONTH&dates=20261201%2F20261228&ctz=UTC&hl=en>);FullCalendar `dayMaxEventRows: true` 依格高、列數含 +more(<https://fullcalendar.io/docs/dayMaxEventRows>),極窄時只顯示「+2」(<https://github.com/fullcalendar/fullcalendar/blob/main/packages/preact/src/common/MoreLinkContainer.tsx>);MUI X 用 ResizeObserver 量格高、最少 1(<https://github.com/mui/mui-x/blob/master/packages/x-scheduler/src/month-view/MonthView.tsx>)、「n more..」佔一個事件列(<https://github.com/mui/mui-x/blob/master/packages/x-scheduler/src/month-view/month-view-row/MonthViewCell.tsx>);React Big Calendar 依高度、最少 1(<https://github.com/jquense/react-big-calendar/blob/master/src/Month.js>)。

### 焦點框【AI 推導】

格陣裡的事件列、長條、「+N」、自訂方塊外層一律**往外**畫:四周最小淨空(列距 4、格子內距 4)≥ 4 → 往外(`../../../ds-canonical/references/focus-canonical.md`「問題二:畫在外面還是裡面?」;4.00 算放得下)。原本「事件方塊之間 2px → 往內」隨列距改 4 失效。「+N」清單浮層裡的列往內:第一列貼著內文捲動區的頂邊(標題列在捲動區外、body 頂部 0【Q4(定)】)→ 淨空 0。`readOnlyDates` 時焦點在格子本身、格與格零間距 → 維持往內。

---

## 「+N」清單浮層

**內容**:**當天全部事件**(含格內已畫出來的),與格內同樣式、同互動,順序同「格內排序」;清單 `role="list"`。跨日事件在清單裡是一列,這一天之前 / 之後還有的那一端直角【AI 推導:依 Q3(定)「一律」】。唯讀事件照樣列出(清單的目的是讓藏起來的事件看得到),列是純文字、不可點【AI 推導】。世界級:Google Calendar 疊在格上列出當天全部(<https://calendar.google.com/calendar/embed?src=j7gov1cmnqr9tvg14k621j7t5c%40group.calendar.google.com&src=3haig2m9msslkpf2tn1h56nn9g%40group.calendar.google.com&src=en.usa%23holiday%40group.v.calendar.google.com&mode=MONTH&dates=20261201%2F20261228&ctz=UTC&hl=en>)、FullCalendar 預設 popover 列出當天全部(<https://fullcalendar.io/docs/moreLinkClick>)。

**外殼**:消費 `PopoverContent` / `PopoverHeader` / `PopoverTitle` / `PopoverBody`,不手刻浮層標題列(M23;CI 由 `scripts/gates/browser/calendar-month-invariant.mjs` 在瀏覽器裡找清單的 `[data-slot="surface-header"]`(`PopoverHeader` 才有),找不到 = 儀器失效 exit 1,另量 ML-head;寫入當下另有 hook `lib/_overlay_handcraft.sh` 第 1 條擋手刻標題列 —— 2026-12-11 前這裡寫「閘 R9」,但 R9 只看 `*.stories.tsx`,守不到本元件)。標題文字 = 日期 + 星期,`Intl` 跟 `locale` 走(zh-TW `{ month: 'long', day: 'numeric', weekday: 'short' }` =「7月15日 週三」;月日與星期之間有沒有空白隨瀏覽器的 ICU 版本變,範例與閘不寫死這串字)【AI 推導】;`PopoverTitle` 自動接 `aria-labelledby`。

**位置 = 展開型**【Q2(定)、Q2b(定)】:定位依據是那一格的外框(不是「+N」那顆鈕);**浮層中心 = 格子中心(水平 + 垂直)**,蓋在那一格上;碰到視窗邊推回、留 8(`collisionPadding`);寬 ≥ 格寬(= max(格寬, Popover 預設寬))【寬的取法 AI 推導】;關閉後焦點回「+N」。這是 Popover 規格的「展開型」例外(`../Popover/popover.spec.md`「蓋在錨點上(展開型)」,用 `PopoverContent` 的 `coverAnchor`),不套「與觸發點隔 8」與「align 跟著觸發點位置」兩條;位置與可用高(視窗高 − 上下各 8)由浮層幾何 SSOT 算(`../../tokens/elevation/elevation.spec.md`「浮層高度上限」)。世界級:Google Calendar 疊在該格上、水平置中、寬大於格(<https://calendar.google.com/calendar/embed?src=j7gov1cmnqr9tvg14k621j7t5c%40group.calendar.google.com&src=3haig2m9msslkpf2tn1h56nn9g%40group.calendar.google.com&src=en.usa%23holiday%40group.v.calendar.google.com&mode=MONTH&dates=20261201%2F20261228&ctz=UTC&hl=en>);Toast UI 水平置中、頂端對齊格子、寬 max(格寬 + 10, 280)(<https://github.com/nhn/tui.calendar/blob/main/apps/calendar/src/components/dayGridMonth/gridCell.tsx>);MUI X 蓋在格上、對齊按鈕左上(<https://github.com/mui/mui-x/blob/master/packages/x-scheduler/src/internals/components/more-events-popover/MoreEventsPopover.tsx>)。

**標題列與內距**【Q4(定)、總帳更正 #1】:照決策卡做法 —— 標題列 = 標準 `PopoverHeader`(SurfaceHeader;標準密度 45 = 標題行高 21 + 上下 `--layout-space-tight` 12)、內建 ×;**標題列底下不畫分隔線、body 頂部 0**:標題到頂部(12)= 標題到第一筆(12),這一段只由標題列的下內距給(`../AgentPanel/agent-decision-card.spec.md`「8. AgentDecisionCard(決策卡)」;`../../tokens/layoutSpace/layoutSpace.spec.md` 規則 2「適用範圍與量法三點」(2));最後一筆到底 = 12(`../../tokens/layoutSpace/layoutSpace.spec.md` 規則 4 列號對照第 4 列 = 總原則 ③ 第 1 條預設:容器不擋頁面、高度貼著內容 → 與頂部同值);**左右 16**(`--layout-space-loose`,SurfaceBody 預設;列的前緣因此對齊標題左緣)。世界級:Google Calendar 標題是星期 + 日期 + Close(<https://calendar.google.com/calendar/embed?src=j7gov1cmnqr9tvg14k621j7t5c%40group.calendar.google.com&src=3haig2m9msslkpf2tn1h56nn9g%40group.calendar.google.com&src=en.usa%23holiday%40group.v.calendar.google.com&mode=MONTH&dates=20261201%2F20261228&ctz=UTC&hl=en>);Toast UI 的標題列在捲動區外(<https://github.com/nhn/tui.calendar/blob/main/apps/calendar/src/components/dayGridMonth/gridCell.tsx>)、Syncfusion 也是(<https://cdn.jsdelivr.net/npm/@syncfusion/ej2-schedule/styles/material.css>)。

**列距 4**【Q4b(定)】:清單是上 12 / 列與列 4 / 下 12。列距跟格子裡一樣是 4,理由是 user 原話:「這邊比較是例外吧？為了要跟格子裡的視覺語言一致，所以筆距保持跟格子裡一樣比較合理吧」。4 = 本元件定的縫,照 `../../tokens/layoutSpace/layoutSpace.spec.md` 總原則 ③ 第 3 條仍是一串 → 上下照預設 12、不比縫窄(2026-12-05 改寫前,舊的韻律規則要「上 = 列與列 = 下」,這裡才寫成例外;2026-12-06 前寫「4 不是版面間距 → 不算一串」;值都不變)。列距 4 只住本檔。

**高度與捲動**【C9】:實際高 = min(可用高, 上限)。上限預設取「最後一列只露一半」(半列原則:上限 = 標題列 + N × (列高 + 列距) + 0.5 × 列高;body 頂部 0、底部內距在捲動區裡只有捲到底才看得到【AI 推導】(通用規則 → `../ScrollArea/scroll-area.spec.md`「捲動區撐到邊界」)),**N = 9**【MORE-CAP(定):user 2026-11-26 決策卡點選「維持 9 列」;數值的由來是 AI 推導 —— 取 DS 清單型浮層單行列的同一個 N(`../../tokens/elevation/overlay-geometry.ts` `OVERLAY_LIST_ROWS.single`,由來是最接近改前寫死的 300px);標準密度上限 = 框 2 + 標題列 45 + 9 ×(24 + 4)+ 12 = 311px;對照 Google Calendar 的 480 ≈ N = 15(479px);常數 `calendar-more-list.tsx` `CALENDAR_MORE_LIST_ROWS`】;`moreListMaxHeight`(數字 px 或字串)只能往更矮調,與 `PopoverContent` 的 `maxHeight` 同一個契約(公式 `../../tokens/elevation/overlay-geometry.ts` `capHeight`)。**標題列固定、只有清單捲**:標題列不縮、不被捲走,內容在內文區頂邊被裁、不會滑到標題列底下(`../../patterns/overlay-surface/overlay-surface.spec.md`「Viewport-aware scroll chain invariant」)。世界級:Google Calendar 清單容器 max-height 480 自捲(結構,<https://calendar.google.com/calendar/embed?src=j7gov1cmnqr9tvg14k621j7t5c%40group.calendar.google.com&src=3haig2m9msslkpf2tn1h56nn9g%40group.calendar.google.com&src=en.usa%23holiday%40group.v.calendar.google.com&src=en.uk%23holiday%40group.v.calendar.google.com&mode=MONTH&dates=20261201%2F20261228&ctz=UTC&hl=en>);Syncfusion 內容 max-height 150 自捲、標題列在捲動區外(<https://cdn.jsdelivr.net/npm/@syncfusion/ej2-schedule/styles/material.css>);反例 MUI X 標題跟著捲(讀原始碼推得,<https://github.com/mui/material-ui/blob/master/packages/mui-material/src/Popover/Popover.js>)。

**鍵盤與焦點**:清單裡可點的事件列是原生 `<button>`(不在格陣裡,沒有 gridcell 的限制)【AI 推導】,所以開啟時焦點落在第一筆事件(DS 規則:body 第一個表單控件,`../Popover/popover.spec.md`「A11y 預設」);整張都是唯讀事件時落在浮層容器本身,讀屏念出標題日期。`Tab` 在浮層裡繞圈;`Esc` 關清單、焦點回「+N」;點外面關清單、焦點留在點的地方(`../../../ds-canonical/references/keyboard-model-canonical.md`「關了之後焦點去哪」)。清單開著時格子變高(視窗、容器、密度)、那一格不再溢出、「+N」不畫:清單留著,關掉時焦點回這一天的日期停靠點(「+N」已不在)【AI 推導】。MUI X 的 More Events 浮層也是 Esc 關(<https://github.com/mui/mui-x/blob/master/docs/data/scheduler/accessibility/accessibility.md>)。

**點清單裡的事件**【C4、總帳更正 #4】:**在旁邊再開詳情浮層,清單留著**;被點那一列在詳情開著時維持它自己的滑過色【AI 推導】。`eventDetail` 與 `onEventClick` 兩條路都一樣:清單不先關,`onEventClick` 帶 `{ anchor }` = 被點的那一列;**產品用 DS 浮層(`Popover` 等)、錨在那一列上**時,那個浮層算清單那一層的內部,點它、點它裡面欄位自己的浮層都不關清單(判準與做法:`../../lib/overlay-nesting.ts`「從這一層開出來的另一層」—— 錨點在清單裡、而且比清單晚開;規則住 `../../patterns/overlay-surface/overlay-surface.spec.md`「A11y 預設」的「Esc / 點外面關閉」條);產品用非 DS 的浮層(直接用 Radix 或別的套件)時清單會被關 —— 沒登記的浮層一律不算子層(`overlay-nesting.ts` 檔頭註解「寧可多關,不可不關」),寫在 `onEventClick` 的說明裡。內建詳情的錨點元素就是那一列(上下取那一列、左右取清單外框,見「事件詳情浮層」位置)。Esc 一次關一層。浮層疊浮層的總則:`../Popover/popover.spec.md`「禁止事項」(少用、不寫死層數【C4b】)。世界級:Google Calendar 從 overview 點事件,詳情緊貼 overview 旁、overview 保留、Esc 一次只關最上層(<https://calendar.google.com/calendar/embed?src=j7gov1cmnqr9tvg14k621j7t5c%40group.calendar.google.com&src=3haig2m9msslkpf2tn1h56nn9g%40group.calendar.google.com&src=en.usa%23holiday%40group.v.calendar.google.com&mode=MONTH&dates=20261201%2F20261228&ctz=UTC&hl=en>);Toast UI 兩層並存(<https://github.com/nhn/tui.calendar/blob/main/apps/calendar/src/slices/popup.ts>);Syncfusion 從 more 浮層點不關 more(<https://github.com/syncfusion/ej2-javascript-ui-controls/blob/master/controls/schedule/src/schedule/popups/quick-popups.ts>);MUI X dialog 在旁邊、浮層留在後面(<https://github.com/mui/mui-x/blob/master/docs/data/scheduler/accessibility/accessibility.md>)。反面教材:FullCalendar 與 React Big Calendar 的 more 浮層一遇到外部 mousedown 就關,開發者自己的詳情一被點,清單就關(<https://github.com/fullcalendar/fullcalendar/blob/main/packages/preact/src/common/MorePopover.tsx>、<https://github.com/jquense/react-big-calendar/blob/master/src/Month.js>)。

## 事件詳情浮層

**定位**【C7、Q5(定)】:閱讀為主、偶爾就地改一欄 —— 正是 `../InlineEdit/inline-edit.spec.md`「何時用」「detail pane metadata 就地編輯」「這個值大部分時間是被閱讀的,偶爾才編輯」;同檔「何時不用」「多欄位一次編輯 → 用表單(進入一次編輯全部欄位)」講的是一次進入編輯全部欄位的表單,不適用這裡。所以詳情浮層由 `Field` 組成,可編輯的欄位走 `InlineEdit`;「全天」是自己一個 Field(開關),**只能看時不畫**(時間那欄的寫法已分得出全天:全天只寫日期,有時段寫到幾點)【ALLDAY-VIEW(定),原話見 `./calendar-decision-ledger.spec.md`】。這不是「內容多」:內容多 = 要一次填寫多個欄位(表單)或篩選資料(`../Popover/popover.spec.md`「禁止事項」)。世界級:Notion Calendar 在面板就地改欄位(<https://www.notion.com/help/manage-your-calendars-and-events>)、MUI X 點事件開對話框直接改、有全天開關(官方文件「Click any event in the demo below to open the dialog. From there you can edit the event details or delete it.」「General: title, start/end date and time, all-day toggle, resource and color selectors, and description.」,<https://mui.com/x/react-scheduler/event-calendar/editing/>;2026-11-26 前引的 `dialog-utils.ts` 只算浮層位置、不支持這句,已換)、Apple 打開事件後直接改時間地點(<https://support.apple.com/guide/calendar/add-modify-or-delete-events-icalwr13-events/27.0/mac/27>)。反例:Google Calendar 要按 Edit event 進編輯再存(<https://support.google.com/calendar/answer/72143?hl=en&co=GENIE.Platform%3DDesktop>)、Outlook 選事件後按 Edit(<https://support.microsoft.com/en-US/outlook/create-modify-or-delete-a-meeting-request-or-appointment-in-outlook-on-the-web>)。

**外殼**:`PopoverContent`(非 modal)+ `PopoverHeader` + `PopoverBody`;寬用 Popover 預設,不夠才傳 `width` 數字,不新增寬度檔位(2026-12-08 起訖拆成兩列後回到預設,見下方「寬」)。字級吃整頁預設字級 14px【F1(定)】,欄位的字由 Field / InlineEdit 自帶。**本元件的客製(2026-11-27 user 定,只寫在這裡,不改 Popover / overlay-surface 通則、不套回其他元件)**:user(逐字,問句)「…用不著把所有客製化的部分都push 回main component吧？也用不著每次都要把客製化的原則都套回所有元件吧？…如果要客製化的部分是很niche的，其實用不著推回主幹吧？⏎而且第二題基於上述，也不是沒有不能變更架構的空間吧？」→ 照辦;值的來源見交接資料夾 `notes/decisions/decide152-answers.md`「留白草案第 2 輪」「第 3 輪」「2026-11-27 晚」,偏離通則的每一處在程式碼寫 `@layout-space-magic-ok:` 理由。版面間距大檔、欄與欄 `tight`、標題列不畫底線三件是 user 在 152 決策頁第 3 題自己提的(逐字,問句)「針對這種就地編輯的詳情 popover,對此 popover 開 layout space 的 lg mode⏎field之間的間距是 tight,其他間距都按照規範，然後把header下底線拿掉⏎針對這種情境客製化成這樣,如何？」;user 2026-11-28(逐字節錄)「…行事曆詳情確實是我確認也覺得沒問題的…」(2026-11-28 前本段把大檔寫成「T1 甲大密度,AI 建議、user「我沒回應的就是沒有意見」」、欄距寫成「T2 照 AI 建議」,寫低了)。**內距**(版面間距大檔,兩種密度相同):外殼內一層 `data-layout-space="lg"`(只動版面間距一軸,按鈕與欄位大小照頁面密度 —— `../../tokens/density/density.spec.md`「Canonical 情境 3 — 局部覆蓋」;浮層根元素本身只准鎖 md,閘 `scripts/gates/browser/overlay-density-lock-invariant.mjs` L2)【第 3 題 user 提法,見上;留白草案 T1 甲照這個提法】;標題字底 → 第一欄標籤頂 = `loose`(24),只由標題列下內距給、內文頂 0【user「詳情感覺可以照你建議」;通則規則 2 是 `tight`】;欄與欄 = `tight`(16)【第 3 題 user 提法,見上;本元件客製,不是 FieldGroup 通則(一律 `loose`,`../Field/field-group.spec.md`)的例外】;最後一欄 → 底 = `tight`(16)【T5 甲 16,AI 建議;通則規則 4 hug 是「與頂部同值」,閘 `scripts/gates/browser/layout-body-edges-invariant.mjs` 例外帳 `calendar-event-detail-bottom-tight`】;左右 `loose`(24);垂直排的就地編輯框外伸 `--field-bleed`(13)進這 24 裡(`../Field/field.spec.md`「閱讀情境」容器內距 ≥ `--field-bleed`)。

**標題列**【DT-TITLE(定)】:跟一般浮層一樣 —— 標準 `PopoverHeader` + `PopoverTitle` 放**事件名稱**,可改與只能看都一樣,不在標題列就地編輯。**本元件客製(2026-11-27)**:標題字 16(`text-body-lg font-medium`,同 Dialog / Sheet 標題;通則 `../Popover/popover.spec.md`「Title typography canonical」14 不動)—— user(問句)「但我也想知道詳情的標頭標題是否應該大一點？跟modal的標頭那種標題一樣大？」、「這個變大的標題會與右邊的操作項目垂直置中嗎？然後標題的上邊距是tight,距離下方field是loose?」→ 定「1. 照你建議」;右側按鈕佔位跟著改成標題那一行的高 24(`../../patterns/overlay-surface/overlay-chrome-sizing.spec.md`「可編輯標題的標題列」「slot = 標題那一行的高」,= Dialog 那一級)→ ⋯ / × 中線 = 標題中線(閘 DT-center);標題列**不畫底線**(152 決策頁第 3 題 user 提法「…然後把header下底線拿掉…」,原話見上方「外殼」;留白草案 T3 user 問「為何不能維持原本的結構單純把分隔線隱藏起來就好？」,第 3 輪 AI 評估改結構、user「詳情感覺可以照你建議」)。標題列高兩種密度相同 = 上 `tight` 16 + 一行標題 24 + 下 `loose` 24 = 64(2026-11-27 前:14px 標題、上下 tight + 分隔線 = 45 + 1;更早標題列放 sm 就地編輯框,52 / 56)。浮層的名字 = 事件名稱(`PopoverTitle` 自動接 `aria-labelledby`)。可改時改名字的地方是內文第一欄「標題」(見下表),**提交後**標題列與浮層名字才換成新名稱;編輯中照舊顯示已存的名稱【AI 推導】。可改時名稱會出現兩次(標題列 + 「標題」欄,浮層多一欄的高)—— 研究回報時已告知 user。user 原話(逐字):第 1 輪「Calendar 詳情的標題編輯不要做在 header,直接多一個 field 就好了吧？」(問句);第 2 輪「為何不能維持原本 popover的樣子？然後header標題一律放事件名稱,可編輯的話才在body出現事件編輯的 field,這樣如何？」(問句);拍板「標題放哪確認可以照我提的做法就照做」。標題清空後提交 = 還原原值。標題列操作位(〔操作〕〔分隔線〕〔×〕)放 `eventDetail.actions(event)` 的內容;刪除這類破壞性動作預設收進「⋯」選單(`../../patterns/action-bar/action-bar.spec.md`「業務操作」「danger 可見性」),刪除後給復原(Toast 的 action,`../Toast/toast.spec.md`「何時用」)—— 範例的示範殼這樣做;`actions` 是產品的操作位,元件不強制放什麼【DT-DELETE(定)】;沒有「儲存」鈕、沒有 footer(每個欄位自己提交)。

**內文欄位**(**垂直排**:`Field` + `FieldLabel`、標籤在上(Field 預設方向),包在一個 `FieldGroup` 裡)【由 Field 組成、可編輯欄位走 InlineEdit、全天自己一個 Field = Q5(定);垂直排 = FIELD-ORIENT(定);有哪些欄位、各欄平常 / 編輯的長相 = AI 推導,除非另標】。組裡有就地編輯 = **閱讀情境**(標籤次要色、垂直排框外伸、同組同高),規則與理由的唯一住所是 `../Field/field.spec.md`「閱讀情境」,本元件不另寫。同一組不混放純顯示與就地編輯:不能改的值一律 `InlineEdit editable={false}`(`../InlineEdit/inline-edit.spec.md`「editable 閘」、同檔「何時不用」)。

| 欄位 | 平常 | 編輯 | 依據 |
|---|---|---|---|
| 標題 | 文字(事件名稱);**可改時才列**、排第一;只能看時不列(名稱已在標題列,同「全天」只能看時不畫) | InlineEdit 預設 `<Input>`;提交後標題列跟著換;清空提交 = 還原原值 | 可改時才列、只能看時不列 = 【DT-TITLE(定)】;排第一、提交後才換、清空 = 還原、標籤字 `labels.detailTitle` 預設「標題」=【AI 推導】;`../InlineEdit/inline-edit.spec.md`「何時用」「標題就地編輯」 |
| 開始 | 一行字:`DatePicker` 檢視(`mode="view"`);全天只寫日期、有時段寫到幾點。日期段 = DatePicker 的預設日期寫法(兩位數月日;產品可用 `eventDateFormat` 換,見表下「日期段格式」)、時間段 = 月格同一份 `eventTimeFormat`(預設 zh-TW「上午10:00」)—— 例「2026/07/15 上午10:00」、全天「2026/07/15」【DATE-TIME(定)2026-11-26:日期一律補零、時間 12 / 24 跟語系】 | InlineEdit → 一個 `DatePicker`,有時段時加 `showTime`(按「確定」才交回);**改開始 = 整筆移過去、長度不變**(結束跟著移;全天 = 天數不變) | 拆成兩列 = user 2026-12-08(BL-353)「popover內我覺得好像可以把起訖拆開」(參考做法:起訖拆兩列、全部用窄寬);**各自一個 Field**,不是一個 Field 兩列:`../Field/field.spec.md` 一個 Field 只有一個控件槽(`FieldContext` 一個 id,標籤只指一個控件),`../DatePicker/date-picker.spec.md` 的 `DatePicker.Range` 只有橫排兩端一種排法(上下兩列要新增一種排法)【AI 推導】;改開始整筆移 =【DT-START-SHIFT(定)】user 2026-12-12 對「改了開始時間,結束時間怎麼跟」(甲 = 整筆移 / 乙 = 結束不動)回(逐字)「在行事曆這個情境確實可以照你建議，但整筆一起移不見得適用所有情境，所以整筆一起移比較像是為了行事曆這種有議程事件的特殊設計？」:前半句「在行事曆這個情境確實可以照你建議」= 同意甲,後半句是範圍 —— **整筆移只適用行事曆事件**:事件的長度是它本身的一部分(一場一小時的會議改時段還是一小時),改開始 = 改期;一般日期區間(`DatePicker.Range`、DataTable 篩選的日期區間)兩端是各自獨立的界線,照 `../DatePicker/date-picker.spec.md`「不可選日期」Range 那條與「驗證」Range mode 那條(選開始時晚於結束的日子不可選、另一端不動),不外推。依據是主流行事曆產品的做法,不是「行事曆都這樣」:Outlook 增益集 API「If the `setAsync` method is called on the start property, the `end` property will be adjusted to maintain the duration of the appointment as previously set.」(<https://learn.microsoft.com/en-us/javascript/api/outlook/office.time>);同為排程類的 MUI X Scheduler 是另一派:只改開始、結束不動(<https://github.com/mui/mui-x/blob/7d519f393030491ca035d9cea95da98258b6b47e/packages/x-scheduler/src/internals/components/event-dialog/EventDialog.test.tsx#L303-L320>「should keep the untouched end byte-identical when only the start date is edited」);看和改同一種寫法(Calendar 傳給 `DatePicker` 的 `formatOptions`) |
| 結束 | 同「開始」(全天 = 最後一天,含) | 同「開始」;**只改結束**,日曆把開始日之前畫成不可選(`disabledDate`);同一天選了比開始早的時刻 → 按「確定」不提交、**留在編輯中**:結束欄紅框(DatePicker `error`)+ 欄下一句「結束不能早於開始」(`labels.detailErrorEndBeforeStart`);改成不早於開始再按「確定」才提交;Esc = 取消、回到原值;帶著錯的值離開(點外面)= 不交回、回到原值【這一小句 AI 推導:InlineEdit 點外面一律結算】 | 開始日之前不可選 = `DatePicker.Range` 的既有規則(`../DatePicker/date-picker.spec.md` showTime 行為「Range cell disable」:選結束時早於開始的日子不可選);DatePicker 沒有停用時刻的參數,同一天早於開始的時刻只能走錯誤態。錯誤態 = `../InlineEdit/inline-edit.spec.md`「驗證」:「若 edit 態需要驗證,consumer 透過 `renderEdit` 傳入帶 `error` 的 Field 控件,並在 `onCommit` 做值檢查（reject 時可不呼叫真正的資料更新）」;`../Field/form-validation.spec.md`「驗證分層」:「兩者都透過 `error` prop / Field context 的 `invalid` 呈現,視覺上一致(紅框 + error message)」、「error border 紅色之外必有文字訊息(WCAG 1.4.1 不僅靠顏色)」(2026-12-08 規格核對 M7);錯誤說明畫在 Field 的錯誤區(同 LinkInput 的 `registerControlError`,離開編輯即收回)。結束早於開始就擋下不交回 = 上述 `../InlineEdit/inline-edit.spec.md`「驗證」那一句(reject 時不呼叫真正的資料更新);世界級同樣擋:MUI X「an invalid, unparseable, or inverted range blocks the save.」(<https://mui.com/x/react-scheduler/components/event-dialog/>)、Outlook 增益集 API 把結束時間設得比開始早會回錯誤 `InvalidEndTime`「The appointment end time is before the appointment start time.」(<https://learn.microsoft.com/en-us/javascript/api/outlook/office.time?view=outlook-js-1.11>,2026-12-12 讀);全天的 `end` 不含、這一欄的日期含 → 進出換算一天(`calendar-layout.ts` `detailRangeOf` / `startChangePatch` / `endChangePatch`) |
| 全天 | 可改時 `Switch`,**直接切換**(不走 InlineEdit 的檢視 / 編輯兩態);**只能看時不畫**(`isEditable(event)` 回 false:整個 Field 不渲染,讀屏與 `Tab` 順序跟著少一欄、不留空位) | 同左 | 【Q5(定)】自己一個 Field;直接切換:出處 = `../Switch/switch.spec.md`「定位」「Switch 是**即時套用的布林開關**——切換即生效」,DS 就地編輯對 boolean 的既有規則也是 direct toggle(`../DataTable/data-table.spec.md`「Inline Edit — per-column opt-in」boolean 列);世界級:Atlassian toggle「Toggles should never require people to press a button to apply the settings.」(<https://atlassian.design/components/toggle/usage>)、Carbon toggle「Ideal for settings or preferences that can be immediately applied.」(<https://carbondesignsystem.com/components/toggle/usage/>)(兩家 2026-12-12 讀);只能看時不畫【ALLDAY-VIEW(定)】:開始 / 結束的寫法已分得出全天(全天只寫日期,有時段寫到幾點,見上兩列),原話見 `./calendar-decision-ledger.spec.md` |
| 地點 | 文字;空值顯示「加上地點…」 | InlineEdit 預設 `<Input>` | `inline-edit.spec.md`「空值」 |
| 說明 | 多行文字;空值顯示「加上說明…」 | InlineEdit `multiline` | `inline-edit.spec.md`「型別化 view + 多行 + 鍵盤 SSOT」 |
| 類別 | 類別 Tag(字 = 類別名、色 = 類別色;`Select` 檢視 `display="tag"`);空值顯示「選擇類別…」 | InlineEdit → `Select`(`display="tag"`,選項帶類別色 = `SelectOption.tagVariant`);選了 → `categoryId` 與 `color` 一起交回 | 【COLORFIELD(定)】欄名「類別」、產品傳 `{ id, name, color }` 清單、沒傳就不顯示;`color` 一起換【AI 推導:月格畫的是 `event.color`,同一下換才不會一筆事件兩種顏色】;不用圓點(Badge dot 已佔用) |
| 額外 | `eventDetail.renderExtra(event)` | 產品自己放 | 例:與會者、會議連結、任務的截止日 / 負責人 / 狀態;放在同一個 FieldGroup 裡(同一個閱讀情境範圍),用 `Field` + `InlineEdit` 組成 |

欄位順序 = 上表由上而下(標題 → 開始 → 結束 → 全天 → 地點 → 說明 → 類別 → 額外)【AI 推導,含標題排第一】;只能看時少「標題」(【DT-TITLE(定)】)與「全天」(【ALLDAY-VIEW(定)】),其餘順序不變。

**挑欄位 `eventDetail.fields(event)`**(2026-12-08 BL-353;user「詳情的部分照你建議選a讓產品挑要顯示哪些」):產品依事件回要哪幾個內建欄位 —— `'title'`(標題)/ `'start'`(開始)/ `'end'`(結束)/ `'allDay'` / `'location'` / `'description'` / `'category'`(值 = 本元件既有的欄位名:`data-calendar-detail-field` 與上表的欄;`start` / `end` 同時是事件資料本來的欄位名 `CalendarEvent.start` / `.end`)。欄名「開始」「結束」(`labels.detailStart` / `detailEnd` 預設字,`./calendar-props.tsx`)= DS 裡同一對概念既有的字:`DatePicker.Range` 兩端預設字「開始日期 / 結束日期」(`../DatePicker/date-picker.spec.md`「DatePicker.Range」「API」`placeholder` 那行註解、`../DatePicker/date-picker.tsx` `rangeStartPlaceholder` / `rangeEndPlaceholder`),去掉「日期」是因為這兩欄有時段時還寫到幾點;**不傳或回 `undefined` = 全部**,回 `[]` = 一個內建欄位都不要(只剩「額外」)。清單只決定有沒有、不決定順序,順序照上表【AI 推導:user 原話只要「挑要顯示哪些」;順序固定,同一個月曆裡會議與任務的欄位不會換位置,「開始」「結束」也不會被排反】;世界級先例:Stripe Payment Element 的 `fields` 每一欄只收「收不收」的值(`never` / `auto`,姓名另有 `always`),沒有排序參數 —— 排序參數只給付款方式另一個 `paymentMethodOrder`(<https://docs.stripe.com/js/elements_object/create_payment_element>,2026-12-12 讀);各欄自己的規則照舊(只能看時不列標題與全天、空的不列、沒傳 `categories` 沒有類別)。產品自己的欄位一律接在 `renderExtra`(同一個 FieldGroup、排在最後)。每次打開詳情問一次,同一個月曆裡會議與任務可以不同(例:任務只留 `['title', 'description']`,截止日 / 負責人 / 狀態用 `renderExtra` 放;展示「任務用內建詳情」)。世界級與命名見「API」命名表 `eventDetail.fields` 列。閘 `scripts/gates/browser/calendar-month-invariant.mjs` DT-fields。

**寬** = 360(`PopoverContent` 的 `width` 數字 = 常數 `CALENDAR_EVENT_DETAIL_WIDTH_PX`,`./calendar-geometry.ts`;`../Popover/popover.spec.md`「寬度」的數字固定寬;只在本元件傳,Popover 的預設 288 與寬度檔位不動)【DT-WIDTH-360(定),2026-12-09 user 看了起訖拆兩列後 288 的詳情:「詳情的寬度又變得太小，感覺比例很怪不美觀，給我一個合適寬」,再問「還是詳情先選360？」】。起訖拆成兩列後一列只有一端,編輯中的「2026/07/05 上午10:00」(約 143)在內容寬裡放得下(閘 `scripts/gates/browser/calendar-month-invariant.mjs` DT-time-fit:標準 / 寬鬆密度,編輯中開始與結束各自不被裁,訊息印要的寬與分到的寬;DT-width:浮層寬 = 360)。浮層寬不隨編輯或全天切換變;視窗不夠寬時照浮層通則縮(Popover 的寬夾在 `OVERLAY_VIEWPORT_MAX_WIDTH` = `calc(100vw - 2rem)`,`../../tokens/elevation/overlay-geometry.ts`)。沿革(`./calendar-decision-ledger.spec.md`):2026-12-08 前是 27rem = 432(同一個常數 `CALENDAR_EVENT_DETAIL_WIDTH_PX`,2026-12-08 刪、2026-12-09 以 360 加回),為了讓一列的 `DatePicker.Range showTime` 兩端不被裁 —— 決策 DETAIL-WIDTH(定)416 與 DT-CUSTOM(定)的寬 432 由 DT-SPLIT(定)取代;2026-12-08 到 12-09 的 **寬** = Popover 預設 18rem = 288(DT-SPLIT(定)「寬回到 Popover 預設 288」,user「popover內我覺得好像可以把起訖拆開」,參考做法「起訖拆兩列、全部用窄寬」),由本條 DT-WIDTH-360(定)取代。

- **日期段格式 `eventDateFormat`**(2026-11-29 BL-069 產品回報:英文介面、平台日期統一「2026/11/30」,原文交接資料夾 `notes/consumer-feedback/2026-11-29-workspace-calendar-detail-date-format.md`;形狀、套用範圍與下列細節都是【AI 推導】;名字過 AGENTS.md「命名 3 重 test」,見本條下表):值與 DatePicker 同一組 `DateFormatOptions`(`formatOptions` + `locale` + 日期段寫法函式 `format`),產品給 DatePicker 的那一份原樣傳進來。**套用**:開始 / 結束兩欄平常與編輯中的字、編輯中 `DatePicker` 的語系(日曆面的週起始日仍跟格陣)、議程裡滿 24 小時的有時段事件的起訖日期時刻(`./calendar-views.spec.md`「議程」,本來就與這兩欄同一份寫法)。**不套用**:工具列標題、星期名、議程左欄日期(「7月15日 週三」這種標題寫法,同「+N」清單標題)、讀屏名稱裡的日期 —— 跟 `locale` 走。`formatOptions` 只取日期欄位(年 / 月 / 日 / 星期 / 紀元,或 `dateStyle`),時間段照 `eventTimeFormat`、時區欄位不收(格子與時間字一律瀏覽器時區);`locale` 管整串字(同一個 Intl 格式化器排日期與時間);議程裡起訖寫成一段區間的那幾列,連接字也跟它(zh-TW 跨日寫「至」)。一邊寫 `dateStyle` / `timeStyle`、另一邊寫欄位時,另一邊改成 short 的 style(Intl 不准混寫;時間段保留 `hour12` / `hourCycle`)。`format`(函式,2026-12-01 BL-095)= 日期段整段由它寫、`formatOptions` 的日期欄位不再作用,時間段、日期與時間之間的字、區間連接字仍照 `locale`(規則同 `../DatePicker/date-picker.spec.md`「格式化」日期段寫法)。沒傳 = 改前的寫法(en-US:開始欄「07/15/2026, 10:30」、結束欄「07/15/2026, 11:30」);例:英文介面、平台統一 2026/07/15 → `eventDateFormat={{ locale: 'en-US', format: 寫成 2026/07/15 的函式 }}` + 24 小時的 `eventTimeFormat` → 開始欄「2026/07/15, 10:30」、結束欄「2026/07/15, 11:30」;全天跨日的開始欄「2026/07/08」、結束欄「2026/07/09」(2026-12-08 實量;2026-12-01 前只能借 `locale: 'zh-TW'`,連接字跟著變成「至」、編輯中的日期選擇也是 zh-TW —— BL-095)。閘 `scripts/gates/browser/calendar-month-invariant.mjs` DF1(沒傳)/ DF2(有傳,詳情實量);`scripts/tools/date-segment-format-invariant.mjs` FN-CAL / CAL-WIRE(議程那幾列沒有中文、詳情接線)。

  | 名字 | ① 既有 DS 詞彙 | ② 世界級 | ③ 同字別義 |
  |---|---|---|---|
  | `eventDateFormat` | 同本元件 `eventTimeFormat`(事件 + 部位 + `Format`,前者管時間段、這個管日期段);值的型別 = DatePicker 匯出的 `DateFormatOptions`(`formatOptions` + `locale` + `format`,`../DatePicker/date-picker.tsx#DateFormatOptions`),產品給 DatePicker 的那一份可原樣傳 | 日期 / 時間格式成對的參數:Syncfusion Schedule `dateFormat`「It is also possible to manually set specific date format by using the `dateFormat` property.」與 `timeFormat`(<https://github.com/syncfusion/ej2-javascript-ui-controls/blob/master/controls/schedule/src/schedule/base/schedule.ts>),編輯視窗的日期欄也讀它(<https://github.com/syncfusion/ej2-javascript-ui-controls/blob/master/controls/schedule/src/schedule/popups/event-window.ts>);Mobiscroll Eventcalendar `dateFormat`「The format for parsed and displayed dates:」與 `timeFormat`(<https://mobiscroll.com/docs/react/eventcalendar/api>);值用 Intl 選項同 FullCalendar「Date formatting configs have the same properties as the native DateTimeFormat」(<https://fullcalendar.io/docs/date-formatting>) | 無:`eventDateFormat` 在 DS 0 處;`dateFormat` 只在 `../DatePicker/date-picker.tsx` 的 v1 限制註解(將來打字解析的樣式字串,不是公開參數) |

- **切換「全天」時的時間**【Q16(定)】:有時段切成全天 → 只留日期,記住原本的時間;切回有時段 → 記得就還原;原本就是全天的事件切成有時段 → 開始日 09:00 起、長度一小時(一小時為【AI 推導】)。切換時「開始」「結束」兩欄的編輯控件跟著換(有 / 沒有時間)。記住的時間是 **UI 記憶、不是事件資料**:只存在 Calendar 存活期間(重新整理就沒了)【AI 推導】,不違反「禁止事項」第 2 條 —— 詳情顯示的一律是 `events` 裡那一筆的值,consumer 沒把 patch 寫回時詳情照舊。切換一律從當下最新的那一筆算(`calendar-layout.ts` `toggleAllDayPatch`;寫回的時刻是牆上時間字串,不是加毫秒,日光節約那天也是 09:00 – 10:00)。世界級:MUI X 切全天只隱藏時間欄、值留著,關掉後原時間回來(<https://mui.com/x/react-scheduler/event-calendar/preferences/>);Syncfusion 編輯既有事件時切全天值不動、會還原(<https://github.com/syncfusion/ej2-javascript-ui-controls/blob/master/controls/schedule/src/schedule/popups/event-window.ts>)。
- 【AI 推導】可編輯時空欄位照樣列出(顯示 placeholder);`isEditable` 為 false 時空欄位不列、各欄位 InlineEdit `editable={false}`(不亮、不灰,`inline-edit.spec.md`「editable 閘」)—— 同一組不混放純顯示與就地編輯(`../InlineEdit/inline-edit.spec.md`「editable 閘」、同檔「何時不用」)。「全天」只能看時整欄不畫(不是 AI 推導:【ALLDAY-VIEW(定)】,見上表「全天」列)。
- Body 左右與底由容器給(`PopoverBody`;底照例外帳 = `tight`)、頂 0;欄與欄 = `tight`(見上方「外殼」內距,本元件客製)。

**位置**【DT-DIRECTION(定)2026-11-26】:格陣與「+N」清單都照 DS 子選單擺法 —— 擺法、間距與翻面全照 `../Popover/popover.spec.md`「禁止事項」允許的用法 (2)(「擺法與 DS 已有的 `DropdownMenu` 子選單相同」;間距同 `../DropdownMenu/dropdown-menu.spec.md` SubContent「使用相同規格，包括 sideOffset」),本段不重述數值:**開在被點那一項的右側、上緣對齊**(`side="right"`、`align="start"`,其餘用 Popover 預設),右側放不下由 Popover 的碰撞翻面翻到左側(與 Popover / SelectMenu 同一套機制,數值 `../../tokens/elevation/overlay-geometry.ts`);**左右兩側都放不下**(窄視窗、整週長條、日檢視整欄寬的時段方塊)時改開哪一側、怎麼對齊全照 `../../tokens/elevation/elevation.spec.md`「擺放」第 3 條(Popover 本體做,本元件不寫自己的方向邏輯;寬不變);詳情比可用高還高時內文捲(2026-12-08 BL-351,閘 `scripts/gates/browser/calendar-detail-viewport-invariant.mjs`:六種視窗 × 月 / 週 / 日、四角與中間的事件與 user 點名的週檢視「v2.0 發布週」);不依那一天在星期的哪一半換邊(2026-11-26 前是【AI 推導】的「朝格陣中央」:左半邊的欄往右、右半邊往左,已由本條取代)。錨點【AI 推導】= 被點的那個元素(格內事件列、那一段長條、清單裡那一列)。從清單打開時水平貼著清單浮層的外緣(同樣先右、放不下翻左)、垂直對齊被點那一列的上緣(虛擬錨點:左右取清單外框、上下取那一列,錨點元素 = 那一列)。改了日期讓事件移到別天:新位置還在畫面上 → 跟過去(換一個新的錨點物件,Radix 只在錨點物件換了才重算;`../Popover/popover.tsx` PopoverAnchor 上方「換錨點 = 換一個包裝物件」);不在 → 留在原位(回上一次量到的矩形,不回 0×0)。被點的那一段 / 那一列在詳情開著時維持自己的滑過色(`data-detail-open`;色表 `../../tokens/categorical-color.ts` `CAT_EVENT_OPEN` / `CAT_EVENT_NEUTRAL.open`、透明列 `--neutral-hover`),格陣裡與清單裡都套【AI 推導】。世界級:Google Calendar 詳情在事件旁、頂端對齊(<https://calendar.google.com/calendar/embed?src=j7gov1cmnqr9tvg14k621j7t5c%40group.calendar.google.com&mode=MONTH&dates=20261201%2F20261228&ctz=UTC&hl=en>);Toast UI 開在右側、放不下翻左(<https://github.com/nhn/tui.calendar/blob/main/apps/calendar/src/components/popup/eventDetailPopup.tsx>)。

**本元件的層次**:清單浮層 → 詳情浮層 → 欄位自己的日曆 / 時間浮層(欄位控件自己開的彈出層,與表格篩選面板裡的下拉同一類)。產品真的需要一次填很多欄位(邀請與會者、重複規則)時,才改對話框 / 側邊面板 —— 由產品在 `actions` 放「開完整編輯」【AI 推導】。

**Esc(一次少一層)**(`keyboard-model-canonical.md`「`Esc` 一次只關最內層」、「焦點所在的控件自己那一層也算一層」):欄位的日曆 / 時間浮層開著 → 只關那個浮層、草稿不動;欄位在編輯中 → 取消編輯、焦點回那個欄位;詳情開著 → 關詳情、焦點回打開它的那一列 / 方塊;清單開著 → 關清單、焦點回「+N」。

**點外面**【AI 推導】:(1) **先提交、再關** —— InlineEdit 點外面 = 提交(`inline-edit.spec.md`「互動模型」),Popover 點外面 = 關;同一下發生時,浮層卸載前草稿一定已經提交(卸載時仍在編輯 = 視為提交,規則住 `../InlineEdit/inline-edit.spec.md`「互動模型」「宿主卸載時仍在編輯 = 以草稿提交」);(2) 點在清單浮層上 = 詳情的外面 → 只關詳情、清單留著;(3) 點在頁面上 → 兩層都關、焦點留在點的地方。打開詳情的元素不在了(事件被移走)→ 焦點改給事件新位置的方塊,再不在就給原日期的停靠點。

## 狀態與邊界案例

- **載入中 `loading`**【Q11(定)】:工具列、星期列、日期數字照畫;每格事件區換成**一條**與事件列同高的 DS `Skeleton`【一條是 AI 推導】;格陣 `aria-busy="true"`、骨架 `aria-hidden`(`../Skeleton/skeleton.spec.md`「A11y 預設」;形狀對齊真實內容,同檔「禁止事項」)。載入中仍可點空白新增、鍵盤走格【AI 推導】;日期停靠點的讀屏名稱只念日期、不念筆數(還沒載完的筆數不是事實;格陣已有 `aria-busy`)【AI 推導,預覽時請 user 確認】。世界級:MUI X 每格一條骨架、不轉圈、不加遮罩(<https://github.com/mui/mui-x/blob/master/packages/x-scheduler/src/month-view/month-view-row/MonthViewCell.tsx#L261>);Atlassian:骨架尺寸和形狀對齊真實內容(<https://atlassian.design/components/skeleton/usage>)。
- **載入失敗**【Q11(定)】:元件不內建;產品在月曆外放 DS `Alert`。FullCalendar 只有失敗回呼(<https://fullcalendar.io/docs/eventSourceFailure>)。
- **沒有事件**【Q11(定)】:月檢視不提示,空白就是常態(不用 `<Empty>`);議程(第二段)寫「沒有事件」。MUI X 月檢視沒有空白提示、agenda 才有「No upcoming events」(<https://github.com/mui/mui-x/blob/master/packages/x-scheduler/src/locales/enUS.ts#L174>);FullCalendar 的「No events to display」只用在 list 檢視(<https://fullcalendar.io/docs/no-events-render-hooks>)。
- **極長標題**:事件列單行截斷,不換行不撐高;實際截斷時滑過 / 焦點顯示完整標題提示(`../Tooltip/tooltip.spec.md`「截斷文字 → 用 tooltip 顯示完整內容。」,SSOT `../../patterns/element-anatomy/truncated-text.spec.md`;事件列是互動宿主 → 自組 `useTruncated`、量內層文字)。
- **跨月多日事件**:照日期範圍畫進前後月溢出的格子與翻月後的新月份(長條在可見範圍邊界直角)。
- **舊資料 / 失敗後**:照常渲染當下傳入的 `events`,互動不自動停用。
- **從右到左排版**:不支援(全域 owner `packages/design-system/README.md#compatibility-matrix`)。

## 窄寬度(桌機 RWD)【Q8(定)、總帳更正 #8】

DS 以桌機為主(`../../tokens/typography/typography.spec.md`「DS 主場景是 desktop」;`../../../ds-canonical/references/hit-area-canonical.md`「本 DS 不採納觸控尺寸建議」)。只做桌機 RWD:容器變窄時**縮減內容**,不換版面 ——(1) 有時段列拿掉時間,只留色條 + 標題(滿 24 小時的有時段長條第一段的開始時間也拿掉【AI 推導】);(2) 星期縮一字(`Intl` `weekday: 'narrow'`,zh-TW「日」);(3) 計數本來就是「+N」;(4) 筆數照「每格筆數」依格高;(5) 1 號只顯示「1」(與拿掉時間同一個門檻)。斷點看**欄寬**、不看視窗寬:**欄寬 ≤ 60 = 窄**(`calendar-geometry.ts` `CALENDAR_NARROW_COLUMN_MAX_PX`;欄寬 = 一個日期格的外框寬,ResizeObserver 量;量版面上的寬,不量畫面上被祖先縮放後的寬(Dialog / Popover 開場有 `zoom-in-95`,欄寬 62 在 0.95 倍下會量成 58.9);欄是 `minmax(0, 1fr)`,縮內容不改欄寬,旗標不會來回跳)【AI 推導,預覽時回報 user】—— 起點取 FullCalendar 的 micro 門檻 60(見下方世界級);2026-11-25 在 1280 × 900 實量現有範例的欄寬:展示 / 設計規格 178、設計原則 141.14、「與 DatePicker 的分工」(半寬)69.28,都沒有跨過;展示「窄視窗(分割畫面)」(2026-11-27 前是「分割畫面側欄(窄寬)」,側欄 400 寬時 56.9;改成行事曆頁在 440 寬的瀏覽器視窗、Menu 收成細列、月曆貼邊不加框,見「何時用」放在哪裡;2026-11-28 實量 56.0)跨過。**有時間字之後的實量**(2026-11-25,團隊行事曆,zh-TW 預設格式;回報 user、門檻是否調整待 user 看):時間字連同後面的間隔約 62–68(「上午9:30」62、「上午10:00」68.4),一列可放字的寬 = 欄寬 − 25(格線 1 + 格子左右內距 8 + 色條與間隔 8 + 右內距 8)→ 欄寬 61 起時間字出現,但標題要到欄寬約 101–107 才放得下一個中文字(「下午2:00」101、「上午10:00」107;在那之前畫面只有被截斷的時間,例欄寬 69.28「上午…」、100「上午10:0…」),放得下 2 個中文字要欄寬約 115–121;現有範例:展示 / 設計規格 178(標題約 6 字)、設計原則 141.14(約 3 字)、「與 DatePicker 的分工」69.28(標題 0 字、時間被截斷)。不做:手機版面、第二段的「月格 + 當天清單」;窄時也不自動切議程【AI 推導】。工具列窄時的階梯(檢視切換換成下拉、「新事件」收進「…」)見「工具列」窄寬那條(2026-12-04 D14 起;之前是「檢視切換不換成下拉」【AI 推導】,user 選乙改掉)。世界級同類(只縮內容):FullCalendar 欄寬 ≤ 60px 為 micro,拿掉時間、只顯示「+N」、星期縮成一個字(<https://github.com/fullcalendar/fullcalendar/blob/main/packages/preact/src/daygrid/components/DayGridLayoutNormal.tsx#L78>、<https://github.com/fullcalendar/fullcalendar/blob/main/packages/preact/src/daygrid/components/DayGridRow.tsx#L541>);MUI X 窄寬主要縮字級、月格仍放事件(<https://github.com/mui/mui-x/blob/master/docs/data/scheduler/event-calendar/responsiveness/responsiveness.md>)。

## 選取與拖拉【Q14(定)】

第一段不做任何選取或拖拉;第二段做拖選多天新增(拖選中的樣子與放開後的回呼見 `./calendar-views.spec.md`「選取與拖拉」,實作排第二批);拖曳移動 / 拉長之後再議。第二段實作提醒:單擊空白新增與拖選共存,點擊或拖曳一律看「放開點離按下點的距離」(AGENTS.md 失敗記憶索引)。世界級:Apple 月檢視從開始日拖到結束日建多日事件(<https://support.apple.com/guide/calendar/icl1018/mac>)、React Big Calendar `selectable`(<https://github.com/jquense/react-big-calendar/blob/master/src/Calendar.js>)。

## 週 / 日 / 議程(原「待定」BL-004 Q12 / Q13 / Q13b / Q14b,2026-11-28 定案)

規格住 `./calendar-views.spec.md`;user 原話逐字收在 `./calendar-decision-ledger.spec.md`「2026-11-28 第二段」表(VIEW-KB / AGENDA / WEEK-LOOK / OVERLAP / MORE-BLOCK)。本檔之前已定的照舊:議程整段沒有事件寫「沒有事件」【Q11(定)】、不做「月格 + 清單」【Q8(定)】、週數點了切週檢視【Q10b(定)】、拖選中不得與今天的實心底相同【C8(定)】。

## 禁止事項

- ❌ 不用 `<DayPicker>` 為底層;不把月格寫成 `<table>`(長條與第二段的時間軸需要 grid 自由佈局)
- ❌ 不把事件資料存在元件內部 state —— 事件是 consumer 責任;詳情改動經 `onEventChange` 交回
- ❌ 不自動打開「新事件」表單;不拿回呼有沒有傳決定畫不畫「新事件」(M23(f);不畫只看明示的 `hideCreate`)
- ❌ 「+N」、事件列(含唯讀)、長條的點擊不得冒泡成「在這天新增」【Q6(定)】
- ❌ 不手刻浮層標題列 —— 清單與詳情浮層一律消費 `PopoverHeader`(M23;閘 `scripts/gates/browser/calendar-month-invariant.mjs`:清單找不到 `[data-slot="surface-header"]` = 儀器失效、詳情量不到標題列 = DT-head 紅;見「「+N」清單浮層」外殼)
- ❌ 今天不得用 `--primary` 家族;今天不得改成數字下方短線【C8(定)】
- ❌ 格內不寫死尺寸(`p-1.5` / `gap-0.5` / `min-h-28` 這類)—— 一律從「間距」表的 token / 元件規格推【SPACING(定)】
- ❌ 不重造 date math —— 一律 `date-fns`;唯一例外是每 render 分桶事件的 hot path 可用原生 timestamp 迭代(限縮在 memo 內),逐日仍用日曆日不用固定毫秒
- ❌ 不讀 `date-fns` 語系物件的週起始日【WS(定)】

## 第一段實作範圍(相對 2026-11-24 程式)

已在 0.1.0-beta.151 實作。畫面看得見的變化、行為變化與對產品工程師的破壞性變更(含 `renderEventTile` 第二個參數 `segment` 的形狀,帳本 `CalendarEventSegment`)逐條登記在變更帳本 `../../../ds-changes.json` 的 `Calendar.*` / `CalendarEvent.*` / `CalendarEventSegment` / `CalendarLabels*` / `CAT_*` 條目,本節不重述。**依賴的跨元件工作(已完成)**:Popover 展開型定位與可用高;清單類浮層高度上限可調 + 半列原則【C9】;浮層標題列 × 佔位跟著標題行高(`EDITABLE_TITLE_HEADER_SLOT`;0.1.0-beta.152 起 Calendar 不再使用,見「標題列」【DT-TITLE(定)】);InlineEdit「卸載時仍在編輯 = 提交」;Select 選項帶類別色(`SelectOption.tagVariant`,不上擴到 SelectMenu,`../Select/select.spec.md`「tag 模式」);`categorical-color.ts` 的 `CAT_ACCENT` 改給有時段色條、補 neutral 事件色;全 DS 日期元件預設 zh-TW 與週起始日從 `Intl` 推【Q9(定)、WS(定)】;focus-canonical / keyboard-model-canonical 的 Calendar 列隨實作更新。

---

## 決定來源總帳 → `calendar-decision-ledger.spec.md`(2026-11-27 抽出)

「user 決定」表、「維持」表(先前的 user 決定)、「總帳更正 #1–#9」與「AI 推導清單」四塊整段住在 `./calendar-decision-ledger.spec.md`(本檔各處【代號】的原話與判定都查那裡);本檔只留這個指標。

## Anatomy N/A rationale

- **無 `SizeMatrix`**:Calendar 沒有 size 檔位;密度只經 token(`--layout-space-*`、`--tag-height-md`、`--field-height-sm`(工具列控件))影響,不為未實作視覺保留空 `size` prop。

## 相關

`./calendar-views.spec.md`(週 / 日 / 議程)、`../DatePicker/date-picker.spec.md`(選日期的 form control)、`../DateGrid/date-grid.spec.md`(DatePicker 內部日曆格)、`../Popover/popover.spec.md`(清單與詳情浮層的外殼、展開型例外、浮層疊浮層)、`../InlineEdit/inline-edit.spec.md`(詳情就地編輯)、`../Tag/tag.spec.md`(事件列尺寸)、`../../patterns/overlay-surface/overlay-surface.spec.md`(浮層標題列 / 內文 / 點外面關閉)、`../../patterns/header-canonical/header-canonical.spec.md`(工具列)、`../../patterns/action-bar/action-bar.spec.md`(工具列分組與排序)、`../../patterns/element-anatomy/element-anatomy.spec.md`(Page-composite 分類)。

## A11y 預設

**ARIA / Pattern**【本段各條 AI 推導,除非另標】:對齊 [W3C ARIA Authoring Practices Guide](https://www.w3.org/WAI/ARIA/apg/patterns/) 的 Grid Pattern。

- 工具列的月份導覽用 `<nav aria-label>`(預設「行事曆月份導覽」,`navAriaLabel` 可換)。
- 工具列容器 `role="toolbar"`、名稱 `labels.toolbar`(預設「行事曆工具列」;2026-12-19 BL-633,鍵盤見下方「工具列是格陣外的一站」)。
- 月格陣 `role="grid"`;**星期列是格陣的第一個 `role="row"`**,每格 `role="columnheader"`、名稱用完整星期名;週數欄打開時,欄頭(星期列第一格 `columnheader`,字 = `labels.weekNumberHeader`,預設「週」)與每週的週數格(該列第一格 `rowheader`,看得見的是數字,名稱 = `labels.weekNumber`,預設「第 27 週」)在沒開週檢視時不是操作目標:沒有 `tabindex`、不進格陣的停靠點【AI 推導】;開了週檢視(`views` 含 `week`、沒停用),週數格裡的週數是按鈕(名稱 = `labels.goToWeek`,預設「第 27 週,切到週檢視」),是格陣的一站(上方按鍵表「週數鈕」列)。
- 每格 `role="gridcell"`(非互動容器)【維持 U4】。日期停靠點的名稱 = 完整日期(`Intl` `dateStyle: 'full'`,zh-TW「2026年7月15日 星期三」)+ 筆數;**今天**加 `aria-current="date"`、名稱前加「今天,」(DS 的 DateGrid 已這樣做;MUI X 今天也是 `aria-current=date`,<https://github.com/mui/mui-x/blob/master/docs/data/scheduler/accessibility/accessibility.md>)。1 號顯示「7月1日」不影響名稱。
- 事件列 / 長條 `role="button"`,名稱「{標題},{開始時間 或 起訖日期}{,全天}」:有時段(未滿 24 小時)= 開始時間(與畫面上同一個格式,依 `locale` / `eventTimeFormat`),例「設計審查,上午10:00」;長條(全天,或有時段且滿 24 小時)= 起訖日期(`Intl` `{ month: 'long', day: 'numeric' }`,結束日 = 畫出來的最後一天,一天只寫一個日期),例「Alex 休假,7月20日 – 7月22日,全天」「公司創立紀念日,7月3日,全天」;窄寬拿掉畫面上的時間時名稱照舊;字串由 `labels.event(title, when, allDay)` 組(可覆寫);`renderEventTile` 的外層用同一個名稱。唯讀時沒有角色、不命名,標題(與時間)就是文字內容。`readOnlyDates` 時焦點在格子上,讀屏要念到日期、今天、筆數**與每個事件標題**(格子的 `aria-label` 不得蓋掉格內文字)。Outlook 的讀屏也是標題後接時間、日期(<https://support.microsoft.com/en-US/accessibility/outlook/basic-tasks-using-a-screen-reader-with-the-calendar-in-outlook>)。
- 「+N」原生 `<button>`,名稱「{日期},還有 {N} 個事件」(`labels` 可換);`aria-haspopup="dialog"`、`aria-expanded`。Google Calendar 的「N more」是 `role=button`、名稱「N more events」(<https://calendar.google.com/calendar/embed?src=j7gov1cmnqr9tvg14k621j7t5c%40group.calendar.google.com&src=3haig2m9msslkpf2tn1h56nn9g%40group.calendar.google.com&src=en.usa%23holiday%40group.v.calendar.google.com&mode=MONTH&dates=20261201%2F20261228&ctz=UTC&hl=en>),讀屏使用者到 More 按鈕按 Enter / Space 看被藏的事件(<https://support.google.com/calendar/answer/6101541?hl=en>)。
- 載入中格陣 `aria-busy="true"`,骨架 `aria-hidden`;日期停靠點名稱不念筆數(見「狀態與邊界案例」)。
- **字串可覆寫**:`labels` 收讀屏字串與檢視名稱(格陣、日期、事件、+N、清單 / 詳情的關閉、週數欄欄頭與週數;第二段加檢視切換與各檢視的 ‹ ›),預設繁中、逐鍵可覆寫,元件裡不寫死 `aria-label`。已有個別參數的字串不收進 `labels`、照用那些參數 —— 第一段月檢視的 ‹ › 用 `prevAriaLabel` / `nextAriaLabel`,另有 `navAriaLabel` / `todayLabel` / `createLabel` / `moreLabel`(決策總帳 2026-11-25 AI 判定「labels 不收已有個別參數的字串」)。**也讀 I18nProvider**(2026-11-29,下游回報;照 `../../lib/i18n/README.md`「Fallback chain」):參數 → I18nProvider componentKey `calendar` → DS 預設;`labels` 的字串鍵用同名鍵(`calendar.todayPrefix`…),函式鍵只經參數;五個個別參數的鍵 = `previous` / `next` / `navigation` / `today` / `create`(同 Pagination / Breadcrumb 的鍵名)。預設字不變。

**Keyboard(月檢視)**【維持 U7】([來源](https://github.com/w3c/aria-practices/blob/0f765e4dc33e966026114ac12a8380db1de3b787/content/patterns/grid/grid-pattern.html#L205-L221)):整個月格陣是**一個 Tab 停靠點**(roving tabindex)—— APG 原文:"Since only one element in the entire grid is included in the tab sequence, grouping with a grid can dramatically reduce the number of tab stops on a page."。真焦點是**日期數字 `<button>`**(格裡唯一不需方向鍵的控件):"A cell contains one widget whose operation does not require arrow keys and grid navigation keys set focus on that widget."。`readOnlyDates` 時焦點改放格子本身:"A cell contains text or a single graphic and grid navigation keys set focus on the cell."(跨元件規則 `../../../ds-canonical/references/keyboard-model-canonical.md`「本 DS 的兩個消費者」)。

| 按鍵 | 行為 | 一手出處 |
|---|---|---|
| `Tab` / `Shift+Tab` | 進 / 出整個格陣,只停一次;停在今天(今天不在本月則停在 1 號)。`hideWeekends` 時【AI 推導】:今天被藏 → 同一週下一個看得見的日子,這一週後面沒有就前一個;1 號被藏 → 1 號之後第一個看得見的日子;「今天」鈕搬停靠點同一條 | APG Date Picker Dialog:"only one button in the calendar grid is in the Tab sequence"([來源](https://github.com/w3c/aria-practices/blob/0f765e4dc33e966026114ac12a8380db1de3b787/content/patterns/dialog-modal/examples/datepicker-dialog.html#L249)) |
| `←` / `→`、`↑` / `↓` | 前 / 後一天;上 / 下一週同一天。`hideWeekends` 時落點被藏就往移動方向找最近一個看得見的日子(週五按 `→` 到下週一)【AI 推導】 | 同上 Keyboard Support 表 |
| `Home` / `End` | 該週第一天 / 最後一天(依週起始日);`hideWeekends` 時 = 該列第一個 / 最後一個看得見的日子【AI 推導】 | 同上 |
| `PageUp` / `PageDown`、`Shift+PageUp` / `Shift+PageDown` | 上 / 下一個月(去年 / 明年同月)同一日號,不存在則落當月最後一天;`hideWeekends` 時落點被藏就往同方向找,找到的那天跑出目標月就改往反方向(停在目標月裡)【AI 推導】 | 同上 |
| `Enter` / `Space` | 日期格可點:在這一天新增(`onDateClick`);`readOnlyDates`:`Enter` = 進格、`Space` 無動作 | 鍵位同 APG 日期選擇器,動作是新增;唯讀依 `keyboard-model-canonical.md`「進格用什麼鍵」 |
| `F2` | **進格**:焦點移到本格第一個 widget | APG Grid:"F2: ... If the cell contains one or more widgets, places focus on the first widget." |
| 週數鈕(週數欄 + 開了週檢視) | 週數欄是格陣最左一欄:一週第一個看得見的日子按 `←` 到這一週的週數鈕,`Enter` / `Space` = 切到那一週的週檢視,`Home` / `End` 只落在日子上(週數鈕上按 = 這一週第一個 / 最後一個看得見的日子)—— user 2026-12-04 選「方向鍵走得到」(選項原文逐字收在協調者帳本 `governance/backlog/items.json` BL-004 evidence)。週數鈕上 `→` = 這一週第一個看得見的日子、`↑` / `↓` = 上 / 下一週的週數鈕、`PageUp` / `PageDown` = 上 / 下個月同一個位置那一週、`←` 不動;停靠點落在週數鈕上時它就是格陣唯一的 Tab 停靠點【AI 推導,同日子的按鍵】 | APG Grid:"Left Arrow: Moves focus one cell to the left. If focus is on the left-most cell in the row, focus does not move."([來源](https://github.com/w3c/aria-practices/blob/0f765e4dc33e966026114ac12a8380db1de3b787/content/patterns/grid/grid-pattern.html#L92-L93)) |

**格內**(焦點在格內 widget 時 grid navigation 停用,[來源](https://github.com/w3c/aria-practices/blob/0f765e4dc33e966026114ac12a8380db1de3b787/content/patterns/grid/grid-pattern.html#L341-L346))【維持 U7;本段為「+N」與跨日長條補的順序、從每一天進格、`Esc` 回進格那一天是 AI 推導】:widget 的順序 = 畫面由上而下 —— 這一天的事件列 / 長條(依車道)→「+N」。`↓` / `→` 下一個、`↑` / `←` 上一個(到底不繞回);`Escape` / `F2` 出格,回到**進格那一天**的日期停靠點(從第 X 天走到長條再按 Esc,回第 X 天,不是長條起點那一天);事件列 `Enter` / `Space` 開詳情(或 `onEventClick`);「+N」`Enter` / `Space` 開清單。跨日長條從它涵蓋的**每一天**進格都走得到,焦點框畫在整段上。格內模式是焦點所在控件自己的一層(帶 `data-escape-layer`):月曆放在 Dialog 裡,第一下 `Escape` 只出格(`keyboard-model-canonical.md`「焦點所在的控件自己那一層也算一層」)。

**工具列是格陣外的一站**(2026-12-19 BL-633;跨元件規則 `keyboard-model-canonical.md`「工具列:整條一站 + ← →」,user 原話在該節):整條工具列一個 Tab 停靠點(上次停的那一顆,沒停過 = 第一顆),`←` `→` / `Home` / `End` 在 今天 / ‹ / › / 檢視切換的每一項 / 新事件 之間移動、到頭停住;檢視切換的分段上 `↑` `↓` 在分段裡繞(W3C APG 工具列範例的 radio group)。2026-12-19 前是每顆各一個 Tab 停靠點【AI 推導】。**為什麼進格用 `F2` 不用 `Enter`**:`Enter` 被「在這天新增」佔走;跨元件規則「`F2` 恆為進格;`Enter` 在該格的主要動作沒有佔走它時也是進格」(`keyboard-model-canonical.md`「進格用什麼鍵」)。**跨月的界線是格陣邊界**:非當月的格是有事件、可點的真格,方向鍵走到那裡月份不動,只有走出整個格陣才換月。**刻意不實作**([來源](https://github.com/w3c/aria-practices/blob/0f765e4dc33e966026114ac12a8380db1de3b787/content/patterns/grid/grid-pattern.html#L219-L220)):`Control+Home` / `Control+End`(月格的第一 / 最後一格是溢出日)、`Shift+方向鍵` 切月切年(APG 定義為延伸選取,跨月由 PageUp / PageDown 承接)、選取鍵(第一段沒有選取模型)、型別前導搜尋(APG 月曆範例沒有)。

**浮層的鍵盤**見「「+N」清單浮層」與「事件詳情浮層」的 Esc / 焦點條。

**`renderEventTile` 的分界**(2026-12-08 BL-353;user(問句)「自訂事件方塊那一題，我們應該只要提供下游可以客製化事件的內容的彈性 但我們不用定義版型或是元件吧？」—— 規格本來就是這樣,這裡寫明):外層(位置、寬、命中、按鈕角色、鍵盤、焦點框)由本元件擁有;方塊裡的**內容由產品畫,DS 不提供自訂方塊的版型或零件**(沒有「工單方塊」「任務方塊」這類現成排法);產品用既有的文字樣式與元件(例:`Tag`)自己排。展示「自訂事件方塊:工單編號與優先度」只示範內容放在哪,不是一個版型。

**`renderEventTile` 的鍵盤責任歸屬**:自訂方塊的外層 wrapper 由本元件統一 own `role="button"`、`tabIndex={-1}`、`data-calendar-tile`、焦點框與 Enter/Space activation —— 自訂視覺不會把鍵盤責任推給 consumer。`readOnlyEvents` 時外層只是一層排版用的 `div`。回傳內容必為 presentational(不可再巢狀 button / link),而且必須放得進一列的高度(車道等距)【AI 推導】;第二個參數 `segment` 帶這一段的延續資訊【AI 推導】。

**`renderEventTile` 的滑過責任歸屬**:外層 wrapper 只 own 鍵盤與命中、不畫滑過(它不知道自訂內容的靜止底);滑過由 consumer 在回傳內容上畫,規則與內建事件列同一份:可點才有、唯讀不畫;滑過值 = 自己靜止底的配對(`color.spec.md`「Hover 換色配對總則」);亮起來的形狀 = 命中區,回傳內容要鋪滿 wrapper(`hit-area-canonical.md`「一-4 細則」);宿主格本身不上滑過底(「Cell 規則」滑過條【CELL-HOVER(定)】)。

**Focus**:鍵盤聚焦時(`focus-visible`)畫外描邊,幾何見 `focus-canonical.md`「框怎麼畫」;日期數字鈕走全域 `:focus-visible`;格陣裡的事件列、長條、「+N」、自訂外層往外,「+N」清單浮層裡的列往內(見「焦點框」);`readOnlyDates` 的格子往內。

**驗證**:Storybook a11y addon 0 critical violation。對比:文字 4.5:1 / UI 3:1,已知例外兩條 ——(1)淺色主題類別淡底上 step-7 的字有 5 個色相不到 4.5【維持 U10】(2026-11-27 axe 實測:green 3.70 / yellow 2.45 / orange 3.82 / amber 3.10 / lime 2.78,與 `../../tokens/color/color.spec.md` 記的 2.46–3.82 是同一組,2.45 / 2.46 是工具捨入差);(2)淺色主題非當月日期的淡字 `fg-muted`(#8c8c8c)在白底上 3.36(同一次 axe 實測)【維持 U11】(見「Cell 規則」非當月格)。(原本的另一條「深色滑過中的格上 7 個色相不到 4.5【U9】」2026-11-26 起不再發生:格子不上滑過底【CELL-HOVER(定)】。)

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/gates/static/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `action-bar.spec.md`
- `calendar-decision-ledger.spec.md`
- `calendar-parts.spec.md`
- `color.spec.md`
- `date-picker.spec.md`
- `field-group.spec.md`
- `header-canonical.spec.md`
- `layoutSpace.spec.md`
- `overlay-chrome-sizing.spec.md`
