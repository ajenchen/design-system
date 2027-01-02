#!/usr/bin/env node
// @font-independent: Range 只取框裡第一行字的上緣,行高是樣式給的、字框矮的已補回半個行距;字多寬不影響上緣,換字型最多差 1px(容許的範圍內),不依賴中文字寬(BL-276)
/**
 * @implements packages/design-system/src/tokens/layoutSpace/layoutSpace.spec.md#規則 4 「容器底邊這一段跟規則 2 的頂部一樣,同一段距離只由一層給:容器給內距,元件不再加外距去推容器」
 * @implements packages/design-system/src/components/Dialog/dialog.spec.md#Layout 「- **Body 垂直 padding**:由容器自己給,本規格不寫值 —— DialogBody 宣告 `data-layout-body="fill"`(對話框擋住頁面 = `../../tokens/layoutSpace/layoutSpace.spec.md` 規則 4 第 1 列那種容器):上依第一個東西、底依最後一個東西,值只住規則 4 表(本規格不重述;有沒有 footer 都是第 1 列 —— 沒有 footer 的對話框維持 48 = user 2026-11-27 T7 甲,出處在規則 4 表後;有完整外框的表格靠邊緣標記 `data-layout-region="bounded"`,DataTable 已帶;最後是撐滿剩下高度的欄位(Textarea `height="fill"`、產品控件呼叫 `useFieldFillHeight`)時底給 `loose`、不收尾,Field 根自己帶記號 `data-field-fill`(0.1.0-beta.168 BL-775);實作 `layoutSpace.css`)。」
 * @implements packages/design-system/src/tokens/layoutSpace/layoutSpace.spec.md#總原則:一段話 + 五條 「其餘的底照 ③ 不收尾:表格區(有框的表格與它的控件列 —— 整頁尺度、沒有 footer 也 `tight`)、清單、條目串、垂直置中的狀態、撐滿剩下高度的欄位(`loose`,③ 第 2 條),以及貼內容的小容器沒有 footer 的那一邊。」
 * @implements packages/design-system/src/tokens/layoutSpace/layoutSpace.spec.md#總原則:一段話 + 五條 「**撐滿剩下高度的欄位**是唯一一格只看底的:它是最後一個時,框(含框下的說明 / 錯誤 / 字數)本身就撐到底,底那一邊跟左右一樣 `loose`(④ 不收尾);頂與欄位間距照舊(它仍是控件,在最前面時頂照第 1 條)。」
 * @implements packages/design-system/src/tokens/layoutSpace/layoutSpace.spec.md#總原則:一段話 + 五條 「**但最上面是文字、內容靠上對齊時,上方預設建議 `tight`**」
 * @implements packages/design-system/src/tokens/layoutSpace/layoutSpace.spec.md#規則 4:底部 — 拆兩個 distinct 概念 「撐滿剩下高度的欄位由 Field 根自己帶 `data-field-fill`(不是邊緣標記,理由與三種情況見「元件角色」最後一段;BL-775)。」
 * @implements packages/design-system/src/tokens/layoutSpace/layoutSpace.spec.md#判斷 3 題(scope-relative) 「**撐滿剩下高度的欄位的記號**(0.1.0-beta.168 BL-775)【AI 推導,工程落地】:同一個理由(欄位是控件、不是 region)不寫 `data-layout-region`,改由 Field 的根在控件登記撐滿時自己帶 `data-field-fill`(`../../components/Field/field.tsx`;登記入口只有一個 —— 公開的 `useFieldFillHeight`,`../../components/Field/field-context.ts`),登記同時讓 Field 長高與帶記號,不會只做一半。」
 * @implements packages/design-system/src/tokens/layoutSpace/layoutSpace.spec.md#範例 5:Dialog body 最後 field → body 底 「DialogBody 是「擋住頁面」的容器(`data-layout-body="fill"`),最後是一般元素時容器自己給 48 —— 是此規則的實作,非 Dialog 例外;最後換成有框的表格時同一個容器給 `loose`(第 2 列);最後的欄位撐滿剩下高度時(Textarea `height="fill"`、產品控件呼叫 `useFieldFillHeight`)也給 `loose`(總原則 ④ 不收尾,BL-775)」
 * @implements packages/design-system/src/tokens/layoutSpace/layoutSpace.spec.md#規則 4 「第 1 列(**結論留白**)= ④ 收尾 —— 讀得完的內容最後是一般元素、容器是整頁尺度或後面接 footer → `bottom`」
 * @implements packages/design-system/src/tokens/layoutSpace/layoutSpace.spec.md#規則 4 「第 2 列(**Spatial 邊界**)= ③ 第 2 條「一整塊」(bounded region → 容器底)」
 * @implements packages/design-system/src/tokens/layoutSpace/layoutSpace.spec.md#規則 4 「第 3 列(**Spatial 邊界**)= ③ 第 6 條「自帶上下內距的清單」(unbounded region → 容器底)」
 * @implements packages/design-system/src/tokens/layoutSpace/layoutSpace.spec.md#規則 4 「第 4 列(**Spatial 邊界,上下對稱**)= ③ 第 1 條預設與第 5 條(貼內容的小容器後面沒有 footer、內容直接碰到它自己的框:看得見框的欄位 / 按鈕 `loose`,其餘與頂部同值」
 * @gate-contract
 *   保證: 建置好的 Storybook 裡全部 story 逐則開、不抽樣,下面這些入口看得到的每一個會給上下內距的容器:開頁就看得到的;
 *         story 根節點裡每個 aria-haspopup="dialog" 觸發點點開之後的;每個一般按鈕(button / role=button,同一則裡字一樣的只點第一個,
 *         hover 才顯示的也點)與每個 aria-haspopup="menu" 選單的每個項目點了之後新出現的(新的 role=dialog 或新容器)。
 *         **量不到(照實寫,不是「全部」)**:滑過才開的浮層、右鍵選單、子選單、收起來的分頁 / 摺疊區裡(DOM 不在)的入口、浮層裡再點開的第二層、
 *         連結(a[href])與非按鈕元素(整列可點的 tr / div)打開的浮層、aria-haspopup="menu" 觸發點本身左鍵打開的東西(只開它的選單,左鍵不開就試右鍵);
 *         同一則裡打開的東西容器長得一樣(宣告 + 最後一個子元素相同)只量第一個(月曆每一天開同一個對話框)(2026-11-17 A102 審查 MF1:只點 aria-haspopup="dialog" 時,
 *         Empty「建立任務」、TreeView「重新命名」、DataTable 列動作的對話框都量不到、也不報)。這些容器
 *         「最後一個東西 → 容器底」照 packages/design-system/src/tokens/layoutSpace/layoutSpace.spec.md 規則 4 ——
 *         bounded region(一整塊:有完整外框的表格 / 卡片 / 面板,或格子 —— 總原則 ③ 第 2 條)→ loose;unbounded region(無框、清單自帶上下內距)→ 0;
 *         element:容器擋住頁面或高度撐滿 → bottom(48);不擋頁面、高度貼內容(含被上限卡住在捲 / 高度寫死)→ 後面接 footer = bottom(48)、
 *         沒有 footer 時看得見框的欄位 / 按鈕 = loose、其餘(文字 / 勾選列)與頂部同值(2026-11-27 user 定 T6 乙 / T4;「後面接 footer」與
 *         「看得見框的控件」判法住 header-first-gap 的 pageKit footerAfter / framedControl,姊妹閘 header-content-sides 同一份)。
 *         「一串」的「加一筆」那一排(data-panel-add-row)裡的有框按鈕不算看得見框的控件(總原則 ③ 第 3 條:那一排算一筆,底照一串);
 *         對照組 = 修前那一版沒有這一條時 header-content-sides 的 datatable-filter-panel 紅「應 16 / 24…T4」(2026-11-27 實跑)。
 *         頂另多一格(T4 上半):貼內容的容器沒有標頭、第一個是看得見框的欄位 / 按鈕 → 上內距 loose(容器上內距沒被 consumer 覆寫時才判)。
 *         T4 上下兩格 0.1.0-beta.160 起由容器自判(BL-082 C2 / C3,layoutSpace.css bottom- / top-framed-control):看得見框的控件由外框的 cva 帶
 *         class framed-control(欄位外框 edit / readonly / disabled、按鈕 primary / secondary / tertiary);閘把標記也算進「看得見框的控件」(DOM 判法照舊,
 *         兩者取聯集 —— Select 的外框裡沒有 input,DOM 判法認不出),**但不信任標記本身(M37)**:用到的標記必須真的看得見框(邊框 ≥ 3 邊 / 自己的底色 / 陰影),
 *         否則紅「標記不實」;DOM 認得出、卻沒有標記 → 值不對時另點名缺標記。量最後一個東西時,有標記就量標記那一層的外框(同 region)。
 *         md / lg 兩種密度各量一次。對照組:--selftest 判定表 cells2 / T4 上半 / 控件標記各格;真建置 ν(三段範例 hug + footer 現況 48 綠、容器不看 footer 紅)、
 *         ξ(三段範例拿掉標頭與 footer、把 footer 裡 DS 的兩顆有框按鈕〔tertiary / primary〕搬到主體頭尾 → 容器自判頂底 loose、綠;
 *         同一頁拿掉兩顆按鈕的 framed-control 標記(= 修前 / 缺標記)→ 照舊 tight、頂底都紅「應 loose」)。
 *   撐滿剩下高度的欄位(0.1.0-beta.168 BL-775;layoutSpace.spec.md 總原則 ④ 不收尾清單 + ③ 第 2 條,layoutSpace.css bottom-fill-field):最後一個東西往上到容器之間
 *         的 Field 根帶 data-field-fill → 角色 fill-field、量 Field 根的外框(框下的說明 / 錯誤 / 字數算同一塊)、底 = loose(撐滿、貼內容、接不接 footer 都一樣;頂不受影響)。
 *         記號不信任(M37):帶記號的欄位要真的撐到容器內容的底(fillGap = 容器內緣底 − 內容的底 ≤ 0.5),否則紅「記號不實」;量不到 = 儀器失效。
 *         對照組:--selftest 判定表 fill-field 四格兩面(底 loose 綠、48 紅)、沒有記號的一般欄位照舊 48、欄位下面還空 30px 紅「記號不實」;
 *         真頁面的兩面對照在 textarea-fill-height-invariant F7 / F8 / F9 與破法 N8 / N9。
 *   量畫面判清單 / 一串同樣的條目(2026-11-28 A1;user「所以一定要透過標記才能判斷出來？用看的判斷不出來…」「你確保你真的能夠正確判斷出來就好」):
 *         判法先後照規格 —— 清單 → 0、格子(標 bounded 的那一層裡兩格以上並排的有框格子,pageKit gridOf)→ loose、一串 → 預設 tight、不比縫窄(頂 = 底;
 *         撐滿 / 擋住頁面的容器也一樣,BL-082 ③ 2026-12-04 前只管不撐滿的)、自己有外框的一塊 → loose(總原則 ③ 第 4 條判的順序,2026-12-05 改寫),
 *         之後才輪到上面那幾列(48 / loose / 與頂部同值);
 *         沒有邊緣標記、沒有例外登記的容器,從畫面量最後一塊(probeContainer 的 tailRun → visualRole):列貼列 + 每列自帶上下內距 + 貼齊容器左右 = 清單;
 *         同結構同高、等距、筆距 = tight / loose、每筆有框或帶只放圖示的動作鈕(尾端「加一筆」同筆距算最後一筆)= 一串條目;列裡有看得見的 label
 *         (表單欄位 / 設定列 / 勾選群組的選項;列本身是 <label> 也算)不算,開關 / 勾選 / 單選鈕不算「只放圖示的動作鈕」(BL-082 ③)。量到「像清單 / 條目卻沒走那條規則」→ 紅(沒標記的清單另點名缺標記)。
 *         守門列 GUARDS:已定義的情境(DataTable 篩選面板、欄位顯示面板、+N 清單、AI 面板決策卡、Coachmark、Popover 設計原則「進階篩選」「欄位顯示」(2026-11-29 起只剩 Popover 版)、
 *         Popover 設計規格「元件檢閱器」的依狀態篩選;每列的出處分清楚哪一句是 user 原話、哪一句是規格 / 協調者判)
 *         頂 / 底的值固定,值一變就紅、範例換了對不到也紅。--compare=<json>:同一次量測裡新舊判法(judgeRow legacy)一起算、寫出判得不同的每一筆。
 *         對照組:--selftest 判定表 visualRole 13 格 + 判定 / 守門列;真建置 ο(Command 清單拿掉標記仍認得出、紅「應 0…缺標記」;再拿掉 role 照樣認得出,舊判法認不出、當一般元素要 48)、
 *         π(手寫三筆「檔名 + 移除鈕」+ footer → 紅,舊判法綠;底改筆距 → 綠)、ρ(三個表單欄位 + footer、勾選群組 → 不誤判、綠)、
 *         σ(並存對話框傳 maskContainer:遮罩兩段 —— 跟本體同一層那段是兄弟節點、宿主那段在畫布 → 認得出擋住頁面、fill 綠;
 *         只剩宿主那段(不是兄弟節點,走「蓋住對話框整個盒子」那一支)→ 仍認得出、綠;拿掉遮罩 → 量成 hug、紅;2026-11-29)、
 *         σm(一般對話框:遮罩吃指標、body 可點 → 認得出擋住頁面、fill 綠;遮罩不吃指標 → hug 紅;2026-12-16)、
 *         χ(同一個複合控件的兩個觸發點共用一個浮層:DatePicker.Range 浮層開著時點另一端 → 只換作用端、記成共用、不紅;
 *         把那一端包一層 span(不是兄弟)或吞掉按下(沒換到作用端)→ 仍 INSTRUMENT-FAIL;2026-12-01,取代例外檔 triggers 的 datepicker-range-already-open)。
 *   為什麼不用清單(2026-11-17,A102):header-content-sides-invariant.mjs 只量登記的 28 處;A18(35508c15)新增的
 *         「大檔位:對話框裡放表格」不在清單,底 48(應 16 / 24)在同一份建置上舊閘是綠的。清單的維護成本(行號)有人付,
 *         「涵蓋新範例」沒有任何東西逼人付。這支改成從 DOM 找容器:
 *           (a) 所有 [data-layout-body](容器自判的正門:tokens/layoutSpace/layoutSpace.css);
 *           (b) DS 的 body 標記(SurfaceBody / DialogBody / SheetBody 外殼 / role=log)裡沒有 (a) 的;
 *           (c) chrome 標頭(<header> / SurfaceHeader)的下一塊(header-first-gap 的 pageKit.findBody)—— consumer 自己寫內距的容器;
 *               下一塊本身是字(p / span / 標題 …)、本身也是標頭(疊著的另一列 chrome,2026-12-04 BL-183)、裡面還有別的標頭(版面外層)、
 *               或它之後同層還有 (a)(b) 的容器(那一塊是搜尋列之類的 chrome)不算。
 *         容器裡又有容器 = 版面外層,不判(判裡面那個)。
 *   框頂(2026-12-29;總原則 ③ 第 1 條「最上面是文字、內容靠上對齊時,上方預設建議 tight」):上面 (a)(b)(c) 都要有宣告或標頭才收,手寫上內距的框
 *         (卡片 / 示範框 / 浮層 / 右側面板,例:虛線框裡第一個是欄位標籤)一個都不在內,所以上方寫成 loose 一直是綠的。另由 auditTextTops 找
 *         「自己有框、最上面是靠上的文字、那段上內距由一層給」的框,上內距 > tight 就紅。每一輪量測都跑(開頁、點開之後);
 *         全部範例量標準密度,寬鬆密度只有本來就有容器的範例順便量(同一個變數,標準密度抓得到寫死 16 與寫成 loose)。
 *         不收(各有規格或不是這條):最上面是欄位 / 按鈕 / 勾選列 / 圖示、清單 / 表格 / 選單 / 分頁 / 標頭、對話、垂直置中、列自己帶上下內距。
 *         **量不到**:框裡先有標頭或整條橫幅、下面那一段文字的上內距(要宣告 data-layout-body 才判);打開之後沒有 role=dialog 也不在 Radix 浮層包層裡的東西。
 *   觸發點按它「自己的表面」(lib/launch-browser.mjs ownSurfacePosition),不按正中央 —— 正中央可能是欄位裡的 Tag 移除鈕(A103)。
 *   判法(全部從既有的閘 import,判法只有一個住所 —— M17):頁面量具 = header-first-gap-invariant.mjs 的 pageKit(只多兩條:絕對定位的
 *         role=progressbar 算內容,pageKit 其餘絕對定位照舊當裝飾略過 —— FileItem 精簡列的進度條疊在列的下內距裡,A104;
 *         SurfaceHeader 的分隔線被拿掉、容器之後沒有別的一塊時,頂從標頭內容的底量 —— layoutSpace.spec.md 規則 2「量法三點」(2),Calendar「+N」清單);
 *         最後一個東西的角色 = classifyFirst(有框 → bounded、無框清單自帶 py → unbounded、其餘 element);容器種類 = header-content-sides 的 classifyBox
 *         (modal / 撐滿 / 貼內容 / 被上限卡住 / 高度寫死;本檔另帶 viewportTall:看得見的那一塊高 = 視窗高、內容加高不長 = 撐滿 ——
 *         h-screen 的頁面內容剛好填滿時沒有空白也不捲,修前會被判貼內容,2026-11-29 BL-073 實跑抓到);期望值 = 同檔 bottomWant。本檔多三件事:
 *         ① 元件根部的邊緣標記 data-layout-region="bounded|unbounded" 優先於 DOM 判法(Sidebar 的 py 在群組那一層,DOM 分不出;舊閘 NOT_COVERED),
 *            但**閘不信任標記本身(M37)**:每一個看得見的標記另驗 —— bounded 必須真的有框;unbounded 必須無框、第一 / 最後一列離它的上 / 下緣 > 0。
 *         ② 容器宣告的種類(data-layout-body="fill" | "hug")必須等於 DOM 量到的:宣告 fill 卻量成貼內容、宣告 hug 卻量成撐滿 → 紅
 *            (CSS 依宣告給 element 的值,宣告錯了值就錯)。容器在捲動區(ScrollArea viewport)裡時,種類量捲動區那一層(看得見的那一塊)。
 *         ③ 設定列 / 選項列(<label> 裡有勾選 / 開關 / 單選)量列的外框:列的上下內距是元件自己的(switch.tsx fieldRowPaddingY),
 *            跟按鈕量外框同一個道理(header-content-sides 的 asBox)。修前全站掃描把它量成空白(Dialog「通知設定」底 53.5 / 應 48)。
 *   例外:scripts/data/layout-body-edges-exceptions.json(只准變少;整筆比,見 judgeLedgerGrowth)。structural = 不套規則 4 的結構分區 / 置中狀態
 *         (對到的容器不比底;對到的邊緣標記區不驗 ① 的標記實不實 —— 2026-12-04 BL-182:貼邊行事曆的時間格 / 議程是標 unbounded 的結構分區,
 *         不是自帶上下內距的清單,user 定案維持現狀;只有 structural 會蓋 ①,exceptions / pending 不會);exceptions = 有規格依據、改用別的值;
 *         pending = 量到的現況違規、照規則修畫面會變、等 user 看過(寫 measured / want / visualChange);triggers = 點了不開 role=dialog 的觸發點。
 *         每一筆對不到任何容器(完整跑)= 過期 → 紅。**只准變少**:對照 main 的分岔點(git merge-base)與 HEAD,**每一個**有這個檔的基準都要過 ——
 *         新出現的 key、或同一個 key 整筆有任何改寫(放寬 stories / container / trigger、換種類…;只把 stories 縮成子集不算)一律紅,
 *         除非那一筆帶**新的** userQuote(user 逐字;短句另在 source 附原題全文與訊息編號)+ quoteDate —— AI 不能自己加或放寬例外。基準都沒有這個檔 = 第一次登記,不限。
 *   紅: (exit 1)任一容器 × 密度底距與期望值差 > 0.5px;標記與 DOM 對不上;宣告的容器種類與量到的不符;例外過期;新例外沒有 user 原話;
 *         頂(2026-11-27 H4,layoutSpace.spec.md 規則 2 開頭「頂部也由容器自己判」;只看宣告了 data-layout-body、上內距沒被 consumer 覆寫的容器):
 *         第一個東西標 unbounded → 清單外框離容器內緣 > 0.5px 紅;第一個標 bounded → 容器上內距 ≠ loose 紅(BL-082 C1,2026-12-04);第一個是一般元素 → 容器上內距 ≠ tight 紅(沒標記的清單不判)。
 *         對照 --selftest λ:Dialog「長內容:開啟狀態」釘回修前的頂(tight)必紅「應 0」;ψ:AgentPanel「入口鈕」主內容區(第一個是有框的表格)現況頂 loose 綠、釘回 tight 紅「應 loose」。
 *         貼內容(hug)的底「與頂部同值」比的是容器給一般元素的頂(tight):第一個是 unbounded 清單時量到的頂是 0、不拿它當期望值(規格核對 D);
 *         對照 --selftest μ:SurfaceBody 夾具第一個插 unbounded 清單、最後是一般元素 → 底 tight 綠;底改回讀頂部變數 → 底 0、紅。第一個是 bounded 時同理(頂 loose 不當期望值)。
 *   儀器失效(exit 2,印 INSTRUMENT-FAIL;不是產品裁決,也不算通過): 建置沒有 story、任一則開不起來、觸發點點了沒有出現 role=dialog 又沒登記、
 *         一般按鈕 / 選單項目重開之後點不到或點了頁面不見了、選單觸發點點了沒出現 role=menu(都沒登記時)、一則的按鈕 + 選單觸發點超過 CLICK_CAP、
 *         量不到底 / 頂 / token / 容器種類、第一個內容沒捲在最上面、兩種密度在頁面根讀到同一個 loose、完整跑時一個容器都沒量到、
 *         靠觸發點才量到的容器 0 個(那一步沒在起作用)、算不出 main 的分岔點。
 *         **開不起來重開一次**(measureWithRetry,2026-11-17):一則 × 一密度遇到瀏覽器掛掉 / 開不起來 / 錯誤頁(含 play 斷言失敗)/ 動畫沒跑完,
 *         關掉瀏覽器重開、同一則只重試一次,第二次仍失敗才判上面那條;重試一律印出來。數量上限(重開也一樣)與量具自己的程式錯不重試。判定標準不動。
 *   綠: 全部 story 量完,上面每一條都沒有。只等被量的東西本身與動畫跑完,不睡固定時間;重複跑恆等。
 *   --selftest: (a) 判定表(不開瀏覽器):bounded / unbounded / element × fill / hug / capped / pinned 每格該綠、該紅各一;標記與 DOM 對不上兩種;
 *         框頂 tight 綠 / loose 紅 / 讀不到 = 儀器失效;宣告種類不符兩種;例外 / structural / pending(未修、已修好要刪)/ 觸發點登記 / 過期 / 新例外沒有 userQuote / 有 userQuote / 分岔點沒有檔;
 *         整筆比:同一個 key 放寬 stories + container、trigger 改 "*"、換種類、沿用舊原話放寬 → 紅;一字不改 / stories 縮成子集 / 刪掉 / 帶新原話 → 不紅;
 *         分岔點沒有、只有 HEAD 有的新 key → 紅;
 *         儀器失效五種;開不起來重開一次(第一次錯誤頁、第二次開得起來 → 綠;兩次都錯誤頁 → INSTRUMENT-FAIL;瀏覽器掛掉一次 → 綠;數量上限 / 程式錯不重試)。(b) 真建置(Dialog「大檔位:對話框裡放表格」,點開才看得到):現況綠(底 = loose);
 *         δ 不點觸發點 → 那個容器不在結果裡(證明點開這一步必要);γ 拿掉表格外框的 data-layout-region → 紅、底 48、訊息點名「缺標記」;
 *         β 注入一行 CSS 讓容器不再自判(底一律 bottom)→ 同一格紅;另 SurfaceBody 三段範例(hug)紅「與頂部同值」;
 *         ε 一般按鈕 / 選單項目打開的對話框(Empty「建立任務」、DataTable 列動作「編輯」與「更多操作 → 刪除」)量得到;
 *         同一則不點(triggers:false)就量不到;
 *         ζ 觸發點按「自己的表面」(DataTable 篩選面板寬鬆密度「類別 篩選值」,欄位裡有 Tag 移除鈕)全打得開,對照組直接按那顆移除鈕 → 打不開(A103);
 *           找不到移除鈕 = 儀器失效(2026-12-26 前對照組按正中央,靠「正中央剛好是移除鈕」;欄位重新分寬後不再是,對照組就失效);
 *         η 絕對定位的進度條算最後一個內容(FileItem 上傳管理面板精簡列:底 = 頂),對照組藏起進度條 → 量到說明字、紅(A104);
 *         θ 標頭的分隔線被元件規格拿掉(Calendar「+N」清單)→ 頂從標頭內容的底量(layoutSpace.spec.md 規則 2「量法三點」(2))、頂 = 底、綠;
 *           對照組畫回分隔線 → 改量標頭外框、紅「與頂部同值」;決策卡(body 後面還有一樣拿掉線的 footer)照舊量標頭外框、綠;
 *         ι 就地編輯的框(InlineEdit 根 data-field-reading)算一個欄位、量框外框(Calendar 事件詳情,最後一欄是就地編輯):頂 = 底 = loose、綠;
 *           對照組拿掉 data-field-reading → 量到框裡的 Tag / 字、紅(field.spec.md「閱讀情境」表「就地編輯的框」;2026-11-26);
 *         κ Calendar 格子區的邊緣標記(calendar.spec.md「外殼」;2026-11-26,2026-11-27 起框與標記只在格子區、根節點沒有標記 → 容器穿過根節點這一層看到它):
 *           範例外層改成 data-layout-body="fill" 的容器、月曆是最後一塊
 *           → 標記 bounded、底 = loose、綠(月曆根節點沒有標記時這一格就紅);對照組拿掉標記 → 底 48、紅「應 loose…缺標記」;
 *         υ 容器自判的穿層上限(2026-11-29 BL-037):test-only「容器自判:分頁裡的表格(穿三層包層)」底 = loose、多包一層(四層)仍綠;
 *           包到五層(超過產生器 WRAPPER_DEPTH)→ 底 48、紅;把底 bounded 規則換回修前兩層版本 → 原樣本底 48、紅;
 *         φ 有框區塊自己的控件列(2026-11-29 BL-081,user 定甲;2026-12-03 BL-082 加整頁尺度沒有 footer 一則 = AgentPanel「入口鈕」主內容區):
 *           test-only「對話框 / 浮層裡帶分頁的表格 + footer」(fill / hug 各一)→ 分頁列標 control-row、
 *           底 = tight;刪掉 layoutSpace.css 的 control-row 規則 → 底 48、紅「應 tight」;連標記也拿掉(修前整包)→ 底 48(閘認 control-row 只看標記);
 *         框外(2026-12-28):只畫到標頭的示意框(Breadcrumb「尺寸對照表」)→ 隔壁那一格不當成它的內容區、不紅;對照組換回不看框的找法 → 紅「底 = 0px」;
 *           真的對話框(CONTROL_STORY)內容區底部留白弄成 0 → 照樣紅「底 = 0px」;
 *         ψ 頂第一塊是有框的一塊(BL-082 C1):AgentPanel「入口鈕」主內容區(fill、第一個是有框的表格、不寫上內距)→ 頂 loose、綠;--layout-body-start 釘回 tight(修前)→ 紅「應 loose」;
 *         ω 撐滿容器裡的一串條目(BL-082 ③):Dialog「主體放清單」的「通知設定」(三列設定開關、筆距 loose)→ 不認成條目串、照一般元素 48、綠;
 *           同一份量測改用修前判法(開關算動作鈕、列本身的 <label> 不算)→ 認成條目串、紅「應 loose」;撐滿的對話框主體換成三筆「檔名 + 移除鈕」→ 紅「一串同樣的條目…應 tight」,
 *           修前判法(撐滿的不管條目串)→ 綠;底改成筆距 → 綠;
 *         β2 點了只換畫面也量得到換出來的分區(自帶夾具:一顆鈕換掉下面那一塊,沒有打開浮層);對照組不量換出來的 → 登記對不到、判過期;
 *           換出來的列貼邊、或貼著 1px 分隔線 → 紅「第一列離上緣 0px」(分隔線不算清單自己的留白);線之外自己留 8 → 綠;
 *         標記造假兩種(Sidebar 群組改標 bounded、表格外框改標 unbounded)→ 標記檢查紅;表格的外框線由最上層四條細邊畫(`.dtFrameEdge`),另量那一圈,線寬設 0 → 量不到、不紅。
 *   分片(--shard=i/n,i 從 0 起;CI 分幾格看 ci.yml 的 matrix):story id 依字碼穩定排序後取模。每片照常判(量測、標記、0 個容器 / 0 則 story = 儀器失效);
 *         例外帳「只准變少」與 --selftest 只在第 0 片做(--selftest 帶非 0 片直接略過、印出來);過期:整筆對到的 story 都在這一片的由這一片判,
 *         跨片的由第 0 片到別片的 story 逐則補量(md、lg,對到就停)判,stories 是 * 的跨片登記分片時不判過期(不分片的完整跑才判,印出來)。
 *   用法: node scripts/gates/browser/layout-body-edges-invariant.mjs [--static=<storybook-static>] [--concurrency=4] [--limit=N] [--only=<id,id>] [--shard=i/n] [--dump=<json>] [--selftest]
 *         --static 指定建置時不跑新鮮度守衛;--limit / --only 不判過期、總量下限與只准變少(不讀 git —— meta-test 在拋棄式快照裡用 --limit=60)。
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { PNG } from 'pngjs'
import { readServedStorybookIndex, startA11yStaticServer } from '../../lib/a11y-static-server.mjs'
import { isDirectRun } from '../../lib/direct-run.mjs'
import { createGitPathReader } from '../../lib/git-path-at-rev.mjs'
import {
  closeBrowserBetweenRounds, INSTRUMENT_FAIL_MARKER, launchBrowser, launchBrowserOrSkip, openStory, ownSurfacePosition, requireFreshStorybookBuild, requireStorybookBuild, settleAfterInteraction, StoryRenderInstrumentError,
} from '../../lib/launch-browser.mjs'
import { printSelftestLine } from '../../lib/gate-selftest-meta.mjs'
import { shortQuoteRefProblem } from '../../lib/user-verbatim.mjs'
import { classifyFirst, installPageKit } from './header-first-gap-invariant.mjs'
import { bottomWant, classifyBox, FOLLOW_STEP } from './header-content-sides-invariant.mjs'
import { edgeRule } from '../static/gen-layout-space-edge-selectors.mjs'

const GATE_NAME = 'layout-body-edges'
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..')
const ARGS = process.argv.slice(2)
const argValue = (name) => ARGS.find((a) => a.startsWith(`${name}=`))?.slice(name.length + 1) ?? null
const SELFTEST = ARGS.includes('--selftest')
const STATIC_ARG = argValue('--static')
const STATIC = path.resolve(STATIC_ARG ?? path.join(REPO, 'storybook-static'))
const LIMIT = Number(argValue('--limit') ?? 0) || 0
const ONLY = argValue('--only')?.split(',').filter(Boolean) ?? null
const CONCURRENCY = Math.max(1, Number(argValue('--concurrency') ?? 4) || 4)
const DUMP = argValue('--dump')
/** --compare=<json>:同一次量測裡新舊判法(judgeRow legacy / 現行)一起算,寫出判得不同的每一筆(2026-11-28 A1 驗收 ③;不另跑一趟) */
const COMPARE = argValue('--compare')
const SHARD_ARG = argValue('--shard')
const MAIN_REF = process.env.LAYOUT_BODY_EDGES_MAIN_REF ?? 'origin/main'
export const EXCEPTIONS_PATH = 'scripts/data/layout-body-edges-exceptions.json'
const TOL = 0.5
const DENSITIES = ['md', 'lg']
/** control-row(2026-11-29 BL-081;2026-12-03 BL-082):有框區塊自己的控件列(DataTable 分頁列),只認邊緣標記、不從 DOM 推;是最後一塊 → tight(接不接 footer 都一樣) */
/** fill-field(2026-12-20 BL-775):撐滿剩下高度的欄位,只認 Field 根的 data-field-fill(不是 data-layout-region,欄位是控件);是最後一個 → loose、不收尾(總原則 ④) */
const ROLES = ['bounded', 'unbounded', 'control-row', 'fill-field', 'element']
const VIEWPORT = { width: 1280, height: 900 }
/** 一則 story 最多點幾個觸發點(2026-11-17 全站實量:最多的一則用到 11 個)。超過 → 儀器失效(不默默只量前面幾個)。 */
// @value-source: governance/planning/2026-12-07-threshold-source-measurements.md 「上限 16 個,超過就報儀器失效,不會默默少量(倍數是 AI 推導)」
const TRIGGER_CAP = 16
/**
 * 頁面端:觸發點超過上限時才問(上限不變、沒超過的一個都不少點)。月曆每一天都是觸發點,一頁一年 = 365 個,開的是同一種清單,
 * 逐一重開頁面點不完。只有這種能挑代表:role=grid 裡、`td[data-day]` 裡唯一的那顆日期鈕、每一顆 class 都一樣(同一個元件),而且那張 grid 裡的觸發點全都是這種
 *(混進別的 → 這張 grid 不挑,照數量紅)。扣掉它們,其餘仍要 ≤ 上限。代表 = 第一天、最後一天、今天、第一個有標記的日子、
 * 第一個沒有標記的日子(清單與空狀態兩種內容)。回 { days, picks: 要點的序號(含其餘觸發點), rest },不能挑 = null。
 */
export const repeatedDaysInPage = (sel) => {
  const all = [...document.querySelectorAll(sel)].filter((el) => { const r = el.getBoundingClientRect(); return r.width > 1 && r.height > 1 })
  const inCell = (el) => el.tagName === 'BUTTON' && el.parentElement?.matches('[role="grid"] td[data-day]') === true && el.parentElement.childElementCount === 1
  const kind = all.find(inCell)?.className
  const isDay = (el) => inCell(el) && el.className === kind
  const gridOf = (el) => el.closest('[role="grid"]')
  const mixed = new Set(all.filter((el) => gridOf(el) && !isDay(el)).map(gridOf))
  const days = all.filter((el) => isDay(el) && gridOf(el) && !mixed.has(gridOf(el)))
  if (!days.length) return null
  const marked = (el) => el.parentElement.classList.contains('day-marked')
  const reps = new Set([days[0], days.at(-1), days.find((el) => el.parentElement.matches('[data-today]')), days.find(marked), days.find((el) => !marked(el))].filter(Boolean))
  const inDays = new Set(days)
  return { days: days.length, rest: all.length - days.length, picks: all.flatMap((el, i) => (!inDays.has(el) || reps.has(el) ? [i] : [])), reps: [...reps].map((el) => all.indexOf(el)) }
}
/** 一則 story 最多點幾個一般按鈕 + 選單觸發點(字不重複)。超過 → 儀器失效。 */
// @value-source: governance/planning/2026-12-07-threshold-source-measurements.md 「上限 160 個,超過就報儀器失效,不會默默少量(倍數是 AI 推導)」
const CLICK_CAP = 160
const TRIGGERS = '#storybook-root [aria-haspopup="dialog"]:not([aria-expanded="true"]):not([disabled]):not([aria-disabled="true"])'
/**
 * 層級表(唯一出處 = elevation.spec.md「疊放順序」;layer-order-invariant.mjs 驗程式與它一致)裡「浮層」那幾列:範圍 = 全域、
 * 層名含「遮罩 / modal / 浮層」(並存遮罩、並存 modal、AI agent 浮層、一般 modal 與錨定浮層)。回 { z 值字串 → 「第 N 列「層名」」 }。
 * 用途(2026-11-29):一開頁就開著的浮層蓋住的觸發點本來就點不到(modal 該有的樣子),不是「量不到」—— 見 measureStory 的蓋住判定。
 * Toast / Tooltip / 拖曳影像 / 開發量具不算浮層:被它們蓋住的觸發點照舊紅。
 */
export const ELEVATION_SPEC = 'packages/design-system/src/tokens/elevation/elevation.spec.md'
export function overlayLayersFromSpec(text) {
  const start = text.indexOf('## 疊放順序')
  if (start < 0) return null
  const end = text.indexOf('\n## ', start + 1)
  const layers = {}
  for (const line of text.slice(start, end < 0 ? undefined : end).split('\n')) {
    const cells = line.split('|').slice(1, -1).map((c) => c.trim())
    if (cells.length !== 6 || !/^\d+$/.test(cells[0]) || cells[1] !== '全域' || !/遮罩|modal|浮層/.test(cells[2])) continue
    for (const m of cells[3].matchAll(/`z-\[?(\d+)\]?`/g)) layers[String(Number(m[1]))] = `第 ${cells[0]} 列「${cells[2]}」`
  }
  return Object.keys(layers).length ? layers : null
}
let overlayLayersCache = null
function overlayLayers() {
  if (!overlayLayersCache) {
    overlayLayersCache = overlayLayersFromSpec(readFileSync(path.join(REPO, ELEVATION_SPEC), 'utf8'))
    if (!overlayLayersCache) throw new StoryRenderInstrumentError({ storyId: '-', url: '-', kind: 'elevation-table', reason: `讀不到 ${ELEVATION_SPEC}「疊放順序」的浮層列 —— 判不了觸發點是不是被浮層蓋住` })
  }
  return overlayLayersCache
}
/**
 * 頁面端:觸發點(data-lbe-trigger)的正中央被誰蓋住。沒被蓋(命中自己或自己裡面的東西)→ null;
 * 被蓋 → 從命中的元素往上找第一個「定位、z 值是層級表浮層列」的祖先:找到 = { overlay: true, layer, by },找不到 = { overlay: false, by }。
 */
function triggerCoverInPage(layers) {
  const el = document.querySelector('[data-lbe-trigger]')
  if (!el) return null
  el.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  const r = el.getBoundingClientRect()
  const x = r.x + r.width / 2, y = r.y + r.height / 2
  const desc = (n) => `<${n.tagName.toLowerCase()}${n.getAttribute('role') ? ` role=${n.getAttribute('role')}` : ''}${n.hasAttribute('data-coexistence-mask') ? ' data-coexistence-mask' : ''}${n.getAttribute('aria-label') ? ` aria-label="${n.getAttribute('aria-label')}"` : ''} class="${String(n.getAttribute('class') ?? '').slice(0, 60)}…">`
  const layerOf = (start) => {
    for (let n = start; n && n !== document.documentElement; n = n.parentElement) {
      const cs = getComputedStyle(n)
      if (cs.position !== 'static' && Object.prototype.hasOwnProperty.call(layers, cs.zIndex)) return { layer: layers[cs.zIndex], z: cs.zIndex, by: desc(n) }
    }
    return null
  }
  // 並存(lib/overlay-coexistence.ts)開著時,保留節點以外一律 inert —— inert 不參與點擊判定,elementFromPoint 會穿過它
  //(遮罩傳到 maskContainer 時遮罩自己也被設成 inert,命中的會是底下沒被設 inert 的祖先)。所以觸發點在 inert 子樹裡時,
  // 改量「有沒有層級表浮層列的元素在幾何上蓋住觸發點正中央」:有 = 被開著的浮層擋住(inert 就是它擋的方式);沒有 = 照舊紅
  if (el.closest('[inert]')) {
    for (const o of document.querySelectorAll('[data-coexistence-mask], [role=dialog], [role=alertdialog]')) {
      const b = o.getBoundingClientRect()
      if (b.width <= 0 || b.height <= 0 || x < b.left || x > b.right || y < b.top || y > b.bottom || o.contains(el)) continue
      const l = layerOf(o)
      if (l) return { overlay: true, ...l, by: `${l.by}(觸發點在 inert 子樹裡)` }
    }
    return { overlay: false, by: `${desc(el)} 在 inert 子樹裡、正中央沒有層級表浮層列的元素` }
  }
  const hit = document.elementFromPoint(x, y)
  if (!hit || hit === el || el.contains(hit)) return null
  const l = layerOf(hit)
  return l ? { overlay: true, ...l } : { overlay: false, by: desc(hit) }
}
/** 頁面端:此刻的浮層狀態(判蓋住要等的時候記下來,下次再發生就看得到是遮罩沒在、還是在但不吃指標) */
const overlayStateInPage = () => {
  const masks = [...document.querySelectorAll('[data-modal-mask], [data-coexistence-mask]')].map((m) => { const r = m.getBoundingClientRect(), cs = getComputedStyle(m); return `${Math.round(r.x)},${Math.round(r.y)} ${Math.round(r.width)}x${Math.round(r.height)} ${cs.pointerEvents} ${cs.visibility}` })
  return `遮罩 ${masks.length}[${masks.join(' | ')}] 對話框 ${document.querySelectorAll('[role=dialog], [role=alertdialog]').length} body ${getComputedStyle(document.body).pointerEvents}`
}
/**
 * 頁面端(χ,2026-12-01,取代例外檔 triggers 的 datepicker-range-already-open):一個複合控件的幾個觸發點共用一個浮層 ——
 * DatePicker.Range 起訖兩顆鈕是同一個外框的直接子元素、各自 aria-haspopup="dialog",浮層只有一個,作用端 aria-expanded="true"、
 * 另一端 "false"(date-picker.tsx 起訖兩顆鈕的 aria-expanded = open && activeEnd === 這一端),點另一端只是換作用端、不會開新的 role=dialog。
 * 前提(點之前,三件都要成立才回值):被點的(data-lbe-trigger)有**同一個父元素底下**的兄弟是 aria-haspopup="dialog" + aria-expanded="true";
 * 一開頁就開著的 role=dialog(data-lbe-seen)至少一個看得見 —— 那個浮層初始那一輪已經量過。成立 → 給兄弟打 data-lbe-sibling,
 * 回 { label, seenCount };否則 null(照舊:點了沒有新的 role=dialog = 點不開)。
 */
export const expandedSiblingInPage = () => {
  const el = document.querySelector('[data-lbe-trigger]')
  const parent = el?.parentElement
  if (!parent) return null
  const sib = [...parent.children].find((s) => s !== el && s.matches('[aria-haspopup="dialog"][aria-expanded="true"]'))
  if (!sib) return null
  const seenCount = [...document.querySelectorAll('[role=dialog][data-lbe-seen], [role=alertdialog][data-lbe-seen]')].filter((d) => d.getBoundingClientRect().height > 2).length
  if (!seenCount) return null
  sib.setAttribute('data-lbe-sibling', '')
  return { label: (sib.getAttribute('aria-label') || sib.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40), seenCount }
}
/**
 * 頁面端:點了觸發點之後的結果。有新的 role=dialog / alertdialog(沒有 data-lbe-seen、看得見)→ 'dialog';
 * seenCount 不是 null(點之前 χ 前提成立)且「展開移到被點的這一個」—— 被點的 aria-expanded="true"、兄弟(data-lbe-sibling)不再是、
 * 一開頁就開著的浮層看得見的個數沒變 → 'shared';其餘 false(還沒發生 / 沒打開)。判準窄:不是兄弟、沒換到作用端、原浮層關了,都回 false。
 */
export const triggerOutcomeInPage = (seenCount) => {
  const visible = (d) => d.getBoundingClientRect().height > 2
  if ([...document.querySelectorAll('[role=dialog], [role=alertdialog]')].some((d) => !d.hasAttribute('data-lbe-seen') && visible(d))) return 'dialog'
  if (seenCount === null || seenCount === undefined) return false
  const el = document.querySelector('[data-lbe-trigger]'), sib = document.querySelector('[data-lbe-sibling]')
  if (!el || !sib || el.parentElement !== sib.parentElement) return false
  const seenNow = [...document.querySelectorAll('[role=dialog][data-lbe-seen], [role=alertdialog][data-lbe-seen]')].filter(visible).length
  return el.getAttribute('aria-expanded') === 'true' && sib.getAttribute('aria-expanded') !== 'true' && seenNow === seenCount ? 'shared' : false
}
/** 新鮮度守衛:全部 story 與它們用的元件 + 範本 + 決定密度怎麼套的預覽層。 */
const FRESH_SOURCES = ['packages/design-system/src', 'apps/template/src', 'packages/storybook-config/preview.tsx']
/** --selftest (b) 用的真範例(A18 那則;點觸發點才看得到) */
export const CONTROL_STORY = 'design-system-components-dialog-展示--large-with-table'
const CONTROL_TRIGGER = '預覽匯入的任務'
const HUG_STORY = 'design-system-internal-patterns-overlay-surface--three-part-structure'
const HORIZONTAL_FIELD_STORY = 'design-system-components-field-展示--horizontal'
const SIDEBAR_STORY = 'design-system-components-sidebar-展示--icon-collapse'
/** --selftest ε:一般按鈕 / 選單項目才打得開的對話框(審查 MF1 點名的入口) */
const CLICK_STORIES = [
  ['design-system-components-empty-展示--no-tasks', ['建立任務']],
  ['design-system-components-datatable-展示--row-actions', ['編輯', '更多操作 → 刪除']],
]
/** --selftest ζ:觸發欄位裡有另一個有自己行為的東西(「類別 篩選值」裡的 Tag 移除鈕;A103)。對照組按的位置由 `innerControlInPage` 找,不靠它剛好在正中央 */
const OWN_SURFACE_STORY = 'design-system-components-datatable-展示--filter-panel-states'
const OWN_SURFACE_TRIGGER = '類別'
/** --selftest η:最後一個內容是絕對定位的進度條(FileItem 精簡列;A104) */
const PROGRESS_STORY = 'design-system-components-fileitem-展示--upload-manager-compact-surface'
/** --selftest λ:頂部也由容器自己判(Dialog「長內容:開啟狀態」= 成員列表,主體第一個是標 unbounded 的清單;2026-11-27 H4) */
const TOP_SELF_STORY = 'design-system-components-dialog-展示--long-content-open'
/** --selftest θ:標頭的分隔線被元件規格拿掉(Calendar「+N」清單,點「+N」開)與決策卡(後面還有 footer,照舊量標頭外框) */
const OPEN_HEAD_STORY = 'design-system-components-calendar-展示--launch-week'
const DECISION_STORY = 'design-system-components-agentpanel-展示--decision-card-single'
/** --selftest ι:就地編輯的框算一個欄位(Calendar 事件詳情,play 打開「設計審查」) */
const INLINE_FRAME_STORY = 'design-system-components-calendar-設計規格--detail-open'
const INLINE_FRAME_HEADER = '設計審查'
const DECISION_HEADER = '公告要用哪種語氣'
/** --selftest σ:並存對話框傳 maskContainer(AppShell「並存對話框開啟狀態」:一開場就開著 ENG-1042;遮罩兩段,見 lib/overlay-coexistence.ts CoexistenceMask) */
const COEXIST_STORY = 'design-system-components-appshell-展示--coexisting-dialog-open'
/** --selftest π:右側面板標頭分頁(分頁內容包在 TabsContent 裡,放在面板的 ScrollArea 裡;app-shell.spec.md「Aside 標頭」接法) */
const ASIDE_TABS_STORY = 'design-system-components-appshell-展示--aside-header-tabs'
const LATE_IMAGE_STORY = 'design-system-components-fileviewer-展示--jira-attachments'
/** --selftest τ (2):同一個頁面、一開頁沒有開對話框(「篩選」照常點得到) */
const COEXIST_PLAIN_STORY = 'design-system-components-appshell-展示--coexisting-dialog'
/** --selftest 框頂:手寫的框,最上面是欄位標籤(WidthContainer「使用指引」) */
const TEXT_TOP_STORY = 'design-system-components-widthcontainer-設計原則--usage-guidance'
/** --selftest α:同一層疊著兩列 chrome 標頭(action-bar「溢出機制」的「標題列空間不足」:同一寬度上下兩列標題列,BL-183) */
const STACKED_HEADER_STORY = 'design-system-patterns-action-bar--overflow'
/** --selftest 框外:對話框標題列只畫到標頭(框裡沒有內容區),後面緊接著別的示意格 */
const HEADER_ONLY_FRAME_STORY = 'design-system-components-breadcrumb-設計規格--size-matrix'
/** --selftest 遮罩晚到:一開頁就開著確認對話框、遮罩傳到舞台(body 不收指標),觸發點在遮罩底下 */
const LATE_MASK_STORY = 'design-system-components-agentpanel-展示--unsaved-changes-guard'
/** --selftest χ:區間日期浮層一開頁就開著(作用端 = 開始日期);點「結束日期」只換作用端、不開新的 role=dialog */
const RANGE_SHARED_STORY = 'design-system-components-datepicker-展示--range-popover-open'
/** --selftest κ:Calendar 根節點的邊緣標記(calendar.spec.md「外殼」)。用「產品上線週」:外層 div 裡最後一個元素就是月曆根節點 */
const CALENDAR_FRAME_STORY = 'design-system-components-calendar-展示--launch-week'
/** --selftest υ:容器自判的穿層上限(BL-037):對話框主體 → TabsContent → 分頁根 → 區段包層(div)→ DataTable */
const EDGE_DEPTH_STORY = 'design-system-tokens-layoutspace--container-edge-through-tabs-probe'
/** --selftest φ:帶分頁列的表格是主體最後一塊:後面接 footer(BL-081)的對話框(fill)與浮層(hug)各一則;
 *  整頁尺度沒有 footer(BL-082)一則 = AgentPanel「入口鈕」的整頁主內容區(宣告 fill、表格帶分頁列)。第三欄 = 要不要有 footer */
const CONTROL_ROW_STORIES = [
  ['fill', 'design-system-tokens-layoutspace--paginated-table-dialog-probe', true],
  ['hug', 'design-system-tokens-layoutspace--paginated-table-popover-probe', true],
  ['fill', 'design-system-components-agentpanel-展示--fab', false],
]
/** --selftest ψ:頂第一塊是有框的一塊(BL-082 C1)= 同一則入口鈕整頁主內容區(第一個是帶分頁列的表格、範例不寫上內距) */
const TOP_BOUNDED_STORY = 'design-system-components-agentpanel-展示--fab'
/** --selftest 日期鈕:一頁一年的月曆,每一天都打得開同一種清單(超過 TRIGGER_CAP,只點代表) */
const YEAR_STORY = 'design-system-components-calendar-展示--team-year-view'
/** --selftest ω(1):撐滿的容器最後是一串設定開關列(Dialog「主體放清單」的「通知設定」;規格「不算這一列:設定開關列」) */
const SWITCH_ROWS_STORY = 'design-system-components-dialog-展示--list-body'
const SWITCH_ROWS_TRIGGER = '通知設定'

// ═══════════════════════════════════════════════════════════════════════════
// 頁面端(被 toString 送進頁面,不得引用外層變數;量具一律用 window.__layoutKit = header-first-gap 的 pageKit)
// ═══════════════════════════════════════════════════════════════════════════

/** 找容器並打標記(data-lbe-c / data-lbe-h)。已經打過標記的不再回傳(點開觸發點之後只回新出現的)。 */
export const discoverContainers = () => {
  const K = window.__layoutKit
  window.__lbeK = window.__lbeK ?? 0
  const HEAD = 'header, [data-slot="surface-header"]'
  const DS_BODY = '[data-slot="surface-body"], [data-dialog-body], [data-sheet-body], [role="log"]'
  const TEXT_LEAF = /^(p|span|h[1-6]|label|li|a|button|small|strong|em|code|dt|dd)$/
  const all = () => [...document.querySelectorAll('[data-lbe-c]')]
  const touches = (el) => all().some((c) => c === el || c.contains(el) || el.contains(c))
  const out = []
  const take = (el, src, h = null) => {
    const k = window.__lbeK++
    el.setAttribute('data-lbe-c', String(k))
    if (h && !h.hasAttribute('data-lbe-h')) h.setAttribute('data-lbe-h', String(k))
    out.push({ k, src })
  }
  // 容器正上方的 chrome 標頭(容器或它往上兩層的前一個看得見的兄弟):有的話頂從標頭底量(同 header-first-gap / header-content-sides 的量法);
  // 沒有就從容器內緣量。中間隔著別的東西(例:搜尋列)就不算它的標頭
  const headerOf = (el) => {
    for (let n = el, up = 0; n && up < 3; n = n.parentElement, up++) {
      let s = n.previousElementSibling
      while (s && !K.vis(s)) s = s.previousElementSibling
      if (s) return s.matches(HEAD) ? s : null
    }
    return null
  }
  for (const el of document.querySelectorAll('[data-layout-body]')) if (K.vis(el) && !el.hasAttribute('data-lbe-c')) take(el, 'declared', headerOf(el))
  for (const el of document.querySelectorAll(DS_BODY)) if (K.vis(el) && !touches(el)) take(el, 'ds-body', headerOf(el))
  for (const h of document.querySelectorAll(HEAD)) {
    if (!K.vis(h) || h.hasAttribute('data-lbe-h')) continue
    const cand = K.findBody(h)
    if (!cand || touches(cand)) continue
    if (cand.hasAttribute('data-layout-region') || cand.hasAttribute('data-data-table-outer')) continue
    if (TEXT_LEAF.test(cand.tagName.toLowerCase()) || !cand.firstElementChild) continue
    // 下一塊本身也是標頭 = 疊著的另一列 chrome,不是 body(action-bar「標題列空間不足」同一寬度上下兩列標題列,2026-12-04 BL-183:
    // 修前把下面那一列當成上面那一列的 body 量規則 4、底 -1 紅)。它自己的下一塊由它自己那一輪找;selftest α 兩面
    if (cand.matches(HEAD)) continue
    // 之後同層還有容器 → 這一塊是那個容器之前的 chrome 列(例:欄位顯示面板的搜尋列),不是 body
    let later = false
    for (let s = cand.nextElementSibling; s; s = s.nextElementSibling) if (touches(s)) { later = true; break }
    if (later) continue
    // 裡面還有看得見的標頭 = 版面外層(例:overlay-surface 範例把整張卡放在說明標頭底下)
    if ([...cand.querySelectorAll(HEAD)].some((x) => K.vis(x))) continue
    take(cand, 'header-block', h)
  }
  return out
}

/**
 * 頁面端:自己有框的一塊裡,最上面是靠上的文字、而且那段上內距是手寫的(沒宣告 data-layout-body 的容器,本檔 (a)(b)(c) 都不收)。
 * 有框 = pageKit feat().framed,或 <aside>(右側面板只畫一邊線)。從框往下找最上面那個看得見的字(標題 / 說明 / 欄位標籤都算),下面這些不算、不回:
 *   · 比它更早或同一條頂邊上有別的東西(圖示、欄位框、圖片、另一塊有框的)—— 最上面不是文字;
 *   · 字在控件 / 清單 / 表格 / 選單 / 分頁 / 標頭裡,或在勾選框、開關自己的 <label> 裡 —— 各有自己的規格(③ 第 1、6 條);
 *   · 字在 role=log(對話)或已宣告 data-layout-body 的容器裡 —— 上面各條已經判;
 *   · 內容垂直置中(框或撐滿框的包層用 flex / grid 置中;或整塊只有幾個字、左右置中且上下內距相等)—— ③ 第 6 條;
 *   · 字上方的空白不是由一個內距給的(列自己帶內距之類)—— 不是這條規則。
 */
export const auditTextTops = () => {
  const K = window.__layoutKit
  const OWN = 'button,a[href],[role=button],[role=link],[role=tab],[role=tablist],[role=menu],[role=menuitem],[role=listbox],[role=option],[role=tree],[role=treegrid],[role=grid],[role=table],[role=radio],[role=checkbox],[role=switch],[role=log],[role=tooltip],[aria-hidden="true"],table,nav,header,svg,pre,code,[data-surface-header],[data-layout-body],[data-layout-region]'
  const num = (el, p) => parseFloat(getComputedStyle(el)[p]) || 0
  const round = (x) => Math.round(x * 10) / 10
  const visible = (el) => { const b = el.getBoundingClientRect(), c = getComputedStyle(el); return b.width > 1 && b.height > 1 && c.visibility !== 'hidden' && c.opacity !== '0' }
  const isFrame = (el) => el.tagName === 'ASIDE' || K.feat(el).framed
  /** 字所在的那一塊(行內元素往上找到第一個不是行內的) */
  const blockOf = (el) => { let n = el; while (n.parentElement && getComputedStyle(n).display.startsWith('inline')) n = n.parentElement; return n }
  const out = []
  for (const el of document.querySelectorAll('#storybook-root *, [role=dialog], [role=dialog] *, [data-radix-popper-content-wrapper] *')) {
    if (!visible(el) || el.closest(OWN) || !isFrame(el)) continue
    const box = el.getBoundingClientRect()
    let top = Infinity, hit = null
    const other = []
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT)
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      if (n.nodeType === Node.TEXT_NODE) {
        const p = n.parentElement
        if (!n.data.trim() || !visible(p) || p.closest('.sr-only')) continue
        const b = blockOf(p), t = b === el ? null : b.getBoundingClientRect().top
        const range = document.createRange(); range.selectNodeContents(n)
        const line = range.getClientRects()[0]
        if (!line || line.width <= 1) continue
        // 塊就是框自己(字直接放在框裡)→ 行框的頂 = 字框的頂往上補半個行距
        const y = t ?? line.top - Math.max(0, (parseFloat(getComputedStyle(p).lineHeight) || line.height) - line.height) / 2
        if (y < top) { top = y; hit = { p, b, text: n.data.trim().slice(0, 24) } }
      } else if (visible(n) && getComputedStyle(n).position !== 'absolute' && (n.matches('svg,img,video,canvas,input,textarea,hr') || K.feat(n).framed)) other.push(n.getBoundingClientRect().top)
    }
    if (!hit || other.some((y) => y <= top + 1)) continue
    const own = hit.p.closest(OWN)
    if (own && el.contains(own)) continue
    const label = hit.p.closest('label')
    if (label && el.contains(label) && label.querySelector('input,[role=checkbox],[role=radio],[role=switch]')) continue
    // 由外往內找給上內距的那一層:只准一層給、而且字緊貼它
    let padder = null, layers = 0, centered = false, inner = false
    for (let n = hit.b; n; n = n.parentElement) {
      const c = getComputedStyle(n), column = c.flexDirection.startsWith('column'), fills = n.getBoundingClientRect().height >= box.height - num(el, 'paddingTop') - num(el, 'paddingBottom') - 3
      if (n !== hit.b && fills && ((c.display.includes('flex') && (column ? c.justifyContent : c.alignItems) === 'center') || (c.display.includes('grid') && (c.alignItems === 'center' || c.alignContent === 'center')))) centered = true
      if (num(n, 'paddingTop') > 0.5) { padder = n; layers++ }
      if (n === el) break
      if (n !== el && isFrame(n)) { inner = true; break }
    }
    if (inner || centered || layers !== 1 || padder === hit.b && padder !== el) continue
    const padTop = num(padder, 'paddingTop')
    // 示意圖的區塊名:整塊只有這幾個字、左右置中、上下內距相等 → 字就在正中間(AppShell「元件總覽」的「側欄」「詳情」)
    if (getComputedStyle(hit.b).textAlign === 'center' && Math.abs(padTop - num(padder, 'paddingBottom')) < 0.5 && el.textContent.trim() === hit.p.textContent.trim()) continue
    if (Math.abs(top - (box.top + num(el, 'borderTopWidth')) - padTop) > 1) continue
    out.push({ desc: `<${el.tagName.toLowerCase()} class="${(el.getAttribute('class') ?? '').slice(0, 80)}">`, text: hit.text, padTop: round(padTop), tight: parseFloat(getComputedStyle(padder).getPropertyValue('--layout-space-tight')) })
  }
  return out
}

/** 每一個看得見的邊緣標記:DOM 特徵、裡面第一 / 最後一列離它上 / 下緣多遠(Node 端判標記實不實)。exSel = 例外登記的選擇器(hits:這一區對到哪幾筆,同 probeContainer)。 */
export const auditRegions = (exSel = []) => {
  const K = window.__layoutKit
  // [data-tree-row]:TreeView 的列是 treegrid 的 row,不是 treeitem —— 不認它,只放樹的側欄群組會被說成「沒有清單項目」(2026-12-23)
  // [cmdk-item]:Command 的列上有操作鈕時清單是 grid / row(command-row-roles.ts,BL-790)—— 只認 option 會改量到列裡的鈕,清單的上下內距沒了照樣綠
  const ITEMS = '[role=option], [cmdk-item], [role^=menuitem], [role=treeitem], [data-tree-row], [role=listitem], li, a[href], button, [data-sidebar="menu-button"]'
  const out = []
  // 清單在捲(CommandList / SelectMenu 有上限)時,第一列量「捲到頂」、最後一列量「捲到底」—— 看的是清單自己的上下留白,不是此刻看得到的範圍
  const scrollers = (el) => [el, ...el.querySelectorAll('*')].filter((n) => n.scrollHeight - n.clientHeight > 1 && /(auto|scroll)/.test(getComputedStyle(n).overflowY))
  // 外框線畫在自己最上層的區塊(2026-12-18):表格的外框線由四條細邊畫(data-table.css `.dtFrameEdge::before`,各露出往內一圈 inset box-shadow 的自己那一段;2026-12-29 以前是根節點蓋滿整個外框的 `::after`),
  // 元素自己的 border 只佔位、不畫 —— pageKit feat 只看元素自己的邊框 / 底色 / 陰影,量不到這一圈,「標 unbounded 但它有框」就看不見它。
  // 這裡另量:::before / ::after 絕對定位、四邊 inset ≤ 0(蓋滿外框),而且四邊都有看得見的線(邊框 ≥ 3 邊,或往內、不位移、spread > 0、顏色看得見的 box-shadow)。
  const clear = (c) => !c || c === 'transparent' || /rgba\([^)]*,\s*0\)$/.test(c) || /\/\s*0(\.0+)?%?\s*\)$/.test(c)
  const ringOf = (el) => [[el, '::before'], [el, '::after'], ...[...el.querySelectorAll(':scope > .dtFrameEdge')].filter((edge) => getComputedStyle(edge).display !== 'none').map((edge) => [edge, '::before'])].some(([host, pseudo]) => {
    const ps = getComputedStyle(host, pseudo)
    if (!ps.content || ps.content === 'none' || ps.position !== 'absolute') return false
    if (!['top', 'right', 'bottom', 'left'].every((side) => parseFloat(ps[side]) <= 0.5)) return false
    const sides = ['Top', 'Right', 'Bottom', 'Left'].filter((side) => parseFloat(ps[`border${side}Width`]) > 0 && ps[`border${side}Style`] !== 'none' && !clear(ps[`border${side}Color`])).length
    if (sides >= 3) return true
    return ps.boxShadow.split(/,(?![^(]*\))/).some((layer) => {
      const px = (layer.match(/-?[\d.]+px/g) ?? []).map(parseFloat)
      const color = layer.replace(/-?[\d.]+px/g, '').replace(/\binset\b/, '').trim()
      return /\binset\b/.test(layer) && px.length === 4 && px[0] === 0 && px[1] === 0 && px[3] > 0 && !clear(color)
    })
  })
  for (const el of document.querySelectorAll('[data-layout-region]')) {
    if (!K.vis(el)) continue
    const items = [...el.querySelectorAll(ITEMS)].filter((x) => K.vis(x) || x.getBoundingClientRect().height > 1)
    const sc = scrollers(el)
    const saved = sc.map((n) => n.scrollTop)
    sc.forEach((n) => n.scrollTo({ top: 0, behavior: 'instant' }))
    const r = el.getBoundingClientRect()
    // 從框線的內側量起:單邊的分隔線(貼邊議程頂端那一條,2026-12-30)不是清單自己的留白,算進去會讓貼著線的第一列看起來有 1px 內距
    const line = getComputedStyle(el), edgeTop = parseFloat(line.borderTopWidth) || 0, edgeBottom = parseFloat(line.borderBottomWidth) || 0
    const tops = items.map((x) => x.getBoundingClientRect().top)
    sc.forEach((n) => n.scrollTo({ top: n.scrollHeight, behavior: 'instant' }))
    const bots = items.map((x) => x.getBoundingClientRect().bottom)
    sc.forEach((n, i) => n.scrollTo({ top: saved[i], behavior: 'instant' }))
    const cls = (el.getAttribute('class') ?? '').split(/\s+/).slice(0, 3).join(' ')
    out.push({
      mark: el.getAttribute('data-layout-region'), f: K.feat(el), ring: ringOf(el),
      desc: `<${el.tagName.toLowerCase()}${el.getAttribute('data-sidebar') ? ` data-sidebar=${el.getAttribute('data-sidebar')}` : ''}${el.hasAttribute('data-data-table-outer') ? ' data-data-table-outer' : ''}${cls ? ` class="${cls}…"` : ''}>`,
      hits: (exSel ?? []).filter((e) => { try { return el.matches(e.sel) } catch { return false } }).map((e) => e.key),
      items: items.length,
      // 格子(③ 第 2 條 (a)):標 bounded、自己沒有外框的一層,裡面同一橫排並排的有框格子最多幾格(judgeRegions:≥ 2 才算標記屬實)
      grid: el.getAttribute('data-layout-region') === 'bounded' ? K.gridOf(el) : 0,
      firstOffset: items.length ? Math.round((Math.min(...tops) - r.top - edgeTop) * 10) / 10 : null,
      lastOffset: items.length ? Math.round((r.bottom - edgeBottom - Math.max(...bots)) * 10) / 10 : null,
    })
  }
  return out
}

/** 量一個容器(header-content-sides probeSides 的底距量法;容器由標記指定;沒有標頭時頂 = 容器內緣 → 第一個內容)。 */
export const probeContainer = ({ k, followStep, exSel }) => {
  const K = window.__layoutKit
  const body = document.querySelector(`[data-lbe-c="${k}"]`)
  const h = document.querySelector(`[data-lbe-h="${k}"]`)
  if (!body) return { err: '容器不見了(量之前被重畫掉)' }
  const round = (x) => Math.round(x * 10) / 10
  const num = (el, p) => parseFloat(getComputedStyle(el)[p]) || 0
  const cap = (s) => s[0].toUpperCase() + s.slice(1)
  const autoMargin = (el, side) => { try { return String(el.computedStyleMap().get(`margin-${side}`)) === 'auto' } catch { return false } }
  const mar = (el, side) => (autoMargin(el, side) ? 0 : num(el, `margin${cap(side)}`))
  const edge = (el, side) => num(el, `padding${cap(side)}`) + num(el, `border${cap(side)}Width`)
  const desc = (el) => {
    const f = K.feat(el)
    const cls = (el.getAttribute('class') ?? '').split(/\s+/).slice(0, 3).join(' ')
    const attrs = ['data-layout-body', 'data-layout-region', 'data-slot', 'data-dialog-body', 'data-sheet-body', 'data-sidebar', 'data-data-table-outer'].filter((a) => el.hasAttribute(a)).map((a) => ` ${a}${el.getAttribute(a) ? `=${el.getAttribute(a)}` : ''}`).join('')
    return `<${f.tag}${f.role ? ` role=${f.role}` : ''}${attrs}${cls ? ` class="${cls}…"` : ''}>「${(el.textContent ?? '').trim().slice(0, 14)}」`
  }
  const hits = (exSel ?? []).filter((e) => { try { return body.matches(e.sel) } catch { return false } }).map((e) => e.key)
  const base = { containerDesc: desc(body), declared: body.getAttribute('data-layout-body'), hits, headerText: h ? (h.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 40) : null }
  // 版面外層:容器裡還有別的容器 → 不判(判裡面那個)
  if (body.querySelector('[data-lbe-c]')) return { ...base, wrapper: true }
  K.scrollBody(body, 'top')
  // 容器在 ScrollArea 的捲動區裡時(Radix:viewport > display:table 的包層 > 容器),容器種類量捲動區那一層 —— 那才是看得見的那一塊
  // 容器自己不捲、往上兩層內有捲動容器(Radix viewport 或 overflow auto / scroll 的 main 之類)時,種類量那一層 —— 容器本身是內容高的包層
  const scrollable = (n) => n.hasAttribute('data-radix-scroll-area-viewport') || /(auto|scroll)/.test(getComputedStyle(n).overflowY)
  // 分頁內容(role=tabpanel,Radix Tabs.Content)是內容高的包層,往上數時不算一層:右側面板的分頁內容在 ScrollArea 裡是 viewport > display:table 的包層 > tabpanel > 容器,
  // 同一個容器直接當面板內容時是 viewport > 包層 > 容器;只多一層分頁包層就把撐滿量成貼內容(2026-12-11 BL-427 核對必修 3;對照組 --selftest π)
  let boxEl = body
  if (!scrollable(body)) for (let n = body.parentElement, up = 0; n && up < 2; n = n.parentElement) { if (scrollable(n)) { boxEl = n; break } if (n.getAttribute('role') !== 'tabpanel') up++ }
  const things = K.collectThings(body)
  if (!things.length) return { ...base, empty: true }
  // 量外框的東西(底):按鈕 / 連結裡的圖示或字 → 按鈕外框(同 header-content-sides 的 asBox);設定列 / 選項列(<label> 裡有勾選 / 開關 / 單選)→ 列外框
  // (列的上下內距是元件自己的)。頂(「與頂部同值」的期望值)照兩支舊閘:pageKit 的「看得見的東西」頂邊,只多設定列這一條(上下用同一個外框才對稱)
  const rowOf = (t) => {
    const row = t.el.closest('label')
    return row && body.contains(row) && row !== body && row.querySelector('input:not([type=hidden]), [role=switch], [role=checkbox], [role=radio]') ? { el: row, f: K.feat(row), boxed: true } : null
  }
  // 就地編輯的框(InlineEdit 的根,帶 data-field-reading;含 editable={false})= 一個欄位:量框的外框,不量框裡的字 / Tag / 頭像。
  // 依據:../packages/design-system/src/components/Field/field.spec.md「閱讀情境」表「就地編輯的框(靜止透明框 / 滑過底色 / 編輯中的輸入框)」——
  // 靜止時框透明,但它就是編輯中輸入框的位置與大小;layoutSpace.spec.md 規則 2 / 4 表的 element 明列「欄位」。2026-11-26 前沒有這一條,
  // 框裡的字被當成「只有字的包層」量內容框,Calendar 詳情(最後一欄是就地編輯)底量成 15.5 / 17.5、類別 Tag 被當成 bounded(P13-P14 實測)
  const frameOf = (t) => {
    const frame = t.el.closest('[data-field-reading]')
    return frame && body.contains(frame) && frame !== body ? { el: frame, f: K.feat(frame), boxed: true } : null
  }
  const asBox = (t) => {
    const row = rowOf(t)
    if (row) return row
    const frame = frameOf(t)
    if (frame) return frame
    const ctl = t.el.parentElement?.closest('button, a[href], [role=button]')
    return ctl && body.contains(ctl) && ctl !== body ? { el: ctl, f: K.feat(ctl), boxed: true } : { ...t, boxed: K.boxedOf(t.f) }
  }
  const bThings = things.map(asBox)
  const bottomOf = (t) => { const r = t.el.getBoundingClientRect(); return t.boxed ? r.bottom : r.bottom - edge(t.el, 'bottom') }
  const topOf = (t) => (t.row ? t.el.getBoundingClientRect().top : t.top)
  let last = bThings[0]
  // 水平欄位的標籤與控件常上下對齊。底邊相同時，開頭仍是標籤，結尾是同一欄位的控件。
  // 有沒有框仍由下方的 T4 判斷。標籤換行而更低、控件隱藏或下方另有說明時仍量實際最下緣。
  const followsLabel = (a, b) => {
    if (!a.el.closest('[data-field-slot="label"]') || !b.el.closest('[data-field-slot="control"]')) return false
    const field = a.el.closest('[data-field-orientation]')
    return field?.getAttribute('data-field-orientation') === 'horizontal' && field === b.el.closest('[data-field-orientation]')
  }
  for (const t of bThings) {
    const delta = bottomOf(t) - bottomOf(last)
    if (delta > 0.5 || (Math.abs(delta) <= 0.5 && followsLabel(last, t))) last = t
  }
  const tThings = things.map((t) => { const row = rowOf(t) ?? frameOf(t); return row ? { ...row, row: true } : t })
  let first = tThings[0]
  for (const t of tThings) if (topOf(t) < topOf(first) - 0.5) first = t
  // 邊緣標記:最後一個東西本身或它往上到容器之間(不含容器)的第一個 data-layout-region → 角色照標記、量那一層的外框
  let region = null
  for (let n = last.el; n && n !== body; n = n.parentElement) if (n.hasAttribute('data-layout-region')) { region = n; break }
  let lastF = last.f
  if (region) last = { el: region, f: K.feat(region), boxed: true }
  // 看得見框的控件的標記(class framed-control,外框的 cva 自己帶;BL-082 C2 / C3,layoutSpace.css bottom- / top-framed-control):
  // 東西本身往上到容器之間**最外層**的標記(CSS 從容器往下找、碰到第一個有標記的就停 = 最外層);外面還有 data-layout-region、
  // 「加一筆」那一排或巢狀容器 → 不算(照那一層判;CSS 不穿過它們)。有標記就量標記那一層的外框(欄位裡最後一個是 input 時 input 的底在框線上面)
  const ctlMarkOf = (el) => {
    let mark = null
    for (let n = el; n && n !== body; n = n.parentElement) {
      if (n.hasAttribute('data-layout-region') || n.hasAttribute('data-panel-add-row') || n.hasAttribute('data-layout-body')) return null
      if (n.classList.contains('framed-control')) mark = n
    }
    return mark
  }
  // 撐滿剩下高度的欄位(BL-775,layoutSpace.css bottom-fill-field):東西本身往上到容器之間的 Field 根帶 data-field-fill → 照它判、量 Field 根的外框
  // (框下的說明 / 錯誤 / 字數算同一塊);CSS 從容器往下找、穿過沒有標記的包層,碰到 data-layout-region / 巢狀容器就停 —— 這裡同一條
  const fillOf = (el) => {
    for (let n = el; n && n !== body; n = n.parentElement) {
      if (n.hasAttribute('data-layout-region') || n.hasAttribute('data-layout-body')) return null
      if (n.hasAttribute('data-field-fill')) return n
    }
    return null
  }
  const lastFill = region ? null : fillOf(last.el)
  if (lastFill) last = { el: lastFill, f: K.feat(lastFill), boxed: true }
  // 標籤在左的欄位,名稱換行換得比值還低:最後一塊是整列,不是名稱那行字(字底下還有標籤自己的留白;BL-1069)。值比較低時照舊量值。
  const labelRow = region || lastFill ? null : last.el.closest('[data-field-slot="label"]')?.closest('[data-field-orientation="horizontal"]')
  const rowControl = labelRow && body.contains(labelRow) ? [...labelRow.querySelectorAll('[data-field-slot="control"]')].find((c) => K.vis(c)) : null
  if (rowControl) last = { el: labelRow, f: K.feat(labelRow), boxed: true }
  const lastCtl = region || lastFill || rowControl ? null : ctlMarkOf(last.el)
  if (lastCtl) last = { el: lastCtl, f: K.feat(lastCtl), boxed: true }
  // 標 bounded 的那一層裡並排的有框格子數(③ 第 2 條 (a) 格子 → 判的順序排在「一串」前面;單獨一塊有外框排在「一串」後面,第 4 條)
  const regionGrid = region && region.getAttribute('data-layout-region') === 'bounded' ? K.gridOf(region) : 0
  // 標頭的分隔線被元件規格明文拿掉時(layoutSpace.spec.md 規則 2「適用範圍與量法三點」(2):標頭與內容之間沒有看得見的邊界,這一段由標頭的下內距給、
  // body 頂部歸零),頂改從「標頭內容的底」(標頭裡最低的那個看得見的東西;pageKit collectThings / bottomOf,同 header-first-gap NOT_COVERED 那兩格、
  // agent-decision-card-validation G2 的量法)量 —— 例:Calendar「+N」清單(calendar.spec.md「「+N」清單浮層」標題列與內距)。
  // 只認 SurfaceHeader(它預設一定畫分隔線,沒有 = 明文拿掉;一般的 <header> 本來就可能沒有線,不能這樣推);標頭底邊有任何一層畫了下框線
  //(含 tabs 模式由 TabsList 畫的那條)= 還有分隔線。容器之後在外殼裡還有一塊(例:決策卡的 footer,上方的線也拿掉了)時不改:
  // 那時底也停在一塊看不見邊界的 band 前,上下都量到 band 的外框才對稱(同上面「上下用同一個外框才對稱」)【AI 推導 2026-11-26】。
  let headBottom = h ? h.getBoundingClientRect().bottom : null
  let topFrom = h ? 'header-box' : 'container'
  if (h && h.matches('[data-slot="surface-header"]')) {
    const divider = [h, ...h.querySelectorAll('*')].some((n) => K.vis(n) && num(n, 'borderBottomWidth') > 0 && Math.abs(n.getBoundingClientRect().bottom - headBottom) < 1.5)
    let band = body
    while (band && band.parentElement !== h.parentElement) band = band.parentElement
    let after = band?.nextElementSibling
    while (after && !K.vis(after)) after = after.nextElementSibling
    const inHead = !divider && band && !after ? K.collectThings(h, { skipSelf: true }) : []
    if (inHead.length) { headBottom = Math.max(...inHead.map((t) => K.bottomOf(t.el, t.f))); topFrom = 'header-content' }
  }
  const top = h ? topOf(first) - headBottom : topOf(first) - (body.getBoundingClientRect().top + num(body, 'borderTopWidth'))
  const flexy = (n) => !!n && /flex|grid/.test(getComputedStyle(n).display)
  const scrolling = (n) => /(auto|scroll)/.test(getComputedStyle(n).overflowY) && n.scrollHeight > n.clientHeight + 1
  let e, pend = 0, scrolls = false, scroller = null
  if (last.el === body) e = body.getBoundingClientRect().bottom - num(body, 'borderBottomWidth')
  else {
    e = last.el.getBoundingClientRect().bottom
    pend = mar(last.el, 'bottom')
    for (let cur = last.el, A = cur.parentElement; A; cur = A, A = A.parentElement) {
      for (let s = cur.nextElementSibling; s; s = s.nextElementSibling) {
        const cs = getComputedStyle(s)
        if (cs.display === 'none' || cs.display === 'contents' || cs.position === 'absolute' || cs.position === 'fixed') continue
        const r = s.getBoundingClientRect()
        const grow = flexy(A) && parseFloat(cs.flexGrow) > 0
        const end = grow ? r.top : r.bottom
        const m = grow ? 0 : mar(s, 'bottom')
        if (end + m > e + pend + 0.5) { e = end; pend = m }
      }
      if (!scroller && scrolling(A)) { scrolls = true; scroller = A }
      if (A === body) { e += pend + num(A, 'paddingBottom'); break }
      const cs = getComputedStyle(A)
      if (cs.display === 'contents') continue
      const collapse = cs.display === 'block' && cs.overflowX === 'visible' && cs.overflowY === 'visible' && cs.float === 'none'
        && !/(absolute|fixed)/.test(cs.position) && edge(A, 'bottom') === 0 && !flexy(A.parentElement)
      if (collapse) pend = Math.max(pend, mar(A, 'bottom'))
      else { e += pend + edge(A, 'bottom'); pend = mar(A, 'bottom') }
    }
    // 絕對定位的進度條是內容(2026-11-17 A104):pageKit 的 collectThings 把絕對定位一律當裝飾 / 捲軸 / 浮出的提示略過,但 FileItem 精簡列的
    // 進度條就是絕對定位(疊在列的下內距裡,file-item.tsx compactBarInset)—— 它在流裡時 pageKit 自己就把它判成內容(header-first-gap 的
    // classifyFirst 表「進度條(有底色的細條)→ element」)。略過它,上傳管理面板最後一列量到的是錯誤說明字 → 面板底 20 / 24,
    // 實際最後一個看得見的是進度條 → 面板底 12 / 16(file-item.spec.md「upload-manager 浮層面板 composition」bar → 邊緣)。
    // 只補 role=progressbar(有語意的內容,輔助技術會唸),其餘絕對定位照舊略過。e 是容器的內容終點(從流裡最後一個走上來算的,
    // 與誰是最後一個無關),所以底 = e − 進度條底;進度條要比流裡最後一個低、又不超出 e 才換。
    if (!region) {
      for (const pb of body.querySelectorAll('[role=progressbar]')) {
        if (!K.vis(pb)) continue
        let abs = false
        for (let n = pb; n && n !== body; n = n.parentElement) if (/(absolute|fixed)/.test(getComputedStyle(n).position)) { abs = true; break }
        const b = pb.getBoundingClientRect().bottom
        if (abs && b > bottomOf(last) + 0.5 && b <= e + 0.5) { last = { el: pb, f: K.feat(pb), boxed: true }; lastF = last.f }
      }
    }
  }
  if (!scroller && boxEl !== body && scrolling(boxEl)) { scrolls = true; scroller = boxEl }
  const dlg = body.closest('[role=dialog], [role=alertdialog]')
  // 擋住頁面:Radix modal(aria-modal / body 不收指標),或並存對話框(persistentElements:Radix 走 modal=false,改由同一層的 CoexistenceMask
  // 蓋住頁面、其餘 inert —— lib/overlay-coexistence.ts;只點一般按鈕才打得開的 AgentPanel「新增任務」就是這種,只看 aria-modal 會把它量成貼內容)
  // 2026-11-29(0.1.0-beta.154 合回 CI 紅):遮罩不一定跟對話框同一個父層 —— 0.1.0-beta.154 的 DialogContent / FileViewer 傳 maskContainer 時遮罩整張
  // 傳到宿主,只看兄弟節點會把並存對話框量成貼內容(modal false → hug)。0.1.0-beta.155 起遮罩分兩段、跟本體同一層那段是兄弟節點(BL-080),
  // 「蓋住對話框整個盒子」這一支仍留著認宿主那段(σ 的「只剩宿主那段」量它)。
  // 所以另認「蓋住這個對話框整個盒子的並存遮罩」:不是 AI agent 浮層自家的遮罩(data-agent-panel-scrim),對話框也不是錨定浮層
  //(Popover / DatePicker 面板的 role=dialog 住在 data-radix-popper-content-wrapper 裡,它們開在並存對話框裡時同樣被遮罩蓋住,但不擋頁面)
  const dlgBox = dlg?.getBoundingClientRect()
  const covers = (m) => { const r = m.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.left <= dlgBox.left + 1 && r.top <= dlgBox.top + 1 && r.right >= dlgBox.right - 1 && r.bottom >= dlgBox.bottom - 1 }
  const masked = !!dlg?.parentElement && ([...dlg.parentElement.children].some((c) => c !== dlg && c.hasAttribute('data-coexistence-mask'))
    || (!dlg.closest('[data-radix-popper-content-wrapper]') && [...document.querySelectorAll('[data-coexistence-mask]:not([data-agent-panel-scrim])')].some(covers)))
  // 2026-12-16(BL-481,0.1.0-beta.168 合回點 mp3 CI 紅):一般 modal 擋外部指標的改成遮罩本身(data-modal-mask 吃指標、蓋住整個視窗;lib/overlay-modal-mask.ts),
  // body 不再 pointer-events:none(base.css 讓它保持可點,畫在遮罩上面的 Toast 才點得到;elevation.spec.md「疊放順序」)——「body 不收指標」只剩遮罩不是 body 直屬
  //(portalContainer)時還成立,拿它當「擋住頁面」是代理(M37)。Radix Dialog 本來就不寫 aria-modal(靠 aria-hidden 藏其他兄弟、焦點困在裡面;
  // react-dialog dist 0 處 aria-modal),所以另認「蓋住這個對話框整個盒子、吃得到指標的一般 modal 遮罩」= 量擋住頁面本身。
  // 對照組(--selftest σm):一般 modal 現況 → 擋住頁面、量成 fill、綠;遮罩不吃指標 → 量成貼內容、紅「宣告 fill」。
  const modalMasked = !!dlg && !dlg.closest('[data-radix-popper-content-wrapper]') && [...document.querySelectorAll('[data-modal-mask]')].some((m) => covers(m) && getComputedStyle(m).pointerEvents !== 'none')
  const modal = !!dlg && (dlg.getAttribute('aria-modal') === 'true' || getComputedStyle(document.body).pointerEvents === 'none' || masked || modalMasked)
  const free = boxEl === body
    ? body.getBoundingClientRect().bottom - num(body, 'borderBottomWidth') - e
    : boxEl.getBoundingClientRect().bottom - e
  const stopAt = h ? h.parentElement?.parentElement : boxEl.parentElement?.parentElement
  let capped = false
  if (scrolls) for (let n = scroller; n && n !== stopAt; n = n.parentElement) {
    const mh = getComputedStyle(n).maxHeight
    if (mh !== 'none' && Math.abs(n.getBoundingClientRect().height - parseFloat(mh)) < 1) { capped = true; break }
  }
  let pinned = null
  const viewportH = (v) => Math.abs(v - window.innerHeight) < 1
  for (let n = boxEl, up = 0; n; n = n.parentElement, up++) {
    let hv = null
    try { hv = n.computedStyleMap().get('height') } catch { hv = null }
    const r = n.getBoundingClientRect()
    if (hv && hv.unit === 'px' && !viewportH(hv.value)) { pinned = `${desc(n)} height ${round(hv.value)}px`; break }
    const mh = parseFloat(getComputedStyle(n).minHeight)
    if (mh > 0.5 && !viewportH(mh) && Math.abs(r.height - mh) < 1 && free > 0.5) { pinned = `${desc(n)} min-height ${round(mh)}px`; break }
    if (h ? n.contains(h) : up >= 1) break
  }
  // 容器跟不跟著內容長(classifyBox 的直接量;同 header-content-sides probeSides):最後一個在流裡的子元素下外距暫時 +followStep,看看得見的那一塊長多少
  const tailOf = (el) => {
    for (let c = el.lastElementChild; c; c = c.previousElementSibling) {
      const cs = getComputedStyle(c)
      if (cs.display === 'none' || /(absolute|fixed)/.test(cs.position)) continue
      if (cs.display === 'contents') { const inner = tailOf(c); if (inner) return inner; continue }
      return c
    }
    return null
  }
  let grow = NaN
  const tail = tailOf(body)
  if (!tail && followStep > 0) {
    // 容器裡只有字、沒有子元素可以加外距:改把容器自己的下內距暫時 +followStep(高度被版面寫死的不會長,貼內容的會長足)
    const savedStyle = body.getAttribute('style'), p0 = num(body, 'paddingBottom')
    body.style.setProperty('transition', 'none', 'important')
    const hAt = (d) => { body.style.setProperty('padding-bottom', `${p0 + d}px`, 'important'); return boxEl.getBoundingClientRect().height }
    const h0 = hAt(0)
    grow = hAt(followStep) - h0
    hAt(0)
    if (savedStyle === null) body.removeAttribute('style'); else body.setAttribute('style', savedStyle)
  }
  if (tail && followStep > 0) {
    const savedStyle = tail.getAttribute('style'), b0 = mar(tail, 'bottom')
    tail.style.setProperty('transition', 'none', 'important')
    const hAt = (d) => { tail.style.setProperty('margin-bottom', `${b0 + d}px`, 'important'); return boxEl.getBoundingClientRect().height }
    const h0 = hAt(0)
    grow = hAt(followStep) - h0
    hAt(0)
    if (savedStyle === null) tail.removeAttribute('style'); else tail.setAttribute('style', savedStyle)
  }
  // ── 量畫面判「清單」與「一串同樣的條目」(2026-11-28 A1;判法先後照 layoutSpace.spec.md:清單 → 0、一串條目 → 韻律,之後才是一般元素)──
  // 不靠範例有沒有標記:從容器往最後一塊走,每一層看「看得見、在流裡」的子元素;尾端有兩筆以上「同結構(標籤 / role / 子元素數)、同高」的 → 量那一串的幾何
  // (筆距、每一列自己的上下內距、列有沒有貼齊容器左右、每一筆有沒有框 / 有沒有只放圖示的動作鈕、是不是表單欄位 / 選項列),交給 Node 端 visualRole 判;
  // 尾端沒有就走進最後一個(最多 10 層)。走到有邊緣標記 / 容器宣告 / 有框(不是控件)的那一層就停 —— 那一層照原本的判法(標記優先、有框 = bounded)。
  const tailRun = (() => {
    const kidsOf = (el) => {
      const out = []
      for (const c of el.children) {
        const cs = getComputedStyle(c)
        if (cs.display === 'contents') { out.push(...kidsOf(c)); continue }
        if (!K.vis(c) || /(absolute|fixed)/.test(cs.position) || c.classList.contains('sr-only')) continue
        out.push(c)
      }
      return out
    }
    const sig = (el) => `${el.tagName.toLowerCase()}|${el.getAttribute('role') ?? ''}|${el.childElementCount}`
    const stopAt = (el) => {
      if (el.hasAttribute('data-layout-region') || el.hasAttribute('data-layout-body') || el.hasAttribute('data-lbe-c')) return true
      const f = K.feat(el)
      return f.dataTable || (f.framed && !f.control && !f.fieldControl)
    }
    const br = body.getBoundingClientRect()
    const innerL = br.left + num(body, 'borderLeftWidth'), innerR = br.right - num(body, 'borderRightWidth')
    const topEdge = h ? headBottom : br.top + num(body, 'borderTopWidth')
    // 只放圖示的「動作鈕」(移除 / 取消)。開關 / 勾選 / 單選是值的控件、不是動作鈕:Switch 是 <button role=switch>、沒有字、裡面畫一個值圖示(svg),
    // 修前被當成動作鈕 → 設定開關列被認成一串條目(BL-082 ③,2026-12-04;規格「不算這一列:設定開關列」)
    const VALUE_CONTROL = '[role=switch], [role=checkbox], [role=radio], [role=menuitemcheckbox], [role=menuitemradio]'
    const iconOnly = (row) => [...row.querySelectorAll('button, [role=button]')].some((b) => K.vis(b) && !b.matches(VALUE_CONTROL) && !(b.textContent ?? '').trim() && b.querySelector('svg'))
    // 列裡有看得見的 label —— 列本身就是 <label>(Switch / Checkbox 帶 label 時整列是一個 <label>)也算(querySelectorAll 不含自己;BL-082 ③)
    const formy = (row) => [row, ...row.querySelectorAll('label, [data-slot="field-label"]')].some((l) => l.matches('label, [data-slot="field-label"]') && K.vis(l) && (l.textContent ?? '').trim())
    // 修前的兩個判法(只給 --selftest ω 對照組:同一份 DOM 用修前判法算 → 設定開關列被認成條目串)
    const iconOnlyPre = (row) => [...row.querySelectorAll('button, [role=button]')].some((b) => K.vis(b) && !(b.textContent ?? '').trim() && b.querySelector('svg'))
    const formyPre = (row) => [...row.querySelectorAll('label, [data-slot="field-label"]')].some((l) => K.vis(l) && (l.textContent ?? '').trim())
    let node = body, outer = null
    for (let depth = 0; depth < 10 && node; depth++) {
      if (node !== body && stopAt(node)) return null
      const kids = kidsOf(node)
      if (!kids.length) return null
      if (kids.length >= 2) {
        const rs = kids.map((k) => k.getBoundingClientRect())
        const same = (a, b) => sig(kids[a]) === sig(kids[b]) && Math.abs(rs[a].height - rs[b].height) <= 0.5
        const from = (end) => { let s = end; while (s > 0 && same(s - 1, end)) s--; return s }
        let end = kids.length - 1, s = from(end), trailing = null
        // 尾端那一筆跟前面不同結構(「加一筆」那一排)→ 前面那一串 + 它算最後一筆(規則 2:跟在後面的「加一筆」那一排算最後一筆)
        if (end - s < 1 && kids.length >= 3) { const s2 = from(end - 1); if (end - 1 - s2 >= 1) { trailing = kids[end]; end -= 1; s = s2 } }
        if (end - s >= 1) {
          const rows = kids.slice(s, end + 1), rr = rs.slice(s, end + 1)
          const gaps = rr.slice(1).map((r, i) => r.top - rr[i].bottom)
          const pads = rows.map((row, i) => {
            const th = K.collectThings(row, { skipSelf: true })
            return th.length ? [Math.min(...th.map((t) => t.top)) - rr[i].top, rr[i].bottom - Math.max(...th.map((t) => K.bottomOf(t.el, t.f)))] : [0, 0]
          })
          const lastEl = trailing ?? rows[rows.length - 1]
          const lastB = lastEl.getBoundingClientRect().bottom
          const box = outer ?? null
          return {
            n: rows.length, sig: sig(rows[0]), rowH: round(rr[0].height), depth, rowDesc: desc(rows[0]),
            gapMin: round(Math.min(...gaps)), gapMax: round(Math.max(...gaps)),
            trailing: trailing ? round(trailing.getBoundingClientRect().top - rr[rr.length - 1].bottom) : null, trailingDesc: trailing ? desc(trailing) : null,
            padTop: round(Math.min(...pads.map((p) => p[0]))), padBottom: round(Math.min(...pads.map((p) => p[1]))),
            bleed: round(Math.max(...rr.map((r) => Math.max(r.left - innerL, innerR - r.right)))),
            framedAll: rows.every((row) => K.framedCell(K.feat(row))),
            actionAll: rows.every(iconOnly), formAny: rows.some(formy), actionAllPre: rows.every(iconOnlyPre), formAnyPre: rows.some(formyPre),
            startsBody: rows[0].contains(first.el) || first.el.contains(rows[0]),
            firstTop: round(rr[0].top - topEdge), endGap: round(e - lastB),
            listTop: round((box ?? rows[0]).getBoundingClientRect().top - topEdge), listGap: round(e - (box ?? lastEl).getBoundingClientRect().bottom),
          }
        }
      }
      const next = kids[kids.length - 1]
      if (node === body) outer = next // 容器往下第一層(清單外框 / 包著清單的那一塊):清單的底量它的外框
      node = next
    }
    return null
  })()
  const v = (name) => parseFloat(getComputedStyle(body).getPropertyValue(name))
  return {
    ...base,
    tailRun,
    scrolled: round(K.scrollOffset(first.el, body).top),
    // 頂(規則 2 開頭「頂部也由容器自己判」,2026-11-27 H4):第一個東西往上到容器之間的邊緣標記;有標記就量那一層的外框頂。
    // topIn = 容器內緣頂 → 第一個東西頂;padTop = 容器實際的上內距;startVar = 容器自判出的 --layout-body-start(兩者相等 = consumer 沒覆寫上內距)
    ...(() => {
      let fr = null
      for (let n = first.el; n && n !== body; n = n.parentElement) if (n.hasAttribute('data-layout-region')) { fr = n; break }
      const fTop = fr ? fr.getBoundingClientRect().top : topOf(first)
      const firstCtl = fr ? null : ctlMarkOf(first.el)
      return {
        firstMark: fr ? fr.getAttribute('data-layout-region') : null, firstF: first.f, firstDesc: desc(fr ?? firstCtl ?? first.el),
        firstFramedMark: firstCtl ? desc(firstCtl) : null, firstFramedMarkReal: firstCtl ? K.feat(firstCtl).framed : null,
        topIn: round(fTop - (body.getBoundingClientRect().top + num(body, 'borderTopWidth'))),
        padTop: round(num(body, 'paddingTop')), startVar: parseFloat(getComputedStyle(body).getPropertyValue('--layout-body-start')),
      }
    })(),
    top: round(top), topFrom, bottom: round(e - bottomOf(last)), free: round(free), grow: round(grow),
    lastDesc: desc(last.el), lastF, regionMark: region ? region.getAttribute('data-layout-region') : null, regionGrid, regionF: region ? K.feat(region) : null,
    // 規則 4 表(2026-11-27 user T6 乙 / T4):後面接 footer、最後 / 第一個是看得見框的欄位 / 按鈕 —— 判法住 pageKit,姊妹閘同一份
    footer: (() => { const ft = K.footerAfter(body); return ft ? desc(ft) : null })(), framedControl: K.framedControl(lastF, last.el), firstFramed: K.framedControl(first.f, first.el),
    framedMark: lastCtl ? desc(lastCtl) : null, framedMarkReal: lastCtl ? K.feat(lastCtl).framed : null,
    // 撐滿記號不信任(M37):帶 data-field-fill 的欄位要真的撐到容器內容的底 —— fillGap = 容器內緣底 − 內容的底(含容器底內距);> 0 = 欄位下面還空著
    fillField: lastFill ? desc(lastFill) : null, fillGap: lastFill ? round(body.getBoundingClientRect().bottom - num(body, 'borderBottomWidth') - e) : null,
    modal, scrolls, capped, pinned, boxDesc: boxEl === body ? null : desc(boxEl),
    // 看得見的那一塊高 = 視窗高(classifyBox:內容加高它不長 → 撐滿;規則 4「高度寫死成視窗高 = 視窗給的高,仍算撐滿」)
    viewportTall: Math.abs(boxEl.getBoundingClientRect().height - window.innerHeight) < 1,
    loose: v('--layout-space-loose'), tight: v('--layout-space-tight'), bottomToken: v('--layout-space-bottom'),
    rootLoose: parseFloat(getComputedStyle(document.querySelector('#storybook-root') ?? document.documentElement).getPropertyValue('--layout-space-loose')),
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// 純函式(判定;呼叫端與 --selftest 共用)
// ═══════════════════════════════════════════════════════════════════════════

/** story id 比對:結尾 * = 開頭相同的都算。 */
export const storyMatches = (patterns, id) => (patterns ?? []).some((p) => (p.endsWith('*') ? id.startsWith(p.slice(0, -1)) : p === id))

/** 登記的 user 原話收不收(讀例外檔與「只准變少」同一個判法):逐字一句 + 日期;「可以」這種短句,source 另附原題全文與訊息編號。回問題或 null */
const userQuoteProblem = (x) => (typeof x.userQuote !== 'string' || !x.userQuote.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(x.quoteDate ?? '') ? 'userQuote 要逐字、quoteDate 要 YYYY-MM-DD' : shortQuoteRefProblem(x.userQuote, x.source))

/** 讀例外檔 → 驗格式;回 { data } 或 { error }。 */
export function parseExceptions(text) {
  let data
  try { data = JSON.parse(text) } catch (e) { return { error: `例外檔不是合法 JSON:${String(e.message).slice(0, 120)}` } }
  const problems = []
  const keys = new Set()
  for (const kind of ['structural', 'exceptions', 'pending', 'triggers']) {
    if (!Array.isArray(data[kind])) { problems.push(`缺 ${kind} 陣列`); continue }
    for (const x of data[kind]) {
      if (!x || typeof x.key !== 'string' || !x.key) { problems.push(`${kind} 有一筆沒有 key`); continue }
      if (keys.has(x.key)) problems.push(`key 重複:${x.key}`)
      keys.add(x.key)
      if (!Array.isArray(x.stories) || !x.stories.length) problems.push(`${x.key}:stories 必須是非空陣列`)
      if (typeof x.reason !== 'string' || x.reason.length < 10) problems.push(`${x.key}:reason 要寫理由`)
      if (kind === 'triggers') { if (typeof x.trigger !== 'string' || !x.trigger) problems.push(`${x.key}:trigger 要寫觸發點的字(那幾則的每個觸發點都算 = "*")`) } else if (typeof x.container !== 'string' || !x.container) problems.push(`${x.key}:container 要寫容器的選擇器`)
      if (kind === 'exceptions' && !(['bottom', 'loose', 'tight'].includes(x.want) || Number.isFinite(x.want))) problems.push(`${x.key}:want 只能是 bottom / loose / tight / 數字`)
      if (kind === 'pending' && !(x.measured && DENSITIES.every((d) => Number.isFinite(x.measured[d])) && x.want && DENSITIES.every((d) => Number.isFinite(x.want[d])) && typeof x.visualChange === 'string')) problems.push(`${x.key}:pending 要寫 measured / want(md、lg 數字)與 visualChange`)
      const quoteProblem = x.userQuote === undefined ? null : userQuoteProblem(x)
      if (quoteProblem) problems.push(`${x.key}:${quoteProblem}`)
    }
  }
  return problems.length ? { error: problems.join(';') } : { data }
}

/** 頁面要測的選擇器(每一筆容器類登記一個) */
export const exceptionSelectors = (ex) => ['structural', 'exceptions', 'pending'].flatMap((kind) => ex[kind].map((x) => ({ key: x.key, sel: x.container })))

/**
 * 量畫面判(2026-11-28 A1;user「所以一定要透過標記才能判斷出來？用看的判斷不出來是否符合我們定義的清單/一串條目？」「你確保你真的能夠正確判斷出來就好」):
 * tailRun(probeContainer 量的「容器最後一塊」那一串)→ 'list' | 'series' | null。判準逐字照規格:
 *   清單(layoutSpace.spec.md 規則 2 表「unbounded region(自帶 py 的 list)」、overlay-surface.spec.md「List-as-region」三條:列貼齊容器、內容由列的內距推進)
 *     = 兩筆以上、同結構同高、列貼列(筆距 0)、每一列自己有上下內距(列裡看得見的東西離列的上 / 下緣 ≥ 1)、列貼齊容器左右(離容器內緣 ≤ 0.5)、尾端沒有別的東西。
 *   一串(總原則 ③ 第 3 條「同一種條目直排:每筆有框、或每筆都帶移除 / 取消這類圖示鈕,縫等寬」;2026-12-06 起縫不限 tight / loose ——
 *     縫照該條 (1):元件規格定的值(例:+N 清單 4、群組框裡 8)或預設,BL-260)
 *     = 兩筆以上、同結構同高、等距(筆距 ≥ 1);每一筆是「同一種東西」:都有框(卡片、群組框)或都帶只放圖示的動作鈕(移除 / 取消);
 *     尾端不同結構的一排(「加一筆」)筆距相同就算最後一筆。「不算這一列」照規格:表單欄位 / 設定開關列 / 控件裡的選項(列裡有看得見的 label)→ 不算。
 * 勾選群組的選項列(CheckboxGroup)列貼列、有內距,但在容器左右內距裡面(不貼齊容器)→ 不是清單(規格「一個控件裡的選項 → element」)。
 */
export function visualRole(v, _t) {
  if (!v || !(v.n >= 2)) return null
  if (v.trailing === null && Math.abs(v.gapMin) <= TOL && Math.abs(v.gapMax) <= TOL && v.padTop >= 1 && v.padBottom >= 1 && v.bleed <= TOL) return 'list'
  const even = v.gapMin >= 1 && v.gapMax - v.gapMin <= TOL && (v.trailing === null || Math.abs(v.trailing - v.gapMin) <= TOL)
  if (even && !v.formAny && (v.framedAll || v.actionAll)) return 'series'
  return null
}

/**
 * 一格量測 → 期望值與判定。回 { failures: [], instrument: [], matched: [key], skipped: bool, pending: bool, role, want, measured }。
 * legacy: true = 2026-11-28 前的判法(只看標記與最後一個東西的 DOM 特徵,不量畫面判清單 / 一串條目)—— 只給 --compare(新舊判法同一次全量一起算)與 --selftest 對照組。
 * fillSeries: false = 2026-12-04 前(BL-082 ③)撐滿的容器不管一串條目 —— 只給 --selftest 對照組。
 */
export function judgeRow(r, ex, { legacy = false, fillSeries = true } = {}) {
  const out = { failures: [], instrument: [], matched: [], skipped: false }
  const where = `${r.id} @${r.density}${r.via && r.via !== 'initial' ? `〔點「${r.trigger ?? r.via}」開〕` : ''} ${r.containerDesc ?? ''}`
  if (r.err) { out.instrument.push(`${INSTRUMENT_FAIL_MARKER}:${where} ${r.err}`); return out }
  if (r.wrapper) { out.skipped = true; return out }
  const entry = (kind) => ex[kind].find((x) => (r.hits ?? []).includes(x.key) && storyMatches(x.stories, r.id))
  const structural = entry('structural')
  if (structural) { out.matched.push(structural.key); out.skipped = true; return out }
  if (r.empty) { out.skipped = true; out.empty = true; return out }
  if (!(r.loose > 0) || !(r.tight > 0) || !(r.bottomToken > 0)) { out.instrument.push(`${INSTRUMENT_FAIL_MARKER}:${where} 讀不到 --layout-space-loose / tight / bottom`); return out }
  if (!Number.isFinite(r.scrolled)) { out.instrument.push(`${INSTRUMENT_FAIL_MARKER}:${where} 沒讀到第一個內容所在捲動區的捲動位置`); return out }
  if (r.scrolled > TOL) { out.instrument.push(`${INSTRUMENT_FAIL_MARKER}:${where} 第一個內容所在的捲動區沒有捲在最上面(捲動位置 ${r.scrolled}px)—— 頂量不準,「與頂部同值」無從比;這是量測沒對好,不是產品的問題`); return out }
  const box = classifyBox(r)
  let role = r.fillField ? 'fill-field' : (r.regionMark ?? classifyFirst(r.lastF ?? {}))
  if (!ROLES.includes(role) || !box || ![r.bottom, r.top].every(Number.isFinite)) {
    out.instrument.push(`${INSTRUMENT_FAIL_MARKER}:${where} 沒量到底 / 頂、角色或容器種類(底 ${r.bottom} / 頂 ${r.top} / 最後 ${role} / 容器 ${box}:內容加高 ${FOLLOW_STEP}px 看得見的那一塊長 ${r.grow})`)
    return out
  }
  // ② 容器宣告的種類 = DOM 量到的(CSS 照宣告給 element 的值)
  if (r.declared !== null && r.declared !== undefined) {
    if (!['fill', 'hug'].includes(r.declared)) out.failures.push(`${where} data-layout-body="${r.declared}":只能是 fill(擋住頁面或撐滿,規則 4 第 1 列)或 hug(不擋頁面、貼內容,第 4 列)`)
    else if (r.declared === 'fill' && box !== 'fill') out.failures.push(`${where} 宣告 data-layout-body="fill"(擋住頁面或撐滿),量到的容器種類是 ${box}(內容加高 ${FOLLOW_STEP}px 看得見的那一塊長 ${r.grow}、多出來的空白 ${r.free}、modal ${r.modal})—— 最後是一般元素時 CSS 會給 48,照規則 4 應與頂部同值;改宣告 hug`)
    else if (r.declared === 'hug' && box === 'fill') out.failures.push(`${where} 宣告 data-layout-body="hug"(不擋頁面、貼內容),量到的是撐滿 / 擋住頁面(內容加高 ${FOLLOW_STEP}px 看得見的那一塊長 ${r.grow}、多出來的空白 ${r.free}、modal ${r.modal})—— 最後是一般元素時 CSS 會給與頂部同值,照規則 4 第 1 列應 48;改宣告 fill`)
  }
  // ③ 頂(layoutSpace.spec.md 規則 2 開頭「頂部也由容器自己判」,2026-11-27 產品 canary 回報 H4):容器宣告了 data-layout-body、上內距是容器自己給的
  //   (padding-top = 它自判出的 --layout-body-start,consumer 沒覆寫)時 —— 第一個東西標 unbounded → 清單外框貼容器內緣(頂 0);
  //   第一個東西標 bounded(有完整外框的一塊)→ 容器的上內距 = loose(總原則 ③ 第 2 條;BL-082 C1,2026-12-04 起容器自判,修前 consumer 覆寫、閘不判);
  //   其餘(一般元素)→ 容器的上內距 = tight。沒標記的清單不判(DOM 看是清單卻沒標記,底部那一段會指出缺標記)。
  // 看得見框的控件(T4):DOM 判法(pageKit framedControl)或標記(framed-control,外框的 cva 自己帶;BL-082 C2 / C3)。標記不信任(M37):用到的標記必須真的看得見框
  const lastFramed = Boolean(r.framedControl) || Boolean(r.framedMark)
  // 撐滿記號(BL-775):帶 data-field-fill 卻沒撐到容器內容的底 → 記號不實(容器照撐滿給 loose,欄位下面卻還空著)
  if (r.fillField) {
    if (!Number.isFinite(r.fillGap)) out.instrument.push(`${INSTRUMENT_FAIL_MARKER}:${where} 最後一個是撐滿的欄位(${r.fillField}),但沒量到它離容器內緣底多遠`)
    else if (r.fillGap > TOL) out.failures.push(`${where} 最後一個帶撐滿記號 data-field-fill(${r.fillField}),但欄位沒撐到容器內容的底(下面還空 ${r.fillGap}px)—— 記號不實:欄位所在那一欄不是 flex 直欄,或控件沒接住高度(field.spec.md「產品自己寫的控件怎麼撐滿剩下的高度」)`)
  }
  const firstFramed = Boolean(r.firstFramed) || Boolean(r.firstFramedMark)
  for (const [mark, real, end] of [[r.framedMark, r.framedMarkReal, '最後'], [r.firstFramedMark, r.firstFramedMarkReal, '第一']]) {
    if (mark && real === false) out.failures.push(`${where} ${end}一個東西標 framed-control(${mark}),但量不到看得見的框(邊框 ≥ 3 邊 / 自己的底色 / 陰影)—— 標記不實,容器會照看得見框的控件給 loose`)
  }
  const firstCtlEdge = firstFramed && r.topFrom === 'container' && box !== 'fill'
  if (r.declared && Number.isFinite(r.startVar) && Number.isFinite(r.padTop) && Math.abs(r.padTop - r.startVar) <= TOL) {
    const firstRole = r.firstMark ?? classifyFirst(r.firstF ?? {})
    if (r.firstMark === 'unbounded') {
      if (!Number.isFinite(r.topIn)) out.instrument.push(`${INSTRUMENT_FAIL_MARKER}:${where} 第一個東西標 unbounded,但沒量到它的頂`)
      else if (Math.abs(r.topIn) > TOL) out.failures.push(`${where} 頂 = ${r.topIn}px,應 0(規則 2 開頭「頂部也由容器自己判」:第一個東西標 unbounded = 自帶上內距的清單 → 容器頂 0;第一個 = ${r.firstDesc ?? '?'}、容器上內距 ${r.padTop})`)
    } else if (r.firstMark === 'bounded') {
      if (Math.abs(r.padTop - r.loose) > TOL) out.failures.push(`${where} 容器上內距 = ${r.padTop}px,應 loose ${r.loose}(總原則 ③ 第 2 條:第一個是一整塊(邊緣標記 bounded)→ 頂 loose,容器自判(layoutSpace.css top-bounded,BL-082 C1);第一個 = ${r.firstDesc ?? '?'})`)
    } else if (firstRole === 'element' && firstCtlEdge) {
      // 2026-11-27 user 定 T4(上半):貼內容的小容器沒有標頭、第一個是看得見框的欄位 / 按鈕 → 頂 = loose(那一側是容器自己的框,框離四邊等距)。
      // 0.1.0-beta.160 起容器自判(BL-082 C3,layoutSpace.css top-framed-control;修前容器給 tight、consumer 覆寫)
      if (Math.abs(r.padTop - r.loose) > TOL) out.failures.push(`${where} 容器上內距 = ${r.padTop}px,應 loose ${r.loose}(規則 4 T4:貼內容的小容器沒有標頭、第一個是看得見框的欄位 / 按鈕 → 頂 loose,容器自判(layoutSpace.css top-framed-control,BL-082 C3);第一個 = ${r.firstDesc ?? '?'}${r.firstFramedMark ? '' : ';從 DOM 看是看得見框的控件、卻沒有 framed-control 標記 —— 缺標記,容器自判不到(外框的 cva 要帶 framed-control)'})`)
    } else if (firstRole === 'element' && Math.abs(r.padTop - r.tight) > TOL) {
      out.failures.push(`${where} 容器上內距 = ${r.padTop}px,應 tight ${r.tight}(規則 2 開頭:第一個東西是一般元素 → tight;第一個 = ${r.firstDesc ?? '?'})`)
    }
  }
  const t = { loose: r.loose, tight: r.tight, bottom: r.bottomToken }
  // 「與頂部同值」(規則 4 第 4 列)比的是容器給一般元素的頂(tight)。第一個是 unbounded 清單時頂由清單自己的上內距給、容器頂 0(規則 2 開頭),
  // 量到的 top = 0 不是「容器的頂部值」—— 拿它當期望值,最後一個一般元素貼底也會被判綠(2026-11-27 規格核對 D:hug 的底讀了頂部自判的變數,底從 12 變 0)
  // 第一個是 bounded 時同理(BL-082 C1):頂 = loose 是有框那一塊的值,不是容器給一般元素的頂;CSS 的 hug 底也恆讀 tight、不讀 --layout-body-start
  // 第一個是看得見框的控件、頂被容器自判成 loose 時同理(BL-082 C3):loose 是那個控件碰到框的值,不是容器給一般元素的頂
  const hugTop = r.firstMark === 'unbounded' || r.firstMark === 'bounded' || (firstCtlEdge && !r.firstMark) ? r.tight : r.top
  let { want, rule } = bottomWant({ last: role, box, top: hugTop, footer: Boolean(r.footer), framedControl: lastFramed }, t)
  const exc = entry('exceptions')
  if (exc) { out.matched.push(exc.key); want = typeof exc.want === 'number' ? exc.want : t[exc.want]; rule = `例外 ${exc.key}:${exc.reason}` }
  const pend = entry('pending')
  if (pend) {
    out.matched.push(pend.key)
    const was = pend.measured[r.density], should = pend.want[r.density]
    if (Math.abs(r.bottom - was) <= TOL) { out.pending = true; return out }
    if (Math.abs(r.bottom - should) <= TOL) out.failures.push(`${where} 底 = ${r.bottom}px = 規則值 —— pending ${pend.key} 已經修好,從 ${EXCEPTIONS_PATH} 刪掉這一筆`)
    else out.failures.push(`${where} 底 = ${r.bottom}px,pending ${pend.key} 登記的是 ${was}、規則值 ${should} —— 兩個都不是,照規則 4 重推`)
    return out
  }
  // 量畫面判(新判法;判法先後:清單 → 0、一串條目 → 韻律,之後才輪到上面那幾列)。標記優先(標記本身由 judgeRegions 驗實不實)、例外照登記;
  // 唯一的例外是「單獨一塊有外框」的 bounded:總原則 ③ 第 4 條判的順序 = 格子 → 一串 → 單獨有外框 → 預設,一串的最後一筆就算有框(標了 bounded)也照一串判;
  // 格子(標 bounded 的那一層裡有兩格以上並排的有框格子)排在一串前面,照標記【AI 推導 2026-12-05;2026-12-05 全 DS 實測 986 列:標了 bounded 又被認成一串的 0 列】
  let measured = r.bottom, seen = null
  const ownFrameOnly = r.regionMark === 'bounded' && !(r.regionGrid >= 2)
  const vr = legacy || (r.regionMark && !ownFrameOnly) || r.fillField || exc ? null : visualRole(r.tailRun, t)
  if (vr === 'list') {
    seen = 'list'; role = 'unbounded'; measured = r.tailRun.listGap; want = 0
    rule = `量畫面判:清單(${r.tailRun.n} 列貼列、每列自帶上下內距 ${r.tailRun.padTop} / ${r.tailRun.padBottom}、貼齊容器左右;列 = ${r.tailRun.rowDesc})→ 規則 4 unbounded region → 容器底 0${r.declared ? ';這一串沒有 data-layout-region="unbounded" 邊緣標記 —— 缺標記,容器自判不到(清單元件根部要帶標記)' : ''}`
  } else if (vr === 'series' && (fillSeries || box !== 'fill')) {
    // 總原則 ③ 第 3 條「一串」+ ④「收尾」(一串不收尾):撐滿 / 擋住頁面的容器也一樣(BL-082 ③,2026-12-04;
    // 修前只管不擋頁面、不撐滿的容器 —— 那時設定開關列會被誤認成條目串,撐滿的對話框「通知設定」就會被要求筆距,見 --selftest ω)
    // 總原則 ③ 第 3 條:上下照預設(第 1 條 tight),但不得比筆與筆之間的縫窄 → max(tight, 筆距)。
    // 「頁面卡片 / 示範框裡預設 loose」那一格這裡不分(最上面是文字的那一種另由 judgeTextTops 判):閘量的容器(chrome 標頭下的 body、宣告 data-layout-body 的容器、主區)預設都是 tight;
    // 2026-12-05 全 DS 實測 986 列,一串落在上內距 = loose 的容器裡 0 列 —— 出現時這一格會照 tight 要求、誤紅,不會默默放過
    seen = 'series'; role = 'series'; measured = r.tailRun.endGap; want = Math.max(t.tight, r.tailRun.gapMin)
    rule = `量畫面判:一串同樣的條目(${r.tailRun.n} 筆同結構同高、筆距 ${r.tailRun.gapMin}${r.tailRun.trailing !== null ? '、尾端「加一筆」那一排同筆距算最後一筆' : ''};列 = ${r.tailRun.rowDesc})→ 總原則 ③ 第 3 條「一串」:底 = 預設 tight、但不得比筆距窄`
    if (r.tailRun.startsBody && Math.abs(r.tailRun.firstTop - want) > TOL) out.failures.push(`${where} 頂 = ${r.tailRun.firstTop}px,應 ${want}(${rule.replace('底 = 預設', '頂 = 預設')})`)
  }
  out.role = role; out.want = want; out.measured = measured; out.seen = seen
  if (!Number.isFinite(want)) { out.instrument.push(`${INSTRUMENT_FAIL_MARKER}:${where} 底的期望值算不出來(${rule})`); return out }
  if (!Number.isFinite(measured)) { out.instrument.push(`${INSTRUMENT_FAIL_MARKER}:${where} 量畫面判出 ${seen},但沒量到那一串的底(${JSON.stringify(r.tailRun)})`); return out }
  if (Math.abs(measured - want) > TOL) {
    const domRole = classifyFirst(r.lastF ?? {})
    const missingCtl = !seen && r.declared && r.framedControl && !r.framedMark && !r.footer && box !== 'fill' ? ';最後一個東西從 DOM 看是看得見框的控件、卻沒有 framed-control 標記 —— 缺標記,容器自判不到(外框的 cva 要帶 framed-control)' : ''
    const missing = !seen && r.declared && !r.regionMark && domRole !== 'element' ? `;最後一個東西從 DOM 看是 ${domRole}、卻沒有 data-layout-region 邊緣標記 —— 缺標記,容器自判不到(在元件根部加 data-layout-region="${domRole}")` : missingCtl
    out.failures.push(`${where} 底 = ${measured}px,應 ${want}(${rule};最後一個東西 = ${r.lastDesc ?? '?'}${r.regionMark ? `,邊緣標記 ${r.regionMark}` : ''}${r.pinned ? `;${r.pinned}` : ''}${missing})`)
  }
  return out
}

/**
 * 守門列(2026-11-28 A1;user「你確保你真的能夠正確判斷出來就好」驗收門檻 ① + 「同時確保這是有效率且能夠確保品質完美的檢查方式以及稽核方式」→ 固定列每次 CI 自動跑):
 * user 已定義過的情境,量到的頂 / 底一變就紅(不論判法怎麼改、規則表怎麼改寫)。pick:這一則裡的哪幾個容器(headerText 包含 / 觸發點字包含 / containerDesc 規則式);
 * 對到的每一個都要等於 want(該密度);這一則有掃到卻一個都對不到 = 範例換了 → 紅。值是 user 定的,不是量到什麼寫什麼:出處寫在 source。
 */
const BODY = 'data-slot=surface-body'
const POPOVER_MD = (top, bottom) => ({ md: { top, bottom }, lg: { top, bottom } }) // 浮層外殼把版面間距鎖在標準密度(popover.tsx data-layout-space="md"),寬鬆密度同值
export const GUARDS = [
  { key: 'datatable-filter-panel', story: 'design-system-components-datatable-展示--filter-panel-states', pick: { header: '篩選', container: BODY },
    want: { md: { top: 12, bottom: 12 }, lg: { top: 16, bottom: 16 } }, // 範例把面板放在 Popover 根裡、不開浮層(沒有鎖密度):寬鬆密度 tight = 16
    source: '一串(縫 tight)頂 = 底 = 預設 tight、不比縫窄:layoutSpace.spec.md 總原則 ③ 第 3 條;user 原話在規則 2「一串同樣的條目」(該段引 user 2026-11-14 原話,是問句、AI 評估同意:「…第一個條件距離頂部距離應該對齊篩選條件與篩選條件之間的gap?…」)' },
  { key: 'datatable-column-visibility-panel', story: 'design-system-components-datatable-展示--column-visibility-panel-states', pick: { container: BODY },
    want: { md: { bottom: 0 }, lg: { bottom: 0 } },
    source: '自帶內距的清單 → 容器底 0:layoutSpace.spec.md 規則 4 表 unbounded 列;overlay-surface.spec.md「預設:浮層的 body 是一份可選清單 → 走選單列」(2026-09-17 user 拍板)。user 2026-11-27 對這個面板問(問句,逐字):「…他不應該變吧？那種浮層內選項的layout 我們不是有定義過了嗎？」—— AI 查證:上兩條規格就是那個定義;頂由搜尋列決定,不在這一列' },
  { key: 'calendar-more-list', story: 'design-system-components-calendar-展示--launch-week', pick: { trigger: '還有', container: BODY }, want: POPOVER_MD(12, 12),
    source: '「+N」清單:列距 4 是元件規格定的縫 → 一串、上下照預設 tight、不比縫窄(layoutSpace.spec.md 總原則 ③ 第 3 條;2026-12-06 前寫「4 不是版面間距 → 不算一串」,上下同值;列距的 user 原話在 calendar.spec.md「列距 4」;calendar-decision-ledger.spec.md Q4(定) 列 user 11-24 不動)' },
  { key: 'agent-decision-card', story: 'design-system-components-agentpanel-展示--decision-card-single', pick: { header: '公告要用哪種語氣' }, want: { md: { top: 0, bottom: 0 }, lg: { top: 0, bottom: 0 } },
    source: 'AI 面板決策卡:agent-decision-card.spec.md:11;user 2026-11-27「AI 面板的決策卡不要給我動，那就是已經定義好確認版型的東西了」' },
  { key: 'coachmark', story: 'design-system-components-coachmark-設計規格--overview', pick: { container: BODY }, want: POPOVER_MD(12, 12),
    source: 'Coachmark:coachmark.spec.md:34;user 2026-11-27「「Coachmark 導覽提示」這個不要動，目前它的設計就是特化過也確認過的」' },
  { key: 'popover-principles-advanced-filter', story: 'design-system-components-popover-設計原則--usage-guidance', pick: { trigger: '進階篩選', header: '進階篩選', container: BODY }, want: POPOVER_MD(12, 12),
    source: 'Popover 設計原則「使用指引」的進階篩選 = DS 進階篩選面板(一串,頂 = 底 = 預設 tight、不比縫窄:layoutSpace.spec.md 總原則 ③ 第 3 條);user 2026-11-28(節錄,含問句):「進階篩選,欄位顯示早就定好了，且原因老早也都講清楚且也都有放進原則裡吧？…拜託我沒有要求就不要再給我亂動,好嗎？」' },
  { key: 'popover-principles-column-visibility', story: 'design-system-components-popover-設計原則--visual-alignment-rule', pick: { trigger: '欄位顯示', header: '欄位顯示', container: BODY }, want: POPOVER_MD(0, 0),
    source: 'Popover 設計原則的欄位顯示 = 自帶內距的清單 → 頂 0、底 0(layoutSpace.spec.md 規則 2 開頭 / 規則 4 表 unbounded 列;overlay-surface.spec.md「預設:浮層的 body 是一份可選清單 → 走選單列」(2026-09-17 user 拍板));user 2026-11-28 原話同上一列' },
  // 2026-11-29 拿掉同一則的 Dialog 版欄位顯示(user 在審核頁:「我覺得這個範例很不切實際看是那拿掉還是怎樣，不會有人把這種快捷篩選做成這種這麼厚重又難以開開關關的 modal 吧？通常這種情境都還是以popover元件比較常見吧？」)→ 守門列跟著拿掉
  // Popover 設計規格「元件檢閱器」(一開就開著)的「依狀態篩選」:浮層的主體是一份可選清單 → Command 勾選清單 → 頂 0、底 0
  // (2026-12-24 起元件總覽只留部位清單,不再放同一顆觸發鈕)
  // (2026-11-29 起跟展示 / 設計原則共用 stories-helpers/scene/status-filter-popover.tsx;之前是設計規格自己一份「依類型篩選」,觸發鈕「篩選設定」)
  { key: 'popover-spec-inspector-type-filter', story: 'design-system-components-popover-設計規格--inspector', pick: { header: '依狀態篩選', container: BODY }, want: POPOVER_MD(0, 0),
    source: 'overlay-surface.spec.md「預設:浮層的 body 是一份可選清單 → 走選單列」(2026-09-17 user 拍板)+ layoutSpace.spec.md 規則 4 表 unbounded 列;這類浮層不得變 48(協調者 2026-11-28 判機械落地)' },
]

/** 新舊判法比對(同一份量測):角色、期望值、量到的值、紅綠任一不同就列出;每一筆附量畫面判看到的那一串(tailRun),供逐則寫原因。 */
export function compareJudgments(rows, ex) {
  const diffs = []
  for (const r of rows) {
    if (r.err || r.wrapper) continue
    const a = judgeRow(r, ex, { legacy: true }), b = judgeRow(r, ex)
    if (a.skipped || b.skipped) continue
    const same = a.role === b.role && a.want === b.want && a.measured === b.measured && JSON.stringify(a.failures) === JSON.stringify(b.failures)
    if (same) continue
    diffs.push({
      id: r.id, density: r.density, via: r.via, trigger: r.trigger ?? null, container: r.containerDesc, header: r.headerText,
      old: { role: a.role, want: a.want, measured: a.measured, red: a.failures }, new: { role: b.role, seen: b.seen, want: b.want, measured: b.measured, red: b.failures },
      tailRun: r.tailRun,
    })
  }
  return diffs
}

/** `--dump` 的內容。幾個分頁同時量、誰先量完誰先進來,所以照 story × 密度排(同一則裡的先後不動),同一份建置兩次寫出來才逐字相同(BL-262)。 */
export function dumpText(scan) {
  const key = (r) => `${r.id}|${r.density}`
  const ordered = (list) => [...list].sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0))
  const rows = ordered(scan.rows).map(({ lastF, regionF, ...r }) => ({ ...r, role: r.regionMark ?? (lastF ? classifyFirst(lastF) : null), box: r.err || r.wrapper || r.empty ? null : classifyBox(r) }))
  return `${JSON.stringify({ gate: GATE_NAME, rows, regions: ordered(scan.regions), triggerMisses: ordered(scan.triggerMisses) }, null, 1)}\n`
}

/** 守門列判定。rows = 量測列;scanned = 這一趟掃過的 story id(分片 / --only 時只判掃到的)。 */
export function judgeGuards(rows, scanned, guards = GUARDS) {
  const failures = []
  for (const g of guards) {
    if (!scanned.has(g.story)) continue
    for (const d of Object.keys(g.want)) {
      const hit = rows.filter((r) => r.id === g.story && r.density === d && !r.err && !r.wrapper
        && (!g.pick.header || (r.headerText ?? '').includes(g.pick.header))
        && (!g.pick.trigger || (r.trigger ?? '').includes(g.pick.trigger))
        && (!g.pick.container || new RegExp(g.pick.container).test(r.containerDesc ?? '')))
      if (!hit.length) { failures.push(`守門列 ${g.key}:${g.story} @${d} 對不到容器(${JSON.stringify(g.pick)})—— 範例換了或量不到;守門列只准照 user 定的值,不准默默失效`); continue }
      for (const r of hit) for (const side of ['top', 'bottom']) {
        const want = g.want[d][side]
        if (want === undefined) continue
        if (!(Math.abs(r[side] - want) <= TOL)) failures.push(`守門列 ${g.key}:${g.story} @${d}${r.trigger ? `〔點「${r.trigger}」開〕` : ''} ${r.containerDesc ?? ''} ${side === 'top' ? '頂' : '底'} = ${r[side]}px,應 ${want}(已定義情境的值變了 —— ${g.source})`)
      }
    }
  }
  return failures
}

/**
 * ① 邊緣標記實不實(閘不信任標記本身)。rows = auditRegions 的結果(帶 id / density / hits)。
 * ex.structural 有一筆對到這一區(hits 有它的 key、stories 對到這一則)→ 結構分區,不驗標記;key 記進 matched(過期判定用)。
 * 只看 structural:exceptions / pending 是「底改用別的值」,與標記實不實無關,對到也照驗。
 */
export function judgeRegions(rows, ex = null, matched = null) {
  const failures = []
  for (const r of rows) {
    const where = `${r.id} @${r.density} ${r.desc}`
    const structural = (ex?.structural ?? []).find((x) => (r.hits ?? []).includes(x.key) && storyMatches(x.stories, r.id))
    if (structural) { matched?.add(structural.key); continue }
    const dom = classifyFirst(r.f ?? {})
    if (!['bounded', 'unbounded', 'control-row'].includes(r.mark)) { failures.push(`${where} data-layout-region="${r.mark}":只能是 bounded / unbounded / control-row(element 不標)`); continue }
    // control-row(BL-081):有框區塊自己的控件列 —— 自己沒有框(有框就是另一塊有框的東西),裡面要有可操作的控件
    if (r.mark === 'control-row') {
      if (r.f?.framed) failures.push(`${where} 標 control-row,但它自己有框(邊框 / 底色 / 陰影)—— 控件列是有框區塊下方那一列控件,不是另一塊有框的東西`)
      if (!(r.items > 0)) failures.push(`${where} 標 control-row,但裡面找不到可操作的控件(按鈕 / 連結)—— 無從證明它是控件列`)
    }
    // bounded = 一整塊(layoutSpace.spec.md 總原則 ③ 第 2 條):(b) 自己有完整外框,或 (a) 格子 —— 裡面同一種有框的格子橫著並排兩格以上(pageKit gridOf)
    if (r.mark === 'bounded' && dom !== 'bounded' && !r.ring && !(r.grid >= 2)) failures.push(`${where} 標 bounded,但量不到完整外框(邊框 ${r.f?.border ?? '?'} 邊、自己的底色 ${r.f?.ownBg}、陰影 ${r.f?.shadow}),裡面也沒有兩格以上橫著並排的同一種有框格子(量到 ${r.grid ?? 0} 格)—— 標記不實,容器會照一整塊給 loose`)
    if (r.mark === 'unbounded') {
      // ring = 外框線畫在自己最上層(auditRegions ringOf):元素自己量不到框,那一圈線仍是看得見的框
      if (r.f?.framed || r.ring) failures.push(`${where} 標 unbounded,但它有框(邊框 / 底色 / 陰影${r.ring && !r.f?.framed ? ' / 畫在自己最上層的一整圈外框線' : ''})—— 有框照 bounded(規則 4 第 2 列 loose),不是 0`)
      if (!(r.items > 0)) failures.push(`${where} 標 unbounded,但裡面找不到清單項目 —— 無從證明「清單自帶上下內距」`)
      else if (!(r.firstOffset > TOL) || !(r.lastOffset > TOL)) failures.push(`${where} 標 unbounded,但第一列離上緣 ${r.firstOffset}px、最後一列離下緣 ${r.lastOffset}px —— 清單沒有自帶上下內距,容器給 0 會讓列貼邊(規格「常見誤解」第 3 條)`)
    }
  }
  return failures
}

/**
 * 自己有框的一塊(卡片 / 示範框 / 浮層 / 右側面板)最上面是靠上的文字 → 上方 tight(總原則 ③ 第 1 條)。rows = auditTextTops 的結果(帶 id / density / via / trigger)。
 * 只判 auditTextTops 找到的那一種:上內距寫在框自己或框裡的包層上、文字緊貼那個內距。比的是那個內距,不是文字離框的距離。
 */
export function judgeTextTops(rows) {
  const failures = [], instrument = []
  for (const r of rows) {
    const where = `${r.id} @${r.density}${r.trigger ? `(點「${r.trigger}」之後)` : ''} ${r.desc}`
    if (![r.padTop, r.tight].every(Number.isFinite)) { instrument.push(`${INSTRUMENT_FAIL_MARKER}:${where} 讀不到上內距或 --layout-space-tight(${r.padTop} / ${r.tight})`); continue }
    if (r.padTop - r.tight > TOL) failures.push(`${where} 上內距 ${r.padTop}px,應 ${r.tight}(總原則 ③ 第 1 條:自己有框、最上面是靠上的文字 → 上方 tight;最上面的字 =「${r.text}」)`)
  }
  return { failures, instrument }
}

/** 觸發點點了沒開 role=dialog:登記過 → 沒事;沒登記 → 儀器失效(不默默略過)。回 { instrument, matched } */
export function judgeTriggerMiss(r, ex) {
  const hit = ex.triggers.find((x) => storyMatches(x.stories, r.id) && (x.trigger === '*' || (r.trigger ?? '').includes(x.trigger)))
  if (hit) return { instrument: [], matched: [hit.key] }
  if (r.err) return { instrument: [`${INSTRUMENT_FAIL_MARKER}:${r.id} @${r.density} 點「${r.trigger ?? '?'}」量不到它可能打開的東西:${r.err} —— 不默默略過;確定它不開浮層就登記在 ${EXCEPTIONS_PATH} triggers(寫理由)`], matched: [] }
  return { instrument: [`${INSTRUMENT_FAIL_MARKER}:${r.id} @${r.density} 點了觸發點「${r.trigger ?? '?'}」沒有出現 role=dialog —— 量不到它打開的東西;打開的不是對話框就登記在 ${EXCEPTIONS_PATH} triggers(寫理由)`], matched: [] }
}

/** 過期:完整跑時每一筆登記都要對到東西。 */
export function judgeStale(ex, matched) {
  const failures = []
  for (const kind of ['structural', 'exceptions', 'pending', 'triggers']) for (const x of ex[kind]) if (!matched.has(x.key)) failures.push(`${EXCEPTIONS_PATH} ${kind} ${x.key} 對不到任何${kind === 'triggers' ? '觸發點' : '容器'} —— 過期(修好了或範例換了),刪掉這一筆`)
  return failures
}

/** 穩定序列化(key 排序),整筆比對用 */
const stable = (v) => (Array.isArray(v) ? `[${v.map(stable).join(',')}]` : v && typeof v === 'object' ? `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${stable(v[k])}`).join(',')}}` : JSON.stringify(v))

/**
 * 只准變少:bases = [{ label, data | null }](與 main 的分岔點 + HEAD)。**每一個**有檔的基準都要過(2026-11-17 A102 審查 MF4:
 * 只比 key 時,改一筆舊登記的 stories / container / trigger 就等於新增例外;只要任一基準有這個 key 就放行時,先 commit 再跑就繞過 —— M37「key 還在」≠「例外沒有變多」)。
 *   - 基準沒有這個 key → 新增:要 userQuote + quoteDate。
 *   - 基準有、整筆(穩定序列化,含種類)相同 → 沒事。
 *   - 只有 stories 變成原本的子集、其他欄位都相同 → 變少,沒事。
 *   - 其他任何改動(放寬 stories、改 container / trigger / want / 種類…)→ 等於新增:要帶**新的** userQuote + quoteDate(與基準那一筆不同的一句),沿用舊原話不算。
 * 刪除不用。
 */
export function judgeLedgerGrowth(ex, bases) {
  const withFile = bases.filter((b) => b.data)
  if (!withFile.length) return []
  const KINDS = ['structural', 'exceptions', 'pending', 'triggers']
  const failures = []
  const quoted = (x) => !userQuoteProblem(x)
  for (const kind of KINDS) for (const x of ex[kind]) {
    const added = [], changed = []
    for (const b of withFile) {
      const oldKind = KINDS.find((k) => (b.data[k] ?? []).some((o) => o.key === x.key))
      if (!oldKind) { if (!quoted(x)) added.push(b.label); continue }
      const o = b.data[oldKind].find((y) => y.key === x.key)
      if (oldKind === kind && stable(o) === stable(x)) continue
      const { stories: os, ...oRest } = o, { stories: xs, ...xRest } = x
      if (oldKind === kind && stable(oRest) === stable(xRest) && Array.isArray(os) && Array.isArray(xs) && xs.every((s) => os.includes(s))) continue
      if (quoted(x) && (x.userQuote !== o.userQuote || x.quoteDate !== o.quoteDate)) continue
      const fields = [...new Set([...Object.keys(o), ...Object.keys(x)])].filter((f) => stable(o[f]) !== stable(x[f]))
      changed.push(`${b.label}(${oldKind !== kind ? `種類 ${oldKind} → ${kind}` : `改了 ${fields.join(' / ')}`})`)
    }
    if (added.length) failures.push(`${EXCEPTIONS_PATH} 新增 ${kind} ${x.key}(${added.join(' / ')} 沒有這一筆)—— 例外只准變少;新的例外要帶 userQuote(user 逐字)+ quoteDate,AI 不能自己加`)
    if (changed.length) failures.push(`${EXCEPTIONS_PATH} 改寫 ${kind} ${x.key}:與 ${changed.join(';')} 那一筆不同 —— 例外只准變少;放寬或改寫既有登記等於新增例外,要帶新的 userQuote(user 逐字)+ quoteDate(沿用舊原話不算),只有刪掉、或只把 stories 縮成原本的子集不用`)
  }
  return failures
}

/** 兩種密度在頁面根讀到同一個 loose = 密度沒套上 */
export function judgeDensity(rows) {
  const out = []
  for (const id of new Set(rows.map((r) => r.id))) {
    const looses = DENSITIES.map((d) => rows.find((r) => r.id === id && r.density === d && r.rootLoose > 0)?.rootLoose)
    if (looses.every((x) => x > 0) && looses[0] === looses[1]) out.push(`${INSTRUMENT_FAIL_MARKER}:${id} 兩種密度在頁面根讀到同一個 loose(${looses[0]})—— 密度沒套上`)
  }
  return out
}

/** --shard=i/n(i 從 0 起)→ { i, n } 或 { error }。沒給 = 不分片。 */
export function parseShard(spec) {
  if (spec === null || spec === undefined) return { i: 0, n: 1 }
  const m = /^(\d+)\/(\d+)$/.exec(String(spec))
  if (!m || Number(m[2]) < 1 || Number(m[1]) >= Number(m[2])) return { error: `--shard=${spec} 不合法(要 i/n,0 ≤ i < n,例 0/2)` }
  return { i: Number(m[1]), n: Number(m[2]) }
}

/** 分片:story id 依字碼穩定排序後取模(同一族的 story 排在一起,取模把它們輪流分到各片,重的那族 —— 月曆 —— 不會全擠在同一片)。 */
export const shardIds = (ids, { i, n }) => [...ids].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)).filter((_, k) => k % n === i)

/**
 * 分片時這一片判得了哪幾筆登記的「過期」:那一筆的 stories 對到的 story(全建置)全部在這一片 → 這一片判;
 * 跨片的那幾筆(例:stories 是 * 的 FileViewer 結構列)任何一片都看不到全貌,不判(印出來;不分片的完整跑才判)。對不到任何 story 的歸第 1 片判。
 */
export function staleOwner(ex, allIds, mine, shard) {
  const own = new Set(), spanning = []
  for (const kind of ['structural', 'exceptions', 'pending', 'triggers']) for (const x of ex[kind]) {
    const hit = allIds.filter((id) => storyMatches(x.stories, id))
    if (!hit.length ? shard.i === 0 : hit.every((id) => mine.has(id))) own.add(x.key)
    else if (hit.some((id) => mine.has(id)) || shard.n === 1) spanning.push(x.key)
  }
  return { own, spanning }
}

/** 全部判定(呼叫端與 selftest 共用)。staleKeys:分片時這一片判得了過期的登記(null = 全部) */
export function judgeAll({ rows, regions, textTops = [], triggerMisses, ex, bases, full, staleKeys = null, extraMatched = [], scanned = null, guards = GUARDS }) {
  const failures = [], instrument = [], matched = new Set()
  failures.push(...judgeGuards(rows, scanned ?? new Set(rows.map((r) => r.id)), guards))
  let measured = 0, pending = 0, empty = 0, viaTrigger = 0
  for (const r of rows) {
    const j = judgeRow(r, ex)
    failures.push(...j.failures); instrument.push(...j.instrument)
    j.matched.forEach((k) => matched.add(k))
    if (j.pending) pending++
    if (j.empty) empty++
    if (!r.err && !r.wrapper && !j.skipped) { measured++; if (r.via !== 'initial') viaTrigger++ }
  }
  for (const r of triggerMisses) { const j = judgeTriggerMiss(r, ex); instrument.push(...j.instrument); j.matched.forEach((k) => matched.add(k)) }
  failures.push(...judgeRegions(regions, ex, matched))
  const tops = judgeTextTops(textTops)
  failures.push(...tops.failures); instrument.push(...tops.instrument)
  instrument.push(...judgeDensity(rows.filter((r) => !r.err)))
  failures.push(...judgeLedgerGrowth(ex, bases))
  extraMatched.forEach((k) => matched.add(k))
  if (full) {
    const scoped = staleKeys ? Object.fromEntries(['structural', 'exceptions', 'pending', 'triggers'].map((k) => [k, ex[k].filter((x) => staleKeys.has(x.key))])) : ex
    failures.push(...judgeStale(scoped, matched))
    if (textTops.length === 0) instrument.push(`${INSTRUMENT_FAIL_MARKER}:這一趟(完整跑或其中一片)一個「自己有框、最上面是文字」的框都沒量到 —— 儀器失效,不當綠燈`)
    if (measured === 0) instrument.push(`${INSTRUMENT_FAIL_MARKER}:這一趟(完整跑或其中一片)一個容器都沒量到 —— 儀器失效,不當綠燈`)
    if (viaTrigger === 0) instrument.push(`${INSTRUMENT_FAIL_MARKER}:這一趟(完整跑或其中一片)沒有任何一個容器是點開觸發點才量到的 —— 點開那一步沒在起作用(A18 那則就是點開才看得到)`)
  }
  return { failures: [...new Set(failures)], instrument: [...new Set(instrument)], counts: { measured, pending, empty, viaTrigger, regions: regions.length, textTops: textTops.length } }
}

// ═══════════════════════════════════════════════════════════════════════════
// Node 端:讀例外檔與基準、開瀏覽器量
// ═══════════════════════════════════════════════════════════════════════════

const git = (args) => execFileSync('git', args, { cwd: REPO, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })

/** 只准變少的基準:與 main 的分岔點 + HEAD(同一個 commit 只算一次)。回 { bases } 或 { error } */
export function readBases(mainRef = MAIN_REF) {
  let mb
  try { mb = git(['merge-base', 'HEAD', mainRef]).trim() } catch (e) {
    return { error: `算不出 HEAD 與 ${mainRef} 的分岔點(簽出要 fetch-depth: 0):${String(e.stderr ?? e.message).split('\n')[0].slice(0, 120)}` }
  }
  const out = [], seen = new Set()
  const paths = createGitPathReader({ root: REPO })
  for (const [ref, label] of [[mb, `與 ${mainRef} 的分岔點`], ['HEAD', 'HEAD']]) {
    let sha
    try { sha = git(['rev-parse', '--verify', '--quiet', `${ref}^{commit}`]).trim() } catch { return { error: `讀不到 ${label}(${ref})` } }
    if (seen.has(sha)) continue
    seen.add(sha)
    // 例外檔跟著改名走(lib/git-path-at-rev.mjs):BL-315 把它從 scripts/ 搬進 scripts/data/,分岔點還在舊路徑 ——
    // 用新路徑讀不到就當「分岔點沒有例外檔」,只准變少的比對只剩 HEAD 自己比自己(M37:搬走了 ≠ 沒有)。
    // null 只在「那時候確定沒有這個檔」;其餘讀不到 = 量不到。
    let data = null
    try {
      const shown = paths.readAt(sha, EXCEPTIONS_PATH)
      if (shown) data = JSON.parse(shown.text)
    } catch (e) {
      return { error: `讀不到 ${label} 的例外檔:${String(e.stderr ?? e.message).split('\n')[0].slice(0, 120)}` }
    }
    out.push({ label: `${label} ${sha.slice(0, 8)}`, data })
  }
  return { bases: out }
}

const noRunningAnimation = () => document.getAnimations().every((a) => a.playState !== 'running' || a.effect?.getComputedTiming?.().iterations === Infinity)

async function openAt(page, origin, notFound, id, density) {
  const url = `${origin}/iframe.html?id=${encodeURIComponent(id)}&viewMode=story&globals=${encodeURIComponent(`theme:light;density:${density}`)}`
  await openStory(page, url, { label: `${id} @${density}`, notFound, settleFrames: 3, timeoutMs: 30_000 })
  await page.mouse.move(0, 0)
  try { await page.waitForFunction(noRunningAnimation, null, { timeout: 10_000 }) } catch { throw new StoryRenderInstrumentError({ storyId: `${id} @${density}`, url, kind: 'animation', reason: '10 秒內動畫沒跑完' }) }
  await installPageKit(page)
}

/**
 * 點開一層之後、量之前:動畫跑完、對話框裡看得到的圖到齊(載入成功或失敗都算到)、版面連續 3 格沒有變動,才量(BL-262)。
 * 檢視器依圖的原尺寸置中縮放 —— 只等動畫時量在縮放之前,同一份建置兩次 `--dump` 的 top 最多差 88px(底不受影響,所以閘一直是綠的)。
 */
const openedImagesArrived = () => [...document.querySelectorAll('[role=dialog] img, [role=alertdialog] img')].every((img) => {
  const r = img.getBoundingClientRect()
  return img.complete || r.bottom <= 0 || r.right <= 0 || r.top >= innerHeight || r.left >= innerWidth
})
async function settleOpened(page, id, density, trigger, waitImages = true) {
  const fail = (kind, what) => new StoryRenderInstrumentError({ storyId: `${id} @${density}`, url: page.url(), kind, reason: `點「${trigger}」之後 10 秒內${what}` })
  try { await page.waitForFunction(noRunningAnimation, null, { timeout: 10_000 }) } catch { throw fail('animation', '動畫沒跑完') }
  if (waitImages) try { await page.waitForFunction(openedImagesArrived, null, { timeout: 10_000 }) } catch { throw fail('images', '圖沒到齊') }
  if (!(await settleAfterInteraction(page, { frames: 3 })).ok) throw fail('not-stable', '版面沒停下來')
}

async function measureRound(page, extra, exSel) {
  const found = await page.evaluate(discoverContainers)
  const rows = []
  for (const c of found) {
    let r
    try { r = await page.evaluate(probeContainer, { k: c.k, followStep: FOLLOW_STEP, exSel }) } catch (e) { r = { err: String(e.message).split('\n')[0].slice(0, 200) } }
    rows.push({ ...extra, src: c.src, ...r })
  }
  const regions = (await page.evaluate(auditRegions, exSel)).map((x) => ({ ...extra, ...x }))
  const textTops = (await page.evaluate(auditTextTops)).map((x) => ({ ...extra, ...x }))
  return { rows, regions, textTops }
}

/** 頁面端:觸發點裡另一個有自己行為、中心點得到的東西(Tag 移除鈕、按鈕、連結)→ { position(相對觸發點 padding box), hit };沒有 = null。只給 clickAt: 'inner' */
const innerControlInPage = (el) => {
  el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' })
  const box = el.getBoundingClientRect()
  for (const inner of el.querySelectorAll('[data-collection-remove], button, a[href], [role="button"]')) {
    const r = inner.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2
    if (r.width < 1 || !inner.contains(document.elementFromPoint(x, y))) continue
    return { position: { x: x - box.left - el.clientLeft, y: y - box.top - el.clientTop }, hit: inner.getAttribute('aria-label') || inner.tagName.toLowerCase() }
  }
  return null
}

/**
 * 一則 story × 一種密度:開頁量一次,再對每個觸發點「重開 → 先把現有容器打標記 → 點 → 等新的 role=dialog → 只量新出現的」。
 * triggers: false 只給 --selftest δ(證明點開這一步必要)。beforeMeasure(page) 只給 --selftest 注入破法。
 * 觸發點按「它自己的表面」(lib/launch-browser.mjs ownSurfacePosition,2026-11-17 A103):正中央可能落在欄位裡另一個有自己行為的東西上 ——
 * 當時 DataTable「進階篩選 — 各種狀態」寬鬆密度第一個「類別 篩選值」欄位窄到 186px,正中央 x 499 正好是 Tag「移除 Electronics」(489..505),
 * 按下去是把那個標籤拿掉、不是打開選單,於是被記成「點了不開」(標準密度欄位 206px、正中央 501 剛好在 × 右邊,沒事)。
 * 產品與範例都對(按 × 本來就是移除);錯的是量具按的位置 —— 同 overlay-footer-gutter / select-all-footer 閘 2026-10-01 改用這支的理由。
 * 被蓋住的觸發點(2026-11-29,取代例外檔 triggers 的 *-covered 整則略過):點之前先打觸發點正中央(elementFromPoint)——
 * 命中的不在觸發點裡、而且它或祖先是層級表的浮層列(overlayLayersFromSpec:並存遮罩 / 並存 modal / AI agent 浮層 / 一般 modal 與錨定浮層)
 * = 被一開頁就開著的浮層蓋住,本來就點不到(modal 該有的樣子)→ 記進 triggerCovered(印出是哪一層)、不點、不算儀器失效;
 * 被不是浮層的東西蓋住 = 真的蓋錯了 → 照舊紅(triggerMisses,指名蓋住它的元素)。每次跑都重新證明「真的被蓋住」,
 * 而且只略過被蓋住的那幾個 —— 常駐區(例:AI agent 面板)裡沒被蓋住的觸發點照樣點開去量。
 * 共用一個浮層的觸發點(2026-12-01,χ;取代例外檔 triggers 的 datepicker-range-already-open):點之前同一個父元素底下已有展開的
 * dialog 觸發點、一開頁就開著的浮層還在(expandedSiblingInPage),點了之後展開移到被點的這一個、那個浮層仍在、沒有新的 role=dialog
 *(triggerOutcomeInPage 'shared')→ 記進 triggerShared(印出來)、不算點不開 —— 那個浮層初始那一輪已經量過;前提或結果任一不成立照舊紅。
 * clickAt: 'inner' 與 explore: false 只給 --selftest ζ(對照組:按欄位裡另一個有自己行為的東西就打不開;不跑一般按鈕那一輪)。
 * 'inner' 只點裡面有這種東西的觸發點,點了哪幾個記進 innerTargets;一個都沒有由 ζ 判儀器失效,不默默當過。
 * waitImages: false 只給 --selftest「圖晚到」(對照組:不等圖就量到圖還沒到的位置)。
 * 判成「不是浮層的東西蓋住」之前等到穩定(2026-12-23,CI 51368428255):同一則同一個觸發點,標準密度量到遮罩、寬鬆密度那一次只取樣一下
 * 卻命中 <html>(遮罩沒蓋到);本機同一份建置高負載重開 75 次都是遮罩,成因沒有重現。所以連續看最多 coverSettleMs:一直是 → 照舊紅
 *(附當時的遮罩 / 對話框狀態);中途變成浮層蓋住或沒被蓋 → 照後來的判,並記進 triggerLate 印出來,不默默帶過。0 只給 --selftest 當對照組。
 * beforeTrigger(page) 只給 --selftest τ:每個觸發點重開之後、判定蓋住之前注入(普通 div 蓋住 / 拿掉遮罩)。
 */
export async function measureStory(page, origin, notFound, id, density, { exSel, triggers = true, beforeMeasure = null, beforeTrigger = null, clickAt = 'own', explore = true, waitImages = true, clickOnly = null, measureSwitch = true, coverSettleMs = 5000 } = {}) {
  const rows = [], regions = [], textTops = [], triggerMisses = [], triggerCovered = [], triggerShared = [], triggerLate = [], innerTargets = [], triggerRepeats = []
  await openAt(page, origin, notFound, id, density)
  if (beforeMeasure) await beforeMeasure(page)
  const first = await measureRound(page, { id, density, via: 'initial' }, exSel)
  rows.push(...first.rows); regions.push(...first.regions); textTops.push(...first.textTops)
  if (!triggers) return { rows, regions, textTops, triggerMisses, triggerCovered, triggerShared, triggerLate }
  const labels = await page.evaluate((sel) => [...document.querySelectorAll(sel)].filter((el) => { const r = el.getBoundingClientRect(); return r.width > 1 && r.height > 1 }).map((el) => (el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40)), TRIGGERS)
  const capFail = (reason) => { throw new StoryRenderInstrumentError({ storyId: `${id} @${density}`, url: page.url(), kind: 'trigger-cap', reason }) }
  const repeats = labels.length > TRIGGER_CAP ? await page.evaluate(repeatedDaysInPage, TRIGGERS) : null
  if (labels.length > TRIGGER_CAP && (!repeats || repeats.rest > TRIGGER_CAP)) capFail(`觸發點 ${labels.length} 個${repeats ? `(扣掉同一種日期鈕 ${repeats.days} 個還有 ${repeats.rest} 個)` : ''},超過上限 ${TRIGGER_CAP}(調高 TRIGGER_CAP,不默默只量前面幾個)`)
  const repPopups = []
  if (repeats) triggerRepeats.push({ id, density, days: repeats.days, clicked: repeats.reps.map((i) => labels[i]) })
  for (const i of repeats?.picks ?? labels.keys()) {
    await openAt(page, origin, notFound, id, density)
    await page.evaluate(discoverContainers) // 先把現有容器打標記 → 點開之後只回新出現的
    const label = await page.evaluate(({ sel, i }) => {
      const els = [...document.querySelectorAll(sel)].filter((el) => { const r = el.getBoundingClientRect(); return r.width > 1 && r.height > 1 })
      const el = els[i]; if (!el) return null
      el.setAttribute('data-lbe-trigger', '')
      return (el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40)
    }, { sel: TRIGGERS, i })
    if (label === null) { triggerMisses.push({ id, density, trigger: labels[i], err: '重開之後找不到同一個觸發點' }); continue }
    if (beforeTrigger) await beforeTrigger(page)
    let cover = await page.evaluate(triggerCoverInPage, overlayLayers())
    if (cover && !cover.overlay && coverSettleMs > 0) {
      const first = { by: cover.by, page: await page.evaluate(overlayStateInPage) }, from = Date.now()
      while (cover && !cover.overlay && Date.now() - from < coverSettleMs) {
        await page.evaluate(() => new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res))))
        cover = await page.evaluate(triggerCoverInPage, overlayLayers())
      }
      if (!cover || cover.overlay) triggerLate.push({ id, density, trigger: label, first, ms: Date.now() - from, then: cover ? cover.by : '沒被蓋住' })
      else cover = { ...cover, by: `${cover.by},${coverSettleMs / 1000} 秒都一樣;當時 ${first.page}` }
    }
    if (cover?.overlay) { triggerCovered.push({ id, density, trigger: label, layer: cover.layer, z: cover.z, by: cover.by }); continue }
    if (cover) { triggerMisses.push({ id, density, trigger: label, err: `觸發點正中央被不是浮層的元素蓋住(${cover.by});層級表的浮層列都不是它的祖先 —— 蓋錯了,不是 modal` }); continue }
    await page.evaluate(() => { for (const d of document.querySelectorAll('[role=dialog], [role=alertdialog]')) d.setAttribute('data-lbe-seen', '') })
    const sibling = await page.evaluate(expandedSiblingInPage) // 共用浮層(χ):點之前先記下;不是這種情況 = null
    const trig = page.locator('[data-lbe-trigger]').first()
    const inner = clickAt === 'inner' ? await trig.evaluate(innerControlInPage) : null
    if (clickAt === 'inner') { if (!inner) continue; innerTargets.push({ trigger: label, hit: inner.hit }) }
    const at = inner ?? await ownSurfacePosition(await trig.elementHandle())
    const position = at.position
    try { await trig.click({ timeout: 3000, position }) } catch {
      try { await trig.click({ timeout: 3000, force: true, position }) } catch { await page.evaluate(() => document.querySelector('[data-lbe-trigger]')?.focus()); await page.keyboard.press('Enter') }
    }
    // 等元素本身:新的 role=dialog 出現,或(只在點之前成立 χ 前提時)展開移到被點的這一個、一開頁就開著的那個浮層還在
    const outcome = await page.waitForFunction(triggerOutcomeInPage, sibling?.seenCount ?? null, { timeout: 5000 }).then((h) => h.jsonValue(), () => null)
    // 新浮層與 aria-expanded 在同一次渲染裡出現;判成共用之後再隔兩個影格看一次,有新的 role=dialog 就照常量它(不讓 χ 吃掉真的新浮層)
    let settled = outcome
    if (outcome === 'shared') {
      await page.evaluate(() => new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res))))
      settled = await page.evaluate(triggerOutcomeInPage, sibling.seenCount)
    }
    if (settled === 'shared') { triggerShared.push({ id, density, trigger: label, with: sibling.label }); continue }
    if (settled !== 'dialog') { triggerMisses.push({ id, density, trigger: label }); continue }
    if (repeats?.reps.includes(i)) {
      // 代表開的要是同一種浮層,不是的話沒點到的那些就不能算量過
      repPopups.push(await page.evaluate(() => [...document.querySelectorAll('[role=dialog], [role=alertdialog]')].filter((d) => !d.hasAttribute('data-lbe-seen')).map((d) => `${d.getAttribute('role')}[${[...d.attributes].map((a) => a.name).filter((n) => n.startsWith('data-') && !n.startsWith('data-lbe')).sort().join(' ')}]`).join('、')))
      if (repPopups.at(-1) !== repPopups[0]) capFail(`觸發點 ${labels.length} 個,超過上限 ${TRIGGER_CAP};日期鈕開的不是同一種浮層:${repPopups[0]} / 「${label}」${repPopups.at(-1)}`)
    }
    await page.mouse.move(0, 0)
    await settleOpened(page, id, density, label, waitImages)
    await installPageKit(page)
    if (beforeMeasure) await beforeMeasure(page)
    const got = await measureRound(page, { id, density, via: `trigger#${i}`, trigger: label }, exSel)
    rows.push(...got.rows); regions.push(...got.regions); textTops.push(...got.textTops)
  }
  // 一般按鈕 / 選單項目打開的浮層(2026-11-17 A102 審查 MF1:Empty「建立任務」、TreeView「重新命名」、DataTable 列動作 —— 只點 aria-haspopup="dialog" 時量不到、也不報)
  if (!explore) return { rows, regions, textTops, triggerMisses, triggerCovered, triggerShared, triggerLate, triggerRepeats, innerTargets }
  const opened = await exploreClicks(page, origin, notFound, id, density, { exSel, beforeMeasure, pristine: labels.length === 0, waitImages, clickOnly, measureSwitch })
  rows.push(...opened.rows); regions.push(...opened.regions); textTops.push(...opened.textTops); triggerMisses.push(...opened.triggerMisses)
  return { rows, regions, textTops, triggerMisses, triggerCovered, triggerShared, triggerLate, triggerRepeats }
}

/**
 * 頁面端:列出 story 根節點裡的一般按鈕(button / role=button,沒有 aria-haspopup —— dialog 觸發點上面那一輪點過、menu 觸發點走選單那一輪)
 * 與選單觸發點(aria-haspopup="menu")。同一則裡字一樣的只留第一個(表格每一列的「編輯」是同一個動作)。hover 才顯示(opacity-0)的也算,
 * display:none / 停用的不算。打上 data-lbe-btn / data-lbe-menu = 序號,回 { buttons: [label], menus: [label] }。
 */
export const listClickables = () => {
  const root = document.querySelector('#storybook-root')
  for (const el of document.querySelectorAll('[data-lbe-btn], [data-lbe-menu]')) { el.removeAttribute('data-lbe-btn'); el.removeAttribute('data-lbe-menu') }
  const lab = (el) => (el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40)
  const ok = (el) => el.getClientRects().length > 0 && !el.disabled && el.getAttribute('aria-disabled') !== 'true' && !el.closest('[inert]')
  const pick = (sel, attr) => {
    // 字一樣的取「使用者碰得到的那一顆」(2026-12-22):窄視窗的 Menu 浮層打開時,底下那份側欄還在頁面上、整段 aria-hidden,
    // 兩份各有一顆同名的帳號列;取文件順序第一顆會點到底下那顆,它本來就不開(浮層只從碰得到的那一份開)
    const found = new Map()
    for (const el of root ? document.querySelectorAll(sel) : []) {
      if (!ok(el)) continue
      const covered = Boolean(el.closest('[aria-hidden="true"]'))
      if (!root.contains(el) && covered) continue
      const l = `${el.getAttribute('role') ?? el.tagName}|${lab(el)}`
      const had = found.get(l)
      if (!had && root.contains(el)) found.set(l, { el, covered })
      else if (had?.covered && !covered) found.set(l, { el, covered })
    }
    return [...found.values()].map(({ el }, i) => { el.setAttribute(attr, String(i)); return lab(el) })
  }
  return {
    buttons: pick('button:not([aria-haspopup]), [role=button]:not([aria-haspopup]), button[aria-haspopup="false"]', 'data-lbe-btn'),
    menus: pick('[aria-haspopup="menu"]', 'data-lbe-menu'),
  }
}

/** 頁面端:點一下(DOM click,不受遮擋 / opacity 影響)、等兩個影格,回「有沒有打開新東西」:新的 role=dialog / alertdialog,或新的容器。 */
export const clickAndSee = async ({ sel, menuItem }) => {
  const frames = () => new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)))
  if (!window.__lbeGuard) {
    window.__lbeGuard = true
    window.addEventListener('submit', (e) => e.preventDefault(), true) // 表單送出不換頁(React 的 onSubmit 照跑)
    // 點連結不換頁(2026-12-18):選單裡的連結項(<a href> 本身是 menuitem)點了會導航、整頁不見,本閘就量不到同一則其餘的入口。
    // 掛在 window 的冒泡階段:React 掛在根節點的處理(Radix 選單項的 onSelect、router Link 自己的 onClick)先照跑,只擋瀏覽器預設的導航;
    // 連結打開的浮層本來就在檔頭「量不到」那一列,不因此少量任何東西。
    window.addEventListener('click', (e) => { if (e.target instanceof Element && e.target.closest('a[href]')) e.preventDefault() })
    window.open = () => null
  }
  const NEW = '[role=dialog]:not([data-lbe-seen]), [role=alertdialog]:not([data-lbe-seen]), [data-layout-body]:not([data-lbe-c]), [data-slot="surface-body"]:not([data-lbe-c]), [data-dialog-body]:not([data-lbe-c]), [data-sheet-body]:not([data-lbe-c])'
  const seenNow = () => [...document.querySelectorAll(NEW)].filter((d) => d.getBoundingClientRect().height > 2)
  let el = document.querySelector(sel)
  if (menuItem !== undefined && menuItem !== null) {
    // 選單:先開選單(Radix 在 pointerdown 開),再點第 menuItem 個項目(子選單觸發點、停用的不算)
    if (!el || !el.isConnected) return { detached: true }
    // 選單還開著(上一個項目點了不關,例:勾選項)就不再按 —— Radix 的觸發點按一下是切換,會把它關掉
    const openMenu = () => [...document.querySelectorAll('[role=menu][data-state=open]')].find((m) => m.getBoundingClientRect().height > 2)
    if (!openMenu()) { el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0, pointerType: 'mouse' })); await frames() }
    // 左鍵不開、右鍵才開的選單(AgentPanel 入口鈕:左鍵開面板,右鍵 / Shift+F10 開選單)
    if (!openMenu()) { el.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2 })); await frames() }
    const menu = openMenu()
    if (!menu) return { noMenu: true }
    const items = [...menu.querySelectorAll('[role=menuitem], [role=menuitemcheckbox], [role=menuitemradio]')]
      .filter((x) => !x.hasAttribute('aria-haspopup') && !x.hasAttribute('data-disabled') && x.getAttribute('aria-disabled') !== 'true')
    const labs = []
    const uniq = items.filter((x) => { const l = (x.textContent ?? '').trim(); if (labs.includes(l)) return false; labs.push(l); return true })
    if (menuItem === -1) return { items: labs.map((l) => l.replace(/\s+/g, ' ').slice(0, 40)) }
    el = uniq[menuItem]
    if (!el) return { detached: true }
  }
  if (!el || !el.isConnected) return { detached: true }
  const before = new Set(seenNow())
  el.click()
  await frames()
  const fresh = seenNow().filter((d) => !before.has(d))
  return { opened: fresh.length > 0 }
}

/**
 * 頁面端:在目前這一頁接著點還沒點過的開頁按鈕(字),每點一個等兩個影格看有沒有打開新東西;打開了就停。回 { done, opened, sig | exhausted | timeUp }。
 * 同一則裡打開的東西「長得一樣」(sigs 裡已有:每個容器的宣告 / 最後一個子元素的標籤、class 前四個、邊緣標記 —— 規則 4 看的就是這兩樣;
 * 浮層裡沒有可辨認的容器時改比浮層名稱去掉數字)= 量過了
 * (月曆每一天打開的都是同一個「新事件」對話框):按 Escape 關掉、等它真的不見了才在同一頁接著點;關不掉 → 回 { opened, dup } 讓呼叫端重開。
 */
export const clickRun = async ({ initial, tried, budgetMs, sigs = [], regions = null }) => {
  const frames = () => new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)))
  if (!window.__lbeGuard) {
    window.__lbeGuard = true
    window.addEventListener('submit', (e) => e.preventDefault(), true) // 表單送出不換頁(React 的 onSubmit 照跑)
    // 點連結不換頁(2026-12-18):選單裡的連結項(<a href> 本身是 menuitem)點了會導航、整頁不見,本閘就量不到同一則其餘的入口。
    // 掛在 window 的冒泡階段:React 掛在根節點的處理(Radix 選單項的 onSelect、router Link 自己的 onClick)先照跑,只擋瀏覽器預設的導航;
    // 連結打開的浮層本來就在檔頭「量不到」那一列,不因此少量任何東西。
    window.addEventListener('click', (e) => { if (e.target instanceof Element && e.target.closest('a[href]')) e.preventDefault() })
    window.open = () => null
  }
  const NEW = '[role=dialog]:not([data-lbe-seen]), [role=alertdialog]:not([data-lbe-seen]), [data-layout-body]:not([data-lbe-c]), [data-slot="surface-body"]:not([data-lbe-c]), [data-dialog-body]:not([data-lbe-c]), [data-sheet-body]:not([data-lbe-c])'
  const seenNow = () => [...document.querySelectorAll(NEW)].filter((d) => d.getBoundingClientRect().height > 2)
  const SEL = 'button:not([aria-haspopup]), [role=button]:not([aria-haspopup]), button[aria-haspopup="false"]'
  const lab = (el) => (el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40)
  const ok = (el) => el.getClientRects().length > 0 && !el.disabled && el.getAttribute('aria-disabled') !== 'true' && !el.closest('[inert]')
  const t = new Set(tried), done = [], t0 = performance.now()
  while (performance.now() - t0 < budgetMs) {
    const root = document.querySelector('#storybook-root')
    let target = null, label = null
    for (const el of root ? root.querySelectorAll(SEL) : []) {
      if (!ok(el)) continue
      const l = lab(el)
      if (initial.includes(l) && !t.has(l)) { target = el; label = l; break }
    }
    if (!target) return { done, exhausted: true }
    t.add(label); done.push(label)
    try { sessionStorage.setItem('lbe-tried', JSON.stringify([...t])) } catch { /* 沒有 sessionStorage 就不記 */ }
    const before = new Set(seenNow())
    target.click()
    await frames()
    const fresh = seenNow().filter((d) => !before.has(d))
    if (!fresh.length) {
      if (regions && window.__lbeNewRegions?.(regions).length) return { done, switched: label }
      continue
    }
    const CONT = '[data-layout-body], [data-slot="surface-body"], [data-dialog-body], [data-sheet-body]'
    const sig = fresh.map((d) => {
      const name = (d.getAttribute('aria-label') || document.getElementById(d.getAttribute('aria-labelledby') ?? '')?.textContent || '').replace(/\d+/g, '#').trim().slice(0, 40)
      const cs = d.matches(CONT) ? [d] : [...d.querySelectorAll(CONT)]
      return `${d.getAttribute('role') ?? d.tagName}:${cs.length ? '' : name}:${cs.map((x) => { const l = x.lastElementChild; return `${x.getAttribute('data-layout-body') ?? x.getAttribute('data-slot') ?? ''}>${l ? `${l.tagName}.${(l.getAttribute('class') ?? '').split(/\s+/).slice(0, 4).join('.')}${l.getAttribute('data-layout-region') ?? ''}` : '-'}` }).join(',')}`
    }).join('|')
    if (!sigs.includes(sig)) return { done, opened: label, sig }
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }))
    let gone = false
    for (let i = 0; i < 60 && !gone; i++) { await frames(); gone = fresh.every((d) => !d.isConnected || d.getBoundingClientRect().height <= 2) }
    if (!gone) return { done, opened: label, sig, dup: true }
  }
  return { done, timeUp: true }
}

/**
 * 頁面端:裝上「換出來的分區」的判法 —— 看得見、帶 data-layout-region、而且長相(標記、標籤、class、data-*,數字抹掉)不在 known 裡的那幾個。
 * 用長相不用節點:重畫會換節點,月曆換月、分頁換頁不該每次都算新的。
 */
export const installRegionProbe = () => {
  const sigOf = (el) => [el.tagName, el.getAttribute('class') ?? '', ...[...el.attributes].filter((a) => a.name.startsWith('data-') && !a.name.startsWith('data-lbe')).map((a) => `${a.name}=${a.value}`)].join('|').replace(/\d+/g, '#')
  window.__lbeNewRegions = (known) => {
    const out = []
    for (const el of document.querySelectorAll('[data-layout-region]')) {
      el.removeAttribute('data-lbe-new')
      if (el.getBoundingClientRect().height <= 2 || known.includes(sigOf(el))) continue
      el.setAttribute('data-lbe-new', '')
      out.push(sigOf(el))
    }
    return out
  }
}

/**
 * 一般按鈕與選單項目逐一點(每點開一個就量、重開頁面再點下一個;沒打開東西就在同一頁接著點,下一個被重畫掉了才重開)。
 * 點了沒打開東西、卻換出新的分區(切檢視、切分頁)→ 在這一頁當場驗那幾個分區的邊緣標記(2026-12-22):以前要等後面剛好有按鈕打開新浮層才順便量到,
 * 前面多一顆開同型對話框的按鈕,後面那顆就被當成同型略過,換出來的分區從此沒人量。clickOnly 只給 --selftest(只點這幾個字)。
 * 點了沒打開東西 = 這個按鈕本來就不開浮層,不報;打開了 → 量新出現的容器(與 aria-haspopup 那一輪同一套量法)。
 * 上限 CLICK_CAP:超過 → 儀器失效(不默默只點前面幾個)。
 */
async function exploreClicks(page, origin, notFound, id, density, { exSel, beforeMeasure, pristine = false, waitImages = true, clickOnly = null, measureSwitch = true }) {
  const rows = [], regions = [], textTops = [], triggerMisses = []
  const knownRegions = []
  // pristine:上面沒點過任何觸發點,頁面還是剛開的樣子(量測只打標記、暫改的樣式都還原)→ 第一次不必重開
  const fresh = async (reuse = false) => {
    if (!reuse) await openAt(page, origin, notFound, id, density)
    await page.evaluate(discoverContainers)
    await page.evaluate(() => { for (const d of document.querySelectorAll('[role=dialog], [role=alertdialog]')) d.setAttribute('data-lbe-seen', '') })
    await page.evaluate(installRegionProbe)
    return page.evaluate(listClickables)
  }
  /** 點了沒打開浮層之後:換出新的分區就驗它的邊緣標記(只驗新的那幾個,不重開頁) */
  const measureSwitched = async (via, trigger) => {
    if (!measureSwitch || !(await page.evaluate((known) => window.__lbeNewRegions?.(known).length ?? 0, knownRegions))) return
    await page.mouse.move(0, 0)
    await settleOpened(page, id, density, trigger, waitImages)
    await installPageKit(page)
    const sigs = await page.evaluate((known) => window.__lbeNewRegions(known), knownRegions) // 停下來之後才認
    const NEW = '(換出來的)'
    const got = await page.evaluate(auditRegions, [...exSel, { key: NEW, sel: '[data-lbe-new]' }])
    for (const x of got) if (x.hits.includes(NEW)) regions.push({ id, density, via, trigger, ...x, hits: x.hits.filter((h) => h !== NEW) })
    knownRegions.push(...new Set(sigs))
  }
  const measureOpened = async (via, trigger) => {
    await page.mouse.move(0, 0)
    await settleOpened(page, id, density, trigger, waitImages)
    await installPageKit(page)
    if (beforeMeasure) await beforeMeasure(page)
    const got = await measureRound(page, { id, density, via, trigger }, exSel)
    rows.push(...got.rows); regions.push(...got.regions); textTops.push(...got.textTops)
  }
  const see = async (arg) => {
    let timer
    const timeout = new Promise((res) => { timer = setTimeout(() => res({ lost: '點了之後 10 秒沒有回應' }), 10_000) })
    try { return await Promise.race([page.evaluate(clickAndSee, arg), timeout]) } catch (e) { return { lost: String(e.message).split('\n')[0].slice(0, 160) } } finally { clearTimeout(timer) }
  }
  let list = await fresh(pristine)
  knownRegions.push(...await page.evaluate(() => window.__lbeNewRegions([])))
  if (list.buttons.length + list.menus.length > CLICK_CAP) throw new StoryRenderInstrumentError({ storyId: `${id} @${density}`, url: page.url(), kind: 'click-cap', reason: `一般按鈕 + 選單觸發點 ${list.buttons.length + list.menus.length} 個(字不重複),超過上限 ${CLICK_CAP}(調高 CLICK_CAP,不默默只點前面幾個)` })
  // 要點的 = 開頁時的按鈕(字不重複)。在頁面裡一口氣接著點(clickRun):點了沒打開東西就在**目前這一頁**找下一個還沒點過的字,
  // 不重開 —— 點了會換掉後面按鈕的頁面(月曆換月、分頁),逐個重開、逐個來回會慢到不能跑;打開了東西就回來量、重開再接著點;
  // 目前這一頁找不到還沒點的字才重開一次,重開之後仍一個都找不到 → 儀器失效。點了頁面不見了(換頁 / 卡住)→ 儀器失效,點名是哪一個。
  const initial = clickOnly ? list.buttons.filter((l) => clickOnly.includes(l)) : list.buttons.slice()
  const tried = new Set(), sigs = []
  await page.evaluate(() => { try { sessionStorage.removeItem('lbe-tried') } catch { /* 沒有 sessionStorage 就不記 */ } })
  const run = async () => {
    let timer
    const timeout = new Promise((res) => { timer = setTimeout(() => res({ lost: '點了之後 15 秒沒有回應' }), 15_000) })
    try { return await Promise.race([page.evaluate(clickRun, { initial, tried: [...tried], budgetMs: 5000, sigs, regions: measureSwitch ? knownRegions : null }), timeout]) } catch (e) { return { lost: String(e.message).split('\n')[0].slice(0, 160) } } finally { clearTimeout(timer) }
  }
  let reopened = true
  for (let guard = 0; guard < initial.length * 3 + 20; guard++) {
    const res = await run()
    if (res.lost) {
      list = await fresh(); reopened = true
      const st = await page.evaluate(() => { try { return JSON.parse(sessionStorage.getItem('lbe-tried') ?? '[]') } catch { return [] } })
      const newly = st.filter((l) => initial.includes(l) && !tried.has(l))
      newly.forEach((l) => tried.add(l))
      triggerMisses.push({ id, density, trigger: newly.at(-1) ?? '?', kind: 'click', err: `點了之後頁面不見了(${res.lost})` })
      continue
    }
    res.done.forEach((l) => tried.add(l))
    if (res.opened) {
      if (!res.dup) { await measureOpened(`click#${initial.indexOf(res.opened)}`, res.opened); sigs.push(res.sig) }
      list = await fresh(); reopened = true; continue
    }
    if (res.switched) { await measureSwitched(`switch#${initial.indexOf(res.switched)}`, res.switched); reopened = false; continue }
    if (res.timeUp) { reopened = false; continue }
    const left = initial.filter((l) => !tried.has(l))
    if (!left.length) break
    if (reopened && !res.done.length) {
      for (const l of left) { tried.add(l); triggerMisses.push({ id, density, trigger: l, kind: 'click', err: '重開之後找不到同一個按鈕' }) }
      break
    }
    list = await fresh(); reopened = true
  }
  for (let t = 0; t < list.menus.length; t++) {
    list = await fresh()
    const tLabel = list.menus[t] ?? '?'
    const probe = await see({ sel: `[data-lbe-menu="${t}"]`, menuItem: -1 })
    if (!probe.items) { triggerMisses.push({ id, density, trigger: tLabel, kind: 'menu', err: probe.lost ? `點了之後頁面不見了(${probe.lost})` : '點了沒有出現 role=menu' }); continue }
    // 上一個項目沒打開東西就在同一頁再開選單點下一個;打開了(量完)或選單 / 項目不見了才重開
    let stale = true
    for (let j = 0; j < probe.items.length; j++) {
      if (stale) list = await fresh()
      let res = await see({ sel: `[data-lbe-menu="${t}"]`, menuItem: j })
      if (!stale && (res.detached || res.noMenu)) { list = await fresh(); res = await see({ sel: `[data-lbe-menu="${t}"]`, menuItem: j }) }
      const label = `${tLabel} → ${probe.items[j]}`
      if (res.detached || res.lost || res.noMenu) { triggerMisses.push({ id, density, trigger: label, kind: 'menu', err: res.lost ? `點了之後頁面不見了(${res.lost})` : '重開之後找不到同一個選單項目' }); stale = true; continue }
      if (res.opened) { await measureOpened(`menu#${t}.${j}`, label); stale = true } else { await measureSwitched(`menu-switch#${t}.${j}`, label); stale = false }
    }
  }
  return { rows, regions, textTops, triggerMisses }
}

const instrumentLine = (label, error) => {
  const message = String(error?.message ?? error).split('\n')[0]
  return message.includes(INSTRUMENT_FAIL_MARKER) ? message : `${INSTRUMENT_FAIL_MARKER}:story「${label}」沒有量到 —— ${message.slice(0, 240)}`
}

/** 重開也一樣的儀器失效(數量上限:同一份建置每次數到的一樣)—— 不重試 */
const NO_RETRY_KINDS = new Set(['trigger-cap', 'click-cap'])
/** 這次失敗值不值得關掉重開再量一次:瀏覽器掛掉,或 story 開不起來 / 錯誤頁(含 play 斷言失敗)/ 等不到渲染 / 動畫沒跑完這類儀器失效 */
export function isRetryableFailure(error) {
  if (/closed|crash|disconnected|Target/i.test(String(error?.message))) return true
  return error instanceof StoryRenderInstrumentError && !NO_RETRY_KINDS.has(error.kind)
}

/**
 * 一則 story × 一種密度:量一次;失敗 → 關掉重開(relaunch:換一個乾淨的瀏覽器),儀器失效類只重試**一次**,第二次仍失敗才記 INSTRUMENT-FAIL。
 * 2026-11-17(24408a62 第 0 片):decision-card-errors @lg 一次 play 斷言失敗(進場動畫第 0 格就斷言)整片 exit 2,前兩輪同一片都綠。
 * **判定標準不動**:重試只決定「這一則量不量得到」;量到之後的 rows / triggerMisses 照常交給 judgeAll,失敗那一次的量測一筆都不留(measureStory 只在成功時回傳)。
 * 重試一律印出來(不默默吞掉);呼叫端與 --selftest 共用這一支。crashed():分頁 / 瀏覽器已經斷線(訊息沒寫出來的掛掉)。回 { got, retried } 或 { instrument }。
 */
export async function measureWithRetry(label, attempt, relaunch, { log = () => {}, crashed = () => false } = {}) {
  let first = null
  for (let n = 0; n < 2; n++) {
    try {
      const got = await attempt()
      if (first) log(`  · 重試後量到:${label}(第一次:${instrumentLine(label, first).slice(0, 200)})`)
      return { got, retried: Boolean(first) }
    } catch (error) {
      const retryable = crashed() || isRetryableFailure(error)
      await relaunch() // 失敗的那一頁可能還卡著(點了之後沒回應、錯誤頁),換一個乾淨的瀏覽器(重試與下一則都用它)
      if (n === 0 && retryable) { first = error; continue }
      return { instrument: instrumentLine(label, error), retried: Boolean(first) }
    }
  }
  return { instrument: instrumentLine(label, first), retried: true } // 走不到(第二次一定 return);留著讓「沒有結果」不可能被當成綠
}

async function runScan(firstBrowser, server, exSel, shard = { i: 0, n: 1 }, ex = null) {
  const index = readServedStorybookIndex(server)
  const allIds = Object.values(index.entries ?? {}).filter((e) => e.type === 'story').map((e) => e.id)
  let ids = allIds
  if (ONLY) ids = ids.filter((id) => ONLY.includes(id))
  if (shard.n > 1) ids = shardIds(ids, shard)
  if (LIMIT) ids = ids.slice(0, LIMIT)
  if (!ids.length) return { fatal: `${INSTRUMENT_FAIL_MARKER}:${shard.n > 1 ? `第 ${shard.i}/${shard.n} 片分到 0 則 story(建置 ${allIds.length} 則)` : '建置的 index.json 裡沒有任何 story'} —— 儀器失效,不當綠燈` }
  if (shard.n > 1) console.log(`  · 分片 ${shard.i}/${shard.n}:${ids.length} / ${allIds.length} 則(id 排序後取模)`)
  const browsers = [firstBrowser]
  for (let k = 1; k < CONCURRENCY; k++) {
    try { browsers.push(await launchBrowser()) } catch (error) { console.log(`  · 第 ${k + 1} 個瀏覽器起不來(${String(error?.message || error).split('\n')[0]}),以 ${browsers.length} 個 worker 繼續`); break }
  }
  // 沙箱下 Chromium 是 --single-process:每個瀏覽器只開一個分頁、整趟共用(第二個分頁會撞 SIGTRAP —— 2026-11-17 全站實量)
  const workers = []
  for (const b of browsers) { try { workers.push({ b, page: await b.newPage({ viewport: VIEWPORT }) }) } catch (error) { console.log(`  · 有一個瀏覽器開不了分頁(${String(error?.message || error).split('\n')[0]}),少一個 worker`) } }
  const t0 = Date.now()
  const rows = [], regions = [], textTops = [], triggerMisses = [], instrument = [], triggerCovered = [], triggerShared = [], triggerLate = [], triggerRepeats = []
  const withContainers = new Set()
  const relaunch = async (w) => { try { await w.b.close() } catch { /* 已經掛了 */ } w.b = await launchBrowser(); w.page = await w.b.newPage({ viewport: VIEWPORT }) }
  const pass = async (density, list) => {
    const queue = list.slice()
    let done = 0
    await Promise.all(workers.map(async (w) => {
      for (let id = queue.shift(); id; id = queue.shift()) {
        const s0 = Date.now()
        // 瀏覽器掛掉 / 開不起來 / 錯誤頁(play 斷言失敗)→ 關掉重開、同一則只重試一次;第二次仍失敗才算儀器失效(measureWithRetry)
        const res = await measureWithRetry(`${id} @${density}`, () => measureStory(w.page, server.origin, server.notFound, id, density, { exSel }), () => relaunch(w), {
          log: (s) => console.log(s), crashed: () => w.page.isClosed() || !w.b.isConnected(),
        })
        if (res.instrument) instrument.push(res.instrument)
        else {
          const got = res.got
          rows.push(...got.rows); regions.push(...got.regions); textTops.push(...got.textTops); triggerMisses.push(...got.triggerMisses); triggerCovered.push(...(got.triggerCovered ?? [])); triggerShared.push(...(got.triggerShared ?? [])); triggerRepeats.push(...(got.triggerRepeats ?? [])); triggerLate.push(...(got.triggerLate ?? []))
          if (got.rows.some((r) => !r.err)) withContainers.add(id)
        }
        if (Date.now() - s0 > 30_000) console.log(`  · 慢:${id} @${density} ${Math.round((Date.now() - s0) / 1000)} 秒`)
        if (++done % 100 === 0) console.log(`  … ${density} ${done}/${list.length}(${Math.round((Date.now() - t0) / 1000)} 秒)`)
      }
    }))
  }
  // 第 0 片替跨片的登記判過期:這一片沒對到的那幾筆(stories 不是 *),到別片的 story 裡逐則補量(md、lg),對到就停 —— 只拿來算「對不對得到」,
  // 不當這一片的量測判(那幾則由它們自己那一片判)。stories 是 * 的那幾筆補量等於重跑別片,不做(印出來,完整跑才判)
  const staleExtra = new Set(), staleChecked = new Set()
  const keysOf = (rs, ms) => [...rs.flatMap((r) => judgeRow(r, ex).matched), ...ms.flatMap((r) => judgeTriggerMiss(r, ex).matched)]
  try {
    await pass('md', ids)
    await pass('lg', ids.filter((id) => withContainers.has(id)))
    if (ex && shard.n > 1 && shard.i === 0 && !ONLY && !LIMIT) {
      const mine = new Set(ids), w = workers[0]
      const shardOf = new Map(shardIds(allIds, { i: 0, n: 1 }).map((id, k) => [id, k % shard.n]))
      const seen = new Set(keysOf(rows, triggerMisses))
      for (const kind of ['structural', 'exceptions', 'pending', 'triggers']) for (const x of ex[kind]) {
        const hit = allIds.filter((id) => storyMatches(x.stories, id))
        const others = hit.filter((id) => !mine.has(id))
        // 整筆都在同一片的由那一片自己判(staleOwner);只補「跨片」的
        if (!others.length || x.stories.includes('*') || new Set(hit.map((id) => shardOf.get(id))).size < 2) continue
        staleChecked.add(x.key)
        if (seen.has(x.key)) continue
        // 兩種密度都要補(有的登記只在寬鬆密度發生,例:2026-11-17 A103 修掉前的 datatable-filter-panel-states-lg-combobox)
        search: for (const id of [...others].sort()) for (const density of DENSITIES) {
          try {
            const got = await measureStory(w.page, server.origin, server.notFound, id, density, { exSel })
            const k = keysOf(got.rows, got.triggerMisses)
            k.forEach((key) => { seen.add(key); staleExtra.add(key) })
            if (k.includes(x.key)) break search
          } catch { await relaunch(w) }
        }
      }
      console.log(`  · 跨片登記補量:判 ${staleChecked.size} 筆的過期(補量後對到 ${[...staleChecked].filter((k) => seen.has(k)).length} 筆)`)
    }
  } finally { await Promise.all(workers.slice(1).map((w) => closeBrowserBetweenRounds(w.b).catch(() => {}))) }
  console.log(`掃了 ${ids.length} 則(${workers.length} 個瀏覽器,${Math.round((Date.now() - t0) / 1000)} 秒):有容器 ${withContainers.size} 則;量測 ${rows.length} 筆`)
  if (triggerCovered.length) {
    console.log(`  · 被一開頁就開著的浮層蓋住、本來就點不到的觸發點 ${triggerCovered.length} 個(不點、不算儀器失效;每次重量):`)
    for (const c of triggerCovered) console.log(`    ${c.id} @${c.density}「${c.trigger}」← ${c.layer}(z ${c.z}):${c.by}`)
  }
  if (triggerShared.length) {
    console.log(`  · 跟已展開的兄弟共用一個浮層、點了只換作用端的觸發點 ${triggerShared.length} 個(那個浮層初始那一輪已量;不算點不開;每次重量):`)
    for (const c of triggerShared) console.log(`    ${c.id} @${c.density}「${c.trigger}」← 原本展開的是「${c.with}」`)
  }
  for (const c of triggerRepeats) console.log(`  · ${c.id} @${c.density}:同一種日期鈕 ${c.days} 個,點了 ${c.clicked.length} 個:${c.clicked.join(' / ')}`)
  if (triggerLate.length) {
    console.log(`  · 第一次取樣說「不是浮層的東西蓋住」、等到穩定就不是了的觸發點 ${triggerLate.length} 個(照穩定後的判;常出現就去查成因):`)
    for (const c of triggerLate) console.log(`    ${c.id} @${c.density}「${c.trigger}」第一次 ${c.first.by}(${c.first.page})→ ${c.ms} 毫秒後 ${c.then}`)
  }
  return { rows, regions, textTops, triggerMisses, triggerCovered, triggerShared, instrument, total: ids.length, ids, allIds, staleExtra, staleChecked }
}

function loadExceptions() {
  const file = path.join(REPO, EXCEPTIONS_PATH)
  if (!existsSync(file)) return { error: `找不到 ${EXCEPTIONS_PATH}` }
  return parseExceptions(readFileSync(file, 'utf8'))
}

function printResult(result) {
  for (const f of result.failures) console.log(`✗ ${f}`)
  for (const f of result.instrument) console.log(`✗ ${f.includes(INSTRUMENT_FAIL_MARKER) ? '' : `${INSTRUMENT_FAIL_MARKER}:`}${f}`)
  const c = result.counts
  console.log(`容器 × 密度 量了 ${c.measured} 格(點開觸發點才看到的 ${c.viaTrigger};pending 照登記 ${c.pending};空容器 ${c.empty} 格不判);邊緣標記 ${c.regions} 處;自己有框、最上面是文字 ${c.textTops} 處`)
}

// ═══════════════════════════════════════════════════════════════════════════
// --selftest
// ═══════════════════════════════════════════════════════════════════════════

const T = { md: { loose: 16, tight: 12, bottomToken: 48, rootLoose: 16 }, lg: { loose: 24, tight: 16, bottomToken: 48, rootLoose: 24 } }
const EMPTY_EX = { structural: [], exceptions: [], pending: [], triggers: [] }
const BOX = {
  fill: { modal: true, grow: 0, free: 0, scrolls: false, capped: false, pinned: null },
  hug: { modal: false, grow: FOLLOW_STEP, free: 0, scrolls: false, capped: false, pinned: null },
  capped: { modal: false, grow: 0, free: 0, scrolls: true, capped: true, pinned: null },
  pinned: { modal: false, grow: 0, free: 30, scrolls: false, capped: false, pinned: '<div> height 280px' },
}
const F = { bounded: { dataTable: true, border: 4, framed: true }, unbounded: { role: 'listbox', tag: 'div', selfPad: true }, element: { tag: 'p', text: true } }
const row = (over = {}) => ({ id: 's', density: 'md', via: 'initial', containerDesc: '<div>', declared: null, hits: [], scrolled: 0, top: 12, bottom: 48, lastDesc: 'x', lastF: F.element, regionMark: null, ...BOX.fill, ...T.md, ...over })

function selftestTable() {
  const problems = []
  const expect = (cond, msg) => { if (!cond) problems.push(msg) }
  const red = (r, ex = EMPTY_EX) => judgeRow(r, ex).failures
  const inst = (r, ex = EMPTY_EX) => judgeRow(r, ex).instrument
  // 角色 × 容器種類:每格該綠、該紅(規則 4 四列 + 沒寫到的三種容器)
  for (const d of DENSITIES) {
    const t = T[d]
    const cells = [
      ['bounded', 'fill', t.loose, t.bottomToken], ['bounded', 'hug', t.loose, t.tight],
      ['unbounded', 'fill', 0, 8], ['unbounded', 'hug', 0, t.tight],
      ['element', 'fill', t.bottomToken, t.loose], ['element', 'hug', t.tight, t.bottomToken],
      ['element', 'capped', t.tight, t.bottomToken], ['element', 'pinned', t.tight, t.bottomToken],
    ]
    for (const [role, box, good, bad] of cells) {
      const base = { density: d, ...T[d], ...BOX[box], lastF: F[role], top: t.tight }
      expect(red(row({ ...base, bottom: good })).length === 0, `${role} × ${box} @${d} 底 ${good} 應綠,實得 ${JSON.stringify(red(row({ ...base, bottom: good })))}`)
      expect(red(row({ ...base, bottom: bad })).some((s) => s.includes(`應 ${good}`)), `${role} × ${box} @${d} 底 ${bad} 應紅「應 ${good}」`)
    }
    // 2026-11-27 user 定 T6 乙 / T4(規則 4 表):貼內容的容器 × 後面接 footer / 最後是看得見框的欄位或按鈕;有框的表格 / 自帶內距的清單不受 footer 影響
    const cells2 = [
      ['element', 'hug', { footer: '<div data-slot=surface-footer>' }, t.bottomToken, t.tight, '後面接 footer'],
      ['element', 'capped', { footer: '<div data-slot=surface-footer>' }, t.bottomToken, t.tight, '後面接 footer'],
      ['element', 'hug', { framedControl: true }, t.loose, t.tight, 'T4'],
      ['element', 'hug', { framedControl: true, footer: '<div data-slot=surface-footer>' }, t.bottomToken, t.loose, '後面接 footer'],
      ['bounded', 'hug', { footer: '<div data-slot=surface-footer>' }, t.loose, t.bottomToken, 'bounded region'],
      ['unbounded', 'hug', { footer: '<div data-slot=surface-footer>' }, 0, t.bottomToken, 'unbounded region'],
      ['element', 'fill', { framedControl: true }, t.bottomToken, t.loose, '撐滿'],
    ]
    for (const [role, box, extra, good, bad, ruleWord] of cells2) {
      const base = { density: d, ...T[d], ...BOX[box], lastF: F[role], top: t.tight, ...extra }
      const tag = `${role} × ${box} ${JSON.stringify(extra)} @${d}`
      expect(red(row({ ...base, bottom: good })).length === 0, `${tag} 底 ${good} 應綠,實得 ${JSON.stringify(red(row({ ...base, bottom: good })))}`)
      expect(red(row({ ...base, bottom: bad })).some((s) => s.includes(`應 ${good}`) && s.includes(ruleWord)), `${tag} 底 ${bad} 應紅「應 ${good}…${ruleWord}」`)
    }
    // 有框區塊自己的控件列(邊緣標記 control-row)是最後一塊 → tight,撐滿、貼內容、接不接 footer 都一樣
    //(2026-11-29 BL-081 user 定甲 = 接 footer 兩格;2026-12-03 BL-082 = 沒有 footer 兩格,修前撐滿那格要 48)
    const ft = { footer: '<div data-slot=surface-footer>' }
    const cells3 = [
      ['fill', ft, t.tight, t.bottomToken, 'control-row'], ['hug', ft, t.tight, t.bottomToken, 'control-row'],
      ['fill', {}, t.tight, t.bottomToken, '不開例外'], ['hug', {}, t.tight, t.bottomToken, '不開例外'],
    ]
    for (const [box, extra, good, bad, ruleWord] of cells3) {
      const base = { density: d, ...T[d], ...BOX[box], lastF: F.element, regionMark: 'control-row', top: t.tight, ...extra }
      const tag = `control-row × ${box} ${JSON.stringify(extra)} @${d}`
      expect(red(row({ ...base, bottom: good })).length === 0, `${tag} 底 ${good} 應綠,實得 ${JSON.stringify(red(row({ ...base, bottom: good })))}`)
      expect(red(row({ ...base, bottom: bad })).some((s) => s.includes(`應 ${good}`) && s.includes(ruleWord)), `${tag} 底 ${bad} 應紅「應 ${good}…${ruleWord}」`)
    }
    // BL-775:撐滿剩下高度的欄位(Field 根 data-field-fill)是最後一個 → loose、不收尾;撐滿、貼內容、接不接 footer 都一樣(總原則 ④);
    // 對照面:同一格沒有記號(一般欄位)照舊 48;記號不實(欄位下面還空著)→ 紅「記號不實」
    const fillMk = '<div data-field-fill>'
    for (const [box, extra] of [['fill', {}], ['fill', ft], ['hug', ft], ['hug', {}]]) {
      const base = { density: d, ...T[d], ...BOX[box], lastF: F.element, fillField: fillMk, fillGap: 0, top: t.tight, ...extra }
      const tag = `fill-field × ${box} ${JSON.stringify(extra)} @${d}`
      expect(red(row({ ...base, bottom: t.loose })).length === 0, `${tag} 底 loose 應綠,實得 ${JSON.stringify(red(row({ ...base, bottom: t.loose })))}`)
      expect(red(row({ ...base, bottom: t.bottomToken })).some((s) => s.includes(`應 ${t.loose}`) && s.includes('不收尾')), `${tag} 底 48 應紅「應 ${t.loose}…不收尾」`)
    }
    expect(red(row({ density: d, ...T[d], ...BOX.fill, lastF: F.element, top: t.tight, bottom: t.loose })).some((s) => s.includes(`應 ${t.bottomToken}`)), `fill-field 對照面 @${d} 沒有記號的一般欄位、撐滿容器底 loose → 應紅「應 ${t.bottomToken}」`)
    expect(red(row({ density: d, ...T[d], ...BOX.fill, lastF: F.element, fillField: fillMk, fillGap: 30, top: t.tight, bottom: t.loose })).some((s) => s.includes('記號不實')), `fill-field @${d} 欄位下面還空 30px → 應紅「記號不實」`)
    expect(judgeRow(row({ density: d, ...T[d], ...BOX.fill, lastF: F.element, fillField: fillMk, fillGap: null, top: t.tight, bottom: t.loose }), EMPTY_EX).instrument.length > 0, `fill-field @${d} 沒量到欄位離容器底多遠 → 應記儀器失效`)
    // T4 上半:貼內容的小容器沒有標頭、第一個是看得見框的控件 → 頂 loose(容器上內距沒被 consumer 覆寫時才判);有標頭、或撐滿的容器照舊 tight
    const topRow = (over) => row({ density: d, ...T[d], ...BOX.hug, declared: 'hug', lastF: F.element, top: t.tight, bottom: t.tight, firstF: { tag: 'button', framed: true, control: true, border: 4 }, firstFramed: true, topFrom: 'container', ...over })
    expect(red(topRow({ padTop: t.loose, startVar: t.loose, top: t.loose, bottom: t.tight })).length === 0, `T4 上半 @${d} 頂 loose 應綠,實得 ${JSON.stringify(red(topRow({ padTop: t.loose, startVar: t.loose, top: t.loose, bottom: t.tight })))}`)
    expect(red(topRow({ padTop: t.tight, startVar: t.tight })).some((s) => s.includes(`應 loose ${t.loose}`) && s.includes('T4')), `T4 上半 @${d} 頂 tight 應紅「應 loose」`)
    expect(red(topRow({ padTop: t.tight, startVar: t.tight, topFrom: 'header-box' })).length === 0, `T4 上半 @${d} 有標頭時頂 tight 應綠`)
    // BL-082 C2 / C3:標記(framed-control)也算看得見框的控件 —— DOM 認不出(Select 的外框裡沒有 input)時照標記;標記不實 → 紅;
    // 第一個是控件、頂自判 loose 時,hug 最後一般元素的底比 tight(不是頂的 loose)
    const mk = '<div class="framed-control">'
    expect(red(row({ density: d, ...T[d], ...BOX.hug, lastF: F.element, top: t.tight, framedMark: mk, framedMarkReal: true, bottom: t.loose })).length === 0, `控件標記 @${d} DOM 認不出、有標記 → 底 loose 應綠`)
    expect(red(row({ density: d, ...T[d], ...BOX.hug, lastF: F.element, top: t.tight, framedMark: mk, framedMarkReal: true, bottom: t.tight })).some((s) => s.includes(`應 ${t.loose}`) && s.includes('T4')), `控件標記 @${d} 有標記、底 tight → 應紅「應 loose…T4」`)
    expect(red(row({ density: d, ...T[d], ...BOX.hug, lastF: F.element, top: t.tight, framedMark: mk, framedMarkReal: false, bottom: t.loose })).some((s) => s.includes('標記不實')), `控件標記 @${d} 標記不實 → 應紅「標記不實」`)
    expect(red(row({ density: d, ...T[d], ...BOX.hug, declared: 'hug', lastF: F.element, top: t.tight, framedControl: true, bottom: t.tight })).some((s) => s.includes('缺標記')), `控件標記 @${d} DOM 認得出、沒標記、底 tight → 應紅並點名缺標記`)
    expect(red(topRow({ firstFramed: false, firstFramedMark: mk, firstFramedMarkReal: true, padTop: t.loose, startVar: t.loose, top: t.loose, bottom: t.tight })).length === 0, `控件標記 @${d} 第一個只有標記(DOM 認不出)、頂 loose、底 tight 應綠(hug 底比 tight)`)
    expect(red(topRow({ firstFramed: false, firstFramedMark: mk, firstFramedMarkReal: true, padTop: t.tight, startVar: t.tight })).some((s) => s.includes(`應 loose ${t.loose}`) && s.includes('top-framed-control')), `控件標記 @${d} 第一個有標記、頂 tight(修前)→ 應紅「應 loose」`)
    expect(red(topRow({ padTop: t.loose, startVar: t.loose, top: t.loose, bottom: t.loose })).some((s) => s.includes(`應 ${t.tight}`)), `T4 上半 @${d} 頂 loose 的 hug、最後一般元素底 loose → 應紅「應 tight」(頂的 loose 不當期望值)`)
    // BL-082 C1:第一個標 bounded(有框的表格 / 卡片)→ 容器上內距 loose(撐滿、貼內容一樣;consumer 覆寫時不判);
    // hug 最後是一般元素、沒有 footer → 底仍 = 容器給一般元素的頂(tight),不是第一塊的 loose
    for (const box of ['fill', 'hug']) {
      const bTop = (over) => row({ density: d, ...T[d], ...BOX[box], declared: box, lastF: F.bounded, regionMark: 'bounded', firstMark: 'bounded', firstF: F.bounded, top: t.loose, bottom: t.loose, ...over })
      expect(red(bTop({ padTop: t.loose, startVar: t.loose })).length === 0, `頂 bounded × ${box} @${d} 上內距 loose 應綠,實得 ${JSON.stringify(red(bTop({ padTop: t.loose, startVar: t.loose })))}`)
      expect(red(bTop({ padTop: t.tight, startVar: t.tight, top: t.tight })).some((s) => s.includes(`應 loose ${t.loose}`) && s.includes('bounded')), `頂 bounded × ${box} @${d} 上內距 tight(修前)應紅「應 loose」`)
      expect(red(bTop({ padTop: t.tight, startVar: t.loose, top: t.tight })).length === 0, `頂 bounded × ${box} @${d} consumer 覆寫上內距 → 不判`)
    }
    const hugBounded = (bottom) => row({ density: d, ...T[d], ...BOX.hug, declared: 'hug', lastF: F.element, firstMark: 'bounded', firstF: F.bounded, padTop: t.loose, startVar: t.loose, top: t.loose, bottom })
    expect(red(hugBounded(t.tight)).length === 0, `hug 第一個 bounded、最後一般元素 @${d} 底 tight 應綠(與頂部同值比的是 tight),實得 ${JSON.stringify(red(hugBounded(t.tight)))}`)
    expect(red(hugBounded(t.loose)).some((s) => s.includes(`應 ${t.tight}`)), `hug 第一個 bounded、最後一般元素 @${d} 底 loose 應紅「應 ${t.tight}」(頂 loose 不當期望值)`)
  }
  // A18 形狀:對話框(modal)最後是有框表格、底 48 → 紅、指名規則 4 第 2 列;容器宣告 fill、沒有標記 → 訊息點名「缺標記」
  const a18 = red(row({ declared: 'fill', lastF: F.bounded, bottom: 48 }))
  expect(a18.some((s) => s.includes('應 16') && s.includes('bounded region → 容器底 = loose') && s.includes('缺標記')), `A18 形狀應紅並點名缺標記,實得 ${JSON.stringify(a18)}`)
  // 標記優先於 DOM:Sidebar 群組(DOM 判 element)標 unbounded、底 0 → 綠;同一格底 8 → 紅
  expect(red(row({ regionMark: 'unbounded', lastF: F.element, bottom: 0 })).length === 0, '標 unbounded、底 0 應綠(標記優先於 DOM)')
  expect(red(row({ regionMark: 'unbounded', lastF: F.element, bottom: 8 })).some((s) => s.includes('應 0')), '標 unbounded、底 8 應紅')
  // ② 宣告種類不符
  expect(red(row({ declared: 'fill', ...BOX.hug, bottom: 12, top: 12 })).some((s) => s.includes('宣告 data-layout-body="fill"') && s.includes('改宣告 hug')), '宣告 fill 卻量成貼內容應紅')
  expect(red(row({ declared: 'hug', ...BOX.fill, bottom: 48 })).some((s) => s.includes('宣告 data-layout-body="hug"') && s.includes('改宣告 fill')), '宣告 hug 卻量成撐滿應紅')
  expect(red(row({ declared: 'hug', ...BOX.capped, bottom: 12, top: 12 })).length === 0, '宣告 hug、量成被上限卡住(與頂部同值那一邊)應綠')
  expect(red(row({ declared: 'tall', bottom: 48 })).some((s) => s.includes('只能是 fill')), '宣告值不是 fill / hug 應紅')
  // ① 標記實不實
  const reg = (over) => ({ id: 's', density: 'md', desc: '<div>', items: 3, firstOffset: 8, lastOffset: 8, ...over })
  {
    const a = row({ id: 'a--x', density: 'md' }), a2 = row({ id: 'a--x', density: 'md', bottom: 7 }), b = row({ id: 'b--x', density: 'lg' })
    const text = (rows) => dumpText({ rows, regions: rows.map((x) => ({ id: x.id, density: x.density })), triggerMisses: [] })
    expect(text([a, a2, b]) === text([b, a, a2]), '--dump:兩則量完的先後不同,寫出來的內容要逐字相同(BL-262)')
    expect(text([a, a2, b]) !== text([a2, a, b]), '--dump:同一則裡的先後是量到的順序,不得一起排掉')
  }
  expect(judgeRegions([reg({ mark: 'bounded', f: F.bounded }), reg({ mark: 'unbounded', f: { tag: 'div' } })]).length === 0, '標記實(有框標 bounded、無框自帶 py 標 unbounded)應綠')
  expect(judgeRegions([reg({ mark: 'bounded', f: { tag: 'div' } })]).some((s) => s.includes('量不到完整外框')), '無框卻標 bounded 應紅')
  expect(judgeRegions([reg({ mark: 'bounded', f: { tag: 'div' }, grid: 3 })]).length === 0, '自己沒外框、裡面 3 格並排的有框格子(看板)標 bounded → 綠(總原則 ③ 第 2 條 (a) 格子)')
  expect(judgeRegions([reg({ mark: 'bounded', f: { tag: 'div' }, grid: 1 })]).some((s) => s.includes('量不到完整外框') && s.includes('量到 1 格')), '自己沒外框、裡面只有 1 格(沒有並排)卻標 bounded → 紅')
  expect(judgeRegions([reg({ mark: 'unbounded', f: { ...F.bounded } })]).some((s) => s.includes('它有框')), '有框卻標 unbounded 應紅')
  // 外框線畫在自己最上層(元素自己的 border 透明;auditRegions 的 ring):兩個方向都認,沒有那一圈照舊
  expect(judgeRegions([reg({ mark: 'unbounded', f: { tag: 'div' }, ring: true })]).some((s) => s.includes('它有框') && s.includes('畫在自己最上層')), '元素自己量不到框、外框線畫在最上層卻標 unbounded 應紅')
  expect(judgeRegions([reg({ mark: 'bounded', f: { tag: 'div' }, ring: true })]).length === 0, '元素自己量不到框、外框線畫在最上層標 bounded → 綠')
  expect(judgeRegions([reg({ mark: 'unbounded', f: { tag: 'div' }, ring: false })]).length === 0, '沒有那一圈(ring false)照舊綠')
  expect(judgeRegions([reg({ mark: 'unbounded', f: { tag: 'div' }, firstOffset: 0 })]).some((s) => s.includes('沒有自帶上下內距')), '標 unbounded 但列貼邊應紅')
  expect(judgeRegions([reg({ mark: 'unbounded', f: { tag: 'div' }, items: 0, firstOffset: null, lastOffset: null })]).some((s) => s.includes('找不到清單項目')), '標 unbounded 但沒有列應紅')
  expect(judgeRegions([reg({ mark: 'element', f: { tag: 'div' } })]).some((s) => s.includes('只能是 bounded / unbounded')), '標記值不合法應紅')
  expect(judgeRegions([reg({ mark: 'control-row', f: { tag: 'div' }, items: 4 })]).length === 0, '無框、裡面有控件標 control-row 應綠')
  expect(judgeRegions([reg({ mark: 'control-row', f: { ...F.bounded }, items: 4 })]).some((s) => s.includes('它自己有框')), '有框卻標 control-row 應紅')
  // structural 蓋 ①(2026-12-04 BL-182 貼邊行事曆的時間格 / 議程):對到(hits + stories)→ 不驗、記進 matched;stories 沒對到 / 只有 exceptions 對到 / 沒有登記 → 照驗、紅
  {
    const grid = (over) => reg({ mark: 'unbounded', f: { tag: 'div' }, items: 0, firstOffset: null, lastOffset: null, hits: ['grid'], ...over })
    const stEx = { ...EMPTY_EX, structural: [{ key: 'grid', stories: ['s'], container: '[data-x]', reason: '結構分區,不是清單' }] }
    const m = new Set()
    expect(judgeRegions([grid()], stEx, m).length === 0 && m.has('grid'), 'structural 對到的邊緣標記區應不驗、key 記進 matched')
    expect(judgeRegions([grid({ id: 'other' })], stEx, new Set()).some((s) => s.includes('找不到清單項目')), 'structural 的 stories 沒對到這一則 → 照驗、紅')
    expect(judgeRegions([grid({ hits: [] })], stEx, new Set()).some((s) => s.includes('找不到清單項目')), '這一區沒對到 structural 的選擇器 → 照驗、紅')
    expect(judgeRegions([grid()], { ...EMPTY_EX, exceptions: [{ ...stEx.structural[0], want: 0 }] }, new Set()).some((s) => s.includes('找不到清單項目')), '只有 exceptions 對到 → 不蓋 ①、照驗、紅')
    expect(judgeRegions([grid()]).some((s) => s.includes('找不到清單項目')), '沒給例外帳 → 照驗、紅')
    const all = judgeAll({ rows: [], regions: [grid({ firstOffset: 0, lastOffset: 300, items: 5 })], triggerMisses: [], ex: stEx, bases: [], full: true, scanned: new Set(), guards: [] })
    expect(!all.failures.some((s) => s.includes('grid')), `judgeAll:structural 只靠邊緣標記區對到也不算過期、不驗標記,實得 ${JSON.stringify(all.failures)}`)
  }
  expect(judgeRegions([reg({ mark: 'control-row', f: { tag: 'div' }, items: 0 })]).some((s) => s.includes('找不到可操作的控件')), '標 control-row 但裡面沒有控件應紅')
  // 例外 / structural / pending / 觸發點
  const ex = {
    structural: [{ key: 'st', stories: ['s*'], container: '.x', reason: '結構分區,不是 body 內容' }],
    exceptions: [{ key: 'log48', stories: ['s'], container: '[role=log]', want: 'bottom', reason: '對話區底恆 48(規格例外)' }],
    pending: [{ key: 'pd', stories: ['s'], container: '.p', measured: { md: 20, lg: 24 }, want: { md: 12, lg: 16 }, visualChange: '底 20 → 12', reason: '照規則修畫面會變,等 user 看過' }],
    triggers: [{ key: 'tg', stories: ['s'], trigger: '篩選', reason: '打開的是選單,不是對話框' }],
  }
  expect(judgeRow(row({ hits: ['st'], bottom: 0 }), ex).skipped, 'structural 對到的容器應不判')
  expect(judgeRow(row({ hits: ['log48'], ...BOX.hug, bottom: 48, top: 16 }), ex).failures.length === 0, '例外(對話區底恆 48)對到、底 48 應綠')
  expect(judgeRow(row({ hits: ['log48'], ...BOX.hug, bottom: 16, top: 16 }), ex).failures.some((s) => s.includes('例外 log48')), '例外對到、底不是例外值應紅並指名例外')
  expect(judgeRow(row({ hits: ['pd'], ...BOX.hug, bottom: 20, top: 12 }), ex).pending === true, 'pending 照登記值應綠(計數)')
  expect(judgeRow(row({ hits: ['pd'], ...BOX.hug, bottom: 12, top: 12 }), ex).failures.some((s) => s.includes('已經修好')), 'pending 修好了應紅「刪掉這一筆」')
  expect(judgeRow(row({ id: 'other', hits: ['log48'], ...BOX.hug, bottom: 48, top: 16 }), ex).failures.length > 0, '例外的 stories 沒對到的 story 不得套用')
  expect(judgeTriggerMiss({ id: 's', density: 'md', trigger: '篩選 3' }, ex).instrument.length === 0, '登記過的觸發點沒開 dialog 應不算儀器失效')
  expect(judgeTriggerMiss({ id: 's', density: 'md', trigger: '排序' }, ex).instrument.some((s) => s.includes(INSTRUMENT_FAIL_MARKER)), '沒登記的觸發點沒開 dialog 應判儀器失效')
  expect(judgeStale(ex, new Set(['st', 'log48', 'pd'])).some((s) => s.includes('tg') && s.includes('過期')), '對不到的登記應紅「過期」')
  expect(judgeStale(ex, new Set(['st', 'log48', 'pd', 'tg'])).length === 0, '每一筆都對到應綠')
  // 只准變少
  expect(judgeLedgerGrowth(ex, [{ label: 'base', data: null }]).length === 0, '分岔點沒有例外檔(第一次登記)應不限')
  const baseEx = { ...EMPTY_EX, structural: ex.structural }
  expect(judgeLedgerGrowth(ex, [{ label: 'base', data: baseEx }]).filter((s) => s.includes('只准變少')).length === 3, '分岔點之後新增 3 筆、都沒有 userQuote 應紅 3 筆')
  const quoted = { ...ex, exceptions: [{ ...ex.exceptions[0], userQuote: '對話區底部維持 48 就好', quoteDate: '2026-11-17' }] }
  expect(judgeLedgerGrowth(quoted, [{ label: 'base', data: baseEx }]).every((s) => !s.includes('log48')), '新例外帶 userQuote 應不紅')
  // 短句(「先照舊」)看不出在答哪一題:source 附原題全文與訊息編號才收;缺一個、或題目太短都不收。讀檔與「只准變少」同一個判法
  const short = (source) => ({ ...ex, exceptions: [{ ...ex.exceptions[0], userQuote: '先照舊', quoteDate: '2026-11-17', source }] })
  const asked = '原題:「對話區底部要不要維持 48？」', message = '訊息 0a1b2c3d-0000-4000-8000-00000000abcd'
  for (const [source, ok] of [[`${asked} ${message}`, true], [asked, false], [message, false], [`原題:「好嗎」 ${message}`, false], [undefined, false]]) {
    const read = parseExceptions(JSON.stringify(short(source))), grown = judgeLedgerGrowth(short(source), [{ label: 'base', data: baseEx }]).some((s) => s.includes('log48'))
    expect(ok ? read.data && !grown : read.error?.includes('看不出在答哪一題') && grown, `短句原話,出處寫「${source}」應${ok ? '收' : '不收'},實得 ${JSON.stringify([read.error ?? '讀得進來', grown])}`)
  }
  expect(parseExceptions(JSON.stringify({ ...ex, exceptions: [{ ...ex.exceptions[0], userQuote: '      ', quoteDate: '2026-11-17', source: `${asked} ${message}` }] })).error?.includes('逐字'), '只有空白的 userQuote 應不收')
  // 整筆比(審查 MF4 / K9):同一個 key 放寬 stories 或 container、trigger 改 "*"、換種類 → 紅;一字不改 / stories 縮成子集 / 刪掉 → 不紅
  const L = (cur) => judgeLedgerGrowth(cur, [{ label: 'base', data: ex }])
  const widened = { ...ex, structural: [{ ...ex.structural[0], stories: [...ex.structural[0].stories, 'design-system-components-dialog-展示--large-with-table'], container: '[data-layout-body]' }] }
  expect(L(widened).some((s) => s.includes('改寫 structural st') && s.includes('stories') && s.includes('container')), `K9:同一個 key 放寬 stories + container 應紅「改寫」,實得 ${JSON.stringify(L(widened))}`)
  expect(L({ ...ex, triggers: [{ ...ex.triggers[0], trigger: '*' }] }).some((s) => s.includes('改寫 triggers tg')), '觸發點登記改成 "*" 應紅「改寫」')
  expect(L({ ...ex, structural: [], exceptions: [...ex.exceptions, { ...ex.structural[0], want: 'loose' }] }).some((s) => s.includes('改寫 exceptions st') && s.includes('種類')), '同一個 key 從 structural 換到 exceptions 應紅「改寫」')
  expect(L(ex).length === 0, '一字不改應不紅')
  const twoStories = { ...ex, structural: [{ ...ex.structural[0], stories: ['s*', 't'] }] }
  expect(judgeLedgerGrowth({ ...twoStories, structural: [{ ...twoStories.structural[0], stories: ['t'] }] }, [{ label: 'base', data: twoStories }]).length === 0, 'stories 縮成原本的子集(其他不變)應不紅')
  expect(L({ ...ex, triggers: [] }).length === 0, '刪掉一筆應不紅')
  const oldQuoted = { ...ex, structural: [{ ...ex.structural[0], userQuote: '置中那一格不用管', quoteDate: '2026-11-17' }] }
  const wideOldQuote = { ...oldQuoted, structural: [{ ...oldQuoted.structural[0], container: '[data-layout-body]' }] }
  expect(judgeLedgerGrowth(wideOldQuote, [{ label: 'base', data: oldQuoted }]).some((s) => s.includes('改寫')), '放寬時沿用舊的 userQuote 應紅(要新的原話)')
  expect(judgeLedgerGrowth({ ...wideOldQuote, structural: [{ ...wideOldQuote.structural[0], userQuote: '容器那一格也放寬', quoteDate: '2026-11-18' }] }, [{ label: 'base', data: oldQuoted }]).length === 0, '放寬時帶新的 userQuote 應不紅')
  // 分片:兩片不重疊、合起來 = 全部、與輸入順序無關;不合法的 --shard 判出來;跨片的登記不歸任何一片「自己判」
  const ids = ['c', 'a', 'e', 'b', 'd']
  const s0 = shardIds(ids, { i: 0, n: 2 }), s1 = shardIds(ids, { i: 1, n: 2 })
  expect(s0.length + s1.length === ids.length && new Set([...s0, ...s1]).size === ids.length && s0.every((x) => !s1.includes(x)), `兩片應不重疊且合起來 = 全部,實得 ${JSON.stringify([s0, s1])}`)
  expect(JSON.stringify(shardIds([...ids].reverse(), { i: 0, n: 2 })) === JSON.stringify(s0), '分片應與輸入順序無關(穩定排序)')
  expect(['2/2', '1/0', 'x', '0-2'].every((x) => parseShard(x).error) && parseShard('1/2').n === 2 && parseShard(null).n === 1, '不合法的 --shard 應判出來、合法的讀得進來')
  const shEx = { ...EMPTY_EX, structural: [{ key: 'one', stories: ['a'] }, { key: 'span', stories: ['a', 'b'] }, { key: 'none', stories: ['zz'] }] }
  const own0 = staleOwner(shEx, ids, new Set(s0), { i: 0, n: 2 }), own1 = staleOwner(shEx, ids, new Set(s1), { i: 1, n: 2 })
  expect(own0.own.has('one') && !own1.own.has('one') && !own0.own.has('span') && !own1.own.has('span') && own0.own.has('none') && !own1.own.has('none'), `過期歸屬:整筆在這一片 → 這一片判;跨片 → 都不自己判;對不到 story → 第 0 片判;實得 ${JSON.stringify([[...own0.own], [...own1.own]])}`)
  // 每一個有檔的基準都要過:分岔點沒有、HEAD 有(先 commit 再跑)→ 仍紅
  expect(judgeLedgerGrowth(ex, [{ label: '分岔點', data: baseEx }, { label: 'HEAD', data: ex }]).filter((s) => s.includes('只准變少')).length === 3, '分岔點沒有、只有 HEAD 有的新 key 應照樣紅(不能先 commit 繞過)')
  expect(parseExceptions(JSON.stringify({ ...quoted, exceptions: [{ ...quoted.exceptions[0], quoteDate: '昨天' }] })).error?.includes('quoteDate'), 'userQuote 的日期格式不對應判例外檔不合法')
  expect(parseExceptions(JSON.stringify(ex)).data, `合法的例外檔應讀得進來,實得 ${parseExceptions(JSON.stringify(ex)).error}`)
  // 儀器失效
  expect(inst(row({ err: '容器不見了' })).length === 1, 'err 應判儀器失效')
  expect(inst(row({ bottom: NaN })).length === 1, '底沒量到應判儀器失效')
  expect(inst(row({ bottomToken: NaN })).length === 1, 'token 讀不到應判儀器失效')
  expect(inst(row({ scrolled: 30 })).some((s) => s.includes('沒有捲在最上面')) && red(row({ scrolled: 30 })).length === 0, '沒捲在最上面應只判儀器失效、不指控產品')
  expect(inst(row({ ...BOX.hug, grow: NaN, modal: false })).length === 1, '容器種類量不到(跟隨量不到)應判儀器失效')
  expect(judgeDensity([row({ rootLoose: 16 }), row({ density: 'lg', rootLoose: 16 })]).length === 1, '兩密度頁面根同 loose 應判儀器失效')
  const allEmpty = judgeAll({ rows: [], regions: [], triggerMisses: [], ex: EMPTY_EX, bases: [], full: true, guards: [] })
  expect(allEmpty.instrument.some((s) => s.includes('一個容器都沒量到')) && allEmpty.instrument.some((s) => s.includes('點開那一步')) && allEmpty.instrument.some((s) => s.includes('最上面是文字')), '完整跑 0 個容器 / 0 個點開才量到的容器 / 0 個最上面是文字的框應判儀器失效')
  // 自己有框、最上面是文字的一塊(judgeTextTops):tight 綠、loose 紅、讀不到 = 儀器失效,而且真的接進 judgeAll
  const textTop = (over = {}) => ({ id: 's', density: 'md', via: 'initial', desc: '<div>', text: '顯示名稱', padTop: 12, tight: 12, ...over })
  expect(judgeTextTops([textTop(), textTop({ density: 'lg', padTop: 16, tight: 16 })]).failures.length === 0, '框裡最上面是文字、上內距 tight → 綠')
  expect(judgeAll({ rows: [], regions: [], textTops: [textTop({ padTop: 16 })], triggerMisses: [], ex: EMPTY_EX, bases: [], full: false, guards: [] }).failures.some((s) => s.includes('上內距 16px,應 12')), '框裡最上面是文字、上內距 loose → 紅(接進 judgeAll)')
  expect(judgeTextTops([textTop({ tight: NaN })]).instrument.some((s) => s.includes(INSTRUMENT_FAIL_MARKER)), '讀不到 --layout-space-tight → 儀器失效')
  // 2026-11-28 A1:量畫面判清單 / 一串條目(visualRole)—— 每一條判準各一格該是、該不是
  const run = (over = {}) => ({ n: 3, sig: 'div||2', rowH: 32, depth: 2, rowDesc: '<div>', gapMin: 0, gapMax: 0, trailing: null, trailingDesc: null, padTop: 8, padBottom: 8, bleed: 0, framedAll: false, actionAll: false, formAny: false, startsBody: true, firstTop: 12, endGap: 48, listTop: 0, listGap: 48, ...over })
  const tt = T.md
  const VR = [
    [run(), 'list', '列貼列 + 每列自帶上下內距 + 貼齊容器左右 → 清單'],
    [run({ bleed: 16 }), null, '勾選群組的選項列(在容器左右內距裡、不貼齊容器)→ 不是清單(規格:控件裡的選項 → element)'],
    [run({ padTop: 0 }), null, '列沒有自己的上內距 → 不是清單'],
    [run({ trailing: 0 }), null, '清單後面還接著別的東西 → 最後一個不是清單'],
    [run({ n: 1 }), null, '只有一列 → 不算重複'],
    [run({ gapMin: 12, gapMax: 12, actionAll: true }), 'series', '等距 tight + 每筆帶圖示動作鈕 → 一串條目'],
    [run({ gapMin: 16, gapMax: 16, framedAll: true }), 'series', '等距 loose + 每筆有框 → 一串條目'],
    [run({ gapMin: 12, gapMax: 12, actionAll: true, trailing: 12 }), 'series', '尾端「加一筆」那一排同筆距 → 算最後一筆'],
    [run({ gapMin: 12, gapMax: 12, actionAll: true, trailing: 20 }), null, '尾端那一排筆距不同 → 不算'],
    [run({ gapMin: 4, gapMax: 4, framedAll: true }), 'series', '筆距 4(元件規格定的縫,例:+N 清單)→ 也是一串(③ 第 3 條 (1),2026-12-06 前筆距要是 tight / loose 才算)'],
    [run({ gapMin: 8, gapMax: 8, framedAll: true }), 'series', '筆距 8(沒有元件規格時跟別的內容放一起的預設)→ 一串'],
    [run({ gapMin: 12, gapMax: 16, framedAll: true }), null, '不等距 → 不算'],
    [run({ gapMin: 16, gapMax: 16, framedAll: true, formAny: true }), null, '表單欄位 / 設定列 / 選項列(列裡有看得見的 label)→ 不算一串條目'],
    [run({ gapMin: 16, gapMax: 16 }), null, '等距但每筆沒有框也沒有動作鈕(一般段落)→ 不算'],
  ]
  for (const [v, want, msg] of VR) expect(visualRole(v, tt) === want, `visualRole:${msg};實得 ${visualRole(v, tt)}`)
  // 判定:沒標記的清單在 hug + footer 底 48 → 新判法紅「清單…缺標記」;舊判法(legacy)同一格綠 = 修前看不到
  const listRow = row({ ...BOX.hug, declared: 'hug', footer: '<div data-slot=surface-footer>', bottom: 48, top: 12, tailRun: run() })
  expect(red(listRow).some((s) => s.includes('量畫面判:清單') && s.includes('缺標記') && s.includes('應 0')), `沒標記的清單 + footer 底 48 應紅「清單…缺標記…應 0」,實得 ${JSON.stringify(red(listRow))}`)
  expect(judgeRow(listRow, EMPTY_EX, { legacy: true }).failures.length === 0, '舊判法對同一格綠(對照:修前只看標記,看不到清單)')
  expect(red(row({ ...listRow, tailRun: run({ listGap: 0 }) })).length === 0, '沒標記的清單底 0 → 綠')
  expect(red(row({ ...listRow, regionMark: 'unbounded', bottom: 0 })).length === 0, '有標記 → 照標記判(標記實不實另由 judgeRegions 驗)')
  const serRun = { gapMin: 12, gapMax: 12, actionAll: true, endGap: 48, firstTop: 12 }
  const serRow = row({ ...BOX.hug, declared: 'hug', footer: '<div data-slot=surface-footer>', bottom: 48, top: 12, tailRun: run(serRun) })
  expect(red(serRow).some((s) => s.includes('一串同樣的條目') && s.includes('應 12')), `手寫一串條目 + footer 底 48 應紅「一串同樣的條目…應 12」,實得 ${JSON.stringify(red(serRow))}`)
  expect(judgeRow(serRow, EMPTY_EX, { legacy: true }).failures.length === 0, '舊判法對同一格綠(對照:修前看不到一串條目)')
  expect(red(row({ ...serRow, bottom: 12, tailRun: run({ ...serRun, endGap: 12 }) })).length === 0, '一串條目頂 = 筆距 = 底 → 綠')
  expect(red(row({ ...serRow, bottom: 12, tailRun: run({ ...serRun, endGap: 12, firstTop: 16 }) })).some((s) => s.includes('頂 = 16') && s.includes('應 12')), '一串條目頂 ≠ 筆距 → 紅')
  // BL-082 ③(2026-12-04):撐滿 / 擋住頁面的容器最後是一串條目 → 照 ③ 第 3 條 + ④(一串不收尾)= 筆距(縫 tight 時 = 預設);修前(fillSeries: false)不管、照一般元素 48
  const fillSer = row({ ...BOX.fill, declared: 'fill', bottom: 48, tailRun: run({ ...serRun, endGap: 48 }) })
  expect(red(fillSer).some((s) => s.includes('一串同樣的條目') && s.includes('應 12')), `撐滿的容器最後是一串條目、底 48 應紅「一串同樣的條目…應 12」,實得 ${JSON.stringify(red(fillSer))}`)
  expect(judgeRow(fillSer, EMPTY_EX, { fillSeries: false }).failures.length === 0, '修前判法(撐滿的不管條目串)對同一格綠(對照)')
  // 2026-12-05 總原則 ③ 改版(第 2–4 條):判的順序 格子 → 一串 → 單獨有外框;一串的上下 = 預設 tight、但不得比縫窄
  {
    const looseSer = { gapMin: 16, gapMax: 16, framedAll: true, actionAll: false, endGap: 16, firstTop: 16 }
    expect(red(row({ ...serRow, bottom: 16, tailRun: run(looseSer) })).length === 0, '縫 loose 的一串(直排卡片)上下 16 → 綠(縫比預設寬,上下跟著放寬)')
    expect(red(row({ ...serRow, bottom: 12, tailRun: run({ ...looseSer, endGap: 12, firstTop: 12 }) })).some((s) => s.includes('應 16')), '縫 loose 的一串上下 12(比縫窄)→ 紅「應 16」')
    const ownFrame = row({ ...serRow, bottom: 12, regionMark: 'bounded', regionGrid: 0, lastF: F.bounded, tailRun: run({ ...serRun, framedAll: true, actionAll: false, endGap: 12 }) })
    expect(red(ownFrame).length === 0, `一串的最後一筆有自己的外框、標了 bounded → 照一串(縫 12)綠:一串排在單獨有外框前面,實得 ${JSON.stringify(red(ownFrame))}`)
    expect(red(row({ ...ownFrame, regionGrid: 3 })).some((s) => s.includes('應 16')), '對照:同一格那一層換成格子(3 格並排)→ 格子排在一串前面、照一整塊應 16、底 12 紅')
    const board = row({ ...BOX.fill, bottom: 16, regionMark: 'bounded', regionGrid: 3, lastF: { tag: 'div' }, tailRun: run({ ...serRun, framedAll: true, actionAll: false, endGap: 16 }) })
    expect(red(board).length === 0, `看板:泳道一條條往下排(看起來像一串、縫 12),但那一層是格子 → 照一整塊 loose 16 綠,實得 ${JSON.stringify(red(board))}`)
    expect(red(row({ ...board, regionGrid: 1 })).some((s) => s.includes('一串') && s.includes('應 12')), '對照:同一格那一層只有 1 格(不是格子)→ 照一串、底 16 紅「應 12」')
  }
  expect(red(row({ ...fillSer, bottom: 12, tailRun: run({ ...serRun, endGap: 12 }) })).length === 0, '撐滿的容器最後是一串條目、底 = 筆距 → 綠')
  const excRow = row({ ...serRow, hits: ['log48'], id: 's' })
  expect(judgeRow(excRow, { ...EMPTY_EX, exceptions: [{ key: 'log48', stories: ['s'], container: '.x', want: 'bottom', reason: '規格例外,底 48' }] }).failures.length === 0, '有例外登記 → 照例外(不再量畫面判)')
  // 守門列:值對綠、值變紅、對不到紅、這一趟沒掃到那一則不判(分片)
  const G = [{ key: 'g', story: 's', pick: { header: '進階篩選' }, want: { md: { top: 12, bottom: 12 } }, source: 'user 定的' }]
  expect(judgeGuards([row({ headerText: '進階篩選', top: 12, bottom: 12 })], new Set(['s']), G).length === 0, '守門列值對 → 綠')
  expect(judgeGuards([row({ headerText: '進階篩選', top: 12, bottom: 48 })], new Set(['s']), G).some((s) => s.includes('守門列 g') && s.includes('應 12')), '守門列值變了 → 紅')
  expect(judgeGuards([row({ headerText: '別的面板', top: 12, bottom: 12 })], new Set(['s']), G).some((s) => s.includes('對不到')), '守門列對不到容器 → 紅')
  expect(judgeGuards([], new Set(['x']), G).length === 0, '這一趟沒掃到那一則 → 不判')
  expect(GUARDS.length >= 7 && GUARDS.every((g) => g.source && g.want && Object.values(g.want).every((w) => Number.isFinite(w.bottom))), `守門列要涵蓋任務單列的 7 個已定義情境、每列寫出處與底的值,實得 ${GUARDS.length} 列`)
  // 容器種類:看得見的那一塊高 = 視窗高、內容加高不長 → 撐滿(h-screen 的行事曆頁,內容剛好填滿、沒有空白也不捲);沒帶 viewportTall 照舊貼內容;跟著內容長的照舊貼內容
  expect(classifyBox({ grow: 0, free: 0, viewportTall: true }) === 'fill', '視窗高、內容加高不長 → fill')
  expect(classifyBox({ grow: 0, free: 0 }) === 'hug', '沒有空白、不捲、沒帶 viewportTall → 照舊 hug(header-content-sides 的 SIDES 判法不變)')
  expect(classifyBox({ grow: FOLLOW_STEP, free: 0, viewportTall: true }) === 'hug', '剛好視窗高、但跟著內容長 → hug')
  return problems
}

/**
 * --selftest (a) 續:開不起來重開一次(measureWithRetry —— runScan 每一則都經它)。不開瀏覽器:attempt 依序丟出 / 回傳寫好的結果,
 * 再把結果照 runScan 的接法交給 judgeAll,看整趟的裁決。錯誤頁那一格用 24408a62 第 0 片的原句。
 */
async function selftestRetry() {
  const problems = []
  const expect = (cond, msg) => { if (!cond) problems.push(msg) }
  const label = 'design-system-components-agentpanel-展示--decision-card-errors @lg'
  const errorPage = () => new StoryRenderInstrumentError({ storyId: label, kind: 'storybook-error', reason: 'Storybook 顯示錯誤頁(story 不存在、模組載入失敗或渲染拋錯)', storybookError: 'expect(element).toBeVisible() | Received element is not visible:' })
  const good = { rows: [row({ id: label.split(' ')[0], density: 'lg', ...T.lg, ...BOX.hug, top: 16, bottom: 16, lastF: F.element })], regions: [], triggerMisses: [] }
  const run = async (script) => {
    let calls = 0, relaunches = 0
    const res = await measureWithRetry(label, async () => { const step = script[calls++]; if (step instanceof Error) throw step; return step }, async () => { relaunches++ })
    // 照 runScan 的接法:失敗 → instrument;成功 → rows 交給 judgeAll
    const verdict = judgeAll({ rows: res.got?.rows ?? [], regions: [], triggerMisses: [], ex: EMPTY_EX, bases: [], full: false })
    verdict.instrument.unshift(...(res.instrument ? [res.instrument] : []))
    return { res, calls, relaunches, verdict }
  }
  const once = await run([errorPage(), good])
  expect(once.calls === 2 && once.relaunches === 1 && !once.res.instrument && once.res.retried && once.verdict.instrument.length === 0 && once.verdict.failures.length === 0 && once.verdict.counts.measured === 1,
    `第一次錯誤頁、第二次開得起來應綠(重開 1 次、量到 1 格);實得 呼叫 ${once.calls} 次、重開 ${once.relaunches} 次、${JSON.stringify(once.verdict.instrument)} / ${JSON.stringify(once.verdict.failures)}`)
  const twice = await run([errorPage(), errorPage(), good])
  expect(twice.calls === 2 && twice.verdict.instrument.length === 1 && twice.verdict.instrument[0].includes(INSTRUMENT_FAIL_MARKER) && twice.verdict.instrument[0].includes(label) && twice.verdict.instrument[0].includes('toBeVisible'),
    `兩次都錯誤頁應判 INSTRUMENT-FAIL、點名 story 與錯誤原文、只試 2 次;實得 呼叫 ${twice.calls} 次、${JSON.stringify(twice.verdict.instrument)}`)
  const crash = await run([new Error('page.goto: Target page, context or browser has been closed'), good])
  expect(crash.calls === 2 && crash.verdict.instrument.length === 0, `瀏覽器掛掉一次、重開後量到應綠(原本就有的那一種重試);實得 呼叫 ${crash.calls} 次、${JSON.stringify(crash.verdict.instrument)}`)
  const cap = await run([new StoryRenderInstrumentError({ storyId: label, kind: 'click-cap', reason: '一般按鈕 + 選單觸發點 200 個' }), good])
  expect(cap.calls === 1 && cap.verdict.instrument.some((s) => s.includes('200 個')), `數量上限(重開也一樣)應不重試、直接儀器失效;實得 呼叫 ${cap.calls} 次、${JSON.stringify(cap.verdict.instrument)}`)
  const bug = await run([new TypeError('x is not a function'), good])
  expect(bug.calls === 1 && bug.verdict.instrument.length === 1, `量具自己的程式錯(不是開頁失敗)應不重試、直接儀器失效;實得 呼叫 ${bug.calls} 次`)
  return problems
}

/** --selftest (b):真建置。回 problems(空 = 通過)。 */
async function selftestBrowser(browser, server, ex) {
  const problems = []
  // 夜間會把這裡的輸出再讀一遍;印出機讀標記會被讀成「沒量到」(2026-12-31 夜間紅),用這支印就當場紅
  const out = printSelftestLine
  const exSel = exceptionSelectors(ex)
  const page = await browser.newPage({ viewport: VIEWPORT })
  const isControl = (r) => r.via !== 'initial' && (r.trigger ?? '').includes(CONTROL_TRIGGER) && r.declared === 'fill' && /data-data-table-outer/.test(r.lastDesc ?? '')
  const findControl = (got) => got.rows.filter(isControl)
  try {
    for (const density of DENSITIES) {
      const want = T[density].loose
      // 現況:點開才看得到、角色 bounded(邊緣標記)、底 = loose、綠
      const now = await measureStory(page, server.origin, server.notFound, CONTROL_STORY, density, { exSel })
      const c = findControl(now)
      const verdict = c.flatMap((r) => [...judgeRow(r, ex).failures, ...judgeRow(r, ex).instrument])
      if (c.length !== 1 || c[0].regionMark !== 'bounded' || Math.abs(c[0].bottom - want) > TOL || verdict.length) problems.push(`現況 @${density}:應量到 1 個點開才看得到的容器、標記 bounded、底 ${want}、綠;實得 ${c.length} 個 ${JSON.stringify(c.map((r) => ({ bottom: r.bottom, mark: r.regionMark })))} ${JSON.stringify(verdict)}`)
      else out(`  ✓ 現況 @${density}:「${CONTROL_TRIGGER}」點開 → DialogBody(fill)最後是表格(邊緣標記 bounded),底 ${c[0].bottom} = loose ${want}`)
      // δ:不點觸發點 → 那個容器不在結果裡(點開這一步是必要的)
      const noTrig = await measureStory(page, server.origin, server.notFound, CONTROL_STORY, density, { exSel, triggers: false })
      if (noTrig.rows.some((r) => /data-data-table-outer/.test(r.lastDesc ?? ''))) problems.push(`δ @${density}:不點觸發點也量到了表格容器 —— 前提變了(範例不再需要點開),點開這一步的必要性要重證`)
      else out(`  ✓ δ @${density}:不點觸發點 → 量到 ${noTrig.rows.length} 個容器,沒有那個對話框(A18 那則只有點開才量得到 —— 清單制的閘就是在這裡看不見)`)
      // γ:拿掉表格外框的邊緣標記 → 容器自判不到 → 底 48、紅、點名缺標記
      const gamma = await measureStory(page, server.origin, server.notFound, CONTROL_STORY, density, {
        exSel, beforeMeasure: (p) => p.evaluate(() => { for (const el of document.querySelectorAll('[data-data-table-outer]')) el.removeAttribute('data-layout-region') }),
      })
      const g = gamma.rows.filter((r) => r.via !== 'initial' && r.declared === 'fill' && /data-data-table-outer/.test(r.lastDesc ?? ''))
      const gRed = g.flatMap((r) => judgeRow(r, ex).failures)
      if (!(g.length === 1 && g[0].bottom === T[density].bottomToken && gRed.some((s) => s.includes('缺標記') && s.includes(`應 ${want}`)))) problems.push(`γ @${density}:拿掉表格的 data-layout-region 應紅(底 48、應 ${want}、點名缺標記);實得 ${JSON.stringify(g.map((r) => r.bottom))} ${JSON.stringify(gRed)}`)
      else out(`  ✓ γ @${density}:拿掉表格外框的 data-layout-region → 底 ${g[0].bottom}、紅「應 ${want}…缺標記」`)
      // β:容器不再自判(底一律 bottom)→ 同一格紅
      const beta = await measureStory(page, server.origin, server.notFound, CONTROL_STORY, density, {
        exSel, beforeMeasure: (p) => p.addStyleTag({ content: '[data-layout-body]{--layout-body-end:var(--layout-space-bottom)!important}' }),
      })
      const b = findControl(beta)
      const bRed = b.flatMap((r) => judgeRow(r, ex).failures)
      if (!(b.length === 1 && b[0].bottom === T[density].bottomToken && bRed.some((s) => s.includes(`應 ${want}`)))) problems.push(`β @${density}:容器不再自判應紅(底 48、應 ${want});實得 ${JSON.stringify(b.map((r) => r.bottom))} ${JSON.stringify(bRed)}`)
      else out(`  ✓ β @${density}:注入「容器不再自判」→ 對話框底 ${b[0].bottom}、紅「應 ${want}」`)
      // ν(2026-11-27 user 定 T6 乙):SurfaceBody 三段(hug,後面接 SurfaceFooter)現況底 = bottom 48、綠;
      // 對照組「容器不看 footer」(hug 的底一律與頂部同值 = 修前的 CSS)→ 底 tight、紅「後面接 footer」。
      // (2026-11-27 前這一格的破法是「底一律 bottom」、期望紅「與頂部同值」;三段範例有 footer,新規則下 48 就是對的值,破法改成反方向)
      const hugNow = (await measureStory(page, server.origin, server.notFound, HUG_STORY, density, { exSel, triggers: false })).rows.filter((r) => r.declared === 'hug')
      const nowRedH = hugNow.flatMap((r) => judgeRow(r, ex).failures)
      const betaHug = await measureStory(page, server.origin, server.notFound, HUG_STORY, density, {
        exSel, triggers: false, beforeMeasure: (p) => p.addStyleTag({ content: '[data-layout-body="hug"]{--layout-body-end:var(--layout-space-tight)!important}' }),
      })
      const hRed = betaHug.rows.filter((r) => r.declared === 'hug').flatMap((r) => judgeRow(r, ex).failures)
      if (!(hugNow.length >= 1 && hugNow.every((r) => r.footer && Math.abs(r.bottom - T[density].bottomToken) <= TOL) && !nowRedH.length)) problems.push(`ν @${density}:SurfaceBody 三段(hug + footer)現況應底 48、綠;實得 ${JSON.stringify(hugNow.map((r) => ({ bottom: r.bottom, footer: r.footer })))} ${JSON.stringify(nowRedH)}`)
      else if (!hRed.some((s) => s.includes('後面接 footer') && s.includes(`應 ${T[density].bottomToken}`))) problems.push(`ν @${density}:SurfaceBody 三段(hug)容器不看 footer 應紅「應 48…後面接 footer」;實得 ${JSON.stringify(hRed)}`)
      else out(`  ✓ ν @${density}:SurfaceBody 三段(hug + footer)現況底 ${hugNow[0].bottom}、綠;容器不看 footer → 紅「應 48…後面接 footer」`)
    }
    // 日期鈕:超過上限只點代表,代表打開的清單照量;不是同一種的照舊「沒量到」
    {
      const year = (beforeMeasure = null) => measureStory(page, server.origin, server.notFound, YEAR_STORY, 'md', { exSel, explore: false, beforeMeasure }).then((got) => ({ got, red: got.rows.flatMap((r) => judgeRow(r, ex).failures) }), (error) => ({ error: String(error?.message ?? error) }))
      const now = await year()
      const rep = now.got?.triggerRepeats[0], opened = new Set((now.got?.rows ?? []).filter((r) => r.via !== 'initial').map((r) => r.trigger))
      if (now.error || now.red.length || !(rep?.days === 365) || rep.clicked.length !== 4 || opened.size !== 4) problems.push(`日期鈕 現況:應 365 個只點 4 個(1 月 1 日同時是第一天與第一個沒事件的)、4 個都量到清單、綠;實得 ${now.error ?? JSON.stringify({ rep, opened: [...opened], red: now.red })}`)
      else out(`  ✓ 日期鈕 現況:365 個點 4 個(${rep.clicked.join(' / ')}),打開的清單都量到、綠`)
      const low = await year((p) => p.addStyleTag({ content: '[data-calendar-more-list] [data-layout-body], [data-calendar-more-list][data-layout-body] { --layout-body-end: 3px !important; padding-bottom: 3px !important; }' }))
      if (!low.red?.some((x) => x.includes(YEAR_STORY))) problems.push(`日期鈕 清單下留白改 3:應紅並指名 ${YEAR_STORY};實得 ${low.error ?? JSON.stringify(low.red)}`)
      else out(`  ✓ 日期鈕 清單下留白改 3 → 紅:${low.red[0].slice(0, 120)}`)
      const extra = (where, n) => (p) => p.evaluate(({ where, n }) => { for (const el of document.querySelectorAll('[data-lbe-extra]')) el.remove(); const at = document.querySelector(where); for (let i = 0; i < n; i++) { const b = document.createElement('button'); b.textContent = `別的 ${i + 1}`; b.setAttribute('aria-haspopup', 'dialog'); b.setAttribute('data-lbe-extra', ''); at.append(b) } }, { where, n })
      for (const [name, where, n] of [['grid 外 17 個', '#storybook-root', TRIGGER_CAP + 1], ['同一張 grid 混進第二種', '#storybook-root [role="grid"] td[data-day]', 1]]) {
        const got = await year(extra(where, n))
        // 通過的那一行不印標記原字:外層(gate-selftest-meta)看到標記一律判儀器失效(nightly 52946699618 browser-8)
        if (!got.error?.includes('超過上限')) problems.push(`日期鈕 ${name}:應照舊「沒量到」;實得 ${got.error ?? `量完了,紅 ${got.red.length} 筆`}`)
        else out(`  ✓ 日期鈕 ${name} → 照舊沒量到:${got.error.replaceAll(INSTRUMENT_FAIL_MARKER, '儀器失效').slice(0, 140)}`)
      }
    }
    // ε:一般按鈕 / 選單項目打開的對話框(審查 MF1)—— 點了量得到;不點(triggers:false)量不到
    for (const [story, want] of CLICK_STORIES) {
      const got = await measureStory(page, server.origin, server.notFound, story, 'md', { exSel })
      const seen = want.filter((w) => got.rows.some((r) => r.via !== 'initial' && !/^trigger#/.test(r.via) && r.trigger === w && r.declared === 'fill'))
      const none = await measureStory(page, server.origin, server.notFound, story, 'md', { exSel, triggers: false })
      const leaked = none.rows.filter((r) => r.declared === 'fill')
      if (seen.length !== want.length || leaked.length) problems.push(`ε ${story}:應點開量到 ${JSON.stringify(want)}、不點量不到;實得點開 ${JSON.stringify(seen)}、不點 ${leaked.length} 個`)
      else out(`  ✓ ε ${story}:點「${want.join('」「')}」打開的對話框量到;不點 → 量不到(只點 aria-haspopup="dialog" 的版本就是這樣漏掉)`)
    }
    // ζ(A103):觸發欄位裡有 Tag 移除鈕 —— 按欄位自己的表面打得開;對照組直接按那顆移除鈕 → 點了不開(修前按正中央,落在它上面就是這樣)
    {
      const own = await measureStory(page, server.origin, server.notFound, OWN_SURFACE_STORY, 'lg', { exSel, explore: false })
      const inner = await measureStory(page, server.origin, server.notFound, OWN_SURFACE_STORY, 'lg', { exSel, explore: false, clickAt: 'inner' })
      // 同一則、同一密度,只差按的位置(Combobox 的選單沒有 body 容器,量到 0 列是正常的,看的是有沒有打開)
      const of = (list) => list.filter((m) => (m.trigger ?? '').includes(OWN_SURFACE_TRIGGER))
      const targets = of(inner.innerTargets), missed = of(inner.triggerMisses)
      if (!targets.length) problems.push(`ζ @lg:${INSTRUMENT_FAIL_MARKER}:「${OWN_SURFACE_TRIGGER}」欄位裡找不到點得到的移除鈕,對照組沒有東西可按`)
      else if (of(own.triggerMisses).length || missed.length !== targets.length) problems.push(`ζ @lg:按自己的表面應每個「${OWN_SURFACE_TRIGGER}」都打得開、按欄位裡的「${targets[0].hit}」應都打不開;實得 自己的表面 ${of(own.triggerMisses).length} 個打不開、按裡面的 ${targets.length} 個有 ${missed.length} 個打不開`)
      else out(`  ✓ ζ @lg:「${OWN_SURFACE_TRIGGER}」按自己的表面全打得開;按欄位裡的 ${targets.map((t) => `「${t.hit}」`).join('')} → ${missed.length} 個都打不開`)
    }
    // η(A104):絕對定位的進度條算最後一個內容 —— 上傳管理面板(精簡列)底 = 與頂部同值;對照組把進度條藏起來 → 量到說明字、紅
    for (const density of DENSITIES) {
      const pick = (got) => got.rows.filter((r) => /data-slot=surface-body/.test(r.containerDesc ?? ''))
      const now = pick(await measureStory(page, server.origin, server.notFound, PROGRESS_STORY, density, { exSel, triggers: false }))
      const nowRed = now.flatMap((r) => [...judgeRow(r, ex).failures, ...judgeRow(r, ex).instrument])
      const hidden = pick(await measureStory(page, server.origin, server.notFound, PROGRESS_STORY, density, {
        exSel, triggers: false, beforeMeasure: (p) => p.addStyleTag({ content: '[data-slot="surface-body"] [role=progressbar]{display:none!important}' }),
      }))
      const hRed = hidden.flatMap((r) => judgeRow(r, ex).failures)
      const want = T[density].tight
      if (!(now.length === 1 && /progressbar/.test(now[0].lastDesc ?? '') && Math.abs(now[0].bottom - want) <= TOL && !nowRed.length && hidden.length === 1 && hidden[0].bottom > want + TOL && hRed.some((s) => s.includes('與頂部同值')))) {
        problems.push(`η @${density}:上傳管理面板(精簡列)應量到進度條、底 ${want}、綠;藏起進度條應紅「與頂部同值」;實得 ${JSON.stringify(now.map((r) => ({ bottom: r.bottom, last: r.lastDesc })))} ${JSON.stringify(nowRed)} / 藏起 ${JSON.stringify(hidden.map((r) => r.bottom))} ${JSON.stringify(hRed)}`)
      } else out(`  ✓ η @${density}:上傳管理面板(精簡列)最後是絕對定位的進度條 → 底 ${now[0].bottom} = 頂;藏起進度條 → 量到說明字、底 ${hidden[0].bottom}、紅「與頂部同值」`)
    }
    // θ(2026-11-26):標頭的分隔線被元件規格拿掉(Calendar「+N」清單)→ 頂從標頭內容的底量(規則 2「量法三點」(2)),頂 = 底 = tight、綠;
    // 對照組畫回標頭的分隔線 → 頂改量標頭外框底(0)、底仍 tight → 紅「與頂部同值」;決策卡(標頭與 footer 的線都拿掉、body 後面還有 footer)照舊量 band 外框
    for (const density of DENSITIES) {
      const list = (got) => got.rows.filter((r) => /data-slot=surface-body/.test(r.containerDesc ?? '') && /^\d+月\d+日/u.test(r.headerText ?? ''))
      const now = list(await measureStory(page, server.origin, server.notFound, OPEN_HEAD_STORY, density, { exSel, explore: false }))
      const nowRed = now.flatMap((r) => [...judgeRow(r, ex).failures, ...judgeRow(r, ex).instrument])
      // 期望值讀容器自己的 tight:Popover 外殼把版面間距鎖在標準密度(popover.tsx data-layout-space="md"),寬鬆密度也是 12
      const want = now[0]?.tight ?? NaN
      const lined = list(await measureStory(page, server.origin, server.notFound, OPEN_HEAD_STORY, density, {
        exSel, explore: false, beforeMeasure: (p) => p.addStyleTag({ content: '[data-calendar-more-list] [data-slot="surface-header"]{border-bottom:1px solid currentColor!important}' }),
      }))
      const lRed = lined.flatMap((r) => judgeRow(r, ex).failures)
      const card = (await measureStory(page, server.origin, server.notFound, DECISION_STORY, density, { exSel, triggers: false, explore: false })).rows
        .filter((r) => (r.headerText ?? '').includes(DECISION_HEADER))
      const cardRed = card.flatMap((r) => [...judgeRow(r, ex).failures, ...judgeRow(r, ex).instrument])
      const ok = now.length === 1 && now[0].topFrom === 'header-content' && Math.abs(now[0].top - want) <= TOL && Math.abs(now[0].bottom - want) <= TOL && !nowRed.length
        && lined.length === 1 && lined[0].topFrom === 'header-box' && lined[0].top < want - TOL && lRed.some((s) => s.includes('與頂部同值'))
        && card.length === 1 && card[0].topFrom === 'header-box' && !cardRed.length
      if (!ok) problems.push(`θ @${density}:Calendar「+N」清單應從標頭內容底量、頂 = 底 = ${want}、綠;畫回分隔線應改量標頭外框、紅「與頂部同值」;決策卡應照舊量標頭外框、綠;實得 ${JSON.stringify(now.map((r) => ({ topFrom: r.topFrom, top: r.top, bottom: r.bottom })))} ${JSON.stringify(nowRed)} / 畫回線 ${JSON.stringify(lined.map((r) => ({ topFrom: r.topFrom, top: r.top, bottom: r.bottom })))} ${JSON.stringify(lRed)} / 決策卡 ${JSON.stringify(card.map((r) => ({ topFrom: r.topFrom, top: r.top, bottom: r.bottom })))} ${JSON.stringify(cardRed)}`)
      else out(`  ✓ θ @${density}:Calendar「+N」清單標頭沒有分隔線 → 從標頭內容底量,頂 ${now[0].top} = 底 ${now[0].bottom};畫回分隔線 → 量標頭外框、頂 ${lined[0].top}、紅「與頂部同值」;決策卡(後面還有 footer)照舊量標頭外框,頂 ${card[0].top} / 底 ${card[0].bottom}、綠`)
    }
    // ι(2026-11-26):就地編輯的框算一個欄位(Calendar 事件詳情,最後一欄是就地編輯的類別 Tag;play 打開)→ 量框外框、底 = loose、綠;
    // 對照組拿掉 InlineEdit 根的 data-field-reading(= 不認得框)→ 量到框裡的 Tag / 字、紅。
    // 事件詳情客製(calendar.spec.md「事件詳情浮層」):標題列無底線(2026-11-27 起);標題 → 第一欄 = 底 = loose(2026-12-29 起),照 hug「底 = 頂」。
    for (const density of DENSITIES) {
      const pick = (got) => got.rows.filter((r) => /data-slot=surface-body/.test(r.containerDesc ?? '') && (r.headerText ?? '') === INLINE_FRAME_HEADER)
      const now = pick(await measureStory(page, server.origin, server.notFound, INLINE_FRAME_STORY, density, { exSel, triggers: false, explore: false }))
      const nowRed = now.flatMap((r) => [...judgeRow(r, ex).failures, ...judgeRow(r, ex).instrument])
      const want = now[0]?.loose ?? NaN
      const bare = pick(await measureStory(page, server.origin, server.notFound, INLINE_FRAME_STORY, density, {
        exSel, triggers: false, explore: false, beforeMeasure: (p) => p.evaluate(() => document.querySelectorAll('[data-field-reading]').forEach((el) => el.removeAttribute('data-field-reading'))),
      }))
      const bRed = bare.flatMap((r) => judgeRow(r, ex).failures)
      const wantTop = want
      const ok = now.length === 1 && Math.abs(now[0].bottom - want) <= TOL && Math.abs(now[0].top - wantTop) <= TOL && !nowRed.length && bare.length === 1 && bRed.length > 0
      if (!ok) problems.push(`ι @${density}:Calendar 詳情最後一欄是就地編輯 → 應量框外框、頂 = ${wantTop}、底 = ${want}(loose)、綠;拿掉 data-field-reading 應紅;實得 ${JSON.stringify(now.map((r) => ({ top: r.top, bottom: r.bottom, last: r.lastDesc })))} ${JSON.stringify(nowRed)} / 拿掉 ${JSON.stringify(bare.map((r) => ({ bottom: r.bottom, last: r.lastDesc })))} ${JSON.stringify(bRed)}`)
      else out(`  ✓ ι @${density}:Calendar 詳情最後一欄是就地編輯 → 量框外框,頂 ${now[0].top}、底 ${now[0].bottom}(loose);拿掉 data-field-reading → 底 ${bare[0].bottom}、紅`)
    }
    // κ(2026-11-26):Calendar 根節點的邊緣標記(calendar.spec.md「外殼」;layoutSpace.spec.md 規則 4「元件根部宣告自己的邊緣」)。2026-11-29 起範例外層本來就宣告 data-layout-body="fill"(BL-073);
    // 這裡照舊把「產品上線週」的外層 div 釘成那種容器(拿掉範例自己的 p-*、宣告 data-layout-body="fill";月曆固定 600 高,下方留空白 = 撐滿的容器),
    // 月曆是最後一塊 → 標記 bounded、底 = loose、綠。月曆根節點沒有標記時這一格量不到容器、紅(這一格就是「Calendar 根節點標 bounded」);
    // 對照組拿掉標記 → 容器把月曆當一般元素給 48、紅「應 loose…缺標記」(同 γ 的表格)。
    // 2026-11-27 起框只圍格子區(calendar.spec.md「外殼」):標記在格子區(= 格陣本身)、根節點沒有標記 → 容器穿過根節點這一層包層看到它
    //(layoutSpace.css 容器自判穿過沒有標記的包層,層數上限 = gen-layout-space-edge-selectors.mjs 的 WRAPPER_DEPTH);格子區要是根節點的最後一個子節點、根節點要是範例外層的最後一個子節點。
    const asFillBody = (strip) => (p) => p.evaluate((strip) => {
      const region = document.querySelector('#storybook-root [role=grid]')?.closest('[data-layout-region]')
      const cal = region?.parentElement
      const wrap = cal?.parentElement
      if (!region || !cal || !wrap || cal.lastElementChild !== region || wrap.lastElementChild !== cal || cal.hasAttribute('data-layout-region')) return
      for (const c of [...wrap.classList]) if (/^p[trblxy]?-/.test(c)) wrap.classList.remove(c)
      wrap.setAttribute('data-layout-body', 'fill')
      cal.style.setProperty('height', '600px')
      if (strip) region.removeAttribute('data-layout-region')
    }, strip)
    for (const density of DENSITIES) {
      const want = T[density].loose
      const pick = (got) => got.rows.filter((r) => r.declared === 'fill')
      const now = pick(await measureStory(page, server.origin, server.notFound, CALENDAR_FRAME_STORY, density, { exSel, triggers: false, explore: false, beforeMeasure: asFillBody(false) }))
      const nowRed = now.flatMap((r) => [...judgeRow(r, ex).failures, ...judgeRow(r, ex).instrument])
      const bare = pick(await measureStory(page, server.origin, server.notFound, CALENDAR_FRAME_STORY, density, { exSel, triggers: false, explore: false, beforeMeasure: asFillBody(true) }))
      const bRed = bare.flatMap((r) => judgeRow(r, ex).failures)
      const ok = now.length === 1 && now[0].regionMark === 'bounded' && Math.abs(now[0].bottom - want) <= TOL && !nowRed.length
        && bare.length === 1 && Math.abs(bare[0].bottom - T[density].bottomToken) <= TOL && bRed.some((s) => s.includes('缺標記') && s.includes(`應 ${want}`))
      if (!ok) problems.push(`κ @${density}:月曆放進 data-layout-body="fill" 的容器、是最後一塊 → 應量到 1 個容器、標記 bounded、底 ${want}、綠;拿掉標記應底 48、紅「應 ${want}…缺標記」;實得 ${JSON.stringify(now.map((r) => ({ bottom: r.bottom, mark: r.regionMark, last: r.lastDesc })))} ${JSON.stringify(nowRed)} / 拿掉 ${JSON.stringify(bare.map((r) => ({ bottom: r.bottom, last: r.lastDesc })))} ${JSON.stringify(bRed)}`)
      else out(`  ✓ κ @${density}:月曆是 fill 容器的最後一塊 → 邊緣標記 bounded、底 ${now[0].bottom} = loose;拿掉標記 → 底 ${bare[0].bottom}、紅「應 ${want}…缺標記」`)
    }
    // υ(2026-11-29,BL-037;workspace 0.1.0-beta.154 回報 C4a):容器自判的穿層上限。test-only「容器自判:分頁裡的表格(穿三層包層)」
    // = 對話框主體 → TabsContent → 分頁元件根 → 區段包層(div;workspace 原為 <section>)→ DataTable(有框、最後一塊)→ 底 = loose、綠;多包一層(四層)仍綠;
    // 包到五層(超過 gen-layout-space-edge-selectors.mjs 的 WRAPPER_DEPTH)→ 容器判不到、底 48、紅「應 loose」;
    // 拿掉修正:把底 bounded 那條規則換回修前的兩層版本(同一支產生器 edgeRule(…, 2))→ 原樣本底 48、紅。
    const wrapTable = (extra) => (p) => p.evaluate((extra) => {
      const table = document.querySelector('[data-edge-depth-probe] > div:last-child > [data-data-table-outer]')
      if (!table) return
      let node = table
      for (let i = 0; i < extra; i += 1) {
        const w = document.createElement('div')
        node.parentElement.insertBefore(w, node)
        w.appendChild(node)
        node = w
      }
    }, extra)
    const preFixRule = edgeRule('bottom-bounded', 2).trim()
    const swapToPreFix = async (p) => {
      const swapped = await p.evaluate((ruleText) => {
        const walk = (list) => {
          for (let i = 0; i < list.cssRules.length; i += 1) {
            const r = list.cssRules[i]
            if (r instanceof CSSStyleRule) {
              if (r.selectorText.startsWith('[data-layout-body]:has(') && r.selectorText.includes('data-layout-region="bounded"')
                && r.style.getPropertyValue('--layout-body-end').includes('loose')) {
                list.deleteRule(i)
                list.insertRule(ruleText, i)
                return true
              }
            } else if (r.cssRules && walk(r)) return true
          }
          return false
        }
        for (const s of document.styleSheets) { try { if (walk(s)) return true } catch { /* 跨來源樣式表讀不到 cssRules,略過 */ } }
        return false
      }, preFixRule)
      if (!swapped) throw new Error('υ:找不到 layoutSpace.css 底 bounded 那條 :has() 規則,換不回修前版本(儀器失效)')
    }
    for (const density of DENSITIES) {
      const want = T[density].loose
      const pick = (got) => got.rows.filter((r) => r.declared === 'fill' && /data-data-table-outer/.test(r.lastDesc ?? ''))
      const run = (beforeMeasure) => measureStory(page, server.origin, server.notFound, EDGE_DEPTH_STORY, density, { exSel, triggers: false, explore: false, beforeMeasure })
      const now = pick(await run(undefined))
      const nowRed = now.flatMap((r) => [...judgeRow(r, ex).failures, ...judgeRow(r, ex).instrument])
      const four = pick(await run(wrapTable(1)))
      const fourRed = four.flatMap((r) => [...judgeRow(r, ex).failures, ...judgeRow(r, ex).instrument])
      const five = pick(await run(wrapTable(2)))
      const fiveRed = five.flatMap((r) => judgeRow(r, ex).failures)
      const pre = pick(await run(swapToPreFix))
      const preRed = pre.flatMap((r) => judgeRow(r, ex).failures)
      const red48 = (rows, reds) => rows.length === 1 && Math.abs(rows[0].bottom - T[density].bottomToken) <= TOL && reds.some((s) => s.includes(`應 ${want}`))
      const ok = now.length === 1 && now[0].regionMark === 'bounded' && Math.abs(now[0].bottom - want) <= TOL && !nowRed.length
        && four.length === 1 && Math.abs(four[0].bottom - want) <= TOL && !fourRed.length
        && red48(five, fiveRed) && red48(pre, preRed)
      if (!ok) problems.push(`υ @${density}:分頁裡的表格(三層包層)應底 ${want}、綠;四層仍綠;五層應底 48、紅「應 ${want}」;換回修前兩層規則應底 48、紅;實得 三層 ${JSON.stringify(now.map((r) => ({ bottom: r.bottom, mark: r.regionMark, last: r.lastDesc })))} ${JSON.stringify(nowRed)} / 四層 ${JSON.stringify(four.map((r) => r.bottom))} ${JSON.stringify(fourRed)} / 五層 ${JSON.stringify(five.map((r) => r.bottom))} ${JSON.stringify(fiveRed)} / 修前 ${JSON.stringify(pre.map((r) => r.bottom))} ${JSON.stringify(preRed)}`)
      else out(`  ✓ υ @${density}:分頁裡的表格(三層包層)底 ${now[0].bottom} = loose、四層 ${four[0].bottom} 綠;五層 → 底 ${five[0].bottom}、紅「應 ${want}」;換回修前兩層規則 → 底 ${pre[0].bottom}、紅`)
    }
    // φ(2026-11-29,BL-081,user 定甲):帶分頁列的 DataTable 是主體最後一塊、容器後面接 footer → 分頁列下方 = tight
    //(分頁列標 control-row;撐滿的對話框、貼內容的浮層各一則)。拿掉修正的 CSS(刪掉 layoutSpace.css 的 control-row 那一條 = 容器不再自判)
    // → 底 48、紅「應 tight」。另記一格:連標記也拿掉 = 修前整包(底 48,閘照一般元素判 48、綠 —— 閘認 control-row 只看標記,標記實不實由 judgeRegions 驗)
    const dropControlRowRule = (p) => p.evaluate(() => {
      const walk = (list) => {
        for (let i = 0; i < list.cssRules.length; i += 1) {
          const r = list.cssRules[i]
          if (r instanceof CSSStyleRule) { if (r.selectorText.includes('data-layout-region="control-row"')) { list.deleteRule(i); return true } } else if (r.cssRules && walk(r)) return true
        }
        return false
      }
      for (const s of document.styleSheets) { try { if (walk(s)) return true } catch { /* 跨來源樣式表讀不到 cssRules,略過 */ } }
      return false
    }).then((done) => { if (!done) throw new Error('φ:找不到 layoutSpace.css 的 control-row 規則(儀器失效)') })
    for (const [declared, story, withFooter] of CONTROL_ROW_STORIES) {
      for (const density of DENSITIES) {
        const pick = (got) => got.rows.filter((r) => r.declared === declared && Boolean(r.footer) === withFooter)
        const run = (beforeMeasure) => measureStory(page, server.origin, server.notFound, story, density, { exSel, triggers: false, explore: false, beforeMeasure })
        const now = pick(await run(undefined))
        const nowRed = now.flatMap((r) => [...judgeRow(r, ex).failures, ...judgeRow(r, ex).instrument])
        const want = now[0]?.tight ?? NaN // 浮層外殼把版面間距鎖在標準密度(popover.tsx data-layout-space="md"):期望值讀容器自己的 tight
        const noRule = pick(await run(dropControlRowRule))
        const nRed = noRule.flatMap((r) => judgeRow(r, ex).failures)
        const bare = pick(await run((p) => p.evaluate(() => { for (const el of document.querySelectorAll('[data-layout-region="control-row"]')) el.removeAttribute('data-layout-region') })))
        const ok = now.length === 1 && now[0].regionMark === 'control-row' && Math.abs(now[0].bottom - want) <= TOL && !nowRed.length
          && noRule.length === 1 && Math.abs(noRule[0].bottom - noRule[0].bottomToken) <= TOL && nRed.some((s) => s.includes(`應 ${want}`))
          && bare.length === 1 && Math.abs(bare[0].bottom - bare[0].bottomToken) <= TOL
        if (!ok) problems.push(`φ ${declared} @${density}:帶分頁列的表格${withFooter ? " + footer" : "(整頁、沒有 footer)"} 應標記 control-row、底 tight ${want}、綠;刪掉 control-row 規則應底 48、紅「應 ${want}」;連標記拿掉(修前)應底 48;實得 ${JSON.stringify(now.map((r) => ({ bottom: r.bottom, mark: r.regionMark, footer: r.footer, last: r.lastDesc })))} ${JSON.stringify(nowRed)} / 刪規則 ${JSON.stringify(noRule.map((r) => ({ bottom: r.bottom, mark: r.regionMark })))} ${JSON.stringify(nRed)} / 修前 ${JSON.stringify(bare.map((r) => r.bottom))}`)
        else out(`  ✓ φ ${declared} @${density}:帶分頁列的表格${withFooter ? " + footer" : "(整頁、沒有 footer)"} → 標記 control-row、底 ${now[0].bottom} = tight;刪掉 control-row 規則 → 底 ${noRule[0].bottom}、紅「應 ${want}」;連標記拿掉(修前)→ 底 ${bare[0].bottom}`)
      }
    }
    // λ(2026-11-27,產品 canary 回報 H4):頂部也由容器自己判 —— Dialog「長內容:開啟狀態」(成員列表)主體第一個是標 unbounded 的清單、沒寫 !pt-0
    // → 容器頂 0、清單外框貼主體內緣、綠;對照組拿掉頂部那條 CSS(--layout-body-start 釘回 tight = 修前)→ 頂 = tight、紅「應 0」
    for (const density of DENSITIES) {
      const pick = (got) => got.rows.filter((r) => r.declared === 'fill' && r.firstMark === 'unbounded')
      const now = pick(await measureStory(page, server.origin, server.notFound, TOP_SELF_STORY, density, { exSel, triggers: false, explore: false }))
      const nowRed = now.flatMap((r) => [...judgeRow(r, ex).failures, ...judgeRow(r, ex).instrument])
      const pinned = pick(await measureStory(page, server.origin, server.notFound, TOP_SELF_STORY, density, {
        exSel, triggers: false, explore: false, beforeMeasure: (p) => p.addStyleTag({ content: '[data-layout-body]{--layout-body-start:var(--layout-space-tight)!important}' }),
      }))
      const pRed = pinned.flatMap((r) => judgeRow(r, ex).failures)
      const ok = now.length === 1 && Math.abs(now[0].topIn) <= TOL && now[0].padTop === 0 && !nowRed.length
        && pinned.length === 1 && Math.abs(pinned[0].topIn - T[density].tight) <= TOL && pRed.some((s) => s.includes('應 0'))
      if (!ok) problems.push(`λ @${density}:成員列表主體第一個是 unbounded 清單 → 應頂 0、綠;拿掉頂部自判應頂 tight、紅「應 0」;實得 ${JSON.stringify(now.map((r) => ({ topIn: r.topIn, padTop: r.padTop, first: r.firstDesc })))} ${JSON.stringify(nowRed)} / ${JSON.stringify(pinned.map((r) => ({ topIn: r.topIn, padTop: r.padTop })))} ${JSON.stringify(pRed)}`)
      else out(`  ✓ λ @${density}:成員列表主體第一個是 unbounded 清單 → 頂 ${now[0].topIn}、綠;拿掉頂部自判 → 頂 ${pinned[0].topIn}、紅「應 0」`)
    }
    // μ(2026-11-27 規格核對 D):hug 容器第一個是 unbounded 清單、最後一個是一般元素 → 頂 0(頂部自判)、底仍 = tight(不跟著頂部變 0)。
    // DS 目前沒有這種範例:把 SurfaceBody 三段那一則的第一個 hug 容器最前面插一份標 unbounded 的清單(人名兩列,py-2 自帶上下內距)當夾具;
    // 對照組把 hug 的底改回讀 --layout-body-start(= 已提交 d2680b30 的寫法)→ 底 0、紅「應 tight」
    const withListFirst = (extraCss) => async (p) => {
      if (extraCss) await p.addStyleTag({ content: extraCss })
      await p.evaluate(() => {
        const body = document.querySelector('[data-layout-body="hug"]')
        if (!body) return
        const list = document.createElement('div')
        list.setAttribute('data-layout-region', 'unbounded')
        list.className = 'py-2'
        for (const name of ['Ada Chen', 'Ben Lin']) { const row = document.createElement('div'); row.textContent = name; list.appendChild(row) }
        body.prepend(list)
        // 2026-11-27:三段範例有 SurfaceFooter,後面接 footer 的底 = 48(T6 乙)—— 這一格驗的是「沒有 footer 時底不跟著頂部變 0」,拿掉 footer
        for (const ft of body.parentElement?.querySelectorAll(':scope > [data-slot="surface-footer"]') ?? []) ft.remove()
      })
    }
    // ξ(2026-11-27 user 定 T4;BL-082 C2 / C3 2026-12-06 起容器自判):同一個 hug 容器拿掉標頭與 footer,把 footer 裡 DS 的兩顆有框按鈕
    // (tertiary「取消」/ primary「寄出邀請」,外框的 cva 帶 framed-control)搬到主體的最前面與最後面 → 容器自判頂 / 底 loose → 綠(證明 DS 按鈕真的帶標記、
    // CSS 真的認);對照組:同一頁拿掉兩顆按鈕的 framed-control(= 修前 / 缺標記)→ 容器照舊 tight → 頂、底都紅「應 loose」
    const withFramedEnds = (stripMark) => async (p) => {
      await p.evaluate((stripMark) => {
        const body = document.querySelector('[data-layout-body="hug"]')
        if (!body) return
        const btns = [...(body.parentElement?.querySelectorAll(':scope > [data-slot="surface-footer"] button') ?? [])]
        if (btns.length < 2) return
        if (stripMark) for (const b of btns) b.classList.remove('framed-control')
        body.prepend(btns[0])
        body.append(btns[btns.length - 1])
        for (const x of body.parentElement?.querySelectorAll(':scope > [data-slot="surface-footer"], :scope > [data-slot="surface-header"]') ?? []) x.remove()
      }, stripMark)
    }
    for (const density of DENSITIES) {
      const pick = (got) => got.rows.filter((r) => r.declared === 'hug' && (r.firstFramed || r.firstFramedMark) && (r.framedControl || r.framedMark))
      const now = pick(await measureStory(page, server.origin, server.notFound, HUG_STORY, density, { exSel, triggers: false, explore: false, beforeMeasure: withFramedEnds(false) }))
      const nRed = now.flatMap((r) => [...judgeRow(r, ex).failures, ...judgeRow(r, ex).instrument])
      const broken = pick(await measureStory(page, server.origin, server.notFound, HUG_STORY, density, { exSel, triggers: false, explore: false, beforeMeasure: withFramedEnds(true) }))
      const bRed = broken.flatMap((r) => judgeRow(r, ex).failures)
      const loose = now[0]?.loose ?? NaN
      const ok = now.length === 1 && !now[0].footer && now[0].framedMark && now[0].firstFramedMark && Math.abs(now[0].padTop - loose) <= TOL && Math.abs(now[0].bottom - loose) <= TOL && !nRed.length
        && broken.length === 1 && !broken[0].framedMark && !broken[0].firstFramedMark
        && bRed.some((s) => s.includes(`應 ${loose}`) && s.includes('T4') && s.includes('缺標記')) && bRed.some((s) => s.includes(`應 loose ${loose}`) && s.includes('缺標記'))
      if (!ok) problems.push(`ξ @${density}:hug 容器沒有標頭 / footer、頭尾是 DS 的有框按鈕 → 容器自判頂底 loose 應綠;拿掉 framed-control 應頂底都紅「應 loose…缺標記」;實得 ${JSON.stringify(now.map((r) => ({ top: r.padTop, bottom: r.bottom, footer: r.footer, mark: r.framedMark, firstMark: r.firstFramedMark })))} ${JSON.stringify(nRed)} / ${JSON.stringify(broken.map((r) => ({ top: r.padTop, bottom: r.bottom, mark: r.framedMark })))} ${JSON.stringify(bRed)}`)
      else out(`  ✓ ξ @${density}:hug 容器頭尾是 DS 的有框按鈕、沒有標頭與 footer → 容器自判頂 ${now[0].padTop} / 底 ${now[0].bottom}、綠;拿掉 framed-control → 頂 ${broken[0].padTop} / 底 ${broken[0].bottom} 紅「應 loose…缺標記」(T4)`)
    }
    // T4：水平欄位的標籤與輸入框同底。保留同一個畫面，縮短底距後必須抓到有框控件離容器底太近。
    for (const density of DENSITIES) {
      const { rows } = await measureStory(page, server.origin, server.notFound, HORIZONTAL_FIELD_STORY, density, { exSel, triggers: false })
      const [now] = rows.filter((r) => r.declared === 'hug')
      const base = now && judgeRow(now, ex)
      if (!now?.framedControl || !now.framedMark || base.skipped || base.instrument.length || base.failures.length || Math.abs(now.bottom - now.loose) > TOL) {
        problems.push(`水平欄位 @${density}：最後一列的有框控件應採 loose，實測 ${now?.lastDesc} 底 ${now?.bottom}`)
        continue
      }
      const body = page.locator('[data-layout-body="hug"]')
      const k = await body.evaluate((el) => {
        el.style.setProperty('padding-bottom', 'var(--layout-space-tight)', 'important')
        return el.getAttribute('data-lbe-c')
      })
      const broken = await page.evaluate(probeContainer, { k, followStep: FOLLOW_STEP, exSel })
      const red = judgeRow({ id: now.id, density, via: now.via, src: now.src, ...broken }, ex)
      if (red.instrument.length || Math.abs(broken.bottom - now.tight) > TOL || !red.failures.some((s) => s.includes('T4') && s.includes(`應 ${now.loose}`))) {
        problems.push(`水平欄位 @${density}：縮成 tight 沒有抓到底距錯誤`)
      } else out(`  ✓ 水平欄位 @${density}：標籤與控件同底採 ${now.bottom}，縮成 ${broken.bottom} 會攔下`)
    }
    for (const density of DENSITIES) {
      const pick = (got) => got.rows.filter((r) => r.declared === 'hug' && r.firstMark === 'unbounded')
      const now = pick(await measureStory(page, server.origin, server.notFound, HUG_STORY, density, { exSel, triggers: false, explore: false, beforeMeasure: withListFirst(null) }))
      const nowRed = now.flatMap((r) => [...judgeRow(r, ex).failures, ...judgeRow(r, ex).instrument])
      const back = pick(await measureStory(page, server.origin, server.notFound, HUG_STORY, density, {
        exSel, triggers: false, explore: false, beforeMeasure: withListFirst('[data-layout-body="hug"]{--layout-body-end:var(--layout-body-start)!important}'),
      }))
      const bRed = back.flatMap((r) => judgeRow(r, ex).failures)
      const want = now[0]?.tight ?? NaN
      const ok = now.length === 1 && Math.abs(now[0].topIn) <= TOL && Math.abs(now[0].bottom - want) <= TOL && !nowRed.length
        && back.length === 1 && Math.abs(back[0].bottom) <= TOL && bRed.some((s) => s.includes(`應 ${want}`))
      if (!ok) problems.push(`μ @${density}:hug 容器第一個是 unbounded 清單、最後是一般元素 → 應頂 0、底 ${want}、綠;底改回讀頂部變數應底 0、紅「應 ${want}」;實得 ${JSON.stringify(now.map((r) => ({ topIn: r.topIn, bottom: r.bottom, last: r.lastDesc })))} ${JSON.stringify(nowRed)} / ${JSON.stringify(back.map((r) => ({ bottom: r.bottom })))} ${JSON.stringify(bRed)}`)
      else out(`  ✓ μ @${density}:hug 容器第一個是 unbounded 清單、最後是一般元素 → 頂 ${now[0].topIn}、底 ${now[0].bottom} = tight;底改回讀頂部變數 → 底 ${back[0].bottom}、紅「應 ${want}」`)
    }
    // ── 2026-11-28 A1 量畫面判的對照組(user「你確保你真的能夠正確判斷出來就好」驗收 ②)──
    // ο 拿掉 DS 清單標記仍認得出清單:Popover 展示「開啟狀態」(Command 勾選清單 + footer)。現況:清單外框標 unbounded、底 0、綠;
    //   拿掉標記(+ 範例自己寫的 !pt-0 / !pb-0;2026-11-29 起共用的 status-filter-popover.tsx 只撤左右、本來就沒寫,這一步變成保險)= 只剩容器自判 → 容器把它當一般元素 + footer 給 48;
    //   新判法量畫面認出清單、紅「清單…缺標記…應 0」,舊判法同一格綠(修前看不到)
    // π 手寫、沒有標記的一串條目認得出:OverlaySurface 三段式的主體換成三筆「檔名 + 移除鈕」、筆距 tight(後面接 footer)→ 容器給 48;新判法紅「一串同樣的條目…應 tight」、
    //   舊判法綠;容器底改成 tight(= 筆距)→ 新判法綠
    // ρ 一般表單欄位 + footer 不被誤判:同一個主體換成三個「標籤 + 輸入框」、筆距 loose(後面接 footer)→ 新判法不認成清單 / 一串條目,照一般元素 48、綠;
    //   勾選群組(選項列貼列、有內距、但在容器左右內距裡)→ 不認成清單、綠。勾選群組用 DS 真的 CheckboxGroup 標記:從 Checkbox 展示「一組可複選的項目」(md 那一組)
    //   複製下來、拿掉帶說明的那一列(同高的兩列),放進同一個主體。2026-11-29 前直接量 Popover 設計原則「依狀態篩選」的勾選群組 —— 那一則改用 DS 清單元件
    //   (overlay-surface.spec.md「預設:浮層的 body 是一份可選清單 → 走選單列」;待辦 BL-030「自我測試 ρ 的對照組要換」),全 DS 已沒有浮層裡的勾選群組可量
    const STATUS_STORY = 'design-system-components-popover-展示--open-snapshot'
    const CHECKBOX_GROUP_STORY = 'design-system-components-checkbox-展示--vertical-group'
    const both = (r) => ({ nu: judgeRow(r, ex), old: judgeRow(r, ex, { legacy: true }) })
    const replaceHug = (html, extraCss) => async (p) => {
      if (extraCss) await p.addStyleTag({ content: extraCss })
      await p.evaluate((html) => { const body = document.querySelector('[data-layout-body="hug"]'); if (body) body.innerHTML = html }, html)
    }
    await openAt(page, server.origin, server.notFound, CHECKBOX_GROUP_STORY, 'md')
    const GROUP = await page.evaluate(() => {
      const g = [...document.querySelectorAll('[role="group"]')].filter((el) => el.getAttribute('aria-label') === '商品類別')[1] // sm / md / lg 三組的 md
      if (!g) return null
      const c = g.cloneNode(true)
      for (const k of [...c.children]) if ((k.textContent ?? '').includes('桌椅')) k.remove() // 帶說明的那一列比較高,拿掉 → 剩同高的兩列
      return c.children.length >= 2 ? c.outerHTML : null
    })
    if (!GROUP) problems.push(`ρ:Checkbox 展示「一組可複選的項目」找不到 md 那一組 CheckboxGroup(role=group、aria-label=商品類別)或剩不到兩列 —— 對照組的夾具壞了`)
    const btn = '<button type="button" aria-label="移除" style="width:24px;height:24px;display:inline-flex;align-items:center;justify-content:center"><svg width="16" height="16" viewBox="0 0 16 16"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor"/></svg></button>'
    const SERIES = `<div style="display:flex;flex-direction:column;gap:var(--layout-space-tight)">${['設計稿-v3.fig', '需求規格.pdf', '客戶名單.csv'].map((f) => `<div style="display:flex;align-items:center;justify-content:space-between"><span>${f}</span>${btn}</div>`).join('')}</div>`
    const FORM = `<div style="display:flex;flex-direction:column;gap:var(--layout-space-loose)">${['專案名稱', '負責人', '截止日'].map((l, i) => `<div style="display:flex;flex-direction:column;gap:4px"><label for="lbe-f${i}">${l}</label><input id="lbe-f${i}" style="height:32px;border:1px solid #8c8c8c;border-radius:6px"></div>`).join('')}</div>`
    for (const density of DENSITIES) {
      const pickS = (got) => got.rows.filter((r) => (r.headerText ?? '').includes('依狀態篩選'))
      const now = pickS(await measureStory(page, server.origin, server.notFound, STATUS_STORY, density, { exSel, triggers: false, explore: false }))
      // 拿掉標記(+ 範例自己寫的 !pt-0 / !pb-0);roles = true 再拿掉清單的 role(listbox / option / group)= 手寫、沒有語意的清單:舊判法靠 role 認清單,這時就看不到
      const strip = (roles) => (p) => p.evaluate((roles) => {
        for (const el of document.querySelectorAll('[data-layout-region="unbounded"]')) el.removeAttribute('data-layout-region')
        for (const el of document.querySelectorAll('[data-layout-body]')) el.classList.remove('!pt-0', '!pb-0')
        if (roles) for (const el of document.querySelectorAll('[data-layout-body] [role=listbox], [data-layout-body] [role=option], [data-layout-body] [role=group]')) el.removeAttribute('role')
      }, roles)
      const stripped = pickS(await measureStory(page, server.origin, server.notFound, STATUS_STORY, density, { exSel, triggers: false, explore: false, beforeMeasure: strip(false) }))
      const bare = pickS(await measureStory(page, server.origin, server.notFound, STATUS_STORY, density, { exSel, triggers: false, explore: false, beforeMeasure: strip(true) }))
      const nowJ = now.map(both), sJ = stripped.map(both), bJ = bare.map(both)
      const listRed = (j) => j.nu.seen === 'list' && j.nu.failures.some((s) => s.includes('量畫面判:清單') && s.includes('缺標記') && s.includes('應 0'))
      const okO = now.length === 1 && now[0].regionMark === 'unbounded' && !nowJ[0].nu.failures.length
        && stripped.length === 1 && !stripped[0].regionMark && listRed(sJ[0])
        && bare.length === 1 && listRed(bJ[0]) && bJ[0].old.role === 'element' && bJ[0].old.want === bare[0].bottomToken
      if (!okO) problems.push(`ο @${density}:Command 勾選清單現況應有標記、綠;拿掉標記與 !pt-0 / !pb-0 應新判法量畫面認出清單、紅「應 0…缺標記」;再拿掉 role 應新判法照樣認出清單、紅「應 0」,舊判法認不出(當一般元素、要 48);實得 ${JSON.stringify(now.map((r) => ({ mark: r.regionMark, bottom: r.bottom })))} ${JSON.stringify(nowJ.map((j) => j.nu.failures))} / 拿掉標記 ${JSON.stringify(sJ.map((j) => [j.nu.seen, j.nu.failures.length]))} / 再拿掉 role ${JSON.stringify(bare.map((r) => ({ bottom: r.bottom, run: r.tailRun })))} 新 ${JSON.stringify(bJ.map((j) => [j.nu.seen, j.nu.failures]))} 舊 ${JSON.stringify(bJ.map((j) => [j.old.role, j.old.want]))}`)
      else out(`  ✓ ο @${density}:Command 勾選清單有標記 → 底 ${now[0].bottom}、綠;拿掉標記與 !pt-0 / !pb-0 → 容器給 ${stripped[0].bottom},新判法量畫面認出清單(${stripped[0].tailRun.n} 列貼列、列內距 ${stripped[0].tailRun.padTop}、貼齊容器)、紅「應 0…缺標記」;再拿掉 role(手寫清單)→ 新判法照樣認出清單、紅「應 0」;舊判法認不出(當一般元素、要 ${bJ[0].old.want})`)
      const pickH = (got) => got.rows.filter((r) => r.declared === 'hug' && r.footer)
      const ser = pickH(await measureStory(page, server.origin, server.notFound, HUG_STORY, density, { exSel, triggers: false, explore: false, beforeMeasure: replaceHug(SERIES, null) }))
      const serFix = pickH(await measureStory(page, server.origin, server.notFound, HUG_STORY, density, { exSel, triggers: false, explore: false, beforeMeasure: replaceHug(SERIES, '[data-layout-body="hug"]{--layout-body-end:var(--layout-space-tight)!important}') }))
      const serJ = ser.map(both), fixJ = serFix.map(both)
      const tight = ser[0]?.tight
      const okP = ser.length === 1 && serJ[0].nu.seen === 'series' && serJ[0].nu.failures.some((s) => s.includes('一串同樣的條目') && s.includes(`應 ${tight}`)) && !serJ[0].old.failures.length
        && serFix.length === 1 && fixJ[0].nu.seen === 'series' && !fixJ[0].nu.failures.length
      if (!okP) problems.push(`π @${density}:手寫三筆「檔名 + 移除鈕」(筆距 tight + footer)應新判法認出一串條目、紅「應 ${tight}」、舊判法綠;底改 tight 應綠;實得 ${JSON.stringify(ser.map((r) => ({ bottom: r.bottom, run: r.tailRun })))} 新 ${JSON.stringify(serJ.map((j) => [j.nu.seen, j.nu.failures]))} 舊 ${JSON.stringify(serJ.map((j) => j.old.failures))} / 改 tight ${JSON.stringify(fixJ.map((j) => [j.nu.seen, j.nu.failures]))}`)
      else out(`  ✓ π @${density}:手寫三筆「檔名 + 移除鈕」筆距 ${tight}、後面接 footer → 容器給 ${ser[0].bottom},新判法認出一串條目、紅「應 ${tight}」;舊判法綠;底改成筆距 → 綠`)
      const form = pickH(await measureStory(page, server.origin, server.notFound, HUG_STORY, density, { exSel, triggers: false, explore: false, beforeMeasure: replaceHug(FORM, null) }))
      const formJ = form.map(both)
      const guide = GROUP ? pickH(await measureStory(page, server.origin, server.notFound, HUG_STORY, density, { exSel, triggers: false, explore: false, beforeMeasure: replaceHug(GROUP, null) })) : []
      const gJ = guide.map(both)
      const okR = form.length === 1 && formJ[0].nu.seen === null && formJ[0].nu.role === 'element' && Math.abs(form[0].bottom - form[0].bottomToken) <= TOL && !formJ[0].nu.failures.length
        && guide.length === 1 && guide[0].tailRun?.n >= 2 && gJ[0].nu.seen === null && !gJ[0].nu.failures.length
      if (!okR) problems.push(`ρ @${density}:三個表單欄位 + footer 應照一般元素 48、不認成清單 / 條目、綠;勾選群組應不認成清單、綠;實得 表單 ${JSON.stringify(form.map((r) => ({ bottom: r.bottom, run: r.tailRun })))} ${JSON.stringify(formJ.map((j) => [j.nu.seen, j.nu.role, j.nu.failures]))} / 勾選群組 ${JSON.stringify(guide.map((r) => r.tailRun))} ${JSON.stringify(gJ.map((j) => [j.nu.seen, j.nu.failures]))}`)
      else out(`  ✓ ρ @${density}:三個表單欄位 + footer → 一般元素、底 ${form[0].bottom}、綠(不誤判);勾選群組 ${guide[0].tailRun.n} 列貼列但離容器左右 ${guide[0].tailRun.bleed} → 不是清單、綠`)
    }
    // ψ(BL-082 C1,2026-12-04):頂第一塊是有框的一塊 → 容器自判頂 loose。AgentPanel「入口鈕」整頁主內容區(fill、第一個是有框的表格、範例不寫上內距):
    // 現況頂 loose、綠;--layout-body-start 釘回 tight(= 修前 CSS 沒有 top-bounded 那一組)→ 紅「應 loose」
    for (const density of DENSITIES) {
      const pick = (got) => got.rows.filter((r) => r.declared === 'fill' && r.firstMark === 'bounded')
      const run = (beforeMeasure) => measureStory(page, server.origin, server.notFound, TOP_BOUNDED_STORY, density, { exSel, triggers: false, explore: false, beforeMeasure })
      const now = pick(await run(undefined))
      const nowRed = now.flatMap((r) => [...judgeRow(r, ex).failures, ...judgeRow(r, ex).instrument])
      const pinned = pick(await run((p) => p.addStyleTag({ content: '[data-layout-body]{--layout-body-start:var(--layout-space-tight)!important}' })))
      const pRed = pinned.flatMap((r) => judgeRow(r, ex).failures)
      const loose = T[density].loose
      const ok = now.length === 1 && Math.abs(now[0].padTop - loose) <= TOL && Math.abs(now[0].startVar - loose) <= TOL && !nowRed.length
        && pinned.length === 1 && Math.abs(pinned[0].padTop - T[density].tight) <= TOL && pRed.some((s) => s.includes(`應 loose ${loose}`) && s.includes('bounded'))
      if (!ok) problems.push(`ψ @${density}:入口鈕主內容區第一個是有框的表格 → 應頂 loose ${loose}、綠;釘回 tight 應紅「應 loose」;實得 ${JSON.stringify(now.map((r) => ({ padTop: r.padTop, startVar: r.startVar, first: r.firstDesc })))} ${JSON.stringify(nowRed)} / ${JSON.stringify(pinned.map((r) => ({ padTop: r.padTop, startVar: r.startVar })))} ${JSON.stringify(pRed)}`)
      else out(`  ✓ ψ @${density}:入口鈕主內容區第一個是有框的表格(範例不寫上內距)→ 容器頂 ${now[0].padTop} = loose、綠;釘回 tight → 頂 ${pinned[0].padTop}、紅「應 loose」`)
    }
    // ω(BL-082 ③,2026-12-04):撐滿的容器最後是一串條目也照 ③ 第 3 條(④ 一串不收尾);先修「設定開關列被認成條目串」的誤判。
    // (1) Dialog「主體放清單」點「通知設定」(DialogBody fill、最後是三列 Switch 設定列、筆距 loose)→ 新判法不認成條目串、照一般元素 48、綠;
    //     同一份量測改用修前判法(開關鈕算「只放圖示的動作鈕」、列本身的 <label> 不算)→ 認成條目串、紅「應 loose」(拿掉「撐滿不管」之後會誤紅的那一格)
    // (2) 撐滿的對話框主體換成三筆「檔名 + 移除鈕」(筆距 tight)→ 紅「一串同樣的條目…應 tight」;修前判法(fillSeries: false)綠;底改成筆距 → 綠
    for (const density of DENSITIES) {
      const loose = T[density].loose, tight = T[density].tight
      const sw = (await measureStory(page, server.origin, server.notFound, SWITCH_ROWS_STORY, density, { exSel, explore: false }))
        .rows.filter((r) => r.via !== 'initial' && (r.trigger ?? '').includes(SWITCH_ROWS_TRIGGER) && r.declared === 'fill')
      const swJ = sw.map((r) => judgeRow(r, ex))
      const pre = sw.map((r) => judgeRow({ ...r, tailRun: r.tailRun && { ...r.tailRun, actionAll: r.tailRun.actionAllPre, formAny: r.tailRun.formAnyPre } }, ex))
      const ok1 = sw.length === 1 && sw[0].tailRun?.n === 3 && swJ[0].seen === null && Math.abs(sw[0].bottom - T[density].bottomToken) <= TOL && !swJ[0].failures.length
        && pre[0].seen === 'series' && pre[0].failures.some((s) => s.includes('一串同樣的條目') && s.includes(`應 ${loose}`))
      if (!ok1) problems.push(`ω(1) @${density}:「${SWITCH_ROWS_TRIGGER}」三列設定開關(撐滿)應不認成條目串、底 48、綠;修前判法應認成條目串、紅「應 ${loose}」;實得 ${JSON.stringify(sw.map((r) => ({ bottom: r.bottom, run: r.tailRun })))} 新 ${JSON.stringify(swJ.map((j) => [j.seen, j.failures]))} 修前 ${JSON.stringify(pre.map((j) => [j.seen, j.failures]))}`)
      else out(`  ✓ ω(1) @${density}:「${SWITCH_ROWS_TRIGGER}」三列設定開關(撐滿,筆距 ${sw[0].tailRun.gapMin})→ 不是條目串、底 ${sw[0].bottom}、綠;修前判法(開關算動作鈕)→ 認成條目串、紅「應 ${loose}」`)
      const intoDialog = (extraCss) => async (p) => {
        if (extraCss) await p.addStyleTag({ content: extraCss })
        await p.evaluate((html) => { for (const b of document.querySelectorAll('[role=dialog] [data-layout-body="fill"]')) b.innerHTML = html }, SERIES)
      }
      const pickF = (got) => got.rows.filter((r) => r.via !== 'initial' && r.declared === 'fill' && (r.trigger ?? '').includes(CONTROL_TRIGGER))
      const ser = pickF(await measureStory(page, server.origin, server.notFound, CONTROL_STORY, density, { exSel, explore: false, beforeMeasure: intoDialog(null) }))
      const serFix = pickF(await measureStory(page, server.origin, server.notFound, CONTROL_STORY, density, { exSel, explore: false, beforeMeasure: intoDialog('[role=dialog] [data-layout-body="fill"]{--layout-body-end:var(--layout-space-tight)!important}') }))
      const serJ = ser.map((r) => judgeRow(r, ex)), serPre = ser.map((r) => judgeRow(r, ex, { fillSeries: false })), fixJ = serFix.map((r) => judgeRow(r, ex))
      const ok2 = ser.length === 1 && Math.abs(ser[0].bottom - T[density].bottomToken) <= TOL && serJ[0].seen === 'series' && serJ[0].failures.some((s) => s.includes('一串同樣的條目') && s.includes(`應 ${tight}`))
        && !serPre[0].failures.length && serFix.length === 1 && fixJ[0].seen === 'series' && !fixJ[0].failures.length
      if (!ok2) problems.push(`ω(2) @${density}:撐滿的對話框主體換成三筆「檔名 + 移除鈕」應紅「一串同樣的條目…應 ${tight}」、修前判法綠;底改筆距應綠;實得 ${JSON.stringify(ser.map((r) => ({ bottom: r.bottom, run: r.tailRun })))} 新 ${JSON.stringify(serJ.map((j) => [j.seen, j.failures]))} 修前 ${JSON.stringify(serPre.map((j) => j.failures))} / 改筆距 ${JSON.stringify(serFix.map((r) => r.bottom))} ${JSON.stringify(fixJ.map((j) => [j.seen, j.failures]))}`)
      else out(`  ✓ ω(2) @${density}:撐滿的對話框主體換成三筆「檔名 + 移除鈕」→ 底 ${ser[0].bottom}、紅「一串同樣的條目…應 ${tight}」;修前判法(撐滿不管)綠;底改成筆距 → 綠`)
    }
    // 標記造假:Sidebar 群組改標 bounded、表格外框改標 unbounded → 標記檢查紅
    const fake = await measureStory(page, server.origin, server.notFound, SIDEBAR_STORY, 'md', {
      exSel, triggers: false, beforeMeasure: (p) => p.evaluate(() => {
        document.querySelector('[data-sidebar="group"][data-layout-region]')?.setAttribute('data-layout-region', 'bounded')
        document.querySelector('[data-data-table-outer][data-layout-region]')?.setAttribute('data-layout-region', 'unbounded')
      }),
    })
    const fRed = judgeRegions(fake.regions)
    if (!(fRed.some((s) => s.includes('標 bounded') && s.includes('量不到完整外框')) && fRed.some((s) => s.includes('標 unbounded') && s.includes('它有框')))) problems.push(`標記造假應各紅一種;實得 ${JSON.stringify(fRed)}`)
    else out('  ✓ 標記造假:Sidebar 群組改標 bounded → 紅「量不到完整外框」;表格外框改標 unbounded → 紅「它有框」')
    // 對照組(2026-12-18):表格的外框線由最上層四條細邊畫(`.dtFrameEdge`),元素自己的 border 不畫。同一張表改標 unbounded 之外再把那一圈線的寬設 0(= 沒有外框線)
    // → 不再紅「它有框」:量到的是那一圈線本身,不是「它是表格」
    const fakeOff = await measureStory(page, server.origin, server.notFound, SIDEBAR_STORY, 'md', {
      exSel, triggers: false, beforeMeasure: (p) => p.evaluate(() => {
        const t = document.querySelector('[data-data-table-outer][data-layout-region]')
        t?.setAttribute('data-layout-region', 'unbounded')
        if (t) t.style.borderWidth = '0px' // 根節點的框有寬有色、只是不畫(data-table.css `border-image`),只關最上層那一圈的話,讀元素自己的框仍會讀到
        t?.style.setProperty('--dt-outer-bw', '0px')
      }),
    })
    const offRed = judgeRegions(fakeOff.regions).filter((s) => s.includes('data-data-table-outer'))
    const onRing = fake.regions.filter((g) => g.desc.includes('data-data-table-outer')).map((g) => g.ring), offRing = fakeOff.regions.filter((g) => g.desc.includes('data-data-table-outer')).map((g) => g.ring)
    if (!(onRing.length === 1 && onRing[0] === true && offRing.length === 1 && offRing[0] === false && !offRed.some((s) => s.includes('它有框')))) problems.push(`表格外框線(畫在最上層)應量得到、線寬設 0 應量不到且不紅「它有框」;實得 有線 ${JSON.stringify(onRing)} 沒線 ${JSON.stringify(offRing)} 紅 ${JSON.stringify(offRed)}`)
    else out('  ✓ 外框線畫在最上層:表格那一圈量得到(改標 unbounded 才紅得出來);同一張表把線寬設 0 → 量不到、不紅「它有框」')
    // 並排的框(BL-681,2026-12-22):無框的外層裡並排兩張各自有外框線的表格 —— 外框線畫在表格自己最上層(::after),兩張都要認成「有框」、外層才算 bounded、綠。
    // 對照組把兩張的 data-data-table-outer 拿掉(= 修前:並排的格只讀元素自己的 border,看不到那一圈)→ 外層紅「量不到完整外框」
    const pairOf = (dropMark) => async (p) => p.evaluate((drop) => {
      const t = document.querySelector('[data-data-table-outer][data-layout-region]')
      if (!t) return
      const box = document.createElement('div')
      box.setAttribute('data-layout-region', 'bounded')
      box.className = 'ctl-framed-pair'
      box.style.cssText = 'display:flex;gap:16px;align-items:flex-start'
      t.replaceWith(box)
      for (const el of [t, t.cloneNode(true)]) {
        el.removeAttribute('data-layout-region')
        el.style.flex = '1 1 0'
        el.style.minWidth = '0'
        // 記號同時宣告框色變數(`--dt-outer-hold`),拿掉之後框色會退回文字色、元素自己長出框;補回透明才是「自己量不到框」
        if (drop) { el.removeAttribute('data-data-table-outer'); el.style.borderColor = 'transparent' }
        box.append(el)
      }
    }, dropMark)
    const pairRed = async (drop) => {
      const got = (await measureStory(page, server.origin, server.notFound, SIDEBAR_STORY, 'md', { exSel, triggers: false, beforeMeasure: pairOf(drop) })).regions.filter((g) => g.desc.includes('ctl-framed-pair'))
      return { n: got.length, red: judgeRegions(got) }
    }
    const pairNow = await pairRed(false), pairPre = await pairRed(true)
    if (!(pairNow.n === 1 && !pairNow.red.length && pairPre.n === 1 && pairPre.red.some((s) => s.includes('量不到完整外框')))) problems.push(`並排兩張有外框線的表格:外層標 bounded 應綠、拿掉外框記號應紅「量不到完整外框」;實得 ${JSON.stringify(pairNow)} / ${JSON.stringify(pairPre)}`)
    else out('  ✓ 並排的框:兩張表格各自的外框線(畫在最上層)都認得 → 外層 bounded 綠;拿掉外框記號(修前)→ 紅「量不到完整外框」')
    const real = await measureStory(page, server.origin, server.notFound, SIDEBAR_STORY, 'md', { exSel, triggers: false })
    const rRed = judgeRegions(real.regions)
    if (rRed.length || !real.regions.some((r) => r.mark === 'unbounded') || !real.regions.some((r) => r.mark === 'bounded')) problems.push(`Sidebar 完整佈局的標記現況應綠且兩種都有;實得 ${JSON.stringify(rRed)} / ${real.regions.length} 處`)
    else out(`  ✓ Sidebar 完整佈局標記現況:${real.regions.length} 處(bounded / unbounded 都有)全部實`)
    // σ(2026-11-29):並存對話框傳 maskContainer → 認得出擋住頁面、DialogBody(fill)量成 fill、綠。0.1.0-beta.155 起遮罩分兩段(跟本體同一層那段是兄弟節點);
    // 只剩宿主那段(拿掉兄弟那段 = 0.1.0-beta.154 遮罩整張在別的 Portal 的形狀)→ 走「蓋住對話框整個盒子」那一支,仍綠;
    // 對照組把並存遮罩全拿掉 → 量成貼內容(modal false → hug)、紅「宣告 fill…量到 hug」(修前只看兄弟節點時,0.1.0-beta.154 的現況就是這個紅)
    for (const density of DENSITIES) {
      // 這則一開場只有議題詳情對話框的 DialogBody 宣告 fill(其餘是 AppShell 的主內容 / Menu / AI agent 對話區,沒有宣告);對話框標題不在主體的標頭比對範圍內(headerText 為 null)
      const pickCo = (got) => got.rows.filter((r) => r.declared === 'fill')
      const now = pickCo(await measureStory(page, server.origin, server.notFound, COEXIST_STORY, density, { exSel, triggers: false, explore: false }))
      const nowRed = now.flatMap((r) => [...judgeRow(r, ex).failures, ...judgeRow(r, ex).instrument])
      const hostOnly = pickCo(await measureStory(page, server.origin, server.notFound, COEXIST_STORY, density, {
        exSel, triggers: false, explore: false, beforeMeasure: (p) => p.evaluate(() => { const own = document.querySelectorAll('[data-app-shell-coexistence] > [data-overlay-host] > [data-coexistence-mask]'); if (!own.length) throw new Error('σ:找不到跟對話框同一層的那段遮罩,拿不掉'); own.forEach((el) => el.remove()) }),
      }))
      const hRed = hostOnly.flatMap((r) => [...judgeRow(r, ex).failures, ...judgeRow(r, ex).instrument])
      if (!(hostOnly.length === 1 && hostOnly[0].modal === true && !hRed.length)) problems.push(`σ @${density}:只剩宿主那段遮罩(不是對話框的兄弟節點)應仍認得出擋住頁面、DialogBody 量成 fill、綠;實得 ${JSON.stringify(hostOnly.map((r) => ({ modal: r.modal })))} ${JSON.stringify(hRed)}`)
      else out(`  ✓ σ @${density}:只剩宿主那段遮罩(不是兄弟節點)→ 仍認得出擋住頁面、DialogBody 量成 fill、綠`)
      const bare = pickCo(await measureStory(page, server.origin, server.notFound, COEXIST_STORY, density, {
        exSel, triggers: false, explore: false, beforeMeasure: (p) => p.evaluate(() => document.querySelectorAll('[data-coexistence-mask]:not([data-agent-panel-scrim])').forEach((el) => el.remove())),
      }))
      const bRed = bare.flatMap((r) => judgeRow(r, ex).failures)
      const ok = now.length === 1 && now[0].modal === true && !nowRed.length && bare.length === 1 && bare[0].modal === false && bRed.some((s) => s.includes('宣告 data-layout-body="fill"'))
      if (!ok) problems.push(`σ @${density}:並存對話框(傳 maskContainer)應認得出擋住頁面、DialogBody 量成 fill、綠;拿掉遮罩應量成 hug、紅;實得 ${JSON.stringify(now.map((r) => ({ modal: r.modal, header: r.headerText })))} ${JSON.stringify(nowRed)} / 拿掉遮罩 ${JSON.stringify(bare.map((r) => ({ modal: r.modal })))} ${JSON.stringify(bRed)}`)
      else out(`  ✓ σ @${density}:並存對話框(傳 maskContainer)→ 擋住頁面、DialogBody 量成 fill、綠;拿掉遮罩 → 量成 hug、紅「宣告 fill」`)
    }
    // σm(2026-12-16 BL-481,0.1.0-beta.168 合回點 mp3 CI 紅):一般 modal 擋外部指標的是遮罩本身、body 保持可點(elevation.spec.md「疊放順序」),
    // 只認「body 不收指標」會把一般對話框量成貼內容(modal false → hug)、紅「宣告 fill」—— CI 那 16 則就是這個。現況 → 認得出擋住頁面、fill、綠;
    // 對照組讓遮罩不吃指標(= 頁面真的沒被擋)→ 量成 hug、紅「宣告 fill」(證明綠是「遮罩吃得到指標、蓋住對話框」給的,不是別的訊號)
    for (const density of DENSITIES) {
      const pickM = (got) => got.rows.filter((r) => r.via !== 'initial' && r.declared === 'fill' && (r.trigger ?? '').includes(CONTROL_TRIGGER))
      const now = pickM(await measureStory(page, server.origin, server.notFound, CONTROL_STORY, density, { exSel, explore: false }))
      const nowRed = now.flatMap((r) => [...judgeRow(r, ex).failures, ...judgeRow(r, ex).instrument])
      const off = pickM(await measureStory(page, server.origin, server.notFound, CONTROL_STORY, density, {
        exSel, explore: false, beforeMeasure: (p) => p.addStyleTag({ content: '[data-modal-mask]{pointer-events:none!important}' }),
      }))
      const offRed = off.flatMap((r) => judgeRow(r, ex).failures)
      const ok = now.length === 1 && now[0].modal === true && !nowRed.length && off.length === 1 && off[0].modal === false && offRed.some((s) => s.includes('宣告 data-layout-body="fill"'))
      if (!ok) problems.push(`σm @${density}:一般對話框(遮罩吃指標、body 可點)應認得出擋住頁面、量成 fill、綠;遮罩不吃指標應量成 hug、紅;實得 ${JSON.stringify(now.map((r) => ({ modal: r.modal })))} ${JSON.stringify(nowRed)} / ${JSON.stringify(off.map((r) => ({ modal: r.modal })))} ${JSON.stringify(offRed).slice(0, 300)}`)
      else out(`  ✓ σm @${density}:一般對話框(遮罩吃指標、body 可點)→ 擋住頁面、fill、綠;遮罩不吃指標 → 量成 hug、紅「宣告 fill」`)
    }
    // π(2026-12-11 BL-427 核對必修 3):分頁內容包層(role=tabpanel)往上數時不算一層 —— 三個分頁的撐滿容器都量成 fill、綠;
    // 對照組把 tabpanel 的 role 拿掉(= 一般包層)→ 回到「往上兩層內沒有捲動區」、量成貼內容、紅「宣告 fill」(證明綠是這一條規則給的,不是量不到)
    for (const density of DENSITIES) {
      const pickF = (got) => got.rows.filter((r) => r.declared === 'fill' && (r.containerDesc ?? '').length > 0)
      const tabTo = (name) => (p) => p.getByRole('tab', { name }).click()
      const tabs = [['詳情', null], ['活動', tabTo('活動')], ['附件', tabTo('附件')]]
      for (const [name, go] of tabs) {
        const got = pickF(await measureStory(page, server.origin, server.notFound, ASIDE_TABS_STORY, density, { exSel, triggers: false, explore: false, beforeMeasure: go }))
        const red = got.flatMap((r) => [...judgeRow(r, ex).failures, ...judgeRow(r, ex).instrument])
        if (!(got.length >= 1 && !red.length)) problems.push(`π @${density}「${name}」:分頁內容的撐滿容器應量成 fill、綠;實得 ${JSON.stringify(got.map((r) => ({ c: r.containerDesc, bottom: r.bottom, grow: r.grow, free: r.free })))} / ${JSON.stringify(red).slice(0, 300)}`)
        else out(`  ✓ π @${density}「${name}」:${got.length} 個撐滿容器包在 tabpanel 裡 → 量成 fill、綠`)
      }
      const bare = pickF(await measureStory(page, server.origin, server.notFound, ASIDE_TABS_STORY, density, {
        exSel, triggers: false, explore: false, beforeMeasure: (p) => p.evaluate(() => document.querySelectorAll('aside[data-app-shell-panel="right"] [role="tabpanel"]').forEach((el) => el.removeAttribute('role'))),
      }))
      const bRed = bare.flatMap((r) => judgeRow(r, ex).failures)
      if (!(bare.length >= 1 && bRed.some((s) => s.includes('宣告 data-layout-body="fill"')))) problems.push(`π @${density} 對照組:拿掉 tabpanel 的 role 應量成貼內容、紅「宣告 fill」;實得 ${JSON.stringify(bRed).slice(0, 300)}`)
      else out(`  ✓ π @${density} 對照組:拿掉 tabpanel 的 role(= 一般包層)→ 量成貼內容、紅「宣告 fill」`)
    }
    // 圖晚到(BL-262):圖比開場動畫晚 1.5 秒才到 → 量到的位置要跟圖早就到齊時一樣;對照組不等圖 → 量到的位置不同(證明等圖那一步必要)
    {
      const at = (got) => got.rows.filter((r) => r.via !== 'initial').map((r) => [r.trigger, r.top, r.bottom, r.free])
      // 示範圖在 CDP 那一層就地換成本機圖(launch-browser.mjs「示範圖主機」),page.route 延不到它 → 把 <img> 導到同源網址,1.5 秒後才回同尺寸的圖
      const png = (w, h) => PNG.sync.write(new PNG({ width: w, height: h }))
      const LATE = '**/__late-image/**'
      await page.addInitScript(() => {
        // React 掛 <img> 時走屬性也走 property,兩條都導
        const late = (v) => { const m = document.cookie.includes('late-image=1') && /picsum\.photos\/.*\/(\d+)\/(\d+)$/.exec(String(v)); return m ? `/__late-image/${m[1]}/${m[2]}` : v }
        const attr = Element.prototype.setAttribute, prop = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src')
        Element.prototype.setAttribute = function (name, value) { return attr.call(this, name, this instanceof HTMLImageElement && name === 'src' ? late(value) : value) }
        Object.defineProperty(HTMLImageElement.prototype, 'src', { ...prop, set(value) { prop.set.call(this, late(value)) } })
      })
      const run = async (late, waitImages) => {
        if (late) await page.context().addCookies([{ name: 'late-image', value: '1', url: server.origin }])
        if (late) await page.route(LATE, async (route) => {
          const [w, h] = new URL(route.request().url()).pathname.split('/').slice(-2).map(Number)
          await new Promise((res) => setTimeout(res, 1_500)) // 固定等待:對照組:刻意讓圖片晚 1.5 秒到
          await route.fulfill({ contentType: 'image/png', body: png(w, h) }).catch(() => {})
        })
        try { return at(await measureStory(page, server.origin, server.notFound, LATE_IMAGE_STORY, 'md', { exSel, waitImages })) } finally { await page.unroute(LATE); await page.context().clearCookies() }
      }
      const early = await run(false, true), late = await run(true, true), blind = await run(true, false)
      const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
      if (!(early.length && same(early, late) && !same(early, blind))) problems.push(`圖晚到:等圖時應與圖早到時同值、不等圖時應不同值;實得 早到 ${JSON.stringify(early)} / 晚到 ${JSON.stringify(late)} / 不等圖 ${JSON.stringify(blind)}`)
      else out(`  ✓ 圖晚到 1.5 秒:量到的位置跟早到時一樣 ${JSON.stringify(late[0])};不等圖 → ${JSON.stringify(blind[0])}`)
    }
    // τ(2026-11-29):被一開頁就開著的浮層蓋住的觸發點 —— 三面對照(取代例外檔 triggers 的 *-covered 整則略過)
    {
      const T_LABEL = '篩選'
      const cov = (got) => (got.triggerCovered ?? []).filter((c) => c.trigger.includes(T_LABEL))
      const miss = (got) => got.triggerMisses.filter((m) => (m.trigger ?? '').includes(T_LABEL))
      const opened = (got) => got.rows.filter((r) => (r.trigger ?? '').includes(T_LABEL))
      // (1) 並存對話框開著:「篩選」被遮罩擋住(inert + 遮罩在正中央)→ 判成被浮層蓋住、印出層名、不算儀器失效
      const a = await measureStory(page, server.origin, server.notFound, COEXIST_STORY, 'md', { exSel, explore: false })
      const aRed = miss(a).flatMap((m) => judgeTriggerMiss(m, ex).instrument)
      // (2) 沒開對話框的同一頁,注入一個普通 div 蓋住整頁 →「篩選」被不是浮層的東西蓋住 → 紅(儀器失效,指名蓋住它的元素)
      const b = await measureStory(page, server.origin, server.notFound, COEXIST_PLAIN_STORY, 'md', {
        exSel, explore: false, beforeTrigger: (p) => p.evaluate(() => { const d = document.createElement('div'); d.setAttribute('style', 'position:fixed;inset:0'); document.body.appendChild(d) }),
      })
      const bRed = miss(b).flatMap((m) => judgeTriggerMiss(m, ex).instrument)
      // (3) 拿掉遮罩 = 同一頁、一開頁沒有開對話框(沒有遮罩、沒有 inert)→「篩選」照常點開、打開的面板照常量。
      //(在開著的那一則裡只刪遮罩與 inert 不成立:並存對話框還開著,按下頁面時它的「框外按下」先收,篩選面板開不出來 —— 那是產品的關閉行為,不是蓋住)
      const c = await measureStory(page, server.origin, server.notFound, COEXIST_PLAIN_STORY, 'md', { exSel, explore: false })
      const ok = cov(a).length === 1 && /並存遮罩|並存 modal/.test(cov(a)[0].layer) && !aRed.length
        && !cov(b).length && bRed.some((s) => s.includes('不是浮層'))
        && !cov(c).length && !miss(c).length && opened(c).length > 0
      if (!ok) problems.push(`τ:(1) 並存對話框開著應判「${T_LABEL}」被浮層蓋住、不紅;(2) 普通 div 蓋住應紅「不是浮層」;(3) 拿掉遮罩應照常點開量到;實得 (1) ${JSON.stringify(cov(a))} ${JSON.stringify(aRed)} / (2) ${JSON.stringify(cov(b))} ${JSON.stringify(bRed)} / (3) 蓋住 ${cov(c).length}、點不開 ${miss(c).length}、量到 ${opened(c).length}`)
      else out(`  ✓ τ:(1) 並存對話框開著 →「${T_LABEL}」被 ${cov(a)[0].layer} 蓋住、不點不紅;(2) 普通 div 蓋住 → 紅「不是浮層」;(3) 沒有遮罩的同一頁 → 照常點開、量到 ${opened(c).length} 個容器`)
    }
    // 晚一步才蓋上(2026-12-23):判蓋住那一刻遮罩還沒擋住、0.8 秒後才擋住 → 等到穩定就判成被浮層蓋住、不紅,並印得出第一次看到什麼;
    // 對照組:只取樣一次(coverSettleMs: 0 = 修前)→ 同一頁就紅「不是浮層」。真的蓋錯(一直是普通 div)由上面 τ (2) 守著,照樣紅。
    {
      const L_LABEL = '截止日'
      const lateMask = (p) => p.evaluate(() => {
        const m = document.querySelector('[data-modal-mask]')
        m.style.setProperty('visibility', 'hidden')
        setTimeout(() => m.style.removeProperty('visibility'), 800)
      })
      const run = async (extra) => {
        const got = await measureStory(page, server.origin, server.notFound, LATE_MASK_STORY, 'lg', { exSel, explore: false, beforeTrigger: lateMask, ...extra })
        const mine = (list) => list.filter((m) => (m.trigger ?? '').includes(L_LABEL))
        return { covered: mine(got.triggerCovered).length, late: mine(got.triggerLate), red: mine(got.triggerMisses).flatMap((m) => judgeTriggerMiss(m, ex).instrument) }
      }
      const wait = await run({}), once = await run({ coverSettleMs: 0 })
      if (!(wait.covered === 1 && wait.late.length === 1 && !wait.red.length && !once.covered && once.red.some((x) => x.includes('不是浮層')))) problems.push(`遮罩晚 0.8 秒:等到穩定應判「${L_LABEL}」被浮層蓋住、不紅、記下第一次看到的;只取樣一次應紅「不是浮層」;實得 等 ${JSON.stringify(wait)} / 一次 ${JSON.stringify(once)}`)
      else out(`  ✓ 遮罩晚 0.8 秒:等到穩定 → 被浮層蓋住(第一次看到 ${wait.late[0].first.by});只取樣一次 → 紅「不是浮層」`)
    }
    // χ(2026-12-01):同一個複合控件的兩個觸發點共用一個浮層(DatePicker.Range 起訖兩端)—— 三面對照(取代例外檔 triggers 的 datepicker-range-already-open)
    {
      const R_LABEL = '結束日期'
      const shared = (got) => (got.triggerShared ?? []).filter((c) => c.trigger.includes(R_LABEL))
      const miss = (got) => got.triggerMisses.filter((m) => (m.trigger ?? '').includes(R_LABEL))
      const red = (got) => miss(got).flatMap((m) => judgeTriggerMiss(m, ex).instrument)
      const onTrigger = (fn) => (p) => p.evaluate(fn)
      // (1) 現況:浮層一開頁就開著、作用端是開始日期 → 點「結束日期」只換作用端 → 記成共用浮層、不算點不開、不紅(例外檔已沒有這一筆)
      const a = await measureStory(page, server.origin, server.notFound, RANGE_SHARED_STORY, 'md', { exSel, explore: false })
      // (2) 無關的觸發點:把「結束日期」包進一層 span(不再是已展開那一端的兄弟)—— 點了照樣換作用端,但不是同一個複合控件 → 仍紅(點不開)
      const b = await measureStory(page, server.origin, server.notFound, RANGE_SHARED_STORY, 'md', {
        exSel, explore: false, beforeTrigger: onTrigger(() => { const el = document.querySelector('[data-lbe-trigger]'); if (!(el?.getAttribute('aria-label') ?? '').includes('結束日期')) return; const w = document.createElement('span'); el.replaceWith(w); w.appendChild(el) }),
      })
      // (3) 同一個複合控件、但點了沒換到作用端(按下被吞掉)→ 前提成立、結果不成立 → 仍紅(點不開)
      const c = await measureStory(page, server.origin, server.notFound, RANGE_SHARED_STORY, 'md', {
        exSel, explore: false, beforeTrigger: onTrigger(() => { const el = document.querySelector('[data-lbe-trigger]'); if ((el?.getAttribute('aria-label') ?? '').includes('結束日期')) el.addEventListener('click', (e) => e.stopImmediatePropagation(), true) }),
      })
      const ok = shared(a).length === 1 && !miss(a).length && !red(a).length
        && !shared(b).length && red(b).some((s) => s.includes(INSTRUMENT_FAIL_MARKER))
        && !shared(c).length && red(c).some((s) => s.includes(INSTRUMENT_FAIL_MARKER))
      if (!ok) problems.push(`χ:(1) Range 另一端應記成共用浮層、不紅;(2) 不是兄弟的觸發點應仍 ${INSTRUMENT_FAIL_MARKER};(3) 沒換到作用端應仍 ${INSTRUMENT_FAIL_MARKER};實得 (1) 共用 ${JSON.stringify(shared(a))} 紅 ${JSON.stringify(red(a))} / (2) 共用 ${shared(b).length} 紅 ${red(b).length} / (3) 共用 ${shared(c).length} 紅 ${red(c).length}`)
      // 通過行不印儀器失效的標記字樣:meta-test(lib/gate-selftest-meta.mjs classifyGateRun)在輸出任何地方看到那個字樣就判「儀器失效」——
      // 2026-12-06 夜間第一次讀回,這一行讓 test-layout-body-edges-invariant 對照組明明通過卻紅(BL-055;meta-test 只在夜間跑,PR 沒擋)。
      else out(`  ✓ χ:(1)「${shared(a)[0].trigger}」跟已展開的「${shared(a)[0].with}」共用浮層 → 只換作用端、不紅;(2) 包一層 span(不是兄弟)→ 仍判儀器失效;(3) 按下被吞掉、沒換到作用端 → 仍判儀器失效`)
    }
    // α(2026-12-04,BL-183):標頭的下一塊本身也是標頭 = 疊著的另一列 chrome,不是 body。兩面:
    // (1) 現況:同一寬度上下兩列標題列 → 沒有任何一列拿 <header> 當容器、這一則不紅(修前把下面那一列當上面那一列的 body,底 -1 紅);
    // (2) 對照組:在第一列標題列後面插一塊真的 body(一個按鈕、下內距 7px)→ 仍當標頭之後的容器量到、紅「與頂部同值」
    //     —— 這一刀只跳過「本身是標頭」的下一塊,標頭之後真的 body 照判;(1) 量到 0 個容器不算證據,(2) 在同一則同一密度量得到才算(M37:沒看到 ≠ 沒發生)
    for (const density of DENSITIES) {
      const now = await measureStory(page, server.origin, server.notFound, STACKED_HEADER_STORY, density, { exSel, triggers: false, explore: false })
      const asHeader = now.rows.filter((r) => /^<header/.test(r.containerDesc ?? ''))
      const nowRed = now.rows.flatMap((r) => [...judgeRow(r, ex).failures, ...judgeRow(r, ex).instrument])
      const BODY_TEXT = '插入的 body'
      const ins = await measureStory(page, server.origin, server.notFound, STACKED_HEADER_STORY, density, {
        exSel, triggers: false, explore: false, beforeMeasure: (p) => p.evaluate((text) => {
          const h = document.querySelector('[data-title-row]')
          const d = document.createElement('div')
          d.style.paddingBottom = '7px'
          d.innerHTML = `<button type="button">${text}</button>`
          h.after(d)
        }, BODY_TEXT),
      })
      const body = ins.rows.filter((r) => r.src === 'header-block' && (r.containerDesc ?? '').includes(BODY_TEXT))
      const bodyRed = body.flatMap((r) => judgeRow(r, ex).failures)
      const ok = !asHeader.length && !nowRed.length && body.length === 1 && bodyRed.some((s) => s.includes('與頂部同值'))
      if (!ok) problems.push(`α @${density}:疊著的兩列標題列應沒有拿 <header> 當容器的列、不紅;第一列後面插一塊 body 應量到、紅「與頂部同值」;實得 ${now.rows.length} 列、拿標頭當容器 ${JSON.stringify(asHeader.map((r) => ({ c: r.containerDesc, bottom: r.bottom })))} 紅 ${JSON.stringify(nowRed)} / 插 body ${JSON.stringify(body.map((r) => ({ c: r.containerDesc, top: r.top, bottom: r.bottom })))} ${JSON.stringify(bodyRed)}`)
      else out(`  ✓ α @${density}:同一寬度上下兩列標題列 → 量到 ${now.rows.length} 個容器、沒有一個是 <header>、不紅;第一列後面插一塊 body → 量到(頂 ${body[0].top} / 底 ${body[0].bottom})、紅「與頂部同值」`)
    }
    // 框外(2026-12-28):標頭在自己有框的一層裡、框裡沒有內容區 → 框外的下一塊不是它的內容。對照組把找法換回修前(往上三層、不看框)→ 紅;
    // 真的對話框照判:內容區底部留白弄成 0 → 紅
    for (const density of DENSITIES) {
      const run = (beforeMeasure) => measureStory(page, server.origin, server.notFound, HEADER_ONLY_FRAME_STORY, density, { exSel, triggers: false, explore: false, beforeMeasure })
      const redOf = (rows) => rows.flatMap((r) => [...judgeRow(r, ex).failures, ...judgeRow(r, ex).instrument])
      const now = await run(null)
      const past = await run((p) => p.evaluate(() => {
        const K = window.__layoutKit
        K.findBody = (h) => { for (let node = h, up = 0; node && up < 3; node = node.parentElement, up++) { const next = K.nextBlock(node); if (next) return next } return null }
      }))
      const flat = findControl(await measureStory(page, server.origin, server.notFound, CONTROL_STORY, density, {
        exSel, beforeMeasure: (p) => p.addStyleTag({ content: '[role=dialog] [data-layout-body]{padding-bottom:0!important}' }),
      }))
      const nowRed = redOf(now.rows), pastRed = redOf(past.rows), flatRed = redOf(flat)
      if (nowRed.length || pastRed.length !== 1 || !pastRed[0].includes('底 = 0px') || flat.length !== 1 || !flatRed.some((s) => s.includes('底 = 0px'))) problems.push(`框外 @${density}:示意框外的那一格應不紅、換回不看框的找法應紅一筆「底 = 0px」、真的對話框底弄成 0 應紅;實得 ${JSON.stringify(nowRed)} / ${JSON.stringify(pastRed)} / ${JSON.stringify(flatRed)}`)
      else out(`  ✓ 框外 @${density}:只畫到標頭的示意框 → 隔壁那一格不當成它的內容區、不紅;換回不看框的找法 → 紅「底 = 0px」;真的對話框內容區底弄成 0 → 紅「底 = 0px」`)
    }
    // β3(2026-12-22):同一個字的按鈕有兩顆、一顆被浮層蓋在底下(aria-hidden)→ 取碰得到的那一顆;只有一顆而且被蓋住 → 仍列它,由後面的「點不到」判
    {
      const under = '<div id="storybook-root"><div aria-hidden="true"><button data-which="底下">帳號與設定</button></div></div>'
      const over = '<div role="dialog"><button data-which="浮層">帳號與設定</button></div>'
      const run = async (html) => {
        await page.setContent(html)
        const { buttons } = await page.evaluate(listClickables)
        return { buttons, which: await page.evaluate(() => document.querySelector('[data-lbe-btn="0"]')?.getAttribute('data-which') ?? null) }
      }
      const both = await run(under + over), alone = await run(under)
      const ok = both.buttons.length === 1 && both.which === '浮層' && alone.buttons.length === 1 && alone.which === '底下'
      if (!ok) problems.push(`β3:兩顆同名按鈕應只列一顆、取浮層那一顆;沒有浮層時應列底下那一顆;實得 ${JSON.stringify([both, alone])}`)
      else out('  ✓ β3:兩顆同名「帳號與設定」、底下那顆 aria-hidden → 取浮層那一顆;對照組沒有浮層 → 列底下那一顆')
    }
    // 框頂:自己有框、最上面是靠上的文字(手寫的框,沒宣告 data-layout-body)→ 上方 tight。現況綠;把那個框的上內距改回 loose → 紅。
    // 另用同一頁放進夾具,證明該收的收、該放過的放過(只換 #storybook-root 的內容,樣式用 DS 的間距變數)
    for (const density of DENSITIES) {
      const run = (beforeMeasure) => measureStory(page, server.origin, server.notFound, TEXT_TOP_STORY, density, { exSel, triggers: false, beforeMeasure })
      const now = await run(null)
      const bad = await run((p) => p.evaluate(() => { for (const el of document.querySelectorAll('#storybook-root .border-dashed')) el.style.paddingTop = 'var(--layout-space-loose)' }))
      const nowRed = judgeTextTops(now.textTops).failures, badRed = judgeTextTops(bad.textTops).failures
      if (!now.textTops.some((r) => r.text === '顯示名稱') || nowRed.length || !badRed.some((s) => s.includes(`上內距 ${T[density].loose}px,應 ${T[density].tight}`) && s.includes('顯示名稱'))) problems.push(`框頂 @${density}:欄位標籤在最上面的框應量到、現況綠,上內距改回 loose 應紅;實得 ${JSON.stringify([now.textTops, nowRed, badRed]).slice(0, 500)}`)
      else out(`  ✓ 框頂 @${density}:最上面是欄位標籤的框上內距 ${T[density].tight}、綠;改回 loose → 紅「應 ${T[density].tight}」`)
    }
    {
      const L = 'var(--layout-space-loose)', FR = `border:1px solid #888;border-radius:6px;padding:${L};margin:8px;width:320px;`
      const CASES = [
        ['標題', true, `<div style="${FR}"><h3>標題字</h3><p>內容</p></div>`],
        ['說明直接放框裡', true, `<div style="${FR}">說明字</div>`],
        ['內距在包層', true, `<div style="${FR}padding:0"><div style="padding:${L}"><p>包層字</p></div></div>`],
        ['右側面板', true, `<aside style="border-left:1px solid #888;padding:${L};width:320px"><h2>面板字</h2></aside>`],
        ['欄位框在最上面', false, `<div style="${FR}"><input style="border:1px solid #888;height:32px;display:block"><p>欄位後</p></div>`],
        ['勾選框', false, `<div style="${FR}"><label><input type="checkbox">勾選字</label></div>`],
        ['垂直置中', false, `<div style="${FR}height:120px;display:flex;align-items:center;justify-content:center"><p>置中字</p></div>`],
        ['示意圖的區塊名', false, `<div style="${FR}text-align:center">區塊名</div>`],
        ['左右置中但下面還有別段', true, `<div style="${FR}text-align:center"><p>置中標題</p><p>第二段</p></div>`],
        ['圖示同一條頂邊', false, `<div style="${FR}display:flex;align-items:flex-start"><svg width="16" height="24"></svg><p style="line-height:24px;margin:0">圖示旁</p></div>`],
        ['清單列', false, `<div style="${FR}"><div role="listbox"><div role="option">清單字</div></div></div>`],
        ['對話', false, `<div style="${FR}"><div role="log"><p>對話字</p></div></div>`],
      ]
      const got = await measureStory(page, server.origin, server.notFound, TEXT_TOP_STORY, 'md', { exSel, triggers: false, beforeMeasure: (p) => p.evaluate((html) => { document.querySelector('#storybook-root').innerHTML = `<style>#storybook-root :is(p,h2,h3){margin:0}</style>${html}` }, CASES.map(([, , h]) => h).join('')) })
      const red = judgeTextTops(got.textTops).failures
      const wrong = CASES.filter(([, want, html]) => { const text = html.replace(/<[^>]+>/g, ' ').trim().split(/\s+/)[0]; return red.some((s) => s.includes(`「${text}」`)) !== want }).map(([name]) => name)
      if (wrong.length) problems.push(`框頂夾具:這幾種判錯 ${JSON.stringify(wrong)};實得 ${JSON.stringify(red).slice(0, 500)}`)
      else out(`  ✓ 框頂夾具:${CASES.filter((c) => c[1]).map((c) => c[0]).join('、')} → 紅;${CASES.filter((c) => !c[1]).map((c) => c[0]).join('、')} → 不收`)
    }
    // β2(2026-12-22):點了只換畫面、沒打開浮層 → 換出來的分區也要驗。
    // 2026-12-30 起用自帶的夾具,不拿某個元件當錨例:原本用「行事曆切到議程」,議程頂端加一條線之後第一列離上緣變 1px,這裡跟著失效。
    // 同一個夾具守「從框線內側量」:貼著分隔線的第一列 = 0px 紅,線之外自己留 8 = 綠
    {
      const KEY = 'selftest-switched-region'
      const row = '<div role="listitem" style="height:32px">訂單</div>'
      const region = (style, mark = '') => `<div data-layout-region="unbounded" ${mark} style="${style}">${row}${row}</div>`
      const run = (style, measureSwitch = true) => measureStory(page, server.origin, server.notFound, TEXT_TOP_STORY, 'md', {
        exSel: [{ key: KEY, sel: '[data-selftest-switched]' }], clickOnly: ['待出貨'], measureSwitch,
        beforeMeasure: (p) => p.evaluate(({ before, after }) => {
          const root = document.querySelector('#storybook-root')
          root.innerHTML = `<button type="button">待出貨</button><div>${before}</div>`
          root.querySelector('button').onclick = (e) => { e.currentTarget.nextElementSibling.innerHTML = after }
        }, { before: region('padding-block:8px'), after: region(style, 'data-selftest-switched') }),
      })
      const only = { ...ex, structural: [{ key: KEY, stories: ['*'], container: '[data-selftest-switched]' }], exceptions: [], pending: [], triggers: [] }
      const stale = (got) => { const matched = new Set(); judgeRegions(got.regions, only, matched); return judgeStale(only, matched) }
      const red = (got) => judgeRegions(got.regions.filter((r) => r.hits.includes(KEY)))
      const flush = await run('')
      const missed = await run('', false)
      const lined = await run('border-top:1px solid #888')
      const padded = await run('border-top:1px solid #888;padding-block:8px')
      const got = [stale(flush), stale(missed), red(flush), red(lined), stale(padded), red(padded)]
      const zero = (list) => list.length === 1 && list[0].includes('第一列離上緣 0px')
      const ok = !got[0].length && got[1].some((s) => s.includes(KEY)) && zero(got[2]) && zero(got[3]) && !got[4].length && !got[5].length
      if (!ok) problems.push(`β2:點「待出貨」換出來的分區應量到;不量換出來的應判登記過期;列貼邊、列貼著分隔線都應紅「第一列離上緣 0px」;線之外自己留 8 應綠;實得 ${JSON.stringify(got).slice(0, 900)}`)
      else out('  ✓ β2:點了只換畫面(沒打開任何浮層)→ 換出來的分區照樣量到;對照組不量換出來的 → 登記判過期;列貼邊、列貼著 1px 分隔線 → 紅「第一列離上緣 0px」;線之外自己留 8 → 綠')
    }
  } finally { await page.close().catch(() => {}) }
  return problems
}

// ═══════════════════════════════════════════════════════════════════════════
// 主流程
// ═══════════════════════════════════════════════════════════════════════════

if (isDirectRun(import.meta.url)) {
  const loaded = loadExceptions()
  if (loaded.error) { console.log(`✗ ${INSTRUMENT_FAIL_MARKER}:${loaded.error}`); process.exit(2) }
  const ex = loaded.data
  const SHARD = parseShard(SHARD_ARG)
  if (SHARD.error) { console.log(`✗ ${INSTRUMENT_FAIL_MARKER}:${SHARD.error}`); process.exit(2) }
  // --selftest 只在第 0 片做(每片都做 = 同一組對照組跑好幾次;CI 每一格都帶 --shard)
  if (SELFTEST && SHARD.i !== 0) { console.log(`· ${GATE_NAME} selftest:分片 ${SHARD.i}/${SHARD.n} 不跑(只在第 0 片做)`); process.exit(0) }
  if (SELFTEST) {
    const tableProblems = [...selftestTable(), ...await selftestRetry()]
    if (tableProblems.length) { console.log(`✗ ${GATE_NAME} selftest (a) 判定表:\n  ${tableProblems.join('\n  ')}`); process.exit(1) }
    console.log(`✓ ${GATE_NAME} selftest (a) 判定表通過(角色 × 容器種類兩面、標記實不實、宣告種類、例外 / pending / 觸發點 / 過期 / 只准變少、儀器失效、開不起來重開一次)`)
  } else if (STATIC_ARG) requireStorybookBuild(path.join(STATIC, 'index.json'))
  else requireFreshStorybookBuild(STATIC, FRESH_SOURCES)
  if (SELFTEST) requireStorybookBuild(path.join(STATIC, 'index.json'))
  const t0 = Date.now()
  let server = null, browser = null, exitCode = 1
  try {
    server = await startA11yStaticServer({ rootDirectory: STATIC, defaultFile: 'iframe.html' })
    browser = await launchBrowserOrSkip({}, { cleanup: () => server.stop() })
    if (SELFTEST) {
      const problems = await selftestBrowser(browser, server, ex)
      if (problems.length) { console.log(`✗ ${GATE_NAME} selftest (b) 真建置:\n  ${problems.join('\n  ')}\n  —— 量具沒有在該紅的地方紅(或紅到不該紅的地方),綠燈不能當證據`); exitCode = 1 }
      else { console.log(`✓ ${GATE_NAME} selftest 通過(${Math.round((Date.now() - t0) / 1000)} 秒)`); exitCode = 0 }
    } else {
      // 只准變少要讀 git(與 main 的分岔點);--limit / --only 的部分跑(meta-test 在拋棄式快照裡用 --limit)不判過期、不判例外增長,也就不讀 git
      // 分片(--shard):每片照常判(量測、標記、0 個容器 = 儀器失效);例外帳「只准變少」只在第 0 片判(同一份帳兩片都判 = 重複);
      // 過期只判這一片看得到全貌的登記(staleOwner)
      const full = !LIMIT && !ONLY
      const ledger = full && SHARD.i === 0
      const based = ledger ? readBases() : { bases: [] }
      if (!full) console.log('  · 部分跑(--limit / --only):不判例外過期與只准變少')
      else if (!ledger) console.log(`  · 分片 ${SHARD.i}/${SHARD.n}:例外帳「只准變少」只在第 0 片判`)
      if (based.error) { console.log(`✗ ${INSTRUMENT_FAIL_MARKER}:${based.error}`); exitCode = 2 }
      else {
        const scan = await runScan(browser, server, exceptionSelectors(ex), SHARD, ex)
        if (scan.fatal) { console.log(`✗ ${scan.fatal}`); exitCode = 2 }
        else {
          let staleKeys = null
          if (full && SHARD.n > 1) {
            const owner = staleOwner(ex, scan.allIds, new Set(scan.ids), SHARD)
            staleKeys = new Set([...owner.own, ...scan.staleChecked])
            const skipped = owner.spanning.filter((k) => !staleKeys.has(k))
            const star = (k) => ['structural', 'exceptions', 'pending', 'triggers'].some((kind) => ex[kind].some((x) => x.key === k && x.stories.includes('*')))
            if (skipped.length) console.log(`  · 跨片的登記 ${skipped.length} 筆這一片不判過期(不分片的完整跑一定判):${skipped.map((k) => `${k}${star(k) ? '(stories 是 *,分片時都不判)' : '(第 0 片補量判)'}`).join(' / ')}`)
          }
          const result = judgeAll({ rows: scan.rows, regions: scan.regions, textTops: scan.textTops, triggerMisses: scan.triggerMisses, ex, bases: based.bases, full, staleKeys, extraMatched: [...(scan.staleExtra ?? [])], scanned: new Set(scan.ids) })
          result.instrument.unshift(...scan.instrument)
          if (COMPARE) {
            const diffs = compareJudgments(scan.rows, ex)
            writeFileSync(path.resolve(COMPARE), `${JSON.stringify({ gate: GATE_NAME, stories: scan.total, rows: scan.rows.length, diffs }, null, 1)}\n`)
            console.log(`  · 新舊判法比對(同一次量測):${scan.rows.length} 筆量測裡 ${diffs.length} 筆判得不同 → ${COMPARE}`)
          }
          if (DUMP) writeFileSync(path.resolve(DUMP), dumpText(scan))
          printResult(result)
          const seconds = Math.round((Date.now() - t0) / 1000)
          if (result.instrument.length) { console.log(`✗ ${GATE_NAME}:儀器失效 —— 這次沒有量完(exit 2;不是產品裁決,也不算通過;${seconds} 秒)`); exitCode = 2 }
          else if (result.failures.length) { console.log(`\n✗ ${GATE_NAME}:${scan.total} 則 story 裡有容器的底距不照規則 4(逐筆見上;${seconds} 秒)`); exitCode = 1 }
          else { console.log(`\n✅ ${GATE_NAME}:${scan.total} 則 story${!full ? '(部分)' : SHARD.n > 1 ? `(第 ${SHARD.i}/${SHARD.n} 片)` : ''},每個容器的「最後一個東西 → 容器底」照規則 4、邊緣標記與 DOM 一致、例外沒有過期也沒有新增(${seconds} 秒)`); exitCode = 0 }
        }
      }
    }
  } catch (error) {
    if (!(error instanceof StoryRenderInstrumentError) && !String(error?.message ?? '').includes(INSTRUMENT_FAIL_MARKER)) throw error
    console.error(`✗ ${instrumentLine(GATE_NAME, error)}`)
    exitCode = 2
  } finally {
    await closeBrowserBetweenRounds(browser).catch(() => {})
    await server?.stop().catch(() => {})
  }
  process.exit(exitCode)
}
