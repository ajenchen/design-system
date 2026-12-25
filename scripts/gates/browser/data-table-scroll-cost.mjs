#!/usr/bin/env node
// @implements packages/design-system/src/patterns/overlay-surface/overlay-surface.spec.md#外框的圓角由誰裁(2026-12-25,BL-907) 「能不裁就不裁,貼到角的 ScrollArea 自己切角」
// @implements packages/design-system/src/components/ScrollArea/scroll-area.spec.md#圓角與低倍率螢幕(開始捲不等主執行緒) 「外層不裁圓角 —— 1.5 倍以上的螢幕與浮層裡由內容自己切角,頁面上的低倍率螢幕改成蓋住四個角」
// @implements packages/design-system/src/components/DataTable/data-table.spec.md#三、三區域架構 「每次替那一邊寫位置都記住寫完讀回的值,事件到時停在那個值 = 自己寫的,不傳回去;不在那個值才帶動另一邊」
// @implements packages/design-system/src/patterns/element-anatomy/truncated-text.spec.md#`open` 控制而非條件 wrap(canonical) 「指標進到那段字之前不量截斷、不掛提示的觸發層」
// @implements packages/design-system/src/components/DataTable/data-table.spec.md#十一、Cell 單行截斷原則 「內建的文字、數字格只有一層截斷提示」
// @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#預掛緩衝(overscan)— 固定 10 列 「停住、還沒捲過的內容只掛 consumer 的 overscan(預設 5),開始捲的第一次重畫就把兩側補到 10」
// @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#六之三、Runtime perf budget canonical 「首次渲染與排序後停住,可視窗下方多掛的列 ≤ 6」
// @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#六之三、Runtime perf budget canonical 「拖曳中重算的列元素 0、表格元件函式每步 1 次(拖釘選欄 2 次:中段可用寬也變)、掛著的每一格每一步都和欄頭同寬」
// @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#六之三、Runtime perf budget canonical 「虛擬捲動每一步**只准新掛載的列與它自己的副作用執行**,步前就存在的列與表頭不得有任何元件 render。」
// @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#六之三、Runtime perf budget canonical 「真的用滑鼠勾一列、點一格進編輯、送出一格編輯(最上層、沒有子列的列;2026-12-18,BL-677),真的重算的列元素各 ≤ 3(一列的左 / 中 / 右三段;量到 0、沒進編輯或格裡的字沒變 = 儀器失效)」
// @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#六之三、Runtime perf budget canonical 「試算表範例另量三步(2026-12-18,BL-678)—— 方向鍵在畫面內移格游標、Shift+方向鍵拉範圍、Shift+點格,每一步真的重算的列元素 ≤ 答案變了的列數 × 段數」
// @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#六之三、Runtime perf budget canonical 「畫面要到那一步該有的樣子(游標到下一列 / 範圍蓋到該蓋的格)而且不得帶出捲動」
// @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#六之三、Runtime perf budget canonical 「資料陣列換了、列物件全部重建,資料沒換身分而且位置沒變的列照樣沿用」
// @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#六之三、Runtime perf budget canonical 「**S1 鍵盤捲一列只動換進來的那一列:試算表範例用方向鍵把格游標移出可視範圍按 4 下,按下之前就掛著的列節點增刪 0 筆、單次樣式重算 ≤ 300 個元素、新換進來的列掛上之後它裡面的節點增刪 0 筆(= 直接畫完整版,沒有先畫輕量版停捲再換;2026-12-19)(同一趟跑三個對照組:表格根節點加回 `:has()` 規則必須超標、捲動時在舊列裡加減一個節點必須數得到、把「慢速捲動新列直接畫完整版」關掉必須數得到新列裡的增刪;捲動盒沒動或沒看到新節點 = 儀器失效)**」 value:KEY_SCROLL_STYLE_BUDGET
// @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#六之三、Runtime perf budget canonical 「按下之前就掛著的列不增刪節點、單次樣式重算不涵蓋整張表」
// @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#六之三、Runtime perf budget canonical 「**S2 名片開著時開始捲動只換那一列:滑到頭像等名片打開後用滾輪捲,名片 1000ms 內收起而且那一列換成輕量版、收起後滾輪照常捲動表格、別列的頭像節點不換(名片沒打開或捲動盒沒動 = 儀器失效)**」 value:OPEN_CARD_CLOSE_MS
// @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#六之三、Runtime perf budget canonical 「只有開始捲動那一刻名片開著的那一列照舊換成輕量版」
// @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#六之三、Runtime perf budget canonical 「**S3 名片正要開時慢慢捲,捲動期間名片不打開:滑到頭像後立刻用滾輪連續慢捲 1500ms(每 25ms 一小步、來回 1px,淨往下慢慢移,指標一直在同一個頭像上),捲動期間名片不打開、緊接著再滾兩格表格多捲 150px 以上(名片打開的那一趟,打開之前相鄰兩次捲動隔了 140ms 以上 = 中途停過,那一趟不算、重量;連 3 趟都這樣、滑到時指標底下不是有名片的頭像、慢捲結束時指標已經不在頭像上或慢捲的捲動不到 10 次 = 儀器失效)**」 value:CRAWL_MS
// @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#六之三、Runtime perf budget canonical 「捲動途中才打開的名片(開啟延遲在捲動中才到)打開的那一刻同樣只換那一列 —— 捲動期間沒有名片開著」
// @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#捲動開始不回主執行緒 「在有外框(預設)的表格上開始捲動時,合成執行緒自己判得出要捲哪一個盒,不把命中測試丟回主執行緒 —— 追蹤裡 Chromium 的 PostingHitTestToMainThread 事件是 0 筆。」
// @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#捲動開始不回主執行緒 「**列首拖曳把手自己一個合成層**(`will-change: transform`;2026-12-23)」
// @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#捲動開始不回主執行緒(2026-12-17,BL-011)【AI 推導 2026-12-17,依同機實測】 「**直捲軸頂端那一塊:接指標的是疊在外框之上、自己一個合成層的透明一片**」
// @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#捲動開始不回主執行緒(2026-12-17,BL-011)【AI 推導 2026-12-17,依同機實測】 「螢幕倍率 0.9 / 1 / 1.1 / 1.33 / 1.5 各開一個佔寬捲軸的瀏覽器,滑鼠停在列上滾 3 次,每個倍率都必須 0 筆」
// @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#六之三、Runtime perf budget canonical 「一列一列捲 24 步,骨架底重畫的磚 ≤ 40 塊,而且每個面板掛著的列底下都有一塊不透明的底剛好蓋住骨架底」 value:BED_TILE_BUDGET
// @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#六之三、Runtime perf budget canonical 「截圖的表身不准有任何一帶(40px)露出底色」
// @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#六之三、Runtime perf budget canonical 「捲動時的骨架,色條長短每 7 列一輪」
// @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#捲動開始不回主執行緒 「**直的那條浮動捲軸自己一個合成層**」
// @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#捲動開始不回主執行緒 「**捲動盒自己有不透明的純色底**(`data-table.css` `[data-datatable-hscroll]` 的 `background-color`;2026-12-23)」
// @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#捲動開始不回主執行緒 「**外框那一圈自己一個合成層**」
// @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#捲動開始不回主執行緒 「**旁邊的浮層,陰影自己一層**」
// @implements packages/design-system/src/tokens/elevation/elevation.spec.md#浮層共用樣式 「**蓋在捲動內容旁邊的浮層,陰影自己一層**」
// @implements packages/design-system/ds-canonical/references/focus-canonical.md#看不見的框圖層 「**蓋滿一塊、不接指標的框圖層,平常要看不見的就 `invisible`、要畫框時才 `visible`;一直看得見的要自己一個合成層,用 `will-change: opacity`,不用 `transform`(分數倍率時線會落到別的裝置像素)。**」
/**
 * @gate-contract
 *   保證: DataTable 捲動時只建拆換進換出的列;舊列與表頭零重繪;1px 步進不做強制版面讀取
 *         (捲動引發的 getBoundingClientRect 每步 ≤ 12,已扣掉與捲動無關的背景速率);
 *         在表格上開始捲動時合成執行緒自己判得出捲哪個盒(S0:追蹤裡 PostingHitTestToMainThread 0 筆)。
 *         滑鼠停在列上、列首把手亮著時開始捲也一樣(S0b,在內嵌框裡量;S0c,螢幕倍率 0.9–1.5),表格上面疊了別的東西、放進外殼加入口鈕的整頁、從 Storybook 外殼裡看、旁邊開著提示泡泡、名片、彈出面板、AI 決策卡或有 AI 入口鈕也一樣(S0d、S0e、S0f、S0g),浮層的陰影只有一份(S0h),圓角外框裡的捲動區也一樣(S0i),而且捲動盒自己有不透明的純色底。
 *         試算表模式用方向鍵把格游標移出可視範圍(每按一下捲一列)時只動換進來的那一列(S1:原本掛著的列節點增刪 0 筆、單次樣式重算 ≤ 300 個元素)。
 *   紅: 任一結構斷言 R0–R6 超預算(R6 = 勾一列 / 點一格進編輯 / 送出一格編輯只重算那一列的元素;試算表範例的方向鍵移格游標、Shift+方向鍵拉範圍、Shift+點格
 *        只重算答案變了的那幾列,同一趟的對照組(拿掉「格層級狀態」那一項每列依賴)必須紅)、1px 段超 12、或 1px 段開始前等不到穩態(儀器失效,不指控產品)
 *        → 印出該項與最兇呼叫點並 exit 1;--selftest 把預算全設 0 必紅。
 *        R7:沒有人在拖時捲 20 步,拖曳容器(dnd-kit DndContext)重跑 > 0 次 → 紅;同一頁真的拖起一列時計數器不動 = 紅(對照組,--selftest 車道也紅)。
 *        S0:6 格滾輪後追蹤裡有任何一筆回主執行緒的命中測試 → 紅,並指名祖先鏈上「圓角 + 裁切」或 clip-path 的那一層;
 *        滾輪沒讓表格捲動、或追蹤裡不到 6 次捲動開始 = 儀器失效(紅,不當成通過);
 *        S0 對照組(注入「圓角 + overflow:hidden」)量不到回主執行緒 = 這支閘看不見它要防的事(紅,--selftest 車道也紅)。
 *        S0 第二個對照組(拿掉直的浮動捲軸自己那一層)量不到回主執行緒 = 紅,--selftest 車道也紅。
 *        S0 連續滾(捲軸浮著、接指標)、S0b 每次等捲軸收起才滾:浮動捲軸造成的回主執行緒只有 S0 量得到,把手造成的只有 S0b 量得到,兩條都要留。
 *        S0b:滑鼠停在列上(列首把手亮著)、在內嵌框裡開始捲,有任何一筆回主執行緒的命中測試 → 紅;捲動盒自己的底不是不透明純色 → 紅;
 *        把手沒亮、捲動盒沒動、追蹤裡不到 4 次捲動開始 = 儀器失效(紅);兩個對照組(把手併回外框那一層、拿掉捲動盒的底)任一抓不到 = 紅,--selftest 車道也紅。
 *        S0c:螢幕倍率 0.9 / 1 / 1.1 / 1.33 / 1.5 各開一個瀏覽器(佔寬的捲軸),滑鼠停在列上開始捲,任何一個倍率有一筆回主執行緒 → 紅;
 *        倍率沒生效、把手沒亮、捲動盒沒動、追蹤裡的捲動開始不夠 = 儀器失效(紅);對照組(拿掉直捲軸頂端那一塊自己的層)在 0.9 / 1.1 / 1.33 / 1.5
 *        任一量不到 = 紅,--selftest 車道也紅。
 *        S0d:表格上面疊一塊接指標的東西再捲,有任何一筆回主執行緒 → 紅;對照組(拿掉外框那一圈自己的層)量不到 = 紅,--selftest 車道也紅。
 *        S0e:「外殼 + 長表格 + 收起的入口鈕 + 右側面板」那一則,1 倍與 1.5 倍各把每個直向捲得動的區塊滾 2 次、收起右側面板後表格再滾 2 次,有任何一筆回主執行緒 → 紅;
 *        少了表格 / 側欄 / 右側面板任一個捲動區、入口鈕沒出現、滾了沒動 = 儀器失效(紅);把入口鈕換成沒有自己一層的普通按鈕再滾,一樣要 0 筆;三個對照組各還原一個看不見的滿版框、一個還原面板的把手與捲軸,任一個量不到 = 紅,--selftest 車道也紅。
 *        S0f:同一則從 Storybook 外殼裡看(1 倍),滑鼠停在表格上滾 2 次,有任何一筆回主執行緒 → 紅;外殼沒有地標、滾了沒動 = 儀器失效(紅);
 *        對照組(外殼的地標焦點框平常看得見)量不到 = 紅,--selftest 車道也紅。
 *        S0g:旁邊開著提示泡泡、名片、彈出面板、AI 決策卡或有收起的 AI 入口鈕時,滑鼠停在它的陰影底下滾一格(決策卡 1.5 倍,其餘 1 倍),有任何一筆回主執行緒 → 紅;浮層沒開、停的地方不在陰影底下、滾了沒動 = 儀器失效(紅);
 *        對照組(陰影畫回本體上)任一個量不到 = 紅,--selftest 車道也紅。
 *        S0h:彈出面板、選單欄位的清單、日期面板開著停穩時,陰影不是剛好一份 → 紅;對照組(用 style 再傳一份)量不到 = 紅。
 *        S0i:每一種圓角外框(行事曆、外面再包一層捲動區的行事曆、自己有圓角的 ScrollArea、對話框、側邊面板、彈出面板、導覽卡、日期 / 時間面板、清單、動作選單)各一則,1 倍與 1.5 倍:捲動路徑上有圓角裁切、遮罩或 clip-path → 紅;
 *        滾 2 次有任何一筆回主執行緒 → 紅;捲動中逐格看,貼到圓角的內容露出直角 → 紅;沒有捲得動的區塊、滾了沒動、一格都沒拍到 = 儀器失效(紅);對照組(外框自己裁圓角、角不跟著捲動走)任一個看不到 = 紅,--selftest 車道也紅。
 *        S0e / S0f / S0i / S0j / S0k 都另外讀合成器收到的捲動節點:不是由合成器自己捲(沒有自己一層,回主執行緒也是 0 次,但頁面忙多久就等多久)→ 紅;對不到節點 = 儀器失效(紅);
 *        對照組(改成一般透明的捲動區,1 倍)讀到還是自己一層 = 紅。表格的直捲軸是代理(列靠程式跟著移),這一項只印不判。
 *        S0j:放不下的分頁列、標籤列(捲動與選單兩種),1 倍與 1.5 倍各橫向滾 2 次,有任何一筆回主執行緒 → 紅;捲動盒自己或祖先有遮罩 → 紅
 *             (Chromium 160 起一定要等,這裡跑的版本量不到,所以直接看);可視窗沒有淡出 → 紅;捲動中逐格看,兩端淡出不在位置上 → 紅;對照組(捲動盒加圓角、可視窗不跟著移)量不到 = 紅。
 *        S0k:DS 點名的捲動區(標 `data-scroll-ground`:外殼的側欄與右側面板、行事曆日與月檢視),1 倍與 1.25 倍:捲動內容沒有自己一層 → 紅(每捲一格都要主執行緒重畫);
 *        滾 2 次有任何一筆回主執行緒 → 紅;後面晚一點才出現浮水印、或樣式檔晚一點才換成漸層,實底沒有拿掉 → 紅(會蓋掉產品鋪的背景)。一般的 ScrollArea 有任何一處墊底 → 紅。
 *        產品明說底色的 ScrollArea(`background`:畫布、卡片底、灰底各一則)同樣要自己一層、不回主執行緒;捲動的那一層跟外框的底不一樣 → 紅。
 *        沒有捲得動的區塊、滾了沒動 = 儀器失效(紅);對照組(拿掉墊的實底)仍然自己一層 = 紅,--selftest 車道也紅。
 *        S0l:對話框、側邊面板、彈出面板裡捲得動的提示框、標籤、自己不捲的表格、自己會捲的表格(直接用元件原始碼),1 倍與 1.25 倍:字的邊緣帶不帶顏色跟 BL-907 之前不同 → 紅(會捲的表格要帶,側邊面板裡的表格 1.2 倍起要帶,其餘不帶);找不到那段字、字不在捲得動的區塊裡 = 儀器失效(紅);
 *        對照組兩個:同樣的內容放在頁面的 ScrollArea 裡要量到帶顏色(量不到 = 這台的字型設定沒生效,綠燈不算數)、拿掉提示框與表格的濾鏡要量到帶顏色;任一個量不到 = 紅。
 *        S7:一列一列捲 24 步,骨架底重畫超過 40 塊磚 → 紅;掛著的列底下沒有一塊不透明的底剛好蓋住骨架底 → 紅;沒捲到、追蹤裡一塊都沒有 = 儀器失效(紅);
 *        對照組(每一步改骨架底的高度)量不到超標 = 紅,--selftest 車道也紅。
 *        一次滾 6,000px,任何一張截圖的表身有一整帶(40px)露出底色 → 紅;沒捲到、沒有截圖 = 儀器失效(紅);
 *        兩個對照組(藏掉墊底的骨架、上面那幾帶的底蓋到邊)任一個看不到露底色 = 紅,--selftest 車道也紅。
 *        一次跳 1–12 列(7 除外),只看骨架的截圖跟跳之前完全相同 → 紅;沒捲到位 = 儀器失效(紅);對照組(每一列改回一樣長)量不到相同 = 紅,--selftest 車道也紅。
 *        S1:原本掛著的列裡有節點被增刪、或單次樣式重算超過 300 個元素、或新換進來的列掛上之後裡面又有節點被增刪(= 先畫輕量版、停下再換成完整版;
 *        2026-12-19 加)→ 紅;捲動盒沒動 / 沒看到新節點 / 追蹤裡沒有樣式重算 = 儀器失效(紅);
 *        S1 三個對照組(根節點加回 :has() 規則必須量到超標;捲動時在舊列裡加減一個節點必須數得到;把「慢速捲動新列直接畫完整版」關掉必須數得到新列被換)
 *        任一量不到 = 紅,--selftest 車道也紅。
 *        S2:名片開著時用滾輪開始捲動,名片 1 秒內沒收起 / 那一列沒換成輕量版 / 收起後滾輪捲不動表格 / 別列的頭像節點被換掉 → 紅;
 *        名片沒打開、捲動盒沒動、找不到兩列有名片的頭像 = 儀器失效(紅)。
 *        S3:滑到頭像後立刻連續慢捲 1.5 秒,捲動期間名片打開了 / 之後再滾兩格沒有多捲到 150px(滾輪被名片接走)→ 紅;
 *        名片打開的那一趟,打開之前慢捲中途停過(相鄰兩次捲動隔 ≥ 140ms)就不算、重量,連 3 趟都這樣、滑到時指標底下不是有名片的頭像、慢捲結束時指標已經不在頭像上、
 *        慢捲的捲動不到 10 次 = 儀器失效(紅);名片沒打開的那一趟不看間隔,次數與間隔都只算慢捲那一段。
 *   綠: 上述全在預算內。**每一趟**另跑 1px 儀器三面對照組(掛載暫態:舊法假紅、新法 0 /
 *        捲動引發的真回歸:仍紅且呼叫點指名 / 與捲動無關的背景噪音:不誤報);三面任一不成立即紅,
 *        且 --selftest 車道也會紅(對照組失敗不得被「預算 0 必紅」的判定吸收)。
 *
 * DataTable 捲動成本閘 v3 —— 2026-09-08(Codex R6 校正後)
 *
 * 背景:user「專案排程全功能整合的捲動還是很卡頓」。CPU 剖析(agent 四路稽核第 4 路)+ Codex R6 對辯的結論:
 *   每個滾輪刻度在 scroll 事件內 flushSync 重繪整個 DataTableInner(三區 69 列、所有格子沒有 memo 邊界),
 *   mirror 列訂閱整個 dnd PublicContext(列一掛卸就整批重繪),格內量測 hook 在捲動中讀寫交錯。
 *   前兩版閘(gBCR 次數 / 1px 步進)量不到這條路徑,綠燈是假的 —— Codex R6 明講「總計數天然機器相關,
 *   最能守住回歸的是明確工作負載下的結構斷言」。
 *
 * 量法(換列步進:每步 60px,虛擬視窗必換列):
 *   - React commits/步:用 __REACT_DEVTOOLS_GLOBAL_HOOK__ 的 onCommitFiberRoot(production build 也會呼叫)
 *   - DOM 變動/步:MutationObserver 監看中間捲動區(childList + attributes),分「新增/移除節點」與「屬性變動」
 *   - 換列數/步:每步前後比對 [data-row-index] 集合(新增 + 移除的列數)
 *   - 資訊:CDP Performance.getMetrics 的 ScriptDuration / LayoutCount / RecalcStyleCount 差分(機器相關,只印)
 * 斷言(機器無關的**比例**,不是絕對毫秒):
 *   R1 屬性變動/步 ≤ ATTR_PER_ROW × 可見列數 —— 舊列不該被重繪:重繪會重寫 transform / class 等屬性
 *      (修前每步 ~全部列都被重繪;修後只有新列 + translateY 更新)
 *   R2 節點增減/步 ≤ NODES_PER_ROW × 換列數 + 8 —— 只允許新進 / 移出視窗的列建與拆
 *   R3 commits/步 ≤ COMMITS —— 換列本身一次(virtualizer)+ 最多一次收斂
 *   1px 步進(不換列):getBoundingClientRect ≤ 12/步(把手 / dnd / 列高的每次 render 成本)。
 *     **2026-09-21 改成機器無關**:判定值 = 捲動窗口每幀平均 − 同長度不捲動窗口每幀平均,
 *     量測前先等「每幀增量連續 3 幀相同」代表掛載暫態結束。舊法(固定 2 幀 + 窗口總數)在
 *     2026-09-18 與 09-21 各假紅一次,兩次都是同一個 154.1、前一跑 0.1、零產品改動。
 * 分片:`--part=cost|start|surface`,三片合起來 = 不給 `--part` 時跑的全部(`focus-deep-gates.yml` 一片一格;`cost` 配 `--selftest`,另外兩片用一般模式)。
 * 對照組:`--selftest` 把預算全設 0 必紅(證明三個計數器都在數);**每一趟**另跑 1px 儀器三面對照
 *   (A 掛載暫態:舊法假紅 / 新法 0 · B 捲動引發的真回歸:仍紅且呼叫點指名 · C 與捲動無關的背景噪音:不誤報),
 *   跑在同一個 page 的合成頁上(single-process sandbox 開第二個 page 會 SIGTRAP)。
 * **story 沒量到 = 儀器失效(exit 1,訊息標 INSTRUMENT-FAIL),不是產品裁決,也不是「不適用」**(2026-09-25,M37):
 *   每則 story 經 lib/launch-browser.mjs 的 openStory(全部瀏覽器閘共用的唯一實作)開啟 —— 等 Storybook 回報渲染完成、
 *   通過 render-health、捲動區出現、版面連續靜止 SETTLE_FRAMES 個影格,才開始量。取代原本的 load + 固定睡 1500ms
 *   (「過了 1.5 秒」只是「掛載副作用跑完」的代理)。等不到 / DevTools hook 樁沒接上 / 捲動區沒出現 / 沒有垂直溢出
 *   (兩則 story 都是 500+ 列,沒溢出只可能是版面沒排出來)一律記為儀器失效:點名 story、附同源 404,兩種模式都 exit 1(不用 2:gate meta-test 約定 2 = 缺前置 → 略過)——
 *   原本「沒溢出」印「⏭ 不適用」後放行,而 --selftest 會把 hook 沒接上 / 渲染崩潰算進「預算 0 必紅」的那個紅。
 */
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PNG } from 'pngjs'
import { launchBrowser, openStory, StoryRenderInstrumentError, installPendingTimerLedger, untilSettled } from '../../lib/launch-browser.mjs'
import { INSTRUMENT_FAIL_MARKER } from '../../lib/browser-gate-markers.mjs'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'
import { startTrace } from '../../lib/cdp-trace-summary.mjs'
import { dtVisibleBand } from '../../lib/data-table-visible-band.mjs'
import { bundleDsHarness, compileDsCss, mountHarness } from '../../lib/ds-source-harness.mjs'

const REPO = join(dirname(fileURLToPath(import.meta.url)), '../../..')
const STATIC = process.env.DT_STATIC || join(REPO, 'storybook-static')
const SELFTEST = process.argv.includes('--selftest')
/** 分片(`--part=`;不給 = 全跑):cost = 逐步的捲動成本與 S1–S6、1px 儀器;start = 表格與整頁的開始捲(S0b / S0c / S0e / S0f)與骨架底 S7;surface = 浮層、淡出列、圓角外框、頁面上的捲動區、浮層裡的字(S0g–S0l)。 */
const PARTS = ['cost', 'start', 'surface']
const PART = process.argv.find((a) => a.startsWith('--part='))?.slice('--part='.length) ?? null
if (PART !== null && !PARTS.includes(PART)) { console.error(`✗ --part=${PART} 不認得(要 ${PARTS.join(' / ')})`); process.exit(2) }
// 預算只有 cost 在用;另外兩片的對照組每一趟都跑,一般模式就會紅。selftest 在那兩片會變成「有違規反而算過」,不給跑
if (SELFTEST && PART !== null && PART !== 'cost') { console.error(`✗ --selftest 只能配 --part=cost;${PART} 的對照組在一般模式就會跑`); process.exit(2) }
const runs = (part) => PART === null || PART === part
const KEY_SCROLL_STYLE_BUDGET = 300
const BUDGET = SELFTEST
  ? { attrPerRow: 0, nodesPerRow: 0, nodesBase: 0, commits: 0, gbcrFine: 0, touchedOld: 0, renderedHeader: 0, rowOpFresh: 0, commitHeader: -1, keyScrollStyle: 0, dndRuns: -1, scrollLost: -1, truncReads: -1, nestedTrunc: -1, restBuffer: 0, dragFresh: -1, dragRuns: 0, dragRunsPinned: 0 }
  // 修後實測值 × 餘裕,見檔尾記錄。commits 是「固定版本的回歸預算」(Codex R6):實測 6.0–6.15/步 = 1 次虛擬捲動
  // + 5 次新列掛載副作用鏈(Radix Tooltip 觸發器 ref-state / Radix Checkbox button ref + useSize / RowDragHandle
  // portal / dnd droppable 註冊 + Popper anchor + Tag 摺疊量測 / Avatar 圖片載入),全部只碰新列,不是整表。
  // rowOpFresh(R6)= 一列的段數(左釘選 / 中間 / 右釘選):單列操作只准那一列的元素重算
  // commitHeader(R6)= 送出一格編輯時表頭重畫的元件數:修後 0,修前每次把每個欄頭都重畫一遍
  // keyScrollStyle(S1)= 鍵盤捲一列時單次樣式重算的元素數上限:修後實測最多 55(換進來的那一列),修前每次 1532 以上(整張表)
  : { attrPerRow: 2, nodesPerRow: 400, nodesBase: 8, commits: 8, gbcrFine: 12, touchedOld: 12, renderedHeader: 4, rowOpFresh: 3, commitHeader: 0, keyScrollStyle: KEY_SCROLL_STYLE_BUDGET, dndRuns: 0, scrollLost: 1, truncReads: 0, nestedTrunc: 0, restBuffer: 6, dragFresh: 0, dragRuns: 1.25, dragRunsPinned: 2.25 }
// scrollLost(S5)= 送進去的捲動距離與真的捲到的差(px);1 = 捲動位置的取整
// truncReads / nestedTrunc(S6)= 沒有人滑過時讀文字格寬度的次數、包兩層截斷提示的文字格數
// restBuffer(S4)= 停住沒捲過時可視窗下方多掛的列:元件預設 overscan 5 + 1(列高估算的捨入);dragFresh / dragRuns = 拖欄寬中重算的列元素 / 每步元件函式跑幾次(拖釘選欄多一次:中段可用寬真的變了)
const SCROLL_BUFFER = 10 // 捲過之後每一側的緩衝(data-table.tsx AG_GRID_ROW_BUFFER)
const STORIES = ['design-system-components-datatable-展示--roadmap-all-in-one', 'design-system-components-datatable-展示--virtual-scroll']
// R6 三項單列操作:單獨一則沒有可操作的對象可以略過(那一則沒有勾選欄 / 沒有可編輯格),但兩則加起來每一項至少要量到一次 ——
// 對象是用選擇器找的,欄名或屬性一改就全部對不到,那是儀器失效,不是「不適用」。
const ROW_OPS = [['toggle', '勾一列'], ['edit', '點一格進編輯'], ['commit', '送出一格編輯(最上層、沒有子列的列)']]
/** 純函式:每則 story 的 rowOp → 一次都沒量到的項目名稱 */
const unmeasuredRowOps = (list) => ROW_OPS.filter(([key]) => !list.some((op) => op?.[key] != null)).map(([, label]) => label)
// 開 story 後要求版面連續靜止幾個影格才開始量(新列的掛載副作用鏈 —— Radix ref-state → 格內量測 → 標籤摺疊 —— 是一格一格推進的)
const SETTLE_FRAMES = 10

// 1px 段儀器對照組用的合成頁(見檔尾對照組區塊):由本機伺服器提供,
// 才能走跟正式量測一樣的 goto 路徑(setContent 在這個瀏覽器包裝上不支援)。
// 合成頁不屬於建置、不能寫進快照,所以放在自己的暫存目錄、由第二個同款伺服器供檔(addInitScript 對任何來源都生效)。
const PROBE_HTML = '<!doctype html><meta charset="utf-8"><div id="t" style="height:200px;overflow:auto"><div style="height:4000px"></div></div>'
// S0b 用的內嵌頁:整頁只有一個 iframe。不用 Storybook 管理介面 —— 它的外殼讓框裡**任何**捲動區(連純 div 清單)每次捲動開始都回主執行緒
// (2026-12-23 實測 4/4),量到的是外殼不是表格。
const FRAME_HOST_HTML = '<!doctype html><meta charset="utf-8"><style>body{margin:0;overflow:hidden}iframe{display:block;border:0;width:100vw;height:100vh}</style><iframe id="story"></iframe><script>document.getElementById("story").src = decodeURIComponent(location.search.slice(1))</script>'
// ── S0 捲動開始不回主執行緒(2026-12-17,BL-011;data-table-scroll-performance.spec.md「捲動開始不回主執行緒」)──
// 量的是那個性質本身:捲動開始時 Chromium 有沒有把「指標底下捲哪一個盒」丟回主執行緒問(追蹤事件 `PostingHitTestToMainThread`),
// 不是「祖先鏈上有沒有圓角裁切」那個代理(M37)。經 CDP 送的每一格滾輪都是一次完整的捲動(開始 → 更新 → 結束),N 格 = N 次捲動開始。
// 每一格等的是捲動盒真的動了(scrollTop 換值),不是固定睡眠;追蹤裡的「捲動開始」少於 N = 儀器沒看到,不判產品。
const WHEEL_TICKS = 6
// 對照組:把修掉的東西加回去(根節點圓角 + 裁切)。這一版瀏覽器若不再用這個事件名,對照組會量到 0 → 紅(儀器失效),不會默默放行
const ROUNDED_CLIP_CSS = '[data-data-table-outer]{border-radius:4px !important;overflow:hidden !important}'
// 第二個對照組:拿掉直的浮動捲軸自己那一層(data-table.css;2026-12-23)。捲動中兩條浮動捲軸都接指標,併成一層就蓋住整個捲動盒,第二下起每次捲動開始都回主執行緒
// 外框那一圈自己的層(data-table.css `[data-data-table-outer]::after`)拿掉,小東西才併得進去;直捲軸、把手、直捲軸頂端那一塊三個對照組都要先拿掉它
const RING_MERGED_CSS = '[data-data-table-outer]::after{will-change:auto !important}'
const VPROXY_MERGED_CSS = RING_MERGED_CSS + '[data-datatable-vscroll-proxy]{will-change:auto !important}'
// S0d:產品在表格上面疊東西(排在表格後面、絕對定位、接指標)。表格自己的小東西各自一層擋不住這種;外框那一圈自己一層才擋得住
const PRODUCT_OVERLAY = (on) => {
  document.querySelector('[data-s0d-overlay]')?.remove()
  if (!on) return
  const host = document.querySelector('[data-data-table-outer]').parentElement
  if (getComputedStyle(host).position === 'static') host.style.position = 'relative'
  const el = document.createElement('div')
  el.setAttribute('data-s0d-overlay', '')
  el.style.cssText = 'position:absolute;right:32px;bottom:32px;width:48px;height:48px;z-index:10;background:#888'
  host.append(el)
}
const scrollStartProbe = async (page, browser, { css = null } = {}) => {
  const style = css ? await page.addStyleTag({ content: css }) : null
  let tracer = null; let events = []; let moved = 0
  try {
    const at = await page.evaluate(async () => {
      const el = document.querySelector('[data-datatable-hscroll]'); if (!el) return null
      el.scrollTop = 0
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
      const b = el.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }
    })
    if (!at) return { error: '找不到捲動盒 [data-datatable-hscroll]' }
    const cdp = await page.context().newCDPSession(page)
    await page.mouse.move(at.x, at.y)
    tracer = await startTrace(browser, { categories: ['input', 'cc', 'latencyInfo'] })
    for (let i = 0; i < WHEEL_TICKS; i++) {
      const before = await page.evaluate(() => document.querySelector('[data-datatable-hscroll]').scrollTop)
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: at.x, y: at.y, deltaX: 0, deltaY: 120, modifiers: 0 })
      if (await page.waitForFunction((prev) => document.querySelector('[data-datatable-hscroll]').scrollTop !== prev, before, { timeout: 5000, polling: 'raf' }).then(() => true).catch(() => false)) moved++
    }
    await cdp.detach().catch(() => {})
  } finally {
    if (tracer) events = await tracer.stop()
    if (style) await style.evaluate((n) => n.remove()).catch(() => {})
  }
  const count = (name) => events.filter((e) => e.name === name).length
  // 祖先鏈上帶「圓角 + 裁切」或 clip-path 的元素:只用來在紅的時候指名,不參與判定
  const culprits = await page.evaluate(() => {
    const out = []
    for (let n = document.querySelector('[data-datatable-hscroll]'); n && n !== document.documentElement; n = n.parentElement) {
      const cs = getComputedStyle(n)
      const rounded = ['borderTopLeftRadius', 'borderTopRightRadius', 'borderBottomLeftRadius', 'borderBottomRightRadius'].some((k) => parseFloat(cs[k]) > 0)
      const clips = [cs.overflowX, cs.overflowY].some((v) => v !== 'visible')
      if ((rounded && clips) || cs.clipPath !== 'none') out.push(`${n.tagName.toLowerCase()}${n.hasAttribute('data-data-table-outer') ? '[data-data-table-outer]' : n.className ? '.' + String(n.className).split(/\s+/).slice(0, 3).join('.') : ''}`)
    }
    return out
  })
  return { moved, begins: count('InputHandler::ScrollBegin'), mainHitTests: count('PostingHitTestToMainThread'), culprits }
}

// ── S0b 停在列上、把手亮著時開始捲,一樣不回主執行緒(2026-12-23;data-table-scroll-performance.spec.md「捲動開始不回主執行緒」)──
// S0 停在表格正中央、經 CDP 直接送滾輪,滑鼠底下那一列沒有進入 hover,所以列首把手一直沒出現 —— 使用者回報「停在會有反應的地方就捲不動」時 S0 是綠的。
// 這裡把滑鼠真的移到一列上、等把手亮了才滾。量在**內嵌框**裡做(FRAME_HOST_HTML):同一份破法在頂層頁面量到 0 次、
// 在內嵌框裡每次捲動開始都回主執行緒一次(2026-12-23 兩種無頭瀏覽器、同源與跨來源都一樣)—— 只量頂層頁面等於沒量。
// 對照組:把把手併回外框那一層(will-change:auto)必須量得到;量不到 = 這條的綠燈不構成證據(紅,--selftest 車道也紅)。
const HANDLE_MERGED_CSS = RING_MERGED_CSS + '[data-hover-row-index]{will-change:auto !important}'
const HOVER_ROUNDS = 4
/** 滑到捲動盒中段一列上、等把手亮了,把滑鼠移到把手上;回把手中心。找不到可拖曳的列 / 把手沒亮 → null */
const dragHandlePoint = async (page) => {
  const at = await page.evaluate(() => {
    const b = document.querySelector('[data-datatable-hscroll]').getBoundingClientRect()
    for (const row of document.querySelectorAll('[data-datatable-panel="center"] [data-row-drag-source]')) { const r = row.getBoundingClientRect(); if (r.top > b.top + b.height / 3 && r.bottom < b.bottom - 40) return { x: b.left + b.width / 2, y: r.top + r.height / 2 } }
    return null
  })
  if (!at) return null
  await page.mouse.move(at.x - 6, at.y); await page.mouse.move(at.x, at.y)
  const box = await page.waitForFunction(() => { for (const e of document.querySelectorAll('[data-hover-row-index]')) if (getComputedStyle(e).opacity === '1') { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 } } return null }, null, { timeout: 5000, polling: 'raf' }).then((h) => h.jsonValue()).catch(() => null)
  if (box) await page.mouse.move(box.x, box.y, { steps: 3 })
  return box
}
const hoverScrollStartProbe = async (page, frame, browser, { css = null } = {}) => {
  const style = css ? await frame.addStyleTag({ content: css }) : null
  const cdp = await page.context().newCDPSession(page)
  let shown = 0, moved = 0, begins = 0, mainHitTests = 0
  try {
    const host = await (await frame.frameElement()).boundingBox()
    const at = await frame.evaluate(() => {
      const box = document.querySelector('[data-datatable-hscroll]'); box.scrollTop = 0
      const b = box.getBoundingClientRect()
      for (const row of document.querySelectorAll('[data-datatable-panel="center"] [data-row-drag-source]')) {
        const r = row.getBoundingClientRect()
        if (r.top > b.top + b.height / 3 && r.bottom < b.bottom - 40) return { x: b.left + b.width / 2, y: r.top + r.height / 2 }
      }
      return null
    })
    if (!at) return { error: '捲動盒中段找不到可以拖曳的列' }
    for (let i = 0; i < HOVER_ROUNDS; i++) {
      await page.mouse.move(host.x + at.x - 6 - i, host.y + at.y); await page.mouse.move(host.x + at.x + i, host.y + at.y)
      if (await frame.waitForFunction(() => [...document.querySelectorAll('[data-hover-row-index]')].some((e) => getComputedStyle(e).opacity === '1'), null, { timeout: 5000, polling: 'raf' }).then(() => true).catch(() => false)) shown++
      const before = await frame.evaluate(() => document.querySelector('[data-datatable-hscroll]').scrollTop)
      const tracer = await startTrace(browser, { categories: ['input', 'cc', 'latencyInfo'] })
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: host.x + at.x + i, y: host.y + at.y, deltaX: 0, deltaY: i % 2 ? -120 : 120 })
      if (await frame.waitForFunction((prev) => document.querySelector('[data-datatable-hscroll]').scrollTop !== prev, before, { timeout: 5000, polling: 'raf' }).then(() => true).catch(() => false)) moved++
      await untilSettled(frame)
      const events = await tracer.stop()
      begins += events.filter((e) => e.name === 'InputHandler::ScrollBegin').length
      mainHitTests += events.filter((e) => e.name === 'PostingHitTestToMainThread').length
    }
    // 捲動盒自己要有不透明的純色底:透明底在一倍螢幕上不走合成器捲動,滾輪照樣要等主執行緒重畫(無頭瀏覽器看不到那一段,所以量決定它的輸入)
    const ground = await frame.evaluate(() => {
      const box = document.querySelector('[data-datatable-hscroll]'), cs = getComputedStyle(box), c = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
      c.fillStyle = cs.backgroundColor; c.fillRect(0, 0, 1, 1)
      return { color: cs.backgroundColor, alpha: c.getImageData(0, 0, 1, 1).data[3], image: cs.backgroundImage }
    })
    return { shown, moved, begins, mainHitTests, ground }
  } finally {
    await cdp.detach().catch(() => {})
    if (style) await style.evaluate((n) => n.remove()).catch(() => {})
  }
}

// ── S0c 各種螢幕倍率下,停在列上開始捲也不回主執行緒(2026-12-23;同一節)──
// 會不會把小東西併進外框那一圈,跟著螢幕倍率變:只量 1 倍時,0.9 / 1.1 / 1.33 / 1.5 倍全壞也看不到(直捲軸頂端那一塊 15px 寬的底被併進去)。
// 倍率要用啟動參數給(`--force-device-scale-factor`,不設視窗模擬):Playwright 的 deviceScaleFactor 是模擬,同一份壞掉的建置量到 0 次。
// 停在日期格:字不會截斷、不跳提示。提示開著時開始捲也會回主執行緒(spec 同一節「已知限制」),那不是這條要守的事。
// 捲軸要佔寬(拿掉 `--hide-scrollbars`):那一塊只有佔寬的捲軸才接指標。樣式用頁內 evaluate 塞,不用 addStyleTag。
const SCALE_FACTORS = [0.9, 1, 1.1, 1.33, 1.5]
const SCALE_CONTROL = [0.9, 1.1, 1.33, 1.5]
const SCALE_ROUNDS = 3
const START_MERGED_CSS = RING_MERGED_CSS + '[data-datatable-vscroll-start-hit]{will-change:auto !important}'
const scaledScrollStart = async (page, browser) => {
  const cdp = await page.context().newCDPSession(page)
  let shown = 0, moved = 0, begins = 0, mainHitTests = 0
  try {
    for (let i = 0; i < SCALE_ROUNDS; i++) {
      const at = await page.evaluate(() => {
        const b = document.querySelector('[data-datatable-hscroll]').getBoundingClientRect()
        for (const cell of document.querySelectorAll('[data-datatable-panel="center"] [data-row-drag-source] [data-column-id="dueDate"]')) { const r = cell.getBoundingClientRect(); if (r.top > b.top + b.height / 3 && r.bottom < b.bottom - 40 && r.right < b.right) return { x: r.left + r.width / 2, y: r.top + r.height / 2 } }
        return null
      })
      if (!at) return { error: '捲動盒中段找不到可以拖曳的列的日期格' }
      await page.mouse.move(at.x - 12 - i, at.y); await page.mouse.move(at.x + i, at.y)
      if (await page.waitForFunction(() => [...document.querySelectorAll('[data-hover-row-index]')].some((e) => getComputedStyle(e).opacity === '1'), null, { timeout: 5000, polling: 'raf' }).then(() => true).catch(() => false)) shown++
      await untilSettled(page)
      if (await page.evaluate(() => !!document.querySelector('[data-radix-popper-content-wrapper]'))) return { error: '滑鼠停的那一格跳出了提示(提示開著時開始捲本來就會回主執行緒,量到的不是這條要守的事)' }
      const before = await page.evaluate(() => document.querySelector('[data-datatable-hscroll]').scrollTop)
      const tracer = await startTrace(browser, { categories: ['input', 'cc', 'latencyInfo'] })
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: at.x + i, y: at.y, deltaX: 0, deltaY: 120 })
      if (await page.waitForFunction((prev) => document.querySelector('[data-datatable-hscroll]').scrollTop !== prev, before, { timeout: 5000, polling: 'raf' }).then(() => true).catch(() => false)) moved++
      await untilSettled(page)
      const events = await tracer.stop()
      begins += events.filter((e) => e.name === 'InputHandler::ScrollBegin').length
      mainHitTests += events.filter((e) => e.name === 'PostingHitTestToMainThread').length
    }
    return { shown, moved, begins, mainHitTests }
  } finally { await cdp.detach().catch(() => {}) }
}

// ── S0e 整頁組合:外殼 + 表格 + 收起的 AI 入口鈕,每個捲動區開始捲都不回主執行緒(2026-12-23;同一節)──
// S0–S0d 都只有一張表。真實頁面上另有兩個看不見、蓋滿整塊、不接指標的框(外殼主欄的焦點框圖層、入口鈕外面的裁切框),
// 任一個沒處理,旁邊接指標的小東西就併進去,整頁每個捲動區開始捲都要等 —— 只有表格的範例全綠時使用者照樣卡。
// 三個對照組各還原一處,每一個都必須量得到。視窗開矮,讓側欄與右側面板也捲得動。
// 1 倍螢幕上側欄與右側面板(ScrollArea)的底是透明的,Chromium 不給它們一層,跟旁邊的把手、捲軸、滿版框併在一起;把手與捲軸各自一層就不用等
//(2026-12-25,BL-907;在那之前 1 倍只判表格)。底不加不透明的顏色、也不宣告 `will-change: scroll-position`:前者要知道底下是什麼、還會改自動捲軸的深淺,
// 後者會把次像素的字變成灰階。
const PAGE_STORY = 'design-system-components-appshell-展示--long-table-with-agent-entry'
const PAGE_SCALES = [1, 1.5]
// 入口鈕自己有一層,不會併進另外兩個框;產品自己疊的小按鈕多半沒有。後兩個對照組先把鈕換成那種(裁切框藏起來、鈕看得見、都沒有自己的層),
// 這個樣子本身也必須 0 次,再各還原一處。
// 入口鈕看得見的整塊自己一層之後(BL-949),單獨還原一個框就量不到了;所以三個對照組都先把它併回鈕上。
const FAB_BUTTON = '[data-agent-fab-zone] ~ * button'
const FAB_MERGED_CSS = ':has(> [data-agent-fab-face]){pointer-events:auto !important;will-change:auto !important}'
const PLAIN_BUTTON_CSS = ':has(> [data-agent-fab-zone]){will-change:auto !important;visibility:hidden}:has(> [data-agent-fab-zone]) > *{will-change:auto !important;visibility:visible}'
const PAGE_CONTROLS = [
  ['入口鈕外面的裁切框沒有自己的層(agent-panel-fab.tsx)', ':has(> [data-agent-fab-zone]),[data-agent-fab-zone] ~ *{will-change:auto !important}'],
  ['表格外框那一圈沒有自己的層(data-table.css `[data-data-table-outer]::after`)', RING_MERGED_CSS],
  ['主欄的焦點框圖層平常看得見(app-shell.tsx `data-app-shell-main-column` 的 ::after)', '[data-app-shell-main-column]::after{visibility:visible !important}'],
]
// 1 倍時側欄、右側面板的對照組(BL-907):把手與捲軸併回去,兩個都必須量得到。1.5 倍時捲動區自己一層,量不到這件事
// 低倍率時捲動區墊了實底、本來就自己一層(ScrollArea/use-scroll-ground.ts),併回去也量不到 —— 連實底一起拿掉才看得到這兩件的作用
const PANEL_PARTS_MERGED_CSS = '[data-radix-scroll-area-viewport]{background:none !important}[role="separator"],[data-radix-scroll-area-viewport] ~ *{will-change:auto !important}'
/** 頁面上每一個直向捲得動、滑鼠點得到的區塊 → [{ n, name, x, y }];順手在元素上記 data-scroll-probe */
const pageScrollers = (page) => page.evaluate(() => {
  const can = (e) => /(auto|scroll)/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 4
  const out = []
  for (const e of [...document.querySelectorAll('*')].filter(can)) {
    const r = e.getBoundingClientRect()
    const name = e.hasAttribute('data-datatable-hscroll') ? '表格' : e.hasAttribute('data-datatable-vscroll-proxy') ? '表格的直捲軸' : e.closest('[data-sidebar="sidebar"]') ? '側欄' : e.closest('aside') ? '右側面板' : e.tagName.toLowerCase()
    spot: for (const fy of [0.5, 0.35, 0.65]) for (const fx of [0.5, 0.62, 0.3]) {
      const x = r.left + r.width * fx, y = r.top + r.height * fy
      let hit = document.elementFromPoint(x, y); while (hit && !can(hit)) hit = hit.parentElement
      if (hit === e) { e.dataset.scrollProbe = String(out.length); out.push({ n: out.length, name, x, y }); break spot }
    }
  }
  return out
})
// 回主執行緒 0 次 ≠ 不用等(2026-12-25,BL-907):捲動內容沒有自己一層時命中測試也是 0 次,但每捲一格都要主執行緒重畫,頁面忙多久就等多久(1 倍、忙 200 毫秒:0 次、照樣等 300 毫秒)。
// 所以另外直接讀合成器收到的捲動節點:`is_composited` = 這個捲動區由合成器自己捲。是狀態不是時間,跟機器快慢無關。
// 節點沒有 DOM 的名字,用「外框大小 + 內容大小」(裝置像素)對;同樣大小的有好幾個時,全部成立才算
const SCROLL_TRACE = ['input', 'cc', 'latencyInfo', 'disabled-by-default-cc.debug']
const NO_LAYER_CSS = (box) => `${box} { background-color: transparent !important; will-change: auto !important } ${box} > * { will-change: auto !important }`
const NO_LAYER = '沒有自己一層(每捲一格都要主執行緒重畫)'
/** 合成器自己捲 = true、要等主執行緒重畫 = false、讀不到或對不到 = null(儀器失效) */
const scrollsOnCompositor = (events, box) => {
  const nodes = []
  const walk = (value) => { if (!value || typeof value !== 'object') return; if ('is_composited' in value) nodes.push(value); else Object.values(value).forEach(walk) }
  walk(events.filter((e) => e.name.includes('ReceivedPropertyTrees')).sort((a, b) => a.ts - b.ts).at(-1)?.args)
  const near = (a, b) => Math.abs(a - b * box.dpr) <= 2
  const same = nodes.filter((n) => near(n.container_bounds.width, box.width) && near(n.container_bounds.height, box.height) && near(n.bounds.width, box.scrollWidth) && near(n.bounds.height, box.scrollHeight))
  return same.length ? same.every((n) => n.is_composited) : null
}
const scrollBox = (page, selector, n = 0) => page.evaluate(([sel, i]) => { const e = document.querySelectorAll(sel)[i]; return { width: e.clientWidth, height: e.clientHeight, scrollWidth: e.scrollWidth, scrollHeight: e.scrollHeight, dpr: devicePixelRatio } }, [selector, n])
// frame:捲動盒在內嵌頁裡時給那一頁(S0f);座標一律是整個視窗的
const pageScrollStart = async (page, browser, at, frame = page, axis = 'y') => {
  const cdp = await page.context().newCDPSession(page)
  const edge = axis === 'x' ? 'scrollLeft' : 'scrollTop'
  const top = () => frame.evaluate(([n, key]) => document.querySelector(`[data-scroll-probe="${n}"]`)[key], [at.n, edge])
  let moved = 0, begins = 0, mainHitTests = 0, own = null
  try {
    for (const delta of [120, -120]) {
      await page.mouse.move(at.x - 6, at.y); await page.mouse.move(at.x, at.y); await untilSettled(frame)
      const before = await top()
      const tracer = await startTrace(browser, { categories: SCROLL_TRACE })
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: at.x, y: at.y, deltaX: axis === 'x' ? delta : 0, deltaY: axis === 'x' ? 0 : delta })
      if (await frame.waitForFunction(([n, prev, key]) => document.querySelector(`[data-scroll-probe="${n}"]`)[key] !== prev, [at.n, before, edge], { timeout: 5000, polling: 'raf' }).then(() => true).catch(() => false)) moved++
      await untilSettled(frame)
      const events = await tracer.stop()
      begins += events.filter((e) => e.name === 'InputHandler::ScrollBegin').length
      own = scrollsOnCompositor(events, await scrollBox(frame, `[data-scroll-probe="${at.n}"]`))
      mainHitTests += events.filter((e) => e.name === 'PostingHitTestToMainThread').length
    }
    return { moved, begins, mainHitTests, own, measured: moved === 2 && begins >= 2 && own !== null }
  } finally { await cdp.detach().catch(() => {}) }
}

// ── S0i 圓角外框裡的捲動區開始捲(2026-12-25,BL-907;data-table-scroll-performance.spec.md 同一節「做法」)──
// 兩層一起驗:① 捲動路徑本身 —— 從捲動區往外走到頁面,任何一層有「圓角 + 裁切」、遮罩或 clip-path,或捲動區自己有圓角,就一定要等
//(不靠瀏覽器版本:遮罩在 Chromium 159 以前量不到,160 起要等);② 真的捲,數回主執行緒幾次。
// 每一種外框一則;視窗開矮,內容才捲得動。第 4 欄 = 要先點哪裡才打開。
const FRAME_STORIES = [
  ['行事曆週檢視', 'design-system-components-calendar-展示--team-week-view', 620],
  ['行事曆議程', 'design-system-components-calendar-展示--team-agenda-view', 420],
  ['外面再包一層捲動區的行事曆', 'design-system-components-calendar-設計規格--late-night-short-events', 620],
  ['自己有圓角的 ScrollArea', 'design-system-components-scrollarea-展示--sidebar-nav', 700],
  ['對話框', 'design-system-components-dialog-展示--long-content-open', 620],
  ['側邊面板', 'design-system-components-sheet-展示--open-snapshot', 320],
  ['彈出面板(行事曆更多清單)', 'design-system-components-calendar-設計規格--more-list-open', 700],
  ['功能導覽卡', 'design-system-components-coachmark-展示--long-content', 620],
  ['日期時間面板', 'design-system-components-datepicker-展示--show-time-popover-open', 420],
  ['時間面板', 'design-system-components-timepicker-展示--now-is-secondary-button', 620],
  ['選單欄位的清單', 'design-system-components-select-展示--thousands-of-options', 420, '[role="combobox"]'],
  ['動作選單', 'design-system-components-dropdownmenu-展示--open-snapshot', 160],
]
// 捲動路徑上擋路的東西;沒有 = 空字串
const pathBlocker = (page, n) => page.evaluate((n) => {
  const scroller = document.querySelector(`[data-scroll-probe="${n}"]`), name = (e) => `${e.tagName.toLowerCase()}${[...e.attributes].filter((a) => /^(role|data-(slot|corner|overlay|layout|radix-scroll))/.test(a.name)).slice(0, 2).map((a) => `[${a.name}]`).join('')}`
  const round = (c) => [c.borderTopLeftRadius, c.borderTopRightRadius, c.borderBottomRightRadius, c.borderBottomLeftRadius].some((v) => parseFloat(v) > 0)
  if (round(getComputedStyle(scroller))) return `捲動區自己有圓角:${name(scroller)}`
  for (let e = scroller; e; e = e.parentElement) {
    const c = getComputedStyle(e)
    if (round(c) && (c.overflowX !== 'visible' || c.overflowY !== 'visible')) return `圓角 + 裁切:${name(e)}`
    if (c.maskImage !== 'none') return `遮罩:${name(e)}`
    if (e !== scroller && c.clipPath !== 'none') return `clip-path:${name(e)}`
  }
  return ''
}, n)
/**
 * 捲動中逐格看四個角:捲動內容塗紅,外框圓弧外面(角往內 0.5px 那一點)要一直不是紅的。把切角的形狀綁在捲動上的寫法,停下來都對、
 * 捲動中慢一格露出直角(2026-12-25 核對時量到),只看停住的畫面抓不到。只看捲動區真的貼到的角;一個都沒貼到回 corners 0(不適用)。
 */
const cornersWhileScrolling = async (page, at) => {
  const cdp = await page.context().newCDPSession(page), shots = []
  cdp.on('Page.screencastFrame', (e) => { shots.push(e.data); cdp.send('Page.screencastFrameAck', { sessionId: e.sessionId }).catch(() => {}) })
  const box = await page.evaluate((n) => {
    const e = document.querySelector(`[data-scroll-probe="${n}"]`), r = e.getBoundingClientRect(), points = [], style = document.createElement('style')
    style.id = 's0i-red'
    style.textContent = '[data-s0i-red], [data-s0i-red] * { background: rgb(255, 0, 0) !important; color: rgb(255, 0, 0) !important; border-color: rgb(255, 0, 0) !important; border-radius: 0 !important; box-shadow: none !important; opacity: 1 !important }'
    document.head.append(style)
    ;(e.querySelector(':scope > * > [data-corner-window] > [data-corner-track]') ?? e.firstElementChild).setAttribute('data-s0i-red', '')
    for (let f = e.parentElement; f; f = f.parentElement) {
      const c = getComputedStyle(f), b = f.getBoundingClientRect(), w = parseFloat(c.borderTopWidth)
      if (parseFloat(c.borderBottomLeftRadius) - w < 2) continue
      for (const [x, y, sx, sy, near] of [[b.left + w, b.top + w, 1, 1, [r.left, r.top]], [b.right - w, b.top + w, -1, 1, [r.right, r.top]], [b.left + w, b.bottom - w, 1, -1, [r.left, r.bottom]], [b.right - w, b.bottom - w, -1, -1, [r.right, r.bottom]]]) if (Math.abs(near[0] - x) < 1 && Math.abs(near[1] - y) < 1) points.push([x + sx * 0.5, y + sy * 0.5])
      break
    }
    e.scrollTop = 40
    return { points, x: r.left + r.width / 2, y: r.top + r.height / 2, width: innerWidth }
  }, at.n)
  try {
    if (!box.points.length) return { corners: 0, frames: 0, bad: 0 }
    await page.mouse.move(box.x, box.y); await untilSettled(page)
    await cdp.send('Page.startScreencast', { format: 'png', everyNthFrame: 1 })
    for (let i = 0; i < 20; i++) { await cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: box.x, y: box.y, deltaX: 0, deltaY: i < 10 ? 12 : -12 }); await new Promise((r) => setTimeout(r, 16)) } // 固定等待:手勢節奏,一格送一下(約一個影格)
    await untilSettled(page)
    await cdp.send('Page.stopScreencast')
    const bad = shots.filter((data) => {
      const png = PNG.sync.read(Buffer.from(data, 'base64')), scale = png.width / box.width
      return box.points.some(([x, y]) => { const i = (Math.floor(y * scale) * png.width + Math.floor(x * scale)) * 4; return png.data[i] - png.data[i + 1] > 120 })
    }).length
    return { corners: box.points.length, frames: shots.length, bad }
  } finally {
    await page.evaluate(() => { document.getElementById('s0i-red')?.remove(); document.querySelector('[data-s0i-red]')?.removeAttribute('data-s0i-red') })
    await cdp.detach().catch(() => {})
  }
}
// ── S0j 兩端有淡出的橫向列,開始捲不回主執行緒(2026-12-25,BL-907)──
const FADE_ROW_STORIES = [['分頁列(箭頭)', 'design-system-components-tabs-展示--overflow-scroll'], ['分頁列(⌄)', 'design-system-components-tabs-展示--overflow-menu'], ['標籤列', 'design-system-components-chip-設計原則--layout-rule']]
/** 頁面函式:放不下的橫向列各自的位置,與「自己或祖先有沒有遮罩」「可視窗有沒有淡出」 */
const fadeRowsPage = () => [...document.querySelectorAll('[data-overflow-scroller]')].flatMap((e, n) => {
  if (e.scrollWidth <= e.clientWidth + 1) return []
  let masked = false
  for (let a = e; a; a = a.parentElement) if (getComputedStyle(a).maskImage !== 'none') masked = true
  const win = e.querySelector(':scope > [data-overflow-fade-window]'), r = e.getBoundingClientRect()
  return [{ n, x: r.x + r.width / 2, y: r.y + r.height / 2, masked, faded: !!win && getComputedStyle(win).maskImage !== 'none' }]
})
/**
 * 捲動中逐格讀兩端的淡出:項目塗黑,邊緣第一個像素要是淡的(列底)、中間要是黑的。把漸層位置綁在捲動上的寫法,
 * 停下來都對、捲動中每隔一格慢一格(2026-12-25 核對時量到),所以只看停住的畫面抓不到。
 */
const fadeWhileScrolling = async (page, at) => {
  const cdp = await page.context().newCDPSession(page), frames = []
  cdp.on('Page.screencastFrame', (e) => { frames.push(e.data); cdp.send('Page.screencastFrameAck', { sessionId: e.sessionId }).catch(() => {}) })
  const box = await page.evaluate((n) => {
    const e = document.querySelectorAll('[data-overflow-scroller]')[n], style = document.createElement('style')
    style.id = 's0j-black'
    style.textContent = `[data-s0j] * { background: rgb(0, 0, 0) !important; color: rgb(0, 0, 0) !important; border-color: rgb(0, 0, 0) !important; border-radius: 0 !important }`
    document.head.append(style)
    e.firstElementChild.firstElementChild.setAttribute('data-s0j', '')
    e.scrollLeft = 40
    const r = e.getBoundingClientRect()
    return { left: r.left, right: r.right, y: r.top + r.height / 2, width: innerWidth }
  }, at.n), { width } = box
  try {
    await page.mouse.move((box.left + box.right) / 2, box.y); await untilSettled(page)
    await cdp.send('Page.startScreencast', { format: 'png', everyNthFrame: 1 })
    // 每 16 毫秒捲 4px,來回,不碰到兩端
    for (let i = 0; i < 20; i++) { await cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: (box.left + box.right) / 2, y: box.y, deltaX: i < 10 ? 4 : -4, deltaY: 0 }); await new Promise((r) => setTimeout(r, 16)) } // 固定等待:手勢節奏,一格送一下(約一個影格)
    await untilSettled(page)
    await cdp.send('Page.stopScreencast')
    const off = frames.map((data) => {
      const png = PNG.sync.read(Buffer.from(data, 'base64')), scale = png.width / width
      const at = (x) => png.data[(Math.round(box.y * scale) * png.width + Math.round(x * scale)) * 4]
      return at(box.left + 1) < 128 || at(box.right - 2) < 128
    })
    return { frames: frames.length, bad: off.filter(Boolean).length }
  } finally {
    await page.evaluate(() => { document.getElementById('s0j-black')?.remove(); document.querySelector('[data-s0j]')?.removeAttribute('data-s0j') })
    await cdp.detach().catch(() => {})
  }
}
/** 捲過之後,項目塗黑,列中線上深色像素的比例。內容被遮光時是 0 */
const fadeRowInk = async (page, at, animations = 'allow') => {
  const box = await page.evaluate((n) => {
    const e = document.querySelectorAll('[data-overflow-scroller]')[n], style = document.createElement('style')
    style.id = 's0j-black'
    style.textContent = '[data-s0j] * { background: rgb(0, 0, 0) !important; border-radius: 0 !important }'
    document.head.append(style)
    e.firstElementChild.firstElementChild.setAttribute('data-s0j', '')
    e.scrollLeft = e.scrollWidth
    const r = e.getBoundingClientRect()
    return { x: r.left, y: Math.floor(r.top + r.height / 2), width: r.width, height: 1 }
  }, at.n)
  try {
    await untilSettled(page)
    const png = PNG.sync.read(await page.screenshot({ clip: box, animations }))
    let dark = 0
    for (let x = 0; x < png.width; x++) if (png.data[x * 4] < 128) dark++
    return dark / png.width
  } finally {
    await page.evaluate(() => { document.getElementById('s0j-black')?.remove(); document.querySelector('[data-s0j]')?.removeAttribute('data-s0j') })
  }
}
// ── S0k DS 點名的捲動區(`data-scroll-ground`),低倍率螢幕上自己一層(2026-12-25,BL-907;data-table-scroll-performance.spec.md 同一節「做法」)──
// 回主執行緒幾次看不出這件事:直向那一則沒有自己一層時也是 0 次,但每捲一格都要主執行緒重畫(頁面持續忙時 300ms)。所以直接看有沒有一層跟整段捲動內容一樣大。
const PAGE_AREA_STORIES = [
  ['外殼的側欄與右側面板', 'design-system-components-appshell-展示--long-table-with-agent-entry'],
  ['行事曆日檢視', 'design-system-components-calendar-展示--team-day-view'],
  ['行事曆月檢視', 'design-system-components-calendar-設計原則--color-semantic'],
  ['明說底色:畫布', 'design-system-components-scrollarea-展示--vertical-issue-list', true],
  ['明說底色:卡片底', 'design-system-components-scrollarea-設計規格--overview', true],
  ['明說底色:看板欄的灰底', 'design-system-components-appshell-展示--board-view-by-status', true, 640], // 視窗矮一點,欄才捲得動
]
/** 一般的 ScrollArea:底下是產品的東西,不准墊 */
const PLAIN_AREA_STORY = 'design-system-components-scrollarea-展示--sidebar-nav'
// ── S0l 浮層裡的字跟原本同一種(2026-12-25,BL-907;styles/base.css「浮層裡的提示框、自己不捲的表格,字維持灰階」)──
// 同一層裡每一段字底下都是實底,瀏覽器才用次像素的字(邊緣帶顏色)。浮層的捲動區自己一層之後,內容只有提示框或表格就符合,所以每種單獨放、旁邊不放別的字。截圖比對抓不到:平常跑檢查的瀏覽器不開次像素的字,
// 所以用自己的字型設定打開它。同一段字放在頁面上一定帶顏色,拿來證明這台真的有打開。
const EDGE_TEXT = '量字的邊'
const EDGE_ITEMS = ['提示框', '標籤', '不捲的表格', '會捲的表格']
const EDGE_SHELLS = ['對話框', '側邊面板', '彈出面板']
/** 改版前(BL-907 之前)就帶顏色的:自己會捲的表格(自己一層;彈出面板除外)、側邊面板裡的表格 1.2 倍起 */
const edgeTinted = (where, item, scale) => (where === '對話框' && item === '會捲的表格') || (where === '側邊面板' && (item === '會捲的表格' || (item === '不捲的表格' && scale >= 1.2)))
const EDGE_FILTER_OFF = '[data-corner-banner], [data-datatable-hscroll] { filter: none !important }'
const EDGE_FONTS = `<?xml version="1.0"?><!DOCTYPE fontconfig SYSTEM "fonts.dtd">
<fontconfig><include ignore_missing="yes">/etc/fonts/fonts.conf</include>
<match target="font"><edit name="antialias" mode="assign"><bool>true</bool></edit><edit name="rgba" mode="assign"><const>rgb</const></edit><edit name="lcdfilter" mode="assign"><const>lcddefault</const></edit></match>
<match target="pattern"><edit name="rgba" mode="assign"><const>rgb</const></edit><edit name="antialias" mode="assign"><bool>true</bool></edit></match></fontconfig>`
const EDGE_HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { Alert } from '@/design-system/components/Alert/alert'
import { DataTable } from '@/design-system/components/DataTable/data-table'
import { Dialog, DialogBody, DialogContent, DialogHeader, DialogTitle } from '@/design-system/components/Dialog/dialog'
import { Popover, PopoverBody, PopoverContent, PopoverTrigger } from '@/design-system/components/Popover/popover'
import { ScrollArea } from '@/design-system/components/ScrollArea/scroll-area'
import { Sheet, SheetBody, SheetContent, SheetHeader, SheetTitle } from '@/design-system/components/Sheet/sheet'
import { Tag } from '@/design-system/components/Tag/tag'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
const TEXT = '${EDGE_TEXT}'
const COLUMNS = [{ id: 'n', accessorKey: 'n', header: '名稱' }]
const ROWS = Array.from({ length: 30 }, (_, i) => ({ n: i ? '任務 ' + i : TEXT }))
const ITEMS = {
  提示框: <Alert variant="error" title={TEXT} />,
  標籤: <Tag>{TEXT}</Tag>,
  不捲的表格: <DataTable selectable columns={COLUMNS} data={ROWS.slice(0, 1)} getRowId={(r) => r.n} defaultSelection={{ mode: 'include', ids: [TEXT] }} aria-label="任務" />,
  會捲的表格: <DataTable selectable columns={COLUMNS} data={ROWS} maxHeight={120} getRowId={(r) => r.n} defaultSelection={{ mode: 'include', ids: [TEXT] }} aria-label="任務" />,
}
const SHELLS = {
  對話框: (c) => <Dialog defaultOpen><DialogContent><DialogHeader><DialogTitle>標題</DialogTitle></DialogHeader><DialogBody>{c}</DialogBody></DialogContent></Dialog>,
  側邊面板: (c) => <Sheet defaultOpen><SheetContent><SheetHeader><SheetTitle>標題</SheetTitle></SheetHeader><SheetBody>{c}</SheetBody></SheetContent></Sheet>,
  彈出面板: (c) => <Popover defaultOpen><PopoverTrigger asChild><button type="button">開</button></PopoverTrigger><PopoverContent><PopoverBody>{c}</PopoverBody></PopoverContent></Popover>,
  頁面: (c) => <div className="bg-surface" style={{ width: 400 }}><ScrollArea style={{ height: 300 }}>{c}</ScrollArea></div>,
}
const root = createRoot(document.getElementById('root'))
window.__showEdge = (shell, item) => root.render(<TooltipProvider key={shell + item}><div id="ready">{SHELLS[shell](<div>{ITEMS[item]}<div style={{ height: 600 }} /></div>)}</div></TooltipProvider>)
root.render(<div id="ready">ready</div>)`
/** 那段字的筆畫有多少比例帶顏色(0 = 灰階;次像素的字五成以上);找不到、或不在捲得動的區塊裡 = null */
const tintedShare = async (page) => {
  const at = await page.evaluate((text) => {
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    while (walk.nextNode()) {
      if (walk.currentNode.data !== text) continue
      const range = document.createRange(); range.selectNodeContents(walk.currentNode)
      const r = range.getBoundingClientRect(); if (r.width < 8 || r.right > innerWidth || r.bottom > innerHeight) continue
      for (let e = walk.currentNode.parentElement; e; e = e.parentElement) if (/auto|scroll/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 4) return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, dpr: devicePixelRatio }
    }
    return null
  }, EDGE_TEXT)
  if (!at) return null
  const png = PNG.sync.read(await page.screenshot({ animations: 'disabled' })), count = new Map()
  for (let y = Math.floor(at.top * at.dpr); y < at.bottom * at.dpr; y++) for (let x = Math.floor(at.left * at.dpr); x < at.right * at.dpr; x++) { const key = png.data.readUIntBE((y * png.width + x) * 4, 3); count.set(key, (count.get(key) ?? 0) + 1) }
  // 底 = 最多的顏色,字 = 離底最遠的顏色;每個像素三個色版各自算「離字多近」,三個不一樣近 = 帶顏色
  const rgb = (key) => [key >> 16, (key >> 8) & 255, key & 255], seen = [...count], bg = rgb(seen.reduce((a, b) => (b[1] > a[1] ? b : a))[0])
  const far = (c) => c.reduce((sum, v, i) => sum + Math.abs(v - bg[i]), 0), ink = seen.reduce((a, [key]) => (far(rgb(key)) > far(a) ? rgb(key) : a), bg)
  let inked = 0, tinted = 0
  for (const [key, n] of seen) { const near = rgb(key).map((v, i) => (v - bg[i]) / (ink[i] - bg[i] || 1)); if (Math.max(...near) < 0.12) continue; inked += n; if (Math.max(...near) - Math.min(...near) > 0.14) tinted += n }
  return inked ? tinted / inked : null
}
/** 跟捲動內容一樣大的圖層有幾層;讀不到 = null。內容自己一層時多一層(裡面的表格可能本來就有一層一樣大的,所以要跟拿掉實底後比) */
const contentsLayers = async (page) => {
  const cdp = await page.context().newCDPSession(page); let layers = null
  cdp.on('LayerTree.layerTreeDidChange', (e) => { if (e.layers) layers = e.layers })
  try {
    await cdp.send('DOM.enable'); await cdp.send('LayerTree.enable')
    await page.evaluate(() => { const nudge = document.createElement('i'); nudge.style.cssText = 'position:fixed;width:3px;height:3px;will-change:transform'; document.body.append(nudge); setTimeout(() => nudge.remove(), 0) })
    await untilSettled(page)
    const size = await page.evaluate(() => { const e = document.querySelector('[data-scroll-probe="0"]'); return [e.scrollWidth * devicePixelRatio, e.scrollHeight * devicePixelRatio] }) // 圖層的大小是裝置像素
    return layers ? layers.filter((l) => Math.abs(l.width - size[0]) <= 2 && Math.abs(l.height - size[1]) <= 2).length : null
  } finally { await cdp.detach().catch(() => {}) }
}
const fadeRowScrollStart = async (page, browser, at) => {
  const cdp = await page.context().newCDPSession(page), left = () => page.evaluate((n) => document.querySelectorAll('[data-overflow-scroller]')[n].scrollLeft, at.n)
  let moved = 0, begins = 0, mainHitTests = 0, own = null
  try {
    for (const deltaX of [60, -60]) {
      await page.mouse.move(at.x - 6, at.y); await page.mouse.move(at.x, at.y); await untilSettled(page)
      const before = await left()
      const tracer = await startTrace(browser, { categories: SCROLL_TRACE })
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: at.x, y: at.y, deltaX, deltaY: 0 })
      if (await page.waitForFunction(([n, prev]) => document.querySelectorAll('[data-overflow-scroller]')[n].scrollLeft !== prev, [at.n, before], { timeout: 5000, polling: 'raf' }).then(() => true).catch(() => false)) moved++
      await untilSettled(page)
      const events = await tracer.stop()
      begins += events.filter((e) => e.name === 'InputHandler::ScrollBegin').length
      own = scrollsOnCompositor(events, await scrollBox(page, '[data-overflow-scroller]', at.n))
      mainHitTests += events.filter((e) => e.name === 'PostingHitTestToMainThread').length
    }
    return { moved, begins, mainHitTests, own, measured: moved === 2 && begins >= 2 && own !== null }
  } finally { await cdp.detach().catch(() => {}) }
}

// ── S0h 陰影自己一層的浮層,陰影只有一份(2026-12-25,BL-907)──
// 外殼是同一個 PopoverContent;用 style 再傳一份陰影會跟自己一層的那份疊在一起、變深(SelectMenu 這樣疊過)
const SHADOW_BODY = '[data-radix-popper-content-wrapper] > [data-state]'
const SHADOW_STORIES = [['彈出面板', 'design-system-components-popover-展示--open-snapshot'], ['選單欄位的清單', 'design-system-components-select-展示--loading-first-open'], ['日期面板', 'design-system-components-datepicker-展示--range-popover-open']]
// ── S0g 旁邊開著浮層時開始捲(2026-12-23;同一節「旁邊的浮層,陰影自己一層」)──
// 提示泡泡、名片、彈出面板、AI 決策卡、AI 入口鈕的陰影往外暈 32–48px,滑鼠停在旁邊的內容上常常就落在陰影底下。陰影跟接指標的本體同一層就要等主執行緒;
// 自己一層(styles/base.css `elevation-200-apart`;入口鈕是看得見的整塊自己一層,agent-panel-fab.tsx)就不用。用到的五處各量一次,對照組把陰影畫回本體。
// 決策卡在 1.5 倍量:對話捲動區(ScrollArea)的底是透明的,1 倍時本來就要等(spec 同一節「已知限制」)。範例的對話不夠長,量測時補一塊讓它捲得動。
const POPPER_SURFACE = '[data-radix-popper-content-wrapper] > [data-state]'
const BESIDE_OVERLAYS = [
  ['提示泡泡', 1, 'design-system-components-datatable-展示--focus-cell', POPPER_SURFACE, () => {
    const box = document.querySelector('[data-datatable-hscroll]'), b = box.getBoundingClientRect()
    return [box, [...box.querySelectorAll('[role="cell"] *, [role="gridcell"] *')].find((e) => {
      if (e.children.length || e.scrollWidth <= e.clientWidth + 1 || getComputedStyle(e).textOverflow !== 'ellipsis') return false
      const r = e.getBoundingClientRect()
      return r.top > b.top + 40 && r.bottom < Math.min(innerHeight, b.bottom) - 16 && e.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))
    })]
  }],
  ['名片', 1, 'design-system-components-datatable-展示--roadmap-all-in-one', POPPER_SURFACE, () => {
    const box = document.querySelector('[data-datatable-hscroll]'), b = box.getBoundingClientRect()
    return [box, [...box.querySelectorAll('[data-cell-id] [data-state] > [data-avatar-size]')].find((e) => {
      const r = e.getBoundingClientRect()
      return r.top > b.top + 40 && r.bottom < Math.min(innerHeight, b.bottom) - 16 && e.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))
    })]
  }],
  ['AI 決策卡', 1.5, 'design-system-components-agentpanel-展示--decision-card-open', '[role="complementary"] [role="group"][data-escape-layer]', () => {
    const box = [...document.querySelectorAll('[role="complementary"] [data-radix-scroll-area-viewport]')].find((v) => !v.closest('[data-escape-layer]'))
    if (box && !box.querySelector('[data-s0g-filler]')) { const f = document.createElement('div'); f.setAttribute('data-s0g-filler', ''); f.style.height = '2000px'; box.firstElementChild.append(f) }
    return [box, box]
  }],
  // 點開才有的面板:範例裡旁邊沒有捲動區,量測時在它底下墊一塊
  ['彈出面板', 1, 'design-system-components-popover-展示--open-snapshot', '[role="dialog"][data-state="open"]', () => {
    let box = document.querySelector('[data-s0g-page]')
    if (!box) { box = document.createElement('div'); box.setAttribute('data-s0g-page', ''); box.style.cssText = 'position:fixed;inset:0;overflow:auto;background:#fff'; box.innerHTML = '<div style="height:3000px"></div>'; document.body.prepend(box) }
    return [box, box]
  }],
  // 收起右側面板,入口鈕才疊在表格上(同 S0e)
  ['AI 入口鈕', 1, PAGE_STORY, FAB_BUTTON, () => { const box = document.querySelector('[data-datatable-hscroll]'); return [box, box] }, (page) => page.click('aside button[aria-label="關閉"]')],
]
const SHADOW_ON_BODY_CSS = `.elevation-200-apart{box-shadow:var(--elevation-200) !important}.elevation-200-apart::before{display:none !important}${FAB_MERGED_CSS}`
const besideScrollStart = async (page, browser, surface, pick) => {
  const cdp = await page.context().newCDPSession(page)
  const top = () => page.evaluate(() => document.querySelector('[data-s0g-box]').scrollTop)
  try {
    // 先捲回頂端、等列換完,再挑停的地方(反過來挑到的格子會被換掉)
    const choose = (mark) => page.evaluate(([source, mark]) => {
      const [box, spot] = new Function(`return (${source})()`)()
      if (!box || (mark && !spot)) return null
      for (const e of document.querySelectorAll('[data-s0g-spot]')) e.removeAttribute('data-s0g-spot')
      if (!mark) { box.setAttribute('data-s0g-box', ''); box.scrollTop = 0; return true }
      spot.setAttribute('data-s0g-spot', '')
      const r = spot.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
    }, [pick.toString(), mark])
    await page.mouse.move(2, 2); await untilSettled(page)
    if (!await choose(false)) return { error: '找不到捲動區' }
    await untilSettled(page)
    const from = await choose(true)
    if (!from) return { error: '找不到可以停的地方' }
    await page.mouse.move(from.x - 6, from.y); await page.mouse.move(from.x, from.y)
    if (!await page.waitForSelector(surface, { timeout: 5000 }).catch(() => null)) return { error: '浮層沒有開' }
    await untilSettled(page)
    // 停在「那塊內容離浮層最近的地方」:一定在陰影底下、不在浮層上
    const at = await page.evaluate((sel) => {
      const box = document.querySelector('[data-s0g-box]'), spot = document.querySelector('[data-s0g-spot]'), card = document.querySelector(sel)?.getBoundingClientRect()
      if (!card) return null
      const t = spot.getBoundingClientRect(), mid = { x: card.left + card.width / 2, y: card.top + card.height / 2 }, clamp = (v, a, b) => Math.min(Math.max(v, a), b)
      const p = spot === box ? { x: mid.x, y: card.top - 8 } : { x: clamp(mid.x, t.left + 2, t.right - 2), y: clamp(mid.y, t.top + 2, t.bottom - 2) }
      const inside = (l, up, r, d) => p.x > card.left - l && p.x < card.right + r && p.y > card.top - up && p.y < card.bottom + d
      return { ...p, shaded: inside(32, 16, 32, 48) && !inside(0, 0, 0, 0), overBox: box.contains(document.elementFromPoint(p.x, p.y)) }
    }, surface)
    if (!at?.shaded || !at.overBox) return { error: `停的地方${!at ? '量不到(浮層關了)' : !at.shaded ? '不在陰影底下' : '不在捲動區裡'}` }
    await page.mouse.move(at.x, at.y); await untilSettled(page)
    if (!await page.$(surface)) return { error: '移到浮層旁邊時浮層關了' }
    const before = await top()
    const tracer = await startTrace(browser, { categories: ['input', 'cc', 'latencyInfo'] })
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: at.x, y: at.y, deltaX: 0, deltaY: 120 })
    const moved = await page.waitForFunction((prev) => document.querySelector('[data-s0g-box]').scrollTop !== prev, before, { timeout: 5000, polling: 'raf' }).then(() => true).catch(() => false)
    await untilSettled(page)
    const events = await tracer.stop(), begins = events.filter((e) => e.name === 'InputHandler::ScrollBegin').length
    return !moved || !begins ? { error: `滾了一格,${moved ? '有動' : '沒動'}、追蹤裡的捲動開始 ${begins} 次` } : { mainHitTests: events.filter((e) => e.name === 'PostingHitTestToMainThread').length }
  } finally { await cdp.detach().catch(() => {}) }
}

// ── S7 換列時骨架底不重畫(2026-12-23;data-table-scroll-performance.spec.md「做法」)──
// 快捲時畫面幾乎都是骨架底。每次換列都把它整片重畫的話,新畫面啟用那一刻最前緣那一排還沒畫好,使用者就看到一格白(CI 約每 5–20 趟 1 次,
// 快捲閘的截圖抓得到但要看運氣)。這裡量原因本身:把列藏起來讓骨架底露滿畫面,一列一列捲,數瀏覽器重畫了幾塊磚 —— 與機器快慢無關。
// 對照組:每捲一步順手把那一條的高度改一列(= 修前上帶 / 下帶每次換列的變動),必須超過預算。
const BED_STEPS = 24
const BED_TILE_BUDGET = 40
const BED_ONLY_CSS = '[data-datatable-rows] [role=presentation],[data-row-shell-cover]{visibility:hidden !important}'
const bedRasterProbe = async (page, browser, { wiggle = false } = {}) => {
  const style = await page.addStyleTag({ content: BED_ONLY_CSS })
  try {
    const step = (y, h) => page.evaluate(({ y, h }) => {
      document.querySelector('[data-datatable-hscroll]').scrollTop = y
      // 只改跟著內容捲的那幾帶;墊底的那一塊被撐高就黏不住,會讓下一項「前緣露底色」誤紅
      if (h != null) for (const b of document.querySelectorAll('[data-row-shell-band]:not([data-row-shell-band="under"])')) { b.dataset.probeHeight ??= b.style.height; b.style.height = `${b.parentElement.offsetHeight - h}px` }
    }, { y, h })
    const pitch = await page.evaluate(() => document.querySelector('[data-datatable-panel="center"] [data-row-index]').getBoundingClientRect().height)
    await step(100 * pitch, null); await untilSettled(page)
    const start = await page.evaluate(() => document.querySelector('[data-datatable-hscroll]').scrollTop)
    const tracer = await startTrace(browser, { categories: ['cc', 'devtools.timeline', 'disabled-by-default-devtools.timeline'] })
    for (let i = 1; i <= BED_STEPS; i++) { await step((100 + i) * pitch, wiggle ? (i % 2) * pitch : null); await untilSettled(page) }
    const events = await tracer.stop()
    const moved = (await page.evaluate(() => document.querySelector('[data-datatable-hscroll]').scrollTop)) - start
    return { tiles: events.filter((e) => e.name === 'RasterTask').length, moved, want: BED_STEPS * pitch }
  } finally {
    await style.evaluate((n) => { n.remove(); for (const b of document.querySelectorAll('[data-probe-height]')) { b.style.height = b.dataset.probeHeight; delete b.dataset.probeHeight } }).catch(() => {})
  }
}
// 滾整數列時骨架看得出在動(2026-12-24;data-table-scroll-performance.spec.md「捲動時的骨架,色條長短每 7 列一輪」)。
// 關掉平滑捲動的電腦,一格滾輪剛好跳整數列;骨架每一列一樣長的話,前後兩張完全相同,看起來像停住。
// 把列藏起來只看骨架,從同一個位置各跳 1–12 列(7 列一輪,跳 7 本來就一樣,不判),截圖不得跟跳之前那一張相同。
// 對照組:把每一列改回一樣長,跳 3 列必須量得到「相同」。
const STEP_ROWS = [1, 2, 3, 4, 5, 6, 8, 9, 10, 11, 12]
const evenBarsCss = (pitch) => `[data-skeleton-group^="short-"]{display:none !important}[data-skeleton-group^="data-"] line{stroke-dasharray:12px ${pitch - 12}px !important;stroke-dashoffset:-${(pitch - 12) / 2}px !important}`
const wholeRowStepProbe = async (page, { even = false, steps = STEP_ROWS } = {}) => {
  const pitch = await page.evaluate(() => document.querySelector('[data-datatable-panel="center"] [data-row-index]').getBoundingClientRect().height)
  const style = await page.addStyleTag({ content: BED_ONLY_CSS + (even ? evenBarsCss(pitch) : '') })
  try {
    const band = await page.evaluate(dtVisibleBand, 0)
    const clip = { x: Math.ceil(band.left) + 4, y: Math.ceil(band.top), width: Math.floor(band.centerRight - band.left) - 8, height: Math.floor(band.bottom - band.top) }
    const at = async (row) => {
      const got = await page.evaluate((y) => { const box = document.querySelector('[data-datatable-hscroll]'); box.scrollTop = y; return box.scrollTop }, row * pitch)
      await untilSettled(page)
      return { ok: Math.abs(got - row * pitch) <= 1, shot: (await page.screenshot({ clip })).toString('base64') }
    }
    const from = await at(100), same = []; let moved = from.ok ? 1 : 0
    for (const n of steps) { const to = await at(100 + n); if (to.ok) moved++; if (to.shot === from.shot) same.push(n) }
    return { moved, want: steps.length + 1, same }
  } finally { await style.evaluate((n) => n.remove()).catch(() => {}) }
}
// 前緣那一排磚還沒畫好的那一張,要看得到墊底的骨架(2026-12-24)。一次滾很遠(遠超過瀏覽器預先畫的範圍),合成器先捲過去、整條骨架還沒畫好:
// 每一張截圖的表身(釘選欄與中央)切成 40px 一帶(= 一列高,骨架底每一帶至少有一條列底線或色條),整帶一個墨跡點都沒有 = 露出底色。
// 對照組兩個,都必須看得到露底色:藏掉墊底的那一塊;上面那幾帶的底左右不讓 1px(整層都不透明時,瀏覽器把沒畫好的磚直接填成底色,墊底的看不到)。
const EDGE_JUMPS = 6
const EDGE_JUMP_PX = 6000
const EDGE_CONTROLS = { '藏掉墊底的骨架': '[data-row-shell-band="under"]{visibility:hidden !important}', '上面那幾帶的底蓋到邊': '[data-row-shell-band] > .dtMountedGround{left:0 !important;right:0 !important}' }
const leadingEdgeProbe = async (page, css = '') => {
  const style = css ? await page.addStyleTag({ content: css }) : null
  const cdp = await page.context().newCDPSession(page), shots = []
  cdp.on('Page.screencastFrame', ({ data, sessionId }) => { shots.push(data); cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {}) })
  try {
    const top = () => page.evaluate(() => document.querySelector('[data-datatable-hscroll]').scrollTop)
    await page.evaluate(() => { document.querySelector('[data-datatable-hscroll]').scrollTop = 0 }); await untilSettled(page)
    const band = await page.evaluate(dtVisibleBand, 0)
    const at = { x: (band.centerLeft + band.centerRight) / 2, y: (band.top + band.bottom) / 2 }
    await page.mouse.move(at.x, at.y); await untilSettled(page)
    await cdp.send('Page.startScreencast', { format: 'png', everyNthFrame: 1 })
    let moved = 0
    for (let i = 0; i < EDGE_JUMPS; i++) {
      const from = await top()
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', ...at, deltaX: 0, deltaY: i % 2 ? -EDGE_JUMP_PX : EDGE_JUMP_PX })
      if (await page.waitForFunction((prev) => Math.abs(document.querySelector('[data-datatable-hscroll]').scrollTop - prev) > 3000, from, { timeout: 5000, polling: 'raf' }).then(() => true).catch(() => false)) moved++
      await untilSettled(page)
    }
    await cdp.send('Page.stopScreencast')
    const bare = await page.evaluate(async ({ shots, band }) => {
      const lanes = [[band.left, band.centerLeft], [band.centerLeft, band.centerRight], [band.centerRight, band.right]].filter(([a, b]) => b - a >= 16)
      const out = []
      for (const data of shots) {
        const img = new Image(); img.src = `data:image/png;base64,${data}`; await img.decode()
        const c = document.createElement('canvas'); c.width = img.width; c.height = img.height
        const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0)
        const k = img.width / innerWidth; let bare = 0
        for (const [a, b] of lanes) for (let y = band.top; y + 40 <= band.bottom; y += 40) {
          // 左右各讓 4px:欄間線與凍結邊界線由別的層畫,沒畫好時照樣在
          const w = Math.round((b - a - 8) * k), h = Math.round(40 * k), d = g.getImageData(Math.round((a + 4) * k), Math.round(y * k), w, h).data
          let ink = 0
          for (let i = 0; i < d.length; i += 4) if (Math.min(d[i], d[i + 1], d[i + 2]) < 250) ink++
          if (!ink) bare++
        }
        out.push(bare)
      }
      return out
    }, { shots, band })
    return { moved, shots: shots.length, bare: bare.filter((n) => n > 0).length, worst: Math.max(0, ...bare) }
  } finally { await cdp.detach().catch(() => {}); if (style) await style.evaluate((n) => n.remove()).catch(() => {}) }
}
/** 已掛載的列底下那一塊不透明的底:每個面板各一塊,上下緣 = 掛著的第一列 / 最後一列,疊在骨架底上面、列下面 */
const FILL_MIN_WIDTH = 20000 // 40 欄 × 500px
const mountedGround = (page) => page.evaluate((FILL_MIN_WIDTH) => {
  const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
  return [...document.querySelectorAll('[data-datatable-rows] > [data-datatable-panel]')].map((lane) => {
    const side = lane.getAttribute('data-datatable-panel'), kids = [...lane.children]
    const cover = lane.querySelector(':scope > [data-row-shell-cover]'), rows = kids.filter((k) => k.getAttribute('role') === 'presentation')
    if (!cover || !rows.length) return { side, why: `蓋片 ${cover ? 1 : 0} 塊、掛著的列 ${rows.length}` }
    const box = cover.getBoundingClientRect(), edges = rows.map((k) => k.getBoundingClientRect())
    c.clearRect(0, 0, 1, 1); c.fillStyle = getComputedStyle(cover).backgroundColor; c.fillRect(0, 0, 1, 1)
    const off = Math.max(Math.abs(box.top - Math.min(...edges.map((e) => e.top))), Math.abs(box.bottom - Math.max(...edges.map((e) => e.bottom))), Math.abs(box.width - lane.clientWidth))
    const order = kids.findIndex((k) => k.hasAttribute('data-row-shell-band')) < kids.indexOf(cover) && kids.indexOf(cover) < kids.indexOf(rows[0])
    const alpha = c.getImageData(0, 0, 1, 1).data[3]
    // 底的上面兩層用內陰影從四邊往內填:填的厚度不能跟著視窗大小走,否則很寬的表橫捲到中間、整條骨架又很高時,中間只剩最底那層顏色(2026-12-24)
    const fill = Math.min(...[...lane.querySelectorAll('.dtMountedGround')].map((g) => Math.min(...[...getComputedStyle(g).boxShadow.matchAll(/ (\S+)px inset/gu)].map((m) => 2 * Number(m[1])))))
    return { side, why: !(fill >= FILL_MIN_WIDTH) ? `底只填得滿 ${fill}px 寬(要 ≥ ${FILL_MIN_WIDTH})` : off > 0.5 ? `上下緣或寬差 ${off.toFixed(1)}px` : !order ? '順序不是 骨架底 → 蓋片 → 列' : alpha !== 255 ? '底不是不透明' : '' }
  })
}, FILL_MIN_WIDTH)

// ── S1 鍵盤捲一列只動換進來的那一列(2026-12-17,BL-011;data-table-scroll-performance.spec.md 六之三「鍵盤捲一列只動換進來的那一列」)──
// 試算表模式按方向鍵把格游標移出可視範圍,每按一下 = 一次「開始捲 + 停下」。量兩件事,都是那個性質本身:
//   (1) 按下之前就掛著的列裡有沒有節點被增刪(MutationObserver;修前整張表的頭像 / 人員格在開始捲時卸載重掛、停下再換回來,每按一下 114 筆);
//   (2) 單次樣式重算涵蓋幾個元素(追蹤事件 UpdateLayoutTree 的 elementCount;修前格游標框的收起規則用 :has() 掛在表格根節點,
//       每插 / 拔一個節點整張表重算,每按一下兩次、各 1532 個以上)。
//   (3) 新換進來的那一列掛上之後,它裡面有沒有節點再被增刪(2026-12-19;同一段規格「慢速捲動時新列直接畫完整版」):
//       一次只換進一兩列時新列直接畫完整版,掛上之後到停捲判定之後都不該再動;先畫輕量版的話,停下那一次會把頭像 / 人員格整棵換掉。
//       新列是整棵做好才插進來的,插入那一筆的目標是列的容器(不在任何列裡面);之後目標落在「這一下才出現的列」裡面的增刪才算。
// 每一下等的是捲動盒真的動了;沒動、沒看到任何新節點、追蹤裡沒有樣式重算 = 儀器沒看到,不判產品。
const KEY_SCROLL_STORY = 'design-system-components-datatable-展示--spreadsheet-cursor-contract'
const KEY_SCROLL_PRESSES = 4
// 對照組一:把修掉的那一種規則加回去(掛在表格根節點的 :has();宣告只設一個沒人讀的自訂屬性,畫面不變)→ 樣式重算必須超過預算
const ROOT_HAS_CSS = "[data-data-table-outer]:has([role='gridcell'] :focus-visible) [data-selected-cell-id]{--dt-s1-control:1}"
// 對照組三(liteOnSlow):用元件的閘用開關(data-table.tsx `__dtRowRenderStats.liteOnSlowScroll`)把「慢速捲動新列直接畫完整版」關掉 → (3) 必須數得到
const keyScrollProbe = async (page, browser, { css = null, churn = false, liteOnSlow = false } = {}) => {
  const style = css ? await page.addStyleTag({ content: css }) : null
  if (liteOnSlow) await page.evaluate(() => { window.__dtRowRenderStats = { fresh: 0, missIdx: {}, ...(window.__dtRowRenderStats ?? {}), liteOnSlowScroll: true } })
  let tracer = null; let events = []; const presses = []
  try {
    await untilSettled(page)
    tracer = await startTrace(browser, { categories: ['devtools.timeline', 'blink.user_timing'] })
    for (let i = 0; i < KEY_SCROLL_PRESSES; i++) {
      await page.evaluate((withChurn) => {
        const box = document.querySelector('[data-datatable-hscroll]')
        const kept = new Set(box.querySelectorAll('[data-index]'))
        window.__s1 = { kept: 0, fresh: 0, again: 0, top: box.scrollTop }
        window.__s1obs = new MutationObserver((records) => {
          for (const rec of records) {
            const row = rec.target instanceof Element ? rec.target.closest('[data-index]') : null
            if (row && kept.has(row)) window.__s1.kept += rec.addedNodes.length + rec.removedNodes.length
            else {
              window.__s1.fresh += rec.addedNodes.length
              // 目標在「這一下才出現的列」裡面 = 那一列掛上之後又被動了
              if (row) window.__s1.again += rec.addedNodes.length + rec.removedNodes.length
            }
          }
        })
        window.__s1obs.observe(box, { childList: true, subtree: true })
        // 對照組二:捲動那一刻在一個原本就掛著的列裡加一個節點再拿掉(不動 React 管的節點)→ (1) 必須數得到
        if (withChurn) box.addEventListener('scroll', () => { [...kept][0]?.appendChild(document.createElement('i')).remove() }, { once: true })
        performance.mark('s1-press')
      }, churn)
      await page.keyboard.press('ArrowDown')
      const moved = await page.waitForFunction(() => document.querySelector('[data-datatable-hscroll]').scrollTop !== window.__s1.top, null, { timeout: 5000, polling: 'raf' }).then(() => true).catch(() => false)
      // 停捲判定(虛擬化器 150ms)之後才補完整版:計時器跑完、畫面停下再收
      await untilSettled(page)
      presses.push({ moved, ...(await page.evaluate(() => { window.__s1obs.takeRecords(); window.__s1obs.disconnect(); return { kept: window.__s1.kept, fresh: window.__s1.fresh, again: window.__s1.again } })) })
    }
  } finally {
    if (tracer) events = await tracer.stop()
    if (style) await style.evaluate((n) => n.remove()).catch(() => {})
    if (liteOnSlow) await page.evaluate(() => { if (window.__dtRowRenderStats) window.__dtRowRenderStats.liteOnSlowScroll = false }).catch(() => {})
  }
  const marks = events.filter((e) => e.name === 's1-press').map((e) => e.ts)
  const t0 = marks.length ? Math.min(...marks) : Infinity
  const recalcs = events.filter((e) => e.name === 'UpdateLayoutTree' && e.ph === 'X' && e.ts >= t0 && Number.isFinite(e.args?.elementCount)).map((e) => e.args.elementCount)
  return { moved: presses.filter((x) => x.moved).length, kept: presses.reduce((a, x) => a + x.kept, 0), fresh: presses.reduce((a, x) => a + x.fresh, 0), again: presses.reduce((a, x) => a + x.again, 0), recalcs: recalcs.length, maxStyle: recalcs.length ? Math.max(...recalcs) : 0 }
}

// ── S2 名片開著時開始捲動只換那一列(2026-12-17,BL-011;data-table-scroll-performance.spec.md 六之三「鍵盤捲一列只動換進來的那一列」的例外)──
// 畫過完整版的列開始捲動時不降回輕量版(S1),只有名片開著的那一列照舊換(名片外層跟著卸載、名片立刻收起)。
// 不換的話名片留在原地:表格捲動後名片跟著頭像移到指標底下,之後的滾輪都被名片接走、表格捲不動(S1 那一版量到:滾輪三格只捲了一格)。
// 量的是使用者看得到的三件事:(1) 名片收起,而且是因為那一列換了(那一列做了記號的頭像節點不在了);(2) 收起後滾輪照常捲動表格;
// (3) 別列做了記號的頭像節點還在(整張表跟著換 = 回到 S1 修掉的問題)。(1) 的記號會消失、(3) 的記號留著,同一趟互為對照。
// 每一步等的是那件事本身(名片出現 / 捲動盒動了 / 名片不見),不是固定睡眠;名片沒打開、捲動盒沒動、找不到兩列有名片的頭像 = 儀器沒看到。
const OPEN_CARD_STORY = 'design-system-components-datatable-展示--roadmap-all-in-one'
const OPEN_CARD_CLOSE_MS = 1000
const NAME_CARD = '[data-radix-popper-content-wrapper]'
const openCardScrollProbe = async (page) => {
  const scrollTop = () => page.evaluate(() => document.querySelector('[data-datatable-hscroll]').scrollTop)
  const moved = (prev, timeout) => page.waitForFunction((p) => document.querySelector('[data-datatable-hscroll]').scrollTop !== p, prev, { timeout, polling: 'raf' }).then(() => true).catch(() => false)
  // 表身中段找兩列有名片的頭像(上一層有 `data-state` = 名片外層掛著):上面那個拿來開名片,最下面那個當「別列」(往下捲兩格後還在掛載範圍內)
  const target = await page.evaluate(() => {
    const box = document.querySelector('[data-datatable-hscroll]').getBoundingClientRect()
    const rowOf = (e) => e.closest('[data-datatable-rows] > [data-datatable-panel] > [role="presentation"]')
    const els = [...document.querySelectorAll('[data-datatable-rows] [data-cell-id] [data-state] > [data-avatar-size]')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.top > box.top + 120 && r.bottom < box.bottom - 40 })
    const hover = els[0]
    const other = hover ? els.filter((e) => rowOf(e) !== rowOf(hover)).pop() : null
    if (!hover || !other) return null
    hover.setAttribute('data-s2-hover', ''); other.setAttribute('data-s2-other', '')
    const r = hover.getBoundingClientRect()
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
  })
  if (!target) return { found: false }
  await page.mouse.move(target.x - 40, target.y - 40); await page.mouse.move(target.x, target.y, { steps: 6 })
  const cardOpened = await page.waitForSelector(NAME_CARD, { timeout: 4000 }).then(() => true).catch(() => false)
  if (!cardOpened) return { found: true, cardOpened }
  await untilSettled(page) // 名片的開啟動畫做完(收不收起不看這段時間)
  const top0 = await scrollTop()
  const t0 = Date.now()
  await page.mouse.wheel(0, 100)
  const started = await moved(top0, 1000)
  const cardGone = await page.waitForFunction((sel) => !document.querySelector(sel), NAME_CARD, { timeout: OPEN_CARD_CLOSE_MS, polling: 'raf' }).then(() => true).catch(() => false)
  const goneMs = Date.now() - t0
  const top1 = await scrollTop()
  await page.mouse.wheel(0, 100)
  const scrolledAfter = await moved(top1, 600)
  const marks = await page.evaluate(() => ({ hover: !!document.querySelector('[data-s2-hover]'), other: !!document.querySelector('[data-s2-other]') }))
  await page.mouse.move(2, 2)
  return { found: true, cardOpened, started, cardGone, goneMs, scrolledAfter, hoverKept: marks.hover, otherKept: marks.other, top: [top0, top1, await scrollTop()] }
}

// ── S3 名片正要開時慢慢捲:捲動期間名片不打開(2026-12-17,BL-011)──
// S2 量「開始捲動那一刻名片已經開著」;S3 量另一條路:滑到頭像後,名片的開啟延遲(700ms)還沒到就開始慢慢捲。
// 留著完整版的列,名片外層與它的計時都還在 —— 延遲一到名片照樣打開,表格再捲,名片就移到指標底下把滾輪接走(S2 那一版量到:再滾兩格只捲了 0–1 格)。
// 量法:指標停在頭像上緣往下 4px,立刻開始慢捲 —— 每 CRAWL_STEP_MS 一小步、連續 CRAWL_MS(比名片的開啟延遲長一倍),步子照 CRAWL_DELTAS 來回(淨往下每 5 步 1px,
// 整段不到半個頭像高:表格一直在捲動中,指標一直留在同一個頭像上),緊接著再滾兩格 100px,等捲動位置比慢捲結束時多 CRAWL_AFTER_PX 以上
// (等的是「捲到了」本身,不是滾輪一動就讀:滾輪有平滑動畫的平台讀到的會是動畫中途的位置)。頁面裡每一幀看一次名片在不在、記每一次 scroll 事件的時間。
// 儀器(次數與間隔都只算慢捲那一段,之後兩格滾輪不算):名片打開的那一趟,打開之前相鄰兩次 scroll 事件隔了 ≥ CRAWL_MAX_GAP_MS(表格的停捲判定是 150ms)= 中途停過 —— 停下來之後名片打開是正常行為,這一趟不算、重開一次再量,
// 連續 CRAWL_ATTEMPTS 趟都這樣才報儀器失效(機器慢時不會把「停過」誤判成產品的錯);名片沒打開的那一趟不看間隔(間隔再長,名片沒打開就是沒打開 —— CPU 降速 4 / 6 / 10 倍的兩面對照在證據檔 3-8);滑到之後指標底下不是「有名片外層的頭像」、慢捲結束時指標已經不在頭像上
// (名片沒有機會開,綠燈不構成證據)、慢捲的捲動不到 10 次 = 儀器沒看到。受測一定會紅的對照:同一支腳本對沒有這個修正的建置(證據檔 3-8)。
const CRAWL_STEP_MS = 25
const CRAWL_MS = 1500
const CRAWL_MAX_GAP_MS = 140
const CRAWL_ATTEMPTS = 3
const CRAWL_AFTER_PX = 150
const CRAWL_DELTAS = [1, 1, -1, -1, 1]
const pendingCardCrawlProbe = async (page) => {
  const reach = (min, timeout) => page.waitForFunction((m) => document.querySelector('[data-datatable-hscroll]').scrollTop >= m, min, { timeout, polling: 'raf' }).then(() => true).catch(() => false)
  const target = await page.evaluate((cardSel) => {
    const box = document.querySelector('[data-datatable-hscroll]')
    const b = box.getBoundingClientRect()
    const el = [...document.querySelectorAll('[data-datatable-rows] [data-cell-id] [data-state] > [data-avatar-size]')].find((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.top > b.top + 120 && r.bottom < b.bottom - 40 })
    if (!el) return null
    const st = (window.__s3 = { scrolls: [], cardAt: null, stop: false })
    box.addEventListener('scroll', () => st.scrolls.push(performance.now()), { passive: true })
    const tick = () => { if (st.stop) return; if (st.cardAt == null && document.querySelector(cardSel)) st.cardAt = performance.now(); requestAnimationFrame(tick) }
    requestAnimationFrame(tick)
    const r = el.getBoundingClientRect()
    return { x: r.left + r.width / 2, y: r.top + 4 }
  }, NAME_CARD)
  if (!target) return { found: false }
  await page.mouse.move(target.x - 40, target.y - 40); await page.mouse.move(target.x, target.y, { steps: 6 })
  const at = () => page.evaluate(({ x, y }) => ({
    now: performance.now(),
    top: document.querySelector('[data-datatable-hscroll]').scrollTop,
    onTrigger: !!document.querySelector('[data-datatable-rows] [data-state]:hover > [data-avatar-size]'),
    onAvatar: document.elementsFromPoint(x, y).some((e) => e.closest('[data-avatar-size]')),
  }), target)
  const start = await at()
  if (!start.onTrigger) return { found: true, onTrigger: false }
  const tEnd = Date.now() + CRAWL_MS
  for (let k = 0; Date.now() < tEnd; k++) { await page.mouse.wheel(0, CRAWL_DELTAS[k % CRAWL_DELTAS.length]); await page.waitForTimeout(CRAWL_STEP_MS) } // 固定等待:滾輪的輸入節奏(慢速捲動)
  const end = await at()
  await page.mouse.wheel(0, 100); await reach(end.top + 90, 1000)
  await page.mouse.wheel(0, 100); const reached = await reach(end.top + CRAWL_AFTER_PX, 1500)
  const st = await page.evaluate(({ crawlEnd }) => {
    const s = window.__s3; s.stop = true
    // 次數與相鄰間隔只算慢捲那一段:之後兩格滾輪之間的等待(等捲到位、整窗重畫)不是「慢捲中途停過」,算進來會讓慢機器三趟都被判成停過。
    const crawl = s.scrolls.filter((t) => t <= crawlEnd)
    const first = crawl[0] ?? null, last = crawl[crawl.length - 1] ?? null
    // 名片在慢捲期間出現過:第一次看到的時間落在慢捲最後一次 scroll 事件後 100ms 以內(之後表格已停捲,名片打開是正常行為)
    const cardDuringScroll = s.cardAt != null && last != null && s.cardAt <= last + 100
    // 名片出現過:間隔只看到名片出現那一刻為止(含「出現前最後一次捲動 → 出現」那一段 —— 表格先停了名片才開,是正常行為,那一趟不算);
    // 出現之後的間隔是打開名片那一下的工作造成的,不是慢捲停過。
    const until = cardDuringScroll ? s.cardAt : crawlEnd
    let maxGap = 0, prev = null
    for (const t of crawl) { if (t > until) break; if (prev != null) maxGap = Math.max(maxGap, t - prev); prev = t }
    if (cardDuringScroll && prev != null) maxGap = Math.max(maxGap, s.cardAt - prev)
    return { n: crawl.length, maxGap: Math.round(maxGap), cardDuringScroll, cardMs: s.cardAt != null && first != null ? Math.round(s.cardAt - first) : null, topEnd: document.querySelector('[data-datatable-hscroll]').scrollTop }
  }, { crawlEnd: end.now })
  await page.mouse.move(2, 2)
  return { found: true, onTrigger: true, onAvatarEnd: end.onAvatar, crawled: end.top - start.top, reached, ...st, top: [start.top, end.top, st.topEnd] }
}

// 從本次獨佔的建置快照供檔(lib/a11y-static-server.mjs),不再讀活的 storybook-static —— 2026-09-24 別的 agent 同時 build-storybook 清空目錄,導致本機誤紅。
// ── S4 停住時只掛看得到的列與預設緩衝、拖欄寬不重畫別的列(2026-12-22;data-table-scroll-performance.spec.md「預掛緩衝」現況 / 六之三)──
// 首次渲染、排序、篩選、拖欄寬的時間大半是「畫幾列 × 重畫幾次」。這兩個數字和機器快慢無關,所以閘數它們、不量毫秒
// (0.1.0-beta.168 開發中緩衝由 5 改 10,首次渲染 / 排序 / 篩選慢了 16–32%,而當時的閘只數捲動時的成本,全綠)。
const REST_STORY = 'design-system-components-datatable-展示--roadmap-all-in-one'
const DRAG_STEPS = 12
// 掛著的列、其中看得到的(在黏頂表頭下緣與捲動盒下緣之間);表頭與兩側多掛的列分開回報
const mountedRows = (page) => page.evaluate(() => {
  const box = document.querySelector('[data-datatable-hscroll]'); const b = box.getBoundingClientRect()
  const top = Math.max(...[...box.querySelectorAll('[role="columnheader"]')].map((h) => h.getBoundingClientRect().bottom)); const bottom = b.top + box.clientHeight
  const seen = new Map()
  for (const r of box.querySelectorAll('[data-datatable-rows] [data-row-index]')) { const q = r.getBoundingClientRect(); seen.set(r.getAttribute('data-row-index'), q.bottom <= top + 1 ? 'above' : q.top >= bottom - 1 ? 'below' : 'visible') }
  const n = (k) => [...seen.values()].filter((v) => v === k).length
  return { mounted: seen.size, visible: n('visible'), above: n('above'), below: n('below') }
})
// 拖曳中每一步:被拖那一欄,掛著的每一格都要跟欄頭同寬(列沒有重畫,格寬是另外寫的 —— 沒寫到就是表頭與內容錯開)
const columnWidthGap = (page, colId) => page.evaluate((id) => {
  const box = document.querySelector('[data-datatable-hscroll]')
  const w = box.querySelector(`[role="columnheader"][data-column-id="${CSS.escape(id)}"]`)?.getBoundingClientRect().width
  const cells = [...box.querySelectorAll(`[data-row-index] > [data-column-id="${CSS.escape(id)}"]`)]
  return { head: w ?? -1, cells: cells.length, off: cells.filter((c) => Math.abs(c.getBoundingClientRect().width - w) > 0.5).length }
}, colId)

// ── S6 沒有人滑過的字不量截斷(2026-12-22;patterns/element-anatomy/truncated-text.spec.md「指標進到那段字才量」)──
// 篩選、排序、捲動一次掛上一整批文字格;每格若在掛上時就量截斷(各三次)、量到截斷再掛提示的觸發層,就多一輪重畫(篩選函式呼叫 152 萬對 124 萬次)。
// 數的是「讀了幾次文字格的 scrollWidth」,和機器快慢無關。同時數內建文字格有沒有包兩層截斷提示。
const FILTER_BOX = '搜尋 ID / 標題'
const textCellReads = (page) => page.evaluate(() => window.__truncReads)

// ── S5 同樣的捲動輸入要捲滿(2026-12-22;data-table.spec.md「三、三區域架構」代理捲軸)──
// 捲動盒與代理捲軸互相同步,而 scroll 事件晚一拍才到:到的時候另一邊已經又往前了,若拿兩邊「現在的值」比,就會把使用者剛捲的那一格寫回去
// (0.1.0-beta.168 開發中:6000px 的手勢只捲到 3223px)。兩面都量:真的手勢捲滿;再用固定順序造出「事件到之前另一邊又動了」,不靠機器快慢。
const GESTURE_PX = 6000
const GROW_STORY = 'design-system-components-datatable-展示--row-auto-height'
// 在 from 的 scroll 事件裡(元件自己的處理跑完之後)立刻再把它往前捲一步,停下後兩邊都要在最後那一步
const scrollRace = (page, { axis, from }) => page.evaluate(async ({ axis, from }) => {
  const box = document.querySelector('[data-datatable-hscroll]')
  const proxy = document.querySelector(axis === 'y' ? '[data-datatable-vscroll-proxy]' : '[data-datatable-hscroll-proxy]')
  if (!box || !proxy) return null
  const key = axis === 'y' ? 'scrollTop' : 'scrollLeft'
  const src = from === 'box' ? box : proxy
  const max = Math.min(box[axis === 'y' ? 'scrollHeight' : 'scrollWidth'] - box[axis === 'y' ? 'clientHeight' : 'clientWidth'], 800)
  const step = Math.floor(max / 8)
  if (step < 5) return null
  const wait = (n) => new Promise((done) => { const f = () => (n-- > 0 ? requestAnimationFrame(f) : done()); f() })
  box[key] = 0; await wait(20)
  let left = 5
  const go = () => { if (left-- > 0) src[key] += step }
  src.addEventListener('scroll', go)
  src[key] = step
  await wait(40)
  src.removeEventListener('scroll', go)
  return { want: step * 6, box: box[key], proxy: proxy[key] }
}, { axis, from })

const server = await startA11yStaticServer({ rootDirectory: STATIC, defaultFile: 'iframe.html' })
const BASE = server.origin
const probeDir = mkdtempSync(join(tmpdir(), 'gbcr-probe-'))
writeFileSync(join(probeDir, '__gbcr-probe.html'), PROBE_HTML)
const probeServer = await startA11yStaticServer({ rootDirectory: probeDir, defaultFile: 'iframe.html' })
const printNotFound = () => { const nf = [...server.notFound, ...probeServer.notFound]; if (nf.length) console.error('同源 404:', [...new Set(nf)].join(', ')) }
let browser
let failed = 0
let controlBad = 0, controlSeen = 0
// 儀器失效(沒量到):與 failed(預算判定)分開計 —— selftest 的「預算 0 必紅」不得吸收它
const instrumentFailures = []
const instrument = (id, why) => { instrumentFailures.push(id); console.log(`✗ INSTRUMENT-FAIL story「${id}」${why} —— 這是儀器失效(沒量到),不是產品裁決`) }
try {
  browser = await launchBrowser()
  const page = await browser.newPage({ viewport: { width: 1400, height: 800 } })
  await installPendingTimerLedger(page, { currentDocument: true })
  await page.addInitScript((traceOn) => {
    window.__gbcrTraceOn = traceOn
    window.__gbcr = 0
    const orig = Element.prototype.getBoundingClientRect
    window.__gbcrBy = {}
    Element.prototype.getBoundingClientRect = function () { window.__gbcr++; if (window.__gbcrTrace) { const l = (new Error().stack || '').split('\n').slice(2, 4).map((x) => x.trim().replace(/\(.*\//, '(')).join(' < '); window.__gbcrBy[l] = (window.__gbcrBy[l] || 0) + 1 }; return orig.call(this) }
    // S6:讀文字格寬度的次數(只數表格格子裡會截斷的字;DS 量截斷就是讀它)
    window.__truncReads = 0
    const sw = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollWidth')
    Object.defineProperty(Element.prototype, 'scrollWidth', { ...sw, get() { if (this.tagName === 'SPAN' && this.classList.contains('truncate') && this.closest('[data-cell-id]')) window.__truncReads++; return sw.get.call(this) } })
    // React DevTools hook 的最小樁:production build 也會在每次 commit 呼叫 onCommitFiberRoot
    window.__commits = 0
    window.__rendered = {}
    window.__touched = {}
    window.__dndRuns = 0
    window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
      isDisabled: false, supportsFiber: true, renderers: new Map(),
      inject(r) { const id = this.renderers.size + 1; this.renderers.set(id, r); return id },
      // 每次 commit 走一遍 fiber 樹(React DevTools 同法):沒被碰到的子樹沿用同一個 fiber 物件;被碰到且 flags&1
      // (PerformedWork)的元件 = 真的執行了 render。依最近的列 host(data-row-index;alternate 為 null = 本次掛載)
      // 或表頭(role=columnheader)歸類,得到「舊列裡重繪的元件數」與「表頭重繪的元件數」。
      onCommitFiberRoot(_id, root) {
        window.__commits++
        try {
          const prev = window.__prevFibers; const cur = new Set(); const st = [root.current]
          while (st.length) {
            const f = st.pop(); if (!f) continue
            cur.add(f)
            // 兩個計數(Codex R7 Q6):flags&1(PerformedWork)會漏掉「函式執行了但 props 同、無更新而 bailout」的情況,
            // 所以另計 touched = 這次 commit 被 clone 的元件 fiber(含 bailout);舊列裡 touched 也該是 0。
            if ((!prev || !prev.has(f)) && (f.tag === 0 || f.tag === 1 || f.tag === 11 || f.tag === 14 || f.tag === 15)) {
              let where = 'other'
              for (let p = f.return; p; p = p.return) { const mp = p.tag === 5 ? p.memoizedProps : null; if (mp && mp['data-row-index'] != null) { where = window.__rowsBefore && window.__rowsBefore.has(String(mp['data-row-index'])) ? 'rowOld' : 'rowNew'; break } if (mp && mp.role === 'columnheader') { where = 'header'; break } }
              window.__touched[where] = (window.__touched[where] || 0) + 1
              // R7:拖曳容器(dnd-kit DndContext)真的重跑。只算 PerformedWork:底下的列一更新,它的 fiber 就會被 clone(touched),那不是重跑。
              // 正式建置的元件名被縮短,用它的 props 認:同時有 sensors 與 collisionDetection
              if ((f.flags & 1) && f.memoizedProps?.sensors && f.memoizedProps?.collisionDetection) window.__dndRuns++
              if (f.flags & 1) window.__rendered[where] = (window.__rendered[where] || 0) + 1
            }
            if (f.child) st.push(f.child); if (f.sibling) st.push(f.sibling)
          }
          window.__prevFibers = cur
        } catch (e) { window.__renderedErr = String(e) }
      }, onCommitFiberUnmount() {}, onPostCommitFiberRoot() {},
      checkDCE() {}, on() {}, off() {}, emit() {}, sub() { return () => {} },
    }
  }, process.argv.includes('--gbcr-trace'))
  const cdp = await page.context().newCDPSession(page)
  // 2026-09-09:`--cpu-throttle=<rate>` 模擬 CI 慢機器(CDP Emulation.setCPUThrottlingRate);`--gbcr-trace` 把 getBoundingClientRect 的呼叫者取樣印出(診斷用,不影響判定)
  const CPU_THROTTLE = Number((process.argv.find((a) => a.startsWith('--cpu-throttle=')) || '').split('=')[1] || 1)
  if (CPU_THROTTLE > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU_THROTTLE })
  const GBCR_TRACE = process.argv.includes('--gbcr-trace')
  if (GBCR_TRACE) page.on('console', (m) => { if (m.text().startsWith('GBCR-CALLERS')) console.log(m.text().slice(0, 1200)) })
  await cdp.send('Performance.enable')
  const metrics = async () => { const { metrics } = await cdp.send('Performance.getMetrics'); const m = Object.fromEntries(metrics.map((x) => [x.name, x.value])); return { script: m.ScriptDuration, layout: m.LayoutCount, style: m.RecalcStyleCount } }

  const rowOps = []
  let dndMeasured = 0
  if (runs('cost')) for (const id of STORIES) {
    try {
      await openStory(page, `${BASE}/iframe.html?id=${encodeURIComponent(id)}&viewMode=story`, {
        waitFor: '[data-datatable-hscroll]', settleFrames: SETTLE_FRAMES, notFound: server.notFound,
      })
    } catch (error) {
      if (!(error instanceof StoryRenderInstrumentError)) throw error
      instrumentFailures.push(id); console.log(`✗ ${error.message}`); continue
    }
    const hasHook = await page.evaluate(() => window.__REACT_DEVTOOLS_GLOBAL_HOOK__.renderers.size > 0)
    if (!hasHook) { instrument(id, ':React 沒接上 DevTools hook 樁,commit 計數器無效'); continue }
    const m0 = await metrics()
    const r = await page.evaluate(async (FINE_BUDGET) => {
      const el = document.querySelector('[data-datatable-hscroll]')
      if (!el) return { crashed: true }
      if (el.scrollHeight <= el.clientHeight + 1) return null
      const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
      const rowsNow = () => new Set([...document.querySelectorAll('[data-datatable-panel] [data-row-index], [data-datatable-hscroll] [data-row-index]')].map((e) => e.closest('[data-datatable-panel],[data-datatable-hscroll]')?.getAttribute('data-datatable-panel') + ':' + e.getAttribute('data-row-index')))
      const visibleRows = () => document.querySelectorAll('[data-datatable-hscroll] [data-row-index]').length
      let attrs = 0, nodes = 0; const attrNames = {}
      const mo = new MutationObserver((list) => { for (const m of list) { if (m.type === 'attributes') { attrs++; attrNames[m.attributeName] = (attrNames[m.attributeName] || 0) + 1 } else nodes += m.addedNodes.length + m.removedNodes.length } })
      window.__dtRowRenderStats = { fresh: 0, missIdx: {} }
      const root = el.closest('[data-data-table-outer]') || el
      mo.observe(root, { subtree: true, childList: true, attributes: true })
      // 暖機到中段
      el.scrollTop = Math.floor((el.scrollHeight - el.clientHeight) / 3)
      // **等到掛載副作用鏈的暫態結束,再用「捲動引發的額外呼叫」判定**
      //(2026-09-21,M37 同族:「過了 2 個 rAF」被當成「已達穩態」、「窗口總數」被當成「捲動成本」)。
      //
      // 暖機那一跳會掛載整個視窗的新列,新列的副作用鏈(Radix ref-state → 格內量測 → 雙 rAF 標籤摺疊 →
      // 圖片載入後的 state 更新)會跨好幾幀。這些 getBoundingClientRect 是**新列掛載**的成本,
      // 不是「1px 步進」的成本。原本固定等 2 個 rAF:本機夠、慢的機器不夠,於是那些呼叫全被算進來。
      // 實證:同一份程式碼(相對 main **零個產品可見檔改動**)本機 0.1、CI 154.1;而 2026-09-18
      // 出現過**同一個 154.1**、前一跑 0.1 —— 它從來不是產品回歸,是儀器沒等穩。
      // 60px 段早就有對應的防線(__recentNewRows 排除最近 2 步掛載的列),1px 段沒有。
      //
      // 兩層都改成直接量那個性質:
      //  (1) 暫態結束 = 每幀增量**連續 3 幀相同**(不是「等到 0」—— 若頁面有與捲動無關的固定背景
      //      速率,等 0 會永遠等不到,於是真回歸被錯誤歸類成「儀器失效」)。
      //  (2) 這條閘要保證的是「捲動 1px 引發的 render 有沒有在強制版面讀取」,所以判定值 =
      //      **捲動窗口的每幀平均 − 同長度不捲動窗口的每幀平均**。與捲動無關的背景噪音兩邊等量、
      //      相減歸零(它本來就不是捲動成本);捲動引發的讀取只出現在前者,差值原樣留下。
      const perFrameRate = async () => { const m = window.__gbcr; await frame(); return window.__gbcr - m }
      let settleFrames = 0
      let last = -1, same = 0
      for (; settleFrames < 120; settleFrames++) {
        const rate = await perFrameRate()
        if (rate === last) { if (++same >= 3) break } else { same = 1; last = rate }
      }
      const settled = settleFrames < 120
      // 基線:不捲動的同長度窗口(背景速率)。追蹤此時就開著,呼叫點兩邊都收得到。
      window.__gbcr = 0; window.__gbcrBy = {}; window.__gbcrTrace = true
      for (let i = 0; i < 30; i++) await frame()
      const idlePerStep = window.__gbcr / 30
      // 量測:同樣 30 幀,但每幀捲 1px。
      // **追蹤在量的那一次就開著**(2026-09-21):原本是「超標之後再跑一次、那次才開追蹤」——
      // 但這條超標的成因是**暫態**,等到再跑一次時它早就過去了,於是 __gbcrBy 是空的、報表印不出
      // 任何呼叫點。9/18 加的那個診斷從加進來到今天一次都沒產出過線索,因為「重跑一次開追蹤」
      // 不等於「追蹤到出事那一次」。成本是每次呼叫抓一次 stack,健康時整段只有幾次呼叫,可忽略。
      window.__gbcr = 0; window.__gbcrBy = {}
      for (let i = 0; i < 30; i++) { el.scrollTop += 1; await frame() }
      window.__gbcrTrace = false
      const scrollPerStep = window.__gbcr / 30
      const gbcrFine = Math.max(0, scrollPerStep - idlePerStep)
      const gbcrCallers = Object.entries(window.__gbcrBy).sort((a, b) => b[1] - a[1]).slice(0, 6)
      if (window.__gbcrTraceOn) console.log('GBCR-CALLERS ' + JSON.stringify(gbcrCallers))
      // 換列步進
      await frame(); attrs = 0; nodes = 0; window.__commits = 0; window.__rendered = {}; window.__touched = {}; window.__dndRuns = 0; window.__dtRowRenderStats.fresh = 0;
      window.__dtRowRenderStats.missIdx = {};
      const perStep = { renderedOld: [], touchedOld: [], header: [] }; for (const k of Object.keys(attrNames)) delete attrNames[k]
      let changed = 0
      const steps = 20
      for (let i = 0; i < steps; i++) {
        const before = rowsNow()
        // 「舊列」= 步前就存在、而且不是最近 2 步內才掛載的列:新列的掛載副作用鏈(Radix ref-state → 量測 → 雙 rAF 標籤摺疊 →
        // 圖片載入結果)會跨到下一步的量測窗,那是新列自己的成本,不是舊列被碰到。
        const nowRows = new Set([...document.querySelectorAll('[data-row-index]')].map((e) => e.getAttribute('data-row-index')))
        const recent = window.__recentNewRows || []
        const added = [...nowRows].filter((k) => !(window.__prevStepRows || nowRows).has(k))
        window.__recentNewRows = [added, ...recent].slice(0, 2)
        window.__prevStepRows = nowRows
        const recentSet = new Set(window.__recentNewRows.flat())
        window.__rowsBefore = new Set([...nowRows].filter((k) => !recentSet.has(k)))
        const snap = () => ({ ro: window.__rendered.rowOld || 0, to: window.__touched.rowOld || 0, h: (window.__rendered.header || 0) + (window.__touched.header || 0) })
        const s0 = snap()
        el.scrollTop += 60; await frame()
        const s1 = snap(); perStep.renderedOld.push(s1.ro - s0.ro); perStep.touchedOld.push(s1.to - s0.to); perStep.header.push(s1.h - s0.h)
        const after = rowsNow()
        let diff = 0; for (const k of after) if (!before.has(k)) diff++; for (const k of before) if (!after.has(k)) diff++
        changed += diff
      }
      await frame()
      mo.disconnect()
      return { dndRuns: window.__dndRuns, dndRunsPerStep: window.__dndRuns / steps, gbcrFine, gbcrCallers, settled, settleFrames, idlePerStep, scrollPerStep, attrsPerStep: attrs / steps, nodesPerStep: nodes / steps, changedPerStep: changed / steps, commitsPerStep: window.__commits / steps, renderedOldPerStep: (window.__rendered.rowOld || 0) / steps, renderedHeaderPerStep: (window.__rendered.header || 0) / steps, touchedOldPerStep: (window.__touched.rowOld || 0) / steps, renderedOldMax: Math.max(0, ...perStep.renderedOld), touchedOldMax: Math.max(0, ...perStep.touchedOld), headerMax: Math.max(0, ...perStep.header), renderedNewPerStep: (window.__rendered.rowNew || 0) / steps, renderedOtherPerStep: (window.__rendered.other || 0) / steps, renderedErr: window.__renderedErr || null, visible: visibleRows(), freshPerStep: window.__dtRowRenderStats.fresh / steps, missIdx: window.__dtRowRenderStats.missIdx, epochIdx: window.__dtRowRenderStats.epochIdx ?? {}, attrNames }
    }, BUDGET.gbcrFine)
    // R6 單列操作只重畫那一列(2026-12-17,BL-011;效能規格六之三「單列操作只重畫那一列」):在可視範圍中段真的用滑鼠勾一列、點一格進編輯,
    // 各數「列元素快取沒命中、真的重算」的次數(data-table.tsx `__dtRowRenderStats.fresh`,每一段算一次)。先量這個再跑下面的全選對照組(那個會改選取)。
    // 那一則沒有逐列選取框 / 沒有標題可編輯格 = 那一則略過(印出來),兩則都沒有 = 儀器失效(迴圈後面的下限);按下去卻 0 = 沒按到(儀器失效,不當成通過)。
    let rowOp = null
    if (r && !r.crashed) {
      const point = (sel, nth) => page.evaluate(([q, n]) => {
        const el = [...document.querySelectorAll(q)].filter((e) => { const b = e.getBoundingClientRect(); return b.height > 0 && b.top > 200 && b.bottom < innerHeight - 140 })[n]
        if (!el) return null
        const b = el.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }
      }, [sel, nth])
      const freshAfter = async (act) => { await untilSettled(page); await page.evaluate(() => { window.__dtRowRenderStats.fresh = 0 }); await act(); await untilSettled(page); return page.evaluate(() => window.__dtRowRenderStats.fresh) }
      rowOp = { toggle: null, edit: null, commit: null }
      const box = await point('[data-datatable-hscroll] [data-row-index] [role="checkbox"]', 1)
      if (box) { rowOp.toggle = await freshAfter(() => page.mouse.click(box.x, box.y)); await page.mouse.click(box.x, box.y); await untilSettled(page) }
      const cell = await point('[data-datatable-hscroll] [data-cell-id$=":title"]', 2)
      if (cell) { rowOp.edit = await freshAfter(() => page.mouse.click(cell.x, cell.y)); rowOp.editing = await page.evaluate(() => !!document.activeElement?.closest('input, textarea, [contenteditable="true"]')); await page.keyboard.press('Escape'); await untilSettled(page) }
      // 送出一格編輯只重算那一列(2026-12-18,BL-677):點標題格進編輯 → 打一個字 → Enter,數真的重算的列元素。
      // 挑最上層、沒有子列的一列:子列送出時,它每一層上層列的資料也跟著換(產品給新物件),那幾列照規則也要重畫,預算就不是「一列」了。
      const flat = await page.evaluate(() => {
        const cells = [...document.querySelectorAll('[data-datatable-hscroll] [data-cell-id$=":title"]')].filter((e) => { const b = e.getBoundingClientRect(); return b.height > 0 && b.top > 200 && b.bottom < innerHeight - 140 })
        for (const el of cells) {
          const idx = el.closest('[data-row-index]')?.getAttribute('data-row-index')
          const segments = [...document.querySelectorAll(`[data-datatable-hscroll] [data-row-index="${idx}"]`)]
          // 可展開的列 = 列裡有展開鈕(data-dt-expander);子列 = 第一個內容格有樹狀縮排(行內樣式讀 --tree-indent-*)。兩種都不是才是「最上層、沒有子列」
          if (segments.some((r) => r.querySelector('[data-dt-expander]') || r.querySelector('[style*="tree-indent"]'))) continue
          const b = el.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2, id: el.getAttribute('data-cell-id'), text: el.textContent }
        }
        return null
      })
      if (flat) {
        // 不按 End:macOS 的 Chromium 在文字欄位按 End 是把最近的捲動盒捲到底(編輯中的列被卸載),Linux 才是游標到行尾 —— 字打在哪裡不影響判定(只看格裡的字有沒有變)
        await page.mouse.click(flat.x, flat.y); await untilSettled(page); await page.keyboard.type('x'); await untilSettled(page)
        // 同一次送出順便數表頭重畫了幾個元件(2026-12-22):資料陣列換了、可選列的內容沒換,表頭不該跟著重畫
        await page.evaluate(() => { window.__rendered = {} })
        rowOp.commit = await freshAfter(() => page.keyboard.press('Enter'))
        rowOp.commitHeader = await page.evaluate(() => ({ header: window.__rendered.header || 0, alive: Object.values(window.__rendered).some((n) => n > 0) }))
        rowOp.committed = await page.evaluate((c) => { const el = document.querySelector(`[data-cell-id="${CSS.escape(c.id)}"]`); return !!el && el.textContent !== c.text && !document.activeElement?.closest('input, textarea, [contenteditable="true"]') }, flat)
      }
      await page.mouse.move(2, 2)
    }
    if (SELFTEST && r && !r.crashed) {
      // 對照組(Codex R7 Q6):預算 0 對「本來就是 0」的 R5 永遠不會紅,所以另外證明計數器活著——點表頭全選
      //(selection 進 epoch → 全部列重算、headerCheckedState 進 headerEpoch → 表頭重算),表頭與步前既有列都必須量到 render。
      const ctrl = await page.evaluate(async () => {
        const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
        const cb = document.querySelector('[role="columnheader"] [role="checkbox"], [role="columnheader"] input[type="checkbox"]')
        if (!cb) return { none: true }
        window.__rowsBefore = new Set([...document.querySelectorAll('[data-row-index]')].map((e) => e.getAttribute('data-row-index')))
        window.__rendered = {}; window.__touched = {}
        cb.click(); await frame(); await frame()
        return { header: window.__rendered.header || 0, old: window.__rendered.rowOld || 0 }
      })
      if (ctrl.none) console.log(`⏭  ${id}:沒有全選框,對照組跳過`)
      else if (ctrl.header > 0 && ctrl.old > 0) { console.log(`✓ selftest 對照組:點全選後表頭 render ${ctrl.header}、舊列 render ${ctrl.old}(計數器活著)`); controlSeen++ }
      else { console.log(`✗ selftest 對照組:點全選後表頭 ${ctrl.header} / 舊列 ${ctrl.old} —— 計數器沒在數`); controlBad++ }
    }
    if (r && r.crashed) { instrument(id, ':story 沒有渲染出捲動區(story 崩潰或 build 壞了),閘不能當「不適用」放行'); continue }
    if (!r) { instrument(id, ':捲動區沒有垂直溢出(這兩則都是 500+ 列,沒溢出 = 版面沒排出來),量不到捲動路徑,不是「不適用」'); continue }
    const m1 = await metrics()
    const renderedInfo = `重繪元件/步:舊列 ${r.renderedOldPerStep.toFixed(1)} 表頭 ${r.renderedHeaderPerStep.toFixed(1)} 新列 ${r.renderedNewPerStep.toFixed(1)} 其他 ${r.renderedOtherPerStep.toFixed(1)}${r.renderedErr ? ' ERR ' + r.renderedErr : ''}`
    const info = `${renderedInfo};script ${((m1.script - m0.script) * 1000 / 50).toFixed(1)}ms/步 layout ${((m1.layout - m0.layout) / 50).toFixed(1)}/步 style ${((m1.style - m0.style) / 50).toFixed(1)}/步(含暖機與 1px 段,機器相關,只印)`
    const short = id.replace('design-system-components-datatable-展示--', '')
    const checks = [
      ['R0 既有列不重新執行:每步真的重算的列數 ≤ 換列數 + 2(結構斷言,Codex R6)', r.freshPerStep, r.changedPerStep + 2, `${r.freshPerStep.toFixed(1)} ≤ ${r.changedPerStep.toFixed(1)} + 2`],
      ['R1 舊列不重繪:屬性變動/步', r.attrsPerStep, BUDGET.attrPerRow * r.visible, `${r.attrsPerStep.toFixed(1)} ≤ ${BUDGET.attrPerRow}×${r.visible} 可見列`],
      ['R2 只建拆換進換出的列:節點增減/步', r.nodesPerStep, BUDGET.nodesPerRow * r.changedPerStep + BUDGET.nodesBase, `${r.nodesPerStep.toFixed(0)} ≤ ${BUDGET.nodesPerRow}×${r.changedPerStep.toFixed(1)} 換列 + ${BUDGET.nodesBase}`],
      ['R3 React commits/步', r.commitsPerStep, BUDGET.commits, `${r.commitsPerStep.toFixed(2)} ≤ ${BUDGET.commits}`],
      // R4/R5 結構斷言(2026-09-08 fiber 歸因):舊列(步前就存在的列)與表頭在捲動時不該有任何元件 render。
      // 修前 roadmap 每步舊列 2754 + 表頭 593 個元件重繪(dnd sensor options 每 render 換新 → 每列 listeners/ctxValue 換新
      // → render-prop 重產整列;表頭每 render 重呼叫 renderHeaderRow)。舊列容許值 10 = Avatar 圖片晚到的 state 更新。
      // 逐步最大值而不是平均(Codex R7:平均 10 可容許單一步 200);touched 含 bailout(PerformedWork 會漏算)。
      ['R4 舊列零重繪:單步內步前既有列裡被碰到的元件 fiber 數(最大值)', r.touchedOldMax, BUDGET.touchedOld, `max ${r.touchedOldMax} ≤ ${BUDGET.touchedOld}(render 最大 ${r.renderedOldMax},平均 render ${r.renderedOldPerStep.toFixed(1)} / touched ${r.touchedOldPerStep.toFixed(1)})`],
      ['R5 表頭零重繪:單步內表頭裡被碰到 + render 的元件數(最大值)', r.headerMax, BUDGET.renderedHeader, `max ${r.headerMax} ≤ ${BUDGET.renderedHeader}`],
      ['1px 步進 getBoundingClientRect/步', r.gbcrFine, BUDGET.gbcrFine, `${r.gbcrFine.toFixed(1)} ≤ ${BUDGET.gbcrFine}`
        + `(捲動 ${r.scrollPerStep.toFixed(1)} − 不捲動 ${r.idlePerStep.toFixed(1)};等穩態用了 ${r.settleFrames} 幀)`
        // 追蹤是全程開著的,所以超標時這裡一定有東西;空的代表計數器或 stack 抓取壞了,而不是「沒有呼叫點」。
        + (r.gbcrCallers?.length ? `;最兇呼叫點 ${JSON.stringify(r.gbcrCallers)}`
          : (r.gbcrFine > 0 ? ';⚠️ 有呼叫卻抓不到呼叫點 —— 追蹤本身壞了' : ''))],
    ]
    rowOps.push(rowOp)
    for (const [key, label] of ROW_OPS) {
      const v = rowOp?.[key], did = { toggle: true, edit: rowOp?.editing, commit: rowOp?.committed }[key]
      if (v == null) { console.log(`⏭  ${short} R6 ${label}:這一則沒有可操作的對象(兩則都沒有 = 儀器失效,見下)`); continue }
      if (v === 0 || !did) { console.log(`✗ ${short} R6 ${label}:按了卻沒有任何列重算${did ? '' : '(畫面也沒有到預期的狀態:沒進編輯器 / 格裡的字沒變)'}—— ${INSTRUMENT_FAIL_MARKER} 沒按到(儀器失效),不當成通過`); failed++; continue }
      checks.push([`R6 單列操作只重畫那一列:${label},真的重算的列元素`, v, BUDGET.rowOpFresh, `${v} ≤ ${BUDGET.rowOpFresh}(一列的左 / 中 / 右三段)`])
    }
    if (rowOp?.commitHeader && rowOp.committed) {
      if (!rowOp.commitHeader.alive) { console.log(`✗ ${short} R6 送出一格編輯:重畫計數器一個元件都沒數到 —— ${INSTRUMENT_FAIL_MARKER} 儀器失效`); failed++ }
      else checks.push(['R6 送出一格編輯時表頭重畫的元件數(資料換了、可選的列沒換)', rowOp.commitHeader.header, BUDGET.commitHeader, `${rowOp.commitHeader.header} ≤ ${BUDGET.commitHeader}`])
    }
    if (r.changedPerStep === 0 && !SELFTEST) { console.log(`✗ ${short}:60px 步進沒有換列,量到的不是換列路徑(儀器對照失敗)`); failed++ }
    // 等不到穩態 = **儀器失效**,不是產品壞了。不得默默放行(那就是「沒量到當成沒發生」),
    // 也不得把它算成 1px 超標去指控產品 —— 指控一個不存在的問題比沉默更貴。
    if (!r.settled) { console.log(`✗ ${short}:1px 段開始前等不到穩態(120 幀內 getBoundingClientRect 一直有新呼叫)—— ${INSTRUMENT_FAIL_MARKER} 儀器失效,這一趟的 1px 數字無效,不據此判定產品`); failed++ }
    if (r.renderedErr) { console.log(`✗ ${short}:fiber 歸因計數器丟例外(${r.renderedErr}),R4/R5 無效`); failed++ }
    for (const [name, v, budget, detail] of checks) {
      const ok = v <= budget
      if (!ok) failed++
      console.log(`${ok ? '✓' : '✗'} ${short} ${name}:${detail}`)
    }
    console.log(`   ${short} 資訊:${info};每步換列 ${r.changedPerStep.toFixed(1)} 列、可見 ${r.visible} 列;屬性變動名稱 ${JSON.stringify(r.attrNames)};快取 miss 的依賴索引 ${JSON.stringify(r.missIdx)}(0 row 1 idx 2 start 3 isLast 4 virtual 5 cols 6 regionWidth 7 sharedH 8 drop 9 dragging 10 anyDrag 11 epoch);epoch 被換掉的依賴索引 ${JSON.stringify(r.epochIdx)}`)
    // R7 拖曳容器在捲動時不重跑(2026-12-23):DndContext 重跑一次,React 就把它底下整張表的每一個節點走一遍(兩三萬個)。沒有人在拖,捲動不該碰到它。
    // 正向對照:同一頁真的把一列拖起來,計數器必須動(>0);不動 = 計數器認不到拖曳容器,0 次不構成證據。
    {
      const handle = await dragHandlePoint(page)
      if (!handle) console.log(`⏭ ${short} R7 這一則沒有可拖曳的列`)
      else {
        const runs = await page.evaluate(() => { window.__dndRuns = 0 }).then(async () => {
          await page.mouse.down(); await page.mouse.move(handle.x + 4, handle.y + 14, { steps: 4 }); await untilSettled(page)
          const n = await page.evaluate(() => window.__dndRuns)
          await page.keyboard.press('Escape'); await page.mouse.up(); await untilSettled(page); return n
        })
        if (!runs) { console.log(`✗ ${short} R7 對照組(真的拖起一列):計數器沒動 —— 認不到拖曳容器,下面的 0 次不構成證據`); failed++; controlBad++ }
        else {
          dndMeasured++
          const ok = r.dndRuns <= BUDGET.dndRuns
          if (!ok) failed++
          console.log(`${ok ? '✓' : '✗'} ${short} R7 沒有人在拖的時候捲動,拖曳容器不重跑:20 步共 ${r.dndRuns} 次 ≤ ${BUDGET.dndRuns}(對照組:拖起一列 ${runs} 次)`)
        }
      }
    }
    // S0 捲動開始不回主執行緒:受測一次 + 對照組一次(把圓角裁切加回去必須量得到),兩面都在同一則 story、同一個 page
    {
      const real = await scrollStartProbe(page, browser)
      const ctrl = real.error ? null : await scrollStartProbe(page, browser, { css: ROUNDED_CLIP_CSS })
      if (real.error) instrument(id, `:S0 ${real.error}`)
      else if (real.moved < WHEEL_TICKS || real.begins < WHEEL_TICKS) instrument(id, `:S0 送了 ${WHEEL_TICKS} 格滾輪,捲動盒只動了 ${real.moved} 次、追蹤裡的捲動開始 ${real.begins} 次 —— 沒量到捲動開始`)
      else {
        const ok = real.mainHitTests === 0
        if (!ok) failed++
        console.log(`${ok ? '✓' : '✗'} ${short} S0 捲動開始不回主執行緒:${WHEEL_TICKS} 次捲動開始,回主執行緒問捲動目標 ${real.mainHitTests} 次(要 0)${ok ? '' : `;祖先鏈上帶圓角裁切或 clip-path 的元素:${real.culprits.join('、') || '沒有;先看直的浮動捲軸有沒有自己的合成層(data-table.css [data-datatable-vscroll-proxy][data-overlay])'}`}`)
        const ctrlOk = !ctrl.error && ctrl.moved === WHEEL_TICKS && ctrl.mainHitTests > 0
        console.log(`${ctrlOk ? '✓' : '✗'} ${short} S0 對照組(根節點加回圓角裁切):回主執行緒 ${ctrl.error ?? ctrl.mainHitTests} 次(要 > 0;量不到 = 這條的綠燈不構成證據)`)
        if (!ctrlOk) { failed++; controlBad++ }
        const merged = await scrollStartProbe(page, browser, { css: VPROXY_MERGED_CSS })
        const mergedOk = !merged.error && merged.moved === WHEEL_TICKS && merged.mainHitTests > 0
        console.log(`${mergedOk ? '✓' : '✗'} ${short} S0 對照組(拿掉直的浮動捲軸自己那一層):回主執行緒 ${merged.error ?? merged.mainHitTests} 次(要 > 0;量不到 = 這條的綠燈不構成證據)`)
        if (!mergedOk) { failed++; controlBad++ }
        await page.evaluate(PRODUCT_OVERLAY, true)
        const over = await scrollStartProbe(page, browser)
        const overOk = !over.error && over.moved === WHEEL_TICKS && over.begins >= WHEEL_TICKS && over.mainHitTests === 0
        if (!overOk) failed++
        console.log(`${overOk ? '✓' : '✗'} ${short} S0d 表格上面疊一塊接指標的東西再捲:回主執行緒 ${over.error ?? over.mainHitTests} 次(要 0)${overOk ? '' : ';先看外框那一圈有沒有自己的合成層(data-table.css `[data-data-table-outer]::after` 的 will-change)'}`)
        const overCtrl = await scrollStartProbe(page, browser, { css: RING_MERGED_CSS })
        const overCtrlOk = !overCtrl.error && overCtrl.mainHitTests > 0
        console.log(`${overCtrlOk ? '✓' : '✗'} ${short} S0d 對照組(拿掉外框那一圈自己的層):回主執行緒 ${overCtrl.error ?? overCtrl.mainHitTests} 次(要 > 0;量不到 = 這條的綠燈不構成證據)`)
        if (!overCtrlOk) { failed++; controlBad++ }
        await page.evaluate(PRODUCT_OVERLAY, false)
      }
    }
  }
  // S0b:在內嵌框裡、滑鼠停在列上(把手亮著)開始捲
  if (runs('start')) {
    let frame = null
    try {
      const story = `${BASE}/iframe.html?id=${encodeURIComponent(STORIES[0])}&viewMode=story`
      // 內嵌頁要跟 story 同源(openStory 要同時看外層與框裡的文件都靜止),又不能寫進建置快照 → 由瀏覽器端直接回這一頁
      await page.route(`${BASE}/__frame-host.html*`, (route) => route.fulfill({ contentType: 'text/html', body: FRAME_HOST_HTML }))
      frame = (await openStory(page, `${BASE}/__frame-host.html?${encodeURIComponent(story)}`, { previewFrame: '#story', storyId: STORIES[0], label: `內嵌框(${STORIES[0]})`, waitFor: '[data-datatable-hscroll] [data-row-drag-source]', settleFrames: SETTLE_FRAMES, notFound: server.notFound })).frame
    } catch (error) {
      if (!(error instanceof StoryRenderInstrumentError)) throw error
      instrumentFailures.push('S0b'); console.log(`✗ ${error.message}`)
    }
    if (frame) {
      const real = await hoverScrollStartProbe(page, frame, browser)
      if (real.error || real.shown < HOVER_ROUNDS || real.moved < HOVER_ROUNDS || real.begins < HOVER_ROUNDS) instrument('S0b', `:${real.error ?? `滾了 ${HOVER_ROUNDS} 次,把手亮了 ${real.shown} 次、捲動盒動了 ${real.moved} 次、追蹤裡的捲動開始 ${real.begins} 次 —— 沒量到「把手亮著時開始捲」`}`)
      else {
        const ok = real.mainHitTests === 0
        if (!ok) failed++
        console.log(`${ok ? '✓' : '✗'} S0b 停在列上、把手亮著時開始捲:${HOVER_ROUNDS} 次捲動開始,回主執行緒問捲動目標 ${real.mainHitTests} 次(要 0)${ok ? '' : ';先看列首把手有沒有自己的合成層(RowDragHandle 的 will-change)'}`)
        const ctrl = await hoverScrollStartProbe(page, frame, browser, { css: HANDLE_MERGED_CSS })
        const ctrlOk = !ctrl.error && ctrl.moved === HOVER_ROUNDS && ctrl.mainHitTests > 0
        console.log(`${ctrlOk ? '✓' : '✗'} S0b 對照組(把手併回外框那一層):回主執行緒 ${ctrl.error ?? ctrl.mainHitTests} 次(要 > 0;量不到 = 這條的綠燈不構成證據)`)
        if (!ctrlOk) { failed++; controlBad++ }
        const solid = (g) => g.alpha === 255 && g.image === 'none'
        if (!solid(real.ground)) failed++
        console.log(`${solid(real.ground) ? '✓' : '✗'} S0b 捲動盒自己有不透明的純色底:${real.ground.color}、背景圖 ${real.ground.image}(透明或漸層 = 一倍螢幕上每格滾輪都要等主執行緒重畫)`)
        const bare = await hoverScrollStartProbe(page, frame, browser, { css: '[data-datatable-hscroll]{background:none !important}' })
        const bareOk = !bare.error && !solid(bare.ground)
        console.log(`${bareOk ? '✓' : '✗'} S0b 對照組(拿掉捲動盒的底):判定${bareOk ? '抓得到' : '抓不到'}`)
        if (!bareOk) { failed++; controlBad++ }
      }
    }
  }
  // S7:換列時骨架底不重畫、蓋片剛好蓋住掛著的列
  if (runs('start')) {
    let opened = true
    try {
      await openStory(page, `${BASE}/iframe.html?id=${encodeURIComponent(STORIES[0])}&viewMode=story`, { waitFor: '[data-datatable-hscroll] [data-row-index]', settleFrames: SETTLE_FRAMES, pendingTimers: true, notFound: server.notFound })
    } catch (error) {
      if (!(error instanceof StoryRenderInstrumentError)) throw error
      instrumentFailures.push('S7'); console.log(`✗ ${error.message}`); opened = false
    }
    if (opened) {
      const real = await bedRasterProbe(page, browser)
      const lanes = await mountedGround(page)
      const ctrl = await bedRasterProbe(page, browser, { wiggle: true })
      if (Math.abs(real.moved - real.want) > 1 || real.tiles === 0) instrument('S7', `:要捲 ${real.want}px、實際 ${real.moved}px,追蹤裡重畫 ${real.tiles} 塊 —— 沒量到換列`)
      else {
        const ok = real.tiles <= BED_TILE_BUDGET
        if (!ok) failed++
        console.log(`${ok ? '✓' : '✗'} S7 換列時骨架底不重畫:一列一列捲 ${BED_STEPS} 步,重畫 ${real.tiles} 塊磚(≤ ${BED_TILE_BUDGET};骨架底每次換列都改位置或高度時是一百多塊)`)
        const ctrlOk = ctrl.tiles > BED_TILE_BUDGET
        console.log(`${ctrlOk ? '✓' : '✗'} S7 對照組(每一步把骨架底的高度改一列):重畫 ${ctrl.tiles} 塊(要 > ${BED_TILE_BUDGET};量不到 = 這條的綠燈不構成證據)`)
        if (!ctrlOk) { failed++; controlBad++ }
      }
      const step = await wholeRowStepProbe(page), stepCtrl = await wholeRowStepProbe(page, { even: true, steps: [3] })
      if (step.moved < step.want || stepCtrl.moved < stepCtrl.want) instrument('S7', `:跳整數列要到 ${step.want} 個位置、實際 ${step.moved} 個 —— 沒量到`)
      else {
        if (step.same.length) failed++
        console.log(`${step.same.length ? '✗' : '✓'} S7 滾整數列時骨架看得出在動:跳 ${STEP_ROWS.join('、')} 列,跟跳之前完全相同的 ${step.same.length} 種${step.same.length ? `(${step.same.join('、')} 列)` : ''}(要 0)`)
        console.log(`${stepCtrl.same.length ? '✓' : '✗'} S7 對照組(每一列改回一樣長):跳 3 列${stepCtrl.same.length ? '完全相同' : '不同'}(要相同;量不到 = 上一條的綠燈不構成證據)`)
        if (!stepCtrl.same.length) { failed++; controlBad++ }
      }
      const edge = await leadingEdgeProbe(page)
      if (edge.moved < EDGE_JUMPS || !edge.shots) instrument('S7', `:一次滾 ${EDGE_JUMP_PX}px 要動 ${EDGE_JUMPS} 次、實際 ${edge.moved} 次,截圖 ${edge.shots} 張 —— 沒量到前緣`)
      else {
        if (edge.bare) failed++
        console.log(`${edge.bare ? '✗' : '✓'} S7 前緣的磚還沒畫好時看到的是骨架:一次滾 ${EDGE_JUMP_PX}px × ${EDGE_JUMPS},${edge.shots} 張截圖裡露出底色 ${edge.bare} 張(要 0;最多 ${edge.worst} 帶)`)
        for (const [what, css] of Object.entries(EDGE_CONTROLS)) {
          const ctrl = await leadingEdgeProbe(page, css)
          console.log(`${ctrl.bare ? '✓' : '✗'} S7 對照組(${what}):${ctrl.shots} 張截圖裡露出底色 ${ctrl.bare} 張(要 > 0;量不到 = 上一條的綠燈不構成證據)`)
          if (!ctrl.bare) { failed++; controlBad++ }
        }
      }
      const bad = lanes.filter((l) => l.why)
      if (bad.length || !lanes.length) failed++
      console.log(`${bad.length || !lanes.length ? '✗' : '✓'} S7 掛著的列底下有一塊不透明的底,剛好蓋住骨架底(${lanes.length} 個面板)${bad.map((l) => `;${l.side}:${l.why}`).join('')}`)
    }
  }
  // S0c:各種螢幕倍率(每個倍率一個瀏覽器:倍率是啟動參數)
  if (runs('start')) for (const scale of SCALE_FACTORS) {
    const scaled = await launchBrowser({ ignoreDefaultArgs: ['--hide-scrollbars'], args: [`--force-device-scale-factor=${scale}`, '--window-size=1400,900'] })
    try {
      const page = await (await scaled.newContext({ viewport: null })).newPage()
      await openStory(page, `${BASE}/iframe.html?id=${encodeURIComponent(STORIES[0])}&viewMode=story`, { waitFor: '[data-datatable-hscroll] [data-row-drag-source]', settleFrames: SETTLE_FRAMES, pendingTimers: true, notFound: server.notFound })
      const dpr = await page.evaluate(() => devicePixelRatio)
      const measured = (r) => !r.error && r.shown === SCALE_ROUNDS && r.moved === SCALE_ROUNDS && r.begins >= SCALE_ROUNDS
      const real = await scaledScrollStart(page, scaled)
      if (Math.abs(dpr - scale) > 0.01 || !measured(real)) { instrument('S0c', `:螢幕倍率 ${scale}(頁面讀到 ${dpr}):${real.error ?? `滾了 ${SCALE_ROUNDS} 次,把手亮了 ${real.shown} 次、捲動盒動了 ${real.moved} 次、追蹤裡的捲動開始 ${real.begins} 次`}`); continue }
      const ok = real.mainHitTests === 0
      if (!ok) failed++
      console.log(`${ok ? '✓' : '✗'} S0c 螢幕倍率 ${scale},停在列上開始捲:${SCALE_ROUNDS} 次捲動開始,回主執行緒問捲動目標 ${real.mainHitTests} 次(要 0)${ok ? '' : ';先看直捲軸頂端那一塊有沒有自己的合成層(data-table.tsx `data-datatable-vscroll-start-hit` 的 will-change)'}`)
      if (!SCALE_CONTROL.includes(scale)) continue
      await page.evaluate((css) => { const el = document.createElement('style'); el.textContent = css; document.head.append(el) }, START_MERGED_CSS)
      await untilSettled(page)
      const ctrl = await scaledScrollStart(page, scaled)
      const ctrlOk = measured(ctrl) && ctrl.mainHitTests > 0
      console.log(`${ctrlOk ? '✓' : '✗'} S0c 螢幕倍率 ${scale} 對照組(拿掉直捲軸頂端那一塊自己的層):回主執行緒 ${ctrl.error ?? ctrl.mainHitTests} 次(要 > 0;量不到 = 這條的綠燈不構成證據)`)
      if (!ctrlOk) { failed++; controlBad++ }
    } catch (error) {
      if (!(error instanceof StoryRenderInstrumentError)) throw error
      instrumentFailures.push('S0c'); console.log(`✗ ${error.message}`)
    } finally { await scaled.close() }
  }
  // S0e:整頁組合
  if (runs('start')) for (const scale of PAGE_SCALES) {
    const scaled = await launchBrowser({ ignoreDefaultArgs: ['--hide-scrollbars'], args: [`--force-device-scale-factor=${scale}`, '--window-size=1400,520'] })
    try {
      const page = await (await scaled.newContext({ viewport: null })).newPage()
      await openStory(page, `${BASE}/iframe.html?id=${encodeURIComponent(PAGE_STORY)}&viewMode=story`, { waitFor: '[data-datatable-hscroll] [data-row-index]', settleFrames: SETTLE_FRAMES, pendingTimers: true, notFound: server.notFound })
      const areas = await pageScrollers(page), dpr = await page.evaluate(() => devicePixelRatio), missing = ['表格', '側欄', '右側面板'].filter((n) => !areas.some((a) => a.name === n))
      if (Math.abs(dpr - scale) > 0.01 || missing.length || await page.evaluate(() => !document.querySelector('[data-agent-fab-zone]'))) { instrument('S0e', `:螢幕倍率 ${scale}(頁面讀到 ${dpr}):捲得動的區塊只有 ${areas.map((a) => a.name).join('、') || '0 個'}(要有表格、側欄、右側面板),或入口鈕沒有出現`); continue }
      const judge = async (state, list) => {
        for (const at of list) {
          const real = await pageScrollStart(page, scaled, at)
          if (!real.measured) { instrument('S0e', `:螢幕倍率 ${scale}、${state}、${at.name}:滾了 2 次,動了 ${real.moved} 次、追蹤裡的捲動開始 ${real.begins} 次、捲動節點${real.own === null ? '對不到' : '對得到'}`); continue }
          // 表格的直捲軸是代理:滾它,列要靠程式跟著移(data-table.tsx `data-datatable-vscroll-proxy`),本來就經過主執行緒,自己一層也不會比較快 → 只印不判
          const proxy = at.name === '表格的直捲軸', ok = real.mainHitTests === 0 && (real.own || proxy)
          if (!ok) failed++
          console.log(`${ok ? '✓' : '✗'} S0e 整頁組合、螢幕倍率 ${scale}、${state}、${at.name}:2 次捲動開始,回主執行緒問捲動目標 ${real.mainHitTests} 次(要 0)、捲動內容${real.own ? '自己一層' : NO_LAYER}${proxy ? '(代理捲軸,這一項不判)' : ''}${ok ? '' : ';找蓋滿整塊、不接指標、平常看不見的框,或接指標的把手、捲軸(focus-canonical.md「看不見的框圖層」)'}`)
        }
      }
      await judge('右側面板開著', areas)
      if (scale === 1) {
        const merged = await page.addStyleTag({ content: PANEL_PARTS_MERGED_CSS }); await untilSettled(page)
        for (const at of areas.filter((a) => a.name === '側欄' || a.name === '右側面板')) {
          const ctrl = await pageScrollStart(page, scaled, at), ctrlOk = ctrl.measured && ctrl.mainHitTests > 0
          console.log(`${ctrlOk ? '✓' : '✗'} S0e 螢幕倍率 ${scale} 對照組(${at.name}的把手與捲軸沒有自己的層):回主執行緒 ${ctrl.mainHitTests} 次(要 > 0;量不到 = 這條的綠燈不構成證據)`)
          if (!ctrlOk) { failed++; controlBad++ }
        }
        await merged.evaluate((el) => el.remove()); await untilSettled(page)
        for (const at of areas) {
          const bare = await page.addStyleTag({ content: NO_LAYER_CSS(`[data-scroll-probe="${at.n}"]`) }); await untilSettled(page)
          const ctrl = await pageScrollStart(page, scaled, at), ctrlOk = ctrl.own === false
          await bare.evaluate((el) => el.remove()); await untilSettled(page)
          console.log(`${ctrlOk ? '✓' : '✗'} S0e 對照組(${at.name}改成一般透明的捲動區):捲動內容${ctrl.own === null ? '對不到' : ctrl.own ? '還是自己一層' : NO_LAYER};回主執行緒 ${ctrl.mainHitTests} 次(只看次數看不出來)`)
          if (!ctrlOk) { failed++; controlBad++ }
        }
      }
      // 收起右側面板:入口鈕疊在表格上面(任務頁平常的樣子)
      await page.click('aside button[aria-label="關閉"]'); await page.waitForFunction(() => { const a = document.querySelector('[data-datatable-hscroll]').getBoundingClientRect(), f = document.querySelector('[data-agent-fab-zone]').parentElement.querySelector('button').getBoundingClientRect(); return a.right > f.left }, null, { timeout: 5000 })
      await untilSettled(page)
      const alone = (await pageScrollers(page)).filter((a) => a.name === '表格')
      if (!alone.length) { instrument('S0e', ':收起右側面板後找不到捲得動的表格'); continue }
      await judge('入口鈕疊在表格上', alone)
      for (const [n, [label, css]] of PAGE_CONTROLS.entries()) {
        if (n === 1) { await page.addStyleTag({ content: PLAIN_BUTTON_CSS }); await untilSettled(page); await judge('換成沒有自己一層的按鈕疊在表格上', alone)
          // 側邊面板(Sheet)也是 role="dialog",但不是置中的對話框:外框那一圈照樣要有自己的層(data-table.css 的例外只認 `data-dialog-height`)
          await page.evaluate(() => document.querySelector('#storybook-root').setAttribute('role', 'dialog')); await untilSettled(page)
          await judge('同上、外層是側邊面板那種 role="dialog"', alone)
          await page.evaluate(() => document.querySelector('#storybook-root').removeAttribute('role')); await untilSettled(page) }
        const style = await page.evaluateHandle((text) => { const el = document.createElement('style'); el.textContent = text; document.head.append(el); return el }, FAB_MERGED_CSS + css)
        await untilSettled(page)
        const ctrl = await pageScrollStart(page, scaled, alone[0])
        await style.evaluate((el) => el.remove()); await untilSettled(page)
        const ctrlOk = ctrl.measured && ctrl.mainHitTests > 0
        console.log(`${ctrlOk ? '✓' : '✗'} S0e 螢幕倍率 ${scale} 對照組(${label}):回主執行緒 ${ctrl.mainHitTests} 次(要 > 0;量不到 = 這條的綠燈不構成證據)`)
        if (!ctrlOk) { failed++; controlBad++ }
      }
    } catch (error) {
      if (!(error instanceof StoryRenderInstrumentError)) throw error
      instrumentFailures.push('S0e'); console.log(`✗ ${error.message}`)
    } finally { await scaled.close() }
  }
  // S0f:同一則從 Storybook 外殼裡看。外殼的地標焦點框是 Storybook 自己畫的,藏起來的那一句在 packages/storybook-config 的 managerHead
  if (runs('start')) {
    const shell = await launchBrowser({ ignoreDefaultArgs: ['--hide-scrollbars'], args: ['--force-device-scale-factor=1', '--window-size=1600,900'] })
    try {
      const page = await (await shell.newContext({ viewport: null })).newPage()
      await installPendingTimerLedger(page)
      await page.goto(`${BASE}/index.html?path=/story/${encodeURIComponent(PAGE_STORY)}`)
      const host = await page.waitForSelector('#storybook-preview-iframe', { timeout: 30000 }).catch(() => null)
      const frame = await host?.contentFrame()
      const ready = frame && await frame.waitForSelector('[data-datatable-hscroll] [data-row-index]', { timeout: 30000 }).catch(() => null)
      const box = await host?.boundingBox(), marks = await page.locator('[data-sb-landmark]').count()
      if (ready) await untilSettled(frame)
      const table = ready ? (await pageScrollers(frame)).find((a) => a.name === '表格') : null
      if (!table || !box || !marks) instrument('S0f', `:Storybook 外殼裡${table ? '' : '找不到捲得動的表格'}${marks ? '' : '找不到地標'}`)
      else {
        const at = { ...table, x: table.x + box.x, y: table.y + box.y }
        const real = await pageScrollStart(page, shell, at, frame)
        if (!real.measured) instrument('S0f', `:滾了 2 次,動了 ${real.moved} 次、追蹤裡的捲動開始 ${real.begins} 次、捲動節點${real.own === null ? '對不到' : '對得到'}`)
        else {
          const ok = real.mainHitTests === 0 && real.own
          if (!ok) failed++
          console.log(`${ok ? '✓' : '✗'} S0f 從 Storybook 外殼裡看:2 次捲動開始,回主執行緒問捲動目標 ${real.mainHitTests} 次(要 0)、捲動內容${real.own ? '自己一層' : NO_LAYER}${ok ? '' : ';先看外殼的地標焦點框有沒有藏起來(packages/storybook-config 的 managerHead)'}`)
          await page.addStyleTag({ content: '[data-sb-landmark]::after{visibility:visible !important}' }); await untilSettled(frame)
          const ctrl = await pageScrollStart(page, shell, at, frame), ctrlOk = ctrl.measured && ctrl.mainHitTests > 0
          console.log(`${ctrlOk ? '✓' : '✗'} S0f 對照組(外殼的地標焦點框看得見):回主執行緒 ${ctrl.mainHitTests} 次(要 > 0;量不到 = 這條的綠燈不構成證據)`)
          if (!ctrlOk) { failed++; controlBad++ }
        }
      }
    } catch (error) {
      if (!(error instanceof StoryRenderInstrumentError)) throw error
      instrumentFailures.push('S0f'); console.log(`✗ ${error.message}`)
    } finally { await shell.close() }
  }
  // S0g:旁邊開著浮層
  if (runs('surface')) for (const [name, scale, story, surface, pick, prepare] of BESIDE_OVERLAYS) {
    const beside = await launchBrowser({ ignoreDefaultArgs: ['--hide-scrollbars'], args: [`--force-device-scale-factor=${scale}`, '--window-size=1400,700'] })
    try {
      const page = await (await beside.newContext({ viewport: null })).newPage()
      await openStory(page, `${BASE}/iframe.html?id=${encodeURIComponent(story)}&viewMode=story`, { waitFor: surface === POPPER_SURFACE ? '[data-datatable-hscroll] [data-row-index]' : surface, settleFrames: SETTLE_FRAMES, pendingTimers: true, notFound: server.notFound })
      if (prepare) { await prepare(page); await untilSettled(page) }
      const real = await besideScrollStart(page, beside, surface, pick)
      if (real.error) { instrument('S0g', `:${name}:${real.error}`); continue }
      const ok = real.mainHitTests === 0
      if (!ok) failed++
      console.log(`${ok ? '✓' : '✗'} S0g 旁邊有${name}時滾一格:回主執行緒問捲動目標 ${real.mainHitTests} 次(要 0)${ok ? '' : ';先看它的陰影有沒有自己一層(styles/base.css「elevation-200-apart」;入口鈕看 agent-panel-fab.tsx 看得見的整塊有沒有自己一層)'}`)
      await page.addStyleTag({ content: SHADOW_ON_BODY_CSS })
      const ctrl = await besideScrollStart(page, beside, surface, pick), ctrlOk = !ctrl.error && ctrl.mainHitTests > 0
      console.log(`${ctrlOk ? '✓' : '✗'} S0g 對照組(${name}的陰影畫回本體上):回主執行緒 ${ctrl.error ?? ctrl.mainHitTests} 次(要 > 0;量不到 = 這條的綠燈不構成證據)`)
      if (!ctrlOk) { failed++; controlBad++ }
    } catch (error) {
      if (!(error instanceof StoryRenderInstrumentError)) throw error
      instrumentFailures.push('S0g'); console.log(`✗ ${error.message}`)
    } finally { await beside.close() }
  }
  // S0j:兩端有淡出的橫向列。倍率要用啟動參數給(同 S0e),所以一個倍率一個瀏覽器
  if (runs('surface')) for (const scale of [1, 1.5]) {
    const rowShell = await launchBrowser({ args: [`--force-device-scale-factor=${scale}`] })
    try {
      const page = await (await rowShell.newContext({ viewport: null })).newPage()
      for (const [name, story] of FADE_ROW_STORIES) {
        await openStory(page, `${BASE}/iframe.html?id=${encodeURIComponent(story)}&viewMode=story`, { waitFor: '[data-overflow-scroller]', settleFrames: SETTLE_FRAMES, pendingTimers: true, notFound: server.notFound })
        const rows = await page.evaluate(fadeRowsPage), dpr = await page.evaluate(() => devicePixelRatio)
        if (Math.abs(dpr - scale) > 0.01 || !rows.length) { instrument('S0j', `:${name}、螢幕倍率 ${scale}(頁面讀到 ${dpr})、放不下的橫向列 ${rows.length} 個`); continue }
        for (const at of rows) {
          const where = `${name}第 ${at.n + 1} 個、螢幕倍率 ${scale}`
          const real = await fadeRowScrollStart(page, rowShell, at)
          if (!real.measured) { instrument('S0j', `:${where}:滾了 2 次,動了 ${real.moved} 次、追蹤裡的捲動開始 ${real.begins} 次、捲動節點${real.own === null ? '對不到' : '對得到'}`); continue }
          const ok = real.mainHitTests === 0 && real.own && !at.masked && at.faded
          if (!ok) failed++
          console.log(`${ok ? '✓' : '✗'} S0j ${where}:2 次捲動開始,回主執行緒問捲動目標 ${real.mainHitTests} 次(要 0)、捲動內容${real.own ? '自己一層' : NO_LAYER};捲動盒或祖先${at.masked ? '有遮罩(Chromium 160 起一定要等)' : '沒有遮罩'}、可視窗${at.faded ? '有' : '沒有'}淡出`)
        }
        const first = rows[0]
        // 捲動中逐格看淡出(viewport 是 null,視窗寬用頁面的)
        if (scale === 1) {
          const judge = (seen) => seen.frames >= 6 ? seen.bad : null
          const bad = judge(await fadeWhileScrolling(page, first))
          if (bad === null) { instrument('S0j', `:${name}:捲動中拍不到足夠的畫面`); continue }
          if (bad) failed++
          console.log(`${bad ? '✗' : '✓'} S0j ${name}:捲動中逐格看,兩端淡出不在位置上的 ${bad} 格(要 0)`)
          // 動畫被整個關掉時內容要照樣在:產品常寫的全域樣式,與測試工具拍圖時直接取消動畫
          const off = await page.addStyleTag({ content: '*, *::before, *::after { animation: none !important }' })
          const styled = await fadeRowInk(page, first)
          await off.evaluate((el) => el.remove())
          const cancelled = await fadeRowInk(page, first, 'disabled'), kept = styled > 0.5 && cancelled > 0.5
          if (!kept) failed++
          console.log(`${kept ? '✓' : '✗'} S0j ${name}:捲過之後關掉動畫,列中線有內容的比例 = 全域樣式關 ${styled.toFixed(2)}、拍圖時取消 ${cancelled.toFixed(2)}(要 > 0.5)`)
          // 對照組:產品的位移寫了 !important,要用更前面的層才蓋得過(層內的 !important 是先宣告的贏)
          await page.addStyleTag({ content: '@layer theme { [data-overflow-fade-window], [data-overflow-fade-track] { animation: none !important } }' })
          const loose = judge(await fadeWhileScrolling(page, first))
          if (!loose) { failed++; controlBad++ }
          console.log(`${loose ? '✓' : '✗'} S0j ${name} 對照組(可視窗不跟著捲動移):${loose} 格不在位置上(要 > 0;量不到 = 這條的綠燈不構成證據)`)
        }
        if (scale === 1) {
          const bareStyle = await page.addStyleTag({ content: NO_LAYER_CSS('[data-overflow-scroller]') }); await untilSettled(page)
          const bare = await fadeRowScrollStart(page, rowShell, first), bareOk = bare.own === false
          await bareStyle.evaluate((el) => el.remove()); await untilSettled(page)
          if (!bareOk) { failed++; controlBad++ }
          console.log(`${bareOk ? '✓' : '✗'} S0j ${name} 對照組(改成一般透明的捲動區):捲動內容${bare.own === null ? '對不到' : bare.own ? '還是自己一層' : NO_LAYER}`)
        }
        await page.evaluate((n) => { document.querySelectorAll('[data-overflow-scroller]')[n].style.borderRadius = '4px' }, first.n)
        const ctrl = await fadeRowScrollStart(page, rowShell, first), ctrlOk = ctrl.mainHitTests > 0
        if (!ctrlOk) { failed++; controlBad++ }
        console.log(`${ctrlOk ? '✓' : '✗'} S0j ${name}、螢幕倍率 ${scale} 對照組(捲動盒加圓角):回主執行緒 ${ctrl.mainHitTests} 次(要 > 0;量不到 = 這條的綠燈不構成證據)`)
      }
    } catch (error) {
      if (!(error instanceof StoryRenderInstrumentError)) throw error
      instrumentFailures.push('S0j'); console.log(`✗ ${error.message}`)
    } finally { await rowShell.close() }
  }
  // S0k:DS 點名的捲動區。倍率要用啟動參數給,一則開一個(同 S0i)
  if (runs('surface')) for (const [name, story, told, height = 900] of PAGE_AREA_STORIES) for (const scale of [1, 1.25]) {
    const shell = await launchBrowser({ args: [`--force-device-scale-factor=${scale}`, `--window-size=1280,${height}`] }), label = `${name}(${scale} 倍)`
    try {
      const page = await (await shell.newContext({ viewport: null })).newPage()
      await openStory(page, `${BASE}/iframe.html?id=${encodeURIComponent(story)}&viewMode=story`, { waitFor: '[data-radix-scroll-area-viewport]', settleFrames: SETTLE_FRAMES, pendingTimers: true, notFound: server.notFound })
      const count = await page.evaluate((mark) => {
        const list = [...document.querySelectorAll(`[${mark}] > [data-radix-scroll-area-viewport]`)].filter((v) => v.scrollHeight > v.clientHeight + 4)
        list.forEach((v, n) => { v.dataset.ground = String(n) }); return list.length
      }, told ? 'data-scroll-background' : 'data-scroll-ground')
      if (!count) { instrument('S0k', `:${label}:沒有捲得動、又點名的捲動區`); continue }
      for (let n = 0; n < count; n++) {
        const at = await page.evaluate((k) => {
          document.querySelector('[data-scroll-probe]')?.removeAttribute('data-scroll-probe')
          const e = document.querySelector(`[data-ground="${k}"]`); e.dataset.scrollProbe = '0'; const r = e.getBoundingClientRect(); return { n: 0, x: r.x + r.width / 2, y: r.y + r.height / 2 }
        }, n)
        const layered = await contentsLayers(page), real = await pageScrollStart(page, shell, at, page, 'y'), which = `${label}第 ${n + 1} 處`
        if (layered === null || !real.measured) { instrument('S0k', `:${which}:圖層 ${layered === null ? '讀不到' : '讀得到'};滾了 2 次,動了 ${real.moved} 次`); continue }
        const ok = layered && real.mainHitTests === 0
        if (!ok) failed++
        console.log(`${ok ? '✓' : '✗'} S0k ${which}:捲動內容${layered ? '自己一層' : '沒有自己一層(每捲一格都要主執行緒重畫)'};回主執行緒 ${real.mainHitTests} 次(要 0)${ok ? '' : told ? ';看 styles/base.css 的 [data-scroll-background]' : ';看 components/ScrollArea/use-scroll-ground.ts 有沒有墊實底'}`)
        if (told) {
          // 捲動的那一層跟外框鋪同一份、而且不透明:不一樣或半透明,顏色會疊深
          const [inner, outer] = await page.evaluate((k) => { const v = document.querySelector(`[data-ground="${k}"]`); return [v, v.parentElement].map((e) => { const s = getComputedStyle(e); return `${s.backgroundColor} ${s.backgroundImage}` }) }, n)
          const same = inner === outer && !/^(rgba|\S+\([^)]*\/)/.test(inner)
          if (!same) failed++
          console.log(`${same ? '✓' : '✗'} S0k ${which}:捲動的那一層跟外框同一份不透明的底(${inner}${inner === outer ? '' : ` ≠ ${outer}`})`)
        }
        // 產品後來才鋪的背景不准被蓋掉:先放一個空盒,再讓它長出字;實底要自己拿掉
        const kept = told ? { before: '不看', after: '' } : await page.evaluate(async (k) => {
          const v = document.querySelector(`[data-ground="${k}"]`), before = v.style.backgroundColor, frames = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r))))
          const box = document.createElement('div'), mark = document.createElement('div'); box.style.cssText = 'position:absolute;inset:0;font-size:60px'; box.append(mark)
          v.parentElement.before(box); await frames(); mark.textContent = '草稿'; await frames()
          const after = v.style.backgroundColor; box.remove(); await frames()
          // 樣式檔晚一點才到:節點都沒動,底色換成漸層;拿掉後要墊回來(兩次重看最少隔 200 毫秒)
          const wait = () => new Promise((r) => setTimeout(r, 300)), sheet = document.createElement('style'); sheet.textContent = `:has(> [data-ground="${k}"]) { background-image: linear-gradient(#fdd, #ddf) !important }`
          await wait(); document.head.append(sheet); await wait(); const styled = v.style.backgroundColor; sheet.remove(); await wait()
          return { before, after, styled, back: v.style.backgroundColor }
        }, n), safe = kept.before !== '' && kept.after === '', follows = kept.styled === '' && kept.back === kept.before
        if (!safe) failed++
        if (!told) {
          if (!follows) failed++
          console.log(`${safe ? '✓' : '✗'} S0k ${which}:後面晚一點才出現的浮水印不會被蓋掉(實底 ${kept.before || '沒有'} → ${kept.after || '拿掉'};要拿掉)`)
          console.log(`${follows ? '✓' : '✗'} S0k ${which}:樣式檔晚一點才到也會重看(漸層載入 → ${kept.styled || '拿掉'}、拿走 → ${kept.back || '沒有墊回來'};要拿掉再墊回來)`)
        }
        await untilSettled(page)
        const again = await contentsLayers(page), clear = await page.addStyleTag({ content: '[data-radix-scroll-area-viewport] { background: transparent !important }' }); await untilSettled(page)
        const bare = await contentsLayers(page), ctrlOk = bare !== null && again !== null && bare < layered
        if (!ctrlOk) { failed++; controlBad++ }
        console.log(`${ctrlOk ? '✓' : '✗'} S0k 對照組(${which},拿掉實底):跟捲動內容一樣大的圖層 ${layered} → ${bare} 層(要變少;沒變 = 實底沒有作用,或這條看不出來)`)
        await clear.evaluate((el) => el.remove()); await untilSettled(page)
      }
    } catch (error) {
      if (!(error instanceof StoryRenderInstrumentError)) throw error
      instrumentFailures.push('S0k'); console.log(`✗ ${error.message}`)
    } finally { await shell.close() }
  }
  if (runs('surface')) {
    const shell = await launchBrowser()
    try {
      const page = await shell.newPage()
      await openStory(page, `${BASE}/iframe.html?id=${encodeURIComponent(PLAIN_AREA_STORY)}&viewMode=story`, { waitFor: '[data-radix-scroll-area-viewport]', settleFrames: SETTLE_FRAMES, pendingTimers: true, notFound: server.notFound })
      const laid = await page.evaluate(() => [...document.querySelectorAll('[data-radix-scroll-area-viewport]')].map((v) => v.style.backgroundColor).filter(Boolean))
      if (laid.length) failed++
      console.log(`${laid.length ? '✗' : '✓'} S0k 一般的 ScrollArea 不墊底:有墊的 ${laid.length} 處(要 0;墊了會蓋掉產品鋪在後面的背景)`)
    } finally { await shell.close() }
  }
  // S0l:浮層裡的字維持灰階
  if (runs('surface')) {
    const fonts = join(probeDir, 'subpixel-fonts.conf'); writeFileSync(fonts, EDGE_FONTS)
    const [css, code] = await Promise.all([compileDsCss({ root: REPO, extraSources: [EDGE_HARNESS] }), bundleDsHarness({ root: REPO, harness: EDGE_HARNESS, harnessName: 'overlay-text-edge.tsx' })])
    for (const scale of [1, 1.25]) {
      const shell = await launchBrowser({ env: { ...process.env, FONTCONFIG_FILE: fonts }, args: [`--force-device-scale-factor=${scale}`, '--window-size=1000,420'] })
      try {
        const page = await (await shell.newContext({ viewport: null, reducedMotion: 'reduce' })).newPage()
        await installPendingTimerLedger(page); await mountHarness(page, code, '#ready'); await page.addStyleTag({ content: css })
        const look = async (where, item) => { await page.evaluate(([w, i]) => window.__showEdge(w, i), [where, item]); await untilSettled(page); return tintedShare(page) }
        const percent = (share) => `${Math.round(share * 100)}%`
        for (const item of EDGE_ITEMS) {
          const share = await look('頁面', item)
          if (share === null) { instrument('S0l', `:頁面裡的${item}(${scale} 倍):找不到那段字,或它不在捲得動的區塊裡`); continue }
          const ok = share > 0.3
          if (!ok) { failed++; controlBad++ }
          console.log(`${ok ? '✓' : '✗'} S0l 對照組(頁面裡的${item},${scale} 倍):筆畫帶顏色 ${percent(share)}(要 > 30%;量不到 = 次像素的字沒有打開,這條的綠燈不構成證據)`)
        }
        for (const where of EDGE_SHELLS) for (const item of EDGE_ITEMS) {
          const share = await look(where, item), want = edgeTinted(where, item, scale)
          if (share === null) { instrument('S0l', `:${where}裡的${item}(${scale} 倍):找不到那段字,或它不在捲得動的區塊裡`); continue }
          const ok = want ? share > 0.3 : share < 0.05
          if (!ok) failed++
          console.log(`${ok ? '✓' : '✗'} S0l ${where}裡的${item}(${scale} 倍):筆畫帶顏色 ${percent(share)}(要${want ? ' > 30%' : ' 0'})${ok ? '' : ';跟改版前不同,看 styles/base.css「浮層裡的提示框、自己不捲的表格,字維持灰階」涵蓋的對不對'}`)
        }
        await page.addStyleTag({ content: EDGE_FILTER_OFF })
        for (const item of ['提示框', '不捲的表格']) {
          const share = await look('對話框', item), ok = share !== null && share > 0.3
          if (!ok) { failed++; controlBad++ }
          console.log(`${ok ? '✓' : '✗'} S0l 對照組(對話框裡的${item},${scale} 倍,拿掉濾鏡):筆畫帶顏色 ${share === null ? '沒量到' : percent(share)}(要 > 30%)`)
        }
      } catch (error) {
        if (!(error instanceof StoryRenderInstrumentError)) throw error
        instrumentFailures.push('S0l'); console.log(`✗ ${error.message}`)
      } finally { await shell.close() }
    }
  }
  // S0h:陰影自己一層的浮層,停穩時陰影只有一份(瀏覽器是單一行程,放不下第二頁,一則開一個)
  if (runs('surface')) for (const [name, story] of SHADOW_STORIES) {
    const shell = await launchBrowser()
    try {
      const page = await shell.newPage()
      await openStory(page, `${BASE}/iframe.html?id=${encodeURIComponent(story)}&viewMode=story`, { waitFor: SHADOW_BODY, settleFrames: SETTLE_FRAMES, pendingTimers: true, notFound: server.notFound })
      const count = () => page.evaluate((q) => { const e = document.querySelector(q), b = getComputedStyle(e, '::before'); return (getComputedStyle(e).boxShadow !== 'none') + (b.content !== 'none' && b.boxShadow !== 'none' && b.visibility !== 'hidden') }, SHADOW_BODY)
      const n = await count()
      if (n !== 1) failed++
      console.log(`${n === 1 ? '✓' : '✗'} S0h ${name}開著、停穩時陰影 ${n} 份(要 1)${n > 1 ? ';外殼已經有 elevation-200-apart,別再用 style 傳一份陰影' : ''}`)
      await page.evaluate((q) => { document.querySelector(q).style.boxShadow = 'var(--elevation-200)' }, SHADOW_BODY)
      const twice = await count()
      if (twice !== 2) { failed++; controlBad++ }
      console.log(`${twice === 2 ? '✓' : '✗'} S0h 對照組(${name}用 style 再傳一份):量到 ${twice} 份(要 2;量不到 = 這條的綠燈不構成證據)`)
    } catch (error) {
      if (!(error instanceof StoryRenderInstrumentError)) throw error
      instrumentFailures.push('S0h'); console.log(`✗ ${error.message}`)
    } finally { await shell.close() }
  }
  // S0i:圓角外框裡的捲動區
  if (runs('surface')) for (const [name, story, height, open] of FRAME_STORIES) for (const scale of [1, 1.5]) {
    const shell = await launchBrowser({ ignoreDefaultArgs: ['--hide-scrollbars'], args: [`--force-device-scale-factor=${scale}`, `--window-size=1280,${height}`] })
    const label = `${name}(${scale} 倍)`
    try {
      const page = await (await shell.newContext({ viewport: null })).newPage()
      await openStory(page, `${BASE}/iframe.html?id=${encodeURIComponent(story)}&viewMode=story`, { waitFor: open, settleFrames: SETTLE_FRAMES, pendingTimers: true, notFound: server.notFound })
      if (open) { await page.click(open); await page.waitForSelector('[role="dialog"], [role="listbox"]', { timeout: 5000 }); await untilSettled(page) }
      let at = null
      for (const a of await pageScrollers(page)) if (await page.evaluate((n) => { const e = document.querySelector(`[data-scroll-probe="${n}"]`); return !!e.closest('[role="dialog"], [role="menu"], [data-corner-frame], [data-layout-region="bounded"]') && !e.querySelector('[data-scroll-probe]') && (e.scrollTop = Math.min(e.scrollTop, Math.max(0, e.scrollHeight - e.clientHeight - 200)), true) }, a.n)) { at = a; break } // 開場就停在底的(深夜事件)先往上移,才有得捲。最裡層的(滑鼠停的地方要捲的就是它)
      if (!at) { instrument('S0i', `:${label}:外框裡沒有捲得動的區塊`); continue }
      const blocker = await pathBlocker(page, at.n), real = await pageScrollStart(page, shell, at)
      if (!real.measured) { instrument('S0i', `:${label}:滾了 2 次,動了 ${real.moved} 次、追蹤裡的捲動開始 ${real.begins} 次、捲動節點${real.own === null ? '對不到' : '對得到'}`); continue }
      const ok = !blocker && real.mainHitTests === 0 && real.own
      if (!ok) failed++
      console.log(`${ok ? '✓' : '✗'} S0i ${label}:捲動路徑上${blocker ? `擋著${blocker}` : '沒有圓角裁切與遮罩'};2 次捲動開始,回主執行緒 ${real.mainHitTests} 次(要 0)、捲動內容${real.own ? '自己一層' : NO_LAYER}${ok ? '' : ';外框要標 data-corner-frame、浮層用 overlay-frame(styles/base.css「浮層外框」「圓角外框裡的捲動內容自己切角」)'}`)
      const live = await cornersWhileScrolling(page, at)
      if (live.corners) {
        if (!live.frames) instrument('S0i', `:${label}:捲動中一格都沒拍到`)
        if (live.bad) failed++
        console.log(`${live.bad ? '✗' : '✓'} S0i ${label}:捲動中 ${live.frames} 格,${live.corners} 個角露出直角 ${live.bad} 格(要 0)`)
        // 外框照舊自己裁圓角的那幾種沒有東西可以停,不跑對照組
        const moves = await page.evaluate((n) => { const e = document.querySelector(`[data-scroll-probe="${n}"]`); return !!e.closest('[data-corner-cover]') || !!e.querySelector(':scope > [data-corner-notch]') }, at.n)
        // 對照組:圓角形狀不跟著捲動走(位移停掉),捲動中一定露角;蓋角的那一種把那一圈拿掉
        // 選擇器借一個 id 墊高優先權:產品那條規則自己也 !important,排除清單每加長一次就更高,照抄它的寫法遲早蓋不過 → 弄壞沒生效、對照組白跑
        const stilled = !moves || await page.evaluate((n) => {
          const s = document.createElement('style'), box = ':is([data-corner-notch], #s0i-still) > [data-corner-window]'
          s.id = 's0i-still'; s.textContent = `${box}, ${box} > [data-corner-track] { animation: none !important } :is([data-corner-cover], #s0i-still)::before { display: none !important }`; document.head.append(s)
          const e = document.querySelector(`[data-scroll-probe="${n}"]`), cover = e.closest('[data-corner-cover]')
          return [...e.querySelectorAll(':scope > [data-corner-notch] > [data-corner-window], :scope > [data-corner-notch] > [data-corner-window] > [data-corner-track]')].every((w) => getComputedStyle(w).animationName === 'none') && (!cover || getComputedStyle(cover, '::before').display === 'none')
        }, at.n)
        if (!stilled) instrument('S0i', `:${label}:對照組沒有蓋過產品的樣式,角還是跟著捲動走,弄壞沒有生效`)
        await untilSettled(page)
        const still = moves ? await cornersWhileScrolling(page, at) : null, stillOk = !still || still.bad > 0
        await page.evaluate(() => document.getElementById('s0i-still')?.remove()); await untilSettled(page)
        if (!stillOk) { failed++; controlBad++ }
        if (still) console.log(`${stillOk ? '✓' : '✗'} S0i 對照組(${label},角不跟著捲動走):露出直角 ${still.bad}/${still.frames} 格(要 > 0)`)
      }
      if (scale === 1) {
        const bareStyle = await page.addStyleTag({ content: NO_LAYER_CSS(`[data-scroll-probe="${at.n}"]`) }); await untilSettled(page)
        const bare = await pageScrollStart(page, shell, at), bareOk = bare.own === false
        await bareStyle.evaluate((el) => el.remove()); await untilSettled(page)
        if (!bareOk) { failed++; controlBad++ }
        console.log(`${bareOk ? '✓' : '✗'} S0i 對照組(${label},改成一般透明的捲動區):捲動內容${bare.own === null ? '對不到' : bare.own ? '還是自己一層' : NO_LAYER};回主執行緒 ${bare.mainHitTests} 次`)
      }
      // 對照組:外框照舊由自己裁圓角,兩種量法都要看得到
      await page.evaluate((n) => { const e = document.querySelector(`[data-scroll-probe="${n}"]`); for (let f = e.parentElement; f; f = f.parentElement) if (parseFloat(getComputedStyle(f).borderTopLeftRadius) > 0) { f.style.setProperty('overflow', 'hidden', 'important'); return } e.parentElement.style.cssText += ';overflow:hidden !important;border-radius:8px !important' }, at.n); await untilSettled(page)
      const seen = await pathBlocker(page, at.n), ctrl = await pageScrollStart(page, shell, at), ctrlOk = !!seen && ctrl.measured && ctrl.mainHitTests > 0
      if (!ctrlOk) { failed++; controlBad++ }
      console.log(`${ctrlOk ? '✓' : '✗'} S0i 對照組(${label},外框自己裁圓角):${seen || '沒看到擋路的'};回主執行緒 ${ctrl.mainHitTests} 次(要 > 0;量不到 = 這條的綠燈不構成證據)`)
    } catch (error) {
      if (!(error instanceof StoryRenderInstrumentError)) throw error
      instrumentFailures.push('S0i'); console.log(`✗ ${error.message}`)
    } finally { await shell.close() }
  }
  // S0i 補:頁尾收起時捲動區大小不變,卻變成貼到下緣的角 —— 要跟著重切
  if (runs('surface')) {
    const shell = await launchBrowser({ args: ['--window-size=1280,620'] })
    try {
      const page = await (await shell.newContext({ viewport: null })).newPage()
      await openStory(page, `${BASE}/iframe.html?id=${encodeURIComponent('design-system-components-timepicker-展示--now-is-secondary-button')}&viewMode=story`, { waitFor: '[role="dialog"] [data-slot="surface-footer"]', settleFrames: SETTLE_FRAMES, pendingTimers: true, notFound: server.notFound })
      const bottom = () => page.evaluate(() => Math.max(...[...document.querySelectorAll('[role="dialog"] [data-radix-scroll-area-viewport] > div')].flatMap((e) => [parseFloat(e.style.getPropertyValue('--corner-bl')), parseFloat(e.style.getPropertyValue('--corner-br'))].map((v) => v || 0))))
      const before = await bottom()
      await page.evaluate(() => document.querySelector('[role="dialog"] [data-slot="surface-footer"]').remove()); await untilSettled(page)
      const after = await bottom(), ok = before === 0 && after > 0
      if (!ok) failed++
      console.log(`${ok ? '✓' : '✗'} S0i 時間面板的頁尾拿掉後,捲動內容切掉下緣的角:切 ${before}px → ${after}px(有頁尾要 0,沒有頁尾要 > 0)`)
    } catch (error) {
      if (!(error instanceof StoryRenderInstrumentError)) throw error
      instrumentFailures.push('S0i'); console.log(`✗ ${error.message}`)
    } finally { await shell.close() }
  }
  if (runs('cost') && !dndMeasured) instrument(STORIES.join('、'), ':R7 每一則都沒量到拖曳容器 —— 找不到可拖曳的列或把手沒出現,不是「不適用」')
  // R6 三項的下限(每一趟都驗)+ 對照組:選擇器全部對不到 → 三項都要被指名;有一則量到就不報
  if (runs('cost')) {
    for (const label of unmeasuredRowOps(rowOps)) instrument(STORIES.join('、'), `:R6 ${label}在每一則都找不到可操作的對象 —— 選擇器對不到(欄名或屬性改了),不是「不適用」`)
    const none = { toggle: null, edit: null, commit: null }
    const ctrlOk = unmeasuredRowOps([none, none]).length === ROW_OPS.length && unmeasuredRowOps([]).length === ROW_OPS.length
      && unmeasuredRowOps([none, { toggle: 3, edit: 1, commit: 1 }]).length === 0 && unmeasuredRowOps([{ ...none, toggle: 3 }, { ...none, edit: 0 }]).join() === ROW_OPS[2][1]
    console.log(`${ctrlOk ? '✓' : '✗'} R6 對照組(選擇器全部對不到):三項都判儀器失效、至少一則量到就不報`)
    if (!ctrlOk) { failed++; controlBad++ }
  }
  // ── R6 試算表三步(2026-12-18,BL-678 (1)):方向鍵在畫面內移格游標、Shift+方向鍵拉範圍、Shift+點格 ──
  // 每一步量「真的重算的列元素」:上限 = 答案變了的那幾列 × 段數(答案 = 這一列哪幾格在範圍裡、格游標在不在這一列,前後各從畫面讀一次);
  // 下限 = 畫面真的到了這一步該有的樣子(游標到下一列 / 範圍蓋到該蓋的格)。最後跑對照組:把「格層級狀態」那一項每列依賴拿掉
  // (data-table.tsx rowCellStateKey 的量測開關),同一步必須被判紅 —— 拿掉之後列不重畫,範圍底色停在舊的樣子。
  if (runs('cost')) {
    const short = 'spreadsheet-cursor-contract'
    let opened = true
    try {
      await openStory(page, `${BASE}/iframe.html?id=${encodeURIComponent(KEY_SCROLL_STORY)}&viewMode=story`, { waitFor: '[data-datatable-hscroll] [data-cell-id]', settleFrames: SETTLE_FRAMES, notFound: server.notFound })
    } catch (error) {
      if (!(error instanceof StoryRenderInstrumentError)) throw error
      instrumentFailures.push(KEY_SCROLL_STORY); console.log(`✗ ${error.message}`); opened = false
    }
    if (opened) {
      const sheetFacts = () => page.evaluate(() => {
        const box = document.querySelector('[data-datatable-hscroll]')
        const cursor = document.querySelector('[data-selected-cell-id]')?.getAttribute('data-selected-cell-id') ?? null
        const range = [...box.querySelectorAll('[data-range-cell]')].map((e) => e.getAttribute('data-cell-id'))
        const rowOf = (cellId) => (cellId == null ? null : cellId.slice(0, cellId.lastIndexOf(':')))
        const answers = {}
        for (const id of range) (answers[rowOf(id)] ??= []).push(id)
        if (cursor) (answers[rowOf(cursor)] ??= []).push('cursor:' + cursor)
        const first = box.querySelector('[data-row-index]')?.getAttribute('data-row-index')
        return { cursor, range, answers: Object.fromEntries(Object.entries(answers).map(([k, v]) => [k, v.sort().join('|')])), segments: box.querySelectorAll(`[data-row-index="${first}"]`).length, top: box.scrollTop }
      })
      // 完整落在捲動盒裡的 name 格(由上到下):三步都在這幾格之間做,不讓任何一步帶出捲動(捲動會換列,量到的就不是這條路)
      const visibleCells = await page.evaluate(() => {
        const box = document.querySelector('[data-datatable-hscroll]'); const bb = box.getBoundingClientRect(); const head = box.querySelector('[role="columnheader"]')?.getBoundingClientRect().bottom ?? bb.top
        return [...box.querySelectorAll('[data-cell-id$=":name"]')].map((el) => { const b = el.getBoundingClientRect(); return { id: el.getAttribute('data-cell-id'), x: b.left + b.width / 2, y: b.top + b.height / 2, top: b.top, bottom: b.bottom } }).filter((c) => c.top >= head && c.bottom <= Math.min(bb.bottom, innerHeight) - 20)
      })
      if (visibleCells.length < 5) instrument(KEY_SCROLL_STORY, `:R6 試算表三步要 5 格完整可見的 name 格,只找到 ${visibleCells.length} 格`)
      else {
        const [c0, c1, c2, , c4] = visibleCells
        await page.evaluate(() => { window.__dtRowRenderStats = { fresh: 0, missIdx: {} } })
        await page.mouse.click(c0.x, c0.y); await untilSettled(page)
        const sheetStep = async (act) => { await untilSettled(page); const before = await sheetFacts(); await page.evaluate(() => { window.__dtRowRenderStats.fresh = 0 }); await act(); await untilSettled(page); const after = await sheetFacts(); return { before, after, fresh: await page.evaluate(() => window.__dtRowRenderStats.fresh) } }
        const changedRows = (s) => [...new Set([...Object.keys(s.before.answers), ...Object.keys(s.after.answers)])].filter((k) => s.before.answers[k] !== s.after.answers[k]).length
        // 判定(受測與對照組共用):沒捲動、畫面到了該有的樣子、至少一列重算、重算的列元素 ≤ 答案變了的列 × 段數(預算 0 的 --selftest 車道一律超標)
        const judgeSheet = (s, reached) => {
          const changed = changedRows(s); const limit = SELFTEST ? 0 : changed * s.after.segments
          const why = s.after.top !== s.before.top ? '這一步帶出了捲動' : !reached ? '畫面沒有到這一步該有的樣子(該重畫的列沒重畫)' : s.fresh === 0 ? '沒有任何列重算' : s.fresh > limit ? '重算的列比答案變了的列多' : ''
          return { ok: why === '', why, changed, limit }
        }
        const sameCells = (got, want) => got.length === want.length && want.every((id) => got.includes(id))
        const steps = [
          ['方向鍵在畫面內移格游標', () => page.keyboard.press('ArrowDown'), (s) => s.after.cursor === c1.id && s.after.range.length === 0],
          ['Shift+方向鍵拉範圍', () => page.keyboard.press('Shift+ArrowDown'), (s) => sameCells(s.after.range, [c1.id, c2.id])],
          ['Shift+點格', async () => { await page.keyboard.down('Shift'); await page.mouse.click(c4.x, c4.y); await page.keyboard.up('Shift') }, (s) => sameCells(s.after.range, visibleCells.slice(1, 5).map((c) => c.id))],
        ]
        for (const [label, act, reached] of steps) {
          const s = await sheetStep(act); const j = judgeSheet(s, reached(s))
          if (!j.ok) failed++
          console.log(`${j.ok ? '✓' : '✗'} ${short} R6 ${label}:真的重算的列元素 ${s.fresh} ≤ ${j.limit}(答案變了 ${j.changed} 列 × ${s.after.segments} 段)${j.ok ? '' : ' —— ' + j.why}`)
        }
        // 對照組:拿掉「格層級狀態」那一項每列依賴,再拉範圍 → 同一套判定必須紅。
        // 開關翻面的那一下,原本帶著狀態的列(範圍裡的 4 列)那一項由有值變成空字串,會各重畫一次 —— 所以先縮一格當暖身(這一步不判),
        // 再縮一格才是對照組:這時每一列那一項前後都是空字串,沒有任何列重畫,範圍底色停在暖身後的 3 格(該是 2 格)。
        await page.evaluate(() => { window.__dtRowRenderStats.dropCellStateDep = true })
        await sheetStep(() => page.keyboard.press('Shift+ArrowUp'))
        const ctrl = await sheetStep(() => page.keyboard.press('Shift+ArrowUp'))
        await page.evaluate(() => { window.__dtRowRenderStats.dropCellStateDep = false })
        const ctrlJudge = judgeSheet(ctrl, sameCells(ctrl.after.range, visibleCells.slice(1, 3).map((c) => c.id)))
        const ctrlOk = !ctrlJudge.ok && ctrl.fresh === 0
        console.log(`${ctrlOk ? '✓' : '✗'} ${short} R6 對照組(拿掉「格層級狀態」那一項每列依賴後再 Shift+往上一格):真的重算的列元素 ${ctrl.fresh}、範圍底色 ${ctrl.after.range.length} 格(該是 2 格)—— ${ctrlOk ? '判定紅:' + ctrlJudge.why : '判定沒有紅(這條的綠燈不構成證據)'}`)
        if (!ctrlOk) { failed++; controlBad++ }
      }
    }
  }
  // ── S1 鍵盤捲一列只動換進來的那一列:受測一次 + 兩個對照組(同一則 story、同一個 page,接著往下按)──
  if (runs('cost')) {
    const short = 'spreadsheet-cursor-contract'
    let opened = true
    try {
      await openStory(page, `${BASE}/iframe.html?id=${encodeURIComponent(KEY_SCROLL_STORY)}&viewMode=story`, { waitFor: '[data-datatable-hscroll] [data-cell-id]', settleFrames: SETTLE_FRAMES, notFound: server.notFound })
    } catch (error) {
      if (!(error instanceof StoryRenderInstrumentError)) throw error
      instrumentFailures.push(KEY_SCROLL_STORY); console.log(`✗ ${error.message}`); opened = false
    }
    if (opened) {
      // 點第三列的一格放格游標,往下按到捲動盒第一次動(= 格游標到了可視範圍的邊緣),之後每按一下捲一列
      const start = await page.evaluate(() => { const el = document.querySelectorAll('[data-datatable-hscroll] [data-cell-id$=":name"]')[2]; if (!el) return null; const b = el.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 } })
      let atEdge = false
      if (start) {
        await page.mouse.click(start.x, start.y); await untilSettled(page)
        for (let i = 0; i < 30 && !atEdge; i++) {
          const top = await page.evaluate(() => document.querySelector('[data-datatable-hscroll]').scrollTop)
          await page.keyboard.press('ArrowDown')
          atEdge = await page.waitForFunction((prev) => document.querySelector('[data-datatable-hscroll]').scrollTop !== prev, top, { timeout: 400, polling: 'raf' }).then(() => true).catch(() => false)
        }
      }
      if (!atEdge) instrument(KEY_SCROLL_STORY, ':S1 點格之後按了 30 下方向鍵,捲動盒都沒動 —— 沒走到「格游標移出可視範圍」那條路')
      else {
        const real = await keyScrollProbe(page, browser)
        const ctrlStyle = await keyScrollProbe(page, browser, { css: ROOT_HAS_CSS })
        const ctrlChurn = await keyScrollProbe(page, browser, { churn: true })
        const ctrlLite = await keyScrollProbe(page, browser, { liteOnSlow: true })
        if (real.moved < KEY_SCROLL_PRESSES || real.fresh === 0 || real.recalcs === 0) instrument(KEY_SCROLL_STORY, `:S1 按了 ${KEY_SCROLL_PRESSES} 下,捲動盒動了 ${real.moved} 次、看到新節點 ${real.fresh} 個、追蹤裡的樣式重算 ${real.recalcs} 筆 —— 沒量到換列`)
        else {
          const keptOk = real.kept === 0
          const styleOk = real.maxStyle <= BUDGET.keyScrollStyle
          const againOk = real.again === 0
          if (!keptOk) failed++
          if (!styleOk) failed++
          if (!againOk) failed++
          console.log(`${keptOk ? '✓' : '✗'} ${short} S1 鍵盤捲一列:按下之前就掛著的列裡節點增刪 ${real.kept} 筆(要 0;${KEY_SCROLL_PRESSES} 下,換進來的新節點 ${real.fresh} 個)`)
          console.log(`${styleOk ? '✓' : '✗'} ${short} S1 鍵盤捲一列:單次樣式重算最多 ${real.maxStyle} 個元素 ≤ ${BUDGET.keyScrollStyle}(${real.recalcs} 筆)`)
          console.log(`${againOk ? '✓' : '✗'} ${short} S1 鍵盤捲一列:新換進來的列掛上之後裡面的節點增刪 ${real.again} 筆(要 0 = 直接畫完整版,沒有先畫輕量版再換)`)
          const ctrlStyleOk = ctrlStyle.moved === KEY_SCROLL_PRESSES && ctrlStyle.maxStyle > KEY_SCROLL_STYLE_BUDGET
          console.log(`${ctrlStyleOk ? '✓' : '✗'} ${short} S1 對照組一(表格根節點加回 :has() 規則):單次樣式重算最多 ${ctrlStyle.maxStyle} 個元素(要 > ${KEY_SCROLL_STYLE_BUDGET};量不到 = 這條的綠燈不構成證據)`)
          const ctrlChurnOk = ctrlChurn.moved === KEY_SCROLL_PRESSES && ctrlChurn.kept > 0
          console.log(`${ctrlChurnOk ? '✓' : '✗'} ${short} S1 對照組二(捲動時在原本掛著的列裡加一個節點再拿掉):數到 ${ctrlChurn.kept} 筆(要 > 0)`)
          const ctrlLiteOk = ctrlLite.moved === KEY_SCROLL_PRESSES && ctrlLite.again > 0
          console.log(`${ctrlLiteOk ? '✓' : '✗'} ${short} S1 對照組三(把「慢速捲動新列直接畫完整版」關掉):新列掛上之後裡面的節點增刪 ${ctrlLite.again} 筆(要 > 0;量不到 = 上面那條的綠燈不構成證據)`)
          if (!ctrlStyleOk || !ctrlChurnOk || !ctrlLiteOk) { failed++; controlBad++ }
        }
      }
    }
  }
  // ── S2 名片開著時開始捲動只換那一列 ──
  if (runs('cost')) {
    const short = 'roadmap-all-in-one'
    let opened = true
    try {
      await openStory(page, `${BASE}/iframe.html?id=${encodeURIComponent(OPEN_CARD_STORY)}&viewMode=story`, { waitFor: '[data-datatable-hscroll] [data-cell-id] [data-state] > [data-avatar-size]', settleFrames: SETTLE_FRAMES, notFound: server.notFound })
    } catch (error) {
      if (!(error instanceof StoryRenderInstrumentError)) throw error
      instrumentFailures.push(OPEN_CARD_STORY); console.log(`✗ ${error.message}`); opened = false
    }
    if (opened) {
      const r = await openCardScrollProbe(page)
      if (!r.found) instrument(OPEN_CARD_STORY, ':S2 表身中段找不到兩列有名片的頭像')
      else if (!r.cardOpened) instrument(OPEN_CARD_STORY, ':S2 滑到頭像 4 秒內名片沒打開 —— 沒走到「名片開著時開始捲動」那條路')
      else if (!r.started) instrument(OPEN_CARD_STORY, ':S2 名片開著時滾了一格,捲動盒 1 秒內沒動')
      else {
        const swapOk = r.cardGone && !r.hoverKept
        if (!swapOk) failed++
        if (!r.scrolledAfter) failed++
        if (!r.otherKept) failed++
        console.log(`${swapOk ? '✓' : '✗'} ${short} S2 名片開著時開始捲動:名片${r.cardGone ? ` ${r.goneMs}ms 內收起` : ` ${OPEN_CARD_CLOSE_MS}ms 內沒有收起`}、那一列的頭像節點${r.hoverKept ? '沒換(名片外層還掛著)' : '換成輕量版'}(要收起而且換)`)
        console.log(`${r.scrolledAfter ? '✓' : '✗'} ${short} S2 名片收起後再滾一格:捲動盒${r.scrolledAfter ? '照常捲動' : '沒動(滾輪被名片接走)'}(捲動位置 ${r.top.join(' → ')})`)
        console.log(`${r.otherKept ? '✓' : '✗'} ${short} S2 別列的頭像節點${r.otherKept ? '還在(沒有跟著換)' : '被換掉了(整張表跟著換成輕量版)'}`)
      }
    }
    // ── S3 名片正要開時慢慢捲:捲動期間名片不打開 ──
    for (let attempt = 1; opened && attempt <= CRAWL_ATTEMPTS; attempt++) {
      try {
        await openStory(page, `${BASE}/iframe.html?id=${encodeURIComponent(OPEN_CARD_STORY)}&viewMode=story`, { waitFor: '[data-datatable-hscroll] [data-cell-id] [data-state] > [data-avatar-size]', settleFrames: SETTLE_FRAMES, notFound: server.notFound })
      } catch (error) {
        if (!(error instanceof StoryRenderInstrumentError)) throw error
        instrumentFailures.push(OPEN_CARD_STORY); console.log(`✗ ${error.message}`); break
      }
      const r = await pendingCardCrawlProbe(page)
      if (!r.found) { instrument(OPEN_CARD_STORY, ':S3 表身中段找不到有名片的頭像'); break }
      if (!r.onTrigger) { instrument(OPEN_CARD_STORY, ':S3 滑到頭像之後,指標底下不是有名片外層的頭像 —— 沒走到「名片正要開」那條路'); break }
      // 「中途停過」只拿來判名片打開的那一趟:停下來之後名片打開是正常行為,那一趟分不出是產品的錯還是停過。名片沒打開的那一趟不需要這個前提(機器慢、兩次捲動隔得久,名片還是沒打開 = 照樣成立)。
      if (r.cardDuringScroll && r.maxGap >= CRAWL_MAX_GAP_MS) {
        if (attempt < CRAWL_ATTEMPTS) { console.log(`  ${short} S3 第 ${attempt} 趟名片打開之前慢捲中途停過(相鄰兩次捲動隔了 ${r.maxGap}ms ≥ ${CRAWL_MAX_GAP_MS}ms),這一趟不算、重量`); continue }
        instrument(OPEN_CARD_STORY, `:S3 連續 ${CRAWL_ATTEMPTS} 趟名片都在慢捲中途停過之後打開(最後一趟相鄰兩次捲動隔了 ${r.maxGap}ms)—— 分不出是停下來之後正常打開還是捲動期間打開`); break
      }
      if (r.n < 10) { instrument(OPEN_CARD_STORY, `:S3 慢捲只產生 ${r.n} 次捲動(不到 10 次)—— 沒量到「連續慢捲」`); break }
      if (!r.onAvatarEnd) { instrument(OPEN_CARD_STORY, ':S3 慢捲結束時指標已經不在頭像上 —— 名片沒有機會開,這一趟的綠燈不構成證據'); break }
      if (r.cardDuringScroll) failed++
      if (!r.reached) failed++
      console.log(`${r.cardDuringScroll ? '✗' : '✓'} ${short} S3 名片正要開時慢慢捲:捲動期間名片${r.cardDuringScroll ? `打開了(開始捲動後 ${r.cardMs}ms)` : '沒有打開'}(慢捲淨移 ${r.crawled}px、${r.n} 次捲動、相鄰最長隔 ${r.maxGap}ms、結束時指標仍在頭像上;要不打開)`)
      console.log(`${r.reached ? '✓' : '✗'} ${short} S3 慢捲之後再滾兩格:捲動盒${r.reached ? `照常捲動(多捲 ≥ ${CRAWL_AFTER_PX}px)` : `少捲了(沒有多捲到 ${CRAWL_AFTER_PX}px,滾輪被名片接走)`}(捲動位置 ${r.top.join(' → ')})`)
      break
    }
  }
  // ── S5 同樣的捲動輸入要捲滿 ──
  if (runs('cost')) {
    const short = 'roadmap-all-in-one'
    let opened = true
    try {
      await openStory(page, `${BASE}/iframe.html?id=${encodeURIComponent(REST_STORY)}&viewMode=story`, { waitFor: '[data-datatable-hscroll] [data-row-index]', settleFrames: SETTLE_FRAMES, notFound: server.notFound })
    } catch (error) {
      if (!(error instanceof StoryRenderInstrumentError)) throw error
      instrumentFailures.push(REST_STORY); console.log(`✗ ${error.message}`); opened = false
    }
    if (opened) {
      const at = await page.evaluate(() => { const b = document.querySelector('[data-datatable-hscroll]').getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 } })
      const cdp = await page.context().newCDPSession(page)
      await cdp.send('Input.synthesizeScrollGesture', { ...at, yDistance: -GESTURE_PX, speed: 2000, gestureSourceType: 'mouse', preventFling: true })
      await untilSettled(page)
      const g = await page.evaluate(() => { const b = document.querySelector('[data-datatable-hscroll]'); return { top: b.scrollTop, max: b.scrollHeight - b.clientHeight, proxy: document.querySelector('[data-datatable-vscroll-proxy]')?.scrollTop ?? -1 } })
      if (g.max < GESTURE_PX || g.top === 0) instrument(REST_STORY, `:S5 可捲 ${g.max}px、捲到 ${g.top}px —— 不夠捲或沒捲到`)
      else {
        const lost = Math.max(Math.abs(GESTURE_PX - g.top), Math.abs(g.proxy - g.top)); const ok = lost <= BUDGET.scrollLost
        console.log(`${ok ? '✓' : '✗'} ${short} S5 手勢捲 ${GESTURE_PX}px:捲到 ${g.top}、代理捲軸在 ${g.proxy}(差 ≤ ${BUDGET.scrollLost}px)`)
        if (!ok) failed++
      }
      for (const axis of ['y', 'x']) for (const from of ['box', 'proxy']) {
        const name = `${axis === 'y' ? '直向' : '橫向'}、${from === 'box' ? '捲內容' : '拖捲軸'}`
        const m = await scrollRace(page, { axis, from })
        if (!m) { instrument(REST_STORY, `:S5 ${name}:沒有代理捲軸或捲不動`); continue }
        const lost = Math.max(Math.abs(m.box - m.want), Math.abs(m.proxy - m.want)); const ok = lost <= BUDGET.scrollLost
        console.log(`${ok ? '✓' : '✗'} ${short} S5 ${name},事件到之前又捲了一步(共 6 步):要到 ${m.want},內容在 ${m.box}、捲軸在 ${m.proxy}`)
        if (!ok) failed++
      }
      // 對照組:加回「事件到時拿兩邊現在的值比、不同就寫回」,同一個搶跑必須量到少捲(量不到 = 上面的綠燈不構成證據)
      await page.evaluate(() => {
        const box = document.querySelector('[data-datatable-hscroll]'); const proxy = document.querySelector('[data-datatable-vscroll-proxy]')
        proxy?.addEventListener('scroll', () => { if (Math.abs(proxy.scrollTop - box.scrollTop) >= 1) box.scrollTop = proxy.scrollTop })
      })
      const c = await scrollRace(page, { axis: 'y', from: 'box' })
      const ctrlOk = !!c && c.want - c.box > 1
      console.log(`${ctrlOk ? '✓' : '✗'} ${short} S5 對照組(加回寫回舊位置的寫法):要到 ${c?.want}、只捲到 ${c?.box}(必須少捲)`)
      if (!ctrlOk) { failed++; controlBad++ }
    }
  }
  // ── S6 沒有人滑過的字不量截斷 ──
  if (runs('cost')) {
    const short = 'roadmap-all-in-one'
    let opened = true
    try {
      await openStory(page, `${BASE}/iframe.html?id=${encodeURIComponent(REST_STORY)}&viewMode=story`, { waitFor: '[data-datatable-hscroll] [data-row-index]', settleFrames: SETTLE_FRAMES, notFound: server.notFound })
    } catch (error) {
      if (!(error instanceof StoryRenderInstrumentError)) throw error
      instrumentFailures.push(REST_STORY); console.log(`✗ ${error.message}`); opened = false
    }
    if (opened) {
      await page.mouse.move(2, 2) // 指標不在表格上
      // 等版面靜止的那段共用程式也讀 scrollWidth,所以只算篩選這一段
      const start = await textCellReads(page)
      const firstRow = () => page.evaluate(() => document.querySelector('[data-datatable-rows] [data-column-id="title"]')?.textContent ?? '')
      const before = await firstRow()
      await page.getByPlaceholder(FILTER_BOX).fill('物流')
      // 等第一列真的換掉(沒換到由下面的 before === after 報儀器失效);不能用 untilSettled —— 它自己會讀 scrollWidth,會算進這裡的次數
      await page.waitForFunction((prev) => (document.querySelector('[data-datatable-rows] [data-column-id="title"]')?.textContent ?? '') !== prev, before, { timeout: 10_000 }).catch(() => {})
      await page.waitForTimeout(600) // 固定等待:換列之後的觀測窗本身(看有沒有人在這段時間讀寬度)
      const after = await firstRow()
      const reads = (await textCellReads(page)) - start
      // 內建文字格:同一段字外面只准一層提示的觸發點(兩層 = 每格兩套提示,外層永遠量不到溢出)
      const nested = await page.evaluate(() => [...document.querySelectorAll('[data-datatable-rows] [data-cell-id] span.truncate[data-state] span.truncate[data-state]')].map((e) => e.closest('[data-column-id]')?.dataset.columnId))
      if (before === after) instrument(REST_STORY, ':S6 篩選之後第一列沒變 —— 沒有換掉一批列')
      else {
        const ok = reads <= BUDGET.truncReads
        console.log(`${ok ? '✓' : '✗'} ${short} S6 篩選換掉整批列:沒有人滑過的文字格讀寬度 ${reads} 次 ≤ ${BUDGET.truncReads}`)
        if (!ok) failed++
        const one = nested.length <= BUDGET.nestedTrunc
        console.log(`${one ? '✓' : '✗'} ${short} S6 包了兩層截斷提示的文字格 ${nested.length} 格 ≤ ${BUDGET.nestedTrunc}${one ? '' : `(欄:${[...new Set(nested)].join('、')})`}`)
        if (!one) failed++
      }
      // 對照組:真的滑進一格文字,同一個計數器必須數得到(數不到 = 上面的 0 不構成證據)
      const cell = page.locator('[data-datatable-rows] [data-column-id="title"] span.truncate').first()
      const base = await textCellReads(page)
      await cell.hover()
      await page.waitForTimeout(200) // 固定等待:滑進去之後的觀測窗本身(同上,不能用會讀寬度的 untilSettled)
      const hovered = (await textCellReads(page)) - base
      console.log(`${hovered > 0 ? '✓' : '✗'} ${short} S6 對照組(滑進一格文字):讀寬度 ${hovered} 次(必須 > 0)`)
      if (!(hovered > 0)) { failed++; controlBad++ }
    }
  }
  // ── S5 換行欄的表一次捲到底:列掛上才量到真高,內容比「寫捲軸位置那一刻」長,長完兩邊要再對齊 ──
  // 另開一個顯示傳統捲軸的瀏覽器:捲軸佔版面時舊寫法每次都差(6 趟 6 趟差 21px);預設把捲軸藏起來時要看時機,量不穩
  if (runs('cost')) {
    const classic = await launchBrowser({ ignoreDefaultArgs: ['--hide-scrollbars'] })
    const page = await classic.newPage({ viewport: { width: 1400, height: 800 } })
    const short = 'row-auto-height'
    let opened = true
    try {
      await openStory(page, `${BASE}/iframe.html?id=${encodeURIComponent(GROW_STORY)}&viewMode=story`, { waitFor: '[data-datatable-hscroll] [data-row-index]', settleFrames: SETTLE_FRAMES, notFound: server.notFound })
    } catch (error) {
      if (!(error instanceof StoryRenderInstrumentError)) throw error
      instrumentFailures.push(GROW_STORY); console.log(`✗ ${error.message}`); opened = false
    }
    if (opened) {
      const m = await page.evaluate(async () => {
        // 這一則有好幾張表,取捲得動的那一張
        const box = [...document.querySelectorAll('[data-datatable-hscroll]')].find((b) => b.scrollHeight - b.clientHeight > 200)
        const proxy = box?.closest('[role="table"], [role="grid"], [role="treegrid"]')?.querySelector('[data-datatable-vscroll-proxy]')
        if (!box || !proxy) return null
        const wait = (n) => new Promise((done) => { const f = () => (n-- > 0 ? requestAnimationFrame(f) : done()); f() })
        const before = box.scrollHeight
        box.scrollTop = 1e7; await wait(40)
        return { grew: box.scrollHeight - before, box: box.scrollTop, proxy: proxy.scrollTop }
      })
      if (!m || m.grew < 50 || m.box === 0) instrument(GROW_STORY, `:S5 一次捲到底:內容只長了 ${m?.grew}px(要 ≥ 50 才造得出「寫的時候還沒長好」)、捲到 ${m?.box}`)
      else {
        const lost = Math.abs(m.proxy - m.box); const ok = lost <= BUDGET.scrollLost
        console.log(`${ok ? '✓' : '✗'} ${short} S5 換行欄一次捲到底(內容邊捲邊長了 ${m.grew}px):內容在 ${m.box}、捲軸在 ${m.proxy}(差 ≤ ${BUDGET.scrollLost}px)`)
        if (!ok) failed++
      }
    }
    await classic.close()
  }
  // ── S4 停住時掛幾列、拖欄寬重畫幾列 ──
  if (runs('cost')) {
    const short = 'roadmap-all-in-one'
    let opened = true
    try {
      await openStory(page, `${BASE}/iframe.html?id=${encodeURIComponent(REST_STORY)}&viewMode=story`, { waitFor: '[data-datatable-hscroll] [data-row-index]', settleFrames: SETTLE_FRAMES, notFound: server.notFound })
    } catch (error) {
      if (!(error instanceof StoryRenderInstrumentError)) throw error
      instrumentFailures.push(REST_STORY); console.log(`✗ ${error.message}`); opened = false
    }
    if (opened) {
      const rest = (label, m) => {
        const ok = m.below <= BUDGET.restBuffer && m.above === 0
        if (!ok) failed++
        console.log(`${ok ? '✓' : '✗'} ${short} S4 ${label}:掛著 ${m.mounted} 列 = 看得到 ${m.visible} + 可視窗下方 ${m.below}(≤ ${BUDGET.restBuffer})+ 上方 ${m.above}(要 0)`)
      }
      const first = await mountedRows(page)
      if (first.visible < 5) instrument(REST_STORY, `:S4 看得到的列只有 ${first.visible} 列 —— 沒量到一屏`)
      else {
        rest('首次渲染停住', first)
        // 每一列自成一個堆疊層:一列裡的過場(勾選框變色)每個影格只重走那一列的繪製,不重走整條 lane
        const layers = await page.evaluate(() => {
          const rows = [...document.querySelectorAll('[data-datatable-rows] [data-row-index]')]
          return { rows: rows.length, flat: rows.filter((r) => getComputedStyle(r.closest('[data-datatable-panel] > *')).isolation !== 'isolate').length }
        })
        const layersOk = layers.rows > 0 && layers.flat === 0
        console.log(`${layersOk ? '✓' : '✗'} ${short} S4 每一列自成堆疊層:沒有自成一層的列段 ${layers.flat} / ${layers.rows}(要 0)`)
        if (!layersOk) failed++
        const sortHead = await page.evaluate(() => { const h = document.querySelectorAll('[data-datatable-hscroll] [role="columnheader"][aria-sort]')[0]; if (!h) return null; const b = h.getBoundingClientRect(); return { x: b.left + 24, y: b.top + b.height / 2 } })
        const order = () => page.evaluate(() => [...document.querySelectorAll('[data-datatable-hscroll] [role="columnheader"]')].map((h) => h.getAttribute('aria-sort')).join())
        const before = await order()
        if (sortHead) { await page.mouse.click(sortHead.x, sortHead.y); await untilSettled(page) }
        if (!sortHead || await order() === before) instrument(REST_STORY, ':S4 點了欄頭但排序沒變')
        else rest('排序換掉整批列之後停住', await mountedRows(page))
        // 對照組一:捲動過的表格兩側要有捲動用的緩衝(同一個計數器必須看得到;看不到 = 上面兩條的綠燈不構成證據,也代表捲動緩衝沒放寬)
        await page.evaluate(() => { document.querySelector('[data-datatable-hscroll]').scrollTop += 1200 }); await untilSettled(page)
        const wide = await mountedRows(page)
        const wideOk = Math.min(wide.above, wide.below) >= SCROLL_BUFFER - 2
        console.log(`${wideOk ? '✓' : '✗'} ${short} S4 對照組一(捲過之後):上方 ${wide.above} 列、下方 ${wide.below} 列(各要 ≥ ${SCROLL_BUFFER - 2} = 捲動用的緩衝)`)
        if (!wideOk) { failed++; controlBad++ }

        // 拖欄寬:左釘選欄與中段欄各拖一次(拖釘選欄時中段的可用寬每一步也跟著變,是另一條會讓整張表重畫的路)
        const targets = await page.evaluate(() => {
          const out = {}
          for (const h of document.querySelectorAll('[data-datatable-hscroll] [role="columnheader"][data-column-id]')) {
            const s = h.querySelector('[role="separator"][aria-valuenow]'); if (!s) continue
            const b = s.getBoundingClientRect(); const x = b.left + b.width / 2; const y = b.top + b.height / 2
            if (!(x > 0 && x < innerWidth - 80 && s.contains(document.elementFromPoint(x, y)))) continue
            const row = document.querySelector(`[data-datatable-hscroll] [data-row-index] > [data-column-id="${CSS.escape(h.getAttribute('data-column-id'))}"]`)
            const side = row?.closest('[data-datatable-panel]')?.getAttribute('data-datatable-panel')
            if (side) out[side] ??= h.getAttribute('data-column-id')
          }
          return out
        })
        if (!targets.left || !targets.center) instrument(REST_STORY, `:S4 找不到可以拖的左釘選欄與中段欄(${JSON.stringify(targets)})`)
        else for (const [name, id] of [['左釘選欄', targets.left], ['中段欄', targets.center]]) {
          const zero = () => page.evaluate(() => { window.__dtRowRenderStats = { fresh: 0, missIdx: {}, renders: 0 } })
          const read = () => page.evaluate(() => ({ fresh: window.__dtRowRenderStats.fresh, renders: window.__dtRowRenderStats.renders }))
          const at = await page.evaluate((c) => { const b = document.querySelector(`[data-datatable-hscroll] [role="columnheader"][data-column-id="${CSS.escape(c)}"] [role="separator"]`).getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 } }, id)
          const w0 = (await columnWidthGap(page, id)).head
          await page.mouse.move(at.x, at.y); await untilSettled(page); await page.mouse.down()
          await page.mouse.move(at.x + 1, at.y); await untilSettled(page)
          await zero()
          let off = 0; let cells = 0
          for (let i = 1; i <= DRAG_STEPS; i++) {
            await page.mouse.move(at.x + 1 + i * 5, at.y); await untilSettled(page, undefined, { frames: 2 })
            const g = await columnWidthGap(page, id); off += g.off; cells += g.cells
          }
          const during = await read(); const w1 = (await columnWidthGap(page, id)).head
          // 對照組二:把一格改成別的寬,對齊的計數器必須看得到(拖曳中的下一次重畫 / 放開會蓋回去)
          await page.evaluate((c) => { const el = document.querySelector(`[data-datatable-hscroll] [data-row-index] > [data-column-id="${CSS.escape(c)}"]`); el.style.width = '17px'; el.style.minWidth = '17px'; el.style.flex = 'none' }, id)
          const ctrlOff = (await columnWidthGap(page, id)).off
          await page.mouse.up(); await untilSettled(page)
          const after = await read()
          // 對照組三:鍵盤調一步照舊整張重畫,同一個計數器必須看得到
          await zero(); await page.evaluate((c) => document.querySelector(`[data-datatable-hscroll] [role="columnheader"][data-column-id="${CSS.escape(c)}"] [role="separator"]`).focus(), id)
          await page.keyboard.press('ArrowLeft'); await untilSettled(page)
          const key = await read()
          if (w1 - w0 < DRAG_STEPS * 5 - 2 || cells === 0) { instrument(REST_STORY, `:S4 拖${name} ${DRAG_STEPS} 步,欄寬 ${w0} → ${w1},量到 ${cells} 格 —— 沒拖到`); continue }
          const perStep = id === targets.left ? BUDGET.dragRunsPinned : BUDGET.dragRuns
          const freshOk = during.fresh <= BUDGET.dragFresh; const runOk = during.renders <= DRAG_STEPS * perStep; const offOk = off === 0
          for (const ok of [freshOk, runOk, offOk]) if (!ok) failed++
          console.log(`${freshOk ? '✓' : '✗'} ${short} S4 拖${name}寬 ${DRAG_STEPS} 步:拖曳中重算的列元素 ${during.fresh} ≤ ${BUDGET.dragFresh}(放開後補 ${after.fresh - during.fresh})`)
          console.log(`${runOk ? '✓' : '✗'} ${short} S4 拖${name}寬 ${DRAG_STEPS} 步:表格元件函式跑了 ${during.renders} 次 ≤ ${DRAG_STEPS * perStep}(每步 ${perStep} 次;再多就是量測值沒變的空跑)`)
          console.log(`${offOk ? '✓' : '✗'} ${short} S4 拖${name}寬 ${DRAG_STEPS} 步:每一步掛著的格都和欄頭同寬,不同寬的 ${off} 格(共比 ${cells} 格)`)
          const ctrlOk = ctrlOff > 0 && key.fresh > 0 && key.renders > 0
          console.log(`${ctrlOk ? '✓' : '✗'} ${short} S4 ${name}對照組二、三:改掉一格的寬數到 ${ctrlOff} 格不同寬(要 > 0);鍵盤調一步重算 ${key.fresh} 個列元素、函式跑 ${key.renders} 次(都要 > 0)`)
          if (!ctrlOk) { failed++; controlBad++ }
        }
      }
    }
  }
  // ── 1px 段儀器的三面對照組(2026-09-21,同一趟、同一個 page 跑完)──
  // 修的是兩件事,兩件都要證明:
  //  (A) 等穩態真的能吸收「暫態」,而固定 2 幀不能 —— 否則這次的假紅只是換個門檻再發作一次。
  //  (B) 追蹤全程開著,真的抓得到呼叫點 —— 9/18 那個診斷加了卻一次都沒產出過線索。
  // 重用同一個 page(sandbox 是 single-process,開第二個 page 會讓瀏覽器 SIGTRAP),
  // 因此驗的是 addInitScript 注入的**那一套真正的儀器**,不是複製品。
  // 用合成頁而不是 DataTable:合成頁能精準造出「先吵一陣然後安靜」與「一直吵」兩種訊號,
  // DataTable 造不出可控的暫態,拿它當對照組等於沒有對照組。
  if (runs('cost')) {
    // 合成頁是一份沒有腳本的靜態 HTML(不是 story):load 事件就是它完整可用的訊號
    await page.goto(`${probeServer.origin}/__gbcr-probe.html`, { waitUntil: 'load' })
    const control = await page.evaluate(async () => {
      const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
      const el = document.getElementById('t')
      const perFrameRate = async () => { const m = window.__gbcr; await frame(); return window.__gbcr - m }
      // 與正式量測同一套邏輯(settle → idle 基線 → 捲動窗口 → 相減),settle=false 用來重現舊前提
      // mode 'legacy' = 2026-09-21 之前的量法:等固定 2 幀,直接把 30 步捲動窗口的**總數**當判定值。
      // mode 'current' = 現在的量法:等穩態 → 量不捲動基線 → 量捲動窗口 → **相減**。
      // 兩種都要跑得出來,A 那一格才證明得了「舊法會假紅、新法不會」,而不是只證明新法今天是綠的。
      const measure = async (mode) => {
        let frames = 0
        if (mode === 'current') {
          let last = -1, same = 0
          for (; frames < 120; frames++) { const rate = await perFrameRate(); if (rate === last) { if (++same >= 3) break } else { same = 1; last = rate } }
          if (frames >= 120) return { unsettled: true }
        } else { await frame(); await frame() }
        let idle = 0
        window.__gbcrTrace = true
        if (mode === 'current') {
          window.__gbcr = 0; window.__gbcrBy = {}
          for (let i = 0; i < 30; i++) await frame()
          idle = window.__gbcr / 30
        }
        window.__gbcr = 0; window.__gbcrBy = {}
        for (let i = 0; i < 30; i++) { el.scrollTop += 1; await frame() }
        window.__gbcrTrace = false
        const scrolled = window.__gbcr / 30
        return { perStep: Math.max(0, scrolled - idle), idle, scrolled, callers: Object.entries(window.__gbcrBy).sort((a, b) => b[1] - a[1]).slice(0, 3), frames }
      }
      // (A) 暫態:接下來 20 幀每幀吵 30 次,然後徹底安靜 —— 模擬暖機那一跳的掛載副作用鏈
      const noisyTransient = () => { let n = 0; const tick = () => { if (n++ >= 20) return; for (let i = 0; i < 30; i++) document.body.getBoundingClientRect(); requestAnimationFrame(tick) }; requestAnimationFrame(tick) }
      noisyTransient(); const oldPremise = await measure('legacy')
      noisyTransient(); const withSettle = await measure('current')
      // (B) 真回歸:**捲動引發**的強制版面讀取(scroll 事件處理裡讀)—— 這才是這條閘要抓的東西
      window.syntheticScrollCaller = () => document.body.getBoundingClientRect()
      const onScroll = () => { for (let i = 0; i < 30; i++) window.syntheticScrollCaller() }
      el.addEventListener('scroll', onScroll)
      const regression = await measure('current')
      el.removeEventListener('scroll', onScroll)
      // (C) 與捲動無關的固定背景噪音:兩邊等量,相減歸零 → 不得誤報(否則閘會指控不存在的問題)
      let bg = true
      const bgTick = () => { if (!bg) return; for (let i = 0; i < 30; i++) document.body.getBoundingClientRect(); requestAnimationFrame(bgTick) }
      requestAnimationFrame(bgTick)
      const background = await measure('current')
      bg = false
      return { oldPremise, withSettle, regression, background }
    })
    const num = (x) => (typeof x === 'number' ? x : -1)
    const aOld = num(control.oldPremise?.perStep)
    const aNew = num(control.withSettle?.perStep)
    const bVal = num(control.regression?.perStep)
    const bNamed = (control.regression?.callers || []).some(([k]) => /syntheticScrollCaller/.test(k))
    const cVal = num(control.background?.perStep)
    const aOk = aOld > BUDGET.gbcrFine && aNew <= BUDGET.gbcrFine && !control.withSettle?.unsettled
    const bOk = bVal > BUDGET.gbcrFine && bNamed && !control.regression?.unsettled
    const cOk = cVal <= BUDGET.gbcrFine && !control.background?.unsettled
    console.log(`${aOk ? '✓' : '✗'} 1px 儀器對照組 A(掛載暫態):舊法「固定 2 幀 + 不相減」量到 ${aOld.toFixed(1)}/步(> ${BUDGET.gbcrFine} 就是假紅),等穩態量到 ${aNew.toFixed(1)}/步(用了 ${control.withSettle?.frames ?? '?'} 幀)`)
    console.log(`${bOk ? '✓' : '✗'} 1px 儀器對照組 B(捲動引發的真回歸):量到 ${bVal.toFixed(1)}/步(捲動 ${num(control.regression?.scrolled).toFixed(1)} − 不捲動 ${num(control.regression?.idle).toFixed(1)}),呼叫點指名 syntheticScrollCaller=${bNamed}`)
    console.log(`${cOk ? '✓' : '✗'} 1px 儀器對照組 C(與捲動無關的背景噪音):量到 ${cVal.toFixed(1)}/步(捲動 ${num(control.background?.scrolled).toFixed(1)} − 不捲動 ${num(control.background?.idle).toFixed(1)}),不得誤報`)
    // 對照組失敗同時計入 controlBad:--selftest 的判定是「預算 0 必紅 && 對照組沒壞」,
    // 若只加 failed,對照組壞掉反而讓 selftest 因 failed>0 而「通過」(2026-09-22 稽核抓到)。
    if (!aOk || !bOk || !cOk) { console.log('✗ 1px 段的儀器沒有通過三面對照 —— 它的綠燈不構成證據'); failed++; controlBad++ }
  }
} catch (error) {
  printNotFound()
  throw error
} finally {
  await browser?.close()
  await server.stop()
  await probeServer.stop()
  rmSync(probeDir, { recursive: true, force: true })
}
// 儀器失效優先於任何判定(兩種模式都是)
if (instrumentFailures.length) {
  console.log(`✗ 儀器失效:${instrumentFailures.length} 則 story 沒量到(${instrumentFailures.join('、')})—— 這一趟的預算判定${SELFTEST ? '與對照組結論' : ''}不成立,不是產品裁決`)
  printNotFound()
  process.exit(1)
}
if (SELFTEST) { const ok = failed > 0 && controlBad === 0 && controlSeen > 0; console.log(ok ? '✓ selftest:預算 0 時計數器讓閘變紅,且正向對照組(全選)有量到表頭與舊列 render' : `✗ selftest:${failed ? '' : '預算 0 仍綠;'}${controlBad ? '對照組沒量到;' : ''}${controlSeen ? '' : '沒有任何 story 跑到對照組'}`); if (!ok) printNotFound(); process.exit(ok ? 0 : 1) }
if (failed) printNotFound()
console.log(failed ? `✗ ${failed} 條超出捲動成本預算` : `✓ 捲動成本${PART ? `(${PART} 這一片)` : ':舊列不重繪、只建拆換進換出的列'}`)
process.exit(failed ? 1 : 0)
