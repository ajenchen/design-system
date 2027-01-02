#!/usr/bin/env node
// @implements packages/design-system/src/patterns/action-bar/action-bar.spec.md#七、空間不足時的降級 「可壓縮的項目一律**先縮到下限,操作群的按鈕才收**;按鈕收到第幾階只看列寬,與項目內容(標題、下拉的值)長短無關」
// @implements packages/design-system/src/patterns/action-bar/action-bar.spec.md#七、空間不足時的降級 「只要有任何一項套用著,收合鈕就用跟那一項攤開時同一個按下的樣子」
// @implements packages/design-system/src/patterns/action-bar/action-bar.spec.md#七、空間不足時的降級 「**全部放得下時不出觸發鈕、不替它留位**」
// @implements packages/design-system/src/patterns/action-bar/action-bar.spec.md#七、空間不足時的降級 「**每一顆能收成圖示的都收成圖示之後**,才把它們依 `priority` 收進「…」」
// @implements packages/design-system/src/patterns/action-bar/action-bar.spec.md#七、空間不足時的降級 「**預設接口 = `./toolbar.tsx` `Toolbar`(2026-12-19 BL-633)**:產品只給「有哪些按鈕(`ToolbarGroup` 分群、`ToolbarItem`)、誰先收(`priority`)、收起時在選單裡顯示什麼(`menuItem`)」,下面這一段的量法、觸發鈕、選單、群組之間的分隔線(第五節)、沒有觸發鈕的組整組收起時那條線一起藏、整條一個 Tab 停點(`keyboard-model-canonical.md`「工具列:整條一站 + ← →」)都由它做,不新訂行為;末端 / 群組溢出照第六節「判斷標準」由「有沒有任何一組給 `overflow`」決定。」
// @implements packages/design-system/src/patterns/action-bar/action-bar.spec.md#七、空間不足時的降級 「**同一排有欄位、搜尋框時,不夠的寬由它們讓,工具列最窄 = 收到底還留著的那幾顆加起來**」
// @implements packages/design-system/src/patterns/action-bar/action-bar.spec.md#七、空間不足時的降級 「寫了明確下限的先縮到下限,`Toolbar` 的按鈕才收;會撐開卻沒寫下限的不替按鈕讓(讓了會縮到看不見),照瀏覽器對半分;外層沒有上限、整排會被標題整句字撐寬時,按鈕收到整排不凸出為止」
// @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#六之三、Runtime perf budget canonical(2026-05-14 codex+Layer A) 「放在那裡,開一次、關一次面板,整張表都跟著重算一次(BL-1633)」
/**
 * @gate-contract
 *   保證: 工具列在每一個寬度都照 action-bar.spec.md 第七節降級 —— 資料工具列搜尋框守住下限與上限、列不溢出;群組溢出依 priority 收、
 *         只在有收時出觸發鈕、全部放得下不收、不多收;末端溢出能只剩圖示的先收成圖示(讀屏名 = 原本的字、有 Tooltip)再收進「…」、換樣子焦點不掉;
 *         標題列:同寬下短 / 長標題的按鈕同一階、標題守住下限、在按鈕前一個 loose 才截斷、列不溢出、按鈕不被擠、縮放兩向都不多收;
 *         標題下限隨視窗斷點變時,跨過斷點(標題列寬不變)也照當下的下限收;
 *         標題列還有欄位(標籤、多人、輸入框)時,工具列不會被分到 0 寬:按鈕照樣收、排一行、不凸出(原始碼段,`--source`);
 *         標題、搜尋框放在工具列旁邊(同一排)時,一樣先縮到下限、按鈕才收(原始碼段的 title-yields);
 *         React StrictMode(開發模式)掛載時,能只剩圖示 / 換成下拉鈕的項目與非 StrictMode 同一個結果,最後看得見的項目中途不被藏
 *   紅: --selftest 逐一弄壞:工具列最窄寫成 0、內容寬或只留一顆、注入拿掉搜尋框下限 / 上限改回 384、操作群外層改回不准縮、改寫送到瀏覽器的 hook 程式(全部放得下也扣觸發鈕寬、拿掉群組代表、旗標永遠假、
 *       拿掉 iconOnlyFallback、收進「…」不等全部收成圖示、換樣子後不還焦點、量的時候標題照樣撐開、跨過斷點不重量)、量畫面上的寬、
 *       注入標題自帶寬(Carbon 型)/ 拿掉標題下限 / 拿掉按鈕 shrink-0、打包前改寫 hook 原始碼(拿掉「probe 還沒畫出來不量」/ 整段改回修前)
 *       —— 每一個都必須讓它要證明的那一條至少一格紅,改到 0 處算儀器失效
 *   綠: 現況逐 1px 掃描每一格都過、每種狀態(全部攤開 / 只出一組觸發鈕 / 收成圖示 / 收完仍放不下…)都要量到才算數,量不到記儀器失效而不是通過;
 *       開 story 等被量的元素出現且版面連續靜止 10 影格才量(不靠固定睡眠),同一份建置快照供檔
 *
 * 「StrictMode」段(2026-12-06 BL-277;workspace 回報:平台 dev server 開 StrictMode,820px 時「Add attachment」整顆不見,正式 build 正確收成圖示):
 *   根因(M37):hook 量「這一顆此刻是哪一種樣子」看的是已送出的決定,不是畫面上的那一個。StrictMode 掛載時 layout effect 在 probe
 *   (先畫另一種樣子給 hook 量)的重繪之前多跑一次 → 把有字的寬記成只剩圖示的寬 → 收成圖示省 0px → 直接收進「…」。
 *   Storybook 建置是 production(StrictMode 的 effect 多跑一次只在開發版),所以這一段不開 story:esbuild 打包 hook 原始碼 + React 開發版 +
 *   最小工具列(每一項兩種樣子的寬寫死在行內樣式),空白頁裡每一組 × 每個寬 × 換樣子時同一個元素 / 重掛,各掛一次非 StrictMode 與 StrictMode,
 *   等工具列連續 5 影格不變再讀:
 *   (M1) StrictMode 的結果(每一項有字 / 精簡 / 收起、「…」開關)= 非 StrictMode;
 *   (M2) 非 StrictMode 的結果 = 閘自己照規格排出的那一階(strictSteps:與「收文字」段 labelSteps 同一條規則,多了換成下拉鈕那一種);
 *   (M3) 最後看得見的項目,掛載過程中(含畫面更新前的中間狀態;MutationObserver)沒被設成 hidden 過 —— 下拉鈕那一型修前只是中途藏一格、
 *        之後由 ResizeObserver 救回,M1 抓不到,靠這一條;
 *   (M4) 握著焦點的那一顆縮窄換樣子、再放寬換回來(每次都整顆換掉),焦點每次都在新的那一顆(STRICT_FOCUS;非 StrictMode 與 StrictMode 各一輪)。
 *        項目是一般 <button>,不會自己接回焦點,只有 hook 會還 —— 分段換成下拉鈕(兩個不同的元件)也是這條路。沒換樣子或沒整顆換掉 = 儀器失效。
 *   覆蓋:icon 全部有字 / 一部分只剩圖示 / 全部只剩圖示 / 收進「…」、menu 換成下拉鈕 / 換了之後再收、同一個元素與重掛兩種,少一種 = 儀器失效;
 *   120 影格內沒靜止或沒畫出來 = 儀器失效。
 *   對照組(--selftest,STRICT_PATCHES;打包前改寫 hook 原始碼,每一處必須剛好出現一次):拿掉「probe 還沒畫出來不量」→ M1 / M3 紅;
 *   整段改回修前(量的樣子取已送出的決定 + 不等 probe 畫出來)→ M1 / M3 紅;拿掉 hook 還焦點那一行 → M4 紅。只把「量的樣子」改回已送出的決定、保留「probe 還沒畫出來不量」:
 *   React 18 實測 0 格紅 —— 等 probe 畫出來才量時,已送出的與畫面上的必然相同;那一行是不變式本身(量的就是畫面上的),沒有能單獨弄壞它的情境,不列對照組。
 *
 * 「直向」段(2026-12-22 workspace UP-54:App Bar 要量高度收進「更多」;與 StrictMode 段同一份打包、同一個空白頁):
 *   直排的一欄 = 內建 app 一整群(不註冊、照常量)+ 5 個釘選的 app(註冊)+「更多」+ 商店入口(不註冊),高寫死在行內樣式、寬固定,
 *   每一格的結果 = 閘自己算的「放得下的最少收法」(從最後一個起收):
 *   (V1) 直接掛在這個高;(V2) 掛在很高的框再變矮、再變高;(V3) 不註冊的那一群自己變高、沒有人重繪;(V4) 商店入口後來才出現、只有它自己重繪。
 *   覆蓋:全部放得下 / 收一部分 / 全部收掉,少一種 = 儀器失效。
 *   對照組(--selftest,VERTICAL_PATCHES;改寫 hook 原始碼):照舊量寬 → V1;容器變矮不重量 → V2;不監看沒註冊的子項 → V3;不看子項增減 → V4。
 *
 * 資料工具列(左搜尋 / 右操作)窄寬度不變條件(2026-09-16,user 抓 AgentPanel 示範的搜尋框把「新增任務」推出表格右緣)。
 *
 * SSOT:`patterns/action-bar/action-bar.spec.md`「七、空間不足時的降級 → 搜尋框」+ `stories-helpers/scene/data-toolbar.tsx`。
 * 根因:搜尋框外層沒有明確下限,瀏覽器排版預設「格子不得比自己的內容窄」讓它卡在原生 input 的 20 字元寬(204px),
 * 列不換行、不裁切 → 空間不夠時整列往右溢出。量的是像素不是 class(M32):每支消費 DataToolbar 的示範 × 五個視窗寬,
 *   (1) 列不溢出:scrollWidth ≤ clientWidth;
 *   (2) 最後一顆操作鈕右緣 = 列的內容右緣(±1);
 *   (3) 搜尋框寬 ≥ 下限(讀 data-toolbar-search 的 computed min-width,不寫死 160);
 *   (4) 搜尋框寬 ≤ 上限(2026-11-26 起,user 畫面確認選「甲:上限改 320px(Tailwind max-w-xs)」)——
 *       上限值**從規格讀**:action-bar.spec.md 七「搜尋框」表格的「| 上限 = Npx」那一列,不在閘裡寫第二份;
 *       不讀 computed max-width 當標準(那是被驗的東西本身:示範改回 384 時它也跟著變 384,閘會跟著綠 —— M37 代理);
 *   (5) 空間放得下上限(內容寬 ≥ 上限 + gap + 操作群寬)的格子,搜尋框要撐到上限(±1)—— 守「撐開到上限」這一半,
 *       而且這種格子至少要量到一格,否則 (5) 從沒被執行過(沒量到 ≠ 沒問題)。
 *   (6) 兩則資料表整頁示範(2026-12-29):連下限都放不下時次要的收進末端「⋯」—— 看得見的按鈕一行不折行、離搜尋框至少一個 loose、最後一顆不凸出、這一列與整頁都不左右捲、
 *       帶字的主按鈕一直都在、搜尋框縮到下限之前不收;320 與 360 兩格一定要量到有收。對照組:操作群外層 `flex-shrink: 0`(2026-12-29 前的寫法)→ (6) 紅;
 *   (7) 收進「⋯」的篩選 / 排序 / 欄位顯示,選了打開同一個面板、右緣對齊「⋯」、在它下面、按 Esc 焦點回「⋯」;看板工具列(篩選、排序)把那一列壓到 220 量同一條,並驗那一列不溢出。對照組:打開前拿掉「⋯」的記號 → 每一次都紅。
 *   (8) 收進「⋯」的排序套用了,「⋯」變成按下的樣子、名稱說出「排序」;沒套用、或放寬到排序回到列上時是平常的樣子。對照組:套用後拿掉按下的樣子 → 紅;
 *   (9) 資料表那兩則開、關一次面板,頁面與整張表不重畫(2027-01-02 BL-1633:「開著沒」放在頁面 → 開一次面板就連同整張表重畫):看的是 React 交給表格的那一份 props 有沒有換新的。
 *       對照組:面板開著時讓頁面重畫一次 → 六次都紅
 * 空間夠(內容寬 ≥ 下限 + gap + 操作群寬)時 (1)(2)(3)(4) 全部必成立;空間連下限都放不下時(操作鈕多的列在極窄寬度)
 * 只驗 (3) 下限守住與 (4) 不超過上限,並把該格印成「已知極窄極限」(不算失敗、也不靜默 —— action-bar.spec.md 七:本輪不收合搜尋框)。
 * 對照組(--selftest,四組各跑一輪、各自必紅;第三組 = 操作群外層不准縮 → (6)、第四組 = 操作群折成兩行 → (6)):
 *   · 下限:注入 `[data-toolbar-search]{min-width:auto!important}`(拿掉下限 = 修前狀態)→ 空間夠的格子裡至少一格 (1) 或 (2) 必紅;
 *   · 上限:注入 `[data-toolbar-search]{max-width:384px!important}`(改回舊值 384)→ 至少一格 (4) 必紅。
 *
 * 「收合」段(2026-11-27 H31;SSOT:action-bar.spec.md 七「群組溢出的操作列」的「量法 = useOverflowCollapse」):
 *   test-only story「收合量測:群組溢出」(富文字工具列:格式 / 插入 / 段落三群各一顆觸發鈕 + 單一按鈕的「全螢幕」群組)。
 *   把第一個 [data-collapse-frame] 的寬從 COLLAPSE_SWEEP.from 每 1px 改到 .to,每一格(兩個 rAF 之後)量:
 *   (C1) 不溢出:看得見的子項連外距 + 欄距 ≤ 內容寬;
 *   (C2) 收起的 = 依 priority(小的先、同值索引大的先)排出的前 k 個(產品給 Toolbar 的 priority / 分群,Toolbar 寫在 data-toolbar-priority / -group);
 *   (C3) 有觸發鈕的組:觸發鈕看得見 ⇔ 該組有收起的項目;
 *   (C4) **全部放得下(全部攤開的自然寬 ≤ 內容寬)⇒ 一個都不收、沒有任何觸發鈕** —— 「放得下不扣觸發鈕寬」;
 *   (C5) 有收的時候最少:把最後收的那一個放回去就放不下(放回去要的寬 = 它的寬 + 欄距,它是該組唯一收起的就扣掉觸發鈕,
 *        它讓沒有觸發鈕的組重新出現就加回分隔線)。收起的項目量自然寬:複製一份絕對定位、看不見地放進同一個容器量完即刪。
 *   (C6) 群組代表不收(第七節第 2 條:有觸發鈕的群組 priority 最高的一顆,閘自己從 data-toolbar-* 算),
 *        且沒有任何一顆按鈕左右兩側都是分隔線(第五節孤立檢查;2026-11-29 BL-040,修前 220px 剩「∨格式 │ +插入 │ ∨段落」);
 *        第五節有「無框、字寬固定的下拉按鈕」例外(2026-12-17);本閘量的收合範例裡沒有這種下拉按鈕(三群的觸發鈕都只有圖示),
 *        所以判定式不需豁免;若日後範例加入,要同時加豁免。
 *   (C7) 能收的都收了仍放不下 ⇔ 工具列帶 data-toolbar-overflowing(hook 的 overflowsAfterCollapse);
 *   (C8) 祖先 scale(.95) 中掛載(= Dialog / Popover 開場 zoom-in-95)、拿掉縮放後的收起數 = 同一個框寬不縮放掛載(取樣:掃描量到的門檻往上 0 / 2 / 4px)。
 *   段落群的觸發鈕常駐(ToolbarGroup overflow 給 children = registerTrigger pinned):C3 / C4 對它改成「一律在」。
 *   覆蓋(沒量到 ≠ 沒問題):掃描裡必須看到「全部攤開」「只有一組出觸發鈕」「兩組以上出觸發鈕」「全螢幕整組隱藏、分隔線一起藏」
 *   「群組收到只剩代表」「能收的都收了仍放不下」,以及至少一格「全部放得下、但連觸發鈕就放不下」(C4 的要害那一段);少一種 = 儀器失效。
 *   對照組(--selftest):攔 story 的程式(assets/*.js)各改掉一處 —— decideCollapsedCount 的「k = 0 不算觸發鈕」守門(→ C4 / C5 紅)、
 *   群組代表的過濾(→ C6 紅)、回傳的 overflowsAfterCollapse 改成永遠 false(→ C7 紅);改到 0 處 = 儀器失效。
 *   C8 的對照組:getComputedStyle 的 width 換成畫面上的寬(= 修前「getBoundingClientRect 的寬 + 版面的內距 / 欄距」)→ 至少一個寬 C8 紅。
 *
 * 「收文字」段(2026-12-01 BL-144;SSOT:action-bar.spec.md 七「末端溢出第 3、4 條的量法」= useOverflowCollapse 的 iconOnlyFallback):
 *   test-only story「收合量測:末端溢出先收文字」(議題工具列:匯出 / 分享能只剩圖示、封存已完成是低頻項、主按鈕新增議題、工具操作重新載入、末端「…」)。
 *   把 [data-label-frame] 的寬從 LABEL_SWEEP.from 每 1px 改到 .to,每一格量:
 *   (L1) 不溢出(能收的都收了仍放不下除外);
 *   (L2) 每一顆的樣子(有字 / 只剩圖示 / 收起)= 閘自己照規格排出的步驟(labelSteps:能只剩圖示的先收成圖示、全部收成圖示之後才收進「…」、
 *        其餘照 priority)的前 k 步;
 *   (L3) 只剩圖示的:讀屏名 = 原本的字、外面有 Tooltip;有字的:字 = 原本的字;
 *   (L4) 全部攤開(都有字)放得下 ⇒ 一步都不做、沒有「…」;
 *   (L5) 退回最後一步就放不下(不多收;兩種樣子的寬取掃描裡量到的);
 *   (L6) 「…」看得見 ⇔ 有收起的;工具操作一直在、一直只有圖示(第七節第 2 條「維持不變」);
 *   (L7) 能收的都收了仍放不下 ⇔ 工具列帶 data-toolbar-overflowing。
 *   (F1) 第一顆要收成圖示的那顆握著焦點時縮到它只剩圖示、再放寬回有字:焦點兩次都在它身上(換樣子 Button 會重掛,hook 把焦點還給它);
 *   (F2) 只剩圖示、鍵盤焦點在它身上時,Tooltip 念原本的字(第四節「Button 元件自動產生 tooltip」的實際畫面,不只看屬性)。
 *   覆蓋:全部攤開 / 只收了低頻項 / 一部分收成圖示 / 全部收成圖示還沒收進「…」/ 收進「…」/ 收完仍放不下 / 焦點都要量到,少一種 = 儀器失效。
 *   對照組(--selftest,攔 story 的程式各改一處):拿掉 iconOnlyFallback(= 修前,直接收進「…」)→ L2 紅;收進「…」不等全部收成圖示 → L2 紅;
 *   換樣子後兩處都不還焦點(hook 與按鈕自己)→ F1 紅;任何一處改到 0 處 = 儀器失效。按鈕自己接得回來(lib/focusable-disabled.ts),
 *   只拿掉 hook 那一處這裡不會紅;hook 那一處由 StrictMode 段的 M4 守(一般元素整顆換掉,只有 hook 會還)。
 *
 * 「標題列」段(2026-12-04 BL-183;SSOT:action-bar.spec.md 七「搜尋框 / 標題」= 標題是列裡會撐開的可壓縮項目(先縮到下限、按鈕才收)+ 末端溢出的降級):
 *   test-only story「收合量測:標題列」三組按鈕(data-title-set),各一對短 / 長標題框:issue = 議題頁頁首(編輯 / 分享能只剩圖示、
 *   封存是低頻項、主按鈕指派,第一步是收進「…」);project = 專案頁首(匯入 / 統計能只剩圖示、主按鈕建立任務,沒有低頻項 → 第一步就是只剩圖示,
 *   下游回報的那一型);tabs = 帶分頁列的議題頁首(2026-12-06 BL-253:收合容器接在 ChromeHeader 的 contentRowRef = 第一列,按鈕同 issue;
 *   「列」一律取標題的父層 —— 單列時就是頁首本身)。全部框改成同一個寬,從 TITLE_SWEEP.from 每 1px 縮到 .to、再每 1px 放回去,每一格每一組量:
 *   (T1) 兩列按鈕同一階:每一顆的樣子(有字 / 只剩圖示 / 收起)與「…」一模一樣 —— 按鈕在第幾階只看頁首寬,與標題長短無關;
 *   (T2) 標題寬 ≥ 下限(開 story 時讀的 computed min-width;讀不到 = 沒有明確下限,紅);
 *   (T3) 標題右緣 = 第一顆看得見的按鈕左緣 − loose(±1):拿到剩下的全部寬、碰到按鈕才截斷,不會離邊界很遠就「…」
 *        (loose 量一個寬 = var(--layout-space-loose) 的元素,不拿標題的外距推);
 *   (T4) 列不溢出(能收的都收了仍放不下除外);
 *   (T5) 按鈕不被擠:每一顆看得見的按鈕與「…」寬 = 複製一份不受擠壓時的寬(操作群 shrink-0,不靠被擠);
 *   (T6) 收成圖示 / 收進「…」= 照規格排出的步驟(labelSteps,與「收文字」段同一份)的前 k 步;標題以下限計放得下 ⇒ 不收;
 *        退回最後一步就放不下(標題以下限計)—— 放寬方向也驗,收了就變不回去會在這條紅;
 *   (T7) 只剩圖示的讀屏名 = 原本的字、有 Tooltip;「…」看得見 ⇔ 有收起的;
 *   (T8) 能收的都收了仍放不下 ⇔ 頁首帶 data-title-row-overflowing。
 *   覆蓋:全部有字 / 長標題截斷而按鈕全有字 / 短標題沒截斷而按鈕已收 / 只收了低頻項 / 第一步就是只剩圖示 / 一部分只剩圖示 / 全部只剩圖示 /
 *   收進「…」/ 標題縮在下限 / 收完仍放不下 / 每一組放寬回到全部有字,少一種 = 儀器失效;框不成對或中途不見 = 儀器失效。
 *   對照組(--selftest,TITLE_SABOTAGES):標題自帶寬、不先讓(Carbon 型 flex: 0 0 auto + 上限 640)→ T1 紅;拿掉標題下限 → T2 紅;
 *   拿掉按鈕的 shrink-0 → T5 紅;改寫 hook「量之前把沒註冊的可壓縮子項 flexGrow 設 0、基準寬設 0」(= 修前:標題照樣撐開)→ T6 紅;
 *   改寫 ChromeHeader「帶 tabsSlot 時第一列的 ref」= null(= 修前:第一列拿不到 ref)→ tabs 組 T4 紅;改到 0 處 = 儀器失效。
 *   (S)會縮的子項(2026-12-05 BL-183 延伸;action-bar.spec.md 七「搜尋框 / 標題」第一列「可壓縮的項目」):test-only「收合量測:會縮的下拉」=
 *   任務詳情那一排(兩個 Select 各包在會縮、不撐開、宣告了下限的 div + 撐開的空白 + 兩顆能只剩圖示的按鈕 +「…」),短 / 長值兩個框同寬、
 *   框寬 SHRINK_SWEEP 縮再放逐 1px。判定與標題列同一份 judgeTitleFrame(兩個下拉合起來當可壓縮項目、空白以下限 0 計):T1 同階、T2、T4–T8;
 *   T3 不適用;另加 S1 每個下拉不比自己的下限窄、S2 沒有子項帶 data-overflow-floor-missing(hook 標的「下限是 0 卻有內容」)。
 *   覆蓋:長值下拉比下限寬而按鈕全有字 / 下拉在下限且按鈕已收 / 只剩圖示 / 收進「…」/ 兩個框放寬都回到全部有字,少一種 = 儀器失效。
 *   對照組(--selftest,SHRINK_SABOTAGES):改寫 hook「可壓縮子項基準寬設 0」(= 修前:會縮不撐開的照此刻的寬算)→ T1 / T6 紅;
 *   注入 min-width: 0(= 下游的 min-w-0)→ S2 紅。
 *   (TB)斷點案(2026-12-04 BL-183;user 原話「…確認消費者技術上做得到即可」):test-only「收合量測:標題下限隨斷點」= 同一個 TitleRow,
 *   標題下限寫成隨視窗斷點變。兩個視窗寬(TITLE_BP.below / .above)開 story 時各讀一次下限,讀到一樣 = 沒跨到斷點 = 儀器失效;
 *   框寬由閘固定,每個框寬「寬變了到 → 跨到另一側 → 跨回來」三次各量,每一格照當下那一側的下限判 T1–T8(跨過來的格子框寬不變、只有下限變 ——
 *   標題列固定寬或被側欄撐住的情形)。不比相鄰格子:斷點交界「放寬反而收更多」是消費端自己選的寫法,不算錯。
 *   覆蓋:每一組都要有同一個框寬、斷點兩側不同階的寬,兩個方向都跨過;少一種 = 儀器失效。
 *   對照組(--selftest,TITLE_BP_PATCH):改寫 hook「視窗尺寸變了時比對標題下限」= 永遠沒變(修前)→ 跨過來的格子 T4 / T6 紅。
 *
 * 開 story(2026-09-25 起):共用的 openStory(lib/launch-browser.mjs)—— Storybook 回報渲染完成、畫面健康、
 * **被量的東西**(搜尋框與它同列的操作群最後一顆鈕)出現、版面連續靜止 10 個影格,並在最後一個靜止影格的
 * 同一個 task 裡量(probe)。取代舊的 gotoStory + 固定睡 900ms(「已渲染」與「版面已穩」的代理)。
 * 開不起來 / 等不到工具列 → INSTRUMENT-FAIL 點名該格(示範 × 寬度)、列同源 404 —— 舊版把同一件事印成
 * 「找不到 data-toolbar-search(示範沒有消費 DataToolbar?)」,在 story 檔 404 時指控示範(實測)。
 * 「等元素而不是睡一段時間」本身的對照組(晚到 3 秒的 story 檔:固定睡眠看不到、openStory 等得到)
 * 跟著共用實作住在 scripts/tests/test-open-story.mjs(M17:一份實作、一份對照組),不在本閘重抄。
 * 用法:node scripts/gates/browser/action-bar-toolbar-invariant.mjs [--static=<dir>] [--selftest [--shard=<k>/<n>]] [--source]
 */
import fs from 'node:fs'; import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { build as esbuild } from 'esbuild'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'
import { closeBrowserBetweenRounds, INSTRUMENT_FAIL_MARKER, launchBrowser, openStory, settleAfterInteraction, requireFreshStorybookBuild, StoryRenderInstrumentError, installPendingTimerLedger, untilSettled } from '../../lib/launch-browser.mjs'
import { SUBPIXEL_TOLERANCE_PX } from '../../lib/browser-gate-limits.mjs' // 同值只留一份(BL-279)
import { SELFTEST_STALE_MARKER } from '../../lib/selftest-stale-marker.mjs'
import { replaceOnce, shardFromArgs } from '../../lib/ds-source-harness.mjs'
import { ciShardCount } from '../../lib/ci-shard-count.mjs'
import { runSourceRows } from '../../lib/ds-source-rows.mjs'
const REPO = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../..')
const arg = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d
const SELFTEST = process.argv.includes('--selftest')
/**
 * `--shard=<k>/<n>`(只跟 --selftest 用;CI 分幾格看 ci.yml verify-browser-agent):只跑第 k 片的對照組,各片聯集 = 全部。不給 = 全部(本機 npm run test:action-bar-toolbar)。
 * 2026-12-27 前照主題分兩半,標題旁邊那幾段加進來之後第 2 半跑滿 15 分被取消(BL-1450)→ 照實測秒數分:
 * 建置段一段一段放(STORY_SECS,重的先放、放進目前最輕的那一片),原始碼段的突變再把各片補平(sourceMutantShards 的 ahead);新加的突變自動分到某一片,不必登記。
 * 啟動就驗:n 跟 ci.yml 的片數相同、ci.yml 剛好寫了 0/n … (n−1)/n(少一片、重複都紅);段名沒登記秒數也紅。
 */
const SHARD = shardFromArgs()
if (SHARD && !SELFTEST) { console.error('✗ --shard 只能跟 --selftest 一起用(判定只有一趟,不分片)'); process.exit(2) }
const CI_SHARDS = SHARD && ciShardCount('scripts/gates/browser/action-bar-toolbar-invariant.mjs')
if (SHARD && SHARD.n !== CI_SHARDS) { console.error(`✗ ${INSTRUMENT_FAIL_MARKER}:--shard 分 ${SHARD.n} 片,ci.yml 分 ${CI_SHARDS} 片`); process.exit(1) }
/** 建置段每一段的對照組要幾秒(2026-12-27 本機整趟逐行計時,合計 666 秒;只拿來分片,不是時限)。標題列那一段最長,照「注入樣式 / 改寫程式」再分兩段 */
const STORY_SECS = { 搜尋框: 110, 收合: 67, 縮放: 74, 收文字: 82, '標題列(注入樣式)': 165, '標題列(改寫程式)': 111, 斷點: 35, 會縮的子項: 61, StrictMode: 8, 直向: 14 }
/** 原始碼段每一列要幾秒:兩條線同時跑突變,所以是單跑的一半;現行原始碼那一趟只有一條線、單跑 64 秒,差的那一半先記在第 0 片 */
const TOOLBAR_LANES = 2
const SOURCE_SECS = { 'fields-beside': 3.5, 'title-yields': 5.5, 'bars-alone': 0.5, 'hug-places': 3.5, 'hug-title': 10, 'grid-columns': 1.5, 'hug-scroll': 0.5 }
const storyLoad = Array.from({ length: SHARD?.n ?? 1 }, (_, k) => (k === 0 ? 39 : 0))
const storyShard = new Map()
for (const [part, secs] of Object.entries(STORY_SECS).sort((a, b) => b[1] - a[1])) {
  const k = storyLoad.indexOf(Math.min(...storyLoad))
  storyLoad[k] += secs
  storyShard.set(part, k)
}
/** 建置段的這一段歸不歸這一趟跑 */
const mine = (part) => {
  if (!storyShard.has(part)) throw new Error(`${INSTRUMENT_FAIL_MARKER}:「${part}」沒有登記在 STORY_SECS,不知道該由哪一片跑`)
  return !SHARD || storyShard.get(part) === SHARD.k
}
if (SHARD) console.log(`· 分片 ${SHARD.k}/${SHARD.n}:建置段 ${Object.keys(STORY_SECS).filter(mine).join('、') || '(無)'},加原始碼段分到的突變`)
// ── 「同排有欄位」段(原始碼段,2026-12-27 BL-1297;`--source` 只跑這段,不需要 storybook 建置)──────────────
// 標題列放「標題 + 欄位 + 工具列」。工具列起始寬是 0:欄位的起始寬加起來滿了,最窄又寫 0 的話,它分到 0 寬、收合量不到,按鈕一顆都不收、直排疊到外面。
const BESIDE_HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { BulkActionBar } from '@/design-system/components/BulkActionBar/bulk-action-bar'
import { Button } from '@/design-system/components/Button/button'
import { Combobox } from '@/design-system/components/Combobox/combobox'
import { DropdownMenuItem } from '@/design-system/components/DropdownMenu/dropdown-menu'
import { Input } from '@/design-system/components/Input/input'
import { Pagination } from '@/design-system/components/Pagination/pagination'
import { PeoplePicker } from '@/design-system/components/PeoplePicker/people-picker'
import { Toolbar, ToolbarGroup, ToolbarItem } from '@/design-system/patterns/action-bar/toolbar'
import { Settings } from 'lucide-react'
const noop = () => {}
const LABELS = ['需要後端', 'Safari 17', '行動版', '金流'].map((label, i) => ({ value: 'o' + i, label }))
const TEAM = ['陳怡君', '林冠宇', 'Alice Chen', '王小明', '張雅婷'].map((name, i) => ({ id: 'u' + i, name }))
const FIELDS: any = {
  標籤: () => <Combobox width="hug" options={LABELS} value={LABELS.map((o) => o.value)} onChange={noop} aria-label="標籤" />,
  多人: () => <PeoplePicker multiple width="hug" people={TEAM} value={TEAM} onChange={noop} aria-label="負責人" />,
  輸入框: () => <Input width={240} value="第三季對帳" onChange={noop} aria-label="名稱" />,
}
const item = (label: string, i: number, size: 'sm' | 'md') => <ToolbarItem key={label} priority={3 - i} menuItem={<DropdownMenuItem>{label}</DropdownMenuItem>}><Button variant="tertiary" size={size}>{label}</Button></ToolbarItem>
const BARS: any = {
  sm: <Toolbar aria-label="動作">{['指派', '移動', '封存'].map((label, i) => item(label, i, 'sm'))}</Toolbar>,
  md: <Toolbar aria-label="動作" size="md">{['指派', '移動', '封存'].map((label, i) => item(label, i, 'md'))}</Toolbar>,
  自己寫最窄: <Toolbar aria-label="動作" className="min-w-60">{['指派', '移動', '封存'].map((label, i) => item(label, i, 'sm'))}</Toolbar>,
  固定鈕: <Toolbar aria-label="動作">{['篩選', '排序'].map((label) => <Button key={label} variant="text" size="sm" iconOnly startIcon={Settings} aria-label={label} />)}{['指派', '移動'].map((label, i) => item(label, i, 'sm'))}</Toolbar>,
  群組: <Toolbar aria-label="動作"><ToolbarGroup overflow={{ label: '更多格式', icon: Settings }}>{['粗體', '斜體'].map((label, i) => item(label, i, 'sm'))}</ToolbarGroup><ToolbarGroup>{['分享', '匯出'].map((label, i) => item(label, i, 'sm'))}</ToolbarGroup></Toolbar>,
  一顆: <Toolbar aria-label="動作">{item('指派', 0, 'sm')}</Toolbar>,
  固定鈕加一顆: <Toolbar aria-label="動作"><Button variant="text" size="sm" iconOnly startIcon={Settings} aria-label="篩選" />{item('指派', 0, 'sm')}</Toolbar>,
  五顆固定鈕: <Toolbar aria-label="動作">{['篩選', '排序', '分組', '欄位', '重新整理'].map((label) => <Button key={label} variant="text" size="sm" iconOnly startIcon={Settings} aria-label={label} />)}</Toolbar>,
  圖示: <Toolbar aria-label="動作">{['指派', '移動', '封存'].map((label, i) => <ToolbarItem key={label} priority={3 - i} fallback="iconOnly" menuItem={<DropdownMenuItem>{label}</DropdownMenuItem>}>{({ iconOnly, itemProps }: any) => <Button {...itemProps} variant="tertiary" size="sm" startIcon={Settings} iconOnly={iconOnly} aria-label={iconOnly ? label : undefined}>{iconOnly ? null : label}</Button>}</ToolbarItem>)}</Toolbar>,
  批次一顆: <BulkActionBar selection={['a', 'b']} onClearSelection={noop} actions={<Button variant="tertiary">封存</Button>} />,
  批次: <BulkActionBar selection={['a', 'b']} onClearSelection={noop} actions={<>{['指派負責人', '移動到專案', '封存', '匯出'].map((label) => <Button key={label} variant="tertiary">{label}</Button>)}</>} />,
}
const root = createRoot(document.getElementById('root')!), w = window as any
let n = 0
w.__beside = (cells: any[], width: number, fresh: boolean) => { if (fresh) n++; flushSync(() => root.render(<TooltipProvider key={n}><div data-case="beside" data-harness-ready>{cells.map((c, i) => <div key={i} data-row className="flex min-w-0 items-center gap-2" style={{ width }}>{c.field ? <span className="min-w-[120px] flex-1 truncate">供應商對帳與付款排程總表</span> : null}{c.field ? FIELDS[c.field]() : null}{BARS[c.bar]}</div>)}</div></TooltipProvider>)) }
// 寬由內容決定的地方:畫的時候丟錯就把錯誤字留在頁面上
class Caught extends React.Component<any, any> { state = { error: '' }; static getDerivedStateFromError(e: any) { return { error: String(e.message) } } render() { return this.state.error ? <i data-caught>{this.state.error}</i> : this.props.children } }
const HUGS: any = {
  '橫排': (bar: any) => <div data-row className="flex items-center gap-2">{bar}</div>,
  '橫排 flex-none': (bar: any) => <div data-row className="flex items-center gap-2"><span className="min-w-0 flex-1 truncate">供應商對帳</span>{React.cloneElement(bar, { className: 'flex-none' })}</div>,
  '直排靠左': (bar: any) => <div data-row className="flex flex-col items-start gap-2">{bar}</div>,
}
w.__hug = (place: string, bar: string, width: number) => { n++; flushSync(() => root.render(<TooltipProvider key={n}><div data-case="beside" data-harness-ready style={{ width }}><Caught>{HUGS[place](BARS[bar])}</Caught></div></TooltipProvider>)) }
// 一格一個 React root:一格停不下來不會算到別格頭上。__title 回傳 [剛打開, 拖寬 180, 拖回來, 旁邊變高] 各自的樣子;拖回來的樣子與寬要跟剛打開一模一樣
// 同一張卡裡依尺寸改自己高的東西(圖表、自動長高的欄位):它在瀏覽器送尺寸通知的途中變高
const Grower = () => { const ref = React.useRef<HTMLDivElement>(null); React.useLayoutEffect(() => { const [body, poke] = Array.from(ref.current!.children) as HTMLElement[], ro = new ResizeObserver(() => { body.style.height = 20 + (poke.clientWidth % 50) + 'px' }); ro.observe(poke); return () => ro.disconnect() }, []); return <div ref={ref}><div /><div data-poke style={{ width: 10, height: 4 }} /></div> }
const errors: string[] = []
window.addEventListener('error', (e) => errors.push(String(e.message)))
const PLACES: any = { '直排靠左': 'flex flex-col items-start', '直排靠左包四層': 'flex flex-col items-start', '依內容寬的卡片': 'w-fit max-w-full', '橫排裡': 'flex', '一般': '', '兩欄照內容分': 'grid grid-cols-[auto_auto]', '撐開裡靠左': 'flex', '有內距的卡片': 'w-fit max-w-full border border-border p-4' }
const ICONS = ['指派', '移動', '封存', '下載報表', '複製連結'], own = document.body.appendChild(document.createElement('div'))
w.__title = async ({ place, kind, count, floor, width, two, wide }: any) => {
  const el = own.appendChild(document.createElement('div')), r = createRoot(el), looks: string[] = [], shapes: string[] = []
  const read = async () => {
    // 最多等 30 格讓它停(連著 3 格沒動);還在動 = 停不下來
    let moved = 0; const mo = new MutationObserver((list) => { moved += list.length }); mo.observe(el, { subtree: true, childList: true, attributes: true })
    await new Promise((next) => requestAnimationFrame(next))
    for (let tries = 0; tries < 10; tries++) { moved = 0; for (let i = 0; i < 3; i++) await new Promise((next) => requestAnimationFrame(next)); if (!moved) break }
    mo.disconnect()
    const error = el.querySelector('[data-caught]')?.textContent, seen = [...el.querySelectorAll('[data-toolbar] button')].filter((b) => b.getClientRects().length && getComputedStyle(b).visibility === 'visible')
    looks.push(error ? '丟錯:' + error.slice(0, 40) : !seen.length ? '整塊不見' : moved ? '停不下來,一直在換' : new Set(seen.map((b) => Math.round(b.getBoundingClientRect().top))).size > 1 ? '折成兩行' : '')
    const box = (x?: Element | null) => Math.round(x?.getBoundingClientRect().width ?? 0), bars = [...el.querySelectorAll('[data-toolbar]')]
    shapes.push(seen.map((b) => b.textContent?.trim() || '圖示').join('、') + ' 工具列 ' + bars.map(box).join('、') + 'px 整排 ' + box(bars[0]?.parentElement) + 'px')
  }
  const bar = (labels: string[], name: string) => <Toolbar aria-label={name}>{labels.map((label, i) => <ToolbarItem key={label} priority={9 - i} fallback="iconOnly" menuItem={<DropdownMenuItem>{label}</DropdownMenuItem>}>{({ iconOnly, itemProps }: any) => <Button {...itemProps} variant="tertiary" size="sm" startIcon={Settings} iconOnly={iconOnly} aria-label={iconOnly ? label : undefined}>{iconOnly ? null : label}</Button>}</ToolbarItem>)}</Toolbar>
  const row = <div className="flex items-center gap-2"><span className="flex-1 truncate" style={{ minWidth: floor }}>供應商對帳與付款排程總表</span>{kind === '批次' ? <BulkActionBar selection={['a', 'b']} onClearSelection={noop} actions={<>{ICONS.slice(0, count).map((label) => <Button key={label} variant="tertiary" startIcon={Settings}>{label}</Button>)}</>} /> : bar(ICONS.slice(0, count), '動作')}{two ? bar(ICONS.slice(3), '更多動作') : null}</div>
  el.style.width = width + 'px'
  const show = (key: string) => flushSync(() => r.render(<TooltipProvider key={key}><Caught><div className={PLACES[place]}>{place === '直排靠左包四層' ? <div><div><div><div>{row}</div></div></div></div> : place === '橫排裡' ? <div>{row}</div> : place === '撐開裡靠左' ? <div className="flex flex-1 flex-col items-start">{row}</div> : row}{place === '兩欄照內容分' ? <span className="min-w-0 truncate">供應商對帳與付款排程總表供應商對帳與付款排程總表</span> : null}<Grower /></div></Caught></TooltipProvider>))
  try { show('窄的打開') } catch (e: any) { looks.push('丟錯:' + String(e.message).slice(0, 40)) }
  await read(); el.style.width = width + 180 + 'px'; await read(); el.style.width = width + 'px'; await read()
  // 跟別的欄照內容分寬的不判拖回來:外面變窄時先讓的是旁邊那一欄,這一排沒有凸出去,沒有東西叫它重量(還沒修)
  if (place !== '兩欄照內容分' && !looks[2] && shapes[2] !== shapes[0]) looks[2] = '跟剛打開不同(' + shapes[0] + ' → ' + shapes[2] + ')'
  const poke = el.querySelector<HTMLElement>('[data-poke]')
  errors.length = 0
  for (let i = 1; poke && i < 4; i++) { poke.style.width = 10 + i * 7 + 'px'; await new Promise((next) => requestAnimationFrame(next)) }
  await read(); if (errors.length) looks[3] = '頁面丟錯:' + errors[0]
  if (wide) {
    // 一開始外面還有空,一格一格拖窄到同一個寬:也要跟直接在這個寬打開一樣
    el.style.width = width + 180 + 'px'; show('寬的打開'); await read()
    // 上面窄的打開、拖到這麼寬(shapes[1]):也要跟直接在這個寬打開一樣
    if (shapes[shapes.length - 1] !== shapes[1]) looks[5] = '跟直接打開不同(' + shapes[shapes.length - 1] + ' → ' + shapes[1] + ')'
    for (let w = width + 180; w > width; w -= 23) { el.style.width = w + 'px'; await new Promise((next) => requestAnimationFrame(next)) }
    el.style.width = width + 'px'; await read()
    if (shapes[shapes.length - 1] !== shapes[0]) looks[4] = '跟直接打開不同(' + shapes[0] + ' → ' + shapes[shapes.length - 1] + ')'
  }
  r.unmount(); el.remove(); return looks.slice(0, 6)
}
// 標題旁邊放工具列:give = 對照,直接給工具列那麼寬
// 直排靠左用比下限短的標題:外層不設上限時,瀏覽器拿標題整句字的寬當那一排的最窄,字比下限長就會自己凸出去,跟工具列無關
const yieldRow = ({ width, bar, s, give }: any) => {
  if (give !== undefined) return <div className="flex" style={{ width: Math.max(0, give) }}>{BARS[bar]}</div>
  if (s.pages) return <div data-row className="flex items-center gap-2" style={{ width }}><Pagination total={200} defaultPageSize={20} showTotal pageSizeOptions={[20, 50]} aria-label="分頁" />{BARS[bar]}</div>
  const row = <div data-row data-snap={s.snap ? '' : undefined} className="flex items-center" style={{ gap: s.gap ?? 8, width: s.card || s.column ? undefined : width }}><span className="flex-1 truncate" style={{ minWidth: s.floor ?? 120 }}>{s.column && !s.long ? '九月出貨報表' : '供應商對帳與付款排程總表'}</span>{s.tag ? <span className="shrink-0" style={{ width: s.tag }}>進行中</span> : null}{BARS[bar]}{s.after ? <span className="shrink-0" style={{ width: s.after }}>後</span> : null}</div>
  return s.card || s.column ? <div style={{ width }}><div className={s.card ? 'w-fit max-w-full' : 'flex flex-col items-start'}>{row}</div></div> : row
}
w.__yield = (cells: any[], fresh: boolean) => { if (fresh) n++; try { flushSync(() => root.render(<TooltipProvider key={n}><div data-case="beside" data-harness-ready>{cells.map((c, i) => <div key={i} data-cell><Caught key={n}>{yieldRow(c)}</Caught></div>)}</div></TooltipProvider>)) } catch (e: any) { return '丟錯:' + String(e.message).slice(0, 40) } }
w.__grid = (cols: string, bar: string, widths: number[]) => { n++; flushSync(() => root.render(<TooltipProvider key={n}><div data-case="beside" data-harness-ready>{widths.map((width) => <div key={width} data-cell style={{ width }}><Caught><div className="grid gap-2" style={{ gridTemplateColumns: cols }}><span className="truncate" style={{ minWidth: 80 }}>供應商對帳與付款排程</span>{BARS[bar]}</div></Caught></div>)}</div></TooltipProvider>)) }
// 內容最窄 1200、外框 700 可以捲:每一列都比外框寬,捲動時不該重量
w.__wide = () => { n++; flushSync(() => root.render(<TooltipProvider key={n}><div data-case="beside" data-harness-ready><div style={{ width: 700 }}><div data-scroll style={{ height: 300, overflow: 'auto' }}><div style={{ minWidth: 1200 }}>{Array.from({ length: 10 }, (_, k) => <div key={k} className="flex items-center gap-2" style={{ height: 60 }}><span className="flex-1 truncate" style={{ minWidth: 80 }}>供應商對帳與付款排程總表</span>{BARS.sm}</div>)}</div></div></div></div></TooltipProvider>)) }
w.__show = () => w.__beside([{ field: '標籤', bar: 'sm' }], 640, true)
w.__show()
`
/** 每個寬:整排不凸出、工具列一行;拖窄再拖寬也是。看得到幾顆跟剛打開比只看輸入框:標籤、多人欄位自己露幾個由它們的檢查守 */
const besideRow = { id: 'fields-beside', group: 'beside', show: 'beside', what: '標題列「標題 + 欄位 + 工具列」300–640px:整排不凸出、工具列一行、按鈕不被切,拖窄再拖寬也一樣(BL-1297)', run: async ({ page }) => {
  const { bad, cells } = await page.evaluate(async () => {
    const settle = async () => { for (let i = 0; i < 6; i++) await new Promise((next) => requestAnimationFrame(next)) }
    const list = ['標籤', '多人', '輸入框'].flatMap((field) => ['sm', 'md', '固定鈕', '群組'].map((bar) => ({ field, bar }))), bad = [], want = {}
    const read = () => [...document.querySelectorAll('[data-row]')].map((row) => {
      const edge = row.getBoundingClientRect(), buttons = [...row.querySelectorAll('[data-toolbar] button')].filter((el) => el.getClientRects().length && getComputedStyle(el).visibility === 'visible').map((el) => el.getBoundingClientRect())
      return { out: Math.round(Math.max(...[...row.children].map((el) => el.getBoundingClientRect().right), ...buttons.map((r) => r.right)) - edge.right), lines: new Set(buttons.map((r) => Math.round(r.top))).size, shown: buttons.length }
    })
    const widths = Array.from({ length: 18 }, (_, i) => 300 + i * 20), check = (at, width) => read().forEach((got, i) => {
      const { field, bar } = list[i], say = (what) => bad.push(`${field} + ${bar} ${width}px ${at}:${what}`)
      if (got.out > 1) say(`凸出 ${got.out}px`)
      if (got.lines !== 1) say(`按鈕排成 ${got.lines} 行`)
      if (at === '剛打開') (want[width] ??= [])[i] = got.shown
      else if (field === '輸入框' && got.shown !== want[width][i]) say(`看得到 ${got.shown} 顆,剛打開是 ${want[width][i]} 顆`)
    })
    for (const width of widths) { window.__beside(list, width, true); await settle(); check('剛打開', width) }
    for (const width of [...widths].reverse().concat(widths)) { window.__beside(list, width, false); await settle(); check('拖過來', width) }
    return { bad, cells: list.length * widths.length * 3 }
  })
  return [!bad.length, bad.length ? `${bad.length}/${cells} 格:${bad.slice(0, 4).join(';')}` : `${cells} 格都對`]
} }
/** 標題先縮到下限,按鈕才收:每個寬跟「直接給工具列 整排扣掉旁邊下限 那麼寬」一樣;拖過來、旁邊的東西中途變了也是(action-bar.spec.md 七「搜尋框 / 標題」) */
const yieldsRow = { id: 'title-yields', group: 'yield', show: 'beside', what: '標題列「標題 + 工具列」200–760px:放得下全部的字就全部有字,放不下時標題先縮到下限;拖寬拖窄、旁邊多一塊、換下限、換間距、跨斷點變成可折行也一樣', run: async ({ page }) => {
  let { bad, cells } = await page.evaluate(async () => {
    const settle = async () => { for (let i = 0; i < 6; i++) await new Promise((next) => requestAnimationFrame(next)) }
    const read = () => [...document.querySelectorAll('[data-cell]')].map((cell) => {
      const bar = cell.querySelector('[data-toolbar]')
      if (!bar) return { shown: '丟錯', title: 0, out: 0 }
      const title = bar.previousElementSibling && cell.querySelector('[data-row]')?.firstElementChild
      const shown = [...bar.querySelectorAll('button')].filter((el) => el.getClientRects().length && getComputedStyle(el).visibility === 'visible')
      return { shown: shown.map((el) => el.textContent.trim() || '圖').join('/'), title: title ? Math.round(title.getBoundingClientRect().width) : 0, out: title ? Math.round(Math.max(...[...bar.parentElement.children].map((el) => el.getBoundingClientRect().right)) - bar.parentElement.parentElement.getBoundingClientRect().left) : 0 }
    })
    const BARS = ['sm', '圖示', '固定鈕', '群組'], taken = (s) => (s.floor ?? 120) + (s.gap ?? 8) * (1 + (s.tag ? 1 : 0) + (s.after ? 1 : 0)) + (s.tag ?? 0) + (s.after ?? 0)
    const bad = [], widths = Array.from({ length: 15 }, (_, i) => 200 + i * 40)
    let cells = 0
    // [叫什麼, 一開始旁邊是什麼, 後來變成什麼]
    const CASES = [['標題', {}, {}], ['依內容寬的卡片', { card: true }, { card: true }], ['直排靠左', { column: true }, { column: true }], ['標題 + 標籤', { tag: 60 }, { tag: 60 }], ['多一塊', {}, { after: 60 }], ['少一塊', { after: 60 }, {}], ['標籤變寬', { tag: 40 }, { tag: 90 }], ['下限變小', { floor: 200 }, {}], ['間距變大', {}, { gap: 32 }]]
    for (const [name, from, to] of CASES) {
      const list = BARS.flatMap((bar) => widths.filter((width) => width >= taken(to) + (bar === '圖示' ? 60 : 130)).map((width) => ({ bar, width })))
      const put = async (s, by, fresh) => { window.__yield(list.map((c) => ({ ...c, width: Math.max(120, c.width + by), s })), fresh); await settle() }
      window.__yield(list.map((c) => ({ ...c, s: to, give: c.width - taken(to) })), true); await settle()
      const want = read()
      const check = (at) => read().forEach((got, i) => {
        cells++
        const { bar, width } = list[i], say = (what) => bad.push(`${name} + ${bar} ${width}px ${at}:${what}`)
        if (got.shown !== want[i].shown) say(`看得到 ${got.shown},應該 ${want[i].shown}`)
        else if (got.title < (to.floor ?? 120)) say(`標題 ${got.title}px,比下限窄`)
        if (got.out > width + 1) say(`凸出 ${got.out - width}px`)
      })
      if (from === to || JSON.stringify(from) === JSON.stringify(to)) { await put(to, 0, true); check('剛打開'); await put(to, 300, false); await put(to, -200, false); await put(to, 0, false); check('拖過來') }
      else { await put(from, 0, true); await put(to, 0, false); check('中途變了') }
    }
    return { bad, cells }
  })
  // 外層沒有上限(直排靠左)、標題的字比下限長:瀏覽器拿整句字當那一排的最窄,按鈕畫得太寬就把整排撐出去。放得下「整句字 + 最窄一顆」的寬都不該凸出(群組的代表鈕永遠不收、帶字 62px → 從 240px 起)
  const pushed = await page.evaluate(async () => {
    const list = ['sm', '圖示', '固定鈕', '群組'].flatMap((bar) => Array.from({ length: 12 }, (_, i) => ({ bar, width: (bar === '群組' ? 240 : 210) + i * 10, s: { column: true, long: true, floor: 80 } })))
    const threw = window.__yield(list, true); for (let i = 0; i < 8; i++) await new Promise((next) => requestAnimationFrame(next))
    if (threw) return [`字比下限長:${threw}`]
    return [...document.querySelectorAll('[data-cell]')].map((cell, i) => { if (cell.querySelector('[data-caught]')) return `字比下限長 + ${list[i].bar} ${list[i].width}px:丟錯`; const over = Math.round(cell.querySelector('[data-row]').getBoundingClientRect().width - list[i].width); return over > 1 ? `字比下限長 + ${list[i].bar} ${list[i].width}px:整排凸出 ${over}px` : '' })
  })
  cells += pushed.length; bad.push(...pushed.filter(Boolean))
  // 旁邊是分頁列:它的最窄寬要收到底過才寫上去,拖到 170px 再拖回來要跟剛打開一樣
  const pages = await page.evaluate(async () => {
    const list = ['sm', '圖示'].flatMap((bar) => [240, 280, 320, 400, 480, 560, 640].map((width) => ({ bar, width, s: { pages: true } })))
    const put = async (to, fresh) => { window.__yield(list.map((c) => ({ ...c, width: to(c.width) })), fresh); for (let i = 0; i < 12; i++) await new Promise((next) => requestAnimationFrame(next)) }
    const look = () => [...document.querySelectorAll('[data-row]')].map((row) => [...row.querySelectorAll('button')].filter((el) => el.getClientRects().length && getComputedStyle(el).visibility === 'visible').map((el) => el.textContent.trim() || '圖').join('/') + ' ' + [...row.children].map((el) => Math.round(el.getBoundingClientRect().width)).join('+'))
    await put((w) => w, true); const want = look()
    await put((w) => w + 300, false); await put(() => 170, false); await put((w) => w, false); const got = look()
    return list.map(({ bar, width }, i) => got[i] === want[i] ? '' : `分頁列 + ${bar} ${width}px:拖回來 ${got[i]},剛打開 ${want[i]}`)
  })
  cells += pages.length; bad.push(...pages.filter(Boolean))
  // 那一排在窄視窗可折行、寬視窗不折行,自己的寬不變:拉視窗跟在那個視窗剛打開一樣
  const { width: viewW, height } = page.viewportSize() ?? { width: 1280, height: 720 }, view = (width) => page.setViewportSize({ width, height })
  await page.addStyleTag({ content: '@media (max-width: 899px) { [data-snap] { flex-wrap: wrap } }' })
  const shown = (fresh) => page.evaluate(async (fresh) => {
    if (fresh) window.__yield(['sm', '圖示'].flatMap((bar) => [360, 440, 520, 600].map((width) => ({ bar, width, s: { snap: true } }))), true)
    for (let i = 0; i < 12; i++) await new Promise((next) => requestAnimationFrame(next))
    return [...document.querySelectorAll('[data-cell] [data-toolbar]')].map((bar) => [...bar.querySelectorAll('button')].filter((el) => el.getClientRects().length && getComputedStyle(el).visibility === 'visible').map((el) => el.textContent.trim() || '圖').join('/'))
  }, fresh)
  for (const [from, to] of [[700, 1100], [1100, 700]]) {
    await view(from); await shown(true); await view(to)
    const got = await shown(false), want = await shown(true)
    got.forEach((is, i) => { cells++; if (is !== want[i]) bad.push(`視窗 ${from} → ${to} 第 ${i + 1} 格:看得到 ${is},剛打開是 ${want[i]}`) })
  }
  await view(viewW)
  return [!bad.length, bad.length ? `${bad.length}/${cells} 格:${bad.slice(0, 4).join(';')}` : `${cells} 格都對`]
} }
/** 工具列自己一排、批次操作列(同一支 Toolbar,不折行):寬夠全部看得到,窄了照順序收 */
const aloneRow = { id: 'bars-alone', group: 'beside', show: 'beside', what: '工具列自己一排、批次操作列:寬夠全部看得到,窄了照順序收成「⋯」,不凸出、不折行', run: async ({ page }) => {
  const seen = await page.evaluate(async () => {
    const out = []
    for (const [bar, all, widths] of [['sm', 3, [400, 160, 100]], ['批次', 5, [700, 420, 260]]]) for (const width of widths) {
      window.__beside([{ bar }], width, true)
      for (let i = 0; i < 6; i++) await new Promise((next) => requestAnimationFrame(next))
      const row = document.querySelector('[data-row]'), shown = [...row.querySelectorAll('button')].filter((el) => el.getClientRects().length && getComputedStyle(el).visibility === 'visible').map((el) => el.getBoundingClientRect())
      const over = Math.round(Math.max(...shown.map((r) => r.right)) - row.getBoundingClientRect().right), full = width === widths[0]
      out.push({ at: `${bar} ${width}px ${shown.length} 顆${over > 1 ? `、凸出 ${over}px` : ''}`, ok: over <= 1 && new Set(shown.map((r) => Math.round(r.top))).size === 1 && (full ? shown.length === all : shown.length <= all) })
    }
    return out
  })
  return [seen.every(({ ok }) => ok), seen.map(({ at }) => at).join('、')]
} }
/** 工具列的寬由內容決定時(`flex-none`、直排靠左、批次操作列放在橫排裡):畫得出來、不丟錯,寬夠就全部看得到。會收的一顆也沒有、只有固定鈕的也算 */
const hugRow = { id: 'hug-places', group: 'beside', show: 'beside', what: '寬由內容決定的地方(橫排寫 flex-none、直排靠左、批次操作列放在橫排裡)放工具列,只有固定鈕的也算:不丟錯,700px 時按鈕全部看得到', run: async ({ page }) => {
  const { bad, cells } = await page.evaluate(async () => {
    const bad = [], all = { 一顆: 1, 固定鈕加一顆: 2, 五顆固定鈕: 5, 批次一顆: 2, sm: 3, 固定鈕: 4, 群組: 4 }
    let cells = 0
    for (const place of ['橫排', '橫排 flex-none', '直排靠左']) for (const bar of Object.keys(all)) for (const width of [700, 360, 180]) {
      cells++
      let thrown = ''
      try { window.__hug(place, bar, width) } catch (e) { thrown = String(e.message) }
      for (let i = 0; i < 6; i++) await new Promise((next) => requestAnimationFrame(next))
      const error = thrown || document.querySelector('[data-caught]')?.textContent, seen = [...document.querySelectorAll('[data-toolbar] button')].filter((el) => el.getClientRects().length && getComputedStyle(el).visibility === 'visible').length
      if (error) bad.push(`${place} ${bar} ${width}px:${error.slice(0, 60)}`)
      else if (width === 700 ? seen !== all[bar] : seen === 0) bad.push(`${place} ${bar} ${width}px:看得到 ${seen} 顆`)
    }
    return { bad, cells }
  })
  return [!bad.length, bad.length ? `${bad.length}/${cells} 格:${bad.slice(0, 3).join(';')}` : `${cells} 格都對`]
} }
/** 直接放在格線欄裡:算欄寬時百分比當 0,最窄寬寫成 min(100%, …) 等於沒寫 */
const gridRow = { id: 'grid-columns', group: 'grid', show: 'beside', what: '工具列直接放在格線的一欄、旁邊是長標題,外層 120–400px:分得到收到底的寬,按鈕照樣收,不凸出', run: async ({ page }) => {
  const { bad, cells } = await page.evaluate(async () => {
    const widths = Array.from({ length: 29 }, (_, i) => 120 + i * 10), bad = []; let cells = 0
    for (const cols of ['auto auto', 'auto 1fr', '1fr auto', '1fr 1fr']) for (const bar of ['sm', 'md', '圖示']) {
      window.__grid(cols, bar, widths); for (let i = 0; i < 6; i++) await new Promise((next) => requestAnimationFrame(next))
      for (const [i, cell] of [...document.querySelectorAll('[data-cell]')].entries()) {
        cells++
        const seen = [...cell.querySelectorAll('[data-toolbar] button')].filter((b) => b.getClientRects().length && getComputedStyle(b).visibility === 'visible'), over = Math.round(Math.max(0, ...seen.map((b) => b.getBoundingClientRect().right)) - cell.getBoundingClientRect().right)
        if (!seen.length || over > 1) bad.push(`${cols} + ${bar} ${widths[i]}px:${seen.length ? `凸出 ${over}px` : '一顆都看不到'}`)
      }
    }
    // 產品用 class 寫了自己的最窄寬(240px):照它的
    window.__grid('auto 1fr', '自己寫最窄', [340, 380]); for (let i = 0; i < 6; i++) await new Promise((next) => requestAnimationFrame(next))
    for (const bar of document.querySelectorAll('[data-toolbar]')) { cells++; const w = Math.round(bar.getBoundingClientRect().width); if (w < 240) bad.push(`產品自己寫最窄 240px:剩 ${w}px`) }
    return { bad, cells }
  })
  return [!bad.length, bad.length ? `${bad.length}/${cells} 格:${bad.slice(0, 4).join(';')}` : `${cells} 格都對`]
} }
/** 整排被「按鈕 + 標題下限」撐住時,分到的寬跟此刻畫的是圖示還是字有關:照它換樣子就兩種來回換、停不下來(React #185,整塊消失) */
const loopRow = { id: 'hug-title', group: 'beside', show: 'beside', what: '寬由內容決定的標題列(直排靠左、依內容寬的卡片)× 三顆、五顆按鈕 × 標題下限 80 / 120 / 160 × 外層 100–560px,加上兩條工具列並排、外層再包四層、橫排裡再包一層、跟別的欄照內容分寬、撐開的一格裡靠左、有內距的卡片、批次操作列:打開、拖寬、拖回來都不丟錯、不來回換,一條的打開時排成一行,拖回來跟剛打開一模一樣(跟別的欄照內容分寬的不判),一開始外面有空、一格一格拖窄的,跟窄的打開再拖寬的也一樣(撐開的一格裡靠左、有內距的卡片、直排靠左的批次操作列);同一張卡裡的東西變高時頁面不丟錯', run: async ({ page }) => {
  const { bad, cells } = await page.evaluate(async () => {
    const list = ['直排靠左', '依內容寬的卡片'].flatMap((place) => [3, 5].flatMap((count) => [80, 120, 160].flatMap((floor) => Array.from({ length: 47 }, (_, i) => ({ place, count, floor, width: 100 + i * 10 }))))).concat(Array.from({ length: 17 }, (_, i) => ({ place: '直排靠左', count: 3, floor: 100, width: 100 + i * 10, two: true })), [80, 120].flatMap((floor) => Array.from({ length: 47 }, (_, i) => ({ place: '直排靠左包四層', count: 5, floor, width: 100 + i * 10 }))), [['橫排裡', '工具列', 5], ['兩欄照內容分', '工具列', 5], ['直排靠左', '批次', 4], ['橫排裡', '批次', 4], ['一般', '批次', 4]].flatMap(([place, kind, count]) => Array.from({ length: 47 }, (_, i) => ({ place, kind, count, floor: 120, width: 100 + i * 10 }))), ['撐開裡靠左', '有內距的卡片'].flatMap((place) => [1, 3].flatMap((count) => Array.from({ length: 47 }, (_, i) => ({ place, count, floor: 160, width: 100 + i * 10, wide: true })))), Array.from({ length: 47 }, (_, i) => ({ place: '直排靠左', kind: '批次', count: 2, floor: 80, width: 100 + i * 10, wide: true }))), bad = []
    for (let from = 0; from < list.length; from += 94) {
      const some = list.slice(from, from + 94), looks = await Promise.all(some.map((c) => window.__title(c)))
      looks.forEach((all, i) => { const { place, kind = '工具列', count, floor, width, two } = some[i], n = all.findIndex((look, at) => look && ((at === 0 && !two) || look !== '折成兩行')); if (n >= 0) bad.push(`${place} ${kind}${two ? ' 兩條並排' : ''} ${count} 顆 標題下限 ${floor} 外層 ${width}px ${['打開', '拖寬', '拖回來', '旁邊變高', '先寬後窄', '先窄後寬'][n] ?? ''}:${all[n]}`) })
      if (bad.length) break // 有錯就夠判了;弄壞對照每格都爆堆疊,全跑完要好幾分鐘
    }
    return { bad, cells: list.length * 4 }
  })
  return [!bad.length, bad.length ? `${bad.length} 格:${bad.slice(0, 4).join(';')}` : `${cells} 格都對`]
} }
/** 內容比外框寬、捲得動的地方:每條工具列都比外框寬,那是內容自己指定的。捲動時不重量 */
const scrollRow = { id: 'hug-scroll', group: 'beside', show: 'beside', what: '內容最窄 1200、外框 700 可以捲,裡面 10 列「標題 + 工具列」:往下捲、往右捲各 30 格,一次都不重量', run: async ({ page }) => {
  await page.evaluate(async () => { window.__wide(); for (let i = 0; i < 12; i++) await new Promise((next) => requestAnimationFrame(next)) })
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Performance.enable')
  const layouts = async () => (await cdp.send('Performance.getMetrics')).metrics.find((m) => m.name === 'LayoutCount').value
  const before = await layouts()
  const moved = await page.evaluate(async () => { const el = document.querySelector('[data-scroll]'); for (const side of ['scrollTop', 'scrollLeft']) for (let i = 0; i < 30; i++) { el[side] += 15; await new Promise((next) => requestAnimationFrame(next)) } return [el.scrollTop, el.scrollLeft] })
  const count = await layouts() - before
  await cdp.detach()
  return [count === 0 && moved.every((n) => n > 200), `捲到 ${moved.join('、')},排版 ${count} 次`]
} }
const besideExit = await runSourceRows({ name: 'action-bar-toolbar', harness: BESIDE_HARNESS, rows: [besideRow, yieldsRow, aloneRow, hugRow, loopRow, gridRow, scrollRow], selftest: SELFTEST, lanes: TOOLBAR_LANES, shard: SHARD, secs: SOURCE_SECS, ahead: storyLoad, mutants: [
  { id: 'toolbar-width-zero', group: 'beside', what: '工具列最窄寫回 0(修前):欄位佔滿時分到 0 寬,按鈕一顆都不收', file: 'patterns/action-bar/toolbar.tsx', red: ['hug-title', 'fields-beside'], apply: (s) => replaceOnce(s, /cn\('flex-1', size === 'md' \? [^:]+ : '[^']+', className\)/, "cn('flex-1 min-w-0', className)") },
  { id: 'toolbar-width-one', group: 'beside', what: '工具列最窄只留一顆「⋯」(沒算進固定鈕、群組代表):有固定鈕、群組收合的還是折成兩三行', file: 'hooks/use-overflow-items.ts', red: ['fields-beside'], apply: (s) => replaceOnce(s, /Math\.min\(\.\.\.contentAt\.map\(/, 'Math.min(28, ...contentAt.map(') },
  { id: 'toolbar-remeasure-loop', group: 'beside', what: '最窄寬變了就一直重量、內距等觸發鈕放回去才量(修前):寬由內容決定時兩個數字來回跳,堆疊爆掉', file: 'hooks/use-overflow-items.ts', red: ['hug-title', 'hug-places'], apply: (s) => replaceOnce(replaceOnce(s, /return decideNow\(true\)/, 'return decideNow()'), /\+ edges\)\}px/, '+ axis.box(container) - contentW)}px') },
  { id: 'toolbar-width-content', group: 'beside', what: '工具列最窄寫成內容寬(min-w-min):欄位佔滿時最窄變成最寬的那一顆', file: 'patterns/action-bar/toolbar.tsx', red: ['hug-title', 'fields-beside'], apply: (s) => replaceOnce(s, /cn\('flex-1', size === 'md' \? [^:]+ : '[^']+', className\)/, "cn('flex-1 min-w-min', className)") },
  { id: 'toolbar-width-all', group: 'beside', what: '工具列最窄寫成全部攤開那麼寬(min-w-max):怎麼量都放得下,一顆都收不了', file: 'patterns/action-bar/toolbar.tsx', red: ['fields-beside', 'bars-alone'], apply: (s) => replaceOnce(s, /cn\('flex-1', size === 'md' \? [^:]+ : '[^']+', className\)/, "cn('flex-1 min-w-max', className)") },
  { id: 'toolbar-form-width', group: 'beside', what: '要換樣子前不另外量一次(修前):分到的寬跟此刻畫的是圖示還是字有關,跟別的欄照內容分寬時打開就折成兩行,或停不下來一直換', file: 'hooks/use-overflow-items.ts', red: ['hug-title'], apply: (s) => replaceOnce(s, /isToolbar\(container\) && !propped && !same\(k\)/, 'false') },
  { id: 'toolbar-outside-unwatched', group: 'beside', what: '不看再外面那幾層(修前):外面變窄時工具列和那一排的寬都不變,沒有人叫它重量,拖回來凸出去', file: 'hooks/use-overflow-items.ts', red: ['hug-title'], apply: (s) => replaceOnce(s, /\n {4}watchOutside\(\)\n/, '\n') },
  { id: 'toolbar-outside-resize', group: 'beside', what: '再外面那幾層也用 ResizeObserver 看:旁邊的東西變高時,瀏覽器那一輪送不完,往頁面丟錯', file: 'hooks/use-overflow-items.ts', red: ['hug-title'], apply: (s) => replaceOnce(s, /if \(container\.parentElement && isToolbar\(container\)\) ro\.observe\(container\.parentElement\)/, "if (container.hasAttribute('data-toolbar')) for (let el = container.parentElement; el; el = el.parentElement) ro.observe(el)") },
  { id: 'toolbar-outside-widen', group: 'beside', what: '只管變窄:外面變寬到不凸出了也不重量,收掉的那幾顆一直留在「⋯」裡', file: 'hooks/use-overflow-items.ts', red: ['hug-title'], apply: (s) => replaceOnce(s, / : !!last && last\.over > FIT_EPSILON_PX\)/, ' : false)') },
  { id: 'toolbar-outside-stop', group: 'beside', what: '看到還有空的那一層就停,它後來被擠到貼住也不往外看:再外面繼續變窄就沒有人叫', file: 'hooks/use-overflow-items.ts', red: ['hug-title'], apply: (s) => replaceOnce(s, / \|\| \(free && now >= -2\)\) watchOutside/, ') watchOutside') },
  { id: 'toolbar-outside-scroll', group: 'beside', what: '每一層都拿那一排來比(不是相鄰兩層),量過多少也不記:捲出去也算少一截,每捲一格就重量', file: 'hooks/use-overflow-items.ts', red: ['hug-scroll'], apply: (s) => replaceOnce(replaceOnce(replaceOnce(s, /io\.observe\(inner\)/, 'io.observe(container.parentElement!)'), /axis\.box\(inner\)/, 'axis.box(container.parentElement!)'), /again = !same && /, 'again = ') },
  { id: 'toolbar-squeezed-open', group: 'beside', what: '一打開就被標題擠到 0 寬時不量(修前):一顆都不收,整排按鈕凸出去', file: 'hooks/use-overflow-items.ts', red: ['hug-title'], apply: (s) => replaceOnce(s, /contentW <= 0 && \([^\n]+?\.length\)\)/, 'contentW <= 0)') },
  { id: 'toolbar-turns', group: 'beside', what: '同一格畫面裡換幾次都照舊兩個方向換(修前):兩條工具列並排,各自照對方此刻的樣子決定,停不下來', file: 'hooks/use-overflow-items.ts', red: ['hug-title'], apply: (s) => replaceOnce(s, /if \(turns\.current > 3\)/, 'if (false)') },
  { id: 'grid-no-floor', group: 'grid', what: '在格線裡照樣寫 min(100%, …)(修前):欄寬算成 0,五顆全攤開疊到外面', file: 'hooks/use-overflow-items.ts', red: ['grid-columns'], apply: (s) => replaceOnce(s, /    floorInGrid\(container\)\n/, '') },
  { id: 'grid-own-floor', group: 'grid', what: '產品用 class 寫的最窄寬也蓋過去(修前只認 style)', file: 'hooks/use-overflow-items.ts', red: ['grid-columns'], apply: (s) => replaceOnce(s, /  if \(!first\) return\n/, '') },
  { id: 'title-no-yield', group: 'yield', what: '不替按鈕留寬(修前):標題與工具列對半分,放得下也收', file: 'hooks/use-overflow-items.ts', red: ['title-yields'], apply: (s) => replaceOnce(s, /return beside\.floors\.size \? beside : null/, 'return null') },
  { id: 'title-yield-forgets-tag', group: 'yield', what: '只扣標題的下限,不扣旁邊不會縮的那一塊', file: 'hooks/use-overflow-items.ts', red: ['title-yields'], apply: (s) => replaceOnce(s, /if \(el\.getClientRects\(\)\.length\) beside\.px \+= axis\.outer\(el\) \+ beside\.gap/, 'void el') },
  { id: 'title-yield-deaf-row', group: 'yield', what: '同一排多了一塊、換了下限都不重量', file: 'hooks/use-overflow-items.ts', red: ['title-yields'], apply: (s) => replaceOnce(s, /if \(!beside\) return/, 'return') },
  { id: 'title-yield-deaf-gap', group: 'yield', what: '同一排換了間距不重量', file: 'hooks/use-overflow-items.ts', red: ['title-yields'], apply: (s) => replaceOnce(s, /watchSpacing\(beside \? \[container, beside\] : \[container\]/, 'watchSpacing([container]') },
  { id: 'title-yield-deaf-wrap', group: 'yield', what: '同一排跨斷點變成可折行(或換回來)不重量', file: 'hooks/use-overflow-items.ts', red: ['title-yields'], apply: (s) => replaceOnce(s, /!u\.beside !== !besideToolbar\(container, axis\) \|\| /, '') },
  { id: 'title-yield-late-row', group: 'yield', what: '整排的寬在按鈕攤開時讀:直排靠左被撐寬,按鈕折成兩三行', file: 'hooks/use-overflow-items.ts', red: ['title-yields'], apply: (s) => replaceOnce(s, /if \(beside\) rowW = axis\.content\(beside\.row\)/, 'void 0') },
  { id: 'title-yield-pages', group: 'yield', what: '旁邊是分頁列也替它留寬(修前):拖窄再拖回來跟剛打開不同', file: 'hooks/use-overflow-items.ts', red: ['title-yields'], apply: (s) => replaceOnce(s, /'\[data-toolbar\], \[data-pagination\]'/, "'[data-toolbar]'") },
  { id: 'title-yield-pushes', group: 'yield', what: '讓之前不問會不會把整排撐出去:外層沒有上限、標題字比下限長時,整排凸出去', file: 'hooks/use-overflow-items.ts', red: ['title-yields'], apply: (s) => replaceOnce(s, /if \(beside && k < order\.length && \(propped \|\| !same\(k\)\) && unfoldedRowW > rowW \+ FIT_EPSILON_PX\)/, 'if (false)') },
] })
if (besideExit || process.argv.includes('--source')) process.exit(besideExit)

const root = path.resolve(REPO, arg('static', 'storybook-static'))
// 建置存在、且不比被驗的原始碼舊:lib/launch-browser.mjs requireFreshStorybookBuild(全部瀏覽器閘同一份;2026-09-27,待辦總帳 C5)
requireFreshStorybookBuild(root, [
  'packages/design-system/src/stories-helpers/scene/data-toolbar.tsx',
  // 「收合」段量的是這兩個檔的產物
  'packages/design-system/src/hooks/use-overflow-items.ts',
  'packages/design-system/src/lib/layout-box.ts',
  'packages/design-system/src/patterns/action-bar/action-bar.stories.tsx',
  // 2026-12-19 BL-633:收合 / 收文字兩段的範例改用 Toolbar(觸發鈕、分隔線、data-toolbar-* 由它畫)
  'packages/design-system/src/patterns/action-bar/toolbar.tsx',
], { hint: '先 build storybook(或用 --static=<dir> 指定)' })
// 從本次獨佔的建置快照供檔(lib/a11y-static-server.mjs),不再讀活的 storybook-static —— 2026-09-24 別的 agent 同時 build-storybook 清空目錄,導致本機誤紅。
const server = await startA11yStaticServer({ rootDirectory: root, defaultFile: 'iframe.html' })
process.once('exit', (code) => { if (code && server.notFound.length) console.error('同源 404:', [...new Set(server.notFound)].join(', ')) })
// story 清單也讀同一份快照,不讀活目錄(否則清單與實際供檔可能來自兩份建置)
const index = JSON.parse(fs.readFileSync(path.join(server.snapshot?.dir ?? root, 'index.json'), 'utf8'))
// 上限的規格值(檔頭 (4)):action-bar.spec.md 七「搜尋框」表格「| 上限 = Npx」那一列。讀不到 = 儀器失效(不是通過)。
const SPEC_PATH = 'packages/design-system/src/patterns/action-bar/action-bar.spec.md'
const capRow = fs.readFileSync(path.join(REPO, SPEC_PATH), 'utf8').match(/^\| 上限 = (\d+)px/mu)
if (!capRow) {
  console.log(`✗ ${INSTRUMENT_FAIL_MARKER}:${SPEC_PATH} 七「搜尋框」找不到「| 上限 = Npx」那一列 —— 讀不到規格的上限值,不能驗 (4)(5)`)
  await server.stop()
  process.exit(1)
}
const CAP = Number(capRow[1])
// 對照組:每組 = 注入的樣式 + 它要讓哪一條紅(兩組各跑一輪,互不混在同一輪裡 —— 各自證明各自的判定會紅)
const SABOTAGES = [
  { name: '拿掉搜尋框下限', css: '[data-toolbar-search]{min-width:auto!important}', expect: '(1) 或 (2)' },
  { name: '上限改回 384', css: '[data-toolbar-search]{max-width:384px!important}', expect: '(4)' },
  // 2026-12-29 前的寫法:操作群外層不准縮 → 裡面的 Toolbar 永遠拿到全部攤開的寬,量不到不夠寬
  { name: '操作群外層不准縮', css: '[data-toolbar-actions]{flex-shrink:0!important}', expect: '(6)' },
  { name: '操作群折成兩行', css: '[data-toolbar-actions]{max-width:120px!important}[data-toolbar-actions]>[data-toolbar]{flex-wrap:wrap!important}', expect: '(6) 折行' },
]
// 四支消費 DataToolbar 的整頁示範(少一支 = 有人把示範改回手抄,閘要紅)
const WANT = [/agentpanel-展示--url-registry-demo$/u, /datatable-展示--with-bulk-actions$/u, /datatable-展示--roadmap-all-in-one$/u, /appshell-展示--primary-sidebar-with-tabs$/u]
const STORIES = WANT.map((re) => Object.values(index.entries).find((e) => e.type === 'story' && re.test(e.id))?.id)
// 500 = 桌機把視窗縮到最窄(Chrome 視窗最窄 500);兩則會收的示範在這個寬度標準、寬鬆密度各量一格('lg:500')
const WIDTHS = [320, 360, 400, 480, 500, 768]
// AppShell 的示範(2026-10-14 起):Main 有最小寬 600(app-shell.spec.md「版面規則」§1、§8),視窗比它窄時整個殼水平捲、工具列寬停在
// Main 最小寬 —— 320–768 這幾格量到的都是同一個寬,量不到想量的情況(D:30 清單 #108)。改取「Main 真的會變寬變窄」的視窗寬:
// 1024(Menu 收成細列、Main 守 600)、1280、1600(Menu 與詳情並排,Main 隨視窗變寬)。
const WIDTHS_FOR = (id) => (/appshell-展示--/u.test(id ?? '') ? [1024, 1280, 1600] : FOLDS(id) ? [...WIDTHS, 'lg:500'] : WIDTHS)
/** 次要操作要收進「⋯」的示範(操作群 = Toolbar + ToolbarItem)。最窄那格(320)與 360 兩格一定要量到「收了」 */
const FOLDS = (id) => /datatable-展示--(with-bulk-actions|roadmap-all-in-one)$/u.test(id ?? '')
// 頁面端(openStory 的 waitFor):**被量的東西**都在了 —— 搜尋框,以及它同一列的操作群裡至少一顆鈕(PROBE 量的就是這兩個)
const TOOLBAR_READY = () => Boolean(document.querySelector('[data-toolbar-search]')?.parentElement?.querySelector('[data-toolbar-actions]')?.lastElementChild)
// 頁面端(openStory 的 probe:最後一個靜止影格的同一個 task 裡執行;以原始碼序列化傳入,不得引用外部變數)
const PROBE = () => {
  const search = document.querySelector('[data-toolbar-search]')
  if (!search) return { missing: 'data-toolbar-search' }
  const toolbar = search.parentElement
  const actions = toolbar.querySelector('[data-toolbar-actions]')
  // 最後一顆 = 看得見的最後一顆按鈕(操作群包了 Toolbar 時,外層的直屬子項是整條、不是按鈕)
  const buttons = [...(actions?.querySelectorAll('button') ?? [])]
  const last = buttons.filter((b) => b.getClientRects().length).at(-1)
  if (!actions || !last) return { missing: 'data-toolbar-actions' }
  // (6) 看得見的東西有沒有凸出這一列、這一列有沒有被包進會左右捲的東西(包了的話列自己永遠「不溢出」)
  let scroller = null
  for (let e = toolbar; e && e !== document.body; e = e.parentElement) if (/auto|scroll/.test(getComputedStyle(e).overflowX) && e.scrollWidth > e.clientWidth + 1) { scroller = `${e.clientWidth}px 裝 ${e.scrollWidth}px`; break }
  const fold = { items: buttons.filter((b) => b.dataset.toolbarItem !== undefined).length, hidden: buttons.filter((b) => b.dataset.toolbarItem !== undefined && b.hidden).length,
    main: buttons.some((b) => b.dataset.toolbarItem === undefined && b.dataset.toolbarTrigger === undefined && b.textContent.trim() && b.getClientRects().length && b.scrollWidth <= b.clientWidth + 1),
    more: Boolean(actions.querySelector('[data-toolbar-trigger]')?.getClientRects().length), scroller, page: document.documentElement.scrollWidth - document.documentElement.clientWidth }
  const shown = buttons.filter((b) => b.getClientRects().length).map((b) => b.getBoundingClientRect())
  const mids = shown.map((b) => b.top + b.height / 2)
  fold.lines = Math.max(...mids) - Math.min(...mids) > 1 ? 2 : 1
  fold.apart = Math.min(...shown.map((b) => b.left)) - search.getBoundingClientRect().right
  // 收到底(主按鈕 + 「⋯」)還要多寬
  const kept = buttons.filter((b) => b.dataset.toolbarItem === undefined && b.getClientRects().length)
  fold.least = kept.reduce((sum, b) => sum + b.getBoundingClientRect().width, 0) + 8 * (kept.length - 1)
  const cs = getComputedStyle(toolbar)
  const T = toolbar.getBoundingClientRect(), A = actions.getBoundingClientRect(), L = last.getBoundingClientRect(), S = search.getBoundingClientRect()
  const padR = parseFloat(cs.paddingRight), padL = parseFloat(cs.paddingLeft), gap = parseFloat(cs.columnGap || cs.gap || '0')
  const minW = parseFloat(getComputedStyle(search).minWidth)
  const contentW = toolbar.clientWidth - padL - padR
  // 操作群要多寬:外層可以被壓得比裡面的按鈕窄(按鈕自己不縮),所以取「外層寬」與「第一顆左緣到最後一顆右緣」比較寬的那個
  const opsW = Math.max(A.width, L.right - A.left)
  return { clientW: toolbar.clientWidth, scrollW: toolbar.scrollWidth, contentW, searchW: Math.round(S.width), minW, opsW: Math.round(opsW), gap,
    fold, lastRight: Math.round(L.right * 10) / 10, contentRight: Math.round((T.right - padR) * 10) / 10, fits: contentW >= minW + gap + opsW - 0.5 }
}
// ── 「收合」段(檔頭 C1–C5)────────────────────────────────────────────────
const COLLAPSE_ID = Object.values(index.entries).find((e) => e.type === 'story' && /patterns-action-bar--collapse-measure-contract$/u.test(e.id))?.id
const COLLAPSE_SWEEP = { from: 760, to: 120 }
/** 量測容差(px):只吃次像素 */
const COLLAPSE_EPS = SUBPIXEL_TOLERANCE_PX
// 2026-12-19 BL-633:收合範例改用 DS 的 Toolbar(patterns/action-bar/toolbar.tsx),項目 / 觸發鈕 / 分隔線 / 旗標讀 Toolbar 自己蓋的 data-toolbar-*
const COLLAPSE_READY = () => Boolean(document.querySelector('[data-collapse-frame] [data-collapse-toolbar] [data-toolbar-item]'))
// 頁面端:把框寬改成 w、等兩個 rAF(hook 的 ResizeObserver 回呼在畫面前跑、flushSync 定案)
const SET_FRAME_WIDTH = async (w) => {
  document.querySelector('[data-collapse-frame]').style.width = `${w}px`
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
}
// 頁面端:量此刻的工具列(以原始碼序列化傳入,不得引用外部變數)
const PROBE_COLLAPSE = () => {
  const bar = document.querySelector('[data-collapse-frame] [data-collapse-toolbar]')
  if (!bar) return { missing: 'data-collapse-toolbar' }
  const cs = getComputedStyle(bar)
  const gap = parseFloat(cs.columnGap) || 0
  const outer = (el) => { const s = getComputedStyle(el); return el.getBoundingClientRect().width + (parseFloat(s.marginLeft) || 0) + (parseFloat(s.marginRight) || 0) }
  const shown = (el) => el.getClientRects().length > 0 && getComputedStyle(el).position !== 'absolute'
  // 看不見的(收起的項目 / 沒出的觸發鈕 / 藏起的分隔線)量自然寬:複製一份、拿掉 hidden、絕對定位看不見地放進同一個容器,量完即刪
  const natural = (el) => {
    const c = el.cloneNode(true); c.hidden = false; c.style.position = 'absolute'; c.style.visibility = 'hidden'
    bar.appendChild(c); const w = outer(c); c.remove(); return w
  }
  const contentW = bar.getBoundingClientRect().width - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0)
    - (parseFloat(cs.borderLeftWidth) || 0) - (parseFloat(cs.borderRightWidth) || 0)
  const kids = Array.from(bar.children).filter(shown)
  const used = kids.reduce((s, el) => s + outer(el), 0) + gap * Math.max(0, kids.length - 1)
  const items = Array.from(bar.querySelectorAll('[data-toolbar-item]')).map((el) => ({
    i: Number(el.dataset.toolbarItem), priority: Number(el.dataset.toolbarPriority), group: el.dataset.toolbarGroup,
    hidden: !shown(el), w: shown(el) ? outer(el) : natural(el),
  }))
  const pick = (sel, key) => Object.fromEntries(Array.from(bar.querySelectorAll(sel)).map((el) => [el.dataset[key], { shown: shown(el), w: shown(el) ? outer(el) : natural(el), pinned: el.hasAttribute('data-toolbar-pinned') }]))
  // 看得見的子項依序:分隔線(data-action-divider)= d、其餘(按鈕 / 觸發鈕)= b —— C6 孤立檢查用
  const seq = kids.map((el) => (el.hasAttribute('data-action-divider') ? 'd' : 'b')).join('')
  return { contentW, used, gap, items, seq, flag: bar.hasAttribute('data-toolbar-overflowing'), triggers: pick('[data-toolbar-trigger]', 'toolbarTrigger'), dividers: pick('[data-toolbar-divider]', 'toolbarDivider') }
}
/**
 * 群組代表(action-bar.spec.md 第七節第 2 條「保留最高頻的按鈕作為群組代表」;BL-040):有觸發鈕的群組裡 priority 最高的那一顆(同值取索引小的)。
 * 閘自己從產品給的 priority / 分群(Toolbar 寫在 data-toolbar-*)算,不讀 hook 的結果。
 */
function representativesOf(m) {
  const reps = new Set()
  for (const g of Object.keys(m.triggers)) {
    const best = m.items.filter((o) => o.group === g).sort((a, b) => b.priority - a.priority || a.i - b.i)[0]
    if (best) reps.add(best.i)
  }
  return reps
}
/** 一格量到的值 → C1–C7 的判定(現況與對照組共用) */
function judgeCollapse(m, eps = COLLAPSE_EPS) {
  const reps = representativesOf(m)
  const order = m.items.filter((o) => !reps.has(o.i)).sort((a, b) => a.priority - b.priority || b.i - a.i)
  const k = order.filter((o) => o.hidden).length
  const collapsedIn = (g) => order.filter((o) => o.hidden && o.group === g).length
  const shownTriggers = Object.entries(m.triggers).filter(([, t]) => t.shown).map(([g]) => g)
  // 會隨收合出現 / 消失的觸發鈕(常駐的一律在,不算)
  const dynTriggers = shownTriggers.filter((g) => !m.triggers[g].pinned)
  // 全部攤開的自然寬:此刻的寬 + 收起項目 − 看得見的(非常駐)觸發鈕 + 藏起的分隔線(各連一個欄距)
  let natural = m.used
  for (const o of order) if (o.hidden) natural += o.w + m.gap
  for (const g of dynTriggers) natural -= m.triggers[g].w + m.gap
  for (const d of Object.values(m.dividers)) if (!d.shown) natural += d.w + m.gap
  const allFit = natural <= m.contentW + eps
  // C4 的要害那一段:全部放得下,但連最先收的那一組的觸發鈕就放不下(修前「永遠扣觸發鈕寬」在這一段會收)
  const firstGroupTrigger = m.triggers[order[0]?.group]
  const tight = allFit && Boolean(firstGroupTrigger) && !firstGroupTrigger.pinned && natural + firstGroupTrigger.w + m.gap > m.contentW + eps
  let minimal = true
  if (k >= 1) {
    const last = order[k - 1]
    let need = last.w + m.gap
    if (m.triggers[last.group] && !m.triggers[last.group].pinned && collapsedIn(last.group) === 1) need -= m.triggers[last.group].w + m.gap
    if (!m.triggers[last.group] && m.dividers[last.group] && !m.dividers[last.group].shown) need += m.dividers[last.group].w + m.gap
    minimal = m.used + need > m.contentW + eps
  }
  const hiddenDividerGroups = Object.entries(m.dividers).filter(([, d]) => !d.shown).map(([g]) => g)
  // 能收的都收了還放不下 = 極窄極限(剩群組代表、觸發鈕與分隔線),C1 不判、另外計數印出;此時 hook 的旗標要是真的(C7)
  const exhausted = k === order.length && m.used > m.contentW + eps
  // 只剩代表的群組(有觸發鈕、非代表的全部收起)—— 覆蓋用
  const repOnlyGroups = Object.keys(m.triggers).filter((g) => order.some((o) => o.group === g) && order.filter((o) => o.group === g).every((o) => o.hidden))
  return {
    k, allFit, tight, natural, shownTriggers, dynTriggers, hiddenDividerGroups, exhausted, repOnlyGroups, flag: m.flag,
    noOverflow: m.used <= m.contentW + eps || exhausted, // C1
    prefixOk: order.every((o, n) => o.hidden === (n < k)), // C2
    triggerOk: Object.entries(m.triggers).every(([g, t]) => t.shown === (t.pinned || collapsedIn(g) > 0)), // C3(常駐觸發鈕一律在)
    allFitNoCollapse: !allFit || (k === 0 && dynTriggers.length === 0), // C4
    minimal, // C5
    repsShown: m.items.every((o) => !reps.has(o.i) || !o.hidden), // C6 群組代表不收
    notIsolated: !/db(?=d)/.test(m.seq), // C6 孤立檢查(action-bar.spec.md 第五節):沒有一顆按鈕左右兩側都是分隔線
    flagOk: m.flag ? (k === order.length && m.used > m.contentW - eps) : m.used <= m.contentW + eps, // C7 收完仍放不下 ⇔ 旗標
    detail: `內容寬 ${m.contentW.toFixed(2)} / 此刻 ${m.used.toFixed(2)} / 自然寬 ${natural.toFixed(2)} / 收起 ${k} 個 / 觸發鈕 [${shownTriggers.join(',')}] / 子項 ${m.seq}${m.flag ? ' / 收完仍放不下' : ''}`,
  }
}
// 對照組:攔 story 的程式(assets/*.js)改掉一處修正(壓縮後識別字會換名,屬性名留著)。改到 0 處 = 儀器失效
const COLLAPSE_GUARD = /([A-Za-z_$][\w$]*)\s*===\s*0\s*\|\|\s*([A-Za-z_$][\w$]*)\s*\+\s*([A-Za-z_$][\w$]*)\.triggerWidth\(\s*\1\s*\)/g
const COLLAPSE_PATCHES = [
  // 改成永遠把「收起 1 個時的觸發鈕寬」算進去 = 修前「全部放得下也照扣觸發鈕寬」
  { name: '收合:全部放得下也扣觸發鈕寬', where: 'decideCollapsedCount 的「k = 0 不算觸發鈕」守門', re: COLLAPSE_GUARD,
    replace: (_, k, content, input) => `${content}+${input}.triggerWidth(Math.max(${k},1))`, red: (c) => !c.allFitNoCollapse || !c.minimal, expect: 'C4 或 C5' },
  // BL-040 修正 ①:群組代表不進收起順序 —— 改掉 filter 讀的屬性 = 修前「代表也收得掉」
  { name: '收合:拿掉群組代表', where: 'useOverflowCollapse 的 groupRepresentative 過濾', re: /\.groupRepresentative\b/g,
    replace: () => '.__noGroupRepresentative', red: (c) => !c.repsShown || !c.notIsolated, expect: 'C6' },
  // BL-040 修正 ②:回傳「收完仍放不下」—— 改成永遠 false = 修前沒有這個訊號
  { name: '收合:旗標永遠為假', where: 'useOverflowCollapse 回傳的 overflowsAfterCollapse', re: /overflowsAfterCollapse:([A-Za-z_$][\w$]*)\.overflowsAfterCollapse/g,
    replace: () => 'overflowsAfterCollapse:!1', red: (c) => !c.flagOk, expect: 'C7' },
]
let collapsePatched = 0
const collapsePatchRoute = (patch) => {
  // 要一次改好幾處的(patch.parts):次數取最少的那一處,有一處沒改到就是 0
  const parts = patch.parts ?? [patch]
  const hits = parts.map(() => 0)
  return async (route) => {
    const res = await route.fetch()
    const body = await res.text()
    const next = parts.reduce((text, part, i) => text.replace(part.re, (...args) => { hits[i]++; return part.replace(...args) }), body)
    collapsePatched = Math.min(...hits)
    await route.fulfill({ response: res, body: next })
  }
}
const ASSET_JS = /\/assets\/.*\.js(?:\?.*)?$/u
/** 量「收合」一輪(patch = 對照組,COLLAPSE_PATCHES 其中一個;null = 現況);回傳每一格的判定,或 { instrument } */
async function measureCollapse(patch) {
  if (!COLLAPSE_ID) return { instrument: '建置裡找不到「收合量測:群組溢出」story(patterns-action-bar--collapse-measure-contract)' }
  collapsePatched = 0
  if (patch) await page.route(ASSET_JS, collapsePatchRoute(patch))
  try {
    await page.setViewportSize({ width: 1280, height: 900 })
    try {
      await openStory(page, `${server.origin}/iframe.html?id=${encodeURIComponent(COLLAPSE_ID)}&viewMode=story`, { waitFor: COLLAPSE_READY, settleFrames: 10, notFound: server.notFound })
    } catch (error) {
      if (!(error instanceof StoryRenderInstrumentError)) throw error
      return { instrument: `收合 story 開不起來:${error.message}` }
    }
    if (patch && collapsePatched === 0) return { instrument: `送到瀏覽器的程式裡找不到 ${patch.where}(改到 0 處)` }
    const cells = []
    for (let w = COLLAPSE_SWEEP.from; w >= COLLAPSE_SWEEP.to; w--) {
      await page.evaluate(SET_FRAME_WIDTH, w)
      const m = await page.evaluate(PROBE_COLLAPSE)
      if (m.missing) return { instrument: `框寬 ${w}px:${m.missing} 不見了` }
      cells.push({ w, ...judgeCollapse(m) })
    }
    return { cells }
  } finally {
    if (patch) await page.unroute(ASSET_JS).catch(() => {})
  }
}
// ── 「收合」C8:祖先縮放中掛載(BL-040 修正 ③;workspace 回報 C4b「對話框開啟縮放動畫時多收一顆」)──────────────────
// 框寬用 CSS 固定在 W、#storybook-root 套 scale(.95)(= Dialog / Popover 開場 zoom-in-95 的中段)後掛載,等工具列靜止再拿掉縮放 ——
// 拿掉縮放版面尺寸沒變,ResizeObserver 不叫,收幾顆是掛載當下決定的;同一個 W 不縮放掛載收幾顆,兩者必須相等。
// 每個門檻都量,不抽樣(0.1.0-beta.168 前上限 8 個、超過就隔一個量;實際有 9 個,只量到 5 個)。
// 取樣寬 = 掃描量到的每個門檻(k 變了的那一格)往上 0 / 2 / 4px(修前多收的範圍:門檻上方 0–6px,triage 實測)。
const SCALE_STYLE_ID = '__collapse-scale'
const SCALE_SAMPLES_PER_EDGE = [0, 2, 4]
// 掃描由寬到窄:這一格開始多收 → 上一格(較寬)是門檻
const collapseEdges = (cells) => cells.slice(1).flatMap((c, n) => (c.k > cells[n].k ? [cells[n].w] : []))
const scaleSampleWidths = (cells) => [...new Set(collapseEdges(cells).flatMap((w) => SCALE_SAMPLES_PER_EDGE.map((d) => w + d)))]
/** 沒有整組取樣到的門檻;有任何一個 = 有人把取樣縮小了,那幾個門檻壞掉也不會紅。 */
const unsampledEdges = (cells, widths) => collapseEdges(cells).filter((w) => !SCALE_SAMPLES_PER_EDGE.every((d) => widths.includes(w + d)))
/** 在 pg 上以框寬 w 掛載(scaled:掛載當下祖先縮放),回收起幾顆;開不起來回 { instrument } */
async function mountCollapsed(pg, w, scaled) {
  const inject = `<style>[data-collapse-frame]{width:${w}px!important}</style>${scaled ? `<style id="${SCALE_STYLE_ID}">#storybook-root{transform:scale(.95);transform-origin:0 0}</style>` : ''}`
  const html = /\/iframe\.html(?:\?.*)?$/u
  await pg.route(html, async (route) => {
    const res = await route.fetch()
    const body = await res.text()
    await route.fulfill({ response: res, body: body.replace('</head>', `${inject}</head>`) })
  })
  try {
    await openStory(pg, `${server.origin}/iframe.html?id=${encodeURIComponent(COLLAPSE_ID)}&viewMode=story`, { waitFor: COLLAPSE_READY, settleFrames: 10, notFound: server.notFound })
    if (scaled) {
      const had = await pg.evaluate(async (id) => {
        const el = document.getElementById(id)
        el?.remove()
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
        return Boolean(el)
      }, SCALE_STYLE_ID)
      if (!had) return { instrument: `框寬 ${w}px:頁面上找不到注入的縮放樣式(縮放沒套上 = 這一格沒在量縮放)` }
    }
    const m = await pg.evaluate(PROBE_COLLAPSE)
    if (m.missing) return { instrument: `框寬 ${w}px:${m.missing} 不見了` }
    return { k: m.items.filter((o) => o.hidden).length }
  } catch (error) {
    if (!(error instanceof StoryRenderInstrumentError)) throw error
    return { instrument: `縮放掛載 框寬 ${w}px 開不起來:${error.message}` }
  } finally {
    await pg.unroute(html).catch(() => {})
  }
}
/** C8 一輪:每個取樣寬「縮放中掛載」與「不縮放掛載」收起數;回 { rows: [{ w, plain, scaled }] } 或 { instrument } */
async function measureScaleMount(pg, widths) {
  const rows = []
  for (const w of widths) {
    const plain = await mountCollapsed(pg, w, false)
    if (plain.instrument) return plain
    const scaled = await mountCollapsed(pg, w, true)
    if (scaled.instrument) return scaled
    rows.push({ w, plain: plain.k, scaled: scaled.k })
  }
  return { rows }
}
// 對照組(--selftest):把 getComputedStyle 的 width 換成畫面上的寬(= 修前「getBoundingClientRect 的寬 + 版面的內距 / 欄距」混用)
const VISUAL_WIDTH_INIT = () => {
  const orig = window.getComputedStyle.bind(window)
  window.getComputedStyle = (el, pseudo) => {
    const cs = orig(el, pseudo)
    if (pseudo || !(el instanceof Element)) return cs
    return new Proxy(cs, {
      get(target, prop) {
        if (prop === 'width') return `${el.getBoundingClientRect().width}px`
        const v = Reflect.get(target, prop, target)
        return typeof v === 'function' ? v.bind(target) : v
      },
    })
  }
}
/** 覆蓋:四種狀態 + C4 的要害那一段都要量到(沒量到 ≠ 沒問題) */
function collapseCoverage(cells) {
  const missing = []
  if (!cells.some((c) => c.k === 0 && c.allFit)) missing.push('全部攤開')
  if (!cells.some((c) => c.k >= 1 && c.dynTriggers.length === 1)) missing.push('只有一組出觸發鈕')
  if (!cells.some((c) => c.dynTriggers.length >= 2)) missing.push('兩組以上出觸發鈕')
  if (!cells.some((c) => c.hiddenDividerGroups.length >= 1)) missing.push('單一按鈕的群組整組隱藏、分隔線一起藏')
  if (!cells.some((c) => c.tight)) missing.push('全部放得下、但連觸發鈕就放不下的那一段')
  // BL-040:群組收到只剩代表、能收的都收了仍放不下(旗標為真)
  if (!cells.some((c) => c.repOnlyGroups.length >= 1)) missing.push('群組收到只剩代表')
  if (!cells.some((c) => c.flag)) missing.push('能收的都收了仍放不下(overflowsAfterCollapse 為真)')
  return missing
}
const COLLAPSE_CHECKS = [['noOverflow', 'C1 列溢出'], ['prefixOk', 'C2 收起的不是 priority 排序的前 k 個(群組代表除外)'], ['triggerOk', 'C3 觸發鈕與「該組有沒有收 / 常駐」對不上'],
  ['allFitNoCollapse', 'C4 全部放得下卻收了 / 出了觸發鈕'], ['minimal', 'C5 放回最後收的那一個仍放得下(多收了)'],
  ['repsShown', 'C6 群組代表被收起(第七節第 2 條)'], ['notIsolated', 'C6 有一顆按鈕左右兩側都是分隔線(第五節孤立檢查)'],
  ['flagOk', 'C7 「能收的都收了仍放不下」旗標(overflowsAfterCollapse)與量到的不符']]

// ── 「收文字」段(檔頭 L1–L7、F1–F2;2026-12-01 BL-144)────────────────────────────
// test-only story「收合量測:末端溢出先收文字」:議題工具列,業務操作 data-label-item(priority / 能不能只剩圖示 / 原本的字寫在 data-label-*)、
// 工具操作 data-label-tool(不包 ToolbarItem = 不註冊給 hook)、末端「…」= Toolbar 自己接上的 data-toolbar-trigger、收完仍放不下 = data-toolbar-overflowing(2026-12-19 BL-633 改用 Toolbar)。
const LABEL_ID = Object.values(index.entries).find((e) => e.type === 'story' && /patterns-action-bar--label-collapse-measure-contract$/u.test(e.id))?.id
const LABEL_SWEEP = { from: 900, to: 120 }
const LABEL_READY = () => Boolean(document.querySelector('[data-label-frame] [data-label-toolbar] [data-label-item]'))
const SET_LABEL_FRAME_WIDTH = async (w) => {
  document.querySelector('[data-label-frame]').style.width = `${w}px`
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
}
// 頁面端:量此刻的工具列(以原始碼序列化傳入,不得引用外部變數)。每一顆:看不見 = hidden;看得見、沒有字 = icon;有字 = full
const PROBE_LABEL = () => {
  const bar = document.querySelector('[data-label-frame] [data-label-toolbar]')
  if (!bar) return { missing: 'data-label-toolbar' }
  const cs = getComputedStyle(bar)
  const gap = parseFloat(cs.columnGap) || 0
  const outer = (el) => { const s = getComputedStyle(el); return el.getBoundingClientRect().width + (parseFloat(s.marginLeft) || 0) + (parseFloat(s.marginRight) || 0) }
  const shown = (el) => el.getClientRects().length > 0 && getComputedStyle(el).position !== 'absolute'
  const barW = bar.getBoundingClientRect().width - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0)
    - (parseFloat(cs.borderLeftWidth) || 0) - (parseFloat(cs.borderRightWidth) || 0)
  // 工具列有最窄寬(收到底還留著的那幾顆):整排比上一層寬時,多出來的那一段要扣掉,才是真的留給它的寬
  const row = bar.parentElement, rs = getComputedStyle(row), mates = Array.from(row.children).filter(shown)
  const rowW = row.clientWidth - (parseFloat(rs.paddingLeft) || 0) - (parseFloat(rs.paddingRight) || 0)
  const contentW = barW - Math.max(0, mates.reduce((sum, el) => sum + outer(el), (parseFloat(rs.columnGap) || 0) * (mates.length - 1)) - rowW)
  const kids = Array.from(bar.children).filter(shown)
  const used = kids.reduce((s, el) => s + outer(el), 0) + gap * Math.max(0, kids.length - 1)
  const items = Array.from(bar.querySelectorAll('[data-label-item]')).map((el) => {
    const text = (el.textContent || '').trim()
    const vis = shown(el)
    return {
      i: Number(el.dataset.labelItem), priority: Number(el.dataset.labelPriority), fallback: el.hasAttribute('data-label-fallback'), label: el.dataset.labelText,
      state: !vis ? 'hidden' : text === '' ? 'icon' : 'full', w: vis ? outer(el) : null, text,
      // 只剩圖示時:讀屏名 = 原本的字、外面包了 Tooltip(Radix TooltipTrigger 在按鈕上寫 data-state)
      ariaLabel: el.getAttribute('aria-label'), tooltip: el.hasAttribute('data-state'),
    }
  })
  const one = (sel) => { const el = bar.querySelector(sel); return el ? { shown: shown(el), w: shown(el) ? outer(el) : 0, text: (el.textContent || '').trim() } : null }
  return { contentW, used, gap, items, trigger: one('[data-toolbar-trigger]'), tool: one('[data-label-tool]'), flag: bar.hasAttribute('data-toolbar-overflowing') }
}
/**
 * 收合的先後 —— 閘自己從 story 寫在 data-label-* 的 priority / 能不能只剩圖示照規格排(action-bar.spec.md 七「末端溢出第 3、4 條的量法」),不讀 hook 的結果:
 *   (a) 能只剩圖示的,收進「…」之前先收成圖示,收成圖示照 priority 小的先;
 *   (b) 每一顆能只剩圖示的都收成圖示之後,才把它們收進「…」(依 priority);
 *   (c) 不能只剩圖示的照 priority 收進「…」;同一個位置收成圖示先、priority 小的先、排在後面的先。
 */
function labelSteps(items) {
  const fb = items.filter((o) => o.fallback)
  const lastLabel = fb.length ? Math.max(...fb.map((o) => o.priority)) : -Infinity
  const steps = [
    ...fb.map((o) => ({ kind: 'label', i: o.i, at: o.priority, priority: o.priority })),
    ...items.map((o) => ({ kind: 'collapse', i: o.i, at: o.fallback ? Math.max(o.priority, lastLabel) : o.priority, priority: o.priority })),
  ]
  const rank = (s) => (s.kind === 'label' ? 0 : 1)
  return steps.sort((a, b) => a.at - b.at || rank(a) - rank(b) || a.priority - b.priority || b.i - a.i)
}
/** 一格量到的值 → L1–L7 的判定(現況與對照組共用);fullW / iconW = 掃描裡量到的兩種樣子的寬(連外距) */
function judgeLabel(m, steps, fullW, iconW, eps = COLLAPSE_EPS) {
  const want = new Map(m.items.map((o) => [o.i, 'full']))
  const same = () => m.items.every((o) => o.state === want.get(o.i))
  let k = same() ? 0 : -1
  for (let n = 0; n < steps.length && k < 0; n++) { want.set(steps[n].i, steps[n].kind === 'label' ? 'icon' : 'hidden'); if (same()) k = n + 1 }
  const hidden = m.items.filter((o) => o.state === 'hidden')
  const icons = m.items.filter((o) => o.state === 'icon')
  const fb = (i) => m.items.find((o) => o.i === i)?.fallback
  // 全部攤開、都有字時的自然寬:此刻的寬 + 只剩圖示的換回有字 + 收起的放回(有字,各連一個欄距)− 看得見的「…」
  let natural = m.used
  for (const o of icons) natural += (fullW.get(o.i) ?? NaN) - (iconW.get(o.i) ?? NaN)
  for (const o of hidden) natural += (fullW.get(o.i) ?? NaN) + m.gap
  if (m.trigger?.shown) natural -= m.trigger.w + m.gap
  const allFit = natural <= m.contentW + eps
  // 退回最後一步就放不下(不多收):收成圖示退回 = 多出「有字 − 只剩圖示」;收進「…」退回 = 多出它的寬(能只剩圖示的退回成圖示)、它是唯一收起的就少掉「…」
  let minimal = true
  if (k >= 1) {
    const s = steps[k - 1]
    let need = s.kind === 'label' ? (fullW.get(s.i) ?? NaN) - (iconW.get(s.i) ?? NaN) : ((fb(s.i) ? iconW.get(s.i) : fullW.get(s.i)) ?? NaN) + m.gap
    if (s.kind === 'collapse' && hidden.length === 1 && m.trigger?.shown) need -= m.trigger.w + m.gap
    minimal = m.used + need > m.contentW + eps
  }
  const exhausted = k === steps.length && m.used > m.contentW + eps
  return {
    k, allFit, exhausted, flag: m.flag, icons: icons.map((o) => o.i), hidden: hidden.map((o) => o.i),
    fbFull: m.items.filter((o) => o.fallback && o.state === 'full').length, fbIcon: m.items.filter((o) => o.fallback && o.state === 'icon').length,
    fbHidden: m.items.filter((o) => o.fallback && o.state === 'hidden').length, plainHidden: m.items.filter((o) => !o.fallback && o.state === 'hidden').length,
    noOverflow: m.used <= m.contentW + eps || exhausted, // L1
    prefixOk: k >= 0, // L2
    renderOk: icons.every((o) => o.fallback && o.ariaLabel === o.label && o.tooltip) && m.items.every((o) => o.state !== 'full' || o.text === o.label), // L3
    allFitNoCollapse: !allFit || (k === 0 && !m.trigger?.shown), // L4
    minimal, // L5
    triggerOk: Boolean(m.trigger) && m.trigger.shown === hidden.length > 0 && Boolean(m.tool?.shown) && m.tool.text === '', // L6(工具操作維持只剩圖示、一直在)
    flagOk: m.flag ? exhausted || (k === steps.length && m.used > m.contentW - eps) : m.used <= m.contentW + eps, // L7
    detail: `內容寬 ${m.contentW.toFixed(2)} / 此刻 ${m.used.toFixed(2)} / 自然寬 ${natural.toFixed(2)} / 做完 ${k} 步 / 只剩圖示 [${icons.map((o) => o.i).join(',')}] / 收起 [${hidden.map((o) => o.i).join(',')}]${m.flag ? ' / 收完仍放不下' : ''}`,
  }
}
const LABEL_CHECKS = [['noOverflow', 'L1 列溢出'], ['prefixOk', 'L2 收成圖示 / 收進「…」的不是規格順序的前 k 步'], ['renderOk', 'L3 只剩圖示的讀屏名不是原本的字或沒有 Tooltip / 有字的字不對'],
  ['allFitNoCollapse', 'L4 全部放得下卻收了'], ['minimal', 'L5 退回最後一步仍放得下(多收了)'], ['triggerOk', 'L6 「…」與「有沒有收起」對不上 / 工具操作不見或有了字'],
  ['flagOk', 'L7 「能收的都收了仍放不下」旗標與量到的不符']]
// 對照組:攔 story 的程式(assets/*.js)改掉一處(壓縮後識別字會換名,屬性名留著)。改到 0 處 = 儀器失效
const LABEL_PATCHES = [
  // 修前:沒有「先收成圖示」那一步,能只剩圖示的也直接收進「…」
  { name: '收文字:拿掉先收成圖示', where: 'registerItem 讀的 iconOnlyFallback', re: /([A-Za-z_$][\w$]*)\.iconOnlyFallback\?\?!1/g,
    replace: () => '!1', red: (c) => !c.prefixOk, expect: 'L2' },
  // 能只剩圖示的收進「…」不等全部收成圖示(照自己的 priority 排)
  { name: '收文字:收進「…」不等全部收成圖示', where: '收進觸發鈕那一步的排序位置(Math.max)', re: /key:([A-Za-z_$][\w$]*)\.form\?Math\.max\(\1\.r\.priority,[A-Za-z_$][\w$]*\):\1\.r\.priority/g,
    replace: (_, o) => `key:${o}.r.priority`, red: (c) => !c.prefixOk, expect: 'L2' },
  // 換樣子重掛之後不把焦點還給那一顆:hook 與按鈕自己(停用時外面多包一層提示也會重掛,2026-12-28 起自己接)各還一次,兩處都拿掉才會掉
  { name: '收文字:換樣子後不還焦點', where: 'registerItem 重掛後的 focus({ preventScroll }) 或按鈕自己接回焦點那一行', red: null, redFocus: true, expect: 'F1', parts: [
    { re: /!([A-Za-z_$][\w$]*)\.isConnected\)return;\1\.hidden\|\|\1\.focus\(\{preventScroll:!0\}\)/g, replace: (_, el) => `!${el}.isConnected)return;void 0` },
    { re: /([A-Za-z_$][\w$]*)\.current&&([A-Za-z_$][\w$]*)\.ownerDocument\.activeElement===\2\.ownerDocument\.body&&\2\.focus\(\{preventScroll:!0\}\)/g, replace: () => 'void 0' },
  ] },
]
/** 量「收文字」一輪(patch = 對照組;null = 現況):掃描 + 焦點;回 { cells, focus } 或 { instrument } */
async function measureLabel(patch) {
  if (!LABEL_ID) return { instrument: '建置裡找不到「收合量測:末端溢出先收文字」story(patterns-action-bar--label-collapse-measure-contract)' }
  collapsePatched = 0
  if (patch) await page.route(ASSET_JS, collapsePatchRoute(patch))
  try {
    await page.setViewportSize({ width: 1280, height: 900 })
    try {
      await openStory(page, `${server.origin}/iframe.html?id=${encodeURIComponent(LABEL_ID)}&viewMode=story`, { waitFor: LABEL_READY, settleFrames: 10, notFound: server.notFound })
    } catch (error) {
      if (!(error instanceof StoryRenderInstrumentError)) throw error
      return { instrument: `收文字 story 開不起來:${error.message}` }
    }
    if (patch && collapsePatched === 0) return { instrument: `送到瀏覽器的程式裡找不到 ${patch.where}(改到 0 處)` }
    const raw = []
    for (let w = LABEL_SWEEP.from; w >= LABEL_SWEEP.to; w--) {
      await page.evaluate(SET_LABEL_FRAME_WIDTH, w)
      const m = await page.evaluate(PROBE_LABEL)
      if (m.missing) return { instrument: `框寬 ${w}px:${m.missing} 不見了` }
      raw.push({ w, m })
    }
    // 兩種樣子的寬(連外距):掃描裡第一次看到它有字 / 只剩圖示時量的
    const fullW = new Map(), iconW = new Map()
    for (const { m } of raw) for (const o of m.items) {
      if (o.state === 'full' && !fullW.has(o.i)) fullW.set(o.i, o.w)
      if (o.state === 'icon' && !iconW.has(o.i)) iconW.set(o.i, o.w)
    }
    const steps = labelSteps(raw[0].m.items)
    const cells = raw.map(({ w, m }) => ({ w, ...judgeLabel(m, steps, fullW, iconW) }))
    // F1 / F2 焦點:第一顆要收成圖示的,在它有字的最窄一格握著焦點 → 縮到它只剩圖示的最寬一格 → 焦點仍在它身上、Tooltip 念原本的字 → 放寬回去焦點仍在
    const first = steps.find((s) => s.kind === 'label')
    const wFull = first && raw.filter(({ m }) => m.items.find((o) => o.i === first.i)?.state === 'full').at(-1)?.w
    const wIcon = first && raw.find(({ m }) => m.items.find((o) => o.i === first.i)?.state === 'icon')?.w
    let focus = null
    if (first && wFull && wIcon) {
      const sel = `[data-label-frame] [data-label-item="${first.i}"]`
      const where = (s) => {
        const a = document.activeElement
        const tip = document.querySelector('[role="tooltip"]')
        return { item: a?.closest('[data-label-item]') === a ? a.dataset.labelItem ?? null : null, onBody: a === document.body, text: (a?.textContent || '').trim(), tooltip: (tip?.textContent || '').trim(), sel: s }
      }
      await page.evaluate(SET_LABEL_FRAME_WIDTH, wFull)
      await page.evaluate((s) => document.querySelector(s)?.focus(), sel)
      await page.evaluate(SET_LABEL_FRAME_WIDTH, wIcon)
      await untilSettled(page)
      const toIcon = await page.evaluate(where, sel)
      await page.evaluate(SET_LABEL_FRAME_WIDTH, wFull)
      const back = await page.evaluate(where, sel)
      focus = { i: first.i, label: raw[0].m.items.find((o) => o.i === first.i)?.label, wFull, wIcon, toIcon, back }
    }
    return { cells, focus, fullW, iconW }
  } finally {
    if (patch) await page.unroute(ASSET_JS).catch(() => {})
  }
}
/** F1 焦點留在換樣子的那一顆(只剩圖示、放寬回去兩次都要);F2 只剩圖示時鍵盤焦點的 Tooltip 念原本的字 */
function judgeLabelFocus(f) {
  if (!f) return { f1: false, f2: false, detail: '掃描裡找不到「先有字、後只剩圖示」的那一顆(量不到焦點)' }
  const f1 = f.toIcon.item === String(f.i) && f.toIcon.text === '' && f.back.item === String(f.i) && f.back.text === f.label
  const f2 = f.toIcon.tooltip === f.label
  return { f1, f2, detail: `第 ${f.i} 顆「${f.label}」:${f.wFull}px 握焦點 → ${f.wIcon}px 焦點在 ${f.toIcon.item ?? (f.toIcon.onBody ? 'body' : '別處')}(字「${f.toIcon.text}」、Tooltip「${f.toIcon.tooltip}」)→ 回 ${f.wFull}px 焦點在 ${f.back.item ?? (f.back.onBody ? 'body' : '別處')}` }
}
/** 覆蓋:每一種狀態都要量到(沒量到 ≠ 沒問題) */
function labelCoverage(cells, focus) {
  const missing = []
  if (!cells.some((c) => c.k === 0 && c.allFit)) missing.push('全部攤開')
  if (!cells.some((c) => c.plainHidden >= 1 && c.fbIcon === 0 && c.fbHidden === 0)) missing.push('只收了不能只剩圖示的低頻項、能只剩圖示的都還有字')
  if (!cells.some((c) => c.fbIcon >= 1 && c.fbFull >= 1)) missing.push('一部分收成圖示、一部分還有字')
  if (!cells.some((c) => c.fbFull === 0 && c.fbHidden === 0 && c.fbIcon >= 2)) missing.push('能只剩圖示的全部只剩圖示、還沒收進「…」')
  if (!cells.some((c) => c.fbHidden >= 1)) missing.push('能只剩圖示的收進「…」')
  if (!cells.some((c) => c.flag)) missing.push('能收的都收了仍放不下(overflowsAfterCollapse 為真)')
  if (!focus) missing.push('焦點(掃描裡找不到先有字、後只剩圖示的那一顆)')
  return missing
}

// ── 「標題列」段(檔頭 T1–T8;2026-12-04 BL-183)──────────────────────────────────
// test-only story「收合量測:標題列」:同一個 TitleRow 每組按鈕(data-title-set)放一對框(data-title-frame="short" / "long"),頁首本身是 useOverflowCollapse 的容器,
// 標題 data-title-row-title(不註冊)、業務按鈕 data-title-row-item(priority / 能不能只剩圖示 / 原本的字寫在 data-title-row-*)、末端「…」data-title-row-trigger。
const TITLE_ID = Object.values(index.entries).find((e) => e.type === 'story' && /patterns-action-bar--title-row-measure-contract$/u.test(e.id))?.id
const TITLE_SWEEP = { from: 900, to: 200 }
const TITLE_READY = () => { const frames = document.querySelectorAll('[data-title-frame]'); return frames.length > 0 && Array.from(frames).every((f) => f.querySelector('[data-title-row-item]')) }
const SET_TITLE_FRAMES_WIDTH = async (w) => {
  for (const f of document.querySelectorAll('[data-title-frame]')) f.style.width = `${w}px`
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
}
// 頁面端:兩個框各量一次(以原始碼序列化傳入,不得引用外部變數)。按鈕的「不被擠時的寬」= 複製一份、絕對定位看不見地放進同一列量完即刪
const PROBE_TITLE = () => {
  const frames = {}
  for (const frame of document.querySelectorAll('[data-title-frame]')) {
    // 頁首(data-title-row)與「列」分開找:列 = 標題的父層 = ChromeHeader 放 children 的那一列(單列時就是頁首本身,帶分頁列時是第一列;
    // header-canonical.spec.md「Layer 3」contentRowRef,2026-12-06 BL-253)。旗標在頁首上
    const header = frame.querySelector('[data-title-row]')
    const title = header?.querySelector('[data-title-row-title]')
    const row = title?.parentElement
    const key = `${frame.dataset.titleSet}:${frame.dataset.titleFrame}`
    if (!header || !title || !row) return { missing: `${key} 框裡的 data-title-row / data-title-row-title` }
    const cs = getComputedStyle(row)
    const gap = parseFloat(cs.columnGap) || 0
    const outer = (el) => { const s = getComputedStyle(el); return el.getBoundingClientRect().width + (parseFloat(s.marginLeft) || 0) + (parseFloat(s.marginRight) || 0) }
    const shown = (el) => el.getClientRects().length > 0 && getComputedStyle(el).position !== 'absolute'
    const natural = (el) => {
      const c = el.cloneNode(true); c.hidden = false; c.style.position = 'absolute'; c.style.visibility = 'hidden'
      row.appendChild(c); const w = outer(c); c.remove(); return w
    }
    // loose 的實際值:量一個寬 = var(--layout-space-loose) 的元素(不拿標題的外距推 —— 那是被驗的東西本身)
    const ruler = document.createElement('div'); ruler.style.cssText = 'position:absolute;visibility:hidden;width:var(--layout-space-loose)'
    row.appendChild(ruler); const loose = ruler.getBoundingClientRect().width; ruler.remove()
    const contentW = row.getBoundingClientRect().width - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0)
      - (parseFloat(cs.borderLeftWidth) || 0) - (parseFloat(cs.borderRightWidth) || 0)
    const kids = Array.from(row.children).filter(shown)
    const used = kids.reduce((s, el) => s + outer(el), 0) + gap * Math.max(0, kids.length - 1)
    const ts = getComputedStyle(title)
    const T = title.getBoundingClientRect()
    const text = title.querySelector('span')
    const squished = []
    const items = Array.from(row.querySelectorAll('[data-title-row-item]')).map((el) => {
      const vis = shown(el)
      const label = (el.textContent || '').trim()
      const w = vis ? outer(el) : null
      const nat = vis ? natural(el) : null
      if (vis && w < nat - 0.5) squished.push(`${el.dataset.titleRowText} ${w.toFixed(1)} < ${nat.toFixed(1)}`)
      return {
        i: Number(el.dataset.titleRowItem), priority: Number(el.dataset.titleRowPriority), fallback: el.hasAttribute('data-title-row-fallback'), label: el.dataset.titleRowText,
        state: !vis ? 'hidden' : label === '' ? 'icon' : 'full', w, nat, text: label, ariaLabel: el.getAttribute('aria-label'), tooltip: el.hasAttribute('data-state'),
      }
    })
    const trig = row.querySelector('[data-title-row-trigger]')
    const trigShown = Boolean(trig) && shown(trig)
    if (trigShown) { const w = outer(trig), nat = natural(trig); if (w < nat - 0.5) squished.push(`「…」${w.toFixed(1)} < ${nat.toFixed(1)}`) }
    const first = kids.find((el) => el !== title)
    frames[key] = {
      contentW, used, gap, loose, items, squished, flag: header.hasAttribute('data-title-row-overflowing'),
      trigger: { exists: Boolean(trig), shown: trigShown, w: trigShown ? outer(trig) : 0 },
      title: { w: T.width, right: T.right, outer: outer(title), margins: (parseFloat(ts.marginLeft) || 0) + (parseFloat(ts.marginRight) || 0),
        truncated: Boolean(text) && text.scrollWidth > text.clientWidth },
      firstLeft: first ? first.getBoundingClientRect().left : null,
    }
  }
  return frames
}
/**
 * 一個框一格量到的值 → T2–T8(現況與對照組共用);T1(兩框同階)在 judgeTitlePair 比。
 * floor = 標題下限(開 story 時、對照組注入之前讀的 computed min-width —— 對照組拿掉下限後讀到的是 0,不能拿它當標準);
 * fullW / iconW = 掃描裡量到的兩種樣子不被擠時的寬(連外距)。
 * 「放不放得下」照規格的量法:標題以下限計(action-bar.spec.md 七「搜尋框 / 標題」:按鈕在第幾階只看頁首寬)。
 */
function judgeTitleFrame(f, steps, fullW, iconW, floor, eps = COLLAPSE_EPS) {
  const want = new Map(f.items.map((o) => [o.i, 'full']))
  const same = () => f.items.every((o) => o.state === want.get(o.i))
  let k = same() ? 0 : -1
  for (let n = 0; n < steps.length && k < 0; n++) { want.set(steps[n].i, steps[n].kind === 'label' ? 'icon' : 'hidden'); if (same()) k = n + 1 }
  const hidden = f.items.filter((o) => o.state === 'hidden')
  const icons = f.items.filter((o) => o.state === 'icon')
  const fb = (i) => f.items.find((o) => o.i === i)?.fallback
  // 標題以下限計的此刻寬:實際的寬 − 標題此刻的外寬 + (下限 + 標題外距)
  const usedAtFloor = f.used - f.title.outer + floor + f.title.margins
  let natural = usedAtFloor
  for (const o of icons) natural += (fullW.get(o.i) ?? NaN) - (iconW.get(o.i) ?? NaN)
  for (const o of hidden) natural += (fullW.get(o.i) ?? NaN) + f.gap
  if (f.trigger.shown) natural -= f.trigger.w + f.gap
  const allFit = natural <= f.contentW + eps
  let minimal = true
  if (k >= 1) {
    const s = steps[k - 1]
    let need = s.kind === 'label' ? (fullW.get(s.i) ?? NaN) - (iconW.get(s.i) ?? NaN) : ((fb(s.i) ? iconW.get(s.i) : fullW.get(s.i)) ?? NaN) + f.gap
    if (s.kind === 'collapse' && hidden.length === 1 && f.trigger.shown) need -= f.trigger.w + f.gap
    minimal = usedAtFloor + need > f.contentW + eps
  }
  const exhausted = k === steps.length && usedAtFloor > f.contentW + eps
  return {
    k, allFit, exhausted, flag: f.flag, truncated: f.title.truncated, titleW: f.title.w, atFloor: Math.abs(f.title.w - floor) <= eps,
    states: f.items.map((o) => o.state).join(','), trigger: f.trigger.shown,
    fbFull: f.items.filter((o) => o.fallback && o.state === 'full').length, fbIcon: icons.filter((o) => o.fallback).length,
    fbHidden: hidden.filter((o) => o.fallback).length, plainHidden: hidden.filter((o) => !o.fallback).length,
    floorHeld: Number.isFinite(floor) && floor > 0 && f.title.w >= floor - eps, // T2
    edgeOk: f.firstLeft !== null && Math.abs(f.firstLeft - f.loose - f.title.right) <= 1, // T3
    noOverflow: f.used <= f.contentW + eps || exhausted, // T4
    notSquished: f.squished.length === 0, // T5
    prefixOk: k >= 0, allFitNoCollapse: !allFit || (k === 0 && !f.trigger.shown), minimal, // T6
    renderOk: icons.every((o) => o.fallback && o.ariaLabel === o.label && o.tooltip) && f.items.every((o) => o.state !== 'full' || o.text === o.label)
      && f.trigger.exists && f.trigger.shown === hidden.length > 0, // T7
    flagOk: f.flag ? k === steps.length && usedAtFloor > f.contentW - eps : usedAtFloor <= f.contentW + eps, // T8
    detail: `內容寬 ${f.contentW.toFixed(2)} / 標題 ${f.title.w.toFixed(2)}(下限 ${floor})${f.title.truncated ? ' 截斷' : ''} / 標題右緣到按鈕 ${f.firstLeft === null ? '—' : (f.firstLeft - f.title.right).toFixed(2)}(loose ${f.loose}) / 做完 ${k} 步 / [${f.items.map((o) => o.state).join(',')}]${f.trigger.shown ? ' + …' : ''}${f.squished.length ? ` / 被擠:${f.squished.join('、')}` : ''}${f.flag ? ' / 收完仍放不下' : ''}`,
  }
}
/** 一組按鈕的一格(短 / 長標題兩個框同寬)→ 各框 T2–T8 + T1 兩框同階 */
function judgeTitlePair(set, short, long, steps, fullW, iconW, floor) {
  const s = judgeTitleFrame(short, steps, fullW, iconW, floor)
  const l = judgeTitleFrame(long, steps, fullW, iconW, floor)
  return { set, short: s, long: l, sameStage: s.states === l.states && s.trigger === l.trigger } // T1
}
const TITLE_CHECKS = [['floorHeld', 'T2 標題比下限窄'], ['edgeOk', 'T3 標題右緣 ≠ 第一顆看得見的按鈕左緣 − loose(提早截斷 / 沒拿到剩下的寬)'], ['noOverflow', 'T4 列溢出'],
  ['notSquished', 'T5 按鈕被擠(比它不被擠時窄)'], ['prefixOk', 'T6 收成圖示 / 收進「…」的不是規格順序的前 k 步'], ['allFitNoCollapse', 'T6 標題以下限計放得下卻收了'],
  ['minimal', 'T6 退回最後一步仍放得下(多收了 / 放寬變不回去)'], ['renderOk', 'T7 只剩圖示的讀屏名不是原本的字或沒有 Tooltip /「…」與有沒有收起對不上'],
  ['flagOk', 'T8 「能收的都收了仍放不下」旗標與量到的不符']]
/** 一格的失敗條列(每組按鈕:T1 + 兩框各自的 T2–T8) */
const titleProblems = (c) => c.pairs.flatMap((p) => [
  ...(p.sameStage ? [] : [`[${p.set}] T1 同寬下短 / 長標題的按鈕不在同一階(短 [${p.short.states}]${p.short.trigger ? '+…' : ''} vs 長 [${p.long.states}]${p.long.trigger ? '+…' : ''})`]),
  ...['short', 'long'].flatMap((fr) => TITLE_CHECKS.filter(([key]) => !p[fr][key]).map(([, msg]) => `[${p.set}] ${fr === 'short' ? '短' : '長'}標題 ${msg}`)),
])
const titleDetail = (c) => c.pairs.map((p) => `\n      [${p.set}] 短:${p.short.detail}\n      [${p.set}] 長:${p.long.detail}`).join('')
const anyFrame = (c, key) => c.pairs.some((p) => !p.short[key] || !p.long[key])
// 對照組(--selftest):三組注入樣式 + 一組改寫送到瀏覽器的 hook 程式;各自要讓它要證明的那一條紅
const TITLE_SABOTAGES = [
  // Carbon 型:標題欄先拿自己的內容寬(上限 640)、不先讓 —— Carbon 頁首 grid 第一欄 `auto`、標題 `max-inline-size: 640px`
  // (_page-header-next.scss L222-227 / L264-267;BL-183 研究的本機重建:按鈕欄先被壓,標題後縮)。這裡只模擬「標題不先讓」那一段 → 長標題比短標題早收按鈕
  { name: '標題自帶寬(Carbon 型)', css: '[data-title-row-title]{flex:0 0 auto!important;max-width:640px!important}', red: (c) => c.pairs.some((p) => !p.sameStage), expect: 'T1' },
  { name: '拿掉標題下限', css: '[data-title-row-title]{min-width:0!important}', red: (c) => anyFrame(c, 'floorHeld'), expect: 'T2' },
  { name: '拿掉按鈕的 shrink-0', css: '[data-title-row-item],[data-title-row-trigger]{flex-shrink:1!important}', red: (c) => anyFrame(c, 'notSquished'), expect: 'T5' },
  // 修前的 hook:量的時候標題照樣撐開(撐開的那一段吃掉收成圖示省下的寬 → 只剩圖示、還沒收起任何一顆時,放寬變不回有字)
  { name: '量的時候標題照樣撐開(修前 hook)', where: 'useOverflowCollapse 量之前把沒註冊的可壓縮子項 flexGrow 設 0、基準寬設 0', red: (c) => anyFrame(c, 'minimal'), expect: 'T6',
    patch: { re: /([A-Za-z_$][\w$]*)\.style\.flexGrow="0",\1\.style\.flexBasis="0px"/g, replace: (_, el) => `${el}.style.flexGrow="",${el}.style.flexBasis=""` } },
  // 修前的 ChromeHeader(2026-12-06 BL-253):帶 tabsSlot 時第一列沒有 ref → 消費端的收合容器拿不到元素、按鈕從不收 → tabs 組列溢出
  { name: '帶分頁列時第一列拿不到 ref(修前 ChromeHeader)', where: 'ChromeHeader 帶 tabsSlot 時第一列的 contentRowRef', expect: 'T4(tabs 組)',
    red: (c) => c.pairs.some((p) => p.set === 'tabs' && (!p.short.noOverflow || !p.long.noOverflow)),
    // ref 與 className 之間可能夾著 data-slot(0.1.0-beta.168 BL-710 起第一列帶 data-slot="chrome-header-row",壓縮後在 ref 後面);照抄保留
    patch: { re: /ref:[A-Za-z_$][\w$]*,((?:"data-slot":"[^"]*",)?)className:([A-Za-z_$][\w$]*)\("flex items-center gap-2","h-\[var\(--chrome-header-height\)\]"/g,
      replace: (_, slot, cn) => `ref:null,${slot}className:${cn}("flex items-center gap-2","h-[var(--chrome-header-height)]"` } },
]
/** 量「標題列」一輪(sabotage = null 是現況);縮(TITLE_SWEEP.from → .to)再放(.to → .from)逐 1px;回 { cells, floor } 或 { instrument } */
async function measureTitleRow(sabotage) {
  if (!TITLE_ID) return { instrument: '建置裡找不到「收合量測:標題列」story(patterns-action-bar--title-row-measure-contract)' }
  collapsePatched = 0
  if (sabotage?.patch) await page.route(ASSET_JS, collapsePatchRoute(sabotage.patch))
  try {
    await page.setViewportSize({ width: 1280, height: 900 })
    let floor = NaN
    try {
      await openStory(page, `${server.origin}/iframe.html?id=${encodeURIComponent(TITLE_ID)}&viewMode=story`, {
        waitFor: TITLE_READY, settleFrames: 10, notFound: server.notFound,
        // 下限在注入之前讀(檔頭 T2:對照組拿掉下限後 computed min-width 是 0)
        beforeSettle: async (p) => {
          floor = await p.evaluate(() => parseFloat(getComputedStyle(document.querySelector('[data-title-row-title]')).minWidth))
          if (sabotage?.css) await p.addStyleTag({ content: sabotage.css })
        },
      })
    } catch (error) {
      if (!(error instanceof StoryRenderInstrumentError)) throw error
      return { instrument: `標題列 story 開不起來:${error.message}` }
    }
    if (sabotage?.patch && collapsePatched === 0) return { instrument: `送到瀏覽器的程式裡找不到 ${sabotage.where}(改到 0 處)` }
    const raw = []
    const at = async (w, dir) => {
      await page.evaluate(SET_TITLE_FRAMES_WIDTH, w)
      const m = await page.evaluate(PROBE_TITLE)
      if (m.missing) return `框寬 ${w}px:${m.missing} 不見了`
      raw.push({ w, dir, m })
      return null
    }
    for (let w = TITLE_SWEEP.from; w >= TITLE_SWEEP.to; w--) { const miss = await at(w, '縮'); if (miss) return { instrument: miss } }
    for (let w = TITLE_SWEEP.to + 1; w <= TITLE_SWEEP.from; w++) { const miss = await at(w, '放'); if (miss) return { instrument: miss } }
    // 每組按鈕(data-title-set)各一對短 / 長標題框;少了哪一個框 = 儀器失效
    const sets = [...new Set(Object.keys(raw[0].m).map((k) => k.split(':')[0]))]
    const lost = sets.flatMap((set) => ['short', 'long'].filter((fr) => !raw.every(({ m }) => m[`${set}:${fr}`])).map((fr) => `${set}:${fr}`))
    if (lost.length) return { instrument: `標題列框不成對或中途不見:${lost.join('、')}` }
    // 兩種樣子不被擠時的寬(連外距):每組各自,掃描裡第一次看到它有字 / 只剩圖示時,複製量的那個寬
    const per = Object.fromEntries(sets.map((set) => {
      const fullW = new Map(), iconW = new Map()
      for (const { m } of raw) for (const fr of [m[`${set}:short`], m[`${set}:long`]]) for (const o of fr.items) {
        if (o.state === 'full' && !fullW.has(o.i)) fullW.set(o.i, o.nat)
        if (o.state === 'icon' && !iconW.has(o.i)) iconW.set(o.i, o.nat)
      }
      return [set, { fullW, iconW, steps: labelSteps(raw[0].m[`${set}:short`].items) }]
    }))
    return {
      floor, sets,
      cells: raw.map(({ w, dir, m }) => ({ w, dir, pairs: sets.map((set) => judgeTitlePair(set, m[`${set}:short`], m[`${set}:long`], per[set].steps, per[set].fullW, per[set].iconW, floor)) })),
    }
  } finally {
    if (sabotage?.patch) await page.unroute(ASSET_JS).catch(() => {})
  }
}
/** 覆蓋:每一種狀態都要量到(沒量到 ≠ 沒問題) */
function titleCoverage(cells) {
  const missing = []
  const pairs = cells.flatMap((c) => c.pairs.map((p) => ({ ...p, dir: c.dir })))
  const any = (pred) => pairs.some((p) => pred(p.short) || pred(p.long))
  if (!any((f) => f.k === 0 && f.allFit)) missing.push('全部有字、沒有「…」')
  if (!pairs.some((p) => p.long.k === 0 && p.long.truncated)) missing.push('長標題截斷、按鈕全有字(標題先讓)')
  if (!pairs.some((p) => p.short.k >= 1 && !p.short.truncated)) missing.push('短標題沒截斷、按鈕已經收了(同寬的長標題同一階)')
  if (!any((f) => f.plainHidden >= 1 && f.fbIcon === 0 && f.fbHidden === 0)) missing.push('只收了低頻項、能只剩圖示的都還有字')
  if (!any((f) => f.fbIcon >= 1 && f.plainHidden === 0 && f.fbHidden === 0)) missing.push('第一步就是只剩圖示(還沒有任何一顆收起)')
  if (!any((f) => f.fbIcon >= 1 && f.fbFull >= 1)) missing.push('一部分只剩圖示、一部分還有字')
  if (!any((f) => f.fbFull === 0 && f.fbHidden === 0 && f.fbIcon >= 2)) missing.push('能只剩圖示的全部只剩圖示、還沒收進「…」')
  if (!any((f) => f.fbHidden >= 1)) missing.push('能只剩圖示的收進「…」')
  if (!any((f) => f.atFloor && f.k >= 1)) missing.push('標題縮在下限、按鈕已經收了')
  if (!any((f) => f.flag)) missing.push('能收的都收了仍放不下(overflowsAfterCollapse 為真)')
  for (const set of new Set(pairs.map((p) => p.set))) {
    const mine = pairs.filter((p) => p.set === set && p.dir === '放')
    if (!mine.some((p) => p.short.k >= 1) || !mine.some((p) => p.short.k === 0)) missing.push(`[${set}] 放寬方向從收合回到全部有字`)
  }
  return missing
}
// 斷點案(檔頭 TB;2026-12-04 BL-183):test-only「收合量測:標題下限隨斷點」= 同一個 TitleRow,標題下限隨視窗斷點變。
// 兩個視窗寬一個在斷點下、一個在斷點上(開 story 時兩側各讀一次標題下限;讀到一樣 = 沒跨到斷點 = 儀器失效);框寬由閘固定,
// 每個框寬:寬變了到 → 跨到另一側 → 跨回來,三次各量一次。每一格照「當下那一側的下限」判 T1–T8(同一份 judgeTitlePair)。
// 不比相鄰格子:斷點交界「放寬反而收更多」(下限跳上去)是消費端自己選的寫法,不是錯;每一格只看它自己那一側的下限。
const TITLE_BP_ID = Object.values(index.entries).find((e) => e.type === 'story' && /patterns-action-bar--title-row-breakpoint-measure-contract$/u.test(e.id))?.id
const TITLE_BP = { below: 740, above: 800, from: 700, to: 200, step: 5 }
const TITLE_BP_SIDE = { below: '斷點下', above: '斷點上' }
// 對照組(--selftest):改寫 hook「視窗尺寸變了 → 比對標題下限」那一個比較 = 永遠沒變(修前:只看容器與項目的寬)→ 跨過斷點的格子 T4 / T6 紅
const TITLE_BP_PATCH = {
  name: '跨過斷點不重量(修前 hook)', where: 'useOverflowCollapse 視窗尺寸變了時比對標題下限', expect: 'T4 / T6',
  re: /[A-Za-z_$][\w$]*\.floor\(getComputedStyle\([A-Za-z_$][\w$]*\)\)!==[A-Za-z_$][\w$]*/g, replace: () => '!1',
  red: (c) => c.how === '跨' && (anyFrame(c, 'noOverflow') || anyFrame(c, 'minimal') || anyFrame(c, 'allFitNoCollapse')),
}
/** 量斷點案一輪(patch = null 是現況);回 { cells, floor, sets } 或 { instrument } */
async function measureTitleBreakpoint(patch) {
  if (!TITLE_BP_ID) return { instrument: '建置裡找不到「收合量測:標題下限隨斷點」story(patterns-action-bar--title-row-breakpoint-measure-contract)' }
  collapsePatched = 0
  if (patch) await page.route(ASSET_JS, collapsePatchRoute(patch))
  try {
    const side = async (s) => {
      await page.setViewportSize({ width: TITLE_BP[s], height: 900 })
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))
    }
    await page.setViewportSize({ width: TITLE_BP.above, height: 900 })
    try {
      await openStory(page, `${server.origin}/iframe.html?id=${encodeURIComponent(TITLE_BP_ID)}&viewMode=story`, { waitFor: TITLE_READY, settleFrames: 10, notFound: server.notFound })
    } catch (error) {
      if (!(error instanceof StoryRenderInstrumentError)) throw error
      return { instrument: `標題下限隨斷點 story 開不起來:${error.message}` }
    }
    if (patch && collapsePatched === 0) return { instrument: `送到瀏覽器的程式裡找不到 ${patch.where}(改到 0 處)` }
    const readFloor = () => page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('[data-title-row-title]')).minWidth))
    const floor = { above: await readFloor() }
    await side('below'); floor.below = await readFloor()
    if (!(floor.above > 0 && floor.below > 0) || floor.above === floor.below) {
      return { instrument: `視窗 ${TITLE_BP.below} / ${TITLE_BP.above}px 讀到的標題下限 ${floor.below} / ${floor.above} —— 沒跨到斷點,量不到「下限變了」` }
    }
    const raw = []
    const probe = async (w, s, how) => {
      const m = await page.evaluate(PROBE_TITLE)
      if (m.missing) return `${TITLE_BP_SIDE[s]} 框寬 ${w}px:${m.missing} 不見了`
      raw.push({ w, side: s, how, m })
      return null
    }
    const block = async (w, start) => {
      const other = start === 'above' ? 'below' : 'above'
      await page.evaluate(SET_TITLE_FRAMES_WIDTH, w)
      return (await probe(w, start, '寬')) ?? (await side(other), await probe(w, other, '跨')) ?? (await side(start), await probe(w, start, '跨'))
    }
    // 縮:每個框寬從斷點上開始;放:從斷點下開始 —— 兩側都有「寬變了才到」的格子,兩個方向都跨過斷點
    await side('above')
    for (let w = TITLE_BP.from; w >= TITLE_BP.to; w -= TITLE_BP.step) { const miss = await block(w, 'above'); if (miss) return { instrument: miss } }
    await side('below')
    for (let w = TITLE_BP.to; w <= TITLE_BP.from; w += TITLE_BP.step) { const miss = await block(w, 'below'); if (miss) return { instrument: miss } }
    const sets = [...new Set(Object.keys(raw[0].m).map((k) => k.split(':')[0]))]
    const lost = sets.flatMap((set) => ['short', 'long'].filter((fr) => !raw.every(({ m }) => m[`${set}:${fr}`])).map((fr) => `${set}:${fr}`))
    if (lost.length) return { instrument: `斷點案框不成對或中途不見:${lost.join('、')}` }
    const per = Object.fromEntries(sets.map((set) => {
      const fullW = new Map(), iconW = new Map()
      for (const { m } of raw) for (const fr of [m[`${set}:short`], m[`${set}:long`]]) for (const o of fr.items) {
        if (o.state === 'full' && !fullW.has(o.i)) fullW.set(o.i, o.nat)
        if (o.state === 'icon' && !iconW.has(o.i)) iconW.set(o.i, o.nat)
      }
      return [set, { fullW, iconW, steps: labelSteps(raw[0].m[`${set}:short`].items) }]
    }))
    return {
      floor, sets,
      cells: raw.map(({ w, side: s, how, m }) => ({
        w, side: s, how, dir: `${TITLE_BP_SIDE[s]}${how === '跨' ? '(跨過來)' : ''}`,
        pairs: sets.map((set) => judgeTitlePair(set, m[`${set}:short`], m[`${set}:long`], per[set].steps, per[set].fullW, per[set].iconW, floor[s])),
      })),
    }
  } finally {
    if (patch) await page.unroute(ASSET_JS).catch(() => {})
  }
}
/** 斷點案覆蓋:每一組都要有「同一個框寬、斷點兩側不同階」的寬(沒有 = 下限變了也不用重收,這一案什麼都沒驗到),兩個方向都跨過 */
function titleBreakpointCoverage(cells) {
  const missing = []
  for (const set of new Set(cells.flatMap((c) => c.pairs.map((p) => p.set)))) {
    const stage = new Map()
    for (const c of cells) if (c.how === '寬') { const p = c.pairs.find((x) => x.set === set); stage.set(`${c.w}:${c.side}`, `${p.short.states}${p.short.trigger ? '+…' : ''}`) }
    const differs = [...new Set(cells.map((c) => c.w))].filter((w) => stage.has(`${w}:below`) && stage.has(`${w}:above`) && stage.get(`${w}:below`) !== stage.get(`${w}:above`))
    if (!differs.length) missing.push(`[${set}] 同一個框寬、斷點兩側不同階`)
  }
  for (const s of ['below', 'above']) if (!cells.some((c) => c.how === '跨' && c.side === s)) missing.push(`跨到${TITLE_BP_SIDE[s]}`)
  return missing
}

// 「會縮的子項」段(檔頭 S;2026-12-05 BL-183 延伸):test-only「收合量測:會縮的下拉」= 任務詳情那一排 —— 兩個 Select 各包在會縮、不撐開、
// 宣告了下限的 div + 撐開的空白 + 兩顆能只剩圖示的按鈕 +「…」。短 / 長值兩個框同寬、逐格縮再放。判定與「標題列」同一份 judgeTitleFrame:
// 兩個下拉合起來當「可壓縮的項目」(寬 = 外寬和、下限 = 下限和);撐開的空白以它的下限(0)計(hook 量的時候同樣以下限計);
// T3(標題右緣貼按鈕)不適用(中間是撐開的空白)。另加 S1 每個下拉不比自己的下限窄、S2 沒有子項帶 data-overflow-floor-missing。
const SHRINK_ID = Object.values(index.entries).find((e) => e.type === 'story' && /patterns-action-bar--shrink-row-measure-contract$/u.test(e.id))?.id
const SHRINK_SWEEP = { from: 640, to: 200 }
const SHRINK_READY = () => { const frames = document.querySelectorAll('[data-shrink-frame]'); return frames.length === 2 && Array.from(frames).every((f) => f.querySelector('[data-title-row-item]') && Array.from(f.querySelectorAll('[data-shrink-row-select]')).filter((s) => s.firstElementChild).length === 2) }
const SET_SHRINK_FRAMES_WIDTH = async (w) => {
  for (const f of document.querySelectorAll('[data-shrink-frame]')) f.style.width = `${w}px`
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
}
// 頁面端:兩個框各量一次(以原始碼序列化傳入,不得引用外部變數)
const PROBE_SHRINK = () => {
  const frames = {}
  for (const frame of document.querySelectorAll('[data-shrink-frame]')) {
    const row = frame.querySelector('[data-shrink-row]')
    const key = frame.dataset.shrinkFrame
    const selects = row ? Array.from(row.querySelectorAll(':scope > [data-shrink-row-select]')) : []
    if (!row || selects.length !== 2) return { missing: `${key} 框裡的 data-shrink-row / 兩個 data-shrink-row-select` }
    const cs = getComputedStyle(row)
    const gap = parseFloat(cs.columnGap) || 0
    const outer = (el) => { const s = getComputedStyle(el); return el.getBoundingClientRect().width + (parseFloat(s.marginLeft) || 0) + (parseFloat(s.marginRight) || 0) }
    const shown = (el) => el.getClientRects().length > 0 && getComputedStyle(el).position !== 'absolute'
    const natural = (el) => {
      const c = el.cloneNode(true); c.hidden = false; c.style.position = 'absolute'; c.style.visibility = 'hidden'
      row.appendChild(c); const w = outer(c); c.remove(); return w
    }
    const contentW = row.getBoundingClientRect().width - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0)
      - (parseFloat(cs.borderLeftWidth) || 0) - (parseFloat(cs.borderRightWidth) || 0)
    const kids = Array.from(row.children).filter(shown)
    // 撐開的空白(沒註冊、flex-grow > 0、不是下拉)以它的下限計,不拿它此刻拿到的剩餘空間
    const spacer = (el) => !el.hasAttribute('data-shrink-row-select') && !el.hasAttribute('data-title-row-item') && !el.hasAttribute('data-title-row-trigger') && parseFloat(getComputedStyle(el).flexGrow) > 0
    const used = kids.reduce((s, el) => s + (spacer(el) ? parseFloat(getComputedStyle(el).minWidth) || 0 : outer(el)), 0) + gap * Math.max(0, kids.length - 1)
    const squished = []
    const items = Array.from(row.querySelectorAll('[data-title-row-item]')).map((el) => {
      const vis = shown(el)
      const label = (el.textContent || '').trim()
      const w = vis ? outer(el) : null
      const nat = vis ? natural(el) : null
      if (vis && w < nat - 0.5) squished.push(`${el.dataset.titleRowText} ${w.toFixed(1)} < ${nat.toFixed(1)}`)
      return {
        i: Number(el.dataset.titleRowItem), priority: Number(el.dataset.titleRowPriority), fallback: el.hasAttribute('data-title-row-fallback'), label: el.dataset.titleRowText,
        state: !vis ? 'hidden' : label === '' ? 'icon' : 'full', w, nat, text: label, ariaLabel: el.getAttribute('aria-label'), tooltip: el.hasAttribute('data-state'),
      }
    })
    const trig = row.querySelector('[data-title-row-trigger]')
    const trigShown = Boolean(trig) && shown(trig)
    if (trigShown) { const w = outer(trig), nat = natural(trig); if (w < nat - 0.5) squished.push(`「…」${w.toFixed(1)} < ${nat.toFixed(1)}`) }
    const selW = selects.map((el) => el.getBoundingClientRect().width)
    frames[key] = {
      contentW, used, gap, items, squished, flag: row.hasAttribute('data-shrink-row-overflowing'),
      trigger: { exists: Boolean(trig), shown: trigShown, w: trigShown ? outer(trig) : 0 },
      title: { w: selW.reduce((s, w) => s + w, 0), right: 0, outer: selects.reduce((s, el) => s + outer(el), 0), margins: 0, truncated: false },
      firstLeft: null, selW, floorMissing: Array.from(row.children).filter((el) => el.hasAttribute('data-overflow-floor-missing')).length,
    }
  }
  return frames
}
/** 一格(短 / 長值兩個框同寬)→ 兩框各自 T2 / T4–T8 + S1 / S2,T1 兩框同階 */
function judgeShrinkPair(short, long, steps, fullW, iconW, floors, eps = COLLAPSE_EPS) {
  const floorSum = floors.reduce((s, f) => s + f, 0)
  const one = (f) => ({ ...judgeTitleFrame(f, steps, fullW, iconW, floorSum, eps),
    selectFloorHeld: f.selW.every((w, i) => Number.isFinite(floors[i]) && floors[i] > 0 && w >= floors[i] - eps), noFloorMissing: f.floorMissing === 0,
    atSelectFloor: f.selW.every((w, i) => Math.abs(w - floors[i]) <= eps), selDetail: ` / 下拉 ${f.selW.map((w) => w.toFixed(1)).join('、')}(下限 ${floors.join('、')})${f.floorMissing ? ` / ${f.floorMissing} 個子項下限是 0` : ''}` })
  const s = one(short), l = one(long)
  return { set: 'shrink', short: s, long: l, sameStage: s.states === l.states && s.trigger === l.trigger }
}
const SHRINK_CHECKS = [...TITLE_CHECKS.filter(([key]) => key !== 'edgeOk'), ['selectFloorHeld', 'S1 下拉比自己的下限窄'], ['noFloorMissing', 'S2 有子項下限是 0 卻有內容(data-overflow-floor-missing)']]
const shrinkProblems = (c) => c.pairs.flatMap((p) => [
  ...(p.sameStage ? [] : [`T1 同寬下短 / 長值的按鈕不在同一階(短 [${p.short.states}]${p.short.trigger ? '+…' : ''} vs 長 [${p.long.states}]${p.long.trigger ? '+…' : ''})`]),
  ...['short', 'long'].flatMap((fr) => SHRINK_CHECKS.filter(([key]) => !p[fr][key]).map(([, msg]) => `${fr === 'short' ? '短' : '長'}值 ${msg.replace('標題', '下拉(合計)')}`)),
])
const shrinkDetail = (c) => c.pairs.map((p) => `\n      短:${p.short.detail}${p.short.selDetail}\n      長:${p.long.detail}${p.long.selDetail}`).join('')
// 對照組(--selftest):修前 hook(會縮、不撐開的子項照此刻的寬算)→ 長值放寬變不回有字、與短值不同階;拿掉下拉的下限(下游的 min-w-0)→ S2 紅
const SHRINK_SABOTAGES = [
  { name: '會縮的子項照此刻的寬算(修前 hook)', where: 'useOverflowCollapse 量之前把可壓縮子項的基準寬設 0', expect: 'T1 / T6',
    red: (c) => c.pairs.some((p) => !p.sameStage || !p.short.minimal || !p.long.minimal),
    patch: { re: /([A-Za-z_$][\w$]*)\.style\.flexBasis="0px"/g, replace: (_, el) => `${el}.style.flexBasis=""` } },
  { name: '拿掉下拉的下限(下游的 min-w-0)', css: '[data-shrink-row-select]{min-width:0!important}', expect: 'S2', red: (c) => c.pairs.some((p) => !p.short.noFloorMissing || !p.long.noFloorMissing) },
]
/** 量「會縮的子項」一輪(sabotage = null 是現況);縮再放逐 1px;回 { cells, floors } 或 { instrument } */
async function measureShrinkRow(sabotage) {
  if (!SHRINK_ID) return { instrument: '建置裡找不到「收合量測:會縮的下拉」story(patterns-action-bar--shrink-row-measure-contract)' }
  collapsePatched = 0
  if (sabotage?.patch) await page.route(ASSET_JS, collapsePatchRoute(sabotage.patch))
  try {
    await page.setViewportSize({ width: 1280, height: 900 })
    let floors = []
    try {
      await openStory(page, `${server.origin}/iframe.html?id=${encodeURIComponent(SHRINK_ID)}&viewMode=story`, {
        waitFor: SHRINK_READY, settleFrames: 10, notFound: server.notFound,
        // 下限在注入之前讀(對照組拿掉下限後 computed min-width 是 0)
        beforeSettle: async (p) => {
          floors = await p.evaluate(() => Array.from(document.querySelectorAll('[data-shrink-frame="short"] [data-shrink-row-select]')).map((el) => parseFloat(getComputedStyle(el).minWidth)))
          if (sabotage?.css) await p.addStyleTag({ content: sabotage.css })
        },
      })
    } catch (error) {
      if (!(error instanceof StoryRenderInstrumentError)) throw error
      return { instrument: `會縮的子項 story 開不起來:${error.message}` }
    }
    if (sabotage?.patch && collapsePatched === 0) return { instrument: `送到瀏覽器的程式裡找不到 ${sabotage.where}(改到 0 處)` }
    const raw = []
    const at = async (w, dir) => {
      await page.evaluate(SET_SHRINK_FRAMES_WIDTH, w)
      const m = await page.evaluate(PROBE_SHRINK)
      if (m.missing) return `框寬 ${w}px:${m.missing} 不見了`
      if (!m.short || !m.long) return `框寬 ${w}px:短 / 長值的框不成對`
      raw.push({ w, dir, m })
      return null
    }
    for (let w = SHRINK_SWEEP.from; w >= SHRINK_SWEEP.to; w--) { const miss = await at(w, '縮'); if (miss) return { instrument: miss } }
    for (let w = SHRINK_SWEEP.to + 1; w <= SHRINK_SWEEP.from; w++) { const miss = await at(w, '放'); if (miss) return { instrument: miss } }
    const fullW = new Map(), iconW = new Map()
    for (const { m } of raw) for (const fr of [m.short, m.long]) for (const o of fr.items) {
      if (o.state === 'full' && !fullW.has(o.i)) fullW.set(o.i, o.nat)
      if (o.state === 'icon' && !iconW.has(o.i)) iconW.set(o.i, o.nat)
    }
    const steps = labelSteps(raw[0].m.short.items)
    return { floors, cells: raw.map(({ w, dir, m }) => ({ w, dir, pairs: [judgeShrinkPair(m.short, m.long, steps, fullW, iconW, floors)] })) }
  } finally {
    if (sabotage?.patch) await page.unroute(ASSET_JS).catch(() => {})
  }
}
/** 覆蓋:每一種狀態都要量到(沒量到 ≠ 沒問題) */
function shrinkCoverage(cells) {
  const missing = []
  const frames = cells.flatMap((c) => c.pairs.flatMap((p) => [{ ...p.short, dir: c.dir, fr: 'short' }, { ...p.long, dir: c.dir, fr: 'long' }]))
  if (!frames.some((f) => f.fr === 'long' && f.k === 0 && !f.atSelectFloor)) missing.push('長值的下拉比下限寬、按鈕全有字(先縮)')
  if (!frames.some((f) => f.atSelectFloor && f.k >= 1)) missing.push('下拉縮在下限、按鈕已經收了(縮到下限再收)')
  if (!frames.some((f) => f.fbIcon >= 1)) missing.push('按鈕只剩圖示')
  if (!frames.some((f) => f.fbHidden >= 1)) missing.push('按鈕收進「…」')
  for (const fr of ['short', 'long']) {
    const mine = frames.filter((f) => f.fr === fr && f.dir === '放')
    if (!mine.some((f) => f.k >= 1) || !mine.some((f) => f.k === 0)) missing.push(`${fr === 'short' ? '短' : '長'}值 放寬方向從收合回到全部有字`)
  }
  return missing
}

// ── 「StrictMode」段(檔頭 M1–M3;2026-12-06 BL-277)──────────────────────────────────
// Storybook 建置是 production,React StrictMode 的「掛載時 effect 多跑一次」只在開發版發生 —— 所以這一段不開 story:
// esbuild 把 hook 原始碼 + React 開發版 + 下面這個最小工具列打包成一支 script,放進空白頁,同一組項目、同一個寬,
// StrictMode 與非 StrictMode 各掛一次(項目換樣子時「同一個元素」與「重掛」兩種都掛:Button 只剩圖示時多包一層 Tooltip 會重掛)。
// 每一項的寬寫死在行內樣式(兩種樣子各一個值),所以閘能自己照規格排出該是哪一階(STRICT_EXPECT),不靠 hook 的結果。
const STRICT_HOOK = path.join(REPO, 'packages/design-system/src/hooks/use-overflow-items.ts')
const STRICT_GAP = 8
const STRICT_TRIGGER_W = 28
/** 「直向」段的那一欄:內建 app 群的高、每一格的高、釘選的 app */
const RAIL = { builtIn: 120, grown: 176, cell: 40, pins: ['tasks', 'drive', 'approvals', 'calendar', 'reports'], heights: [440, 380, 330, 280, 220], tall: 700 }
const STRICT_ENTRY = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { useOverflowCollapse } from '@/design-system/hooks/use-overflow-items'
function Toolbar({ items, width, remount }) {
  const { containerRef, registerItem, registerTrigger, iconOnlyIndices, menuIndices } = useOverflowCollapse()
  return (
    <div ref={containerRef} style={{ display: 'flex', columnGap: ${STRICT_GAP}, width, boxSizing: 'border-box' }}>
      {items.map((a, i) => {
        const compact = a.fallback === 'menu' ? menuIndices.includes(i) : iconOnlyIndices.includes(i)
        return <button key={remount ? a.id + (compact ? ':compact' : ':full') : a.id} data-strict-item={a.id} data-strict-form={compact ? 'compact' : 'full'}
          ref={registerItem(i, { priority: a.priority, iconOnlyFallback: a.fallback === 'icon', menuFallback: a.fallback === 'menu' })}
          style={{ width: compact ? a.compact : a.full, padding: 0, border: 0, margin: 0 }}>{a.id}</button>
      })}
      <button ref={registerTrigger()} data-strict-trigger="" style={{ width: ${STRICT_TRIGGER_W}, padding: 0, border: 0, margin: 0 }}>…</button>
    </div>
  )
}
function Store() {
  const [there, setThere] = React.useState(!window.__storeLater)
  React.useEffect(() => { window.__addStore = () => setThere(true) }, [])
  return there ? <button style={{ height: ${RAIL.cell}, flexShrink: 0, padding: 0, border: 0, margin: 0 }}>商店</button> : null
}
function Rail({ pins, height }) {
  const { containerRef, registerItem, registerTrigger } = useOverflowCollapse({ orientation: 'vertical' })
  return (
    <div ref={containerRef} data-rail="" style={{ display: 'flex', flexDirection: 'column', rowGap: ${STRICT_GAP}, height, width: 48, boxSizing: 'border-box' }}>
      <div data-rail-built-in="" style={{ height: ${RAIL.builtIn}, flexShrink: 0 }}>內建</div>
      {pins.map((id, i) => <button key={id} data-strict-item={id} data-strict-form="full" ref={registerItem(i)} style={{ height: ${RAIL.cell}, padding: 0, border: 0, margin: 0 }}>{id}</button>)}
      <button ref={registerTrigger()} data-strict-trigger="" style={{ height: ${STRICT_TRIGGER_W}, padding: 0, border: 0, margin: 0 }}>更多</button>
      <Store />
    </div>
  )
}
window.__railMount = (o) => {
  const host = document.createElement('div')
  host.setAttribute('data-strict-host', o.id)
  document.body.appendChild(host)
  host.__everHidden = new Set()
  window.__storeLater = o.storeLater
  createRoot(host).render(<React.StrictMode><Rail pins={o.pins} height={o.height} /></React.StrictMode>)
}
window.__strictMount = (o) => {
  const host = document.createElement('div')
  host.setAttribute('data-strict-host', o.id)
  document.body.appendChild(host)
  // 中途被藏過的項目(MutationObserver 在掛載前就接上,畫面更新前的中間狀態也記得到)
  const everHidden = new Set()
  new MutationObserver((records) => { for (const r of records) if (r.target.hidden && r.target.dataset.strictItem) everHidden.add(r.target.dataset.strictItem) })
    .observe(host, { subtree: true, attributes: true, attributeFilter: ['hidden'] })
  host.__everHidden = everHidden
  const el = <Toolbar items={o.items} width={o.width} remount={o.remount} />
  createRoot(host).render(o.strict ? <React.StrictMode>{el}</React.StrictMode> : el)
}
`
// 兩組項目:icon = 任務詳情標題下那一排(下游回報的「Add attachment」那一型:兩顆能只剩圖示 + 主按鈕);menu = 單選分段(menuFallback,同族)+ 一顆一般按鈕
const STRICT_SETS = [
  { set: 'icon', widths: [400, 300, 200, 150, 100], items: [
    { id: 'attach', full: 120, compact: 28, priority: 1, fallback: 'icon' },
    { id: 'link', full: 120, compact: 28, priority: 2, fallback: 'icon' },
    { id: 'assign', full: 100, priority: 3, fallback: null },
  ] },
  { set: 'menu', widths: [300, 200, 120, 50], items: [
    { id: 'view', full: 160, compact: 60, priority: 0, fallback: 'menu' },
    { id: 'create', full: 100, priority: 1, fallback: null },
  ] },
]
/**
 * 閘自己照規格排出的收合步驟(action-bar.spec.md 七「末端溢出第 3、4 條的量法」「列裡有單選分段時」;與「收文字」段 labelSteps 同一條規則,
 * 多了換成下拉鈕那一種):換樣子(只剩圖示 / 下拉鈕)排在該顆的 priority;收進「…」排在 priority —— 能只剩圖示的要等全部都只剩圖示之後;
 * 換成下拉鈕的永遠不收進「…」。同一個位置:換樣子先、priority 小的先、排在後面的先。
 */
function strictSteps(items) {
  const fb = items.map((o, i) => ({ ...o, i }))
  const icon = fb.filter((o) => o.fallback === 'icon')
  const lastLabel = icon.length ? Math.max(...icon.map((o) => o.priority)) : -Infinity
  const steps = [
    ...fb.filter((o) => o.fallback).map((o) => ({ kind: 'form', i: o.i, at: o.priority, priority: o.priority })),
    ...fb.filter((o) => o.fallback !== 'menu').map((o) => ({ kind: 'collapse', i: o.i, at: o.fallback === 'icon' ? Math.max(o.priority, lastLabel) : o.priority, priority: o.priority })),
  ]
  const rank = (s) => (s.kind === 'form' ? 0 : 1)
  return steps.sort((a, b) => a.at - b.at || rank(a) - rank(b) || a.priority - b.priority || b.i - a.i)
}
/** 這個寬該是哪一階:做完前 k 步(k = 0 起)第一個放得下的(k = 0 不出「…」;k ≥ 1 有收起的才出);都放不下 = 全部做完。回「項目:樣子 …開/關」 */
function strictExpect(items, width) {
  const steps = strictSteps(items)
  let last = null
  for (let k = 0; k <= steps.length; k++) {
    const form = items.map(() => 'full')
    for (const s of steps.slice(0, k)) form[s.i] = s.kind === 'form' ? 'compact' : 'hidden'
    const shown = items.map((o, i) => (form[i] === 'hidden' ? 0 : form[i] === 'compact' ? o.compact : o.full)).filter((_, i) => form[i] !== 'hidden')
    const trigger = form.includes('hidden')
    const count = shown.length + (trigger ? 1 : 0)
    const used = shown.reduce((s, w) => s + w, 0) + (trigger ? STRICT_TRIGGER_W : 0) + STRICT_GAP * Math.max(0, count - 1)
    last = `${items.map((o, i) => `${o.id}:${form[i]}`).join(' ')} …${trigger ? '開' : '關'}`
    if (used <= width + 0.01) return last
  }
  return last
}
// 頁面端:等這一個工具列連續 5 個影格不變(上限 120 影格;hook 的 ResizeObserver 回呼在畫面前跑、flushSync 定案),回最後的樣子與中途被藏過的項目
const STRICT_SETTLE = async (id) => {
  const host = document.querySelector(`[data-strict-host="${id}"]`)
  const read = () => {
    const items = Array.from(host.querySelectorAll('[data-strict-item]'))
    const trigger = host.querySelector('[data-strict-trigger]')
    if (!items.length || !trigger) return null
    return `${items.map((b) => `${b.dataset.strictItem}:${b.hidden ? 'hidden' : b.dataset.strictForm}`).join(' ')} …${trigger.hidden ? '關' : '開'}`
  }
  let prev = null, same = 0
  for (let f = 0; f < 120; f++) {
    await new Promise((resolve) => requestAnimationFrame(resolve))
    const now = read()
    same = now !== null && now === prev ? same + 1 : 0
    prev = now
    if (same >= 5) return { state: now, everHidden: [...host.__everHidden] }
  }
  return { unsettled: prev }
}
// 對照組:打包前改寫 hook 原始碼(每一處都必須剛好出現一次,否則儀器失效)
const STRICT_SKIP_LINE = '    if (pendingProbe.current && !sameForms(renderedDecision.current, pendingProbe.current)) return null\n'
const STRICT_PATCHES = [
  { name: 'StrictMode:換樣子整顆換掉後 hook 不還焦點', expect: 'M4', red: (c) => !c.m4,
    edits: [['if (!el.hidden) el.focus({ preventScroll: true })', '']] },
  { name: 'StrictMode:拿掉「probe 還沒畫出來不量」', expect: 'M1 / M3',
    edits: [[STRICT_SKIP_LINE, '']] },
  { name: 'StrictMode:改回修前(量的樣子取已送出的決定、不等 probe 畫出來)', expect: 'M1 / M3',
    edits: [[STRICT_SKIP_LINE, ''], ['new Set([...renderedDecision.current.iconOnly, ...renderedDecision.current.menu])', 'new Set([...decisionRef.current.iconOnly, ...decisionRef.current.menu])']] },
]
/** 打包;patch = 對照組(null = 現況)。回 { code } 或 { instrument } */
async function bundleStrict(patch) {
  let edited = 0
  try {
    const result = await esbuild({
      stdin: { contents: STRICT_ENTRY, resolveDir: REPO, loader: 'tsx', sourcefile: 'strict-mode-toolbar.tsx' },
      bundle: true, format: 'iife', platform: 'browser', target: 'es2022', write: false, logLevel: 'silent', jsx: 'automatic',
      tsconfig: path.join(REPO, 'tsconfig.app.json'),
      // React 開發版(StrictMode 的 effect 多跑一次只在開發版)
      define: { 'process.env.NODE_ENV': '"development"' },
      plugins: patch ? [{
        name: 'strict-mode-patch',
        setup(b) {
          b.onLoad({ filter: /hooks\/use-overflow-items\.ts$/ }, (args) => {
            if (args.path !== STRICT_HOOK) return undefined
            let src = fs.readFileSync(args.path, 'utf8')
            for (const [from, to] of patch.edits) {
              if (src.split(from).length !== 2) throw new Error(`${SELFTEST_STALE_MARKER} 對照組「${patch.name}」要改的片段不是剛好出現一次(原始碼改了,對照組要跟著改):${from.trim()}`)
              src = src.split(from).join(to)
              edited++
            }
            return { contents: src, loader: 'ts', resolveDir: path.dirname(args.path) }
          })
        },
      }] : [],
    })
    if (patch && edited !== patch.edits.length) return { instrument: `對照組「${patch.name}」沒有改到 hook 原始碼(改了 ${edited} / ${patch.edits.length} 處)` }
    return { code: result.outputFiles[0].text }
  } catch (error) {
    return { instrument: `esbuild 打包 hook 原始碼 + StrictMode 工具列失敗:${error.message}` }
  }
}
/** 量「StrictMode」一輪(patch = 對照組;null = 現況):每一組 × 每個寬 × 同一個元素 / 重掛 × 非 StrictMode / StrictMode;回 { cells } 或 { instrument } */
async function measureStrict(patch) {
  const bundled = await bundleStrict(patch)
  if (bundled.instrument) return bundled
  await page.goto('about:blank')
  await page.setContent('<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:0"></body></html>')
  await page.addScriptTag({ content: bundled.code })
  const cells = []
  let n = 0
  for (const { set, widths, items } of STRICT_SETS) for (const width of widths) for (const remount of [false, true]) {
    const got = {}
    for (const strict of [false, true]) {
      const id = String(n++)
      await page.evaluate((o) => window.__strictMount(o), { id, items, width, remount, strict })
      const r = await page.evaluate(STRICT_SETTLE, id)
      if (!r.state) return { instrument: `${set} 寬 ${width}px ${remount ? '重掛' : '同一個元素'} ${strict ? 'StrictMode' : '非 StrictMode'}:${r.unsettled === null ? '工具列沒有畫出來' : `120 影格內沒有靜止(最後 ${r.unsettled})`}` }
      got[strict ? 'strict' : 'plain'] = r
    }
    const expect = strictExpect(items, width)
    const hiddenOf = (state) => new Set(state.split(' ').filter((t) => t.endsWith(':hidden')).map((t) => t.split(':')[0]))
    const transient = (r) => r.everHidden.filter((id) => !hiddenOf(r.state).has(id))
    cells.push({
      label: `${set} 寬 ${width}px ${remount ? '重掛' : '同一個元素'}`, set, expect, plain: got.plain.state, strict: got.strict.state,
      m1: got.strict.state === got.plain.state, // M1 StrictMode 與非 StrictMode 同一個結果
      m2: got.plain.state === expect, // M2 非 StrictMode 的結果 = 照規格排出的那一階
      m3: transient(got.plain).length === 0 && transient(got.strict).length === 0, // M3 最後看得見的項目中途沒被藏過
      m4: true, // M4 另外量(measureStrictFocus)
      transient: { plain: transient(got.plain), strict: transient(got.strict) },
    })
  }
  // 別的對照組會把那一顆整個收起來、不是換樣子,焦點無從量;只在現況與自己那一道量
  for (const probe of patch && patch.expect !== 'M4' ? [] : STRICT_FOCUS) for (const strict of [false, true]) {
    const cell = await measureStrictFocus(probe, strict, String(n++))
    if (cell.instrument) return cell
    cells.push(cell)
  }
  return { cells }
}
/** M4 量的那幾顆:寬到窄會換樣子、再放寬換回來 */
const STRICT_FOCUS = [{ set: 'icon', id: 'attach', wide: 400, narrow: 200 }, { set: 'menu', id: 'view', wide: 300, narrow: 200 }]
/** M4 一格:握著焦點縮窄再放寬,整顆換掉(key 換了)兩次,每次焦點都要在新的那一顆身上。項目是一般 <button>,只有 hook 會還焦點 */
async function measureStrictFocus({ set, id: item, wide, narrow }, strict, host) {
  const { items } = STRICT_SETS.find((s) => s.set === set)
  await page.evaluate((o) => window.__strictMount(o), { id: host, items, width: wide, remount: true, strict })
  const label = `${set} ${item} ${wide} → ${narrow} → ${wide}px ${strict ? 'StrictMode' : '非 StrictMode'}`
  const step = async (width, form) => {
    if (width) await page.evaluate(([h, w]) => { document.querySelector(`[data-strict-host="${h}"]`).firstElementChild.style.width = `${w}px` }, [host, width])
    const r = await page.evaluate(STRICT_SETTLE, host)
    return page.evaluate(([h, i, first]) => {
      const el = document.querySelector(`[data-strict-host="${h}"] [data-strict-item="${i}"]`)
      if (first) el.focus()
      const swapped = window.__strictLast !== el
      window.__strictLast = el
      return { form: el.dataset.strictForm, swapped, focused: document.activeElement === el, at: document.activeElement?.dataset?.strictItem ?? document.activeElement?.tagName }
    }, [host, item, !width]).then((got) => ({ ...got, settled: Boolean(r.state), want: form }))
  }
  const steps = [await step(null, 'full'), await step(narrow, 'compact'), await step(wide, 'full')]
  const bad = steps.find((s) => !s.settled || s.form !== s.want || !s.swapped)
  if (bad) return { instrument: `${label}:沒有換成「${bad.want}」或沒有整顆換掉(量到 ${JSON.stringify(bad)})` }
  return { label: `焦點 ${label}`, set, expect: `焦點一直在 ${item}`, plain: '—', strict: steps.map((s) => s.at).join(' → '), m1: true, m2: true, m3: true, m4: steps.every((s) => s.focused) }
}
const STRICT_CHECKS = [['m1', 'M1 StrictMode 的結果與非 StrictMode 不同'], ['m2', 'M2 非 StrictMode 的結果不是照規格排出的那一階'], ['m3', 'M3 最後看得見的項目中途被藏過'], ['m4', 'M4 換樣子整顆換掉後焦點不在新的那一顆']]
const strictDetail = (c) => ` | 規格 ${c.expect} / 非 StrictMode ${c.plain} / StrictMode ${c.strict}${c.m3 ? '' : ` / 中途被藏過:非 StrictMode [${c.transient.plain.join(',')}]、StrictMode [${c.transient.strict.join(',')}]`}`
/** 覆蓋:每一種樣子都要量到(沒量到 ≠ 沒問題) */
function strictCoverage(cells) {
  const missing = []
  const has = (set, re) => cells.some((c) => c.set === set && re.test(c.expect))
  if (!has('icon', /^(?!.*compact)(?!.*hidden)/u)) missing.push('icon 全部有字')
  if (!has('icon', /attach:compact link:full/u)) missing.push('icon 一部分只剩圖示')
  if (!has('icon', /attach:compact link:compact/u)) missing.push('icon 全部只剩圖示、還沒收進「…」')
  if (!has('icon', /attach:hidden/u)) missing.push('icon 能只剩圖示的收進「…」')
  if (!has('menu', /view:compact create:full/u)) missing.push('menu 換成下拉鈕、其他不收')
  if (!has('menu', /create:hidden/u)) missing.push('menu 換成下拉鈕之後再收進「…」')
  if (!cells.some((c) => /重掛/u.test(c.label)) || !cells.some((c) => /同一個元素/u.test(c.label))) missing.push('同一個元素 / 重掛兩種')
  return missing
}

// ── 「直向」段(檔頭 V1–V4;2026-12-22 UP-54)──────────────────────────────────
/** 放得下的最少收法:從最後一個起收 k 個,收了才替「更多」留高 */
function railExpect(height, { builtIn = RAIL.builtIn, store = true } = {}) {
  for (let k = 0; k <= RAIL.pins.length; k++) {
    const sizes = [builtIn, ...RAIL.pins.slice(k).map(() => RAIL.cell), ...(k ? [STRICT_TRIGGER_W] : []), ...(store ? [RAIL.cell] : [])]
    if (sizes.reduce((a, b) => a + b, 0) + STRICT_GAP * (sizes.length - 1) <= height || k === RAIL.pins.length)
      return `${RAIL.pins.map((id, i) => `${id}:${i < RAIL.pins.length - k ? 'full' : 'hidden'}`).join(' ')} …${k ? '開' : '關'}`
  }
}
const VERTICAL_PATCHES = [
  { name: '直向:照舊量寬', kind: 'V1', edits: [['const axis = COLLAPSE_AXES[orientation]', 'const axis = COLLAPSE_AXES.horizontal']] },
  { name: '直向:容器變矮不重量', kind: 'V2', edits: [['observedContent: (e) => e.contentRect.height', 'observedContent: () => NaN']] },
  { name: '直向:不監看沒註冊的子項', kind: 'V3', edits: [['watch(asIs, registered)', '']] },
  { name: '直向:不看子項增減', kind: 'V4', edits: [['mo.observe(container, { childList: true })', '']] },
]
/** 量「直向」一輪;回 { cells: [{ kind, label, expect, got, pass }] } 或 { instrument } */
async function measureVertical(patch) {
  const bundled = await bundleStrict(patch)
  if (bundled.instrument) return bundled
  await page.goto('about:blank')
  await page.setContent('<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:0"></body></html>')
  await page.addScriptTag({ content: bundled.code })
  const cells = []
  let n = 0
  const run = async (kind, label, o, steps) => {
    const id = `rail-${n++}`
    await page.evaluate((x) => window.__railMount(x), { id, pins: RAIL.pins, ...o })
    for (const [i, { act, expect }] of steps.entries()) {
      if (act) await page.evaluate(([host, a]) => {
        const rail = document.querySelector(`[data-strict-host="${host}"] [data-rail]`)
        if (a.height) rail.style.height = `${a.height}px`
        if (a.builtIn) rail.querySelector('[data-rail-built-in]').style.height = `${a.builtIn}px`
        if (a.store) window.__addStore()
      }, [id, act])
      const r = await page.evaluate(STRICT_SETTLE, id)
      if (!r.state) throw new Error(`${label}:120 影格內沒有靜止(最後 ${r.unsettled})`)
      cells.push({ kind, label: `${label} 第 ${i + 1} 步`, expect, got: r.state, pass: r.state === expect })
    }
  }
  try {
    for (const h of RAIL.heights) {
      await run('V1', `直接掛在 ${h}px`, { height: h }, [{ expect: railExpect(h) }])
      await run('V2', `${RAIL.tall} → ${h} → ${RAIL.tall}px`, { height: RAIL.tall }, [{ expect: railExpect(RAIL.tall) }, { act: { height: h }, expect: railExpect(h) }, { act: { height: RAIL.tall }, expect: railExpect(RAIL.tall) }])
      await run('V3', `${h}px 內建群變高`, { height: h }, [{ expect: railExpect(h) }, { act: { builtIn: RAIL.grown }, expect: railExpect(h, { builtIn: RAIL.grown }) }])
      await run('V4', `${h}px 商店入口後來才出現`, { height: h, storeLater: true }, [{ expect: railExpect(h, { store: false }) }, { act: { store: true }, expect: railExpect(h) }])
    }
  } catch (error) { return { instrument: error.message } }
  return { cells }
}
const verticalCoverage = (cells) => [['全部放得下', /^(?!.*hidden)/u], ['收一部分', /full.*hidden/u], ['全部收掉', /^(?!.*full)/u]].filter(([, re]) => !cells.some((c) => re.test(c.expect))).map(([name]) => name)

const browser = await launchBrowser(); const page = await browser.newPage({ viewport: { width: 768, height: 900 } })
await installPendingTimerLedger(page)
let failed = 0
/** 沒量到的格子(story 開不起來 / 等不到工具列):儀器失效,不是產品裁決,也絕不算通過 */
const instrumentFails = []
const rec = (ok, msg) => { console.log(`${ok ? '✓' : '✗'} ${msg}`); if (!ok) failed++ }
/** (6) 次要的收進「⋯」:回傳不符的那幾件(空 = 過) */
const foldProblems = (r, atFloor) => foldRows(r, atFloor).filter(([ok]) => !ok).map(([, why]) => why)
/** 收到底(主按鈕 + 「⋯」)仍放不下的寬度:只比桌機視窗最窄(500)還窄時才准有,只驗全收了、一行、主按鈕還在 */
const belowLeast = (r) => r.contentW + 0.5 < r.minW + r.gap + r.fold.least
const foldRows = (r, atFloor) => (belowLeast(r) ? [
  [!r.desktop, `桌機寬度收到底仍放不下(要 ${Math.round(r.minW + r.gap + r.fold.least)}、只有 ${r.contentW})`],
  [r.fold.items >= 1 && r.fold.hidden === r.fold.items && r.fold.more, '放不下卻沒有全部收進「⋯」'],
  [r.fold.lines === 1, '按鈕折成兩行'],
  [r.fold.main, '帶字的主按鈕不見了或字被切掉'],
] : [
  [r.fold.items >= 1, '沒有一顆包 ToolbarItem'],
  [r.lastRight <= r.contentRight + 1 && r.scrollW <= r.clientW, `最後一顆凸出這一列(${r.lastRight} > ${r.contentRight})`],
  [!r.fold.scroller, `這一列左右捲(${r.fold.scroller})`],
  [r.fold.page <= 1, `整頁被撐寬 ${r.fold.page}px`],
  [r.fold.lines === 1, '按鈕折成兩行'],
  [r.fold.apart >= r.gap - 1, `搜尋框到按鈕只有 ${Math.round(r.fold.apart)},要 ${r.gap}`],
  [r.fold.main, '帶字的主按鈕不見了或字被切掉'],
  [r.fold.hidden === 0 || (r.fold.more && atFloor), r.fold.more ? '搜尋框還沒縮到下限就收了' : '收了卻沒有「⋯」'],
])
/** 一格量到的值 → (1)–(6) 各條的判定(現況與對照組共用同一份判定,對照組才證明得了「這份判定會紅」) */
const judge = (label, r) => {
  const floorDefined = Number.isFinite(r.minW) && r.minW > 0
  return {
    label, fits: r.fits,
    noOverflow: r.scrollW <= r.clientW, // (1)
    aligned: Math.abs(r.lastRight - r.contentRight) <= 1, // (2)
    floorDefined, floorHeld: floorDefined && r.searchW >= r.minW - 1, // (3)
    capHeld: r.searchW <= CAP + 1, // (4)
    folds: r.folds, below: r.folds && belowLeast(r), folded: r.fold.hidden, foldBad: r.folds ? foldProblems(r, r.searchW <= r.minW + 1) : [], // (6)
    roomy: r.contentW >= CAP + r.gap + r.opsW, reachedCap: r.searchW >= CAP - 1, // (5)
    detail: `內容寬 ${r.contentW} / 搜尋 ${r.searchW}(下限 ${r.minW}、上限 ${CAP}) / 操作群 ${r.opsW} / 鈕右 ${r.lastRight} vs 內容右 ${r.contentRight}${r.folds ? ` / 收了 ${r.fold.hidden} 顆、離搜尋框 ${Math.round(r.fold.apart)}` : ''}`,
  }
}
/** 量一輪(sabotage = null 是現況,否則是 SABOTAGES 其中一組);回傳量到的每一格,沒量到的記進 instrumentFails */
async function measurePass(sabotage) {
  const cells = []
  for (const [i, id] of STORIES.entries()) {
    if (!id) { rec(false, `找不到示範 story:${WANT[i]}`); continue }
    const name = id.replace(/^design-system-components-/u, '')
    for (const w of WIDTHS_FOR(id)) {
      const [px, lg] = typeof w === 'string' ? [Number(w.slice(3)), true] : [w, false]
      await page.setViewportSize({ width: px, height: 900 })
      let r
      let floor = NaN
      try {
        const opened = await openStory(page, `${server.origin}/iframe.html?id=${encodeURIComponent(id)}&viewMode=story${lg ? '&globals=density:lg' : ''}`, {
          waitFor: TOOLBAR_READY,
          // 對照組:在靜止判定**之前**注入,量到的是注入之後的穩態(取代舊的「注入後固定睡 100ms」)。
          // 「空間夠不夠」要用**注入前**的下限算(拿掉下限後 computed min-width 變回 auto = NaN,每格都會被判成極窄、對照組永遠不紅);
          // 下限是樣式表給的值,元素一出現就定了,不隨版面變動,所以在這裡讀。上限不讀 computed 值(檔頭 (4):標準是規格的 CAP)。
          beforeSettle: sabotage ? async (p) => {
            floor = await p.evaluate(() => parseFloat(getComputedStyle(document.querySelector('[data-toolbar-search]')).minWidth))
            await p.addStyleTag({ content: sabotage.css })
          } : null,
          settleFrames: 10, probe: PROBE, notFound: server.notFound,
        })
        r = opened.probe
      } catch (error) {
        if (!(error instanceof StoryRenderInstrumentError)) throw error
        console.log(`✗ ${name} @${w}:${error.message}`)
        if (error.kind === 'wait-for-timeout') {
          console.log('  (Storybook 已回報渲染完成、畫面健康,但等不到搜尋框 + 操作群:示範若真的不再消費 DataToolbar,改示範或改本閘的 WANT 清單;這不是「睡不夠久」)')
        }
        instrumentFails.push({ cell: `${sabotage ? `[對照組:${sabotage.name}] ` : ''}${name} @${w}`, detail: error.detail })
        continue
      }
      // 等到之後、靜止當下又不見 = 工具列在渲染完成後被拿掉(不是還沒畫出來)—— 照實報,不猜原因
      if (r.missing) { rec(false, `${name} @${w}:等到工具列之後,版面靜止時 ${r.missing} 又不見了`); continue }
      r.folds = FOLDS(id)
      r.desktop = px >= 500
      if (sabotage) { r.minW = floor; r.fits = r.contentW >= floor + r.gap + r.opsW }
      cells.push(judge(`${name} @${w}`, r))
    }
  }
  return cells
}
/** 看板工具列:沒有用 DataToolbar;主內容區最窄 600、平常放得下,所以把那一列壓到 220(搜尋框下限 + 間距 + 「⋯」= 204)才量得到兩顆都收 */
const BOARD = { id: Object.values(index.entries).find((e) => e.type === 'story' && /appshell-展示--board-view-by-status$/u.test(e.id))?.id, bar: '[data-toolbar][aria-label="Board view actions"]', labels: ['Filter', 'Sort'], titles: { Filter: 'Filters' }, squeeze: 220 }
const PANELS = [...STORIES.filter(FOLDS).map((id) => ({ id, bar: '[data-toolbar-actions] [data-toolbar]', labels: ['篩選', '排序', '欄位顯示'] })), BOARD]
const PANEL_CELLS = PANELS.reduce((sum, p) => sum + p.labels.length, 0)
const REDRAW_CELLS = PANELS.reduce((sum, p) => sum + (FOLDS(p.id) ? p.labels.length : 0), 0)
// 頁面端:頁面那一層有沒有重畫過。每畫一次就給表格一份新的 props 物件(React 記在節點上),跟上次看到的比;找不到表格 = null
const PAGE_REDREW = () => {
  const el = document.querySelector('[data-data-table-outer]'), isTable = (f) => typeof f.type !== 'string' && f.memoizedProps?.columns && f.memoizedProps?.data
  let fiber = el?.[Object.keys(el).find((k) => k.startsWith('__reactFiber$'))]
  while (fiber && !isTable(fiber)) fiber = fiber.return
  while (fiber?.return && isTable(fiber.return)) fiber = fiber.return
  if (!fiber) return null
  const now = [fiber.memoizedProps, fiber.alternate?.memoizedProps].filter(Boolean), before = window.__tableProps ?? now
  window.__tableProps = [...before, ...now]
  return now.some((props) => !before.includes(props))
}
// 對照組用:讓頁面那一層重畫一次(把它第一個值是物件的 state 換成同內容的新物件)= 「開著沒」放在頁面時開一次面板的效果
const REDRAW_PAGE = () => {
  const el = document.querySelector('[data-data-table-outer]')
  for (let f = el?.[Object.keys(el).find((k) => k.startsWith('__reactFiber$'))], past = false; f; f = f.return) {
    past ||= Boolean(f.memoizedProps?.columns && f.memoizedProps?.data)
    for (let hook = past && typeof f.type === 'function' && !f.memoizedProps?.columns ? f.memoizedState : null; hook; hook = hook.next) {
      if (hook.queue?.dispatch && hook.memoizedState && Object.getPrototypeOf(hook.memoizedState) === Object.prototype) { hook.queue.dispatch({ ...hook.memoizedState }); return true }
    }
  }
  return false
}
/** (7) 收進「⋯」的篩選 / 排序 / 欄位顯示:選了打開同一個面板、貼著「⋯」、按 Esc 焦點回「⋯」。(9) 開、關一次面板,頁面與表格不重畫。`broken` = 打開前拿掉「⋯」的記號(面板找不到要貼哪一顆),開著時讓頁面重畫一次 */
async function measurePanels(broken = false) {
  const out = []
  for (const { id, bar, labels, titles, squeeze } of PANELS) {
    if (!id) { instrumentFails.push({ cell: '看板工具列的面板', detail: '找不到示範 story' }); continue }
    const name = id.replace(/^design-system-components-/u, '')
    try {
      await page.setViewportSize({ width: squeeze ? 1280 : 360, height: 900 })
      await openStory(page, `${server.origin}/iframe.html?id=${encodeURIComponent(id)}&viewMode=story`, { waitFor: `${bar} [data-toolbar-trigger]`, settleFrames: 10, notFound: server.notFound })
      const more = await page.evaluateHandle((b) => document.querySelector(`${b} [data-toolbar-trigger]`), bar)
      // 一定要真的收了:沒收的話選單裡沒有這幾項,下面按不到
      const squeezed = squeeze ? await page.evaluate(async ([b, w]) => {
        const el = document.querySelector(b), row = el.parentElement
        // 靠右壓:「⋯」留在平常的位置,左邊才有地方放面板(靠左壓的話面板會被視窗左緣推開)
        Object.assign(row.style, { width: `${w}px`, marginLeft: 'auto' })
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
        return row.scrollWidth <= row.clientWidth + 1
      }, [bar, squeeze]) : true
      // (9) 只看資料表的兩則;看板沒有表格。第一次打開篩選面板會補一列空條件(改到頁面的篩選條件),那一次本來就要重畫,先開一次再開始看
      const watched = FOLDS(id)
      if (watched) {
        await more.click()
        await page.getByRole('menuitem', { name: labels[0], exact: true }).click()
        await page.waitForSelector('[role="dialog"]')
        await page.keyboard.press('Escape')
        await page.waitForSelector('[role="dialog"]', { state: 'detached' })
        await settleAfterInteraction(page, { frames: 10 })
        if (await page.evaluate(PAGE_REDREW) === null) { instrumentFails.push({ cell: `${name} 的表格`, detail: '找不到表格記在節點上的 props(React 換了記法?)' }); continue }
      }
      if (broken) await more.evaluate((el) => el.removeAttribute('data-toolbar-trigger'))
      for (const label of labels) {
        await more.click()
        await page.getByRole('menuitem', { name: label, exact: true }).click()
        await page.waitForSelector('[role="menu"]', { state: 'detached' })
        await settleAfterInteraction(page, { frames: 10 })
        const at = await more.evaluate((el) => {
          const d = document.querySelector('[role="dialog"]')
          if (!d) return null
          const D = d.getBoundingClientRect(), M = el.getBoundingClientRect()
          return { name: d.getAttribute('aria-label') ?? document.getElementById(d.getAttribute('aria-labelledby'))?.textContent, right: Math.round(D.right - M.right), below: Math.round(D.top - M.bottom) }
        })
        if (broken && watched && !(await page.evaluate(REDRAW_PAGE))) instrumentFails.push({ cell: `[對照組] ${name} 的頁面`, detail: '找不到可以叫它重畫的 state' })
        await page.keyboard.press('Escape')
        await settleAfterInteraction(page, { frames: 10 })
        const redrew = watched ? await page.evaluate(PAGE_REDREW) : undefined
        const back = await more.evaluate((el) => document.activeElement === el && !document.querySelector('[role="dialog"]'))
        out.push({ label: `${name}「${label}」`, redrew, ok: !redrew && squeezed && Boolean(at) && at.name === (titles?.[label] ?? label) && Math.abs(at.right) <= 1 && at.below >= 0 && at.below <= 16 && back, detail: `面板 ${JSON.stringify(at)}、焦點${back ? '回' : '沒回'}「⋯」${redrew ? '、頁面連同整張表跟著重畫' : ''}${squeezed ? '' : '、那一列溢出'}` })
      }
    } catch (error) {
      if (!(error instanceof StoryRenderInstrumentError) && !/Timeout/u.test(String(error))) throw error
      instrumentFails.push({ cell: `${name} 的面板`, detail: String(error.message ?? error).split('\n')[0] })
    }
  }
  return out
}
const MARK_CELLS = 3
/** (8) 收進「⋯」的排序套用了 →「⋯」變成按下的樣子、名稱說出「排序」;沒套用、或排序回到列上 → 平常的樣子。`broken` = 套用後把按下的樣子拿掉 */
async function measureMark(broken = false) {
  const id = STORIES.find((s) => /--with-bulk-actions$/u.test(s)), out = []
  if (!id) { instrumentFails.push({ cell: '「⋯」的已套用標示', detail: '找不到示範 story' }); return out }
  const bar = '[data-toolbar-actions] [data-toolbar]'
  const PLAIN = '更多操作|null', MARKED = '更多操作(已套用:排序)|true'
  const read = (b) => { const more = document.querySelector(`${b} [data-toolbar-trigger]`); return `${more?.getAttribute('aria-label')}|${more?.getAttribute('aria-pressed')}` }
  const step = async (label, width, want) => {
    await page.setViewportSize({ width, height: 900 })
    await settleAfterInteraction(page, { frames: 10 })
    if (broken) await page.evaluate((b) => document.querySelector(`${b} [data-toolbar-trigger]`)?.removeAttribute('aria-pressed'), bar)
    const got = await page.evaluate(read, bar)
    out.push({ label: `「⋯」的已套用標示:${label}`, ok: got === want, detail: `量到 ${got}(應為 ${want})` })
  }
  try {
    await page.setViewportSize({ width: 360, height: 900 })
    await openStory(page, `${server.origin}/iframe.html?id=${encodeURIComponent(id)}&viewMode=story`, { waitFor: `${bar} [data-toolbar-trigger]`, settleFrames: 10, notFound: server.notFound })
    await step('收起、沒套用', 360, PLAIN)
    await page.getByRole('columnheader', { name: /SKU/u }).first().click()
    await step('收起、排序套用中', 360, MARKED)
    await step('放寬、排序回到列上', 1000, PLAIN)
  } catch (error) {
    if (!(error instanceof StoryRenderInstrumentError) && !/Timeout/u.test(String(error))) throw error
    instrumentFails.push({ cell: '「⋯」的已套用標示', detail: String(error.message ?? error).split('\n')[0] })
  }
  return out
}
// 對照組各自「紅」的定義 = 它要證明會紅的那幾條(與 SABOTAGES 同序)
const SABOTAGE_RED = [(c) => c.fits && !(c.noOverflow && c.aligned), (c) => !c.capHeld, (c) => c.foldBad.length > 0, (c) => c.foldBad.some((why) => why.includes('兩行'))]
if (SELFTEST) {
  const reds = []
  for (const [k, s] of (mine('搜尋框') ? SABOTAGES : []).entries()) {
    console.log(`— 對照組「${s.name}」:注入 ${s.css} → 預期 ${s.expect} 紅`)
    let n = 0
    for (const c of await measurePass(s)) {
      const red = SABOTAGE_RED[k](c)
      if (red) n++
      console.log(`  · ${c.label}:${red ? '紅(對照組預期)' : c.fits ? '仍綠' : '極窄'} | ${c.detail}`)
    }
    reds.push(n)
  }
  const panelReds = mine('搜尋框') ? (await measurePanels(true)).filter((c) => !c.ok) : []
  for (const c of panelReds) console.log(`  · 面板 ${c.label}:紅(對照組預期)| ${c.detail}`)
  const markReds = mine('搜尋框') ? (await measureMark(true)).filter((c) => !c.ok) : []
  for (const c of markReds) console.log(`  · ${c.label}:紅(對照組預期)| ${c.detail}`)
  // 「收合」段的對照組:每一個各改掉一處修正(COLLAPSE_PATCHES)→ 各自必有格子在它要證明的那一條紅
  const collapseReds = []
  for (const patch of mine('收合') ? COLLAPSE_PATCHES : []) {
    console.log(`— 對照組「${patch.name}」:改寫 story 程式的 ${patch.where} → 預期 ${patch.expect} 紅`)
    const sab = await measureCollapse(patch)
    let reds = 0
    if (sab.instrument) instrumentFails.push({ cell: `[對照組:${patch.name}] 掃描`, detail: sab.instrument })
    else {
      for (const c of sab.cells) if (patch.red(c)) {
        reds++
        if (reds <= 3) console.log(`  · 框寬 ${c.w}px:紅(對照組預期)| ${c.detail}`)
      }
      console.log(`  改寫 ${collapsePatched} 處;${sab.cells.length} 格裡 ${reds} 格紅`)
    }
    collapseReds.push(reds)
  }
  // 「收文字」段的對照組:每一個各改掉一處(LABEL_PATCHES)→ 各自必有格子(或焦點)在它要證明的那一條紅
  const labelReds = []
  for (const patch of mine('收文字') ? LABEL_PATCHES : []) {
    console.log(`— 對照組「${patch.name}」:改寫 story 程式的 ${patch.where} → 預期 ${patch.expect} 紅`)
    const sab = await measureLabel(patch)
    let reds = 0
    if (sab.instrument) instrumentFails.push({ cell: `[對照組:${patch.name}] 掃描`, detail: sab.instrument })
    else if (patch.redFocus) {
      const f = judgeLabelFocus(sab.focus)
      if (sab.focus && !f.f1) reds++
      console.log(`  改寫 ${collapsePatched} 處;焦點${reds ? '紅(對照組預期)' : '仍綠'} | ${f.detail}`)
    } else {
      for (const c of sab.cells) if (patch.red(c)) {
        reds++
        if (reds <= 3) console.log(`  · 框寬 ${c.w}px:紅(對照組預期)| ${c.detail}`)
      }
      console.log(`  改寫 ${collapsePatched} 處;${sab.cells.length} 格裡 ${reds} 格紅`)
    }
    labelReds.push(reds)
  }
  // 「標題列」段的對照組(TITLE_SABOTAGES):三組注入樣式 + 一組改寫 hook → 各自必有格子在它要證明的那一條紅
  const titleReds = []
  for (const s of TITLE_SABOTAGES.filter((s) => mine(s.patch ? '標題列(改寫程式)' : '標題列(注入樣式)'))) {
    console.log(`— 對照組「${s.name}」:${s.patch ? `改寫 story 程式的 ${s.where}` : `注入 ${s.css}`} → 預期 ${s.expect} 紅`)
    const sab = await measureTitleRow(s)
    let n = 0
    if (sab.instrument) instrumentFails.push({ cell: `[對照組:${s.name}] 掃描`, detail: sab.instrument })
    else {
      for (const c of sab.cells) if (s.red(c)) {
        n++
        if (n <= 3) console.log(`  · ${c.dir} 框寬 ${c.w}px:紅(對照組預期)| ${titleProblems(c).join(';')}${titleDetail(c)}`)
      }
      console.log(`  ${s.patch ? `改寫 ${collapsePatched} 處;` : ''}${sab.cells.length} 格裡 ${n} 格 ${s.expect} 紅`)
    }
    titleReds.push(n)
  }
  // 斷點案的對照組(TITLE_BP_PATCH):hook 跨過斷點不重量 → 跨過來的格子 T4 / T6 紅
  let bpReds = 0
  if (mine('斷點')) {
    console.log(`— 對照組「${TITLE_BP_PATCH.name}」:改寫 story 程式的 ${TITLE_BP_PATCH.where} → 預期 ${TITLE_BP_PATCH.expect} 紅`)
    const sab = await measureTitleBreakpoint(TITLE_BP_PATCH)
    if (sab.instrument) instrumentFails.push({ cell: `[對照組:${TITLE_BP_PATCH.name}] 掃描`, detail: sab.instrument })
    else {
      for (const c of sab.cells) if (TITLE_BP_PATCH.red(c)) {
        bpReds++
        if (bpReds <= 3) console.log(`  · ${c.dir} 框寬 ${c.w}px:紅(對照組預期)| ${titleProblems(c).join(';')}${titleDetail(c)}`)
      }
      console.log(`  改寫 ${collapsePatched} 處;${sab.cells.length} 格裡 ${bpReds} 格 ${TITLE_BP_PATCH.expect} 紅`)
    }
  }
  // 「會縮的子項」段的對照組(SHRINK_SABOTAGES):修前 hook + 拿掉下拉的下限 → 各自必有格子在它要證明的那一條紅
  const shrinkReds = []
  for (const s of mine('會縮的子項') ? SHRINK_SABOTAGES : []) {
    console.log(`— 對照組「${s.name}」:${s.patch ? `改寫 story 程式的 ${s.where}` : `注入 ${s.css}`} → 預期 ${s.expect} 紅`)
    const sab = await measureShrinkRow(s)
    let n = 0
    if (sab.instrument) instrumentFails.push({ cell: `[對照組:${s.name}] 掃描`, detail: sab.instrument })
    else {
      for (const c of sab.cells) if (s.red(c)) {
        n++
        if (n <= 3) console.log(`  · ${c.dir} 框寬 ${c.w}px:紅(對照組預期)| ${shrinkProblems(c).join(';')}${shrinkDetail(c)}`)
      }
      console.log(`  ${s.patch ? `改寫 ${collapsePatched} 處;` : ''}${sab.cells.length} 格裡 ${n} 格 ${s.expect} 紅`)
    }
    shrinkReds.push(n)
  }
  // 「StrictMode」段的對照組(STRICT_PATCHES):打包前改寫 hook 原始碼 → 各自必有格子 M1 或 M3 紅(不還焦點那一個是 M4)
  const strictReds = []
  for (const patch of mine('StrictMode') ? STRICT_PATCHES : []) {
    console.log(`— 對照組「${patch.name}」:改寫 hook 原始碼 ${patch.edits.length} 處 → 預期 ${patch.expect} 紅`)
    const sab = await measureStrict(patch)
    let n = 0
    if (sab.instrument) instrumentFails.push({ cell: `[對照組:${patch.name}] 掛載`, detail: sab.instrument })
    else {
      for (const c of sab.cells) if (patch.red ? patch.red(c) : !c.m1 || !c.m3) {
        n++
        if (n <= 3) console.log(`  · ${c.label}:紅(對照組預期)${strictDetail(c)}`)
      }
      console.log(`  ${sab.cells.length} 格裡 ${n} 格 ${patch.expect} 紅`)
    }
    strictReds.push(n)
  }
  // 「直向」段的對照組:各自必有它要證明的那一種格子紅
  const verticalReds = []
  for (const patch of mine('直向') ? VERTICAL_PATCHES : []) {
    const sab = await measureVertical(patch)
    if (sab.instrument) instrumentFails.push({ cell: `[對照組:${patch.name}] 掛載`, detail: sab.instrument })
    verticalReds.push((sab.cells ?? []).filter((c) => c.kind === patch.kind && !c.pass).length)
  }
  // C8 對照組:getComputedStyle 的 width 換成畫面上的寬(= 修前量法)→ 縮放中掛載與不縮放掛載的收起數至少一格不同
  let scaleReds = 0
  let samplingReds = 0 // 對照組:隔一個門檻量一次(= 0.1.0-beta.168 前)→ 沒取樣到的門檻要被點名
  if (mine('縮放')) console.log('— 對照組「收合:量畫面上的寬(修前量法)」:縮放中掛載 vs 不縮放掛載 → 預期 C8 紅')
  const base = mine('縮放') ? await measureCollapse(null) : null
  if (!base) { /* 這一段在別片 */ } else if (base.instrument) instrumentFails.push({ cell: '[對照組:縮放] 掃描', detail: base.instrument })
  else {
    const widths = scaleSampleWidths(base.cells)
    const everyOther = collapseEdges(base.cells).filter((_, i) => i % 2 === 0).flatMap((w) => SCALE_SAMPLES_PER_EDGE.map((d) => w + d))
    if (unsampledEdges(base.cells, widths).length === 0) samplingReds = unsampledEdges(base.cells, everyOther).length
    // 另開一個瀏覽器(同一個瀏覽器開第二個分頁在本機沙箱會被關掉;init script 也不能汙染正式那一頁)
    const vbrowser = await launchBrowser()
    const vpage = await vbrowser.newPage({ viewport: { width: 1280, height: 900 } })
    await installPendingTimerLedger(vpage)
    await vpage.addInitScript(VISUAL_WIDTH_INIT)
    const got = await measureScaleMount(vpage, widths)
    await closeBrowserBetweenRounds(vbrowser)
    if (got.instrument) instrumentFails.push({ cell: '[對照組:縮放] 掛載', detail: got.instrument })
    else {
      for (const r of got.rows) if (r.scaled !== r.plain) { scaleReds++; if (scaleReds <= 5) console.log(`  · 框寬 ${r.w}px:不縮放收 ${r.plain}、縮放中掛載收 ${r.scaled}(對照組預期)`) }
      console.log(`  取樣 ${got.rows.length} 個寬裡 ${scaleReds} 個不同`)
    }
  }
  await closeBrowserBetweenRounds(browser)
  await server.stop()
  if (instrumentFails.length) {
    console.log(`✗ ${INSTRUMENT_FAIL_MARKER}:${instrumentFails.length} 格沒量到 —— 紅的不全是對照組造成的,不能宣稱「紅得對」:`)
    for (const f of instrumentFails) console.log(`  · ${f.cell}:${f.detail}`)
  }
  for (const [k, s] of (mine('搜尋框') ? SABOTAGES : []).entries()) {
    console.log(reds[k] >= 1 ? `✓ selftest:對照組「${s.name}」讓 ${reds[k]} 格 ${s.expect} 紅,量具會紅` : `✗ selftest:對照組「${s.name}」沒有任何一格 ${s.expect} 紅 —— 量具無效`)
  }
  if (mine('搜尋框')) console.log(markReds.length === 1 ? '✓ selftest:對照組「套用了,⋯ 沒有按下的樣子」(8) 紅' : `✗ selftest:對照組「套用了,⋯ 沒有按下的樣子」應紅 1 格,量到 ${markReds.length}`)
  const redrawReds = panelReds.filter((c) => c.redrew).length
  if (mine('搜尋框')) console.log(redrawReds === REDRAW_CELLS ? `✓ selftest:對照組「開面板時頁面重畫一次」${REDRAW_CELLS} 次都 (9) 紅` : `✗ selftest:對照組「開面板時頁面重畫一次」應 ${REDRAW_CELLS} 次 (9) 紅,量到 ${redrawReds} 次 —— 量具無效`)
  if (mine('搜尋框')) console.log(panelReds.length === PANEL_CELLS ? `✓ selftest:對照組「面板找不到⋯」讓 ${PANEL_CELLS} 次打開都 (7) 紅,量具會紅` : `✗ selftest:對照組「面板找不到⋯」應讓 ${PANEL_CELLS} 次打開都 (7) 紅,量到 ${panelReds.length} 次 —— 量具無效`)
  for (const [n, patch] of (mine('收合') ? COLLAPSE_PATCHES : []).entries()) {
    console.log(collapseReds[n] >= 1 ? `✓ selftest:對照組「${patch.name}」讓 ${collapseReds[n]} 格 ${patch.expect} 紅,量具會紅` : `✗ selftest:對照組「${patch.name}」沒有任何一格 ${patch.expect} 紅 —— 量具無效`)
  }
  if (mine('縮放')) console.log(scaleReds >= 1 ? `✓ selftest:對照組「收合:量畫面上的寬」讓 ${scaleReds} 個寬 C8 紅,量具會紅` : '✗ selftest:對照組「收合:量畫面上的寬」沒有任何一個寬 C8 紅 —— 量具無效')
  if (mine('縮放')) console.log(samplingReds >= 1 ? `✓ selftest:對照組「收合:隔一個門檻量一次」點名 ${samplingReds} 個沒取樣的門檻,全部取樣時 0 個` : '✗ selftest:對照組「收合:隔一個門檻量一次」沒有點名任何門檻 —— 量具無效')
  for (const [n, patch] of (mine('收文字') ? LABEL_PATCHES : []).entries()) {
    console.log(labelReds[n] >= 1 ? `✓ selftest:對照組「${patch.name}」讓 ${labelReds[n]} ${patch.redFocus ? '次焦點' : '格'} ${patch.expect} 紅,量具會紅` : `✗ selftest:對照組「${patch.name}」沒有讓 ${patch.expect} 紅 —— 量具無效`)
  }
  for (const [n, s] of (TITLE_SABOTAGES.filter((s) => mine(s.patch ? '標題列(改寫程式)' : '標題列(注入樣式)'))).entries()) {
    console.log(titleReds[n] >= 1 ? `✓ selftest:對照組「${s.name}」讓 ${titleReds[n]} 格 ${s.expect} 紅,量具會紅` : `✗ selftest:對照組「${s.name}」沒有任何一格 ${s.expect} 紅 —— 量具無效`)
  }
  if (mine('斷點')) console.log(bpReds >= 1 ? `✓ selftest:對照組「${TITLE_BP_PATCH.name}」讓 ${bpReds} 格 ${TITLE_BP_PATCH.expect} 紅,量具會紅` : `✗ selftest:對照組「${TITLE_BP_PATCH.name}」沒有任何一格 ${TITLE_BP_PATCH.expect} 紅 —— 量具無效`)
  for (const [n, s] of (mine('會縮的子項') ? SHRINK_SABOTAGES : []).entries()) {
    console.log(shrinkReds[n] >= 1 ? `✓ selftest:對照組「${s.name}」讓 ${shrinkReds[n]} 格 ${s.expect} 紅,量具會紅` : `✗ selftest:對照組「${s.name}」沒有任何一格 ${s.expect} 紅 —— 量具無效`)
  }
  for (const [n, patch] of (mine('StrictMode') ? STRICT_PATCHES : []).entries()) {
    console.log(strictReds[n] >= 1 ? `✓ selftest:對照組「${patch.name}」讓 ${strictReds[n]} 格 ${patch.expect} 紅,量具會紅` : `✗ selftest:對照組「${patch.name}」沒有任何一格 ${patch.expect} 紅 —— 量具無效`)
  }
  for (const [n, patch] of (mine('直向') ? VERTICAL_PATCHES : []).entries()) {
    console.log(verticalReds[n] >= 1 ? `✓ selftest:對照組「${patch.name}」讓 ${verticalReds[n]} 格 ${patch.kind} 紅,量具會紅` : `✗ selftest:對照組「${patch.name}」沒有任何一格 ${patch.kind} 紅 —— 量具無效`)
  }
  process.exit(verticalReds.every((n) => n >= 1) && reds.every((n) => n >= 1) && (!mine('搜尋框') || (panelReds.length === PANEL_CELLS && redrawReds === REDRAW_CELLS && markReds.length === 1)) && collapseReds.every((n) => n >= 1) && (!mine('縮放') || (scaleReds >= 1 && samplingReds >= 1)) && labelReds.every((n) => n >= 1) && titleReds.every((n) => n >= 1) && (!mine('斷點') || bpReds >= 1) && shrinkReds.every((n) => n >= 1) && strictReds.every((n) => n >= 1) && instrumentFails.length === 0 ? 0 : 1)
}
const cells = await measurePass(null)
const panels = await measurePanels()
const marks = await measureMark()
const collapse = await measureCollapse(null)
// C8:祖先縮放中掛載的收起數 = 不縮放掛載(取樣寬由這一輪掃描的門檻決定)
const scaleMount = collapse.instrument ? null : await measureScaleMount(page, scaleSampleWidths(collapse.cells))
// 「收文字」段(檔頭 L1–L7、F1–F2)
const label = await measureLabel(null)
// 「標題列」段(檔頭 T1–T8)
const titleRow = await measureTitleRow(null)
// 「標題列」段的斷點案(檔頭 TB)
const titleBp = await measureTitleBreakpoint(null)
// 「會縮的子項」段(檔頭 S)
const shrinkRow = await measureShrinkRow(null)
// 「StrictMode」段(檔頭 M1–M3;不開 story,hook 原始碼 + React 開發版)
const strictMode = await measureStrict(null)
const vertical = await measureVertical(null)
await closeBrowserBetweenRounds(browser)
await server.stop()
// 「收合」段(檔頭 C1–C5):逐格判,只印失敗的格子與總結(掃描 600 多格)
if (collapse.instrument) instrumentFails.push({ cell: '收合 掃描', detail: collapse.instrument })
else {
  let bad = 0
  for (const c of collapse.cells) {
    const problems = COLLAPSE_CHECKS.filter(([key]) => !c[key]).map(([, label]) => label)
    if (problems.length) { bad++; if (bad <= 10) rec(false, `收合 框寬 ${c.w}px:${problems.join(';')} | ${c.detail}`); else failed++ }
  }
  const missing = collapseCoverage(collapse.cells)
  if (missing.length) instrumentFails.push({ cell: '收合 覆蓋', detail: `掃描沒看到:${missing.join('、')}(沒量到 ≠ 沒問題)` })
  const tightCells = collapse.cells.filter((c) => c.tight).length
  const exhaustedCells = collapse.cells.filter((c) => c.exhausted).length
  if (exhaustedCells) console.log(`  · 收合:${exhaustedCells} 格是能收的都收了仍放不下的極窄寬度(只剩群組代表、觸發鈕與分隔線,C1 不判、C7 旗標為真;第七節「空間極端不足」以下由消費端自己定義)`)
  rec(bad === 0, `收合:${collapse.cells.length} 格(框寬 ${COLLAPSE_SWEEP.from}→${COLLAPSE_SWEEP.to}px)全部不溢出、依 priority 收、觸發鈕只在該組有收時出現(常駐的一律在)、全部放得下不收(其中「放得下但連觸發鈕就放不下」${tightCells} 格)、不多收、群組代表不收、沒有孤立的按鈕、旗標與量到的一致(${collapse.cells.filter((c) => c.flag).length} 格收完仍放不下)${bad ? `(${bad} 格失敗)` : ''}`)
}
if (scaleMount?.instrument) instrumentFails.push({ cell: '收合 縮放掛載', detail: scaleMount.instrument })
else if (scaleMount) {
  const diff = scaleMount.rows.filter((r) => r.scaled !== r.plain)
  for (const r of diff.slice(0, 10)) rec(false, `收合 C8 框寬 ${r.w}px:不縮放掛載收 ${r.plain} 顆、祖先 scale(.95) 中掛載收 ${r.scaled} 顆(量法受縮放影響;lib/layout-box.ts)`)
  if (diff.length > 10) failed += diff.length - 10
  const unsampled = unsampledEdges(collapse.cells, scaleMount.rows.map((r) => r.w))
  if (unsampled.length) rec(false, `收合 C8:${unsampled.length} 個門檻沒有整組取樣(框寬 ${unsampled.join('、')}px)—— 每個門檻都要量,不抽樣`)
  if (!scaleMount.rows.length) instrumentFails.push({ cell: '收合 縮放掛載', detail: '掃描沒有任何門檻可取樣(沒量到 ≠ 沒問題)' })
  else rec(diff.length === 0, `收合 C8:${scaleMount.rows.length} 個門檻附近的寬,祖先縮放中掛載與不縮放掛載收起數相同`)
}
if (label.instrument) instrumentFails.push({ cell: '收文字 掃描', detail: label.instrument })
else {
  let bad = 0
  for (const c of label.cells) {
    const problems = LABEL_CHECKS.filter(([key]) => !c[key]).map(([, msg]) => msg)
    if (problems.length) { bad++; if (bad <= 10) rec(false, `收文字 框寬 ${c.w}px:${problems.join(';')} | ${c.detail}`); else failed++ }
  }
  const missing = labelCoverage(label.cells, label.focus)
  if (missing.length) instrumentFails.push({ cell: '收文字 覆蓋', detail: `掃描沒看到:${missing.join('、')}(沒量到 ≠ 沒問題)` })
  rec(bad === 0, `收文字:${label.cells.length} 格(框寬 ${LABEL_SWEEP.from}→${LABEL_SWEEP.to}px)全部不溢出、照規格順序先收成圖示再收進「…」、只剩圖示的讀屏名 = 原本的字且有 Tooltip、全部放得下不收、不多收、「…」只在有收起時出現、工具操作不動、旗標與量到的一致(${label.cells.filter((c) => c.icons.length).length} 格有只剩圖示的、${label.cells.filter((c) => c.flag).length} 格收完仍放不下)${bad ? `(${bad} 格失敗)` : ''}`)
  if (label.focus) {
    const f = judgeLabelFocus(label.focus)
    rec(f.f1, `收文字 F1 換樣子時焦點留在那一顆(縮成只剩圖示、放寬回有字都在它身上)| ${f.detail}`)
    rec(f.f2, `收文字 F2 只剩圖示時鍵盤焦點的 Tooltip 念原本的字 | ${f.detail}`)
  }
}
if (titleRow.instrument) instrumentFails.push({ cell: '標題列 掃描', detail: titleRow.instrument })
else {
  let bad = 0
  if (!(Number.isFinite(titleRow.floor) && titleRow.floor > 0)) rec(false, `標題列:標題沒有明確下限(computed min-width = ${titleRow.floor})—— action-bar.spec.md 七「搜尋框 / 標題」`)
  for (const c of titleRow.cells) {
    const problems = titleProblems(c)
    if (problems.length) { bad++; if (bad <= 10) rec(false, `標題列 ${c.dir} 框寬 ${c.w}px:${problems.join(';')}${titleDetail(c)}`); else failed++ }
  }
  const missing = titleCoverage(titleRow.cells)
  if (missing.length) instrumentFails.push({ cell: '標題列 覆蓋', detail: `掃描沒看到:${missing.join('、')}(沒量到 ≠ 沒問題)` })
  rec(bad === 0, `標題列:${titleRow.cells.length} 格(框寬 ${TITLE_SWEEP.from}→${TITLE_SWEEP.to}→${TITLE_SWEEP.from}px,${titleRow.sets.length} 組按鈕〔${titleRow.sets.join(' / ')}〕× 短 / 長標題同寬)每組兩列按鈕同一階、標題不比下限 ${titleRow.floor}px 窄、標題右緣 = 第一顆按鈕左緣 − loose、列不溢出、按鈕不被擠、照規格順序收且退回一步就放不下(縮放兩向)、只剩圖示的讀屏名與 Tooltip 對、旗標與量到的一致(長標題截斷而按鈕全有字 ${titleRow.cells.filter((c) => c.pairs.some((p) => p.long.truncated && p.long.k === 0)).length} 格、${titleRow.cells.filter((c) => c.pairs.some((p) => p.short.flag)).length} 格收完仍放不下)${bad ? `(${bad} 格失敗)` : ''}`)
}
if (titleBp.instrument) instrumentFails.push({ cell: '標題列 斷點案', detail: titleBp.instrument })
else {
  let bad = 0
  for (const c of titleBp.cells) {
    const problems = titleProblems(c)
    if (problems.length) { bad++; if (bad <= 10) rec(false, `標題列 斷點案 ${c.dir} 框寬 ${c.w}px(下限 ${titleBp.floor[c.side]}):${problems.join(';')}${titleDetail(c)}`); else failed++ }
  }
  const missing = titleBreakpointCoverage(titleBp.cells)
  if (missing.length) instrumentFails.push({ cell: '標題列 斷點案 覆蓋', detail: `掃描沒看到:${missing.join('、')}(沒量到 ≠ 沒問題)` })
  rec(bad === 0, `標題列 斷點案:${titleBp.cells.length} 格(視窗 ${TITLE_BP.below} / ${TITLE_BP.above}px 讀到下限 ${titleBp.floor.below} / ${titleBp.floor.above}px;框寬 ${TITLE_BP.from}→${TITLE_BP.to}→${TITLE_BP.from}px 每 ${TITLE_BP.step}px,每個寬:寬變了到 → 跨斷點 → 跨回來)每一格照當下那一側的下限 T1–T8 全過(跨過來的 ${titleBp.cells.filter((c) => c.how === '跨').length} 格 —— 框寬不變、只有下限變)${bad ? `(${bad} 格失敗)` : ''}`)
}
if (shrinkRow.instrument) instrumentFails.push({ cell: '會縮的子項 掃描', detail: shrinkRow.instrument })
else {
  let bad = 0
  for (const c of shrinkRow.cells) {
    const problems = shrinkProblems(c)
    if (problems.length) { bad++; if (bad <= 10) rec(false, `會縮的子項 ${c.dir} 框寬 ${c.w}px:${problems.join(';')}${shrinkDetail(c)}`); else failed++ }
  }
  const missing = shrinkCoverage(shrinkRow.cells)
  if (missing.length) instrumentFails.push({ cell: '會縮的子項 覆蓋', detail: `掃描沒看到:${missing.join('、')}(沒量到 ≠ 沒問題)` })
  rec(bad === 0, `會縮的子項:${shrinkRow.cells.length} 格(框寬 ${SHRINK_SWEEP.from}→${SHRINK_SWEEP.to}→${SHRINK_SWEEP.from}px,兩個下拉〔下限 ${shrinkRow.floors.join(' / ')}px〕+ 撐開的空白 + 兩顆能只剩圖示的按鈕,短 / 長值同寬)兩列按鈕同一階、下拉先縮到下限按鈕才收(以下限計放得下就不收、退回一步就放不下,縮放兩向)、下拉不比下限窄、沒有子項下限是 0、列不溢出、按鈕不被擠、只剩圖示的讀屏名與 Tooltip 對、旗標與量到的一致(長值下拉在縮而按鈕全有字 ${shrinkRow.cells.filter((c) => c.pairs.some((p) => p.long.k === 0 && !p.long.atSelectFloor)).length} 格、下拉在下限且按鈕已收 ${shrinkRow.cells.filter((c) => c.pairs.some((p) => p.long.k >= 1 && p.long.atSelectFloor)).length} 格)${bad ? `(${bad} 格失敗)` : ''}`)
}
if (strictMode.instrument) instrumentFails.push({ cell: 'StrictMode 掛載', detail: strictMode.instrument })
else {
  let bad = 0
  for (const c of strictMode.cells) {
    const problems = STRICT_CHECKS.filter(([key]) => !c[key]).map(([, msg]) => msg)
    if (problems.length) { bad++; rec(false, `StrictMode ${c.label}:${problems.join(';')}${strictDetail(c)}`) }
  }
  const missing = strictCoverage(strictMode.cells)
  if (missing.length) instrumentFails.push({ cell: 'StrictMode 覆蓋', detail: `沒量到:${missing.join('、')}(沒量到 ≠ 沒問題)` })
  rec(bad === 0, `StrictMode:${strictMode.cells.length} 格(${STRICT_SETS.map((s) => `${s.set} ${s.widths.join(' / ')}px`).join(';')};每格同一個元素 / 重掛)React 開發版 StrictMode 掛載的結果 = 非 StrictMode = 照規格排出的那一階,最後看得見的項目中途沒被藏過,換樣子後焦點還在那一顆${bad ? `(${bad} 格失敗)` : ''}`)
}
if (vertical.instrument) instrumentFails.push({ cell: '直向', detail: vertical.instrument })
else {
  const wrong = vertical.cells.filter((c) => !c.pass)
  for (const c of wrong) rec(false, `直向 ${c.kind} ${c.label}:應 ${c.expect} / 實得 ${c.got}`)
  const missing = verticalCoverage(vertical.cells)
  if (missing.length) instrumentFails.push({ cell: '直向 覆蓋', detail: `沒量到:${missing.join('、')}(沒量到 ≠ 沒問題)` })
  rec(wrong.length === 0, `直向:${vertical.cells.length} 格(高 ${RAIL.heights.join(' / ')}px × 直接掛 / 變矮再變高 / 內建群變高 / 商店入口後來才出現)收起的都是放得下的最少收法${wrong.length ? `(${wrong.length} 格失敗)` : ''}`)
}
let tight = 0, roomy = 0
const folded = new Set()
for (const c of cells) {
  if (!c.floorDefined) { rec(false, `${c.label}:搜尋框沒有明確下限(computed min-width = auto)—— 這正是修前的病 | ${c.detail}`); continue }
  const problems = []
  if (c.fits && !c.noOverflow) problems.push('(1) 列溢出')
  if (c.fits && !c.aligned) problems.push('(2) 最後一顆操作鈕右緣 ≠ 內容右緣')
  if (!c.floorHeld) problems.push('(3) 搜尋框比下限窄')
  if (!c.capHeld) problems.push(`(4) 搜尋框比規格上限 ${CAP}px 寬`)
  if (c.roomy && !c.reachedCap) problems.push(`(5) 空間放得下上限,搜尋框卻沒撐到 ${CAP}px`)
  if (c.foldBad.length) problems.push(`(6) 次要的沒有照規格收進「⋯」:${c.foldBad.join('、')}`)
  if (c.folded) folded.add(c.label)
  if (c.roomy) roomy++
  if (!c.fits) tight++
  const claim = c.below ? `收到底仍放不下(比桌機視窗最窄 500 還窄):次要的 ${c.folded} 顆全收在「⋯」、一行、主按鈕保留字;跟搜尋框的間距不夠` : c.fits
    ? `列不溢出、最後一顆操作鈕右緣 = 內容右緣、下限 ≤ 搜尋框 ≤ 上限${c.roomy ? '、空間夠所以撐到上限' : ''}${c.folds ? `;${c.folded ? `次要的 ${c.folded} 顆收在「⋯」` : '全部攤開'}、一行、主按鈕保留字、不左右捲` : ''}`
    : '空間連下限都放不下(已知極窄極限,操作鈕收合另案),搜尋框仍守住下限、不超過上限'
  rec(problems.length === 0, `${c.label}:${claim}${problems.length ? `(失敗:${problems.join(';')})` : ''} | ${c.detail}`)
}
if (instrumentFails.length) {
  console.log(`✗ ${INSTRUMENT_FAIL_MARKER}:${instrumentFails.length} 格沒量到 —— 不是產品裁決,但這次不能宣稱工具列合規:`)
  for (const f of instrumentFails) console.log(`  · ${f.cell}:${f.detail}`)
}
// 每一格都要有下落:量到,或以儀器失效記名(上方已紅)—— 兩者都沒有的格子才是這裡要抓的「靜默消失」
const CELLS = STORIES.reduce((sum, id) => sum + WIDTHS_FOR(id).length, 0)
rec(cells.length + instrumentFails.length === CELLS, `取樣:${cells.length} 格${instrumentFails.length ? `(另 ${instrumentFails.length} 格沒量到,已記儀器失效)` : ''}(需 ${STORIES.length} 支示範 × 各自的寬度 = ${CELLS} 格)`)
// (5) 至少量到一格:沒有任何一格放得下上限時,「撐到上限」這一半從沒被驗過 —— 沒量到 ≠ 沒問題(M37)
rec(roomy >= 1, `空間放得下上限 ${CAP}px 的格子量到 ${roomy} 格(至少要 1 格,(5)「撐到上限」才算驗過)`)
// (6) 兩則各自都要在最窄兩格量到「收了」:一顆都沒收 = 那兩格沒有驗到(操作鈕變少、寬度改了),不算過
const wantFolded = STORIES.filter(FOLDS).flatMap((id) => [320, 360].map((w) => `${id.replace(/^design-system-components-/u, '')} @${w}`))
const unfolded = wantFolded.filter((l) => !folded.has(l))
rec(wantFolded.length === 4 && unfolded.length === 0, `連下限都放不下時次要的收進「⋯」:兩則 × 320 / 360 都量到有收${unfolded.length ? `(沒收:${unfolded.join('、')})` : ''}`)
for (const c of panels) rec(c.ok, `收進「⋯」的 ${c.label}:打開同一個面板、貼著「⋯」、Esc 後焦點回「⋯」${c.redrew === undefined ? '' : '、頁面不重畫'} | ${c.detail}`)
for (const c of marks) rec(c.ok, `${c.label} | ${c.detail}`)
rec(marks.length === MARK_CELLS, `「⋯」的已套用標示:量到 ${marks.length} 格(收起沒套用、收起有套用、放回來 = ${MARK_CELLS})`)
rec(panels.length === PANEL_CELLS, `面板:量到 ${panels.length} 次(資料表兩則各 3 顆 + 看板 2 顆 = ${PANEL_CELLS})`)
if (tight) console.log(`  · ${tight} 格是空間連下限都放不下的極窄組合(只驗下限守住、不超過上限;action-bar.spec.md 七:本輪不收合搜尋框)`)
console.log(failed || instrumentFails.length ? `✗ action-bar-toolbar ${failed} 條失敗、${instrumentFails.length} 格沒量到(SSOT:action-bar.spec.md 七「搜尋框 / 標題」「群組溢出的操作列」)` : `✅ action-bar-toolbar PASS(${cells.length} 格,上限 ${CAP}px 讀自規格;收合 ${collapse.cells?.length ?? 0} 格;收文字 ${label.cells?.length ?? 0} 格;標題列 ${titleRow.cells?.length ?? 0} 格;標題列斷點案 ${titleBp.cells?.length ?? 0} 格;會縮的子項 ${shrinkRow.cells?.length ?? 0} 格;StrictMode ${strictMode.cells?.length ?? 0} 格)`)
process.exit(failed || instrumentFails.length ? 1 : 0)
