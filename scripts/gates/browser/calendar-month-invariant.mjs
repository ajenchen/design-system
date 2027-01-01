#!/usr/bin/env node
// @implements packages/design-system/src/components/Calendar/calendar.spec.md#外殼 「外框只圍**格子區**」
// @implements packages/design-system/src/components/Calendar/calendar.spec.md#外殼 「- **工具列 → 格子區 = `tight`**」
// @implements packages/design-system/src/components/Calendar/calendar.spec.md#外殼 「工具列兩端預設對齊格子區兩緣(第一顆鈕左緣 = 框左緣、「新事件」右緣 = 框右緣」
// @implements packages/design-system/src/components/Calendar/calendar.spec.md#工具列 「- **一列 `sm` 控件,在格子區的框外**」
// @implements packages/design-system/src/components/Calendar/calendar.spec.md#間距【SPACING 「| 日期框 | 24 × 24(高 = 一列的高),離格頂 4、離格左 4」
// @implements packages/design-system/src/components/Calendar/calendar.spec.md#事件詳情浮層 「欄位回到「選擇類別…」、事件的顏色回到來源色 → blue」
// @implements packages/design-system/src/components/Calendar/calendar.spec.md#外殼(五種檢視共用)【AI 推導:既有規則落地,除非另標】 「- **貼邊 = 一定沒有框,也沒有自己的底**」
// @implements packages/design-system/src/components/Calendar/calendar-views.spec.md#事件方塊【WEEK-LOOK(定)】 「- 時間都放不下就整個不寫,刪節號只會是標題的」
// @implements packages/design-system/src/components/Calendar/calendar-views.spec.md#事件方塊【WEEK-LOOK(定)】 「- **兩行的方塊,時間分三階**」
// @implements packages/design-system/src/components/Calendar/calendar-views.spec.md#事件方塊【WEEK-LOOK(定)】 「跨過半夜的事件,隔天那一塊的第二階寫幾點結束」
// @implements packages/design-system/src/components/Calendar/calendar.spec.md#日期格與事件方塊:可點或唯讀 「- **事件一律點得開**【EVENT-OPEN(定)】:畫得出來的事件就有資訊可看,點了就要看得到」
// @implements packages/design-system/src/components/Calendar/calendar.spec.md#Cell 規則 「(4 + 24 + 4 + 24 + 4 + 1 = 61;兩個 24 跟著瀏覽器字級變)」
// @implements packages/design-system/src/components/Calendar/calendar.spec.md#Cell 規則 「回傳要寫的數字;不傳 = 照語系算(下方「第一週怎麼算」)」
// @implements packages/design-system/src/components/Calendar/calendar.spec.md#Cell 規則 「所以同一個月裡的 99 與 100 對齊同一條中線;兩位以內照舊 33。」
// @implements packages/design-system/src/components/Calendar/calendar.spec.md#間距【SPACING 「= 格子內距 4 + 左右內距各 8 + 最長那個週數的字寬 + 格子內距 4 + 格線 1」
// @implements packages/design-system/src/components/Calendar/calendar.spec.md#每格筆數 「列高、日期框高 = 量到的日期那一列,瀏覽器字級 16 = 24、字級調大跟著變高」
// @implements packages/design-system/src/components/Calendar/calendar-views.spec.md#議程【AGENDA(定)】 「**日期對第一筆的標題、星期對它的第二行**」
// @implements packages/design-system/src/components/Calendar/calendar-views.spec.md#議程【AGENDA(定)】 「標題 `text-body font-medium`(14 / 500),第二行 `text-body` 一般字重(14 / 400)」
// @implements packages/design-system/src/components/Calendar/calendar-views.spec.md#議程【AGENDA(定)】 「色條離左 / 上 / 下各 2、寬 2(同月格),**色條到字 8**」
// @implements packages/design-system/src/components/Calendar/calendar-views.spec.md#議程【AGENDA(定)】 「跨日事件在涵蓋的每一天各列一次,第二行寫「第 2 天，共 5 天」」
// @implements packages/design-system/src/components/Calendar/calendar-views.spec.md#議程【AGENDA(定)】 「**頂端一條 1px `border-divider`**、最後一天畫底線收尾」
// @implements packages/design-system/src/components/Calendar/calendar-views.spec.md#年檢視【YEAR(定)】 「寬、每天的間距、圓的大小都是它的(標準密度寬 220、寬鬆 248),不縮放、不被拉寬」
// @implements packages/design-system/src/components/Calendar/calendar-views.spec.md#年檢視【YEAR(定)】 「每一段一樣寬、最小 = `--layout-space-loose`」
// @implements packages/design-system/src/components/Calendar/calendar-views.spec.md#年檢視【YEAR(定)】 「框 → 第一排 12、兩排之間 24」
// @implements packages/design-system/src/components/Calendar/calendar-views.spec.md#年檢視【YEAR(定)】 「有幾件都是一顆,隱藏的來源不算」
// @implements packages/design-system/src/components/Calendar/calendar-views.spec.md#年檢視【YEAR(定)】 「清單開在日子**正下方**,放不下才翻到上面,不蓋住日子」
// @implements packages/design-system/src/components/Calendar/calendar-views.spec.md#年檢視【YEAR(定)】 「關掉清單、切到那天的日檢視,跟清單標題列的日曆圖示同一個落點;沒開日檢視時不切」
// @implements packages/design-system/src/components/Calendar/calendar-views.spec.md#年檢視【YEAR(定)】 「貼不貼邊都沒有框,只在工具列下面留一條 1px `border-divider`(同貼邊的議程),內容一路捲到容器底邊」
// @implements packages/design-system/src/components/Calendar/calendar-views.spec.md#年檢視【YEAR(定)】 「按在格子區裡、第一下卻不在目前這塊格子區的連點一律不收」
// @implements packages/design-system/src/components/Calendar/calendar-views.spec.md#年檢視【YEAR(定)】 「停在第一天 / 最後一天,不跨到隔壁月曆」
// @implements packages/design-system/src/components/Calendar/calendar-views.spec.md#年檢視【YEAR(定)】 「切進年檢視時,目前那個月(`referenceDate`)捲進畫面;整張(月份名稱到最後一列)看得到就不動」
// @implements packages/design-system/src/components/Calendar/calendar-views.spec.md#年檢視【YEAR(定)】 「回到今年、今天那個月捲進畫面(規則同上,今天那一格一定看得到)、鍵盤停靠點落在今天」
// @implements packages/design-system/src/components/Calendar/calendar-views.spec.md#窄寬度(D24) 「「星期 + 日期框」超出這一欄時也縮,日期框不超出欄」
// @implements packages/design-system/src/components/Calendar/calendar.spec.md#窄寬度(桌機 RWD) 「長多少,134 就加多少,所以寫了時間時標題一樣看得到兩個字」
/**
 * @gate-contract
 *   保證: Calendar 月檢視畫出來的骨架與間距照 calendar.spec.md(量像素與讀屏樹,不看 class —— M32):
 *         T 外殼與工具列(calendar.spec.md「外殼」「工具列」,2026-11-27 起框只圍格子區):T1 工具列 = 一列 sm 控件(高 = --field-height-sm);
 *           T5 框只圍格子區(格陣四邊各 1、圓角、標 bounded;根節點沒有框與標記;工具列不在格子區裡、在它上方);T6 工具列 → 框 = tight;
 *           T7 第一顆鈕左緣 = 框左緣、「新事件」右緣 = 框右緣(同表格工具列);標準 / 寬鬆密度各量。FL-*(展示「填滿主畫面」flush;2026-11-29 起框跟著貼邊走
 *           【FRAME-FLUSH(定)】,貼邊一定沒框):格子區沒有框、不標 bounded,F1 格子區左右下 = 容器的邊、F2 工具列兩端離容器邊 = loose,T1 / T6 同上
 *          (2026-11-29 前另有 NB-*「不貼邊又不加框」,那個組合已不存在;五種檢視 × 貼邊 / 不貼邊見區塊 viewShell 的 V12)。
 *           今天 / ‹ / › 包在 <nav>,名稱「行事曆月份導覽」;標題預設 h2、titleAs="h3" 時是 h3。
 *         H 星期列是 role=grid 裡的第一個 row、7 個 columnheader;讀屏名稱 = Intl 完整星期名(zh-TW「星期日」),看得見的字 = short(「週日」);
 *           星期列每格高 32(= 4 + 24 + 4)。
 *         W 各週等高(±0.5);最後一週的格子底線 0、其他週 1。
 *         D 日期框離格左 4、離格頂 4、高 24;每月 1 號顯示「7月1日」「8月1日」,其他日子只寫數字。
 *         E 事件列高 24、列距 4、文字左緣離列左緣 8、日期框到第一列 4;事件列四周最小淨空 ≥ 4(焦點框往外的前提,focus-canonical「問題二」);
 *           F2 進格後事件列的焦點框真的畫在外面(outline-offset ≥ 0)。
 *         A axe aria-required-children / aria-required-parent 0(格陣裡夾著 ScrollArea 的三層 div)。
 *         S 容器太矮(設計原則「事件顏色類別語意」h-84)時:每週 = 格最小高 61(4 + 24 + 4 + 24 + 4 + 格線 1)、滾輪捲得動週列、工具列與星期列不動;
 *           鍵盤走到看不見的那一週,焦點所在的日期框被捲進可視範圍;
 *           S4 最小高的週裡(同一則):有事件的格子(最後一週以外)事件列 = 24、日期框到第一列 = 4、第一列到格線 = 下內距 4
 *           (calendar.spec.md「間距」事件列 / 格子下內距、「每一週等高」格最小高 —— 三條同時成立);
 *           S5 容器再矮(展示「產品上線週」根節點壓到 240,每週都在最小高、k = 1、至少一格出現「+N」):每一格的每一列(事件列與「+N」列)都是 24、
 *           都在格子內容框裡 —— 放不下的由「+N」取代,不壓扁也不被裁(先量「每週 = 61、確實有格子出現「+N」」,證明量的是那個情況)。
 *         RF 瀏覽器字級 20(列高單位是 rem,一列 30;展示「產品上線週」,2026-12-27 前列數用固定的 24 算,「+N」畫到下一週底下、按下去變成新增):
 *           RF1 掃格高 73–277,每一列 30、都在格子內容框裡、「+N」下面放不下另一列、277 剛好放滿;RF2「+N」正中央點得到、真的按下去開那一天的清單;
 *           RF3 容器再矮時每週 = 73、每一列照樣完整。
 *         K 點日期鈕(程式化 click,Chromium 不給焦點 = Safari 的情況)後焦點與停靠點都到那一天;按「今天」後停靠點到今天、焦點留在「今天」鈕
 *           (兩條都先量「動作前停靠點不在那裡」,證明量的是動作的結果)。
 *         L en-GB 不傳 weekStartsOn → 第一欄是週一(Monday)。
 *         R 今天剛好是 1 號時,實心底包住整段「7月1日」、左右內距 8。
 *         B 事件版面(calendar.spec.md「跨日長條」【C1、Q3(定)】、「每格筆數與「+N」」【C3】、Cell 規則「命中區」【Q6(定)、總帳更正 #3】;2026-11-25 事件版面那一包):
 *           B1 團隊行事曆「Alex 休假」7/20–7/22 是一個元素,從 7/20 內容左緣畫到 7/22 內容右緣(±0.5)。
 *           B2 斷開那一端 computed border-radius = 0、真起訖那一端 > 0:B2-week 季度規劃(「設計衝刺」換週切兩段、「Q3 規劃週」延續到下個月那一端);
 *              B2-hidden 元件檢閱器週三起 + 隱藏週末(「機房搬遷」週五、週一在同一列相鄰兩欄,中間被藏的週末切開);B2-weekend 客服排班(週五收、週一起)。
 *           B3 產品上線週 7/15(7 筆)把格高掃過 k = 1…7 的每個邊界:B3-k 畫出來的筆數與 N 照規格算式由量到的格高推(元件傳進版面的 k = 量到的格高算出的值,
 *              M32 參數邊界)、每個格高連看 4 幀不變;B3-fit 每一列 24、都在格子內容框裡,出現「+N」的格下面放不下另一列;B3-exact 格高 229(剛好放滿 7 列)沒有「+N」。
 *           B4 真滑鼠點「Alex 休假」7/22 那一段:命中長條、開的是這個事件、沒有「新增事件」(阻止冒泡;長條 DOM 在 7/20 那格);點單筆唯讀的公司假日:一樣開它的詳情、沒有「新增事件」。
 *           B6 從長條涵蓋的第 2 天(7/21)按 F2,焦點落在同一條長條上(格內 widget 依日子查,data-calendar-covers)。
 *           B7 深色與淺色主題,長條蓋在格線上的那一 px 與旁邊 3px 同色(差 ≤ 2;深色淡底半透明,長條要墊不透明的格子底)—— 前提:長條下方同一條格線看得到。
 *         HV / KE / E4 格子的滑過與格內鍵盤(calendar.spec.md「Cell 規則」滑過條【CELL-HOVER(定)】與命中區表、「跨日長條」滑過 / 點擊 / 焦點條、
 *           「A11y 預設」格內那段;2026-11-25 格內互動那一包、2026-11-26 格子的滑過底色拿掉;團隊行事曆):
 *           HV1 格子底色不變:指標在 7/3 格內空白處、「Alex 休假」7/20 / 7/21 / 7/22 三段正中、單筆唯讀的「公司創立紀念日」上,整個格陣每一格的底色
 *           都等於指標在格陣外時(前提:每一點的目標 :hover 成立);
 *           HV2 空白處游標是手形:7/3 格內空白處命中的元素游標 = pointer、日期鈕也是(前提:那一點不在事件 / 按鈕裡);
 *           HV3 點擊落在指標底下那天:真滑鼠點 7/22 格子的內距(長條 DOM 在 7/20)→「新增事件」的日期 = 2026/07/22(前提:那一點命中 7/22 格子本身);
 *           HV4(設計原則「事件顏色類別語意」h-84)週列的捲軸蓋在最右欄上、不是格子:指標停在捲軸滑塊上游標不是手形
 *           (前提:同一高度往左 8px 進到底下那一格時是手形);
 *           E4 F2 進到長條後的焦點框往外(outline-offset > 0);KE1 7/21 F2 進長條 → Esc 回 7/21(不是長條 DOM 所在的 7/20);
 *           KE2 7/22 F2 進格 → 再 F2 回 7/22;KE3 真滑鼠點長條 7/22 那段、關掉事件浮層 → Esc 回 7/22。
 *         AP 事件的兩種長相(calendar.spec.md「事件的兩種長相」【C2、BAR(定)、TIMECOLOR(定)】;團隊行事曆):AP1 全天長條底 = 類別 step-1、沒有左邊框、
 *           沒有色條;AP2 有時段列底透明、色條寬 2、離列左 / 上 / 下 2(高 = 列高 − 4)、圓頭、類別 step-6、aria-hidden【BAR-2PX(定)】;AP3 兩種長相第一個字離列左緣都是 8(D5);
 *           AP4 時間 fg-secondary、標題 foreground;AP5 zh-TW 時間字「上午10:00」;AP6 事件讀屏名稱「{標題}，{開始時間 或 起訖日期}{，全天}」、沒有「事件:」、
 *           單筆唯讀的一樣是按鈕、同一種名稱;AP7 滑過:有時段列 --neutral-hover、長條 step-2、手形。
 *         SS 來源色條(calendar.spec.md「事件的兩種長相」前綴列,user 2026-12-01 定 CLICKUP-BAR,BL-161;展示「多個來源」,淺 / 深兩趟,4 倍像素分頁):
 *           SS1 設了類別、來源不同色 → 字前面一條來源色條:寬 2、離方塊左 / 上 / 下各 2、step-6、圓角【BAR-2PX(定),user 2026-12-02】;SS2 跨週兩段都有、
 *           接續段方塊左端直角、色條同一套;SS3 類別色 = 來源色 / 沒設類別也有色條;SS4 有色條的長條與有時段的列,字左緣都離方塊左緣 8;
 *           SS5(test-only 夾具,淺色)Tab 到有色條的議程列,往內的焦點框畫素 = 焦點色(畫顏色那一層不能是定位元素;色條內縮 2 後本身定位不會蓋住往內 2px 的焦點框);
 *           SS6 有時段、設了類別 → 色條 = 來源色、幾何與有底色的來源色條同一套;SS7 沒有來源(團隊行事曆)→ 沒有色條;
 *           SS8 / SS9 色條四角左右對稱(月格長條 / 週時間格方塊:最外兩欄從上下緣往內幾個裝置像素才是色條色,左右差 ≤ 1;方塊不得裁到色條,
 *           user 2026-12-02「圖一這裡的圓角沒有對稱欸」)。每格至少一個對照組(MUTANTS,block 'sourceStrip')。
 *         MX / NE 色彩對照表:12 色相長條 step-1 底 / step-7 字、有時段 step-6 色條;neutral 長條 --secondary 底 / --foreground 字 / 滑過 --secondary-hover(NE1)、
 *           色條 --color-neutral-9(NE2)、唯讀的 neutral(團隊行事曆的公司假日)一樣是按鈕、手形、滑過 --secondary-hover(NE3)。期望色一律由 token 在頁面上現算,不寫死色值。
 *         RO 唯讀的事件一樣點得開、詳情只能看(calendar.spec.md「日期格與事件方塊:可點或唯讀」【EVENT-OPEN(定)】;元件檢閱器「readOnly」= 每一筆都標唯讀、
 *           團隊行事曆日檢視的「門禁系統維修」(單筆唯讀)、「多個來源」的「公司活動」(整個來源唯讀)):RO1 兩種長相的角色、名稱、游標、靜止與滑過的底色跟可以改的
 *           同一筆逐項相同;RO2 月(滑鼠點有時段的列 / 長條、鍵盤 F2 進格再 Enter)、週、日、議程、唯讀來源,每一種都剛好開一個詳情、名稱 = 事件標題、
 *           沒有「新增事件」、Esc 後焦點回那一筆;RO3 每一欄只能看:沒有「標題」「全天」、欄位裡沒有可以操作的東西、逐欄點下去都不進編輯;
 *           RO4 標題列只剩「關閉」(沒有編輯、沒有刪除)。前提:同一筆可以改時,詳情有「標題」欄、欄位裡有編輯鈕、標題列有「更多操作」(沒有 = 儀器失效)。
 *         TF1 eventTimeFormat 覆寫(英文讀屏字串覆寫那則,24 小時制):畫面「10:00」、名稱同格式。
 *         NT 寬度不夠時先留標題(展示「窄視窗(分割畫面)」):NT1 欄寬 ≤ 60 有時段列沒有時間、名稱照舊;NT2 掃欄寬 61–150(跨過門檻 134):≤ 134 沒有時間、135 起有,只切一次,
 *           而且只要寫了時間,標題至少看得到兩個字(門檻退回 60 時,61–134 這一段只剩時間、看不到標題 → 紅);
 *           NT3 滿 24 小時的有時段長條(「資料搬移」,橫跨三欄)看自己那一段的寬:欄寬 61 起就寫時間,≤ 60 照樣不寫。
 *           時間字的長短各語言不同(test-only「時間字長短(各語言)」,BL-1061):NT6 韓文、馬來文、墨西哥西文、12 小時制的泰文與加拿大法文 —— 134 以下不寫;
 *           寫了時間,標題至少兩個字;只切一次;剛開始寫的那一格標題不超過三個字(沒有白白晚寫);NT7 中 / 英 / 日 / 德與 24 小時制照舊 135 起寫。
 *           唯讀的與可以改的同一條規則(元件檢閱器,欄寬 55 / 61 / 100 / 134 / 140 / 200 × 唯讀、可以改):NT4 畫面不寫時間時,讀屏名稱照樣念得到時間;
 *           NT5 滑過的提示只在標題被截短時出現、內容 = 完整標題(月格有時段的列、月格長條「公司創立紀念日」、週檢視的方塊;有沒有被截短由頁面的幾何現算)。
 *         EL 有刪節號的一定是標題(calendar-views.spec.md「事件方塊」內容;月 / 週 / 日 × 寬 1280 / 1024 / 760):EL1 看得見的時間一定整段畫完(放不下就整個不寫),提示 = 標題有沒有被截短;EL2 兩行方塊的時間三階:整段起訖 → 只寫開始時間(隔天那一塊寫幾點結束)→ 不寫,一次只畫一種。
 *         CR 時間字與標題在透明列 / 滑過底上的對比 ≥ 4.5,淺色與深色各量(畫面合成後的畫素)。
 *         CT renderEventTile 回傳過大的內容裁在這一段的外層裡(格子不裁左右,由外層裁;「唯讀日期 × 自訂事件方塊」的 Tag 撐成 60 高、400 寬、不換行):
 *           CT1 外層下一列的位置點不到這個方塊、沒畫到;CT2 隔壁格點不到、沒畫到;CT3 F2 進方塊後外層自己的焦點框照樣畫在外面(外 3px 兩點聚焦前後變色)。
 *         CN 自訂方塊的讀屏名稱 = 方塊上看得到的字 + 時間(掛元件原始碼,全天與有時段;月 / 週 / 日 / 議程 /「+N」清單):CN1 方塊寫了編號與標題;
 *           CN2 方塊裡只有圖 → 標題 + 時間;CN3 方塊沒寫出標題 → 看得到的字 + 標題 + 時間,內容自己更新後跟著變;
 *           CN4 標題寫全了只念一次(大小寫或空白不同也算寫過);CN5 藏著掛上、藏著時換內容,打開後名稱都對。
 *         N 讀屏名稱(calendar.spec.md「A11y 預設」;名稱用瀏覽器算好的無障礙樹 CDP Accessibility 與 Playwright getByRole({ name }),不讀屬性):
 *           N1 日期格可點時,日期鈕名稱 = Intl dateStyle full + 筆數(「2026年7月13日 星期一，2 個事件」),今天前面加「今天，」;1 號(畫面「7月1日」)
 *              與溢出日照同一格式;沒有任何日期鈕還是舊念法「2026-07-15,N 個事件」。
 *           N2 只有今天帶 aria-current="date"(日期格可點時在日期鈕上、唯讀時在格子上,兩種模式各量一次)。
 *           N3 日期格唯讀時,格子沒有 aria-label、名稱由內容來:開頭 = 日期 + 今天 + 筆數,接著每個事件標題;看得見的日期數字不重念
 *              (今天那格沒有事件 → 名稱剛好等於「今天，2026年7月15日 星期三，0 個事件」)。可以改的事件(內容發佈月曆)與唯讀的事件(設計原則
 *              「唯讀的日期格與事件」)各量一次;後者另量長條涵蓋的第 2 天(年中盤點 7/23–7/24 的 7/24,長條 DOM 在 7/23)也念得到標題(N3-bar)。
 *           N4 labels 覆寫生效(test-only「英文讀屏字串覆寫」):格陣名稱、今天與其他日子的名稱都是 consumer 給的英文,沒有一句預設中文。
 *         HW 隱藏週末(展示「客服排班(只看工作日)」+ Inspector en-IL;calendar.spec.md「Cell 規則」隱藏週末、「A11y 預設」鍵盤表):
 *           HW1 zh-TW 只剩 5 欄、5 個 columnheader(星期一–五)、沒有任何週六日的格;HW2 週五 → 下週一、週一 ← 上週五、Home / End = 該列第一 / 最後一個看得見的日子;
 *           HW3 換到八月(1 號是週六)Tab 停靠點剛好一個、在 8/3;HW4 週末是五六的語系(en-IL)藏的是週五、週六。
 *         WN 週數欄(展示「生產排程(週次)」+ Inspector en-GB / en-US 翻到 12 月):WN1 欄頭「週」在星期列第一格、欄頭寬 = 週數格寬(±0.5);
 *           WN2 每週第一格是 rowheader、0 個可聚焦、zh-TW 7 月 = 第 27–31 週、名稱「第 N 週」;WN3 字樣 fg-secondary、字重 400、上 4 高 24、水平置中;
 *           WN4 2026 年 12 月最後一列(含 2027-01-01)en-GB = 53、en-US = 1;
 *           WN5 週數格與日期格同一套【WEEKNUM-BOX(定)】(標準 / 寬鬆密度 × zh-TW 展示 / en-US Inspector 各一格,WN5-{md|lg}-{zh-TW|en-US}):
 *           同一週的兩位數週數框與兩位數日期框比 —— 框寬、框高、框離格左、框離格頂都相同(±0.5)、週數字在框內左右差 ≤ 0.5、
 *           欄寬 = 2 × 4 + 日期框寬 + 格線 1(±0.5)、格線實量 1;兩位數週數 / 日期離格線的值只印不判(日期是比例字寬、週數是等寬數字,差多少看字型)。
 *           WN6 開了週檢視(Inspector views 月 + 週;BL-004、user 2026-12-04 選「方向鍵走得到」):WN6-btn 5 顆週數鈕、名稱「第 27 週，切到週檢視」、
 *           停靠點仍只有一個且是日子;WN6-kb 17 步鍵盤路線(← 到週數、← 不動、↑ ↓ 換週含換到 6 月、→ / Home / End 回日子、非第一天 ← 仍到前一天),
 *           每一步焦點 = 唯一停靠點;WN6-enter 週數鈕 Enter = 7/12–7/18 週檢視;WN6-cell 點週數格空白處 = 7/19–7/25 週檢視。
 *         WC 產品自己數的週數(`getWeekNumber`;區塊 weekNumberCustom;展示「生產排程(週次)」的 firstRowWeek 給第一列的週數):
 *           WC-{md|lg|font20}-<第一列週數> 一位數、99 跨 100、三位、四位(標準 / 寬鬆密度、瀏覽器字級 125%)—— 每列數字與讀屏名稱照產品給的(四位數兩邊都不加逗號;
 *           WC-button-1024 = 開了週檢視的週數鈕)、
 *           欄頭寬 = 每一列週數格寬(±0.5)、欄寬 = 兩位以內 2 × 4 + 日期框寬 + 1、三位以上 2 × 4 + 2 × 8 + 最長的字寬 + 1(±1)、
 *           字離框左右各 ≥ 3.5、離右格線 ≥ 4、每一列置中(≤ 0.5);WC-inspector 檢閱器選「從開工那一週起累計」+ 開週檢視:7/12 那一週 = 第 312 週,
 *           ← 走到它按 Enter 切到 7/12–7/18 的週檢視。
 *         LD 載入中(展示「切換月份時載入」):LD1 格陣 aria-busy=true;LD2 每格事件區剛好一條高 24、aria-hidden 的骨架、沒有事件列;
 *           LD3 日期名稱不念筆數;LD4 點格內空白仍會開「新增事件」(onDateClick)。
 *         NW 窄寬度(展示「窄視窗(分割畫面)」:行事曆頁在 500 寬的模擬瀏覽器裡、貼邊不加框):NW1 視窗 500 時星期照寫、1 號「1」、讀屏名稱照舊;NW2 掃 40 個欄寬(51–90),
 *           每個寬度連看 6 幀狀態不變、星期一字 ⇔ 欄寬 ≤ 60、1 號寫月份 ⇔ 放得下畫面上最寬的那個 1 號,各只切一次;
 *           NW4-月 / NW4-週(firstDay 區塊)視窗 500 / 516 / 640 / 768 × 兩種密度 :1 號的日期框一行、字在框的內距裡、框在格子裡;
 *           NW5(firstDay 區塊)英文週檢視、瀏覽器字級 16 / 20、欄寬 57–80:表頭的星期與日期框不超出那一欄,≤ 60 與放不下時星期縮成一個字、最寬時寫三個字;頁面開著時只調字級、不動寬度也當場重算(BL-1490);NW3 掛載當下祖先在縮放(Dialog / Popover 開場 zoom-in-95):
 *           欄寬 62 在 scale(0.95) 下重新掛載(Storybook forceRemount),拿掉縮放後必須是寬版 —— 先量前提(真的重新掛載、掛載時比例 0.95、
 *           日期格畫面寬 ≤ 60),前提不成立 = 儀器失效。斷點看的是版面上的欄寬,不是畫面上被縮放後的寬。
 *         ML「+N」與當天清單(設計規格「狀態行為:「+N」清單開著」,年度使用者大會 7/22;calendar.spec.md「每格筆數與「+N」」「「+N」清單浮層」「焦點框」;
 *           標準 / 寬鬆密度各一趟):ML-esc play 開的清單按 Esc 關、焦點回「+N」;ML-trigger「+N」是原生 button、高 24、字級同事件列、色 = --fg-secondary、
 *           aria-haspopup=dialog、手形、名稱「{完整日期}，還有 N 個事件」;ML-ring 鍵盤焦點的框往外(offset > 0);ML-row-ring 鍵盤打開清單時第一列的焦點框四邊都在捲動區裡(量幾何,往外會被頂邊裁掉 → 列往內畫);ML-click 真滑鼠點「+N」開清單、沒有開「新增事件」;
 *           ML-center 清單中心 = 格子中心(±0.5);ML-width 清單寬 ≥ 格寬;ML-open 開啟後焦點在第一筆事件;ML-head 標題列沒有分隔線、標題底 → 第一列 = tight
 *          (header-first-gap NOT_COVERED 登記的那一格由這裡量);ML-order 清單順序 = 格內排序、格內畫出來的同一個相對順序;ML-ro 唯讀的「場地布置」一樣是按鈕、點了開只能看的詳情(清單留著);
 *           ML-rowh 清單每一列(全天長條 / 有時段)外框高 = 列高 token(--tag-height-md,浮層上量),清單行高放大到 3 倍(模擬字型上下緣較大的平台)時也一樣;
 *           ML-half 捲在頂端時可見底邊切在第 N + 1 列(N = 9)的一半(±1;訊息印各列高);ML-sticky 捲到底標題列不動、內文頂 = 標題列底;ML-bottom 捲到底最後一列 → 底 = tight;
 *           ML-outside 點清單外面關清單、焦點不被搶回「+N」;ML-switch(月格)/ ML-switch-week(週檢視時間格)一份清單開著時點另一份的「+N」= 換成那一份、焦點在它裡面
 *           (規格沒寫,期望 = 升版前鎖檔實測,BL-233 依賴升版回歸)。期望值由規格與 token 現算(tight 讀浮層上的 --layout-space-tight),不 import 元件常數。
 *         DT 事件詳情浮層(設計規格「狀態行為:事件詳情開著」「狀態行為:從清單開詳情」;calendar.spec.md「事件詳情浮層」;標準 / 寬鬆密度各一趟):
 *           DT-name 浮層名稱 = 事件標題本身(PopoverTitle 自動接 aria-labelledby);DT-head 標題列 = PopoverTitle 一行 16px 標題(--font-body-lg-size × 1.5)、
 *           上 tight 下 loose、不畫底線、版面間距鎖標準(兩種密度都 12 + 24 + 16)、× 原生高 = 頁面 sm 欄位高(控制項大小不跟著放大)
 *           【DT-TITLE(定)+ 2026-11-27 事件詳情客製;修前 14px 標題、上下 tight + 底線】;DT-center 標題中線 = 標題列每一顆鈕(⋯ / ×)中線;DT-width 寬 = 344【DT-WIDTH-344(定)】(之前是 360);
 *           DT-side / DT-side-right / DT-side-flip 子選單擺法【DT-DIRECTION(定)】先開右、放不下翻左:左半邊的事件往右開、隔 8、頂端對齊;
 *           右半邊(7/24,右邊數來第二欄)但右側放得下(情境:Calendar 根元素收窄,右邊留出空位)也往右開;同一筆在原版面右側放不下 → 翻到左側、隔 8;
 *           DT-time-fit「開始」「結束」各自進編輯 → 那一個 DatePicker showTime 的字不被裁(scrollWidth ≤ clientWidth;起訖拆兩列、一列一端的前提,寬 344,
 *           訊息印要的寬 / 分到的寬 = 實量);DT-end-error 結束早於開始:留在編輯中、aria-invalid、看得見的錯誤說明接上 aria-errormessage,Esc 回原值(2026-12-08 規格核對 M7);
 *           DT-split 起訖兩列(2026-12-08 BL-353):有時段 / 全天跨日 / 有時段過夜三筆,「開始」「結束」各自一個 Field、
 *           開始在上、結束在下、左緣對齊,字 = 那一端(全天的結束日含);DT-fields 挑欄位:任務只列挑中的內建欄位、截止日 / 負責人 / 狀態在同一個 FieldGroup,
 *           會議照舊全部;
 *           DT-clear 清空類別【COLOR-CLEAR(定)】(團隊行事曆「Alex 休假」,黃):編輯「類別」按 × → 欄位回到「選擇類別…」、焦點留在這一欄,
 *           月格長條從類別色回到沒有來源時的藍(= 同一格陣裡藍色類別 step-1);
 *           DT-lang-*(detailLang 區塊,每種語言一格:中 / 英 / 日 / 德 × 會議 / 任務(產品加的 Field 不寫排列方向)/ 只能看 / 欄位名特別長):line 每一列的值同一條左線、
 *           width 標籤欄整組同寬 = 最長的標籤(太長時停在行事曆定的上限)、cut 標籤完整(不截短也不蓋到值)、wrap 比標籤欄長的名稱換行、其他列不動、內建欄位的名稱都是一行、mid 標籤第一行與值第一行同中線、
 *           time 開始 / 結束編輯中的日期加時間不被切、max 標籤欄最寬時日期加時間剛好放得下(上限太大會切、太小會多留空白;量性質,不重寫上限的數字)、error 結束早於開始的那一句在值那一欄、不蓋到控件與下一列;
 *           DT-horizontal 欄位水平排(標籤在左、值在右,同一列);DT-label 標籤 = fg-secondary(閱讀情境);DT-gap 標題字底 → 第一欄標籤頂 = 欄與欄 = 最後一欄 → 底 = 左右 = loose(兩種密度都 16);
 *           DT-mark 打開詳情的那一段帶 data-detail-open;DT-esc Esc 關詳情、焦點回那一段;DT-outside 減少動態下改地點、點外面 = 先提交再關(再打開看得到新值);
 *           DT-commit 改標題 → 月格跟著換;DT-blank 清空提交 = 還原原值;
 *           DT-list 從清單開:清單不關、詳情左緣 − 清單右緣 = 8、上緣對齊那一列;DT-esc-layers 第一下 Esc 只關詳情(焦點回那一列)、第二下關清單(焦點回「+N」)。
 *           DT-readonly(test-only「詳情只能看」)isEditable 回 false:空的地點 / 說明 / 類別不列、不畫全天【ALLDAY-VIEW(定)】(→ 只剩時間)、欄位與標題沒有可聚焦 / 可點的元素、點值不進編輯;
 *           DT-allday【ALLDAY-VIEW(定)】展示「團隊行事曆:共享進來的事件只能看」:只能看的那一筆(業務部共享的全天事件)詳情沒有「全天」欄,
 *           能編輯的那一筆(自己團隊的「設計審查」)「全天」欄是能切換的開關(role=switch、沒停用);
 *           DT-tip(test-only「詳情交回的修改」,標題被截斷)用滑鼠開、點 × 關 → 焦點由程式還給那一段,截斷提示不開(tooltip.spec.md「A11y 預設」);
 *           DT-tip-delay 接著滑過工具列「下個月」,提示仍等初始延遲(≥ MOTION_DELAY_PLAIN_MS;擋下程式焦點不得動到全站的開啟延遲,tooltip.spec.md「時間參數」);
 *           DT-commit-call 提交標題 → onEventChange 只呼叫一次、patch = { title };DT-move 產品把事件移到別天 → 詳情換新錨點跟過去(頂端對齊、隔 8、
 *           新那一段帶 data-detail-open、舊那一段卸載),Esc 後焦點在新位置的方塊;DT-fallback 移到畫面外 → 詳情留在原位、Esc 後焦點回原來那一天的停靠點;
 *           DT-esc4-L1–L4 真 Calendar 四層 Esc(時間欄的日期浮層 → 欄位編輯中 → 詳情 → 清單),每一下只關最內層、焦點回該回的地方
 *           (就緒等元素本身:每一下後等該關的那一層從 DOM 消失、其餘浮層穩定,10 秒沒消失照實判紅;BL-174 兩面對照組:收起動畫拖到 1.5 秒,
 *           固定睡 350ms 的舊判法 DT-esc4-sleep 紅、現行判法 L1–L4 綠);
 *           DT-esc4-tip 每一下之前:焦點所在元素被截斷且是可見焦點時,它的截斷提示是最內層 —— 等它打開、按一下只關它(其他層原樣、焦點不動);
 *           四層 Esc 跑兩趟:預設寫法(放得下 → 不該有提示)+ 開始欄被截斷(情境字距,2026-12-08 起訖拆兩列後沒有機器自然截斷);
 *           不截斷時不得開著任何提示(拆兩列前字寬依機器字型:Linux CI 起訖鈕會截斷、mac 不會;拆開後兩欄各 214 寬,預設寫法都放得下);
 *           DT-nest 點詳情裡面、點詳情裡時間欄的日期浮層,清單都不關;點兩層外面兩層都關(就緒等元素本身:該關的等它從 DOM 消失、該留的等它開著且動畫停;
 *           BL-088 兩面對照組:收起動畫拖到 1.5 秒,固定睡 400ms 的舊判法 DT-nest-sleep 紅、現行判法 DT-nest 綠 —— MUTANTS 的 expectGreen;
 *           收起動畫無限循環(一直掛在 DOM、不卸載)→ DT-nest 紅:「關了」看的是還在不在 DOM,不是 data-state)。
 *           DT-switch-same / DT-switch 詳情開著時再點同一筆 = 留著、點另一筆 = 換成那一筆(標記跟過去、焦點在詳情裡;規格沒寫,期望 = 升版前鎖檔實測,BL-233 依賴升版回歸)。
 *           以上每格各一個對照組(MUTANTS,block 'detail');對照組沒造出它的前提(例:DT-esc4-tip 字距沒撐出截斷)= 儀器失效,不是「沒抓到」。
 *         V 週 / 日 / 議程(calendar-views.spec.md,2026-11-28 第二段第一批;區塊 views,格的定義見該區塊上方註解):V1 時間欄三塊同寬 = 8 × 2 + 最寬刻度字 + 格線
 *           (2026-11-29 起左右各 8【TIMECOL-INSET(定)】);V9 最寬刻度字離欄左 / 欄線 = 8、每個刻度字離欄線 = 8、三塊的欄線同一條 x;
 *           V14 刻度字壓在整點線上【HOUR-LABEL-ON-LINE(定)】:1–23 時各一個、0 時沒有字、字的中心 = 整點線的中心 ±0.5(2026-12-09 前在線下 16.5);
 *           V2 每個事件方塊上下各離線 2【SLOT-29(定)】(量方塊到開始那條線的下緣、結束那條線的上緣;2026-11-29 前上 1、下 0)、V2b「+N」方塊同一條;
 *           V3 重疊與「+N」(讓出一道貼最右、寬照字、上限 ⌊(欄寬 − 那一道) ÷ 60⌋、平分不重疊);V4 現在時間線位置與 --info;
 *           V5 一開始捲到 07:00、只有時間格捲;V6 深色方塊不透出整點線(像素);V7 議程 loose 間距、沒有直線、天與天 1px;V8 格陣只有一個 Tab 停靠點(今天 07:00);
 *           V10 週 / 日星期列每欄「星期 + 日期框」整組水平置中【WEEK-HEAD-CENTER(定)】;V11 議程有框時框底 = 最後一天底(少量事件,框比容器矮)、
 *           「沒有事件」時框底 = 那一列底;V11-overflow 容器壓到 320 時框底 = 容器內距框底、框裡捲得到最後一天。每格各一個對照組(MUTANTS,block 'views')。
 *           VT 工具列標題【TITLE-MONTH(定)】:VT1 週(同月)=「2026年7月」、VT2 日 =「2026年7月15日」(不寫星期)、VT3 議程(同月)=「2026年7月」;
 *           VT4 / VT5 週 / 議程按 › 走到跨月 =「2026年7月至2026年8月」(兩端各寫單一月份標題、中間接語系的區間連接字;直接 formatRange 是數字式 = 紅)。
 *         Y1–Y12 年檢視(區塊 year;calendar-views.spec.md「年檢視」【YEAR(定)】;每一條量什麼見區塊開頭)
 *         V12 月 / 週 / 日 / 年 / 議程 × 貼邊 / 不貼邊(區塊 viewShell;元件檢閱器 views / defaultView / flush;標準 / 寬鬆密度)【FRAME-FLUSH(定)】:
 *           V12F 框 —— 不貼邊:格子區四邊各 1、圓角、標 bounded、最後一列(週 / 月格 / 時間格最後一格 / 議程最後一天)底線 0;貼邊:四邊 0(議程只有頂邊 1,而且頂線在捲動區外面)、標 unbounded、最後一列底線 1;
 *           V12M 邊距 —— 不貼邊:格子區離容器左右 = loose、離容器底 = loose(議程框跟著內容長:≥ loose);貼邊:格子區左右下 = 容器的邊;
 *           V12B 底 —— 不貼邊:格子區 = --surface、事件與「+N」的墊底 = --canvas 疊 --surface;貼邊與年檢視(沒有框):格子區沒有底、墊底 = --canvas;
 *           時間格的「+N」與日檢視的方塊由 V12B-more 量(檢閱器餵四場重疊的會議;畫不出「+N」= 儀器失效)
 *           V12T 工具列 —— 不貼邊:第一顆鈕左緣 / 最後一顆鈕右緣 = 框的兩緣;貼邊:離容器邊 = loose;
 *           V12P 頂(2026-11-29,BL-073)—— 沒有頁首的範例:容器宣告 data-layout-body="fill"、容器內緣 → 第一個控件頂 = tight(layoutSpace.spec.md 規則 2 開頭;
 *           兩種擺法都一樣)。每一種各一個對照組(MUTANTS,block 'viewShell';V12P 兩個:外層改回手寫 p-loose、外層沒宣告只手寫頂 tight)。
 *           元件檢閱器的範例資料沒有畫過 24:00 的方塊,所以 V12F 量的時間格最後一格是「沒有超出」那一種;有超出時見 V13。
 *         V13 近午夜的短事件(區塊 midnight;設計規格「狀態行為:近午夜的短事件」,args defaultView / flush;標準 / 寬鬆密度)【MIDNIGHT-EXTEND(定)】
 *           (calendar-views.spec.md「事件方塊」位置,user 2026-12-09「確定不違背世界級的設計就照你建議」):捲到底量,期望值照規格與範例資料手寫(不讀 data-calendar-end)——
 *           V13A 23:30 之後開始的每一塊:上緣 = 格子區頂 + 開始 × 29/30 + 2、下緣 = 格子區頂 + max(結束, 開始 + 30) × 29/30 − 3(不壓回 24:00)、
 *                高 24、那一行字整行在方塊裡、方塊整塊在捲動區看得到的範圍裡;
 *           V13B 24:00 底下多留 = 最晚那一塊超出 24:00 的分鐘 × 29/30(週 25 分、日 7/15 20 分):格子區內容高 = 48 × 29 + 多留的、捲動高度 = 格子區高、
 *                最晚那一塊下緣離格子區底 3(縫 2 + 線 1);
 *           V13C 有超出時 24:00 那條線照畫(最後一格底線 1、實線),有外框也畫;
 *           V13E 日檢視翻到 7/18(沒有近午夜的短事件):不多留(格子區高 = 48 × 29)、最後一格底線 = 不貼邊 0 / 貼邊 1(同 V12F)。
 *           格名 V13x-{week|day}-{framed|flush}-{md|lg}(V13E 只有 day)。對照組(MUTANTS,block 'midnight'):壓回 24:00(2026-12-09 前)、
 *           底下沒多留、固定留一格 29(user 沒選的那一種)、有超出時有外框不畫 24:00 線、沒超出時有外框也畫線、方塊照舊把外框當 24:00 線(多 1)。
 *         WH 星期列樣式(calendar.spec.md「Cell 規則」星期列、calendar-views.spec.md「星期列」【WEEKDAY-HEAD-PLAIN(定)】,user 2026-11-29「圖可以」;
 *           區塊 weekdayHead;月 / 月 + 週數欄 / 週 / 日各量,格名 WH<n>-{month|weeknum|week|day}):WH1 星期列與每一格底色透明;
 *           WH2 字色 = --fg-secondary(頁面上現算;週 / 日的日期數字一起,今天的實心底另計)、星期欄頭的字重 500;WH3 每一格沒有直線(寬 0 或透明);
 *           WH4 星期列底線 = --divider ≥ 1px,週 / 日另量全天列底線。
 *         DF 日期段格式 eventDateFormat(calendar.spec.md「事件詳情浮層」日期段格式,2026-11-29 BL-069;區塊 dateFormat;展示「英文介面、平台統一日期寫法」):
 *           DF1 沒傳 = en-US 寫法(有時段「07/15/2026」開頭、全天 07/08/2026 與 07/09/2026)、DF2 傳 { locale: 'en-US', format: 平台的日期段寫法函式 }
 *           (2026-12-01 BL-095 起;之前借 { locale: 'zh-TW' })= 「2026/07/15」開頭、
 *           全天 2026/07/08 與 2026/07/09;兩格都不得出現另一種寫法。
 *   紅: --selftest 逐一注入:星期列搬出格陣、週列高改 auto、最後一週留底線、格子內距 6、工具列改回內距撐高、nav 沒名稱、
 *       欄頭名稱改成短字、捲動區變成可聚焦(axe required-children)、捲動區不能捲、事件列高 20、事件列焦點框改回往內、1 號的實心底被壓成 24 寬、
 *       格最小高沒算格線(回到 60)、
 *       en-GB 卻寫死週日起(Inspector 傳 weekStartsOn 0)、標題層級不跟 titleAs、日期鈕的 focus() 失效、
 *       日期名稱改回舊念法(yyyy-MM-dd)、拿掉 aria-current、aria-current 掛在每一天、唯讀格的 aria-label 放回去、唯讀格看得見的日期數字沒有 aria-hidden、唯讀格念不到橫跨過來的長條、
 *       labels 覆寫沒生效(名稱是寫死的預設中文)、跳過被藏日子的邏輯不見(焦點落空)、1 號被藏時沒有停靠點、週末寫死週六日(en-IL 照 en-US 藏)、
 *       星期列的週數欄沒讀同一個欄寬、週數格可聚焦、週數字加粗主色、週數第一週天數寫死 1(en-GB 年底變第 1 週)、
 *       週數欄寬改回 2ch 公式(2026-11-26 前)、週數不放框(直接內距,框縮成字寬)、← 到不了週數鈕、週數鈕全部進 Tab 序列、
 *       週數格只認週數鈕(整格不是目標)、點週數 / 按 Enter 沒切週檢視、格陣沒帶 aria-busy、骨架拿掉 aria-hidden、
 *       載入中照念筆數、載入中格子點不到、窄寬沒接上、門檻改看內容寬(內容回授到量測 → 門檻附近每幀來回跳)、
 *       量欄寬改量畫面寬(祖先縮放時讀到縮小後的寬 → 卡在窄版)、
 *       k 不隨格高變(ResizeObserver 換成不做事的版本再重新掛載;最小高與掃格高各一次)、長條改回逐日方塊、事件列 / 長條沒阻止冒泡(點擊冒到它所在的格子)、
 *       格子是定位元素(後面的格子蓋住長條)、F2 只查格子自己的子孫、
 *       格子的滑過底色回來(整格 :hover / 只亮指標底下那一格)、格子空白處游標改回箭頭、格子空白處的點擊交給前一天、
 *       Esc / F2 出格回長條 DOM 所在那一天、滑鼠按在長條上不記哪一天、長條的焦點框改往內、手形掛在整個格陣上(捲軸也變手形)、
 *       斷開那一端也圓角、被藏的日子不切段、k 少算一列 / 多算一列(日期框到事件區差一列的空間)、
 *       長條沒墊不透明的格子底(深色透出格線)、一段事件的外層不裁內容(自訂內容畫到下一列與隔壁格)、外層的裁切連焦點框一起裁掉(clip-path)、
 *       全天長條帶回左側 3px 色條、有時段列有底、色條撐滿列高且直角、色條後面不留間隔、時間字改主色、時間格式寫死 en-US、事件名稱改回「事件:」、
 *       有時段列滑過借了別的配對、neutral 回落成 blue、12 色相色條錯位、eventTimeFormat 沒接上、窄寬沒拿掉時間、時間字太淡、
 *       唯讀的事件(2026-12-24):長相跟別筆不同 / 點不開 / 關掉後焦點不回來 / 詳情有一欄還能改 / 標題列還有「刪除」、欄窄時讀屏聽不到時間、
 *       標題沒被截短也出提示 / 唯讀的被截短卻沒有提示 / 提示多寫時間、
 *       週 / 日方塊的時間跟標題一起截(刪節號落在時間上)、時間折成兩行露出半截、
 *       「+N」焦點歸還失效 / 改回淡灰小字 / 焦點框往內 / 點擊冒泡到格子、清單沒蓋在格子上 / 比格子窄 / 標題列畫回分隔線 / body 恢復上內距 / 順序倒過來 /
 *       清單裡唯讀的列點不開 / 可點列改回 inline-block(列高由字型撐)/ 沒有高度上限 / 標題列跟著捲 / 底部沒有內距 / 點外面後焦點被搶回「+N」、
 *       週 / 日 / 議程(2026-11-29):時間欄三塊改回左右 4、事件方塊與「+N」方塊下緣貼線(高多 1)、星期列改回靠左、議程有框時框撐滿容器 / 放不下也不縮、
 *       不貼邊沒畫框 / 貼邊畫回框 / 最後一列底線錯 / 格子區離容器的邊多 4 / 工具列兩端多 4 內距、
 *       星期列(2026-11-29):放回淡灰底 / 字改回主色 / 星期欄頭字重 400 / 每欄畫回直線 / 星期列底線拿掉 / 全天列底線拿掉、
 *       日期段格式:沒傳時寫成年在前 / eventDateFormat 沒接上
 *       —— 每一個都必須讓對應的那一格紅。
 *   綠: 全部量到且照規格時 exit 0。開 story 走 lib/launch-browser.mjs openStory(等 Storybook 回報渲染完成與被量的格陣出現,不睡固定時間);
 *       開不起來 / 等不到格陣 = 儀器失效(INSTRUMENT-FAIL,exit 1 並點名),不讀成通過。
 *   分片: --shard=<k>/<n>(CI matrix 平行,2026-11-26):這一格只跑分片表 CALENDAR_MONTH_SHARDS 第 k 片的單位 —— 主判定跑分到這一片的區塊、
 *       --selftest 跑分到這一片的突變(一個區塊整塊一片,或只把它的突變拆到幾片:'區塊名@i/m');判準不變(每一格的格與突變跟不分片時逐一相同)。
 *       分片表只住本檔,ci.yml 只寫格數。每一種跑法啟動先驗分片表:每個區塊的主判定、每一個突變都剛好在一片、單位都是區塊名、沒有空片、
 *       n = 表的片數 —— 不成立 exit 1(少一塊 = CI 沒有任何一格跑它而照樣綠,M37「沒失敗 ↔ 過了」);
 *       --selftest 第 0 片另跑分片表的對照組(拿掉任一塊 / 任一個拆突變的單位 / 重複 / 不存在的名字 / 寫法不對各自必被點名)。
 *       每個區塊 / 突變印實量秒數(⏱),平衡分片表用。
 *   同時做: 這一格的區塊(或突變)分給幾個行程同時量(--lanes=<n>,預設照核心數、最多 4),每一件換新瀏覽器;輸出與裁決照原順序,一件都不能少、不能重複。
 */
// 用法:node scripts/gates/browser/calendar-month-invariant.mjs [--static=<dir>] [--selftest] [--shard=<k>/<n>] [--block=<區塊名,除錯用>] [--lanes=<n>]
import { fork } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { AxeBuilder } from '@axe-core/playwright'
import { PNG } from 'pngjs'
import { describeCjkFont, probeCjkFont } from '../../lib/cjk-font-probe.mjs'
import { bundleDsHarness, compileDsCss, mountHarness, mutantFor, replaceOnce, resolveSourceRoot } from '../../lib/ds-source-harness.mjs'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'
import { DEFAULT_BROWSER_LANES, lanesFromArgs } from '../../lib/browser-lanes.mjs'
import { INSTRUMENT_FAIL_MARKER, closeBrowserBetweenRounds, launchBrowser, openStory, requireFreshStorybookBuild, StoryRenderInstrumentError, installPendingTimerLedger, untilSettled } from '../../lib/launch-browser.mjs'

const REPO = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../..')
const arg = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d
const SELFTEST = process.argv.includes('--selftest')
/** 量測行程(本檔自己 fork 出來的,人不用帶):只收「做第幾件」、做完把輸出與判定交回去;排程與裁決都在父行程 */
const LANE_WORKER = process.argv.includes('--lane-worker')
const LANES = lanesFromArgs(process.argv, DEFAULT_BROWSER_LANES)
// --block=<名字>:只跑那一個區塊(與它的突變);本機除錯用,CI 不帶
const ONLY_BLOCK = arg('block', null)
// --shard=<k>/<n>:只跑分片表第 k 片的區塊(見檔頭「分片」與下方 CALENDAR_MONTH_SHARDS);與 --block 不能同時用
const SHARD = (() => {
  const raw = arg('shard', null)
  if (raw === null) return null
  const m = /^(\d+)\/(\d+)$/u.exec(raw)
  if (!m || !(Number(m[2]) >= 1) || !(Number(m[1]) < Number(m[2]))) { console.log(`✗ --shard=${raw} 寫法不對(要 <k>/<n>,0 ≤ k < n)`); process.exit(2) }
  if (ONLY_BLOCK) { console.log('✗ --shard 與 --block 不能同時用'); process.exit(2) }
  return { k: Number(m[1]), n: Number(m[2]) }
})()
/**
 * 分片表(--shard 的唯一住處;ci.yml 的 matrix 只寫 0/n … (n−1)/n,不寫區塊名)。每一片 = 一組單位:
 *   '區塊名'       = 那個區塊的主判定 + 它全部的突變;
 *   '區塊名@i/m'   = 那個區塊的突變裡,依它在 MUTANTS 的出現順序編號 j(從 0 起)、j % m === i 的那些;區塊的主判定跟著 @0/m 那一片。
 * 單位只決定歸屬,執行順序照 BLOCKS / MUTANTS 的順序(todayFirst 會釘住時鐘,它在兩者都是最後一個,哪一片都排最後)。
 * 平衡依據 = 本機實量的區塊 / 突變秒數(每個區塊 / 突變印的 ⏱;數字記在 ci.yml verify-browser-calendar-month 檔頭)。
 * 加 / 改名區塊、加突變都要看這張表 —— 主判定或任何一個突變不在某一片(或在兩片),每一格啟動就紅(shardPlanProblems)。
 */
// 2026-11-26 本機實量(不分片:主判定 82 秒 + --selftest 852 秒;detail 一塊 = 主判定 47 秒 + 26 個突變 723 秒,佔八成 → 只有它拆突變):
// 三片各約 311–312 秒(區塊 / 突變的 ⏱ 加總;LPT 排法)。
// 2026-11-29(R154-CAL)本機實量:新區塊 viewShell 主判定 12 秒 + 5 個突變 59 秒 → 放第 2 片;views 多 5 個突變(約 19 秒,在第 1 片)。
// 2026-11-29(155 cal 線)新區塊 weekdayHead(星期列樣式,6 個突變)放第 0 片、dateFormat(日期段格式,2 個突變)放第 1 片;秒數見回報的 ⏱。
// 2026-12-01(158 BL-161)新區塊 sourceStrip(一截來源色,淺 / 深兩趟 + 4 個突變)放第 2 片;秒數見回報的 ⏱。
// 2026-12-02(158 CLICKUP-BAR)sourceStrip 改量來源色條(淺 / 深兩趟 + 沒來源一趟 + 夾具週方塊兩趟,4 倍像素分頁;12 個突變),仍在第 2 片;秒數見回報的 ⏱。
// 2026-12-02(BAR-2PX)色條改寬 2、離方塊左 / 上 / 下 2,兩種長相同一套;sourceStrip 13 個突變,仍在第 2 片。
// 2026-12-09(BL-356 MIDNIGHT-EXTEND)新區塊 midnight(近午夜畫過 24:00:週 / 日 × 貼邊 / 不貼邊 × 兩種密度 + 日檢視沒有超出的那一天;6 個突變)放第 0 片;秒數見回報的 ⏱。
// 2026-12-09(BL-356 同包 HOUR-LABEL-ON-LINE)views 多 1 格(V14 刻度字壓線)、2 個突變,仍在第 1 片。
// 2026-12-24 新區塊 narrowReadOnly(欄窄時的讀屏名稱與提示,唯讀與可以改的同一條;4 個突變)放第 2 片;
// readOnlyHover 換成 readOnlyOpen(唯讀的事件點得開、詳情只能看;5 個突變),仍在第 0 片;titleEllipsis(有刪節號的一定是標題;2 個突變)放第 1 片;秒數見回報的 ⏱。
// 2026-12-22 讀回 CI run 51091757939:三片的步驟是 4.5 / 6.4 / 11.9 分,第 2 片超過 10 分 → 把它的 weekNumbers、moreList、viewShell、sourceStrip 拆成第 3 片(⏱ 合計約 370 秒)。
// 2026-12-29 新區塊 weekNumberCustom(產品自己數的週數;3 個突變)放第 3 片(weekNumbers 旁);秒數見回報的 ⏱。
// 2026-12-29 新區塊 firstDay(視窗縮到 500 時 1 號的日期框;2 個突變)放第 0 片(12-22 讀回時最短的一片);秒數見回報的 ⏱。
// 2026-12-29 新區塊 customTileName(自訂方塊的讀屏名稱;2 個突變)放第 0 片(customTile 旁);秒數見回報的 ⏱。
// 2026-12-30 新區塊 year(年檢視;15 個突變)放第 3 片;秒數見回報的 ⏱。
const CALENDAR_MONTH_SHARDS = [
  ['squeeze', 'namesReadOnly', 'hideWeekends', 'bars', 'rowsFit', 'rootFont', 'underlay', 'customTile', 'customTileName', 'readOnlyOpen', 'timeFormat', 'detail@0/3', 'weekdayHead', 'midnight', 'firstDay'],
  ['scroll', 'keyboardStop', 'inspector', 'namesEnglish', 'loading', 'interaction', 'matrix', 'detail@1/3', 'views', 'dateFormat', 'titleEllipsis', 'todayFirst'],
  ['layout', 'axe', 'namesClickable', 'narrow', 'scrollbar', 'segments', 'looks', 'narrowTime', 'narrowReadOnly', 'contrast', 'detail@2/3'],
  ['weekNumbers', 'weekNumberCustom', 'moreList', 'viewShell', 'sourceStrip', 'detailLang', 'timeLang', 'year'],
]
/** 分片單位 → { block, i, m }('區塊名' = @0/1);寫法不對回 null */
function parseShardUnit(unit) {
  const m = /^([A-Za-z]\w*)(?:@(\d+)\/(\d+))?$/u.exec(unit)
  if (!m) return null
  const i = m[2] === undefined ? 0 : Number(m[2]), n = m[3] === undefined ? 1 : Number(m[3])
  return n >= 1 && i < n ? { block: m[1], i, m: n } : null
}
/** 分片表展開成「誰跑什麼」:每個區塊的主判定在哪幾片、每個突變(MUTANTS 索引)在哪幾片 */
function shardPlanOwners(plan, mutantBlocks) {
  const mainOf = new Map(), mutantOf = mutantBlocks.map(() => [])
  plan.forEach((units, k) => {
    for (const unit of units) {
      const u = parseShardUnit(unit)
      if (!u) continue
      if (u.i === 0) mainOf.set(u.block, [...(mainOf.get(u.block) ?? []), k])
      let j = 0
      mutantBlocks.forEach((block, idx) => { if (block === u.block) { if (j % u.m === u.i) mutantOf[idx].push(k); j++ } })
    }
  })
  return { mainOf, mutantOf }
}
/**
 * 分片表的問題清單(空 = 成立):單位寫法不對 / 不是區塊名、空片、區塊的主判定不在任何一片或在兩片、
 * 任何一個突變不在任何一片或在兩片(CI 沒有任何一格跑它 = 照樣綠,M37「沒失敗 ↔ 過了」;在兩片 = 跑兩次)。
 */
function shardPlanProblems(plan, blockNames, mutants) {
  const problems = []
  plan.forEach((units, k) => {
    if (!units.length) problems.push(`第 ${k} 片是空的`)
    for (const unit of units) {
      const u = parseShardUnit(unit)
      if (!u) problems.push(`第 ${k} 片的「${unit}」寫法不對(要 '區塊名' 或 '區塊名@i/m',0 ≤ i < m)`)
      else if (!blockNames.includes(u.block)) problems.push(`第 ${k} 片的「${unit}」不是區塊名(BLOCKS 沒有 ${u.block})`)
    }
  })
  const { mainOf, mutantOf } = shardPlanOwners(plan, mutants.map((x) => x.block))
  for (const name of blockNames) {
    const at = mainOf.get(name) ?? []
    if (at.length !== 1) problems.push(at.length ? `區塊「${name}」的主判定在第 ${at.join(' / ')} 片(會跑兩次)` : `區塊「${name}」的主判定不在任何一片(CI 沒有任何一格會跑它)`)
  }
  mutantOf.forEach((at, idx) => {
    if (at.length !== 1) problems.push(at.length ? `突變「${mutants[idx].name}」(${mutants[idx].block})在第 ${at.join(' / ')} 片(會跑兩次)` : `突變「${mutants[idx].name}」(${mutants[idx].block})不在任何一片(CI 沒有任何一格會跑它)`)
  })
  return problems
}
const root = path.resolve(REPO, arg('static', 'storybook-static'))
const CAL = 'packages/design-system/src/components/Calendar'
// 提示的初始延遲(DT-tip-delay 的下限):值的唯一住處 tokens/motion/motion.ts(tooltip.spec.md「時間參數」),讀原始碼不寫死
const TOOLTIP_DELAY_MS = Number(/export const MOTION_DELAY_PLAIN_MS = (\d+)/u.exec(fs.readFileSync(path.join(REPO, 'packages/design-system/src/tokens/motion/motion.ts'), 'utf8'))?.[1] ?? NaN)
if (!(TOOLTIP_DELAY_MS > 0)) throw new Error('calendar-month:讀不到 tokens/motion/motion.ts 的 MOTION_DELAY_PLAIN_MS —— DT-tip-delay 沒有下限可比(儀器失效)')
// 2026-12-03 BL-018:Calendar 本體拆檔後的 @internal 檔(月格陣、一段事件、月格鍵盤、詳情狀態、格式化器、參數、週 / 日、議程、格陣小工具)也算 —— 改了它們 storybook 就舊了
requireFreshStorybookBuild(root, [`${CAL}/calendar.tsx`, `${CAL}/calendar-props.tsx`, `${CAL}/calendar-month-grid.tsx`, `${CAL}/calendar-event-piece.tsx`, `${CAL}/calendar-month-keyboard.ts`, `${CAL}/calendar-month-measure.ts`, `${CAL}/calendar-detail-state.ts`, `${CAL}/calendar-formatters.ts`, `${CAL}/calendar-grid-helpers.ts`, `${CAL}/calendar-time-grid.tsx`, `${CAL}/calendar-agenda.tsx`, `${CAL}/calendar-toolbar.tsx`, `${CAL}/calendar-toolbar-context.ts`, `${CAL}/calendar-more-list.tsx`, `${CAL}/calendar-event-detail.tsx`, `${CAL}/calendar-geometry.ts`, `${CAL}/calendar-layout.ts`, `${CAL}/_calendar-demo.tsx`, `${CAL}/calendar.stories.tsx`, `${CAL}/calendar.anatomy.stories.tsx`, `${CAL}/calendar.principles.stories.tsx`],
  { hint: '先 build storybook(或用 --static=<dir> 指定)' })
// 父行程也起一份:它的快照(建置固定在開跑那一刻)交給每個量測行程當來源,量到一半有人重建也不會各量各的
const server = await startA11yStaticServer({ rootDirectory: root, defaultFile: 'iframe.html' })
process.once('exit', (code) => { if (code && server.notFound.length) console.error('同源 404:', [...new Set(server.notFound)].join(', ')) })
const index = JSON.parse(fs.readFileSync(path.join(server.snapshot?.dir ?? root, 'index.json'), 'utf8'))
const storyId = (re) => Object.values(index.entries).find((e) => e.type === 'story' && re.test(e.id))?.id
const STORY = {
  team: storyId(/calendar-展示--team-calendar$/u),
  blank: storyId(/calendar-展示--cell-blank-click-moves-keyboard-stop$/u),
  inspector: storyId(/calendar-設計規格--inspector$/u),
  short: storyId(/calendar-設計原則--color-semantic$/u),
  launch: storyId(/calendar-展示--launch-week$/u),
  publish: storyId(/calendar-展示--content-publishing-schedule$/u),
  holiday: storyId(/calendar-設計原則--read-only-rule$/u),
  english: storyId(/calendar-展示--english-labels-override$/u),
  weekdays: storyId(/calendar-展示--customer-support-weekdays$/u),
  weekNumbers: storyId(/calendar-展示--manufacturing-week-numbers$/u),
  loading: storyId(/calendar-展示--loading-while-switching-month$/u),
  narrow: storyId(/calendar-展示--narrow-window$/u),
  timeText: storyId(/calendar-展示--time-text-by-language$/u),
  fill: storyId(/calendar-展示--fill-main-area-borderless$/u),
  quarter: storyId(/calendar-展示--quarter-planning$/u),
  customTile: storyId(/calendar-展示--read-only-dates-custom-tile-keyboard$/u),
  matrix: storyId(/calendar-設計規格--color-matrix$/u),
  moreList: storyId(/calendar-設計規格--more-list-open$/u),
  detailOpen: storyId(/calendar-設計規格--detail-open$/u),
  detailFromList: storyId(/calendar-設計規格--detail-from-more-list$/u),
  detailViewOnly: storyId(/calendar-展示--detail-view-only$/u),
  // 欄位名特別長的會議(detailLang 區塊;四種語言的會議 / 任務 / 只能看量 taskDetail 那一則)
  detailLongNames: storyId(/calendar-展示--detail-long-names$/u),
  // 任務用內建詳情(calendar.spec.md「事件詳情浮層」挑欄位 eventDetail.fields;2026-12-08 BL-353,DT-fields)
  taskDetail: storyId(/calendar-展示--task-built-in-detail$/u),
  detailChangeLog: storyId(/calendar-展示--detail-change-log$/u),
  shared: storyId(/calendar-展示--shared-view-only-events$/u),
  // 週 / 日 / 議程(calendar-views.spec.md;2026-11-28 第二段第一批,views 區塊)
  week: storyId(/calendar-展示--team-week-view$/u),
  day: storyId(/calendar-展示--team-day-view$/u),
  agenda: storyId(/calendar-展示--team-agenda-view$/u),
  year: storyId(/calendar-展示--team-year-view$/u),
  yearHidden: storyId(/calendar-展示--year-hidden-source-probe$/u),
  navigator: storyId(/calendar-展示--sidebar-date-navigator-and-sources$/u),
  // 日期段格式 eventDateFormat(calendar.spec.md「事件詳情浮層」日期段格式;2026-11-29 BL-069,dateFormat 區塊)
  platformDate: storyId(/calendar-展示--english-ui-platform-date-format$/u),
  // 來源色條(calendar.spec.md「事件的兩種長相」前綴列【CLICKUP-BAR(定)】;2026-12-01 BL-161,sourceStrip 區塊)
  workspace: storyId(/calendar-展示--workspace-event-sources$/u),
  sourceStripAgenda: storyId(/calendar-展示--source-strip-agenda-focus-probe$/u),
  // 近午夜的短事件畫過 24:00(calendar-views.spec.md「事件方塊」位置【MIDNIGHT-EXTEND(定)】;2026-12-09 BL-356,midnight 區塊)
  lateNight: storyId(/calendar-設計規格--late-night-short-events$/u),
}
// 「+N」清單那一則(設計規格「狀態行為:「+N」清單開著」):年度使用者大會那天,與格內排序(calendar.spec.md「格內排序」)推出的清單順序
const MORE_DAY = '2026-07-22'
const MORE_DAY_ORDER = ['大會週', '場地布置(場館排定)', '來賓報到', '開幕致詞', '主題演講:下一代工作流程', '產品新功能展示', '午餐交流', '分組 A:自動化實戰', '分組 B:資料治理', '客戶座談', '合作夥伴論壇', '閉幕', '晚宴']

// DT-side-right / DT-side-flip(事件詳情開向,子選單擺法):gap / edge = elevation.spec.md「浮層間距（sideOffset）」與 popover.spec.md「Viewport 邊距 canonical」(collisionPadding)(不 import overlay-geometry.ts);
// roomWidth = 情境「月曆右邊留出空位」時 Calendar 根元素的寬 —— 1280 寬的視窗裡,7/24 那一欄的事件右側留得下詳情(寬 344,DT-WIDTH-344(定);前提在量測時現算,不成立 = 儀器失效)
const DETAIL_SIDE = { gap: 8, edge: 8, roomWidth: 720, eventId: 'd3' }

// 規格值(calendar.spec.md「間距」等,逐值出處見下列;原本的 toolbar 48 / 56 出自 header-canonical.spec.md「3. Vertical rhythm」B 家族,工具列不再是 ChromeHeader 後已拿掉);1 號的字是規格寫的 zh-TW 例子
// 格最小高 61 = 上內距 4 + 日期框 24 + 4 + 一列 24 + 下內距 4 + 格線 1(格子 border-box,底線在格高裡;calendar.spec.md「每一週等高」)
// moreListRows = 「+N」清單完整看得到幾列(半列原則的 N,calendar.spec.md「「+N」清單浮層」高度與捲動;刻意不 import 元件常數)
// line = 格線 1(Tailwind `border` 預設寬;週數欄寬「4 + 框 + 4 + 格線」的格線,calendar.spec.md「間距」週數欄寬列)
// detailWidth = 事件詳情寬 344(calendar.spec.md「事件詳情浮層」寬【DT-WIDTH-344(定)】;之前是 360、再之前 Popover 預設 288)
const SPEC = { accentW: 2, accentInset: 2, gap: 4, row: 24, inset: 8, header: 32, cellMin: 61, line: 1, insetY: 2, slot: 29, navName: '行事曆月份導覽', moreListRows: 9, detailWidth: 344 }
// 窄寬度門檻(calendar-geometry.ts CALENDAR_NARROW_COLUMN_MAX_PX;calendar.spec.md「窄寬度」):欄寬 ≤ 60 = 窄。值照規格回寫的數字逐字寫,不 import 元件常數
// @value-source: packages/design-system/src/components/Calendar/calendar.spec.md 「**欄寬 ≤ 60 = 窄**」
const NARROW_MAX = 60
// 只留標題的門檻(calendar-geometry.ts CALENDAR_TITLE_ONLY_COLUMN_MAX_PX;calendar.spec.md「窄寬度」):有時段的事件,一段的寬 ≤ 134 不寫開始時間
// @value-source: packages/design-system/src/components/Calendar/calendar.spec.md 「**欄寬 ≤ 134**」
const TITLE_ONLY_MAX = 134
/** NT2 掃描的欄寬:門檻兩側逐 1px,中間抽樣(61 = 星期剛恢復兩字;88 = 主區旁開著代理面板的一般筆電;119 / 120 = 標題 0 字變 1 字) */
const TITLE_SWEEP_COLS = [61, 70, 88, 100, 107, 119, 120, 130, 133, 134, 135, 136, 140, 150]
/** 欄寬清單裡 134 以上的,跟著這台的門檻一起往上移(字型比較寬時;`max` = 這台的門檻,一般字型 134 = 原清單不動)。不移的話,門檻超過清單就只看得到「不寫」那一邊 */
const shiftWithFont = (cols, max) => cols.map((c) => (c >= TITLE_ONLY_MAX - 1 ? c + max - TITLE_ONLY_MAX : c))
/** 把格陣一路設成這些欄寬,讀兩筆事件的時間字與標題看得到幾個字(在頁面裡跑;NT2 / NT3 / NT6 / NT7 共用) */
const TITLE_SWEEP = async ({ cols, titles }) => {
  const g = document.querySelector('[role="grid"]'), cs = getComputedStyle(g), root = g.parentElement
  const frame = () => new Promise((r) => requestAnimationFrame(() => r()))
  const read = (title) => {
    const el = [...g.querySelectorAll('[data-calendar-covers]')].find((x) => x.textContent.endsWith(title))
    const box = el && [...el.querySelectorAll('span')].find((x) => getComputedStyle(x).textOverflow === 'ellipsis')
    if (!box) return null
    const time = box.querySelector('[data-calendar-time]'), text = [...box.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE).at(-1)
    const ctx = document.createElement('canvas').getContext('2d'); ctx.font = getComputedStyle(box).font
    const r = box.getBoundingClientRect(), end = r.left + box.clientWidth - (box.scrollWidth > box.clientWidth ? ctx.measureText('…').width : 0)
    const range = document.createRange()
    let chars = 0
    for (let i = 0; i < text.length; i++) { range.setStart(text, i); range.setEnd(text, i + 1); if (range.getBoundingClientRect().right <= end + 0.5) chars++ }
    return { time: time?.textContent ?? null, chars, total: text.length }
  }
  const out = []
  for (const col of cols) {
    root.style.width = `${7 * col + parseFloat(cs.borderLeftWidth) + parseFloat(cs.borderRightWidth)}px` // 格子區左右框線照實量(同 NW2)
    for (let i = 0; i < 6; i++) await frame()
    out.push({ target: col, col: +g.querySelector('[role="gridcell"]').getBoundingClientRect().width.toFixed(3), one: read(titles.one), long: read(titles.long) })
  }
  return out
}
/** 這台的字型比門檻假設的寬多少(px):「上午10:00」+ 刪節號比 78 多出來的,差不到半個 px 不算(calendar.spec.md「窄寬度」時間字比「上午10:00」長時)。一般系統字型 = 0,門檻就是 134;在頁面裡跑 */
// @value-source: packages/design-system/src/components/Calendar/calendar.spec.md 「「上午10:00」加刪節號照上面算的 78 起算」
const STANDARD_TIME_TEXT_PX = 78
const FONT_EXTRA = (standard) => {
  const at = getComputedStyle(document.querySelector('[role="grid"] [role="gridcell"]')), c = document.createElement('canvas').getContext('2d')
  c.font = `${at.fontStyle} ${at.fontWeight} ${at.fontSize} ${at.fontFamily}`
  return Math.max(0, Math.ceil(c.measureText('上午10:00').width + c.measureText('…').width - standard - 0.5))
}
/** NT6 / NT7 量的語言與時制(網址 args 的 language、hours)。長 = 時間字比「上午10:00」長 */
const TIME_LANGS = { long: [['ko-KR', 'auto'], ['ms-MY', 'auto'], ['es-MX', 'auto'], ['th-TH', '12'], ['fr-CA', '12']], short: [['zh-TW', 'auto'], ['en-US', 'auto'], ['ja-JP', 'auto'], ['de-DE', 'auto'], ['ko-KR', '24'], ['th-TH', '24']] }
/** NT6 / NT7 掃的欄寬:135 起逐格看到短的語言切換。掃到多寬看頁面上的字(timeLangCols):同一串泰文,沒有泰文字型的機器寬很多,寫死到 180 還不到開始寫的寬度 */
const TIME_LANG_COLS = [100, 134, 135, 136, 137, 138, 139, 140, 142, 145, 150, 155, 160, 165, 170, 180]
/** 時間寫全、標題還看得到 `chars` 個字要多寬的欄(px,兩筆取寬的;在頁面裡跑)。時間字取自讀屏名稱最後一段(沒寫時間時畫面上沒有),字寬用那一筆自己的字型量;`gap` = 時間與標題的間隔 */
const TIME_AND_TITLE_COL = ({ titles, chars, gap }) => {
  const g = document.querySelector('[role="grid"]'), col = g.querySelector('[role="gridcell"]').getBoundingClientRect().width
  const need = titles.map((title) => {
    const el = [...g.querySelectorAll('[data-calendar-covers]')].find((x) => x.textContent.endsWith(title))
    const box = el && [...el.querySelectorAll('span')].find((x) => getComputedStyle(x).textOverflow === 'ellipsis')
    const time = (el?.getAttribute('aria-label') ?? '').split(/[,，]/).at(-1).trim()
    if (!box || !/\d/.test(time)) return NaN
    const c = document.createElement('canvas').getContext('2d'); c.font = getComputedStyle(box).font
    return col - box.clientWidth + c.measureText(time).width + gap + c.measureText(title.slice(0, chars)).width + c.measureText('…').width
  })
  return Math.ceil(Math.max(...need))
}
/** 掃到「時間寫全、標題看得到四個字」的寬:剛開始寫的那一格標題最多三個字,到這裡還沒寫就是真的太晚寫(或根本不寫)。`needed` = TIME_AND_TITLE_COL 量到的 */
const timeLangCols = (needed) => {
  const last = TIME_LANG_COLS.at(-1), more = Math.max(0, Math.ceil((needed - last) / 5))
  return [...TIME_LANG_COLS, ...Array.from({ length: more }, (_, i) => last + 5 * (i + 1))]
}
/** 寫了時間時,標題至少看得到幾個字(calendar.spec.md「窄寬度」:標題連兩個中文字都放不下就拿掉時間) */
// @value-source: packages/design-system/src/components/Calendar/calendar.spec.md 「時間與標題並排時,標題連兩個中文字都放不下的最寬欄寬」
const TITLE_MIN_CHARS = 2
/** NT4 / NT5 量的欄寬:窄(55)、只留標題那一段的兩頭與中間(61 標題被截短;100、134 標題放得下)、剛開始寫時間(140,標題被擠短)、寫得下時間與標題(200) */
const READ_ONLY_COLS = [55, 61, 100, 134, 140, 200]
/** 窄寬掃描:欄寬 51…90(跨過星期縮一字的 61 與 1 號寫月份的那一格),每個寬度連看幾幀 */
const SWEEP_COLS = Array.from({ length: 40 }, (_, i) => 51 + i)
const SWEEP_SAMPLES = 6
/** NW4:桌機最窄 500 起的視窗寬 */
const FIRST_DAY_VIEWPORTS = [500, 516, 640, 768]
/** NW3:Dialog / Popover 開場的縮放(zoom-in-95 = 0.95 倍)與一個「版面上寬、畫面上窄」的欄寬(62 × 0.95 = 58.9 ≤ 60 < 62) */
const MOUNT_SCALE = 0.95
const MOUNT_SCALE_COL = NARROW_MAX + 2
/** 瀏覽器字級 20 的情境:一列 = 24 × 20 / 16 = 30;格高從最小(4 + 30 + 4 + 30 + 4 + 1 = 73)掃到剛好放滿 7 列(277),每個整數列數的邊界前後各一;press = 真的按下去的那一個(固定 24 算時多算一列) */
const ROOT_FONT = { px: 20, row: 30, press: 157, sweep: [73, 90, 106, 107, 125, 140, 141, 157, 174, 175, 208, 209, 230, 242, 243, 276, 277] }
/** NW5 掃的欄寬:窄的門檻 60 前後、字級 20 時放不下的那一段(到約 65)、放得下的 */
const WEEK_HEAD_COLS = [57, 60, 61, 63, 65, 67, 80]
/** NW5 開著調字級時的欄寬:字級 16 放得下三個字、20 放不下 */
const LIVE_FONT_COL = 63
/** S5 的情境:把根節點壓到這個高度,週列一定落在最小高(工具列 + 星期列 + 5 × 61 遠大於它) */
// @value-role: fixture — S5 情境把根節點壓到的高度(要讓週列一定落在最小高),是造情境的輸入
const SQUEEZE_PX = 240
/**
 * 每格放得下幾列 k(calendar.spec.md「每格筆數與「+N」」算式,照規格逐字寫、不 import 元件的 calendarRowsThatFit):
 * k = max(1, ⌊(格高 − 格線 1 − 上內距 4 − 日期框 24 − 日期到第一列 4 − 下內距 4 + 列距 4) ÷ (列高 24 + 列距 4)⌋)。
 * 量到的格高是 LayoutUnit(1/64 px)取整後的值,加回一個 LayoutUnit 再取整(剛好放滿那一格不因取整少一列)。
 */
const specRows = (cellH) => Math.max(1, Math.floor((cellH - 1 - SPEC.gap - SPEC.row - SPEC.gap - SPEC.gap + SPEC.gap + 1 / 64) / (SPEC.row + SPEC.gap)))
/** B3 掃的格高:跨過 k = 1…7 的每個邊界(⌊…⌋ 的兩側各一格),229 = 剛好放滿 7 列 */
const ROW_SWEEP = [61, 88, 89, 116, 117, 144, 145, 172, 173, 200, 201, 228, 229, 230]
/** 產品上線週 7/15 那一格的事件筆數(範例資料:7/13 起的「程式碼凍結」+ 當天 6 件事;車道 0…6) */
const LAUNCH_DAY = '2026-07-15'
const LAUNCH_DAY_TOTAL = 7
/** CT 的情境:renderEventTile 回傳的內容(外層 [data-calendar-covers] 的子元素)撐成 60 高、400 寬、不換行、洋紅底(量畫素時認得出是它) */
const OVERSIZE_TILE_CSS = '[data-calendar-covers] > * { height: 60px !important; width: 400px !important; max-width: none !important; white-space: nowrap !important; background: rgb(255, 0, 255) !important; }'
const near = (a, b, tol = 0.5) => Number.isFinite(a) && Math.abs(a - b) <= tol

// ── 頁面端量測(以原始碼序列化傳入,不得引用外部變數)────────────────────────────
const GRID_READY = () => Boolean(document.querySelector('[role="grid"] [role="gridcell"] [data-calendar-day]') || document.querySelector('[role="grid"] [role="gridcell"][data-calendar-day]'))
const PROBE = () => {
  const r = (el) => { const b = el.getBoundingClientRect(); return { left: b.left, top: b.top, right: b.right, bottom: b.bottom, width: b.width, height: b.height } }
  const grid = document.querySelector('[role="grid"]')
  if (!grid) return { missing: 'role=grid' }
  const shell = grid.parentElement
  // 工具列 = 根節點底下帶 data-calendar-toolbar 的那一列(2026-11-27 前是 ChromeHeader 的 <header>)
  const toolbar = shell.querySelector(':scope > [data-calendar-toolbar]')
  const nav = toolbar?.querySelector('nav')
  const heading = toolbar?.querySelector('h1, h2, h3, h4, h5, h6')
  const rows = [...grid.querySelectorAll('[role="row"]')]
  const firstRow = rows[0]
  const headers = firstRow ? [...firstRow.querySelectorAll(':scope > [role="columnheader"]')] : []
  const weekRows = rows.filter((row) => row.querySelector('[role="gridcell"]'))
  const cellsOf = (row) => [...row.querySelectorAll(':scope > [role="gridcell"]')]
  const week = weekRows.map((row) => cellsOf(row).map((c) => ({ h: r(c).height, bb: parseFloat(getComputedStyle(c).borderBottomWidth) })))
  const stopOf = (c) => (c.matches('[data-calendar-day]') ? c : c.querySelector('[data-calendar-day]'))
  const cellByDay = (iso) => [...grid.querySelectorAll('[role="gridcell"]')].find((c) => stopOf(c)?.getAttribute('data-calendar-day') === iso)
  const firstCell = weekRows[0] ? cellsOf(weekRows[0])[0] : null
  const firstDay = firstCell ? stopOf(firstCell)?.getAttribute('data-calendar-day') : null
  const textRect = (el) => { const range = document.createRange(); range.selectNodeContents(el); return r(range) }
  const dayBoxes = Object.fromEntries(['2026-07-01', '2026-07-02', '2026-07-08', '2026-08-01'].map((iso) => {
    const cell = cellByDay(iso)
    const box = cell ? stopOf(cell) : null
    if (!cell || !box || box === cell) return [iso, null]
    const c = r(cell), b = r(box), t = textRect(box), cs = getComputedStyle(box)
    return [iso, { text: box.textContent, dx: b.left - c.left, dy: b.top - c.top, h: b.height, w: b.width, padL: parseFloat(cs.paddingLeft), padR: parseFloat(cs.paddingRight),
      bg: cs.backgroundColor, textInside: t.left >= b.left - 0.5 && t.right <= b.right + 0.5, textLeftPad: t.left - b.left, textRightPad: b.right - t.right }]
  }))
  // 事件列:找一格有兩筆以上的事件(團隊行事曆 7/13 的兩筆有時段事件)。文字內距量「第一個字」離列左緣:
  // 有時段的列第一個元素是色條(沒有字),所以量放文字的那一層(時間的父層;沒有時間的列 = 第一個有字的 span)
  let events = null
  for (const cell of grid.querySelectorAll('[role="gridcell"]')) {
    const tiles = [...cell.querySelectorAll('[data-calendar-tile]')]
    if (tiles.length < 2) continue
    const c = r(cell), cs = getComputedStyle(cell), box = r(stopOf(cell))
    const t0 = r(tiles[0]), t1 = r(tiles[1])
    const span = tiles[0].querySelector('[data-calendar-time]')?.parentElement ?? [...tiles[0].querySelectorAll('span')].find((s) => s.textContent.trim()) ?? null
    const tr = span ? textRect(span) : null
    events = { day: stopOf(cell)?.getAttribute('data-calendar-day'), h0: t0.height, h1: t1.height, gap: t1.top - t0.bottom, dateToFirst: t0.top - box.bottom,
      textInset: tr ? tr.left - t0.left : NaN, left: t0.left - c.left, right: c.right - parseFloat(cs.borderRightWidth) - t0.right }
    break
  }
  // 每一格的列(事件列 / 自訂外層 / 「+N」列 = 日期框那一層之後的那一層的子元素):高、第一列離日期框、第一列到格線(下內距)、放不放得下
  const cellRows = weekRows.flatMap((row, w) => cellsOf(row).map((cell) => {
    const list = cell.children[1]
    const rows = list ? [...list.children] : []
    if (!rows.length) return null
    const c = r(cell), cs = getComputedStyle(cell), box = r(stopOf(cell)), first = r(rows[0])
    const innerBottom = c.bottom - parseFloat(cs.borderBottomWidth)
    const contentBottom = innerBottom - parseFloat(cs.paddingBottom)
    return { day: stopOf(cell)?.getAttribute('data-calendar-day'), lastWeek: w === weekRows.length - 1, heights: rows.map((x) => r(x).height),
      dateToFirst: first.top - box.bottom, bottomPad: innerBottom - first.bottom, overflows: rows.some((x) => r(x).bottom > contentBottom + 0.5),
      hasMore: Boolean(list.querySelector('[data-calendar-more]')) }
  })).filter(Boolean)
  const viewport = grid.querySelector('[data-radix-scroll-area-viewport]')
  const v = viewport ? r(viewport) : null
  // 外殼(calendar.spec.md「外殼」):格子區 = 格陣本身(框、圓角、邊緣標記都在它上面),工具列在框外;token 在根節點上量
  const probeH = (css) => { const el = document.createElement('div'); el.style.cssText = `position:absolute;visibility:hidden;${css}`; shell.append(el); const h = el.getBoundingClientRect().height; el.remove(); return h }
  const gcs = getComputedStyle(grid), scs = getComputedStyle(shell)
  const g = r(grid), sh = r(shell), cont = shell.parentElement ? r(shell.parentElement) : null
  // 只算畫出來的鈕(2026-12-04 cal2:工具列末端多了窄寬才出現的「…」,寬的時候 hidden、量到的右緣 = 0;同 :1142 的濾法)
  const controls = toolbar ? [...toolbar.querySelectorAll('button')].filter((b) => r(b).width > 0) : []
  const tb = toolbar ? r(toolbar) : null
  const shellBox = {
    tight: probeH('height: var(--layout-space-tight)'), loose: probeH('height: var(--layout-space-loose)'), sm: probeH('height: var(--field-height-sm)'),
    gridBorders: ['Top', 'Right', 'Bottom', 'Left'].map((s) => parseFloat(gcs[`border${s}Width`])), gridRadius: parseFloat(gcs.borderTopLeftRadius),
    rootBorders: ['Top', 'Right', 'Bottom', 'Left'].map((s) => parseFloat(scs[`border${s}Width`])),
    gridMark: grid.getAttribute('data-layout-region'), rootMark: shell.getAttribute('data-layout-region'),
    toolbarInside: Boolean(toolbar && grid.contains(toolbar)),
    grid: { left: g.left, right: g.right, top: g.top, bottom: g.bottom }, root: { left: sh.left, right: sh.right, bottom: sh.bottom },
    cont: cont ? { left: cont.left, right: cont.right, bottom: cont.bottom } : null,
    toolbar: tb ? { top: tb.top, bottom: tb.bottom, height: tb.height } : null,
    firstControlLeft: controls[0] ? r(controls[0]).left : NaN, lastControlRight: controls.length ? r(controls[controls.length - 1]).right : NaN,
    // 工具列上方最近的 chrome 標頭(ChromeHeader 畫成 <header>)的底:貼邊的行事曆頁量「頁面標頭 → 工具列」(layoutSpace.spec.md 規則 2)
    headerBottom: (() => { const hs = tb ? [...document.querySelectorAll('header')].map(r).filter((h) => h.height > 0 && h.bottom <= tb.top + 0.5) : []; return hs.length ? Math.max(...hs.map((h) => h.bottom)) : null })(),
  }
  return {
    shellBox,
    toolbarH: toolbar ? r(toolbar).height : NaN,
    toolbarTop: toolbar ? r(toolbar).top : NaN,
    navName: nav?.getAttribute('aria-label') ?? null,
    heading: heading?.tagName ?? null,
    headerRowInGrid: Boolean(firstRow && grid.contains(firstRow) && headers.length > 0),
    headerCount: headers.length,
    headerNames: headers.map((h) => h.getAttribute('aria-label')),
    headerTexts: headers.map((h) => h.textContent.trim()),
    headerHeights: headers.map((h) => r(h).height),
    headerTop: firstRow ? r(firstRow).top : NaN,
    strayHeaders: [...document.querySelectorAll('[role="columnheader"]')].filter((h) => !grid.contains(h)).length,
    firstDay,
    weekHeights: week.map((cells) => cells[0]?.h ?? NaN),
    lastRowBorders: week.length ? week[week.length - 1].map((c) => c.bb) : [],
    otherRowBorders: week.slice(0, -1).flat().map((c) => c.bb),
    firstCellTop: firstCell ? r(firstCell).top : NaN,
    dayBoxes,
    events,
    cellRows,
    viewport: v ? { scrollH: viewport.scrollHeight, clientH: viewport.clientHeight, scrollTop: viewport.scrollTop, top: v.top, bottom: v.bottom } : null,
  }
}

/**
 * WN5 週數格與日期格同一套(calendar.spec.md「Cell 規則」週數欄、「間距」週數欄寬列【WEEKNUM-BOX(定)】):
 * 取第一個「週數是兩位數」的週,與同一週第一個兩位數的平日日期框(不是今天、不是 1 號)比。
 * 日期框 = 日期列裡看得見的那一個(可點時是日期鈕,唯讀時跳過只給讀屏的 sr-only)。量畫出來的框與字(M32),不看 class。
 */
const WEEK_BOX_PROBE = () => {
  const r = (el) => el.getBoundingClientRect()
  const textOf = (el) => { const range = document.createRange(); range.selectNodeContents(el); return range.getBoundingClientRect() }
  const grid = document.querySelector('[role="grid"]')
  const weekRows = grid ? [...grid.querySelectorAll('[role="row"]')].filter((row) => row.querySelector('[role="gridcell"]')) : []
  for (const row of weekRows) {
    const rh = row.querySelector(':scope > [role="rowheader"]')
    const weekBox = rh?.firstElementChild
    if (!rh || !weekBox || !/^\d\d$/u.test(weekBox.textContent.trim())) continue
    for (const cell of row.querySelectorAll(':scope > [role="gridcell"]')) {
      const box = [...(cell.firstElementChild?.children ?? [])].find((el) => !el.classList.contains('sr-only'))
      if (!box || !/^\d\d$/u.test(box.textContent.trim()) || box.hasAttribute('aria-current') || cell.hasAttribute('aria-current')) continue
      const c = r(cell), b = r(box), bt = textOf(box), h = r(rh), wb = r(weekBox), wt = textOf(weekBox)
      const line = parseFloat(getComputedStyle(rh).borderRightWidth)
      return {
        week: weekBox.textContent.trim(), day: box.textContent.trim(), colW: h.width, line,
        weekBox: { w: wb.width, h: wb.height, left: wb.left - h.left, top: wb.top - h.top },
        dayBox: { w: b.width, h: b.height, left: b.left - c.left, top: b.top - c.top },
        // 週數字在框內:左右空白差
        centerDiff: (wt.left - wb.left) - (wb.right - wt.right),
        // 離格線:週數字左緣離欄左緣、右緣離自己的右格線;日期字左緣離這一格左緣(= 前一格右格線的外緣)
        weekInsetL: wt.left - h.left, weekInsetR: (h.right - line) - wt.right, dayInset: bt.left - c.left,
      }
    }
  }
  return null
}

// ── 判定 ────────────────────────────────────────────────────────────────────
const results = [] // { id, ok, msg }
const instrumentFails = []
/** 中文字型前提(BL-276):DT-tip 要中文事件標題被截斷才量得到,靠中文字寬;第一則 story 開好就確認一次,不成立 = 儀器失效 */
let cjkFont = null
const check = (id, ok, msg) => { results.push({ id, ok, msg }); console.log(`${ok ? '✓' : '✗'} [${id}] ${msg}`) }

const zhLong = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六']
const zhShort = ['週日', '週一', '週二', '週三', '週四', '週五', '週六']

/**
 * 外殼(calendar.spec.md「外殼」;2026-11-27 user「表格是只畫在表格上，行事曆是把工具列也整個包起來」→ 照表格改):
 * T1 工具列 = 一列 sm 控件(高 = sm 欄位高,不另加上下內距);T5 框只圍格子區(格子區四邊各 1、圓角、標 bounded;根節點沒有框也沒有標記;
 * 工具列不在格子區裡、在它上方);T6 工具列 → 框 = tight;T7 工具列兩端對齊框的兩緣(第一顆鈕左緣 = 框左緣、「新事件」右緣 = 框右緣,同表格工具列)。
 */
function judgeShell(p, density, { prefix = '', flush = false } = {}) {
  const s = p.shellBox
  const tbOk = Boolean(s.toolbar)
  check(`${prefix}T1-${density}`, tbOk && near(s.toolbar.height, s.sm), `工具列高 ${s.toolbar?.height}(規格 = sm 欄位高 ${s.sm})`)
  // 框跟著貼邊走(calendar.spec.md「外殼」【FRAME-FLUSH(定)】):不貼邊一定有框、貼邊一定沒框;
  // 邊緣標記跟著框走:有框 bounded、貼邊 unbounded(沒有框的 region、格子自帶內距 → 容器那一側 0;2026-11-29 起,修前貼邊不標 → 放進 data-layout-body 底 48)
  const frame = !flush
    ? s.gridBorders.every((b) => b === 1) && s.gridRadius > 0 && s.gridMark === 'bounded'
    : s.gridBorders.every((b) => b === 0) && s.gridMark === 'unbounded'
  check(`${prefix}T5-${density}`, tbOk && frame && s.rootBorders.every((b) => b === 0) && s.rootMark === null && !s.toolbarInside && s.toolbar.bottom <= s.grid.top + 0.5,
    `格子區框 ${s.gridBorders.join('/')}、圓角 ${s.gridRadius}、標記 ${s.gridMark}(規格 ${!flush ? '1/1/1/1、> 0、bounded' : '0/0/0/0、unbounded'});根節點框 ${s.rootBorders.join('/')}、標記 ${s.rootMark}(規格 0、無);` +
    `工具列${s.toolbarInside ? '在' : '不在'}格子區裡、工具列底 ${s.toolbar?.bottom} / 格子區頂 ${s.grid.top}`)
  check(`${prefix}T6-${density}`, tbOk && near(s.grid.top - s.toolbar.bottom, s.tight), `工具列 → 格子區 ${tbOk ? (s.grid.top - s.toolbar.bottom).toFixed(2) : '?'}(規格 tight ${s.tight})`)
  if (!flush) {
    check(`${prefix}T7-${density}`, near(s.firstControlLeft, s.grid.left) && near(s.lastControlRight, s.grid.right),
      `第一顆鈕左緣 ${s.firstControlLeft} / 框左緣 ${s.grid.left};「新事件」右緣 ${s.lastControlRight} / 框右緣 ${s.grid.right}(規格:對齊)`)
  } else {
    // F 貼邊擺法:格子區左右下 = 容器的邊;工具列兩端離容器邊 = loose(字對齊內容左右邊距)
    const c = s.cont
    check(`${prefix}F1-${density}`, Boolean(c) && near(s.grid.left, c.left) && near(s.grid.right, c.right) && near(s.grid.bottom, c.bottom),
      c ? `格子區 左 ${s.grid.left} / 右 ${s.grid.right} / 下 ${s.grid.bottom};容器 ${c.left} / ${c.right} / ${c.bottom}(規格:貼齊)` : '量不到容器')
    check(`${prefix}F2-${density}`, Boolean(c) && near(s.firstControlLeft - c.left, s.loose) && near(c.right - s.lastControlRight, s.loose),
      c ? `第一顆鈕離容器左 ${(s.firstControlLeft - c.left).toFixed(2)}、「新事件」離容器右 ${(c.right - s.lastControlRight).toFixed(2)}(規格 loose ${s.loose})` : '量不到容器')
    // F3 頁面標頭 → 工具列 = tight(layoutSpace.spec.md 規則 2 表 element:第一個東西是工具列的按鈕;貼邊又不加框不是 bounded,不套 loose;
    // calendar.spec.md「外殼」四周距離那條;2026-11-29 產品 canary 回報,範例原本給 loose)
    check(`${prefix}F3-${density}`, s.headerBottom !== null && Boolean(s.toolbar) && near(s.toolbar.top - s.headerBottom, s.tight),
      s.headerBottom !== null && s.toolbar ? `頁面標頭底 → 工具列頂 ${(s.toolbar.top - s.headerBottom).toFixed(2)}(規格 tight ${s.tight})` : '量不到頁面標頭或工具列')
  }
}

function judgeLayout(p, density) {
  judgeShell(p, density)
  if (density !== 'md') return
  check('T3', p.navName === SPEC.navName, `今天 / ‹ / › 在 <nav>,名稱「${p.navName}」(規格「${SPEC.navName}」)`)
  check('T4', p.heading === 'H2', `月份標題預設 ${p.heading}(規格 h2)`)
  check('H1', p.headerRowInGrid && p.headerCount === 7 && p.strayHeaders === 0,
    `星期列是格陣第一個 row:在格陣裡 ${p.headerRowInGrid}、columnheader ${p.headerCount} 個、格陣外的欄頭 ${p.strayHeaders} 個`)
  check('H2', JSON.stringify(p.headerNames) === JSON.stringify(zhLong), `欄頭讀屏名稱 = 完整星期名:${p.headerNames.join(' ')}`)
  check('H3', JSON.stringify(p.headerTexts) === JSON.stringify(zhShort), `欄頭看得見的字 = short:${p.headerTexts.join(' ')}`)
  check('H4', p.headerHeights.length === 7 && p.headerHeights.every((h) => near(h, SPEC.header)), `星期列每格高 ${[...new Set(p.headerHeights.map((h) => h.toFixed(2)))].join(' / ')}(規格 4 + 24 + 4 = ${SPEC.header})`)
  const wh = p.weekHeights
  check('W1', wh.length >= 4 && Math.max(...wh) - Math.min(...wh) <= 0.5, `各週等高:${wh.map((h) => h.toFixed(2)).join(' / ')}`)
  check('W2', p.lastRowBorders.length === 7 && p.lastRowBorders.every((b) => b === 0) && p.otherRowBorders.every((b) => b === 1),
    `最後一週底線 ${[...new Set(p.lastRowBorders)].join('/')}、其他週 ${[...new Set(p.otherRowBorders)].join('/')}(規格 0 / 1)`)
  const d = p.dayBoxes['2026-07-08']
  check('D1', d && near(d.dx, SPEC.gap) && near(d.dy, SPEC.gap) && near(d.h, SPEC.row) && near(d.w, SPEC.row),
    d ? `日期框離格左 ${d.dx}、離格頂 ${d.dy}、${d.w}×${d.h}(規格 4 / 4、24×24)` : '找不到 7/8 的日期框')
  const one = p.dayBoxes['2026-07-01'], aug = p.dayBoxes['2026-08-01'], two = p.dayBoxes['2026-07-02']
  check('D2', one?.text === '7月1日' && aug?.text === '8月1日' && two?.text === '2' && near(one?.padL, SPEC.inset) && one?.textInside,
    `1 號「${one?.text}」「${aug?.text}」、平日「${two?.text}」;1 號框左右內距 ${one?.padL} / ${one?.padR}(規格 8)、字在框內 ${one?.textInside}`)
  const e = p.events
  if (!e) { check('E1', false, '找不到一格有兩筆非全天事件(範例資料變了,本閘要換格子)'); return }
  check('E1', near(e.h0, SPEC.row) && near(e.h1, SPEC.row) && near(e.gap, SPEC.gap) && near(e.textInset, SPEC.inset) && near(e.dateToFirst, SPEC.gap),
    `${e.day} 事件列高 ${e.h0} / ${e.h1}、列距 ${e.gap}、文字內距 ${e.textInset.toFixed(2)}、日期框到第一列 ${e.dateToFirst}(規格 24 / 4 / 8 / 4)`)
  const clearance = Math.min(e.gap, e.dateToFirst, e.left, e.right)
  check('E2', clearance >= SPEC.gap - 0.01, `事件列四周最小淨空 ${clearance.toFixed(2)}(左 ${e.left} / 右 ${e.right.toFixed(2)} / 上 ${e.dateToFirst} / 列距 ${e.gap};≥ 4 → 焦點框往外)`)
}

/** WN5:週數框寬 / 高 / 離格左 / 離格頂 = 日期框、週數字在框內置中(≤ 0.5)、欄寬 = 2 × 4 + 日期框寬 + 格線 */
function judgeWeekBox(id, b) {
  if (!b) { check(id, false, '找不到兩位數的週數格與同一週兩位數的平日日期框(範例資料變了,本閘要換格子)'); return }
  const f = (n) => (Number.isFinite(n) ? n.toFixed(2) : String(n))
  const wantCol = 2 * SPEC.gap + b.dayBox.w + SPEC.line
  const sameBox = near(b.weekBox.w, b.dayBox.w) && near(b.weekBox.h, b.dayBox.h) && near(b.weekBox.left, b.dayBox.left) && near(b.weekBox.top, b.dayBox.top)
  // 「離格線」兩邊的值只印不判:日期數字是比例字寬、font-medium,週數是等寬數字、一般字重 —— 差多少看字型(Linux CI 與 mac 不同),
  // 結構相同由上面的框與置中保證,不拿字寬差當紅燈
  const ok = sameBox && Math.abs(b.centerDiff) <= 0.5 && near(b.colW, wantCol) && near(b.line, SPEC.line)
  check(id, ok, `週數「${b.week}」框 ${f(b.weekBox.w)}×${f(b.weekBox.h)}、離格左 ${f(b.weekBox.left)} / 頂 ${f(b.weekBox.top)};`
    + `日期「${b.day}」框 ${f(b.dayBox.w)}×${f(b.dayBox.h)}、離格左 ${f(b.dayBox.left)} / 頂 ${f(b.dayBox.top)};週數字在框內左右差 ${f(b.centerDiff)}(≤ 0.5);`
    + `欄寬 ${f(b.colW)}(規格 2 × ${SPEC.gap} + 日期框寬 + 格線 ${SPEC.line} = ${f(wantCol)},格線實量 ${f(b.line)});`
    + `參考(不判):兩位數週數離格線 左 ${f(b.weekInsetL)} / 右 ${f(b.weekInsetR)}、兩位數日期離格線 ${f(b.dayInset)}`)
}

// ── 開 story ────────────────────────────────────────────────────────────────
// 每一件(一個區塊的主判定,或一個突變)用一個新的瀏覽器(freshPage):前一件釘住的時鐘、改過的視窗大小、媒體設定、除錯通道都帶不到下一件
let browser = null, context = null, page = null
async function closePages() {
  await Promise.all([closeBrowserBetweenRounds(browser), closeBrowserBetweenRounds(hiBrowser)])
  browser = context = page = hiBrowser = hiPage = cdp = null
}
async function freshPage() {
  await closePages()
  browser = await launchBrowser()
  // AxeBuilder 只收 newContext() 開出來的分頁(@axe-core/playwright 的限制)
  context = await browser.newContext({ viewport: { width: 1280, height: 900 } })
  page = await context.newPage()
  await installPendingTimerLedger(page, { currentDocument: true })
}
// 4 倍像素的分頁(sourceStrip 區塊量色條四角圓用;用到才開)。open() 的 `on` 傳它就在這一頁開 story,突變照樣套。
// 開在另一個瀏覽器行程:本機沙箱實測同一個瀏覽器再開一個不同像素比的分頁,瀏覽器直接 SIGTRAP 結束(2026-12-02)
let hiBrowser = null, hiPage = null, cdp = null
async function hiDprPage() {
  if (!hiPage) {
    hiBrowser = await launchBrowser()
    hiPage = await (await hiBrowser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 4 })).newPage()
    await installPendingTimerLedger(hiPage, { currentDocument: true })
  }
  return hiPage
}
async function open(id, { args = null, label = id, mutate = null, density = 'md', squeeze = null, theme = null, scenarioCss = null, rootFont = null, on = page } = {}) {
  if (!id) { instrumentFails.push({ cell: label, detail: '找不到 story(改名了?)' }); return null }
  const url = `${server.origin}/iframe.html?id=${encodeURIComponent(id)}&viewMode=story${args ? `&args=${args}` : ''}`
  try {
    const opened = await openStory(on, url, {
      waitFor: GRID_READY, settleFrames: 10, notFound: server.notFound, label,
      beforeSettle: async (p) => {
        await p.evaluate((d) => document.documentElement.setAttribute('data-density', d), density)
        if (theme) await p.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme)
        // 情境(不是突變):瀏覽器字級調大(rootFont 區塊)—— 正式跑與 selftest 一樣套
        if (rootFont) await p.evaluate((f) => { document.documentElement.style.fontSize = `${f}px` }, rootFont)
        // 突變要在情境套上之前做的(例:換掉 ResizeObserver 後重新掛載,再壓矮容器)
        if (mutate?.early) await p.evaluate(mutate.early)
        // 情境(不是突變):consumer 給 Calendar 一個很矮的容器 —— 正式跑與 selftest 一樣套
        if (squeeze) await p.evaluate((h) => { const root = document.querySelector('[role="grid"]')?.parentElement; if (root) root.style.height = `${h}px` }, squeeze)
        // 情境(不是突變):consumer 的 renderEventTile 回傳過大的內容(CT 區塊)—— 正式跑與 selftest 一樣套,突變的 css 排在它後面
        if (scenarioCss) await p.addStyleTag({ content: scenarioCss })
        if (mutate?.css) await p.addStyleTag({ content: mutate.css })
        if (mutate?.dom) await p.evaluate(mutate.dom)
      },
      probe: PROBE,
    })
    if (!cjkFont) {
      cjkFont = await probeCjkFont(on, { within: '#storybook-root' })
      if (!cjkFont.ok) instrumentFails.push({ cell: '中文字型前提', detail: cjkFont.instrument })
      else console.log(describeCjkFont(cjkFont))
    }
    if (opened.probe?.missing) { instrumentFails.push({ cell: label, detail: `靜止時 ${opened.probe.missing} 不見了` }); return null }
    return opened.probe
  } catch (error) {
    if (!(error instanceof StoryRenderInstrumentError)) throw error
    instrumentFails.push({ cell: label, detail: error.message })
    return null
  }
}

// 瀏覽器算好的讀屏名稱(CDP Accessibility,與讀屏拿到的同一份;M32:不讀 aria-label 屬性當名稱)
async function axNameOf(expression) {
  cdp ??= await context.newCDPSession(page)
  await cdp.send('Accessibility.enable')
  const { result } = await cdp.send('Runtime.evaluate', { expression })
  if (!result.objectId) return null
  const { nodes } = await cdp.send('Accessibility.getPartialAXTree', { objectId: result.objectId, fetchRelatives: false })
  return nodes[0]?.name?.value ?? null
}
/** 某一天的格子:計算名稱、aria-label 屬性(沒有 = null)、tabindex */
async function cellName(iso) {
  const sel = `[role="grid"] [role="gridcell"][data-calendar-day="${iso}"]`
  const attrs = await page.evaluate((s) => { const el = document.querySelector(s); return el ? { ariaLabel: el.getAttribute('aria-label'), tab: el.getAttribute('tabindex') } : null }, sel)
  if (!attrs) return null
  return { ...attrs, name: await axNameOf(`document.querySelector(${JSON.stringify(sel)})`) }
}
/** 格陣裡帶 aria-current 的元素(日期停靠點) */
const currentDays = () => page.evaluate(() => [...document.querySelectorAll('[role="grid"] [aria-current]')].map((el) => ({
  day: el.getAttribute('data-calendar-day'), value: el.getAttribute('aria-current'), tag: el.tagName, role: el.getAttribute('role') })))

// ── 事件的兩種長相(calendar.spec.md「事件的兩種長相」【C2、BAR(定)、TIMECOLOR(定)】;2026-11-25 事件長相那一包)──
/**
 * 頁面端:找標題 = title 的那一段事件(有時段的列文字是「開始時間 + 標題」,比對前拿掉時間;kind 'bar' = 沒有色條、'timed' = 有色條),
 * 量它的外層 / 顏色層 / 色條 / 時間 / 第一個字的位置。以原始碼序列化傳入,不得引用外部變數。
 */
const PIECE = ({ title, kind }) => {
  const titleOf = (el) => { const t = el.querySelector('[data-calendar-time]'); return (t ? el.textContent.replace(t.textContent, '') : el.textContent).trim() }
  const el = [...document.querySelectorAll('[role="grid"] [data-calendar-covers]')]
    .find((x) => titleOf(x) === title && (!kind || (kind === 'timed') === Boolean(x.querySelector('[data-calendar-accent]'))))
  if (!el) return null
  const inner = el.firstElementChild
  const accent = el.querySelector('[data-calendar-accent]')
  const time = el.querySelector('[data-calendar-time]')
  const text = time?.parentElement ?? [...el.querySelectorAll('span')].find((s) => !s.hasAttribute('data-calendar-accent') && s.textContent.trim()) ?? null
  const b = el.getBoundingClientRect()
  const range = document.createRange(); if (text) range.selectNodeContents(text)
  const tr = text ? range.getBoundingClientRect() : null
  const ics = getComputedStyle(inner), scs = getComputedStyle(el)
  const a = accent?.getBoundingClientRect()
  return {
    role: el.getAttribute('role'), name: el.getAttribute('aria-label'), cursor: scs.cursor,
    x: (b.left + b.right) / 2, y: b.top + b.height / 2, right: b.right, top: b.top,
    innerBg: ics.backgroundColor, innerColor: ics.color, borderL: [parseFloat(scs.borderLeftWidth), parseFloat(ics.borderLeftWidth)],
    fontSize: parseFloat(ics.fontSize), textLeft: tr ? tr.left - b.left : NaN,
    accent: a ? { w: a.width, h: a.height, left: a.left - b.left, dy: (a.top + a.height / 2) - (b.top + b.height / 2),
      radius: parseFloat(getComputedStyle(accent).borderTopLeftRadius), bg: getComputedStyle(accent).backgroundColor, hidden: accent.getAttribute('aria-hidden') } : null,
    time: time ? { text: time.textContent, color: getComputedStyle(time).color } : null,
    titleColor: text ? getComputedStyle(text).color : null,
  }
}
/** 頁面端:期望值由 token 現算(不寫死色值)—— bg:<token> = 背景色用那個 token 的計算值、cls:<class> = 那個 utility 的字色 */
const REFS = (keys) => Object.fromEntries(keys.map((k) => {
  const d = document.createElement(k.startsWith('cls:') ? 'span' : 'div')
  if (k.startsWith('cls:')) d.className = k.slice(4)
  else d.style.backgroundColor = `var(${k.slice(3)})`
  document.body.append(d)
  const cs = getComputedStyle(d)
  const v = k.startsWith('cls:') ? cs.color : cs.backgroundColor
  d.remove()
  return [k, v]
}))
const pieceOf = (title, kind = null) => page.evaluate(PIECE, { title, kind })
const refsOf = (keys) => page.evaluate(REFS, keys)
const frames = (n = 3) => page.evaluate((k) => new Promise((res) => { let i = 0; const f = () => (++i >= k ? res() : requestAnimationFrame(f)); requestAnimationFrame(f) }), n)
/**
 * 這幾層浮層各自穩定(BL-088 / BL-174,M32 第四問「機器慢時還會綠嗎」):不在了,或開著(data-state="open")且自己身上沒有跑著的動畫;
 * 收起中(data-state="closed" 還掛在 DOM、收起動畫在跑)= 還沒穩定。等元素本身、不賭固定睡;10 秒內不穩定回 false,由呼叫端照實讀狀態判。
 */
const layersSettled = (sels) => page.waitForFunction((ss) => ss.every((s) => {
  const el = document.querySelector(s)
  return !el || (el.getAttribute('data-state') === 'open' && !el.getAnimations().some((a) => a.playState === 'running')) // 同 waitSel 'open' 的判準
}), sels, { timeout: 10000 }).then(() => true, () => false)
/** 指標移到這一段正中(滑過),量完移開;回傳滑過時的量測 */
async function hovered(title, kind = null) {
  const at = await pieceOf(title, kind)
  if (!at) return null
  await page.mouse.move(at.x, at.y)
  await frames()
  const p = await pieceOf(title, kind)
  await page.mouse.move(0, 0)
  await frames()
  return p
}
const fmtPx = (n) => (Number.isFinite(n) ? n.toFixed(2) : String(n))
/** 有時段事件的時間在透明列 / 滑過底上的對比:WCAG 相對亮度(畫面上合成後的畫素) */
const srgbLum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b) }
const ratio = (a, b) => { const x = srgbLum(a), y = srgbLum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) }

/**
 * 畫面上每一筆事件的字(narrowReadOnly / titleEllipsis 共用;一律由幾何現算,不問元件自己的判斷、不看 class):
 *   cut  標題被截短 = 標題的字超出裁切它的那個框的內容區(clips = 真的有這種框);
 *   time null = 沒有寫時間 / 'none' = 整個看不見(例:放不下、落到下一行被裁掉)/ 'full' = 完整 / 'part' = 只露出一部分(刪節號落在時間上、或被裁掉半截);
 *   x / y 可以滑過去的點(被別的東西蓋住或捲在外面 = null)。
 */
const readPieceTexts = () => page.evaluate(() => [...document.querySelectorAll('[role="grid"] [data-calendar-event-id]')].map((el) => {
  const textIn = (root, skip = null) => {
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    while (w.nextNode()) if (w.currentNode.textContent.trim() && !(skip && w.currentNode.parentElement.closest(skip))) return w.currentNode
    return null
  }
  const rectOf = (node) => { const r = document.createRange(); r.selectNodeContents(node); return r.getBoundingClientRect() }
  // 一層裁切框看得見的範圍:有刪節號的看內容區(字一超出內容區就換成刪節號),其他看框線以內
  const boxOf = (p, cs) => {
    const b = p.getBoundingClientRect(), px = (k) => parseFloat(cs[k]) || 0, dots = cs.textOverflow === 'ellipsis'
    return { left: b.left + px('borderLeftWidth') + (dots ? px('paddingLeft') : 0), right: b.right - px('borderRightWidth') - (dots ? px('paddingRight') : 0), top: b.top + px('borderTopWidth'), bottom: b.bottom - px('borderBottomWidth') }
  }
  const title = textIn(el, '[data-calendar-time], [aria-hidden="true"]'), timeEl = el.querySelector('[data-calendar-time]'), timeText = timeEl && textIn(timeEl)
  let clips = false, cut = false
  for (let p = title?.parentElement; p && !clips; p = p === el ? null : p.parentElement) {
    const cs = getComputedStyle(p)
    if (cs.textOverflow === 'ellipsis') { clips = true; cut = rectOf(title).right > boxOf(p, cs).right + 0.5 }
  }
  let time = null
  if (timeText) {
    const full = rectOf(timeText), seen = { left: full.left, right: full.right, top: full.top, bottom: full.bottom }
    for (let p = timeText.parentElement; p; p = p === el ? null : p.parentElement) {
      const cs = getComputedStyle(p)
      if (cs.overflowX === 'visible' && cs.overflowY === 'visible') continue
      const b = boxOf(p, cs)
      seen.left = Math.max(seen.left, b.left); seen.right = Math.min(seen.right, b.right); seen.top = Math.max(seen.top, b.top); seen.bottom = Math.min(seen.bottom, b.bottom)
    }
    const w = seen.right - seen.left, h = seen.bottom - seen.top
    time = w <= 1 || h <= 1 ? 'none' : w >= full.width - 0.5 && h >= parseFloat(getComputedStyle(timeText.parentElement).fontSize) ? 'full' : 'part'
  }
  // 兩行方塊的時間三階:該畫哪一種(字寬跟那一行的寬比)、實際畫了哪一種
  let steps = null
  const short = el.querySelector('[data-calendar-time-short]')
  if (short && timeText) {
    const probe = document.createElement('span')
    probe.textContent = short.getAttribute('data-calendar-time-short'); probe.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap'
    short.parentElement.append(probe)
    const room = short.parentElement.getBoundingClientRect().width, w = probe.getBoundingClientRect().width, rangeW = rectOf(timeText).width
    probe.remove()
    const shortW = short.getBoundingClientRect().width
    const drawn = getComputedStyle(short, '::after').display !== 'none' && shortW > 1 && short.scrollHeight <= short.clientHeight + 1, half = drawn && shortW < w - 0.5
    steps = { want: rangeW <= room ? '整段' : w <= room ? '短' : '不寫', got: [time !== 'none' && '整段', drawn && (half ? '短(被切)' : '短')].filter(Boolean).join('+') || '不寫', near: Math.min(Math.abs(rangeW - room), Math.abs(w - room)) < 0.5, short: probe.textContent, room }
  }
  const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + Math.min(r.height / 2, 12)
  const hit = document.elementFromPoint(x, y)
  return { id: el.getAttribute('data-calendar-event-id'), title: title?.textContent ?? null, clips, cut, time, steps, timeText: timeText?.textContent ?? null, x: hit && el.contains(hit) ? x : null, y }
}))
/** 滑過一點、等提示:回傳提示的字(沒有 = null)。離開分兩步:Radix 讓指標「往提示走」時先不關,離開之後再動一下才判定不是往那邊走 */
async function tipAt(x, y) {
  await page.mouse.move(0, 0); await frames(); await page.mouse.move(4, 4)
  if (!(await page.waitForFunction(() => !document.querySelector('[role="tooltip"]'), null, { timeout: 5000, polling: 'raf' }).then(() => true, () => false))) return { stuck: true }
  await page.mouse.move(x, y)
  // 有提示的等它出現;沒有提示的等過初始延遲再看(照提示自己的延遲,不另外猜一個數)
  return { tip: await page.waitForFunction(() => document.querySelector('[role="tooltip"]')?.textContent, null, { timeout: TOOLTIP_DELAY_MS + 1000, polling: 'raf' }).then((h) => h.jsonValue(), () => null) }
}

// ── 打開的詳情(bars / readOnlyOpen / moreList 共用)──
const DETAIL_SEL = '[data-calendar-event-detail]'
/**
 * 讀打開的詳情:有幾個、名稱(瀏覽器算好的讀屏名稱)、有沒有同時開了「新增事件」、列了哪幾欄、欄位裡 / 欄位外有哪些可以操作的東西;
 * poke = 逐欄點一下值那一行,看哪一欄進了編輯。wait 內(預設 5 秒)沒有開好的詳情 = details 0,由呼叫端判紅(「點不開」正是要抓的事,不是儀器失效)。
 */
async function readDetail({ poke = false, wait = 5000 } = {}) {
  await page.waitForFunction((s) => {
    const el = document.querySelector(s)
    return Boolean(el && el.getAttribute('data-state') === 'open' && !el.getAnimations().some((a) => a.playState === 'running'))
  }, DETAIL_SEL, { timeout: wait }).catch(() => {})
  await frames(3)
  const read = () => page.evaluate((s) => {
    const all = [...document.querySelectorAll(s)], d = all[0]
    const create = [...document.querySelectorAll('[role="dialog"]')].filter((x) => /^新增/u.test(x.querySelector('h2')?.textContent ?? '')).length
    if (!d) return { details: 0, create, fields: [], inFields: [], outside: [], editing: [] }
    const fieldOf = (el) => el.closest('[data-calendar-detail-field]')?.getAttribute('data-calendar-detail-field') ?? null
    const label = (el) => (el.getAttribute('aria-label') ?? el.textContent).trim() || el.tagName.toLowerCase()
    const operable = [...d.querySelectorAll('button, a[href], input, textarea, select, [role="switch"], [contenteditable="true"], [tabindex]:not([tabindex="-1"])')]
    const fields = [...d.querySelectorAll('[data-calendar-detail-field]')]
    return {
      details: all.length, create,
      fields: fields.map(fieldOf),
      inFields: operable.filter((el) => fieldOf(el)).map((el) => `${fieldOf(el)}:${label(el)}`),
      outside: operable.filter((el) => !fieldOf(el)).map(label),
      editing: fields.filter((f) => f.querySelector('[data-editing="true"], input, textarea')).map(fieldOf),
    }
  }, DETAIL_SEL)
  const first = await read()
  const name = first.details ? await axNameOf(`document.querySelector(${JSON.stringify(DETAIL_SEL)})`) : null
  const poked = []
  for (const key of poke ? first.fields : []) {
    const at = await page.evaluate(({ s, key }) => {
      const f = document.querySelector(`${s} [data-calendar-detail-field="${key}"]`)
      if (!f) return null
      f.scrollIntoView({ block: 'nearest' })
      // 點值那一格(標籤在左、值在右;點標籤只會把焦點交過去,問不出能不能改)
      const r = (f.querySelector('[data-field-slot="control"]') ?? f).getBoundingClientRect()
      return { x: r.left + 24, y: r.top + 12 }
    }, { s: DETAIL_SEL, key })
    if (!at) { poked.push(`${key}(點之前就不見了)`); continue }
    await page.mouse.click(at.x, at.y)
    await frames(3)
    poked.push(...(await read()).editing)
  }
  return { ...first, name, poked: [...new Set(poked)] }
}
/**
 * 把開著的浮層收到剩 keep 個:一次按一下 Esc、等那一層收完再按下一下 —— 收起動畫中的浮層還在 Radix 的層裡,連按的第二下會被它接走
 *(2026-11-25 實測:事件浮層收起時焦點回到長條,連按兩下只關得掉浮層、「新增事件」對話框留著)。回傳收乾淨了沒。
 */
async function closeLayers(keep = 0) {
  const count = () => page.locator('[role="dialog"]').count()
  for (let i = 0; i < 5 && (await count()) > keep; i++) {
    const before = await count()
    await page.keyboard.press('Escape')
    await page.waitForFunction((n) => document.querySelectorAll('[role="dialog"]').length < n, before, { timeout: 1500 }).catch(() => {})
  }
  return (await count()) <= keep
}
/** 只能看的詳情哪裡不對:RO3 每一欄只能看 / RO4 欄位外只剩「關閉」;空字串 = 對 */
const viewOnlyFieldsProblem = (d) => [
  !['start', 'end'].every((k) => d.fields.includes(k)) && `欄位只有 ${d.fields.join(' / ') || '0 欄'}`,
  d.fields.some((k) => k === 'title' || k === 'allDay') && `還列著 ${d.fields.filter((k) => k === 'title' || k === 'allDay').join(' / ')}`,
  d.inFields.length > 0 && `欄位裡可以操作的東西:${d.inFields.join('、')}`,
  d.poked.length > 0 && `點下去進了編輯:${d.poked.join('、')}`,
].filter(Boolean).join(';')
const viewOnlyActionsProblem = (d) => (d.outside.length === 1 && d.outside[0] === '關閉' ? '' : `標題列有 ${d.outside.join('、') || '0 顆按鈕'}`)

/** 詳情標籤欄量的語言;日期浮層的名字與確認鈕的字住 Calendar/_detail-languages.ts 與 lib/i18n(這裡只拿來找元素) */
const DETAIL_LANGS = {
  'zh-TW': { panel: '日期選擇', confirm: '確定' },
  'en-US': { panel: 'Choose date', confirm: 'OK' },
  'ja-JP': { panel: '日付を選択', confirm: 'OK' },
  'de-DE': { panel: 'Datum auswählen', confirm: 'OK' },
}
// 名稱特別長時,編輯框裡最寬的日期加時間右邊最多剩多少(上限照當下語言最寬的那一串字算,所以應該幾乎放滿)
// @value-source: governance/planning/2026-12-07-threshold-source-measurements.md 「右邊實量剩 3 / 3 / 0 / 0(中 / 英 / 日 / 德),再留 1 給取整數,最多剩 4px(位置是 AI 推導)」
const DETAIL_ROOM_MAX = 4
/**
 * 頁面端:打開的詳情每一列(內建與產品加的一樣)。值 = 控件那一格第一個看得見的東西:字的範圍、有底色或框的盒子(開關、標籤);
 * natural = 標籤不換行時要多寬(複製一份量,不動畫面);cut = 標籤被切的原因(沒有 = null)。以原始碼序列化傳入,不得引用外部變數。
 */
const DETAIL_ROWS = (sel) => {
  const d = document.querySelector(sel)
  const clear = (c) => !c || c === 'transparent' || /,\s*0\)$/.test(c) || /\/\s*0\)$/.test(c)
  const textRects = (root) => {
    const out = [], w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      if (!n.textContent.trim()) continue
      const r = document.createRange(); r.selectNodeContents(n)
      out.push(...[...r.getClientRects()].filter((b) => b.width > 1 && b.height > 1))
    }
    return out
  }
  const boxes = (root) => [...root.querySelectorAll('*')].filter((el) => {
    const cs = getComputedStyle(el), b = el.getBoundingClientRect()
    if (b.width <= 1 || b.height <= 1 || cs.visibility === 'hidden' || Number(cs.opacity) === 0) return false
    return !clear(cs.backgroundColor) || ['Left', 'Top'].some((k) => parseFloat(cs[`border${k}Width`]) > 0 && !clear(cs[`border${k}Color`]))
  }).map((el) => el.getBoundingClientRect())
  const firstLine = (rects) => { const top = Math.min(...rects.map((r) => r.top)), line = rects.find((r) => r.top === top); return line.top + line.height / 2 }
  const fields = [...(d?.querySelectorAll('[data-field-orientation]') ?? [])]
  const rows = fields.map((f) => {
    const label = f.querySelector('[data-field-slot="label"]'), control = f.querySelector('[data-field-slot="control"]')
    if (!label || !control) return { label: label?.textContent?.trim() ?? '', value: null }
    const lt = textRects(label), lb = label.getBoundingClientRect(), cb = control.getBoundingClientRect(), vb = boxes(control), vt = textRects(control), seen = [...vb, ...vt]
    if (!lt.length || !seen.length) return { label: label.textContent.trim(), value: null }
    const copy = label.cloneNode(true)
    copy.removeAttribute('id'); copy.style.cssText = 'position:absolute;visibility:hidden;width:max-content;max-width:none;white-space:nowrap'
    f.append(copy); const natural = copy.getBoundingClientRect().width; copy.remove()
    const gap = parseFloat(getComputedStyle(f).columnGap) || 0
    const column = cb.left - lb.left - gap
    let cut = null
    for (const el of [label, ...label.querySelectorAll('*')]) {
      const cs = getComputedStyle(el)
      if (cs.textOverflow === 'ellipsis' || (cs.webkitLineClamp && cs.webkitLineClamp !== 'none')) cut = '寫成放不下就截短'
      else if (cs.overflowX !== 'visible' && el.scrollWidth > el.clientWidth + 1) cut = '字被裁掉'
    }
    if (!cut && Math.max(...lt.map((r) => r.right)) > cb.left - gap + 0.5) cut = '字超出標籤欄'
    return { label: label.textContent.trim(), builtIn: f.hasAttribute('data-calendar-detail-field'), value: Math.min(...seen.map((r) => r.left)), labelMid: firstLine(lt), valueMid: firstLine(vt.length ? vt : vb), natural, column, cut, labelHeight: lb.height, lines: new Set(lt.map((r) => Math.round(r.top))).size }
  })
  return { rows }
}

// 每一個量測區塊 = 一個函式(selftest 重用同一份,只換突變)
// ── DT 詳情:只能看 / 交回的修改 / 事件被移走 / 四層 Esc / 巢狀關閉 / 程式還焦點不跳提示(P13 / P14 閘;detail 區塊尾端呼叫)──
// 每一段只在正式跑、或指名它的突變時跑(突變帶自己的旗標),其他突變不重跑這幾段。
// 開始 / 結束各是一個 DatePicker(2026-12-08 BL-353 前是 DatePicker.Range,面板名「日期區間選擇」)
const DATE_POPOVER = '[role="dialog"][aria-label="日期選擇"]'
const runs = (mutate, flag) => !mutate || Boolean(mutate[flag])
async function detailDeep(mutate, { waitSel, detailSel, listSel }) {
  const focusInfo = () => page.evaluate(() => {
    const a = document.activeElement
    return { body: a === document.body || a === null, id: a?.getAttribute('data-calendar-event-id') ?? null, day: a?.getAttribute('data-calendar-day') ?? null, more: a?.getAttribute('data-calendar-more') ?? null, field: a?.closest('[data-calendar-detail-field]')?.getAttribute('data-calendar-detail-field') ?? null }
  })
  // DT-readonly(P13):isEditable 回 false → 空的地點 / 說明 / 類別不列、全天不畫【ALLDAY-VIEW(定)】;每一欄、標題都不可點(沒有隱形編輯鈕),點值不進編輯
  if (runs(mutate, 'readonlyDom')) {
    const p = await open(STORY.detailViewOnly, { label: '詳情只能看', mutate })
    if (p && (await waitSel(detailSel, 'open'))) {
      if (mutate?.readonlyDom) await page.evaluate(mutate.readonlyDom)
      await frames(3)
      const before = await page.evaluate((s) => {
        const d = document.querySelector(s)
        const fields = [...d.querySelectorAll('[data-calendar-detail-field]')].map((f) => f.getAttribute('data-calendar-detail-field'))
        const focusables = [...d.querySelectorAll('[data-calendar-detail-field] :is(button, input, textarea, [role="switch"], [tabindex]:not([tabindex="-1"]))')].length
        const titleButtons = d.querySelector('[data-slot="surface-header"] h2')?.closest('[data-editable]') ? 1 : 0
        return { fields, focusables, titleButtons }
      }, detailSel)
      await page.click(`${detailSel} [data-calendar-detail-field="start"]`).catch(() => {})
      await frames(4)
      const editing = await page.evaluate((s) => Boolean(document.querySelector(`${s} [data-calendar-detail-field] [data-editing="true"], ${s} [data-calendar-detail-field] input`)), detailSel)
      check('DT-readonly', before.fields.join(',') === 'start,end' && before.focusables === 0 && before.titleButtons === 0 && !editing,
        `只能看:欄位 ${before.fields.join(' / ')}(規格:空的地點 / 說明 / 類別不列、全天不畫 → 只剩開始、結束)、欄位裡可聚焦的元素 ${before.focusables} 個(規格 0)、標題可編輯 ${before.titleButtons ? '是' : '否'}、點時間欄${editing ? '進了編輯' : '沒進編輯'}`)
    } else instrumentFails.push({ cell: 'DT-readonly', detail: 'play 打開的詳情等不到(story 改了?)' })
  }
  // DT-allday【ALLDAY-VIEW(定),calendar.spec.md「事件詳情浮層」內文欄位「全天」列】:展示「團隊行事曆:共享進來的事件只能看」——
  // 只能看的那一筆(業務部共享的全天事件「經銷商年度大會」)詳情沒有「全天」欄;能編輯的那一筆(自己團隊的「設計審查」)「全天」欄是能切換的開關
  //(role=switch、沒停用)。同一則範例、同一個詳情元件,兩筆的差別只在 isEditable。時間欄的字只印不判(這條的前提:全天只寫日期、有時段寫到幾點)。
  // 對照組:alldayView 在只能看的詳情裡塞回一個全天欄 / alldayEdit 把能編輯詳情裡的開關改成不是開關 → 這一格紅
  if (runs(mutate, 'alldayView') || runs(mutate, 'alldayEdit')) {
    const p = await open(STORY.shared, { label: '共享進來的事件只能看(全天欄)', mutate })
    const readOf = async (id, inject) => {
      await page.click(`[data-calendar-tile][data-calendar-event-id="${id}"]`).catch(() => {})
      if (!(await waitSel(detailSel, 'open'))) return null
      if (inject) await page.evaluate(inject)
      await frames(3)
      const r = await page.evaluate((s) => {
        const d = document.querySelector(s)
        const all = d?.querySelector('[data-calendar-detail-field="allDay"]')
        const sw = all?.querySelector('[role="switch"]')
        return {
          fields: [...(d?.querySelectorAll('[data-calendar-detail-field]') ?? [])].map((f) => f.getAttribute('data-calendar-detail-field')),
          allDay: Boolean(all), switchOn: Boolean(sw && !sw.disabled && sw.getAttribute('aria-disabled') !== 'true'),
          time: d?.querySelector('[data-calendar-detail-field="start"]')?.textContent?.trim() ?? '',
        }
      }, detailSel)
      await page.keyboard.press('Escape')
      await waitSel(detailSel, 'closed')
      await frames(2)
      return r
    }
    if (p) {
      const view = await readOf('sales2', mutate?.alldayView)
      const edit = await readOf('own1', mutate?.alldayEdit)
      if (!view || !edit) instrumentFails.push({ cell: 'DT-allday', detail: `詳情等不到(只能看那一筆${view ? '開了' : '沒開'}、能編輯那一筆${edit ? '開了' : '沒開'})` })
      else check('DT-allday', !view.allDay && edit.allDay && edit.switchOn,
        `只能看(業務部共享「經銷商年度大會」):欄位 ${view.fields.join(' / ')}、${view.allDay ? '有' : '沒有'}全天欄(規格:不畫),時間欄「${view.time}」;`
        + `能編輯(「設計審查」):${edit.allDay ? '有' : '沒有'}全天欄、${edit.switchOn ? '是能切換的開關' : '不是能切換的開關'}(規格:開關,直接切換),時間欄「${edit.time}」`)
    }
  }
  // DT-split(2026-12-08 BL-353;calendar.spec.md「事件詳情浮層」內文欄位「開始 / 結束」、user「popover內我覺得好像可以把起訖拆開」):
  // 設計規格「狀態行為:事件詳情開著」三筆 —— 有時段(設計審查 7/7 10:00–11:00)、全天跨日(Alex 休假 7/20–7/22,結束日含)、有時段過夜(夜間部署 7/9 22:00 – 7/10 01:00):
  // 「開始」「結束」各自一個 Field(各自的標籤「開始」「結束」、兩個不同的元素)、開始在上(開始底 ≤ 結束頂)、左緣對齊;字 = 那一端
  //(開始只有開始那一天、結束只有結束那一天;全天不寫時刻)。對照組 splitCss:結束排到開始上面 → 紅;splitDom:結束那一欄的字換成整段區間(= 一欄兩端)→ 紅。
  if (runs(mutate, 'splitCss') || runs(mutate, 'splitDom')) {
    const p = await open(STORY.detailOpen, { label: '事件詳情開著(起訖兩列)', mutate, scenarioCss: mutate?.splitCss ?? null })
    if (p && (await waitSel(detailSel, 'open'))) {
      await page.keyboard.press('Escape'); await waitSel(detailSel, 'closed'); await frames(2)
      const CASES = [
        ['d1', '有時段', { start: ['2026/07/07', '10:00'], end: ['2026/07/07', '11:00'], noStart: ['11:00'], noEnd: ['10:00'] }],
        ['d2', '全天跨日', { start: ['2026/07/20'], end: ['2026/07/22'], noStart: ['2026/07/22', ':'], noEnd: ['2026/07/20', '2026/07/23', ':'] }],
        ['d4', '有時段過夜', { start: ['2026/07/09', '10:00'], end: ['2026/07/10', '1:00'], noStart: ['2026/07/10'], noEnd: ['2026/07/09'] }],
      ]
      const rows = []
      for (const [id, kind, want] of CASES) {
        await page.click(`[data-calendar-tile][data-calendar-event-id="${id}"]`).catch(() => {})
        if (!(await waitSel(detailSel, 'open'))) { rows.push({ id, kind, lost: true }); continue }
        if (mutate?.splitDom) await page.evaluate(mutate.splitDom)
        await frames(3)
        const r = await page.evaluate((s) => {
          const d = document.querySelector(s)
          const read = (w) => {
            const f = d?.querySelector(`[data-calendar-detail-field="${w}"]`)
            if (!f) return null
            const label = f.querySelector('label')
            const box = f.getBoundingClientRect()
            return { el: f, label: label?.textContent?.trim() ?? '', text: (f.textContent ?? '').replace(label?.textContent ?? '', '').replace(/[\s\u00a0\u2009\u202f]+/gu, ' ').trim(), top: box.top, bottom: box.bottom, left: box.left }
          }
          const a = read('start'), b = read('end')
          return a && b ? { two: a.el !== b.el && !a.el.contains(b.el) && !b.el.contains(a.el), start: { ...a, el: undefined }, end: { ...b, el: undefined } } : { missing: [a ? null : 'start', b ? null : 'end'].filter(Boolean) }
        }, detailSel)
        rows.push({ id, kind, want, ...r })
        await page.keyboard.press('Escape'); await waitSel(detailSel, 'closed'); await frames(2)
      }
      const lost = rows.filter((r) => r.lost || r.missing)
      if (lost.length) instrumentFails.push({ cell: 'DT-split', detail: `量不到:${lost.map((r) => `${r.kind}${r.lost ? '詳情沒開' : `少了 ${r.missing.join(' / ')} 欄`}`).join('、')}` })
      else {
        const bad = rows.filter((r) => !(r.two && r.start.label === '開始' && r.end.label === '結束' && r.start.bottom <= r.end.top + 0.5 && Math.abs(r.start.left - r.end.left) < 0.5
          && r.want.start.every((t) => r.start.text.includes(t)) && r.want.end.every((t) => r.end.text.includes(t))
          && r.want.noStart.every((t) => !r.start.text.includes(t)) && r.want.noEnd.every((t) => !r.end.text.includes(t))))
        check('DT-split', bad.length === 0, rows.map((r) => `${r.kind}:開始「${r.start.text}」(標籤「${r.start.label}」)/ 結束「${r.end.text}」(標籤「${r.end.label}」)、${r.two ? '兩個 Field' : '同一個 Field'}、開始底 ${fmtPx(r.start.bottom)} / 結束頂 ${fmtPx(r.end.top)}、左緣 ${fmtPx(r.start.left)} / ${fmtPx(r.end.left)}`).join(';')
          + `(規格:各自一個 Field、開始在上、左緣對齊、字 = 那一端)${bad.length ? ` —— 不符:${bad.map((r) => r.kind).join('、')}` : ''}`)
      }
    } else instrumentFails.push({ cell: 'DT-split', detail: 'play 打開的詳情等不到' })
  }
  // DT-end-error(2026-12-08 BL-353 規格核對 M7;calendar.spec.md「事件詳情浮層」內文欄位「結束」、inline-edit.spec.md「驗證」、form-validation.spec.md「驗證分層」):
  // 「設計審查」(7/7 10:00–11:00)的結束欄進編輯、在日曆的時間欄選 9 點(早於開始 10:00)按「確定」→ 不提交、留在編輯中;
  // 結束欄的觸發欄位 aria-invalid、欄下錯誤說明「結束不能早於開始」看得見(高 > 0)、id = 觸發欄位的 aria-errormessage;再按 Esc = 取消 → 結束仍是 11:00、錯誤說明收回。
  // 對照組 endErrorCss:把錯誤說明藏起來(= 只靠紅框、沒有文字)→ 紅。
  if (runs(mutate, 'endErrorCss')) {
    const p = await open(STORY.detailOpen, { label: '事件詳情開著(結束早於開始)', mutate })
    if (p && (await waitSel(detailSel, 'open'))) {
      const field = `${detailSel} [data-calendar-detail-field="end"]`
      await page.click(`${field} button`).catch(() => {})
      const dateOpen = await waitSel(DATE_POPOVER, 'open')
      const hour = dateOpen ? page.locator(`${DATE_POPOVER} [role="listbox"][aria-label="時"] [role="option"]`, { hasText: /^09$/u }) : null
      if (!dateOpen || !hour || (await hour.count()) !== 1) instrumentFails.push({ cell: 'DT-end-error', detail: `結束欄${dateOpen ? '的時間欄找不到「09」' : '進編輯後日期浮層沒開'} —— 量不到` })
      else {
        await hour.click()
        await page.locator(DATE_POPOVER).getByRole('button', { name: '確定' }).click()
        await waitSel(DATE_POPOVER, 'closed'); await frames(4)
        const m = await page.evaluate((f) => {
          const trigger = document.querySelector(`${f} [aria-haspopup="dialog"]`)
          const err = document.querySelector(`${f} [data-field-slot="error"]`)
          const box = err?.getBoundingClientRect()
          return { editing: Boolean(trigger), invalid: trigger?.getAttribute('aria-invalid') ?? null, text: (trigger?.textContent ?? '').trim(), err: (err?.textContent ?? '').trim(), errH: box?.height ?? 0, linked: Boolean(err && trigger && trigger.getAttribute('aria-errormessage') === err.id) }
        }, field)
        await page.keyboard.press('Escape'); await frames(6)
        const after = await page.evaluate((f) => ({ editing: Boolean(document.querySelector(`${f} [aria-haspopup="dialog"]`)), text: (document.querySelector(f)?.textContent ?? '').trim(), err: Boolean(document.querySelector(`${f} [data-field-slot="error"]`)) }), field)
        check('DT-end-error', m.editing && m.invalid === 'true' && m.text.includes('9:00') && m.err === '結束不能早於開始' && m.errH > 0 && m.linked && !after.editing && after.text.includes('11:00') && !after.err,
          `選了 9:00(早於開始 10:00)按「確定」:${m.editing ? '仍在編輯' : '離開了編輯'}、欄位「${m.text}」aria-invalid=${m.invalid}、錯誤說明「${m.err}」高 ${fmtPx(m.errH)}、${m.linked ? '' : '沒有'}接上 aria-errormessage;`
          + `Esc 後${after.editing ? '仍在編輯' : '回到檢視'}、結束欄「${after.text}」、錯誤說明${after.err ? '還在' : '收回'}(規格:留在編輯中、標錯 + 一句說明;Esc 回到 11:00)`)
      }
    } else instrumentFails.push({ cell: 'DT-end-error', detail: 'play 打開的詳情等不到' })
  }
  // DT-fields(2026-12-08 BL-353;calendar.spec.md「事件詳情浮層」挑欄位、user「詳情的部分照你建議選a讓產品挑要顯示哪些」):展示「任務用內建詳情」——
  // 任務(交付結帳頁設計稿,fields 回 ['title', 'description'])只列標題與說明兩個內建欄位,產品的截止日 / 負責人 / 狀態三欄在同一個 FieldGroup(與內建欄位同一個父元素)、排在內建欄位後面;
  // 會議(設計審查,fields 回 undefined)照舊全部 —— 標題 / 開始 / 結束 / 全天 / 地點 / 說明(這一則沒傳 categories → 沒有類別)。
  // 對照組 fieldsDom:在任務詳情裡塞回一個沒挑的內建欄位(地點)→ 紅;fieldsOutside:把產品的欄位搬到 FieldGroup 外面 → 紅。
  if (runs(mutate, 'fieldsDom') || runs(mutate, 'fieldsOutside')) {
    const p = await open(STORY.taskDetail, { label: '任務用內建詳情(挑欄位)', mutate })
    const readOf = async (id, inject) => {
      await page.click(`[data-calendar-tile][data-calendar-event-id="${id}"]`).catch(() => {})
      if (!(await waitSel(detailSel, 'open'))) return null
      if (inject) await page.evaluate(inject)
      await frames(3)
      const r = await page.evaluate((s) => {
        const d = document.querySelector(s)
        const builtIn = [...(d?.querySelectorAll('[data-calendar-detail-field]') ?? [])]
        const group = builtIn[0]?.parentElement ?? null
        const labels = [...(d?.querySelectorAll('label') ?? [])].map((l) => l.textContent?.trim() ?? '')
        const extras = ['截止日', '負責人', '狀態'].map((name) => {
          const l = [...(d?.querySelectorAll('label') ?? [])].find((x) => x.textContent?.trim() === name)
          // 同一個 FieldGroup = 與內建欄位同一個父元素底下;排在最後一個內建欄位之後
          const own = l ? [...(group?.children ?? [])].find((c) => c.contains(l)) : null
          const after = own && builtIn.length ? Boolean(builtIn[builtIn.length - 1].compareDocumentPosition(own) & Node.DOCUMENT_POSITION_FOLLOWING) : false
          return { name, found: Boolean(l), inGroup: Boolean(own), after }
        })
        return { fields: builtIn.map((f) => f.getAttribute('data-calendar-detail-field')), labels, extras }
      }, detailSel)
      await page.keyboard.press('Escape'); await waitSel(detailSel, 'closed'); await frames(2)
      return r
    }
    if (p) {
      const task = await readOf('mx1', mutate?.fieldsDom ?? mutate?.fieldsOutside)
      const meeting = await readOf('mx2', null)
      if (!task || !meeting) instrumentFails.push({ cell: 'DT-fields', detail: `詳情等不到(任務${task ? '開了' : '沒開'}、會議${meeting ? '開了' : '沒開'})` })
      else if (task.extras.some((e) => !e.found)) instrumentFails.push({ cell: 'DT-fields', detail: `任務詳情裡找不到產品的欄位:${task.extras.filter((e) => !e.found).map((e) => e.name).join('、')}(story 改了?)` })
      else check('DT-fields', task.fields.join(',') === 'title,description' && task.extras.every((e) => e.inGroup && e.after)
          && meeting.fields.join(',') === 'title,start,end,allDay,location,description,category',
        `任務:內建欄位 ${task.fields.join(' / ')}(規格:title / description)、產品的欄位 ${task.extras.map((e) => `${e.name}${e.inGroup ? (e.after ? '在同一組、排在後面' : '在同一組但排在前面') : '不在同一組'}`).join('、')};`
        + `會議:內建欄位 ${meeting.fields.join(' / ')}(規格:不傳 = 全部 → title / start / end / allDay / location / description / category)`)
    }
  }
  // DT-clear(2026-12-22 COLOR-CLEAR(定),user「第一題照你建議」= 可以清空、回到「選擇類別…」;calendar.spec.md「事件詳情浮層」類別列):
  // 團隊行事曆「Alex 休假」(黃、沒有來源)→ 開詳情、點「類別」、按「清除選擇」→ 欄位字、焦點、月格長條底色。底色比 --color-blue-1(CAT_EVENT blue)的實際顏色。
  // 對照組 clearNoButton:沒有清除鈕(2026-12-22 前)→ 紅;clearKeepColor:清空後長條還是原色(只清 categoryId、沒清 color)→ 紅。
  if (runs(mutate, 'clearNoButton') || runs(mutate, 'clearKeepColor')) {
    const p = await open(STORY.team, { label: '團隊行事曆(清空類別)', mutate })
    const field = `${detailSel} [data-calendar-detail-field="category"]`
    const tile = '[data-calendar-tile][data-calendar-event-id="7"]'
    const fillOf = () => page.evaluate((s) => {
      const probe = document.createElement('div'); probe.style.cssText = 'position:absolute;background:var(--color-blue-1)'; document.body.appendChild(probe)
      const blue = getComputedStyle(probe).backgroundColor; probe.remove()
      const fills = [...document.querySelectorAll(`${s}, ${s} *`)].map((e) => getComputedStyle(e).backgroundColor).filter((c) => c !== 'rgba(0, 0, 0, 0)')
      return { blue, fills: [...new Set(fills)] }
    }, tile)
    if (p) {
      const before = await fillOf()
      await page.click(tile).catch(() => {})
      const opened = await waitSel(detailSel, 'open')
      await page.click(`${field} button`).catch(() => {}); await frames(8)
      if (!opened || !(await page.evaluate((f) => Boolean(document.querySelector(`${f} [role="combobox"]`)), field))) instrumentFails.push({ cell: 'DT-clear', detail: '「類別」沒進編輯(story 改了?)' })
      else if (before.fills.includes(before.blue)) instrumentFails.push({ cell: 'DT-clear', detail: `前提不成立:清空前的長條已經是藍底(${before.fills.join(' / ')})` })
      else {
        if (mutate?.clearNoButton) await page.evaluate((f) => document.querySelectorAll(`${f} button[aria-label^="清除"]`).forEach((b) => b.remove()), field)
        const hasClear = await page.evaluate((f) => Boolean(document.querySelector(`${f} button[aria-label^="清除"]`)), field)
        if (hasClear) await page.click(`${field} button[aria-label^="清除"]`)
        await frames(10)
        const text = await page.evaluate((f) => (document.querySelector(f)?.textContent ?? '').trim(), field)
        const focus = (await focusInfo()).field
        await page.keyboard.press('Escape'); await waitSel(detailSel, 'closed'); await frames(3)
        if (mutate?.clearKeepColor) await page.addStyleTag({ content: `${tile}, ${tile} * { background-color: ${before.fills[0]} !important; }` })
        const after = await fillOf()
        check('DT-clear', hasClear && text.includes('選擇類別…') && !text.includes('休假') && focus === 'category' && after.fills.includes(after.blue),
          `編輯「類別」${hasClear ? '有' : '沒有'}清除鈕;按了之後欄位「${text}」、焦點在 ${focus ?? '別處'};月格長條 ${before.fills.join(' / ')} → ${after.fills.join(' / ')}(規格:回到「選擇類別…」、焦點留在這一欄、長條變藍 ${after.blue})`)
      }
    }
  }
  // DT-tip / DT-commit-call / DT-move / DT-fallback:test-only「詳情交回的修改」(標題長到被截斷;onEventChange 每呼叫一次記一筆在 output[data-calendar-change-log])
  const tileSel = '[data-calendar-tile][data-calendar-event-id="mv1"]'
  const logOf = () => page.evaluate(() => JSON.parse(document.querySelector('[data-calendar-change-log]')?.getAttribute('data-calendar-change-log') ?? 'null'))
  if (runs(mutate, 'tipFocusVisible') || runs(mutate, 'tipDelaySkip')) {
    // DT-tip:用滑鼠點開詳情、點 × 關掉 → 焦點由程式還給被截斷的那一段(不是 :focus-visible)→ 截斷提示不開(tooltip.spec.md「A11y 預設」)。
    // 對照組(tipFocusVisible):關掉後先按一下 Shift(最近一次輸入 = 鍵盤)再把焦點重新交給同一段 → 這次是 :focus-visible → 提示照開 → 這一格紅
    //(證明這一格看得到提示,差別只在焦點是不是 :focus-visible)
    // DT-tip-delay(2026-11-26):被擋下的那一下不得動到全站的開啟延遲 —— 接著滑過工具列「下個月」,提示仍要等初始延遲
    //(tooltip.spec.md「時間參數」;值讀 tokens/motion/motion.ts MOTION_DELAY_PLAIN_MS)。從移動指標之前起算,延遲照開時必 ≥ 該值。
    // 修前(在 Tooltip 根的 onOpenChange 擋)Radix 已先呼叫 Provider 的 onOpen、又沒有 onClose 還原 → 8ms 就開(正常 525ms)。
    // 對照組(tipDelaySkip):滑過「下個月」之前先讓「上個月」的提示打開再移過去(Radix 掃描窗口內 = 正當的立即開)→ 這一格紅,證明量得到「立即開」
    const p = await open(STORY.detailChangeLog, { label: '詳情交回的修改(提示)', mutate })
    if (p) {
      const truncated = await page.evaluate((t) => { const s = document.querySelector(`${t} .truncate`); return s ? s.scrollWidth > s.clientWidth : false }, tileSel)
      await page.click(tileSel)
      const opened = await waitSel(detailSel, 'open')
      if (!opened || !truncated) instrumentFails.push({ cell: 'DT-tip', detail: `詳情${opened ? '' : '沒'}打開、事件方塊${truncated ? '' : '沒有'}被截斷 —— 量不到` })
      else {
        await page.click(`${detailSel} [data-dismiss]`)
        await waitSel(detailSel, 'closed')
        if (mutate?.tipFocusVisible) {
          await page.keyboard.press('Shift')
          await page.evaluate((t) => { const el = document.querySelector(t); el?.blur(); el?.focus() }, tileSel)
        }
        await untilSettled(page) // 提示的開啟延遲 500(MOTION_DELAY_PLAIN_MS)之後
        const f = await focusInfo()
        const tip = await page.evaluate(() => Boolean(document.querySelector('[data-radix-popper-content-wrapper] [role="tooltip"], [role="tooltip"]')))
        check('DT-tip', f.id === 'mv1' && !tip, `關詳情後焦點${f.id === 'mv1' ? '回到被截斷的那一段' : '不在那一段'}、截斷提示${tip ? '開了' : '沒開'}(規格:程式還回來的焦點不開提示)`)
        if (!tip) {
          const center = async (name) => { const b = await page.getByRole('button', { name, exact: true }).first().boundingBox(); return b ? { x: b.x + b.width / 2, y: b.y + b.height / 2 } : null }
          const next = await center('下個月'), prev = await center('上個月')
          const tipOpen = () => page.waitForFunction(() => Boolean(document.querySelector('[role="tooltip"]')), null, { timeout: 5000, polling: 'raf' }).then(() => true, () => false)
          if (!next || !prev) instrumentFails.push({ cell: 'DT-tip-delay', detail: '工具列「上個月 / 下個月」找不到 —— 量不到開啟延遲' })
          else {
            if (mutate?.tipDelaySkip) { await page.mouse.move(prev.x, prev.y, { steps: 2 }); await tipOpen() }
            const t0 = Date.now()
            await page.mouse.move(next.x, next.y, { steps: 2 })
            const opened = await tipOpen()
            const ms = Date.now() - t0
            if (!opened) instrumentFails.push({ cell: 'DT-tip-delay', detail: '滑過「下個月」5 秒內提示沒開 —— 量不到開啟延遲' })
            else check('DT-tip-delay', ms >= TOOLTIP_DELAY_MS, `擋下程式還回來的焦點之後,滑過「下個月」${ms}ms 開提示(規格:初始延遲 ${TOOLTIP_DELAY_MS}ms,從移動指標前起算必 ≥ 它)`)
          }
        }
      }
    }
  }
  if (runs(mutate, 'commitExtra')) {
    // DT-commit-call:提交標題 → onEventChange 只被呼叫一次、patch 只帶 { title }。對照組(commitExtra)再改一次地點 → 兩次 → 紅
    const p = await open(STORY.detailChangeLog, { label: '詳情交回的修改(提交)', mutate })
    if (p) {
      await page.click(tileSel)
      await waitSel(detailSel, 'open')
      const renamed = '設計審查 第三輪'
      // 改名字 = 內文第一欄「標題」(標題列是 PopoverTitle,不能點進編輯;calendar.spec.md「標題列」【DT-TITLE(定)】)
      await page.click(`${detailSel} [data-calendar-detail-field="title"] button`).catch(() => {})
      const input = await page.waitForSelector(`${detailSel} [data-calendar-detail-field="title"] input`, { timeout: 5000 }).catch(() => null)
      if (!input) instrumentFails.push({ cell: 'DT-commit-call', detail: '標題沒進編輯' })
      else {
        await input.fill(renamed)
        await page.keyboard.press('Enter')
        await frames(4)
        if (mutate?.commitExtra) {
          await page.click(`${detailSel} [data-calendar-detail-field="location"] button`).catch(() => {})
          const loc = await page.waitForSelector(`${detailSel} [data-calendar-detail-field="location"] input`, { timeout: 5000 }).catch(() => null)
          if (loc) { await loc.fill('台北辦公室 5F'); await page.keyboard.press('Enter'); await frames(4) }
        }
        const log = await logOf()
        const ok = Array.isArray(log) && log.length === 1 && log[0].id === 'mv1' && JSON.stringify(log[0].patch) === JSON.stringify({ title: renamed })
        check('DT-commit-call', ok, `onEventChange 呼叫 ${log?.length ?? '?'} 次、內容 ${JSON.stringify(log)}(規格:1 次、{"title":"${renamed}"})`)
      }
      await page.keyboard.press('Escape'); await waitSel(detailSel, 'closed')
    }
  }
  if (runs(mutate, 'moveFocusNoop') || runs(mutate, 'fallbackStrip')) {
    // DT-move:產品把事件移到別天(標題列「延後一週」)→ 詳情跟到新位置(換新錨點:頂端對齊新那一段、新那一段帶 data-detail-open、舊那一段已卸載),
    // Esc 後焦點落在新位置的方塊。對照組(moveFocusNoop)新那一段拿不到焦點 → 焦點掉到 body → 紅。
    // DT-fallback:移到畫面外(「延到下個月」)→ 詳情留在原位(不跑到 0,0);Esc 後焦點回原來那一天的日期停靠點。
    // 對照組(fallbackStrip)拿掉日期停靠點的 data-calendar-day(= 找不到後備)→ 焦點掉到 body → 紅
    const p = await open(STORY.detailChangeLog, { label: '詳情交回的修改(移走)', mutate })
    if (p) {
      await page.click(tileSel)
      await waitSel(detailSel, 'open')
      await page.evaluate((t) => { window.__calOldTile = document.querySelector(t) }, tileSel)
      await page.getByRole('button', { name: '延後一週' }).click()
      await frames(6)
      const mv = await page.evaluate(({ t, d }) => {
        const tile = document.querySelector(t), detail = document.querySelector(d)
        if (!tile || !detail) return null
        const tr = tile.getBoundingClientRect(), dr = detail.getBoundingClientRect()
        return { covers: tile.getAttribute('data-calendar-covers'), oldGone: !window.__calOldTile?.isConnected, open: tile.hasAttribute('data-detail-open'), top: dr.top, bottom: dr.bottom, vh: window.innerHeight, tileTop: tr.top, gap: Math.min(Math.abs(dr.left - tr.right), Math.abs(tr.left - dr.right)) }
      }, { t: tileSel, d: detailSel })
      if (mutate?.moveFocusNoop) await page.evaluate((t) => { const el = document.querySelector(t); if (el) Object.defineProperty(el, 'focus', { value() {}, configurable: true }) }, tileSel)
      await page.keyboard.press('Escape')
      await waitSel(detailSel, 'closed'); await frames(4)
      const f1 = await focusInfo()
      // 上緣對齊新那一段;下方放不下時由 Popover 的碰撞往上推、底貼視窗留 8(同 DT-side 的 sideTopOk —— 2026-12-08 BL-353 起訖拆兩列後詳情多一列高,
      // 7/14 那一週在 900 高的視窗裡會被推上去,那是碰撞規則,不是跟錯位置)
      const moveTopOk = Boolean(mv) && (near(mv.top, mv.tileTop, 1) || (mv.top < mv.tileTop && near(mv.bottom, mv.vh - DETAIL_SIDE.edge, 1)))
      check('DT-move', Boolean(mv) && mv.covers === '2026-07-14' && mv.oldGone && mv.open && moveTopOk && near(mv.gap, 8, 1) && f1.id === 'mv1',
        mv ? `延後一週:新那一段 ${mv.covers}(規格 2026-07-14)、舊那一段${mv.oldGone ? '已卸載' : '還在'}、新那一段${mv.open ? '' : '沒有'}帶 data-detail-open、詳情上緣 ${fmtPx(mv.top)} / 新那一段上緣 ${fmtPx(mv.tileTop)}(下方放不下時:詳情底 ${fmtPx(mv.bottom)} / 視窗底 − ${DETAIL_SIDE.edge} = ${fmtPx(mv.vh - DETAIL_SIDE.edge)})、側邊間距 ${fmtPx(mv.gap)}(規格 8);Esc 後焦點${f1.id === 'mv1' ? '在新位置的方塊' : f1.body ? '掉到 body' : '在別處'}` : '找不到新位置的方塊或詳情')
      if (!mutate?.moveFocusNoop) {
        await page.click(tileSel)
        await waitSel(detailSel, 'open')
        await page.getByRole('button', { name: '延到下個月' }).click()
        await frames(6)
        const fb = await page.evaluate(({ t, d }) => ({ tileGone: !document.querySelector(t), open: document.querySelector(d)?.getAttribute('data-state') === 'open', top: document.querySelector(d)?.getBoundingClientRect().top ?? NaN }), { t: tileSel, d: detailSel })
        if (mutate?.fallbackStrip) await page.evaluate(() => document.querySelectorAll('[data-calendar-day]').forEach((el) => el.removeAttribute('data-calendar-day')))
        await page.keyboard.press('Escape')
        await waitSel(detailSel, 'closed'); await frames(4)
        const f2 = await focusInfo()
        check('DT-fallback', fb.tileGone && fb.open && fb.top > 20 && f2.day === '2026-07-14',
          `延到下個月:月格${fb.tileGone ? '已沒有這一筆' : '還有這一筆'}、詳情${fb.open ? '留著' : '關了'}、上緣 ${fmtPx(fb.top)}(不得跑到視窗頂);Esc 後焦點 ${f2.day ?? (f2.body ? 'body' : '別處')}(規格:原來那一天 2026-07-14 的停靠點)`)
      }
    }
  }
  if (runs(mutate, 'escDoubleAt') || mutate?.escSlowClose || mutate?.escTipWords) {
    // DT-esc4(P14 四層 Esc,真 Calendar):清單 → 詳情 → 時間欄編輯中 → 時間欄自己的日期浮層。每按一下 Esc 只關最內層:
    // L1 日期浮層關、時間欄仍在編輯;L2 取消編輯、焦點回時間欄;L3 詳情關、焦點回清單那一列;L4 清單關、焦點回「+N」。
    // 對照組(escDoubleAt = k):第 k 層一次按兩下(= 一下 Esc 關了兩層)→ 第 k 層那一格紅
    // 兩趟(2026-12-08 BL-353 起訖拆兩列後):預設寫法在任何機器都放得下(見下方 DT-esc4-tip 註解)→ 每一下之前「沒有提示這一層」;
    // 第二趟套情境 ESC4_TRUNCATE_CSS(字距撐開開始欄 = 消費端交長的 eventDateFormat;正式跑與 selftest 一樣套)→ 第 2 下之前截斷提示是最內層,只關它。
    // 拆兩列前這條路只在 Linux CI 自然走到(字寬較寬、半欄 83 放不下);拆開後沒有機器自然走到,所以改由情境造出,每台機器都驗。
    // 字距照詳情寬校準:2026-12-09 詳情寬 288 → 360(DT-WIDTH-360(定))後 8px 撐不出截斷(本機實量 INSTRUMENT-FAIL「沒有被截斷」),改 12px
    const ESC4_TRUNCATE_CSS = '[data-calendar-event-detail] [data-calendar-detail-field="start"] [aria-haspopup="dialog"] span { letter-spacing: 12px !important; }'
    // 慢機器對照組(escSlowClose)只跑第一趟:它證的是「等元素本身」的判法,與截斷提示那一層無關
    for (const truncate of (mutate?.escSlowClose ? [false] : [false, true])) {
      const p = await open(STORY.detailFromList, { label: `從清單開詳情(四層 Esc${truncate ? ',開始欄被截斷' : ''})`, mutate, scenarioCss: truncate ? ESC4_TRUNCATE_CSS : null })
      if (p && (await waitSel(detailSel, 'open'))) {
        const field = `${detailSel} [data-calendar-detail-field="start"]`
        // 點時間欄一下 = 進編輯 + 日期浮層開好、焦點在浮層裡(2026-11-27 起 DatePicker.Range defaultOpen;inline-edit.spec.md「A11y 預設」Focus 管理)。
        // 不再點起訖鈕:浮層已開時點它 = 點在浮層外,Radix 先關再開,後面每一下 Esc 都差一拍(PR #176 CI 紅的根因)
        await page.click(`${field} button`).catch(() => {})
        const dateOpen = await waitSel(DATE_POPOVER, 'open')
        if (!dateOpen) instrumentFails.push({ cell: 'DT-esc4', detail: '點時間欄進編輯後日期浮層沒開(應點一下就開)—— 量不到四層' })
        else {
          const state = () => page.evaluate(({ dp, d, l, f }) => ({
            date: Boolean(document.querySelector(dp)), detail: Boolean(document.querySelector(d)), list: Boolean(document.querySelector(l)),
            editing: Boolean(document.querySelector(`${f} [aria-haspopup="dialog"]`)),
          }), { dp: DATE_POPOVER, d: detailSel, l: listSel, f: field })
          // 截斷提示那一層(2026-11-26,CI Linux 紅的根因):第一下 Esc 關日期浮層後,焦點由鍵盤還回時間欄的起訖鈕(:focus-visible);
          // 起訖鈕的字被截斷時(字寬依機器字型:Linux CI 截斷、mac 不截斷),截斷提示依 tooltip.spec.md「A11y 預設」照開 —— 它這時就是最內層,
          // 下一下 Esc 只關它(WCAG 1.4.13 可關閉;keyboard-model-canonical「Esc 一次只關最內層」)。所以每一下之前先看:焦點所在的鈕字被截斷
          // 且是可見焦點 → 等它的提示打開(等元素本身,不賭時間)→ 按一下 Esc,驗「只關了提示、其他層原樣、焦點不動」(DT-esc4-tip)。
          // 該開卻沒開、或不該開卻開著,都紅。對照組(escDoubleAt = 'tip',在第二趟「開始欄被截斷」上):關提示那一下按兩下 → 連編輯一起取消 → DT-esc4-tip 紅。
          // 2026-12-08 BL-353 起訖拆兩列後:預設寫法在 Linux 也放得下(CI 實量要 155;一欄分到 214;mac 字距要撐到 5px 才截斷),
          // 截斷只剩消費端交長的 eventDateFormat 才會出現 → 第一趟走「沒有提示這一層」;第二趟用 8px 字距造截斷(mac 字寬 ≈ 272 > 214,Linux 更寬),
          // 情境沒造出「截斷 + 可見焦點」= 儀器失效(正式跑與 selftest 都算),不會靜默改走「沒有提示這一層」。
          // 「提示開了沒」= 有一份提示寫的就是被截斷那一段的全文。不看 aria-describedby:提示就是下拉欄位的值時不掛(讀屏已經念過值,
          // tooltip.spec.md「A11y 預設」,BL-1353),看它會把開著的提示讀成沒開(2026-12-26 CI 紅的根因)。
          // 截斷 = 焦點所在元素(含子孫)有 text-overflow: ellipsis 且內容比框寬(TruncatedText / 起訖鈕的 .truncate,與 useTruncated 同一個判準)
          const FOCUSED_TIP = () => {
            const a = document.activeElement, flat = (el) => el.textContent.replace(/\s+/g, ' ').trim()
            const cut = a ? [a, ...a.querySelectorAll('*')].find((el) => getComputedStyle(el).textOverflow === 'ellipsis' && el.scrollWidth > el.clientWidth) : undefined
            const tips = [...document.querySelectorAll('[role="tooltip"]')]
            return { truncated: Boolean(cut), fv: Boolean(a?.matches(':focus-visible')), open: Boolean(cut) && tips.some((t) => flat(t) === flat(cut)), any: tips.length }
          }
          const focusedTip = () => page.evaluate(FOCUSED_TIP)
          const closeTipLayer = async (k, { expectTip = false, doubleTip = false } = {}) => {
            const t = await focusedTip()
            if (!(t.truncated && t.fv) && expectTip) {
              // 情境(字距撐到截斷)沒造出前提 = 量具沒在量它要量的東西 → 儀器失效,不是「沒抓到」也不是「綠」(BL-088 parts miss158-8)
              instrumentFails.push({ cell: 'DT-esc4-tip', detail: `${doubleTip ? '對照組' : '情境'}沒造出前提:第 ${k} 下之前焦點所在的元素${t.truncated ? '被截斷' : '沒有被截斷'}、${t.fv ? '是' : '不是'}可見焦點(字距撐開應造出「截斷 + 可見焦點」)—— 這一格量不到` })
              return
            }
            if (!(t.truncated && t.fv)) {
              check('DT-esc4-tip', t.any === 0, `第 ${k} 下之前:焦點所在的元素${t.truncated ? '被截斷' : '沒有被截斷'}、${t.fv ? '是' : '不是'}可見焦點 → 沒有提示這一層;開著的提示 ${t.any} 個(規格 0)`)
              return
            }
            const shown = await page.waitForFunction(`(${FOCUSED_TIP})().open`, null, { timeout: 5000, polling: 'raf' }).then(() => true, () => false)
            const before = await state(), fBefore = await focusInfo()
            await page.keyboard.press('Escape')
            // 提示那一層等它從 DOM 消失(BL-174 同族:不賭固定睡;收起中的提示還在 Radix 的層堆疊裡)—— 對照組的第二下也等它真的收起才按,
            // 按完等它該造成的結果(編輯取消 = 觸發欄位從 DOM 消失)本身;10 秒內沒等到就照實讀 state() 判
            await waitSel('[role="tooltip"]', 'closed')
            if (doubleTip) { await page.keyboard.press('Escape'); await waitSel(`${field} [aria-haspopup="dialog"]`, 'closed') }
            await layersSettled([DATE_POPOVER, detailSel, listSel]); await frames(4)
            const after = await state(), t2 = await focusedTip(), fAfter = await focusInfo()
            const same = after.date === before.date && after.editing === before.editing && after.detail === before.detail && after.list === before.list
            const stayed = JSON.stringify(fAfter) === JSON.stringify(fBefore)
            check('DT-esc4-tip', shown && !t2.open && t2.any === 0 && same && stayed,
              `第 ${k} 下之前焦點所在的元素被截斷、是可見焦點 → 截斷提示${shown ? '開了' : '該開沒開'};關提示那一下 Esc 後提示${t2.any ? '還在' : '關了'}、其他層${same ? '原樣' : '跟著變了'}(時間欄${after.editing ? '仍在編輯' : '不在編輯'}、詳情${after.detail ? '在' : '關了'}、清單${after.list ? '在' : '關了'})、焦點${stayed ? '沒動' : '移走了'}`)
          }
          // 每一下 Esc 該關的那一層(BL-174,與 DT-nest 1ccfe79d 同一套):按下後等「該關的那一層從 DOM 消失」+ 其餘浮層穩定(layersSettled),
          // 不賭固定 350ms —— 機器忙時收起動畫 350ms 還沒跑完,舊判法把「還在收」讀成「沒關」(2026-12-02 合回點本機重載時 L1–L3 誤紅)。
          // 10 秒內沒消失 = 沒關,照實讀 state() 判紅。編輯中那一層沒有浮層,看的是時間欄的觸發欄位還在不在。
          const layerOf = { 1: DATE_POPOVER, 2: `${field} [aria-haspopup="dialog"]`, 3: detailSel, 4: listSel }
          const layerGone = async (k) => { await waitSel(layerOf[k], 'closed'); await layersSettled([DATE_POPOVER, detailSel, listSel]) }
          // 對照組的第二下等上一層真的收起才按(收起中的那一層還在 Radix 的層堆疊裡,會把第二下吃掉,等於沒造出「一下關兩層」)
          // 第二下之前若截斷提示打開了,先把它關掉(不記格,同樣等它從 DOM 消失):對照組要造的是「同一下關了兩個**邏輯**層」,不是「關了提示又關一層」
          const press = async (k) => {
            await page.keyboard.press('Escape')
            if (mutate?.escSlowClose && k === 1) {
              // 兩面對照組(escSlowClose,BL-174):收起動畫拖到 1.5 秒(= 機器慢)。舊判法(固定睡 350ms + 4 個影格、看還在不在 DOM)
              // 看到日期浮層還在 → DT-esc4-sleep 紅 = 延遲確實造出了「慢機器」;下面照常等元素本身 → DT-esc4-L1–L4 綠(MUTANTS expectGreen)
              await page.waitForTimeout(350); await frames(4) // 固定等待:對照組:刻意重現被淘汰的「睡 350ms 就讀」
              const bySleep = await state()
              check('DT-esc4-sleep', !bySleep.date, `收起動畫拖到 1.5 秒、第一下 Esc 後固定睡 350ms:日期浮層${bySleep.date ? '還在' : '關了'}(舊判法)`)
            }
            if (mutate?.escDoubleAt === k) {
              await layerGone(k)
              const t = await focusedTip()
              if (t.truncated && t.fv) { await page.waitForFunction(() => document.querySelector('[role="tooltip"]'), null, { timeout: 5000, polling: 'raf' }).catch(() => {}); await page.keyboard.press('Escape'); await waitSel('[role="tooltip"]', 'closed') }
              await page.keyboard.press('Escape')
            }
            await layerGone(k); await frames(4)
          }
          await press(1); const s1 = await state()
          check('DT-esc4-L1', !s1.date && s1.editing && s1.detail && s1.list, `第一下:日期浮層${s1.date ? '還在' : '關了'}、時間欄${s1.editing ? '仍在編輯' : '不在編輯'}、詳情${s1.detail ? '在' : '關了'}、清單${s1.list ? '在' : '關了'}`)
          // 前提只在第一下照規格(仍在編輯)時要求:第一下就連編輯一起取消(對照組 escDoubleAt = 1)時焦點已不在觸發欄位,那是 DT-esc4-L1 的紅,不是儀器失效
          await closeTipLayer(2, { expectTip: truncate && s1.editing, doubleTip: truncate && mutate?.escDoubleAt === 'tip' })
          await press(2); const s2 = await state(); const f2 = await focusInfo()
          check('DT-esc4-L2', !s2.editing && s2.detail && s2.list && f2.field === 'start', `第二下:開始欄${s2.editing ? '仍在編輯' : '取消了'}、焦點${f2.field === 'start' ? '回開始欄' : '不在開始欄'}、詳情${s2.detail ? '在' : '關了'}、清單${s2.list ? '在' : '關了'}`)
          await closeTipLayer(3)
          await press(3); const s3 = await state(); const f3 = await focusInfo()
          check('DT-esc4-L3', !s3.detail && s3.list && f3.id === 'c3', `第三下:詳情${s3.detail ? '還在' : '關了'}、清單${s3.list ? '在' : '關了'}、焦點${f3.id === 'c3' ? '回清單那一列' : '不在那一列'}`)
          await closeTipLayer(4)
          await press(4); const s4 = await state(); const f4 = await focusInfo()
          check('DT-esc4-L4', !s4.list && f4.more === MORE_DAY, `第四下:清單${s4.list ? '還在' : '關了'}、焦點${f4.more === MORE_DAY ? '回「+N」' : '不在「+N」'}`)
        }
      } else instrumentFails.push({ cell: 'DT-esc4', detail: 'play 打開的詳情等不到' })
    }
  }
  if (runs(mutate, 'nestClickGrid') || mutate?.nestSlowClose || mutate?.nestStuck) {
    // DT-nest(P14 巢狀關閉,真 Calendar):點詳情裡面、點詳情裡時間欄自己的日期浮層,清單都不關;點兩層外面 → 兩層都關。
    // 對照組(nestClickGrid):第一下改點格陣上的格子(在清單與詳情外)→ 清單被關 → 紅(證明這一格看得到「清單被關」)
    // 就緒一律等元素本身(BL-088,M32 第四問「機器慢時還會綠嗎」):該關的等它從 DOM 消失(waitSel closed);該留著的等兩層各自穩定 ——
    // 不在了,或開著(data-state="open")且自己身上沒有跑著的動畫(收起動畫跑完才判)。2026-12-01 前是點完固定睡 300 / 400ms:
    // 收起動畫在慢機器上 400ms 還沒跑完 → 詳情 / 清單還在 DOM 裡 → 指控「點外面沒關」(CI 偶發一格紅、重跑全綠)。
    // 兩面對照組(nestSlowClose):收起動畫拖到 1.5 秒(= 機器慢),同一下點外面 —— 固定睡 400ms 的舊判法看到兩層還在(DT-nest-sleep 紅),
    // 等元素本身的判法照樣看到兩層都關(DT-nest 綠)。
    const p = await open(STORY.detailFromList, { label: '從清單開詳情(巢狀關閉)', mutate })
    if (p && (await waitSel(detailSel, 'open'))) {
      // 開著 = 在 DOM 裡且 data-state="open"(收起中的那一層 data-state="closed",不算開著)
      const alive = () => page.evaluate(({ d, l }) => { const on = (s) => document.querySelector(s)?.getAttribute('data-state') === 'open'; return { detail: on(d), list: on(l) } }, { d: detailSel, l: listSel })
      // 舊判法(只給 nestSlowClose 對照組):還在 DOM 裡就算在
      const present = () => page.evaluate(({ d, l }) => ({ detail: Boolean(document.querySelector(d)), list: Boolean(document.querySelector(l)) }), { d: detailSel, l: listSel })
      const settled = () => layersSettled([detailSel, listSel])
      if (mutate?.nestClickGrid) {
        const cell = await page.evaluate(() => { const r = document.querySelector('[role="gridcell"][data-calendar-day="2026-07-01"], [role="gridcell"]')?.getBoundingClientRect(); return r ? { x: r.left + r.width - 6, y: r.top + r.height - 6 } : null })
        if (cell) await page.mouse.click(cell.x, cell.y)
      } else {
        const label = await page.evaluate((d) => { const r = document.querySelector(`${d} [data-calendar-detail-field="start"] label`)?.getBoundingClientRect(); return r ? { x: r.left + 2, y: r.top + r.height / 2 } : null }, detailSel)
        if (label) await page.mouse.click(label.x, label.y)
      }
      // 按下在同一次事件裡就把該關的那一層切成 data-state="closed"(Radix 在 pointerdown 收);再隔幾個影格讓它 commit,之後等兩層各自穩定
      await frames(4); await settled()
      const a1 = await alive()
      const field = `${detailSel} [data-calendar-detail-field="start"]`
      // 點時間欄一下就開好日期浮層(同 DT-esc4;不再點起訖鈕)
      await page.click(`${field} button`).catch(() => {})
      const dateOpen = await waitSel(DATE_POPOVER, 'open')
      let a2 = { detail: false, list: false }
      if (dateOpen) {
        const head = await page.evaluate((dp) => { const r = document.querySelector(`${dp} [role="columnheader"], ${dp} th`)?.getBoundingClientRect(); return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null }, DATE_POPOVER)
        if (head) await page.mouse.click(head.x, head.y)
        await frames(4); await settled()
        a2 = await alive()
      }
      // 對照組 nestStuck:卡住的收起動畫只在這一下上(見 MUTANTS 那一列的 2026-12-06 註)
      if (mutate?.nestStuck) await page.evaluate(() => document.documentElement.setAttribute('data-dt-nest-stuck', ''))
      await page.mouse.click(5, 5)
      if (mutate?.nestSlowClose) {
        // 對照組的另一面:舊判法(固定睡 400ms + 6 個影格,只看還在不在 DOM)在收起動畫拖長時看到兩層還在 → 這一格紅 = 延遲確實造出了「慢機器」
        await page.waitForTimeout(400); await frames(6) // 固定等待:對照組:刻意重現被淘汰的「睡 400ms 就讀」
        const bySleep = await present()
        check('DT-nest-sleep', !bySleep.detail && !bySleep.list, `收起動畫拖到 1.5 秒、點兩層外面後固定睡 400ms:詳情${bySleep.detail ? '還在' : '關了'}、清單${bySleep.list ? '還在' : '關了'}(舊判法)`)
      }
      // 該關的等它從 DOM 消失(收起動畫跑完才卸載);判定看「還在不在 DOM」(present)—— 10 秒內沒卸載(例:卡在 data-state="closed"
      // 的收起動畫裡一直不走)= 沒關,照實判紅。不能用 alive():它只看 data-state="open",卡住的那一層會被當成「關了」(規格核對抓到;對照組 nestStuck)
      await waitSel(detailSel, 'closed'); await waitSel(listSel, 'closed')
      const a3 = await present()
      check('DT-nest', a1.detail && a1.list && dateOpen && a2.detail && a2.list && !a3.detail && !a3.list,
        `點詳情裡面:詳情${a1.detail ? '在' : '關了'}、清單${a1.list ? '在' : '關了'};點詳情裡的日期浮層:${dateOpen ? `詳情${a2.detail ? '在' : '關了'}、清單${a2.list ? '在' : '關了'}` : '日期浮層打不開'};點兩層外面:詳情${a3.detail ? '10 秒內沒從 DOM 卸載' : '關了'}、清單${a3.list ? '10 秒內沒從 DOM 卸載' : '關了'}`)
    } else instrumentFails.push({ cell: 'DT-nest', detail: 'play 打開的詳情等不到' })
  }
}

/**
 * 頁面端(V10):週 / 日星期列每個欄頭「星期 + 日期框」看得見的那一組,左右離欄的內緣(扣掉自己的格線)各多少。以原始碼序列化傳入,不得引用外部變數。
 */
const HEAD_CENTER = () => {
  const grid = document.querySelector('[role="grid"][data-calendar-view]')
  const row = grid?.querySelector(':scope > [role="row"]')
  if (!row) return null
  return [...row.querySelectorAll(':scope > [role="columnheader"]')].map((h) => {
    const hr = h.getBoundingClientRect(), cs = getComputedStyle(h)
    const kids = [...h.children].map((k) => k.getBoundingClientRect()).filter((k) => k.width > 0)
    if (!kids.length) return { label: h.getAttribute('aria-label'), diff: NaN }
    const left = Math.min(...kids.map((k) => k.left)) - (hr.left + parseFloat(cs.borderLeftWidth))
    const right = (hr.right - parseFloat(cs.borderRightWidth)) - Math.max(...kids.map((k) => k.right))
    return { label: h.getAttribute('aria-label'), left, right, diff: left - right }
  })
}
/** V10:欄數 = want、每一欄左右差 ≤ 0.5(整組置中【WEEK-HEAD-CENTER(定)】) */
function judgeHeadCenter(id, heads, want) {
  if (!heads) { check(id, false, '找不到週 / 日的星期列'); return }
  const bad = heads.filter((h) => !(Math.abs(h.diff) <= 0.5))
  check(id, heads.length === want && bad.length === 0,
    `星期列 ${heads.length} 欄(規格 ${want});「星期 + 日期框」離欄內緣 左 − 右 = ${heads.map((h) => (Number.isFinite(h.diff) ? h.diff.toFixed(2) : '?')).join(' / ')}(規格每欄 ≤ 0.5:整組置中)`)
}
/**
 * 頁面端(WH 星期列樣式【WEEKDAY-HEAD-PLAIN(定)】,calendar.spec.md「Cell 規則」星期列、calendar-views.spec.md「星期列」):
 * 星期列 = 格陣直接子層的第一個 row(月格只有它;週 / 日的第二個是全天列)。期望色由 token 在格陣外(Calendar 根節點)現算(不寫死色值):
 * --fg-secondary(字)、--divider(橫線)、--muted / --foreground(改前的底與字,只印不判)。字 = 欄頭裡有字的最內層元素(看得見的;
 * 自己有實心底的是今天的日期框【C8(定)】,不在本條,只計數)。以原始碼序列化傳入,不得引用外部變數。
 */
const WEEKDAY_HEAD = () => {
  const grid = document.querySelector('[role="grid"]')
  const rows = grid ? [...grid.querySelectorAll(':scope > [role="row"]')] : []
  const head = rows[0]
  if (!head) return null
  // 探針放在格陣外(Calendar 根節點):放進星期列會跟著被量的東西一起被改(對照組「字改回主色」把探針也染成主色,期望值跟著變 → 量不到,2026-11-29 實跑抓到)
  const host = grid.parentElement ?? document.body
  const probe = (css) => { const el = document.createElement('span'); el.style.cssText = `position:absolute;visibility:hidden;${css}`; host.append(el); const cs = getComputedStyle(el); const v = { color: cs.color, bg: cs.backgroundColor, line: cs.borderBottomColor }; el.remove(); return v }
  const alpha = (c) => {
    if (!c || c === 'transparent') return 0
    const slash = /\/\s*([\d.]+)(%?)\s*\)$/u.exec(c)
    if (slash) return slash[2] ? parseFloat(slash[1]) / 100 : parseFloat(slash[1])
    const rgba = /^rgba\(([^)]+)\)$/u.exec(c)
    return rgba ? parseFloat(rgba[1].split(',')[3]) : 1
  }
  const tok = probe('color:var(--fg-secondary);background-color:var(--muted);border-bottom:1px solid var(--divider)')
  const fg = probe('color:var(--foreground)').color
  const hcs = getComputedStyle(head)
  const cells = [...head.children].map((el) => {
    const cs = getComputedStyle(el)
    return { name: el.getAttribute('role') === 'columnheader' ? (el.getAttribute('aria-label') ?? el.textContent.trim()) : '(左上角)', bg: cs.backgroundColor, bgA: alpha(cs.backgroundColor),
      rightW: parseFloat(cs.borderRightWidth), rightC: cs.borderRightColor, rightA: alpha(cs.borderRightColor), leftW: parseFloat(cs.borderLeftWidth), leftA: alpha(cs.borderLeftColor) }
  })
  const leaves = [...head.querySelectorAll('[role="columnheader"] *')]
    .filter((el) => !el.children.length && el.textContent.trim() && getComputedStyle(el).visibility !== 'hidden' && el.getBoundingClientRect().width > 0)
    .map((el) => { const cs = getComputedStyle(el); return { text: el.textContent.trim(), color: cs.color, weight: cs.fontWeight, ownBgA: alpha(cs.backgroundColor), weekday: el.closest('[role="columnheader"]').hasAttribute('aria-label') } })
  const lineOf = (row) => (row ? { w: parseFloat(getComputedStyle(row).borderBottomWidth), color: getComputedStyle(row).borderBottomColor } : null)
  return {
    secondary: tok.color, muted: tok.bg, divider: tok.line, foreground: fg,
    rowBg: hcs.backgroundColor, rowBgA: alpha(hcs.backgroundColor), cells, leaves,
    headerCount: head.querySelectorAll(':scope > [role="columnheader"]').length,
    headLine: lineOf(head), allDayLine: rows.length > 1 ? lineOf(rows[1]) : null, view: grid.getAttribute('data-calendar-view') ?? 'month',
  }
}
/** WH1–WH4 一個檢視的四格;allDay = 這個檢視有全天列(週 / 日) */
function judgeWeekdayHead(v, h, { allDay }) {
  if (!h) { instrumentFails.push({ cell: `WH-${v}`, detail: '找不到格陣的星期列' }); return }
  const uniq = (xs) => [...new Set(xs)].join(' / ')
  check(`WH1-${v}`, h.rowBgA === 0 && h.cells.length > 0 && h.cells.every((c) => c.bgA === 0),
    `星期列底 ${h.rowBg}、${h.cells.length} 格底 ${uniq(h.cells.map((c) => c.bg))}(規格:透明;改前 --muted = ${h.muted})`)
  const plain = h.leaves.filter((l) => l.ownBgA === 0)
  const today = h.leaves.length - plain.length
  const badColor = plain.filter((l) => l.color !== h.secondary)
  const badWeight = h.leaves.filter((l) => l.weekday && l.weight !== '500')
  check(`WH2-${v}`, plain.length >= h.headerCount && h.headerCount > 0 && badColor.length === 0 && badWeight.length === 0,
    `欄頭 ${h.headerCount} 格、字 ${plain.length} 段(實心底的今天另計 ${today} 段):字色 ${uniq(plain.map((l) => l.color))}(規格 --fg-secondary = ${h.secondary};改前 --foreground = ${h.foreground})、`
    + `不是的 ${badColor.length} 段${badColor.length ? `(${badColor.slice(0, 3).map((l) => `「${l.text}」`).join('')})` : ''};星期欄頭的字重 ${uniq(h.leaves.filter((l) => l.weekday).map((l) => l.weight))}(規格 500)`)
  const lined = h.cells.filter((c) => !((c.rightW === 0 || c.rightA === 0) && (c.leftW === 0 || c.leftA === 0)))
  check(`WH3-${v}`, h.cells.length > 0 && lined.length === 0,
    `星期列 ${h.cells.length} 格的直線:右線 ${uniq(h.cells.map((c) => `${c.rightW}px ${c.rightA === 0 ? '透明' : c.rightC}`))}(規格:寬 0 或透明)`
    + `${lined.length ? `;畫出直線的 ${lined.length} 格(${lined.slice(0, 3).map((c) => c.name).join('、')})` : ''}`)
  const lineOk = (l) => Boolean(l) && l.w >= 1 && l.color === h.divider
  check(`WH4-${v}`, lineOk(h.headLine) && (!allDay || lineOk(h.allDayLine)),
    `星期列底線 ${h.headLine ? `${h.headLine.w}px ${h.headLine.color}` : '無'}${allDay ? `、全天列底線 ${h.allDayLine ? `${h.allDayLine.w}px ${h.allDayLine.color}` : '無'}` : ''}(規格 ≥ 1px、--divider = ${h.divider})`)
}

/**
 * 頁面端(V11):議程的框、最後一天(或「沒有事件」那一列)、捲動區有沒有溢出、容器的內距框底。容器 = Calendar 根節點的父層(範例給內距的那一層)。
 * 以原始碼序列化傳入,不得引用外部變數。
 */
const AGENDA_HUG = () => {
  const region = document.querySelector('[data-calendar-view="agenda"]')
  if (!region) return null
  const r = region.getBoundingClientRect(), cs = getComputedStyle(region)
  const days = [...region.querySelectorAll('[data-calendar-agenda-day]')]
  const emptyRow = days.length ? null : region.querySelector('p')
  const last = days.length ? days[days.length - 1] : emptyRow
  const cont = region.parentElement?.parentElement
  if (!last || !cont) return null
  const viewport = region.querySelector('[data-radix-scroll-area-viewport]')
  const c = cont.getBoundingClientRect(), ccs = getComputedStyle(cont)
  return {
    framed: parseFloat(cs.borderBottomWidth) > 0 && region.getAttribute('data-layout-region') === 'bounded',
    days: days.length, emptyRow: Boolean(emptyRow),
    bottom: r.bottom, innerBottom: r.bottom - parseFloat(cs.borderBottomWidth), contentBottom: last.getBoundingClientRect().bottom,
    overflow: viewport ? viewport.scrollHeight > viewport.clientHeight + 0.5 : true,
    contBottom: c.bottom - parseFloat(ccs.paddingBottom) - parseFloat(ccs.borderBottomWidth),
  }
}

/**
 * 頁面端(V12):工具列的下一塊 = 格子區(月 = 格陣、週 / 日 = 時間格陣、議程 = 議程框);容器 = Calendar 根節點的父層。
 * 最後一列:月格最後一週的格子、時間格第 48 格(每一天一格)、議程最後一天。loose 用探針量(--layout-space-loose 可能是 var() 鏈,不讀字串)。
 * 以原始碼序列化傳入,不得引用外部變數。
 */
/** V12B-more 餵給檢閱器的事件:同一天 9:30 四場重疊,週檢視一欄放不下、收成「+N」 */
const OVERLAPPING_MEETINGS = ['產品週會', '設計評審', '客戶訪談', '招募面談'].map((title, i) => ({ id: `overlap-${i}`, title, start: '2026-07-15T09:30', end: '2026-07-15T10:30', color: 'blue' }))
const VIEW_SHELL = () => {
  const toolbar = document.querySelector('[data-calendar-toolbar]')
  const root = toolbar?.parentElement, region = toolbar?.nextElementSibling, cont = root?.parentElement
  if (!region || !cont) return null
  const r = (el) => el.getBoundingClientRect()
  const rcs = getComputedStyle(region)
  const view = region.getAttribute('data-calendar-view') ?? (region.getAttribute('role') === 'grid' ? 'month' : '?')
  let lastCells = []
  if (view === 'agenda') {
    const days = region.querySelectorAll('[data-calendar-agenda-day]')
    lastCells = days.length ? [days[days.length - 1]] : []
  } else if (view === 'year') {
    lastCells = null
  } else if (view === 'month') {
    const rows = [...region.querySelectorAll('[role="row"]')].filter((row) => row.querySelector('[role="gridcell"]'))
    lastCells = rows.length ? [...rows[rows.length - 1].querySelectorAll(':scope > [role="gridcell"]')] : []
  } else lastCells = [...region.querySelectorAll('[data-calendar-slot$="|47"]')]
  const tokenPx = (name) => {
    const probe = document.createElement('div')
    probe.style.cssText = `position:absolute;visibility:hidden;height:var(${name})`
    root.append(probe)
    const h = probe.getBoundingClientRect().height
    probe.remove()
    return h
  }
  const loose = tokenPx('--layout-space-loose'), tight = tokenPx('--layout-space-tight')
  const controls = [...toolbar.querySelectorAll('button')].filter((b) => r(b).width > 0)
  // V12B:格子區的底、裡面蓋住格線的墊底(長條、時間格方塊與「+N」);期望值由 token 現算
  const paint = (css) => { const p = document.createElement('div'); p.style.cssText = `position:absolute;${css}`; root.append(p); const cs = getComputedStyle(p), v = [cs.backgroundColor, cs.backgroundImage]; p.remove(); return v }
  const surface = paint('background:var(--surface)')[0]
  const layered = paint('background:var(--canvas) linear-gradient(var(--surface),var(--surface))').join(' '), plain = paint('background:var(--canvas)').join(' ')
  const masks = [...region.querySelectorAll('[data-calendar-covers]:not(:has(> * > [data-calendar-accent])), [data-calendar-start]')].map((el) => { const cs = getComputedStyle(el); return `${cs.backgroundColor} ${cs.backgroundImage}` })
  const g = r(region), c = r(cont)
  return {
    view, loose, tight,
    // V12P:容器內緣頂(外框頂 + 上框線)→ 第一個控件頂
    contInnerTop: c.top + parseFloat(getComputedStyle(cont).borderTopWidth), firstTop: controls.length ? r(controls[0]).top : NaN,
    contDeclared: cont.getAttribute('data-layout-body'),
    borders: ['Top', 'Right', 'Bottom', 'Left'].map((side) => parseFloat(rcs[`border${side}Width`])), radius: parseFloat(rcs.borderTopLeftRadius),
    mark: region.getAttribute('data-layout-region'), bg: rcs.backgroundColor, bgImage: rcs.backgroundImage, surface, layered, plain, masks, moreCount: region.querySelectorAll('[data-calendar-more-day]').length,
    lastLines: lastCells && [...new Set(lastCells.map((el) => parseFloat(getComputedStyle(el).borderBottomWidth)))],
    region: { left: g.left, right: g.right, bottom: g.bottom }, cont: { left: c.left, right: c.right, bottom: c.bottom },
    first: controls.length ? r(controls[0]).left : NaN, last: controls.length ? r(controls[controls.length - 1]).right : NaN,
  }
}

/**
 * V13 近午夜(midnight 區塊)的量法:捲到底,量格子區(第 48 格的 row 是 display:contents,所以取它的祖父)、第 48 格的底線、
 * 23:30 之後開始的每一塊(含畫過 24:00 的)與它那一行字。lateFrom = 從幾分開始算「近午夜」。
 */
const MIDNIGHT_MEASURE = (lateFrom) => {
  const region = document.querySelector('[data-calendar-view="week"], [data-calendar-view="day"]')
  const vp = region?.querySelector('[data-radix-scroll-area-viewport]')
  const lasts = region ? [...region.querySelectorAll('[data-calendar-slot$="|47"]')] : []
  if (!region || !vp || !lasts.length) return null
  const body = lasts[0].parentElement?.parentElement
  if (!body) return null
  vp.scrollTop = vp.scrollHeight
  const r = (el) => el.getBoundingClientRect()
  const b = r(body), v = r(vp)
  const blocks = [...region.querySelectorAll('[data-calendar-covers][data-calendar-start]:not([data-calendar-more-day])')]
    .filter((el) => Number(el.dataset.calendarStart) >= lateFrom)
    .map((el) => {
      const box = r(el)
      const text = el.querySelector('[data-calendar-block] span.truncate')
      const t = text ? r(text) : null
      return {
        name: (el.getAttribute('aria-label') ?? el.textContent.trim()).split('，')[0], day: el.getAttribute('data-calendar-covers'),
        top: box.top - b.top, bottom: box.bottom - b.top, height: box.height,
        textTop: t ? t.top - box.top : NaN, textBottom: t ? box.bottom - t.bottom : NaN,
        inView: box.top >= v.top - 0.5 && box.bottom <= v.bottom + 0.5,
      }
    })
  const bcs = getComputedStyle(body)
  return {
    view: region.getAttribute('data-calendar-view'), framed: region.getAttribute('data-layout-region') === 'bounded',
    bodyHeight: b.height, bodyPad: parseFloat(bcs.paddingBottom), scrollHeight: vp.scrollHeight, scrollTop: vp.scrollTop, clientHeight: vp.clientHeight,
    lines: [...new Set(lasts.map((el) => `${parseFloat(getComputedStyle(el).borderBottomWidth)} ${getComputedStyle(el).borderBottomStyle}`))],
    blocks,
  }
}

/**
 * 週 / 日 / 議程與元件檢閱器的各檢視(views / viewShell 區塊):等格陣的格或議程(含「沒有事件」)出現 —— 不睡固定時間。
 * density / theme / args 是情境(正式跑與 selftest 一樣套),mutate 是對照組。開不起來 = 儀器失效(記一格,不讀成通過)。
 */
async function openCalendarView(id, { label, theme = null, density = 'md', args = null, mutate = null }) {
  if (!id) { instrumentFails.push({ cell: label, detail: '找不到 story(改名了?)' }); return false }
  const url = `${server.origin}/iframe.html?id=${encodeURIComponent(id)}&viewMode=story${args ? `&args=${args}` : ''}`
  try {
    await openStory(page, url, {
      waitFor: () => Boolean(document.querySelector('[data-calendar-slot], [data-calendar-agenda-day], [data-calendar-view="agenda"] p, [role="grid"] [role="gridcell"]')),
      settleFrames: 10, notFound: server.notFound, label,
      beforeSettle: async (p) => {
        await p.evaluate((d) => document.documentElement.setAttribute('data-density', d), density)
        if (theme) await p.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme)
        if (mutate?.css) await p.addStyleTag({ content: mutate.css })
        if (mutate?.dom) await p.evaluate(mutate.dom)
      },
    })
    return true
  } catch (error) {
    if (!(error instanceof StoryRenderInstrumentError)) throw error
    instrumentFails.push({ cell: label, detail: error.message })
    return false
  }
}

/** NW4-月 / NW4-週(firstDay 區塊):視窗縮到桌機最窄時,1 號的日期框一行、字在框的內距裡、框在自己那一格裡(月格、週檢視;週檢視往前翻到有 7/1 的那一週) */
async function firstDayBoxes(mutate) {
  const bad = [], seen = []
  const back = page.viewportSize()
  try {
    for (const width of FIRST_DAY_VIEWPORTS) for (const density of ['md', 'lg']) for (const [view, story] of [['月', STORY.fill], ['週', STORY.week]]) {
      await page.setViewportSize({ width, height: 900 })
      const where = `${view} ${width}@${density}`
      if (!(await openCalendarView(story, { label: `1 號的日期框 ${where}`, density, mutate }))) return
      if (view === '週') for (let i = 0; i < 2; i++) { await page.getByRole('button', { name: '上一週', exact: true }).click(); await frames(4) }
      const boxes = await page.evaluate((week) => {
        const els = week ? [...document.querySelectorAll('[role="columnheader"]')].map((h) => h.lastElementChild).filter((b) => /^(\d+月1日|1)$/u.test(b?.textContent ?? '')) : [...document.querySelectorAll('[data-calendar-day$="-01"]')]
        return els.map((b) => {
          const range = document.createRange(); range.selectNodeContents(b)
          const text = range.getBoundingClientRect(), box = b.getBoundingClientRect(), cell = b.closest('[role="gridcell"], [role="columnheader"]').getBoundingClientRect(), cs = getComputedStyle(b)
          return { word: b.textContent, lines: new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size,
            inside: box.left >= cell.left - 0.5 && box.right <= cell.right + 0.5
              && text.left >= box.left + parseFloat(cs.paddingLeft) - 0.5 && text.right <= box.right - parseFloat(cs.paddingRight) + 0.5 && text.top >= box.top - 0.5 && text.bottom <= box.bottom + 0.5 }
        })
      }, view === '週')
      if (!boxes.length) { instrumentFails.push({ cell: 'NW4', detail: `${where}:找不到 1 號` }); return }
      seen.push(`${where}「${boxes.map((b) => b.word).join(' / ')}」`)
      for (const b of boxes) if (b.lines !== 1 || !b.inside) bad.push(`${where}「${b.word}」${b.lines} 行${b.inside ? '' : '、超出日期框或格子'}`)
    }
  } finally { if (back) await page.setViewportSize(back) }
  for (const view of ['月', '週']) check(`NW4-${view}`, !bad.some((b) => b.startsWith(view)), `${bad.filter((b) => b.startsWith(view)).join(';') || seen.filter((x) => x.startsWith(view)).join('、')}(規格:1 號放不下「7月1日」就只寫「1」,不折行、不切字)`)
}

/** NW5(firstDay 區塊):英文週檢視,字級 16 / 20、欄寬 57–80 → 表頭每一格的星期與日期框都在那一欄裡(BL-1490) */
async function weekHeadFits(mutate) {
  const bad = [], seen = []
  for (const px of [16, ROOT_FONT.px]) {
    if (!(await openCalendarView(STORY.timeText, { label: `週檢視表頭 字級 ${px}`, args: 'language:en-US;week:!true', mutate }))) return
    await page.evaluate((f) => { document.documentElement.style.fontSize = `${f}px` }, px); await frames(6)
    if (!(await page.evaluate(() => [...document.querySelectorAll('[role="columnheader"]')].every((h) => h.childElementCount === 2)))) { instrumentFails.push({ cell: 'NW5', detail: `字級 ${px}:表頭沒有日期框(不是週檢視?)` }); return }
    const sweep = await page.evaluate(async (cols) => {
      const g = document.querySelector('[role="grid"]'), root = g.parentElement, heads = () => [...g.querySelectorAll('[role="columnheader"]')], out = []
      for (const target of cols) {
        for (let turn = 0; turn < 2; turn++) { // 時間欄寬不跟欄寬變:第一次量出差多少,第二次設準
          root.style.width = `${root.getBoundingClientRect().width + 7 * (target - heads()[0].getBoundingClientRect().width)}px`
          for (let i = 0; i < 6; i++) await new Promise((r) => requestAnimationFrame(() => r()))
        }
        const cells = heads().map((h) => { const c = h.getBoundingClientRect(), first = h.firstElementChild.getBoundingClientRect(), last = h.lastElementChild.getBoundingClientRect(); return { word: h.firstElementChild.textContent, over: Math.max(c.left - first.left, last.right - c.right) } })
        out.push({ target, col: heads()[0].getBoundingClientRect().width, words: [...new Set(cells.map((c) => c.word.length))], over: Math.max(...cells.map((c) => c.over)) })
      }
      return out
    }, WEEK_HEAD_COLS)
    if (sweep.some((w) => Math.abs(w.col - w.target) > 0.5)) { instrumentFails.push({ cell: 'NW5', detail: `字級 ${px}:欄寬沒照設定 ${sweep.map((w) => `${w.target}→${w.col.toFixed(1)}`).join('、')}` }); return }
    for (const w of sweep) if (w.over > 0.5 || w.words.length !== 1) bad.push(`字級 ${px} 欄寬 ${w.target}:超出 ${w.over.toFixed(1)}、星期 ${w.words.join('/')} 個字`)
    if (sweep[0].words[0] !== 1 || sweep.at(-1).words[0] !== 3) bad.push(`字級 ${px}:欄寬 ${sweep[0].target} 星期 ${sweep[0].words} 個字、${sweep.at(-1).target} ${sweep.at(-1).words} 個字`)
    seen.push(`字級 ${px} 從 ${sweep.find((w) => w.words[0] === 3)?.target ?? '-'} 起寫三個字`)
  }
  // 頁面開著時只調字級、不動寬度(瀏覽器的字級設定當場生效):一樣要重算
  if (!(await openCalendarView(STORY.timeText, { label: '週檢視表頭 開著調字級', args: 'language:en-US;week:!true', mutate }))) return
  const live = await page.evaluate(async ({ col, px }) => {
    const g = document.querySelector('[role="grid"]'), root = g.parentElement, heads = () => [...g.querySelectorAll('[role="columnheader"]')]
    const settle = async () => { for (let i = 0; i < 6; i++) await new Promise((r) => requestAnimationFrame(() => r())) }
    const read = () => ({ width: root.getBoundingClientRect().width, col: heads()[0].getBoundingClientRect().width, words: [...new Set(heads().map((h) => h.firstElementChild.textContent.length))],
      over: Math.max(...heads().map((h) => { const c = h.getBoundingClientRect(); return Math.max(c.left - h.firstElementChild.getBoundingClientRect().left, h.lastElementChild.getBoundingClientRect().right - c.right) })) })
    for (let turn = 0; turn < 2; turn++) { root.style.width = `${root.getBoundingClientRect().width + 7 * (col - heads()[0].getBoundingClientRect().width)}px`; await settle() }
    const before = read()
    document.documentElement.style.fontSize = `${px}px`; await settle()
    return { before, after: read() }
  }, { col: LIVE_FONT_COL, px: ROOT_FONT.px })
  if (live.before.width !== live.after.width || live.before.words.join() !== '3' || live.after.col <= 60) { instrumentFails.push({ cell: 'NW5', detail: `開著調字級:情境沒造成 ${JSON.stringify(live)}` }); return }
  if (live.after.over > 0.5 || live.after.words.join() !== '1') bad.push(`開著從 16 調到 ${ROOT_FONT.px}、寬度不動(欄寬 ${live.after.col.toFixed(1)}):超出 ${live.after.over.toFixed(1)}、星期 ${live.after.words.join('/')} 個字`)
  else seen.push(`開著調到 ${ROOT_FONT.px} 當場縮成一個字`)
  check('NW5', bad.length === 0, `${bad.slice(0, 4).join(';') || seen.join('、')}(規格:星期與日期框不超出那一欄;放不下時星期縮成一個字)`)
}

/**
 * ML-switch 的量法(moreList 區塊):找一對「+N」X / Y —— 打開 X 的清單後 Y 的正中還點得到(沒被 X 的清單蓋住),
 * 點 Y → Y 的清單開著、X 的清單已從 DOM 消失、焦點在 Y 的清單裡。找不到這樣一對 = 儀器失效(範例改了),不讀成通過。
 */
async function moreSwitch(cell, mutate) {
  const listOf = (k) => `[data-calendar-more-list="${k}"]`
  const waitListOf = (k) => page.waitForFunction((s) => {
    const el = document.querySelector(s)
    return Boolean(el && el.getAttribute('data-state') === 'open' && !el.getAnimations().some((a) => a.playState === 'running'))
  }, listOf(k), { timeout: 5000 }).then(() => true, () => false)
  const closeAll = async () => {
    for (let i = 0; i < 3 && (await page.$('[data-calendar-more-list][data-state="open"]')); i++) { await page.keyboard.press('Escape'); await frames(6) }
    await page.waitForFunction(() => !document.querySelector('[data-calendar-more-list]'), null, { timeout: 5000 }).catch(() => {})
  }
  await closeAll() // 範例的 play 可能已打開一份(「+N」清單開著)
  if (mutate?.swallowPress) await page.evaluate(swallowPress, mutate.swallowPress)
  const keys = await page.evaluate(() => [...document.querySelectorAll('[data-calendar-more]')].map((el) => el.getAttribute('data-calendar-more')))
  let pair = null
  for (const x of keys) {
    const clicked = await page.click(`[data-calendar-more="${x}"]`, { timeout: 5000 }).then(() => true, () => false)
    if (!clicked || !(await waitListOf(x))) { await closeAll(); continue }
    const y = await page.evaluate((x) => {
      for (const el of document.querySelectorAll('[data-calendar-more]')) {
        const k = el.getAttribute('data-calendar-more'); if (k === x) continue
        const r = el.getBoundingClientRect(), px = r.left + r.width / 2, py = r.top + r.height / 2
        const h = document.elementFromPoint(px, py)
        if (h && el.contains(h)) return { k, x: px, y: py }
      }
      return null
    }, x)
    if (y) { pair = { x, y }; break }
    await closeAll()
  }
  if (!pair) { instrumentFails.push({ cell, detail: `${keys.length} 個「+N」,找不到「打開一份後另一份還點得到」的一對 —— 量不到換清單` }); return }
  await page.mouse.click(pair.y.x, pair.y.y)
  await frames(4)
  // 該關的等它從 DOM 消失、該留的等動畫停(不固定睡)
  await page.waitForFunction(() => ![...document.querySelectorAll('[data-calendar-more-list]')].some((el) => el.getAttribute('data-state') === 'closed' || el.getAnimations().some((a) => a.playState === 'running')), null, { timeout: 10000 }).catch(() => {})
  await frames(4)
  const s = await page.evaluate(({ ys, xs }) => {
    const list = document.querySelector(ys)
    return { open: list?.getAttribute('data-state') === 'open', otherGone: !document.querySelector(xs), focusIn: Boolean(list?.contains(document.activeElement)) }
  }, { ys: listOf(pair.y.k), xs: listOf(pair.x) })
  check(cell, s.open && s.otherGone && s.focusIn,
    `${pair.x} 的清單開著時點 ${pair.y.k} 的「+N」:${pair.y.k} 清單${s.open ? '開著' : '沒開'}、${pair.x} 清單${s.otherGone ? '關了' : '還在'}、焦點${s.focusIn ? '在新清單裡' : '不在新清單裡'}(期望 = 升版前:換成那一份、焦點在它裡面)`)
  await closeAll()
}

/** customTileName 的頁面:同一批事件,`custom` 切換自訂 / 內建方塊(四筆 = 編號 + 標題的全天與有時段、只有圖、只寫「急件」) */
const CUSTOM_TILE_HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { Tag } from '@/design-system/components/Tag/tag'
import { Calendar } from '@/design-system/components/Calendar/calendar'
const EVENTS = [
  { id: 'full', title: '資料庫遷移', start: '2026-07-15', end: '2026-07-16', allDay: true },
  { id: 'timed', title: '憑證到期更換', start: '2026-07-15T10:00', end: '2026-07-15T11:00' },
  { id: 'icon', title: '說明中心校對', start: '2026-07-15T12:00', end: '2026-07-15T13:00' },
  { id: 'part', title: '退款爭議', start: '2026-07-15T14:00', end: '2026-07-15T15:00' },
  { id: 'caps', title: 'Database migration', start: '2026-07-16T10:00', end: '2026-07-16T11:00' },
  { id: 'gap', title: 'OPS-160 備份還原演練', start: '2026-07-17T10:00', end: '2026-07-17T11:00' },
  { id: 'glued', title: '客戶 簡報', start: '2026-07-20T10:00', end: '2026-07-20T11:00' },
]
function Relabel() { const [text, setText] = React.useState('急件'); window.__relabel = setText; return <span>{text}</span> }
const TILE = {
  full: <span className="flex gap-1"><Tag size="sm">P1</Tag><span className="truncate"><span>OPS-142</span> 資料庫遷移</span></span>,
  timed: <span className="flex gap-1"><Tag size="sm">P2</Tag><span className="truncate"><span>OPS-151</span> 憑證到期更換</span></span>,
  icon: <svg width="16" height="16" aria-hidden="true" />,
  part: <Relabel />,
  caps: <span className="uppercase">Database Migration</span>,
  gap: <span><span>OPS-160</span><span style={{ marginLeft: 4 }}>備份還原演練</span></span>,
  glued: <span><b>客戶</b>簡報</span>,
}
function Scene() {
  const [s, setS] = React.useState(null)
  window.__reveal = () => setS((now) => ({ ...now, hide: undefined }))
  window.__scene = (x) => setS((now) => ({ ...x, key: (now?.key ?? 0) + 1 }))
  if (!s) return <p>待命</p>
  return (
    <div id="host" style={{ height: s.height, width: 1200, display: s.hide === 'display' ? 'none' : 'flex', visibility: s.hide === 'visibility' ? 'hidden' : undefined }}>
      <Calendar key={s.key} aria-label="團隊行事曆" views={['day', 'week', 'month', 'agenda']} defaultView={s.view} defaultReferenceDate={new Date(2026, 6, 15)} today={new Date(2026, 6, 15)}
        locale="zh-TW" scrollTime="09:00" events={EVENTS} onEventClick={() => {}} renderEventTile={s.custom ? (event) => TILE[event.id] : undefined} />
    </div>
  )
}
createRoot(document.getElementById('root')).render(<TooltipProvider><main id="ready"><Scene /></main></TooltipProvider>)
`
const BLOCKS = {
  async layout(mutate) {
    for (const density of ['md', 'lg']) {
      const p = await open(STORY.team, { label: `團隊行事曆 @${density}`, mutate, density })
      if (p) judgeLayout(p, density)
      if (!p || density !== 'md') continue
      // 事件列的鍵盤焦點框往外(calendar.spec.md「焦點框」):從 7/13 的日期鈕按 F2 進格,量焦點所在事件列的 outline。
      // 往外 = outline-offset ≥ 0(全域 :focus-visible);往內的 focus-ring-inset 是負的 offset(styles/base.css)。
      await page.locator('button[data-calendar-day="2026-07-13"]').focus()
      await page.keyboard.press('F2')
      const ring = await page.evaluate(() => {
        const a = document.activeElement
        if (!a?.hasAttribute('data-calendar-tile')) return null
        const cs = getComputedStyle(a)
        return { offset: parseFloat(cs.outlineOffset), width: parseFloat(cs.outlineWidth), style: cs.outlineStyle }
      })
      check('E3', Boolean(ring) && ring.style !== 'none' && ring.width > 0 && ring.offset >= 0,
        ring ? `F2 進格後事件列焦點框:${ring.style} ${ring.width}px、offset ${ring.offset}px(往外 = offset ≥ 0)` : 'F2 之後焦點沒有落在事件列上')
    }
    // 外殼的另一種擺法(calendar.spec.md「外殼」):貼邊(展示「填滿主畫面」flush;貼邊一定沒框【FRAME-FLUSH(定)】)。
    // 2026-11-29 前另量 NB-*「不貼邊又不加框」(元件檢閱器 bordered=false),bordered 已移除、那個組合不存在;五種檢視 × 兩種擺法在 viewShell。
    for (const density of ['md', 'lg']) {
      const fl = await open(STORY.fill, { label: `填滿主畫面(貼邊)@${density}`, mutate, density })
      if (fl) judgeShell(fl, density, { prefix: 'FL-', flush: true })
    }
  },
  async axe(mutate) {
    const p = await open(STORY.team, { label: '團隊行事曆 axe', mutate })
    if (!p) return
    const res = await new AxeBuilder({ page }).withRules(['aria-required-children', 'aria-required-parent']).analyze()
    const bad = res.violations.map((v) => `${v.id} ×${v.nodes.length}`)
    check('A1', bad.length === 0, `axe aria-required-children / aria-required-parent:${bad.join(';') || '0'}`)
  },
  async scroll(mutate) {
    const p = await open(STORY.short, { label: '設計原則 h-84', mutate })
    if (!p) return
    const v = p.viewport
    check('S1', p.weekHeights.length >= 5 && p.weekHeights.every((h) => near(h, SPEC.cellMin)), `容器太矮:每週高 ${[...new Set(p.weekHeights.map((h) => h.toFixed(2)))].join(' / ')}(格最小高 ${SPEC.cellMin})`)
    // 最小高的週:事件列 24、日期框到第一列 4、第一列到格線 4,三條同時成立(最後一週沒有底線、下方多 1px,只要求 ≥ 4)
    const minCells = p.cellRows
    const minBad = minCells.filter((c) => !(c.heights.every((h) => near(h, SPEC.row)) && near(c.dateToFirst, SPEC.gap)
      && (c.lastWeek ? c.bottomPad >= SPEC.gap - 0.5 : near(c.bottomPad, SPEC.gap))))
    const fmt = (c) => `${c.day} 列 ${c.heights.map((h) => h.toFixed(2)).join('/')}、日期框到第一列 ${c.dateToFirst.toFixed(2)}、到格線 ${c.bottomPad.toFixed(2)}`
    check('S4', minCells.filter((c) => !c.lastWeek).length >= 1 && minBad.length === 0,
      minCells.length ? `最小高的週 ${minCells.length} 格有事件:${(minBad.length ? minBad : minCells.slice(0, 3)).map(fmt).join(';')}(規格 24 / 4 / 4)` : '最小高的週裡找不到有事件的格子(範例資料變了,本閘要換範例)')
    // 使用者捲得動:滾輪落在格陣上,週列往上走、工具列與星期列不動
    const box = await page.evaluate(() => { const b = document.querySelector('[role="grid"] [data-radix-scroll-area-viewport]')?.getBoundingClientRect(); return b ? { x: b.left + b.width / 2, y: b.top + b.height / 2 } : null })
    if (!box || !v) { check('S2', false, '找不到週列的捲動區'); return }
    await page.mouse.move(box.x, box.y)
    await page.mouse.wheel(0, 120)
    await page.waitForFunction((t) => (document.querySelector('[role="grid"] [data-radix-scroll-area-viewport]')?.scrollTop ?? 0) !== t, v.scrollTop, { timeout: 2000 }).catch(() => {})
    const after = await page.evaluate(PROBE)
    const moved = p.firstCellTop - after.firstCellTop
    check('S2', v.scrollH > v.clientH + 1 && after.viewport.scrollTop > 0 && moved > 0 && near(after.toolbarTop, p.toolbarTop) && near(after.headerTop, p.headerTop),
      `週列可捲:內容 ${v.scrollH} > 可視 ${v.clientH}、滾輪後 scrollTop ${after.viewport.scrollTop}、第一週上移 ${moved.toFixed(1)};工具列 ${p.toolbarTop}→${after.toolbarTop}、星期列 ${p.headerTop}→${after.headerTop}(不動)`)
    // 鍵盤走到看不見的最後一週:焦點所在的日期框要被捲進可視範圍
    await page.evaluate(() => { const vp = document.querySelector('[role="grid"] [data-radix-scroll-area-viewport]'); if (vp) vp.scrollTop = 0 })
    const today = page.locator('[data-calendar-day="2026-07-15"]')
    await today.focus()
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowDown')
    const seen = await page.evaluate(() => {
      const a = document.activeElement, vp = document.querySelector('[role="grid"] [data-radix-scroll-area-viewport]')
      if (!a || !vp) return null
      const b = a.getBoundingClientRect(), c = vp.getBoundingClientRect()
      return { day: a.getAttribute('data-calendar-day'), top: b.top, bottom: b.bottom, vTop: c.top, vBottom: c.bottom, scrollTop: vp.scrollTop }
    })
    check('S3', seen?.day === '2026-07-29' && seen.top >= seen.vTop - 0.5 && seen.bottom <= seen.vBottom + 0.5,
      seen ? `↓↓ 後焦點在 ${seen.day}、日期框 ${seen.top.toFixed(1)}–${seen.bottom.toFixed(1)} 在可視 ${seen.vTop.toFixed(1)}–${seen.vBottom.toFixed(1)} 內(scrollTop ${seen.scrollTop})` : '量不到焦點')
  },
  async keyboardStop(mutate) {
    // test-only「點格內空白帶鍵盤位置」:onDateClick 是空函式(不開對話框),play 跑完後停靠點在 22
    const p = await open(STORY.blank, { label: '點日期鈕 / 今天 搬停靠點', mutate })
    if (!p) return
    const state = (iso) => page.evaluate((d) => {
      const el = document.querySelector(`button[data-calendar-day="${d}"]`)
      return el ? { tab: el.getAttribute('tabindex'), active: document.activeElement === el, activeText: document.activeElement?.textContent ?? null } : null
    }, iso)
    const before10 = await state('2026-07-10')
    // 程式化 click:Chromium 不會因此給焦點(= Safari 點按鈕的情況),元件要自己給
    await page.evaluate(() => document.querySelector('button[data-calendar-day="2026-07-10"]')?.click())
    const after10 = await state('2026-07-10')
    check('K1', before10?.tab === '-1' && !before10.active && after10?.tab === '0' && after10.active,
      `點 7/10 日期鈕:前 tabindex ${before10?.tab}、有焦點 ${before10?.active} → 後 tabindex ${after10?.tab}、有焦點 ${after10?.active}`)
    const before15 = await state('2026-07-15')
    await page.getByRole('button', { name: '今天', exact: true }).click()
    const after15 = await state('2026-07-15')
    const stillOnToday = await page.evaluate(() => document.activeElement?.textContent?.trim() === '今天')
    check('K2', before15?.tab === '-1' && after15?.tab === '0' && stillOnToday,
      `按「今天」:7/15 tabindex ${before15?.tab} → ${after15?.tab}、焦點留在「今天」鈕 ${stillOnToday}`)
  },
  async inspector(mutate) {
    const gb = await open(STORY.inspector, { label: 'Inspector en-GB', args: mutate?.gbArgs ?? 'locale:en-GB', mutate })
    if (gb) {
      const dow = gb.firstDay ? new Date(`${gb.firstDay}T12:00:00`).getDay() : NaN
      check('L1', gb.headerNames[0] === 'Monday' && dow === 1, `en-GB 不傳 weekStartsOn:第一欄「${gb.headerNames[0]}」、第一格 ${gb.firstDay}(星期 ${dow})`)
    }
    const h3 = await open(STORY.inspector, { label: 'Inspector titleAs=h3', args: mutate?.titleArgs ?? 'titleAs:h3', mutate })
    if (h3) check('Q1', h3.heading === 'H3', `titleAs="h3" → 標題 ${h3.heading}`)
  },
  // 容器再矮:事件列與「+N」列不被壓扁(calendar.spec.md「每一週等高」:事件列不被壓扁;「每格筆數與「+N」」:放不下的由「+N」取代)。
  // 最小高的週 k = 1:每一格只放一列(一筆事件或「+N」),那一列 24、在格子內容框裡、沒有任何一列被裁。
  async squeeze(mutate) {
    const p = await open(STORY.launch, { label: `產品上線週 根節點 ${SQUEEZE_PX}`, mutate, squeeze: SQUEEZE_PX })
    if (!p) return
    // 先證明情境真的發生了:每週都在最小高、至少一格放不下(出現「+N」)—— 否則「列都是 24」可能只是因為格子夠高
    const atMin = p.weekHeights.length >= 5 && p.weekHeights.every((h) => near(h, SPEC.cellMin))
    const crowded = p.cellRows.filter((c) => c.hasMore)
    if (!atMin || crowded.length === 0) {
      instrumentFails.push({ cell: 'S5', detail: `情境沒成立:每週高 ${[...new Set(p.weekHeights.map((h) => h.toFixed(2)))].join(' / ')}、出現「+N」的格 ${crowded.length} 個(要每週 = ${SPEC.cellMin} 且至少一格放不下)` })
      return
    }
    const rows = p.cellRows.flatMap((c) => c.heights)
    const squashed = p.cellRows.filter((c) => !c.heights.every((h) => near(h, SPEC.row)) || c.overflows)
    check('S5', rows.length >= 3 && squashed.length === 0,
      `每週 ${SPEC.cellMin}、${crowded.length} 格出現「+N」:${rows.length} 列${squashed.length ? `,被壓扁或被裁的格 ${squashed.map((c) => `${c.day}(${c.heights.map((h) => h.toFixed(2)).join('/')}${c.overflows ? '、超出格子' : ''})`).join(' ')}` : ' 全是 24、都在格子裡'}(規格:列高 24,放不下的由「+N」取代、不壓扁也不被裁)`)
  },
  // 讀屏名稱(N1–N4):日期停靠點、今天、唯讀格、labels 覆寫
  async namesClickable(mutate) {
    const p = await open(STORY.team, { label: '團隊行事曆 讀屏名稱', mutate })
    if (!p) return
    // N1:getByRole + 名稱(exact)各找到剛好一顆 —— 量的是 Playwright 依無障礙樹算出來的名稱,不是 aria-label 屬性字串
    const expected = [
      ['今天，2026年7月15日 星期三，1 個事件', '今天(7/15,1 筆)'],
      ['2026年7月13日 星期一，2 個事件', '7/13(2 筆)'],
      ['2026年7月1日 星期三，0 個事件', '1 號(畫面「7月1日」)'],
      ['2026年8月1日 星期六，0 個事件', '溢出日 8/1'],
    ]
    const found = []
    for (const [name, what] of expected) found.push({ what, name, n: await page.getByRole('button', { name, exact: true }).count() })
    const legacy = await page.getByRole('button', { name: /^\d{4}-\d{2}-\d{2}[,，]/ }).count()
    const bad = found.filter((f) => f.n !== 1)
    check('N1', bad.length === 0 && legacy === 0,
      `日期鈕名稱:${(bad.length ? bad : found).map((f) => `${f.what}「${f.name}」×${f.n}`).join(';')};舊念法 yyyy-MM-dd 的日期鈕 ${legacy} 顆(規格:完整日期 + 筆數,今天加「今天，」)`)
    const cur = await currentDays()
    check('N2-click', cur.length === 1 && cur[0].day === '2026-07-15' && cur[0].value === 'date' && cur[0].tag === 'BUTTON',
      `可點模式 aria-current:${cur.map((c) => `${c.day} ${c.tag}=${c.value}`).join('、') || '(沒有)'}(規格:只有今天的日期鈕 = date)`)
  },
  async namesReadOnly(mutate) {
    // 內容發佈月曆:日期格唯讀、事件可點(事件方塊是 role=button,名稱由它自己的 aria-label 接進格子的名稱)
    const pub = await open(STORY.publish, { label: '內容發佈月曆 唯讀格名稱', mutate })
    if (pub) {
      const today = await cellName('2026-07-15')
      const withEvent = await cellName('2026-07-02')
      const head = '2026年7月2日 星期四，1 個事件'
      const rest = withEvent?.name?.startsWith(head) ? withEvent.name.slice(head.length) : null
      check('N3-publish', today?.ariaLabel === null && today.name === '今天，2026年7月15日 星期三，0 個事件' && today.tab === '0'
        && withEvent?.ariaLabel === null && rest !== null && rest.includes('每週電子報') && !/(^|\s)2(\s|$)/u.test(rest),
        `唯讀格名稱:7/15「${today?.name}」(aria-label ${today?.ariaLabel}、tabindex ${today?.tab});7/2「${withEvent?.name}」(aria-label ${withEvent?.ariaLabel})`
        + `(規格:沒有 aria-label;開頭日期 + 今天 + 筆數、接事件標題「每週電子報」、看得見的「2」不重念)`)
      // getByRole 也找得到同一格(Playwright 自己的名稱計算,與 Chromium 的無障礙樹互相對照)
      const byRole = await page.getByRole('gridcell', { name: '今天，2026年7月15日 星期三，0 個事件', exact: true }).count()
      check('N3-byrole', byRole === 1, `getByRole('gridcell', 今天那格的名稱) 找到 ${byRole} 格(規格 1)`)
      const cur = await currentDays()
      check('N2-readonly', cur.length === 1 && cur[0].day === '2026-07-15' && cur[0].value === 'date' && cur[0].role === 'gridcell',
        `唯讀模式 aria-current:${cur.map((c) => `${c.day} ${c.role ?? c.tag}=${c.value}`).join('、') || '(沒有)'}(規格:只有今天的格子 = date)`)
    }
    // 設計原則「唯讀的日期格與事件」:日期格唯讀、事件是唯讀的(一樣是按鈕,名稱由它自己的 aria-label 接進格子的名稱)
    const hol = await open(STORY.holiday, { label: '設計原則 唯讀格名稱', mutate })
    if (hol) {
      const c = await cellName('2026-07-03')
      const head = '2026年7月3日 星期五，1 個事件'
      const rest = c?.name?.startsWith(head) ? c.name.slice(head.length) : null
      check('N3-holiday', c?.ariaLabel === null && rest !== null && rest.includes('公司創立紀念日') && !/(^|\s)3(\s|$)/u.test(rest),
        `唯讀的事件 7/3 名稱「${c?.name}」(aria-label ${c?.ariaLabel};規格:開頭日期 + 筆數、接事件的名稱、看得見的「3」不重念)`)
      // 長條涵蓋的第 2 天:年中盤點 7/23–7/24 是一條長條、DOM 在 7/23 那格 —— 7/24 的格子名稱照樣要念到它的標題(事件版面那一包起)
      const carried = await cellName('2026-07-24')
      const head2 = '2026年7月24日 星期五，1 個事件'
      const rest2 = carried?.name?.startsWith(head2) ? carried.name.slice(head2.length) : null
      check('N3-bar', carried?.ariaLabel === null && rest2 !== null && rest2.includes('年中盤點(辦公室關閉)') && !/(^|\s)24(\s|$)/u.test(rest2),
        `長條涵蓋的第 2 天 7/24 名稱「${carried?.name}」(規格:開頭日期 + 筆數,接著念得到從 7/23 橫跨過來的「年中盤點(辦公室關閉)」、看得見的「24」不重念)`)
    }
  },
  async namesEnglish(mutate) {
    const p = await open(STORY.english, { label: '英文讀屏字串覆寫', mutate })
    if (!p) return
    const grid = await page.getByRole('grid', { name: 'Calendar, July 2026', exact: true }).count()
    const today = await page.getByRole('button', { name: 'Today, Wednesday, July 15, 2026, 0 events', exact: true }).count()
    const other = await page.getByRole('button', { name: 'Thursday, July 16, 2026, 0 events', exact: true }).count()
    const leaked = await page.evaluate(() => [document.querySelector('[role="grid"]')?.getAttribute('aria-label') ?? '',
      ...[...document.querySelectorAll('[role="grid"] [data-calendar-day]')].map((el) => el.getAttribute('aria-label') ?? '')].filter((n) => /[\u4e00-\u9fff]/u.test(n)))
    check('N4', grid === 1 && today === 1 && other === 1 && leaked.length === 0,
      `labels 覆寫:格陣「Calendar, July 2026」×${grid}、今天 ×${today}、7/16 ×${other};帶中文的名稱 ${leaked.length} 個${leaked.length ? `(例「${leaked[0]}」)` : ''}(規格:每鍵都用 consumer 給的字)`)
  },
  // ── 隱藏週末(calendar.spec.md「Cell 規則」隱藏週末【Q10(定)】、「A11y 預設」鍵盤表 hideWeekends 那幾條【AI 推導】)──
  async hideWeekends(mutate) {
    const p = await open(STORY.weekdays, { label: '客服排班(只看工作日)', mutate })
    if (p) {
      const shown = await page.evaluate(() => {
        const g = document.querySelector('[role="grid"]')
        const rows = [...g.querySelectorAll('[role="row"]')]
        const weekRows = rows.filter((r) => r.querySelector('[role="gridcell"]'))
        const dows = [...g.querySelectorAll('[data-calendar-day]')].map((d) => new Date(`${d.getAttribute('data-calendar-day')}T12:00:00`).getDay())
        return { heads: [...rows[0].querySelectorAll(':scope > [role="columnheader"]')].map((h) => h.getAttribute('aria-label')),
          perRow: weekRows.map((r) => r.querySelectorAll(':scope > [role="gridcell"]').length), weekend: dows.filter((d) => d === 0 || d === 6).length, cells: dows.length }
      })
      check('HW1', JSON.stringify(shown.heads) === JSON.stringify(zhLong.slice(1, 6)) && shown.perRow.length >= 4 && shown.perRow.every((n) => n === 5) && shown.weekend === 0,
        `zh-TW 隱藏週末:欄頭 ${shown.heads.join(' ')}、每週格數 ${[...new Set(shown.perRow)].join('/')}、${shown.cells} 格裡週六日 ${shown.weekend} 格(規格:藏週六日 → 5 欄、5 個 columnheader)`)
      // 鍵盤落點:往移動方向找最近一個看得見的日子;Home / End = 該列第一 / 最後一個看得見的
      const moves = [['2026-07-17', 'ArrowRight', '2026-07-20'], ['2026-07-20', 'ArrowLeft', '2026-07-17'], ['2026-07-15', 'Home', '2026-07-13'], ['2026-07-15', 'End', '2026-07-17']]
      const got = []
      for (const [from, key, want] of moves) {
        await page.locator(`button[data-calendar-day="${from}"]`).focus()
        await page.keyboard.press(key)
        got.push({ from, key, want, at: await page.evaluate(() => document.activeElement?.getAttribute('data-calendar-day') ?? null) })
      }
      const wrong = got.filter((g) => g.at !== g.want)
      check('HW2', wrong.length === 0, `鍵盤跳過被藏的日子:${(wrong.length ? wrong : got).map((g) => `${g.from} ${g.key} → ${g.at}(規格 ${g.want})`).join(';')}`)
      // 今天不在本月、1 號落在被藏的週末(2026-08-01 週六):Tab 停靠點落在 1 號之後第一個看得見的日子 8/3(critic 1-6)
      await page.getByRole('button', { name: '下個月', exact: true }).click()
      if (mutate?.after) await page.evaluate(mutate.after)
      const stops = await page.evaluate(() => [...document.querySelectorAll('[role="grid"] [data-calendar-day][tabindex="0"]')].map((el) => el.getAttribute('data-calendar-day')))
      check('HW3', stops.length === 1 && stops[0] === '2026-08-03', `八月(1 號是週六)的 Tab 停靠點:${stops.join('、') || '(沒有)'}(規格:1 號之後第一個看得見的日子 2026-08-03,剛好一個)`)
    }
    // 週末是週五、週六的語系(en-IL,CLDR):藏的是五六,週日起
    const il = await open(STORY.inspector, { label: 'Inspector en-IL 隱藏週末', args: mutate?.ilArgs ?? 'locale:en-IL;hideWeekends:!true', mutate })
    if (il) check('HW4', JSON.stringify(il.headerNames) === JSON.stringify(['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday']),
      `en-IL 隱藏週末:欄頭 ${il.headerNames.join(' ')}(規格:週末跟語系 → 藏週五、週六)`)
  },
  // ── 週數欄(calendar.spec.md「Cell 規則」週數欄【Q10(定)、Q10b(定)】、「間距」週數欄寬、「A11y 預設」週數欄名稱【AI 推導】)──
  async weekNumbers(mutate) {
    // WN5 標準 / 寬鬆密度各量一次(週數框與日期框同一套);WN1–WN3 只在標準密度判(字樣與欄頭不隨密度變)
    const pLg = await open(STORY.weekNumbers, { label: '生產排程(週次)寬鬆密度', mutate, density: 'lg' })
    if (pLg) judgeWeekBox('WN5-lg-zh-TW', await page.evaluate(WEEK_BOX_PROBE))
    const p = await open(STORY.weekNumbers, { label: '生產排程(週次)', mutate })
    if (p) {
      judgeWeekBox('WN5-md-zh-TW', await page.evaluate(WEEK_BOX_PROBE))
      const wn = await page.evaluate(() => {
        const g = document.querySelector('[role="grid"]')
        const rows = [...g.querySelectorAll('[role="row"]')]
        const head = rows[0].querySelector(':scope > [role="columnheader"]')
        const weekRows = rows.filter((r) => r.querySelector('[role="gridcell"]'))
        const rhs = weekRows.map((r) => r.querySelector(':scope > [role="rowheader"]'))
        const first = rhs[0], span = first?.querySelector('span')
        const range = document.createRange(); if (span) range.selectNodeContents(span)
        const t = span ? range.getBoundingClientRect() : null, c = first?.getBoundingClientRect(), b = span?.getBoundingClientRect()
        const cs = first ? getComputedStyle(first) : null
        const ref = document.createElement('span'); ref.className = 'text-fg-secondary'; document.body.appendChild(ref)
        const secondary = getComputedStyle(ref).color; ref.remove()
        const contentRight = c && cs ? c.right - parseFloat(cs.borderRightWidth) : NaN
        return { headText: head?.textContent ?? null, headW: head?.getBoundingClientRect().width ?? NaN, headFirst: rows[0].firstElementChild === head,
          widths: rhs.map((r) => r?.getBoundingClientRect().width ?? NaN), firstInRow: weekRows.every((r) => r.firstElementChild?.getAttribute('role') === 'rowheader'),
          names: rhs.map((r) => r?.getAttribute('aria-label') ?? null), texts: rhs.map((r) => r?.textContent ?? null),
          tabbable: rhs.filter((r) => r && (r.tabIndex >= 0 || r.querySelector('button, a, [tabindex]'))).length,
          digitW: t?.width ?? NaN, centerDiff: t && c ? (t.left - c.left) - (contentRight - t.right) : NaN, top: b && c ? b.top - c.top : NaN, h: b?.height ?? NaN,
          color: cs?.color ?? null, secondary, weight: cs?.fontWeight ?? null }
      })
      // 欄寬本身(= 2 × 4 + 日期框寬 + 格線)在 WN5 判;這裡只判星期列與週列讀同一個欄寬
      const sameW = wn.widths.length >= 4 && wn.widths.every((w) => near(w, wn.headW))
      check('WN1', wn.headFirst && wn.headText === '週' && sameW,
        `週數欄:欄頭「${wn.headText}」在星期列第一格 ${wn.headFirst}、欄頭寬 ${wn.headW?.toFixed(2)} / 週列 ${[...new Set(wn.widths.map((w) => w.toFixed(2)))].join('/')}`
        + `(規格:兩邊同寬 ±0.5;兩位數週數寬 ${wn.digitW?.toFixed(2)})`)
      check('WN2', wn.firstInRow && wn.tabbable === 0 && JSON.stringify(wn.texts) === JSON.stringify(['27', '28', '29', '30', '31']) && wn.names.every((n, i) => n === `第 ${27 + i} 週`),
        `週數格:每週第一格是 rowheader ${wn.firstInRow}、可聚焦 ${wn.tabbable} 個、數字 ${wn.texts.join(' ')}、名稱 ${wn.names[0]}…(規格:zh-TW 2026 年 7 月 = 第 27–31 週、不進 Tab 序列、名稱「第 N 週」)`)
      check('WN3', wn.color === wn.secondary && wn.weight === '400' && near(wn.top, SPEC.gap) && near(wn.h, SPEC.row) && Math.abs(wn.centerDiff) <= 1,
        `週數字樣:色 ${wn.color}(fg-secondary ${wn.secondary})、字重 ${wn.weight}、上邊距 ${wn.top}、高 ${wn.h}、左右差 ${wn.centerDiff?.toFixed(2)}(規格:一般字重 fg-secondary、上 4 高 24 同日期框、水平置中)`)
    }
    // 年底那一列(含 2027-01-01):第一週跟語系 —— en-GB(週一起、第一週至少 4 天)= 第 53 週、en-US(週日起、含 1/1)= 第 1 週(date-locale 週數錨點)
    for (const [tag, want] of [['en-GB', '53'], ['en-US', '1']]) {
      const q = await open(STORY.inspector, { label: `Inspector ${tag} 週數欄`, args: `locale:${tag};showWeekNumbers:!true`, mutate })
      if (!q) continue
      // en-US 的 WN5 在翻月之前量(Inspector 開在 2026 年 7 月:週數 27–31,兩位數)
      if (tag === 'en-US') judgeWeekBox('WN5-md-en-US', await page.evaluate(WEEK_BOX_PROBE))
      // 檢閱器換成英文時,箭頭名稱也一起換(calendar.anatomy.stories.tsx `ENGLISH_TOOLBAR`)
      for (let i = 0; i < 5; i++) await page.getByRole('button', { name: 'Next month', exact: true }).click()
      if (mutate?.after) await page.evaluate(mutate.after)
      const year = await page.evaluate(() => {
        const cell = document.querySelector('[role="grid"] [data-calendar-day="2027-01-01"]')
        const row = cell?.closest('[role="gridcell"]')?.parentElement
        return row ? row.querySelector(':scope > [role="rowheader"]')?.textContent ?? null : null
      })
      check(`WN4-${tag}`, year === want, `${tag} 2026 年 12 月最後一列(含 2027-01-01)週數 ${year}(規格 ${want})`)
    }
    const usLg = await open(STORY.inspector, { label: 'Inspector en-US 週數欄 寬鬆密度', args: 'locale:en-US;showWeekNumbers:!true', mutate, density: 'lg' })
    if (usLg) judgeWeekBox('WN5-lg-en-US', await page.evaluate(WEEK_BOX_PROBE))
    // ── WN6 開了週檢視:週數是按鈕、格陣的一站(calendar.spec.md「Cell 規則」週數欄第二段【Q10b(定)】、「A11y 預設」按鍵表「週數鈕」列;
    // user 2026-12-04 選「方向鍵走得到」:一週第一個看得見的日子按 ← 到週數、Enter 切週檢視、Home / End 只在日子之間,BL-004)。
    // Inspector 開在 2026 年 7 月、zh-TW 週日起:各列第一天 6/28、7/5、7/12、7/19、7/26 = 第 27–31 週
    const WN6_ARGS = 'showWeekNumbers:!true;views[0]:week;views[1]:month' // views 照日 → 週 → 月排(BL-435);開月檢視靠 Inspector 的 defaultView 預設 month
    const stopState = () => page.evaluate(() => {
      const g = document.querySelector('[role="grid"]')
      const tag = (el) => (el?.hasAttribute('data-calendar-week') ? `W${el.getAttribute('data-calendar-week')}` : el?.getAttribute('data-calendar-day') ?? null)
      return { stops: g ? [...g.querySelectorAll('[tabindex="0"]')].map(tag) : [], active: tag(document.activeElement), buttons: g?.querySelectorAll('[role="rowheader"] button[data-calendar-week]').length ?? 0 }
    })
    if (await open(STORY.inspector, { label: 'Inspector 週數欄 + 週檢視(鍵盤)', args: WN6_ARGS, mutate })) {
      const s0 = await stopState()
      const name0 = await axNameOf(`document.querySelector('[role="grid"] [role="rowheader"] button')`)
      check('WN6-btn', s0.buttons === 5 && name0 === '第 27 週，切到週檢視' && s0.stops.length === 1 && !String(s0.stops[0]).startsWith('W'),
        `週數鈕 ${s0.buttons} 顆、第一顆名稱「${name0}」、格陣 Tab 停靠點 ${s0.stops.join(' ') || '0 個'}(規格:5 顆、「第 27 週，切到週檢視」、停靠點仍只有一個且是日子)`)
      // [按鍵, 預期焦點(W = 週數鈕)];每一步也驗「Tab 停靠點剛好一個 = 焦點所在」(roving 不分裂)
      const route = [['ArrowLeft', 'W2026-07-12'], ['ArrowLeft', 'W2026-07-12'], ['ArrowDown', 'W2026-07-19'], ['ArrowUp', 'W2026-07-12'], ['ArrowRight', '2026-07-12'],
        ['ArrowLeft', 'W2026-07-12'], ['End', '2026-07-18'], ['Home', '2026-07-12'], ['ArrowRight', '2026-07-13'], ['ArrowLeft', '2026-07-12'], ['ArrowLeft', 'W2026-07-12'],
        ['Home', '2026-07-12'], ['ArrowLeft', 'W2026-07-12'], ['ArrowUp', 'W2026-07-05'], ['ArrowUp', 'W2026-06-28'], ['ArrowUp', 'W2026-06-21'], ['ArrowDown', 'W2026-06-28']]
      await page.locator('[role="grid"] [data-calendar-day="2026-07-12"]').focus()
      const bad = []
      for (const [key, want] of route) {
        await page.keyboard.press(key)
        await frames(3)
        const s = await stopState()
        if (s.active !== want || s.stops.length !== 1 || s.stops[0] !== want) bad.push(`${key} → 焦點 ${s.active}、停靠點 ${s.stops.join(' ') || '0 個'}(應 ${want})`)
      }
      check('WN6-kb', bad.length === 0, `週數鈕鍵盤 ${route.length} 步(含 6/28 那列往上換到 6 月):${bad.slice(0, 3).join(';') || '全對'}`)
    }
    // Enter 在週數鈕上 / 點週數整格 = 切到那一週的週檢視(週檢視欄頭讀屏名稱 = 完整日期)
    // 週檢視星期列每欄的 aria-label = 完整日期(月格的星期列是星期名,不含「年月日」)
    const weekShown = () => page.evaluate(() => ({
      heads: [...document.querySelectorAll('[role="grid"] [role="columnheader"][aria-label]')].map((el) => el.getAttribute('aria-label')).filter((t) => /\d+年\d+月\d+日/u.test(t)),
    }))
    const sameWeek = (heads, from, to) => heads.length === 7 && heads[0].includes(from) && heads[6].includes(to)
    if (await open(STORY.inspector, { label: 'Inspector 週數欄 + 週檢視(Enter)', args: WN6_ARGS, mutate })) {
      await page.locator('[role="grid"] [data-calendar-day="2026-07-12"]').focus()
      await page.keyboard.press('ArrowLeft'); await frames(3)
      await page.keyboard.press('Enter'); await frames(6)
      const w = await weekShown()
      check('WN6-enter', sameWeek(w.heads, '2026年7月12日', '2026年7月18日'), `週數鈕按 Enter:欄頭 ${w.heads[0] ?? '無'} … ${w.heads[w.heads.length - 1] ?? '無'}(${w.heads.length} 欄;規格:切到 7/12–7/18 的週檢視)`)
    }
    if (await open(STORY.inspector, { label: 'Inspector 週數欄 + 週檢視(點整格)', args: WN6_ARGS, mutate })) {
      // 點週數格的空白處(格子下緣往上 6,在週數鈕之外):目標是整格,同日期格「命中區」
      const at = await page.evaluate(() => {
        // 第 4 列(7/19 那一週)的週數格;依列序找、不靠週數鈕的屬性(突變拿掉屬性時量具仍找得到格子)
        const rh = document.querySelectorAll('[role="grid"] [role="rowheader"]')[3]
        const r = rh?.getBoundingClientRect(), b = rh?.firstElementChild?.getBoundingClientRect()
        return r && b ? { x: r.left + r.width / 2, y: r.bottom - 6, outside: r.bottom - 6 > b.bottom } : null
      })
      if (!at?.outside) instrumentFails.push({ cell: 'WN6-cell', detail: `週數格下緣不在週數鈕之外(${JSON.stringify(at)})` })
      else {
        await page.mouse.click(at.x, at.y); await frames(6)
        const w = await weekShown()
        check('WN6-cell', sameWeek(w.heads, '2026年7月19日', '2026年7月25日'), `點週數格空白處:欄頭 ${w.heads[0] ?? '無'} … ${w.heads[w.heads.length - 1] ?? '無'}(規格:切到 7/19–7/25 的週檢視)`)
      }
    }
  },
  // ── 產品自己數的週數(calendar.spec.md「Cell 規則」週數欄 `getWeekNumber`【WEEKNUM-CUSTOM】、「間距」週數欄寬列)──
  async weekNumberCustom(mutate) {
    const cases = [['md', 5], ['md', 98], ['md', 312], ['md', 1024], ['lg', 1024], ['font20', 1024]]
    for (const [mode, first] of cases) {
      const id = `WC-${mode}-${first}`
      const p = await open(STORY.weekNumbers, { label: `生產排程 第一列 = 第 ${first} 週(${mode})`, args: `firstRowWeek:${first}`, mutate, density: mode === 'lg' ? 'lg' : 'md', rootFont: mode === 'font20' ? 20 : null })
      if (!p) continue
      const w = await page.evaluate(() => {
        const rows = [...document.querySelectorAll('[role="grid"] [role="row"]')]
        const weekRows = rows.filter((row) => row.querySelector('[role="gridcell"]'))
        const plainDay = [...document.querySelectorAll('[role="grid"] [data-calendar-day]')].find((el) => /^\d\d$/u.test(el.textContent.trim()) && !el.hasAttribute('aria-current'))
        return {
          headW: rows[0].firstElementChild.getBoundingClientRect().width, dayBoxW: plainDay?.getBoundingClientRect().width ?? NaN,
          rows: weekRows.map((row) => {
            const rh = row.querySelector(':scope > [role="rowheader"]'), box = rh.firstElementChild
            const range = document.createRange(); range.selectNodeContents(box)
            const h = rh.getBoundingClientRect(), b = box.getBoundingClientRect(), t = range.getBoundingClientRect()
            return { text: rh.textContent, name: rh.getAttribute('aria-label'), w: h.width, textW: t.width, padL: t.left - b.left, padR: b.right - t.right,
              toLine: h.right - parseFloat(getComputedStyle(rh).borderRightWidth) - t.right, center: (t.left - h.left) - (h.right - parseFloat(getComputedStyle(rh).borderRightWidth) - t.right) }
          }),
        }
      })
      const want = w.rows.map((_, i) => first + i)
      const longest = Math.max(...w.rows.map((row) => row.textW))
      const wantCol = String(Math.max(...want)).length <= 2 ? 2 * SPEC.gap + w.dayBoxW + SPEC.line : 2 * SPEC.gap + 2 * SPEC.inset + longest + SPEC.line
      const numbers = w.rows.length === 5 && w.rows.every((row, i) => row.text === String(want[i]) && row.name === `第 ${want[i]} 週`)
      const width = w.rows.every((row) => near(row.w, w.headW) && near(row.w, wantCol, 1))
      const inside = w.rows.every((row) => row.padL >= 3.5 && row.padR >= 3.5 && row.toLine >= SPEC.gap && Math.abs(row.center) <= 0.5)
      check(id, numbers && width && inside,
        `週數 ${w.rows.map((row) => row.text).join(' ')}、名稱「${w.rows[0]?.name}」…;欄頭寬 ${fmtPx(w.headW)} / 週列 ${[...new Set(w.rows.map((row) => fmtPx(row.w)))].join('/')}(規格 ${fmtPx(wantCol)});`
        + `最長的字寬 ${fmtPx(longest)}、字離框 左 ${fmtPx(Math.min(...w.rows.map((row) => row.padL)))} / 右 ${fmtPx(Math.min(...w.rows.map((row) => row.padR)))}、離右格線最少 ${fmtPx(Math.min(...w.rows.map((row) => row.toLine)))}、`
        + `左右差最大 ${fmtPx(Math.max(...w.rows.map((row) => Math.abs(row.center))))}(規格:數字照產品給的、兩邊同寬、字不出框、置中)`)
    }
    // 週數是編號不是數量:四位數的讀屏名稱跟畫面一樣不加千分位逗號(週數格由上面 WC-*-1024 的名稱判,按鈕在這裡)
    if (await open(STORY.weekNumbers, { label: '生產排程 第一列 = 第 1024 週 + 週檢視', args: 'firstRowWeek:1024;weekView:!true', mutate })) {
      const w = await page.evaluate(() => [...document.querySelectorAll('[role="grid"] [role="row"] > [role="rowheader"]')].map((rh) => ({ text: rh.textContent, name: rh.querySelector('button')?.getAttribute('aria-label') ?? null })))
      check('WC-button-1024', w.length === 5 && w.every((row, i) => row.text === String(1024 + i) && row.name === `第 ${1024 + i} 週，切到週檢視`),
        `週數鈕名稱 ${w.map((row) => row.name).join(' / ')}(規格:「第 1024 週，切到週檢視」…,不加逗號)`)
    }
    if (await open(STORY.inspector, { label: 'Inspector 從開工那一週起累計 + 週檢視', args: 'showWeekNumbers:!true;getWeekNumber:sinceOpening;views[0]:week;views[1]:month', mutate })) {
      const names = await page.evaluate(() => [...document.querySelectorAll('[role="grid"] [role="rowheader"] button')].map((el) => el.getAttribute('aria-label')))
      await page.locator('[role="grid"] [data-calendar-day="2026-07-12"]').focus()
      await page.keyboard.press('ArrowLeft'); await frames(3)
      await page.keyboard.press('Enter'); await frames(6)
      const heads = await page.evaluate(() => [...document.querySelectorAll('[role="grid"] [role="columnheader"][aria-label]')].map((el) => el.getAttribute('aria-label')))
      check('WC-inspector', names.length === 5 && names[2] === '第 312 週，切到週檢視' && heads.some((t) => t.includes('2026年7月12日')) && heads.some((t) => t.includes('2026年7月18日')),
        `週數鈕 ${names.join(' / ')};7/12 按 ← 再按 Enter → ${heads.find((t) => /年\d+月/u.test(t)) ?? '沒切'}(規格:7/12 那一週 = 第 312 週、切到 7/12–7/18)`)
    }
  },
  // ── 載入中(calendar.spec.md「狀態與邊界案例」載入中【Q11(定);一條 / 仍可操作 / 名稱不念筆數 = AI 推導】)──
  async loading(mutate) {
    const p = await open(STORY.loading, { label: '切換月份時載入', mutate })
    if (!p) return
    const ld = await page.evaluate(() => {
      const g = document.querySelector('[role="grid"]')
      const cells = [...g.querySelectorAll('[role="gridcell"]')]
      const bad = cells.filter((cell) => {
        const kids = [...(cell.children[1]?.children ?? [])]
        return !(kids.length === 1 && Math.abs(kids[0].getBoundingClientRect().height - 24) <= 0.5 && kids[0].closest('[aria-hidden="true"]') && !cell.querySelector('[data-calendar-tile]'))
      }).map((cell) => cell.querySelector('[data-calendar-day]')?.getAttribute('data-calendar-day'))
      return { busy: g.getAttribute('aria-busy'), cells: cells.length, bad }
    })
    check('LD1', ld.busy === 'true', `載入中格陣 aria-busy=${ld.busy}(規格 true)`)
    check('LD2', ld.cells >= 28 && ld.bad.length === 0, `${ld.cells} 格裡事件區不是「剛好一條高 24、aria-hidden 的骨架、沒有事件列」的:${ld.bad.slice(0, 5).join('、') || '0 格'}`)
    const today = await page.getByRole('button', { name: '今天，2026年7月15日 星期三', exact: true }).count()
    const counted = await page.getByRole('button', { name: /個事件/ }).count()
    check('LD3', today === 1 && counted === 0, `載入中日期名稱:今天「今天，2026年7月15日 星期三」×${today}、念到筆數的日期鈕 ${counted} 顆(規格:載入中不念筆數)`)
    // 點格內空白(骨架下方)仍會在這一天新增:示範殼的 onDateClick 開「新增事件」對話框
    const at = await page.evaluate(() => {
      const cell = document.querySelector('[role="grid"] button[data-calendar-day="2026-07-22"]')?.closest('[role="gridcell"]')
      const b = cell?.getBoundingClientRect()
      return b ? { x: b.left + b.width / 2, y: b.bottom - 8 } : null
    })
    if (!at) { check('LD4', false, '找不到 7/22 的格子'); return }
    await page.mouse.click(at.x, at.y)
    const opened = await page.getByRole('dialog', { name: '新增事件' }).waitFor({ state: 'visible', timeout: 3000 }).then(() => true, () => false)
    check('LD4', opened, `載入中點 7/22 格內空白:「新增事件」對話框 ${opened ? '打開了' : '沒打開'}(規格:載入中仍可點空白新增)`)
    if (opened) await page.keyboard.press('Escape')
  },
  // ── 窄寬度(calendar.spec.md「窄寬度」【Q8(定)、總帳更正 #8;門檻 60 = AI 推導】)──
  async narrow(mutate) {
    const p = await open(STORY.narrow, { label: '窄視窗(分割畫面)', mutate })
    if (!p) return
    const look = () => page.evaluate(() => {
      const g = document.querySelector('[role="grid"]')
      return { col: g.querySelector('[role="gridcell"]').getBoundingClientRect().width, heads: [...g.querySelectorAll('[role="columnheader"]')].map((h) => h.textContent),
        firsts: [...g.querySelectorAll('[data-calendar-day$="-01"]')].map((d) => d.textContent) }
    })
    const start = await look()
    const todayName = await page.getByRole('button', { name: '今天，2026年7月15日 星期三，0 個事件', exact: true }).count()
    check('NW1', start.col > NARROW_MAX && start.heads.every((h) => [...h].length > 1) && start.firsts.length >= 1 && start.firsts.every((t) => t === '1') && todayName === 1,
      `窄視窗欄寬 ${start.col.toFixed(2)}:星期「${start.heads.join(' ')}」、1 號「${start.firsts.join(' / ')}」、今天的讀屏名稱照舊 ×${todayName}(規格:欄寬 > ${NARROW_MAX} 星期照寫、放不下「7月1日」就只寫「1」,名稱不受影響)`)
    // 掃 40 個欄寬(根節點寬 = 7 × 欄寬 + 左右外框 2),每個寬度先等 3 幀再連看 6 幀:狀態不得來回跳,而且星期、1 號各在自己的那一格切
    const sweep = await page.evaluate(async ({ cols, samples }) => {
      const g = document.querySelector('[role="grid"]'), root = g.parentElement
      const frame = () => new Promise((r) => requestAnimationFrame(() => r()))
      const state = () => {
        const heads = [...g.querySelectorAll('[role="columnheader"]')].map((h) => h.textContent)
        const firsts = [...g.querySelectorAll('[data-calendar-day$="-01"]')].map((d) => d.textContent)
        const narrowHead = heads.every((h) => [...h].length === 1), wideHead = heads.every((h) => [...h].length > 1)
        const narrowFirst = firsts.every((t) => t === '1'), wideFirst = firsts.every((t) => t !== '1')
        return { col: +g.querySelector('[role="gridcell"]').getBoundingClientRect().width.toFixed(3),
          narrow: narrowHead ? true : wideHead ? false : null, bare: narrowFirst ? true : wideFirst ? false : null, key: `${heads.join('')}|${firsts.join('/')}` }
      }
      const out = []
      // 格子區左右框線寬照頁面實量(有框 1 + 1;這一則貼邊不加框 = 0),不寫死 2 —— 寫死時不加框的欄寬會多 2/7,門檻 60 被量成 60.29、切換點錯成 60
      const cs = getComputedStyle(g), frameX = parseFloat(cs.borderLeftWidth) + parseFloat(cs.borderRightWidth)
      for (const col of cols) {
        root.style.width = `${7 * col + frameX}px`
        for (let i = 0; i < 3; i++) await frame()
        const seen = []
        for (let i = 0; i < samples; i++) { await frame(); seen.push(state()) }
        out.push({ target: col, seen })
      }
      return out
    }, { cols: SWEEP_COLS, samples: SWEEP_SAMPLES })
    const unstable = sweep.filter((w) => new Set(w.seen.map((x) => `${x.key}@${x.col}`)).size > 1)
    const wrong = sweep.filter((w) => w.seen.some((x) => x.narrow === null || x.narrow !== (x.col <= NARROW_MAX)))
    const flipsOf = (key) => sweep.filter((w, i) => i > 0 && w.seen[0][key] !== sweep[i - 1].seen[0][key]).map((w) => w.target)
    const flips = flipsOf('narrow'), firstFlips = flipsOf('bare')
    // 1 號寫月份要多寬,由頁面現量:畫面上最寬的那個 1 號的字(DOM 盒,跟日期框同字型字重)+ 框左右內距 8 × 2 + 格子左右內距 4 × 2 + 格線 1
    const firstMin = Math.ceil(await page.evaluate(() => {
      const s = document.createElement('span'), day = getComputedStyle(document.querySelector('[data-calendar-day]'))
      s.style.cssText = `position:absolute;white-space:nowrap;visibility:hidden;font:${day.font}`
      document.body.append(s)
      const widest = Math.max(...[...document.querySelectorAll('[data-calendar-day$="-01"]')].map((d) => { s.textContent = `${Number(d.getAttribute('data-calendar-day').slice(5, 7))}月1日`; return s.getBoundingClientRect().width }))
      s.remove()
      return widest
    }) + 25)
    check('NW2', unstable.length === 0 && wrong.length === 0 && flips.length === 1 && flips[0] === NARROW_MAX + 1 && sweep.every((w) => w.seen.every((x) => x.bare !== null)) && firstFlips.length === 1 && Math.abs(firstFlips[0] - firstMin) <= 1,
      `掃 ${sweep.length} 個欄寬(${SWEEP_COLS[0]}–${SWEEP_COLS.at(-1)}):連看 ${SWEEP_SAMPLES} 幀有變動的寬度 ${unstable.map((w) => w.target).join('、') || '0 個'}、`
      + `狀態與欄寬不符 ${wrong.map((w) => `${w.target}(${w.seen.map((x) => `${x.col}:${x.narrow}`).join(',')})`).slice(0, 3).join(';') || '0 個'}、切換點 ${flips.join('、') || '(沒有)'}`
      + `;1 號寫月份的切換點 ${firstFlips.join('、') || '(沒有)'}(量到要 ${firstMin})`
      + `(規格:只看欄寬,≤ ${NARROW_MAX} 星期縮一字、${NARROW_MAX + 1} 起寬,只切一次、不來回跳)`)
    // NW3 掛載當下祖先在縮放(Dialog / Popover 開場 zoom-in-95):欄寬 MOUNT_SCALE_COL(> 門檻 = 寬)在 scale(MOUNT_SCALE) 下重新掛載,
    // 縮放留幾幀(ResizeObserver 第一次回報落在縮放期間,同開場動畫)再拿掉 → 狀態必須是寬版。縮放拿掉後版面尺寸沒變、觀察者不會再叫,
    // 所以量畫面寬的實作會一直卡在窄版。前提先量(量不到 = 儀器失效,不是產品裁決):真的重新掛載(新的格陣節點)、
    // 掛載那一刻格陣的畫面寬 / 版面寬 ≈ MOUNT_SCALE、日期格畫面寬 ≤ 門檻(量畫面寬的實作在這裡一定讀成窄)。
    const mounted = await page.evaluate(async ({ storyId, col, scale }) => {
      const frame = () => new Promise((r) => requestAnimationFrame(() => r()))
      const channel = window.__STORYBOOK_ADDONS_CHANNEL__
      if (!channel) return { missing: 'window.__STORYBOOK_ADDONS_CHANNEL__(Storybook 預覽的頻道)' }
      const host = document.querySelector('#storybook-root')
      const before = document.querySelector('[role="grid"]')
      if (!host || !before) return { missing: '#storybook-root 或格陣' }
      // 欄寬寫在樣式表(重新掛載後的新根節點也吃得到),不寫在舊根節點的 style
      const sheet = document.createElement('style')
      const gcs = getComputedStyle(before), frameX = parseFloat(gcs.borderLeftWidth) + parseFloat(gcs.borderRightWidth) // 格子區左右框線(同 NW2,照實量)
      sheet.textContent = `:has(> [role="grid"] [data-calendar-day]) { width: ${7 * col + frameX}px !important; }`
      document.head.append(sheet)
      host.style.transformOrigin = '0 0'
      host.style.transform = `scale(${scale})`
      for (let i = 0; i < 3; i++) await frame()
      const atMount = new Promise((resolve) => {
        const mo = new MutationObserver(() => {
          const g = document.querySelector('[role="grid"]'), cell = g?.querySelector('[role="gridcell"]')
          if (!g || g === before || !cell) return
          mo.disconnect()
          resolve({ ratio: g.getBoundingClientRect().width / g.offsetWidth, cellVisual: cell.getBoundingClientRect().width })
        })
        mo.observe(document.body, { subtree: true, childList: true })
        setTimeout(() => { mo.disconnect(); resolve(null) }, 5000)
      })
      channel.emit('forceRemount', { storyId })
      const at = await atMount
      for (let i = 0; i < 6; i++) await frame()
      host.style.transform = ''
      host.style.transformOrigin = ''
      for (let i = 0; i < 10; i++) await frame()
      const g = document.querySelector('[role="grid"]')
      const heads = [...g.querySelectorAll('[role="columnheader"]')].map((h) => h.textContent)
      const firsts = [...g.querySelectorAll('[data-calendar-day$="-01"]')].map((d) => d.textContent)
      const narrow = heads.every((h) => [...h].length === 1) ? true : heads.every((h) => [...h].length > 1) ? false : null
      const result = { remounted: g !== before, at, col: g.querySelector('[role="gridcell"]').getBoundingClientRect().width, heads, firsts, narrow }
      sheet.remove()
      return result
    }, { storyId: STORY.narrow, col: MOUNT_SCALE_COL, scale: MOUNT_SCALE })
    if (mounted.missing) { instrumentFails.push({ cell: 'NW3', detail: `頁面上沒有 ${mounted.missing}` }); return }
    if (!mounted.remounted || !mounted.at || !near(mounted.at.ratio, MOUNT_SCALE, 0.01) || !(mounted.at.cellVisual <= NARROW_MAX)) {
      instrumentFails.push({ cell: 'NW3', detail: `前提沒成立:重新掛載 ${mounted.remounted}、掛載時畫面寬 / 版面寬 ${mounted.at?.ratio?.toFixed(3) ?? '(沒等到新格陣)'}`
        + `(要 ${MOUNT_SCALE})、日期格畫面寬 ${mounted.at?.cellVisual?.toFixed(2) ?? '-'}(要 ≤ ${NARROW_MAX})` })
      return
    }
    check('NW3', near(mounted.col, MOUNT_SCALE_COL) && mounted.narrow === false,
      `欄寬 ${mounted.col.toFixed(2)} 在 scale(${MOUNT_SCALE}) 下掛載(當下畫面寬 ${mounted.at.cellVisual.toFixed(2)}、比例 ${mounted.at.ratio.toFixed(3)}),拿掉縮放後:`
      + `星期「${mounted.heads.join(' ')}」、1 號「${mounted.firsts.join(' / ')}」→ ${mounted.narrow === false ? '寬版' : mounted.narrow ? '窄版' : '混雜'}`
      + `(規格:斷點看版面上的欄寬,${MOUNT_SCALE_COL} > ${NARROW_MAX} = 寬版,掛載時祖先縮放不得讓它變窄)`)
  },
  // ── 跨日長條(calendar.spec.md「跨日長條」【C1、Q3(定)】、Cell 規則「命中區」【Q6(定)、總帳更正 #3】、「A11y 預設」格內那段)──
  // B1 團隊行事曆「Alex 休假」7/20–7/22 是一個元素,左緣 = 7/20 內容左緣、右緣 = 7/22 內容右緣(≈ 3 欄);
  // B4 點長條第 3 天(7/22)那一段:命中長條、開的是這個事件(內建詳情,浮層名稱 = 事件標題)、不會開「新增事件」;
  //    點單筆唯讀的公司假日(7/3):一樣開它的詳情、沒有「新增事件」;B6 從長條涵蓋的第 2 天(7/21)按 F2,焦點落在同一條長條上(DOM 在第 1 天那格)。
  async bars(mutate) {
    const p = await open(STORY.team, { label: '團隊行事曆 跨日長條', mutate })
    if (!p) return
    const geo = await page.evaluate(() => {
      const g = document.querySelector('[role="grid"]')
      const r = (el) => el.getBoundingClientRect()
      const cell = (iso) => g.querySelector(`[data-calendar-day="${iso}"]`)?.closest('[role="gridcell"]')
      const els = [...g.querySelectorAll('[data-calendar-covers]')].filter((el) => el.textContent.trim() === 'Alex 休假')
      const c0 = cell('2026-07-20'), c2 = cell('2026-07-22'), hol = [...g.querySelectorAll('[data-calendar-covers]')].find((el) => el.textContent.trim() === '公司創立紀念日')
      if (!els[0] || !c0 || !c2 || !hol) return null
      const b = r(els[0]), cs0 = getComputedStyle(c0), cs2 = getComputedStyle(c2), r2 = r(c2), h = r(hol)
      const at = { x: (r2.left + r2.right) / 2, y: b.top + b.height / 2 }
      const hit = document.elementFromPoint(at.x, at.y)
      return { count: els.length, left: b.left, right: b.right, colW: r(c0).width,
        expLeft: r(c0).left + parseFloat(cs0.borderLeftWidth) + parseFloat(cs0.paddingLeft), expRight: r2.right - parseFloat(cs2.borderRightWidth) - parseFloat(cs2.paddingRight),
        at, hitIsBar: Boolean(hit && els[0].contains(hit)), hitWhat: hit ? `${hit.tagName}[${hit.getAttribute('role') ?? ''}]` : null,
        holiday: { x: (h.left + h.right) / 2, y: h.top + h.height / 2 } }
    })
    if (!geo) { instrumentFails.push({ cell: 'B1', detail: '團隊行事曆找不到「Alex 休假」長條、7/20 / 7/22 的格子或公司假日(範例資料改了?)' }); return }
    check('B1', geo.count === 1 && near(geo.left, geo.expLeft) && near(geo.right, geo.expRight),
      `「Alex 休假」${geo.count} 個元素、左緣 ${geo.left.toFixed(2)} / 右緣 ${geo.right.toFixed(2)}(規格:一個元素,從 7/20 內容左緣 ${geo.expLeft.toFixed(2)} 畫到 7/22 內容右緣 ${geo.expRight.toFixed(2)};一欄 ${geo.colW.toFixed(2)})`)
    // 點擊:真的滑鼠點在 7/22 那一段的正中(不是程式化 click —— 量的是命中與冒泡)
    const newEvent = () => page.getByRole('dialog', { name: '新增事件' }).count()
    // 開的是這個事件 = 名字是「Alex 休假」的詳情浮層(2026-11-26 起示範殼用內建詳情 eventDetail,浮層名稱 = 事件標題;改前是示範殼自己的浮層、內文寫「7 月 20 日 – 7 月 22 日 · 全天」)
    const eventPopover = () => page.getByRole('dialog', { name: 'Alex 休假' }).count()
    const settle = () => page.evaluate(() => new Promise((res) => { let n = 0; const f = () => (++n >= 10 ? res() : requestAnimationFrame(f)); requestAnimationFrame(f) }))
    await page.mouse.click(geo.at.x, geo.at.y)
    await page.getByRole('dialog').first().waitFor({ state: 'visible', timeout: 3000 }).catch(() => {})
    await settle()
    const barResult = { popover: await eventPopover(), create: await newEvent() }
    check('B4-bar', geo.hitIsBar && barResult.popover === 1 && barResult.create === 0,
      `點「Alex 休假」7/22 那一段:命中 ${geo.hitIsBar ? '長條' : geo.hitWhat}、事件浮層 ${barResult.popover} 個、「新增事件」${barResult.create} 個(規格:開這個事件、阻止冒泡,不會在 7/20 或 7/22 新增)`)
    // 關掉剛開的(對照組可能兩個都開了),對話框 / 浮層都不在了再點下一個
    if (!(await closeLayers())) { instrumentFails.push({ cell: 'B4-readonly', detail: '按 Esc 後對話框 / 浮層收不掉,量不到點單筆唯讀的公司假日' }); return }
    await page.mouse.click(geo.holiday.x, geo.holiday.y)
    const ro = await readDetail()
    check('B4-readonly', ro.details === 1 && ro.name === '公司創立紀念日' && ro.create === 0,
      `點單筆唯讀的「公司創立紀念日」:詳情 ${ro.details} 個${ro.name === null ? '' : `「${ro.name}」`}、「新增事件」${ro.create} 個(規格:跟別筆一樣開這個事件的詳情,不會在 7/3 新增)`)
    if (!(await closeLayers())) { instrumentFails.push({ cell: 'B6', detail: '按 Esc 後詳情收不掉,量不到 F2 進格' }); return }
    // F2 從長條涵蓋的第 2 天進格
    await page.locator('button[data-calendar-day="2026-07-21"]').focus()
    await page.keyboard.press('F2')
    const f2 = await page.evaluate(() => {
      const a = document.activeElement
      return { tile: Boolean(a?.hasAttribute('data-calendar-tile')), title: a?.textContent?.trim() ?? null, at: a?.getAttribute('data-calendar-day') ?? null }
    })
    check('B6', f2.tile && f2.title === 'Alex 休假', `7/21 按 F2:焦點在 ${f2.tile ? `事件「${f2.title}」` : `日期 ${f2.at}`}(規格:從長條涵蓋的每一天進格都走得到它)`)
  },
  // ── 格子的滑過與格內鍵盤(calendar.spec.md「Cell 規則」滑過條【CELL-HOVER(定)】與命中區表、「跨日長條」滑過 / 點擊 / 焦點條、「A11y 預設」格內那段;
  //    2026-11-25 格內互動那一包、2026-11-26 格子的滑過底色拿掉)。團隊行事曆:「Alex 休假」7/20–7/22 一條長條(DOM 在 7/20)、7/3 單筆唯讀的「公司創立紀念日」。
  // HV1 格子底色不變:指標在 7/3 格內空白處、長條 7/20 / 7/21 / 7/22 三段正中、唯讀的「公司創立紀念日」上 —— 每一次整個格陣每一格的底色
  //     都等於指標在格陣外時的底色。前提(每一點各量):指標真的在那裡(該點的目標元素 :hover 成立)—— 指標不在就量不出「變不變」,記儀器失效;
  //     「量得到變色」由 MUTANTS 的對照組證明(注入格子的滑過底色 → 必紅)。
  // HV2 空白處游標是手形:7/3 格內空白處命中的元素在 7/3 那一格裡、不在任何事件 / 按鈕裡,它的游標 = pointer;日期鈕的游標也是 pointer
  //     (命中區表:格內空白與日期鈕點了都在這天新增 → 手形,hit-area-canonical.md 滑過原則一-3);事件自己的手形由 AP7 / NE3 / RO1 量。
  // HV3 點擊落在指標底下那天:真滑鼠點 7/22 格子的內距(長條 DOM 所在的是 7/20),開「新增事件」、日期欄 = 2026/07/22
  //    (示範殼 onDateClick 把那一天帶進 DatePicker,DatePicker 預設顯示 YYYY/MM/DD,date-picker.tsx formatDate);前提:那一點命中的就是 7/22 格子本身。
  // E4  7/21 F2 進到長條後的焦點框往外(outline-offset > 0);
  // KE1 7/21 F2 進長條 → Esc → 焦點回 7/21 的日期鈕(不是長條 DOM 所在的 7/20);KE2 7/22 F2 進格 → 再 F2 → 回 7/22;
  // KE3 真滑鼠點長條 7/22 那段(示範殼開事件浮層)→ Esc 關浮層、焦點還給長條 → 再 Esc → 回 7/22(滑鼠進格那一天 = 按下去的那一段)。
  async interaction(mutate) {
    const p = await open(STORY.team, { label: '團隊行事曆 滑過與格內鍵盤', mutate })
    if (!p) return
    await page.mouse.move(0, 0)
    await frames()
    // 每一格的底色(依日子);rest = 指標在格陣外時的那一份
    const cellBgs = () => page.evaluate(() => {
      const stopOf = (c) => (c.matches('[data-calendar-day]') ? c : c.querySelector('[data-calendar-day]'))
      return Object.fromEntries([...document.querySelectorAll('[role="grid"] [role="gridcell"]')]
        .map((c) => [stopOf(c)?.getAttribute('data-calendar-day') ?? '?', getComputedStyle(c).backgroundColor]))
    })
    const rest = await cellBgs()
    const geo = await page.evaluate(() => {
      const g = document.querySelector('[role="grid"]')
      const cell = (iso) => g.querySelector(`[data-calendar-day="${iso}"]`)?.closest('[role="gridcell"]')?.getBoundingClientRect()
      const piece = (title) => [...g.querySelectorAll('[data-calendar-covers]')].find((el) => el.textContent.trim() === title)?.getBoundingClientRect()
      const bar = piece('Alex 休假'), hol = piece('公司創立紀念日'), c3 = cell('2026-07-03'), c22 = cell('2026-07-22')
      const days = ['2026-07-20', '2026-07-21', '2026-07-22'].map((iso) => ({ iso, c: cell(iso) }))
      if (!bar || !hol || !c3 || !c22 || days.some((d) => !d.c)) return null
      // 格子內距裡的一點(格子四邊內距 4、右 / 下格線 1;右下角往內 3 = 內距的正中)—— 不在任何事件列、按鈕或「+N」上
      return { days: days.map(({ iso, c }) => ({ iso, x: (c.left + c.right) / 2, y: bar.top + bar.height / 2 })),
        holiday: { x: (hol.left + hol.right) / 2, y: hol.top + hol.height / 2 }, blank3: { x: c3.right - 3, y: c3.bottom - 3 }, pad22: { x: c22.right - 3, y: c22.bottom - 3 } }
    })
    if (!geo) { instrumentFails.push({ cell: 'HV1', detail: '團隊行事曆找不到「Alex 休假」長條、公司創立紀念日或 7/3、7/20–7/22 的格子(範例資料改了?)' }); return }
    // 指標所在點:命中的元素、它在哪一天的格子裡、是不是格子本身 / 在事件或按鈕裡、游標,以及「預期的目標」:hover 成立沒有
    const probe = ({ x, y }, expect) => page.evaluate(({ x, y, expect }) => {
      const stopOf = (c) => (c?.matches('[data-calendar-day]') ? c : c?.querySelector('[data-calendar-day]'))
      const hit = document.elementFromPoint(x, y)
      const cell = hit?.closest('[role="gridcell"]')
      const g = document.querySelector('[role="grid"]')
      const target = expect.title
        ? [...g.querySelectorAll('[data-calendar-covers]')].find((el) => el.textContent.trim() === expect.title && el.getBoundingClientRect().left <= x && x <= el.getBoundingClientRect().right)
        : g.querySelector(`[data-calendar-day="${expect.day}"]`)?.closest('[role="gridcell"]')
      return { day: stopOf(cell)?.getAttribute('data-calendar-day') ?? null, isCell: hit === cell, inPiece: Boolean(hit?.closest('[data-calendar-covers], button, [role="button"]')),
        cursor: hit ? getComputedStyle(hit).cursor : null, hovered: Boolean(target?.matches(':hover')) }
    }, { x, y, expect })
    const spots = [{ label: '7/3 格內空白處', at: geo.blank3, expect: { day: '2026-07-03' } },
      ...geo.days.map((d) => ({ label: `「Alex 休假」${d.iso.slice(5)} 那段`, at: d, expect: { title: 'Alex 休假' } })),
      { label: '唯讀的「公司創立紀念日」', at: geo.holiday, expect: { title: '公司創立紀念日' } }]
    const changed = []
    for (const s of spots) {
      await page.mouse.move(s.at.x, s.at.y)
      await frames()
      const pr = await probe(s.at, s.expect)
      if (!pr.hovered) { instrumentFails.push({ cell: 'HV1', detail: `前提沒成立:指標移到${s.label},那個目標的 :hover 不成立 —— 指標不在那裡就量不出格子變不變` }); continue }
      const now = await cellBgs()
      changed.push({ label: s.label, diff: Object.keys(rest).filter((d) => now[d] !== rest[d]).map((d) => `${d.slice(5)} ${rest[d]} → ${now[d]}`) })
    }
    if (changed.length === spots.length) check('HV1', changed.every((c) => c.diff.length === 0),
      `指標在 ${changed.map((c) => `${c.label} → 底色變了 ${c.diff.join('、') || '0 格'}`).join(';')}(規格:日期格滑過不變色【CELL-HOVER(定)】)`)
    // HV2 空白處與日期鈕的游標
    await page.mouse.move(geo.blank3.x, geo.blank3.y)
    await frames()
    const blank = await probe(geo.blank3, { day: '2026-07-03' })
    const dayCursor = await page.evaluate(() => { const b = document.querySelector('[role="grid"] button[data-calendar-day="2026-07-03"]'); return b ? getComputedStyle(b).cursor : null })
    if (blank.day !== '2026-07-03' || blank.inPiece) instrumentFails.push({ cell: 'HV2', detail: `前提沒成立:7/3 格內空白處那一點命中的在 ${blank.day ?? '(格陣外)'}${blank.inPiece ? '的事件 / 按鈕裡' : ''} —— 量的不是格子空白處` })
    else check('HV2', blank.cursor === 'pointer' && dayCursor === 'pointer',
      `7/3 格內空白處游標 ${blank.cursor}、日期鈕游標 ${dayCursor}(規格:點了都在這天新增 → 手形 pointer)`)
    await page.mouse.move(0, 0)
    await frames()
    // 格內鍵盤:焦點所在的是不是長條、在哪一天的日期停靠點、焦點框
    const active = () => page.evaluate(() => {
      const a = document.activeElement
      const cs = a ? getComputedStyle(a) : null
      return { tile: Boolean(a?.hasAttribute('data-calendar-tile')), title: a?.textContent?.trim() ?? null, day: a?.getAttribute('data-calendar-day') ?? null,
        ring: cs ? { offset: parseFloat(cs.outlineOffset), width: parseFloat(cs.outlineWidth), style: cs.outlineStyle } : null }
    })
    const where = (a) => a.day ?? (a.tile ? `事件「${a.title}」` : '(格陣外)')
    await page.locator('button[data-calendar-day="2026-07-21"]').focus()
    await page.keyboard.press('F2')
    const in21 = await active()
    if (!(in21.tile && in21.title === 'Alex 休假')) {
      instrumentFails.push({ cell: 'KE1', detail: `7/21 按 F2 焦點沒落在「Alex 休假」(在 ${where(in21)})—— 進不了格就量不到出格(B6 那一格會紅)` })
    } else {
      const r = in21.ring
      check('E4', Boolean(r) && r.style !== 'none' && r.width > 0 && r.offset > 0, `F2 進到長條後焦點框:${r?.style} ${r?.width}px、offset ${r?.offset}px(規格:往外 = offset > 0,畫在整段上)`)
      await page.keyboard.press('Escape')
      const back = await active()
      check('KE1', back.day === '2026-07-21', `7/21 F2 進長條、按 Esc:焦點回 ${where(back)}(規格:回進格那一天 7/21,不是長條起點 7/20)`)
    }
    await page.locator('button[data-calendar-day="2026-07-22"]').focus()
    await page.keyboard.press('F2')
    const in22 = await active()
    await page.keyboard.press('F2')
    const back22 = await active()
    check('KE2', in22.tile && in22.title === 'Alex 休假' && back22.day === '2026-07-22',
      `7/22 F2 進格(焦點在 ${where(in22)})、再按 F2:回 ${where(back22)}(規格:F2 也回進格那一天 7/22)`)
    // 滑鼠點長條 7/22 那段 → 示範殼的事件浮層(Esc 關掉、焦點還給長條,_calendar-demo.tsx returnFocusToOpener)→ 再 Esc 出格
    await page.mouse.click(geo.days[2].x, geo.days[2].y)
    // 開了、而且焦點已經進到浮層裡(浮層開場時把焦點搬進去;還沒搬進去就按 Esc,那一下由還握著焦點的長條出格,量的就不是「關浮層再出格」)
    // 再等浮層的開場動畫播完(等那個元素本身靜止,不睡固定時間 —— M32 第四問):焦點一進浮層就按的 Esc 偶爾整下不見
    //(2026-11-25 本機:selftest 這一區 6 次裡 3 次、單獨重播 8 次裡 1 次 —— 浮層還開著、焦點還在浮層裡;原因沒查到),量的就不是「關浮層再出格」
    const opened = await page.waitForFunction(() => {
      const d = document.activeElement?.closest('[role="dialog"]')
      return Boolean(d?.textContent?.includes('Alex 休假')) && d.getAnimations({ subtree: true }).every((a) => a.playState !== 'running')
    }, null, { timeout: 3000 }).then(() => true, () => false)
    await frames(2)
    await page.mouse.move(0, 0)
    await page.keyboard.press('Escape')
    const closed = await page.waitForFunction(() => !document.querySelector('[role="dialog"]') && document.activeElement?.hasAttribute('data-calendar-tile'), null, { timeout: 3000 }).then(() => true, () => false)
    if (!opened || !closed) {
      instrumentFails.push({ cell: 'KE3', detail: `點長條 7/22 那段:事件浮層${opened ? '有開' : '沒開'}、Esc 後${closed ? '' : '沒有'}收起並把焦點還給長條 —— 量不到滑鼠進格之後的出格` })
    } else {
      await page.keyboard.press('Escape')
      const back = await active()
      check('KE3', back.day === '2026-07-22', `滑鼠點長條 7/22 那段、關掉事件浮層、按 Esc:焦點回 ${where(back)}(規格:回進格那一天 = 按下去的那一段 7/22)`)
    }
    // HV3 點擊落在指標底下那天:7/22 格子的內距(長條 DOM 所在的是 7/20)
    const padHit = await probe(geo.pad22, { day: '2026-07-22' })
    if (padHit.day !== '2026-07-22' || !padHit.isCell) {
      instrumentFails.push({ cell: 'HV3', detail: `前提沒成立:7/22 格子內距那一點命中的是 ${padHit.day ?? '(格陣外)'}${padHit.isCell ? '的格子本身' : '格子裡的別的元素'} —— 量的不是「點格子空白處」` })
      return
    }
    await page.mouse.click(geo.pad22.x, geo.pad22.y)
    const dialog = page.getByRole('dialog', { name: '新增事件' })
    const created = await dialog.waitFor({ state: 'visible', timeout: 3000 }).then(() => true, () => false)
    // 日期欄的字:DatePicker 預設顯示 YYYY/MM/DD(date-picker.tsx formatDate 的預設那一支)—— 期望值由被點的那一天現算
    const shown = created ? await dialog.evaluate((d) => `${d.innerText} ${[...d.querySelectorAll('input')].map((i) => i.value).join(' ')}`) : ''
    const days = [...shown.matchAll(/\d{4}\/\d{2}\/\d{2}/gu)].map((m) => m[0])
    check('HV3', created && days.length > 0 && days.every((d) => d === '2026-07-22'.replaceAll('-', '/')),
      `真滑鼠點 7/22 格子內距:「新增事件」${created ? '打開了' : '沒打開'}、日期欄 ${days.join('、') || '(讀不到日期)'}(規格:在指標底下那一天 2026/07/22 新增)`)
    if (created) await page.keyboard.press('Escape')
  },
  // HV4 週列的捲軸(Radix ScrollArea,在格陣裡、蓋在最右欄的格子上;設計原則「事件顏色類別語意」h-84,週列在捲動區裡捲)不是格子 ——
  //     在它上面按下去是捲動、不會新增(calendar.spec.md「命中區」:手形的範圍 = 命中區;hit-area-canonical.md「一、可以操作的東西」第 3 條):
  //     指標停在捲軸滑塊上,那一點的游標不是手形。前提:捲軸浮現、底下(外框比對)有一格,同一高度往左 8px 進到那一格時游標是手形
  //     (先證明量得到「手形」)。2026-11-26 前這一區量的是「捲動 / 捲軸 / 拖滑塊時格子亮不亮」(HV3–HV5),格子的滑過底色拿掉後只剩游標這一條。
  async scrollbar(mutate) {
    const p = await open(STORY.short, { label: '設計原則 h-84 週列捲軸', mutate })
    if (!p) return
    const vp = await page.evaluate(() => { const r = document.querySelector('[role="grid"] [data-radix-scroll-area-viewport]')?.getBoundingClientRect(); return r ? { x: r.left + r.width / 2, y: r.top + 50 } : null })
    if (!vp) { instrumentFails.push({ cell: 'HV4', detail: '找不到週列的捲動區' }); return }
    // 那一點底下的格子(格子外框比對,與元件的命中測試無關)與那一點命中元素的游標
    const state = (at) => page.evaluate(({ x, y }) => {
      const stopOf = (c) => (c.matches('[data-calendar-day]') ? c : c.querySelector('[data-calendar-day]'))
      const under = [...document.querySelectorAll('[role="grid"] [role="gridcell"]')].find((c) => { const b = c.getBoundingClientRect(); return x >= b.left && x < b.right && y >= b.top && y < b.bottom })
      const hit = document.elementFromPoint(x, y)
      return { under: under ? stopOf(under)?.getAttribute('data-calendar-day') ?? null : null, cursor: hit ? getComputedStyle(hit).cursor : null, inCell: Boolean(hit?.closest('[role="gridcell"]')) }
    }, at)
    // 捲軸只在指標進到捲動區時畫出來(ScrollArea 的 Radix type="hover",只聽 pointerenter / pointerleave):指標從格陣外分段移進週列,
    // 再滾一下週列(2026-11-26 前這一區先量捲動,捲軸是在滾輪之後找的),等捲軸滑塊本身出現(不睡固定時間,M32 第四問)
    await page.mouse.move(0, 0)
    await frames()
    await page.mouse.move(vp.x, vp.y, { steps: 4 })
    await page.mouse.wheel(0, 61)
    await page.waitForFunction(() => {
      const t = document.querySelector('[role="grid"] [data-radix-scroll-area-viewport] ~ [data-orientation="vertical"]')?.firstElementChild?.getBoundingClientRect()
      return Boolean(t && t.height > 0)
    }, null, { timeout: 3000 }).catch(() => {})
    await frames()
    const bar = await page.evaluate(() => {
      const sb = document.querySelector('[role="grid"] [data-radix-scroll-area-viewport] ~ [data-orientation="vertical"]')
      const thumb = sb?.firstElementChild
      if (!sb || !thumb) return null
      const s = sb.getBoundingClientRect(), t = thumb.getBoundingClientRect()
      return s.width > 0 && t.height > 0 ? { left: s.left, x: (t.left + t.right) / 2, y: (t.top + t.bottom) / 2 } : null
    })
    if (!bar) { instrumentFails.push({ cell: 'HV4', detail: '指標在週列上時格陣裡沒有浮現捲軸(範例改高了、週列不再捲?)—— 量不到捲軸上的游標' }); await page.mouse.move(0, 0); return }
    const onBar = { x: bar.x, y: bar.y }, besideBar = { x: bar.left - 8, y: bar.y }
    await page.mouse.move(besideBar.x, besideBar.y)
    await frames()
    const beside = await state(besideBar)
    await page.mouse.move(onBar.x, onBar.y)
    await frames()
    const still = await state(onBar)
    await page.mouse.move(0, 0)
    if (!(beside.under && beside.inCell && beside.cursor === 'pointer')) {
      instrumentFails.push({ cell: 'HV4', detail: `前提沒成立:捲軸左邊 8px(格子 ${beside.under} 裡)游標 ${beside.cursor}(要 pointer)—— 量不到「手形」就量不出「不是手形」` })
    } else if (still.under !== beside.under) {
      // 捲軸底下(外框比對)沒有那一格 = 量的不是「捲軸蓋在格子上」的情況:儀器失效,不讀成通過
      instrumentFails.push({ cell: 'HV4', detail: `前提沒成立:捲軸滑塊底下是 ${still.under}、同一高度往左 8px 是 ${beside.under} —— 捲軸沒有蓋在那一格上` })
    } else {
      check('HV4', still.cursor !== 'pointer' && !still.inCell,
        `指標停在捲軸滑塊上(底下是 ${still.under}):游標 ${still.cursor}、命中${still.inCell ? '在格子裡' : '不在格子裡'};同一高度往左 8px 進到格子裡游標 ${beside.cursor}(規格:捲軸不是格子,按下去是捲動、不新增 → 不是手形)`)
    }
  },
  // ── 斷開端直角(【Q3(定)】;斷開 = 換週、可見範圍外、被藏起來的日子;calendar-layout.ts CalendarEventSegment)──
  // 量 computed border-radius 四個角:斷開那一端 = 0、真起訖那一端 > 0。三則:季度規劃(換週 + 延續到下個月)、元件檢閱器週三起 + 隱藏週末
  //(週末在一列中間 → 週五、週一相鄰兩欄,中間切開)、客服排班(週日起、週五收週一起)。
  async segments(mutate) {
    // 比對標題:有時段的列文字是「開始時間 + 標題」,拿掉時間那一段再比(事件長相那一包起)
    const radiiOf = (title) => page.evaluate((t) => [...document.querySelectorAll('[role="grid"] [data-calendar-covers]')]
      .filter((el) => { const time = el.querySelector('[data-calendar-time]'); return (time ? el.textContent.replace(time.textContent, '') : el.textContent).trim() === t })
      .map((el) => { const cs = getComputedStyle(el), b = el.getBoundingClientRect(); return { covers: el.getAttribute('data-calendar-covers'), left: b.left, right: b.right, top: b.top,
        tl: parseFloat(cs.borderTopLeftRadius), bl: parseFloat(cs.borderBottomLeftRadius), tr: parseFloat(cs.borderTopRightRadius), br: parseFloat(cs.borderBottomRightRadius) } })
      .sort((a, b) => a.covers.localeCompare(b.covers)), title)
    const ends = (x) => `${x.covers.split(' ')[0]}…${x.covers.split(' ').at(-1)} 左 ${x.tl}/${x.bl} 右 ${x.tr}/${x.br}`
    const shape = (x, left, right) => x && (left ? x.tl > 0 && x.bl > 0 : x.tl === 0 && x.bl === 0) && (right ? x.tr > 0 && x.br > 0 : x.tr === 0 && x.br === 0)
    const q = await open(STORY.quarter, { label: '季度規劃 斷開端', mutate })
    if (q) {
      const sprint = await radiiOf('設計衝刺'), plan = await radiiOf('Q3 規劃週'), budget = await radiiOf('年度預算編列'), single = await radiiOf('預算定稿會議')
      check('B2-week', sprint.length === 2 && shape(sprint[0], true, false) && shape(sprint[1], false, true) && plan.length === 1 && shape(plan[0], true, false)
        && budget.length === 1 && shape(budget[0], true, true) && single.length === 1 && shape(single[0], true, true),
        `「設計衝刺」${sprint.map(ends).join(';')};「Q3 規劃週」${plan.map(ends).join(';')};「年度預算編列」${budget.map(ends).join(';')};單日「預算定稿會議」${single.map(ends).join(';')}`
        + '(規格:換週切成兩段、內側兩端直角;延續到下個月那一端直角;真起訖圓角)')
    }
    const insp = await open(STORY.inspector, { label: 'Inspector 週三起 + 隱藏週末', args: 'weekStartsOn:3;hideWeekends:!true', mutate })
    if (insp) {
      const move = await radiiOf('機房搬遷')
      const sameRow = move.length === 2 && near(move[0].top, move[1].top) && near(move[1].left - move[0].right, 2 * SPEC.gap + 1, 1)
      check('B2-hidden', move.length === 2 && sameRow && shape(move[0], true, false) && shape(move[1], false, true),
        `「機房搬遷」週五–週一、週末在一列中間:${move.map(ends).join(';')}、同一列相鄰兩欄 ${sameRow}(規格:被藏的週末把長條切成兩段,週五收、週一起,內側兩端直角)`)
    }
    const wk = await open(STORY.weekdays, { label: '客服排班 跨週末長條', mutate })
    if (wk) {
      const phone = await radiiOf('電話系統移轉')
      check('B2-weekend', phone.length === 2 && shape(phone[0], true, false) && shape(phone[1], false, true),
        `「電話系統移轉」週五–週一(隱藏週末、週日起):${phone.map(ends).join(';')}(規格:週五收、週一起,兩端直角)`)
    }
  },
  // ── 每格放幾列依格高(calendar.spec.md「每格筆數與「+N」」【C3、總帳更正 #7】;k 的算式【AI 推導】)──
  // 產品上線週 7/15(7 筆、車道 0…6):把週列的格高逐一設成 ROW_SWEEP,每個格高等 3 幀、連看 4 幀,量 ——
  // B3-k:畫出來的筆數與「+N」照規格算式(本閘自己照規格寫的 specRows)由量到的格高推:k ≥ 7 全畫、沒有「+N」;否則畫 k − 1 筆、N = 8 − k(元件傳進版面的 k
  //       是不是「量到的格高算出來的那個值」—— M32 參數邊界);4 幀狀態不變(不來回跳)。
  // B3-fit:每一格畫出來的列都是 24、都在格子內容框裡(沒有被裁);出現「+N」的格,「+N」下面放不下另一列(k 沒有少算)。
  // B3-exact:剛好放滿(格高 229 = 7 列)時不出現「+N」。
  // 前提(量不到 = 儀器失效):每個格高真的設進去了(±0.5)、掃描裡同時有出現「+N」與沒有「+N」的格高。
  async rowsFit(mutate) {
    const p = await open(STORY.launch, { label: '產品上線週 格高掃描', mutate })
    if (!p) return
    const sweep = await page.evaluate(async ({ targets, day, weeks }) => {
      const frame = () => new Promise((r) => requestAnimationFrame(() => r()))
      const g = document.querySelector('[role="grid"]'), root = g.parentElement
      const cells = () => [...g.querySelectorAll('[role="gridcell"]')]
      const cellOf = (iso) => g.querySelector(`[data-calendar-day="${iso}"]`)?.closest('[role="gridcell"]')
      const area = g.querySelector('[data-radix-scroll-area-viewport]')
      const base = { root: root.getBoundingClientRect().height, area: area.getBoundingClientRect().height }
      const state = () => {
        const c = cellOf(day)
        const more = c?.querySelector('[data-calendar-more]')
        const bad = []
        for (const cell of cells()) {
          const list = cell.children[1]
          if (!list) continue
          const cs = getComputedStyle(cell), cr = cell.getBoundingClientRect()
          const contentBottom = cr.bottom - parseFloat(cs.borderBottomWidth) - parseFloat(cs.paddingBottom)
          for (const row of list.children) {
            const rr = row.getBoundingClientRect()
            if (Math.abs(rr.height - 24) > 0.5 || rr.bottom > contentBottom + 0.5) bad.push(`${cell.querySelector('[data-calendar-day]')?.getAttribute('data-calendar-day')} 列高 ${rr.height.toFixed(1)}、底 ${rr.bottom.toFixed(1)} > 內容底 ${contentBottom.toFixed(1)}`)
          }
          const m = list.querySelector('[data-calendar-more]')
          if (m) {
            const room = contentBottom - m.getBoundingClientRect().bottom
            if (room >= 28 - 0.5) bad.push(`${cell.querySelector('[data-calendar-day]')?.getAttribute('data-calendar-day')}「+N」下面還有 ${room.toFixed(1)}`)
          }
        }
        return { h: parseFloat(getComputedStyle(c).height), drawn: g.querySelectorAll(`[data-calendar-covers~="${day}"]`).length,
          n: more ? Number(/\d+/.exec(more.textContent)?.[0] ?? NaN) : 0, bad }
      }
      const out = []
      for (const t of targets) {
        root.style.height = `${base.root - base.area + weeks * t}px`
        for (let i = 0; i < 3; i++) await frame()
        const seen = []
        for (let i = 0; i < 4; i++) { await frame(); seen.push(state()) }
        out.push({ target: t, seen })
      }
      return out
    }, { targets: ROW_SWEEP, day: LAUNCH_DAY, weeks: p.weekHeights.length })
    // 依規格算式,這一 7 筆的格在每個格高該畫幾筆、N 是多少
    const expect = (h) => { const k = specRows(h); return k >= LAUNCH_DAY_TOTAL ? { k, drawn: LAUNCH_DAY_TOTAL, n: 0 } : { k, drawn: k - 1, n: LAUNCH_DAY_TOTAL - (k - 1) } }
    // 前提(儀器):每個格高真的設進去了;掃描的格高照規格同時涵蓋「該出現「+N」」與「剛好放滿、不該出現」兩種(看期望值,不看量到的 —— 量到的是被驗的東西)
    const set = sweep.filter((s) => s.seen.every((x) => near(x.h, s.target)))
    const withMore = ROW_SWEEP.some((t) => expect(t).n > 0), without = ROW_SWEEP.some((t) => expect(t).n === 0)
    if (set.length !== sweep.length || !withMore || !without) {
      instrumentFails.push({ cell: 'B3', detail: `前提沒成立:格高設進去的 ${set.length}/${sweep.length}(${sweep.filter((s) => !set.includes(s)).map((s) => `${s.target}→${s.seen[0].h}`).join('、')})、掃描涵蓋該有「+N」${withMore}、該沒有「+N」${without}` })
      return
    }
    const kBad = sweep.filter((s) => s.seen.some((x) => { const e = expect(x.h); return x.drawn !== e.drawn || x.n !== e.n }) || new Set(s.seen.map((x) => `${x.drawn}/${x.n}`)).size > 1)
    const fmt = (s) => { const x = s.seen[0], e = expect(x.h); return `格高 ${x.h}:k ${e.k}、畫 ${s.seen.map((y) => y.drawn).join('/')}(應 ${e.drawn})、N ${s.seen.map((y) => y.n).join('/')}(應 ${e.n})` }
    check('B3-k', kBad.length === 0, `${sweep.length} 個格高:${(kBad.length ? kBad : sweep.filter((_, i) => i % 4 === 0)).map(fmt).join(';')}(規格:k 由量到的格高算,m > k 時畫 k − 1 筆、第 k 列換「+N」)`)
    const fitBad = sweep.flatMap((s) => s.seen[0].bad.map((b) => `@${s.target} ${b}`))
    check('B3-fit', fitBad.length === 0, `每格的列都在格子裡、「+N」下面放不下另一列:${fitBad.slice(0, 3).join(';') || '全部成立'}(規格:列高 24、不裁不壓;剛好放不下才換「+N」)`)
    const exact = sweep.find((s) => s.target === 229)
    check('B3-exact', Boolean(exact) && exact.seen.every((x) => x.n === 0 && x.drawn === LAUNCH_DAY_TOTAL),
      `格高 229(剛好放滿 7 列):畫 ${exact?.seen[0].drawn}、N ${exact?.seen[0].n}(規格:剛好放滿不出現「+N」)`)
  },
  // ── 瀏覽器字級 20(calendar.spec.md「每格筆數與「+N」」:列高用量到的;「每一週等高」:格最小高跟著列高)──
  // 列高單位 --tag-height-md 是 rem:字級 20 時一列 30。2026-12-27 前列數用固定的 24 算 → 多算、「+N」畫到下一週底下,按下去變成在那一天新增。
  // RF1 掃格高(從最小高 73 到剛好放滿 7 列的 277),每個高度:每一列 30、都在格子內容框裡、「+N」下面放不下另一列;
  // RF2 同一趟,「+N」正中央點得到的就是它自己,其中一個高度真的按下去 → 開的是那一天的清單、沒有別的浮層;
  // RF3 容器再矮:每一週 = 73(4 + 30 + 4 + 30 + 4 + 1),每一格的每一列都是 30、不超出格子。
  async rootFont(mutate) {
    const p = await open(STORY.launch, { label: `產品上線週 字級 ${ROOT_FONT.px}`, mutate, rootFont: ROOT_FONT.px })
    if (!p) return
    const sweep = await page.evaluate(async ({ targets, day, weeks, row, gap }) => {
      const frame = () => new Promise((r) => requestAnimationFrame(() => r()))
      const g = document.querySelector('[role="grid"]'), root = g.parentElement, area = g.querySelector('[data-radix-scroll-area-viewport]')
      const chrome = root.getBoundingClientRect().height - area.getBoundingClientRect().height
      const out = []
      for (const t of targets) {
        root.style.height = `${chrome + weeks * t}px`
        for (let i = 0; i < 6; i++) await frame()
        const bad = [], missed = []
        let mores = 0
        for (const cell of g.querySelectorAll('[role="gridcell"]')) {
          const list = cell.children[1]
          if (!list) continue
          const name = cell.querySelector('[data-calendar-day]')?.getAttribute('data-calendar-day')
          const cs = getComputedStyle(cell), cr = cell.getBoundingClientRect(), bottom = cr.bottom - parseFloat(cs.borderBottomWidth) - parseFloat(cs.paddingBottom)
          for (const el of list.children) {
            const r = el.getBoundingClientRect()
            if (Math.abs(r.height - row) > 0.5 || r.bottom > bottom + 0.5) bad.push(`${name} 列高 ${r.height.toFixed(1)}、底超出 ${(r.bottom - bottom).toFixed(1)}`)
          }
          const more = list.querySelector('[data-calendar-more]')
          if (!more) continue
          mores++
          if (bottom - more.getBoundingClientRect().bottom >= row + gap - 0.5) bad.push(`${name}「+N」下面還放得下一列`)
          more.scrollIntoView({ block: 'center' })
          const r = more.getBoundingClientRect(), hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
          if (hit !== more && !more.contains(hit)) missed.push(`${name} 按到的是 ${hit?.closest('[role="gridcell"]')?.querySelector('[data-calendar-day]')?.getAttribute('data-calendar-day') ?? hit?.tagName}`)
        }
        out.push({ target: t, h: parseFloat(getComputedStyle(g.querySelector(`[data-calendar-day="${day}"]`).closest('[role="gridcell"]')).height), mores, bad, missed })
      }
      return out
    }, { targets: ROOT_FONT.sweep, day: LAUNCH_DAY, weeks: p.weekHeights.length, row: ROOT_FONT.row, gap: 4 })
    const unset = sweep.filter((x) => !near(x.h, x.target))
    if (unset.length) {
      instrumentFails.push({ cell: 'RF', detail: `前提沒成立:沒設進去的格高 ${unset.map((x) => `${x.target}→${x.h}`).join('、')}` })
      return
    }
    // 最後一個格高剛好放滿 7 列:沒有「+N」;其他每一個都該有(少了 = 多算列數,全部畫出來再被裁),否則「按得到」什麼都沒量
    for (const x of sweep.slice(0, -1)) if (x.mores === 0) x.bad.push('放不下卻沒有「+N」')
    const bad = sweep.flatMap((x) => x.bad.map((b) => `@${x.target} ${b}`)), missed = sweep.flatMap((x) => x.missed.map((b) => `@${x.target} ${b}`))
    check('RF1', bad.length === 0 && sweep.at(-1).mores === 0, `字級 ${ROOT_FONT.px}、${sweep.length} 個格高:${bad.slice(0, 3).join(';') || '每一列都在格子裡、「+N」下面放不下另一列'}(剛好放滿 ${ROOT_FONT.sweep.at(-1)} 時「+N」${sweep.at(-1).mores} 個)`)
    const at = await page.evaluate(async ({ day, press, weeks }) => {
      const frame = () => new Promise((r) => requestAnimationFrame(() => r()))
      const g = document.querySelector('[role="grid"]'), root = g.parentElement, area = g.querySelector('[data-radix-scroll-area-viewport]')
      root.style.height = `${root.getBoundingClientRect().height - area.getBoundingClientRect().height + weeks * press}px`
      for (let i = 0; i < 6; i++) await frame()
      const more = g.querySelector(`[data-calendar-day="${day}"]`).closest('[role="gridcell"]').querySelector('[data-calendar-more]')
      more.scrollIntoView({ block: 'center' })
      await frame()
      const r = more.getBoundingClientRect()
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
    }, { day: LAUNCH_DAY, press: ROOT_FONT.press, weeks: p.weekHeights.length })
    await page.mouse.click(at.x, at.y)
    const list = await page.locator(`[data-calendar-more-list="${LAUNCH_DAY}"]`).waitFor({ state: 'visible', timeout: 3000 }).then(() => true, () => false)
    const dialogs = await page.locator('[role="dialog"]').count()
    check('RF2', missed.length === 0 && list && dialogs === 1, `「+N」正中央:${missed.slice(0, 3).join(';') || '每個格高都點得到它自己'};格高 ${ROOT_FONT.press} 按下去${list ? '開了那一天的清單' : '沒有開清單'}、浮層 ${dialogs} 個(應 1)`)

    const low = await open(STORY.launch, { label: `產品上線週 字級 ${ROOT_FONT.px}、壓矮`, mutate, rootFont: ROOT_FONT.px, squeeze: SQUEEZE_PX })
    if (!low) return
    if (!low.cellRows.some((c) => c.hasMore)) { instrumentFails.push({ cell: 'RF3', detail: '壓矮之後沒有任何一格出現「+N」' }); return }
    const cut = low.cellRows.filter((c) => c.overflows || !c.heights.every((h) => near(h, ROOT_FONT.row)))
    check('RF3', low.weekHeights.every((h) => near(h, ROOT_FONT.sweep[0])) && cut.length === 0,
      `每週高 ${[...new Set(low.weekHeights.map((h) => h.toFixed(1)))].join(' / ')}(應 ${ROOT_FONT.sweep[0]});被壓扁或超出格子的格 ${cut.map((c) => c.day).join('、') || '無'}`)
  },
  // ── 深色主題長條不透出格線(決策總帳 2026-11-25 已定 (9);研究 BARM-X1:深色類別淡底 step-1 半透明)──
  // 「Alex 休假」長條在 7/20 與 7/21 交界那條格線上:格線那一個 px 的顏色 = 旁邊 3px 長條內的顏色(每個色版差 ≤ 2);兩個主題都量。
  // 前提:長條下方(列與列的縫)同一條格線看得到(跟旁邊的格子底差 ≥ 4)—— 證明量的那個 x 真的是格線。
  async underlay(mutate) {
    for (const theme of ['light', 'dark']) {
      const p = await open(STORY.team, { label: `團隊行事曆 長條底 ${theme}`, mutate, theme })
      if (!p) continue
      const geo = await page.evaluate(() => {
        const g = document.querySelector('[role="grid"]')
        const bar = [...g.querySelectorAll('[data-calendar-covers]')].find((el) => el.textContent.trim() === 'Alex 休假')
        const c0 = g.querySelector('[data-calendar-day="2026-07-20"]')?.closest('[role="gridcell"]')
        if (!bar || !c0) return null
        const b = bar.getBoundingClientRect(), c = c0.getBoundingClientRect()
        return { lineX: Math.floor(c.right - 0.5), inY: Math.floor(b.top + 3), outY: Math.floor(b.bottom + 2) }
      })
      if (!geo) { instrumentFails.push({ cell: `B7-${theme}`, detail: '找不到「Alex 休假」長條或 7/20 的格子' }); continue }
      const px = async (y) => {
        const png = PNG.sync.read(await page.screenshot({ clip: { x: geo.lineX - 3, y, width: 7, height: 1 } }))
        const at = (i) => [png.data[i * 4], png.data[i * 4 + 1], png.data[i * 4 + 2]]
        return { left: at(0), line: at(3), right: at(6) }
      }
      const diff = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i])))
      const inBar = await px(geo.inY), below = await px(geo.outY)
      if (diff(below.line, below.left) < 4) { instrumentFails.push({ cell: `B7-${theme}`, detail: `長條下方的格線看不到(格線 ${below.line} / 旁邊 ${below.left})—— 量的 x 不是格線` }); continue }
      const d = Math.max(diff(inBar.line, inBar.left), diff(inBar.line, inBar.right))
      check(`B7-${theme}`, d <= 2, `${theme} 長條裡格線那一 px ${inBar.line}、左右 3px ${inBar.left} / ${inBar.right}(差 ${d});長條下方格線 ${below.line} vs 格子底 ${below.left}(規格:長條蓋住格線,差 ≤ 2)`)
    }
  },
  // ── 自訂方塊的讀屏名稱(calendar.spec.md「A11y 預設」事件列那條;WCAG 2.5.3)──
  // 掛元件原始碼量(CUSTOM_TILE_HARNESS;展示的自訂方塊只開月檢視)。名稱讀瀏覽器的無障礙樹;時間那一段的期望值 = 同一筆事件用內建方塊時的名稱扣掉標題。
  async customTileName(mutate) {
    const root = resolveSourceRoot()
    const [code, css] = await Promise.all([bundleDsHarness({ root, harness: CUSTOM_TILE_HARNESS, harnessName: 'calendar-custom-tile-harness.tsx', mutate: mutate?.source && mutantFor(root, 'components/Calendar/calendar-event-piece.tsx', mutate.source) }), compileDsCss({ root, extraSources: [CUSTOM_TILE_HARNESS] })])
    const own = await context.newPage()
    try {
      await mountHarness(own, code, '#ready')
      await own.addStyleTag({ content: css })
      const client = await context.newCDPSession(own)
      await client.send('Accessibility.enable')
      const still = () => own.evaluate(() => new Promise((res) => { let i = 0; const f = () => (++i >= 8 ? res() : requestAnimationFrame(f)); requestAnimationFrame(f) }))
      const TITLE = { full: '資料庫遷移', timed: '憑證到期更換', icon: '說明中心校對', part: '退款爭議', caps: 'Database migration', gap: 'OPS-160 備份還原演練', glued: '客戶 簡報' }
      const DAY = ['full', 'timed', 'icon', 'part'], ONCE = ['caps', 'gap', 'glued']
      const axNames = async (scope) => {
        const names = {}
        for (const id of Object.keys(TITLE)) {
          const { result } = await client.send('Runtime.evaluate', { expression: `document.querySelector(${JSON.stringify(`${scope} [data-calendar-event-id="${id}"]`)})` })
          if (result.objectId) names[id] = (await client.send('Accessibility.getPartialAXTree', { objectId: result.objectId, fetchRelatives: false })).nodes[0]?.name?.value ?? ''
        }
        return names
      }
      const scene = async (view, custom, hide) => {
        await own.evaluate((x) => window.__scene(x), { view: view === 'more' ? 'month' : view, custom, hide, height: view === 'more' ? 420 : 900 })
        await still()
        let scope = '#ready'
        if (view === 'more') {
          await own.locator('[data-calendar-more="2026-07-15"]').click()
          scope = '[data-calendar-more-list]'
          await own.waitForSelector(`${scope}[data-state="open"]`, { timeout: 5000 })
          await still()
        }
        if (custom && mutate?.dom) await own.evaluate(mutate.dom)
        return axNames(scope)
      }
      const LABEL = { full: 'P1 OPS-142 資料庫遷移', timed: 'P2 OPS-151 憑證到期更換', icon: '說明中心校對', part: '急件 退款爭議', caps: 'Database Migration', gap: 'OPS-160 備份還原演練', glued: '客戶簡報' }
      const bad = { full: [], timed: [], icon: [], part: [], caps: [], gap: [], glued: [] }, late = [], seen = []
      const VIEWS = { month: '月', week: '週', day: '日', agenda: '議程', more: '「+N」清單' }
      const compare = (where, builtIn, got, labels, ids, to = null) => {
        for (const id of ids) {
          if (!builtIn[id]?.startsWith(`${TITLE[id]}，`)) { instrumentFails.push({ cell: 'CN', detail: `${where}:內建方塊「${TITLE[id]}」的名稱是「${builtIn[id]}」,推不出時間那一段` }); continue }
          const want = labels[id] + builtIn[id].slice(TITLE[id].length)
          seen.push(want)
          if (got[id] !== want) (to ?? bad[id]).push(`${where}「${got[id]}」(應為「${want}」)`)
        }
      }
      for (const [view, where] of Object.entries(VIEWS)) {
        const builtIn = await scene(view, false), got = await scene(view, true)
        compare(where, builtIn, got, LABEL, view === 'month' ? Object.keys(TITLE) : DAY)
        if (view !== 'month') continue
        // 內容自己更新(產品元件的 state,Calendar 沒有重畫)→ 名稱跟著變
        await own.evaluate(() => window.__relabel('已結案')); await still()
        if (mutate?.dom) await own.evaluate(mutate.dom)
        compare('月,內容自己更新後', builtIn, await axNames('#ready'), { part: '已結案 退款爭議' }, ['part'])
        // 藏著掛上、藏著時換了內容,打開後都要對
        for (const [hide, how] of [['display', 'display: none'], ['visibility', 'visibility: hidden']]) {
          await scene(view, true, hide)
          await own.evaluate(() => window.__relabel('已結案')); await still()
          await own.evaluate(() => window.__reveal()); await still()
          compare(`${how} 打開後`, builtIn, await axNames('#ready'), { ...LABEL, part: '已結案 退款爭議' }, Object.keys(TITLE), late)
        }
      }
      check('CN1', bad.full.length + bad.timed.length === 0, [...bad.full, ...bad.timed].join(';') || `月 / 週 / 日 / 議程 /「+N」清單的名稱 = 方塊上的字 + 時間,例「${seen[0]}」「${seen[1]}」`)
      check('CN2', bad.icon.length === 0, bad.icon.join(';') || '方塊只有圖:五個地方都是「標題，時間」')
      check('CN3', bad.part.length === 0, bad.part.join(';') || '方塊沒寫出標題:五個地方都是「看得到的字 標題，時間」,內容自己更新後名稱跟著變')
      const twice = ONCE.flatMap((id) => bad[id])
      check('CN4', twice.length === 0, twice.join(';') || '標題寫全了只念一次:大小寫不同、兩段字用外距隔開(名稱裡補空白)、兩段字緊貼著(不補)')
      check('CN5', late.length === 0, late.join(';') || '藏著掛上、藏著時換內容(display: none、visibility: hidden),打開後名稱都對')
    } finally { await own.close() }
  },
  // ── renderEventTile 回傳過大的內容(calendar.tsx MonthEventPieceShell 的 overflow-clip;2026-11-25 規格核對必修)──
  // 格子只裁上下、不裁左右(讓長條畫過去),所以「一段事件不畫出自己的外形」由外層負責。情境(不是突變,正式跑與 selftest 一樣套):
  // 「唯讀日期 × 自訂事件方塊」的自訂內容(Tag sm,7/2)被撐成 60 高、400 寬、不換行、洋紅底 = consumer 回傳比一列高 / 比這一段寬又不自己截斷的內容。
  // CT1 外層底下一列的位置(外層底 + 列距 4 + 半列 12):點到的不是這個方塊、畫面上沒有洋紅(多出的高度不疊到下一列、不接走下一列的點擊)。
  // CT2 隔壁格(7/3)正中、外層那一列的高度:點到的不是這個方塊、沒有洋紅(多出的寬度不畫進隔壁格)。
  // CT3 F2 進這個方塊後,外層自己的焦點框照樣畫在外面:外層左緣外 3px、底緣外 3px 兩點聚焦前後顏色變了(差 ≥ 40)—— 裁切不得連焦點框一起裁掉。
  // 前提(量不到 = 儀器失效):內容的版面尺寸真的比外層高 / 寬到蓋得到兩個量點、隔壁格存在。
  async customTile(mutate) {
    const p = await open(STORY.customTile, { label: '唯讀日期 × 自訂事件方塊 內容過大', mutate, scenarioCss: OVERSIZE_TILE_CSS })
    if (!p) return
    // story 的 play 會聚焦這個方塊並按 Enter:先讓焦點離開、指標移走,聚焦前的顏色才是沒有焦點框的樣子
    await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur())
    await page.mouse.move(0, 0)
    const settle = () => page.evaluate(() => new Promise((res) => { let n = 0; const f = () => (++n >= 10 ? res() : requestAnimationFrame(f)); requestAnimationFrame(f) }))
    await settle()
    const geo = await page.evaluate(() => {
      const tile = document.querySelector('[role="grid"] [data-calendar-covers]')
      const content = tile?.firstElementChild
      const cell = tile?.closest('[role="gridcell"]')
      const next = cell?.nextElementSibling
      if (!(content instanceof HTMLElement) || !next?.matches('[role="gridcell"]')) return null
      const t = tile.getBoundingClientRect(), n = next.getBoundingClientRect()
      const below = { x: t.left + 8, y: t.bottom + 4 + 12 }
      const side = { x: (n.left + n.right) / 2, y: t.top + t.height / 2 }
      const hit = (pt) => { const el = document.elementFromPoint(pt.x, pt.y); return { inTile: Boolean(el && tile.contains(el)), what: el ? `${el.tagName.toLowerCase()}[${el.getAttribute('role') ?? ''}]` : null } }
      // 內容的版面尺寸(offsetWidth / offsetHeight 不受祖先裁切影響):前提是它真的伸到兩個量點
      return { day: cell.getAttribute('data-calendar-day'), nextDay: next.getAttribute('data-calendar-day'),
        tile: { left: t.left, right: t.right, top: t.top, bottom: t.bottom, height: t.height },
        reach: { bottom: t.top + content.offsetHeight, right: t.left + content.offsetWidth },
        below, side, hitBelow: hit(below), hitSide: hit(side) }
    })
    if (!geo) { instrumentFails.push({ cell: 'CT', detail: '「唯讀日期 × 自訂事件方塊」找不到自訂方塊或它隔壁的格子(範例資料改了?)' }); return }
    if (!(geo.reach.bottom > geo.below.y + 4 && geo.reach.right > geo.side.x + 4)) {
      instrumentFails.push({ cell: 'CT', detail: `情境沒成立:撐大的內容只到底 ${geo.reach.bottom.toFixed(1)} / 右 ${geo.reach.right.toFixed(1)},量點在 ${geo.below.y.toFixed(1)} / ${geo.side.x.toFixed(1)}(內容沒撐大,量不到裁切)` })
      return
    }
    const pixelAt = async (pt) => { const png = PNG.sync.read(await page.screenshot({ clip: { x: Math.floor(pt.x), y: Math.floor(pt.y), width: 1, height: 1 } })); return [png.data[0], png.data[1], png.data[2]] }
    const isMarker = (c) => c[0] >= 240 && c[1] <= 20 && c[2] >= 240
    const pxBelow = await pixelAt(geo.below), pxSide = await pixelAt(geo.side)
    check('CT1', !geo.hitBelow.inTile && !isMarker(pxBelow),
      `自訂內容撐到 ${geo.reach.bottom.toFixed(1)}(外層底 ${geo.tile.bottom.toFixed(1)});下一列位置 (${geo.below.x.toFixed(0)}, ${geo.below.y.toFixed(0)}) 點到 ${geo.hitBelow.inTile ? '這個方塊' : geo.hitBelow.what}、顏色 ${pxBelow.join(',')}`
      + '(規格:內容放得進一列;放不進的裁在外層裡,不疊到下一列、不接走點擊)')
    check('CT2', !geo.hitSide.inTile && !isMarker(pxSide),
      `自訂內容右緣 ${geo.reach.right.toFixed(1)}(外層右緣 ${geo.tile.right.toFixed(1)});隔壁格 ${geo.nextDay} 正中 (${geo.side.x.toFixed(0)}, ${geo.side.y.toFixed(0)}) 點到 ${geo.hitSide.inTile ? '這個方塊' : geo.hitSide.what}、顏色 ${pxSide.join(',')}`
      + '(規格:裁在這一段的外形裡,不畫進隔壁格)')
    // 焦點框(outline 2px、往外 2px → 外層外 2–4px):量外 3px 兩點,聚焦前 / 後
    const ringPts = [{ x: geo.tile.left - 3, y: geo.tile.top + geo.tile.height / 2 }, { x: geo.tile.left + 8, y: geo.tile.bottom + 3 }]
    const beforeRing = []
    for (const pt of ringPts) beforeRing.push(await pixelAt(pt))
    await page.locator(`[role="gridcell"][data-calendar-day="${geo.day}"]`).focus()
    await page.keyboard.press('F2')
    await settle()
    const focused = await page.evaluate(() => Boolean(document.activeElement?.matches('[data-calendar-tile]')))
    const afterRing = []
    for (const pt of ringPts) afterRing.push(await pixelAt(pt))
    const deltas = ringPts.map((_, i) => Math.max(...beforeRing[i].map((v, j) => Math.abs(v - afterRing[i][j]))))
    check('CT3', focused && deltas.every((d) => d >= 40),
      `F2 進自訂方塊:${focused ? '焦點在方塊上' : '焦點沒落在方塊上'};外層左緣外 3px ${beforeRing[0].join(',')} → ${afterRing[0].join(',')}、底緣外 3px ${beforeRing[1].join(',')} → ${afterRing[1].join(',')}(差 ${deltas.join(' / ')};規格:焦點框往外畫,不被外層的裁切裁掉)`)
  },
  // ── 事件的兩種長相(團隊行事曆,淺色)──
  // AP1 全天長條「Alex 休假」:底 = --color-yellow-1、外層與顏色層左邊框 0、沒有色條、沒有時間;
  // AP2 有時段「設計審查」:底透明、色條寬 2、高 = 列高 − 4、上下置中(±0.5)、圓頭(圓角 ≥ 寬 / 2)、色 = --color-blue-6、離列左緣 2、aria-hidden【BAR-2PX(定)】;
  // AP3 字左緣兩種長相同一條線:兩者第一個字離列左緣 = 8(±0.5)、相差 < 0.5(D5);
  // AP4 時間 = fg-secondary、標題 = foreground【TIMECOLOR(定)】;AP5 時間字 zh-TW「上午10:00」「下午3:00」;
  // AP6 讀屏名稱:「設計審查，上午10:00」「Alex 休假，7月20日 – 7月22日，全天」各一顆、沒有任何「事件:」開頭的按鈕、單筆唯讀的公司假日同一種名稱、也是一顆按鈕;
  // AP7 滑過:有時段列 → --neutral-hover、長條 → --color-yellow-2,兩者手形游標。
  async looks(mutate) {
    const p = await open(STORY.team, { label: '團隊行事曆 事件長相', mutate })
    if (!p) return
    await page.mouse.move(0, 0)
    const ref = await refsOf(['bg:--color-yellow-1', 'bg:--color-yellow-2', 'bg:--color-blue-6', 'bg:--neutral-hover', 'cls:text-fg-secondary', 'cls:text-foreground'])
    const bar = await pieceOf('Alex 休假', 'bar'), timed = await pieceOf('設計審查', 'timed'), late = await pieceOf('客戶會議', 'timed')
    if (!bar || !timed || !late) { instrumentFails.push({ cell: 'AP', detail: '團隊行事曆找不到「Alex 休假」長條或「設計審查」「客戶會議」有時段列(範例資料改了?)' }); return }
    check('AP1', bar.innerBg === ref['bg:--color-yellow-1'] && bar.borderL.every((w) => w === 0) && bar.accent === null && bar.time === null,
      `「Alex 休假」底 ${bar.innerBg}(規格 --color-yellow-1 = ${ref['bg:--color-yellow-1']})、左邊框 ${bar.borderL.join(' / ')}、色條 ${bar.accent ? '有' : '無'}、時間 ${bar.time?.text ?? '無'}(規格:淡底長條、不帶色條、全天不畫時間)`)
    const a = timed.accent
    check('AP2', timed.innerBg === 'rgba(0, 0, 0, 0)' && Boolean(a) && near(a.w, SPEC.accentW, 0.01) && near(a.h, SPEC.row - 2 * SPEC.accentInset, 0.01) && Math.abs(a.dy) <= 0.5
      && a.radius >= a.w / 2 - 0.01 && a.bg === ref['bg:--color-blue-6'] && near(a.left, SPEC.accentInset) && a.hidden === 'true',
      a ? `「設計審查」底 ${timed.innerBg}、色條 ${fmtPx(a.w)}×${fmtPx(a.h)}(列高 ${SPEC.row})、中心差 ${fmtPx(a.dy)}、圓角 ${a.radius}、色 ${a.bg}(--color-blue-6 = ${ref['bg:--color-blue-6']})、離列左緣 ${fmtPx(a.left)}、aria-hidden ${a.hidden}`
        + '(規格:透明列;色條寬 2、離列左 / 上 / 下各 2(高 = 列高 − 4、上下置中)、圓角【BAR-2PX(定),2026-12-02 取代 BAR(定) 的寬 4 字高】、類別 step-6)' : '「設計審查」沒有色條')
    check('AP3', near(bar.textLeft, SPEC.inset) && near(timed.textLeft, SPEC.inset) && Math.abs(bar.textLeft - timed.textLeft) < 0.5,
      `第一個字離列左緣:長條 ${fmtPx(bar.textLeft)}、有時段 ${fmtPx(timed.textLeft)}(規格:兩種長相都是 8、同一條線 —— 色條 4 + 間隔 4)`)
    check('AP4', timed.time?.color === ref['cls:text-fg-secondary'] && timed.titleColor === ref['cls:text-foreground'],
      `時間字色 ${timed.time?.color}(fg-secondary ${ref['cls:text-fg-secondary']})、標題 ${timed.titleColor}(foreground ${ref['cls:text-foreground']})【TIMECOLOR(定)】`)
    check('AP5', timed.time?.text === '上午10:00' && late.time?.text === '下午3:00',
      `時間字「${timed.time?.text}」「${late.time?.text}」(規格:zh-TW 預設 { hour: 'numeric', minute: '2-digit' } =「上午10:00」「下午3:00」)`)
    const names = {
      timed: await page.getByRole('button', { name: '設計審查，上午10:00', exact: true }).count(),
      bar: await page.getByRole('button', { name: 'Alex 休假，7月20日 – 7月22日，全天', exact: true }).count(),
      legacy: await page.getByRole('button', { name: /^事件:/ }).count(),
      holiday: await page.getByRole('button', { name: '公司創立紀念日，7月3日，全天', exact: true }).count(),
    }
    check('AP6', names.timed === 1 && names.bar === 1 && names.legacy === 0 && names.holiday === 1,
      `讀屏名稱:「設計審查，上午10:00」×${names.timed}、「Alex 休假，7月20日 – 7月22日，全天」×${names.bar}、「事件:」開頭 ${names.legacy} 顆、唯讀的「公司創立紀念日，7月3日，全天」×${names.holiday}`
      + '(規格:{標題}，{開始時間 或 起訖日期}{，全天};唯讀的一樣)')
    const hTimed = await hovered('設計審查', 'timed'), hBar = await hovered('Alex 休假', 'bar')
    check('AP7', hTimed?.innerBg === ref['bg:--neutral-hover'] && hBar?.innerBg === ref['bg:--color-yellow-2'] && hTimed?.cursor === 'pointer' && hBar?.cursor === 'pointer',
      `滑過:有時段列 ${hTimed?.innerBg}(--neutral-hover ${ref['bg:--neutral-hover']})、長條 ${hBar?.innerBg}(--color-yellow-2 ${ref['bg:--color-yellow-2']})、游標 ${hTimed?.cursor} / ${hBar?.cursor}`)
  },
  // ── SS 來源色條(calendar.spec.md「事件的兩種長相」前綴列與「色條永遠代表來源」;user 2026-12-01 定 CLICKUP-BAR,BL-161;展示「多個來源:會議、任務與公司活動」)──
  // 淺 / 深兩個主題各量(格名帶 -light / -dark),畫素從截圖讀(畫面合成後的顏色,M32),期望色由 token 在頁面上現算。
  // 四角圓要分得出圓角與直角:這一區開在 4 倍像素的分頁(hiDprPage)—— 色條寬 2(SPEC.accentW,BAR-2PX(定))= 8 個裝置像素,`rounded-sm` 在寬 2 時兩端半圓,
  // 角落往內 0.25px(1 個裝置像素)那一點:直角 = 色條色,圓角 = 色條外面的底(與方塊落在幾分之幾像素無關)。
  // SS1 設了類別、來源不同色(「v2.0 上線」紅底 + Orion 專案任務綠):有來源色條(data-calendar-source-bar="green")—— 離方塊左 / 上 / 下各 2(SPEC.accentInset)、
  //     寬 2(SPEC.accentW)、高 = 方塊高 − 4;色條中線上 / 中 / 下三點 = --color-green-6,方塊左緣往內 0.75px、頂往內 0.75px、往內 6px 都不是色條色;
  //     計算圓角四個角都 > 0、四個角落畫素真的是圓的(cornersOf,BL-188 補回;四角左右對稱另由 SS8 / SS9 量)。2026-12-02 BAR-2PX 前是「貼方塊左緣、寬 4、高 = 方塊高」;
  // SS2 跨週(「上線前程式碼凍結」7/17–7/21,7/19 週日換列):兩段都照 SS1;接續段方塊左端直角(圓角 0,user「還是維持現狀好了？」),色條四角照樣圓;
  // SS3 類別色 = 來源色(「下半年規劃日」規劃藍 + 團隊會議藍)與沒設類別(「結帳頁改版設計稿」):同樣有色條(藍 / 綠,照 SS1 量)—— 色條永遠代表來源;
  // SS4 字的左緣:有色條的長條(v2.0 上線、凍結接續段、結帳頁、規劃日)與有時段的透明列(上線演練),第一個字都離方塊左緣 8(--calendar-text-inset;±0.5);
  // SS5(只量淺色,test-only「量測夾具:來源色條 × 議程列焦點框」):鍵盤 Tab 到有色條的議程列,焦點框(往內 2px)的畫素 = 焦點色 ——
  //     左緣往內 1px(壓在色條上)與上緣往內 1px 正中兩點;畫顏色的那一層若是定位元素,框會被蓋住(2026-12-01 規格核對 A);
  //     色條內縮 2、在框那 2px 帶的內側,它本身定位不會蓋住框(2026-12-02 BAR-2PX 規格核對兩面實量;BL-188 (1) 措辭放寬)。
  // SS6 有時段、設了類別(「上線演練」紅類別 + 任務綠):沒有底色、只有色條,色條中心畫素 = --color-green-6(來源色,不是類別紅);
  // SS7 沒有來源的事件照舊(團隊行事曆,沒傳 eventSources):整頁沒有來源色條元素,第一條長條左緣往內 2px 與 6px 畫素相同(都是方塊底)。
  async sourceStrip(mutate) {
    const hp = await hiDprPage()
    const settle = async (n = 6) => hp.evaluate((k) => new Promise((res) => { let i = 0; const f = () => (++i >= k ? res() : requestAnimationFrame(f)); requestAnimationFrame(f) }), n)
    // 一個 CSS 像素的四分之一 = 一個裝置像素:回傳 (x, y) 所在那個裝置像素的 RGB
    const pixelAt = async (x, y) => { const png = PNG.sync.read(await hp.screenshot({ clip: { x, y, width: 1, height: 1 } })); return [png.data[0], png.data[1], png.data[2]] }
    const diff = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i])))
    // 四角左右對稱(SS8 / SS9):截色條上下左右各多 1px,從圖本身找色條佔的裝置像素欄(中線是色條色的欄),
    // 最左欄與最右欄(再加往內一欄那一對)從上 / 下緣往內第幾個裝置像素才是色條色 —— 左右差 ≤ 1 個裝置像素(0.25px)= 對稱。
    // 左右同一張圖裡比,方塊落在幾分之幾像素不影響;方塊圓角(4)把色條外側兩角裁掉時,外側要 3.5px、內側 1.75px(2026-12-02 實量)。
    const symOf = async (b, want) => {
      const png = PNG.sync.read(await hp.screenshot({ clip: { x: b.left - 1, y: b.top - 1, width: b.width + 2, height: b.height + 2 } }))
      const at = (x, y) => { const i = (y * png.width + x) * 4; return [png.data[i], png.data[i + 1], png.data[i + 2]] }
      const isBar = (x, y) => diff(at(x, y), want) <= 40
      const mid = Math.floor(png.height / 2)
      const cols = []; for (let x = 0; x < png.width; x++) if (isBar(x, mid)) cols.push(x)
      if (cols.length < 4) return null
      const fromTop = (x) => { for (let y = 0; y < png.height; y++) if (isBar(x, y)) return y; return NaN }
      const fromBottom = (x) => { for (let y = png.height - 1; y >= 0; y--) if (isBar(x, y)) return png.height - 1 - y; return NaN }
      const L = cols[0], R = cols[cols.length - 1]
      const rows = [[L, R], [L + 1, R - 1]].map(([l, r]) => ({ tl: fromTop(l), tr: fromTop(r), bl: fromBottom(l), br: fromBottom(r) }))
      const ok = rows.every((q) => [q.tl, q.tr, q.bl, q.br].every(Number.isFinite) && Math.abs(q.tl - q.tr) <= 1 && Math.abs(q.bl - q.br) <= 1)
      const px = (n) => (n / 4).toFixed(2)
      return { ok, msg: `色條 ${cols.length} 個裝置像素寬;最外兩欄從上緣往內 左 ${px(rows[0].tl)} / 右 ${px(rows[0].tr)}、從下緣往內 左 ${px(rows[0].bl)} / 右 ${px(rows[0].br)};往內一欄 上 ${px(rows[1].tl)} / ${px(rows[1].tr)}、下 ${px(rows[1].bl)} / ${px(rows[1].br)}(px)` }
    }
    // 四個角畫出來是圓的(SS1–SS3 / SS6 的角落畫素;BL-188 (2)):「計算圓角 > 0」不等於畫出來是圓的(例:圓角 0.01px 算出來 > 0、畫出來是直角,
    // 左右照樣對稱 —— SS8 / SS9 只抓得到一邊被裁)。同 symOf 截圖找色條佔的裝置像素欄,最外兩欄(左 / 右)從上 / 下緣往內第幾個裝置像素
    // 才是色條色,比色條中間那一欄晚 ≥ 1 個裝置像素 = 那個角是圓的;直角時四角與中間那一欄同一列起(色條落在幾分之幾像素,整條一起偏,差值不變)。
    const cornersOf = async (b, want) => {
      const png = PNG.sync.read(await hp.screenshot({ clip: { x: b.left - 1, y: b.top - 1, width: b.width + 2, height: b.height + 2 } }))
      const at = (x, y) => { const i = (y * png.width + x) * 4; return [png.data[i], png.data[i + 1], png.data[i + 2]] }
      const isBar = (x, y) => diff(at(x, y), want) <= 40
      const mid = Math.floor(png.height / 2)
      const cols = []; for (let x = 0; x < png.width; x++) if (isBar(x, mid)) cols.push(x)
      if (cols.length < 4) return { ok: false, msg: `四角:中線找到的色條只有 ${cols.length} 個裝置像素寬(色條沒畫出來?)` }
      const fromTop = (x) => { for (let y = 0; y < png.height; y++) if (isBar(x, y)) return y; return NaN }
      const fromBottom = (x) => { for (let y = png.height - 1; y >= 0; y--) if (isBar(x, y)) return png.height - 1 - y; return NaN }
      const L = cols[0], R = cols[cols.length - 1], C = cols[Math.floor(cols.length / 2)]
      const lag = { tl: fromTop(L) - fromTop(C), tr: fromTop(R) - fromTop(C), bl: fromBottom(L) - fromBottom(C), br: fromBottom(R) - fromBottom(C) }
      const ok = Object.values(lag).every((v) => Number.isFinite(v) && v >= 1)
      return { ok, msg: `四角比中間那一欄晚幾個裝置像素才是色條色:左上 ${lag.tl} / 右上 ${lag.tr} / 左下 ${lag.bl} / 右下 ${lag.br}(≥ 1 = 圓)` }
    }
    for (const theme of ['light', 'dark']) {
      const p = await open(STORY.workspace, { label: `多個來源 來源色條 @${theme}`, mutate, theme, on: hp })
      if (!p) continue
      // 這則的 play 打開「來源」浮層:先關掉、焦點拿掉、指標移開,免得蓋住月格或留著滑過色 / 焦點框
      await hp.keyboard.press('Escape')
      await hp.evaluate(() => document.activeElement?.blur())
      await hp.mouse.move(0, 0)
      await settle()
      const got = await hp.evaluate((titles) => {
        const titleOf = (el) => { const t = el.querySelector('[data-calendar-time]'); return (t ? el.textContent.replace(t.textContent, '') : el.textContent).trim() }
        const out = {}
        for (const title of titles) {
          out[title] = [...document.querySelectorAll('[role="grid"] [data-calendar-covers]')].filter((el) => titleOf(el) === title).map((el) => {
            const b = el.getBoundingClientRect()
            const bar = el.querySelector('[data-calendar-source-bar]'), accent = el.querySelector('[data-calendar-accent]')
            const text = el.querySelector('[data-calendar-time]') ?? [...el.querySelectorAll('span')].find((x) => !x.hasAttribute('data-calendar-accent') && !x.hasAttribute('data-calendar-source-bar') && x.textContent.trim())
            const range = document.createRange(); if (text) range.selectNodeContents(text)
            const tr = text ? range.getBoundingClientRect() : null
            const rectOf = (n) => { const r = n.getBoundingClientRect(), cs = getComputedStyle(n); return { left: r.left, top: r.top, width: r.width, height: r.height, radii: [cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomRightRadius, cs.borderBottomLeftRadius].map(parseFloat) } }
            return {
              covers: el.getAttribute('data-calendar-covers'), left: b.left, top: b.top, width: b.width, height: b.height, cy: b.top + b.height / 2,
              radiusL: parseFloat(getComputedStyle(el).borderTopLeftRadius),
              bar: bar ? { hue: bar.getAttribute('data-calendar-source-bar'), ...rectOf(bar) } : null,
              accent: accent ? rectOf(accent) : null,
              textLeft: tr ? tr.left - b.left : NaN,
            }
          })
        }
        // 期望色:token 在這個主題下的值,經 canvas 轉成畫面上的 RGB(畫素比對用)
        const rgbOf = (token) => {
          const probe = document.createElement('div'); probe.style.backgroundColor = `var(${token})`; document.body.append(probe)
          const css = getComputedStyle(probe).backgroundColor; probe.remove()
          const c = document.createElement('canvas'); c.width = 1; c.height = 1
          const ctx = c.getContext('2d'); ctx.fillStyle = css; ctx.fillRect(0, 0, 1, 1)
          const d = ctx.getImageData(0, 0, 1, 1).data
          return [d[0], d[1], d[2]]
        }
        return { segs: out, rgb: { green: rgbOf('--color-green-6'), blue: rgbOf('--color-blue-6') } }
      }, ['v2.0 上線', '上線前程式碼凍結', '結帳頁改版設計稿', '下半年規劃日', '上線演練'])
      const launch = got.segs['v2.0 上線'], freeze = got.segs['上線前程式碼凍結'], plain = got.segs['結帳頁改版設計稿'], same = got.segs['下半年規劃日'], timed = got.segs['上線演練']
      if (launch.length !== 1 || freeze.length !== 2 || plain.length !== 1 || same.length !== 1 || timed.length !== 1) {
        instrumentFails.push({ cell: `SS-${theme}`, detail: `找到的段數:v2.0 上線 ${launch.length}(應 1)、上線前程式碼凍結 ${freeze.length}(應 2,跨週)、結帳頁改版設計稿 ${plain.length}、下半年規劃日 ${same.length}、上線演練 ${timed.length}(範例資料改了?)` })
        continue
      }
      // 一條有底色長相的來源色條:位置 / 寬 / 高(DOM)+ 中線三點與往內 6px(畫素)+ 四個角(畫素 + 計算圓角)
      // 色條的幾何【BAR-2PX(定),user 2026-12-02】:寬 2、離方塊左 / 上 / 下各 2(±0.5)、高 = 方塊高 − 4;有底色與有時段兩種長相同一套。
      // 畫素:色條中線上 / 中 / 下 = 期望色;方塊左緣往內 1px(色條左邊那 2)、方塊頂往內 1px(色條上面那 2)、往內 6px(色條後的間隔)都不是色條色。
      const geomOf = (b, g) => ({ left: b.left - g.left, top: b.top - g.top, bottom: (g.top + g.height) - (b.top + b.height) })
      const barShapeOk = async (b, g, want) => {
        const d = geomOf(b, g), cx = b.left + b.width / 2
        const mid = [await pixelAt(cx, b.top + 1), await pixelAt(cx, b.top + b.height / 2), await pixelAt(cx, b.top + b.height - 1.25)]
        const outLeft = await pixelAt(g.left + 0.75, g.cy), outTop = await pixelAt(cx, g.top + 0.75), inner = await pixelAt(g.left + 6, g.cy)
        const geomOk = near(d.left, SPEC.accentInset) && near(b.width, SPEC.accentW) && near(d.top, SPEC.accentInset) && near(d.bottom, SPEC.accentInset)
        const colorOk = mid.every((c) => diff(c, want) <= 3) && [outLeft, outTop, inner].every((c) => diff(c, want) > 12)
        // 圓角兩道:計算圓角四個都 > 0,而且四個角落畫素真的是圓的(cornersOf;BL-188 (2) 補回,2026-12-02 BAR-2PX 一度只剩計算值)
        const roundOk = b.radii.every((r) => r > 0)
        const corners = await cornersOf(b, want)
        return { ok: geomOk && colorOk && roundOk && corners.ok,
          msg: `色條 ${fmtPx(b.width)}×${fmtPx(b.height)}、離方塊左 ${fmtPx(d.left)} / 上 ${fmtPx(d.top)} / 下 ${fmtPx(d.bottom)}(方塊高 ${fmtPx(g.height)});`
            + `中線上 / 中 / 下 ${mid.map((c) => c.join(',')).join(' / ')}(期望 ${want.join(',')})、方塊左緣往內 0.75px ${outLeft.join(',')}、頂往內 0.75px ${outTop.join(',')}、往內 6px ${inner.join(',')};計算圓角 ${b.radii.join('/')};${corners.msg}` }
      }
      const barOk = async (g, hue, label) => {
        const b = g.bar
        if (!b) return { ok: false, msg: `${label}(${g.covers}):沒有來源色條元素(data-calendar-source-bar)` }
        if (!(b.width > 0 && b.height > 0)) return { ok: false, msg: `${label}(${g.covers}):來源色條元素沒有畫出來(${fmtPx(b.width)}×${fmtPx(b.height)})` }
        const r = await barShapeOk(b, g, got.rgb[hue])
        return { ok: r.ok && b.hue === hue, msg: `${label}(${g.covers}):來源色條 ${b.hue};${r.msg}` }
      }
      const a = await barOk(launch[0], 'green', 'v2.0 上線')
      check(`SS1-${theme}`, a.ok, `${a.msg}(規格:屬於來源的有底色長相,字前面一條來源色條 —— 來源 step-6、寬 2、離方塊左 / 上 / 下各 2、圓角【BAR-2PX(定)】)`)
      const f0 = await barOk(freeze[0], 'green', '上線前程式碼凍結 第一段'), f1 = await barOk(freeze[1], 'green', '上線前程式碼凍結 接續段')
      check(`SS2-${theme}`, f0.ok && f1.ok && freeze[1].radiusL === 0,
        `${f0.msg};${f1.msg};接續段方塊左端圓角 ${freeze[1].radiusL}(規格:跨週每一段都有色條、同一套幾何;接續段方塊左端維持直角)`)
      const s3 = await barOk(same[0], 'blue', '下半年規劃日(類別 = 來源同藍)'), p3 = await barOk(plain[0], 'green', '結帳頁改版設計稿(沒設類別)')
      check(`SS3-${theme}`, s3.ok && p3.ok, `${s3.msg};${p3.msg}(規格:色條永遠代表來源 —— 同色、沒設類別也有色條)`)
      const lefts = [['v2.0 上線', launch[0]], ['凍結 接續段', freeze[1]], ['結帳頁改版設計稿', plain[0]], ['下半年規劃日', same[0]], ['上線演練(有時段)', timed[0]]]
      check(`SS4-${theme}`, lefts.every(([, g]) => near(g.textLeft, SPEC.inset)),
        `第一個字離方塊左緣:${lefts.map(([l, g]) => `${l} ${fmtPx(g.textLeft)}`).join('、')}(規格:有色條的長條與有時段的列都是 8 = --calendar-text-inset)`)
      const t = timed[0]
      const tc = t.accent ? await pixelAt(t.accent.left + t.accent.width / 2, t.accent.top + t.accent.height / 2) : null
      const ts6 = t.accent ? await barShapeOk(t.accent, t, got.rgb.green) : null
      check(`SS6-${theme}`, Boolean(t.accent) && !t.bar && diff(tc, got.rgb.green) <= 3 && Boolean(ts6?.ok),
        `上線演練(設了紅類別、屬於任務):${t.accent ? `色條中心 ${tc.join(',')}(--color-green-6 = ${got.rgb.green.join(',')})` : '沒有色條'}${t.bar ? '、多了有底色長相的來源色條' : ''};${ts6?.msg ?? ''}(規格:有時段的色條 = 來源色,類別不蓋過;幾何與有底色的來源色條同一套【BAR-2PX(定)】)`)
      // SS8 月格長條(方塊圓角 4 的起頭那段)色條四角左右對稱:方塊不裁色條。
      // 比對色 = 色條元素自己算出來的顏色(顏色對不對由 SS1 管);中線找不到色條色 = 色條沒畫出來 → 紅(不是量具失效:規格要它畫出來)
      const ownRgb = await hp.evaluate(() => {
        const el = [...document.querySelectorAll('[role="grid"] [data-calendar-covers]')].find((x) => x.textContent.includes('v2.0 上線'))?.querySelector('[data-calendar-source-bar]')
        if (!el) return null
        const c = document.createElement('canvas'); c.width = 1; c.height = 1; const ctx = c.getContext('2d'); ctx.fillStyle = getComputedStyle(el).backgroundColor; ctx.fillRect(0, 0, 1, 1)
        const d = ctx.getImageData(0, 0, 1, 1).data
        return [d[0], d[1], d[2]]
      })
      const sy8 = launch[0].bar && launch[0].bar.width > 0 && ownRgb ? await symOf(launch[0].bar, ownRgb) : null
      check(`SS8-${theme}`, Boolean(sy8?.ok), sy8 ? `「v2.0 上線」(方塊圓角 ${fmtPx(launch[0].radiusL)}):${sy8.msg}(規格:色條四角都是自己的圓角、左右對稱,方塊不裁色條)` : '「v2.0 上線」的來源色條沒有畫出來(中線找不到色條色)')
    }
    // SS7 沒有來源的事件照舊:團隊行事曆(沒傳 eventSources)沒有來源色條
    {
      const p = await open(STORY.team, { label: '團隊行事曆 沒有來源 @light', mutate, theme: 'light', on: hp })
      if (p) {
        await hp.mouse.move(0, 0)
        await settle()
        const g = await hp.evaluate(() => {
          const bars = document.querySelectorAll('[data-calendar-source-bar]').length
          const el = [...document.querySelectorAll('[role="grid"] [data-calendar-covers]')].find((x) => !x.querySelector('[data-calendar-accent]'))
          if (!el) return { bars, tile: null }
          const b = el.getBoundingClientRect()
          return { bars, tile: { title: el.textContent.trim(), left: b.left, cy: b.top + b.height / 2 } }
        })
        if (!g.tile) instrumentFails.push({ cell: 'SS7', detail: '團隊行事曆找不到任何有底色的長條(範例資料改了?)' })
        else {
          const edge = await pixelAt(g.tile.left + SPEC.accentInset + SPEC.accentW / 2, g.tile.cy), inner = await pixelAt(g.tile.left + 6, g.tile.cy)
          check('SS7', g.bars === 0 && diff(edge, inner) <= 3,
            `來源色條元素 ${g.bars} 個;「${g.tile.title}」左緣往內 3px(色條會在的位置)${edge.join(',')} / 6px ${inner.join(',')}(規格:沒有來源的事件照舊,有底色的長相沒有色條)`)
        }
      }
    }
    // SS9 週時間格方塊(方塊圓角比色條大)色條四角左右對稱:夾具切到週檢視,量「上線演練」
    for (const theme of ['light', 'dark']) {
      if (!STORY.sourceStripAgenda) { instrumentFails.push({ cell: `SS9-${theme}`, detail: '找不到夾具 story(改名了?)' }); break }
      try {
        await openStory(hp, `${server.origin}/iframe.html?id=${encodeURIComponent(STORY.sourceStripAgenda)}&viewMode=story`, {
          waitFor: () => Boolean(document.querySelector('[data-calendar-list-row]')), settleFrames: 6, notFound: server.notFound, label: `夾具 週方塊四角 @${theme}`,
          beforeSettle: async (pg) => {
            await pg.evaluate((th) => document.documentElement.setAttribute('data-theme', th), theme)
            if (mutate?.css) await pg.addStyleTag({ content: mutate.css })
          },
        })
      } catch (error) {
        if (!(error instanceof StoryRenderInstrumentError)) throw error
        instrumentFails.push({ cell: `SS9-${theme}`, detail: error.message }); continue
      }
      await hp.locator('[role="radio"]').filter({ hasText: /^週$/u }).first().click()
      const ready = await hp.waitForFunction(() => [...document.querySelectorAll('[data-calendar-block]')].some((b) => b.textContent.includes('上線演練') && b.querySelector('[data-calendar-source-bar]')), null, { timeout: 5000 }).then(() => true, () => false)
      if (!ready) { instrumentFails.push({ cell: `SS9-${theme}`, detail: '切到週檢視後找不到「上線演練」帶來源色條的時間格方塊' }); continue }
      await hp.mouse.move(0, 0)
      await settle()
      const w = await hp.evaluate(() => {
        const block = [...document.querySelectorAll('[data-calendar-block]')].find((b) => b.textContent.includes('上線演練'))
        const tile = block.closest('[data-calendar-covers]') ?? block.parentElement
        const bar = block.querySelector('[data-calendar-source-bar]'), r = bar.getBoundingClientRect()
        const probe = document.createElement('div'); probe.style.backgroundColor = getComputedStyle(bar).backgroundColor; document.body.append(probe)
        const css = getComputedStyle(probe).backgroundColor; probe.remove()
        const c = document.createElement('canvas'); c.width = 1; c.height = 1; const ctx = c.getContext('2d'); ctx.fillStyle = css; ctx.fillRect(0, 0, 1, 1)
        const d = ctx.getImageData(0, 0, 1, 1).data
        return { bar: { left: r.left, top: r.top, width: r.width, height: r.height }, tileRadius: parseFloat(getComputedStyle(tile).borderTopLeftRadius), tileHeight: tile.getBoundingClientRect().height, rgb: [d[0], d[1], d[2]] }
      })
      // 前提:方塊圓角比色條的 2px 大(不然裁不裁都一樣,這一格量不到東西)
      if (!(w.tileRadius > 2)) { instrumentFails.push({ cell: `SS9-${theme}`, detail: `時間格方塊圓角 ${w.tileRadius}px ≤ 色條圓角 2px,量不出裁切` }); continue }
      const sy = await symOf(w.bar, w.rgb)
      if (!sy) { check(`SS9-${theme}`, false, '週時間格「上線演練」的來源色條沒有畫出來(中線找不到色條色)'); continue }
      check(`SS9-${theme}`, sy.ok && near(w.bar.height, w.tileHeight - 2 * SPEC.accentInset),
        `週時間格「上線演練」(方塊圓角 ${fmtPx(w.tileRadius)}、方塊高 ${fmtPx(w.tileHeight)}、色條高 ${fmtPx(w.bar.height)},應 = 方塊高 − ${2 * SPEC.accentInset}):${sy.msg}(規格:色條高 = 方塊高 − 上下各 2、四角左右對稱 —— 方塊圓角裁不到內縮的色條【BAR-2PX(定)】)`)
    }
    // SS5 議程列的焦點框畫在色條上面(淺色)
    // 議程沒有月格陣:用週 / 日 / 議程那一支開法(等議程的日子出現,不等格陣)
    const q = await openCalendarView(STORY.sourceStripAgenda, { label: '量測夾具:來源色條 × 議程列焦點框', mutate, theme: 'light' })
    if (!q) return
    await page.mouse.move(0, 0)
    const ROW = '[data-calendar-list-row][data-calendar-event-id="sa1"]'
    let onRow = false
    for (let i = 0; i < 20 && !onRow; i++) {
      await page.keyboard.press('Tab')
      onRow = await page.evaluate((sel) => Boolean(document.activeElement?.matches(sel)), ROW)
    }
    if (!onRow) { instrumentFails.push({ cell: 'SS5', detail: `Tab 20 下都沒走到「v2.0 上線」的議程列(${ROW})—— 夾具或議程的鍵盤順序改了?` }); return }
    // 焦點框的顏色有過渡(transition-colors 含 outline-color;M32「量 focus 顏色不等 transition」):等計算值連續幾幀不變再量畫素
    await page.waitForFunction((sel) => {
      const el = document.querySelector(sel); if (!el) return false
      const now = getComputedStyle(el).outlineColor
      const w = window.__ss5 ??= { last: null, same: 0 }
      w.same = now === w.last ? w.same + 1 : 0; w.last = now
      return w.same >= 5
    }, ROW, { polling: 'raf', timeout: 5000 }).catch(() => {})
    await frames(4)
    const row = await page.evaluate((sel) => {
      const el = document.querySelector(sel)
      const b = el.getBoundingClientRect(), cs = getComputedStyle(el)
      const bar = el.querySelector('[data-calendar-source-bar]')
      const c = document.createElement('canvas'); c.width = 1; c.height = 1
      const ctx = c.getContext('2d'); ctx.fillStyle = cs.outlineColor; ctx.fillRect(0, 0, 1, 1)
      const d = ctx.getImageData(0, 0, 1, 1).data
      return { left: b.left, top: b.top, width: b.width, height: b.height, outline: cs.outlineStyle, offset: parseFloat(cs.outlineOffset), ring: [d[0], d[1], d[2]], bar: bar?.getAttribute('data-calendar-source-bar') ?? null }
    }, ROW)
    if (!row.bar || row.outline === 'none') { instrumentFails.push({ cell: 'SS5', detail: `議程列${row.bar ? '' : '沒有來源色條(夾具資料改了?)'}${row.outline === 'none' ? '、聚焦後沒有焦點框(:focus-visible 沒成立?)' : ''}` }); return }
    const pixelAt5 = async (x, y) => { const png = PNG.sync.read(await page.screenshot({ clip: { x: Math.floor(x), y: Math.floor(y), width: 1, height: 1 } })); return [png.data[0], png.data[1], png.data[2]] }
    const onBar = await pixelAt5(row.left + 1, row.top + row.height / 2), onTop = await pixelAt5(row.left + row.width / 2, row.top + 1)
    check('SS5', diff(onBar, row.ring) <= 24 && diff(onTop, row.ring) <= 24,
      `「v2.0 上線」議程列聚焦:焦點色 ${row.ring.join(',')}(outline-offset ${row.offset});左緣往內 1px(壓在色條上)${onBar.join(',')}、上緣往內 1px 正中 ${onTop.join(',')}`
      + '(規格:清單 / 議程列的焦點框往內畫在外層按鈕上,來源色條不得蓋住它 —— 畫顏色那一層不能是定位元素;色條內縮 2 後本身定位不會蓋住往內 2px 的焦點框)')
  },
  // ── 色彩對照表:兩種長相 × 12 色相 + neutral(設計規格「色彩對照表」);neutral 的唯讀在團隊行事曆的公司假日 ──
  // MX 12 色相:長條底 --color-X-1、字 --color-X-7,有時段列透明、色條 --color-X-6;NE1 neutral 長條底 --secondary、字 --foreground、滑過 --secondary-hover;
  // NE2 neutral 色條 --color-neutral-9;NE3 唯讀的 neutral 長條(團隊行事曆「公司創立紀念日」)跟可以改的一樣:底 --secondary、滑過 --secondary-hover、是按鈕、手形。
  async matrix(mutate) {
    const p = await open(STORY.matrix, { label: '設計規格 色彩對照表', mutate })
    if (p) {
      await page.mouse.move(0, 0)
      const hues = ['blue', 'green', 'deep-orange', 'yellow', 'red', 'orange', 'amber', 'lime', 'turquoise', 'indigo', 'purple', 'magenta']
      const ref = await refsOf([...hues.flatMap((h) => [`bg:--color-${h}-1`, `bg:--color-${h}-6`]), 'bg:--secondary', 'bg:--secondary-hover', 'bg:--color-neutral-9', 'cls:text-foreground'])
      const colorOf = await page.evaluate((hs) => Object.fromEntries(hs.map((h) => { const d = document.createElement('span'); d.style.color = `var(--color-${h}-7)`; document.body.append(d); const c = getComputedStyle(d).color; d.remove(); return [h, c] })), hues)
      const bad = []
      for (const h of hues) {
        const b = await pieceOf(h, 'bar'), t = await pieceOf(h, 'timed')
        if (!b || !t) { bad.push(`${h} 找不到`); continue }
        if (b.innerBg !== ref[`bg:--color-${h}-1`] || b.innerColor !== colorOf[h]) bad.push(`${h} 長條 ${b.innerBg} / ${b.innerColor}`)
        if (t.innerBg !== 'rgba(0, 0, 0, 0)' || t.accent?.bg !== ref[`bg:--color-${h}-6`]) bad.push(`${h} 有時段 底 ${t.innerBg}、色條 ${t.accent?.bg}`)
      }
      check('MX', bad.length === 0, `12 色相兩種長相:${bad.slice(0, 3).join(';') || '全部 = 長條 step-1 底 / step-7 字、有時段透明列 + step-6 色條'}(規格:CAT_EVENT / CAT_ACCENT 1:1)`)
      const nb = await pieceOf('neutral', 'bar'), nt = await pieceOf('neutral', 'timed'), nh = await hovered('neutral', 'bar')
      check('NE1', nb?.innerBg === ref['bg:--secondary'] && nb?.innerColor === ref['cls:text-foreground'] && nh?.innerBg === ref['bg:--secondary-hover'],
        `neutral 長條 底 ${nb?.innerBg}(--secondary ${ref['bg:--secondary']})、字 ${nb?.innerColor}、滑過 ${nh?.innerBg}(--secondary-hover ${ref['bg:--secondary-hover']})(規格:CAT_EVENT_NEUTRAL.event)`)
      check('NE2', nt?.accent?.bg === ref['bg:--color-neutral-9'] && nt?.innerBg === 'rgba(0, 0, 0, 0)',
        `neutral 有時段 色條 ${nt?.accent?.bg}(--color-neutral-9 ${ref['bg:--color-neutral-9']})、底 ${nt?.innerBg}(規格:CAT_EVENT_NEUTRAL.accent、透明列)`)
    }
    const team = await open(STORY.team, { label: '團隊行事曆 唯讀 neutral', mutate })
    if (!team) return
    await page.mouse.move(0, 0)
    const ref = await refsOf(['bg:--secondary', 'bg:--secondary-hover'])
    const rest = await pieceOf('公司創立紀念日', 'bar'), hov = await hovered('公司創立紀念日', 'bar')
    check('NE3', rest?.innerBg === ref['bg:--secondary'] && hov?.innerBg === ref['bg:--secondary-hover'] && rest?.role === 'button' && hov?.cursor === 'pointer',
      `唯讀 neutral「公司創立紀念日」底 ${rest?.innerBg}(--secondary ${ref['bg:--secondary']})、滑過 ${hov?.innerBg}(--secondary-hover ${ref['bg:--secondary-hover']})、角色 ${rest?.role}、游標 ${hov?.cursor}(規格:CAT_EVENT_NEUTRAL.event,跟可以改的一樣)`)
  },
  // ── 唯讀的事件一樣點得開、詳情只能看(calendar.spec.md「日期格與事件方塊:可點或唯讀」事件一律點得開【EVENT-OPEN(定)】)──
  // RO1 兩種長相跟可以改的同一筆逐項相同(角色、名稱、游標、靜止與滑過的底色);RO2 每一種檢視、滑鼠與鍵盤都剛好開它的詳情、不會變成新增、Esc 後焦點回那一筆;
  // RO3 每一欄只能看;RO4 標題列只剩「關閉」。唯讀的三種來法都量:每一筆標 readOnly(元件檢閱器)、單筆(日檢視「門禁系統維修」)、整個來源(「公司活動」)。
  async readOnlyOpen(mutate) {
    const rows = []
    /** 開一筆 → 讀詳情(逐欄點一下)→ 按一下 Esc 看焦點 → 收乾淨;點不開也記一列(RO2 紅) */
    const visit = async (where, id, title, press) => {
      const tile = page.locator(`[data-calendar-event-id="${id}"]`).first()
      if ((await tile.count()) === 0) { instrumentFails.push({ cell: 'RO2', detail: `${where}:找不到「${title}」(範例資料改了?)` }); return }
      await (press ? press() : tile.click({ timeout: 5000 }))
      const d = await readDetail({ poke: true, wait: rows.length > 0 && rows.every((r) => r.details === 0) ? 1000 : 5000 }) // 前面每一筆都點不開,後面就不必每筆等滿
      await page.keyboard.press('Escape')
      await page.waitForFunction((s) => !document.querySelector(s), DETAIL_SEL, { timeout: 3000 }).catch(() => {})
      await frames(4)
      const back = await page.evaluate(() => document.activeElement?.getAttribute('data-calendar-event-id') ?? null)
      rows.push({ where, title, ...d, back: back === id })
      if (!(await closeLayers())) instrumentFails.push({ cell: 'RO2', detail: `${where}:浮層按 Esc 收不掉,下一筆量不到` })
    }
    const lookOf = async () => {
      await page.mouse.move(0, 0)
      const out = {}
      for (const [title, kind] of [['設計審查', 'timed'], ['Alex 休假', 'bar']]) {
        const rest = await pieceOf(title, kind), hov = await hovered(title, kind)
        out[title] = rest && hov ? { 角色: rest.role, 名稱: rest.name, 游標: hov.cursor, 底: rest.innerBg, 滑過: hov.innerBg } : null
      }
      return out
    }
    const ALL = 'readOnly:!true'
    if (!(await open(STORY.inspector, { label: '元件檢閱器 每一筆唯讀 月', args: ALL, mutate }))) return
    const mine = await lookOf()
    await visit('月(有時段的列)', 'e1', '設計審查')
    await visit('月(長條)', 'e5', 'Alex 休假')
    await visit('月(鍵盤:F2 進格、Enter)', 'e1', '設計審查', async () => {
      await page.locator('button[data-calendar-day="2026-07-07"]').focus()
      await page.keyboard.press('F2'); await page.keyboard.press('Enter')
    })
    if (await openCalendarView(STORY.inspector, { label: '元件檢閱器 每一筆唯讀 週', args: `${ALL};views[0]:week;defaultView:week`, mutate })) await visit('週', 'e4', '季度檢討')
    if (await openCalendarView(STORY.inspector, { label: '元件檢閱器 每一筆唯讀 議程', args: `${ALL};views[0]:agenda;defaultView:agenda`, mutate })) await visit('議程', 'e4', '季度檢討')
    if (await openCalendarView(STORY.day, { label: '團隊行事曆 日檢視 單筆唯讀', mutate })) {
      await page.getByRole('button', { name: '後一天', exact: true }).click({ timeout: 5000 }).catch(() => {}) // 7/15 → 7/16
      await frames(4)
      await visit('日(單筆唯讀)', 'w16', '門禁系統維修')
    }
    if (await open(STORY.workspace, { label: '多個來源 唯讀的公司活動', mutate })) await visit('月(整個來源唯讀)', 'ws6', '全員大會')
    // 對照:同一筆可以改的(不套突變)—— 詳情有「標題」欄、欄位裡有編輯鈕、標題列有「更多操作」,證明 RO3 / RO4 看得出差別
    if (!(await open(STORY.inspector, { label: '元件檢閱器 可以改 月', args: 'readOnly:!false' }))) return
    const other = await lookOf()
    await page.locator('[data-calendar-event-id="e1"]').first().click({ timeout: 5000 })
    const edit = await readDetail()
    await closeLayers()
    if (!viewOnlyFieldsProblem(edit).includes('title') || edit.inFields.length === 0 || !edit.outside.includes('更多操作')) {
      instrumentFails.push({ cell: 'RO3', detail: `可以改的「設計審查」量不出差別:欄位 ${edit.fields.join(' / ')}、欄位裡 ${edit.inFields.length} 個可以操作的、標題列 ${edit.outside.join('、')}` })
      return
    }
    const diffs = Object.keys(other).flatMap((title) => (mine[title] && other[title]
      ? Object.keys(other[title]).filter((k) => mine[title][k] !== other[title][k]).map((k) => `「${title}」${k} ${mine[title][k]} ↔ ${other[title][k]}`)
      : [`找不到「${title}」`]))
    const alive = Object.values(other).every((v) => v && v.角色 === 'button' && v.游標 === 'pointer' && v.底 !== v.滑過)
    check('RO1', diffs.length === 0 && alive, `唯讀 ↔ 可以改,兩種長相逐項比(角色、名稱、游標、靜止與滑過的底色):${diffs.join('、') || '0 項不同'}${alive ? '' : ';可以改的那一筆自己就不是按鈕 / 不亮'}(規格:唯讀沒有自己的長相)`)
    const list = (bad) => bad.map((r) => r.text).join(';') || '0 處不符'
    const wheres = rows.map((r) => r.where).join('、')
    const closedBad = rows.filter((r) => r.details !== 1 || r.name !== r.title || r.create !== 0 || !r.back)
      .map((r) => ({ text: `${r.where}「${r.title}」開了 ${r.details} 個詳情${r.name === null ? '' : `「${r.name}」`}、「新增事件」${r.create} 個、Esc 後焦點${r.back ? '回到它' : '沒回到它'}` }))
    check('RO2', rows.length === 7 && closedBad.length === 0, `唯讀的事件點得開(${wheres}):${list(closedBad)}(規格:每一筆都開它自己的詳情、不新增、關掉後焦點回那一筆)`)
    // RO3 / RO4 只判開得起來的那幾筆;一筆都沒開就沒有東西可量(RO2 已經紅)
    const seen = rows.filter((r) => r.details > 0)
    if (seen.length === 0) return
    const badOf = (judge) => list(seen.map((r) => ({ r, bad: judge(r) })).filter((x) => x.bad).map((x) => ({ text: `${x.r.where}「${x.r.title}」${x.bad}` })))
    check('RO3', seen.every((r) => !viewOnlyFieldsProblem(r)), `唯讀的詳情每一欄只能看(${seen.length} 個詳情):${badOf(viewOnlyFieldsProblem)}(規格:不列「標題」「全天」、欄位裡沒有可以操作的東西、點下去不進編輯)`)
    check('RO4', seen.every((r) => !viewOnlyActionsProblem(r)), `唯讀的詳情沒有編輯、沒有刪除(${seen.length} 個詳情):${badOf(viewOnlyActionsProblem)}(規格:標題列只剩「關閉」)`)
  },
  // ── eventTimeFormat 覆寫(test-only「英文讀屏字串覆寫」:en-US + 24 小時制 { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })──
  // TF1 畫面上的時間「10:00」(en-US 預設會是「10:00 AM」)、名稱用同一個格式「Design review, 10:00」;長條的名稱「Offsite, July 8 – July 9, all day」
  async timeFormat(mutate) {
    const p = await open(STORY.english, { label: 'eventTimeFormat 覆寫', mutate })
    if (!p) return
    const t = await pieceOf('Design review', 'timed'), b = await pieceOf('Offsite', 'bar')
    check('TF1', t?.time?.text === '10:00' && t?.name === 'Design review, 10:00' && b?.name === 'Offsite, July 8 – July 9, all day',
      `時間字「${t?.time?.text}」、名稱「${t?.name}」/「${b?.name}」(規格:eventTimeFormat 整份取代預設,畫面與名稱同一個格式;labels.event 覆寫生效)`)
  },
  // ── 視窗縮到桌機最窄時 1 號的日期框(NW4-月 / NW4-週)──
  async firstDay(mutate) { await firstDayBoxes(mutate); await weekHeadFits(mutate) },
  // ── 窄寬時拿掉時間(展示「窄視窗(分割畫面)」7/27「上線前審查」下午2:00)──
  // NT1 欄寬 ≤ 60:有色條、沒有時間,讀屏名稱照舊「上線前審查，下午2:00」;NT2 / NT3 把根節點一路加寬(檔頭 NT 段):單日事件 135 起才寫時間(對照:證明時間是被寬度拿掉的,不是本來就沒有)、跨三欄的長條 61 起就寫
  async narrowTime(mutate) {
    const p = await open(STORY.narrow, { label: '窄寬 有時段事件', mutate })
    if (!p) return
    const col = () => page.evaluate(() => document.querySelector('[role="grid"] [role="gridcell"]').getBoundingClientRect().width)
    // 範例的視窗是桌機最窄的 500(欄寬約 64);≤ 60 那一段由這裡把根節點收窄
    await page.evaluate(async () => { document.querySelector('[role="grid"]').parentElement.style.width = `${7 * 56}px`; for (let i = 0; i < 6; i++) await new Promise((r) => requestAnimationFrame(() => r())) })
    const c0 = await col(), n = await pieceOf('上線前審查', 'timed')
    if (!n || !(c0 <= NARROW_MAX)) { instrumentFails.push({ cell: 'NT1', detail: `前提沒成立:欄寬 ${c0}(要 ≤ ${NARROW_MAX})、找到「上線前審查」有時段列 ${Boolean(n)}` }); return }
    check('NT1', n.time === null && Boolean(n.accent) && n.name === '上線前審查，下午2:00',
      `欄寬 ${fmtPx(c0)}:「上線前審查」時間 ${n.time?.text ?? '無'}、色條 ${n.accent ? '有' : '無'}、名稱「${n.name}」(規格:窄寬拿掉時間、只留色條 + 標題,讀屏名稱照舊)`)
    const long0 = await pieceOf('資料搬移', 'bar')
    const titleOnlyMax = TITLE_ONLY_MAX + await page.evaluate(FONT_EXTRA, STANDARD_TIME_TEXT_PX), cols = shiftWithFont(TITLE_SWEEP_COLS, titleOnlyMax)
    // 掃描:每個寬度等 6 幀(ResizeObserver 回報 + 重畫)再讀;標題看得到幾個字 = 逐字量右緣,有省略號時扣掉省略號的寬
    const sweep = await page.evaluate(TITLE_SWEEP, { cols, titles: { one: '上線前審查', long: '資料搬移' } })
    const off = sweep.filter((w) => Math.abs(w.col - w.target) > 0.5), lost = sweep.filter((w) => !w.one || !w.long)
    if (off.length || lost.length || !long0) { instrumentFails.push({ cell: 'NT2', detail: `前提沒成立:欄寬沒照設定 ${off.map((w) => `${w.target}→${w.col}`).join('、') || '0 個'}、找不到事件的寬度 ${lost.map((w) => w.target).join('、') || '0 個'}、最窄時找到「資料搬移」長條 ${Boolean(long0)}` }); return }
    const wrong = sweep.filter((w) => (w.one.time !== null) !== (w.col > titleOnlyMax) || (w.one.time !== null && w.one.time !== '下午2:00'))
    const squeezed = sweep.filter((w) => w.one.time !== null && w.one.chars < TITLE_MIN_CHARS)
    check('NT2', wrong.length === 0 && squeezed.length === 0,
      `掃 ${sweep.length} 個欄寬(${cols[0]}–${cols.at(-1)}):「上線前審查」時間有無不符 ${wrong.map((w) => `${w.target}(${w.one.time ?? '無'})`).join('、') || '0 個'}、`
      + `寫了時間但標題不到 ${TITLE_MIN_CHARS} 個字 ${squeezed.map((w) => `${w.target}(${w.one.chars} 字)`).join('、') || '0 個'}(規格:一段的寬 ≤ ${titleOnlyMax} 只留標題、${titleOnlyMax + 1} 起寫開始時間${titleOnlyMax > TITLE_ONLY_MAX ? `;這台字型比標準寬 ${titleOnlyMax - TITLE_ONLY_MAX}px` : ''})`)
    const longWrong = sweep.filter((w) => w.long.time !== '上午9:00')
    check('NT3', long0.time === null && longWrong.length === 0,
      `「資料搬移」(滿 24 小時、橫跨三欄):欄寬 ${fmtPx(c0)} 時間 ${long0.time?.text ?? '無'}、欄寬 ${cols[0]} 起沒寫時間的寬度 ${longWrong.map((w) => `${w.target}(${w.long.time ?? '無'})`).join('、') || '0 個'}(規格:跨日長條看自己那一段的寬;欄寬 ≤ ${NARROW_MAX} 一律不寫)`)
  },
  // ── 時間字的長短各語言不同(BL-1061;檔頭 NT6 / NT7)──
  async timeLang(mutate) {
    for (const [cell, langs] of [['NT6', TIME_LANGS.long], ['NT7', TIME_LANGS.short]]) {
      const bad = [], seen = []
      for (const [language, hours] of langs.filter(([l]) => !mutate?.langs || mutate.langs.includes(l))) {
        const what = `${language}${hours === 'auto' ? '' : ` ${hours} 小時制`}`
        if (!(await open(STORY.timeText, { label: `時間字長短 ${what}`, args: `language:${language};hours:${hours}`, mutate }))) return
        const titleOnlyMax = TITLE_ONLY_MAX + await page.evaluate(FONT_EXTRA, STANDARD_TIME_TEXT_PX)
        const titles = { one: '設計討論會議', long: '上線前審查會議' }
        const needed = await page.evaluate(TIME_AND_TITLE_COL, { titles: Object.values(titles), chars: TITLE_MIN_CHARS + 2, gap: SPEC.gap })
        if (!Number.isFinite(needed)) { instrumentFails.push({ cell, detail: `${what}:找不到兩筆事件,或讀屏名稱裡沒有時間,算不出要掃到多寬` }); continue }
        const cols = timeLangCols(needed)
        const sweep = await page.evaluate(TITLE_SWEEP, { cols, titles })
        if (sweep.some((w) => Math.abs(w.col - w.target) > 0.5 || !w.one || !w.long)) { instrumentFails.push({ cell, detail: `${what}:欄寬沒照設定,或找不到兩筆事件` }); continue }
        for (const [title, key] of [['設計討論會議', 'one'], ['上線前審查會議', 'long']]) {
          const shown = sweep.filter((w) => w[key].time !== null), first = shown[0]
          seen.push(`${what} ${first ? `${first.target} 起「${first[key].time}」` : '都沒寫'}`)
          if (!first) { bad.push(`${what}「${title}」寬到 ${cols.at(-1)} 還沒寫時間`); continue }
          if (shown.length !== sweep.filter((w) => w.target >= first.target).length) bad.push(`${what}「${title}」時間忽有忽無`)
          if (cell === 'NT7' ? first.target !== cols.find((c) => c > titleOnlyMax) : first.target <= titleOnlyMax) bad.push(`${what}「${title}」${first.target} 就開始寫`)
          for (const w of shown) if (w[key].chars < TITLE_MIN_CHARS) bad.push(`${what}「${title}」欄寬 ${w.target} 只看得到 ${w[key].chars} 個字`)
          if (cell === 'NT6' && first[key].chars > TITLE_MIN_CHARS + 1) bad.push(`${what}「${title}」${first.target} 才寫,標題早就看得到 ${first[key].chars} 個字`)
        }
      }
      check(cell, bad.length === 0, `${bad.slice(0, 6).join(';') || seen.join('、')}${bad.length > 6 ? `;…共 ${bad.length} 處` : ''}(規格:${cell === 'NT6' ? '時間字較長的語言,寫了時間標題仍看得到兩個字' : `時間字不比中文長的,${TITLE_ONLY_MAX + 1} 起寫`})`)
    }
  },
  // ── 欄窄時,唯讀的與可以改的同一條規則(calendar.spec.md「窄寬度」寬度不夠時先留標題那一條【EVENT-OPEN(定)】)──
  // NT4 讀屏:每個欄寬的名稱都一樣「設計審查，上午10:00」—— 畫面不寫時間時照樣念得到時間(瀏覽器算好的讀屏名稱,不讀屬性)。
  // NT5 滑過的提示:標題放得下 → 沒有;被截短 → 完整標題(不多寫時間)。「有沒有被截短」由頁面的幾何現算(標題的字超出裁切它的框),不問元件自己的判斷。
  //     三種長相都量:月格有時段的列「設計審查」、月格長條「公司創立紀念日」(單筆唯讀)、週檢視的方塊「季度檢討」;放得下 / 被截短兩種都要遇到(沒有 = 儀器失效)。
  async narrowReadOnly(mutate) {
    const said = [], tips = []
    /** 把容器設成這個寬(月格:格子區 = 7 欄 + 左右框線,照實量,同 NW2;週檢視:整個範例縮到這個寬);回傳月格的欄寬 */
    const setWidth = (width, isWeek) => page.evaluate(async ({ width, isWeek }) => {
      const g = document.querySelector('[role="grid"]'), cs = getComputedStyle(g)
      if (isWeek) document.querySelector('#storybook-root').style.width = `${width}px`
      else g.parentElement.style.width = `${7 * width + parseFloat(cs.borderLeftWidth) + parseFloat(cs.borderRightWidth)}px`
      for (let i = 0; i < 6; i++) await new Promise((r) => requestAnimationFrame(() => r()))
      return isWeek ? width : +g.querySelector('[role="gridcell"]').getBoundingClientRect().width.toFixed(3)
    }, { width, isWeek })
    /** 一則範例的一筆,掃幾個寬 */
    const sweep = async (what, id, title, widths, { isWeek = false, spoken = null } = {}) => {
      for (const width of widths) {
        const col = await setWidth(width, isWeek)
        const at = (await readPieceTexts()).find((r) => r.id === id && r.title === title)
        if (!at || !at.clips || at.x === null || Math.abs(col - width) > 0.5) { instrumentFails.push({ cell: 'NT5', detail: `前提沒成立:${what} 寬 ${width} → ${!at ? `找不到「${title}」` : `欄寬 ${col}${at.clips ? '' : '、標題外面沒有會截短的框'}${at.x === null ? '、滑不到' : ''}`}` }); return }
        if (spoken) said.push({ what, width, shown: at.time === 'full' ? at.timeText : at.time && at.time !== 'none' ? `${at.timeText}(不完整)` : null, name: await axNameOf(`document.querySelector('[role="grid"] [data-calendar-event-id="${id}"]')`) })
        const { tip, stuck } = await tipAt(at.x, at.y)
        if (stuck) { instrumentFails.push({ cell: 'NT5', detail: `${what} 寬 ${width}:上一個提示 5 秒內沒關` }); return }
        tips.push({ what, width, title, cut: at.cut, tip })
      }
    }
    let titleOnlyMax = TITLE_ONLY_MAX // 開了第一則才量得到這台的字型
    const passes = mutate ? [true] : [true, false] // 弄壞的都是唯讀那一邊,可以改的那一趟只在正式跑量
    for (const readOnly of passes) {
      const who = readOnly ? '唯讀' : '可以改'
      if (!(await open(STORY.inspector, { label: `欄窄 ${who} 月`, args: `readOnly:!${readOnly}`, mutate }))) return
      titleOnlyMax = TITLE_ONLY_MAX + await page.evaluate(FONT_EXTRA, STANDARD_TIME_TEXT_PX)
      await sweep(`月格有時段的列(${who})`, 'e1', '設計審查', shiftWithFont(READ_ONLY_COLS, titleOnlyMax), { spoken: true })
      if (!(await openCalendarView(STORY.inspector, { label: `欄窄 ${who} 週`, args: `readOnly:!${readOnly};views[0]:week;defaultView:week`, mutate }))) return
      await sweep(`週檢視的方塊(${who})`, 'e4', '季度檢討', [500, 1200], { isWeek: true })
    }
    if (!(await open(STORY.team, { label: '欄窄 單筆唯讀的長條', mutate }))) return
    await sweep('月格長條(單筆唯讀)', '0', '公司創立紀念日', [100, 200])
    for (const what of new Set(tips.map((t) => t.what))) {
      const mine = tips.filter((t) => t.what === what)
      if (!mine.some((t) => t.cut) || !mine.some((t) => !t.cut)) { instrumentFails.push({ cell: 'NT5', detail: `${what}:掃過的寬度沒有同時遇到「放得下」與「被截短」(${mine.map((t) => `${t.width} ${t.cut ? '截' : '放得下'}`).join('、')})` }); return }
    }
    const saidBad = said.filter((r) => (r.shown !== null) !== (r.width > titleOnlyMax) || r.name !== '設計審查，上午10:00')
    check('NT4', said.length === passes.length * READ_ONLY_COLS.length && saidBad.length === 0,
      `欄寬 ${shiftWithFont(READ_ONLY_COLS, titleOnlyMax).join(' / ')} × 唯讀、可以改:不符 ${saidBad.map((r) => `${r.what} ${r.width}(畫面時間 ${r.shown ?? '無'}、讀屏「${r.name}」)`).join('、') || '0 個'}(規格:≤ ${titleOnlyMax} 畫面不寫時間,讀屏名稱照樣念時間)`)
    const tipBad = tips.filter((t) => t.tip !== (t.cut ? t.title : null))
    check('NT5', tipBad.length === 0,
      `滑過 ${tips.length} 次(標題被截短 ${tips.filter((t) => t.cut).length} 次),提示不符 ${tipBad.map((t) => `${t.what} 寬 ${t.width}(標題${t.cut ? '被截短' : '放得下'},提示「${t.tip ?? '無'}」)`).join('、') || '0 次'}(規格:標題被截短才有提示、內容是完整標題,唯讀與可以改同一條)`)
  },
  // ── 有刪節號的一定是標題(calendar-views.spec.md「事件方塊」內容那一條、calendar.spec.md「窄寬度」)──
  // EL1 月 / 週 / 日 × 寬 1280 / 1024 / 760,每一筆事件:看得見的時間一定整段畫完(放不下就整個不畫,不會截成「下午3:…」,也不會折成兩行露出半截);
  //     滑過的提示 = 標題有沒有被截短(1280 / 1024 各抽兩筆被截短的、兩筆放得下的 —— 放得下的先抽時間沒畫完整的那幾筆)。
  async titleEllipsis(mutate) {
    const seen = [], tips = []
    for (const [view, story] of [['月', STORY.team], ['週', STORY.week], ['日', STORY.day]]) {
      if (!(await openCalendarView(story, { label: `有刪節號的一定是標題 ${view}`, mutate }))) return
      for (const width of [1280, 1024, 760]) {
        await page.evaluate((w) => { document.querySelector('#storybook-root').style.width = `${w}px` }, width)
        await frames(8)
        const where = `${view} ${width}`
        const all = (await readPieceTexts()).map((r) => ({ ...r, where }))
        seen.push(...all)
        if (width === 760) continue // 最窄這一趟只看時間有沒有露出半截;提示在上面兩個寬滑過了
        const reach = all.filter((r) => r.x !== null && r.clips)
        const lost = (r) => Number(r.time === 'none' || r.time === 'part')
        const fits = reach.filter((r) => !r.cut).sort((a, b) => lost(b) - lost(a))
        if (mutate && all.some((r) => r.time === 'part')) continue // 弄壞的已經看得出來(這一格必紅),不必再滑
        for (const r of [...reach.filter((x) => x.cut).slice(0, 2), ...fits.slice(0, 2)]) {
          const { tip, stuck } = await tipAt(r.x, r.y)
          if (stuck) { instrumentFails.push({ cell: 'EL1', detail: `${where}:上一個提示 5 秒內沒關` }); return }
          tips.push({ ...r, tip })
        }
      }
    }
    const part = seen.filter((r) => r.time === 'part')
    const tipBad = tips.filter((r) => r.tip !== (r.cut ? r.title : null))
    if (part.length === 0 && !(seen.some((r) => r.cut) && seen.some((r) => r.time === 'full') && seen.some((r) => r.time === 'none') && tips.some((r) => r.cut) && tips.some((r) => !r.cut))) {
      instrumentFails.push({ cell: 'EL1', detail: `前提沒成立:標題被截短 ${seen.filter((r) => r.cut).length} 筆、時間完整 ${seen.filter((r) => r.time === 'full').length} 筆、時間沒畫 ${seen.filter((r) => r.time === 'none').length} 筆、滑過 ${tips.length} 筆(每一種都要遇到)` })
      return
    }
    const list = (rows, say) => rows.slice(0, 6).map(say).join('、') + (rows.length > 6 ? `…共 ${rows.length} 筆` : '')
    check('EL1', part.length === 0 && tipBad.length === 0,
      `月 / 週 / 日 × 1280 / 1024 / 760 共 ${seen.length} 筆(標題被截短 ${seen.filter((r) => r.cut).length}、時間完整 ${seen.filter((r) => r.time === 'full').length}、時間放不下沒畫 ${seen.filter((r) => r.time === 'none').length}):`
      + `時間只露出一部分 ${list(part, (r) => `${r.where}「${r.title}」${r.timeText}`) || '0 筆'};滑過 ${tips.length} 筆,提示不符 ${list(tipBad, (r) => `${r.where}「${r.title}」(標題${r.cut ? '被截短' : '放得下'},提示「${r.tip ?? '無'}」)`) || '0 筆'}(規格:時間放不下就整個不寫,有刪節號的一定是標題)`)
    // EL2 三階(字寬剛好等於那一行的寬、差不到 0.5 的不判)
    const steps = seen.filter((r) => r.steps && !r.steps.near), wrong = steps.filter((r) => r.steps.got !== r.steps.want)
    const hits = (k) => steps.filter((r) => r.steps.want === k).length
    if (!wrong.length && ![hits('整段'), hits('短'), hits('不寫')].every((n) => n > 0)) {
      instrumentFails.push({ cell: 'EL2', detail: `前提沒成立:整段 ${hits('整段')}、短 ${hits('短')}、不寫 ${hits('不寫')}(每一階都要遇到)` })
      return
    }
    check('EL2', wrong.length === 0, `兩行方塊 ${steps.length} 塊(該寫整段 ${hits('整段')}、只寫短的 ${hits('短')}、不寫 ${hits('不寫')});不符 ${list(wrong, (r) => `${r.where}「${r.title}」那一行寬 ${fmtPx(r.steps.room)},該「${r.steps.want}」、畫「${r.steps.got}」`) || '0 塊'}`)
  },
  // ── 時間字的對比(兩個主題,靜止 / 滑過;團隊行事曆「設計審查」)──
  // 量畫面上合成後的畫素:列右側空白處的底,與把時間字的計算色塗成實心塊疊在同一處的顏色(= 字在這個底上實際的顏色);標題同法。≥ 4.5(calendar.spec.md「A11y 預設」驗證)
  async contrast(mutate) {
    for (const theme of ['light', 'dark']) {
      const p = await open(STORY.team, { label: `團隊行事曆 對比 ${theme}`, mutate, theme })
      if (!p) continue
      const out = []
      for (const state of ['rest', 'hover']) {
        const at = await pieceOf('設計審查', 'timed')
        if (!at?.time) { instrumentFails.push({ cell: `CR-${theme}`, detail: '找不到「設計審查」的時間字' }); break }
        if (state === 'hover') { await page.mouse.move(at.x, at.y); await frames() } else { await page.mouse.move(0, 0); await frames() }
        const pt = { x: Math.floor(at.right - 6), y: Math.floor(at.top + 2) }
        const px = async () => { const png = PNG.sync.read(await page.screenshot({ clip: { x: pt.x, y: pt.y, width: 1, height: 1 } })); return [png.data[0], png.data[1], png.data[2]] }
        const swatch = async (color) => {
          await page.evaluate(({ color, x, y }) => { const d = document.createElement('div'); d.id = '__cal_swatch'; d.style.cssText = `position:fixed;left:${x - 2}px;top:${y - 1}px;width:5px;height:3px;pointer-events:none;z-index:2147483647;background:${color}`; document.body.append(d) }, { color, ...pt })
          const c = await px()
          await page.evaluate(() => document.getElementById('__cal_swatch')?.remove())
          return c
        }
        const bg = await px()
        const now = await pieceOf('設計審查', 'timed')
        const time = await swatch(now.time.color), title = await swatch(now.titleColor)
        out.push({ state, time: ratio(time, bg), title: ratio(title, bg), bg })
      }
      await page.mouse.move(0, 0)
      if (out.length === 2) check(`CR-${theme}`, out.every((o) => o.time >= 4.5 && o.title >= 4.5),
        `${theme} 對比:${out.map((o) => `${o.state === 'rest' ? '靜止' : '滑過'}(底 ${o.bg.join(',')})時間 ${o.time.toFixed(2)}、標題 ${o.title.toFixed(2)}`).join(';')}(規格:文字 ≥ 4.5)`)
    }
  },
  // ── ML「+N」與當天清單(calendar.spec.md「每格筆數與「+N」」「「+N」清單浮層」「焦點框」;2026-11-26「+N」清單那一包)──
  // 設計規格「狀態行為:「+N」清單開著」:play 已點開 7/22 的清單。先按 Esc(量焦點歸還),再自己用真滑鼠點「+N」重開來量其餘各格
  //(對照組在 open() 裡裝好、在這裡的動作之前生效;listDom = 清單開著之後才套的突變)。標準 / 寬鬆密度各一趟。
  async moreList(mutate) {
    for (const density of ['md', 'lg']) {
      const tag = `@${density}`
      const p = await open(STORY.moreList, { label: `「+N」清單開著 ${tag}`, mutate, density })
      if (!p) continue
      const listSel = `[data-calendar-more-list="${MORE_DAY}"]`, moreSel = `[data-calendar-more="${MORE_DAY}"]`
      const waitList = (state) => page.waitForFunction(({ s, st }) => {
        const el = document.querySelector(s)
        const shown = Boolean(el && el.getAttribute('data-state') === 'open' && !el.getAnimations().some((a) => a.playState === 'running'))
        return st === 'open' ? shown : !el
      }, { s: listSel, st: state }, { timeout: 10000 }).then(() => true, () => false)
      if (!(await waitList('open'))) { instrumentFails.push({ cell: `ML ${tag}`, detail: 'play 打開的「+N」清單等不到(story 改了?)' }); continue }
      // ML-row-ring:play 用鍵盤打開清單,焦點在第一列;那一列的焦點框四邊都要落在會裁切它的最近祖先(內文捲動區)裡面。
      // 量幾何(元素框 ± outline-offset + outline-width 對裁切框),不只看 offset 正負 —— 2026-11-27 R8 稽核:第一列貼著捲動區頂邊,
      // 往外畫時上緣被裁(像素上 0 px 可見),而 ML-ring 那種「offset > 0」的量法照樣綠(M32)。
      // 量在 listDom 突變之前:「清單順序倒過來」那類 DOM 突變會把焦點所在的列搬走(焦點掉到 body),不是這一格要抓的事。
      const rr = await page.evaluate((ls) => {
        const list = document.querySelector(ls), a = document.activeElement
        if (!list || !a || !list.contains(a) || !a.matches('[data-calendar-list-row]')) return null
        const cs = getComputedStyle(a), r = a.getBoundingClientRect()
        const grow = parseFloat(cs.outlineOffset) + parseFloat(cs.outlineWidth)
        let clip = a.parentElement
        while (clip && clip !== list && getComputedStyle(clip).overflowY === 'visible' && getComputedStyle(clip).overflowX === 'visible') clip = clip.parentElement
        const c = (clip ?? list).getBoundingClientRect()
        return { fv: a.matches(':focus-visible'), style: cs.outlineStyle, grow,
          over: { t: c.top - (r.top - grow), b: (r.bottom + grow) - c.bottom, l: c.left - (r.left - grow), r: (r.right + grow) - c.right } }
      }, listSel)
      if (!rr || !rr.fv || rr.style === 'none') instrumentFails.push({ cell: `ML-row-ring${tag}`, detail: rr ? `第一列沒有可見的鍵盤焦點框(:focus-visible ${rr.fv}、outline ${rr.style})` : '清單打開後焦點不在清單的列上(play 改了?)' })
      else check(`ML-row-ring${tag}`, Object.values(rr.over).every((v) => v <= 0.01),
        `清單第一列焦點框超出裁切框:上 ${fmtPx(rr.over.t)} / 下 ${fmtPx(rr.over.b)} / 左 ${fmtPx(rr.over.l)} / 右 ${fmtPx(rr.over.r)}(> 0 = 被裁掉的 px;框外擴 ${fmtPx(rr.grow)};focus-canonical.md「問題二」淨空 < 4 → 往內)`)
      if (mutate?.listDom) await page.evaluate(mutate.listDom, { day: MORE_DAY })
      // ML-esc:Esc 關清單、焦點回「+N」
      await page.keyboard.press('Escape')
      const closed = await waitList('closed')
      await frames(4)
      const escFocus = await page.evaluate((s) => document.activeElement === document.querySelector(s), moreSel)
      check(`ML-esc${tag}`, closed && escFocus, `Esc 後清單${closed ? '關了' : '沒關'}、焦點${escFocus ? '回到「+N」' : '不在「+N」'}(calendar.spec.md「「+N」清單浮層」鍵盤與焦點)`)
      // ML-trigger:「+N」= 原生按鈕、與事件列同高、次要灰、字級同事件列、aria-haspopup=dialog、名稱「{日期}，還有 N 個事件」
      const t = await page.evaluate(({ s, day }) => {
        const b = document.querySelector(s)
        if (!b) return null
        const cell = b.closest('[role="gridcell"]')
        const row = cell?.querySelector('[data-calendar-covers] > :first-child')
        const ref = document.createElement('span'); ref.style.color = 'var(--fg-secondary)'; document.body.append(ref)
        const want = getComputedStyle(ref).color; ref.remove()
        const cs = getComputedStyle(b), r = b.getBoundingClientRect()
        return { tag: b.tagName, type: b.getAttribute('type'), h: r.height, font: parseFloat(cs.fontSize), rowFont: row ? parseFloat(getComputedStyle(row).fontSize) : NaN,
          color: cs.color, want, popup: b.getAttribute('aria-haspopup'), text: b.textContent, day, cursor: cs.cursor,
          ringOffset: parseFloat(cs.outlineOffset), ringStyle: cs.outlineStyle, ringW: parseFloat(cs.outlineWidth), focusVisible: b.matches(':focus-visible') }
      }, { s: moreSel, day: MORE_DAY })
      const tName = await axNameOf(`document.querySelector(${JSON.stringify(moreSel)})`)
      check(`ML-trigger${tag}`, Boolean(t) && t.tag === 'BUTTON' && t.type === 'button' && near(t.h, SPEC.row) && near(t.font, t.rowFont) && t.color === t.want && t.popup === 'dialog'
        && /^\+\d+$/u.test(t.text) && t.cursor === 'pointer' && /^2026年7月22日 星期三，還有 \d+ 個事件$/u.test(tName ?? ''),
        t ? `「+N」<${t.tag.toLowerCase()} type=${t.type}> 高 ${fmtPx(t.h)}、字 ${t.font}(事件列 ${t.rowFont})、色 ${t.color}(fg-secondary ${t.want})、aria-haspopup=${t.popup}、字「${t.text}」、名稱「${tName}」` : '找不到「+N」')
      // ML-ring:鍵盤焦點(Esc 回來的那一下)的焦點框往外(calendar.spec.md「焦點框」;focus-canonical.md 套回實測值表「+N」那一列)
      check(`ML-ring${tag}`, Boolean(t) && t.focusVisible && t.ringStyle !== 'none' && t.ringW > 0 && t.ringOffset > 0,
        t ? `「+N」焦點框:${t.ringStyle} ${t.ringW}px、offset ${t.ringOffset}px、:focus-visible ${t.focusVisible}(往外 = offset > 0)` : '找不到「+N」')
      // 真滑鼠點「+N」:開清單、不會變成在這天新增(「新增事件」對話框不出現)
      const at = await page.evaluate((s) => { const r = document.querySelector(s)?.getBoundingClientRect(); return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null }, moreSel)
      if (!at) { instrumentFails.push({ cell: `ML ${tag}`, detail: 'Esc 之後找不到「+N」' }); continue }
      await page.mouse.click(at.x, at.y)
      const reopened = await waitList('open')
      await frames(4)
      const created = await page.evaluate(() => [...document.querySelectorAll('[role="dialog"]')].some((d) => /^新增/u.test(d.querySelector('h2')?.textContent ?? '')))
      check(`ML-click${tag}`, reopened && !created, `點「+N」:清單${reopened ? '打開' : '沒打開'}、「新增事件」${created ? '出現了(點擊冒泡到格子)' : '沒出現'}`)
      if (!reopened) continue
      if (mutate?.listDom) await page.evaluate(mutate.listDom, { day: MORE_DAY })
      const m = await page.evaluate(({ ls, ms }) => {
        const c = document.querySelector(ls), more = document.querySelector(ms)
        const cell = more?.closest('[role="gridcell"]')
        if (!c || !cell) return null
        const header = c.querySelector('[data-slot="surface-header"]'), body = c.querySelector('[data-slot="surface-body"]'), title = header?.querySelector('h2')
        const rows = [...c.querySelectorAll('[role="listitem"]')]
        const titleOf = (el) => { const tm = el.querySelector('[data-calendar-time]'); return (tm ? el.textContent.replace(tm.textContent, '') : el.textContent).trim() }
        const box = (el) => { const r = el.getBoundingClientRect(); return { l: r.left, t: r.top, w: r.width, h: r.height, b: r.bottom, r: r.right } }
        const drawn = [...document.querySelectorAll(`[role="grid"] [data-calendar-covers~="${ms.match(/"(.+)"/)[1]}"]`)]
          .sort((a, b) => Number(a.dataset.calendarLane) - Number(b.dataset.calendarLane)).map(titleOf)
        const active = document.activeElement
        return {
          c: box(c), cell: box(cell), header: header ? box(header) : null, titleBox: title ? box(title) : null, body: body ? box(body) : null,
          headerLine: header ? parseFloat(getComputedStyle(header).borderBottomWidth) : NaN,
          tight: parseFloat(getComputedStyle(c).getPropertyValue('--layout-space-tight')),
          rows: rows.map((r) => ({ ...box(r), title: titleOf(r) })), drawn,
          firstFocus: Boolean(active && rows[0]?.contains(active) && active.tagName === 'BUTTON'),
          scroll: body ? { sh: body.scrollHeight, ch: body.clientHeight } : null,
        }
      }, { ls: listSel, ms: moreSel })
      if (!m || !m.header || !m.body || !m.titleBox || m.rows.length === 0) { instrumentFails.push({ cell: `ML ${tag}`, detail: '清單的標題列 / 內文 / 列量不到' }); continue }
      // ML-center:浮層中心 = 格子中心(水平 + 垂直,±0.5;這一格在畫面中間,不碰視窗邊)
      const dx = (m.c.l + m.c.w / 2) - (m.cell.l + m.cell.w / 2), dy = (m.c.t + m.c.h / 2) - (m.cell.t + m.cell.h / 2)
      check(`ML-center${tag}`, Math.abs(dx) <= 0.5 && Math.abs(dy) <= 0.5, `清單中心 − 格子中心 = (${fmtPx(dx)}, ${fmtPx(dy)})(規格:蓋在格子上、中心對中心)`)
      check(`ML-width${tag}`, m.c.w >= m.cell.w - 0.5, `清單寬 ${fmtPx(m.c.w)} ≥ 格寬 ${fmtPx(m.cell.w)}`)
      // ML-open:滑鼠開啟時焦點落在第一筆可點事件(popover.spec.md「A11y 預設」body 第一個控件)
      check(`ML-open${tag}`, m.firstFocus, `開啟後焦點${m.firstFocus ? '在第一筆事件' : '不在第一筆事件'}`)
      // ML-head:標題列底下不畫分隔線、標頭內容的底 → 第一列 = tight(header-first-gap NOT_COVERED 那一格的量法)
      const headGap = m.rows[0].t - m.titleBox.b
      check(`ML-head${tag}`, m.headerLine === 0 && near(headGap, m.tight), `標題列分隔線 ${m.headerLine}px、標題底 → 第一列 ${fmtPx(headGap)}(規格 tight ${m.tight})`)
      // ML-order:順序 = 格內排序(開始日早的在上 → 同一天長的在上 → 全天先 → 依開始時間 → 依標題),格內畫出來的照同一個相對順序
      const titles = m.rows.map((r) => r.title)
      const sub = m.drawn.every((d, i, a) => titles.indexOf(d) >= 0 && (i === 0 || titles.indexOf(d) > titles.indexOf(a[i - 1])))
      check(`ML-order${tag}`, JSON.stringify(titles) === JSON.stringify(MORE_DAY_ORDER) && sub,
        `清單順序 ${titles.join(' / ')};格內畫出來的 ${m.drawn.join(' / ')}${sub ? '(同一個相對順序)' : '(相對順序不同)'}`)
      // ML-rowh:清單每一列(全天長條、有時段)的外框高 = 列高 token(--tag-height-md,在浮層上量),與字型無關 ——
      // 本機字型下量一次,再把清單的行高放大到 3 倍量一次(模擬字型上下緣較大的平台:列的外框若由那一行的字型撐,會跟著變高;
      // 2026-11-26 Linux CI 有時段列 25、mac 24,ML-half 因此只在 Linux 紅)。量完拿掉放大,後面各格照常量。
      const rowH = await page.evaluate((ls) => {
        const c = document.querySelector(ls)
        const heights = () => [...c.querySelectorAll('[role="listitem"]')].map((r) => r.getBoundingClientRect().height)
        // 量 token 的探針脫離版面(浮層是有高度上限的 flex 欄,探針若是 flex 子項會被壓扁 —— 第一版量到 15.75)
        const probe = document.createElement('div'); probe.style.cssText = 'position:absolute;visibility:hidden;height:var(--tag-height-md)'; c.append(probe)
        const token = probe.getBoundingClientRect().height; probe.remove()
        const local = heights()
        const s = document.createElement('style'); s.textContent = `${ls} [role="list"] { line-height: 3 !important; }`; document.head.append(s)
        const stressed = heights(); s.remove()
        return { token, local, stressed }
      }, listSel)
      const fmtRows = (hs) => hs.map((h) => fmtPx(h).replace(/\.00$/u, '')).join(' / ')
      check(`ML-rowh${tag}`, rowH.local.length > 0 && [...rowH.local, ...rowH.stressed].every((h) => near(h, rowH.token)),
        `清單各列高 ${fmtRows(rowH.local)};行高放大 3 倍時 ${fmtRows(rowH.stressed)}(規格:每一列 = 列高 token --tag-height-md ${fmtPx(rowH.token)},與字型無關)`)
      // ML-half:捲在頂端時,內文區可見底邊切在第 N + 1 列的一半(N = 9;±1)
      const visBottom = m.body.t + m.scroll.ch
      const cut = m.rows.findIndex((r) => r.t < visBottom - 0.5 && r.b > visBottom + 0.5)
      const cutAt = cut >= 0 ? visBottom - m.rows[cut].t : NaN
      check(`ML-half${tag}`, cut === SPEC.moreListRows && Math.abs(cutAt - SPEC.row / 2) <= 1,
        `捲在頂端:可見底邊切在第 ${cut + 1} 列、切在列內 ${fmtPx(cutAt)}(規格:第 ${SPEC.moreListRows + 1} 列的一半 ${SPEC.row / 2});清單高 ${fmtPx(m.c.h)};各列高 ${fmtRows(m.rows.map((r) => r.h))}`)
      // ML-sticky / ML-bottom:捲到底 —— 標題列不動、內文頂邊 = 標題列底邊;最後一列底 → 內文區底 = tight(hug 容器底 = 頂的值)
      const end = await page.evaluate((ls) => {
        const c = document.querySelector(ls)
        const header = c.querySelector('[data-slot="surface-header"]'), body = c.querySelector('[data-slot="surface-body"]')
        const scroller = [body, c].find((el) => el.scrollHeight > el.clientHeight + 1 && /(auto|scroll)/.test(getComputedStyle(el).overflowY))
        if (!scroller) return { scrolled: false }
        scroller.scrollTop = scroller.scrollHeight
        const rows = [...c.querySelectorAll('[role="listitem"]')]
        const hb = header.getBoundingClientRect(), bb = body.getBoundingClientRect(), last = rows[rows.length - 1].getBoundingClientRect()
        const visible = Math.min(bb.bottom, c.getBoundingClientRect().bottom - parseFloat(getComputedStyle(c).borderBottomWidth))
        return { scrolled: scroller.scrollTop > 0, headerTop: hb.top, headerBottom: hb.bottom, bodyTop: bb.top, lastToBottom: visible - last.bottom }
      }, listSel)
      check(`ML-sticky${tag}`, end.scrolled && near(end.headerTop, m.header.t) && near(end.bodyTop, end.headerBottom),
        end.scrolled ? `捲到底:標題列頂 ${fmtPx(m.header.t)} → ${fmtPx(end.headerTop)}、內文頂 ${fmtPx(end.bodyTop)} vs 標題列底 ${fmtPx(end.headerBottom)}` : '清單捲不動(內容沒有超過上限?)')
      check(`ML-bottom${tag}`, end.scrolled && near(end.lastToBottom, m.tight), end.scrolled ? `捲到底:最後一列底 → 清單底 ${fmtPx(end.lastToBottom)}(規格 tight ${m.tight})` : '清單捲不動')
      // ML-ro:唯讀的「場地布置(場館排定)」跟別筆一樣是清單裡的按鈕,點了開它的詳情、只能看(判法同 RO3 / RO4)、清單留著、沒有變成新增;Esc 只收詳情。
      // 只在正式跑、或指名它的突變時跑(roPress = 清單開著之後才套)
      if (runs(mutate, 'roPress')) {
        if (mutate?.roPress) await page.evaluate(mutate.roPress)
        const roRow = page.locator(`${listSel} button[data-calendar-event-id="c1"]`)
        if ((await page.locator(`${listSel} [data-calendar-event-id="c1"]`).count()) !== 1) { instrumentFails.push({ cell: `ML-ro${tag}`, detail: '清單裡找不到唯讀的「場地布置」(範例資料改了?)' }); continue }
        const isButton = (await roRow.count()) === 1
        if (isButton) await roRow.click({ timeout: 5000 })
        const d = await readDetail({ poke: true })
        const listStays = Boolean(await page.$(`${listSel}[data-state="open"]`))
        const wrong = d.details ? [viewOnlyFieldsProblem(d), viewOnlyActionsProblem(d)].filter(Boolean).join(';') : ''
        check(`ML-ro${tag}`, isButton && d.details === 1 && d.name === '場地布置(場館排定)' && d.create === 0 && listStays && !wrong,
          `清單裡唯讀的「場地布置」${isButton ? '是按鈕' : '不是按鈕'}、點了開 ${d.details} 個詳情${d.name === null ? '' : `「${d.name}」`}、「新增事件」${d.create} 個、清單${listStays ? '留著' : '不見了'}${wrong ? `;${wrong}` : '、每一欄只能看、標題列只剩「關閉」'}(規格:唯讀的一樣點得開)`)
        if (!(await closeLayers(1))) { instrumentFails.push({ cell: `ML-ro${tag}`, detail: '詳情按 Esc 收不掉,量不到點外面關清單' }); continue }
      }
      // ML-outside:點清單外面(說明文字)關清單,焦點留在點的地方、不被搶回「+N」。
      // 說明區塊用範例自己掛的 data-story-notes 認(不靠 mb-2 這類間距 class —— 2026-11-27 R8 E2 改版面時拿掉 mb-2,這裡就找不到了)
      const outside = await page.evaluate(() => { const r = document.querySelector('[data-story-notes]')?.getBoundingClientRect(); return r ? { x: r.left + 4, y: r.top + 4 } : null })
      if (!outside) { instrumentFails.push({ cell: `ML ${tag}`, detail: '找不到清單外可點的說明文字' }); continue }
      await page.mouse.click(outside.x, outside.y)
      const closedOut = await waitList('closed')
      await frames(10)
      const stolen = await page.evaluate((s) => document.activeElement === document.querySelector(s), moreSel)
      check(`ML-outside${tag}`, closedOut && !stolen, `點外面:清單${closedOut ? '關了' : '沒關'}、焦點${stolen ? '被搶回「+N」' : '沒有被搶回「+N」'}`)
      // ML-switch / ML-switch-week(標準密度;BL-233 依賴升版回歸,新項待編號):一份「+N」清單開著時點另一份的「+N」= 換成那一份、焦點在它裡面。
      // calendar.spec.md 沒寫這一句,期望值 = 升版前鎖檔(@radix-ui/react-popover 1.1.15)的實際行為(2026-12-07 實測)。popover 1.3 起點外關閉延到 click 才判:
      // 沒有「按下就先關別一份」(calendar-grid-helpers.ts closeOtherMoreList)時,舊清單在新清單打開的同一刻收起、焦點還給舊「+N」,
      // 新清單判「焦點移到外面」也關 → 兩份都不見 → 紅。月格(本範例壓矮到 480 才有兩份「+N」)與週檢視時間格各量一次(兩處各自接線)。
      // 對照組(swallowPress):按下「+N」那一下不讓 React 收到(改從 document 補發給 Radix)→ 兩格必紅。
      if (density === 'md' && (!mutate || mutate.swallowPress)) {
        for (const [cell, story, squeeze, label] of [['ML-switch', STORY.moreList, 480, '「+N」清單 月格壓矮 480'], ['ML-switch-week', STORY.week, null, '週檢視「+N」']]) {
          const opened = squeeze ? Boolean(await open(story, { label, squeeze })) : await openCalendarView(story, { label })
          if (!opened) continue
          await moreSwitch(cell, mutate)
        }
      }
    }
  },
  // 今天剛好是 1 號:Inspector 拿掉 today 參數(元件改用 new Date()),時鐘釘在 2026-07-01 上午 10 點(本機時區)。
  // 不用網址傳日期:Storybook 的網址參數對 Date 型別的 arg 一律丟掉(實測 !date(...) 沒生效)。
  // 時鐘是整個 context 共用、釘了就回不去 —— 本區塊一律排在最後跑(其他區塊的 story 都明傳 today,本來也不受影響);
  // 不另開 context:沙箱裡的 Chromium 是 --single-process,開第二個 context 會整個崩掉(實測 SIGTRAP)。
  // ── DT 事件詳情浮層(設計規格「狀態行為:事件詳情開著」「狀態行為:從清單開詳情」;calendar.spec.md「事件詳情浮層」「點清單裡的事件」)──
  // 期望值由規格與 token 現算(tight / 一行標題高 / fg-secondary 讀浮層上的變數),不 import 元件常數;
  // sideOffset / collisionPadding 8 = elevation.spec.md「浮層間距（sideOffset）」與 popover.spec.md「Viewport 邊距 canonical」(calendar.spec.md 位置段指向它的用法 (2),不重述數值)。
  async detail(mutate) {
    const detailSel = '[data-calendar-event-detail]'
    const waitSel = (sel, state) => page.waitForFunction(({ s, st }) => {
      const el = document.querySelector(s)
      const shown = Boolean(el && el.getAttribute('data-state') === 'open' && !el.getAnimations().some((a) => a.playState === 'running'))
      return st === 'open' ? shown : !el
    }, { s: sel, st: state }, { timeout: 10000 }).then(() => true, () => false)
    for (const density of ['md', 'lg']) {
      const tag = `@${density}`
      const p = await open(STORY.detailOpen, { label: `事件詳情開著 ${tag}`, mutate, density })
      if (!p) continue
      if (!(await waitSel(detailSel, 'open'))) { instrumentFails.push({ cell: `DT ${tag}`, detail: 'play 打開的詳情等不到(story 改了?)' }); continue }
      if (mutate?.detailDom) await page.evaluate(mutate.detailDom)
      await frames(3)
      // DT-name:浮層的名字 = 事件標題本身(PopoverTitle 自動接 aria-labelledby;不念「編輯 …」)
      const name = await axNameOf(`document.querySelector(${JSON.stringify(detailSel)})`)
      check(`DT-name${tag}`, name === '設計審查', `詳情浮層名稱「${name}」(規格 = 事件標題「設計審查」)`)
      const g = await page.evaluate((s) => {
        const d = document.querySelector(s)
        const tile = document.querySelector('[data-calendar-tile][data-calendar-event-id="d1"]')
        if (!d || !tile) return null
        const header = d.querySelector('[data-slot="surface-header"]')
        const body = d.querySelector('[data-popover-body]')
        // token 在標題列那一層量(標題列的內距就是照那一層的值)
        const host = header?.parentElement ?? d
        const probe = (css) => { const el = document.createElement('div'); el.style.cssText = `position:absolute;visibility:hidden;${css}`; host.append(el); const v = el.getBoundingClientRect().height; el.remove(); return v }
        const tight = probe('height: var(--layout-space-tight)')
        const loose = probe('height: var(--layout-space-loose)')
        // 一行標題的高(事件詳情客製:PopoverTitle text-body-lg 行高 1.5 = 24,同 Dialog 標題;calendar.spec.md「事件詳情浮層」標題列)
        const titleLine = probe('height: calc(var(--font-body-lg-size) * 1.5)')
        // 控制項大小照頁面密度(只動版面間距一軸):sm 欄位高在浮層外的頁面上量
        const smOut = (() => { const el = document.createElement('div'); el.style.cssText = 'position:absolute;visibility:hidden;height:var(--field-height-sm)'; document.body.append(el); const v = el.getBoundingClientRect().height; el.remove(); return v })()
        const ref = document.createElement('span'); ref.style.color = 'var(--fg-secondary)'; d.append(ref); const secondary = getComputedStyle(ref).color; ref.remove()
        const dismiss = header?.querySelector('[data-dismiss]')
        const title = header?.querySelector('h2')
        const titleBox = title
        const fields = [...d.querySelectorAll('[data-calendar-detail-field]')]
        const r = (el) => el?.getBoundingClientRect()
        const dr = r(d), tr = r(tile), hr = r(header), br = r(body), xr = r(dismiss), ttr = r(titleBox)
        const rows = fields.map((f) => {
          const label = f.querySelector('[data-field-slot="label"]'); const value = f.querySelector('[data-field-slot="control"]')
          return { labelRight: r(label)?.right, valueLeft: r(value)?.left, valueBottom: r(value)?.bottom, field: f.getAttribute('data-calendar-detail-field'), labelTop: r(label)?.top, labelBottom: r(label)?.bottom, labelLeft: r(label)?.left, valueTop: r(value)?.top, fieldLeft: r(f)?.left, top: r(f)?.top, bottom: r(f)?.bottom, color: label ? getComputedStyle(label).color : null }
        })
        const last = fields.length ? r(fields[fields.length - 1]) : null
        // 標題列右側每一顆鈕(⋯ 操作、×)的中線
        const buttonMids = header ? [...header.querySelectorAll('button')].map((b) => { const x = r(b); return x.top + x.height / 2 }) : []
        return {
          tight, loose, titleLine, smOut, secondary, rows, buttonMids,
          detail: { left: dr.left, right: dr.right, top: dr.top, bottom: dr.bottom, width: dr.width }, tile: { left: tr.left, right: tr.right, top: tr.top }, vh: innerHeight,
          headerH: hr ? hr.height : NaN, headerLine: header ? parseFloat(getComputedStyle(header).borderBottomWidth) : NaN,
          dismissMid: xr ? xr.top + xr.height / 2 : NaN, dismissH: xr ? xr.height : NaN, titleMid: ttr ? ttr.top + ttr.height / 2 : NaN,
          titleFont: title ? parseFloat(getComputedStyle(title).fontSize) : NaN,
          // 標題字底(h2 那一行的底)→ 第一欄標籤頂;欄與欄 = 上一欄外框底 → 下一欄外框頂
          titleToFirst: ttr && rows[0] ? rows[0].labelTop - ttr.bottom : NaN,
          fieldGaps: rows.slice(1).map((row, i) => row.top - rows[i].bottom),
          bottomGap: last && br ? br.bottom - last.bottom : NaN,
          sideGap: last && br ? last.left - br.left : NaN,
          tileOpen: tile.hasAttribute('data-detail-open'),
        }
      }, detailSel)
      if (!g) { instrumentFails.push({ cell: `DT ${tag}`, detail: '找不到詳情浮層或「設計審查」那一段' }); continue }
      // DT-head【DT-TITLE(定)+ 2026-11-27 事件詳情客製】:標題列 = PopoverTitle 一行 16px 標題,上 tight、下 loose(標題 → 第一欄的 loose 只由標題列下內距給)、
      // 不畫底線;版面間距鎖標準(兩種密度都是 12 + 24 + 16 = 52),控制項大小照頁面密度(× 原生高 = 頁面的 sm 欄位高)。
      // 2026-11-27 前:14px 標題、上下 tight + 分隔線 1(45 + 1)
      check(`DT-head${tag}`, near(g.headerH, g.tight + g.titleLine + g.loose) && g.headerLine === 0 && near(g.titleFont, 16) && near(g.tight, 12) && near(g.loose, 16) && near(g.dismissH, g.smOut),
        `標題列高 ${fmtPx(g.headerH)}(規格 上 ${g.tight} + 一行標題 ${g.titleLine} + 下 ${g.loose})、底線 ${g.headerLine}(規格 0)、標題字 ${g.titleFont}px(規格 16)、` +
        `詳情裡 tight ${g.tight} / loose ${g.loose}(版面間距鎖標準 12 / 16)、× 高 ${fmtPx(g.dismissH)}(頁面 sm 欄位高 ${g.smOut})`)
      // DT-center(2026-11-27 user「這個變大的標題會與右邊的操作項目垂直置中嗎？」→「1. 照你建議」):標題中線 = 標題列每一顆鈕(⋯ / ×)的中線
      // (按鈕佔位 = 標題那一行的高 24,overlay-chrome-sizing.spec.md「可編輯標題的標題列」「slot = 標題那一行的高」)
      const offMid = g.buttonMids.filter((m) => !near(m, g.titleMid))
      check(`DT-center${tag}`, g.buttonMids.length >= 1 && offMid.length === 0,
        `標題中線 ${fmtPx(g.titleMid)};標題列 ${g.buttonMids.length} 顆鈕中線 ${g.buttonMids.map(fmtPx).join(' / ')}(規格:全部 = 標題中線)`)
      // DT-width:寬 = 344(DT-WIDTH-344(定);calendar.spec.md「事件詳情浮層」寬;之前是 360)
      check(`DT-width${tag}`, near(g.detail.width, SPEC.detailWidth), `詳情寬 ${fmtPx(g.detail.width)}(規格 ${SPEC.detailWidth})`)
      // DT-side:7/7 在星期的左半邊 → 先開右側、與事件隔 8、頂端對齊(calendar.spec.md「事件詳情浮層」位置【DT-DIRECTION(定)】子選單擺法);
      // 下方放不下時由 Popover 的碰撞往上推、底貼視窗留 collisionPadding(同 DT-side-right 的 topOk;寬鬆密度的詳情較高,
      // 在 900 高的視窗裡會被推上去幾 px —— 那是碰撞規則,不是擺法錯)
      const sideTopOk = near(g.detail.top, g.tile.top) || (g.detail.top < g.tile.top && near(g.detail.bottom, g.vh - DETAIL_SIDE.edge))
      check(`DT-side${tag}`, near(g.detail.left - g.tile.right, 8) && sideTopOk,
        `詳情左緣 − 事件右緣 ${fmtPx(g.detail.left - g.tile.right)}(規格 8)、詳情上緣 ${fmtPx(g.detail.top)} / 事件上緣 ${fmtPx(g.tile.top)}(下方放不下時:詳情底 ${fmtPx(g.detail.bottom)} / 視窗底 − ${DETAIL_SIDE.edge} = ${fmtPx(g.vh - DETAIL_SIDE.edge)})`)
      // DT-horizontal:每一欄標籤在左、值在右(標籤右緣 ≤ 值左緣、兩者上下有重疊),標籤左緣 = 欄位左緣【FIELD-HORIZONTAL(定)】
      const notHorizontal = g.rows.filter((row) => !(row.labelRight <= row.valueLeft + 0.5 && row.labelTop < row.valueBottom && row.valueTop < row.labelBottom && near(row.labelLeft, row.fieldLeft)))
      check(`DT-horizontal${tag}`, g.rows.length >= 4 && notHorizontal.length === 0, `欄位 ${g.rows.map((row) => row.field).join(' / ')};標籤不在左邊的:${notHorizontal.map((row) => row.field).join('、') || '無'}`)
      // DT-label:閱讀情境的標籤 = fg-secondary(../Field/field.spec.md「閱讀情境」)
      const wrongColor = g.rows.filter((row) => row.color !== g.secondary)
      check(`DT-label${tag}`, wrongColor.length === 0, `標籤色 ${[...new Set(g.rows.map((row) => row.color))].join(' / ')}(fg-secondary ${g.secondary})`)
      // DT-gap(2026-11-27 事件詳情客製,calendar.spec.md「事件詳情浮層」內距):標題字底 → 第一欄標籤頂 = loose、
      // 欄與欄 = 最後一欄 → 底 = 左右 = loose(16)
      const offGaps = g.fieldGaps.filter((x) => !near(x, g.loose))
      check(`DT-gap${tag}`, near(g.titleToFirst, g.loose) && g.fieldGaps.length >= 3 && offGaps.length === 0 && near(g.bottomGap, g.loose) && near(g.sideGap, g.loose),
        `標題字底 → 第一欄標籤頂 ${fmtPx(g.titleToFirst)}(規格 loose ${g.loose})、欄與欄 ${g.fieldGaps.map(fmtPx).join(' / ')}(規格 loose ${g.loose})、最後一欄 → 底 ${fmtPx(g.bottomGap)}、左 ${fmtPx(g.sideGap)}(規格 loose ${g.loose})`)
      // DT-mark:打開詳情的那一段帶 data-detail-open(維持滑過色)
      check(`DT-mark${tag}`, g.tileOpen, `「設計審查」那一段${g.tileOpen ? '' : '沒有'}帶 data-detail-open`)
      // DT-esc:Esc 關詳情、焦點回打開它的那一段
      await page.keyboard.press('Escape')
      const closed = await waitSel(detailSel, 'closed')
      await frames(4)
      const escFocus = await page.evaluate(() => document.activeElement?.getAttribute('data-calendar-event-id') === 'd1')
      check(`DT-esc${tag}`, closed && escFocus, `Esc 後詳情${closed ? '關了' : '沒關'}、焦點${escFocus ? '回到「設計審查」' : '不在「設計審查」'}`)
      if (!closed) { await page.keyboard.press('Escape'); await waitSel(detailSel, 'closed') }
      // DT-side-right / DT-side-flip【DT-DIRECTION(定)】:子選單擺法 = 先開右側、右側放不下由碰撞翻左,不依那一天在星期的哪一半換邊
      //(calendar.spec.md「事件詳情浮層」位置 → popover.spec.md「禁止事項」用法 (2))。被點的是 7/24(星期五,右邊數來第二欄)「客戶會議」:
      //   right:情境(不是突變)把 Calendar 根元素收窄到 roomWidth(月曆右邊留出空位)—— 它仍在星期的右半邊,但右側放得下 → 照樣開右側、隔 8;
      //         2026-11-26 前「朝格陣中央」的寫法在這裡往左開 → 紅。
      //   flip:原版面右側放不下 → 翻到左側:事件左緣 − 詳情右緣 = 8、詳情不出視窗。
      //   兩者垂直都對齊事件上緣;放不下時被推回視窗內、底留 8(同 DT-list)。前提(右半邊 / 右側放不放得下)在量測時現算,不成立 = 儀器失效,不讀成通過。
      const sideSample = async (cell, room) => {
        const tileSel = `[data-calendar-tile][data-calendar-event-id="${DETAIL_SIDE.eventId}"]`
        await page.evaluate((w) => { const root = document.querySelector('[role="grid"]')?.parentElement; if (root) root.style.width = w ? `${w}px` : '' }, room)
        await frames(4)
        let m = null
        if (!(await page.$(tileSel))) instrumentFails.push({ cell: `${cell}${tag}`, detail: '找不到 7/24「客戶會議」那一段(範例資料變了?)' })
        else {
          await page.click(tileSel)
          if (!(await waitSel(detailSel, 'open'))) instrumentFails.push({ cell: `${cell}${tag}`, detail: '點「客戶會議」後等不到詳情' })
          else {
            if (mutate?.sideDom) await page.evaluate(mutate.sideDom, { d: detailSel, t: tileSel, gap: DETAIL_SIDE.gap, edge: DETAIL_SIDE.edge })
            await frames(3)
            m = await page.evaluate(({ d, t }) => {
              const detail = document.querySelector(d), tile = document.querySelector(t)
              const gridCell = tile?.closest('[role="gridcell"]')
              if (!detail || !tile || !gridCell) return null
              const cells = [...gridCell.parentElement.children].filter((el) => el.getAttribute('role') === 'gridcell')
              const dr = detail.getBoundingClientRect(), tr = tile.getBoundingClientRect()
              return { col: cells.indexOf(gridCell), cols: cells.length, tile: { left: tr.left, right: tr.right, top: tr.top }, detail: { left: dr.left, right: dr.right, top: dr.top, bottom: dr.bottom, width: dr.width },
                vw: document.documentElement.clientWidth, vh: document.documentElement.clientHeight }
            }, { d: detailSel, t: tileSel })
            await page.keyboard.press('Escape'); await waitSel(detailSel, 'closed')
          }
        }
        await page.evaluate(() => { const root = document.querySelector('[role="grid"]')?.parentElement; if (root) root.style.width = '' })
        await frames(4)
        if (!m) return null
        const fitsRight = m.tile.right + DETAIL_SIDE.gap + m.detail.width + DETAIL_SIDE.edge <= m.vw
        const topOk = near(m.detail.top, m.tile.top) || (m.detail.top < m.tile.top && near(m.detail.bottom, m.vh - DETAIL_SIDE.edge))
        return { ...m, fitsRight, topOk, rightHalf: m.col > (m.cols - 1) / 2 }
      }
      const sr = await sideSample('DT-side-right', DETAIL_SIDE.roomWidth)
      if (sr && !(sr.rightHalf && sr.fitsRight)) instrumentFails.push({ cell: `DT-side-right${tag}`, detail: `情境沒成立:第 ${sr.col + 1} / ${sr.cols} 欄${sr.rightHalf ? '' : '(不在右半邊)'}、右側${sr.fitsRight ? '' : '放不下'}(事件右緣 ${fmtPx(sr.tile.right)} + 8 + 詳情寬 ${fmtPx(sr.detail.width)} + 8 vs 視窗 ${sr.vw})` })
      else if (sr) check(`DT-side-right${tag}`, near(sr.detail.left - sr.tile.right, DETAIL_SIDE.gap) && sr.topOk,
        `右半邊(第 ${sr.col + 1} / ${sr.cols} 欄)但右側放得下:詳情左緣 − 事件右緣 ${fmtPx(sr.detail.left - sr.tile.right)}(規格 8,先開右側)、詳情上緣 ${fmtPx(sr.detail.top)} / 事件上緣 ${fmtPx(sr.tile.top)}`)
      const sf = await sideSample('DT-side-flip', 0)
      if (sf && !(sf.rightHalf && !sf.fitsRight)) instrumentFails.push({ cell: `DT-side-flip${tag}`, detail: `情境沒成立:第 ${sf.col + 1} / ${sf.cols} 欄、右側${sf.fitsRight ? '放得下' : '放不下'}(要在右半邊且右側放不下)` })
      else if (sf) check(`DT-side-flip${tag}`, near(sf.tile.left - sf.detail.right, DETAIL_SIDE.gap) && sf.detail.left >= DETAIL_SIDE.edge - 0.5 && sf.topOk,
        `右半邊(第 ${sf.col + 1} / ${sf.cols} 欄)右側放不下:事件左緣 − 詳情右緣 ${fmtPx(sf.tile.left - sf.detail.right)}(規格 8,翻到左側)、詳情左緣 ${fmtPx(sf.detail.left)}(≥ 8)、詳情上緣 ${fmtPx(sf.detail.top)} / 事件上緣 ${fmtPx(sf.tile.top)}`)
      // DT-time-fit(calendar.spec.md「事件詳情浮層」寬:起訖拆兩列、一列一端的前提,2026-12-08 BL-353;寬 344):
      // 「設計審查」的「開始」「結束」各自進編輯 → 那一個 DatePicker showTime 的字(預設 zh-TW「2026/07/07 上午10:00」)不被裁。
      // 判準與截斷提示同一個(hooks/use-truncated.ts 預設:text-overflow: ellipsis 的元素 scrollWidth > clientWidth 才算被裁);訊息印要的寬 / 分到的寬 = 實量。
      // 對照組(timeFit)把詳情壓到 200 → 這一格紅(證明量得到「被裁」)。
      if (!mutate || mutate.timeFit) {
        const tile = '[data-calendar-tile][data-calendar-event-id="d1"]'
        const ends = []
        let lost = null
        for (const which of ['start', 'end']) {
          const field = `${detailSel} [data-calendar-detail-field="${which}"]`
          await page.click(tile)
          if (!(await waitSel(detailSel, 'open'))) { lost = `點「設計審查」詳情沒打開(${which})`; break }
          await page.click(`${field} button`).catch(() => {})
          const editing = await page.waitForFunction((f) => Boolean(document.querySelector(`${f} [aria-haspopup="dialog"]`)), field, { timeout: 5000 }).then(() => true, () => false)
          if (!editing) { lost = `「${which === 'start' ? '開始' : '結束'}」沒進編輯(找不到 DatePicker 的觸發欄位)`; break }
          await frames(3)
          const m = await page.evaluate(({ f, d }) => {
            const trigger = document.querySelector(`${f} [aria-haspopup="dialog"]`)
            const el = trigger && [trigger, ...trigger.querySelectorAll('*')].find((x) => getComputedStyle(x).textOverflow === 'ellipsis')
            return { width: document.querySelector(d)?.getBoundingClientRect().width ?? NaN, text: (el?.textContent ?? '').trim(), need: el?.scrollWidth ?? NaN, have: el?.clientWidth ?? NaN }
          }, { f: field, d: detailSel })
          ends.push({ which, ...m })
          // 收:一下一層 —— 日期浮層 → 取消編輯 → 關詳情;詳情還開著才再按。每一下之後等浮層穩定(收起中的那一層從 DOM 消失)再看,
          // 不賭固定 350ms(BL-174 同族:收起中的日期浮層還在層堆疊裡,下一下會被它吃掉)
          for (let i = 0; i < 4 && (await page.$(`${detailSel}[data-state="open"]`)); i++) { await page.keyboard.press('Escape'); await layersSettled([DATE_POPOVER, detailSel]); await frames(4) }
          await waitSel(detailSel, 'closed')
        }
        if (lost) instrumentFails.push({ cell: `DT-time-fit${tag}`, detail: `${lost} —— 量不到` })
        else if (ends.some((e) => !e.text)) instrumentFails.push({ cell: `DT-time-fit${tag}`, detail: `編輯中有一欄沒有字(${ends.map((e) => `${e.which}「${e.text}」`).join(' / ')})—— 量不到截斷` })
        else check(`DT-time-fit${tag}`, ends.every((e) => e.need <= e.have),
          `詳情寬 ${fmtPx(ends[0].width)};編輯中 ${ends.map((e) => `${e.which === 'start' ? '開始' : '結束'}「${e.text}」要 ${e.need} / 分到 ${e.have}`).join('、')}(規格:兩欄都不被裁)`)
      }
      // DT-outside(標準密度):減少動態下,地點改到一半點頁面空白 = 先提交再關(calendar.spec.md「點外面」(1));再打開看得到新的地點。
      // 對照組(outsideAsEscape)改成按 Esc 取消編輯、再按 Esc 關 → 地點沒存 → 紅(證明這一格看得到「沒提交」)
      if (density === 'md' && (!mutate || mutate.outsideAsEscape)) {
        const tile = '[data-calendar-tile][data-calendar-event-id="d1"]'
        const field = `${detailSel} [data-calendar-detail-field="location"]`
        const newPlace = '台北辦公室 5F 訓練教室'
        await page.emulateMedia({ reducedMotion: 'reduce' })
        await page.click(tile)
        const reopened = await waitSel(detailSel, 'open')
        await page.click(`${field} button`).catch(() => {})
        const input = await page.waitForSelector(`${field} input`, { timeout: 5000 }).catch(() => null)
        if (!reopened || !input) instrumentFails.push({ cell: 'DT-outside', detail: `詳情${reopened ? '' : '沒'}打開、地點${input ? '' : '沒'}進編輯 —— 量不到點外面` })
        else {
          await input.fill(newPlace)
          if (mutate?.outsideAsEscape) { await page.keyboard.press('Escape'); await frames(2); await page.keyboard.press('Escape') }
          else await page.mouse.click(5, 5) // 範例外框的內距(不在月曆上,點了不會新增事件)
          const gone = await waitSel(detailSel, 'closed')
          await frames(4)
          await page.click(tile)
          await waitSel(detailSel, 'open')
          const shown = await page.evaluate((s) => document.querySelector(s)?.textContent ?? '', field)
          check('DT-outside', gone && shown.includes(newPlace), `減少動態下改地點、點外面:詳情${gone ? '關了' : '沒關'},再打開地點「${shown.replace(/^地點/u, '')}」(規格:先提交再關 → 「${newPlace}」)`)
          await page.keyboard.press('Escape'); await waitSel(detailSel, 'closed')
        }
        await page.emulateMedia({ reducedMotion: null })
      }
      // DT-switch-same / DT-switch(標準密度;BL-233 依賴升版回歸,新項待編號):詳情開著時再點同一筆 = 詳情留著;點另一筆 = 換成那一筆
      // (標記移到那一段、焦點在詳情裡)。calendar.spec.md「點外面」沒寫這兩句,期望值 = 升版前鎖檔(@radix-ui/react-popover 1.1.15)的實際行為(2026-12-07 實測)。
      // popover 1.3 起點外關閉延到 click 才判:沒有「按下就先關」(calendar-detail-state.ts pressDetailOpener)時,click 打開那一筆之後
      // 延後的點外關閉再把它關掉 → 兩格紅。對照組(swallowPress):按下事件方塊那一下不讓 React 收到(改從 document 補發給 Radix)→ 兩格必紅。
      if (density === 'md' && (!mutate || mutate.swallowPress)) {
        const settled = () => page.waitForFunction((s) => {
          const el = document.querySelector(s)
          return !el || (el.getAttribute('data-state') === 'open' && !el.getAnimations().some((a) => a.playState === 'running'))
        }, detailSel, { timeout: 10000 }).then(() => true, () => false)
        const readSwitch = () => page.evaluate((s) => {
          const d = document.querySelector(`${s}[data-state="open"]`)
          const marked = [...document.querySelectorAll('[data-calendar-tile][data-detail-open]')].map((t) => t.getAttribute('data-calendar-event-id'))
          return { open: Boolean(d), marked: marked.join(' / '), focusIn: Boolean(d && d.contains(document.activeElement)) }
        }, detailSel)
        // 點得到的點:方塊左段(最多 40)正中、命中的是方塊自己(沒被詳情蓋住);id 給 null = 「設計審查」以外的第一筆
        const hittable = (id) => page.evaluate(({ s, id }) => {
          for (const t of document.querySelectorAll('[data-calendar-tile][data-calendar-event-id]')) {
            const own = t.getAttribute('data-calendar-event-id')
            if (id ? own !== id : own === 'd1') continue
            const r = t.getBoundingClientRect(); if (r.width < 24) continue
            const x = r.left + Math.min(r.width / 2, 40), y = r.top + r.height / 2
            const hit = document.elementFromPoint(x, y)
            if (hit && t.contains(hit) && !hit.closest(s)) return { x, y, id: own, name: (t.getAttribute('aria-label') ?? '').split('，')[0] }
          }
          return null
        }, { s: detailSel, id })
        if (mutate?.swallowPress) await page.evaluate(swallowPress, mutate.swallowPress)
        await page.click('[data-calendar-tile][data-calendar-event-id="d1"]')
        const opened = await waitSel(detailSel, 'open')
        const a = opened ? await hittable('d1') : null
        if (!a) instrumentFails.push({ cell: 'DT-switch-same', detail: `詳情${opened ? '開了,但「設計審查」被詳情蓋住' : '沒打開'} —— 量不到再點同一筆` })
        else {
          await page.mouse.click(a.x, a.y); await frames(4); await settled(); await frames(4)
          const s0 = await readSwitch()
          check('DT-switch-same', s0.open && s0.marked === 'd1' && s0.focusIn,
            `詳情開著時再點「設計審查」:詳情${s0.open ? '開著' : '關了'}、帶標記的那一段 ${s0.marked || '(無)'}、焦點${s0.focusIn ? '在詳情裡' : '不在詳情裡'}(期望 = 升版前:留著、標記 d1、焦點在詳情裡)`)
          if (!s0.open) { await page.click('[data-calendar-tile][data-calendar-event-id="d1"]'); await waitSel(detailSel, 'open') }
        }
        const b = (await page.$(`${detailSel}[data-state="open"]`)) ? await hittable(null) : null
        if (!b) instrumentFails.push({ cell: 'DT-switch', detail: '詳情沒開著,或找不到沒被詳情蓋住的另一筆 —— 量不到換一筆' })
        else {
          await page.mouse.click(b.x, b.y); await frames(4); await settled(); await frames(4)
          const s1 = await readSwitch()
          check('DT-switch', s1.open && s1.marked === b.id && s1.focusIn,
            `詳情開著時點另一筆「${b.name}」:詳情${s1.open ? '開著' : '關了'}、帶標記的那一段 ${s1.marked || '(無)'}(應 = ${b.id})、焦點${s1.focusIn ? '在詳情裡' : '不在詳情裡'}(期望 = 升版前:換成那一筆、焦點在詳情裡)`)
        }
        for (let i = 0; i < 3 && (await page.$(`${detailSel}[data-state="open"]`)); i++) { await page.keyboard.press('Escape'); await frames(4) }
        await waitSel(detailSel, 'closed')
      }
      if (density !== 'md' || mutate) continue
      // DT-commit / DT-blank(只在標準密度、正式跑):改標題 → 月格跟著換;清空提交 → 還原原值
      const tileSel = '[data-calendar-tile][data-calendar-event-id="d1"]'
      const editTitle = async (text) => {
        await page.click(tileSel)
        if (!(await waitSel(detailSel, 'open'))) return false
        await page.click(`${detailSel} [data-calendar-detail-field="title"] button`)
        const input = await page.waitForSelector(`${detailSel} [data-calendar-detail-field="title"] input`, { timeout: 5000 }).catch(() => null)
        if (!input) return false
        await input.fill(text)
        await page.keyboard.press('Enter')
        await frames(4)
        return true
      }
      // 事件名稱 = labels.event 的「{標題}，{時間}」(calendar.tsx DEFAULT_LABELS)
      const renamed = '設計審查 第二輪'
      const okCommit = await editTitle(renamed)
      const tileName1 = await axNameOf(`document.querySelector(${JSON.stringify(tileSel)})`)
      const detailName1 = await axNameOf(`document.querySelector(${JSON.stringify(detailSel)})`)
      check('DT-commit', okCommit && (tileName1 ?? '').startsWith(`${renamed}，`) && detailName1 === renamed, `改標題後月格「${tileName1}」、詳情名稱「${detailName1}」`)
      await page.keyboard.press('Escape'); await waitSel(detailSel, 'closed'); await frames(2)
      const okBlank = await editTitle('')
      const tileName2 = await axNameOf(`document.querySelector(${JSON.stringify(tileSel)})`)
      check('DT-blank', okBlank && (tileName2 ?? '').startsWith(`${renamed}，`), `清空提交後月格「${tileName2}」(規格:清空 = 還原原值)`)
      await page.keyboard.press('Escape'); await waitSel(detailSel, 'closed')
    }
    // DT-list:從「+N」清單開(設計規格「狀態行為:從清單開詳情」;子選單擺法先開右,7/22 右側放得下 → 往右):清單不關、詳情貼著清單外緣 8、上緣對齊那一列;
    // Esc 一次一層:第一下關詳情、焦點回那一列,第二下關清單、焦點回「+N」
    const p = await open(STORY.detailFromList, { label: '從清單開詳情', mutate })
    if (!p) return
    const listSel = `[data-calendar-more-list="${MORE_DAY}"]`
    if (!(await waitSel(detailSel, 'open'))) { instrumentFails.push({ cell: 'DT-list', detail: 'play 打開的詳情等不到(story 改了?)' }); return }
    if (mutate?.detailDom) await page.evaluate(mutate.detailDom)
    await frames(3)
    const l = await page.evaluate(({ d, s }) => {
      const detail = document.querySelector(d), list = document.querySelector(s)
      const row = list?.querySelector('[data-calendar-event-id="c3"]')
      if (!detail || !list || !row) return null
      const dr = detail.getBoundingClientRect(), lr = list.getBoundingClientRect(), rr = row.getBoundingClientRect()
      return { gap: dr.left - lr.right, top: dr.top, bottom: dr.bottom, rowTop: rr.top, viewportH: document.documentElement.clientHeight, rowOpen: row.hasAttribute('data-detail-open') }
    }, { d: detailSel, s: listSel })
    // 垂直:對齊那一列上緣;放不下時被推回視窗內、底留 collisionPadding 8(calendar.spec.md「事件詳情浮層」的「位置」→ elevation.spec.md「擺放」第 3 條)—— 兩者之一
    const vOk = l && (near(l.top, l.rowTop) || (l.top < l.rowTop && near(l.bottom, l.viewportH - 8)))
    check('DT-list', Boolean(l) && near(l.gap, 8) && vOk && l.rowOpen,
      l ? `詳情左緣 − 清單右緣 ${fmtPx(l.gap)}(規格 8)、詳情上緣 ${fmtPx(l.top)} / 那一列上緣 ${fmtPx(l.rowTop)}(放不下時底 ${fmtPx(l.bottom)} = 視窗 ${l.viewportH} − 8)、那一列${l.rowOpen ? '' : '沒有'}帶 data-detail-open` : '找不到清單 / 詳情 / 那一列')
    await page.keyboard.press('Escape')
    const detailClosed = await waitSel(detailSel, 'closed')
    await frames(4)
    const first = await page.evaluate(({ s }) => ({ listOpen: Boolean(document.querySelector(s)), onRow: document.activeElement?.getAttribute('data-calendar-event-id') === 'c3' }), { s: listSel })
    await page.keyboard.press('Escape')
    const listClosed = await waitSel(listSel, 'closed')
    await frames(4)
    const onMore = await page.evaluate((day) => document.activeElement === document.querySelector(`[data-calendar-more="${day}"]`), MORE_DAY)
    check('DT-esc-layers', detailClosed && first.listOpen && first.onRow && listClosed && onMore,
      `第一下 Esc:詳情${detailClosed ? '關了' : '沒關'}、清單${first.listOpen ? '還在' : '被關了'}、焦點${first.onRow ? '回那一列' : '不在那一列'};第二下:清單${listClosed ? '關了' : '沒關'}、焦點${onMore ? '回「+N」' : '不在「+N」'}`)
    await detailDeep(mutate, { waitSel, detailSel, listSel })
  },
  // ── 週 / 日 / 議程(calendar-views.spec.md;2026-11-28 第二段第一批)──────────────────────────────────────
  // 量像素(M32),不看 class。範例 = 展示「團隊行事曆:切換日、週、月、議程」(today 釘在 7/15 10:20)與「團隊行事曆:議程」;視窗 1280 × 900。
  //   V1 時間欄:星期列 / 全天列 / 時間格三塊的時間欄同寬(±0.5),寬 = 字的內距 8 × 2 + 最寬刻度字 + 格線 1(8 = 格子內距 4 + 字的內距 4
  //      【TIMECOL-INSET(定)】,2026-11-29 前是 4 × 2;字寬在頁面裡用同一個字型量)。
  //   V9 時間欄的字:最寬那一個刻度字離欄左 = 8、離欄線 = 8;每一個刻度字離欄線 = 8(靠右);三塊的欄線(欄的右緣)同一條 x(±0.5)。
  //   V14 刻度字壓在整點線上【HOUR-LABEL-ON-LINE(定)】(calendar-views.spec.md「時間欄」;user 2026-12-09 選「壓在整點線上（建議）」):
  //      1–23 時各一個字、0 時那一格沒有看得見的字;每個字(字形框)的上下中心 = 它那條整點線的中心 ±0.5
  //      (h 時那條線 = 第一天第 2h − 1 格的底線,畫在那一格底部裡面:中心 = 那一格底 − 線寬 / 2)。2026-12-09 前字在整點線下 4、24 高的框裡置中(中心在線下 16.5)。
  //   V2 事件方塊上下各離線 2【SLOT-29(定)】(calendar-views.spec.md「事件方塊」位置;量方塊到線,不量算式):開始與結束都落在半點格線上、不在 0:00 / 24:00 的每一塊,
  //      開始那條線 = 前一格的底線(border-b,在那一格底部裡面)、方塊上緣 − 那條線的下緣 = 1;結束那條線的上緣 − 方塊下緣 = 1。
  //      先量前提:至少量到 5 塊、其中有「衝刺規劃會議」(14:00–15:30,2026-11-29 前實量上縫 1、下縫 0)。V2b「+N」方塊同一條(至少 1 塊)。
  //   V10 星期列整組置中【WEEK-HEAD-CENTER(定)】:週與日檢視每個欄頭,「星期 + 日期框」看得見的那一組左右離欄的內緣相等(±0.5;欄的內緣扣掉自己的格線)。
  //   V11 議程有框時框跟著內容長(calendar-views.spec.md「議程」框的高度與捲動):少量事件(前提:捲動區內容不比可視高)時框的內緣底 = 最後一天底(±0.5)、
  //      框底到容器底 > loose(框真的沒撐滿);按 › 翻到沒有事件的一段,框的內緣底 = 「沒有事件」那一列底。
  //   V3 重疊與「+N」【OVERLAP(定)、MORE-BLOCK(定)】:7/15 9:30 四筆 —— 「+N」右緣 = 格子內緣右 − 2、讓出的那一道 = 字寬 + 8 × 2 + 框 1 × 2 + 縫 2 × 2
  //      (取整往上)、看得見的筆數 = max(1, ⌊(欄寬 − 那一道) ÷ 60⌋)、「+N」的 N = 4 − 看得見的筆數、看得見的方塊平分左邊、互不重疊、不壓到「+N」。
  //   V4 現在時間線:只在今天那一欄、中線在 10:20(= 620 分 × 0.8)±1、左右 = 那一欄、顏色 = 今天日期框的實心底(--info)。
  //   V5 只有時間格捲:一開始捲到 07:00(scrollTop = 7 × 58,半小時一格 29【SLOT-29(定)】);往下捲 200 後星期列與全天列不動。
  //   V6 深色不透出格線:深色主題下「Q3 規劃工作坊」(14:00–16:30,跨過 15:00 與 16:00 兩條整點線)方塊裡,整點線那一列像素 = 方塊底色(每色版差 ≤ 2)。
  //   V7 議程【AGENDA(定)】:第一天那一格 日期框離格左 / 格頂 = loose、事件欄左緣 = 格左 + loose + 最寬日期欄 + loose、日期與事件之間沒有直線、天與天之間一條 1px 線。
  //   V7R 兩行的列【AGENDA-ROW(定)】:V7R-date 日期對標題 / 星期對第二行 / 日期框 24 / 置中;V7R-row 留白、色條、字的左緣、列距 4;V7R-text 第幾天、過夜、起、至、地點;V7R-weight 標題 14 / 500、第二行 14 / 400【AGENDA-TITLE(定)】;V7R-name 讀屏名稱念得到第幾天與地點;V7R-month 每天寫月份;V7R-today 今天的藍底左右多出 8、不佔欄寬【AGENDA-DATE(定)】。
  //   V7S 議程載入中:兩條骨架,列高、中線、左緣跟真的兩行列一樣,md / lg。
  //   V8 鍵盤【VIEW-KB(定)】:整個格陣只有一個 Tab 停靠點,停在今天(7/15)的 07:00 那一格。
  // 詳情標籤欄(calendar.spec.md「事件詳情浮層」「標籤欄多寬」、field-group.spec.md「標籤欄寬」):標籤在左,標籤欄寬由整組最長的標籤決定、
  // 有上限、超過就換行。四種語言 × 會議 / 任務(含產品加的欄位)/ 只能看 / 欄位名特別長的會議。四種語言的字寬差很多,只看中文看不出歪。
  //   DT-lang-line  每一列的值從同一條左線開始(第一個看得見的東西,±0.5)
  //   DT-lang-width 標籤欄整組同寬 = 最長的標籤(不留空、不擠);太長時停在行事曆定的上限
  //   DT-lang-cut   標籤一個字都沒被切:沒有刪節號、字沒有超出標籤欄或被裁掉
  //   DT-lang-wrap  比標籤欄長的名稱換行,其他列不受影響(一行、一樣高);四筆裡內建欄位的名稱都是一行
  //   DT-lang-mid   標籤第一行與值第一行同中線(±0.5)
  //   DT-lang-time  開始 / 結束編輯中的日期加時間不被切(含名稱特別長、標籤欄最寬的那一筆 = 上限沒有定得太大)
  //   DT-lang-max   名稱特別長時,最寬的日期加時間右邊只剩一點空(≤ DETAIL_ROOM_MAX)= 上限沒有定得太小
  //   DT-lang-error 結束早於開始的那一句:在值那一欄、不蓋到控件與下一列、自己不被切
  async detailLang(mutate) {
    const detailSel = DETAIL_SEL
    const waitSel = (sel, state) => page.waitForFunction(({ s, st }) => {
      const el = document.querySelector(s)
      return st === 'open' ? Boolean(el && el.getAttribute('data-state') === 'open' && !el.getAnimations().some((a) => a.playState === 'running')) : !el
    }, { s: sel, st: state }, { timeout: 10000 }).then(() => true, () => false)
    const KINDS = [['mx2', '會議', 8], ['mx1', '任務', 5], ['mx7', '只能看', 3], ['long-names', '名稱特別長', 10]]
    const want = mutate?.langParts ?? ['rows', 'time', 'error']
    for (const lang of mutate?.langs ?? Object.keys(DETAIL_LANGS)) {
      let onLong = null
      const openOf = async (id) => {
        const long = id === 'long-names'
        if (onLong !== long) {
          if (!(await open(long ? STORY.detailLongNames : STORY.taskDetail, { label: `詳情的語言 ${lang}${long ? '(欄位名特別長)' : ''}`, args: `language:${lang}`, mutate }))) return false
          onLong = long
        }
        await page.click(`[data-calendar-tile][data-calendar-event-id="${id}"]`).catch(() => {})
        if (!(await waitSel(detailSel, 'open'))) { instrumentFails.push({ cell: `DT-lang@${lang}`, detail: `點「${id}」後詳情沒開` }); return false }
        await frames(4)
        return true
      }
      const shut = async () => {
        for (let i = 0; i < 4 && (await page.$(`${detailSel}[data-state="open"]`)); i++) { await page.keyboard.press('Escape'); await layersSettled([`[role="dialog"][aria-label="${DETAIL_LANGS[lang].panel}"]`, detailSel]); await frames(4) }
        return waitSel(detailSel, 'closed')
      }
      if (want.includes('rows')) {
        const all = []
        for (const [id, kind, least] of KINDS) {
          if (!(await openOf(id))) continue
          const m = await page.evaluate(DETAIL_ROWS, detailSel)
          if (m.rows.length !== least || m.rows.some((r) => !r.label || r.value == null)) instrumentFails.push({ cell: `DT-lang@${lang}`, detail: `${kind}量到 ${m.rows.length} 列(應 ${least})、${m.rows.filter((r) => !r.label || r.value == null).length} 列量不到標籤或值` })
          else all.push({ kind, ...m })
          await shut()
        }
        if (!all.length) continue
        const say = (bad, ok) => (bad.length ? `${bad.slice(0, 5).join(';')}${bad.length > 5 ? `;…共 ${bad.length} 列` : ''}` : ok)
        const lineBad = all.flatMap(({ kind, rows }) => rows.filter((r) => !near(r.value, rows[0].value)).map((r) => `${kind}「${r.label}」${fmtPx(r.value)} ≠ ${fmtPx(rows[0].value)}`))
        check(`DT-lang-line@${lang}`, lineBad.length === 0, say(lineBad, all.map(({ kind, rows }) => `${kind} ${rows.length} 列都在 ${fmtPx(rows[0].value)}`).join('、')))
        // 上限的數字住行事曆自己(calendar.spec.md),這裡不重寫一份:拿名稱特別長那一筆畫出來的標籤欄當「最寬到哪」,
        // 其餘的 = 最長的標籤、不超過它;上限本身由 DT-lang-time(不能太大)與 DT-lang-max(不能太小)量
        const widest = (rows) => Math.max(...rows.map((r) => r.natural)), long = all.find((a) => a.kind === '名稱特別長')
        if (!long) instrumentFails.push({ cell: `DT-lang-width@${lang}`, detail: '沒量到名稱特別長的那一筆 —— 不知道標籤欄最寬到哪' })
        else {
          const limit = Math.max(...long.rows.map((r) => r.column))
          const widthBad = all.flatMap(({ kind, rows }) => rows.filter((r) => !near(r.column, Math.min(widest(rows), limit), 1)).map((r) => `${kind}「${r.label}」標籤欄 ${fmtPx(r.column)}(最長的標籤 ${fmtPx(widest(rows))}、名稱特別長時 ${fmtPx(limit)})`))
          check(`DT-lang-width@${lang}`, widthBad.length === 0, say(widthBad, all.map(({ kind, rows }) => `${kind} ${fmtPx(rows[0].column)}(最長的標籤 ${fmtPx(widest(rows))})`).join('、')))
        }
        const cutBad = all.flatMap(({ kind, rows }) => rows.filter((r) => r.cut).map((r) => `${kind}「${r.label}」${r.cut}`))
        check(`DT-lang-cut@${lang}`, cutBad.length === 0, say(cutBad, `${all.reduce((n, a) => n + a.rows.length, 0)} 個標籤都完整`))
        if (long) {
          // 太長的名稱才換行,換行只影響它自己那一列:其他名稱仍是一行、高度跟一般會議的一樣
          const plain = all.find((a) => a.kind === '會議')?.rows[0], tooLong = long.rows.filter((r) => r.natural > r.column + 0.5), rest = long.rows.filter((r) => !tooLong.includes(r))
          if (!plain || (!mutate && !tooLong.length)) instrumentFails.push({ cell: `DT-lang-wrap@${lang}`, detail: plain ? '沒有一個名稱比標籤欄長 —— 換行沒量到' : '沒量到會議那一筆' })
          else {
            const wrapBad = [...all.flatMap(({ kind, rows }) => rows.filter((r) => r.builtIn && r.lines !== 1).map((r) => `${kind}的內建欄位「${r.label}」${r.lines} 行`)), ...tooLong.filter((r) => r.lines < 2).map((r) => `「${r.label}」比標籤欄長卻沒有換行`), ...rest.filter((r) => r.lines !== 1 || !near(r.labelHeight, plain.labelHeight)).map((r) => `「${r.label}」${r.lines} 行、高 ${fmtPx(r.labelHeight)}(一般 ${fmtPx(plain.labelHeight)})`)]
            check(`DT-lang-wrap@${lang}`, wrapBad.length === 0, say(wrapBad, `${tooLong.map((r) => `「${r.label}」${r.lines} 行`).join('、')};其他 ${rest.length} 列一行、高 ${fmtPx(plain.labelHeight)}`))
          }
        }
        const midBad = all.flatMap(({ kind, rows }) => rows.filter((r) => !near(r.labelMid, r.valueMid)).map((r) => `${kind}「${r.label}」標籤 ${fmtPx(r.labelMid)} / 值 ${fmtPx(r.valueMid)}`))
        check(`DT-lang-mid@${lang}`, midBad.length === 0, say(midBad, `最多差 ${fmtPx(Math.max(...all.flatMap(({ rows }) => rows.map((r) => Math.abs(r.labelMid - r.valueMid)))))}`))
      }
      if (want.includes('time')) {
        const ends = []
        for (const id of ['mx2', 'long-names']) for (const which of ['start', 'end']) {
          if (!(await openOf(id))) continue
          const field = `${detailSel} [data-calendar-detail-field="${which}"]`
          await page.click(`${field} [data-field-slot="control"] button`).catch(() => {})
          if (!(await page.waitForSelector(`${field} [aria-haspopup="dialog"]`, { timeout: 5000 }).then(() => true, () => false))) { instrumentFails.push({ cell: `DT-lang-time@${lang}`, detail: `${id} 的 ${which} 沒進編輯` }); await shut(); continue }
          await frames(3)
          ends.push({ id, which, ...(await page.evaluate((f) => {
            const trigger = document.querySelector(`${f} [aria-haspopup="dialog"]`)
            const el = [trigger, ...trigger.querySelectorAll('*')].find((x) => getComputedStyle(x).textOverflow === 'ellipsis')
            const range = document.createRange(); if (el) range.selectNodeContents(el)
            return { text: (el?.textContent ?? '').trim(), need: el?.scrollWidth ?? NaN, have: el?.clientWidth ?? NaN, words: el ? range.getBoundingClientRect().width : NaN }
          }, field)) })
          await shut()
        }
        if (!ends.length || ends.some((e) => !e.text)) instrumentFails.push({ cell: `DT-lang-time@${lang}`, detail: '編輯中的欄位沒有字 —— 量不到截斷' })
        else {
          check(`DT-lang-time@${lang}`, ends.every((e) => e.need <= e.have), ends.map((e) => `${e.id === 'long-names' ? '名稱特別長' : '會議'}${e.which === 'start' ? '開始' : '結束'}「${e.text}」字寬 ${fmtPx(e.words)} / 分到 ${e.have}`).join('、'))
          const longEnds = ends.filter((e) => e.id === 'long-names'), room = Math.min(...longEnds.map((e) => e.have - e.words))
          if (!longEnds.length) instrumentFails.push({ cell: `DT-lang-max@${lang}`, detail: '沒量到名稱特別長的那一筆' })
          else check(`DT-lang-max@${lang}`, room <= DETAIL_ROOM_MAX, `標籤欄最寬時,最寬的日期加時間右邊剩 ${fmtPx(room)}(最多 ${DETAIL_ROOM_MAX};多了 = 標籤欄上限定得太小,名稱白白換行)`)
        }
      }
      if (want.includes('error')) {
        const datePop = `[role="dialog"][aria-label="${DETAIL_LANGS[lang].panel}"]`
        if (!(await openOf('mx2'))) continue
        const field = `${detailSel} [data-calendar-detail-field="end"]`
        await page.click(`${field} [data-field-slot="control"] button`).catch(() => {})
        const hour = (await waitSel(datePop, 'open')) ? page.locator(`${datePop} [role="listbox"]`).first().locator('[role="option"]', { hasText: /^0?9$/u }) : null
        if (!hour || (await hour.count()) !== 1) { instrumentFails.push({ cell: `DT-lang-error@${lang}`, detail: '結束欄的日期浮層沒開,或第一欄(時)找不到「09」' }); await shut(); continue }
        await hour.click()
        await page.locator(datePop).getByRole('button', { name: DETAIL_LANGS[lang].confirm, exact: true }).click()
        await waitSel(datePop, 'closed'); await frames(4)
        const e = await page.evaluate((s) => {
          const f = document.querySelector(`${s} [data-calendar-detail-field="end"]`), err = f?.querySelector('[data-field-slot="error"]')
          if (!err) return null
          const r = (el) => { const b = el.getBoundingClientRect(); return { left: b.left, top: b.top, right: b.right, bottom: b.bottom } }
          const range = document.createRange(); range.selectNodeContents(err)
          const control = f.querySelector('[data-field-slot="control"]'), next = f.nextElementSibling
          return { text: err.textContent.trim(), err: r(range), box: r(err), control: r(control), label: r(f.querySelector('[data-field-slot="label"]')), next: next ? r(next) : null, cut: err.scrollWidth > err.clientWidth + 1 }
        }, detailSel)
        if (!e || !e.text) check(`DT-lang-error@${lang}`, false, '結束早於開始時沒有錯誤說明')
        else check(`DT-lang-error@${lang}`, near(e.box.left, e.control.left) && e.err.left >= e.label.right && e.err.top >= e.control.bottom - 0.5 && Boolean(e.next) && e.err.bottom <= e.next.top + 0.5 && e.err.right <= e.control.right + 0.5 && !e.cut,
          `「${e.text}」左緣 ${fmtPx(e.box.left)}(控件 ${fmtPx(e.control.left)})、上緣 ${fmtPx(e.err.top)}(控件底 ${fmtPx(e.control.bottom)})、下緣 ${fmtPx(e.err.bottom)}(下一列頂 ${fmtPx(e.next?.top)})、右緣 ${fmtPx(e.err.right)}(控件右 ${fmtPx(e.control.right)})${e.cut ? '、被切' : ''}`)
        await shut()
      }
    }
  },
  async views(mutate) {
    const openView = (id, { label, theme = null }) => openCalendarView(id, { label, theme, mutate })
    const f = (n) => (Number.isFinite(n) ? n.toFixed(2) : String(n))
    // VT 工具列標題【TITLE-MONTH(定)】(calendar-views.spec.md「工具列」標題;user 2026-12-02):週 / 議程 = 年月(跨月 = 月份區間)、日 = 年月日不寫星期。
    // 期望字照規格逐字寫(zh-TW):跨月 = 兩端各寫單一月份標題、中間接這個語系的區間連接字「至」(字樣與單一月份標題一致;
    // 直接 formatRange 在 zh-TW 會變數字式「2026/7至2026/8」= 紅)。跨月由 › 走到(週 7/12 → 7/19 → 7/26–8/1;議程 7/15 → 7/22 → 7/29–8/4)。
    const titleText = () => page.evaluate(() => document.querySelector('[data-calendar-toolbar] h1, [data-calendar-toolbar] h2, [data-calendar-toolbar] h3')?.textContent.trim() ?? null)
    const next = async (name, times) => { for (let i = 0; i < times; i++) { await page.getByRole('button', { name, exact: true }).click(); await frames(3) } }
    if (await openView(STORY.week, { label: '週檢視 標題' })) {
      const t1 = await titleText()
      check('VT1', t1 === '2026年7月', `週檢視(7/12–7/18)標題「${t1}」(規格:同一個月 = 年月「2026年7月」,不寫日期)`)
      await next('下一週', 2)
      const t4 = await titleText()
      check('VT4', t4 === '2026年7月至2026年8月', `週檢視(7/26–8/1)標題「${t4}」(規格:跨月 = 月份區間,字樣與單一月份標題一致「2026年7月至2026年8月」)`)
    }
    if (await openView(STORY.day, { label: '日檢視 標題' })) {
      const t2 = await titleText()
      check('VT2', t2 === '2026年7月15日', `日檢視標題「${t2}」(規格:年月日、不寫星期「2026年7月15日」)`)
    }
    if (await openView(STORY.agenda, { label: '議程 標題' })) {
      const t3 = await titleText()
      check('VT3', t3 === '2026年7月', `議程(7/15 起 7 天)標題「${t3}」(規格:同一個月 = 年月「2026年7月」)`)
      await next('後 7 天', 2)
      const t5 = await titleText()
      check('VT5', t5 === '2026年7月至2026年8月', `議程(7/29–8/4)標題「${t5}」(規格:跨月 = 月份區間,字樣與單一月份標題一致「2026年7月至2026年8月」)`)
    }
    if (await openView(STORY.week, { label: '週檢視' })) {
      const m = await page.evaluate(() => {
        const rect = (el) => el?.getBoundingClientRect() ?? null
        const grid = document.querySelector('[role="grid"][data-calendar-view="week"]')
        if (!grid) return null
        const rows = [...grid.querySelectorAll(':scope > [role="row"]')]
        const body = grid.querySelector('[data-radix-scroll-area-viewport]')
        const firstSlot = grid.querySelector('[data-calendar-slot$="|0"]')
        const timeCols = [rows[0]?.firstElementChild, rows[1]?.firstElementChild, body?.querySelector('[role="rowheader"]')].map((el) => rect(el)?.width ?? NaN)
        const labelEls = [...grid.querySelectorAll('[role="rowheader"] > span[aria-hidden]:not(.invisible)')]
        const ctx = document.createElement('canvas').getContext('2d')
        ctx.font = getComputedStyle(labelEls[0] ?? grid).font
        // 最寬的字 = 48 格裡的整點刻度與全天列的「全天」(全天列 rowheader 的第一個 span;第二個是不可見的最寬字,不算)
        const allDayLabel = rows[1]?.querySelector('[role="rowheader"] > span:first-child')
        const widest = Math.max(...labelEls.map((el) => ctx.measureText(el.textContent).width), allDayLabel ? ctx.measureText(allDayLabel.textContent).width : 0)
        const truncated = labelEls.some((el) => el.scrollWidth > el.clientWidth + 0.5)
        const top0 = rect(firstSlot)?.top ?? NaN
        const sprint = rect(grid.querySelector('[data-calendar-tile][aria-label^="衝刺規劃會議"]'))
        // 7/15 9:30 那一格(第 19 格)
        const cell = grid.querySelector('[data-calendar-slot="2026-07-15|19"]')
        const cs = cell ? getComputedStyle(cell) : null
        const cellRect = rect(cell)
        const inner = cellRect && cs ? { left: cellRect.left + parseFloat(cs.borderLeftWidth), right: cellRect.right - parseFloat(cs.borderRightWidth) } : null
        // 看得見的事件方塊(「+N」也帶 data-calendar-start,排除它)
        const blocks = [...(cell?.querySelectorAll(':scope > [data-calendar-start="570"]:not([data-calendar-more-day])') ?? [])].map(rect)
        const more = cell?.querySelector('[data-calendar-more-day="2026-07-15"]')
        const moreRect = rect(more)
        const moreText = more?.textContent?.trim() ?? null
        const moreTextW = more ? ctx.measureText(moreText).width : NaN
        const now = grid.querySelector('[data-calendar-now]')
        const todayCell = grid.querySelector('[data-calendar-slot="2026-07-15|20"]')
        const todayBox = grid.querySelector('[role="columnheader"] [aria-current="date"]')
        const nowRect = rect(now)
        // V9 時間欄的字:每個刻度字的外框(span 寬 = 字寬)離欄左 / 離欄線內緣;三塊欄的右緣
        const colRights = [rows[0]?.firstElementChild, rows[1]?.firstElementChild, body?.querySelector('[role="rowheader"]')].map((el) => rect(el)?.right ?? NaN)
        const labelBoxes = labelEls.map((el) => {
          const c = el.parentElement, cr = rect(c), lr = rect(el)
          return { text: el.textContent, w: lr.width, left: lr.left - cr.left, right: cr.right - parseFloat(getComputedStyle(c).borderRightWidth) - lr.right }
        })
        // V14 刻度字壓在整點線上:字在第幾格 = 它的 rowheader 在時間格裡排第幾;那條線 = 第一天前一格的底線(border-b,畫在那一格底部裡面)
        const bodyHeaders = [...(body?.querySelectorAll('[role="rowheader"]') ?? [])]
        const firstIso = firstSlot?.getAttribute('data-calendar-slot')?.split('|')[0] ?? ''
        const hourLabels = labelEls.filter((el) => bodyHeaders.includes(el.parentElement)).map((el) => {
          const slot = bodyHeaders.indexOf(el.parentElement)
          const above = slot > 0 ? grid.querySelector(`[data-calendar-slot="${firstIso}|${slot - 1}"]`) : null
          const range = document.createRange(); range.selectNodeContents(el); const g = range.getBoundingClientRect()
          const lineMid = above ? rect(above).bottom - parseFloat(getComputedStyle(above).borderBottomWidth) / 2 : NaN
          return { text: el.textContent, slot, center: (g.top + g.bottom) / 2 - lineMid }
        })
        // 0 時那一格看得見的字(不可見的最寬字 .invisible 不算)
        const zeroText = bodyHeaders[0] ? [...bodyHeaders[0].childNodes].filter((n) => !(n.nodeType === 1 && n.classList.contains('invisible'))).map((n) => n.textContent).join('').trim() : null
        // V2 / V2b 每一塊到線的距離:開始那條線 = 前一格的底線(border-b,畫在那一格底部裡面),結束那條線 = 結束前那一格的底線。
        // 只量開始 / 結束都在半點線上、不在 0:00 / 24:00 的塊(0:00 上方是全天列的底線、24:00 有框時是外框,另有算法)
        const slotOf = (iso, k) => grid.querySelector(`[data-calendar-slot="${iso}|${k}"]`)
        const gapsOf = (el) => {
          const s = Number(el.dataset.calendarStart), e = Number(el.dataset.calendarEnd)
          const iso = el.getAttribute('data-calendar-more-day') ?? el.getAttribute('data-calendar-covers')
          if (!(s > 0 && e < 1440 && s % 30 === 0 && e % 30 === 0)) return null
          const above = slotOf(iso, s / 30 - 1), below = slotOf(iso, e / 30 - 1)
          if (!above || !below) return null
          const r = rect(el), a = rect(above), b = rect(below)
          return { name: (el.getAttribute('aria-label') ?? el.textContent.trim()).split('，')[0], top: r.top - a.bottom, bottom: (b.bottom - parseFloat(getComputedStyle(below).borderBottomWidth)) - r.bottom }
        }
        const tileGaps = [...grid.querySelectorAll('[data-calendar-covers][data-calendar-start]:not([data-calendar-more-day])')].map(gapsOf).filter(Boolean)
        const moreGaps = [...grid.querySelectorAll('[data-calendar-more-day][data-calendar-start]')].map(gapsOf).filter(Boolean)
        // V2c 一行事件(30 分到 1 小時)的字列在方塊裡上下置中:字列盒不得比方塊高(2026-11-29 前 24 高的字列放進 21 高的方塊,字偏下 1.5)
        // (沒有來源色條時一列字 = 方塊只有一個子元素;兩列字 = 兩個。mid = 標題那行字的中線離方塊頂)
        const oneLine = [...grid.querySelectorAll('[data-calendar-block]')].filter((b) => b.children.length === 1).map((b) => {
          const br = b.getBoundingClientRect(); const lr = b.firstElementChild.getBoundingClientRect()
          const w = document.createTreeWalker(b, NodeFilter.SHOW_TEXT); w.nextNode()
          const tr = document.createRange(); tr.selectNodeContents(w.currentNode); const t = tr.getBoundingClientRect()
          return { name: b.textContent.trim().slice(0, 10), top: lr.top - br.top, bottom: br.bottom - lr.bottom, boxH: br.height, rowH: lr.height, mid: t.top + t.height / 2 - br.top }
        })
        return {
          colRights, labelBoxes, hourLabels, zeroText, tileGaps, moreGaps, oneLine,
          timeCols, widest, truncated,
          sprint: sprint ? { top: sprint.top - top0, height: sprint.height } : null,
          inner: inner ? { ...inner, width: inner.right - inner.left } : null,
          blocks, moreRect: moreRect ? { left: moreRect.left, right: moreRect.right, width: moreRect.width } : null, moreText, moreTextW,
          now: nowRect ? { mid: nowRect.top + nowRect.height / 2 - top0, left: nowRect.left, right: nowRect.right, bg: getComputedStyle(now).backgroundColor, inToday: Boolean(now.closest('[data-calendar-slot^="2026-07-15|"]')) } : null,
          todayCol: rect(todayCell) ? { left: rect(todayCell).left, right: rect(todayCell).right - parseFloat(getComputedStyle(todayCell).borderRightWidth) } : null,
          todayBg: todayBox ? getComputedStyle(todayBox).backgroundColor : null,
          nowCount: grid.querySelectorAll('[data-calendar-now]').length,
          scrollTop: body?.scrollTop ?? NaN,
          tabStops: [...grid.querySelectorAll('[tabindex="0"]')].map((el) => el.getAttribute('data-calendar-slot')),
          line: parseFloat(getComputedStyle(cell ?? grid).borderRightWidth),
        }
      })
      if (!m) { instrumentFails.push({ cell: 'V*', detail: '週檢視找不到 [role=grid][data-calendar-view=week]' }); return }
      // 時間欄的字內距 8 = 格子內距 4 + 字的內距 4(SPEC.inset;【TIMECOL-INSET(定)】)
      const wantTime = 2 * SPEC.inset + m.widest + m.line
      check('V1', m.timeCols.every((w) => near(w, m.timeCols[0])) && near(m.timeCols[0], wantTime) && !m.truncated,
        `時間欄寬 星期列 / 全天列 / 時間格 = ${m.timeCols.map(f).join(' / ')}(三塊同寬;規格 8 × 2 + 最寬刻度字 ${f(m.widest)} + 格線 ${f(m.line)} = ${f(wantTime)});刻度字${m.truncated ? '被截斷' : '沒有截斷'}`)
      {
        const widestBox = m.labelBoxes.reduce((a, b) => (b.w > a.w ? b : a), m.labelBoxes[0] ?? { w: NaN, left: NaN, right: NaN, text: '?' })
        const badRight = m.labelBoxes.filter((b) => !near(b.right, SPEC.inset))
        const aligned = m.colRights.every((x) => near(x, m.colRights[0]))
        check('V9', m.labelBoxes.length === 23 && near(widestBox.left, SPEC.inset) && near(widestBox.right, SPEC.inset) && badRight.length === 0 && aligned,
          `最寬刻度字「${widestBox.text}」離欄左 ${f(widestBox.left)}、離欄線 ${f(widestBox.right)}(規格 8 / 8);刻度字 ${m.labelBoxes.length} 個(規格 23:1–23 時,0 時不寫字)、離欄線不是 8 的 ${badRight.length} 個`
          + `${badRight.length ? `(${badRight.slice(0, 3).map((b) => `${b.text} ${f(b.right)}`).join('、')})` : ''};三塊欄線 x = ${m.colRights.map(f).join(' / ')}(規格同一條)`)
      }
      {
        // 【HOUR-LABEL-ON-LINE(定)】字的中心 = 整點線的中心;0 時不寫字
        const slots = m.hourLabels.map((l) => l.slot)
        const wantSlots = Array.from({ length: 23 }, (_, i) => 2 * (i + 1))
        const off = m.hourLabels.filter((l) => !(Math.abs(l.center) <= 0.5))
        check('V14', m.hourLabels.length === 23 && slots.join() === wantSlots.join() && off.length === 0 && m.zeroText === '',
          `時間格的刻度字 ${m.hourLabels.length} 個(規格 23,在第 2、4 … 46 格;實際第 ${slots.slice(0, 3).join('、')}${slots.length > 3 ? ` … ${slots.at(-1)}` : ''} 格);0 時那一格看得見的字「${m.zeroText ?? '(量不到)'}」(規格:沒有字)`
          + `;字的中心離它那條整點線的中心 ${m.hourLabels.slice(0, 2).map((l) => `${l.text} ${f(l.center)}`).join('、')}${m.hourLabels.length > 2 ? ` … ${m.hourLabels.at(-1).text} ${f(m.hourLabels.at(-1).center)}` : ''}(規格 0 ±0.5;+ = 在線下),超出的 ${off.length} 個`)
      }
      {
        // 前提:量到的方塊夠多、而且包含「衝刺規劃會議」(2026-11-29 前實量上縫 1、下縫 0 的那一塊)—— 不成立 = 量具沒量到該量的東西
        const sprintGap = m.tileGaps.find((g) => g.name === '衝刺規劃會議')
        const bad = m.tileGaps.filter((g) => !near(g.top, SPEC.insetY) || !near(g.bottom, SPEC.insetY))
        check('V2', m.tileGaps.length >= 5 && Boolean(sprintGap) && bad.length === 0,
          `量到 ${m.tileGaps.length} 塊事件方塊(規格 ≥ 5、含「衝刺規劃會議」${sprintGap ? `:上縫 ${f(sprintGap.top)} / 下縫 ${f(sprintGap.bottom)}` : ':沒量到'});上下離線不是 ${SPEC.insetY} 的 ${bad.length} 塊`
          + `${bad.length ? `(${bad.slice(0, 4).map((g) => `${g.name} 上 ${f(g.top)} 下 ${f(g.bottom)}`).join('、')})` : ''}`)
        // 【SLOT-29(定)】半小時事件方塊 = 月格事件列 24;一行事件的字列(24)貼方塊頂、不比方塊高(45 分的方塊比 24 高,字列照樣貼頂 = 長事件第一行)
        const halfHour = m.oneLine.filter((g) => near(g.boxH, SPEC.row))
        const badOne = m.oneLine.filter((g) => g.boxH < SPEC.row - 0.5 || g.rowH > g.boxH + 0.5 || !near(g.top, 0) || Math.abs(g.mid - SPEC.row / 2) > 1)
        check('V2c', halfHour.length >= 1 && badOne.length === 0,
          `一行事件 ${m.oneLine.length} 塊(半小時方塊 = ${SPEC.row} 的 ${halfHour.length} 塊,規格 ≥ 1):方塊比 ${SPEC.row} 矮、字列比方塊高、字列不貼頂、或字的中線不在字列正中的 ${badOne.length} 塊`
          + `${badOne.length ? `(${badOne.slice(0, 3).map((g) => `${g.name} 方塊 ${f(g.boxH)} 字列 ${f(g.rowH)} 上 ${f(g.top)} 下 ${f(g.bottom)} 字的中線 ${f(g.mid)}`).join('、')})` : ''}`)
        const badMore = m.moreGaps.filter((g) => !near(g.top, SPEC.insetY) || !near(g.bottom, SPEC.insetY))
        check('V2b', m.moreGaps.length >= 1 && badMore.length === 0,
          `量到 ${m.moreGaps.length} 個「+N」方塊(規格 ≥ 1);上下離線不是 1 的 ${badMore.length} 個${m.moreGaps.length ? `(${m.moreGaps.slice(0, 3).map((g) => `${g.name} 上 ${f(g.top)} 下 ${f(g.bottom)}`).join('、')})` : ''}`)
      }
      if (m.inner && m.moreRect) {
        const lane = Math.ceil(m.moreTextW + 2 * SPEC.inset + 2 * SPEC.line + 2 * (SPEC.gap / 2))
        const visible = m.blocks.length
        const wantVisible = Math.max(1, Math.floor((m.inner.width - lane) / 60))
        const each = (m.inner.width - lane) / visible
        const sorted = [...m.blocks].sort((a, b) => a.left - b.left)
        const laid = sorted.every((b, i) => near(b.left, m.inner.left + i * each + SPEC.gap / 2) && near(b.width, each - SPEC.gap))
        const clear = sorted.every((b) => b.right <= m.moreRect.left - SPEC.gap / 2 + 0.5)
        check('V3', near(m.moreRect.right, m.inner.right - SPEC.gap / 2) && near(m.moreRect.width, lane - SPEC.gap) && visible === wantVisible && m.moreText === `+${4 - visible}` && laid && clear,
          `7/15 9:30 四筆:欄寬 ${f(m.inner.width)};「+N」「${m.moreText}」右緣離格子內緣 ${f(m.inner.right - m.moreRect.right)}(規格 2)、寬 ${f(m.moreRect.width)}(規格 字寬 ${f(m.moreTextW)} + 16 + 2 取整後的一道 ${lane} − 4 = ${lane - 4});`
          + `看得見 ${visible} 筆(規格 max(1, ⌊(${f(m.inner.width)} − ${lane}) ÷ 60⌋) = ${wantVisible})、N = ${4 - visible};方塊平分左邊 ${laid ? '是' : '否'}(每道 ${f(each)})、不壓到「+N」${clear ? '是' : '否'}`)
      } else check('V3', false, `找不到 7/15 9:30 那一格或它的「+N」(格 ${m.inner ? '有' : '無'}、「+N」${m.moreRect ? '有' : '無'})`)
      check('V4', Boolean(m.now) && m.nowCount === 1 && m.now.inToday && Math.abs(m.now.mid - (10 * 60 + 20) * (SPEC.slot / 30)) <= 1 && near(m.now.left, m.todayCol.left) && near(m.now.right, m.todayCol.right) && m.now.bg === m.todayBg,
        m.now ? `現在時間線 ${m.nowCount} 條、在今天那一欄 ${m.now.inToday ? '是' : '否'}、中線離 0 時 ${f(m.now.mid)}(規格 620 × ${SPEC.slot} / 30 = ${f(620 * SPEC.slot / 30)} ±1)、左右 ${f(m.now.left)}–${f(m.now.right)}(那一欄 ${f(m.todayCol.left)}–${f(m.todayCol.right)})、顏色 ${m.now.bg}(今天日期框 ${m.todayBg})` : '找不到現在時間線')
      const before = await page.evaluate(() => [...document.querySelectorAll('[role="grid"] > [role="row"]')].map((r) => r.getBoundingClientRect().top))
      await page.evaluate(() => { const v = document.querySelector('[role="grid"] [data-radix-scroll-area-viewport]'); if (v) v.scrollTop += 200 })
      await frames(3)
      const after = await page.evaluate(() => [...document.querySelectorAll('[role="grid"] > [role="row"]')].map((r) => r.getBoundingClientRect().top))
      check('V5', near(m.scrollTop, 7 * 2 * SPEC.slot) && before.length === 2 && before.every((t, i) => near(t, after[i])),
        `一開始 scrollTop ${f(m.scrollTop)}(規格 7 × 2 × ${SPEC.slot} = ${7 * 2 * SPEC.slot});捲動區外的列 ${before.length} 列(規格 2:星期列、全天列),往下捲 200 後位移 ${before.map((t, i) => f(after[i] - t)).join(' / ')}(規格 0)`)
      check('V8', m.tabStops.length === 1 && m.tabStops[0] === '2026-07-15|14',
        `格陣的 Tab 停靠點 ${m.tabStops.length} 個(規格 1):${m.tabStops.join(' / ') || '無'}(規格 2026-07-15|14 = 今天 07:00)`)
      judgeHeadCenter('V10-week', await page.evaluate(HEAD_CENTER), 7)
    }
    if (await openView(STORY.day, { label: '日檢視' })) judgeHeadCenter('V10-day', await page.evaluate(HEAD_CENTER), 1)
    // V6 深色:整點線在方塊底下不透出來(量像素)
    if (await openView(STORY.week, { label: '週檢視 深色', theme: 'dark' })) {
      const box = await page.evaluate(() => {
        const tile = document.querySelector('[role="grid"] [data-calendar-tile][aria-label^="Q3 規劃工作坊"]')
        if (!tile) return null
        tile.scrollIntoView({ block: 'center' })
        const r = tile.getBoundingClientRect()
        // 15:00 那條整點線 = 第 29 格(14:30–15:00)的底線;方塊從 14:00 起,線在方塊上緣下 60 × 0.8 − 1 − 1 處
        const line = document.querySelector('[data-calendar-slot="2026-07-15|29"]')
        const lr = line?.getBoundingClientRect()
        return lr ? { x: Math.round(r.left + r.width / 2), lineY: Math.floor(lr.bottom - 0.5), refY: Math.floor(lr.bottom - 6) } : null
      })
      await frames(3)
      if (box) {
        const shot = PNG.sync.read(await page.screenshot({ clip: { x: box.x - 2, y: box.refY, width: 4, height: box.lineY - box.refY + 1 } }))
        const px = (yy) => { const i = (yy * shot.width + 2) << 2; return [shot.data[i], shot.data[i + 1], shot.data[i + 2]] }
        const ref = px(0), onLine = px(shot.height - 1)
        const diff = Math.max(...ref.map((c, i) => Math.abs(c - onLine[i])))
        check('V6', diff <= 2, `深色「Q3 規劃工作坊」方塊裡 15:00 整點線那一列像素 rgb(${onLine.join(', ')}) vs 線上方 5px rgb(${ref.join(', ')}),差 ${diff}(規格 ≤ 2:墊了不透明底,格線不透出來)`)
      } else check('V6', false, '找不到「Q3 規劃工作坊」或 15:00 那一格')
    }
    if (await openView(STORY.agenda, { label: '議程' })) {
      const a = await page.evaluate(() => {
        const rect = (el) => el?.getBoundingClientRect() ?? null
        const days = [...document.querySelectorAll('[data-calendar-agenda-day]')]
        if (days.length < 2) return null
        const row = days[0]
        const date = row.firstElementChild, list = row.lastElementChild
        const widest = Math.max(...days.map((d) => d.firstElementChild.getBoundingClientRect().width))
        const loose = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--layout-space-loose')) || NaN
        return {
          loose, widest, row: rect(row), date: rect(date), list: rect(list),
          verticalLines: [date, list].map((el) => parseFloat(getComputedStyle(el).borderLeftWidth) + parseFloat(getComputedStyle(el).borderRightWidth)),
          divider: parseFloat(getComputedStyle(row).borderBottomWidth), lastDivider: parseFloat(getComputedStyle(days[days.length - 1]).borderBottomWidth),
        }
      })
      if (a) {
        check('V7', near(a.date.left - a.row.left, a.loose) && near(a.date.top - a.row.top, a.loose) && near(a.list.left - a.row.left, a.loose + a.widest + a.loose) && a.verticalLines.every((w) => w === 0) && near(a.divider, 1) && a.lastDivider === 0,
          `議程第一天:日期欄離格左 ${f(a.date.left - a.row.left)} / 格頂 ${f(a.date.top - a.row.top)}(規格 loose ${f(a.loose)})、事件欄左緣離格左 ${f(a.list.left - a.row.left)}(規格 loose + 最寬日期欄 ${f(a.widest)} + loose = ${f(2 * a.loose + a.widest)})、`
          + `日期 / 事件欄的直線 ${a.verticalLines.map(f).join(' / ')}(規格 0)、天與天的線 ${f(a.divider)}(規格 1)、最後一天 ${f(a.lastDivider)}(規格 0,外框當那一條)`)
      } else check('V7', false, '議程少於兩天(範例資料變了?)')
      // V7R 兩行的列(calendar-views.spec.md「議程」日期欄 / 事件列【AGENDA-ROW(定)】):每一天、每一列都量
      const r = await page.evaluate(() => {
        const mid = (b) => (b.top + b.bottom) / 2
        const textRect = (el) => { const range = document.createRange(); range.selectNodeContents(el); return range.getBoundingClientRect() }
        const probe = document.createElement('div'); probe.style.cssText = 'position:absolute;visibility:hidden;width:var(--field-height-md)'; document.body.append(probe)
        const field = probe.getBoundingClientRect().width; probe.remove()
        const days = [...document.querySelectorAll('[data-calendar-agenda-day]')].map((day) => {
          const [numLine, weekLine] = [...day.querySelector('[data-calendar-agenda-date]').querySelectorAll(':scope > [aria-hidden]')]
          const rows = [...day.querySelectorAll('[data-calendar-list-row]')].map((row) => {
            const b = row.getBoundingClientRect(), bar = row.querySelector('[data-calendar-accent], [data-calendar-source-bar]')?.getBoundingClientRect() ?? null
            const [label, desc] = [...row.querySelector('[data-item-desc]').children].map((el) => el.getBoundingClientRect())
            return {
              id: row.dataset.calendarEventId, day: day.dataset.calendarAgendaDay, top: b.top, bottom: b.bottom, titleMid: mid(label), metaMid: mid(desc), gap: desc.top - label.bottom,
              pad: [label.top - b.top, b.bottom - desc.bottom], right: b.right - label.right, text: label.left - b.left,
              bar: bar && [bar.left - b.left, bar.top - b.top, b.bottom - bar.bottom, bar.width, label.left - bar.right], padWant: (field - label.height) / 2,
              meta: row.querySelector('[data-item-desc]').lastElementChild.textContent, name: (row.closest('[aria-label]') ?? row).getAttribute('aria-label') ?? '',
              font: [...row.querySelector('[data-item-desc]').children].map((el) => { const deep = el.querySelector('.truncate') ?? el, cs = getComputedStyle(deep); return `${parseFloat(cs.fontSize)}/${cs.fontWeight}` }).join(' '),
            }
          })
          const box = numLine.firstElementChild.getBoundingClientRect(), num = textRect(numLine.firstElementChild), col = day.querySelector('[data-calendar-agenda-date]').getBoundingClientRect(), list = day.lastElementChild.getBoundingClientRect(), cell = day.getBoundingClientRect()
          return { iso: day.dataset.calendarAgendaDay, today: day.querySelector('[aria-current="date"]') !== null, word: numLine.textContent, listLeft: list.left - cell.left, colWidth: col.width, over: [num.left - box.left, box.right - num.right], numWidth: num.width, weekWidth: textRect(weekLine).width,
            numMid: mid(numLine.firstElementChild.getBoundingClientRect()), numHeight: numLine.firstElementChild.getBoundingClientRect().height, weekMid: mid(weekLine.getBoundingClientRect()),
            off: Math.abs((textRect(numLine).left + textRect(numLine).right) - (textRect(weekLine).left + textRect(weekLine).right)) / 2, rows }
        })
        return days
      })
      const rows = r.flatMap((d) => d.rows)
      if (rows.length < 5 || !rows.some((x) => x.bar) || !rows.some((x) => !x.bar)) instrumentFails.push({ cell: 'V7R', detail: '範例裡要同時有帶色條與不帶色條的列(資料變了?)' })
      const badDate = r.filter((d) => !near(d.numMid, d.rows[0].titleMid) || !near(d.weekMid, d.rows[0].metaMid) || !near(d.numHeight, 24) || d.off > 0.5)
      check('V7R-date', badDate.length === 0, badDate.length ? `${badDate[0].rows[0].day}:日期中線 ${f(badDate[0].numMid)} / 標題 ${f(badDate[0].rows[0].titleMid)}、星期 ${f(badDate[0].weekMid)} / 第二行 ${f(badDate[0].rows[0].metaMid)}、日期框高 ${f(badDate[0].numHeight)}(規格 24)、兩行水平中心差 ${f(badDate[0].off)}` : `${r.length} 天:日期對標題、星期對第二行、日期框 24、兩行水平置中`)
      // 欄寬 = 最寬那一天的字(今天的藍底不算);每天寫月份;藍底左右各多出 8
      const today = r.find((d) => d.today), widestText = Math.max(...r.flatMap((d) => [d.numWidth, d.weekWidth]), 24)
      const words = r.filter((d) => d.word !== `${Number(d.iso.slice(5, 7))}月${Number(d.iso.slice(8))}日`)
      check('V7R-month', words.length === 0, words.length ? `${words[0].iso} 寫「${words[0].word}」(規格 每天都寫月份)` : `${r.length} 天都寫月份:${r.map((d) => d.word).join('、')}`)
      if (!today || !r.some((d) => !d.today)) instrumentFails.push({ cell: 'V7R-today', detail: '範例裡要同時有今天與別天' })
      else check('V7R-today', today.over.every((v) => near(v, 8)) && r.every((d) => near(d.colWidth, widestText) && near(d.listLeft, today.listLeft)),
        `今天的藍底左右多出 ${today.over.map(f).join(' / ')}(規格 8 / 8);欄寬 ${f(today.colWidth)}(規格 = 最寬的字 ${f(widestText)},藍底不佔);事件左緣 ${[...new Set(r.map((d) => f(d.listLeft)))].join(' / ')}(規格 每天相同)`)
      const badRow = rows.filter((x) => !x.pad.every((p) => near(p, x.padWant)) || !near(x.gap, 2) || !near(x.right, 8) || !near(x.text, 12) || (x.bar && !x.bar.every((v, i) => near(v, [2, 2, 2, 2, 8][i]))))
      const gaps = r.flatMap((d) => d.rows.slice(1).map((x, i) => x.top - d.rows[i].bottom))
      check('V7R-row', badRow.length === 0 && gaps.length > 0 && gaps.every((g) => near(g, 4)),
        badRow.length ? `「${badRow[0].id}」文字離上 / 下 ${badRow[0].pad.map(f).join(' / ')}(規格 ${f(badRow[0].padWant)})、兩行間 ${f(badRow[0].gap)}(2)、離右 ${f(badRow[0].right)}(8)、字離左 ${f(badRow[0].text)}(12)、色條 左 / 上 / 下 / 寬 / 到字 ${badRow[0].bar ? badRow[0].bar.map(f).join(' / ') : '沒有'}(2 / 2 / 2 / 2 / 8)` : `${rows.length} 列:留白、色條、字的左緣都對;事件之間 ${[...new Set(gaps.map(f))].join(' / ')}(規格 4)`)
      const fonts = [...new Set(rows.map((x) => x.font))]
      check('V7R-weight', fonts.length === 1 && fonts[0] === '14/500 14/400', `標題、第二行的字級 / 字重 ${fonts.join('、')}(規格 14/500 14/400)`)
      const flat = (o) => JSON.stringify(o).replace(/[\s\u202f\u00a0]+/gu, '')
      const unread = rows.filter((x) => x.meta.split(' · ').slice(1).some((part) => !flat(x.name).includes(flat(part).slice(1, -1))))
      check('V7R-name', unread.length === 0, unread.length ? `「${unread[0].name}」少念了「${unread[0].meta}」的第幾天或地點` : `${rows.length} 列的讀屏名稱都念得到第幾天與地點`)
      const metaOf = (id) => rows.filter((x) => x.id === id).map((x) => x.meta)
      const seen = { w1: metaOf('w1'), w18: metaOf('w18'), w22: metaOf('w22') }
      const want = { w1: ['全天 · 第 3 天，共 5 天', '全天 · 第 4 天，共 5 天', '全天 · 第 5 天，共 5 天'], w18: ['下午10:00 – 7月17日 上午1:00'], w22: ['上午9:00 起 · 第 1 天，共 3 天 · 內湖機房', '全天 · 第 2 天，共 3 天 · 內湖機房', '至 下午5:00 · 第 3 天，共 3 天 · 內湖機房'] }
      check('V7R-text', flat(seen) === flat(want), `第二行 ${JSON.stringify(seen)}(規格 ${JSON.stringify(want)})`)
      // V11 議程有框時框跟著內容長:少量事件 → 框的內緣底 = 最後一天底;前提 = 捲動區沒有溢出(內容比可視矮)、這一則有框
      // 換到只有兩筆的那一則:團隊那一則改兩行後比視窗高,量不到「框收在最後一天底下」
      const h = (await openView(STORY.sourceStripAgenda, { label: '議程 少量事件' })) ? await page.evaluate(AGENDA_HUG) : null
      if (h && h.framed && !h.overflow) {
        check('V11', near(h.innerBottom, h.contentBottom) && h.contBottom - h.bottom > 0.5,
          `議程有框、${h.days} 天:框內緣底 ${f(h.innerBottom)} / 最後一天底 ${f(h.contentBottom)}(規格相等);框底 → 容器內距框底 ${f(h.contBottom - h.bottom)}(規格 > 0:框沒撐滿)`)
      } else instrumentFails.push({ cell: 'V11', detail: h ? `前提沒成立:有框 ${h.framed}、捲動區溢出 ${h.overflow}(範例資料變多了?要換一則少量事件的議程)` : '議程找不到框或天' })
      // V11-empty:按 › 翻到沒有事件的一段(最多 8 次),框的內緣底 = 「沒有事件」那一列底
      let empty = null
      for (let i = 0; i < 8 && !empty; i++) {
        await page.locator('[data-calendar-toolbar] nav button').last().click()
        await frames(3)
        empty = await page.evaluate(AGENDA_HUG)
        if (empty && empty.days > 0) empty = null
      }
      if (empty && empty.framed && empty.emptyRow) {
        check('V11-empty', near(empty.innerBottom, empty.contentBottom) && empty.contBottom - empty.bottom > 0.5,
          `議程整段沒有事件:框內緣底 ${f(empty.innerBottom)} /「沒有事件」那一列底 ${f(empty.contentBottom)}(規格相等);框底 → 容器內距框底 ${f(empty.contBottom - empty.bottom)}(規格 > 0)`)
      } else instrumentFails.push({ cell: 'V11-empty', detail: '按 › 8 次都沒翻到「沒有事件」的一段(範例資料變了?)' })
    }
    // V7S 載入中的骨架 = 一筆事件的兩行(calendar-views.spec.md「議程」範圍):跟真的第一列比 —— 列高、兩行的中線、字的左緣都一樣(載入完不跳),灰條不拉滿
    for (const density of ['md', 'lg']) {
      const row = async (loading) => (await openCalendarView(STORY.inspector, { label: `議程 ${loading ? '載入中' : '載入完'} ${density}`, args: `views[0]:agenda;defaultView:agenda;loading:!${loading}`, density, mutate })) ? page.evaluate(() => {
        const list = document.querySelector('[data-calendar-agenda-day] > [role="list"]'), item = list?.firstElementChild
        if (!item) return null
        const b = item.getBoundingClientRect(), bars = [...item.querySelectorAll('[aria-hidden="true"].animate-pulse')], desc = item.querySelector('[data-item-desc]') ?? item.parentElement.querySelector('[data-item-desc]')
        return { h: b.height, w: b.width, lines: (bars.length ? bars : desc ? [...desc.children] : []).map((el) => { const r = el.getBoundingClientRect(); return { mid: (r.top + r.bottom) / 2 - b.top, left: r.left - b.left, w: r.width } }), busy: list.parentElement.parentElement.getAttribute('aria-busy') }
      }) : null
      const real = await row(false), load = await row(true)
      if (!real || real.lines.length !== 2 || !load) { instrumentFails.push({ cell: `V7S-${density}`, detail: '元件檢閱器的議程找不到真的兩行列或載入中的列' }); continue }
      check(`V7S-${density}`, load.busy === 'true' && load.lines.length === 2 && near(load.h, real.h) && load.lines.every((l, i) => near(l.mid, real.lines[i].mid) && near(l.left, real.lines[i].left) && l.w < load.w / 2),
        `議程載入中:${load.lines.length} 條骨架(規格 2)、列高 ${f(load.h)} / 真的事件 ${f(real.h)}、每條的中線 ${load.lines.map((l) => f(l.mid)).join(' / ')}(真的兩行 ${real.lines.map((l) => f(l.mid)).join(' / ')})、左緣 ${load.lines.map((l) => f(l.left)).join(' / ')}(真的字 ${real.lines.map((l) => f(l.left)).join(' / ')})、寬 ${load.lines.map((l) => f(l.w)).join(' / ')}(規格 不拉滿,列寬 ${f(load.w)})`)
    }
    // V11-overflow 放不下才停在容器高、框裡捲:情境(不是突變)= 範例外層壓到 320 高,框被縮到容器剩下的高 ——
    // 框底 = 容器內距框底(±0.5)、捲動區內容比可視高、捲得到底(捲到底後最後一天底 = 捲動區底)
    if (await openView(STORY.agenda, { label: '議程 壓矮' })) {
      await page.evaluate(() => { const c = document.querySelector('[data-calendar-view="agenda"]')?.parentElement?.parentElement; if (c) c.style.height = '320px' })
      await frames(4)
      const o = await page.evaluate(() => {
        const region = document.querySelector('[data-calendar-view="agenda"]')
        const cont = region?.parentElement?.parentElement
        const vp = region?.querySelector('[data-radix-scroll-area-viewport]')
        const days = region ? [...region.querySelectorAll('[data-calendar-agenda-day]')] : []
        if (!region || !cont || !vp || !days.length) return null
        const c = cont.getBoundingClientRect(), ccs = getComputedStyle(cont)
        const scrollH = vp.scrollHeight, clientH = vp.clientHeight
        vp.scrollTop = scrollH
        return {
          framed: region.getAttribute('data-layout-region') === 'bounded', bottom: region.getBoundingClientRect().bottom,
          contBottom: c.bottom - parseFloat(ccs.paddingBottom) - parseFloat(ccs.borderBottomWidth),
          scrollH, clientH, scrollTop: vp.scrollTop, lastBottom: days[days.length - 1].getBoundingClientRect().bottom, vpBottom: vp.getBoundingClientRect().bottom,
        }
      })
      if (o && o.framed) {
        check('V11-overflow', near(o.bottom, o.contBottom) && o.scrollH > o.clientH + 1 && o.scrollTop > 0 && near(o.scrollTop + o.clientH, o.scrollH) && near(o.lastBottom, o.vpBottom),
          `議程容器壓到 320:框底 ${f(o.bottom)} / 容器內距框底 ${f(o.contBottom)}(規格相等:停在容器高);捲動區內容 ${f(o.scrollH)} / 可視 ${f(o.clientH)}(規格內容 > 可視)、`
          + `捲到底 scrollTop ${f(o.scrollTop)}(+ 可視 = 內容)、最後一天底 ${f(o.lastBottom)} / 捲動區底 ${f(o.vpBottom)}(規格相等:框裡捲得到最後一天)`)
      } else instrumentFails.push({ cell: 'V11-overflow', detail: o ? '前提沒成立:議程沒有框(範例改成貼邊了?)' : '議程找不到框、捲動區或天' })
    }
  },
  // ── 年檢視(calendar-views.spec.md「年檢視」【YEAR(定)】)── 範例 = 展示「團隊行事曆:年檢視」(今天釘在 2026-07-15),標準 / 寬鬆密度。
  //   Y1 大小固定:每張月曆 = DateGrid 的寬(7 天 + 6 段縫),幾欄都一樣;月份名稱的字左緣 = 第一欄左緣。
  //   Y2 左右:兩側與月之間每一段一樣寬(差 ≤ 1)、最小 = loose —— 有捲軸、沒捲軸都量。Y3 欄數:剛好放得下 / 少 1。
  //   Y4 上下:框 → 第一排 = 12、兩排之間 = 24、同一排上緣對齊。Y5 點:有事件才有、一天一顆,位置大小顏色 = 導覽小月曆的點,今天的點變白、今天 = 實心圓。
  //   Y6 點日子:藍框 + 清單在正下方不蓋住日子 + 內容;再點關;沒有事件寫「沒有事件」;日曆圖示 → 日檢視、月份名稱 → 月檢視。
  //   Y7 鍵盤:每張月曆一站、方向鍵停在月頭月尾、Enter 進清單、Esc 回那一天。Y8 讀屏名稱與展開狀態。Y9 「今天」回今年、捲得到、停靠點在今天。
  //   Y6-double 點兩下 = 關清單、進那天的日檢視,焦點在新畫面的停靠點;第一下清單就開著;沒開日檢視的不切。Y6-stray 連點換檢視,多出來的那一下不算。Y10 隱藏的來源:只有它的日子沒有點、不念件數;還有別的來源的日子照標、只念看得到的件數。Y12 切月 ↔ 年,工具列與內容區的位置不動。Y13 看得到就不捲、要捲就把月份名稱完整對齊最上面。Y11 切進來捲到目前那個月、換年維持位置、不動外層頁面。
  async year(mutate) {
    const f = (n) => (Number.isFinite(n) ? n.toFixed(2) : String(n))
    const day = (iso) => page.locator(`td[data-day="${iso}"] button`)
    const clickDay = (iso) => day(iso).click({ timeout: 3000 }).catch(() => {})  // 點不到(被蓋住)→ 下面照量到的判紅
    const on = (part) => !mutate || mutate.part === part  // 突變只重跑它要打紅的那一段
    const back = page.viewportSize()
    const measure = () => page.evaluate(() => {
      const r = (el) => el.getBoundingClientRect(), root = document.querySelector('[data-calendar-view="year"]')
      const vp = root.querySelector('[data-radix-scroll-area-viewport]'), months = [...root.querySelectorAll('[data-calendar-year-month]')]
      const boxes = months.map(r), row = boxes.filter((m) => Math.abs(m.top - boxes[0].top) < 0.5), V = r(vp)
      const px = (v) => { const el = document.createElement('div'); el.style.cssText = `position:absolute;visibility:hidden;width:${v}`; root.append(el); const w = r(el).width; el.remove(); return w }
      const nameOff = months.map((m) => { const range = document.createRange(); range.selectNodeContents(m.querySelector('button, span')); const w = document.createTreeWalker(range.commonAncestorContainer, NodeFilter.SHOW_TEXT); range.selectNodeContents(w.nextNode()); return range.getBoundingClientRect().left - r(m.querySelector('td')).left })
      const pitch = months.flatMap((m) => { const c = [...m.querySelectorAll('tbody tr:nth-child(2) td')].map(r); return c.slice(1).map((x, i) => x.left - c[i].left) })
      // 同一排的月高不一定一樣(4–6 週):兩排之間 = 下一排月份名稱 − 這一排最高那張的最後一列
      const tops = [...new Set(boxes.map((b) => Math.round(b.top)))], head = (m) => r(m.firstElementChild).top, last = (m) => r([...m.querySelectorAll('tbody tr')].at(-1)).bottom
      const rowOf = (t) => months.filter((m) => Math.round(r(m).top) === t)
      return { cols: row.length, rowSizes: tops.map((t) => rowOf(t).length), width: boxes.map((b) => b.width), day: r(months[0].querySelector('td button')).width, pitch, nameOff,
        gaps: [row[0].left - V.left, ...row.slice(1).map((m, i) => m.left - row[i].right), V.right - row.at(-1).right], inner: V.width, scrolls: vp.scrollHeight > vp.clientHeight + 1,
        loose: px('var(--layout-space-loose)'), sm: px('var(--field-height-sm)'), pad: px('var(--field-px)'), top: head(months[0]) - V.top, months: months.length,
        between: tops.slice(1).map((t, i) => head(rowOf(t)[0]) - Math.max(...rowOf(tops[i]).map(last))) }
    })
    try {
      if (on('size')) for (const density of ['md', 'lg']) {
        // 寬度從這個密度的月寬與 loose 推:先開一次量,再把視窗調到「剛好 n 張」與「少 1」
        await page.setViewportSize({ width: 1440, height: 900 })
        if (!(await openCalendarView(STORY.year, { label: `年檢視 ${density}`, density, mutate }))) continue
        const base = await measure()
        const W = 7 * base.sm + 6 * 4, chrome = 1440 - base.inner
        const bad = { Y1: [], Y2: [], Y3: [], Y4: [] }
        const seen = []
        const widths = [[2, 1], [3, 2], [4, 3], [6, 4]].flatMap(([n, less]) => { const fits = n * W + (n + 1) * base.loose; return [[fits, n], [fits - 1, less]] })
        for (const [inner, cols, height] of [[W + 60, 1, 900], ...widths.map((w) => [...w, 900]), [1406, 4, 600], [1406, 4, 1400]]) {
          await page.setViewportSize({ width: inner + chrome, height }); await frames(6)
          const m = await measure(), at = `${m.inner}×${height}`
          seen.push(`${at} → ${m.cols} 欄、間距 ${f(m.gaps[0])}`)
          if (Math.abs(m.inner - inner) > 0.5 || m.months !== 12) { instrumentFails.push({ cell: `Y-${density}`, detail: `想量內容寬 ${inner},實得 ${m.inner};月曆 ${m.months} 張` }); continue }
          if (height === 600 && !m.scrolls) instrumentFails.push({ cell: `Y2-${density}`, detail: '視窗高 600 還沒有出現捲動,量不到「有捲軸」那一種' })
          if (m.width.some((w) => !near(w, W)) || !near(m.day, base.sm) || m.pitch.some((p) => !near(p, base.sm + 4)) || m.nameOff.some((x) => !near(x, 0, 1))) bad.Y1.push(`${at}:月寬 ${f(m.width[0])}、日 ${f(m.day)}、日與日 ${f(m.pitch[0])}、月名離第一欄 ${f(m.nameOff[0])}`)
          if (Math.max(...m.gaps) - Math.min(...m.gaps) > 1 || Math.min(...m.gaps) < base.loose - 0.5) bad.Y2.push(`${at}:${m.gaps.map(f).join(' / ')}`)
          if (m.cols !== cols || m.rowSizes.some((n) => n !== cols)) bad.Y3.push(`${at}:每排 ${m.rowSizes.join('/')}(規格 ${cols})`)
          if (!near(m.top, 12) || m.between.some((x) => !near(x, 24))) bad.Y4.push(`${at}:頂 ${f(m.top)}、兩排之間 ${m.between.map(f).join('/')}`)
        }
        check(`Y1-${density}`, bad.Y1.length === 0, bad.Y1[0] ?? `12 張都是 ${W} 寬、日 ${base.sm}、日與日 ${base.sm + 4},月名對齊第一欄`)
        check(`Y2-${density}`, bad.Y2.length === 0, bad.Y2[0] ?? `每一段一樣寬且 ≥ ${base.loose}:${seen.join(';')}`)
        check(`Y3-${density}`, bad.Y3.length === 0, bad.Y3[0] ?? '剛好放得下 / 少 1 的欄數都對')
        check(`Y4-${density}`, bad.Y4.length === 0, bad.Y4[0] ?? '框 → 第一排 12、兩排之間 24')
      }
      await page.setViewportSize({ width: 1440, height: 900 })
      if (on('dot')) {
      // Y5 的比對對象 = 導覽小月曆真的畫出來的點
      const DOT = (sel) => { const b = document.querySelector(sel); if (!b) return null; const s = getComputedStyle(b, '::before'), o = getComputedStyle(b); return { drawn: s.content !== 'none', at: [s.width, s.height, s.top, s.insetInlineStart, s.translate, s.borderRadius].join(' '), color: s.backgroundColor, bg: o.backgroundColor, text: o.color } }
      if (!(await openCalendarView(STORY.navigator, { label: '導覽小月曆(點的比對對象)' }))) return
      const navDot = await page.evaluate((sel) => { const all = [...document.querySelectorAll('td[data-day]:not([data-today]) > button')]; const b = all.find((x) => getComputedStyle(x, '::before').content !== 'none'); if (!b) return null; const s = getComputedStyle(b, '::before'); return { at: [s.width, s.height, s.top, s.insetInlineStart, s.translate, s.borderRadius].join(' '), color: s.backgroundColor } })
      if (!navDot) { instrumentFails.push({ cell: 'Y5', detail: '導覽小月曆那一則找不到有點的日子' }); return }
      if (!(await openCalendarView(STORY.year, { label: '年檢視', mutate }))) return
      const [dot, many, none, today] = await Promise.all(['2026-07-16', '2026-03-18', '2026-07-22', '2026-07-15'].map((d) => page.evaluate(DOT, `td[data-day="${d}"] button`)))
      const info = await page.evaluate(() => { const el = document.createElement('i'); el.style.cssText = 'background:var(--info);color:var(--on-emphasis)'; document.body.append(el); const s = getComputedStyle(el), v = [s.backgroundColor, s.color]; el.remove(); return v })
      const dots = await page.evaluate(() => [...document.querySelectorAll('td[data-day] button')].filter((b) => getComputedStyle(b, '::before').content !== 'none').length)
      const named = await page.evaluate(() => [...document.querySelectorAll('td[data-day] button')].filter((b) => /\d+ 個事件$/u.test(b.getAttribute('aria-label'))).length)
      check('Y5', dot?.drawn && many?.drawn && !none?.drawn && dot.at === navDot.at && many.at === navDot.at && dot.color === navDot.color && today?.drawn && today.color === info[1] && today.bg === info[0] && today.text === info[1] && dots === named && dots > 60,
        `有事件 ${JSON.stringify(dot)};三件 ${many?.at};沒有事件 ${none?.drawn ? '也有點' : '沒有點'};今天 ${JSON.stringify(today)};導覽小月曆 ${JSON.stringify(navDot)};點 ${dots} 顆 / 讀屏念件數 ${named} 天`)

      if (!(await openCalendarView(STORY.yearHidden, { label: '年檢視 隱藏的來源', mutate }))) return
      const NAME = (d) => { const b = document.querySelector(`td[data-day="${d}"] button`); return [getComputedStyle(b, '::before').content !== 'none', b.getAttribute('aria-label')] }
      const [only, mixed] = await Promise.all(['2026-05-01', '2026-07-17'].map((d) => page.evaluate(NAME, d)))
      check('Y10', !only[0] && only[1] === '2026年5月1日 星期五' && mixed[0] && mixed[1] === '2026年7月17日 星期五，1 個事件', `關掉「公司活動」:只有它的 5/1 ${only[0] ? '還有' : '沒有'}點、念「${only[1]}」;還有任務的 7/17 ${mixed[0] ? '有' : '沒有'}點、念「${mixed[1]}」`)

      }
      if (on('act')) {
      // Y6 / Y7 / Y8
      if (!(await openCalendarView(STORY.year, { label: '年檢視', mutate }))) return
      const LIST = () => { const l = document.querySelector('[data-calendar-more-list][data-state="open"]'), b = document.querySelector('td[data-day] button[aria-expanded="true"]'); const r = l?.getBoundingClientRect(), d = b?.getBoundingClientRect(); return { day: l?.dataset.calendarMoreList ?? null, text: l?.textContent ?? null, opened: b?.closest('td').dataset.day ?? null, below: r && d ? r.top - d.bottom : null, ring: b ? getComputedStyle(b).boxShadow : null, inList: Boolean(l?.contains(document.activeElement)), focusDay: document.activeElement?.closest?.('td[data-day]')?.dataset.day ?? null } }
      const listNow = async (iso) => { await page.waitForFunction((d) => (document.querySelector('[data-calendar-more-list][data-state="open"]')?.dataset.calendarMoreList ?? null) === d, iso, { timeout: 3000 }).catch(() => {}); await frames(20); return page.evaluate(LIST) }
      const ringColor = await page.evaluate(() => { const el = document.createElement('i'); el.style.color = 'var(--primary-hover)'; document.body.append(el); const c = getComputedStyle(el).color; el.remove(); return c })
      await clickDay('2026-07-17'); const one = await listNow('2026-07-17')
      check('Y6-open', one.day === '2026-07-17' && one.opened === '2026-07-17' && one.below >= 0 && one.below <= 12 && one.ring?.includes(ringColor) && /上線前程式碼凍結/u.test(one.text) && /全員大會/u.test(one.text),
        `點 7/17:清單 ${one.day}、離日子底 ${f(one.below)}(規格 ≥ 0,在正下方)、藍框 ${one.ring}(要有 ${ringColor})、內容「${one.text?.slice(0, 40)}」`)
      await clickDay('2026-07-17'); const closed = await listNow(null)
      check('Y6-toggle', closed.day === null, `再點同一天:清單 ${closed.day ?? '關了'}`)
      await clickDay('2026-03-02'); const empty = await listNow('2026-03-02')
      check('Y6-empty', empty.day === '2026-03-02' && /沒有事件/u.test(empty.text), `點沒有事件的 3/2:${empty.text}`)
      await page.locator('[data-calendar-more-list]').getByRole('button', { name: '2026年3月2日 星期一，切到日檢視' }).click({ timeout: 5000 }).catch(() => {}); await frames(10)
      const toDay = await page.evaluate(() => [document.querySelector('[data-calendar-view]')?.dataset.calendarView, document.querySelector('[data-calendar-title]')?.textContent, document.querySelector('[data-calendar-more-list][data-state="open"]') !== null])
      check('Y6-day', toDay[0] === 'day' && toDay[1] === '2026年3月2日' && !toDay[2], `日曆圖示 → ${toDay.join('、')}`)
      // 點兩下:逐幀看清單與檢視 —— 第一下就開、第二下之後不再出現
      if (!(await openCalendarView(STORY.year, { label: '年檢視 點兩下', mutate }))) return
      const WATCH = () => { const log = window.__frames = []; const tick = () => { const now = `${document.querySelector('[data-calendar-view]')?.dataset.calendarView}${document.querySelector('[data-calendar-more-list]') ? '+清單' : ''}`; if (log.at(-1) !== now) log.push(now); requestAnimationFrame(tick) }; tick() }
      await page.evaluate(WATCH)
      const dbl = async (iso) => { await day(iso).hover().catch(() => {}); await page.mouse.down(); await page.mouse.up(); await page.waitForTimeout(120); await frames(8); await page.mouse.down({ clickCount: 2 }); await page.mouse.up({ clickCount: 2 }); await frames(30) } // 固定等待:人點兩下中間的間隔,太快就不像兩下;再等 8 格畫面(= 正常機器的 120ms),機器慢、120ms 裡一格都沒畫時,逐幀看的那一支才看得到第一下開了清單
      const WHERE = () => ({ view: document.querySelector('[data-calendar-view]')?.dataset.calendarView, title: document.querySelector('[data-calendar-title]')?.textContent, list: document.querySelector('[data-calendar-more-list][data-state="open"]')?.dataset.calendarMoreList ?? null, stop: Boolean(document.activeElement?.closest('[data-calendar-view]')) && document.activeElement.tabIndex === 0, frames: window.__frames })
      await dbl('2026-07-17')
      const doubled = await page.evaluate(WHERE)
      if (!(await openCalendarView(STORY.yearHidden, { label: '年檢視 點兩下、沒開日檢視', mutate }))) return
      await dbl('2026-07-17')
      const stays = await page.evaluate(WHERE)
      check('Y6-double', doubled.view === 'day' && doubled.title === '2026年7月17日' && doubled.list === null && doubled.stop && doubled.frames.join(' → ') === 'year → year+清單 → day' && stays.view === 'year' && stays.list === null,
        `7/17 點兩下:${doubled.frames.join(' → ')}(規格 year → year+清單 → day)、標題 ${doubled.title}、焦點${doubled.stop ? '' : '不'}在新畫面的停靠點;沒開日檢視:${stays.view}、清單 ${stays.list ?? '關了'}`)

      // 連點多出來的那一下:落在新畫面同一個位置,不能跳出新增 / 打開事件;停一下再點照常
      const multi = async (loc, times) => { const b = await loc.boundingBox({ timeout: 3000 }).catch(() => null); if (!b) return null; await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2, { clickCount: times, delay: 20 }); await frames(30); return page.evaluate(() => `${document.querySelector('[data-calendar-view]')?.dataset.calendarView ?? 'month'}${document.querySelector('[role="dialog"][data-state="open"]') ? '+跳出' : ''}`) }
      const strays = {}
      for (const [what, times, find] of [['月份名稱兩下', 2, () => page.getByRole('button', { name: '2026年7月，切到月檢視' })], ['日子三下', 3, () => day('2026-07-22')], ['日曆圖示兩下', 2, () => page.locator('[data-calendar-more-list]').getByRole('button', { name: /切到日檢視$/u })]]) {
        if (!(await openCalendarView(STORY.year, { label: `年檢視 連點:${what}`, mutate }))) return
        if (what.startsWith('日曆')) { await clickDay('2026-07-22'); await listNow('2026-07-22') }
        strays[what] = await multi(find(), times)
      }
      await page.waitForTimeout(700) // 固定等待:等過連點的判定時間,下一下才算新的一次
      const again = await multi(page.locator('[data-calendar-view="day"] [data-calendar-slot$="|20"]').first(), 1)
      check('Y6-stray', Object.values(strays).join() === 'month,day,day' && again === 'day+跳出', `${Object.entries(strays).map(([k, v]) => `${k} → ${v}`).join('、')}(規格 month、day、day,都不跳出);停一下再點日檢視的空格 → ${again}(規格照常跳出新增)`)

      if (!(await openCalendarView(STORY.year, { label: '年檢視', mutate }))) return
      await page.getByRole('button', { name: '2026年3月，切到月檢視' }).click({ timeout: 5000 }).catch(() => {}); await frames(10)
      const toMonth = await page.evaluate(() => [document.querySelectorAll('[role="gridcell"] [data-calendar-day]').length >= 28 && !document.querySelector('[data-calendar-view]') ? 'month' : 'other', document.querySelector('[data-calendar-title]')?.textContent])
      check('Y6-month', toMonth[0] === 'month' && toMonth[1] === '2026年3月', `月份名稱 → ${toMonth.join('、')}`)

      if (!(await openCalendarView(STORY.year, { label: '年檢視', mutate }))) return
      const stops = await page.evaluate(() => [...document.querySelectorAll('[data-calendar-year-month]')].map((m) => [...m.querySelectorAll('td button')].filter((b) => b.tabIndex === 0).map((b) => b.closest('td').dataset.day)))
      const wantStops = Array.from({ length: 12 }, (_, i) => (i === 6 ? '2026-07-15' : `2026-${String(i + 1).padStart(2, '0')}-01`))
      const focused = () => page.evaluate(() => document.activeElement?.closest?.('td[data-day]')?.dataset.day ?? document.activeElement?.getAttribute('aria-label'))
      const press = async (key) => { await page.keyboard.press(key); await frames(4); return focused() }
      await day('2026-01-01').focus()
      const walk = [await press('ArrowLeft'), await press('PageUp'), await press('PageDown'), await press('ArrowRight'), await press('ArrowDown'), await press('Tab'), await press('Tab')]
      const wantWalk = ['2026-01-01', '2026-01-01', '2026-01-31', '2026-01-31', '2026-01-31', '2026年2月，切到月檢視', '2026-02-01']
      check('Y7-walk', stops.every((s, i) => s.length === 1 && s[0] === wantStops[i]) && walk.join('|') === wantWalk.join('|'),
        `停靠點 ${stops.map((s) => s.join('+')).join(' ')};1/1 起按 ← PageUp PageDown → ↓ Tab Tab = ${walk.join('、')}(規格 ${wantWalk.join('、')})`)
      await day('2026-07-17').focus(); await page.keyboard.press('Enter'); const byKey = await listNow('2026-07-17')
      await page.keyboard.press('Escape'); const esc = await listNow(null)
      check('Y7-list', byKey.day === '2026-07-17' && byKey.inList && esc.day === null && esc.focusDay === '2026-07-17', `Enter:清單 ${byKey.day}、焦點${byKey.inList ? '' : '不'}在清單裡;Esc:清單 ${esc.day ?? '關了'}、焦點回 ${esc.focusDay}`)

      const sr = await page.evaluate(() => { const root = document.querySelector('[data-calendar-view="year"]'), b = (d) => root.querySelector(`td[data-day="${d}"] button`); return { root: [root.getAttribute('role'), root.getAttribute('aria-label')], grids: [...root.querySelectorAll('[role="grid"]')].map((g) => g.getAttribute('aria-label')), names: ['2026-07-15', '2026-07-17', '2026-03-02'].map((d) => b(d).getAttribute('aria-label')), popup: [...root.querySelectorAll('td button')].every((x) => x.getAttribute('aria-haspopup') === 'dialog' && x.getAttribute('aria-expanded') === 'false') } })
      check('Y8', sr.root.join() === 'group,年行事曆，2026年' && new Set(sr.grids).size === 12 && sr.grids.every((n) => /2026年\d+月/u.test(n ?? '')) && sr.names[0] === '今天，2026年7月15日 星期三，1 個事件' && sr.names[1] === '2026年7月17日 星期五，2 個事件' && sr.names[2] === '2026年3月2日 星期一' && sr.popup,
        `整塊 ${sr.root.join(' ')};月曆名稱 ${sr.grids.slice(0, 2).join('、')}…;日子 ${sr.names.join('、')};haspopup / expanded ${sr.popup}`)

      }
      if (!on('today')) return
      await page.setViewportSize({ width: 480, height: 700 })
      if (!(await openCalendarView(STORY.year, { label: '年檢視 480', mutate }))) return
      await page.getByRole('button', { name: '下一年', exact: true }).click({ timeout: 5000 }).catch(() => {}); await frames(4)
      const next = await page.evaluate(() => document.querySelector('[data-calendar-title]')?.textContent)
      await page.evaluate(() => document.querySelector('[data-calendar-view="year"] [data-radix-scroll-area-viewport]').scrollTo(0, 0)); await frames(4)
      await page.getByRole('button', { name: '今天', exact: true }).click({ timeout: 5000 }).catch(() => {}); await frames(6)
      const t = await page.evaluate(() => { const b = document.querySelector('td[data-today] button'), v = document.querySelector('[data-calendar-view="year"]'); const r = b?.getBoundingClientRect(), V = v?.getBoundingClientRect(); return { title: document.querySelector('[data-calendar-title]')?.textContent, seen: Boolean(r) && r.top >= V.top && r.bottom <= V.bottom, stop: b?.tabIndex === 0 } })
      check('Y9', next === '2027年' && t.title === '2026年' && t.seen && t.stop, `下一年 → ${next};今天 → ${t.title}、今天${t.seen ? '' : '不'}在畫面裡、停靠點${t.stop ? '' : '不'}在今天`)
      // Y12:切月 ↔ 年,工具列與內容區的上、左、右不動(年檢視沒有框,位置照不貼邊的其他檢視)
      await page.setViewportSize({ width: 1440, height: 900 })
      if (!(await openCalendarView(STORY.year, { label: '年檢視 切換檢視', mutate }))) return
      const AT = () => { const bar = document.querySelector('[data-calendar-toolbar]'), at = (el) => { const r = el.getBoundingClientRect(); return [r.top, r.left, r.right].map((n) => Math.round(n * 100) / 100).join('/') }; return [bar.getBoundingClientRect().height, at(bar), at(bar.nextElementSibling)].join(' ') }
      const spots = [await page.evaluate(AT)]
      for (const name of ['月', '年']) { await page.getByRole('radio', { name, exact: true }).click({ timeout: 5000 }).catch(() => {}); await frames(10); spots.push(await page.evaluate(AT)) }
      check('Y12', new Set(spots).size === 1, `工具列高、工具列上 / 左 / 右、內容區上 / 左 / 右:年 ${spots[0]};月 ${spots[1]};年 ${spots[2]}(規格三次一樣)`)
      // Y11:寬的時候從 12 月的月檢視切回來(420 寬只放得下一欄)
      await page.setViewportSize({ width: 1440, height: 900 })
      if (!(await openCalendarView(STORY.year, { label: '年檢視 420 的 12 月', mutate }))) return
      const SEEN = () => { const v = document.querySelector('[data-calendar-view="year"] [data-radix-scroll-area-viewport]'); if (!v) return null; const V = v.getBoundingClientRect(); return { page: scrollY, top: v.scrollTop, seen: [...document.querySelectorAll('[data-calendar-year-month]')].flatMap((m, k) => { const r = m.getBoundingClientRect(); return r.top >= V.top - 0.5 && r.bottom <= V.bottom + 0.5 ? [k + 1] : [] }) } }
      await page.evaluate(() => new Promise((r) => setTimeout(r, 300))) // 固定等待:改完視窗大小,證明停住以後沒有再自己捲
      const wide = await page.evaluate(SEEN)
      await page.getByRole('button', { name: '2026年12月，切到月檢視' }).click({ timeout: 5000 }).catch(() => {}); await frames(6)
      await page.setViewportSize({ width: 420, height: 900 }); await frames(20)
      await page.locator('[data-calendar-toolbar] [aria-haspopup]').filter({ visible: true }).first().click({ timeout: 5000 }).catch(() => {})
      await page.locator('[role="option"], [role="menuitemradio"], [role="menuitem"]').filter({ hasText: /^年/u }).first().click({ timeout: 5000 }).catch(() => {}); await frames(20)
      const december = await page.evaluate(SEEN)
      await page.getByRole('button', { name: '上一年', exact: true }).click({ timeout: 5000 }).catch(() => {}); await frames(6)
      const kept = await page.evaluate(SEEN)
      check('Y11', wide?.top === 0 && wide.seen.includes(7) && december?.seen.includes(12) && december.page === 0 && kept?.seen[0] === december.seen[0],
        `1440 開在 7 月:捲 ${wide?.top}、看得到 ${wide?.seen.join(' ')} 月(規格不動);420 × 900 從 12 月切進來:看得到 ${december?.seen.join(' ')} 月(規格有 12)、外層頁面捲 ${december?.page};上一年:看得到 ${kept?.seen.join(' ')} 月(規格從同一個月開始)`)
      // Y13:今天在 7 月。900 × 900 整張看得到 → 不捲;1440 × 500 看不到 → 那一列(5–8 月)的月份名稱完整、離內容區上緣跟第一列平常一樣
      const spotsOf = []
      for (const [width, height] of [[900, 900], [1440, 500]]) {
        await page.setViewportSize({ width, height })
        if (!(await openCalendarView(STORY.year, { label: `年檢視 ${width}×${height}`, mutate }))) return
        for (const name of ['月', '年']) { await page.getByRole('radio', { name, exact: true }).click({ timeout: 5000 }).catch(() => {}); await frames(10) } // 切進來那一下才捲
        await page.evaluate(() => new Promise((r) => setTimeout(r, 300))) // 固定等待:切進來捲一次之後,證明沒有再自己捲
        spotsOf.push(await page.evaluate(() => {
          const v = document.querySelector('[data-calendar-view="year"] [data-radix-scroll-area-viewport]'), V = v.getBoundingClientRect()
          const names = [...document.querySelectorAll('[data-calendar-year-month]')].map((m) => m.firstElementChild.getBoundingClientRect())
          const row = names.flatMap((n, k) => (Math.abs(n.top - names[6].top) < 1 ? [k + 1] : []))
          return { top: v.scrollTop, scrolls: v.scrollHeight > v.clientHeight + 1, row, gap: names[6].top - V.top, first: names[0].top - V.top + v.scrollTop, whole: names[6].top >= V.top && names[6].bottom <= V.bottom }
        }))
      }
      const [fits, cut] = spotsOf
      if (!fits.scrolls || !cut.scrolls) instrumentFails.push({ cell: 'Y13', detail: '兩種視窗要都有得捲才量得出來' })
      check('Y13', fits.top === 0 && cut.top > 0 && cut.row.join() === '5,6,7,8' && cut.whole && near(cut.gap, cut.first),
        `900×900:捲 ${f(fits.top)}(規格 0);1440×500:捲 ${f(cut.top)}、第 ${cut.row.join(' ')} 月那一列的名稱${cut.whole ? '完整' : '被切到'}、離上緣 ${f(cut.gap)}(規格 ${f(cut.first)})`)
    } finally { await page.setViewportSize(back) }
  },
  // ── 月 / 週 / 日 / 年 / 議程 × 貼邊 / 不貼邊(calendar.spec.md「外殼」【FRAME-FLUSH(定)】;calendar-views.spec.md「週 / 日檢視」外殼、「議程」框的高度與捲動)──
  // 元件檢閱器(args:views 只開那一種、defaultView、flush;標準 / 寬鬆密度)。容器 = Calendar 根節點的父層(檢閱器:沒有頁首的內容區 = data-layout-body="fill",
  // 上下由容器自判;左右不貼邊給 loose、貼邊不給)。
  //   V12F 框:不貼邊 = 格子區四邊 1、圓角 > 0、標 bounded(年檢視除外:只有頂端 1、圓角 0、標 unbounded)、最後一列(月格最後一週 / 時間格第 48 格 / 議程最後一天;年檢視沒有列、不量底線)底線 0(外框當那一條);
  //            貼邊 = 四邊 0(議程與年頂端留 1)、標 unbounded(2026-11-29 起)、最後一列底線 1(自己收尾,同 DataTable 不加框)。
  //   V12M 邊距:不貼邊 = 格子區離容器左 / 右 = loose、離容器底 = loose(議程的框跟著內容長 → ≥ loose;年檢視沒有框 → 0);貼邊 = 格子區左、右、下 = 容器的邊。
  //   V12T 工具列:不貼邊 = 第一顆鈕左緣 = 框左緣、最後一顆鈕右緣 = 框右緣;貼邊 = 兩端離容器邊 = loose。loose 在頁面上現算(不寫死 16 / 24)。
  //   V12P 頂(2026-11-29,BL-073):沒有頁首的範例,容器內緣 → 第一個控件(工具列第一顆鈕)頂 = tight —— layoutSpace.spec.md 規則 2 開頭「頂部也由容器自己判」
  //        (第一個是一般元素 → tight;user「他就只是把header拿掉本身也還是body吧？…」,calendar.spec.md「外殼」四周距離);容器要宣告 data-layout-body
  //        (範例不寫上下的值)。tight 在頁面上現算。對照組:外層改回手寫 p-loose → 16 格全紅。
  async viewShell(mutate) {
    for (const view of ['month', 'week', 'day', 'year', 'agenda']) for (const flush of [false, true]) for (const density of ['md', 'lg']) {
      const cell = `${view}-${flush ? 'flush' : 'framed'}-${density}`
      const opened = await openCalendarView(STORY.inspector, { label: `元件檢閱器 ${cell}`, density, mutate, args: `views[0]:${view};defaultView:${view};flush:!${flush}` })
      if (!opened) continue
      const s = await page.evaluate(VIEW_SHELL)
      if (!s || s.view !== view) { instrumentFails.push({ cell: `V12-${cell}`, detail: s ? `檢閱器開出來的是 ${s.view}(args 沒生效?)` : '找不到工具列 / 格子區 / 容器' }); continue }
      if (!(s.tight > 0) || !(s.loose > s.tight) || !Number.isFinite(s.firstTop)) { instrumentFails.push({ cell: `V12P-${cell}`, detail: `量不到 tight ${s.tight} / loose ${s.loose} / 第一個控件頂 ${s.firstTop}(tight 與 loose 相等也分不出手寫 loose)` }); continue }
      check(`V12P-${cell}`, s.contDeclared === 'fill' && near(s.firstTop - s.contInnerTop, s.tight),
        `沒有頁首:容器內緣 → 第一個控件頂 ${(s.firstTop - s.contInnerTop).toFixed(2)}、容器宣告 data-layout-body=${s.contDeclared}(規格 tight ${s.tight}、fill —— layoutSpace.spec.md 規則 2 開頭:第一個是一般元素 → tight,由容器自判)`)
      if (s.lastLines?.length !== 1 && view !== 'year') { instrumentFails.push({ cell: `V12F-${cell}`, detail: `最後一列量到 ${s.lastLines.length} 種底線寬(${s.lastLines.join(' / ') || '沒有最後一列'})` }); continue }
      const f = (n) => (Number.isFinite(n) ? n.toFixed(2) : String(n))
      const L = s.loose
      // V12B 底:有框 = --surface、墊底 = 頁面底疊 --surface;貼邊與年檢視(貼不貼邊都沒有框)= 透明、墊底 = 頁面底
      // 議程的列沒有墊底;檢閱器日檢視那一天沒有事件,墊底由下面的 V12B-more 量
      if ((view === 'month' || view === 'week') && s.masks.length === 0) { instrumentFails.push({ cell: `V12B-${cell}`, detail: '格子區裡沒有蓋住格線的事件,量不到墊底' }); continue }
      const wantBg = flush || view === 'year' ? 'rgba(0, 0, 0, 0)' : s.surface, wantMask = flush ? s.plain : s.layered, off = s.masks.filter((x) => x !== wantMask)
      check(`V12B-${cell}`, s.bg === wantBg && s.bgImage === 'none' && off.length === 0,
        `${flush ? '貼邊' : '不貼邊'}:格子區底 ${s.bg}(規格 ${wantBg});墊底 ${s.masks.length} 個、不符 ${off.length} 個${off.length ? `(${off[0]};規格 ${wantMask})` : ''}`)
      if (!flush) {
        check(`V12F-${cell}`, view === 'year' ? s.borders.join('/') === '1/0/0/0' && s.radius === 0 && s.mark === 'unbounded' : s.borders.every((b) => b === 1) && s.radius > 0 && s.mark === 'bounded' && s.lastLines[0] === 0,
          `不貼邊:格子區框 ${s.borders.join('/')}、圓角 ${f(s.radius)}、標記 ${s.mark}、最後一列底線 ${s.lastLines?.[0] ?? '沒有列'}(規格 ${view === 'year' ? '1/0/0/0、0、unbounded' : '1/1/1/1、> 0、bounded、0'})`)
        const dl = s.region.left - s.cont.left, dr = s.cont.right - s.region.right, db = s.cont.bottom - s.region.bottom
        check(`V12M-${cell}`, near(dl, L) && near(dr, L) && (view === 'year' ? near(db, 0) : view === 'agenda' ? db >= L - 0.5 : near(db, L)),
          `不貼邊:格子區離容器 左 ${f(dl)} / 右 ${f(dr)} / 底 ${f(db)}(規格 loose ${f(L)}${view === 'agenda' ? ';議程框跟著內容長 → 底 ≥ loose' : view === 'year' ? ';年檢視沒有框 → 底 0' : ''})`)
        check(`V12T-${cell}`, near(s.first, s.region.left) && near(s.last, s.region.right),
          `不貼邊:第一顆鈕左緣 ${f(s.first)} / 框左緣 ${f(s.region.left)};最後一顆鈕右緣 ${f(s.last)} / 框右緣 ${f(s.region.right)}(規格對齊)`)
      } else {
        check(`V12F-${cell}`, s.borders.join('/') === (view === 'agenda' || view === 'year' ? '1/0/0/0' : '0/0/0/0') && s.mark === 'unbounded' && (view === 'year' || s.lastLines[0] === 1),
          `貼邊:格子區框 ${s.borders.join('/')}、標記 ${s.mark}、最後一列底線 ${s.lastLines?.[0] ?? '沒有列'}(規格 ${view === 'agenda' || view === 'year' ? '1/0/0/0' : '0/0/0/0'}、unbounded、1)`)
        check(`V12M-${cell}`, near(s.region.left, s.cont.left) && near(s.region.right, s.cont.right) && near(s.region.bottom, s.cont.bottom),
          `貼邊:格子區 左 ${f(s.region.left)} / 右 ${f(s.region.right)} / 下 ${f(s.region.bottom)};容器 ${f(s.cont.left)} / ${f(s.cont.right)} / ${f(s.cont.bottom)}(規格貼齊)`)
        check(`V12T-${cell}`, near(s.first - s.cont.left, L) && near(s.cont.right - s.last, L),
          `貼邊:第一顆鈕離容器左 ${f(s.first - s.cont.left)}、最後一顆鈕離容器右 ${f(s.cont.right - s.last)}(規格 loose ${f(L)})`)
      }
    }
    // V12B-more:檢閱器自己的事件沒有重疊,週檢視畫不出「+N」、日檢視那一天沒有事件。用它的 events 控制項餵四場 9:30 重疊的會議再量;
    // 週檢視沒有「+N」、日檢視沒有方塊 = 儀器失效,不是綠
    for (const view of ['week', 'day']) for (const flush of [false, true]) for (const density of ['md', 'lg']) {
      const cell = `V12B-more-${view}-${flush ? 'flush' : 'framed'}-${density}`
      if (!(await openCalendarView(STORY.inspector, { label: `重疊的會議 ${cell}`, density, mutate, args: `views[0]:${view};defaultView:${view};flush:!${flush}` }))) continue
      await page.evaluate(({ storyId, events }) => {
        // scrollTime 一起換:示範殼的 key 帶它,換了才重新掛載、讀到新的事件
        window.__STORYBOOK_ADDONS_CHANNEL__.emit('updateStoryArgs', { storyId, updatedArgs: { events, scrollTime: '09:00' } })
      }, { storyId: STORY.inspector, events: OVERLAPPING_MEETINGS })
      await page.waitForFunction((v) => document.querySelector(v === 'week' ? '[data-calendar-more-day]' : '[data-calendar-start]'), view, { timeout: 5000 }).catch(() => {})
      await frames(8)
      const s = await page.evaluate(VIEW_SHELL)
      if (!s || s.view !== view || s.mark !== (flush ? 'unbounded' : 'bounded') || s.masks.length === 0 || (view === 'week' && s.moreCount === 0)) {
        instrumentFails.push({ cell, detail: s ? `開出來的是 ${s.view}、${s.mark};墊底 ${s.masks.length} 個、其中「+N」${s.moreCount} 個(週檢視至少要有一個「+N」)` : '找不到工具列 / 格子區 / 容器' })
        continue
      }
      const want = flush ? s.plain : s.layered, off = s.masks.filter((x) => x !== want)
      check(cell, off.length === 0, `${flush ? '貼邊' : '不貼邊'}:墊底 ${s.masks.length} 個(「+N」${s.moreCount} 個)、不符 ${off.length} 個${off.length ? `(${off[0]};規格 ${want})` : ''}`)
    }
  },
  // ── 近午夜的短事件畫過 24:00(calendar-views.spec.md「事件方塊」位置【MIDNIGHT-EXTEND(定)】;2026-12-09 BL-356)──
  // 範例 = 設計規格「狀態行為:近午夜的短事件」(7/12–7/18,一開始捲到 22:00);週 / 日 × 貼邊 / 不貼邊 × 標準 / 寬鬆密度,捲到底量(V13A–V13C);
  // 日檢視另按「後一天」翻到 7/18(沒有近午夜的短事件)量 V13E。期望值照規格(一格 30 分 = 29、上下各離線 2、線 1)與範例資料手寫,不讀元件算出來的結束。
  async midnight(mutate) {
    const SLOT = 29, PER_MIN = SLOT / 30, GAP = 2, LINE = 1, DAY = 24 * 60, SHORT = 30, LATE_FROM = 23 * 60 + 30
    const f = (n) => (Number.isFinite(n) ? n.toFixed(2) : String(n))
    // 範例資料(calendar.anatomy.stories.tsx lateNightEvents)裡 23:30 之後開始的:[開始, 真正的結束(那一天裡;過夜 = 24:00)]
    const LATE = {
      week: { '夜間備份檢查': [1410, 1425], '值班交接': [1420, 1430], '跨夜部署': [1430, DAY], '資料庫維護通知': [1430, DAY], '日報上傳截止': [1435, 1435], '上線確認': [1425, DAY] },
      day: { '資料庫維護通知': [1430, DAY] },
    }
    const drawnEnd = ([start, end]) => Math.max(end, start + SHORT)
    for (const view of ['week', 'day']) for (const flush of [false, true]) for (const density of ['md', 'lg']) {
      const cell = `${view}-${flush ? 'flush' : 'framed'}-${density}`
      if (!(await openCalendarView(STORY.lateNight, { label: `近午夜 ${cell}`, density, mutate, args: `defaultView:${view};flush:!${flush}` }))) continue
      if (mutate?.lateDom) await page.evaluate(mutate.lateDom)
      await frames(2)
      const m = await page.evaluate(MIDNIGHT_MEASURE, LATE_FROM)
      if (!m || m.view !== view || m.framed === flush) { instrumentFails.push({ cell: `V13-${cell}`, detail: m ? `開出來的是 ${m.view}、${m.framed ? '有框' : '貼邊'}(args 沒生效?)` : '找不到時間格 / 捲動區 / 第 48 格' }); continue }
      const want = LATE[view]
      const names = Object.keys(want)
      const got = m.blocks.map((x) => x.name)
      if (got.length !== names.length || !names.every((n) => got.includes(n))) { instrumentFails.push({ cell: `V13A-${cell}`, detail: `23:30 之後開始的方塊 ${got.join('、') || '一塊都沒有'}(範例應有 ${names.join('、')};範例資料改了?)` }); continue }
      const height = SHORT * PER_MIN - 2 * GAP - LINE
      const badA = m.blocks.filter((x) => {
        const [start] = want[x.name], end = drawnEnd(want[x.name])
        return !near(x.top, start * PER_MIN + GAP) || !near(x.bottom, end * PER_MIN - GAP - LINE) || !near(x.height, height) || !(x.textTop >= -0.5) || !(x.textBottom >= -0.5) || !x.inView
      })
      check(`V13A-${cell}`, badA.length === 0,
        `23:30 之後開始的 ${m.blocks.length} 塊:${(badA.length ? badA : m.blocks.slice(0, 2)).map((x) => `「${x.name}」上緣 ${f(x.top)} / 下緣 ${f(x.bottom)} / 高 ${f(x.height)}(規格 ${f(want[x.name][0] * PER_MIN + GAP)} / ${f(drawnEnd(want[x.name]) * PER_MIN - GAP - LINE)} / ${f(height)})、字離方塊上 ${f(x.textTop)} 下 ${f(x.textBottom)}(規格 ≥ 0)、整塊看得到 ${x.inView}`).join(';')}`
        + `(規格:撐到 30 分、畫過 24:00 不壓回)`)
      const overMin = Math.max(0, ...names.map((n) => drawnEnd(want[n]) - DAY))
      const pad = overMin * PER_MIN
      const latest = Math.max(...m.blocks.map((x) => x.bottom))
      check(`V13B-${cell}`, near(m.bodyPad, pad) && near(m.bodyHeight, 48 * SLOT + pad) && near(m.scrollHeight, m.bodyHeight, 1) && near(m.bodyHeight - latest, GAP + LINE),
        `24:00 底下多留 ${f(m.bodyPad)}(規格 最晚那一塊超出 ${overMin} 分 × 29/30 = ${f(pad)})、格子區高 ${f(m.bodyHeight)}(規格 48 × 29 + 多留的 = ${f(48 * SLOT + pad)})、`
        + `捲動高度 ${f(m.scrollHeight)}(規格 = 格子區高)、最晚那一塊下緣離格子區底 ${f(m.bodyHeight - latest)}(規格 縫 2 + 線 1 = 3)`)
      check(`V13C-${cell}`, m.lines.length === 1 && m.lines[0] === '1 solid',
        `有方塊畫過 24:00:最後一格底線 ${m.lines.join(' / ')}(規格 1 solid —— 24:00 那條線照畫,${flush ? '貼邊' : '有外框也畫'})`)
      if (view !== 'day') continue
      // V13E:翻到 7/18(這一天沒有 23:30 之後開始的短事件)
      await page.getByRole('button', { name: '後一天', exact: true }).click({ timeout: 5000 }).then(async () => {
        for (let i = 0; i < 2; i++) { await frames(3); await page.getByRole('button', { name: '後一天', exact: true }).click({ timeout: 5000 }) }
      }).catch(() => {})
      await frames(4)
      if (mutate?.lateDom) await page.evaluate(mutate.lateDom)
      const title = await page.evaluate(() => document.querySelector('[data-calendar-toolbar] h1, [data-calendar-toolbar] h2, [data-calendar-toolbar] h3')?.textContent.trim() ?? null)
      const e = await page.evaluate(MIDNIGHT_MEASURE, LATE_FROM)
      if (title !== '2026年7月18日' || !e || e.blocks.length !== 0) { instrumentFails.push({ cell: `V13E-${cell}`, detail: `按「後一天」三次後標題「${title}」、23:30 之後開始的方塊 ${e ? e.blocks.length : '量不到'} 塊(前提:7/18、0 塊)` }); continue }
      const wantLine = flush ? '1 solid' : '0 solid'
      check(`V13E-${cell}`, near(e.bodyPad, 0) && near(e.bodyHeight, 48 * SLOT) && near(e.scrollHeight, 48 * SLOT, 1) && e.lines.length === 1 && e.lines[0] === wantLine,
        `7/18 沒有近午夜的短事件:24:00 底下多留 ${f(e.bodyPad)}(規格 0)、格子區高 ${f(e.bodyHeight)} / 捲動高度 ${f(e.scrollHeight)}(規格 48 × 29 = ${48 * SLOT})、`
        + `最後一格底線 ${e.lines.join(' / ')}(規格 ${wantLine}:${flush ? '貼邊自己收尾' : '外框當那一條'})`)
    }
  },
  // ── 星期列樣式(calendar.spec.md「Cell 規則」星期列、calendar-views.spec.md「星期列」【WEEKDAY-HEAD-PLAIN(定)】,user 2026-11-29「圖可以」)──
  //   月(團隊行事曆)、月 + 週數欄(生產排程(週次):欄頭「週」)、週、日各量四格:
  //   WH1 星期列與每一格(含欄頭「週」、週 / 日左上角)底色透明;WH2 字色 = --fg-secondary(週 / 日的日期數字一起;今天的實心底另計)、星期欄頭的字重 500;
  //   WH3 星期列每一格沒有直線(右 / 左線寬 0 或透明);WH4 星期列底線還在(--divider ≥ 1px),週 / 日另量全天列底線。每一件各一個對照組(MUTANTS,block 'weekdayHead')。
  async weekdayHead(mutate) {
    for (const [v, id, label, allDay] of [['month', STORY.team, '團隊行事曆', false], ['weeknum', STORY.weekNumbers, '生產排程(週次)', false], ['week', STORY.week, '週檢視', true], ['day', STORY.day, '日檢視', true]]) {
      if (!(await openCalendarView(id, { label: `星期列 ${label}`, mutate }))) continue
      judgeWeekdayHead(v, await page.evaluate(WEEKDAY_HEAD), { allDay })
    }
  },
  // ── 日期段格式 eventDateFormat(calendar.spec.md「事件詳情浮層」日期段格式;2026-11-29 BL-069 產品回報)──
  //   展示「英文介面、平台統一日期寫法」(locale en-US、eventTimeFormat 24 小時;eventDateFormat 放在 args):點「Design review」(7/15 10:30–11:30)
  //   與「Team offsite」(全天 7/8–7/9)各開一次詳情,讀時間欄的字(空白一律正規化成一格;連接字隨瀏覽器 ICU,不判):
  //   DF1 args 拿掉 eventDateFormat = 改前的寫法:有時段以「07/15/2026」開頭、含 10:30 與 11:30;全天含 07/08/2026 與 07/09/2026;兩筆都沒有年在前的寫法;
  //   DF2 範例原樣(eventDateFormat = { locale: 'en-US', format: 平台的日期段寫法函式 },2026-12-01 BL-095 起)= 平台寫法:有時段以「2026/07/15」開頭、含 10:30 與 11:30;
  //   全天含 2026/07/08 與 2026/07/09;兩筆都沒有月在前的寫法。對照組:DF1 = 沒傳時日期段卻寫成年在前(字改寫)、DF2 = eventDateFormat 沒接上(範例照樣開、args 拿掉)。
  async dateFormat(mutate) {
    // 起訖拆兩列(2026-12-08 BL-353):讀「開始」「結束」兩欄的字、依序接起來(開始在前)
    const FIELD = '[data-calendar-event-detail] [data-calendar-detail-field="start"]'
    const FIELDS = ['start', 'end'].map((w) => `[data-calendar-event-detail] [data-calendar-detail-field="${w}"]`)
    const readTime = async (eventId) => {
      await page.click(`[data-calendar-tile][data-calendar-event-id="${eventId}"]`).catch(() => {})
      const shown = await page.waitForSelector(FIELD, { state: 'visible', timeout: 5000 }).then(() => true, () => false)
      if (!shown) return null
      if (mutate?.afterOpen) await page.evaluate(mutate.afterOpen)
      await frames(2)
      const text = await page.evaluate((sels) => sels.map((sel) => {
        const f = document.querySelector(sel)
        const label = f?.querySelector('label')?.textContent ?? ''
        return (f?.textContent ?? '').replace(label, '').replace(/[\s\u00a0\u2009\u202f]+/gu, ' ').trim()
      }).join(' | '), FIELDS)
      await page.keyboard.press('Escape')
      await page.waitForSelector('[data-calendar-event-detail]', { state: 'hidden', timeout: 5000 }).catch(() => {})
      await frames(2)
      return text
    }
    for (const [cell, withFormat, want, wrong] of [
      ['DF1', false, { timed: '07/15/2026', allDay: ['07/08/2026', '07/09/2026'] }, /\b2026\/\d{2}\/\d{2}/u],
      ['DF2', true, { timed: '2026/07/15', allDay: ['2026/07/08', '2026/07/09'] }, /\b\d{2}\/\d{2}\/2026/u],
    ]) {
      // DF2 的對照組 dropFormat:範例照樣開、但 eventDateFormat 沒到元件(= 參數沒接上時畫面上看到的樣子)
      const args = !withFormat || mutate?.dropFormat ? 'eventDateFormat:!undefined' : null
      if (!(await openCalendarView(STORY.platformDate, { label: `日期段格式 ${cell}`, args, mutate }))) continue
      const timed = await readTime('pf1'), allDay = await readTime('pf3')
      if (timed === null || allDay === null) { instrumentFails.push({ cell, detail: `詳情等不到(Design review ${timed === null ? '沒開' : '開了'}、Team offsite ${allDay === null ? '沒開' : '開了'})` }); continue }
      const ok = timed.startsWith(want.timed) && timed.includes('10:30') && timed.includes('11:30') && want.allDay.every((d) => allDay.includes(d)) && !wrong.test(timed) && !wrong.test(allDay)
      check(cell, ok, `${withFormat ? '傳 eventDateFormat(平台的日期段寫法函式)' : '沒傳 eventDateFormat'}:有時段「${timed}」(規格以 ${want.timed} 開頭、含 10:30 與 11:30)、`
        + `全天「${allDay}」(規格含 ${want.allDay.join(' 與 ')});兩筆都不得出現${withFormat ? '月在前' : '年在前'}的寫法`)
    }
  },
  async todayFirst(mutate) {
    await context.clock.setFixedTime(new Date(2026, 6, 1, 10, 0, 0))
    const first = await open(STORY.inspector, { label: 'Inspector 今天 = 7/1', args: 'today:!undefined', mutate })
    if (!first) return
    const one = first.dayBoxes['2026-07-01']
    const filled = one && one.bg !== 'rgba(0, 0, 0, 0)' && one.bg !== 'transparent'
    check('R1', filled && one.text === '7月1日' && one.textInside && near(one.padL, SPEC.inset) && near(one.padR, SPEC.inset) && one.textLeftPad >= SPEC.inset - 0.5 && one.textRightPad >= SPEC.inset - 0.5,
      one ? `今天 = 1 號:「${one.text}」實心底 ${one.bg}、字距框左 ${one.textLeftPad.toFixed(2)} / 右 ${one.textRightPad.toFixed(2)}(規格 ≥ 8)` : '找不到 7/1')
  },
}

// ── 對照組 ──────────────────────────────────────────────────────────────────
// 「k 不隨格高變」:把 ResizeObserver 換成不做事的版本再重新掛載(Storybook forceRemount)—— 元件只在掛載當下量一次格高,
// 之後容器變矮 / 變高 k 都不跟(= 量格高沒接上觀察者,或 k 寫死)。以原始碼序列化傳進頁面,不得引用外部變數。
const REMOUNT_WITHOUT_RESIZE_OBSERVER = async () => {
  const frame = () => new Promise((r) => requestAnimationFrame(() => r()))
  window.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} }
  const before = document.querySelector('[role="grid"]')
  window.__STORYBOOK_ADDONS_CHANNEL__?.emit('forceRemount', { storyId: new URLSearchParams(location.search).get('id') })
  for (let i = 0; i < 300 && document.querySelector('[role="grid"]') === before; i++) await frame()
  for (let i = 0; i < 5; i++) await frame()
}
/** viewShell 的格名(五種檢視 × 擺法 × 密度);mode 不給 = 兩種擺法都要 */
/** midnight 的格名(週 / 日 × 擺法 × 密度);V13E 只有 day */
const MIDNIGHT_CELLS = (prefix, { views = ['week', 'day'], modes = ['framed', 'flush'] } = {}) =>
  views.flatMap((view) => modes.flatMap((mode) => ['md', 'lg'].map((density) => `${prefix}-${view}-${mode}-${density}`)))
const MORE_MASK_CELLS = (mode) => ['week', 'day'].flatMap((view) => ['md', 'lg'].map((d) => `V12B-more-${view}-${mode}-${d}`))
const VIEW_SHELL_CELLS = (prefix, mode = null) => ['month', 'week', 'day', 'year', 'agenda'].flatMap((view) =>
  (mode ? [mode] : ['framed', 'flush']).flatMap((m) => ['md', 'lg'].map((density) => `${prefix}-${view}-${m}-${density}`)))
// 每個突變:套在哪個區塊、預期哪幾格紅(其他格紅不算數,也不要求綠)
/**
 * 對照組 swallowPress 用(BL-233 依賴升版回歸):按下 sel 那一下不讓 React 收到 —— 視窗捕獲階段擋掉,改從 document 補發一份給 Radix 的點外判斷
 * = 拿掉 Calendar 的「按下就先關」(calendar-detail-state.ts pressDetailOpener / calendar-grid-helpers.ts closeOtherMoreList),其餘照常
 */
function swallowPress(sel) {
  addEventListener('pointerdown', (e) => {
    if (e.__resent || !(e.target instanceof Element) || !e.target.closest(sel)) return
    e.stopImmediatePropagation()
    const copy = new PointerEvent('pointerdown', e)
    copy.__resent = true
    document.dispatchEvent(copy)
  }, true)
}

// 讓一個元素接不到焦點:一律 `Object.defineProperty(el, 'focus', …)`,不寫 `el.focus = () => {}`。Storybook 把 `HTMLElement.prototype.focus` 換成一對讀寫
// (node_modules/storybook/dist/csf/index.js `enhanceContext`):寫進去的是整頁共用的一份,而且同一刻第二次讀會拿回真的 `focus` —— 產品還焦點時沒停住會再交一次,弄壞就被繞過去。
const MUTANTS = [
  { name: '星期列搬出格陣', block: 'layout', expect: ['H1'], dom: () => { const g = document.querySelector('[role="grid"]'); const row = g?.querySelector('[role="row"]'); if (g && row) g.parentElement.insertBefore(row, g) } },
  { name: '週列高改 auto', block: 'layout', expect: ['W1'], css: '[role="grid"] [data-radix-scroll-area-viewport] > div > div { grid-template-rows: none !important; }' },
  { name: '最後一週留底線', block: 'layout', expect: ['W2'], css: '[role="gridcell"] { border-bottom-width: 1px !important; }' },
  { name: '格子內距 6(p-1.5)', block: 'layout', expect: ['D1'], css: '[role="gridcell"] { padding: 6px !important; }' },
  { name: '工具列改回內距撐高', block: 'layout', expect: ['T1-md', 'T1-lg'], css: '[role="grid"] { } [data-calendar-toolbar] { height: auto !important; padding-block: 12px !important; }' },
  // 外殼(calendar.spec.md「外殼」2026-11-27):框只圍格子區、工具列在框外 → tight → 框;不加框 / 貼邊兩種擺法
  { name: '框連工具列一起圍(2026-11-27 前的長相)', block: 'layout', expect: ['T5-md', 'T5-lg'], css: '[role="grid"] { border-width: 0 !important; border-radius: 0 !important; } div:has(> [role="grid"]) { border: 1px solid var(--divider) !important; }' },
  { name: '工具列貼著框(工具列 → 格子區 0)', block: 'layout', expect: ['T6-md', 'T6-lg'], css: 'div:has(> [role="grid"]) { gap: 0 !important; }' },
  { name: '有框時工具列也帶左右內距(沒對齊框的兩緣)', block: 'layout', expect: ['T7-md', 'T7-lg'], css: 'div:has(> [role="grid"]) > [data-calendar-toolbar] { padding-inline: 16px !important; }' },
  { name: '貼邊時格子區照樣標 bounded', block: 'layout', expect: ['FL-T5-md', 'FL-T5-lg'], dom: () => document.querySelector('[role="grid"]')?.setAttribute('data-layout-region', 'bounded') },
  { name: '貼邊時工具列沒有左右內距(字貼著容器邊)', block: 'layout', expect: ['FL-F2-md', 'FL-F2-lg'], css: '[data-calendar-toolbar][data-flush] { padding-inline: 0 !important; }' },
  { name: '貼邊的行事曆頁上方改回 loose(頁面標頭 → 工具列)', block: 'layout', expect: ['FL-F3-md', 'FL-F3-lg'], css: 'div:has(> div > [data-calendar-toolbar][data-flush]) { padding-top: var(--layout-space-loose) !important; }' },
  { name: '貼邊時容器左右還留內距(格子區沒貼齊)', block: 'layout', expect: ['FL-F1-md', 'FL-F1-lg'], css: 'div:has(> div > [data-calendar-toolbar][data-flush]) { padding-inline: 16px !important; }' },
  { name: 'nav 沒有名稱', block: 'layout', expect: ['T3'], dom: () => document.querySelector('[data-calendar-toolbar] nav')?.removeAttribute('aria-label') },
  { name: '欄頭名稱改成短字', block: 'layout', expect: ['H2'], dom: () => document.querySelectorAll('[role="columnheader"]').forEach((h) => h.setAttribute('aria-label', h.textContent)) },
  { name: '事件列高 20', block: 'layout', expect: ['E1'], css: '[data-calendar-tile] { height: 20px !important; }' },
  { name: '事件列焦點框改回往內', block: 'layout', expect: ['E3'], css: '[data-calendar-tile]:focus-visible { outline-offset: -2px !important; }' },
  { name: '捲動區可聚焦(viewportTabIndex 沒傳 null)', block: 'axe', expect: ['A1'], dom: () => document.querySelector('[role="grid"] [data-radix-scroll-area-viewport]')?.setAttribute('tabindex', '0') },
  { name: '週列捲動區不能捲', block: 'scroll', expect: ['S2'], css: '[role="grid"] [data-radix-scroll-area-viewport] { overflow: hidden !important; }' },
  // 回到 2026-11-25 首版的 60(沒算格線):最小高的週裡內容少 1px → 列不被壓就吃掉下內距(S4),週高也不是 61(S1)
  { name: '格最小高沒算格線(60)', block: 'scroll', expect: ['S1', 'S4'], css: '[role="grid"] { --calendar-cell-min-h: 60px !important; }' },
  // 每格放幾列沒有跟著格高(2026-11-25 前寫死每格 3 筆、事件版面那一包前列被壓扁的情況):掛載時格子高,壓到最小高後 k 不變 → 列超出格子被裁
  //(首版那個「事件列外層可被壓(min-h-0)」對照組在 k 依格高之後量不到東西 —— 最小高的週 k = 1、一列剛好放得下,沒有東西可壓;改成這一個)
  { name: 'k 不隨格高變(ResizeObserver 沒接上)— 最小高', block: 'squeeze', expect: ['S5'], early: REMOUNT_WITHOUT_RESIZE_OBSERVER },
  { name: '日期鈕的 focus() 失效', block: 'keyboardStop', expect: ['K1'], dom: () => { Object.defineProperty(HTMLButtonElement.prototype, 'focus', { value() {}, configurable: true }) } },
  { name: 'en-GB 卻寫死週日起', block: 'inspector', expect: ['L1'], gbArgs: 'locale:en-GB;weekStartsOn:0' },
  { name: '標題層級不跟 titleAs', block: 'inspector', expect: ['Q1'], titleArgs: 'titleAs:h2' },
  // 讀屏名稱:每個突變模擬一種退步(改 DOM 屬性 = 元件改錯時讀屏拿到的東西)
  { name: '日期名稱改回舊念法(yyyy-MM-dd,N 個事件)', block: 'namesClickable', expect: ['N1'], dom: () => document.querySelectorAll('button[data-calendar-day]').forEach((b) => b.setAttribute('aria-label', `${b.getAttribute('data-calendar-day')},0 個事件`)) },
  { name: '今天沒有 aria-current', block: 'namesClickable', expect: ['N2-click'], dom: () => document.querySelectorAll('[aria-current]').forEach((el) => el.removeAttribute('aria-current')) },
  { name: 'aria-current 掛在每一天', block: 'namesClickable', expect: ['N2-click'], dom: () => document.querySelectorAll('button[data-calendar-day]').forEach((b) => b.setAttribute('aria-current', 'date')) },
  { name: '唯讀格的 aria-label 放回去', block: 'namesReadOnly', expect: ['N3-publish', 'N3-holiday'], dom: () => document.querySelectorAll('[role="gridcell"][data-calendar-day]').forEach((c) => c.setAttribute('aria-label', `${c.getAttribute('data-calendar-day')},0 個事件`)) },
  { name: '唯讀格看得見的日期數字沒有 aria-hidden', block: 'namesReadOnly', expect: ['N3-publish', 'N3-holiday'], dom: () => document.querySelectorAll('[role="gridcell"][data-calendar-day] [aria-hidden]').forEach((el) => el.removeAttribute('aria-hidden')) },
  { name: '唯讀格沒有 aria-current', block: 'namesReadOnly', expect: ['N2-readonly'], dom: () => document.querySelectorAll('[aria-current]').forEach((el) => el.removeAttribute('aria-current')) },
  // 長條只在 DOM 所在那一格念得到:拿掉橫跨過來的長條補給讀屏的標題(= 只靠 DOM 位置,第 2 天起的唯讀格念不到)
  { name: '唯讀格念不到橫跨過來的長條', block: 'namesReadOnly', expect: ['N3-bar'], dom: () => document.querySelectorAll('[data-calendar-carried]').forEach((el) => el.remove()) },
  // labels 沒接上 = 元件裡寫死預設中文:名稱回到預設字串
  { name: 'labels 覆寫沒生效(寫死預設中文)', block: 'namesEnglish', expect: ['N4'], dom: () => {
    const fmt = new Intl.DateTimeFormat('zh-TW', { dateStyle: 'full' })
    document.querySelector('[role="grid"]')?.setAttribute('aria-label', '月行事曆，2026年7月')
    document.querySelectorAll('button[data-calendar-day]').forEach((b) => { const [y, m, d] = b.getAttribute('data-calendar-day').split('-').map(Number); b.setAttribute('aria-label', `${fmt.format(new Date(y, m - 1, d))}，0 個事件`) })
  } },
  // 隱藏週末:跳過被藏日子的邏輯不見時,落點是沒畫出來的日子 → 焦點落空(模擬:方向鍵 / Home / End 一按焦點就離開格陣)
  { name: '跳過被藏日子的邏輯不見(焦點落空)', block: 'hideWeekends', expect: ['HW2'], dom: () => document.addEventListener('keydown', (e) => {
    if (['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key) && document.activeElement?.hasAttribute('data-calendar-day')) { e.preventDefault(); e.stopImmediatePropagation(); document.activeElement.blur() }
  }, true) },
  // 1 號被藏時停靠點仍落在 1 號(沒畫出來)→ 格陣 0 個 Tab 停靠點(模擬:換月後每一天都被設成 -1)
  { name: '1 號被藏時沒有停靠點', block: 'hideWeekends', expect: ['HW3'], after: () => document.querySelectorAll('[role="grid"] [data-calendar-day][tabindex="0"]').forEach((el) => el.setAttribute('tabindex', '-1')) },
  { name: '週末寫死週六日(en-IL 照 en-US 藏)', block: 'hideWeekends', expect: ['HW4'], ilArgs: 'locale:en-US;hideWeekends:!true' },
  // 週數欄
  { name: '星期列的週數欄沒讀同一個欄寬(寫死 2rem)', block: 'weekNumbers', expect: ['WN1'], dom: () => {
    const head = document.querySelector('[role="grid"] [role="row"]')
    if (head) head.style.gridTemplateColumns = head.style.gridTemplateColumns.replace('var(--calendar-week-number-w)', '2rem')
  } },
  // 週數欄寬改回 2026-11-26 前的 calc(2 × 空隙 + 2ch)(ch 在兩個格陣容器的 text-body 上解析,與當時相同):欄比「4 + 日期框 + 4 + 格線」窄
  { name: '週數欄寬改回 2ch 公式', block: 'weekNumbers', expect: ['WN5-lg-zh-TW', 'WN5-md-zh-TW', 'WN5-md-en-US', 'WN5-lg-en-US'],
    css: '[role="grid"] { --calendar-week-number-w: calc(2 * var(--calendar-gap) + 2ch) !important; }' },
  // 週數不放框、直接靠格子內距(框縮成字寬 = 2026-11-26 前的結構):週數框比日期框窄、字離格線比日期近
  { name: '週數不放框(直接內距)', block: 'weekNumbers', expect: ['WN5-lg-zh-TW', 'WN5-md-zh-TW', 'WN5-md-en-US', 'WN5-lg-en-US'],
    // 框填滿欄寬(三位以上才放得下),所以寬與下限都要拿掉,框才會縮成字寬
    css: '[role="rowheader"] > * { width: auto !important; min-width: 0 !important; }' },
  { name: '週數格可聚焦(進了 Tab 序列)', block: 'weekNumbers', expect: ['WN2'], dom: () => document.querySelectorAll('[role="rowheader"]').forEach((r) => r.setAttribute('tabindex', '0')) },
  // WN6(開了週檢視,週數是按鈕;BL-004):2026-12-04 前的鍵盤 = ← 從一週第一天走到前一天,到不了週數 → 鍵盤路線與 Enter 那一格都紅
  { name: '← 到不了週數鈕(一週第一天按 ← 被吞)', block: 'weekNumbers', expect: ['WN6-kb', 'WN6-enter'], dom: () => document.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft' && document.activeElement?.hasAttribute('data-calendar-day')) { e.preventDefault(); e.stopImmediatePropagation() }
  }, true) },
  { name: '週數鈕全部進 Tab 序列(roving 分裂)', block: 'weekNumbers', expect: ['WN6-btn', 'WN6-kb'], dom: () => document.querySelectorAll('[role="rowheader"] button').forEach((b) => b.setAttribute('tabindex', '0')) },
  { name: '週數格只認週數鈕(整格不是目標)', block: 'weekNumbers', expect: ['WN6-cell'], css: '[role="rowheader"] { pointer-events: none !important; } [role="rowheader"] button { pointer-events: auto !important; }' },
  { name: '點週數 / 按 Enter 沒切週檢視', block: 'weekNumbers', expect: ['WN6-enter', 'WN6-cell'], dom: () => document.addEventListener('click', (e) => {
    if (e.target instanceof Element && e.target.closest('[role="rowheader"]')) e.stopPropagation()
  }, true) },
  { name: '週數字加粗、主色', block: 'weekNumbers', expect: ['WN3'], css: '[role="rowheader"] { font-weight: 500 !important; color: var(--color-foreground, #000) !important; }' },
  // firstWeekContainsDate 寫死 1:en-GB 年底那一列(含 1/1)變成第 1 週(模擬元件算錯時畫出來的數字)
  { name: '週數第一週天數寫死 1(en-GB 年底那列變第 1 週)', block: 'weekNumbers', expect: ['WN4-en-GB'], after: () => {
    const row = document.querySelector('[role="grid"] [data-calendar-day="2027-01-01"]')?.closest('[role="gridcell"]')?.parentElement
    const rh = row?.querySelector(':scope > [role="rowheader"] span')
    if (rh) rh.textContent = '1'
  } },
  // 產品自己數的週數:欄寬沒跟著位數長(固定一個日期框寬)/ 週數沒接產品給的算法(照語系算的 27–31)
  { name: '三位以上的週數,欄寬照舊 33', block: 'weekNumberCustom', expect: ['WC-md-98', 'WC-md-312', 'WC-md-1024', 'WC-lg-1024', 'WC-font20-1024'], dom: () => document.querySelectorAll('[role="grid"], [role="grid"] *').forEach((el) => {
    if (el.style.gridTemplateColumns.includes('ch')) el.style.gridTemplateColumns = el.style.gridTemplateColumns.replace(/^.*?(?= repeat)/u, 'var(--calendar-week-number-w)')
  }) },
  { name: '週數沒接產品給的算法(照語系算)', block: 'weekNumberCustom', expect: ['WC-md-5', 'WC-md-98', 'WC-md-312', 'WC-md-1024', 'WC-lg-1024', 'WC-font20-1024', 'WC-button-1024', 'WC-inspector'], dom: () => document.querySelectorAll('[role="rowheader"]').forEach((rh, i) => {
    const box = rh.firstElementChild
    box.textContent = String(27 + i)
    if (rh.hasAttribute('aria-label')) rh.setAttribute('aria-label', `第 ${27 + i} 週`)
    if (box.hasAttribute('aria-label')) box.setAttribute('aria-label', `第 ${27 + i} 週，切到週檢視`)
  }) },
  { name: '四位數的週數,讀屏名稱多了千分位逗號', block: 'weekNumberCustom', expect: ['WC-md-1024', 'WC-lg-1024', 'WC-font20-1024', 'WC-button-1024'], dom: () => document.querySelectorAll('[role="rowheader"][aria-label], [role="rowheader"] [aria-label]').forEach((el) => {
    el.setAttribute('aria-label', el.getAttribute('aria-label').replace(/(\d)(\d{3})(?!\d)/u, '$1,$2'))
  }) },
  // 載入中
  { name: '格陣沒帶 aria-busy', block: 'loading', expect: ['LD1'], dom: () => document.querySelector('[role="grid"]')?.removeAttribute('aria-busy') },
  { name: '骨架拿掉 aria-hidden', block: 'loading', expect: ['LD2'], dom: () => document.querySelectorAll('[role="gridcell"] [aria-hidden="true"]').forEach((el) => { if (!el.hasAttribute('data-calendar-day')) el.removeAttribute('aria-hidden') }) },
  { name: '載入中日期名稱照念筆數', block: 'loading', expect: ['LD3'], dom: () => document.querySelectorAll('button[data-calendar-day]').forEach((b) => b.setAttribute('aria-label', `${b.getAttribute('aria-label')}，0 個事件`)) },
  { name: '載入中格子點不到(停用操作)', block: 'loading', expect: ['LD4'], css: '[role="gridcell"] { pointer-events: none !important; }' },
  // 窄寬度
  { name: '1 號的日期照舊折行(寬度夠不夠都寫月份,月格與週檢視)', block: 'firstDay', expect: ['NW4-月', 'NW4-週'], css: '[data-calendar-day], [role="columnheader"] > * { white-space: normal !important; }', dom: () => {
    const wrap = () => document.querySelectorAll('[data-calendar-day$="-01"], [role="columnheader"] > :last-child').forEach((d) => { if (d.textContent === '1') { d.textContent = '7月1日'; d.style.paddingInline = '8px' } })
    new MutationObserver(wrap).observe(document.querySelector('#storybook-root'), { subtree: true, childList: true, characterData: true }); wrap()
  } },
  { name: '1 號寫月份但不折行(頂出格子)', block: 'firstDay', expect: ['NW4-月', 'NW4-週'], dom: () => {
    const wide = () => document.querySelectorAll('[data-calendar-day$="-01"], [role="columnheader"] > :last-child').forEach((d) => { if (d.textContent === '1') { d.textContent = '7月1日'; d.style.paddingInline = '8px' } })
    new MutationObserver(wide).observe(document.querySelector('#storybook-root'), { subtree: true, childList: true, characterData: true }); wide()
  } },
  { name: '星期只看欄寬 60、不看放不放得下(字級調大時日期框超出那一欄,修前)', block: 'firstDay', expect: ['NW5'], dom: () => {
    const full = { S: 'Wed', M: 'Mon', T: 'Tue', W: 'Wed', F: 'Fri' }
    const long = () => { for (const h of document.querySelectorAll('[role="columnheader"]')) { const s = h.firstElementChild; if (h.getBoundingClientRect().width > 60.5 && full[s?.textContent]) s.textContent = full[s.textContent] } }
    new MutationObserver(long).observe(document.querySelector('#storybook-root'), { subtree: true, childList: true, characterData: true }); new ResizeObserver(long).observe(document.querySelector('[role="grid"]'))
  } },
  { name: '窄寬沒接上(星期字不縮、1 號照寫月份)', block: 'narrow', expect: ['NW1', 'NW2'], dom: () => {
    const g = document.querySelector('[role="grid"]')
    const undo = () => {
      g.querySelectorAll('[role="columnheader"] span').forEach((s) => { if ([...s.textContent].length === 1) s.textContent = `週${s.textContent}` })
      g.querySelectorAll('[data-calendar-day$="-01"]').forEach((d) => { if (d.textContent === '1') d.textContent = `${Number(d.getAttribute('data-calendar-day').slice(5, 7))}月1日` })
    }
    new MutationObserver(undo).observe(g, { subtree: true, childList: true, characterData: true }); undo()
  } },
  // 門檻改看內容寬 = 量到的寬跟著畫出來的內容變:寬版的字讓格陣窄 28、窄版的字讓它回來 → 門檻附近每幀來回跳(模擬「內容回授到量測」)
  { name: '門檻改看內容寬(內容回授到量測 → 來回跳)', block: 'narrow', expect: ['NW2'], dom: () => {
    const g = document.querySelector('[role="grid"]')
    const apply = () => { const head = g.querySelector('[role="columnheader"] span')?.textContent ?? ''; g.style.marginRight = [...head].length === 1 ? '0px' : '28px' }
    new MutationObserver(apply).observe(g, { subtree: true, childList: true, characterData: true }); apply()
  } },
  // 量欄寬改回量畫面寬(getBoundingClientRect,2026-11-25 首版):日期格的 width 讀到的是祖先縮放後的寬。沒有縮放時兩者相同(NW1 / NW2 照綠),
  // 掛載當下有縮放就讀成窄、拿掉縮放後觀察者不再回報 → 卡在窄版
  { name: '量欄寬改量畫面寬(祖先縮放時讀到縮小後的寬)', block: 'narrow', expect: ['NW3'], dom: () => {
    const real = window.getComputedStyle
    const visualWidth = (el) => `${el.getBoundingClientRect().width}px`
    window.getComputedStyle = function visualWidthComputedStyle(el, pseudo) {
      const style = real.call(window, el, pseudo)
      if (!(el instanceof Element) || el.getAttribute('role') !== 'gridcell') return style
      return new Proxy(style, { get(target, key) {
        if (key === 'width') return visualWidth(el)
        if (key === 'getPropertyValue') return (name) => (name === 'width' ? visualWidth(el) : target.getPropertyValue(name))
        const value = Reflect.get(target, key)
        return typeof value === 'function' ? value.bind(target) : value
      } })
    }
  } },
  // 跨日長條(B1 / B4 / B6)
  { name: '長條改回逐日方塊(每涵蓋一天各一塊)', block: 'bars', expect: ['B1'], dom: () => {
    const g = document.querySelector('[role="grid"]')
    const bar = [...g.querySelectorAll('[data-calendar-covers]')].find((el) => el.textContent.trim() === 'Alex 休假')
    if (!bar) return
    for (const iso of bar.getAttribute('data-calendar-covers').split(' ')) {
      const area = g.querySelector(`[data-calendar-day="${iso}"]`)?.closest('[role="gridcell"]')?.children[1]
      const copy = bar.cloneNode(true)
      copy.style.width = ''
      copy.setAttribute('data-calendar-covers', iso)
      area?.append(copy)
    }
    bar.remove()
  } },
  // 沒阻止冒泡 = 點擊冒到長條 DOM 所在的那一格(長條在第一格 → 在 7/20 新增;唯讀的公司假日 → 在 7/3 新增)
  { name: '事件列 / 長條沒阻止冒泡(點擊冒到它所在的格子)', block: 'bars', expect: ['B4-bar', 'B4-readonly'], dom: () => document.addEventListener('click', (e) => {
    const piece = e.target instanceof Element ? e.target.closest('[data-calendar-covers]') : null
    if (piece) piece.closest('[role="gridcell"]')?.click()
  }, true) },
  // 格子是定位元素:後面的格子(DOM 在長條之後)蓋在長條上,點第 3 天那段落到第 3 格
  { name: '格子是定位元素(後面的格子蓋住長條)', block: 'bars', expect: ['B4-bar'], css: '[role="gridcell"] { position: relative !important; }' },
  // 格內 widget 只查格子自己(長條只認它所在的第一天)
  { name: 'F2 只查格子自己的子孫(從長條的第 2 天進不了格)', block: 'bars', expect: ['B6'], dom: () => document.querySelectorAll('[data-calendar-covers]').forEach((el) => el.setAttribute('data-calendar-covers', el.getAttribute('data-calendar-covers').split(' ')[0])) },
  // 格子的滑過與格內鍵盤(HV / KE / E4;2026-11-25 格內互動那一包)
  // 格子的滑過底色回來(2026-11-26 前的樣子:整格 --neutral-hover;2026-11-25 前是純 CSS :hover)—— 指在空白、長條、唯讀列上格子都會變
  { name: '格子的滑過底色回來(整格 --neutral-hover)', block: 'interaction', expect: ['HV1'],
    css: '[role="gridcell"]:hover { background-color: var(--neutral-hover) !important; }' },
  // 只在指標底下那一格(2026-11-25〜26 的屬性代理那一版的畫面,不經元件 —— 由注入的指標追蹤標 data-cell-lit):指在長條第 3 天那段亮第 3 天
  { name: '格子的滑過底色回來(只亮指標底下那一格)', block: 'interaction', expect: ['HV1'], css: '[role="gridcell"][data-cell-lit] { background-color: var(--neutral-hover) !important; }',
    dom: () => document.addEventListener('pointermove', (e) => {
      document.querySelectorAll('[data-cell-lit]').forEach((c) => c.removeAttribute('data-cell-lit'))
      document.elementsFromPoint(e.clientX, e.clientY).find((el) => el.getAttribute('role') === 'gridcell')?.setAttribute('data-cell-lit', '')
    }, true) },
  // 格子空白處不是手形(拿掉格子的 cursor-pointer,日期鈕照舊是手形:base.css 的 button)
  { name: '格子空白處游標改回箭頭', block: 'interaction', expect: ['HV2'], css: '[role="gridcell"] { cursor: default !important; }' },
  // 點擊沒落在指標底下那天:點格子空白處的點擊被交給前一格(同 B4 的冒泡突變寫法;模擬「長條 DOM 在第一格 → 冒泡到第一格」這一類錯日)
  { name: '格子空白處的點擊交給前一天', block: 'interaction', expect: ['HV3'], dom: () => document.addEventListener('click', (e) => {
    const cell = e.target instanceof Element && e.target.getAttribute('role') === 'gridcell' ? e.target : null
    const prev = cell?.previousElementSibling
    if (!cell || prev?.getAttribute('role') !== 'gridcell' || window.__calendarRedirected) return
    e.stopPropagation()
    window.__calendarRedirected = true
    prev.click()
    window.__calendarRedirected = false
  }, true) },
  // 出格回長條 DOM 所在那一天(2026-11-25 前的 dayStopOf(焦點所在那一格)):Esc / F2 在元件之前被接走,焦點送回 DOM 所在那一格的停靠點
  { name: 'Esc / F2 出格回長條 DOM 所在那一天(不記進格那一天)', block: 'interaction', expect: ['KE1', 'KE2', 'KE3'], dom: () => document.addEventListener('keydown', (e) => {
    const a = document.activeElement
    if ((e.key !== 'Escape' && e.key !== 'F2') || !a?.hasAttribute('data-calendar-tile')) return
    const cell = a.closest('[role="gridcell"]')
    const stop = cell?.matches('[data-calendar-day]') ? cell : cell?.querySelector('[data-calendar-day]')
    if (!stop) return
    e.preventDefault(); e.stopImmediatePropagation(); stop.focus()
  }, true) },
  // 滑鼠按在長條上時不記是哪一天:按下事件到不了元件(在 window 捕獲就停),焦點照樣落在長條上(按下的預設動作不受影響)
  { name: '滑鼠按在長條上不記哪一天', block: 'interaction', expect: ['KE3'], dom: () => window.addEventListener('pointerdown', (e) => {
    if (e.target instanceof Element && e.target.closest('[data-calendar-tile]')) e.stopPropagation()
  }, true) },
  { name: '長條的焦點框改往內', block: 'interaction', expect: ['E4'], css: '[data-calendar-covers][data-calendar-tile]:focus-visible { outline-offset: -2px !important; }' },
  // 手形掛在整個格陣上(而不是每一格):捲軸繼承手形 —— 指在捲軸上看起來能點,按下去卻是捲動
  { name: '手形掛在整個格陣上(捲軸也變手形)', block: 'scrollbar', expect: ['HV4'], css: '[role="grid"] { cursor: pointer !important; }' },
  // 斷開端(B2)
  { name: '斷開那一端也圓角(一律 rounded)', block: 'segments', expect: ['B2-week', 'B2-hidden', 'B2-weekend'], css: '[data-calendar-covers] { border-radius: 4px !important; }' },
  // 被藏的週末不切段:週五、週一兩段連成一條(模擬版面沒在被藏的日子切開時畫出來的樣子)
  { name: '被藏的日子不切段(週五、週一連成一條)', block: 'segments', expect: ['B2-hidden'], dom: () => {
    const two = [...document.querySelectorAll('[role="grid"] [data-calendar-covers]')].filter((el) => el.textContent.trim() === '機房搬遷')
    if (two.length !== 2) return
    const [a, b] = two.sort((x, y) => x.getBoundingClientRect().left - y.getBoundingClientRect().left)
    a.style.width = `${b.getBoundingClientRect().right - a.getBoundingClientRect().left}px`
    b.remove()
  } },
  // 每格放幾列(B3)
  { name: 'k 不隨格高變(ResizeObserver 沒接上)— 掃格高', block: 'rowsFit', expect: ['B3-k', 'B3-fit'], early: REMOUNT_WITHOUT_RESIZE_OBSERVER },
  // k 與格子的幾何對不上:日期框到事件區多 / 少一列的空間(= 算式多扣 / 少扣一段)
  { name: 'k 少算一列(「+N」下面還放得下一列)', block: 'rowsFit', expect: ['B3-fit'], css: '[role="gridcell"] > :first-child { margin-bottom: -28px !important; }' },
  { name: 'k 多算一列(列超出格子被裁)', block: 'rowsFit', expect: ['B3-fit'], css: '[role="gridcell"] > :first-child { margin-bottom: 28px !important; }' },
  // 瀏覽器字級 20(RF)。日期那一列是量列高的地方:把它壓回 24、差的 6 補在下面 = 畫面不變、列數照固定的 24 算(2026-12-27 前)
  { name: '列數照固定的 24 算(字級調大時多算)', block: 'rootFont', expect: ['RF1', 'RF2'], css: '[role="gridcell"] > :first-child { height: 24px !important; margin-bottom: 6px !important; }' },
  { name: '格最小高固定 61(字級調大時放不下一列)', block: 'rootFont', expect: ['RF3'], css: '[role="grid"] { --calendar-cell-min-h: 61px !important; }' },
  // 深色主題長條底(B7):拿掉不透明的格子底 → 深色的半透明淡底透出格線(淺色的淡底不透明,照綠)
  { name: '長條沒墊不透明的格子底', block: 'underlay', expect: ['B7-dark'], css: '[data-calendar-covers] { background: none !important; }' },
  // 自訂方塊內容過大(CT):外層不裁(= 2026-11-25 規格核對前的樣子)→ 內容畫到下一列與隔壁格、接走那裡的點擊
  { name: '一段事件的外層不裁內容(自訂內容畫到下一列與隔壁格)', block: 'customTile', expect: ['CT1', 'CT2'], css: '[data-calendar-covers] { overflow: visible !important; }' },
  // 裁切連焦點框一起裁掉(clip-path 會裁到元素自己的 outline;overflow 不會)
  { name: '外層的裁切連焦點框一起裁掉', block: 'customTile', expect: ['CT3'], css: '[data-calendar-covers] { clip-path: inset(0) !important; }' },
  // 自訂方塊的名稱(CN):改回只有標題與時間(2026-12-29 前)→ 方塊上的優先度、編號念不到
  { name: '自訂方塊的名稱只有標題與時間', block: 'customTileName', expect: ['CN1', 'CN3'], dom: () => { for (const el of document.querySelectorAll('[data-calendar-event-id][aria-label]')) el.setAttribute('aria-label', el.getAttribute('aria-label').replace(/^(P\d OPS-\d+|急件|已結案) /u, '')) } },
  { name: '自訂方塊只有圖時名稱沒有標題', block: 'customTileName', expect: ['CN2'], dom: () => { for (const el of document.querySelectorAll('[data-calendar-event-id="icon"]')) el.setAttribute('aria-label', el.getAttribute('aria-label').replace('說明中心校對', '')) } },
  { name: '比標題寫過了沒時,大小寫與空白也算', block: 'customTileName', expect: ['CN4', 'CN5'], source: (src) => replaceOnce(src, /text\.replace\(\/\\s\+\/gu, ''\)\.toLowerCase\(\)/, 'text') },
  { name: '方塊上的字改用 innerText 讀', block: 'customTileName', expect: ['CN4', 'CN5'], source: (src) => replaceOnce(src, /setText\(visibleText\(el\)\)/, "setText(el.innerText.replace(/\\s+/gu, ' ').trim())") },
  { name: '藏著的行事曆打開時不重讀', block: 'customTileName', expect: ['CN5'], source: (src) => replaceOnce(src, /observeShared\(el, read\)/, '(() => {})') },
  // 事件的兩種長相(AP / MX / NE / RO / TF / NT / CR;2026-11-25 事件長相那一包)
  { name: '全天長條帶回左側 3px 色條(2026-11-25 前的長相)', block: 'looks', expect: ['AP1'], css: '[data-calendar-covers] > :first-child:not(:has([data-calendar-accent])) { border-left: 3px solid var(--color-yellow-6) !important; }' },
  { name: '有時段列有底(改回淡底)', block: 'looks', expect: ['AP2'], css: '[data-calendar-covers] > :first-child:has([data-calendar-accent]) { background-color: var(--color-blue-1) !important; }' },
  { name: '色條撐滿列高、直角(BAR 的 C 版)', block: 'looks', expect: ['AP2'], css: '[data-calendar-accent] { height: var(--tag-height-md) !important; border-radius: 0 !important; }' },
  { name: '色條後面不留間隔(字左緣差 4)', block: 'looks', expect: ['AP3'], css: '[data-calendar-covers] > :first-child:has([data-calendar-accent]) { gap: 0 !important; }' },
  { name: '時間字改主色(TIMECOLOR 反了)', block: 'looks', expect: ['AP4'], css: '[data-calendar-time] { color: var(--foreground) !important; }' },
  // 時間格式寫死 en-US(不跟 locale):畫面上的時間變成「10:00 AM」這種(模擬元件寫死 'en-US' 時畫出來的字)
  { name: '時間格式寫死 en-US(不跟 locale)', block: 'looks', expect: ['AP5'], dom: () => document.querySelectorAll('[data-calendar-time]').forEach((t) => { t.textContent = t.textContent.replace(/^上午(.*)$/u, '$1 AM').replace(/^下午(.*)$/u, '$1 PM') }) },
  { name: '事件名稱改回「事件:{標題}」', block: 'looks', expect: ['AP6'], dom: () => document.querySelectorAll('[data-calendar-tile]').forEach((el) => { const t = el.querySelector('[data-calendar-time]'); el.setAttribute('aria-label', `事件:${(t ? el.textContent.replace(t.textContent, '') : el.textContent).trim()}`) }) },
  { name: '有時段列滑過借了別的配對(--secondary-hover)', block: 'looks', expect: ['AP7'], css: '[data-calendar-covers] > :first-child:has([data-calendar-accent]):hover { background-color: var(--secondary-hover) !important; }' },
  // neutral 回落成 blue(元件沒處理 'neutral' 時的畫面:長條 / 色條都畫成 blue)
  { name: '來源色條不畫', block: 'sourceStrip', expect: ['SS1-light', 'SS1-dark', 'SS2-light', 'SS2-dark', 'SS3-light', 'SS3-dark', 'SS8-light', 'SS8-dark', 'SS9-light', 'SS9-dark'], css: '[data-calendar-source-bar] { visibility: hidden !important; }' },
  { name: '有底色長相的來源色條改用類別色', block: 'sourceStrip', expect: ['SS1-light', 'SS1-dark', 'SS2-light', 'SS2-dark'], dom: () => {
    for (const el of document.querySelectorAll('[role="grid"] [data-calendar-covers]')) {
      if (!/v2\.0 上線|上線前程式碼凍結/u.test(el.textContent)) continue
      const bar = el.querySelector('[data-calendar-source-bar]'); if (bar) bar.style.backgroundColor = 'var(--color-red-6)'
    }
  } },
  // BAR-2PX(2026-12-02)以前的兩種樣子:有底色的寬 4 貼邊撐滿、有時段的寬 4 字高置中
  { name: '色條改回寬 4、貼邊撐滿(CLICKUP-BAR 形狀列)', block: 'sourceStrip', expect: ['SS1-light', 'SS1-dark', 'SS2-light', 'SS2-dark', 'SS3-light', 'SS3-dark', 'SS6-light', 'SS6-dark'], css: '[data-calendar-source-bar], [data-calendar-accent] { width: 4px !important; margin: 0 !important; }' },
  { name: '有時段的色條改回字高置中(BAR(定))', block: 'sourceStrip', expect: ['SS6-light', 'SS6-dark'], css: '[data-calendar-accent] { align-self: center !important; height: var(--font-body-size) !important; }' },
  { name: '來源色條縮成字高(高度被改)', block: 'sourceStrip', expect: ['SS1-light', 'SS1-dark', 'SS2-light', 'SS2-dark', 'SS3-light', 'SS3-dark'], css: '[data-calendar-source-bar] { align-self: center !important; height: var(--font-body-size) !important; }' },
  { name: '來源色條直角(沒有四角圓)', block: 'sourceStrip', expect: ['SS1-light', 'SS1-dark', 'SS2-light', 'SS2-dark', 'SS3-light', 'SS3-dark'], css: '[data-calendar-source-bar] { border-radius: 0 !important; }' },
  // BL-188 (2):計算圓角 > 0、畫出來卻是直角 —— 只看計算值的舊判法照樣綠(訊息印得到計算圓角 0.01),角落畫素(cornersOf)抓得到;左右對稱 SS8 / SS9 不紅
  { name: '來源色條圓角近乎 0(算出來 > 0、畫出來是直角)', block: 'sourceStrip', expect: ['SS1-light', 'SS1-dark', 'SS2-light', 'SS2-dark', 'SS3-light', 'SS3-dark'], css: '[data-calendar-source-bar] { border-radius: 0.01px !important; }' },
  { name: '只在不同色時畫(SOURCE-STRIP 的同色不露)', block: 'sourceStrip', expect: ['SS3-light', 'SS3-dark'], dom: () => {
    for (const el of document.querySelectorAll('[role="grid"] [data-calendar-covers]')) if (/下半年規劃日|結帳頁改版設計稿/u.test(el.textContent)) { const bar = el.querySelector('[data-calendar-source-bar]'); if (bar) bar.style.display = 'none' }
  } },
  { name: '色條後面多留間隔、把字往右推', block: 'sourceStrip', expect: ['SS4-light', 'SS4-dark'], css: '[data-calendar-source-bar] { margin-inline-end: var(--calendar-gap) !important; }' },
  { name: '畫顏色那一層變成定位元素(色條跟著蓋住焦點框)', block: 'sourceStrip', expect: ['SS5'], css: '[data-calendar-list-row] > :first-child:has(> [data-calendar-source-bar]) { position: relative !important; }' },
  { name: '有時段的色條用類別色(CLICKUP-BAR 以前)', block: 'sourceStrip', expect: ['SS6-light', 'SS6-dark'], dom: () => {
    for (const el of document.querySelectorAll('[role="grid"] [data-calendar-covers]')) if (el.textContent.includes('上線演練')) { const a = el.querySelector('[data-calendar-accent]'); if (a) a.style.backgroundColor = 'var(--color-red-6)' }
  } },
  // 色條不內縮、貼方塊邊(那一層裁切)→ 外側兩角被方塊 4px 圓角裁成不對稱(user 2026-12-02「圖一這裡的圓角沒有對稱欸」那時的樣子)
  { name: '時間格方塊的色條不內縮、被方塊圓角裁到(四角不對稱)', block: 'sourceStrip', expect: ['SS9-light', 'SS9-dark'], css: '[data-calendar-block] > [data-calendar-source-bar] { margin: 0 !important; }' },
  // 選擇器只命中月格長條畫顏色的那一層(:not([data-calendar-block]));2026-12-12 前寫 `[role="grid"] [data-calendar-source-bar]`,
  // 連週時間格的方塊色條一起改、SS9 跟著紅(BL-188 (3),規格核對非必修)—— 那是 SS9 自己的突變(上一列)要證的事。
  // SS1–SS4 照樣跟著紅:色條不內縮本身就改了它們量的幾何(2026-12-12 實跑:新選擇器紅 SS1–SS4 / SS8、舊選擇器另加 SS9)
  { name: '月格長條的色條不內縮、那一層裁切(四角不對稱)', block: 'sourceStrip', expect: ['SS8-light', 'SS8-dark'], css: '[role="grid"] [data-calendar-covers] > :first-child:not([data-calendar-block]):has(> [data-calendar-source-bar]) { overflow: hidden !important; } [role="grid"] [data-calendar-covers] > :first-child:not([data-calendar-block]) > [data-calendar-source-bar] { margin: 0 !important; }' },  { name: '沒有來源也畫色條', block: 'sourceStrip', expect: ['SS7'], dom: () => {
    const el = [...document.querySelectorAll('[role="grid"] [data-calendar-covers]')].find((x) => !x.querySelector('[data-calendar-accent]'))
    // 只動沒有來源的那一頁(多個來源那一則已有色條,不在這個對照組的範圍)
    if (!el || document.querySelector('[data-calendar-source-bar]')) return
    const inner = el.firstElementChild
    const bar = document.createElement('span'); bar.setAttribute('data-calendar-source-bar', 'indigo')
    bar.style.cssText = 'flex-shrink:0;align-self:stretch;width:var(--calendar-accent-w);margin:var(--calendar-accent-inset) 0 var(--calendar-accent-inset) var(--calendar-accent-inset);border-radius:2px;background:var(--color-indigo-6)'
    inner.prepend(bar)
  } },
  { name: 'neutral 回落成 blue', block: 'matrix', expect: ['NE1', 'NE2', 'NE3'], dom: () => document.querySelectorAll('[data-calendar-covers]').forEach((el) => {
    const t = el.querySelector('[data-calendar-time]')
    const title = (t ? el.textContent.replace(t.textContent, '') : el.textContent).trim()
    if (title !== 'neutral' && title !== '公司創立紀念日') return
    const accent = el.querySelector('[data-calendar-accent]')
    if (accent) accent.style.backgroundColor = 'var(--color-blue-6)'
    else { el.firstElementChild.style.backgroundColor = 'var(--color-blue-1)'; el.firstElementChild.style.color = 'var(--color-blue-7)' }
  }) },
  { name: '12 色相的色條色錯位(CAT_ACCENT 接到 step-7)', block: 'matrix', expect: ['MX'], css: '[data-calendar-accent] { background-color: var(--color-red-7) !important; }' },
  // 唯讀的事件(RO;2026-12-24 改成點得開、只能看)。詳情是打開時才掛上的:在詳情上動手腳的三個突變用 MutationObserver 等它出現
  { name: '唯讀的事件看起來點不開(滑過不亮、游標是箭頭)', block: 'readOnlyOpen', expect: ['RO1'], css: '[data-calendar-covers] { cursor: default !important; } [data-calendar-covers] > :first-child:hover { background-color: transparent !important; }' },
  { name: '唯讀的事件點不開(滑鼠與鍵盤都沒有反應)', block: 'readOnlyOpen', expect: ['RO2'], dom: () => {
    const stop = (e) => { if (e.target instanceof Element && e.target.closest('[data-calendar-event-id]') && (e.type === 'click' || e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.stopImmediatePropagation() } }
    window.addEventListener('click', stop, true); window.addEventListener('keydown', stop, true)
  } },
  { name: '唯讀的詳情關掉後焦點不回那一筆', block: 'readOnlyOpen', expect: ['RO2'], dom: () => {
    new MutationObserver(() => { if (document.querySelector('[data-calendar-event-detail]')) document.querySelectorAll('[data-calendar-event-id]').forEach((el) => Object.defineProperty(el, 'focus', { value() {}, configurable: true })) }).observe(document.body, { childList: true, subtree: true })
  } },
  { name: '唯讀的詳情有一欄還能改', block: 'readOnlyOpen', expect: ['RO3'], dom: () => {
    new MutationObserver(() => { const f = document.querySelector('[data-calendar-event-detail] [data-calendar-detail-field="start"]'); if (f && !f.querySelector('[data-mut]')) { const b = document.createElement('button'); b.setAttribute('data-mut', ''); b.setAttribute('aria-label', '編輯 開始'); f.append(b) } }).observe(document.body, { childList: true, subtree: true })
  } },
  { name: '唯讀的詳情標題列還有「刪除」', block: 'readOnlyOpen', expect: ['RO4'], dom: () => {
    new MutationObserver(() => { const h = document.querySelector('[data-calendar-event-detail] [data-slot="surface-header"]'); if (h && !h.querySelector('[data-mut]')) { const b = document.createElement('button'); b.setAttribute('data-mut', ''); b.textContent = '刪除'; h.append(b) } }).observe(document.body, { childList: true, subtree: true })
  } },
  { name: 'eventTimeFormat 沒接上(照 en-US 預設 10:00 AM)', block: 'timeFormat', expect: ['TF1'], dom: () => document.querySelectorAll('[data-calendar-time]').forEach((t) => { t.textContent = '10:00 AM' }) },
  // 窄寬沒拿掉時間:有色條的列照樣畫時間(模擬窄寬旗標沒接到事件長相)
  { name: '窄寬沒拿掉時間', block: 'narrowTime', expect: ['NT1'], dom: () => document.querySelectorAll('[data-calendar-accent]').forEach((a) => {
    const text = a.nextElementSibling
    if (text && !text.querySelector('[data-calendar-time]')) { const s = document.createElement('span'); s.setAttribute('data-calendar-time', ''); s.textContent = '下午2:00'; text.prepend(s) }
  }) },
  // 門檻退回 60(= 2026-12-24 之前:欄寬 61 起就寫時間,標題被擠掉):寬於 60 的時候把單日事件的時間補回去
  { name: '只留標題的門檻退回 60', block: 'narrowTime', expect: ['NT2'], dom: () => {
    const fix = () => {
      const wide = document.querySelector('[role="grid"] [role="gridcell"]').getBoundingClientRect().width > 60
      document.querySelectorAll('[role="grid"] [data-calendar-covers]').forEach((el) => {
        const text = el.querySelector('[data-calendar-accent]')?.nextElementSibling
        if (!text || text.querySelector('[data-calendar-time]:not([data-mut])')) return
        const mine = text.querySelector('[data-mut]')
        if (wide && !mine) { const s = document.createElement('span'); s.setAttribute('data-calendar-time', ''); s.setAttribute('data-mut', ''); s.style.marginInlineEnd = '4px'; s.textContent = '下午2:00'; text.prepend(s) }
        if (!wide && mine) mine.remove()
      })
    }
    new ResizeObserver(fix).observe(document.querySelector('[role="grid"]')); fix()
  } },
  // 門檻不跟語言走 / 跟著短的時間字變小:照欄寬把時間補回去(時間字取自讀屏名稱最後一段)
  ...[
    { name: '只留標題的門檻不看語言(每種都 134)', expect: ['NT6'], langs: ['ko-KR', 'zh-TW'], from: 134, only: '\\D{3}' },
    { name: '24 小時制的門檻跟著變小(100 就寫時間)', expect: ['NT7'], langs: ['es-MX', 'ja-JP'], from: 99, only: '^\\d+:\\d+$' },
  ].map(({ name, expect, langs, from, only }) => ({ name, block: 'timeLang', expect, langs, dom: new Function(`
    const fix = () => {
      const wide = document.querySelector('[role="grid"] [role="gridcell"]').getBoundingClientRect().width > ${from} + 0.5
      document.querySelectorAll('[role="grid"] [data-calendar-covers]').forEach((el) => {
        const text = el.querySelector('[data-calendar-accent]')?.nextElementSibling, said = el.getAttribute('aria-label').split(/[,，]/).at(-1)
        if (!text || !new RegExp(${JSON.stringify(only)}).test(said)) return
        const mine = text.querySelector('[data-mut]')
        if (text.querySelector('[data-calendar-time]:not([data-mut])')) { mine?.remove(); return }
        if (wide && !mine) { const s = document.createElement('span'); s.setAttribute('data-calendar-time', ''); s.setAttribute('data-mut', ''); s.style.marginInlineEnd = '4px'; s.textContent = said; text.prepend(s) }
        if (!wide && mine) mine.remove()
      })
    }
    const grid = document.querySelector('[role="grid"]')
    new ResizeObserver(fix).observe(grid); new MutationObserver(fix).observe(grid, { childList: true, subtree: true }); fix()`) })),
  // 時間字長的語言放得下也不寫:掃到標題看得到四個字的寬還沒有時間 → 要抓得到(掃的上限跟著字寬走,不是掃到寫為止)
  { name: '時間字長的語言一直不寫時間', block: 'timeLang', expect: ['NT6'], langs: ['ko-KR', 'zh-TW'], dom: () => {
    const strip = () => document.querySelectorAll('[role="grid"] [data-calendar-time]').forEach((t) => { if (/\D{3}/.test(t.textContent)) t.removeAttribute('data-calendar-time') })
    new MutationObserver(strip).observe(document.querySelector('[role="grid"]'), { childList: true, subtree: true }); strip()
  } },
  // 欄窄時唯讀的那一筆名稱也跟著少了時間(畫面沒有、讀屏也聽不到)
  { name: '唯讀的事件欄窄時讀屏聽不到時間', block: 'narrowReadOnly', expect: ['NT4'], dom: () => {
    const fix = () => document.querySelectorAll('[role="grid"] [data-calendar-event-id="e1"]').forEach((el) => { if (!el.querySelector('[data-calendar-time]')) el.setAttribute('aria-label', '設計審查') })
    new ResizeObserver(() => requestAnimationFrame(fix)).observe(document.querySelector('[role="grid"]')); fix()
  } },
  // 提示與標題有沒有被截短脫鉤:放得下也跳(= 2026-12-24 前唯讀專用的提示)/ 被截短的唯讀事件沒有提示 / 提示除了標題還多寫時間
  { name: '標題放得下也跳提示', block: 'narrowReadOnly', expect: ['NT5'], dom: () => document.addEventListener('pointerover', (e) => {
    document.querySelectorAll('[data-mut-tip]').forEach((x) => x.remove())
    const el = e.target instanceof Element ? e.target.closest('[role="grid"] [data-calendar-event-id]') : null
    if (el && !document.querySelector('[role="tooltip"]')) { const t = document.createElement('div'); t.setAttribute('role', 'tooltip'); t.setAttribute('data-mut-tip', ''); t.textContent = el.getAttribute('aria-label').split(/[,，]/)[0]; document.body.append(t) }
  }) },
  { name: '唯讀的事件標題被截短卻沒有提示', block: 'narrowReadOnly', expect: ['NT5'], dom: () => {
    new MutationObserver(() => document.querySelectorAll('[role="tooltip"]').forEach((t) => t.removeAttribute('role'))).observe(document.body, { childList: true, subtree: true })
  } },
  { name: '提示除了標題還多寫時間', block: 'narrowReadOnly', expect: ['NT5'], dom: () => {
    new MutationObserver(() => document.querySelectorAll('[role="tooltip"]').forEach((t) => { if (!t.textContent.startsWith('上午10:00')) t.textContent = `上午10:00 ${t.textContent}` })).observe(document.body, { childList: true, subtree: true })
  } },
  // 2026-12-24 前的寫法:標題與時間同一段字一起截,刪節號落在時間上
  { name: '週 / 日方塊的時間跟標題一起截', block: 'titleEllipsis', expect: ['EL1'], css: '[data-calendar-block] div:has(> [data-calendar-time]) { display: block !important; white-space: nowrap !important; overflow: hidden !important; text-overflow: ellipsis !important; } [data-calendar-block] div:has(> [data-calendar-time])::before { display: none !important; } [data-calendar-block] div:has(> [data-calendar-time]) * { display: inline !important; overflow: visible !important; }' },
  // 很窄的方塊裡時間自己折成兩行、上半截露在標題底下(2026-12-24 改寫法時真的發生過:週檢視 1280、四筆並排)
  { name: '週檢視窄方塊的時間折成兩行、露出半截', block: 'titleEllipsis', expect: ['EL1'], css: '[data-calendar-block] [data-calendar-time] { white-space: normal !important; }' },
  { name: '兩行方塊放不下整段就什麼都不寫(沒有第二階)', block: 'titleEllipsis', expect: ['EL2'], css: '[data-calendar-time-short]::after { display: none !important; }' },
  { name: '兩行方塊的短寫法放不下還硬畫、被切一半(沒有第三階)', block: 'titleEllipsis', expect: ['EL2'], css: '[data-calendar-time-short]::before { display: none !important; }' },
  { name: '兩行方塊整段放得下也只寫開始時間(沒有第一階)', block: 'titleEllipsis', expect: ['EL2'], css: '[data-calendar-block] [data-calendar-time] { flex-basis: 200% !important; }' },
  { name: '兩行方塊的短寫法跟整段一起畫', block: 'titleEllipsis', expect: ['EL2'], css: '[data-calendar-time-short] { flex: none !important; width: max-content !important; }' },
  // 長條改看欄寬、不看自己那一段的寬(= 沒把橫跨幾欄算進去):長條的時間在 134 以下被拿掉
  { name: '跨日長條只看一欄的寬', block: 'narrowTime', expect: ['NT3'], dom: () => {
    const fix = () => document.querySelectorAll('[role="grid"] [data-calendar-covers]').forEach((el) => { if (!el.querySelector('[data-calendar-accent]')) el.querySelectorAll('[data-calendar-time]').forEach((t) => { t.removeAttribute('data-calendar-time') }) })
    new ResizeObserver(() => requestAnimationFrame(fix)).observe(document.querySelector('[role="grid"]')); fix()
  } },
  { name: '時間字太淡(淺色主題對比不足)', block: 'contrast', expect: ['CR-light'], css: '[data-calendar-time] { color: rgb(200, 200, 200) !important; }' },
  // 「+N」與當天清單(ML;2026-11-26「+N」清單那一包)。listDom = 清單開著之後才套(收到 { day })
  { name: '「+N」的焦點歸還失效(Esc 後焦點不回「+N」)', block: 'moreList', expect: ['ML-esc@md', 'ML-esc@lg'], listDom: ({ day }) => { const b = document.querySelector(`[data-calendar-more="${day}"]`); if (b) Object.defineProperty(b, 'focus', { value() {}, configurable: true }) } },
  { name: '「+N」改回淡灰小字(text-caption text-fg-muted,改前的長相)', block: 'moreList', expect: ['ML-trigger@md', 'ML-trigger@lg'], css: '[data-calendar-more] { font-size: var(--font-caption-size) !important; color: var(--fg-muted) !important; }' },
  { name: '「+N」焦點框改往內', block: 'moreList', expect: ['ML-ring@md', 'ML-ring@lg'], css: '[data-calendar-more]:focus-visible { outline-offset: -2px !important; }' },
  { name: '清單列焦點框改回往外', block: 'moreList', expect: ['ML-row-ring@md', 'ML-row-ring@lg'], css: '[data-calendar-list-row]:focus-visible { outline-offset: 2px !important; }' },
  // 點擊冒泡到格子(= 「+N」沒阻止冒泡):在「+N」上點一下,同時在格子上派一次點擊 —— 格子的 onDateClick 開「新增事件」
  { name: '點「+N」冒泡到格子(沒阻止冒泡)', block: 'moreList', expect: ['ML-click@md', 'ML-click@lg'], dom: () => document.querySelectorAll('[data-calendar-more]').forEach((b) => b.addEventListener('click', () => b.closest('[role="gridcell"]')?.dispatchEvent(new MouseEvent('click', { bubbles: true })))) },
  { name: '清單沒蓋在格子上(往下偏 40)', block: 'moreList', expect: ['ML-center@md', 'ML-center@lg'], css: '[data-calendar-more-list] { margin-top: 40px !important; }' },
  { name: '清單寬不管格寬(寫死比格子窄)', block: 'moreList', expect: ['ML-width@md', 'ML-width@lg'], css: '[data-calendar-more-list] { min-width: 0 !important; width: 120px !important; }' },
  { name: '標題列底下畫回分隔線', block: 'moreList', expect: ['ML-head@md', 'ML-head@lg'], css: '[data-calendar-more-list] [data-slot="surface-header"] { border-bottom-width: 1px !important; }' },
  { name: '清單 body 恢復上內距(pt 12)', block: 'moreList', expect: ['ML-head@md', 'ML-head@lg'], css: '[data-calendar-more-list] [data-slot="surface-body"] { padding-top: 12px !important; }' },
  { name: '清單順序與格內不同(倒過來)', block: 'moreList', expect: ['ML-order@md', 'ML-order@lg'], listDom: ({ day }) => { const l = document.querySelector(`[data-calendar-more-list="${day}"] [role="list"]`); if (l) [...l.children].reverse().forEach((c) => l.append(c)) } },
  { name: '清單裡唯讀的列點不開(按下去沒有反應)', block: 'moreList', expect: ['ML-ro@md', 'ML-ro@lg'], roPress: () => window.addEventListener('click', (e) => { if (e.target instanceof Element && e.target.closest('[data-calendar-more-list] [data-calendar-event-id="c1"]')) { e.preventDefault(); e.stopImmediatePropagation() } }, true) },
  { name: '清單沒有高度上限(maxHeight 不設)', block: 'moreList', expect: ['ML-half@md', 'ML-half@lg'], css: '[data-calendar-more-list] { max-height: none !important; }' },
  // 拿掉修法(可點的列回到 <button> 預設的 inline-block):本機字型下列高可能剛好 24,行高放大那一次一定撐高 —— 2026-11-26 Linux CI 的成因
  { name: '清單的可點列改回 inline-block(列高由那一行的字型撐)', block: 'moreList', expect: ['ML-rowh@md', 'ML-rowh@lg'], css: '[data-calendar-more-list] button[data-calendar-list-row] { display: inline-block !important; }' },
  { name: '標題列跟著捲(外殼自己捲、內文區不捲)', block: 'moreList', expect: ['ML-sticky@md', 'ML-sticky@lg'], css: '[data-calendar-more-list] { overflow-y: auto !important; } [data-calendar-more-list] [data-slot="surface-body"] { flex: none !important; overflow: visible !important; }' },
  { name: '清單底部沒有內距(最後一列貼底)', block: 'moreList', expect: ['ML-bottom@md', 'ML-bottom@lg'], css: '[data-calendar-more-list] [data-slot="surface-body"] { padding-bottom: 0 !important; }' },
  { name: '點外面關清單後焦點被搶回「+N」', block: 'moreList', expect: ['ML-outside@md', 'ML-outside@lg'], dom: () => document.addEventListener('pointerup', (e) => { if (e.target instanceof Element && e.target.closest('[data-calendar-more], [data-calendar-more-list]')) return; setTimeout(() => document.querySelector('[data-calendar-more="2026-07-22"]')?.focus(), 30) }, true) },
  { name: '清單開著時按下另一天的「+N」不先關(只剩延到 click 的點外關閉)', block: 'moreList', expect: ['ML-switch', 'ML-switch-week'], swallowPress: '[data-calendar-more]' },
  // DT 事件詳情浮層:每一格一個退步
  { name: '詳情拿掉 aria-labelledby(浮層沒有名字)', block: 'detail', expect: ['DT-name@md', 'DT-name@lg'], detailDom: () => document.querySelector('[data-calendar-event-detail]')?.removeAttribute('aria-labelledby') },
  { name: '標題列放回 sm 欄位高的佔位(2026-11-27 前可編輯標題列的高,52 / 56)', block: 'detail', expect: ['DT-head@md', 'DT-head@lg'], css: '[data-calendar-event-detail] [data-slot="surface-header"] { --surface-chrome-slot-h: var(--field-height-sm) !important; }' },
  // 用 translate 位移(不進定位器的量測):寬鬆密度的詳情 2026-11-27 起較高、會被碰撞往上推,改 margin 的話定位器會連 margin 一起推回、量不出錯位
  { name: '詳情開在事件下方(沒有側邊開、頂端對齊)', block: 'detail', expect: ['DT-side@md', 'DT-side@lg'], css: '[data-calendar-event-detail] { translate: 0 40px !important; }' },
  // 以位移重現舊幾何(元件的 side 由 React 傳給定位器,頁面外改不到):在星期右半邊、左側放得下 → 搬到事件左側隔 8(= 2026-11-26 前 sideTowardCenter 的結果)
  { name: '改回朝格陣中央(右半邊的欄往左開)', block: 'detail', expect: ['DT-side-right@md', 'DT-side-right@lg'],
    sideDom: ({ d, t, gap, edge }) => {
      const detail = document.querySelector(d), tile = document.querySelector(t), cell = tile?.closest('[role="gridcell"]')
      const cells = cell ? [...cell.parentElement.children].filter((el) => el.getAttribute('role') === 'gridcell') : []
      if (!detail || !cell || cells.indexOf(cell) <= (cells.length - 1) / 2) return
      const dr = detail.getBoundingClientRect(), want = tile.getBoundingClientRect().left - gap - dr.width
      if (want >= edge) detail.style.setProperty('translate', `${want - dr.left}px 0px`, 'important')
    } },
  // 重現「關掉碰撞翻面」(avoidCollisions false):不管放不放得下都留在事件右側隔 8
  { name: '右側放不下也不翻面', block: 'detail', expect: ['DT-side-flip@md', 'DT-side-flip@lg'],
    sideDom: ({ d, t, gap }) => {
      const detail = document.querySelector(d), tile = document.querySelector(t)
      if (!detail || !tile) return
      detail.style.setProperty('translate', `${tile.getBoundingClientRect().right + gap - detail.getBoundingClientRect().left}px 0px`, 'important')
    } },
  { name: '詳情寬壓到 200(開始 / 結束編輯中被裁)', block: 'detail', expect: ['DT-time-fit@md', 'DT-time-fit@lg'], timeFit: true, css: '[data-calendar-event-detail] { width: 200px !important; }' },
  { name: '欄位改回直排(標籤在上)', block: 'detail', expect: ['DT-horizontal@md', 'DT-horizontal@lg'], css: '[data-calendar-event-detail] [data-field-orientation] { display: flex !important; flex-direction: column !important; }' },
  { name: '標籤沒套閱讀情境(主色)', block: 'detail', expect: ['DT-label@md', 'DT-label@lg'], css: '[data-calendar-detail-field] label { color: var(--foreground) !important; }' },
  { name: 'body 底部改成 48(大容器的 bottom)', block: 'detail', expect: ['DT-gap@md', 'DT-gap@lg'], css: '[data-calendar-event-detail] [data-popover-body] { padding-bottom: 48px !important; }' },
  { name: '打開詳情的那一段沒有標記', block: 'detail', expect: ['DT-mark@md', 'DT-mark@lg'], detailDom: () => document.querySelectorAll('[data-detail-open]').forEach((el) => el.removeAttribute('data-detail-open')) },
  { name: 'Esc 關詳情後焦點不回事件', block: 'detail', expect: ['DT-esc@md', 'DT-esc@lg'], detailDom: () => document.querySelectorAll('[data-calendar-event-id]').forEach((el) => Object.defineProperty(el, 'focus', { value() {}, configurable: true })) },
  { name: '從清單開時詳情沒貼著清單(往右偏 40)', block: 'detail', expect: ['DT-list'], css: '[data-calendar-event-detail] { margin-left: 40px !important; }' },
  { name: '點外面沒提交(改成按 Esc 取消編輯再關,地點沒存)', block: 'detail', expect: ['DT-outside'], outsideAsEscape: true },
  { name: '詳情開著時按下事件不先關(只剩延到 click 的點外關閉)', block: 'detail', expect: ['DT-switch-same', 'DT-switch'], swallowPress: '[data-calendar-tile]' },
  { name: '只能看時欄位裡多一顆可點的鈕', block: 'detail', expect: ['DT-readonly'], readonlyDom: () => { const f = document.querySelector('[data-calendar-event-detail] [data-calendar-detail-field="start"]'); const b = document.createElement('button'); b.textContent = '編輯'; f?.append(b) } },
  { name: '只能看時空的地點欄照樣列出', block: 'detail', expect: ['DT-readonly'], readonlyDom: () => { const g = document.querySelector('[data-calendar-event-detail] [data-calendar-detail-field="start"]')?.parentElement; const f = document.createElement('div'); f.setAttribute('data-calendar-detail-field', 'location'); g?.append(f) } },
  { name: '還回來的焦點是看得見的焦點(先按 Shift 再交還)→ 提示照開', block: 'detail', expect: ['DT-tip'], tipFocusVisible: true },
  { name: '提交標題之外又多交回一次(再改地點)', block: 'detail', expect: ['DT-commit-call'], commitExtra: true },
  { name: '事件移走後新位置的方塊拿不到焦點', block: 'detail', expect: ['DT-move'], moveFocusNoop: true },
  { name: '移到畫面外時找不到後備的日期停靠點', block: 'detail', expect: ['DT-fallback'], fallbackStrip: true },
  { name: '日期浮層那一下 Esc 連編輯一起取消', block: 'detail', expect: ['DT-esc4-L1'], escDoubleAt: 1 },
  { name: '取消編輯那一下 Esc 連詳情一起關', block: 'detail', expect: ['DT-esc4-L2'], escDoubleAt: 2 },
  { name: '關詳情那一下 Esc 連清單一起關', block: 'detail', expect: ['DT-esc4-L3'], escDoubleAt: 3 },
  { name: '關清單那一下 Esc 又往外傳(焦點離開「+N」)', block: 'detail', expect: ['DT-esc4-L4'], escDoubleAt: 4 },
  { name: '開始欄被截斷(第二趟情境)時,關截斷提示那一下 Esc 連編輯一起取消', block: 'detail', expect: ['DT-esc4-tip'], escDoubleAt: 'tip' },
  // 「提示開了沒」認的是全文:提示也寫成截斷的字(= 看得到提示、還是讀不到全文)→ 要紅;四層 Esc 照樣一層一層關
  { name: '開始欄被截斷(第二趟情境)時,截斷提示寫的不是全文', block: 'detail', expect: ['DT-esc4-tip'], expectGreen: ['DT-esc4-L1', 'DT-esc4-L2', 'DT-esc4-L3', 'DT-esc4-L4'], escTipWords: true, dom: () => {
    new MutationObserver(() => document.querySelectorAll('[role="tooltip"]').forEach((t) => { if (!t.textContent.endsWith('…')) t.textContent = `${t.textContent.slice(0, 10)}…` })).observe(document.body, { childList: true, subtree: true })
  } },
  { name: '滑過「下個月」之前「上個月」的提示剛開過(掃描窗口內立即開)', block: 'detail', expect: ['DT-tip-delay'], tipDelaySkip: true },
  { name: '點詳情改成點格子(清單外)', block: 'detail', expect: ['DT-nest'], nestClickGrid: true },
  // 兩面對照(BL-088):收起動畫拖到 1.5 秒 = 慢機器。固定睡 400ms 的舊判法看到兩層還在(DT-nest-sleep 紅),等元素本身的現行判法仍綠(DT-nest)
  { name: '收起動畫拖到 1.5 秒(慢機器):固定睡的舊判法誤紅、等元素本身的判法照樣綠', block: 'detail', expect: ['DT-nest-sleep'], expectGreen: ['DT-nest'], nestSlowClose: true,
    css: '@keyframes dtNestSlowClose { from { opacity: 1 } to { opacity: 0.99 } } [data-calendar-event-detail][data-state="closed"], [data-calendar-more-list][data-state="closed"] { animation: dtNestSlowClose 1500ms linear both !important; }' },
  // 另一面(規格核對 2026-12-02):收起動畫無限循環 = 兩層一直掛在 DOM、data-state="closed" 不卸載 → 判「沒關」(修前只看 data-state="open" 會判成關了 = 綠)
  // 2026-12-06(BL-233 合回點):卡住只在 DT-nest「點兩層外面」那一下才上(html[data-dt-nest-stuck],DT-nest 那一格點之前才標)。
  // @radix-ui/react-presence 1.1.12 在掛上時就記下動畫名(dist/index.mjs mountAnimationNameRef;1.1.5 收起時才用即時樣式讀),
  // 整個 detail 區塊都卡住時,DT-esc / DT-esc-layers 的 Esc 也關不掉(留在 DOM)、DT-side-right 拿到卡住的舊詳情等不到新的一個
  // (CI 47655181678 calendar month skeleton 0/3;本機新鎖檔重現)—— 那是突變漏到別格,不是這一格要證的事
  { name: '收起動畫無限循環(兩層一直掛在 DOM、不卸載)', block: 'detail', expect: ['DT-nest'], nestStuck: true,
    css: '@keyframes dtNestStuck { from { opacity: 1 } to { opacity: 0.99 } } html[data-dt-nest-stuck] [data-calendar-event-detail][data-state="closed"], html[data-dt-nest-stuck] [data-calendar-more-list][data-state="closed"] { animation: dtNestStuck 1s linear infinite !important; }' },
  // ALLDAY-VIEW(定) 2026-11-27:排在 detail 突變的最後,既有突變的分片歸屬不動
  { name: '只能看時照樣畫全天欄', block: 'detail', expect: ['DT-allday'], alldayView: () => { const t = document.querySelector('[data-calendar-event-detail] [data-calendar-detail-field="start"]'); const f = document.createElement('div'); f.setAttribute('data-calendar-detail-field', 'allDay'); t?.after(f) } },
  { name: '能編輯時全天欄不是開關(拿掉 role=switch)', block: 'detail', expect: ['DT-allday'], alldayEdit: () => document.querySelector('[data-calendar-event-detail] [data-calendar-detail-field="allDay"] [role="switch"]')?.removeAttribute('role') },
  // 事件詳情客製(2026-11-27,calendar.spec.md「事件詳情浮層」):排在 detail 突變的最後,既有突變的分片歸屬不動
  { name: '標題列按鈕佔位回到 14px 標題那一行(21)—— 16px 標題與 ⋯ / × 錯開', block: 'detail', expect: ['DT-center@md', 'DT-center@lg'], css: '[data-calendar-event-detail] [data-slot="surface-header"] { --surface-chrome-slot-h: calc(var(--font-body-size) * 1.5) !important; }' },
  { name: '標題列畫回底線', block: 'detail', expect: ['DT-head@md', 'DT-head@lg'], css: '[data-calendar-event-detail] [data-slot="surface-header"] { border-bottom-width: 1px !important; }' },
  { name: '詳情又開版面間距大檔', block: 'detail', expect: ['DT-head@md', 'DT-head@lg'], detailDom: () => document.querySelector('[data-calendar-event-detail]')?.setAttribute('data-layout-space', 'lg') },
  { name: '最後一欄 → 底改回 tight', block: 'detail', expect: ['DT-gap@md', 'DT-gap@lg'], css: '[data-calendar-event-detail] [data-popover-body] { padding-bottom: var(--layout-space-tight) !important; }' },
  { name: '欄與欄改回 tight', block: 'detail', expect: ['DT-gap@md', 'DT-gap@lg'], css: '[data-calendar-event-detail] [data-field-group] { row-gap: var(--layout-space-tight) !important; }' },
  // 2026-12-08 BL-353 起訖拆兩列 / 挑欄位(DT-split / DT-fields 的兩面對照)
  { name: '結束早於開始時只有紅框、沒有錯誤說明', block: 'detail', expect: ['DT-end-error'], endErrorCss: true, css: '[data-calendar-event-detail] [data-calendar-detail-field="end"] [data-field-slot="error"] { display: none !important; }' },
  { name: '起訖:結束排到開始上面', block: 'detail', expect: ['DT-split'], splitCss: '[data-calendar-event-detail] [data-calendar-detail-field="end"] { order: -1 !important; }' },
  { name: '起訖:合回一欄(結束那一欄的字換成整段區間)', block: 'detail', expect: ['DT-split'], splitDom: () => { const d = document.querySelector('[data-calendar-event-detail]'); const a = d?.querySelector('[data-calendar-detail-field="start"]'); const b = d?.querySelector('[data-calendar-detail-field="end"]'); if (a && b) { const t = b.querySelector('label')?.nextElementSibling; if (t) t.textContent = `${a.querySelector('label')?.nextElementSibling?.textContent ?? ''} 至 ${t.textContent}` } } },
  { name: '挑欄位:任務詳情塞回沒挑的地點欄', block: 'detail', expect: ['DT-fields'], fieldsDom: () => { const f = document.querySelector('[data-calendar-event-detail] [data-calendar-detail-field="title"]'); const extra = f?.cloneNode(true); if (extra) { extra.setAttribute('data-calendar-detail-field', 'location'); f.after(extra) } } },
  { name: '挑欄位:產品的欄位不在同一個 FieldGroup', block: 'detail', expect: ['DT-fields'], fieldsOutside: () => { const f = document.querySelector('[data-calendar-event-detail] [data-calendar-detail-field="title"]'); const g = f?.parentElement; const l = [...(g?.querySelectorAll('label') ?? [])].find((x) => x.textContent?.trim() === '負責人'); const own = l && [...g.children].find((c) => c.contains(l)); if (own) g.parentElement.appendChild(own) } },
  { name: '類別:編輯時沒有清除鈕(2026-12-22 前)', block: 'detail', expect: ['DT-clear'], clearNoButton: true },
  { name: '類別:清空後長條還是原來的類別色(只清 categoryId)', block: 'detail', expect: ['DT-clear'], clearKeepColor: true },
  { name: '詳情寬回到 432(2026-12-08 起訖拆兩列之前)', block: 'detail', expect: ['DT-width@md', 'DT-width@lg'], css: '[data-calendar-event-detail] { width: 432px !important; }' },
  { name: '詳情寬回到 Popover 預設 288', block: 'detail', expect: ['DT-width@md', 'DT-width@lg'], css: '[data-calendar-event-detail] { width: 288px !important; }' },
  // BL-174 兩面對照組(同 DT-nest 的 nestSlowClose):日期浮層 / 詳情 / 清單的收起動畫拖到 1.5 秒(= 機器慢)—— 四層 Esc 固定睡 350ms 的舊判法
  // 看到日期浮層還在(DT-esc4-sleep 紅),等元素本身的判法四層照樣綠。排在 detail 突變的最後,既有突變的分片歸屬不動
  { name: '收起動畫拖到 1.5 秒(慢機器):四層 Esc 固定睡的舊判法誤紅、等元素本身的判法照樣綠', block: 'detail', expect: ['DT-esc4-sleep'], expectGreen: ['DT-esc4-L1', 'DT-esc4-L2', 'DT-esc4-L3', 'DT-esc4-L4'], escSlowClose: true,
    css: '@keyframes dtEscSlowClose { from { opacity: 1 } to { opacity: 0.99 } } [role="dialog"][aria-label="日期選擇"][data-state="closed"], [data-calendar-event-detail][data-state="closed"], [data-calendar-more-list][data-state="closed"] { animation: dtEscSlowClose 1500ms linear both !important; }' },
  // 週 / 日 / 議程(views 區塊,2026-11-28;每一格一個突變,必須讓那一格紅)
  // VT:標題改回 TITLE-MONTH 以前的寫法(模擬元件畫出來的字)
  { name: '週 / 議程標題改回起訖日期區間(TITLE-MONTH 以前)', block: 'views', expect: ['VT1', 'VT3'], dom: () => { const h = document.querySelector('[data-calendar-toolbar] h2'); if (h && /^2026年7月$/u.test(h.textContent.trim())) h.textContent = '2026/7/12至2026/7/18' } },
  // 跨月標題改回直接 formatRange(zh-TW 數字式):標題是按 › 之後才變跨月的,開頁時改字留不住 → 掛一個監看,標題一變成跨月就換成 formatRange 的字
  { name: '跨月標題改回直接 formatRange(zh-TW 變數字式)', block: 'views', expect: ['VT4', 'VT5'], dom: () => {
    const swap = () => { const h = document.querySelector('[data-calendar-toolbar] h2'); if (h && h.textContent === '2026年7月至2026年8月') h.textContent = new Intl.DateTimeFormat('zh-TW', { year: 'numeric', month: 'long' }).formatRange(new Date(2026, 6, 26), new Date(2026, 7, 1)) }
    new MutationObserver(swap).observe(document.body, { subtree: true, childList: true, characterData: true })
  } },
  { name: '日檢視標題改回寫星期(TITLE-MONTH 以前)', block: 'views', expect: ['VT2'], dom: () => { const h = document.querySelector('[data-calendar-toolbar] h2'); if (h && /日$/u.test(h.textContent.trim())) h.textContent = `${h.textContent.trim()} 星期三` } },
  // 詳情標籤欄(detailLang):各紅在該紅的那一格;大多用最長的德文造,上限那一種用字最寬的英文 12 小時制
  { name: '標籤欄:改回直排(標籤在上)', block: 'detailLang', langs: ['de-DE'], langParts: ['rows'], expect: ['DT-lang-mid@de-DE'], css: '[data-calendar-event-detail] [data-field-orientation] { display: flex !important; flex-direction: column !important; }' },
  { name: '標籤欄:拿掉全組等寬(每列照自己的標籤)', block: 'detailLang', langs: ['de-DE'], langParts: ['rows'], expect: ['DT-lang-line@de-DE', 'DT-lang-width@de-DE'], expectGreen: ['DT-lang-cut@de-DE', 'DT-lang-mid@de-DE'], css: '[data-calendar-event-detail] [data-field-orientation] { display: grid !important; grid-template-columns: auto minmax(0, 1fr) !important; }' },
  { name: '標籤欄:拿掉上限(名稱特別長的那一筆把日期加時間擠到被切)', block: 'detailLang', langs: ['de-DE'], langParts: ['time'], expect: ['DT-lang-time@de-DE'], css: '[data-calendar-event-detail] [data-field-orientation] { grid-template-columns: 195px minmax(0, 1fr) !important; }' },
  { name: '標籤欄:上限放寬到 112(12 小時制最寬的日期加時間被切)', block: 'detailLang', langs: ['en-US'], langParts: ['time'], expect: ['DT-lang-time@en-US'], css: '[data-calendar-event-detail] [data-field-orientation] { grid-template-columns: 112px minmax(0, 1fr) !important; }' },
  { name: '標籤欄:上限縮到 70(名稱白白換行)', block: 'detailLang', langs: ['en-US'], langParts: ['rows', 'time'], expect: ['DT-lang-max@en-US', 'DT-lang-wrap@en-US'], expectGreen: ['DT-lang-time@en-US', 'DT-lang-line@en-US'], css: '[data-calendar-event-detail] [data-field-orientation] { grid-template-columns: 70px minmax(0, 1fr) !important; }' },
  { name: '標籤欄:上限定成 80(太小,內建欄位名稱被折)', block: 'detailLang', langs: ['de-DE'], langParts: ['rows', 'time'], expect: ['DT-lang-max@de-DE', 'DT-lang-wrap@de-DE'], expectGreen: ['DT-lang-time@de-DE'], css: '[data-calendar-event-detail] [data-field-group] { --group-label-column: fit-content(80px) !important; }' },
  { name: '標籤欄:標籤不換行也不截短(字蓋到值上)', block: 'detailLang', langs: ['de-DE'], langParts: ['rows'], expect: ['DT-lang-cut@de-DE', 'DT-lang-wrap@de-DE'], expectGreen: ['DT-lang-line@de-DE'], css: '[data-calendar-event-detail] [data-field-orientation] { grid-template-columns: 118px minmax(0, 1fr) !important; } [data-calendar-event-detail] [data-field-slot="label"] { white-space: nowrap !important; }' },
  { name: '標籤欄:比最長的標籤寬(留一段空白)', block: 'detailLang', langs: ['de-DE'], langParts: ['rows'], expect: ['DT-lang-width@de-DE'], expectGreen: ['DT-lang-line@de-DE', 'DT-lang-cut@de-DE', 'DT-lang-mid@de-DE'], css: '[data-calendar-event-detail] [data-field-orientation] { grid-template-columns: 160px minmax(0, 1fr) !important; }' },
  { name: '標籤欄:標籤改成截短', block: 'detailLang', langs: ['de-DE'], langParts: ['rows'], expect: ['DT-lang-cut@de-DE', 'DT-lang-wrap@de-DE'], expectGreen: ['DT-lang-line@de-DE', 'DT-lang-width@de-DE'], css: '[data-calendar-event-detail] [data-field-slot="label"] { display: block !important; overflow: hidden !important; text-overflow: ellipsis !important; white-space: nowrap !important; }' },
  { name: '標籤欄:標籤往下 3px(跟值不同中線)', block: 'detailLang', langs: ['de-DE'], langParts: ['rows'], expect: ['DT-lang-mid@de-DE'], expectGreen: ['DT-lang-line@de-DE', 'DT-lang-width@de-DE', 'DT-lang-cut@de-DE'], css: '[data-calendar-event-detail] [data-field-slot="label"] { translate: 0 3px !important; }' },
  { name: '標籤欄:詳情寬壓到 220(日期加時間被切)', block: 'detailLang', langs: ['de-DE'], langParts: ['time'], expect: ['DT-lang-time@de-DE'], css: '[data-calendar-event-detail] { width: 220px !important; }' },
  { name: '標籤欄:錯誤說明蓋到下一列', block: 'detailLang', langs: ['de-DE'], langParts: ['error'], expect: ['DT-lang-error@de-DE'], css: '[data-calendar-event-detail] [data-field-slot="error"] { margin-bottom: -40px !important; }' },
  { name: '時間格的時間欄多一點內距(三塊不同寬)', block: 'views', expect: ['V1'], css: '[data-calendar-view] [data-radix-scroll-area-viewport] [role="rowheader"] { padding-left: 12px !important; }' },
  { name: '事件方塊往下偏 6(上緣不等於開始時刻)', block: 'views', expect: ['V2'], css: '[data-calendar-view] [data-calendar-start] { margin-top: 6px !important; }' },
  { name: '「+N」沒貼格子最右(往左 10)', block: 'views', expect: ['V3'], css: '[data-calendar-more-day] { margin-left: -10px !important; }' },
  { name: '現在時間線往下偏 12', block: 'views', expect: ['V4'], css: '[data-calendar-now] { margin-top: 12px !important; }' },
  { name: '一開始沒捲到 07:00(捲回 0 時)', block: 'views', expect: ['V5'], dom: () => { const v = document.querySelector('[role="grid"] [data-radix-scroll-area-viewport]'); if (v) v.scrollTop = 0 } },
  { name: '方塊拿掉不透明墊底(深色淡底半透明,透出格線)', block: 'views', expect: ['V6'], css: '[data-calendar-view] [data-calendar-start] { background-color: transparent !important; background-image: none !important; }' },
  { name: '議程載入骨架變回一整塊', block: 'views', expect: ['V7S-md', 'V7S-lg'], dom: () => { for (const el of document.querySelectorAll('[data-calendar-agenda-day] [role="listitem"]:has(> div > .animate-pulse)')) { el.lastElementChild.remove(); el.style.paddingInline = '0'; el.firstElementChild.style.height = '44px'; el.firstElementChild.firstElementChild.style.cssText = 'width:100%;height:44px' } } },
  { name: '議程載入骨架比真的事件矮(少了行距)', block: 'views', expect: ['V7S-md', 'V7S-lg'], css: '[data-calendar-agenda-day] [role="listitem"]:has(> div > .animate-pulse) { gap: 0 !important; }' },
  { name: '議程日期只寫日、沒有月份', block: 'views', expect: ['V7R-month'], dom: () => { for (const d of document.querySelectorAll('[data-calendar-agenda-day]')) { const w = document.createTreeWalker(d.querySelector('[data-calendar-agenda-date] > [aria-hidden]'), NodeFilter.SHOW_TEXT); w.nextNode().nodeValue = String(Number(d.dataset.calendarAgendaDay.slice(8))) } } },
  { name: '議程日期欄改靠左', block: 'views', expect: ['V7R-date'], css: '[data-calendar-agenda-date] { align-items: flex-start !important; }' },
  { name: '議程今天的藍底撐寬日期欄(沒有負外距)', block: 'views', expect: ['V7R-today'], css: '[data-calendar-agenda-date] > [aria-hidden] > * { margin-inline: 0 !important; }' },
  { name: '議程日期欄靠上(不跟標題同一份上下留白)', block: 'views', expect: ['V7R-date'], css: '[data-calendar-agenda-date] { padding-top: 0 !important; }' },
  { name: '議程兩行列的色條到字改回 4', block: 'views', expect: ['V7R-row'], css: '[data-calendar-agenda-day] [data-calendar-list-row] > :first-child { gap: 4px !important; }' },
  { name: '議程的讀屏名稱沒念第幾天與地點', block: 'views', expect: ['V7R-name'], dom: () => { for (const el of document.querySelectorAll('[data-calendar-agenda-day] [data-calendar-event-id]')) { const b = el.closest('[aria-label]') ?? el; b.setAttribute('aria-label', (b.getAttribute('aria-label') ?? '').split(' · ')[0]) } } },
  { name: '議程標題改回一般字重', block: 'views', expect: ['V7R-weight'], css: '[data-calendar-agenda-day] [data-item-desc] > :first-child { font-weight: 400 !important; } [data-calendar-agenda-day] [data-item-desc] > :first-child * { font-weight: inherit !important; }' },
  { name: '議程跨日事件少寫第幾天', block: 'views', expect: ['V7R-text'], dom: () => { for (const el of document.querySelectorAll('[data-calendar-agenda-day] [data-item-desc] > :last-child')) el.textContent = el.textContent.replace(/第 \d+ 天，共 \d+ 天/u, '') } },
  { name: '議程日期與事件之間畫回直線', block: 'views', expect: ['V7'], css: '[data-calendar-agenda-day] > :last-child { border-left: 1px solid currentColor !important; }' },
  { name: '格陣多一個 Tab 停靠點(另一格 tabindex 0)', block: 'views', expect: ['V8'], dom: () => document.querySelector('[data-calendar-slot="2026-07-12|0"]')?.setAttribute('tabindex', '0') },
  // 2026-11-29(R154-CAL):時間欄 8、方塊下縫、星期列置中、議程框跟著內容長 —— 每一格一個突變
  { name: '時間欄三塊改回左右 4(2026-11-29 前)', block: 'views', expect: ['V1', 'V9'],
    css: '[role="grid"][data-calendar-view] [role="rowheader"], [role="grid"][data-calendar-view] > [role="row"]:first-child > :first-child { padding-inline: 4px !important; }' },
  // 2026-12-09(BL-356 同包):刻度字壓在整點線上【HOUR-LABEL-ON-LINE(定)】—— 改回改前的位置、0 時寫回字,各一個
  { name: '刻度字改回整點線下 4、24 高的框置中(2026-12-09 前)', block: 'views', expect: ['V14'],
    css: '[role="grid"][data-calendar-view] [data-radix-scroll-area-viewport] [role="rowheader"] > span[aria-hidden]:not(.invisible) { top: 4px !important; translate: none !important; }' },
  { name: '0 時寫回刻度字(2026-12-09 前)', block: 'views', expect: ['V14', 'V9'],
    dom: () => {
      const heads = [...document.querySelectorAll('[role="grid"][data-calendar-view] [data-radix-scroll-area-viewport] [role="rowheader"]')]
      const label = heads[2]?.querySelector(':scope > span[aria-hidden]:not(.invisible)')
      if (!label) return
      const zero = label.cloneNode(true)
      zero.textContent = '上午12時'
      heads[0].prepend(zero)
    } },
  { name: '事件方塊下緣貼線(高多 1,2026-11-29 前)', block: 'views', expect: ['V2'],
    css: '[data-calendar-view] [data-calendar-covers][data-calendar-start]:not([data-calendar-more-day]) { box-sizing: content-box !important; padding-bottom: 1px !important; }' },
  { name: '一行事件的字列比方塊高(字列 30 放進 24 的半小時方塊,字偏下)', block: 'views', expect: ['V2c'],
    css: '[data-calendar-block] > :only-child { max-height: none !important; height: 30px !important; }' },
  { name: '「+N」方塊下緣貼線(高多 1)', block: 'views', expect: ['V2b'],
    css: '[data-calendar-more-day][data-calendar-start] { box-sizing: content-box !important; padding-bottom: 1px !important; }' },
  { name: '週 / 日星期列改回靠左(2026-11-29 前)', block: 'views', expect: ['V10-week', 'V10-day'],
    css: '[role="grid"][data-calendar-view] > [role="row"]:first-child > [role="columnheader"] { justify-content: flex-start !important; }' },
  { name: '議程有框時框撐滿容器(2026-11-29 前)', block: 'views', expect: ['V11', 'V11-empty'], css: '[data-calendar-view="agenda"] { flex: 1 1 0% !important; }' },
  { name: '議程框放不下也不縮(框超出容器、框裡不捲)', block: 'views', expect: ['V11-overflow'], css: '[data-calendar-view="agenda"] { flex-shrink: 0 !important; }' },
  // 五種檢視 × 貼邊 / 不貼邊(viewShell 區塊,【FRAME-FLUSH(定)】)
  { name: '不貼邊時格子區沒畫框', block: 'viewShell', expect: VIEW_SHELL_CELLS('V12F', 'framed'), css: '[data-calendar-toolbar]:not([data-flush]) + * { border-width: 0 !important; }' },
  { name: '年檢視不貼邊時畫回框、底留內距', block: 'viewShell', expect: ['V12F-year-framed-md', 'V12F-year-framed-lg', 'V12M-year-framed-md', 'V12M-year-framed-lg'], css: '[data-calendar-view="year"] { border: 1px solid currentColor !important; margin-bottom: 16px !important; }' },
  { name: '貼邊時格子區畫回框', block: 'viewShell', expect: VIEW_SHELL_CELLS('V12F', 'flush'), css: '[data-calendar-toolbar][data-flush] + * { border: 1px solid currentColor !important; }' },
  { name: '貼邊時格子區又有自己的底', block: 'viewShell', expect: VIEW_SHELL_CELLS('V12B', 'flush'), css: '[data-calendar-toolbar][data-flush] + * { background-color: var(--surface) !important; }' },
  { name: '有框時格子區沒有底', block: 'viewShell', expect: VIEW_SHELL_CELLS('V12B', 'framed').filter((c) => !c.includes('year')), css: '[data-calendar-toolbar]:not([data-flush]) + * { background-color: transparent !important; }' },
  { name: '貼邊時事件的墊底還多一層 --surface(深色亮一階)', block: 'viewShell', expect: VIEW_SHELL_CELLS('V12B', 'flush').filter((c) => /month|week/.test(c)).concat(MORE_MASK_CELLS('flush')), css: '[data-calendar-toolbar][data-flush] + * { --calendar-underlay: linear-gradient(var(--surface), var(--surface)) !important; }' },
  { name: '貼邊時只有「+N」留著舊的墊底', block: 'viewShell', expect: MORE_MASK_CELLS('flush').filter((c) => c.includes('week')), css: '[data-calendar-toolbar][data-flush] + * [data-calendar-more-day] { background-image: linear-gradient(var(--surface), var(--surface)) !important; }' },
  { name: '有框時只有「+N」少墊一層', block: 'viewShell', expect: MORE_MASK_CELLS('framed').filter((c) => c.includes('week')), css: '[data-calendar-toolbar]:not([data-flush]) + * [data-calendar-more-day] { background-image: none !important; }' },
  { name: '年檢視不貼邊時又畫自己的底(深色浮出一塊)', block: 'viewShell', expect: ['V12B-year-framed-md', 'V12B-year-framed-lg'], css: '[data-calendar-toolbar]:not([data-flush]) + [data-calendar-view="year"] { background-color: var(--surface) !important; }' },
  { name: '貼邊的議程與年檢視沒有頂線', block: 'viewShell', expect: VIEW_SHELL_CELLS('V12F', 'flush').filter((c) => /agenda|year/u.test(c)), css: '[data-calendar-toolbar][data-flush] + :is([data-calendar-view="agenda"], [data-calendar-view="year"]) { border-top-width: 0 !important; }' },
  { name: '最後一列底線反了(不貼邊畫、貼邊不畫)', block: 'viewShell', expect: VIEW_SHELL_CELLS('V12F').filter((c) => !c.includes('year')),
    css: '[data-calendar-toolbar]:not([data-flush]) + * :is([role="gridcell"], [data-calendar-agenda-day]) { border-bottom: 1px solid currentColor !important; } [data-calendar-toolbar][data-flush] + * :is([role="gridcell"], [data-calendar-agenda-day]) { border-bottom-width: 0 !important; }' },
  { name: '格子區離容器的邊多 4', block: 'viewShell', expect: VIEW_SHELL_CELLS('V12M'), css: '[data-calendar-toolbar] + * { margin-inline: 4px !important; }' },
  { name: '工具列兩端多 4 內距(不貼邊沒對齊框、貼邊不是 loose)', block: 'viewShell', expect: VIEW_SHELL_CELLS('V12T'), css: '[data-calendar-toolbar] { padding-inline: 4px !important; }' },
  // V12P 對照組(BL-073):外層改回手寫四邊 loose(2026-11-29 前的範例外層 p-[var(--layout-space-loose)])→ 頂 = loose ≠ tight,16 格全紅
  { name: '沒有頁首的範例外層改回手寫 p-loose(頂 loose)', block: 'viewShell', expect: VIEW_SHELL_CELLS('V12P'), css: '[data-layout-body]:has([data-calendar-toolbar]) { padding: var(--layout-space-loose) !important; }' },
  // V12P 對照組:外層拿掉容器宣告、照舊手寫頂 tight(值對、但不是容器自判 —— 下一個人換了第一個東西就會漂)→ 16 格全紅
  { name: '沒有頁首的範例外層沒宣告 data-layout-body(手寫頂 tight)', block: 'viewShell', expect: VIEW_SHELL_CELLS('V12P'), dom: () => { const c = document.querySelector('[data-calendar-toolbar]')?.parentElement?.parentElement; if (c) { c.removeAttribute('data-layout-body'); c.style.paddingTop = 'var(--layout-space-tight)' } } },
  // 近午夜的短事件(midnight 區塊,【MIDNIGHT-EXTEND(定)】,2026-12-09 BL-356):每條各一個;格子區 = 第 48 格那一列(display:contents)的父層
  { name: '近午夜的方塊壓回 24:00(2026-12-09 前:字被裁掉)', block: 'midnight', expect: MIDNIGHT_CELLS('V13A'),
    lateDom: () => { for (const el of document.querySelectorAll('[data-calendar-covers][data-calendar-end]')) { const s = Number(el.dataset.calendarStart), e = Number(el.dataset.calendarEnd); if (e > 1440) el.style.height = `${(1440 - s) * 29 / 30 - 4}px` } } },
  { name: '24:00 底下沒多留(畫過 24:00 的方塊掛在捲動內容外)', block: 'midnight', expect: MIDNIGHT_CELLS('V13B'),
    css: 'div:has(> [role="row"] > [data-calendar-slot]) { padding-bottom: 0 !important; }' },
  { name: '24:00 底下固定留一格 29(user 沒選的那一種:沒有超出也留)', block: 'midnight', expect: [...MIDNIGHT_CELLS('V13B'), ...MIDNIGHT_CELLS('V13E', { views: ['day'] })],
    css: 'div:has(> [role="row"] > [data-calendar-slot]) { padding-bottom: 29px !important; }' },
  { name: '有外框時有超出也不畫 24:00 線', block: 'midnight', expect: MIDNIGHT_CELLS('V13C', { modes: ['framed'] }),
    css: '[data-calendar-view][data-layout-region="bounded"] [data-calendar-slot$="|47"] { border-bottom-width: 0 !important; }' },
  { name: '沒超出時有外框也畫 24:00 線(外框上面多一條)', block: 'midnight', expect: MIDNIGHT_CELLS('V13E', { views: ['day'], modes: ['framed'] }),
    css: '[data-calendar-view][data-layout-region="bounded"] [data-calendar-slot$="|47"] { border-bottom: 1px solid currentColor !important; }' },
  { name: '有超出時方塊照舊把外框當 24:00 線(結束在 24:00 的那一塊多 1)', block: 'midnight', expect: MIDNIGHT_CELLS('V13A', { views: ['week'], modes: ['framed'] }),
    lateDom: () => { if (!document.querySelector('[data-calendar-view][data-layout-region="bounded"]')) return; for (const el of document.querySelectorAll('[data-calendar-covers][data-calendar-end="1440"]')) el.style.height = `${el.getBoundingClientRect().height + 1}px` } },
  // 2026-11-29 星期列樣式【WEEKDAY-HEAD-PLAIN(定)】:四件各一個對照組(底色、字色、字重、直線),橫線兩條各一個;每個對照組四個檢視都要紅(全天列底線只在週 / 日)
  { name: '星期列放回淡灰底(--muted,2026-11-29 前)', block: 'weekdayHead', expect: ['WH1-month', 'WH1-weeknum', 'WH1-week', 'WH1-day'],
    css: '[role="grid"] > [role="row"]:first-child { background-color: var(--muted) !important; }' },
  { name: '星期列的字改回主色(--foreground,2026-11-29 前)', block: 'weekdayHead', expect: ['WH2-month', 'WH2-weeknum', 'WH2-week', 'WH2-day'],
    css: '[role="grid"] > [role="row"]:first-child, [role="grid"] > [role="row"]:first-child * { color: var(--foreground) !important; }' },
  { name: '星期欄頭的字重掉成 400', block: 'weekdayHead', expect: ['WH2-month', 'WH2-weeknum', 'WH2-week', 'WH2-day'],
    css: '[role="grid"] > [role="row"]:first-child [role="columnheader"][aria-label], [role="grid"] > [role="row"]:first-child [role="columnheader"][aria-label] * { font-weight: 400 !important; }' },
  { name: '星期列每欄畫回直線(週 / 日 2026-11-29 前 border-divider)', block: 'weekdayHead', expect: ['WH3-month', 'WH3-weeknum', 'WH3-week', 'WH3-day'],
    css: '[role="grid"] > [role="row"]:first-child > * { border-right: 1px solid var(--divider) !important; }' },
  { name: '星期列底線拿掉', block: 'weekdayHead', expect: ['WH4-month', 'WH4-weeknum', 'WH4-week', 'WH4-day'],
    css: '[role="grid"] > [role="row"]:first-child { border-bottom-width: 0 !important; }' },
  { name: '全天列底線拿掉(週 / 日)', block: 'weekdayHead', expect: ['WH4-week', 'WH4-day'],
    css: '[role="grid"] > [role="row"]:nth-child(2) { border-bottom-width: 0 !important; }' },
  // 2026-11-29 日期段格式 eventDateFormat(BL-069)
  { name: '沒傳 eventDateFormat 時日期段卻寫成年在前(07/15/2026 → 2026/07/15)', block: 'dateFormat', expect: ['DF1'],
    afterOpen: () => { const f = document.querySelector('[data-calendar-event-detail] [data-calendar-detail-field="start"]'); const w = f && document.createTreeWalker(f, NodeFilter.SHOW_TEXT); for (let n = w?.nextNode(); n; n = w.nextNode()) n.nodeValue = n.nodeValue.replace(/(\d{2})\/(\d{2})\/(\d{4})/gu, '$3/$1/$2') } },
  { name: 'eventDateFormat 沒接上(範例傳了,畫面照 locale en-US)', block: 'dateFormat', expect: ['DF2'], dropFormat: true },
  // 年檢視(year 區塊,【YEAR(定)】)
  { name: '年檢視:月曆跟著欄寬拉寬', block: 'year', part: 'size', expect: ['Y1-md', 'Y1-lg'], css: '[data-calendar-year-month] { width: 230px !important; }' },
  { name: '年檢視:月份名稱沒抵掉按鈕內距(離第一欄 4)', block: 'year', part: 'size', expect: ['Y1-md', 'Y1-lg'], css: '[data-calendar-year-month] > div:first-child > button { margin-inline-start: -9px !important; }' },
  { name: '年檢視:剩下的寬都留在兩側', block: 'year', part: 'size', expect: ['Y2-md', 'Y2-lg'], css: 'div:has(> [data-calendar-year-month]) { justify-content: center !important; }' },
  { name: '年檢視:捲軸佔寬度(右邊那一段少 15)', block: 'year', part: 'size', expect: ['Y2-md', 'Y2-lg'], css: 'div:has(> [data-calendar-year-month]) { margin-inline-end: 15px !important; }' },
  { name: '年檢視:固定 5 欄', block: 'year', part: 'size', expect: ['Y3-md', 'Y3-lg'], css: 'div:has(> [data-calendar-year-month]) { grid-template-columns: repeat(5, max-content) !important; }' },
  { name: '年檢視:兩排之間多 12', block: 'year', part: 'size', expect: ['Y4-md', 'Y4-lg'], css: 'div:has(> [data-calendar-year-month]) { row-gap: 12px !important; }' },
  { name: '年檢視:點離圓頂少 1', block: 'year', part: 'dot', expect: ['Y5'], css: '[data-calendar-view="year"] td button::before { top: 3px !important; }' },
  { name: '年檢視:今天的點沒變白', block: 'year', part: 'dot', expect: ['Y5'], css: '[data-calendar-view="year"] td[data-today] button::before { background-color: var(--fg-muted) !important; }' },
  { name: '年檢視:清單蓋住日子', block: 'year', part: 'act', expect: ['Y6-open'], css: '[data-calendar-more-list] { margin-top: -40px !important; }' },
  { name: '年檢視:打開的那一天沒有藍框', block: 'year', part: 'act', expect: ['Y6-open'], css: '[data-calendar-view="year"] td button { box-shadow: none !important; }' },
  { name: '年檢視:點日子沒反應', block: 'year', part: 'act', expect: ['Y6-open', 'Y6-empty', 'Y7-list'], dom: () => document.addEventListener('click', (e) => { if (e.target.closest('td[data-day]')) e.stopPropagation() }, true) },
  { name: '年檢視:月份名稱點了沒反應', block: 'year', part: 'act', expect: ['Y6-month'], dom: () => document.addEventListener('click', (e) => { if (e.target.closest('[data-calendar-year-month] > div:first-child')) e.stopPropagation() }, true) },
  { name: '年檢視:方向鍵沒反應', block: 'year', part: 'act', expect: ['Y7-walk'], dom: () => document.addEventListener('keydown', (e) => { if (e.key.startsWith('Page')) e.stopImmediatePropagation() }, true) },
  { name: '年檢視:日子沒說會開清單', block: 'year', part: 'act', expect: ['Y8'], dom: () => { for (const b of document.querySelectorAll('td[data-day] button')) b.removeAttribute('aria-haspopup') } },
  { name: '年檢視:切進來與「今天」都沒捲到那個月', block: 'year', part: 'today', expect: ['Y9', 'Y11', 'Y13'], dom: () => { const real = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollTop'); Object.defineProperty(Element.prototype, 'scrollTop', { ...real, set() {} }) } },
  { name: '年檢視:捲過頭 40(月份名稱被切掉)', block: 'year', part: 'today', expect: ['Y13'], dom: () => { const real = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollTop'); Object.defineProperty(Element.prototype, 'scrollTop', { ...real, set(v) { real.set.call(this, v + 40) } }) } },
  { name: '年檢視:看得到還是往下捲', block: 'year', part: 'today', expect: ['Y13'], dom: () => { setInterval(() => { const v = document.querySelector('[data-calendar-view="year"] [data-radix-scroll-area-viewport]'); if (v && !v.hasAttribute('data-mutated')) { v.setAttribute('data-mutated', ''); v.scrollTop = 40 } }, 16) } },
  { name: '年檢視:點兩下只當成兩次點一下', block: 'year', part: 'act', expect: ['Y6-double'], dom: () => { const real = Object.getOwnPropertyDescriptor(UIEvent.prototype, 'detail').get; Object.defineProperty(UIEvent.prototype, 'detail', { get() { return this.type === 'click' ? 1 : real.call(this) } }) } },
  { name: '年檢視:內容區往內縮 1(切換時會跳)', block: 'year', part: 'today', expect: ['Y12'], css: '[data-calendar-view="year"] { margin-inline: 1px !important; }' },
  { name: '年檢視:連點多出來的那一下打在新畫面上', block: 'year', part: 'act', expect: ['Y6-stray'], dom: () => { const real = Object.getOwnPropertyDescriptor(UIEvent.prototype, 'detail').get; Object.defineProperty(UIEvent.prototype, 'detail', { get() { return this.type === 'click' && !document.querySelector('[data-calendar-view="year"]') ? 1 : real.call(this) } }) } },
  { name: '年檢視:隱藏的來源照樣標點', block: 'year', part: 'dot', expect: ['Y10'], css: '[data-calendar-view="year"] td[data-day="2026-05-01"] button::before { content: "" !important; }' },
  // 必須最後一個(todayFirst 會釘住時鐘,見該區塊註解)
  { name: '1 號的實心底被壓成 24 寬', block: 'todayFirst', expect: ['R1'], css: '[data-calendar-day="2026-07-01"] { padding: 0 !important; max-width: var(--tag-height-md) !important; }' },
]

// ── 分片表驗證(每一種跑法都驗;不成立 = 這一格紅,見檔頭「分片」)──────────────────
const BLOCK_NAMES = Object.keys(BLOCKS)
const secondsSince = (t) => ((Date.now() - t) / 1000).toFixed(1)
{
  const problems = shardPlanProblems(CALENDAR_MONTH_SHARDS, BLOCK_NAMES, MUTANTS)
  if (SHARD && SHARD.n !== CALENDAR_MONTH_SHARDS.length) problems.push(`--shard 的 n = ${SHARD.n},分片表有 ${CALENDAR_MONTH_SHARDS.length} 片(ci.yml 的 matrix 格數要跟著表改)`)
  if (ONLY_BLOCK && !BLOCK_NAMES.includes(ONLY_BLOCK)) problems.push(`--block=${ONLY_BLOCK} 不是區塊名(區塊:${BLOCK_NAMES.join(' / ')})`)
  if (problems.length) {
    console.log(`✗ calendar-month 分片表 / 參數不成立(一格都沒量,不得讀成通過):\n${problems.map((p) => `  · ${p}`).join('\n')}`)
    process.exit(1)
  }
}
const OWNERS = shardPlanOwners(CALENDAR_MONTH_SHARDS, MUTANTS.map((m) => m.block))
const mainInScope = (name) => (ONLY_BLOCK ? name === ONLY_BLOCK : SHARD ? OWNERS.mainOf.get(name)[0] === SHARD.k : true)
const mutantInScope = (m) => (ONLY_BLOCK ? m.block === ONLY_BLOCK : SHARD ? OWNERS.mutantOf[MUTANTS.indexOf(m)][0] === SHARD.k : true)
const scopeLabel = SHARD ? `第 ${SHARD.k}/${SHARD.n} 片(${CALENDAR_MONTH_SHARDS[SHARD.k].join(' / ')})` : ONLY_BLOCK ? `只跑區塊 ${ONLY_BLOCK}` : '不分片'
const runStarted = Date.now()

// ── 分給幾個行程同時做 ──────────────────────────────────────────────────
// 一件 = 一個區塊的主判定,或一個突變。整份檔的量法共用模組層的 page / results,同一個行程裡不能同時做兩件 → 一條 lane 一個行程(fork 本檔 + --lane-worker),
// 行程內照舊一件一件做;每件換新瀏覽器(freshPage)。父行程照原本的順序印、照原本的條件裁決,所以日誌與判定跟一件一件跑時逐行相同,只是快。
// 每一件必須剛好回來一次:少一件(行程死掉、漏派)或重複 = 儀器失效、紅,不讀成通過。
/** 一個區塊的主判定 */
async function runMain(name) {
  const t = Date.now()
  await BLOCKS[name](null)
  console.log(`⏱ 區塊 ${name}:${secondsSince(t)} 秒`)
}
/** 一個突變;回有沒有被抓到 */
async function runMutant(m) {
  const t = Date.now()
  console.log(`── 突變:${m.name}(預期 ${m.expect.join(' / ')} 紅${m.expectGreen ? `、${m.expectGreen.join(' / ')} 綠` : ''})`)
  await BLOCKS[m.block](m)
  const red = new Set(results.filter((x) => !x.ok).map((x) => x.id))
  // expectGreen(兩面對照組,BL-088):同一個突變裡這幾格必須量到而且綠 —— 證明「現行判法在同一個慢條件下不誤紅」
  const green = new Set(results.filter((x) => x.ok).map((x) => x.id))
  const ok = m.expect.every((id) => red.has(id)) && (m.expectGreen ?? []).every((id) => green.has(id) && !red.has(id)) && instrumentFails.length === 0
  console.log(`${ok ? '✓' : '✗'} selftest「${m.name}」:紅的格 ${[...red].join(' / ') || '(無)'}${m.expectGreen ? `;綠的格(應含 ${m.expectGreen.join(' / ')})${[...green].filter((id) => m.expectGreen.includes(id)).join(' / ') || '(無)'}` : ''}(⏱ ${m.block} ${secondsSince(t)} 秒)`)
  return ok
}
const ITEMS = SELFTEST ? MUTANTS.map((m) => ({ label: `突變「${m.name}」`, mine: mutantInScope(m), run: () => runMutant(m) }))
  : BLOCK_NAMES.map((name) => ({ label: `區塊 ${name}`, mine: mainInScope(name), run: () => runMain(name) }))

/** 上一件有沒有東西留到這一件。留下的紅格會讓沒抓到的突變看起來抓到了,留下的時鐘 / 視窗會讓這一件量到別的情境 */
async function leftovers() {
  const seen = await page.evaluate(() => ({ url: location.href, now: Date.now(), size: `${innerWidth}×${innerHeight}`, calm: matchMedia('(prefers-reduced-motion: reduce)').matches }))
  return [
    ...(results.length ? [`${results.length} 格判定`] : []), ...(instrumentFails.length ? [`${instrumentFails.length} 格沒量到`] : []),
    ...(seen.url === 'about:blank' ? [] : [`頁面 ${seen.url}`]), ...(Math.abs(seen.now - Date.now()) < 60_000 ? [] : ['釘住的時鐘']),
    ...(seen.size === '1280×900' ? [] : [`視窗 ${seen.size}`]), ...(seen.calm ? ['減少動態'] : []), ...(cdp || hiPage ? ['除錯通道或 4 倍像素分頁'] : []),
  ]
}
if (LANE_WORKER) {
  const print = console.log.bind(console)
  process.on('disconnect', () => process.exit(1)) // 父行程沒了就不留著
  process.on('message', async (index) => {
    if (index === null) { await closePages(); await server.stop(); process.exit(0) }
    const lines = []
    results.length = 0; instrumentFails.length = 0
    let caught = null, error = null
    console.log = (...parts) => { lines.push(parts.join(' ')) }
    try {
      await freshPage()
      const left = await leftovers()
      if (left.length) throw new Error(`開工前就不乾淨,上一件的東西留到這一件:${left.join('、')}`)
      caught = await ITEMS[index].run()
    } catch (e) { error = String(e?.stack ?? e) } finally { console.log = print }
    process.send({ index, lines, results, instrumentFails, caught, error })
  })
  process.send('ready')
  await new Promise(() => { setInterval(() => {}, 1 << 30) }) // 等父行程派工作;由上面兩個事件結束
}

/** 把 `indexes` 分給幾個行程做,照原順序交給 onResult;回問題清單(空 = 每一件剛好回來一次、沒有例外) */
async function runInWorkers(indexes, onResult) {
  const args = [`--static=${server.snapshot?.dir ?? root}`, ...process.argv.slice(2), '--lane-worker'] // --static 取第一個
  const done = new Map(), problems = []
  let next = 0, printed = 0
  const flush = () => { while (printed < indexes.length && done.has(indexes[printed])) onResult(done.get(indexes[printed++])) }
  await Promise.all(Array.from({ length: Math.min(LANES, indexes.length) }, () => new Promise((finish) => {
    const child = fork(fileURLToPath(import.meta.url), args, { stdio: ['ignore', 'inherit', 'inherit', 'ipc'] })
    let holding = null
    const give = () => { holding = next < indexes.length && !problems.length ? indexes[next++] : null; child.send(holding) }
    child.on('message', (message) => {
      if (message !== 'ready') {
        const { index, error } = message
        if (index !== holding || done.has(index)) problems.push(`派出去的是${holding === null ? '「沒有」' : ITEMS[holding].label},回來的是${ITEMS[index]?.label ?? index}`)
        if (error) problems.push(`${ITEMS[index].label}丟出例外:${error}`)
        done.set(index, message); flush()
      }
      give()
    })
    child.on('close', (code, signal) => {
      if (holding !== null) problems.push(`${ITEMS[holding].label}做到一半行程就結束了(結束碼 ${code ?? signal})`)
      else if (code !== 0) problems.push(`量測行程結束碼 ${code ?? signal}`)
      finish()
    })
  })))
  const missing = indexes.filter((i) => !done.has(i))
  if (missing.length) problems.push(`${missing.length} 件沒有做完:${missing.map((i) => ITEMS[i].label).join('、')}`)
  return problems
}
const mineIndexes = ITEMS.flatMap((item, i) => (item.mine ? [i] : []))
const allResults = [], allFails = []
const take = (r) => { for (const line of r.lines) console.log(line); allResults.push(...r.results); allFails.push(...r.instrumentFails) }

if (!SELFTEST) {
  console.log(`· calendar-month 主判定:${scopeLabel}`)
  for (const detail of await runInWorkers(mineIndexes, take)) allFails.push({ cell: '量測行程', detail })
} else {
  // 分片表的對照組(只在第 0 片或不分片時跑;純記憶體,不開頁):拿掉任一塊 / 拿掉任一個拆突變的單位 / 把一塊放進第二片 / 塞一個不存在的名字與寫法不對的單位
  // —— 各自必被點名,真表 0 個問題
  if (!ONLY_BLOCK && (!SHARD || SHARD.k === 0)) {
    const misses = []
    const problemsOf = (plan) => shardPlanProblems(plan, BLOCK_NAMES, MUTANTS)
    if (problemsOf(CALENDAR_MONTH_SHARDS).length) misses.push('真表應 0 個問題')
    // 拿掉任一個區塊的全部單位 → 主判定與它每一個突變都要被點名
    for (const name of BLOCK_NAMES) {
      const dropped = CALENDAR_MONTH_SHARDS.map((s) => s.filter((u) => parseShardUnit(u)?.block !== name))
      const got = problemsOf(dropped)
      const mine = MUTANTS.filter((m) => m.block === name)
      if (!got.some((p) => p.includes(`區塊「${name}」的主判定不在任何一片`)) || !mine.every((m) => got.some((p) => p.includes(`突變「${m.name}」(${name})不在任何一片`)))) misses.push(`拿掉「${name}」沒被點名(主判定或突變)`)
    }
    // 拿掉任一個「區塊名@i/m」單位(只拆突變的那一塊)→ 那幾個突變被點名
    for (const [k, units] of CALENDAR_MONTH_SHARDS.entries()) for (const unit of units.filter((u) => u.includes('@'))) {
      const dropped = CALENDAR_MONTH_SHARDS.map((s, kk) => (kk === k ? s.filter((u) => u !== unit) : s))
      if (!problemsOf(dropped).some((p) => p.includes('不在任何一片'))) misses.push(`拿掉「${unit}」沒被點名`)
    }
    const last = CALENDAR_MONTH_SHARDS.length - 1
    const dupUnit = CALENDAR_MONTH_SHARDS[0][0], dupBlock = parseShardUnit(dupUnit).block
    const dup = CALENDAR_MONTH_SHARDS.map((s, k) => (k === last ? [...s, dupUnit] : s))
    if (!problemsOf(dup).some((p) => p.includes(`區塊「${dupBlock}」的主判定在第`))) misses.push(`「${dupUnit}」放兩片沒被點名`)
    const ghost = CALENDAR_MONTH_SHARDS.map((s, k) => (k === 0 ? [...s, 'ghostBlock', 'detail@x'] : s))
    const ghostProblems = problemsOf(ghost)
    if (!ghostProblems.some((p) => p.includes('「ghostBlock」不是區塊名')) || !ghostProblems.some((p) => p.includes('「detail@x」寫法不對'))) misses.push('不存在的名字 / 寫法不對的單位沒被點名')
    if (misses.length) { console.log(`✗ calendar-month 分片表對照組失效:${misses.join(';')}`); process.exit(1) }
    console.log(`✓ 分片表對照組:拿掉任一塊(${BLOCK_NAMES.length} 種,主判定與它每一個突變)/ 任一個拆突變的單位各自被點名、一塊放兩片 / 不存在的名字 / 寫法不對被點名、真表 0 個問題`)
  }
  const RUN = MUTANTS.filter(mutantInScope)
  console.log(`· calendar-month selftest:${scopeLabel},${RUN.length} / ${MUTANTS.length} 個突變`)
  let caught = 0
  const laneProblems = await runInWorkers(mineIndexes, (r) => { take(r); if (r.caught === true) caught++ })
  for (const detail of laneProblems) allFails.push({ cell: '量測行程', detail })
  const ok = RUN.length > 0 && caught === RUN.length && allFails.length === 0
  if (allFails.length) { console.log(`✗ ${INSTRUMENT_FAIL_MARKER}:${allFails.length} 格沒量到 —— 紅的不全是對照組造成的`); for (const f of allFails) console.log(`  · ${f.cell}:${f.detail}`) }
  if (!RUN.length) console.log(`✗ ${INSTRUMENT_FAIL_MARKER}:這一次沒有任何突變可跑(${scopeLabel})—— 不得讀成通過`)
  console.log(ok
    ? `✅ calendar-month selftest:${RUN.length} 個突變全被抓到(${scopeLabel}${RUN.length < MUTANTS.length ? `;全部 ${MUTANTS.length} 個由各片合起來跑` : ''};⏱ ${secondsSince(runStarted)} 秒)`
    : `✗ calendar-month selftest:${RUN.length - caught} 個突變沒讓預期的格紅 —— 量具無效`)
  await server.stop()
  process.exit(ok ? 0 : 1)
}

if (!allResults.length) allFails.push({ cell: scopeLabel, detail: '0 格有判定(區塊都沒量到東西)' })
console.log(`⏱ calendar-month 主判定合計 ${secondsSince(runStarted)} 秒(${scopeLabel})`)
const failed = allResults.filter((x) => !x.ok)
if (allFails.length) {
  console.log(`✗ ${INSTRUMENT_FAIL_MARKER}:${allFails.length} 格沒量到 —— 不是產品裁決,但這次不能宣稱月格合規:`)
  for (const f of allFails) console.log(`  · ${f.cell}:${f.detail}`)
}
console.log(failed.length || allFails.length
  ? `✗ calendar-month ${failed.length} 格失敗(${failed.map((x) => x.id).join(' / ')})、${allFails.length} 格沒量到(SSOT:calendar.spec.md「工具列」「Cell 規則」「間距」「A11y 預設」)`
  : `✅ calendar-month PASS(${allResults.length} 格)`)
await server.stop()
process.exit(failed.length || allFails.length ? 1 : 0)
