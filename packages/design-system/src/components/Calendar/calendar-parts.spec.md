# Calendar 由產品組的零件:工具列、來源、檢視先開一種(calendar 的分節)

> **本檔是 Calendar「產品自己組」的那幾塊的規格**(2026-12-01 新開,0.1.0-beta.158:`calendar.spec.md` 扣掉自動維護段已近 `packages/design-system/ds-canonical/hooks/lib/_size_budget.sh` 一般規格的上限 500,同 `./calendar-views.spec.md` 的分法)。工具列的長相與共用規則(一列 sm、在框外、間距、標題字樣)住 `./calendar.spec.md`「工具列」,週 / 日 / 議程的 API 住 `./calendar-views.spec.md`「API」;本檔只寫「DS 給零件、產品來組」多出來的。本檔內文沒寫檔名的節名指 `./calendar.spec.md` 的節。
>
> **Layout Family**:同 `calendar.spec.md`(非 4-Family,屬 page-composite);來源清單的一列屬 Family 2(List item,scanning)的 SelectionItem variant(`../../patterns/element-anatomy/item-anatomy.spec.md`「SelectionItem variant」)。
>
> 標記:【AI 推導】= 由既有規範或研究推出,user 可推翻;user 原話逐字收在 `governance/backlog/items.json` 的 BL-137 / BL-127 / BL-096 `source`。研究正本:交接資料夾 `notes/decisions/research-112-calendar-sources-2026-12-01.md`(來源)、`notes/decisions/research-158-decisions-interaction-2026-12-01.md`(BL-096)。

## 工具列:標準零件 + 一組預設排法(BL-137)

user 2026-12-01(逐字):「我覺得應該是要跟表格一樣可以組，然後 ds 不用定排法吧？反正行事曆和表格本來就已經有一套工具列的預設長相，目前這長相就已經是建議的樣子了吧」(句尾問句語氣照錄);「這句我覺得沒問題：「DS 提供各自的標準零件和一組預設排法。行事曆的零件是上一段、今天、下一段、期間標題、檢視切換、新事件；表格是搜尋、篩選、排序、欄位顯示。」」。

| 零件 | 長相(與拆零件前同一份) | 讀的值(全由 Calendar 本體給,零件不另讀字串) |
|---|---|---|
| `CalendarNavigation` | `<nav aria-label>` 包住下面三顆,鈕距 8 | 名稱 = 月 `navAriaLabel`、週 / 日 / 議程 `labels.viewNav` |
| `CalendarPrevButton` / `CalendarNextButton` | `Button text sm` 圖示鈕 ‹ / › | 跳幅與名稱照 `./calendar-views.spec.md`「工具列」‹ › |
| `CalendarTodayButton` | `Button tertiary sm`「今天」 | `todayLabel` |
| `CalendarTitle` | 期間標題 `text-body-lg font-medium`、截斷才出提示、層級 `titleAs`;**撐開中間**(後面的零件因此靠右) | 月 / 週 / 日 / 議程各自的標題 |
| `CalendarViewSwitch` | `SegmentedControl sm`;`views` 只有一項時不畫(停用的也算一項,見下方「檢視先開一種」) | `views` / `view` / `labels.viewSwitch` |
| `CalendarCreateButton` | `Button primary sm` + Plus「新事件」 | 按了呼叫 `onCreateEvent`;明示 `hideCreate` 時不畫 |

- **預設排法 = 拆零件前的長相,不另訂排法**:不傳 `toolbar` 時 Calendar 畫 左〔‹〕〔今天〕〔›〕+ 標題,右〔檢視切換〕〔+ 新事件〕(`../../patterns/action-bar/action-bar.spec.md:109` 標題在左、按鈕靠右;同檔 `:121` primary 在業務層最右)。
- **產品自己組 = 傳 `toolbar`**:整列換成產品組的內容,容器照舊由 Calendar 給(一列 sm、子項 `gap-2`、對齊格子區兩緣、貼邊時左右 loose,見「工具列」「外殼」)—— 產品只決定放哪些零件、加哪些自己的按鈕(篩選、⋮、來源…)、拿掉哪些;加進來的按鈕照 `../../patterns/action-bar/action-bar.spec.md` 選 variant 與排序(可配置資料操作的 variant 見該檔「可配置資料操作」表、「脈絡暗示可點」表與「Variant 選擇 narrow scope」表;範例裡只有圖示的篩選 = `text` + `pressed`;帶字的「來源 ▾」= `tertiary`(Button 預設)、不帶 `pressed` —— tertiary 是 user 2026-12-01 逐字「此外為何畫面上的來源是無線框按鈕？按照 action group 原則和按鈕的使用原則是這樣嗎？為何不是使用預設的 tertiary?」,不帶按下狀態是 user 2026-12-02 逐字「來源按鈕不要有 checked 狀態吧？checked的顯示對使用者根本沒意義」(BL-198);工具列帶字鈕的通用規則(該檔兩表互斥)待 BL-191;全域溢出放最右)。範例 `calendar.stories.tsx`「工具列由產品自己組:任務篩選與更多」(下游 BL-094 的工具列插槽需求)。
- **「新事件」照舊二擇一**:`onCreateEvent` 或 `hideCreate`(「日期格與事件方塊:可點或唯讀」【維持 U1】)。產品要「新增 ▾」選單(先選活動 / 任務)時明示 `hideCreate`、在自己組的工具列放開選單的按鈕;DS 給的是最通用的單一入口 —— user 2026-12-01(逐字,BL-127):「其實我覺得兩種情況應該都有可能發生，取決於產品，但這個其實也跟上面提出此類工具列要能夠客製化是息息相關的，若可以客製化，我們就是提供一個一組最通用的工具按鈕 然後消費者可以自行增刪改」。範例「多個來源:會議、任務與公司活動」。
- **零件只能放在 `<Calendar toolbar>` 裡**(讀的是那一個行事曆的期間、檢視與字串),放在外面開發期直接報錯。
- 世界級:FullCalendar 工具列由產品排「An object can be supplied with properties `start/center/end` or `left/center/right`.」,內建按鈕名 title / prev / next / today / 檢視名(<https://fullcalendar.io/docs/headerToolbar>);React Big Calendar 整條工具列可換成產品的元件 `toolbar: MyToolbar,`,工具列收 `view` / `views` / `label` / `onNavigate` / `onView`(<https://github.com/jquense/react-big-calendar/blob/master/src/Calendar.js>、<https://github.com/jquense/react-big-calendar/blob/master/src/Toolbar.js>);表格那一邊 MUI X Data Grid「You can use the Toolbar and various other Data Grid components when you need to customize the toolbar.」(<https://mui.com/x/react-data-grid/components/toolbar/>)。
- 命名三重測試【AI 推導】(三題都過才採用):

  | 名字 | ① 既有 DS 詞彙 | ② 世界級 | ③ 同字別義 |
  |---|---|---|---|
  | `toolbar` | AgentMessage `toolbar`(那一列工具列的內容,同義) | React Big Calendar `components.toolbar`;FullCalendar `headerToolbar`(上列網址) | 無 |
  | `CalendarPrevButton` / `CalendarNextButton` / `CalendarTodayButton` | 本元件 `prevAriaLabel` / `nextAriaLabel` / `todayLabel`;DS 子零件 = 元件名 + 部位(`PopoverTitle`) | FullCalendar 按鈕名 `prev` / `next` / `today`(上列網址) | 無 |
  | `CalendarTitle` | 本元件 `titleAs`(工具列標題);`PopoverTitle` / `DialogTitle` 同義 | FullCalendar `title`「text containing the current month/week/day」(上列網址) | 無(事件標題是 `CalendarEvent.title` 欄位,不是元件) |
  | `CalendarViewSwitch` | 本元件 `labels.viewSwitch` | FullCalendar 檢視名按鈕「button that will switch the calendar to any of the available views」(上列網址) | 無 |
  | `CalendarCreateButton` / `CalendarNavigation` | 本元件 `createLabel` / `onCreateEvent`、`navAriaLabel` | — (DS 內部部位名,② 以 DS 既有寫法為準) | 無 |

- 機械:`scripts/calendar-toolbar-parts-invariant.mjs`(TP1 預設排法 = 拆零件前的形狀、TP2 照文件用零件組的 = 不傳 `toolbar` 逐字同 DOM 同位置、TP3 間距 8 / 對齊格子區兩緣 / 高 = sm;`--selftest` 改一處預設排法必紅)。

## 來源(BL-112 / BL-127)

來源 = 事件從哪裡來(某一本行事曆、專案任務、公司活動)。**DS 只做零件,產品決定要不要放面板、放哪、要哪些操作** —— user 2026-12-01(逐字,BL-137):「Q4照你建議」(Q4 建議 = DS 做來源零件(資料模型、清單一列、新增入口、顯示 / 隱藏參數),產品決定要不要放面板、放哪、要哪些操作)。

| 零件 | 是什麼 |
|---|---|
| 資料模型 | `CalendarEventSource { id, name, color?, readOnly? }`;事件以 `CalendarEvent.eventSourceId` 指向其中一筆;Calendar 收 `eventSources` |
| 顯示 / 隱藏參數 | Calendar 的 `eventSourceVisibility`(受控,`{ [id]: false }` = 藏,沒寫 = 顯示 —— 同 DataTable 欄位顯示 `columnVisibility` 的形狀);產品存成使用者偏好,清單與月曆讀同一份 |
| 清單一列(常駐側欄) | `CalendarEventSourceItem`:〔勾選框(染成來源色)〕〔名稱〕……〔操作位 `actions`,例 ⋯ 改名 / 改色 / 移除〕;點名稱也切換;列自帶左右 loose 與 md 掃描列的上下內距;停用照 Checkbox 停用。**只放非浮層的清單**(常駐側欄、設定頁) |
| 清單一列(浮層) | 浮層的 body 是一份可選清單 → 走選單列,不用裸勾選框自組(`../../patterns/overlay-surface/overlay-surface.spec.md`「浮層的 body 是一份可選清單」,2026-09-17 user 拍板;最近的同目的寫法 `../../stories-helpers/scene/status-filter-popover.tsx` 的 Command + CommandItem 勾選):`<CommandItem checkbox checkboxColor={來源色} checked>`,勾選指示染成來源色(MenuItem 的 `checkboxColor`,原樣交給 Checkbox `color`)。**浮層清單不放「⋯」**:列是 listbox 的選項,選項裡不能再有按鈕;改名、改色、移除放常駐側欄或產品的管理頁。範例「多個來源:會議、任務與公司活動」的「來源」浮層長得像選單:沒有標題列(浮層以 `aria-label` 取名,`../Popover/popover.spec.md`「A11y 預設」naked popover)、`width="hug"` + `minWidth={240}`(= SelectMenu 預設下限,`../SelectMenu/select-menu.spec.md`「視覺 vs 語意」)—— user 2026-12-02 逐字「行事曆來源的選單，不要有 header 吧？直接用像是 select menu 那種 ssot,且最小寬度大概 240px左右看怎樣合適」(BL-198;240 這個值【AI 推導】照 SelectMenu);選單最後的「新增來源」開範例自己的對話框(先選種類、再選那一本或貼網址;BL-199,對話框內容仍由產品定) |
| 新增入口 | `CalendarAddEventSourceButton`:`Button tertiary sm` + Plus「新增來源」(面板裡「加一筆」的既有寫法,同 DataTable 排序面板「加排序」);`onClick` 必填(M23(f)) |

- **機制(DS 定)**【AI 推導,研究第四節】:顏色 = 事件自己指定的(含類別帶來的 `color`)> 來源的 > blue;色條永遠代表來源 —— 色條 = 來源色(沒有來源 → 事件的顏色),屬於某個來源的事件在有底色的長相也畫(幾何與有時段列的色條同一套:寬 2、離方塊左 / 上 / 下各 2【BAR-2PX(定)】),設了類別換的是底色(`./calendar.spec.md`「事件的兩種長相」前綴列【CLICKUP-BAR(定)】,user 2026-12-01 原話見 `./calendar-decision-ledger.spec.md`);來源 `readOnly` = 它的事件同單筆唯讀(不是按鈕、點了什麼都不發生);藏起來的來源,它的事件不畫(格陣、「+N」、週 / 日 / 議程同一份);類別(`categoryId`)與來源並存、不互相取代。三條判斷只住 `./calendar-layout.ts`(`eventsWithVisibleSources` / `calendarEventColor` / `calendarEventIsReadOnly`;色條 = `calendarEventBar`),判定表 `scripts/test-calendar-layout.mjs` S1–S4、S6。
- **給產品的提醒:建立事件時不要把來源色抄進 `event.color`**。`event.color` 是「這一筆自己指定的顏色」、優先於來源;抄進去之後,使用者把來源改色時這一筆不會跟著變。事件只記 `eventSourceId`,顏色交給來源。
- **來源色只有 12 色相、沒有 `neutral`**【AI 推導】:`neutral` 的意思是「不屬於任何類別」(「事件的兩種長相」neutral 那條),來源本身就是一種分類;來源沒傳色 = blue(與事件的最後一道相同)。
- **顯示 / 隱藏開關 = 勾選框染成來源色**(勾選框同時是顏色圖例)—— user 2026-12-01(逐字,BL-127):「這題應該是選甲，但還是要確保元件可以設計得ssot且符合我們一致的設計語言且不違背世界級的設計」。做法:消費既有 `Checkbox` 的類別色 `color`(規則住 `../Checkbox/checkbox.spec.md`「類別色」),不另做一顆;色值全取自 `../../tokens/categorical-color.ts`。世界級:MUI X Event Calendar 來源樹的勾選框不分狀態都染成來源色 `color: 'var(--event-main)'`(<https://github.com/mui/mui-x/blob/c491e013ab52c2341e723fb3ec97f31810ef09cb/packages/x-scheduler/src/event-calendar/resources-tree/ResourcesTree.tsx>);Google 日曆在左側清單取消勾選就藏起那一本「uncheck the calendar you want to hide」(<https://support.google.com/calendar/answer/37100?hl=en>)、改色「Pick the color for your calendar」(<https://support.google.com/calendar/answer/37095?hl=en>);Apple 行事曆「Changing a calendar’s color changes the color of all of its events.」(<https://support.apple.com/guide/calendar/icl1030/mac>)。
- **產品定**:有哪幾種來源、資料從哪來、誰能動;清單放工具列浮層或常駐側欄(研究 T1,user 交給產品);⋯ 裡有哪些操作(改色、改名、從清單移除 / 取消訂閱、刪除)與權限;「新增來源」對話框的內容;顏色與顯示與否的存法。
- **依來源分流「點了開什麼」不另開 API**:`shouldOpenDetail={(e) => e.eventSourceId !== 'tasks'}` + `onEventClick`(「日期格與事件方塊:可點或唯讀」依事件分流)。**依來源建立**留在產品的建立流程(先選種類、再選存到哪一本;唯讀來源不列進「存到哪一本」)。
- **不做**:詳情浮層內建「來源 / 行事曆」欄、讓產品選「依什麼上色」的參數 —— 2026-12-01 user 核准的方案一起撤回(`./calendar-decision-ledger.spec.md`「user 決定(2026-12-01,BL-161 來源色)」);來源改靠方塊最前面那一截來源色看出來。
- 命名三重測試【AI 推導】:

  | 名字 | ① 既有 DS 詞彙 | ② 世界級 | ③ 同字別義 |
  |---|---|---|---|
  | `eventSources` / `CalendarEventSource` / `eventSourceId` | 本元件 `event*` 前綴;`*Id` 指向清單裡一筆(`categoryId`) | FullCalendar `eventSources`(<https://fullcalendar.io/docs/eventSources>) | 不用 `sourceId`:DS 拖曳回呼的 `sourceId` 是「被拖的那一項」(`../TreeView/tree-view.tsx` `onDragEnd`);不用 `resource`(「四種檢視」不做的資源檢視) |
  | `eventSourceVisibility` | DataTable `columnVisibility`、欄位顯示面板 `visibility`(同形狀、同「沒寫 = 顯示」) | MUI X `visibleResources`(<https://mui.com/x/react-scheduler/event-calendar/resources/>) | 無 |
  | `CalendarEventSourceItem`(`visible` / `onVisibleChange` / `actions`) | DS 清單列 = `*Item`;受控 `X` / `onXChange`(`open` / `onOpenChange`);`actions` = 詳情 `eventDetail.actions` 的操作位 | — (② 以 DS 既有寫法為準) | 無 |
  | `CalendarAddEventSourceButton` | 本元件 `CalendarCreateButton` 同造字;字經 I18nProvider `calendar.addEventSource` | — | 無 |
  | `checkboxColor`(MenuItem / CommandItem) | MenuItem 既有 `checkbox` + Checkbox 的 `color`,部位前綴寫法同 MenuItem `startIconClassName` | 勾選框的顏色參數叫 `color`:MUI Checkbox `color`(<https://mui.com/material-ui/api/checkbox/>)、Mantine Checkbox `color`(<https://mantine.dev/core/checkbox/>) | 無(DS 原始碼沒有別的 `checkboxColor`) |

## 檢視先開一種(BL-096)

下游 Tasks 行事曆先只做好月檢視,日 / 週擺出來、停用並說明原因。`views` 的一項可寫成 `{ view, disabled, disabledReason }`(參數名沿用 SegmentedControlItem / DropdownMenuItem 的 `disabled` + `disabledReason`):

- 停用的項目照畫在檢視切換裡、不能切過去;有原因的方向鍵停得到、滑過與聚焦出 Tooltip(上方)、讀屏念得到原因 —— 規則住 `../SegmentedControl/segmented-control.spec.md`「狀態 › disabled」。
- 「只開一種檢視時不畫切換」(「工具列」檢視切換條)**數的是全部的項目、含停用的**:月 + 停用的日 / 週 = 3 項,照畫【AI 推導,研究 BL-096 第 9 條】。
- `defaultView` 預設 = **第一個沒停用的**(2026-12-01 前 = `views[0]`);`view` / `defaultView` 指到停用的項目 → 開發期警告、畫第一個沒停用的(停用項不得是目前的值,同 SegmentedControl 契約)。週檢視星期列的日期鈕只在日檢視沒停用時才是按鈕。
- 範例「檢視先開一種:週 / 日即將推出」;機械 `scripts/disabled-reason-invariant.mjs` CAL-*。

## 被引用(auto-maintained,Dim 3 reciprocal audit)

> 本節由 `scripts/add-reciprocal-pointers.mjs` 自動維護,列出在 SSOT 語境下指向本 spec 的其他 spec。若要手動補充,寫在本節之前。

- `checkbox.spec.md`
