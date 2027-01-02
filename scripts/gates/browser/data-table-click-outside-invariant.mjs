#!/usr/bin/env node
// @implements packages/design-system/src/components/DataTable/data-table.spec.md#試算表模式 「Shift+點 = 從起點延伸區間(藍框留在起點)」
// @implements packages/design-system/src/components/DataTable/data-table.spec.md#六、Selection × filter / sort 互動 「filter 套用 → filtered-out 的 selected rows 預設清掉」
// @implements packages/design-system/src/components/DataTable/data-table.spec.md#三、三區域架構 「**格子內容自己改高**(格子裡展開明細、圖片晚載入、多行輸入框打字)也不經 render」
// @implements packages/design-system/src/components/DataTable/data-table.spec.md#三、三區域架構 「剛捲完就藏起來也一樣:再出現時照當下的位置畫列」
// @implements packages/design-system/src/components/DataTable/data-table.spec.md#三、三區域架構 「不量、不夾,列高沿用藏之前的;再出現時才重量」
// @implements packages/design-system/src/components/DataTable/data-table.spec.md#三、三區域架構 「再出現的第一格就是對的樣子」
// @implements packages/design-system/src/components/DataTable/data-table.spec.md#三、三區域架構 「虛擬捲動的表看掛著的列:列比寫回的 min-height 高才重量,捲動中只量新掛上的列」
// @implements packages/design-system/src/components/DataTable/data-table.spec.md#三、三區域架構 「只重量那一列,編輯時撐高的列縮回」
// @implements packages/design-system/src/components/DataTable/data-table.spec.md#三、三區域架構 「量的那一刻先把列容器撐在原來的高,量完放掉」
// @implements packages/design-system/src/components/DataTable/data-table.spec.md#六、Selection × filter / sort 互動 「收合父列、換頁也會讓列離開畫面,但那不是篩選,選取照留」
// @implements packages/design-system/src/components/DataTable/data-table.spec.md#五、Disabled rows 「**擴到全部(`mode:'all'`)也跳過**:勾選框不勾」
// @implements packages/design-system/src/components/DataTable/data-table.spec.md#三、三區域架構（2026-12-14 BL-011 起照 AG Grid 37.0.0:一個捲動盒、表頭在盒裡黏頂;2026-12-18 BL-673 起釘選是左 / 右各一整塊黏住的面板,不是 37.0.0 的每列各自黏;之前的三個 row container 照 v33.3.2,https://github.com/ag-grid/ag-grid/blob/v33.3.2/packages/ag-grid-community/src/gridBodyComp/gridBodyComp.ts#L56-L58） 「**上面的列多了、少了,看得到的列停在原處**」
// @implements packages/design-system/src/components/DataTable/data-table.spec.md#二、高度模式 「內容裁在外框裡,不畫到外框外、不蓋住下面的東西」
// @implements packages/design-system/src/components/DataTable/data-table.spec.md#Row drag(v3 已 ship) 「上下從表頭下緣量起,黏住的表頭不算在範圍裡」
// @implements packages/design-system/src/components/DataTable/data-table.spec.md#捲軸 「橫向捲動位置不動(左右兩側都是)」
// @implements packages/design-system/src/components/DataTable/data-table.spec.md#Inline Edit 「**正在編輯的那一列或那一欄不在表格裡了 = 取消編輯**」
// @implements packages/design-system/src/components/DataTable/data-table.spec.md#Inline Edit 「那一列之後回來,編輯框不自己打開、不搶焦點」
// @implements packages/design-system/src/components/DataTable/data-table.spec.md#Inline Edit 「焦點去哪照下方「編輯結束後焦點」」
// @implements packages/design-system/src/components/DataTable/data-table.spec.md#Inline Edit 「**編輯到一半,那一格變成不能改 = 當場取消編輯**」
// @implements packages/design-system/ds-canonical/references/keyboard-model-canonical.md#關了之後焦點去哪 「焦點停在裡面的欄位時,那個欄位收到一次 `onBlur`;要求減少動態、不是 modal、產品自己接焦點時都一樣(AI 推導)。」
// @implements packages/design-system/ds-canonical/references/keyboard-model-canonical.md#關了之後焦點去哪 「不是 modal 的對話框、側板,以及並存(`persistentElements`)的檔案檢視器,等內容拿掉時才還,在那之前焦點留在裡面;一關就離開的話,這時按 `Shift+Tab` 會停在頁面別處(AI 推導,BL-1473)。」
// @implements packages/design-system/src/tokens/motion/motion.spec.md#開合動畫 「React 對跟著內容一起拿掉的欄位不發 `onBlur`,「離開才檢查、才存」的欄位就不會跑。」
// @implements packages/design-system/src/tokens/motion/motion.spec.md#開合動畫 「看不見的那一格留不住焦點 → 先讓欄位收到「離開」,同一刻就卸載」
// @implements packages/design-system/src/tokens/motion/motion.spec.md#開合動畫 「接著按 `Tab`、`Shift+Tab` 從打開它的那一顆往後、往前走」
// @implements packages/design-system/src/components/DataTable/data-table.spec.md#A11y 預設 「出現或拿掉錯誤訊息 → 同一顆(鉛筆、勾選框)」
// @implements packages/design-system/src/components/DataTable/data-table.spec.md#A11y 預設 「→ 那一格自己,畫得出焦點框,離開後就不再是停靠點」
// @implements packages/design-system/src/components/DataTable/data-table.spec.md#A11y 預設 「格裡自己能停的東西(人員欄的大頭貼)不搶這一站」
// @implements packages/design-system/src/components/DataTable/data-table.spec.md#A11y 預設 「接到同一列的下一欄,沒有才上一欄」
// @implements packages/design-system/src/components/DataTable/data-table.spec.md#A11y 預設 「從格裡打開的對話框還開著 → 焦點留在對話框」
// @implements packages/design-system/ds-canonical/references/keyboard-model-canonical.md#鍵盤移除接力 > 規則 「**同一列的下一欄 → 上一欄**(格停在那一格本身,不停在格裡的按鈕;表頭停在那一欄的第一個控件)」
// @implements packages/design-system/src/components/DataTable/data-table.spec.md#A11y 預設 「焦點仍在同一列、同一欄、同一個位置的那一顆;它打開的對話框關掉,焦點還給現在的那一顆,打開時它的字換了也一樣」
// @implements packages/design-system/src/components/DataTable/data-table.spec.md#捲軸 「被遮到一段時整格橫捲出來」
// @implements packages/design-system/src/components/DataTable/data-table.spec.md#捲軸 「拖到軌道最底,一次就看得到最後一列;拖到最頂 = 第一列」
// @implements packages/design-system/src/components/DataTable/data-table.spec.md#三、三區域架構 「按著直捲軸時捲動盒不帶動它,放開才對一次」
/**
 * @gate-contract
 *   保證: DataTable 試算表模式(`spreadsheetMode`)的「點外清除」認的是**這一張表**:滑鼠按在本表以外 —— 頁面空白、同一頁的另一張試算表、
 *        把本表裝在格子裡的外層表格 —— 本表的格游標與區間都清掉;按在本表自己的格上照本表的點格規則走(Shift+點延伸區間,不被當成外面)。
 *        規則:`components/DataTable/data-table.tsx` 點外清除那段(「pointerdown 落在 table outer 外 → clear selection + range」,2026-05-12 起的既有行為)、
 *        `components/DataTable/data-table.spec.md`「試算表模式」段表下第一條(滑鼠按在本表以外 = 清掉;用 Tab 離開 = 保留)。
 *        2026-12-22 起同一份 harness 另量兩件「使用者做了一件不相干的事,表格不可以把他剛做的丟掉」(不另開一支閘):
 *        (S)選取只在列被篩掉(或資料裡沒有了)時清 —— 收合父列、換頁、展開回來都不清(data-table.spec.md「六、Selection × filter / sort 互動」、「L5:分頁」Selection 交互);
 *        (H)格子內容自己改高(展開明細、圖片晚載入、多行輸入框打字;不經過表格 render)→ 同一列左 / 中 / 右各區照樣等高,收起來跟著變矮,
 *        而且平常不多量(data-table.spec.md「三、三區域架構」三區等高);
 *        (P)捲到一半的表格藏起來(分頁籤 / 收合區塊切走)再打開 → 橫向、直向都停在原處(data-table.spec.md「三、三區域架構」代理捲軸那一段);
 *        (K)單選格的清單開著按 Tab / Shift+Tab → 每次都到原來位置的下一站 / 上一站;格子裡放單選鈕群組 / 分段控制,Shift+Tab 走得出去;列上的選單開著按 Tab / Shift+Tab,到的那一站跟關著時一樣(data-table.spec.md「A11y 預設」);
 *        (F)產品呼叫過 `focusCell` 之後換表格尺寸,不把焦點從別處搶回來(一次請求只放一次焦點);
 *        (Q)有列尾操作、填滿高度、釘選欄放不下的表藏起來再打開 → 位置、高度、釘選欄數都不變(同(P));
 *        (D)拖列、拖欄到邊緣時自動捲動的範圍與速度(data-table.spec.md「Row drag」);
 *        (E)網址格打完字按 Tab 離開 = 存檔,跟文字格一樣(data-table.spec.md「A11y 預設」編輯的 Tab);
 *            停在格上或正在編輯時產品換資料:出現錯誤、變成不能改、換到釘選區 → 焦點還在那一格;那一列拿掉、編輯到一半那一格變成不能改 = 取消編輯,打的字不送出;焦點在對話框裡 → 不動它(E-error-keeps-focus 等十一列,data-table.spec.md「Inline Edit」);
 *        (W)字打到一半,列數過虛擬捲動門檻、高度上限有變沒有(反過來也是)→ 接著打、按 Enter,存進去的是打的那幾個字(就地編輯、試算表各一);
 *        有分頁的表資料晚到、篩到 0 筆再回來 → 表格還是同一個元素、外面排的間距不變(表格自己寫的外距照樣跟外層的合併、自己寫的高照樣有效)、空著時照樣被格線拉滿、撐滿高度時外框壓矮再放高會長回來、剛掛上的第一格就在外框裡;
 *        沒資料、載入中時產品寫什麼 class、外層怎麼排,都跟沒開分頁的同一張表一樣(每種寫法只算一次;BL-1370);字打到一半開、關分頁 / 列拖曳 / 欄位重排 → 先照舊的畫、存進去的是整串,
 *        編輯結束才換,換的同一刻焦點就在剛編輯的那一格、沒有一格落在頁面;執行中打開分頁照產品給的每頁筆數與起始頁,使用者選過的留著(BL-1364);換完焦點跟著同一筆資料,那一筆不在這一頁就停在表格(BL-1347);在分頁列上的留在同一顆(BL-1358)。
 *        (B)橫捲之後進編輯:釘選欄的格不動、中間欄被蓋住的格整格讓出來(data-table.spec.md「捲軸」)。
 *   紅: 任一列不符 → 逐列點名 exit 1。`--selftest` 在 DS 原始碼上各造回一個根因突變(MUTANTS),每個突變必須**剛好**紅它負責的那幾列,
 *        契約列每一條都要被某個突變弄紅過。`--root=<修改前的整棵原始碼>` = 天然對照組(108a736f 基準樹:三條「另一張表」列紅,其餘綠)。
 *   綠: 現行原始碼每列都量到且符合;對照列(點頁面空白清掉、Shift+點本表延伸區間 —— 修前就對)在現行原始碼與每個突變上都綠 ——
 *        證明量具看得到「清掉」也看得到「區間長大」,紅燈不是量具壞了。
 *        harness 載不起來 / 格找不到或被蓋住 / 區間沒建起來 / 等不到靜止 = 儀器失效(INSTRUMENT-FAIL,exit 1),不得讀成通過(M37:沒量到 ≠ 沒發生)。
 *   註: 2026-11-03 新增(n2 同族掃 / 交接稽核 G-18)。根因:點外清除寫成 `!target.closest('[data-data-table-outer]')` ——
 *        「按在**任何一張**表的外框裡」被當成「按在本表裡」,於是同一頁兩張試算表時,點另一張表的格,本表的區間底色與游標都留著
 *        (點頁面空白卻會清掉,同一條規則兩種結果);表格放在另一張表的格子裡時,點外層表格也不清。與 SelectMenu / InlineEdit 的
 *        「任何一層浮層 = 自己的」(overlay-nested-dismiss,同日)同一個形狀:用「同一類容器的任何一個」代替「這一個」(M37)。
 *
 * ── 判定表(列名 = <種類>-<哪張表>-<動作>)──
 *   T-a-range-click-b      台北倉表選出 2×2 區間 → 點桃園倉表的格 → 台北倉區間 0 格、沒有游標;桃園倉游標在被點的格(儀器)
 *   T-b-range-click-a      反過來:桃園倉選區間 → 點台北倉的格 → 桃園倉清掉
 *   T-inner-range-click-outer  出貨單表第 1 列的格子裡裝著零件表:零件表選區間 → 點出貨單表第 2 列的格 → 零件表清掉
 *   C-a-range-click-blank  [對照] 台北倉選區間 → 點頁面標題空白處 → 清掉(修前就對;證明量具看得到「清掉」)
 *   C-a-shift-extend       [對照] 台北倉選區間 → Shift+點台北倉第 3 列 → 區間延伸成 3×2(按在本表上不是外面;證明量具看得到「區間長大」)
 *   X-shift-click-no-text    點台北倉第 1 列品名 → Shift+點第 3 列品名 → 三格範圍,瀏覽器沒有同時反白文字(2026-12-23)
 *   X-shift-click-focus      格游標還在、焦點在表外 → Shift+點格 → 範圍延伸、焦點回到表格(方向鍵接得上)
 *   C-plain-text-drag        [對照] 一般表格按著拖過一格的字 → 選得到那一格的字、Shift+點另一格 → 選字照瀏覽器延伸(可以複製)
 *   S-collapse-keeps-child   勾一個子任務 → 收合父列 → 選取還在(再展開,勾選框還是勾著)
 *   S-page-keeps-selection   第 1 頁勾一列 → 換到第 2 頁再勾一列 → 兩列都還選著
 *   S-filter-clears          勾兩列 → 篩選把其中一列篩掉 → 只剩看得到的那一列
 *   S-filter-clears-child    勾一個子任務、父列收合著 → 篩選把那個子任務篩掉 → 清掉(收合不是護身符)
 *   H-pinned-expand          釘選左右欄:格子裡展開明細 → 那一列三區等高、下一列的上緣也對齊
 *   H-pinned-collapse        再收起來 → 三區等高,而且縮回展開前的高
 *   H-select-image           可勾選:圖片晚載入 → 勾選欄跟著長高
 *   H-actions-typing         列尾操作 + 列把手:多行輸入框打字變高 → 操作欄跟著長高,刪字縮回
 *   H-no-page-error          左右兩區同一列都展開過、再收起一邊 → 頁面沒有多丟「ResizeObserver loop」錯誤
 *   H-idle-cost              加一列 = 剛好重量一次(同修前),內容沒變時不重量;內容連續長高 10 個影格 → 重量不超過 10 次
 *   H-open-tall              一打開就展開著的列,之後收起、第一趟或第二趟剛量完就自己收起(先畫骨架、馬上換成內容)→ 各區都縮回標準列高
 *   H-error-while-open       格子裡展開著時出現錯誤訊息(內容盒換成另一個元素)→ 收起後各區都縮回有錯誤訊息那一列該有的高
 *   H-cells-back             格子裡展開著時那一欄藏起來再放回、換到左邊釘選再換回 → 收起後各區都縮回
 *   H-font-once              「字型載完」的通知比換好的排版先到(同一個影格裡列長高、接著發通知)→ 每張表只重量一次、三區等高
 *   H-virtual-expand         虛擬捲動(80 列、左右釘選、勾選欄、列尾操作):中間、左邊各展開一次 → 那一列各區都跟著長高,收起都縮回
 *   H-virtual-return         虛擬捲動、展開狀態放在格子外面:捲遠再捲回來還展開著、之後收起,或捲遠時就在外面收起 → 各區都縮回標準列高
 *   H-virtual-scroll-back    虛擬捲動:展開 → 捲遠到那一列卸下 → 捲回來(明細已收掉)→ 各區都是原本的高,而且畫出來之前就量好:不先用長高後的高畫一格、再整表重量
 *   H-virtual-idle           虛擬捲動:一路捲過 60 列 → 只量新掛上的列,全部重量 0 次
 *   H-edit-backspace         換行欄編輯時打了幾行又刪掉、有錯誤訊息的格進編輯(訊息收起)→ 還在編輯時各區就縮回
 *   H-edit-escape            換行欄編輯時把列撐高 → 按 Esc → 各區都縮回編輯前的高
 *   H-moved-delete           虛擬捲動、列有高有矮,捲到中間 → 刪掉上面的一列 → 看得到的每一列都接著上一列,沒有疊到、沒有空一塊
 *   H-moved-insert           同上 → 在最上面插一列
 *   H-moved-sort             同上 → 依數量排序
 *   P-hide-keeps-x           橫捲 200、直捲 100 → 藏起來 → 打開 → 橫向還在 200,橫向捲軸也在 200
 *   P-hide-keeps-y           同上 → 藏著時列高總和不變、直向還在 100
 *   P-hide-mid-scroll        剛捲 1200 就藏起來(還沒判定停住)→ 打開 → 看得到的每一段都是內容,沒有停在灰色佔位;而且是那個位置該有的幾列(2026-12-28)
 *   P-first-frame-rows       藏起來 → 打開 → 真正畫出來的第一格就有列,沒有一段停在灰色佔位(2026-12-26);而且是原來那幾列,沒有拆掉重掛(2026-12-28)
 *   P-first-frame-at-once    捲的同一刻就藏、停住的判定還沒到就打開 → 真正畫出來的第一格就有列(BL-1369),而且是那個位置該有的幾列(2026-12-28)
 *   P-first-frame-mid-fling  連續快捲(每個畫面更新都超過一個可視高,正在分批補列)途中藏一下就打開 → 真正畫出來的第一格就有列(BL-1369),而且是那個位置該有的幾列(2026-12-28)
 *   P-first-frame-width      藏著時換寬度 → 打開 → 第一格的欄寬、列、捲軸就跟停下後一樣
 *   E-url-tab-commits        網址格(原本有網址)按鉛筆進編輯 → 打新網址 → Tab → 存進去的是新網址
 *   C-text-tab-commits       [對照] 同一張表的文字格照樣做 → 存進去(修前就對;證明量具看得到「存了」)
 *   Q-actions-grow           藏著時列數變多、變成虛擬捲動 → 打開 → 操作欄的表頭沒有先變窄(2026-12-26)
 *   Q-handle-stays / -follows 列首把手畫著 → 藏 → 打開 → 第一格就在自己那一列旁;藏著時列往下移也一樣
 *   D-row-edges / -sides     拖列停在上下左右 → 每一下捲多少照公式,上下從表身算起(2026-12-25;修前從捲動盒頂端算,往上只剩四成)
 *   D-column-sideways-only   拖欄 → 只捲左右(修前指標在表頭上,整張表一直往上跑)
 *   D-pinned-order           在釘選欄之間換順序 → 中間那一塊的橫向位置不動
 *   D-outer-first / D-stops  外層頁面要捲時表不動;放開、取消、拿掉都停下來
 *   Q-hide-dense-first       藏著時換密度、改寬 → 再打開 → 第一格的列就在停下後的位置(換行、釘欄、短表、單行)
 *   Q-hide-swap-first        釘了欄的換行表,藏著時換內容 → 再打開 → 第一格三區就一樣高(資料一開始就有、晚到)
 *   Q-hide-width-quiet / Q-width-ground  藏著改寬再打開,頁面不多丟錯誤;底色跟著容器的寬換的表,每次改寬底色都對(BL-1399)
 *   W-paged-outside / -focus-ring / -first-frame / -above  沒有分頁列時:跟沒開分頁的同一張表逐項比、焦點框;剛掛上的第一格;下面接一張撐滿高度的表(BL-1370)
 *   G-*                      試算表浮層開著點別格、按鉛筆只剩一個框、Ctrl+A(有格游標、大寫鎖定)、擴到全部跳過不能選的列、載入中底邊一條線、篩選列箭頭同色(2026-12-27 發版前稽核)
 *   (K)(F)(Q)(D)(B)(G)與這四條的列與突變在檔尾 SOURCE_ROWS / SOURCE_MUTANTS(共用跑法 lib/ds-source-rows.mjs)
 *
 * ── 突變 → 該紅的列(--selftest;MUTANTS 是單一來源)──
 *   清選取改回比「此刻畫出來的列」(分頁後、收合後;修前的寫法)→ S-collapse-keeps-child / S-page-keeps-selection
 *   篩選時完全不清 → S-filter-clears / S-filter-clears-child
 *   列容器只認寬變(2026-12-14 → 12-24 的寫法)→ H-pinned-expand / H-select-image / H-actions-typing
 *   回呼裡當場觀察新的內容盒 → H-no-page-error
 *   不看長高過的列裡的內容盒 → H-pinned-collapse / H-actions-typing / H-virtual-expand / H-open-tall / H-error-while-open / H-cells-back / H-virtual-return
 *   列容器高一變就重量(不先比各區齊不齊)→ H-idle-cost
 *   內容盒的高等觀察者送來才記,不在量列高那一刻讀(2026-12-27 前的寫法)→ H-open-tall / H-virtual-return / H-cells-back
 *   長高過的列只在第一次重量時記內容盒,之後換了元素不知道(2026-12-27 前的寫法)→ H-error-while-open / H-cells-back
 *   只在離開編輯時重量那一列(2026-12-27 前的寫法)→ H-edit-backspace
 *   虛擬捲動時不看掛著的列(2026-12-25 前的寫法)→ H-virtual-expand / H-virtual-return
 *   自己長高的列捲走之後不交回高 → H-virtual-scroll-back
 *   捲回來的列不接著看(2026-12-27 前的寫法)→ H-virtual-return
 *   虛擬捲動時列一掛上就重量,不先比寫回的高 → H-virtual-idle / H-virtual-scroll-back(那一列 2026-12-27 起也要求捲回來全部重量 0 次)
 *   離開編輯不重量(2026-12-25 前的寫法)→ H-edit-escape
 *   虛擬化器照「第幾列」記列高(它的預設)→ H-moved-delete / H-moved-insert / H-moved-sort
 *   「字型載完」量過之後不等寫回畫面(2026-12-24 的寫法)→ H-font-once
 *   藏著時照樣量寬、把橫向夾回最左邊(2026-12-14 → 12-24 的寫法)→ P-hide-keeps-x
 *   藏著時把每一列量成 0 高、位置也讀成 0 → P-hide-keeps-y / P-hide-mid-scroll / P-first-frame-rows / P-first-frame-width / P-first-frame-at-once / P-first-frame-mid-fling
 *   再打開時不對捲動位置 → P-first-frame-at-once
 *   再打開時不對捲動位置,藏著時讀到的 0 也照收(2026-12-25 前兩條都沒有)→ P-hide-mid-scroll / P-first-frame-at-once
 *   再打開時分批補列照舊從頭等 60ms(修前)→ P-first-frame-mid-fling
 *   藏著時虛擬捲動照量到的 0 高算(修前)→ P-first-frame-rows;表頭的操作欄由 Q-actions-keep-width 判
 *   再出現時等下一格才改(修前)→ P-first-frame-width
 *   網址格不回報正在打的字(修前的寫法)→ E-url-tab-commits
 *   點外清除回到「按在任何一張表的外框裡都不是外面」(修前的寫法)→ T-a-range-click-b / T-b-range-click-a / T-inner-range-click-outer
 *   Shift+點格不擋瀏覽器的延伸選字(修前的寫法)→ X-shift-click-no-text
 *   擋了延伸選字卻沒把焦點交回表格 → X-shift-click-focus
 *   (反方向的錯 ——「不看按在哪、一律清」—— 不列突變:那樣連本表 Shift+點都會被清,每一列「建區間」那一步就建不起來,
 *    整支閘以 INSTRUMENT-FAIL 紅,不會綠;2026-11-03 實測過一次,訊息「a 表的 2×2 區間沒建起來:{"range":0,"cursor":true}」)
 *
 * 用法:
 *   node scripts/gates/browser/data-table-click-outside-invariant.mjs                判定(現行原始碼)
 *   node scripts/gates/browser/data-table-click-outside-invariant.mjs --selftest     對照組(全部單一根因突變)
 *   node scripts/gates/browser/data-table-click-outside-invariant.mjs --selftest --shard=<k>/<n>   CI matrix 用:只跑第 k 片的突變;基準只在第 1 片(見 SHARD)
 *   node scripts/gates/browser/data-table-click-outside-invariant.mjs --shard=<k>/<n>              判定拆成 n 趟,合起來 = 全部的列(見 JUDGE_BODY)
 *   node scripts/gates/browser/data-table-click-outside-invariant.mjs --selftest --lanes=<n>       同時開幾個瀏覽器(見 LANES)
 *   node scripts/gates/browser/data-table-click-outside-invariant.mjs --root=<dir>   改量另一棵原始碼(例:修改前的基準樹)
 *   node scripts/gates/browser/data-table-click-outside-invariant.mjs --shot=<dir>   另存每列動作後的畫面(前後圖用;不影響判定)
 */
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { INSTRUMENT_FAIL_MARKER, launchBrowserOrSkip, parkPointer, installPendingTimerLedger, untilSettled } from '../../lib/launch-browser.mjs'
import { PageException, pageExceptionControl, productLine, watchPage } from '../../lib/page-exceptions.mjs'
import {
  EXPECTED_CHANGE_CAP_MS,
  InstrumentError,
  REACT19_STRICT,
  REACT19_TEMPLATE,
  REPO_ROOT,
  WAIT_CAP_MS,
  bundleDsHarness,
  compileDsCss,
  makeDriver,
  mountHarness,
  mutantFor,
  replaceOnce,
  resolveSourceRoot,
  shardFromArgs,
} from '../../lib/ds-source-harness.mjs'
import { DEFAULT_BROWSER_LANES, lanesFromArgs, pageLanes, runLanes } from '../../lib/browser-lanes.mjs'
import { rowsOfMutant, runSourceRows, sourceMutantShards, traceMove } from '../../lib/ds-source-rows.mjs'
import { sourceRowsControl } from '../../lib/ds-source-rows-control.mjs'
import { holdExit } from '../../lib/key-in-gap.mjs'
import { PNG } from 'pngjs'

const SELFTEST = process.argv.includes('--selftest')
/**
 * `--shard=<k>/<n>`(CI matrix 用):每片只跑分到的突變(每個突變仍量全部列,紅的列必須剛好等於 expectRed);基準(一趟完整判定)、突變對契約列的靜態覆蓋
 * 只在第 1 片(只有一片時第 0 片)跑。(K)(Q)原始碼段的突變也平分給第 1 片以後(sourceMutantShards 把第 1 片那一趟現行原始碼算進去);2026-12-27 前整段壓在第 1 片,四十幾個突變,那一格 20.7 分(BL-1450)。突變不分給第 0 片:那一格最滿(同格別支的基準也在那裡,2026-12-25 CI 19.9 分)。
 * 2026-12-25 前整支塞在第 1 片:列與突變加到二十趟,那一格跑滿 25 分被取消。分片由閘自己依 k 判斷(不在 workflow 寫 `if: matrix.shard == …`:
 * 格數改了那種條件會讓步驟全被略過);matrix 必須剛好涵蓋 0..n−1,由 ci-workflow-scope.test.mjs 驗。不給 = 全跑。
 */
const SHARD = shardFromArgs()
const OWNER = !SHARD || SHARD.k === 1 % SHARD.n
if (SELFTEST && SHARD && SHARD.n > 1 && SHARD.k === 0) { console.log(`· data-table-click-outside:分片 ${SHARD.k}/${SHARD.n} 不跑(基準在第 1 片,突變分在第 1 片以後)`); process.exit(0) }
/**
 * `--lanes=<n>`:基準與每個突變彼此獨立,分給幾個瀏覽器同時做(每條線一個瀏覽器);印的順序跟一件一件跑時相同。
 * 對照組預設核心數的兩倍、最多 8:幾乎都在等版面靜止,開 4 個時四顆核心多半只用到一顆(2026-12-30 量的)。判定預設照核心數、最多 4。
 */
const LANES = lanesFromArgs(process.argv, DEFAULT_BROWSER_LANES * (SELFTEST ? 2 : 1))
/**
 * `--plan`(配 `--selftest --shard`):只印每個突變分到第幾片就結束,不開瀏覽器。scripts/tests/lib/test-browser-lanes.mjs 用它守「分法不看這台開幾個瀏覽器」;
 * `--plan=by-lanes` 是它的對照組,故意照開幾個瀏覽器分。
 */
const PLAN_ONLY = process.argv.find((a) => a === '--plan' || a === '--plan=by-lanes')
/**
 * 本體(MUTANTS)跑在第 1 到第幾片。每個突變都要把整張表走一趟,各條 lane 並行:一片放一個跟放滿一樣久,所以一片放 PLAN_LANES 趟(含基準),
 * 其餘的片只跑原始碼段。2026-12-29 前每一片都分,格數再多每格也都付一整趟。
 * 分片只看固定的 PLAN_LANES,不看這台實際開幾條(LANES 跟著核心數走):各片在不同的機器上跑,分法不一樣就會有突變沒人跑、又全綠。
 */
const PLAN_LANES = PLAN_ONLY === '--plan=by-lanes' ? LANES : 8, DT_BODY_PASSES = PLAN_LANES, BODY_SECS = 230
const bodyShardCount = (n) => Math.min(n - 1, Math.ceil((MUTANTS.length + 1) / DT_BODY_PASSES))
/** 第 i 個突變在哪一片:從第 2 片起輪,最後才輪到帶基準的第 1 片 */
const shardOfMutant = (i, n) => (n === 1 ? 0 : 1 + ((i + 1) % bodyShardCount(n)))
/** 這一片不跑本體(判定不在此列) */
const noBody = () => SELFTEST && !!SHARD && SHARD.n > 1 && SHARD.k > bodyShardCount(SHARD.n)
const SHOT_DIR = process.argv.find((a) => a.startsWith('--shot='))?.slice('--shot='.length)
/** 「應該清掉 / 應該變成」的列最多等多久(成立就提早往下;慢機器上晚到也不會誤紅 —— M32 第四題) */
const GRACE_MS = EXPECTED_CHANGE_CAP_MS
const SOURCE_ROOT = resolveSourceRoot()
const CLICK_OUTSIDE_ANCHOR = /if \(!tableRef\.current\?\.contains\(target\)\) \{/
const DATA_TABLE = 'components/DataTable/data-table.tsx'
/** 量到真高時不當場把下面的列推開。弄的是「位置晚一格」的突變都要連這個一起關,不然少寫的位置當場就補回來、紅不了 */
const PUSH_LATE = (src) => replaceOnce(src, /(\n    onChange: \(_, sync\) => \{\n(?:(?!\n    \}).)*?\n      const S = shellRef\.current)\n      placeGrownRows\(\)\n/s, '$1\n')
/** 量到列高時不先看捲動盒是不是已經被別人搬走(0.1.0-beta.170 起會看,而且當場補發捲動通知)。弄的是「位置被夾走、虛擬化器還不知道」的突變要連這個一起關,不然那一下當場就被救回來、紅不了 */
const ADJUST_BLIND = (src) => replaceOnce(src, /\n {8}if \(size > 0 && box\?\.clientHeight && !changed && [^\n]*\{\n[\s\S]*?\n {8}\}(?=\n {8}return size\n)/, '')
const DRAG_SCROLL = 'lib/drag-auto-scroll.ts'
const FILTERED_IDS_ANCHOR = /\(\) => filteredFlatRows\.map\(r => r\.id\), \[filteredFlatRows\]/
const FILTER_CLEAR_ANCHOR = /if \(!enabled \|\| preserveSelectionOnFilter\) return/
const SCROLLBAR_FILM = 'components/DataTable/lib/scrollbar-film.tsx'
const ROW_HEIGHT_WATCH = 'components/DataTable/lib/row-height-watch.ts'
const LANES_ANCHOR = / && !lanesLevel\(container\)\) stale = true/
/** 網址格編輯中 = 文字格的編輯器(BL-1275);草稿由 props 一路帶下去,突變只在網址格這一處把它拿掉 */
const URL_DRAFT_ANCHOR = /return <TextEditor \{\.\.\.props\} \/>/

const FRAME_ANCHOR = /const \{ pagination, enableRowDrag, enableColumnReorder \} = tableFrame/
/** 再打開時對捲動位置的那一行拿掉 */
const noOffsetSync = (src) => replaceOnce(src, /if \(known != null && Math\.abs\(known - body\.scrollTop\) > 1\) body\.dispatchEvent\(new Event\('scroll'\)\)/, '')
/** 藏著時讀到的 0 照收,不沿用藏之前的位置 */
const zeroOffset = (src) => replaceOnce(src, /box\?\.clientHeight \? box\.scrollTop : S\.lastOffset \?\? 0/, 'box?.scrollTop ?? 0')
const zeroCounts = (src) => replaceOnce(zeroOffset(src), /instance\.scrollElement\?\.clientHeight \? offset : instance\.scrollOffset \?\? 0/, 'offset')
const MUTANTS = [
  ...[['pagination', 'wantedPagination', 'W-toggle-pagination', '分頁', 'W-toggle-elsewhere'], ['enableRowDrag', 'wantsRowDrag', 'W-toggle-row-drag', '列拖曳'], ['enableColumnReorder', 'wantsColumnReorder', 'W-toggle-column-reorder', '欄位重排']].map(([key, wanted, red, name, ...also]) => ({
    id: `${red.slice(2)}-while-editing`,
    what: `開、關${name}不等編輯結束:整張表當場重新掛上(BL-1347 修前)`,
    file: 'components/DataTable/data-table.tsx',
    expectRed: [red, ...also],
    apply: (src) => replaceOnce(src, FRAME_ANCHOR, `const { pagination, enableRowDrag, enableColumnReorder } = { ...tableFrame, ${key}: ${wanted} }`),
  })),
  {
    id: 'focus-lost-with-whole-table',
    what: '整張表重新掛上時不把焦點接回來:編輯結束時點到的那一顆換掉了,焦點掉到頁面',
    file: 'components/DataTable/data-table.tsx',
    expectRed: ['W-toggle-pagination', 'W-toggle-row-drag', 'W-toggle-column-reorder', 'W-toggle-record', 'W-toggle-pager', 'W-toggle-elsewhere', 'W-toggle-at-once'],
    apply: (src) => replaceOnce(src, / \|\| drawn\.frame !== frame(?= \|\| drawn\.shownColumns)/, ''),
  },
  {
    id: 'focus-follows-row-number',
    what: '換完認第幾列、不認那一筆:第 2 頁關掉分頁,焦點跑到別筆上',
    file: 'components/DataTable/data-table-removal-focus.ts',
    expectRed: ['W-toggle-record'],
    apply: (src) => replaceOnce(src, /`\[data-cell-id="\$\{attrValue\(el\.dataset\.cellId \?\? ''\)\}"\]`/, '`[data-row-index="${rowIndex}"] ${slotSelectorOf(el)}`'),
  },
  {
    id: 'focus-pager-to-table',
    what: '分頁列一起重新掛上時不接回同一顆,一律退到表格(BL-1358 修前)',
    file: 'components/DataTable/data-table-removal-focus.ts',
    expectRed: ['W-toggle-pager'],
    apply: (src) => replaceOnce(src, /if \(to\) handFocusTo\(to, \{ preventScroll \}\)\n {6}else toTable\(now\)/, 'toTable(now)'),
  },
  {
    id: 'focus-pager-no-current-page',
    what: '分頁列一起重新掛上、那一頁不在了:不到目前頁(BL-1358)',
    file: 'components/DataTable/data-table-removal-focus.ts',
    expectRed: ['W-toggle-pager'],
    apply: (src) => replaceOnce(src, / \?\? controls\.find\(\(el\) => el\.getAttribute\('aria-current'\) === 'page'\)/, ''),
  },
  {
    id: 'focus-no-table-fallback',
    what: '同一顆不在了就不接:那一筆在別頁時焦點掉到頁面',
    file: 'components/DataTable/data-table-removal-focus.ts',
    expectRed: ['W-toggle-elsewhere', 'W-toggle-at-once'], // 編輯器收掉後,格裡同一個位置也不是同一顆,一樣走這一行
    apply: (src) => replaceOnce(src, /\n    handFocusTo\(to, \{ preventScroll: [^\n]*/, ''),
  },
  {
    id: 'focus-table-not-cell',
    what: '編輯結束、整張表重新掛上時不問那一格登記的落點,一律退到表格:焦點離開剛編輯的那一格',
    file: 'components/DataTable/data-table-removal-focus.ts',
    expectRed: ['W-toggle-at-once'],
    apply: (src) => replaceOnce(src, /: claimedLanding\(cell\) \?\? focusable/, ': focusable'),
  },
  {
    id: 'focus-table-one-frame-late',
    what: '編輯結束、整張表重新掛上後等下一格才接(修前):中間那一格焦點在頁面',
    file: 'components/DataTable/data-table-removal-focus.ts',
    expectRed: ['W-toggle-at-once'],
    apply: (src) => replaceOnce(src, /\n    (handFocusTo\(to, \{ preventScroll: [^\n]*)/, '\n    requestAnimationFrame(() => { if (isLost(now)) $1 })'),
  },
  {
    id: 'scroll-providers-only-virtual',
    what: '列容器外那三層只在虛擬捲動時才包:過門檻那一刻每一列都重掛(BL-1347 修前)',
    file: 'components/DataTable/data-table.tsx',
    expectRed: ['W-inline-draft', 'W-sheet-draft'],
    apply: (src) => replaceOnce(src, /return (<RowScrollMountFullContext\.Provider value=\{rowMountFullRef\}>)/, 'return !useVirtual ? body : $1'),
  },
  {
    id: 'row-gate-only-virtual',
    what: '每一列外那一層只在虛擬捲動時才包',
    file: 'components/DataTable/data-table.tsx',
    expectRed: ['W-inline-draft', 'W-sheet-draft'],
    apply: (src) => replaceOnce(src, /(?<=kept\.el = )(?=<RowScrollGate key=\{row\.id\})/, 'top === undefined ? kept.draw(place) : '),
  },
  {
    id: 'row-wrapped-again',
    what: '每一列外面又多包一層盒子(BL-1418 修前;只包列高不會變的表 —— 會變的表量列高時直接找面板底下的列,整支會先量不成)',
    file: 'components/DataTable/data-table.tsx',
    expectRed: ['W-one-box-per-row'],
    apply: (src) => replaceOnce(src, /\{\[\.\.\.out\.values\(\)\]\}/, '{[...out].map(([i, el]) => rowsMayGrow ? el : <div key={rows[i].id} role="presentation">{el}</div>)}'),
  },
  {
    id: 'kept-row-keeps-old-top',
    what: '沿用的列不跟著換位置、量到真高時也不當場推開(placeGrownRows 會把它補回來):上面的列長高,下面的列停在原處被壓住(只弄列高不會變的表;會變的表一打開就疊在一起,別的列量不成)',
    file: 'components/DataTable/data-table.tsx',
    expectRed: ['W-rows-stay-stacked'],
    apply: (src) => replaceOnce(replaceOnce(src, /!sameDeps\(kept\.place, place\)/, '!sameDeps(rowsMayGrow ? kept.place : kept.place?.slice(1), rowsMayGrow ? place : place.slice(1))'), /(!shellRef\.current\.resized \|\| !useVirtual)\) return/, '$1 || !rowsMayGrow) return'),
  },
  {
    id: 'virtual-starts-empty',
    what: '剛變成虛擬捲動時不給捲動盒的高:那一次重畫一列都不畫',
    file: 'components/DataTable/data-table.tsx',
    expectRed: ['W-inline-draft', 'W-sheet-draft'],
    apply: (src) => replaceOnce(src, /initialRect: \{ width: 0, get height\(\) \{[^\n]*\n/, '\n'),
  },
  {
    id: 'page-size-from-first-mount',
    what: '執行中才打開分頁,每頁筆數用表格第一次掛上時的(20)(BL-1364 修前)',
    file: 'components/DataTable/data-table.tsx',
    expectRed: ['W-page-size-on-open', 'W-default-page-on-open'],
    apply: (src) => replaceOnce(src, /setOpened\(\{ paged: paginationEnabled, opts: paginationOpts \}\)/, 'setOpened({ ...opened, paged: paginationEnabled })'),
  },
  {
    id: 'reopen-drops-picked-page-size',
    what: '關掉分頁再打開,使用者選的每頁筆數變回產品給的',
    file: 'components/DataTable/data-table.tsx',
    expectRed: ['W-picked-stays'],
    apply: (src) => replaceOnce(src, /if \(opened\.paged !== paginationEnabled\) /, '$&setPickedPageSize(undefined), '),
  },
  {
    id: 'default-page-from-first-mount',
    what: '執行中才打開分頁,停在第 1 頁,不照產品給的 defaultPage',
    file: 'components/DataTable/data-table.tsx',
    expectRed: ['W-default-page-on-open'],
    apply: (src) => replaceOnce(src, / \?\? opened\.opts\?\.defaultPage/, ''),
  },
  {
    id: 'pagination-frame-has-box',
    what: '分頁列不在時外面那一層有自己的盒子:外層排的是它,空著的表不再被格線拉滿;它的框隔開裡外的外距,24 變 49',
    expectRed: ['W-paged-own-margin', 'W-paged-spacing'],
    file: 'components/DataTable/data-table.tsx',
    apply: (src) => replaceOnce(src, /style: \{ background: 'none', [^\n]*name\.startsWith\('--'\)\)\) \}/, "style: { display: 'block' }"),
  },
  {
    id: 'pagination-frame-without-product-class',
    what: '產品的 class 沒有寫在外面那一層:表格拿到的是那一層的空白值,自己寫的外距、固定高都不見',
    file: 'components/DataTable/data-table.tsx',
    expectRed: ['W-paged-own-margin', 'W-paged-own-height'],
    apply: (src) => replaceOnce(src, /(\{ 'data-dt-solo': '', className: cn\('relative isolate [^\n]*?), className\)/, '$1)'),
  },
  {
    id: 'pagination-frame-drops-result',
    what: '外面那一層算好的結果沒有交給表格:沒有盒子的那一層收走外層用 margin 排的間距,載入中、沒資料時變 0,資料到了又跳回來(BL-1347)',
    expectRed: ['W-paged-spacing'],
    css: (style) => replaceOnce(replaceOnce(style, /:where\(\[data-dt-solo\] > \*\) \{[^}]*\}/, ''), /\[data-dt-solo\] > \* \{\s*all: inherit;\s*\}/, ''),
  },
  {
    id: 'pagination-frame-measured-as-slot',
    what: '量撐滿高度時量到只包著表格的那一層:它沒有盒子,高是 0,表格整個縮掉',
    file: 'components/DataTable/data-table.tsx',
    expectRed: ['W-paged-fill'],
    apply: (src) => replaceOnce(src, /while \(el && getComputedStyle\(el\)\.display === 'contents'\) el = el\.parentElement/, ''),
  },
  {
    id: 'pagination-frame-comes-and-goes',
    what: '分頁列在才有外面那一層:資料晚到、篩到 0 筆時整張表換掉',
    file: 'components/DataTable/data-table.tsx',
    expectRed: ['W-paged-same-table'],
    apply: (src) => replaceOnce(src, /const composedContent = paginationEnabled \?/, 'const composedContent = paginationBar ?'),
  },
  {
    id: 'watch-rows-from-table-mount',
    what: '看列高的那一支寫回表格自己的 effect:列容器不在時就結束,晚出現、整個換掉之後沒人看(BL-1343 修前)',
    file: 'components/DataTable/data-table.tsx',
    expectRed: ['H-late-rows', 'H-empty-and-back', 'H-virtual-toggle', 'H-open-tall', 'H-error-while-open', 'H-cells-back', 'H-virtual-return'],
    apply: (src) => replaceOnce(replaceOnce(src, /\n\s*<WhileMounted start=\{watchRowsContainer\} \/>/, ''), /(  \}, \[rowsMayGrow, multiRegion, syncSharedRowHeights\]\)\n)/, '$1  React.useEffect(watchRowsContainer, [watchRowsContainer])\n'),
  },
  {
    id: 'any-table-outer',
    what: '點外清除回到「按在任何一張表的外框裡都不是外面」(2026-05-12 → 2026-11-03 的寫法)',
    file: 'components/DataTable/data-table.tsx',
    expectRed: ['T-a-range-click-b', 'T-b-range-click-a', 'T-inner-range-click-outer'],
    apply: (src) => replaceOnce(src, CLICK_OUTSIDE_ANCHOR, "if (!target.closest('[data-data-table-outer]')) {"),
  },
  {
    id: 'selection-follows-rendered-rows',
    what: '清選取比的是「此刻畫出來的列」(分頁後、收合後;2026-12-22 前的寫法)',
    file: DATA_TABLE,
    expectRed: ['S-collapse-keeps-child', 'S-page-keeps-selection'],
    apply: (src) => replaceOnce(src, FILTERED_IDS_ANCHOR, '() => rows.map(r => r.id), [rows]'),
  },
  {
    id: 'selection-ignores-filter',
    what: '篩選時完全不清選取(把上一條修過頭)',
    file: DATA_TABLE,
    expectRed: ['S-filter-clears', 'S-filter-clears-child'],
    apply: (src) => replaceOnce(src, FILTER_CLEAR_ANCHOR, 'if (enabled || !enabled) return'),
  },
  {
    id: 'row-height-width-only',
    what: '列容器只認寬變,格子內容自己長高不重量(2026-12-14 → 12-24 的寫法)',
    file: ROW_HEIGHT_WATCH,
    expectRed: ['H-pinned-expand', 'H-select-image', 'H-actions-typing', 'H-late-rows', 'H-empty-and-back'],
    apply: (src) => replaceOnce(src, LANES_ANCHOR, ' && false) stale = true'),
  },
  {
    id: 'row-height-never-shrinks',
    what: '不看長高過的列裡的內容盒:收起來之後列停在長高後的高',
    file: ROW_HEIGHT_WATCH,
    expectRed: ['H-pinned-collapse', 'H-actions-typing', 'H-virtual-expand', 'H-open-tall', 'H-error-while-open', 'H-cells-back', 'H-virtual-return'],
    apply: (src) => replaceOnce(src, /\n\s+if \(!stopped && box\.isConnected\) ro\.observe\(box\)/, ''),
  },
  {
    id: 'row-height-box-read-late',
    what: '內容盒的高等觀察者送來才記,不在量列高那一刻讀:剛量完就自己收矮的列停在高的(2026-12-27 前的寫法)',
    file: ROW_HEIGHT_WATCH,
    expectRed: ['H-open-tall', 'H-virtual-return', 'H-cells-back'],
    apply: (src) => replaceOnce(replaceOnce(src, /tall\.chrome = height - tallestBox\(tall\)/, 'tall.chrome = NaN'), /return (Math\.abs\(tallestBox\(tall\) \+ tall\.chrome - tall\.height\) > 0\.5)/, 'if (Number.isNaN(tall.chrome)) tall.chrome = tall.height - tallestBox(tall)\n    return $1'),
  },
  {
    id: 'row-height-opens-twice',
    what: '不記這一趟是在多寬量的:觀察者接上後必送的第一次通知又整批重量一趟(BL-1418 修前)',
    file: ROW_HEIGHT_WATCH,
    expectRed: ['H-open-once'],
    apply: (src) => replaceOnce(src, /\n\s+if \(all\) lastWidth = layoutBorderBox\(container\)\.width/, ''),
  },
  {
    id: 'kept-row-keeps-old-min-height',
    what: '沿用的列不跟著換最矮高:量好的列高寫不回去,各區高低不一(只弄整張都畫的表;虛擬捲動的表捲回來那一段會先量不成)',
    file: 'components/DataTable/data-table.tsx',
    expectRed: ['H-pinned-expand', 'H-select-image', 'H-actions-typing', 'H-late-rows', 'H-empty-and-back', 'H-error-while-open', 'H-cells-back', 'H-edit-escape', 'H-edit-backspace', 'H-font-once'],
    apply: (src) => replaceOnce(src, /!sameDeps\(kept\.place, place\)/, '!sameDeps(top === undefined ? kept.place?.slice(0, 2) : kept.place, top === undefined ? place.slice(0, 2) : place)'),
  },
  {
    id: 'row-height-boxes-once',
    what: '長高過的列只在第一次重量時記內容盒:錯誤訊息出現、盒換成另一個元素之後,看的還是舊的那個',
    file: ROW_HEIGHT_WATCH,
    expectRed: ['H-error-while-open', 'H-cells-back'],
    apply: (src) => replaceOnce(src, /if \(!tall \|\| outdated\(row\)\) \{/, 'if (!tall) {'),
  },
  {
    id: 'row-height-observe-in-callback',
    what: '在回呼裡當場觀察另一區的內容盒:瀏覽器這一輪送不出去,往頁面丟 ResizeObserver loop 錯誤',
    file: ROW_HEIGHT_WATCH,
    expectRed: ['H-no-page-error'],
    apply: (src) => replaceOnce(src, /requestAnimationFrame\(\(\) => \{\n\s+if \(!stopped && box\.isConnected\) ro\.observe\(box\)\n\s+\}\)/, 'ro.observe(box)'),
  },
  {
    id: 'row-height-remeasure-always',
    what: '列容器的高一變就重量,不先比各區齊不齊(打開、每次加刪列都多一趟)',
    file: ROW_HEIGHT_WATCH,
    expectRed: ['H-idle-cost', 'H-open-once'],
    apply: (src) => replaceOnce(src, LANES_ANCHOR, ') stale = true'),
  },
  {
    id: 'font-done-measures-twice',
    what: '「字型載完」量過之後不等寫回畫面,下一次回呼看到各區不齊又量一次(2026-12-24 的寫法)',
    file: DATA_TABLE,
    expectRed: ['H-font-once'],
    apply: (src) => replaceOnce(src, /syncSharedRowHeights\(\); watch\.hold\(\)/, 'syncSharedRowHeights()'),
  },
  {
    id: 'virtual-rows-not-watched',
    what: '虛擬捲動時不看掛著的列:格子內容自己長高,別區停在舊高(2026-12-25 前的寫法)',
    file: ROW_HEIGHT_WATCH,
    expectRed: ['H-virtual-expand', 'H-virtual-toggle', 'H-virtual-return'],
    apply: (src) => replaceOnce(src, /if \(!isVirtual\(\)\) return/, 'if (rows) return'),
  },
  {
    id: 'virtual-return-not-watched',
    what: '捲回來的列是新的元素,表記得它的高、不重量,就沒有人看著它變矮(2026-12-27 前的寫法)',
    file: ROW_HEIGHT_WATCH,
    expectRed: ['H-virtual-return'],
    apply: (src) => replaceOnce(src, /chromeAt\.get\(placeOf\(row\)\)/, 'undefined'),
  },
  {
    id: 'virtual-grown-height-kept',
    what: '自己長高的列捲出去之後不交回量過的高:捲回來內容已經收掉,列還停在長高後的高',
    file: ROW_HEIGHT_WATCH,
    expectRed: ['H-virtual-scroll-back'],
    apply: (src) => replaceOnce(src, /\) forget\(index\)/, ') void index'),
  },
  {
    id: 'virtual-remeasure-on-mount',
    what: '虛擬捲動時列一掛上就全部重量,不先比寫回的高(每捲一段多一趟)',
    file: ROW_HEIGHT_WATCH,
    expectRed: ['H-virtual-idle', 'H-virtual-scroll-back'],
    apply: (src) => replaceOnce(src, /if \(height <= \(parseFloat\(row\.style\.minHeight\) \|\| 0\) \+ 0\.5\) return false/, ''),
  },
  {
    id: 'edit-leave-not-measured',
    what: '離開編輯(Esc)不重量:撐高的列停在撐高後的高(2026-12-25 前的寫法)',
    file: DATA_TABLE,
    expectRed: ['H-edit-escape'],
    apply: (src) => replaceOnce(src, /remeasure\(left, editingCellId\)/, 'remeasure(editingCellId)'),
  },
  {
    id: 'edit-only-leave-measured',
    what: '只在離開編輯時重量那一列:編輯中刪掉幾行、錯誤訊息收起,列都不縮(2026-12-27 前的寫法)',
    file: DATA_TABLE,
    expectRed: ['H-edit-backspace'],
    apply: (src) => replaceOnce(replaceOnce(src, /remeasure\(left, editingCellId\)/, 'remeasure(left)'), /listen\(container, 'input', onInput, false\)/, '() => void onInput'),
  },
  {
    id: 'row-heights-by-index',
    what: '虛擬化器照「第幾列」記列高,不照列 id:刪列、插列、排序之後拿到的是別列的高',
    file: DATA_TABLE,
    expectRed: ['H-moved-delete', 'H-moved-insert', 'H-moved-sort'],
    // 每次重畫都比「這一列是不是量過的那個元素」(BL-1418),照第幾列記就每次都對不上、當場又量對 → 連同「掛上才量」一起還原
    apply: (src) => replaceOnce(replaceOnce(src, /getItemKey: rowKeyAt,/, ''), /virtualizer\.elementsCache\.get\(row\.id\) !== el\)/, "el && !el.dataset.once && (el.dataset.once = '1'))"),
  },
  {
    id: 'hidden-clamps-scroll-x',
    what: '藏著(寬 0)時最大橫捲量照量到的變 0、橫向位置夾回最左邊(2026-12-14 → 12-24 的寫法)',
    file: DATA_TABLE,
    expectRed: ['P-hide-keeps-x'],
    apply: (src) => replaceOnce(
      replaceOnce(src, /if \(!body \|\| body\.clientWidth === 0\) return/, 'if (!body) return\n    if (body.clientWidth === 0) { maxScrollXRef.current = 0; applyScrollXRef.current(0); return }'),
      /new ResizeObserver\(measure\)\n(\s+)ro\.observe\(body\)/, 'new ResizeObserver(() => { if (body.clientWidth) measure(); else measureScrollbarGutters() })\n$1ro.observe(body)'),
  },
  {
    id: 'hidden-rows-measured-zero',
    what: '藏著時把每一列量成 0 高、位置也讀成 0,打開後直向位置被補償推走',
    file: DATA_TABLE,
    expectRed: ['P-hide-keeps-y', 'P-hide-mid-scroll', 'P-first-frame-rows', 'P-first-frame-width', 'P-first-frame-at-once', 'P-first-frame-mid-fling'],
    // 快捲途中那一列另有「藏著時位置沿用藏之前的」(scrollTopOf)守著,只弄壞列高不會紅 → 兩處一起弄壞。只弄壞位置一列都不紅,所以其餘五列驗的仍是列高
    apply: (src) => replaceOnce(zeroOffset(src), /if \(size > 0 \|\| box\?\.clientWidth\) \{/, 'if (true) {'),
  },
  {
    id: 'shown-keeps-hidden-offset',
    what: '再打開時不對捲動位置',
    file: DATA_TABLE,
    // 剛捲完就藏(P-hide-mid-scroll)另有「藏著時讀到的 0 沿用藏之前的位置」守著,單獨拿掉這一條不會紅;兩條都拿掉的那一道在最後(hidden-offset-lost)
    expectRed: ['P-first-frame-at-once'],
    apply: noOffsetSync,
  },
  {
    id: 'shown-batch-waits',
    what: '再打開時分批補列照舊從頭等 60ms 才補滿(修前):剛捲就藏、快捲途中藏都會空白',
    file: DATA_TABLE,
    expectRed: ['P-first-frame-at-once', 'P-first-frame-mid-fling'],
    apply: (src) => replaceOnce(src, /\n {6}if \(S\.batch\) \{ S\.batchStop = true; flushSync\(bumpShellTick\) \}/, ''),
  },
  {
    id: 'hidden-rows-dropped',
    what: '藏著時虛擬捲動照量到的 0 高算,一列都不掛(修前)',
    file: DATA_TABLE,
    // 再打開的那一格會當場重畫,列補得回來;看得出來的是列被拆掉重掛過
    expectRed: ['P-first-frame-rows'],
    apply: (src) => replaceOnce(src, /observeElementRect: observeBodyRect,/, 'observeElementRect,'),
  },
  {
    id: 'shown-one-frame-late',
    what: '再出現時量完等下一格才畫(修前)',
    file: 'lib/when-laid-out.ts',
    expectRed: ['P-first-frame-width'],
    apply: (src) => replaceOnce(src, /flushSync\(\(\) => measure\(\.\.\.args\)\)/, 'measure(...args)'),
  },
  {
    id: 'url-no-draft',
    what: '網址格不回報正在打的字(2026-12-22 前的寫法)→ Tab 換格時沒東西可存',
    file: 'components/DataTable/cell-registry.tsx',
    expectRed: ['E-url-tab-commits'],
    apply: (src) => replaceOnce(src, URL_DRAFT_ANCHOR, 'return <TextEditor {...props} onDraft={undefined} />'),
  },
  {
    id: 'shift-click-selects-text',
    what: 'Shift+點格不擋瀏覽器的延伸選字(2026-12-23 前的寫法)',
    file: DATA_TABLE,
    expectRed: ['X-shift-click-no-text'],
    apply: (src) => replaceOnce(src, /\n {8}onMouseDown=\{onSpreadsheetCellMouseDown\}/, ''),
  },
  {
    id: 'shift-click-drops-focus',
    what: '擋了延伸選字,卻沒把焦點交回表格',
    file: DATA_TABLE,
    expectRed: ['X-shift-click-focus'],
    apply: (src) => replaceOnce(src, /if \(document\.activeElement !== tableRef\.current\) tableRef\.current\?\.focus\(NO_SCROLL\)/, ''),
  },
  {
    id: 'hidden-offset-lost',
    what: '再打開時不對捲動位置,藏著時讀到的 0 也照收:虛擬捲動還以為停在最上面(2026-12-25 前兩條都沒有)',
    file: DATA_TABLE,
    expectRed: ['P-hide-mid-scroll', 'P-first-frame-at-once'],
    apply: (src) => zeroCounts(noOffsetSync(src)),
  },
]

const HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { DataTable } from '@/design-system/components/DataTable/data-table'

const STOCK_COLS = [
  { accessorKey: 'sku', header: '料號', meta: { type: 'string', width: 110 } },
  { accessorKey: 'name', header: '品名', meta: { type: 'string', editable: true, width: 160 } },
  { accessorKey: 'qty', header: '庫存', meta: { type: 'number', editable: true, width: 90 } },
]
const TAIPEI = [
  { sku: 'TP-001', name: '無線滑鼠', qty: 42 },
  { sku: 'TP-002', name: '機械鍵盤', qty: 18 },
  { sku: 'TP-003', name: '27 吋螢幕', qty: 7 },
]
const TAOYUAN = [
  { sku: 'TY-001', name: '無線滑鼠', qty: 15 },
  { sku: 'TY-002', name: '機械鍵盤', qty: 33 },
  { sku: 'TY-003', name: '27 吋螢幕', qty: 4 },
]
const PARTS = [
  { sku: 'PT-101', name: '電源供應器', qty: 2 },
  { sku: 'PT-102', name: '散熱風扇', qty: 4 },
]

function Sheet({ id, rows, label }) {
  const [data, setData] = React.useState(rows)
  return (
    <section data-sheet={id} aria-label={label}>
      <DataTable columns={STOCK_COLS} data={data} maxHeight="none" inlineEdit spreadsheetMode
        getRowId={(r) => r.sku} tableOptions={{ getRowId: (r) => r.sku }}
        onCellCommit={(rowId, colId, value) => setData((prev) => prev.map((r) => r.sku === rowId ? { ...r, [colId]: value } : r))} />
    </section>
  )
}

const ORDER_COLS = [
  { accessorKey: 'order', header: '出貨單', meta: { type: 'string', width: 110 } },
  { accessorKey: 'customer', header: '客戶', meta: { type: 'string', width: 140 } },
  { id: 'parts', header: '零件', meta: { width: 400 }, cell: ({ row }) => row.index === 0 ? <Sheet id="inner" rows={PARTS} label="零件明細" /> : '—' },
]
const ORDERS = [
  { order: 'SO-1001', customer: '宏達電子' },
  { order: 'SO-1002', customer: '光寶科技' },
]

// ── (S)選取 / (E)Tab 離開存檔 ──
const TASK_COLS = [
  { accessorKey: 'title', header: '任務', meta: { type: 'string', width: 260 } },
  { accessorKey: 'owner', header: '負責人', meta: { type: 'string', width: 140 } },
]
const TASKS = [
  { id: 'T-1', title: '結帳流程改版', owner: '林怡君', children: [
    { id: 'T-1-1', title: '串接金流', owner: '陳志明' },
    { id: 'T-1-2', title: '發票頁面', owner: '林怡君' },
  ] },
  { id: 'T-2', title: '會員中心', owner: '林怡君' },
]
const INVOICES = [
  { id: 'INV-1', title: '一月租金', owner: '林怡君' },
  { id: 'INV-2', title: '一月電費', owner: '陳志明' },
  { id: 'INV-3', title: '二月租金', owner: '林怡君' },
  { id: 'INV-4', title: '二月電費', owner: '陳志明' },
]
const PAGED = { pageSize: 2 }
const VENDOR_COLS = [
  { accessorKey: 'name', header: '供應商', meta: { type: 'string', editable: true, width: 200 } },
  { accessorKey: 'site', header: '網站', meta: { type: 'url', editable: true, width: 300 } },
  { accessorKey: 'note', header: '備註', meta: { type: 'string', editable: true, width: 160 } },
]
const VENDORS = [{ id: 'V-1', name: '宏達電子', site: 'https://example.com/old', note: '月結' }]

function Pick({ id, data, tree, pagination }) {
  const [selection, setSelection] = React.useState({ mode: 'include', ids: [] })
  const [expanded, setExpanded] = React.useState({ 'T-1': true })
  const [owner, setOwner] = React.useState(undefined)
  window.__pick = { ...window.__pick, [id]: { ids: selection.ids, setOwner } }
  return (
    <section data-sheet={id} aria-label={id}>
      <DataTable columns={TASK_COLS} data={data} maxHeight="none" selectable pagination={pagination}
        selection={selection} onSelectionChange={setSelection} getRowId={(r) => r.id} getRowAriaLabel={(r) => '選取 ' + r.title}
        tableOptions={{
          getRowId: (r) => r.id,
          ...(tree ? { getSubRows: (r) => r.children, getRowCanExpand: (row) => Boolean(row.original.children?.length), onExpandedChange: setExpanded } : {}),
          state: { ...(tree ? { expanded } : {}), globalFilter: owner },
          globalFilterFn: (row, _id, want) => row.original.owner === want,
        }} />
    </section>
  )
}
function Vendors() {
  const [data, setData] = React.useState(VENDORS)
  window.__vendor = data[0]
  return (
    <section data-sheet="vendors" aria-label="供應商">
      <DataTable columns={VENDOR_COLS} data={data} maxHeight="none" inlineEdit experimentalActiveEditorController experimentalSpreadsheetOverlay getRowId={(r) => r.id} tableOptions={{ getRowId: (r) => r.id }}
        onCellCommit={(rowId, colId, value) => setData((prev) => prev.map((r) => r.id === rowId ? { ...r, [colId]: value } : r))} />
    </section>
  )
}

// ── (H)格子內容自己改高 ──
function More({ id }) {
  // window.__openRow = 哪一筆一掛上就展開著;window.__shutRow() = 那一筆自己收起(不等 React 排程)
  const [open, setOpen] = React.useState(() => window.__openRow === id)
  if (window.__openRow === id) window.__shutRow = () => flushSync(() => setOpen(false))
  return <div><button type="button" data-more={id} onClick={() => setOpen((o) => !o)}>明細</button>{open && <p style={{ margin: 0, height: 60 }}>含稅、含運費</p>}</div>
}
const GROW_COLS = {
  more: { id: 'more', header: '明細', cell: ({ row }) => <More id={row.original.id} /> },
  moreLeft: { id: 'moreLeft', header: '附註', cell: ({ row }) => <More id={'L-' + row.original.id} /> },
  photo: { id: 'photo', header: '照片', cell: ({ row }) => <img alt="" data-photo={row.original.id} style={{ display: 'block' }} /> },
  memo: { id: 'memo', header: '說明', cell: ({ row }) => <textarea aria-label={'說明 ' + row.original.id} data-memo={row.original.id} rows={1} style={{ fieldSizing: 'content', resize: 'none', width: 120 }} /> },
}
function Grow({ id, kind, left, ...props }) {
  const [data, setData] = React.useState(INVOICES)
  const columns = React.useMemo(() => [left ? GROW_COLS[left] : TASK_COLS[0], GROW_COLS[kind], TASK_COLS[1]], [kind, left])
  window.__grow = { ...window.__grow, [id]: () => setData((prev) => [...prev, { id: 'INV-' + (prev.length + 1), title: '三月租金', owner: '林怡君' }]) }
  return (
    <section data-sheet={id} aria-label={id}>
      <DataTable columns={columns} data={data} maxHeight="none" getRowId={(r) => r.id} tableOptions={{ getRowId: (r) => r.id }} {...props} />
    </section>
  )
}
const LEFT_TITLE = ['title'], LEFT_MORE = ['moreLeft'], RIGHT_OWNER = ['owner']
const rowActions = () => <button type="button">作廢</button>
const noop = () => {}

// ── (P)捲到一半藏起來再打開 ──
const FAR_ROWS = Array.from({ length: 80 }, (_, i) => ({ id: 'FAR-' + (i + 1), title: '第 ' + (i + 1) + ' 期租金', owner: '林怡君' }))
const FAR_COLS = [TASK_COLS[0], ...['一月', '二月', '三月', '四月'].map((header, i) => ({ id: 'm' + i, header, accessorFn: () => '已付', cell: () => <span>已付</span>, meta: { width: 200 } })), TASK_COLS[1]]
const FarTable = React.memo(() => <DataTable columns={FAR_COLS} data={FAR_ROWS} getRowId={(r) => r.id} tableOptions={{ getRowId: (r) => r.id }} pinnedLeftColumns={LEFT_TITLE} />)
function Far() {
  const [hidden, setHidden] = React.useState(false)
  const [width, setWidth] = React.useState()
  window.__hideFar = (next) => flushSync(() => setHidden(next)) // 呼叫完就真的藏好 / 打開,後面數畫面更新才不受機器快慢影響
  window.__sizeFar = setWidth
  return <section data-sheet="far" aria-label="租金" style={{ display: hidden ? 'none' : 'block', width }}><FarTable /></section>
}

// ── (H)虛擬捲動、離開編輯 ──
const GROW_FAR_COLS = [GROW_COLS.moreLeft, { ...GROW_COLS.more, meta: { width: 260 } }, TASK_COLS[1]]
const MEMO_COLS = [TASK_COLS[0], { accessorKey: 'memo', header: '說明', meta: { type: 'string', editable: true, wrap: true, width: 220 } }, TASK_COLS[1]]
// (H-moved)列有高有矮的虛擬捲動表:說明每五列有一列換行。window.__moveRows(fn) 換掉整份資料
const MIXED_COLS = [TASK_COLS[0], { accessorKey: 'memo', header: '說明', meta: { type: 'string', wrap: true, width: 200 } }]
const MIXED_ROWS = Array.from({ length: 80 }, (_, i) => ({ id: 'MIX-' + i, title: '第 ' + i + ' 期租金', qty: (i * 7) % 100, memo: i % 5 === 2 ? '這一期要先確認付款逾時的重試規則,並通知承租人與房東' : '月結' }))
const MixedTable = () => {
  const [data, setData] = React.useState(MIXED_ROWS)
  window.__moveRows = setData
  return <DataTable columns={MIXED_COLS} data={data} maxHeight={400} getRowId={(r) => r.id} tableOptions={{ getRowId: (r) => r.id }} />
}
// (H-edit)window.__editErrors(…)換錯誤訊息
const EditTable = () => {
  const [errors, setErrors] = React.useState()
  window.__editErrors = setErrors
  return <DataTable cellErrors={errors} columns={MEMO_COLS} data={MEMO_ROWS} maxHeight="none" inlineEdit pinnedLeftColumns={LEFT_TITLE} pinnedRightColumns={RIGHT_OWNER} getRowId={(r) => r.id} tableOptions={{ getRowId: (r) => r.id }} onCellCommit={noop} />
}
// (H-late)資料晚到、清空再回來、列數過虛擬捲動的門檻。window.__late(n) = 換成 n 列
const LateTable = () => {
  const [n, setN] = React.useState(0)
  window.__late = setN
  const [props, setProps] = React.useState({})
  window.__lateProps = setProps
  const data = React.useMemo(() => FAR_ROWS.slice(0, n), [n])
  return <DataTable columns={GROW_FAR_COLS} data={data} maxHeight={240} pinnedLeftColumns={LEFT_MORE} pinnedRightColumns={RIGHT_OWNER} getRowId={(r) => r.id} tableOptions={{ getRowId: (r) => r.id }} {...props} />
}
// (W)字打到一半切換。window.__draft({ n, max }) 改列數 / 高度上限;存進去的值記在 window.__drafts
const DRAFT_COLS = [{ accessorKey: 'title', header: '期別', meta: { type: 'string', editable: true, width: 200 } }, TASK_COLS[1]]
const DraftTable = () => {
  const [{ n, max, sheet, paged, page, defaultPage, pageSize, pageSizeOptions, rowDrag, reorder }, set] = React.useState({ n: 4, max: 240, sheet: false, paged: false, page: 1, rowDrag: false, reorder: false })
  window.__draft = (next) => set((prev) => ({ ...prev, ...next }))
  const data = React.useMemo(() => FAR_ROWS.slice(0, n), [n])
  return <DataTable columns={DRAFT_COLS} data={data} maxHeight={max} inlineEdit spreadsheetMode={sheet} pagination={paged ? { page, defaultPage, pageSize, pageSizeOptions } : undefined}
    enableRowDrag={rowDrag} onRowReorder={noop} enableColumnReorder={reorder} onColumnReorder={noop}
    onCellCommit={(...args) => { window.__drafts.push(args.at(-1)) }} getRowId={(r) => r.id} tableOptions={{ getRowId: (r) => r.id }} />
}
// 有分頁的表放在用 margin 排間距的容器、固定高的格線裡(BL-1347)
// 突變用的樣式要先編得到: grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)]
const PagedSpots = () => {
  const [state, set] = React.useState({ n: 0, loading: false })
  window.__paged = set
  const table = <DataTable columns={DRAFT_COLS} data={FAR_ROWS.slice(0, state.n)} loading={state.loading} pagination maxHeight="none" getRowId={(r) => r.id} tableOptions={{ getRowId: (r) => r.id }} />
  return <><div data-spot="spaced" className="space-y-4">{table}<p>下一段</p></div><div data-spot="own-margin" className="space-y-4">{React.cloneElement(table, { className: 'mb-6' })}<p>下一段</p></div><div data-spot="own-height">{React.cloneElement(table, { className: 'h-80' })}</div><div data-spot="stretched" style={{ display: 'grid', height: 400 }}>{table}</div><div data-spot="filled" style={{ height: 420 }}><p>上一段</p>{React.cloneElement(table, { maxHeight: '100%' })}</div></>
}
const MEMO_ROWS = INVOICES.map((row) => ({ ...row, memo: '月結' }))

/** 每一張表掛起來是什麼;一格只掛它用到的那幾張(window.__remount) */
const SHEETS = {
  'a': () => (
    <Sheet id="a" rows={TAIPEI} label="台北倉" />
  ),
  'b': () => (
    <Sheet id="b" rows={TAOYUAN} label="桃園倉" />
  ),
  'outer': () => (
    <section data-sheet="outer" aria-label="出貨單">
      <DataTable columns={ORDER_COLS} data={ORDERS} maxHeight="none" spreadsheetMode
        getRowId={(r) => r.order} tableOptions={{ getRowId: (r) => r.order }} />
    </section>
  ),
  'tree': () => (
    <Pick id="tree" data={TASKS} tree />
  ),
  'paged': () => (
    <Pick id="paged" data={INVOICES} pagination={PAGED} />
  ),
  'vendors': () => (
    <Vendors />
  ),
  'far': () => (
    <Far />
  ),
  'grow-pin': () => (
    <Grow id="grow-pin" kind="more" pinnedLeftColumns={LEFT_TITLE} pinnedRightColumns={RIGHT_OWNER} />
  ),
  'grow-two': () => (
    <Grow id="grow-two" kind="more" left="moreLeft" pinnedLeftColumns={LEFT_MORE} />
  ),
  'grow-select': () => (
    <Grow id="grow-select" kind="photo" selectable />
  ),
  'grow-far': () => (
    <section data-sheet="grow-far" aria-label="grow-far">
      <DataTable columns={GROW_FAR_COLS} data={FAR_ROWS} maxHeight={240} selectable rowActions={rowActions} pinnedLeftColumns={LEFT_MORE} pinnedRightColumns={RIGHT_OWNER} getRowId={(r) => r.id} tableOptions={{ getRowId: (r) => r.id }} />
    </section>
  ),
  'grow-late': () => (
    <section data-sheet="grow-late" aria-label="grow-late"><LateTable /></section>
  ),
  'draft': () => (
    <section data-sheet="draft" aria-label="draft"><DraftTable /></section>
  ),
  'paged-spots': () => (
    <section data-sheet="paged-spots" aria-label="paged-spots"><PagedSpots /></section>
  ),
  'grow-edit': () => (
    <section data-sheet="grow-edit" aria-label="grow-edit">
      <EditTable />
    </section>
  ),
  'grow-actions': () => (
    <Grow id="grow-actions" kind="memo" rowActions={rowActions} enableRowDrag onRowReorder={noop} />
  ),
  'mixed-rows': () => (
    <section data-sheet="mixed-rows" aria-label="mixed-rows" style={{ width: 460 }}><MixedTable /></section>
  ),
}
function App() {
  const [{ key, want }, set] = React.useState({ key: 0, want: [] })
  // 照 SHEETS 的順序排(= 頁面上由上到下);寫了沒有的名字當場講
  window.__remount = (ids) => {
    const unknown = ids.filter((id) => !SHEETS[id])
    if (unknown.length) throw new Error('沒有這張表:' + unknown.join('、'))
    set((prev) => ({ key: prev.key + 1, want: Object.keys(SHEETS).filter((id) => ids.includes(id)) }))
  }
  return (
    <TooltipProvider>
      <main data-scene={String(key)} key={key} style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 16, width: 760 }}>
        <p data-blank style={{ margin: 0 }}>各倉庫存(本週)</p>
        <button data-outside type="button">匯出</button>
        {want.map((id) => <React.Fragment key={id}>{SHEETS[id]()}</React.Fragment>)}
      </main>
    </TooltipProvider>
  )
}
// 頁面端量具(node 端只經 window.__sheet 讀):這張表自己的外框(不是它裡面裝著的另一張表)、自己的區間格數、有沒有格游標。
// 格游標 = 表格根節點宣告 Esc 層 data-escape-layer="self"(data-table.tsx:「此刻有格游標」= 游標格畫得出來,與焦點在不在表上無關)。
window.__sheet = (id) => {
  const outer = document.querySelector('[data-sheet="' + id + '"] [data-data-table-outer]')
  if (!outer) return null
  const own = (el) => el.closest('[data-data-table-outer]') === outer
  return {
    range: [...outer.querySelectorAll('[data-range-cell]')].filter(own).length,
    cursor: outer.getAttribute('data-escape-layer') === 'self',
  }
}
// (H)每一區前三列的高與上緣(相對列容器,取到 0.1)
window.__zones = (id) => {
  const body = document.querySelector('[data-sheet="' + id + '"] [data-datatable-rows]')
  const top = body.getBoundingClientRect().top
  const r1 = (n) => Math.round(n * 10) / 10
  return [...body.querySelectorAll(':scope > [data-datatable-panel]')].map((lane) => [...lane.querySelectorAll('[data-row-index]')].slice(0, 3).map((row) => { const b = row.getBoundingClientRect(); return r1(b.top - top) + 'h' + r1(b.height) }).join(' '))
}
// (H-moved)掛著的列照順序兩兩相鄰的空隙(負 = 疊到;取整 px,只留差 1px 以上的)、最高與最矮的列、第一列是誰;text = 第幾列與它的字(上面插一列時,看得到的列留在原處,只有號碼變)
window.__rowGaps = () => {
  const rows = [...document.querySelectorAll('[data-sheet="mixed-rows"] [data-datatable-panel="center"] [data-row-index]')]
    .map((row) => { const b = row.getBoundingClientRect(); return { i: Number(row.dataset.rowIndex), top: b.top, bottom: b.bottom, text: row.textContent } }).sort((a, b) => a.i - b.i)
  const heights = rows.map((row) => row.bottom - row.top)
  const gaps = rows.slice(1).flatMap((row, k) => (row.i === rows[k].i + 1 && Math.abs(row.top - rows[k].bottom) > 1 ? ['列 ' + rows[k].i + '→' + row.i + ':' + Math.round(row.top - rows[k].bottom)] : []))
  return { gaps, first: rows[0]?.i ?? 0, text: rows.map((row) => row.i + ' ' + row.text).join('|'), short: Math.min(...heights), tall: Math.max(...heights) }
}
createRoot(document.getElementById('root')).render(<App />)
`

async function runChecks(page, label) {
  const d = makeDriver(page)
  const checks = []
  const check = (id, kind, title, pass, detail) => checks.push({ id, kind, title, pass: !!pass, detail })
  const sheet = (id) => page.evaluate((x) => window.__sheet(x), id)
  /** 等「這張表的狀態」符合;GRACE_MS 內成立就提早往下,時間到回 false(由呼叫端判紅或判儀器失效) */
  const becomes = (id, want) => page.waitForFunction(([x, w]) => {
    const s = window.__sheet(x)
    return !!s && (w.range == null || s.range === w.range) && (w.cursor == null || s.cursor === w.cursor)
  }, [id, want], { timeout: GRACE_MS }).then(() => true, () => false)
  /**
   * 換一個乾淨的場景,只掛這一格要用的表。
   * 原本每次把二十張全部重掛:一口氣的運算,空機 0.8 秒,占 2 核又同時跑 6 支時最久 6.8 秒(2026-12-30 量),再慢一點就撞上等待上限。
   */
  const fresh = async (...ids) => {
    if (!ids.length) throw new Error('fresh:要寫這一格用到哪幾張表')
    const before = await page.evaluate(() => document.querySelector('main[data-scene]')?.getAttribute('data-scene'))
    await page.evaluate((x) => window.__remount(x), ids)
    await page.waitForFunction(([b, want]) => {
      const m = document.querySelector('main[data-scene]')
      return !!m && m.getAttribute('data-scene') !== b && want.every((id) => document.querySelector(`[data-sheet="${id}"] [data-data-table-outer]`))
    }, [before, ids], { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError(`場景重掛後等不到這幾張表都渲染出來:${ids.join('、')}`) })
    await parkPointer(page)
    await d.settle()
  }
  /**
   * 量具的時鐘:照畫面更新走,每一格固定算 16 毫秒,`performance.now` 與有延遲的 `setTimeout` 都照它(表格判定停住 150 毫秒、分批補列 60 毫秒各用一種)。
   * 機器再慢,隔兩格就是 32 毫秒 —— 不必搶在表格的計時器之前做完(搶不到就重來的寫法,2026-12-26 在 CI 十六支同時跑時八次都沒搶到)。
   * 頁面裡:`const clock = window.__frameClock()` 開始;`await clock.wait(毫秒)` 等量具的時間;`clock.stop()` 還給瀏覽器(沒到的計時器帶著剩下的時間交還,時間不倒退)。
   */
  const installFrameClock = () => page.evaluate(() => {
    if (window.__frameClock) return
    window.__frameClock = () => {
      const real = { now: performance.now, set: window.setTimeout, clear: window.clearTimeout }, wall = () => real.now.call(performance)
      const timers = new Map(); let at = wall(), next = 1e9, on = true
      performance.now = () => at
      window.setTimeout = (run, delay, ...args) => { if (!(delay > 0)) return real.set.call(window, run, delay, ...args); timers.set(++next, { due: at + delay, run: () => run(...args) }); return next }
      window.clearTimeout = (id) => { if (!timers.delete(id)) real.clear.call(window, id) }
      // 到期的排成畫面更新之後的工作,跟瀏覽器一樣不搶在同一格的捲動事件與 rAF 前面
      const tick = () => { if (!on) return; at += 16; for (const [id, timer] of [...timers].sort(([, a], [, b]) => a.due - b.due)) if (timer.due <= at) real.set.call(window, () => { if (timers.delete(id)) timer.run() }, 0); requestAnimationFrame(tick) }
      requestAnimationFrame(tick)
      return {
        wait: async (ms) => { const end = at + ms; while (at < end) await new Promise(requestAnimationFrame) },
        stop: () => {
          on = false; const ahead = Math.max(0, at - wall())
          performance.now = () => wall() + ahead; window.setTimeout = real.set
          const handed = new Map(); for (const [id, timer] of timers) handed.set(id, real.set.call(window, timer.run, Math.max(0, timer.due - at)))
          window.clearTimeout = (id) => real.clear.call(window, handed.get(id) ?? id)
        },
      }
    }
  })
  /** 真滑鼠按某張表的某一格(交給 Playwright 可操作性檢查:看得見、不動、按下那點確實落在它身上);被蓋住 = 儀器失效 */
  const pressCell = async (id, cellId, { shift = false } = {}) => {
    const selector = `[data-sheet="${id}"] [data-cell-id="${cellId}"]`
    const handle = await page.waitForSelector(selector, { timeout: WAIT_CAP_MS, state: 'visible' }).catch(() => null)
    if (!handle) throw new InstrumentError(`找不到 ${id} 表的格 ${cellId}`)
    const box = await handle.boundingBox()
    if (!box) throw new InstrumentError(`${id} 表的格 ${cellId} 量不到位置`)
    await handle.click({ position: { x: Math.min(box.width / 2, 40), y: Math.min(box.height / 2, 16) }, modifiers: shift ? ['Shift'] : [], timeout: WAIT_CAP_MS })
      .catch((error) => { if (error && error.name === 'TimeoutError') throw new InstrumentError(`${id} 表的格 ${cellId} 點不到(被蓋住?)`); throw error })
    await d.settle()
  }
  /** 在某張表選出 2×2 區間(第 1 列品名 → Shift+第 2 列庫存);沒建起來 = 儀器失效 */
  const makeRange = async (id, rows) => {
    await pressCell(id, `${rows[0]}:name`)
    await pressCell(id, `${rows[1]}:qty`, { shift: true })
    if (!(await becomes(id, { range: 4, cursor: true }))) throw new InstrumentError(`${id} 表的 2×2 區間沒建起來:${JSON.stringify(await sheet(id))}`)
  }
  const shoot = async (name) => {
    if (!SHOT_DIR) return
    mkdirSync(SHOT_DIR, { recursive: true })
    await parkPointer(page)
    await d.settle()
    await page.screenshot({ path: resolve(SHOT_DIR, `${name}.png`), fullPage: true })
  }

  // T-a-range-click-b
  await fresh('a', 'b')
  await makeRange('a', ['TP-001', 'TP-002'])
  await shoot('a-range')
  await pressCell('b', 'TY-001:name')
  if (!(await becomes('b', { cursor: true }))) throw new InstrumentError(`點桃園倉的格之後桃園倉沒有游標:${JSON.stringify(await sheet('b'))}`)
  {
    const ok = await becomes('a', { range: 0, cursor: false })
    const a = await sheet('a')
    check('T-a-range-click-b', 'contract', '台北倉選了 2×2 區間 → 點桃園倉的格 → 台北倉區間 0 格、沒有游標', ok, { a, b: await sheet('b') })
  }
  await shoot('a-range-click-b')

  // T-b-range-click-a
  await fresh('a', 'b')
  await makeRange('b', ['TY-001', 'TY-002'])
  await pressCell('a', 'TP-003:name')
  if (!(await becomes('a', { cursor: true }))) throw new InstrumentError(`點台北倉的格之後台北倉沒有游標:${JSON.stringify(await sheet('a'))}`)
  check('T-b-range-click-a', 'contract', '桃園倉選了 2×2 區間 → 點台北倉的格 → 桃園倉清掉', await becomes('b', { range: 0, cursor: false }), { b: await sheet('b') })

  // T-inner-range-click-outer
  await fresh('outer')
  await makeRange('inner', ['PT-101', 'PT-102'])
  await pressCell('outer', 'SO-1002:customer')
  if (!(await becomes('outer', { cursor: true }))) throw new InstrumentError(`點出貨單第 2 列之後出貨單沒有游標:${JSON.stringify(await sheet('outer'))}`)
  check('T-inner-range-click-outer', 'contract', '零件表(裝在出貨單的格子裡)選了區間 → 點出貨單第 2 列 → 零件表清掉', await becomes('inner', { range: 0, cursor: false }), { inner: await sheet('inner') })
  await shoot('inner-range-click-outer')

  // C-a-shift-extend
  await fresh('a')
  await makeRange('a', ['TP-001', 'TP-002'])
  await pressCell('a', 'TP-003:qty', { shift: true })
  check('C-a-shift-extend', 'control', '台北倉選了 2×2 區間 → Shift+點台北倉第 3 列 → 區間延伸成 3×2(本表的格不是外面)', await becomes('a', { range: 6, cursor: true }), { a: await sheet('a') })

  // X-shift-click-no-text / X-shift-click-focus / C-plain-text-drag
  const selectedText = () => page.evaluate(() => String(window.getSelection()))
  const clearText = () => page.evaluate(() => window.getSelection().removeAllRanges())
  await fresh('a')
  await clearText()
  await pressCell('a', 'TP-001:name')
  await pressCell('a', 'TP-003:name', { shift: true })
  if (!(await becomes('a', { range: 3, cursor: true }))) throw new InstrumentError(`台北倉的 3 格範圍沒建起來:${JSON.stringify(await sheet('a'))}`)
  {
    const text = await selectedText()
    check('X-shift-click-no-text', 'contract', 'Shift+點格選了 3 格範圍 → 瀏覽器沒有同時反白文字', text === '', { text })
  }
  await shoot('a-shift-click')
  await fresh('a')
  await pressCell('a', 'TP-001:name')
  await page.focus('[data-outside]')
  await pressCell('a', 'TP-003:name', { shift: true })
  {
    const ranged = await becomes('a', { range: 3, cursor: true })
    const focus = await page.evaluate(() => document.activeElement?.closest('[data-sheet]')?.getAttribute('data-sheet') ?? document.activeElement?.tagName)
    check('X-shift-click-focus', 'contract', '焦點在表外時 Shift+點格 → 範圍延伸、焦點回到這張表', ranged && focus === 'a', { focus, a: await sheet('a') })
  }
  await fresh('paged')
  await clearText()
  {
    // 先捲進視窗再量:列在視窗外時瀏覽器會一邊拖一邊自動捲動,選到哪裡看機器快慢(2026-12-24 同一份原始碼八次紅四次)
    await page.locator('[data-sheet="paged"]').scrollIntoViewIfNeeded()
    const cell = (id) => page.locator(`[data-sheet="paged"] [data-cell-id="${id}:title"]`).boundingBox()
    const [from, to] = [await cell('INV-1'), await cell('INV-2')]
    if (!from || !to) throw new InstrumentError('一般表格(paged)的格量不到位置')
    await page.mouse.move(from.x + 14, from.y + from.height / 2)
    await page.mouse.down()
    await page.mouse.move(from.x + 60, from.y + from.height / 2, { steps: 6 })
    await page.mouse.up()
    await d.settle()
    const dragged = await selectedText()
    await page.keyboard.down('Shift')
    await page.mouse.click(to.x + 40, to.y + to.height / 2)
    await page.keyboard.up('Shift')
    await d.settle()
    const extended = await selectedText()
    check('C-plain-text-drag', 'control', '一般表格拖得到字、Shift+點另一格照瀏覽器延伸', dragged.length > 0 && !dragged.includes('\n') && extended.length > dragged.length, { dragged, extended })
  }

  // C-a-range-click-blank
  await fresh('a')
  await makeRange('a', ['TP-001', 'TP-002'])
  {
    const handle = await page.waitForSelector('[data-blank]', { timeout: WAIT_CAP_MS, state: 'visible' }).catch(() => null)
    if (!handle) throw new InstrumentError('找不到頁面標題空白處')
    await handle.click({ position: { x: 8, y: 8 }, timeout: WAIT_CAP_MS })
    await d.settle()
  }
  check('C-a-range-click-blank', 'control', '台北倉選了 2×2 區間 → 點頁面標題空白處 → 清掉', await becomes('a', { range: 0, cursor: false }), { a: await sheet('a') })

  // ── (S)選取:收合 / 換頁不清、篩掉才清 ──
  const picked = (id) => page.evaluate((x) => window.__pick[x].ids, id)
  const same = (a, b) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort())
  const box = (id, title) => `[data-sheet="${id}"] [role="checkbox"][aria-label="選取 ${title}"]`
  const tick = async (id, title, rowId) => {
    await d.click(box(id, title))
    if (!(await picked(id)).includes(rowId)) throw new InstrumentError(`勾了「${title}」卻沒選到 ${rowId}`)
  }
  const filterBy = async (id, owner) => { await page.evaluate(([x, o]) => window.__pick[x].setOwner(o), [id, owner]); await d.settle() }

  await fresh('tree')
  await tick('tree', '串接金流', 'T-1-1')
  await d.click('[data-sheet="tree"] button[aria-label="收合"]')
  if (await page.$(box('tree', '串接金流'))) throw new InstrumentError('按了收合,子任務還在畫面上')
  {
    const collapsed = await picked('tree')
    await d.click('[data-sheet="tree"] button[aria-label="展開"]')
    const state = await page.getAttribute(box('tree', '串接金流'), 'aria-checked')
    check('S-collapse-keeps-child', 'contract', '勾子任務 → 收合父列 → 選取還在,再展開勾選框還是勾著', same(collapsed, ['T-1-1']) && state === 'true', { collapsed, checkedAfterExpand: state })
  }

  await fresh('paged')
  await tick('paged', '一月租金', 'INV-1')
  await d.click('[data-sheet="paged"] button[aria-label="下一頁"]')
  await tick('paged', '二月電費', 'INV-4')
  {
    const ids = await picked('paged')
    check('S-page-keeps-selection', 'contract', '第 1 頁勾一列 → 第 2 頁再勾一列 → 兩列都選著', same(ids, ['INV-1', 'INV-4']), { ids })
  }

  await fresh('paged')
  await tick('paged', '一月租金', 'INV-1')
  await tick('paged', '一月電費', 'INV-2')
  await filterBy('paged', '林怡君')
  {
    const ids = await picked('paged')
    check('S-filter-clears', 'contract', '勾兩列 → 篩選把其中一列篩掉 → 只剩看得到的那一列', same(ids, ['INV-1']), { ids })
  }

  await fresh('tree')
  await tick('tree', '會員中心', 'T-2')
  await tick('tree', '串接金流', 'T-1-1')
  await d.click('[data-sheet="tree"] button[aria-label="收合"]')
  await filterBy('tree', '林怡君')
  {
    const ids = await picked('tree')
    check('S-filter-clears-child', 'contract', '父列收合著、篩選把勾著的子任務篩掉 → 清掉那一列', !ids.includes('T-1-1') && ids.includes('T-2'), { ids })
  }

  // ── (H)格子內容自己改高 → 各區等高 ──
  const zones = (id) => page.evaluate((x) => window.__zones(x), id)
  const rowHeightOf = (lane, i) => Number(lane.split(' ')[i].split('h')[1])
  const settleZones = async (id, want) => {
    await page.waitForFunction(([x, w]) => {
      const z = window.__zones(x)
      const h = z.map((lane) => Number(lane.split(' ')[1].split('h')[1]))
      return z.every((lane) => lane === z[0]) && (w === 'tall' ? h[0] > 60 : h[0] < 60)
    }, [id, want], { timeout: GRACE_MS }).catch(() => {})
    const z = await zones(id)
    return { z, level: z.length > 1 && z.every((lane) => lane === z[0]), tallest: Math.max(...z.map((lane) => rowHeightOf(lane, 1))) }
  }
  const startCount = () => page.evaluate(() => { window.__dtHeightSyncStats = { passes: 0, full: 0 } })
  const passes = () => page.evaluate(() => window.__dtHeightSyncStats.passes)

  await fresh('grow-pin')
  {
    const before = await zones('grow-pin')
    if (before.length !== 3 || before.some((lane) => lane !== before[0])) throw new InstrumentError(`釘選表一開始三區就不齊:${JSON.stringify(before)}`)
    await d.click('[data-sheet="grow-pin"] [data-more="INV-2"]')
    const open = await settleZones('grow-pin', 'tall')
    if (open.tallest < 60) throw new InstrumentError(`展開明細後那一列沒有長高:${JSON.stringify(open.z)}`)
    check('H-pinned-expand', 'contract', '釘選左右欄:格子裡展開明細 → 三區等高', open.level, open.z)
    await d.click('[data-sheet="grow-pin"] [data-more="INV-2"]')
    const shut = await settleZones('grow-pin', 'short')
    check('H-pinned-collapse', 'contract', '收起明細 → 三區等高、縮回展開前的高', JSON.stringify(shut.z) === JSON.stringify(before), { before, after: shut.z })
  }
  await fresh('grow-two')
  {
    await page.evaluate(() => { window.__loopErrors = 0; window.addEventListener('error', (e) => { if (/ResizeObserver loop/.test(e.message)) window.__loopErrors += 1 }) })
    // 左邊先展開(看左邊的盒)→ 中間也展開 → 收起左邊:最高的換成中間,接著看中間的盒
    await d.click('[data-more="L-INV-2"]')
    const open = await settleZones('grow-two', 'tall')
    await d.click('[data-sheet="grow-two"] [data-more="INV-2"]')
    await settleZones('grow-two', 'tall')
    await d.click('[data-more="L-INV-2"]')
    const swapped = await settleZones('grow-two', 'tall')
    await d.click('[data-sheet="grow-two"] [data-more="INV-2"]')
    const shut = await settleZones('grow-two', 'short')
    if (open.tallest < 60) throw new InstrumentError(`左邊展開明細後那一列沒有長高:${JSON.stringify(open.z)}`)
    const errors = await page.evaluate(() => window.__loopErrors)
    check('H-no-page-error', 'contract', '兩區同一列都展開過、一邊一邊收起 → 頁面沒有 ResizeObserver loop 錯誤', errors === 0, { errors, open: open.z, swapped: swapped.z, shut: shut.z })
  }
  await fresh('grow-select')
  {
    await page.evaluate((src) => { document.querySelector('[data-photo="INV-2"]').src = src }, "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='80' height='72'/%3E")
    await page.waitForFunction(() => document.querySelector('[data-photo="INV-2"]').getBoundingClientRect().height > 60, null, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('照片沒有載進來') })
    const z = await settleZones('grow-select', 'tall')
    check('H-select-image', 'contract', '可勾選:圖片晚載入 → 勾選欄跟著長高', z.level && z.tallest > 60, z.z)
  }
  await fresh('grow-actions')
  {
    const before = await zones('grow-actions')
    await d.click('[data-memo="INV-2"]')
    for (let i = 0; i < 4; i += 1) await d.press('Enter')
    const tall = await settleZones('grow-actions', 'tall')
    if (tall.tallest < 60) throw new InstrumentError(`打了四行輸入框沒有變高:${JSON.stringify(tall.z)}`)
    await page.keyboard.press('ControlOrMeta+A')
    await d.press('Backspace')
    const short = await settleZones('grow-actions', 'short')
    check('H-actions-typing', 'contract', '列尾操作 + 列把手:輸入框打字變高、刪字縮回 → 操作欄都跟著', tall.level && JSON.stringify(short.z) === JSON.stringify(before), { before, tall: tall.z, short: short.z })
  }
  await fresh('grow-pin', 'grow-two', 'a')
  {
    await startCount()
    await page.evaluate(() => window.__grow['grow-pin']())
    await page.waitForSelector('[data-sheet="grow-pin"] [data-more="INV-5"]', { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('加一列沒有加上去') })
    await d.settle()
    const added = await passes()
    await startCount()
    // 連續 10 個影格各長高 6px:每個影格最多重量一次
    await page.evaluate(() => new Promise((done) => {
      const cell = document.querySelector('[data-sheet="grow-pin"] [data-more="INV-2"]').parentElement
      let i = 0
      const step = () => { i += 1; cell.style.height = 40 + i * 6 + 'px'; if (i < 10) requestAnimationFrame(step); else done() }
      requestAnimationFrame(step)
    }))
    const end = await settleZones('grow-pin', 'tall')
    const grown = await passes()
    check('H-idle-cost', 'contract', '加一列剛好重量一次;內容連續長高 10 個影格,重量不超過 10 次、最後等高', added === 1 && grown <= 10 && end.tallest > 60, { added, grown, z: end.z })
  }

  await fresh('grow-far')
  {
    const before = await zones('grow-far')
    const mounted = await page.locator('[data-sheet="grow-far"] [data-datatable-panel="center"] [data-row-index]').count()
    if (before.length !== 3 || before.some((lane) => lane !== before[0]) || mounted >= 80) throw new InstrumentError(`虛擬捲動的表一開始三區就不齊、或列全部掛著:${JSON.stringify({ before, mounted })}`)
    const steps = {}
    for (const [side, button] of [['center', '[data-more="FAR-2"]'], ['left', '[data-more="L-FAR-2"]']]) {
      await d.click(`[data-sheet="grow-far"] ${button}`)
      steps[side] = await settleZones('grow-far', 'tall')
      if (steps[side].tallest < 60) throw new InstrumentError(`虛擬捲動的表展開${side}明細後那一列沒有長高:${JSON.stringify(steps[side].z)}`)
      await d.click(`[data-sheet="grow-far"] ${button}`)
      steps[`${side}Shut`] = (await settleZones('grow-far', 'short')).z
    }
    const shutOk = [steps.centerShut, steps.leftShut].every((z) => JSON.stringify(z) === JSON.stringify(before))
    check('H-virtual-expand', 'contract', '虛擬捲動:中間、左邊各展開一次 → 三區等高;收起 → 三區縮回', steps.center.level && steps.left.level && shutOk, { before, ...steps })

    await d.click('[data-sheet="grow-far"] [data-more="FAR-2"]')
    await page.waitForFunction(() => window.__zones('grow-far').some((lane) => Number(lane.split(' ')[1].split('h')[1]) > 60), null, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('捲走之前那一列沒有長高') })
    await d.settle()
    const scrollTo = async (top) => { await page.evaluate((y) => { document.querySelector('[data-sheet="grow-far"] [data-datatable-hscroll]').scrollTop = y }, top); await d.settle() }
    // 這一列要量的是「拆掉再掛回來」。剛按過列裡的按鈕,焦點在那一列,捲遠也會留著不拆(BL-1234,刻意的)→ 先讓焦點離開那一列
    await page.evaluate(() => document.activeElement?.blur())
    await scrollTo(2400)
    if (await page.locator('[data-sheet="grow-far"] [data-row-index="1"]').count()) throw new InstrumentError('捲遠之後那一列還掛著')
    await startCount()
    await scrollTo(0)
    const back = await settleZones('grow-far', 'short')
    const { full } = await page.evaluate(() => window.__dtHeightSyncStats)
    check('H-virtual-scroll-back', 'contract', '虛擬捲動:展開 → 捲遠再捲回來 → 三區都是原本的高,沒有先用舊的高畫一格再整表重量', JSON.stringify(back.z) === JSON.stringify(before) && full === 0, { before, back: back.z, full })
  }
  {
    // 展開著的列捲遠卸下、捲回來。window.__openRow 當成放在格子外面的展開狀態:掛上時照它
    const seen = {}
    for (const away of [false, true]) {
      await fresh('grow-late')
      const scrollTo = async (top) => { await page.evaluate((y) => { document.querySelector('[data-sheet="grow-late"] [data-datatable-hscroll]').scrollTop = y }, top); await d.settle() }
      const mounted = () => page.locator('[data-sheet="grow-late"] [data-row-index="1"]').count()
      await page.evaluate(() => { window.__openRow = 'FAR-2'; window.__late(80) })
      await page.waitForSelector('[data-sheet="grow-late"] [data-more="FAR-2"]', { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('80 列的表沒有畫出來') })
      await d.settle()
      if (!((await settleZones('grow-late', 'tall')).tallest > 60)) throw new InstrumentError('一打開就該展開的那一列沒有長高')
      await scrollTo(2400)
      if (await mounted()) throw new InstrumentError('捲遠之後那一列還掛著')
      if (away) await page.evaluate(() => { window.__openRow = undefined })
      await scrollTo(0)
      if (!(await mounted())) throw new InstrumentError('捲回來之後那一列沒有掛上')
      if (!away) {
        const back = await settleZones('grow-late', 'tall')
        if (!(back.level && back.tallest > 60)) throw new InstrumentError(`捲回來之後那一列不是展開的:${JSON.stringify(back.z)}`)
        await page.evaluate(() => window.__shutRow())
      }
      const shut = await settleZones('grow-late', 'short')
      seen[away ? '捲遠時收起' : '捲回來才收起'] = shut.level && shut.tallest < 60 ? '對' : shut.z
      await page.evaluate(() => { window.__openRow = undefined })
    }
    check('H-virtual-return', 'contract', '虛擬捲動、展開狀態在格子外面:捲回來才收起、捲遠時收起 → 各區都縮回標準列高', Object.values(seen).every((v) => v === '對'), seen)
  }
  await fresh('grow-far', 'grow-pin')
  {
    await startCount()
    await page.evaluate(async () => {
      const box = document.querySelector('[data-sheet="grow-far"] [data-datatable-hscroll]')
      for (let y = 0; y <= 2400; y += 60) { box.scrollTop = y; await new Promise(requestAnimationFrame) }
    })
    await d.settle()
    const { passes: measured, full } = await page.evaluate(() => window.__dtHeightSyncStats)
    if (measured === 0) throw new InstrumentError('捲過 60 列,新掛上的列一次都沒有量')
    check('H-virtual-idle', 'contract', '虛擬捲動:一路捲過 60 列 → 只量新掛上的列,全部重量 0 次', full === 0, { measured, full })
  }

  {
    // 每量一趟都要把整張表的列清掉最矮高、重排、寫回;修前打開時量三趟(BL-1418)
    await fresh('grow-late', 'grow-pin'); await startCount()
    await page.evaluate(() => window.__late(4))
    await page.waitForSelector('[data-sheet="grow-late"] [data-datatable-panel="center"] [data-row-index]', { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('資料晚到的表沒有畫出來') })
    await d.settle()
    const opened = await passes(), z = await settleZones('grow-late', 'short')
    const rounds = REACT19_STRICT ? 2 : 1 // 使用端開發模式(--react19-strict)掛上時 effect 清掉再跑一次,監看接兩次、各量一趟;多一趟照樣超過
    check('H-open-once', 'contract', '釘了欄的表打開 → 列高只量一趟、三區等高', opened === rounds && z.level, { opened, rounds, z: z.z })
  }

  // 列容器晚出現、整個換掉之後,照樣看得到格子自己長高(BL-1343)
  for (const [id, title, path] of [
    ['H-late-rows', '先空著、資料晚到', [4]],
    ['H-empty-and-back', '有資料 → 0 筆 → 又有', [4, 0, 4]],
    ['H-virtual-toggle', '列數過虛擬捲動的門檻(4 → 80 列)', [4, 80]],
  ]) {
    await fresh('grow-late')
    for (const n of path) {
      await page.evaluate((x) => window.__late(x), n)
      await page.waitForFunction((x) => (document.querySelectorAll('[data-sheet="grow-late"] [data-datatable-panel="center"] [data-row-index]').length > 0) === x > 0, n, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError(`換成 ${n} 列沒有生效`) })
      await d.settle()
    }
    await d.click('[data-sheet="grow-late"] [data-more="FAR-2"]')
    const open = await settleZones('grow-late', 'tall')
    if (!(open.tallest > 60)) throw new InstrumentError('資料晚到的表:展開之後沒有一區長高')
    check(id, 'contract', `${title},之後格子內容自己長高 → 三區等高`, open.level, open.z)
  }
  {
    // 收起的時機跟著「量完第幾趟」走,不看機器快慢:記次數的那一下排一個微任務,量完、還沒到下一格畫面就收起
    const seen = {}
    for (const at of [0, 1, 2]) {
      await fresh('grow-late')
      await page.evaluate((k) => {
        let n = 0
        window.__shutAt = 0
        window.__openRow = 'FAR-2'
        window.__dtHeightSyncStats = { full: 0, get passes() { return n }, set passes(v) { n = v; if (v === k) { window.__shutAt = k; queueMicrotask(() => window.__shutRow()) } } }
        window.__late(4)
      }, at)
      await page.waitForSelector('[data-sheet="grow-late"] [data-more="FAR-2"]', { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('資料晚到的表沒有畫出來') })
      await d.settle()
      if (!(await page.evaluate(() => window.__shutAt))) { // 沒有量到第 at 趟:等量完再按收起
        const open = await settleZones('grow-late', 'tall')
        if (!(open.tallest > 60)) throw new InstrumentError(`一打開就該展開的那一列沒有長高:${JSON.stringify(open.z)}`)
        await d.click('[data-sheet="grow-late"] [data-more="FAR-2"]')
      }
      const shut = await settleZones('grow-late', 'short')
      seen[at ? `量完第 ${at} 趟就收起` : '之後收起'] = shut.level && shut.tallest < 60 ? '對' : shut.z
    }
    check('H-open-tall', 'contract', '一打開就展開的列,之後或剛量完就收起 → 各區都縮回標準列高', Object.values(seen).every((v) => v === '對'), seen)
  }
  await fresh('grow-late')
  {
    const errors = { 'FAR-2:more': '金額超過合約上限' }
    await page.evaluate((e) => { window.__openRow = undefined; window.__late(4); window.__lateProps({ cellErrors: e }) }, errors)
    await page.waitForSelector('[data-sheet="grow-late"] [data-dt-cell-error]', { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('錯誤訊息沒有出現') })
    await d.settle()
    const want = await zones('grow-late') // 收著、有錯誤訊息的高
    // 清掉、展開,展開著時錯誤才出現(__openRow:格子換結構會重新掛上,掛上時還是展開的)
    await page.evaluate(() => { window.__lateProps({}); window.__openRow = 'FAR-2'; window.__late(0) })
    await d.settle()
    await page.evaluate(() => window.__late(4))
    await settleZones('grow-late', 'tall')
    await d.settle() // 列高的那支看著它了,錯誤才出現
    await page.evaluate((e) => window.__lateProps({ cellErrors: e }), errors)
    await page.waitForSelector('[data-sheet="grow-late"] [data-dt-cell-error]', { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError('錯誤訊息沒有出現') })
    await d.settle()
    const open = await zones('grow-late')
    if (!(rowHeightOf(open[0], 1) > rowHeightOf(want[0], 1) + 30)) throw new InstrumentError(`展開著、有錯誤訊息的那一列沒有比較高:${JSON.stringify({ want, open })}`)
    await page.evaluate(() => window.__shutRow())
    await page.waitForFunction((w) => JSON.stringify(window.__zones('grow-late')) === w, JSON.stringify(want), { timeout: GRACE_MS }).catch(() => {})
    const shut = await zones('grow-late')
    check('H-error-while-open', 'contract', '格子裡展開著時出現錯誤訊息 → 收起後各區都縮回來', JSON.stringify(shut) === JSON.stringify(want), { want, open, shut })
    await page.evaluate(() => { window.__openRow = undefined })
  }
  {
    const seen = {}
    for (const [name, props] of [['藏起來再放回', { columnVisibility: { more: false } }], ['換到左邊再換回', { pinnedLeftColumns: ['moreLeft', 'more'] }]]) {
      await fresh('grow-late')
      await page.evaluate(() => { window.__openRow = 'FAR-2'; window.__late(4) })
      await settleZones('grow-late', 'tall')
      await d.settle()
      const lane = () => page.evaluate(() => document.querySelector('[data-sheet="grow-late"] [data-more="FAR-2"]')?.closest('[data-datatable-panel]').getAttribute('data-datatable-panel'))
      await page.evaluate((p) => window.__lateProps(p), props)
      await d.settle()
      if (await lane() === 'center') throw new InstrumentError(`${name}:那一欄還在中間`)
      await page.evaluate(() => window.__lateProps({}))
      await d.settle()
      const open = await settleZones('grow-late', 'tall')
      if (await lane() !== 'center' || !(open.tallest > 60)) throw new InstrumentError(`${name}:放回來之後那一列不是展開的:${JSON.stringify(open.z)}`)
      await page.evaluate(() => window.__shutRow())
      const shut = await settleZones('grow-late', 'short')
      seen[name] = shut.level && shut.tallest < 60 ? '對' : shut.z
      await page.evaluate(() => { window.__openRow = undefined })
    }
    check('H-cells-back', 'contract', '格子裡展開著時那一欄藏起來再放回、換釘選再換回 → 收起後各區都縮回', Object.values(seen).every((v) => v === '對'), seen)
  }
  await fresh('grow-edit')
  {
    const before = await zones('grow-edit')
    await d.click('[data-sheet="grow-edit"] [data-cell-id="INV-2:memo"]')
    if (!(await page.evaluate(() => document.activeElement?.matches('[data-sheet="grow-edit"] textarea')))) throw new InstrumentError('說明欄沒有進編輯')
    await page.keyboard.press('End')
    for (let i = 0; i < 4; i += 1) await d.press('Shift+Enter')
    const tall = await settleZones('grow-edit', 'tall')
    if (tall.tallest < 60) throw new InstrumentError(`編輯時打了四行,那一列沒有長高:${JSON.stringify(tall.z)}`)
    for (let i = 0; i < 4; i += 1) await d.press('Backspace')
    const erased = await settleZones('grow-edit', 'short')
    for (let i = 0; i < 4; i += 1) await d.press('Shift+Enter')
    await settleZones('grow-edit', 'tall')
    await d.press('Escape')
    if (await page.evaluate(() => !!document.querySelector('[data-sheet="grow-edit"] textarea'))) throw new InstrumentError('按了 Esc 還在編輯')
    const after = await settleZones('grow-edit', 'short')
    check('H-edit-escape', 'contract', '換行欄編輯時撐高 → 按 Esc → 三區縮回編輯前的高', JSON.stringify(after.z) === JSON.stringify(before), { before, tall: tall.z, after: after.z })

    await page.evaluate(() => window.__editErrors({ 'INV-2:memo': '說明不能空白' }))
    const withError = await settleZones('grow-edit', 'tall')
    if (withError.tallest < 60) throw new InstrumentError(`錯誤訊息出現後那一列沒有長高:${JSON.stringify(withError.z)}`)
    await d.click('[data-sheet="grow-edit"] [data-cell-id="INV-2:memo"]')
    const editing = await settleZones('grow-edit', 'short')
    if (!(await page.evaluate(() => document.activeElement?.matches('[data-sheet="grow-edit"] textarea')))) throw new InstrumentError('有錯誤訊息的說明欄沒有進編輯')
    await d.press('Escape')
    const ok = [erased, editing].map(({ level, tallest }) => level && tallest < 60)
    check('H-edit-backspace', 'contract', '編輯時打了幾行又刪掉、有錯誤訊息的格進編輯 → 還在編輯時各區就縮回', ok.every(Boolean), { tall: tall.z, erased: erased.z, withError: withError.z, editing: editing.z })
  }
  // 刪、插、排序:元素照列 id 沿用、只換了第幾列,自己的高沒變,瀏覽器不會通知重量(0.1.0-beta.167 每次重畫都重量,沒有這個問題)
  for (const [id, what, move] of [
    ['H-moved-delete', '刪掉上面的一列', () => window.__moveRows((rows) => rows.filter((_, i) => i !== 3))],
    ['H-moved-insert', '在最上面插一列', () => window.__moveRows((rows) => [{ id: 'MIX-new', title: '新的一期', qty: 1, memo: '月結' }, ...rows])],
    ['H-moved-sort', '依數量排序', () => window.__moveRows((rows) => [...rows].sort((a, b) => a.qty - b.qty))],
  ]) {
    await fresh('mixed-rows')
    await page.evaluate(() => { document.querySelector('[data-sheet="mixed-rows"] [data-datatable-hscroll]').scrollTop = 900 })
    await d.settle()
    const before = await page.evaluate(() => window.__rowGaps())
    if (before.gaps.length || before.first < 5 || before.tall < before.short + 10) throw new InstrumentError(`列有高有矮的表捲到中間,一開始就不對(要接著、不從第一列起、有高有矮):${JSON.stringify(before)}`)
    await page.evaluate(move)
    await page.waitForFunction((text) => window.__rowGaps().text !== text, before.text, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError(`${what}之後掛著的列沒有換`) })
    await d.settle()
    const { gaps } = await page.evaluate(() => window.__rowGaps())
    check(id, 'contract', `虛擬捲動、捲到中間 → ${what} → 每一列都接著上一列`, gaps.length === 0, { gaps })
  }

  await fresh('grow-pin', 'grow-two', 'a')
  {
    // 真的字型兩種先後都會發生、挑不了;這裡在影格開頭讓列長高、當場發通知,觀察者的回呼一定在同一個影格、寫回畫面之前到。
    // 頁上每一張表都聽這則通知、計數共用,所以先空發一次數出「每張表各一次」是幾次
    const fontDone = async (height) => {
      await startCount()
      await page.evaluate((h) => new Promise((done) => requestAnimationFrame(() => {
        if (h) document.querySelector('[data-sheet="grow-pin"] [data-more="INV-2"]').parentElement.style.height = h
        document.fonts.dispatchEvent(new Event('loadingdone'))
        done()
      })), height)
      const z = height ? await settleZones('grow-pin', 'tall') : null
      await d.settle()
      return { z, count: await passes() }
    }
    const idle = await fontDone('')
    const { z, count } = await fontDone('90px')
    if (idle.count === 0) throw new InstrumentError('發了「字型載完」,一張表都沒有重量')
    check('H-font-once', 'contract', '「字型載完」先到、換好的排版後到 → 每張表照樣只重量一次、三區等高', count === idle.count && z.level && z.tallest > 60, { count, idle: idle.count, z: z.z })
  }

  // ── (W)字打到一半切換 → 存進去的是打的那幾個字 ──
  for (const [id, title, sheet] of [['W-inline-draft', '就地編輯', false], ['W-sheet-draft', '試算表', true]]) {
    const saved = {}
    for (const [name, from, to] of [
      ['4 → 60 列', { n: 4, max: 240 }, { n: 60 }], ['60 → 4 列', { n: 60, max: 240 }, { n: 4 }],
      ['60 列,有高度上限 → 沒有', { n: 60, max: 240 }, { max: 'none' }], ['60 列,沒有高度上限 → 有', { n: 60, max: 'none' }, { max: 240 }],
    ]) {
      await fresh('draft')
      await page.evaluate((x) => { window.__drafts = []; window.__draft(x) }, { ...from, sheet }); await d.settle()
      await d.click('[data-sheet="draft"] [data-cell-id="FAR-2:title"]')
      if (sheet) await page.keyboard.press('Enter')
      await d.settle()
      if (!(await page.evaluate(() => document.activeElement?.matches('[data-sheet="draft"] input')))) throw new InstrumentError(`(W)${title}:格子沒有進編輯`)
      await page.keyboard.press('ControlOrMeta+a'); await page.keyboard.type('打到')
      await page.evaluate((x) => window.__draft(x), to); await d.settle()
      await page.keyboard.type('一半'); await page.keyboard.press('Enter'); await d.settle()
      saved[name] = await page.evaluate(() => window.__drafts.join('、') || '沒有存')
    }
    check(id, 'contract', `${title}:字打到一半,列數或高度上限變了 → 接著打、按 Enter,存進去的是整串`, Object.values(saved).every((v) => v === '打到一半'), saved)
  }
  // 每一列就是一個盒子:外面再包一層的話,200 列 × 三區開表多 600 個元素、約 20 毫秒(BL-1418)
  {
    const got = {}
    for (const [name, x] of [['整張都畫', { n: 60, max: 'none' }], ['虛擬捲動', { n: 60, max: 240 }]]) {
      await fresh('draft')
      await page.evaluate((x) => window.__draft(x), x); await d.settle()
      got[name] = await page.evaluate(() => {
        const rows = [...document.querySelectorAll('[data-sheet="draft"] [data-datatable-rows] [data-row-index]')]
        return { rows: rows.length, virtual: rows.some((r) => r.hasAttribute('data-index')), wrapped: rows.filter((r) => !r.parentElement.hasAttribute('data-datatable-panel')).length }
      })
    }
    if (got.整張都畫.rows < 60 || got.整張都畫.virtual || !got.虛擬捲動.virtual) throw new InstrumentError(`(W)兩種模式沒有都量到:${JSON.stringify(got)}`)
    check('W-one-box-per-row', 'contract', '整張都畫、虛擬捲動:每一列都直接放在那一區裡,外面沒有多包一層', Object.values(got).every((g) => g.wrapped === 0), got)
  }
  // 虛擬捲動的列自己寫位置:上面的列長高 → 沿用的列也跟著往下,一列接一列
  {
    await fresh('draft')
    await page.evaluate(() => window.__draft({ n: 60, max: 240 })); await d.settle()
    const gaps = () => page.evaluate(() => {
      const rows = [...document.querySelectorAll('[data-sheet="draft"] [data-datatable-panel="center"] [data-row-index]')].map((r) => r.getBoundingClientRect())
      return { rows: rows.length, first: Math.round(rows[0]?.height ?? 0), off: Math.max(...rows.slice(1).map((r, i) => Math.abs(r.top - rows[i].bottom))) }
    })
    const before = await gaps()
    await page.evaluate(() => { document.querySelector('[data-sheet="draft"] [data-datatable-panel="center"] [data-row-index="0"] > [data-column-id]').style.minHeight = '90px' }); await d.settle()
    const after = await gaps()
    if (!before.rows || !after.rows) throw new InstrumentError(`(W)虛擬捲動的列沒有畫出來:${JSON.stringify({ before, after })}`)
    if (after.first < before.first + 20) throw new InstrumentError(`(W)第一列沒有長高:${JSON.stringify({ before, after })}`)
    check('W-rows-stay-stacked', 'contract', '虛擬捲動:第一列自己長高 → 下面沿用的列都跟著往下,一列接一列', before.off < 0.5 && after.off < 0.5, { before, after })
  }
  // 開、關分頁 / 列拖曳 / 欄位重排:整張表會重新掛上 → 編輯中先不換;Enter 與點表頭兩種結束,結束後才換、焦點不掉到頁面
  for (const [id, title, key, mark] of [
    ['W-toggle-pagination', '分頁', 'paged', '[data-layout-region="control-row"]'], ['W-toggle-row-drag', '列拖曳', 'rowDrag', '[data-sortable-row-id]'], ['W-toggle-column-reorder', '欄位重排', 'reorder', '[data-dt-overlay-host]'],
  ]) {
    const errs = []
    const shown = () => page.evaluate((s) => !!document.querySelector(`[data-sheet="draft"] ${s}`), mark)
    for (const sheet of [false, true]) for (const on of [true, false]) for (const end of ['Enter', '點表頭']) {
      const name = `${sheet ? '試算表' : '就地編輯'}${on ? '打開' : '關掉'} ${end}`
      await fresh('draft')
      await page.evaluate((x) => { window.__drafts = []; window.__draft(x) }, { sheet, [key]: !on }); await d.settle()
      if ((await shown()) === on) throw new InstrumentError(`(W)${name}:起始狀態不對`)
      await d.click('[data-sheet="draft"] [data-cell-id="FAR-2:title"]')
      if (sheet) await page.keyboard.press('Enter')
      await d.settle()
      if (!(await page.evaluate(() => document.activeElement?.matches('[data-sheet="draft"] input')))) throw new InstrumentError(`(W)${name}:格子沒有進編輯`)
      await page.keyboard.press('ControlOrMeta+a'); await page.keyboard.type('打到')
      await page.evaluate((x) => window.__draft(x), { [key]: on }); await d.settle()
      if ((await shown()) === on) errs.push(`${name}:編輯中就換了`)
      await page.keyboard.type('一半')
      if (end === 'Enter') await page.keyboard.press('Enter')
      else await d.click('[data-sheet="draft"] [role="columnheader"][data-column-id="title"]')
      await d.settle()
      const got = await page.evaluate(() => ({ saved: window.__drafts.join('、') || '沒有存', lost: document.activeElement === document.body }))
      if (got.saved !== '打到一半') errs.push(`${name}:存成「${got.saved}」`)
      if ((await shown()) !== on) errs.push(`${name}:編輯結束沒有換`)
      if (got.lost) errs.push(`${name}:焦點掉到頁面`)
    }
    check(id, 'contract', `字打到一半開、關${title} → 先照舊的畫,存進去的是整串;編輯結束才換,焦點留在表格`, errs.length === 0, errs)
  }
  // 編輯結束、整張表重新掛上的同一刻就接好:每一格都看焦點在哪,不能有一格落在頁面
  {
    const seen = {}
    for (const [name, sheet, want] of [['就地編輯', false, 'FAR-2:title'], ['試算表', true, '表格']]) {
      await fresh('draft')
      await page.evaluate((x) => window.__draft(x), { sheet }); await d.settle()
      await d.click('[data-sheet="draft"] [data-cell-id="FAR-2:title"]')
      if (sheet) await page.keyboard.press('Enter')
      await d.settle()
      if (!(await page.evaluate(() => document.activeElement?.matches('[data-sheet="draft"] input')))) throw new InstrumentError(`(W)${name}:格子沒有進編輯`)
      await page.evaluate(() => window.__draft({ rowDrag: true })); await d.settle()
      await page.evaluate(() => {
        const at = () => { const a = document.activeElement; return a?.closest('[data-cell-id]')?.getAttribute('data-cell-id') ?? (a?.matches('[data-sheet="draft"] [data-data-table-outer]') ? '表格' : a === document.body ? '頁面' : a?.tagName) }
        const seen = window.__seen = []
        const tick = () => { if (seen.at(-1) !== at()) seen.push(at()); window.__tick = requestAnimationFrame(tick) }
        tick()
      })
      await page.keyboard.press('Enter'); await d.settle()
      seen[name] = await page.evaluate(() => { cancelAnimationFrame(window.__tick); return window.__seen.join(' → ') })
      if (!(await page.evaluate(() => !!document.querySelector('[data-sheet="draft"] [data-sortable-row-id]')))) throw new InstrumentError(`(W)${name}:編輯結束沒有換`)
      seen[name] = seen[name] === [...new Set(['FAR-2:title', want])].join(' → ') ? '對' : seen[name]
    }
    check('W-toggle-at-once', 'contract', '編輯結束、整張表重新掛上 → 同一刻焦點就在那一格(試算表 = 表格),沒有一格落在頁面', Object.values(seen).every((v) => v === '對'), seen)
  }
  // 換完焦點跟著那一筆:第 2 頁關分頁 → 同一筆(列號變了);編輯中 / 沒在編輯,那一筆在別頁 → 停在表格
  {
    const toggled = async (from, to, typing) => {
      await fresh('draft')
      await page.evaluate((x) => window.__draft(x), { n: 60, max: 'none', ...from }); await d.settle()
      const cell = '[data-sheet="draft"] [data-cell-id="FAR-25:title"]'
      if (typing) await d.click(cell); else await page.evaluate((s) => document.querySelector(s)?.focus(), cell)
      await d.settle()
      if (!(await page.evaluate((s) => document.querySelector(s)?.contains(document.activeElement), cell))) throw new InstrumentError('(W)焦點沒有放到那一筆上')
      await page.evaluate((x) => window.__draft(x), to); await d.settle()
      if (typing) { await page.keyboard.press('Enter'); await d.settle() }
      return page.evaluate(() => { const a = document.activeElement; return a?.closest('[data-cell-id]')?.getAttribute('data-cell-id') ?? (a?.matches('[data-sheet="draft"] [data-data-table-outer]') ? '表格' : a === document.body ? '頁面' : a?.tagName) })
    }
    await fresh('draft')
    const sizes = []
    for (const next of [{ n: 60, max: 'none', paged: true, pageSize: 5 }, { pageSize: 8 }, { paged: false }, { paged: true }]) {
      await page.evaluate((x) => window.__draft(x), next); await d.settle()
      sizes.push(await page.evaluate(() => new Set([...document.querySelectorAll('[data-sheet="draft"] [data-row-index]')].map((r) => r.dataset.rowIndex)).size))
    }
    check('W-page-size-on-open', 'contract', '執行中打開分頁、每頁 5 筆 → 5 列;打開之後改成 8 不生效;關掉 60 列;再打開 → 8 列', sizes.join() === '5,5,60,8', sizes)
    const paged = () => page.evaluate(() => { const rows = [...document.querySelectorAll('[data-sheet="draft"] [data-row-index]')]; return `${new Set(rows.map((r) => r.dataset.rowIndex)).size} 列,從${rows[0]?.querySelector('[data-cell-id$=":title"]')?.dataset.cellId.split(':')[0]}` })
    await fresh('draft')
    await page.evaluate((x) => window.__draft(x), { n: 60, max: 'none', paged: true, pageSize: 5, pageSizeOptions: [5, 10] }); await d.settle()
    await d.click('[data-sheet="draft"] [role="combobox"]'); await d.settle()
    await page.locator('[role="option"]').filter({ hasText: '10' }).click(); await d.settle()
    const picked = [await paged()]
    for (const on of [false, true]) { await page.evaluate((x) => window.__draft(x), { paged: on }); await d.settle(); picked.push(await paged()) }
    check('W-picked-stays', 'contract', '使用者把每頁 5 筆改成 10 筆 → 關掉分頁、再打開 → 還是 10 筆', picked.join('|') === '10 列,從FAR-1|60 列,從FAR-1|10 列,從FAR-1', picked)
    await fresh('draft')
    await page.evaluate((x) => window.__draft(x), { n: 60, max: 'none', page: undefined, defaultPage: 2, pageSize: 5 }); await d.settle()
    await page.evaluate(() => window.__draft({ paged: true })); await d.settle()
    const opensAt = await paged()
    check('W-default-page-on-open', 'contract', '執行中打開分頁、defaultPage 2、每頁 5 筆 → 停在第 2 頁(第 6 筆起)', opensAt === '5 列,從FAR-6', opensAt)
    const record = await toggled({ paged: true, page: 2 }, { paged: false })
    check('W-toggle-record', 'contract', '焦點在第 2 頁的格上,關掉分頁 → 焦點還在同一筆的同一格', record === 'FAR-25:title', record)
    const away = { 編輯中: await toggled({}, { paged: true }, true), 沒在編輯: await toggled({}, { paged: true }, false) }
    // 焦點在分頁列上:整條也一起重新掛上(BL-1358)
    const pager = async (name, to) => {
      await fresh('draft')
      await page.evaluate((x) => window.__draft(x), { n: 60, max: 'none', paged: true, page: 2 }); await d.settle()
      const on = await page.evaluate((s) => { const el = [...document.querySelectorAll('[data-sheet="draft"] nav button')].find((b) => (b.getAttribute('aria-label') ?? b.textContent) === s); el?.focus(); window.__bar = el?.closest('nav'); return !!el && document.activeElement === el }, name)
      if (!on) throw new InstrumentError(`(W)焦點沒有放到分頁列的「${name}」上`)
      await page.evaluate((x) => window.__draft(x), to); await d.settle()
      const got = await page.evaluate(() => { const a = document.activeElement; return { same: window.__bar.isConnected, at: a?.closest('nav') ? a.getAttribute('aria-label') ?? a.textContent : a?.matches('[data-data-table-outer]') ? '表格' : a === document.body ? '頁面' : a?.tagName } })
      if (got.same) throw new InstrumentError('(W)分頁列沒有重新掛上 —— 量不到')
      return got.at
    }
    const kept = { '列拖曳,下一頁': [await pager('下一頁', { rowDrag: true }), '下一頁'], '列拖曳,頁碼 3': [await pager('3', { rowDrag: true }), '3'], '欄位重排,下一頁': [await pager('下一頁', { reorder: true }), '下一頁'], '列拖曳、筆數同時變少,頁碼 3': [await pager('3', { rowDrag: true, n: 30 }), '2'] }
    check('W-toggle-pager', 'contract', '焦點在分頁列上,打開列拖曳 / 欄位重排 → 還在同一顆;那一頁不在了 → 目前頁', Object.values(kept).every(([got, want]) => got === want), kept)
    check('W-toggle-elsewhere', 'contract', '打開分頁後那一筆不在這一頁 → 焦點停在表格,不掉到頁面', Object.values(away).every((v) => v === '表格'), away)
  }
  {
    await fresh('draft', 'paged-spots')
    await page.evaluate(() => window.__draft({ n: 0, paged: true })); await d.settle()
    const same = []
    for (const n of [4, 0, 4]) {
      await page.evaluate(() => { window.__root = document.querySelector('[data-sheet="draft"] [data-data-table-outer]') })
      await page.evaluate((x) => window.__draft({ n: x }), n); await d.settle()
      const seen = await page.evaluate(() => ({ same: window.__root === document.querySelector('[data-sheet="draft"] [data-data-table-outer]'), rows: document.querySelectorAll('[data-sheet="draft"] [data-row-index]').length }))
      if ((seen.rows > 0) !== (n > 0)) throw new InstrumentError(`(W)分頁的表換成 ${n} 列沒有生效`)
      same.push(seen.same)
    }
    const spots = {}
    for (const [name, state] of [['沒資料', { n: 0, loading: false }], ['載入中', { n: 0, loading: true }], ['有資料', { n: 4, loading: false }]]) {
      await page.evaluate((x) => window.__paged(x), state); await d.settle()
      spots[name] = await page.evaluate(() => {
        const box = (s) => document.querySelector(`[data-sheet="paged-spots"] ${s}`)?.getBoundingClientRect()
        const end = box('[data-spot="spaced"] [data-layout-region="control-row"]') ?? box('[data-spot="spaced"] [data-data-table-outer]')
        const own = box('[data-spot="own-margin"] [data-data-table-outer]')
        return { 自己有高: Math.round(box('[data-spot="own-height"] [data-data-table-outer]').height), 自己有外距: Math.round(box('[data-spot="own-margin"] > p').top - own.bottom), 間距: Math.round(box('[data-spot="spaced"] > p').top - end.bottom), 高: Math.round(box('[data-spot="stretched"] [data-data-table-outer]').height) }
      })
    }
    check('W-paged-own-margin', 'contract', '有分頁的表自己寫了下外距(mb-6)、外層也用外距排:沒資料、載入中時取大的那個(24),不相加', spots.沒資料.自己有外距 === 24 && spots.載入中.自己有外距 === 24, spots)
    check('W-paged-own-height', 'contract', '有分頁的表自己寫了固定高(h-80):沒資料、載入中、有資料都是 320', Object.values(spots).every((s) => s.自己有高 === 320), spots)
    check('W-paged-spacing', 'contract', '有分頁的表:沒資料、載入中、有資料,跟下一段的間距都是 16;沒資料、載入中時照樣填滿固定高的格線',
      Object.values(spots).every((s) => s.間距 === 16) && spots.沒資料.高 === 400 && spots.載入中.高 === 400, spots)
    await page.evaluate(() => window.__paged({ n: 0, loading: false })); await d.settle()
    for (const h of ['110px', '420px']) { await page.evaluate((x) => { document.querySelector('[data-spot="filled"]').style.height = x }, h); await page.waitForTimeout(400) } // 固定等待:換完之後畫面要停住,沒有元素可以等
    const tall = await page.evaluate(() => ['spaced', 'filled'].map((s) => Math.round(document.querySelector(`[data-spot="${s}"] [data-data-table-outer]`).getBoundingClientRect().height)))
    check('W-paged-fill', 'contract', '有分頁、撐滿高度的表沒資料時,外框壓矮再放高 → 長回來,跟不撐滿的一樣高', tall[0] > 100 && tall[0] === tall[1], tall)
    check('W-paged-same-table', 'contract', '有分頁的表:0 → 4 → 0 → 4 筆,表格都是同一個元素', same.every(Boolean), same)
  }

  // ── (P)捲到一半藏起來再打開 → 停在原處 ──
  const farAt = () => page.evaluate(() => {
    const root = document.querySelector('[data-sheet="far"]')
    const box = root.querySelector('[data-datatable-hscroll]')
    return { x: Math.round(box.scrollLeft), y: Math.round(box.scrollTop), proxyX: Math.round(root.querySelector('[data-datatable-hscroll-proxy]')?.scrollLeft ?? 0), rows: root.querySelector('[data-datatable-rows]').style.height }
  })
  await fresh('far')
  await page.evaluate(() => { const box = document.querySelector('[data-sheet="far"] [data-datatable-hscroll]'); box.scrollLeft = 200; box.scrollTop = 100 })
  await d.settle()
  {
    const before = await farAt()
    if (before.x !== 200 || before.y !== 100 || before.proxyX !== 200) throw new InstrumentError(`租金表沒有捲到 200 / 100:${JSON.stringify(before)}`)
    // 等畫面上的列都量過高、而且捲動停了:還沒量過就藏,列被量成 0 高也看不出來(慢的機器上改壞不會紅)。
    // 自己的觀察者比表格的晚掛,收到每一列 = 表格那支也收到了;同一批列、同樣的位置連續 400ms 不變才往下。
    const measured = await page.evaluate((cap) => new Promise((done) => {
      const root = document.querySelector('[data-sheet="far"]')
      const seen = new Set()
      const ro = new ResizeObserver((entries) => { for (const e of entries) if (e.contentRect.height > 0) seen.add(e.target) })
      const watched = new Set()
      const began = performance.now()
      let last = ''
      let since = began
      const step = (now) => {
        const rows = [...root.querySelectorAll('[data-datatable-panel="center"] [data-row-auto][data-row-index]')].map((row) => row.parentElement)
        for (const row of rows) if (!watched.has(row)) { watched.add(row); ro.observe(row) }
        const key = root.querySelector('[data-datatable-hscroll]').scrollTop + '|' + rows.map((row) => row.style.top).join()
        if (key !== last) { last = key; since = now }
        const ok = rows.length > 0 && rows.every((row) => seen.has(row)) && now - since > 400
        if (ok || now - began > cap) { ro.disconnect(); done(ok) } else requestAnimationFrame(step)
      }
      requestAnimationFrame(step)
    }), WAIT_CAP_MS)
    if (!measured) throw new InstrumentError('租金表的列一直沒量完')
    await page.evaluate(() => window.__hideFar(true))
    await d.settle()
    if ((await page.evaluate(() => document.querySelector('[data-sheet="far"]').offsetWidth)) !== 0) throw new InstrumentError('租金表沒有藏起來')
    const hidden = await farAt()
    await page.evaluate(() => window.__hideFar(false))
    await d.settle()
    const after = await farAt()
    check('P-hide-keeps-x', 'contract', '橫捲到一半 → 藏起來 → 打開 → 橫向與橫向捲軸都在原處', after.x === before.x && after.proxyX === before.proxyX, { before, after })
    // 藏著時的總高也要看:列被量成 0 高時,打開後往下推多少看當時量過哪些列,有的表剛好補回原位
    check('P-hide-keeps-y', 'contract', '直捲到一半 → 藏起來(列高總和不變)→ 打開 → 直向在原處', after.y === before.y && hidden.rows === before.rows && parseFloat(before.rows) > 0, { before, hidden, after })
  }

  // 剛捲完就藏起來:停住的判定要等 150ms,到的時候表已經藏著、捲動位置讀到 0
  {
    await fresh('far')
    await installFrameClock()
    await page.evaluate(async () => {
      const box = document.querySelector('[data-sheet="far"] [data-datatable-hscroll]'), clock = window.__frameClock(), frame = () => new Promise(requestAnimationFrame)
      box.scrollTop = 1200
      await frame(); await frame()
      window.__farY = Math.round(box.scrollTop); window.__hideFar(true)
      await clock.wait(400) // 停住的判定(150ms 的計時器加一個畫面更新)要在藏著的時候跑完
      clock.stop()
    })
    if ((await page.evaluate(() => document.querySelector('[data-sheet="far"]').offsetWidth)) !== 0) throw new InstrumentError('租金表沒有藏起來')
    await page.evaluate(() => window.__hideFar(false))
    await d.settle()
    const seen = await page.evaluate(() => {
      const box = document.querySelector('[data-sheet="far"] [data-datatable-hscroll]')
      const top = box.querySelector('.dtHeaderRowGroup').getBoundingClientRect().bottom, bottom = box.getBoundingClientRect().bottom
      const rowEls = [...box.querySelectorAll('[data-datatable-panel="center"] [data-row-index]')], rows = rowEls.map((row) => row.getBoundingClientRect())
      let blank = 0
      for (let y = top + 2; y < bottom - 2; y += 4) if (!rows.some((b) => y >= b.top - 1 && y <= b.bottom + 1)) blank += 4
      return { before: window.__farY, y: Math.round(box.scrollTop), row: Math.min(...rowEls.filter((_, i) => rows[i].bottom > top + 1).map((row) => +row.dataset.rowIndex)), high: Math.round(rows[0]?.height ?? 0), visible: Math.round(bottom - top), blank }
    })
    if (seen.before < 600 || seen.visible < 100) throw new InstrumentError(`租金表沒有捲下去、或看不到列:${JSON.stringify(seen)}`)
    check('P-hide-mid-scroll', 'contract', '剛捲完就藏起來 → 打開 → 還在原處,看得到的還是那幾列', seen.blank === 0 && seen.y === seen.before && seen.row === Math.floor(seen.y / seen.high), seen)
  }

  // 真正畫出來的第一格:在那一格的 rAF 裡送訊息,畫完才輪到它讀
  for (const [id, what, width, atOnce, fling] of [['P-first-frame-rows', '藏起來 → 打開 → 第一格就有列,而且是原來那幾列(格子裡展開的明細、打到一半的字都還在)', null], ['P-first-frame-width', '藏著時換寬度 → 打開 → 第一格就跟停下後一樣', 1400], ['P-first-frame-at-once', '捲的同一刻就藏、停住的判定還沒到就打開 → 第一格就是那裡的幾列', null, true], ['P-first-frame-mid-fling', '連續快捲途中藏一下就打開 → 第一格就是那裡的幾列', null, true, true]]) {
    const read = () => {
      const box = document.querySelector('[data-sheet="far"] [data-datatable-hscroll]')
      const at = (el) => { const b = el.getBoundingClientRect(); return [b.x, b.y, b.width, b.height].map(Math.round).join() }
      const top = box.querySelector('.dtHeaderRowGroup').getBoundingClientRect().bottom, bottom = box.getBoundingClientRect().bottom
      const rowEls = [...box.querySelectorAll('[data-datatable-panel="center"] [data-row-index]')].filter((row) => { const b = row.getBoundingClientRect(); return b.bottom > top + 1 && b.top < bottom - 1 }), rows = rowEls.map((row) => row.getBoundingClientRect())
      let blank = 0
      for (let y = top + 2; y < bottom - 2; y += 4) if (!rows.some((b) => y >= b.top - 1 && y <= b.bottom + 1)) blank += 4
      return { y: Math.round(box.scrollTop), row: Math.min(...rowEls.map((row) => +row.dataset.rowIndex)), high: Math.round(rows[0]?.height ?? 0), blank, visible: Math.round(bottom - top), box: at(box), header: [...box.querySelectorAll('[role="columnheader"]')].map(at).join(' '), remounted: rowEls.filter((row) => !row.__kept).length }
    }
    await fresh('far')
    await installFrameClock()
    const first = await (async () => {
      if (!atOnce) await page.evaluate(() => { document.querySelector('[data-sheet="far"] [data-datatable-hscroll]').scrollTop = 600 })
      await page.waitForTimeout(400) // 固定等待:停住的判定要在藏起來之前跑完(藏著時才跑的那一種由 P-hide-mid-scroll 判)
      await d.settle()
      // 停住之後才藏的:列做記號,打開後沒有記號的 = 藏著時被拆掉、重新掛上的
      if (!atOnce) await page.evaluate(() => { for (const row of document.querySelectorAll('[data-sheet="far"] [data-row-index]')) row.__kept = true; window.__hideFar(true) })
      await d.settle()
      if (width) await page.evaluate((px) => window.__sizeFar(px), width)
      await d.settle()
      return page.evaluate(async ([source, atOnce, fling]) => {
        const now = new Function(`return (${source})()`), frame = () => new Promise(requestAnimationFrame)
        const sheet = document.querySelector('[data-sheet="far"]'), box = sheet.querySelector('[data-datatable-hscroll]')
        const clock = window.__frameClock()
        if (fling) {
          const stats = window.__dtRowRenderStats = { renders: 0, fresh: 0 }
          for (let i = 1; i <= 3; i++) { box.scrollTop = Math.round(i * 1.2 * box.clientHeight); await frame() }
          window.__flingY = Math.round(box.scrollTop)
          const batch = stats.scrollBatch
          window.__hideFar(true)
          await frame(); await frame()
          delete window.__dtRowRenderStats
          // 分批補列要在「位置 60ms 沒變」之前藏完再打開:量具的時鐘兩格 = 32ms
          if (!batch || sheet.offsetWidth) return { missed: `分批中 ${batch},藏著時寬 ${sheet.offsetWidth}` }
        } else if (atOnce) {
          box.scrollTop = 600
          window.__hideFar(true)
          // 三個畫面更新:那一筆捲動在藏著時送到;量具的時鐘三格 = 48ms,停住的判定(150ms)還沒到就打開
          let hid = true
          for (let i = 0; i < 3; i++) { await frame(); if (sheet.offsetWidth) hid = false }
          if (!hid) return { missed: '三格裡有一格沒有藏著' }
        }
        // 離開畫面更新的回呼再打開:在回呼裡打開,那一格這一次就畫掉了,接著讀到的是第二格
        await new Promise((done) => setTimeout(done, 0))
        return new Promise((done) => {
          window.__hideFar(false)
          requestAnimationFrame(() => {
            const painted = new MessageChannel()
            // 讀完再走 400ms:打開後的停住判定(150ms)之後把兩側的列補滿,藏著時量錯的列高到這時才把位置推走,停下後的那一次要讀在它後面
            painted.port1.onmessage = async () => { const seen = now(); await clock.wait(400); clock.stop(); done(seen) }
            painted.port2.postMessage(0)
          })
        })
      }, [read.toString(), !!atOnce, !!fling])
    })()
    if (first.missed) throw new InstrumentError(`${id}:沒有量到要量的情境(${first.missed})`)
    await d.settle()
    const end = await page.evaluate(read)
    if (end.visible < 100 || !end.header) throw new InstrumentError(`租金表停下後看不到列:${JSON.stringify(end)}`)
    // 每一列一樣高,看得到的第一列由位置算得出來。只看位置與空白不夠:藏著時列高記成 0,位置照樣停在 600、也沒有空白,看到的卻是下面四十幾列的那幾列(2026-12-28)
    check(id, 'contract', what, first.y === (fling ? await page.evaluate(() => window.__flingY) : 600) && first.row === Math.floor(first.y / first.high) && first.blank === 0 && (id !== 'P-first-frame-rows' || first.remounted === 0) && JSON.stringify(first) === JSON.stringify(end), { first, end })
  }

  // ── (E)打字的格按 Tab 離開 = 存檔 ──
  const typeInto = async (text) => {
    if (!(await page.evaluate(() => document.activeElement?.matches('[data-sheet="vendors"] input')))) throw new InstrumentError('供應商表的格沒有進編輯(焦點不在輸入框)')
    await page.keyboard.press('ControlOrMeta+A')
    await d.type(text)
    await d.press('Tab')
  }
  await fresh('vendors')
  await d.click('[data-cell-id="V-1:name"]')
  await typeInto('宏碁資訊')
  check('C-text-tab-commits', 'control', '文字格打完按 Tab → 存進去', (await page.evaluate(() => window.__vendor.name)) === '宏碁資訊', await page.evaluate(() => window.__vendor))
  await fresh('vendors')
  await page.hover('[data-cell-id="V-1:site"]')
  await d.settle()
  await d.click('[data-cell-id="V-1:site"] [data-link-edit]')
  await typeInto('https://example.com/new')
  check('E-url-tab-commits', 'contract', '網址格打完按 Tab → 存進去的是新網址', (await page.evaluate(() => window.__vendor.site)) === 'https://example.com/new', await page.evaluate(() => window.__vendor))
  return { label, checks }
}

const STYLE = await compileDsCss({ root: SOURCE_ROOT, extraSources: [HARNESS] })
const VIEWPORT = { width: 1280, height: 960 }

async function runVariant(page, label, mutate, style = STYLE, steps = runChecks) {
  const code = await bundleDsHarness({ root: SOURCE_ROOT, harness: HARNESS, harnessName: 'data-table-click-outside-harness.tsx', mutate })
  mutate?.assertApplied?.()
  const { pageErrors, dispose } = await mountHarness(page, code, 'main[data-scene]'), watch = watchPage(page, pageErrors)
  try {
    await page.addStyleTag({ content: style })
    return await watch.judge(() => steps(page, label))
  } finally {
    watch.dispose()
    dispose()
  }
}

function report({ label, checks }) {
  console.log(`\n── ${label} ──`)
  for (const c of checks) {
    console.log(`  ${c.pass ? '✓' : '✗'} ${c.id.padEnd(28)} ${c.kind === 'control' ? '[對照] ' : ''}${c.title}`)
    if (!c.pass) console.log(`      實得:${JSON.stringify(c.detail)}`)
  }
}
const redIds = (checks) => checks.filter((c) => !c.pass).map((c) => c.id).sort()
/** 判定紅的那一行 —— 判定模式與 selftest 基準共用(npm 別名與 CI 只跑 --selftest,基準紅就是產品裁決,不能只印「量具不可信」) */
const verdictRedLine = (red) => `\n✗ 試算表點外清除 / 選取保留 / 各區等高 / 藏後位置 / Tab 存檔:${red.length} 條不符(${red.join(' / ')})—— SSOT data-table.spec.md「試算表模式」、data-table.tsx 點外清除`

try {
  const lanes = pageLanes({
    launch: () => launchBrowserOrSkip({}, { hint: '這支閘不需要 storybook 建置,只需要 Chromium' }),
    openPage: async (browser) => (await browser.newContext({ viewport: VIEWPORT, reducedMotion: 'reduce' })).newPage(),
  })
  const rootLabel = SOURCE_ROOT === REPO_ROOT ? '本 repo' : SOURCE_ROOT
  if (PLAN_ONLY) { /* 不跑本體,分法在檔尾印 */ }
  else if (!SELFTEST && SHARD && SHARD.k > 0) console.log(`· 判定第 ${SHARD.k}/${SHARD.n} 片:本體在第 0 片`)
  else if (noBody()) console.log(`· data-table-click-outside 本體:分片 ${SHARD.k}/${SHARD.n} 不跑(${MUTANTS.length} 個突變集中在第 1–${bodyShardCount(SHARD.n)} 片)`)
  else if (!SELFTEST) {
    const [result] = await runLanes({ items: [null], ...lanes, run: (_, { page }) => runVariant(page, `原始碼 = ${rootLabel}`, null) })
    report(result)
    const red = redIds(result.checks)
    if (red.length) {
      console.log(verdictRedLine(red))
      process.exitCode = 1
    } else {
      console.log(`\n✓ 試算表點外清除 / 選取保留 / 各區等高 / 藏後位置 / Tab 存檔:${result.checks.length} 條全綠(含 ${result.checks.filter((c) => c.kind === 'control').length} 條對照)`)
    }
  } else {
    const problems = []
    // 頁面丟例外判產品紅:走這支自己的那一趟驗(跟基準同一片)
    if (OWNER) problems.push(...await pageExceptionControl({ open: async () => { const b = await launchBrowserOrSkip({}, { hint: '這支閘不需要 storybook 建置,只需要 Chromium' }); return { page: await (await b.newContext({ viewport: VIEWPORT })).newPage(), close: () => b.close() } }, go: (p, steps) => runVariant(p, '對照', null, STYLE, steps) }))
    const mine = MUTANTS.filter((_, i) => !SHARD || shardOfMutant(i, SHARD.n) === SHARD.k)
    if (!OWNER) console.log(`· 分片 ${SHARD.k}/${SHARD.n}:${mine.length} 個突變;基準與靜態覆蓋只在第 ${1 % SHARD.n} 片跑`)
    if (!OWNER && !mine.length) throw new InstrumentError(`第 ${SHARD.k}/${SHARD.n} 片沒有分到任何突變(片數比突變多)—— 不得讀成通過`)
    let contractIds = null
    const onBaseline = (baseline) => {
      report(baseline)
      if (redIds(baseline.checks).length) {
        console.log(verdictRedLine(redIds(baseline.checks)))
        problems.push(`現行原始碼本身就紅(${redIds(baseline.checks).join(' / ')}),突變的紅燈無法歸因`)
      }
      contractIds = baseline.checks.filter((c) => c.kind === 'contract').map((c) => c.id)
    }
    const onMutant = (result, m) => {
      report(result)
      const red = redIds(result.checks)
      const want = [...m.expectRed].sort()
      const controlRed = result.checks.filter((c) => c.kind === 'control' && !c.pass).map((c) => c.id)
      if (controlRed.length) problems.push(`${m.id}:對照列 ${controlRed.join(' / ')} 紅了 —— 突變弄壞的是量具,不是契約`)
      if (JSON.stringify(red) !== JSON.stringify(want)) problems.push(`${m.id}:紅的是 [${red.join(', ')}],應剛好是 [${want.join(', ')}]`)
      else if (!controlRed.length) console.log(`  → 剛好紅了該紅的 ${red.length} 列`) // 這一行讓 scripts/lib/product-red-lines.mjs 不把故意弄壞印的 ✗ 當成產品紅
    }
    await runLanes({
      items: [...(OWNER ? [null] : []), ...mine], // null = 現行原始碼(基準)
      lanes: LANES,
      ...lanes,
      run: async (m, { page }) => {
        if (!m) return runVariant(page, '現行原始碼(selftest 基準,必須全綠)', null)
        try {
          return await runVariant(page, `突變 ${m.id}:${m.what}`, m.css ? null : mutantFor(SOURCE_ROOT, m.file, m.apply), m.css?.(STYLE))
        } catch (error) {
          if (error instanceof InstrumentError) error.message = `突變 ${m.id}:${error.message}`
          throw error
        }
      },
      onResult: (result, m) => (m ? onMutant(result, m) : onBaseline(result)),
    })
    // 每個突變紅的列都必須剛好等於 expectRed(上面判),所以全部突變的 expectRed 涵蓋契約列 = 每一條契約列都真的紅過(分片時各片合起來)
    const covered = new Set(MUTANTS.flatMap((m) => m.expectRed))
    const uncovered = (contractIds ?? []).filter((id) => !covered.has(id))
    if (uncovered.length) problems.push(`契約列 ${uncovered.join(' / ')} 沒有任何突變能讓它紅 —— 它的綠燈是零證據`)
    if (problems.length) {
      console.log('\n✗ selftest:量具不可信 ——')
      for (const p of problems) console.log(`  - ${p}`)
      process.exitCode = 1
    } else {
      console.log(`\n✓ selftest${SHARD ? ` 第 ${SHARD.k}/${SHARD.n} 片` : ''}:${mine.length} 個根因突變各自剛好紅了該紅的列(${contractIds ? `契約 ${contractIds.length} 條全被覆蓋` : '契約覆蓋由帶基準的那一片驗'}),對照列全程綠 —— 量具會紅`)
    }
  }
} catch (error) {
  if (error instanceof PageException) {
    console.error(productLine(error))
    process.exitCode = 1
  } else if (error instanceof InstrumentError) {
    console.error(`\n✗ ${INSTRUMENT_FAIL_MARKER}:${error.message} —— 不是產品裁決,但這一趟不能算通過`)
    process.exitCode = 1
  } else {
    throw error
  }
}

/** 列高不一的長表:每次都從沒量過的新表開始,捲到 part 那裡,把焦點放上去再按鍵,等到停住。`on` = 列上的按鈕、放進格裡的輸入框、捲動區、最外層、用滑鼠點釘選欄的格;`roll` = 按完馬上滾多少 */
async function pressFar(page, d, from, part, key, on, { show = 'up-actions', roll = 0 } = {}) {
  await installPendingTimerLedger(page, { currentDocument: true })
  await page.evaluate(() => window.__show('blank')); await d.settle(); await page.evaluate((id) => window.__show(id), show); await d.settle()
  await page.evaluate((f) => { const box = document.querySelector('[data-datatable-hscroll]'); box.scrollTop = (box.scrollHeight - box.clientHeight) * f }, part)
  // 停捲的判定(150ms 的計時器)到了之後才補滿剩下的列,位置會再補:等計時器都到了才算停,不然起點是補之前的
  await untilSettled(page, `捲到${from}`)
  const { ok, x, y, ...first } = await page.evaluate((on) => {
    const box = document.querySelector('[data-datatable-hscroll]'), b = box.getBoundingClientRect(), row = [...box.querySelectorAll('[data-row-index]')].find((el) => { const r = el.getBoundingClientRect(); return r.top > b.top + 60 && r.bottom < b.bottom && (on === 'root' || on === 'stop' || el.querySelector(on === 'pinned' ? '[data-cell-id$=":c0"]' : 'button')) })
    const at = on === 'input' ? row?.appendChild(Object.assign(document.createElement('input'), { value: '三個字' })) : on === 'stop' ? document.querySelector('[data-datatable-scroll-stop]') : on === 'root' ? box.closest('[data-data-table-outer]') : on === 'pinned' ? null : row?.querySelector('button')
    at?.focus({ preventScroll: true }); if (on === 'input') at?.setSelectionRange(1, 1)
    const cell = on === 'pinned' && row?.querySelector('[data-cell-id$=":c0"]')?.getBoundingClientRect()
    return { ok: on === 'pinned' ? !!cell : document.activeElement === at, was: Math.round(box.scrollTop), x: b.left + 40, y: cell ? cell.top + 10 : b.top + 120 }
  }, on)
  // 試算表模式的最外層拿到焦點時,格游標落在畫出來的第一格、捲過去:等停住再記起點
  if (on === 'root') await d.settle()
  const was = on === 'root' ? await page.evaluate(() => Math.round(document.querySelector('[data-datatable-hscroll]').scrollTop)) : first.was
  if (!ok || (part > 0 && was < 1000)) throw new InstrumentError(`${from}:沒有捲過去或聚焦不到(位置 ${was})`)
  if (on === 'pinned') { await page.mouse.click(x, y); await d.settle() }
  if (roll) await page.mouse.move(x, y)
  await page.keyboard.press(key)
  if (roll) await page.mouse.wheel(0, roll)
  // 瀏覽器自己的捲動動畫沒有計時器可以等:連續 12 個畫面更新位置、總高都沒動才算停
  const at = await page.evaluate(() => new Promise((done) => { const box = document.querySelector('[data-datatable-hscroll]'), read = () => `${box.scrollTop}/${box.scrollHeight}`; let last = read(), still = 0; const look = () => { still = read() === last ? still + 1 : 0; last = read(); if (still < 12) requestAnimationFrame(look); else done({ now: Math.round(box.scrollTop), left: Math.round(box.scrollHeight - box.clientHeight - box.scrollTop) }) }; requestAnimationFrame(look) }))
  const caret = await page.evaluate(() => { const on = document.activeElement, at = on?.tagName === 'INPUT' ? on.selectionStart : null; if (at !== null) on.remove(); return at })
  return { was, ...at, caret }
}

// ── (K)格子裡的群組與列上的選單:Tab / Shift+Tab;(Q)藏起來再打開 ──────────────────────────────
const SOURCE_HARNESS = `
import * as React from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { DataTable } from '@/design-system/components/DataTable/data-table'
import { FileViewer } from '@/design-system/components/FileViewer/file-viewer'
import { DataTableFilterPanel } from '@/design-system/components/DataTable/data-table-filter-panel'
import { Popover } from '@/design-system/components/Popover/popover'
import { RadioGroup, RadioGroupItem } from '@/design-system/components/RadioGroup/radio-group'
import { SegmentedControl, SegmentedControlItem } from '@/design-system/components/SegmentedControl/segmented-control'
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from '@/design-system/components/DropdownMenu/dropdown-menu'
import { PopoverAnchor, PopoverContent, PopoverTrigger } from '@/design-system/components/Popover/popover'
import { Dialog, DialogBody, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/design-system/components/Dialog/dialog'
import { Sheet, SheetBody, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/design-system/components/Sheet/sheet'
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/design-system/components/HoverCard/hover-card'
import { Select } from '@/design-system/components/Select/select'
import { DatePicker } from '@/design-system/components/DatePicker/date-picker'
import { Input } from '@/design-system/components/Input/input'
import { useOverlayCoexistence } from '@/design-system/lib/overlay-coexistence'
const names = ['工單', '通知方式', '負責人', '地區', '狀態', '更新日']
const mk = (n: number) => Array.from({ length: n }, (_, r) => ({ id: 'r' + r, ...Object.fromEntries(names.map((h, i) => ['c' + i, h + (r + 1)])) }))
const R3 = mk(3), R8 = mk(8), R30 = mk(30), R40 = mk(40), R400 = mk(400)
const noop = () => {}
const rowId = (r: any) => r.id
const cols = (cells: any = {}, size = 220): any => names.map((h, i) => ({ id: 'c' + i, accessorKey: 'c' + i, header: h, size, ...(cells[i] ? { cell: cells[i] } : {}) }))
const Radio = (c: any) => <RadioGroup aria-label={'通知方式 ' + c.row.id} defaultValue="mail"><RadioGroupItem value="mail" label="郵件" /><RadioGroupItem value="sms" label="簡訊" /></RadioGroup>
const Seg = (c: any) => <SegmentedControl aria-label={'通知方式 ' + c.row.id} defaultValue="mail"><SegmentedControlItem value="mail">郵件</SegmentedControlItem><SegmentedControlItem value="sms">簡訊</SegmentedControlItem></SegmentedControl>
const Menu = ({ id }: any) => <DropdownMenu><DropdownMenuTrigger asChild><button type="button" data-menu={id}>⋯</button></DropdownMenuTrigger><DropdownMenuContent><DropdownMenuItem>複製</DropdownMenuItem></DropdownMenuContent></DropdownMenu>
const actions = (r: any) => <Menu id={'end-' + r.id} />
const RADIO = cols({ 1: Radio }), SEG = cols({ 1: Seg }), PLAIN = cols(), LINKS = cols({ 1: (c: any) => <button type="button">查看 {c.row.id}</button> }), MENUS = cols({ 0: (c: any) => <Menu id={'start-' + c.row.id} /> })
const NO_SORT = { enableSorting: false }
const ONE = PLAIN.slice(0, 1), NONE: any[] = []
const EDIT_NAMES = [...names, '備註', '建立日']
const EDIT: any = EDIT_NAMES.map((h, i) => ({ id: 'c' + i, accessorKey: 'c' + i, header: h, meta: { type: 'string', width: i > 1 && i < 6 ? 160 : 100, editable: true } }))
const PINS_RIGHT = ['c6', 'c7']
const PINS = ['c0'], PINS2 = ['c0', 'c1'], PINS3 = ['c0', 'c1', 'c2']
const Around = ({ wide, children }: any) => <div style={{ width: wide ? 1500 : 700 }}><button type="button" id="before">前</button>{children}<button type="button" id="after">後</button></div>
const T = React.memo((p: any) => <DataTable getRowId={rowId} {...p} />)
/** 寫明是文字欄、不換行:列高不會變,不走量三區列高那一條 */
const JUMP_API: any = { current: null }; (window as any).__jumpApi = JUMP_API
const LINES = PLAIN.slice(0, 2).map((c: any) => ({ ...c, meta: { type: 'string' } }))
/** 直接用並存那支 hook 的元件:一直掛著,關掉之後沒有別的事讓它再重畫 */
const Beside = () => { const [on, set] = React.useState(false), self = React.useRef<HTMLDivElement>(null), keep = React.useCallback(() => (self.current ? [self.current] : []), []); useOverlayCoexistence(on, keep); (window as any).__beside = set; return <div ref={self} data-beside><button type="button" id="alive">留著</button></div> }
/* attr = 用 hidden 屬性藏(分頁籤留著面板時就是這樣);預設改 style。flushSync:打開的同一刻就讀得到,不必等下一格 */
function Hide({ style, attr, children }: any) { const [hidden, setHidden] = React.useState(false); (window as any).__hide = (on: boolean) => flushSync(() => setHidden(on)); return <div data-hide hidden={attr && hidden} style={{ ...style, ...(!attr && { display: hidden ? 'none' : 'block' }) }}>{children}</div> }
function Grow() { const [data, setData] = React.useState(R3); (window as any).__grow = () => setData(R40); return <T columns={PLAIN} data={data} rowActions={actions} maxHeight={300} /> }
function Focus({ sheet }: any) {
  const api = React.useRef<any>(null), [size, setSize] = React.useState<any>('md')
  Object.assign(window, { __focusCell: () => api.current.focusCell('r1', 'c1'), __size: setSize })
  return <Around><input id="search" aria-label="搜尋" /><T columns={LINKS} data={R8} size={size} maxHeight={200} spreadsheetMode={sheet} apiRef={api} /></Around>
}
// 每一種浮層各一個,全部一直掛著;「確認框」由表格裡的按鈕打開,__freeTable(false) 把那張表拿掉
const Open = React.forwardRef<HTMLButtonElement, any>(({ kind, ...p }, ref) => <button ref={ref} type="button" data-free={kind} {...p}>{kind}</button>)
const Note = () => <Input aria-label="備註" defaultValue="" onBlur={() => (window as any).__left?.push(1)} />
const VIEWED: any = [{ id: 'f1', name: '合約.txt', mimeType: 'text/plain', url: 'data:text/plain,hi' }]
const declined = (e: Event) => { e.preventDefault(); (window as any).__declined?.push(1) }
// 欄位定義固定一份:每次重畫都換的話,格子裡那顆鈕會整個換掉(那是另一件事,這裡只量關閉那一刻)
const EACH_COLS = cols({ 1: (c: any) => c.row.id === 'r0' ? <Open kind="確認框" onClick={() => (window as any).__openOne('確認框')} /> : null })
function Each() {
  const [open, setOpen] = React.useState(''), [table, setTable] = React.useState(true), [, again] = React.useReducer((k: number) => k + 1, 0)
  Object.assign(window, { __freeTable: setTable, __freeAgain: again, __openOne: setOpen })
  const own = (kind: string) => ({ open: open === kind, onOpenChange: (on: boolean) => setOpen(on ? kind : '') }), opens = (kind: string) => <Open kind={kind} onClick={() => setOpen(kind)} />
  return <><button type="button" id="alive">空</button><div style={{ height: 260 }} />
    {opens('對話框')}<Dialog {...own('對話框')}><DialogContent height="hug"><DialogHeader><DialogTitle>備註</DialogTitle></DialogHeader><DialogBody><Note /></DialogBody></DialogContent></Dialog>
    {opens('側板')}<Sheet {...own('側板')}><SheetContent><SheetHeader><SheetTitle>備註</SheetTitle></SheetHeader><SheetBody><Note /></SheetBody></SheetContent></Sheet>
    <Popover><PopoverTrigger asChild><Open kind="小面板" /></PopoverTrigger><PopoverContent aria-label="篩選"><Note /></PopoverContent></Popover>
    <Popover {...own('沒有觸發鈕的小面板')}><PopoverAnchor asChild>{opens('沒有觸發鈕的小面板')}</PopoverAnchor><PopoverContent aria-label="篩選"><Note /></PopoverContent></Popover>
    {opens('並存的對話框')}<Dialog modal={false} {...own('並存的對話框')}><DialogContent height="hug"><DialogHeader><DialogTitle>備註</DialogTitle></DialogHeader><DialogBody><Note /></DialogBody></DialogContent></Dialog>
    {opens('並存的側板')}<Sheet modal={false} {...own('並存的側板')}><SheetContent><SheetHeader><SheetTitle>備註</SheetTitle></SheetHeader><SheetBody><Note /></SheetBody></SheetContent></Sheet>
    {opens('不還焦點的並存對話框')}<Dialog modal={false} {...own('不還焦點的並存對話框')}><DialogContent height="hug" onCloseAutoFocus={declined}><DialogHeader><DialogTitle>備註</DialogTitle></DialogHeader><DialogBody><Note /></DialogBody></DialogContent></Dialog>
    {opens('不還焦點的並存側板')}<Sheet modal={false} {...own('不還焦點的並存側板')}><SheetContent onCloseAutoFocus={declined}><SheetHeader><SheetTitle>備註</SheetTitle></SheetHeader><SheetBody><Note /></SheetBody></SheetContent></Sheet>
    {opens('不還焦點的並存檢視器')}<FileViewer {...own('不還焦點的並存檢視器')} files={VIEWED} persistentElements={() => [document.getElementById('alive')!]} onCloseAutoFocus={declined} />
    <Popover><PopoverTrigger asChild><Open kind="自己接焦點的小面板" /></PopoverTrigger><PopoverContent aria-label="篩選" onCloseAutoFocus={(e: Event) => e.preventDefault()}><Note /></PopoverContent></Popover>
    <DropdownMenu><DropdownMenuTrigger asChild><Open kind="選單" /></DropdownMenuTrigger><DropdownMenuContent><DropdownMenuItem onSelect={() => setOpen('對話框')}>複製</DropdownMenuItem></DropdownMenuContent></DropdownMenu>
    <HoverCard openDelay={0} closeDelay={0}><HoverCardTrigger asChild><Open kind="名片" /></HoverCardTrigger><HoverCardContent>陳美玲</HoverCardContent></HoverCard>
    <div data-free="下拉選單" style={{ width: 160 }}><Select aria-label="狀態" options={[{ value: 'a', label: '進行中' }, { value: 'b', label: '已完成' }]} value={null} onChange={noop} onBlur={noop} /></div>
    <div data-free="日期" style={{ width: 160 }}><DatePicker aria-label="到期日" value={null} onChange={noop} /></div>
    {table && <div data-free-table><T columns={EACH_COLS} data={R3} /></div>}
    <Dialog {...own('確認框')}><DialogContent height="hug"><DialogHeader><DialogTitle>刪除這一列?</DialogTitle></DialogHeader><DialogBody><Note /></DialogBody></DialogContent></Dialog></>
}
// 一進頁面就開著、不是 modal 的(打開時焦點不在任何一顆上,只認得觸發鈕);觸發鈕在清單的第二列,__dropRow() 把那一列拿掉
function AtLoad({ side }: any) {
  const [row, setRow] = React.useState(true), Trigger = side ? SheetTrigger : DialogTrigger
  Object.assign(window, { __dropRow: () => setRow(false) })
  const page = <><button type="button">篩選</button><ul><li><button type="button">A 公司</button></li>{row && <li><Trigger asChild><Open kind="觸發鈕" /></Trigger></li>}<li><Open kind="下一列" /></li></ul></>
  return side
    ? <Sheet modal={false} defaultOpen>{page}<SheetContent><SheetHeader><SheetTitle>備註</SheetTitle></SheetHeader><SheetBody><Note /></SheetBody></SheetContent></Sheet>
    : <Dialog modal={false} defaultOpen>{page}<DialogContent height="hug"><DialogHeader><DialogTitle>備註</DialogTitle></DialogHeader><DialogBody><Note /></DialogBody></DialogContent></Dialog>
}
// 分頁表外面那一層:同一種排法各畫一對,左邊有分頁、右邊沒有(沒有的那一張根本沒有那一層),位置與樣子要相同
const OUT: any = { 直排: 'flex flex-col gap-4', 橫排: 'flex gap-4', 兩欄: 'grid grid-cols-2 gap-4', 間距: 'space-y-4', 子項外距: '[&>*]:mb-4', 子項內距: '[&>*]:p-2', 分隔線: 'divide-y divide-divider', 平分: 'flex h-96 flex-col [&>*]:flex-1', 藏起: '[&>*:not(p)]:hidden', 會藏自己: 'max-sm:hidden', 子項定位: '[&>*]:absolute', 子項黏住: '[&>*]:sticky', 子項外框線: '[&>*]:outline-2', 子項半透明: '[&>*]:opacity-50', 樣樣都給: '[&>*]:m-1 [&>*]:p-1 [&>*]:w-40 [&>*]:min-w-10 [&>*]:max-w-80 [&>*]:h-40 [&>*]:min-h-10 [&>*]:max-h-80 [&>*]:flex-1 [&>*]:self-center [&>*]:order-1 [&>*]:col-span-2 [&>*]:border-4 [&>*]:rounded-none [&>*]:translate-x-1' }
const OWN = ['直排 self-end', '直排 w-fit self-center', '直排 w-1/2', '直排 w-1/2 mx-auto', '橫排 flex-1', '橫排 basis-40', '橫排 order-first', '橫排 h-80', '兩欄 col-span-2', '兩欄 justify-self-end', '間距', '間距 mb-6', '間距 mb-[var(--gap)]', '間距 pb-6', '間距 opacity-50', '間距 translate-x-4', '間距 border-4', '間距 last:mb-6', '子項外距', '子項外距 mb-6', '子項內距', '子項內距 p-4', '分隔線', '分隔線 沒有外框', '平分', '平分 my-6', '藏起', '會藏自己 hidden md:block', '子項定位', '子項黏住', '子項外框線', '間距 md:block p-4', '子項半透明', '子項半透明 opacity-100', '樣樣都給 m-6 p-6 w-60 min-w-20 max-w-60 h-60 min-h-20 max-h-60 flex-none self-end order-2 col-span-1 border-2 rounded-xl translate-x-6', '間距 bg-muted']
/** 每一種外層各兩張表,分四批掛:一次全掛是 72 張表一口氣的運算,同時跑三支就要 4.6 秒(2026-12-30 量),慢的機器會撞上等待上限 */
const PAIR_BATCH = 9; (window as any).__pairs = OWN.length
function Pairs({ part }: any) { const [loading, set] = React.useState(false); (window as any).__loading = set; return <>{OWN.slice(part * PAIR_BATCH, (part + 1) * PAIR_BATCH).map((id) => { const [o, ...own] = id.split(' '); return <div key={id} data-pair={id} style={{ display: 'flex', gap: 40 }}>{[{ pageSize: 10 }, undefined].map((pagination, i) => <div key={i} style={{ width: 500, position: 'relative' }}><div className={OUT[o]}><p>上一段</p><T columns={ONE} data={NONE} loading={loading} pagination={pagination} maxHeight="none" bordered={!own.includes('沒有外框')} className={own.filter((x) => x !== '沒有外框').join(' ')} style={{ '--gap': '24px' }} /><p>下一段</p></div></div>)}</div> })}</> }
function Fill() { return <><div style={{ display: 'flex', flexDirection: 'column', height: 420 }}><div style={{ flex: '1 1 0', minHeight: 0, display: 'flex', flexDirection: 'column' }}><T columns={PLAIN} data={R40} maxHeight="100%" /></div></div><div style={{ height: '50%' }}><T columns={PLAIN} data={R40} maxHeight="100%" /></div></> }
function PagedFill() { const [v, set] = React.useState<any>(null); (window as any).__fill = set; return v && <div data-frame style={{ width: 500, height: v.h }}><T key={v.key} columns={ONE} data={NONE} loading={v.loading} pagination={{ pageSize: 10 }} maxHeight="100%" className={v.own} /></div> }
function PagedAbove() { const [loading, set] = React.useState(true); (window as any).__loading = set; return <div data-frame style={{ width: 500, height: 620 }}><T columns={ONE} data={NONE} loading={loading} pagination={{ pageSize: 3 }} /><T columns={ONE} data={R40} maxHeight="100%" /></div> }
const PICK_PEOPLE = [{ id: 'p1', name: '林怡君' }, { id: 'p2', name: '陳志明' }]
const PICK_COLS: any = [{ accessorKey: 'c0', header: '工單', meta: { type: 'string', editable: true, width: 160 } }, { accessorKey: 'site', header: '網站', meta: { type: 'url', editable: true, width: 200 } }, { accessorKey: 'state', header: '狀態', meta: { type: 'select', editable: true, options: [{ value: 'a', label: '待付款' }, { value: 'b', label: '已付款' }], width: 140 } }, { accessorKey: 'who', header: '負責人', meta: { type: 'person', editable: true, people: PICK_PEOPLE, width: 160 } }, { accessorKey: 'c5', header: '更新日', meta: { type: 'string', editable: true, width: 140 } }]
const PICK_ROWS = R8.map((r) => ({ ...r, site: 'https://example.com/' + r.id, state: 'a', who: PICK_PEOPLE[0] }))
const Pick = ({ sheet }: any) => <Around wide><T columns={PICK_COLS} data={PICK_ROWS} maxHeight="none" inlineEdit spreadsheetMode={sheet} onCellCommit={noop} /></Around>
// 藏起來、改寬、再打開(BL-1399):字會換行的欄變窄就長高;放在容器裡的表,底色跟著容器的寬換
const LONG = R3.map((r: any) => ({ ...r, c1: '這一格的字很長,欄變窄就會多折幾行,整列跟著變高' })), WRAP: any = names.slice(0, 3).map((h, i) => ({ id: 'c' + i, accessorKey: 'c' + i, header: h, size: 200, meta: { wrap: i === 1 } })), LOOSE: any = WRAP.map(({ size, ...c }: any) => c), TALL = mk(120).map((r: any, i) => ({ ...r, c1: LONG[0].c1.repeat(1 + i % 3) }))
// 有兩區以上的表(釘選欄、列操作)另有一支看列高的觀察者(lib/row-height-watch.ts)
const PINS_C2 = ['c2'], PINS_C4 = ['c4'], Up = (p: any) => <Around><T columns={WRAP} data={TALL} maxHeight={400} {...p} /></Around>
const DRAG_WIDE: any = names.slice(0, 5).map((h, i) => ({ id: 'c' + i, accessorKey: 'c' + i, header: h, size: i === 1 ? 420 : 200, meta: { wrap: i === 1 } })), DRAG_TALL = mk(600).map((r: any, i) => ({ ...r, c1: LONG[0].c1.repeat(1 + i % 4) + '補'.repeat(i % 17) }))
// 每一列由哪一區撐高不一樣(左、中、右欄輪流放長字):換資料全部重量時,三區各自的總高都比整張矮
/** 資料晚到:列容器比表格外框晚掛上,看列高的觀察者排在外框後面;一開始就有資料的排在前面。兩種順序都要量 */
const useArrived = (late: any) => { const [here, set] = React.useState(!late); (window as any).__arrive = () => flushSync(() => set(true)); return here }
const NO_ROWS: any = []
const AGAIN_COLS: any = WRAP.map((c: any) => ({ ...c, meta: { wrap: true } })), againRows = (n: number) => mk(n).map((r: any, i) => ({ id: r.id, c0: '短', c1: '短', c2: '短', ['c' + (i % 3)]: LONG[0].c1 }))
function Again({ n = 14, ...p }: any) { const [rows, set] = React.useState(() => againRows(n)); (window as any).__again = (short: boolean) => flushSync(() => set((r) => r.map((x: any) => (short ? { ...x, c0: '短', c1: '短', c2: '短' } : { ...x })))); return <Around><T columns={AGAIN_COLS} data={rows} maxHeight={300} {...p} /></Around> }
// 兩個換行欄高矮交錯(短、三行、六行輪流),釘住其中一欄或兩欄
const DUE = '請於週五前送達北區倉庫,並附上驗收單與發票影本,聯絡人王小明,改期請先來電', LANE_COLS: any = [['no', '單號', 140], ['note', '說明', 180, 1], ['memo', '備註', 260, 1], ['more', '明細', 110, 1], ['qty', '數量', 120]].map(([k, header, size, wrap]: any) => ({ id: k, accessorKey: k, header, size, meta: { wrap: !!wrap } }))
function Lanes({ late, ...p }: any) { const here = useArrived(late); const [rows, set] = React.useState(() => Array.from({ length: 200 }, (_, i) => ({ id: 'r' + i, no: 'PO-' + (1000 + i), note: i % 3 === 1 ? DUE : '一般', memo: '備註' + i + (i % 3 === 2 ? DUE + DUE : ''), more: '收著', qty: i }))); (window as any).__again = () => flushSync(() => set((r) => r.map((x) => ({ ...x })))); return <Around><div style={{ width: 560 }}><T columns={LANE_COLS} data={here ? rows : NO_ROWS} maxHeight={300} {...p} /></div></Around> }
// 上面的列多了、少了:三欄輪流放長字,第一欄的號碼認得出是哪一列
const KEEP_COLS: any = AGAIN_COLS.map((c: any, i: number) => (i ? c : { ...c, meta: {} })), KEEP_FLAT: any = KEEP_COLS.map((c: any) => ({ ...c, meta: {} }))
const keepRow = (i: number) => ({ id: 'k' + i, c0: '第' + i + '號', c1: i % 3 === 1 ? LONG[0].c1 : '短', c2: i % 3 === 2 ? LONG[0].c1 + LONG[0].c1 : '短' })
// 表格後面還有得畫:轉場的那一次重畫會停在「表格畫完、還沒提交」的地方;late.drawn = 上次提交之後畫到這裡幾格
const KeepBusy = ({ late }: any) => { if (late.on) { late.drawn++; for (const t = performance.now(); performance.now() - t < 3;); } return null }
function Keep({ n, flat, tall, ...p }: any) { const [rows, set] = React.useState(() => Array.from({ length: n }, (_, i) => (tall ? { ...keepRow(i), c1: i < tall ? LONG[0].c1.repeat(4) : '短', c2: '短' } : keepRow(i)))), [beat, again] = React.useState(0), [late] = React.useState({ on: false, drawn: 0 }); React.useLayoutEffect(() => { late.drawn = 0 }); const next = (how: string) => (r: any) => (how === '刪' ? r.filter((_: any, i: number) => i !== 1) : how === '刪兩列' ? r.filter((_: any, i: number) => i !== 1 && i !== 2) : how === '插' ? [{ ...keepRow(2), id: 'new', c0: '第新號' }, ...r] : how === '篩' ? r.filter((x: any, i: number) => i % 2 === 0 || x.c0 === '第' + (window as any).__keepNo + '號') : how === '全部' ? Array.from({ length: n }, (_, i) => keepRow(i)) : how === '加很多' ? [...Array.from({ length: 85 }, (_, i) => keepRow(1000 + i)), ...r, ...Array.from({ length: 85 }, (_, i) => keepRow(2000 + i))] : how === '剩十列' ? r.slice(Math.max(0, r.findIndex((x: any) => x.c0 === '第' + (window as any).__keepNo + '號') - 2)).slice(0, 10) : how === '拿掉頂端' ? r.filter((x: any) => x.c0 !== '第' + (window as any).__keepNo + '號') : how === '換掉' ? r.map((x: any) => (x.c0 === '第' + (window as any).__keepNo + '號' ? { ...x, id: x.id + '-new' } : x)) : how === '清空' ? [] : how === '再載入' ? [...r, ...Array.from({ length: 50 }, (_, i) => keepRow(r.length + i))] : how === '搬' ? [...r.slice(1), r[0]] : [...r].reverse());
  (window as any).__keep = (how: string) => flushSync(() => set(next(how)));
  // 轉場換資料,重畫到一半來了別的更新(then = 它自己也換資料;沒有 = 只換表格的名稱,表格用舊資料再畫一次),那一遍被丟掉;回傳丟掉幾遍
  (window as any).__keepLate = async (how: string, then?: string) => { let lost = 0; late.on = true; React.startTransition(() => set(next(how))); for (let i = 0; i < (then ? 1 : 3); i++) { for (let k = 0; k < 250 && !late.drawn; k++) await new Promise((q) => setTimeout(q, 4)); if (late.drawn) lost++; flushSync(() => (then ? set(next(then)) : again((x) => x + 1))) } late.on = false; return lost }; // 固定等待:隔幾毫秒看一次「表格畫完、還沒提交」到了沒(最多 1 秒),不讓出去轉場畫不下去
  return <><Around><T columns={flat ? KEEP_FLAT : KEEP_COLS} data={rows} maxHeight={300} aria-label={'換資料' + beat} {...p} /></Around>{Array.from({ length: 12 }, (_, i) => <KeepBusy key={i} late={late} beat={beat} />)}</> }
/* 執行中開列拖曳:整張表換一批節點 */
function Dragging({ children }: any) { const [on, set] = React.useState(false); (window as any).__dragging = (x: boolean) => flushSync(() => set(x)); return React.cloneElement(children, { enableRowDrag: on }) }
function Capped() { const [s, set] = React.useState<any>({ max: 300 }); (window as any).__cap = (x: any) => flushSync(() => set(x)); return <div style={{ width: 600, height: s.h ?? 400 }}><T columns={ONE} data={R400} maxHeight={s.max} size={s.size} /></div> }
function Swap({ n = 12, late, ...p }: any) { const here = useArrived(late), [long, set] = React.useState(true); (window as any).__long = set; const data = React.useMemo(() => TALL.slice(0, n).map((r: any) => (long ? r : { ...r, c1: '短' })), [long, n]); return <T columns={WRAP} data={here ? data : NO_ROWS} pinnedLeftColumns={PINS} pinnedRightColumns={PINS_C2} {...p} /> }
function Width({ children }: any) { const [v, set] = React.useState({ on: true, w: 900 }); (window as any).__width = (x: any) => set((y) => ({ ...y, ...x })); return <div style={{ width: v.w, display: v.on ? 'block' : 'none' }} data-ui-size={v.lg} data-density={v.lg}>{children}</div> }
// 寬是旁邊那一欄讓出來的:表格外面沒有任何一層的屬性變,只有大小變
function Ground({ start }: any) { const [w, set] = React.useState(start); (window as any).__width = (x: any) => set(x.w); return <><style>{'@container (max-width: 500px) { .ground-table { background-color: color-mix(in srgb, var(--foreground) 30%, transparent) } }'}</style><div style={{ display: 'flex', width: 900 }}><aside style={{ width: 900 - w, flex: 'none' }} /><div style={{ flex: '1 1 0', minWidth: 0, containerType: 'inline-size' }}><T columns={PLAIN.slice(0, 2)} data={R3} className="ground-table" /></div></div></> }
const TAGGED: any = [...PLAIN.slice(0, 3), { id: 'tags', accessorFn: () => ['a', 'b', 'c'], header: '標籤', meta: { type: 'multiSelect', width: 120, options: [{ value: 'a', label: '急件' }, { value: 'b', label: '待付款' }, { value: 'c', label: '已開票' }] } }]
/** 產品把這張表的 table 留在自己手上 */
const HELD: any = [...TAGGED, { id: 'held', header: '合計', meta: { width: 80 }, cell: ({ table }: any) => { (window as any).__table = table; return '—' } }]
// 試算表的格游標、全選(2026-12-27 發版前稽核):浮層型的格各一種,加勾選欄
const CELLS: any = [...PICK_COLS.slice(0, 4), { accessorKey: 'tags', header: '標籤', meta: { type: 'multiSelect', editable: true, options: [{ value: 'a', label: '急件' }, { value: 'b', label: '補件' }], width: 160 } }, { accessorKey: 'due', header: '到期日', meta: { type: 'date', editable: true, width: 160 } }]
const CELL_ROWS = PICK_ROWS.map((r) => ({ ...r, tags: ['a'], due: '2026-12-27' }))
function Cells({ sheet, all }: any) { const [picked, set] = React.useState<any>(all ? { mode: 'all', excluded: [] } : { mode: 'include', ids: [] }); return <Around wide><T columns={CELLS} data={CELL_ROWS} maxHeight="none" inlineEdit spreadsheetMode={sheet} onCellCommit={noop} selectable selection={picked} onSelectionChange={set} isRowSelectable={all ? (r: any) => r.id !== 'r2' : undefined} /></Around> }
/** 產品用 startTransition 換資料,重畫到一半被別的更新打斷:Late 讓那一遍夠久,打斷得到。選取裡有一列已經不在資料裡、產品又不收下清掉後的那一份 → 清選取每重跑一次就叫一次,數得到 */
const Late = ({ late }: any) => { const until = performance.now() + (late ? 3 : 0); while (performance.now() < until); return null }
function Transition() {
  const [{ v, rows }, load] = React.useState({ v: 0, rows: PICK_ROWS }), [n, bump] = React.useState(0), [picked] = React.useState<any>({ mode: 'include', ids: ['r1', '不在了'] }), calls = React.useRef(0), begun = React.useRef(0), done = React.useRef(0)
  const told = React.useRef<any>(null)
  if (v) { begun.current += 1; told.current?.() }
  React.useEffect(() => { if (v) { done.current += 1; told.current?.() } })
  ;(window as any).__transition = async () => {
    calls.current = begun.current = done.current = 0
    React.startTransition(() => load((o) => ({ v: 1, rows: o.rows.slice(0, -1) })))
    // 每次都等「換資料的那一遍開始畫了」才打斷(原本固定等 12 毫秒,慢的機器上那時還沒開始畫);已經畫完就不再打斷
    for (let i = 0; i < 4 && !done.current; i++) {
      const from = begun.current
      await new Promise<void>((go) => { const timer = setTimeout(go, 10000); told.current = () => { if (begun.current === from && !done.current) return; told.current = null; clearTimeout(timer); const soon = new MessageChannel(); soon.port1.onmessage = () => go(); soon.port2.postMessage(0) } })
      flushSync(() => bump((x) => x + 1))
    }
    for (const until = performance.now() + 15000; !done.current && performance.now() < until;) await new Promise(requestAnimationFrame) // 換好的資料畫完了才往下;機器慢時那一遍會很久
    await new Promise((q) => setTimeout(q, 400)) // 固定等待:要看的是之後不該再來的回呼,沒有東西可以等
    return { calls: calls.current, dropped: begun.current - done.current, shown: done.current }
  }
  return <Around wide><T columns={CELLS} data={rows} maxHeight="none" selectable selection={picked} onSelectionChange={() => { calls.current += 1 }} aria-label={'表' + n} />{Array.from({ length: 60 }, (_, i) => <Late key={i} late={v} />)}</Around>
}
function Filters() { const [v, set] = React.useState<any>({ mode: 'flat', conjunction: 'and', children: [{ kind: 'cond', id: '1', field: 'state', op: 'is', value: ['a'] }, { kind: 'cond', id: '2', field: '', op: '', value: null }] }); return <Popover><DataTableFilterPanel columns={CELLS} value={v} onChange={set} /></Popover> }
// 捲到底才載入下一批(一次一批,上一批還沒畫出來不再要);最多 6 批,免得弄壞時一路載下去
function More() {
  const [n, set] = React.useState(1), busy = React.useRef(false)
  React.useEffect(() => { busy.current = false }, [n])
  React.useEffect(() => { const box = document.querySelector('[data-datatable-hscroll]')!, w = window as any; w.__loads = 0; const on = () => { if (busy.current || w.__loads >= 6 || box.scrollHeight - box.clientHeight - box.scrollTop > 2) return; busy.current = true; w.__loads += 1; set((v) => v + 1) }; box.addEventListener('scroll', on); return () => box.removeEventListener('scroll', on) }, [])
  return <Up rowActions={actions} data={React.useMemo(() => Array.from({ length: n }, (_, k) => TALL.map((r: any) => ({ ...r, id: r.id + '-' + k }))).flat(), [n])} />
}
// 對話框裡的長表,一開始勾著一列;被要求關掉幾次、還勾著幾列記在 window.__dialog(對話框本身不關,才看得到後面)
function UpDialog() {
  const [picked, pick] = React.useState<any>({ mode: 'include', ids: [rowId(TALL[0] as any)] }), [shut, setShut] = React.useState(0)
  React.useEffect(() => { (window as any).__dialog = '勾 ' + picked.ids.length + '、關 ' + shut }, [picked, shut])
  return <Dialog open onOpenChange={() => setShut((v) => v + 1)}><DialogContent height="hug"><DialogHeader><DialogTitle>選品項</DialogTitle></DialogHeader><DialogBody><T columns={WRAP} data={TALL} maxHeight={300} pinnedLeftColumns={PINS} selectable selection={picked} onSelectionChange={pick} /></DialogBody></DialogContent></Dialog>
}
// 編輯中、停在格上時產品換資料:出現錯誤、那一列變成不能改、那一列拿掉再放回來
const HELD_TEAM = [{ id: 'lin', name: '林怡君' }, { id: 'chen', name: '陳大文' }]
const HELD_ROWS = ['r1', 'r2', 'r3', 'r4'].map((id, i) => ({ id, name: '案件 ' + (i + 1), site: 'https://example.com/' + (i + 1), done: false, team: [HELD_TEAM[0]], owner: HELD_TEAM[0], stage: 'open', due: '2026-12-1' + i, cost: 100 + i, note: '備註 ' + (i + 1), locked: false }))
const heldEditable = (r: any) => !r.locked
const HELD_COLS: any = [
  { accessorKey: 'name', header: '名稱', size: 200, meta: { type: 'string', editable: heldEditable } }, { accessorKey: 'site', header: '網址', size: 240, meta: { type: 'url', editable: heldEditable } },
  { accessorKey: 'done', header: '完成', size: 120, meta: { type: 'boolean', editable: heldEditable } },
  { accessorKey: 'team', header: '協作', size: 200, meta: { type: 'multiPerson', editable: heldEditable, people: HELD_TEAM } },
]
// 每一種編輯器各一欄,能不能改都看那一列
const LOCKED_COLS: any = [
  ...HELD_COLS, { accessorKey: 'owner', header: '負責人', size: 180, meta: { type: 'person', editable: heldEditable, people: HELD_TEAM } }, { accessorKey: 'stage', header: '狀態', size: 180, meta: { type: 'select', editable: heldEditable, options: [{ value: 'open', label: '進行中' }, { value: 'done', label: '已結案' }] } },
  { accessorKey: 'due', header: '期限', size: 180, meta: { type: 'date', editable: heldEditable } }, { accessorKey: 'cost', header: '金額', size: 140, meta: { type: 'number', editable: heldEditable } }, { accessorKey: 'note', header: '備註', size: 240, meta: { type: 'string', wrap: true, editable: heldEditable } },
]
// 編輯時從格子開出名單或月曆的四種欄,加一個就地打字的;最後一欄寬到要橫捲,空著時才有看不見的捲動停點
const EMPTIED_COLS: any = [
  { accessorKey: 'owner', header: '負責人', size: 180, meta: { type: 'person', editable: true, people: HELD_TEAM } }, { accessorKey: 'team', header: '協作', size: 180, meta: { type: 'multiPerson', editable: true, people: HELD_TEAM } },
  { accessorKey: 'stage', header: '狀態', size: 180, meta: { type: 'select', editable: true, options: [{ value: 'open', label: '進行中' }, { value: 'done', label: '已結案' }] } }, { accessorKey: 'due', header: '期限', size: 180, meta: { type: 'date', editable: true } },
  { ...HELD_COLS[0], size: 1600 },
]
const NO_HIDDEN = {}
function HeldCell(props: any) {
  const [rows, setRows] = React.useState<any[]>(HELD_ROWS), [errors, setErrors] = React.useState<any>(undefined), [pins, setPins] = React.useState<any>(undefined), [frozen, setFrozen] = React.useState(false), [gone, setGone] = React.useState<any>({})
  const lock = () => setRows((all) => all.map((r) => (r.id === 'r2' ? { ...r, locked: true } : r)))
  ;(window as any).__held = { lock, wrong: (on: boolean) => setErrors(on ? { 'r2:name': '名稱重複', 'r2:site': '連不到', 'r2:done': '要先填網址' } : undefined), drop: () => setRows((all) => all.filter((r) => r.id !== 'r2')), clear: () => setRows([]), back: () => setRows(HELD_ROWS), pin: () => setPins(['team']), freeze: () => setFrozen(true), gone: (col: string, how: string) => setGone(col ? { [how]: col } : {}), thaw: () => { setFrozen(false); setRows((all) => all.map((r) => ({ ...r, locked: false }))) } }
  const commit = (id: string, col: string, value: any) => { ((window as any).__sent ??= []).push(id + ':' + col + '=' + JSON.stringify(value)); setRows((all) => all.map((r) => (r.id === id ? { ...r, [col]: value } : r))); const then = (window as any).__afterCommit; if (then) (window as any).__held[then](true) }
  const { columns = HELD_COLS, ...rest } = props
  const shown = React.useMemo(() => (frozen ? columns.map((c: any) => ({ ...c, meta: { ...c.meta, editable: false } })) : gone.drop ? columns.filter((c: any) => c.accessorKey !== gone.drop) : columns), [frozen, columns, gone.drop]) // 整張表變唯讀、拿掉一欄
  return <Around><T columns={shown} columnVisibility={gone.hide ? { [gone.hide]: false } : NO_HIDDEN} data={rows} cellErrors={errors} inlineEdit onCellCommit={commit} maxHeight={300} pinnedLeftColumns={pins} {...rest} /></Around>
}
// 欄每次都是新的陣列(產品常見寫法),從某一列打開對話框,裡面那一顆按了就不見(hides = 同一下也藏起旁邊那一欄)
const HIDE_NAME = { name: false }
function HeldDialog({ hides }: any) {
  const [asking, ask] = React.useState(false), [noted, note] = React.useState(false)
  const cols: any = [HELD_COLS[0], { id: 'act', header: '操作', size: 160, cell: () => <button type="button" data-ask onClick={() => ask(true)}>移除</button> }]
  return <Around><T columns={cols} columnVisibility={hides && noted ? HIDE_NAME : NO_HIDDEN} data={HELD_ROWS} maxHeight={300} /><Dialog open={asking} onOpenChange={ask}><DialogContent height="hug"><DialogHeader><DialogTitle>移除案件</DialogTitle></DialogHeader><DialogBody>{!noted && <button type="button" data-note onClick={() => note(true)}>知道了</button>}<Input aria-label="原因" /></DialogBody></DialogContent></Dialog></Around>
}
// 同上,一格兩顆鈕;swap = 打開時那一顆的字也換掉。欄換了,整格重新掛上,打開對話框的那一顆已經不是同一個節點
function HeldRenewed({ swap }: { swap?: boolean }) {
  const [seen, see] = React.useState(''), [gone, drop] = React.useState(''), [, again] = React.useReducer((n: number) => n + 1, 0)
  ;(window as any).__renewed = { close: () => see(''), again, drop }
  const cols: any = [HELD_COLS[0], { id: 'act', header: () => <span className="flex gap-2"><button type="button">說明</button><button type="button" data-see="head" onClick={() => see('head')}>設定</button></span>, size: 260, cell: ({ row }: any) => <div className="flex gap-2"><button type="button" data-copy={row.id} onClick={again}>複製</button><button type="button" data-see={row.id} onClick={() => see(row.id)}>{swap && seen === row.id ? '看著' : '看細節'}</button><DropdownMenu><DropdownMenuTrigger asChild><button type="button" data-more={row.id}>更多</button></DropdownMenuTrigger><DropdownMenuContent><DropdownMenuItem onSelect={() => see(row.id)}>改名</DropdownMenuItem></DropdownMenuContent></DropdownMenu></div> }]
  const rows = React.useMemo(() => HELD_ROWS.filter((r) => r.id !== gone), [gone])
  return <Around><T columns={cols} data={rows} maxHeight={300} /><Dialog open={!!seen} onOpenChange={(on: boolean) => { if (!on) see('') }}><DialogContent height="hug"><DialogHeader><DialogTitle>案件細節</DialogTitle></DialogHeader><DialogBody><Input aria-label="備註" /></DialogBody></DialogContent></Dialog></Around>
}
const CASES: any = {
  'held-renewed': () => <HeldRenewed />, 'held-renewed-swap': () => <HeldRenewed swap />, 'held-dialog': () => <HeldDialog />, 'held-dialog-hides': () => <HeldDialog hides />, held: () => <HeldCell />, 'held-sheet': () => <HeldCell spreadsheetMode />, 'held-pick': () => <HeldCell selectable />,
  'held-locked': () => <HeldCell columns={LOCKED_COLS} />, 'held-locked-sheet': () => <HeldCell columns={LOCKED_COLS} spreadsheetMode />, 'held-locked-over': () => <HeldCell columns={LOCKED_COLS} spreadsheetMode experimentalActiveEditorController />, 'held-over': () => <HeldCell columns={LOCKED_COLS} experimentalSpreadsheetOverlay experimentalActiveEditorController />,
  'held-emptied': () => <HeldCell columns={EMPTIED_COLS} />,
  'held-emptied-dialog': () => <Dialog open><DialogContent><DialogHeader><DialogTitle>案件</DialogTitle></DialogHeader><DialogBody><HeldCell columns={EMPTIED_COLS} /></DialogBody></DialogContent></Dialog>,
  'held-emptied-sheet': () => <Sheet open><SheetContent><SheetHeader><SheetTitle>案件</SheetTitle></SheetHeader><SheetBody><HeldCell columns={EMPTIED_COLS} /></SheetBody></SheetContent></Sheet>,
  cells: () => <Cells />, 'cells-sheet': () => <Cells sheet />, 'cells-all': () => <Cells all />, filters: () => <Filters />, transition: () => <Transition />,
  loading: () => <T columns={PLAIN} data={NONE} loading pagination={{ pageSize: 5 }} />, loaded: () => <T columns={PLAIN} data={R8} pagination={{ pageSize: 5 }} />,
  'hide-width': () => <Width><T columns={WRAP} data={LONG} pinnedLeftColumns={PINS} /></Width>,
  ...Object.fromEntries([['free', {}], ['cap', { maxHeight: 400 }], ['virtual', { n: 120, maxHeight: 400 }]].flatMap(([k, p]: any) => [false, true].map((late) => ['hide-swap-' + k + (late ? '-late' : ''), () => <Width><Swap {...p} late={late} /></Width>]))),
  'hide-dense': () => <Width><T columns={WRAP} data={TALL} maxHeight={400} /></Width>, 'hide-dense-flat': () => <Width><T columns={PLAIN} data={TALL} maxHeight={400} /></Width>,
  'hide-dense-pins': () => <Width><T columns={WRAP} data={TALL} maxHeight={400} pinnedLeftColumns={PINS} pinnedRightColumns={PINS_C2} /></Width>, 'hide-dense-few': () => <Width><T columns={WRAP} data={TALL.slice(0, 12)} maxHeight={400} pinnedLeftColumns={PINS} pinnedRightColumns={PINS_C2} /></Width>,
  'all-pinned': () => <T columns={LINES} data={TALL} maxHeight={400} pinnedLeftColumns={['c0']} pinnedRightColumns={['c1']} />,
  'under-fill': () => <Capped />,
  'jump-short': () => <Around><T columns={LINES} data={R30} maxHeight={300} apiRef={JUMP_API} /></Around>,
  'jump-wrap': () => <Around><T columns={WRAP} data={TALL} maxHeight={300} /></Around>, 'jump-lines': () => <Around><T columns={LINES} data={R400} maxHeight={300} rowActions={actions} apiRef={JUMP_API} /></Around>,
  'up-left': () => <Up pinnedLeftColumns={PINS} />, 'up-right': () => <Up pinnedRightColumns={PINS_C2} />, 'up-both': () => <Up pinnedLeftColumns={PINS} pinnedRightColumns={PINS_C2} />, 'up-actions': () => <Up rowActions={actions} />, 'up-guess': () => <Up rowActions={actions} estimateRowHeight={400} maxHeight={1100} />, 'up-guess-both': () => <Up pinnedLeftColumns={PINS} pinnedRightColumns={PINS_C2} estimateRowHeight={400} maxHeight={1100} />, 'up-more': () => <More />, 'up-pick': () => <Up pinnedLeftColumns={PINS} selectable />, 'up-dialog': () => <UpDialog />, 'up-sheet': () => <Up spreadsheetMode />,
  'again-left': () => <Again pinnedLeftColumns={PINS} />, 'again-right': () => <Again pinnedRightColumns={PINS_C2} />, 'again-both': () => <Again pinnedLeftColumns={PINS} pinnedRightColumns={PINS_C2} />, 'keep-pins': () => <Keep n={28} pinnedLeftColumns={PINS} pinnedRightColumns={PINS_C2} />, 'keep-virtual': () => <Keep n={200} />, 'keep-virtual-room': () => <Keep n={200} maxHeight={600} />, 'keep-virtual-tall': () => <Keep n={200} tall={100} maxHeight={600} />, 'keep-30-flat': () => <Keep n={30} flat />, 'keep-31-flat': () => <Keep n={31} flat />, 'keep-30': () => <Keep n={30} />, 'keep-31': () => <Keep n={31} />, 'keep-30-pins': () => <Keep n={30} pinnedLeftColumns={PINS} pinnedRightColumns={PINS_C2} />, 'keep-31-pins': () => <Keep n={31} pinnedLeftColumns={PINS} pinnedRightColumns={PINS_C2} />, 'keep-30-pick': () => <Keep n={30} selectable />, 'keep-31-pick': () => <Keep n={31} selectable />, 'keep-virtual-flat': () => <Keep n={200} flat />, 'keep-virtual-pins': () => <Keep n={200} pinnedLeftColumns={PINS} pinnedRightColumns={PINS_C2} />,
  'again-virtual': () => <Again n={200} pinnedLeftColumns={PINS} pinnedRightColumns={PINS_C2} />,
  'lanes-late': () => <Lanes late pinnedLeftColumns={['note']} pinnedRightColumns={['memo']} />, 'lanes-both': () => <Lanes pinnedLeftColumns={['note']} pinnedRightColumns={['memo']} />, 'lanes-right': () => <Lanes pinnedRightColumns={['memo']} />,
  'drag-wide': () => <Around><T columns={DRAG_WIDE} data={DRAG_TALL} maxHeight={400} enableColumnResize pinnedRightColumns={PINS_C4} /></Around>,
  'hide-width-uncapped': () => <Width><T columns={LOOSE} data={LONG} maxHeight="none" /></Width>,
  'ground-width': () => <Ground start={700} />,
  'ground-narrow': () => <Ground start={400} />,
  'paged-pairs-0': () => <Pairs part={0} />, 'paged-pairs-1': () => <Pairs part={1} />, 'paged-pairs-2': () => <Pairs part={2} />, 'paged-pairs-3': () => <Pairs part={3} />,
  'paged-fill': () => <PagedFill />,
  'paged-above': () => <PagedAbove />,
  'paged-focus': () => <>{[true, undefined].map((on) => <div key={String(on)}><button type="button" id={on ? 'with' : 'without'}>前</button><T columns={ONE} data={NONE} spreadsheetMode pagination={on} maxHeight="none" /></div>)}</>,
  pick: () => <Pick />,
  'pick-sheet': () => <Pick sheet />,
  focus: () => <Focus />,
  'focus-sheet': () => <Focus sheet />,
  radio: () => <Around><T columns={RADIO} data={R3} /></Around>,
  first: () => <Around wide><T columns={RADIO} data={R3} tableOptions={NO_SORT} enableColumnMenu={false} /></Around>,
  segmented: () => <Around><T columns={SEG} data={R3} /></Around>,
  menus: () => <Around><T columns={MENUS} data={R8} pinnedLeftColumns={PINS} rowActions={actions} maxHeight={200} /></Around>,
  'menus-remounted': () => <Around><Dragging><T columns={MENUS} data={R8} pinnedLeftColumns={PINS} rowActions={actions} maxHeight={200} onRowReorder={noop} /></Dragging></Around>,
  actions: () => <Hide style={{ width: 700 }}><T columns={PLAIN} data={R3} rowActions={actions} /></Hide>,
  'actions-far': () => <Hide style={{ width: 700 }}><T columns={PLAIN} data={R40} rowActions={actions} maxHeight={300} /></Hide>,
  'actions-grow': () => <Hide style={{ width: 700 }}><Grow /></Hide>,
  handle: () => <Hide style={{ width: 700, paddingTop: 40 }}><T columns={PLAIN} data={R8} enableRowDrag onRowReorder={noop} /></Hide>,
  // 上面那張的父層是直排:高由 CSS 分,不量。下面那張是一般區塊、高寫百分比:高是量出來的,藏著時量不到 → 沒擋住就只有它會塌(寫死 px 的藏著也讀得到,不會塌)
  fill: () => <Hide style={{ width: 700, height: 840 }}><Fill /></Hide>,
  'fill-attr': () => <Hide attr style={{ width: 700, height: 840 }}><Fill /></Hide>,
  'scroll-free': () => <T columns={PLAIN} data={R400} maxHeight={300} />,
  'close-free': () => <T columns={HELD} data={R40} rowActions={actions} maxHeight={300} enableRowDrag onRowReorder={noop} />,
  'close-each': () => <Each />,
  'close-at-load': () => <AtLoad />,
  'close-at-load-side': () => <AtLoad side />,
  'close-beside': () => <Beside />,
  blank: () => <button type="button" id="alive">空</button>, 'blank-2': () => <p>空的</p>,
  pins: () => <Hide style={{ width: 420 }}><T columns={PLAIN} data={R3} pinnedLeftColumns={PINS3} /></Hide>,
  drag: () => <Around><T columns={PLAIN} data={R400} pinnedLeftColumns={PINS} rowActions={actions} maxHeight={400} enableRowDrag onRowReorder={noop} enableColumnReorder onColumnReorder={noop} /></Around>,
  'drag-pins': () => <Around><T columns={PLAIN} data={R400} pinnedLeftColumns={PINS2} maxHeight={400} enableColumnReorder onColumnReorder={noop} /></Around>,
  // 左右各兩個釘選欄、中間欄捲得動,每一格都能就地編輯;中間第一欄(c2)左半會被釘選欄蓋住、c4 右半在畫面外
  edit: () => <Around><T columns={EDIT} data={R8} pinnedLeftColumns={PINS2} pinnedRightColumns={PINS_RIGHT} maxHeight={200} inlineEdit onCellCommit={noop} /></Around>,
  'edit-sheet': () => <Around><T columns={EDIT} data={R8} pinnedLeftColumns={PINS2} pinnedRightColumns={PINS_RIGHT} maxHeight={200} inlineEdit spreadsheetMode onCellCommit={noop} /></Around>,
  'drag-page': () => <div id="page" style={{ height: 500, width: 760, overflow: 'auto' }}><div style={{ height: 600 }} /><T columns={PLAIN} data={R400} maxHeight={400} enableRowDrag onRowReorder={noop} /><div style={{ height: 600 }} /></div>,
}
const root = createRoot(document.getElementById('root')!)
let n = 0
;(window as any).__show = (id: string) => { ((window as any).__shown ??= []).push(id); root.render(<TooltipProvider><div key={n++} data-case={id} style={{ padding: 20 }}>{CASES[id]()}</div></TooltipProvider>) }
root.render(<div data-harness-ready>ready</div>)
`
const tabInto = async (page, d, row) => {
  await page.locator('#before').focus()
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press('Tab')
    if (await page.evaluate((r) => document.activeElement?.closest('[role="radiogroup"],[role="group"]')?.getAttribute('aria-label') === `通知方式 ${r}`, row)) return d.settle()
  }
  throw new InstrumentError(`Tab 40 下沒走進 ${row} 的群組`)
}
/** 走進群組 → Shift+Tab 一下就要離開那個群組,而且一路走得回表格前面的按鈕 */
const groupRow = (show, row = 'r1') => ({
  id: `K-${show}-back`, group: 'group', show, what: `格子裡的群組${row === 'r0' ? '(表格的第一站)' : ''}:Shift+Tab 走得出去,一路走回表格前面`,
  run: async ({ page, d }) => {
    await tabInto(page, d, row)
    const inGroup = () => page.evaluate(() => document.activeElement?.closest('[role="radiogroup"],[role="group"]')?.getAttribute('aria-label') ?? null)
    await page.keyboard.press('Shift+Tab')
    const first = await inGroup()
    let steps = 1
    for (; steps < 40 && !(await page.evaluate(() => document.activeElement?.id === 'before')); steps++) await page.keyboard.press('Shift+Tab')
    return [first !== `通知方式 ${row}` && steps < 40, `第 1 下在 ${first ?? '群組外'},${steps < 40 ? `${steps} 下走回前面` : '40 下還沒走出去'}`]
  },
})
/** 同一顆選單鈕,關著按與開著按到的是同一個元素,表身也捲到同一個位置 */
const menuRow = (id, trigger, key, remount) => ({
  id, group: 'menu', show: remount ? 'menus-remounted' : 'menus', what: `${remount ? '執行中開了列拖曳,' : ''}「${trigger}」選單開著按 ${key} = 關著按`,
  run: async ({ page, d }) => {
    if (remount) { await page.evaluate(() => { window.__old = document.querySelector('[data-datatable-hscroll]'); window.__dragging(true) }); await d.settle(); if (await page.evaluate(() => window.__old.isConnected)) throw new InstrumentError('開列拖曳沒有換掉捲動盒,這一列量不到東西') }
    const button = page.locator(`[data-menu="${trigger}"]:visible`).last()
    const read = (slot) => page.evaluate((s) => {
      const el = document.activeElement, box = document.querySelector('[data-datatable-hscroll]')
      window[`__${s}`] = el
      return { name: el.id || el.getAttribute('data-menu') || el.getAttribute('aria-label') || el.tagName, top: Math.round(box.scrollTop), left: Math.round(box.scrollLeft) }
    }, slot)
    const go = async (open, slot) => {
      await button.focus()
      await page.evaluate(() => { const box = document.querySelector('[data-datatable-hscroll]'); box.scrollLeft = 0 })
      await d.settle()
      if (open) { await page.keyboard.press('Enter'); await page.waitForSelector('[role="menu"]'); await d.settle() }
      await page.keyboard.press(key)
      if (open) await page.waitForSelector('[role="menu"]', { state: 'detached' })
      await d.settle()
      return read(slot)
    }
    const closed = await go(false, 'closed'), open = await go(true, 'open')
    const same = await page.evaluate(() => window.__closed === window.__open)
    return [same && closed.top === open.top && closed.left === open.left, `關著 ${JSON.stringify(closed)};開著 ${JSON.stringify(open)}`]
  },
})
const hideRow = (id, show, what, prepare, read, during) => ({
  id, group: show, show, what,
  run: async ({ page, d }) => {
    await page.evaluate(prepare)
    await d.settle()
    const before = await page.evaluate(read)
    await page.evaluate(() => window.__hide(true))
    await d.settle()
    if (await page.evaluate(() => document.querySelector('[data-hide]').offsetWidth)) throw new InstrumentError('表沒有藏起來')
    if (during) { await page.evaluate(during); await d.settle() }
    // 打開的同一刻就讀(產品在同一次更新裡讀高,讀到的就是這個),之後逐格讀:先塌再長回來也算不對。晚一格讀會看不到:觀察器在畫之前已經補量好了
    const seen = await page.evaluate(async (source) => {
      const now = new Function(`return (${source})()`), out = []
      window.__hide(false)
      while (!document.querySelector('[data-hide]').offsetWidth) await new Promise((r) => setTimeout(r, 0))
      for (let i = 0; i < 20; i++) { out.push(now()); await new Promise(requestAnimationFrame) }
      return out
    }, read.toString())
    await d.settle()
    seen.push(await page.evaluate(read))
    const bad = seen.filter((v) => v !== before)
    return [before > 0 && bad.length === 0, `藏之前 ${before},打開後 ${[...new Set(seen)].join(' → ')}`]
  },
})
/** 列首把手畫著(列標成滑過)→ 藏 → 打開 → 真正畫出來的第一格就在自己那一列旁;move = 藏著時上方的內容變高,列往下移 */
const handleRow = (id, what, move) => ({
  id, group: 'handle', show: 'handle', what,
  run: async ({ page, d }) => {
    const read = () => {
      const [row, handle] = ['[data-datatable-panel="center"] [data-row-index="2"]', '[data-row-drag-handle]'].map((s) => document.querySelector(s)?.getBoundingClientRect())
      return row && handle ? [handle.left - row.left, handle.top - row.top].map(Math.round).join() : '沒有把手'
    }
    await page.evaluate(() => { for (const row of document.querySelectorAll('[data-row-index="2"]')) row.setAttribute('data-hovered', '') })
    await d.settle()
    const before = await page.evaluate(read)
    if (before === '沒有把手') throw new InstrumentError('列首把手沒有出現')
    // 直接改樣式:經過 React 的話,它排著的工作會搶在「讀第一格」之前把後續也畫完
    await page.evaluate(() => { document.querySelector('[data-hide]').style.display = 'none' })
    await d.settle()
    const first = await page.evaluate(([source, px]) => new Promise((done) => {
      const now = new Function(`return (${source})()`)
      requestAnimationFrame(() => {
        Object.assign(document.querySelector('[data-hide]').style, { display: 'block', paddingTop: px + 'px' })
        const painted = new MessageChannel()
        painted.port1.onmessage = () => done(now())
        painted.port2.postMessage(0)
      })
    }), [read.toString(), move ? 100 : 40])
    await d.settle()
    const end = await page.evaluate(read)
    return [first === before && end === before, `離自己那一列:藏之前 ${before},第一格 ${first},停下後 ${end}`]
  },
})
/** focusCell 真的把焦點放進表格 → 使用者改去搜尋欄打字 → 換尺寸 → 接著打的字還在搜尋欄 */
const focusOnceRow = (show, what) => ({
  id: `F-${show}-once`, group: 'focus', show, what,
  run: async ({ page, d }) => {
    await page.evaluate(() => window.__focusCell())
    await d.settle()
    if (!(await page.evaluate(() => !!document.activeElement?.closest('[data-data-table-outer]')))) throw new InstrumentError('focusCell 沒有把焦點放進表格')
    await page.locator('#search').click()
    await page.keyboard.type('a')
    const height = () => page.evaluate(() => document.querySelector('[data-row-index="0"]').offsetHeight)
    const before = await height()
    await page.evaluate(() => window.__size('lg'))
    await d.settle()
    if ((await height()) === before) throw new InstrumentError('尺寸沒有換成 lg')
    await page.keyboard.type('b')
    const typed = await page.inputValue('#search')
    return [typed === 'ab', `搜尋欄 ${typed}`]
  },
})
/**
 * 拖起中間一列(或某一欄),停在 at(幾何) 算出的位置;記下這之後每一下 scrollBy 給了誰、多少。
 * hold = 只記、不真的捲:往左 300 不到 0.2 秒就到底、自己停下來,機器忙時還沒開始量就停了(量每一下多少用不到真的捲)。
 */
const startDrag = async (page, d, at, column, hold = false) => {
  await page.evaluate((hold) => {
    window.__scrollMiddle = () => { const box = document.querySelector('[data-datatable-hscroll]'); box.scrollTop = 8000; box.scrollLeft = 300 }
    if (!window.__by) {
      const native = Element.prototype.scrollBy
      window.__by = []
      Element.prototype.scrollBy = function (x, y) { window.__by.push({ to: this.hasAttribute('data-datatable-hscroll') ? 'box' : this.id || this.tagName, x, y }); if (!window.__hold) native.call(this, x, y) }
    }
    window.__hold = hold
    window.__scrollMiddle()
  }, hold)
  await d.settle()
  const g = await page.evaluate(() => {
    const q = (s) => document.querySelector(s)?.getBoundingClientRect(), box = q('[data-datatable-hscroll]'), head = q('[data-datatable-header-panel="center"]')
    return { head: head.top, top: head.bottom, bottom: box.bottom, left: box.left, right: box.right, center: q('[data-datatable-header-panel="left"]')?.right ?? box.left, outer: q('#page')?.top ?? 0 }
  })
  const middle = (g.top + g.bottom) / 2
  if (!column) { await page.mouse.move(g.center + 60, middle); await d.settle() }
  const from = await page.evaluate(([y, name]) => {
    const seen = [...document.querySelectorAll(name ? '[role="columnheader"]' : '[data-row-drag-handle]')].filter((e) => !name || e.dataset.columnId === name).map((e) => e.getBoundingClientRect())
    const r = seen.find((r) => r.width > 0 && (name || Math.abs(r.y + r.height / 2 - y) < 30))
    return r && [r.x + Math.min(40, r.width / 2), r.y + r.height / 2]
  }, [middle, column])
  if (!from) throw new InstrumentError(column ? `找不到欄頭 ${column}` : '找不到列把手')
  const to = at(g)
  await page.mouse.move(...from)
  await page.mouse.down()
  // 先往反方向走一小段再過去:四個方向都算「真的往那邊移過」
  await page.mouse.move(from[0] + 12, from[1] + (column ? 4 : 12), { steps: 3 })
  await page.mouse.move(from[0] - 12, from[1] - (column ? 4 : 12), { steps: 3 })
  await page.mouse.move(to.x ?? from[0], to.y ?? from[1], { steps: 6 }) // 之後不等靜止:等到靜止時已經捲到底了
  if (!(await page.evaluate(() => document.querySelector('[aria-pressed="true"], [data-dnd-dragging], .lifted-item')))) throw new InstrumentError('沒有拖起來')
  return g
}
/**
 * 指標停好之後,每一下捲多少(停著不動時每一下都一樣);一下都沒有 = 沒有在捲,回 null。
 * 要滿 0.15 秒**而且**頁面自己的 5 毫秒計時器輪到過 20 次:只看時間的話,機器忙到頁面整段沒輪到執行,也會讀成「不捲」(2026-12-25 CI 160303840190)。
 */
const stepNow = (page) => page.evaluate(async () => {
  const frame = () => new Promise(requestAnimationFrame)
  await frame(); await frame()
  window.__by.length = 0
  const end = performance.now() + 150
  for (let turns = 0; (performance.now() < end || turns < 20) && window.__by.length < 2; turns++) await new Promise((ok) => setTimeout(ok, 5)) // 固定等待:等下一下捲動(捲動自己也是 5 毫秒一下)
  return window.__by.at(-1) ?? null
})
const near = (step, x, y) => (x === 0 && y === 0 ? step === null : step?.to === 'box' && Math.abs(step.x - x) < 0.05 && Math.abs(step.y - y) < 0.05)
const say = (step) => (step ? `${step.to} ${step.x.toFixed(2)},${step.y.toFixed(2)}` : '不捲')
/** dnd-kit 的公式;上下的範圍從表頭下緣量起,左右是整個捲動盒:離邊緣 20% 以內開始捲,到邊緣時每一下 10,超出去更快 */
const expected = (at, start, end) => { const zone = (end - start) * 0.2; return at <= start + zone ? (-10 * (start + zone - at)) / zone : at >= end - zone ? (10 * (at - end + zone)) / zone : 0 }
const dragRow = (id, what, column, places, hold) => ({
  id, group: 'drag', show: 'drag', what,
  run: async ({ page, d }) => {
    const out = []
    let ok = true
    const g = await startDrag(page, d, (geo) => places(geo)[0], column, hold)
    const middleX = (g.left + g.right) / 2
    for (const place of places(g)) {
      await page.evaluate(() => window.__scrollMiddle())
      await page.mouse.move(place.x ?? middleX, place.y ?? (g.head + g.top) / 2, { steps: 2 })
      const want = [place.x == null ? 0 : expected(place.x, g.left, g.right), column || place.y == null ? 0 : expected(place.y, g.top, g.bottom)]
      const step = await stepNow(page)
      if (!near(step, ...want)) ok = false
      out.push(`${place.at} ${say(step)}(要 ${want.map((v) => v.toFixed(2)).join()})`)
    }
    await page.mouse.up()
    return [ok, out.join(';')]
  },
})
const noop = () => {}
/**
 * 先橫捲 90、直捲 40 再進編輯:釘選欄的格本來就看得到 → 位置不動(進編輯、打字、Enter / Esc 之後都是);
 * 中間欄被釘選欄蓋住或右半在畫面外的格 → 整格讓出來(BL-1355)。
 */
const editRow = (id, show, what, cols, how) => ({
  id, group: 'edit', show, what,
  run: async ({ page, d }) => {
    const out = []
    let ok = true
    for (const col of cols) for (const end of ['Escape', 'Enter']) {
      await page.evaluate((s) => window.__show(s), show); await d.settle()
      await page.evaluate(() => { const box = document.querySelector('[data-datatable-hscroll]'); box.scrollLeft = 90; box.scrollTop = 40 }); await d.settle()
      const read = () => page.evaluate((col) => {
        const box = document.querySelector('[data-datatable-hscroll]'), cell = document.querySelector(`[data-cell-id="r2:${col}"]`), r = cell.getBoundingClientRect(), a = document.activeElement
        const l = document.querySelector('[data-datatable-rows] > [data-datatable-panel="left"]').getBoundingClientRect(), g = document.querySelector('[data-datatable-rows] > [data-datatable-panel="right"]').getBoundingClientRect()
        return { at: `${Math.round(box.scrollLeft)}/${Math.round(box.scrollTop)}`, hidden: Math.round(Math.max(0, l.right - r.left, r.right - g.left)), x: Math.max(r.left, l.right) + 12, x2: Math.min(r.right, g.left) - 12, left: r.left, y: r.top + r.height / 2, editing: a.tagName === 'INPUT' && cell.contains(a), pad: getComputedStyle(box).scrollPaddingLeft + '/' + getComputedStyle(box).scrollPaddingRight }
      }, col)
      const before = await read(), pinned = !['c2', 'c4'].includes(col)
      if (before.at !== '90/40' || (!pinned && before.hidden < 40)) throw new InstrumentError(`${col} 進編輯前的位置不是要量的情境:${JSON.stringify(before)}`)
      const x = pinned ? before.left + 20 : (before.x + before.x2) / 2
      if (how === 'click') await page.mouse.click(x, before.y)
      else { await page.mouse.click(x, before.y); await d.settle(); await page.keyboard.press('Enter') }
      await d.settle(); const open = await read()
      await page.keyboard.type('ab'); await d.settle(); const typed = await read()
      await page.keyboard.press(end); await d.settle(); const shut = await read()
      if (!open.editing) throw new InstrumentError(`${col} 沒有進編輯:${JSON.stringify(open)}`)
      const good = (pinned ? [open, typed, shut].every((s) => s.at === before.at) : [open, typed].every((s) => s.hidden === 0)) && shut.pad === before.pad
      ok &&= good
      if (!good) out.push(`${col} ${end} ${before.at} → 進編輯 ${open.at} → 打字 ${typed.at} → 結束 ${shut.at},被蓋住 ${open.hidden}/${typed.hidden}px,讓位 ${before.pad} → ${shut.pad}`)
    }
    return [ok, out.join(';') || `${cols.length * 2} 種都對`]
  },
})
/** 單選格的清單開著按 Tab / Shift+Tab:選好就換回顯示的樣子,觸發欄位跟著卸掉。落點要是它原來位置的下一站 / 上一站,而且每次都一樣(各做五次) */
const pickRow = (sheet) => ({
  id: `K-pick-tab${sheet ? '-sheet' : ''}`, group: 'pick', show: sheet ? 'pick-sheet' : 'pick', what: `單選格、人員格的清單開著按 Tab、Shift+Tab(${sheet ? '試算表' : '就地編輯'})→ 每次都到原來位置的下一站、上一站`,
  run: async ({ page, d }) => {
    const out = {}
    // 人員格的搜尋框在欄位裡,跟著一起卸掉:不能把它算成下一站
    for (const [col, key, want] of [['state', 'Tab', sheet ? 'r2:who DIV' : 'r2:who'], ['state', 'Shift+Tab', 'r2:site BUTTON'], ['who', 'Tab', sheet ? 'r3:site A' : 'r2:c5'], ['who', 'Shift+Tab', sheet ? 'r2:site BUTTON' : 'r2:state']]) for (let i = 0; i < 5; i++) {
      const cell = page.locator(`[data-cell-id="r2:${col}"]`)
      await page.evaluate((id) => window.__show(id), sheet ? 'pick-sheet' : 'pick'); await d.settle() // 每次一張新的表,上一次的落點不影響這一次
      if (sheet) { await cell.click({ position: { x: 90, y: 10 } }); await d.settle(); await page.keyboard.press('Enter') } else { await cell.focus(); await page.keyboard.press('Enter') }
      await page.waitForSelector('[role="option"]'); await d.settle()
      await page.keyboard.press(key); await d.settle()
      const at = await page.evaluate(() => { const a = document.activeElement, c = a.closest('[data-cell-id]'); return c ? c.dataset.cellId + (a === c ? '' : ' ' + a.tagName) : a.id || a.tagName })
      if (at !== want) (out[`${col} ${key} 該到 ${want}`] ??= []).push(at)
    }
    return [Object.keys(out).length === 0, JSON.stringify(out)]
  },
})
/** 試算表的格游標此刻在哪一格(沒畫 = null)、區間幾格、哪一格在編輯、勾了幾列、反白幾個字 */
const readCells = (page) => page.evaluate(() => {
  const a = document.activeElement
  return {
    cursor: document.querySelector('[data-selected-cell-id]')?.getAttribute('data-selected-cell-id') ?? null, range: document.querySelectorAll('[data-range-cell]').length,
    editing: a?.tagName === 'INPUT' ? a.closest('[data-cell-id]')?.getAttribute('data-cell-id') ?? null : null, open: document.querySelectorAll('[data-radix-popper-content-wrapper]').length,
    checked: [...document.querySelectorAll('[role="row"] [data-column-id="__select__"] [role="checkbox"]')].map((box) => box.getAttribute('aria-checked')).join(' '), text: String(getSelection()).length,
  }
})
/** 用鍵盤改 r2 的一格(`then` = 送出之後產品做的事;null = 只停在那一格、不改);開新的一張表 */
const heldCommit = async (page, d, show, col, then) => {
  await page.evaluate(([id, act]) => { window.__afterCommit = act; window.__show(id) }, [show, then]); await d.settle()
  await page.keyboard.press('Tab')
  await page.evaluate((c) => { const cell = document.querySelector(`[data-cell-id="r2:${c}"]`); (c === 'name' ? cell : [...cell.querySelectorAll('button')].at(-1)).focus() }, col); await d.settle()
  if (!then) return
  await page.keyboard.press(col === 'done' ? 'Space' : 'Enter'); await d.settle()
  if (col !== 'done') { await page.keyboard.type('9'); await page.keyboard.press('Enter'); await d.settle() }
}
const heldFocus = (page) => page.evaluate(() => { const a = document.activeElement, c = a.closest('[data-cell-id]'); return c ? c.dataset.cellId + (a === c ? '' : ' ' + a.tagName) : a === document.body ? '頁面' : a.matches('[data-data-table-outer]') ? '表格' : a.tagName })
const clickCell = async (page, d, id, options) => { await page.locator(`[data-cell-id="${id}"]`).click({ position: { x: 20, y: 10 }, ...options }); await d.settle() }
/** 沒有實體鍵盤的大寫鎖定:送出去的就是「A」、沒有 Shift */
const pressAll = async (page, d, key) => { const cdp = await page.context().newCDPSession(page); for (const type of ['rawKeyDown', 'keyUp']) await cdp.send('Input.dispatchKeyEvent', { type, modifiers: 2, key, code: 'KeyA', windowsVirtualKeyCode: 65, commands: type === 'rawKeyDown' ? ['selectAll'] : [] }); await cdp.detach(); await d.settle() }
const selectAllRow = (show, key, before) => ({
  id: `G-all-${show}-${key}`, group: 'cells', show, what: `${show === 'cells' ? '一般表格' : '試算表,點過一格'},按 Ctrl+A${key === 'A' ? '(大寫鎖定開著)' : ''} → 全部的列都勾,頁面沒有反白`,
  run: async ({ page, d }) => {
    await page.evaluate(() => getSelection().removeAllRanges()); await before(page, d); await pressAll(page, d, key)
    const now = await readCells(page)
    return [now.checked === Array(9).fill('true').join(' ') && now.text === 0, JSON.stringify(now)]
  },
})
/** 外框底邊往上 4px 的那一條,有幾個像素是線(取中間沒有字、沒有色條的幾欄,最多的那一欄算數) */
const bottomLines = async (page, d, show) => {
  await page.evaluate((id) => window.__show(id), show); await d.settle()
  const box = await page.locator('[data-data-table-outer]').boundingBox(), png = PNG.sync.read(await page.screenshot({ clip: { x: Math.round(box.x) + 150, y: Math.round(box.y + box.height) - 4, width: 40, height: 4 } }))
  const dark = (x, y) => png.data[(y * png.width + x) * 4] < 250
  return Math.max(...Array.from({ length: png.width }, (_, x) => Array.from({ length: png.height }, (_, y) => dark(x, y)).filter(Boolean).length))
}
/** 照順序換寬,每次停下來讀一次;`before` / `after` = 換寬前、後各做一件事 */
const widths = async (page, d, list, read, before, after) => {
  const out = []
  for (const w of list) {
    for (const next of [before, { w }, after]) if (next) { await page.evaluate((x) => window.__width(x), next); await d.settle() }
    out.push(await page.evaluate(read))
  }
  return out
}
/** 做 `act`、停下來,頁面這段時間收到幾次「ResizeObserver loop」;`back` = act 回傳的 */
const loopsWhile = async (page, act, d) => {
  await page.evaluate(() => { window.__loops = 0; window.addEventListener('error', window.__countLoops = (e) => { if (/ResizeObserver loop/.test(e.message)) window.__loops++ }) })
  const back = await act()
  await d.settle()
  return { back, loops: await page.evaluate(() => { window.removeEventListener('error', window.__countLoops); return window.__loops }) }
}
/** 弄壞:轉場畫完就留在虛擬化器裡,不換回畫面上那一份 */
const LEAVE_DRAFT = (src) => replaceOnce(src, /  if \(changed\) \{\n    pass\.draft = place\(\)\n    switchTo\(shown!\)\n  \}\n/, '')
/** 看得到的每一列:[號碼, 離表頭多遠](在頁面裡跑) */
const KEEP_LOOK = `() => { const box = document.querySelector('[data-datatable-hscroll]'), from = box.querySelector('[role=columnheader]').getBoundingClientRect().bottom, to = box.getBoundingClientRect().bottom; return [...box.querySelectorAll('[data-row-index]')].map((el) => [el.textContent.match(/第(\\d+|新)號/)?.[1], el.getBoundingClientRect()]).filter(([no, r]) => no && r.bottom > from + 1 && r.top < to - 1).map(([no, r]) => [no, r.top - from]) }`
/** 重新掛一張、捲到 part 那麼深 */
const keepAt = async (page, d, id, part) => {
  await page.evaluate(() => window.__show('blank')); await d.settle(); await page.evaluate((id) => window.__show(id), id); await d.settle()
  for (let k = 0; part && k < 3; k++) { await page.evaluate((part) => { const box = document.querySelector('[data-datatable-hscroll]'); box.scrollTop = Math.round((box.scrollHeight - box.clientHeight) * part) }, part); await d.settle() }
  const at = await page.evaluate(() => document.querySelector('[data-datatable-hscroll]').scrollTop); if (part ? at < 100 : at !== 0) throw new InstrumentError(`${id}:沒有捲到位(${at})`)
}
/** 看得到的一列長高 120px,底下那一列被推開的同一刻把資料換成 `how`(虛擬化器還沒重畫) */
const growThen = async (page, how) => {
  const got = await page.evaluate(async (how) => {
    const box = document.querySelector('[data-datatable-hscroll]'), view = box.getBoundingClientRect(), rows = () => [...box.querySelectorAll('[data-row-index]')]
    const row = rows().filter((one) => /第\d+號/.test(one.textContent) && one.getBoundingClientRect().top > view.top + 60).sort((a, b) => a.dataset.rowIndex - b.dataset.rowIndex)[0], at = +row.dataset.rowIndex, below = rows().find((one) => one.parentElement === row.parentElement && +one.dataset.rowIndex === at + 1), was = below.style.top, tall = box.scrollHeight
    window.__keepNo = /第(\d+)號/.exec(row.textContent)[1]
    // 底下那一列一被推開(= 同一次尺寸通知裡,重畫還沒跑)就換資料;沒有當場推開的寫法等重畫推開才換,一樣要回得來
    const pushed = await new Promise((done) => { const stop = setTimeout(done, 5000, false), watch = new MutationObserver(() => { if (below.style.top === was) return; watch.disconnect(); clearTimeout(stop); const by = parseFloat(below.style.top) - parseFloat(was), grew = box.scrollHeight - tall; window.__keep(how); done({ by, grew }) }); watch.observe(below, { attributes: true, attributeFilter: ['style'] }); const more = document.createElement('div'); more.style.height = '120px'; (row.querySelector('[role="gridcell"]') ?? row).append(more) }) // 固定等待:是上限不是等待,列一被推開就先結束;五秒還沒推開算沒量到
    return { pushed, was, at, gone: !row.isConnected }
  }, how)
  if (!got.pushed) throw new InstrumentError(`沒有做出「長高了、還沒重畫就換資料」(${JSON.stringify(got)})`)
  return got
}
/** 掛著的列裡,相鄰兩列差(疊到或空一截)最多幾 px */
const rowGap = (page) => page.evaluate(() => { let worst = 0; const lanes = new Map(); for (const row of document.querySelectorAll('[data-datatable-hscroll] [data-row-index]')) { if (!lanes.has(row.parentElement)) lanes.set(row.parentElement, new Map()); lanes.get(row.parentElement).set(+row.dataset.rowIndex, row.getBoundingClientRect()) } for (const rows of lanes.values()) for (const [at, one] of rows) { const next = rows.get(at + 1); if (next) worst = Math.max(worst, Math.abs(next.top - one.bottom)) } return Math.round(worst * 10) / 10 })
/** 動一次資料,接下來 12 格畫面裡,原本看得到、還在的列離原處最遠多少(999 = 有列不見)。給 `away` = 動資料前先把整張表藏起來(分頁籤切走),動完那幾次再打開、從打開後量 */
const movedBy = (page, how, away) => page.evaluate(async ({ how, away, look }) => { const seen = new Function('return ' + look)(), all = seen(), was = how === '拿掉頂端' ? all.slice(1) : all, far = []; window.__keepNo = all[0][0]
  const tab = document.querySelector('#before').parentElement, pause = async () => { for (let i = 0; i < 3; i++) await new Promise((r) => requestAnimationFrame(r)) }
  if (away?.[0] === '捲一點') { document.querySelector('[data-datatable-hscroll]').scrollTop -= 15; away = away.slice(1) }
  if (away) { tab.style.display = 'none'; await pause(); for (const one of away) { window.__keep(one); await pause() } tab.style.display = '' }
  for (const one of [how].flat()) if (one) window.__keep(one)
  for (let i = 0; i < 12; i++) { await new Promise((r) => requestAnimationFrame(r)); const now = new Map(seen()); far.push(...was.map(([no, y]) => (now.has(no) ? Math.round(Math.abs(now.get(no) - y)) : 999))) } return Math.max(...far) }, { how, away, look: KEEP_LOOK })
/** 自己掛一張有選單的表 → `open` 打開選單、回傳怎麼關 → 換成別的、強制回收 → 表格與選單都要不在 */
const closeFrees = (open) => async ({ page, d }) => {
  const cdp = await page.context().newCDPSession(page)
  await page.evaluate(() => window.__show('close-free')) // 自己掛:架子等案例出現時會拿著它不放
  await page.waitForFunction(() => !!document.querySelector('[data-data-table-outer] [data-row-index]'))
  await d.settle()
  const at = await page.evaluate(() => { const r = [...document.querySelectorAll('[data-menu="end-r1"]')].findLast((el) => el.checkVisibility({ visibilityProperty: true })).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] }) // 不經 locator:它也會拿著元素不放
  const close = await open({ page, d, at })
  if (await page.evaluate(() => { const menu = document.querySelector('[role="menu"]'); window.__menu = menu && new WeakRef(menu); return !menu })) throw new InstrumentError('選單沒有打開')
  await close()
  await d.settle()
  await page.evaluate(() => { window.__closed = new WeakRef(document.querySelector('[data-data-table-outer]')) })
  for (const id of ['blank', 'blank-2', 'blank']) { await page.evaluate((id) => window.__show(id), id); await d.settle() } // React 自己留著最後畫的那一份,到下一次重畫才放
  const [ax, ay] = await page.evaluate(() => { const r = document.querySelector('#alive').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] })
  await page.mouse.click(ax, ay) // 最後一個事件、最後一次輸入、最後停過焦點的那一顆都有人記著,到下一次才放
  await d.settle()
  for (let i = 0; i < 4; i++) await cdp.send('HeapProfiler.collectGarbage')
  const { kept, mounted } = await page.evaluate(() => { const left = [['表格', window.__closed], ['選單', window.__menu]].filter(([, ref]) => ref.deref()); return { kept: left.map(([name]) => name).join('、'), mounted: left.some(([, ref]) => ref.deref().isConnected) } })
  if (mounted) throw new InstrumentError('表格或選單沒有關掉')
  if (!(await page.evaluate(() => !!window.__table?.options))) throw new InstrumentError('沒有拿著這張表的 table')
  return [!kept, kept ? `回收後還在:${kept}` : '回收後不在了']
}
/** 停在收起途中,做完 `go()` 才往下收。不靠把動畫拉長:機器頓一下,拉長的那一段也會在頓的時候播完(2027-01-01 CI) */
const holdClosing = (page) => holdExit(page, '[data-state="closed"]')
// 每一種浮層各一個的那個案例(close-each):打開、關掉一種
const LAYER = '[role="dialog"], [role="menu"], [data-radix-popper-content-wrapper] > *'
const spotOf = (page, sel) => page.evaluate((sel) => { const el = [...document.querySelectorAll(sel)].findLast((el) => el.checkVisibility({ visibilityProperty: true })), r = el.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] }, sel) // 不經 locator:它會拿著元素不放
const showEach = async (page, d, motion) => {
  await page.emulateMedia({ reducedMotion: motion }); await page.evaluate(() => window.__show('blank')); await d.settle()
  await page.evaluate(() => window.__show('close-each')); await page.waitForFunction(() => !!document.querySelector('[data-free="確認框"]')); await d.settle()
}
const openEach = async (page, d, kind) => {
  await page.mouse.move(...await spotOf(page, `[data-free="${kind}"]`)); if (kind !== '名片') { await page.mouse.down(); await page.mouse.up() }
  await page.waitForFunction((sel) => !!document.querySelector(sel), LAYER).catch(() => { throw new InstrumentError(`${kind}沒有打開`) }); await d.settle()
}
const closeEach = async (page, d, kind) => {
  if (kind === '名片') await page.mouse.move(2, 2); else await page.keyboard.press('Escape')
  await page.waitForFunction((sel) => !document.querySelector(sel), LAYER).catch(() => { throw new InstrumentError(`${kind}沒有關掉`) }); await d.settle()
}
// 關掉的那一刻產品自己要先離開。沒有的話,瀏覽器之後也會補一次,平常趕在內容拿掉之前,機器卡幾張畫面就趕不上(React 一直記著那個輸入框)→ 補的那一次不給 React,結果不看機器快慢。
// 排在產品那一支觀察者後面才開始擋:產品自己的那一次已經過了。只拿弱引用,不然收不回來的就是這一支
const onlyOwnLeave = (page, kind) => page.evaluate((sel) => {
  const box = document.activeElement?.closest(sel); if (!box) return false
  const ref = new WeakRef(box)
  const late = (event) => { const at = ref.deref(); if (!at?.isConnected) window.removeEventListener('focusout', late, true); else if (at.contains(event.target)) event.stopImmediatePropagation() }
  new MutationObserver((_, o) => { o.disconnect(); window.addEventListener('focusout', late, true) }).observe(box, { attributes: true, attributeFilter: ['data-state'] })
  return true
}, LAYER).then((on) => { if (!on) throw new InstrumentError(`${kind}:焦點不在裡面`) })
/**
 * 藏著的表再打開,真正畫出來的第一格:先逐格等著再打開,那一格開始畫之前表已經在,就在它畫完之後讀。
 * 不能打開後再用計時器等它出現:慢機器上第一格在兩次計時器之間就畫掉了,讀到的是第二格,第一格跳了也看不到(2026-12-31 前;放慢 8 倍必中)。
 */
const firstPaint = (page, look) => page.evaluate((source) => new Promise((done) => {
  const read = new Function(`return (${source})()`)
  const tick = () => {
    if (!document.querySelector('[data-datatable-hscroll]').offsetWidth) return requestAnimationFrame(tick)
    const c = new MessageChannel(); c.port1.onmessage = () => done(read()); c.port2.postMessage(0)
  }
  requestAnimationFrame(tick)
  window.__width({ on: true })
}), look.toString())
const SOURCE_ROWS = [
  // 一定排第一(整份名單的第一列,不只這一組):整頁共用的觀察由頁面上第一個用到的元件建,抓著的也是它;不是第一張表就看不到
  { id: 'M-close-frees-table', group: 'close-free', show: 'blank', what: '頁面上第一張表格開過一次選單後關掉、換成別的,產品還拿著它的 `table` → 整張表與那個選單都收得回來(BL-1424、BL-1427)',
    run: closeFrees(async ({ page, d, at }) => {
      if (await page.evaluate(() => window.__shown.join() !== 'blank,close-free')) throw new InstrumentError('不是頁面上的第一張表')
      await page.mouse.click(...at)
      await d.settle()
      return () => page.keyboard.press('Escape')
    }) },
  { id: 'G-click-after-overlay', group: 'cells', show: 'cells-sheet', what: '試算表:選單、人員、多選、日期的浮層開著時點別格 → 藍框就到那一格,按 ↓ 從那一格往下',
    run: async ({ page, d }) => {
      const out = []
      for (const col of ['state', 'who', 'tags', 'due']) {
        await page.evaluate(() => window.__show('cells-sheet')); await d.settle()
        await clickCell(page, d, `r2:${col}`); await page.keyboard.press('Enter'); await d.settle()
        if ((await readCells(page)).open === 0) throw new InstrumentError(`${col} 的浮層沒有打開`)
        await clickCell(page, d, 'r0:c0'); const at = await readCells(page)
        await page.keyboard.press('ArrowDown'); await d.settle(); const next = await readCells(page)
        if (at.cursor !== 'r0:c0' || at.open !== 0 || next.cursor !== 'r1:c0') out.push(`${col}:點 r0:c0 後在 ${at.cursor}(浮層 ${at.open}),按 ↓ 到 ${next.cursor}`)
      }
      return [out.length === 0, out.join(';') || '4 種都對']
    } },
  { id: 'G-pencil-one-frame', group: 'cells', show: 'cells-sheet', what: '試算表:選了區間再按別格網址的鉛筆 → 只剩編輯的那一格有框,Esc 後藍框在那一格',
    run: async ({ page, d }) => {
      await clickCell(page, d, 'r3:c0'); await clickCell(page, d, 'r4:site', { modifiers: ['Shift'] }); const before = await readCells(page)
      if (before.cursor !== 'r3:c0' || before.range !== 4) throw new InstrumentError(`區間沒建起來:${JSON.stringify(before)}`)
      await page.locator('[data-cell-id="r1:site"]').hover(); await page.locator('[data-cell-id="r1:site"] button').click(); await d.settle(); const open = await readCells(page)
      if (open.editing !== 'r1:site') throw new InstrumentError(`按鉛筆沒有進編輯:${JSON.stringify(open)}`)
      await page.keyboard.press('Escape'); await d.settle(); const shut = await readCells(page)
      return [open.cursor === null && open.range === 0 && shut.cursor === 'r1:site', JSON.stringify({ open, shut })]
    } },
  { id: 'G-enter-esc', group: 'cells', show: 'cells-sheet', control: true, what: '對照:點一格 → Enter 打開 → Esc,藍框留在原來那一格',
    run: async ({ page, d }) => { await clickCell(page, d, 'r2:state'); await page.keyboard.press('Enter'); await d.settle(); await page.keyboard.press('Escape'); await d.settle(); const now = await readCells(page); return [now.cursor === 'r2:state' && now.open === 0, JSON.stringify(now)] } },
  selectAllRow('cells-sheet', 'a', (page, d) => clickCell(page, d, 'r1:c0')),
  selectAllRow('cells', 'A', async (page, d) => { await page.locator('[data-data-table-outer]').focus(); await d.settle() }),
  { id: 'G-all-skips-locked', group: 'cells', show: 'cells-all', what: '擴到全部:不能選的那一列不打勾;表頭取消全部可見列後,沒有一列還勾著',
    run: async ({ page, d }) => {
      const on = await readCells(page); await page.locator('[role="columnheader"][data-column-id="__select__"] [role="checkbox"]').click(); await d.settle(); const off = await readCells(page)
      return [on.checked === 'true true true false true true true true true' && !off.checked.includes('true'), `${on.checked} → ${off.checked}`]
    } },
  { id: 'G-transition-one-call', group: 'cells', show: 'transition', what: '產品用 startTransition 換資料,重畫到一半被別的更新打斷幾次 → 選取的回呼只叫一次',
    run: async ({ page }) => {
      const { calls, dropped, shown } = await page.evaluate(() => window.__transition())
      if (!shown) throw new InstrumentError('換好的資料一直沒有畫完,量不到')
      if (dropped < 1) throw new InstrumentError('沒有一遍重畫被打斷,量不到')
      return [calls === 1, `打斷 ${dropped} 遍,叫了 ${calls} 次`]
    } },
  { id: 'G-loading-bottom', group: 'cells', show: 'loading', what: '載入中(每頁 5 筆)的外框底邊只有一條線,跟資料到了一樣',
    run: async ({ page, d }) => { const lines = [await bottomLines(page, d, 'loading'), await bottomLines(page, d, 'loaded')]; if (lines[1] !== 1 || lines[0] < 1) throw new InstrumentError(`資料到了的底邊量到 ${lines[1]} 個像素`); return [lines[0] === 1, `載入中 ${lines[0]}、資料到了 ${lines[1]} 個像素`] } },
  { id: 'G-filter-arrows', group: 'cells', show: 'filters', what: '篩選列每一格的下拉箭頭同一個色,「選擇欄位」的提示字照舊深一階',
    run: async ({ page }) => {
      const [arrows, hint] = await page.evaluate(() => [[...document.querySelectorAll('[data-case="filters"] .lucide-chevron-down')].map((icon) => getComputedStyle(icon).color), [...document.querySelectorAll('[data-case="filters"] span')].filter((el) => !el.children.length && el.textContent.includes('欄位')).map((el) => getComputedStyle(el).color).at(-1)])
      if (arrows.length < 4 || !hint) throw new InstrumentError(`箭頭 ${arrows.length} 個、提示字 ${hint}`)
      return [new Set(arrows.slice(0, 3)).size === 1 && hint !== arrows[1], `箭頭 ${[...new Set(arrows)].join(' / ')};提示字 ${hint}`]
    } },
  { id: 'M-close-frees-enter', group: 'close-free', show: 'blank', what: '按 Enter 打開選單、再按 Enter 選一項,之後沒再按任何鍵、表格換成別的 → 整張表與那個選單都收得回來(BL-1450)',
    run: closeFrees(async ({ page, d }) => {
      await page.evaluate(() => [...document.querySelectorAll('[data-menu="end-r1"]')].findLast((el) => el.checkVisibility({ visibilityProperty: true })).focus())
      await page.keyboard.press('Enter')
      await d.settle()
      if (!(await page.evaluate(() => !!document.activeElement?.closest('[role="menuitem"]')))) throw new InstrumentError('焦點沒有在選單的一項上')
      return () => page.keyboard.press('Enter')
    }) },
  { id: 'M-close-frees-click', group: 'close-free', show: 'blank', what: '用滑鼠打開選單、點一項,焦點還給開啟的那一顆之後表格換成別的 → 整張表與那個選單都收得回來(BL-1450)',
    run: closeFrees(async ({ page, d, at }) => {
      await page.mouse.click(...at)
      await d.settle()
      const item = await page.evaluate(() => { const r = document.querySelector('[role="menuitem"]')?.getBoundingClientRect(); return r && [r.x + r.width / 2, r.y + r.height / 2] })
      if (!item) throw new InstrumentError('選單沒有項目')
      return () => page.mouse.click(...item)
    }) },
  { id: 'M-close-frees-each', group: 'close-each', show: 'blank', what: '元件一直掛著,浮層開了又關 → 關掉的那一份收得回來(對話框、側板、小面板、選單、名片、下拉選單、日期);從表格裡打開的確認框關掉、表格再拿掉 → 表格也收得回來,減少動態時也一樣(BL-1450、BL-1473)',
    run: async ({ page, d }) => {
      const cdp = await page.context().newCDPSession(page), kinds = ['對話框', '側板', '小面板', '沒有觸發鈕的小面板', '選單', '名片', '下拉選單', '日期', '確認框'], left = []
      // 減少動態時會留著的是最後關掉、焦點沒有被接走的那一份,所以只要量確認框,與排最後、自己接焦點的小面板
      for (const [motion, some] of [['no-preference', kinds], ['reduce', ['確認框', '自己接焦點的小面板']]]) {
        await showEach(page, d, motion); await page.evaluate(() => { window.__freed = [] })
        for (const kind of some) for (let k = 0; k < 2; k++) {
          await openEach(page, d, kind)
          await page.evaluate(([kind, sel]) => { for (const el of document.querySelectorAll(sel)) window.__freed.push([kind, new WeakRef(el)]) }, [kind, LAYER])
          if (motion === 'reduce') await onlyOwnLeave(page, kind)
          await closeEach(page, d, kind)
          await page.mouse.click(...await spotOf(page, '#alive')); await d.settle()
        }
        await page.evaluate(() => { window.__freed.push(['表格', new WeakRef(document.querySelector('[data-free-table'))]); window.__freeTable(false) }); await d.settle()
        for (let i = 0; i < 3; i++) { await page.evaluate(() => window.__freeAgain()); await d.settle() } // React 自己留著上一次畫的那一份,到下一次重畫才放
        await page.mouse.click(...await spotOf(page, '#alive')); await d.settle()
        for (let i = 0; i < 4; i++) await cdp.send('HeapProfiler.collectGarbage')
        const kept = await page.evaluate(() => { const left = {}; for (const [kind, ref] of window.__freed) if (ref.deref()) left[kind] = (left[kind] ?? 0) + 1; return Object.entries(left).map(([kind, n]) => `${kind} ${n} 份`).join('、') })
        if (kept) left.push(`${motion === 'reduce' ? '減少動態' : '一般動態'}:${kept}`)
      }
      return [!left.length, left.length ? `回收後還在:${left.join(';')}` : `${kinds.length} 種各開兩次、那張表,都不在了;減少動態時的確認框、自己接焦點的小面板與表也是`]
    } },
  { id: 'M-close-tells-left', group: 'close-each', show: 'blank', what: '焦點在浮層的輸入框裡就關掉 → 產品收到一次「離開」(onBlur),兩種動態一樣(BL-1473)',
    run: async ({ page, d }) => {
      const kinds = ['對話框', '側板', '小面板', '確認框', '自己接焦點的小面板', '並存的對話框', '並存的側板'], wrong = []
      for (const motion of ['no-preference', 'reduce']) {
        await showEach(page, d, motion)
        for (const kind of kinds) {
          await openEach(page, d, kind)
          if (!(await page.evaluate((sel) => document.activeElement?.matches('input') && !!document.activeElement.closest(sel), LAYER))) throw new InstrumentError(`${kind}:焦點不在輸入框裡`)
          // 在關掉的那一刻就數(排在產品那一支觀察者後面):晚一點瀏覽器會自己把停用那一塊裡的焦點拿掉,有時也算一次
          await page.evaluate((sel) => { window.__left = []; window.__soon = 0; const el = document.activeElement.closest(sel); new MutationObserver((_, o) => { o.disconnect(); window.__soon = window.__left.length }).observe(el, { attributes: true, attributeFilter: ['data-state'] }) }, LAYER)
          await closeEach(page, d, kind)
          const [soon, all] = await page.evaluate(() => { const got = [window.__soon, window.__left.length]; window.__left = null; return got })
          if ((soon !== 1 && !kind.startsWith('並存')) || all !== 1) wrong.push( // 不是 modal 的:焦點留在裡面,拿掉前一刻才離開
            `${motion === 'reduce' ? '減少動態' : '一般動態'} ${kind}:關的那一刻 ${soon} 次、關完 ${all} 次`)
        }
      }
      return [!wrong.length, wrong.join(';') || `${kinds.length} 種在兩種動態下都是一次`]
    } },
  { id: 'M-close-late-tab', group: 'close-each', show: 'blank', what: '不是 modal 的對話框、側板:按 Esc 後馬上按 Shift+Tab 或 Tab → 收完焦點回打開它的那一顆,不停在頁面別處;減少動態時沒有收起途中 → 跟在打開它的那一顆上按一樣(BL-1473)',
    run: async ({ page, d }) => {
      const wrong = []
      await showEach(page, d, 'no-preference')
      for (const kind of ['並存的對話框', '並存的側板']) for (const key of ['Shift+Tab', 'Tab']) {
        await openEach(page, d, kind); const closing = await holdClosing(page)
        await page.keyboard.press('Escape'); await page.keyboard.press(key)
        if (!(await page.evaluate((sel) => document.querySelector(sel)?.dataset.state === 'closed', LAYER))) throw new InstrumentError(`${kind}:按 ${key} 時不在收起途中`)
        await closing.go()
        await page.waitForFunction((sel) => !document.querySelector(sel), LAYER); await d.settle()
        const at = await page.evaluate(() => document.activeElement?.dataset?.free ?? document.activeElement?.tagName)
        if (at !== kind) wrong.push(`${kind} ${key}:停在 ${at}`)
      }
      await showEach(page, d, 'reduce')
      const pressed = async (press) => { const closing = await holdClosing(page); await press(); await closing.go(); await page.waitForFunction((sel) => !document.querySelector(sel), LAYER); await d.settle(); return page.evaluate(() => document.activeElement?.closest('[data-free]')?.dataset.free ?? document.activeElement?.tagName) }
      for (const kind of ['並存的對話框', '並存的側板']) for (const key of ['Shift+Tab', 'Tab']) {
        await page.focus(`[data-free="${kind}"]`)
        const want = await pressed(() => page.keyboard.press(key))
        for (const how of ['連著按', '收完才按']) {
          await openEach(page, d, kind)
          const at = await pressed(async () => { const esc = page.keyboard.press('Escape'); if (how === '收完才按') await esc; await Promise.all([esc, page.keyboard.press(key)]) })
          if (at !== want) wrong.push(`減少動態 ${kind} ${how} ${key}:停在 ${at}(應為 ${want})`)
        }
      }
      return [!wrong.length, wrong.join(';') || '兩種都回打開它的那一顆;減少動態時從那一顆往前、往後走']
    } },
  { id: 'M-close-at-load', group: 'close-each', show: 'blank', what: '一進頁面就開著、不是 modal 的對話框、側板:按 Esc → 焦點回觸發鈕;那一列已經拿掉 → 下一列。兩種動態一樣(BL-1473)',
    run: async ({ page, d }) => {
      const wrong = []
      for (const motion of ['no-preference', 'reduce']) for (const [kind, scene] of [['對話框', 'close-at-load'], ['側板', 'close-at-load-side']]) for (const want of ['觸發鈕', '下一列']) {
        await page.emulateMedia({ reducedMotion: motion }); await page.evaluate(() => window.__show('blank')); await d.settle()
        await page.evaluate((name) => window.__show(name), scene); await d.settle()
        if (!(await page.evaluate((sel) => document.querySelector(sel)?.contains(document.activeElement), LAYER))) throw new InstrumentError(`${kind}:一進頁面沒有打開,或焦點不在裡面`)
        if (want === '下一列') { await page.evaluate(() => window.__dropRow()); await d.settle() }
        await closeEach(page, d, kind)
        const at = await page.evaluate(() => document.activeElement?.dataset?.free ?? document.activeElement?.tagName)
        if (at !== want) wrong.push(`${motion === 'reduce' ? '減少動態' : '一般動態'} ${kind}:停在 ${at}(應為 ${want})`)
      }
      return [!wrong.length, wrong.join(';') || '觸發鈕還在就回它,不在就到下一列']
    } },
  { id: 'M-close-asks-once', group: 'close-each', show: 'blank', what: '不是 modal 的對話框、側板、檢視器:產品在 onCloseAutoFocus 擋掉還焦點 → 關一次只問一次,兩種動態一樣(BL-1473)',
    run: async ({ page, d }) => {
      const wrong = []
      for (const motion of ['no-preference', 'reduce']) {
        await showEach(page, d, motion)
        for (const kind of ['不還焦點的並存對話框', '不還焦點的並存側板', '不還焦點的並存檢視器']) {
          await openEach(page, d, kind); await page.evaluate(() => { window.__declined = [] }); await closeEach(page, d, kind)
          const n = await page.evaluate(() => { const n = window.__declined.length; window.__declined = null; return n })
          if (n !== 1) wrong.push(`${motion === 'reduce' ? '減少動態' : '一般動態'} ${kind}:問了 ${n} 次`)
        }
      }
      return [!wrong.length, wrong.join(';') || '都只問一次']
    } },
  { id: 'M-close-still-hidden', group: 'close-each', show: 'blank', what: '減少動態時浮層收起後多留的那一格:讀屏讀不到、點不到、拿不到焦點;連續開關、關一個同時開另一個都不留兩份;產品把動畫全部關掉也照樣拿掉(BL-1473)',
    run: async ({ page, d }) => {
      const wrong = [], layers = () => page.evaluate((sel) => [...document.querySelectorAll(sel)].map((el) => `${el.getAttribute('role')}:${el.getAttribute('aria-label') ?? el.querySelector('h2')?.textContent ?? ''}`).join('、') || '沒有', LAYER)
      await showEach(page, d, 'reduce')
      for (const kind of ['對話框', '側板', '小面板', '選單', '下拉選單', '日期', '確認框', '自己接焦點的小面板']) { // 名片、不是 modal 的對話框不留那一格(motion.spec.md)
        await openEach(page, d, kind)
        const was = await page.evaluateHandle((sel) => [...document.querySelectorAll(sel)], LAYER), closing = await holdClosing(page) // 停在那一格才量得到
        await page.keyboard.press('Escape')
        await page.waitForFunction((all) => all.every((el) => el.dataset.state === 'closed' || !el.dataset.state), was)
        const got = await page.evaluate(async (all) => {
          await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))) // 原本停在裡面的焦點,瀏覽器畫下一格時才拿掉
          const kept = all.filter((el) => el.isConnected), out = []
          for (const el of kept) {
            const r = el.getBoundingClientRect(), inner = [el, ...el.querySelectorAll('*')]
            if (inner.some((n) => n.checkVisibility({ visibilityProperty: true }))) out.push('讀得到')
            if (document.elementsFromPoint(r.x + r.width / 2, r.y + r.height / 2).some((n) => n.closest('body > [data-overlay-host] > [data-state="closed"], [data-radix-popper-content-wrapper]'))) out.push('點得到') // 含遮罩
            for (const n of inner) { n.focus?.(); if (el.contains(document.activeElement)) { out.push('拿得到焦點'); break } }
          }
          return [kept.length, out.join('、')]
        }, was)
        await was.dispose()
        if (!got[0]) wrong.push(`${kind}:一關就拿掉,沒有多留那一格`)
        else if (got[1]) wrong.push(`${kind}:${got[1]}`)
        await closing.go()
        await page.waitForFunction((sel) => !document.querySelector(sel), LAYER); await page.mouse.click(...await spotOf(page, '#alive')); await d.settle()
      }
      const flip = async (what, steps, want) => {
        // 每一步要等畫面真的換了才走下一步:只讓出一個計時器,React 19 會把開、關、開併成一次畫,中間那一下關沒有發生
        await page.evaluate(async (steps) => { for (const kind of steps) { window.__openOne(kind); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))) } }, steps); await d.settle()
        const now = await layers(); if (now !== want) wrong.push(`${what}:剩 ${now}(應為 ${want})`)
      }
      await flip('連續開關、停在開', ['對話框', '', '對話框', '', '對話框'], 'dialog:備註')
      await flip('關這個同時開那個', ['側板', '確認框'], 'dialog:刪除這一列?')
      await flip('連續開關、停在關', ['', '確認框', '', '確認框', ''], '沒有')
      await openEach(page, d, '選單'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); await d.settle()
      if (await layers() !== 'dialog:備註') wrong.push(`從選單打開對話框:剩 ${await layers()}`)
      await page.keyboard.press('Escape'); await d.settle()
      const none = await page.addStyleTag({ content: '* { animation: none !important }' })
      for (const kind of ['對話框', '小面板', '選單']) { await openEach(page, d, kind); await closeEach(page, d, kind) }
      await none.evaluate((el) => el.remove())
      await showEach(page, d, 'no-preference'); await flip('不是 modal 的打開', ['並存的對話框'], 'dialog:備註')
      const closing = await holdClosing(page) // 重開一定落在收起途中
      const half = await page.evaluateHandle((sel) => document.querySelector(sel), LAYER)
      await page.evaluate(() => window.__openOne(''))
      await page.waitForFunction((el) => el.isConnected && el.dataset.state === 'closed', half, { timeout: 5_000 }).catch(() => { throw new InstrumentError('不是 modal 的對話框沒有停在收起途中') })
      await page.evaluate(() => window.__openOne('並存的對話框'))
      await page.waitForFunction((el) => el.dataset.state === 'open', half, { timeout: 5_000 }).catch(() => { throw new InstrumentError('收起途中重開的不是同一個節點') })
      await closing.go(); await d.settle(); await half.dispose()
      if (await layers() !== 'dialog:備註') wrong.push(`不是 modal 的收起到一半又打開:剩 ${await layers()}`)
      if (!(await page.evaluate((sel) => !!document.activeElement.closest(sel), LAYER))) wrong.push('不是 modal 的收起到一半又打開:焦點沒有回到裡面')
      return [!wrong.length, wrong.join(';') || '8 種都讀不到、點不到、拿不到焦點;連續開關只留該留的那一個;動畫全關也拿掉']
    } },
  { id: 'M-close-frees-beside', group: 'close-beside', show: 'blank', what: '並存浮層關掉後元件還掛著、沒有再重畫,背後那一頁(有沒有播報區都算)換掉 → 那一頁收得回來(BL-1450)',
    run: async ({ page, d }) => {
      const cdp = await page.context().newCDPSession(page)
      await page.evaluate(() => window.__show('close-beside')); await page.waitForFunction(() => !!document.querySelector('[data-beside]')); await d.settle()
      await page.evaluate(() => { window.__pages = [['沒有播報區', '<p>內容</p>'], ['有播報區', '<p>內容</p><div role="status" aria-live="polite"></div>']].map(([kind, html]) => { const el = document.createElement('section'); el.dataset.behind = kind; el.innerHTML = html; document.body.append(el); return [kind, new WeakRef(el)] }) }) // 頁面由產品自己換,不經這個元件
      await page.evaluate(() => window.__beside(true)); await page.waitForFunction(() => document.querySelectorAll('[data-behind][inert], [data-behind] > p[inert]').length === 2).catch(() => { throw new InstrumentError('背後兩頁沒有停用') })
      await page.evaluate(() => window.__beside(false)); await page.waitForFunction(() => !document.querySelector('[inert]')).catch(() => { throw new InstrumentError('關掉後背後還停用') }); await d.settle()
      await page.evaluate(() => { for (const el of document.querySelectorAll('[data-behind]')) el.remove() }); await d.settle()
      for (let i = 0; i < 4; i++) await cdp.send('HeapProfiler.collectGarbage')
      const kept = await page.evaluate(() => window.__pages.filter(([, ref]) => ref.deref()).map(([kind]) => kind).join('、'))
      return [!kept, kept ? `回收後還在:${kept}` : '兩頁都不在了']
    } },
  { id: 'Q-hide-width-quiet', group: 'width', show: 'hide-width', what: '表格藏著時改寬、再打開 → 頁面不多丟「ResizeObserver loop」錯誤(BL-1399)',
    run: async ({ page, d }) => {
      await page.evaluate(() => { window.__loops = 0; window.addEventListener('error', window.__countLoops = (e) => { if (/ResizeObserver loop/.test(e.message)) window.__loops++ }) })
      const seen = []
      // 不釘欄、沒有高度上限的那一張才量得到「收到後沒有先放開」:欄變窄、列變高,表格在同一輪裡跟著變高;釘了左欄就不會丟錯
      for (const id of ['hide-width', 'hide-width-uncapped']) {
        await page.evaluate((id) => { window.__loops = 0; window.__show(id) }, id); await d.settle()
        const tall = await widths(page, d, [700, 420, 900, 560, 380, 820], () => Math.round(document.querySelector('[data-data-table-outer]').getBoundingClientRect().height), { on: false }, { on: true })
        if (new Set(tall).size < 2) throw new InstrumentError(`改寬沒有讓表格變高:${tall}`)
        seen.push([await page.evaluate(() => window.__loops), tall])
      }
      await page.evaluate(() => window.removeEventListener('error', window.__countLoops))
      return [seen.every(([loops]) => loops === 0), ['預設上限', '沒有上限'].map((who, i) => `${who} ${seen[i][0]} 次;表格高 ${seen[i][1].join(' ')}`).join(' | ')]
    } },
  { id: 'Q-hide-dense-first', group: 'width', show: 'hide-dense', what: '表格藏著時(分頁籤切走)換密度或改寬,再打開 → 第一格的每一列就在停下後的位置(換行、釘欄、不虛擬的短表、單行;最上面與最底)(BL-1450)',
    run: async ({ page, d }) => {
      const look = () => { const box = document.querySelector('[data-datatable-hscroll]'), from = box.querySelector('[role=columnheader]').getBoundingClientRect().bottom, to = box.getBoundingClientRect().bottom; return [...box.querySelectorAll('[data-datatable-panel="center"] [data-row-index]')].map((el) => [el.dataset.rowIndex, el.getBoundingClientRect()]).filter(([, b]) => b.bottom > from + 1 && b.top < to - 1).map(([no, b]) => [no, b.top]) }
      const out = [], DENSE = [['換寬鬆', { lg: 'md' }, { lg: 'lg' }], ['換一般', { lg: 'lg' }, { lg: 'md' }]], ALL = [...DENSE, ['變寬', { w: 460 }, { w: 900 }], ['變窄', { w: 900 }, { w: 460 }]]
      for (const [name, show, parts, acts] of [['換行', 'hide-dense', [0, 1], ALL], ['釘欄', 'hide-dense-pins', [0, 1], ALL], ['12 列釘欄', 'hide-dense-few', [0, 1], DENSE], ['單行', 'hide-dense-flat', [0, 1], DENSE]]) for (const part of parts) for (const [act, from, to] of acts) {
        await page.evaluate((id) => window.__show(id), 'blank'); await d.settle(); await page.evaluate((id) => window.__show(id), show); await d.settle()
        await page.evaluate((x) => window.__width(x), from); await d.settle()
        for (let k = 0; part && k < 3; k++) { await page.evaluate(() => { document.querySelector('[data-datatable-hscroll]').scrollTop = 1e6 }); await d.settle() }
        await page.evaluate(() => window.__width({ on: false })); await d.settle(); await page.evaluate((x) => window.__width(x), to); await d.settle()
        // 真正畫出來的第一格:在那一格的 rAF 裡送訊息,畫完才輪到它讀。停下後再讀一次:要在停住的判定(150ms)之後兩側的列補滿、也畫出來之後。
        // 等計時器都到了、畫面停住才讀,不固定睡:機器頓一下,睡醒時補的列剛掛上、還照估的高排,那是沒畫過的半成品(打開後 135–180ms 頓 0.3 秒必中)
        const first = await firstPaint(page, look)
        await untilSettled(page, `${name}${act}再打開`); const end = await page.evaluate(look)
        const was = new Map(first)
        if (end.length < 3) throw new InstrumentError(`${name}${act}:看得到的列只有 ${end.length} 列`)
        out.push([`${name}${part ? '最底' : ''}${act}`, Math.max(...end.map(([no, y]) => (was.has(no) ? Math.round(Math.abs(was.get(no) - y)) : 999)))])
      }
      return [out.every(([, off]) => off <= 1), out.map(([name, off]) => `${name} ${off === 999 ? '少了列' : off}`).join('、')]
    } },
  { id: 'Q-all-pinned', group: 'width', show: 'all-pinned', what: '每一欄都釘住(中間一欄都沒有)的長表,最上面與最底 → 列一條接一條,左、中、右同一列一樣高',
    run: async ({ page, d }) => {
      const seen = []
      for (const part of [0, 1]) {
        await page.evaluate((part) => { const box = document.querySelector('[data-datatable-hscroll]'); box.scrollTop = box.scrollHeight * part }, part); await d.settle()
        seen.push(await page.evaluate(() => {
          const lanes = ['left', 'center', 'right'].map((side) => [...document.querySelectorAll(`[data-datatable-panel="${side}"] > [data-row-index]`)].map((r) => r.getBoundingClientRect()))
          return { rows: lanes.map((l) => l.length), tall: Math.round(lanes[0][0]?.height), gap: Math.max(...lanes.flatMap((l) => l.slice(1).map((r, i) => Math.abs(r.top - l[i].bottom)))), off: Math.max(...lanes[0].flatMap((r, i) => lanes.map((l) => Math.abs(l[i]?.height - r.height)))) }
        }))
      }
      if (seen.some(({ rows, tall }) => rows.some((n) => n !== rows[0] || n < 10) || !(tall > 20))) throw new InstrumentError(`三區的列沒有都畫出來:${JSON.stringify(seen)}`)
      return [seen.every(({ gap, off }) => gap < 0.5 && off < 0.5), JSON.stringify(seen)]
    } },
  { id: 'Q-hide-swap-first', group: 'width', show: 'hide-swap-free', what: '左右都釘的換行表藏著時換成長的、短的內容,再打開 → 第一格三區每一列就一樣高,就是停下後的高(不限高、限高、虛擬捲動;資料一開始就有、晚到)',
    run: async ({ page, d }) => {
      const look = () => { const out = {}; for (const el of document.querySelectorAll('[data-datatable-hscroll] [data-datatable-panel] [data-row-index]')) (out[el.dataset.rowIndex] ??= []).push(Math.round(el.getBoundingClientRect().height)); return Object.values(out).slice(0, 6).map((hs) => hs.join('/')) }
      const out = []
      for (const [name, show] of [['不限高', 'hide-swap-free'], ['限高', 'hide-swap-cap'], ['虛擬', 'hide-swap-virtual']]) for (const late of [false, true]) for (const long of [true, false]) {
        await page.evaluate(() => window.__show('blank')); await d.settle(); await page.evaluate((id) => window.__show(id), late ? `${show}-late` : show); await d.settle()
        if (late) { await page.evaluate(() => window.__arrive()); await d.settle() }
        await page.evaluate((x) => window.__long(x), !long); await d.settle(); const was = await page.evaluate(look)
        await page.evaluate(() => window.__width({ on: false })); await d.settle(); await page.evaluate((x) => window.__long(x), long); await d.settle()
        const first = await firstPaint(page, look)
        await untilSettled(page, `${name}換${long ? '長' : '短'}再打開`); const end = await page.evaluate(look) // 同 Q-hide-dense-first:停住才讀,不固定睡
        if (end.length < 6 || end.join() === was.join()) throw new InstrumentError(`${name}換${long ? '長' : '短'}:列高沒有變(${end.join(' ')})`)
        out.push([`${name}${late ? '晚到' : ''}換${long ? '長' : '短'}`, first.join() === end.join() && end.every((hs) => new Set(hs.split('/')).size === 1), `${first.join(' ')} → ${end.join(' ')}`])
      }
      return [out.every(([, ok]) => ok), out.map(([name, ok, seen]) => (ok ? name : `${name} ${seen}`)).join('、')]
    } },
  { id: 'Q-under-follows', group: 'under', show: 'under-fill', what: '長表改高度上限、換尺寸、填滿的外框變高變矮(掛著的列沒換)→ 墊在最下面的那塊骨架一直到捲動盒的底,不用捲一下才跟上',
    run: async ({ page, d }) => {
      const read = () => page.evaluate(() => { const box = document.querySelector('[data-datatable-hscroll]'), el = box.querySelector('[data-row-shell-band="under"]'); return el ? Math.round((parseFloat(el.style.top) + parseFloat(el.style.height) - box.clientHeight) * 10) / 10 : null })
      const seen = [['一載入', await read()]]
      for (const next of [{ max: 304 }, { max: 296 }, { max: 296, size: 'lg' }, { max: '100%' }, { max: '100%', h: 393 }, { max: '100%', h: 408 }]) { await page.evaluate((x) => window.__cap(x), next); await d.settle(); seen.push([JSON.stringify(next), await read()]) }
      if (seen.some(([, off]) => off === null)) throw new InstrumentError('這張表沒有墊底的那塊骨架')
      return [seen.every(([, off]) => Math.abs(off) <= 0.5), seen.map(([what, off]) => `${what} ${off}`).join('、')]
    } },
  { id: 'Q-jump-quiet', group: 'jump', show: 'jump-wrap', what: '有換行欄的長表一次跳到底(按 End、拖捲軸、程式捲)→ 頁面收到 0 次「ResizeObserver loop」錯誤,直捲軸跟得上新的總高',
    run: async ({ page, d }) => {
      await page.evaluate(() => { window.__loops = 0; window.addEventListener('error', window.__countLoops = (e) => { if (/ResizeObserver loop/.test(e.message)) window.__loops++ }) })
      const jumps = { 程式捲: () => page.evaluate(() => { document.querySelector('[data-datatable-hscroll]').scrollTop = 1e6 }), 拖捲軸: () => page.evaluate(() => { document.querySelector('[data-datatable-vscroll-proxy]').scrollTop = 1e6 }), 'End 鍵': async () => { await page.locator('[data-datatable-scroll-stop]').focus(); await page.keyboard.press('End') } }
      const seen = []
      for (const [name, jump] of Object.entries(jumps)) {
        await page.evaluate(() => window.__show('blank')); await d.settle(); await page.evaluate(() => { window.__loops = 0; window.__tall = undefined; window.__show('jump-wrap') }); await d.settle() // 每種都從沒量過的新表開始
        const before = await page.evaluate(() => document.querySelector('[data-datatable-hscroll]').scrollHeight)
        await jump(); await d.settle()
        // 停手之後列才一批批換成完整內容,總高跟著改好幾次:連續 300 毫秒沒再變才量
        await page.waitForFunction(() => { const now = document.querySelector('[data-datatable-hscroll]').scrollHeight, w = window.__tall ?? {}; if (w.now !== now) window.__tall = { now, at: performance.now() }; return w.now === now && performance.now() - w.at > 300 }, null, { timeout: 5000 })
        const got = await page.evaluate(() => { const box = document.querySelector('[data-datatable-hscroll]'), bar = document.querySelector('[data-datatable-vscroll-proxy]'); return [window.__loops, box.scrollHeight, box.scrollHeight - box.clientHeight - (bar.scrollHeight - bar.clientHeight), box.scrollTop] })
        if (got[1] === before || got[3] < 1000) throw new InstrumentError(`${name}:沒有捲到沒量過的列(總高 ${before} → ${got[1]},位置 ${got[3]})`)
        seen.push([name, ...got])
      }
      await page.evaluate(() => window.removeEventListener('error', window.__countLoops))
      return [seen.every(([, loops, , off]) => loops === 0 && Math.abs(off) <= 1), seen.map(([name, loops, , off]) => `${name} ${loops} 次、捲軸差 ${off}`).join(';')]
    } },
  { id: 'Q-home-top', group: 'jump', show: 'up-actions', motion: 'no-preference', what: '有換行欄的長表捲到中間、最底,焦點在列上的按鈕,按 Home、Ctrl+Home、⌘↑ → 停在最上面;焦點在格子裡的輸入框時,Home 只把游標移到字的最前面,表不動',
    run: async ({ page, d }) => {
      const seen = []
      for (const [from, part] of [['中間', 0.5], ['最底', 1]]) for (const key of ['Home', 'Control+Home', 'Meta+ArrowUp', '輸入框']) {
        const { was, now, caret } = await pressFar(page, d, from, part, key === '輸入框' ? 'Home' : key, key === '輸入框' ? 'input' : 'button')
        seen.push([`${from}按 ${key} ${was} → ${now}`, key === '輸入框' ? now === was && caret === 0 : now === 0])
      }
      return [seen.every(([, ok]) => ok), seen.map(([text]) => text).join('、')]
    } },
  { id: 'Q-end-bottom', group: 'jump', show: 'up-actions', motion: 'no-preference', what: '有換行欄的長表從中間、最上面按 End、Ctrl+End、⌘↓(焦點在列上的按鈕、捲動區)→ 一次就停在最底;按完馬上往上滾 → 不被拉回去;捲到底才載入下一批的表 → 按一次只多載一批;焦點在格子裡的輸入框時,End 只把游標移到字的最後面,表不動',
    run: async ({ page, d }) => {
      const seen = []
      for (const [from, part, key, on] of [['中間', 0.5, 'End', 'button'], ['最上面', 0, 'End', 'button'], ['中間', 0.5, 'Control+End', 'button'], ['中間', 0.5, 'Meta+ArrowDown', 'button'], ['中間', 0.5, 'End', 'stop']]) {
        const { was, now, left } = await pressFar(page, d, from, part, key, on)
        seen.push([`${from}${on === 'stop' ? '、捲動區' : ''}按 ${key} ${was} → ${now} 離底 ${left}`, left <= 1])
      }
      const typed = await pressFar(page, d, '中間', 0.5, 'End', 'input')
      seen.push([`輸入框 ${typed.was} → ${typed.now}`, typed.now === typed.was && typed.caret === 3])
      const rolled = await pressFar(page, d, '中間', 0.5, 'End', 'button', { roll: -600 })
      seen.push([`按完往上滾 600 離底 ${rolled.left}`, rolled.left >= 500])
      const more = await pressFar(page, d, '中間', 0.5, 'End', 'button', { show: 'up-more' }), loads = await page.evaluate(() => window.__loads)
      seen.push([`載入更多 ${loads} 批 離底 ${more.left}`, loads === 1 && more.left > 1000])
      return [seen.every(([, ok]) => ok), seen.map(([text]) => text).join('、')]
    } },
  { id: 'Q-edge-after-page', group: 'edge', show: 'jump-lines', motion: 'no-preference', what: '每列標準高的長表,焦點在列上的按鈕:按 End、Home → 直接到,途中不滑;按一次 PageDown(PageUp)、頁面忙著換列時馬上按 End(Home)→ 每一次都到最底(最上面),不會沒反應',
    run: async ({ page, d }) => {
      const BOX = '[data-datatable-hscroll]', seen = []
      for (const [page1, key, part, far] of [['PageDown', 'End', 0, (b) => b.scrollHeight - b.clientHeight], ['PageUp', 'Home', 1, () => 0]]) {
        const end = await page.evaluate(`(${far})(document.querySelector('${BOX}'))`)
        /** 從 part 出發、焦點放在看得到的那一列的按鈕上 */
        const ready = async () => {
          await page.evaluate(([sel, part]) => { const box = document.querySelector(sel); box.scrollTop = (box.scrollHeight - box.clientHeight) * part }, [BOX, part]); await d.settle()
          if (!await page.evaluate((sel) => { const box = document.querySelector(sel), b = box.getBoundingClientRect(), at = [...box.querySelectorAll('[data-row-index] button')].find((el) => { const r = el.getBoundingClientRect(); return r.top > b.top + 60 && r.bottom < b.bottom }); at?.focus({ preventScroll: true }); return document.activeElement === at }, BOX)) throw new InstrumentError('看得到的列裡沒有按鈕可以聚焦')
        }
        await ready()
        const { to, between } = await traceMove(page, BOX, 'scrollTop', () => page.keyboard.press(key))
        seen.push([`按 ${key} → ${to}、途中 ${between} 個位置`, Math.abs(to - end) <= 1 && between === 0])
        // 每收到一次捲動就忙一段 = 大表換列時的主執行緒。瀏覽器丟鍵只在翻頁動畫剛跑完的那一小段,前後掃過去
        await page.evaluate((sel) => { window.__busy = () => { const t = performance.now(); while (performance.now() - t < 80); }; document.querySelector(sel).addEventListener('scroll', window.__busy) }, BOX)
        const lost = []
        for (let gap = 100; gap <= 260; gap += 20) {
          await ready()
          await page.keyboard.press(page1); await page.waitForTimeout(gap) // 固定等待:量的就是「隔多久按下一個鍵」
          await page.keyboard.press(key); await d.settle()
          const at = await page.evaluate((sel) => Math.round(document.querySelector(sel).scrollTop), BOX)
          if (Math.abs(at - end) > 1) lost.push(`${gap}ms 停在 ${at}`)
        }
        await page.evaluate((sel) => document.querySelector(sel).removeEventListener('scroll', window.__busy), BOX)
        seen.push([`${page1} 之後 100–260ms 按 ${key},9 次沒到 ${lost.length} 次${lost.length ? `(${lost.join('、')})` : ''}`, !lost.length])
      }
      return [seen.every(([, ok]) => ok), seen.map(([text]) => text).join(';')]
    } },
  { id: 'Q-edge-mid-page', group: 'edge', show: 'jump-lines', motion: 'no-preference', what: '焦點在列裡按一次 PageDown(PageUp),瀏覽器的翻頁動畫跑到一半就按 Home(End)→ 每次都停在最上面(最底),不被還沒走完的距離推走;每列標準高、有換行欄的長表都一樣。程式叫 focusCell 也一樣,那一格看得到。停掉動畫靠的是瀏覽器現在的行為(overflow 換成 clip 再換回來);瀏覽器哪天改了,這裡先紅,表格退成只守住位置。守著的那 0.3 秒裡使用者又動了(試算表按方向鍵、列裡按 Tab 或 Shift+Tab、不虛擬的短表轉滾輪)→ 馬上放手,不被拉回去。表停著時叫 focusCell 就不守:那一格看得到之後產品自己再寫捲動位置,留在產品寫的地方',
    run: async ({ page, d }) => {
      const BOX = '[data-datatable-hscroll]', PAGE_GAPS = [20, 60, 100, 140], out = []
      let flying = 0, tries = 0; const kept = []
      for (const show of ['jump-lines', 'up-actions']) for (const [page1, key] of [['PageDown', 'Home'], ['PageUp', 'End'], ...(show === 'jump-lines' ? [['PageDown', 'focusCell'], ['PageUp', 'focusCell']] : [])]) {
        await keepAt(page, d, show, 0.5); const bad = []
        for (const gap of PAGE_GAPS) {
          // 上一次按完還守著位置(0.3 秒)時,這裡搬的會被寫回去 → 從最上面(最底)開始按,翻頁還沒動就按 Home(End)= 已經到頂(底),照規格讓給頁面,不停動畫。搬到留得住才開始
          let apart = 999
          for (let k = 0; k < 60 && apart > 50; k++) {
            await page.evaluate((sel) => { const box = document.querySelector(sel); box.scrollTop = (box.scrollHeight - box.clientHeight) / 2 }, BOX); await d.settle()
            apart = await page.evaluate((sel) => { const box = document.querySelector(sel); return Math.abs(box.scrollTop - (box.scrollHeight - box.clientHeight) / 2) }, BOX)
          }
          if (apart > 50) throw new InstrumentError(`${show}:搬不到中間,差 ${Math.round(apart)}px`)
          const ready = await page.evaluate((sel) => {
            const box = document.querySelector(sel), b = box.getBoundingClientRect(), from = box.scrollTop
            const at = [...box.querySelectorAll('[data-row-index] button')].find((el) => { const r = el.getBoundingClientRect(); return r.height && r.top > b.top + 60 && r.bottom < b.bottom }); at?.focus({ preventScroll: true })
            window.__mid = { moved: null, swaps: 0 }; window.__midNote = () => { window.__mid.moved = Math.abs(box.scrollTop - from) / box.clientHeight }
            window.__midWatch?.disconnect(); window.__midWatch = new MutationObserver((list) => { window.__mid.swaps += list.filter((m) => /overflow/.test(m.oldValue ?? '')).length }); window.__midWatch.observe(box, { attributeFilter: ['style'], attributeOldValue: true })
            addEventListener('keydown', () => addEventListener('keydown', window.__midNote, { once: true, capture: true }), { once: true })
            return !!at && document.activeElement === at
          }, BOX)
          if (!ready) throw new InstrumentError(`${show}:看得到的列裡沒有東西可以聚焦`)
          await page.keyboard.press(page1); await page.waitForTimeout(gap) // 固定等待:量的就是「隔多久按下一個鍵」
          if (key === 'focusCell') await page.evaluate(() => { window.__midNote(); window.__jumpApi.current.focusCell('r200', 'c1') }); else await page.keyboard.press(key)
          await d.settle()
          const got = await page.evaluate(([sel, key]) => {
            const box = document.querySelector(sel), b = box.getBoundingClientRect(), cell = box.querySelector('[data-cell-id="r200:c1"]')?.getBoundingClientRect(), head = box.querySelector('[role=columnheader]').getBoundingClientRect().bottom
            return { ...window.__mid, off: Math.round(key === 'Home' ? box.scrollTop : key === 'End' ? box.scrollHeight - box.clientHeight - box.scrollTop : cell ? Math.max(0, head - cell.top, cell.bottom - b.top - box.clientHeight) : 999) }
          }, [BOX, key])
          tries++; if (got.moved < 0.8) flying++; if (!got.swaps) kept.push(`${show === 'up-actions' ? '換行' : '標準高'} ${page1} → ${key} 隔 ${gap}ms`)
          if (got.off > 1) bad.push(`${gap}ms 差 ${got.off}px`)
        }
        out.push([`${show === 'up-actions' ? '換行' : '標準高'} ${page1} → ${key} 沒到 ${bad.length}/${PAGE_GAPS.length} 次${bad.length ? `(${bad.join('、')})` : ''}`, !bad.length])
      }
      if (!flying) throw new InstrumentError('沒有一次趕上翻頁動畫還在跑的那一段')
      out.push([`先停掉動畫 ${tries - kept.length}/${tries} 次(要全部)${kept.length ? `,沒有停掉的:${kept.join('、')}` : ''}`, !kept.length])
      // 守著位置的那 0.3 秒裡使用者又動了 → 馬上放手,停在他動了之後的地方:游標那一格、拿到焦點的控件都看得到,滾出去就留在外面
      let soon = 0
      for (const [name, show, first, then] of [['試算表 End → ↓', 'up-sheet', 'End', 'ArrowDown'], ['列裡 End → Tab', 'up-actions', 'End', 'Tab'], ['列裡 Home → Shift+Tab', 'jump-lines', 'Home', 'Shift+Tab'], ['短表 PageDown 途中 focusCell → 滾輪', 'jump-short', 'focusCell', 'wheel']]) {
        const bad = []
        for (const gap of [40, 120]) {
          await keepAt(page, d, show, 0.5)
          const at = await page.evaluate(([sel, show]) => {
            const box = document.querySelector(sel), b = box.getBoundingClientRect()
            const on = show === 'up-sheet' ? box.closest('[data-data-table-outer]') : [...box.querySelectorAll('[data-row-index] button')].find((el) => { const r = el.getBoundingClientRect(); return r.height && r.top > b.top + 60 && r.bottom < b.bottom })
            on?.focus({ preventScroll: true }); for (const type of ['keydown', 'wheel']) addEventListener(type, () => window.__moves?.push(performance.now()), { capture: true, passive: true })
            return [b.left + 40, b.top + 150]
          }, [BOX, show])
          await d.settle(); await page.mouse.move(...at)
          if (first === 'focusCell') { await page.keyboard.press('PageDown'); await page.waitForTimeout(40) } // 固定等待:要落在翻頁動畫途中,停著叫的不守
          await page.evaluate(() => { window.__moves = [] })
          if (first === 'focusCell') await page.evaluate(() => { window.__moves.push(performance.now()); window.__jumpApi.current.focusCell('r25', 'c1') }); else await page.keyboard.press(first)
          await page.waitForTimeout(gap) // 固定等待:要落在還守著位置的那一段裡
          const from = await page.evaluate((sel) => document.querySelector(sel).scrollTop, BOX)
          if (then === 'wheel') await page.mouse.wheel(0, -400); else await page.keyboard.press(then)
          await d.settle()
          const got = await page.evaluate((sel) => {
            const box = document.querySelector(sel), b = box.getBoundingClientRect(), on = document.activeElement, r = box.contains(on) && on !== box ? on.getBoundingClientRect() : null, t = window.__moves
            return { apart: t[t.length - 1] - t[0], at: Math.round(box.scrollTop), left: box.scrollHeight - box.clientHeight - box.scrollTop, seen: !!r && r.bottom > b.top + 32 && r.top < b.top + box.clientHeight }
          }, BOX)
          if (got.apart > 0 && got.apart < 250) soon++
          if (then === 'wheel' ? from - got.at < 200 : then === 'ArrowDown' ? got.left < 1000 : !got.seen) bad.push(`${gap}ms 停在 ${got.at}`)
        }
        out.push([`${name} ${bad.length ? `被拉回去 ${bad.length}/2 次(${bad.join('、')})` : '放手'}`, !bad.length])
      }
      if (soon < 4) throw new InstrumentError(`只有 ${soon}/8 次趕上還守著位置的那 0.3 秒`)
      // 表停著時叫 focusCell:沒有動畫要收,不守。等那一格看得到、再過三張畫面才寫,跟機器快慢無關;守著的話 0.3 秒內一定被寫回去
      let inTime = 0
      for (const [name, show, row] of [['長表', 'jump-lines', 'r300'], ['短表', 'jump-short', 'r25']]) {
        await keepAt(page, d, show, 0.5); await page.waitForTimeout(400) // 固定等待:停超過 0.3 秒才算沒在動
        const got = await page.evaluate(async ([sel, row]) => {
          const box = document.querySelector(sel), frame = () => new Promise((q) => requestAnimationFrame(q)), from = box.scrollTop
          const seen = () => { const c = box.querySelector(`[data-cell-id="${row}:c1"]`)?.getBoundingClientRect(), b = box.getBoundingClientRect(); return !!c && c.top > b.top && c.bottom <= b.top + box.clientHeight + 1 }
          window.__jumpApi.current.focusCell(row, 'c1')
          for (let i = 0; i < 120 && !seen(); i++) await frame()
          const at = performance.now(), shown = seen(), moved = Math.abs(box.scrollTop - from); for (let i = 0; i < 3; i++) await frame()
          box.scrollTop = 120; const after = performance.now() - at
          await new Promise((q) => setTimeout(q, 600)); return { shown, moved, after, at: Math.round(box.scrollTop) } // 固定等待:比守的 0.3 秒長
        }, [BOX, row])
        if (!got.shown || got.moved < 50) throw new InstrumentError(`${name}:停著叫 focusCell,那一格沒有捲進來`)
        if (got.after < 250) inTime++
        out.push([`${name}停著叫 focusCell、產品接著捲到 120:停在 ${got.at}`, Math.abs(got.at - 120) <= 1])
      }
      if (!inTime) throw new InstrumentError('產品那一下都晚了 0.25 秒以上,量不出有沒有守')
      // 空盒子:只有瀏覽器的行為,跟表格無關。寫三格就不再守;`stop` = 先換一次 overflow
      const left = { stop: [], only: [] }
      for (const gap of [10, 30, 50, 70]) for (const how of ['only', 'stop']) {
        await page.evaluate(() => {
          document.getElementById('bare-box')?.remove(); const box = document.createElement('div'); box.id = 'bare-box'; box.style.cssText = 'position:fixed;inset:0 auto auto 0;width:300px;height:400px;overflow:auto;background:#fff'
          box.innerHTML = '<a href="#x" style="display:block;margin-top:10000px">列</a><div style="height:10000px"></div>'; document.body.append(box); box.scrollTop = 9900; box.firstChild.focus({ preventScroll: true })
        })
        await page.waitForTimeout(100); await page.keyboard.press('PageDown'); await page.waitForTimeout(gap) // 固定等待:要落在動畫途中
        left[how].push(await page.evaluate(async (how) => {
          const box = document.getElementById('bare-box'); if (how === 'stop') { box.style.overflow = 'clip'; void box.offsetHeight; box.style.overflow = 'auto' }
          for (let i = 0; i < 4; i++) { box.scrollTop = 5000; await new Promise((q) => requestAnimationFrame(q)) }
          await new Promise((q) => setTimeout(q, 400)); return Math.round(Math.abs(box.scrollTop - 5000)) // 固定等待:動畫最長約 0.2 秒
        }, how))
      }
      await page.evaluate(() => document.getElementById('bare-box').remove())
      if (!left.only.some((px) => px > 1)) throw new InstrumentError('空盒子不先停動畫也沒有被推走,量不出停掉有沒有用')
      out.push([`空盒子先停再寫,被推走 ${left.stop.join('、')}px(不先停 ${left.only.join('、')}px)`, left.stop.every((px) => px <= 1)])
      return [out.every(([, ok]) => ok), out.map(([text]) => text).join(';')]
    } },
  { id: 'Q-bar-bottom', group: 'jump', show: 'up-actions', motion: 'no-preference', what: '有換行欄的長表拖直捲軸:拖到軌道最底一次就看得到最後一列、拇指不往回縮、放開後停在最底,放開後馬上往上滾不被拉回去;停一下再一口氣拖到底馬上放開也一樣;拖回最頂 = 第一列;按一下軌道剛好捲一頁',
    run: async ({ page, d, mutated }) => {
      await installPendingTimerLedger(page, { currentDocument: true })
      const seen = [], read = () => page.evaluate(() => { const box = document.querySelector('[data-datatable-hscroll]'), bar = document.querySelector('[data-datatable-vscroll-proxy]'); return { at: box.scrollTop, left: Math.round(box.scrollHeight - box.clientHeight - box.scrollTop), off: Math.round(bar.scrollTop - box.scrollTop) } })
      // 真的拇指:指標在軌道的幾成,捲軸就在當下總高的幾成。`quick` = 最後一步不等捲動事件就放開
      const drag = (stops, quick = false, keep = false) => page.evaluate(async ([stops, quick, keep]) => {
        const bar = document.querySelector('[data-datatable-vscroll-proxy]'), room = () => bar.scrollHeight - bar.clientHeight, press = (type, buttons) => bar.dispatchEvent(new PointerEvent(type, { bubbles: true, buttons }))
        let back = 0
        press('pointerdown', 1)
        for (const [i, part] of stops.entries()) {
          bar.scrollTop = room() * part
          if (quick && i === stops.length - 1) break
          await new Promise((done) => requestAnimationFrame(() => setTimeout(done, quick ? 200 : 0))); back = Math.max(back, part - bar.scrollTop / room()) // 固定等待:快拖那一種模擬手停 0.2 秒再往下拖,等的是使用者的停頓,不是等畫面
        }
        if (keep) window.__keep = true
        press('pointerup', 0)
        if (keep === 'bar') window.__keep = false // 直捲軸收尾的計時器在放開那一下就排好了;別的(虛擬化器「捲完了」補回上方的列)照跑
        return Math.round(back * 1000) / 10
      }, [stops, quick, keep])
      const fresh = async () => { await page.evaluate(() => window.__show('blank')); await d.settle(); await page.evaluate(() => window.__show('up-actions')); await d.settle() }, down = Array.from({ length: 20 }, (_, i) => (i + 1) / 20)
      await fresh(); const back = await drag(down); await untilSettled(page, '拖到底'); const low = await read()
      seen.push([`拖到底 離底 ${low.left}、拇指往回 ${back}%、放開後捲軸差 ${low.off}`, low.left <= 1 && back < 0.5 && Math.abs(low.off) <= 1])
      await drag(down.map((part) => 1 - part)); await untilSettled(page, '拖回頂'); const top = await read()
      seen.push([`拖回頂 ${top.at}`, top.at === 0])
      await fresh(); await drag([0.2, 0.6, 1], true); await untilSettled(page, '一口氣拖到底'); const fast = await read()
      seen.push([`一口氣拖到底 離底 ${fast.left}`, fast.left <= 1])
      // 主執行緒忙:放開後的計時器比「內容長高了」的通知先到。先留住那個計時器,停住後讓最後一列長高,同一刻就叫它。
      // `rounds` > 1 = 內容一直在長:每長高一次就叫下一個計時器,看它幾輪後不再等(抓著不放的話永遠有下一個)
      /** 放開後的那個計時器先留住,`__kept` 裡的由這一步自己叫;`__unkeep()` 還原。捲動事件裡排的不留:那是虛擬化器等「捲完了」的,放開那一下表身又往下動時會在同一刻排上 */
      const keepTimers = () => page.evaluate(() => { const real = window.setTimeout; window.__kept = []; window.setTimeout = (fn, ms, ...rest) => (ms === 150 && window.__keep && window.event?.type !== 'scroll' ? window.__kept.push(() => fn(...rest)) : real(fn, ms, ...rest)); window.__unkeep = () => { window.__keep = false; window.setTimeout = real } })
      /** 過了「離上次帶動 150ms」再照順序全部叫一次(直捲軸收尾那一個是第一個,後面還有別的 150ms 計時器,只叫一個會叫錯);回傳留了幾個 */
      const letTimerGo = (hold = 400) => page.evaluate(async (hold) => { await new Promise((done) => setTimeout(done, hold)); const kept = window.__kept; window.__unkeep(); for (const fn of kept) fn(); return kept.length }, hold) // 固定等待:這時叫才算數,也讓該到的捲動事件先到
      /** 拖到底後,等畫面裡的列真的畫出來(主執行緒忙時會晚到);等不到 = 沒有東西可以量,不是產品判定。計時器先留住了,等多久都不會先收尾。`over` = 還要有一列整個在盒頂上方 */
      const rowsDrawn = (what, over = false) => page.waitForFunction((over) => {
        const box = document.querySelector('[data-datatable-hscroll]'), b = box?.getBoundingClientRect(), rows = box ? [...box.querySelectorAll('[data-row-index]')].map((row) => row.getBoundingClientRect()) : []
        return rows.some((row) => row.top >= b.top + 60 && row.top < b.bottom) && rows.some((row) => row.bottom >= b.top + box.clientHeight - 1) && (!over || rows.some((row) => row.bottom < b.top))
      }, over, { timeout: WAIT_CAP_MS }).catch((error) => { throw new InstrumentError(`${what}:拖到底之後畫面裡的列一直沒有畫出來(${error?.name ?? error})`) })
      const early = async (rounds, by = 0, sink = false) => {
        await fresh(); await keepTimers()
        await drag(down, false, true); await rowsDrawn('放開後長高')
        return page.evaluate(async ([rounds, by, sink]) => {
          await new Promise((done) => setTimeout(done, 400)) // 固定等待:過了「離上次帶動 150ms」,那個計時器這時叫才算數
          const box = document.querySelector('[data-datatable-hscroll]'), row = [...box.querySelectorAll('[data-row-index]')].reduce((a, b) => (+b.dataset.rowIndex >= +a.dataset.rowIndex ? b : a)), more = document.createElement('div'), was = box.scrollHeight
          ;(row.querySelector('[role="gridcell"]') ?? row).append(more)
          if (by) box.scrollTop += by
          let shrank = 0
          if (sink) { // 先撐高、等表格跟上,再拿掉一截(寫回的 min-height 也清掉,量到的才會變矮),等總高真的變矮
            const paint = async (until) => { for (let n = 0; n < 60 && !until(); n++) { await new Promise(requestAnimationFrame); await new Promise((done) => setTimeout(done, 0)) } }
            more.style.height = '300px'; let frames = 0; await paint(() => frames++ > 20); const tall = box.scrollHeight
            more.style.height = '200px'; for (const el of document.querySelectorAll(`[data-row-index="${row.dataset.rowIndex}"]`)) el.style.minHeight = ''
            await paint(() => box.scrollHeight < tall); shrank = tall - box.scrollHeight; frames = 0; await paint(() => frames++ > 1)
          }
          let round = 0
          for (; round < rounds && window.__kept.length; round++) { if (!by) more.style.height = `${(sink ? 600 : 300) * (round + 1)}px`; const now = window.__kept.splice(0); if (round === rounds - 1) window.__unkeep(); for (const fn of now) fn() }
          const waiting = window.__kept.length; window.__unkeep()
          return { round, waiting, shrank, grew: box.scrollHeight - was }
        }, [rounds, by, sink])
      }
      const once = await early(1); await untilSettled(page, '計時器先到'); const late = await read()
      seen.push([`放開後計時器比長高的通知先到 離底 ${late.left}`, once.round === 1 && once.grew >= 100 && late.left <= 1])
      // 同一件事,但換一次列就超過 150ms:剛換完就放開,也要等最底那幾列量完,不能當成早就停了(`isTrusted` 假的 = 表格自己補發、當場換列的那一筆)
      await page.evaluate(() => { const slow = (e) => { if (e.isTrusted || !e.target.matches?.('[data-datatable-hscroll]')) return; const end = performance.now() + 200; while (performance.now() < end); }; window.addEventListener('scroll', slow, true); window.__unslow = () => window.removeEventListener('scroll', slow, true) })
      const slow = await early(1); await page.evaluate(() => window.__unslow()); await untilSettled(page, '換列很久時放開'); const busy = await read()
      seen.push([`換一次列超過 150ms、剛換完就放開 ${slow.round ? '' : '沒有等就收尾、'}離底 ${busy.left}`, slow.round === 1 && slow.grew >= 100 && busy.left <= 1])
      // 再一次,換成放開後還在等的那 150ms 裡最後一列長高、表格自己貼回最底:貼好的同一刻計時器剛好到,之後又長高
      // 時鐘定住、每補發一次往前撥 200ms(= 換一次列花的時間):等貼好那幾格真的花多久都不算,不靠機器快慢
      await fresh(); await keepTimers(); await page.evaluate(async (stops) => {
        const bar = document.querySelector('[data-datatable-vscroll-proxy]'); bar.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, buttons: 1 }))
        for (const part of stops) { bar.scrollTop = (bar.scrollHeight - bar.clientHeight) * part; await new Promise((done) => requestAnimationFrame(() => setTimeout(done, 0))) }
      }, down); await rowsDrawn('等的時候長高'); await d.settle()
      const pasted = await page.evaluate(async () => {
        const bar = document.querySelector('[data-datatable-vscroll-proxy]'), box = document.querySelector('[data-datatable-hscroll]'), row = [...box.querySelectorAll('[data-row-index]')].reduce((a, b) => (+b.dataset.rowIndex >= +a.dataset.rowIndex ? b : a)), more = document.createElement('div'), was = box.scrollHeight
        const real = performance.now.bind(performance); let clock = real(), drawn = 0; performance.now = () => clock
        window.__keep = true; bar.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, buttons: 0 }))
        const waits = window.__kept.length // 只數放開那一刻排上的:時鐘定住,虛擬化器等「捲完了」的那個算出來也剛好 150ms,機器頓一下就跟著進來
        const draw = (e) => { if (!e.isTrusted) { drawn++; clock += 200 } }; box.addEventListener('scroll', draw)
        more.style.height = '300px'; (row.querySelector('[role="gridcell"]') ?? row).append(more)
        for (let n = 0, still = 0; n < 60 && still < 3; n++) { await new Promise((done) => requestAnimationFrame(() => setTimeout(done, 0))); still = drawn && box.scrollHeight - box.clientHeight - box.scrollTop < 1 ? still + 1 : 0 }
        const due = window.__kept.splice(0); for (const fn of due) fn() // 計時器到了:剛貼回去,要再等一輪
        const again = window.__kept.splice(0); box.removeEventListener('scroll', draw); const ahead = clock - real(); performance.now = () => real() + ahead
        await new Promise((done) => setTimeout(done, 400)) // 固定等待:過了「離上次帶動 150ms」,再等的那一個這時叫才算數
        more.style.height = '600px'; window.__unkeep(); for (const fn of again) fn()
        return { drawn, waits, again: again.length, grew: box.scrollHeight - was }
      })
      // 前面已經有紅的(拖到底本身就壞了)就不看這一步,照樣回報紅;前面全對、這裡卻做不出來才是量不到
      if (pasted.drawn && pasted.waits === 1) {
        await untilSettled(page, '貼回最底後放開'); const stuck = await read()
        seen.push([`放開後還在等時長高、剛貼回最底 ${pasted.again ? '' : '沒有等就收尾、'}離底 ${stuck.left}`, pasted.again === 1 && pasted.grew >= 400 && stuck.left <= 1])
      } else if (seen.every(([, ok]) => ok)) throw new InstrumentError(`等的時候長高:表格沒有自己貼回最底、或放開時沒有在等(${JSON.stringify(pasted)}),量不到`)
      // 還沒放手,上面掛著的列與最後一列一起長高:虛擬化器替上面那一列補位置,那一筆不是使用者捲的
      await fresh(); await keepTimers(); await drag(down, false, 'bar'); await rowsDrawn('上下的列一起長高', true); const above = await page.evaluate(() => {
        const box = document.querySelector('[data-datatable-hscroll]'), rows = [...box.querySelectorAll('[data-row-index]')].sort((a, b) => a.dataset.rowIndex - b.dataset.rowIndex), was = box.scrollHeight
        for (const [row, tall] of [[rows[0], 200], [rows.at(-1), 500]]) { const more = document.createElement('div'); more.style.height = `${tall}px`; (row.querySelector('[role="gridcell"]') ?? row).append(more) }
        return { grew: box.scrollHeight - was, over: rows[0].getBoundingClientRect().bottom < box.getBoundingClientRect().top }
      })
      if (!above.over) throw new InstrumentError('上下的列一起長高:盒頂上方沒有掛著的列,量不到補位置')
      above.kept = await letTimerGo(); await untilSettled(page, '上面的列也長高'); const held = await read()
      seen.push([`還沒放手時上下的列一起長高 離底 ${held.left}`, above.grew >= 100 && held.left <= 1])
      // 放開後、捲動事件還沒到,產品自己把表捲到別處(例:「回到頂端」):計時器這時叫也不能拉回最底
      const away = await early(1, -600); await untilSettled(page, '產品捲到別處'); const kept = await read()
      seen.push([`放開後產品往上捲 600 離底 ${kept.left}`, away.round === 1 && kept.left >= 500])
      // 同一件事,但補位置時頁面還沒長高(長在畫面上方與中間,不頂到最底):瀏覽器把那一筆夾住,長高後虛擬化器再寫一次,也不是使用者捲的
      await fresh(); await keepTimers(); await drag(down, false, 'bar'); await rowsDrawn('補位置先被夾住', true); const clamped = await page.evaluate(() => {
        const box = document.querySelector('[data-datatable-hscroll]'), top = box.getBoundingClientRect().top + 60, rows = [...box.querySelectorAll('[data-row-index]')].sort((a, b) => a.dataset.rowIndex - b.dataset.rowIndex), was = box.scrollHeight, seen = rows.find((row) => row.getBoundingClientRect().top >= top)
        for (const [row, tall] of [[rows[0], 200], [seen, 250]]) { const more = document.createElement('div'); more.style.height = `${tall}px`; (row.querySelector('[role="gridcell"]') ?? row).append(more) }
        return { grew: box.scrollHeight - was, over: rows[0].getBoundingClientRect().bottom < box.getBoundingClientRect().top }
      })
      if (!clamped.over) throw new InstrumentError('補位置先被夾住:盒頂上方沒有掛著的列,量不到補位置')
      clamped.kept = await letTimerGo(); await untilSettled(page, '補位置先被夾住'); const again = await read()
      seen.push([`還沒放手時補位置先被夾住 離底 ${again.left}`, again.left <= 1])
      if (!mutated && clamped.grew >= 1) throw new InstrumentError(`沒有做出「先被夾住」:頁面當場就長高 ${clamped.grew}`)
      // 放開後內容先變矮(瀏覽器把位置夾低)再長高:一直貼在最底,不是有人捲走
      const sunk = await early(1, 0, true); await untilSettled(page, '先變矮再長高'); const regrown = await read()
      seen.push([`放開後內容先變矮再長高 離底 ${regrown.left}`, sunk.round === 1 && sunk.shrank >= 50 && regrown.left <= 1])
      if (!mutated && sunk.shrank < 50) throw new InstrumentError(`沒有做出「先變矮」:只矮了 ${sunk.shrank}`)
      // 同一件事,但捲動事件還沒派送:在畫面更新前縮列容器(事件要到下一格才送),這一格的尺寸通知先量到「已夾低」;`wait` = 等事件到了才長高
      const sag = async (wait) => {
        // 拖到底的捲動事件與重畫都過完才開始(等畫面停下,不是等幾毫秒:占核時 400 毫秒過了那一筆還沒送到,被算成這一步的)
        await fresh(); await keepTimers(); await drag(down, false, true); await rowsDrawn('夾低後長高'); await d.settle()
        const got = await page.evaluate(async (wait) => {
          const box = document.querySelector('[data-datatable-hscroll]'), inner = box.querySelector(':scope > div:not([role="presentation"])'), task = () => new Promise((done) => { const pipe = new MessageChannel(); pipe.port1.onmessage = done; pipe.port2.postMessage(0) }), frame = () => new Promise(requestAnimationFrame)
          inner.style.overflow = 'clip'; let events = 0; box.addEventListener('scroll', (e) => { if (e.isTrusted) events++ }) // 只數瀏覽器送的:表格量到列高時發現位置變了,會自己先補發一次
          await frame(); events = 0; const full = inner.offsetHeight, was = box.scrollTop // 這一格的捲動事件已經送過了,從這裡開始數
          inner.style.height = `${full - 100}px`; const sank = was - (box.scrollHeight - box.clientHeight), low = was - box.scrollTop, early = events
          await task(); if (wait) { await frame(); await task() }
          const seen = events; inner.style.height = `${full + 300}px`; await frame(); await frame()
          return { sank, low, early, seen, kept: window.__kept.length }
        }, wait)
        await letTimerGo(); await untilSettled(page, '夾低後長高'); const end = await read()
        if (!mutated && !(got.low >= 50 && got.low === got.sank && got.early === 0 && got.seen === (wait ? 1 : 0) && got.kept)) throw new InstrumentError(`沒有做出「夾低了、捲動事件${wait ? '到了' : '還沒到'}」:${JSON.stringify(got)}`)
        return end.left
      }
      for (const wait of [true, false]) { const left = await sag(wait); seen.push([`夾低後捲動事件${wait ? '到了' : '還沒到'}就長高 離底 ${left}`, left <= 1]) }
      const long = await early(40)
      seen.push([`內容一直長 等 ${long.round} 輪${long.round < 40 ? '放手' : '還抓著'}`, long.round > 1 && long.round < 40])
      if (!mutated && (once.round !== 1 || once.grew < 100)) throw new InstrumentError(`沒有做出「計時器先到」:叫了 ${once.round} 個、長高 ${once.grew}`)
      // 放開後那個計時器約 150ms 就收尾;機器忙時滾輪比它晚到,就沒有東西可以拉回去,拿掉修正也不紅。留住計時器,滾完、捲動事件到了才叫它(上面兩步與下面按橫捲軸那步同理)
      await fresh(); await keepTimers(); await drag(down, false, true); const box = await page.locator('[data-datatable-hscroll]').boundingBox(); await page.mouse.move(box.x + 40, box.y + 120)
      await page.evaluate(() => { const box = document.querySelector('[data-datatable-hscroll]'), from = box.scrollTop; window.__rolled = new Promise((done) => box.addEventListener('scroll', () => { if (box.scrollTop <= from - 300) requestAnimationFrame(() => requestAnimationFrame(done)) })) })
      await page.mouse.wheel(0, -600)
      const came = await page.evaluate(() => Promise.race([window.__rolled.then(() => true), new Promise((done) => setTimeout(done, 5000, false))])), waited = await letTimerGo()
      if (!mutated && !(came && waited && above.kept === 1 && clamped.kept === 1)) throw new InstrumentError(`滾輪的捲動事件沒有到,或沒留住放開後的計時器(前兩步各該剛好留 1 個):${JSON.stringify({ came, waited, above: above.kept, clamped: clamped.kept })}`)
      await untilSettled(page, '放開後往上滾'); const rolled = await read()
      seen.push([`放開後往上滾 600 離底 ${rolled.left}`, rolled.left >= 500])
      await fresh(); await drag([0.1, 0.2, 0.3, 0.4]); await untilSettled(page, '拖到中間'); const mid = await read()
      const step = await page.evaluate(async () => { const bar = document.querySelector('[data-datatable-vscroll-proxy]'), box = document.querySelector('[data-datatable-hscroll]'), from = bar.scrollTop, was = box.scrollTop, one = Math.round(bar.clientHeight * 0.875); bar.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, buttons: 1 })); for (let i = 1; i <= 8; i++) { bar.scrollTop = from + one * i / 8; await new Promise(requestAnimationFrame) } await new Promise(requestAnimationFrame); const went = box.scrollTop - was; bar.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, buttons: 0 })); return { one, went: Math.round(went) } })
      seen.push([`在 ${Math.round(mid.at)} 按一下軌道 ${step.went} / 一頁 ${step.one}`, mid.at > 1000 && Math.abs(step.went - step.one) <= 2])
      await fresh(); await page.evaluate(() => { document.querySelector('[data-data-table-outer]').parentElement.style.width = '420px' }); await d.settle(); await keepTimers(); await drag(down.slice(0, 10), false, true)
      const pressed = await page.evaluate(async () => { const bar = document.querySelector('[data-datatable-hscroll-proxy]'); if (!bar?.hasAttribute('data-overlay')) return false; bar.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, buttons: 1 })); const kept = window.__kept; window.__unkeep(); for (const fn of kept) fn(); await new Promise((done) => setTimeout(done, 400)); bar.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, buttons: 0 })); return { kept: kept.length } }) // 固定等待:模擬按住橫捲軸 0.4 秒才放開,等的是手按著的時間
      if (!pressed) throw new InstrumentError('沒有浮在上面的橫捲軸可以按')
      if (!mutated && !pressed.kept) throw new InstrumentError('按橫捲軸前沒留住放開直捲軸後的計時器')
      await untilSettled(page, '放開後馬上按橫捲軸'); const both = await read()
      seen.push([`放開後馬上按住橫捲軸再放開 捲軸差 ${both.off}`, both.at > 1000 && Math.abs(both.off) <= 1])
      return [seen.every(([, ok]) => ok), seen.map(([text]) => text).join('、')]
    } },
  { id: 'Q-grown-overlap', group: 'jump', show: 'up-actions', motion: 'no-preference', what: '有換行欄的長表,按 PageDown 連跳、拖直捲軸、從最底平滑捲回最上面:列第一次露出來才量到真高,每一張送出的畫面裡相鄰兩列都不疊(≤ 1.5px),左右釘選面板裡的也一樣;產品給的估計高比真的高很多,跳到沒看過的地方也不疊、不空一截',
    run: async ({ page, d }) => {
      const seen = []
      // 看**真的送出去的那一張**:每一格換一個 IntersectionObserver,它記的位置是瀏覽器在尺寸通知都處理完、繪製之前算的那一份。
      // rAF 裡讀是還沒量到真高;畫完再排一個工作去讀,React 掛下一批列的工作會插在前面,讀到還沒畫出去的那一刻(2026-12-29 誤報過 103px)
      // 固定的先後,不靠機器快慢:同一格按兩下 PageDown,一次跳過一個視窗高,這時只掛看得到的列(分批補列)、上方沒有新列要補位置,
      // 虛擬化器收到真高只排程重畫,畫面先送出去。一次只跳一頁時,露出來的列早就在緩衝裡量過,量不到。
      for (const [name, show] of [['列操作', 'up-actions'], ['左右都釘', 'up-both']]) for (const by of ['PageDown', '拖直捲軸', '平滑捲回最上面']) {
        await page.evaluate(() => window.__show('blank')); await d.settle(); await page.evaluate((show) => window.__show(show), show); await d.settle()
        const got = await page.evaluate(async (by) => {
          const box = document.querySelector('[data-datatable-hscroll]'), bar = document.querySelector('[data-datatable-vscroll-proxy]'), stop = document.querySelector('[data-datatable-scroll-stop]') ?? box
          // 下一格開始就收走上一格的:機器忙時回呼到得晚,同一個觀察者會把兩格的位置混在一起回報
          let eye = null, want = null, on = true
          const home = new Map(), rowsIn = (nodes) => { for (const node of nodes) if (node instanceof Element) for (const row of [...(node.matches('[data-row-index]') ? [node] : []), ...node.querySelectorAll('[data-row-index]')]) { home.set(row, [row.parentElement, +row.dataset.rowIndex]); eye?.observe(row) } }
          const late = new MutationObserver((list) => { for (const one of list) rowsIn(one.addedNodes) }); late.observe(box, { subtree: true, childList: true }) // 尺寸通知裡才掛上的列也要在這一格裡
          const shown = (list) => { if (list.length) want?.(list) }
          const tick = () => { if (eye) { shown(eye.takeRecords()); eye.disconnect() } if (!on) return; eye = new IntersectionObserver(shown); eye.observe(box); rowsIn([box]); requestAnimationFrame(tick) }
          requestAnimationFrame(tick)
          const painted = () => new Promise((done) => { want = done })
          const press = (type, buttons) => bar.dispatchEvent(new PointerEvent(type, { bubbles: true, buttons })), old = new Set(), news = new Set(), out = { worst: 0, where: '', lanes: 0, from: box.scrollTop }
          const look = (step, frame, shot) => {
            const view = shot.find((one) => one.target === box).boundingClientRect, lanes = new Map()
            for (const { target: row, boundingClientRect: r } of shot) {
              if (row === box || !r.height || r.bottom <= view.top || r.top >= view.bottom) continue
              const [lane, at] = home.get(row)
              if (!lanes.has(lane)) lanes.set(lane, []); lanes.get(lane).push([at, r.top, r.bottom])
            }
            out.lanes = Math.max(out.lanes, [...lanes.values()].filter((rows) => rows.length > 1).length)
            for (const rows of lanes.values()) { rows.sort((a, b) => a[0] - b[0]); rows.forEach(([at, top], i) => { const over = i && rows[i - 1][0] === at - 1 ? rows[i - 1][2] - top : 0; if (over > out.worst) { out.worst = over; out.where = `第 ${step} 步第 ${frame} 張、第 ${at} 列` } }) }
            if (step && [...lanes.values()].some((rows) => rows.filter(([at]) => !old.has(at)).length > 1)) news.add(step)
            for (const { target: row } of shot) if (row !== box) old.add(home.get(row)[1])
          }
          look(0, 0, await painted()); if (by === 'PageDown') stop.focus(); else if (by === '拖直捲軸') press('pointerdown', 1)
          if (by === '平滑捲回最上面') {
            for (let i = 0; i < 24; i++) { if (i % 4 === 0) box.scrollTop = 1e6; await painted() } // 到最底要連跳幾次:最底那幾列量到真高,底又往下
            out.from = box.scrollTop; box.scrollTo({ top: 0, behavior: 'smooth' })
            for (let frame = 1, still = 0; still < 12 && frame < 900; frame++) { const was = box.scrollTop; look(1, frame, await painted()); still = box.scrollTop === was ? still + 1 : 0 }
          } else for (let step = 1; step <= 6; step++) {
            if (by === 'PageDown') for (let n = 0; n < 2; n++) stop.dispatchEvent(new KeyboardEvent('keydown', { key: 'PageDown', bubbles: true, cancelable: true }))
            else bar.scrollTop = (bar.scrollHeight - bar.clientHeight) * step / 6
            for (let frame = 1; frame <= 6; frame++) look(step, frame, await painted())
          }
          if (by === '拖直捲軸') press('pointerup', 0)
          on = false; late.disconnect()
          return { ...out, fresh: news.size, worst: Math.round(out.worst * 10) / 10, went: Math.round(box.scrollTop - out.from) }
        }, by)
        await untilSettled(page, `${name} ${by}`)
        if (!got.fresh || got.lanes < (show === 'up-both' ? 3 : 1)) throw new InstrumentError(`${name} ${by}:沒有做出「一步露出好幾列沒量過的」(6 步裡 ${got.fresh} 步、${got.lanes} 個區、捲了 ${got.went}px)`)
        seen.push([`${name} ${by}${by === '平滑捲回最上面' ? '' : ' 6 步'} 最多疊 ${got.worst}px${got.worst > 1.5 ? `(${got.where})` : ''}`, got.worst <= 1.5])
      }
      // 瀏覽器通知列高的那一刻才掛上新的列,固定會發生:產品給的估計高(400)比真的高很多,跳到沒看過的地方,照估計掛的列連兩側緩衝都算上也填不滿一屏,
      // 一量到真高就當場補掛。跟掛幾列緩衝、捲動走到哪、機器快慢都無關(只靠平滑捲時要剛好碰上:同一份程式有時 0px、有時 103px)。
      // 這時估得比真的高,沒當場量就是空一截,所以疊與空都算
      for (const [name, show] of [['列操作', 'up-guess'], ['左右都釘', 'up-guess-both']]) {
        await page.evaluate(() => { // 表格建觀察者之前換上:每次通知前後各看一次掛著哪幾列
          window.__show('blank'); const Real = window.ResizeObserver, rows = () => new Set([...document.querySelectorAll('[data-row-index]')].map((row) => row.dataset.rowIndex)); window.__told = new Set()
          window.ResizeObserver = class extends Real { constructor(tell) { super((...all) => { const was = rows(); try { tell(...all) } finally { for (const at of rows()) if (!was.has(at)) window.__told.add(at) } }) } }; window.__untold = () => { window.ResizeObserver = Real }
        }); await d.settle(); await page.evaluate((show) => window.__show(show), show); await d.settle()
        const got = await page.evaluate(async () => {
          const box = document.querySelector('[data-datatable-hscroll]'), out = { worst: 0, where: '', told: [] }
          for (const part of [0.3, 0.6, 0.9]) {
            window.__told.clear(); box.scrollTop = Math.round((box.scrollHeight - box.clientHeight) * part) + 7 // + 7:最上面那一列有一截在外面,量到真高才要補位置
            for (let frame = 1; frame <= 4; frame++) {
              const shot = await new Promise((done) => requestAnimationFrame(() => { const eye = new IntersectionObserver((list) => { eye.disconnect(); late.disconnect(); done(list) }), late = new MutationObserver((list) => { for (const { addedNodes } of list) for (const node of addedNodes) if (node instanceof Element) for (const row of [...(node.matches('[data-row-index]') ? [node] : []), ...node.querySelectorAll('[data-row-index]')]) eye.observe(row) }); late.observe(box, { subtree: true, childList: true }); for (const el of [box, ...box.querySelectorAll('[data-row-index]')]) eye.observe(el) }))
              const view = shot.find((one) => one.target === box).boundingClientRect, lanes = new Map()
              for (const { target: row, boundingClientRect: q } of shot) if (row !== box && row.isConnected && q.height && q.bottom > view.top && q.top < view.bottom) lanes.set(row.parentElement, [...(lanes.get(row.parentElement) ?? []), [+row.dataset.rowIndex, q.top, q.bottom]])
              for (const rows of lanes.values()) { rows.sort((a, b) => a[0] - b[0]); rows.forEach(([at, top], i) => { const off = i && rows[i - 1][0] === at - 1 ? Math.abs(top - rows[i - 1][2]) : 0; if (off > out.worst) { out.worst = off; out.where = `跳到 ${part} 第 ${frame} 張、第 ${at} 列` } }) }
            }
            out.told.push(window.__told.size)
          }
          window.__untold(); return { ...out, worst: Math.round(out.worst * 10) / 10 }
        })
        await untilSettled(page, `${name} 估得太高`)
        if (got.told.some((n) => !n)) throw new InstrumentError(`${name} 估得太高:跳三次,通知列高時各掛上 ${got.told.join('、')} 列,沒有每次都做出「通知裡才掛上新的列」`)
        seen.push([`${name} 估得太高、通知裡才掛上 ${got.told.join('、')} 列 最多差 ${got.worst}px${got.worst > 1.5 ? `(${got.where})` : ''}`, got.worst <= 1.5])
      }
      return [seen.every(([, ok]) => ok), seen.map(([text]) => text).join('、')]
    } },
  { id: 'Q-grown-swapped', group: 'jump', show: 'keep-virtual-flat', what: '看得到的一列剛量到變高 → 底下的列推開的同一刻總高長一樣多;還沒重畫,資料就把它換成新的一列(回到原本的高)→ 底下的列回到緊接著的位置,不空一截也不疊(≤ 1.5px)',
    run: async ({ page, d }) => {
      await keepAt(page, d, 'keep-virtual-flat', 0.5)
      const got = await growThen(page, '換掉')
      if (!got.gone) throw new InstrumentError(`那一列沒有換掉(${JSON.stringify(got)})`)
      await untilSettled(page, '換掉')
      const worst = await rowGap(page)
      return [worst <= 1.5 && Math.abs(got.pushed.grew - got.pushed.by) <= 1.5, `底下的列推開 ${got.pushed.by}px 時總高長 ${got.pushed.grew}px、換掉後相鄰兩列最多差 ${worst}px`]
    } },
  { id: 'Q-grown-fewer', group: 'jump', show: 'keep-virtual-flat', what: '看得到的一列剛量到變高、還沒重畫,資料就換成 10 筆(整張直接畫)、換成 0 筆、上面看不到的那一列長高的同一格畫面整張表被拿掉 → 相鄰兩列緊接著(≤ 1.5px)、顯示空的樣子,頁面沒有錯誤',
    run: async ({ page, d }) => {
      const seen = []
      for (const [name, how, rows] of [['10 筆', '剩十列', 10], ['0 筆', '清空', 0]]) {
        await keepAt(page, d, 'keep-virtual-flat', 0.5)
        await page.evaluate(() => { window.__broke = []; window.addEventListener('error', window.__onBroke = (e) => { if (!/ResizeObserver loop/.test(e.message)) window.__broke.push(e.message); e.preventDefault() }) }) // 那一種是這一步自己在尺寸通知途中換資料造成的,不是丟例外;產品自己會不會多丟由 Q-jump-quiet 看
        await growThen(page, how); await untilSettled(page, name)
        const broke = await page.evaluate(() => { window.removeEventListener('error', window.__onBroke); return window.__broke }), gap = await rowGap(page), left = await page.evaluate(() => (document.querySelector('[data-datatable-hscroll]') ? document.querySelectorAll('[data-datatable-hscroll] [data-row-index]').length : -1))
        seen.push([`${name}:剩 ${left} 列、最多差 ${gap}px、錯誤 ${broke.length} 個${broke[0] ? `(${broke[0].slice(0, 80)})` : ''}`, left === rows && gap <= 1.5 && !broke.length])
        if (!seen.at(-1)[1]) break // 整棵畫面可能已經拿掉了,後面的步驟做不出來
      }
      // 視窗上面預掛的列長高 → 虛擬化器要同時挪位置,叫產品當場重畫;那時已經排著「拿掉整張表」,一起做完,接下來補位置時表已經不在
      await keepAt(page, d, 'keep-virtual-flat', 0.5)
      const gone = await page.evaluate(async () => {
        const broke = [], on = (e) => { if (!/ResizeObserver loop/.test(e.message)) broke.push(e.message); e.preventDefault() }
        const box = document.querySelector('[data-datatable-hscroll]'), top = box.getBoundingClientRect().top, row = [...box.querySelectorAll('[data-row-index]')].filter((one) => one.getBoundingClientRect().bottom < top - 5).sort((a, b) => a.dataset.rowIndex - b.dataset.rowIndex).at(-1)
        if (!row) return null
        window.addEventListener('error', on); await new Promise(requestAnimationFrame)
        const more = document.createElement('div'); more.style.height = '120px'; (row.querySelector('[role="gridcell"]') ?? row).append(more); window.__show('blank')
        const queued = box.isConnected; for (let i = 0; i < 5; i++) await new Promise(requestAnimationFrame)
        window.removeEventListener('error', on); return { queued, left: box.isConnected, broke }
      })
      if (!gone?.queued || gone.left) throw new InstrumentError(`沒有做出「長高的同一格整張表被拿掉」(${JSON.stringify(gone)})`)
      seen.push([`拿掉:錯誤 ${gone.broke.length} 個${gone.broke[0] ? `(${gone.broke[0].slice(0, 80)})` : ''}`, !gone.broke.length])
      return [seen.every(([, ok]) => ok), seen.map(([text]) => text).join('、')]
    } },
  { id: 'Q-root-scroll', group: 'jump', show: 'up-pick', motion: 'no-preference', what: '有換行欄的長表,用滑鼠點釘選欄的格,或焦點在表格最外層(可勾選的表、試算表模式)→ 按 End、Ctrl+Home、PageDown、空白鍵捲的是這張表,不是外面的頁面;已經在最底再按 End → 讓給頁面',
    run: async ({ page, d }) => {
      const seen = []
      for (const [show, name, on, key] of [['up-left', '釘欄', 'pinned', 'End'], ['up-pick', '可勾選', 'pinned', 'End'], ['up-pick', '可勾選', 'root', 'End'], ['up-pick', '可勾選', 'root', 'Control+Home'], ['up-pick', '可勾選', 'root', 'PageDown'], ['up-sheet', '試算表', 'root', 'Control+End'], ['up-sheet', '試算表', 'root', 'Space']]) {
        const { was, now, left } = await pressFar(page, d, '中間', 0.5, key, on, { show })
        seen.push([`${name}${on === 'root' ? '最外層' : '點釘選格'}按 ${key} ${was} → ${now}`, /End/.test(key) ? left <= 1 : /Home/.test(key) ? now === 0 : now - was > 200])
        if (key !== 'End' || on !== 'root') continue
        await page.evaluate(() => window.addEventListener('keydown', (e) => { window.__taken = e.defaultPrevented }, { once: true })); await page.keyboard.press('End')
        const taken = await page.evaluate(() => window.__taken)
        seen.push([`在最底再按 End ${taken ? '被表格吃掉' : '讓給頁面'}`, taken === false])
      }
      return [seen.every(([, ok]) => ok), seen.map(([text]) => text).join('、')]
    } },
  { id: 'E-error-keeps-focus', group: 'held', show: 'held', what: '改完一格,產品標出錯誤、再拿掉 → 焦點還在同一顆:文字格是那一格、連結格是鉛筆、開關格是勾選框',
    run: async ({ page, d }) => {
      const out = []
      for (const [col, want] of [['name', 'r2:name'], ['site', 'r2:site BUTTON'], ['done', 'r2:done BUTTON']]) {
        await heldCommit(page, d, 'held', col, 'wrong')
        if (!(await page.evaluate(() => document.querySelector('[data-case]').textContent.includes('名稱重複')))) throw new InstrumentError(`${col}:錯誤沒有出現`)
        const wrong = await heldFocus(page)
        await page.evaluate(() => window.__held.wrong(false)); await d.settle()
        out.push([col, want, wrong, await heldFocus(page)])
      }
      return [out.every(([, want, ...got]) => got.every((at) => at === want)), out.map(([col, , wrong, fine]) => `${col}:有錯 ${wrong}、沒錯 ${fine}`).join(';')]
    } },
  { id: 'E-locked-keeps-focus', group: 'held', show: 'held', what: '那一列變成不能改(改完送出就變、停在格上時才變、編輯到一半變)→ 焦點留在那一格而且畫得出焦點框,Tab 接著走',
    run: async ({ page, d }) => {
      const out = []
      for (const col of ['name', 'site', 'done']) for (const when of ['送出就變', '停著時變', '編輯到一半變']) {
        if (col === 'done' && when === '編輯到一半變') continue // 開關格沒有編輯狀態
        await heldCommit(page, d, 'held', col, when === '送出就變' ? 'lock' : null)
        if (when === '編輯到一半變') { await page.keyboard.press('Enter'); await d.settle(); if (!(await page.evaluate(() => document.activeElement.tagName === 'INPUT'))) throw new InstrumentError(`${col}:沒有進編輯`) }
        if (when !== '送出就變') { await page.evaluate(() => window.__held.lock()); await d.settle() }
        // 往內畫的框:往外畫的會被旁邊的格與裁切蓋掉
        const at = await heldFocus(page), ring = await page.evaluate(() => { const a = document.activeElement, s = getComputedStyle(a); return a.matches(':focus-visible') && s.outlineStyle === 'solid' && s.outlineOffset === '-2px' })
        await page.keyboard.press('Shift+Tab'); await d.settle()
        out.push([`${col} ${when}`, at === `r2:${col}` && ring && (await page.evaluate(() => document.activeElement !== document.body)), `${at}${ring ? '' : '、沒有框'}`])
      }
      return [out.every(([, ok]) => ok), out.map(([name, , at]) => `${name}:${at}`).join(';')]
    } },
  ...[['cell', 'held-locked', '一般表格'], ['sheet', 'held-locked-sheet', '試算表'], ['over', 'held-locked-over', '試算表、編輯器浮在格子上']].map(([where, show, label]) => ({
    id: `E-locked-drops-draft-${where}`, group: 'locked', show, what: `${label},編輯到一半那一格變成不能改(那一列鎖住、整張表變唯讀)→ 當場退出編輯、打的字不送出,焦點回到那一格;能改了也不自己打開`,
    run: async ({ page, d }) => {
      const seen = []
      const editing = () => page.evaluate(() => !!document.querySelector('[data-case] input, [data-case] textarea, [data-radix-popper-content-wrapper]'))
      // lock-leave:換上不能改的那一刻就離開
      const steps = [['name', '9', ['lock', 'freeze', 'lock-leave']], ['stage', '', ['lock', 'freeze']], ...(where === 'cell' ? [['site', '9'], ['note', '9'], ['cost', '9'], ['owner', ''], ['due', ''], ['team', '']] : []).map((step) => [...step, ['lock']])]
      for (const [col, typed, hows] of steps) for (const how of hows) {
        await page.evaluate((id) => { window.__afterCommit = null; window.__sent = []; window.__show('blank'); window.__show(id) }, show); await d.settle()
        await page.keyboard.press('Tab')
        if (where === 'cell') { await page.evaluate((c) => { const cell = document.querySelector(`[data-cell-id="r2:${c}"]`); (c === 'site' ? [...cell.querySelectorAll('button')].at(-1) : cell).focus() }, col); await d.settle(); await page.keyboard.press('Enter') } else {
          await page.evaluate((c) => document.querySelector(`[data-cell-id="r2:${c}"]`).scrollIntoView({ inline: 'center', block: 'nearest' }), col); await d.settle()
          await clickCell(page, d, `r2:${col}`); await page.keyboard.press('Enter')
        }
        await d.settle(); if (typed) await page.keyboard.type(typed); await d.settle()
        if (!(await editing())) throw new InstrumentError(`${col}:沒有進編輯`)
        await page.evaluate((act) => {
          const [does, leave] = act.split('-'), at = document.activeElement
          if (leave) new MutationObserver((_, watch) => { watch.disconnect(); at.blur() }).observe(document.querySelector('[data-case]'), { subtree: true, childList: true, attributes: true })
          window.__held[does]()
        }, how); await d.settle()
        const left = !(await editing()), at = await heldFocus(page), { cursor } = await readCells(page)
        await page.mouse.click(5, 5); await d.settle(); const sent = await page.evaluate(() => window.__sent)
        await page.evaluate(() => window.__held.thaw()); await d.settle(); const again = await editing()
        const home = where === 'cell' ? at === `r2:${col}` : at === '表格' && cursor === `r2:${col}`
        seen.push([left && home && !again && !sent.length, `${col} ${how}:${left ? '退出' : '還在編輯'}、焦點 ${at}${cursor ? `(游標 ${cursor})` : ''}${again ? '、自己打開' : ''}${sent.length ? `、送出 ${sent}` : ''}`])
      }
      return [seen.every(([ok]) => ok), seen.map(([ok, text]) => (ok ? '' : '✗') + text).join(';')]
    } })),
  { id: 'E-pin-while-editing', group: 'held', show: 'held', what: '多人格的名單開著時產品把那一欄釘住 → 按 Esc 回那一格,不停在格裡的大頭貼上',
    run: async ({ page, d }) => {
      await page.evaluate(() => window.__show('held')); await d.settle(); await page.locator('[data-cell-id="r2:team"]').focus(); await page.keyboard.press('Enter'); await page.waitForSelector('[role="option"]'); await d.settle()
      await page.evaluate(() => window.__held.pin()); await d.settle(); await page.keyboard.press('Escape'); await d.settle()
      if (!(await page.evaluate(() => { const at = (c) => document.querySelector(`[data-cell-id="r2:${c}"]`).getBoundingClientRect().left; return at('team') < at('name') }))) throw new InstrumentError('那一欄沒有釘到左邊')
      const at = await heldFocus(page)
      return [at === 'r2:team', at]
    } },
  { id: 'E-over-avatar', group: 'held', show: 'held-locked-over', what: '編輯器浮在格子上:點格裡的大頭貼再進編輯(單選、多人、從多人格按 Tab 換過去)→ 按 Esc 回那一格(試算表是表格本身、游標在那一格),不停在大頭貼上',
    run: async ({ page, d }) => {
      const out = []
      for (const show of ['held-locked-over', 'held-over']) for (const col of ['owner', 'team', 'Tab']) {
        const from = `[data-cell-id="r2:${col === 'Tab' ? 'team' : col}"]`, to = `r2:${col === 'Tab' ? 'owner' : col}`
        await page.evaluate(() => window.__show('blank')); await page.evaluate((s) => window.__show(s), show); await d.settle()
        await page.evaluate((s) => document.querySelector(s).scrollIntoView({ inline: 'center', block: 'nearest' }), from); await d.settle()
        await page.locator(`${from} [role="img"][tabindex="0"]`).first().click(); await d.settle(); const at = await heldFocus(page)
        if (show === 'held-locked-over') await page.keyboard.press('Enter')
        await page.waitForSelector('[role="option"]'); await d.settle()
        if (col === 'Tab') { await page.keyboard.press('Tab'); await d.settle(); await page.waitForSelector('[role="option"]') }
        await page.keyboard.press('Escape'); await d.settle(); await d.settle()
        const { cursor } = await readCells(page)
        out.push([show, col, at, await heldFocus(page), show === 'held-over' ? to : cursor, show === 'held-over' ? to : '表格', to])
      }
      return [out.every(([, , , focus, cursor, want, to]) => focus === want && cursor === to), out.map((o) => o.slice(0, 5).join(' ')).join(';')]
    } },
  { id: 'E-renewed-opener', group: 'held', show: 'held-renewed', what: '欄每次都是新的陣列(整格重新掛上)→ 按格子裡的鈕,焦點還在那一顆;它打開的對話框關掉,焦點回到它,打開時它的字換了、它在標題列上也一樣(BL-1474)',
    run: async ({ page, d }) => {
      const out = [], at = () => page.evaluate(() => { const a = document.activeElement; return a.closest('[data-cell-id]') && a.matches('button') ? `${a.closest('[data-cell-id]').dataset.cellId} ${a.textContent}` : a === document.body ? '頁面' : a.closest('[data-cell-id]')?.dataset.cellId ?? a.tagName })
      for (const show of ['held-renewed', 'held-renewed-swap']) for (const motion of ['no-preference', 'reduce']) for (const [by, how] of [['鍵盤', 'Esc'], ['滑鼠', '程式關']]) {
        await page.emulateMedia({ reducedMotion: motion }); await page.evaluate(() => window.__show('blank')); await d.settle(); await page.evaluate((id) => window.__show(id), show); await d.settle()
        if (by === '鍵盤') { await page.focus('[data-see="r2"]'); await page.keyboard.press('Enter') } else await page.click('[data-see="r2"]')
        await page.waitForSelector('[role="dialog"] input:focus').catch(() => { throw new InstrumentError('對話框沒有打開') }); await d.settle()
        if (how === 'Esc') await page.keyboard.press('Escape'); else await page.evaluate(() => window.__renewed.close())
        await page.waitForSelector('[role="dialog"]', { state: 'detached' }); await d.settle()
        out.push([`${show === 'held-renewed' ? '' : '換字、'}${motion === 'reduce' ? '減少動態、' : ''}${by}開、${how}`, await at(), 'r2:act 看細節'])
      }
      // 標題也是函式畫的,一樣整格重新掛上
      for (const motion of ['no-preference', 'reduce']) {
        await page.emulateMedia({ reducedMotion: motion }); await page.focus('[data-see="head"]'); await page.keyboard.press('Enter'); await page.waitForSelector('[role="dialog"] input:focus').catch(() => { throw new InstrumentError('從標題打不開對話框') }); await d.settle()
        await page.keyboard.press('Escape'); await page.waitForSelector('[role="dialog"]', { state: 'detached' }); await d.settle()
        out.push([`${motion === 'reduce' ? '減少動態、' : ''}從標題打開`, await page.evaluate(() => document.activeElement.textContent.slice(0, 20)), '設定'])
      }
      await page.focus('[data-copy="r2"]'); await page.keyboard.press('Enter'); await d.settle()
      out.push(['沒有打開東西', await at(), 'r2:act 複製'])
      const more = async () => { await page.focus('[data-more="r2"]'); await page.keyboard.press('Enter'); await page.waitForSelector('[role="menuitem"]:focus').catch(() => { throw new InstrumentError('選單沒有打開') }) }
      await more(); await page.evaluate(() => window.__renewed.again()); await page.waitForSelector('[role="menu"]', { state: 'detached' }).catch(() => { throw new InstrumentError('格子沒有重新掛上,選單還開著') }); await d.settle()
      out.push(['選單開著時換欄', await at(), 'r2:act 更多'])
      await more(); await page.keyboard.press('Enter'); await page.waitForSelector('[role="dialog"] input:focus').catch(() => { throw new InstrumentError('從選單打不開對話框') }); await d.settle(); await page.keyboard.press('Escape'); await page.waitForSelector('[role="dialog"]', { state: 'detached' }); await d.settle()
      out.push(['從選單打開', await at(), 'r2:act 更多'])
      // 對話框開著時拿掉那一列:照「鍵盤移除接力」到下一列同一顆
      for (const show of ['held-renewed', 'held-renewed-swap']) {
        await page.evaluate(() => window.__show('blank')); await d.settle(); await page.evaluate((id) => window.__show(id), show); await d.settle()
        await page.focus('[data-see="r2"]'); await page.keyboard.press('Enter'); await page.waitForSelector('[role="dialog"] input:focus').catch(() => { throw new InstrumentError('對話框沒有打開') }); await d.settle()
        await page.evaluate(() => window.__renewed.drop('r2')); await d.settle(); await page.keyboard.press('Escape'); await page.waitForSelector('[role="dialog"]', { state: 'detached' }); await d.settle()
        out.push([`${show === 'held-renewed' ? '' : '換字、'}開著時拿掉那一列`, await at(), 'r3:act 看細節'])
      }
      return [out.every(([, got, want]) => got === want), out.map(([name, got]) => `${name}:${got}`).join(';')]
    } },
  ...[['E-dialog-keeps-focus', 'held-dialog', '換成新的'], ['E-dialog-column-gone', 'held-dialog-hides', '藏起一欄']].map(([id, show, what]) => ({
    id, group: 'held', show, what: `從某一列打開對話框,裡面握著焦點的那一顆不見、表格的欄同時${what} → 焦點留在對話框,不拉回底下的列`,
    run: async ({ page, d }) => {
      await page.evaluate((s) => window.__show(s), show); await d.settle(); await page.locator('[data-cell-id="r2:act"] [data-ask]').focus(); await page.keyboard.press('Enter'); await page.waitForSelector('[data-note]'); await d.settle()
      await page.locator('[data-note]').focus(); await page.keyboard.press('Enter'); await page.waitForSelector('[data-note]', { state: 'detached' }); await d.settle()
      const at = await page.evaluate(() => (document.activeElement.closest('[role="dialog"]') ? '對話框' : document.activeElement.closest('[data-cell-id]')?.dataset.cellId ?? document.activeElement.tagName))
      return [at === '對話框', at]
    } })),
  { id: 'E-column-gone', group: 'held', show: 'held-locked', what: '編輯中(打字、名單開著)、停在格上、在表頭、欄位選單開著時,那一欄被產品藏起或拿掉 → 退出編輯、不送出,焦點接到同一列的下一欄(最後一欄接上一欄),畫得出焦點框;放回來不自己打開',
    run: async ({ page, d }) => {
      const out = []
      const steps = [['name', '編輯中', 'site'], ['site', '編輯中', 'done'], ['stage', '編輯中', 'due'], ['owner', '編輯中', 'stage'], ['note', '編輯中', 'cost'], ['done', '停著', 'team'], ['name', '表頭', 'site'], ['note', '欄位選單', 'cost']]
      for (const how of ['hide', 'drop']) for (const [col, from, to] of steps) {
        await page.evaluate(() => { window.__afterCommit = null; window.__sent = []; window.__show('blank'); window.__show('held-locked') }); await d.settle(); await page.keyboard.press('Tab')
        const head = from === '表頭' || from === '欄位選單'
        await page.evaluate(([c, inHead]) => { const at = document.querySelector(inHead ? `[role="columnheader"][data-column-id="${c}"]` : `[data-cell-id="r2:${c}"]`); (inHead || ['site', 'done'].includes(c) ? [...at.querySelectorAll('button')].at(-1) : at).focus() }, [col, head]); await d.settle()
        if (from === '編輯中' || from === '欄位選單') { await page.keyboard.press('Enter'); await d.settle() }
        if (from === '編輯中' && ['name', 'site', 'note'].includes(col)) await page.keyboard.type('9')
        const opened = () => page.evaluate(() => !!document.querySelector('[data-case] input, [data-case] textarea, [data-radix-popper-content-wrapper]:not(:has([role="tooltip"]))'))
        if ((from === '編輯中' || from === '欄位選單') !== (await opened())) throw new InstrumentError(`${col} ${from}:開著的東西不對`)
        await page.evaluate(([c, h]) => window.__held.gone(c, h), [col, how]); await d.settle(); await d.settle()
        const at = await page.evaluate(() => { const a = document.activeElement, head = a.closest('[role="columnheader"]'), cell = a.closest('[data-cell-id]'); return head ? '表頭 ' + head.dataset.columnId : cell ? cell.dataset.cellId + (a === cell ? '' : ' ' + a.tagName) : a === document.body ? '頁面' : a.matches('[data-data-table-outer]') ? '表格' : a.tagName })
        const ring = await page.evaluate(() => { const a = document.activeElement; return a.matches(':focus-visible') && [a, a.closest('[role="columnheader"]')].some((el) => el && getComputedStyle(el).outlineStyle === 'solid') })
        const still = await opened(), sent = await page.evaluate(() => window.__sent)
        await page.evaluate(() => window.__held.gone()); await d.settle(); const again = await opened()
        out.push([at === (head ? `表頭 ${to}` : `r2:${to}`) && ring && !still && !again && !sent.length, `${how === 'hide' ? '藏' : '拿掉'} ${col}(${from}):${at}${ring ? '' : '、沒有框'}${still ? '、還開著' : ''}${again ? '、自己打開' : ''}${sent.length ? `、送出 ${sent}` : ''}`])
      }
      return [out.every(([ok]) => ok), out.map(([ok, text]) => (ok ? '' : '✗') + text).join(';')]
    } },
  { id: 'E-gone-to-sheet', group: 'held', show: 'held-locked-sheet', what: '試算表(編輯器在格子裡、浮在格子上)編輯中,那一欄被藏起或拿掉、浮在格子上時那一列被拿掉 → 焦點在表格本身,不掉到頁面;放回來不自己打開',
    run: async ({ page, d }) => {
      const out = [], open = () => page.evaluate(() => !!document.querySelector('[data-case] input, [data-case] textarea, [data-radix-popper-content-wrapper]:not(:has([role="tooltip"]))'))
      for (const show of ['held-locked-sheet', 'held-locked-over']) for (const col of ['name', 'stage', 'owner']) for (const how of ['hide', 'drop', ...(show === 'held-locked-over' ? ['row'] : [])]) {
        await page.evaluate((id) => { window.__afterCommit = null; window.__sent = []; window.__show('blank'); window.__show(id) }, show); await d.settle()
        await page.evaluate((c) => document.querySelector(`[data-cell-id="r2:${c}"]`).scrollIntoView({ inline: 'center', block: 'nearest' }), col); await d.settle()
        await clickCell(page, d, `r2:${col}`); await page.keyboard.press('Enter'); await d.settle(); if (col === 'name') await page.keyboard.type('9')
        if (!(await open())) throw new InstrumentError(`${show} ${col}:沒有進編輯`)
        await page.evaluate(([c, h]) => (h === 'row' ? window.__held.drop() : window.__held.gone(c, h)), [col, how]); await d.settle(); await d.settle()
        const at = await heldFocus(page), still = await open(), sent = await page.evaluate(() => window.__sent)
        await page.evaluate((h) => (h === 'row' ? window.__held.back() : window.__held.gone()), how); await d.settle(); const again = await open()
        out.push([at === '表格' && !still && !again && !sent.length, `${show === 'held-locked-over' ? '浮著 ' : ''}${{ hide: '藏', drop: '拿掉', row: '列沒了' }[how]} ${col}:${at}${still ? '、還開著' : ''}${again ? '、自己打開' : ''}${sent.length ? `、送出 ${sent}` : ''}`])
      }
      return [out.every(([ok]) => ok), out.map(([ok, text]) => (ok ? '' : '✗') + text).join(';')]
    } },
  ...[['page', 'held-emptied', '頁面上'], ['dialog', 'held-emptied-dialog', '對話框裡'], ['sheet', 'held-emptied-sheet', '側板裡']].map(([where, show, label]) => ({
    id: `E-cleared-${where}`, group: 'held', show, what: `${label},人員、多人、單選、日期、文字格編輯到一半資料清空(表格寬到要橫捲)→ 焦點在表格本身、再按 Tab 還在表格裡,不被晚一步收起的名單或月曆搬到看不見的捲動停點`,
    run: async ({ page, d }) => {
      const at = () => page.evaluate(() => { const el = document.activeElement; return el.matches('[data-data-table-outer]') ? '表格' : el.matches('[data-datatable-scroll-stop]') ? '捲動停點' : el.closest('[data-data-table-outer]') ? '表格裡' : el.tagName })
      const layers = (n) => page.waitForFunction((want) => !!document.querySelector('[data-radix-popper-content-wrapper]') === want, n)
      const seen = []
      for (const col of ['owner', 'team', 'stage', 'due', 'name']) {
        await page.evaluate(() => window.__held.back()); await d.settle(); await clickCell(page, d, `r2:${col}`); await layers(col !== 'name')
        const typing = await page.evaluate(() => !document.activeElement.matches('[data-cell-id]') && document.activeElement !== document.body)
        await page.evaluate(() => window.__held.clear()); await layers(false); await d.settle()
        const landed = await at(); await page.keyboard.press('Tab'); await d.settle()
        seen.push([col, typing && landed === '表格' && (await at()) === '表格裡', `${col}:${typing ? '' : '沒進編輯、'}${landed} → ${await at()}`])
      }
      return [seen.every(([, ok]) => ok), seen.map(([, , text]) => text).join(';')]
    } })),
  { id: 'E-row-gone-ends-edit', group: 'held', show: 'held', what: '正在編輯的那一列被產品拿掉 = 取消編輯:方向鍵、Ctrl+A 馬上能用;那一列放回來,編輯框不自己打開、不搶焦點',
    run: async ({ page, d }) => {
      const editing = () => page.evaluate(() => !!document.querySelector('[data-case] input'))
      const open = async (show) => {
        await page.evaluate((id) => { window.__afterCommit = null; window.__show(id) }, show); await d.settle()
        await clickCell(page, d, 'r2:name'); if (show === 'held-sheet') { await page.keyboard.press('Enter'); await d.settle() }
        if (!(await editing())) throw new InstrumentError(`${show}:沒有進編輯`)
        await page.evaluate(() => window.__held.drop()); await d.settle()
      }
      await open('held'); await page.evaluate(() => window.__held.back()); await d.settle()
      const back = await editing() ? '自己打開' : '沒有打開'
      await open('held-sheet'); await page.keyboard.press('ArrowDown'); await d.settle()
      const { cursor } = await readCells(page)
      await open('held-pick'); await page.keyboard.press('ControlOrMeta+a'); await d.settle()
      const { checked } = await readCells(page)
      return [back === '沒有打開' && cursor !== null && /^true( true){3}$/.test(checked), `放回來 ${back};試算表按 ↓ 游標在 ${cursor};可勾選按 Ctrl+A ${checked}`]
    } },
  { id: 'Q-root-esc', group: 'jump', show: 'up-dialog', what: '對話框裡可勾選的長表,勾著一列,用滑鼠點釘選欄的格再按 Esc → 先清掉勾選,對話框不關',
    run: async ({ page, d }) => {
      const at = await page.evaluate(() => { const box = document.querySelector('[data-datatable-hscroll]'), b = box.getBoundingClientRect(), r = [...box.querySelectorAll('[data-cell-id$=":c0"]')].map((el) => el.getBoundingClientRect()).find((r) => r.top > b.top + 60 && r.top + 20 < b.bottom); return r && [r.left + 20, r.top + 10] })
      if (!at || (await page.evaluate(() => window.__dialog)) !== '勾 1、關 0') throw new InstrumentError('釘選格不在畫面上,或一開始沒有勾著一列')
      await page.mouse.click(...at); await d.settle(); await page.keyboard.press('Escape'); await d.settle()
      const now = await page.evaluate(() => window.__dialog)
      return [now === '勾 0、關 0', `按 Esc 後 ${now}`]
    } },
  { id: 'Q-up-quiet', group: 'jump', show: 'up-left', what: '有換行欄、又釘了欄(左、右、左右都釘)或有列操作的長表,從最底一格一格往上捲 → 頁面收到 0 次「ResizeObserver loop」錯誤,總高一直在變時骨架仍對著內容(由瀏覽器帶的位置 = 捲動位置算出來的)',
    run: async ({ page, d }) => {
      const seen = []
      for (const [name, id] of [['釘左', 'up-left'], ['釘右', 'up-right'], ['左右都釘', 'up-both'], ['列操作', 'up-actions']]) {
        await page.evaluate(() => window.__show('blank')); await d.settle(); await page.evaluate((id) => window.__show(id), id); await d.settle() // 每種都從沒量過的新表開始
        const before = await page.evaluate(() => { const box = document.querySelector('[data-datatable-hscroll]'); box.scrollTop = 1e6; return box.scrollHeight }); await d.settle()
        const at = await page.locator('[data-datatable-hscroll]').boundingBox(); await page.mouse.move(1, 1); await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2) // 滑鼠在內容上,骨架才由瀏覽器帶
        const got = await loopsWhile(page, () => page.evaluate(async () => { const box = document.querySelector('[data-datatable-hscroll]'), film = box.querySelector('[data-row-shell-band="under"] > div'), y = (t) => parseFloat(t.split(' ')[1] ?? 0)
          let off = 0, led = 0
          for (let i = 0; i < 60; i++) { box.scrollTop -= 60; await new Promise((r) => requestAnimationFrame(r)); if (film.getAnimations().length) { led++; const gap = Math.abs(y(getComputedStyle(film).translate) - y(film.style.translate)), turn = film.clientHeight - film.parentElement.clientHeight; off = Math.max(off, Math.min(gap, turn - gap)) } }
          return [box.scrollHeight, off, led] }), d)
        const [tall, off, led] = got.back
        if (tall === before || led < 30) throw new InstrumentError(`${name}:沒有捲到沒量過的列(總高 ${before} → ${tall}),或骨架沒有由瀏覽器帶著(${led} 格)`)
        seen.push([name, got.loops, off])
      }
      return [seen.every(([, loops, off]) => loops === 0 && off <= 1), seen.map(([name, loops, off]) => `${name} ${loops} 次、骨架差 ${off.toFixed(1)}px`).join(';')]
    } },
  { id: 'Q-drag-width-quiet', group: 'jump', show: 'drag-wide', what: '釘了右欄的長表捲到中間,用滑鼠把換行欄拖窄再拖回來(列變高,放不下的列當場卸下)→ 頁面收到 0 次「ResizeObserver loop」錯誤',
    run: async ({ page, d }) => {
      await page.evaluate(() => { Object.assign(document.querySelector('[data-datatable-hscroll]'), { scrollTop: 12000, scrollLeft: 200 }) }); await d.settle() // 往右一點,把手才不在釘住的右欄底下
      const handle = await page.locator('[role=columnheader][data-column-id=c1] [role=separator]').boundingBox(), x = handle.x + handle.width / 2, y = handle.y + handle.height / 2
      const mounted = () => page.evaluate(() => document.querySelectorAll('[data-row-index]').length), counts = new Set()
      const { loops } = await loopsWhile(page, async () => {
        await page.mouse.move(x, y); await page.mouse.down()
        for (let i = 1; i <= 60; i++) { await page.mouse.move(x - (i <= 30 ? i : 60 - i) * 10, y); await page.evaluate(() => new Promise((r) => requestAnimationFrame(r))); counts.add(await mounted()) }
        await page.mouse.up()
      }, d)
      if (counts.size < 2) throw new InstrumentError(`拖寬時掛著的列數一直是 ${[...counts]}`)
      return [loops === 0, `${loops} 次;掛著的列數 ${Math.min(...counts)}–${Math.max(...counts)}`]
    } },
  { id: 'Q-again-bottom', group: 'jump', show: 'again-left', what: '釘了欄(左、右、左右都釘)、每列長字在不同欄的換行表捲到最底,換一份一樣的資料 → 位置不動、沒有捲動事件;再換成短的 → 列跟著變矮',
    run: async ({ page, d }) => {
      const seen = []
      for (const [name, id] of [['釘左', 'again-left'], ['釘右', 'again-right'], ['左右都釘', 'again-both']]) {
        await page.evaluate(() => window.__show('blank')); await d.settle(); await page.evaluate((id) => window.__show(id), id); await d.settle()
        await page.evaluate(() => { document.querySelector('[data-datatable-hscroll]').scrollTop = 1e6 }); await d.settle()
        const read = () => page.evaluate(() => { const box = document.querySelector('[data-datatable-hscroll]'); return [box.scrollTop, box.scrollHeight, window.__moved] })
        await page.evaluate(() => { window.__moved = 0; document.querySelector('[data-datatable-hscroll]').addEventListener('scroll', () => window.__moved++) })
        const [at, tall] = await read(); if (at < 100) throw new InstrumentError(`${name}:沒有捲到底(位置 ${at})`)
        await page.evaluate(() => window.__again(false)); await d.settle(); const [now, , moved] = await read()
        await page.evaluate(() => window.__again(true)); await d.settle(); const [, short] = await read()
        const spare = await page.evaluate(() => [...document.querySelectorAll('[data-datatable-panel="center"] [data-row-index]')].reduce((left, el) => left - el.offsetHeight, document.querySelector('[data-datatable-rows]').offsetHeight))
        seen.push([name, at, now, moved, tall, short, spare])
      }
      return [seen.every(([, at, now, moved, tall, short, spare]) => now === at && moved === 0 && short < tall && Math.abs(spare) <= 2), seen.map(([name, at, now, moved, tall, short, spare]) => `${name} ${at}→${now}、捲動事件 ${moved}、總高 ${tall}→${short}(列底下多 ${spare})`).join(';')]
    } },
  { id: 'Q-again-hidden', group: 'jump', show: 'again-both', what: '左右都釘的換行表捲到最底,藏起來(分頁籤切走),藏著時換一份一樣的資料,再打開 → 位置不動;藏著時換成短的 → 打開後列跟著變矮',
    run: async ({ page, d }) => {
      const read = () => page.evaluate(() => { const box = document.querySelector('[data-datatable-hscroll]'); return [box.scrollTop, box.scrollHeight] })
      const hidden = async (short) => { for (const step of [() => { document.querySelector('#before').parentElement.style.display = 'none' }, short ? () => window.__again(true) : () => window.__again(false), () => { document.querySelector('#before').parentElement.style.display = '' }]) { await page.evaluate(step); await d.settle() } }
      await page.evaluate(() => window.__show('blank')); await d.settle(); await page.evaluate(() => window.__show('again-both')); await d.settle()
      await page.evaluate(() => { document.querySelector('[data-datatable-hscroll]').scrollTop = 1e6 }); await d.settle()
      const [at, tall] = await read(); if (at < 100) throw new InstrumentError(`沒有捲到底(位置 ${at})`)
      await hidden(false); const [now] = await read()
      await hidden(true); const [, short] = await read()
      return [now === at && short < tall, `位置 ${at}→${now};換成短的,總高 ${tall}→${short}`]
    } },
  { id: 'Q-again-hidden-virtual', group: 'jump', show: 'again-virtual', what: '200 筆、釘了換行欄的表(同一種表;兩個換行欄高矮交錯的表,資料一開始就有或晚到),捲在四分之一、中間、最底:連著藏開三次、藏著時或打開的那一刻換一份一樣的資料 → 打開後每一格畫面,看得到的列都停在原處',
    run: async ({ page, d }) => {
      const out = []
      // 看得到的每一列離表頭多遠(虛擬捲動的位置會跟著上面量到的高換算,要比的是列,不是捲動位置)
      for (const [name, id] of [['同一種', 'again-virtual'], ['交錯左右', 'lanes-both'], ['交錯右', 'lanes-right'], ['交錯晚到', 'lanes-late']]) for (const [where, part] of [['四分之一', 0.25], ['中', 0.5], ['底', 1]]) {
        await page.evaluate(() => window.__show('blank')); await d.settle(); await page.evaluate((id) => window.__show(id), id); await d.settle()
        if (id === 'lanes-late') { await page.evaluate(() => window.__arrive()); await d.settle() }
        for (let k = 0; k < (part === 1 ? 6 : 1); k++) { await page.evaluate((part) => { const box = document.querySelector('[data-datatable-hscroll]'); box.scrollTop = Math.round((box.scrollHeight - box.clientHeight) * part) }, part); await d.settle() }
        out.push([name + where, await page.evaluate(async (part) => {
          const box = document.querySelector('[data-datatable-hscroll]'), tab = document.querySelector('#before').parentElement, frames = async (n, each) => { for (let i = 0; i < n; i++) { await new Promise((r) => requestAnimationFrame(r)); each?.() } }
          const seen = () => { const from = box.querySelector('[role=columnheader]').getBoundingClientRect().bottom, to = box.getBoundingClientRect().bottom; return new Map([...box.querySelectorAll('[data-datatable-panel="center"] [data-row-index]')].map((el) => [el.dataset.rowIndex, el.getBoundingClientRect()]).filter(([, r]) => r.bottom > from + 1 && r.top < to - 1).map(([i, r]) => [i, r.top - from])) }
          await frames(30) // 捲過去之後停穩:上面剛掛上的列量完、位置補好,才算「原處」
          const was = seen(), moved = []
          if (!was.size || was.has('0') || (part === 1 && !was.has('199'))) return null
          for (const how of ['藏開', '藏開', '藏開', '藏著換', '打開時換']) {
            let far = 0
            tab.style.display = 'none'; await frames(2); if (how === '藏著換') { window.__again(); await frames(2) }
            tab.style.display = ''; if (how === '打開時換') window.__again()
            await frames(8, () => { const now = seen(); far = Math.max(far, ...[...was].map(([i, y]) => Math.abs((now.get(i) ?? Infinity) - y))) })
            if (far > 1) moved.push(`${how}${Number.isFinite(far) ? ` ${Math.round(far)}px` : '後不見'}`)
          }
          return moved
        }, part)])
      }
      const lost = out.filter(([, moved]) => !moved); if (lost.length) throw new InstrumentError(`沒有捲到位:${lost.map(([name]) => name).join('、')}`)
      return [out.every(([, moved]) => !moved.length), out.map(([name, moved]) => `${name} ${moved.join('、') || '沒移'}`).join(';')]
    } },
  { id: 'Q-keep-place', group: 'keep', show: 'keep-virtual', what: '捲在中間、最底,刪掉上面一列、在最上面插一列、拿掉最上面看得到的那一列自己 → 其他看得到的列每一格畫面都停在原處(不虛擬又釘了欄、虛擬單行、虛擬換行、虛擬換行又釘了欄)',
    run: async ({ page, d }) => {
      const out = []
      for (const [name, id] of [['不虛擬釘欄', 'keep-pins'], ['虛擬單行', 'keep-virtual-flat'], ['虛擬換行', 'keep-virtual'], ['虛擬釘欄', 'keep-virtual-pins']]) for (const [where, part] of [['中', 0.5], ['底', 1]]) for (const how of ['刪', '插', '拿掉頂端']) {
        await keepAt(page, d, id, part)
        const moved = await movedBy(page, how)
        out.push([`${name}${where}${how}`, moved])
      }
      return [out.every(([, moved]) => moved <= 1), out.map(([name, moved]) => `${name} ${moved === 999 ? '有列不見' : moved}`).join('、')]
    } },
  { id: 'Q-keep-place-cross', group: 'keep', show: 'keep-30', what: '列數剛好跨過虛擬捲動門檻的那一次(30 → 31、31 → 30、30 → 200、200 → 10,以及跨過去再跨回來、兩次之間沒有別的重畫就跨回來;單行、換行、釘欄、勾選欄)→ 看得到的列每一格畫面都停在原處',
    run: async ({ page, d }) => {
      const out = [], drawn = () => page.evaluate(() => (document.querySelector('[data-datatable-rows] [data-datatable-panel="center"] > [data-index]') ? '虛擬' : '整張'))
      for (const [name, tail] of [['單行', '-flat'], ['換行', ''], ['釘欄', '-pins'], ['勾選欄', '-pick']]) for (const [n, ...hows] of [[30, '插', '刪', '插'], [30, '加很多'], [31, '刪', '插'], [31, '拿掉頂端'], [200, '剩十列', '全部', '剩十列']]) {
        if (n === 200 && tail === '-pick') continue
        await keepAt(page, d, n === 200 ? `keep-virtual${tail}` : `keep-${n}${tail}`, 0.5)
        for (const how of hows) {
          const was = await drawn(), moved = await movedBy(page, how), now = await drawn()
          if (was === now) throw new InstrumentError(`${name} ${n} 列${how}:沒有跨過門檻(${was} → ${now})`)
          out.push([`${name}${n}${how}`, moved])
          // 使用者在兩次之間又捲了一點
          await page.evaluate(() => { document.querySelector('[data-datatable-hscroll]').scrollTop -= 15 }); await d.settle()
        }
      }
      // 換回整張都畫,緊接著又換成虛擬捲動:中間一次重畫、一格畫面都沒有
      for (const [name, tail] of [['單行', '-flat'], ['換行', '']]) { await keepAt(page, d, `keep-31${tail}`, 0.5); out.push([`${name}31刪完馬上插`, await movedBy(page, ['刪', '插'])]) }
      return [out.every(([, moved]) => moved <= 1), out.map(([name, moved]) => `${name} ${moved === 999 ? '有列不見' : moved}`).join('、')]
    } },
  { id: 'Q-keep-place-hidden', group: 'keep', show: 'keep-30', what: '整張表藏著時(分頁籤切走)上面的列多了、少了一次或兩次,或打開的同一刻才換,跨不跨虛擬捲動門檻都有(單行、換行、釘欄)→ 打開後每一格畫面,看得到的列都停在原處;剛換完就藏起來、藏著又換一次也一樣',
    run: async ({ page, d }) => {
      const out = [], at = async (tail, n) => { await keepAt(page, d, n === 200 ? `keep-virtual${tail}` : `keep-${n}${tail}`, 0.5) }
      for (const [name, tail] of [['單行', '-flat'], ['換行', ''], ['釘欄', '-pins']]) for (const [n, ...away] of [[30, '刪'], [30, '插'], [30, '加很多'], [31, '刪'], [200, '刪'], [200, '插', '插'], [200, '剩十列']]) { await at(tail, n); out.push([`${name}${n}藏著${away.join('')}`, await movedBy(page, '', away)]) }
      for (const n of [30, 200]) { await at('', n); out.push([`換行${n}打開時插`, await movedBy(page, '插', [])]) }
      // 捲到一半就切走:最後那一點還沒回報,以回報過的位置為準
      for (const n of [30, 200]) { await at('', n); out.push([`換行${n}捲一點就藏又刪`, await movedBy(page, '', ['捲一點', '刪'])]) }
      for (const [name, tail] of [['換行', ''], ['釘欄', '-pins']]) {
        await at(tail, 200); const was = await page.evaluate((look) => new Function('return ' + look)()(), KEEP_LOOK)
        await page.evaluate(() => { window.__keep('插'); document.querySelector('#before').parentElement.style.display = 'none' }); await d.settle()
        await page.evaluate(() => window.__keep('刪')); await d.settle(); await page.evaluate(() => { document.querySelector('#before').parentElement.style.display = '' }); await d.settle()
        const now = new Map(await page.evaluate((look) => new Function('return ' + look)()(), KEEP_LOOK)); out.push([`${name}200插完就藏又刪`, Math.max(...was.map(([no, y]) => (now.has(no) ? Math.round(Math.abs(now.get(no) - y)) : 999)))])
      }
      return [out.every(([, moved]) => moved <= 1), out.map(([name, moved]) => `${name} ${moved === 999 ? '有列不見' : moved}`).join('、')]
    } },
  { id: 'Q-keep-place-own-scroll', group: 'keep', show: 'keep-30', what: '整張表藏著時上面的列多了、少了,打開的同時產品自己捲(停在剛新增的那一列、捲回最上面)→ 停在產品捲到的位置,不被放回原處',
    run: async ({ page, d }) => {
      const out = []
      // 兩種時機:在按鈕的事件裡打開 → 捲動那一筆先到;在畫面更新的回呼裡打開 → 同一格就先量到尺寸
      for (const [name, tail] of [['單行', '-flat'], ['換行', '']]) for (const n of [30, 200]) for (const how of ['刪', '插']) for (const to of ['最上面', '最底']) for (const at of ['事件裡', '畫面更新裡']) {
        if (to === '最底' && name === '換行' && n === 200) continue // 底下的列掛上才量得到多高,底會跟著長,不是這裡要量的
        await keepAt(page, d, n === 200 ? `keep-virtual${tail}` : `keep-${n}${tail}`, 0.5)
        const label = `${name}${n}藏著${how}、${at}打開時捲到${to}`, [asked, soon] = await page.evaluate(async ({ how, to, at }) => {
          const box = document.querySelector('[data-datatable-hscroll]'), tab = document.querySelector('#before').parentElement, frames = async (n) => { for (let i = 0; i < n; i++) await new Promise((r) => requestAnimationFrame(r)) }
          tab.style.display = 'none'; await frames(3); window.__keep(how); await frames(3); if (at === '事件裡') await new Promise((r) => setTimeout(r)); tab.style.display = ''; const end = () => box.scrollHeight - box.clientHeight, asked = to === '最底' ? end() : 0; box.scrollTop = asked
          await frames(12); return [asked, Math.round(Math.abs(box.scrollTop - Math.min(asked, end())))]
        }, { how, to, at })
        // 停捲的判定(150ms 的計時器)到了還會再補一次位置,第 12 格趕不趕得上看機器快慢:等計時器都到了再量一次
        await untilSettled(page, label)
        out.push([label, Math.max(soon, await page.evaluate((asked) => { const box = document.querySelector('[data-datatable-hscroll]'); return Math.round(Math.abs(box.scrollTop - Math.min(asked, box.scrollHeight - box.clientHeight))) }, asked))])
      }
      return [out.every(([, off]) => off <= 1), out.map(([name, off]) => `${name} 差 ${off}`).join('、')]
    } },
  { id: 'Q-keep-place-interrupted', group: 'keep', show: 'keep-31', what: '轉場(startTransition)換資料、重畫到一半被別的更新打斷,那一遍丟掉重來(別的更新換了別的資料,或只是無關的重畫)→ 看得到的列每一格畫面都停在原處;列數跨過虛擬捲動門檻、沒跨過、釘了欄都一樣',
    run: async ({ page, d }) => {
      const out = []
      // 丟掉的那一遍隨後會補做(先換上的那一次,再補上它):補做之後不可以又跨回去,「剛跨出去馬上跨回來」由 Q-keep-place-cross 判,在這裡看時機、時紅時綠
      for (const [name, id, how, then] of [['跨回整張都畫', 'keep-31', '拿掉頂端'], ['跨回整張都畫、列變很少', 'keep-virtual', '剩十列'], ['跨回整張都畫、釘欄', 'keep-31-pins', '拿掉頂端'], ['換成虛擬', 'keep-30', '插'], ['沒跨過、上面多一列', 'keep-virtual', '插'], ['沒跨過、上面少一列', 'keep-virtual', '刪'], ['沒跨過、少了最上面那一列', 'keep-virtual', '拿掉頂端'], ['沒跨過、釘欄', 'keep-virtual-pins', '拿掉頂端'], ['丟掉的那一遍跨過、換上的沒跨', 'keep-31', '刪', '插'], ['丟掉的那一遍沒跨、換上的跨過', 'keep-31', '插', '刪兩列']]) {
        await keepAt(page, d, id, 0.5)
        const { far, lost } = await page.evaluate(async ({ how, then, look }) => {
          const seen = new Function('return ' + look)(), all = seen(), was = how === '拿掉頂端' ? all.slice(1) : all; window.__keepNo = all[0][0]
          let far = 0, lost = null; window.__keepLate(how, then).then((n) => { lost = n })
          for (let i = 0; i < 12 || lost === null; i++) { await new Promise((q) => requestAnimationFrame(q)); const now = new Map(seen()); far = Math.max(far, ...was.map(([no, y]) => (now.has(no) ? Math.round(Math.abs(now.get(no) - y)) : 999))) }
          return { far, lost }
        }, { how, then, look: KEEP_LOOK })
        if (!lost) throw new InstrumentError(`${name}:重畫沒有被打斷`)
        out.push([name, far]); await d.settle()
      }
      return [out.every(([, far]) => far <= 1), out.map(([name, far]) => `${name} ${far === 999 ? '有列不見' : far}`).join('、')]
    } },
  { id: 'Q-gone-while-growing', group: 'keep', show: 'keep-virtual', what: '一列正在長高的同一張畫面裡,整張表被拿掉(離開那一頁)→ 頁面不丟錯(BL-1599)',
    run: async ({ page, d }) => {
      await keepAt(page, d, 'keep-virtual', 0.5)
      // 同一個畫面更新裡先長高、再拿掉:量尺寸的通知到的時候,「拿掉」還排著沒做,表格自己同步重畫會把它一起做掉
      const grew = await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => {
        const row = [...document.querySelectorAll('[data-datatable-panel="center"] [data-row-index]')].at(3), more = document.createElement('div'); more.style.height = '120px'; row?.append(more)
        window.__show('blank'); requestAnimationFrame(() => requestAnimationFrame(() => done(!!row))) })))
      if (!grew) throw new InstrumentError('找不到要長高的那一列')
      await d.settle()
      return [true, '拿掉之後沒有丟錯'] // 丟了的話由 ds-source-rows.mjs 判這一列紅
    } },
  { id: 'Q-keep-place-more', group: 'keep', show: 'keep-virtual', what: '捲到最底停住,底下再載入 50 列(虛擬捲動;單行、換行、釘欄)→ 當場就掛滿捲動用的緩衝、原本掛著的一列都不卸,看得到的列每一格畫面都停在原處(先少掛、之後再補的寫法試過退回:按完馬上快捲,空白變多;BL-1619);停在中間時再載入,整張只重畫一次',
    run: async ({ page, d }) => {
      const out = [], on = `() => [...document.querySelectorAll('[data-datatable-panel="center"] [data-row-index]')].map((row) => +row.dataset.rowIndex)`
      for (const [name, tail] of [['單行', '-flat'], ['換行', ''], ['釘欄', '-pins']]) {
        await keepAt(page, d, `keep-virtual${tail}`, 1)
        const seen = await page.evaluate(async ({ on, look }) => {
          const mounted = new Function('return ' + on)(), at = new Function('return ' + look)(), was = mounted(), from = at(); window.__keep('再載入'); const soon = mounted(); let far = 0
          for (let i = 0; i < 12; i++) { await new Promise((q) => requestAnimationFrame(q)); const now = new Map(at()); far = Math.max(far, ...from.map(([no, y]) => (now.has(no) ? Math.round(Math.abs(now.get(no) - y)) : 999))) }
          return { far, added: soon.filter((i) => !was.includes(i)).length, lost: was.filter((i) => !soon.includes(i)).length, was: was.length }
        }, { on, look: KEEP_LOOK })
        if (seen.was < 12) throw new InstrumentError(`${name}:載入前只掛著 ${seen.was} 列,不是「捲過、補滿了」的樣子`)
        out.push([name, seen])
      }
      await keepAt(page, d, 'keep-virtual-flat', 0.5); await untilSettled(page, '停在中間')
      const drawn = () => page.evaluate(() => (window.__dtRowRenderStats ??= { fresh: 0, renders: 0, missIdx: {} }).renders)
      const from = await drawn(); await page.evaluate(() => window.__keep('再載入')); await untilSettled(page, '停在中間再載入'); const redrawn = (await drawn()) - from
      if (!redrawn) throw new InstrumentError('載入之後沒有數到重畫')
      const once = REACT19_STRICT ? 2 : 1 // 使用端開發模式(--react19-strict)把元件函式多跑一次,重畫一次數到 2;多畫一次照樣超過
      return [redrawn === once && out.every(([, seen]) => seen.added >= 8 && seen.lost === 0 && seen.far <= 1), out.map(([name, seen]) => `${name}:當場多掛 ${seen.added} 列、卸掉 ${seen.lost} 列、看得到的列移了 ${seen.far === 999 ? '(有列不見)' : seen.far}`).join(' | ') + ` | 停在中間再載入:整張重畫 ${redrawn} 次`]
    } },
  { id: 'Q-keep-place-sorted', group: 'keep', show: 'keep-virtual', what: '換行的表(虛擬捲動)剛打開、捲過之後停住,整份倒過來排 → 新掛的列不超過看得到的加兩側各 5 列(捲過停住的再多 5 列:量到真高時位置往下推,會換掉幾列;不照估計高多掛、量到真高又卸,也不補滿捲動用的緩衝);高的列換成矮很多的列,同一張畫面就掛滿、不留空白(BL-1618)',
    run: async ({ page, d }) => {
      const out = []
      for (const [name, id, part] of [['剛打開', 'keep-virtual-room', 0], ['捲過停住', 'keep-virtual-room', 0.25], ['高的換成矮的', 'keep-virtual-tall', 0]]) {
        await keepAt(page, d, id, part); await untilSettled(page, name) // 停捲的計時器也到了:還沒停就排序是另一條路
        const [was, soon] = await page.evaluate(() => {
          const box = document.querySelector('[data-datatable-hscroll]'), row = '[data-row-index]', added = new Set()
          const take = (list) => { for (const { addedNodes } of list) for (const el of addedNodes) if (el.nodeType === 1) for (const one of [el, ...el.querySelectorAll(row)]) if (one.matches(row)) added.add(one) } // 掛上又卸掉的也算,所以不看它還在哪一區
          const watch = new MutationObserver(take); watch.observe(box, { childList: true, subtree: true })
          const look = () => { take(watch.takeRecords()); const from = box.querySelector('[role=columnheader]').getBoundingClientRect().bottom, to = box.getBoundingClientRect().top + box.clientHeight, on = [...box.querySelectorAll(row)].map((el) => el.getBoundingClientRect()).filter((q) => q.bottom > from + 1 && q.top < to - 1); return { rows: on.length, bare: Math.round(on.length ? Math.max(0, Math.min(...on.map((q) => q.top)) - from) + Math.max(0, to - Math.max(...on.map((q) => q.bottom))) : to - from), added: added.size } }
          window.__sortLook = look; const was = look(); window.__keep('倒'); return [was, look()]
        })
        await untilSettled(page, `${name}倒過來排`); const end = await page.evaluate(() => window.__sortLook())
        if (soon.added < 5) throw new InstrumentError(`${name}:倒過來排之後只新掛 ${soon.added} 列,沒有換掉整批`)
        if (name === '高的換成矮的' && was.rows > 6) throw new InstrumentError(`${name}:換之前就看得到 ${was.rows} 列,不夠高`)
        out.push([name, was, soon, end])
      }
      return [out.every(([name, was, soon, end]) => soon.bare <= Math.max(1, was.bare) && end.bare <= Math.max(1, was.bare) && end.added <= end.rows + (name === '捲過停住' ? 15 : 10)), out.map(([name, was, soon, end]) => `${name}(看得到 ${was.rows} → ${end.rows} 列):當場新掛 ${soon.added} 列、空 ${soon.bare}px,停住時一共新掛過 ${end.added} 列`).join(' | ')]
    } },
  { id: 'Q-keep-tail', group: 'keep', show: 'keep-virtual-flat', what: '剛打開就捲,最後幾下加起來不到一列才停(滑順捲動、觸控板都這樣;虛擬捲動)→ 停下就把兩側補滿捲動用的緩衝,不停在剛打開的 5 列;再捲兩次也一樣;剛打開只橫捲、停下也一樣補滿(BL-1618 的第一版兩種都只停在 5 列)',
    run: async ({ page, d }) => {
      await keepAt(page, d, 'keep-virtual-flat', 0)
      const out = [], spare = () => { const box = document.querySelector('[data-datatable-hscroll]'), from = box.querySelector('[role=columnheader]').getBoundingClientRect().bottom, to = box.getBoundingClientRect().top + box.clientHeight, all = [...box.querySelectorAll('[data-datatable-panel="center"] [data-row-index]')].map((el) => el.getBoundingClientRect()); return [all.filter((q) => q.bottom <= from + 1).length, all.filter((q) => q.top >= to - 1).length] }
      for (const _ of [1, 2, 3]) {
        const tail = await page.evaluate(async () => {
          const box = document.querySelector('[data-datatable-hscroll]'), beat = () => new Promise((q) => requestAnimationFrame(q)), size = box.querySelector('[data-row-index]').getBoundingClientRect().height, rows = () => box.querySelector('[data-row-index]')?.dataset.rowIndex
          for (let i = 0; i < 5; i++) { box.scrollTop += size * 3; await beat() }
          box.scrollTop = Math.round(Math.round(box.scrollTop / size) * size) + 2; await beat(); await beat()
          const was = rows(); let px = 0
          for (const step of [6, 4, 3, 2, 1]) { box.scrollTop += step; px += step; await beat() }
          return { px: was === rows() ? px : 0, size }
        })
        if (!tail.px || tail.px >= tail.size) throw new InstrumentError(`最後幾下換了列或超過一列(${tail.px}px,一列 ${tail.size}px),不是要量的情形`)
        await untilSettled(page, '捲完停住')
        out.push(await page.evaluate(spare))
      }
      await keepAt(page, d, 'keep-virtual-flat', 0)
      await page.evaluate(() => { document.querySelector('[data-data-table-outer]').parentElement.style.width = '260px' }); await untilSettled(page, '變窄')
      const [, fresh] = await page.evaluate(spare), across = await page.evaluate(async () => { const box = document.querySelector('[data-datatable-hscroll]'); for (let i = 0; i < 4; i++) { box.scrollLeft += 15; await new Promise((q) => requestAnimationFrame(q)) } return { x: box.scrollLeft, y: box.scrollTop } })
      if (fresh > 6 || across.x < 15 || across.y) throw new InstrumentError(`只橫捲那一段:開始前底下已經掛 ${fresh} 列、橫捲了 ${across.x}px、直捲了 ${across.y}px,不是要量的情形`)
      await untilSettled(page, '橫捲完停住'); const [, side] = await page.evaluate(spare)
      return [out.every(([above, below]) => above >= 9 && below >= 8) && side >= 8, `停住後畫面外掛著的列(上/下),三次:${out.map((one) => one.join('/')).join('、')};只橫捲完停住,底下 ${fresh} → ${side}`]
    } },
  { id: 'Q-keep-place-filter', group: 'keep', show: 'keep-virtual', what: '捲在中間,篩掉一半的列 → 還在的第一列停在原處,同一張表虛擬、不虛擬都一樣',
    run: async ({ page, d }) => {
      const look = () => page.evaluate((look) => new Function('return ' + look)()(), KEEP_LOOK), out = []
      for (const [name, id] of [['不虛擬', 'keep-pins'], ['虛擬', 'keep-virtual-pins']]) {
        await keepAt(page, d, id, 0.75); const top = (await look()).find(([, y]) => y >= 0); if (!top) throw new InstrumentError(`${name}:捲到中間後畫面裡沒有列`)
        const [no, y] = top; await page.evaluate((no) => { window.__keepNo = no; window.__keep('篩') }, no); await d.settle(); const now = new Map(await look()).get(no)
        out.push([name, now === undefined ? 999 : Math.round(Math.abs(now - y))])
      }
      return [out.every(([, moved]) => moved <= 1), out.map(([name, moved]) => `${name} ${moved === 999 ? '那一列不見' : moved}`).join('、')]
    } },
  { id: 'Q-keep-place-rolling', group: 'keep', show: 'keep-virtual-flat', what: '滾輪正在捲時篩掉一半、再取消篩選(虛擬捲動)→ 位置跟著內容搬很遠,或列變少被收回到底,看得到的列照樣當場掛滿,不閃成載入灰條',
    run: async ({ page, d }) => {
      const out = []
      for (const [name, part] of [['中間', 0.4], ['快到底', 0.95]]) {
        await keepAt(page, d, 'keep-virtual-flat', part); const at = await page.evaluate(() => { const b = document.querySelector('[data-datatable-hscroll]').getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2] }); await page.mouse.move(...at)
        const seen = []
        for (let i = 0; i < 6; i++) {
          await page.mouse.wheel(0, i % 2 ? -60 : 60)
          seen.push(await page.evaluate(async ({ how, src }) => {
            const box = document.querySelector('[data-datatable-hscroll]'), beat = () => new Promise((q) => requestAnimationFrame(q)); await beat(); await beat()
            const was = box.scrollTop; window.__keepNo = new Function('return ' + src)()()[0][0]; window.__keep(how); await beat(); await beat()
            const from = box.querySelector('[role=columnheader]').closest('[role=row]').getBoundingClientRect().bottom, to = box.getBoundingClientRect().top + box.clientHeight, on = [...box.querySelectorAll('[data-row-index]')].map((el) => el.getBoundingClientRect()).filter((r) => r.bottom > from && r.top < to)
            return [how, Math.round(on.length ? Math.max(0, Math.min(...on.map((r) => r.top)) - from) + Math.max(0, to - Math.max(...on.map((r) => r.bottom))) : to - from), Math.round(Math.abs(box.scrollTop - was))]
          }, { how: i % 2 ? '全部' : '篩', src: KEEP_LOOK }))
          if (i % 2) await d.settle()
        }
        out.push([name, seen])
      }
      return [out.every(([, seen]) => seen.every(([, bare, far]) => bare <= 1 && far > 400)), out.map(([name, seen]) => `${name}(沒掛到列的高/位置搬了多遠):${seen.map(([how, bare, far]) => how + ' ' + bare + '/' + far).join('、')}`).join(' | ')]
    } },
  { id: 'Q-keep-place-not', group: 'keep', show: 'keep-virtual', what: '不補的(虛擬捲動,或這一列剛好讓它變成虛擬捲動):捲在最上面時插一列 → 新的一列整列看得到;整份倒過來排、把第一列搬到最後 → 停在第幾列,不追著原本那一列跑',
    run: async ({ page, d }) => {
      const first = async () => (await page.evaluate((look) => new Function('return ' + look)()(), KEEP_LOOK))[0][0]
      const tops = []
      for (const id of ['keep-virtual', 'keep-30']) { await keepAt(page, d, id, 0); await page.evaluate(() => window.__keep('插')); await d.settle(); tops.push((await page.evaluate((look) => new Function('return ' + look)()(), KEEP_LOOK))[0]) }
      const after = async (how, place) => { await keepAt(page, d, 'keep-virtual-flat', 0.25); const was = +(await first()); await page.evaluate((how) => window.__keep(how), how); await d.settle(); return [how, was, place(+(await first()))] }
      const seen = [await after('倒', (no) => 199 - no), await after('搬', (no) => no - 1)]
      return [tops.every(([no, y]) => no === '新' && y > -1) && seen.every(([, was, now]) => now === was), `最上面第一列:${tops.map(([no, y]) => `「${no}」離表頭 ${Math.round(y)}`).join('、')};看得到的第一列在第幾列:${seen.map(([how, was, now]) => `${how} ${was}→${now}`).join('、')}`]
    } },
  { id: 'Q-width-ground', group: 'width', show: 'ground-width', what: '深色、底色跟著容器的寬換的表:旁邊的欄一次次變寬變窄 → 墊在下面的底色每次都跟剛掛上時一樣',
    run: async ({ page, d }) => {
      const ground = () => ['[data-datatable-hscroll]', '.dtScrollBackdrop', '.dtHeaderBand'].map((q) => { const el = document.querySelector(q), y = el && getComputedStyle(el); return y && `${y.backgroundColor}/${y.getPropertyValue('--dt-surface')}` }).join(' ')
      await page.evaluate(() => { document.documentElement.dataset.theme = 'dark' })
      const fresh = {}
      for (const [w, id] of [[400, 'ground-narrow'], [700, 'ground-width']]) { await page.evaluate((id) => window.__show(id), id); await d.settle(); fresh[w] = await page.evaluate(ground) }
      const order = [400, 700, 400, 700], seen = await widths(page, d, order, ground)
      await page.evaluate(() => { document.documentElement.dataset.theme = 'light' })
      if (fresh[400] === fresh[700]) throw new InstrumentError(`兩種寬的底色一樣,量不出來:${fresh[400]}`)
      return [seen.every((c, i) => c === fresh[order[i]]), `窄 ${fresh[400]}、寬 ${fresh[700]};依序 ${seen.map((c, i) => (c === fresh[order[i]] ? '對' : c)).join(' ')}`]
    } },
  { id: 'W-paged-outside', group: 'paged', show: 'paged-pairs-0', what: '有分頁的表沒資料、載入中:在外層裡的位置、大小、每一個算好的樣式,跟沒開分頁的同一張表相同',
    run: async ({ page, d }) => {
      const out = [], all = new Map() // 哪一種狀態 → 四批合起來量到幾種外層、藏著的有幾種
      // 表格根節點每一個算好的樣式都比(藏著的不比 display:藏在上一層時自己的不是 none)
      const looks = () => page.evaluate(() => [...document.querySelectorAll('[data-pair]')].flatMap((pair) => { const [a, b] = [...pair.querySelectorAll('[data-data-table-outer]')], x = getComputedStyle(a), y = getComputedStyle(b); return [...y].filter((k) => !k.startsWith('--') && x.getPropertyValue(k) !== y.getPropertyValue(k) && (k !== 'display' || a.getClientRects().length)).map((k) => `${pair.dataset.pair} 的 ${k}:${x.getPropertyValue(k)} ≠ ${y.getPropertyValue(k)}`) }))
      for (const part of [0, 1, 2, 3]) {
        if (part) { await page.evaluate((id) => window.__show(id), `paged-pairs-${part}`); await page.waitForSelector(`[data-case="paged-pairs-${part}"]`, { state: 'attached', timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError(`分頁表的對照第 ${part} 批沒有畫出來`) }); await d.settle() }
        for (const [name, loading, theme] of [['沒資料', false, 'light'], ['載入中', true, 'light'], ['載入中→沒資料', false, 'light'], ['深色', false, 'dark']]) {
          await page.evaluate(([x, theme]) => { document.documentElement.dataset.theme = theme; window.__loading(x) }, [loading, theme]); await d.settle()
          const seen = await page.evaluate(() => [...document.querySelectorAll('[data-pair]')].map((pair) => [pair.dataset.pair, [...pair.children].map((side) => {
            const at = side.getBoundingClientRect(), table = side.querySelector('[data-data-table-outer]'), px = (el) => { const r = el.getBoundingClientRect(); return [r.left - at.left, r.top - at.top, r.width, r.height].map(Math.round).join(' ') }
            let opacity = 1; for (let el = table; el !== side; el = el.parentElement) if (el.getClientRects().length) opacity *= getComputedStyle(el).opacity
            return `表格 ${table.getClientRects().length ? px(table) + '、表頭 ' + px(table.querySelector('[role="columnheader"]')) : '藏著'}、下一段 ${px(side.querySelector('p:last-child'))}、透明度 ${opacity}、底 ${getComputedStyle(table.querySelector('[data-datatable-hscroll]')).backgroundColor}`
          })]))
          const [count, hid] = all.get(name) ?? [0, 0]; all.set(name, [count + seen.length, hid + seen.filter(([, [, b]]) => /藏著/.test(b)).length])
          for (const [id, [a, b]] of seen) if (a !== b) out.push(`${name} ${id}:${a} ≠ ${b}`)
          for (const x of await looks()) out.push(`${name} ${x}`)
        }
      }
      const total = await page.evaluate(() => window.__pairs)
      if (total < 20 || all.size !== 4 || [...all.values()].some(([count, hid]) => count !== total || hid !== 1)) throw new InstrumentError(`分頁表的對照沒有畫出來:該有 ${total} 種,${[...all].map(([name, [count, hid]]) => `${name} ${count} 種、藏著 ${hid}`).join(';')}`)
      await page.evaluate(() => { document.documentElement.dataset.theme = 'light' })
      return [!out.length, out.length ? `${out.length} 種不同:${out.slice(0, 4).join(';')}` : '每一種都相同']
    } },
  { id: 'W-paged-first-frame', group: 'paged', show: 'paged-fill', what: '有分頁、撐滿高度的表剛掛上的第一格就在外框裡,不先蓋住下面的東西(BL-1370)',
    run: async ({ page, d }) => {
      const over = {}
      for (const [name, to] of [['載入中', { h: 300, loading: true }], ['沒資料', { h: 100 }], ['載入中 pb-6', { h: 300, loading: true, own: 'pb-6' }]]) {
        over[name] = await page.evaluate(async (to) => {
          window.__fill({ ...to, key: Math.random() })
          const look = () => { const t = document.querySelector('[data-frame] [data-data-table-outer]'); return t && Math.max(0, Math.round(t.getBoundingClientRect().bottom - document.querySelector('[data-frame]').getBoundingClientRect().bottom)) }
          const seen = []
          while (seen.length < 2) { await new Promise((ok) => requestAnimationFrame(ok)); const now = look(); if (now !== null) seen.push(now) }
          return seen
        }, to)
        await d.settle(); over[name].push(await page.evaluate(() => Math.max(0, Math.round(document.querySelector('[data-frame] [data-data-table-outer]').getBoundingClientRect().bottom - document.querySelector('[data-frame]').getBoundingClientRect().bottom))))
        await page.evaluate(() => window.__fill(null)); await d.settle()
      }
      return [Object.values(over).flat().every((px) => px === 0), `超出外框(前兩格、停下來)${JSON.stringify(over)}`]
    } },
  { id: 'W-paged-focus-ring', group: 'paged', show: 'paged-focus', what: '有分頁的試算表沒資料時用 Tab 走到 → 焦點框跟沒開分頁的同一張表相同',
    run: async ({ page, d }) => {
      const rings = []
      for (const id of ['with', 'without']) {
        await page.locator(`#${id}`).focus()
        for (let i = 0; i < 12 && !(await page.evaluate(() => document.activeElement?.matches('[data-data-table-outer]'))); i++) await page.keyboard.press('Tab')
        await d.settle()
        rings.push(await page.evaluate(() => { const at = document.activeElement; if (!at?.matches('[data-data-table-outer]')) return null; return [undefined, '::after'].map((part) => { const y = getComputedStyle(at, part); return [y.outlineStyle, y.outlineWidth, y.outlineColor, y.outlineOffset].join(' ') }).join('、') }))
      }
      if (rings.includes(null) || !/^solid 2px/.test(rings[1])) throw new InstrumentError(`Tab 走不到表格,或沒開分頁的那張沒有框:${JSON.stringify(rings)}`)
      return [rings[0] === rings[1], JSON.stringify(rings)]
    } },
  { id: 'W-paged-above', group: 'paged', show: 'paged-above', what: '沒資料的分頁表下面接一張撐滿高度的表 → 下面那張剛好用完剩下的高,上面那張變矮時跟著長',
    run: async ({ page, d }) => {
      const out = []
      for (const loading of [true, false]) {
        await page.evaluate((x) => window.__loading(x), loading); await d.settle(); await page.waitForTimeout(200) // 固定等待:換完之後畫面要停住,沒有元素可以等
        out.push(await page.evaluate(() => { const [a, b] = document.querySelectorAll('[data-frame] [data-data-table-outer]'); return { 上面: Math.round(a.getBoundingClientRect().height), 離外框底: Math.round(document.querySelector('[data-frame]').getBoundingClientRect().bottom - b.getBoundingClientRect().bottom) } }))
      }
      if (out[0].上面 === out[1].上面) throw new InstrumentError(`上面那張沒有變矮:${JSON.stringify(out)}`)
      return [out.every((x) => x.離外框底 === 0), JSON.stringify(out)]
    } },
  pickRow(false), pickRow(true),
  editRow('B-edit-pinned', 'edit', '橫捲之後點釘選欄(左、右)的格子進編輯、打字、結束 → 捲動位置不動', ['c0', 'c1', 'c6', 'c7'], 'click'),
  editRow('B-edit-pinned-sheet', 'edit-sheet', '同上,試算表模式選到再按 Enter', ['c0', 'c1', 'c6', 'c7'], 'enter'),
  editRow('B-edit-covered', 'edit', '點中間欄被蓋住一段的格子進編輯 → 整格讓出來,打字時也是', ['c2', 'c4'], 'click'),
  dragRow('D-row-edges', '拖列停在上下緣 → 觸發區與每一下的量從表身算起(表頭不算在內)', undefined, (g) => [
    { at: '表頭正中', y: (g.head + g.top) / 2 }, { at: '表頭下 24', y: g.top + 24 }, { at: '表頭下 60', y: g.top + 60 }, { at: '中間', y: (g.top + g.bottom) / 2 }, { at: '底上 24', y: g.bottom - 24 }]),
  dragRow('D-row-sides', '拖列停在左右 → 捲左右;斜著停,上下左右一起捲', undefined, (g) => [
    { at: '左緣內 10', x: g.left + 10, y: (g.top + g.bottom) / 2 }, { at: '右上', x: g.right - 10, y: g.top + 24 }], true),
  dragRow('D-column-sideways-only', '拖欄(指標就在表頭上)→ 只捲左右,列不會往上跑', 'c2', (g) => [{ at: '中間' }, { at: '左緣內 10', x: g.left + 10 }], true),
  { id: 'D-pinned-order', group: 'drag', show: 'drag-pins', what: '把第二個釘選欄拖到第一個前面 → 中間那一塊的橫向位置不動',
    run: async ({ page, d }) => {
      await startDrag(page, d, (g) => ({ x: g.left + 170 }), 'c1')
      const step = await stepNow(page)
      const left = await page.evaluate(() => document.querySelector('[data-datatable-hscroll]').scrollLeft)
      await page.mouse.up()
      return [step === null && left === 300, `${say(step)},橫向 300 → ${left}`]
    } },
  { id: 'D-outer-first', group: 'drag', show: 'drag-page', what: '拖列停在外層頁面的上緣 → 捲的是頁面,表不動;回到表裡才換表捲',
    run: async ({ page, d }) => {
      await page.evaluate(() => { document.getElementById('page').scrollTop = 560 })
      const g = await startDrag(page, d, (geo) => ({ y: geo.outer + 10 }))
      const outside = await stepNow(page)
      await page.evaluate(() => { document.getElementById('page').scrollTop = 560 })
      await page.mouse.move(g.left + 60, g.outer + 130, { steps: 3 })
      const inside = await stepNow(page)
      await page.mouse.up()
      return [outside?.to === 'page' && outside.y < 0 && inside?.to !== 'page', `頁面上緣 ${say(outside)};往下 120 ${say(inside)}`]
    } },
  { id: 'D-stops', group: 'drag', show: 'drag', what: '放開、按 Esc 取消、表格整張拿掉 → 都停下來',
    run: async ({ page, d }) => {
      const out = []
      for (const [how, end] of [['放開', () => page.mouse.up()], ['Esc', () => page.keyboard.press('Escape')], ['拿掉', () => page.evaluate(() => window.__show('radio'))]]) {
        await page.evaluate(() => window.__show('drag'))
        await d.settle()
        await startDrag(page, d, (g) => ({ y: g.top + 24 }))
        const during = await stepNow(page)
        if (during?.to !== 'box') throw new InstrumentError(`${how}之前沒有在捲`)
        await end()
        await page.evaluate(() => new Promise((ok) => setTimeout(ok, 50))) // 固定等待:結束前已經排好的那一下先跑完,再看有沒有停(捲動間隔 5ms)
        const after = await stepNow(page)
        await page.mouse.up()
        out.push([after === null, `${how} ${say(after)}`])
      }
      return [out.every(([ok]) => ok), out.map(([, text]) => text).join(';')]
    } },
  groupRow('radio'), groupRow('segmented'), groupRow('first', 'r0'),
  menuRow('K-menu-last-tab', 'end-r7', 'Tab'), menuRow('K-menu-first-back', 'end-r0', 'Shift+Tab'), menuRow('K-menu-remounted-tab', 'end-r7', 'Tab', true),
  menuRow('K-menu-to-scroll-stop', 'start-r7', 'Tab'),
  focusOnceRow('focus', 'focusCell 之後回搜尋欄打字,換尺寸 → 焦點留在搜尋欄'),
  focusOnceRow('focus-sheet', '同上,試算表模式'),
  hideRow('Q-actions-keep-x', 'actions', '有列尾操作的表捲到最右 → 藏 → 打開 → 還在最右',
    () => { const box = document.querySelector('[data-datatable-hscroll]'); box.scrollLeft = 1e6 },
    () => Math.round(document.querySelector('[data-datatable-hscroll]').scrollLeft)),
  hideRow('Q-actions-keep-width', 'actions-far', '有列尾操作的虛擬捲動表 → 藏 → 打開 → 操作欄的表頭沒有先變窄', noop,
    () => Math.round(document.querySelector('[data-datatable-header-panel="right"]').getBoundingClientRect().width)),
  hideRow('Q-actions-grow', 'actions-grow', '有列尾操作的表 → 藏 → 藏著時列數變多、變成虛擬捲動 → 打開 → 操作欄的表頭沒有先變窄', noop,
    () => Math.round(document.querySelector('[data-datatable-header-panel="right"]').getBoundingClientRect().width), () => window.__grow()),
  handleRow('Q-handle-stays', '列首把手畫著 → 藏 → 打開 → 第一格就在自己那一列旁', false),
  handleRow('Q-handle-follows', '同上,藏著時列往下移 60 → 第一格就跟到', true),
  hideRow('Q-fill-keep-height', 'fill', '填滿高度的表 → 藏 → 打開 → 高度沒有先塌下去', noop,
    () => Math.min(...[...document.querySelectorAll('[data-data-table-outer]')].map((t) => Math.round(t.getBoundingClientRect().height)))),
  { ...hideRow('Q-fill-keep-height-attr', 'fill-attr', '同上,用 hidden 屬性藏(分頁籤留著面板)', noop,
    () => Math.min(...[...document.querySelectorAll('[data-data-table-outer]')].map((t) => Math.round(t.getBoundingClientRect().height)))), group: 'fill' },
  { id: 'M-scroll-frees-rows', group: 'scroll-free', show: 'scroll-free', what: '來回捲 90 步 → 捲走的列都收得回來(活著的節點、Map 都不增加)',
    run: async ({ page, d }) => {
      const cdp = await page.context().newCDPSession(page)
      /** 強制回收後還活著幾個:[頁面節點, Map]。Map = 每畫一次就有的那幾份;只放掉節點、列元素照樣串著長時,看它才看得到 */
      const alive = async () => {
        await d.settle()
        for (let i = 0; i < 4; i++) await cdp.send('HeapProfiler.collectGarbage')
        const { nodes } = await cdp.send('Memory.getDOMCounters')
        const { result: { objectId: prototypeObjectId } } = await cdp.send('Runtime.evaluate', { expression: 'Map.prototype', objectGroup: 'alive' })
        const { objects: { objectId } } = await cdp.send('Runtime.queryObjects', { prototypeObjectId, objectGroup: 'alive' })
        const { result: { value: maps } } = await cdp.send('Runtime.callFunctionOn', { objectId, functionDeclaration: 'function () { return this.length }', returnByValue: true })
        await cdp.send('Runtime.releaseObjectGroup', { objectGroup: 'alive' })
        return [nodes, maps]
      }
      const scroll = (steps, by) => page.evaluate(async ([steps, by]) => {
        const box = document.querySelector('[data-datatable-hscroll]')
        for (let i = 0; i < steps; i++) { box.scrollTop += by; await new Promise((done) => requestAnimationFrame(done)) }
        return box.scrollTop
      }, [steps, by])
      const at = await scroll(20, 120) // 先捲過:上下的緩衝列都掛齊了才當起點
      const before = await alive()
      await scroll(45, 120)
      if (await scroll(45, -120) !== at || at < 1200) throw new InstrumentError(`來回捲完沒有回到原位(${at})`)
      const after = await alive()
      return [after[0] - before[0] < 300 && after[1] - before[1] < 30, `先捲 20 步:節點 ${before[0]}、Map ${before[1]};再來回 90 步:${after[0]}、${after[1]}`]
    } },
  hideRow('Q-pins-keep', 'pins', '釘選欄放不下、自動解除一部分的表 → 藏 → 打開 → 解除的還是解除', noop,
    () => document.querySelector('[data-datatable-panel="left"]').querySelectorAll('[role="row"]:first-child [role="cell"], [role="row"]:first-child [role="gridcell"]').length),
]
const SOURCE_MUTANTS = [
  { id: 'cursor-back-to-editor', group: 'cells', what: '收浮層時一律把游標設回原來那一格(2026-12-27 前的寫法)', file: DATA_TABLE, red: ['G-click-after-overlay'],
    apply: (src) => replaceOnce(src, /if \(editingCellIdRef\.current === cellEditId\(rowId, colId\)\) \{/, 'if (Number.isNaN(0)) {') },
  { id: 'edit-keeps-cursor', group: 'cells', what: '進編輯時沒有清掉游標與區間(2026-12-27 前鉛筆那條路的寫法)', file: DATA_TABLE, red: ['G-pencil-one-frame'],
    apply: (src) => replaceOnce(src, /(setEditingCellId\(cellEditId\(rowId, colId\)\)\n) +moveCellCursor\(null\)\n/, '$1') },
  { id: 'cursor-swallows-keys', group: 'cells', what: '有格游標時不認得的鍵直接丟掉', file: DATA_TABLE, red: ['G-all-cells-sheet-a'],
    apply: (src) => replaceOnce(src, /\n +&& \(arrow \|\| \['Enter', 'F2', 'Escape'\]\.includes\(e\.key\)\)\) \{/, ") {\n        if (!arrow && !['Enter', 'F2', 'Escape'].includes(e.key)) return") },
  { id: 'select-all-lowercase-only', group: 'cells', what: '只認小寫 a', file: DATA_TABLE, red: ['G-all-cells-A'],
    apply: (src) => replaceOnce(src, /e\.key\.toLowerCase\(\) === 'a'/, "e.key === 'a'") },
  { id: 'all-includes-locked', group: 'cells', what: '擴到全部時不看能不能選', file: DATA_TABLE, red: ['G-all-skips-locked'],
    apply: (src) => replaceOnce(src, /selectableSet\.has\(id\) && !namedSet/, '!namedSet') },
  { id: 'stable-list-in-render', group: 'cells', what: '記住上一份清單時,被丟掉的那一遍重畫也記(修前)', file: DATA_TABLE, red: ['G-transition-one-call'],
    apply: (src) => replaceOnce(src, /useLayoutEffect\(\(\) => \{ ref\.current = kept \}\)/, 'ref.current = kept') },
  { id: 'loading-double-line', group: 'cells', what: '骨架的列底線畫到最後一個像素', file: DATA_TABLE, red: ['G-loading-bottom'],
    apply: (src) => replaceOnce(src, /height=\{loading && bordered !== false \?/, 'height={loading && bordered === false ?') },
  { id: 'filter-arrow-darker', group: 'cells', what: '改提示字時連箭頭一起改', file: 'components/DataTable/data-table-filter-group.tsx', red: ['G-filter-arrows'],
    apply: (src) => replaceOnce(src, /text-fg-muted:not\(svg\)/, 'text-fg-muted') },
  { id: 'bar-asked-after', group: 'width', what: '直捲軸的總高改完才問它在不在原處:變矮時被瀏覽器夾低,當成有人在拖,再打開的下一格表身跳五六列(修前)', file: DATA_TABLE, red: ['Q-hide-dense-first'],
    apply: (src) => replaceOnce(ADJUST_BLIND(src), /(      const proxy = vProxyRef\.current\n      const synced = [^\n]*\n)(      const ours = [^\n]*\n)(      if \(vInner\) [^\n]*\n)/, '$1$3$2') },
  { id: 'shown-rows-late', group: 'width', what: '再打開的那一格不先畫好,量到真高時也不當場推開:照真的列高排要到下一格(修前)', file: DATA_TABLE, red: ['Q-hide-dense-first'],
    apply: (src) => replaceOnce(PUSH_LATE(src), /      S\.shown = true\n      requestAnimationFrame\([^\n]*\n/, '') },
  { id: 'shown-once', group: 'width', what: '再打開的那一格只先畫一次,量到真高時也不當場推開:欄寬換好、列再折一次行,那一次又晚一格', file: DATA_TABLE, red: ['Q-hide-dense-first'],
    apply: (src) => replaceOnce(PUSH_LATE(src), /queueMicrotask\(\(\) => \{ S\.shown = true; /, 'queueMicrotask(() => { ') },
  { id: 'shown-lanes-late', group: 'width', what: '再打開的那一格,三區等高重量完晚一格才寫上去', file: ROW_HEIGHT_WATCH, red: ['Q-hide-swap-first'],
    apply: (src) => replaceOnce(src, /if \(reshown\) flushSync\(remeasure\)\n {4}else remeasure\(\)/, 'void reshown; void flushSync; remeasure()') },
  { id: 'row-only-as-tall-as-cells', group: 'width', what: '列的最矮高只靠格子撐:中間一欄都沒有時只剩 1px,虛擬捲動拿它當列高,全部疊在一起(修前)', file: DATA_TABLE, red: ['Q-all-pinned'],
    apply: (src) => replaceOnce(src, / min-h-\[var\(--table-standard-row\)\]/, '') },
  { id: 'ground-keeps-watching', group: 'width', what: '看表格大小的那一支收到後沒有先放開:同一輪裡表格又變高,瀏覽器丟錯誤(BL-1399 修前)', file: 'components/DataTable/lib/use-table-underlay.ts', red: ['Q-hide-width-quiet'],
    apply: (src) => replaceOnce(src, /size\.disconnect\(\)(?=\n +lookAgain)/, '') },
  // 兩列都要紅:沒有接回來 = 打開的那一輪少了比捲動盒淺的那一層,捲動盒在同一輪變高就送不到,也丟同一種錯(逐輪記過是誰收到)
  { id: 'under-waits-for-render', group: 'under', what: '墊底骨架的高只在重畫時算:捲動盒變高、掛的列沒換就停在舊的(修前)', file: DATA_TABLE, red: ['Q-under-follows'],
    apply: (src) => replaceOnce(src, /if \(under !== underHeightRef\.current\) \{/, 'if (under === null) {') },
  { id: 'jump-content-watched', group: 'jump', what: '列的尺寸通知裡把內容改高時沒有先放開內容那一層(修前)', file: DATA_TABLE, red: ['Q-jump-quiet', 'Q-up-quiet', 'Q-drag-width-quiet'],
    apply: (src) => replaceOnce(src, /pauseContentRef\.current\?\.\(\); /, '') },
  { id: 'home-left-to-browser', group: 'jump', what: '列高不一的長表按 Home、End 交給瀏覽器捲:路上的列量到真高,動畫停在半路(修前)', file: DATA_TABLE, red: ['Q-home-top', 'Q-end-bottom'],
    apply: (src) => replaceOnce(src, /if \(\(useVirtual \|\| own\) && !off/, 'if (own && !off') },
  { id: 'plain-edge-to-browser', group: 'edge', what: '每列標準高的長表,焦點在列裡的 Home、End 交給瀏覽器捲:翻頁之後馬上按會被丟掉(BL-1614 修前)', file: DATA_TABLE, red: ['Q-edge-after-page', 'Q-edge-mid-page'],
    apply: (src) => replaceOnce(src, /if \(\(useVirtual \|\| own\) && !off/, 'if (((useVirtual && rowsMayGrow) || own) && !off') },
  { id: 'edge-leftover-added', group: 'edge', what: '翻頁動畫途中按 Home、End、叫 focusCell 只寫一次位置,不停掉動畫也不守:還沒走完的距離加上去,停在半路', file: DATA_TABLE, red: ['Q-edge-mid-page'],
    apply: (src) => replaceOnce(src, /const settleScroll = ([^\n]*)=> \{\n/, 'const settleScroll = $1=> {\n  if (box) return write()\n') },
  { id: 'edge-only-held', group: 'edge', what: '不先停掉翻頁動畫,只一格一格把位置寫回去:到了又被拉走、再寫回去,畫面會閃', file: DATA_TABLE, red: ['Q-edge-mid-page'],
    apply: (src) => replaceOnce(src, /    box\.style\.overflow = 'clip'\n/, '') },
  { id: 'focus-cell-leftover', group: 'edge', what: 'focusCell 放好焦點後不收翻頁動畫剩下的距離:那一格被推出畫面', file: DATA_TABLE, red: ['Q-edge-mid-page'],
    apply: (src) => replaceOnce(src, /      if \(rolling\) settleScroll\(centerBodyRef\.current!, [^\n]*\n/, '') },
  { id: 'focus-cell-held-at-rest', group: 'edge', what: '表停著時叫 focusCell 也守住那一格 0.3 秒:產品接著自己寫的捲動位置被寫回去', file: DATA_TABLE, red: ['Q-edge-mid-page'],
    apply: (src) => replaceOnce(src, /if \(rolling\) settleScroll\(/, 'settleScroll(') },
  { id: 'edge-never-let-go', group: 'edge', what: '守著位置的那 0.3 秒裡使用者又按鍵、轉滾輪也不放手:格游標、焦點、滾到的地方都被拉回去', file: DATA_TABLE, red: ['Q-edge-mid-page'],
    apply: (src) => replaceOnce(src, /'keydown wheel pointerdown', \(\) => \{ S\.settle = null \}/, "'keydown wheel pointerdown', () => {}") },
  { id: 'home-taken-from-typing', group: 'jump', what: '格子裡的輸入框按 Home、End 也被接走:游標沒動,表跳到最上面、最底', file: DATA_TABLE, red: ['Q-home-top', 'Q-end-bottom'],
    apply: (src) => replaceOnce(src, /isTextEntryElement\(from\) \|\| /, '') },
  { id: 'end-written-once', group: 'jump', what: '按 End 只寫一次當下的底:最後那幾列量到真高,底又往下移(修前捲動區那一種)', file: DATA_TABLE, red: ['Q-end-bottom', 'Q-root-scroll'],
    apply: (src) => replaceOnce(src, /settleScroll\(box, shellRef, \(\) => virtualizer\.scrollToIndex\(end \? rows\.length - 1 : 0, \{ align: end \? 'end' : 'start' \}\)\)/, 'box.scrollTop = end ? box.scrollHeight : 0') },
  { id: 'end-keeps-chasing', group: 'jump', what: '按 End 之後一段時間一直補到現在的底:往上滾被拉回去,捲到底才載入的表一批接一批載', file: DATA_TABLE, red: ['Q-end-bottom'],
    apply: (src) => replaceOnce(src, /virtualizer\.scrollToIndex\(end \? rows\.length - 1 : 0, \{ align: end \? 'end' : 'start' \}\)/, '{ box.scrollTop = end ? box.scrollHeight : 0; if (end) for (let i = 1; i <= 40; i++) setTimeout(() => { box.scrollTop = box.scrollHeight }, i * 25) }') },
  { id: 'end-stop-own', group: 'jump', what: '焦點在捲動區、最外層時自己算 End 的位置,不走共用的那一條', file: DATA_TABLE, red: ['Q-end-bottom', 'Q-root-scroll'],
    apply: (src) => replaceOnce(src, /if \(edge && useVirtual\) settleScroll/, 'if (edge && useVirtual && !own) settleScroll') },
  { id: 'bar-shrinks-in-hand', group: 'jump', what: '拖直捲軸時總高照樣跟著變:拇指在滑鼠底下往回縮,拖到底還差好幾頁(修前)', file: DATA_TABLE, red: ['Q-bar-bottom'],
    apply: (src) => replaceOnce(src, /const letGo = bar && \(bar\.rows !== [^\n]*/, 'const letGo = bar') },
  { id: 'bar-end-not-held', group: 'jump', what: '拖到最底時只到當下的底:最後那幾列量到真高,底又往下移', file: DATA_TABLE, red: ['Q-bar-bottom'],
    apply: (src) => replaceOnce(src, /if \(bar\.end && /, 'if (false && ') },
  { id: 'bar-page-stretched', group: 'jump', what: '按一下軌道也照比例放大:一次捲超過一頁,跳過沒看到的列', file: DATA_TABLE, red: ['Q-bar-bottom'],
    apply: (src) => replaceOnce(src, /Math\.abs\(y - bar\.from\) <= p\.clientHeight \? 1 : /, '') },
  { id: 'bar-last-move-lost', group: 'jump', what: '放開時不看最後那一下:捲動事件還沒到就放開,拇指跳回前一步', file: DATA_TABLE, red: ['Q-bar-bottom'],
    apply: (src) => replaceOnce(src, /\n( +)if \(x\) onHProxyScroll\(\); else onVProxyScroll\(\) \/\/ 放開前[^\n]*\n/, '\n$1if (x) onHProxyScroll()\n') },
  { id: 'bar-let-go-unread', group: 'jump', what: '放手前沒有再量一次:計時器比「內容長高了」的通知先到,停在離底幾百(修前)', file: DATA_TABLE, red: ['Q-bar-bottom'],
    apply: (src) => replaceOnce(src, /\n +if \(!now && !moving\(\)\) measureScrollbarGutters\(\)\n/, '\n') },
  { id: 'bar-held-while-growing', group: 'jump', what: '放開後沒有等的上限:內容一直在長的表永遠抓著,捲軸的高跟內容對不上', file: DATA_TABLE, red: ['Q-bar-bottom'],
    apply: (src) => replaceOnce(src, / && \(bar\.waits = \(bar\.waits \?\? 0\) \+ 1\) < 20\)/, ')') },
  { id: 'bar-content-as-user', group: 'jump', what: '還沒放手時,虛擬化器替上面長高的列補位置,被當成使用者自己捲:提早放手,停在離底幾百(修前)', file: DATA_TABLE, red: ['Q-bar-bottom'],
    apply: (src) => replaceOnce(src, /\n +if \(ours\) synced\.boxY[^\n]*\n/, '\n') },
  { id: 'bar-clamped-retry', group: 'jump', what: '只認帶 adjustments 的那一筆:補位置先被夾住、長高後再寫的那一次被當成使用者捲的(修前)', file: DATA_TABLE, red: ['Q-bar-bottom'],
    apply: (src) => replaceOnce(src, /\(withContent \|\| !instance\['scrollState'\]\)/, 'withContent') },
  { id: 'bar-pulls-back', group: 'jump', what: '貼回底之前不看位置是不是自己寫的:放開後產品捲到別處,捲動事件還沒到就被拉回最底(修前)', file: DATA_TABLE, red: ['Q-bar-bottom'],
    apply: (src) => replaceOnce(src, / \|\| \(overlayProxyStateRef\.current\.pressed !== 'y' && wrote[^\n]*\n/, ')\n') },
  { id: 'bar-clamp-as-user', group: 'jump', what: '內容變矮時瀏覽器夾低位置,那一次捲動被當成有人捲走,再長高就停在半路(修前)', file: DATA_TABLE, red: ['Q-bar-bottom'],
    apply: (src) => replaceOnce(src, /\n +if \(vBarRef\.current\?\.end && [^\n]*\n/, '\n') },
  { id: 'bar-clamp-before-event', group: 'jump', what: '瀏覽器夾低位置後、捲動事件還沒到就量:被當成有人捲走,再長高就停在半路(修前)', file: DATA_TABLE, red: ['Q-bar-bottom'],
    apply: (src) => replaceOnce(src, /\n +if \(bar\?\.end && left < 1\) [^\n]*\n/, '\n') },
  { id: 'new-row-measured-next-frame', group: 'jump', what: '讀不到「瀏覽器正在通知列高」(函式庫把 `observer.isDelivering` 改名):這時掛上的列等下一格才量,先照估計的高送出去,跟旁邊的列疊到、估得太高時空一截(修前;BL-1461)', file: DATA_TABLE, red: ['Q-grown-overlap'],
    apply: (src) => replaceOnce(src, /v\['observer'\]\?\.isDelivering\?\.\(\)/, "v['observer']?.renamed?.()") },
  { id: 'grown-rows-late', group: 'jump', what: '量到真高只排程重畫,不當場把下面的列推開:畫面先送出去,相鄰兩列疊在一起(修前)', file: DATA_TABLE, red: ['Q-grown-overlap'],
    apply: PUSH_LATE },
  { id: 'grown-rows-no-total', group: 'jump', what: '當場推開列、總高只算不寫(算的那一下也更新列的位置),留到重畫才寫:中間那一刻內容比列短,正好碰上剛接著看的觀察者時頁面還會多丟「ResizeObserver loop」錯誤', file: DATA_TABLE, red: ['Q-grown-swapped'],
    apply: (src) => replaceOnce(src, / {4}rowsContainerRef\.current\?\.style\.setProperty\('height', `\$\{v\.getTotalSize\(\)\}px`\)\n/, '    v.getTotalSize()\n') },
  { id: 'grown-table-gone', group: 'jump', what: '當場推開不看表還在不在:上面的列長高的同一格整張表被拿掉,往頁面丟錯誤(修前)', file: DATA_TABLE, red: ['Q-grown-fewer'],
    apply: (src) => replaceOnce(src, /if \(!table \|\| !shellRef\.current\.resized \|\| !useVirtual\) return/, 'if (!shellRef.current.resized || !useVirtual) return') },
  { id: 'grown-rows-not-virtual', group: 'jump', what: '當場推開不看還是不是只畫看得到的列:資料同一刻換少、改成整張直接畫,列高被寫死,列之間空一截(修前)', file: DATA_TABLE, red: ['Q-grown-fewer'],
    apply: (src) => replaceOnce(src, /(!shellRef\.current\.resized) \|\| !useVirtual\) return/, '$1) return') },
  { id: 'grown-rows-stay', group: 'jump', what: '當場推開之後,重畫完不再對一次:中間那一列被換掉、算出來跟前一次一樣,React 不改寫,底下的列停在被推開的位置', file: DATA_TABLE, red: ['Q-grown-swapped'],
    apply: (src) => replaceOnce(src, / {4}placeGrownRows\(\)\n( {4}S\.batch = S\.batchNext)/, '$1') },
  { id: 'bar-timed-before-rows', group: 'jump', what: '「剛帶動過」的時間只記在換列之前:換一次列就超過 150ms 時,放開那一刻就放手,停在半路', file: DATA_TABLE, red: ['Q-bar-bottom'],
    apply: (src) => replaceOnce(src, /(if \(cb\.scrollTop !== was\) [^\n]*\n) +noteDriven\(shellRef\)\n/, '$1') },
  { id: 'bar-paste-timed-before-rows', group: 'jump', what: '貼回最底那一段,「剛帶動過」的時間只記在換列之前:放開後那一輪剛好碰上就不等最底那幾列量完,停在半路', file: DATA_TABLE, red: ['Q-bar-bottom'],
    apply: (src) => replaceOnce(src, /(centerBodyRef\.current\?\.dispatchEvent\(new Event\('scroll'\)\)\n) +noteDriven\(shellRef\)\n/, '$1') },
  { id: 'bar-end-after-release', group: 'jump', what: '放開後使用者自己往上滾,還一直貼著底', file: DATA_TABLE, red: ['Q-bar-bottom'],
    apply: (src) => replaceOnce(src, /\n +letGoOfBar\(true\)\n/, '\n') },
  { id: 'bar-held-by-other', group: 'jump', what: '剛放開直捲軸就按住橫捲軸:放開橫的不收尾,直捲軸一直停在按著時的總高,拇指跟表身對不上', file: DATA_TABLE, red: ['Q-bar-bottom'],
    apply: (src) => replaceOnce(src, /\n      letGoOfBar\(\) \/\/[^\n]*\n/, "\n      if (axis === 'y') letGoOfBar()\n") },
  { id: 'root-keys-to-page', group: 'jump', what: '焦點在表格最外層時不接捲動鍵:捲的是外面的頁面,表不動(修前)', file: DATA_TABLE, red: ['Q-root-scroll'],
    apply: (src) => replaceOnce(src, /; if \(!e\.defaultPrevented && \(e\.metaKey \|\| !CELL_STEP\[e\.key\]\)\) onScrollerKeyDown\(e\) \}/, ' }') },
  { id: 'pinned-click-unowned', group: 'jump', what: '點釘選欄的格不把焦點交給捲動區:瀏覽器自己捲,End 停在半路(修前)', file: DATA_TABLE, red: ['Q-root-scroll'],
    apply: (src) => replaceOnce(src, /\$\{enabled \? '="center"' : ''\}/, '="center"') },
  { id: 'pinned-click-takes-root', group: 'jump', what: '可勾選的表點釘選格也把焦點搬到捲動區:對話框裡按 Esc 不先清勾選,直接關掉對話框', file: DATA_TABLE, red: ['Q-root-esc'],
    apply: (src) => replaceOnce(src, /\$\{enabled \? '="center"' : ''\}/, '') },
  { id: 'error-swaps-focus', group: 'held', what: '錯誤出現或消失時不接焦點:那一格多包一層,鉛筆、勾選框換成新的,焦點掉到頁面(修前)', file: DATA_TABLE, red: ['E-error-keeps-focus'],
    apply: (src) => replaceOnce(src, /remounts \|\| drawn\.cellErrors !== cellErrors \|\| /, 'remounts || ') },
  { id: 'locked-drops-focus', group: 'held', what: '那一格變成不能改時不接焦點:鉛筆、勾選框收掉,焦點掉到頁面(修前)', file: DATA_TABLE, red: ['E-locked-keeps-focus', 'E-renewed-opener'],
    apply: (src) => replaceOnce(src, / \|\| drawn\.data !== data \|\| drawn\.columns !== columns\) \{/, ') {') },
  { id: 'locked-no-home', group: 'held', what: '編輯結束時那一格已經不能改,不是停靠點就不回去(修前)', file: DATA_TABLE, red: ['E-locked-keeps-focus'],
    apply: (src) => replaceOnce(src, /cellEl && focusableContainer\(cellEl\)/, 'cellEl && cellEl.tabIndex >= 0 ? cellEl : null') },
  { id: 'locked-no-ring', group: 'held', what: '只有停靠點才畫焦點框:焦點停在不能改的那一格上看不出來', file: DATA_TABLE, red: ['E-locked-keeps-focus'],
    apply: (src) => replaceOnce(src, /!spreadsheetMode && 'focus-visible:focus-ring-inset'/, "cellIsTabStop && 'focus-visible:focus-ring-inset'") },
  { id: 'pin-lands-on-avatar', group: 'held', what: '換區之後只比標籤:編輯器收掉,同一個位置的大頭貼被當成原來那一顆(修前)', file: 'components/DataTable/data-table-removal-focus.ts', red: ['E-pin-while-editing'],
    apply: (src) => replaceOnce(src, /el\.tagName \+ el\.getAttribute\('role'\)/, 'el.tagName') },
  { id: 'over-opened-by-avatar', group: 'held', what: '編輯器浮在格子上時,進編輯前沒有先把焦點放到那一格的落點:名單把底下的大頭貼記成開啟者,收起時還給它(修前)', file: DATA_TABLE, red: ['E-over-avatar'],
    apply: (src) => replaceOnce(src, /if \(experimentalActiveEditorController && !editingCellIdRef\.current\) editHome\(/, 'if (Number.isNaN(0)) editHome(') },
  { id: 'data-pulls-from-dialog', group: 'held', what: '焦點在從這一格打開的對話框裡也算停在格子裡:資料或欄一換就拉回底下的列', file: 'components/DataTable/data-table-removal-focus.ts', red: ['E-dialog-keeps-focus', 'E-dialog-column-gone'],
    apply: (src) => replaceOnce(src, / \|\| \(stay \? resting\.layers\.length : resting\.layers\.some\(\(layer\) => layer\.isConnected\)\)\) return/, ') return') },
  { id: 'renewed-opener-lost', group: 'held', what: '整格重新掛上後,打開對話框的那一顆沒有替代的落點:關掉後焦點到表格最外層(修前)', file: 'components/DataTable/data-table-removal-focus.ts', red: ['E-renewed-opener'],
    apply: (src) => replaceOnce(src, /if \(moved && !anchor\.isConnected\) replaceRemovedOpener/, 'if (Number.isNaN(0)) replaceRemovedOpener') },
  { id: 'renewed-header-left-out', group: 'held', what: '標題列整格重新掛上時不管:標題裡的鈕打開的對話框關掉,焦點落到別顆(修前)', file: 'components/DataTable/data-table-removal-focus.ts', red: ['E-renewed-opener'],
    apply: (src) => replaceOnce(src, /!\(rowIndex == null \? moved : row\)/, '!row') },
  { id: 'renewed-opener-cell', group: 'held', what: '打開的那一刻焦點先接到格子,對話框就把格子記成開啟者:關掉後停在格子,不是那一顆', file: 'components/DataTable/data-table-removal-focus.ts', red: ['E-renewed-opener'],
    apply: (src) => replaceOnce(src, /\n {4}if \(!anchor\.isConnected\) standInFor\(to, anchor\)/, '') },
  { id: 'renewed-same-dropped', group: 'held', what: '整格重新掛上後,同一個位置、同一個名字的那一顆也不接,一律停在格子(修前)', file: 'components/DataTable/data-table-removal-focus.ts', red: ['E-renewed-opener'],
    apply: (src) => replaceOnce(src, / \|\| nameOf\(same\) === name/, '') },
  { id: 'renewed-row-gone-early', group: 'held', what: '那一列拿掉時就先記下一列的那一顆:欄位定義換了,記的那一顆也拆掉,焦點到表格最外層(修前)', file: 'components/DataTable/data-table-removal-focus.ts', red: ['E-renewed-opener'],
    apply: (src) => replaceOnce(src, /const target = \(\) => removalRelayTarget\((rows\.map\(spotOf\)), index, root, [^\n]*/, 'const all = $1, target = () => removalRelayTarget(all, index, root)') },
  { id: 'renewed-chain-lost', group: 'held', what: '往回找打開對話框的那一顆時不認它換成的那一顆:開著時拿掉那一列,接不到下一列', file: 'lib/overlay-focus-return.ts', red: ['E-renewed-opener'],
    apply: (src) => replaceOnce(src, /if \(current && !current\.isConnected\) current = takeRemovedOpenerReplacement\(current\) \?\? current/, '') },
  { id: 'renewed-first-answer', group: 'held', what: '第一筆登記答不出來就不再問那一層的:開著時拿掉那一列,落點登記在那一層上,沒有人問', file: 'lib/overlay-focus-return.ts', red: ['E-renewed-opener'],
    apply: (src) => replaceOnce(src, /if \(target\?\.isConnected\) return target/, 'return target?.isConnected ? target : null') },
  { id: 'column-gone-not-held', group: 'held', what: '那一欄藏起來時不記焦點:焦點掉到頁面(修前)', file: DATA_TABLE, red: ['E-column-gone', 'E-gone-to-sheet'],
    apply: (src) => replaceOnce(src, / \|\| drawn\.shownColumns !== shownColumns/, '') },
  { id: 'column-gone-to-table', group: 'held', what: '那一欄不在了只接到表格本身,不接同一列的下一欄(修前)', file: 'components/DataTable/data-table-removal-focus.ts', red: ['E-column-gone'],
    apply: (src) => replaceOnce(src, /const near = moved \|\| \(grid && row\)/, 'const near = moved || row || !row') },
  { id: 'column-gone-sheet-cell', group: 'held', what: '試算表的那一欄不在了,焦點放到格子上:鍵盤在表格本身,格不是停靠點', file: 'components/DataTable/data-table-removal-focus.ts', red: ['E-gone-to-sheet'],
    apply: (src) => replaceOnce(src, /moved \|\| \(grid && row\) \? null/, 'moved ? null') },
  { id: 'floating-editor-gone', group: 'held', what: '浮在格子上的編輯器跟著那一欄、那一列收掉時不接焦點:掉到頁面(修前)', file: DATA_TABLE, red: ['E-gone-to-sheet'],
    apply: (src) => replaceOnce(src, /if \(floating\) \{/, 'if (floating && Number.isNaN(0)) {') },
  { id: 'cleared-lands-on-stop', group: 'held', what: '接走焦點之後沒有替拿掉的那一格留落點:名單收起那一步往後找下一站(修前)', file: 'lib/overlay-focus-return.ts', red: ['E-cleared-page', 'E-cleared-dialog', 'E-cleared-sheet'],
    apply: (src) => replaceOnce(src, /if \(!held\.layers\.some\(\(layer\) => lost \|\| /, 'if (!lost && !held.layers.some((layer) => ') },
  { id: 'gone-row-still-editing', group: 'held', what: '正在編輯的那一列拿掉了,編輯狀態還留著(修前)', file: DATA_TABLE, red: ['E-row-gone-ends-edit', 'E-column-gone', 'E-gone-to-sheet'],
    apply: (src) => replaceOnce(src, /if \(!row\) \{\n {6}setEditingCellId\(null\)\n {6}setEditingDraft\(undefined\)\n/, 'if (!row) {\n') },
  { id: 'locked-still-editing', group: 'locked', what: '那一格變成不能改了,編輯器還開著:離開照樣把字送出去(修前)', file: DATA_TABLE, red: ['E-locked-drops-draft-cell', 'E-locked-drops-draft-sheet', 'E-locked-drops-draft-over'],
    apply: (src) => replaceOnce(src, / else if \(!isCellEditable\(columnMetaOf\(table, colId\), row\.original\)\) cancelCellEdit\(row\.id, colId\)/, '') },
  { id: 'locked-column-only', group: 'locked', what: '只看列換了沒有,不看欄:整張表變唯讀時編輯器還開著', file: DATA_TABLE, red: ['E-locked-drops-draft-cell', 'E-locked-drops-draft-sheet', 'E-locked-drops-draft-over'],
    apply: (src) => replaceOnce(src, /rows, table, columns, columnVisibilityKey, cancelCellEdit/, 'rows, table, columnVisibilityKey, cancelCellEdit') },
  { id: 'locked-a-step-late', group: 'locked', what: '晚一步才退出編輯:換上不能改的那一刻離開,字照樣送出去', file: DATA_TABLE, red: ['E-locked-drops-draft-cell', 'E-locked-drops-draft-sheet', 'E-locked-drops-draft-over'],
    apply: (src) => replaceOnce(src, /row\.original\)\) cancelCellEdit\(row\.id, colId\)/, 'row.original)) setTimeout(() => cancelCellEdit(row.id, colId))') },
  { id: 'jump-rows-watched', group: 'jump', what: '同一刻沒有放開看列高的那一支看著的列容器(有兩區以上的表才有;修前)', file: DATA_TABLE, red: ['Q-up-quiet'],
    apply: (src) => replaceOnce(src, /; rowHeightWatchRef\.current\?\.pause\(\)/, '') },
  { id: 'jump-skeleton-watches', group: 'jump', what: '骨架用 ResizeObserver 看列那一層的高:量列高時當場被改高,那一輪送不到(修前)', file: SCROLLBAR_FILM, red: ['Q-jump-quiet', 'Q-up-quiet'],
    apply: (src) => replaceOnce(src, /    ro\.observe\(box\)\n/, "    ro.observe(box)\n    ro.observe(el.closest('[data-datatable-rows]')!)\n") },
  { id: 'jump-skeleton-stale', group: 'jump', what: '總高變了,骨架照舊的總高移:跟內容對不上', file: SCROLLBAR_FILM, red: ['Q-up-quiet'],
    apply: (src) => replaceOnce(src, /  useLayoutEffect\(\(\) => again\.current\?\.\(\), \[total\]\)\n/, '  void total\n') },
  { id: 'jump-content-dropped', group: 'jump', what: '放開之後沒有接回來:總高變了,直捲軸停在舊的長度', file: 'components/DataTable/lib/pause-watch.ts', red: ['Q-jump-quiet', 'Q-bar-bottom'],
    apply: (src) => replaceOnce(src, /held = 0; ro\.observe\(el\)/, 'held = 0') },
  // 往上捲那一列也紅:每一格都由程式在捲動事件之後搬位置,補列高時當場補發捲動通知,放不下的列就在量列高的同一輪卸下(0.1.0-beta.170 起)
  { id: 'unmounted-rows-watched', group: 'jump', what: '卸下來的列還看著:它的大小在同一輪變 0,瀏覽器送不到(修前)', file: ROW_HEIGHT_WATCH, red: ['Q-drag-width-quiet', 'Q-up-quiet'],
    apply: (src) => replaceOnce(src, /for \(const row of seen\) if \(!row\.isConnected\) drop\(row\)/, '') },
  { id: 'rows-not-held-open', group: 'jump', what: '全部重量列高時沒有先撐住內容:內容變矮的那一刻,捲在最底的位置被往上夾(修前)', file: DATA_TABLE, red: ['Q-again-bottom', 'Q-again-hidden'],
    apply: (src) => replaceOnce(src, /const heldOpen = full && container\.style\.height === ''/, 'const heldOpen = false') },
  { id: 'rows-stay-held-open', group: 'jump', what: '量完沒有放掉撐住的高:換成短的資料,列底下留一大塊空白', file: DATA_TABLE, red: ['Q-again-bottom', 'Q-again-hidden'],
    apply: (src) => replaceOnce(src, /if \(heldOpen\) \{\n      container\.style\.minHeight = ''/, 'if (heldOpen) {') },
  { id: 'hidden-heights-taken', group: 'jump', what: '藏著時每一列量到的 0 當成真的高寫回去:打開的那一刻內容變矮,位置被往上夾(修前)', file: DATA_TABLE, red: ['Q-again-hidden'],
    apply: (src) => replaceOnce(src, /const hidden = heights\.every\(\(h\) => h === 0\)/, 'const hidden = false') },
  { id: 'rewritten-heights-unlaid', group: 'jump', what: '尺寸通知裡重量完、把列高寫回去之後沒有當場排版:同一輪接著的虛擬化器拿到清掉那一刻的高,打開分頁籤後列跑掉(修前)', file: ROW_HEIGHT_WATCH, red: ['Q-again-hidden-virtual'],
    apply: (src) => replaceOnce(src, /if \(isVirtual\(\)\) layoutBorderBox\(container\)/, '') },
  { id: 'measured-heights-overwritten', group: 'keep', what: '照列 id 搬好的列高,狀態還沒換上來就重畫一次,被照「第幾列」記的舊那一份蓋掉:釘了欄的換行表跨過虛擬捲動門檻的那一次,看得到的列跑掉(修前)', file: DATA_TABLE, red: ['Q-keep-place-cross'],
    apply: (src) => replaceOnce(src, /if \(heightsOfRef\.current\.measured !== measuredRowHeights\) sharedRowHeightsRef\.current = /, 'sharedRowHeightsRef.current = ') },
  { id: 'place-not-kept', group: 'keep', what: '虛擬捲動的表換資料時不把看得到的列留在原處(修前)', file: DATA_TABLE, red: ['Q-keep-place', 'Q-keep-place-filter', 'Q-keep-place-rolling', 'Q-keep-place-hidden', 'Q-keep-place-interrupted'],
    apply: (src) => replaceOnce(src, /anchorTo: keepPlace \? 'end' : 'start'/, "anchorTo: 'start'") },
  { id: 'more-underfilled', group: 'keep', what: '載入更多的那一下先少掛(試過退回的寫法;BL-1619)', file: DATA_TABLE, red: ['Q-keep-place-more'],
    apply: (src) => replaceOnce(src, /(S\.swapped = useVirtual\n\s+\})\n/, '$1 else if (S.wide && S.lastRows.length !== rows.length) S.wide = 1\n') },
  { id: 'more-drawn-twice', group: 'keep', what: '換了資料,停捲判定的時間過了整張再重畫一次', file: DATA_TABLE, red: ['Q-keep-place-more'],
    apply: (src) => replaceOnce(src, /    S\.lastRows = rows\n/, '    if (S.lastRows && S.lastRows !== rows) setTimeout(bumpShellTick, SCROLL_END_MS)\n    S.lastRows = rows\n') },
  { id: 'sorted-by-estimate', group: 'keep', what: '整批列換掉的那一次照估計高掛列:量到真高又卸掉多的(修前;BL-1618)', file: DATA_TABLE, red: ['Q-keep-place-sorted'],
    apply: (src) => replaceOnce(src, /S\.swapped = useVirtual/, 'S.swapped = false') },
  { id: 'sorted-still-wide', group: 'keep', what: '捲過停住再排序,量到真高把位置往下推的那一段算成使用者捲的:停下時補滿捲動用的緩衝(修前;BL-1618)', file: DATA_TABLE, red: ['Q-keep-place-sorted'],
    apply: (src) => replaceOnce(src, /if \(scrolling && \(moved \|\| left !== S\.left\)\) S\.wide /, 'if (scrolling) S.wide ') },
  { id: 'tail-still-scrolling', group: 'keep', what: '停下那一次重畫才看到最後一小段的新位置,就當成還在第一次捲:兩側一直停在 5 列', file: DATA_TABLE, red: ['Q-keep-tail'],
    apply: (src) => replaceOnce(src, /if \(scrolling && \(moved \|\| left !== S\.left\)\) S\.wide /, 'if (moved || (scrolling && left !== S.left)) S.wide ') },
  { id: 'sideways-not-counted', group: 'keep', what: '只看上下有沒有動:剛打開只橫捲的表不算捲過,停下不補,接著第一次往下捲只有 5 列可用(BL-1618 的第一版)', file: DATA_TABLE, red: ['Q-keep-tail'],
    apply: (src) => replaceOnce(src, /\(moved \|\| left !== S\.left\)/, 'moved') },
  { id: 'sorted-not-finished', group: 'keep', what: '整批列換掉先少掛,沒有接著補:換成矮的列時底下空一塊', file: DATA_TABLE, red: ['Q-keep-place-sorted'],
    apply: (src) => replaceOnce(src, /if \(S\.swapped\) bumpShellTick\(\)/, '') },
  { id: 'only-top-row-anchors', group: 'keep', what: '只認最上面看得到的那一列:它自己被拿掉就不補(虛擬化器原本的做法)', file: DATA_TABLE, red: ['Q-keep-place', 'Q-keep-place-interrupted'],
    apply: (src) => replaceOnce(src, /const topIsBack = keepPlace && /, 'const topIsBack = false && ') },
  { id: 'cross-on-jumps', group: 'keep', what: '換成虛擬捲動的那一次,捲動位置照舊、不照那一列的新位置(修前)', file: DATA_TABLE, red: ['Q-keep-place-cross', 'Q-keep-place-hidden', 'Q-keep-place-interrupted'],
    apply: (src) => replaceOnce(src, /if \(useVirtual && heldRow\) \{/, 'if (false) {') },
  { id: 'cross-back-jumps', group: 'keep', what: '跨過去再跨回來:虛擬化器掛回同一個捲動盒時改用盒子此刻的位置', file: DATA_TABLE, red: ['Q-keep-place-cross'],
    apply: (src) => replaceOnce(src, /    virtualizer\['_detachedFrom'\] = null\n(?=  \}\n(?:  \/\/[^\n]*\n)?  virtualizerRef\.current = )/, '') },
  { id: 'cross-off-jumps', group: 'keep', what: '換回整張都畫的那一次,不把那一列捲回原處(修前)', file: DATA_TABLE, red: ['Q-keep-place-cross', 'Q-keep-place-interrupted'],
    apply: (src) => replaceOnce(src, / else if \(crossing && !useVirtual\) show\(\)/, '') },
  { id: 'cross-off-stays-on', group: 'keep', what: '換回整張都畫,提交時沒有關掉虛擬化器:緊接著又換成虛擬捲動時它不重新掛上,捲動盒的位置沒有人寫', file: DATA_TABLE, red: ['Q-keep-place-cross'],
    apply: (src) => replaceOnce(src, /if \(!useVirtual\) \{ virtualizer\.options\.enabled = false; virtualizer\._willUpdate\(\) \}/, '') },
  { id: 'cross-heights-lost', group: 'keep', what: '換成虛擬捲動時不把量好的列高交給虛擬化器:每一列從估計高重來', file: DATA_TABLE, red: ['Q-keep-place-cross', 'Q-keep-place-hidden', 'Q-keep-place-own-scroll', 'Q-keep-place-interrupted'],
    apply: (src) => replaceOnce(src, /initialMeasurementsCache: heldRow\?\.sizes/, 'initialMeasurementsCache: undefined') },
  { id: 'gone-read-anyway', group: 'keep', what: '量到列高後直接讀表格,不看它還在不在:正好被拿掉時丟錯(修前;BL-1599)', file: DATA_TABLE, red: ['Q-gone-while-growing'],
    apply: (src) => replaceOnce(src, /if \(!table \|\| !shellRef\.current\.resized/, 'if (!shellRef.current.resized') },
  { id: 'keep-moved-unrecorded', group: 'keep', what: '跟著內容挪完沒記下新的位置:緊接著整張表就藏起來時瀏覽器不會通知,打開時當成產品自己捲過,跳一列', file: DATA_TABLE, red: ['Q-keep-place-hidden'],
    apply: (src) => replaceOnce(src, /if \(!isAway\(\)\) awayRef\.current\.seen = to\n/, '\n') },
  { id: 'away-not-kept', group: 'keep', what: '藏著時資料變了,照藏著的捲動盒讀到的 0 算:當成捲在最上面,不留(修前)', file: DATA_TABLE, red: ['Q-keep-place-hidden', 'Q-keep-place-own-scroll'],
    apply: (src) => replaceOnce(src, /const isAway = \(\) => !centerBodyRef\.current\?\.clientHeight/, 'const isAway = () => false') },
  { id: 'away-heights-not-kept', group: 'keep', what: '整張都畫的換行表不記每一列多高:藏著時資料變了,照估計高算那一列在哪,打開的同時產品捲到的底也是估的、停捲後又被推走', file: DATA_TABLE, red: ['Q-keep-place-hidden', 'Q-keep-place-own-scroll'],
    apply: (src) => replaceOnce(src, /store\.heights\.set\(idOf\.get\(target\), blockSize\)/, 'void 0') },
  { id: 'away-zero-counts', group: 'keep', what: '補位置的那一筆還沒送到就藏起來,送到時讀到的 0 當成捲到最上面', file: DATA_TABLE, red: ['Q-keep-place-hidden'],
    apply: zeroCounts },
  { id: 'away-not-placed', group: 'keep', what: '再打開時沒有人放位置:停在瀏覽器放回來的藏之前的位置', file: DATA_TABLE, red: ['Q-keep-place-hidden'],
    apply: (src) => replaceOnce(src, /if \(!\(Math\.abs\(box\.scrollTop - Math\.min\(store\.seen, box\.scrollHeight - box\.clientHeight\)\) > 1\)\) show\(\)/, 'void 0') },
  { id: 'away-own-scroll-lost', group: 'keep', what: '再打開時不看位置是誰放的:打開的同時產品自己捲過,也被捲回去', file: DATA_TABLE, red: ['Q-keep-place-own-scroll'],
    apply: (src) => replaceOnce(src, /if \(!\(Math\.abs\(box\.scrollTop - Math\.min\(store\.seen, box\.scrollHeight - box\.clientHeight\)\) > 1\)\) show\(\)/, 'show()') },
  { id: 'away-own-scroll-recorded', group: 'keep', what: '產品自己捲的那一筆先記成「藏之前的位置」,才輪到放位置:看起來沒人捲過', file: DATA_TABLE, red: ['Q-keep-place-own-scroll'],
    apply: (src) => replaceOnce(src, /    store\.show\?\.\(\) \/\/[^\n]*\n/, '') },
  { id: 'away-zero-kept', group: 'keep', what: '整張都畫的表剛捲一點就藏起來,那一筆送到時讀到的 0 當成位置記下來', file: DATA_TABLE, red: ['Q-keep-place-hidden'],
    apply: (src) => replaceOnce(src, /store\.seen = cb\.clientHeight \? store\.top = cb\.scrollTop : NaN/, 'store.seen = store.top = cb.scrollTop') },
  { id: 'draft-left-in', group: 'keep', what: '畫完不換回畫面上那一份:那一遍被丟掉時,下一遍從它換過的列與位置接著算(修前)', file: DATA_TABLE, red: ['Q-keep-place-interrupted'], apply: LEAVE_DRAFT },
  { id: 'moved-with-content-counts', group: 'keep', what: '位置跟著內容搬的那一段算成使用者捲的:捲動中篩選就進「快滾時分批補列」,只補幾列(修前)', file: DATA_TABLE, red: ['Q-keep-place-rolling'],
    apply: (src) => replaceOnce(src, /, moved = to - from/, ', moved = 0') },
  { id: 'pulled-to-end-counts', group: 'keep', what: '列變少、瀏覽器把位置收回到底的那一段算成使用者捲的:捲到快到底時篩選就只補幾列(修前)', file: DATA_TABLE, red: ['Q-keep-place-rolling'],
    apply: (src) => replaceOnce(src, /if \(S\.lastRows !== rows\) S\.committedRenderOffset = S\.lastOffset/, '') },
  { id: 'place-kept-in-any-order', group: 'keep', what: '排序、換位時也追著原本那一列跑', file: 'components/DataTable/lib/keep-place.ts', red: ['Q-keep-place-not'],
    apply: (src) => replaceOnce(src, /keep: same \|\| onlyAddedOrRemoved\(before, rows\)/, 'keep: true') },
  { id: 'place-kept-at-top', group: 'keep', what: '捲在最上面時也留:新的一列看不到', file: DATA_TABLE, red: ['Q-keep-place-not'],
    apply: (src) => replaceOnce(src, /keep = mayKeep && topNow > 0/, 'keep = mayKeep') },
  { id: 'shared-heights-by-index', group: 'keep', what: '釘了欄的表,量好的列高留在「第幾列」、不跟著列 id 搬:每一列先換成別列的高,瀏覽器就不留位置(修前)', file: DATA_TABLE, red: ['Q-keep-place', 'Q-keep-place-cross'],
    apply: (src) => replaceOnce(src, /if \(heightsOfRef\.current\.ids !== rowIds\) sharedRowHeightsRef\.current = [^\n]*/, '') },
  { id: 'anchor-picked-while-measuring', group: 'keep', what: '量列高的那一刻(列都清矮)讓瀏覽器挑錨點:捲在最底時它改挑外層的盒,上面的列變高就不留位置(修前)', file: DATA_TABLE, red: ['Q-keep-place'],
    apply: (src) => replaceOnce(src, /px`, overflowAnchor: 'none' \}/, 'px` }') },
  { id: 'ground-never-resumes', group: 'width', what: '放開之後沒有接回來:第二次改寬就跟不上', file: 'components/DataTable/lib/use-table-underlay.ts', red: ['Q-hide-width-quiet', 'Q-width-ground'],
    apply: (src) => replaceOnce(src, /sync\(\); size\.observe\(watched\(\)\)/, 'sync()') },
  { id: 'paged-frame-has-box', group: 'paged', what: '分頁列不在時外面那一層有自己的盒子,量高時跳過它(BL-1370 修前;那一層的框也佔高,旁邊那張算少 2)', file: DATA_TABLE, red: ['W-paged-outside', 'W-paged-first-frame', 'W-paged-above'],
    apply: (src) => replaceOnce(replaceOnce(src, /style: \{ background: 'none', [^\n]*name\.startsWith\('--'\)\)\) \}/, "style: { display: 'block' }"), /while \(el && /, "while (el && (el.hasAttribute('data-dt-solo') || ").replace("getComputedStyle(el).display === 'contents') el = el.parentElement", "getComputedStyle(el).display === 'contents')) el = el.parentElement") },
  { id: 'paged-frame-without-class', group: 'paged', what: '產品的 class 沒有寫在外面那一層', file: DATA_TABLE, red: ['W-paged-outside'],
    apply: (src) => replaceOnce(src, /(\{ 'data-dt-solo': '', className: cn\('relative isolate [^\n]*?), className\)/, '$1)') },
  { id: 'paged-frame-without-vars', group: 'paged', what: '產品 style 裡的變數沒有帶到外面那一層,class 用到它時算不出來', file: DATA_TABLE, red: ['W-paged-outside'],
    apply: (src) => replaceOnce(src, / \.\.\.Object\.fromEntries\([^\n]*name\.startsWith\('--'\)\)\)/, '') },
  { id: 'paged-frame-own-wins', group: 'paged', what: '位置、大小照表格自己寫的,不照外面那一層比出來的結果', css: ':where([data-dt-solo] > *) { margin: revert-layer; padding: revert-layer; width: revert-layer }', red: ['W-paged-outside'] },
  { id: 'paged-frame-never-hidden', group: 'paged', what: '那一層一律不給盒子:外層用 class 藏子元素時藏不掉', css: '[data-dt-solo] { display: contents }', red: ['W-paged-outside'] },
  { id: 'paged-frame-product-display', group: 'paged', what: '產品 class 裡的 `md:block` 讓那一層長出盒子,內距算兩次', css: ':where([data-dt-solo]) { display: revert-layer }', red: ['W-paged-outside'] },
  { id: 'paged-frame-shows-ground', group: 'paged', what: '產品的底色也算在那一層上:墊在釘選欄、表頭底下的顏色疊了兩次', file: DATA_TABLE, red: ['W-paged-outside'],
    apply: (src) => replaceOnce(src, /background: 'none', /, '') },
  { id: 'paged-frame-keeps-looks', group: 'paged', what: '外層與產品都寫了透明度時,照表格自己的', css: ':where([data-dt-solo] > *) { opacity: revert-layer }', red: ['W-paged-outside'] },
  { id: 'paged-frame-drops-lines', group: 'paged', what: '外層給的外框線、分隔線的顏色沒有交給表格', css: '@layer base { [data-dt-solo] > * { border-color: currentcolor; outline: none } }', red: ['W-paged-outside'] },
  { id: 'paged-frame-own-position', group: 'paged', what: '定位照表格自己的 `relative`:外層替子元素定位時,只有沒資料的表沒跟著', css: ':where([data-dt-solo] > *) { position: revert-layer; inset: revert-layer }', red: ['W-paged-outside'] },
  { id: 'paged-frame-no-ring', group: 'paged', what: '表格的焦點框也照外面那一層:它拿不到焦點,框就不見了', css: ':where([data-dt-solo] > *) { outline: inherit; outline-offset: inherit }', red: ['W-paged-focus-ring'] },
  { id: 'paged-frame-not-counted', group: 'paged', what: '撐滿高度的表算剩下的高時,漏算上面那張沒有分頁列的分頁表', file: DATA_TABLE, red: ['W-paged-above'],
    apply: (src) => replaceOnce(src, /child\.hasAttribute\('data-dt-solo'\) \? child\.firstElementChild! : child/, 'child') },
  { id: 'paged-frame-not-watched', group: 'paged', what: '同上,有算但沒有看著它:那張表變矮時不重算', file: DATA_TABLE, red: ['W-paged-above'],
    apply: (src) => replaceOnce(src, /for \(const each of \[child, flowBox\(child\)\]\) obs\.observe\(each,/, "obs.observe(child,") },
  { id: 'pick-compares-detached', group: 'pick', what: '收起之後才拿觸發欄位去比先後(修前):它已經卸掉,落點每次不一定', file: 'lib/focus-after-trigger.ts', red: ['K-pick-tab', 'K-pick-tab-sheet'],
    apply: (src) => replaceOnce(src, /trigger\.isConnected \? stop\(exclude\) : before/, 'stop(exclude)') },
  { id: 'pick-stops-inside', group: 'pick', what: '把欄位裡馬上要卸掉的搜尋框算成下一站', file: 'lib/focus-after-trigger.ts', red: ['K-pick-tab', 'K-pick-tab-sheet'],
    apply: (src) => replaceOnce(src, / \|\| trigger\.contains\(el\.parentElement\)/, '') },
  { id: 'edit-keeps-cover', group: 'edit', what: '編輯釘選欄時捲動盒那一側照樣讓位(BL-1355 修前)', file: DATA_TABLE, red: ['B-edit-pinned', 'B-edit-pinned-sheet'],
    apply: (src) => replaceOnce(src, /\n {12}\.\.\.\(editingLane && \{ \[editingLane\]: 0 \}\),/, '') },
  { id: 'edit-reveal-from-stale', group: 'edit', what: '把被蓋住的格讓出來時,從捲之前記下的位置算(BL-1355 修前:瀏覽器剛讓出來的又捲回去)', file: DATA_TABLE, red: ['B-edit-covered'],
    apply: (src) => replaceOnce(src, /\.getBoundingClientRect\(\), body\.scrollLeft\)/, '.getBoundingClientRect(), scrollXRef.current)') },
  { id: 'group-root-counts', group: 'group', what: '往回走時把目前這一項的群組根當成上一站', file: DATA_TABLE, red: ['K-radio-back', 'K-segmented-back', 'K-first-back'],
    apply: (src) => replaceOnce(src, /compositeRootOf\(document\.activeElement\) : null/, 'null : null') },
  { id: 'menu-uses-dom-order', group: 'menu', what: '從選單離開時照整頁 DOM 的先後算', file: 'lib/focus-after-trigger.ts', red: ['K-menu-last-tab', 'K-menu-first-back', 'K-menu-to-scroll-stop', 'K-menu-remounted-tab'],
    apply: (src) => replaceOnce(src, /const order = pageTabOrder\(/, 'const order = tabbableOrder(') },
  { id: 'tab-order-on-old-box', group: 'menu', what: '整張表換過節點,Tab 順序還登記在舊的捲動盒上(修前)', file: DATA_TABLE, red: ['K-menu-remounted-tab'],
    apply: (src) => replaceOnce(src, /\[bodyTabOrder, frame\]/, '[bodyTabOrder]') },
  { id: 'stop-scrolls', group: 'menu', what: '從選單走到捲動區停點時讓瀏覽器去捲', file: DATA_TABLE, red: ['K-menu-first-back'],
    apply: (src) => replaceOnce(src, /return stop === scrollStopRef\.current \? NO_SCROLL : undefined/, 'return undefined') },
  { id: 'menu-landing-rerouted', group: 'menu', what: '把選單算好的那一站當成從表外走進來,再轉一次', file: DATA_TABLE, red: ['K-menu-first-back'],
    apply: (src) => replaceOnce(src, /tabKeyRef\.current = null \/\/ 這一站/, '// 這一站') },
  { id: 'focus-request-kept', group: 'focus', what: 'focusCell 的請求用完沒記下,換尺寸時再放一次', file: DATA_TABLE, red: ['F-focus-once', 'F-focus-sheet-once'],
    apply: (src) => replaceOnce(src, / \|\| handledCellFocusRef\.current === cellFocusRequest\) return/, ') return') },
  { id: 'hidden-actions-zero', group: 'actions', what: '藏著時把操作欄寬記成 0', file: DATA_TABLE, red: ['Q-actions-keep-x'],
    apply: (src) => replaceOnce(replaceOnce(src, /if \(w === 0 && !tableRef\.current\?\.offsetWidth\) return/, ''), /(setMeasuredRightWidth\(w\)\n {4}\}\n {4})return watchBox\(el, measure\)/, '$1measure()\n    const obs = new ResizeObserver(measure)\n    obs.observe(el)\n    return () => obs.disconnect()') },
  { id: 'hidden-rows-dropped-actions', group: 'actions-far', what: '藏著時一列都不掛,操作欄的表頭縮成空表那麼窄(修前)', file: DATA_TABLE, red: ['Q-actions-keep-width'],
    apply: (src) => replaceOnce(src, /observeElementRect: observeBodyRect,/, 'observeElementRect,') },
  { id: 'hidden-grow-no-rows', group: 'actions-grow', what: '藏著時才變成虛擬捲動:照當下的 0 高算,一列都不掛(修前)', file: DATA_TABLE, red: ['Q-actions-grow'],
    apply: (src) => replaceOnce(src, /clientHeight \|\| scrollGeomRef\.current\.height/, 'clientHeight || 0') },
  { id: 'hidden-handle-follows', group: 'handle', what: '藏著時把手照跟,跟到左上角(修前)', file: DATA_TABLE, red: ['Q-handle-stays', 'Q-handle-follows'],
    apply: (src) => replaceOnce(replaceOnce(src, /const follow = whenLaidOut\(rowEl, (\(\) => updateRef\.current\?\.\(\))\)/, 'const follow = $1'), /shown\.observe\(rowEl\)/, '') },
  { id: 'hidden-fill-zero', group: 'fill', what: '藏著時把可用高度記成 0', file: DATA_TABLE, red: ['Q-fill-keep-height', 'Q-fill-keep-height-attr'],
    apply: (src) => replaceOnce(src, /if \(table\.offsetWidth === 0\) return/, '') },
  { id: 'observer-keeps-first', group: 'close-free', what: '整頁共用的觀察在第一個列尾的函式裡建,一直抓著它(修前)', file: 'patterns/element-anatomy/item-anatomy.tsx', red: ['M-close-frees-table'],
    apply: (src) => replaceOnce(src, /new ResizeObserver\(markRowEndShown\)/, 'new ResizeObserver((entries) => markRowEndShown(entries))') },
  { id: 'truncate-observer-keeps-first', group: 'close-free', what: '看字有沒有被截的那個整頁共用觀察,回呼寫在第一個用到的函式裡,一直抓著那一格(2026-12-28 修前)', file: 'hooks/use-truncated.ts', red: ['M-close-frees-table'],
    apply: (src) => replaceOnce(src, /new ResizeObserver\(tellShared\)/, 'new ResizeObserver((entries) => tellShared(entries))') },
  { id: 'wheel-keeps-first', group: 'close-free', what: '整份文件共用的滾輪紀錄在第一個浮層的函式裡建,一直抓著它(修前)', file: 'lib/overlay-scroll-handoff.ts', red: ['M-close-frees-table'],
    apply: (src) => replaceOnce(src, /watches\.get\(doc\) \?\? createWatch\(doc\)/, 'watches.get(doc) ?? ((made) => Object.assign(made, { onWheel: ((on) => (event: WheelEvent) => on(event))(made.onWheel) }))(createWatch(doc))') },
  { id: 'closed-keeps-scroller', group: 'close-free', what: '關掉的表,虛擬化器還記著剛放開的捲動盒(修前)', file: DATA_TABLE, red: ['M-close-frees-table', 'M-close-frees-enter', 'M-close-frees-click'],
    apply: (src) => replaceOnce(src, /\n {4}virtualizer\['_detachedFrom'\] = null\n(?=    lastHostRef)/, '\n') },
  { id: 'closed-keeps-marked', group: 'close-free', what: '關掉的表還記著滑過時標過的列(修前)', file: DATA_TABLE, red: ['M-close-frees-table', 'M-close-frees-click'],
    apply: (src) => replaceOnce(src, /markedRef\.current = \[\]\n(?=\s+unwatchRef\.current)/, '\n') },
  { id: 'closed-keeps-host', group: 'close-free', what: '關掉的表,拖曳的浮層宿主還接在拆下來的那棵樹上(修前)', file: DATA_TABLE, red: ['M-close-frees-table', 'M-close-frees-enter', 'M-close-frees-click'],
    apply: (src) => replaceOnce(src, /lastHostRef\.current\?\.remove\(\)\n/, '\n') },
  { id: 'held-key-keeps-layer', group: 'close-free', what: '「按住 Enter 不算數」整頁共用的紀錄直接拿著掛過的浮層(修前)', file: 'lib/overlay-held-key.ts', red: ['M-close-frees-table', 'M-close-frees-enter', 'M-close-frees-click'],
    apply: (src) => replaceOnce(src, /new WeakRef\(layer\)/, '{ deref: () => layer } as WeakRef<Element>') },
  { id: 'held-key-keeps-pressed', group: 'close-free', what: '只有「這一下按在哪一層」直接拿著元素:按 Enter 選了一項、之後沒再按鍵,關掉的選單一直在(修前)', file: 'lib/overlay-held-key.ts', red: ['M-close-frees-enter'],
    apply: (src) => replaceOnce(src, /ref\.pressed = isOpen && worksOn\n/, '$&      if (ref.pressed) ref.deref = () => layer\n') },
  { id: 'given-back-kept', group: 'close-free', what: '用滑鼠關掉浮層後,一直記著焦點還給了哪一顆、是哪一下造成的,到下一次關浮層才換掉(修前)', file: 'lib/overlay-focus-return.ts', red: ['M-close-frees-click'],
    apply: (src) => replaceOnce(src, /by\.back = target/, 'Object.assign(giveBack, { by, target })') },
  { id: 'closed-keeps-opener', group: 'close-each', what: '開啟它的那一顆記在一直掛著的元件上(修前):確認框關掉後,開它的整張表收不回來', file: 'lib/overlay-focus-return.ts', red: ['M-close-frees-each'],
    apply: (src) => replaceOnce(replaceOnce(src, /return \{\n {4}\/\/ FocusScope 派發/, 'const kept = React.useRef<unknown>(null)\n  $&'), /recordOpener\(layerOf\(event\), captureFocusOrigin\(\)\)/, 'recordOpener(layerOf(event), (kept.current = captureFocusOrigin()) as HTMLElement | null)') },
  { id: 'closed-keeps-coexist-body', group: 'close-each', what: '一直掛著的那一筆「這一次打開」直接拿著本體(0.1.0-beta.168 途中,判斷底下有沒有別的對話框的那一支就是這樣)', file: 'lib/overlay-portal.tsx', red: ['M-close-frees-each'],
    apply: (src) => replaceOnce(src, /=> \{ layer\.body = body \}/, '=> { layer.body = body; if (body && opening) Object.assign(opening, { body }) }') },
  { id: 'closed-keeps-exit-node', group: 'close-each', what: '看收起那一刻的那一支直接拿著節點(修前)', file: 'lib/overlay-focus-return.ts', red: ['M-close-frees-each'],
    apply: (src) => replaceOnce(src, /new WeakSet<HTMLElement>\(\)/, 'new Set<HTMLElement>()') },
  { id: 'closed-still-untold', group: 'close-each', what: '減少動態時不多留那一格(修前):內容當場拿掉,還焦點的那一步來不及,產品收不到 onBlur,React 也一直記著那個輸入框', file: 'tokens/motion/overlay-motion.ts', red: ['M-close-frees-each', 'M-close-tells-left', 'M-close-late-tab', 'M-close-still-hidden'],
    apply: (src) => replaceOnce(src, /'data-\[state=closed\]:overlay-exit-hold'/, "''") },
  { id: 'closed-late-untold', group: 'close-each', what: '不是 modal 的對話框拿掉前不先離開(修前):焦點跟著內容一起拿掉', file: 'lib/overlay-focus-return.ts', red: ['M-close-tells-left'],
    apply: (src) => replaceOnce(src, /\n {2}node\.addEventListener\('animationend', /, '\n  void (') },
  { id: 'closed-declined-untold', group: 'close-each', what: '產品擋掉還焦點時不先離開(修前):焦點跟著內容一起拿掉,React 也一直記著那個輸入框', file: 'lib/overlay-focus-return.ts', red: ['M-close-frees-each', 'M-close-tells-left'],
    apply: (src) => replaceOnce(src, /\n {8}leave\(\)\n/, '\n') },
  // 收起途中又打開,焦點現在有兩步顧著:沒有提早離開(這一道)、打開時放回裡面(`reopened`;單獨拿掉它由 overlay-nested-dismiss 守)。只弄壞一步,M-close-still-hidden 最後一格不會紅 → 兩步一起拿掉
  { id: 'closed-late-leaves-early', group: 'close-each', what: '不是 modal 的對話框一關就停用、離開,又打開時也不放回裡面:焦點掉到頁面本身', file: 'lib/overlay-focus-return.ts', red: ['M-close-late-tab', 'M-close-still-hidden'],
    apply: (src) => replaceOnce(replaceOnce(src, /\n {2}node\.addEventListener\('animationend', .*\n/, "\n  new MutationObserver(() => { node.inert = node.dataset.state === 'closed'; if (node.inert) leave() }).observe(node, { attributes: true, attributeFilter: ['data-state'] })\n"), /\n {4}if \(node\.dataset\.state === 'open'\) reopened\(\)\n/, '\n') },
  { id: 'closed-late-waits-hold', group: 'close-each', what: '減少動態時不是 modal 的對話框也等看不見的那一格(修前):這時按 Tab 從頁尾算起', file: 'lib/overlay-focus-return.ts', red: ['M-close-late-tab'],
    apply: (src) => replaceOnce(src, / \|\| animationName !== 'overlay-hold'\) return/, ' || animationName) return') },
  { id: 'closed-late-waits-timer', group: 'close-each', what: '減少動態時內容當場拿掉、焦點等計時器才還(0.1.0-beta.167):連著按的 Tab 從頁尾算起', file: 'lib/overlay-focus-return.ts', red: ['M-close-late-tab'],
    apply: (src) => replaceOnce(src, /if \(doc\.activeElement === doc\.body && /, 'if (!animationName && ') },
  { id: 'closed-late-forgets-trigger', group: 'close-each', what: '不是 modal 的對話框打開時沒記觸發鈕(修前):一進頁面就開著的,關掉後焦點掉到頁面本身', file: 'lib/overlay-focus-return.ts', red: ['M-close-at-load'],
    apply: (src) => replaceOnce(src, /if \(trigger\) triggerAtOpen\.set\(node, trigger\)/, 'if (trigger && !late) triggerAtOpen.set(node, trigger)') },
  { id: 'closed-late-forgets-place', group: 'close-each', what: '不是 modal 的對話框打開時沒記觸發鈕排在哪(修前):那一列拿掉後再關,焦點掉到頁面本身', file: 'lib/overlay-focus-return.ts', red: ['M-close-at-load'],
    apply: (src) => replaceOnce(src, /\n {4}rememberPlace\(openerOfLayer\(node\)\)\n/, '\n    if (!late) rememberPlace(openerOfLayer(node))\n') },
  { id: 'closed-asks-twice', group: 'close-each', what: '不是 modal 的對話框當場還過焦點,內容拿掉後又問一次', file: 'components/Dialog/dialog.tsx', red: ['M-close-asks-once'],
    apply: (src) => replaceOnce(src, /(onOpenAutoFocus: handleOpenAutoFocus,\n {4}modal),/, '$1: true,') },
  { id: 'closed-viewer-asks-twice', group: 'close-each', what: '不是 modal 的檢視器當場還過焦點,內容拿掉後又問一次', file: 'components/FileViewer/file-viewer.tsx', red: ['M-close-asks-once'],
    apply: (src) => replaceOnce(src, /onCloseAutoFocus=\{exitFocus\.onCloseAutoFocus\}/, 'onCloseAutoFocus={handleCloseAutoFocus}') },
  { id: 'closed-hold-seen', group: 'close-each', what: '減少動態時多留的那一格看得見', css: '@keyframes overlay-hold { from, to { opacity: 1 } }', red: ['M-close-still-hidden'] },
  { id: 'closed-mask-in-the-way', group: 'close-each', what: '那一格裡,對話框的遮罩還擋著點擊', css: '[data-modal-mask][data-state="closed"] { visibility: visible !important; pointer-events: auto !important }', red: ['M-close-still-hidden'] },
  { id: 'closed-hold-in-the-way', group: 'close-each', what: '那一格裡,錨定浮層外面那一層還擋著點擊', css: '[data-radix-popper-content-wrapper] { pointer-events: auto !important }', red: ['M-close-still-hidden'] },
  { id: 'closed-keeps-esc-layers', group: 'close-each', what: '按 Esc 那一刻開著的浮層直接拿著節點(修前):下一次按 Esc 之前關掉的,連同開它的整張表收不回來', file: 'lib/overlay-escape.ts', red: ['M-close-frees-each'],
    apply: (src) => replaceOnce(replaceOnce(replaceOnce(src, /let openAtPress = new WeakSet<Element>\(\)/, 'let openAtPress: Element[] = []'), /openAtPress\.has\(layer\)/, 'openAtPress.includes(layer)'), /openAtPress = new WeakSet\(openNow\(doc\)\)/, 'openAtPress = openNow(doc)') },
  { id: 'closed-keeps-menu-node', group: 'close-each', what: '選單直接拿著這次掛上的節點(修前)', file: 'components/DropdownMenu/dropdown-menu-keyboard.ts', red: ['M-close-frees-each'],
    apply: (src) => replaceOnce(src, /new WeakSet<T>\(\)/, 'new Set<T>()') },
  { id: 'closed-keeps-press', group: 'close-each', what: '選單直接拿著最後處理過的那一下事件(修前)', file: 'lib/overlay-early-press.ts', red: ['M-close-frees-each'],
    apply: (src) => replaceOnce(src, /new WeakSet<Event>\(\)/, 'new Set<Event>()') },
  { id: 'closed-keeps-height', group: 'close-each', what: '擺放那一支記打開時的高,直接拿著節點(修前)', file: 'lib/overlay-placement.ts', red: ['M-close-frees-each'],
    apply: (src) => replaceOnce(src, /new WeakMap<HTMLElement, OpenHeight>\(\)/, 'new Map<HTMLElement, OpenHeight>()') },
  { id: 'closed-keeps-card', group: 'close-each', what: '名片關掉後還拿著看內容的觀察者(修前)', file: 'components/HoverCard/hover-card.tsx', red: ['M-close-frees-each'],
    apply: (src) => replaceOnce(src, /\n {4}observer\.current = null[^\n]*/, '') },
  { id: 'closed-keeps-focus-event', group: 'close-each', what: '離開欄位後還留著最後一次焦點事件,欄位有接 onBlur 的(修前)', file: 'lib/composite-field-focus.ts', red: ['M-close-frees-each'],
    apply: (src) => replaceOnce(src, /\n {4}lastFocusRef\.current = null[^\n]*/, '') },
  { id: 'closed-keeps-focus-event-plain', group: 'close-each', what: '離開欄位後還留著最後一次焦點事件,欄位沒接 onBlur 的(修前)', file: 'lib/composite-field-focus.ts', red: ['M-close-frees-each'],
    apply: (src) => replaceOnce(src, /\n {4}else lastFocusRef\.current = null[^\n]*/, '') },
  { id: 'closed-keeps-page', group: 'close-beside', what: '並存浮層關掉、解了鎖,那筆紀錄與停用過的名單都還留著', file: 'lib/overlay-coexistence.ts', red: ['M-close-frees-beside'],
    apply: (src) => replaceOnce(replaceOnce(src, /applied\.current\?\.undo\(\); applied\.current = undefined/, 'applied.current?.undo()'), /for \(const el of locked\.splice\(0\)\)/, 'for (const el of locked)') },
  { id: 'rows-chained', group: 'scroll-free', what: '重用的列元素抓著那一次畫的全部列,一次串一次(修前的根因;節點照樣放掉)', file: DATA_TABLE, red: ['M-scroll-frees-rows'],
    apply: (src) => replaceOnce(src, /for \(let i = 0; i < rows\.length; i\+\+\) laneOut!\.set\(i, rowEl\(rows\[i\], i\)\)/, 'rows.forEach((row, i) => laneOut!.set(i, rowEl(row, i)))') },
  { id: 'hidden-frame-zero', group: 'pins', what: '藏著時把表格框寬記成 0', file: DATA_TABLE, red: ['Q-pins-keep'],
    apply: (src) => replaceOnce(src, /if \(w > 0\) setFrameWidth\(w\)([^\n]*\n {4})return watchBox\(el, measure\)/, 'setFrameWidth(w)$1measure()\n    const obs = new ResizeObserver(measure)\n    obs.observe(el)\n    return () => obs.disconnect()') },
  { id: 'drag-scroll-whole-box', group: 'drag', what: '自動捲動整個交回 dnd-kit(從捲動盒四邊量;2026-12-25 前的寫法)', file: DRAG_SCROLL, red: ['D-row-edges', 'D-row-sides', 'D-column-sideways-only', 'D-pinned-order', 'D-stops'],
    apply: (src) => replaceOnce(src, /if \(!area \|\| element !== area\.box\) return true/, 'if (area || !area) return true') },
  { id: 'drag-scroll-column-vertical', group: 'drag', what: '拖欄時也捲上下', file: DRAG_SCROLL, red: ['D-column-sideways-only', 'D-pinned-order'],
    apply: (src) => replaceOnce(src, /pointer && !sideways \?/, 'pointer ?') },
  { id: 'drag-scroll-minus-pins', group: 'drag', what: '左邊扣掉釘選欄:整塊釘選欄都算過了邊緣', file: DRAG_SCROLL, red: ['D-row-sides', 'D-column-sideways-only', 'D-pinned-order'],
    apply: (src) => replaceOnce(src, /pointer\.x, rect\.left, rect\.right/, "pointer.x, rect.left + (box.querySelector<HTMLElement>('[data-datatable-header-panel=\"left\"]')?.offsetWidth ?? 0), rect.right") },
  { id: 'drag-scroll-blocks-page', group: 'drag', what: '拖曳時外層頁面也不准捲', file: DRAG_SCROLL, red: ['D-outer-first'],
    apply: (src) => replaceOnce(src, /if \(!area \|\| element !== area\.box\) return true/, 'if (!area) return true\n      if (element !== area.box) return false') },
  { id: 'drag-scroll-never-stops', group: 'drag', what: '放開、取消、拿掉時沒有停', file: DRAG_SCROLL, red: ['D-stops'],
    apply: (src) => replaceOnce(src, /stop\(\) \{\n/, 'stop() {\n      if (timer !== undefined) return\n') },
]
/** React 19 才有的「整塊藏起來」(`Activity`):藏起來 ≠ 關掉。表格放在產品自己建、在 effect 裡掛上頁面、收尾時移走的容器裡(常見的彈窗寫法) */
const AGAIN_HARNESS = `
import * as React from 'react'
import { createPortal, flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { DataTable } from '@/design-system/components/DataTable/data-table'
const COLS: any = [{ accessorKey: 'po', header: '採購單' }, { accessorKey: 'vendor', header: '供應商' }], Activity = (React as any).Activity
const DATA = Array.from({ length: 40 }, (_, i) => ({ id: 'r' + i, po: 'PO-' + (1001 + i), vendor: '供應商 ' + (i + 1) }))
function OwnBox({ children }: any) {
  const [box] = React.useState(() => document.createElement('div'))
  React.useEffect(() => { document.body.appendChild(box); return () => box.remove() }, [box])
  return createPortal(children, box)
}
function Again() {
  const [on, set] = React.useState(true)
  ;(window as any).__on = set
  return <Activity mode={on ? 'visible' : 'hidden'}><OwnBox><div style={{ width: 600 }}><DataTable columns={COLS} data={DATA} getRowId={(r: any) => r.id} maxHeight={300} enableRowDrag onRowReorder={() => {}} aria-label="採購單" /></div></OwnBox></Activity>
}
const LONG = '請於週五前送達北區倉庫,並附上驗收單與發票影本,聯絡人王小明,改期請先來電'
/** \`tall\` = 最底 12 列一行高,上面每一列都是四行的一段話(備註欄)。12 列蓋得滿最底那一屏:從最底往上每走過一列就遇到一列沒量過的高列,跟緩衝掛幾列無關 */
const orders = (n: number, tall?: boolean) => Array.from({ length: n }, (_, i) => ({ id: 'r' + i, po: 'PO-' + (1001 + i), vendor: tall ? (i < n - 12 ? LONG.repeat(4) : '供應商 ' + (i + 1)) : i % 3 ? '供應商 ' + (i + 1) : LONG }))
const NEXT: any = { 刪五列: (d: any) => d.slice(5), 剩二十: (d: any) => d.slice(Math.floor(d.length / 2) - 10, Math.floor(d.length / 2) + 10), 加五列: (d: any) => [...Array.from({ length: 5 }, (_, i) => ({ id: 'n' + d[0].id + i, po: '新單', vendor: i % 3 ? '新的' : LONG })), ...d], 上面的字變長: (d: any) => d.map((r: any, i: number) => (i < 4 ? { ...r, vendor: r.vendor + LONG + LONG } : r)) }
const cols = (wrap: boolean) => COLS.map((c: any) => ({ ...c, size: 200, meta: { wrap } }))
/** 旁邊的內容還在載入:\`Suspense\` 把整塊先藏起來 */
const loading = new Promise(() => {}), Hold = ({ on }: any) => { if (!on) throw loading; return null }
/** 上面的列多了、少了、字變長:藏著時換資料(\`__rows\`),或同一次更新又藏又換(\`__both\`);\`__later\` = 排著藏,不當場。藏起、打開時表格自己不重畫(同產品把它當 children 傳進來) */
function Place({ n, tab, wrap, tall, wait }: any) {
  const [on, set] = React.useState(true), [rows, change] = React.useState(() => orders(n, tall))
  ;(window as any).__on = (x: boolean) => flushSync(() => set(x))
  ;(window as any).__later = () => set(false)
  ;(window as any).__rows = (how: string) => flushSync(() => change(NEXT[how]))
  ;(window as any).__both = (x: boolean, how: string) => flushSync(() => { set(x); change(NEXT[how]) })
  const table = React.useMemo(() => <div style={{ width: 600 }}><DataTable columns={cols(wrap)} data={rows} getRowId={(r: any) => r.id} maxHeight={tall ? 420 : 300} aria-label="採購單" /></div>, [rows, wrap, tall])
  return tab ? <div style={{ display: on ? 'block' : 'none' }}>{table}</div> : wait ? <React.Suspense fallback={null}>{table}<Hold on={on} /></React.Suspense> : <Activity mode={on ? 'visible' : 'hidden'}>{table}</Activity>
}
/** 轉場換資料,表格畫完、後面還沒:\`late.wait\` = 後面的內容還在等;\`late.ms\` = 後面 12 塊各要畫多久 */
const late: any = ((window as any).__late = {})
const After = ({ rows }: any) => { if (rows !== late.shown) { late.drawn++; late.tell?.(); if (late.wait) throw late.wait } for (const t = performance.now(); performance.now() - t < late.ms;); return null }
function Late({ n, flat }: any) {
  const [rows, change] = React.useState(() => orders(n)), [limit, cap] = React.useState<any>(300), [beat, again] = React.useState(0), seen = limit === 300 ? rows : limit, columns = React.useMemo(() => cols(!flat), [flat])
  late.beat = () => again((x) => x + 1)
  React.useLayoutEffect(() => { late.shown = seen; late.drawn = 0; late.tell?.() })
  late.now = (how: string) => { late.wait = null; flushSync(() => change(NEXT[how])) }
  late.soon = (how: string) => change(NEXT[how])
  late.start = (how: string, { ms = 0, wait = false }: any) => { late.ms = ms; late.wait = wait && new Promise<void>((go) => { late.go = () => { late.wait = null; go() } }); React.startTransition(() => (how === '拿掉限高' ? cap('none') : change(NEXT[how]))) }
  const beat1 = () => { const lost = late.drawn; flushSync(() => again((x) => x + 1)); return lost }
  // 打斷幾遍:每次都等「這一遍畫到表格後面了」才打斷,不看過了幾毫秒(原本固定等 12 毫秒,慢的機器上那時還沒開始畫)。
  // 通知走 MessageChannel:React 讓出來的下一刻就輪到它,後面 12 塊還沒畫完。已經換上(剩 left 列)就停;回打斷到幾遍。
  // 換資料也在這裡開始:分兩次從頁面外叫,中間卡一下重畫就整段做完了,沒有東西可以打斷
  late.interrupt = async (how: string, times: number, left: number, capMs: number) => {
    late.start(how, { ms: 3 }); let lost = 0; const until = performance.now() + capMs
    for (let i = 0; i < times && late.shown.length !== left; i++) {
      await new Promise<void>((go) => { const timer = setTimeout(go, Math.max(0, until - performance.now())); late.tell = () => { late.tell = null; clearTimeout(timer); const soon = new MessageChannel(); soon.port1.onmessage = () => go(); soon.port2.postMessage(0) }; if (late.drawn) late.tell() })
      if (beat1()) lost++
    }
    late.tell = null
    return lost
  }
  return <><div style={{ width: 600 }}><DataTable columns={columns} data={rows} getRowId={(r: any) => r.id} maxHeight={limit} aria-label={'採購單' + beat} /></div><React.Suspense fallback={null}>{Array.from({ length: 12 }, (_, i) => <After key={i} rows={seen} beat={beat} />)}</React.Suspense></>
}
/** 欄比框寬、格子裡有按鈕的表;late.pin() = 轉場多凍結一欄,後面的內容還在等 */
const WIDE: any = [...'abcdefghij'].map((k) => ({ id: k, header: '欄 ' + k, size: 160, enableSorting: false, cell: () => <button data-b={k}>{k}</button> })), ONE = [{ id: 'r0' }]
function Pins() {
  const [pins, pin] = React.useState(['a'])
  React.useLayoutEffect(() => { late.shown = pins; late.drawn = 0 })
  late.pin = () => { late.wait = new Promise<void>((go) => { late.go = () => { late.wait = null; go() } }); React.startTransition(() => pin(['a', 'b'])) }
  return <><div style={{ width: 800 }}><DataTable columns={WIDE} data={ONE} getRowId={(r: any) => r.id} pinnedLeftColumns={pins} aria-label="工單" /></div><React.Suspense fallback={null}><After rows={pins} /></React.Suspense></>
}
/** 出貨單的格子裡再放一張品項表(列號會跟外層撞) */
const ITEMS: any = [{ accessorKey: 'sku', header: '料號', size: 120, cell: (c: any) => <button data-sku={c.row.original.sku}>{c.row.original.sku}</button> }], PACKED: any = [COLS[0], { id: 'items', header: '品項', size: 300, meta: { wrap: true }, cell: (c: any) => <DataTable columns={ITEMS} data={[0, 1, 2].map((k) => ({ id: c.row.id + k, sku: 'SKU-' + c.row.index + '-' + k }))} getRowId={(r: any) => r.id} aria-label={'品項 ' + c.row.index} /> }]
function Nested() { const [rows] = React.useState(() => orders(120)); return <div style={{ width: 600 }}><DataTable columns={PACKED} data={rows} getRowId={(r: any) => r.id} maxHeight={420} aria-label="出貨單" /></div> }
// 扮成 Safari:虛擬化器只有在 Safari 上才會「滾輪正在滾就先記著,停了才補捲動位置」(H-again-wheel);其他列不用滾輪,不受影響
Object.defineProperty(navigator, 'userAgent', { value: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15' })
const root = createRoot(document.getElementById('root')!)
;(window as any).__show = (id: string) => { const [kind, n, ...how] = id.split('-'); late.ms = 0; late.wait = null; root.render(<TooltipProvider><div data-case={id}>{kind === 'pins' ? <Pins key={id} /> : kind === 'nested' ? <Nested key={id} /> : kind === 'late' ? <Late key={id} n={+n} flat={how.includes('flat')} /> : n ? <Place key={id} n={+n} tab={how.includes('tab')} wrap={how.includes('wrap')} tall={how.includes('tall')} wait={how.includes('wait')} /> : <Again />}</div></TooltipProvider>) }
root.render(<div data-harness-ready>ready</div>)
`
/** 看得到的列:單號 → 上緣;捲動盒的位置 */
const PLACE_LOOK = `(() => { const box = document.querySelector('[data-datatable-hscroll]'), from = box.querySelector('[role=columnheader]').getBoundingClientRect().bottom, to = box.getBoundingClientRect().bottom; return { top: box.scrollTop, rows: [...box.querySelectorAll('[data-row-index]')].map((el) => [el.textContent.match(/PO-\\d+/)?.[0], el.getBoundingClientRect()]).filter(([po, r]) => po && r.bottom > from + 1 && r.top < to - 1).map(([po, r]) => [po, r.top]) } })()`
/** 還看得到的第一列移了多少(扣掉使用者自己捲的 by) */
const shiftOf = (was, now, by = 0) => { const at = new Map(now.rows), kept = was.rows.find(([po]) => at.has(po)); return kept ? Math.round(at.get(kept[0]) - kept[1] + by) || 0 : '列不見' }
const placeScroll = async (page, d, part) => { await page.evaluate((f) => { const box = document.querySelector('[data-datatable-hscroll]'); box.scrollTop = Math.round((box.scrollHeight - box.clientHeight) * f) }, part); await d.settle() }
/** 平滑捲沒有計時器可以等:連續 12 個畫面更新沒動才算停,回停在哪 */
const smoothEnd = (page) => page.evaluate(() => new Promise((done) => { const box = document.querySelector('[data-datatable-hscroll]'); let last = box.scrollTop, still = 0; const look = () => { still = box.scrollTop === last ? still + 1 : 0; last = box.scrollTop; if (still < 12) requestAnimationFrame(look); else done(last) }; requestAnimationFrame(look) }))
/**
 * 看得到的列往下走了多少(版面算完、畫出來之前讀:很深的元素的尺寸通知排在表格自己的後面)。從第一次動起算,n 格畫面後停;不給 n = 走到停住。
 * 回 [走多遠, 第一格之後走多遠, 那一段幾毫秒]:照時間走的(滾輪鍵)比快慢,不比距離 —— 機器慢時同樣幾格畫面比較久
 */
const UP_STEPS = (n) => new Promise((done) => {
  const box = document.querySelector('[data-datatable-hscroll]'), root = document.body.appendChild(document.createElement('div'))
  let deep = root, was = null, from = 0, first = 0, rest = 0, count = 0, still = 0, looks = 0
  for (let i = 0; i < 60; i++) deep = deep.appendChild(document.createElement('i'))
  root.style.cssText = 'position:fixed;left:-9px;width:1px;height:1px'
  const look = (at) => { const paint = new ResizeObserver(() => {
    paint.disconnect()
    const top = box.getBoundingClientRect().top, now = new Map([...box.querySelectorAll('[data-row-index]')].map((el) => [el.dataset.rowIndex, el.getBoundingClientRect().top - top]))
    const kept = was && [...now].find(([i, y]) => was.has(i) && y > 60 && y < box.clientHeight), step = kept ? Math.round(kept[1] - was.get(kept[0])) : 0
    was = now
    if (from) { rest += step; count++; still = step ? 0 : still + 1 } else if (step) { from = at; first = step }
    if ((from && (n ? count >= n : still >= 12)) || ++looks > 900) { root.remove(); done([first + rest, rest, at - from]) } else requestAnimationFrame(look)
  }); paint.observe(deep) }
  requestAnimationFrame(look)
})
const placeAt = async (page, d, id) => {
  await page.evaluate(() => window.__show('blank')); await d.settle(); await page.evaluate((x) => window.__show(x), id); await d.settle(); await placeScroll(page, d, 0.5); await placeScroll(page, d, 0.5)
  const was = await page.evaluate(PLACE_LOOK); if (was.rows.length < 4) throw new InstrumentError(`${id} 沒認到列`); return was
}
const placeOn = async (page, d, on) => { await page.evaluate((v) => window.__on(v), on); await d.settle(); if (await page.evaluate(() => !!document.querySelector('[data-datatable-hscroll]')?.clientHeight) !== on) throw new InstrumentError(on ? '表格沒有再出現' : '表格沒有藏起來') }
/** 捲到 `part`,停下的計時器登記的那個動畫影格跑完、補列還沒畫的那一刻,產品自己捲到 `to`(負的 = 從那裡往上這麼多)。照登記的先後抓,不看過了幾毫秒。回那一刻看得到的列 */
const jumpAtStop = async (page, to, part = 0.8) => {
  const hit = await page.evaluate(({ to, look, part }) => new Promise((done) => {
    const box = document.querySelector('[data-datatable-hscroll]'), { setTimeout: timer, requestAnimationFrame: frame } = window; let fromTimer = false
    const finish = (hit) => { clearTimeout(giveUp); Object.assign(window, { setTimeout: timer, requestAnimationFrame: frame }); done(hit) } // 不清掉放棄的計時器,它會在下一次還在等的時候把換掉的兩支換回去
    window.setTimeout = (f, ms, ...rest) => timer(() => { fromTimer = true; try { f(...rest) } finally { fromTimer = false } }, ms)
    window.requestAnimationFrame = (f) => { const stop = fromTimer; return frame((t) => { f(t); if (stop) { const was = new Function('return ' + look)(); box.scrollTop = to < 0 ? box.scrollTop + to : to; finish(was) } }) }
    const giveUp = timer(() => finish(false), 10_000); box.scrollTop = (box.scrollHeight - box.clientHeight) * part
  }), { to, look: PLACE_LOOK, part })
  if (!hit) throw new InstrumentError('沒等到表格停下那一格')
  return hit
}
/**
 * 等停下、上下的緩衝列補滿,回 [補滿了沒, 上面幾列, 下面幾列]。停捲要等 150 毫秒沒動,`settle` 不等它;補得滿的一補好就往下走,一直補不滿的等 5 秒才算。
 * 各 10 列(效能規格「預掛緩衝」);表頭蓋住的那幾列算在下面那一側裡,所以下限跟 data-table-scroll-cost 一樣取 8
 */
const spareRows = (page) => page.evaluate(async () => {
  const look = () => {
    const box = document.querySelector('[data-datatable-hscroll]'), from = box.querySelector('[role=columnheader]').getBoundingClientRect().bottom, to = box.getBoundingClientRect().bottom, last = window.__late.shown.length - 1
    const rows = [...box.querySelectorAll('[data-row-index]')].map((el) => [+el.dataset.rowIndex, el.getBoundingClientRect()]), on = rows.filter(([, r]) => r.bottom > from + 1 && r.top < to - 1).map(([i]) => i), a = Math.min(...on), b = Math.max(...on)
    const side = (test) => new Set(rows.map(([i]) => i).filter(test)).size, above = side((i) => i < a), below = side((i) => i > b)
    return [on.length > 3 && above >= Math.min(8, a) && below >= Math.min(8, last - b), above, below]
  }
  for (const until = performance.now() + 5000; !look()[0] && performance.now() < until;) await new Promise(requestAnimationFrame)
  return look()
})
/** 在畫面更新的回呼裡打開,讀那一格畫完之後的樣子 */
const openAndLook = (page) => page.evaluate((look) => new Promise((done) => requestAnimationFrame(() => { window.__on(true); const after = new MessageChannel(); after.port1.onmessage = () => done(new Function('return ' + look)()); after.port2.postMessage(0) })), PLACE_LOOK)
const AGAIN_ROWS = [
  { id: 'H-again-handle', group: 'again', show: 'again', what: '可以拖列的表整塊藏起再出現(React 19 `Activity`、產品自己掛的容器)→ 滑過列,把手還在(BL-1427)',
    run: async ({ page, d }) => {
      const handles = async () => {
        await page.mouse.move(0, 0)
        const at = await page.evaluate(() => { const r = document.querySelector('[data-row-index="2"]')?.getBoundingClientRect(); return r && [r.x + 80, r.y + r.height / 2] })
        if (!at) throw new InstrumentError('表格沒有列')
        await page.mouse.move(...at, { steps: 3 })
        await d.settle()
        return page.evaluate(() => [...document.querySelectorAll('[data-row-drag-handle]')].filter((el) => el.checkVisibility({ opacityProperty: true })).length)
      }
      const before = await handles()
      if (!before) throw new InstrumentError('一開始滑過列就沒有把手')
      await page.evaluate(() => window.__on(false))
      await d.settle()
      if (await page.evaluate(() => !!document.querySelector('[data-row-index]'))) throw new InstrumentError('表格沒有藏起來')
      await page.evaluate(() => window.__on(true))
      await d.settle()
      const after = await handles()
      return [after === before, `藏之前 ${before} 顆,再出現後 ${after} 顆`]
    } },
  { id: 'H-again-place', group: 'again', show: 'place-34', what: '整塊藏著時(React 19 `Activity`)上面的列多了、少了一次或兩次,跨不跨虛擬捲動門檻都有 → 再打開,第一格畫面起看得到的列就停在原處;捲到別處再藏一次、再打開 → 停在捲到的地方',
    run: async ({ page, d }) => {
      const got = [], bad = []
      for (const id of ['place-28', 'place-34', 'place-200']) for (const list of [['刪五列'], ['加五列'], ['刪五列', '加五列'], ['加五列', '加五列']]) {
        const was = await placeAt(page, d, id)
        await placeOn(page, d, false); for (const how of list) { await page.evaluate((x) => window.__rows(x), how); await d.settle() }
        const first = shiftOf(was, await openAndLook(page)); await d.settle(); const moved = shiftOf(was, await page.evaluate(PLACE_LOOK))
        await placeScroll(page, d, 0.8); const { top } = await page.evaluate(PLACE_LOOK); await placeOn(page, d, false); await placeOn(page, d, true); const back = Math.round((await page.evaluate(PLACE_LOOK)).top - top)
        got.push(moved, back); if (first || moved || back) bad.push(`${id} ${list.join('、')}:第一格移 ${first}、停下後移 ${moved}、再藏一次移 ${back}`)
      }
      return [!bad.length, bad.join(' | ') || `${got.length} 格都是 0`]
    } },
  { id: 'H-again-grown', group: 'again-grown', show: 'place-100-wrap', what: '剛捲到新位置、列正在變高的同一格畫面,整塊排著被藏起來(React 19 `Activity`、旁邊有內容還在載入的 `Suspense`)或整張拿掉 → 頁面沒有錯誤;再打開,表格還在、相鄰兩列緊接著(≤ 1.5px)(BL-1599)',
    run: async ({ page, d }) => {
      const seen = []
      for (const [name, id] of [['Activity', 'place-100-wrap'], ['Suspense', 'place-100-wrap-wait'], ['拿掉', 'place-100-wrap']]) {
        // 只捲一次:附近還有沒量過高度的列,再打開接回它們時才會再叫一次(都量過的話整頁空白那一種做不出來)
        await page.evaluate(() => window.__show('blank')); await d.settle(); await page.evaluate((x) => window.__show(x), id); await d.settle(); await placeScroll(page, d, 0.5)
        // 上面那一側的預掛要停捲 150 毫秒後才補,`settle` 不等它:等那一列真的掛上才往下(慢機器上兩台都沒等到過)
        await page.waitForFunction(() => { const box = document.querySelector('[data-datatable-hscroll]'), top = box.getBoundingClientRect().top; return [...box.querySelectorAll('[data-row-index]')].some((one) => one.getBoundingClientRect().bottom < top - 5) }, null, { timeout: 10_000 }).catch(() => {}) // 等不到 → 下面 row: false,判儀器失效
        const got = await page.evaluate(async (gone) => {
          const broke = [], on = (e) => { if (!/ResizeObserver loop/.test(e.message)) broke.push(e.message); e.preventDefault() }, frames = async (n) => { for (let i = 0; i < n; i++) await new Promise(requestAnimationFrame) }
          const box = document.querySelector('[data-datatable-hscroll]'), top = box.getBoundingClientRect().top, rows = (from) => [...from.querySelectorAll('[data-row-index]')].sort((a, b) => a.dataset.rowIndex - b.dataset.rowIndex)
          // 視窗上面預掛的那一列:它變高時虛擬化器要同時挪位置,會叫產品當場重畫,把排著的「藏起來」「拿掉」一起做完
          const row = rows(box).filter((one) => one.getBoundingClientRect().bottom < top - 5).at(-1)
          if (!row) return { row: false }
          window.addEventListener('error', on); await frames(1)
          // 排在虛擬化器後面收同一格的尺寸通知:收到時已經不在 = 真的是在那一輪通知裡被一起做掉的。只認這一格(列沒有長高時,要到藏起來才收得到)
          let inNotice = null, armed = false; const after = new ResizeObserver(() => { if (armed) inNotice ??= !box.getClientRects().length }); after.observe(row); await frames(2)
          const more = document.createElement('div'); more.style.height = '120px'; (row.querySelector('[role="gridcell"], [role="cell"]') ?? row).append(more); armed = true; requestAnimationFrame(() => { armed = false })
          if (gone) window.__show('again'); else window.__later()
          const queued = box.getClientRects().length > 0; await frames(4)
          const away = gone ? !box.isConnected : !box.getClientRects().length
          if (!gone) { window.__on(true); await frames(6) }
          after.disconnect(); window.removeEventListener('error', on)
          const at = rows(box).map((one) => one.getBoundingClientRect())
          return { row: true, queued, inNotice, away, broke, back: gone || (box.isConnected && at.length > 1), gap: gone ? 0 : Math.round(Math.max(0, ...at.slice(1).map((r, i) => Math.abs(r.top - at[i].bottom))) * 10) / 10 }
        }, name === '拿掉')
        if (!got.row || !got.queued || !got.inNotice || !got.away) throw new InstrumentError(`${name}:沒有做出「列變高的同一格畫面被藏起來或拿掉」(${JSON.stringify(got)})`)
        seen.push([`${name}:錯誤 ${got.broke.length} 個${got.broke[0] ? `(${got.broke[0].slice(0, 80)})` : ''}、表格${got.back ? '還在' : '不見了'}、最多差 ${got.gap}px`, !got.broke.length && got.back && got.gap <= 1.5])
        if (!seen.at(-1)[1]) break // 整棵畫面可能已經拿掉了,後面的步驟做不出來
      }
      return [seen.every(([, ok]) => ok), seen.map(([text]) => text).join(';')]
    } },
  { id: 'H-again-hold-gone', group: 'again-grown', show: 'place-200', what: 'Safari 上剛轉過滾輪、上面多了五列(虛擬化器先記著、等滾輪停 150 毫秒才補位置),補的那一刻整塊排著被藏起來或整張拿掉 → 頁面沒有錯誤(BL-1599)',
    run: async ({ page, d }) => {
      const seen = []
      for (const name of ['拿掉', 'Activity']) {
        await placeAt(page, d, 'place-200')
        const got = await page.evaluate(async (gone) => {
          const broke = [], on = (e) => { if (!/ResizeObserver loop/.test(e.message)) broke.push(e.message); e.preventDefault() }, real = window.setTimeout
          const box = document.querySelector('[data-datatable-hscroll]'); let queued = null, at = null
          window.addEventListener('error', on)
          // 滾輪那 150 毫秒的計時器到的那一刻先排好,再讓它補:固定順序,不靠兩個計時器誰先到
          window.setTimeout = (fn, ms, ...rest) => ms === 150 && window.event?.type === 'wheel' ? real(() => { if (gone) window.__show('again'); else window.__later(); queued ??= box.getClientRects().length > 0; try { fn(...rest) } finally { at ??= box.getClientRects().length > 0 } }, ms) : real(fn, ms, ...rest)
          box.dispatchEvent(new WheelEvent('wheel', { deltaY: 1, bubbles: true })); window.setTimeout = real
          window.__rows('加五列')
          await new Promise((done) => real(done, 400)) // 固定等待:比 150 毫秒的計時器晚
          window.removeEventListener('error', on); return { queued, goneAtOnce: at === false, broke }
        }, name === '拿掉')
        if (!got.queued || !got.goneAtOnce) throw new InstrumentError(`${name}:沒有做出「補位置的那一刻被藏起來或拿掉」(${JSON.stringify(got)})`)
        seen.push([`${name}:錯誤 ${got.broke.length} 個${got.broke[0] ? `(${got.broke[0].slice(0, 80)})` : ''}`, !got.broke.length])
      }
      return [seen.every(([, ok]) => ok), seen.map(([text]) => text).join(';')]
    } },
  { id: 'H-again-words', group: 'again', show: 'place-28-wrap', what: '整塊藏著時(`Activity`、分頁籤切走)列沒有多、沒有少,只是上面幾列的字變長(會換行的表,虛擬、不虛擬)→ 再打開,第一格畫面起看得到的列就停在原處',
    run: async ({ page, d }) => {
      const out = []
      for (const id of ['place-28-wrap', 'place-28-wrap-tab', 'place-200-wrap', 'place-200-wrap-tab']) for (const list of [['上面的字變長'], ['上面的字變長', '上面的字變長'], ['加五列', '上面的字變長']]) {
        const was = await placeAt(page, d, id); await placeOn(page, d, false); for (const how of list) { await page.evaluate((x) => window.__rows(x), how); await d.settle() }
        const first = shiftOf(was, await openAndLook(page)); await d.settle(); out.push([`${id} ${list.join('、')}`, first || shiftOf(was, await page.evaluate(PLACE_LOOK))])
      }
      return [out.every(([, moved]) => moved === 0), out.map(([name, moved]) => `${name} ${moved}`).join('、')]
    } },
  { id: 'H-again-tab', group: 'again', show: 'place-30-tab', what: '分頁籤切走跟換資料是同一次更新,或切走、換資料、切回都在同一格裡 → 打開後看得到的列停在原處;之後捲到別處再藏一次、再打開 → 停在捲到的地方',
    run: async ({ page, d }) => {
      const out = []
      for (const id of ['place-30-tab', 'place-31-tab', 'place-200-tab', 'place-30-wrap-tab']) for (const how of ['刪五列', '加五列']) for (const when of ['同一次更新', '同一格裡']) {
        const was = await placeAt(page, d, id)
        if (when === '同一次更新') { await page.evaluate((x) => window.__both(false, x), how); await d.settle(); await placeOn(page, d, true) } else { await page.evaluate((x) => { window.__on(false); window.__rows(x); window.__on(true) }, how); await d.settle() }
        const moved = shiftOf(was, await page.evaluate(PLACE_LOOK))
        await placeScroll(page, d, 0.8); const { top } = await page.evaluate(PLACE_LOOK); await placeOn(page, d, false); await placeOn(page, d, true); const back = Math.round((await page.evaluate(PLACE_LOOK)).top - top)
        out.push([`${id} ${when}${how}`, moved, back])
      }
      return [out.every(([, moved, back]) => moved === 0 && !back), out.map(([name, moved, back]) => `${name} ${moved}/${back}`).join('、')]
    } },
  { id: 'H-again-late', group: 'again', show: 'late-200', what: '轉場(startTransition)換資料、還沒提交時(後面的內容還在等,或畫得慢又一直被別的更新打斷),畫面上的列長高、使用者捲動 → 看得到的列只移了使用者捲的那麼多(換資料、拿掉限高都一樣);一直在捲也換得上去',
    run: async ({ page, d }) => {
      const out = [], start = (how, opts) => page.evaluate(([how, opts]) => window.__late.start(how, opts), [how, opts])
      // 列高不一、上面加列、每一遍都畫得慢,連著打斷四次
      for (const [how, left] of [['加五列', 205], ['刪五列', 195], ['剩二十', 20]]) {
        const was = await placeAt(page, d, 'late-200')
        if (!(await page.evaluate(([how, left, cap]) => window.__late.interrupt(how, 4, left, cap), [how, left, WAIT_CAP_MS]))) throw new InstrumentError('重畫沒有被打斷')
        await page.waitForFunction((n) => window.__late.shown.length === n, left); await d.settle(); out.push([`被打斷 ${how}`, shiftOf(was, await page.evaluate(PLACE_LOOK))])
      }
      // 後面的內容還在等:上面那一列長高(圖片載好)、捲一段
      for (const [n, how, what] of [[200, '加五列', '長高'], [200, '刪五列', '長高'], [28, '加五列', '捲'], [34, '刪五列', '捲'], [200, '拿掉限高', '捲']]) {
        const was = await placeAt(page, d, `late-${n}`); await start(how, { wait: true }); await page.waitForFunction(() => window.__late.drawn > 0)
        const by = await page.evaluate((what) => {
          const box = document.querySelector('[data-datatable-hscroll]'); if (what === '捲') { box.scrollTop += 60; return 60 }
          const from = box.querySelector('[role=columnheader]').getBoundingClientRect().bottom, row = [...box.querySelectorAll('[data-row-index]')].filter((el) => el.getBoundingClientRect().bottom <= from).at(-1), pic = document.createElement('div'); pic.style.height = '30px'; row.querySelector('[role=cell], [role=gridcell]').append(pic); return 0
        }, what); await d.settle(); const mid = shiftOf(was, await page.evaluate(PLACE_LOOK), by)
        await page.evaluate(() => window.__late.go()); await page.waitForFunction((n) => window.__late.shown.length !== n, n); await d.settle(); out.push([`等的時候${what} ${n}${how}`, mid || (how === '拿掉限高' ? 0 : shiftOf(was, await page.evaluate(PLACE_LOOK), by))]) // 拿掉限高換上之後,表格自己不捲了,只看換上之前
      }
      // 每格捲 1,捲到換上為止
      for (const [n, how] of [[200, '加五列'], [34, '刪五列'], [28, '加五列']]) {
        const was = await placeAt(page, d, `late-${n}`)
        const { by, frames } = await page.evaluate(async (how) => {
          const box = document.querySelector('[data-datatable-hscroll]'), late = window.__late; let by = 0, frames = 0
          const roll = async () => { const { scrollTop } = box; box.scrollTop += 1; by += box.scrollTop - scrollTop; await new Promise((q) => requestAnimationFrame(q)) }
          for (let i = 0; i < 4; i++) await roll(); const old = late.shown; late.start(how, { ms: 10 }); while (late.shown === old && frames < 150) { await roll(); frames++ } return { by, frames }
        }, how); await d.settle(); const off = shiftOf(was, await page.evaluate(PLACE_LOOK), by); out.push([`一直在捲 ${n}${how}(捲了 ${by})`, frames === 150 ? '一直換不上去' : Math.abs(off) <= 2 ? 0 : off])
      }
      return [out.every(([, moved]) => moved === 0), out.map(([name, moved]) => `${name} ${moved}`).join('、')]
    } },
  { id: 'H-again-pins', group: 'again', show: 'pins-0', what: '轉場(startTransition)多凍結一欄、還沒換上時按 Shift+Tab 往左走 → 走到的那一格跟凍結區的距離,跟沒在換的時候一樣',
    run: async ({ page, d }) => {
      const walk = async (mid) => {
        await page.evaluate(() => window.__show('blank')); await d.settle(); await page.evaluate(() => window.__show('pins-0')); await d.settle(); await page.locator('[data-b="j"]').focus(); await d.settle()
        if (mid) { await page.evaluate(() => window.__late.pin()); await page.waitForFunction(() => window.__late.drawn > 0) }
        for (let i = 0; i < 5; i++) await page.keyboard.press('Shift+Tab'); await d.settle()
        return page.evaluate(() => { const at = document.activeElement.closest('[data-column-id]'), edge = document.querySelector('[data-datatable-panel="left"]').getBoundingClientRect().right; return `${at?.dataset.columnId} 離凍結區 ${at && Math.round(at.getBoundingClientRect().left - edge)}` })
      }
      const [usual, mid] = [await walk(false), await walk(true)]; if (!usual.startsWith('e ')) throw new InstrumentError(`沒有走到 e:${usual}`)
      return [mid === usual, `平常 ${usual}、換到一半 ${mid}`]
    } },
  { id: 'H-again-wheel', group: 'again-wheel', show: 'late-200', what: 'Safari 上滾輪正在滾時轉場換資料(虛擬化器先記著要補的捲動位置,停了才補)→ 看得到的列只移了滾輪滾的那麼多,跨不跨虛擬捲動門檻都一樣',
    run: async ({ page, d }) => {
      const out = [], roll = async (k) => { for (let i = 0; i < k; i++) { await page.mouse.wheel(0, 4); await page.waitForTimeout(16) } } // 固定等待:滾輪的輸入節奏(一格一下,中間不能停到 150ms)
      for (const [n, how] of [[200, '加五列'], [200, '刪五列'], [28, '加五列'], [34, '刪五列']]) {
        const was = await placeAt(page, d, `late-${n}`), at = await page.evaluate(() => { const r = document.querySelector('[data-datatable-hscroll]').getBoundingClientRect(); return [r.left + 100, r.top + 200] })
        await page.mouse.move(...at); await roll(3); await page.evaluate((how) => window.__late.start(how, { wait: true }), how); await page.waitForFunction(() => window.__late.drawn > 0); await roll(5)
        // 送出去的滾輪要走到了才讀:早一格讀會剛好少一下(4px)
        await page.waitForFunction((to) => document.querySelector('[data-datatable-hscroll]').scrollTop >= to, was.top + 32, { timeout: EXPECTED_CHANGE_CAP_MS }).catch(() => { throw new InstrumentError(`${n} ${how}:滾輪沒有走到該到的位置`) })
        const mid = shiftOf(was, await page.evaluate(PLACE_LOOK), 32); await page.evaluate(() => window.__late.go()); await roll(8); await d.settle()
        if (await page.evaluate((n) => window.__late.shown.length === n, n)) throw new InstrumentError(`${n} ${how}:資料沒有換上`)
        out.push([`${n}${how}`, mid || shiftOf(was, await page.evaluate(PLACE_LOOK), 64)])
      }
      await page.mouse.move(0, 0); return [out.every(([, moved]) => moved === 0), out.map(([name, moved]) => `${name} ${moved}`).join('、')]
    } },
  { id: 'H-again-jump', group: 'again-jump', show: 'late-200', what: '換資料(新增、刪除)的同一刻產品自己捲:捲回最上面、捲到最底、把某一列捲進來(scrollIntoView)→ 停在產品捲到的地方,不捲回原處;轉場也一樣,而且還沒換上時,捲到的地方照樣掛滿列;剛停下、表格正要補列的那一刻捲走也一樣,往上捲一小段時看得到的列就走那麼多',
    run: async ({ page, d }) => {
      const out = []
      for (const wait of [false, true]) for (const how of ['加五列', '刪五列']) for (const to of ['最上面', '最底', '某一列']) {
        await placeAt(page, d, 'late-200')
        const row = await page.evaluate(({ wait, how, to }) => {
          const box = document.querySelector('[data-datatable-hscroll]'), last = [...box.querySelectorAll('[data-row-index]')].filter((el) => /PO-\d+/.test(el.textContent)).at(-1)
          if (to === '某一列') last.scrollIntoView({ block: 'center' }); else box.scrollTop = to === '最底' ? box.scrollHeight : 0
          const at = [last.textContent.match(/PO-\d+/)[0], last.getBoundingClientRect().top]; if (wait) window.__late.start(how, { wait }); else window.__late.now(how); return at
        }, { wait, how, to })
        // 最底容許差一兩列:底下的列掛上才量得到多高,底會跟著長
        const off = async () => { const { rows, end, top, on } = await page.evaluate((look) => { const box = document.querySelector('[data-datatable-hscroll]'), b = box.getBoundingClientRect(); return { ...new Function('return ' + look)(), end: box.scrollHeight - box.clientHeight, on: [...box.querySelectorAll('[data-row-index]')].filter((el) => { const r = el.getBoundingClientRect(); return r.bottom > b.top && r.top < b.bottom }).length } }, PLACE_LOOK); return on < 4 ? '沒有列' : to === '某一列' ? shiftOf({ rows: [row] }, { rows }) : to === '最上面' ? Math.round(top) : end - top < 100 ? 0 : Math.round(end - top) }
        await d.settle(); let mid = 0
        if (wait) { await page.waitForFunction(() => window.__late.drawn > 0); mid = await off(); await page.evaluate(() => window.__late.go()); await page.waitForFunction(() => window.__late.shown.length !== 200); await d.settle() }
        out.push([`${wait ? '轉場' : ''}${how}捲到${to}`, mid || await off()])
      }
      // 剛停下、表格要補列的那一刻捲走
      for (const to of [0, 500]) {
        await placeAt(page, d, 'late-200')
        await jumpAtStop(page, to); await d.settle()
        out.push([`剛停下捲到 ${to}`, await page.evaluate((to) => Math.round(document.querySelector('[data-datatable-hscroll]').scrollTop) - to, to)])
      }
      // 往上捲一小段:剛捲進來的那一列第一次量到真高時,跟平常一樣會把下面推開一行 → 試三個起點,取走得最準的那一個(補列高漏掉一筆的話,三個都多走)
      const extra = []
      for (const part of [0.15, 0.3, 0.7]) { await placeAt(page, d, 'late-200'); const was = await jumpAtStop(page, -120, part); await d.settle(); await spareRows(page); extra.push(shiftOf(was, await page.evaluate(PLACE_LOOK), -120)) }
      out.push([`剛停下往上捲 120 多走 ${extra.join(' / ')},最準`, extra.includes(0) ? 0 : extra[0]])
      return [out.every(([, moved]) => moved === 0), out.map(([name, moved]) => `${name} ${moved}`).join('、')]
    } },
  { id: 'H-again-jump-rows', group: 'again-jump', show: 'late-200', what: '捲過去的同一張畫面裡,產品在動畫影格又換資料(上面加五列、刪五列)又捲 → 剛捲進來的列量到真高,高記在它自己身上:每一列都接著上一列,不疊也不空',
    run: async ({ page, d }) => {
      const out = []
      for (const [how, by, part] of [['加五列', 60, 0.25], ['加五列', 60, 0.4], ['加五列', 200, 0.55], ['加五列', -200, 0.4], ['刪五列', 120, 0.55], ['刪五列', 400, 0.1], ['刪五列', 400, 0.25], ['刪五列', -200, 0.7]]) {
        await placeAt(page, d, 'late-200')
        await page.evaluate(({ how, by, part }) => new Promise((done) => { const box = document.querySelector('[data-datatable-hscroll]'); box.scrollTop = Math.round((box.scrollHeight - box.clientHeight) * part); requestAnimationFrame(() => { window.__late.soon(how); box.scrollTop += by; done() }) }), { how, by, part })
        await page.waitForFunction(() => window.__late.shown.length !== 200); await d.settle(); await spareRows(page)
        const [rows, gap] = await page.evaluate(() => { const at = [...document.querySelectorAll('[data-datatable-hscroll] [data-row-index]')].map((el) => [+el.dataset.rowIndex, el.getBoundingClientRect()]).sort((a, b) => a[0] - b[0]); return [at.length, Math.round(Math.max(...at.slice(1).map(([, r], i) => Math.abs(r.top - at[i][1].bottom))))] })
        if (rows < 10) throw new InstrumentError(`${how}${by}:只掛 ${rows} 列`)
        out.push([`${how}又捲 ${by}(${Math.round(part * 100)}%)`, gap])
      }
      return [out.every(([, gap]) => gap <= 1), out.map(([name, gap]) => `${name} 差 ${gap}`).join('、')]
    } },
  { id: 'H-again-nested', group: 'again', show: 'nested', what: '格子裡再放一張表,焦點停在裡面那張的按鈕,把外層捲很遠再捲回來 → 裝著它的那一列留著,焦點一直在同一顆(BL-1529)',
    run: async ({ page, d }) => {
      await placeScroll(page, d, 0.3); await placeScroll(page, d, 0.3); const held = await page.evaluate(() => { const box = document.querySelector('[data-datatable-hscroll]').getBoundingClientRect(), at = [...document.querySelectorAll('[data-sku$="-2"]')].find((el) => { const r = el.getBoundingClientRect(); return r.top > box.top + 60 && r.bottom < box.bottom }); at?.focus(); return at?.dataset.sku })
      if (!held) throw new InstrumentError('看不到裡面那張表的按鈕')
      const out = []
      for (const part of [0.6, 0.95, 0]) { await placeScroll(page, d, part); out.push(await page.evaluate(() => document.activeElement.dataset.sku ?? '整頁')) }
      return [out.every((at) => at === held), `按著 ${held},捲到 60%、95%、最上面:${out.join('、')}`]
    } },
  { id: 'H-again-jump-full', group: 'again-jump', show: 'late-200-flat', what: '表格重畫的同一刻產品自己捲(同一次點擊裡改狀態、新增、刪除又捲;剛停下那一刻捲)→ 停下後上下的緩衝列照樣補滿,跟只捲動一樣',
    run: async ({ page, d }) => {
      const out = []
      for (const how of ['只捲', '改狀態', '加五列', '刪五列', '剛停下']) for (const part of [0.2, 0.8]) {
        await placeAt(page, d, 'late-200-flat')
        if (!(await spareRows(page))[0]) throw new InstrumentError('捲到一半停住時緩衝就沒補滿')
        if (how === '剛停下') await jumpAtStop(page, part * 4000)
        else await page.evaluate(({ how, part }) => { const box = document.querySelector('[data-datatable-hscroll]'); if (how === '改狀態') window.__late.beat(); box.scrollTop = Math.round((box.scrollHeight - box.clientHeight) * part); if (how.endsWith('列')) window.__late.now(how) }, { how, part })
        await d.settle(); out.push([`${how}捲到 ${part * 100}%`, await spareRows(page)])
      }
      return [out.every(([, [full]]) => full), out.map(([name, [, above, below]]) => `${name} 上 ${above} 下 ${below}`).join('、')]
    } },
  { id: 'H-again-smooth', group: 'again-jump', show: 'place-200', motion: 'no-preference', what: '換資料(新增、刪除)的同一刻產品平滑捲(`behavior: smooth`),先捲再換、換完才捲 → 換的那一刻看得到的列不動,之後照樣捲到產品要的位置,不停在原處',
    run: async ({ page, d }) => {
      const out = []
      for (const how of ['加五列', '刪五列']) for (const when of ['先捲再換', '換完才捲']) for (const to of [0, 1000]) {
        const was = await placeAt(page, d, 'place-200')
        const now = await page.evaluate(({ how, when, to, look }) => {
          const go = () => document.querySelector('[data-datatable-hscroll]').scrollTo({ top: to, behavior: 'smooth' })
          if (when === '先捲再換') go()
          window.__rows(how); const at = new Function('return ' + look)()
          if (when === '換完才捲') go()
          return at
        }, { how, when, to, look: PLACE_LOOK })
        const top = await smoothEnd(page)
        out.push([`${how}、${when}捲到 ${to}`, shiftOf(was, now) || top - to])
      }
      return [out.every(([, moved]) => moved === 0), out.map(([name, moved]) => `${name} ${moved}`).join('、')]
    } },
  { id: 'H-again-smooth-up', group: 'again-jump', show: 'place-200-wrap', motion: 'no-preference', what: '列高不一的長表,產品平滑捲往上(從中間到頂、從最底到頂、從中間到中途某個位置)→ 捲得到,不停在半路(BL-1461)',
    run: async ({ page, d }) => {
      const out = []
      for (const [name, bottom, part] of [['中間到頂', false, 0], ['最底到頂', true, 0], ['中間到中途', false, 0.25]]) {
        if (!bottom) await placeAt(page, d, 'place-200-wrap')
        else { await page.evaluate(() => window.__show('place-200-wrap-tall')); await d.settle(); await placeScroll(page, d, 0.5); await placeScroll(page, d, 0.5) }
        // 到最底要連跳幾次(列量到真高,底又往下)。剛出發時補的要比離最底的距離多,才會被最底夾住:每往上走一列(約 48)遇到一列四行的(多約 97),補的一定比走的多。
        // 2027-01-01 前每一列長短不一、靠表高 420 剛好讓高的那一列落在邊緣:表高差 20、緩衝多一列,兩個突變就不紅
        for (let i = 0; bottom && i < 5; i++) { await page.evaluate(() => { document.querySelector('[data-datatable-hscroll]').scrollTop = 1e6 }); await smoothEnd(page); await d.settle() }
        const [at, to] = await page.evaluate((part) => { const box = document.querySelector('[data-datatable-hscroll]'), at = box.scrollTop, top = Math.round(box.scrollHeight * part); box.scrollTo({ top, behavior: 'smooth' }); return [Math.round(at), top] }, part)
        out.push([`${name}:${at} 捲到 ${to}`, Math.round(await smoothEnd(page)) - to])
      }
      // 到中途那一種可能多停一小段(路上補的還沒全部收回),只要不停在半路:離目標不到出發距離的一成
      return [out[0][1] === 0 && out[1][1] === 0 && Math.abs(out[2][1]) < 400, out.map(([name, off]) => `${name} 差 ${off}`).join('、')]
    } },
  { id: 'H-again-up-steady', group: 'again-jump', show: 'place-200-wrap', motion: 'no-preference', what: '不是平滑捲、卻也慢慢往上的幾種:程式用計時器寫(拖列到上緣的自動捲動)、按著滑鼠選字拖到上緣、按滾輪鍵自動捲、觸控板 → 看得到的列走得跟列都量過高之後再走一次一樣遠,不會多跳(BL-1461)',
    run: async ({ page, d }) => {
      const out = []
      for (const how of ['計時器', '選字', '滾輪鍵', '觸控板']) {
        await placeAt(page, d, 'place-200-wrap')
        const at = await page.evaluate(() => { const r = document.querySelector('[data-datatable-hscroll]').getBoundingClientRect(); return { x: r.left + 260, top: r.top, y: r.top + r.height / 2 } })
        /** 往上走一趟,回看得到的列一共往下走多少 */
        const go = async () => {
          await page.mouse.move(at.x, at.y)
          if (how === '選字') { await page.mouse.down(); await page.mouse.move(at.x, at.top + 60, { steps: 4 }); await page.mouse.move(at.x, at.top - 30, { steps: 3 }) }
          if (how === '滾輪鍵') { await page.mouse.click(at.x, at.y, { button: 'middle' }); await d.settle(); await page.mouse.move(at.x, at.y - 70, { steps: 3 }) }
          const steps = page.evaluate(UP_STEPS, { 選字: 16, 滾輪鍵: 80 }[how])
          if (how === '計時器') await page.evaluate(() => new Promise((done) => { const box = document.querySelector('[data-datatable-hscroll]'); let n = 0; const timer = setInterval(() => { box.scrollBy(0, -4); if (++n === 150) { clearInterval(timer); done() } }, 5) }))
          if (how === '觸控板') await (await page.context().newCDPSession(page)).send('Input.synthesizeScrollGesture', { x: at.x, y: at.y, yDistance: 600, speed: 700, gestureSourceType: 'mouse', preventFling: true })
          const [moved, rest, ms] = await steps
          if (how === '選字') await page.mouse.up()
          if (how === '滾輪鍵') await page.mouse.click(at.x, at.y - 70)
          await smoothEnd(page)
          if (moved < 200) throw new InstrumentError(`H-again-up-steady:${how} 沒捲起來(只走 ${moved})`)
          return [how === '滾輪鍵' ? Math.round(rest / ms * 1000) : moved, moved]
        }
        const [first, moved] = await go()
        await page.evaluate((by) => { document.querySelector('[data-datatable-hscroll]').scrollTop += by }, moved); await d.settle(); await smoothEnd(page)
        out.push([how, first, (await go())[0]])
      }
      return [out.every(([, first, again]) => Math.abs(first - again) <= again * 0.08), out.map(([how, first, again]) => `${how}${how === '滾輪鍵' ? '每秒' : ''} ${first}、再走一次 ${again}`).join(';')]
    } },
]
const AGAIN_MUTANTS = [
  { id: 'again-grown-table-gone', group: 'again-grown', what: '當場推開不看表格還在不在:列變高的同一格畫面被藏起來或拿掉時丟錯誤,再打開整頁空白(修前;BL-1599)', file: DATA_TABLE, red: ['H-again-grown'],
    apply: (src) => replaceOnce(src, /if \(!table \|\| !shellRef\.current\.resized \|\| !useVirtual\) return/, 'if (!shellRef.current.resized || !useVirtual) return') },
  { id: 'hold-table-gone', group: 'again-grown', what: '補捲動位置時不看捲動盒還在不在:Safari 上剛轉過滾輪、補的那一刻被藏起來或拿掉,丟錯誤(修前;BL-1599)', file: DATA_TABLE, red: ['H-again-hold-gone'],
    apply: (src) => replaceOnce(src, /const box = instance\.scrollElement\n +if \(!box\) return .*\n/, 'const box = instance.scrollElement!\n') },
  { id: 'activity-not-away', group: 'again', what: '只認「高是 0」是藏著:`Activity` 藏起來時表格的 ref 被拔掉、讀不到高,當成看得到,藏著時換一次資料就移(修前)', file: DATA_TABLE, red: ['H-again-place', 'H-again-words'],
    apply: (src) => replaceOnce(replaceOnce(replaceOnce(replaceOnce(src, /box!\.scrollTop \+ shown!/, '(box?.scrollTop ?? 0) + shown!'), /!centerBodyRef\.current\?\.clientHeight \/\//, 'centerBodyRef.current?.clientHeight === 0 //'), /hidden \? topNow : box!\.scrollTop/, 'hidden ? topNow : box?.scrollTop ?? 0'), /changed && rowsDrawn\(box!\)/, 'changed && box && rowsDrawn(box)') },
  { id: 'activity-twice-from-there', group: 'again', what: '`Activity` 藏著時換第二次,從第一次換完的接著算,不從藏之前那一份開始', file: DATA_TABLE, red: ['H-again-place', 'H-again-words'],
    apply: (src) => replaceOnce(src, /if \(hidden && awayRef\.current\.shown\) switchTo\(awayRef\.current\.shown\)/, '') },
  { id: 'opened-a-frame-late', group: 'again', what: '再打開的那一次提交不當場放位置,等下一格:在畫面更新的回呼裡打開時,第一格停在錯的地方', file: DATA_TABLE, red: ['H-again-place', 'H-again-words'],
    apply: (src) => replaceOnce(src, /\n    store\.show\?\.\(\)\n  \}\)/, '\n  })') },
  { id: 'activity-placed-again', group: 'again', what: '上一次留下的那一列沒有用掉:捲到別處再藏一次、再打開,又被捲回去', file: DATA_TABLE, red: ['H-again-place'],
    apply: (src) => replaceOnce(src, /store\.shown = pass\.row = null/, 'store.shown = null') },
  { id: 'words-not-kept', group: 'again', what: '列沒變、只有上面的字變長就不留:看得見時瀏覽器會留,藏著時沒有人留(修前)', file: 'components/DataTable/lib/keep-place.ts', red: ['H-again-words'],
    apply: (src) => replaceOnce(src, /keep: same \|\| /, 'keep: !same && ') },
  { id: 'hidden-in-same-commit', group: 'again', what: '只看重畫時藏不藏:切走跟換資料是同一次更新時,當成還看得到(修前)', file: DATA_TABLE, red: ['H-again-tab'],
    apply: (src) => replaceOnce(src, /if \(hidden \|\| gone\) \{/, 'if (hidden) {') },
  { id: 'tab-blink-missed', group: 'again', what: '切走又切回在同一格裡:等「再出現」的通知,它不會來', file: DATA_TABLE, red: ['H-again-tab'],
    apply: (src) => replaceOnce(src, /requestAnimationFrame\(\(\) => store\.show\?\.\(\)\)/, '') },
  { id: 'late-draft-left-in', group: 'again', what: '畫完不換回畫面上那一份:還沒提交時列高變了,照還沒上畫面的列去補,捲動盒被推走(修前)', file: DATA_TABLE, red: ['H-again-late'], apply: LEAVE_DRAFT },
  { id: 'late-scroll-lost', group: 'again', what: '畫完到提交之間又捲的那一段沒有算進去', file: DATA_TABLE, red: ['H-again-late'],
    apply: (src) => replaceOnce(src, /const moved = now === then \? 0 : now - topNow/, 'const moved = 0') },
  { id: 'late-scroll-lost-before-virtual', group: 'again', what: '整張都畫、換完才變成虛擬捲動:畫完到提交之間又捲的那一段沒有算進去(虛擬化器那時沒在記)', file: DATA_TABLE, red: ['H-again-late'],
    apply: (src) => replaceOnce(src, /\[awayRef\.current\.top, lastTop\]/, '[0, 0]') },
  { id: 'late-range-left', group: 'again', what: '換回畫面上那一份時沒有把「該掛哪些列」一起換回:每捲一下都多重畫一次,轉場一直被打斷、換不上去', file: DATA_TABLE, red: ['H-again-late'],
    apply: (src) => replaceOnce(src, /to\)\.getVirtualItems\(\)/, 'to).getTotalSize()') },
  { id: 'late-closed-early', group: 'again', what: '轉場拿掉限高(換回整張都畫):重畫時就關掉虛擬化器,還沒換上時捲一下,量好的列高已經清了、列不見(修前)', file: DATA_TABLE, red: ['H-again-late'],
    apply: (src) => replaceOnce(src, /enabled: useVirtual \|\| wasVirtualRef\.current/, 'enabled: useVirtual') },
  { id: 'pin-width-early', group: 'again', what: '凍結區的寬在重畫當下就記,多凍結一欄、還沒換上時按 Shift+Tab 就照還沒換上的寬捲(修前)', file: DATA_TABLE, red: ['H-again-pins'],
    apply: (src) => replaceOnce(src, /const leftWidthRef = React\.useRef\(leftWidth\)\n/, '$&  leftWidthRef.current = leftWidth\n') },
  { id: 'jump-lost', group: 'again-jump', what: '換資料時照虛擬化器記的捲動位置算:產品在同一刻自己捲的那一下還沒通知到,提交時捲回原處(修前)', file: DATA_TABLE, red: ['H-again-jump'],
    apply: (src) => replaceOnce(src, /box!\.scrollTop \+ shown!\._holdOffset/, 'shown!.scrollOffset!') },
  { id: 'jump-at-stop-lost', group: 'again-jump', what: '剛停下補列時照虛擬化器記的舊位置補列高:產品在那一刻自己捲的還沒通知到,被捲回原處(修前)', file: DATA_TABLE, red: ['H-again-jump'],
    apply: ADJUST_BLIND },
  { id: 'jump-at-stop-short', group: 'again-jump', what: '剛停下那一刻產品自己捲:補發了通知,卻把正在補的那一筆列高丟掉(試過的做法)→ 往上捲一小段時,還在上方的列長高的部分沒人補,看得到的列多走一截', file: DATA_TABLE, red: ['H-again-jump'],
    apply: (src) => replaceOnce(ADJUST_BLIND(src), /\n {6}const keep = withContent && options\.adjustments === undefined\n/, "\n      if (options.adjustments !== undefined && !changed && !crossing && !awayRef.current.show && Math.abs(from - instance['_lastSeenOffset']!) > 1 && Math.abs(from - offset) > 1) { box.dispatchEvent(new Event('scroll')); return }$&") },
  { id: 'jump-rows-mixed', group: 'again-jump', what: '補發捲動那一下把資料也換了,量到的高還照補發前的第幾列記:記到別列身上,列疊在一起(試過的做法)', file: DATA_TABLE, red: ['H-again-jump-rows'],
    apply: (src) => replaceOnce(src, /if \(instance\.options\.getItemKey\(index\) !== key\) \{/, 'if (key === undefined) {') },
  { id: 'nested-row-mistaken', group: 'again', what: '找焦點在哪一列時拿到裡面那張表的列號(修前):留錯列,裝著焦點的那一列被拆掉', file: DATA_TABLE, red: ['H-again-nested'],
    apply: (src) => replaceOnce(src, /ownClosest\(tableRef\.current, (restingFocusOf\(document\.activeElement, tableRef\.current\)\?\.element), '\[data-row-index\]'\)/, "$1.closest<HTMLElement>('[data-row-index]')") },
  { id: 'jump-rows-short', group: 'again-jump', what: '每次重畫都先把產品捲到的位置告訴虛擬化器(試過的做法):捲動事件到時它看位置沒變就不理,停下也不叫重畫,緩衝一直停在捲動中的那幾列;慢慢往上捲時,列高也照還沒通知到的位置補,看得到的列會跳', file: DATA_TABLE, red: ['H-again-jump-full', 'H-again-up-steady'],
    apply: (src) => replaceOnce(src, /live = changed && !\(hidden/, 'live = !(hidden') },
  { id: 'jump-told-early', group: 'again-jump', what: '還沒換上就把產品捲到的位置寫進畫面上那一份:捲動的通知到時看起來沒變,那裡的列不掛,整張表是空的', file: DATA_TABLE, red: ['H-again-jump'],
    apply: (src) => replaceOnce(src, /if \(live\) virtualizerRef\.current!\.scrollOffset = topNow/, 'if (live) virtualizerRef.current!.scrollOffset = shown!.scrollOffset = topNow') },
  { id: 'smooth-cut', group: 'again-jump', what: '留在原處一律寫 `scrollTop`:瀏覽器把產品剛叫的平滑捲取消,停在原處(修前)', file: DATA_TABLE, red: ['H-again-smooth', 'H-again-smooth-up'],
    apply: (src) => replaceOnce(src, /!scrollWithContent\(box, /, 'true || !scrollWithContent(box, ') },
  { id: 'smooth-up-cut', group: 'again-jump', what: '往上補列高一律寫 `scrollTop`:瀏覽器把產品的平滑捲取消,停在半路(修前)', file: DATA_TABLE, red: ['H-again-smooth-up'],
    apply: (src) => replaceOnce(src, /const up = !called && /, 'const up = false && ') },
  { id: 'smooth-up-no-clamp', group: 'again-jump', what: '在最底附近補列高時,不先挪到當下的最底:挪不到就改寫 `scrollTop`,停在最底附近', file: DATA_TABLE, red: ['H-again-smooth-up'],
    apply: (src) => replaceOnce(src, /Math\.min\(offset \+ \(options\.adjustments \?\? 0\), box\.scrollHeight - box\.clientHeight\)/, 'offset + (options.adjustments ?? 0)') },
  { id: 'smooth-up-regrow-writes', group: 'again-jump', what: '頁面長高後虛擬化器再補的那一次(不帶 adjustments)照舊寫 `scrollTop`:停在最底附近', file: DATA_TABLE, red: ['H-again-smooth-up'],
    apply: (src) => replaceOnce(src, /const up = !called && /, 'const up = options.adjustments !== undefined && ') },
  { id: 'smooth-up-skipped', group: 'again-jump', what: '往上、不是滾輪就乾脆不補列高(試過的做法):平滑捲到得了,但拖列、選字、滾輪鍵慢慢往上時看得到的列一直跳', file: DATA_TABLE, red: ['H-again-jump', 'H-again-up-steady'],
    apply: (src) => replaceOnce(src, /if \(!\(keep \|\| up\) \|\| !scrollWithContent\(/, 'if (!(keep || up) || (options.adjustments === undefined && !scrollWithContent(').replace(/box\.clientHeight\)\)\) elementScroll\(/, 'box.clientHeight)))) elementScroll(') },
  { id: 'late-hold-left-in', group: 'again-wheel', what: '換回畫面上那一份時,漏了滾輪正在滾時「先記著、還沒補」的那一段', file: DATA_TABLE, red: ['H-again-wheel'],
    apply: (src) => replaceOnce(src, /, _holdOffset: v\['_holdOffset'\] \}/, ' }') },
  { id: 'hidden-counts-as-closed', group: 'again', what: '看「元素還在不在頁面上」分藏起來與關掉:產品的容器先移走,藏起來就被當成關掉', file: DATA_TABLE, red: ['H-again-handle'],
    apply: (src) => replaceOnce(src, /React\.useInsertionEffect\(\(\) => \(\) => queueMicrotask\(\(\) => \{[\s\S]*?\n {2}\}\), \[virtualizer\]\)/, 'React.useEffect(() => () => { if (!overlayHost?.isConnected) overlayHost?.remove() }, [overlayHost])') },
]
/**
 * 判定拆成 n 趟時(`--shard=<k>/<n>`,不帶 --selftest):第 0 片跑本體(共用一份狀態、一列接一列,不拆),兩個原始碼段的列照秒數平分給各片。
 * JUDGE_BODY = 本體大約幾秒;AGAIN_SECS / ROW_SECS = 比 3 秒長的列。只給排時間用,寫錯只會不平均、不會漏列(ds-source-rows.mjs sourceRowShards)。
 */
const JUDGE_BODY = 212
// 對照組的第 0 片在檔頭就結束了,所以對照組的原始碼段只分給第 1 … n−1 片
const SOURCE_SHARD = SHARD && SHARD.n > 1 ? { k: SHARD.k - 1, n: SHARD.n - 1 } : null
// 「再打開 / 轉場」這一組每個突變要量一分多鐘(2026-12-27 實測),照秒數分。對照組同時開 AGAIN_LANES 個瀏覽器,一個領一個突變。
// 原本只開一個:H-again-late 要在重畫途中打斷,還是固定隔 12 毫秒打斷的寫法時,處理器被占滿就沒有裁決(2026-12-30:一個瀏覽器兩輪紅一輪,四個四輪紅三輪);改成等重畫開始才打斷之後沒有這回事。
// 三個:2026-12-31 占住四核量六輪,每輪現行原始碼加 18 個突變,六輪都是現行全綠、每個突變剛好紅該紅的列(一輪 555 到 621 秒;一個瀏覽器、沒人搶要 1,463 秒)。判定那一趟不是最久的,照舊一個
const AGAIN_LANES = 3
const AGAIN_SECS = { 'H-again-place': 22, 'H-again-words': 19, 'H-again-tab': 26, 'H-again-late': 15, 'H-again-wheel': 7, 'H-again-jump': 10, 'H-again-jump-rows': 8, 'H-again-nested': 3, 'H-again-jump-full': 8, 'H-again-smooth': 12, 'H-again-smooth-up': 7, 'H-again-up-steady': 14, 'H-again-grown': 6, 'H-again-hold-gone': 4 }
// 對照組每一片在各段之前已經花掉的牆鐘秒數:前幾片跑本體;接著是「再打開」分到這一片的那幾個(基準在第 0 片)
const bodyAhead = SELFTEST && SOURCE_SHARD ? Array.from({ length: SOURCE_SHARD.n }, (_, k) => (k < bodyShardCount(SHARD.n) ? BODY_SECS : 0)) : undefined
const againSecs = (rows) => rows.reduce((sum, row) => sum + (AGAIN_SECS[row.id] ?? 1), 0)
// 幾件事由 AGAIN_LANES 條線輪流領,最後一條做完是第幾秒
const againWall = (jobs) => Math.max(...jobs.reduce((ends, secs) => { ends[ends.indexOf(Math.min(...ends))] += secs; return ends }, Array(AGAIN_LANES).fill(0)))
const againPlaced = bodyAhead && [...sourceMutantShards(AGAIN_ROWS, AGAIN_MUTANTS, SOURCE_SHARD.n, AGAIN_SECS, bodyAhead)]
// 下一段一條線的秒數要乘上同時幾條線才是同一個單位
const againAhead = bodyAhead?.map((secs, k) => PLAN_LANES * (secs + againWall([...(k ? [] : AGAIN_ROWS.map((row) => againSecs([row]))), ...againPlaced.filter(([, at]) => at === k).map(([m]) => againSecs(rowsOfMutant(AGAIN_ROWS, m)))])))
const ROW_SECS = {
  'G-click-after-overlay': 6, 'M-close-frees-each': 22, 'M-close-tells-left': 8, 'M-close-still-hidden': 13, 'M-close-late-tab': 6, 'M-close-at-load': 4, 'E-renewed-opener': 10, 'Q-hide-width-quiet': 7, 'Q-hide-dense-first': 25, 'Q-hide-swap-first': 8, 'Q-jump-quiet': 4, 'Q-home-top': 5, 'Q-end-bottom': 7, 'Q-edge-after-page': 11, 'Q-edge-mid-page': 36, 'Q-root-scroll': 6, 'Q-root-esc': 2, 'Q-up-quiet': 22, 'Q-drag-width-quiet': 10, 'Q-again-bottom': 4, 'Q-again-hidden-virtual': 41,
  'Q-keep-place': 40, 'Q-keep-place-cross': 46, 'Q-keep-place-hidden': 48, 'Q-keep-place-own-scroll': 46, 'Q-keep-place-filter': 4, 'Q-keep-place-more': 6, 'Q-keep-place-sorted': 6, 'Q-keep-tail': 5, 'Q-keep-place-rolling': 6, 'Q-keep-place-not': 4, 'W-paged-outside': 4,
  'K-pick-tab': 17, 'K-pick-tab-sheet': 23, 'E-locked-drops-draft-cell': 12, 'E-locked-drops-draft-sheet': 5, 'E-locked-drops-draft-over': 6, 'E-over-avatar': 6, 'E-column-gone': 12, 'E-gone-to-sheet': 12, 'B-edit-pinned': 10, 'B-edit-pinned-sheet': 13, 'B-edit-covered': 5, 'D-row-edges': 4, 'D-stops': 7, 'M-scroll-frees-rows': 10,
}
// 分片表用名字當鍵:三段(本體、再打開、原始碼)合起來有同名的就停,不然會少排一筆
const sameName = [...MUTANTS, ...AGAIN_MUTANTS, ...SOURCE_MUTANTS].map((m) => m.id).filter((id, i, ids) => ids.indexOf(id) !== i)
if (sameName.length) throw new InstrumentError(`突變名字重複:${sameName.join('、')}`)
if (PLAN_ONLY) {
  if (!SOURCE_SHARD || !SELFTEST) throw new InstrumentError('--plan 要配 --selftest --shard=<k>/<n>(n > 1)')
  const placed = [...againPlaced, ...sourceMutantShards(SOURCE_ROWS, SOURCE_MUTANTS, SOURCE_SHARD.n, ROW_SECS, againAhead)].map(([m, k]) => [m.id, k + 1])
  console.log(JSON.stringify(Object.fromEntries([...MUTANTS.map((m, i) => [m.id, shardOfMutant(i, SHARD.n)]), ...placed])))
  process.exit(0)
}
// 原始碼段的跑法自己的對照:頁面丟例外判產品紅、當掉與沒載入判儀器失效(BL-1599)。跑基準的那一片帶著跑
if (SELFTEST && OWNER) {
  const { wrong, count } = await sourceRowsControl({ launch: () => launchBrowserOrSkip({}, { hint: '這支閘不需要 storybook 建置,只需要 Chromium' }) })
  console.log(wrong.length ? `\n✗ 原始碼段跑法的對照不符:\n${wrong.map((one) => `  - ${one}`).join('\n')}` : `\n✓ 原始碼段跑法的對照:${count} 種都判對(頁面例外 = 產品紅;當掉、被關掉、沒載入 = 儀器失效)`)
  if (wrong.length) process.exitCode = 1
}
if (await runSourceRows({ name: 'data-table-hide-again', harness: AGAIN_HARNESS, rows: AGAIN_ROWS, mutants: AGAIN_MUTANTS, launch: () => launchBrowserOrSkip({ args: ['--enable-features=MiddleClickAutoscroll'] }, { hint: '這支閘不需要 storybook 建置,只需要 Chromium' }), selftest: SELFTEST, lanes: SELFTEST ? AGAIN_LANES : 1, resolveFrom: REACT19_TEMPLATE, secs: AGAIN_SECS, ...(SELFTEST ? { shard: SOURCE_SHARD, ahead: bodyAhead } : { shard: SHARD, ahead: [JUDGE_BODY] }) })) process.exitCode = 1
if (await runSourceRows({ name: 'data-table-tab-and-hide', harness: SOURCE_HARNESS, rows: SOURCE_ROWS, mutants: SOURCE_MUTANTS, selftest: SELFTEST, lanes: LANES, secs: ROW_SECS, ...(SELFTEST ? { shard: SOURCE_SHARD, ahead: againAhead } : { shard: SHARD, ahead: [JUDGE_BODY, 44, 44] }) })) process.exitCode = 1
