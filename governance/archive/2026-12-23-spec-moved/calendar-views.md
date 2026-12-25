# calendar-views.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/components/Calendar/calendar-views.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## 檔頭:2026-11-28 另開一份的經過

規則留在 `calendar-views.spec.md`「實作狀態」。

- 檔頭「`calendar-views.spec.md`是 Calendar 第二段(週 / 日 / 議程)的規格」之後:「(2026-11-28 新開:`calendar.spec.md` 扣掉自動維護段已近 `packages/design-system/ds-canonical/hooks/lib/_size_budget.sh` 一般規格的上限 500,月檢視那份只留指標)」
- 「實作狀態」的版本註記:「0.1.0-beta.154 第一批:API、週 / 日時間格(版面、時間欄、全天列、事件方塊、重疊與「+N」、現在時間線、點空白新增、鍵盤)、議程、檢視切換。」
- 「實作狀態」月檢視週數點了切週檢視的版本註記:「0.1.0-beta.160 已做」

## `views` 的預設檢視與順序:原話節錄與升級影響(2026-12-11 → 0.1.0-beta.162)

規則留在 `calendar-views.spec.md`「API(第二段新增)」。

- 「預設檢視」條,接在【DEFAULT-MONTH(定)】之後:「(user 2026-12-11「我覺得ds可以預設開啟月？」,協調者問「預設開月、沒有月才開第一個」後回「可以」;原話與出處 `governance/backlog/items.json` BL-435 `source`)」
- 「預設檢視」條末:「0.1.0-beta.161 以前 = 第一個沒停用的(2026-12-01 前 = `views[0]`):沒寫預設、陣列第一個不是月的產品,升級後打開的檢視從第一個變成月。」
- 「`views` 預設 `['month']`」條:「不傳 `views` 的產品升級後畫面不變(0.1.0-beta.153 以前只有月檢視、沒有切換鈕)」

## 工具列標題:兩條前例的原句與 2026-12-02 實測的出處

規則留在 `calendar-views.spec.md`「工具列(各檢視)【AI 推導,除非另標】」。

- 「標題」條,接在「原話見 `packages/design-system/src/components/Calendar/calendar-decision-ledger.spec.md` TITLE-MONTH 列」之後:「;取代研究推導的 D4 寫法「週 / 議程 = 起訖日期區間、日 = `dateStyle: 'full'`」」
- 「月份區間的字樣要與單一月份標題一致」的依據:「【AI 推導,依兩條前例:`packages/design-system/src/components/Calendar/calendar-formatters.ts` 長條讀屏日期「不用 formatRange:zh-TW 的區間會換成…數字樣式、與單日…不一致」、`packages/design-system/src/components/DatePicker/range-format.ts` `formatRangeWithDateSegment`「日期段分屬兩端 → 兩端各自整段寫,中間接 Intl 這個語系的區間連接字」】」
- 2026-12-02 實測各語系字樣的出處:「(同月 / 跨月 / 日是 Storybook 的 Chromium 畫出來的字,閘 VT1–VT5)」
- 同上:「(zh-TW 跨年、en-US、ja-JP 是 Node 24 的 Intl,判定表 S8)」

## 週 / 日星期列、時間欄、時間格在 2026-11-29 前的寫法

規則留在 `calendar-views.spec.md`「週 / 日檢視」。

- 「星期列」條,接在「都不畫直線**」之後:「(2026-11-29 前每欄 `border-r border-divider`、與時間格欄線對齊)」
- 「星期列」條,接在【WEEK-HEAD-CENTER(定)】之後:「(2026-11-29 前靠左排 = 研究第十節實拍探針的排法)」
- 「星期列」條「整組水平置中」的對照:「跟月格星期列置中是同一條(月格【C10(改)】「…所以星期可能置中…」)」
- 「時間欄」條,世界級(字的上下位置)之後:「2026-11-29 前寫「照週數欄同一套」(user 追問「佔位邏輯是否應該跟週數類似」→ 研究 8.2)、左右各 4(欄寬 66):視覺上不成立 —— 週數字在 24 框裡置中,離格線約 7.3,靠右的時間字只離 4。」
- 「時間格」條,接在「半小時事件方塊 = 月格事件列 24」之後:「(2026-11-29 前直接等於列高單位 24、一小時 48(研究 D22),半小時方塊只剩 21)」

## 週 / 日事件方塊:縫、24:00 與短事件的舊寫法,「+N」長相的收斂經過

規則留在 `calendar-views.spec.md`「事件方塊【WEEK-LOOK(定)】」。

- 「位置」條【SLOT-29(定)…】裡:「上下 2026-11-29 前是 1」
- 「位置」條,接在「「+N」方塊同一支。」之後:「2026-11-29 前高只扣 2、下緣貼著線(實量「衝刺規劃會議」14:00–15:30:上縫 1、下縫 0)。」
- 「位置」條,接在過夜事件那一句之後:「2026-12-09 前只畫到 24:00、方塊比 24 矮、字被裁掉、另出完整標題提示(AI 推導,已取代)。」
- 「位置」條,接在【MIDNIGHT-EXTEND(定)】之後:「(user 2026-12-09「確定不違背世界級的設計就照你建議」;協調者核對的條件:四家裡 FullCalendar、React Big Calendar、MUI X 往下畫過 24:00,Toast UI 裁到 24:00,沒有一家往上挪;三個做法與原話出處見 `packages/design-system/src/components/Calendar/calendar-decision-ledger.spec.md` MIDNIGHT-EXTEND 列)」
- 「內容」條末:「(2026-12-08 前不到 30 分不寫字、只有提示,是 AI 推導)」
- 「來源色條」條後半:「與 WEEK-LOOK 原話「…其實事件都不會有左側垂直槓線…」(全句見 `packages/design-system/src/components/Calendar/calendar-decision-ledger.spec.md` WEEK-LOOK 列)的關係【AI 解讀】:WEEK-LOOK 的「沒有色條」照舊管沒有來源的事件(有底色的長相不畫色條);有來源的事件依較晚的 CLICKUP-BAR(色條永遠代表來源)一律畫,前一版「縮小為不畫類別色條」的讀法隨 SOURCE-STRIP 一起失效。」
- 「重疊與「+N」」節「「+N」長相」條:「【AI 建議、依 SSOT 收斂:第七輪 user 是問句「用浮層底色跟用tertiary按鈕底色然後照事件邏輯一樣疊一層底，到底哪個比較合理比較SSOT?視覺有差異？」,協調者收斂為 tertiary + 墊底(「+N」是按鈕;浮層底色是浮層語意),實作圖給 user 看,不是 user 決定】」
