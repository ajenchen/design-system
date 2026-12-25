# calendar-decision-ledger.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/components/Calendar/calendar-decision-ledger.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## 檔頭:2026-11-27 從 calendar.spec.md 抽出的經過

規則留在 `calendar-decision-ledger.spec.md`「決定來源總帳」。

- 檔頭「來源總帳」之後:「(2026-11-27 從 `calendar.spec.md` 整段抽出「決定來源總帳」一節:「user 決定」表、「維持」表、「總帳更正 #1–#9」與「AI 推導清單」,因為 `calendar.spec.md` 扣掉自動維護段後 542 行,超過 `packages/design-system/ds-canonical/hooks/lib/_size_budget.sh` 一般規格的上限 500;內容逐字不改,只加`calendar-decision-ledger.spec.md`頭)」

## BAR(定)字高圓頭色條(2026-11-25,2026-12-02 由 BAR-2PX 取代)

規則留在 `calendar-decision-ledger.spec.md`「決定來源總帳」。

| BAR(定)(**2026-12-02 由 BAR-2PX(定) 取代**) | 有時段事件的色條 = 字高、上下置中、圓頭(寬 4、間隔 4 不變);2026-11-25 決策總帳 | 「選 a 字高+圓頭好了，把色條視為字的一部分也一樣是有韻律的，且撐滿的話跟文字的落差有點太大且事件之間的間隔也不明顯」(A 字高圓頭 / B 撐滿圓頭 / C 撐滿直角三個對照版本是 AI 做的圖)。當時的實作:高 = `text-body` 的字級 token `--font-body-size`(14,不寫死)、在 24 的列裡上下置中(上下各 5,相鄰兩條色條之間 4 + 5 + 5 = 14);圓頭 = `rounded-sm`(`packages/design-system/src/tokens/radius/radius.css`「短邊 ≤ 10px 用 sm」,寬 4 的 2px 圓角 = 兩端半圓)。世界級:Apple 行事曆 macOS 26 / 27 月檢視有時段事件 = 約一行字高的圓頭短豎條、上下置中(<https://support.apple.com/guide/calendar/symbols-used-in-calendar-symbls/27.0/mac/27>);另一種做法 Cron(2022 官方月檢視圖)撐滿列高(<https://www.cron.com/changelog/2022-01-17-month-view>)。 |

## TIMEFIELD(定)在事件詳情的用法、DT-BOTTOM(定)底部留白 12(都已被取代)

規則留在 `calendar-decision-ledger.spec.md`「決定來源總帳」。

- TIMEFIELD 列「決定」欄:「詳情時間欄平常的顯示 = `DatePicker.Range` 檢視加選填的「自動合併」(`Intl` `formatRange`:同一天合併、跨日寫兩端;DatePicker 預設關),Calendar 詳情打開它(見「事件詳情浮層」時間欄);2026-11-25 決策總帳」
- DT-BOTTOM / DT-DELETE / TOOLTIP-PF 原本同一列,其中 DT-BOTTOM 那一段:「DT-BOTTOM(**2026-11-27 由 DT-CUSTOM(定) 取代**):詳情底部留白量就地編輯的框,框底到浮層內文底 = 12(看得見的類別標籤到浮層內緣 16 / 寬鬆密度 18)。」

## DETAIL-WIDTH(定)事件詳情寬 416(2026-11-26,2026-12-08 起已被取代)

規則留在 `calendar-decision-ledger.spec.md`「決定來源總帳」。

| DETAIL-WIDTH(定)(**2026-12-08 由 DT-SPLIT 取代**) | 事件詳情寬 416(26rem,見「事件詳情浮層」寬;取代第一輪 detail-width 點選「可以」的 352);2026-11-26 第三輪決策卡(2026-11-27 起外殼開版面間距大檔、寬 432,見 DT-CUSTOM(定)) | 卡上選「A:放寬到 416,照同一條「進編輯不被裁」規則」;對話 AskUserQuestion 點「可以,改成 416」 |

## SHELL-FRAME(定)、DT-CUSTOM(定)裡已被取代的部分

規則留在 `calendar-decision-ledger.spec.md`「決定來源總帳」。

- SHELL-FRAME 列,接在「有框時長得跟表格十分類似;」之後:「`bordered={false}` 意思同 DataTable(這一部分 2026-11-29 由 FRAME-FLUSH(定) 取代:框跟著貼邊走、`bordered` 已移除);」
- SHELL-FRAME 列,接在「(見「外殼」;」之後:「取代 2026-11-26 AI 選的「工具列在框裡」」
- DT-CUSTOM 列代號後的標注:「(**「寬 432」2026-12-08 由 DT-SPLIT 取代**)」
- DT-CUSTOM 列「決定」欄,接在「最後一欄 → 底 = `tight`」之後:「(寬鬆密度 16;取代 DT-BOTTOM 的 12)」
- DT-CUSTOM 列「原話」欄,接在「(逐字節錄;」之後:「2026-11-28 前本格把前兩件併在「T1 / T2 照 AI 建議」裡,T2 是 FieldGroup 通則、已撤回」

## WEEK-LOOK(定)、WEEKDAY-HEAD-PLAIN(定)的讀法沿革與出處

規則留在 `calendar-decision-ledger.spec.md`「user 決定(2026-11-28 第二段:週 / 日 / 議程;規格住 `./calendar-views.spec.md`)」。

- WEEK-LOOK 列「決定」欄,接在「依較晚的 CLICKUP-BAR」之後:「前一版依 SOURCE-STRIP 縮小為「不畫類別色條」的讀法已失效」
- WEEKDAY-HEAD-PLAIN 列「決定」欄末:「**推翻**:154 決策頁(<https://claude.ai/artifact/9z8Bkydghaxg9AP2f7JxEF>)第 6 題甲「星期列 500 / 85%」(user 當時「第六題先選甲」)、下方維持表 P6 的 `text-foreground` 與總帳更正 #9(Q17)「灰底維持現狀」」

## SOURCE-STRIP(定)的三則原話與長相(2026-12-01 同日由 CLICKUP-BAR 取代)之一:導言

規則留在 `calendar-decision-ledger.spec.md`「user 決定(2026-12-01,BL-161 來源色)」。

SOURCE-STRIP 原話三則(逐字;2026-12-01 同日由 CLICKUP-BAR 取代,原話留作紀錄)。第一則是 user 描述線上行事曆的畫法;協調者據此提了方案(下表的長相表 + 細節),user 第二則回覆核准那個方案;第三則是 user 看過週檢視確認圖(時間格的淡底方塊也露一截)後的回覆,協調者回「對,所有有底色的事件同一套規則」。外部依據只有 user 的觀察,沒有一手文件寫這條規則。

## SOURCE-STRIP(定)的三則原話與長相之二:原列

規則留在 `calendar-decision-ledger.spec.md`「user 決定(2026-12-01,BL-161 來源色)」。

| SOURCE-STRIP(定)(**2026-12-01 由 CLICKUP-BAR 取代**,下表最後兩列) | 有時段(透明底、前面一條色條):色條 = 來源色(沒設類別)/ 類別色(設了類別),現行不改。全天 / 跨日長條等有底色的方塊:沒設類別 → 淡底 = 來源色;設了類別 → 淡底 = 類別色,**最前面露出一截來源色** —— 寬 4、顏色深淺跟有時段的色條同一階(step-6,`CAT_ACCENT`);跨週長條每一段最前面都有;事件沒有來源、或來源色跟類別色相同時不出現(細節由協調者提、user 一起核准;落地見 `packages/design-system/src/components/Calendar/calendar.spec.md`「事件的兩種長相」前綴列)。週 / 日時間格的淡底方塊同一套(第三則;WEEK-LOOK 的「沒有色條」2026-12-01 起縮小為不畫類別色條【AI 解讀】)。連帶撤回(同一個方案):讓產品選「依什麼上色」的參數、「一個畫面只代表一件事」、詳情卡內建「行事曆」欄,都不做 | 第一則:「我看懂了, google calendar事件 在有底色的情況,預設是來源色 如果有設定類別，底色會像是蓋上了一個類別色並在前面露露出一截來源色, 變為視覺上看起來像是類別底色前面有一槓的來源色 如果是沒有底色的只有前面一槓的那種事件， 則那一槓預設來源色，如果有設定類別那一槓就直接變成類別色」;第二則(核准方案):「行事曆照 google」;第三則(看過週檢視確認圖):「週檢視照圖，這樣邏輯才一致吧？」 |

## CLICKUP-BAR 色條形狀:撐滿方塊高、寬 4(2026-12-02 由 BAR-2PX 取代)

規則留在 `calendar-decision-ledger.spec.md`「user 決定(2026-12-01,BL-161 來源色)」。

| CLICKUP-BAR 色條形狀(定;**2026-12-02 由 BAR-2PX(定) 取代**,下一列) | 有底色長相裡的色條:撐滿方塊高(維持 SOURCE-STRIP 那一截的高度)、寬 4、四個角都圓(短邊 4 → `rounded-sm` = 兩端半圓),自己是一個圓角形狀、不靠方塊圓角裁切(接續段方塊左緣維持直角、色條四角照樣圓);字的左緣照舊 8。沒有底色的長相(有時段透明列)照舊 BAR(定)字高圓頭。協調者曾把它轉成「字高 BAR 放進方塊」,user 更正 | user 問:「但為何圖一上線前程式碼凍結左側沒有圓角？另外我也想問，關於圓角，還是其實乾脆槓線自己四邊視覺上都有圓角就好」;更正:「我指的都要有圓角但沒有說要改變其高度喔」;接續段方塊左緣(2026-12-02):user「還是維持現狀好了？」,協調者答維持(問句,依協調者回覆記為維持現狀);四角對稱(2026-12-02,看週檢視確認圖):「圖一這裡的圓角沒有對稱欸」→「為什麼要我挑？圓角左右對稱不就是一翻兩瞪眼的事情嗎」(四角對稱 + 高度不變兩個條件 → 方塊不裁色條) |

## 色條落地細節的歸屬(SOURCE-STRIP 版與 CLICKUP-BAR 版)

規則留在 `calendar-decision-ledger.spec.md`「user 決定(2026-12-01,BL-161 來源色)」。

「整個方塊高、形狀跟著方塊左緣(起頭那段圓角、接續那段直角)、字的左緣不動、滑過 / 唯讀 / 深色 / 中性灰的組合」是 SOURCE-STRIP 那一版協調者交辦的落地細節,不在上表原話裡【AI 推導 / 協調者細節】(畫面在 user 看過的月 / 週確認圖裡)。CLICKUP-BAR 版:四角圓、四角左右對稱是上表 user 原話;「撐滿高」= user 說不改高度(「沒有說要改變其高度」),維持 SOURCE-STRIP 那一截的高度(那個高度本身是 SOURCE-STRIP 的協調者細節);字左緣 8 是【AI 推導 / 協調者細節】;畫法(不定位的 flex 子項)、滑過 / 唯讀 / 深色 / 中性灰組合、週 / 日高方塊裡字那一欄的擺法是【AI 推導 / 協調者細節】。

## BAR-2PX(定)示意圖的實量

規則留在 `calendar-decision-ledger.spec.md`「user 決定(2026-12-01,BL-161 來源色)」。

- BAR-2PX 列「決定」欄:「取代上一列的「撐滿方塊高、寬 4、四角圓」與 BAR(定) 的「字高、上下置中、寬 4」」
- BAR-2PX 列「決定」欄末:「示意圖(注入 CSS 的實量:寬 / 離左 / 離上 / 離下 = 2 / 2 / 2 / 2、色條高 = 方塊高 − 4、字左緣 8)由協調者做給 user 看」

## TITLE-MONTH(定)取代了哪個寫法

規則留在 `calendar-decision-ledger.spec.md`「決策紀錄(2026-12-02,工具列標題)」。

- TITLE-MONTH 列「決定」欄,接在「月檢視不變。」之後:「取代 `packages/design-system/src/components/Calendar/calendar-views.spec.md`「工具列」標題 D4 原寫法(週 / 議程起訖日期區間、日 `dateStyle: 'full'` 帶星期 —— 那是研究推導,不是 user 定的)。」

## DT-SPLIT(定)原列的「決定」欄(寬 288 與改開始整筆移,後來各有新決定)

規則留在 `calendar-decision-ledger.spec.md`「決策紀錄(2026-12-08,事件詳情:挑欄位、起訖拆兩列、自訂方塊的分界;BL-353)」。

- DT-SPLIT 列「決定」欄:「詳情的起訖拆成「開始」「結束」兩列、寬回到 Popover 預設 288(**這半句 2026-12-09 由 DT-WIDTH-360(定) 取代**)。**取代** TIMEFIELD(定)在詳情裡的一段合併文字(DatePicker 的 `formatRange` 選項本身照留)、DETAIL-WIDTH(定)的 416 與 DT-CUSTOM(定)裡的「寬 432」;DT-CUSTOM 其餘各項不變。各自一個 Field、改結束只改結束 =【AI 推導】;改開始整筆移原為【AI 推導】,2026-12-12 由 DT-START-SHIFT(定)定案(見下方該表);結束早於開始 = 留在編輯中、結束欄標錯 + 一句說明(照 InlineEdit「驗證」與 form-validation 既有規則,2026-12-08 規格核對 M7)(見「事件詳情浮層」內文欄位「開始 / 結束」、寬)」

## SHORT-30(定)、MIDNIGHT-EXTEND(定)各取代了哪個寫法、有哪幾個做法

規則留在 `calendar-decision-ledger.spec.md`「決策紀錄(2026-12-08,週 / 日短事件;BL-356)」。

- SHORT-30 列「決定」欄,接在「不加高)。」之後:「**取代** `packages/design-system/src/components/Calendar/calendar-views.spec.md`「事件方塊」原本的「至少畫 15 分鐘高」與「不到 30 分不寫字」(兩條都是 AI 推導)。做法甲(撐到一行字)與乙(縮字擠一行)、丙(照比例照寫)由 AI 依四家對照擬、附對照圖」
- SHORT-30 列「決定」欄末:「開始在 23:30 之後的怎麼畫見下一列 MIDNIGHT-EXTEND(定)(2026-12-09 前只畫到 24:00 =【AI 推導】,已取代)」
- MIDNIGHT-EXTEND 列「決定」欄中段:「**取代** `packages/design-system/src/components/Calendar/calendar-views.spec.md`「事件方塊」位置原本的「只畫到 24:00、字被裁掉、出完整標題提示」(AI 推導)。三個做法由 AI 擬、附對照圖:甲 = 壓回 24:00(字被裁)、乙 = 整塊往上挪、丙 = 往下畫過 24:00」

## FIELD-ORIENT(定)「詳情欄位垂直排」那半句(2026-11-25,2026-12-24 由 FIELD-HORIZONTAL 取代)

規則留在 `calendar-decision-ledger.spec.md`「決定來源總帳」。

- FIELD-ORIENT 列「決定」欄:「詳情欄位垂直排(標籤在上);值欄對齊不論方向都要成立、寫進 SSOT(`../Field/field.spec.md`「閱讀情境」);2026-11-25 決策總帳」。原話留在總帳那一列(後半句「對齊不論方向都要成立」仍有效)。
- `calendar.spec.md`「事件詳情浮層」內文欄位當時寫:「(**垂直排**:`Field` + `FieldLabel`、標籤在上(Field 預設方向),包在一個 `FieldGroup` 裡)」;外殼當時寫:「垂直排的就地編輯框外伸 `--field-bleed`(13)進這 24 裡」。

## U1 第二種情境的需求來源

規則留在 `calendar-decision-ledger.spec.md`「決定來源總帳」。

- U1 列「原話」欄,接在「「1 可以、2 乙」」。」之後:「需求來自下游產品回報。」

## 「AI 推導清單」原文(逐條列舉,含 8 處「已被取代」標注)

規則留在 `calendar-decision-ledger.spec.md`「AI 推導清單(user 可推翻;看得見的列進發版確認頁)」。

第一段不開 `view`〔**已被取代**:見 `packages/design-system/src/components/Calendar/calendar-views.spec.md`「API」〕;第一段不開顯示用時區 `timeZone`(格子、「今天」與時間字一律瀏覽器時區);第二段 API 形狀 `view` / `defaultView` / `onViewChange` / `views`;事件方塊第三種選項 `eventDetail` 與單筆 `readOnly`;重複事件不進資料模型(產品先展開);只有日期沒標全天 → 全天;`end` 不含;時區 / 日光節約 / 異常資料;月格只顯示開始時間(滿 24 小時的有時段長條只在含真起點那一段、窄寬時不顯示)、`eventTimeFormat` 整份取代預設;有時段事件時間與標題同一行一起截斷、中間隔 4;全天長條拿掉左側色條(色條只給有時段)〔**已被取代**:屬於某個來源的有底色長相 2026-12-01 由 CLICKUP-BAR(定) 取代 —— 字前面有來源色條,幾何再由 BAR-2PX(定) 定;沒有來源的照舊沒有色條〕;neutral 事件色(`--secondary` 長條 / `--secondary-hover` 滑過 / `--color-neutral-9` 色條)、沒傳或認不得的顏色 = blue;車道分配、格內排序、逐格切;「+N」切開處與清單裡跨日列的斷開端也直角(依 Q3(定)「一律」);長條 DOM 放第一個可見日的格子;每格列數算式、「+1」出現條件;「+N」的內距、窄時不另換字;焦點框往外;格子下內距 4、格最小高(含格線 1)、事件列不被壓扁(放不下由格子裁掉)、容器太矮時捲動;日期框寬於 24 時左右內距 8;`renderEventTile` 限一列高、多收 `segment`;格內鍵盤為「+N」與跨日長條補的順序、從每一天進格、`Esc` 回進格那一天;清單裡唯讀事件照列、純文字不可點;以格為中心的可用高、開啟焦點、半列公式;被點那一列在詳情開著時維持滑過色;詳情的標題放標題列、全天開關直接切換、時間用一個 `DatePicker.Range`〔**「時間用一個 `DatePicker.Range`」已被取代**:2026-12-08 由 DT-SPLIT(定) 起訖拆成「開始」「結束」兩列、各自一個欄位〕;詳情有哪些欄位(地點 / 說明 / 類別 / 額外)與各欄平常 / 編輯的長相;詳情可編輯時空欄位照列(顯示 placeholder)、只能看時空欄位不列;詳情錨點(被點的那個元素)、本元件的層次、點外面先提交再關;載入中一條骨架、仍可操作;窄寬斷點看欄寬、不自動切議程、檢視切換不換下拉〔**「檢視切換不換下拉」已被取代**:2026-12-04 D14 起工具列放不下時檢視切換換成下拉鈕,見 `packages/design-system/src/components/Calendar/calendar.spec.md`「工具列」窄寬那條〕;工具列改 ChromeHeader、導覽群到標題 8(ChromeHeader 子項間距,改前 16)〔**「工具列改 ChromeHeader」已被取代**:2026-11-27 起工具列移到格子區框外、是一列 `sm` 控件(不是 ChromeHeader),子項間距 `gap-2` 仍是 8;user 確認的原話與決定見 SHELL-FRAME(定)與 `packages/design-system/src/components/Calendar/calendar.spec.md`「工具列」「外殼」〕、「今天」只搬鍵盤停靠點不搶焦點、檢視切換用 SegmentedControl、不內建快捷鍵;星期列內距(四邊 4、列高 32);隱藏週末的鍵盤落點(方向鍵 / Home / End / PageUp / PageDown 跳過被藏的日子、今天或 1 號被藏時的停靠點);週數第一週的資料來源 = CLDR `minDays`、週數欄格線同日期格(「灰底條延伸到欄頭」2026-11-29 隨 WEEKDAY-HEAD-PLAIN(定) 拿掉);週 / 日星期列拿直線的寫法 = 格線透明、寬照舊 1;載入中日期名稱不念筆數;窄寬門檻欄寬 ≤ 60;A11y:週數欄欄頭 `columnheader`、週數格 `rowheader`(名稱「第 N 週」、不是操作目標)〔**已被取代**:開了週檢視,週數是按鈕,見 `packages/design-system/src/components/Calendar/calendar.spec.md`「A11y 預設」〕;星期列移進格陣(`row` / `columnheader`)、今天 `aria-current` 與名稱前的「今天,」、日期停靠點與事件列的讀屏名稱格式、「+N」讀屏名稱、`labels` 物件收全部讀屏字串〔**已被取代**:已有個別參數的字串不收,見 `packages/design-system/src/components/Calendar/calendar.spec.md`「A11y 預設」〕;四種檢視各自的用途描述;詳情時間欄的時間寫法與月格同一份(日期段 = DatePicker 的預設日期寫法,補零由 DATE-TIME(定)決定);日期段參數 `eventDateFormat` 的形狀(= DatePicker `DateFormatOptions`)、套用範圍(詳情時間欄 + 議程滿 24 小時的有時段事件,不含標題 / 星期 / 議程左欄 / 讀屏日期)、只取日期欄位、`locale` 管整串字(含區間連接字)、style 與欄位混寫時改 short style、換語系時編輯中日曆面週起始日仍跟格陣(2026-11-29 BL-069)、選了類別 `color` 一起換、欄位順序與三個佔位字、詳情寬的算式(值由 user 2026-11-26 選 416【DETAIL-WIDTH(定)】)〔**已被取代**:2026-12-08 由 DT-SPLIT(定) 回到 Popover 預設 288,2026-12-09 再由 DT-WIDTH-360(定) 定為 360,不再有算式〕、從清單開的虛擬錨點、事件移走時跟過去、全天切換的記憶只存在 Calendar 存活期間、詳情開著時那一段維持滑過色(格陣與清單都套);`eventDetail.isEditable`(詳情只能看)與它的第三種情況(外部同步寫不回去)。2026-11-26 起改由 user 決定(見上方 user 決定表):詳情往哪一側開(原本這裡的「側邊朝格陣中央、用點擊點 / 進格那一天所在的欄判斷」已撤)→ DT-DIRECTION(定,2026-11-26 已實作);詳情時間欄日期段不補零 → DATE-TIME(定,2026-11-26 已實作:一律補零、時間 12 / 24 跟語系);週數欄寬(原本這裡的「週數欄寬用 `calc(2 × 4 + 2ch)`」已撤)→ WEEKNUM-BOX(定,欄寬 33,見「Cell 規則」週數欄);「+N」的圓角與字色 secondary、清單標題文字格式與寬的取法 → MORE-BTN(定,維持現狀);截斷提示只在滑過或看得見的焦點時開(用滑鼠關詳情後不跳)→ TOOLTIP-PF(定)。
