#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/Pagination/pagination.spec.md#完整形態 「`labels?: Partial<PaginationLabels>`,只給要換的鍵、其餘用 DS 預設」 sha:7926b0bb9860
 * @implements-reviewed 2026-12-20: 「完整形態」這版只在 `pageSizeOptions` 那一條底下加「每頁筆數選單依內容寬」(BL-751,寬度軸 hug,閘 pagination-narrow-ladder P6);本檔守的「傳進去的字真的畫到畫面上」與取值順序那幾句一字未改,判定不用改
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#L5:分頁 「`DataTablePaginationOptions` 的 `labels?: Partial<PaginationLabels>`(range 資訊與「N 筆/頁」兩段帶數字的字)、`prevAriaLabel?` / `nextAriaLabel?` 原樣轉發 `<Pagination>` 的同名參數」 sha:fc72a53e4673
 * @implements-reviewed 2026-12-19: 只改出處標示(BL-269:查無原話的改標 AI 推導、找得到原話的補逐字),data-table.spec.md#L5:分頁 規範字沒變,判定不用改;改到的字:「**共用模式(原記 user 拍板,查無原話 —— 2026-12-19 改標 AI 推導,BL-269)**:`Pagination` 獨立公開元件是頁碼視覺 SSOT(`../Pagination/pagination.spec.md`,細節不在此重述);DataTable 加 `pagination` prop 內建消費它——內部接 TanStack 分頁列模型(v9 `createPaginatedRowModel()`,v8 名 `getPaginationRowModel()`),表格下方 render 分頁列。」「- **bar 本體 SSOT 在 `<Pagination>` 完整形態**(2026-07-06 原記 user 拍板〔UD-J18〕:Pagination 元件提供完整功能、Table 按一致定義套用(轉述,查無原話 —— 2026-12-19 改標 AI 推導,BL-269)):showTotal range 資訊、」「N 筆/頁」「選單、」「資訊左、操作右」「layout 全在 `../Pagination/pagination.spec.md`」「完整形態」「段——DataTable **只轉發 config + own TanStack state**(controlled 消費),不自拼分頁列」
 * @implements-reviewed 2026-12-13: L5 這版(BL-011 第 1 步)只把 TanStack 分頁列模型的名字改寫成 v9(新字「v9 `createPaginatedRowModel()`,v8 名 `getPaginationRowModel()`」);分頁 labels 的取值順序沒變,本檔判定不用改
 * @implements packages/design-system/src/components/AgentPanel/agent-panel.spec.md#5. AgentThinking 「取值順序 = `labels` → I18nProvider 的 `agent-panel` 那一組(AgentPanel 家族共用的 componentKey;鍵名同上)→ DS 預設「思考中 / 思考過程」」 sha:93db2f276f2b
 * @implements-reviewed 2026-12-19: 只改出處標示(BL-269:查無原話的改標 AI 推導、找得到原話的補逐字),agent-panel.spec.md#5. AgentThinking 規範字沒變,判定不用改;改到的字:「(Accordion 亦僅 chevron 靜色;改成 accordion 慣例是 user 2026-09-02 原話(逐字)」「我覺得“思考 chevron“還是改為accordion的慣例確保一致好了」「,對話紀錄 b1e3fe19 第 50965 行;顏色與不吃微光那半,最接近的一句是 user 同日問句」「若你這樣說,那是否shimmer 動畫要延伸到 chevron?」「仔細研究查查,若不應該延伸,其預設顏色也應該跟 select 內最右邊的那個chevron是相同color?」「(第 55337 行),核准查無 —— 2026-12-19 改標 AI 推導,BL-269)。」
 * @implements packages/design-system/src/components/AgentPanel/agent-decision-card.spec.md#8. AgentDecisionCard 「取值順序(每個鍵)= `labels` → I18nProvider 的 `agent-panel` 那一組」 sha:1c57b516229b
 * @implements-reviewed 2026-12-19: 只改出處標示(BL-269:查無原話的改標 AI 推導、找得到原話的補逐字),agent-decision-card.spec.md#8. AgentDecisionCard 規範字沒變,判定不用改;改到的字:「- 選項卡(2026-09-02 user 定的樣張;user 原話(逐字)」「決策卡的樣式根本跟我定義的不一樣啊」「(2026-09-02,對話紀錄 b1e3fe19 第 55233 行)、」「你他媽灰底內的radio 包刮title包刮description」「所有定義都應該不偏移就是完全按照ds的ssot」「(原文兩行)(2026-09-01,第 48602 行);原話講到的是灰底卡、卡內照 DS,下面的數值照樣張抄,樣張原檔查不到):每個選項=灰底卡 `bg-secondary rounded-md px-3 py-2`,」「- 選項=**RadioGroup md 包裝不改造**(user 2026-09-01 原話(逐字)」「以及你確認目前決策卡所用到的radio是md嗎?」「應該要md」「(對話紀錄 b1e3fe19 第 48486 行)、」「應該是拿既有元件去包裝」「而不應該動既有元件吧???」「然後我要你使用md size的radio」「(原文兩行)(第 48602 行〔UD-B16〕);寫成」「Popover all-sm 律之豁免」「是 AI 的定位;footer 鈕維持 sm 守律);」
 * @implements packages/design-system/src/components/Tabs/tabs.spec.md#讀屏名稱 「⌄ 與左右箭頭的讀屏名稱可換:`TabsList labels` → I18nProvider `tabs.scrollLeft` / `tabs.scrollRight` → 預設「向左捲動」/「向右捲動」」 sha:dafbf082d73f
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#A11y 預設 「念的都是同一個欄名 = `meta.headerName` → 字串的 `header` → 欄 id」 sha:300cd70e1799
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#A11y 預設 「格裡的勾選框 / 開關與各型編輯器以 `meta.ariaLabel` 為名 —— 字串 = 整欄同一個、`(row) => string` = 每一列各自的名字、沒給 = 欄名」 sha:300cd70e1799
 * @implements-reviewed 2026-12-22: A11y 預設 段只加「中央欄的焦點與點擊」一條;欄名與格內控件名字的取值順序兩句一字未改,判定不用改
 * @implements-reviewed 2026-12-19: 只改出處標示(BL-269:查無原話的改標 AI 推導、找得到原話的補逐字),data-table.spec.md#A11y 預設 規範字沒變,判定不用改;改到的字:「**Enter 確認後維持原格不下移**(2026-07-05 原記 user 拍板,查無原話 —— 2026-12-19 改標 AI 推導,BL-269;10 家實查:試算表系 7 家下移、AG Grid 預設維持原格 — 採 AG Grid 派,數據 → `.claude/logs/deep-audit-2026-07-03/enter-commit-navigation-benchmark.json`;未來連續輸入需求可重議 opt-in);**edit 退出(commit / Esc)後 selection 還原至該 cell、焦點還給 table root**(editor unmount 後焦點掉到 body 才收回,不搶 user 點擊的新焦點 — 對齊 spreadsheet RFC Contract 11 + AG Grid,2026-07-05 D4 補);**一般模式(非 spreadsheet)編輯結束後焦點回到打開編輯的那個東西**(2026-10-13,待辦總帳 Q3d I):連結格回 Pencil(同 `../LinkInput/link-input.spec.md`」「驗證」「3、4 焦點給鉛筆)、其他格回那一格(可編輯格本來就是 Tab 停靠點);只在結算當下焦點還在編輯器裡(鍵盤 Enter / Esc / F2、在浮層清單裡選值)才接手,失焦結算(點了別處、Tab 走了)不搶 —— 修前焦點掉到 `<body>`(`ds-canonical/references/keyboard-model-canonical.md`」「焦點不可因 DOM unmount 掉到 body」「2026-12-14 起(照 AG 37 結構)捲動區的 Tab 停點是捲動盒裡、表頭與所有列之後的一個停點(`[data-datatable-scroll-stop]`;捲動盒本身不是停點),三類的先後同 main:表頭控件 → 列勾選框 → 捲動區;勾選欄在黏住的左面板,聚焦它只會直向捲、不會橫向捲,所以勾選模式照樣給停點。」「**格內控件的 Tab 順序同 main**:DOM 是每一側一整塊(2026-12-18 BL-673 起:左面板各列 → 中面板各列 → 右面板各列;2026-12-14 到那之前是每列一個列元素、逐列穿插),停點在所有列之後;捲動盒裡按 Tab / Shift+Tab 時元件照 main 的順序找下一站 —— 表頭控件 → 左面板各列 → 捲動區停點 → 中面板各列 → 右面板各列,到頭由瀏覽器從捲動盒 DOM 的同一頭往外走(`data-table.tsx` `onBodyTabKey`;閘 I60」「按下 Space 後焦點離開」「那條的前提就是從列勾選框按 Tab 落在另一顆列勾選框,不是就判儀器失效)。」「讀屏的瀏覽順序照 DOM:每一側一整塊(左面板全部的列、中面板、右面板;2026-12-18 BL-673 起,與改成單一捲動盒之前的三容器相同),同一列的三段帶同一個 `aria-rowindex`;AG 37 是逐列,差異登記在」「與標竿的差異」「捲動機制 (5)。」
 * @implements-reviewed 2026-12-08: 這段改的是捲動區什麼時候是 Tab 停點(「中間捲動區是 Tab 停點的條件 = 真的捲得動」,BL-360;勾選模式也給、捲不動不給),欄名與格內控件名字的取值順序沒變;捲動區讀屏名經 I18nProvider 換字的 I87-dt-scroll-region 量的是 SSR(量捲動之前當捲得動、照樣有名字),判定不用改;2026-12-09 同段只補 MUI X / AG Grid 的逐家一手來源網址(benchmark-citation),規則字沒變
 * @implements-reviewed 2026-12-10: BL-379 L-09 把 Root 那一條改成程式已經做的樣子(「`spreadsheetMode` 時套 `role="grid"`」),aria-multiselectable 與 APG 完整鍵盤模型兩句跟著改寫;「念的都是同一個欄名」與「格裡的勾選框 / 開關與各型編輯器以 `meta.ariaLabel` 為名」兩句一字未改,本閘量的欄名與格內控件名字取值順序不受影響,判定不用改
 * @implements-reviewed 2026-12-11: BL-408 只在 Cmd/Ctrl+A 那一條補「產品收掉全選(`showSelectAll={false}`,L2 三、全選邏輯末段)時不攔,交還瀏覽器」;欄名與格內控件名字的取值順序兩句一字未改,判定不用改
 * @implements-reviewed 2026-12-13: BL-011 第 2 步只在 Focus 段補兩句 —— 捲動區聚焦時 ← / → 由元件橫捲、Tab 順序因三區同在一個捲動盒變成「捲動區 → 列勾選框」;欄名與格內控件名字的取值順序兩句一字未改,判定不用改
 * @implements-reviewed 2026-12-18: BL-673 只把 Focus 一條的結構說法改成面板(新字「DOM 是每一側一整塊」「讀屏的瀏覽順序照 DOM:每一側一整塊」);欄名與格內控件名字的取值順序兩句一字未改,判定不用改
 * @implements-reviewed 2026-12-14: BL-011 結構照 37.0.0,Focus 段把 Tab 順序改回與 main 相同(新句「三類的先後同 main」「格內控件的 Tab 順序同 main」,由 onBodyTabKey 排);欄名與格內控件名字的取值順序兩句一字未改,判定不用改
 * @implements-reviewed 2026-12-16: Focus 段「聚焦後方向鍵」那一句改成照單盒結構的實作寫(停點不是捲動盒本身,「這幾個鍵由元件代為捲動盒」,另列空白鍵與步距);欄名與格內控件名字的取值順序兩句一字未改,判定不用改
 * @implements-reviewed 2026-12-17: 這段這版加「**從表外按 Tab / Shift+Tab 進來的第一站也同 main**」與「**滑鼠點唯讀格交給捲動區的焦點不畫框,之後真的按了鍵才畫**」兩句(BL-011,閘 data-table-invariants I32 步驟 7 / 8);欄名與格內控件名字的取值順序沒變,本閘判定不用改
 * @gate-contract
 *   保證: 照 `packages/design-system/src/lib/i18n/README.md`「Fallback chain」(1 consumer prop → 2 I18nProvider → 3 DS 預設中文)開放換字的元件,
 *         傳進去的字**真的畫到畫面 / 讀屏名稱上**,不傳時是 DS 預設(= 開放前寫死的字,一字未改)。2026-11-26 E10 / E11 開放的三支:
 *         (P) Pagination `labels.range(start, end, total)` / `labels.pageSizeOption(size)`(帶數字的句子,函式;I18nProvider 只收字串 → 只經 prop,
 *             同 Coachmark `labels.step`):完整形態左側 range 資訊與「N 筆/頁」選單觸發鈕上的字;DataTable 的 `pagination` 設定原樣轉發
 *             `labels` / `prevAriaLabel` / `nextAriaLabel`(pagination.spec.md「完整形態」、data-table.spec.md「L5:分頁」);
 *         AgentPanel 家族共用 I18nProvider 的 componentKey `agent-panel`(同一支檔、同一個 namespace;2026-11-26 核對必修,原本兩個 key 已收掉):
 *         (T) AgentThinking 標題兩種字(進行中 / 完成):`labels` prop → I18nProvider `agent-panel.titleThinking` / `.titleDone` → 預設「思考中 / 思考過程」,prop 勝過 provider;
 *         (D) AgentDecisionCard 補中間那一層:I18nProvider `agent-panel.decision*`(`decision` + `AgentDecisionCardLabels` 的鍵首字大寫)→ 原本的 `labels` prop 照舊勝過它。
 *             13 個鍵各一格:第一次渲染就看得到的 9 個(× 的名字、下一題、送出、清除選取、「其他」、其他輸入格的 placeholder 與讀屏名稱、(建議)、(選填))
 *             用 react-dom/server 量;要按過才出現的 4 個(上一題、三句錯誤訊息)在瀏覽器裡真的按:先包 I18nProvider,按「下一題」→ 量上一題鈕的字,
 *             按「送出」→ 量 role="alert" 錯誤訊息(複選沒勾 / 不預選單選沒選 / 選了「其他」沒打字),不包的那一份量預設中文。
 *             找按鈕只靠結構(區塊裡最後一顆 button = 主鈕、最後一個 radio =「其他」),不靠被驗的字 —— 突變把字弄回中文時照樣按得到、紅在格上。
 *         (TB / CH)Tabs / ChipGroup 溢出工具鈕的讀屏名稱(2026-11-29,0.1.0-beta.154 BL-012 片):左右箭頭 `labels` prop → I18nProvider `tabs.*` / `chip.*`
 *             → 預設「向左捲動 / 向右捲動」,prop 勝過 provider;⌄ 的 `overflowMenu(count)` 只經 prop。箭頭與 ⌄ 放不下才畫 → 在 Chromium 裡掛(OV_PROBE)。
 *         (BV)Checkbox / Switch 檢視態(勾 / 叉)的讀屏字(2026-11-29,0.1.0-beta.154 工作區 H9):aria-label prop → I18nProvider `boolean-value.true` / `.false`
 *             → 預設「是 / 否」(修前兩個元件各寫死中文);DataTable 唯讀布林格經 Checkbox 檢視態同一份。
 *         (DR)DataTable 格內控件依列給讀屏名稱(2026-11-29,工作區 H9):`meta.ariaLabel` 是函式時每一列各自的名字(修前 12 個勾選框都叫欄名),
 *             是字串時整欄同一個名字,沒給時 = 欄標題(修前行為)。量 SSR 出來的勾選框 aria-label。
 *         (HN)DataTable 欄的名字(2026-12-01,0.1.0-beta.158 BL-150;data-table.spec.md「A11y 預設」欄的名字):欄標題是函式 / 元素時,
 *             表頭 ⌄ 欄位選單、欄寬把手(`enableColumnResize`)、格內控件的預設名字念 `meta.headerName`,沒給才退回欄 id(修前一律念欄 id);
 *             字串標題照舊念標題。欄寬把手的句子 `columnResizeHandle(欄名)` 經 I18nProvider `data-table` / `labels` prop 換字(修前寫死「調整 {欄} 欄寬」)。
 *             排序播報要點過表頭才發 → 靜態比對 data-table.tsx:播報的欄名取自同一支 `columnAccessibleName`;篩選 / 排序面板的欄名
 *             (`lib/column-meta.ts` `getColumnLabel`)也只呼叫同一支 `resolveColumnName`(突變套在同一份字上)。
 *         (I87)DataTable / TreeView / 兩個表格面板其餘的字(2026-12-01,0.1.0-beta.158 BL-087):I18nProvider `data-table.selectRow` /
 *             `.emptyState` / `.scrollRegion` / `.editCell(欄名)`(格子經 DataTableCellLabelsContext 拿到)、`tree-view.expand`、
 *             `data-table-sort-manager.*`、`data-table-column-visibility-panel.*` 換上;不給 = 修前寫死的中文。兩個面板直接放在 Popover 根底下 SSR。
 *         (F) I18nProvider 收函式(2026-12-01,0.1.0-beta.158 BL-086;README「帶參數的句子」):帶參數的句子(Pagination `range` / `pageSizeOption`、
 *             TabsList ⌄ 的 `overflowMenu(count)`)經 I18nProvider 給函式 → 畫面 / 讀屏名稱換上,labels prop 仍勝過它;字表給錯型別(該給函式卻給字串)
 *             → 不採用、回 DS 預設、不丟例外;巢狀時外層的函式鍵照樣生效。修前 I18nProvider 只收字串,這幾格全紅(F-* 與 TB-i18n-menu)。
 *         (I) I18nProvider 巢狀合併(2026-11-27,workspace H 組 H23;README「巢狀 provider 會合併」):內層只寫別的 componentKey → 外層的字照樣換上;
 *             同一個 componentKey 兩層都寫 → 內層那一組為準(整組)。修前內層整份取代 → I-nest-other-key 退回預設中文(`--root=` 修前樹實跑紅)。
 *   紅: 任一格不符 → 逐格點名 exit 1。`--selftest` 在 DS 原始碼上各造一個根因突變(含修前寫法:Pagination 兩段字寫死、DataTable 不轉發、
 *       AgentThinking 標題寫死、AgentDecisionCard 不讀 I18nProvider),每個突變必須**剛好**紅它負責的那幾格,而且每一條契約格都被某個突變弄紅過。
 *   綠: 現行原始碼每格都量到且符合。打包 / 執行失敗、任一場景渲染出空字串、突變錨點對不到、瀏覽器裡按不到 / 等不到錯誤訊息 = 儀器失效
 *       (INSTRUMENT-FAIL,exit 2),不讀成通過。起不了 Chromium:必需瀏覽器的 lane(GOVERNANCE_BROWSER_REQUIRED=1)紅,其餘印 SKIPPED-ENV(= 沒驗)。
 *   註: 2026-11-26 新增(E9 / E10 / E11 同根因:畫面字或讀屏名稱寫死)。E9(DataTable 欄位顯示面板 `labels`)住 data-table-panel-reset-clear-invariant.mjs
 *       (5b),跟排序面板 `labels` 同一個入口、同一支閘;這支只收那支閘不量的元件 —— 在此之前沒有任何閘量「I18nProvider / labels 傳進去真的換字」
 *       (overlay-story-contract S10 只靜態比對文件與程式),所以新寫,不是重複。量法 = esbuild 把 DS **原始碼**打包(lib/ds-source-harness.mjs
 *       bundleDsHarness,同一份突變外掛):node CJS 給 react-dom/server 靜態渲染每個場景;瀏覽器 IIFE(預設模式)給決策卡要按過才出現的 4 個鍵。
 *       2026-11-26 前那 4 個鍵只有一格靜態代理(D-state-keys:讀原始碼確認它們從解析後的 labels 讀),核對必修要求每個新鍵一格「傳入 → 畫面換字」,
 *       換成上面的瀏覽器量法;因此本閘在 CI 跑在有 Chromium 的 job(.github/workflows/ci.yml 的 verify-browser-control-groups 那一步)。
 *
 * 用法:
 *   node scripts/tools/i18n-labels-override-invariant.mjs              判定(現行原始碼;需要 Chromium,不需要 storybook 建置)
 *   node scripts/tools/i18n-labels-override-invariant.mjs --selftest   對照組(全部單一根因突變;基準 = 一趟完整判定)
 */
import { spawnSync } from 'node:child_process'
import { mkdtempSync, writeFileSync, existsSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { INSTRUMENT_FAIL_MARKER, launchBrowserOrSkip } from '../lib/launch-browser.mjs'
import { InstrumentError, REPO_ROOT, bundleDsHarness, dsSourceDir, makeDriver, mountHarness, mutantFor, replaceOnce, resolveSourceRoot } from '../lib/ds-source-harness.mjs'
import { isDirectRun } from '../lib/direct-run.mjs'

const SOURCE_ROOT = resolveSourceRoot()
const PAGINATION = 'components/Pagination/pagination.tsx'
const DATA_TABLE = 'components/DataTable/data-table.tsx'
const COLUMN_META = 'components/DataTable/lib/column-meta.ts'
const CELL_REGISTRY = 'components/DataTable/cell-registry.tsx'
const SORT_MANAGER = 'components/DataTable/data-table-sort-manager.tsx'
const VIS_PANEL = 'components/DataTable/data-table-column-visibility-panel.tsx'
const TREE_VIEW = 'components/TreeView/tree-view.tsx'
const AGENT = 'components/AgentPanel/agent-panel.tsx'
const I18N_CTX = 'lib/i18n/i18n-context.tsx'
const TABS = 'components/Tabs/tabs.tsx'
const CHIP = 'components/Chip/chip.tsx'
const HOVERFLOW = 'patterns/horizontal-overflow/horizontal-overflow.tsx'
const BOOLEAN_VALUE = 'components/SelectionControl/boolean-value.tsx'
const CHECKBOX = 'components/Checkbox/checkbox.tsx'
const SWITCH = 'components/Switch/switch.tsx'

/**
 * (TB / CH)Tabs 與 ChipGroup 溢出工具鈕的讀屏名稱(2026-11-29,0.1.0-beta.154 BL-012 片;tabs.spec.md / chip.spec.md「讀屏名稱」):
 * 左右箭頭 `labels` prop → I18nProvider `tabs.*` / `chip.*` → 預設「向左捲動 / 向右捲動」;⌄ 的 `overflowMenu(count)` 只經 prop。
 * 箭頭與 ⌄ 要「放不下」才畫(useScrollEdges 在瀏覽器量),所以在 Chromium 裡掛:每一份放在 160px 寬的 <section data-ov>,
 * 捲到中間(左右箭頭同時在),讀箭頭與 ⌄ 的 aria-label。harness 沒有 Tailwind 建置 → 注入讓「放不下」成立的最少幾條 CSS(量的是字,不是版面)。
 */
const OV_TABS_PROP = { scrollLeft: 'Scroll tabs left', scrollRight: 'Scroll tabs right' }
const OV_TABS_I18N = { scrollLeft: 'Tabs: previous', scrollRight: 'Tabs: next' }
const OV_CHIP_PROP = { scrollLeft: 'Scroll filters left', scrollRight: 'Scroll filters right' }
const OV_CHIP_I18N = { scrollLeft: 'Filters: previous', scrollRight: 'Filters: next' }
const OV_COUNT = 10
// (BV / DR)唯讀布林讀屏字與依列名稱
const BV_I18N = { 'boolean-value': { true: 'Yes', false: 'No' } }
const DR_ROWS = [{ id: 'f1', field: 'Summary', onCreate: true, onEdit: true, locked: false }, { id: 'f2', field: 'Due date', onCreate: false, onEdit: true, locked: true }, { id: 'f3', field: 'Assignee', onCreate: false, onEdit: false, locked: false }]
// (I87)BL-087 換上的字(彼此不同、與預設不同);editCell 是函式,在探針裡補上
const I87_DT = { selectRow: 'Select row', emptyState: 'No records yet', scrollRegion: 'Table content, scrollable' }
const I87_TV = { expand: 'Expand folder', collapse: 'Collapse folder' }
const I87_SORT = { title: 'Sort by', addSort: 'Add a sort' }
const I87_VIS = { title: 'Columns', searchPlaceholder: 'Find a column…' }
// (HN)欄標題是函式的那一欄給的 headerName;排序播報的欄名要取自 columnAccessibleName(靜態;播報要點過表頭才發)
const HN_NAME = 'Admin role'
const HN_SORT_ANNOUNCE = /sortChangeAnnouncement\(previous, next, columnId, \(id\) => \{\s*const column = table\.getColumn\(id\)\s*return column \? columnAccessibleName\(column\) : id\s*\}, tableLabels\)/
const HN_PANEL_LABEL = /export function getColumnLabel<T extends RowData>\([^)]*\): string \{\s*return resolveColumnName\(/

/** Pagination 的自訂字(彼此不同、與預設不同;range 帶三個數字 → 參數順序錯一個就量得到) */
const P_LABELS_SRC = '{ range: (s: number, e: number, t: number) => `Showing ${s}–${e} of ${t}`, pageSizeOption: (n: number) => `${n} per page` }'
/** (F)I18nProvider 給的函式字(與 prop 那一份不同字,才分得出誰勝) */
const P_I18N_SRC = '{ range: (s: number, e: number, t: number) => `Items ${s}–${e} of ${t}`, pageSizeOption: (n: number) => `${n} / page` }'
const P_TOTAL = 128
const DT_TOTAL = 45
const T_PROP = { titleThinking: 'Thinking', titleDone: 'Thought process' }
const T_I18N = { titleThinking: 'Working it out', titleDone: 'How I got here' }
/** 巢狀(H23)內層同一個 componentKey 只換的那一個字 */
const T_NEST_INNER = 'Reasoning'
/**
 * 決策卡 13 個鍵全換(彼此不同、與預設不同)。左邊是 `AgentDecisionCardLabels` 的鍵(判定用),I18nProvider 裡的鍵是公開契約
 * `decision` + 首字大寫,下面 D_I18N_KEYS 逐字寫出來(不從元件匯入換算函式 —— 鍵名本身就是被驗的東西)。
 */
const D_I18N = {
  cancel: 'Dismiss card', previous: 'Back', next: 'Continue', submit: 'Send answers', clearSelection: 'Clear choice', other: 'Something else',
  otherPlaceholder: 'Type another option', otherAriaLabel: 'Other (free text)', recommendedSuffix: ' (suggested)', optionalSuffix: ' (optional)',
  errorSingle: 'Pick one option', errorMulti: 'Pick at least one option', errorOther: 'Type the other option',
}
const D_I18N_KEYS = {
  cancel: 'decisionCancel', previous: 'decisionPrevious', next: 'decisionNext', submit: 'decisionSubmit', clearSelection: 'decisionClearSelection',
  other: 'decisionOther', otherPlaceholder: 'decisionOtherPlaceholder', otherAriaLabel: 'decisionOtherAriaLabel', recommendedSuffix: 'decisionRecommendedSuffix',
  optionalSuffix: 'decisionOptionalSuffix', errorSingle: 'decisionErrorSingle', errorMulti: 'decisionErrorMulti', errorOther: 'decisionErrorOther',
}
/** I18nProvider 的 labels:{ 'agent-panel': { decisionCancel: …, … } } */
const D_PROVIDER = { 'agent-panel': Object.fromEntries(Object.entries(D_I18N).map(([k, v]) => [D_I18N_KEYS[k], v])) }
const D_PROP = { cancel: 'Close card', next: 'Next question' }
/** 兩題步進(第一題 = 選填單選、預選建議 →「(建議)」「(選填)」「清除選取」「其他」與輸入格、footer「下一題」都在第一次渲染) */
const Q_STEPS = [
  { id: 'scope', label: '這次要同步哪些專案的待辦?', optional: true, options: [
    { value: 'mine', label: '只有我的', description: '只同步你負責的 12 筆' },
    { value: 'team', label: '整個團隊', description: '同步團隊的 48 筆待辦' },
  ] },
  { id: 'notify', label: '同步完要通知哪些人?', multiSelect: true, options: [
    { value: 'owner', label: '負責人', description: '每筆待辦的負責人' },
    { value: 'watcher', label: '關注者', description: '有按關注的同事' },
  ] },
]
/** 單題卡(footer =「送出」) */
const Q_SINGLE = [
  { id: 'when', label: '要在什麼時候發布這次的版本說明?', options: [
    { value: 'now', label: '現在發布', description: '版本說明立刻寄給訂閱者' },
    { value: 'friday', label: '週五發布', description: '跟每週電子報一起寄出' },
  ] },
]
/** 不預選的必答單選(`noDefault`;沒選就按「送出」→ errorSingle) */
const Q_NODEFAULT = [
  { id: 'signer', label: '這份採購單要用誰的名義送出?', noDefault: true, options: [
    { value: 'me', label: '用我的名義', description: '簽核紀錄記在你名下' },
    { value: 'dept', label: '用部門名義', description: '簽核紀錄記在採購部' },
  ] },
]

const PROBE = `
import * as React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { I18nProvider } from '@/design-system/lib/i18n/i18n-context'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { Pagination } from '@/design-system/components/Pagination/pagination'
import { DataTable } from '@/design-system/components/DataTable/data-table'
import { AgentThinking, AgentDecisionCard } from '@/design-system/components/AgentPanel/agent-panel'
import { Checkbox } from '@/design-system/components/Checkbox/checkbox'
import { Switch } from '@/design-system/components/Switch/switch'
import { TreeView, TreeItem } from '@/design-system/components/TreeView/tree-view'
import { Popover } from '@/design-system/components/Popover/popover'
import { DataTableSortManager } from '@/design-system/components/DataTable/data-table-sort-manager'
import { DataTableColumnVisibilityPanel } from '@/design-system/components/DataTable/data-table-column-visibility-panel'

const P_LABELS = ${P_LABELS_SRC}
const P_I18N = { pagination: ${P_I18N_SRC} }
const P_I18N_BAD = { pagination: { range: 'Showing a range', pageSizeOption: 'per page' } }
const COLS = [{ accessorKey: 'title', header: '標題' }, { accessorKey: 'owner', header: '負責人' }]
const ROWS = Array.from({ length: ${DT_TOTAL} }, (_, i) => ({ id: String(i + 1), title: '工單 ' + (i + 1), owner: i % 2 ? '王小明' : '林雅婷' }))
const T_PROP = ${JSON.stringify(T_PROP)}
const T_I18N = { 'agent-panel': ${JSON.stringify(T_I18N)} }
const D_I18N = ${JSON.stringify(D_PROVIDER)}
const D_PROP = ${JSON.stringify(D_PROP)}
const Q_STEPS = ${JSON.stringify(Q_STEPS)}
const Q_SINGLE = ${JSON.stringify(Q_SINGLE)}
const noop = () => {}
const pg = { pageSize: 20, showTotal: true, pageSizeOptions: [10, 20, 50] }
const BV_I18N = ${JSON.stringify(BV_I18N)}
const DR_ROWS = ${JSON.stringify(DR_ROWS)}
// 「建立頁顯示」:依列給名字(函式);「編輯頁顯示」:沒給 → 欄標題;「必填」:整欄一個字串。f2 被鎖住 → 唯讀(✓ / ✗,讀屏字走 boolean-value)
const DR_COLS = [
  { accessorKey: 'field', header: '欄位' },
  { accessorKey: 'onCreate', header: 'Visible on create page', meta: { type: 'boolean', editable: (r) => !r.locked, ariaLabel: (r) => r.field + ': visible on create page' } },
  { accessorKey: 'onEdit', header: 'Visible on edit page', meta: { type: 'boolean', editable: true } },
  { accessorKey: 'locked', header: 'Locked', meta: { type: 'boolean', control: 'switch', editable: true, ariaLabel: 'Lock field' } },
]
const bv = (C, extra = {}) => <><span>值</span><C mode="view" checked {...extra} /><C mode="view" checked={false} {...extra} /></>
// (HN) 欄的名字:「成員」是字串標題;兩個角色欄的標題是函式(畫徽章),只有管理員那一欄給 headerName → 另一欄退回欄 id。
// 開欄寬拖拉才有把手的讀屏名;勾選框可編輯、沒給 ariaLabel → 格內控件的預設名字也是欄名
const HN_ROWS = [{ id: 'm1', member: '林雅婷', admin: true, viewer: false }, { id: 'm2', member: '王小明', admin: false, viewer: true }]
const roleBadge = (text: string) => () => <span><b>{text}</b></span>
const HN_COLS = [
  { accessorKey: 'member', header: '成員' },
  { accessorKey: 'admin', id: 'role-rl-admin', header: roleBadge('Admin'), meta: { type: 'boolean', editable: true, headerName: '${HN_NAME}' } },
  { accessorKey: 'viewer', id: 'role-rl-viewer', header: roleBadge('Viewer'), meta: { type: 'boolean', editable: true } },
]
const hnTable = (extra = {}) => <DataTable columns={HN_COLS} data={HN_ROWS} maxHeight="none" inlineEdit enableColumnResize getRowId={(r) => r.id} {...extra} />
// (I87) BL-087:DataTable / TreeView / 兩個表格面板其餘的字經 I18nProvider。工單表:可開啟的文字欄(鉛筆)+ 負責人;另一份可勾選、一份空表
const I87_I18N = {
  'data-table': ${JSON.stringify(I87_DT)},
  'tree-view': ${JSON.stringify(I87_TV)},
  'data-table-sort-manager': ${JSON.stringify(I87_SORT)},
  'data-table-column-visibility-panel': ${JSON.stringify(I87_VIS)},
}
I87_I18N['data-table'].editCell = (name: string) => 'Edit ' + name
const I87_COLS = [
  { accessorKey: 'title', header: 'Task', meta: { type: 'title', editable: true, onRowOpen: () => {} } },
  { accessorKey: 'owner', header: 'Owner' },
]
const I87_ROWS = [{ id: 't1', title: 'Renew vendor contract', owner: '林雅婷' }, { id: 't2', title: 'Quarterly access review', owner: '王小明' }]
const i87Table = (extra = {}) => <DataTable columns={I87_COLS} data={I87_ROWS} maxHeight="none" inlineEdit getRowId={(r) => r.id} {...extra} />
const i87Tree = () => <TreeView aria-label="專案檔案"><TreeItem id="roadmap" label="產品路線圖"><TreeItem id="q3" label="Q3-plan.pdf" /></TreeItem></TreeView>
const I87_SORT_COLS = [{ accessorKey: 'title', header: 'Task' }, { accessorKey: 'owner', header: 'Owner' }]
const I87_VIS_COLS = [{ id: 'title', label: 'Task' }, { id: 'owner', label: 'Owner' }]
// 面板裡的 PopoverClose / PopoverTitle 要 Popover 的 context:直接放在 Popover 根底下(不經 Portal,SSR 照樣畫出來)
const i87Sort = () => <Popover open><DataTableSortManager columns={I87_SORT_COLS} sorting={[]} onSortingChange={noop} /></Popover>
const i87Vis = () => <Popover open><DataTableColumnVisibilityPanel columns={I87_VIS_COLS} visibility={{}} onVisibilityChange={noop} columnOrder={[]} onColumnOrderChange={noop} /></Popover>

const SCENES: Record<string, React.ReactElement> = {
  'bv-default': <>{bv(Checkbox)}{bv(Switch)}</>,
  'bv-i18n-checkbox': <I18nProvider labels={BV_I18N}>{bv(Checkbox)}</I18nProvider>,
  'bv-i18n-switch': <I18nProvider labels={BV_I18N}>{bv(Switch)}</I18nProvider>,
  'bv-prop': <I18nProvider labels={BV_I18N}>{bv(Checkbox, { 'aria-label': 'Published' })}</I18nProvider>,
  'dr-table': <I18nProvider labels={BV_I18N}><DataTable columns={DR_COLS} data={DR_ROWS} maxHeight="none" inlineEdit getRowId={(r) => r.id} tableOptions={{ getRowId: (r) => r.id }} /></I18nProvider>,
  'hn-table': hnTable(),
  'i87-table-i18n': <I18nProvider labels={I87_I18N}>{i87Table()}</I18nProvider>,
  'i87-table-default': i87Table(),
  'i87-select-i18n': <I18nProvider labels={I87_I18N}>{i87Table({ selectable: true })}</I18nProvider>,
  'i87-select-default': i87Table({ selectable: true }),
  'i87-empty-i18n': <I18nProvider labels={I87_I18N}>{i87Table({ data: [] })}</I18nProvider>,
  'i87-empty-default': i87Table({ data: [] }),
  'i87-tree-i18n': <I18nProvider labels={I87_I18N}>{i87Tree()}</I18nProvider>,
  'i87-tree-default': i87Tree(),
  'i87-sort-i18n': <I18nProvider labels={I87_I18N}>{i87Sort()}</I18nProvider>,
  'i87-sort-default': i87Sort(),
  'i87-vis-i18n': <I18nProvider labels={I87_I18N}>{i87Vis()}</I18nProvider>,
  'i87-vis-default': i87Vis(),
  'hn-i18n': <I18nProvider labels={{ 'data-table': { columnResizeHandle: (c: string) => 'Resize ' + c + ' column' } }}>{hnTable()}</I18nProvider>,
  'hn-both': <I18nProvider labels={{ 'data-table': { columnResizeHandle: (c: string) => 'Resize ' + c + ' column' } }}>{hnTable({ labels: { columnResizeHandle: (c: string) => 'Width of ' + c } })}</I18nProvider>,
  'pagination-default': <Pagination total={${P_TOTAL}} pageSize={20} showTotal pageSizeOptions={[10, 20, 50]} />,
  'pagination-labels': <Pagination total={${P_TOTAL}} pageSize={20} showTotal pageSizeOptions={[10, 20, 50]} labels={P_LABELS} />,
  // (F) I18nProvider 收函式:provider 給、prop 勝過 provider、型別錯回預設、巢狀時外層的函式鍵照樣生效
  'pagination-i18n': <I18nProvider labels={P_I18N}><Pagination total={${P_TOTAL}} pageSize={20} showTotal pageSizeOptions={[10, 20, 50]} /></I18nProvider>,
  'pagination-both': <I18nProvider labels={P_I18N}><Pagination total={${P_TOTAL}} pageSize={20} showTotal pageSizeOptions={[10, 20, 50]} labels={P_LABELS} /></I18nProvider>,
  'pagination-i18n-mismatch': <I18nProvider labels={P_I18N_BAD as never}><Pagination total={${P_TOTAL}} pageSize={20} showTotal pageSizeOptions={[10, 20, 50]} /></I18nProvider>,
  'pagination-nest-fn': <I18nProvider labels={P_I18N}><I18nProvider labels={{ dialog: { close: 'Close' } }}><Pagination total={${P_TOTAL}} pageSize={20} showTotal pageSizeOptions={[10, 20, 50]} /></I18nProvider></I18nProvider>,
  'datatable-default': <DataTable columns={COLS} data={ROWS} pagination={pg} />,
  'datatable-labels': <DataTable columns={COLS} data={ROWS} pagination={{ ...pg, labels: P_LABELS, prevAriaLabel: 'Previous page', nextAriaLabel: 'Next page' }} />,
  'thinking-default-on': <AgentThinking thinking />,
  'thinking-default-off': <AgentThinking />,
  'thinking-prop-on': <AgentThinking thinking labels={T_PROP} />,
  'thinking-prop-off': <AgentThinking labels={T_PROP} />,
  'thinking-i18n-on': <I18nProvider labels={T_I18N}><AgentThinking thinking /></I18nProvider>,
  'thinking-i18n-off': <I18nProvider labels={T_I18N}><AgentThinking /></I18nProvider>,
  'thinking-both-on': <I18nProvider labels={T_I18N}><AgentThinking thinking labels={T_PROP} /></I18nProvider>,
  // 巢狀(H23):外層整份字表、內層只換另一個 componentKey / 同一個 componentKey 的一個字
  'thinking-nest-other-key': <I18nProvider labels={T_I18N}><I18nProvider labels={{ pagination: { previous: 'Previous' } }}><AgentThinking thinking /></I18nProvider></I18nProvider>,
  'thinking-nest-same-key': <I18nProvider labels={T_I18N}><I18nProvider labels={{ 'agent-panel': { titleThinking: '${T_NEST_INNER}' } }}><AgentThinking thinking /><AgentThinking /></I18nProvider></I18nProvider>,
  'decision-default-steps': <AgentDecisionCard questions={Q_STEPS} onSubmit={noop} onCancel={noop} />,
  'decision-default-single': <AgentDecisionCard questions={Q_SINGLE} onSubmit={noop} onCancel={noop} />,
  'decision-i18n-steps': <I18nProvider labels={D_I18N}><AgentDecisionCard questions={Q_STEPS} onSubmit={noop} onCancel={noop} /></I18nProvider>,
  'decision-i18n-single': <I18nProvider labels={D_I18N}><AgentDecisionCard questions={Q_SINGLE} onSubmit={noop} onCancel={noop} /></I18nProvider>,
  'decision-prop': <AgentDecisionCard questions={Q_STEPS} onSubmit={noop} onCancel={noop} labels={D_PROP} />,
  'decision-both': <I18nProvider labels={D_I18N}><AgentDecisionCard questions={Q_STEPS} onSubmit={noop} onCancel={noop} labels={D_PROP} /></I18nProvider>,
}
const out: Record<string, string> = {}
// 每個場景各自接例外:型別錯的字表讓元件丟例外 = 那一格紅(不是整支儀器失效)
for (const [name, el] of Object.entries(SCENES)) {
  try { out[name] = renderToStaticMarkup(<TooltipProvider>{el}</TooltipProvider>) } catch (e) { out[name] = '<i>RENDER-THREW ' + String((e as Error)?.message ?? e) + '</i>' }
}
process.stdout.write(JSON.stringify(out))
`

/**
 * 瀏覽器那一半:決策卡要按過才出現的 4 個鍵。三種卡(兩題步進 / 不預選單選 / 單題)各兩份 —— 包 I18nProvider(i18n-*)與不包(default-*)。
 * 每份放在自己的 <section data-probe>,量具只在那一塊裡找東西。
 */
const BROWSER_PROBE = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { I18nProvider } from '@/design-system/lib/i18n/i18n-context'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { AgentDecisionCard } from '@/design-system/components/AgentPanel/agent-panel'

const D_I18N = ${JSON.stringify(D_PROVIDER)}
const noop = () => {}
const QUESTIONS = { steps: ${JSON.stringify(Q_STEPS)}, nodefault: ${JSON.stringify(Q_NODEFAULT)}, other: ${JSON.stringify(Q_SINGLE)} }
const card = (kind: 'steps' | 'nodefault' | 'other', i18n: boolean) => {
  const el = <AgentDecisionCard questions={QUESTIONS[kind]} onSubmit={noop} onCancel={noop} />
  return <section key={(i18n ? 'i18n-' : 'default-') + kind} data-probe={(i18n ? 'i18n-' : 'default-') + kind}>{i18n ? <I18nProvider labels={D_I18N}>{el}</I18nProvider> : el}</section>
}
createRoot(document.getElementById('root')!).render(
  <TooltipProvider>
    <div data-probe-ready="">
      {card('steps', true)}{card('nodefault', true)}{card('other', true)}
      {card('steps', false)}{card('nodefault', false)}{card('other', false)}
    </div>
  </TooltipProvider>,
)
`

/** 區塊裡的按鈕 / radio / 錯誤訊息(頁面端);找東西只靠結構,不靠被驗的字 */
const readSection = (page, name) => page.evaluate((name) => {
  const root = document.querySelector(`[data-probe="${name}"]`)
  if (!root) return null
  const buttons = [...root.querySelectorAll('button:not([role="radio"]):not([role="checkbox"])')]
  const primary = buttons.at(-1)
  const group = primary?.parentElement
  const footerButtons = group ? [...group.querySelectorAll(':scope > button')] : []
  const alert = root.querySelector('[role="alert"]')
  return {
    footerTexts: footerButtons.map((b) => (b.textContent ?? '').trim()),
    alert: alert ? (alert.textContent ?? '').trim() : null,
  }
}, name)

/** 按區塊裡的主鈕(最後一顆非選項的 button)/ 最後一個 radio(=「其他」);按不到 = 儀器失效 */
async function pressIn(page, driver, name, what) {
  const sel = what === 'other'
    ? `[data-probe="${name}"] [role="radio"] >> nth=-1`
    : `[data-probe="${name}"] button:not([role="radio"]):not([role="checkbox"]) >> nth=-1`
  try { await page.click(sel, { timeout: 10_000 }) } catch (error) { throw new InstrumentError(`${name}:按不到${what === 'other' ? '「其他」' : '主鈕'}(${String(error?.message ?? error).split('\n')[0]})`) }
  await driver.settle()
}

/** 決策卡互動後的字:{ 區塊: { previous?, error } } */
async function measureInteractive(page, mutate) {
  const code = await bundleDsHarness({ root: SOURCE_ROOT, harness: BROWSER_PROBE, harnessName: 'i18n-labels-override-browser-probe.tsx', mutate })
  const { pageErrors, dispose } = await mountHarness(page, code, '[data-probe-ready]')
  const driver = makeDriver(page)
  const out = {}
  try {
    for (const prefix of ['i18n', 'default']) {
      // 兩題步進:按「下一題」→ 第二題 footer 有兩顆(上一題 + 送出);再按「送出」(複選一項都沒勾)→ errorMulti
      const steps = `${prefix}-steps`
      await pressIn(page, driver, steps, 'primary')
      await driver.waitFor(`!!document.querySelector('[data-probe="${steps}"] [role="checkbox"]')`, `${steps} 進到第二題(複選)`)
      const afterNext = await readSection(page, steps)
      await pressIn(page, driver, steps, 'primary')
      await driver.waitFor(`!!document.querySelector('[data-probe="${steps}"] [role="alert"]')`, `${steps} 出現錯誤訊息`)
      const afterSubmit = await readSection(page, steps)
      out[steps] = { previous: afterNext?.footerTexts.length === 2 ? afterNext.footerTexts[0] : null, error: afterSubmit?.alert ?? null }
      // 不預選單選:沒選就按「送出」→ errorSingle
      const nodefault = `${prefix}-nodefault`
      await pressIn(page, driver, nodefault, 'primary')
      await driver.waitFor(`!!document.querySelector('[data-probe="${nodefault}"] [role="alert"]')`, `${nodefault} 出現錯誤訊息`)
      out[nodefault] = { error: (await readSection(page, nodefault))?.alert ?? null }
      // 單題:選「其他」、不打字就按「送出」→ errorOther
      const other = `${prefix}-other`
      await pressIn(page, driver, other, 'other')
      await pressIn(page, driver, other, 'primary')
      await driver.waitFor(`!!document.querySelector('[data-probe="${other}"] [role="alert"]')`, `${other} 出現錯誤訊息`)
      out[other] = { error: (await readSection(page, other))?.alert ?? null }
    }
    if (pageErrors.length) throw new InstrumentError(`瀏覽器頁面例外:${pageErrors[0]}`)
  } finally { dispose() }
  for (const [name, v] of Object.entries(out)) if (!v.error) throw new InstrumentError(`${name} 的錯誤訊息是空的 —— 量具沒在看`)
  return out
}

const OV_PROBE = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { I18nProvider } from '@/design-system/lib/i18n/i18n-context'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/design-system/components/Tabs/tabs'
import { ChipGroup, Chip } from '@/design-system/components/Chip/chip'

const N = ${OV_COUNT}
const TABS_PROP = { ...${JSON.stringify(OV_TABS_PROP)}, overflowMenu: (n: number) => 'Tab menu (' + n + ')' }
const CHIP_PROP = { ...${JSON.stringify(OV_CHIP_PROP)}, overflowMenu: (n: number) => 'Filter menu (' + n + ')' }
const I18N = { tabs: { ...${JSON.stringify(OV_TABS_I18N)}, overflowMenu: (n: number) => 'More tabs (' + n + ')' }, chip: ${JSON.stringify(OV_CHIP_I18N)} }
const names = Array.from({ length: N }, (_, i) => '第 ' + (i + 1) + ' 個工作區分頁')
const noop = () => {}

function TabsBlock({ overflow, labels }: { overflow: 'scroll' | 'menu'; labels?: typeof TABS_PROP }) {
  return (
    <Tabs defaultValue="t0">
      <TabsList overflow={overflow} labels={labels}>
        {names.map((n, i) => <TabsTrigger key={i} value={'t' + i}>{n}</TabsTrigger>)}
      </TabsList>
      {names.map((n, i) => <TabsContent key={i} value={'t' + i}>{n}</TabsContent>)}
    </Tabs>
  )
}
function ChipBlock({ layout, labels }: { layout: 'scroll' | 'menu'; labels?: typeof CHIP_PROP }) {
  return (
    <ChipGroup type="single" layout={layout} value="c0" onValueChange={noop} labels={labels}>
      {names.map((n, i) => <Chip key={i} value={'c' + i}>{n}</Chip>)}
    </ChipGroup>
  )
}
const sec = (name: string, el: React.ReactElement, i18n = false) => (
  <section key={name} data-ov={name} style={{ width: 160 }}>{i18n ? <I18nProvider labels={I18N}>{el}</I18nProvider> : el}</section>
)
createRoot(document.getElementById('root')!).render(
  <TooltipProvider>
    <div data-ov-ready="">
      {sec('tabs-default-scroll', <TabsBlock overflow="scroll" />)}
      {sec('tabs-prop-scroll', <TabsBlock overflow="scroll" labels={TABS_PROP} />)}
      {sec('tabs-i18n-scroll', <TabsBlock overflow="scroll" />, true)}
      {sec('tabs-both-scroll', <TabsBlock overflow="scroll" labels={TABS_PROP} />, true)}
      {sec('tabs-default-menu', <TabsBlock overflow="menu" />)}
      {sec('tabs-prop-menu', <TabsBlock overflow="menu" labels={TABS_PROP} />)}
      {sec('tabs-i18n-menu', <TabsBlock overflow="menu" />, true)}
      {sec('chip-default-scroll', <ChipBlock layout="scroll" />)}
      {sec('chip-prop-scroll', <ChipBlock layout="scroll" labels={CHIP_PROP} />)}
      {sec('chip-i18n-scroll', <ChipBlock layout="scroll" />, true)}
      {sec('chip-both-scroll', <ChipBlock layout="scroll" labels={CHIP_PROP} />, true)}
      {sec('chip-default-menu', <ChipBlock layout="menu" />)}
      {sec('chip-prop-menu', <ChipBlock layout="menu" labels={CHIP_PROP} />)}
    </div>
  </TooltipProvider>,
)
`

/** 讓「放不下」在沒有 Tailwind 建置的 harness 裡成立的最少 CSS(只給捲動容器能捲、列不換行;不影響被量的字) */
// Tabs 根是 `flex data-[orientation=horizontal]:flex-col`:只給 .flex 不給直排,分頁列會跟內容並排、被撐寬而不溢出(2026-11-29 第一趟實測 6 格 false)
const OV_CSS = '.overflow-x-auto{overflow-x:auto}.overflow-y-hidden{overflow-y:hidden}.inline-flex{display:inline-flex}.flex{display:flex}'
  + '.flex[data-orientation="horizontal"]:not([role]){flex-direction:column}'
  + '.flex-nowrap{flex-wrap:nowrap}.whitespace-nowrap{white-space:nowrap}.w-fit{width:fit-content}.min-w-0{min-width:0}.flex-1{flex:1 1 0%}'
  + '.relative{position:relative}.absolute{position:absolute}.flex-shrink-0{flex-shrink:0}button{white-space:nowrap}'

/** Tabs / ChipGroup 的溢出工具鈕讀屏名稱:{ 區塊: { left, right, menu } };量不到(沒溢出、箭頭沒出來)= 儀器失效 */
async function measureOverflowLabels(page, mutate) {
  const code = await bundleDsHarness({ root: SOURCE_ROOT, harness: OV_PROBE, harnessName: 'i18n-labels-override-overflow-probe.tsx', mutate })
  const { pageErrors, dispose } = await mountHarness(page, code, '[data-ov-ready]')
  const driver = makeDriver(page)
  try {
    await page.addStyleTag({ content: OV_CSS })
    await driver.settle()
    // 捲動區要真的放不下;捲到中間 → 左右箭頭同時出現(useScrollEdges 聽 scroll 事件)
    const ok = await page.evaluate(() => [...document.querySelectorAll('[data-ov] [data-overflow-scroller]')].map((sc) => {
      const over = sc.scrollWidth > sc.clientWidth + 1
      sc.scrollLeft = Math.floor((sc.scrollWidth - sc.clientWidth) / 2)
      sc.dispatchEvent(new Event('scroll'))
      return over
    }))
    if (ok.length !== 13 || ok.some((v) => !v)) throw new InstrumentError(`溢出前提不成立:13 個區塊應各有一個放不下的捲動區,量到 ${JSON.stringify(ok)}`)
    await driver.settle()
    const out = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-ov]')].map((s) => [s.getAttribute('data-ov'), {
      left: s.querySelector('[data-overflow-arrow="left"] button')?.getAttribute('aria-label') ?? null,
      right: s.querySelector('[data-overflow-arrow="right"] button')?.getAttribute('aria-label') ?? null,
      menu: s.querySelector('button[aria-haspopup]')?.getAttribute('aria-label') ?? null,
    }])))
    if (pageErrors.length) throw new InstrumentError(`瀏覽器頁面例外:${pageErrors[0]}`)
    for (const [name, v] of Object.entries(out)) {
      const want = name.endsWith('-menu') ? v.menu : v.left && v.right
      if (!want) throw new InstrumentError(`${name}:${name.endsWith('-menu') ? '⌄' : '左右箭頭'}沒有畫出來 —— 量具沒在看(${JSON.stringify(v)})`)
    }
    return out
  } finally { dispose() }
}

/** 打包(可帶突變)→ node 執行 → { 場景: html };任何一步失敗 = 儀器失效 */
async function measure(mutate) {
  // 突變有沒有套上,在 runOnce 三個打包都做完才判(Tabs / ChipGroup 的突變只在溢出工具鈕那個瀏覽器打包裡)
  const code = await bundleDsHarness({ root: SOURCE_ROOT, harness: PROBE, harnessName: 'i18n-labels-override-probe.tsx', mutate, platform: 'node', format: 'cjs' })
  const dir = mkdtempSync(path.join(tmpdir(), 'i18n-labels-override-'))
  if (!dir || !existsSync(dir)) throw new InstrumentError('mkdtemp 失敗(回空)')
  const file = path.join(dir, 'probe.cjs')
  writeFileSync(file, code)
  const run = spawnSync(process.execPath, [file], { cwd: REPO_ROOT, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, env: { ...process.env, NODE_PATH: path.join(REPO_ROOT, 'node_modules') } })
  if (run.status !== 0) throw new InstrumentError(`探針執行失敗:${String(run.stderr).split('\n').find((l) => l.trim()) ?? '(沒有輸出)'}`)
  let out
  try { out = JSON.parse(run.stdout.trim()) } catch { throw new InstrumentError('探針沒有輸出 JSON(儀器失效)') }
  for (const [name, html] of Object.entries(out)) if (!html || !text(html)) throw new InstrumentError(`場景 ${name} 渲染出空字串 —— 量具沒在看`)
  return out
}

const decode = (s) => s.replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
/** 畫面上的字(標籤拿掉、空白收成一格) */
const text = (html) => decode(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim()
/** 某個屬性的所有值(已解碼) */
const attrs = (html, name) => [...html.matchAll(new RegExp(`\\s${name}="([^"]*)"`, 'g'))].map((m) => decode(m[1]))
const has = (html, s) => text(html).includes(s)
const hasAttr = (html, name, v) => attrs(html, name).includes(v)

/** 契約格:id → (場景輸出, 原始碼) → 通過與否 + 細節。判定只有這一份(基準與每個突變共用,M37) */
const ROWS = [
  // ── (P) Pagination ──
  ['P-range', 'Pagination labels.range → 左側 range 資訊換字(帶對三個數字)', (o) => has(o['pagination-labels'], `Showing 1–20 of ${P_TOTAL}`) && !has(o['pagination-labels'], '筆,共')],
  ['P-size', 'Pagination labels.pageSizeOption → 每頁筆數選單觸發鈕上的字換掉', (o) => has(o['pagination-labels'], '20 per page') && !has(o['pagination-labels'], '筆/頁')],
  ['P-defaults', 'Pagination 不傳 labels → 預設「第 1–20 筆,共 128 筆」「20 筆/頁」', (o) => has(o['pagination-default'], `第 1–20 筆,共 ${P_TOTAL} 筆`) && has(o['pagination-default'], '20 筆/頁')],
  // ── (F) I18nProvider 收函式(BL-086)──
  ['F-i18n-fn', 'I18nProvider pagination.range / .pageSizeOption 給函式 → range 資訊與每頁筆數換字(帶對三個數字)', (o) => has(o['pagination-i18n'], `Items 1–20 of ${P_TOTAL}`) && has(o['pagination-i18n'], '20 / page') && !has(o['pagination-i18n'], '筆,共')],
  ['F-prop-over-i18n', 'Pagination 兩層都給函式 → labels prop 勝過 I18nProvider', (o) => has(o['pagination-both'], `Showing 1–20 of ${P_TOTAL}`) && !has(o['pagination-both'], `Items 1–20`)],
  ['F-type-mismatch', 'I18nProvider 給錯型別(該給函式卻給字串)→ 不採用、回 DS 預設,不丟例外', (o) => has(o['pagination-i18n-mismatch'], `第 1–20 筆,共 ${P_TOTAL} 筆`) && !has(o['pagination-i18n-mismatch'], 'RENDER-THREW')],
  ['F-nest-fn', 'I18nProvider 巢狀:內層只寫別的 componentKey → 外層 pagination 的函式鍵照樣生效', (o) => has(o['pagination-nest-fn'], `Items 1–20 of ${P_TOTAL}`)],
  ['DT-range', 'DataTable pagination.labels.range 轉發到分頁列', (o) => has(o['datatable-labels'], `Showing 1–20 of ${DT_TOTAL}`)],
  ['DT-size', 'DataTable pagination.labels.pageSizeOption 轉發到分頁列', (o) => has(o['datatable-labels'], '20 per page')],
  ['DT-prev', 'DataTable pagination.prevAriaLabel 轉發 → 上一頁鈕讀屏名稱', (o) => hasAttr(o['datatable-labels'], 'aria-label', 'Previous page')],
  ['DT-next', 'DataTable pagination.nextAriaLabel 轉發 → 下一頁鈕讀屏名稱', (o) => hasAttr(o['datatable-labels'], 'aria-label', 'Next page')],
  ['DT-defaults', 'DataTable 分頁不傳字 → 預設 range、「20 筆/頁」、上一頁 / 下一頁', (o) => has(o['datatable-default'], `第 1–20 筆,共 ${DT_TOTAL} 筆`) && has(o['datatable-default'], '20 筆/頁')
    && hasAttr(o['datatable-default'], 'aria-label', '上一頁') && hasAttr(o['datatable-default'], 'aria-label', '下一頁')],
  // ── (T) AgentThinking ──
  ['T-prop-thinking', 'AgentThinking labels.titleThinking → 進行中的標題', (o) => has(o['thinking-prop-on'], T_PROP.titleThinking) && !has(o['thinking-prop-on'], '思考中')],
  ['T-prop-done', 'AgentThinking labels.titleDone → 完成後的標題', (o) => has(o['thinking-prop-off'], T_PROP.titleDone) && !has(o['thinking-prop-off'], '思考過程')],
  ['T-i18n-thinking', 'I18nProvider agent-panel.titleThinking → 進行中的標題', (o) => has(o['thinking-i18n-on'], T_I18N.titleThinking)],
  ['T-i18n-done', 'I18nProvider agent-panel.titleDone → 完成後的標題', (o) => has(o['thinking-i18n-off'], T_I18N.titleDone)],
  ['T-prop-over-i18n', 'AgentThinking 兩層都給 → labels prop 勝過 I18nProvider', (o) => has(o['thinking-both-on'], T_PROP.titleThinking) && !has(o['thinking-both-on'], T_I18N.titleThinking)],
  ['T-defaults', 'AgentThinking 都不給 → 預設「思考中」/「思考過程」', (o) => has(o['thinking-default-on'], '思考中') && has(o['thinking-default-off'], '思考過程')],
  // ── (I) I18nProvider 巢狀合併(H23;lib/i18n/README.md「巢狀 provider 會合併」)──
  ['I-nest-other-key', 'I18nProvider 巢狀:內層只寫別的 componentKey → 外層的 agent-panel 字照樣換上(不退回預設中文)', (o) => has(o['thinking-nest-other-key'], T_I18N.titleThinking) && !has(o['thinking-nest-other-key'], '思考中')],
  ['I-nest-same-key', 'I18nProvider 巢狀:同一個 componentKey 兩層都寫 → 內層那一組為準(整組:內層換的字換上、內層沒寫的 titleDone 回 DS 預設,不沿用外層)', (o) => {
    const s = o['thinking-nest-same-key']
    return has(s, T_NEST_INNER) && !has(s, T_I18N.titleThinking) && has(s, '思考過程') && !has(s, T_I18N.titleDone)
  }],
  // ── (D) AgentDecisionCard:I18nProvider 那一層(第一次渲染看得到的 9 個鍵)──
  ['D-i18n-cancel', 'I18nProvider agent-panel.decisionCancel → 標題列 × 的讀屏名稱', (o) => hasAttr(o['decision-i18n-steps'], 'aria-label', D_I18N.cancel)],
  ['D-i18n-next', 'I18nProvider agent-panel.decisionNext → footer 推進鈕', (o) => has(o['decision-i18n-steps'], D_I18N.next)],
  ['D-i18n-submit', 'I18nProvider agent-panel.decisionSubmit → 單題卡 footer 送出鈕', (o) => has(o['decision-i18n-single'], D_I18N.submit)],
  ['D-i18n-clear', 'I18nProvider agent-panel.decisionClearSelection → footer 左側清除鈕', (o) => has(o['decision-i18n-steps'], D_I18N.clearSelection)],
  ['D-i18n-other', 'I18nProvider agent-panel.decisionOther → 附加的「其他」選項', (o) => has(o['decision-i18n-steps'], D_I18N.other)],
  ['D-i18n-other-placeholder', 'I18nProvider agent-panel.decisionOtherPlaceholder → 其他輸入格的 placeholder', (o) => hasAttr(o['decision-i18n-steps'], 'placeholder', D_I18N.otherPlaceholder)],
  ['D-i18n-other-aria', 'I18nProvider agent-panel.decisionOtherAriaLabel → 其他輸入格的讀屏名稱', (o) => hasAttr(o['decision-i18n-steps'], 'aria-label', D_I18N.otherAriaLabel)],
  ['D-i18n-recommended', 'I18nProvider agent-panel.decisionRecommendedSuffix → 預選項 label 後的標記', (o) => has(o['decision-i18n-steps'], `${Q_STEPS[0].options[0].label}${D_I18N.recommendedSuffix}`)],
  ['D-i18n-optional', 'I18nProvider agent-panel.decisionOptionalSuffix → 選填題題目後的標記', (o) => has(o['decision-i18n-steps'], `${Q_STEPS[0].label}${D_I18N.optionalSuffix}`)],
  // ── (D) labels prop 照舊相容、兩層的先後 ──
  ['D-prop', 'AgentDecisionCard labels prop(沒包 provider)照舊換字', (o) => hasAttr(o['decision-prop'], 'aria-label', D_PROP.cancel) && has(o['decision-prop'], D_PROP.next)],
  ['D-prop-over-i18n', 'AgentDecisionCard 兩層都給 → prop 的鍵勝過 I18nProvider,prop 沒給的鍵照 I18nProvider', (o) => hasAttr(o['decision-both'], 'aria-label', D_PROP.cancel) && has(o['decision-both'], D_PROP.next)
    && !hasAttr(o['decision-both'], 'aria-label', D_I18N.cancel) && !has(o['decision-both'], D_I18N.next) && has(o['decision-both'], D_I18N.other)],
  ['D-defaults', 'AgentDecisionCard 都不給 → 預設中文(取消 / 下一題 / 送出 / 清除選取 / 其他 / 輸入其他選項 / 其他(自由輸入)/(建議)/(選填))', (o) => {
    const s = o['decision-default-steps']
    return hasAttr(s, 'aria-label', '取消') && has(s, '下一題') && has(o['decision-default-single'], '送出') && has(s, '清除選取') && has(s, '其他')
      && hasAttr(s, 'placeholder', '輸入其他選項') && hasAttr(s, 'aria-label', '其他(自由輸入)') && has(s, `${Q_STEPS[0].options[0].label}(建議)`) && has(s, `${Q_STEPS[0].label}(選填)`)
  }],
  // ── (D) 要按過才出現的 4 個鍵:瀏覽器裡真的按(見檔頭)──
  ['D-i18n-previous', 'I18nProvider agent-panel.decisionPrevious → 第二題 footer 的上一題鈕', (o) => o.ui['i18n-steps'].previous === D_I18N.previous],
  ['D-i18n-error-multi', 'I18nProvider agent-panel.decisionErrorMulti → 複選一項都沒勾就送出的錯誤訊息(role="alert")', (o) => o.ui['i18n-steps'].error === D_I18N.errorMulti],
  ['D-i18n-error-single', 'I18nProvider agent-panel.decisionErrorSingle → 不預選單選沒選就送出的錯誤訊息', (o) => o.ui['i18n-nodefault'].error === D_I18N.errorSingle],
  ['D-i18n-error-other', 'I18nProvider agent-panel.decisionErrorOther → 選了「其他」沒打字就送出的錯誤訊息', (o) => o.ui['i18n-other'].error === D_I18N.errorOther],
  ['D-state-defaults', 'AgentDecisionCard 都不給 → 按過之後是預設中文(上一題 / 請至少選擇一個選項 / 請選擇一個選項 / 請輸入其他選項)', (o) =>
    o.ui['default-steps'].previous === '上一題' && o.ui['default-steps'].error === '請至少選擇一個選項'
      && o.ui['default-nodefault'].error === '請選擇一個選項' && o.ui['default-other'].error === '請輸入其他選項'],
  // ── (TB) Tabs 溢出工具鈕(瀏覽器;見 OV_PROBE)──
  ['TB-prop-arrows', 'TabsList labels.scrollLeft / scrollRight → 捲動模式左右箭頭的讀屏名稱', (o) => o.ov['tabs-prop-scroll'].left === OV_TABS_PROP.scrollLeft && o.ov['tabs-prop-scroll'].right === OV_TABS_PROP.scrollRight],
  ['TB-prop-menu', 'TabsList labels.overflowMenu(count) → ⌄ 的讀屏名稱(帶分頁數)', (o) => o.ov['tabs-prop-menu'].menu === `Tab menu (${OV_COUNT})`],
  ['TB-i18n-menu', 'I18nProvider tabs.overflowMenu 給函式 → ⌄ 的讀屏名稱(帶分頁數;修前 I18nProvider 只收字串)', (o) => o.ov['tabs-i18n-menu'].menu === `More tabs (${OV_COUNT})`],
  ['TB-i18n-arrows', 'I18nProvider tabs.scrollLeft / scrollRight → 左右箭頭', (o) => o.ov['tabs-i18n-scroll'].left === OV_TABS_I18N.scrollLeft && o.ov['tabs-i18n-scroll'].right === OV_TABS_I18N.scrollRight],
  ['TB-prop-over-i18n', 'TabsList 兩層都給 → labels prop 勝過 I18nProvider', (o) => o.ov['tabs-both-scroll'].left === OV_TABS_PROP.scrollLeft && o.ov['tabs-both-scroll'].right === OV_TABS_PROP.scrollRight],
  ['TB-defaults', 'TabsList 都不給 → 預設「向左捲動」「向右捲動」「頁籤選單(共 N 個)」(= 2026-11-29 前寫死的字)', (o) =>
    o.ov['tabs-default-scroll'].left === '向左捲動' && o.ov['tabs-default-scroll'].right === '向右捲動' && o.ov['tabs-default-menu'].menu === `頁籤選單(共 ${OV_COUNT} 個)`],
  // ── (BV) Checkbox / Switch 檢視態讀屏字 ──
  ['BV-defaults', 'Checkbox / Switch 檢視態不給字 → 預設「是」「否」', (o) => attrs(o['bv-default'], 'aria-label').join('|') === '是|否|是|否'],
  ['BV-i18n-checkbox', 'I18nProvider boolean-value.true / .false → Checkbox 檢視態讀屏字', (o) => attrs(o['bv-i18n-checkbox'], 'aria-label').join('|') === 'Yes|No'],
  ['BV-i18n-switch', 'I18nProvider boolean-value.true / .false → Switch 檢視態讀屏字', (o) => attrs(o['bv-i18n-switch'], 'aria-label').join('|') === 'Yes|No'],
  ['BV-prop-over-i18n', 'Checkbox 檢視態使用端給 aria-label → 勝過 I18nProvider', (o) => attrs(o['bv-prop'], 'aria-label').join('|') === 'Published|Published'],
  // ── (DR) DataTable 格內控件依列給讀屏名稱 ──
  ['DR-row-names', 'DataTable meta.ariaLabel 是函式 → 每一列的勾選框各自的名字', (o) => hasAttr(o['dr-table'], 'aria-label', 'Summary: visible on create page') && !attrs(o['dr-table'], 'aria-label').includes('Visible on create page')],
  ['DR-col-default', 'DataTable 沒給 meta.ariaLabel → 勾選框名字 = 欄標題(每列都是)', (o) => attrs(o['dr-table'], 'aria-label').filter((v) => v === 'Visible on edit page').length === 3],
  ['DR-col-string', 'DataTable meta.ariaLabel 是字串 → 整欄同一個名字(開關)', (o) => attrs(o['dr-table'], 'aria-label').filter((v) => v === 'Lock field').length === 3],
  ['DR-readonly-i18n', 'DataTable 唯讀布林格(被鎖住的那一列)→ 讀屏字走 boolean-value(不寫死「否」)', (o) => hasAttr(o['dr-table'], 'aria-label', 'No') && !attrs(o['dr-table'], 'aria-label').includes('否')],
  // ── (HN) DataTable 欄的名字(BL-150)──
  ['HN-menu', 'DataTable 欄標題是函式、給了 meta.headerName → ⌄ 欄位選單的讀屏名念 headerName(不念欄 id)', (o) => hasAttr(o['hn-table'], 'aria-label', `${HN_NAME} 欄位選單`) && !hasAttr(o['hn-table'], 'aria-label', 'role-rl-admin 欄位選單')],
  ['HN-resize', 'DataTable 欄標題是函式、給了 meta.headerName → 欄寬把手念「調整 {headerName} 欄寬」(DS 預設句)', (o) => hasAttr(o['hn-table'], 'aria-label', `調整 ${HN_NAME} 欄寬`) && !hasAttr(o['hn-table'], 'aria-label', '調整 role-rl-admin 欄寬')],
  ['HN-cell-default', 'DataTable 欄標題是函式、給了 meta.headerName、沒給 ariaLabel → 格內勾選框的名字 = headerName(每列都是)', (o) => attrs(o['hn-table'], 'aria-label').filter((v) => v === HN_NAME).length === 2 && !hasAttr(o['hn-table'], 'aria-label', 'role-rl-admin')],
  ['HN-fallback-id', 'DataTable 欄標題是函式、沒給 headerName → ⌄ / 欄寬把手 / 勾選框退回欄 id(修前行為)', (o) => hasAttr(o['hn-table'], 'aria-label', 'role-rl-viewer 欄位選單') && hasAttr(o['hn-table'], 'aria-label', '調整 role-rl-viewer 欄寬')
    && attrs(o['hn-table'], 'aria-label').filter((v) => v === 'role-rl-viewer').length === 2],
  ['HN-string-header', 'DataTable 字串欄標題(沒給 headerName)→ ⌄ 與欄寬把手照舊念標題', (o) => hasAttr(o['hn-table'], 'aria-label', '成員 欄位選單') && hasAttr(o['hn-table'], 'aria-label', '調整 成員 欄寬')],
  ['HN-resize-i18n', 'I18nProvider data-table.columnResizeHandle 給函式 → 欄寬把手的讀屏名換字(修前寫死)', (o) => hasAttr(o['hn-i18n'], 'aria-label', 'Resize 成員 column') && !hasAttr(o['hn-i18n'], 'aria-label', '調整 成員 欄寬')],
  ['HN-resize-prop-over-i18n', 'DataTable labels.columnResizeHandle 勝過 I18nProvider', (o) => hasAttr(o['hn-both'], 'aria-label', 'Width of 成員') && !hasAttr(o['hn-both'], 'aria-label', 'Resize 成員 column')],
  ['HN-sort-announce', '排序播報的欄名取自 columnAccessibleName(與 ⌄、欄寬把手同一支;播報要點過表頭才發 → 靜態比對 data-table.tsx)', (o) => HN_SORT_ANNOUNCE.test(o.src.dataTable)],
  // ── (I87) BL-087:DataTable / TreeView / 兩個表格面板其餘的字 ──
  ['I87-dt-select-row', 'I18nProvider data-table.selectRow → 沒傳 getRowAriaLabel 時列勾選框的讀屏名', (o) => attrs(o['i87-select-i18n'], 'aria-label').filter((v) => v === I87_DT.selectRow).length === 2 && !attrs(o['i87-select-i18n'], 'aria-label').includes('選取此列')],
  ['I87-dt-empty', 'I18nProvider data-table.emptyState → 沒有資料時 Empty 的說明字', (o) => has(o['i87-empty-i18n'], I87_DT.emptyState) && !has(o['i87-empty-i18n'], '沒有資料')],
  ['I87-dt-scroll-region', 'I18nProvider data-table.scrollRegion → 唯讀表格捲動區(rowgroup)的讀屏名', (o) => hasAttr(o['i87-table-i18n'], 'aria-label', I87_DT.scrollRegion) && !hasAttr(o['i87-table-i18n'], 'aria-label', '表格內容,可捲動')],
  ['I87-dt-edit-cell', 'I18nProvider data-table.editCell 給函式 → 可開啟的文字欄鉛筆的讀屏名(格子經 DataTableCellLabelsContext 拿到)', (o) => hasAttr(o['i87-table-i18n'], 'aria-label', 'Edit Task') && !hasAttr(o['i87-table-i18n'], 'aria-label', '編輯Task')],
  ['I87-tree-expand', 'I18nProvider tree-view.expand → 收合中的資料夾展開鈕讀屏名', (o) => hasAttr(o['i87-tree-i18n'], 'aria-label', I87_TV.expand) && !hasAttr(o['i87-tree-i18n'], 'aria-label', '展開')],
  ['I87-sort-panel', 'I18nProvider data-table-sort-manager → 排序面板的標題與「加排序」', (o) => has(o['i87-sort-i18n'], I87_SORT.title) && has(o['i87-sort-i18n'], I87_SORT.addSort) && !has(o['i87-sort-i18n'], '加排序')],
  ['I87-vis-panel', 'I18nProvider data-table-column-visibility-panel → 欄位顯示面板的標題與搜尋框 placeholder', (o) => has(o['i87-vis-i18n'], I87_VIS.title) && hasAttr(o['i87-vis-i18n'], 'placeholder', I87_VIS.searchPlaceholder) && !has(o['i87-vis-i18n'], '欄位顯示')],
  ['I87-defaults', '都不給 → 預設中文(選取此列 / 沒有資料 / 表格內容,可捲動 / 編輯{欄名} / 展開 / 排序面板「加排序」/ 欄位顯示面板「欄位顯示」)= 修前寫死的字', (o) =>
    hasAttr(o['i87-select-default'], 'aria-label', '選取此列') && has(o['i87-empty-default'], '沒有資料') && hasAttr(o['i87-table-default'], 'aria-label', '表格內容,可捲動')
      && hasAttr(o['i87-table-default'], 'aria-label', '編輯Task') && hasAttr(o['i87-tree-default'], 'aria-label', '展開') && has(o['i87-sort-default'], '加排序') && has(o['i87-vis-default'], '欄位顯示')],
  ['HN-panel-label','篩選 / 排序面板的欄名(getColumnLabel)只呼叫 resolveColumnName(同一支,不是平行實作;靜態比對 lib/column-meta.ts)', (o) => HN_PANEL_LABEL.test(o.src.columnMeta)],
  // ── (CH) ChipGroup 溢出工具鈕 ──
  ['CH-prop-arrows', 'ChipGroup labels.scrollLeft / scrollRight → 捲動模式左右箭頭的讀屏名稱', (o) => o.ov['chip-prop-scroll'].left === OV_CHIP_PROP.scrollLeft && o.ov['chip-prop-scroll'].right === OV_CHIP_PROP.scrollRight],
  ['CH-prop-menu', 'ChipGroup labels.overflowMenu(count) → ⌄ 的讀屏名稱', (o) => o.ov['chip-prop-menu'].menu === `Filter menu (${OV_COUNT})`],
  ['CH-i18n-arrows', 'I18nProvider chip.scrollLeft / scrollRight → 左右箭頭', (o) => o.ov['chip-i18n-scroll'].left === OV_CHIP_I18N.scrollLeft && o.ov['chip-i18n-scroll'].right === OV_CHIP_I18N.scrollRight],
  ['CH-prop-over-i18n', 'ChipGroup 兩層都給 → labels prop 勝過 I18nProvider', (o) => o.ov['chip-both-scroll'].left === OV_CHIP_PROP.scrollLeft && o.ov['chip-both-scroll'].right === OV_CHIP_PROP.scrollRight],
  ['CH-defaults', 'ChipGroup 都不給 → 預設「向左捲動」「向右捲動」「選項選單(共 N 個)」', (o) =>
    o.ov['chip-default-scroll'].left === '向左捲動' && o.ov['chip-default-scroll'].right === '向右捲動' && o.ov['chip-default-menu'].menu === `選項選單(共 ${OV_COUNT} 個)`],
]
const ROW_IDS = ROWS.map(([id]) => id)

const MUTANTS = [
  { id: 'pagination-labels-ignored', what: 'Pagination 不理 labels(= 2026-11-26 前兩段字寫死)', file: PAGINATION,
    expectRed: ['P-range', 'P-size', 'DT-range', 'DT-size', 'F-prop-over-i18n'],
    apply: (src) => replaceOnce(src, /resolveI18nLabels\(t, 'pagination', DEFAULT_PAGINATION_LABELS, labelsOverride\)/, "resolveI18nLabels(t, 'pagination', DEFAULT_PAGINATION_LABELS, undefined)") },
  { id: 'pagination-no-i18n', what: 'Pagination 帶參數的兩段字不讀 I18nProvider(= 2026-12-01 前:只經 labels prop)', file: PAGINATION,
    expectRed: ['F-i18n-fn', 'F-nest-fn'],
    apply: (src) => replaceOnce(src, /resolveI18nLabels\(t, 'pagination', DEFAULT_PAGINATION_LABELS, labelsOverride\)/, '({ ...DEFAULT_PAGINATION_LABELS, ...labelsOverride })') },
  { id: 'i18n-fn-dropped', what: 'I18nProvider 只收字串、函式值一律丟掉(= 2026-12-01 前)', file: I18N_CTX,
    expectRed: ['F-i18n-fn', 'F-nest-fn', 'TB-i18n-menu', 'HN-resize-i18n', 'I87-dt-edit-cell'],
    apply: (src) => replaceOnce(src, /if \(value === undefined\) return fallback/, "if (value === undefined || typeof value === 'function') return fallback") },
  { id: 'i18n-no-type-guard', what: 'I18nProvider 不檢查型別:該給函式卻給字串也照用(元件呼叫字串 → 例外)', file: I18N_CTX,
    expectRed: ['F-type-mismatch'],
    apply: (src) => replaceOnce(src, /if \(typeof value !== typeof fallback\) \{/, 'if (false) {') },
  { id: 'resolver-i18n-wins', what: '共用解析(resolveI18nLabels)先後顛倒:I18nProvider 勝過 labels prop', file: I18N_CTX,
    expectRed: ['F-prop-over-i18n', 'D-prop-over-i18n', 'TB-prop-over-i18n', 'CH-prop-over-i18n', 'HN-resize-prop-over-i18n'],
    apply: (src) => replaceOnce(src, /own !== undefined \? own : t\(componentKey, i18nKey, defaults\[key\] as unknown as string\)/, 't(componentKey, i18nKey, (own !== undefined ? own : defaults[key]) as unknown as string)') },
  { id: 'pagination-range-args', what: 'Pagination range 第三個參數傳錯(傳成這一頁最後一筆)', file: PAGINATION,
    expectRed: ['P-range', 'P-defaults', 'DT-range', 'DT-defaults', 'F-i18n-fn', 'F-prop-over-i18n', 'F-type-mismatch', 'F-nest-fn'],
    apply: (src) => replaceOnce(src, /labels\.range\(rangeStart, rangeEnd, total\)/, 'labels.range(rangeStart, rangeEnd, rangeEnd)') },
  { id: 'datatable-not-forwarded', what: 'DataTable 不轉發 pagination 的 labels / prevAriaLabel / nextAriaLabel(= 2026-11-26 前)', file: DATA_TABLE,
    expectRed: ['DT-range', 'DT-size', 'DT-prev', 'DT-next'],
    apply: (src) => replaceOnce(src, /\s+labels=\{paginationOpts\?\.labels\}\s+prevAriaLabel=\{paginationOpts\?\.prevAriaLabel\}\s+nextAriaLabel=\{paginationOpts\?\.nextAriaLabel\}/, '') },
  { id: 'thinking-hardcoded', what: 'AgentThinking 標題寫死(= 2026-11-26 前)', file: AGENT,
    expectRed: ['T-prop-thinking', 'T-prop-done', 'T-i18n-thinking', 'T-i18n-done', 'T-prop-over-i18n', 'I-nest-other-key', 'I-nest-same-key'],
    apply: (src) => replaceOnce(src, /\{thinking \? titleThinking : titleDone\}/, "{thinking ? '思考中' : '思考過程'}") },
  { id: 'thinking-no-i18n', what: 'AgentThinking 只接 labels prop、不讀 I18nProvider', file: AGENT,
    expectRed: ['T-i18n-thinking', 'T-i18n-done', 'I-nest-other-key', 'I-nest-same-key'],
    apply: (src) => replaceOnce(replaceOnce(src, /t\('agent-panel', 'titleThinking', DEFAULT_THINKING_LABELS\.titleThinking\)/, 'DEFAULT_THINKING_LABELS.titleThinking'),
      /t\('agent-panel', 'titleDone', DEFAULT_THINKING_LABELS\.titleDone\)/, 'DEFAULT_THINKING_LABELS.titleDone') },
  { id: 'thinking-i18n-wins', what: 'AgentThinking 先後顛倒:I18nProvider 勝過 labels prop', file: AGENT,
    expectRed: ['T-prop-over-i18n'],
    apply: (src) => replaceOnce(src, /labelsOverride\?\.titleThinking \?\? t\('agent-panel', 'titleThinking', DEFAULT_THINKING_LABELS\.titleThinking\)/,
      "t('agent-panel', 'titleThinking', labelsOverride?.titleThinking ?? DEFAULT_THINKING_LABELS.titleThinking)") },
  { id: 'thinking-swapped', what: 'AgentThinking 兩種狀態的字對調', file: AGENT,
    expectRed: ['T-prop-thinking', 'T-prop-done', 'T-i18n-thinking', 'T-i18n-done', 'T-prop-over-i18n', 'T-defaults', 'I-nest-other-key'],
    apply: (src) => replaceOnce(src, /\{thinking \? titleThinking : titleDone\}/, '{thinking ? titleDone : titleThinking}') },
  { id: 'i18n-no-merge', what: 'I18nProvider 不讀外層、內層整份取代(= 2026-11-27 前)', file: I18N_CTX,
    expectRed: ['I-nest-other-key', 'F-nest-fn'],
    apply: (src) => replaceOnce(src, /outer \? \{ \.\.\.outer, \.\.\.labels \} : labels/, 'labels') },
  { id: 'i18n-outer-wins', what: 'I18nProvider 巢狀時先後顛倒:外層同一個 componentKey 勝過內層', file: I18N_CTX,
    expectRed: ['I-nest-same-key'],
    apply: (src) => replaceOnce(src, /outer \? \{ \.\.\.outer, \.\.\.labels \} : labels/, 'outer ? { ...labels, ...outer } : labels') },
  { id: 'decision-no-i18n', what: 'AgentDecisionCard 不讀 I18nProvider(= 2026-11-26 前只吃 labels prop)', file: AGENT,
    expectRed: ['D-i18n-cancel', 'D-i18n-next', 'D-i18n-submit', 'D-i18n-clear', 'D-i18n-other', 'D-i18n-other-placeholder', 'D-i18n-other-aria', 'D-i18n-recommended', 'D-i18n-optional', 'D-prop-over-i18n',
      'D-i18n-previous', 'D-i18n-error-multi', 'D-i18n-error-single', 'D-i18n-error-other'],
    apply: (src) => replaceOnce(src, /resolveI18nLabels\(t, 'agent-panel', DEFAULT_DECISION_LABELS, override, \{ keyPrefix: 'decision' \}\)/, '({ ...DEFAULT_DECISION_LABELS, ...override })') },
  { id: 'decision-unprefixed-key', what: '決策卡讀 I18nProvider 時用沒有 decision 前綴的鍵(會跟面板其他零件撞名;鍵名契約錯)', file: AGENT,
    expectRed: ['D-i18n-cancel', 'D-i18n-next', 'D-i18n-submit', 'D-i18n-clear', 'D-i18n-other', 'D-i18n-other-placeholder', 'D-i18n-other-aria', 'D-i18n-recommended', 'D-i18n-optional', 'D-prop-over-i18n',
      'D-i18n-previous', 'D-i18n-error-multi', 'D-i18n-error-single', 'D-i18n-error-other'],
    apply: (src) => replaceOnce(src, /DEFAULT_DECISION_LABELS, override, \{ keyPrefix: 'decision' \}\)/, 'DEFAULT_DECISION_LABELS, override)') },
  { id: 'decision-prop-ignored', what: 'AgentDecisionCard 補了 I18nProvider 卻丟掉原本的 labels prop(不相容)', file: AGENT,
    expectRed: ['D-prop', 'D-prop-over-i18n'],
    apply: (src) => replaceOnce(src, /DEFAULT_DECISION_LABELS, override, \{ keyPrefix: 'decision' \}\)/, "DEFAULT_DECISION_LABELS, undefined, { keyPrefix: 'decision' })") },
  { id: 'decision-cancel-wrong-key', what: '決策卡 × 的讀屏名稱讀錯鍵(讀成送出;鍵都有接、字放錯位置)', file: AGENT,
    expectRed: ['D-i18n-cancel', 'D-prop', 'D-prop-over-i18n', 'D-defaults'],
    apply: (src) => replaceOnce(src, /aria-label=\{labels\.cancel\}/, 'aria-label={labels.submit}') },
  { id: 'decision-previous-bypass', what: '決策卡「上一題」繞過解析後的 labels、直接讀預設常數(換字管道對它無效)', file: AGENT,
    expectRed: ['D-i18n-previous'],
    apply: (src) => replaceOnce(src, /\{labels\.previous\}/, '{DEFAULT_DECISION_LABELS.previous}') },
  { id: 'decision-error-other-bypass', what: '決策卡「其他」空白的錯誤訊息繞過解析後的 labels、直接讀預設常數', file: AGENT,
    expectRed: ['D-i18n-error-other'],
    apply: (src) => replaceOnce(src, /errorKind === 'other' \? labels\.errorOther/, "errorKind === 'other' ? DEFAULT_DECISION_LABELS.errorOther") },
  { id: 'decision-error-kinds-swapped', what: '決策卡單選 / 複選沒選的兩句錯誤訊息對調(鍵都有接、字放錯情況)', file: AGENT,
    expectRed: ['D-i18n-error-multi', 'D-i18n-error-single', 'D-state-defaults'],
    apply: (src) => replaceOnce(src, /\(multi \? labels\.errorMulti : labels\.errorSingle\)/, '(multi ? labels.errorSingle : labels.errorMulti)') },
  // ── (TB / CH)溢出工具鈕:修前寫法(箭頭吃 OverflowScrollArrow 自己的預設、⌄ 寫死)與管道上的各種斷法 ──
  { id: 'overflow-no-i18n', what: '溢出工具鈕的解析不讀 I18nProvider(只有 prop → 預設)', file: HOVERFLOW,
    expectRed: ['TB-i18n-arrows', 'CH-i18n-arrows', 'TB-i18n-menu'],
    apply: (src) => replaceOnce(src, /return useI18nLabels\(componentKey, defaults, overrides\)/, 'return { ...defaults, ...overrides }') },
  { id: 'overflow-default-changed', what: '左右箭頭的 DS 預設字被改掉(預設必須 = 2026-11-29 前寫死的字)', file: HOVERFLOW,
    expectRed: ['TB-defaults', 'CH-defaults'],
    apply: (src) => replaceOnce(src, /scrollLeft: '向左捲動'/, "scrollLeft: 'Scroll left'") },
  { id: 'tabs-labels-ignored', what: 'TabsList 不理 labels prop', file: TABS,
    expectRed: ['TB-prop-arrows', 'TB-prop-menu', 'TB-prop-over-i18n'],
    apply: (src) => replaceOnce(src, /useHorizontalOverflowLabels\('tabs', TABS_LIST_DEFAULT_LABELS, labelsProp\)/, "useHorizontalOverflowLabels('tabs', TABS_LIST_DEFAULT_LABELS, undefined)") },
  { id: 'tabs-wrong-key', what: 'TabsList 讀 I18nProvider 用錯 componentKey(鍵名契約錯)', file: TABS,
    expectRed: ['TB-i18n-arrows', 'TB-i18n-menu'],
    apply: (src) => replaceOnce(src, /useHorizontalOverflowLabels\('tabs',/, "useHorizontalOverflowLabels('tab',") },
  { id: 'tabs-arrows-hardcoded', what: 'TabsList 捲動箭頭不傳解析後的字(= 2026-11-29 前吃 OverflowScrollArrow 自己的預設)', file: TABS,
    expectRed: ['TB-prop-arrows', 'TB-i18n-arrows', 'TB-prop-over-i18n'],
    apply: (src) => replaceOnce(replaceOnce(src, / aria-label=\{labels\.scrollLeft\}/, ''), / aria-label=\{labels\.scrollRight\}/, '') },
  { id: 'tabs-menu-hardcoded', what: 'Tabs ⌄ 的讀屏名稱寫死(= 2026-11-29 前)', file: TABS,
    expectRed: ['TB-prop-menu', 'TB-i18n-menu'],
    apply: (src) => replaceOnce(src, /label=\{labels\.overflowMenu\(items\.length\)\}/, 'label={`頁籤選單(共 ${items.length} 個)`}') },
  { id: 'chip-labels-ignored', what: 'ChipGroup 不理 labels prop', file: CHIP,
    expectRed: ['CH-prop-arrows', 'CH-prop-menu', 'CH-prop-over-i18n'],
    apply: (src) => replaceOnce(src, /useHorizontalOverflowLabels\('chip', CHIP_GROUP_DEFAULT_LABELS, labelsProp\)/, "useHorizontalOverflowLabels('chip', CHIP_GROUP_DEFAULT_LABELS, undefined)") },
  { id: 'chip-arrows-hardcoded', what: 'ChipGroup 捲動箭頭不傳解析後的字(= 2026-11-29 前)', file: CHIP,
    expectRed: ['CH-prop-arrows', 'CH-i18n-arrows', 'CH-prop-over-i18n'],
    apply: (src) => replaceOnce(replaceOnce(src, / aria-label=\{labels\.scrollLeft\}/, ''), / aria-label=\{labels\.scrollRight\}/, '') },
  { id: 'boolean-value-hardcoded', what: '布林讀屏字寫死中文、不讀 I18nProvider(= 2026-11-29 前)', file: BOOLEAN_VALUE,
    expectRed: ['BV-i18n-checkbox', 'BV-i18n-switch', 'DR-readonly-i18n'],
    apply: (src) => replaceOnce(replaceOnce(src, /t\('boolean-value', 'true', '是'\)/, "'是'"), /t\('boolean-value', 'false', '否'\)/, "'否'") },
  { id: 'boolean-value-default-wrong', what: '布林讀屏字的 DS 預設對調(是 ↔ 否)', file: BOOLEAN_VALUE,
    expectRed: ['BV-defaults'],
    apply: (src) => replaceOnce(replaceOnce(src, /t\('boolean-value', 'true', '是'\)/, "t('boolean-value', 'true', '否')"), /t\('boolean-value', 'false', '否'\)/, "t('boolean-value', 'false', '是')") },
  { id: 'checkbox-view-hardcoded', what: 'Checkbox 檢視態不用共用讀屏字、自己寫死(= 2026-11-29 前)', file: CHECKBOX,
    expectRed: ['BV-i18n-checkbox', 'DR-readonly-i18n'],
    apply: (src) => replaceOnce(src, /\?\? booleanValueLabel\(isChecked\)/, "?? (isChecked ? '是' : '否')") },
  { id: 'checkbox-view-ignores-prop', what: 'Checkbox 檢視態不理使用端的 aria-label', file: CHECKBOX,
    expectRed: ['BV-prop-over-i18n'],
    apply: (src) => replaceOnce(src, /\(restDomProps as \{ 'aria-label'\?: string \}\)\['aria-label'\] \?\? booleanValueLabel\(isChecked\)/, 'booleanValueLabel(isChecked)') },
  { id: 'switch-view-hardcoded', what: 'Switch 檢視態不用共用讀屏字、自己寫死(= 2026-11-29 前)', file: SWITCH,
    expectRed: ['BV-i18n-switch'],
    apply: (src) => replaceOnce(src, /\?\? booleanValueLabel\(isChecked\)/, "?? (isChecked ? '是' : '否')") },
  { id: 'datatable-row-label-ignored', what: 'DataTable 不理函式形式的 meta.ariaLabel(= 2026-11-29 前:格內控件只有欄名)', file: DATA_TABLE,
    expectRed: ['DR-row-names'],
    apply: (src) => replaceOnce(src, /typeof label === 'function' \? label\(row\) : /, '') },
  { id: 'datatable-string-label-ignored', what: 'DataTable 不理字串形式的 meta.ariaLabel', file: DATA_TABLE,
    expectRed: ['DR-col-string'],
    apply: (src) => replaceOnce(src, /typeof label === 'string' && label !== '' \? label\s*: /, '') },
  { id: 'datatable-col-name-dropped', what: 'DataTable 沒給 meta.ariaLabel 時不再用欄名(格內控件沒有名字)', file: DATA_TABLE,
    // 鉛筆的讀屏名 = editCell(這一格的名字),名字沒了 I87 兩格也跟著紅
    expectRed: ['DR-col-default', 'HN-cell-default', 'HN-fallback-id', 'I87-dt-edit-cell', 'I87-defaults'],
    apply: (src) => replaceOnce(src, /: columnAccessibleName\(column\)\n\}/, ": ''\n}") },
  { id: 'column-name-ignores-header-name', what: '欄名不讀 meta.headerName(= 2026-12-01 前:非字串標題一律念欄 id)', file: COLUMN_META,
    expectRed: ['HN-menu', 'HN-resize', 'HN-cell-default'],
    apply: (src) => replaceOnce(src, /if \(typeof headerName === 'string' && headerName !== ''\) return headerName\n/, '') },
  { id: 'column-name-no-id-fallback', what: '非字串標題、沒給 headerName 時不退回欄 id(念空字串)', file: COLUMN_META,
    expectRed: ['HN-fallback-id'],
    apply: (src) => replaceOnce(src, /return typeof header === 'string' \? header : fallbackId/, "return typeof header === 'string' ? header : ''") },
  { id: 'column-name-ignores-string-header', what: '欄名只認 headerName、字串標題被丟掉(念欄 id)', file: COLUMN_META,
    expectRed: ['HN-string-header', 'HN-resize-i18n', 'HN-resize-prop-over-i18n', 'DR-col-default', 'I87-dt-edit-cell', 'I87-defaults'],
    apply: (src) => replaceOnce(src, /return typeof header === 'string' \? header : fallbackId/, 'return fallbackId') },
  { id: 'column-label-parallel', what: '面板的 getColumnLabel 另寫一份(= 2026-12-01 前:字串標題或 id,不讀 headerName)', file: COLUMN_META,
    expectRed: ['HN-panel-label'],
    apply: (src) => replaceOnce(src, /return resolveColumnName\(getColumnHeader\(col\), getColumnMeta\(col\), fallbackId \?\? getColumnId\(col\) \?\? ''\)/,
      "const header = getColumnHeader(col)\n  return typeof header === 'string' ? header : fallbackId ?? getColumnId(col) ?? ''") },
  { id: 'datatable-resize-label-hardcoded', what: 'DataTable 欄寬把手的讀屏名寫死(= 2026-12-01 前)', file: DATA_TABLE,
    expectRed: ['HN-resize-i18n', 'HN-resize-prop-over-i18n'],
    apply: (src) => replaceOnce(src, /ariaLabel=\{tableLabels\.columnResizeHandle\(columnAccessibleName\(header\.column\)\)\}/, 'ariaLabel={`調整 ${columnAccessibleName(header.column)} 欄寬`}') },
  // ── (I87) BL-087:每個突變 = 修前寫死的那一處(或沒把字交出去),剛好紅它那一格 ──
  { id: 'datatable-select-row-hardcoded', what: 'DataTable 列勾選框的 fallback 讀屏名寫死(= 2026-12-01 前)', file: DATA_TABLE,
    expectRed: ['I87-dt-select-row'],
    apply: (src) => replaceOnce(src, /getRowAriaLabel\?\.\(rowOriginal\) \?\? tableLabels\.selectRow/, "getRowAriaLabel?.(rowOriginal) ?? '選取此列'") },
  { id: 'datatable-empty-hardcoded', what: 'DataTable 預設空狀態寫死(= 2026-12-01 前)', file: DATA_TABLE,
    expectRed: ['I87-dt-empty'],
    apply: (src) => replaceOnce(src, /: tableLabels\.emptyState\}/, ": '沒有資料'}") },
  { id: 'datatable-scroll-region-hardcoded', what: 'DataTable 捲動區讀屏名寫死(= 2026-12-01 前)', file: DATA_TABLE,
    expectRed: ['I87-dt-scroll-region'],
    // 2026-12-17:單盒結構(BL-011)後讀屏名掛在捲動區停點上,寫法是 `aria-label={tableLabels.scrollRegion}`(原本是捲動盒上的三元式);
    // 替換字串跟著改,不然這個突變打不中、selftest 以「替換沒有命中」紅(整合分支 cc2a6314b 那一輪 control-groups (b) 的紅就是它)。
    apply: (src) => replaceOnce(src, /aria-label=\{tableLabels\.scrollRegion\}/, "aria-label={'表格內容,可捲動'}") },
  { id: 'datatable-cell-labels-not-provided', what: 'DataTable 沒把解析好的字交給格子(格子永遠用預設)', file: DATA_TABLE,
    expectRed: ['I87-dt-edit-cell'],
    // 2026-12-17:「只重畫那一列」(BL-011,12fc00ae1)之後 {content} 外面多包一層 DataTableRowActionsRenderContext.Provider,
    // 原本「開標籤 + {content} + 關標籤」連在一起的錨點打不中、selftest 以「突變錨點命中 0 次」紅。改成只拿掉字的那一層:開、關標籤各換一次。
    apply: (src) => replaceOnce(replaceOnce(src, /<DataTableCellLabelsContext\.Provider value=\{tableLabels\}>/, '<>'), /<\/DataTableCellLabelsContext\.Provider>/, '</>') },
  { id: 'cell-edit-default-changed', what: '格子鉛筆讀屏名的 DS 預設改了(「編輯」不見)', file: CELL_REGISTRY,
    expectRed: ['I87-defaults'],
    apply: (src) => replaceOnce(src, /editCell: \(name\) => `編輯\$\{name\}`/, 'editCell: (name) => name') },
  { id: 'tree-expand-hardcoded', what: 'TreeView 展開鈕讀屏名寫死(= 2026-12-01 前)', file: TREE_VIEW,
    expectRed: ['I87-tree-expand'],
    apply: (src) => replaceOnce(src, /t\('tree-view', 'expand', '展開'\)/, "'展開'") },
  { id: 'sort-panel-no-i18n', what: '排序面板只合併 labels prop 與預設、不讀 I18nProvider(= 2026-12-01 前)', file: SORT_MANAGER,
    expectRed: ['I87-sort-panel'],
    apply: (src) => replaceOnce(src, /useI18nLabels\('data-table-sort-manager', DATA_TABLE_SORT_MANAGER_DEFAULT_LABELS, labelsOverride\)/, '({ ...DATA_TABLE_SORT_MANAGER_DEFAULT_LABELS, ...labelsOverride })') },
  { id: 'vis-panel-no-i18n', what: '欄位顯示面板只合併 labels prop 與預設、不讀 I18nProvider(= 2026-12-01 前)', file: VIS_PANEL,
    expectRed: ['I87-vis-panel'],
    apply: (src) => replaceOnce(src, /useI18nLabels\('data-table-column-visibility-panel', DATA_TABLE_COLUMN_VISIBILITY_PANEL_DEFAULT_LABELS, labelsOverride\)/, '({ ...DATA_TABLE_COLUMN_VISIBILITY_PANEL_DEFAULT_LABELS, ...labelsOverride })') },
  { id: 'datatable-sort-announce-uses-id',what: 'DataTable 排序播報的欄名改念欄 id(不經 columnAccessibleName)', file: DATA_TABLE,
    expectRed: ['HN-sort-announce'],
    apply: (src) => replaceOnce(src, /return column \? columnAccessibleName\(column\) : id/, 'return id') },
  { id: 'chip-menu-hardcoded', what: 'ChipGroup ⌄ 的讀屏名稱寫死(= 2026-11-29 前)', file: CHIP,
    expectRed: ['CH-prop-menu'],
    apply: (src) => replaceOnce(src, /aria-label=\{labels\.overflowMenu\(items\.length\)\}/, 'aria-label={`選項選單(共 ${items.length} 個)`}') },
]

/** 判定:回傳每一格 { id, pass } */
function judge(out) {
  return ROWS.map(([id, title, fn]) => ({ id, title, pass: !!fn(out) }))
}

/** 一趟:同一份突變套在 node(SSR 場景)與瀏覽器(決策卡互動)兩個打包上 */
async function runOnce(page, mutant) {
  const mutate = mutant ? mutantFor(SOURCE_ROOT, mutant.file, mutant.apply) : undefined
  const out = await measure(mutate)
  out.ui = await measureInteractive(page, mutate)
  out.ov = await measureOverflowLabels(page, mutate)
  out.src = { dataTable: readDsSource(DATA_TABLE, mutant), columnMeta: readDsSource(COLUMN_META, mutant) }
  mutate?.assertApplied?.()
  return judge(out)
}

/** (HN)只能靜態比對的格讀的原始碼:突變直接套在同一份字上(不經 mutate,免得把「沒打包進 harness」蓋成已套用) */
function readDsSource(file, mutant) {
  const src = readFileSync(path.resolve(dsSourceDir(SOURCE_ROOT), file), 'utf8')
  return mutant?.file === file ? mutant.apply(src) : src
}

let browser
async function main() {
  const SELFTEST = process.argv.includes('--selftest')
  browser = await launchBrowserOrSkip({}, { hint: '這支閘不需要 storybook 建置,只需要 Chromium' })
  const page = await (await browser.newContext({ viewport: { width: 900, height: 900 } })).newPage()
  const baseline = await runOnce(page, null)
  const baseRed = baseline.filter((r) => !r.pass)
  if (!SELFTEST) {
    for (const r of baseline) console.log(`${r.pass ? '✅' : '❌'} ${r.id} ${r.title}`)
    if (baseRed.length) { console.error(`\n✗ i18n-labels-override:${baseRed.length} 格不符(${baseRed.map((r) => r.id).join(' / ')})`); process.exit(1) }
    console.log(`\n✓ i18n-labels-override:${baseline.length} 格全符合 —— Pagination / DataTable 分頁 / AgentThinking / AgentDecisionCard 傳進去的字真的換上,不傳是 DS 預設`)
    return
  }
  const problems = []
  if (baseRed.length) problems.push(`基準(現行原始碼)就紅:${baseRed.map((r) => r.id).join(' / ')}`)
  const covered = new Set()
  for (const m of MUTANTS) {
    const rows = await runOnce(page, m)
    const red = rows.filter((r) => !r.pass).map((r) => r.id).sort()
    const want = [...m.expectRed].sort()
    red.forEach((id) => covered.add(id))
    const ok = JSON.stringify(red) === JSON.stringify(want)
    console.log(`${ok ? '✅' : '❌'} 突變 ${m.id}(${m.what}):紅 ${red.join(' / ') || '(無)'}`)
    if (!ok) problems.push(`突變 ${m.id} 應剛好紅 ${want.join(' / ')},實際紅 ${red.join(' / ') || '(無)'}`)
  }
  const phantom = [...new Set(MUTANTS.flatMap((m) => m.expectRed))].filter((id) => !ROW_IDS.includes(id))
  if (phantom.length) problems.push(`突變的 expectRed 寫了不是契約格的 ${phantom.join(' / ')}`)
  const uncovered = ROW_IDS.filter((id) => !covered.has(id))
  if (uncovered.length) problems.push(`契約格 ${uncovered.join(' / ')} 沒被任何突變弄紅過 —— 它的綠燈是零證據`)
  if (problems.length) { console.error(`\n✗ selftest:\n  ${problems.join('\n  ')}`); process.exit(1) }
  console.log(`\n✓ selftest:${MUTANTS.length} 個根因突變各自剛好紅了該紅的格(契約 ${ROW_IDS.length} 格全被覆蓋)—— 量具會紅`)
}

const isMain = isDirectRun(import.meta.url)
if (isMain) {
  main().then(() => browser?.close()).catch(async (error) => {
    await browser?.close().catch(() => {})
    if (error instanceof InstrumentError) { console.error(`${INSTRUMENT_FAIL_MARKER} i18n-labels-override:${error.message}`); process.exit(2) }
    console.error(error)
    process.exit(1)
  })
}
