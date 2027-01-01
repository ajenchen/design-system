#!/usr/bin/env node
// @font-independent: Range 只用來找標題裡「計畫」兩個字的中心點當成點擊位置,不量寬度、不比位置,不依賴中文字寬(BL-276;判準見 scripts/lib/cjk-font-probe.mjs 檔頭)
/**
 * @implements packages/design-system/src/patterns/overlay-surface/overlay-surface.spec.md#A11y 預設 「浮層疊浮層時點外面與 Esc 一樣一層一層關」
 * @implements packages/design-system/src/patterns/overlay-surface/overlay-surface.spec.md#A11y 預設 「**剛打開就按在外面也算**:Radix 掛上後要等一個計時器才開始聽,主執行緒忙時緊接著的那一下沒有人收到 → 不擋背景的浮層(選單、Popover 與用它做的下拉 / 日曆)由 `../../lib/overlay-early-press.ts` 補上、照同一個順序處理;Dialog / Sheet 不補(這麼早的一下是衝著蓋住前的畫面按的)。閘 `scripts/gates/browser/overlay-nested-dismiss-invariant.mjs` 的 `*-blank-at-open`。」
 * @implements packages/design-system/ds-canonical/references/keyboard-model-canonical.md#`Esc` 一次只關最內層 「**一次 `Esc` 只關焦點所在的那一個暫時性浮層**」
 * @implements packages/design-system/ds-canonical/references/keyboard-model-canonical.md#`Esc` 一次只關最內層 「剛打開那一刻還沒重繪,上下兩層都以為自己是最上層,所以 `Esc` 一到,`lib/overlay-escape.ts` 先請各層重判,再交給最上層」
 * @implements packages/design-system/ds-canonical/references/keyboard-model-canonical.md#`Esc` 一次只關最內層 「正在收起的(這一下交給下一層,不等收起動畫播完)」
 * @implements packages/design-system/ds-canonical/references/keyboard-model-canonical.md#`Esc` 一次只關最內層 「按下之後才打開的(不會一打開就被這一下關掉)」
 * @implements packages/design-system/src/components/Dialog/dialog.spec.md#疊層(對話框再開對話框) 「Esc 與點外面只關最上面那一層;關掉後焦點回到下一層裡打開它的那一顆」
 * @implements packages/design-system/src/components/Dialog/dialog.spec.md#疊層(對話框再開對話框) 「每一層各有自己的遮罩,底下的層變暗、點不到、讀屏也讀不到」
 * @implements packages/design-system/src/components/Dialog/dialog.spec.md#疊層(對話框再開對話框) 「整頁直到最後一層關掉才恢復捲動」
 * @implements packages/design-system/src/components/Dialog/dialog.spec.md#並存(`persistentElements`) 「比它晚打開的浮層(確認框、下拉、側板)不管掛在哪裡都照常能用」
 * @implements packages/design-system/src/components/Dialog/dialog.spec.md#並存(`persistentElements`) 「開著時頁面換了一塊(換頁、上面多一條橫幅),新的那一塊佔版面,跟著停用」
 * @implements packages/design-system/src/components/Dialog/dialog.spec.md#並存(`persistentElements`) 「**底下已經有照一般開著的對話框、側板或檢視器時**」
 * @implements packages/design-system/src/components/Dialog/dialog.spec.md#並存(`persistentElements`) 「一進頁面就好幾層都開著(例如重新整理),跟照頁面上寫的順序一個一個打開相同」
 * @implements packages/design-system/src/components/Dialog/dialog.spec.md#並存(`persistentElements`) 「`persistentElements` 只傳給 `DialogContent`、外層自己寫 `modal={false}` 的也一樣」
 * @implements packages/design-system/src/components/Dialog/dialog.spec.md#並存(`persistentElements`) 「開著之後上面再疊確認框、打開的同一下就跳出來的(「還原上次的草稿?」)、底下那個先關掉都一樣」
 * @implements packages/design-system/src/components/Dialog/dialog.spec.md#並存(`persistentElements`) 「照樣並存 —— 常駐區不變暗、照樣能用(從下面檢視器透明的地方露出來的入口鈕也是);下面那個變暗、點不到、讀屏也讀不到,它的畫面蓋住常駐區的部分也一樣」
 * @implements packages/design-system/src/components/Dialog/dialog.spec.md#並存(`persistentElements`) 「底下那個掛在 `body` 時,這一次也掛 `body`,`portalContainer` 不看」
 * @implements packages/design-system/src/components/Dialog/dialog.spec.md#並存(`persistentElements`) 「字留著,當作沒有東西要保留」
 * @implements packages/design-system/src/components/Dialog/dialog.spec.md#並存(`persistentElements`) 「兩個都跑,產品的先;常駐區照樣不算框外」
 * @implements packages/design-system/src/components/Dialog/dialog.spec.md#A11y 預設 「先問「要放棄修改?」再留下來 → 回到正在填的那一格,接著打」
 * @implements packages/design-system/src/components/Dialog/dialog.spec.md#A11y 預設 「**連點的後半段不算點外面**」
 * @implements packages/design-system/ds-canonical/references/keyboard-model-canonical.md#`Esc` 一次只關最內層 「控件與頁面自己的處理照樣只收到一次」
 * @implements packages/design-system/ds-canonical/references/keyboard-model-canonical.md#`Esc` 一次只關最內層 「不收 `Esc` 的(產品自己寫的;固定在角落的導覽卡片,焦點在卡片裡時才收)」
 * @implements packages/design-system/src/components/AgentPanel/agent-panel.spec.md#Esc 與關閉語意 「**關閉後焦點回入口鈕**(×、遮罩、浮層時 Esc;滑鼠、手指、鍵盤都一樣)」
 * @implements packages/design-system/src/components/AgentPanel/agent-panel.spec.md#Esc 與關閉語意 「用鍵盤收起、底下露出還開著的對話框時,入口鈕不跳提示,下一下 Esc 直接關那個對話框」
 * @implements packages/design-system/src/components/Tooltip/tooltip.spec.md#A11y 預設 「**AI 面板用鍵盤收起、底下還有對話框時,入口鈕拿到焦點不顯示**」
 * @gate-contract
 *   保證: 欄位的彈出層(Select / 可搜尋的 Select / Combobox 兩種搜尋位置 / PeoplePicker 單選與多選 / DatePicker / TimePicker / DropdownMenu)
 *        放在**另一個浮層裡**(Popover 面板、Dialog、Sheet;DataTable 的排序面板與篩選面板)時,「點外面關閉」照樣成立 ——
 *        開著時點面板空白處 → 它關、面板不關;開著時點同一個面板裡的另一個欄位 → 它關、**同一下就打開那一個**(SelectMenu 家族:畫面上剛好 1 個,
 *        而且是那個欄位的);`Esc` 一次只關一層(先關彈出層、再關面板)。彈出層剛打開的那一刻就按面板空白處,照樣關它、面板不關。屬於這個欄位自己的零件(Combobox「+N」浮出清單)不算外面:
 *        按卡片、按卡片裡的 × 選單照開;**另一個**欄位的「+N」卡是外面。InlineEdit 放在浮層裡時,點浮層空白處 / Tab 到浮層裡的下一格 = 離開 → 回到檢視。
 *        並存對話框(`persistentElements`)portal 進另一個 dialog 裡時,點外層 dialog = 點外面(外層是宿主,不是疊在上面的確認框)。
 *        清單旁的詳情(2026-11-24,N 列):清單浮層點一項 → 產品用那一列當錨點、在清單**元件樹外**開詳情 Popover —— 詳情打開(焦點搬進去)、點詳情、
 *        點詳情裡欄位自己的選單(第三層)都不關清單;Esc 一次一層、焦點回那一列再回「+3」;點清單空白只關詳情;點兩層以外全關。
 *        三層對話框(2026-12-24,T 列;user「ds不限制層數,真的必須使用對話框也還是得用,讓消費者能夠合理地堆疊」):對話框裡再開對話框、裡面再開一個 ——
 *        Esc 與按旁邊一次只關最上面那一層、焦點回下面那一層裡開它的那顆按鈕;每一層各有一張遮罩蓋住下面那一層,被蓋住的(頁面與下面幾層)讀屏讀不到、滾輪捲不動,
 *        上面那一層關掉就恢復;最後一層關掉之前頁面都捲不動。
 *        「錨在頁面別處、清單開著時才開」與「清單之前就開、後來改錨到清單裡」的浮層都不是清單開出來的 → 按它們清單照關
 *        (判準 `lib/overlay-nesting.ts` `isInChildLayer`:錨點在這一層裡、而且比這一層晚開;規則 overlay-surface.spec.md「Esc / 點外面關閉」)。
 *        規則:`patterns/overlay-surface/overlay-surface.spec.md`「Esc / 點外面關閉:Radix 處理」、`ds-canonical/references/keyboard-model-canonical.md`
 *        「`Esc` 一次只關最內層」(浮層疊浮層「一層一層關」)、`components/SelectMenu/select-menu.spec.md`「+N」那一列與「指標按在觸發欄位上不算按在外面」、
 *        `components/InlineEdit/inline-edit.spec.md`「滑鼠 blur(點外面)→ commit」、`components/Dialog/dialog.spec.md`「框外事件的守衛」(3)。
 *   紅: 任一列不符 → 逐列點名 exit 1。`--selftest` 在 DS 原始碼上各造回一個根因突變(MUTANTS),每個突變必須**剛好**紅它負責的那幾列,
 *        契約列每一條都要被某個突變弄紅過。`--root=<修改前的整棵原始碼>` = 天然對照組(108a736f 基準樹:Popover 面板裡 SelectMenu 家族六種欄位的
 *        D-*-blank / D-*-next、排序 / 篩選面板四列、InlineEdit 六列、K-foreign-card、C-nested-host-blank 紅,其餘綠;9e936942(第一版)只紅 K-foreign-card 與 C 列)。
 *   綠: 現行原始碼每列都量到且符合;對照列(Dialog / Sheet 裡每一種欄位的點空白、Popover 裡的 DatePicker / TimePicker / DropdownMenu、每一種欄位的 Esc 一層一層關、
 *        疊在上面的確認框)在現行原始碼與每個突變上都綠 —— 證明量具看得到「關閉」,紅燈不是量具壞了。harness 載不起來 / 元素找不到或被蓋住 / 等不到靜止
 *        = 儀器失效(INSTRUMENT-FAIL,exit 1),不得讀成通過(M37:沒量到 ≠ 沒發生)。
 *   註: 2026-11-03 新增(user 2026-10-30 第十五輪:篩選 / 排序面板的欄位選單點外不關、可同時開好幾個)。根因在 SelectMenu 的 `onInteractOutside`:
 *        為了「+N」浮出清單(欄位自己掛在另一個 portal 的零件),把「按在**任何一個** Radix popper 殼裡」都當成不是外面 —— 而裝著這個欄位的
 *        Popover 面板自己也是一個 popper 殼,於是點面板空白、點面板裡的下一格,都被當成「按在自己身上」。InlineEdit 的點外判定同一個形狀
 *        (任何 popper / listbox / dialog = 本 edit 開的浮層 —— 連裝著它的 Dialog 也算);並存對話框的守衛 (3) 也是(自己以外的任何一個 dialog)。
 *        判準收成一支:`lib/composite-field-focus.ts` `useOwnTreeEvents` —— 以**元件樹**認(這一下事件有沒有經過這個元件,含 portal 出去的零件;
 *        同 Radix DismissableLayer 判斷「按在這一層裡」)。同日第一版是「按在不裝著這個欄位的那一層上」,另一個欄位的「+N」卡被算成自己的(獨立審查實測,K-foreign-card)。
 *   2026-12-03(BL-214):消費端裝到範圍內最新的 Radix(popover 1.3.1 把點外關閉延到 click 才判)時 N-third-layer / N-detail-menu 紅 ——
 *        到 click 時第三層選單已經選完關掉,「按在哪一層」照當下認就認不到。改成照按下那一刻認(`lib/overlay-nesting.ts` `pressChains`);
 *        突變 nesting-judged-at-click 只在延後判的樹上紅(`--root=` 指到 `scripts/gates/static/ds-range-latest-root.mjs` 建的樹;CI verify-browser-range-latest)。
 *   2026-12-29:突變 both-late-body、both-kept-as-body 只在 React 18 的樹上會紅。React 19 同一次更新一定一口氣掛完,走不到它們要的「分兩口氣」;
 *        範圍內最新版那棵樹(React 19)上 O-reopen-both 綠,不代表擋得住這兩種。
 *
 * ── 判定表(列名 = <種類>-<宿主>-<欄位>-<動作>)──
 *   D-<宿主>-<欄位>-blank  開欄位的彈出層 → 點宿主空白處(標題列文字)→ 彈出層關、宿主不關
 *   D-<宿主>-<欄位>-next   開欄位的彈出層 → 點同一個宿主裡的另一個 Select(在它上方,不被蓋住)→ 前一個關、宿主不關;SelectMenu 家族另要求
 *                          畫面上剛好 1 個、而且是欄位乙的(觸發欄位 `aria-controls` 指的那一個)= 一下就打開,不用點兩次。
 *                          DatePicker / TimePicker / DropdownMenu 只驗「前一個關、≤ 1」:那三種不經 SelectMenu,「點下一格一下打開」不是本閘的契約(讀數照記)。
 *   E-popover-<欄位>-esc   開欄位的彈出層 → Esc → 彈出層關、宿主不關 → Esc → 宿主關(對照:keyboard-model-canonical「每按一次少一層」)
 *   E-<宿主>-<欄位>-esc-at-open  彈出層剛掛上、宿主那一層還沒重繪的那一刻按 Esc(BL-300;同一個工作裡派送,不靠時間)→ 只關彈出層、宿主不關
 *   O-<宿主>-<浮層>        最上面那一層剛打開、頁面還在忙的那一刻用**真的按鍵**按 Esc(BL-1396;檔尾原始碼段)→ 只關那一層,產品的 onEscapeKeyDown 每一下只收到一次;
 *                          -twice = 連按兩下剛好關兩層;O-dirty-* = 上一層當場拿掉後馬上再按一下,下面那層問「要放棄修改?」,關掉後焦點回到原來那一顆;O-next-key-kept = 重派的那一下被頁面擋下,不吃掉使用者的下一個按鍵。真的按鍵不能省:瀏覽器在兩個監聽之間會讓 React 更新畫面,同一下被上下兩層各處理一次只有這樣量得到
 *   O-dbl-*                滑鼠連點打開對話框 / 側板 / 並存對話框:第二下落在剛蓋上來的遮罩上 → 不關,焦點還在裡面;關掉前先問的,在遮罩上連點 → 詢問留著;
 *                          隔久一點再按同一個位置 = 新的一串 → 照舊關 [O-dbl-later 是對照];對話框裡點了就變輸入框的標題,點兩下照樣選到字 [O-dbl-word];第二下落在裡面的按鈕上 → 那顆不算按到 [O-dbl-inside;O-dbl-panel 是從小面板裡打開],點兩下的動作也收不到 [O-dbl-zoom],第三下 [O-dbl-inside-third]、隔久一點再按 [O-dbl-inside-later] 照舊算,連按導覽卡的「下一步」按幾下走幾步 [O-dbl-next];對話框換成確認框 [O-dbl-swap]、確認框疊在上面 [O-dbl-stack]、每一步都是新的一張對話框 [O-dbl-steps] → 第二下都不算;連點次數用瀏覽器給的(`mousedown` 的 `detail`),不靠時間
 *   O-mask-*               對話框 / 側板開著時按在遮罩上而沒關(右鍵、先問要不要放棄再留下來;裡面還開著小面板)→ 焦點留在對話框裡,不掉到頁面;
 *                          O-agent-close-modal = 同上,底下還開著並存對話框:鍵盤收起後下一下 Esc 直接關對話框;
 *                          O-agent-close = AI 面板收成入口鈕,用什麼關焦點都回入口鈕,滑鼠、手指關的不畫鍵盤框、不跳提示;
 *                          O-mask-agent* = AI 面板浮層的遮罩同一條(接著 Esc 關得掉);O-press-document = 對 document 派按下不丟例外;O-press-no-point = 派沒有座標的按下照樣算點外面;
 *                          O-press-viewer-twice = 檔案檢視器同 T-nested-middle-twice;
 *                          O-mask-blur = 左鍵:先離開正在填的那一格、再問要不要關,各一次;O-mask-back* = 問了又留下來,回到寫到一半的那一欄;O-mask-coexist* = 並存對話框、產品擋住點外面(遮罩分兩段時的外段也量);
 *                          O-keep-* = 並存的保留區寫成行內函式、或保留的節點本身換掉,對話框不關、後來疊上來的層照常能用;-trigger = 打開它的那一顆在常駐區裡,Esc 照樣關得掉;
 *                          -page = 開著時頁面換了一塊,新的也停用;-own = 產品自己掛了點外面的回呼,常駐區照樣不算框外;
 *   O-stack-*              並存對話框上面再開一個並存的 → 下面那個變暗、只暗一次,上面那個與 AI 助理不暗,助理真的按得到、打得了字;只關它自己、焦點回到打開它的那一顆;上面那個沒傳 persistentElements 才蓋住 AI 助理。-apart 另量底下先關,-load 另量換頁過來
 *   O-over-*               底下已經有照一般開著的對話框、側板或檢視器時才打開的並存對話框、檢視器 → 蓋在最上面、只關它自己;-swap = 同一下把底下那個關掉 → 照舊並存;-gone = 底下那個先關掉 → 不改判
 *   O-over-own             同 O-over-*,保留區只傳給 DialogContent、Dialog 自己寫 modal={false} → 照樣有自己的遮罩
 *   O-keep-given           `persistentElements` 一直傳:對話框打到一半才打開、收掉 AI 面板 → 字還在,面板馬上能用
 *   O-plain-open           沒有常駐區的一般對話框照舊:通知關掉時它已經關上;open 傳 null 就關上
 *   O-ask-frame            並存對話框開著,確認框掛在整頁的外框上(不是 body、不是同一個容器)→ 按得到;產品自己掛在同一個容器裡、外框上的小層也不停用
 *   O-area-flips           沒傳 open 的對話框,常駐區中途不見或才出現 → 觸發鈕照樣一下就打開、關掉後不會自己跳出來
 *   O-load-order           一進頁面就都開著的側板、並存對話框(與並排的確認框)→ 寫在最後的在最上面,看得到的那層就是按得到的那層
 *   O-reopen-on-top        收起動畫還在播就再打開對話框、側板、檢視器 → 遮罩緊排在自己的本體前面,按得到本體;O-reopen-over = 收到一半、底下打開了另一個再打開 → 照一般開、在最上面
 *   O-ask-open             打開並存的那一個,同一下也打開確認框(寫在裡面、並排寫在前面或後面)→ 先掛上的在底下;確認框在上面時答得了,答完照舊並存、內容只掛一次
 *   O-late-*               按 Esc 之後、那一下還沒交給下一層之前產品打開另一層(舊的那層正在收;欄位自己收 Esc 時打開確認框)→ 後來那一層留著,下一下 Esc 才關它
 *   E-closing-<浮層>       對話框裡的那一層正在收起(收起動畫還在播,同一個工作裡派送,不靠時間)的那一刻按 Esc → 對話框關,不被正在收起的那一層吃掉;
 *                          submenu-all = 在子選單選一項,兩層選單一起在收;submenu = 只有子選單在收 → 關上一層選單、對話框留著 [E-closing 是對照]
 *   E-gone-<浮層>          同上,但產品把動畫關掉(`animation: none`;減少動態時 DS 多留看不見的一格,跟 E-closing 同一種):那一層當下卸掉,下面那一層要等下一次重繪才開始聽 → 這一下仍要關到對話框
 *   E-gone-select-in-<宿主>  同上,等著接手的那一層是 Popover / Sheet
 *   E-swap-<下>-<上>       按下面那一層的東西打開上面那一層:下面正在收、上面剛掛上的那一刻按 Esc → 上面那一層關(例:有提示的按鈕打開對話框)
 *   E-page-corner / -own   頁面用 Esc 開合一塊面板,旁邊開著不收 Esc 的浮層(固定在右下角的導覽卡片 / 產品自己寫的,兩種都有 role="dialog" + data-state="open")
 *                          → 頁面收到使用者按的那一下、剛好一次,浮層不關;一般與減少動態各一次 [對照]
 *   E-page-handover        E-closing / E-gone / E-swap / E-*-esc-at-open 的每一下 → 頁面只收到一次,而且已經標成有人用掉(defaultPrevented)
 *   E-page-keycode         同一批 → 頁面收到的那一下 keyCode、which 都是 27(舊寫法 event.keyCode === 27 的也收得到)
 *   D-<宿主>-<欄位>-blank-at-open  彈出層剛掛上、Radix 還沒開始聽「按在外面」的那一刻按宿主空白處(BL-305;同一個工作裡派送,不靠時間)→ 彈出層關、宿主不關;
 *                          欄位 = context:兩列各一個右鍵選單,甲列的開著、乙列再按右鍵,乙列那一份剛掛上就按
 *   P-sort-blank / P-sort-next     DataTable 排序面板(Popover):第 1 列的欄位選單開著 → 點面板標題 / 點同一列的方向選單(一下打開、剛好 1 個)
 *   P-filter-blank / P-filter-next DataTable 篩選面板(Popover):第 1 列的欄位選單開著 → 點面板標題 / 點同一列的運算子選單(同上)
 *   K-plusn-card / K-plusn-remove  Popover 裡的 Combobox(窄欄位四個 Tag)選單開著 → 按「+N」浮出清單的卡片本身 / 卡片裡的 × → 選單照開(後者那一項移除)
 *   K-foreign-card         同一個 Popover 裡兩個窄 Combobox:欄位甲選單開著 → 滑到欄位乙的「+N」、按欄位乙卡片本身 → 欄位甲的選單關(別人的零件 = 外面)
 *   I-<宿主>-blank         InlineEdit(編輯控件 = Select、進編輯即開選單,inline-edit.stories.tsx 同一個寫法)→ 點宿主空白處 → 選單關、回檢視(指標那條路)
 *   I-<宿主>-tab           InlineEdit(編輯控件 = Select、不開選單)→ 焦點在編輯控件 → Tab → 焦點到宿主裡的下一格、回檢視、宿主不關(鍵盤 focusout 那條路)
 *   C-nested-host-blank    Dialog 裡放一個並存對話框(persistentElements,portalContainer 指到外層 dialog 裡的容器)→ 點外層 dialog 的空白 → 並存對話框關、外層不關
 *   C-beside-host-blank    同上,外層是不擋頁面的對話框(modal={false}),自己沒有遮罩;兩種外層裡的都照一般對話框開(外層是產品自己寫的 = O-own-host,裡面的照舊並存)
 *   C-stacked-confirm      [對照] 同一個並存對話框開著 → 從它裡面開一個一般確認框(疊在上面,portal 到 body)→ 並存對話框照開(守衛 (3) 本來的用途)
 *   N-detail-focus         清單(Popover)點第一列 → 產品在清單元件樹外開詳情(錨 = 那一列、焦點搬進詳情)→ 清單不關
 *   N-detail-click         詳情開著 → 點詳情空白 → 清單、詳情都不關
 *   N-esc                  Esc → 只關詳情、焦點回那一列 → 再 Esc → 關清單、焦點回「+3」
 *   N-third-layer          詳情裡「狀態」欄位開選單、選一項(第三層:錨在詳情、詳情錨在清單)→ 清單、詳情都不關
 *   N-detail-menu          詳情裡「⋯」選單(DropdownMenu,錨在詳情裡)打開、按一項 → 清單、詳情都不關
 *   N-list-blank           詳情開著 → 點清單空白 → 只關詳情
 *   N-outside-both         [對照] 詳情開著 → 點頁面空白 → 兩層都關
 *   N-foreign-later        清單開著時由程式打開、錨在頁面別處的浮層 → 按它 → 清單關(晚開、錨點不在清單裡)
 *   N-reanchored-earlier   清單之前就開著的浮層、後來改錨到清單第一列 → 按它 → 清單關(錨點在清單裡、但早開)
 *   T-<寫法>-esc           三層對話框用鍵盤一層一層打開(焦點每次進到新的那一層)→ 按三次 Esc → 每次只關最上面那一層、焦點回開它的那顆按鈕
 *   T-<寫法>-outside       同一疊用滑鼠打開 → 按在露出來的下面那一層上、最後按在頁面上 → 每次只關最上面那一層、焦點同上;再開一層用中鍵按頁面,一樣
 *   T-nested-middle*       三層都開著、用中鍵按旁邊(按下當下就關):接著的左鍵不被吃掉;頁面忙時連按兩下只通知一次 [-twice];產品在同一下又打開就留著 [-reopen];
 *                          產品在 document 上擋住往上傳也照樣關 [-stopped]
 *   T-<寫法>-cover         三層、兩層、一層、全關,每一步各量一次:遮罩張數 = 層數、鋪滿視窗、淺深色都看得見;露出來的下面那一層按下去是最上面那張遮罩;
 *                          頁面與被蓋住的層 aria-hidden、最上面那一層沒有;滾輪在頁面與被蓋住的層上都捲不動,最上面那一層自己捲得動,全關之後頁面捲得動
 *                          寫法 = nested(一層寫在另一層裡;第一、三層用 DialogTrigger,第二層由產品自己的狀態打開;開著收起動畫)/
 *                          flat(三層並排寫在頁面上、都由產品的狀態打開;減少動態,關了當下就看不見)
 *   2026-11-24 起 Popover 面板裡的 DatePicker / TimePicker 兩列(D-popover-date-* / D-popover-time-*)也是契約:它們同樣經 PopoverContent 的點外判斷,
 *   放寬成「任何一層」時一起壞(nesting-any-layer)。
 *   宿主:popover / dialog / sheet。欄位:select / select-search / combobox / combobox-trigger / people-single / people-multi / date / time / menu。
 *
 * ── 突變 → 該紅的列(--selftest;MUTANTS 是單一來源,個數不抄進註解)──
 *   見下方 MUTANTS 的 what / expectRed。分兩類:SelectMenu 的點外判斷(修前 / 第一版 / 不認自己的零件 / 吞掉下一格的那一下)、
 *   InlineEdit 的兩條結算路(指標 / focusout 各一個,各自只紅自己那三列 —— 不再一起打回)、並存守衛 (3)。
 *
 * 用法:
 *   node scripts/gates/browser/overlay-nested-dismiss-invariant.mjs                判定(現行原始碼)
 *   node scripts/gates/browser/overlay-nested-dismiss-invariant.mjs --selftest     對照組(全部單一根因突變;基準 = 一趟完整判定)
 *   node scripts/gates/browser/overlay-nested-dismiss-invariant.mjs --selftest --shard=<k>/<n>   只跑第 k 片突變(CI matrix 平行;基準與覆蓋率靜態驗只在第 0 片)
 *   node scripts/gates/browser/overlay-nested-dismiss-invariant.mjs --selftest --lanes=<n>       突變分 n 條 lane 並行(每條一個瀏覽器;預設 2)
 *   node scripts/gates/browser/overlay-nested-dismiss-invariant.mjs --selftest --full            寬量法:每個突變也走全部的列(平常只走它該紅的列與固定對照,見 rowsFor);夜間跑,這支檔跟 main 不同時合併前那一輪也這樣跑(`--wide=all`)
 *   node scripts/gates/browser/overlay-nested-dismiss-invariant.mjs --selftest --only=<id>[,<id>]  除錯:只跑這幾個突變(不算 selftest 通過)
 *   node scripts/gates/browser/overlay-nested-dismiss-invariant.mjs --shard=<k>/<n>                判定只量第 k 片的列(各片合起來 = 全部的列;依賴範圍最新那條 lane 的使用端開發模式用)
 *   node scripts/gates/browser/overlay-nested-dismiss-invariant.mjs --selftest --version-dependent --root=<樹>  基準 + 只跑「該紅哪幾列取決於這棵樹的 Radix 版本」的突變
 *        (versionDependent;CI verify-browser-range-latest 在範圍內最新依賴的樹上跑:鎖檔樹上它們一列都不紅,完整 selftest 證不到它們會紅)
 *   node scripts/gates/browser/overlay-nested-dismiss-invariant.mjs --root=<dir>   改量另一棵原始碼(例:git archive 出來的修改前基準樹)
 */
import { createRequire } from 'node:module'
import {
  INSTRUMENT_FAIL_MARKER,
  closeBrowsersAtExit,
  launchBrowserOrSkip,
  ownSurfacePosition,
  parkPointer,
} from '../../lib/launch-browser.mjs'
import {
  EXPECTED_CHANGE_CAP_MS,
  InstrumentError,
  POINTERDOWN_OUTSIDE_ENV,
  REACT19_STRICT,
  REPO_ROOT,
  WAIT_CAP_MS,
  bundleDsHarness,
  compileDsCss,
  makeDriver,
  mountHarness,
  mutantFor,
  onlyNotRunning,
  radixOverlayVersions,
  replaceOnce,
  resolveSourceRoot,
  shardFromArgs,
} from '../../lib/ds-source-harness.mjs'
import { runSourceRows } from '../../lib/ds-source-rows.mjs'
import { spreadBySeconds } from '../../lib/spread-by-seconds.mjs'
import { holdExit, holdForKey, listenNow, mustBeHeld } from '../../lib/key-in-gap.mjs'
import { PageException, pageExceptionControl, productLine, watchPage } from '../../lib/page-exceptions.mjs'

const { PNG } = createRequire(import.meta.url)('pngjs')
/** 正在收起的那幾層與它們的遮罩:要「收到一半」時先停住收起動畫(holdExit),不數格數 */
const CLOSING_LAYERS = ':is([data-layer], [data-modal-mask], [data-coexistence-mask])[data-state="closed"]'
const SELFTEST = process.argv.includes('--selftest')
/** 「應該關掉」的列最多等多久(關了就提早往下;見 runChecks 的 closedWithin) */
const CLOSE_GRACE_MS = EXPECTED_CHANGE_CAP_MS
const SOURCE_ROOT = resolveSourceRoot()
/** 這棵樹的 Radix 浮層版本與 Popover 是否延到 click 才判點外(決定 nesting-judged-at-click 該紅哪幾列;解析不到 = 儀器失效,見主流程) */
const RADIX = radixOverlayVersions(SOURCE_ROOT)
const REACT_MAJOR = Number.parseInt(RADIX.react ?? '0', 10)
// `--react18-locked`(verify-browser-range-latest 的 react18-locked 那一格):只跑「只在 React 18 + 鎖檔依賴會紅」的弄壞、只量它們的列。
// 依賴不是那個組合 = 量不到,一律紅(Radix dismissable-layer 1.3 起按下那刻才判最上層,這幾個弄壞會安靜地綠)
const LOCKED18 = process.argv.includes('--react18-locked')
if (LOCKED18 && !(REACT_MAJOR === 18 && /^1\.2\./.test(RADIX.layer ?? ''))) { console.error(`✗ ${INSTRUMENT_FAIL_MARKER}:--react18-locked 要 React 18 + @radix-ui/react-dismissable-layer 1.2.x,這棵樹是 React ${RADIX.react} + ${RADIX.layer}`); process.exit(1) }
/** `--lanes=<n>`(selftest):突變分 n 條 lane 並行,每條一個瀏覽器(同 escape-and-focus-contract-invariant.mjs)。判定只跑一趟,不受影響。 */
const LANES = Math.max(1, Number(process.argv.find((a) => a.startsWith('--lanes='))?.slice('--lanes='.length) ?? 2) || 2)
/** 除錯用:`--only=<突變 id>[,<id>…]` 只跑這幾個突變(不檢查覆蓋率 —— 這一趟不算 selftest 通過,結尾會明說) */
const ONLY = process.argv.find((a) => a.startsWith('--only='))?.slice('--only='.length).split(',').filter(Boolean) ?? null
/** `--version-dependent`(selftest):基準 + 只跑 versionDependent 的突變(該紅哪幾列由這棵樹量到的 Radix 行為決定)。覆蓋率由完整 selftest 驗,這一趟不驗 */
const VERSION_DEPENDENT = process.argv.includes('--version-dependent')
if (SELFTEST && REACT_MAJOR >= 19) console.log('\nℹ 下列突變(或其中幾列)在 React 19 驗不到,由 verify-browser-range-latest 的 react18-locked 那一格驗(React 18 + 鎖檔的 Radix):esc-layers-not-rejudged、esc-eaten-by-closing-layer、open-layers-not-rejudged')
if (VERSION_DEPENDENT && (ONLY || process.argv.some((a) => a.startsWith('--shard=') && !a.endsWith('/2')))) { console.error('✗ --version-dependent 不與 --only 併用;分片只收兩片(--shard=0/2 點外關閉、--shard=1/2 剛打開就按 Esc)'); process.exit(2) }
/**
 * `--shard=<k>/<n>`(selftest):只跑分到第 k 片的突變(MUTANTS 見 bodyShards;OPEN_MUTANTS 照秒數,見 OPEN_SECS)。CI 把對照組拆成 n 片平行跑
 * (ci.yml verify-browser-nested-dismiss 的 matrix;同 escape-and-focus-contract-invariant.mjs):各片各自驗「每個突變剛好紅它的 expectRed」;
 * 覆蓋率改成靜態驗 —— 每一條契約列都必須出現在某個突變的 expectRed(只在第 0 片驗:同一份 MUTANTS,各片驗 = 重複)。
 * 基準 = 一趟完整判定,只在第 0 片跑(2026-11-26:每片都跑 = 同一趟判定一次 CI 跑 n 次);現行原始碼哪一列退步由那一趟判。其他片的每個突變只量它該紅的列與固定對照(見 rowsFor),紅的列必須剛好等於 expectRed;`--full` = 突變也量全部列。不給 = 一片跑全部(本機 `npm run test:overlay-nested-dismiss`、meta-test)。
 */
const SHARD = shardFromArgs()

const HOSTS = ['popover', 'dialog', 'sheet']
/** SelectMenu 家族(Select / Combobox / PeoplePicker 都經 SelectMenu)—— 修前在 Popover 裡紅的就是這六種 */
const SELECT_MENU_FAMILY = ['select', 'select-search', 'combobox', 'combobox-trigger', 'people-single', 'people-multi']
const CONTROLS = [...SELECT_MENU_FAMILY, 'date', 'time', 'menu']
/** 也用 PopoverContent 開彈出層的欄位:2026-11-24 起 PopoverContent 的點外判斷多認「從這一層開出來的那一層」,放成任何一層時它們在 Popover 面板裡同樣會壞(N 列的 nesting-any-layer)→ 那兩列是契約 */
const NESTING_SENSITIVE = ['date', 'time']

/** E-closing 列:對話框裡、正在收起的那一層(每一種各一列;新增一種會收 Esc 的浮層就加在這裡) */
const CLOSING = ['tooltip', 'hovercard', 'select', 'date', 'menu', 'submenu-all', 'popover', 'dialog', 'sheet']
/** E-gone 另外量的宿主:對話框以外,等著接手的那一層是它們 */
const GONE_HOSTS = ['popover', 'sheet']
/** E-swap 列:[正在收起的下面那一層, 剛掛上的上面那一層] */
const SWAPS = [['tooltip', 'dialog'], ['tooltip', 'popover'], ['popover', 'dialog'], ['hovercard', 'dialog'], ['menu', 'dialog']]

/** 修前 InlineEdit 兩條結算路共用的「任何一層浮層」選擇器(突變用,原樣重放) */
const OLD_EDIT_OVERLAY = `'[data-radix-popper-content-wrapper],[data-radix-select-viewport],[role="listbox"],[role="dialog"]'`
const SELECT_MENU_OWN = /ownTree\.owns\(e\.detail\.originalEvent\)/
/** N 列:點的是清單第一列(與 harness 的 NEST_ROWS[0] 同字;只在 node 端用來組選擇器) */
const NEST_FIRST_ROW = '設計審查'

/** 拿掉「Esc 交給各層之前先請它們重判」那一次(BL-1396) */
// 重判那一次(overlay-escape.ts 的 rejudgeLayers)有幾種時刻只有 React 18 走得到(同下方 react18Only):19 不靠它,拿掉只紅 redOnReact19 那幾列。
// 19 的樹照跑這些突變、要求剛好紅 redOnReact19 —— 哪天 19 又靠得到它,多紅 = 這支變紅。18 配鎖檔的 Radix dismissable-layer 1.2.5 照紅 expectRed(1.3.1 起按下那刻才判最上層,也用不到這一次);舊鎖檔的使用端還需要,產品那一行不拿掉。由 verify-browser-range-latest 的 react18-locked 那一格驗。
const dropRejudge = (src) => replaceOnce(src, /( {4})rejudgeLayers\(doc\)\n( {4}\/\/ 沒有控件認領)/, '$2')
/** 拿掉那一次就會紅的:上面那一層剛掛上、下面還沒重繪;上一層當下卸掉、下一層還沒開始聽 */
const NOT_REJUDGED_RED = ['E-popover-select-esc-at-open', 'E-dialog-select-esc-at-open', 'E-sheet-select-esc-at-open', 'E-dialog-menu-esc-at-open',
  ...CLOSING.map((k) => `E-gone-${k}`), 'E-gone-submenu', ...GONE_HOSTS.map((h) => `E-gone-select-in-${h}`), 'E-swap-menu-dialog', 'E-page-handover']
const MUTANTS = [
  {
    id: 'press-closes-during-dispatch',
    what: '按下當下就關的那一下,事件還在派送就關(修前:下一層收不到這一下,下一下左鍵被吃掉)',
    file: 'lib/overlay-modal-mask.ts',
    // 只有 React 19 會吃掉下一下(18 當場關也沒事,量到的):18 的樹要求一列都不紅
    versionDependent: true,
    expectRed: REACT_MAJOR >= 19 ? ['T-nested-middle'] : [],
    redOnlyElsewhere: REACT_MAJOR >= 19 ? [] : ['T-nested-middle'],
    apply: (src) => replaceOnce(src, /if \(event\.defaultPrevented \|\| press\.type !== 'pointerdown' \|\| !press\.eventPhase\) return/, 'return'),
  },
  {
    id: 'press-close-on-timer',
    what: '按下當下就關的那一下等計時器才關、每一下各排一個(修前:連按兩下通知兩次,又打開的會被關掉)',
    file: 'lib/overlay-modal-mask.ts',
    expectRed: ['T-nested-middle-twice', 'T-nested-middle-reopen'],
    apply: (src) => replaceOnce(src, / {4}closing = \[close\]\n {4}setTimeout\(finishPress\)/, '    setTimeout(() => close?.())'),
  },
  {
    id: 'press-close-late-listener',
    what: '按下時才接 window 上的聽者:排在產品自己的後面,產品又打開的會被關掉',
    file: 'lib/overlay-modal-mask.ts',
    expectRed: ['T-nested-middle-reopen'],
    apply: (src) => replaceOnce(replaceOnce(src, /\nif \(typeof window !== 'undefined'\) window\.addEventListener\('pointerdown', finishPress\)/, ''),
      / {4}closing = \[close\]\n/, "    closing = [close]\n    window.addEventListener('pointerdown', finishPress, { once: true })\n"),
  },
  {
    id: 'press-close-no-fallback',
    what: '拿掉墊底的計時器:有人在 document 上擋住往上傳時,那一下關不掉',
    file: 'lib/overlay-modal-mask.ts',
    expectRed: ['T-nested-middle-stopped'],
    apply: (src) => replaceOnce(src, /\n {4}setTimeout\(finishPress\)/, ''),
  },
  {
    id: 'selectmenu-any-popper',
    what: 'SelectMenu 把「按在任何一個 Radix popper 殼裡」都當成不是外面(2026-05-07 → 2026-11-03 的寫法;裝著欄位的 Popover 面板也是 popper 殼)',
    file: 'components/SelectMenu/select-menu.tsx',
    // 延到 click 才判點外的 Radix(popover 1.3 起)上,按「+N」卡片裡的 × 那一下:× 在 click 時已隨那一項移除、脫離 DOM,
    // closest 往上找不到 popper 殼 → 被判成外面 → 選單關(K-plusn-remove 一起紅;現行的 ownTree.owns 認按下那一刻經過的元件樹,不受影響)。
    // 本機新鎖檔實量(2026-12-06,--only):多紅的正好是 K-plusn-remove,實得 {"menu":":r2mp:","after":[":r2mq:"]}(選單換了一個)
    versionDependent: true,
    expectRed: [
      ...SELECT_MENU_FAMILY.flatMap((c) => [`D-popover-${c}-blank`, `D-popover-${c}-next`]),
      // 剛打開就按面板空白(BL-300)走的是同一個「是不是外面」判斷,一起紅
      'D-popover-select-blank-at-open',
      'P-sort-blank', 'P-sort-next', 'P-filter-blank', 'P-filter-next', 'K-foreign-card',
      ...(RADIX.deferOutside ? ['K-plusn-remove'] : []),
    ],
    also: ['K-plusn-remove'],
    apply: (src) => replaceOnce(src, SELECT_MENU_OWN, "!!(e.detail.originalEvent.target as Element | null)?.closest?.('[data-radix-popper-content-wrapper]')"),
  },
  {
    id: 'selectmenu-detached-layer',
    what: 'SelectMenu 把「按在不裝著這個欄位的那一層」當成欄位自己的零件(2026-11-03 第一版 isOnDetachedLayer;同一個面板裡另一個欄位的「+N」卡也算)',
    file: 'components/SelectMenu/select-menu.tsx',
    // 延到 click 才判的 Radix 上 K-plusn-remove 一起紅(同 selectmenu-any-popper 的註:× 在判的那一刻已脫離 DOM,closest 找不到那一層)
    versionDependent: true,
    expectRed: ['K-foreign-card', ...(RADIX.deferOutside ? ['K-plusn-remove'] : [])],
    also: ['K-plusn-remove'],
    apply: (src) => replaceOnce(src, SELECT_MENU_OWN,
      "((t, f) => { const sel = '[data-radix-popper-content-wrapper]'; let l = t instanceof Element ? t.closest(sel) : null; if (!l) return false; " +
      'for (; l; l = l.parentElement?.closest(sel) ?? null) if (f && l.contains(f)) return false; return true })(e.detail.originalEvent.target, popupKeys.triggerRef.current)'),
  },
  {
    id: 'selectmenu-no-own-tree',
    what: 'SelectMenu 不認「欄位自己掛在另一個 portal 的零件」(+N 浮出清單),只留指標按在觸發欄位上那一條',
    file: 'components/SelectMenu/select-menu.tsx',
    expectRed: ['K-plusn-card', 'K-plusn-remove'],
    apply: (src) => replaceOnce(src, SELECT_MENU_OWN, 'false'),
  },
  {
    id: 'selectmenu-swallow-next-click',
    what: 'SelectMenu 點外關閉時把緊接著的那一下 click 吞掉(前一個關、下一格要再點一次才開 —— 本閘「一下就打開」那一半要抓的形狀)',
    file: 'components/SelectMenu/select-menu.tsx',
    // 「緊接著的那一下」是按下當下判點外時才成立的形狀:延到 click 才判的 Radix(popover 1.3 起)在 click 冒泡到 document 時才叫 onInteractOutside,
    // 這時掛上的 click 攔截吞到的是**再下一下**(下一個情境打開宿主那一下 → 儀器失效「popover 宿主沒有打開」,CI 47655181678 3/5)。
    // 所以在「按下當下判」的依賴環境裡做(同環境乾淨基準必須全綠)
    // DS 自己補的「剛打開就按在外面」那一下一律等 click 過後才判(popover.tsx useDroppedOutsidePress),與依賴環境無關 → 只認還在派送中的按下(eventPhase ≠ 0)
    env: POINTERDOWN_OUTSIDE_ENV,
    expectRed: [
      ...HOSTS.flatMap((h) => SELECT_MENU_FAMILY.map((c) => `D-${h}-${c}-next`)),
      'P-sort-next', 'P-filter-next',
    ],
    apply: (src) => replaceOnce(src, /(\n {10}if \(ownTree\.owns\(e\.detail\.originalEvent\) \|\| isPointerOnTrigger\(e\.detail\.originalEvent, popupKeys\.triggerRef\.current\)\) \{\n {12}e\.preventDefault\(\)\n {10}\})/,
      "$1 else if (e.detail.originalEvent.type === 'pointerdown' && e.detail.originalEvent.eventPhase !== 0) {\n            document.addEventListener('click', (c) => { c.stopPropagation(); c.preventDefault() }, { capture: true, once: true })\n          }"),
  },
  {
    id: 'inline-edit-pointer-any-overlay',
    what: 'InlineEdit 指標那條路把任何 popper / listbox / dialog 都當成本 edit 開的浮層(修前的寫法;裝著它的 Dialog / Popover 也算)—— focusout 那條不動',
    file: 'components/InlineEdit/inline-edit.tsx',
    // 延到 click 才判點外的 Radix 上,指標那條拆掉,點宿主空白也照樣回檢視 → 一列都不紅(CI 47655181678 4/5;本機新鎖檔同)——
    // 結算的是哪一條路沒有逐步量(推論:彈出層延到 click 才關,焦點先照常移走,focusout 那條先結算)。指標那條是為「按下當下判」的時點寫的,
    // 所以在那個依賴環境裡做:本機實量剛好紅 I-popover-blank / I-dialog-blank / I-sheet-blank,同環境乾淨基準全綠
    // 2026-12-28:減少動態時內容也多留一格(BL-1473),焦點先正常離開、focusout 那條就結算了 → 只有「產品把動畫關掉」(內容當下拿掉、沒有 focusout)分得出指標那條,
    // I-*-blank 因此兩種都量
    env: POINTERDOWN_OUTSIDE_ENV,
    expectRed: ['I-popover-blank', 'I-dialog-blank', 'I-sheet-blank'],
    apply: (src) => replaceOnce(src, /window\.setTimeout\(\(\) => \{ if \(!finalizedRef\.current && !ownTree\.owns\(e\)\) commit\(false\) \}, 0\)/,
      `if (target.closest(${OLD_EDIT_OVERLAY})) return\n      commit(false)`),
  },
  {
    id: 'inline-edit-focus-any-overlay',
    what: 'InlineEdit focusout 那條路把任何 popper / listbox / dialog 都當成本 edit 開的浮層(修前的寫法)—— 指標那條不動',
    file: 'components/InlineEdit/inline-edit.tsx',
    expectRed: ['I-popover-tab', 'I-dialog-tab', 'I-sheet-tab'],
    apply: (src) => replaceOnce(src, /if \(ownTree\.focusInside\(\)\) return/, `if (active && active.closest(${OLD_EDIT_OVERLAY})) return`),
  },
  {
    id: 'nesting-none',
    what: 'PopoverContent 不認「從這一層開出來的那一層」(2026-11-24 前:產品畫在清單元件樹外的詳情,打開就關清單、點詳情也關清單)',
    file: 'components/Popover/popover.tsx',
    expectRed: ['N-detail-focus', 'N-detail-click', 'N-third-layer', 'N-detail-menu', 'N-esc', 'N-list-blank'],
    apply: (src) => replaceOnce(src, /if \(isInChildLayer\(contentRef\.current, e\.detail\.originalEvent\)\) \{ e\.preventDefault\(\); return \}/, ''),
  },
  {
    id: 'nesting-any-layer',
    what: '放寬成「按在任何一層浮層裡」都算清單的內部(本閘要擋的代理:不看錨點、不看先後)',
    file: 'lib/overlay-nesting.ts',
    // 放寬成任何一層 = 2026-11-03 修掉的那個代理換個地方回來:Popover 面板裡每一種用 Popover 開彈出層的欄位(SelectMenu 家族、DatePicker、TimePicker)
    // 都把裝著它的面板當成自己的子層,點面板空白 / 點下一格都不關;另一個欄位的「+N」卡也算自己的
    expectRed: [
      ...[...SELECT_MENU_FAMILY, ...NESTING_SENSITIVE].flatMap((c) => [`D-popover-${c}-blank`, `D-popover-${c}-next`]),
      'P-sort-blank', 'P-sort-next', 'P-filter-blank', 'P-filter-next', 'K-foreign-card',
      // 剛打開就按面板空白(BL-300):面板被當成自己的子層 → 補的那一下也不關,同一個判斷一起紅
      'D-popover-select-blank-at-open', 'D-popover-menu-blank-at-open', 'D-popover-context-blank-at-open',
      'N-foreign-later', 'N-list-blank', 'N-reanchored-earlier',
    ],
    apply: (src) => replaceOnce(src, /if \(record === own\) return false\n {4}if \(record\.order <= own\.order\) return false/, 'return record !== own'),
  },
  {
    id: 'nesting-no-order',
    what: '只看錨點、不看先後(先開著、後來被改錨到清單某一列上的浮層被當成清單的子層)',
    file: 'lib/overlay-nesting.ts',
    expectRed: ['N-reanchored-earlier'],
    apply: (src) => replaceOnce(src, /if \(record\.order <= own\.order\) return false/, ''),
  },
  {
    id: 'nesting-no-anchor',
    what: '只看先後、不看錨點(清單開著時另外打開、錨在頁面別處的浮層被當成清單的子層)',
    file: 'lib/overlay-nesting.ts',
    // 另一個欄位的「+N」卡也比欄位甲的選單晚開 → 只看先後就被當成欄位甲的子層
    expectRed: ['K-foreign-card', 'N-foreign-later'],
    apply: (src) => replaceOnce(src, /if \(own\.node\.contains\(anchor\)\) return true/, 'return true'),
  },
  {
    id: 'nesting-not-transitive',
    what: '只認一層(詳情裡的欄位自己開的選單不算清單的內部 —— 開它、點它就關清單)',
    file: 'lib/overlay-nesting.ts',
    expectRed: ['N-third-layer', 'N-detail-menu'],
    apply: (src) => replaceOnce(src, /layer = layerContaining\(anchor\)\n/, 'layer = null\n'),
  },
  {
    id: 'nesting-judged-at-click',
    what: '「按在哪一層」照判的那一刻認、不照按下那一刻(Radix popover 1.3 起點外關閉延到 click 才判:第三層選單選完一項已經關掉,目標不在任何一層 → 清單被關)',
    file: 'lib/overlay-nesting.ts',
    // 只有延到 click 才判的 Radix 分得出兩者:鎖檔的 popover 1.1.15 在 pointerdown 當下判,同一個突變在那棵樹上一列都不紅;
    // 範圍內最新版那棵樹(scripts/gates/static/ds-range-latest-root.mjs)上紅這兩列(2026-12-03 BL-214 實測,報告 select-calendar-impl.md)
    versionDependent: true,
    expectRed: RADIX.deferOutside ? ['N-third-layer', 'N-detail-menu'] : [],
    also: ['N-third-layer', 'N-detail-menu'],
    apply: (src) => replaceOnce(src, /pressChains\.get\(event\) \?\? chainOf\(event\.target\)/, 'chainOf(event.target)'),
  },
  {
    id: 'nesting-dropdown-unregistered',
    what: 'DropdownMenuContent 不登記進浮層疊(詳情標題列「⋯」這種從詳情開出來的選單不被認成清單的子層 —— 一打開就關清單)',
    file: 'components/DropdownMenu/dropdown-menu.tsx',
    // 剛打開就按 Esc 不靠這份登記(BL-1396 起:Esc 交給各層之前先請它們重判)→ E-dialog-menu-esc-at-open 不連帶
    expectRed: ['N-detail-menu'],
    // 登記那一步在 visibilityRef 裡(錨點看得到與否 + 登記進浮層疊;BL-233 D5 ebdbdb5d 起,之前是直接把 layerRef 交給 useTriggerRegionDensity):
    // 只拿掉登記、照樣轉交鍵盤那一份 ref(= layerRef 原本會轉交的 menuKeyboard.ref),錨點看得到與否、擺放量測照舊
    // (2026-12-08 BL-352 在同一個 callback 加了 attachPlacement,錨點跟著改成現在的寫法)
    apply: (src) => replaceOnce(src, /    layerRef\(node\)\n  \}, \[attachAnchorVisibility, attachPlacement, layerRef\]\)/, '    menuKeyboard.ref(node)\n  }, [attachAnchorVisibility, attachPlacement, menuKeyboard.ref])'),
  },
  {
    id: 'esc-layers-not-rejudged',
    what: 'Esc 交給各層之前不請它們重判:剛打開時下層先關自己、彈出層跟著沒了;上一層剛卸掉時沒有任何一層在聽,那一下不見(修前)',
    file: 'lib/overlay-escape.ts',
    expectRed: NOT_REJUDGED_RED,
    redOnReact19: [],
    apply: dropRejudge,
  },
  {
    id: 'esc-eaten-by-closing-layer',
    what: '正在收起的那一層照樣收 Esc(2026-12-24 前:Radix 到動畫播完才卸下它,這段時間按的 Esc 交給一個已經關了的浮層,什麼都沒發生)',
    file: 'lib/overlay-escape.ts',
    // 連那一次重判一起拿掉(BL-1396):E-swap 有兩道保護 —— 先請各層重判,剛掛上的那一層自己就收得到;只拿掉這一道不會紅
    expectRed: [...CLOSING.map((k) => `E-closing-${k}`), ...SWAPS.filter(([low]) => low !== 'menu').map(([low, up]) => `E-swap-${low}-${up}`), ...NOT_REJUDGED_RED],
    redOnReact19: [...CLOSING.map((k) => `E-closing-${k}`), 'E-swap-hovercard-dialog'],
    apply: (src) => dropRejudge(replaceOnce(src, /if \(!content \|\| !hasClosed\(content\)\) /, 'if (true) ')),
  },
  {
    id: 'esc-held-but-still-delivered',
    what: '要重派的那一下原本的照樣往下傳:按一次,頁面自己的 Esc 處理被叫兩次(開合一塊面板 = 開了又關)',
    file: 'lib/overlay-escape.ts',
    expectRed: ['E-page-handover'],
    apply: (src) => replaceOnce(src, /  event\.preventDefault\(\)\n  event\.stopPropagation\(\)\n/, '  event.preventDefault()\n'),
  },
  {
    id: 'esc-redelivered-without-keycode',
    what: '補派的那一下沒帶 keyCode / which(用 event.keyCode === 27 判斷的頁面,剛關掉那一刻按的 Esc 收不到)',
    file: 'lib/overlay-escape.ts',
    expectRed: ['E-page-keycode'],
    apply: (src) => replaceOnce(src, / keyCode: 27, which: 27,/, ''),
  },
  {
    id: 'esc-tooltip-unguarded',
    what: '提示沒接共用的 Esc 守門(只修彈出框與對話框:帶提示的按鈕打開對話框後按 Esc,仍被正在淡出的提示吃掉)',
    file: 'components/Tooltip/tooltip.tsx',
    // E-swap-tooltip-* 不連帶(BL-1396 起):上面剛打開的那一層自己收得到,輪不到正在淡出的提示
    expectRed: ['E-closing-tooltip'],
    apply: (src) => replaceOnce(src, /\{\.\.\.withOverlayEscape\(props\.onEscapeKeyDown, \(\) => contentNodeRef\.current\)\}/, ''),
  },
  {
    id: 'esc-hovercard-unguarded',
    what: '懸停卡沒接共用的 Esc 守門',
    file: 'components/HoverCard/hover-card.tsx',
    // E-swap-hovercard-dialog 不連帶:同上
    expectRed: ['E-closing-hovercard'],
    apply: (src) => replaceOnce(src, /\{\.\.\.withOverlayEscape\(props\.onEscapeKeyDown, \(\) => contentNodeRef\.current\)\}/, ''),
  },
  {
    id: 'esc-menu-closing-kept',
    what: '選單(根)正在收起時照樣收 Esc',
    file: 'components/DropdownMenu/dropdown-menu-keyboard.ts',
    // 兩層一起收的那一列:子選單轉出去之後輪到根,根也不轉 → 一樣停在這裡
    expectRed: ['E-closing-menu', 'E-closing-submenu-all'],
    apply: (src) => replaceOnce(src, /if \(passEscapeOnIfClosing\(event, keyboard\?\.contentRef\.current\)\) return\n/, '\n'),
  },
  {
    id: 'esc-submenu-closing-kept',
    what: '子選單正在收起時照樣收 Esc(在子選單選一項,整棵一起收)',
    file: 'components/DropdownMenu/dropdown-menu-keyboard.ts',
    expectRed: ['E-closing-submenu-all'],
    apply: (src) => replaceOnce(src, /if \(passEscapeOnIfClosing\(event, nodeRef\.current\)\) return\n/, '\n'),
  },
  {
    id: 'early-press-unheard',
    what: '彈出層剛掛上、Radix 還沒開始聽時按在外面的那一下沒有人補(修前:彈出層留著不關)',
    file: 'lib/overlay-early-press.ts',
    expectRed: ['D-popover-select-blank-at-open', 'D-dialog-select-blank-at-open', 'D-popover-menu-blank-at-open', 'D-dialog-menu-blank-at-open', 'D-popover-context-blank-at-open', 'D-dialog-context-blank-at-open'],
    apply: (src) => replaceOnce(src, /=> deaf\.get\(node\) === true/, '=> false'),
  },
  {
    id: 'stack-focus-dropped',
    what: '沒有 DialogTrigger 的那一層關掉時不還焦點(2026-10-01 前的樣子:焦點掉到頁面,下面那一層要從頭找)',
    file: 'components/Dialog/dialog.tsx',
    // T-nested-middle:它也看每關一層焦點有沒有回到開它的那顆按鈕(接著的左鍵那一下掉到頁面)
    expectRed: ['T-nested-esc', 'T-nested-outside', 'T-nested-middle', 'T-flat-esc', 'T-flat-outside'],
    apply: (src) => replaceOnce(src, /\n {4}focusReturn\.onCloseAutoFocus\(e\)/, ''),
  },
  {
    id: 'stack-mask-press-ignored',
    what: '按在遮罩上被當成「按在遮罩上面的東西」(最上面那一層按旁邊關不掉)',
    file: 'lib/overlay-modal-mask.ts',
    // C-nested-host-blank、C-beside-host-blank 連帶:底下已經有照一般層級開的對話框時(外層擋不擋頁面都一樣),並存的那一個照一般對話框開、有自己的遮罩;按底下那個的空白,按到的就是這張
    // T-nested-middle*:用中鍵按旁邊,按到的也是這張遮罩,那一層關不掉、產品一次通知都收不到
    expectRed: ['T-nested-outside', 'T-nested-middle', 'T-nested-middle-twice', 'T-nested-middle-reopen', 'T-nested-middle-stopped', 'T-flat-outside', 'C-nested-host-blank', 'C-beside-host-blank'],
    apply: (src) => replaceOnce(src, / && !target\.closest\(`\[\$\{MODAL_MASK_ATTR\}\]`\)/, ''),
  },
  {
    id: 'stack-close-reveals-every-layer',
    what: '上面那一層一關就把整頁的 aria-hidden 都拿掉(還被第二層蓋著的第一層與頁面,讀屏又讀得到)',
    file: 'lib/overlay-focus-return.ts',
    // 只有收起那條路會自己拿 aria-hidden(當下卸掉的由 Radix 照計數撤);減少動態也走那條路(BL-1473:多留看不見的一格)→ 兩種寫法都紅
    expectRed: ['T-nested-cover', 'T-flat-cover'],
    apply: (src) => replaceOnce(src, /!hiddenBefore\.has\(el\) && !node\.contains\(el\)/, '!node.contains(el)'),
  },
  {
    id: 'stack-no-mask',
    what: '對話框不畫自己的遮罩(下面那一層沒有被蓋住,捲動也沒鎖)',
    file: 'components/Dialog/dialog.tsx',
    expectRed: ['T-nested-cover', 'T-flat-cover'],
    apply: (src) => replaceOnce(src, /(maskContainer=\{maskContainer\} \/> : )<DialogOverlay \/>\}/, '$1null}'),
  },
]

const HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { HoverCard, HoverCardTrigger, HoverCardContent } from '@/design-system/components/HoverCard/hover-card'
import { Dialog, DialogTrigger, DialogContent, DialogHeader, DialogTitle, DialogBody } from '@/design-system/components/Dialog/dialog'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetBody } from '@/design-system/components/Sheet/sheet'
import { Popover, PopoverTrigger, PopoverAnchor, PopoverContent, PopoverHeader, PopoverTitle, PopoverBody } from '@/design-system/components/Popover/popover'
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSub, DropdownMenuSubTrigger, DropdownMenuSubContent } from '@/design-system/components/DropdownMenu/dropdown-menu'
import { ContextMenu, ContextMenuTrigger, ContextMenuContent } from '@/design-system/components/ContextMenu/context-menu'
import { Button } from '@/design-system/components/Button/button'
import { Select } from '@/design-system/components/Select/select'
import { Combobox } from '@/design-system/components/Combobox/combobox'
import { PeoplePicker } from '@/design-system/components/PeoplePicker/people-picker'
import { DatePicker } from '@/design-system/components/DatePicker/date-picker'
import { TimePicker } from '@/design-system/components/TimePicker/time-picker'
import { InlineEdit } from '@/design-system/components/InlineEdit/inline-edit'
import { DataTableSortManager } from '@/design-system/components/DataTable/data-table-sort-manager'
import { DataTableFilterPanel } from '@/design-system/components/DataTable/data-table-filter-panel'
import { returnFocusToOpener } from '@/design-system/lib/overlay-focus-return'
import { Coachmark } from '@/design-system/components/Coachmark/coachmark'

const STATUS = [{ value: 'todo', label: '待處理' }, { value: 'doing', label: '進行中' }, { value: 'review', label: '審查中' }, { value: 'done', label: '已完成' }]
const LABELS = [{ value: 'bug', label: 'Bug' }, { value: 'ux', label: '使用者體驗' }, { value: 'perf', label: '效能' }, { value: 'docs', label: '文件' }]
const PEOPLE = ['王小明', '林美玲', '陳志強', '張雅婷']

function Field({ ctl }) {
  const [v, setV] = React.useState(null)
  const [vs, setVs] = React.useState([])
  const [people, setPeople] = React.useState([])
  switch (ctl) {
    case 'select': return <Select aria-label="欄位甲" options={STATUS} value={v} onChange={setV} />
    case 'select-search': return <Select aria-label="欄位甲" searchable options={STATUS} value={v} onChange={setV} />
    case 'combobox': return <Combobox aria-label="欄位甲" options={LABELS} value={vs} onChange={setVs} />
    case 'combobox-trigger': return <Combobox aria-label="欄位甲" searchable searchIn="trigger" options={LABELS} value={vs} onChange={setVs} />
    case 'people-single': return <PeoplePicker aria-label="欄位甲" people={PEOPLE} value={people[0] ?? null} onChange={setPeople} />
    case 'people-multi': return <PeoplePicker aria-label="欄位甲" people={PEOPLE} value={people} onChange={setPeople} />
    case 'date': return <DatePicker aria-label="欄位甲" value={v} onChange={setV} />
    case 'time': return <TimePicker aria-label="欄位甲" value={v} onChange={setV} />
    case 'menu': return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild><Button aria-label="欄位甲" variant="secondary">更多動作</Button></DropdownMenuTrigger>
        <DropdownMenuContent><DropdownMenuItem>重新命名</DropdownMenuItem><DropdownMenuItem>封存</DropdownMenuItem></DropdownMenuContent>
      </DropdownMenu>
    )
    // 兩列各一個右鍵選單(檔案清單、表格列同一個接法):開著甲列的、在乙列再按右鍵
    case 'context': return (
      <div>
        {[['a', '季度報告.pdf'], ['b', '合約草稿.docx']].map(([row, name]) => (
          <ContextMenu key={row}>
            <ContextMenuTrigger asChild><div data-context-row={row} style={{ padding: '8px 0' }}>{name}</div></ContextMenuTrigger>
            <ContextMenuContent><DropdownMenuItem>重新命名</DropdownMenuItem><DropdownMenuItem>封存</DropdownMenuItem></ContextMenuContent>
          </ContextMenu>
        ))}
      </div>
    )
    case 'plusn': return <NarrowTags name="欄位甲" />
    // 編輯中 = [data-editing="true"](檢視態那一層也帶 data-editing="false",只認屬性存在會永遠讀成編輯中)
    // InlineEdit 換成 Select(inline-edit.stories.tsx「狀態」那一則同一個寫法:進編輯立刻開選單、選完即結算;不選直接點外面由 InlineEdit 保證回檢視)
    case 'inline': return (
      <InlineEdit label="狀態" value={v ?? 'todo'} onCommit={setV}
        renderRead={(x) => <Select mode="view" display="tag" value={x} options={STATUS} />}
        renderEdit={(p) => <Select display="tag" value={p.value} options={STATUS} defaultOpen onChange={(next) => { p.onChange(next); p.commit() }} />} />
    )
    // 同一個 InlineEdit、編輯控件不開選單:焦點在編輯控件上按 Tab = 鍵盤 focusout 那條路(I-*-tab)
    case 'inline-tab': return (
      <InlineEdit label="狀態" value={v ?? 'todo'} onCommit={setV}
        renderRead={(x) => <Select mode="view" display="tag" value={x} options={STATUS} />}
        renderEdit={(p) => <Select display="tag" value={p.value} options={STATUS} onChange={(next) => { p.onChange(next); p.commit() }} />} />
    )
    default: throw new Error('未知欄位 ' + ctl)
  }
}

/** 窄欄位四個 Tag → 出現「+N」(K 列;兩個欄位各一個,K-foreign-card 量「別人的 +N 卡」) */
function NarrowTags({ name }) {
  const [vs, setVs] = React.useState(['bug', 'ux', 'perf', 'docs'])
  return <div style={{ width: 220 }}><Combobox aria-label={name} options={LABELS} value={vs} onChange={setVs} /></div>
}

function Body({ ctl }) {
  const [b, setB] = React.useState(null)
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, width: 320 }}>
      <p data-blank style={{ margin: 0, padding: '4px 0' }}>任務設定</p>
      <div data-field="b">{ctl === 'plusn' ? <NarrowTags name="欄位乙" /> : <Select aria-label="欄位乙" options={STATUS} value={b} onChange={setB} />}</div>
      <div data-field="a"><Field ctl={ctl} /></div>
      {ctl === 'inline-tab' ? <Button data-next variant="secondary">下一格</Button> : null}
    </div>
  )
}

const SORT_COLS = [
  { accessorKey: 'sku', header: 'SKU', meta: { type: 'string' } },
  { accessorKey: 'name', header: '名稱', meta: { type: 'string' } },
  { accessorKey: 'qty', header: '數量', meta: { type: 'number' } },
]
const FILTER_COLS = [
  { accessorKey: 'name', header: '名稱', meta: { type: 'string', filterable: true } },
  { accessorKey: 'category', header: '類別', meta: { type: 'select', filterable: true, options: [{ value: 'Electronics', label: 'Electronics' }, { value: 'Furniture', label: 'Furniture' }] } },
]
function SortPanel() {
  const [sorting, setSorting] = React.useState([{ id: 'sku', desc: false }, { id: 'qty', desc: true }])
  return <DataTableSortManager columns={SORT_COLS} sorting={sorting} onSortingChange={setSorting} />
}
function FilterPanel() {
  const [tree, setTree] = React.useState({ mode: 'flat', conjunction: 'and', children: [
    { kind: 'cond', id: 'c1', field: 'name', op: 'contains', value: 'phone' },
    { kind: 'cond', id: 'c2', field: 'category', op: 'is', value: ['Electronics'] },
  ] })
  return <DataTableFilterPanel columns={FILTER_COLS} value={tree} onChange={setTree} />
}

/**
 * 並存對話框 portal 進外層 dialog 裡的容器(Dialog 的 portalContainer + persistentElements;dialog.spec.md「並存」)。
 * 外層 dialog 是宿主:點它的空白 = 點並存對話框的外面。從並存對話框裡開的一般確認框疊在上面(portal 到 body)= 守衛 (3) 本來的用途。
 */
function Coexist() {
  const [open, setOpen] = React.useState(false)
  const [confirm, setConfirm] = React.useState(false)
  const [stage, setStage] = React.useState(null)
  const keepRef = React.useRef(null)
  const keep = React.useCallback(() => [keepRef.current].filter(Boolean), [])
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, width: 440, minHeight: 420 }}>
      <p data-blank style={{ margin: 0, padding: '4px 0' }}>任務設定</p>
      <div data-keep ref={keepRef} style={{ padding: 8 }}>常駐區:負責人 王小明</div>
      <div><Button data-open-inner variant="secondary" onClick={() => setOpen(true)}>開啟並存對話框</Button></div>
      <div data-stage ref={setStage} />
      <Dialog open={open} onOpenChange={setOpen} persistentElements={keep}>
        <DialogContent id="coexist-inner" width={260} height="hug" portalContainer={stage}>
          <DialogHeader><DialogTitle>封存任務</DialogTitle></DialogHeader>
          <DialogBody><Button data-open-confirm variant="secondary" onClick={() => setConfirm(true)}>刪除</Button></DialogBody>
        </DialogContent>
      </Dialog>
      <Dialog open={confirm} onOpenChange={setConfirm}>
        <DialogContent id="coexist-confirm" width={320} height="hug">
          <DialogHeader><DialogTitle>確認刪除</DialogTitle></DialogHeader>
          <DialogBody><p data-confirm-blank style={{ margin: 0 }}>刪除後無法復原</p></DialogBody>
        </DialogContent>
      </Dialog>
    </div>
  )
}

/**
 * 清單旁的詳情(N 列;2026-11-24 OVERLAY-CAPABILITIES ②,popover.spec.md「禁止事項」允許的第 (2) 種用法):清單浮層裡點一項 → **產品**在那一項旁邊
 * 開詳情浮層 —— 詳情畫在清單的元件樹外、錨點(virtualRef)= 被點的那一列,同 Calendar 經 onEventClick 第二個參數 { anchor } 交出被點的那一列 / 那一段、
 * 示範殼拿它當錨點的寫法(_calendar-demo.tsx;2026-11-25 前示範殼從 document.activeElement 反推)。
 * 另有兩個「不是清單開出來的」浮層當對照:「通知」= 清單開著時由程式打開、錨在頁面別處;「導覽」= 清單之前就開著、後來被改錨到清單第一列。
 * 兩者都不搶焦點、點外面不關(onInteractOutside 擋掉),只用來量「按在它們裡面,清單關不關」。
 */
const NEST_ROWS = ['設計審查', '週會', '產品發布']
function NestScene() {
  const [listOpen, setListOpen] = React.useState(false)
  const [detail, setDetail] = React.useState(null)
  const [status, setStatus] = React.useState('todo')
  const detailAnchor = React.useRef(null)
  const [later, setLater] = React.useState(false)
  const laterAnchor = React.useRef(null)
  const [early, setEarly] = React.useState(false)
  const earlyAnchor = React.useRef(null)
  window.__nest = {
    openLater: () => setLater(true),
    openEarly: () => setEarly(true),
    // 只改 ref、不重繪:導覽浮層留在原地,判斷「是不是清單的子層」的那一刻才讀到新錨點
    reanchorEarly: (sel) => { earlyAnchor.current = document.querySelector(sel) },
  }
  return (
    <div style={{ position: 'relative', width: 1180, height: 820 }}>
      <p data-page-blank style={{ margin: 0, padding: 8, width: 200 }}>專案行事曆</p>
      <div style={{ position: 'absolute', right: 24, top: 0 }}><Button ref={earlyAnchor} data-early-anchor variant="secondary">導覽</Button></div>
      <div style={{ position: 'absolute', right: 24, top: 420 }}><Button ref={laterAnchor} data-later-anchor variant="secondary">通知</Button></div>
      <Popover open={listOpen} onOpenChange={setListOpen}>
        <PopoverTrigger asChild><Button data-open-list variant="secondary">+3</Button></PopoverTrigger>
        <PopoverContent id="nest-list" align="start">
          <PopoverHeader><PopoverTitle>7月15日</PopoverTitle></PopoverHeader>
          <PopoverBody>
            <div role="list" style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              {NEST_ROWS.map((r) => <Button key={r} data-row={r} variant="tertiary" onClick={(e) => { detailAnchor.current = e.currentTarget; setDetail(r) }}>{r}</Button>)}
            </div>
            <p data-list-blank style={{ margin: 0, paddingTop: 8 }}>共 3 個事件</p>
          </PopoverBody>
        </PopoverContent>
      </Popover>
      <Popover open={detail != null} onOpenChange={(o) => { if (!o) setDetail(null) }}>
        <PopoverAnchor virtualRef={detailAnchor} />
        <PopoverContent id="nest-detail" side="right" align="start" onCloseAutoFocus={(e) => returnFocusToOpener(e, detailAnchor.current, { noTrigger: true })}>
          <PopoverHeader><PopoverTitle>{detail}</PopoverTitle></PopoverHeader>
          <PopoverBody>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <p data-detail-blank style={{ margin: 0 }}>7月15日 上午10:00 – 11:00</p>
              <div data-detail-field><Select aria-label="狀態" options={STATUS} value={status} onChange={setStatus} /></div>
              <div data-detail-menu>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild><Button variant="secondary" aria-label="更多動作">⋯</Button></DropdownMenuTrigger>
                  <DropdownMenuContent><DropdownMenuItem data-menu-item>複製連結</DropdownMenuItem><DropdownMenuItem>刪除</DropdownMenuItem></DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>
          </PopoverBody>
        </PopoverContent>
      </Popover>
      <Popover open={later} onOpenChange={setLater}>
        <PopoverAnchor virtualRef={laterAnchor} />
        <PopoverContent id="nest-later" align="end" onOpenAutoFocus={(e) => e.preventDefault()} onInteractOutside={(e) => e.preventDefault()}>
          <PopoverBody><p data-later-blank style={{ margin: 0 }}>3 則新通知</p></PopoverBody>
        </PopoverContent>
      </Popover>
      <Popover open={early} onOpenChange={setEarly}>
        <PopoverAnchor virtualRef={earlyAnchor} />
        <PopoverContent id="nest-early" align="end" onOpenAutoFocus={(e) => e.preventDefault()} onInteractOutside={(e) => e.preventDefault()}>
          <PopoverBody><p data-early-blank style={{ margin: 0 }}>導覽:這裡是當天全部事件</p></PopoverBody>
        </PopoverContent>
      </Popover>
    </div>
  )
}

/**
 * T 列:三層對話框。寬高一層比一層小,下面那一層的四周露在上面那一層外面;頁面與前兩層的內容都比框高,量得到捲動鎖。
 * nested = 一層寫在另一層裡(第一、三層用 DialogTrigger,第二層由產品自己的狀態打開);flat = 三層並排寫在頁面上,都由產品的狀態打開。
 */
const STACK = [
  { title: '專案設定', width: 'xl', maxHeight: 760, rows: ['官網改版', '客戶端 App', '內部後台'] },
  { title: '新增成員', width: 'lg', maxHeight: 520, rows: ['Emma Yang', 'Hana Yu', 'Ivan Sun'] },
  { title: '建立角色', width: 'sm', height: 'hug', rows: [] },
]
function StackScene({ kind }) {
  const [open, setOpen] = React.useState([false, false, false])
  const set = (i, next) => setOpen((o) => o.map((v, j) => (j === i ? next : v)))
  window.__closeScene = () => setOpen([false, false, false])
  // closed = 元件通知第三層關閉幾次;reopen = 產品自己把第三層打開(T-nested-middle-* 用)
  const calls = React.useRef(0)
  window.__stack = { closed: () => calls.current, reopen: () => set(2, true) }
  const nested = kind === 'nested'
  const opener = (i) => {
    const byTrigger = nested && i !== 1
    const button = <Button data-opens={i + 1} variant="secondary" onClick={byTrigger ? undefined : () => set(i, true)}>{STACK[i].title}</Button>
    return byTrigger ? <DialogTrigger asChild>{button}</DialogTrigger> : button
  }
  const layer = (i) => {
    const { title, rows, ...size } = STACK[i]
    const last = i === STACK.length - 1
    return (
      <Dialog open={open[i]} onOpenChange={(next) => { if (i === 2 && !next) calls.current += 1; set(i, next) }}>
        {nested && opener(i)}
        <DialogContent id={'stack-' + (i + 1)} {...size}>
          <DialogHeader><DialogTitle>{title}</DialogTitle></DialogHeader>
          <DialogBody>
            {last ? <Button data-opens="none" variant="secondary">建立</Button> : nested ? layer(i + 1) : opener(i + 1)}
            {rows.map((r) => <p key={r} style={{ margin: 0, height: 400, paddingTop: 16 }}>{r}</p>)}
          </DialogBody>
        </DialogContent>
      </Dialog>
    )
  }
  return <div style={{ height: 2400 }}>{nested ? layer(0) : <>{opener(0)}{layer(0)}{layer(1)}{layer(2)}</>}</div>
}

/**
 * 懸停卡是滑鼠離開後由計時器關的。計時器裡的更新,React 分幾個工作做完要看機器快慢:對話框有時在按 Esc 之前就重新開始聽(E-gone-hovercard 綠)、
 * 有時還沒(弄壞 esc-unheard-dropped 時紅)。包 flushSync = 關閉同步做完、下面那一層一定還沒重繪,跟其他浮層同一個時刻,快慢機器量到同一件事。
 */
function SyncHoverCard({ children }) {
  const [open, setOpen] = React.useState(false)
  return <HoverCard open={open} onOpenChange={(next) => flushSync(() => setOpen(next))}>{children}</HoverCard>
}

/** E-closing:編輯任務的對話框裡放一個 kind;data-top = 會先收起的那一層(Select / DatePicker 的彈出層由頁面端量具認) */
function ClosingScene({ kind }) {
  const [open, setOpen] = React.useState(false)
  const [inner, setInner] = React.useState(false)
  const [value, setValue] = React.useState(null)
  window.__closeScene = () => { setInner(false); setOpen(false) }
  const sheet = kind === 'sheet'
  const field = {
    tooltip: () => <Tooltip><TooltipTrigger asChild><Button data-t variant="secondary">匯出</Button></TooltipTrigger><TooltipContent data-top>下載成試算表</TooltipContent></Tooltip>,
    hovercard: () => <SyncHoverCard><HoverCardTrigger asChild><button type="button" data-t>王小明</button></HoverCardTrigger><HoverCardContent data-top><div style={{ padding: 16 }}>產品經理</div></HoverCardContent></SyncHoverCard>,
    select: () => <Select aria-label="狀態" options={STATUS} value={value} onChange={setValue} />,
    date: () => <DatePicker aria-label="到期日" value={value} onChange={setValue} />,
    menu: () => <DropdownMenu><DropdownMenuTrigger asChild><Button data-t variant="secondary">更多</Button></DropdownMenuTrigger><DropdownMenuContent data-top><DropdownMenuItem>封存</DropdownMenuItem></DropdownMenuContent></DropdownMenu>,
    submenu: () => <DropdownMenu><DropdownMenuTrigger asChild><Button data-t variant="secondary">更多</Button></DropdownMenuTrigger><DropdownMenuContent data-menu-root><DropdownMenuSub><DropdownMenuSubTrigger data-sub>移到</DropdownMenuSubTrigger><DropdownMenuSubContent data-top><DropdownMenuItem data-item>行銷</DropdownMenuItem></DropdownMenuSubContent></DropdownMenuSub></DropdownMenuContent></DropdownMenu>,
    popover: () => <Popover open={inner} onOpenChange={setInner}><PopoverTrigger asChild><Button data-t variant="secondary">篩選</Button></PopoverTrigger><PopoverContent data-top><PopoverBody><Button variant="secondary">套用</Button></PopoverBody></PopoverContent></Popover>,
    dialog: () => <><Button data-t variant="secondary" onClick={() => setInner(true)}>選負責人</Button><Dialog open={inner} onOpenChange={setInner}><DialogContent data-top height="hug" width={360}><DialogHeader><DialogTitle>選負責人</DialogTitle></DialogHeader><DialogBody>王小明</DialogBody></DialogContent></Dialog></>,
    sheet: () => <><Button data-t variant="secondary" onClick={() => setInner(true)}>看紀錄</Button><Sheet open={inner} onOpenChange={setInner}><SheetContent data-top side="right"><SheetHeader><SheetTitle>紀錄</SheetTitle></SheetHeader><SheetBody>7月15日 建立</SheetBody></SheetContent></Sheet></>,
  }[kind.startsWith('submenu') ? 'submenu' : kind]
  return (
    <>
      <Button data-open variant="secondary" onClick={() => setOpen(true)}>開啟對話框</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent id="scene-host" height="hug" width={480}>
          <DialogHeader><DialogTitle>編輯任務</DialogTitle></DialogHeader>
          <DialogBody><div style={{ display: 'flex', gap: 24 }}><button type="button" data-other>備註</button><div data-kind={kind} style={{ minWidth: 160 }}>{field()}</div></div></DialogBody>
        </DialogContent>
      </Dialog>
    </>
  )
}
/** E-swap:按下面那一層(low)的東西,它收起、同時打開上面那一層(up) */
function SwapScene({ low, up }) {
  const [lowOpen, setLowOpen] = React.useState(false)
  const [upOpen, setUpOpen] = React.useState(false)
  window.__closeScene = () => { setLowOpen(false); setUpOpen(false) }
  const go = () => { setLowOpen(false); setUpOpen(true) }
  const dialog = <Dialog open={upOpen} onOpenChange={setUpOpen}><DialogContent data-up height="hug" width={360}><DialogHeader><DialogTitle>重新命名</DialogTitle></DialogHeader><DialogBody>季度報告</DialogBody></DialogContent></Dialog>
  if (low === 'tooltip' && up === 'dialog') return <><Tooltip><TooltipTrigger asChild><Button data-t data-go variant="secondary" onClick={go}>改</Button></TooltipTrigger><TooltipContent data-top>重新命名</TooltipContent></Tooltip>{dialog}</>
  if (low === 'tooltip') return <Tooltip><Popover open={upOpen} onOpenChange={setUpOpen}><TooltipTrigger asChild><PopoverTrigger asChild><Button data-t data-go variant="secondary">篩</Button></PopoverTrigger></TooltipTrigger><PopoverContent data-up><PopoverBody>狀態</PopoverBody></PopoverContent></Popover><TooltipContent data-top>篩選</TooltipContent></Tooltip>
  if (low === 'menu') return <><DropdownMenu><DropdownMenuTrigger asChild><Button data-t variant="secondary">更多</Button></DropdownMenuTrigger><DropdownMenuContent data-top><DropdownMenuItem data-go onSelect={go}>重新命名</DropdownMenuItem></DropdownMenuContent></DropdownMenu>{dialog}</>
  if (low === 'popover') return <><Popover open={lowOpen} onOpenChange={setLowOpen}><PopoverTrigger asChild><Button data-t variant="secondary">篩選</Button></PopoverTrigger><PopoverContent data-top><PopoverBody><Button data-go variant="secondary" onClick={go}>另存成檢視</Button></PopoverBody></PopoverContent></Popover>{dialog}</>
  return <><HoverCard open={lowOpen} onOpenChange={setLowOpen}><HoverCardTrigger asChild><button type="button" data-t>王小明</button></HoverCardTrigger><HoverCardContent data-top><Button data-go variant="secondary" onClick={go}>傳訊息</Button></HoverCardContent></HoverCard>{dialog}</>
}

/** E-page:頁面自己用 Esc 開合「近期搜尋」,旁邊開著一個不收 Esc 的浮層 */
function PageScene({ kind }) {
  const [recent, setRecent] = React.useState(true)
  const [beside, setBeside] = React.useState(true)
  window.__closeScene = () => setBeside(false)
  return (
    <div onKeyDown={(e) => { if (e.key === 'Escape') setRecent((v) => !v) }}>
      <label>搜尋工單<input data-page-input /></label>
      {recent && <p data-page-recent>登入逾時</p>}
      {kind === 'corner'
        ? <Coachmark data-beside open={beside} onOpenChange={setBeside} kind="new-features" title="儲存檢視" description="把目前的篩選存成檢視" onNext={() => setBeside(false)} isLastStep />
        : beside && <div role="dialog" data-state="open" data-beside aria-label="客服對話" style={{ position: 'fixed', right: 16, bottom: 16, width: 240, height: 120 }}>有什麼需要幫忙?</div>}
    </div>
  )
}
function Host({ host, children }) {
  const [open, setOpen] = React.useState(false)
  window.__closeScene = () => setOpen(false)
  if (host === 'popover') return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild><Button data-open variant="secondary">開啟面板</Button></PopoverTrigger>
      <PopoverContent id="scene-host" align="start" className="w-auto p-0" aria-label="面板">
        <div style={{ padding: 16 }}>{children}</div>
      </PopoverContent>
    </Popover>
  )
  if (host === 'panel') return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild><Button data-open variant="secondary">開啟面板</Button></PopoverTrigger>
      <PopoverContent id="scene-host" align="start" className="w-auto p-0">{children}</PopoverContent>
    </Popover>
  )
  // dialog-beside = 不擋頁面的對話框(modal={false}):自己沒有遮罩。兩種外層裡的並存對話框都照一般對話框開
  if (host === 'dialog' || host === 'dialog-beside') return (
    <>
      <Button data-open variant="secondary" onClick={() => setOpen(true)}>開啟對話框</Button>
      <Dialog open={open} onOpenChange={setOpen} modal={host === 'dialog'}>
        <DialogContent id="scene-host" height="hug" width={480}>
          <DialogHeader><DialogTitle>編輯任務</DialogTitle></DialogHeader>
          <DialogBody>{children}</DialogBody>
        </DialogContent>
      </Dialog>
    </>
  )
  return (
    <>
      <Button data-open variant="secondary" onClick={() => setOpen(true)}>開啟側板</Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent id="scene-host" side="right">
          <SheetHeader><SheetTitle>編輯任務</SheetTitle></SheetHeader>
          <SheetBody>{children}</SheetBody>
        </SheetContent>
      </Sheet>
    </>
  )
}

function App() {
  const [scene, setScene] = React.useState({ host: 'popover', ctl: 'select', key: 0 })
  window.__setScene = (host, ctl) => setScene((s) => ({ host, ctl, key: s.key + 1 }))
  const body = scene.ctl === 'sort' ? <SortPanel /> : scene.ctl === 'filter' ? <FilterPanel /> : scene.ctl === 'coexist' ? <Coexist /> : <Body ctl={scene.ctl} />
  return (
    <TooltipProvider>
      <main data-scene={scene.host + ':' + scene.ctl + ':' + scene.key} style={{ padding: 24 }}>
        {scene.host === 'nest' ? <NestScene key={scene.key} />
          : scene.host === 'stack' ? <StackScene key={scene.key} kind={scene.ctl} />
          : scene.host === 'closing' ? <ClosingScene key={scene.key} kind={scene.ctl} />
          : scene.host === 'page' ? <PageScene key={scene.key} kind={scene.ctl} />
          : scene.host === 'swap' ? <SwapScene key={scene.key} low={scene.ctl.split('-')[0]} up={scene.ctl.split('-')[1]} /> : <Host key={scene.key} host={scene.host}>{body}</Host>}
      </main>
    </TooltipProvider>
  )
}
// 頁面端量具(node 端只經 window.__openLayers / window.__hostOpen 讀):畫面上開著的「另一層」= 不是宿主自己、不是 Tooltip、沒在收起、量得到大小
window.__openLayers = () => {
  const host = document.getElementById('scene-host')
  return [...document.querySelectorAll('[data-radix-popper-content-wrapper]')].filter((w) => {
    if (host && w.contains(host)) return false
    if (w.querySelector('[role="tooltip"]')) return false
    const c = w.firstElementChild
    if (!c || c.getAttribute('data-state') === 'closed') return false
    const r = c.getBoundingClientRect()
    return r.width > 0 && r.height > 0
  }).map((w) => {
    const c = w.firstElementChild
    if (!c.id) c.id = 'layer-' + Math.random().toString(36).slice(2)
    return c.id
  })
}
/** 某個 dialog 內容此刻是否開著(並存對話框 / 確認框用 id 找) */
window.__dialogOpen = (id) => {
  const el = document.getElementById(id)
  if (!el || el.getAttribute('data-state') === 'closed') return false
  const r = el.getBoundingClientRect()
  return r.width > 0 && r.height > 0
}
/** 某個浮層內容此刻是否開著(id;N 列用) */
window.__layerOpen = (id) => {
  const el = document.getElementById(id)
  if (!el || el.getAttribute('data-state') === 'closed') return false
  const r = el.getBoundingClientRect()
  return r.width > 0 && r.height > 0
}
/** E-closing / E-swap:會先收起的那一層(有 data-top 用它;Select / DatePicker 的彈出層 = 不裝著宿主的那個 popper 殼) */
window.__topLayer = () => document.querySelector('[data-top]') ?? [...document.querySelectorAll('[data-radix-popper-content-wrapper] > *')].find((el) => !el.closest('#scene-host')) ?? null
/** 頁面自己的監聽收到的每一下 Esc:trusted = 使用者按的(不是重派的)、taken = 已經標成有人用掉 */
window.__escapesHeard = []
window.addEventListener('keydown', (e) => { if (e.key === 'Escape') window.__escapesHeard.push({ trusted: e.isTrusted, taken: e.defaultPrevented, codes: [e.keyCode, e.which] }) })
window.__pressEscape = () => { window.__escapesHeard.length = 0; (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, which: 27, bubbles: true, cancelable: true, composed: true })) }
window.__hostOpen = () => {
  const host = document.getElementById('scene-host')
  if (!host || host.getAttribute('data-state') === 'closed') return false
  const r = host.getBoundingClientRect()
  return r.width > 0 && r.height > 0
}
createRoot(document.getElementById('root')).render(<App />)
`

/** `only` = 只走量得到這些列的段(有 has(列 id) 就行;見 rowsFor、BASE_PARTS);null = 全部。走到的段裡每一列都照判 */
async function runChecks(page, only = null) {
  const want = (...ids) => !only || ids.some((id) => only.has(id))
  const d = makeDriver(page)
  const checks = []
  const check = (id, kind, title, pass, detail) => checks.push({ id, kind, title, pass: !!pass, detail })
  /** 等頁面端條件成立(函式 + 參數,不組字串);等不到 = 儀器失效 */
  const waitIn = async (fn, arg, label) => {
    await page.waitForFunction(fn, arg, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError(`${WAIT_CAP_MS}ms 內等不到:${label}`) })
    await d.settle()
  }
  const layers = () => page.evaluate(() => window.__openLayers())
  const hostOpen = () => page.evaluate(() => window.__hostOpen())
  const sceneOf = async (host, ctl) => {
    await page.evaluate(([h, c]) => window.__setScene(h, c), [host, ctl])
    await waitIn(([h, c]) => !!document.querySelector(`main[data-scene^="${h}:${c}:"] [data-open]`), [host, ctl], `場景 ${host}:${ctl} 沒有渲染`)
    await d.click('[data-open]')
    await d.waitFor(() => window.__hostOpen(), `${host} 宿主沒有打開`)
    await parkPointer(page)
    await d.settle()
  }
  /**
   * 用真滑鼠按一個元素。交給 Playwright 的可操作性檢查(看得見、連續兩格不動、按下那一點確實落在它身上),而不是自己先算座標再點 ——
   * 浮層剛打開時 floating-ui 還在定位,先算好的座標可能已經過期。被別的層蓋住 = 儀器失效,不是產品裁決。
   */
  const pressOn = async (selector, label, { own = false } = {}) => {
    const handle = await page.waitForSelector(selector, { timeout: WAIT_CAP_MS, state: 'visible' }).catch(() => null)
    if (!handle) throw new InstrumentError(`找不到 ${label}(${selector})`)
    let position
    if (own) {
      const at = await ownSurfacePosition(handle)
      if (!at.ok) throw new InstrumentError(`${label} 找不到自己的表面:${at.why}`)
      position = at.position
    } else {
      const box = await handle.boundingBox()
      if (!box) throw new InstrumentError(`${label} 量不到位置`)
      position = { x: Math.min(box.width / 2, 24), y: box.height / 2 }
    }
    await handle.click({ position, timeout: WAIT_CAP_MS }).catch(async (error) => {
      if (!(error && error.name === 'TimeoutError')) throw error
      const top = await handle.evaluate((el, pos) => {
        const r = el.getBoundingClientRect(); const t = document.elementFromPoint(r.left + pos.x, r.top + pos.y)
        return t ? `${t.tagName.toLowerCase()}[${t.getAttribute('role') ?? ''}]` : null
      }, position).catch(() => null)
      throw new InstrumentError(`${label} 點不到(按下那一點是 ${top})—— 版面要讓它露出來`)
    })
    await d.settle()
    await d.focusStable()
  }
  /** 等「開著的另一層」變成 n 個;等不到回 false(由呼叫端決定是儀器失效還是判紅) */
  const layersBecome = (n) => page.waitForFunction((k) => window.__openLayers().length === k, n, { timeout: WAIT_CAP_MS }).then(() => true, () => false)
  /**
   * 「應該關掉」的列:給它 CLOSE_GRACE_MS 關,關了就提早往下(不是固定睡眠;慢機器上關得晚也不會誤紅 —— M32 第四題);
   * 時間到還開著 = 真的沒關(判紅)。讀數一律在這之後才取。
   */
  const closedWithin = (gone) => page.waitForFunction((id) => !window.__openLayers().includes(id) && window.__openLayers().length <= 1, gone, { timeout: CLOSE_GRACE_MS }).then(() => true, () => false)
  const triggerOf = (ctl) => ctl === 'menu' ? '[data-field="a"] button' : '[data-field="a"] [role="combobox"]'
  const openA = async (host, ctl) => {
    await pressOn(triggerOf(ctl), `${host}:${ctl} 的欄位甲`, { own: ctl !== 'menu' })
    await layersBecome(1)
    const open = await layers()
    if (open.length !== 1) {
      const dump = await page.evaluate(() => [...document.querySelectorAll('[data-radix-popper-content-wrapper]')].map((w) => ({ state: w.firstElementChild?.getAttribute('data-state'), role: w.firstElementChild?.getAttribute('role'), w: Math.round(w.firstElementChild?.getBoundingClientRect().width ?? -1), host: w.contains(document.getElementById('scene-host')) })))
      const trig = await page.evaluate((sel) => { const t = document.querySelector(sel); return t ? { expanded: t.getAttribute('aria-expanded'), state: t.getAttribute('data-state'), tag: t.tagName } : null }, triggerOf(ctl))
      throw new InstrumentError(`${host}:${ctl} 按欄位甲之後開著的彈出層是 ${open.length} 個(應為 1);殼 ${JSON.stringify(dump)};觸發 ${JSON.stringify(trig)}`)
    }
    await parkPointer(page)
    await d.settle()
    return open[0]
  }
  const finish = async () => { await page.evaluate(() => (window.__closeScene ? window.__closeScene() : undefined)); await d.settle() }
  /** 觸發欄位此刻宣告的彈出層 id(開著時 `aria-controls`);「開著的那一層是不是這個欄位的」用它對 */
  const controlsOf = (selector) => page.evaluate((sel) => document.querySelector(sel)?.getAttribute('aria-controls') ?? null, selector)
  /** 「應該一下就打開下一個」:前一個關、畫面上剛好 1 個而且是 next 的;給 CLOSE_GRACE_MS(到了就提早往下) */
  const nextOpenWithin = (gone, nextSel) => page.waitForFunction(([id, sel]) => {
    const open = window.__openLayers()
    const want = document.querySelector(sel)?.getAttribute('aria-controls')
    return !open.includes(id) && open.length === 1 && !!want && open[0] === want
  }, [gone, nextSel], { timeout: CLOSE_GRACE_MS }).then(() => true, () => false)
  /** 用真滑鼠按座標(不經可操作性檢查):目標刻意是被 inert 蓋過的區域時用(C 列;那一點真正收到事件的是它的祖先) */
  const pressAt = async (selector, label) => {
    const handle = await page.waitForSelector(selector, { timeout: WAIT_CAP_MS, state: 'attached' }).catch(() => null)
    if (!handle) throw new InstrumentError(`找不到 ${label}(${selector})`)
    const box = await handle.boundingBox()
    if (!box) throw new InstrumentError(`${label} 量不到位置`)
    const x = box.x + Math.min(box.width / 2, 24)
    const y = box.y + box.height / 2
    const hit = await page.evaluate(([px, py]) => {
      const t = document.elementFromPoint(px, py)
      return t ? `${t.tagName.toLowerCase()}${t.id ? '#' + t.id : ''}[${t.getAttribute('role') ?? ''}]` : null
    }, [x, y])
    await page.mouse.click(x, y)
    await d.settle()
    return hit
  }

  for (const host of HOSTS) {
    for (const ctl of CONTROLS) {
      const family = SELECT_MENU_FAMILY.includes(ctl)
      // 點空白:修前只在 Popover 裡壞(Dialog / Sheet 不是 popper 殼)→ 其餘是對照;點下一格「一下就打開」是 SelectMenu 家族在每一種宿主的契約
      const nesting = host === 'popover' && NESTING_SENSITIVE.includes(ctl)
      const kind = host === 'popover' && (family || nesting) ? 'contract' : 'control'
      const nextKind = family || nesting ? 'contract' : 'control'
      if (want(`D-${host}-${ctl}-blank`)) {
      // ── 點宿主空白處 ──
      await sceneOf(host, ctl)
      const a1 = await openA(host, ctl)
      await pressOn('[data-blank]', `${host} 的空白處`)
      await closedWithin(a1)
      const afterBlank = await layers()
      check(`D-${host}-${ctl}-blank`, kind, `${host} 裡的 ${ctl} 開著 → 點空白處 → 彈出層關、${host} 不關`,
        afterBlank.length === 0 && await hostOpen(), { before: a1, after: afterBlank })
      await finish()
      }
      if (want(`D-${host}-${ctl}-next`)) {
      // ── 點同一個宿主裡的另一個欄位(每列重新掛場景:上一列沒關掉的彈出層不得帶到這一列 —— 修前再按一次觸發欄位會把它「關掉」,量到的是別的事)──
      await sceneOf(host, ctl)
      const a2 = await openA(host, ctl)
      const bSel = '[data-field="b"] [role="combobox"]'
      await pressOn(bSel, `${host} 的欄位乙`, { own: true })
      if (family) await nextOpenWithin(a2, bSel)
      else await closedWithin(a2)
      const afterNext = await layers()
      const bLayer = await controlsOf(bSel)
      check(`D-${host}-${ctl}-next`, nextKind, family
        ? `${host} 裡的 ${ctl} 開著 → 點欄位乙 → ${ctl} 關、欄位乙一下就打開(畫面上剛好 1 個、是欄位乙的)、${host} 不關`
        : `${host} 裡的 ${ctl} 開著 → 點欄位乙 → ${ctl} 關、同時開著的 ≤ 1、${host} 不關`,
        (family ? afterNext.length === 1 && afterNext[0] === bLayer : !afterNext.includes(a2) && afterNext.length <= 1) && await hostOpen(),
        { before: a2, after: afterNext, fieldB: bLayer })
      await finish()
      }
      // ── Esc 一次只關一層(對照:既有規則不得被破壞)──
      if (host === 'popover' && want(`E-popover-${ctl}-esc`)) {
        await sceneOf(host, ctl)
        await openA(host, ctl)
        await d.press('Escape')
        const once = { layers: await layers(), host: await hostOpen() }
        await d.press('Escape')
        const twice = { layers: await layers(), host: await hostOpen() }
        check(`E-popover-${ctl}-esc`, 'control', `Popover 裡的 ${ctl} 開著 → Esc 只關彈出層 → 再 Esc 才關面板`,
          once.layers.length === 0 && once.host && !twice.host, { once, twice })
        await finish()
      }
    }
  }

  /** E-page-handover:換手的時刻按的那一下,頁面自己的監聽收到幾次 */
  const handovers = {}, page27 = want('E-page-handover', 'E-page-keycode') // 這兩列要全部換手的時刻都走過
  const pageHears = async (id) => { handovers[id] = await page.evaluate(() => [...window.__escapesHeard]) }
  // ── 剛打開就按 Esc(BL-300):Radix 的下層要等自己重繪才放掉 Esc,這一段空檔收到的是下層 ──
  // ── 剛打開就按在外面(BL-305):Radix 要等一個計時器才開始聽「按在外面」,這一段空檔沒有人收到 ──
  for (const [act, host, ctl] of [
    ['esc', 'popover', 'select'], ['esc', 'dialog', 'select'], ['esc', 'sheet', 'select'], ['esc', 'dialog', 'menu'],
    ['press', 'popover', 'select'], ['press', 'dialog', 'select'], ['press', 'popover', 'menu'], ['press', 'dialog', 'menu'],
    ['press', 'popover', 'context'], ['press', 'dialog', 'context'],
  ]) {
    const [id, key] = act === 'esc' ? [`E-${host}-${ctl}-esc-at-open`, '按 Esc'] : [`D-${host}-${ctl}-blank-at-open`, `按 ${host} 的空白處`]
    if (!want(id) && !(act === 'esc' && page27)) continue
    await sceneOf(host, ctl)
    // 右鍵選單:甲列的先用真滑鼠開著,要等的是乙列那一份(回報的序列:右鍵甲列 → 右鍵乙列 → 馬上左鍵點外面)
    let earlier = null
    if (ctl === 'context') {
      await page.click('[data-context-row="a"]', { button: 'right', position: { x: 24, y: 8 } })
      if (!(await layersBecome(1))) throw new InstrumentError(`${host}:甲列的右鍵選單沒有打開`)
      await d.settle()
      ;[earlier] = await layers()
    }
    const opened = await page.evaluate(([sel, how2open, capMs, how, earlier]) => new Promise((done) => {
      const trigger = document.querySelector(sel)
      const deliver = () => {
        if (how === 'esc') { window.__pressEscape(); return true }
        const blank = document.querySelector('[data-blank]')
        if (!blank) return false
        const at = blank.getBoundingClientRect()
        const init = { bubbles: true, cancelable: true, composed: true, button: 0, clientX: at.left + 2, clientY: at.top + 2, pointerId: 1, pointerType: 'mouse', isPrimary: true }
        blank.dispatchEvent(new PointerEvent('pointerdown', { ...init, buttons: 1 }))
        blank.dispatchEvent(new MouseEvent('mousedown', { ...init, buttons: 1 }))
        blank.dispatchEvent(new PointerEvent('pointerup', init))
        blank.dispatchEvent(new MouseEvent('mouseup', init))
        blank.dispatchEvent(new MouseEvent('click', init))
        return true
      }
      // DOM 一出現彈出層就在同一個工作裡派送(MutationObserver 是 microtask,早於 React 排給下層的重繪、也早於 Radix 的計時器)
      const observer = new MutationObserver(() => {
        const open = window.__openLayers().filter((id) => id !== earlier)
        if (open.length !== 1) return
        observer.disconnect()
        done(deliver())
      })
      observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-state'] })
      setTimeout(() => { observer.disconnect(); done(false) }, capMs)
      if (how2open === 'right') {
        const at = trigger.getBoundingClientRect()
        const init = { bubbles: true, cancelable: true, composed: true, button: 2, clientX: at.left + 24, clientY: at.top + 8, pointerId: 1, pointerType: 'mouse', isPrimary: true }
        trigger.dispatchEvent(new PointerEvent('pointerdown', { ...init, buttons: 2 }))
        trigger.dispatchEvent(new MouseEvent('mousedown', { ...init, buttons: 2 }))
        trigger.dispatchEvent(new MouseEvent('contextmenu', { ...init, buttons: 2 }))
        return
      }
      trigger.focus()
      if (how2open === 'key') trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true }))
      else trigger.click()
    }), [ctl === 'context' ? '[data-context-row="b"]' : triggerOf(ctl), { menu: 'key', context: 'right' }[ctl] ?? 'click', WAIT_CAP_MS, act, earlier])
    if (!opened) throw new InstrumentError(`${host}:${ctl} 用程式打開之後沒有等到彈出層(或宿主沒有空白處可按)`)
    await layersBecome(0)
    await d.settle()
    const after = { layers: await layers(), host: await hostOpen() }
    if (act === 'esc') await pageHears(id)
    check(id, 'contract', `${host} 裡的 ${ctl} ${ctl === 'context' ? '甲列開著、乙列再開' : '剛打開'}的那一刻${key} → 只關 ${ctl}、${host} 不關`,
      after.layers.length === 0 && after.host, after)
    await finish()
  }

  // ── 正在收起的那一層不收 Esc(E-closing / E-swap;keyboard-model-canonical.md「Esc 一次只關最內層」)──
  // 收起動畫真的在播才有「正在收起」(closing),所以這一段開著動態跑;gone = 產品把動畫關掉,當下卸掉。Esc 都在狀態剛變的同一個工作裡派送(MutationObserver),不靠時間
  const topOpen = () => page.waitForFunction(() => {
    const top = window.__topLayer()
    return !!top && top.dataset.state !== 'closed' && top.getBoundingClientRect().width > 0
  }, null, { timeout: WAIT_CAP_MS }).then(() => true, () => false)
  /** 打開會先收起的那一層:提示要鍵盤焦點、懸停卡要滑過,其餘按下去 */
  const openTop = async (kind, trigger) => {
    if (kind === 'tooltip') {
      await page.evaluate(() => { document.querySelector('[data-other]')?.focus() ?? document.activeElement?.blur() })
      await page.keyboard.press('Tab')
    } else if (kind === 'hovercard') await page.hover(trigger)
    else await pressOn(trigger, `${kind} 的觸發點`, { own: kind === 'select' || kind === 'date' })
    if (kind.startsWith('submenu')) await page.hover('[data-sub]')
    if (!(await topOpen())) throw new InstrumentError(`${kind} 沒有打開`)
    await d.settle()
  }
  /** 換掉整個場景:還開著的、正在收的、焦點還回觸發點又冒出來的提示一起卸下 */
  const clearScene = async (label) => {
    await page.evaluate(() => window.__setScene('popover', 'select'))
    await page.waitForFunction(() => !document.querySelector('#scene-host, [data-up]') && !window.__topLayer(), null, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError(`${label} 量完收不乾淨`) })
  }
  const goneWithin = (selector) => page.waitForFunction((sel) => {
    const el = document.querySelector(sel)
    return !el || el.dataset.state === 'closed'
  }, selector, { timeout: CLOSE_GRACE_MS }).then(() => true, () => false)
  for (const [phase, motion, kind, host] of [
    ...[['closing', 'no-preference'], ['gone', 'reduce']].flatMap((m) => [...CLOSING, 'submenu'].map((k) => [...m, k])),
    ...GONE_HOSTS.map((h) => ['gone', 'reduce', 'select', h]),
  ]) {
    const id = `E-${phase}-${kind}${host ? `-in-${host}` : ''}`
    if (!want(id) && !page27) continue
    await page.emulateMedia({ reducedMotion: motion })
    const still = phase === 'gone' && await page.addStyleTag({ content: '* { animation: none !important }' })
    await sceneOf(host ?? 'closing', kind)
    await openTop(kind, host ? triggerOf(kind) : kind === 'select' || kind === 'date' ? '[data-kind] [role="combobox"]' : '[data-t]')
    const pressed = page.evaluate(([how, capMs]) => new Promise((done) => {
      const top = window.__topLayer()
      const observer = new MutationObserver(() => {
        if (top.isConnected && top.dataset.state !== 'closed') return
        observer.disconnect()
        const closing = top.isConnected
        window.__pressEscape()
        done(closing)
      })
      observer.observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-state'] })
      setTimeout(() => { observer.disconnect(); done(null) }, capMs)
      if (how === 'tooltip') document.querySelector('[data-other]').focus()
      else if (how === 'submenu-all') document.querySelector('[data-item]').click()
      else if (how !== 'hovercard') window.__pressEscape()
    }), [kind, WAIT_CAP_MS])
    if (kind === 'hovercard') await parkPointer(page)
    if ((await pressed) !== (phase === 'closing')) throw new InstrumentError(`${kind}(${phase}):沒有等到「${phase === 'closing' ? '正在收起' : '當下卸掉'}」的那一刻(收起動畫${phase === 'closing' ? '沒播' : '還在播'}、或沒關)`)
    const moment = phase === 'closing' ? '正在收起的那一刻' : '(沒有收起動畫)當下卸掉的那一刻'
    if (kind === 'submenu') {
      const seen = { menuClosed: await goneWithin('[data-menu-root]'), host: await hostOpen() }
      await pageHears(id)
      // 當下卸掉的那一種:選單不再自己補沒有人接的那一下(BL-1396),跟其他浮層走同一條 → 是契約,不是對照
      check(id, phase === 'gone' ? 'contract' : 'control', `對話框裡的子選單${moment}按 Esc → 關上一層選單、對話框不關(一下只少一層)`, seen.menuClosed && seen.host, seen)
    } else {
      const seen = { hostClosed: await goneWithin('#scene-host') }
      await pageHears(id)
      check(id, 'contract', `${host ?? '對話框'}裡的 ${kind} ${moment}按 Esc → ${host ?? '對話框'}關`, seen.hostClosed, seen)
    }
    await clearScene(kind)
    if (still) await still.evaluate((el) => el.remove())
  }
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  for (const [low, up] of SWAPS) {
    if (!want(`E-swap-${low}-${up}`) && !page27) continue
    await page.evaluate((ctl) => window.__setScene('swap', ctl), `${low}-${up}`)
    await waitIn((ctl) => !!document.querySelector(`main[data-scene^="swap:${ctl}:"] [data-t]`), `${low}-${up}`, `場景 swap:${low}-${up} 沒有渲染`)
    await parkPointer(page)
    await openTop(low, '[data-t]')
    const pressed = await page.evaluate((capMs) => new Promise((done) => {
      const top = window.__topLayer()
      const observer = new MutationObserver(() => {
        const above = document.querySelector('[data-up]')
        if (!above || above.dataset.state === 'closed') return
        observer.disconnect()
        const closing = top.isConnected && top.dataset.state === 'closed'
        window.__pressEscape()
        done(closing)
      })
      observer.observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-state'] })
      setTimeout(() => { observer.disconnect(); done(null) }, capMs)
      document.querySelector('[data-go]').click()
    }), WAIT_CAP_MS)
    if (!pressed) throw new InstrumentError(`${low} → ${up}:沒有等到「下面正在收、上面剛掛上」的那一刻`)
    const seen = { upClosed: await goneWithin('[data-up]') }
    await pageHears(`E-swap-${low}-${up}`)
    check(`E-swap-${low}-${up}`, 'contract', `${low} 正在收起、${up} 剛掛上的那一刻按 Esc → ${up} 關`, seen.upClosed, seen)
    await clearScene(`${low} → ${up}`)
  }
  if (page27) {
  const misheard = Object.entries(handovers).filter(([, heard]) => heard.length !== 1 || !heard[0].taken)
  check('E-page-handover', 'contract', `換手的時刻按一下 Esc(上面 ${Object.keys(handovers).length} 個時刻)→ 頁面自己的監聽剛好收到一次,而且已經標成有人用掉`, misheard.length === 0, Object.fromEntries(misheard))
  const codeless = Object.entries(handovers).filter(([, heard]) => heard.some((h) => h.codes.some((c) => c !== 27)))
  check('E-page-keycode', 'contract', '同一批時刻 → 頁面收到的那一下 keyCode、which 都是 27(用 event.keyCode === 27 判斷的舊寫法也收得到)', codeless.length === 0, Object.fromEntries(codeless))
  }
  for (const [kind, name] of [['corner', '固定在右下角的導覽卡片'], ['own', '產品自己寫的浮層']]) {
    if (!want(`E-page-${kind}`)) continue
    const seen = {}
    for (const motion of ['no-preference', 'reduce']) {
      await page.emulateMedia({ reducedMotion: motion })
      await page.evaluate((k) => window.__setScene('page', k), kind)
      await waitIn((k) => !!document.querySelector(`main[data-scene^="page:${k}:"] [data-page-recent]`) && !!document.querySelector('[data-beside]'), kind, `場景 page:${kind} 沒有渲染`)
      await page.focus('[data-page-input]')
      await page.evaluate(() => { window.__escapesHeard.length = 0 })
      await page.keyboard.press('Escape')
      await d.settle()
      seen[motion] = await page.evaluate(() => ({ heard: [...window.__escapesHeard], recent: !!document.querySelector('[data-page-recent]'), beside: document.querySelector('[data-beside]')?.getAttribute('data-state') ?? null }))
    }
    // 對照:DS 不再猜「有沒有一層在聽」(2026-12-26 前靠記號猜,認太寬會把頁面的每一下都重派)
    check(`E-page-${kind}`, 'control', `${name}開著、焦點在頁面的輸入框,按一下 Esc → 頁面收到使用者按的那一下、剛好一次(面板收起),${name}不關`,
      Object.values(seen).every((s) => s.heard.length === 1 && s.heard[0].trusted && !s.heard[0].taken && !s.recent && s.beside === 'open'), seen)
  }
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await parkPointer(page)

  // ── DataTable 排序 / 篩選面板(user 回報的那兩個)──
  for (const [panel, label, nextLabel, title] of [['sort', '排序欄位', '排序方向', '排序'], ['filter', '篩選欄位', '篩選運算子', '篩選']]) {
    if (!want(`P-${panel}-blank`, `P-${panel}-next`)) continue
    const first = (name) => `[aria-label="${name}"][role="combobox"]`
    const titleSel = `#scene-host [data-slot="popover-title"], #scene-host h2, #scene-host h3`
    await sceneOf('panel', panel)
    const titleHandle = await page.$(titleSel)
    if (!titleHandle) throw new InstrumentError(`${panel} 面板找不到標題(${titleSel})`)
    await page.evaluate((sel) => document.querySelector(sel)?.setAttribute('data-blank', ''), titleSel)
    await pressOn(first(label), `${panel} 第 1 列的${label}`, { own: true })
    await layersBecome(1)
    const opened = await layers()
    if (opened.length !== 1) throw new InstrumentError(`${panel} 面板按${label}之後開著的彈出層是 ${opened.length} 個(應為 1)`)
    await parkPointer(page); await d.settle()
    await pressOn('[data-blank]', `${panel} 面板標題`)
    await closedWithin(opened[0])
    const afterBlank = await layers()
    check(`P-${panel}-blank`, 'contract', `DataTable ${title}面板第 1 列的${label}開著 → 點面板標題 → 選單關、面板不關`,
      afterBlank.length === 0 && await hostOpen(), { before: opened, after: afterBlank })
    await finish()
    await sceneOf('panel', panel)
    await pressOn(first(label), `${panel} 第 1 列的${label}`, { own: true })
    await layersBecome(1)
    const reopened = await layers()
    if (reopened.length !== 1) throw new InstrumentError(`${panel} 面板再按${label}之後開著的彈出層是 ${reopened.length} 個(應為 1)`)
    await parkPointer(page); await d.settle()
    await pressOn(first(nextLabel), `${panel} 第 1 列的${nextLabel}`, { own: true })
    await nextOpenWithin(reopened[0], first(nextLabel))
    const afterNext = await layers()
    const nextLayer = await controlsOf(first(nextLabel))
    check(`P-${panel}-next`, 'contract', `DataTable ${title}面板第 1 列的${label}開著 → 點同一列的${nextLabel} → 前一個關、${nextLabel}一下就打開(剛好 1 個、是它的)`,
      afterNext.length === 1 && afterNext[0] === nextLayer && await hostOpen(), { before: reopened, after: afterNext, next: nextLayer })
    await finish()
  }

  // ── 欄位自己的另一層不算外面(Combobox「+N」浮出清單;select-menu.spec.md「+N」那一列)──
  if (want('K-plusn-card', 'K-plusn-remove')) {
  await sceneOf('popover', 'plusn')
  const menu = await openA('popover', 'plusn')
  const plus = await page.$('[data-field="a"] [data-overflow-indicator]')
  if (!plus) throw new InstrumentError('窄欄位四個 Tag 沒有出現「+N」')
  await plus.hover()
  if (!(await layersBecome(2))) throw new InstrumentError('「+N」浮出清單沒開')
  const card = (await layers()).find((id) => id !== menu)
  await page.evaluate((id) => {
    const c = document.getElementById(id)
    const blank = [...c.querySelectorAll('*')].find((el) => !el.closest('button, [data-tag-root]') && el.getBoundingClientRect().width > 0 && el.children.length > 0)
    ;(blank ?? c).setAttribute('data-card-blank', '')
  }, card)
  await pressOn('[data-card-blank]', '「+N」卡片本身')
  const afterCard = await layers()
  check('K-plusn-card', 'contract', 'Popover 裡的 Combobox 選單開著 → 按「+N」浮出清單的卡片本身 → 選單照開',
    afterCard.includes(menu), { menu, card, after: afterCard })
  const remove = `[id="${card}"] [data-collection-remove]`
  await pressOn(remove, '「+N」卡片裡的 ×')
  const afterRemove = await layers()
  const tags = await page.$$eval('[data-field="a"] [data-tag-root]', (els) => els.length)
  check('K-plusn-remove', 'contract', 'Popover 裡的 Combobox 選單開著 → 按「+N」卡片裡的 × → 那一項移除、選單照開',
    afterRemove.includes(menu), { menu, after: afterRemove, tagsOnField: tags })
  await finish()
  }

  // ── 另一個欄位的「+N」卡不是這個欄位的零件(2026-11-03 第一版「不裝著它的那一層」把它算成自己的;獨立審查實測)──
  if (want('K-foreign-card')) {
  await sceneOf('popover', 'plusn')
  const menuA = await openA('popover', 'plusn')
  const plusB = await page.$('[data-field="b"] [data-overflow-indicator]')
  if (!plusB) throw new InstrumentError('欄位乙(窄欄位四個 Tag)沒有出現「+N」')
  await plusB.hover()
  if (!(await layersBecome(2))) throw new InstrumentError('欄位乙的「+N」浮出清單沒開')
  const cardB = (await layers()).find((id) => id !== menuA)
  await page.evaluate((id) => {
    const c = document.getElementById(id)
    const blank = [...c.querySelectorAll('*')].find((el) => !el.closest('button, [data-tag-root]') && el.getBoundingClientRect().width > 0 && el.children.length > 0)
    ;(blank ?? c).setAttribute('data-card-blank', '')
  }, cardB)
  await pressOn('[data-card-blank]', '欄位乙「+N」卡片本身')
  await closedWithin(menuA)
  const afterForeign = await layers()
  check('K-foreign-card', 'contract', 'Popover 裡兩個窄 Combobox:欄位甲選單開著 → 按欄位乙「+N」卡片本身 → 欄位甲的選單關(別人的零件 = 外面)、面板不關',
    !afterForeign.includes(menuA) && await hostOpen(), { menuA, cardB, after: afterForeign })
  await finish()
  }

  // ── InlineEdit:點宿主空白處 = 點外面 → 回檢視 ──
  // 兩種關法都量:平常(含減少動態,內容多留看不見的一格,焦點先離開 → focusout 那條路就結算了)、產品把動畫關掉(內容當下拿掉,瀏覽器不發 focusout → 只剩指標那條)
  for (const host of HOSTS) {
    if (!want(`I-${host}-blank`)) continue
    const seen = {}
    for (const how of ['平常', '動畫關掉']) {
      await sceneOf(host, 'inline')
      const still = how === '動畫關掉' && await page.addStyleTag({ content: '* { animation: none !important }' })
      await pressOn('[data-field="a"] button', `${host} 裡 InlineEdit 的檢視鈕`)
      await waitIn(() => !!document.querySelector('[data-field="a"] [data-editing="true"]'), null, `${host} 裡 InlineEdit 沒有進編輯`)
      if (!(await layersBecome(1))) throw new InstrumentError(`${host} 裡 InlineEdit 進編輯後選單沒有打開`)
      await parkPointer(page); await d.settle()
      await pressOn('[data-blank]', `${host} 的空白處`)
      await page.waitForFunction(() => !document.querySelector('[data-field="a"] [data-editing="true"]') && window.__openLayers().length === 0, null, { timeout: CLOSE_GRACE_MS }).catch(() => {})
      seen[how] = { editing: await page.evaluate(() => !!document.querySelector('[data-field="a"] [data-editing="true"]')), layers: await layers(), host: await hostOpen() }
      if (still) await still.evaluate((el) => el.remove())
      await finish()
    }
    check(`I-${host}-blank`, 'contract', `${host} 裡的 InlineEdit(編輯控件 = Select,進編輯即開選單)→ 點空白處(平常、產品把動畫關掉)→ 選單關、回檢視、${host} 不關`,
      Object.values(seen).every((s) => !s.editing && s.layers.length === 0 && s.host), seen)
  }

  // ── InlineEdit:焦點在編輯控件上按 Tab → 宿主裡的下一格 = 離開 → 回檢視(鍵盤 focusout 那條路;指標那條在上面)──
  for (const host of HOSTS) {
    if (!want(`I-${host}-tab`)) continue
    await sceneOf(host, 'inline-tab')
    await pressOn('[data-field="a"] button', `${host} 裡 InlineEdit 的檢視鈕`)
    await waitIn(() => !!document.querySelector('[data-field="a"] [data-editing="true"] [role="combobox"]'), null, `${host} 裡 InlineEdit 沒有進編輯`)
    await d.focus('[data-field="a"] [data-editing="true"] [role="combobox"]')
    const before = await page.evaluate(() => !!document.querySelector('[data-field="a"] [data-editing="true"]')?.contains(document.activeElement))
    if (!before) throw new InstrumentError(`${host} 裡 InlineEdit 的編輯控件拿不到焦點`)
    await d.press('Tab')
    await page.waitForFunction(() => !document.querySelector('[data-field="a"] [data-editing="true"]'), null, { timeout: CLOSE_GRACE_MS }).catch(() => {})
    const state = await page.evaluate(() => ({
      editing: !!document.querySelector('[data-field="a"] [data-editing="true"]'),
      onNext: document.activeElement?.hasAttribute('data-next') ?? false,
    }))
    check(`I-${host}-tab`, 'contract', `${host} 裡的 InlineEdit(編輯控件 = Select)焦點在控件上 → Tab → 焦點到下一格、回檢視、${host} 不關`,
      !state.editing && state.onNext && await hostOpen(), state)
    await finish()
  }

  // ── 並存對話框 portal 進外層 dialog:外層是宿主,不是疊在上面的確認框(dialog.spec.md「框外事件的守衛」(3))──
  const openCoexist = async (host) => {
    await sceneOf(host, 'coexist')
    await pressOn('[data-open-inner]', '開啟並存對話框')
    await waitIn(() => window.__dialogOpen('coexist-inner'), null, '並存對話框沒有打開')
    await parkPointer(page); await d.settle()
  }
  for (const [id, host, what] of [['C-nested-host-blank', 'dialog', 'Dialog'], ['C-beside-host-blank', 'dialog-beside', '不擋頁面的 Dialog']]) {
    if (!want(id)) continue
    await openCoexist(host)
    const hit = await pressAt('#scene-host [data-blank]', '外層 dialog 的空白處')
    await page.waitForFunction(() => !window.__dialogOpen('coexist-inner'), null, { timeout: CLOSE_GRACE_MS }).catch(() => {})
    const nested = { inner: await page.evaluate(() => window.__dialogOpen('coexist-inner')), host: await hostOpen(), hit }
    check(id, 'contract', `${what} 裡的並存對話框(portalContainer 指到外層裡)開著 → 點外層 dialog 的空白 → 並存對話框關、外層不關`,
      !nested.inner && nested.host, nested)
    await finish()
  }
  if (want('C-stacked-confirm')) {
  await openCoexist('dialog-beside')
  await pressOn('[data-open-confirm]', '並存對話框裡的「刪除」')
  await waitIn(() => window.__dialogOpen('coexist-confirm'), null, '確認框沒有打開')
  await pressOn('[data-confirm-blank]', '確認框的空白處')
  const stacked = { inner: await page.evaluate(() => window.__dialogOpen('coexist-inner')), confirm: await page.evaluate(() => window.__dialogOpen('coexist-confirm')) }
  check('C-stacked-confirm', 'control', '並存對話框開著 → 從它裡面開一般確認框(疊在上面)、按確認框空白 → 並存對話框照開',
    stacked.inner && stacked.confirm, stacked)
  await page.keyboard.press('Escape'); await d.settle()
  await finish()
  }

  // ── 清單旁的詳情(N 列;2026-11-24 OVERLAY-CAPABILITIES ②;判準 lib/overlay-nesting.ts、規則 overlay-surface.spec.md「Esc / 點外面關閉」)──
  const open = (id) => page.evaluate((x) => window.__layerOpen(x), id)
  const nestScene = async () => {
    await page.evaluate(() => window.__setScene('nest', 'nest'))
    await waitIn(() => !!document.querySelector('main[data-scene^="nest:nest:"] [data-open-list]'), null, '清單旁的詳情場景沒有渲染')
    await parkPointer(page); await d.settle()
  }
  const openList = async () => {
    await pressOn('[data-open-list]', '「+3」')
    await waitIn(() => window.__layerOpen('nest-list'), null, '清單浮層沒有打開')
    await parkPointer(page); await d.settle()
  }
  /** 點清單第一列 → 產品開詳情(錨在那一列、畫在清單元件樹外);等詳情開好、焦點搬進去 */
  const openDetail = async () => {
    await openList()
    await pressOn(`[data-row="${NEST_FIRST_ROW}"]`, '清單第一列')
    await waitIn(() => window.__layerOpen('nest-detail'), null, '詳情浮層沒有打開')
    await d.focusStable()
    await parkPointer(page); await d.settle()
  }
  const focusOn = () => page.evaluate(() => {
    const a = document.activeElement
    return a?.getAttribute('data-row') ? `row:${a.getAttribute('data-row')}` : a?.hasAttribute('data-open-list') ? 'trigger' : a?.closest('#nest-detail') ? 'detail' : a?.closest('#nest-list') ? 'list' : a?.tagName.toLowerCase() ?? null
  })
  /** 「應該還開著」的層:給它 CLOSE_GRACE_MS 看會不會被關(會關的話這段時間內就關了);讀數在這之後取 */
  const stillOpenAfterGrace = async (id) => !(await page.waitForFunction((x) => !window.__layerOpen(x), id, { timeout: CLOSE_GRACE_MS }).then(() => true, () => false))
  const closedWithinGrace = (id) => page.waitForFunction((x) => !window.__layerOpen(x), id, { timeout: CLOSE_GRACE_MS }).then(() => true, () => false)

  const LIST_GONE = '清單在詳情打開時就關了(詳情的錨點跟著卸載、詳情被藏起來),這一步沒有東西可量'
  if (want('N-detail-focus', 'N-detail-click', 'N-esc')) {
  // S1:詳情打開(焦點搬進詳情)清單不關 → 點詳情不關清單 → Esc 一次一層、焦點回那一列 → 再 Esc 關清單、焦點回「+3」
  // 清單在詳情打開那一下就被關了(N-detail-focus 紅的那種)時,詳情的錨點(清單裡那一列)跟著卸載、詳情被藏起來(hideWhenDetached)——
  // 後面幾步沒有東西可點:照實判紅、寫明原因,不讀成儀器失效
  await nestScene()
  await openDetail()
  const s1 = { list: await stillOpenAfterGrace('nest-list'), detail: await open('nest-detail'), focus: await focusOn() }
  check('N-detail-focus', 'contract', '清單裡點一列 → 產品在旁邊開詳情(畫在清單元件樹外、焦點搬進詳情)→ 清單不關', s1.list && s1.detail && s1.focus === 'detail', s1)
  if (!s1.list) {
    check('N-detail-click', 'contract', '詳情開著 → 點詳情裡的空白 → 清單、詳情都不關', false, { why: LIST_GONE })
    check('N-esc', 'contract', 'Esc → 只關詳情、焦點回開它的那一列 → 再 Esc → 關清單、焦點回「+3」', false, { why: LIST_GONE })
  } else {
    await pressOn('[data-detail-blank]', '詳情的空白處')
    const s1b = { list: await stillOpenAfterGrace('nest-list'), detail: await open('nest-detail') }
    check('N-detail-click', 'contract', '詳情開著 → 點詳情裡的空白 → 清單、詳情都不關', s1b.list && s1b.detail, s1b)
    await d.focus('#nest-detail')
    await d.press('Escape')
    const esc1 = { list: await open('nest-list'), detail: await open('nest-detail'), focus: await focusOn() }
    await d.press('Escape')
    const esc2 = { list: await open('nest-list'), detail: await open('nest-detail'), focus: await focusOn() }
    check('N-esc', 'contract', 'Esc → 只關詳情、焦點回開它的那一列 → 再 Esc → 關清單、焦點回「+3」',
      !esc1.detail && esc1.list && esc1.focus === `row:${NEST_FIRST_ROW}` && !esc2.list && esc2.focus === 'trigger', { esc1, esc2 })
  }
  await finish()
  }

  // S2:詳情裡的欄位自己開的選單(第三層:錨在詳情裡、詳情錨在清單裡)—— 開它、選一項,清單與詳情都不關
  // S2、S2b 當作產品把動畫關掉:選完那一下選單當場卸掉,目標不在任何一層裡(減少動態時多留看不見的一格,分不出「按下那一刻」與「判的那一刻」)
  const atOnce = await page.addStyleTag({ content: '* { animation: none !important }' })
  if (want('N-third-layer')) {
  await nestScene()
  await openDetail()
  if (!(await stillOpenAfterGrace('nest-list'))) {
    check('N-third-layer', 'contract', '詳情裡的「狀態」欄位開選單、選「進行中」(第三層)→ 選單關,清單與詳情都不關', false, { why: LIST_GONE })
  } else {
  await pressOn('[data-detail-field] [role="combobox"]', '詳情裡的「狀態」欄位', { own: true })
  const statusMenu = await page.waitForFunction(() => document.querySelector('[data-detail-field] [role="combobox"]')?.getAttribute('aria-controls'), null, { timeout: WAIT_CAP_MS })
    .then((h) => h.jsonValue(), () => null)
  if (!statusMenu || !(await page.waitForFunction((x) => window.__layerOpen(x), statusMenu, { timeout: WAIT_CAP_MS }).then(() => true, () => false))) throw new InstrumentError('詳情裡「狀態」欄位的選單沒有打開')
  await parkPointer(page); await d.settle()
  // 選單一打開、焦點搬進去的那一下清單就可能被關(只認一層的那種錯)→ 詳情被藏起來,選單的錨點也跟著沒了 —— 照實判紅
  if (!(await open('nest-list')) || !(await open('nest-detail'))) {
    check('N-third-layer', 'contract', '詳情裡的「狀態」欄位開選單、選「進行中」(第三層)→ 選單關,清單與詳情都不關', false, { why: '「狀態」選單一打開清單(或詳情)就關了', list: await open('nest-list'), detail: await open('nest-detail') })
  } else {
  await pressOn(`[id="${statusMenu}"] [cmdk-item][data-value="doing"]`, '「狀態」選單的「進行中」')
  await page.waitForFunction((x) => !window.__layerOpen(x), statusMenu, { timeout: CLOSE_GRACE_MS }).catch(() => {})
  const s2 = { list: await stillOpenAfterGrace('nest-list'), detail: await open('nest-detail'), menu: await open(statusMenu) }
  check('N-third-layer', 'contract', '詳情裡的「狀態」欄位開選單、選「進行中」(第三層)→ 選單關,清單與詳情都不關', s2.list && s2.detail && !s2.menu, s2)
  }
  }
  await finish()
  }

  // S2b:詳情裡的「⋯」(DropdownMenu,錨在詳情裡)開選單、按一項 —— 清單與詳情都不關(DropdownMenu 也登記進浮層疊)
  if (want('N-detail-menu')) {
  await nestScene()
  await openDetail()
  if (!(await stillOpenAfterGrace('nest-list'))) {
    check('N-detail-menu', 'contract', '詳情裡的「⋯」選單(DropdownMenu)打開、按「複製連結」→ 選單關,清單與詳情都不關', false, { why: LIST_GONE })
  } else {
    await pressOn('[data-detail-menu] button', '詳情裡的「⋯」')
    const menuOpen = await page.waitForSelector('[data-menu-item]', { timeout: WAIT_CAP_MS, state: 'visible' }).then(() => true, () => false)
    if (!menuOpen) throw new InstrumentError('詳情裡的「⋯」選單沒有打開')
    await d.focusStable()
    if (!(await open('nest-list')) || !(await open('nest-detail'))) {
      check('N-detail-menu', 'contract', '詳情裡的「⋯」選單(DropdownMenu)打開、按「複製連結」→ 選單關,清單與詳情都不關', false, { why: '「⋯」選單一打開清單(或詳情)就關了', list: await open('nest-list'), detail: await open('nest-detail') })
    } else {
      await parkPointer(page); await d.settle()
      await pressOn('[data-menu-item]', '「⋯」選單的「複製連結」')
      await page.waitForFunction(() => !document.querySelector('[data-menu-item]'), null, { timeout: CLOSE_GRACE_MS }).catch(() => {})
      const s2b = { list: await stillOpenAfterGrace('nest-list'), detail: await open('nest-detail'), menu: !!(await page.$('[data-menu-item]')) }
      check('N-detail-menu', 'contract', '詳情裡的「⋯」選單(DropdownMenu)打開、按「複製連結」→ 選單關,清單與詳情都不關', s2b.list && s2b.detail && !s2b.menu, s2b)
    }
  }
  await finish()
  }
  await atOnce.evaluate((el) => el.remove())

  if (want('N-list-blank')) {
  // S3:點清單的空白 = 詳情的外面 → 只關詳情、清單留著
  await nestScene()
  await openDetail()
  // 清單在詳情打開時就被關了(N-detail-focus 紅的那種)→ 這一列沒有清單可點:照實判紅,不讀成儀器失效
  const s3 = { listBefore: await open('nest-list'), detail: null, list: null }
  if (s3.listBefore) {
    await pressOn('[data-list-blank]', '清單的空白處')
    s3.detail = !(await closedWithinGrace('nest-detail')) ? await open('nest-detail') : false
    s3.list = await open('nest-list')
  }
  check('N-list-blank', 'contract', '詳情開著 → 點清單的空白 → 只關詳情、清單留著', s3.listBefore && !s3.detail && s3.list, s3)
  await finish()
  }

  if (want('N-outside-both')) {
  // S4:點兩層以外(頁面空白)→ 兩層都關(對照:點外面本來就會關,不得被「子層」吃掉)
  await nestScene()
  await openDetail()
  await pressOn('[data-page-blank]', '頁面空白處')
  await closedWithinGrace('nest-detail'); await closedWithinGrace('nest-list')
  const s4 = { detail: await open('nest-detail'), list: await open('nest-list') }
  check('N-outside-both', 'control', '詳情開著 → 點頁面空白(兩層以外)→ 詳情、清單都關', !s4.detail && !s4.list, s4)
  await finish()
  }

  if (want('N-foreign-later')) {
  // S5:清單開著時另外打開、錨在頁面別處的浮層(通知)不是清單開出來的 → 按它,清單關
  await nestScene()
  await openList()
  await page.evaluate(() => window.__nest.openLater())
  await waitIn(() => window.__layerOpen('nest-later'), null, '「通知」浮層沒有打開')
  if (!(await open('nest-list'))) throw new InstrumentError('「通知」浮層一打開清單就關了(它不搶焦點,不該有任何框外事件)—— 場景壞了')
  await pressOn('[data-later-blank]', '「通知」浮層的空白處')
  const s5 = { list: !(await closedWithinGrace('nest-list')) ? await open('nest-list') : false, later: await open('nest-later') }
  check('N-foreign-later', 'contract', '清單開著 → 另外打開錨在頁面別處的「通知」浮層 → 按它 → 清單關(比清單晚開、但錨點不在清單裡)', !s5.list && s5.later, s5)
  await finish()
  }

  if (want('N-reanchored-earlier')) {
  // S6:清單之前就開著的浮層(導覽),後來被改錨到清單第一列 → 按它,清單關(錨點在清單裡、但比清單早開)
  await nestScene()
  await page.evaluate(() => window.__nest.openEarly())
  await waitIn(() => window.__layerOpen('nest-early'), null, '「導覽」浮層沒有打開')
  await openList()
  await page.evaluate((sel) => window.__nest.reanchorEarly(sel), `[data-row="${NEST_FIRST_ROW}"]`)
  await pressOn('[data-early-blank]', '「導覽」浮層的空白處')
  const s6 = { list: !(await closedWithinGrace('nest-list')) ? await open('nest-list') : false, early: await open('nest-early') }
  check('N-reanchored-earlier', 'contract', '「導覽」浮層先開著 → 開清單 → 導覽改錨到清單第一列 → 按導覽 → 清單關(錨點在清單裡、但比清單早開)', !s6.list && s6.early, s6)
  await finish()
  }

  // ── 三層對話框(T 列;2026-12-24)──
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
  /** 此刻開著哪幾層、焦點在哪一顆(值 = 那顆按鈕打開的是第幾層;none = 最上面那一層自己的按鈕) */
  const stackNow = () => page.evaluate(() => ({
    open: [1, 2, 3].filter((n) => window.__dialogOpen('stack-' + n)),
    focus: document.activeElement?.getAttribute('data-opens') ?? document.activeElement?.tagName.toLowerCase() ?? null,
  }))
  const stackGone = (n) => page.waitForFunction((id) => !document.getElementById(id), `stack-${n}`, { timeout: CLOSE_GRACE_MS }).catch(() => {})
  /** 第 n 層左邊那一條的中間:上面那一層比它窄,這一點只在它自己的範圍裡;0 = 頁面;那一層不在了 = null */
  const PAGE_POINT = [40, 480]
  const pointOf = (n) => (n === 0 ? PAGE_POINT : page.evaluate((id) => {
    const r = document.getElementById(id)?.getBoundingClientRect()
    return r ? [r.left + 24, r.top + r.height / 2] : null
  }, `stack-${n}`))
  /** 滑鼠停在 point 滾一格,那一塊(sel;不給 = 頁面)捲動了沒;量完捲回去 */
  const wheelMoves = async (point, sel) => {
    const top = () => page.evaluate((s) => (s ? document.querySelector(s).scrollTop : window.scrollY), sel ?? null)
    const was = await top()
    await page.mouse.move(...point)
    await page.mouse.wheel(0, 120)
    await d.settle()
    const now = await top()
    await page.evaluate(([s, v]) => (s ? document.querySelector(s).scrollTo(0, v) : window.scrollTo(0, v)), [sel ?? null, was])
    return now !== was
  }
  /** 開著 n 層的時候:遮罩、讀屏、滾輪;回傳不符的那幾件(空 = 全對) */
  const coverWrong = async (n) => {
    const points = []
    for (let k = 1; k <= n; k += 1) points.push(await pointOf(k))
    if (points.includes(null)) return [`還開著 ${n} 層,卻不是最下面那 ${n} 層`]
    const dom = await page.evaluate((at) => {
      const root = document.documentElement
      const masks = [...document.querySelectorAll('[data-modal-mask]')].filter((m) => m.getAttribute('data-state') !== 'closed')
      const theme = root.getAttribute('data-theme')
      const seen = ['light', 'dark'].every((t) => {
        root.setAttribute('data-theme', t)
        return masks.every((m) => !/^transparent$|[,/] ?0\)$/.test(getComputedStyle(m).backgroundColor))
      })
      if (theme === null) root.removeAttribute('data-theme'); else root.setAttribute('data-theme', theme)
      const hidden = (el) => !!el?.closest('[aria-hidden="true"]')
      return {
        masks: masks.length, seen,
        full: masks.every((m) => { const r = m.getBoundingClientRect(); return r.left <= 0 && r.top <= 0 && r.right >= root.clientWidth && r.bottom >= root.clientHeight }),
        hit: at.map(([x, y]) => { const t = document.elementFromPoint(x, y); return t && t === masks.at(-1) ? 'mask' : t?.closest('[id^="stack-"]')?.id ?? t?.tagName.toLowerCase() ?? null }),
        hidden: [hidden(document.querySelector('[data-opens="1"]')), ...at.map((_, i) => hidden(document.getElementById('stack-' + (i + 1))))],
      }
    }, points)
    const moves = [await wheelMoves(PAGE_POINT)]
    for (const [i, point] of points.entries()) if (i < 2) moves.push(await wheelMoves(point, `#stack-${i + 1} [data-radix-scroll-area-viewport]`))
    const topOnly = (k) => k === n
    const want = {
      masks: n, seen: true, full: true,
      hit: points.map((_, i) => (topOnly(i + 1) ? `stack-${n}` : 'mask')),
      hidden: [0, ...points.map((_, i) => i + 1)].map((k) => !topOnly(k)),
      moves: moves.map((_, k) => topOnly(k)),
    }
    const got = { ...dom, moves }
    return Object.keys(want).filter((k) => !same(got[k], want[k])).map((k) => `${n} 層時 ${k} = ${JSON.stringify(got[k])},應為 ${JSON.stringify(want[k])}`)
  }
  const MIDDLE_EDGES = ['T-nested-middle-twice', 'T-nested-middle-reopen', 'T-nested-middle-stopped']
  const STACK_CLOSED = [{ open: [1, 2], focus: '3' }, { open: [1], focus: '2' }, { open: [], focus: '1' }]
  for (const [kind, motion, how] of [['nested', 'no-preference', '一層寫在另一層裡'], ['flat', 'reduce', '三層並排寫在頁面上']]) {
    if (!want(`T-${kind}-esc`, `T-${kind}-cover`, `T-${kind}-outside`, ...(kind === 'nested' ? ['T-nested-middle', ...MIDDLE_EDGES] : []))) continue
    await page.emulateMedia({ reducedMotion: motion })
    const stackScene = async () => {
      await page.evaluate((k) => window.__setScene('stack', k), kind)
      await waitIn((k) => !!document.querySelector(`main[data-scene^="stack:${k}:"] [data-opens="1"]`), kind, `三層對話框的場景(${kind})沒有渲染`)
      await parkPointer(page); await d.settle()
    }
    const opened = async (n) => {
      await waitIn((id) => window.__dialogOpen(id), `stack-${n}`, `第 ${n} 層對話框沒有打開(${kind})`)
      await d.focusStable()
      return (await stackNow()).focus
    }
    if (want(`T-${kind}-esc`, `T-${kind}-cover`)) {
    // 鍵盤:Enter 一層一層開、Esc 一層一層關;每一步量一次遮罩 / 讀屏 / 滾輪
    await stackScene()
    await d.focus('[data-opens="1"]')
    const entered = []
    for (const n of [1, 2, 3]) { await page.keyboard.press('Enter'); entered.push(await opened(n)) }
    const wrong = await coverWrong(3)
    const byKey = []
    for (const n of [3, 2, 1]) {
      await d.press('Escape')
      await stackGone(n)
      byKey.push(await stackNow())
      wrong.push(...await coverWrong(byKey.at(-1).open.length))
    }
    check(`T-${kind}-esc`, 'contract', `三層對話框(${how})用鍵盤打開 → 焦點每次進到新的那一層;按三次 Esc → 每次只關最上面那一層、焦點回下面那一層裡開它的那顆按鈕`,
      same(entered, ['2', '3', 'none']) && same(byKey, STACK_CLOSED), { entered, byKey })
    check(`T-${kind}-cover`, 'contract', `三層對話框(${how})每一層各有一張遮罩蓋住下面那一層(淺深色都看得見);被蓋住的讀屏讀不到、滾輪捲不動,上面那一層關掉就恢復,頁面到最後一層關掉才捲得動`,
      wrong.length === 0, { wrong })
    }
    if (want(`T-${kind}-outside`)) {
    // 滑鼠:按開、按旁邊關。按的那一點依序在第二層、第一層、頁面上
    await stackScene()
    for (const n of [1, 2, 3]) { await pressOn(`[data-opens="${n}"]`, `打開第 ${n} 層的按鈕`); await opened(n) }
    const byMouse = []
    for (const n of [3, 2, 1]) {
      const at = await pointOf(n - 1)
      if (at) await page.mouse.click(...at)
      await stackGone(n)
      await d.settle(); await d.focusStable()
      byMouse.push(await stackNow())
    }
    // 中鍵:Radix 對左鍵以外的鍵在按下當下就關,瀏覽器接著才處理那一下按壓的焦點(2026-12-24 前有收起動畫時焦點留在頁面)。上面沒關完就不再開,那一列已經紅
    let byMiddle = null
    if (byMouse.at(-1).open.length === 0) {
      await pressOn('[data-opens="1"]', '打開第 1 層的按鈕')
      await opened(1)
      await page.mouse.click(...PAGE_POINT, { button: 'middle' })
      await stackGone(1)
      await d.settle(); await d.focusStable()
      byMiddle = await stackNow()
    }
    check(`T-${kind}-outside`, 'contract', `三層對話框(${how})用滑鼠打開 → 按在第二層、第一層、頁面上 → 每次只關最上面那一層、焦點回開它的那顆按鈕;再開一層用中鍵按頁面,一樣`,
      same(byMouse, STACK_CLOSED) && same(byMiddle, STACK_CLOSED.at(-1)), { byMouse, byMiddle })
    }
    // 只有寫在另一層裡的那一種會吃掉下一下;平放的當場關也沒事(量到的),所以不立那一列
    if (kind === 'nested' && want('T-nested-middle')) {
    // 三層都開著時用中鍵按旁邊(按下當下就關),下一下左鍵要照樣關下一層:當場關的話,React 19 在同一次派送裡重掛下面那層的 pointerdown 聽者,
    // 它收不到這一下,「按在自己裡面」的記號清不掉,下一下被吃掉(lib/overlay-modal-mask.ts closeAfterPress;2026-12-30)
    await stackScene()
    for (const n of [1, 2, 3]) { await pressOn(`[data-opens="${n}"]`, `打開第 ${n} 層的按鈕`); await opened(n) }
    const after = []
    for (const [n, button] of [[3, 'middle'], [2, 'left'], [1, 'left']]) {
      const at = await pointOf(n - 1)
      if (at) await page.mouse.click(...at, { button })
      await stackGone(n)
      await d.settle(); await d.focusStable()
      after.push(await stackNow())
    }
    check(`T-${kind}-middle`, 'contract', `三層對話框(${how})都開著,用中鍵按旁邊關掉最上面一層,接著兩下左鍵 → 每一下都關一層,沒有哪一下被吃掉`,
      same(after, STACK_CLOSED), { after })
    }
    if (kind === 'nested' && want(...MIDDLE_EDGES)) {
    // 按下到關掉之間不能有空檔(lib/overlay-modal-mask.ts closeAfterPress;修前等計時器才關,2026-12-30)
    const threeOpen = async () => {
      await stackScene()
      for (const n of [1, 2, 3]) { await pressOn(`[data-opens="${n}"]`, `打開第 ${n} 層的按鈕`); await opened(n) }
      return pointOf(2)
    }
    const result = async () => { await d.settle(); await d.focusStable(); return { open: (await stackNow()).open, closed: await page.evaluate(() => window.__stack.closed()) } }
    // 兩下之間只讓微工作跑、不讓計時器跑 = 頁面忙的時候連按兩下;真滑鼠兩下之間計時器有沒有跑到看機器快慢,所以在頁面裡送。
    // 兩個事件先建好:第二下是在關掉之前就按下的,時刻比關掉早(lib/outside-while-open.ts 照時刻判)
    let at = await threeOpen()
    await page.evaluate(PRESS_TWICE, at)
    await stackGone(3)
    const twice = await result()
    check('T-nested-middle-twice', 'contract', '三層對話框都開著,頁面忙的時候用中鍵在旁邊連按兩下 → 最上面一層關掉、只通知產品一次',
      same(twice, { open: [1, 2], closed: 1 }), twice)
    at = await threeOpen()
    const before = await page.evaluate(() => { window.addEventListener('pointerdown', () => window.__stack.reopen(), { once: true }); return window.__stack.closed() })
    await page.mouse.click(...at, { button: 'middle' })
    const reopen = await result()
    check('T-nested-middle-reopen', 'contract', '三層對話框都開著,用中鍵按旁邊,產品在同一下又把最上面一層打開 → 它留著,不會晚一步又被關掉',
      same(reopen, { open: [1, 2, 3], closed: before + 1 }), { ...reopen, before })
    at = await threeOpen()
    await page.evaluate(() => { document.addEventListener('pointerdown', (e) => e.stopPropagation(), { once: true }) })
    await page.mouse.click(...at, { button: 'middle' })
    await stackGone(3)
    const stopped = (await result()).open
    check('T-nested-middle-stopped', 'contract', '三層對話框都開著,產品在 document 上擋住「按下」往上傳,用中鍵按旁邊 → 最上面一層照樣關',
      same(stopped, [1, 2]), { stopped })
    }
    await finish()
  }
  await page.emulateMedia({ reducedMotion: 'reduce' })
  return checks
}

/** 頁面端:在 [x, y] 用中鍵連按兩下 */
const PRESS_TWICE = async ([x, y]) => {
  const target = document.elementFromPoint(x, y) ?? document.body
  const press = () => new PointerEvent('pointerdown', { bubbles: true, cancelable: true, composed: true, pointerType: 'mouse', button: 1, buttons: 4, clientX: x, clientY: y })
  for (const event of [press(), press()]) {
    target.dispatchEvent(event)
    for (let k = 0; k < 20; k += 1) await null
  }
}
const STYLE = await compileDsCss({ root: SOURCE_ROOT, extraSources: [HARNESS] })
const VIEWPORT = { width: 1280, height: 960 }

async function runVariant(page, label, mutate, depEnv, only = null, steps = runChecks) {
  const code = await bundleDsHarness({ root: SOURCE_ROOT, harness: HARNESS, harnessName: 'overlay-nested-dismiss-harness.tsx', mutate, depEnv })
  mutate?.assertApplied?.()
  const { pageErrors, dispose } = await mountHarness(page, code, 'main[data-scene]'), watch = watchPage(page, pageErrors)
  try {
    await page.addStyleTag({ content: STYLE })
    const checks = await watch.judge(() => steps(page, only))
    const unmeasured = only instanceof Set && [...only].filter((id) => !checks.some((c) => c.id === id))
    if (unmeasured && unmeasured.length) throw new InstrumentError(`要量的 ${unmeasured.join(' / ')} 沒有走到(列名改了沒跟著改)`)
    return { label, checks }
  } finally {
    watch.dispose()
    dispose()
  }
}

function report({ label, checks }) {
  console.log(`\n── ${label} ──`)
  for (const c of checks) {
    console.log(`  ${c.pass ? '✓' : '✗'} ${c.id.padEnd(34)} ${c.kind === 'control' ? '[對照] ' : ''}${c.title}`)
    if (!c.pass) console.log(`      實得:${JSON.stringify(c.detail)}`)
  }
}
const redIds = (checks) => checks.filter((c) => !c.pass).map((c) => c.id).sort()
/** 判定紅的那一行 —— 判定模式與 selftest 基準共用(CI 只跑 --selftest,基準紅就是產品裁決,不能只印「量具不可信」) */
const verdictRedLine = (red) => `\n✗ 浮層裡的欄位點外關閉:${red.length} 條不符(${red.join(' / ')})—— SSOT overlay-surface.spec.md「Esc / 點外面關閉」、keyboard-model-canonical.md「Esc 一次只關最內層」`

// ── (O)剛打開就用真的按鍵按 Esc(BL-1396)──
// 真的按鍵:瀏覽器在兩個監聽之間會讓 React 更新畫面,程式派送的不會 —— 同一下被兩層各處理一次,只有真的按鍵量得到。
// 不靠快慢:該按的那一刻由頁面通知外面,頁面忙到那一下真的排進來才放手(`lib/key-in-gap.mjs`);放手後先輪到按鍵,React 排給下面幾層的重繪還沒跑。
// 2026-12-26 前是固定忙 60 毫秒、外面固定等 20 或 40 毫秒才按:CI 慢時按得太早或太晚,都變成平常的按法,弄壞也不紅。
const OPEN_HARNESS = `
import * as React from 'react'
import { createPortal } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSub, DropdownMenuSubTrigger, DropdownMenuSubContent } from '@/design-system/components/DropdownMenu/dropdown-menu'
import { Dialog, DialogTrigger, DialogContent, DialogHeader, DialogTitle, DialogBody } from '@/design-system/components/Dialog/dialog'
import { Sheet, SheetTrigger, SheetContent, SheetHeader, SheetTitle, SheetBody } from '@/design-system/components/Sheet/sheet'
import { Popover, PopoverAnchor, PopoverTrigger, PopoverContent } from '@/design-system/components/Popover/popover'
import { FileViewer } from '@/design-system/components/FileViewer/file-viewer'
import { AgentPanel } from '@/design-system/components/AgentPanel/agent-panel'
import { AgentPanelDock } from '@/design-system/components/AgentPanel/agent-panel-fab'
import { AppShell, useAppShell } from '@/design-system/components/AppShell/app-shell'
import { SidebarProvider } from '@/design-system/components/Sidebar/sidebar'
import { InlineEdit } from '@/design-system/components/InlineEdit/inline-edit'
import { Coachmark } from '@/design-system/components/Coachmark/coachmark'
import { Select } from '@/design-system/components/Select/select'
import { DatePicker } from '@/design-system/components/DatePicker/date-picker'
const w = window as any
const hear = (name: string) => () => { w.__heard.push(name) }
const Menu = () => <DropdownMenu><DropdownMenuTrigger asChild><button data-open="選單">更多</button></DropdownMenuTrigger><DropdownMenuContent onEscapeKeyDown={hear('選單')}>
  <DropdownMenuSub><DropdownMenuSubTrigger>移動到</DropdownMenuSubTrigger><DropdownMenuSubContent onEscapeKeyDown={hear('第二層')}>
    <DropdownMenuSub><DropdownMenuSubTrigger>行動 App 改版</DropdownMenuSubTrigger><DropdownMenuSubContent onEscapeKeyDown={hear('第三層')}><DropdownMenuItem>待辦</DropdownMenuItem></DropdownMenuSubContent></DropdownMenuSub>
  </DropdownMenuSubContent></DropdownMenuSub></DropdownMenuContent></DropdownMenu>
const Panel = ({ children }: any) => <Popover><PopoverTrigger asChild><button data-open="面板">篩選</button></PopoverTrigger><PopoverContent onEscapeKeyDown={hear('面板')}><div>{children}</div></PopoverContent></Popover>
const Box = ({ children }: any) => <Dialog defaultOpen><DialogContent onEscapeKeyDown={hear('對話框')}><DialogHeader><DialogTitle>編輯任務</DialogTitle></DialogHeader><DialogBody>{children}</DialogBody></DialogContent></Dialog>
const Side = ({ children }: any) => <Sheet defaultOpen><SheetContent onEscapeKeyDown={hear('側板')}><SheetHeader><SheetTitle>任務</SheetTitle></SheetHeader><SheetBody>{children}</SheetBody></SheetContent></Sheet>
const Confirm = () => { const [open, setOpen] = React.useState(false); return <><button data-open="確認" onClick={() => setOpen(true)}>刪除</button><Dialog open={open} onOpenChange={setOpen}><DialogContent onEscapeKeyDown={hear('確認')}><DialogHeader><DialogTitle>刪除這一筆?</DialogTitle></DialogHeader><DialogBody>刪除後無法復原。</DialogBody></DialogContent></Dialog></> }
const ByCode = ({ children }: any) => { const [open, setOpen] = React.useState(false); w.__openByCode = () => setTimeout(() => setOpen(true), 20); return children(open, setOpen) }
const Field = () => <div data-open="欄位"><Select aria-label="部門" options={[{ value: 'a', label: '業務部' }, { value: 'b', label: '採購部' }]} value="a" onChange={() => {}} /></div>
const Day = () => <div data-open="欄位"><DatePicker aria-label="到期日" /></div>
// 改過還沒存的對話框:按 Esc 不關,問「要放棄修改?」
const Dirty = ({ children }: any) => { const [asking, setAsking] = React.useState(false); return <Dialog open onOpenChange={() => setAsking(true)}><DialogContent><DialogHeader><DialogTitle>編輯任務</DialogTitle></DialogHeader><DialogBody>{children}<Dialog open={asking} onOpenChange={setAsking}><DialogContent><DialogHeader><DialogTitle>要放棄修改?</DialogTitle></DialogHeader><DialogBody>還沒存的內容會不見。</DialogBody></DialogContent></Dialog></DialogBody></DialogContent></Dialog> }
// 同上,有寫到一半的描述和「取消」;框裡有一塊按得到、停不住焦點的「從範本帶入」也會問
const DirtyNote = ({ kind }: any) => { const [asking, setAsking] = React.useState(false), keep = React.useRef<HTMLDivElement>(null), given = React.useCallback(() => [keep.current!], []), at = { open: true, onOpenChange: () => setAsking(true) }, form = <><textarea aria-label="描述" /><div data-inside="" onClick={() => setAsking(true)}>從範本帶入</div></>
  const task = (more?: any) => <Dialog {...at} {...more}><DialogContent><DialogHeader><DialogTitle>編輯任務</DialogTitle></DialogHeader><DialogBody>{form}</DialogBody></DialogContent></Dialog>
  return <>{kind === '側板' ? <Sheet {...at}><SheetContent><SheetHeader><SheetTitle>編輯任務</SheetTitle></SheetHeader><SheetBody>{form}</SheetBody></SheetContent></Sheet> : kind === '並存' ? <><div ref={keep}><button>AI 助理</button></div>{task({ persistentElements: given })}</> : task()}
    <Dialog open={asking} onOpenChange={setAsking}><DialogContent><DialogHeader><DialogTitle>要放棄修改?</DialogTitle></DialogHeader><DialogBody>還沒存的內容會不見。<button data-keep="" onClick={() => setAsking(false)}>取消</button></DialogBody></DialogContent></Dialog></> }
// 關掉就整個拿掉(沒有收起動畫)
const Gone = () => { const [open, setOpen] = React.useState(false); return <><button data-open="確認" onClick={() => setOpen(true)}>刪除</button>{open && <Dialog open onOpenChange={setOpen}><DialogContent><DialogHeader><DialogTitle>刪除這一筆?</DialogTitle></DialogHeader><DialogBody>刪除後無法復原。</DialogBody></DialogContent></Dialog>}</> }
// 裡面的控件宣告「這一下 Esc 我會用掉」、實際上沒有用 → 守門會把同一下重派一次
const Unclaimed = () => <div onKeyDown={(e) => w.__heard.push(e.key)}><Dialog open><DialogContent><DialogHeader><DialogTitle>編輯任務</DialogTitle></DialogHeader><DialogBody><div data-escape-layer="subtree"><input data-open="欄位" aria-label="標題" /></div></DialogBody></DialogContent></Dialog></div>
const Opener = ({ at, children }: any) => { const [open, setOpen] = React.useState(false); return <><button data-open="開" style={at && { position: 'fixed', ...at }} onClick={() => setOpen(true)}>新增事件</button>{children(open, setOpen)}</> }
const AgentBox = (props: any) => { const [open, setOpen] = React.useState(true); return <AgentPanel open={open} {...props} onClose={() => { hear('關面板')(); setOpen(false) }}><input aria-label="訊息" /></AgentPanel> }
// AppShell 只佔右邊,左邊是它外面的平台列;遮罩另一段蓋住那裡(maskContainer)
// 並存對話框開在 AI 面板浮層底下
const Under = () => { const { coexistence: c } = useAppShell(); return <Dialog defaultOpen persistentElements={c.persistentElements}><DialogContent portalContainer={c.portalContainer} maskContainer={c.maskContainer}><DialogHeader><DialogTitle>編輯任務</DialogTitle></DialogHeader><DialogBody><input aria-label="標題" /></DialogBody></DialogContent></Dialog> }
const AgentShell = ({ children = '主畫面', agent = <AgentBox /> }: any) => { const [stage, setStage] = React.useState<HTMLElement | null>(null)
  return <div ref={setStage} style={{ position: 'fixed', left: 0, top: 0, width: 820, height: 600, display: 'flex' }}><div style={{ width: 120, flex: 'none' }}>平台列</div><div style={{ position: 'relative', flex: 1, minWidth: 0 }}>
    <SidebarProvider style={{ minHeight: 0, height: '100%' }}><AppShell layout="primary-sidebar" mainMinWidth={560} className="h-full" coexistence={{ maskContainer: stage }} agent={agent}>{children}</AppShell></SidebarProvider></div></div> }
const FromPanel = () => { const [at, go] = React.useState(1); return <><Popover open={at === 1} onOpenChange={() => {}}><PopoverAnchor asChild><button style={{ position: 'fixed', left: 570, top: 350, width: 60, height: 30 }}>⋯</button></PopoverAnchor><PopoverContent aria-label="事件"><button style={{ width: '100%', height: 80 }} onClick={() => go(2)}>刪除</button></PopoverContent></Popover><Dialog open={at === 2} onOpenChange={() => go(3)}><DialogContent><DialogHeader><DialogTitle>刪除事件?</DialogTitle></DialogHeader><DialogBody><button style={{ width: '100%', height: 400 }} onClick={() => { hear('刪除')(); go(3) }}>確認刪除</button></DialogBody></DialogContent></Dialog></> }
// 兩張都在正中央、裡面那一顆在同一個位置;stack = 第一張留著;data-opens = 打開下一張的那顆(弄壞 dbl-inside-any 不擋它,不然造不出第二張)
const Swapped = ({ stack }: any) => { const [at, go] = React.useState(1); return <>{[['編輯事件', '刪除'], ['刪除事件?', '確認刪除']].map(([title, name], i) => <Dialog key={title} open={at === i + 1 || (stack && at === 2)} onOpenChange={() => go(3)}><DialogContent><DialogHeader><DialogTitle>{title}</DialogTitle></DialogHeader><DialogBody><button data-opens={i ? undefined : ''} style={{ width: '100%', height: 400 }} onClick={() => { if (i) hear('刪除')(); go(at + 1) }}>{name}</button></DialogBody></DialogContent></Dialog>)}</> }
const Steps = () => { const [n, go] = React.useState(1); return <Dialog key={n} open onOpenChange={() => {}}><DialogContent><DialogHeader><DialogTitle>{'第 ' + n + ' 步'}</DialogTitle></DialogHeader><DialogBody><button data-opens="" style={{ width: '100%', height: 400 }} onClick={() => { hear('第 ' + (n + 1) + ' 步')(); go(n + 1) }}>下一步</button></DialogBody></DialogContent></Dialog> }
const Tour = () => { const [n, go] = React.useState(1); w.__step = n; return <Coachmark key={n} open onOpenChange={() => {}} title={'第 ' + n + ' 步'} description="照著做一次" step={{ current: n, total: 9 }} onNext={() => go(n + 1)} /> }
const Aside = ({ children, talk }: any) => { const keep = React.useRef<HTMLDivElement>(null); return <><div ref={keep}><button data-ink="助理" style={{ padding: 8, background: '#fff' }}>AI 助理</button>{talk && <input aria-label="訊息" />}</div>{children(() => [keep.current!])}</> }
// 打開並存對話框的那一顆(DialogTrigger)自己就在常駐區裡
const KeptTrigger = () => { const keep = React.useRef<HTMLDivElement>(null), given = React.useCallback(() => [keep.current!], [])
  return <Dialog persistentElements={given}><div ref={keep}><DialogTrigger asChild><button data-open="常駐">編輯任務</button></DialogTrigger><input aria-label="訊息" /></div><DialogContent><DialogHeader><DialogTitle>編輯任務</DialogTitle></DialogHeader><DialogBody><input aria-label="標題" /><Field /></DialogBody></DialogContent></Dialog> }
// 改過欄位的一層:產品在「框外」回呼裡問要不要放棄。__outside = 三個回呼依序被叫到的
const OUTSIDE = Object.fromEntries(['onPointerDownOutside', 'onFocusOutside', 'onInteractOutside'].map((name) => [name, () => { w.__outside.push(name) }]))
const PHOTO = 'data:image/gif;base64,R0lGODlhAQABAAAAACwAAAAAAQABAAA='
const AskDiscard = ({ kind }: any) => { const [open, setOpen] = React.useState(false), [asking, setAsking] = React.useState(false)
  const outside = { ...OUTSIDE, onInteractOutside: () => { OUTSIDE.onInteractOutside(); setAsking(true) } }
  const at = { open, onOpenChange: setOpen }, opener = <button data-open="開">編輯任務</button>, form = <><input aria-label="標題" defaultValue="寫週報" /><button data-done="" onClick={() => setOpen(false)}>完成</button></>
  return <>{kind === '對話框' ? <Dialog {...at}><DialogTrigger asChild>{opener}</DialogTrigger><DialogContent {...outside}><DialogHeader><DialogTitle>編輯任務</DialogTitle></DialogHeader><DialogBody>{form}</DialogBody></DialogContent></Dialog>
    : kind === '側板' ? <Sheet {...at}><SheetTrigger asChild>{opener}</SheetTrigger><SheetContent {...outside}><SheetHeader><SheetTitle>編輯任務</SheetTitle></SheetHeader><SheetBody>{form}</SheetBody></SheetContent></Sheet>
    : kind === '小面板' ? <Popover {...at}><PopoverTrigger asChild>{opener}</PopoverTrigger><PopoverContent {...outside}>{form}</PopoverContent></Popover>
    : kind === '選單' ? <DropdownMenu {...at}><DropdownMenuTrigger asChild>{opener}</DropdownMenuTrigger><DropdownMenuContent {...outside}><DropdownMenuItem data-done="">標為完成</DropdownMenuItem></DropdownMenuContent></DropdownMenu>
    : <><button data-open="開" onClick={() => setOpen(true)}>合約.png</button><FileViewer {...at} {...outside} labels={{ close: '關閉' }} files={[{ id: 'a', name: '合約.png', mimeType: 'image/png', url: PHOTO, size: 10 }]} /></>}
    {asking && <p data-asking="">要放棄修改嗎?</p>}</> }
// 同一頁三顆普通按鈕(不是元件的觸發鈕),各打開一種不擋頁面的浮層
const Reopen = () => { const [at, go] = React.useState(''); const of = (kind: string) => ({ open: at === kind, onOpenChange: (open: boolean) => go(open ? kind : '') }), button = (kind: string) => <button data-open={kind} onClick={() => go(kind)}>{'看' + kind}</button>, field = <input aria-label="備註" />
  return <>{button('對話框')}{button('側板')}<Popover {...of('小面板')}><PopoverAnchor asChild><span>{button('小面板')}</span></PopoverAnchor><PopoverContent aria-label="備註">{field}</PopoverContent></Popover>
    <Dialog modal={false} {...of('對話框')}><DialogContent><DialogHeader><DialogTitle>任務</DialogTitle></DialogHeader><DialogBody>{field}</DialogBody></DialogContent></Dialog><Sheet modal={false} {...of('側板')}><SheetContent><SheetHeader><SheetTitle>任務</SheetTitle></SheetHeader><SheetBody>{field}</SheetBody></SheetContent></Sheet></> }
// 收起途中又按一次 Esc,那一下還沒交給下一層、產品這時打開另一層(存好了送回來的下一步);by = 'control':欄位自己收 Esc、改過就問要不要放棄
const Later = ({ by }: any) => { const [first, setFirst] = React.useState(false), [then, setThen] = React.useState(false); w.__then = () => setThen(true)
  return <><Dialog open={first} onOpenChange={setFirst}><DialogTrigger asChild><button data-open="對話框">編輯任務</button></DialogTrigger><DialogContent data-layer="先開的"><DialogHeader><DialogTitle>編輯任務</DialogTitle></DialogHeader><DialogBody>{by ? <div data-escape-layer="subtree"><input aria-label="標題" onKeyDown={(e) => { if (e.key === 'Escape') setThen(true) }} /></div> : <input aria-label="標題" />}</DialogBody></DialogContent></Dialog>
    <Dialog open={then} onOpenChange={setThen}><DialogContent data-layer="後來的"><DialogHeader><DialogTitle>接著新增下一筆?</DialogTitle></DialogHeader><DialogBody>剛才那一筆存好了。</DialogBody></DialogContent></Dialog></> }
// 並存對話框開著,上面再開一個對話框或檢視器(viewer):given = 上面也傳 persistentElements、portalContainer,不然什麼都不傳(對照);inside = 底下那個放在頁面裡的容器,不然掛 body;
// nested = 寫在底下那一層裡、用 DialogTrigger 開;load = 一進頁面就兩個都開著(重新整理)。__under = 先關掉底下那個
// 檢視器佔滿它的舞台:給它助理以外的右半邊
const OverCoexist = ({ given, viewer, inside, outer, nested, load }: any) => { const [open, setOpen] = React.useState(!!load), [upper, setUpper] = React.useState(!!load), [box, setBox] = React.useState<any>(null); w.__under = () => setOpen(false)
  const content = (title: string, at: any, rest?: any) => <DialogContent height="hug" data-layer={title} portalContainer={at}><DialogHeader><DialogTitle>{title}</DialogTitle></DialogHeader><DialogBody><input aria-label={title} />{rest}</DialogBody>{rest && <div style={{ padding: '80px 20px 20px' }}><button data-ink="下面" style={{ height: 40, padding: 12, background: '#0066ff' }}>儲存</button></div>}</DialogContent>
  return <Aside talk>{(keep: any) => { const area = given ? keep : undefined, at = given && !outer ? box : undefined
    return <><div ref={setBox} style={viewer && { position: 'fixed', inset: '0 0 0 50%', transform: 'translateZ(0)' }} /><button data-open="下層" onClick={() => setOpen(true)}>編輯任務</button>
      <Dialog open={open} onOpenChange={setOpen} persistentElements={keep}>{content('編輯任務', inside ? box : undefined, nested ? <Dialog persistentElements={area}><DialogTrigger asChild><button data-open="上層">選範本</button></DialogTrigger>{content('選範本', at)}</Dialog> : <button data-open="上層" onClick={() => setUpper(true)}>選範本</button>)}</Dialog>
      {nested ? null : viewer ? <FileViewer open={upper} onOpenChange={setUpper} files={NOTE} persistentElements={area} portalContainer={at} data-layer="選範本" /> : <Dialog open={upper} onOpenChange={setUpper} persistentElements={area}>{content('選範本', at)}</Dialog>}</> }}</Aside> }
// 保留的節點本身會換掉(入口鈕 → 面板),外面沒有固定的殼;inline = 保留區寫成行內函式,外層一重畫就是新的,上面還有一個確認框放在同一個容器裡
const KeepSwap = ({ inline }: any) => { const keep = React.useRef<any>(null), [panel, setPanel] = React.useState(false), given = React.useCallback(() => [keep.current], []), [box, setBox] = React.useState<any>(null); w.__swap = () => setPanel(true)
  return <>{panel ? <div ref={keep}><p>想問什麼?</p></div> : <button ref={keep} data-open="助理" onClick={() => setPanel(true)}>AI 助理</button>}
    <div ref={setBox} />{box && <Dialog defaultOpen persistentElements={inline ? () => [keep.current] : given}><DialogContent portalContainer={box}><DialogHeader><DialogTitle>編輯任務</DialogTitle></DialogHeader><DialogBody>
      <Dialog><DialogTrigger asChild><button data-open="確認">轉給別的部門</button></DialogTrigger><DialogContent portalContainer={box}><DialogHeader><DialogTitle>轉給哪個部門?</DialogTitle></DialogHeader><DialogBody data-upper><Field /></DialogBody></DialogContent></Dialog></DialogBody></DialogContent></Dialog>}</> }
// 保留區寫成行內函式,外層一重畫就是新的(__again);裡面有一個一般確認框、一個下拉
const KeepInline = () => { const [, again] = React.useState(0), [asking, setAsking] = React.useState(false); w.__again = () => again((n) => n + 1)
  return <Aside>{(keep: any) => <Dialog defaultOpen persistentElements={keep}><DialogContent><DialogHeader><DialogTitle>編輯任務</DialogTitle></DialogHeader><DialogBody><button data-open="確認" onClick={() => setAsking(true)}>刪除</button><Field />
    <Dialog open={asking} onOpenChange={setAsking}><DialogContent><DialogHeader><DialogTitle>刪除這一筆?</DialogTitle></DialogHeader><DialogBody><button data-stay onClick={() => setAsking(false)}>先不刪</button></DialogBody></DialogContent></Dialog></DialogBody></DialogContent></Dialog>}</Aside> }
// 一般側板 / 對話框開著,上面再開並存的對話框 / 檢視器;swap = 同一下把底下那個關掉、換並存的打開;own = 保留區只傳給 DialogContent、Dialog 自己寫 modal={false}
const NOTE = [{ id: 'a', name: '出貨單.txt', mimeType: 'text/plain', url: 'data:text/plain,1' }]
const Over = ({ base: Base = Dialog, content: Content = DialogContent, viewer, swap, load, own }: any) => { const [open, setOpen] = React.useState(true), [upper, setUpper] = React.useState(!!load), [box, setBox] = React.useState<any>(null); w.__under = () => setOpen(false)
  return <Aside>{(keep: any) => <><div ref={setBox} /><Base open={open} onOpenChange={setOpen}><Content data-layer="編輯訂單"><DialogHeader><DialogTitle>編輯訂單</DialogTitle></DialogHeader><DialogBody><input aria-label="客戶" /><button data-open="上層" onClick={() => { if (swap) setOpen(false); setUpper(true) }}>新增客戶</button></DialogBody></Content></Base>
    {viewer ? <FileViewer open={upper} onOpenChange={setUpper} files={NOTE} persistentElements={keep} portalContainer={box} data-layer="上層" />
      : <Dialog open={upper} onOpenChange={setUpper} {...(own ? { modal: false } : { persistentElements: keep })}><DialogContent height="hug" data-layer="上層" portalContainer={box} persistentElements={own ? keep : undefined}><DialogHeader><DialogTitle>新增客戶</DialogTitle></DialogHeader><DialogBody><input aria-label="名稱" /></DialogBody></DialogContent></Dialog>}</>}</Aside> }
// 三個並存的一個疊一個,越上面越矮:下面兩個都留一截露出來
const Three = () => { const [n, setN] = React.useState(0), size = ['420px', '260px', '100px']; w.__layers = setN
  return <Aside>{(keep: any) => size.map((height, i) => <Dialog key={i} open={n > i} onOpenChange={(open) => { if (!open) setN(i) }} persistentElements={keep}><DialogContent height="hug" data-layer={'第' + (i + 1)}><DialogHeader><DialogTitle>{'第' + (i + 1)}</DialogTitle></DialogHeader><div style={{ height, display: 'flex', alignItems: 'end', justifyContent: 'space-between', padding: '0 20px 20px' }}>{['草稿', '儲存'].map((label) => <button key={label} data-ink={'第' + (i + 1)} style={{ height: 40, padding: 12, background: '#0066ff' }}>{label}</button>)}</div></DialogContent></Dialog>)}</Aside> }
// 打開並存的那一個,同一下也打開確認框(「還原上次的草稿?」):寫在它裡面、一掛上就開;或並排寫在它前面(before)、後面
const Ask = ({ open, set }: any) => <Dialog open={open} onOpenChange={set}><DialogContent width="sm" data-layer="確認"><DialogHeader><DialogTitle>還原上次的草稿?</DialogTitle></DialogHeader><DialogBody><button data-yes onClick={() => set(false)}>還原</button></DialogBody></DialogContent></Dialog>
const AskInside = () => { const [ask, setAsk] = React.useState(true); React.useEffect(() => { w.__mounted += 1 }, []); return <><input aria-label="標題" /><Ask open={ask} set={setAsk} /></> }
const AskOnOpen = ({ inside, viewer, before, under }: any) => { const [open, setOpen] = React.useState(false), [ask, setAsk] = React.useState(false), side = <Ask open={ask} set={setAsk} />; React.useState(() => { w.__mounted = 0 })
  const button = <button data-open="編輯" onClick={() => { setOpen(true); setAsk(!inside) }}>編輯任務</button>
  return <Aside>{(keep: any) => <>{under ? <Dialog defaultOpen><DialogContent><DialogHeader><DialogTitle>專案</DialogTitle></DialogHeader><DialogBody>{button}</DialogBody></DialogContent></Dialog> : button}{before && side}
    {viewer ? <FileViewer open={open} onOpenChange={setOpen} files={NOTE} persistentElements={keep} data-layer="編輯任務" />
      : <Dialog open={open} onOpenChange={setOpen} persistentElements={keep}><DialogContent data-layer="編輯任務"><DialogHeader><DialogTitle>編輯任務</DialogTitle></DialogHeader><DialogBody>{inside ? <AskInside /> : <input aria-label="標題" />}</DialogBody></DialogContent></Dialog>}{!before && !inside && side}</>}</Aside> }
// 確認框掛在整頁的外框上(不是 body、也不是編輯框所在的舞台;AppShell 的並存宿主就是它);編輯框開著時才跳出來,或同一下就跳出來(same)。提示、教學 = 產品自己掛的小層,沒經過 DS 傳送門:一個在舞台裡,一個在外框上
const AskFrame = ({ same }: any) => { const [frame, setFrame] = React.useState<any>(null), [stage, setStage] = React.useState<any>(null), [open, setOpen] = React.useState(false), [ask, setAsk] = React.useState(false), [tip, setTip] = React.useState(false), [tour, setTour] = React.useState(false)
  return <div ref={setFrame} style={{ position: 'relative', height: 600, transform: 'translateZ(0)' }}><Aside>{(keep: any) => <><div ref={setStage} /><button data-open="編輯" onClick={() => { setOpen(true); setAsk(!!same) }}>編輯任務</button>
    <Dialog open={open} onOpenChange={setOpen} persistentElements={keep}><DialogContent data-layer="編輯任務" portalContainer={stage} maskContainer={frame}><DialogHeader><DialogTitle>編輯任務</DialogTitle></DialogHeader><DialogBody><input aria-label="標題" /><button data-open="提示" onClick={() => { setTip(true); setTour(true) }}>說明</button><button data-open="確認" onClick={() => setAsk(true)}>放棄修改</button></DialogBody></DialogContent></Dialog>
    <Dialog open={ask} onOpenChange={setAsk}><DialogContent width="sm" data-layer="確認" portalContainer={frame}><DialogHeader><DialogTitle>放棄修改?</DialogTitle></DialogHeader><DialogBody><button data-yes onClick={() => setAsk(false)}>放棄</button></DialogBody></DialogContent></Dialog>
    {tip && stage && createPortal(<div data-tip style={{ position: 'absolute', right: 8, top: 40 }}><button>知道了</button></div>, stage)}{tour && frame && createPortal(<div data-tour style={{ position: 'fixed', right: 8, top: 8 }}><button>下一步</button></div>, frame)}</>}</Aside></div> }
// 沒有常駐區的一般對話框:沒傳 open、由觸發鈕打開的,記下通知那一刻開著幾層;有傳 open 的,傳 null(把「目前這一筆」直接當開關)就關上;一開始就是 null 的,按觸發鈕而產品沒接,不自己打開
const PlainOpen = () => { const [row, setRow] = React.useState<any>(null); w.__told = w.__told ?? []; const told = (v: boolean) => w.__told.push((v ? '開' : '關') + w.__openCount())
  return <><Dialog onOpenChange={told}><DialogTrigger asChild><button data-open="沒傳">新增</button></DialogTrigger><DialogContent data-layer="沒傳"><DialogHeader><DialogTitle>新增任務</DialogTitle></DialogHeader><DialogBody><Field /></DialogBody></DialogContent></Dialog>
    <button data-open="有傳" onClick={() => setRow('第 1 筆')}>第 1 筆</button><Dialog open={row} onOpenChange={() => setRow(null)}><DialogTrigger asChild><button data-open="沒接">第 2 筆</button></DialogTrigger><DialogContent data-layer="有傳"><DialogHeader><DialogTitle>第 1 筆</DialogTitle></DialogHeader><DialogBody><button data-null onClick={() => setRow(null)}>完成</button></DialogBody></DialogContent></Dialog></> }
// 沒傳 open、由觸發鈕打開的,常駐區中途不見又回來(__area)
const AreaFlips = ({ from }: any) => { const [area, setArea] = React.useState(from); w.__area = () => setArea((v: boolean) => !v)
  return <Aside>{(keep: any) => <Dialog persistentElements={area ? keep : undefined}><DialogTrigger asChild><button data-open="新增">新增任務</button></DialogTrigger><DialogContent data-layer="新增"><DialogHeader><DialogTitle>新增任務</DialogTitle></DialogHeader><DialogBody><input aria-label="標題" /></DialogBody></DialogContent></Dialog>}</Aside> }
// 開關由檢查直接給(__again:哪一層、開不開),收起動畫播到一半就能再打開。two = 底下另有一個並存對話框
const AGAIN = ['一般對話框', '並存對話框', '側板', '一般檢視器', '並存檢視器']
const Again = ({ kind, two }: any) => { const [open, set] = React.useState<any>({}); w.__again = (on: boolean, ...which: string[]) => set((o: any) => ({ ...o, ...Object.fromEntries(which.map((k) => [k, on])) }))
  const of = (which: string) => ({ open: !!open[which], onOpenChange: (on: boolean) => w.__again(on, which) }), field = <button style={{ height: 200, width: '100%' }}>儲存</button>
  return <Aside>{(keep: any) => { const area = kind.startsWith('並存') ? keep : undefined, box = (which: string, given: any) => <Dialog {...of(which)} persistentElements={given}><DialogContent data-layer={which}><DialogHeader><DialogTitle>編輯任務</DialogTitle></DialogHeader><DialogBody>{field}</DialogBody></DialogContent></Dialog>
    return <>{two && box('底下', keep)}{kind === '側板' ? <Sheet {...of('上面')}><SheetContent data-layer="上面"><SheetHeader><SheetTitle>編輯任務</SheetTitle></SheetHeader><SheetBody>{field}</SheetBody></SheetContent></Sheet> : kind.endsWith('檢視器') ? <FileViewer {...of('上面')} files={NOTE} persistentElements={area} data-layer="上面" /> : box('上面', area)}</> }}</Aside> }
const BOTH = ['對話框>對話框', '對話框>檢視器', '檢視器>檢視器']
// 兩個並存的一個疊一個,開關都由程式給:__both(開不開, 哪幾個);__told = 哪一個自己叫了要關
w.__react = parseInt(React.version)
const Both = ({ kinds }: any) => { const [open, set] = React.useState<any>({}); w.__both = (on: boolean, ...which: string[]) => set((o: any) => ({ ...o, ...Object.fromEntries(which.map((k) => [k, on])) }))
  React.useState(() => { w.__told = [] })
  return <Aside>{(keep: any) => kinds.map((kind: string, i: number) => { const layer = ['下面', '上面'][i], root = { open: !!open[layer], onOpenChange: (on: boolean) => { if (!on) w.__told.push(layer); w.__both(on, layer) }, persistentElements: keep }
    return kind === '檢視器' ? <FileViewer key={i} {...root} files={NOTE} data-layer={layer} /> : <Dialog key={i} {...root}><DialogContent height="hug" data-layer={layer}><DialogHeader><DialogTitle>{layer}</DialogTitle></DialogHeader><DialogBody><div style={{ height: i ? 60 : 300 }}><button data-ink={layer} style={{ height: 40, padding: 12, background: '#0066ff' }}>儲存</button></div></DialogBody></DialogContent></Dialog> })}</Aside> }
// 下面檢視器(一張小圖,四周透明)、上面並存對話框;入口鈕在右下角,從檢視器透明的地方露出來
const PICTURE = [{ id: 'a', name: '現場照片.svg', mimeType: 'image/svg+xml', url: 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="200" height="150"><rect width="100%" height="100%" fill="#ff0000"/></svg>') }]
const OverViewer = () => { const [n, setN] = React.useState(0), keep = React.useRef<any>(null), given = React.useCallback(() => [keep.current], []); w.__layers = setN; w.__asked = 0
  return <><div ref={keep} style={{ position: 'fixed', right: 16, bottom: 16 }}><button data-ink="助理" aria-label="AI 助理" style={{ width: 40, height: 40, borderRadius: 20, background: '#0066ff' }} onClick={() => { w.__asked++ }} /></div>
    <FileViewer open={n > 0} onOpenChange={(open) => { if (!open) setN(0) }} files={PICTURE} persistentElements={given} data-layer="下面" /><Dialog open={n > 1} onOpenChange={(open) => { if (!open) setN(1) }} persistentElements={given}><DialogContent height="hug" data-layer="上面"><DialogHeader><DialogTitle>新增備註</DialogTitle></DialogHeader><DialogBody><input aria-label="備註" /></DialogBody></DialogContent></Dialog></> }
// 產品自己寫的對話框(只有 role="dialog",不是 DS 的)裡放一個並存的 DS 對話框:外層不在先後名單上,裡面那個照舊並存,遮罩也在外層裡
const OwnHost = () => { const [open, setOpen] = React.useState(false), [box, setBox] = React.useState<any>(null)
  return <Aside>{(keep: any) => <div role="dialog" aria-label="客戶資料" style={{ position: 'fixed', inset: '80px 0 0 0', background: '#fff' }}><button data-open="上層" onClick={() => setOpen(true)}>新增備註</button><div ref={setBox} style={{ position: 'absolute', inset: 0, transform: 'translate(0)', pointerEvents: open ? 'auto' : 'none' }} />
    <Dialog open={open} onOpenChange={setOpen} persistentElements={keep}><DialogContent height="hug" data-layer="備註" portalContainer={box}><DialogHeader><DialogTitle>新增備註</DialogTitle></DialogHeader><DialogBody><input aria-label="備註" /></DialogBody></DialogContent></Dialog></div>}</Aside> }
// 一進頁面就都開著:側板、寫在它後面的並存對話框,(three)再加並排寫在最後的確認框。__stage = 並存的那一個放在一開始就有的容器裡
const LoadOrder = ({ three, inner }: any) => <Aside>{(keep: any) => { const layers = (at?: any) => <><Sheet defaultOpen><SheetContent data-layer="側板"><SheetHeader><SheetTitle>編輯訂單</SheetTitle></SheetHeader><SheetBody><Field /></SheetBody></SheetContent></Sheet>
  <Dialog defaultOpen persistentElements={keep}><DialogContent data-layer="編輯任務" height="hug" portalContainer={at}><DialogHeader><DialogTitle>新增客戶</DialogTitle></DialogHeader><DialogBody><Field /></DialogBody></DialogContent></Dialog>
  {three && <Dialog defaultOpen><DialogContent data-layer="確認" height="hug"><DialogHeader><DialogTitle>還原草稿?</DialogTitle></DialogHeader><DialogBody><button>還原</button></DialogBody></DialogContent></Dialog>}</>
  return inner ? <Stage inset="0">{layers}</Stage> : layers() }}</Aside>
// 並存對話框開著時頁面換一塊(__turn):主區換新的、上面多一條橫幅、放對話框的那個容器裡也多一塊。主區裡有播報區,所以它不是整塊停用。inline = 保留區寫成行內函式、對話框跟著重畫
const PageTurn = ({ inline }: any) => { const [page, turn] = React.useState(1), keep = React.useRef<any>(null), given = React.useCallback(() => [keep.current], []), [box, setBox] = React.useState<any>(null); w.__turn = () => turn((n) => n + 1)
  const dialog = <Dialog defaultOpen persistentElements={inline ? () => [keep.current] : given}><DialogContent portalContainer={box}><DialogHeader><DialogTitle>編輯任務</DialogTitle></DialogHeader><DialogBody><Field /></DialogBody></DialogContent></Dialog>, still = React.useMemo(() => box && dialog, [box])
  return <div>{page > 1 && <div data-new="橫幅"><button>系統維護通知</button></div>}<main><p aria-live="polite" /><div key={page} data-new={page > 1 ? '主區' : undefined}><button>第 {page} 頁</button></div></main><aside ref={keep}><button data-open="助理">AI 助理</button></aside><div ref={setBox}>{page > 1 && <div data-new="容器"><button>第 {page} 頁的篩選</button></div>}</div>{inline ? box && dialog : still}</div> }
// 產品自己掛了「點外面」的回呼(改過才擋)
const OwnOutside = ({ viewer }: any) => { const own = { onPointerDownOutside: hear('點外面'), onFocusOutside: hear('焦點在外面'), onInteractOutside: hear('外面') }
  return <Aside>{(keep: any) => viewer ? <Stage inset="50% 0 0 0">{(stage: any) => <FileViewer defaultOpen files={NOTE} persistentElements={keep} portalContainer={stage} {...own} />}</Stage> : <Dialog defaultOpen persistentElements={keep}><DialogContent {...own}><DialogHeader><DialogTitle>編輯任務</DialogTitle></DialogHeader><DialogBody><input aria-label="標題" /></DialogBody></DialogContent></Dialog>}</Aside> }
// 自己記開關的並存對話框,開著時 AI 面板收掉、不再傳保留區(__panel)
const Given = ({ shell }: any) => { const at = React.useRef<any>(null), [panel, setPanel] = React.useState(false), [open, setOpen] = React.useState(false); w.__panel = setPanel
  const side = panel && <aside ref={shell ? undefined : at} style={{ position: 'fixed', right: 0, top: 0, width: 200, height: 200, background: '#fff' }}><textarea aria-label="問 AI" /></aside>
  return <><button data-open="任務" onClick={() => setOpen(true)}>編輯任務</button>{shell ? <div ref={at}>{side}</div> : side}<Dialog open={open} onOpenChange={setOpen} persistentElements={() => at.current ? [at.current] : []}><DialogContent><DialogHeader><DialogTitle>編輯任務</DialogTitle></DialogHeader><DialogBody><input aria-label="標題" /></DialogBody></DialogContent></Dialog></> }
const KeepGone = () => { const [panel, setPanel] = React.useState(true); w.__panel = setPanel; React.useState(() => { w.__told = [] })
  return <Aside>{(keep: any) => <Dialog persistentElements={panel ? keep : undefined} onOpenChange={(open) => w.__told.push(open ? '開' : '關')}><DialogTrigger asChild><button data-open="對話框">編輯任務</button></DialogTrigger><DialogContent><DialogHeader><DialogTitle>編輯任務</DialogTitle></DialogHeader><DialogBody><input aria-label="標題" /></DialogBody></DialogContent></Dialog>}</Aside> }
// 並存的舞台:只佔畫面上半,左下角在它外面
const Stage = ({ children, inset = '40px 0 50% 0' }: any) => { const [el, set] = React.useState<HTMLDivElement | null>(null); return <><div ref={set} style={{ position: 'fixed', inset, transform: 'translate(0)' }} />{el && children(el)}</> }
const SCENES: any = {
  'dbl-dialog': <Opener>{(open: any, setOpen: any) => <Dialog open={open} onOpenChange={setOpen}><DialogContent><DialogHeader><DialogTitle>新增事件</DialogTitle></DialogHeader><DialogBody><input aria-label="標題" /></DialogBody></DialogContent></Dialog>}</Opener>,
  'dbl-under': <Opener at={{ left: 560, top: 180, width: 80, height: 440 }}>{(open: any, setOpen: any) => <Dialog open={open} onOpenChange={setOpen}><DialogContent><DialogHeader><DialogTitle>新增事件</DialogTitle></DialogHeader><DialogBody><input aria-label="標題" /><p style={{ height: 400 }}>說明</p></DialogBody></DialogContent></Dialog>}</Opener>,
  'dbl-sheet': <Opener>{(open: any, setOpen: any) => <Sheet open={open} onOpenChange={setOpen}><SheetContent><SheetHeader><SheetTitle>任務</SheetTitle></SheetHeader><SheetBody><input aria-label="標題" /></SheetBody></SheetContent></Sheet>}</Opener>,
  'dbl-coexist': <Aside>{(keep: any) => <Opener>{(open: any, setOpen: any) => <Dialog open={open} onOpenChange={setOpen} persistentElements={keep}><DialogContent><DialogHeader><DialogTitle>新增事件</DialogTitle></DialogHeader><DialogBody><input aria-label="標題" /></DialogBody></DialogContent></Dialog>}</Opener>}</Aside>,
  'dbl-dirty': <Dirty>標題</Dirty>,
  'dbl-inside': <Opener at={{ left: 560, top: 400, width: 80, height: 40 }}>{(open: any, setOpen: any) => <Dialog open={open} onOpenChange={setOpen}><DialogContent><DialogHeader><DialogTitle>刪除事件?</DialogTitle></DialogHeader><DialogBody><button style={{ width: '100%', height: 400 }} onClick={() => { hear('刪除')(); setOpen(false) }}>確認刪除</button></DialogBody></DialogContent></Dialog>}</Opener>,
  'dbl-zoom': <Opener at={{ left: 560, top: 400, width: 80, height: 40 }}>{(open: any, setOpen: any) => <Dialog open={open} onOpenChange={setOpen}><DialogContent><DialogHeader><DialogTitle>現場照片</DialogTitle></DialogHeader><DialogBody><div style={{ width: '100%', height: 400 }} onMouseDown={hear('按住')} onDoubleClick={hear('放大')}>照片</div></DialogBody></DialogContent></Dialog>}</Opener>,
  'dbl-panel': <FromPanel />,
  'dbl-next': <Tour />, 'dbl-swap': <Swapped />, 'dbl-stack': <Swapped stack />, 'dbl-steps': <Steps />,
  'dbl-word': <Dialog open><DialogContent><DialogHeader><DialogTitle>編輯任務</DialogTitle></DialogHeader><DialogBody><div data-title><InlineEdit value="季度 計畫 會議" onCommit={() => {}} label="標題" /></div></DialogBody></DialogContent></Dialog>,
  'dbl-beside': <Aside>{(keep: any) => <Stage>{(stage: any) => <Opener at={{ left: 20, bottom: 20 }}>{(open: any, setOpen: any) => <Dialog open={open} onOpenChange={setOpen} persistentElements={keep}><DialogContent portalContainer={stage}><DialogHeader><DialogTitle>新增事件</DialogTitle></DialogHeader><DialogBody><input aria-label="標題" /></DialogBody></DialogContent></Dialog>}</Opener>}</Stage>}</Aside>,
  'mask-coexist': <Aside>{(keep: any) => <Dialog defaultOpen persistentElements={keep}><DialogContent onInteractOutside={(e) => e.preventDefault()}><DialogHeader><DialogTitle>編輯任務</DialogTitle></DialogHeader><DialogBody><input aria-label="標題" /></DialogBody></DialogContent></Dialog>}</Aside>,
  'mask-coexist-outer': <Aside>{(keep: any) => <Stage>{(stage: any) => <Dialog defaultOpen persistentElements={keep}><DialogContent portalContainer={stage} maskContainer={null} onInteractOutside={(e) => e.preventDefault()}><DialogHeader><DialogTitle>編輯任務</DialogTitle></DialogHeader><DialogBody><input aria-label="標題" /></DialogBody></DialogContent></Dialog>}</Stage>}</Aside>,
  'keep-trigger': <KeptTrigger />,
  reopen: <Reopen />, 'load-stage': <LoadOrder inner />, 'load-three': <LoadOrder three />, 'load-three-stage': <LoadOrder three inner />,
  ...Object.fromEntries(AGAIN.flatMap((kind) => [['again-' + kind, <Again kind={kind} />], ['again-' + kind + '-two', <Again kind={kind} two />]])),
  ...Object.fromEntries(['對話框', '側板', '小面板', '選單', '檢視器'].map((kind) => ['outside-' + kind, <AskDiscard kind={kind} />])),
  'keep-inline': <KeepInline />, 'keep-swap': <KeepSwap />, 'keep-swap-inline': <KeepSwap inline />, 'keep-trigger': <KeptTrigger />, 'keep-page': <PageTurn />, 'keep-page-inline': <PageTurn inline />, 'keep-own': <OwnOutside />, 'keep-own-viewer': <OwnOutside viewer />,
  'three': <Three />, 'own-host': <OwnHost />, 'over-viewer-clear': <OverViewer />, ...Object.fromEntries(BOTH.map((pair) => ['both-' + pair, <Both kinds={pair.split('>')} />])), 'over-sheet': <Over base={Sheet} content={SheetContent} />, 'over-dialog': <Over />, 'over-own': <Over own />, 'over-viewer': <Over viewer />, 'over-swap': <Over swap />, 'over-load': <Over load base={Sheet} content={SheetContent} />, 'over-load-viewer': <Over load viewer />, 'keep-given': <Given />, 'keep-given-shell': <Given shell />, ...Object.fromEntries(Object.entries({ inside: { inside: true }, outer: { inside: true, outer: true }, body: {}, nested: { inside: true, nested: true }, viewer: { inside: true, viewer: true }, load: { load: true } } as any).flatMap(([id, how]: any) => [['both-' + id, <OverCoexist {...how} given />], ['both-' + id + '-plain', <OverCoexist {...how} />], ['both-' + id + '-turn', <OverCoexist {...how} given key="換頁" />]])), 'keep-gone': <KeepGone />,
  'plain-open': <PlainOpen />, 'ask-frame': <AskFrame />, 'ask-frame-same': <AskFrame same />, 'ask-inside': <AskOnOpen inside />, 'ask-inside-under': <AskOnOpen inside under />, 'ask-after': <AskOnOpen />, 'ask-after-under': <AskOnOpen under />, 'area-gone': <AreaFlips key="gone" from />, 'area-comes': <AreaFlips key="comes" from={false} />, 'ask-after-viewer': <AskOnOpen viewer />, 'ask-before-viewer': <AskOnOpen viewer before />,
  'mask-dialog': <Box><input aria-label="標題" /></Box>, 'mask-sheet': <Side><input aria-label="標題" /></Side>, 'mask-dirty': <Dirty><input aria-label="標題" /></Dirty>,
  'mask-viewer-box': <Stage>{(stage: any) => <FileViewer defaultOpen files={NOTE} portalContainer={stage} onOpenChange={hear('關')} />}</Stage>,
  'mask-back': <DirtyNote />, 'mask-back-sheet': <DirtyNote kind="側板" />, 'mask-back-coexist': <DirtyNote kind="並存" />,
  'mask-blur': <Dialog open onOpenChange={hear('問要不要關')}><DialogContent><DialogHeader><DialogTitle>編輯任務</DialogTitle></DialogHeader><DialogBody><input aria-label="標題" onBlur={hear('離開欄位')} /></DialogBody></DialogContent></Dialog>,
  // 宿主 700 寬、主畫面至少 560 → 面板成浮層
  // 收起時換成入口鈕;800 寬、主畫面至少 560 → 浮層,300 → 並排
  ...Object.fromEntries([['agent-over', 560], ['agent-beside', 300]].map(([id, min]: any) => [id, <div style={{ position: 'fixed', left: 0, top: 0, width: 800, height: 600 }}><AgentPanelDock defaultOpen>{({ close }: any) => <AgentPanel hostMinWidth={min} onClose={close}><button onClick={close}>收起</button><input aria-label="訊息" /></AgentPanel>}</AgentPanelDock></div>])),
  'agent-over-modal': <AgentShell agent={<AgentPanelDock defaultOpen>{({ close }: any) => <AgentPanel onClose={close}><button onClick={close}>收起</button><input aria-label="訊息" /></AgentPanel>}</AgentPanelDock>}><Under /></AgentShell>,
  'agent-over-popover': <AgentShell agent={<AgentPanelDock defaultOpen>{({ close }: any) => <AgentPanel onClose={close}><button onClick={close}>收起</button><input aria-label="訊息" /></AgentPanel>}</AgentPanelDock>}><Popover defaultOpen><PopoverAnchor asChild><button>⋯</button></PopoverAnchor><PopoverContent aria-label="事件" onInteractOutside={(e: any) => e.preventDefault()}><button>刪除</button></PopoverContent></Popover></AgentShell>,
  'mask-agent': <div style={{ position: 'fixed', left: 0, top: 0, width: 700, height: 600 }}><AgentBox hostMinWidth={560} /></div>, 'mask-agent-split': <AgentShell />, 'mask-agent-over': <AgentShell><Under /></AgentShell>,
  later: <Later />, 'later-control': <Later by="control" />, unclaimed: <Unclaimed />, 'dirty-menu': <Dirty><Menu /></Dirty>, 'dirty-gone': <Dirty><Gone /></Dirty>,
  'dialog-code-popover': <Box><ByCode>{(open: any, setOpen: any) => <Popover open={open} onOpenChange={setOpen}><PopoverTrigger asChild><button>篩選</button></PopoverTrigger><PopoverContent onEscapeKeyDown={hear('面板')}>負責人</PopoverContent></Popover>}</ByCode></Box>,
  menu: <Menu />, 'dialog-menu': <Box><Menu /></Box>, 'sheet-menu': <Side><Menu /></Side>, 'popover-menu': <Panel><Menu /></Panel>,
  'dialog-dialog': <Box><Confirm /></Box>, 'sheet-dialog': <Side><Confirm /></Side>, 'popover-dialog': <Panel><Confirm /></Panel>,
  'dialog-popover': <Box><Panel>負責人</Panel></Box>, 'dialog-select': <Box><Field /></Box>, 'sheet-select': <Side><Field /></Side>, 'dialog-date': <Box><Day /></Box>,
}
const OPEN = '[data-state]:is([role="menu"], [role="dialog"]):not([data-state="closed"])'
w.__heard = []; w.__outside = []
w.__openCount = () => document.querySelectorAll(OPEN).length
const holdForKey = ${holdForKey}
// 在新的一層放進頁面的那一刻就忙(不能用 MutationObserver:要等 React 那一段做完才輪到它,由程式打開的那一列下層可能已經重繪完,弄壞也不紅)
w.__holdOnOpen = (capMs: number) => {
  const before = w.__openCount(), node = Node.prototype, { appendChild, insertBefore } = node
  const holding = (put: any) => function (this: Node, ...args: any[]) {
    const out = put.apply(this, args)
    if (w.__openCount() > before) { Object.assign(node, { appendChild, insertBefore }); holdForKey(capMs) }
    return out
  }
  w.__heard = []; w.__held = false
  Object.assign(node, { appendChild: holding(appendChild), insertBefore: holding(insertBefore) })
}
w.__holdOnKey = (capMs: number) => { w.__held = false; window.addEventListener('keydown', () => holdForKey(capMs), { capture: true, once: true }) }
const root = createRoot(document.getElementById('root')!); let shown = 0
w.__show = (scene: string) => root.render(<TooltipProvider><div key={++shown} data-case={scene} style={{ padding: 40 }}>{SCENES[scene]}</div></TooltipProvider>)
root.render(<div data-harness-ready>ready</div>)
`
/** opens = 依序打開的每一步(按鈕名 = 聚焦它按 Enter;'→' = 開下一層子選單;'程式' = 計時器到了由程式打開,不是使用者按的),最後一步剛打開就按 presses 下 Esc;heard = 各層的 onEscapeKeyDown 依序該被叫到的(每一下剛好一次) */
const openRow = (id, scene, what, opens, heard, presses = 1) => ({
  id, group: 'open', show: scene, motion: 'no-preference', what: `${what} → 只關 ${presses} 層,產品的處理每一下只收到一次`,
  run: async ({ page, d }) => {
    const count = () => page.evaluate(() => window.__openCount())
    let before = 0
    for (const [i, step] of opens.entries()) {
      if (step !== '→' && step !== '程式') await page.evaluate((name) => { const el = document.querySelector(`[data-open="${name}"]`); (el.matches('button') ? el : el.querySelector('button, input, [role="combobox"]')).focus() }, step)
      before = await count()
      const key = step === '→' ? 'ArrowRight' : 'Enter'
      if (i < opens.length - 1) { await page.keyboard.press(key); await page.waitForFunction((n) => window.__openCount() > n, before, { timeout: WAIT_CAP_MS }); await d.settle(); continue }
      const layerIn = await listenNow(page)
      await page.evaluate((ms) => window.__holdOnOpen(ms), WAIT_CAP_MS)
      // 只按下、還不放開:放開也是一筆輸入,會讓頁面誤以為 Esc 到了
      const opening = step === '程式' ? page.evaluate(() => { window.__openByCode() }) : page.keyboard.down(key)
      await layerIn()
      for (let n = 0; n < presses; n++) await page.keyboard.press('Escape')
      await opening
      if (step !== '程式') await page.keyboard.up(key)
      await mustBeHeld(page, `「${step}」打開時`)
    }
    const want = before + 1 - presses
    await page.waitForFunction((n) => window.__openCount() <= n, want, { timeout: CLOSE_GRACE_MS }).catch(() => {})
    await d.settle()
    const left = await count(), got = await page.evaluate(() => window.__heard)
    return [left === want && got.join() === heard.join(), `${before + 1} 層 → 剩 ${left}(要 ${want}),收到 Esc 的:${got.join('、') || '無'}`]
  },
})
/** 改過的對話框裡再開一層,連按兩下 Esc(第一下關上層、第二下問要不要放棄),再按一下關掉詢問 → 焦點回到打開上層的那一顆,不掉到頁面 */
/** `off` = 產品把動畫關掉:選單當下就卸掉、焦點晚一步才還(減少動態時多留看不見的一格,焦點當下就還,量不到這個空檔) */
const focusRow = (id, scene, what, opener, label, motion, off = false) => ({
  id, group: 'focus', show: scene, motion, what: `${what}連按兩下 Esc,再關掉「要放棄修改?」→ 焦點回到「${label}」`,
  run: async ({ page, d }) => {
    const still = off && await page.addStyleTag({ content: '* { animation: none !important }' })
    await page.evaluate((name) => document.querySelector(`[data-open="${name}"]`).focus(), opener)
    await page.keyboard.press('Enter')
    await page.waitForFunction(() => window.__openCount() === 2, null, { timeout: WAIT_CAP_MS })
    await d.settle()
    // 第一下正要處理時,第二下已經排好:處理完馬上輪到它,落在上層剛拿掉、焦點還沒還回去的那一刻
    const firstDown = await listenNow(page)
    await page.evaluate((ms) => window.__holdOnKey(ms), WAIT_CAP_MS)
    const first = page.keyboard.press('Escape')
    await firstDown()
    await Promise.all([first, page.keyboard.press('Escape')])
    await mustBeHeld(page, '連按兩下的第二下')
    const asked = await page.waitForFunction(() => [...document.querySelectorAll('[role="dialog"]')].some((e) => e.textContent.includes('要放棄修改?') && e.dataset.state === 'open'), null, { timeout: CLOSE_GRACE_MS }).then(() => true, () => false)
    if (!asked) return [false, '第二下沒有問要不要放棄']
    await d.settle()
    await page.keyboard.press('Escape')
    await page.waitForFunction(() => window.__openCount() === 1, null, { timeout: CLOSE_GRACE_MS }).catch(() => {})
    await d.settle()
    const at = await page.evaluate(() => (document.activeElement === document.body ? '頁面本身' : document.activeElement.textContent.trim()))
    if (still) await still.evaluate((el) => el.remove())
    return [at === label, `焦點在「${at}」`]
  },
})
/** 在 at 按一下,停一會兒再按同一個位置;again = 第二下瀏覽器給的連點次數(2 = 連點、1 = 隔久了的另一下)→ 剩 want 層;inside = 焦點還在最上面那一層原本的落點(有欄位 = 欄位) */
const dblRow = (id, scene, what, want, { again = 2, inside = true } = {}) => ({
  id, group: 'dbl', show: scene, motion: 'no-preference', what,
  run: async ({ page, d }) => {
    // 從按鈕打開;已經開著的(關掉前先問)按遮罩左上角
    const at = await page.evaluate(() => { const r = document.querySelector('[data-open="開"]')?.getBoundingClientRect(); return r ? [r.x + r.width / 2, r.y + r.height / 2] : [20, 20] })
    const before = await page.evaluate(() => window.__openCount())
    await page.mouse.move(...at)
    await page.mouse.down(); await page.mouse.up()
    await page.waitForFunction((n) => window.__openCount() > n, before, { timeout: WAIT_CAP_MS })
    await d.settle()
    await page.mouse.down({ clickCount: again }); await page.mouse.up({ clickCount: again })
    await page.waitForFunction((n) => window.__openCount() <= n, before, { timeout: CLOSE_GRACE_MS }).catch(() => {})
    await d.settle()
    const got = await page.evaluate(() => ({ left: window.__openCount(), inside: [...document.querySelectorAll('[role="dialog"][data-state="open"]')].at(-1)?.contains(document.activeElement) ?? false, field: document.activeElement.matches('input'), has: Boolean(document.querySelector('[role="dialog"] input')) }))
    const kept = got.inside && (!got.has || got.field)
    return [got.left === want && (!inside || kept), `剩 ${got.left} 層(要 ${want})${inside ? `,焦點${kept ? '在' : '不在'}原本的落點` : ''}`]
  },
})
/** 按在遮罩左上角(corner = 'bottom' 是左下角);left = 按完剩幾層;before / after = 按之前、按之後另外做的事;說得出焦點在不在最上面那個對話框裡(shell = 要剛好在外框上,不是還留在原本那一格) */
const maskRow = (id, scene, what, left, { button = 'right', corner = 'top', shell = false, before, after } = {}) => ({
  id, group: 'mask', show: scene, motion: 'no-preference', what: `${what} → 焦點留在對話框裡`,
  run: async ({ page, d }) => {
    await d.settle()
    await before?.(page, d)
    // 遮罩用位置認,不用「按不按得到它」認:並存的遮罩修前就是按不到
    const y = corner === 'top' ? 20 : page.viewportSize().height - 20
    if (!await page.evaluate((at) => [...document.querySelectorAll('[data-modal-mask], [data-coexistence-mask]:not([data-coexistence-mask-host]), [data-coexistence-mask-strip]')].some((el) => { const r = el.getBoundingClientRect(); return r.left <= 20 && r.right > 20 && r.top <= at && r.bottom > at }), y)) return [false, '那裡沒有遮罩,情境沒造出來']
    await page.mouse.click(20, y, { button })
    await d.settle()
    await after?.(page, d)
    await page.waitForFunction((n) => window.__openCount() === n, left, { timeout: CLOSE_GRACE_MS }).catch(() => {})
    await d.settle()
    const got = await page.evaluate((exact) => { const top = [...document.querySelectorAll('[role="dialog"][data-state="open"]')].at(-1); return { left: window.__openCount(), inside: exact ? top === document.activeElement : top?.contains(document.activeElement) ?? false } }, shell)
    return [got.left === left && got.inside, `剩 ${got.left} 層(要 ${left}),焦點${got.inside ? '在' : '不在'}對話框${shell ? '外框上' : '裡'}`]
  },
})
/** 打開確認框的那顆,剛好在框裡「刪除」的底下;again 同 dblRow */
const insideRow = (id, what, again, want, { show = 'dbl-inside', under = '確認刪除', motion = 'no-preference' } = {}) => ({
  id, group: 'dbl-in', show, motion, what,
  run: async ({ page, d }) => {
    await d.settle(); await page.evaluate(() => { window.__heard = [] })
    await page.mouse.move(600, 420)
    await page.mouse.down(); await page.mouse.up()
    await page.waitForFunction(() => window.__openCount() > 0, null, { timeout: WAIT_CAP_MS })
    await d.settle()
    if (await page.evaluate((want) => document.elementFromPoint(600, 420)?.textContent !== want, under)) throw new InstrumentError(`第二下底下不是框裡的「${under}」,是 ${await page.evaluate(() => document.elementFromPoint(600, 420)?.outerHTML.slice(0, 200))}`)
    // 2、3 = 同一串的第幾下(第三下之前先按第二下);1 = 另一串的第一下
    for (let n = Math.min(again, 2); n <= again; n++) { await page.mouse.down({ clickCount: n }); await page.mouse.up({ clickCount: n }); await d.settle() }
    const got = await page.evaluate(() => `${window.__heard.join('、') || '都沒有動'},剩 ${window.__openCount()} 層`)
    return [got === want, `${got}(要 ${want})`]
  },
})
/** 一下 Esc 只給按下那一刻就開著的層:補派之前才打開的那一層不被關掉,下一下照常關它 */
const laterRow = (id, scene, what, left, press) => ({ id, group: 'next', show: scene, motion: 'no-preference', what: `${what} → 後來打開的那一層留著;再按一下 Esc 才關它`,
  run: async ({ page, d }) => {
    const open = () => page.evaluate(() => [...document.querySelectorAll('[data-layer][data-state="open"]')].map((e) => e.dataset.layer).join('+') || '沒有')
    await d.settle(); await page.locator('[data-open="對話框"]').click(); await page.locator('[data-layer="先開的"]').waitFor({ timeout: WAIT_CAP_MS }); await d.settle()
    await press({ page })
    await page.locator('[data-layer="後來的"]').waitFor({ timeout: WAIT_CAP_MS }); await d.settle(500)
    const got = [await open()]; await page.keyboard.press('Escape'); await d.settle(300); got.push(await open())
    return [got.join() === [left, left === '後來的' ? '沒有' : '先開的'].join(), `開著的:${got[0]};再按一下 Esc 剩 ${got[1]}`]
  } })
/** 每一步換一張卡、都在右下角:在同一個位置連按四下「下一步」 */
const nextRow = { id: 'O-dbl-next', group: 'dbl-in', show: 'dbl-next', motion: 'no-preference', what: '導覽卡一步換一張,連按四下「下一步」→ 按幾下走幾步,停在第 5 步',
  run: async ({ page, d }) => {
    const box = await page.getByRole('button', { name: '下一步' }).boundingBox()
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    for (let n = 1; n <= 4; n++) { await page.mouse.down({ clickCount: n }); await page.mouse.up({ clickCount: n }); await d.settle() }
    const at = await page.evaluate(() => window.__step)
    return [at === 5, `走到第 ${at} 步(要 5)`]
  } }
/** 產品的「框外」回呼只在那一層開著時叫:點外面 = 按下、互動各一次;Esc、完成鈕 = 一次都沒有、不跳出「要放棄修改嗎?」。關掉那一刻焦點就還給開啟者,Radix 還在聽、會把它當成「焦點跑到框外」 */
const outsideRow = (motion, kind) => ({
  id: `O-outside-${kind}${motion === 'reduce' ? '-減少動態' : ''}`, group: 'outside', show: `outside-${kind}`, motion, what: `${kind}裡產品接了「框外」回呼${motion === 'reduce' ? '(減少動態)' : ''} → 按 Esc、按完成都不叫、不跳出「要放棄修改嗎?」;點外面照樣各叫一次`,
  run: async ({ page, d }) => {
    const got = []
    for (const how of ['Esc', '完成', '點外面']) {
      await page.locator('[data-open="開"]').click()
      await page.waitForFunction(() => window.__openCount() === 1, null, { timeout: WAIT_CAP_MS })
      await d.settle()
      await page.evaluate(() => { window.__outside = [] })
      if (how === 'Esc') await page.keyboard.press('Escape')
      else if (how === '完成') await page.locator('[data-done], [role="dialog"] button[aria-label="關閉"]').first().click()
      else await page.mouse.click(20, 580)
      await page.waitForFunction(() => window.__openCount() === 0, null, { timeout: CLOSE_GRACE_MS }).catch(() => {})
      await d.settle()
      // 檢視器自己把點外面接走(點空白 = 關),Radix 不叫
      const { left, heard, asking } = await page.evaluate(() => ({ left: window.__openCount(), heard: window.__outside.map((name) => name.slice(2, -7)).join('、'), asking: !!document.querySelector('[data-asking]') }))
      const want = how === '點外面' && kind !== '檢視器' ? 'PointerDown、Interact' : ''
      if (left || heard !== want || (!want && asking)) got.push(`${how}:剩 ${left} 層,叫了 ${heard || '沒有'}${asking ? ',跳出「要放棄修改嗎?」' : ''}`)
    }
    return [!got.length, got.join(';') || '三種關法都對']
  } })
/** 收起途中再按打開它的那一顆 = 重新打開。普通按鈕才會壞:同一下 click 先打開,Radix 接著才判那一下是點外面、又關掉;元件的觸發鈕它認得。收起動畫停住,不靠按得快 */
const reopenRow = { id: 'O-reopen', group: 'reopen', show: 'reopen', motion: 'no-preference', what: '不擋頁面的對話框、側板、小面板,由普通按鈕打開:按 Esc、收起途中再按那顆鈕 → 重新打開、留著開、焦點進去',
  run: async ({ page, d }) => {
    const got = []
    for (const kind of ['對話框', '側板', '小面板']) {
      const exit = await holdExit(page, '[role="dialog"][data-state="closed"]'), opener = page.locator(`[data-open="${kind}"]`)
      await opener.click(); await page.waitForFunction(() => window.__openCount() === 1, null, { timeout: WAIT_CAP_MS }); await d.settle()
      await page.keyboard.press('Escape'); await page.waitForFunction(() => window.__openCount() === 0 && document.querySelector('[role="dialog"][data-state="closed"]'), null, { timeout: WAIT_CAP_MS })
      await opener.click(); await d.settle()
      const { open, inside } = await page.evaluate(() => ({ open: window.__openCount(), inside: !!document.activeElement.closest('[role="dialog"]') }))
      if (open !== 1 || !inside) got.push(`${kind}:開著 ${open} 層,焦點${inside ? '在裡面' : '不在裡面'}`)
      await exit.go()
      if (open) await page.keyboard.press('Escape')
      await page.waitForFunction(() => !document.querySelector('[role="dialog"]'), null, { timeout: WAIT_CAP_MS })
    }
    return [!got.length, got.join(';') || '三種都重新打開、焦點在裡面']
  } }
/** 按下的以「按下時」為準。收起動畫停住:「收起途中」那一下不靠按得快;所以收起時只等兩格,不等版面靜止(停住就等不到) */
const outsidePressRow = { id: 'O-outside-press', group: 'outside', show: 'outside-小面板', motion: 'no-preference', what: '小面板:再按一次觸發鈕關掉 → 照樣叫一次(按下時還開著);收起途中按外面 → 不叫(頁面正忙著重畫、收起動畫還沒開始播也一樣);收到一半又打開、再按外面 → 叫一次、關得掉',
  run: async ({ page, d }) => {
    const got = [], opener = page.locator('[data-open="開"]'), exit = await holdExit(page, '[role="dialog"][data-state="closed"]')
    const isOpen = (n) => page.waitForFunction((n) => window.__openCount() === n, n, { timeout: WAIT_CAP_MS })
    const heard = async (name) => { await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))); got.push(`${name}:${await page.evaluate(() => { const names = window.__outside.map((one) => one.slice(2, -7)).join('、'); window.__outside = []; return names || '沒有' })},剩 ${await page.evaluate(() => window.__openCount())} 層`) }
    await page.evaluate(() => { window.__outside = [] }) // 前一列叫過的不算(拆片時前一列是誰會變)
    await opener.click(); await isOpen(1); await d.settle(); await opener.click(); await isOpen(0); await heard('再按觸發鈕')
    await page.waitForFunction(() => { const at = document.querySelector('[role="dialog"]').getAnimations().pop(); if (at) at.currentTime = 60; return !!at }, null, { timeout: WAIT_CAP_MS }) // 停在已經播了一小段的地方(下面「頁面忙的時候」那一格才是還沒開始播)
    await page.mouse.click(20, 580); await heard('收起途中按外面')
    await opener.click(); await isOpen(1); await d.settle(); await page.evaluate(() => { window.__outside = [] }); await page.mouse.click(20, 580); await isOpen(0).catch(() => {}); await heard('又打開再按外面')
    // 滑鼠先停在框外;按 Esc 關掉後頁面忙 250 毫秒,頁面回報開始忙了才按下、放開(等 Esc 那一下按完再按的話,頁面早就忙完了)
    if (await page.evaluate(() => window.__openCount())) { await page.keyboard.press('Escape'); await isOpen(0) }
    await opener.click(); await isOpen(1); await d.settle(); await page.mouse.move(20, 580)
    await page.evaluate(() => { window.__outside = []; addEventListener('keydown', () => setTimeout(() => { console.debug('開始忙'); const from = performance.now(); while (performance.now() - from < 250); }), { once: true, capture: true }) })
    const busy = page.waitForEvent('console', { predicate: (one) => one.text() === '開始忙', timeout: WAIT_CAP_MS }), escape = page.keyboard.press('Escape'); await busy
    await Promise.all([escape, page.mouse.down(), page.mouse.up()]); await isOpen(0); await heard('頁面忙的時候按外面')
    await exit.go()
    const want = '再按觸發鈕:PointerDown、Interact,剩 0 層;收起途中按外面:沒有,剩 0 層;又打開再按外面:PointerDown、Interact,剩 0 層;頁面忙的時候按外面:沒有,剩 0 層'
    return [got.join(';') === want, got.join(';')]
  } }
/** 停用的那一層點不到,用「點到誰」量不出它的暗層蓋在上面:比畫面 —— 把別的層藏起來,這一個要一模一樣 */
const topMost = async (page, name) => {
  const { x, y, width, height } = await page.locator(`[data-layer="${name}"]`).boundingBox(), shot = () => page.screenshot({ clip: { x: x + 16, y: y + 16, width: width - 32, height: height - 32 } })
  const others = (visibility) => page.evaluate(([v, me]) => { const el = document.querySelector(`[data-layer="${me}"]`); for (const other of document.querySelectorAll('[data-modal-mask], [data-coexistence-mask], [role="dialog"]')) if (!other.contains(el) && !el.contains(other)) other.style.visibility = v }, [visibility, name])
  const seen = await shot(), still = await shot(); await others('hidden'); const alone = await shot(); await others('')
  if (seen.equals(alone)) return '在最上面'
  // 紅的時候說清楚差在哪:幾點、最多差多少、哪一塊,與什麼都沒動時再拍一張一不一樣(畫面自己在變 ≠ 被蓋住)
  const a = PNG.sync.read(seen), b = PNG.sync.read(alone), diff = [], [w, h] = [a.width, a.height]
  for (let i = 0; i < a.data.length; i += 4) { const by = Math.max(...[0, 1, 2].map((k) => Math.abs(a.data[i + k] - b.data[i + k]))); if (by) diff.push([i / 4 % w, Math.floor(i / 4 / w), by]) }
  const span = (k) => diff.reduce(([lo, hi], d) => [Math.min(lo, d[k]), Math.max(hi, d[k])], [Infinity, -Infinity]).join('–')
  return `被蓋住(${w}×${h} 裡 ${diff.length} 點不同、最多差 ${span(2).split('–')[1]},橫 ${span(0)}、直 ${span(1)};什麼都沒動再拍一張${seen.equals(still) ? '一樣' : '就不一樣'})`
}
/**
 * 要按的那一個被別的東西擋住 = 使用者也按不到 → 這一列紅,寫明被什麼擋;不讓例外把整片中斷(後面的列與弄壞都沒跑)。
 * 只接這一種:逾時、而且最後一次試的時候還是被擋住。找不到、停用、還在動、頁面例外,以及先被擋、後來變成這些的,照舊丟出去(量具失效,不得讀成產品紅)。
 * 所有列都經過這裡,列裡直接 `.click()` 就好。
 */
const blockedIsRed = (row) => ({ ...row, run: (at) => row.run(at).catch((error) => {
  const said = String(error?.message).replace(/\x1b\[\d+m/g, '')
  // 呼叫紀錄一行一件事;去掉每次重試都有的過程行,剩下的最後一行 = 最後停在哪。清單外的新寫法會被當成原因、照舊丟出去
  const why = said.split('Call log:')[1]?.split('\n').map((line) => line.trim().replace(/^-\s*(\d+ × )?/, '')).filter((line) => line && !/^(retrying |waiting \d+ms|waiting for element to be visible|scrolling into view|done scrolling|attempting |locator resolved to |waiting for (locator|getBy)|element is visible, enabled and stable$)/.test(line)).at(-1)
  const by = error?.name === 'TimeoutError' && /^(<.*) intercepts pointer events$/.exec(why ?? '')?.[1]
  if (!by) throw error
  return [false, `按不到 ${/waiting for (.*)/.exec(said)?.[1] ?? '要按的那一個'}:被 ${by.slice(0, 160)} 擋住`]
}) })
const OPEN_ROWS = [
  maskRow('O-mask-dialog', 'mask-dialog', '對話框開著,在遮罩上按右鍵', 1),
  maskRow('O-mask-sheet', 'mask-sheet', '側板開著,在遮罩上按右鍵', 1),
  maskRow('O-mask-popover', 'dialog-popover', '對話框裡的小面板開著,在遮罩上按右鍵', 1, { before: async (page, d) => { await page.locator('[data-open="面板"]').click(); await page.waitForFunction(() => window.__openCount() === 2, null, { timeout: WAIT_CAP_MS }); await d.settle() } }),
  maskRow('O-mask-dirty', 'mask-dirty', '點遮罩先問要不要放棄,按 Esc 留下來', 1, { button: 'left', after: async (page) => { await page.waitForFunction(() => window.__openCount() === 2, null, { timeout: WAIT_CAP_MS }); await page.keyboard.press('Escape') } }),
  maskRow('O-mask-coexist', 'mask-coexist', '並存對話框開著、產品擋住點外面,點暗掉的地方', 1, { button: 'left', corner: 'bottom', shell: true }),
  maskRow('O-mask-coexist-outer', 'mask-coexist-outer', '同上,遮罩分兩段,在舞台外面那一段按右鍵', 1, { corner: 'bottom', shell: true }),
  ...[['O-mask-back', 'mask-back', '對話框'], ['O-mask-back-sheet', 'mask-back-sheet', '側板'], ['O-mask-back-coexist', 'mask-back-coexist', '並存對話框']].map(([id, show, name]) => ({ id, group: 'mask', show, motion: 'no-preference', what: `${name}裡的描述寫到一半,要關時問「要放棄修改?」,留下來 → 點遮罩、按 Esc 的回到描述接著寫,按關閉鈕的回到關閉鈕,按框裡停不住焦點的一塊回到外框`,
    run: async ({ page, d }) => {
      const got = [], asked = (n) => page.waitForFunction((want) => window.__openCount() === want, n, { timeout: WAIT_CAP_MS }), task = page.getByRole('dialog', { name: '編輯任務', includeHidden: true })
      const mask = () => page.mouse.click(20, page.viewportSize().height - 20), stay = () => page.locator('[data-keep]').click(), escape = () => page.keyboard.press('Escape')
      for (const [how, ask, back] of [['點遮罩', mask, stay], ['點遮罩、按 Esc 留下', mask, escape], ['按 Esc', escape, stay], ['關閉鈕', () => task.locator('[data-dismiss]').first().click(), stay], ['框裡', () => page.locator('[data-inside]').click(), stay]]) {
        await d.settle(); await page.locator('textarea').click(); await page.keyboard.type('寫')
        await ask(); await asked(2); await d.settle(); await back(); await asked(1); await d.settle()
        got.push(`${how}:${await page.evaluate(() => { const at = document.activeElement; return at?.matches('textarea') ? '描述' : at?.matches('[data-dismiss]') ? '關閉鈕' : at?.matches('[role="dialog"]') ? '外框' : at?.tagName ?? '沒有' })}`)
      }
      return [got.join() === '點遮罩:描述,點遮罩、按 Esc 留下:描述,按 Esc:描述,關閉鈕:關閉鈕,框裡:外框', got.join('、')]
    } })),
  { id: 'O-keep-trigger', group: 'mask', show: 'keep-trigger', motion: 'no-preference', what: '打開並存對話框的那一顆在常駐區裡 → 焦點在對話框的欄位、下拉的那一顆上,按一下 Esc 都關掉對話框;焦點在常駐區時不關',
    run: async ({ page, d }) => {
      const got = [], left = async () => { await d.settle(); return page.evaluate(() => window.__openCount()) }
      for (const [name, sel] of [['欄位', '[role="dialog"] input'], ['下拉', '[role="dialog"] [data-open="欄位"] [role="combobox"]'], ['常駐區', '[aria-label="訊息"]']]) {
        if (!(await left())) { await page.locator('[data-open="常駐"]').click(); await page.locator('[role="dialog"]').waitFor({ timeout: WAIT_CAP_MS }) }
        await d.settle(); await page.focus(sel); await page.keyboard.press('Escape'); got.push(`焦點在${name}:剩 ${await left()} 層`)
      }
      return [got.join() === '焦點在欄位:剩 0 層,焦點在下拉:剩 0 層,焦點在常駐區:剩 1 層', got.join('、')]
    } },
  ...['no-preference', 'reduce'].flatMap((motion) => ['對話框', '側板', '小面板', '選單', '檢視器'].map((kind) => outsideRow(motion, kind))), outsidePressRow,
  reopenRow,
  { id: 'O-keep-given', group: 'mask', show: 'keep-given', motion: 'no-preference', what: '`persistentElements` 一直傳(面板收著時回空陣列,或回一直都在的容器):對話框打到一半才打開 AI 面板 → 字還在、面板馬上能打字;收掉面板 → 字還在',
    run: async ({ page, d }) => {
      const got = []
      for (const show of ['keep-given', 'keep-given-shell']) {
        await page.evaluate((id) => window.__show(id), show); await d.settle()
        await page.locator('[data-open="任務"]').click(); await page.locator('[aria-label="標題"]').fill('退款流程'); await d.settle()
        await page.evaluate(() => window.__panel(true)); await page.locator('[aria-label="問 AI"]').waitFor({ timeout: WAIT_CAP_MS }); await d.settle()
        const typed = await page.locator('[aria-label="問 AI"]').fill('卡在哪', { timeout: WAIT_CAP_MS }).then(() => page.locator('[aria-label="問 AI"]').click({ timeout: WAIT_CAP_MS })).then(() => page.locator('[aria-label="問 AI"]').inputValue(), () => '按不到')
        const during = await page.locator('[aria-label="標題"]').inputValue().catch(() => '對話框不見了')
        await page.evaluate(() => window.__panel(false)); await d.settle()
        got.push(`標題 ${during}、問 AI ${typed}、收掉後標題 ${await page.locator('[aria-label="標題"]').inputValue().catch(() => '對話框不見了')}`)
      }
      return [got.every((g) => g === '標題 退款流程、問 AI 卡在哪、收掉後標題 退款流程'), got.join(';')]
    } },
  { id: 'O-over-modal', group: 'mask', show: 'over-sheet', motion: 'no-preference', what: '一般側板、對話框開著,上面再開並存的對話框、檢視器 → 上面那個蓋在最上面;關它只關它自己,焦點回到打開它的那一顆',
    run: async ({ page, d }) => {
      const got = []
      for (const [name, show, how] of [['側板上開對話框,點暗處', 'over-sheet', '點'], ['對話框上開對話框,點暗處', 'over-dialog', '點'], ['對話框上開對話框,按 Esc', 'over-dialog', 'Esc'], ['對話框上開檢視器,按 Esc', 'over-viewer', 'Esc']]) {
        await page.evaluate((id) => window.__show(id), show); await d.settle()
        await page.locator('[data-open="上層"]').click(); await page.locator('[data-layer="上層"]').waitFor({ timeout: WAIT_CAP_MS }); await d.settle()
        const top = await topMost(page, '上層')
        if (how === '點') await page.mouse.click(20, page.viewportSize().height - 20); else await page.keyboard.press('Escape')
        await d.settle(300)
        got.push([name, top, await page.evaluate(() => `剩 ${window.__openCount()} 層、焦點在${document.activeElement.dataset.open ?? document.activeElement.tagName}`)])
      }
      return [got.every(([, top, left]) => top === '在最上面' && left === '剩 1 層、焦點在上層'), got.map((r) => r.join(':')).join(';')]
    } },
  { id: 'O-over-own', group: 'mask', show: 'over-own', motion: 'no-preference', what: '一般對話框上面再開並存的那一個,保留區只傳給 DialogContent、Dialog 自己寫 modal={false} → 一樣有自己的遮罩;點暗處只關它,焦點回到打開它的那一顆',
    run: async ({ page, d }) => {
      await d.settle(); await page.locator('[data-open="上層"]').click(); await page.locator('[data-layer="上層"]').waitFor({ timeout: WAIT_CAP_MS }); await d.settle()
      const masks = await page.evaluate(() => document.querySelectorAll('[data-modal-mask]').length); await page.mouse.click(20, page.viewportSize().height - 20); await d.settle(300)
      const left = await page.evaluate(() => `剩 ${window.__openCount()} 層、焦點在${document.activeElement.dataset.open ?? document.activeElement.tagName}`)
      return [masks === 2 && left === '剩 1 層、焦點在上層', `遮罩 ${masks} 張;點暗處後${left}`]
    } },
  { id: 'O-over-load', group: 'mask', show: 'over-load', motion: 'no-preference', what: '一進頁面就兩層都開著(重新整理):一般側板、對話框上面的並存對話框、檢視器 → 上面那個在最上面、焦點在裡面;按 Esc 只關它',
    run: async ({ page, d }) => {
      const got = []
      for (const [name, show, layer] of [['側板上的對話框', 'over-load', '上層'], ['對話框上的檢視器', 'over-load-viewer', '上層']]) {
        await page.evaluate((id) => window.__show(id), show); await page.locator(`[data-layer="${layer}"]`).waitFor({ timeout: WAIT_CAP_MS }); await d.settle(300)
        const top = await topMost(page, layer), focus = await page.evaluate((id) => document.activeElement.closest('[data-layer]')?.dataset.layer === id ? '焦點在裡面' : '焦點不在裡面', layer)
        await page.keyboard.press('Escape'); await d.settle(300)
        got.push([name, top, focus, `Esc 後剩 ${await page.evaluate(() => window.__openCount())} 層`])
      }
      return [got.every(([, ...rest]) => rest.join() === '在最上面,焦點在裡面,Esc 後剩 1 層'), got.map((r) => r.join(':')).join(';')]
    } },
  ...[['O-stack-apart', 'both-inside', '下面那個放在頁面裡的容器', ['Esc', '點暗處', '×', '底下先關']], ['O-stack-body', 'both-body', '下面那個掛 body', ['Esc', '點暗處']], ['O-stack-outer', 'both-outer', '下面那個放在頁面裡的容器、上面那個掛 body', ['Esc', '點暗處']], ['O-stack-nested', 'both-nested', '上面那個寫在下面那個裡、用 DialogTrigger 開', ['Esc', '點暗處']],
    ['O-stack-viewer', 'both-viewer', '上面那個是檢視器', ['Esc', '×']], ['O-stack-load', 'both-load', '一進頁面就兩個都開著:重新整理,或從開著對話框的那一頁換過來', ['Esc', '點暗處', '換頁過來、Esc']]].map(([id, show, how, ways]) => ({ id, group: 'mask', show, motion: 'no-preference', what: `並存對話框上面再開一個並存的(${how})→ 下面那個整塊變暗、只暗一次,上面那個與 AI 助理不暗,助理按得到、打得了字,兩個都還開著;${ways.join('、')} 只關該關的那一個,下面那個變回來、焦點回到打開它的那一顆${ways.includes('點暗處') ? `;再點一下收掉下面那個${show === 'both-load' ? '' : ',焦點不搬'}` : ''}。上面那個沒傳 persistentElements → 照一般開、蓋住 AI 助理`,
    run: async ({ page, d }) => {
      const got = [], up = page.locator('[data-layer="選範本"]'), load = show === 'both-load', viewer = show === 'both-viewer', near = (a, b) => a.every((v, i) => Math.abs(v - b[i]) <= 3)
      const BLUE = [0, 102, 255], WHITE = [255, 255, 255], dim = (c) => c.map((v) => Math.round(v * 0.55)) // 0.55 = 1 − `--overlay` 的 45%(tokens/color/semantic.css)
      const state = () => page.evaluate(() => { const help = document.querySelector('[data-ink="助理"]'), r = help.getBoundingClientRect()
        return `剩 ${window.__openCount()} 層、助理${help.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)) && !help.closest('[inert], [aria-hidden="true"]') ? '能用' : '不能用'}` })
      const open = async (one, turn) => {
        // 重新整理 = 先回到沒有對話框的頁面;換頁 = 直接從上一個開著的換
        if (load) { await page.evaluate((from) => window.__show(from), turn ? one : 'plain-open'); await d.settle(300) }
        await page.mouse.move(1, 1); await page.evaluate((scene) => window.__show(scene), turn ? show + '-turn' : one); await d.settle()
        if (!load) { await page.locator('[data-open="下層"]').click(); await page.locator('[data-layer="編輯任務"]').waitFor({ timeout: WAIT_CAP_MS }); await d.settle(); await page.locator('[data-open="上層"]').click() }
        // 按了沒打開 = 這一列紅,不是量不到
        const opened = await up.waitFor({ timeout: WAIT_CAP_MS }).then(() => true, (error) => { if (error.name !== 'TimeoutError') throw error; return false }); await d.settle(300); return opened
      }
      const never = (way) => [false, [...got.map(([one, bad]) => `${one}:${bad.join('、') || '對'}`), `${way}:打開上面那個,等了 ${WAIT_CAP_MS / 1000} 秒沒有出現`].join(';')]
      if (!await open(`${show}-plain`)) return never('沒傳的')
      const plain = `${await topMost(page, '選範本')}、${await state()}`; got.push(['沒傳的', plain === '在最上面、剩 2 層、助理不能用' ? [] : [`${plain}(要在最上面、剩 2 層、助理不能用)`]])
      for (const way of ways) {
        if (!await open(show, way.startsWith('換頁'))) return never(way)
        const bad = [], under = way === '底下先關'
        const now = `${await topMost(page, '選範本')}、${await state()}`; if (now !== '在最上面、剩 2 層、助理能用') { got.push([way, [`${now}(要在最上面、剩 2 層、助理能用)`]]); continue }
        // AI 助理佔左半邊:下面那個一半壓在它上面。只看畫面上的顏色,不管是誰把它弄暗的
        await page.evaluate(() => { document.querySelector('[data-ink="助理"]').parentElement.style.cssText += ';position:fixed;inset:0 50% 0 0;background:#fff' }); await page.mouse.move(1, 1); await d.settle()
        const spots = await page.evaluate(() => { const box = (sel) => document.querySelector(sel).getBoundingClientRect(), blue = box('[data-ink="下面"]'), low = box('[data-layer="編輯任務"]'), high = box('[data-layer="選範本"]'), head = document.querySelector('[data-layer="選範本"] [data-slot="surface-header"]')?.getBoundingClientRect()
          return { 助理: [20, Math.round(innerHeight - 20)], 頁面: [innerWidth - 20, innerHeight - 20], 按鈕: [Math.round(blue.x + 4), Math.round(blue.y + blue.height / 2)], 右邊: [Math.round(low.right - 8), Math.round(blue.y + 4)], ...(head && { 上面: [Math.round(head.x + 4), Math.round(head.y + head.height / 2)] }), 露出: blue.top > high.bottom, 壓著: blue.x < innerWidth / 2 && low.right > innerWidth / 2 } })
        if (!viewer && !(spots.露出 && spots.壓著 && spots.上面)) bad.push('前提不成立:下面那個沒有露出來、沒有一半壓在助理上,量不到')
        const look = async (want) => { const shot = PNG.sync.read(await page.screenshot({ caret: 'hide' })); for (const [k, color] of Object.entries(want)) { const [x, y] = spots[k], at = [...shot.data.subarray((y * shot.width + x) * 4, (y * shot.width + x) * 4 + 3)]; if (!near(at, color)) bad.push(`${k} ${at}(要 ${color})`) } }
        await look({ 助理: WHITE, ...(!viewer && { 按鈕: dim(BLUE), 右邊: dim(WHITE), 上面: WHITE, 頁面: dim(dim(WHITE)) }) })
        // 真的按、真的打
        await page.evaluate(() => { window.__asked = 0; document.querySelector('[data-ink="助理"]').addEventListener('click', () => { window.__asked++ }) })
        await page.locator('[data-ink="助理"]').click({ timeout: 2000 }).catch(() => {}); await page.locator('[aria-label="訊息"]').click({ timeout: 2000 }).catch(() => {}); await page.keyboard.type('hi'); await d.settle(300)
        const talk = await page.evaluate(() => `按到 ${window.__asked} 次、打了「${document.querySelector('[aria-label="訊息"]').value}」、剩 ${window.__openCount()} 層`); if (talk !== '按到 1 次、打了「hi」、剩 2 層') bad.push(`助理${talk}(要按到 1 次、打了「hi」、剩 2 層)`)
        if (under) {
          await up.locator('input').fill('打到一半', { timeout: 2000 }).catch(() => {}); await page.evaluate(() => window.__under()); await d.settle(300)
          const left = `${await state()}、字「${await up.locator('input').inputValue({ timeout: 2000 }).catch(() => '沒了')}」`; if (left !== '剩 1 層、助理能用、字「打到一半」') bad.push(`底下關掉後${left}(要剩 1 層、助理能用、字還在)`)
        }
        // 從助理回到上面那個再收。檢視器替助理讓開過:滑鼠照真的移過去,觸控沒有移動、直接按下
        const [cx, cy] = await up.evaluate((el) => { const r = el.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] })
        if (!viewer) await up.locator('input').click({ timeout: 2000 }).catch(() => {})
        else if (way === '×') { const cdp = await page.context().newCDPSession(page); await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: cx, y: cy }] }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await cdp.detach() }
        else { await page.mouse.move(cx, cy, { steps: 3 }); await page.mouse.click(cx, cy) }
        await d.settle(); if (await page.evaluate(() => window.__openCount()) !== (under ? 1 : 2)) bad.push(`從助理按回上面那個就關了,${await state()}`)
        if (way === '點暗處') await page.mouse.click(page.viewportSize().width - 20, page.viewportSize().height - 20); else if (way === '×') { await page.mouse.move(cx, cy); await up.locator('[data-dismiss]').first().click({ timeout: 2000 }).catch(() => {}) } else await page.keyboard.press('Escape')
        await page.mouse.move(1, 1); await d.settle(300)
        // 一進頁面就開著的沒有人打開它、底下先關掉的那一顆也跟著不見:焦點不在這裡量。
        // 一進頁面就開著的:打開時焦點在裡面由 O-over-load 量,收掉後落在哪由 data-table-click-outside 的 M-close-at-load 量
        const free = load || under, after = `上面${await up.count() ? '還在' : '關了'}、${await state()}${free ? '' : `、焦點在${await page.evaluate(() => document.activeElement.dataset.open ?? document.activeElement.tagName)}`}`, end = `上面關了、剩 ${under ? 0 : 1} 層、助理能用${free ? '' : '、焦點在上層'}`
        if (after !== end) bad.push(`之後${after}(要${end})`); else if (!under) await look({ 助理: WHITE, 按鈕: BLUE, 右邊: WHITE, ...(!viewer && { 頁面: dim(WHITE) }) })
        if (way === '點暗處' && !bad.length) { // 下面那個是從頁面打開的:再點一下收掉它,焦點不搬(一進頁面就開著的同上,焦點不量)
          await page.mouse.click(page.viewportSize().width - 20, page.viewportSize().height - 20); await d.settle(300)
          const where = load ? '' : '、焦點在頁面', last = `${await state()}${load ? '' : `、焦點在${await page.evaluate(() => document.activeElement === document.body ? '頁面' : document.activeElement.dataset.open ?? document.activeElement.tagName)}`}`; if (last !== '剩 0 層、助理能用' + where) bad.push(`再點一下${last}(要剩 0 層、助理能用${where})`)
        }
        got.push([way, bad])
      }
      return [got.every(([, bad]) => !bad.length), got.map(([way, bad]) => `${way}:${bad.join('、') || '對'}`).join(';')]
    } })),
  { id: 'O-ask-open', group: 'mask', show: 'ask-inside', motion: 'no-preference', what: '打開並存對話框、檢視器的同一下也打開確認框:寫在裡面、並排寫在後面的 → 確認框在最上面、按別處按到的是它的遮罩;答完照舊並存(AI 助理能用)、內容只掛一次。底下另有一般對話框的也一樣。並排寫在前面的先登記、在底下 → 檢視器在最上面',
    run: async ({ page, d }) => {
      const got = []
      for (const [name, show, layer] of [['寫在裡面', 'ask-inside', '確認'], ['並排後', 'ask-after', '確認'], ['檢視器並排後', 'ask-after-viewer', '確認'], ['檢視器並排前', 'ask-before-viewer', '編輯任務'], ['底下有一般的、寫在裡面', 'ask-inside-under', '確認'], ['底下有一般的、並排後', 'ask-after-under', '確認']]) {
        await page.evaluate((id) => window.__show(id), show); await d.settle(); await page.locator('[data-open="編輯"]').click()
        for (const one of ['編輯任務', '確認']) await page.locator(`[data-layer="${one}"]`).waitFor({ timeout: WAIT_CAP_MS })
        await d.settle(300)
        const top = await topMost(page, layer); let after = ''
        if (layer === '確認' && top === '在最上面') {
          const through = await page.evaluate(() => { const box = document.querySelector('[data-ink="助理"]').getBoundingClientRect(); return !document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)?.matches('[data-modal-mask]') })
          await page.locator('[data-yes]').click({ timeout: 2000 }).catch(() => {}); await d.settle(300)
          after = (through ? ',按助理會穿過去' : '') + await page.evaluate(() => `,答完剩 ${window.__openCount()} 層、AI 助理${document.querySelector('[data-ink="助理"]').closest('[inert], [aria-hidden="true"]') ? '不能用' : '能用'}${window.__mounted ? `、掛 ${window.__mounted} 次` : ''}`)
        }
        got.push([name, `${layer}${top}${after}`])
      }
      const once = REACT19_STRICT ? 2 : 1 // 使用端開發模式(--react19-strict)掛上時 effect 清掉再跑一次,掛一次就數到兩次;真的多掛一次會數到 4 次,照樣紅
      const want = [`確認在最上面,答完剩 1 層、AI 助理能用、掛 ${once} 次`, '確認在最上面,答完剩 1 層、AI 助理能用', '確認在最上面,答完剩 1 層、AI 助理能用', '編輯任務在最上面', `確認在最上面,答完剩 2 層、AI 助理不能用、掛 ${once} 次`, '確認在最上面,答完剩 2 層、AI 助理不能用']
      return [got.every(([, one], i) => one === want[i]), got.map((r) => r.join(':')).join(';')]
    } },
  { id: 'O-plain-open', group: 'mask', show: 'plain-open', motion: 'no-preference', what: '沒有常駐區的一般對話框照舊:沒傳 open、由觸發鈕打開的,通知關掉時它已經關上;open 傳 null 就關上,按觸發鈕而產品沒接的不自己打開',
    run: async ({ page, d }) => {
      const open = (n) => page.waitForFunction((want) => window.__openCount() === want, n, { timeout: WAIT_CAP_MS }).catch(() => {})
      await d.settle(); await page.locator('[data-open="沒傳"]').click(); await open(1); await d.settle(300)
      await page.keyboard.press('Escape'); await open(0); await d.settle(300)
      const told = await page.evaluate(() => window.__told.join(' '))
      const count = () => page.evaluate(() => window.__openCount())
      await page.locator('[data-open="沒接"]').click(); await d.settle(300); const self = await count(); if (self) { await page.keyboard.press('Escape'); await open(0); await d.settle(300) }
      await page.locator('[data-open="有傳"]').click(); await open(1); await d.settle(300)
      await page.locator('[data-null]').click(); await open(0); await d.settle(300)
      const left = await count()
      return [told === '開0 關0' && !self && !left, `通知那一刻開著幾層:${told || '沒有通知'}(要 開0 關0);open 是 null、產品沒接,按觸發鈕開了 ${self} 層(要 0);open 變成 null 後剩 ${left} 層(要 0)`]
    } },
  { id: 'O-area-flips', group: 'mask', show: 'area-gone', motion: 'no-preference', what: '沒傳 open、由觸發鈕打開的對話框,常駐區中途不見:下一次按觸發鈕照樣一下就打開;開著時才出現、關掉後又不見 → 不會自己跳出來',
    run: async ({ page, d }) => {
      const open = (n) => page.waitForFunction((want) => window.__openCount() === want, n, { timeout: 2000 }).catch(() => {}).then(() => page.evaluate(() => window.__openCount()))
      const press = async () => { await page.locator('[data-open="新增"]').click({ timeout: 2000 }).catch(() => {}); const n = await open(1); await d.settle(300); return n }, esc = async () => { await page.keyboard.press('Escape'); const n = await open(0); await d.settle(300); return n }, flip = async () => { await page.evaluate(() => window.__area()); await d.settle(300) }
      await d.settle(); const gone = [await press(), await esc()]; await flip(); gone.push(await press(), await esc())
      await page.evaluate(() => window.__show('area-comes')); await d.settle(); const comes = [await press()]; await flip(); comes.push(await esc()); await flip(); comes.push(await page.evaluate(() => window.__openCount()), await press())
      return [`${gone}|${comes}` === '1,0,1,0|1,0,0,1', `開、關、常駐區不見、開、關:開著 ${gone.join('、')} 層(要 1、0、1、0);開、出現、關、不見、開:${comes.join('、')} 層(要 1、0、0、1)`]
    } },
  { id: 'O-reopen-on-top', group: 'mask', show: 'again-一般對話框', motion: 'no-preference', what: '收起動畫還在播就再打開對話框、側板、檢視器(一般、並存;單獨一層、疊在並存對話框上、兩層一起收再一起開)→ 遮罩緊排在自己的本體前面,按中間按到的是本體',
    run: async ({ page, d }) => {
      const bad = [], KINDS = ['一般對話框', '並存對話框', '側板', '一般檢視器', '並存檢視器']
      let measured = 0
      for (const motion of ['no-preference', 'reduce']) {
        await page.emulateMedia({ reducedMotion: motion })
        for (const [kind, two, which] of KINDS.flatMap((k) => [[k, '', ['上面']], [k, '-two', ['上面']], [k, '-two', ['底下', '上面']]])) {
          await page.evaluate((id) => window.__show(id), `again-${kind}${two}`); await d.settle()
          for (const layer of two ? ['底下', '上面'] : ['上面']) { await page.evaluate((l) => window.__again(true, l), layer); await page.locator(`[data-layer="${layer}"][data-state="open"]`).waitFor({ timeout: WAIT_CAP_MS }); await d.settle() }
          const exit = motion === 'no-preference' ? await holdExit(page, CLOSING_LAYERS) : null
          const closing = await page.evaluate((layers) => new Promise((done) => { window.__again(false, ...layers); requestAnimationFrame(() => requestAnimationFrame(() => { done(document.querySelector('[data-layer="上面"]')?.dataset.state === 'closed'); window.__again(true, ...layers) })) }), which)
          if (motion === 'no-preference' && !closing) throw new InstrumentError(`${kind}:再打開的那一刻已經拿掉了,量不到收起途中`)
          await page.locator('[data-layer="上面"][data-state="open"]').waitFor({ timeout: WAIT_CAP_MS }); await exit?.go(); await d.settle()
          const wrong = await page.evaluate(() => [...document.querySelectorAll('[data-layer]')].flatMap((el) => {
            const box = el.getBoundingClientRect(), hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2), name = el.dataset.layer
            return [name === '上面' && !el.contains(hit) && '按中間按不到本體', !el.previousElementSibling?.matches('[data-modal-mask], [data-coexistence-mask]') && '遮罩沒有緊排在本體前面'].filter(Boolean).map((why) => `${name}那層${why}`)
          }))
          measured++; if (wrong.length) bad.push(`${kind}${two && (which[1] ? '兩層一起' : '疊著')}${motion === 'reduce' ? '(減少動態)' : ''}:${wrong.join('、')}`)
        }
      }
      return [!bad.length, bad.join(';') || `${measured} 種都按得到本體`]
    } },
  // 上面那個收到一半,底下打開了另一個,再把它打開 = 重新打開一次:底下現在有對話框了
  { id: 'O-reopen-over', group: 'mask', show: 'again-並存對話框', motion: 'no-preference', what: '並存對話框、檢視器收到一半,另一個並存對話框打開了,再把它打開 → 它在最上面、按得到,AI 助理照樣能用;Esc 先關它、再關另一個',
    run: async ({ page, d }) => {
      const got = []
      for (const kind of ['並存對話框', '並存檢視器']) for (const motion of ['no-preference', 'reduce']) {
        await page.emulateMedia({ reducedMotion: motion }); await page.evaluate((id) => window.__show(id), `again-${kind}-two`); await d.settle()
        await page.evaluate(() => window.__again(true, '上面')); await page.locator('[data-layer="上面"][data-state="open"]').waitFor({ timeout: WAIT_CAP_MS }); await d.settle()
        const exit = motion === 'no-preference' ? await holdExit(page, CLOSING_LAYERS) : null
        const closing = await page.evaluate(() => new Promise((done) => { const frame = () => new Promise(requestAnimationFrame); window.__again(false, '上面'); frame().then(frame).then(() => { window.__again(true, '底下'); return frame().then(frame) }).then(() => { done(document.querySelector('[data-layer="上面"]')?.dataset.state === 'closed'); window.__again(true, '上面') }) }))
        if (exit && !closing) throw new InstrumentError(`${kind}:再打開的那一刻已經拿掉了,量不到收起途中`)
        await page.locator('[data-layer="上面"][data-state="open"]').waitFor({ timeout: WAIT_CAP_MS }); await exit?.go(); await d.settle(300)
        const look = () => page.evaluate(() => {
          const hit = (el) => { const box = el.getBoundingClientRect(); return el.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)) }, layers = [...document.querySelectorAll('[data-layer][data-state="open"]')]
          return `${layers.filter(hit).map((el) => el.dataset.layer).join('、') || '沒有一層'}按得到,共 ${layers.length} 層,助理${document.querySelector('[data-open="助理"], [data-ink="助理"], aside button').closest('[inert], [aria-hidden="true"]') ? '停用了' : '能用'}`
        })
        const seen = [await look()]; for (let n = 0; n < 2; n++) { await page.keyboard.press('Escape'); await d.settle(400); seen.push(await look()) }
        got.push([kind + (motion === 'reduce' ? '(減少動態)' : ''), seen.join(' → ')])
      }
      const want = '上面按得到,共 2 層,助理能用 → 底下按得到,共 1 層,助理能用 → 沒有一層按得到,共 0 層,助理能用'
      return [got.every(([, one]) => one === want), got.map(([name, one]) => name + ':' + (one === want ? '對' : one)).join(';') + `(要 ${want})`]
    } },
  { id: 'O-reopen-both', group: 'mask', show: 'both-對話框>對話框', motion: 'no-preference', what: '兩個並存的(對話框、檢視器)由程式一次全關、收到一半又一次全開 → 兩個都開著、沒有誰自己叫關;焦點在上面那個,下面那個停用、只暗一次',
    run: async ({ page, d, mutated }) => {
      const got = [], missed = [], WANT = '開著 下面、上面;自己叫關 沒有;焦點在上面;停用 下面;AI 助理能用'
      for (const pair of ['對話框>對話框', '對話框>檢視器', '檢視器>檢視器']) for (const [motion, gap, turn] of [...['no-preference', 'reduce'].flatMap((motion) => [0, 50, 100].map((gap) => [motion, gap])), ['reduce', 100, '分兩口氣'], ['reduce', 100, '一口氣']]) {
        await page.emulateMedia({ reducedMotion: motion }); await page.evaluate((id) => window.__show(id), 'both-' + pair); await d.settle()
        for (const layer of ['下面', '上面']) { await page.evaluate((l) => window.__both(true, l), layer); await page.locator(`[data-layer="${layer}"][data-state="open"]`).waitFor({ timeout: WAIT_CAP_MS }); await d.settle(300) }
        const ink = async () => { if (pair !== '對話框>對話框') return ''; if (!await page.locator('[data-ink="下面"]').count()) return ';下面的顏色 不在了'; const { x, y } = await page.locator('[data-ink="下面"]').evaluate((el) => { const r = el.getBoundingClientRect(); return { x: Math.round(r.x + 4), y: Math.round(r.y + r.height / 2) } }), shot = PNG.sync.read(await page.screenshot({ caret: 'hide' })); return ';下面的顏色 ' + [...shot.data.subarray((y * shot.width + x) * 4, (y * shot.width + x) * 4 + 3)] }
        const before = await ink()
        // turn = 兩個怎麼掛上,兩種各有弄壞只在那一種看得出來:React 的排程器一輪不到 5 毫秒就接著把上面那個也掛完(scheduler `frameInterval`),快的機器多半一口氣、慢的多半分兩口氣。
        // 照時間等不一定碰得到,所以由這裡撥它看的時鐘:凍住 = 一口氣掛完;每要一格就往前撥 = 下面掛上後讓出來,而且下一格比上面那個還早到(要不要等它掛上只有這時候看得出來)。真的照那一種掛了才算量過。
        // React 19 把一般更新併進同步那一批、中間不讓出:同一次更新一定一口氣掛完(19.3.1 量 36 次、startTransition 18 次,沒有一次分開),撥時鐘沒用。
        // 所以 19 起改由這裡分兩次開:下面掛上、過了一格,才開上面。18 不能也這樣開:那就只是疊上去,both-late-body、both-kept-as-body 都不會紅
        const met = await page.evaluate(([ms, turn, cap]) => new Promise((done) => {
          window.__both(false, '下面', '上面')
          setTimeout(() => {
            if (!turn) { window.__both(true, '下面', '上面'); setTimeout(() => done(true)); return }
            const { requestAnimationFrame: ask, cancelAnimationFrame: drop } = window, due = new Set(), clock = performance.now.bind(performance), start = clock()
            const on = (layer) => !!document.querySelector(`[data-layer="${layer}"][data-state="open"]`)
            // 一口氣掛完的,兩個在同一批。看掛上過沒有、不看開著沒有:弄壞的可能一掛上就自己關掉
            const came = new Set(), holds = (node, layer) => node instanceof Element && (node.matches(`[data-layer="${layer}"]`) || !!node.querySelector(`[data-layer="${layer}"]`))
            const apart = turn === '分兩口氣' && window.__react >= 19
            let ahead = 0, met, asked = !apart
            const watch = new MutationObserver((rows) => {
              const now = ['下面', '上面'].filter((layer) => rows.some(({ addedNodes }) => [...addedNodes].some((node) => holds(node, layer))))
              if (turn === '一口氣') met ||= now.length === 2
              for (const layer of now) came.add(layer)
            })
            watch.observe(document.body, { childList: true, subtree: true })
            if (turn === '一口氣') performance.now = () => start
            else {
              performance.now = () => clock() + ahead
              window.requestAnimationFrame = (run) => { const one = {}, under = on('下面'); due.add(one); ahead += 10; queueMicrotask(() => { if (due.delete(one)) { const between = under && !on('上面'); met ||= between; run(performance.now()); if (between && !asked) { asked = true; window.__both(true, '上面') } } }); return one }
              window.cancelAnimationFrame = (one) => { if (!due.delete(one)) drop.call(window, one) }
            }
            window.__both(true, '下面', ...apart ? [] : ['上面'])
            const look = () => { if (came.size < 2 && clock() < start + cap) { setTimeout(look, 10); return } watch.disconnect(); Object.assign(window, { requestAnimationFrame: ask, cancelAnimationFrame: drop }); delete performance.now; done(!!met) }
            setTimeout(look, 10)
          }, ms)
        }), [gap, turn, WAIT_CAP_MS]); await d.settle(500)
        // 弄壞的可能連掛上的先後都換了(例:下面那個晚一步才開),那時照樣判、只在明細說一聲;真的漏抓會報「該紅沒紅」
        if (!met && !mutated) throw new InstrumentError(`${pair}:重開時兩個不是${turn}掛上的,量不到這一種`)
        if (!met) missed.push(`${pair}不是${turn}掛上的`)
        const seen = await page.evaluate(() => {
          const open = [...document.querySelectorAll('[data-layer][data-state="open"]')], names = (list) => list.map((el) => el.dataset.layer).join('、') || '沒有', off = (el) => !!el.closest('[inert], [aria-hidden="true"]')
          return `開著 ${names(open)};自己叫關 ${window.__told.join('、') || '沒有'};焦點在${document.activeElement.closest('[data-layer]')?.dataset.layer ?? '頁面'};停用 ${names(open.filter(off))};AI 助理${off(document.querySelector('[data-ink="助理"]')) ? '停用了' : '能用'}`
        }) + await ink()
        if (seen !== WANT + before || (before && before !== ';下面的顏色 0,56,140')) got.push(`${pair}${motion === 'reduce' ? '(減少動態)' : ''}隔 ${gap} 毫秒${turn ? '、' + turn : ''}:${seen}${before ? `(重開前${before})` : ''}`)
      }
      return [!got.length, [got.join(' / ') || '24 種都對', ...missed].join(';')]
    } },
  { id: 'O-load-order', group: 'mask', show: 'load-stage', motion: 'no-preference', what: '一進頁面就都開著的側板、並存對話框(放在一開始就有的容器裡、或掛在 body),有沒有再加並排寫在最後的確認框 → 寫在最後的那一個在最上面,看得到的最上面那層就是按得到的那層',
    run: async ({ page, d }) => {
      const got = []
      for (const [name, show] of [['側板、放容器裡', 'load-stage'], ['再加確認框', 'load-three'], ['再加確認框、放容器裡', 'load-three-stage']]) {
        await page.evaluate((id) => window.__show(id), show); await page.locator('[data-layer="編輯任務"]').waitFor({ timeout: WAIT_CAP_MS }); await d.settle(300)
        got.push([name, await page.evaluate(() => {
          const z = (el) => +getComputedStyle(el).zIndex, seen = [...document.querySelectorAll('[data-layer][data-state="open"]')].reduce((top, el) => !top || z(el) >= z(top) ? el : top, null)
          return seen.dataset.layer + (seen.closest('[inert]') || getComputedStyle(seen).pointerEvents === 'none' ? '按不到' : '按得到')
        })])
      }
      return [got.map(([, one]) => one).join() === '編輯任務按得到,確認按得到,確認按得到', got.map((one) => one.join(':')).join(';') + '(要 編輯任務、確認、確認,都按得到)']
    } },
  { id: 'O-ask-frame', group: 'mask', show: 'ask-frame', motion: 'no-preference', what: '並存對話框開著,確認框掛在整頁的外框上(後來跳出來、同一下就跳出來)→ 按得到、焦點在裡面;產品自己掛在同一個容器裡、外框上的小層也不停用',
    run: async ({ page, d }) => {
      const got = []
      for (const show of ['ask-frame', 'ask-frame-same']) {
        await page.evaluate((id) => window.__show(id), show); await d.settle(); await page.locator('[data-open="編輯"]').click(); await page.locator('[data-layer="編輯任務"]').waitFor({ timeout: WAIT_CAP_MS }); await d.settle(300)
        let tip = ''
        if (show === 'ask-frame') {
          await page.locator('[data-open="提示"]').click(); await page.locator('[data-tip]').waitFor({ timeout: WAIT_CAP_MS }); await d.settle(300)
          tip = await page.evaluate(() => `小層${['tip', 'tour'].map((id) => (document.querySelector('[data-' + id + ']').closest('[inert]') ? '停用了' : '能用')).join('、')},`)
          await page.locator('[data-open="確認"]').click(); await page.locator('[data-layer="確認"]').waitFor({ timeout: WAIT_CAP_MS }); await d.settle(300)
        }
        const focus = await page.evaluate(() => document.activeElement.closest('[data-layer]')?.dataset.layer ?? '頁面')
        await page.locator('[data-yes]').click({ timeout: 2000 }).catch(() => {}); await d.settle(300)
        got.push(`${tip}焦點在${focus},按「放棄」後剩 ${await page.evaluate(() => window.__openCount())} 層`)
      }
      return [got[0] === '小層能用、能用,焦點在確認,按「放棄」後剩 1 層' && got[1] === '焦點在確認,按「放棄」後剩 1 層', got.join(';')]
    } },
  { id: 'O-keep-gone', group: 'mask', show: 'keep-gone', motion: 'no-preference', what: '自己記開關的並存對話框開著、欄位打到一半,AI 面板收掉、不再傳保留區 → 對話框與打的字都留著、產品沒收到關閉;面板回來也一樣,Esc 關得掉',
    run: async ({ page, d }) => {
      await d.settle(); await page.locator('[data-open="對話框"]').click(); await page.locator('[role="dialog"]').waitFor({ timeout: WAIT_CAP_MS }); await d.settle()
      const got = []; await page.locator('[aria-label="標題"]').fill('結帳改版')
      for (const panel of [false, true]) { await page.evaluate((on) => window.__panel(on), panel); await d.settle(300); got.push(await page.evaluate(() => `${window.__openCount()} 層、${document.querySelector('[aria-label="標題"]')?.value || '沒有字'}`)) }
      await page.keyboard.press('Escape'); await d.settle(300)
      const left = await page.evaluate(() => window.__openCount()), told = await page.evaluate(() => window.__told.join('、'))
      return [got.every((r) => r === '1 層、結帳改版') && left === 0 && told === '開、關', `面板收掉剩 ${got[0]};回來剩 ${got[1]};Esc 後剩 ${left} 層,產品收到:${told}`]
    } },
  { id: 'O-own-host', group: 'mask', show: 'own-host', motion: 'no-preference', what: '產品自己寫的對話框裡開著並存的 DS 對話框 → 按外層的空白處,只關裡面那個、外層還在',
    run: async ({ page, d }) => {
      await page.locator('[data-open="上層"]').click(); await page.locator('[data-layer="備註"]').waitFor({ timeout: WAIT_CAP_MS }).catch(() => {}); await d.settle()
      const before = await page.evaluate(() => `${window.__openCount()} 層、按到${document.elementFromPoint(20, innerHeight - 20)?.closest('[data-coexistence-mask]') ? '並存的遮罩' : '別的'}`)
      await page.mouse.click(20, page.viewportSize().height - 20); await d.settle(300)
      const after = await page.evaluate(() => `${window.__openCount()} 層、外層${document.querySelector('[aria-label="客戶資料"]') ? '還在' : '不見了'}`)
      return [before === '1 層、按到並存的遮罩' && after === '0 層、外層還在', `打開後 ${before},按空白處後 ${after}(要 1 層、按到並存的遮罩,之後 0 層、外層還在)`]
    } },
  { id: 'O-stack-clear', group: 'mask', show: 'over-viewer-clear', motion: 'no-preference', what: '檢視器上面再開並存的對話框,AI 助理收成入口鈕、從檢視器透明的地方露出來 → 入口鈕不變暗、按得到,兩個都還開著;檢視器的圖移過來蓋住它 → 那一塊跟著圖一起變暗',
    run: async ({ page, d }) => {
      const got = [], RED = [255, 0, 0], BLUE = [0, 102, 255], DIM = RED.map((v) => Math.round(v * 0.55)), near = (a, b) => a.every((v, i) => Math.abs(v - b[i]) <= 3)
      const box = await page.locator('[data-ink="助理"]').boundingBox(), x = Math.round(box.x + 20), y = Math.round(box.y + 20)
      const look = async (when, want) => { await page.mouse.move(1, 1); await d.settle(400); const shot = PNG.sync.read(await page.screenshot({ caret: 'hide' })), i = (y * shot.width + x) * 4, at = [...shot.data.subarray(i, i + 3)]; if (!near(at, want)) got.push(`${when} ${at}(要 ${want})`) }
      await page.evaluate(() => window.__layers(1)); await page.locator('[data-layer="下面"] img[data-file-content]').waitFor({ timeout: WAIT_CAP_MS }).catch(() => {}); await look('只有檢視器', BLUE)
      await page.evaluate(() => window.__layers(2)); await page.locator('[data-layer="上面"]').waitFor({ timeout: WAIT_CAP_MS }).catch(() => {}); await look('疊上去', BLUE)
      await page.mouse.click(x, y); await d.settle(300)
      const pressed = await page.evaluate(() => `按到 ${window.__asked} 次、剩 ${window.__openCount()} 層`); if (pressed !== '按到 1 次、剩 2 層') got.push(`${pressed}(要按到 1 次、剩 2 層)`)
      await page.evaluate(([left, top]) => { const img = document.querySelector('[data-layer="下面"] img[data-file-content]'), r = img.getBoundingClientRect(), scale = r.width / img.offsetWidth; img.style.translate = `${(left - r.x - r.width / 2) / scale}px ${(top - r.y - r.height / 2) / scale}px` }, [x, y]); await look('圖蓋住', DIM)
      return [!got.length, got.join('、') || '入口鈕不暗、按得到;圖蓋住的地方變暗']
    } },
  { id: 'O-stack-three', group: 'mask', show: 'three', motion: 'no-preference', what: '三個並存的對話框一個疊一個 → 下面兩個都只暗一次(疊幾個都一樣,壓在 AI 助理上面的左半邊、沒壓到的右半邊都是),最上面那個與 AI 助理不暗;關掉一層,新的最上面變回來',
    run: async ({ page, d }) => {
      const got = [], near = (a, b) => a.every((v, i) => Math.abs(v - b[i]) <= 3), BLUE = [0, 102, 255], DIM = BLUE.map((v) => Math.round(v * 0.55))
      await d.settle(); await page.evaluate(() => { document.querySelector('[data-ink="助理"]').parentElement.style.cssText += ';position:fixed;inset:0 50% 0 0;background:#fff' })
      for (const n of [1, 2, 3, 2]) {
        await page.evaluate((k) => window.__layers(k), n); await page.waitForFunction((k) => window.__openCount() === k, n, { timeout: WAIT_CAP_MS }).catch(() => {}); await page.mouse.move(1, 1); await d.settle(400)
        const spots = await page.evaluate(() => [...document.querySelectorAll('[data-layer][data-state="open"]')].flatMap((el) => [...el.querySelectorAll('[data-ink]')].map((ink, side) => { const r = ink.getBoundingClientRect(), over = [...document.querySelectorAll('[data-layer][data-state="open"]')].some((other) => { const o = other.getBoundingClientRect(); return other !== el && o.height < el.getBoundingClientRect().height && o.bottom > r.y }); return { x: Math.round(r.x + 4), y: Math.round(r.y + r.height / 2), over, side: ['左', '右'][side], placed: side ? r.x > innerWidth / 2 : r.right < innerWidth / 2 } })))
        if (spots.length !== 2 * n || spots.some((s) => s.over || !s.placed)) { got.push(`${n} 層:前提不成立 ${JSON.stringify(spots)}`); continue }
        const shot = PNG.sync.read(await page.screenshot({ caret: 'hide' })), at = (x, y) => [...shot.data.subarray((y * shot.width + x) * 4, (y * shot.width + x) * 4 + 3)]
        const bad = spots.flatMap(({ x, y, side }, k) => { const i = k >> 1, want = i === n - 1 ? BLUE : DIM, ink = at(x, y); return near(ink, want) ? [] : [`第${i + 1}個${side}邊 ${ink}(要 ${want})`] }), help = at(20, shot.height - 20)
        if (!near(help, [255, 255, 255])) bad.push(`助理 ${help}`)
        got.push(`${n} 層:${bad.join('、') || '對'}`)
      }
      return [got.every((one) => one.endsWith(':對')), got.join(';')]
    } },
  { id: 'O-over-gone', group: 'mask', show: 'over-dialog', motion: 'no-preference', what: '一般對話框上面開著並存的那一個、欄位打到一半,底下那個先關掉 → 不改判:字還在、AI 助理等它關掉才按得到;按 Esc 關它',
    run: async ({ page, d }) => {
      const up = page.locator('[data-layer="上層"]'), look = () => page.evaluate(() => { const help = document.querySelector('[data-ink="助理"]'), r = help.getBoundingClientRect(); return `剩 ${window.__openCount()} 層、助理${help.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)) ? '按得到' : '按不到'}` }), got = []
      await d.settle(); await page.locator('[data-open="上層"]').click(); await up.waitFor({ timeout: WAIT_CAP_MS }); await d.settle(300)
      await up.locator('input').fill('打到一半'); await page.evaluate(() => window.__under()); await d.settle(400)
      got.push(`${await look()}、字「${await up.locator('input').inputValue({ timeout: 2000 }).catch(() => '沒了')}」`); await page.keyboard.press('Escape'); await d.settle(400); got.push(await look())
      return [got.join() === '剩 1 層、助理按不到、字「打到一半」,剩 0 層、助理按得到', got.join(' → ')]
    } },
  { id: 'O-over-swap', group: 'mask', show: 'over-swap', motion: 'no-preference', what: '同一下關掉一般對話框、打開並存的那一個 → 照舊並存:AI 助理按得到、按了不關',
    run: async ({ page, d }) => {
      await d.settle(); await page.locator('[data-open="上層"]').click(); await page.locator('[data-layer="上層"]').waitFor({ timeout: WAIT_CAP_MS }); await d.settle(300)
      const b = await page.locator('[data-ink="助理"]').boundingBox(), hit = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.textContent, [b.x + b.width / 2, b.y + b.height / 2])
      await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); await d.settle()
      const left = await page.evaluate(() => window.__openCount())
      return [hit === 'AI 助理' && left === 1, `助理的位置按到「${hit?.slice(0, 12)}」,按了之後剩 ${left} 層`]
    } },
  { id: 'O-keep-page', group: 'mask', show: 'keep-page', motion: 'no-preference', what: '並存對話框開著時頁面換了一塊(換頁、多一條橫幅)→ 新的那一塊也停用;AI 助理、開著的下拉照常能用;關掉後整頁都放開',
    run: async ({ page, d }) => {
      const got = []
      for (const show of ['keep-page', 'keep-page-inline']) {
        await page.evaluate((id) => window.__show(id), show); await d.settle()
        await page.locator('[data-open="欄位"]').click(); await page.locator('[role="option"]').first().waitFor({ timeout: WAIT_CAP_MS }); await d.settle()
        await page.evaluate(() => window.__turn()); await d.settle()
        const see = () => page.evaluate(() => ['[data-new="橫幅"]', '[data-new="主區"]', '[data-new="容器"]', '[data-open="助理"]', '[role="option"]'].map((sel) => { const el = document.querySelector(sel); return !el ? '沒有' : el.closest('[inert]') ? '停用' : '能用' }).join('、'))
        const open = await see()
        await page.keyboard.press('Escape'); await d.settle(); await page.keyboard.press('Escape'); await d.settle(300)
        got.push([open, await see(), await page.evaluate(() => `剩 ${window.__openCount()} 層`)].join(' → '))
      }
      return [got.every((g) => g === '停用、停用、停用、能用、能用 → 能用、能用、能用、能用、沒有 → 剩 0 層'), got.map((g, i) => `${i ? '行內函式' : '固定函式'}:${g}`).join(';')]
    } },
  { id: 'O-keep-own', group: 'mask', show: 'keep-own', motion: 'no-preference', what: '產品自己掛了點外面的回呼 → 按 AI 助理照樣不關對話框、檢視器,回呼照樣收得到;按暗處照樣關',
    run: async ({ page, d }) => {
      const got = []
      for (const show of ['keep-own', 'keep-own-viewer']) {
        await page.evaluate((id) => window.__show(id), show); await d.settle()
        const field = await page.evaluateHandle(() => document.activeElement), b = await page.locator('[data-ink="助理"]').boundingBox()
        for (const [how, act] of [['點', () => page.mouse.click(b.x + 4, b.y + 4)], ['焦點走過去', async () => { await field.evaluate((el) => el.focus()); await page.focus('[data-ink="助理"]') }]]) {
          await page.evaluate(() => { window.__heard = [] }); await act(); await d.settle(300)
          got.push(`${how}剩 ${await page.evaluate(() => window.__openCount())} 層,收到${await page.evaluate(() => window.__heard.join('、'))}`)
        }
      }
      await page.evaluate(() => window.__show('keep-own')); await d.settle(); await page.mouse.click(20, page.viewportSize().height - 20); await d.settle(300)
      got.push(`按暗處剩 ${await page.evaluate(() => window.__openCount())} 層`)
      const both = ['點剩 1 層,收到點外面、外面', '焦點走過去剩 1 層,收到焦點在外面、外面']
      return [got.join() === [...both, ...both, '按暗處剩 0 層'].join(), got.join(';')]
    } },
  { id: 'O-keep-inline', group: 'mask', show: 'keep-inline', motion: 'no-preference', what: '並存對話框的保留區寫成行內函式、外層一重畫就是新的 → 上面的確認框按得動,開著的下拉不停用、焦點還在裡面',
    run: async ({ page, d }) => {
      const open = (n) => page.waitForFunction((want) => window.__openCount() === want, n, { timeout: WAIT_CAP_MS }).catch(() => {})
      await d.settle()
      await page.locator('[data-open="確認"]').click(); await open(2); await d.settle()
      const box = await page.locator('[data-stay]').boundingBox(); await page.mouse.click(box.x + 4, box.y + 4); await open(1); await d.settle()
      const left = await page.evaluate(() => window.__openCount())
      if (left > 1) await page.keyboard.press('Escape') // 確認框還開著:關掉才量得到下一段
      await open(1); await d.settle()
      await page.locator('[data-open="欄位"]').click(); await page.locator('[role="option"]').first().waitFor({ timeout: WAIT_CAP_MS }); await d.settle()
      // 保留的節點沒換 → 一次都不重做(每次重畫都整頁停用再放開,頁面大時打一個字就要整頁重算樣式)
      const redone = await page.evaluate(async () => {
        let n = 0; const watch = new MutationObserver((list) => { n += list.length })
        watch.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['inert'] })
        window.__again(); await new Promise((done) => setTimeout(done, 200)) // 固定等待:被驗的時間窗(這段時間裡停用的節點一個都不能動)
        watch.disconnect(); return n
      })
      await d.settle()
      const list = await page.evaluate(() => ({ off: Boolean(document.querySelector('[role="option"]')?.closest('[inert]')), lost: document.activeElement === document.body }))
      return [left === 1 && !redone && !list.off && !list.lost, `按「先不刪」後剩 ${left} 層(要 1);重畫時重做 ${redone} 次(要 0),之後下拉${list.off ? '停用了' : '還能用'}、焦點${list.lost ? '掉到頁面' : '還在'}`]
    } },
  { id: 'O-keep-swap', group: 'mask', show: 'keep-swap', motion: 'no-preference', what: '並存對話框開著,按入口鈕、那一下就換成面板 → 對話框不關;上面的確認框與它的下拉開著時才換 → 兩層照常能用',
    run: async ({ page, d }) => {
      await d.settle()
      const box = await page.locator('[data-open="助理"]').boundingBox(); await page.mouse.click(box.x + 4, box.y + 4); await d.settle(300)
      const left = await page.evaluate(() => window.__openCount())
      await page.evaluate(() => window.__show('keep-swap-inline')); await d.settle(300)
      await page.locator('[data-open="確認"]').click(); await d.settle()
      const field = await page.locator('[data-open="欄位"]').boundingBox({ timeout: WAIT_CAP_MS }).catch((error) => { if (error.name !== 'TimeoutError') throw error; return null })
      if (!field) return [false, `按入口鈕後剩 ${left} 層(要 1);按「轉給別的部門」,等了 ${WAIT_CAP_MS / 1000} 秒確認框沒有出現`]
      await page.mouse.click(field.x + field.width / 2, field.y + field.height / 2)
      await page.locator('[role="option"]').first().waitFor({ timeout: WAIT_CAP_MS }).catch(() => {}); await d.settle() // 確認框被停用時下拉打不開 = 這一列紅
      await page.evaluate(() => window.__swap()); await d.settle()
      const [list, upper] = await page.evaluate(() => ['[role="option"]', '[data-upper]'].map((sel) => { const el = document.querySelector(sel); return !el ? '沒打開' : el.closest('[inert]') ? '停用了' : '還能用' }))
      return [left === 1 && list === '還能用' && upper === '還能用', `按入口鈕後剩 ${left} 層(要 1);換掉後下拉${list}、確認框${upper}`]
    } },
  { id: 'O-mask-blur', group: 'mask', show: 'mask-blur', motion: 'no-preference', what: '點遮罩 → 先離開正在填的那一格(離開就存的先存),再問要不要關,各一次',
    run: async ({ page, d }) => {
      await d.settle()
      await page.evaluate(() => { window.__heard = [] })
      await page.mouse.click(20, 20)
      await d.settle()
      const got = (await page.evaluate(() => window.__heard)).join('、')
      return [got === '離開欄位、問要不要關', got || '什麼都沒發生']
    } },
  ...[['O-mask-agent', 'mask-agent', '一段'], ['O-mask-agent-split', 'mask-agent-split', '分兩段,按在宿主外面那一段'], ['O-mask-agent-over', 'mask-agent-over', '同上,底下還開著並存對話框']].map(([id, show, how]) => ({ id, group: 'mask', show, motion: 'no-preference', what: `AI 面板浮層(遮罩${how}),在欄位裡打字時,在遮罩上按右鍵 → 不關、焦點到面板外框,接著 Esc 關得掉`,
    run: async ({ page, d }) => {
      await d.settle()
      if (!await page.evaluate((host) => document.elementFromPoint(20, 300)?.closest('[data-coexistence-mask]')?.hasAttribute('data-coexistence-mask-host') === host, show !== 'mask-agent')) return [false, '左邊不是那一段遮罩,情境沒造出來']
      await page.locator('[aria-label="訊息"]').focus()
      await page.evaluate(() => { window.__heard = [] })
      await page.mouse.click(20, 300, { button: 'right' })
      await d.settle()
      const inside = await page.evaluate(() => document.activeElement?.matches('[data-agent-panel-mode="overlay"]') ?? false), before = await page.evaluate(() => window.__heard.length)
      await page.keyboard.press('Escape')
      await d.settle()
      const heard = (await page.evaluate(() => window.__heard)).join('、')
      return [inside && before === 0 && heard === '關面板', `焦點${inside ? '在' : '不在'}面板外框上,按右鍵後關了 ${before} 次,Esc 後:${heard || '沒有關'}`]
    } })),
  { id: 'O-agent-close', group: 'mask', show: 'agent-over', motion: 'no-preference', what: 'AI 面板用滑鼠、手指、鍵盤關(×、遮罩、Esc)→ 焦點都回入口鈕;滑鼠、手指關的不畫鍵盤框、不跳提示',
    run: async ({ page, d }) => {
      const got = [], touch = async (at) => { const cdp = await page.context().newCDPSession(page); await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at] }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await cdp.detach() }
      for (const [show, how, byKey] of [['agent-over', '滑鼠 ×'], ['agent-over', '手指 ×'], ['agent-over', '遮罩'], ['agent-over', 'Esc', true], ['agent-over', '鍵盤 ×', true], ['agent-beside', '滑鼠 ×'], ['agent-beside', '鍵盤 ×', true]]) {
        await page.evaluate((id) => window.__show(id), show); await d.settle()
        const mode = await page.locator('[data-agent-panel-mode]').first().getAttribute('data-agent-panel-mode')
        if ((mode === 'overlay') !== (show === 'agent-over')) return [false, `${show} 的面板是 ${mode},情境沒造出來`]
        const x = page.getByRole('button', { name: '收起', exact: true }), r = await x.boundingBox(), at = { x: r.x + r.width / 2, y: r.y + r.height / 2 }
        await page.mouse.click(...await page.locator('[aria-label="訊息"]').boundingBox().then((b) => [b.x + 5, b.y + 5]))
        if (how === 'Esc') await page.keyboard.press('Escape'); else if (how === '遮罩') await page.mouse.click(20, 300); else if (byKey) { await x.focus(); await page.keyboard.press('Enter') } else if (how === '手指 ×') await touch(at); else await page.mouse.click(at.x, at.y)
        await x.waitFor({ state: 'hidden', timeout: CLOSE_GRACE_MS }).catch(() => {}); await d.settle(EXPECTED_CHANGE_CAP_MS)
        const now = await page.evaluate(() => { const el = document.activeElement; return { on: el?.matches('button') && !el.closest('[data-agent-panel-mode]') && el.checkVisibility(), ring: el?.matches(':focus-visible') ?? false, tip: !!document.querySelector('[role="tooltip"]') } })
        got.push([`${show === 'agent-over' ? '浮層' : '並排'} ${how}`, `${now.on ? '入口鈕' : '沒回入口鈕'}${!byKey && now.ring ? '、有鍵盤框' : ''}${!byKey && now.tip ? '、跳出提示' : ''}`])
      }
      return [got.every(([, one]) => one === '入口鈕'), got.map((r) => r.join(':')).join(';')]
    } },
  { id: 'O-agent-close-modal', group: 'mask', show: 'agent-over-modal', motion: 'no-preference', what: 'AI 面板浮層底下還開著並存對話框、點外面不關的小面板:用 Esc、鍵盤按 × 收起面板,底下那個留著、入口鈕不跳提示;再一下 Esc 就關它',
    run: async ({ page, d }) => {
      const got = [], look = () => page.evaluate(() => ({ panel: document.querySelector('[data-agent-panel-mode="overlay"]')?.checkVisibility() ?? false, dialog: !!document.querySelector('[role=dialog][data-state=open]'), tip: !!document.querySelector('[role="tooltip"]') }))
      for (const [under, show] of [['對話框', 'agent-over-modal'], ['小面板', 'agent-over-popover']]) for (const how of ['Esc', '鍵盤 ×']) {
        await page.evaluate((id) => window.__show(id), show); await d.settle()
        const was = await look()
        if (!was.panel || !was.dialog) return [false, `情境沒造出來 ${JSON.stringify(was)}`]
        const x = page.getByRole('button', { name: '收起', exact: true })
        if (how === 'Esc') { await page.locator('[aria-label="訊息"]').focus(); await page.keyboard.press('Escape') } else { await x.focus(); await page.keyboard.press('Enter') }
        await x.waitFor({ state: 'hidden', timeout: CLOSE_GRACE_MS }).catch(() => {}); await d.settle(EXPECTED_CHANGE_CAP_MS)
        const one = await look()
        await page.keyboard.press('Escape'); await page.locator('[role=dialog][data-state=open]').waitFor({ state: 'hidden', timeout: CLOSE_GRACE_MS }).catch(() => {})
        const two = await look()
        got.push([`${under} ${how}`, !one.panel && one.dialog && !one.tip && !two.dialog, `第一下 ${one.panel ? '面板還開著' : '面板收起'}、${under}${one.dialog ? '留著' : '也關了'}${one.tip ? '、跳出提示' : ''};第二下 ${under}${two.dialog ? '沒關' : '關了'}`])
      }
      return [got.every((r) => r[1]), got.map((r) => `${r[0]}:${r[2]}`).join(';')]
    } },
  { id: 'O-press-no-point', group: 'mask', show: 'mask-dialog', motion: 'no-preference', what: '程式在對話框外面派一個沒有座標的按下(普通事件)→ 對話框照樣關、不丟例外',
    run: async ({ page, d }) => {
      await d.settle()
      const errors = await page.evaluate(() => {
        const got = [], on = (e) => { got.push(e.message); e.preventDefault() }
        window.addEventListener('error', on)
        document.querySelector('[data-case]').dispatchEvent(new Event('pointerdown', { bubbles: true }))
        window.removeEventListener('error', on)
        return got
      })
      await d.settle()
      const left = await page.evaluate(() => window.__openCount())
      return [!errors.length && left === 0, errors.length ? `丟了 ${errors.join('、')}` : `還開著 ${left} 層`]
    } },
  { id: 'O-press-viewer-twice', group: 'mask', show: 'mask-viewer-box', motion: 'no-preference', what: '檔案檢視器放在頁面的一塊裡,頁面忙的時候用中鍵在它外面連按兩下 → 關掉、只通知產品一次',
    run: async ({ page, d }) => {
      await d.settle()
      await page.evaluate(() => { window.__heard = [] }); await page.evaluate(PRESS_TWICE, [20, 580])
      await d.settle()
      const { left, heard } = await page.evaluate(() => ({ left: window.__openCount(), heard: window.__heard.length }))
      return [left === 0 && heard === 1, `還開著 ${left} 層,通知 ${heard} 次`]
    } },
  { id: 'O-press-document', group: 'mask', show: 'mask-dialog', motion: 'no-preference', what: '程式對 document、window 派按下(測試模擬「點外面」的寫法)→ 不丟例外',
    run: async ({ page, d }) => {
      await d.settle()
      const errors = await page.evaluate(() => {
        const got = [], on = (e) => { got.push(e.message); e.preventDefault() }
        window.addEventListener('error', on)
        for (const at of [document, window]) for (const detail of [1, 2]) at.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, detail }))
        window.removeEventListener('error', on)
        return got
      })
      return [errors.length === 0, errors.join('、') || '沒有例外']
    } },
  dblRow('O-dbl-dialog', 'dbl-dialog', '連點按鈕打開對話框 → 對話框不關,焦點在標題欄', 1),
  dblRow('O-dbl-under', 'dbl-under', '連點的按鈕剛好在對話框底下,第二下落在對話框的空白處 → 焦點還在標題欄', 1),
  dblRow('O-dbl-sheet', 'dbl-sheet', '連點按鈕打開側板 → 側板不關,焦點在標題欄', 1),
  dblRow('O-dbl-coexist', 'dbl-coexist', '連點按鈕打開並存對話框 → 對話框不關,焦點在標題欄', 1),
  dblRow('O-dbl-beside', 'dbl-beside', '連點的按鈕在並存的舞台外面、遮罩沒蓋到,第二下落在包住它的那一層 → 對話框不關', 1, { inside: false }),
  dblRow('O-dbl-dirty', 'dbl-dirty', '關掉前先問的對話框,在遮罩上連點 → 詢問留著,焦點在詢問裡', 2),
  insideRow('O-dbl-inside', '連點「刪除」打開確認框,第二下落在框裡的「刪除」上 → 沒有刪,框留著', 2, '都沒有動,剩 1 層'),
  insideRow('O-dbl-inside-later', '打開之後隔一陣子再按框裡的「刪除」 → 照舊刪', 1, '刪除,剩 0 層'),
  insideRow('O-dbl-inside-third', '連按三下:第二下不算,第三下照算 → 刪', 3, '刪除,剩 0 層'),
  insideRow('O-dbl-panel', '在小面板裡連點「刪除」,小面板收掉、確認框打開 → 沒有刪,框留著', 2, '都沒有動,剩 1 層', { show: 'dbl-panel' }),
  insideRow('O-dbl-zoom', '連點縮圖打開照片,第二下落在照片上 → 不算在照片上點兩下(不放大)', 2, '都沒有動,剩 1 層', { show: 'dbl-zoom', under: '照片' }),
  nextRow,
  // 減少動態:第一張沒有收起動畫,當場就不在了
  insideRow('O-dbl-swap', '對話框裡連點「刪除」,這張關掉、換成確認框(減少動態)→ 沒有刪,框留著', 2, '都沒有動,剩 1 層', { show: 'dbl-swap', motion: 'reduce' }),
  insideRow('O-dbl-stack', '對話框裡連點「刪除」,確認框疊在上面(減少動態)→ 沒有刪,兩層都留著', 2, '都沒有動,剩 2 層', { show: 'dbl-stack', motion: 'reduce' }),
  insideRow('O-dbl-steps', '每一步都是新的一張對話框(減少動態),連按三下「下一步」→ 第二下不算,第三下照算', 3, '第 2 步、第 3 步,剩 1 層', { show: 'dbl-steps', under: '下一步', motion: 'reduce' }),
  dblRow('O-dbl-later', 'dbl-dialog', '打開之後隔一陣子再按同一個位置 → 照舊關', 0, { again: 1, inside: false }),
  { id: 'O-dbl-word', group: 'dbl', show: 'dbl-word', motion: 'no-preference', what: '對話框裡點了就變輸入框的標題,在一個字上點兩下 → 選到那個字',
    run: async ({ page, d }) => {
      const at = await page.evaluate(() => {
        const walker = document.createTreeWalker(document.querySelector('[data-title]'), NodeFilter.SHOW_TEXT); let text = walker.nextNode()
        while (text && !text.data.includes('計畫')) text = walker.nextNode()
        if (!text) return null
        const range = document.createRange(), from = text.data.indexOf('計畫'); range.setStart(text, from); range.setEnd(text, from + 2)
        const r = range.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]
      })
      if (!at) return [false, '找不到標題的字,情境沒造出來']
      await page.mouse.move(...at); await page.mouse.down(); await page.mouse.up()
      const editing = await page.waitForFunction(() => document.querySelector('[data-title] input') === document.activeElement, null, { timeout: WAIT_CAP_MS }).then(() => true, () => false)
      if (!editing) return [false, '點一下沒有變成輸入框,情境沒造出來']
      await page.mouse.down({ clickCount: 2 }); await page.mouse.up({ clickCount: 2 })
      await d.settle()
      const picked = await page.evaluate(() => { const i = document.querySelector('[data-title] input'); return i ? i.value.slice(i.selectionStart, i.selectionEnd).trim() : '(輸入框不見了)' })
      return [picked === '計畫', `選到「${picked}」(要「計畫」)`]
    } },
  { id: 'O-next-key-kept', group: 'next', show: 'unclaimed', motion: 'no-preference', what: '頁面自己在 window 擋下重派的那一下 Esc → 使用者接著打的字,產品的鍵盤處理照樣收得到',
    run: async ({ page, d }) => {
      await page.evaluate(() => {
        window.__heard = []; let seen = 0
        const block = (e) => { if (e.key === 'Escape' && ++seen === 2) { e.stopPropagation(); window.removeEventListener('keydown', block, true); window.__blocked = !e.isTrusted } }
        window.__blocked = false; window.addEventListener('keydown', block, true)
        document.querySelector('[data-open="欄位"]').focus()
      })
      await page.keyboard.press('Escape')
      const blocked = await page.waitForFunction(() => window.__blocked, null, { timeout: WAIT_CAP_MS }).then(() => true, () => false)
      if (!blocked) return [false, '沒有重派第二下,情境沒造出來']
      await d.settle()
      await page.evaluate(() => { window.__heard = [] })
      await page.keyboard.press('a'); await page.keyboard.press('b')
      const heard = await page.evaluate(() => window.__heard.join(''))
      return [heard === 'ab', `打 ab,收到「${heard}」`]
    } },
  laterRow('O-late-layer', 'later', '對話框收起途中又按一次 Esc,產品這時打開下一個', '後來的', async ({ page }) => {
    const exit = await holdExit(page, '[data-layer="先開的"][data-state="closed"]')
    await page.keyboard.press('Escape')
    // 收起動畫還在播(沒在播就造不出「正在收起」);打開排在那一下按鍵之後的下一個工作,一定早於補派(要等舊的那一層卸下)
    const closing = await page.evaluate(() => { window.addEventListener('keydown', () => setTimeout(() => window.__then(), 0), { capture: true, once: true }); return document.querySelector('[data-layer="先開的"]')?.dataset.state === 'closed' })
    if (!closing) throw new InstrumentError('收起動畫已經播完,沒造出「收起途中」')
    await page.keyboard.press('Escape')
    await exit.go()
  }),
  laterRow('O-late-control', 'later-control', '對話框裡的欄位自己收 Esc、打開確認框', '先開的+後來的', async ({ page }) => { await page.getByLabel('標題').focus(); await page.keyboard.press('Escape') }),
  focusRow('O-dirty-menu', 'dirty-menu', '產品把動畫關掉:改過的對話框裡開著選單,', '選單', '更多', 'reduce', true),
  focusRow('O-dirty-gone', 'dirty-gone', '改過的對話框裡開著關掉就拿掉的確認框,', '確認', '刪除', 'no-preference'),
  openRow('O-menu-2', 'menu', '第二層選單剛打開就按 Esc', ['選單', '→'], ['第二層']),
  openRow('O-menu-3', 'menu', '第三層選單剛打開就按 Esc', ['選單', '→', '→'], ['第三層']),
  openRow('O-menu-3-twice', 'menu', '第三層選單剛打開就連按兩下 Esc', ['選單', '→', '→'], ['第三層', '第二層'], 2),
  openRow('O-dialog-menu', 'dialog-menu', '對話框裡的選單剛打開就按 Esc', ['選單'], ['選單']),
  openRow('O-dialog-menu-3', 'dialog-menu', '對話框裡的第三層選單剛打開就按 Esc', ['選單', '→', '→'], ['第三層']),
  openRow('O-sheet-menu-2', 'sheet-menu', '側板裡的第二層選單剛打開就按 Esc', ['選單', '→'], ['第二層']),
  openRow('O-popover-menu-2', 'popover-menu', '面板裡的第二層選單剛打開就按 Esc', ['面板', '選單', '→'], ['第二層']),
  openRow('O-dialog-dialog', 'dialog-dialog', '對話框上的確認框剛打開就按 Esc', ['確認'], ['確認']),
  openRow('O-dialog-dialog-twice', 'dialog-dialog', '對話框上的確認框剛打開就連按兩下 Esc', ['確認'], ['確認', '對話框'], 2),
  openRow('O-sheet-dialog', 'sheet-dialog', '側板上的確認框剛打開就按 Esc', ['確認'], ['確認']),
  openRow('O-popover-dialog', 'popover-dialog', '面板裡打開的確認框剛打開就按 Esc', ['面板', '確認'], ['確認']),
  openRow('O-dialog-popover', 'dialog-popover', '對話框裡的面板剛打開就按 Esc', ['面板'], ['面板']),
  openRow('O-dialog-select', 'dialog-select', '對話框裡的下拉剛打開就按 Esc', ['欄位'], []),
  openRow('O-sheet-select', 'sheet-select', '側板裡的下拉剛打開就按 Esc', ['欄位'], []),
  openRow('O-dialog-code-popover', 'dialog-code-popover', '對話框裡由程式打開的面板剛掛上就按 Esc', ['程式'], ['面板']),
  openRow('O-dialog-date', 'dialog-date', '對話框裡的日期剛打開就按 Esc', ['欄位'], []),
].map(blockedIsRed)
const NOT_REJUDGED = (({ file, apply }) => ({ file, apply }))(MUTANTS.find((m) => m.id === 'esc-layers-not-rejudged'))
const STILL_NEEDS_REJUDGE = ['O-dialog-dialog', 'O-dialog-dialog-twice', 'O-sheet-dialog', 'O-popover-dialog']
const OPEN_MUTANTS = [
  { id: 'outside-after-close', group: 'outside', what: '已經在關,產品的「框外」回呼還是照叫:送出後跳出「要放棄修改嗎?」(修前)', file: 'lib/outside-while-open.ts', red: [...['no-preference', 'reduce'].flatMap((motion) => ['對話框', '側板', '小面板', '選單', '檢視器'].map((kind) => outsideRow(motion, kind).id)), 'O-outside-press'],
    apply: (src) => replaceOnce(src, /if \(node\?\.dataset\.state === 'closed' && /, 'if (false && ') },
  { id: 'outside-never', group: 'outside', what: '還開著也不叫產品的「框外」回呼', file: 'lib/outside-while-open.ts', red: [...['no-preference', 'reduce'].flatMap((motion) => ['對話框', '側板', '小面板', '選單'].map((kind) => outsideRow(motion, kind).id)), 'O-outside-press'],
    apply: (src) => replaceOnce(src, /if \(node\?\.dataset\.state === 'closed' && /, 'if (true || ') },
  { id: 'outside-trigger-lost', group: 'outside', what: '一關就全部不叫:再按一次觸發鈕的那一下,按下時還開著也沒告訴產品', file: 'lib/outside-while-open.ts', red: ['O-outside-press'],
    apply: (src) => replaceOnce(src, /\(from\.type === 'focusin' \|\| [^\n]*?!\)\)/, 'true)') },
  { id: 'reopen-press-closes', group: 'reopen', what: '收起途中再按打開它的那一下,還是當成點外面(打開又關掉;修前)', file: 'lib/outside-while-open.ts', red: ['O-reopen'],
    apply: (src) => replaceOnce(src, / *else if \(node\?\.dataset\.state === 'open' && [^\n]*event\.preventDefault\(\)\n/, '') },
  { id: 'reopen-focus-stays', group: 'reopen', what: '不擋頁面的對話框、側板收起途中重新打開,焦點留在按鈕上(修前)', file: 'lib/overlay-focus-return.ts', red: ['O-reopen'],
    apply: (src) => replaceOnce(src, /if \(node\.dataset\.state === 'open'\) reopened\(\)/, '') },
  { id: 'outside-press-in-exit', group: 'outside', what: '只擋焦點,收起途中按外面還是叫', file: 'lib/outside-while-open.ts', red: ['O-outside-press'],
    apply: (src) => replaceOnce(src, /\(from\.type === 'focusin' \|\| [^\n]*?!\)\)/, "from.type === 'focusin')") },
  { id: 'outside-press-by-motion', group: 'outside', what: '用收起動畫播了多久來判:頁面忙、動畫還沒開始播的時候按外面還是叫', file: 'lib/outside-while-open.ts', red: ['O-outside-press'],
    apply: (src) => replaceOnce(src, /from\.timeStamp > turnedAt\.get\(node\)!/, 'event.timeStamp - from.timeStamp < (node.getAnimations?.().pop()?.currentTime as number)') },
  { id: 'keep-trigger-owns', group: 'mask', what: '打開它的那一顆在常駐區裡,就把這個對話框自己也當成常駐區開出來的浮層:裡面按 Esc 關不掉(修前)', file: 'lib/overlay-coexistence.ts', red: ['O-keep-trigger'],
    apply: (src) => replaceOnce(src, /, \.\.\.floats\], stay/, ', ...floats, ...(mountedOf(keep).slice(1).some((el) => el.querySelector(`[aria-controls="${body.id}"]`)) ? [body] : [])], stay') },
  { id: 'mask-focus-lost', group: 'mask', what: '按在遮罩上照瀏覽器預設:焦點掉到頁面本身(修前)', file: 'lib/press-run.ts', red: ['O-mask-dialog', 'O-mask-sheet', 'O-mask-popover', 'O-mask-dirty', 'O-mask-coexist', 'O-mask-coexist-outer', 'O-mask-back', 'O-mask-back-sheet', 'O-mask-back-coexist'],
    apply: (src) => replaceOnce(src, /if \(shell\)/, 'if (false)') },
  { id: 'mask-back-to-shell', group: 'mask', what: '點遮罩時焦點先到外框,問的那一框就認外框是打開它的:留下來回不到寫到一半的那一欄(修前)', file: 'lib/overlay-focus-return.ts', red: ['O-mask-back', 'O-mask-back-sheet', 'O-mask-back-coexist'],
    apply: (src) => replaceOnce(src, /!pressedIn\(el\) && el\?\.contains\(focus!\) \? focus! : el/, 'el') },
  { id: 'mask-back-any-press', group: 'mask', what: '不看按在框外還是框裡:按框裡別處離開那一欄再打開的,留下來也被送回那一欄', file: 'lib/overlay-focus-return.ts', red: ['O-mask-back', 'O-mask-back-sheet', 'O-mask-back-coexist'],
    apply: (src) => replaceOnce(src, /!pressedIn\(el\) && (?=el\?\.contains)/, '') },
  // 疊兩個時點暗處也一樣:那一下穿過上面那張遮罩打到頁面,上面那個關了、焦點卻掉到頁面,沒有回到打開它的那一顆
  { id: 'mask-coexist-inert', group: 'mask', what: '並存對話框自己的遮罩也被停用,按下去穿過它打到頁面(修前)', file: 'lib/overlay-coexistence.ts', red: ['O-mask-coexist', 'O-mask-coexist-outer', 'O-stack-apart', 'O-stack-body', 'O-stack-outer', 'O-stack-nested', 'O-own-host'],
    apply: (src) => replaceOnce(src, /\.\.\.\(self \? partsOf\(self\) : \[\]\), /, '') },
  // AI 面板那一列不歸這道:對話框一定住在自己的殼裡,面板的遮罩旁邊不會是對話框,只找旁邊認不錯。被底下的對話框接走由 `mask-coexist-under` 守
  { id: 'mask-coexist-beside', group: 'mask', what: '並存的遮罩只找旁邊那一個,分兩段時外段旁邊不是對話框', file: 'lib/press-run.ts', red: ['O-mask-coexist-outer'],
    apply: (src) => replaceOnce(src, /shell = layer\?\.host && layer\.body/, 'shell = mask?.matches(\'[data-coexistence-mask]\') ? mask.nextElementSibling : layer?.host && layer.body') },
  { id: 'keep-given-frozen', group: 'mask', what: '要保留的只在打開那一刻問一次:後來才出現的 AI 面板按不到', file: 'lib/overlay-coexistence.ts', red: ['O-keep-given'],
    apply: (src) => replaceOnce(replaceOnce(src, /\[\.\.\.mountedOf\(keep\)\.slice\(1\)/, '[...((last as any)?.first ?? mountedOf(keep).slice(1))'), /applied\.current = \{ floats, /, 'applied.current = { ...{ first: (last as any)?.first ?? mountedOf(keep).slice(1) }, floats, ') },
  { id: 'keep-undo-first', group: 'mask', what: '重畫一次就先放開整頁、再停用一次:頁面大時打一個字就要整頁重算樣式', file: 'lib/overlay-coexistence.ts', red: ['O-keep-inline'],
    apply: (src) => replaceOnce(src, /const undo = suppressOutside\(\(\) => stay\)/, 'last?.undo(); const undo = suppressOutside(() => stay)') },
  // 後來疊上來的那一層被停用 → 「要放棄修改?」的「取消」被遮罩擋住;按 Esc 關不掉上面那層,下面那個就一直暗著;收到一半再打開,上面那層也按不到
  // 停用的是「後來疊上來的那一層」:疊著的、一起重開的並存對話框、檢視器,上面那個一樣按不到。
  // 第一次套用就不留它:只有重做時才不留的話,一進頁面就兩個都開著的那一列看誰先掛好,時紅時綠
  { id: 'keep-late-off', group: 'mask', what: '重畫、換掉保留的節點時整頁重做,連後來疊上來的確認框、下拉也停用(修前)', file: 'lib/overlay-coexistence.ts', red: ['O-keep-inline', 'O-keep-swap', 'O-keep-page', 'O-ask-open', 'O-ask-frame', 'O-mask-back-coexist', 'O-reopen-on-top', 'O-stack-apart', 'O-stack-body', 'O-stack-outer', 'O-stack-nested', 'O-stack-viewer', 'O-stack-load', 'O-reopen-over', 'O-reopen-both'],
    apply: (src) => replaceOnce(src, /\.\.\.others\(\)\]/, '...mountedOf(keep).slice(1)]') },
  { id: 'keep-late-frame', group: 'mask', what: '只認掛在 body、這個對話框容器裡的層,掛在整頁外框的確認框照樣停用(修前)', file: 'lib/overlay-coexistence.ts', red: ['O-ask-frame'],
    apply: (src) => replaceOnce(src, /layersBeside\(self\)(?=\.flatMap\(partsOf\))/, '$&.filter(({ host }) => !host || [document.body, body.parentElement?.parentElement].includes(host.parentElement))') },
  { id: 'keep-page-shown', group: 'mask', what: '沒停用的地方新長出來的都當成浮層:換頁後那一塊沒停用', file: 'lib/overlay-coexistence.ts', red: ['O-keep-page'],
    apply: (src) => replaceOnce(src, /\(target === document\.body \|\| isFloat\(el\)\) && /, '') },
  { id: 'keep-late-shown', group: 'mask', what: '產品自己掛在整頁外框上的小層當成新的頁面,跟著停用', file: 'lib/overlay-coexistence.ts', red: ['O-ask-frame'],
    apply: (src) => replaceOnce(src, /, \.\.\.floats\], stay/, '], stay') },
  { id: 'keep-page-late', group: 'mask', what: '外殼裡新長出來的頁面也當成後來疊上來的層:換頁後那一塊沒停用(修前)', file: 'lib/overlay-coexistence.ts', red: ['O-keep-page'],
    apply: (src) => replaceOnce(src, /\(target === document\.body \|\| isFloat\(el\)\)/, '(target.contains(now.stay[0]) || isFloat(el))') },
  // 兩個一起重開、上面那個晚掛上時也靠它:不看的話下面那個沒停用
  { id: 'keep-page-unwatched', group: 'mask', what: '對話框自己沒重畫時不看頁面:換頁後新的那一塊沒停用(修前)', file: 'lib/overlay-coexistence.ts', react18Check: true, red: ['O-keep-page', 'O-ask-frame', ...(REACT_MAJOR < 19 ? ['O-reopen-both'] : [])],
    apply: (src) => replaceOnce(src, /\n    watch\.observe\([^\n]*\n/, '\n') },
  { id: 'keep-own-replaces', group: 'mask', what: '產品自己掛的點外面回呼把常駐區那一道換掉:按 AI 助理就把對話框關掉(修前)', file: 'lib/press-run.ts', red: ['O-keep-own'],
    apply: (src) => replaceOnce(src, /if \(event\.defaultPrevented \|\| !keeps/, 'if (handler || event.defaultPrevented || !keeps') },
  // O-over-gone 也紅:底下還開著一般的時候上面那個就判成並存了,底下那個一關,AI 助理就按得到
  { id: 'over-modal-under', group: 'mask', what: '底下有一般對話框時照樣用並存的層級:上面那個整個被蓋住(修前)', file: 'lib/overlay-order.ts', red: ['O-over-modal', 'O-over-own', 'O-over-load', 'O-ask-open', 'O-load-order', 'O-over-gone'],
    apply: (src) => replaceOnce(src, /opensBelow\(layer\)\.some\(\(\{ level \}\) => level === MODAL_LEVEL\)/, 'false') },
  // 一進頁面就都開著時沒有正在收的那一個,這道碰不到;`O-load-order` 由 `ask-under-late` 守
  { id: 'over-modal-early', group: 'mask', what: '同一下關掉的一般對話框也算還在底下:並存的那一個變成一般對話框,AI 助理按不到', file: 'lib/overlay-order.ts', red: ['O-over-swap'],
    apply: (src) => replaceOnce(src, /opensBelow\(layer\)\.some\(\(\{ level \}\) => level === MODAL_LEVEL\)/, 'layers.slice(0, layers.indexOf(layer)).some((under) => !!under.host && under.level === MODAL_LEVEL)') },
  // 晚一次提交 → 所有「同一下打開兩層」的都反過來:一起再打開的、一進頁面就都開著的、確認框掛在外框上的。領號也跟著晚:只晚掛上的話,名單照號碼排回來(`joinLayers`),弄不壞
  { id: 'ask-under-late', group: 'mask', what: '並存的那一個晚一次提交才開:同一下打開、並排寫在後面的確認框先掛上,反而被它蓋住', file: 'components/Dialog/dialog.tsx', red: ['O-ask-open', 'O-reopen-on-top', 'O-ask-frame', 'O-stack-load', 'O-reopen-both', 'O-load-order'],
    apply: (src) => replaceOnce(src, /  const \[open, setOpen\] = useOpenState\(openProp, defaultOpen, onOpenChange\)/, '  const [opened, setOpen] = useOpenState(openProp, defaultOpen, onOpenChange), [late, setLate] = React.useState(false), open = opened && (late || !persistentElements); React.useLayoutEffect(() => setLate(opened), [opened])') },
  { id: 'area-gives-back', group: 'mask', what: '並存區域不見就把開關交還給 Radix:它手上是舊的那一份,觸發鈕第一下打不開、關掉後自己跳出來', file: 'components/Dialog/dialog.tsx', react18Check: true, red: ['O-area-flips', 'O-press-no-point', ...(REACT_MAJOR < 19 ? ['O-plain-open', 'O-stack-nested', 'O-keep-swap'] : [])], // O-press-no-point:這種按下當下就關,關的是我們記的那一份(closeAfterPress);開關交還之後 Radix 手上那份還開著
    apply: (src) => replaceOnce(src, /open=\{open\} onOpenChange=\{setOpen\}/, 'open={persistentElements || seen.keep ? open : openProp} defaultOpen={defaultOpen} onOpenChange={setOpen}') },
  { id: 'parts-apart', group: 'mask', what: '遮罩、本體各自掛上各自拿掉(Radix 原樣):收到一半又打開,遮罩接在容器最後、蓋住自己的本體', file: 'lib/overlay-portal.tsx', red: ['O-stack-apart', 'O-stack-body', 'O-stack-outer', 'O-stack-nested', 'O-stack-load', 'O-stack-three', 'O-reopen-on-top'],
    // 只把遮罩另外送進同一個殼。連它也包一個 Layer 的話,遮罩會變成名單上的另一層,壞的是「誰在上面」;O-over-own 以前就是這樣才紅,它量的「有自己的遮罩」由 over-own-maskless 弄壞。
    // O-stack-*:疊在並存上面時遮罩跟本體同一層(z-40),接在後面一樣蓋住自己的本體 → 上面那個變暗、按不到
    apply: (src) => `import { createPortal as sendApart } from 'react-dom'\n${replaceOnce(src, /value=\{layer\}>\{parts\}/, 'value={layer}>{host && sendApart(parts, host)}')}` },
  { id: 'reopen-judged-again', group: 'mask', what: '開著時底下有變就重判一次:底下那個先關掉,上面這個就換成並存、打到一半的字不見', file: 'lib/overlay-coexistence.ts', red: ['O-over-gone'],
    apply: (src) => replaceOnce(src, /    setHow\(\{ coexist: [^\n]*\n/, '$&    let last = forced; watchLayers(() => { const now = wants && hasModalBelow(layer); if (now === last) return; last = now; layer.level = now ? MODAL_LEVEL : COEXIST_LEVEL; setHow({ coexist: !!latest.current && !now, forced: now }) })\n') },
  // 一個一個打開也一樣:後開、指定了容器的那一層排到底下,被先開的蓋住(疊在一般的、並存的上面都是)
  { id: 'container-early', group: 'mask', what: '指定了容器的排在最前面:一進頁面就兩層都開著時,寫在後面、放在容器裡的那一個反而在底下(修前)', file: 'lib/overlay-order.ts', red: ['O-load-order', 'O-over-modal', 'O-over-own', 'O-over-gone', 'O-stack-apart', 'O-stack-body', 'O-stack-nested', 'O-stack-viewer'],
    apply: (src) => replaceOnce(src, /(layers = )(\[\.\.\.layers\.filter\(\(other\) => !later\.includes\(other\)\), layer, \.\.\.later\])/, '$1layer.container ? [layer, ...layers] : $2') },
  { id: 'plain-open-early', group: 'mask', what: '沒傳 open 時當場就通知,不等畫完:通知關掉時它還開著', file: 'lib/overlay-open-state.ts', red: ['O-plain-open'],
    apply: (src) => replaceOnce(src, /onChange \}\)\n(  return \[!!open, \(next: boolean\) =>) (setOpen\(\(was\) => next && !was\))/, 'onChange: prop === undefined ? undefined : onChange })\n$1 { if (prop === undefined) onChange?.(next); $2 }') },
  { id: 'plain-open-null', group: 'mask', what: 'open 傳 null 變成沒傳:產品沒接的那一下,觸發鈕自己把它打開', file: 'lib/overlay-open-state.ts', red: ['O-plain-open'],
    apply: (src) => replaceOnce(src, /\(\{ prop, /, '({ prop: prop ?? undefined, ') },
  { id: 'over-own-maskless', group: 'mask', what: '照一般對話框開的那一次,Dialog 寫 modal={false} 的照舊不是 modal:沒有遮罩,按一下兩層一起關(修前)', file: 'components/Dialog/dialog.tsx', red: ['O-over-own'],
    apply: (src) => replaceOnce(src, /\(seen\.forced \|\| \(modalProp \?\? true\)\)/, '(modalProp ?? true)') },
  // 打開的那一刻只有 Root 自己的保留區看得到(內容帶的還沒畫);那一刻看到的要到輪到它時還在頁面上才算(換場景時上一個還沒拆掉)
  { id: 'over-load-late', group: 'mask', what: '只看打開的那一刻:內容自己帶的保留區還不知道,一進頁面就兩層都開著時底下那個還沒掛上,上面那個照並存開、被蓋住(修前)', file: 'lib/overlay-coexistence.ts', red: ['O-over-own', 'O-over-load', 'O-ask-open', 'O-load-order'],
    apply: (src) => replaceOnce(replaceOnce(src, /, opening = useOpening\(open\)\n/, ', opening = useOpening(open), atOpen = React.useMemo(() => keep ? [...document.querySelectorAll(\'[data-overlay-host] [data-state="open"]\')] : [], [open])\n'), /forced = wants && hasModalBelow/, 'forced = wants && atOpen.some((el) => el.isConnected) && hasModalBelow') },
  // 同一下打開的都算底下 → 一起再打開的兩層也反過來
  // 現在一個掛好才輪到下一個,判的那一刻後面的還沒登記,名單上看不到 → 改記同一下打開了幾個,才回到修前。並存的疊在一起(一進頁面就開著、一起重開)是同一個原因
  { id: 'ask-counts-below', group: 'mask', what: '同一下打開的都算底下,不管誰先掛上:跳出來的確認框、疊在上面的那一個也算,並存的那一個變成一般對話框,AI 助理按不到(修前)', file: 'lib/overlay-order.ts', red: ['O-ask-open', 'O-stack-load', 'O-reopen-both'],
    apply: (src) => replaceOnce(replaceOnce(src, /some\(\(\{ level \}\) => level === MODAL_LEVEL\)/, '$& || sameTurn.get(layer.opening?.at as object)! > 1'), /  opening\.at = now[^\n]*\n/, '$&  sameTurn.set(now!, (sameTurn.get(now!) ?? 0) + 1)\n').replace('let turns = 0', 'const sameTurn = new WeakMap<object, number>()\nlet turns = 0') },
  // 只停用遮罩:殼裡還沒有本體時整個殼留著,掛好再重套。整個殼先停用的話,焦點進不進得去看誰快,同一道會時紅時綠。
  // 上面那張遮罩按不到,疊著的那幾列「點暗處」也就穿到下面、焦點回不去
  { id: 'ask-mask-inert', group: 'mask', what: '同一下跳出來的確認框,前面那片遮罩沒有一起留著:按 AI 助理會穿過去(修前)', file: 'lib/overlay-coexistence.ts', red: ['O-ask-open', 'O-stack-apart', 'O-stack-body', 'O-stack-outer', 'O-stack-nested'],
    apply: (src) => replaceOnce(replaceOnce(src, /layersBeside\(self\)\.flatMap\(partsOf\)/, 'layersBeside(self).flatMap((over) => over.body?.isConnected ? [over.body] : partsOf(over))'), /now\.stay\.some\(\(el\) => el\.contains\(target\)\)/, "now.stay.some((el) => !el.matches('[data-overlay-host]') && el.contains(target))") },
  // 遮罩不跟本體同一個傳送門 → 「遮罩緊排在本體前面」那一列也紅
  // 那張遮罩也自己佔名單一筆、照一般對話框算:疊著時蓋住檢視器,一起重開時 AI 助理被它停用
  { id: 'viewer-mask-early', group: 'mask', what: '檢視器的並存遮罩自己一個傳送門、比本體早一輪掛上:並排寫在前面的確認框反而後登記,檢視器被它蓋住(修前)', file: 'components/FileViewer/file-viewer.tsx', red: ['O-ask-open', 'O-reopen-on-top', 'O-stack-viewer', 'O-reopen-over', 'O-reopen-both', 'O-stack-clear'],
    apply: (src) => replaceOnce(replaceOnce(src, /<CoexistenceMask keep=[^\n]*\/>/, '<i hidden />'), /<ViewerPortal container=\{forced [^\n]*>/, '{persistentElements ? <ViewerPortal container={portalContainer}><CoexistenceMask keep={persistentElements} maskContainer={maskContainer} data-theme=\"dark\" /><i hidden /></ViewerPortal> : null}\n$&') },
  // 同一下打開的兩層互相停用 → 收到一半一起再打開的那幾格,上面那層也按不到
  // 底下是一般對話框的(`O-over-load`)不在這裡:上面那個照一般開,兩個都不停用別人;那一列由 `over-modal-under` 弄紅
  { id: 'stack-load-off', group: 'mask', what: '同一下打開的不管先後:一進頁面就疊著的兩個並存對話框、同一下跳出來的確認框,上面那個被下面那個停用(修前)', file: 'lib/overlay-coexistence.ts', red: ['O-stack-load', 'O-ask-open', 'O-ask-frame', 'O-reopen-on-top', 'O-reopen-both'],
    apply: (src) => replaceOnce(src, /\.\.\.others\(\)\]/, '...others().filter((el) => !self || !layersAbove(self).some((over) => over.opening?.at && over.opening.at === self.opening?.at && partsOf(over).includes(el)))]') },
  // 兩個並存的一起重開也是疊著的 → 上面那個照一般開,AI 助理停用
  { id: 'stack-covers-agent', group: 'mask', what: '底下是並存的也算底下有一般對話框:上面那個照一般開、把 AI 助理蓋住', file: 'lib/overlay-order.ts', red: ['O-stack-apart', 'O-stack-body', 'O-stack-outer', 'O-stack-nested', 'O-stack-viewer', 'O-stack-load', 'O-reopen-over', 'O-reopen-both', 'O-stack-three', 'O-stack-clear'],
    apply: (src) => replaceOnce(src, /opensBelow\(layer\)\.some\(\(\{ level \}\) => level === MODAL_LEVEL\)/, 'opensBelow(layer).length > 0') },
  { id: 'stack-dim-each', group: 'mask', what: '疊三個時每一張並存遮罩都上色:最底下的暗兩次', file: 'lib/overlay-coexistence.ts', red: ['O-stack-three'],
    apply: (src) => replaceOnce(src, /, shade = muted && 'bg-transparent'/, ", shade = muted && ''") },
  { id: 'reopen-keeps-place', group: 'mask', what: '收到一半又打開都留在原位:中間打開的那一個蓋在它上面(修前)', file: 'lib/overlay-order.ts', red: ['O-reopen-over'],
    apply: (src) => replaceOnce(src, /layer\.renew\?\.\(\)/, 'void 0') },
  { id: 'viewer-press-on-mask', group: 'mask', what: '滑鼠停在 AI 助理上、接著用手指按檢視器:那一下打在遮罩上,當成點外面關掉檢視器(修前)', file: 'components/FileViewer/file-viewer.tsx', red: ['O-stack-viewer'],
    apply: (src) => replaceOnce(src, /pressedOnViewer\.add\(event\)/, 'void event') },
  { id: 'both-focus-lower', group: 'mask', what: '一起重開時,被蓋住的那個也拿焦點:上面的檢視器當成焦點跑到外面,自己關掉(修前)', file: 'lib/overlay-focus-return.ts', red: ['O-reopen-both'],
    apply: (src) => replaceOnce(src, /if \(!blocked\(\)\) run\('ds\.openAutoFocusDuringExit'/, "run('ds.openAutoFocusDuringExit'") },
  { id: 'both-mask-early', group: 'mask', what: '遮罩畫的那一刻就看底下有沒有並存的:一起重開時底下還沒就位,不變暗(修前)', file: 'lib/overlay-coexistence.ts', red: ['O-reopen-both'],
    apply: (src) => replaceOnce(replaceOnce(src, /\[over, setOver\] = React\.useState\(false\)/, '[over] = React.useState(() => !!layer && !!coexistingBelow(layer).length)'), /useLayoutEffect\(\(\) => setOver\([^\n]*\), \[layer\]\)/, '') },
  { id: 'both-kept-as-body', versionDependent: true, react18Only: true, group: 'mask', what: '還沒掛上的檢視器從保留清單濾掉:常駐區被當成本體,檢視器自己停用(修前)', file: 'components/FileViewer/file-viewer.tsx', red: ['O-reopen-both'],
    apply: (src) => replaceOnce(src, /\[contentRef\.current!, \.\.\.persistentElements\(\)\]/, '[contentRef.current, ...persistentElements()].filter((el): el is Element => !!el)') },
  { id: 'both-late-body', versionDependent: true, react18Only: true, group: 'mask', what: '本體晚一格才掛上就不等:下面那個沒停用', file: 'lib/overlay-coexistence.ts', red: ['O-reopen-both'],
    apply: (src) => replaceOnce(src, /if \(late\) return\n/, 'if (late) { late = false; apply(); return }\n') },
  { id: 'stack-below-bright', group: 'mask', what: '上面那張遮罩留在下面那個底下一層:下面那個亮著卻按不到(修前)', file: 'lib/overlay-coexistence.ts', red: ['O-stack-apart', 'O-stack-body', 'O-stack-outer', 'O-stack-nested', 'O-stack-load', 'O-stack-three', 'O-reopen-both', 'O-stack-clear'], // O-reopen-both 也量下面那個暗了沒
    apply: (src) => replaceOnce(src, /over && 'z-40'/, "over && 'z-30'") },
  { id: 'stack-dim-hole', group: 'mask', what: '遮罩替 AI 助理挖的洞沒補回來:下面那個壓在 AI 助理上面的那半邊照樣亮著', file: 'lib/overlay-coexistence.ts', red: ['O-stack-apart', 'O-stack-body', 'O-stack-outer', 'O-stack-nested', 'O-stack-load', 'O-stack-three', 'O-stack-clear'],
    apply: (src) => replaceOnce(src, /cover && !muted &&/, 'false && cover &&') },
  { id: 'stack-dim-overlap', group: 'mask', what: '補回來的那幾塊各畫各的:疊三個時重疊的地方暗兩次(修前)', file: 'lib/overlay-coexistence.ts', red: ['O-stack-three'],
    apply: (src) => replaceOnce(src, /React\.createElement\('path', \{ d: cover\.cover, pointerEvents: 'fill' \}\)/, "...cover.cover!.slice(4, -1).split(/(?<=H0)(?=V)/).map((d, key) => React.createElement('path', { key, d: `M0 0${d}Z`, pointerEvents: 'fill' }))") },
  // O-reopen-both 也量下面那個的顏色,一樣暗兩次
  { id: 'stack-dim-twice', group: 'mask', what: '補回來的那一塊沒有切在洞裡:下面那個沒壓在 AI 助理上的部分暗兩次', file: 'lib/overlay-coexistence.ts', red: ['O-stack-apart', 'O-stack-body', 'O-stack-outer', 'O-stack-nested', 'O-stack-load', 'O-stack-three', 'O-reopen-both'],
    apply: (src) => replaceOnce(src, /, hole\.r, box\]/, ', box]') },
  // 外層是 DS 的對話框時,裡面那個照一般對話框開,走不到這條守衛;產品自己寫的外層才走得到
  { id: 'coexist-any-dialog', group: 'mask', what: '並存對話框的守衛把「自己以外的任何一個 dialog」都當成疊在上面的確認框,裝著它的外層也算:按空白處關不掉(修前)', file: 'lib/overlay-coexistence.ts', red: ['O-own-host'],
    apply: (src) => replaceOnce(src, /if \(keptBy\([^\n]*\) return true/, '$&\n    if (chain.some((el) => el !== self && el.matches(\'[role$="dialog"]\'))) return true') },
  { id: 'stack-dim-clear', group: 'mask', what: '下面那個是檢視器時整塊都算壓在 AI 助理上面:入口鈕從透明的地方露出來,卻變暗、按不到(修前)', file: 'lib/overlay-coexistence.ts', red: ['O-stack-clear'],
    apply: (src) => replaceOnce(src, /el\.querySelector\('\[data-file-content\]'\) \|\| /, '') },
  { id: 'stack-dim-stale', group: 'mask', what: '不看下面那個的畫面變了沒:圖晚載入、縮放後蓋住 AI 助理,那一塊還亮著', file: 'lib/overlay-coexistence.ts', red: ['O-stack-clear'],
    apply: (src) => replaceOnce(src, /; mo\.observe\(el, content\) \}/, ' }') },
  { id: 'stack-dim-sibling', group: 'mask', what: '下面那個放在頁面裡的容器時認不到(只有掛在 body 的會變暗)', file: 'lib/overlay-order.ts', red: ['O-stack-apart', 'O-stack-outer', 'O-stack-nested'],
    apply: (src) => replaceOnce(src, /level === COEXIST_LEVEL && body \?/, "level === COEXIST_LEVEL && body && !body.closest('#root') ?") },
  { id: 'stack-dim-outer', group: 'mask', what: '只認同一個容器裡的:下面那個在頁面裡的容器、上面那個掛在 body 時不變暗', file: 'lib/overlay-order.ts', red: ['O-stack-outer'],
    apply: (src) => replaceOnce(src, /opensBelow\(layer\)\.flatMap\(/, 'opensBelow(layer).filter((under) => under.host?.parentNode === layer.host?.parentNode).flatMap(') },
  { id: 'stack-body-inside', group: 'mask', what: '底下那個掛在 body 時,上面那個照樣放進頁面裡的容器:被蓋住、停用(修前)', file: 'lib/overlay-order.ts', red: ['O-stack-body', 'O-stack-load'],
    apply: (src) => replaceOnce(src, /\(under && !under\.body\?\.contains\(container\) && !container\.contains\(under\.host!\) \? under\.host!\.parentNode : container\)/, '(container as ParentNode)') },
  { id: 'keep-gone-remount', group: 'mask', what: '保留區中途變成沒傳就換成一般對話框:內容整個重掛,打到一半的字不見(修前)', file: 'lib/overlay-coexistence.ts', red: ['O-keep-gone'],
    apply: (src) => replaceOnce(src, /keep \?\? NOTHING/, 'keep') },
  { id: 'keep-pressed-now', group: 'mask', what: '保留區照放開那時的清單認:按下的入口鈕已經換成面板,對話框跟著關(修前)', file: 'lib/overlay-coexistence.ts', red: ['O-keep-swap'],
    apply: (src) => replaceOnce(src, /\(pressed \? pressed\.get\(self\) : keptNow\.get\(self\)\?\.\(\)\)/, 'keptNow.get(self)?.()') },
  // 兩處一起:按在上面那張遮罩上,「疊在上面的那一層裡」與「上面還有一層」都認得出來,只弄壞一處另一處會接住
  { id: 'stack-closes-both', group: 'mask', what: '並存疊並存,下面那一層不知道自己已經被停用:按一下兩層一起關(修前)', file: 'lib/overlay-coexistence.ts', red: ['O-stack-apart', 'O-stack-body', 'O-stack-outer', 'O-stack-load', 'O-stack-viewer', 'O-reopen-both', ...(REACT_MAJOR >= 19 ? ['O-ask-open', 'O-ask-frame'] : [])], // O-ask-*:同一下打開、並排寫在外面的確認框一拿到焦點,下面那個就當成焦點跑到外面、自己叫關。只有 19:它在那一下點擊裡就搬焦點,還沒有人記下確認框,全靠這一行;18 點完才搬,已經記下了;O-reopen-both:一起重開時焦點進上面那個,下面那個當成點外面、自己叫關;O-stack-viewer:手指按檢視器的那一下也傳到下面那個,一樣自己關
    apply: (src) => replaceOnce(replaceOnce(src, /return !!layer && isBlocked\(layer\)/, 'return false'), /if \(keptBy\(keep, self, pressed\?\.kept\)/, "if (!chain.some((el) => el.matches('[data-coexistence-mask]')) && keptBy(keep, self, pressed?.kept)") },
  { id: 'stack-focus-lost', group: 'mask', what: '按遮罩關掉上面那一層,焦點掉到頁面、下面那一層還開著(修前)', file: 'lib/overlay-focus-return.ts', red: ['O-stack-apart', 'O-stack-body', 'O-stack-outer', 'O-stack-nested'],
    apply: (src) => replaceOnce(src, /const stacked = modal \|\| /, 'const stacked = modal || false && ') },
  { id: 'stack-page-opener', group: 'mask', what: '不看打開它的那一顆在不在另一個對話框裡:從頁面開的按外面收起也搬焦點', file: 'lib/overlay-focus-return.ts', red: ['O-stack-apart', 'O-stack-body', 'O-stack-outer', 'O-stack-nested'],
    apply: (src) => replaceOnce(src, / && \[opener, atOpen\]\.some\([^\n]*/, '') },
  { id: 'mask-agent-focus-lost', group: 'mask', what: 'AI 面板浮層的遮罩照瀏覽器預設:焦點掉到頁面本身,接著 Esc 關不掉(修前)', file: 'components/AgentPanel/agent-panel.tsx', red: ['O-mask-agent', 'O-mask-agent-split', 'O-mask-agent-over'],
    apply: (src) => replaceOnce(src, /if \(e\.defaultPrevented\) return\n\s*e\.preventDefault\(\)\n\s*rootRef\.current\?\.focus/, 'if (true) return\n              rootRef.current?.focus') },
  { id: 'agent-close-key-only', group: 'mask', what: 'AI 面板只有鍵盤關才還焦點:滑鼠、手指關掉後焦點掉到頁面(修前)', file: 'components/AgentPanel/agent-panel-fab.tsx', red: ['O-agent-close'],
    apply: (src) => replaceOnce(src, /returnToFabRef\.current = kind !== null/, "returnToFabRef.current = kind === 'keyboard'") },
  // 小面板沒有遮罩,面板不把焦點還給它 → 焦點回入口鈕,不跳提示的是這一行
  { id: 'agent-close-tip-eats-esc', group: 'mask', what: 'AI 面板用鍵盤收起時,底下還有小面板也照樣跳提示:下一下 Esc 只收提示,小面板沒關(修前)', file: 'components/AgentPanel/agent-panel-fab.tsx', red: ['O-agent-close-modal'],
    apply: (src) => replaceOnce(src, /focusWithoutTooltip\(fab, \{ preventScroll: true \}\)/, 'giveBack(fab, true)') },
  // 底下是對話框:面板已經把焦點還給它,入口鈕看到有人接就不搶
  { id: 'agent-close-steals-esc', group: 'mask', what: 'AI 面板用鍵盤收起時,把已經還給底下對話框的焦點搶回入口鈕、跳提示:下一下 Esc 只收提示,對話框沒關', file: 'components/AgentPanel/agent-panel-fab.tsx', red: ['O-agent-close-modal'],
    apply: (src) => replaceOnce(src, /(if \(active && active !== document\.body && !panelWrapRef\.current\?\.contains\(active\)\)) return/, '$1 { const taken = fabShellRef.current?.querySelector<HTMLButtonElement>(\'button\'); if (taken && active.matches(\'[role$="dialog"]\')) giveBack(taken, true); return }') },
  { id: 'agent-close-tip', group: 'mask', what: 'AI 面板關掉後一律當成鍵盤走到入口鈕:滑鼠、手指關完冒出鍵盤框與提示', file: 'components/AgentPanel/agent-panel-fab.tsx', red: ['O-agent-close'],
    apply: (src) => replaceOnce(src, /else giveBack\(fab, true\)/, 'else fab.focus({ preventScroll: true, focusVisible: true } as FocusOptions)') },
  { id: 'press-viewer-twice', group: 'mask', what: '檔案檢視器不看自己是不是已經關了:連按兩下通知兩次', file: 'components/FileViewer/file-viewer.tsx', red: ['O-press-viewer-twice'],
    apply: (src) => replaceOnce(src, /\{ if \(open\) setOpen\(false\) \}\)/, 'setOpen(false))') },
  { id: 'press-document-throws', group: 'mask', what: '當成按到的一定是元素(對 document 派按下就丟例外)', file: 'lib/press-run.ts', red: ['O-press-document'],
    apply: (src) => replaceOnce(src, /target\.closest\?\.(?=\('\[data-modal-mask\], \[data-coexistence-mask\]'\), layer)/, 'target.closest') },
  { id: 'press-needs-point', group: 'mask', what: '當成按下一定有座標(沒有座標的按下就丟例外,對話框關不掉)', file: 'lib/overlay-modal-mask.ts', red: ['O-press-no-point'],
    apply: (src) => replaceOnce(src, /clientX = -1, clientY = -1/, 'clientX, clientY') },
  { id: 'mask-coexist-under', group: 'mask', what: '不管那張遮罩是不是自己的:按 AI 面板的遮罩,被它底下的對話框接走,焦點留在正在填的那一格', file: 'lib/press-run.ts', red: ['O-mask-agent-over'],
    apply: (src) => replaceOnce(src, /shell = layer\?\.host && layer\.body/, 'shell = layer?.host ? layer.body : mask && document.querySelector(\'[data-coexistence-mask]:not([inert]) + [data-state="open"]\')') },
  { id: 'mask-field-kept', group: 'mask', what: '只擋住瀏覽器的預設、焦點不動:問完要不要關才離開那一格,離開就存的來不及存', file: 'lib/press-run.ts',
    // 小面板開著的那一列連帶:按在外面收起的小面板不把焦點搶回觸發鈕(按下的那一刻就收的右鍵、中鍵也是),外框再不接,焦點就掉到頁面
    red: ['O-mask-blur', 'O-mask-coexist', 'O-mask-coexist-outer', 'O-mask-popover'],
    apply: (src) => replaceOnce(src, /\(shell as HTMLElement\)\.focus\(\{ preventScroll: true \}\)/, 'void 0') },
  { id: 'dbl-not-known', group: 'dbl', what: '不認連點的後半段(修前:第二下落在遮罩上就關掉剛打開的)', file: 'lib/press-run.ts', red: ['O-dbl-dialog', 'O-dbl-under', 'O-dbl-sheet', 'O-dbl-coexist', 'O-dbl-beside', 'O-dbl-dirty'],
    apply: (src) => replaceOnce(src, /stray = target !== first && target/, 'stray = false') },
  { id: 'dbl-every-press', group: 'dbl', what: '不看連點次數,換了東西按的那一下都當成連點的後半段(打開之後按遮罩的第一下關不掉)', file: 'lib/press-run.ts', red: ['O-dbl-later'],
    apply: (src) => replaceOnce(src, /if \(event\.detail <= 1\) \{/, 'if (!first?.isConnected) {') },
  { id: 'dbl-focus-lost', group: 'dbl', what: '沒關,但焦點照瀏覽器預設離開對話框(接著打的字全丟)', file: 'lib/press-run.ts', red: ['O-dbl-dialog', 'O-dbl-under', 'O-dbl-sheet', 'O-dbl-coexist', 'O-dbl-dirty'],
    apply: (src) => replaceOnce(src, /event\.preventDefault\(\); event\.stop/, "if (type !== 'mousedown') event.preventDefault(); event.stop") },
  { id: 'dbl-reaches-inside', group: 'dbl-in', what: '連點的第二下照樣按到對話框裡的按鈕(修前)', file: 'lib/press-run.ts', red: ['O-dbl-inside', 'O-dbl-inside-third', 'O-dbl-panel', 'O-dbl-zoom', 'O-dbl-swap', 'O-dbl-stack', 'O-dbl-steps'],
    apply: (src) => replaceOnce(src, /if \(intruding && \(type.*\)\) \{ event\.preventDefault\(\); .*\}/, "if (intruding && type === 'mousedown') event.preventDefault()") },
  { id: 'dbl-inside-any', group: 'dbl-in', what: '對話框裡的 click 一律不交下去,不看是不是連點的後半段', file: 'lib/press-run.ts', red: ['O-dbl-inside-third', 'O-dbl-inside-later', 'O-dbl-next', 'O-dbl-steps'],
    apply: (src) => replaceOnce(src, /if \(intruding && /, 'if ((intruding || type === \'click\' && (event.target as Element).closest(\'[role="dialog"]:not([aria-label="事件"], :has([data-opens]))\')) && ').replace('event.detail === 2)', "event.detail === 2 || type === 'click')") },
  { id: 'dbl-inside-run', group: 'dbl-in', what: '整串連點都不算,不只第二下', file: 'lib/press-run.ts', red: ['O-dbl-inside-third', 'O-dbl-steps'],
    apply: (src) => replaceOnce(src, /event\.detail === 2\)/, 'event.detail > 1)') },
  { id: 'dbl-swap-opens', group: 'dbl-in', what: '導覽卡換成下一張也當成新打開的一層(連按「下一步」少走一步)', file: 'lib/press-run.ts', red: ['O-dbl-next'],
    apply: (src) => replaceOnce(src, / && !\(home && .*\)\n/, '\n') },
  { id: 'dbl-swap-any', group: 'dbl-in', what: '第一下所在的那一層不見了就算接著操作,不看是不是導覽卡', file: 'lib/press-run.ts', red: ['O-dbl-panel', 'O-dbl-swap', 'O-dbl-steps'],
    apply: (src) => replaceOnce(src, / && \[home, layer\]\.every\(.*\)\n/, ')\n') },
  { id: 'dbl-swap-look', group: 'dbl-in', what: '樣式一樣就算換成下一張(每個對話框的樣式都一樣,換成確認框也被放行)', file: 'lib/press-run.ts', red: ['O-dbl-swap', 'O-dbl-steps'],
    apply: (src) => replaceOnce(src, /\[home, layer\]\.every\(.*\)\n/, 'home.className === layer.className)\n') },
  { id: 'dbl-click-only', group: 'dbl-in', what: '只攔 mousedown、click,瀏覽器接著送的 dblclick 照樣交下去', file: 'lib/press-run.ts', red: ['O-dbl-zoom'],
    apply: (src) => replaceOnce(src, /, 'dblclick'\]/, ']') },
  { id: 'dbl-down-kept', group: 'dbl-in', what: '按下的那一刻照樣交下去(檢視器的圖縮到一半停住)', file: 'lib/press-run.ts', red: ['O-dbl-zoom'],
    apply: (src) => replaceOnce(src, /; event\.stopPropagation\(\)/, "; if (type !== 'mousedown') event.stopPropagation()") },
  { id: 'dbl-contains', group: 'dbl', what: '點外面也用「第一下在不在它裡面」比(按到包住那顆鈕的外層就漏掉)', file: 'lib/press-run.ts', red: ['O-dbl-beside'],
    apply: (src) => replaceOnce(src, /stray = target !== first && target/, 'stray = !target.contains(first!) && target') },
  { id: 'dbl-asked-late', group: 'dbl', what: '第一下在不在這一層裡,到第二下才問(點字變輸入框之後問不到,對話框裡點兩下選不到字)', file: 'lib/press-run.ts', red: ['O-dbl-word'],
    apply: (src) => replaceOnce(src, /!path\.includes\(layer\)/, '!layer.contains(first!)') },
  { id: 'open-layers-not-rejudged', group: 'open', what: 'Esc 交給各層之前不請它們重判誰是最上層(修前:剛打開那一刻上下兩層同時在聽)', ...NOT_REJUDGED,
    // 19 只有「對話框上的確認框剛打開」那幾列還靠這一次重判;其餘只有 18 + Radix 1.2.x 走得到
    red: OPEN_ROWS.filter((row) => row.group === 'open' && (REACT_MAJOR < 19 || STILL_NEEDS_REJUDGE.includes(row.id))).map((row) => row.id),
    redOnlyElsewhere: OPEN_ROWS.filter((row) => row.group === 'open' && REACT_MAJOR >= 19 && !STILL_NEEDS_REJUDGE.includes(row.id)).map((row) => row.id) },
  { id: 'open-next-key-eaten', group: 'next', what: '只給浮層的那支一次性監聽不認是不是同一下', file: 'lib/overlay-escape.ts', red: ['O-next-key-kept'],
    apply: (src) => replaceOnce(src, /if \(again === event\) again\.stopPropagation\(\)/, 'again.stopPropagation()') },
  { id: 'late-layer-closed', group: 'next', what: '補派的那一下不看按下時開著哪幾層:後來才打開的那一層被關掉(修前)', file: 'lib/overlay-escape.ts', red: ['O-late-layer', 'O-late-control'],
    apply: (src) => replaceOnce(src, /  if \(openNow\(doc\)\.some\([^\n]*\n/, '') },
  { id: 'open-focus-not-back', group: 'focus', what: '上一層剛拿掉、焦點還在頁面本身時,就把這一下交給下面那層', file: 'lib/overlay-escape.ts', red: ['O-dirty-menu', 'O-dirty-gone'],
    apply: (src) => replaceOnce(src, /if \(event\.isTrusted && doc\.activeElement === doc\.body/, 'if (false && doc.activeElement === doc.body') },
]
/**
 * 這一段的瀏覽器把字一律畫成灰階平滑(2026-12-29)。`topMost` 拿「藏起別層前後兩張圖完全一樣」判誰在最上面,而字型設定開了子像素平滑的機器(CI 就是)上,
 * 底下是檢視器時確認框的標題帶彩邊,藏起檢視器就變灰階:1488 點不同、最多差 104,明明在最上面也判成被蓋住。關掉它,兩張的字才是同一種畫法;判準照舊一點都不能差。
 */
/** `--wide=all` = 合併前那一輪,這支檔跟 main 不同時由 CI 帶進來(scripts/lib/ci-control-scope.mjs wideScope),量法同 `--full` */
const FULL = process.argv.includes('--full') || process.argv.includes('--wide=all')
/** 每個突變都固定多量的對照列(正常與弄壞都該綠;各種浮層關得掉、疊在上面的不誤關) */
const SAMPLE_ROWS = ['D-dialog-date-blank', 'E-popover-select-esc', 'C-stacked-confirm', 'N-outside-both']
/**
 * 突變那一趟要量哪幾列:它該紅的 + 這一版 Radix 上不紅、換一版會紅的(`also`)+ 固定對照。走到的段裡每一列都照判,紅的必須剛好等於 expectRed。
 * 看不到的:連帶弄壞了沒走到的列。那一種由 `--full`(每個突變走全部列)抓:這支檔改了的在合併前,其餘在夜間。現行原始碼的基準與依賴環境的乾淨基準照走全部。
 */
const rowsFor = (m) => FULL ? null : new Set([...SAMPLE_ROWS, ...m.expectRed, ...(m.also ?? [])])
/** 沒弄壞的那一趟(基準、依賴環境的乾淨基準)拆成這幾份,由各條 lane 分著走,合起來 = 全部的列。每一列剛好屬於一份:最後一份 = 前面都不要的 */
const BASE_CUTS = [/^D-(dialog|sheet)-/, /^[DE]-popover-(?!.*-esc-at-open$)/, /^E-/]
const partOf = (id) => { const k = BASE_CUTS.findIndex((cut) => cut.test(id)); return k < 0 ? BASE_CUTS.length : k }
const BASE_PARTS = Array.from({ length: BASE_CUTS.length + 1 }, (_, k) => ({ has: (id) => partOf(id) === k }))
/** BASE_PARTS 每一份大約幾秒;只給判定的分片排時間用 */
const BASE_PART_SECS = [60, 60, 100, 60]
/** 一列大約幾秒(本機量的,沒寫的當 2 秒)、每一趟的準備(打包、掛上)、整張表一趟;只給分片排時間用,不影響判定 */
const BODY_ROW_SECS = { 'E-page-handover': 45, 'E-page-keycode': 45, 'I-popover-blank': 4, 'I-dialog-blank': 4, 'I-sheet-blank': 4, 'N-esc': 4, 'N-detail-focus': 4, 'N-detail-click': 4, 'T-nested-esc': 6, 'T-nested-cover': 6, 'T-nested-outside': 6, 'T-nested-middle': 6, 'T-nested-middle-twice': 6, 'T-nested-middle-reopen': 6, 'T-nested-middle-stopped': 6, 'T-flat-esc': 6, 'T-flat-cover': 6, 'T-flat-outside': 6 }, PREP_SECS = 4, TABLE_SECS = 250
/**
 * MUTANTS 分到各片:照 `rowsFor` 要量的列的秒數。整張表走一趟的(第 0 片的基準、依賴環境的乾淨基準)由各條 lane 分著走,換同一個依賴環境的突變放同一片、
 * 只付一趟乾淨基準。`--full` 時每個突變都是一整趟。回傳 `of`(突變 → 片號)、`secs`(各片這一段大約幾秒)。
 */
function bodyShards(n) {
  const secs = new Array(n).fill(0), of = new Map()
  const cost = (m) => PREP_SECS + (FULL ? TABLE_SECS : [...rowsFor(m)].reduce((sum, id) => sum + (BODY_ROW_SECS[id] ?? 2), 0))
  secs[0] = TABLE_SECS / LANES
  const bundles = [...new Set(MUTANTS.map((m) => m.env ?? m))].map((key) => {
    const list = MUTANTS.filter((m) => (m.env ?? m) === key)
    return { list, secs: ((key === list[0] ? 0 : TABLE_SECS) + list.reduce((sum, m) => sum + cost(m), 0)) / LANES }
  }).sort((a, b) => b.secs - a.secs)
  for (const one of bundles) {
    const k = secs.indexOf(Math.min(...secs))
    secs[k] += one.secs
    for (const m of one.list) of.set(m, k)
  }
  return { of, secs }
}
/**
 * 判定(沒有 `--selftest`)的分片:點外關閉這張表照 BASE_PARTS 整份分,剛打開那一段的列補到輕的那幾片(runSourceRows 的 `ahead`)。
 * 每一列剛好在一份裡(partOf),每一份剛好在一片裡;量到不是自己那幾份的列 = 切在一段的中間,當儀器失效(見下面判定那一趟)。
 */
function judgeShards(n) {
  const secs = new Array(n).fill(0), of = spreadBySeconds(BASE_PARTS, (part) => BASE_PART_SECS[BASE_PARTS.indexOf(part)], secs)
  return { of, secs }
}
// `--version-dependent` 的兩片就是兩段各一片(2026-12-30:合成一趟本機 551 秒、每支上限 600):第 0 片 = 點外關閉(基準 + 版本相依突變),第 1 片 = 剛打開就按 Esc
const versionShards = () => ({ of: new Map([...BASE_PARTS, ...MUTANTS].map((one) => [one, 0])), secs: [1, 0] })
const BODY = SHARD ? (VERSION_DEPENDENT ? versionShards : SELFTEST ? bodyShards : judgeShards)(SHARD.n) : null
/** 一列大約幾秒(2026-12-29 本機量的,沒寫的當 1 秒);只給分片排時間用,不影響判定 */
const OPEN_SECS = { 'O-mask-popover': 2, 'O-mask-back': 6, 'O-mask-back-sheet': 6, 'O-mask-back-coexist': 6, 'O-keep-trigger': 3, 'O-outside-對話框': 3, 'O-outside-側板': 3, 'O-outside-小面板': 2, 'O-outside-選單': 2, 'O-outside-檢視器': 3, 'O-outside-對話框-減少動態': 2, 'O-outside-側板-減少動態': 2, 'O-outside-選單-減少動態': 2, 'O-outside-檢視器-減少動態': 2, 'O-outside-press': 2, 'O-reopen': 4, 'O-stack-apart': 11, 'O-stack-outer': 6, 'O-stack-nested': 6, 'O-stack-viewer': 6, 'O-stack-load': 5, 'O-stack-three': 2, 'O-stack-clear': 5, 'O-own-host': 2, 'O-reopen-over': 5, 'O-reopen-both': 28, 'O-keep-given': 2, 'O-over-modal': 6, 'O-over-own': 2, 'O-over-load': 3, 'O-ask-open': 8, 'O-plain-open': 2, 'O-area-flips': 4, 'O-reopen-on-top': 31, 'O-load-order': 2, 'O-ask-frame': 3, 'O-stack-body': 7, 'O-keep-gone': 2, 'O-keep-page': 4, 'O-keep-own': 3, 'O-keep-inline': 2, 'O-keep-swap': 2, 'O-agent-close': 6, 'O-agent-close-modal': 12, 'O-dbl-dialog': 4, 'O-dbl-under': 4, 'O-dbl-sheet': 4, 'O-dbl-coexist': 4, 'O-dbl-beside': 4, 'O-dbl-dirty': 4, 'O-dbl-next': 2, 'O-late-layer': 2, 'O-late-control': 2, 'O-dirty-gone': 2 }
/** 剛打開那一段的固定對照:每一組各一兩列,別的突變也該綠(同 SAMPLE_ROWS) */
const OPEN_SAMPLE = ['O-mask-popover', 'O-plain-open', 'O-over-gone', 'O-outside-press', 'O-dbl-word', 'O-dbl-inside', 'O-next-key-kept', 'O-dirty-menu', 'O-dialog-menu']
/** `--version-dependent` 兩片時,點外關閉那一段大約佔多少(換成 OPEN_SECS 的單位;2026-12-30 本機:點外 158 秒、剛打開那一段整段約 360 秒 ≈ OPEN_SECS 合計) */
const OPEN_CLICK_SECS = 110
const openLaunch = () => launchBrowserOrSkip({ args: ['--disable-lcd-text'] }, { hint: '原始碼段不需要 storybook 建置,只需要 Chromium' })
// 這一段的突變比 CI 的片數少:只分在前幾片(第 0 片跑現行原始碼,其餘每片至少一個突變),多出來的片明講不跑,其他段照跑。
// 夾錯了照樣會紅:分到空的那一片 runSourceRows 報儀器失效
// react18Only:只有 React 18 走得到(19 同一次更新一口氣掛完,沒有「分兩口氣」)。19 的樹上不帶它們;18 的樹上完整 selftest 照帶,
// `--version-dependent`(verify-browser-range-latest 的 react18 那一格)也只為它們跑這一段。
const OPEN_HERE_MUTANTS = OPEN_MUTANTS.filter((m) => !m.react18Only || REACT_MAJOR < 19)
// react18Check:19 也跑,但有幾列只有 18 走得到(清單按版本給)—— 18 那一格帶它們跑,那幾列的弄壞證明才有人驗
const OPEN_REACT18 = VERSION_DEPENDENT && SELFTEST ? OPEN_HERE_MUTANTS.filter((m) => m.react18Only || (m.react18Check && REACT_MAJOR < 19)) : []
const OPEN_SHARD = !VERSION_DEPENDENT && SHARD && { k: SHARD.k, n: SELFTEST ? Math.min(SHARD.n, OPEN_HERE_MUTANTS.length + 1) : SHARD.n }
const OPEN_HERE = VERSION_DEPENDENT ? true : !OPEN_SHARD || OPEN_SHARD.k < OPEN_SHARD.n
// 第 1 片沒有點外關閉那一段;這棵樹沒有剛打開那一段的版本相依突變 = 這一片沒有東西可驗,不准讀成通過
if (VERSION_DEPENDENT && SHARD?.k === 1 && !OPEN_REACT18.length) { console.error(`✗ ${INSTRUMENT_FAIL_MARKER}:--version-dependent --shard=1/2 在 React ${RADIX.react} 上沒有任何案例可跑`); process.exit(2) }
if (!OPEN_HERE) console.log(`· overlay-nested-dismiss 剛打開就按 Esc:分片 ${SHARD.k}/${SHARD.n} 不跑這一段`)
const openRows = (over) => runSourceRows({ name: 'overlay-nested-dismiss 剛打開就按 Esc', harness: OPEN_HARNESS, rows: OPEN_ROWS, mutants: VERSION_DEPENDENT ? OPEN_REACT18 : OPEN_HERE_MUTANTS, partial: VERSION_DEPENDENT, selftest: SELFTEST, shard: OPEN_SHARD || null, secs: OPEN_SECS, sample: FULL ? undefined : OPEN_SAMPLE, ahead: BODY?.secs, launch: openLaunch, ...over })
if (LOCKED18) {
  const mutants = OPEN_MUTANTS.filter((m) => m.id === 'open-layers-not-rejudged')
  if (!mutants.length) { console.error(`✗ ${INSTRUMENT_FAIL_MARKER}:--react18-locked 在剛打開那一段挑不到任何突變(open-layers-not-rejudged 改名或拿掉了)—— 不得讀成通過`); process.exit(1) }
  const wanted = new Set([...OPEN_SAMPLE, ...mutants.flatMap((m) => m.red)])
  if (await openRows({ rows: OPEN_ROWS.filter((row) => wanted.has(row.id)), mutants, selftest: true, partial: true })) process.exitCode = 1
} else if (VERSION_DEPENDENT && SHARD && OPEN_REACT18.length) {
  // 兩片:「現行原始碼」的列照秒數分到兩片(第 0 片另有點外關閉那一段,算進 ahead),版本相依突變整組放第 1 片。案例與不分片那一趟相同
  if (await openRows({ selftest: false, shard: SHARD, ahead: [OPEN_CLICK_SECS, 0] })) process.exitCode = 1
  if (SHARD.k === 1 && await openRows({ shard: SHARD, ahead: [Number.MAX_SAFE_INTEGER, 0] })) process.exitCode = 1
} else if (!ONLY && (!VERSION_DEPENDENT || OPEN_REACT18.length) && OPEN_HERE && await openRows()) process.exitCode = 1

// 指名的突變分在別片時照樣紅(要排在下面「這一片不跑」的前面,不然會以 0 結束)
const NOT_HERE = SELFTEST ? onlyNotRunning({ only: ONLY, ids: MUTANTS.map((m) => m.id), shard: BODY && SHARD, shardOf: (id) => BODY.of.get(MUTANTS.find((m) => m.id === id)) }) : null
if (NOT_HERE) { console.error(`\n✗ ${INSTRUMENT_FAIL_MARKER}:${NOT_HERE} —— 不是產品裁決,但這一趟不能算通過`); process.exit(1) }
if (BODY && !BODY.secs[SHARD.k]) {
  console.log(`· overlay-nested-dismiss 點外關閉:分片 ${SHARD.k}/${SHARD.n} 不跑這一段(${SELFTEST ? `${MUTANTS.length} 個突變` : '全部的列'}集中在 ${BODY.secs.filter(Boolean).length} 片)`)
  process.exit(process.exitCode ?? 0)
}

let browser
const laneBrowsers = []
try {
  browser = await launchBrowserOrSkip({}, { hint: '這支閘不需要 storybook 建置,只需要 Chromium' })
  const context = await browser.newContext({ viewport: VIEWPORT, reducedMotion: 'reduce' })
  const page = await context.newPage()
  if (RADIX.deferOutside == null) throw new InstrumentError(`這棵樹解析不到 @radix-ui/react-popover 的發行檔(${RADIX.popover ?? '沒有'}),判不出點外關閉何時判`)
  const rootLabel = `${SOURCE_ROOT === REPO_ROOT ? '本 repo' : SOURCE_ROOT}(@radix-ui/react-popover ${RADIX.popover} / react-dismissable-layer ${RADIX.layer};點外關閉${RADIX.deferOutside ? '延到 click 才判' : '按下當下判'})`
  if (!SELFTEST) {
    const parts = BODY && BASE_PARTS.filter((part) => BODY.of.get(part) === SHARD.k), mine = parts && { has: (id) => parts.some((part) => part.has(id)) }
    const result = await runVariant(page, `原始碼 = ${rootLabel}${mine ? `;第 ${SHARD.k}/${SHARD.n} 片` : ''}`, null, undefined, mine)
    const strays = mine ? result.checks.filter((c) => !mine.has(c.id)).map((c) => c.id) : []
    if (strays.length || !result.checks.length) throw new InstrumentError(`第 ${SHARD?.k}/${SHARD?.n} 片${strays.length ? `量到別片的列 ${strays.join(' / ')}(BASE_CUTS 切在一段的中間)` : '一列都沒量到'}`)
    report(result)
    const red = redIds(result.checks)
    if (red.length) {
      console.log(verdictRedLine(red))
      process.exitCode = 1
    } else {
      console.log(`\n✓ 浮層裡的欄位點外關閉:${result.checks.length} 條全綠(含 ${result.checks.filter((c) => c.kind === 'control').length} 條對照)`)
    }
  } else {
    const problems = []
    // 頁面丟例外判產品紅、當掉與等不到判沒量到:走這支自己的那一趟驗(跟基準同一片)
    if ((!SHARD || SHARD.k === 0) && !LOCKED18 && !VERSION_DEPENDENT && !ONLY) problems.push(...await pageExceptionControl({ open: async () => { const b = await launchBrowserOrSkip({}, { hint: '這支閘不需要 storybook 建置,只需要 Chromium' }); return { page: await (await b.newContext({ viewport: VIEWPORT })).newPage(), close: () => b.close() } }, go: (p, steps) => runVariant(p, '對照', null, undefined, null, steps) }))
    // 基準只在不分片或第 0 片跑(見 SHARD 的說明);其他片 contractIds = null,靜態覆蓋也由第 0 片驗
    let contractIds = null
    const withBaseline = !SHARD || SHARD.k === 0
    if (!withBaseline) console.log(`\n· 分片 ${SHARD.k}/${SHARD.n}:基準(一趟完整判定)與靜態覆蓋只在第 0 片跑;這一片每個突變那一趟量${FULL ? '全部列' : '它該紅的列與固定對照'},紅的列必須剛好等於 expectRed`)
    const covered = new Set()
    const RUN = (LOCKED18 ? MUTANTS.filter((m) => m.redOnReact19) : ONLY ? MUTANTS.filter((m) => ONLY.includes(m.id)) : VERSION_DEPENDENT ? MUTANTS.filter((m) => m.versionDependent) : MUTANTS)
      .filter((m) => !BODY || BODY.of.get(m) === SHARD.k)
    // 第 0 片有基準與靜態覆蓋要跑,可以一個突變都不分到
    if (!RUN.length && SHARD?.k !== 0) throw new InstrumentError(`這一片沒有任何突變可跑(--shard=${SHARD ? `${SHARD.k}/${SHARD.n}` : '—'}${ONLY ? ` --only=${ONLY.join(',')}` : ''})—— 不得讀成通過`)
    // 在依賴環境裡做的突變(m.env)要配一趟「同環境、不突變」的乾淨基準:必須全綠,否則紅可能是環境本身造成的(這一片有用到哪個環境就跑哪個)
    const envs = [...new Set(RUN.map((m) => m.env).filter(Boolean))]
    // 每一趟彼此獨立:基準、環境基準、突變排進同一個佇列,分 LANES 條 lane 並行跑(第一條沿用上面那個分頁),再照佇列的順序回報。
    // 基準原本單獨先跑,只用一個核;多帶基準的那幾格因此跑滿 25 分被切掉(run 51017998333)
    const queue = [
      ...[...(withBaseline ? [{ title: '現行原始碼(selftest 基準 = 一趟完整判定,必須全綠)' }] : []),
        ...envs.map((env) => ({ title: `乾淨基準(依賴環境:${env.title};現行原始碼、不突變 —— 必須全綠)`, env }))]
        .flatMap((one) => (LOCKED18 ? [new Set(RUN.flatMap((m) => [...rowsFor(m)]))] : BASE_PARTS).map((only, part) => ({ ...one, only, part }))),
      ...RUN.map((m) => ({ title: `突變 ${m.id}:${m.what}${m.env ? `(依賴環境:${m.env.title})` : ''}`, m, env: m.env, only: rowsFor(m) })),
    ]
    const results = new Array(queue.length)
    const lanePages = [page]
    for (let i = 1; i < Math.min(LANES, queue.length); i += 1) {
      const b = await launchBrowserOrSkip({}, { hint: '這支閘不需要 storybook 建置,只需要 Chromium' })
      laneBrowsers.push(b)
      lanePages.push(await (await b.newContext({ viewport: VIEWPORT, reducedMotion: 'reduce' })).newPage())
    }
    let next = 0
    let laneFailure = null
    const settled = await Promise.allSettled(lanePages.map(async (lanePage) => {
      for (let i = next++; i < queue.length && !laneFailure; i = next++) {
        const { title, m, env, only } = queue[i]
        try {
          results[i] = await runVariant(lanePage, title, m ? mutantFor(SOURCE_ROOT, m.file, m.apply) : null, env, only)
        } catch (error) {
          if (error instanceof InstrumentError) error.message = `${m ? `突變 ${m.id}` : title}:${error.message}`
          laneFailure ??= error
          throw error
        }
      }
    }))
    const rejected = settled.find((r) => r.status === 'rejected')
    if (rejected) throw rejected.reason
    for (const [i, { m, env, part }] of queue.entries()) {
      if (part) continue
      const result = m ? results[i] : { label: results[i].label, checks: results.slice(i, i + (LOCKED18 ? 1 : BASE_PARTS.length)).flatMap((one) => one.checks) }
      const twice = result.checks.map((c) => c.id).filter((id, k, all) => all.indexOf(id) !== k)
      if (twice.length) throw new InstrumentError(`${result.label}:${twice.join(' / ')} 量了兩次(BASE_CUTS 切在一段的中間)`)
      report(result)
      if (!m) {
        const baseRed = redIds(result.checks)
        if (!env) contractIds = result.checks.filter((c) => c.kind === 'contract').map((c) => c.id)
        if (baseRed.length) {
          console.log(verdictRedLine(baseRed))
          problems.push(env
            ? `依賴環境「${env.title}」的乾淨基準就紅(${baseRed.join(' / ')}):在這個環境裡做的突變,紅燈無法歸因`
            : `現行原始碼本身就紅(${baseRed.join(' / ')}),突變的紅燈無法歸因`)
        }
        continue
      }
      const red = redIds(result.checks)
      const want = [...(REACT_MAJOR >= 19 && m.redOnReact19 ? m.redOnReact19 : m.expectRed)].sort()
      const controlRed = result.checks.filter((c) => c.kind === 'control' && !c.pass).map((c) => c.id)
      if (controlRed.length) problems.push(`${m.id}:對照列 ${controlRed.join(' / ')} 紅了 —— 突變弄壞的是量具,不是契約`)
      if (JSON.stringify(red) !== JSON.stringify(want)) problems.push(`${m.id}:紅的是 [${red.join(', ')}],應剛好是 [${want.join(', ')}]`)
      for (const id of red) covered.add(id)
    }
    // 靜態覆蓋:每一條契約列都要有突變宣告會讓它紅(分片時各片只看得到自己那幾個突變,動態覆蓋要所有片合起來才完整)
    if (contractIds && !LOCKED18) {
      const claimed = new Set(MUTANTS.flatMap((m) => [...m.expectRed, ...(m.redOnlyElsewhere ?? [])]))
      const unclaimed = contractIds.filter((id) => !claimed.has(id))
      if (unclaimed.length) problems.push(`契約列 ${unclaimed.join(' / ')} 不在任何突變的 expectRed —— 它的綠燈是零證據`)
      const phantom = [...claimed].filter((id) => !contractIds.includes(id))
      if (phantom.length) problems.push(`突變的 expectRed 寫了不是契約列的 ${phantom.join(' / ')}(列名改了沒跟上,或把對照列當契約)`)
    }
    if (ONLY) problems.push(`只跑了 --only 指名的 ${RUN.length} 個突變(除錯用):這一趟不算 selftest 通過`)
    else if (!SHARD && !VERSION_DEPENDENT && !LOCKED18) {
      const uncovered = contractIds.filter((id) => !covered.has(id))
      if (uncovered.length) problems.push(`契約列 ${uncovered.join(' / ')} 沒有任何突變能讓它紅 —— 它的綠燈是零證據`)
    }
    if (problems.length) {
      console.log('\n✗ selftest:量具不可信 ——')
      for (const p of problems) console.log(`  - ${p}`)
      process.exitCode = 1
    } else {
      console.log(LOCKED18
        ? `\n✓ React 18 + 鎖檔依賴:基準(這幾個突變量的列)全綠,${RUN.map((m) => `${m.id} 剛好紅了 ${m.expectRed.length} 列`).join(';')}`
        : VERSION_DEPENDENT
        ? `\n✓ selftest(版本相依):基準全綠,${RUN.map((m) => `${m.id} 紅 [${m.expectRed.join(', ') || '無'}]`).join(';')}(這棵樹 popover ${RADIX.popover}、${RADIX.deferOutside ? '延到 click 才判點外' : '按下當下判點外'});其餘突變由完整 selftest 驗`
        : SHARD
        ? `\n✓ selftest 第 ${SHARD.k + 1} / ${SHARD.n} 片:${RUN.length} 個根因突變各自剛好紅了該紅的列,對照列全程綠(${contractIds ? `全部 ${MUTANTS.length} 個突變的 expectRed 涵蓋契約 ${contractIds.length} 條` : '基準與契約覆蓋在第 0 片驗'};其餘片在 CI 同一個 matrix 的另一格跑)`
        : `\n✓ selftest:${MUTANTS.length} 個根因突變各自剛好紅了該紅的列(契約 ${contractIds.length} 條全被覆蓋),對照列全程綠 —— 量具會紅`)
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
    // 非預期例外:印出來並判紅,不往外丟 —— finally 的 closeBrowsersAtExit 可能結束行程,往外丟的例外會被吞掉(exit 0 = 假綠)
    console.error(error)
    process.exitCode = 1
  }
} finally {
  // 同時關、最多等 BROWSER_CLOSE_CAP_MS;關不掉就結束行程(--single-process 的 Chromium 常不理 Browser.close,
  // Playwright 每個瀏覽器等 30 秒才強制關 —— 以前依序關,收尾固定多等 60 / 90 秒;lib/launch-browser.mjs closeBrowsersAtExit)
  await closeBrowsersAtExit([...laneBrowsers, browser])
}
