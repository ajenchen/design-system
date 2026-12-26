#!/usr/bin/env node
// @font-independent: Range 只取同一列第一個字的上下中線,比的是列上小圖形的中線 = 第一行中線;只看垂直,不量寬度,不依賴中文字寬(BL-276;判準見 scripts/lib/cjk-font-probe.mjs 檔頭)
/**
 * @implements packages/design-system/src/components/DropdownMenu/dropdown-menu.spec.md#Size 「對齊第一行字」
 * @implements packages/design-system/src/patterns/element-anatomy/row-suffix.spec.md#列後面的東西:三個位置 「放在某一行的東西對那一行;放在列尾的東西對前綴那條線」
 * @implements packages/design-system/src/components/Menu/menu-item.spec.md#後綴的位置與對齊(`tag` / `endContent` / 開關) 「`tag` 的純文字(字串 / 數字)弱化色、字級同這一列的說明(快速找 12、閱讀 14、大尺寸 14),沒有說明的列跟名字一樣大;傳入元素時字級照同一級往下繼承,元素自帶字級 / 顏色時照它自己」
 * @implements packages/design-system/src/patterns/element-anatomy/item-anatomy.spec.md#Suffix block formula 的 `2px` 也 tokenize(2026-04-23) 「第一行行尾的純文字跟說明同一級字級」
 * @implements packages/design-system/src/patterns/element-anatomy/row-suffix.spec.md#怎麼寫 「行尾的純文字(時間、人數、狀態這類)預設弱化色(`text-fg-muted`)」
 * @implements packages/design-system/src/patterns/element-anatomy/row-suffix.spec.md#怎麼寫 「字級掛在裝字的那一層、不掛那一格(格子的一行高仍是名字那一行,對中線不變)」
 * @implements packages/design-system/src/patterns/element-anatomy/row-suffix.spec.md#列後面的東西:三個位置 「行尾和列尾不以不同的基準同時出現」
 * @implements packages/design-system/src/patterns/element-anatomy/row-suffix.spec.md#列後面的東西:三個位置 「列尾自己比 24px 高、又有說明時,這條線就是兩行字中間」
 *   「有說明 + (前綴 > 24 或列尾最高那一樣 > 24)」時取兩行字中間(measureSlots 的 rowEndPx / bigBy),判定表加「沒有前綴的兩行列,
 *   32 的下拉對第一行 = 紅 / 對兩行中間 = 綠」兩格,「列後面的三個位置」那一則加通知設定三列並要求量到 ≥ 3 處(minTallRowEnd)。
 *   item-anatomy.spec.md「24px 閾值對齊規則」核心原則同步一句(列尾大也照「> 24px」兩列算),公式與文字塊中心那句未改。
 *   MenuItem 那條加「有第二行行尾的列」怎麼排,DropdownMenu `badge` 改放第一行行尾,「尚未提供」只剩成組切換;本檔宣告實作的三句一字未改,判定不用改。
 *   量測跟著加:位置段加 Command「跳到對話」(名字後面 × 2 / 第一行行尾 × 5 / 第二行行尾 × 3)、DropdownMenu「大頭像選項的 Badge」(2026-12-22 起:成員數 + 未讀數分在第一 / 第二行行尾 × 1、沒有說明時合在第一行 × 1、列尾 × 3;
 *   修前 badge 組進列尾 → 這一則第一行行尾 0 個 = 儀器失效)、MenuItem 探針第五 / 六列;水平段加「跳到對話」的行尾(兩條排法都量)
 *   (`endContent` 只裝一顆 `<ItemSuffix hoverReveal>` 的大頭像 + 說明列走成組切換)、「一條限制」倒數第二列拿掉「尚未提供」;menu-item.spec.md
 *   「後綴的位置與對齊」第一條末尾加同一句例外、「仍未提供」改成成組切換的寫法;本檔宣告實作的句子一字未改,
 *   本檔量的範例沒有滑過才出現的列尾,判定不用改。成組切換本身由 hover-reveal-no-reserve-invariant 的 swap 表面量(滑過 / 鍵盤,對照組 --control-swap)
 * @implements packages/design-system/src/patterns/element-anatomy/row-suffix.spec.md#怎麼寫 「| 名字後面 | `<ItemContent labelEndContent>` | `labelEndContent`(同名轉給 ItemContent;0.1.0-beta.168) |」
 * @implements packages/design-system/src/patterns/element-anatomy/row-suffix.spec.md#怎麼寫 「| 第一行行尾 | `<ItemContent labelLineEndContent>` | `tag`(DropdownMenu 的 `badge` 跟 `tag` 同時有、又沒有說明時也在這裡」
 * @implements packages/design-system/src/patterns/element-anatomy/row-suffix.spec.md#怎麼寫 「| 第二行行尾 | `<ItemContent descriptionLineEndContent>`(要有 `description`) | `descriptionLineEndContent`(同名轉給 ItemContent,要有 `description`;0.1.0-beta.168);DropdownMenu 的 `badge` 跟 `tag`、`description` 同時有時自動放這裡 |」
 * @implements packages/design-system/src/patterns/element-anatomy/row-suffix.spec.md#怎麼寫 「| 列尾 | `<ItemSuffix>` | `endContent`、`switchIndicator`(DropdownMenu 的 `endIcon` / `shortcut`、單獨的 `badge` 組進 `endContent`) |」
 * @implements packages/design-system/src/patterns/element-anatomy/row-suffix.spec.md#怎麼寫 「**有第二行行尾(`descriptionLineEndContent`)的列**:右邊一定看得到第 3 題的東西 → 大頭像 + 說明的列 `endContent` / 開關排在第一行行尾的最右邊、不放列尾(不論有沒有 `tag`,第 1 題);小前綴的列列尾照舊在第一行,和兩個行尾並存。」
 * @implements packages/design-system/src/patterns/element-anatomy/row-suffix.spec.md#怎麼寫 「這種列的第一行行尾(`tag` 與排在它右邊的操作)跟第二行行尾一起由 `ItemContent` 排,右緣對成一直線、與字的最小距離照下一條;」
 * @implements packages/design-system/src/patterns/element-anatomy/row-suffix.spec.md#怎麼寫 「讀屏念選項的順序照畫面由左而右、由上而下:名字、名字後面、第一行行尾、說明、第二行行尾(有第二行行尾的列;沒有的列第一行行尾住後綴容器,念在說明後面)。」
 * @implements packages/design-system/src/patterns/element-anatomy/row-suffix.spec.md#怎麼寫 「字級跟這一列的說明同一級:快速找的列 12、閱讀的列 14、大尺寸的列 14;沒有說明的列跟名字一樣大、只弱化顏色」
 * @implements packages/design-system/src/patterns/element-anatomy/row-suffix.spec.md#怎麼寫 「圖示不改顏色:直接傳進來的圖示照名字的顏色,不跟著變弱化色。沒寫顏色的元素跟著弱化色」
 * @implements packages/design-system/src/components/Menu/menu-item.spec.md#後綴的位置與對齊(`tag` / `endContent` / 開關) 「圖示不改顏色(直接傳的圖示照名字的顏色);沒寫顏色的元素跟著弱化色」
 * @implements packages/design-system/src/patterns/element-anatomy/row-suffix.spec.md#怎麼寫 「這是預設,傳入的元素自帶字級 / 顏色時照它自己」
 *   判定跟著加:行尾字級段(measureLineEndFont / judgeLineEndFont,對照組 t / u / v 與判定表 w)。本檔其餘宣告的「怎麼寫」句子一字未改;位置段的 pieces 攤平 display:contents
 *   (行尾的字現在包在一層 contents 裡,不攤平就量不到行尾裡的每一樣東西),量的東西不變
 * @implements packages/design-system/src/components/Menu/menu-item.spec.md#後綴的位置與對齊(`tag` / `endContent` / 開關) 「| `labelEndContent` | 名字後面 | 名字那一行;緊接名字,」
 * @implements packages/design-system/src/components/Menu/menu-item.spec.md#後綴的位置與對齊(`tag` / `endContent` / 開關) 「| `descriptionLineEndContent` | 第二行行尾(要有 `description`) | 說明的第一行 |」
 * @implements packages/design-system/src/components/Menu/menu-item.spec.md#後綴的位置與對齊(`tag` / `endContent` / 開關) 「- 名字後面、第二行行尾(0.1.0-beta.168,BL-370):同名轉給 `ItemContent`。」
 * @implements packages/design-system/src/components/Menu/menu-item.spec.md#後綴的位置與對齊(`tag` / `endContent` / 開關) 「有第二行行尾的列,`tag`(與照第 1 題排在它右邊的操作)也由 `ItemContent` 排,兩個行尾右緣對成一直線;大頭像 + 說明的列這時不放列尾,`endContent` / 開關排在第一行行尾最右邊(不論有沒有 `tag`)。」
 * @implements packages/design-system/src/components/DropdownMenu/dropdown-menu.spec.md#Item 佈局 「`badge` 右邊只有它時在列尾」
 * @implements packages/design-system/src/components/DropdownMenu/dropdown-menu.spec.md#Suffix 模式 「大頭像 + 說明的列對兩行字中間」
 *   講的是直式 DescriptionList 的值(收法住 description-list.spec.md、由 description-item-first-line-invariant 量),不是清單列;本檔宣告實作的三句一字未改,判定不用改。
 * @implements packages/design-system/src/patterns/element-anatomy/row-suffix.spec.md#列的右端後綴與內容的最小距離 「與內容(字 / 說明)之間的最小距離 = **該列自己的右內距**」
 * @implements packages/design-system/src/patterns/element-anatomy/item-anatomy.spec.md#24px 閾值對齊規則 「label + gap + description 文字塊的垂直中心」
 * @implements packages/design-system/src/patterns/element-anatomy/item-anatomy.spec.md#24px 閾值對齊規則 「沒有說明的那幾列一樣跟著頭像長高、名字對頭像中間」
 * @implements packages/design-system/src/patterns/element-anatomy/item-anatomy.spec.md#24px 閾值對齊規則 「混著用,每一列文字的起點會左右錯開」
 *   本檔量的是第一行中線、列尾位置與文字起點,宣告的三句一字未改,判定不用改。
 *   放在 Sidebar 裡的 TreeView 與主內容區不繼承;本檔量的是第一行中線、列尾位置與文字起點,宣告的三句一字未改,判定不用改。
 *   判定跟著改:前綴段加 uniform(同一個名單容器頭像一樣大、文字起點同一個 x)、test-only「勾選挑人:有的列沒有說明」一則、對照組 (q),(p) 加勾選列群組閱讀那一份;對齊的兩句一字未改
 *   判定跟著改:水平段加頁面列表列(列距 gap-3)三則、A 在列給 0 時改量外面給留白的那一層、對照組 (f) 打回修前的預期值改成該列的列距(gap-2 的列照舊 8)
 * @implements packages/design-system/src/components/FileItem/file-item.spec.md#Suffix 24px 閾值 「列尾不跟著靠上」
 *   新增位置段(名字後面 / 行尾 / 列尾 / 擇一)與對照組 (i)–(n);垂直段原本量的每一處都在「沒有大前綴或沒有說明」的列上,新規則下列尾仍對第一行,判定不用改;
 *   「24px 閾值對齊規則」段改寫了核心原則一句、公式表補「掃描式 lg 為 body × 1.3」,前綴段量的仍是「label + gap + description 文字塊的垂直中心」;
 *   「列的右端後綴與內容的最小距離」段補一句「沒有列尾時行尾算最右端」,水平段量的那批列尾不變
 *   判定跟著改:位置段加 FileItem 三則(豐富樣式 / 上傳管理器 / 已上傳)× 兩種密度;縮圖在內容外一層 → 這幾則往上找前綴(outerPrefix);判定表加修前 / 修後兩列。
 *   垂直段「圖示能不能點、用哪種按鈕」的第一列就是 FileItem 大縮圖版 + 說明:不再拿它對第一行(下限 8 → 5),整則加進位置段。其餘各段量的東西與判定不變
 *   「建議放」欄、限制表、各種列的表都改成由題號推出;「擇一」兩個字拿掉,限制本身(不以不同的基準同時出現)一字未改;
 *   一句話的「屬於某一行 / 屬於整列的東西」改成「放在某一行 / 放在列尾的東西」(對齊看的是位置:排在第一行行尾的操作對那一行)。判定跟著改:
 *   MenuItem 大頭像 + 說明的列同時有 tag 與箭頭 → 箭頭由「tag 併進列尾、對頭像那條線」改成「排在第一行行尾」(探針第三列改量第一行);
 *   「列後面的三個位置」加通知列表三列(時間 + 更多,都在第一行行尾),第一行行尾下限 4 → 10。紅的說明文字跟著改;其餘各段量的東西與判定不變
 * @implements packages/design-system/src/patterns/element-anatomy/item-anatomy.spec.md#前綴比兩行字高:字對前綴置中 「文字欄 minHeight = 頭像直徑 + 置中,前綴與列尾的對齊盒 = max(兩行字高, 頭像直徑)」
 *   判定跟著加:行尾字級段的顏色探針(沒寫顏色 → 弱化色、自帶顏色 → 照它自己、圖示 → 照名字,對照組 v / vc / vi)。本檔其餘宣告的句子一字未改,判定不用改。
 * @gate-contract
 *   保證(行尾字級段,2026-12-20 BL-754): 第一行行尾裝字的那一層([data-line-end-text])字級 = 這一列說明的字級(期望值由名字字級與字的種類推)、
 *         裡面沒寫字級的元素繼承那一級、自帶字級的元素照它自己、直接裝的字是弱化色;有字卻沒有那一層 = 紅。對照組 t / u / v 各自必紅。
 *         合成的行尾(DropdownMenuItem `tag` + `badge`)逐層量,合成行尾裡直接裝字的那一層至少一處;對照組 x(整段當成元素)必紅。
 *   保證(200% 放大段,2026-12-20 BL-754 suggestion):頁面寬 640(= 1280 放大 200%)時同一組 story 的第一行行尾不溢出列、不壓名字、對名字第一行中線;
 *         判定表 zt 是純函式(本機不需要 storybook);對照組 y / z(往右推 / 往下移)必紅。
 *   保證: 列上的小圖形(列尾行內動作 / 收合箭頭 / 關閉鈕 / 開關(含選單列尾的開關外觀,2026-11-27 H41)/ 列首轉圈 / 快捷鍵後綴 / Alert・Toast 的前置狀態圖示與
 *         右側操作區的動作鈕・分隔線・×)的中線,等於同一列**第一行文字**的中線
 *         (row-suffix.spec.md「列後面的東西:三個位置」:這些列都沒有大前綴或沒有說明,列尾對第一行;與「24px 閾值對齊規則」;Alert / Toast 經共用底座 Notice
 *         消費同一套規則,notice.spec.md「Layout」)。量的是**中線本身**
 *         (getBoundingClientRect),不讀 class、不看它是不是某個 primitive(M37);Sidebar 群組動作與收合箭頭量 sm / md / lg,
 *         每一則都量標準與寬鬆兩種密度。
 *   紅: 任一處圖示中線與第一行文字中線差超過 1px → 指名「哪一種東西、哪一列的字、哪個尺寸 / 密度、差幾 px」並 exit 1
 *       (例:2026-10-27 前的 SidebarGroupAction「所有專案」md 標準 −8.0、寬鬆 −10.0;Notice 若被改成「外框 items-center、槽不是一行高」,
 *       有說明的 Alert / Toast 圖示、動作鈕、× 會一起落到「標題 + 說明」整塊正中 = +11.5)。某一則該量到的東西少於下限、
 *       或全域密度沒有真的套上 = 儀器失效(INSTRUMENT-FAIL),exit 1,不讀成通過。
 *       `--selftest` 四種對照組:(a) 判定函式吃 2026-10-27 實測的錯誤數字必紅、正確數字必綠;(b) 頁面上把群組動作打回舊寫法
 *       (`position:absolute; top:8px` 掛在群組盒上)→ 每一個 SidebarGroupAction 都必須紅、其他東西不得被牽連;
 *       (c) 頁面上把每一個被量的東西往下推 3px → 每一處都必須紅,而且每一處量到的位移都必須是 3px(±0.25)(證明每條量測路徑都活著)。
 *       位移加在**被量的那顆控件本身**(`translate` 屬性先於 `transform` 套用,不會被自己的旋轉帶走),量之前把無限循環的動畫
 *       (轉圈)停在四分之一圈 —— 2026-10-27 第一版把位移加在轉圈裡的 svg 上,跟著父層一起轉,量到 3·cos θ,一半機率不紅
 *       (CI 必過檢查跟著隨機紅);停在 θ = 90° 讓那種錯每次都現形(位移 0),不是看運氣。
 *       (d) 頁面上把 Notice 打回置中(外框 items-center、圖示槽 / 右側槽不再是一行高)→ 多行通知的每一處都必須紅(往下 ≥ 5px)、
 *       其他東西不得被牽連 —— 這是 Alert / Toast 最可能的漂移方式(與 Dialog 標題區、修前的手刻示範列同一種寫法)。
 *   綠: 每一處差 ≤ 1px、每一則都量到下限以上的數量、密度讀回正確時綠。
 *   水平段(2026-11-29 加,同一支閘量同一批列尾後綴的另一個性質):推到列最右端的後綴與內容的最小距離 = 該列自己的右內距
 *   (row-suffix.spec.md「列的右端後綴與內容的最小距離」,user 2026-11-29);欄位控件的值 → 下拉箭頭仍是 8。量法、判定、對照組 (e)(f)
 *   見下方「水平段」註解;紅 = 指名哪一種列、哪一列的字、哪個密度、量到幾 px 對右內距幾 px。
 *   2026-12-10(BL-402)水平段加「頁面列表行尾」:ItemContent 的行尾(labelLineEndContent / descriptionLineEndContent)是那一列最右端的東西時,
 *   與字的最小距離 = 面板給的右內距(「列後面的三個位置」對話 / 通知面板);寫錯 rowPaddingEnd(例 861bae20 之前寫死 1rem)在右內距不是 16 的地方紅(頁面列表的寬鬆密度、MenuItem 的標準密度)—— 對照組 (o)。
 *   前綴段(2026-12-09 加,同一條「24px 閾值對齊規則」的 prefix 那一半):列首頭像 > 24px 且同一列有說明 → 頭像中線 = 「label + gap + 說明」
 *   文字塊的中線;≤ 24px 或沒有說明 → 第一行中線。以 slot 零件組的列(ItemAvatar mode="block" + ItemContent)、MenuItem、SelectionItem 都量。
 *   量法、判定、對照組 (g)(h) 見下方「前綴段」註解;紅 = 指名哪一則、哪一列的字、頭像幾 px、哪個密度、差幾 px。
 *   位置段(2026-12-09 加,row-suffix.spec.md「列後面的東西:三個位置」):名字後面與行尾的中線 = 自己那一行的中線(名字後面緊接名字、行尾貼那一行最右邊、
 *   同一份清單右緣同一個 x);列尾的中線 = 前綴那條線(大頭像 + 說明 → 名字行上緣到說明第一行下緣的中點,說明兩行也一樣;其餘 → 第一行);
 *   大前綴 + 說明的列同時看得見行尾與列尾 → 紅。量法、判定、對照組 (i)–(n) 見下方「位置段」註解。
 *   FileItem 大縮圖版也在位置段(2026-12-09 user 定):縮圖在內容外一層、自己靠上(2026-04-23 校準),列尾照同一條 —— 有說明 → 檔名一行 + 間距 + 說明一行的中間;
 *   三則範例(豐富樣式 / 上傳管理器 / 已上傳)× 兩種密度,加上「圖示能不能點、用哪種按鈕」裡的那一列(垂直段原本拿它對第一行,改由位置段量)。
 *   修前(列尾一行高、對第一行)每一處高 8.8px(標準)= 對照組 (j) 的寫法。
 *
 * 出處:2026-10-27 user 原話「sidebar的展示“群組動作”為何群組標題'所有專案'右邊的那個‘+'偏上？？？看起來完全沒有遵循 item anatomy 的layout原則啊？
 * 而且右側放展開箭頭的群組標題反而看起來是正常的欸？到底root cause是什麼？？是否有其它地方也有類似錯誤？？？？到底為何會漂移？？請確保你知道我說啥」。
 * 根因:SidebarGroupAction 不在標題列裡,`absolute top-2` 掛在整個群組盒上(上緣貼齊標題列上緣,不是中線對齊文字),
 * 五個半月沒有任何量具量「圖示中線 vs 第一行文字中線」—— inline-action-hand-craft 只看是不是 primitive、visual-audit 的 sharesRow
 * 只看圖示中線落不落在列的上下緣之間(144 落在 136–168 照樣綠)。同族(同一個性質被別的寫法違反)一併納入:Switch 帶文字標籤
 * (`h-[1lh]` 的 1lh 取到外層字級,+1.5)、四則手刻 `items-center` 的示範列(+7.8 ~ +8.1)、Slider 原則頁 Switch 狀態矩陣
 * (`w-16` 小標換成兩行,開關落在兩行正中,+7.8)、DropdownMenu「元件檢閱器」預覽列的快捷鍵(槽上寫 text-caption,1lh 取 caption 行高,−1.3);
 * 目前為 0 但寫法同族的
 * SidebarMenuAction / 列尾 inlineActions 也量,之後漂了會紅(DateGrid 上下月箭頭由 date-grid-header-invariant 的 DH3 量)。
 *
 * 2026-11-04 納入 Alert / Toast(n1)。user 2026-10-28 原話(session 1920833e,2026-10-28T08:38:20Z):
 * 「此外,我想知道 alert和toast之類的元件的ssot
 * 到底第一行文字有沒有跟前後元素在視覺上垂直置中？
 * 這裡到底是不是要按照 item anatomy 的 layout 原則？
 * 當初是怎麼定義的？到底有沒有漂移？
 * 確保沒有漂，且有ssot且不改壞任何原本好的地方」
 * 實測(108a736f 與已發布 beta.147):圖示、動作鈕、分隔線、× 對標題那一行全部 0.0px,notice.tsx 28 個版本都是「外框 items-start +
 * 兩個 h-[1lh] 槽」,沒有漂移;但沒有任何閘量這個性質(Alert / Toast 只有像素基準圖,比的是「跟上次一樣」)。Alert 與 Toast 不覆寫 Notice
 * 的對齊,所以 Alert 三則(低調 / 實心 × 五色帶說明、右上操作群組帶分隔線與 ×、出現位置「內嵌 vs 固定」)+ 真的 sonner Toast 一則,
 * 就量到 Notice 第一行上會出現的每一種東西(狀態圖示、文字動作鈕、純圖示動作鈕、分隔線、×)與 Alert / Toast 的每一種外殼
 * (低調、實心兩層、Toast 三層;位置 inline 與 fixed)。fixed 是唯一往 Notice 根節點塞 class 的外殼(alert.tsx 的
 * `placement === 'fixed' ? 'px-…'`,Notice 用 `cn(NOTICE_LAYOUT, className)`):在那裡多寫一個 items-center 就會蓋掉 items-start,
 * 只量 inline 量不到(2026-11-04 實測:在那裡加 items-center 的臨時建置,沒有這一則時本閘 146 處全綠;加了這一則,只有固定位置的
 * 「系統維護中」標準 / 寬鬆兩處紅、圖示低 11.5px,其餘 148 處照綠)。
 * Alert / Toast 的「第一行文字」= 通知容器裡第一段不在按鈕裡的文字(= 標題,單行截斷):不能沿用下面的「往上找」——
 * × 往上第一個有字的祖先是右側槽,會先找到同一槽裡動作鈕的字(突變實測:改回往上找,Toast 的分隔線與 × 拿「查看」當第一行,
 * 主跑照綠、selftest (c)(d) 紅 —— 這條錯只有對照組抓得到)。
 *
 * 第一行文字中線:從圖示往上找,第一個「裝著別的文字」的祖先裡的第一段文字(圖示自己那顆控件、sr-only、aria-hidden 不算);
 * 該段文字最近的區塊盒(display 不是 inline / contents)的內容框上緣 + 行高 / 2。文字是置中 flex 容器裡的匿名項目時改用字形框中線。
 * 兩者都算,字形框中線與行盒中線差 > 3px 也算儀器失效(代表第一行不在那個盒子頂端,算法不適用)。
 *
 * Run: `node scripts/gates/browser/row-suffix-first-line-invariant.mjs [--static=<dir>] [--selftest] [--themes=light,dark] [--json=<file>]`
 * (預設讀 `storybook-static`;CI 只跑淺色 —— 幾何與主題無關,`--themes=light,dark` 給報告用)
 */
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'
import {
  INSTRUMENT_FAIL_MARKER,
  openStory,
  StoryRenderInstrumentError,
  launchBrowserOrSkip,
  requireFreshStorybookBuild,
} from '../../lib/launch-browser.mjs'

const ROOT = process.cwd()
const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3)
const staticArg = arg('static')
const S = staticArg ? (staticArg.startsWith('/') ? staticArg : join(ROOT, staticArg)) : join(ROOT, 'storybook-static')
const SELFTEST = process.argv.includes('--selftest')
const THEMES = (arg('themes') ?? 'light').split(',')
const DENSITIES = ['md', 'lg'] // 標準 / 寬鬆(Storybook 全域 density)
const JSON_OUT = arg('json')
const TOL = 1 // px;字形框與行盒的字型誤差實測 ≤ 0.6

// ── 量哪裡 ──
// kind → 頁面上的找法(見 measurePage 的 FIND);min = 每一種密度至少要量到幾個(少了 = 儀器失效,不是通過)
const TARGETS = [
  { id: 'design-system-components-sidebar-展示--group-action', min: { 'group-action': 1 } },
  { id: 'design-system-components-sidebar-設計規格--size-matrix', min: { 'group-action': 3, 'group-chevron': 3 } },
  { id: 'design-system-components-sidebar-展示--mixed-content', min: { 'group-chevron': 1, 'menu-inline-action': 1 } },
  { id: 'design-system-components-sidebar-展示--action-hover-state', min: { 'menu-action': 1 } },
  // 三顆:一顆有說明、兩顆只有名稱
  { id: 'design-system-components-switch-展示--with-label', min: { 'switch-label': 3 } },
  { id: 'design-system-patterns-item-anatomy--inline-action-hover-state', min: { 'hover-target': 1 } },
  { id: 'design-system-components-button-展示--dismiss-hover-state', min: { 'hover-target': 1 } },
  // 三組示範裡第一組是 FileItem 大縮圖版(列尾對兩行字的中間,位置段量);這裡量資料夾樹三列的 9 顆 + 混用反例那一列的 2 顆(樹的展開鈕也會量到,不計入下限)
  { id: 'design-system-patterns-item-anatomy--icon-action-primitive-decision', min: { 'item-suffix-row': 5 } },
  { id: 'design-system-components-progressbar-設計原則--usage-guidance', min: { 'row-spinner': 1 } },
  { id: 'design-system-components-slider-設計原則--position-as-state-rule', min: { 'state-switch': 4 } },
  { id: 'design-system-components-dropdownmenu-設計規格--inspector', min: { 'menu-shortcut': 2 } },
  // 選單裡開關外觀的項目(indicator="switch",2026-11-27 H41):列尾開關的中線 = 該列第一行字的中線(「全寬顯示」+ 停用且有說明的「自動翻譯訊息」)。
  // 選單要打開才量得到:story 的 play 會打開,沒開就按觸發鈕(openMenu)
  { id: 'design-system-components-dropdownmenu-展示--switch-items', min: { 'menu-switch': 2 }, waitFor: ['button', '行動 App 改版'], openMenu: '行動 App 改版' },
  // Alert / Toast(共用底座 Notice),全部是多行(標題 + 說明):低調 / 實心 × 五色(neutral 沒有狀態圖示)、右上操作群組(重新整理 / 分享 / 分隔線 / ×)
  // 2026-11-05 整合:basic 0e2eeba9(稽核 M103「展示層每則一個真實情境」)把「含說明文字」改成一則、沒有 × —— n1 寫這兩列時它還是
  // 低調 / 實心 × 五色共 10 則(8 個圖示、10 個右側操作)。五色 × 兩種外觀的多行樣本改量設計規格「色彩對照表」(subtle 5 + solid 3,
  // 全部標題 + 說明,neutral 沒有圖示 → 7);右側操作區的多行樣本由下方「右上角操作群組」(4)與 Toast(3)承接
  { id: 'design-system-components-alert-展示--with-description', min: { 'notice-prefix': 1 } },
  { id: 'design-system-components-alert-設計規格--color-matrix', min: { 'notice-prefix': 7 } },
  { id: 'design-system-components-alert-展示--corner-action-group', min: { 'notice-prefix': 1, 'notice-suffix': 4 } },
  // 出現位置:inline(即將到期)與 fixed(系統維護中)各一則,都是標題 + 一行說明、沒有動作鈕 —— fixed 會往 Notice 根節點塞 class(見檔頭)
  { id: 'design-system-components-alert-設計規格--placement-matrix', min: { 'notice-prefix': 2 } },
  // 真的 sonner Toast:按「匯入資料」打開一則(warning,標題 + 說明 + 查看 + 分隔線 + ×);只開一則 —— 堆疊中的後幾則被縮放,位移量不等於 3
  { id: 'design-system-components-toast-展示--interactive', min: { 'notice-prefix': 1, 'notice-suffix': 3 }, waitFor: ['button', '匯入資料'], openToast: '匯入資料' },
]
const KIND_NAME = {
  'group-action': 'SidebarGroupAction(群組標題列尾)',
  'group-chevron': '可收合群組的展開箭頭',
  'menu-inline-action': 'SidebarMenuButton 列尾 inlineActions',
  'menu-action': 'SidebarMenuAction',
  'switch-label': 'Switch 帶文字標籤',
  'hover-target': '列尾動作(示範列)',
  'item-suffix-row': '列尾動作群(ItemSuffix 示範列)',
  'row-spinner': '列首轉圈(示範列)',
  'state-switch': 'Switch 狀態矩陣(小標 + 樣本)',
  'menu-shortcut': '快捷鍵後綴(DropdownMenu 元件檢閱器的預覽列)',
  'menu-switch': '選單列尾開關(DropdownMenuCheckboxItem indicator="switch")',
  'notice-prefix': 'Alert / Toast 前置狀態圖示',
  'notice-suffix': 'Alert / Toast 右側操作區',
}

/** 頁面端:找出每一個要量的圖示,量它的中線與同一列第一行文字的中線。sabotage:'shift' = 量之前把每個被量的控件往下推 3px(對照組 c) */
function measurePage({ kinds, sabotage, threshold }) {
  // Alert / Toast 的通知容器:Alert 根(role=status / alert;Toaster 的 sr-only 朗讀區不算)或 Toast 的視覺層
  const NOTICE_HOST = '[role="status"]:not(.sr-only), [role="alert"]:not(.sr-only), [data-toast-visual-content]'
  const noticeParts = (pick) => [...new Set([...document.querySelectorAll(NOTICE_HOST)].flatMap(pick))]
  const FIND = {
    'group-action': () => [...document.querySelectorAll('[data-sidebar="group-action"]')],
    // 收合箭頭 = 標題列裡帶 aria-expanded 的那顆(Collapsible.Trigger);群組動作也住同一個列尾槽,不能用「標題列裡的 button」代替
    'group-chevron': () => [...document.querySelectorAll('[data-sidebar="group-label"] button[aria-expanded]')],
    'menu-inline-action': () => [...document.querySelectorAll('[data-sidebar="menu-inline-actions"] button')],
    'menu-action': () => [...document.querySelectorAll('[data-sidebar="menu-action"]')],
    'switch-label': () => [...document.querySelectorAll('label button[role="switch"]')],
    'hover-target': () => [...document.querySelectorAll('[data-visual-hover-target]')],
    // 三種操作列直接標在範例上。說明可以改寫或移動，不影響按鈕定位。
    'item-suffix-row': () => [...document.querySelectorAll('[data-example-actions]')]
      // 第一列是 FileItem 大縮圖版(48 縮圖 + 說明):2026-12-09 起它的列尾對兩行字的中間、不是第一行 → 由位置段量(同一則在 S_TARGETS),這裡不量。
      // 2026-12-09 實測:不濾掉的話這一列三顆鈕各低 8.79px(照新規則是對的,本段的「對第一行」不適用)
      .filter((row) => row && !([...row.querySelectorAll('[data-avatar-size]')].some((A) => A.getBoundingClientRect().height > threshold) && row.querySelector('[data-item-desc]')))
      .flatMap((row) => [...row.querySelectorAll('button')]),
    'row-spinner': () => [...document.querySelectorAll('[aria-label="驗證信用卡中"]')],
    // Slider 原則頁「對照 Switch」那四格(Rest / Disabled × ON / OFF):小標 + 開關樣本
    'state-switch': () => [...document.querySelectorAll('button[role="switch"][aria-label^="啟用（"]')],
    // 預覽列的快捷鍵:字以 ⌘ 開頭、自己沒有子元素的那個 span(修前它就是槽本身,修後是槽裡的 caption 字)
    'menu-shortcut': () => [...document.querySelectorAll('span')].filter((s) => !s.children.length && /^⌘/.test(s.textContent.trim())),
    'menu-switch': () => [...document.querySelectorAll('[role="menuitemcheckbox"] button[role="switch"]')],
    // 前置狀態圖示 = 容器裡不在按鈕 / 分隔線裡的 svg;右側操作區 = 每一顆按鈕(endContent 與 ×)與 Notice 自動放的分隔線
    'notice-prefix': () => noticeParts((c) => [...c.querySelectorAll('svg')].filter((s) => !s.closest('button, [data-action-divider]'))),
    'notice-suffix': () => noticeParts((c) => [...c.querySelectorAll('button, [data-action-divider]')]),
  }
  const isNotice = (kind) => kind.startsWith('notice-')
  const SKIP = '.sr-only, [aria-hidden="true"], svg, table'
  const out = []
  const errors = []
  // 對照組 c:無限循環的動畫(轉圈)停在四分之一圈。位移若錯加在旋轉中的子元素上,θ = 90° 時量到 3·cos 90° = 0 → 必定抓得到
  let spun = 0
  if (sabotage === 'shift') {
    for (const a of document.getAnimations()) {
      const timing = a.effect?.getComputedTiming?.()
      if (timing?.iterations === Infinity && Number.isFinite(timing.duration) && timing.duration > 0) { a.pause(); a.currentTime = timing.duration / 4; spun++ }
    }
  }
  // 對照組 d:把 Notice 打回「外框 items-center、槽不包一行高」(研究對照組 C1 / Dialog 標題區的寫法)。只動這一則要量的通知
  if (sabotage === 'notice-center' && kinds.some(isNotice)) {
    for (const host of kinds.filter(isNotice).flatMap((k) => FIND[k]())) {
      const slot = host.parentElement
      slot.style.height = 'auto'
      slot.parentElement.style.alignItems = 'center'
    }
  }
  const r2 = (n) => Math.round(n * 100) / 100
  /** 從 host 往上找第一個裝著別的文字的祖先,回第一段文字節點 */
  const firstTextNear = (host) => {
    for (let a = host.parentElement; a && a !== document.body; a = a.parentElement) {
      const w = document.createTreeWalker(a, NodeFilter.SHOW_TEXT, {
        acceptNode: (n) => (!n.textContent.trim() || host.contains(n) || n.parentElement.closest(SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
      })
      const t = w.nextNode()
      if (t) return t
    }
    return null
  }
  /** Alert / Toast:容器裡第一段不在按鈕裡的文字(= 標題)。sr-only / aria-hidden / svg 同樣不算 */
  const firstTextIn = (root) => {
    if (!root) return null
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (!n.textContent.trim() || n.parentElement.closest(`${SKIP}, button`) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
    })
    return w.nextNode()
  }
  const sizeOf = (el) => {
    for (let a = el; a && a !== document.body; a = a.parentElement) {
      const m = /^size\s*=\s*"(sm|md|lg)"$/.exec(a.firstElementChild?.textContent?.trim() ?? '')
      if (m) return m[1]
    }
    return null
  }
  for (const kind of kinds) {
    for (const host of FIND[kind]()) {
      // 分隔線量畫出來的那條線(內層);外層是撐滿槽高的佔位
      const iconEl = host.matches('[role="switch"]') ? host
        : host.matches('[data-action-divider]') ? (host.firstElementChild ?? host)
        : (host.querySelector('svg') ?? host)
      // 位移加在控件本身(host),不加在裡面的 svg:轉圈的旋轉就在 host 上,`translate` 屬性先於 `transform` 套用 → 位移方向不跟著轉;
      // 加在 svg 上則位移在旋轉後的座標裡,量到 3·cos θ(2026-10-27 審查 V1)。關過渡:失敗記憶索引「量…不等 transition」同一個坑。
      // 疊在既有的 translate 上,不蓋掉它:Tailwind v4 的 `-translate-y-1/2` 寫的就是 `translate` 屬性(SidebarMenuAction 的置中),
      // 直接設 '0 3px' 會連置中一起拿掉、量到 11px(由「每處位移必須正好 3px」那一條抓到)
      if (sabotage === 'shift') {
        const [tx = '0px', ty = '0px', tz] = getComputedStyle(host).translate === 'none' ? [] : getComputedStyle(host).translate.split(' ')
        host.style.transition = 'none'
        host.style.translate = `${tx} calc(${ty} + 3px)${tz ? ` ${tz}` : ''}`
        void host.offsetHeight
      }
      const ir = iconEl.getBoundingClientRect()
      if (ir.width === 0 || ir.height === 0) { errors.push(`${kind}:圖示沒有尺寸(display:none?)`); continue }
      const t = isNotice(kind) ? firstTextIn(host.closest(NOTICE_HOST)) : firstTextNear(host)
      if (!t) { errors.push(`${kind}:找不到同一列的文字`); continue }
      let b = t.parentElement
      while (b && ['inline', 'contents'].includes(getComputedStyle(b).display)) b = b.parentElement
      const cs = getComputedStyle(b)
      const br = b.getBoundingClientRect()
      const i0 = t.textContent.search(/\S/)
      const rg = document.createRange(); rg.setStart(t, i0); rg.setEnd(t, i0 + 1)
      const g = rg.getClientRects()[0]
      const glyphC = g.top + g.height / 2
      const lh = parseFloat(cs.lineHeight)
      const anonymousInCenteredFlex = t.parentElement === b && /flex|grid/.test(cs.display) && /center/.test(cs.alignItems)
      const lineC = Number.isFinite(lh) && !anonymousInCenteredFlex
        ? br.top + parseFloat(cs.borderTopWidth) + parseFloat(cs.paddingTop) + lh / 2
        : glyphC
      const iconC = ir.top + ir.height / 2
      // Alert / Toast:是哪一顆(同一則通知有好幾處),以及這則通知的文字有幾行(對照組 d 只要求多行的紅)
      const part = !isNotice(kind) ? null
        : host.matches('[data-action-divider]') ? '分隔線' : host.matches('svg') ? '狀態圖示'
          : (host.getAttribute('aria-label') || host.textContent.trim().slice(0, 8))
      const lines = isNotice(kind) && Number.isFinite(lh) ? Math.round(b.parentElement.getBoundingClientRect().height / lh) : null
      out.push({
        kind,
        part,
        lines,
        text: t.textContent.trim().slice(0, 16),
        size: sizeOf(host),
        iconH: r2(ir.height),
        lineC: r2(lineC),
        glyphC: r2(glyphC),
        iconC: r2(iconC),
        delta: r2(iconC - lineC),
        deltaGlyph: r2(iconC - glyphC),
        lineVsGlyph: r2(Math.abs(lineC - glyphC)),
      })
    }
  }
  return { out, errors, spun, density: document.documentElement.dataset.density ?? null, theme: document.documentElement.dataset.theme ?? null }
}

/** 判定(純函式,selftest 直接吃數字):回 { ok, why } */
export function judgeProbe(p, tol = TOL) {
  if (p.lineVsGlyph > 3) return { ok: false, instrument: true, why: `字形框與行盒中線差 ${p.lineVsGlyph}px —— 第一行不在區塊盒頂端,算法不適用` }
  if (Math.abs(p.delta) > tol) return { ok: false, why: `圖示中線 ${p.delta > 0 ? '低' : '高'} ${Math.abs(p.delta)}px(容差 ${tol})` }
  return { ok: true, why: `差 ${p.delta}` }
}

const label = (t, p, density, theme) => `${KIND_NAME[p.kind]}${p.part ? `(${p.part})` : ''}「${p.text}」${p.size ? ` size=${p.size}` : ''} 密度=${density === 'md' ? '標準' : '寬鬆'}${theme !== 'light' ? ` ${theme}` : ''} @ ${t.id.replace('design-system-', '')}`

// 每一種東西的「等它本身出現」:[選擇器, 文字開頭(可省)]
const WAIT_FOR = {
  'group-action': ['[data-sidebar="group-action"]'], 'group-chevron': ['[data-sidebar="group-label"] button[aria-expanded]'],
  'menu-inline-action': ['[data-sidebar="menu-inline-actions"]'], 'menu-action': ['[data-sidebar="menu-action"]'],
  'switch-label': ['label button[role="switch"]'], 'hover-target': ['[data-visual-hover-target]'],
  'item-suffix-row': ['[data-example-actions="compact"] button'], 'row-spinner': ['[aria-label="驗證信用卡中"]'],
  'state-switch': ['button[role="switch"][aria-label^="啟用（"]'],
  'menu-shortcut': ['span', '⌘'],
  'notice-prefix': ['[role="status"]:not(.sr-only) svg, [role="alert"]:not(.sr-only) svg'],
}

// Toast 要按觸發鈕才出現:按 story 根節點裡那顆(iframe 裡還有 Storybook 自己的按鈕),等 sonner 掛好的 Toast 本身出現,
// 再把滑鼠移到它上面 —— sonner 滑過時暫停自動關閉的計時(含 action 預設 10 秒),量的時候不會被收走。等不到 = 儀器失效
const TOAST_EL = '[data-sonner-toast][data-mounted="true"] [data-toast-visual-content]'
async function openToast(p, name, storyId) {
  try {
    await p.locator('#storybook-root').getByRole('button', { name, exact: true }).click({ timeout: 15_000 })
    const el = p.locator(TOAST_EL).first()
    await el.waitFor({ state: 'visible', timeout: 15_000 })
    await el.hover({ timeout: 15_000 })
  } catch (error) {
    throw new StoryRenderInstrumentError({ storyId, kind: 'open-toast', reason: `按「${name}」後等不到 Toast 本身(${String(error?.message ?? error).split('\n')[0]})` })
  }
}

// 選單要打開才量得到列尾開關:story 的 play 會打開它;1.5 秒內沒開(play 沒跑)才按觸發鈕 —— 開著時再按會把它關掉。
// 等到「開著的選單裡的開關」本身出現、選單的開啟動畫停下(scale 會讓中線偏),等不到 = 儀器失效
async function openMenu(p, name, storyId) {
  const OPEN = '[role="menu"][data-state="open"]'
  try {
    const opened = await p.waitForSelector(OPEN, { timeout: 1500 }).then(() => true, () => false)
    if (!opened) await p.locator('#storybook-root').getByRole('button', { name }).click({ timeout: 15_000 })
    await p.locator(`${OPEN} [role="menuitemcheckbox"] button[role="switch"]`).first().waitFor({ state: 'attached', timeout: 15_000 })
    await p.waitForFunction((sel) => { const m = document.querySelector(sel); return !!m && m.getAnimations({ subtree: true }).length === 0 }, OPEN, { timeout: 15_000, polling: 'raf' })
  } catch (error) {
    throw new StoryRenderInstrumentError({ storyId, kind: 'open-menu', reason: `打開「${name}」選單後等不到開著的選單與列尾開關(${String(error?.message ?? error).split('\n')[0]})` })
  }
}

async function runPages(page, sv, sabotage) {
  const rows = []
  const instrument = []
  let spun = 0
  for (const theme of THEMES) for (const density of DENSITIES) for (const t of sabotage?.only ? TARGETS.filter((x) => sabotage.only in x.min) : TARGETS) {
    const kinds = Object.keys(t.min)
    const url = `${sv.origin}/iframe.html?id=${encodeURIComponent(t.id)}&viewMode=story&globals=${encodeURIComponent(`theme:${theme};density:${density}`)}`
    let res
    try {
      res = await openStory(page, url, {
        settleFrames: 10,
        notFound: sv.notFound,
        // 等「要量的那個東西本身」出現(M32 第四題),不靠固定睡眠
        waitFor: ([sel, text]) => [...document.querySelectorAll(sel)].some((e) => !text || e.textContent.trim().startsWith(text)),
        waitForArg: t.waitFor ?? WAIT_FOR[kinds[0]],
        beforeSettle: t.openToast || t.openMenu || sabotage?.css ? async (p) => {
          if (t.openToast) await openToast(p, t.openToast, t.id)
          if (t.openMenu) await openMenu(p, t.openMenu, t.id)
          if (sabotage?.css) await p.addStyleTag({ content: sabotage.css })
        } : null,
        probe: measurePage,
        probeArg: { kinds, sabotage: sabotage?.page ?? null, threshold: PREFIX_THRESHOLD_PX },
      })
    } catch (error) {
      if (!(error instanceof StoryRenderInstrumentError)) throw error
      instrument.push(`${t.id}(${theme} / ${density}):${error.message}`)
      continue
    }
    const m = res.probe
    spun += m.spun
    if (m.density !== density || m.theme !== theme) instrument.push(`${t.id}:全域沒有套上(要 ${theme}/${density},讀回 ${m.theme}/${m.density})`)
    for (const e of m.errors) instrument.push(`${t.id}(${density}):${e}`)
    for (const kind of kinds) {
      const n = m.out.filter((p) => p.kind === kind).length
      if (n < t.min[kind]) instrument.push(`${t.id}(${theme} / ${density}):${KIND_NAME[kind]} 只量到 ${n} 個(下限 ${t.min[kind]})`)
    }
    for (const p of m.out) {
      const j = judgeProbe(p)
      if (j.instrument) instrument.push(`${label(t, p, density, theme)}:${j.why}`)
      rows.push({ ...p, story: t.id, density, theme, ok: j.ok, why: j.why, label: label(t, p, density, theme) })
    }
  }
  return { rows, instrument, spun }
}

// ── selftest (a):判定函式吃實測數字(2026-10-27,a6390356 建置,md 標準 / 寬鬆;sga-W 全庫掃描與本閘第一版)──
const JUDGE_TABLE = [
  ['SidebarGroupAction md 標準(修前)', { delta: -8, lineVsGlyph: 0.59 }, false],
  ['SidebarGroupAction md 寬鬆(修前)', { delta: -10, lineVsGlyph: 0.59 }, false],
  ['SidebarGroupAction sm 標準(修前推算 −(28 − 16) ÷ 2)', { delta: -6, lineVsGlyph: 0.59 }, false],
  ['Switch 帶標籤(修前,外層 16/24)', { delta: 1.5, lineVsGlyph: 0.4 }, false],
  ['手刻 items-center 示範列(修前)', { delta: 7.8, lineVsGlyph: 0.3 }, false],
  ['可收合箭頭(現況)', { delta: 0, lineVsGlyph: 0.59 }, true],
  ['字型誤差內', { delta: 0.6, lineVsGlyph: 0.6 }, true],
  ['第一行不在盒頂(算法不適用)', { delta: 0, lineVsGlyph: 9 }, false],
  // Alert / Toast(2026-11-04 n1;delta 取研究 notice-alignment/measure.md 第六節對照組實測,lineVsGlyph 取本閘在 108a736f 建置的實測 0)
  ['Alert / Toast 圖示、動作鈕、×(現況,多行)', { delta: 0, lineVsGlyph: 0 }, true],
  ['Notice 打回手刻 items-center(研究對照組 C1,標題 + 一行說明)', { delta: 11.5, lineVsGlyph: 0 }, false],
  ['× 往下推 2px(研究對照組 C2)', { delta: 2, lineVsGlyph: 0 }, false],
]

// ── selftest (b)(c):頁面破壞 ──
const SWITCH_OUTER_CSS = '#storybook-root :has(label button[role="switch"]){font-size:16px!important;line-height:24px!important}'
const PAGE_SABOTAGE = [
  ['群組動作打回 2026-10-27 前的寫法(absolute top:8px,掛在群組盒上)', {
    css: '[data-sidebar="group-action"]{position:absolute!important;top:8px!important;right:var(--layout-space-loose)!important}',
  }, (res) => {
    const ga = res.rows.filter((r) => r.kind === 'group-action')
    const others = res.rows.filter((r) => r.kind !== 'group-action')
    return ga.length > 0 && ga.every((r) => !r.ok) && others.every((r) => r.ok)
  }],
  // 每一處都要紅,而且量到的位移必須正好是 3(±0.25):只看「紅」的話,3·cos θ 落在 1–3 之間照樣紅,看不出量具在某些角度失靈;
  // 另要求確實有轉圈被停在四分之一圈(ProgressBar 原則頁的列首轉圈),否則「旋轉中的圖示」這一面沒有被驗到
  ['每一個被量的控件往下推 3px(轉圈停在四分之一圈)', { page: 'shift' }, (res, base) => res.spun > 0 && res.rows.length > 0 && res.rows.length === base.rows.length
    && res.rows.every((r, i) => !r.ok && r.label === base.rows[i].label && Math.abs(r.delta - base.rows[i].delta - 3) <= 0.25)],
  // 開關帶標籤:外層字級跟標籤不同(16/24)時,1lh 要取標籤那一行。範例的外層剛好都是 14/21,元件拿掉自己設字級的那一行也照綠(BL-980)——
  // 所以先把外層換成 16/24:現在的元件每一處照綠;再讓那一列跟著外層(= 拿掉那一行)→ 每一處紅、往下 1.5px
  ['外層字級 16/24:開關帶標籤照樣對齊', { css: SWITCH_OUTER_CSS, only: 'switch-label' }, (res) => res.rows.length >= 6 && res.rows.every((r) => r.ok)],
  ['外層字級 16/24,而且那一列不設自己的字級(拿掉 switch.tsx 的那一行)', {
    css: `${SWITCH_OUTER_CSS} #storybook-root label:has(button[role="switch"]){font-size:16px!important;line-height:24px!important}`, only: 'switch-label',
  }, (res) => res.rows.length >= 6 && res.rows.every((r) => !r.ok && Math.abs(r.delta - 1.5) <= 0.5)],
  // 多行通知的每一處都要紅、而且往下(≥ 5px;標題 + 一行說明實測 +11.5);單行通知與其他東西照舊綠 —— 只看「有紅」的話,把整頁弄壞也會過
  ['Notice 打回置中(外框 items-center、圖示槽 / 右側槽不再是一行高)', { page: 'notice-center' }, (res, base) => {
    const multi = (i) => base.rows[i].kind.startsWith('notice-') && base.rows[i].lines >= 2
    return base.rows.some((_, i) => multi(i)) && res.rows.length === base.rows.length
      && res.rows.every((r, i) => r.label === base.rows[i].label && (multi(i) ? !r.ok && r.delta >= 5 : r.ok))
  }, (res, base) => res.rows.map((r, i) => ({ r, moved: base.rows[i] ? Math.round((r.delta - base.rows[i].delta) * 100) / 100 : null }))
    .filter(({ r }, i) => (base.rows[i]?.kind.startsWith('notice-') && base.rows[i].lines >= 2) ? (r.ok || r.delta < 5) : !r.ok)],
]

// ══ 水平段:列的右端後綴與內容的最小距離(2026-11-29 user;row-suffix.spec.md「列的右端後綴與內容的最小距離」)══
// 保證:Family 1 / 2 的列,推到列最右端的後綴與內容之間的最小距離 B = 該列自己的右內距 A;欄位控件(Family 4)的值 → 下拉箭頭仍是 8。
// 寬度跟內容的選單(DropdownMenu「開關項」)另量最長那一列:字尾到開關 = A(menu-longest,印選單寬)。
// 量法(幾何,不讀 class、不看是不是 ItemSuffix —— M37):
//   B = 後綴內容框左緣 − 內容最多能走到的右緣。內容右緣 = 後綴前一個兄弟元素的盒右緣(內容是 flex-1,盒右緣就是字最多能到的地方);
//       沒有元素兄弟(群組標題是純文字)= 後綴盒左緣 − 列的 column-gap;絕對定位的列尾動作(Sidebar)= 列鈕內容框右緣(右內距讓出之後)。
//   A = 列的內距框右緣 − 最右一個後綴的內容框右緣(= 列的右內距,實際量到的,不是讀變數)。
//       列自己給 0、右邊的留白由外面的面板 / 對話框給時(頁面列表放在已經有左右留白的容器裡,item-anatomy.spec.md 頁面列表 padding-x),
//       從列往上找第一個有右內距的祖先量 —— 使用者看到的右邊留白就是那一段。
// 紅:|B − A| > 0.5(欄位:|B − 8| > 0.5)。修前:選單開關列 B 8 / A 12(R154-MENU 交接給的修前實量:選單寬 182、「自動翻譯訊息」到開關 8;
// 本閘沒有在修前建置上跑過,修前的形狀由對照組 (f) 在頁面上重現)。修後實測:同一列 12、選單寬 186。
// 頁面列表列(以 slot 零件組,列距 gap-3 = 12,2026-12-10 BL-371 加):修前在 0a4db65d 的建置上跑過 —— 不傳 rowPaddingEnd 的列 B 12 / A 16(標準)、
// 12 / 24(寬鬆),全部紅;修後 16 / 16、24 / 24。
// 頁面列表的行尾(ItemContent 的 labelLineEndContent / descriptionLineEndContent,2026-12-10 BL-402):行尾是那一列最右端的東西(沒有列尾)時
// 同一條規則;行尾的盒是 ml-auto 推到行尾,名字短時中間的空白被 ml-auto 吃掉 —— B 扣掉 computed margin-left(實際用掉的像素)= 名字長到吃完空白時的距離。
// 修前(861bae20 之前 rowPaddingEnd="1rem",協調者手量):寬鬆密度 B 16 / A 24,標準 16 / 16;這支閘當時只量 ItemSuffix,行尾不在量測裡、照綠。
// 對照組(--selftest):(e) 判定表;(f) 頁面上把每一顆右端後綴打回修前(補的內距歸零、Sidebar 列鈕讓出的量扣回 gap 8),欄位箭頭多推 4px
//   → 每一處都必須紅,右端後綴量到的 B 必須回到該列的列距(gap-2 的列 8、頁面列表 12、行尾所在那一行 8)、欄位必須是 12(證明每條量測路徑都活著);
//   (o) 頁面上把行尾打回 rowPaddingEnd="1rem"(rowEndSuffixStyle 產生的同一個值)→ 正確右內距不是 16 的每一處行尾紅在 16
//       (頁面列表:寬鬆密度 24;MenuItem「跳到對話」:右內距 12 的標準密度),右內距剛好 16 的行尾與其他種類照綠。
const H_TOL = 0.5
const FIELD_GAP = 8 // 欄位控件值 → 箭頭 = field-wrapper 的 gap-2(不走這條規則)
const H_TARGETS = [
  { id: 'design-system-components-dropdownmenu-展示--switch-items', min: { 'menu-row-end': 2, 'menu-longest': 1 }, waitFor: ['button', '行動 App 改版'], openMenu: '行動 App 改版' },
  { id: 'design-system-components-sidebar-展示--mixed-content', min: { 'sidebar-group-suffix': 1, 'sidebar-inline-actions': 1 }, waitFor: ['[data-sidebar="menu-inline-actions"]'] },
  { id: 'design-system-components-sidebar-展示--action-hover-state', min: { 'sidebar-menu-action': 1 }, waitFor: ['[data-sidebar="menu-action"]'] },
  { id: 'design-system-components-treeview-展示--row-actions', min: { 'tree-row-end': 3 }, waitFor: ['[data-tree-actions]'] },
  { id: 'design-system-components-treeview-展示--step-navigation-contract', min: { 'tree-row-end': 1 }, waitFor: ['[data-tree-status]'] },
  { id: 'design-system-components-fileitem-展示--rich', min: { 'fileitem-suffix': 1 }, waitFor: ['[class*="group/row"]'] },
  { id: 'design-system-components-alert-展示--corner-action-group', min: { 'notice-suffix-h': 1 }, waitFor: ['[data-dismiss]'] },
  { id: 'design-system-components-select-展示--modes', min: { 'field-chevron': 1 }, waitFor: ['svg.lucide-chevron-down'] },
  // 頁面列表列(以 slot 零件組;列距 gap-3 = 12,不是 8 —— BL-371):「列後面的三個位置」第二段成員名單(列給 0、面板給 loose)、
  // 分享名單(列給 0、對話框主體給 loose;test-only 的開啟狀態,對話框渲染在 #storybook-root 外)、「圖示什麼時候要淡」的 ListItem 模擬(列自己給左右 loose)
  { id: 'design-system-patterns-item-anatomy--row-end-positions', min: { 'list-row-end': 4 }, scope: 'ul[aria-label="專案成員"]', waitFor: ['ul[aria-label="專案成員"] [data-collection-remove]'] },
  { id: 'design-system-patterns-item-anatomy--row-removal-focus-open', min: { 'list-row-end': 4 }, scope: '[role="dialog"]', waitFor: ['[role="dialog"] [data-member-role]'] },
  { id: 'design-system-patterns-item-anatomy--icon-colors-and-presets', min: { 'list-row-end': 2 }, waitFor: ['span[data-item-slot="row-end"]'] },
  // 頁面列表的行尾(ItemContent 的 labelLineEndContent / descriptionLineEndContent,BL-402 2026-12-10):「列後面的三個位置」第三段對話 / 通知面板 ——
  // 行尾就是那一列最右端的東西(通知沒有列尾;對話滑過才出現「更多」,出現時行尾藏起 → rest:不先滑過,在行尾看得見的時候量),列給 0、面板給 loose;行尾與字的最小距離 = 面板的右內距(row-suffix.spec.md「列的右端後綴與內容的最小距離」)。
  // 對話 4 列 × 時間 + 2 列未讀數、通知 3 列 × 時間與更多操作(兩樣在同一個行尾盒裡,量一次)
  { id: 'design-system-patterns-item-anatomy--row-end-positions', min: { 'list-line-end': 6 }, rest: true, scope: 'ul[aria-label="最近的對話"]', waitFor: ['ul[aria-label="最近的對話"] [data-item-slot="label-line-end"]'] },
  { id: 'design-system-patterns-item-anatomy--row-end-positions', min: { 'list-line-end': 3 }, scope: 'ul[aria-label="通知"]', waitFor: ['ul[aria-label="通知"] [data-item-slot="label-line-end"]'] },
  // MenuItem 的行尾(BL-370):Command「跳到對話」五列 × 時間 + 三列未讀數,沒有列尾 → 行尾是最右端,與字的最小距離 = MenuItem 的右內距
  //(有第二行行尾的列,時間由 ItemContent 排;沒有的列,時間照舊住 MenuItem 的後綴容器 —— 兩條路都量)
  { id: 'design-system-internal-command-展示--conversation-switcher', min: { 'list-line-end': 8 }, waitFor: ['[data-item-slot="description-line-end"]'] },
]
const H_KIND_NAME = {
  'menu-row-end': '選單列尾開關(MenuItem 後綴)',
  'menu-longest': '選單最長一列的字尾 → 開關',
  'sidebar-group-suffix': 'Sidebar 群組標題列尾槽',
  'sidebar-inline-actions': 'SidebarMenuButton 列尾 inlineActions',
  'sidebar-menu-action': 'SidebarMenuAction',
  'tree-row-end': 'TreeView 列尾(結果格或動作格)',
  'fileitem-suffix': 'FileItem 列尾',
  'notice-suffix-h': 'Alert 右側操作區',
  'field-chevron': '欄位控件值 → 下拉箭頭(應維持 8)',
  'list-row-end': '頁面列表列尾(列距 12)',
  'list-line-end': '頁面列表行尾(ItemContent 行尾)',
}

/** 頁面端:量每一顆右端後綴的 A / B。sabotage:'revert' = 量 A 之後把後綴打回修前再量 B(對照組 f)。
 *  `list: true` = 只回每一列要滑過的那一點(不量);`only: { kind, index }` = 只量那一列(呼叫端先滑過它)。
 *  為什麼要先滑過(2026-12-03,BL-221):滑過才出現的列尾後綴收起時不佔位(寬 0),規則「後綴與內容的最小距離 = 列右內距」
 *  說的是後綴**出現時**的距離 —— 使用者看得到它的那一刻;收起時量到的是被裁掉的那一顆(「後綴沒有寬度」)。 */
function measureHorizontal({ kinds, sabotage, fieldGap, list = false, only = null, scope = null }) {
  const out = []
  const errors = []
  const r2 = (n) => Math.round(n * 100) / 100
  const px = (el, prop) => parseFloat(getComputedStyle(el)[prop]) || 0
  const contentBox = (el) => {
    const r = el.getBoundingClientRect()
    return { left: r.left + px(el, 'borderLeftWidth') + px(el, 'paddingLeft'), right: r.right - px(el, 'borderRightWidth') - px(el, 'paddingRight') }
  }
  const flow = (S) => () => (S.previousElementSibling ? S.previousElementSibling.getBoundingClientRect().right : S.getBoundingClientRect().left - px(S.parentElement, 'columnGap'))
  const abs = (btn) => () => contentBox(btn).right
  // 列給 0、右邊的留白由外面給:從列往上找第一個有右內距的元素(找不到 = null,記成儀器失效)
  const paddedAncestor = (el) => {
    for (let e = el, i = 0; e && i < 8; e = e.parentElement, i++) if (px(e, 'paddingRight') > 0) return e
    return null
  }
  const OPEN_MENU = '[role="menu"][data-state="open"]'
  const SUFFIX_BOX = '[class*="ml-auto"][class~="line-slot"]' // 列尾格 = 一行高格子(styles/base.css line-slot)+ ml-auto
  // 選單列的開關 → 它所在的後綴容器(MenuItem 標的 data-item-slot)。不用 sw.parentElement:停用的列,開關外面多一層只管變淡的 span
  //(Menu/disabled-parts.tsx;2026-12-22 run 51036597044 量到那一層,它前面沒有兄弟元素 → 整支閘丟例外)
  const menuSuffix = (sw) => sw.closest('[data-item-slot="row-end"], [data-item-slot="label-line-end"]')
  const menuSwitches = () => [...document.querySelectorAll(`${OPEN_MENU} [role="menuitemcheckbox"] button[role="switch"]`)].filter((sw) => {
    if (menuSuffix(sw)) return true
    errors.push('選單列的開關不在任何後綴容器裡(data-item-slot 改名了?)')
    return false
  })
  const FIND = {
    'menu-row-end': () => menuSwitches().map(menuSuffix).map((S) => ({ S, row: S.parentElement, contentRight: flow(S) })),
    'sidebar-group-suffix': () => [...document.querySelectorAll('[data-sidebar="group-label-suffix"]')].filter((S) => S.getBoundingClientRect().width > 0)
      .map((S) => ({ S, row: S.closest('[data-sidebar="group-label"]'), contentRight: flow(S) })),
    'sidebar-inline-actions': () => [...document.querySelectorAll('[data-sidebar="menu-inline-actions"]')]
      .map((S) => ({ S, row: S.parentElement, btn: S.parentElement.querySelector('[data-sidebar="menu-button"]') })).map((o) => ({ ...o, contentRight: abs(o.btn) })),
    'sidebar-menu-action': () => [...document.querySelectorAll('[data-sidebar="menu-action"]')]
      .map((S) => ({ S, row: S.parentElement, btn: S.parentElement.querySelector('[data-sidebar="menu-button"]') })).map((o) => ({ ...o, contentRight: abs(o.btn) })),
    // 樹的列尾:有結果格時它是最左那一格、動作格在它右邊(兩者之間 gap-2);A 量到最右那一格
    'tree-row-end': () => [...document.querySelectorAll('[role="row"]')].map((row) => {
      const st = row.querySelector('[data-tree-status]')
      const act = row.querySelector('[data-tree-actions]')
      const S = st ?? act
      return S ? { S, last: act ?? st, row, contentRight: flow(S) } : null
    }).filter(Boolean),
    'fileitem-suffix': () => [...document.querySelectorAll('[class*="group/row"]')].map((row) => {
      const S = row.querySelector(SUFFIX_BOX)
      return S ? { S, row, contentRight: flow(S) } : null
    }).filter(Boolean),
    'notice-suffix-h': () => [...new Set([...document.querySelectorAll('[data-dismiss]')].map((b) => b.parentElement))]
      .map((S) => ({ S, row: S.parentElement, contentRight: flow(S) })),
    'field-chevron': () => [...new Set([...document.querySelectorAll('svg.lucide-chevron-down')].map((s) => s.closest(SUFFIX_BOX)).filter((S) => S && S.previousElementSibling))]
      .map((S) => ({ S, row: S.parentElement, contentRight: flow(S), field: true })),
    // 頁面列表列(以 slot 零件組,BL-371):列尾 = 列的直屬子項 ItemSuffix(span[data-item-slot="row-end"];MenuItem 自有的後綴容器是 div,不在這一種)
    'list-row-end': () => [...document.querySelectorAll(`${scope ? `${scope} ` : ''}span[data-item-slot="row-end"]`)]
      .map((S) => ({ S, row: S.parentElement, edge: paddedAncestor(S.parentElement), contentRight: flow(S) })),
    // 頁面列表的行尾(BL-402):ItemContent 那一行(名字行 / 說明行)最右的 span[data-item-slot$="line-end"](ml-auto 推到行尾)。
    // 名字行的名字不撐滿(短名字時中間是 ml-auto 吃掉的空白):最小距離 = 盒距扣掉 ml-auto 吃掉的那段(computed margin-left 是實際用掉的像素)
    // —— 名字長到把空白吃完時的距離;說明行的說明是 flex-1,ml-auto 為 0,扣了也一樣。
    'list-line-end': () => [...document.querySelectorAll(`${scope ? `${scope} ` : ''}[data-item-slot$="line-end"]`)]
      .map((S) => ({ S, row: S.closest('li') ?? S.parentElement, edge: paddedAncestor(S.parentElement), contentRight: flow(S), freeSpace: true })),
  }
  const points = []
  for (const kind of kinds.filter((k) => k !== 'menu-longest')) {
    let index = -1
    for (const o of FIND[kind]()) {
      index++
      if (only && (only.kind !== kind || only.index !== index)) continue
      if (!o.row || (o.btn === null)) { errors.push(`${kind}:找不到列 / 列鈕`); continue }
      if (o.edge === null) { errors.push(`${kind}:列和它外面 8 層都沒有右內距(找不到右邊的留白)`); continue }
      if (list) {
        // 滑過的點:列左緣往內 4px、垂直置中(落在列的內容上,不落在後綴上)
        const rr = o.row.getBoundingClientRect()
        points.push({ kind, index, x: rr.left + 4, y: rr.top + rr.height / 2 })
        continue
      }
      const last = o.last ?? o.S
      const edge = o.edge ?? o.row
      const A = r2(edge.getBoundingClientRect().right - px(edge, 'borderRightWidth') - contentBox(last).right)
      // 對照組 (f) 打回修前之後 B 該回到的值:欄位 8 + 4;Sidebar 列鈕讓出的量扣回 gap 8;其餘 = 後綴所在那一列的列距(補的內距歸零,只剩列的 gap)
      const revertTo = o.field ? fieldGap + 4 : o.btn ? 8 : r2(px(o.S.parentElement, 'columnGap'))
      if (sabotage === 'line-end-1rem' && kind === 'list-line-end') {
        // 對照組 (o):行尾打回 861bae20 之前的寫法 rowPaddingEnd="1rem"(rowEndSuffixStyle 產生的同一個值:1rem − 列距 0.5rem)
        o.S.style.setProperty('padding-inline-start', 'calc(1rem - 0.5rem)', 'important')
        void o.S.offsetWidth
      }
      if (sabotage === 'revert') {
        // 打回修前:右端後綴補的內距歸零(與內容只剩列的 gap 8);絕對定位的列尾動作,列鈕讓出的量扣回 gap 8;欄位箭頭多推 4px
        if (o.field) o.S.style.setProperty('padding-inline-start', '4px', 'important')
        else if (o.btn) o.btn.style.setProperty('padding-right', `${px(o.btn, 'paddingRight') - (A - 8)}px`, 'important')
        else {
          o.S.style.setProperty('padding-inline-start', '0px', 'important')
          // 滑過才出現的後綴(BL-221 起)把補的那段寫在 margin-inline-start(收起時盒子才真的寬 0;item-anatomy hoverRevealSuffixStyle):一起歸零
          if (o.S.hasAttribute('data-hover-reveal')) o.S.style.setProperty('margin-inline-start', '0px', 'important')
        }
        void o.S.offsetWidth
      }
      const B = r2(contentBox(o.S).left - o.contentRight() - (o.freeSpace ? px(o.S, 'marginLeft') : 0))
      if (!(contentBox(o.S).right > contentBox(o.S).left)) { errors.push(`${kind}:後綴沒有寬度`); continue }
      out.push({ kind, A: o.field ? fieldGap : A, B, revertTo, field: !!o.field, text: (o.row.textContent || '').trim().slice(0, 14) })
    }
  }
  if (list) return { points, errors, density: document.documentElement.dataset.density ?? null }
  // 寬度跟內容的選單:最長那一列的字尾 → 開關 = A(量字形,不是盒)
  if (kinds.includes('menu-longest')) {
    const menu = document.querySelector(OPEN_MENU)
    const rows = menuSwitches().map((sw) => {
      const S = menuSuffix(sw)
      const content = S.previousElementSibling
      let textRight = -Infinity
      const w = document.createTreeWalker(content, NodeFilter.SHOW_TEXT)
      for (let t = w.nextNode(); t; t = w.nextNode()) {
        if (!t.textContent.trim()) continue
        const rg = document.createRange(); rg.selectNodeContents(t)
        for (const rc of rg.getClientRects()) textRight = Math.max(textRight, rc.right)
      }
      return { S, row: S.parentElement, gap: contentBox(S).left - textRight, A: S.parentElement.getBoundingClientRect().right - contentBox(S).right, text: content.textContent.trim().slice(0, 14) }
    })
    if (rows.length && menu) {
      const m = rows.reduce((a, b) => (b.gap < a.gap ? b : a))
      // 選單停在自己的最小寬時,最長那一列的字比最小寬短 → 字尾到開關 > A 是對的(規則是「最小距離」);只有寬度由內容撐出來時才要剛好 = A。
      // 2026-11-29 CI(Linux 字型較窄):選單寬 180 = 最小寬,字尾 → 開關 42,被誤判紅;mac 字寬撐到 186 才剛好 12。
      // 量「是不是被最小寬撐住」:暫時把最小寬拿掉量自然寬,再還原(最小寬是 max(180px, 觸發寬) 這種式子,讀 computed 值拿不到數字)。
      const width = menu.getBoundingClientRect().width
      const prevMin = menu.style.minWidth
      menu.style.minWidth = '0px'
      const natural = menu.getBoundingClientRect().width
      menu.style.minWidth = prevMin
      out.push({ kind: 'menu-longest', A: r2(m.A), B: r2(m.gap), field: false, text: m.text, menuWidth: r2(width), menuNaturalWidth: r2(natural), menuAtMinWidth: natural < width - 0.5 })
    }
  }
  return { out, errors, density: document.documentElement.dataset.density ?? null }
}

/** 判定(純函式):右端後綴 |B − A| ≤ tol;欄位控件 |B − 8| ≤ tol;A 小於 8 = 量具抓錯列(儀器失效) */
export function judgeHorizontal(p, tol = H_TOL) {
  if (p.field) return Math.abs(p.B - FIELD_GAP) <= tol ? { ok: true, why: `值 → 箭頭 ${p.B}` } : { ok: false, why: `值 → 箭頭 ${p.B}px,應維持 ${FIELD_GAP}` }
  if (p.A < 8) return { ok: false, instrument: true, why: `量到的右內距 ${p.A}px < 8 —— 抓到的不是列` }
  if (p.kind === 'menu-longest' && p.menuAtMinWidth) {
    return p.B >= p.A - tol ? { ok: true, why: `選單被最小寬撐到 ${p.menuWidth}(內容只要 ${p.menuNaturalWidth}):內容 → 後綴 ${p.B} ≥ 右內距 ${p.A}` } : { ok: false, why: `選單被最小寬撐到 ${p.menuWidth}:內容 → 後綴 ${p.B}px < 右內距 ${p.A}px` }
  }
  return Math.abs(p.B - p.A) <= tol ? { ok: true, why: `內容 → 後綴 ${p.B} = 右內距 ${p.A}` } : { ok: false, why: `內容 → 後綴 ${p.B}px ≠ 右內距 ${p.A}px` }
}
const H_JUDGE_TABLE = [
  ['選單開關列(修前:gap 8,右內距 12)', { B: 8, A: 12 }, false],
  ['選單開關列(修後)', { B: 12, A: 12 }, true],
  ['選單寬由內容撐出(mac 186)、最長列 8 —— 仍紅', { kind: 'menu-longest', B: 8, A: 12, menuWidth: 186, menuNaturalWidth: 186, menuAtMinWidth: false }, false],
  ['選單寬由內容撐出、最長列 42 ≠ 12 —— 紅(內容撐寬時要剛好)', { kind: 'menu-longest', B: 42, A: 12, menuWidth: 186, menuNaturalWidth: 186, menuAtMinWidth: false }, false],
  ['選單被最小寬撐到 180(Linux 字窄,內容只要 150)、最長列 42 ≥ 12 —— 綠', { kind: 'menu-longest', B: 42, A: 12, menuWidth: 180, menuNaturalWidth: 150, menuAtMinWidth: true }, true],
  ['選單被最小寬撐到 180、最長列 8 < 12 —— 紅', { kind: 'menu-longest', B: 8, A: 12, menuWidth: 180, menuNaturalWidth: 150, menuAtMinWidth: true }, false],
  ['Sidebar 寬鬆密度(loose 24)', { B: 24, A: 24 }, true],
  ['Sidebar 列尾動作(修前 pr-8,寬鬆:字跑到動作底下)', { B: -8, A: 24 }, false],
  ['欄位值 → 箭頭 8', { B: 8, A: 12, field: true }, true],
  ['欄位誤套右端後綴規則(12)', { B: 12, A: 12, field: true }, false],
  ['抓錯列(右內距 0)', { B: 0, A: 0 }, false],
  // 頁面列表列(列距 gap-3 = 12、右內距 16;BL-371 修前在 0a4db65d 建置上量到的兩種寫法)
  ['頁面列表列:不傳 rowPaddingEnd,只有列距 12', { B: 12, A: 16 }, false],
  ['頁面列表列:傳 rowPaddingEnd="1rem"、補的是「右內距 − 8」→ 20', { B: 20, A: 16 }, false],
  ['頁面列表列:補「右內距 − 列距」→ 16', { B: 16, A: 16 }, true],
  // 頁面列表的行尾(BL-402;面板右內距 = loose,標準 16 / 寬鬆 24)
  ['頁面列表行尾:rowPaddingEnd 寫死 1rem、寬鬆密度面板 24(861bae20 修前)', { kind: 'list-line-end', B: 16, A: 24 }, false],
  ['頁面列表行尾:rowPaddingEnd 寫死 1rem、標準密度面板 16(修前也剛好相等)', { kind: 'list-line-end', B: 16, A: 16 }, true],
  ['頁面列表行尾:不傳 rowPaddingEnd,只剩那一行的列距 8', { kind: 'list-line-end', B: 8, A: 16 }, false],
  ['頁面列表行尾:rowPaddingEnd = 面板的 loose(寬鬆 24)', { kind: 'list-line-end', B: 24, A: 24 }, true],
]

async function runHorizontal(page, sv, sabotage) {
  const rows = []
  const instrument = []
  for (const density of DENSITIES) for (const t of H_TARGETS) {
    const kinds = Object.keys(t.min)
    const url = `${sv.origin}/iframe.html?id=${encodeURIComponent(t.id)}&viewMode=story&globals=${encodeURIComponent(`theme:light;density:${density}`)}`
    let res
    try {
      res = await openStory(page, url, {
        settleFrames: 10,
        notFound: sv.notFound,
        waitFor: ([sel, text]) => [...document.querySelectorAll(sel)].some((e) => !text || e.textContent.trim().startsWith(text)),
        waitForArg: t.waitFor,
        beforeSettle: t.openMenu ? async (p) => { await openMenu(p, t.openMenu, t.id) } : null,
        probe: measureHorizontal,
        probeArg: { kinds, sabotage, fieldGap: FIELD_GAP, list: true, scope: t.scope ?? null },
      })
    } catch (error) {
      if (!(error instanceof StoryRenderInstrumentError)) throw error
      instrument.push(`${t.id}(${density}):${error.message}`)
      continue
    }
    // 逐列:先滑過那一列、等兩格畫面(滑過才出現的後綴展開),再只量那一列(measureHorizontal 檔頭「為什麼要先滑過」)
    const m = { out: [], errors: [...res.probe.errors], density: res.probe.density }
    for (const pt of res.probe.points) {
      if (!t.rest) await page.mouse.move(pt.x, pt.y)
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
      const one = await page.evaluate(measureHorizontal, { kinds: [pt.kind], sabotage, fieldGap: FIELD_GAP, only: { kind: pt.kind, index: pt.index }, scope: t.scope ?? null })
      m.out.push(...one.out)
      m.errors.push(...one.errors)
    }
    if (kinds.includes('menu-longest')) {
      const one = await page.evaluate(measureHorizontal, { kinds: ['menu-longest'], sabotage, fieldGap: FIELD_GAP })
      m.out.push(...one.out)
      m.errors.push(...one.errors)
    }
    await page.mouse.move(0, 0)
    if (m.density !== density) instrument.push(`${t.id}:密度沒有套上(要 ${density},讀回 ${m.density})`)
    for (const e of m.errors) instrument.push(`${t.id}(${density}):${e}`)
    for (const kind of kinds) {
      const n = m.out.filter((p) => p.kind === kind).length
      if (n < t.min[kind]) instrument.push(`${t.id}(${density}):${H_KIND_NAME[kind]} 只量到 ${n} 個(下限 ${t.min[kind]})`)
    }
    for (const p of m.out) {
      const j = judgeHorizontal(p)
      const lbl = `${H_KIND_NAME[p.kind]}「${p.text}」密度=${density === 'md' ? '標準' : '寬鬆'}${p.menuWidth ? ` 選單寬 ${p.menuWidth}` : ''} @ ${t.id.replace('design-system-', '')}`
      if (j.instrument) instrument.push(`${lbl}:${j.why}`)
      rows.push({ ...p, ok: j.ok, why: j.why, label: lbl })
    }
  }
  return { rows, instrument }
}

// ══ 前綴段:列首大頭像對齊「label + 說明」文字塊中心(2026-12-09;item-anatomy.spec.md「24px 閾值對齊規則」公式表 prefix 那三列)══
// 保證:列首頭像 > 24px 且同一列有說明 → 頭像中線 = label 第一行行盒上緣到說明第一行行盒下緣的中點(= 公式「1lh + gap + 說明一行」的中心);
//       ≤ 24px 或沒有說明 → 頭像中線 = 第一行中線。以 slot 零件組的列(ItemAvatar mode="block" + ItemContent,閱讀式)、MenuItem(掃描式)、
//       SelectionItem(閱讀式)都量,兩種密度。
// 出處:user 2026-12-09 看了「列尾移除後的焦點」的截圖後問(逐字)「為何成員的頭像不用可以跟右方兩行文字垂直置中的那種ssot?ssot?」;
//       修前(0.1.0-beta.162 合回點 97482f79)32px 頭像中線 = 名字那一行的中線,兩行字整塊的中線低 11.5px:ItemAvatar mode="block" 只換了尺寸,
//       外面仍是 ItemPrefix 的 h-[1lh];block 公式(itemPrefixAlignVariants)只有 MenuItem 的掃描式那三條,閱讀式列沒有,也沒有任何閘量這個性質。
// 量法(幾何,不讀 class、不看是不是某個 primitive —— M37):頭像 = 每個看得見的 [data-avatar-size](可見圓,avatar.spec.md「外框 = 可見圓」);
//   從它往上找第一個「後面有帶字的兄弟元素」的祖先(= 前綴槽),那個兄弟 = 內容欄(找不到 = 不在列裡的頭像,不量);內容欄裡第一段字 = label,
//   第一段落在 label 下方、另一個區塊盒裡的字 = 說明。行盒上緣 = 字所在區塊盒的內容框上緣;說明第一行下緣 = 說明行盒上緣 + 說明的行高。
//   label 換成兩行以上的列不量(公式只算一行 label;印出略過幾列)。
// 紅:|頭像中線 − 目標中線| > 1px。
// 沒有說明的大頭像列(BL-390,2026-12-10):頭像不超出列(列 = 前綴槽的父元素的外框)—— 同一份名單只用一種頭像,有的列沒說明時,
//   列的上下留白式子要把欄位高換成頭像直徑(--item-row-min-h;MenuItem 內建,自組的列由 ItemAvatar 設)。修前閱讀 md:列高 32、頭像 40 上下各超出 4。
// 同一份名單只用一種頭像(BL-441,2026-12-12;item-anatomy.spec.md「同一份選單 / 名單只用一種頭像」,user 2026-12-10「建議不要混著用吧？？
//   文字左邊起點對不起來不就會變得亂七八糟？」):標了 uniform 的則,同一個名單容器(勾選列群組 role=group / radiogroup、自組名單 ul)裡
//   每一列的頭像大小 = 第一個有說明的列的頭像大小、內容欄左緣(文字起點)= 它的內容欄左緣,差 > 0.5 → 紅。修前勾選列群組沒有登記處:
//   沒有說明的列小頭像 24、有說明的列 32(快速找 md),文字起點錯開 8。名單裡要同時有「有說明」與「沒有說明」的列才算量到(否則儀器失效)。
// 對照組(--selftest):(g) 判定表(修前實量數字必紅);(h) 頁面上把每一個「> 24px + 有說明」頭像的前綴槽打回一行高(= 修前的 h-[1lh])
//   → 那些列每一處都紅、而且都往上(≤ −5px),其他列照綠;(p) 每一列的 --item-row-min-h 歸 0(= BL-390 修前)→ 自組名單 / 勾選列群組閱讀那一份沒有說明的列紅在「超出列」;
//   (r) 換一欄那一則拿掉 ItemAvatar 寫上去的高度(= item-anatomy.tsx 沒有換欄那一段)→ 每一列紅在「對齊盒」,其餘照綠;
//   (q) uniform 名單裡沒有說明的列頭像打回小頭像 24(= BL-441 修前)→ 這些列每一處紅在「只能用一種頭像」,其餘照綠。另:拿修前的建置(--static=<修前建置>)跑主跑,「列尾移除後的焦點」四列成員必須紅
//   (指令與輸出記在 0.1.0-beta.162 交件報告 avatarblock-impl.md);拿掉 CheckboxGroup / RadioGroup 的 RowAvatarScope 的建置跑主跑,勾選列群組沒有說明的列必須紅在
//   「只能用一種頭像」(BL-441,指令與輸出記在 selavatar-impl.md)。
// @value-source: packages/design-system/src/patterns/element-anatomy/item-anatomy.spec.md:594 「> 24px(+ 有 description)」
// 前綴比兩行字高(BL-770;item-anatomy.spec.md「前綴比兩行字高:字對前綴置中」):頭像用 size 換一欄而超過兩行字高的列,前綴與列尾的對齊盒
//   = max(兩行字高, 頭像直徑) —— 兩行字高 = 名字行上緣到說明第一行下緣(量到的那兩行);盒比它矮 = 頭像溢進列的上下留白、列尾對不到同一條線。
const PREFIX_THRESHOLD_PX = 24 // > 24 且有說明才對齊文字塊;≤ 24 或沒有說明 → 第一行
const P_TOL = 1
const U_TOL = 0.5 // 同一份名單:頭像大小、文字起點都在同一個容器裡排出來,沒有字型誤差,只留小數點捨入
const P_TARGETS = [
  // user 截圖的那一則:產品以 slot 零件組的列(2026-12-10 起快速找:ItemAvatar mode="block" 查表 32 + ItemContent 名字 + 職稱 · email)
  // 2026-12-09 起這份清單住在分享對話框裡(「分享名單:角色選擇器與移除確認」按了才開;2026-12-10 前叫「列尾移除後的焦點」)→ 量 test-only 的開啟狀態;對話框渲染在 #storybook-root 外,scope 指它
  { id: 'design-system-patterns-item-anatomy--row-removal-focus-open', min: { block: 4 }, scope: '[role="dialog"]', waitFor: ['[role="dialog"] [data-avatar-size]'] },
  // 聊天列表(名字後面 / 行尾把名字那一行與說明那一行各包成橫排,頭像仍對兩行的中間)
  { id: 'design-system-patterns-item-anatomy--row-end-positions', min: { block: 4 }, waitFor: ['[data-avatar-size]'] },
  // MenuItem(掃描式):頭像 + 說明 / 只有名字(同一則的兩份名單);尺寸對照表 sm / md / lg
  { id: 'design-system-internal-menu-展示--row-content', min: { block: 3, inline: 3 }, waitFor: ['[data-avatar-size]'] },
  { id: 'design-system-internal-menu-設計規格--size-matrix', min: { block: 3, inline: 3 }, waitFor: ['[data-avatar-size]'] },
  // SelectionItem:前綴頭像 + 說明(快速找);尺寸對照表的對齊四格(24px 閾值:小頭像對第一行、快速找與閱讀的大頭像對兩行中心)
  { id: 'design-system-internal-selectioncontrol-展示--option-content', min: { block: 3 }, waitFor: ['[data-avatar-size]'] },
  { id: 'design-system-internal-selectioncontrol-設計規格--size-matrix', min: { block: 2, inline: 1 }, waitFor: ['[data-avatar-size]'] },
  // 自組名單有的列沒有說明(BL-390,test-only):每一列都寫 ItemAvatar mode="block",沒有說明的列 → 對第一行(inline)且頭像不超出列;快速找 / 閱讀各一份
  // uniform(BL-441,前綴段註解「同一份名單只用一種頭像」):同一份名單(ul)頭像一樣大、文字起點同一個 x
  { id: 'design-system-patterns-item-anatomy--mixed-description-rows-probe', min: { block: 4, inline: 4 }, uniform: { selector: 'ul[aria-label^="值班聯絡人"]', groups: 2 }, waitFor: ['ul[aria-label^="值班聯絡人"] [data-avatar-size]'] },
  // 勾選列群組有的列沒有說明(BL-441,test-only):CheckboxGroup(快速找)/ RadioGroup(閱讀)各一份;群組內建 RowAvatarScope →
  // 沒有說明的列也是大頭像、對第一行且不超出列;uniform = 同一個群組頭像一樣大、文字起點同一個 x(拿掉群組登記處 → 沒有說明的列紅在這裡)
  { id: 'design-system-internal-selectioncontrol-展示--mixed-description-groups-probe', min: { block: 4, inline: 4 }, uniform: { selector: '[role="group"], [role="radiogroup"]', groups: 2 }, waitFor: ['[role="radiogroup"] [data-avatar-size]'] },
  // 頭像用 size 換一欄、比兩行字高(BL-770,test-only):前綴與列尾的對齊盒 = max(兩行字高, 頭像直徑),頭像不溢出自己的盒;文字塊中線照 block 那一條量
  { id: 'design-system-patterns-item-anatomy--tall-avatar-rows-probe', min: { block: 2 }, tallBoxes: true, waitFor: ['ul[aria-label="專案負責人"] [data-avatar-size]'] },
]
const P_KIND_NAME = { block: '列首大頭像(> 24px + 說明 → 文字塊中心)', inline: '列首頭像(≤ 24px 或沒有說明 → 第一行中心)' }

/**
 * 頁面端:量每一個列首頭像的中線與目標中線。sabotage:'one-line-slot' = 量之前把「> 24px + 有說明」頭像的前綴槽打回一行高(對照組 h);
 * 'no-row-min' = 每一列的 --item-row-min-h 歸 0(對照組 p);'bare-small-avatar' = uniform 群組裡沒有說明的列頭像打回小頭像 24(對照組 q)。
 * 'no-tall-box' = 拿掉換一欄的頭像寫在前綴 / 內容 / 列尾上的行內高度(對照組 r)。tallBoxes(BL-770)= 這一則的列要量前綴盒與列尾盒的高。
 * uniform(BL-441)= 名單容器的選擇器:同一個容器裡的列頭像一樣大、文字起點(內容欄左緣)同一個 x;基準 = 容器裡第一個有說明的列(沒有就第一列)。
 */
function measurePrefix({ sabotage, threshold, scope, uniform, tallBoxes }) {
  const out = []
  const errors = []
  let skipped = 0
  const r2 = (n) => Math.round(n * 100) / 100
  const px = (el, prop) => parseFloat(getComputedStyle(el)[prop]) || 0
  const SKIP = '.sr-only, [aria-hidden="true"], svg'
  const root = (scope && document.querySelector(scope)) || document.querySelector('#storybook-root') || document.body
  const texts = (el) => {
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (!n.textContent.trim() || n.parentElement.closest(SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
    })
    const a = []
    for (let t = w.nextNode(); t; t = w.nextNode()) a.push(t)
    return a
  }
  const blockOf = (t) => { let b = t.parentElement; while (b && ['inline', 'contents'].includes(getComputedStyle(b).display)) b = b.parentElement; return b }
  const contentTop = (b) => b.getBoundingClientRect().top + px(b, 'borderTopWidth') + px(b, 'paddingTop')
  const contentHeight = (b) => b.getBoundingClientRect().height - px(b, 'borderTopWidth') - px(b, 'paddingTop') - px(b, 'paddingBottom') - px(b, 'borderBottomWidth')
  const rows = []
  for (const A of root.querySelectorAll('[data-avatar-size]')) {
    const ar = A.getBoundingClientRect()
    if (!ar.width || !ar.height || (A.checkVisibility && !A.checkVisibility())) continue
    // 前綴槽 = 從頭像往上第一個「後面有帶字的兄弟元素」的祖先;那個兄弟 = 內容欄
    let slot = A
    let content = null
    for (let i = 0; i < 6 && slot && slot !== root && !content; i++) {
      for (let s = slot.nextElementSibling; s && !content; s = s.nextElementSibling) if (texts(s).length) content = s
      if (!content) slot = slot.parentElement
    }
    if (!content) continue
    const ts = texts(content)
    const b1 = blockOf(ts[0])
    const lh1 = parseFloat(getComputedStyle(b1).lineHeight)
    if (!Number.isFinite(lh1)) { errors.push(`「${ts[0].textContent.trim().slice(0, 12)}」行高讀不到(line-height: normal?)`); continue }
    if (Math.round(contentHeight(b1) / lh1) > 1) { skipped++; continue }
    const b1r = b1.getBoundingClientRect()
    const dt = ts.find((t) => { const b = blockOf(t); return b !== b1 && !b.contains(b1) && !b1.contains(b) && contentTop(b) >= b1r.bottom - 0.5 })
    // uniform 群組 = 頭像往上第一個符合選擇器的祖先(名單容器);群組名 = 它的 aria-label
    const group = uniform ? A.closest(uniform) : null
    rows.push({ A, slot, content, group, row: slot.parentElement, b1, lh1, b2: dt ? blockOf(dt) : null, textKind: content.getAttribute('data-item-text'), label: ts[0].textContent.trim().slice(0, 16) })
  }
  // 對照組 q(BL-441):uniform 群組裡沒有說明的列頭像打回小頭像 24(= 修前:勾選列群組沒有登記處,沒有說明的列各自用小頭像)
  if (sabotage === 'bare-small-avatar') {
    for (const r of rows) if (r.group && !r.b2) { r.A.style.setProperty('width', '24px', 'important'); r.A.style.setProperty('height', '24px', 'important') }
    void root.offsetHeight
  }
  // 對照組 p(BL-390):量之前把每一列的 `--item-row-min-h` 歸 0(= 修前:只有 MenuItem 會設,自組的列沒人設)
  if (sabotage === 'no-row-min') {
    for (const r of rows) r.row?.style.setProperty('--item-row-min-h', '0px', 'important')
    void root.offsetHeight
  }
  const rowEndOf = (r) => { for (let n = r.content.nextElementSibling; n; n = n.nextElementSibling) if (n.getAttribute('data-item-slot') === 'row-end') return n; return null }
  // 對照組 r(BL-770):拿掉換一欄的頭像寫上去的行內高度(前綴、內容、列尾)
  if (sabotage === 'no-tall-box' && tallBoxes) {
    for (const r of rows) for (const el of [r.slot, r.content, rowEndOf(r)]) for (const prop of ['height', 'min-height', 'justify-content']) el?.style.removeProperty(prop)
    void root.offsetHeight
  }
  // 對照組 h:先全部打回、再一起量(打回一列會牽動同一個容器裡其他列的位置)
  if (sabotage === 'one-line-slot') {
    for (const r of rows) if (r.b2 && r.A.getBoundingClientRect().height > threshold) r.slot.style.setProperty('height', '1lh', 'important')
    void root.offsetHeight
  }
  // uniform 基準:每個群組第一個有說明的列(沒有就第一列)的頭像大小與文字起點
  const refOf = new Map()
  for (const r of rows) {
    if (!r.group) continue
    const cur = refOf.get(r.group)
    if (!cur || (!cur.b2 && r.b2)) refOf.set(r.group, r)
  }
  const groupSize = new Map()
  for (const r of rows) if (r.group) groupSize.set(r.group, (groupSize.get(r.group) ?? 0) + 1)
  for (const r of rows) {
    const ar = r.A.getBoundingClientRect()
    const avatarPx = r2(ar.height)
    const kind = r.b2 && avatarPx > threshold ? 'block' : 'inline'
    const ref = r.group ? refOf.get(r.group) : null
    const uni = ref ? {
      group: r.group.getAttribute('aria-label') ?? '(沒有名字的群組)',
      groupRows: groupSize.get(r.group),
      refPx: r2(ref.A.getBoundingClientRect().height),
      sizeDelta: r2(avatarPx - ref.A.getBoundingClientRect().height),
      startDelta: r2(r.content.getBoundingClientRect().left - ref.content.getBoundingClientRect().left),
    } : { group: null }
    const top1 = contentTop(r.b1)
    const target = kind === 'block'
      ? (top1 + contentTop(r.b2) + parseFloat(getComputedStyle(r.b2).lineHeight)) / 2
      : top1 + r.lh1 / 2
    // 前綴比兩行字高(BL-770):期望的對齊盒 = max(兩行字高, 頭像直徑);前綴盒與列尾盒各量一次高
    const twoLines = r.b2 ? contentTop(r.b2) + parseFloat(getComputedStyle(r.b2).lineHeight) - top1 : null
    const rowEnd = tallBoxes ? rowEndOf(r) : null
    const tall = tallBoxes && r.b2 ? { twoLines: r2(twoLines), box: r2(Math.max(twoLines, avatarPx)), prefixH: r2(r.slot.getBoundingClientRect().height), rowEndH: rowEnd ? r2(rowEnd.getBoundingClientRect().height) : null } : null
    // 沒有說明的大頭像列(BL-390):頭像不超出列 —— 列 = 前綴槽的父元素(列的外框);超出量 = 頭像上緣高出列上緣、或下緣低過列下緣的那一段
    const rr = r.row ? r.row.getBoundingClientRect() : null
    const checkFit = !r.b2 && avatarPx > threshold && !!rr
    out.push({ kind, avatarPx, hasDesc: !!r.b2, textKind: r.textKind, text: r.label, avatarC: r2(ar.top + ar.height / 2), target: r2(target), delta: r2(ar.top + ar.height / 2 - target),
      checkFit, rowH: rr ? r2(rr.height) : null, overflow: rr ? r2(Math.max(0, rr.top - ar.top, ar.bottom - rr.bottom)) : null, tall, ...uni })
  }
  return { out, errors, skipped, density: document.documentElement.dataset.density ?? null }
}

/** 判定(純函式):|頭像中線 − 目標中線| ≤ tol */
export function judgePrefix(p, tol = P_TOL) {
  const what = p.kind === 'block' ? '「label + 說明」文字塊中線' : '第一行中線'
  if (Math.abs(p.delta) > tol) return { ok: false, why: `頭像 ${p.avatarPx}px 中線比${what}${p.delta > 0 ? '低' : '高'} ${Math.abs(p.delta)}px(容差 ${tol})` }
  // 換一欄的頭像比兩行字高:前綴盒與列尾盒都要是 max(兩行字高, 頭像直徑)(item-anatomy.spec.md「前綴比兩行字高:字對前綴置中」)
  if (p.tall) {
    if (!(p.avatarPx > p.tall.twoLines)) return { ok: false, why: `頭像 ${p.avatarPx}px 沒有比兩行字高 ${p.tall.twoLines}px 高 —— 這一列量不到「前綴比兩行字高」` }
    for (const [what2, h] of [['前綴', p.tall.prefixH], ['列尾', p.tall.rowEndH]]) {
      if (h === null || Math.abs(h - p.tall.box) > tol) return { ok: false, why: `${what2}的對齊盒高 ${h}px,應 max(兩行字高 ${p.tall.twoLines}, 頭像 ${p.avatarPx}) = ${p.tall.box}px(容差 ${tol})` }
    }
  }
  // 沒有說明的大頭像列:列至少跟頭像一樣高(item-anatomy.spec.md「同一份選單 / 名單只用一種頭像」;列的上下留白式子把欄位高換成頭像直徑)
  if (p.checkFit && p.overflow > tol) return { ok: false, why: `頭像 ${p.avatarPx}px 超出列 ${p.overflow}px(列高 ${p.rowH}):沒有說明的大頭像列,列要至少跟頭像一樣高(--item-row-min-h)` }
  // 同一份名單只用一種頭像(BL-441;item-anatomy.spec.md「同一份選單 / 名單只用一種頭像」):頭像大小不一 / 文字起點錯開 → 紅
  if (p.group && (Math.abs(p.sizeDelta) > U_TOL || Math.abs(p.startDelta) > U_TOL)) {
    return { ok: false, why: `名單「${p.group}」只能用一種頭像:這一列頭像 ${p.avatarPx}px、有說明的列 ${p.refPx}px(頭像大小不一 ${p.sizeDelta}),文字起點錯開 ${p.startDelta}px(容差 ${U_TOL})` }
  }
  return { ok: true, why: `頭像 ${p.avatarPx}px 對${what},差 ${p.delta}${p.group ? `;名單「${p.group}」頭像一樣大、文字起點同一個 x` : ''}` }
}
const P_JUDGE_TABLE = [
  ['成員列 32px 頭像 + 名字 / 職稱兩行(修前 97482f79 實量:頭像中線 163.5、兩行字整塊 153–197 中線 175)', { kind: 'block', avatarPx: 32, delta: -11.5 }, false],
  ['成員列(修後)', { kind: 'block', avatarPx: 32, delta: 0 }, true],
  ['MenuItem 頭像 + 說明的前綴槽打回一行高(掃描式 md:槽 35.8 → 18.2)', { kind: 'block', avatarPx: 32, delta: -8.8 }, false],
  ['字型誤差內', { kind: 'block', avatarPx: 40, delta: 0.8 }, true],
  ['24px 頭像 + 說明對第一行(inline,現況)', { kind: 'inline', avatarPx: 24, delta: 0 }, true],
  ['大頭像沒有說明卻往下推(假想)', { kind: 'inline', avatarPx: 32, delta: 6 }, false],
  // BL-390:自組名單沒有說明的列(閱讀 md 頭像 40、欄位高 32)
  ['自組名單沒有說明的列:列高照欄位高 32、頭像 40 上下各超出 4(修前)', { kind: 'inline', avatarPx: 40, delta: 0, checkFit: true, overflow: 4, rowH: 32 }, false],
  ['自組名單沒有說明的列:列高跟著頭像 40(修後)', { kind: 'inline', avatarPx: 40, delta: 0, checkFit: true, overflow: 0, rowH: 40 }, true],
  ['有說明的列不量超出(頭像對文字塊中心)', { kind: 'block', avatarPx: 40, delta: 0, checkFit: false, overflow: 3, rowH: 54 }, true],
  // BL-770:頭像換一欄(快速找 md 的列 size="lg" = 40,兩行字高 35.8)
  ['換一欄的頭像:前綴盒 / 列尾盒仍是兩行字高 35.8(沒有換欄那一段)', { kind: 'block', avatarPx: 40, delta: 0, tall: { twoLines: 35.8, box: 40, prefixH: 35.8, rowEndH: 35.8 } }, false],
  ['換一欄的頭像:只有列尾盒沒跟著長高', { kind: 'block', avatarPx: 40, delta: 0, tall: { twoLines: 35.8, box: 40, prefixH: 40, rowEndH: 35.8 } }, false],
  ['換一欄的頭像:兩個盒都是 40', { kind: 'block', avatarPx: 40, delta: 0, tall: { twoLines: 35.8, box: 40, prefixH: 40, rowEndH: 40 } }, true],
  ['換一欄卻沒有比兩行字高(這一則量不到那個性質)', { kind: 'block', avatarPx: 32, delta: 0, tall: { twoLines: 35.8, box: 35.8, prefixH: 35.8, rowEndH: 35.8 } }, false],
  // BL-441:勾選列群組沒有說明的列(實量數字見交件報告 selavatar-impl.md 的兩面對照)
  ['勾選列群組沒有說明的列:群組沒有登記處 → 小頭像 24、有說明的列 32,文字起點錯開 −8(修前)', { kind: 'inline', avatarPx: 24, delta: 0, group: '加入審核人', refPx: 32, sizeDelta: -8, startDelta: -8 }, false],
  ['勾選列群組沒有說明的列:跟著有說明的列用大頭像 32(修後)', { kind: 'inline', avatarPx: 32, delta: 0, checkFit: true, overflow: 0, rowH: 32, group: '加入審核人', refPx: 32, sizeDelta: 0, startDelta: 0 }, true],
  ['頭像一樣大、文字起點卻錯開(假想:某一列多了間距)', { kind: 'inline', avatarPx: 40, delta: 0, group: '指派值班人', refPx: 40, sizeDelta: 0, startDelta: 4 }, false],
  ['不在名單容器裡的列不比(單獨展示)', { kind: 'inline', avatarPx: 24, delta: 0, group: null }, true],
]

async function runPrefix(page, sv, sabotage) {
  const rows = []
  const instrument = []
  let skipped = 0
  for (const density of DENSITIES) for (const t of P_TARGETS) {
    const kinds = Object.keys(t.min)
    const url = `${sv.origin}/iframe.html?id=${encodeURIComponent(t.id)}&viewMode=story&globals=${encodeURIComponent(`theme:light;density:${density}`)}`
    let res
    try {
      res = await openStory(page, url, {
        settleFrames: 10,
        notFound: sv.notFound,
        waitFor: ([sel, text]) => [...document.querySelectorAll(sel)].some((e) => !text || e.textContent.trim().startsWith(text)),
        waitForArg: t.waitFor,
        probe: measurePrefix,
        probeArg: { sabotage, threshold: PREFIX_THRESHOLD_PX, scope: t.scope ?? null, uniform: t.uniform?.selector ?? null, tallBoxes: t.tallBoxes === true },
      })
    } catch (error) {
      if (!(error instanceof StoryRenderInstrumentError)) throw error
      instrument.push(`${t.id}(${density}):${error.message}`)
      continue
    }
    const m = res.probe
    skipped += m.skipped
    if (m.density !== density) instrument.push(`${t.id}:密度沒有套上(要 ${density},讀回 ${m.density})`)
    for (const e of m.errors) instrument.push(`${t.id}(${density}):${e}`)
    for (const kind of kinds) {
      const n = m.out.filter((p) => p.kind === kind).length
      if (n < t.min[kind]) instrument.push(`${t.id}(${density}):${P_KIND_NAME[kind]} 只量到 ${n} 個(下限 ${t.min[kind]})`)
    }
    // uniform:要比的名單至少 groups 份、每份至少兩列而且有說明 / 沒有說明的列都有(只有一種列 = 量不到「混著用」,不是通過)
    if (t.uniform) {
      const mixed = new Set()
      const byGroup = Map.groupBy(m.out.filter((p) => p.group), (p) => p.group)
      for (const [name, list] of byGroup) if (list.length >= 2 && list.some((p) => p.hasDesc) && list.some((p) => !p.hasDesc)) mixed.add(name)
      if (mixed.size < t.uniform.groups) instrument.push(`${t.id}(${density}):有說明 / 沒有說明混在一起的名單只量到 ${mixed.size} 份(下限 ${t.uniform.groups};量到的名單:${[...byGroup.keys()].join(' / ') || '無'})`)
    }
    for (const p of m.out) {
      const j = judgePrefix(p)
      rows.push({ ...p, ok: j.ok, why: j.why, label: `${P_KIND_NAME[p.kind]}「${p.text}」密度=${density === 'md' ? '標準' : '寬鬆'} @ ${t.id.replace('design-system-', '')}` })
    }
  }
  return { rows, instrument, skipped }
}

// ══ 位置段:列後面的三個位置(2026-12-09;row-suffix.spec.md「列後面的東西:三個位置」)══
// 保證:(1) 名字後面:中線 = 名字那一行的中線,左緣貼著名字(間距 8);
//       (2) 行尾:中線 = 它那一行(名字行 / 說明第一行)的中線,右緣 = 那一行的最右邊,同一份清單裡每一列的行尾右緣同一個 x;
//       (3) 列尾:中線 = 這一列前綴那條線 —— 前綴頭像 > 24px 且有說明 → 名字行上緣到說明第一行下緣的中點(說明兩行以上也一樣,不是整列中間);
//           其餘 → 第一行中線;
//       (4) 一條限制:同一列看得見的行尾與列尾不以不同的基準同時出現(大前綴 + 說明的列兩者都有 → 紅)。
// 出處:user 2026-12-09 定三個位置(原話在 governance/backlog 的本包項目 source);修前只有一個後綴位置、一律對第一行,
//       大頭像 + 兩行字的成員列 × 浮在右上、比頭像中線高 11.5px,沒有任何閘量「列尾 vs 前綴那條線」。
// 量法(幾何;位置記號 `data-item-slot` 只用來認「它宣告自己是哪個位置」,對不對由量到的座標判 —— M37):
//   每個看得見的位置盒,裡面每一樣東西(元素子節點;只有文字就量字形框)各量一次中線。
//   名字後面 / 行尾:那一行 = 位置盒的父元素裡、不在任何位置盒裡的第一段字;行中線 = 該字所在區塊盒的內容框上緣 + 行高 / 2。
//   列尾:這一列 = 位置盒的父元素;前綴頭像 = 列裡不在位置盒裡的第一個 [data-avatar-size];label / 說明的找法同前綴段。
//   前綴在內容外一層的列(FileItem 大縮圖版,`outerPrefix: true` 的那幾則):位置盒的父元素裡沒有頭像 → 往上找,
//   只要祖先裡仍只有這一顆列尾位置盒(= 還在同一列)就繼續;找到的縮圖只用來判「這一列是不是大前綴」,目標線仍由字算(名字行上緣到說明第一行下緣的中點)。
//   label 換成兩行以上的列不量列尾(公式只算一行 label;印出略過幾列)。
//   列尾自己多大(2026-12-12 BL-449):位置盒裡每一樣的版面高(offsetHeight;只有字就量字形框)取最大,> 24 + 有說明 → 同大前綴,目標線取兩行字中間。
// 紅:中線差 > 1px;名字後面與名字的間距不是 8(± 0.5);行尾右緣不在那一行最右邊(± 0.5)或同清單右緣不同 x;(4)。
// 對照組(--selftest):(i) 判定表;(j) 列尾打回一行高(修前)→ 大前綴 + 說明的列尾每一處都紅、往上 ≥ 5px,其他照綠;
//   (k) 列尾改成整列置中 → 說明兩行的那幾列、與小前綴 + 有說明的列紅、往下 ≥ 5px(大前綴 + 說明一行的列整列中間 = 前綴那條線,照綠 ——
//       所以範例必須有說明兩行的列,少了 = 儀器失效);單行、沒有說明的列,列尾比那一行高時整列置中會把列撐到列尾的高,
//       列尾往下剛好 (列尾高 − 行高) ÷ 2 —— 這種列要紅、而且位移就是這個數(FileItem compact:24px 刪除鈕、行高 18.2 → 2.9);
//   (l) 每一樣東西下移 3px → 每一處都紅、位移都是 3(每條量測路徑都活著);(m) 名字後面推到那一行最右邊 → 每一個名字後面都紅;
//   (n) 在有行尾的大頭像列塞一顆列尾 → 那幾列都紅在 (4)。
const S_TOL = 1
const S_EDGE_TOL = 0.5
const S_LABEL_GAP = 8 // 名字後面與名字的間距 = 那一行的 gap-2
const S_TARGETS = [
  // 分享對話框裡已加入的人(test-only 開啟狀態):名字後面「外部」+ 列尾的角色選擇器;四列大頭像。
  // 2026-12-10(listrows)起說明改成辨認用的短資料(快速找),對話框夠寬、不換行 → 不再要求「說明兩行」的列;
  // 那一格(分得出「跟前綴」與「整列置中」)由下一則「列後面的三個位置」成員名單那一段守(窄面板裡外部協作者的說明換成兩行)
  { id: 'design-system-patterns-item-anatomy--row-removal-focus-open', scope: '[role="dialog"]', min: { 'label-end': 1, 'row-end': 4 }, waitFor: ['[role="dialog"] [data-item-slot]'] },
  // 「列後面的三個位置」:聊天列表(名字後面「外部」、第一行行尾時間、第二行行尾未讀數;沒有列尾)+ 成員名單(名字後面「外部」+ 列尾 ×,外部協作者那一列說明在 360 寬的面板裡換成兩行)
  // + 通知列表(大頭像 + 說明的列又有時間又有操作:時間與「更多」都在第一行行尾,沒有列尾 —— 規格「這樣東西放哪」第 1 題;三列 × 兩樣 = 6)
  // + 通知設定(沒有前綴、名字 + 說明、列尾是欄位高的下拉 → 對兩行字中間,BL-449;三列)
  { id: 'design-system-patterns-item-anatomy--row-end-positions', min: { 'label-end': 2, 'label-line-end': 10, 'description-line-end': 2, 'row-end': 7 }, minTwoLine: 1, minTallRowEnd: 3, injectRowEnd: true, waitFor: ['[data-item-slot]'] },
  // MenuItem 大頭像 + 說明(test-only):只有 tag(第一行行尾)/ 只有箭頭(列尾,跟頭像那條線)/ tag + 箭頭(箭頭排在第一行行尾、tag 的右邊,沒有列尾 —— 第 1 題)
  // 第四列是小圖示 + 說明 + 列尾箭頭:小前綴的列,列尾在第一行(對照組 j / k 不得牽連它)
  // 第五、六列(BL-370):小圖示 + 說明 + 第二行行尾 + 箭頭(列尾在第一行,和第二行行尾並存)/ 大頭像 + 說明 + 第二行行尾 + 箭頭(箭頭排在第一行行尾,沒有列尾)
  { id: 'design-system-patterns-item-anatomy--menu-item-row-end-probe', min: { 'label-line-end': 4, 'description-line-end': 2, 'row-end': 3 }, minBlock: 1, minFirstLine: 2, waitFor: ['[data-item-slot]'] },
  // MenuItem 的名字後面與第二行行尾(BL-370):Command「跳到對話」—— 名字後面「外部」× 2、第一行行尾時間 × 5、第二行行尾未讀數 × 3,沒有列尾
  { id: 'design-system-internal-command-展示--conversation-switcher', min: { 'label-end': 2, 'label-line-end': 5, 'description-line-end': 3 }, waitFor: ['[data-item-slot="description-line-end"]'] },
  // DropdownMenu 大頭像 + 說明的選項:只有 `badge` 的兩列與只有外部連結箭頭的那一列 = 列尾、跟頭像同一條線;`tag` + `badge` + 說明那一列 = 人數第一行、未讀數第二行(badge 排回第一行時第二行行尾 0 個 = 紅);沒有說明那一列兩者都在第一行行尾。badge 一律放第一行行尾時列尾只剩 1 個 = 這一則儀器失效(紅)
  { id: 'design-system-components-dropdownmenu-展示--badge-on-avatar-rows-open', scope: '[role="menu"]', min: { 'label-line-end': 2, 'description-line-end': 1, 'row-end': 3 }, minBlock: 3, waitFor: ['[role="menu"] [data-item-slot]'] },
  // 對齊容器(24px 閾值):小圖示 + 說明 + tag(第一行行尾)× 2、大頭像 + 說明 + 列尾箭頭 × 2
  { id: 'design-system-patterns-item-anatomy--alignment-threshold', min: { 'label-line-end': 2, 'row-end': 2 }, waitFor: ['[data-item-slot]'] },
  // FileItem 大縮圖版(2026-12-09 user 定;file-item.spec.md「Suffix 24px 閾值」):48 縮圖在內容外一層、自己靠上,列尾(百分比 / 狀態 / 刪除)照通則 ——
  // 有說明 → 檔名一行 + 間距 + 說明一行的中間。三則都是「大縮圖 + 說明」的列:豐富樣式(上傳中 / 完成 / 失敗,有進度條)、
  // 上傳管理器(無邊框,有進度條)、已上傳(沒有進度條的兩列大縮圖 + 兩列小圖示;小圖示那兩列列尾在第一行,對照組 j / k 不得牽連)
  { id: 'design-system-components-fileitem-展示--rich', outerPrefix: true, min: { 'row-end': 3 }, minBlock: 3, waitFor: ['[data-item-slot="row-end"]'] },
  { id: 'design-system-components-fileitem-展示--upload-manager-surface', outerPrefix: true, min: { 'row-end': 3 }, minBlock: 3, waitFor: ['[data-item-slot="row-end"]'] },
  { id: 'design-system-components-fileitem-展示--clickable', outerPrefix: true, min: { 'row-end': 4 }, minBlock: 2, minFirstLine: 2, waitFor: ['[data-item-slot="row-end"]'] },
  // 「同一排操作選用同一種按鈕」三組:第一組是 FileItem 大縮圖版 + 說明 + 三顆鈕(對兩行字的中間);第二組是資料夾樹的三列、第三組是混用反例那一列(都對第一行;垂直段也量)
  { id: 'design-system-patterns-item-anatomy--icon-action-primitive-decision', outerPrefix: true, min: { 'row-end': 6 }, minBlock: 1, minFirstLine: 5, waitFor: ['[data-item-slot="row-end"]'] },
]
const S_KIND_NAME = { 'label-end': '名字後面', 'label-line-end': '第一行行尾', 'description-line-end': '第二行行尾', 'row-end': '列尾' }

/**
 * 頁面端:量每一個位置盒裡每一樣東西。sabotage:
 *   'row-end-one-line' 列尾打回一行高 / 'row-end-row-center' 列尾改整列置中 / 'shift-3' 每一樣東西下移 3px /
 *   'label-end-far' 名字後面推到行尾 / 'inject-row-end' 在有行尾的大頭像列塞一顆列尾
 */
function measureSlots({ sabotage, scope, threshold, outerPrefix }) {
  const out = []
  const errors = []
  let skipped = 0
  const r2 = (n) => Math.round(n * 100) / 100
  const px = (el, prop) => parseFloat(getComputedStyle(el)[prop]) || 0
  const SKIP = '.sr-only, [aria-hidden="true"], svg'
  const INJECTED = '塞進去的列尾'
  const root = (scope && document.querySelector(scope)) || document.querySelector('#storybook-root') || document.body
  const seen = (el) => {
    const r = el.getBoundingClientRect()
    const cs = getComputedStyle(el)
    return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && parseFloat(cs.opacity) !== 0 && (!el.checkVisibility || el.checkVisibility())
  }
  // 不在任何位置盒裡的字(位置盒裡的標籤 / 時間不算那一行的字;頭像裡的縮寫字也不算)
  const texts = (el) => {
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (!n.textContent.trim() || n.parentElement.closest(SKIP) || n.parentElement.closest('[data-item-slot], [data-avatar-size]') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
    })
    const a = []
    for (let t = w.nextNode(); t; t = w.nextNode()) a.push(t)
    return a
  }
  const blockOf = (t) => { let b = t.parentElement; while (b && ['inline', 'contents'].includes(getComputedStyle(b).display)) b = b.parentElement; return b }
  const contentTop = (b) => b.getBoundingClientRect().top + px(b, 'borderTopWidth') + px(b, 'paddingTop')
  const contentHeight = (b) => b.getBoundingClientRect().height - px(b, 'borderTopWidth') - px(b, 'paddingTop') - px(b, 'paddingBottom') - px(b, 'borderBottomWidth')
  const lineHeight = (b) => parseFloat(getComputedStyle(b).lineHeight)
  // 位置盒裡每一樣東西:看得見的元素子節點;沒有元素(只有字)→ 量字形框
  // display:contents 的那一層(行尾裝字的那一層,BL-754)不成盒:攤平成它的子元素再量
  const kidsOf = (el) => [...el.children].flatMap((c) => (getComputedStyle(c).display === 'contents' ? kidsOf(c) : [c]))
  const pieces = (slot) => {
    const els = kidsOf(slot).filter(seen)
    if (els.length) return els.map((el) => ({ el, rect: () => el.getBoundingClientRect(), name: (el.getAttribute('aria-label') || el.textContent.trim() || el.querySelector('[aria-label]')?.getAttribute('aria-label') || (el.querySelector('svg') ? '圖示' : el.tagName.toLowerCase())).slice(0, 12) }))
    const range = document.createRange()
    range.selectNodeContents(slot)
    return slot.textContent.trim() ? [{ el: slot, rect: () => range.getBoundingClientRect(), name: slot.textContent.trim().slice(0, 12) }] : []
  }
  // 這一列前綴的那個盒子(頭像往上、直到它的父元素就是 row)
  const prefixBox = (row, A) => { let c = A; while (c.parentElement && c.parentElement !== row) c = c.parentElement; return c }
  const rowAvatar = (row) => [...row.querySelectorAll('[data-avatar-size]')].find((A) => !A.closest('[data-item-slot]') && seen(A)) ?? null
  // 前綴在內容外一層的列(FileItem 大縮圖版):從位置盒的父元素再往上,祖先裡仍只有這一顆列尾位置盒(= 還在同一列)就找那一層的頭像
  const outerAvatar = (slot) => {
    for (let c = slot.parentElement?.parentElement; c && c !== root && c.querySelectorAll('[data-item-slot="row-end"]').length === 1; c = c.parentElement) {
      const A = rowAvatar(c)
      if (A) return A
    }
    return null
  }
  // 一列的 label / 說明(找法同前綴段):內容欄 = 列的子元素裡第一個有字、又不是位置盒的
  const rowText = (row) => {
    const content = [...row.children].find((c) => !c.matches('[data-item-slot]') && !c.matches('[data-avatar-size]') && !c.querySelector('[data-avatar-size]') && texts(c).length)
    if (!content) return null
    const ts = texts(content)
    const b1 = blockOf(ts[0])
    const b1r = b1.getBoundingClientRect()
    const dt = ts.find((t) => { const b = blockOf(t); return b !== b1 && !b.contains(b1) && !b1.contains(b) && contentTop(b) >= b1r.bottom - 0.5 })
    return { b1, b2: dt ? blockOf(dt) : null, label: ts[0].textContent.trim().slice(0, 16) }
  }
  // 位置盒裡的控件自己也有位置盒(例:列尾放 Select,它的觸發框把箭頭放在自己的列尾)—— 那是控件內部的版面,不是這一列的位置;
  // 只量最外層的位置盒,裡面那一顆算進外層那一樣東西的高(BL-449 通知設定卡片的下拉,2026-12-13 實測修前每個密度 3 筆「列尾所在的列找不到字」)
  const outermost = (s) => { const o = s.parentElement?.closest('[data-item-slot]'); return !o || !root.contains(o) }
  const slotsOf = (kindSuffix) => [...root.querySelectorAll('[data-item-slot]')].filter((s) => (!kindSuffix || s.dataset.itemSlot.endsWith(kindSuffix)) && outermost(s) && seen(s))

  // ── 對照組:先全部動手、再一起量 ──
  if (sabotage === 'row-end-one-line') for (const s of slotsOf('row-end')) s.style.setProperty('height', '1lh', 'important')
  if (sabotage === 'row-end-row-center') for (const s of slotsOf('row-end')) { s.style.setProperty('height', 'auto', 'important'); s.style.setProperty('align-self', 'center', 'important') }
  if (sabotage === 'label-end-far') for (const s of slotsOf('label-end')) s.style.setProperty('margin-left', 'auto', 'important')
  if (sabotage === 'inject-row-end') {
    const rows = new Set()
    for (const s of slotsOf('line-end')) {
      // 行槽往上,直到父元素裡有別的子元素帶著頭像 —— 那個父元素就是列
      let c = s
      while (c.parentElement && c.parentElement !== root && ![...c.parentElement.children].some((x) => x !== c && (x.matches('[data-avatar-size]') || x.querySelector('[data-avatar-size]')))) c = c.parentElement
      if (c.parentElement && c.parentElement !== root) rows.add(c.parentElement)
    }
    for (const row of rows) {
      const A = rowAvatar(row)
      if (!A) continue
      const fake = document.createElement('span')
      fake.dataset.itemSlot = 'row-end'
      fake.style.cssText = `display:flex;align-items:center;flex-shrink:0;margin-left:8px;height:${prefixBox(row, A).getBoundingClientRect().height}px`
      const dot = document.createElement('span')
      dot.style.cssText = 'display:block;width:24px;height:24px;background:currentColor'
      dot.setAttribute('aria-label', INJECTED)
      fake.append(dot)
      row.append(fake)
    }
  }
  void root.offsetHeight
  if (sabotage === 'shift-3') for (const s of slotsOf()) for (const p of pieces(s)) if (p.el !== s) p.el.style.translate = '0 3px'; else s.style.translate = '0 3px'

  // ── 量 ──
  const lineEndRights = new Map() // 同一份清單 → 行尾右緣
  for (const slot of slotsOf()) {
    const kind = slot.dataset.itemSlot
    const host = slot.parentElement
    const sr = slot.getBoundingClientRect()
    if (kind === 'row-end') {
      const rt = rowText(host)
      if (!rt) { errors.push('列尾所在的列找不到字'); continue }
      const lh1 = lineHeight(rt.b1)
      if (!Number.isFinite(lh1)) { errors.push(`「${rt.label}」行高讀不到`); continue }
      if (Math.round(contentHeight(rt.b1) / lh1) > 1) { skipped++; continue }
      const A = rowAvatar(host) ?? (outerPrefix ? outerAvatar(slot) : null)
      const avatarPx = A ? r2(A.getBoundingClientRect().height) : 0
      // 列尾自己最高的那一樣(版面高,不吃 translate / scale):> 24 + 有說明 → 也對兩行字中間(2026-12-12 BL-449,row-suffix.spec.md「列尾對哪裡」第二列)
      const rowEndPx = Math.max(0, ...pieces(slot).map((p) => (p.el !== slot && p.el instanceof HTMLElement ? p.el.offsetHeight : r2(p.rect().height))))
      const block = !!rt.b2 && (avatarPx > threshold || rowEndPx > threshold)
      const bigBy = !block ? null : avatarPx > threshold ? 'prefix' : 'row-end'
      const top1 = contentTop(rt.b1)
      const target = block ? (top1 + contentTop(rt.b2) + lineHeight(rt.b2)) / 2 : top1 + lh1 / 2
      const twoLine = !!rt.b2 && Math.round(contentHeight(rt.b2) / lineHeight(rt.b2)) > 1
      const clash = block && [...host.querySelectorAll('[data-item-slot$="line-end"]')].some(seen)
      for (const p of pieces(slot)) {
        const r = p.rect()
        out.push({ kind, text: rt.label, piece: p.name, base: block ? 'prefix-block' : 'first-line', bigBy, avatarPx, rowEndPx, lh1: r2(lh1), hasDesc: !!rt.b2, twoLine, clash, c: r2(r.top + r.height / 2), target: r2(target), delta: r2(r.top + r.height / 2 - target) })
      }
      continue
    }
    // 名字後面 / 行尾:那一行 = 父元素裡不在位置盒裡的第一段字
    const ts = texts(host)
    if (!ts.length) { errors.push(`${kind} 所在的那一行找不到字`); continue }
    const b = blockOf(ts[0])
    const lh = lineHeight(b)
    if (!Number.isFinite(lh)) { errors.push(`「${ts[0].textContent.trim().slice(0, 12)}」行高讀不到`); continue }
    const target = contentTop(b) + lh / 2
    const text = ts[0].textContent.trim().slice(0, 16)
    let gap = null
    let edge = null
    if (kind === 'label-end') gap = r2(sr.left - b.getBoundingClientRect().right)
    else {
      const hr = host.getBoundingClientRect()
      edge = r2(hr.right - px(host, 'borderRightWidth') - px(host, 'paddingRight') - sr.right)
      const list = slot.closest('ul, ol, [role="list"], [role="listbox"], [role="menu"], [role="group"]') ?? root
      if (!lineEndRights.has(list)) lineEndRights.set(list, [])
      lineEndRights.get(list).push(sr.right)
    }
    for (const p of pieces(slot)) {
      const r = p.rect()
      out.push({ kind, text, piece: p.name, base: 'line', gap, edge, c: r2(r.top + r.height / 2), target: r2(target), delta: r2(r.top + r.height / 2 - target) })
    }
  }
  let ragged = 0
  for (const rights of lineEndRights.values()) ragged = Math.max(ragged, Math.max(...rights) - Math.min(...rights))
  return { out, errors, skipped, ragged: r2(ragged), density: document.documentElement.dataset.density ?? null }
}

/** 判定(純函式):一處位置盒裡的一樣東西 */
export function judgeSlot(p, tol = S_TOL) {
  const name = S_KIND_NAME[p.kind]
  if (p.clash) return { ok: false, why: `大前綴 + 說明的列同時有行尾與列尾:列尾對前綴那條線、行尾對自己那一行,基準不同(有行尾的東西 → 操作改排第一行行尾;右邊只有操作 → 只用列尾)` }
  const what = p.base === 'prefix-block' ? '前綴那條線(名字 + 說明第一行的中間)' : p.base === 'first-line' ? '第一行中線' : '它那一行的中線'
  if (Math.abs(p.delta) > tol) return { ok: false, why: `${name}「${p.piece}」中線比${what}${p.delta > 0 ? '低' : '高'} ${Math.abs(p.delta)}px(容差 ${tol})` }
  if (p.kind === 'label-end' && Math.abs(p.gap - S_LABEL_GAP) > S_EDGE_TOL) return { ok: false, why: `名字後面「${p.piece}」離名字 ${p.gap}px,應緊接名字(${S_LABEL_GAP})` }
  if (p.edge != null && Math.abs(p.edge) > S_EDGE_TOL) return { ok: false, why: `${name}「${p.piece}」右緣離那一行最右邊 ${p.edge}px,應貼齊` }
  return { ok: true, why: `${name}「${p.piece}」對${what},差 ${p.delta}${p.gap != null ? `,離名字 ${p.gap}` : ''}` }
}
const S_JUDGE_TABLE = [
  ['成員列 × 對第一行(修前:頭像線 22、第一行 10.5)', { kind: 'row-end', base: 'prefix-block', piece: '×', delta: -11.5 }, false],
  ['成員列 × 跟頭像同一條線(修後)', { kind: 'row-end', base: 'prefix-block', piece: '×', delta: 0 }, true],
  ['說明兩行的列,× 放整列中間(頭像線 22、整列中間 32.5)', { kind: 'row-end', base: 'prefix-block', piece: '×', delta: 10.5 }, false],
  ['小圖示的列,列尾在第一行', { kind: 'row-end', base: 'first-line', piece: '箭頭', delta: 0.3 }, true],
  ['聊天列:時間對名字那一行', { kind: 'label-line-end', base: 'line', piece: '10:42', delta: 0.4, edge: 0 }, true],
  ['聊天列:未讀數掉到頭像線', { kind: 'description-line-end', base: 'line', piece: '3', delta: -11, edge: 0 }, false],
  ['行尾沒有貼到那一行最右邊', { kind: 'label-line-end', base: 'line', piece: '10:42', delta: 0, edge: 24 }, false],
  ['名字後面緊接名字', { kind: 'label-end', base: 'line', piece: '外部', delta: 0, gap: 8 }, true],
  ['名字後面被推到最右邊', { kind: 'label-end', base: 'line', piece: '外部', delta: 0, gap: 96 }, false],
  ['大頭像列同時有行尾與列尾', { kind: 'row-end', base: 'prefix-block', piece: '×', delta: 0, clash: true }, false],
  ['FileItem 大縮圖列,刪除鈕對第一行(修前:兩行字的中間 17.9、第一行 9.1)', { kind: 'row-end', base: 'prefix-block', piece: '刪除', delta: -8.8 }, false],
  ['FileItem 大縮圖列,刪除鈕對兩行字的中間(修後)', { kind: 'row-end', base: 'prefix-block', piece: '刪除', delta: 0 }, true],
  // BL-449(2026-12-12):沒有前綴的兩行列、列尾 32 的下拉(item-anatomy「列後面的三個位置」通知設定卡片,閱讀式)——
  // 對第一行時比兩行字中間高 11.5(2026-12-13 標準密度實量;掃描式同情況是 8.8)
  ['沒有前綴的兩行列,32 的下拉對第一行(修前)', { kind: 'row-end', base: 'prefix-block', bigBy: 'row-end', piece: '立即', delta: -11.5 }, false],
  ['沒有前綴的兩行列,32 的下拉對兩行字的中間(修後)', { kind: 'row-end', base: 'prefix-block', bigBy: 'row-end', piece: '立即', delta: 0 }, true],
]

async function runSlots(page, sv, sabotage) {
  const rows = []
  const instrument = []
  let skipped = 0
  for (const density of DENSITIES) for (const t of S_TARGETS) {
    if (sabotage === 'inject-row-end' && !t.injectRowEnd) continue
    const url = `${sv.origin}/iframe.html?id=${encodeURIComponent(t.id)}&viewMode=story&globals=${encodeURIComponent(`theme:light;density:${density}`)}`
    let res
    try {
      res = await openStory(page, url, {
        settleFrames: 10,
        notFound: sv.notFound,
        waitFor: ([sel]) => !!document.querySelector(sel),
        waitForArg: t.waitFor,
        probe: measureSlots,
        probeArg: { sabotage, scope: t.scope ?? null, threshold: PREFIX_THRESHOLD_PX, outerPrefix: !!t.outerPrefix },
      })
    } catch (error) {
      if (!(error instanceof StoryRenderInstrumentError)) throw error
      instrument.push(`${t.id}(${density}):${error.message}`)
      continue
    }
    const m = res.probe
    skipped += m.skipped
    if (m.density !== density) instrument.push(`${t.id}:密度沒有套上(要 ${density},讀回 ${m.density})`)
    for (const e of m.errors) instrument.push(`${t.id}(${density}):${e}`)
    const where = `密度=${density === 'md' ? '標準' : '寬鬆'} @ ${t.id.replace('design-system-', '')}`
    for (const [kind, min] of Object.entries(t.min)) {
      const n = m.out.filter((p) => p.kind === kind).length
      if (n < min) instrument.push(`${t.id}(${density}):${S_KIND_NAME[kind]} 只量到 ${n} 個(下限 ${min})`)
    }
    if (t.minTwoLine && m.out.filter((p) => p.kind === 'row-end' && p.twoLine).length < t.minTwoLine) {
      instrument.push(`${t.id}(${density}):沒有「說明兩行以上、又有列尾」的列(下限 ${t.minTwoLine})—— 少了它分不出「跟前綴」與「整列置中」`)
    }
    if (t.minBlock && m.out.filter((p) => p.kind === 'row-end' && p.base === 'prefix-block').length < t.minBlock) {
      instrument.push(`${t.id}(${density}):沒有量到「大前綴 + 說明」的列尾(下限 ${t.minBlock})—— 縮圖沒認到就會把目標線算成第一行`)
    }
    if (t.minTallRowEnd && m.out.filter((p) => p.kind === 'row-end' && p.bigBy === 'row-end').length < t.minTallRowEnd) {
      instrument.push(`${t.id}(${density}):沒有量到「前綴不大、列尾 > ${PREFIX_THRESHOLD_PX}px + 說明」的列尾(下限 ${t.minTallRowEnd})—— 列尾的高沒量到就會把目標線算成第一行`)
    }
    if (t.minFirstLine && m.out.filter((p) => p.kind === 'row-end' && p.base === 'first-line').length < t.minFirstLine) {
      instrument.push(`${t.id}(${density}):沒有「小前綴、列尾在第一行」的列(下限 ${t.minFirstLine})`)
    }
    for (const p of m.out) {
      const j = judgeSlot(p)
      rows.push({ ...p, ok: j.ok, why: j.why, target: t.id, label: `「${p.text}」${where}` })
    }
    // 同一份清單裡每一列的行尾右緣同一個 x
    if (m.ragged > S_EDGE_TOL) rows.push({ kind: 'label-line-end', base: 'line', text: '(整份清單)', piece: '右緣', delta: 0, ok: false, why: `同一份清單的行尾右緣最多差 ${m.ragged}px,應對成一直線`, target: t.id, label: `(整份清單)${where}` })
  }
  return { rows, instrument, skipped }
}

// ══ 讀屏順序段(2026-12-20,BL-370;row-suffix.spec.md「怎麼寫」「讀屏念選項的順序照畫面由左而右、由上而下」)══
// 保證:選單選項裡,內容欄(名字、名字後面、第一行行尾、說明、第二行行尾)在 DOM 的先後 = 畫面由左而右、由上而下的先後
//       (讀屏念選項、選項的無障礙名稱都照 DOM);MenuItem 自己的後綴容器(列尾,或沒有第二行行尾的列的第一行行尾)念在內容欄後面
//       (規格同句括號:「沒有的列第一行行尾住後綴容器,念在說明後面」);有第二行行尾的選項,第一行行尾一律照畫面位置排
//       (menu-item.spec.md「有第二行行尾的列,`tag` … 也由 `ItemContent` 排」—— 它不在內容欄 = 念在說明後面 = 紅);
//       位置盒裡沒有停得下的東西(Tab 只停在選項的宿主上)。
// 量法:每個帶位置盒的選項,片段 = 每一個位置盒(整盒一段)+ 內容欄裡不在位置盒內的每一段字(名字 / 說明的字);
//       DOM 先後用 compareDocumentPosition;畫面先後:兩段垂直重疊過一半算同一行、同一行比左緣,不同行比上緣。
//       aria-hidden 的不算(讀屏不念)。位置盒裡 tabIndex ≥ 0、沒有 disabled、不在 inert 裡的元素(含盒本身)= 停得下的東西。
// 紅:DOM 順序 ≠ 期望順序;位置盒裡有停得下的東西;選項數 / 內容欄裡有第二行行尾的選項數不到下限(儀器失效)。
// 對照組(--selftest):(r) 內容欄裡的第一行行尾搬到選項最後面、用 position:fixed 釘回原座標(畫面不變、DOM 變 = 修前把行尾放在後綴容器的樣子)
//       → 每個內容欄裡有第二行行尾的選項都紅在順序,其餘照綠;(s) 位置盒的第一個子元素加 tabindex=0 → 每個有位置盒子元素的選項都紅在焦點。
const R_TARGETS = [
  // Command「跳到對話」:五個選項,三個有第二行行尾(未讀數),兩個沒有(時間住後綴容器、念在說明後面)
  { id: 'design-system-internal-command-展示--conversation-switcher', option: '[cmdk-item]', min: 5, minInContent: 3, waitFor: ['[data-item-slot="description-line-end"]'] },
  // DropdownMenu「大頭像選項的 Badge」:「Orion 設計團隊」有第二行行尾(未讀數),其餘沒有(badge 住後綴容器,念在說明後面)
  { id: 'design-system-components-dropdownmenu-展示--badge-on-avatar-rows-open', option: '[role="menu"] [role="menuitem"]', min: 5, minInContent: 1, waitFor: ['[role="menu"] [data-item-slot]'] },
]
function measureReading({ sabotage, option }) {
  const errors = []
  const out = []
  const visible = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 }
  const options = [...document.querySelectorAll(option)].filter((o) => visible(o) && o.querySelector('[data-item-slot]'))
  for (const o of options) {
    const name = (o.querySelector('[data-item-text]')?.textContent || o.textContent || '').trim().slice(0, 14)
    const content = o.querySelector('[data-item-text]')
    if (!content) { errors.push(`選項「${name}」找不到內容欄 [data-item-text]`); continue }
    const inContent = !!content.querySelector('[data-item-slot="description-line-end"]')
    if (sabotage === 'line-end-after-desc' && inContent) {
      const le = content.querySelector('[data-item-slot="label-line-end"]')
      if (le) { const r = le.getBoundingClientRect(); le.style.cssText += `;position:fixed;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;margin:0;padding:0`; o.appendChild(le); const r2 = le.getBoundingClientRect(); le.style.left = `${2 * r.left - r2.left}px`; le.style.top = `${2 * r.top - r2.top}px` } // 選單外框帶 transform 時 fixed 的原點不是視窗,量回來再修一次
    }
    if (sabotage === 'focusable-in-slot') for (const s of o.querySelectorAll('[data-item-slot]')) s.firstElementChild?.setAttribute('tabindex', '0')
    const hidden = (n) => !!(n.nodeType === 1 ? n : n.parentElement)?.closest('[aria-hidden="true"]')
    const pieces = []
    for (const s of o.querySelectorAll('[data-item-slot]')) if (!hidden(s) && visible(s) && !s.parentElement.closest('[data-item-slot]')) pieces.push({ node: s, what: s.getAttribute('data-item-slot'), inSuffix: !content.contains(s) })
    const walker = document.createTreeWalker(content, NodeFilter.SHOW_TEXT)
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (!n.textContent.trim() || hidden(n) || n.parentElement.closest('[data-item-slot]')) continue
      pieces.push({ node: n, what: `字「${n.textContent.trim().slice(0, 8)}」`, inSuffix: false })
    }
    for (const p of pieces) {
      const r = p.node.nodeType === 1 ? p.node.getBoundingClientRect() : (() => { const g = document.createRange(); g.selectNodeContents(p.node); return g.getBoundingClientRect() })()
      p.top = r.top; p.bottom = r.bottom; p.left = r.left
    }
    const domOrder = [...pieces].sort((a, b) => (a.node.compareDocumentPosition(b.node) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))
    const sameLine = (a, b) => Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > Math.min(a.bottom - a.top, b.bottom - b.top) / 2
    const visual = (a, b) => (sameLine(a, b) ? a.left - b.left : a.top - b.top)
    // 念在內容欄後面的只有後綴容器裡的東西;但有第二行行尾的選項,第一行行尾不准住後綴容器 → 照畫面位置排(2026-12-20:
    // 原本一律「不在內容欄 = 念在後面」,對照組 (r) 把行尾搬出內容欄,期望跟著變、0 處紅 —— 量具沒量到它宣稱的事)
    const readLast = (p) => p.inSuffix && !(inContent && p.what === 'label-line-end')
    const expected = [...pieces.filter((p) => !readLast(p)).sort(visual), ...pieces.filter(readLast).sort(visual)]
    const seq = (list) => list.map((p) => p.what).join(' → ')
    out.push({ kind: 'order', option: name, inContent, ok: seq(domOrder) === seq(expected), why: seq(domOrder) === seq(expected) ? `念的順序 ${seq(domOrder)}` : `念的順序 ${seq(domOrder)},畫面順序 ${seq(expected)}` })
    const stops = [...o.querySelectorAll('[data-item-slot], [data-item-slot] *')].filter((e) => e.tabIndex >= 0 && !e.hasAttribute('disabled') && !e.closest('[inert]'))
    out.push({ kind: 'focus', option: name, inContent, hasSlotChild: [...o.querySelectorAll('[data-item-slot]')].some((s) => s.firstElementChild), ok: stops.length === 0, why: stops.length ? `位置盒裡停得下的東西 ${stops.length} 個(${stops.map((e) => e.tagName.toLowerCase()).join(' / ')})` : '位置盒裡沒有停得下的東西' })
  }
  return { out, errors, options: options.length, inContentOptions: options.filter((o) => o.querySelector('[data-item-text] [data-item-slot="description-line-end"]')).length }
}
async function runReading(page, sv, sabotage) {
  const rows = []
  const instrument = []
  for (const t of R_TARGETS) {
    const url = `${sv.origin}/iframe.html?id=${encodeURIComponent(t.id)}&viewMode=story&globals=${encodeURIComponent('theme:light;density:md')}`
    let res
    try {
      res = await openStory(page, url, { settleFrames: 10, notFound: sv.notFound, waitFor: ([sel]) => !!document.querySelector(sel), waitForArg: t.waitFor, probe: measureReading, probeArg: { sabotage, option: t.option } })
    } catch (error) {
      if (!(error instanceof StoryRenderInstrumentError)) throw error
      instrument.push(`${t.id}:${error.message}`)
      continue
    }
    const m = res.probe
    for (const e of m.errors) instrument.push(`${t.id}:${e}`)
    if (m.options < t.min) instrument.push(`${t.id}:帶位置盒的選項只量到 ${m.options} 個(下限 ${t.min})`)
    if (m.inContentOptions < t.minInContent) instrument.push(`${t.id}:內容欄裡有第二行行尾的選項只量到 ${m.inContentOptions} 個(下限 ${t.minInContent})`)
    for (const p of m.out) rows.push({ ...p, label: `${p.kind === 'order' ? '順序' : '焦點'}「${p.option}」@ ${t.id.replace('design-system-', '')}` })
  }
  return { rows, instrument }
}

// ══ 行尾字級段(2026-12-20,0.1.0-beta.168 BL-754;row-suffix.spec.md「怎麼寫」行尾的純文字那一條)══
// 保證:第一行行尾裝字的那一層([data-line-end-text];ItemContent 與 MenuItem 的 `tag` 共用 item-anatomy.tsx descriptionTextClass)字級 = 這一列說明的字級
//       —— 快速找 12、閱讀 14、大尺寸 14;沒有說明的列([data-item-text] 沒有 data-item-desc)= 名字的字級;期望值由名字的字級(內容欄 [data-item-text] 的計算字級)與字的種類推,不讀 class(M37)。
//       往那一層裡放一個沒寫字級的探針 → 繼承那一級;放一個自帶字級的探針(text-h4,比每一種名字都大)→ 照它自己(消費者蓋得過);
//       那一層直接裝的字(字串 / 數字)= 弱化色(text-fg-muted 的計算值);顏色同一個道理(BL-787):沒寫顏色的元素探針 → 繼承弱化色,
//       自帶顏色的探針(text-foreground)→ 照它自己;直接放一個圖示(svg)→ 照名字的顏色(圖示不改顏色),圖示自帶顏色 → 照它自己。停用的列:直接放的字與圖示換停用字色、自帶顏色的元素整塊變淡,那一列的顏色不在這裡判(menu-item.stories.tsx DisabledRowDimsOnce 判)。第一行行尾有字卻沒有那一層 = 紅(BL-754 修前 MenuItem `tag` 住後綴容器的樣子)。
// 紅:那一層字級 ≠ 表 / 沒寫字級的探針 ≠ 表 / 自帶字級的探針被蓋掉 / 直接裝的字或沒寫顏色的探針不是弱化色 / 自帶顏色的探針被蓋掉 / 圖示的探針不是名字的顏色 / 有字沒有那一層;
//     快速找 md 的列(期望 12 ≠ 名字 14,分得出「同名字」與「同說明」)、直接裝字的那一層、閱讀、大尺寸的列或合成行尾不到下限 = 儀器失效。
// 對照組(--selftest):(t) 那一層的字級改回繼承名字(= 修前「字級同那一行」)→ 期望值 ≠ 名字的每一層紅、其餘照綠;
//       (u) 那一層往下一律強制繼承(!important)→ 每一層紅在自帶字級被蓋掉;(v) 那一層的顏色改成名字的顏色(= R2 / BL-787 修前)→ 每一層紅;
//       (vc) 裡面一律強制繼承顏色 → 每一層紅在自帶顏色被蓋掉;(vi) 直接放的圖示強制繼承弱化色(BL-787 第一次改反的樣子)→ 每一層紅在圖示變色。
const F_TARGETS = [
  // MenuItem(快速找):大頭像列的 Tag、第二行行尾那幾列排進內容欄的行尾;最後一組是純文字 `tag`(「9 人」有說明、「24 人」沒有說明)
  { id: 'design-system-patterns-item-anatomy--menu-item-row-end-probe', waitFor: ['[data-line-end-text]'] },
  // Command「跳到對話」(快速找):時間包在使用端的 span 裡(繼承那一級)
  { id: 'design-system-internal-command-展示--conversation-switcher', waitFor: ['[data-item-slot="description-line-end"]'] },
  // ItemContent 自組的聊天列表(閱讀):時間是字串(直接裝在那一層,弱化色由格子給)
  { id: 'design-system-patterns-item-anatomy--row-end-positions', waitFor: ['[data-item-slot]'] },
  { id: 'design-system-components-dropdownmenu-展示--badge-on-avatar-rows-open', scope: '[role="menu"]', waitFor: ['[role="menu"] [data-item-slot]'] },
]
// 尺寸對照表已展示 sm / md / lg 的 MenuItem tag。只納入字級段，不改放大段的範圍。
const F_SIZE_MATRIX = { id: 'design-system-internal-menu-設計規格--size-matrix', waitFor: ['[data-line-end-text]'] }
const F_MIN = { smaller: 3, direct: 2, reading: 1, combo: 1, lg: 1, bare: 1 }
// 最少紅數:t / u / v 照舊 2;x 只在合成行尾(tag + badge)裡直接裝字的那一層動手,量測範例裡這種層的下限就是 F_MIN.combo,
// 門檻直接引用它、不另寫數字(row 再驗必修:寫死 2 而範例只有 1 處 → --selftest 一定判量具無效)
const FONT_CONTROLS = [
  ['t', 'no-layer-font', '那一層的字級改回繼承名字(修前「字級同那一行」)', (b) => b.hasLayer && Math.abs(b.expected - b.labelFs) > 0.5, 2],
  ['tb', 'bare-small', '沒有說明的列也套說明那一級的小字(改規則前)', (b) => b.hasLayer && b.bare && b.mode === 'scanning', F_MIN.bare],
  ['u', 'force-inherit', '那一層往下一律強制繼承(自帶字級被蓋掉)', (b) => b.hasLayer, 2],
  ['v', 'plain-fg', '那一層的顏色改成名字的顏色(R2 / BL-787 修前)', (b) => b.hasLayer && !b.disabled && b.muted !== b.labelColor, 2],
  ['vc', 'force-inherit-color', '裡面一律強制繼承顏色(自帶顏色被蓋掉)', (b) => b.hasLayer && !b.disabled && b.muted !== b.ownColorRef, 2],
  ['vi', 'icon-muted', '直接放的圖示跟著變弱化色(BL-787 第一次改反)', (b) => b.hasLayer && !b.disabled && b.muted !== b.labelColor, 2],
  ['x', 'merge-fragment', '合成行尾(tag + badge)整段當成元素(必修 ① 修前)', (b) => b.hasLayer && !b.disabled && b.parts > 1 && b.directText && b.muted !== b.labelColor, F_MIN.combo],
]
// 每個範例只開一次。所有字級反例在同一個靜止影格同步量完，逐例還原並重測。
// 量測失敗、樣本消失或還原後讀數變動，都不能拿後面的結果當通過。
function measureLineEndFont({ controls, scope }) {
  function measure(sabotage, undo) {
    const out = []
    const errors = []
    const root = (scope && document.querySelector(scope)) || document.querySelector('#storybook-root') || document.body
    const fs = (el) => parseFloat(getComputedStyle(el).fontSize)
    // 參考值:在頁面上量 token 與 class 的計算值(不寫死數字)
    const ref = (attrs) => { const e = document.createElement('span'); Object.assign(e, attrs); document.body.append(e); const cs = getComputedStyle(e); const v = { fs: parseFloat(cs.fontSize), color: cs.color }; e.remove(); return v }
    const body = ref({ style: 'font-size: var(--font-body-size)' }).fs
    const caption = ref({ style: 'font-size: var(--font-caption-size)' }).fs
    const largestLabel = ref({ style: 'font-size: var(--font-body-lg-size)' }).fs
    const own = ref({ className: 'text-h4' }).fs
    const muted = ref({ className: 'text-fg-muted' }).color
    const ownColorRef = ref({ className: 'text-foreground' }).color
    if (!(body > 0) || !(caption > 0) || caption >= body) errors.push(`token 參考值讀不到或不合理(body ${body}、caption ${caption})`)
    if (muted === ownColorRef) errors.push(`弱化色與自帶顏色探針(text-foreground)同色 ${muted} —— 分不出「照它自己」與「繼承」`)
    if (!(own > largestLabel)) errors.push(`自帶字級探針(text-h4)讀到 ${own},不比最大的名字 ${largestLabel} 大 —— 分不出「照它自己」與「繼承」`)
    if (sabotage === 'force-inherit') { const st = document.createElement('style'); st.textContent = '[data-line-end-text] * { font-size: inherit !important; }'; document.head.append(st); undo.push(() => st.remove()) }
    if (sabotage === 'force-inherit-color') { const st = document.createElement('style'); st.textContent = '[data-line-end-text] * { color: inherit !important; }'; document.head.append(st); undo.push(() => st.remove()) }
    if (sabotage === 'icon-muted') { const st = document.createElement('style'); st.textContent = '[data-line-end-text] > svg { color: inherit !important; }'; document.head.append(st); undo.push(() => st.remove()) }
    const seen = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 }
    const slots = [...root.querySelectorAll('[data-item-slot="label-line-end"]')].filter((s) => seen(s) && !s.parentElement.closest('[data-item-slot]'))
    for (const slot of slots) {
      const content = slot.closest('[data-item-text]') ?? slot.parentElement?.querySelector(':scope > [data-item-text]')
      if (!content) { errors.push(`第一行行尾「${slot.textContent.trim().slice(0, 12)}」找不到這一列的內容欄 [data-item-text]`); continue }
      const label = (content.textContent || '').trim().slice(0, 14)
      const text = slot.textContent.trim()
      // 合成的行尾(DropdownMenuItem 的 `tag` + `badge`):每一樣各一層(字那一段成盒、元素那一段不成盒,menu-item.tsx lineEndText),或一層裝好幾樣;
      // parts = 這一格行尾總共幾樣 —— 只數「一層裡幾樣」,拆成各一層後合成的行尾會一個都認不到(0 個 → 儀器失效)
      const layers = [...slot.querySelectorAll('[data-line-end-text]')].filter((l) => !l.parentElement.closest('[data-line-end-text]'))
      if (!layers.length) { out.push({ label, text: text.slice(0, 12), hasLayer: false, hasText: !!text }); continue }
      if (sabotage) for (const layer of layers) {
        for (const key of ['class', 'style']) {
          const value = layer.getAttribute(key)
          undo.push(() => { if (value === null) layer.removeAttribute(key); else layer.setAttribute(key, value) })
        }
      }
      for (const layer of layers) {
        const parts = layers.flatMap((l) => [...l.childNodes]).filter((n) => n.nodeType === 1 || (n.nodeType === 3 && n.textContent.trim())).length
        const directText = [...layer.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())
        // (x) 打回修前:合成的行尾整段當成元素(字串那一段不弱化,顏色跟著名字)。只動直接裝字的合成行尾 —— 修前弄丟弱化色的就是那段字串;
        // 裝的全是元素的合成行尾(ItemContent 傳時間 + Badge)修前修後一樣,動它會紅在另一條(沒寫顏色的元素;BL-787 起才判),那條由 (v) 證明
        if (sabotage === 'merge-fragment' && parts > 1 && directText) layer.style.setProperty('color', getComputedStyle(content).color, 'important')
        if (sabotage === 'no-layer-font') layer.style.setProperty('font-size', 'inherit', 'important')
        // (tb) 沒有說明的列也套說明那一級的小字(改規則前的樣子)→ 只動期望值 = 名字、而且名字比說明那一級大的列
        if (sabotage === 'bare-small' && !content.hasAttribute('data-item-desc')) layer.style.setProperty('font-size', fs(content) > body + 0.5 ? 'var(--font-body-size)' : 'var(--font-caption-size)', 'important')
        if (sabotage === 'plain-fg') layer.style.setProperty('color', getComputedStyle(content).color, 'important')
        const labelFs = fs(content)
        const mode = content.dataset.itemText
        const lg = labelFs > body + 0.5
        const bare = !content.hasAttribute('data-item-desc')
        const expected = bare ? labelFs : lg ? body : mode === 'scanning' ? caption : body
        const probe = (cls) => { const e = document.createElement('span'); if (cls) e.className = cls; e.textContent = '字'; layer.append(e); const cs = getComputedStyle(e); const v = { fs: parseFloat(cs.fontSize), color: cs.color }; e.remove(); return v }
        const iconProbe = (cls) => { const e = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); if (cls) e.setAttribute('class', cls); layer.append(e); const color = getComputedStyle(e).color; e.remove(); return color }
        const plainProbe = probe('')
        const part = layers.length > 1 ? `[${layers.indexOf(layer) + 1}/${layers.length}]` : ''
        out.push({ label: `${label}${part}`, text: (layer.textContent || text).trim().slice(0, 12), hasLayer: true, hasText: !!text, parts, disabled: !!slot.closest('[aria-disabled="true"], [data-disabled]'), mode, lg, bare, labelFs, expected, layerFs: fs(layer), plainFs: plainProbe.fs, plainColor: plainProbe.color, ownFs: probe('text-h4').fs, own, ownColor: probe('text-foreground').color, ownColorRef, iconColor: iconProbe(''), iconOwnColor: iconProbe('text-fg-muted'), directText, color: getComputedStyle(layer).color, muted, labelColor: getComputedStyle(content).color })
      }
    }
    return { out, errors }
  }
  const base = measure(null)
  const samples = [base]
  for (const control of controls) {
    const undo = []
    try { samples.push(measure(control, undo)) }
    finally { for (const restore of undo.reverse()) restore() }
    if (JSON.stringify(measure(null)) !== JSON.stringify(base)) {
      return { error: '行尾字級對照組未還原到同一份讀數 ' + control }
    }
  }
  return { samples }
}
/** 判定(純函式):一個第一行行尾 */
export function judgeLineEndFont(p, tol = 0.25) {
  if (!p.hasLayer) return p.hasText ? { ok: false, why: `第一行行尾「${p.text}」有字卻沒有裝字的那一層(字級 / 弱化色沒有人給;BL-754 修前 MenuItem tag 的樣子)` } : { ok: true, why: '第一行行尾沒有字' }
  const want = `${p.mode === 'scanning' ? '快速找' : '閱讀'}${p.lg ? '・大尺寸' : ''}${p.bare ? '・沒有說明(跟名字一樣大)' : ''}的列 ${p.expected}`
  if (Math.abs(p.layerFs - p.expected) > tol) return { ok: false, why: `行尾那一層字級 ${p.layerFs},應同這一列的說明(${want};名字 ${p.labelFs})` }
  if (Math.abs(p.plainFs - p.expected) > tol) return { ok: false, why: `行尾裡沒寫字級的元素 ${p.plainFs},應繼承說明那一級(${want})` }
  if (Math.abs(p.ownFs - p.own) > tol) return { ok: false, why: `行尾裡自帶字級的元素被蓋成 ${p.ownFs},應照它自己 ${p.own}(這是預設,消費者蓋得過)` }
  if (!p.disabled && p.directText && p.color !== p.muted) return { ok: false, why: `行尾直接裝的字顏色 ${p.color},應弱化色 ${p.muted}` }
  if (!p.disabled && p.plainColor !== p.muted) return { ok: false, why: `行尾裡沒寫顏色的元素 ${p.plainColor},應繼承弱化色 ${p.muted}(兩條寫法相同)` }
  if (!p.disabled && p.iconColor !== p.labelColor) return { ok: false, why: `行尾直接放的圖示 ${p.iconColor},應照名字的顏色 ${p.labelColor}(圖示不改顏色)` }
  if (!p.disabled && p.iconOwnColor !== p.muted) return { ok: false, why: `行尾裡自帶顏色的圖示被蓋成 ${p.iconOwnColor},應照它自己 ${p.muted}` }
  if (!p.disabled && p.ownColor !== p.ownColorRef) return { ok: false, why: `行尾裡自帶顏色的元素被蓋成 ${p.ownColor},應照它自己 ${p.ownColorRef}` }
  return { ok: true, why: `行尾字級 ${p.layerFs}(${want})、沒寫字級的元素 ${p.plainFs}、自帶字級的元素 ${p.ownFs}${p.directText ? '、直接裝的字弱化色' : ''}` }
}
const F_COLORS = { muted: 'rgb(100, 100, 100)', plainColor: 'rgb(100, 100, 100)', ownColor: 'rgb(0, 0, 0)', ownColorRef: 'rgb(0, 0, 0)', labelColor: 'rgb(0, 0, 0)', iconColor: 'rgb(0, 0, 0)', iconOwnColor: 'rgb(100, 100, 100)' }
const F_JUDGE_TABLE = [
  ['快速找的列,行尾跟名字一樣大(修前)', { ...F_COLORS, hasLayer: true, mode: 'scanning', lg: false, labelFs: 14, expected: 12, layerFs: 14, plainFs: 14, ownFs: 16, own: 16 }, false],
  ['快速找的列,行尾同說明 12(修後)', { ...F_COLORS, hasLayer: true, mode: 'scanning', lg: false, labelFs: 14, expected: 12, layerFs: 12, plainFs: 12, ownFs: 16, own: 16 }, true],
  ['大尺寸的列,行尾 16 跟名字一樣大(修前)', { ...F_COLORS, hasLayer: true, mode: 'reading', lg: true, labelFs: 16, expected: 14, layerFs: 16, plainFs: 16, ownFs: 16, own: 16 }, false],
  ['沒有說明的列,行尾也用說明那一級的小字(改規則前)', { ...F_COLORS, hasLayer: true, bare: true, mode: 'scanning', lg: false, labelFs: 14, expected: 14, layerFs: 12, plainFs: 12, ownFs: 16, own: 16 }, false],
  ['沒有說明的列,行尾跟名字一樣大(現行)', { ...F_COLORS, hasLayer: true, bare: true, mode: 'scanning', lg: false, labelFs: 14, expected: 14, layerFs: 14, plainFs: 14, ownFs: 16, own: 16 }, true],
  ['自帶字級的元素被蓋掉', { ...F_COLORS, hasLayer: true, mode: 'scanning', lg: false, labelFs: 14, expected: 12, layerFs: 12, plainFs: 12, ownFs: 12, own: 16 }, false],
  ['MenuItem tag 純文字沒套弱化色(R2 修前)', { ...F_COLORS, hasLayer: true, mode: 'scanning', lg: false, labelFs: 14, expected: 12, layerFs: 12, plainFs: 12, ownFs: 16, own: 16, directText: true, color: 'rgb(0, 0, 0)' }, false],
  ['有字卻沒有裝字的那一層', { hasLayer: false, hasText: true, text: '9 人' }, false],
  ['DropdownMenuItem tag + badge 合成,字串那一段沒弱化(必修 ① 修前)', { ...F_COLORS, hasLayer: true, parts: 2, mode: 'scanning', lg: false, labelFs: 14, expected: 12, layerFs: 12, plainFs: 12, ownFs: 16, own: 16, directText: true, color: 'rgb(0, 0, 0)' }, false],
  ['DropdownMenuItem tag + badge 合成,字串那一段弱化(修後)', { ...F_COLORS, hasLayer: true, parts: 2, mode: 'scanning', lg: false, labelFs: 14, expected: 12, layerFs: 12, plainFs: 12, ownFs: 16, own: 16, directText: true, color: 'rgb(100, 100, 100)' }, true],
  ['沒寫顏色的元素照名字的顏色(BL-787 修前的 MenuItem tag)', { ...F_COLORS, hasLayer: true, mode: 'scanning', lg: false, labelFs: 14, expected: 12, layerFs: 12, plainFs: 12, ownFs: 16, own: 16, plainColor: 'rgb(0, 0, 0)' }, false],
  ['沒寫顏色的元素繼承弱化色(修後)', { ...F_COLORS, hasLayer: true, mode: 'scanning', lg: false, labelFs: 14, expected: 12, layerFs: 12, plainFs: 12, ownFs: 16, own: 16 }, true],
  ['自帶顏色的元素被蓋成弱化色', { ...F_COLORS, hasLayer: true, mode: 'scanning', lg: false, labelFs: 14, expected: 12, layerFs: 12, plainFs: 12, ownFs: 16, own: 16, ownColor: 'rgb(100, 100, 100)' }, false],
  ['圖示跟著變弱化色(BL-787 第一次改反)', { ...F_COLORS, hasLayer: true, mode: 'scanning', lg: false, labelFs: 14, expected: 12, layerFs: 12, plainFs: 12, ownFs: 16, own: 16, iconColor: 'rgb(100, 100, 100)' }, false],
  ['圖示自帶的顏色被蓋成名字的顏色', { ...F_COLORS, hasLayer: true, mode: 'scanning', lg: false, labelFs: 14, expected: 12, layerFs: 12, plainFs: 12, ownFs: 16, own: 16, iconOwnColor: 'rgb(0, 0, 0)' }, false],
  ['停用的列顏色不在這裡判', { ...F_COLORS, hasLayer: true, disabled: true, mode: 'scanning', lg: false, labelFs: 14, expected: 12, layerFs: 12, plainFs: 12, ownFs: 16, own: 16, plainColor: 'rgb(180, 180, 180)' }, true],
]
async function runFont(page, sv, selftest) {
  const controls = selftest ? FONT_CONTROLS.map(([, name]) => name) : []
  const runs = new Map([null, ...controls].map(name => [name, { rows: [], instrument: [] }]))
  for (const t of [...F_TARGETS, F_SIZE_MATRIX]) {
    const url = `${sv.origin}/iframe.html?id=${encodeURIComponent(t.id)}&viewMode=story&globals=${encodeURIComponent('theme:light;density:md')}`
    let res
    try {
      res = await openStory(page, url, { settleFrames: 10, notFound: sv.notFound, waitFor: ([sel]) => !!document.querySelector(sel), waitForArg: t.waitFor, probe: measureLineEndFont, probeArg: { controls, scope: t.scope ?? null } })
    } catch (error) {
      if (!(error instanceof StoryRenderInstrumentError)) throw error
      runs.get(null).instrument.push(`${t.id}:${error.message}`)
      continue
    }
    const { error, samples } = res.probe ?? {}
    if (error || !Array.isArray(samples) || samples.length !== runs.size ||
        !samples.every(s => Array.isArray(s?.out) && Array.isArray(s?.errors))) {
      runs.get(null).instrument.push(`${t.id}:${error || '行尾字級對照組缺少量測結果'}`)
      continue
    }
    let i = 0
    for (const { rows, instrument } of runs.values()) {
      const sample = samples[i++]
      for (const e of sample.errors) instrument.push(`${t.id}:${e}`)
      for (const p of sample.out) { const j = judgeLineEndFont(p); rows.push({ ...p, ok: j.ok, why: j.why, label: `行尾字級「${p.label}」@ ${t.id.replace('design-system-', '')}` }) }
    }
  }
  for (const run of runs.values()) run.instrument.push(...fontCoverage(run.rows))
  return runs
}
function fontCoverage(rows) {
  const n = {
    smaller: rows.filter((r) => r.hasLayer && !r.lg && r.expected < r.labelFs - 0.5).length,
    direct: rows.filter((r) => r.directText).length,
    reading: rows.filter((r) => r.mode === 'reading').length,
    combo: rows.filter((r) => r.parts > 1 && r.directText).length,
    lg: rows.filter((r) => r.lg && r.hasLayer && r.hasText).length,
    bare: rows.filter((r) => r.bare && r.mode === 'scanning' && r.directText).length,
  }
  const names = { smaller: '期望值比名字小的列(快速找 md)', direct: '直接裝字的那一層', reading: '閱讀的列', combo: '合成行尾(tag + badge)裡直接裝字的那一層', lg: '大尺寸(lg)的文字行尾', bare: '快速找、沒有說明、直接裝字的行尾' }
  return Object.entries(F_MIN).filter(([k, min]) => n[k] < min)
    .map(([k, min]) => `行尾字級段:${names[k]}只量到 ${n[k]} 個(下限 ${min})`)
}

// ══ 200% 放大段(2026-12-20,0.1.0-beta.168 BL-754 suggestion「驗 row-suffix-first-line-invariant 與 200% 放大」;row 包核對必修 ②)══
// 保證:瀏覽器放大到 200%(版面寬度 = CSS px 減半;同一頁的視窗寬 1280 → 640,WCAG 1.4.4 Resize Text)時,第一行行尾
//       (1) 不超出這一列的右緣(不溢出)、(2) 不壓到名字(名字的盒右緣 ≤ 行尾左緣)、(3) 仍對名字第一行的中線(± TOL)。
// 量哪裡:行尾字級段共用的 story(F_TARGETS，不含尺寸對照表),每個看得見的第一行行尾一處;列 = 最近的 menuitem / option / row,沒有就用內容欄的上一層。
// 紅:任一處三條之一不成立;任一則 story 一個第一行行尾都沒量到 = 儀器失效(沒量到 ≠ 沒有錯)。
// 對照組(--selftest):判定表(純函式,本機不需要 storybook 也跑);瀏覽器 (y) 行尾往右推 48px → 每一處紅在溢出、(z) 行尾往下移 4px → 每一處紅在中線。
const Z_VIEWPORT = { width: 640, height: 900 }
function measureZoomLineEnd({ sabotage, scope }) {
  const out = []
  const errors = []
  const root = (scope && document.querySelector(scope)) || document.querySelector('#storybook-root') || document.body
  const seen = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 }
  const slots = [...root.querySelectorAll('[data-item-slot="label-line-end"]')].filter((s) => seen(s) && !s.parentElement.closest('[data-item-slot]'))
  for (const slot of slots) {
    if (sabotage === 'zoom-push') slot.style.setProperty('margin-right', '-48px', 'important')
    if (sabotage === 'zoom-shift') slot.style.setProperty('transform', 'translateY(4px)', 'important')
    const content = slot.closest('[data-item-text]') ?? slot.parentElement?.querySelector(':scope > [data-item-text]')
    if (!content) { errors.push(`第一行行尾「${slot.textContent.trim().slice(0, 12)}」找不到這一列的內容欄 [data-item-text]`); continue }
    // 名字:行尾排在內容欄裡時是同一行的第一個子元素;行尾在內容欄外時是內容欄第一行的第一個子元素
    const labelEl = slot.closest('[data-item-text]') ? slot.parentElement.firstElementChild : (content.firstElementChild?.firstElementChild ?? content.firstElementChild ?? content)
    const row = slot.closest('[role="menuitem"],[role="option"],[role="row"],li') ?? content.parentElement
    const range = document.createRange()
    range.selectNodeContents(labelEl)
    const lines = [...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0)
    if (!lines.length || labelEl === slot) { errors.push(`第一行行尾「${slot.textContent.trim().slice(0, 12)}」找不到名字的第一行`); continue }
    const top = Math.min(...lines.map((r) => r.top))
    const first = lines.filter((r) => Math.abs(r.top - top) < 1)
    const firstMid = (Math.min(...first.map((r) => r.top)) + Math.max(...first.map((r) => r.bottom))) / 2
    const sr = slot.getBoundingClientRect()
    const lr = labelEl.getBoundingClientRect()
    const rr = row.getBoundingClientRect()
    out.push({ label: (labelEl.textContent || '').trim().slice(0, 14), text: slot.textContent.trim().slice(0, 12), slotLeft: sr.left, slotRight: sr.right, slotMid: (sr.top + sr.bottom) / 2, labelRight: lr.right, rowRight: rr.right, firstMid, viewport: window.innerWidth })
  }
  return { out, errors }
}
/** 判定(純函式):200% 放大時的一個第一行行尾 */
export function judgeZoomLineEnd(p, tol = TOL) {
  if (p.slotRight > p.rowRight + tol) return { ok: false, why: `行尾右緣 ${p.slotRight.toFixed(1)} 超出這一列的右緣 ${p.rowRight.toFixed(1)}(溢出)` }
  if (p.labelRight > p.slotLeft + tol) return { ok: false, why: `名字的盒右緣 ${p.labelRight.toFixed(1)} 壓到行尾左緣 ${p.slotLeft.toFixed(1)}` }
  if (Math.abs(p.slotMid - p.firstMid) > tol) return { ok: false, why: `行尾中線 ${p.slotMid.toFixed(1)} 不對名字第一行的中線 ${p.firstMid.toFixed(1)}(差 ${(p.slotMid - p.firstMid).toFixed(1)})` }
  return { ok: true, why: `不溢出、不壓名字、對第一行中線(差 ${(p.slotMid - p.firstMid).toFixed(1)})` }
}
const Z_JUDGE_TABLE = [
  ['行尾在列內、名字在左、對第一行中線', { slotLeft: 560, slotRight: 600, slotMid: 20, labelRight: 540, rowRight: 608, firstMid: 20.4 }, true],
  ['行尾超出這一列的右緣(放大後溢出)', { slotLeft: 600, slotRight: 650, slotMid: 20, labelRight: 540, rowRight: 608, firstMid: 20 }, false],
  ['名字的盒蓋到行尾(放大後壓字)', { slotLeft: 560, slotRight: 600, slotMid: 20, labelRight: 580, rowRight: 608, firstMid: 20 }, false],
  ['行尾掉到名字第二行(放大後名字換行、行尾沒跟第一行)', { slotLeft: 560, slotRight: 600, slotMid: 30, labelRight: 540, rowRight: 608, firstMid: 20 }, false],
]
/**
 * 列尾高度跟著變段(BL-1333):列尾最高的那一樣過 24px 之後只因內距、或包在沒有盒子的那一層裡變高變矮 → 列尾要跟著換對齊(ROW_END_BLOCK_WHEN_DESCRIBED)。
 * 量法:取一顆列尾,把它裡面的東西換成一塊 20px 的(直接放 / 外面包一層 display: contents),再改高度,看外框的類名有沒有跟著換。
 * 對照組 (tf):觀察者只看內容寬、收不到列尾外框與包裝裡面的(= 修前)→ 兩步「變高」都必須紅、其餘照綠。
 */
const TALL_FOLLOW = { story: 'design-system-patterns-item-anatomy--row-end-positions', deaf: 'row-end-deaf', className: ' [[data-item-desc=scanning]~&]:h-' }
async function runTallFollow(page, sv, query = '') {
  const rows = [], instrument = []
  try {
    await openStory(page, `${sv.origin}/iframe.html?id=${encodeURIComponent(TALL_FOLLOW.story)}&viewMode=story${query}`, { settleFrames: 10, notFound: sv.notFound, waitFor: '[data-item-slot="row-end"]' })
  } catch (error) {
    if (!(error instanceof StoryRenderInstrumentError)) throw error
    return { rows, instrument: [`${TALL_FOLLOW.story}:${error.message}`] }
  }
  const steps = await page.evaluate(async (token) => {
    const settle = () => new Promise((done) => { let n = 0; const tick = () => (++n > 10 ? done() : requestAnimationFrame(tick)); tick() })
    const end = document.querySelector('[data-item-slot="row-end"]')
    const out = []
    const step = async (what, act, want) => { act(); await settle(); out.push({ what, want, height: block.offsetHeight, tall: end.className.includes(token) }) }
    let block = document.createElement('span')
    const wrap = document.createElement('span')
    block.style.cssText = 'display:block;width:20px;height:20px;box-sizing:content-box'
    wrap.style.display = 'contents'
    await step('換成 20 高的', () => end.replaceChildren(block), false)
    await step('只有內距變:20 → 28', () => { block.style.paddingTop = '8px' }, true)
    await step('內距拿掉:28 → 20', () => { block.style.paddingTop = '' }, false)
    // 換一塊新的:同一塊搬進包裝裡,先前掛在它身上的監看還跟著
    await step('外面包一層沒有盒子的,仍是 20', () => { block = block.cloneNode(); wrap.append(block); end.replaceChildren(wrap) }, false)
    await step('包裝裡的變高:20 → 28', () => { block.style.height = '28px' }, true)
    await step('包裝裡的變矮:28 → 20', () => { block.style.height = '20px' }, false)
    return out
  }, TALL_FOLLOW.className)
  for (const m of steps) {
    if ((m.height > 24) !== m.want) instrument.push(`列尾高度跟著變「${m.what}」:高 ${m.height},不是要量的情況`)
    rows.push({ label: m.what, up: m.want, ok: m.tall === m.want, why: `高 ${m.height},列尾${m.tall ? '照兩行字中間' : '照第一行'}` })
  }
  return { rows, instrument }
}

async function runZoom(page, sv, sabotage) {
  const rows = []
  const instrument = []
  await page.setViewportSize(Z_VIEWPORT)
  try {
    for (const t of F_TARGETS) {
      const url = `${sv.origin}/iframe.html?id=${encodeURIComponent(t.id)}&viewMode=story&globals=${encodeURIComponent('theme:light;density:md')}`
      let res
      try {
        res = await openStory(page, url, { settleFrames: 10, notFound: sv.notFound, waitFor: ([sel]) => !!document.querySelector(sel), waitForArg: t.waitFor, probe: measureZoomLineEnd, probeArg: { sabotage, scope: t.scope ?? null } })
      } catch (error) {
        if (!(error instanceof StoryRenderInstrumentError)) throw error
        instrument.push(`${t.id}:${error.message}`)
        continue
      }
      for (const e of res.probe.errors) instrument.push(`${t.id}:${e}`)
      if (!res.probe.out.length) instrument.push(`${t.id}:200% 放大段一個第一行行尾都沒量到`)
      for (const p of res.probe.out) {
        if (p.viewport > Z_VIEWPORT.width + 1) instrument.push(`${t.id}:頁面寬 ${p.viewport},不是放大 200% 的 ${Z_VIEWPORT.width}`)
        const j = judgeZoomLineEnd(p)
        rows.push({ ...p, ok: j.ok, why: j.why, label: `200%「${p.label}」@ ${t.id.replace('design-system-', '')}` })
      }
    }
  } finally {
    await page.setViewportSize({ width: 1280, height: 900 })
  }
  return { rows, instrument }
}

// ── 跑 ──
const problems = []
if (SELFTEST) {
  for (const [name, p, expectOk] of JUDGE_TABLE) {
    const j = judgeProbe(p)
    if (j.ok === expectOk) console.log(`✓ 對照組 (a):${name} → ${expectOk ? '綠' : '紅'}(${j.why})`)
    else problems.push(`對照組 (a):${name} 應${expectOk ? '綠' : '紅'},實得 ${j.ok ? '綠' : '紅'}(${j.why})`)
  }
  // 純函式判定表(本機不需要 storybook):行尾字級段 (w)、200% 放大段 (zt)
  for (const [name, p, expectOk] of F_JUDGE_TABLE) {
    const j = judgeLineEndFont(p)
    if (j.ok === expectOk) console.log(`✓ 對照組 (w):${name} → ${expectOk ? '綠' : '紅'}(${j.why})`)
    else problems.push(`對照組 (w):${name} 應${expectOk ? '綠' : '紅'},實得 ${j.ok ? '綠' : '紅'}(${j.why})`)
  }
  for (const [name, p, expectOk] of Z_JUDGE_TABLE) {
    const j = judgeZoomLineEnd(p)
    if (j.ok === expectOk) console.log(`✓ 對照組 (zt):${name} → ${expectOk ? '綠' : '紅'}(${j.why})`)
    else problems.push(`對照組 (zt):${name} 應${expectOk ? '綠' : '紅'},實得 ${j.ok ? '綠' : '紅'}(${j.why})`)
  }
}

// 被量的元件與每一則 story 的原始檔都列進來:示範列的修正只在 story 檔裡,漏列 = 量到舊建置還以為是新的
requireFreshStorybookBuild(S, [
  'packages/design-system/src/components/Sidebar/sidebar.tsx',
  'packages/design-system/src/components/Sidebar/sidebar.stories.tsx',
  'packages/design-system/src/components/Sidebar/sidebar.anatomy.stories.tsx',
  'packages/design-system/src/components/Switch/switch.tsx',
  'packages/design-system/src/components/Switch/switch.stories.tsx',
  'packages/design-system/src/components/Switch/switch.anatomy.stories.tsx',
  'packages/design-system/src/patterns/element-anatomy/item-anatomy.tsx',
  'packages/design-system/src/patterns/element-anatomy/item-anatomy.stories.tsx',
  'packages/design-system/src/stories-helpers/scene/project-members.tsx',
  'packages/design-system/src/components/Button/button.stories.tsx',
  'packages/design-system/src/components/ProgressBar/progress-bar.principles.stories.tsx',
  'packages/design-system/src/components/Slider/slider.principles.stories.tsx',
  'packages/design-system/src/components/DropdownMenu/dropdown-menu.anatomy.stories.tsx',
  'packages/design-system/src/components/DropdownMenu/dropdown-menu.stories.tsx',
  'packages/design-system/src/components/DropdownMenu/dropdown-menu.tsx',
  'packages/design-system/src/components/Menu/menu-item.tsx',
  'packages/design-system/src/components/Command/command.tsx',
  'packages/design-system/src/components/Command/command.stories.tsx',
  'packages/design-system/src/components/Notice/notice.tsx',
  'packages/design-system/src/components/Alert/alert.tsx',
  'packages/design-system/src/components/Alert/alert.stories.tsx',
  'packages/design-system/src/components/Alert/alert.anatomy.stories.tsx',
  'packages/design-system/src/components/Toast/toast.tsx',
  'packages/design-system/src/components/Toast/toast.stories.tsx',
  // 水平段另外量的
  'packages/design-system/src/components/TreeView/tree-view.tsx',
  'packages/design-system/src/components/TreeView/tree-view.stories.tsx',
  'packages/design-system/src/components/FileItem/file-item.tsx',
  'packages/design-system/src/components/FileItem/file-item.stories.tsx',
  'packages/design-system/src/components/Select/select.tsx',
  'packages/design-system/src/components/Select/select.stories.tsx',
  'packages/design-system/src/components/Field/field-wrapper.tsx',
  // 前綴段另外量的
  'packages/design-system/src/components/Menu/menu-item.stories.tsx',
  'packages/design-system/src/components/Menu/menu-item.anatomy.stories.tsx',
  'packages/design-system/src/components/SelectionControl/selection-item.tsx',
  'packages/design-system/src/components/SelectionControl/selection-item.stories.tsx',
  'packages/design-system/src/components/SelectionControl/selection-item.anatomy.stories.tsx',
  'packages/design-system/src/components/Checkbox/checkbox.tsx',
  'packages/design-system/src/components/Checkbox/checkbox-group.tsx',
  'packages/design-system/src/components/RadioGroup/radio-group.tsx',
  'packages/design-system/src/components/Avatar/avatar.tsx',
  // 位置段另外量的(分享對話框裡的成員清單、名字後面的標籤、行尾的未讀數)
  'packages/design-system/src/components/Dialog/dialog.tsx',
  'packages/design-system/src/components/Tag/tag.tsx',
  'packages/design-system/src/components/Badge/badge.tsx',
])
const sv = await startA11yStaticServer({ rootDirectory: S, defaultFile: 'iframe.html' })
process.once('exit', (code) => { if (code && sv.notFound.length) console.error('同源 404:', [...new Set(sv.notFound)].join(', ')) })
const br = await launchBrowserOrSkip({}, { cleanup: () => sv.stop() })
const page = await br.newPage({ viewport: { width: 1280, height: 900 } })
const finish = async (code) => { await br.close(); await sv.stop(); process.exit(code) }

const base = await runPages(page, sv, null)
const hBase = await runHorizontal(page, sv, null)
const pBase = await runPrefix(page, sv, null)
const sBase = await runSlots(page, sv, null)
const rBase = await runReading(page, sv, null)
const fontRuns = await runFont(page, sv, SELFTEST)
const fBase = fontRuns.get(null)
const zBase = await runZoom(page, sv, null)
const tBase = await runTallFollow(page, sv)
if (JSON_OUT) writeFileSync(JSON_OUT, JSON.stringify({ vertical: base.rows, horizontal: hBase.rows, prefix: pBase.rows, slots: sBase.rows, reading: rBase.rows, lineEndFont: fBase.rows, zoom200: zBase.rows }, null, 1))
if (SELFTEST) {
  for (const [name, p, expectOk] of H_JUDGE_TABLE) {
    const j = judgeHorizontal(p)
    if (j.ok === expectOk) console.log(`✓ 對照組 (e):${name} → ${expectOk ? '綠' : '紅'}(${j.why})`)
    else problems.push(`對照組 (e):${name} 應${expectOk ? '綠' : '紅'},實得 ${j.ok ? '綠' : '紅'}(${j.why})`)
  }
  for (const [name, p, expectOk] of P_JUDGE_TABLE) {
    const j = judgePrefix(p)
    if (j.ok === expectOk) console.log(`✓ 對照組 (g):${name} → ${expectOk ? '綠' : '紅'}(${j.why})`)
    else problems.push(`對照組 (g):${name} 應${expectOk ? '綠' : '紅'},實得 ${j.ok ? '綠' : '紅'}(${j.why})`)
  }
  for (const [name, p, expectOk] of S_JUDGE_TABLE) {
    const j = judgeSlot(p)
    if (j.ok === expectOk) console.log(`✓ 對照組 (i):${name} → ${expectOk ? '綠' : '紅'}(${j.why})`)
    else problems.push(`對照組 (i):${name} 應${expectOk ? '綠' : '紅'},實得 ${j.ok ? '綠' : '紅'}(${j.why})`)
  }
}
// 一般檢查與自測共用完整的原始讀數和判定。單跑時逐筆列出，自測只列出失敗細節。
if (!SELFTEST) {
  for (const r of base.rows) console.log(`${r.ok ? '✓' : '✗'} ${r.label}:${r.why}`)
  for (const r of hBase.rows) console.log(`${r.ok ? '✓' : '✗'} [水平] ${r.label}:${r.why}`)
  for (const r of pBase.rows) console.log(`${r.ok ? '✓' : '✗'} [前綴] ${r.label}:${r.why}`)
  if (pBase.skipped) console.log(`  [前綴] label 換成兩行以上的列不量(公式只算一行 label):${pBase.skipped} 列`)
  for (const r of sBase.rows) console.log(`${r.ok ? '✓' : '✗'} [位置] ${r.label}:${r.why}`)
  if (sBase.skipped) console.log(`  [位置] label 換成兩行以上的列不量列尾(公式只算一行 label):${sBase.skipped} 列`)
  for (const r of rBase.rows) console.log(`${r.ok ? '✓' : '✗'} [讀屏] ${r.label}:${r.why}`)
  for (const r of fBase.rows) console.log(`${r.ok ? '✓' : '✗'} [行尾字級] ${r.label}:${r.why}`)
  for (const r of zBase.rows) console.log(`${r.ok ? '✓' : '✗'} [200%] ${r.label}:${r.why}`)
  for (const r of tBase.rows) console.log(`${r.ok ? '✓' : '✗'} [列尾跟著變] ${r.label}:${r.why}`)
}
const bad = base.rows.filter((r) => !r.ok)
if (bad.length) problems.push(`${bad.length} 處圖示中線沒有對齊第一行文字:\n    ${bad.map((r) => `${r.label}:${r.why}`).join('\n    ')}`)
const hBad = hBase.rows.filter((r) => !r.ok)
if (hBad.length) problems.push(`${hBad.length} 處右端後綴與內容的最小距離不等於列的右內距(或欄位箭頭不是 ${FIELD_GAP}):\n    ${hBad.map((r) => `${r.label}:${r.why}`).join('\n    ')}`)
const pBad = pBase.rows.filter((r) => !r.ok)
if (pBad.length) problems.push(`${pBad.length} 處列首頭像沒有照 24px 閾值對齊(> 24px + 說明 → 文字塊中心;其餘 → 第一行):\n    ${pBad.map((r) => `${r.label}:${r.why}`).join('\n    ')}`)
const sBad = sBase.rows.filter((r) => !r.ok)
if (sBad.length) problems.push(`${sBad.length} 處沒有照「列後面的東西:三個位置」(名字後面 / 行尾對自己那一行,列尾跟前綴同一條線,大前綴 + 說明的列行尾和列尾不同時出現):\n    ${sBad.map((r) => `${r.label}:${r.why}`).join('\n    ')}`)
const tBad = tBase.rows.filter((r) => !r.ok)
if (tBad.length) problems.push(`${tBad.length} 處列尾變高變矮之後沒有跟著換對齊(BL-1333):\n    ${tBad.map((r) => `${r.label}:${r.why}`).join('\n    ')}`)
const zBad = zBase.rows.filter((r) => !r.ok)
if (zBad.length) problems.push(`${zBad.length} 處放大 200% 時第一行行尾溢出、壓到名字或不對第一行中線(BL-754「驗 200% 放大」;WCAG 1.4.4):\n    ${zBad.map((r) => `${r.label}:${r.why}`).join('\n    ')}`)
const fBad = fBase.rows.filter((r) => !r.ok)
if (fBad.length) problems.push(`${fBad.length} 處第一行行尾的字級 / 顏色沒有照 row-suffix.spec.md「怎麼寫」行尾的純文字那一條(字級同這一列的說明、自帶字級照它自己、純文字弱化色):\n    ${fBad.map((r) => `${r.label}:${r.why}`).join('\n    ')}`)
const rBad = rBase.rows.filter((r) => !r.ok)
if (rBad.length) problems.push(`${rBad.length} 處選項的讀屏順序與畫面不符、或位置盒裡有停得下的東西(row-suffix.spec.md「怎麼寫」讀屏念選項的順序):\n    ${rBad.map((r) => `${r.label}:${r.why}`).join('\n    ')}`)
if (base.instrument.length || hBase.instrument.length || pBase.instrument.length || sBase.instrument.length || rBase.instrument.length || fBase.instrument.length || zBase.instrument.length || tBase.instrument.length) {
  console.error(`\n✗ ${INSTRUMENT_FAIL_MARKER}(沒量到 ≠ 沒有錯):\n  ${[...base.instrument, ...hBase.instrument, ...pBase.instrument, ...sBase.instrument, ...rBase.instrument, ...fBase.instrument, ...zBase.instrument, ...tBase.instrument].join('\n  ')}`)
  if (problems.length) console.log(`\n✗ 列上圖示對齊第一行文字:\n  ${problems.join('\n  ')}`)
  await finish(1)
}
if (SELFTEST) {
  // 先確認未破壞的頁面與判定表全部通過，再跑其餘對照組。
  if (problems.length) {
    console.log(`\n✗ 列上圖示對齊第一行文字:\n  ${problems.join('\n  ')}`)
    await finish(1)
  }
  await page.addInitScript((flag) => {
    if (!location.search.includes(flag)) return
    const size = ResizeObserver.prototype.observe
    ResizeObserver.prototype.observe = function (el) { if (!el.matches('[data-item-slot="row-end"]') && getComputedStyle(el.parentElement ?? el).display !== 'contents') size.call(this, el) }
  }, TALL_FOLLOW.deaf)
  const tRun = await runTallFollow(page, sv, `&${TALL_FOLLOW.deaf}`)
  if (tRun.instrument.length) { console.error(`\n✗ ${INSTRUMENT_FAIL_MARKER}(對照組 tf):\n  ${tRun.instrument.join('\n  ')}`); await finish(1) }
  const tOff = tRun.rows.filter((r) => r.ok === r.up)
  if (tRun.rows.length === tBase.rows.length && tOff.length === 0) console.log(`✓ 對照組 (tf)「觀察者只看內容寬、收不到包裝裡面的(BL-1333 修前)」→ 變高的 ${tRun.rows.filter((r) => r.up).length} 步全紅、其餘照綠`)
  else problems.push(`對照組 (tf) 沒有剛好讓變高的每一步紅 —— 量具無效;不符的:${tOff.map((r) => `${r.label}(${r.why})`).join(' / ')}`)
  for (const [name, sabotage, isRed, explain] of PAGE_SABOTAGE) {
    const run = await runPages(page, sv, sabotage)
    if (run.instrument.length) { console.error(`\n✗ ${INSTRUMENT_FAIL_MARKER}(對照組「${name}」):\n  ${run.instrument.join('\n  ')}`); await finish(1) }
    const red = run.rows.filter((r) => !r.ok)
    if (isRed(run, base)) console.log(`✓ 對照組「${name}」→ ${red.length} / ${run.rows.length} 處紅${red[0] ? `(例:${red[0].label}:${red[0].why})` : ''}`)
    else {
      // 位移不是 3 的(例:旋轉中的圖示量到 3·cos θ)逐一列出,不只列「沒紅的」
      const off = explain ? explain(run, base) : run.rows.map((r, i) => ({ r, moved: base.rows[i] ? Math.round((r.delta - base.rows[i].delta) * 100) / 100 : null }))
        .filter(({ r, moved }) => r.ok || moved === null || Math.abs(moved - 3) > 0.25)
      problems.push(`對照組「${name}」沒有讓指定的量測紅(紅 ${red.length} / ${run.rows.length},基準 ${base.rows.length} 處,停住的轉圈 ${run.spun})—— 量具無效;`
        + `不符的:${off.slice(0, 8).map(({ r, moved }) => `${r.label}(${r.why}${moved === null ? '' : `,位移 ${moved}`})`).join(' / ')}`)
    }
  }
  // 水平段:前提 = 未破壞的頁面全綠;對照組 (f) 打回修前 → 每一處都紅,右端後綴 B 回到該列的列距(gap-2 的列 8、頁面列表 12)、欄位 B = 12(± 0.5)
  const hRun = await runHorizontal(page, sv, 'revert')
  if (hRun.instrument.length) { console.error(`\n✗ ${INSTRUMENT_FAIL_MARKER}(對照組 f):\n  ${hRun.instrument.join('\n  ')}`); await finish(1) }
  // 選單被最小寬撐住時(Linux 字窄),最長那一列的字尾 → 開關被最小寬拉開,打回修前也量不到 8 —— 這一格的紅由判定表的「被最小寬撐住、8 < 12」那一列證明,不在頁面對照組裡要求
  const hExempt = (r) => r.kind === 'menu-longest' && r.menuAtMinWidth
  const hOff = hRun.rows.filter((r) => !hExempt(r) && (r.ok || Math.abs(r.B - r.revertTo) > H_TOL))
  if (hRun.rows.length === hBase.rows.length && hRun.rows.length > 0 && hOff.length === 0) {
    const hList = hRun.rows.find((r) => r.kind === 'list-row-end')
    console.log(`✓ 對照組 (f)「右端後綴打回修前(補的內距歸零 / 列鈕讓出扣回 gap 8)、欄位箭頭多推 4px」→ ${hRun.rows.length} / ${hRun.rows.length} 處紅(例:${hRun.rows[0].label}:${hRun.rows[0].why}${hList ? `;${hList.label}:${hList.why}` : ''})`)
  } else {
    problems.push(`對照組 (f) 沒有讓每一處都紅在預期值(${hRun.rows.length} 處,基準 ${hBase.rows.length})—— 量具無效;不符的:${hOff.slice(0, 8).map((r) => `${r.label}(${r.why})`).join(' / ')}`)
  }
  // 對照組 (o)(BL-402):行尾打回 861bae20 之前的 rowPaddingEnd="1rem" → 行尾與字的距離變 16;該紅的 = 正確右內距 A ≠ 16 的每一處(紅在 16),
  // 其餘照綠。頁面列表 = 寬鬆紅(A 24)、標準綠(A 16),與原本的寫法相同;2026-12-20 加了 MenuItem 的行尾(右內距不是 16),
  // 原本寫死「寬鬆紅、標準綠」把它標準密度的正確紅判成量具無效 —— 改成直接比 A,不再拿密度當代理(M37)
  const oRun = await runHorizontal(page, sv, 'line-end-1rem')
  if (oRun.instrument.length) { console.error(`\n✗ ${INSTRUMENT_FAIL_MARKER}(對照組 o):\n  ${oRun.instrument.join('\n  ')}`); await finish(1) }
  const isLoose = (r) => r.label.includes('密度=寬鬆')
  const oLine = oRun.rows.filter((r) => r.kind === 'list-line-end')
  const wantRedO = (r) => r.kind === 'list-line-end' && Math.abs(r.A - 16) > H_TOL
  const oOff = oRun.rows.filter((r) => (wantRedO(r) ? r.ok || Math.abs(r.B - 16) > H_TOL : !r.ok))
  if (oRun.rows.length === hBase.rows.length && oLine.some(isLoose) && oLine.some((r) => !isLoose(r)) && oLine.filter(wantRedO).length >= 3 && oOff.length === 0) {
    const ex = oLine.find((r) => !r.ok)
    console.log(`✓ 對照組 (o)「行尾打回 rowPaddingEnd="1rem"(861bae20 修前)」→ 右內距不是 16 的 ${oLine.filter(wantRedO).length} 處行尾全紅在 16、右內距 16 的 ${oLine.filter((r) => !wantRedO(r)).length} 處照綠、其他 ${oRun.rows.length - oLine.length} 處照綠(例:${ex.label}:${ex.why})`)
  } else {
    problems.push(`對照組 (o) 沒有讓右內距不是 16 的行尾紅在 16、其餘照綠(${oRun.rows.length} 處,基準 ${hBase.rows.length})—— 量具無效;不符的:${oOff.slice(0, 8).map((r) => `${r.label}(${r.why})`).join(' / ')}`)
  }
  // 前綴段:前提 = 未破壞的頁面全綠;對照組 (h) 前綴槽打回一行高 → 每一個 block 列都紅、往上 ≥ 5px,inline 列照綠
  const pRun = await runPrefix(page, sv, 'one-line-slot')
  if (pRun.instrument.length) { console.error(`\n✗ ${INSTRUMENT_FAIL_MARKER}(對照組 h):\n  ${pRun.instrument.join('\n  ')}`); await finish(1) }
  const pOff = pRun.rows.filter((r, i) => r.label !== pBase.rows[i]?.label || (pBase.rows[i].kind === 'block' ? (r.ok || r.delta > -5) : !r.ok))
  const pBlocks = pBase.rows.filter((r) => r.kind === 'block').length
  if (pRun.rows.length === pBase.rows.length && pBlocks > 0 && pOff.length === 0) {
    const ex = pRun.rows.find((r) => !r.ok)
    console.log(`✓ 對照組 (h)「大頭像的前綴槽打回一行高(修前的 h-[1lh])」→ ${pBlocks} 個 block 列全紅、${pRun.rows.length - pBlocks} 個 inline 列照綠(例:${ex.label}:${ex.why})`)
  } else {
    problems.push(`對照組 (h) 沒有讓每一個 block 列紅在預期方向(${pRun.rows.length} 處,基準 ${pBase.rows.length},block ${pBlocks})—— 量具無效;不符的:${pOff.slice(0, 8).map((r) => `${r.label}(${r.why})`).join(' / ')}`)
  }
  // 對照組 (p)(BL-390):每一列的 --item-row-min-h 歸 0(= 修前)→ 自組名單閱讀那一份沒有說明的列(頭像比欄位高大)每一處紅在「超出列」;有說明的列照綠;
  // 其餘沒有說明的大頭像列(MenuItem、快速找那一份:頭像有的剛好等於欄位高)不管
  const pNoMin = await runPrefix(page, sv, 'no-row-min')
  if (pNoMin.instrument.length) { console.error(`\n✗ ${INSTRUMENT_FAIL_MARKER}(對照組 p):\n  ${pNoMin.instrument.join('\n  ')}`); await finish(1) }
  // BL-441 起也含勾選列群組閱讀那一份(RadioGroup「指派值班人」,頭像 40 比欄位高大;SelectionItem 自己設 --item-row-min-h)
  const isSelfBuiltReadingBare = (r) => r.label.includes('mixed-description-rows-probe') && r.textKind === 'reading' && !r.hasDesc
  const isGroupReadingBare = (r) => r.label.includes('mixed-description-groups-probe') && r.group === '指派值班人' && !r.hasDesc
  const isProbeReadingBare = (r) => isSelfBuiltReadingBare(r) || isGroupReadingBare(r)
  const pTarget = pNoMin.rows.filter(isProbeReadingBare)
  const pTargetCounts = [pNoMin.rows.filter(isSelfBuiltReadingBare).length, pNoMin.rows.filter(isGroupReadingBare).length]
  const pNoMinOff = pNoMin.rows.filter((r) => (isProbeReadingBare(r) ? r.ok || !r.why.includes('超出列') : r.hasDesc && !r.ok))
  if (pNoMin.rows.length === pBase.rows.length && pTargetCounts.every((n) => n >= 4) && pNoMinOff.length === 0) {
    console.log(`✓ 對照組 (p)「每一列的 --item-row-min-h 歸 0(BL-390 修前)」→ 自組名單 / 勾選列群組閱讀那一份沒有說明的 ${pTargetCounts.join(' / ')} 列全紅在超出列、有說明的列照綠(例:${pTarget[0].label}:${pTarget[0].why})`)
  } else {
    problems.push(`對照組 (p) 沒有讓自組名單 / 勾選列群組沒有說明的列紅在「超出列」(量到 ${pTargetCounts.join(' / ')} 列,各至少要 4;${pNoMin.rows.length} 處,基準 ${pBase.rows.length})—— 量具無效;不符的:${pNoMinOff.slice(0, 8).map((r) => `${r.label}(${r.why})`).join(' / ')}`)
  }
  // 對照組 (r)(BL-770):拿掉換一欄那一則的行內高度 → 那幾列每一處紅在「對齊盒」,其餘照綠
  const pTall = await runPrefix(page, sv, 'no-tall-box')
  if (pTall.instrument.length) { console.error(`\n✗ ${INSTRUMENT_FAIL_MARKER}(對照組 r):\n  ${pTall.instrument.join('\n  ')}`); await finish(1) }
  const rTarget = pTall.rows.filter((r) => r.tall)
  const rOff = pTall.rows.filter((r) => (r.tall ? r.ok || !r.why.includes('對齊盒') : !r.ok))
  if (pTall.rows.length === pBase.rows.length && rTarget.length >= 4 && rOff.length === 0) {
    console.log(`✓ 對照組 (r)「拿掉換一欄的頭像寫上去的高度」→ ${rTarget.length} 列全紅在對齊盒、其餘 ${pTall.rows.length - rTarget.length} 處照綠(例:${rTarget[0].label}:${rTarget[0].why})`)
  } else {
    problems.push(`對照組 (r) 沒有讓換一欄的列紅在「對齊盒」(${rTarget.length} 列,至少要 4;${pTall.rows.length} 處,基準 ${pBase.rows.length})—— 量具無效;不符的:${rOff.slice(0, 8).map((r) => `${r.label}(${r.why})`).join(' / ')}`)
  }
  // 對照組 (q)(BL-441):uniform 名單裡沒有說明的列頭像打回小頭像 24(= 修前:勾選列群組沒有登記處)→ 這些列每一處紅在「只能用一種頭像」,其餘照綠
  const pSmall = await runPrefix(page, sv, 'bare-small-avatar')
  if (pSmall.instrument.length) { console.error(`\n✗ ${INSTRUMENT_FAIL_MARKER}(對照組 q):\n  ${pSmall.instrument.join('\n  ')}`); await finish(1) }
  const isUniformBare = (r) => r.group && !r.hasDesc
  const qTarget = pSmall.rows.filter(isUniformBare)
  const qGroups = new Set(qTarget.map((r) => r.group))
  const qOff = pSmall.rows.filter((r) => (isUniformBare(r) ? r.ok || !r.why.includes('只能用一種頭像') : !r.ok))
  if (pSmall.rows.length === pBase.rows.length && qGroups.size >= 4 && qOff.length === 0) {
    console.log(`✓ 對照組 (q)「名單裡沒有說明的列頭像打回小頭像 24(BL-441 修前)」→ ${qGroups.size} 份名單沒有說明的 ${qTarget.length} 列全紅在只能用一種頭像、其餘 ${pSmall.rows.length - qTarget.length} 處照綠(例:${qTarget[0].label}:${qTarget[0].why})`)
  } else {
    problems.push(`對照組 (q) 沒有讓名單裡沒有說明的列紅在「只能用一種頭像」(${qGroups.size} 份名單、${qTarget.length} 列,至少要 4 份;${pSmall.rows.length} 處,基準 ${pBase.rows.length})—— 量具無效;不符的:${qOff.slice(0, 8).map((r) => `${r.label}(${r.why})`).join(' / ')}`)
  }
  // 位置段:前提 = 未破壞的頁面全綠;五個頁面對照組各自讓指定的那幾處紅、其餘照綠
  const show = (rows) => rows.slice(0, 8).map((r) => `${r.label}(${r.why})`).join(' / ')
  const same = (run) => run.rows.length === sBase.rows.length && run.rows.every((r, i) => r.label === sBase.rows[i].label && r.kind === sBase.rows[i].kind)
  const slotControl = async (tag, name, sabotage, expectRed, minRed) => {
    const run = await runSlots(page, sv, sabotage)
    if (run.instrument.length) { console.error(`\n✗ ${INSTRUMENT_FAIL_MARKER}(對照組 ${tag}):\n  ${run.instrument.join('\n  ')}`); await finish(1) }
    if (!same(run)) { problems.push(`對照組 (${tag}) 量到的東西與基準對不上(${run.rows.length} 處,基準 ${sBase.rows.length})—— 量具無效`); return }
    const off = run.rows.filter((r, i) => { const want = expectRed(sBase.rows[i], r); return want === null ? false : want ? r.ok || !want(r) : !r.ok })
    const red = run.rows.filter((r) => !r.ok)
    if (off.length === 0 && red.length >= minRed) console.log(`✓ 對照組 (${tag})「${name}」→ ${red.length} / ${run.rows.length} 處紅、其餘照綠(例:${red[0].label}:${red[0].why})`)
    else problems.push(`對照組 (${tag})「${name}」沒有讓指定的那幾處紅(紅 ${red.length},至少要 ${minRed})—— 量具無效;不符的:${show(off)}`)
  }
  // expectRed(基準那一處, 破壞後那一處) → 函式(要紅,且位移方向 / 大小符合)| false(要綠)| null(不管)
  await slotControl('j', '列尾打回一行高(修前的 h-[1lh])', 'row-end-one-line',
    (b) => (b.kind === 'row-end' && b.base === 'prefix-block' ? (r) => r.delta <= -5 : false), 2)
  // 整列中間 ≠ 該對的那條線的列:說明兩行以上的(大前綴:前綴只對前兩行),與小前綴 + 有說明的(列尾在第一行);大前綴 + 說明一行的列兩者重合,照綠
  // 單行、沒有說明的列:列尾比那一行高(rowEndPx > 行高)→ 整列置中把列撐到列尾的高,列尾往下 (列尾高 − 行高) ÷ 2;不到容差的照綠
  await slotControl('k', '列尾改成整列置中', 'row-end-row-center',
    (b) => {
      if (b.kind !== 'row-end') return false
      if (b.twoLine || (b.base === 'first-line' && b.hasDesc)) return (r) => r.delta >= 5
      const grow = b.base === 'first-line' && !b.hasDesc ? (b.rowEndPx - b.lh1) / 2 : 0
      return grow > S_TOL ? (r) => Math.abs(r.delta - grow) <= 0.5 : false
    }, 2)
  await slotControl('l', '每一樣東西下移 3px', 'shift-3',
    (b) => (r) => Math.abs(r.delta - b.delta - 3) <= 0.25, sBase.rows.length)
  await slotControl('m', '名字後面推到那一行最右邊', 'label-end-far',
    (b) => (b.kind === 'label-end' ? (r) => r.gap > S_LABEL_GAP + S_EDGE_TOL : false), 2)
  // (n) 只跑有行尾的大頭像列那一則:塞一顆列尾 → 塞進去的每一顆都紅在「不同時出現」,原有的(行尾 / 名字後面 / 沒有行尾的列的列尾)照綠
  const nRun = await runSlots(page, sv, 'inject-row-end')
  if (nRun.instrument.length) { console.error(`\n✗ ${INSTRUMENT_FAIL_MARKER}(對照組 n):\n  ${nRun.instrument.join('\n  ')}`); await finish(1) }
  const isInjected = (r) => r.kind === 'row-end' && r.piece === '塞進去的列尾'
  const injected = nRun.rows.filter(isInjected)
  const nOff = nRun.rows.filter((r) => (isInjected(r) ? r.ok || !r.clash : !r.ok))
  if (injected.length >= 8 && nOff.length === 0) console.log(`✓ 對照組 (n)「在有行尾的大頭像列塞一顆列尾」→ 塞進去的 ${injected.length} 顆全紅在「不同時出現」、原有的 ${nRun.rows.length - injected.length} 處照綠(例:${injected[0].label}:${injected[0].why})`)
  else problems.push(`對照組 (n) 沒有讓塞進去的列尾紅在「不同時出現」(塞進去量到 ${injected.length} 顆,至少要 8)—— 量具無效;不符的:${show(nOff)}`)
  // 讀屏順序段:前提 = 未破壞的頁面全綠;(r) 第一行行尾搬到選項最後面(畫面不變)→ 內容欄裡有第二行行尾的選項每一個紅在順序、其餘照綠;
  // (s) 位置盒的第一個子元素加 tabindex=0 → 每個位置盒有子元素的選項紅在焦點、順序照綠
  for (const [tag, sabotage, name, wantRed] of [
    ['r', 'line-end-after-desc', '第一行行尾搬到選項最後面、釘回原座標', (r) => r.kind === 'order' && r.inContent],
    ['s', 'focusable-in-slot', '位置盒的第一個子元素加 tabindex=0', (r) => r.kind === 'focus' && r.hasSlotChild],
  ]) {
    const run = await runReading(page, sv, sabotage)
    if (run.instrument.length) { console.error(`\n✗ ${INSTRUMENT_FAIL_MARKER}(對照組 ${tag}):\n  ${run.instrument.join('\n  ')}`); await finish(1) }
    const sameRows = run.rows.length === rBase.rows.length && run.rows.every((r, i) => r.label === rBase.rows[i].label && r.kind === rBase.rows[i].kind)
    const off = run.rows.filter((r) => (wantRed(r) ? r.ok : !r.ok))
    const red = run.rows.filter((r) => !r.ok)
    if (sameRows && off.length === 0 && red.length >= 3) console.log(`✓ 對照組 (${tag})「${name}」→ ${red.length} / ${run.rows.length} 處紅、其餘照綠(例:${red[0].label}:${red[0].why})`)
    else problems.push(`對照組 (${tag})「${name}」沒有讓指定的那幾處紅(紅 ${red.length},至少要 3;量到 ${run.rows.length} 處,基準 ${rBase.rows.length})—— 量具無效;不符的:${off.slice(0, 8).map((r) => `${r.label}(${r.why})`).join(' / ')}`)
  }
}
if (SELFTEST) {
  // 行尾字級段:前提 = 未破壞的頁面全綠;各對照組讓指定的那幾層紅、其餘照綠
  // 同一批實測結果拿掉 lg 組，應只報 lg 樣本不足。完整結果的各組下限已由 fBase.instrument 核對。
  const missingLg = fontCoverage(fBase.rows.filter((r) => !r.lg))
  if (missingLg.length === 1 && missingLg[0].includes('(lg)')) console.log(`✓ 對照組 (BL-788):拿掉 lg 行尾 → ${missingLg[0]}`)
  else problems.push(`拿掉 lg 行尾沒有單獨觸發大尺寸下限：${missingLg.join(' / ')}`)
  for (const [tag, sabotage, name, wantRed, minRed] of FONT_CONTROLS) {
    const run = fontRuns.get(sabotage)
    if (run.instrument.length) { console.error(`\n✗ ${INSTRUMENT_FAIL_MARKER}(對照組 ${tag}):\n  ${run.instrument.join('\n  ')}`); await finish(1) }
    const sameRows = run.rows.length === fBase.rows.length && run.rows.every((r, i) => r.label === fBase.rows[i].label)
    if (!sameRows) {
      const i = run.rows.findIndex((r, i) => r.label !== fBase.rows[i]?.label)
      const at = i < 0 ? run.rows.length : i
      console.error(`\n✗ ${INSTRUMENT_FAIL_MARKER}(對照組 ${tag}):行尾樣本不一致，基準 ${fBase.rows[at]?.label ?? '無'}，實測 ${run.rows[at]?.label ?? '無'}`)
      await finish(1)
    }
    const off = run.rows.filter((r, i) => (wantRed(fBase.rows[i]) ? r.ok : !r.ok))
    const red = run.rows.filter((r) => !r.ok)
    if (off.length === 0 && red.length >= minRed) console.log(`✓ 對照組 (${tag})「${name}」→ ${red.length} / ${run.rows.length} 處紅、其餘照綠(例:${red[0].label}:${red[0].why})`)
    else problems.push(`對照組 (${tag})「${name}」沒有讓指定的那幾層紅(紅 ${red.length},至少要 ${minRed};量到 ${run.rows.length} 處,基準 ${fBase.rows.length})—— 量具無效;不符的:${off.slice(0, 8).map((r) => `${r.label}(${r.why})`).join(' / ')}`)
  }
  // 200% 放大段:前提 = 未破壞的頁面全綠;(y) 行尾往右推 → 每一處紅在溢出、(z) 行尾往下移 → 每一處紅在中線
  for (const [tag, sabotage, name, word] of [['y', 'zoom-push', '行尾往右推 48px(放大後溢出)', '溢出'], ['z', 'zoom-shift', '行尾往下移 4px(不對第一行中線)', '中線']]) {
    const run = await runZoom(page, sv, sabotage)
    if (run.instrument.length) { console.error(`\n✗ ${INSTRUMENT_FAIL_MARKER}(對照組 ${tag}):\n  ${run.instrument.join('\n  ')}`); await finish(1) }
    const sameRows = run.rows.length === zBase.rows.length
    const off = run.rows.filter((r) => r.ok || !r.why.includes(word))
    if (sameRows && off.length === 0 && run.rows.length > 0) console.log(`✓ 對照組 (${tag})「${name}」→ ${run.rows.length} / ${run.rows.length} 處紅在${word}(例:${run.rows[0].label}:${run.rows[0].why})`)
    else problems.push(`對照組 (${tag})「${name}」沒有讓每一處紅在${word}(量到 ${run.rows.length} 處,基準 ${zBase.rows.length};不符 ${off.length})—— 量具無效`)
  }
}
if (problems.length) {
  console.log(`\n✗ ${SELFTEST ? 'selftest' : '列上圖示對齊第一行文字'}:\n  ${problems.join('\n  ')}`)
  await finish(1)
}
console.log(SELFTEST
  ? '\n✓ selftest:判定表、群組動作打回舊寫法、控件整體下移 3px(含停在四分之一圈的轉圈)、Notice 打回置中、水平段判定表與「右端後綴打回修前」「行尾打回 1rem」、'
    + '前綴段判定表與「大頭像前綴槽打回一行高」「列最矮高度歸 0」「名單裡沒有說明的列打回小頭像」「拿掉換一欄的頭像寫上去的高度」、位置段判定表與「列尾打回一行高 / 列尾整列置中 / 下移 3px / 名字後面推到最右 / 塞一顆列尾」各自讓閘紅 —— 量具會紅'
  : `\n✅ 列上圖示對齊第一行文字:${TARGETS.length} 則 story × ${THEMES.length * DENSITIES.length} 種主題 / 密度,共 ${base.rows.length} 處全部 ≤ ${TOL}px;`
    + `右端後綴與內容的最小距離 = 列的右內距、欄位箭頭 = ${FIELD_GAP}:${H_TARGETS.length} 則 × ${DENSITIES.length} 種密度,共 ${hBase.rows.length} 處;`
    + `列首頭像照 24px 閾值(> ${PREFIX_THRESHOLD_PX}px + 說明 → 文字塊中心,其餘 → 第一行;同一份名單一種頭像、文字起點同一個 x):${P_TARGETS.length} 則 × ${DENSITIES.length} 種密度,共 ${pBase.rows.length} 處全部 ≤ ${P_TOL}px;`
    + `列後面的三個位置(名字後面 / 行尾對自己那一行、列尾跟前綴同一條線、大前綴 + 說明的列行尾和列尾不同時出現):${S_TARGETS.length} 則 × ${DENSITIES.length} 種密度,共 ${sBase.rows.length} 處全部 ≤ ${S_TOL}px;選項的讀屏順序照畫面、位置盒裡沒有停得下的東西:${R_TARGETS.length} 則共 ${rBase.rows.length} 處`)
await finish(0)
