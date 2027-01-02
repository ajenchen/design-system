#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#四、UI canonical 「兩顆按鈕是兩件事、兩個位置。「恢復預設」= 回到**產品存的那一份**」
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#四、UI canonical 「「清除全部」= 清掉全部條件(篩選回到 `createEmptyFilterTree(mode)`、排序回到 `[]`),「加篩選 / 加排序」那一排**靠最右**(左右兩端對齊,右緣貼 SurfaceBody 內距右緣)」
 * @implements packages/design-system/src/components/Popover/popover.spec.md#邊界案例 「跟 `width="hug"` 一起用 = 跟內容、但至少這麼寬」
 * @implements packages/design-system/src/components/DataTable/filter-operators.spec.md#v3 變動 changelog 「**`time` 欄不進篩選面板的欄位清單**」
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#四、UI canonical 「**鍵盤刪掉一條後焦點**(篩選面板、排序面板同一條;順序的 owner = `ds-canonical/references/keyboard-model-canonical.md`「鍵盤移除接力」):下一條的刪除鈕 → 上一條的 → 刪光 =「加篩選 / 加排序」;巢狀只在同一個群組裡接,群組刪光 = 那個群組的「加入巢狀篩選」;移除空群組 = 下一個群組(→ 上一個)的第一顆刪除鈕 →「加入篩選器」。」
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#四、UI canonical 「不是使用者自己刪的(套用存好的檢視、產品改了條件)也照這個順序,但焦點原本在欄位上就落在那一條的欄位,不落在刪除鈕」
 * @implements packages/design-system/src/components/SortableList/sortable-list.spec.md#行為 「焦點到下一列的第一顆(可點的列 = 鍵盤控件,其他 = 把手),沒有下一列就上一列,整份清空 = 清單本身」
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#四、UI canonical 「篩選值的標籤 × 不是落點」
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#四、UI canonical 「每一條用同一組寬,上下對齊;換條件時整個面板只變一次,焦點留在條件那一格」
 * @implements packages/design-system/src/components/DataTable/filter-operators.spec.md#8. 邊界案例 「多選、多人清空後的值是 `[]`,跟從沒填過一樣 —— `is_not_set` 找得到、`is_set` 不列出」
 * @implements packages/design-system/src/components/DataTable/filter-operators.spec.md#8. 邊界案例 「條件的值選了又全部取消(`[]`)= 沒填,照本段第一條 pass-through」
 * @implements packages/design-system/src/components/DataTable/filter-operators.spec.md#8. 邊界案例 「**空白的數字格不是 0**:`equals` / `gt` / `gte` / `lt` / `lte` 都不列出它」
 * @implements packages/design-system/src/components/DataTable/filter-operators.spec.md#8. 邊界案例 「條件裡兩種都認得,面板兩種都顯示欄名。排序面板交出來的是表格認的那一個(表格才會排),存過的 `owner.name` 也認得出是哪一欄;兩個都存過 → 只列表格真的在排的 `owner_name`」
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#四、UI canonical 「這一列在面板第一次畫出來時就在,打開的焦點落在它的「篩選欄位」」
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#四、UI canonical 「搜尋不到欄位時,清單位置放一列「沒有符合的欄位」,讀屏念同一句,搜尋框與底部按鈕照舊」
 * @gate-contract
 *   保證: DataTable 排序面板(`DataTableSortManager`)與篩選面板(`DataTableFilterPanel`)的「恢復預設」與「清除全部」照
 *        `packages/design-system/src/components/DataTable/data-table.spec.md` L4「Header 恢復預設 / 清除全部」:
 *        (1) 恢復預設 = 標題列右側按鈕位、aria-label「恢復預設」,**目前 ≠ 產品給的預設**(排序 `defaultSorting` / 篩選 `defaultValue`)才出現,
 *            一樣 / 不傳預設都不出現(資料驅動,不看 callback 有無 —— M23(f));按下 → 值 = 預設。
 *        (2) 清除全部 = 「加排序 / 加篩選」那一排、**靠最右**(右緣貼 SurfaceBody 內距右緣 0 ± 0.5、與加條件鈕同一條中線 ± 0.5,量 getBoundingClientRect —— M32);
 *            `clearable` 預設開、有條件才出現、`clearable={false}` 不出現;按下 → 排序 `[]` / 篩選回空樹。
 *        (3) 兩顆按下後(鍵盤:聚焦 → Enter)焦點落在同一面板的「加排序 / 加篩選」(不是 body;加條件鈕在按下那一刻停用也一樣 —— 清掉之後它就能按了),
 *            面板內 polite 區域唸出結果;使用者再改任何一處,那句話清空(下一次才唸得出來)。
 *        (4) 欄位顯示面板(`DataTableColumnVisibilityPanel`,2026-11-15 併入同一條)的「恢復預設」:目前 ≠ `defaultVisibility` 才出現
 *            (比對看面板列出的每一欄顯示 / 隱藏,沒寫 = 顯示 —— 只差在預設沒寫到的欄也算不同)、一樣 / 不傳都不出現;按下 → 值 = 預設(不是全部顯示);它沒有加條件鈕 → 焦點落在標題列 ×;
 *            播報「已恢復預設欄位顯示」,再切任何一欄就清空。
 *            **順序**(2026-11-15 B12,【AI 推導】):順序也算進預設 —— 只改順序也出現;
 *            按下順序回到 `defaultColumnOrder`(面板那幾欄;面板沒列的 id 如選取欄留在原位),沒傳 = `columns` 定義順序、鎖定欄排最前;
 *            只傳 `defaultColumnOrder` = 預設全部顯示;兩個預設都不傳 = 不出現。
 *        (4b) 欄位顯示面板的**固定零件**(2026-11-15,data-table.spec.md L4「欄位顯示面板的固定零件」;M23(f)):搜尋框恆在(2026-11-15 前的開關
 *            參數 `searchable` 已移除,0.x 不留舊名);每一個沒鎖的欄位列都有拖曳把手,鎖定欄沒有把手、有鎖頭;
 *            consumer 的 `columnOrder` 從 `[]` 開始也拖得動(順序改了)、沒寫到的面板欄照 `columns` 接在後面照樣列出來(順序必填之後的配套,【AI 推導】)。
 *        (4c) 搜尋不到欄位→ 清單位置一列「沒有符合的欄位」、讀屏念同一句,標題列與底部按鈕還在;清掉搜尋字就回到全部的欄。
 *            2026-11-15 前「沒接順序 = 只比顯示」「只給 columnOrder 沒給 onColumnOrderChange」兩列已拿掉:兩個參數必填,那種接法型別層不再允許。
 *        (5) 排序面板 `labels`(2026-11-15 A11 開放;data-table.spec.md「Multi-sort header」列的字串那一句):傳一整份自訂字,每個字畫在
 *            **對的元素 / 屬性**上 —— 標題、RotateCcw 鈕與 × 的讀屏名稱、加排序 / 清除全部的字、每一列拖曳把手 / 欄位下拉 / 方向下拉 / Trash 鈕的
 *            讀屏名稱、方向下拉顯示的升冪 / 降冪、兩句播報;不傳 = 每個位置是出口的預設值。位置按結構找(圖示、順序、data-*),不靠字。
 *            放在這支而不是 data-table-multi-sort(那支量 storybook 建置的 story,要傳自訂字得新增 story = 動 a11y 語料)或
 *            test-data-table-sort-cycle(純 node、沒有瀏覽器,只能查鍵有出現 —— 審查 A 第 2 輪把欄位 / 方向兩個讀屏名稱對調,它照樣全綠):
 *            這支已經直接打包 DataTableSortManager 原始碼,而且 selftest 要求每一條契約列都被某個突變弄紅過。
 *        (5b) 欄位顯示面板 `labels`(2026-11-26 E9 開放,同一個入口、同一種量法;data-table.spec.md L4「欄位顯示面板的固定零件」那一列):12 個鍵各一格 ——
 *            標題、搜尋框的 placeholder 與讀屏名稱、RotateCcw 鈕的讀屏名稱、底部按鈕兩種字(顯示全部 / 全部隱藏)、每一列拖曳把手與眼睛鈕(兩種狀態)的讀屏名稱(後面接欄名)、
 *            三句播報(恢復預設、顯示全部、全部隱藏;按下去才量得到);不傳 = 每個位置是出口的預設值(= 開放前寫死的字)。位置按結構找(圖示、輸入框、data-*),不靠字。
 *            對照組:突變 vis-labels-ignored(面板不理 labels = 修前寫死)必須剛好紅這 12 格;vis-labels-wrong-key(標題讀錯鍵)紅標題與預設兩格。
 *        (6) 寬度(2026-11-15 A19;data-table.spec.md「工具面板的寬度」,user 2026-11-11 逐字「此外，所有data table的工具面板應該都要具備可以被
 *            消費者調整寬度的能力對吧？處理方式照你建議…」+「尺寸:甲」):三個面板的 `width` / `minWidth` / `maxWidth`(px)量面板根元素的
 *            getBoundingClientRect 寬 ± 0.5 —— 不傳 = 預設寬不變(排序 30rem / 篩選 640、巢狀 760 / 欄位顯示撐滿外層 18rem);width 照給;
 *            比下限窄 → 照下限(排序 25rem / 篩選 35rem / 欄位顯示 15.5rem),而且在下限寬裡沒有元素凸出面板右緣;maxWidth 壓得下、minWidth 撐得開;
 *            篩選巢狀 = width + 120。375px 寬時外層浮層、面板、× 全在視窗內、寬 ≤ 視窗 − 2rem(+ 邊框)。PopoverContent `width`:數字照給、
 *            375px 夾在視窗內;篩選面板另量 390px:每一種欄型 × 每一個運算子的條件列(平鋪、巢狀)值欄 ≥ 7.5rem、捲到底時值欄與刪除鈕點得到;
 *            三格的寬(2026-12-26):面板裡沒有「介於」= 0.1.0-beta.167 的寬(「且 / 或」80、欄位 160、條件 120);換成「介於」時整個面板只換一次、焦點留在條件;有「介於」時,預設寬(平鋪、巢狀 × 標準、寬鬆密度 × 中文、英文的「且 / 或」)日期「介於」兩個日期、多選預設的「含其中之一」、「且 / 或」都沒被截;
 *            每一條的「且 / 或」欄與欄位、條件同一組左緣與寬,格子接著、排滿整排;
 *            視窗放得下下限時,列不設最窄寬;要左右捲時只有條件列捲,標題與「加篩選 / 清除全部」不動,鍵盤停到的控件連同焦點框都露完、滑鼠點不會左右跳(BL-927)。`"hug"` = 跟裡面的面板一樣寬(本閘的外層浮層 2026-11-15 起就用它,取代 className="w-auto")。
 *            PopoverContent `minWidth`(2026-12-02,BL-198;popover.spec.md「邊界案例」最小寬):`width="hug"` + `minWidth={240}` 裝窄內容 → 外層 240;
 *            對照格:同一份窄內容不傳 minWidth → 外層 < 240(證明內容本身比下限窄,上一格不是剛好量到內容寬)。
 *        (7) 打開時焦點落點(2026-12-10,BL-386;popover.spec.md「A11y 預設」開啟焦點 = body 第一個可以填的欄位,沒有才第一個控件,不落標題列):
 *            欄位顯示面板 → 常駐搜尋框(釘在清單上方、不在 PopoverBody 裡,那一區標 data-popover-body);排序 / 篩選面板(有「恢復預設」)→ 第一列的欄位下拉
 *            (排序的下拉前面有拖曳把手,可以填的優先,BL-1450;一條都沒有 = 「加排序」),不是標題列。量 document.activeElement。
 *            修前:欄位顯示面板落清單第一列的拖曳把手、排序 / 篩選落標題列「恢復預設」(面板用裸 SurfaceBody,Popover 找不到 body、改按全內容順序挑)——
 *            突變 vis-search-outside-body、sort-body-unmarked 各把一處改回修前(後者紅「一條都沒有」那一列:有欄位時,整個浮層找也先找到欄位),
 *            open-focus-dropdown-not-field 弄壞共用的「可以填的優先」,紅排序、篩選兩列與窄視窗那一列(一打開就往右捲)。
 *            篩選面板沒有條件時第一次打開(2026-12-23;平面、進階分組、由儲存格帶入欄位):焦點 = 自動補上的第一列的「篩選欄位」,而且只對外送出一次 onChange
 *            (帶入欄位也是一次:不先補空白列再換掉,突變 filter-prefill-after-blank)、值剛好一條條件。修前補那一列晚一輪才畫,焦點落在「加篩選」(突變 filter-first-row-late);只改補列、不改帶入欄位,
 *            焦點會落在馬上被換掉的那一列(突變 filter-prefill-late)。
 *        (8) 刪掉**一條**(2026-12-22;data-table.spec.md L4「Trash / 刪除」,順序的 owner = keyboard-model-canonical.md「鍵盤移除接力」):鍵盤按一條的刪除鈕 →
 *            焦點 = 下一條的刪除鈕 → 沒有下一條 = 上一條的 → 刪光 = 「加排序 / 加篩選」(按下那一刻停用也一樣);巢狀:只在同一個群組裡接,群組刪光 =
 *            那個群組的「加入巢狀篩選」;移除空群組 → 下一個群組的刪除鈕(空群組 = 「移除空群組」)→ 上一個 → 「加入群組」。都不是 body。
 *            不是使用者自己刪的(套用存好的檢視、產品改了條件,`*-gone-*`):同一條順序,焦點原本在欄位上就落在欄位、不是刪除鈕;前一條拿掉、只有「且 / 或」不見也算;整份換了編號(`filter-renew-*`)→ 原來的位置。欄位顯示面板(`vis-gone-*`)→ 下一列的把手
 *        (9) 篩選求值的空值(2026-12-22;filter-operators.spec.md 第 8 節):同一份 `evaluateTree` 原始碼 —— 空陣列 = 沒有設定;空白的數字格不是 0,
 *            「等於 / 大於 / 大於等於 / 小於 / 小於等於」都不命中(「不等於」未定案、不判);選了又全部取消的值([])= 沒填,不參與求值。
 *            條件沒帶 `datePrecision`(產品自己組的、以前存的)時,有給欄定義的日期欄「等於 / 不等於」照當天比,跟「當天或之前」同一個答案;
 *            文字欄一律比字串,同一天不同時刻的兩個 ISO 字串不相等。只有日期的值照當地那一天讀(在美洲時區量)。
 *        (10) 只有時間的欄不進篩選的欄位清單(filter-operators.spec.md「2026-05-02 v3 datetime 拍板」第 13 項;套日期的條件必定 0 筆);
 *            關掉篩選的欄(`enableColumnFilter: false` / `meta.filterable: false`)也不進,但存下來的條件用到它時,那一列照樣顯示欄名與值。
 *        (11) 巢狀路徑沒給 id 的欄(`accessorKey: 'owner.name'`,表格認 `owner_name`;同檔第 8 節):條件裡兩種欄名都顯示「負責人」;欄頭選單帶進來的
 *            `owner_name` 照樣帶得入,交出去的是 `owner.name`;排序面板新加的、改方向的都交 `owner_name`,存過的 `owner.name` 照樣顯示欄名;兩個都存過時只列一次,方向 = 表格在排的 `owner_name` 那一筆。
 *   紅: 任一列不符 → 逐列點名 exit 1。`--selftest` 在 DS 原始碼上各造回一個根因突變(MUTANTS,含修前寫法:排序面板以 onReset 有無當「重置」渲染閘、
 *        兩個面板都沒有「清除全部」、欄位顯示面板以 resettable 開關 + 有隱藏欄當渲染閘、按下 = 全部顯示、只比也只還原顯示不管順序、
 *        按下不還原順序、搜尋要另外開才有、拖曳要另外開才有、拖曳在 consumer 的 columnOrder 上找位置、沒寫到的欄不列出來),
 *        每個突變必須**剛好**紅它負責的那幾列,而且每一條契約列都被某個突變弄紅過(`--shard` 時改成靜態驗:每條契約列都在某個突變的 expectRed)。
 *   綠: 現行原始碼每列都量到且符合;對照列(× 恆在、polite 區域恆在)在現行原始碼與每個突變上都綠。harness 打包 / 載不起來、selftest 的
 *        突變錨點對不到(共用 lib/ds-source-harness.mjs 的 bundleDsHarness 把它原樣丟回成 InstrumentError —— 2026-11-15 前會變成未捕捉的
 *        esbuild 錯誤、exit 1、沒有標記;selftest 開頭有一格對照)、等不到元素 = 儀器失效(INSTRUMENT-FAIL,exit 2),不讀成通過(M37:沒量到 ≠ 沒發生)。
 *        按鈕該出現卻不在 = 那一列判紅(那是產品裁決,不是量具壞了)。
 *   註: 2026-11-11 新增(user 2026-11-11 PR #172:排序面板加「清除全部」開關、放加排序那一排最右;「重置」與「清除所有」是兩個入口、重置由消費端決定)。
 *       2026-11-15 加欄位顯示面板(第四批成品頁「下一批直接做」;照同一條規則落地,【AI 推導】)。
 *       同日加順序(起因 user 成品頁 B12 留言,是問句,逐字見 data-table.spec.md L4;連順序還原、不加「不還原順序」開關 = 【AI 推導 2026-11-15】)。
 *       同日加固定零件 (4b)(user 問句,逐字:「“是我寫範例時漏接了”為何可以漏接？這幾個面板不都是有很多地方是固定設計的「元件」嗎」)。
 *
 * 用法:
 *   node scripts/gates/browser/data-table-panel-reset-clear-invariant.mjs              判定(現行原始碼)
 *   node scripts/gates/browser/data-table-panel-reset-clear-invariant.mjs --selftest   對照組(全部單一根因突變;基準 = 一趟完整判定)
 *   node scripts/gates/browser/data-table-panel-reset-clear-invariant.mjs --selftest --shard=<k>/<n>   只跑第 k 片突變(CI matrix 平行;基準與覆蓋率靜態驗只在第 0 片)
 *   node scripts/gates/browser/data-table-panel-reset-clear-invariant.mjs --root=<dir> 改量另一棵原始碼(例:git archive 出來的修改前基準樹)
 */
import { DEFAULT_BROWSER_LANES, lanesFromArgs, pageLanes, runLanes } from '../../lib/browser-lanes.mjs'
import { INSTRUMENT_FAIL_MARKER, launchBrowserOrSkip, installPendingTimerLedger, untilSettled } from '../../lib/launch-browser.mjs'
import { PageException, freshPage, pageExceptionControl, productLine, watchPage } from '../../lib/page-exceptions.mjs'
import {
  InstrumentError,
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
  wideTestFont,
} from '../../lib/ds-source-harness.mjs'
import { describeCjkFont, probeCjkFont } from '../../lib/cjk-font-probe.mjs'

const SELFTEST = process.argv.includes('--selftest')
/**
 * `--shard=<k>/<n>`(selftest):只跑 MUTANTS 裡索引 % n === k 的那一片。CI 把對照組拆成 n 片平行跑
 * (ci.yml verify-browser-nested-dismiss 的 matrix;同 overlay-nested-dismiss-invariant.mjs 的寫法):各片各自驗「每個突變剛好紅它的 expectRed」;
 * 覆蓋率改成靜態驗 —— 每一條契約列都必須出現在某個突變的 expectRed(只在第 0 片驗)。
 * 基準 = 一趟完整判定,只在第 0 片跑(2026-11-26:每片都跑 = 同一趟判定一次 CI 跑 n 次);其他片的每個突變那一趟也量全部列、紅的列必須剛好等於 expectRed,所以現行原始碼哪一列退步,那幾片照樣紅,第 0 片的基準另印判定那一行。不給 = 一片跑全部(本機 `npm run test:data-table-panel-reset-clear`、meta-test)。
 */
const SHARD = shardFromArgs()
const SOURCE_ROOT = resolveSourceRoot()
const TOL = 0.5
const SORT = 'components/DataTable/data-table-sort-manager.tsx'
const FILTER = 'components/DataTable/data-table-filter-panel.tsx'
const HOOK = 'components/DataTable/lib/panel-bulk-action.tsx'
const VIS = 'components/DataTable/data-table-column-visibility-panel.tsx'
const WIDTH_LIB = 'components/DataTable/lib/panel-width.ts'
const FILTER_FIRST_ROW = /(打開一次通知兩次\)\n  )useLayoutEffect(\(\(\) => \{)/
const FILTER_PREFILL = /(\/\/ Prefill from cell [^\n]*\n  )useLayoutEffect(\(\(\) => \{)/
const LATE_BY_ONE_TASK = `\nfunction lateByOneTask(run: () => void, deps: React.DependencyList) { React.useEffect(() => { window.setTimeout(run, 50) }, deps) }\n`
const FILTER_ROW_MIN = /return `min\(\$\{panelFloor\} - 2 \* var\(--layout-space-loose\), max\(0px, .*?\* 9999\)\)`/
const POPOVER = 'components/Popover/popover.tsx'
// 2026-12-04(BL-078)起欄位顯示面板的每一列 = 公開的 SortableListItem:拖曳把手與鎖定欄分支住在這支(排序面板同一份)
const SORTABLE = 'components/SortableList/sortable-list.tsx'
/** (8) 單條刪除的焦點接力 / (9) 篩選求值的空值 */
const TREE = 'components/DataTable/filter-tree.ts'
const FILTER_GROUP = 'components/DataTable/data-table-filter-group.tsx'
const PANEL_REMOVAL = 'components/DataTable/lib/panel-row-removal.ts'
const FILTER_CELLS_NARROW = /layout\.narrow && NARROW\[mode\]\.cells/
const EMPTY_CELL = /return value === null \|\| value === undefined \|\| value === '' \|\| \(Array\.isArray\(value\) && value\.length === 0\)/
const CELL_NUMBER = /return isEmptyValue\(value\) \|\| \(typeof value === 'string' && value\.trim\(\) === ''\) \? NaN : Number\(value\)/
const COMPLETE_VALUE = /return !isEmptyValue\(c\.value\)/
const VIS_RESET = /const showReset = hasDefault && !isSameState\(columnIds, current, defaults\)/
// 播報句 2026-11-26 起由 labels 給(E9:欄位顯示面板 labels);錨點跟著原始碼走,不再找寫死的中文
const VIS_RUN = /bulk\.run\(e, defaults, labels\.resetToDefaultDone\)/
// 2026-12-01(BL-087):取值 labels prop → I18nProvider `data-table-column-visibility-panel` → 預設,一支 useI18nLabels
const VIS_LABELS_RESOLVE = /const labels = useI18nLabels\('data-table-column-visibility-panel', DATA_TABLE_COLUMN_VISIBILITY_PANEL_DEFAULT_LABELS, labelsOverride\)/
const VIS_TITLE = /<PopoverTitle>\{labels\.title\}<\/PopoverTitle>/
const VIS_HAS_DEFAULT = /const hasDefault = defaultVisibility !== undefined \|\| defaultColumnOrder !== undefined/
const VIS_ORDER_APPLY = /onColumnOrderChange\(fullOrder\.map\(\(id\) => \(columnIdSet\.has\(id\) \? queue\.shift\(\)! : id\)\)\)/
const VIS_ORDER_MERGE = /fullOrder\.map\(\(id\) => \(columnIdSet\.has\(id\) \? queue\.shift\(\)! : id\)\)/
const VIS_ORDER_COMPARE = / && a\.order\[i\] === b\.order\[i\]\)/
/** 固定零件(4b):搜尋框那一塊 / 拖曳把手 / 鎖定欄分支 / 完整順序 / 拖曳在哪一份順序上找位置(把手與鎖定欄分支 2026-12-04 起在 SORTABLE) */
const VIS_SEARCH_BLOCK = /<div className="shrink-0 px-\[var\(--layout-space-loose\)\] pt-\[var\(--layout-space-tight\)\]"[^>]*>[\s\S]*?<\/div>/
const VIS_SEARCH_BODY_MARK = / data-popover-body=""(>)/
const PANEL_BODY_OPEN = /<PopoverBody( ref=\{bodyRef\})? className="flex flex-col gap-\[var\(--layout-space-tight\)\]">/
const VIS_GRIP = /<ItemInlineActionButton\s+icon=\{GripVertical\}[\s\S]*?\/>/
const VIS_LOCK_BRANCH = /\{locked \? \(/
const VIS_FULL_ORDER_RETURN = /const fullOrder = React\.useMemo\(\(\) => mergeOrder\(columnOrder, columnIds\), /
const VIS_DRAG_INDEX = /const from = fullOrder\.filter\(\(id\) => ids\.includes\(id\)\)\s+const next = fullOrder\.filter\(/
const VIS_LOCK_FIRST = /defaultColumnOrder \?\? lockedFirst\(columns, lockedSet\)\)/
const VIS_EXPLICIT_ORDER = /mergeOrder\(\(defaultColumnOrder \?\? lockedFirst\(columns, lockedSet\)/
/**
 * 欄位顯示面板的順序場景(2026-11-15 B12):面板列出的那幾欄 / 產品存的預設順序 / 面板沒列的系統欄(選取欄,只在 consumer 的 columnOrder 裡)。
 * 同一份值內插進 harness,node 端判定與 harness 場景不會各寫一份。
 */
const VIS_IDS = ['key', 'summary', 'status', 'dueDate', 'updatedAt']
/** 產品存的預設順序:「到期日」排在「摘要」後面(與定義順序不同,才分得出「照 defaultColumnOrder」與「照 columns」) */
const VIS_SAVED_ORDER = ['key', 'summary', 'dueDate', 'status', 'updatedAt']
/** 使用者把「到期日」拖到「摘要」前面(鍵值鎖在第一位) */
const VIS_DRAGGED_ORDER = ['key', 'dueDate', 'summary', 'status', 'updatedAt']
const VIS_SYSTEM_COL = '__select__'
/** 欄位定義把「鍵值」寫在第二個、但它是鎖定欄 → 沒傳 defaultColumnOrder 時預設順序把它排最前 */
const VIS_IDS_KEY_SECOND = ['summary', 'key', 'status', 'dueDate', 'updatedAt']
const VIS_LOCKED_FIRST_ORDER = ['key', 'summary', 'status', 'dueDate', 'updatedAt']
const VIS_FOCUS = /focusTargets: \(\) => \[headerRef\.current\?\.querySelector<HTMLElement>\('button\[data-dismiss\]'\)\]/
const VIS_EQUAL = /\(a\.visibility\[id\] !== false\) === \(b\.visibility\[id\] !== false\)/
const SORT_RESET = /const showReset = defaultSorting !== undefined && !isSortingEqual\(sorting, defaultSorting\)/
const FILTER_RESET = /const showReset = defaultValue !== undefined && !isFilterTreeEqual\(value, defaultValue\)/
const SORT_CLEAR = /const showClearAll = clearable && sorting\.length > 0/
const FILTER_CLEAR = /const showClearAll = clearable && value\.children\.length > 0/
const ADD_ROW = /className="flex items-center justify-between gap-2" data-panel-add-row=""/
const SORT_FIELD_ARIA = /aria-label=\{labels\.fieldAriaLabel\}/
const SORT_DIRECTION_ARIA = /aria-label=\{labels\.directionAriaLabel\}/
// 2026-12-01(BL-087):同上,`data-table-sort-manager`
const SORT_LABELS_RESOLVE = /const labels = useI18nLabels\('data-table-sort-manager', DATA_TABLE_SORT_MANAGER_DEFAULT_LABELS, labelsOverride\)/
/**
 * 排序面板 `labels`(2026-11-15 A11 開放;審查 A 第 2 輪:test-data-table-sort-cycle 只查 13 個鍵有出現,不查字畫在哪):
 * 一整份與預設不同、彼此也不同的字,每個字只會出現在一個位置 —— 位置錯一個,那一格量到的就是別的鍵的字。
 */
const SORT_LABELS_EN = {
  title: 'Sort', resetToDefault: 'Reset to default', resetToDefaultDone: 'Sorting reset to default', clearAll: 'Clear all', clearAllDone: 'All sorting cleared',
  close: 'Close', addSort: 'Add sort', fieldAriaLabel: 'Sort field', directionAriaLabel: 'Sort direction', ascending: 'Ascending', descending: 'Descending',
  deleteCondition: 'Delete', dragToReorder: 'Drag to reorder',
}
/** 每一列的鈕、把手:鍵的字後面接欄名,一排裡分得出是哪一欄(欄名照 harness 的欄定義) */
const named = (label, name) => `${label} ${name}`
const SORT_ROW_NAMES = ['到期日', '更新時間'], VIS_ROW_NAMES = ['鍵值', '摘要', '狀態', '到期日', '更新時間']
/** labels 場景每一條契約列(突變 sort-labels-ignored 必須剛好紅這些) */
const SORT_LABEL_ROWS = ['sort-labels-title', 'sort-labels-reset', 'sort-labels-close', 'sort-labels-add', 'sort-labels-clear', 'sort-labels-drag', 'sort-labels-field', 'sort-labels-direction', 'sort-labels-direction-text', 'sort-labels-delete', 'sort-labels-reset-announce', 'sort-labels-clear-announce']
/**
 * 欄位顯示面板 `labels`(2026-11-26 E9 開放;同排序面板那一段的量法):一整份與預設不同、彼此也不同的字,每個字只會出現在一個位置 ——
 * 位置錯一個,那一格量到的就是別的鍵的字。12 個鍵各一格(播報句三句要按下去才量得到)。
 */
const VIS_LABELS_EN = {
  title: 'Columns', searchPlaceholder: 'Search columns…', searchAriaLabel: 'Search columns', resetToDefault: 'Reset columns', resetToDefaultDone: 'Columns reset to default',
  showAll: 'Show all', showAllDone: 'All columns shown', hideAll: 'Hide all', hideAllDone: 'All columns hidden',
  dragToReorder: 'Drag to reorder column', hideColumn: 'Hide column', showColumn: 'Show column',
}
/** 欄位顯示面板 labels 場景每一條契約列(突變 vis-labels-ignored 必須剛好紅這些) */
const VIS_LABEL_ROWS = ['vis-labels-title', 'vis-labels-search-placeholder', 'vis-labels-search-aria', 'vis-labels-reset', 'vis-labels-show-all', 'vis-labels-drag', 'vis-labels-hide-column', 'vis-labels-show-column',
  'vis-labels-show-all-announce', 'vis-labels-hide-all', 'vis-labels-hide-all-announce', 'vis-labels-reset-announce']

const MUTANTS = [
  {
    id: 'sort-pre-fix-reset',
    what: '排序面板修前:「重置」以 onReset 有無 + 有排序當渲染閘(harness 照新 API 不傳 onReset → 永遠不出現)',
    file: SORT,
    // labels 場景:「恢復預設」不在 → 它的字與播報量不到(按鈕該在卻不在 = 產品紅),不傳 labels 那一格也少了它
    expectRed: ['sort-reset-shown', 'sort-reset-click-value', 'sort-reset-click-focus', 'sort-reset-click-announce', 'sort-labels-reset', 'sort-labels-reset-announce', 'sort-labels-defaults'],
    apply: (src) => replaceOnce(src, SORT_RESET, "const showReset = Boolean((props as { onReset?: unknown }).onReset) && sorting.length > 0"),
  },
  {
    id: 'sort-reset-when-any',
    what: '排序面板有排序就出「恢復預設」(不比對預設)',
    file: SORT,
    expectRed: ['sort-reset-hidden-equal', 'sort-reset-hidden-nodefault', 'sort-reset-click-focus'],
    apply: (src) => replaceOnce(src, SORT_RESET, 'const showReset = sorting.length > 0'),
  },
  {
    id: 'sort-reset-clears',
    what: '排序面板「恢復預設」接成清空(修前 DS 範例 onReset={() => setSorting([])} 的語意)',
    file: SORT,
    expectRed: ['sort-reset-click-value', 'sort-reset-click-focus'],
    // 播報句 2026-11-15 起由 labels 給(A11:sort-cycle labels);錨點跟著原始碼走,不再找寫死的中文
    apply: (src) => replaceOnce(src, /bulk\.run\(e, defaultSorting, labels\.resetToDefaultDone\)/, 'bulk.run(e, [], labels.resetToDefaultDone)'),
  },
  {
    id: 'filter-reset-hidden',
    what: '篩選面板「恢復預設」永遠不出現',
    file: FILTER,
    expectRed: ['filter-reset-shown', 'filter-reset-click-value', 'filter-reset-click-focus', 'filter-reset-click-announce'],
    apply: (src) => replaceOnce(src, FILTER_RESET, 'const showReset = false'),
  },
  {
    id: 'filter-reset-when-any',
    what: '篩選面板有條件就出「恢復預設」(不比對預設)',
    file: FILTER,
    expectRed: ['filter-reset-hidden-equal', 'filter-reset-hidden-nodefault', 'filter-reset-click-focus'],
    apply: (src) => replaceOnce(src, FILTER_RESET, 'const showReset = value.children.length > 0'),
  },
  {
    id: 'sort-pre-fix-no-clear',
    what: '排序面板修前:沒有「清除全部」',
    file: SORT,
    expectRed: ['sort-clear-shown', 'sort-clear-right', 'sort-clear-click-value', 'sort-clear-click-focus', 'sort-clear-click-announce', 'sort-clear-edit-silences', 'sort-clear-cap-focus', 'sort-labels-clear', 'sort-labels-clear-announce', 'sort-labels-defaults'],
    apply: (src) => replaceOnce(src, SORT_CLEAR, 'const showClearAll = false'),
  },
  {
    id: 'filter-pre-fix-no-clear',
    what: '篩選面板修前:沒有「清除全部」',
    file: FILTER,
    expectRed: ['filter-clear-shown', 'filter-clear-right', 'filter-clear-click-value', 'filter-clear-click-focus', 'filter-clear-click-announce', 'filter-clear-edit-silences', 'filter-w-rows-scroll-only'],
    apply: (src) => replaceOnce(src, FILTER_CLEAR, 'const showClearAll = false'),
  },
  {
    id: 'sort-clear-always',
    what: '排序面板沒有排序時「清除全部」照樣出現',
    file: SORT,
    expectRed: ['sort-clear-hidden-empty', 'sort-clear-click-focus', 'sort-clear-cap-focus'],
    apply: (src) => replaceOnce(src, SORT_CLEAR, 'const showClearAll = clearable'),
  },
  {
    id: 'filter-clear-always',
    what: '篩選面板沒有條件時「清除全部」照樣出現',
    file: FILTER,
    expectRed: ['filter-clear-hidden-empty', 'filter-clear-click-focus'],
    apply: (src) => replaceOnce(src, FILTER_CLEAR, 'const showClearAll = clearable'),
  },
  {
    id: 'sort-clear-ignores-toggle',
    what: '排序面板不理 clearable',
    file: SORT,
    expectRed: ['sort-clear-hidden-off'],
    apply: (src) => replaceOnce(src, SORT_CLEAR, 'const showClearAll = sorting.length > 0'),
  },
  {
    id: 'filter-clear-ignores-toggle',
    what: '篩選面板不理 clearable',
    file: FILTER,
    expectRed: ['filter-clear-hidden-off'],
    apply: (src) => replaceOnce(src, FILTER_CLEAR, 'const showClearAll = value.children.length > 0'),
  },
  {
    id: 'sort-add-row-left',
    what: '排序面板加排序那一排不推兩端(清除全部貼在加排序右邊)',
    file: SORT,
    expectRed: ['sort-clear-right'],
    apply: (src) => replaceOnce(src, ADD_ROW, 'className="flex items-center gap-2" data-panel-add-row=""'),
  },
  {
    id: 'filter-add-row-left',
    what: '篩選面板加篩選那一排不推兩端',
    file: FILTER,
    expectRed: ['filter-clear-right', 'filter-w-rows-scroll-only'],
    apply: (src) => replaceOnce(src, ADD_ROW, 'className="flex items-center gap-2" data-panel-add-row=""'),
  },
  {
    id: 'vis-pre-fix-reset',
    what: '欄位顯示面板修前:「恢復預設」要另外開 resettable 才有、有隱藏欄才出現(harness 照新 API 不傳 resettable → 永遠不出現)',
    file: VIS,
    // 永遠不出現 → 順序場景裡「該出現」與「按下去」的列也全紅(按鈕該在卻不在 = 產品紅);「不該出現」的列照綠
    expectRed: ['vis-reset-shown', 'vis-reset-shown-unlisted', 'vis-reset-click-value', 'vis-reset-click-focus', 'vis-reset-click-announce', 'vis-reset-edit-silences',
      'vis-order-only-shown', 'vis-order-columns-click-order', 'vis-order-click-value', 'vis-order-click-order', 'vis-order-keeps-others', 'vis-order-click-focus', 'vis-order-click-announce',
      'vis-order-locked-first', 'vis-order-default-only-shown', 'vis-order-default-only-click',
      // labels 場景(5b):「恢復預設」該在卻不在 → 它的字、播報與不傳 labels 那一格都量不到
      'vis-labels-reset', 'vis-labels-reset-announce', 'vis-labels-defaults'],
    apply: (src) => replaceOnce(src, VIS_RESET, 'const showReset = Boolean((props as { resettable?: unknown }).resettable) && columnIds.some((id) => visibility[id] === false)'),
  },
  {
    id: 'vis-reset-default-keys-only',
    what: '欄位顯示面板「恢復預設」的出現條件只比預設寫到的那幾欄(預設沒寫的欄被收起也不出現;共用 hook 的比對不動)',
    file: VIS,
    // 只傳 defaultColumnOrder 的場景:預設顯示 = {}(全部顯示)→ 寫到的欄 = 0 欄 → 收起「到期日」也不出現
    expectRed: ['vis-reset-shown-unlisted', 'vis-order-default-only-shown', 'vis-order-default-only-click'],
    apply: (src) => replaceOnce(src, VIS_RESET, 'const showReset = hasDefault && !(isSameState(Object.keys(defaults.visibility), current, defaults) && current.order.join() === defaults.order.join())'),
  },
  {
    id: 'vis-reset-when-hidden',
    what: '欄位顯示面板有隱藏欄就出「恢復預設」(修前的出現條件,不比對預設、不看順序)',
    file: VIS,
    // 順序場景:預設本來就收起「更新時間」→ 按下後按鈕還在、焦點留在它身上
    expectRed: ['vis-reset-hidden-equal', 'vis-reset-hidden-nodefault', 'vis-reset-click-focus', 'vis-order-click-focus'],
    apply: (src) => replaceOnce(src, VIS_RESET, 'const showReset = columnIds.some((id) => visibility[id] === false)'),
  },
  {
    id: 'vis-reset-shows-all',
    what: '欄位顯示面板「恢復預設」按下 = 全部顯示、順序不動(修前的動作 onVisibilityChange({}))',
    file: VIS,
    // 播報列綠:這次動作的結果就是「全部顯示 + 目前的順序」,hook 的「值仍等於這次動作的結果」成立 —— 那是這個突變自己的結果
    expectRed: ['vis-reset-click-value', 'vis-reset-click-focus', 'vis-order-columns-click-order', 'vis-order-click-value', 'vis-order-click-order', 'vis-order-click-focus', 'vis-order-locked-first'],
    apply: (src) => replaceOnce(src, VIS_RUN, 'bulk.run(e, { visibility: {}, order: orderedIds }, labels.resetToDefaultDone)'),
  },
  {
    id: 'vis-reset-keeps-order',
    what: '欄位顯示面板「恢復預設」按下只還原顯示、不還原順序(B12 根因:不呼叫 onColumnOrderChange)',
    file: VIS,
    // 順序沒回去 → 按鈕還在(焦點留在它身上)、值 ≠ 這次動作的結果(不播報);選取欄本來就在原位 → keeps-others 綠
    expectRed: ['vis-order-columns-click-order', 'vis-order-click-order', 'vis-order-click-focus', 'vis-order-click-announce', 'vis-order-locked-first'],
    apply: (src) => replaceOnce(src, VIS_ORDER_APPLY, 'void columnIdSet'),
  },
  {
    id: 'vis-reset-ignores-order',
    what: '欄位顯示面板「恢復預設」只比也只還原顯示、不管順序(2026-11-15 B12 前的寫法)',
    file: VIS,
    expectRed: ['vis-order-only-shown', 'vis-order-columns-click-order', 'vis-order-click-order', 'vis-order-locked-first'],
    apply: (src) => replaceOnce(replaceOnce(src, VIS_ORDER_COMPARE, ')'), VIS_ORDER_APPLY, 'void columnIdSet'),
  },
  // ── 固定零件(4b,2026-11-15):把搜尋 / 拖曳改回選配 → 紅 ──
  {
    id: 'vis-search-opt-in',
    what: '欄位顯示面板修前:搜尋框要另外傳 searchable 才有(預設關;harness 不傳 → 沒有搜尋框)',
    file: VIS,
    // labels 場景(5b):搜尋框該在卻不在 → 它的 placeholder / 讀屏名稱與不傳 labels 那一格都量不到
    // (7):搜尋框不在 → 打開時落到清單第一列的拖曳把手
    expectRed: ['vis-search-shown', 'vis-search-empty', 'vis-labels-search-placeholder', 'vis-labels-search-aria', 'vis-labels-defaults', 'vis-open-landing'],
    apply: (src) => replaceOnce(src, VIS_SEARCH_BLOCK, '{false && ($&)}'),
  },
  {
    id: 'vis-search-empty-blank',
    what: '修前:搜尋不到欄位時清單整塊空白,讀屏也不念',
    file: VIS,
    expectRed: ['vis-search-empty'],
    apply: (src) => replaceOnce(src, /const noMatch = !columns\.some\(\(c\) => matches\(c, ''\)\)/, 'const noMatch = false'),
  },
  {
    id: 'vis-search-keeps-spaces',
    what: '搜尋字沒去掉頭尾空白:多打一個空白就說沒有符合的欄位',
    file: VIS,
    expectRed: ['vis-search-empty'],
    apply: (src) => replaceOnce(src, /search\.trim\(\)\.toLowerCase\(\)/, 'search.toLowerCase()'),
  },
  {
    id: 'vis-search-empty-silent',
    what: '畫面有那一列、讀屏沒有念',
    file: VIS,
    expectRed: ['vis-search-empty'],
    apply: (src) => replaceOnce(src, /\{noMatch && labels\.emptyText\}/, '{null}'),
  },
  {
    id: 'vis-drag-opt-in',
    what: '欄位顯示面板修前:拖曳把手要另外開才有(修前的開關是「傳了 columnOrder + onColumnOrderChange」;兩個現在必填、harness 一定傳,所以這裡以「沒開」重現同一個形狀)',
    // 2026-12-04(BL-078)起把手畫在 SortableListItem 裡(排序面板同一份),突變打在把手真正住的地方
    file: SORTABLE,
    // 沒有把手 → [] 場景也拖不動(把手該在卻不在 = 產品紅)
    // labels 場景(5b):把手該在卻不在 → 每一列把手的讀屏名稱與不傳 labels 那一格都量不到
    expectRed: ['vis-gone-next', 'vis-gone-prev', 'vis-labels-defaults', 'vis-labels-drag', 'vis-order-empty-drag', 'vis-row-handles'],
    apply: (src) => replaceOnce(src, VIS_GRIP, '<>{false ? ($&) : null}</>'),
  },
  {
    id: 'vis-locked-draggable',
    what: '欄位顯示面板鎖定欄也畫拖曳把手(沒有鎖頭)',
    // 鎖定欄分支 2026-12-04(BL-078)起在 SortableListItem 裡
    file: SORTABLE,
    expectRed: ['vis-locked-no-handle'],
    apply: (src) => replaceOnce(src, VIS_LOCK_BRANCH, '{false ? ('),
  },
  {
    id: 'vis-drag-raw-order',
    what: '欄位顯示面板修前:拖曳在 consumer 的 columnOrder 上找位置(從 [] 開始 → 找不到 → 拖了沒反應)',
    file: VIS,
    expectRed: ['vis-order-empty-drag'],
    apply: (src) => replaceOnce(src, VIS_DRAG_INDEX, 'const from = columnOrder.filter((id) => ids.includes(id))\n    const next = columnOrder.filter('),
  },
  {
    id: 'vis-order-drops-unlisted',
    what: '欄位顯示面板修前:consumer 的 columnOrder 沒寫到的面板欄不列出來(只有 [] 時才照 columns)',
    file: VIS,
    expectRed: ['vis-order-partial-listed'],
    apply: (src) => replaceOnce(src, VIS_FULL_ORDER_RETURN, 'const fullOrder = React.useMemo(() => columnOrder.length > 0 ? [...new Set(columnOrder)] : [...columnIds], '),
  },
  {
    id: 'vis-default-order-ignores-lock',
    what: '欄位顯示面板沒傳 defaultColumnOrder 時預設順序照 columns 原樣(鎖定欄沒有排最前)',
    file: VIS,
    expectRed: ['vis-order-locked-first'],
    apply: (src) => replaceOnce(src, VIS_LOCK_FIRST, 'defaultColumnOrder ?? columnIds)'),
  },
  {
    id: 'vis-default-order-ignores-explicit',
    what: '欄位顯示面板傳了 defaultColumnOrder 也照 columns 排',
    file: VIS,
    expectRed: ['vis-order-click-order', 'vis-order-default-only-click'],
    apply: (src) => replaceOnce(src, VIS_EXPLICIT_ORDER, 'mergeOrder((lockedFirst(columns, lockedSet)'),
  },
  {
    id: 'vis-has-default-visibility-only',
    what: '欄位顯示面板只認 defaultVisibility 當「有預設」(只傳 defaultColumnOrder 不出現)',
    file: VIS,
    expectRed: ['vis-order-default-only-shown', 'vis-order-default-only-click'],
    apply: (src) => replaceOnce(src, VIS_HAS_DEFAULT, 'const hasDefault = defaultVisibility !== undefined'),
  },
  {
    id: 'vis-reset-without-default',
    what: '欄位顯示面板兩個預設都沒傳也拿「全部顯示 + columns 順序」當預設(不傳 = 不出現沒守住)',
    file: VIS,
    expectRed: ['vis-reset-hidden-nodefault', 'vis-order-nodefault-hidden'],
    apply: (src) => replaceOnce(src, VIS_HAS_DEFAULT, 'const hasDefault = true'),
  },
  {
    id: 'vis-reset-drops-others',
    what: '欄位顯示面板「恢復預設」把面板那幾欄的順序直接交出去(consumer columnOrder 裡面板沒列的選取欄被丟掉)',
    file: VIS,
    expectRed: ['vis-order-keeps-others'],
    apply: (src) => replaceOnce(src, VIS_ORDER_MERGE, '[...next.order]'),
  },
  {
    id: 'vis-strict-equal',
    what: '欄位顯示面板比對預設時逐字比(沒把「沒寫 = 顯示」當成一樣)',
    file: VIS,
    expectRed: ['vis-reset-hidden-equal'],
    apply: (src) => replaceOnce(src, VIS_EQUAL, 'JSON.stringify(a.visibility) === JSON.stringify(b.visibility)'),
  },
  {
    id: 'vis-no-focus-target',
    what: '欄位顯示面板沒告訴共用 hook 焦點給誰(按下後焦點掉到 body)',
    file: VIS,
    expectRed: ['vis-reset-click-focus', 'vis-order-click-focus'],
    apply: (src) => replaceOnce(src, VIS_FOCUS, 'focusTargets: () => []'),
  },
  {
    id: 'hook-no-focus',
    what: '整批動作後不交焦點(修前:按鈕卸載、焦點掉到 body)',
    file: HOOK,
    expectRed: ['sort-reset-click-focus', 'sort-clear-click-focus', 'sort-clear-cap-focus', 'filter-reset-click-focus', 'filter-clear-click-focus', 'vis-reset-click-focus', 'vis-order-click-focus'],
    apply: (src) => replaceOnce(src, /el\.focus\(\{ preventScroll: true \}\)/, 'void el'),
  },
  {
    id: 'hook-no-announce',
    what: '整批動作後不播報',
    file: HOOK,
    expectRed: ['sort-reset-click-announce', 'sort-clear-click-announce', 'filter-reset-click-announce', 'filter-clear-click-announce', 'vis-reset-click-announce', 'vis-order-click-announce', 'sort-labels-reset-announce', 'sort-labels-clear-announce',
      'vis-labels-reset-announce', 'vis-labels-show-all-announce', 'vis-labels-hide-all-announce'],
    apply: (src) => replaceOnce(src, /const message = notice && isEqual\(value, notice\.after\) \? notice\.text : ''/, "const message = notice ? '' : ''"),
  },
  {
    id: 'sort-labels-swap-aria',
    what: '排序面板每一列的欄位下拉與方向下拉讀屏名稱對調(審查 A 第 2 輪的破法:鍵都有讀到、字放錯位置)',
    file: SORT,
    expectRed: ['sort-labels-field', 'sort-labels-direction', 'sort-labels-defaults'],
    apply: (src) => replaceOnce(replaceOnce(replaceOnce(src, SORT_FIELD_ARIA, 'aria-label={__SWAP_FIELD__}'), SORT_DIRECTION_ARIA, 'aria-label={labels.fieldAriaLabel}'), /__SWAP_FIELD__/, 'labels.directionAriaLabel'),
  },
  {
    id: 'sort-labels-ignored',
    what: '排序面板不理 labels(一律用預設字)',
    file: SORT,
    expectRed: SORT_LABEL_ROWS,
    apply: (src) => replaceOnce(src, SORT_LABELS_RESOLVE, "const labels = useI18nLabels('data-table-sort-manager', DATA_TABLE_SORT_MANAGER_DEFAULT_LABELS)"),
  },
  {
    id: 'vis-labels-ignored',
    what: '欄位顯示面板不理 labels(一律用預設字;= 2026-11-26 前寫死的樣子)',
    file: VIS,
    expectRed: VIS_LABEL_ROWS,
    apply: (src) => replaceOnce(src, VIS_LABELS_RESOLVE, "const labels = useI18nLabels('data-table-column-visibility-panel', DATA_TABLE_COLUMN_VISIBILITY_PANEL_DEFAULT_LABELS)"),
  },
  {
    id: 'filter-row-delete-unnamed',
    what: '篩選面板每一條的刪除鈕都只念「刪除」(修前:一排同名,分不出是哪一條)',
    file: FILTER_GROUP,
    expectRed: ['filter-row-delete-name'],
    apply: (src) => replaceOnce(src, /aria-label=\{`\$\{labels\.deleteCondition\}[^}]*\}`\.trim\(\)\}/, 'aria-label={labels.deleteCondition}'),
  },
  {
    id: 'vis-labels-wrong-key',
    what: '欄位顯示面板標題列的標題讀錯鍵(讀成搜尋框的讀屏名稱;鍵都有接、字放錯位置)',
    file: VIS,
    expectRed: ['vis-labels-title', 'vis-labels-defaults'],
    apply: (src) => replaceOnce(src, VIS_TITLE, '<PopoverTitle>{labels.searchAriaLabel}</PopoverTitle>'),
  },
  {
    id: 'hook-sticky-message',
    what: '播報句在使用者再改之後不清空(下一次同一句不會再唸)',
    file: HOOK,
    expectRed: ['sort-clear-edit-silences', 'filter-clear-edit-silences', 'vis-reset-edit-silences'],
    apply: (src) => replaceOnce(src, /const message = notice && isEqual\(value, notice\.after\) \? notice\.text : ''/, "const message = notice ? notice.text : ''"),
  },
  // ── 寬度(6,2026-11-15 A19)──
  {
    id: 'width-param-ignored',
    what: '三個面板共用的寬度算式不理產品給的 width(畫成預設寬)',
    file: WIDTH_LIB,
    // 三格的寬那一列有一段量「產品把面板設成最窄的 560」:寬度不理就畫成 640,條件列不會讓到底
    expectRed: ['sort-w-param', 'sort-w-floor', 'sort-w-max', 'filter-w-param', 'filter-w-nested-param', 'filter-w-floor', 'filter-w-max', 'filter-cells-range-fits', 'vis-w-param', 'vis-w-floor', 'vis-w-max'],
    apply: (src) => replaceOnce(src, /if \(width != null\) style\.width = /, 'if (false) style.width = '),
  },
  {
    id: 'width-no-floor',
    what: '沒有下限(產品給多窄就畫多窄,列被擠壞)',
    file: WIDTH_LIB,
    expectRed: ['sort-w-floor', 'sort-w-floor-fits', 'filter-w-floor', 'filter-w-floor-fits', 'vis-w-floor', 'vis-w-floor-fits'],
    apply: (src) => replaceOnce(src, /const base = floorCss\(floor\)/, "const base = '0px'"),
  },
  {
    id: 'width-no-viewport-clamp',
    what: '沒有視窗夾限(修前排序面板的病:375px 寬時面板 480、× 出畫面;篩選面板的下限也不再讓位給視窗)',
    file: WIDTH_LIB,
    expectRed: ['sort-w-375', 'filter-w-375', 'vis-w-375', 'filter-w-390-rows', 'filter-w-390-nested-rows', 'filter-w-narrow', 'filter-w-narrow-nested', 'filter-w-narrow-focus', 'filter-w-rows-scroll-only'],
    apply: (src) => replaceOnce(src, /const vp = OVERLAY_VIEWPORT_MAX_WIDTH/, "const vp = '100000px'"),
  },
  {
    id: 'filter-row-no-min',
    what: '修前:視窗比下限窄時條件列跟著面板縮(值欄壓到 0、刪除鈕蓋在下拉上面,捲到底也按不到)',
    file: WIDTH_LIB,
    expectRed: ['filter-w-390-rows', 'filter-w-390-nested-rows', 'filter-w-rows-scroll-only'],
    apply: (src) => replaceOnce(src, FILTER_ROW_MIN, "return '0px'"),
  },
  {
    id: 'filter-cells-no-narrow',
    what: '視窗比下限窄時三格不照順序讓(欄位、條件停在 160 / 120,值被壓到 7.5rem 以下)',
    file: FILTER_GROUP,
    // 第三列也要紅:值那一格剩 26px,輸入框寬 0,滑鼠沒有東西可點
    expectRed: ['filter-w-narrow', 'filter-w-narrow-nested', 'filter-w-narrow-focus', 'filter-w-rows-scroll-only'],
    apply: (src) => replaceOnce(src, FILTER_CELLS_NARROW, 'false'),
  },
  {
    id: 'filter-body-scrolls',
    what: '修前:左右捲的是整個面板主體,「加篩選 / 清除全部」跟著被捲走、不對齊',
    file: FILTER,
    expectRed: ['filter-w-rows-scroll-only'],
    apply: (src) => replaceOnce(src, /<ScrollArea\n[\s\S]*?<\/ScrollArea>/, '<div data-panel-rows="" ref={(root) => { viewportRef.current = root?.closest<HTMLElement>(\'[data-slot="surface-body"]\') ?? null }} className="flex flex-col gap-[var(--layout-space-tight)]">{children}</div>'),
  },
  {
    id: 'filter-rows-scroll-down',
    what: '量字寬的那一格不裁,往下凸 6px:條件列那一層自己能上下捲、冒出直捲軸',
    file: FILTER_GROUP,
    expectRed: ['filter-w-rows-scroll-only'],
    apply: (src) => replaceOnce(src, /invisible h-0 overflow-clip/, 'invisible h-0'),
  },
  {
    id: 'filter-focus-not-revealed',
    what: '修前:窄視窗要左右捲時,鍵盤停到只露一截的控件不捲過去(刪除鈕只剩 1–25px)',
    file: FILTER,
    expectRed: ['filter-w-narrow-focus'],
    apply: (src) => replaceOnce(src, /useRevealSelected\(viewportRef, REVEAL_FOCUSED\)/, 'void REVEAL_FOCUSED'),
  },
  {
    id: 'filter-focus-ring-cut',
    what: '捲到底時刪除鈕貼著邊,焦點框右邊被切',
    file: FILTER_GROUP,
    expectRed: ['filter-w-narrow-focus', 'filter-w-rows-scroll-only'],
    apply: (src) => replaceOnce(src, /className="relative after:pointer-events-none [^"]*"/, 'className="relative"'),
  },
  {
    id: 'filter-click-scrolls',
    what: '用滑鼠點輸入框也當成鍵盤焦點:一按下去整排就左右跳',
    file: 'patterns/horizontal-overflow/horizontal-overflow.tsx',
    expectRed: ['filter-w-narrow-focus'],
    apply: (src) => replaceOnce(src, / && !pointerPressActive\(page\)/, ''),
  },
  {
    id: 'filter-row-min-always',
    what: '條件列恆設最窄寬(桌機的面板畫在下限、又有佔寬度的直捲軸時多一條橫捲軸)',
    file: WIDTH_LIB,
    expectRed: ['filter-w-row-free'],
    apply: (src) => replaceOnce(src, FILTER_ROW_MIN, 'return `calc(${panelFloor} - 2 * var(--layout-space-loose))`'),
  },
  {
    id: 'width-max-ignored',
    what: '不理產品給的 maxWidth',
    file: WIDTH_LIB,
    expectRed: ['sort-w-max', 'filter-w-max', 'vis-w-max'],
    apply: (src) => replaceOnce(src, /maxWidth: maxWidth != null \? `min\(\$\{maxWidth\}px, \$\{vp\}\)` : vp,/, 'maxWidth: vp,'),
  },
  {
    id: 'width-min-ignored',
    what: '不理產品給的 minWidth(下限拉不高)',
    file: WIDTH_LIB,
    expectRed: ['sort-w-min', 'filter-w-min', 'vis-w-min'],
    apply: (src) => replaceOnce(src, /minWidth: `min\(\$\{minWidth != null \? `max\(\$\{base\}, \$\{minWidth\}px\)` : base\}, \$\{vp\}\)`,/, 'minWidth: `min(${base}, ${vp})`,'),
  },
  {
    id: 'width-default-is-floor',
    what: '不傳 width 時把下限當寬寫上去(預設寬變了 = 畫面變了)',
    file: WIDTH_LIB,
    expectRed: ['sort-w-default', 'filter-w-default', 'filter-w-nested-default', 'vis-w-default', 'filter-cells-range-fits'],
    apply: (src) => replaceOnce(src, /\n {2}return style\n/, '\n  if (width == null) style.width = base\n  return style\n'),
  },
  {
    id: 'filter-nested-no-extra',
    what: '篩選面板巢狀模式不加群組外框的差額(width 直接當巢狀寬)',
    file: FILTER,
    expectRed: ['filter-w-nested-param'],
    apply: (src) => replaceOnce(src, /, value\.mode === 'nested' \? `\$\{FILTER_NESTED_EXTRA_PX\}px` : undefined\), \.\.\.style \}\}/, ', undefined), ...style }}'),
  },
  {
    id: 'sort-pre-fix-width',
    what: '排序面板修前:寬寫死 30rem、沒有寬度參數也沒有視窗夾限',
    file: SORT,
    expectRed: ['sort-w-param', 'sort-w-floor', 'sort-w-max', 'sort-w-min', 'sort-w-375'],
    apply: (src) => replaceOnce(src, /style=\{\{ \.\.\.panelWidthStyle\(\{ width, minWidth, maxWidth \}, SORT_PANEL_FLOOR\), \.\.\.style \}\}/, 'style={style}'),
  },
  {
    id: 'filter-pre-fix-width',
    what: '篩選面板修前:只有預設 class 的 640 / 760(有視窗夾限),沒有寬度參數',
    file: FILTER,
    // 三格的寬那一列同上:最窄 560 那一段畫成 640
    expectRed: ['filter-w-param', 'filter-w-nested-param', 'filter-w-floor', 'filter-w-max', 'filter-w-min', 'filter-cells-range-fits'],
    apply: (src) => replaceOnce(src, /style=\{\{ \.\.\.panelWidthStyle\(\{ width, minWidth, maxWidth \}, widthFloor, .*?, \.\.\.style \}\}/, 'style={style}'),
  },
  {
    id: 'vis-pre-fix-width',
    what: '欄位顯示面板修前:只能撐滿外層,沒有寬度參數',
    file: VIS,
    expectRed: ['vis-w-param', 'vis-w-floor', 'vis-w-max', 'vis-w-min'],
    apply: (src) => replaceOnce(src, /style=\{\{ \.\.\.panelWidthStyle\(\{ width, minWidth, maxWidth \}, VISIBILITY_PANEL_FLOOR\), \.\.\.style \}\}/, 'style={style}'),
  },
  {
    id: 'popover-width-ignored',
    what: 'PopoverContent 不理 width 數字(修前:只能寫 className)',
    file: POPOVER,
    expectRed: ['popover-w-px'],
    // 2026-11-24 起 PopoverContent 的 style 是一個物件(高度上限 capHeight + width 數字那一段 + consumer style);拿掉 width 數字那一段
    apply: (src) => replaceOnce(src, /\.\.\.\(typeof width === "number" \? \{ width: `\$\{width\}px`, maxWidth: OVERLAY_VIEWPORT_MAX_WIDTH \} : null\),/, ''),
  },
  {
    id: 'popover-width-no-clamp',
    what: 'PopoverContent width 數字沒有視窗夾限',
    file: POPOVER,
    expectRed: ['popover-w-375'],
    // 只動 width 數字那一段(2026-12-02 起 minWidth 那一段也帶同一個夾限,錨點要寫到 width 才唯一)
    apply: (src) => replaceOnce(src, /(\{ width: `\$\{width\}px`), maxWidth: OVERLAY_VIEWPORT_MAX_WIDTH \} : null\)/, '$1 } : null)'),
  },
  {
    id: 'popover-minwidth-ignored',
    what: 'PopoverContent 不理 minWidth(修前:沒有這個參數,跟內容的浮層裝窄內容就比選單下限窄)',
    file: POPOVER,
    expectRed: ['popover-w-min'],
    apply: (src) => replaceOnce(src, /\.\.\.\(minWidth != null \? \{ minWidth: `\$\{minWidth\}px`, maxWidth: OVERLAY_VIEWPORT_MAX_WIDTH \} : null\),/, ''),
  },
  {
    id: 'popover-hug-ignored',
    what: 'PopoverContent width="hug" 不作用(停在預設 18rem,面板被外層裁掉)',
    file: POPOVER,
    // minWidth 兩格也站在 hug 上:不跟內容 → 停在 18rem,240 那格與「內容比 240 窄」的對照格一起紅;390 寬的篩選面板也停在 18rem,條件列捲不到
    expectRed: ['popover-w-hug', 'popover-w-min', 'popover-w-min-control', 'filter-w-390-rows', 'filter-w-390-nested-rows', 'filter-w-narrow', 'filter-w-narrow-nested'],
    apply: (src) => replaceOnce(src, /width === "hug" && "w-auto",/, 'false,'),
  },
  // ── 打開時焦點落點(7,2026-12-10 BL-386):各把一處改回修前 ──
  {
    id: 'vis-search-outside-body',
    what: '欄位顯示面板修前:搜尋框那一區沒標 data-popover-body → 打開落在清單第一列的拖曳把手',
    file: VIS,
    expectRed: ['vis-open-landing'],
    apply: (src) => replaceOnce(src, VIS_SEARCH_BODY_MARK, '$1'),
  },
  {
    id: 'sort-body-unmarked',
    what: '排序面板修前:body 是裸 SurfaceBody(沒有 data-popover-body)→ 一條都沒有時打開落在標題列「恢復預設」',
    file: SORT,
    // 有條件列時不紅:可以填的欄位優先(BL-1450),整個浮層找也先找到「排序欄位」
    expectRed: ['sort-empty-landing', 'sort-gone-all', 'sort-gone-field-prev', 'sort-gone-next', 'sort-gone-open', 'sort-remove-last-one', 'sort-remove-next', 'sort-remove-prev'],
    apply: (src) => replaceOnce(src, PANEL_BODY_OPEN, '<PopoverBody$1 data-popover-body={undefined} className="flex flex-col gap-[var(--layout-space-tight)]">'),
  },
  {
    id: 'filter-first-row-late',
    what: '篩選面板修前:沒有條件時,第一列與帶入欄位的那一列都在打開之後才補→ 第一次打開焦點落在「加篩選」',
    file: FILTER,
    expectRed: ['filter-first-landing', 'filter-first-nested-landing', 'filter-first-prefill-landing'],
    // 弄壞法是「真的晚一拍」,不是改成 useEffect:React 19 的 useEffect 在打開焦點之前就跑完,改成它弄不壞(2026-12-30 雲端紅);晚一個 task 兩版 React 都壞
    apply: (src) => replaceOnce(replaceOnce(src, FILTER_FIRST_ROW, '$1lateByOneTask$2'), FILTER_PREFILL, '$1lateByOneTask$2') + LATE_BY_ONE_TASK,
  },
  {
    id: 'filter-prefill-late',
    what: '只有第一列及時補、帶入欄位的那一列還是晚一輪 → 焦點先落在空白列,再被換掉',
    file: FILTER,
    expectRed: ['filter-first-prefill-landing'],
    apply: (src) => replaceOnce(src, FILTER_PREFILL, '$1React.useEffect$2'),
  },
  {
    id: 'filter-prefill-after-blank',
    what: '修前:帶入欄位時先補一條空白的、再換成帶入的那一條 → 打開一次通知兩次',
    file: FILTER,
    expectRed: ['filter-first-prefill-landing'],
    apply: (src) => replaceOnce(src, /initialMountDoneRef\.current = true\n(\s*const cond)/, '$1'),
  },
  {
    // 取代「篩選面板 body 沒標 data-popover-body」:可以填的欄位優先之後(BL-1450),整個浮層找也先找到第一列的欄位下拉,拿掉標記落點不變;這個面板打開時一定有一列條件,沒有「一條都沒有」的情境
    id: 'open-focus-dropdown-not-field',
    what: '共用的開啟落點不把下拉當成可以填的欄位:排序面板停在拖曳把手,篩選面板越過「篩選欄位」停到後面的值輸入框',
    file: 'lib/focus-after-trigger.ts',
    // filter-w-narrow-focus 連帶:一打開就停在後面的值輸入框,窄視窗下整排為了露出它先往右捲
    expectRed: ['filter-open-landing', 'filter-w-narrow-focus', 'sort-open-landing'],
    apply: (src) => replaceOnce(src, /(const OPEN_FOCUS_FIELDS = 'input,textarea,select),\[role="combobox"\]/, '$1'),
  },
  {
    id: 'sort-remove-no-relay',
    what: '排序面板修前:刪一條不管焦點(握著焦點的那顆跟著那一條消失 → body)',
    file: SORT,
    expectRed: ['sort-gone-all', 'sort-gone-field-prev', 'sort-gone-next', 'sort-gone-open', 'sort-remove-last-one', 'sort-remove-next', 'sort-remove-prev'],
    apply: (src) => replaceOnce(src, /\n {2}usePanelRemovalRelay\(ref\)/, ''),
  },
  {
    id: 'filter-remove-no-relay',
    what: '篩選面板修前:一條條件不見時不管焦點(平鋪與群組裡同一個元件)',
    file: FILTER_GROUP,
    expectRed: ['filter-gone-all', 'filter-gone-field', 'filter-gone-field-prev', 'filter-gone-in-group', 'filter-gone-last-in-group', 'filter-gone-next', 'filter-nested-remove-last-in-group', 'filter-nested-remove-next', 'filter-nested-remove-stays-in-group', 'filter-remove-cap', 'filter-remove-last-one', 'filter-remove-next', 'filter-remove-prev', 'filter-remove-skips-tags', 'filter-renew-next', 'filter-renew-same'],
    apply: (src) => replaceOnce(src, /usePanelRemovalRelay\(ref\)(\n {2}const colInfo)/, '$1'),
  },
  {
    id: 'filter-remove-lands-on-tag',
    what: '刪一條用 DS 預設的移除記號找落點(下一條的篩選值是標籤時,落到標籤的 × 上)',
    file: PANEL_REMOVAL,
    expectRed: ['filter-remove-skips-tags'],
    apply: (src) => replaceOnce(src, /const ROW = '\[data-panel-row-remove\]'/, "const ROW = '[data-panel-row-remove], [data-collection-remove]'"),
  },
  {
    id: 'filter-group-remove-no-relay',
    what: '群組裡少一條時不找同群組的下一條,直接落在「加入巢狀篩選」',
    file: PANEL_REMOVAL,
    expectRed: ['filter-gone-in-group', 'filter-nested-remove-next', 'filter-nested-remove-stays-in-group'],
    apply: (src) => replaceOnce(src, /box && spotIn\(box, item, ROW\)/, 'null'),
  },
  {
    id: 'filter-group-remove-crosses-group',
    what: '群組裡刪掉最後一條時跳到下一個群組(接力的範圍寫成整個面板)',
    file: PANEL_REMOVAL,
    expectRed: ['filter-gone-in-group', 'filter-gone-last-in-group', 'filter-nested-remove-last-in-group', 'filter-nested-remove-stays-in-group'],
    apply: (src) => replaceOnce(src, /spotIn\(box, item, ROW\)/, 'spotIn(body, item, ROW)'),
  },
  {
    id: 'filter-remove-group-no-relay',
    what: '篩選面板修前:一個群組不見時不管焦點',
    file: FILTER_GROUP,
    expectRed: ['filter-remove-group-next', 'filter-remove-group-prev', 'filter-remove-group-last-one'],
    apply: (src) => replaceOnce(src, /usePanelRemovalRelay\(ref\)(\n {2}return \(\n)/, '$1'),
  },
  {
    id: 'panel-gone-no-relay',
    what: '修前:一條、一個群組從外面拿掉時不管焦點',
    file: PANEL_REMOVAL,
    expectRed: ['filter-gone-all', 'filter-gone-conjunction', 'filter-gone-field', 'filter-gone-field-prev', 'filter-gone-group', 'filter-gone-group-conjunction', 'filter-gone-group-prev', 'filter-gone-groups', 'filter-gone-in-group', 'filter-gone-last-in-group', 'filter-gone-next', 'filter-gone-next-empty-group', 'filter-nested-remove-last-in-group', 'filter-nested-remove-next', 'filter-nested-remove-stays-in-group', 'filter-remove-cap', 'filter-remove-group-last-one', 'filter-remove-group-next', 'filter-remove-group-prev', 'filter-remove-last-one', 'filter-remove-next', 'filter-remove-prev', 'filter-remove-skips-tags', 'filter-renew-group', 'filter-renew-next', 'filter-renew-same', 'sort-gone-all', 'sort-gone-field-prev', 'sort-gone-next', 'sort-gone-open', 'sort-remove-last-one', 'sort-remove-next', 'sort-remove-prev'],
    apply: (src) => replaceOnce(src, /if \(!item \|\| !body\) return/, 'if (item) return'),
  },
  {
    id: 'panel-gone-lands-on-remove',
    what: '從外面拿掉時一律落在刪除鈕(使用者在欄位上,再按一下就刪錯)',
    file: PANEL_REMOVAL,
    expectRed: ['filter-gone-conjunction', 'filter-gone-field', 'filter-gone-field-prev', 'filter-gone-group', 'filter-gone-group-conjunction', 'filter-gone-in-group', 'filter-gone-next-empty-group', 'filter-renew-same', 'sort-gone-field-prev', 'sort-gone-open'],
    apply: (src) => replaceOnce(src, /const field = !onRemove && /, 'const field = false && '),
  },
  {
    id: 'panel-gone-crosses-group',
    what: '面板裡不分群組:一律在整個面板裡找下一條的垃圾桶',
    file: PANEL_REMOVAL,
    expectRed: ['filter-gone-group-prev', 'filter-gone-in-group', 'filter-gone-last-in-group', 'filter-gone-next-empty-group', 'filter-nested-remove-last-in-group', 'filter-nested-remove-stays-in-group', 'filter-remove-group-prev'],
    apply: (src) => replaceOnce(replaceOnce(src, /const box = item\.closest<HTMLElement>\(BOX\)/, 'const box = null'), /body\.querySelector\(BOX\) \? GROUP : ROW/, 'ROW'),
  },
  {
    id: 'panel-gone-steals-focus',
    what: '拿掉的是別條也搬焦點',
    file: PANEL_REMOVAL,
    expectRed: ['filter-gone-other', 'filter-nested-remove-next', 'filter-remove-group-next', 'filter-remove-skips-tags', 'filter-renew-next', 'sort-reset-click-focus'],
    apply: (src) => replaceOnce(src, /relayDetachingItem\(item, \(\) => \[\], body, (\(\) => \{[\s\S]*?\n {6}\}), \{ preventScroll: !onRemove \}\)/, 'const landing = $1; queueMicrotask(() => landing()?.focus())'),
  },
  {
    id: 'panel-renew-lands-first',
    what: '整份換了編號、原本的一條都不剩時接到第一條(修前)',
    file: PANEL_REMOVAL,
    expectRed: ['filter-renew-group', 'filter-renew-next', 'filter-renew-same'],
    apply: (src) => replaceOnce(src, /order\.some\(\(el\) => el\.isConnected\) \? (before\.filter\(\(el\) => el\.isConnected\)\.length) : before\.length/, '$1'),
  },
  {
    id: 'panel-gone-lands-on-conjunction',
    what: '落點把「且 / 或」當成那一條的欄位',
    file: PANEL_REMOVAL,
    expectRed: ['filter-gone-field-prev'],
    apply: (src) => replaceOnce(src, / > :not\(\[data-panel-conjunction\]\)/, ''),
  },
  {
    id: 'panel-gone-conjunction-lost',
    what: '第一條從外面拿掉、第二條的「且 / 或」跟著不見時不管焦點',
    file: FILTER_GROUP,
    expectRed: ['filter-gone-conjunction', 'filter-gone-group-conjunction'],
    apply: (src) => replaceOnce(src, /usePanelRemovalRelay\(ref\)(\n  return <div ref=\{ref\} \{\.\.\.props\})/, '$1'),
  },
  {
    id: 'vis-gone-no-relay',
    what: '修前:可排序清單的一列從外面拿掉時不管焦點',
    file: 'components/SortableList/sortable-list.tsx',
    expectRed: ['vis-gone-all', 'vis-gone-next', 'vis-gone-prev'],
    apply: (src) => replaceOnce(src, /if \(row && list\) relayDetachingItem/, 'if (row && !list) relayDetachingItem'),
  },
  {
    id: 'eval-empty-array-is-value',
    what: '修前:空陣列不算空(清空後的多選 / 多人格篩「沒有設定」找不到、選了又取消的值還算填了)',
    file: TREE,
    expectRed: ['eval-not-set', 'eval-set', 'eval-empty-list-value'],
    apply: (src) => replaceOnce(src, EMPTY_CELL, "return value === null || value === undefined || value === ''"),
  },
  {
    id: 'eval-blank-number-is-zero',
    what: '修前:空白的數字格用 Number() 直接轉 = 0',
    file: TREE,
    expectRed: ['eval-blank-number'],
    apply: (src) => replaceOnce(src, CELL_NUMBER, 'return Number(value)'),
  },
  {
    id: 'eval-date-needs-precision',
    what: '修前:條件沒帶 datePrecision 就比字串,不看欄定義',
    file: TREE,
    expectRed: ['eval-date-no-precision'],
    apply: (src) => replaceOnce(src, /const c = known \? known\.filled : child/, 'const c = child'),
  },
  {
    id: 'eval-date-by-looks',
    what: '長得像日期就照日期比(不看欄型)',
    file: TREE,
    expectRed: ['eval-text-stays-text'],
    apply: (src) => replaceOnce(src, /cellValue instanceof Date \|\| filterValue instanceof Date/, '(/^\\d{4}-\\d{2}-\\d{2}/.test(String(cellValue)) && /^\\d{4}-\\d{2}-\\d{2}/.test(String(filterValue)))'),
  },
  {
    id: 'eval-date-only-as-utc',
    what: '修前:只有日期的字串當成 UTC 午夜讀',
    file: 'components/DataTable/lib/column-sorting.ts',
    expectRed: ['eval-date-local-day'],
    apply: (src) => replaceOnce(src, /new Date\(\/\^\\d\{4\}-\\d\{2\}-\\d\{2\}\$\/\.test\(value\) \? `\$\{value\}T00:00:00` : value\)/, 'new Date(value)'),
  },
  {
    id: 'filter-cells-fixed',
    what: '修前:欄位 160 不讓,值不夠寬,「介於」的兩個日期被截',
    file: FILTER_GROUP,
    expectRed: ['filter-cells-range-fits', 'filter-w-narrow', 'filter-w-narrow-nested'],
    apply: (src) => replaceOnce(src, /const FIELD_MIN = '6\.625rem'/, "const FIELD_MIN = '10rem'"),
  },
  {
    id: 'filter-operator-keeps-width',
    what: '條件 120 不讓:最窄的面板裡,值少 4px',
    file: FILTER_GROUP,
    expectRed: ['filter-cells-range-fits', 'filter-w-narrow', 'filter-w-narrow-nested'],
    apply: (src) => replaceOnce(src, /const OPERATOR_MIN = '7\.25rem'/, "const OPERATOR_MIN = '7.5rem'"),
  },
  {
    id: 'filter-value-fit-too-wide',
    what: '值照日期區間間距 12 時的 258 拿:寬鬆密度的英文「Due date」差 3px 被截',
    file: FILTER_GROUP,
    expectRed: ['filter-cells-range-fits'],
    apply: (src) => replaceOnce(src, /const VALUE_FIT = '15\.375rem'/, "const VALUE_FIT = '16.125rem'"),
  },
  {
    id: 'filter-conjunction-fixed-width',
    what: '修前:「且 / 或」那一欄固定 80',
    file: FILTER_GROUP,
    expectRed: ['filter-cells-range-fits'],
    apply: (src) => replaceOnce(src, /\{ maxWidth: '5rem', /, "{ width: '5rem', "),
  },
  {
    id: 'filter-conjunction-own-text',
    what: '「且 / 或」那一欄照自己那一列的字寬:每一列不一樣寬',
    file: FILTER_GROUP,
    expectRed: ['filter-cells-aligned', 'filter-cells-switch', 'filter-w-narrow', 'filter-w-narrow-nested', 'filter-w-rows-scroll-only'],
    apply: (src) => replaceOnce(src, /data-fit=\{[^}]*\}\\n\$\{[^}]*\}`\}/, "data-fit=\"\""),
  },
  {
    id: 'filter-where-stretches-column',
    what: '「當」的字也撐開那一欄:換成較寬的字時第一列不齊',
    file: FILTER_GROUP,
    expectRed: ['filter-cells-aligned'],
    apply: (src) => replaceOnce(src, /className="w-0 whitespace-nowrap"/, 'className="whitespace-nowrap"'),
  },
  {
    id: 'filter-cells-by-condition',
    what: '只有「介於」那一條讓寬:各條對不齊,換條件欄位就跳',
    file: FILTER_GROUP,
    expectRed: ['filter-cells-aligned', 'filter-cells-switch'],
    apply: (src) => replaceOnce(src, /\['--filter-tracks' as string\]: layout\[/, "['--filter-tracks' as string]: filterRowLayout([condition], filterableColumns)["),
  },
  {
    id: 'filter-cells-always-range',
    what: '沒有「介於」也換排法:平常的欄位名跟著變窄',
    file: FILTER_GROUP,
    expectRed: ['filter-cells-plain', 'filter-cells-switch', 'filter-w-narrow', 'filter-w-narrow-nested'],
    apply: (src) => replaceOnce(src, /\? RANGE_LAYOUT : PLAIN_LAYOUT/, '? RANGE_LAYOUT : RANGE_LAYOUT'),
  },
  {
    id: 'filter-cells-switch-remounts',
    what: '換排法時整組重新掛上,焦點掉了',
    file: FILTER_GROUP,
    expectRed: ['filter-cells-switch'],
    apply: (src) => replaceOnce(src, /<FieldControlGroup width="fill"/, '<FieldControlGroup key={layout.tracks} width="fill"'),
  },
  {
    id: 'filter-cells-gap',
    what: '格子沒有撐滿軌道:往左疊框線後右邊空 1px',
    file: FILTER_GROUP,
    // 每一列的條件與值都少 1px:量寬的四列都看得到,剛好放得下的「含其中之一」也被截
    expectRed: ['filter-cells-aligned', 'filter-cells-plain', 'filter-cells-range-fits', 'filter-cells-switch', 'filter-w-narrow', 'filter-w-narrow-nested'],
    apply: (src) => replaceOnce(src, /const CELL = '!w-auto !min-w-0'/, "const CELL = '!min-w-0'"),
  },
  {
    id: 'filter-time-column-listed',
    what: '修前:只有時間的欄也列出來(條件是日期的,永遠 0 筆)',
    file: FILTER_GROUP,
    expectRed: ['filter-no-time-column'],
    apply: (src) => replaceOnce(src, /\(!col\.closed && canStartColumnFilter\(col\)\) \|\| col\.id === usedField/, '!col.closed || col.id === usedField'),
  },
  {
    id: 'filter-saved-time-column-dropped',
    what: '只有時間的欄一律不列,存下來的條件那一列變空白',
    file: FILTER_GROUP,
    expectRed: ['filter-saved-time-column'],
    apply: (src) => replaceOnce(src, /\(!col\.closed && canStartColumnFilter\(col\)\) \|\| col\.id === usedField/, 'col.closed ? col.id === usedField : canStartColumnFilter(col)'),
  },
  {
    id: 'filter-closed-column-listed',
    what: '關掉篩選的欄照樣列在欄位清單裡',
    file: FILTER_GROUP,
    expectRed: ['filter-no-closed-column'],
    apply: (src) => replaceOnce(src, /!col\.closed && canStartColumnFilter\(col\)/, 'canStartColumnFilter(col)'),
  },
  {
    id: 'filter-saved-closed-column-dropped',
    what: '修前:關掉篩選的欄整欄拿掉,存下來的條件那一列露出欄的代號、值空白又停用',
    file: 'components/DataTable/data-table-filter-panel.tsx',
    expectRed: ['filter-saved-closed-column'],
    apply: (src) => replaceOnce(src, /    if \(!type\) continue\n/, '    if (!type || !columnAllowsFilter(col)) continue\n'),
  },
  {
    id: 'eval-empty-list-complete',
    what: '修前:條件的值是 [] 時還算填齊了',
    file: TREE,
    expectRed: ['eval-empty-list-value'],
    apply: (src) => replaceOnce(src, COMPLETE_VALUE, "return c.value !== '' && c.value !== null && c.value !== undefined"),
  },
  {
    id: 'path-filter-one-name',
    what: '修前:篩選面板只認自己交出來的欄名,表格的 owner_name 顯示空白、帶不進來',
    file: FILTER_GROUP,
    expectRed: ['path-filter-saved', 'path-filter-prefill'],
    apply: (src) => replaceOnce(src, / \?\? columns\.find\(\(c\) => c\.tableId === field\)/, ''),
  },
  {
    id: 'path-prefill-renames',
    what: '欄頭選單帶進來的欄名原樣交出去(同一欄有時叫 owner.name、有時叫 owner_name)',
    file: FILTER,
    expectRed: ['path-filter-prefill'],
    apply: (src) => replaceOnce(src, /field: colInfo\.id,/, 'field: prefilledColumnId,'),
  },
  {
    id: 'path-sort-unknown-id',
    what: '修前:排序面板交出 owner.name,表格不認、按了不會排',
    file: SORT,
    expectRed: ['path-sort-ids', 'path-sort-both'], // 面板只認 owner.name:存過的 owner_name 變成認不出的第二列
    apply: (src) => replaceOnce(src, /const id = getTableColumnId\(col\)/, 'const id = (void getTableColumnId, getColumnId(col))'),
  },
  {
    id: 'path-sort-saved-blank',
    what: '存過的 owner.name 在排序面板認不出是哪一欄',
    file: SORT,
    expectRed: ['path-sort-saved', 'path-sort-both'],
    apply: (src) => replaceOnce(src, /if \(sorting\.every\(\(s\) => known\(s\.id\)\)\) return sorting/, 'if (sorting.length) return sorting'),
  },
  {
    id: 'path-sort-twice',
    what: '同一欄的兩個名字都存過時,排序面板列出兩個「負責人」',
    file: SORT,
    expectRed: ['path-sort-both'],
    apply: (src) => replaceOnce(src, /id !== s\.id && sorting\.some\(\(other\) => other\.id === id\) \? \[\] : /, ''),
  },
]

const HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { Popover, PopoverTrigger, PopoverContent, PopoverHeader, PopoverTitle, PopoverBody, PopoverFooter } from '@/design-system/components/Popover/popover'
import { Button } from '@/design-system/components/Button/button'
import { DataTableSortManager, DATA_TABLE_SORT_MANAGER_DEFAULT_LABELS } from '@/design-system/components/DataTable/data-table-sort-manager'
import { DataTableFilterPanel } from '@/design-system/components/DataTable/data-table-filter-panel'
import { evaluateTree, isFilterTreeActive } from '@/design-system/components/DataTable/filter-tree'
import { OPERATOR_REGISTRY } from '@/design-system/components/DataTable/filter-operators'
import { DataTableColumnVisibilityPanel, DATA_TABLE_COLUMN_VISIBILITY_PANEL_DEFAULT_LABELS } from '@/design-system/components/DataTable/data-table-column-visibility-panel'

const SORT_COLS = [
  { accessorKey: 'priority', header: '優先級' },
  { accessorKey: 'dueDate', header: '到期日' },
  { accessorKey: 'updatedAt', header: '更新時間' },
]
// 巢狀路徑沒給 id:面板與欄定義寫 owner.name,表格認 owner_name
const PATH_COLS = [{ accessorKey: 'name', header: '名稱', meta: { type: 'string', filterable: true } }, { accessorKey: 'owner.name', header: '負責人', meta: { type: 'string', filterable: true } }]
const PATH_COND = (id, field) => ({ kind: 'cond', id, field, op: 'contains', value: '林' })
const SAVED_SORT = [{ id: 'priority', desc: true }, { id: 'dueDate', desc: false }]
const FILTER_COLS = [
  { accessorKey: 'name', header: '名稱', meta: { type: 'string', filterable: true } },
  { accessorKey: 'category', header: '類別', meta: { type: 'select', filterable: true, options: [{ value: 'Electronics', label: 'Electronics' }, { value: 'Furniture', label: 'Furniture' }] } },
  { accessorKey: 'standup', header: '站立會議', meta: { type: 'time', filterable: true } },
]
// 關掉篩選的欄:兩種寫法各一欄
const CLOSED_COLS = [...FILTER_COLS,
  { accessorKey: 'code', header: '代號', enableColumnFilter: false, meta: { type: 'string' } },
  { accessorKey: 'note', header: '備註', meta: { type: 'string', filterable: false } }]
const SAVED_FILTER = { mode: 'flat', conjunction: 'and', children: [{ kind: 'cond', id: 'c1', field: 'category', op: 'is', value: ['Electronics'] }] }
const MODIFIED_FILTER = { mode: 'flat', conjunction: 'and', children: [{ kind: 'cond', id: 'c1', field: 'category', op: 'is', value: ['Furniture'] }] }
const EMPTY_FILTER = { mode: 'flat', conjunction: 'and', children: [] }
const NESTED_FILTER = { mode: 'nested', conjunction: 'and', children: [{ kind: 'group', id: 'g1', conjunction: 'or', children: [{ kind: 'cond', id: 'c2', field: 'category', op: 'is', value: ['Electronics'] }] }] }
// (8) 單條刪除:值就是名字,刪掉哪一條看值就知道
const NAME_COND = (id) => ({ kind: 'cond', id, field: 'name', op: 'contains', value: id })
const FLAT = (...ids) => ({ mode: 'flat', conjunction: 'and', children: ids.map(NAME_COND) })
const NESTED = (...groups) => ({ mode: 'nested', conjunction: 'and', children: groups.map((ids, i) => ({ kind: 'group', id: 'g' + i, conjunction: 'or', children: ids.map(NAME_COND) })) })
// (6) 視窗縮窄:每一種欄型 × 每一個運算子各一條(日期另有含時間的一欄);值留空 = 剛選好欄位、還沒填
const EVERY_OP_COLS = [...Object.keys(OPERATOR_REGISTRY).map((type) => ({ accessorKey: type, header: type, meta: { type, filterable: true } })),
  { accessorKey: 'datetime', header: 'datetime', meta: { type: 'date', includeTime: true, filterable: true } }]
const EVERY_OP = EVERY_OP_COLS.flatMap(({ accessorKey, meta }) => OPERATOR_REGISTRY[meta.type].map(({ op }) => ({ kind: 'cond', id: accessorKey + ':' + op, field: accessorKey, op, value: '' })))
const RANGE = [{ kind: 'cond', id: 'r1', field: 'date', op: 'is_between', value: ['2020-02-02', '2020-02-02'] }, { kind: 'cond', id: 'r2', field: 'multiSelect', op: 'has_any_of', value: [] }]
const NAME_LIKE = { kind: 'cond', id: 'r3', field: 'string', op: 'contains', value: '客訴' }
const EN_COLS = EVERY_OP_COLS.map((c) => (c.accessorKey === 'date' ? { ...c, header: 'Due date' } : c))
const EN_CONJUNCTION = { where: 'Where', and: 'And', or: 'Or', operatorLabels: { is_between: 'is between' } }
// (9) 篩選求值:回傳命中的列名
window.__matched = (tree, rows, meta) => { const columns = meta && [{ id: 'v', meta }]; return rows.filter((row) => evaluateTree(tree, row, columns)).map((row) => row.row) }
window.__everyOp = EVERY_OP.map((c) => c.id)
window.__treeActive = (tree) => isFilterTreeActive(tree)
const VIS_COLS = [
  { id: 'key', label: '鍵值' },
  { id: 'summary', label: '摘要' },
  { id: 'status', label: '狀態' },
  { id: 'dueDate', label: '到期日' },
  { id: 'updatedAt', label: '更新時間' },
]
// 產品預設:「更新時間」不顯示(沒寫 = 顯示)
const SAVED_VIS = { updatedAt: false }
// 欄位定義把「鍵值」寫在第二個(它是鎖定欄)
const VIS_COLS_KEY_SECOND = ${JSON.stringify(VIS_IDS_KEY_SECOND)}.map((id) => VIS_COLS.find((c) => c.id === id))
const VIS_SAVED_ORDER = ${JSON.stringify(VIS_SAVED_ORDER)}
const VIS_DRAGGED_ORDER = ${JSON.stringify(VIS_DRAGGED_ORDER)}
const VIS_SYSTEM_COL = ${JSON.stringify(VIS_SYSTEM_COL)}

const SCENES = {
  'sort-modified':  { panel: 'sort', value: [{ id: 'updatedAt', desc: true }], def: SAVED_SORT },
  'sort-equal':     { panel: 'sort', value: SAVED_SORT, def: SAVED_SORT },
  'sort-nodefault': { panel: 'sort', value: [{ id: 'dueDate', desc: false }] },
  'sort-empty':     { panel: 'sort', value: [], def: SAVED_SORT },
  'sort-off':       { panel: 'sort', value: [{ id: 'dueDate', desc: false }], clearable: false },
  'sort-cap':       { panel: 'sort', value: [{ id: 'priority', desc: true }, { id: 'dueDate', desc: false }, { id: 'updatedAt', desc: true }] },
  // 排序面板 labels:兩列(升冪一列、降冪一列)、與預設不同(「恢復預設」與「清除全部」都在)→ 每個位置都有字可量
  'sort-labels':         { panel: 'sort', value: [{ id: 'dueDate', desc: false }, { id: 'updatedAt', desc: true }], def: SAVED_SORT, labels: ${JSON.stringify(SORT_LABELS_EN)} },
  'sort-labels-default': { panel: 'sort', value: [{ id: 'dueDate', desc: false }, { id: 'updatedAt', desc: true }], def: SAVED_SORT },
  'filter-modified':  { panel: 'filter', value: MODIFIED_FILTER, def: SAVED_FILTER },
  'filter-equal':     { panel: 'filter', value: SAVED_FILTER, def: SAVED_FILTER },
  'filter-nodefault': { panel: 'filter', value: MODIFIED_FILTER },
  // 空樹 + maxConditions=0:初次掛載不自動加空列 = 真的沒有東西可清
  'filter-empty':     { panel: 'filter', value: EMPTY_FILTER, def: SAVED_FILTER, maxConditions: 0 },
  // (7) 沒有條件時第一次打開:面板自己補第一列(平面、進階分組;另一則由儲存格 ⌄ 帶入欄位)
  'filter-first':         { panel: 'filter', value: EMPTY_FILTER },
  'filter-first-nested':  { panel: 'filter', value: { ...EMPTY_FILTER, mode: 'nested' } },
  'filter-first-prefill': { panel: 'filter', value: EMPTY_FILTER, prefill: 'category' },
  'path-filter':  { panel: 'filter', cols: PATH_COLS, value: { mode: 'flat', conjunction: 'and', children: [PATH_COND('p1', 'owner.name'), PATH_COND('p2', 'owner_name')] } },
  'path-prefill': { panel: 'filter', cols: PATH_COLS, value: { mode: 'flat', conjunction: 'and', children: [PATH_COND('p1', 'name')] }, prefill: 'owner_name' },
  'path-sort':    { panel: 'sort', cols: PATH_COLS, value: [{ id: 'owner.name', desc: false }] },
  'path-sort-both': { panel: 'sort', cols: PATH_COLS, value: [{ id: 'owner.name', desc: false }, { id: 'name', desc: false }, { id: 'owner_name', desc: true }] },
  'path-sort-new': { panel: 'sort', cols: PATH_COLS.slice(1), value: [] },
  // 之前存下來、用了只有時間的欄的條件
  'filter-saved-time': { panel: 'filter', value: { mode: 'flat', conjunction: 'and', children: [{ kind: 'cond', id: 'c0', field: 'standup', op: 'is_set', value: '' }] } },
  // 之前存下來的條件用了後來關掉篩選的欄;第三條用一般的欄,量它的欄位清單
  'filter-saved-closed': { panel: 'filter', cols: CLOSED_COLS, value: { mode: 'flat', conjunction: 'and', children: [
    { kind: 'cond', id: 'k1', field: 'code', op: 'contains', value: 'A1' }, { kind: 'cond', id: 'k2', field: 'note', op: 'contains', value: '急件' }, NAME_COND('甲')] } },
  'filter-off':       { panel: 'filter', value: MODIFIED_FILTER, clearable: false },
  'filter-remove':     { panel: 'filter', value: FLAT('甲', '乙', '丙') },
  // 第二條的篩選值是兩個標籤(各有自己的 ×)
  'filter-remove-tags': { panel: 'filter', value: { ...FLAT('甲'), children: [NAME_COND('甲'), { kind: 'cond', id: 't', field: 'category', op: 'is', value: ['Electronics', 'Furniture'] }] } },
  'filter-remove-one': { panel: 'filter', value: FLAT('甲') },
  'filter-remove-cap': { panel: 'filter', value: FLAT('甲'), maxConditions: 1 },
  'filter-remove-nested':       { panel: 'filter', value: NESTED(['甲', '乙'], ['丙']) },
  'filter-remove-group':        { panel: 'filter', value: NESTED([], ['丙', '丁'], []) },
  'filter-remove-group-one':    { panel: 'filter', value: NESTED([]) },
  // 打開了「更新時間」、收起了「到期日」→ 與預設不同
  'vis-modified':  { panel: 'vis', value: { updatedAt: true, dueDate: false }, def: SAVED_VIS },
  // 只收起了一欄預設沒寫到的欄(到期日;預設沒寫 = 顯示)→ 與預設不同(按下去會把到期日打開)
  'vis-modified-unlisted': { panel: 'vis', value: { updatedAt: false, dueDate: false }, def: SAVED_VIS },
  // 與預設一樣,只是多寫了一個 key: true(沒寫 = 顯示,應視為一樣)
  'vis-equal':     { panel: 'vis', value: { key: true, updatedAt: false }, def: SAVED_VIS },
  // 收起了幾欄、但產品沒給預設
  'vis-nodefault': { panel: 'vis', value: { dueDate: false, updatedAt: false } },
  // ── 順序(2026-11-15 B12):order = consumer 的 columnOrder(沒寫 = columns 定義順序;onColumnOrderChange 一律接上 —— 兩個必填)──
  // 顯示與預設相同,只把「到期日」拖到「摘要」前面;沒傳 defaultColumnOrder → 預設 = columns 定義順序
  'vis-order-only':    { panel: 'vis', value: { updatedAt: false }, def: SAVED_VIS, locked: ['key'], order: VIS_DRAGGED_ORDER },
  // 顯示與順序都改過、產品存了 defaultColumnOrder;consumer 的 columnOrder 最前面還有一個面板沒列的選取欄
  'vis-order-default': { panel: 'vis', value: { updatedAt: true, dueDate: false }, def: SAVED_VIS, defOrder: [VIS_SYSTEM_COL, ...VIS_SAVED_ORDER], locked: ['key'],
    order: [VIS_SYSTEM_COL, 'key', 'updatedAt', 'summary', 'status', 'dueDate'] },
  // 欄位定義把鎖定欄寫在第二個;顯示與預設相同、順序被拖過
  'vis-order-locked':  { panel: 'vis', cols: VIS_COLS_KEY_SECOND, value: { updatedAt: false }, def: SAVED_VIS, locked: ['key'], order: VIS_DRAGGED_ORDER },
  // 只傳 defaultColumnOrder(不傳 defaultVisibility = 預設全部顯示):順序與預設相同、收起了「到期日」
  'vis-order-default-only': { panel: 'vis', value: { dueDate: false }, defOrder: VIS_SAVED_ORDER, locked: ['key'], order: VIS_SAVED_ORDER },
  // 拖過,但兩個預設都沒傳
  'vis-order-nodefault': { panel: 'vis', value: {}, locked: ['key'], order: VIS_DRAGGED_ORDER },
  // ── labels(5b,2026-11-26 E9):收起「到期日」(一列眼睛閉、其餘開;底部是「顯示全部」)、與預設不同(「恢復預設」在)、鍵值鎖定(沒有把手)→ 每個位置都有字可量 ──
  'vis-labels':         { panel: 'vis', value: { dueDate: false }, def: SAVED_VIS, locked: ['key'], labels: ${JSON.stringify(VIS_LABELS_EN)} },
  'vis-labels-default': { panel: 'vis', value: { dueDate: false }, def: SAVED_VIS, locked: ['key'] },
  // ── 固定零件(4b,2026-11-15)──
  // consumer 的 columnOrder 從 TanStack 的初始值 [] 開始(照 columns 列出、拖得動)
  'vis-order-empty': { panel: 'vis', value: SAVED_VIS, def: SAVED_VIS, locked: ['key'], order: [] },
  // consumer 的 columnOrder 只寫到兩欄(其餘照 columns 接在後面,照樣列出來)
  'vis-order-partial': { panel: 'vis', value: SAVED_VIS, def: SAVED_VIS, order: ['key', 'summary'] },
  // ── 寬度(6,2026-11-15 A19):w = 面板的寬度參數(數字 = px);pop = 外層 PopoverContent 的 width(不寫 = 'hug')──
  'sort-w-default': { panel: 'sort', value: [{ id: 'dueDate', desc: false }] },
  'sort-w-param':   { panel: 'sort', value: [{ id: 'dueDate', desc: false }], w: { width: 600 } },
  'sort-w-floor':   { panel: 'sort', value: [{ id: 'dueDate', desc: false }], w: { width: 200 } },
  'sort-w-max':     { panel: 'sort', value: [{ id: 'dueDate', desc: false }], w: { width: 700, maxWidth: 560 } },
  'sort-w-min':     { panel: 'sort', value: [{ id: 'dueDate', desc: false }], w: { minWidth: 560 } },
  'filter-w-default':        { panel: 'filter', value: MODIFIED_FILTER },
  'filter-w-nested-default': { panel: 'filter', value: NESTED_FILTER },
  'filter-w-param':          { panel: 'filter', value: MODIFIED_FILTER, w: { width: 720 } },
  'filter-w-nested-param':   { panel: 'filter', value: NESTED_FILTER, w: { width: 720 } },
  'filter-w-floor':          { panel: 'filter', value: MODIFIED_FILTER, w: { width: 300 } },
  'filter-w-max':            { panel: 'filter', value: MODIFIED_FILTER, w: { width: 800, maxWidth: 700 } },
  'filter-w-min':            { panel: 'filter', value: MODIFIED_FILTER, w: { minWidth: 700 } },
  'filter-w-every-op':        { panel: 'filter', cols: EVERY_OP_COLS, value: { mode: 'flat', conjunction: 'and', children: EVERY_OP } },
  'filter-w-every-op-nested': { panel: 'filter', cols: EVERY_OP_COLS, value: { mode: 'nested', conjunction: 'and', children: [{ kind: 'group', id: 'g', conjunction: 'or', children: EVERY_OP }] } },
  // 日期「介於」兩端都填好(2020-02-02 = 2020–2030 最寬的一天)+ 多選的預設條件;-en = 「且 / 或」換成英文
  // 每一種運算子,拿掉兩個日期的那兩個 = 平常的寬
  'filter-w-plain':        { panel: 'filter', cols: EVERY_OP_COLS, value: { mode: 'flat', conjunction: 'and', children: EVERY_OP.filter((c) => c.op !== 'is_between') } },
  'filter-w-plain-nested': { panel: 'filter', cols: EVERY_OP_COLS, value: { mode: 'nested', conjunction: 'and', children: [{ kind: 'group', id: 'g', conjunction: 'or', children: EVERY_OP.filter((c) => c.op !== 'is_between') }] } },
  // 兩個群組,日期那一條在第二個
  'filter-switch': { panel: 'filter', cols: EVERY_OP_COLS, value: { mode: 'nested', conjunction: 'and', children: [
    { kind: 'group', id: 'g1', conjunction: 'and', children: [NAME_COND('甲')] }, { kind: 'group', id: 'g2', conjunction: 'and', children: [{ kind: 'cond', id: 'd', field: 'date', op: 'is', value: '2026-03-12' }, NAME_COND('乙')] }] } },
  'filter-range':           { panel: 'filter', cols: EVERY_OP_COLS, value: { mode: 'flat', conjunction: 'and', children: RANGE } },
  'filter-range-narrow':    { panel: 'filter', cols: EVERY_OP_COLS, value: { mode: 'flat', conjunction: 'and', children: RANGE }, w: { width: 560 } },
  'filter-range-nested':    { panel: 'filter', cols: EVERY_OP_COLS, value: { mode: 'nested', conjunction: 'and', children: [{ kind: 'group', id: 'g', conjunction: 'and', children: RANGE }] } },
  'filter-range-en':        { panel: 'filter', cols: EN_COLS, value: { mode: 'flat', conjunction: 'and', children: RANGE }, labels: EN_CONJUNCTION },
  'filter-range-nested-en': { panel: 'filter', cols: EN_COLS, value: { mode: 'nested', conjunction: 'and', children: [{ kind: 'group', id: 'g', conjunction: 'and', children: RANGE }] }, labels: EN_CONJUNCTION },
  // 第一列的「當」換成比「且 / 或」寬的字(三條:「當」、下拉、唯讀的「且」)
  'filter-range-wide-where': { panel: 'filter', cols: EVERY_OP_COLS, value: { mode: 'flat', conjunction: 'and', children: [...RANGE, NAME_LIKE] }, labels: { where: '符合條件' } },
  'vis-w-default': { panel: 'vis', value: SAVED_VIS, def: SAVED_VIS },
  'vis-w-param':   { panel: 'vis', value: SAVED_VIS, def: SAVED_VIS, w: { width: 360 } },
  'vis-w-floor':   { panel: 'vis', value: SAVED_VIS, def: SAVED_VIS, w: { width: 120 } },
  'vis-w-max':     { panel: 'vis', value: SAVED_VIS, def: SAVED_VIS, w: { width: 400, maxWidth: 320 } },
  'vis-w-min':     { panel: 'vis', value: SAVED_VIS, def: SAVED_VIS, w: { minWidth: 320 } },
  'vis-w-wide':    { panel: 'vis', value: SAVED_VIS, def: SAVED_VIS, w: { width: 480 } },
  // 外層 PopoverContent 的 width 數字(裡面放一般的標題 / 內文 / 底部,不是表格面板)
  'pop-w-px':   { panel: 'plain', pop: 420 },
  'pop-w-wide': { panel: 'plain', pop: 900 },
  // 外層 PopoverContent 的 minWidth(窄內容:一份兩列的來源清單,跟內容寬時比 240 窄;BL-198)
  'pop-minw':      { panel: 'short', popMin: 240 },
  'pop-minw-none': { panel: 'short' },
}

function Panel({ scene }) {
  const s = SCENES[scene]
  const [value, setValue] = React.useState(s.value)
  // 欄位顯示面板:columnOrder + onColumnOrderChange 必填 → 一律接上(場景沒寫 = columns 定義順序)
  const [order, setOrder] = React.useState(s.order ?? (s.cols || VIS_COLS).map((c) => c.id))
  window.__value = () => JSON.stringify(value)
  // 從外面拿掉(存好的檢視、別人改的):不經過面板自己的刪除鈕
  window.__gone = (ids, renew) => setValue((v) => { const keep = (list) => list.filter((x) => !ids.includes(x.id)).map((x) => ({ ...x, id: renew ? '2-' + x.id : x.id, ...(x.children && { children: keep(x.children) }) })); return Array.isArray(v) ? keep(v) : { ...v, children: keep(v.children) } })
  window.__order = () => JSON.stringify(order)
  const [prefill, setPrefill] = React.useState(s.prefill)
  const [visCols, setVisCols] = React.useState(s.cols || VIS_COLS)
  window.__dropCols = (ids) => setVisCols((cols) => cols.filter((c) => !ids.includes(c.id)))
  const sent = React.useRef(0)
  window.__sent = () => sent.current
  const extra = { ...(s.clearable === false ? { clearable: false } : {}), ...(s.w || {}) }
  if (s.panel === 'plain') {
    return (
      <>
        <PopoverHeader><PopoverTitle>欄位說明</PopoverTitle></PopoverHeader>
        <PopoverBody><p>「到期日」是這張工單最晚要交付的日期,過期會在列表標紅。</p></PopoverBody>
        <PopoverFooter><Button size="sm">知道了</Button></PopoverFooter>
      </>
    )
  }
  if (s.panel === 'short') {
    // 沒有標題列(同行事曆來源選單);就緒記號 data-scene-ready 給 __probe 認(其他場景靠標題列 + 加條件那一排 / 底部按鈕)
    return <PopoverBody><p data-scene-ready>團隊會議</p><p>公司活動</p></PopoverBody>
  }
  if (s.panel === 'vis') {
    return <DataTableColumnVisibilityPanel className="w-72" columns={visCols} visibility={value} onVisibilityChange={setValue}
      columnOrder={order} onColumnOrderChange={setOrder} defaultVisibility={s.def} defaultColumnOrder={s.defOrder} lockedIds={s.locked} labels={s.labels} {...(s.w || {})} />
  }
  if (s.panel === 'sort') return <DataTableSortManager columns={s.cols || SORT_COLS} sorting={value} onSortingChange={setValue} defaultSorting={s.def} labels={s.labels} {...extra} />
  return <DataTableFilterPanel labels={s.labels} columns={s.cols || FILTER_COLS} value={value} onChange={(next) => { sent.current += 1; setValue(next) }} defaultValue={s.def} maxConditions={s.maxConditions}
    prefilledColumnId={prefill} onPrefillConsumed={() => setPrefill(undefined)} {...extra} />
}

function App() {
  const [scene, setScene] = React.useState({ name: 'sort-modified', key: 0 })
  window.__setScene = (name) => setScene((s) => ({ name, key: s.key + 1 }))
  // 外層浮層跟內容(width="hug",2026-11-15 前寫 className="w-auto");寬度場景可給數字(pop)
  const pop = SCENES[scene.name].pop ?? 'hug'
  const popMin = SCENES[scene.name].popMin
  return (
    <TooltipProvider>
      <main data-scene={scene.name + ':' + scene.key} style={{ padding: 24 }}>
        <Popover key={scene.key} defaultOpen>
          <PopoverTrigger asChild><Button variant="secondary">開啟面板</Button></PopoverTrigger>
          <PopoverContent id="scene-host" align="start" width={pop} minWidth={popMin} className="p-0"><Panel scene={scene.name} /></PopoverContent>
        </Popover>
      </main>
    </TooltipProvider>
  )
}
/**
 * 寬度量測(6):外層浮層 / 面板根元素 / 標題列 × 的左右緣與寬;fits = 面板裡每一個看得到的元素右緣離面板右緣多少(> 0 = 有東西凸出去,
 * 量 getBoundingClientRect —— 捲動容器不會把凸出去的盒子量小,M32)。視窗寬取 clientWidth(扣掉捲軸)。
 */
window.__probeWidth = () => {
  const host = document.getElementById('scene-host')
  if (!host) return null
  const r2 = (n) => Math.round(n * 100) / 100
  const box = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { left: r2(b.left), right: r2(b.right), width: r2(b.width) } }
  const panel = host.firstElementChild
  const pb = panel.getBoundingClientRect()
  let stickOut = 0
  for (const el of panel.querySelectorAll('*')) {
    const b = el.getBoundingClientRect()
    if (b.width < 2 || b.height < 2) continue
    stickOut = Math.max(stickOut, b.right - pb.right)
  }
  // 「會長的那一格」(下限就是為了守住它的最窄可用寬;按結構找,不靠字):欄位顯示 = 第一列的欄名(ItemLabel);
  // 排序 / 篩選 = 第一列(含兩個以上下拉的最小容器):兩個下拉 = 排序(第一個 = 欄位下拉)、三個 = 篩選(第三個 = 值欄)
  const label = host.querySelector('span[data-sidebar="menu-label"]')
  let flexCell = label ? label.getBoundingClientRect().width : null
  if (flexCell == null) {
    const first = host.querySelector('[role="combobox"]')
    let row = first
    while (row && row !== host && row.querySelectorAll('[role="combobox"]').length < 2) row = row.parentElement
    const combos = row && row !== host ? [...row.querySelectorAll('[role="combobox"]')] : []
    const cell = combos.length === 2 ? combos[0] : combos.length >= 3 ? combos[2] : null
    flexCell = cell ? cell.getBoundingClientRect().width : null
  }
  return {
    vw: document.documentElement.clientWidth,
    rootPx: parseFloat(getComputedStyle(document.documentElement).fontSize),
    host: box(host), panel: box(panel),
    dismiss: box(host.querySelector('[data-slot="surface-header"] button[data-dismiss]')),
    stickOut: r2(stickOut),
    flexCell: flexCell == null ? null : r2(flexCell),
  }
}
/** (6) 三格的寬:「且 / 或」欄的寬;每一條的格子左緣(從那一排的左緣算起)與寬、格子之間差多少(共用一道框線 = -1)、最後一格離那一排右緣多少;texts = 會截字的每一層 */
window.__probeCells = () => [...document.querySelectorAll('#scene-host [data-panel-row-remove]')].map((remove) => {
  const r2 = (n) => Math.round(n * 100) / 100
  const line = remove.previousElementSibling, label = line.previousElementSibling
  const b = line.getBoundingClientRect(), cells = [...line.children].map((el) => el.getBoundingClientRect())
  return {
    cells: cells.map((c) => [r2(c.left - b.left), r2(c.width)]),
    seams: cells.slice(1).map((c, i) => r2(c.left - cells[i].right)),
    rest: r2(b.right - cells.at(-1).right),
    label: r2(label.getBoundingClientRect().width),
    labelHeight: r2(Math.max(0, ...[...label.querySelectorAll('span:not([aria-hidden])')].filter((el) => el.textContent.trim() && !el.querySelector('*')).map((el) => el.getBoundingClientRect().height))),
    texts: [...label.querySelectorAll('*'), ...line.querySelectorAll('*')].filter((el) => getComputedStyle(el).textOverflow === 'ellipsis').map((el) => { const range = document.createRange(); range.selectNodeContents(el); return { text: el.textContent, has: r2(el.getBoundingClientRect().width), needs: r2(range.getBoundingClientRect().width) } }),
  }
})
/** 篩選面板誰在左右捲:條件列自己的那一層;沒有那一層(弄壞對照)= 面板主體 */
window.__rowsScroller = () => { const body = document.querySelector('#scene-host [data-slot="surface-body"]'); return body?.querySelector('[data-panel-rows]')?.closest('[data-radix-scroll-area-viewport]') ?? body }
/** 條件列捲在 to 的時候:標題、×、「加篩選 / 清除全部」的左右與上下位置,那一排貼不貼齊主體內距、離最後一條多遠 */
window.__probeRowsFixed = async (to) => {
  const host = document.getElementById('scene-host'), body = host.querySelector('[data-slot="surface-body"]'), scroller = window.__rowsScroller()
  body.scrollTop = body.scrollHeight
  scroller.scrollLeft = to
  scroller.scrollTop = 1e4
  for (let i = 0; i < 2; i++) await new Promise((next) => requestAnimationFrame(next))
  const r = (n) => Math.round(n * 100) / 100, box = (el) => { const b = el.getBoundingClientRect(); return [r(b.left), r(b.right), r(b.top)] }
  const cs = getComputedStyle(body), edge = body.getBoundingClientRect(), buttons = [...host.querySelectorAll('[data-panel-add-row] button')], last = [...body.querySelectorAll('[data-panel-row-remove]')].at(-1)
  const group = last.closest('[data-panel-filter-group]') ?? last
  return {
    at: r(scroller.scrollLeft), room: scroller.scrollWidth - scroller.clientWidth, bodyRoom: body.scrollWidth - body.clientWidth, down: scroller === body ? 0 : Math.max(scroller.scrollTop, scroller.scrollHeight - scroller.clientHeight), stop: scroller.hasAttribute('tabindex'),
    fixed: [...host.querySelectorAll('[data-slot="surface-header"] :is(h1, h2, h3, button)'), ...buttons].map(box),
    left: r(buttons[0].getBoundingClientRect().left - edge.left - body.clientLeft - parseFloat(cs.paddingLeft)),
    right: r(edge.left + body.clientLeft + body.clientWidth - parseFloat(cs.paddingRight) - buttons.at(-1).getBoundingClientRect().right),
    rowsRight: r(buttons.at(-1).getBoundingClientRect().right - group.getBoundingClientRect().right),
    gap: r(buttons[0].getBoundingClientRect().top - group.getBoundingClientRect().bottom), tight: parseFloat(cs.rowGap),
  }
}
/** 篩選面板的每一條條件:捲到最右、把那一列捲進畫面,量值欄多寬、值欄與刪除鈕的正中間點到的是不是自己、刪除鈕有沒有跑出群組的灰底 */
window.__probeFilterRows = () => {
  const host = document.getElementById('scene-host')
  // 不靠 data-popover-body 找:有一個突變就是拿掉那個標記(filter-body-unmarked),靠它會變成量不到、不是紅
  const body = host?.querySelector('[data-slot="surface-body"]')
  if (!body) return null
  const scroller = window.__rowsScroller()
  const hitsSelf = (el) => {
    const b = el.getBoundingClientRect()
    const hit = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)
    return !!hit && el.contains(hit)
  }
  return [...body.querySelectorAll('[data-panel-row-remove]')].map((remove) => {
    const row = remove.parentElement
    const cells = [...remove.previousElementSibling.children]
    body.scrollTop += row.getBoundingClientRect().top - body.getBoundingClientRect().top - body.clientHeight / 2
    scroller.scrollLeft = scroller.scrollWidth
    const group = remove.closest('[data-panel-filter-group]')
    return {
      cells: cells.length,
      value: cells.length > 2 ? Math.round(cells[2].getBoundingClientRect().width * 100) / 100 : null,
      valueHit: cells.length > 2 ? hitsSelf(cells[2]) : null,
      removeHit: hitsSelf(remove),
      outsideGroup: group ? remove.getBoundingClientRect().right > group.getBoundingClientRect().right : false,
      rowMin: getComputedStyle(group ? group.parentElement : row).minWidth,
      widths: [row.firstElementChild, ...cells].map((el) => Math.round(el.getBoundingClientRect().width * 100) / 100),
      sideways: scroller.scrollWidth - scroller.clientWidth,
    }
  })
}
/** 篩選面板主體:焦點停著的控件連同焦點框(外擴 2 + 線寬 2),左右各被切掉幾 px;焦點不在主體裡 = null */
window.__probeFocusCut = async () => {
  const body = window.__rowsScroller(), el = document.activeElement
  if (!body?.contains(el) || el === body) return null
  for (let last = NaN, same = 0; same < 4; last = body.scrollLeft) { await new Promise((next) => requestAnimationFrame(next)); same = body.scrollLeft === last ? same + 1 : 0 }
  const left = body.getBoundingClientRect().left + body.clientLeft, b = el.getBoundingClientRect(), ring = getComputedStyle(el).outlineStyle === 'none' ? 0 : 4
  return { who: el.getAttribute('aria-label') ?? el.textContent.slice(0, 12), remove: el.hasAttribute('data-panel-row-remove'), cut: Math.round(Math.max(0, left - b.left + ring, b.right + ring - left - body.clientWidth) * 100) / 100 }
}
window.__probe = () => {
  const host = document.getElementById('scene-host')
  if (!host) return null
  const visible = (el) => !!el && el.getBoundingClientRect().width > 0
  const header = host.querySelector('[data-slot="surface-header"]')
  const row = host.querySelector('[data-panel-add-row]')
  // 欄位顯示面板沒有加條件那一排:就緒 = 標題列 + 底部「顯示全部 / 全部隱藏」
  const footerBtn = host.querySelector('[data-popover-footer] button')
  const body = row ? row.closest('[data-slot="surface-body"]') ?? row.parentElement : null
  const reset = header ? [...header.querySelectorAll('button')].find((b) => b.getAttribute('aria-label') === '恢復預設' && visible(b)) : null
  const add = row ? row.querySelector('button') : null
  const clear = row ? [...row.querySelectorAll('button')].find((b) => (b.textContent || '').trim() === '清除全部' && visible(b)) : null
  const dismiss = header ? header.querySelector('button[data-dismiss]') : null
  const live = host.querySelector('[data-panel-live-region]')
  const r = (n) => Math.round(n * 100) / 100
  let right = null
  let centerY = null
  if (clear && body) {
    const cs = getComputedStyle(body)
    const contentRight = body.getBoundingClientRect().right - parseFloat(cs.paddingRight) - parseFloat(cs.borderRightWidth)
    right = r(contentRight - clear.getBoundingClientRect().right)
    const mid = (el) => { const b = el.getBoundingClientRect(); return b.top + b.height / 2 }
    centerY = add ? r(mid(clear) - mid(add)) : null
  }
  const active = document.activeElement
  return {
    ready: Boolean(header && ((row && add) || footerBtn)) || !!host.querySelector('[data-scene-ready]'),
    reset: Boolean(reset), clear: Boolean(clear), dismiss: visible(dismiss),
    right, centerY,
    live: live ? (live.textContent || '') : null,
    liveRole: live ? live.getAttribute('role') + '/' + live.getAttribute('aria-live') : null,
    focus: active === document.body || !active ? 'body' : active === add ? 'add' : active === dismiss ? 'dismiss' : active === clear ? 'clear' : active === reset ? 'reset' : (active.getAttribute('aria-label') || active.textContent || active.tagName).trim().slice(0, 20),
    value: window.__value ? window.__value() : null,
    // 欄位顯示面板:consumer 的 columnOrder、搜尋框在不在、每一列(由上到下)鎖了沒 / 有沒有拖曳把手 / 有沒有鎖頭
    order: window.__order ? window.__order() : null,
    search: Boolean(host.querySelector('input[aria-label="搜尋欄位"]')),
    rows: visRows().map((r) => ({ label: r.label, locked: r.locked, handle: Boolean(r.handle), lock: r.lock })),
  }
}
/** (8) 面板裡每一顆刪除鈕(垃圾桶圖示:每一條的、「移除空群組」),由上到下 */
const removers = () => [...document.querySelectorAll('#scene-host button')].filter((b) => hasIcon(b, /lucide-trash/))
const rowField = (remove) => [...remove.parentElement.querySelectorAll('[role="combobox"]')].find((el) => !el.closest('[data-panel-conjunction]'))
const conjunctions = () => [...document.querySelectorAll('#scene-host [data-panel-conjunction] [role="combobox"]')]
/** 第 i 顆「且 / 或」下拉 */
window.__markConjunction = (i) => { const el = conjunctions()[i]; if (!el) return false; el.setAttribute('data-press-target', ''); return true }
/** 第 i 條的欄位下拉(__markRemover 是刪除鈕) */
window.__markField = (i) => { const el = removers()[i]; if (!el) return false; rowField(el).setAttribute('data-press-target', ''); return true }
window.__markRemover = (i) => { const el = removers()[i]; if (!el) return false; el.setAttribute('data-press-target', ''); return true }
window.__removal = () => {
  const active = document.activeElement
  const host = document.getElementById('scene-host')
  const at = removers().indexOf(active), field = removers().findIndex((remove) => active && rowField(remove) === active)
  const groups = [...host.querySelectorAll('[data-panel-filter-group]')]
  const group = groups.findIndex((g) => g.contains(active))
  return {
    count: removers().length,
    focus: !active || active === document.body ? 'body' : at >= 0 ? 'remover ' + at : field >= 0 ? 'field ' + field
      : active === host.querySelector('[data-panel-add-row] button') ? 'add'
      : group >= 0 && hasIcon(active, /lucide-plus/) ? 'group-add ' + group : (active.getAttribute('aria-label') || active.textContent || active.tagName).slice(0, 20),
  }
}
/**
 * 欄位顯示面板的每一列:從每一顆「隱藏此欄 / 顯示此欄」往上找,找到「只含這一顆」的最外層 = 那一列(按結構找,不靠 class)。
 * 鎖定欄 = 那顆鈕停用(元件:disabled={locked})。
 */
const VIS_TOGGLE = 'button[aria-label^="隱藏此欄"], button[aria-label^="顯示此欄"]'
function visRows() {
  const host = document.getElementById('scene-host')
  if (!host) return []
  return [...host.querySelectorAll(VIS_TOGGLE)].map((b) => {
    let row = b
    while (row.parentElement && row.parentElement !== host && row.parentElement.querySelectorAll(VIS_TOGGLE).length === 1) row = row.parentElement
    return {
      row,
      label: (row.textContent || '').trim(),
      locked: b.disabled,
      handle: row.querySelector('[aria-label^="拖曳重排"]'),
      lock: [...row.querySelectorAll('svg')].some((s) => String(s.getAttribute('class') || '').includes('lucide-lock')),
    }
  })
}
/**
 * (7) 打開時焦點落點:焦點在標題列 / 搜尋框 / body 第一個在 Tab 路上的控件 / 面板其他地方(按結構找,不靠字)。
 * body = SurfaceBody(data-slot="surface-body";排序 / 篩選面板的條件區、欄位顯示面板的清單)。
 */
window.__probeLanding = () => {
  const host = document.getElementById('scene-host')
  if (!host) return null
  const a = document.activeElement
  const header = host.querySelector('[data-slot="surface-header"]')
  const body = host.querySelector('[data-slot="surface-body"]')
  const search = host.querySelector('input')
  const tabbable = (el) => el.tabIndex >= 0 && !el.disabled && el.getAttribute('aria-disabled') !== 'true' && el.getClientRects().length > 0
  const firstBody = body ? [...body.querySelectorAll('button, input, select, textarea, [role="combobox"]')].find(tabbable) || null : null
  const firstField = body ? [...body.querySelectorAll('input, select, textarea, [role="combobox"]')].find(tabbable) || null : null
  const name = (el) => (el ? (el.getAttribute('aria-label') || (el.textContent || '').trim() || el.tagName).slice(0, 20) : null)
  return {
    where: !a || a === document.body ? 'document-body' : header && header.contains(a) ? 'header' : a === search ? 'search' : a === firstBody ? 'body-first' : a === firstField ? 'body-field' : host.contains(a) ? 'other' : 'outside',
    active: name(a), firstBody: name(firstBody),
  }
}
/** 面板現在列出幾欄(含鎖定的;直接數列,不拿把手或鎖頭代替) */
window.__visColumns = () => visRows().length
/** 第一個沒鎖的欄位列的拖曳把手中心與列高(拖曳用);那一列沒有把手 = null(由呼叫端判紅) */
window.__visHandleBox = () => {
  const first = visRows().find((r) => !r.locked)
  if (!first || !first.handle) return null
  const h = first.handle.getBoundingClientRect()
  return { x: h.left + h.width / 2, y: h.top + h.height / 2, rowHeight: first.row.getBoundingClientRect().height, label: first.label }
}
/** 把要按的那一顆標上 data-press-target(node 端再聚焦 + Enter);不在 = false */
window.__mark = (kind) => {
  const host = document.getElementById('scene-host')
  if (!host) return false
  const el = kind === 'reset'
    ? [...host.querySelectorAll('[data-slot="surface-header"] button')].find((b) => b.getAttribute('aria-label') === '恢復預設')
    : kind === 'clear'
      ? [...host.querySelectorAll('[data-panel-add-row] button')].find((b) => (b.textContent || '').trim() === '清除全部')
      : kind === 'toggle'
        // 欄位顯示面板:第一顆可按的「隱藏此欄」(再改一處用)
        ? [...host.querySelectorAll('button[aria-label^="隱藏此欄"]')].find((b) => !b.disabled)
        : host.querySelector('[data-panel-add-row] button')
  if (!el) return false
  el.setAttribute('data-press-target', '')
  return true
}
// 排序面板 labels 場景:按**結構**找每個位置(不靠字 —— 字就是要量的東西):標題列的標題 / RotateCcw 圖示鈕 / ×、
// 加條件那一排的 Plus 鈕 / 另一顆、每一列(含兩個下拉的最小容器)的 GripVertical 把手 / 第一個下拉 / 第二個下拉 / Trash 鈕
const hasIcon = (el, re) => !!el && [...el.querySelectorAll('svg')].some((s) => re.test(String(s.getAttribute('class') || '')))
const sortLabelParts = () => {
  const host = document.getElementById('scene-host')
  if (!host) return null
  const header = host.querySelector('[data-slot="surface-header"]')
  const addRow = host.querySelector('[data-panel-add-row]')
  const addRowButtons = addRow ? [...addRow.querySelectorAll('button')] : []
  const add = addRowButtons.find((b) => hasIcon(b, /lucide-plus/)) || null
  const rowOf = (el) => { let x = el; while (x && x !== host && x.querySelectorAll('[role="combobox"]').length < 2) x = x.parentElement; return x && x !== host ? x : null }
  const rows = [...new Set([...host.querySelectorAll('[role="combobox"]')].map(rowOf).filter(Boolean))]
  return {
    title: header ? header.querySelector('h1,h2,h3,h4,h5,h6') : null,
    reset: header ? [...header.querySelectorAll('button')].find((b) => !b.hasAttribute('data-dismiss') && hasIcon(b, /lucide-rotate-ccw/)) || null : null,
    close: header ? header.querySelector('button[data-dismiss]') : null,
    add,
    clear: addRowButtons.find((b) => b !== add) || null,
    rows: rows.map((row) => {
      const combos = [...row.querySelectorAll('[role="combobox"]')]
      const labelled = [...row.querySelectorAll('[aria-label]')]
      return {
        drag: labelled.find((el) => hasIcon(el, /lucide-grip-vertical/)) || null,
        field: combos[0] || null,
        direction: combos[1] || null,
        del: [...row.querySelectorAll('button')].find((b) => hasIcon(b, /lucide-trash/)) || null,
      }
    }),
    live: host.querySelector('[data-panel-live-region]'),
  }
}
window.__probeLabels = () => {
  const p = sortLabelParts()
  if (!p) return null
  const text = (el) => (el ? (el.textContent || '').replace(/\\s+/g, ' ').trim() : null)
  const aria = (el) => (el ? el.getAttribute('aria-label') : null)
  return {
    title: text(p.title), reset: aria(p.reset), close: aria(p.close), add: text(p.add), clear: text(p.clear),
    rows: p.rows.map((r) => ({ drag: aria(r.drag), field: aria(r.field), direction: aria(r.direction), directionText: text(r.direction), del: aria(r.del) })),
    live: p.live ? (p.live.textContent || '') : null,
  }
}
window.__sortManagerDefaults = DATA_TABLE_SORT_MANAGER_DEFAULT_LABELS
// 欄位顯示面板 labels 場景:按**結構**找每個位置(不靠字):標題列的標題 / RotateCcw 圖示鈕、唯一的輸入框、底部按鈕、
// 每一列 = 從每一顆眼睛鈕(Eye / EyeOff 圖示)往上找「只含這一顆」的最外層;列裡的 GripVertical 把手;鎖定列 = 眼睛鈕停用
const visLabelParts = () => {
  const host = document.getElementById('scene-host')
  if (!host) return null
  const header = host.querySelector('[data-slot="surface-header"]')
  const eyes = [...host.querySelectorAll('button')].filter((b) => hasIcon(b, /lucide-eye/))
  const rowOf = (b) => { let x = b; while (x.parentElement && x.parentElement !== host && eyes.filter((e) => x.parentElement.contains(e)).length === 1) x = x.parentElement; return x }
  return {
    title: header ? header.querySelector('h1,h2,h3,h4,h5,h6') : null,
    reset: header ? [...header.querySelectorAll('button')].find((b) => !b.hasAttribute('data-dismiss') && hasIcon(b, /lucide-rotate-ccw/)) || null : null,
    search: host.querySelector('input'),
    bulk: host.querySelector('[data-popover-footer] button'),
    rows: eyes.map((b) => {
      const row = rowOf(b)
      return { toggle: b, hidden: hasIcon(b, /lucide-eye-off/), locked: b.disabled, drag: [...row.querySelectorAll('[aria-label]')].find((el) => hasIcon(el, /lucide-grip-vertical/)) || null }
    }),
    live: host.querySelector('[data-panel-live-region]'),
  }
}
window.__probeVisLabels = () => {
  const p = visLabelParts()
  if (!p) return null
  const text = (el) => (el ? (el.textContent || '').replace(/\\s+/g, ' ').trim() : null)
  const aria = (el) => (el ? el.getAttribute('aria-label') : null)
  return {
    title: text(p.title), reset: aria(p.reset), searchPlaceholder: p.search ? p.search.getAttribute('placeholder') : null, searchAria: aria(p.search), bulk: text(p.bulk),
    rows: p.rows.map((r) => ({ toggle: aria(r.toggle), hidden: r.hidden, locked: r.locked, drag: aria(r.drag) })),
    live: p.live ? (p.live.textContent || '') : null,
  }
}
window.__visPanelDefaults = DATA_TABLE_COLUMN_VISIBILITY_PANEL_DEFAULT_LABELS
/** 欄位顯示面板 labels 場景:把結構上的「恢復預設」/ 底部按鈕標上 data-press-target;不在 = false */
window.__markVisLabels = (kind) => {
  const p = visLabelParts()
  const el = p ? (kind === 'reset' ? p.reset : p.bulk) : null
  if (!el) return false
  el.setAttribute('data-press-target', '')
  return true
}
/** labels 場景:把結構上的「恢復預設」/「清除全部」標上 data-press-target;不在 = false */
window.__markLabels = (kind) => {
  const p = sortLabelParts()
  const el = p ? (kind === 'reset' ? p.reset : p.clear) : null
  if (!el) return false
  el.setAttribute('data-press-target', '')
  return true
}
createRoot(document.getElementById('root')).render(<App />)
`

const DEFAULTS = {
  sort: { saved: JSON.stringify([{ id: 'priority', desc: true }, { id: 'dueDate', desc: false }]), empty: '[]', reset: '已恢復預設排序', clear: '已清除全部排序' },
  filter: {
    saved: JSON.stringify({ mode: 'flat', conjunction: 'and', children: [{ kind: 'cond', id: 'c1', field: 'category', op: 'is', value: ['Electronics'] }] }),
    empty: JSON.stringify({ mode: 'flat', conjunction: 'and', children: [] }),
    reset: '已恢復預設篩選條件', clear: '已清除全部篩選條件',
  },
  vis: { saved: JSON.stringify({ updatedAt: false }), reset: '已恢復預設欄位顯示' },
}

async function runChecks(page) {
  const d = makeDriver(page)
  const checks = []
  const check = (id, kind, title, pass, detail) => checks.push({ id, kind, title, pass: !!pass, detail })
  const probe = () => page.evaluate(() => window.__probe())
  const scene = async (name) => {
    await page.evaluate((n) => window.__setScene(n), name)
    await page.waitForFunction((n) => {
      if (!document.querySelector(`main[data-scene^="${n}:"]`)) return false
      const p = window.__probe()
      return !!p && p.ready
    }, name, { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError(`${WAIT_CAP_MS}ms 內等不到場景 ${name} 的面板(標題列 + 加條件那一排)`) })
    await d.settle()
    return probe()
  }
  /** 鍵盤按一顆按鈕(聚焦 → Enter);按鈕不在 = 回 false(由呼叫端判紅,不是儀器失效) */
  const pressKey = async (kind) => {
    const ok = await page.evaluate((k) => window.__mark(k), kind)
    if (!ok) return false
    await d.focus('[data-press-target]')
    await page.evaluate(() => document.querySelector('[data-press-target]')?.removeAttribute('data-press-target'))
    await d.press('Enter')
    return true
  }
  const resetBtn = 'reset'
  const clearBtn = 'clear'
  const addBtn = 'add'

  for (const panel of ['sort', 'filter']) {
    const D = DEFAULTS[panel]
    const name = panel === 'sort' ? '排序' : '篩選'
    // ── 出現 / 不出現 ──
    const modified = await scene(`${panel}-modified`)
    check(`${panel}-reset-shown`, 'contract', `${name}面板:目前 ≠ 產品預設 → 標題列出現「恢復預設」`, modified.reset, modified)
    check(`${panel}-dismiss`, 'control', `${name}面板:× 恆在`, modified.dismiss, modified)
    check(`${panel}-clear-shown`, 'contract', `${name}面板:有條件、clearable 預設 → 加條件那一排出現「清除全部」`, modified.clear, modified)
    check(`${panel}-clear-right`, 'contract', `${name}面板:「清除全部」靠最右(右緣 → 內距右緣 0 ± ${TOL})、與加條件鈕同一條中線(± ${TOL})`,
      modified.clear && Math.abs(modified.right) <= TOL && Math.abs(modified.centerY) <= TOL, { right: modified.right, centerY: modified.centerY })
    check(`${panel}-live-region`, 'control', `${name}面板:polite 區域恆在`, modified.liveRole === 'status/polite', { liveRole: modified.liveRole })
    const equal = await scene(`${panel}-equal`)
    check(`${panel}-reset-hidden-equal`, 'contract', `${name}面板:目前 = 產品預設 → 不出現「恢復預設」`, !equal.reset, equal)
    const nodefault = await scene(`${panel}-nodefault`)
    check(`${panel}-reset-hidden-nodefault`, 'contract', `${name}面板:沒有預設(不傳)→ 不出現「恢復預設」`, !nodefault.reset, nodefault)
    const empty = await scene(`${panel}-empty`)
    check(`${panel}-clear-hidden-empty`, 'contract', `${name}面板:沒有條件 → 不出現「清除全部」`, !empty.clear, empty)
    const off = await scene(`${panel}-off`)
    check(`${panel}-clear-hidden-off`, 'contract', `${name}面板:clearable={false} → 不出現「清除全部」`, !off.clear, off)

    // ── 按「恢復預設」(鍵盤)──
    await scene(`${panel}-modified`)
    const pressedReset = await pressKey(resetBtn)
    const afterReset = await probe()
    check(`${panel}-reset-click-value`, 'contract', `${name}面板:按「恢復預設」→ 值 = 產品預設`, pressedReset && afterReset.value === D.saved, { pressed: pressedReset, value: afterReset.value })
    check(`${panel}-reset-click-focus`, 'contract', `${name}面板:按「恢復預設」(焦點在它上面)→ 焦點落在加條件鈕(不是 body)`, pressedReset && afterReset.focus === 'add', { pressed: pressedReset, focus: afterReset.focus })
    check(`${panel}-reset-click-announce`, 'contract', `${name}面板:按「恢復預設」→ polite 區域唸「${D.reset}」`, pressedReset && afterReset.live === D.reset, { pressed: pressedReset, live: afterReset.live })

    // ── 按「清除全部」(鍵盤)→ 再加一條 ──
    await scene(`${panel}-modified`)
    const pressedClear = await pressKey(clearBtn)
    const afterClear = await probe()
    check(`${panel}-clear-click-value`, 'contract', `${name}面板:按「清除全部」→ 值 = 空`, pressedClear && afterClear.value === D.empty, { pressed: pressedClear, value: afterClear.value })
    check(`${panel}-clear-click-focus`, 'contract', `${name}面板:按「清除全部」(焦點在它上面)→ 焦點落在加條件鈕(不是 body)`, pressedClear && afterClear.focus === 'add', { pressed: pressedClear, focus: afterClear.focus })
    check(`${panel}-clear-click-announce`, 'contract', `${name}面板:按「清除全部」→ polite 區域唸「${D.clear}」`, pressedClear && afterClear.live === D.clear, { pressed: pressedClear, live: afterClear.live })
    let afterEdit = null
    if (pressedClear) {
      await pressKey(addBtn)
      afterEdit = await probe()
    }
    check(`${panel}-clear-edit-silences`, 'contract', `${name}面板:清除之後再加一條 → 那句播報清空(下一次才唸得出來)`,
      pressedClear && afterEdit && afterEdit.value !== D.empty && afterEdit.live === '', { pressed: pressedClear, after: afterEdit && { value: afterEdit.value, live: afterEdit.live } })
  }

  // ── 加排序在按下那一刻停用(所有欄都排了)→ 清掉之後它能按了,焦點給它 ──
  const cap = await scene('sort-cap')
  const pressedCap = cap.clear ? await pressKey(clearBtn) : false
  const afterCap = await probe()
  check('sort-clear-cap-focus', 'contract', '排序面板所有欄都排了(加排序停用)→ 按「清除全部」→ 焦點落在加排序(清掉之後可按)',
    pressedCap && afterCap.focus === 'add', { pressed: pressedCap, focus: afterCap.focus })

  // ── 欄位顯示面板(2026-11-15 併入):只有「恢復預設」,沒有「清除全部」、沒有加條件鈕 ──
  const V = DEFAULTS.vis
  const visModified = await scene('vis-modified')
  check('vis-reset-shown', 'contract', '欄位顯示面板:目前 ≠ 產品預設 → 標題列出現「恢復預設」', visModified.reset, visModified)
  check('vis-dismiss', 'control', '欄位顯示面板:× 恆在', visModified.dismiss, visModified)
  check('vis-live-region', 'control', '欄位顯示面板:polite 區域恆在', visModified.liveRole === 'status/polite', { liveRole: visModified.liveRole })
  const visUnlisted = await scene('vis-modified-unlisted')
  check('vis-reset-shown-unlisted', 'contract', '欄位顯示面板:與預設只差在預設沒寫到的欄(那一欄被收起;沒寫 = 顯示)→ 標題列出現「恢復預設」', visUnlisted.reset, visUnlisted)
  const visEqual = await scene('vis-equal')
  check('vis-reset-hidden-equal', 'contract', '欄位顯示面板:目前 = 產品預設(多寫一個 key: true 也算一樣,沒寫 = 顯示)→ 不出現「恢復預設」', !visEqual.reset, visEqual)
  const visNoDefault = await scene('vis-nodefault')
  check('vis-reset-hidden-nodefault', 'contract', '欄位顯示面板:沒有預設(不傳)→ 收起了幾欄也不出現「恢復預設」', !visNoDefault.reset, visNoDefault)

  await scene('vis-modified')
  const pressedVis = await pressKey(resetBtn)
  const afterVis = await probe()
  check('vis-reset-click-value', 'contract', '欄位顯示面板:按「恢復預設」→ 值 = 產品預設(不是全部顯示)', pressedVis && afterVis.value === V.saved, { pressed: pressedVis, value: afterVis.value })
  check('vis-reset-click-focus', 'contract', '欄位顯示面板:按「恢復預設」(焦點在它上面)→ 焦點落在標題列 ×(這個面板沒有加條件鈕;不是 body)', pressedVis && afterVis.focus === 'dismiss', { pressed: pressedVis, focus: afterVis.focus })
  check('vis-reset-click-announce', 'contract', `欄位顯示面板:按「恢復預設」→ polite 區域唸「${V.reset}」`, pressedVis && afterVis.live === V.reset, { pressed: pressedVis, live: afterVis.live })
  let afterVisEdit = null
  if (pressedVis) {
    // 再切一欄:按不到 = 量具壞了(上一步剛確認面板在),不是產品裁決
    if (!(await pressKey('toggle'))) throw new InstrumentError('欄位顯示面板:找不到可按的「隱藏此欄」,量不到「再改一處」')
    afterVisEdit = await probe()
  }
  check('vis-reset-edit-silences', 'contract', '欄位顯示面板:恢復預設之後再切一欄 → 那句播報清空(下一次才唸得出來)',
    pressedVis && afterVisEdit && afterVisEdit.value !== V.saved && afterVisEdit.live === '', { pressed: pressedVis, after: afterVisEdit && { value: afterVisEdit.value, live: afterVisEdit.live } })

  // ── 欄位顯示面板的順序(2026-11-15 B12):面板接了順序時「恢復預設」連順序一起還原 ──
  const panelOnly = (json) => (json ? JSON.stringify(JSON.parse(json).filter((id) => VIS_IDS.includes(id))) : null)
  const want = (ids) => JSON.stringify(ids)
  const orderOnly = await scene('vis-order-only')
  check('vis-order-only-shown', 'contract', '欄位顯示面板:顯示與預設相同、只拖過順序 → 標題列出現「恢復預設」', orderOnly.reset, orderOnly)
  // ── 固定零件(4b,2026-11-15):搜尋框 / 拖曳把手不靠參數 ──
  const unlocked = orderOnly.rows.filter((r) => !r.locked)
  const locked = orderOnly.rows.filter((r) => r.locked)
  check('vis-row-handles', 'contract', `欄位顯示面板:每一個沒鎖的欄位列都有拖曳把手(鍵值鎖定 → ${VIS_IDS.length - 1} 列)`,
    unlocked.length === VIS_IDS.length - 1 && unlocked.every((r) => r.handle), { rows: orderOnly.rows })
  check('vis-locked-no-handle', 'contract', '欄位顯示面板:鎖定欄沒有拖曳把手、有鎖頭', locked.length === 1 && locked.every((r) => !r.handle && r.lock), { rows: orderOnly.rows })
  check('vis-search-shown', 'contract', '欄位顯示面板:搜尋框恆在(沒有開關參數)', visModified.search && orderOnly.search, { modified: visModified.search, orderOnly: orderOnly.search })
  // 搜尋不到欄位(4c):修前整塊空白、一個字都沒有
  const searchFor = async (text) => {
    // 沒有搜尋框 = 這一列也紅(元件的錯,不是量不到)
    const box = page.getByRole('textbox', { name: '搜尋欄位' })
    if (await box.count() === 0) return { said: '沒有搜尋框' }
    await box.fill(text)
    await d.settle()
    return page.evaluate(() => {
      const status = document.querySelector('[data-panel-empty-status]')
      const root = status.parentElement
      const row = [...root.querySelectorAll('[role="presentation"]')].find((el) => el.textContent === status.textContent && el.getBoundingClientRect().height > 0)
      return { said: status.textContent, shown: row ? Math.round(row.getBoundingClientRect().height) : 0, columns: window.__visColumns(), buttons: root.querySelectorAll('button').length }
    })
  }
  const hit = await searchFor('狀態')
  const spaced = await searchFor(' 狀態 ')
  const miss = await searchFor('沒有這一欄')
  const back = await searchFor('')
  check('vis-search-empty', 'contract', '欄位顯示面板:搜尋不到欄位 → 清單位置一列「沒有符合的欄位」(32 高)、讀屏念同一句、標題列與底部按鈕還在;有符合的(頭尾多打空白也算)、清掉搜尋字就沒有這一列',
    miss.said === '沒有符合的欄位' && miss.shown === 32 && miss.columns === 0 && miss.buttons >= 2 && hit.said === '' && hit.columns === 1 && spaced.said === '' && spaced.columns === 1 && back.said === '' && back.columns === VIS_IDS.length,
    { hit, spaced, miss, back })
  const orderPartial = await scene('vis-order-partial')
  check('vis-order-partial-listed', 'contract', `欄位顯示面板:consumer 的 columnOrder 只寫到 2 欄 → 面板照樣列出全部 ${VIS_IDS.length} 欄(沒寫到的照 columns 接在後面)`,
    // 比先後不只比列數:沒寫到的欄排到最前面也是 5 列(2026-12-31)
    orderPartial.rows.map((r) => r.label).join() === '鍵值,摘要,狀態,到期日,更新時間', { rows: orderPartial.rows.map((r) => r.label) })
  await scene('vis-order-empty')
  const box = await page.evaluate(() => window.__visHandleBox())
  if (box) {
    // 指標拖曳:按下 → 移過門檻 → 移到下一列的位置 → 放開(同 drag-runtime-contract.mjs 的步法;每一步之間的短暫等待是讓 dnd-kit 感測器處理事件的互動節拍)
    await page.mouse.move(box.x, box.y)
    await page.mouse.down()
    for (const dy of [3, 10, 20, Math.round(box.rowHeight * 1.2)]) {
      await page.mouse.move(box.x, box.y + dy, { steps: 3 })
      await untilSettled(page)
    }
    await page.mouse.up()
    await d.settle()
  }
  const afterEmptyDrag = await probe()
  const emptyOrder = afterEmptyDrag.order ? JSON.parse(afterEmptyDrag.order) : []
  const emptyPanelOrder = emptyOrder.filter((id) => VIS_IDS.includes(id))
  check('vis-order-empty-drag', 'contract', '欄位顯示面板:consumer 的 columnOrder 從 [] 開始 → 拖第一個沒鎖的欄往下一列 → 順序改了(五欄都在、與 columns 順序不同)',
    Boolean(box) && emptyPanelOrder.length === VIS_IDS.length && JSON.stringify(emptyPanelOrder) !== JSON.stringify(VIS_IDS),
    { handle: Boolean(box), order: afterEmptyDrag.order })
  const orderNoDefault = await scene('vis-order-nodefault')
  check('vis-order-nodefault-hidden', 'contract', '欄位顯示面板(拖過):兩個預設都沒傳 → 不出現「恢復預設」', !orderNoDefault.reset, orderNoDefault)
  const orderDefaultOnly = await scene('vis-order-default-only')
  check('vis-order-default-only-shown', 'contract', '欄位顯示面板:只傳 defaultColumnOrder(預設全部顯示)、收起了一欄 → 標題列出現「恢復預設」', orderDefaultOnly.reset, orderDefaultOnly)

  await scene('vis-order-only')
  const pressedOrderOnly = await pressKey(resetBtn)
  const afterOrderOnly = await probe()
  check('vis-order-columns-click-order', 'contract', '欄位顯示面板:沒傳 defaultColumnOrder → 按「恢復預設」順序回到 columns 定義順序', pressedOrderOnly && afterOrderOnly.order === want(VIS_IDS),
    { pressed: pressedOrderOnly, order: afterOrderOnly.order, want: VIS_IDS })

  await scene('vis-order-default')
  const pressedOrder = await pressKey(resetBtn)
  const afterOrder = await probe()
  const savedFull = [VIS_SYSTEM_COL, ...VIS_SAVED_ORDER]
  check('vis-order-click-value', 'contract', '欄位顯示面板(顯示與順序都改過):按「恢復預設」→ 顯示 = defaultVisibility', pressedOrder && afterOrder.value === V.saved, { pressed: pressedOrder, value: afterOrder.value })
  check('vis-order-click-order', 'contract', '欄位顯示面板(顯示與順序都改過):按「恢復預設」→ 面板那幾欄的順序 = defaultColumnOrder', pressedOrder && panelOnly(afterOrder.order) === want(VIS_SAVED_ORDER),
    { pressed: pressedOrder, order: afterOrder.order, want: VIS_SAVED_ORDER })
  const orderAfter = afterOrder.order ? JSON.parse(afterOrder.order) : []
  check('vis-order-keeps-others', 'contract', `欄位顯示面板:按「恢復預設」→ consumer columnOrder 裡面板沒列的 ${VIS_SYSTEM_COL} 留在原位(第一個、只有一個)`,
    pressedOrder && orderAfter[0] === VIS_SYSTEM_COL && orderAfter.filter((id) => id === VIS_SYSTEM_COL).length === 1, { pressed: pressedOrder, order: afterOrder.order, want: savedFull })
  check('vis-order-click-focus', 'contract', '欄位顯示面板(顯示與順序都改過):按「恢復預設」→ 焦點落在標題列 ×(按鈕隨順序一起回到預設而消失)', pressedOrder && afterOrder.focus === 'dismiss', { pressed: pressedOrder, focus: afterOrder.focus })
  check('vis-order-click-announce', 'contract', `欄位顯示面板(顯示與順序都改過):按「恢復預設」→ polite 區域唸「${V.reset}」`, pressedOrder && afterOrder.live === V.reset, { pressed: pressedOrder, live: afterOrder.live })

  await scene('vis-order-locked')
  const pressedLocked = await pressKey(resetBtn)
  const afterLocked = await probe()
  check('vis-order-locked-first', 'contract', '欄位顯示面板:欄位定義把鎖定欄寫在第二個、沒傳 defaultColumnOrder → 按「恢復預設」鎖定欄排最前、其餘照 columns 順序',
    pressedLocked && afterLocked.order === want(VIS_LOCKED_FIRST_ORDER), { pressed: pressedLocked, order: afterLocked.order, want: VIS_LOCKED_FIRST_ORDER })

  await scene('vis-order-default-only')
  const pressedDefaultOnly = await pressKey(resetBtn)
  const afterDefaultOnly = await probe()
  check('vis-order-default-only-click', 'contract', '欄位顯示面板:只傳 defaultColumnOrder → 按「恢復預設」全部顯示、順序 = defaultColumnOrder',
    pressedDefaultOnly && afterDefaultOnly.value === '{}' && afterDefaultOnly.order === want(VIS_SAVED_ORDER), { pressed: pressedDefaultOnly, value: afterDefaultOnly.value, order: afterDefaultOnly.order })

  // ── 排序面板 labels(2026-11-15 審查 A 第 2 輪):每個字在對的元素 / 屬性上(位置按結構找,見 harness sortLabelParts)──
  const L = SORT_LABELS_EN
  const probeLabels = async (name) => {
    const p = await page.evaluate(() => window.__probeLabels())
    // 兩列條件找不到 = 量具對不到元件結構(不是產品裁決):場景給的就是兩列
    if (!p || p.rows.length !== 2) throw new InstrumentError(`排序面板 labels 場景 ${name}:找不到兩列條件(實得 ${p ? p.rows.length : '無'} 列)—— 量具的結構定位對不到元件`)
    return p
  }
  await scene('sort-labels')
  const pl = await probeLabels('sort-labels')
  const every = (key, want) => pl.rows.every((r) => r[key] === want)
  check('sort-labels-title', 'contract', `排序面板 labels:標題列的標題 = title「${L.title}」`, pl.title === L.title, { title: pl.title })
  check('sort-labels-reset', 'contract', `排序面板 labels:標題列 RotateCcw 鈕的讀屏名稱 = resetToDefault「${L.resetToDefault}」`, pl.reset === L.resetToDefault, { reset: pl.reset })
  check('sort-labels-close', 'contract', `排序面板 labels:標題列 × 的讀屏名稱 = close「${L.close}」`, pl.close === L.close, { close: pl.close })
  check('sort-labels-add', 'contract', `排序面板 labels:加條件那一排 Plus 鈕的字 = addSort「${L.addSort}」`, pl.add === L.addSort, { add: pl.add })
  check('sort-labels-clear', 'contract', `排序面板 labels:加條件那一排另一顆的字 = clearAll「${L.clearAll}」`, pl.clear === L.clearAll, { clear: pl.clear })
  check('sort-labels-drag', 'contract', `排序面板 labels:每一列拖曳把手的讀屏名稱 = dragToReorder「${L.dragToReorder}」+ 欄名`, pl.rows.every((r, i) => r.drag === named(L.dragToReorder, SORT_ROW_NAMES[i])), { rows: pl.rows.map((r) => r.drag) })
  check('sort-labels-field', 'contract', `排序面板 labels:每一列第一個下拉(欄位)的讀屏名稱 = fieldAriaLabel「${L.fieldAriaLabel}」`, every('field', L.fieldAriaLabel), { rows: pl.rows.map((r) => r.field) })
  check('sort-labels-direction', 'contract', `排序面板 labels:每一列第二個下拉(方向)的讀屏名稱 = directionAriaLabel「${L.directionAriaLabel}」`, every('direction', L.directionAriaLabel), { rows: pl.rows.map((r) => r.direction) })
  check('sort-labels-direction-text', 'contract', `排序面板 labels:方向下拉顯示的字 = ascending「${L.ascending}」(升冪那一列)/ descending「${L.descending}」(降冪那一列)`,
    pl.rows[0].directionText === L.ascending && pl.rows[1].directionText === L.descending, { rows: pl.rows.map((r) => r.directionText) })
  check('sort-labels-delete', 'contract', `排序面板 labels:每一列 Trash 鈕的讀屏名稱 = deleteCondition「${L.deleteCondition}」+ 欄名`, pl.rows.every((r, i) => r.del === named(L.deleteCondition, SORT_ROW_NAMES[i])), { rows: pl.rows.map((r) => r.del) })
  const pressLabel = async (kind) => {
    const ok = await page.evaluate((k) => window.__markLabels(k), kind)
    if (!ok) return false
    await d.focus('[data-press-target]')
    await page.evaluate(() => document.querySelector('[data-press-target]')?.removeAttribute('data-press-target'))
    await d.press('Enter')
    return true
  }
  for (const [kind, key, id] of [['reset', 'resetToDefaultDone', 'sort-labels-reset-announce'], ['clear', 'clearAllDone', 'sort-labels-clear-announce']]) {
    await scene('sort-labels')
    const pressed = await pressLabel(kind)
    const after = await page.evaluate(() => window.__probeLabels())
    check(id, 'contract', `排序面板 labels:按${kind === 'reset' ? '標題列 RotateCcw 鈕' : '加條件那一排另一顆'} → polite 區域唸 ${key}「${L[key]}」`, pressed && after?.live === L[key], { pressed, live: after?.live })
  }
  // 不傳 labels:每個位置 = 面板出口的預設值(DATA_TABLE_SORT_MANAGER_DEFAULT_LABELS)
  await scene('sort-labels-default')
  const pd = await probeLabels('sort-labels-default')
  const D = await page.evaluate(() => window.__sortManagerDefaults)
  const wantDefault = { title: D.title, reset: D.resetToDefault, close: D.close, add: D.addSort, clear: D.clearAll, rows: [
    { drag: named(D.dragToReorder, SORT_ROW_NAMES[0]), field: D.fieldAriaLabel, direction: D.directionAriaLabel, directionText: D.ascending, del: named(D.deleteCondition, SORT_ROW_NAMES[0]) },
    { drag: named(D.dragToReorder, SORT_ROW_NAMES[1]), field: D.fieldAriaLabel, direction: D.directionAriaLabel, directionText: D.descending, del: named(D.deleteCondition, SORT_ROW_NAMES[1]) },
  ] }
  const gotDefault = { title: pd.title, reset: pd.reset, close: pd.close, add: pd.add, clear: pd.clear, rows: pd.rows }
  check('sort-labels-defaults', 'contract', '排序面板不傳 labels:每個位置 = DATA_TABLE_SORT_MANAGER_DEFAULT_LABELS 的同一個鍵(刪除鈕、拖曳把手後面接欄名)', JSON.stringify(gotDefault) === JSON.stringify(wantDefault), { got: gotDefault, want: wantDefault })

  // ── 欄位顯示面板 labels(5b,2026-11-26 E9):12 個鍵各一格,每個字在對的元素 / 屬性上(位置按結構找,見 harness visLabelParts)──
  const VL = VIS_LABELS_EN
  const probeVisLabels = async (name) => {
    const p = await page.evaluate(() => window.__probeVisLabels())
    // 五列找不到 = 量具對不到元件結構(不是產品裁決):場景給的就是五欄
    if (!p || p.rows.length !== VIS_IDS.length) throw new InstrumentError(`欄位顯示面板 labels 場景 ${name}:找不到 ${VIS_IDS.length} 列(實得 ${p ? p.rows.length : '無'} 列)—— 量具的結構定位對不到元件`)
    return p
  }
  await scene('vis-labels')
  const vl = await probeVisLabels('vis-labels')
  const withNames = (rows) => rows.map((r, i) => ({ ...r, name: VIS_ROW_NAMES[i] }))
  const vlRows = withNames(vl.rows), vlUnlocked = vlRows.filter((r) => !r.locked)
  check('vis-labels-title', 'contract', `欄位顯示面板 labels:標題列的標題 = title「${VL.title}」`, vl.title === VL.title, { title: vl.title })
  check('vis-labels-search-placeholder', 'contract', `欄位顯示面板 labels:搜尋框的 placeholder = searchPlaceholder「${VL.searchPlaceholder}」`, vl.searchPlaceholder === VL.searchPlaceholder, { placeholder: vl.searchPlaceholder })
  check('vis-labels-search-aria', 'contract', `欄位顯示面板 labels:搜尋框的讀屏名稱 = searchAriaLabel「${VL.searchAriaLabel}」`, vl.searchAria === VL.searchAriaLabel, { aria: vl.searchAria })
  check('vis-labels-reset', 'contract', `欄位顯示面板 labels:標題列 RotateCcw 鈕的讀屏名稱 = resetToDefault「${VL.resetToDefault}」`, vl.reset === VL.resetToDefault, { reset: vl.reset })
  check('vis-labels-show-all', 'contract', `欄位顯示面板 labels:有一欄收起 → 底部按鈕的字 = showAll「${VL.showAll}」`, vl.bulk === VL.showAll, { bulk: vl.bulk })
  check('vis-labels-drag', 'contract', `欄位顯示面板 labels:每一個沒鎖的欄位列,拖曳把手的讀屏名稱 = dragToReorder「${VL.dragToReorder}」+ 欄名(${VIS_IDS.length - 1} 列)`,
    vlUnlocked.length === VIS_IDS.length - 1 && vlUnlocked.every((r) => r.drag === named(VL.dragToReorder, r.name)), { rows: vlUnlocked.map((r) => r.drag) })
  check('vis-labels-hide-column', 'contract', `欄位顯示面板 labels:顯示中的欄(Eye)的眼睛鈕讀屏名稱 = hideColumn「${VL.hideColumn}」+ 欄名`,
    vl.rows.filter((r) => !r.hidden).length === VIS_IDS.length - 1 && vlRows.filter((r) => !r.hidden).every((r) => r.toggle === named(VL.hideColumn, r.name)), { rows: vl.rows })
  check('vis-labels-show-column', 'contract', `欄位顯示面板 labels:收起的欄(EyeOff)的眼睛鈕讀屏名稱 = showColumn「${VL.showColumn}」+ 欄名`,
    vl.rows.filter((r) => r.hidden).length === 1 && vlRows.filter((r) => r.hidden).every((r) => r.toggle === named(VL.showColumn, r.name)), { rows: vl.rows })
  const pressVisLabel = async (kind) => {
    const ok = await page.evaluate((k) => window.__markVisLabels(k), kind)
    if (!ok) return false
    await d.focus('[data-press-target]')
    await page.evaluate(() => document.querySelector('[data-press-target]')?.removeAttribute('data-press-target'))
    await d.press('Enter')
    return true
  }
  // 底部按鈕按兩下:有一欄收起 →「顯示全部」→ 唸 showAllDone、字換成「全部隱藏」→ 再按 → 唸 hideAllDone
  const pressedShowAll = await pressVisLabel('bulk')
  const afterShowAll = await page.evaluate(() => window.__probeVisLabels())
  check('vis-labels-show-all-announce', 'contract', `欄位顯示面板 labels:按底部「${VL.showAll}」→ polite 區域唸 showAllDone「${VL.showAllDone}」`, pressedShowAll && afterShowAll?.live === VL.showAllDone, { pressed: pressedShowAll, live: afterShowAll?.live })
  check('vis-labels-hide-all', 'contract', `欄位顯示面板 labels:全部顯示之後 → 底部按鈕的字 = hideAll「${VL.hideAll}」`, pressedShowAll && afterShowAll?.bulk === VL.hideAll, { pressed: pressedShowAll, bulk: afterShowAll?.bulk })
  const pressedHideAll = await pressVisLabel('bulk')
  const afterHideAll = await page.evaluate(() => window.__probeVisLabels())
  check('vis-labels-hide-all-announce', 'contract', `欄位顯示面板 labels:再按底部「${VL.hideAll}」→ polite 區域唸 hideAllDone「${VL.hideAllDone}」`, pressedHideAll && afterHideAll?.live === VL.hideAllDone, { pressed: pressedHideAll, live: afterHideAll?.live })
  await scene('vis-labels')
  const pressedVisReset = await pressVisLabel('reset')
  const afterVisReset = await page.evaluate(() => window.__probeVisLabels())
  check('vis-labels-reset-announce', 'contract', `欄位顯示面板 labels:按標題列 RotateCcw 鈕 → polite 區域唸 resetToDefaultDone「${VL.resetToDefaultDone}」`, pressedVisReset && afterVisReset?.live === VL.resetToDefaultDone, { pressed: pressedVisReset, live: afterVisReset?.live })
  // 不傳 labels:每個位置 = 面板出口的預設值(DATA_TABLE_COLUMN_VISIBILITY_PANEL_DEFAULT_LABELS;預設字 = 2026-11-26 前寫死的字)
  await scene('vis-labels-default')
  const vd = await probeVisLabels('vis-labels-default')
  const VD = await page.evaluate(() => window.__visPanelDefaults)
  const visView = (p) => ({ title: p.title, reset: p.reset, searchPlaceholder: p.searchPlaceholder, searchAria: p.searchAria, bulk: p.bulk,
    rows: p.rows.map((r) => ({ toggle: r.toggle, drag: r.locked ? null : r.drag })) })
  const wantVisDefault = { title: VD.title, reset: VD.resetToDefault, searchPlaceholder: VD.searchPlaceholder, searchAria: VD.searchAriaLabel, bulk: VD.showAll,
    rows: withNames(vd.rows).map((r) => ({ toggle: named(r.hidden ? VD.showColumn : VD.hideColumn, r.name), drag: r.locked ? null : named(VD.dragToReorder, r.name) })) }
  check('vis-labels-defaults', 'contract', '欄位顯示面板不傳 labels:每個位置 = DATA_TABLE_COLUMN_VISIBILITY_PANEL_DEFAULT_LABELS 的同一個鍵(每一列的鈕、把手後面接欄名)', JSON.stringify(visView(vd)) === JSON.stringify(wantVisDefault), { got: visView(vd), want: wantVisDefault })

  // ── 寬度(6,2026-11-15 A19):width / minWidth / maxWidth + 下限 + 視窗夾限;預設寬不變;PopoverContent width ──
  const widthScene = async (name) => {
    await scene(name)
    const p = await page.evaluate(() => window.__probeWidth())
    if (!p || !p.host || !p.panel) throw new InstrumentError(`寬度場景 ${name}:量不到外層浮層 / 面板根元素`)
    return p
  }
  const near = (a, b) => Math.abs(a - b) <= TOL
  // [場景, 契約列, 說明, 期望寬(根字級 px → px)];rem 的值跟著根字級算(預設 30rem / 下限 25rem 等都是 rem)
  const WIDTH_ROWS = [
    ['sort-w-default', '排序面板不傳寬度參數 → 預設 30rem(畫面不變)', (px) => 30 * px],
    ['sort-w-param', '排序面板 width={600} → 600', () => 600],
    ['sort-w-floor', '排序面板 width={200}(比下限窄)→ 照下限 25rem', (px) => 25 * px],
    ['sort-w-max', '排序面板 width={700} maxWidth={560} → 560', () => 560],
    ['sort-w-min', '排序面板只傳 minWidth={560} → 560(下限往上拉,預設 30rem 被撐開)', () => 560],
    ['filter-w-default', '篩選面板(平面)不傳寬度參數 → 預設 640(畫面不變)', () => 640],
    ['filter-w-nested-default', '篩選面板(巢狀)不傳寬度參數 → 預設 760(畫面不變)', () => 760],
    ['filter-w-param', '篩選面板(平面)width={720} → 720', () => 720],
    ['filter-w-nested-param', '篩選面板(巢狀)width={720} → 720 + 群組外框差額 120 = 840', () => 840],
    ['filter-w-floor', '篩選面板 width={300}(比下限窄)→ 照下限 35rem', (px) => 35 * px],
    ['filter-w-max', '篩選面板 width={800} maxWidth={700} → 700', () => 700],
    ['filter-w-min', '篩選面板只傳 minWidth={700} → 700', () => 700],
    ['vis-w-default', '欄位顯示面板不傳寬度參數 → 撐滿外層給的 w-72(18rem,畫面不變)', (px) => 18 * px],
    ['vis-w-param', '欄位顯示面板 width={360} → 360', () => 360],
    ['vis-w-floor', '欄位顯示面板 width={120}(比下限窄)→ 照下限 15.5rem', (px) => 15.5 * px],
    ['vis-w-max', '欄位顯示面板 width={400} maxWidth={320} → 320', () => 320],
    ['vis-w-min', '欄位顯示面板只傳 minWidth={320} → 320(外層給的 18rem 被撐開)', () => 320],
  ]
  for (const [id, title, want] of WIDTH_ROWS) {
    const p = await widthScene(id)
    const w = want(p.rootPx)
    check(id, 'contract', title, near(p.panel.width, w), { want: w, panel: p.panel.width, rootPx: p.rootPx })
    if (id.endsWith('-floor')) {
      // 下限的算式(各元件常數旁)= 固定零件 + 會長的那一格的最窄可用寬:排序的欄位下拉 / 欄位顯示的欄名 ≥ 10rem(同篩選面板的欄位下拉)、篩選的值欄 ≥ 7.5rem(同條件下拉)。
      // 只量「有沒有東西凸出去」不夠:排序列在 200px 時按鈕會被壓扁、欄位下拉縮到 0,卻沒有任何盒子越過面板右緣(2026-11-15 selftest 抓到)
      const cellMin = (id.startsWith('filter') ? 7.5 : 10) * p.rootPx
      const panelName = id.startsWith('sort') ? '排序面板' : id.startsWith('filter') ? '篩選面板' : '欄位顯示面板'
      const cellName = id.startsWith('sort') ? '欄位下拉' : id.startsWith('filter') ? '值欄' : '欄名'
      // 場景給的就有一列:找不到那一格 = 量具的結構定位對不到元件(不是產品裁決)
      if (p.flexCell == null) throw new InstrumentError(`寬度場景 ${id}:找不到${panelName}第一列的${cellName}`)
      check(`${id}-fits`, 'contract', `${panelName}在下限寬裡:${cellName} ≥ ${cellMin}(最窄可用寬,-1 容差)、沒有任何元素凸出面板右緣(> ${TOL})—— 列沒被擠壞 = 下限算得對`,
        p.flexCell != null && p.flexCell >= cellMin - 1 && p.stickOut <= TOL, { flexCell: p.flexCell, cellMin, stickOut: p.stickOut, panel: p.panel.width })
    }
    if (id === 'sort-w-param') {
      check('popover-w-hug', 'contract', 'PopoverContent width="hug" → 外層跟裡面的面板一樣寬(+ 左右各 1px 邊框)', near(p.host.width, p.panel.width + 2), { host: p.host.width, panel: p.panel.width })
    }
  }
  const pxScene = await widthScene('pop-w-px')
  check('popover-w-px', 'contract', 'PopoverContent width={420} → 外層 420', near(pxScene.host.width, 420), { host: pxScene.host.width })
  const minScene = await widthScene('pop-minw')
  check('popover-w-min', 'contract', 'PopoverContent width="hug" minWidth={240} 裝窄內容 → 外層 240', near(minScene.host.width, 240), { host: minScene.host.width })
  const noMinScene = await widthScene('pop-minw-none')
  check('popover-w-min-control', 'contract', '對照:同一份窄內容不傳 minWidth → 外層 < 240(內容本身比下限窄)', noMinScene.host.width < 240 - TOL, { host: noMinScene.host.width })
  const filterRows = async (name) => {
    await scene(name)
    const rows = await page.evaluate(() => window.__probeFilterRows())
    if (!rows?.length) throw new InstrumentError(`寬度場景 ${name}:量不到條件列`)
    return rows
  }
  // 兩種排法都量:有「介於」的(every-op)與平常的
  const roomy = [...await filterRows('filter-w-floor'), ...await filterRows('filter-w-nested-default'), ...await filterRows('filter-w-every-op'), ...await filterRows('filter-w-every-op-nested')]
  check('filter-w-row-free', 'contract', '視窗放得下篩選面板的下限時,條件列與群組不設最窄寬', roomy.every((r) => r.rowMin === '0px'), roomy.map((r) => r.rowMin))
  // 「含其中之一」、「且 / 或」放不放得下看中文字寬:先確認中文真的由中文字型畫(BL-276)
  const font = await probeCjkFont(page)
  if (!font.ok) throw new InstrumentError(describeCjkFont(font))
  // 三格的寬:值先拿夠,每一條同一組寬
  const cellsOf = async (name) => { await scene(name); return page.evaluate(() => window.__probeCells()) }
  // 英數字的字寬隨機器裝的字型變(DS 不帶字型):CI 的預設字型比設計用的寬,「Due date」就放不下 —— 那是機器的字型,不是版面。
  // 這一段自己掛固定的字型檔,字寬不取整,每台機器都一樣;數字與字母各自縮放到設計用的那組寬(「三格的寬」:一個日期 82、「Due date」60、「is between」71、「And」27 以內)
  const latin = await page.evaluate(async (data) => {
    const faces = [['U+2F-39', '109%'], ['U+20-2E,U+3A-7E', '102.5%']].map(([unicodeRange, sizeAdjust]) => new FontFace('Roboto', `url(data:font/woff2;base64,${data})`, { weight: '100 900', unicodeRange, sizeAdjust }))
    for (const face of faces) document.fonts.add(await face.load())
    const style = document.createElement('style')
    style.textContent = '*{text-rendering:geometricPrecision!important}'
    document.head.append(style)
    window.__fixedLatinOff = () => { for (const face of faces) document.fonts.delete(face); style.remove() }
    const width = (text) => { const el = document.createElement('span'); el.className = 'text-body'; el.style.cssText = 'position:absolute;white-space:nowrap'; el.textContent = text; document.body.append(el); const w = el.getBoundingClientRect().width; el.remove(); return Math.round(w * 100) / 100 }
    return Object.fromEntries(['2020/02/02', 'Due date', 'is between', 'And'].map((text) => [text, width(text)]))
  }, wideTestFont())
  const LATIN = { '2020/02/02': 81.84, 'Due date': 58.6, 'is between': 70.42, And: 26.99 }
  if (Object.entries(LATIN).some(([text, w]) => Math.abs(latin[text] - w) > 0.3)) throw new InstrumentError(`固定的英數字型沒有套上:要 ${JSON.stringify(LATIN)},量到 ${JSON.stringify(latin)}`)
  const cut = []
  try {
    for (const density of ['md', 'lg']) {
      await page.evaluate((d) => document.documentElement.setAttribute('data-density', d), density)
      for (const [name, words] of [['filter-range', ['且', '含其中之一']], ['filter-range-nested', ['且', '含其中之一']], ['filter-range-en', ['And']], ['filter-range-nested-en', ['And']]]) {
        const rows = await cellsOf(name)
        const want = ['2020/02/02', ...words, ...(name.endsWith('-en') ? ['Due date', 'is between'] : [])]
        const seen = rows.flatMap((r) => r.texts).filter((x) => want.includes(x.text))
        if (want.some((t) => !seen.some((x) => x.text === t))) throw new InstrumentError(`寬度場景 ${name}(${density}):要量到 ${want.join('、')},實得 ${JSON.stringify(rows.map((r) => r.texts))}`)
        // 比小數:整數的 clientWidth / scrollWidth 看不出半個像素
        for (const x of seen) if (x.needs > x.has + 0.1) cut.push({ name, density, ...x, cells: rows[0].cells })
      }
      // 最窄的面板放不下兩個日期:「且 / 或」縮到剛好(比平常的 80 窄),欄位、條件都讓到底(106、116),剩下的全給值
      const [{ label, cells: [field, operator] }] = await cellsOf('filter-range-narrow')
      if (label > 79 || !near(field[1], 106) || !near(operator[1], 116)) cut.push({ name: 'filter-range-narrow', density, text: '「且 / 或」要比 80 窄,欄位、條件要是 106、116', label, cells: [field, operator] })
    }
  } finally {
    await page.evaluate(() => { document.documentElement.removeAttribute('data-density'); window.__fixedLatinOff() })
  }
  check('filter-cells-range-fits', 'contract', '面板預設寬(平鋪、巢狀 × 標準、寬鬆密度 × 中文、英文的「且 / 或」):日期「介於」的兩個日期、「含其中之一」、「且 / 或」、「Due date」、「is between」都沒被截;最窄 560 時「且 / 或」縮到剛好、欄位 106、條件 116,其餘給值', cut.length === 0, cut.slice(0, 4))
  const uneven = []
  for (const sc of ['filter-w-every-op', 'filter-w-every-op-nested', 'filter-range-wide-where']) {
    const rows = await cellsOf(sc)
    if ((sc !== 'filter-range-wide-where' && !rows.some((r) => r.cells.length === 2)) || !rows.some((r) => r.cells.length === 3)) throw new InstrumentError(`寬度場景 ${sc}:要有值與沒有值的條件都有,量到 ${rows.length} 條`)
    const { cells: [field, operator], label } = rows.find((r) => r.cells.length === 3)
    const same = (a, b) => near(a[0], b[0]) && near(a[1], b[1])
    rows.forEach((r, i) => {
      const ok = near(r.label, label) && near(r.labelHeight, rows[1].labelHeight) && same(r.cells[0], field) && near(r.cells[1][0], operator[0]) && (r.cells.length === 2 || same(r.cells[1], operator)) && r.seams.every((x) => near(x, -1)) && near(r.rest, 0)
      if (!ok) uneven.push({ sc, i, want: [field, operator, label], ...r, texts: undefined })
    })
  }
  check('filter-cells-aligned', 'contract', '每一種欄型 × 每一個運算子(平鋪、巢狀):「且 / 或」欄、欄位、條件的左緣與寬都一樣,格子接著、排滿整排;沒有值的條件由條件那一格補滿;「當」換成較寬的字也對齊、不折行', uneven.length === 0, uneven.slice(0, 3))
  // 平常(沒有「介於」):0.1.0-beta.167 的寬,每一條都是
  const PLAIN = { label: 80, field: [0, 160], operator: [159, 120] }
  const isPlain = (r) => near(r.label, PLAIN.label) && near(r.cells[0][0], 0) && near(r.cells[0][1], PLAIN.field[1]) && near(r.cells[1][0], PLAIN.operator[0]) && (r.cells.length === 2 || near(r.cells[1][1], PLAIN.operator[1])) && r.seams.every((x) => near(x, -1)) && near(r.rest, 0)
  const changed = []
  for (const sc of ['filter-w-plain', 'filter-w-plain-nested']) (await cellsOf(sc)).forEach((r, i) => { if (!isPlain(r)) changed.push({ sc, i, ...r, texts: undefined }) })
  check('filter-cells-plain', 'contract', '面板裡沒有「介於」:每一種欄型 × 其餘每一個運算子(平鋪、巢狀)都是「且 / 或」80、欄位 160、條件 120,值拿剩下的(同 0.1.0-beta.167)', changed.length === 0, changed.slice(0, 3))
  // 換成「介於」:每一格畫面記一次整個面板的寬
  const before = await cellsOf('filter-switch')
  await page.evaluate(() => {
    window.__widths = []
    const snap = () => { const w = JSON.stringify(window.__probeCells().map((r) => [r.label, r.cells[0][1], r.cells[1][1]])); if (window.__widths.at(-1) !== w) window.__widths.push(w); if (window.__widths) window.__raf = requestAnimationFrame(snap) }
    snap()
    document.querySelectorAll('#scene-host [data-panel-row-remove]')[1].previousElementSibling.children[1].setAttribute('data-switch-op', '')
  })
  await d.focus('[data-switch-op]')
  await d.press('Enter')
  await page.waitForSelector('[role="option"]')
  const at = await page.evaluate(() => [...document.querySelectorAll('[role="option"]')].findIndex((o) => o.textContent.trim() === '介於'))
  if (at < 0) throw new InstrumentError('(6) 日期欄的條件清單裡找不到「介於」')
  await d.press('Home')
  for (let i = 0; i < at; i++) await d.press('ArrowDown')
  await d.press('Enter')
  await page.waitForFunction(() => !document.querySelector('[role="option"]'))
  const switched = await page.evaluate(() => { cancelAnimationFrame(window.__raf); return { widths: window.__widths.map((w) => JSON.parse(w)), focus: document.activeElement?.hasAttribute('data-switch-op') ?? false, op: JSON.parse(window.__value()).children[1].children[0].op } })
  if (switched.op !== 'is_between') throw new InstrumentError(`(6) 沒換成「介於」,停在 ${switched.op}`)
  const oneSet = (w) => w.every((x) => x.every((n, k) => near(n, w[0][k])))
  check('filter-cells-switch', 'contract', '巢狀兩個群組,把其中一條換成「介於」→ 整個面板每一列同時換一次寬(中間沒有第三種),焦點留在條件下拉', before.every(isPlain) && switched.widths.length === 2 && switched.widths.every(oneSet) && switched.focus, switched)
  // 桌機把視窗縮到 390px:面板跟著視窗縮、條件列不縮,在面板裡左右捲
  await page.setViewportSize({ width: 390, height: 800 })
  try {
    const { rootPx, everyOp } = await page.evaluate(() => ({ rootPx: parseFloat(getComputedStyle(document.documentElement).fontSize), everyOp: window.__everyOp }))
    for (const [sc, id, title] of [
      ['filter-w-every-op', 'filter-w-390-rows', '平鋪'],
      ['filter-w-every-op-nested', 'filter-w-390-nested-rows', '巢狀'],
    ]) {
      const rows = await filterRows(sc)
      if (rows.length !== everyOp.length || !rows.some((r) => r.value != null)) throw new InstrumentError(`寬度場景 ${sc}:要 ${everyOp.length} 條條件,量到 ${rows.length}`)
      if (sc === 'filter-w-every-op') {
        const names = await page.evaluate(() => [...document.querySelectorAll('#scene-host [data-panel-row-remove]')].map((el) => el.getAttribute('aria-label')))
        const want = everyOp.map((op) => named('刪除', op.split(':')[0]))
        check('filter-row-delete-name', 'contract', '篩選面板:每一條的刪除鈕念「刪除」+ 那一條的欄名(一排裡分得出是哪一條)', JSON.stringify(names) === JSON.stringify(want), { names: names.slice(0, 6), want: want.slice(0, 6) })
      }
      const bad = rows.map((r, i) => ({ op: everyOp[i], ...r })).filter((r) => !r.removeHit || r.outsideGroup || (r.value != null && (r.value < 7.5 * rootPx - 1 || !r.valueHit)))
      check(id, 'contract', `390px 寬,${title},每一種欄型 × 每一個運算子:值欄 ≥ 7.5rem(同下限的算式),捲到底時值欄與刪除鈕都點得到`, bad.length === 0, { rows: rows.length, bad: bad.length, sample: bad.slice(0, 4) })
    }
    // 516、600:讓完還差 2、6px。2026-12-29 前這幾 px 吃進主體的右內距(跟「清除全部」不對齊),現在留住內距、可以捲那幾 px
    // 沒有「介於」、視窗比面板下限窄:「且 / 或」縮到剛好 → 欄位讓到 106 → 條件讓到 116,值留 126,再不夠才左右捲(BL-927)
    for (const [sc, id, title, all] of [
      ['filter-w-plain', 'filter-w-narrow', '平鋪', { 390: 1, 492: 1, 516: 1, 524: 0, 540: 0, 572: 0, 591: 0 }],
      ['filter-w-plain-nested', 'filter-w-narrow-nested', '巢狀', { 492: 1, 572: 1, 600: 1, 612: 0, 640: 0, 711: 0 }],
    ]) {
      const bad = []
      for (const [width, mayScroll] of Object.entries(all)) {
        await page.setViewportSize({ width: Number(width), height: 800 })
        const rows = await filterRows(sc)
        const three = rows.filter((r) => r.widths.length === 4).map((r) => r.widths)
        const [label, field, operator, value] = three[0]
        const ordered = value >= 126 - TOL && field >= 106 - TOL && operator >= 116 - TOL && label < 80 && (field > 106 + TOL || value <= 126 + TOL) && (field <= 106 + TOL || near(operator, 120)) && (value <= 126 + TOL || near(field, 160))
        const aligned = rows.every((r) => near(r.widths[0], label) && near(r.widths[1], field)) && three.every((w) => w.every((n, i) => near(n, three[0][i])))
        const scrolls = rows[0].sideways
        if (!ordered || !aligned || rows.some((r) => !r.removeHit) || (scrolls > 0 && (!mayScroll || field > 106 + TOL || operator > 116 + TOL))) bad.push({ width, cells: three[0], ordered, aligned, scrolls })
      }
      check(id, 'contract', `視窗 ${Object.keys(all).join('、')}px,${title},沒有「介於」:三格照順序讓(欄位 160 → 106、條件 120 → 116、值留 126),讓完還不夠才左右捲,每一條上下對齊`, bad.length === 0, bad)
    }
    // 要左右捲時:鍵盤停到的控件連同焦點框都露完(瀏覽器對已經露出一截的不會捲);滑鼠點只露一截的輸入框,整排不動(BL-927)
    const cut = []
    let stops = 0, removes = 0
    for (const [sc, width] of [['filter-w-plain', 390], ['filter-w-plain', 492], ['filter-w-plain-nested', 390], ['filter-w-plain-nested', 492], ['filter-w-every-op', 560]]) {
      await page.setViewportSize({ width, height: 800 })
      await scene(sc)
      await d.focus('#scene-host [data-slot="surface-body"] [role="combobox"]')
      const first = await page.evaluate(async () => ({ ...(await window.__probeFocusCut()), left: window.__rowsScroller().scrollLeft }))
      if (first.left) cut.push({ sc, width, key: '第一格本來就看得完整,卻捲了', ...first })
      for (const key of [...Array(9).fill('Tab'), ...Array(7).fill('Shift+Tab')]) {
        await d.press(key)
        const at = await page.evaluate(() => window.__probeFocusCut())
        if (!at) throw new InstrumentError(`(6) ${sc} ${width}px:按 ${key} 之後焦點不在條件列裡`)
        stops++
        if (at.remove) removes++
        if (at.cut > TOL) cut.push({ sc, width, key, ...at })
      }
    }
    if (!removes) throw new InstrumentError('(6) 鍵盤沒有停到刪除鈕')
    await page.setViewportSize({ width: 390, height: 800 })
    await scene('filter-w-plain')
    const half = await page.evaluate(() => {
      const body = window.__rowsScroller(), input = [...body.querySelectorAll('[data-panel-row-remove]')].map((remove) => remove.previousElementSibling.children[2]?.querySelector('input:not([tabindex="-1"])')).find((el) => el?.getClientRects().length)
      // 看得到的範圍 = 面板與外面每一層裁切的交集(面板可能比外層寬);捲到剛好露一半,點露出來那一截的正中間
      const clips = [], b0 = input.getBoundingClientRect()
      for (let el = input.parentElement; el; el = el.parentElement) if (getComputedStyle(el).overflowX !== 'visible') { const left = el.getBoundingClientRect().left + el.clientLeft; clips.push([left, left + el.clientWidth]) }
      const left = Math.max(0, ...clips.map((c) => c[0])), right = Math.min(innerWidth, ...clips.map((c) => c[1]))
      body.scrollLeft += Math.round(b0.left + b0.width / 2 - right)
      const b = input.getBoundingClientRect(), from = Math.max(left, b.left), to = Math.min(right, b.right), x = (from + to) / 2, y = b.top + b.height / 2
      return { x, y, wide: b.width, shown: to - from, cut: b.right - right, was: body.scrollLeft, hit: document.elementFromPoint(x, y) === input }
    })
    // 捲不出一半、或露出來的那一截點到的不是它 = 使用者點不到這個輸入框,這一列就是紅
    const reachable = half.cut > TOL && half.shown > TOL && half.shown >= half.wide / 4 && half.hit
    let jumped = null
    if (reachable) {
      await page.mouse.move(half.x, half.y)
      await page.mouse.down()
      jumped = await page.evaluate(async () => { for (let i = 0; i < 12; i++) await new Promise((next) => requestAnimationFrame(next)); return { left: window.__rowsScroller().scrollLeft, focus: document.activeElement?.tagName } })
      await page.mouse.up()
    }
    check('filter-w-narrow-focus', 'contract', `窄視窗要左右捲時:鍵盤停到的每一個控件連同焦點框都露完(平鋪、巢狀、有「介於」,${stops} 站、刪除鈕 ${removes} 站);滑鼠點只露一截的輸入框,整排不動、焦點在輸入框`, cut.length === 0 && reachable && jumped?.focus === 'INPUT' && jumped.left === half.was, { cut: cut.slice(0, 4), half, jumped })
    // 左右捲的只有條件列:標題與「加篩選 / 清除全部」那一排的位置跟沒捲時一樣,貼齊主體內距,離最後一條照原本的縫
    const moved = []
    for (const [sc, width] of [['filter-w-plain', 492], ['filter-w-plain', 516], ['filter-w-plain-nested', 492], ['filter-w-plain-nested', 540], ['filter-w-every-op', 540], ['filter-w-every-op-nested', 640]]) {
      await page.setViewportSize({ width, height: 800 })
      await scene(sc)
      const rest = await page.evaluate(() => window.__probeRowsFixed(0)), end = await page.evaluate(() => window.__probeRowsFixed(1e4))
      const same = JSON.stringify(rest.fixed) === JSON.stringify(end.fixed)
      if (rest.at !== 0 || !(end.at > TOL) || !same || rest.down || end.down || end.bodyRoom || end.stop || Math.abs(rest.left) > TOL || Math.abs(rest.right) > TOL || Math.abs(end.rowsRight) > TOL || !near(rest.gap, rest.tight)) moved.push({ sc, width, rest, end })
    }
    // 條件列那一層只左右捲:直向是面板主體的事。放得下的寬也一樣(「介於」量字寬的那一格曾經往下凸 6px)
    for (const [sc, width] of [['filter-w-plain', 1280], ['filter-w-every-op', 1280], ['filter-w-every-op-nested', 1280]]) {
      await page.setViewportSize({ width, height: 800 })
      await scene(sc)
      const rest = await page.evaluate(() => window.__probeRowsFixed(0))
      if (rest.down) moved.push({ sc, width, rest })
    }
    check('filter-w-rows-scroll-only', 'contract', '桌機把視窗縮窄到條件列放不下(平鋪 492 / 516,巢狀 492 / 540,有「介於」平鋪 540、巢狀 640):捲到最右時,標題、×、「加篩選 / 清除全部」跟沒捲時同一個位置;那一排左右貼齊主體內距、離最後一條照原本的縫,條件列(巢狀 = 群組框)右緣跟「清除全部」對齊;不多一個 Tab 停靠點;條件列那一層直向捲不動(含 1280 寬)', moved.length === 0, moved.slice(0, 2))
  } finally {
    await page.setViewportSize(VIEWPORT)
  }
  // 視窗 375px 寬:外層浮層、面板、標題列 × 全在視窗內,寬不超過「視窗 − 2rem」(+ 外層左右邊框)
  await page.setViewportSize({ width: 375, height: 800 })
  try {
    for (const [sc, id, title] of [
      ['sort-w-default', 'sort-w-375', '375px 寬:排序面板(預設 30rem)整個在視窗內、× 看得到(修前右緣到 490)'],
      ['filter-w-nested-default', 'filter-w-375', '375px 寬:篩選面板(巢狀,下限 35rem + 120px)整個在視窗內 —— 下限讓位給視窗夾限'],
      ['vis-w-wide', 'vis-w-375', '375px 寬:欄位顯示面板 width={480} 整個在視窗內'],
      ['pop-w-wide', 'popover-w-375', '375px 寬:PopoverContent width={900} 整個在視窗內'],
    ]) {
      const p = await widthScene(sc)
      const inside = (b) => !b || (b.left >= -TOL && b.right <= p.vw + TOL)
      const ok = inside(p.host) && inside(p.panel) && inside(p.dismiss) && p.host.width <= p.vw - 2 * p.rootPx + 2 + TOL
      check(id, 'contract', title, ok, { vw: p.vw, host: p.host, panel: p.panel, dismiss: p.dismiss })
    }
  } finally {
    await page.setViewportSize(VIEWPORT)
  }
  // ── (7) 打開時焦點落點(2026-12-10,BL-386;popover.spec.md「A11y 預設」開啟焦點)──
  for (const [sc, id, want, title] of [
    ['vis-modified', 'vis-open-landing', 'search', '欄位顯示面板(有「恢復預設」)打開 → 焦點在常駐搜尋框(修前落清單第一列的拖曳把手)'],
    ['sort-modified', 'sort-open-landing', 'body-field', '排序面板(有「恢復預設」)打開 → 焦點在第一列的「排序欄位」(可以填的欄位優先,BL-1450),不停在它前面的拖曳把手、標題列'],
    ['sort-empty', 'sort-empty-landing', 'body-first', '排序面板一條都沒有(有「恢復預設」)打開 → 沒有欄位可停,焦點在 body 的「加排序」,不在標題列'],
    ['filter-modified', 'filter-open-landing', 'body-first', '篩選面板(有「恢復預設」)打開 → 焦點在 body 第一個控件(第一列欄位下拉),不在標題列'],
  ]) {
    const ready = await scene(sc)
    const landing = await page.evaluate(() => window.__probeLanding())
    if (!landing) throw new InstrumentError(`(7) 場景 ${sc} 量不到落點(scene-host 不在)`)
    // 只判落點:「恢復預設」在不在由 (1)–(5) 那幾列判 —— 這一列若也要求它在,把它藏起來的突變會連帶紅這一列(selftest 抓到,2026-12-10)
    check(id, 'contract', title, landing.where === want, { reset: ready.reset, ...landing })
  }
  // 沒有條件時第一次打開:焦點在自動補上的第一列;對外送出的次數不因此變多
  for (const [sc, id, sends, fields, title] of [
    ['filter-first', 'filter-first-landing', 1, [''], '篩選面板沒有條件、第一次打開 → 焦點在自動補上的第一列「篩選欄位」(修前落在「加篩選」)'],
    ['filter-first-nested', 'filter-first-nested-landing', 1, [''], '進階分組沒有條件、第一次打開 → 焦點在第一個群組第一列的「篩選欄位」'],
    ['filter-first-prefill', 'filter-first-prefill-landing', 1, ['category'], '由儲存格帶入欄位、第一次打開 → 焦點在帶入的那一列「篩選欄位」,只送一次'],
  ]) {
    await scene(sc)
    const landing = await page.evaluate(() => window.__probeLanding())
    if (!landing) throw new InstrumentError(`(7) 場景 ${sc} 量不到落點(scene-host 不在)`)
    const { sent, value } = await page.evaluate(() => ({ sent: window.__sent(), value: JSON.parse(window.__value()) }))
    const got = value.children.flatMap((c) => (c.kind === 'group' ? c.children : [c])).map((c) => c.field)
    check(id, 'contract', title, landing.where === 'body-first' && sent === sends && JSON.stringify(got) === JSON.stringify(fields), { sent, fields: got, ...landing })
  }
  // ── (10) 只有時間的欄不進欄位清單 ──
  {
    await scene('filter-modified')
    await d.focus('[role="combobox"]')
    await d.press('Enter')
    await page.waitForSelector('[role="option"]')
    const names = await page.evaluate(() => [...document.querySelectorAll('[role="option"]')].map((o) => o.textContent.trim()))
    check('filter-no-time-column', 'contract', '篩選的欄位清單有「名稱」「類別」,沒有只有時間的「站立會議」', names.includes('名稱') && names.includes('類別') && !names.includes('站立會議'), { names })
    // 存下來的條件已經用了它:那一列看得到欄名(修前是空白,不知道要刪哪一條)
    await scene('filter-saved-time')
    const shown = await page.evaluate(() => document.querySelector('[role="combobox"]')?.textContent.trim() ?? '')
    check('filter-saved-time-column', 'contract', '存下來的條件用了只有時間的欄 → 那一列的欄位顯示「站立會議」,不是空白', shown === '站立會議', { shown })
    // 關掉篩選的欄同一條(data-table.spec.md「九之二」):存下來的條件看得到欄名與值、改得了,別的條件選不到它
    await scene('filter-saved-closed')
    const saved = await page.evaluate(() => {
      const fields = [...document.querySelectorAll('[role="combobox"][aria-label="篩選欄位"]')].map((c) => c.textContent.trim())
      return { fields, values: [...document.querySelectorAll('input[aria-label$="篩選值"]')].map((i) => ({ value: i.value, off: i.disabled })) }
    })
    check('filter-saved-closed-column', 'contract', '存下來的條件用了關掉篩選的欄 → 那一列照樣是欄名與可改的值,不是欄的代號', JSON.stringify(saved.fields) === JSON.stringify(['代號', '備註', '名稱']) && JSON.stringify(saved.values) === JSON.stringify(['A1', '急件', '甲'].map((value) => ({ value, off: false }))), saved)
    await page.evaluate(() => [...document.querySelectorAll('[role="combobox"][aria-label="篩選欄位"]')].at(-1).focus())
    await d.press('Enter')
    await page.waitForSelector('[role="option"]')
    const open = await page.evaluate(() => [...document.querySelectorAll('[role="option"]')].map((o) => o.textContent.trim()))
    check('filter-no-closed-column', 'contract', '別的條件的欄位清單沒有關掉篩選的「代號」「備註」', open.includes('名稱') && open.includes('類別') && !open.includes('代號') && !open.includes('備註'), { open })
  }
  // ── (11) 巢狀路徑沒給 id 的欄:面板交出 owner.name、表格認 owner_name ──
  {
    const fields = () => page.evaluate(() => [...document.querySelectorAll('[role="combobox"][aria-label="篩選欄位"]')].map((c) => c.textContent.trim()))
    const sorted = () => page.evaluate(() => [...document.querySelectorAll('[role="combobox"]')].map((c) => c.textContent.trim())) // 照位置讀(欄位、方向),不靠讀屏名稱:名稱放錯由 sort-labels-* 守
    const value = () => page.evaluate(() => JSON.parse(window.__value()))
    await scene('path-filter')
    const both = await fields()
    check('path-filter-saved', 'contract', '條件裡寫 owner.name 或 owner_name → 兩條都顯示「負責人」', JSON.stringify(both) === JSON.stringify(['負責人', '負責人']), { both })
    await scene('path-prefill')
    const filled = { fields: await fields(), sent: (await value()).children.map((c) => c.field) }
    check('path-filter-prefill', 'contract', '欄頭選單帶進 owner_name → 多一條「負責人」,交出去的欄名是 owner.name', JSON.stringify(filled) === JSON.stringify({ fields: ['名稱', '負責人'], sent: ['name', 'owner.name'] }), filled)
    await scene('path-sort')
    const stored = await sorted()
    check('path-sort-saved', 'contract', '存過的排序寫 owner.name → 排序面板照樣顯示「負責人」', JSON.stringify(stored) === JSON.stringify(['負責人', '升冪']), { stored })
    await scene('path-sort-both')
    const once = await sorted()
    check('path-sort-both', 'contract', '存過的排序同一欄兩個名字都有 → 只列一個「負責人」,方向 = 表格在排的那一筆(降冪)', JSON.stringify(once) === JSON.stringify(['名稱', '升冪', '負責人', '降冪']), { once })
    await scene('path-sort-new')
    await d.focus('[data-panel-add-row] button')
    await d.press('Enter')
    const added = await value()
    check('path-sort-ids', 'contract', '排序面板加「負責人」→ 交出表格認得的 owner_name', JSON.stringify(added) === JSON.stringify([{ id: 'owner_name', desc: false }]), { added })
  }
  // ── (8) 刪掉一條:焦點接到下一條 → 上一條 → 加條件鈕 ──
  for (const [sc, index, id, count, want, title] of [
    ['sort-cap', 1, 'sort-remove-next', 2, 'remover 1', '排序面板三條刪中間 → 焦點在下一條的刪除鈕'],
    ['sort-cap', 2, 'sort-remove-prev', 2, 'remover 1', '排序面板三條刪最後一條 → 焦點在上一條的刪除鈕'],
    ['sort-nodefault', 0, 'sort-remove-last-one', 0, 'add', '排序面板只有一條、刪掉 → 焦點在「加排序」'],
    ['filter-remove', 1, 'filter-remove-next', 2, 'remover 1', '篩選面板三條刪中間 → 焦點在下一條的刪除鈕'],
    ['filter-remove', 2, 'filter-remove-prev', 2, 'remover 1', '篩選面板三條刪最後一條 → 焦點在上一條的刪除鈕'],
    ['filter-remove-tags', 0, 'filter-remove-skips-tags', 1, 'remover 0', '下一條的篩選值是標籤 → 焦點在那一條的刪除鈕,不是標籤的 ×'],
    ['filter-remove-one', 0, 'filter-remove-last-one', 0, 'add', '篩選面板只有一條、刪掉 → 焦點在「加篩選」'],
    ['filter-remove-cap', 0, 'filter-remove-cap', 0, 'add', '到上限(加篩選停用)時刪掉唯一一條 → 焦點在「加篩選」(刪掉之後它可按了)'],
    ['filter-remove-nested', 0, 'filter-nested-remove-next', 2, 'remover 0', '巢狀:群組兩條刪第一條 → 焦點在同一群組下一條的刪除鈕'],
    ['filter-remove-nested', 1, 'filter-nested-remove-stays-in-group', 2, 'remover 0', '巢狀:群組兩條刪第二條 → 焦點在同一群組上一條,不跳到下一個群組'],
    // 刪光之後那個群組多一顆「移除空群組」→ 垃圾桶總數不變
    ['filter-remove-nested', 2, 'filter-nested-remove-last-in-group', 3, 'group-add 1', '巢狀:群組唯一一條刪掉 → 焦點在那個群組的「加入巢狀篩選」'],
    ['filter-remove-group', 0, 'filter-remove-group-next', 3, 'remover 0', '移除第一個空群組 → 焦點在下一個群組第一條的刪除鈕'],
    ['filter-remove-group', 3, 'filter-remove-group-prev', 3, 'remover 1', '移除最後一個空群組 → 焦點在上一個群組第一條的刪除鈕'],
    ['filter-remove-group-one', 0, 'filter-remove-group-last-one', 0, 'add', '移除唯一一個空群組 → 焦點在「加入群組」'],
  ]) {
    await scene(sc)
    if (!(await page.evaluate((i) => window.__markRemover(i), index))) throw new InstrumentError(`(8) 場景 ${sc} 找不到第 ${index + 1} 顆刪除鈕`)
    await d.focus('[data-press-target]')
    await page.evaluate(() => document.querySelector('[data-press-target]')?.removeAttribute('data-press-target'))
    await d.press('Enter')
    const after = await page.evaluate(() => window.__removal())
    if (after.count !== count) throw new InstrumentError(`(8) 場景 ${sc}:按了第 ${index + 1} 顆刪除鈕之後剩 ${after.count} 顆,應該 ${count} —— 沒刪到或刪錯,量不到焦點接力`)
    check(id, 'contract', title, after.focus === want, { want, ...after })
  }
  // 不是使用者自己刪的(套用存好的檢視、產品改了條件):同一條順序。焦點在欄位上就落在欄位 —— 沒有要刪,再按一下會刪錯
  for (const [sc, from, index, gone, id, count, want, title, renew] of [
    ['sort-cap', 'remover', 1, ['dueDate'], 'sort-gone-next', 2, 'remover 1', '排序面板:焦點在第二條的刪除鈕,那一條從外面拿掉 → 下一條的刪除鈕'],
    ['sort-cap', 'field', 2, ['updatedAt'], 'sort-gone-field-prev', 2, 'field 1', '排序面板:焦點在最後一條的欄位,那一條從外面拿掉 → 上一條的欄位,不是刪除鈕'],
    ['sort-cap', 'open', 0, ['priority'], 'sort-gone-open', 2, 'field 0', '排序面板:第一條的欄位下拉開著,那一條從外面拿掉 → 下一條的欄位'],
    ['sort-cap', 'field', 1, ['priority', 'dueDate', 'updatedAt'], 'sort-gone-all', 0, 'add', '排序面板:整份從外面清空 → 「加排序」'],
    ['filter-remove', 'remover', 1, ['乙'], 'filter-gone-next', 2, 'remover 1', '篩選面板:焦點在第二條的刪除鈕,那一條從外面拿掉 → 下一條的刪除鈕'],
    ['filter-remove', 'field', 1, ['甲', '乙'], 'filter-gone-field', 1, 'field 0', '篩選面板:焦點在第二條的欄位,前兩條一起拿掉 → 留下那一條的欄位'],
    ['filter-remove', 'field', 1, ['甲', '乙', '丙'], 'filter-gone-all', 0, 'add', '篩選面板:整份從外面清空 → 「加篩選」'],
    ['filter-remove', 'field', 2, ['丙'], 'filter-gone-field-prev', 2, 'field 1', '篩選面板:焦點在最後一條的欄位,那一條從外面拿掉 → 上一條的欄位,不是它前面的「且 / 或」'],
    ['filter-remove', 'field', 0, ['丙'], 'filter-gone-other', 2, 'field 0', '篩選面板:拿掉的是別條 → 焦點留在原來那一條'],
    ['filter-remove', 'conjunction', 0, ['甲'], 'filter-gone-conjunction', 2, 'field 0', '篩選面板:焦點在第二條的「且 / 或」,第一條從外面拿掉(它變成第一條,那顆下拉不見)→ 同一條的欄位'],
    ['filter-remove', 'remover', 1, ['乙'], 'filter-renew-next', 2, 'remover 1', '篩選面板:焦點在第二條的刪除鈕,那一條拿掉、其他每一條換了編號 → 原來位置那一條的刪除鈕', true],
    ['filter-remove', 'field', 2, [], 'filter-renew-same', 3, 'field 2', '篩選面板:焦點在第三條的欄位,一條不少、每一條換了編號 → 還是第三條的欄位', true],
    ['filter-remove-nested', 'remover', 2, [], 'filter-renew-group', 3, 'remover 2', '巢狀:焦點在第二個群組的刪除鈕,每一個群組換了編號 → 還是第二個群組', true],
    ['filter-remove-nested', 'conjunction', 1, ['g0'], 'filter-gone-group-conjunction', 1, 'field 0', '巢狀:焦點在第二個群組的「且 / 或」,第一個群組從外面拿掉 → 留下那個群組第一條的欄位'],
    ['filter-remove-nested', 'field', 1, ['乙'], 'filter-gone-in-group', 2, 'field 0', '巢狀:群組的第二條從外面拿掉 → 同一群組上一條,不跳到下一個群組'],
    ['filter-remove-nested', 'field', 2, ['丙'], 'filter-gone-last-in-group', 3, 'group-add 1', '巢狀:群組唯一一條從外面拿掉 → 那個群組的「加入巢狀篩選」'],
    ['filter-remove-nested', 'field', 1, ['g0'], 'filter-gone-group', 1, 'field 0', '巢狀:整個群組從外面拿掉 → 下一個群組第一條的欄位'],
    ['filter-remove-nested', 'remover', 2, ['g1'], 'filter-gone-group-prev', 2, 'remover 0', '巢狀:最後一個群組從外面拿掉,焦點在它的刪除鈕 → 上一個群組第一條的刪除鈕'],
    ['filter-remove-group', 'field', 1, ['g1'], 'filter-gone-next-empty-group', 2, 'group-add 1', '巢狀:下一個群組是空的 → 它的「加入巢狀篩選」,不是「移除空群組」'],
    ['filter-remove-nested', 'field', 0, ['g0', 'g1'], 'filter-gone-groups', 0, 'add', '巢狀:群組全部從外面清空 → 「加入群組」'],
  ]) {
    await scene(sc)
    if (!(await page.evaluate(([f, i]) => window[{ remover: '__markRemover', conjunction: '__markConjunction' }[f] ?? '__markField'](i), [from, index]))) throw new InstrumentError(`(8) 場景 ${sc} 找不到第 ${index + 1} 條`)
    await d.focus('[data-press-target]')
    await page.evaluate(() => document.querySelector('[data-press-target]')?.removeAttribute('data-press-target'))
    if (from === 'open') { await d.press('Enter'); await page.waitForSelector('[role="listbox"]', { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError(`(8) 場景 ${sc}:欄位下拉沒打開`) }) }
    await page.evaluate(([ids, renew]) => window.__gone(ids, renew), [gone, renew])
    await d.settle()
    const after = await page.evaluate(() => window.__removal())
    if (after.count !== count) throw new InstrumentError(`(8) 場景 ${sc}:從外面拿掉之後剩 ${after.count} 顆刪除鈕,應該 ${count}`)
    check(id, 'contract', title, after.focus === want, { want, ...after })
  }

  // 欄位顯示面板:產品換了欄位,焦點所在的那一列不見(SortableListItem 接;sortable-list.spec.md「行為」)
  for (const [gone, id, want, title] of [
    [['summary'], 'vis-gone-next', '狀態', '下一列的把手'],
    [['summary', 'status', 'dueDate', 'updatedAt'], 'vis-gone-prev', '鍵值', '上一列的把手'],
    [['key', 'summary', 'status', 'dueDate', 'updatedAt'], 'vis-gone-all', '清單', '清單本身'],
  ]) {
    await scene('vis-nodefault')
    const row = () => page.evaluate((sel) => { const el = document.activeElement, li = el.closest('[role="presentation"]'); return el === document.body ? 'body' : el.querySelector(':scope > [aria-live]') || !li ? '清單' : `${li.textContent.trim()}${el.matches(sel) ? ':眼睛' : ''}` }, 'button[aria-label^="隱藏此欄"], button[aria-label^="顯示此欄"]')
    await page.evaluate(() => { [...document.querySelectorAll('#scene-host button[aria-label^="隱藏此欄"]')][1].setAttribute('data-press-target', '') })
    await d.focus('[data-press-target]')
    if (await row() !== '摘要:眼睛') throw new InstrumentError(`(8) 欄位顯示面板:焦點沒停在「摘要」的眼睛鈕(${await row()})`)
    await page.evaluate((ids) => window.__dropCols(ids), gone)
    await d.settle()
    const at = await row()
    check(id, 'contract', `欄位顯示面板:焦點在「摘要」的眼睛鈕,那一欄從外面拿掉 → ${title}`, at === want, { want, at })
  }

  // ── (9) 篩選求值的空值(filter-operators.spec.md 第 8 節)──
  const matched = (op, rows, value = '', meta) => page.evaluate(([o, r, v, m]) => window.__matched({ mode: 'flat', conjunction: 'and', children: [{ kind: 'cond', id: 'c', field: 'v', op: o, value: v }] }, r, m ?? undefined), [op, rows, value, meta])
  const LISTS = [{ row: '兩位審核人', v: ['林怡君', '陳志明'] }, { row: '清空過', v: [] }, { row: '從沒填', v: null }, { row: '空字串', v: '' }]
  const notSet = await matched('is_not_set', LISTS)
  check('eval-not-set', 'contract', '「沒有設定」找得到清空過的多選 / 多人格(值 = [])', JSON.stringify(notSet) === JSON.stringify(['清空過', '從沒填', '空字串']), { notSet })
  const isSet = await matched('is_set', LISTS)
  check('eval-set', 'contract', '「有設定」不列出清空過的格', JSON.stringify(isSet) === JSON.stringify(['兩位審核人']), { isSet })
  const PRICES = [{ row: 'null', v: null }, { row: '空字串', v: '' }, { row: '沒有這個欄' }, { row: '0 元', v: 0 }, { row: '50 元', v: 50 }]
  const numeric = {}
  for (const [op, value] of [['equals', 0], ['gte', 0], ['lte', 0], ['lt', 100], ['gt', -1]]) numeric[`${op} ${value}`] = await matched(op, PRICES, value)
  const both = ['0 元', '50 元']
  check('eval-blank-number', 'contract', '空白的數字格不當成 0:= 0、≥ 0、≤ 0、< 100、> -1 都不列出它,真的 0 照樣列出',
    JSON.stringify(numeric) === JSON.stringify({ 'equals 0': ['0 元'], 'gte 0': both, 'lte 0': ['0 元'], 'lt 100': both, 'gt -1': both }), numeric)
  const emptied = await page.evaluate((rows) => {
    const cond = (op, value) => ({ kind: 'cond', id: op, field: 'v', op, value })
    return {
      active: window.__treeActive({ mode: 'flat', conjunction: 'and', children: [cond('has_any_of', [])] }),
      // 「或」:一條填了、一條選了又全部取消 → 只看填了的那一條
      or: window.__matched({ mode: 'flat', conjunction: 'or', children: [cond('has_any_of', ['林怡君']), cond('has_any_of', [])] }, rows),
    }
  }, LISTS)
  const DAYS = [{ row: '只有日期', v: '2026-06-01' }, { row: '帶時間', v: '2026-06-01T14:30:00' }, { row: '隔天', v: '2026-06-02T00:00:00' }, { row: '空白', v: null }]
  const dates = {}
  for (const op of ['is', 'is_not', 'is_on_or_before']) dates[op] = await matched(op, DAYS, '2026-06-01', { type: 'date' })
  check('eval-date-no-precision', 'contract', '條件沒帶 datePrecision、有給欄定義:日期欄「等於」= 同一天都列出、「不等於」= 其餘,跟「當天或之前」不矛盾',
    JSON.stringify(dates) === JSON.stringify({ is: ['只有日期', '帶時間'], is_not: ['隔天', '空白'], is_on_or_before: ['只有日期', '帶時間'] }), dates)
  // 美洲時區:只有日期的字串當成 UTC 午夜讀就變前一天(台灣與 CI 的 UTC 都看不出來)
  const zone = await page.context().newCDPSession(page)
  const local = {}
  try {
    await zone.send('Emulation.setTimezoneOverride', { timezoneId: 'America/Los_Angeles' })
    const now = await page.evaluate(() => { const d = new Date(); return { offset: d.getTimezoneOffset(), iso: [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-') } })
    if (now.offset <= 0) throw new InstrumentError(`(9) 換不到美洲時區(時差 ${now.offset} 分)—— 量不到只有日期的值照哪一天讀`)
    for (const op of ['is', 'is_not', 'is_on_or_before']) local[op] = await matched(op, DAYS, '2026-06-01', { type: 'date' })
    local.today = await matched('is_relative', [{ row: '今天', v: now.iso }], 'today')
  } finally {
    await zone.send('Emulation.setTimezoneOverride', { timezoneId: '' })
    await zone.detach()
  }
  check('eval-date-local-day', 'contract', '只有日期的值照當地那一天讀:在美洲時區,同一天的等於 / 不等於 / 當天或之前答案不變,「今天」找得到今天',
    JSON.stringify(local) === JSON.stringify({ ...dates, today: ['今天'] }), local)
  // 文字欄放 ISO 字串(版本時間、檔名):同一天不同時刻是兩個不同的字,有沒有給欄定義都一樣
  const STAMPS = [{ row: '早上那版', v: '2026-06-01T09:00:00' }, { row: '下午那版', v: '2026-06-01T14:30:00' }]
  const texts = {}
  for (const [name, meta] of [['給欄定義', { type: 'string' }], ['沒給', undefined]]) texts[name] = [await matched('is', STAMPS, '2026-06-01T09:00:00', meta), await matched('is_not', STAMPS, '2026-06-01T09:00:00', meta), await matched('is', STAMPS, '2026-06-01', meta)]
  const wantText = [['早上那版'], ['下午那版'], []]
  check('eval-text-stays-text', 'contract', '文字欄的 ISO 字串照字比:同一天不同時刻不相等(有沒有給欄定義都一樣)',
    JSON.stringify(texts) === JSON.stringify({ '給欄定義': wantText, '沒給': wantText }), texts)
  check('eval-empty-list-value', 'contract', '條件的值選了又全部取消(= [])→ 當成沒填:不算有篩選;「或」只看填了的那一條', emptied.active === false && JSON.stringify(emptied.or) === JSON.stringify(['兩位審核人']), emptied)
  return checks
}

const STYLE = await compileDsCss({ root: SOURCE_ROOT, extraSources: [HARNESS] })
const VIEWPORT = { width: 1280, height: 900 }

async function runVariant(page, label, mutate, steps = runChecks) {
  const code = await bundleDsHarness({ root: SOURCE_ROOT, harness: HARNESS, harnessName: 'data-table-panel-reset-clear-harness.tsx', mutate })
  mutate?.assertApplied?.()
  const { pageErrors, dispose } = await mountHarness(page, code, 'main[data-scene]'), watch = watchPage(page, pageErrors)
  try {
    await page.addStyleTag({ content: STYLE })
    const checks = await watch.judge(() => steps(page))
    return { label, checks }
  } finally {
    watch.dispose()
    dispose()
  }
}

function report({ label, checks }) {
  console.log(`\n── ${label} ──`)
  for (const c of checks) {
    console.log(`  ${c.pass ? '✓' : '✗'} ${c.id.padEnd(30)} ${c.kind === 'control' ? '[對照] ' : ''}${c.title}`)
    if (!c.pass) console.log(`      實得:${JSON.stringify(c.detail)}`)
  }
}
const redIds = (checks) => checks.filter((c) => !c.pass).map((c) => c.id).sort()
/** 判定紅的那一行 —— 判定模式與 selftest 基準共用(CI 只跑 --selftest,基準紅就是產品裁決,不能只印「量具不可信」) */
const verdictRedLine = (red) => `\n✗ 面板「恢復預設 / 清除全部」、寬度、單條刪除焦點與空值求值:${red.length} 條不符(${red.join(' / ')})—— SSOT data-table.spec.md L4「Header 恢復預設 / 清除全部」、「工具面板的寬度」`

/**
 * 突變分幾個瀏覽器同時跑(`--lanes=<n>`);每個突變自己重新打包、重新載入頁面,彼此不相干。
 * 預設是共用值的兩倍:這支幾乎都在等版面靜止,開 4 個時四顆核心多半只用到一顆(2026-12-30 量的)。
 */
const LANES = lanesFromArgs(process.argv, DEFAULT_BROWSER_LANES * 2)
/** 判定與對照組的每個分頁都一樣開:互動之前就裝計時器帳本,untilSettled 才看得到排隊中的計時器 */
const openPage = async (b) => {
  const page = await (await b.newContext({ viewport: VIEWPORT, reducedMotion: 'reduce' })).newPage()
  await installPendingTimerLedger(page, { currentDocument: true })
  return page
}
const mutantLanes = pageLanes({
  launch: () => launchBrowserOrSkip({}, { hint: '這支閘不需要 storybook 建置,只需要 Chromium' }),
  openPage,
})

let browser
try {
  browser = await launchBrowserOrSkip({}, { hint: '這支閘不需要 storybook 建置,只需要 Chromium' })
  const page = await openPage(browser)
  const rootLabel = SOURCE_ROOT === REPO_ROOT ? '本 repo' : SOURCE_ROOT
  if (!SELFTEST) {
    const result = await runVariant(page, `原始碼 = ${rootLabel}`, null)
    report(result)
    const red = redIds(result.checks)
    if (red.length) {
      console.log(verdictRedLine(red))
      process.exitCode = 1
    } else {
      console.log(`\n✓ 面板「恢復預設 / 清除全部」、寬度、單條刪除焦點與空值求值:${result.checks.length} 條全綠(含 ${result.checks.filter((c) => c.kind === 'control').length} 條對照)`)
    }
  } else {
    const problems = []
    // 頁面丟例外判產品紅:走這支自己的那一趟驗(跟基準同一片)
    if (!SHARD || SHARD.k === 0) problems.push(...await pageExceptionControl({ open: freshPage(() => launchBrowserOrSkip({}, { hint: '這支閘不需要 storybook 建置,只需要 Chromium' }), { viewport: VIEWPORT }), go: (p, steps) => runVariant(p, '對照', null, steps) }))
    // 基準、錨點對照與靜態覆蓋只在不分片或第 0 片跑(見 SHARD 的說明;各片都跑 = 同一件事一次 CI 跑 n 次);其他片 contractIds = null
    let contractIds = null
    if (!SHARD || SHARD.k === 0) {
      const baseline = await runVariant(page, '現行原始碼(selftest 基準 = 一趟完整判定,必須全綠)', null)
      report(baseline)
      const baseRed = redIds(baseline.checks)
      if (baseRed.length) {
        console.log(verdictRedLine(baseRed))
        problems.push(`現行原始碼本身就紅(${baseRed.join(' / ')}),突變的紅燈無法歸因`)
      }
      // 對照:突變錨點對不到 → 共用 bundleDsHarness 必須丟回 InstrumentError(本閘接住 → INSTRUMENT-FAIL、exit 2),
      // 不是被 esbuild 包成一般的 Build failed(2026-11-15 前:未捕捉、exit 1、沒有標記)
      const missAnchor = await bundleDsHarness({
        root: SOURCE_ROOT, harness: HARNESS, harnessName: 'data-table-panel-reset-clear-harness.tsx',
        // 刻意對不上:這一格就是要證明對不上時會丟儀器失效
        mutate: mutantFor(SOURCE_ROOT, SORT, (src) => replaceOnce(src, /這個錨點在原始碼裡不存在_anchor_miss_control/, '')),
      }).then(() => null, (error) => error)
      if (missAnchor instanceof InstrumentError && missAnchor.message.includes('突變錨點命中 0 次')) {
        // 這一行不印儀器失效的標記字樣:gate-selftest-meta 看到標記一律判紅(對照組成立時印的是「抓到了」,不是「量不到」)
        console.log('\n  ✓ 對照:突變錨點對不到 → InstrumentError(本閘印儀器失效標記、exit 2)')
      } else {
        problems.push(`突變錨點對不到時應丟 InstrumentError(「突變錨點命中 0 次」),實得 ${missAnchor ? `${missAnchor.constructor?.name}:${String(missAnchor.message).split('\n')[0]}` : '打包成功(錨點對照組不成立)'}`)
      }
      contractIds = baseline.checks.filter((c) => c.kind === 'contract').map((c) => c.id)
    } else console.log(`\n· 分片 ${SHARD.k}/${SHARD.n}:基準(一趟完整判定)、錨點對照與靜態覆蓋只在第 0 片跑;這一片每個突變那一趟仍量全部列,紅的列必須剛好等於 expectRed`)
    const covered = new Set()
    const RUN = MUTANTS.filter((m, i) => !SHARD || i % SHARD.n === SHARD.k)
    if (!RUN.length) throw new InstrumentError(`這一片沒有任何突變可跑(--shard=${SHARD.k}/${SHARD.n})—— 不得讀成通過`)
    await runLanes({
      items: RUN, lanes: LANES, ...mutantLanes,
      run: (m, { page: lanePage }) => runVariant(lanePage, `突變 ${m.id}:${m.what}`, mutantFor(SOURCE_ROOT, m.file, m.apply)),
      onResult: (result, m) => {
        report(result)
        const red = redIds(result.checks)
        const want = [...m.expectRed].sort()
        const controlRed = result.checks.filter((c) => c.kind === 'control' && !c.pass).map((c) => c.id)
        if (controlRed.length) problems.push(`${m.id}:對照列 ${controlRed.join(' / ')} 紅了 —— 突變弄壞的是量具,不是契約`)
        if (JSON.stringify(red) !== JSON.stringify(want)) problems.push(`${m.id}:紅的是 [${red.join(', ')}],應剛好是 [${want.join(', ')}]`)
        for (const id of red) covered.add(id)
      },
    })
    // 靜態覆蓋:每一條契約列都要有突變宣告會讓它紅(分片時各片只看得到自己那幾個突變,動態覆蓋要所有片合起來才完整)
    if (contractIds) {
      const claimed = new Set(MUTANTS.flatMap((m) => m.expectRed))
      const unclaimed = contractIds.filter((id) => !claimed.has(id))
      if (unclaimed.length) problems.push(`契約列 ${unclaimed.join(' / ')} 不在任何突變的 expectRed —— 它的綠燈是零證據`)
      const phantom = [...claimed].filter((id) => !contractIds.includes(id))
      if (phantom.length) problems.push(`突變的 expectRed 寫了不是契約列的 ${phantom.join(' / ')}`)
    }
    if (!SHARD) {
      const uncovered = contractIds.filter((id) => !covered.has(id))
      if (uncovered.length) problems.push(`契約列 ${uncovered.join(' / ')} 沒有任何突變能讓它紅 —— 它的綠燈是零證據`)
    }
    if (problems.length) {
      console.log('\n✗ selftest:量具不可信 ——')
      for (const p of problems) console.log(`  - ${p}`)
      process.exitCode = 1
    } else {
      console.log(SHARD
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
    process.exitCode = 2
  } else {
    throw error
  }
} finally {
  await browser?.close()
}
