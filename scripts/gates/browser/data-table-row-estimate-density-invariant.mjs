#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#二、高度模式 「沒有傳 `estimateRowHeight` 時,還沒畫出來的列一律用表身讀到的 `--table-row-{size}` 估,不用寫死的數字。表格所在那一區的密度在掛載之後才改變」
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#二、高度模式 「虛擬捲動的表身關掉瀏覽器的捲動錨定(`overflow-anchor: none`)」
 * @gate-contract
 *   保證: DataTable 虛擬捲動的列高估計跟著表格所在那一區的密度走 —— 掛載之後,表格的祖先(html 以外的中間層)只寫 data-ui-size、
 *         或才加上 data-density,虛擬高度那一層的總高必須等於「列數 × 畫出來的列高」(容許 1px;數字都是當場量的,閘裡不寫死 40 / 48 / 10000)。
 *         依據 = data-table.tsx「estimate 預設 size-aware 對齊 token」那一段的註解(估計值讀表身實際生效的 --table-row-{size};
 *         2026-11-12 c78b35e1 起盯整份文件的 data-density 與 data-ui-size)。出處 = MASTER-TODO A7 ③(稽核 R7-03 / 第四批審查第 7 條);
 *         **user 沒有逐字講過這一件,「列高估計要跟著區塊密度更新」這句規則是【AI 推導】**(規格句住 data-table.spec.md「二、高度模式」)。
 *           M  掛載後(整頁標準密度、什麼都還沒動;每一趟動手前各量一次):總高 = 列數 × 列高;
 *           C  區塊只寫 data-ui-size="lg"(寫在 #storybook-root;html 仍是 data-density="md"):總高 = 列數 × 新的列高;
 *           D  掛載之後才在中間層加 data-density="lg"(寫在 #storybook-root):同上;
 *           E  對照:整頁密度 md → lg(html 的 data-density;2026-09-10 就有的那條路):同上。
 *           S  捲到中段(列數一半那一列在視窗頂端)才把整頁密度 md → lg(2026-11-17 A69):總高同上,**而且視窗頂端仍是同一列**
 *              (產品清量測快取時把捲動位置換算回原本那一列;不換算 = 畫面跳到別的列)。歷史紅燈:修前建置(6030e219)總高 440,080(應 480,000)。
 *         **跟內容長的虛擬表,捲到中段才切密度**(2026-12-02 第六輪,BL-180;【AI 推導,工程修正】):S-hug(第一行夾具,自動行高、沒有釘選)/
 *           S-pin(同上 + 釘選左欄 + 列尾操作)/ S-rah(展示「自動行高」第 4 張表)各兩個方向(標準 → 寬鬆、寬鬆 → 標準),S-pin 另加兩趟
 *           「切完立刻讀版面」:表身捲到 900 → 切密度 → 頂端那一列的列號相同、列內位置 = 原露出比例 × 新列高(差 ≤ 2px)、相鄰列不重疊。
 *           S-eq(展示「大量資料」,每一列都一樣高;2026-12-24 加)也跑兩個方向:切密度時表頭一起長高,瀏覽器自己的捲動定位(scroll anchoring)
 *           先補一次、表格再照錨點換算一次,列內位置偏 7–10px。S 那一格只看「同一列」,這種偏法是綠的;列高不一的表骨架鋪法不同,瀏覽器挑到的定位點也不同。
 *           這幾趟沒有「捲動總高 = 列數 × 列高」那條(只對固定列高成立)。修前(f4ad3f4c)S-rah 標準 → 寬鬆 18 → 24、S-pin 19 → 23 / 16 → 17。
 *         **外層由 React 改密度**(2026-12-04,BL-181;【AI 推導,工程修正】):夾具外層的 data-density 由 __tblPatch({ density }) 改(與表格的列同一次
 *           React 重畫)× S-hug / S-pin / S-fix(固定列高)× 兩個方向,斷言同上。實跑:修前建置(b70c5f2d5,BL-180 錨點在觀察者收到屬性那一刻才算)
 *           只有 S-fix 兩趟紅(列內 44 應 24、36 應 30);S-hug / S-pin 四趟修前也綠 —— 驗證者 2026-12-02 在較早建置量到的偏移,在修前建置上不重現
 *           (驗證者原探針 probe10 重跑 ≤ 0.4px),這四趟是回歸防線、沒有修前紅的對照。直接 setAttribute 的八趟照綠。
 *         **同一個任務裡先程式捲動、再 setAttribute 切整頁密度**(2026-12-04,BL-181 規格核對 M2):表身捲到 900、等靜止(最後一次 scroll 事件在 900)
 *           → 同一個 evaluate 裡把表身程式捲 +300、當場讀(切之前的讀數)、緊接著切整頁密度 × S-fix / S-hug × 兩個方向;斷言同上(對的是程式捲到的那一列)。
 *           實跑:修前建置(b70c5f2d5)綠、e765cb7fd(只要位置在 scroll 事件之後被動過就用事件當下的錨點)四趟紅(回到程式捲動之前那一列)、修後綠。
 *         原始碼規則式:密度觀察者在切密度那一刻記錨點(最後一次 scroll 事件之後虛擬化器**補償過**捲動位置 → 用 scroll 事件當下記的那一份;
 *         補償 = useRowVirtualizer 的 scrollToFn 收到數字的 adjustments,scroll 事件把旗標歸零;center body 的 scroll 事件每次都記錨點);
 *         「列高估計值變了」那個 effect 只用同一次訊號的錨點、scrollToOffset 之後緊接著補發 scroll 事件。
 *   紅: 任一格總高與「列數 × 畫出來的列高」差 > 1px → 指名哪一格 / 量到多少 / 應該多少 / 推回去的估計值並 exit 1。
 *       `--selftest`:(a) 判定表(純函式 judge,主跑用的同一支)每一格各有該紅、該綠、量不到;(b) 真建置上先量一趟現況(五格必綠),
 *       再用載入前的 init script 讓「訂了密度屬性的 MutationObserver」收不到某一類變動 ——
 *       X 收不到 data-ui-size → 五格的狀態必須正好是「C 紅、M / D / E / S 綠」;Y 收不到 html 以外元素的 data-density → 正好「D 紅、M / C / E / S 綠」
 *       (修前 = c78b35e1 之前只盯最近一個帶 data-density 的祖先,X + Y 合起來就是它);破法讀回「標記到 0 個觀察器 / 該紅的那一趟丟掉 0 筆」
 *       = 產品換了機制、對照組不成立 → 自測失敗;破法 Z 攔掉產品換算之後補發的那次 scroll 事件(isTrusted 為 false 的那一筆)→
 *       只斷言每一趟都攔到 ≥ 1 筆(建置裡每一次換算都真的補發了)、二十趟結果照印,不斷言紅(只攔這一筆的紅不穩定,理由見 blockSyntheticScrollInPage);
 *       破法 A 把表身的 overflow-anchor 蓋回 auto(= 拿掉產品關掉瀏覽器捲動錨定的那一行),並讓瀏覽器挑不到墊在列底下的不透明板、挑得到掛著的列底下那塊底(產品標了不當錨點)→ 跟內容長 / 固定列高每種表各至少一趟紅;
 *       判定表另含跟內容長那幾趟每一種紅 / 綠 / 量不到,與原始碼規則式七個突變(拿掉補發、錨點改回在 effect 裡當場算、觀察者不用 scroll 事件當下的錨點、
 *       scroll 事件不記錨點、觀察者改回「位置有沒有被動過」、scroll 事件不歸零補償旗標、scrollToFn 不記補償)都必須不成立;
 *       (a2) 機制層對照(tanstackStaleOffsetCheck,不開瀏覽器):拿 @tanstack/virtual-core 的 Virtualizer + 假捲動元素重演「補償幾波 → 換算 → 再一次列高變動」,
 *       不補發必須讓錨點列跑掉、補發必須讓錨點列留在視窗頂端 —— 補發必要的穩定對照,守的是套件的捲動補償機制,升級套件時告訴我們洞還在不在
 *       (判準兩面:假的「已補洞」套件 → 紅、假的「補發被吞」套件 → 紅;2026-12-13 判準改成錨點列,見 tanstackStaleOffsetCheck 的檔頭段);(c) 拿一份只有「無預覽」頁的假建置把主跑跑一次(**經符號連結叫**,同時證明
 *       「是不是被直接執行」比真實路徑 —— lib/direct-run.mjs),必須以儀器失效的標記與 exit 2 結束。
 *       任何一項不符 → exit 1(真建置那幾趟自己量不到 → exit 2)。
 *   綠: 現況五格都等於期望值。讀數之前依序等三件事(都是畫面本身的狀態,沒有固定睡眠):畫出來的列都變成新的同一個高、
 *       列一列接一列(虛擬化器已照新量測重排)、版面連續 10 格靜止;任一件等不到 = 儀器失效,不指控產品。列高是固定行高,與字型、機器速度無關;
 *       紅的那個數字是穩定狀態(2026-11-14 研究時實量:再等 60 格不變),不是「還沒算完」。
 *       量不到的情況(找不到虛擬列 / 列數讀不到 / 列數太少 / 列高不只一種或不是整數 / 列疊在一起 / 捲動位置不是 0 / 整頁密度沒照網址套上 /
 *       「區塊」動手前就帶屬性 / 寫入讀回不符 / 動手後量到的不是這一格要的情境 / 範例自己傳了 estimateRowHeight / story 開不起來 / 建置過時)
 *       一律印 INSTRUMENT-FAIL 標記、exit 2,不是通過也不是指控產品。
 *   量法(M32:量像素): 靜態站開 DataTable 展示「大量資料」(10,000 列;globals density:md),虛擬列 = [role="row"][data-index],
 *         虛擬高度那一層 = 它們共同的父元素(產品在它身上寫 height = getTotalSize()),列數 = 表格根的 aria-rowcount − 1。
 *         「區塊」= 執行時在 #storybook-root 寫屬性(掛載之後才改,正是這兩格的情境;不需要新 story,也不動視覺基準圖)。
 *         期望值用「畫出來的列高」:它由 CSS 固定行高直接決定、跟 JS 的估計值無關,閘不必把 rem 換成 px(那等於照抄產品的算法)。
 *   捲動位置: M / C / D / E 從頂端量(「捲動位置 = 0」是這四格的儀器地板);捲到中段才換密度由 S 量(2026-11-17 A69 修好之後加的;
 *         修前 2026-11-14 研究時實量總高停在 440,080,當時列為「不在本閘保證內」)。S 動手前沒捲離頂端 / 讀不到頂端那一列 = 儀器失效。
 *   `--static=<dir>` 指定建置(自測的假建置用);指定時不跑新鮮度守衛。
 *   node scripts/gates/browser/data-table-row-estimate-density-invariant.mjs [--static=<storybook 建置目錄>] [--selftest]
 */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { isDirectRun, runViaSymlink } from '../../lib/direct-run.mjs'
import {
  BROWSER_REQUIRED_MARKER, INSTRUMENT_FAIL_MARKER, MISSING_BUILD_MARKER, SKIPPED_ENV_MARKER, STALE_BUILD_MARKER,
  closeBrowserBetweenRounds, launchBrowserOrSkip, openStory, requireFreshStorybookBuild, settleAfterInteraction, StoryRenderInstrumentError,
  STORY_WAIT_CAP_MS,
} from '../../lib/launch-browser.mjs'
import { GEOMETRY_TOLERANCE_PX } from '../../lib/browser-gate-limits.mjs' // 同值只留一份(BL-279)
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'
import { maskComments } from '../../lib/source-comments.mjs'

const SELF = fileURLToPath(import.meta.url)
const REPO = path.resolve(path.dirname(SELF), '../../..')
const staticArg = process.argv.find((a) => a.startsWith('--static='))
const STATIC = path.resolve(staticArg ? staticArg.slice('--static='.length) : path.join(REPO, 'storybook-static'))
const STORY = 'design-system-components-datatable-展示--virtual-scroll'
const STORY_SOURCE = 'packages/design-system/src/components/DataTable/data-table.stories.tsx'
const STORY_EXPORT = 'VirtualScroll'
// 虛擬列 = 最外層帶 data-index 的元素。左 / 中 / 右三個面板裡的列都帶(父元素 = 各自的面板)—— 只取不在左右面板裡的(中面板那一份;
// 量高也只掛在它身上),同一個索引只算一次、父元素是同一個。
const ROW = '#storybook-root [data-index]:not([data-index] [data-index]):not([data-datatable-panel="left"] *):not([data-datatable-panel="right"] *)'
const REGION = '#storybook-root'
const SOURCES = [
  'packages/design-system/src/components/DataTable/data-table.tsx',
  'packages/design-system/src/components/DataTable/data-table.css',
  'packages/design-system/src/components/DataTable/_first-line-fixture.tsx',
  STORY_SOURCE,
]
const PRODUCT_SOURCE = SOURCES[0]
/** 總高與「列數 × 畫出來的列高」的容許差(px)。破法造成的差 = 改之前畫出來的列數 × 8(現況 144),與 1 不重疊 */
const ROW_ESTIMATE_TOTAL_TOLERANCE_PX = GEOMETRY_TOLERANCE_PX
/** 至少要畫出幾列才量(少於這個數,「每一列同高」「一列接一列」沒有意義) */
// @value-source: governance/planning/2026-12-07-threshold-source-measurements.md 「至少 3 列,才同時有「同高」與「一列接一列」可比」
const ROW_ESTIMATE_MIN_RENDERED_ROWS = 3
/** 列數至少是畫出來列數的幾倍(不夠多的話,沒畫出來的列決定不了總高,估計值錯了也看不出來) */
// @value-source: governance/planning/2026-12-07-threshold-source-measurements.md 「下限 20 倍(位置是 AI 推導)」
const ROW_ESTIMATE_MIN_ROWS_PER_RENDERED = 20
/** 等「列變高」「列排好」各自的上限(毫秒)。只是「等不到」的天花板:到了 = 儀器失效,不是產品紅 */
const ROW_ESTIMATE_WAIT_CAP_MS = STORY_WAIT_CAP_MS
/** 讀數之前版面要連續幾格靜止(判法只有一份:lib/launch-browser.mjs settleAfterInteraction) */
const ROW_ESTIMATE_SETTLE_FRAMES = 10

/**
 * 三趟量測(各自重新載入 story;M 是每一趟動手前的那次讀數)。`scene` = 動手後這一格應該是的情境(屬性現況),
 * 量到的不是這個 = 量錯了東西(例:屬性被重畫洗掉)→ 儀器失效。
 */
const CELLS = [
  { cell: 'C', what: '區塊只寫 data-ui-size="lg"(寫在 #storybook-root;html 仍是 data-density="md")', target: REGION, name: 'data-ui-size', value: 'lg', scene: { htmlDensity: 'md', htmlUiSize: null, regionDensity: null, regionUiSize: 'lg' } },
  { cell: 'D', what: '掛載之後才在中間層加 data-density="lg"(寫在 #storybook-root;掛載時它沒有這個屬性)', target: REGION, name: 'data-density', value: 'lg', scene: { htmlDensity: 'md', htmlUiSize: null, regionDensity: 'lg', regionUiSize: null } },
  { cell: 'E', what: '對照:整頁密度 md → lg(html 的 data-density)', target: 'html', name: 'data-density', value: 'lg', scene: { htmlDensity: 'lg', htmlUiSize: null, regionDensity: null, regionUiSize: null } },
  { cell: 'S', what: '捲到中段(列數一半那一列在視窗頂端)才把整頁密度 md → lg', target: 'html', name: 'data-density', value: 'lg', scrolled: true, scene: { htmlDensity: 'lg', htmlUiSize: null, regionDensity: null, regionUiSize: null } },
]
const CELL_ORDER = ['M', 'C', 'D', 'E', 'S']
const M_WHAT = '掛載後(整頁標準密度、還沒動任何屬性)'
/**
 * --selftest 的破法:x / y 各自只該讓一格紅(固定列高那幾格)。
 * z 只動跟內容長那幾趟:攔掉產品換算之後補發的那一次 scroll 事件。它**不斷言紅**,只斷言「建置裡每一次換算都真的補發了」(每一趟攔到 ≥ 1 筆)
 * 並印出八趟的結果 —— 理由見 blockSyntheticScrollInPage 的註解(2026-12-02 實作者實量:只攔這一筆的紅不穩定,不能當對照)。
 */
const SABOTAGES = {
  x: { what: '訂了密度屬性的觀察器收不到 data-ui-size 的變動', red: 'C' },
  y: { what: '訂了密度屬性的觀察器收不到 html 以外元素的 data-density 變動', red: 'D' },
  z: { what: '攔掉產品換算之後補發的那次 scroll 事件(表身中央區、isTrusted 為 false 的那一筆)' },
  a: { what: '表身的 overflow-anchor 蓋回瀏覽器預設 auto,墊在列底下的板不當錨點、列底下那塊底改回可以當錨點' },
}

// ── 跟內容長的虛擬表,捲到中段才切密度(2026-12-02 第六輪,BL-180)───────────────────────────────────────────
// 要保證的性質(逐字,data-table.spec.md「二、高度模式」「捲到中段才換密度」):掛載後切密度時,視窗頂端的那一列仍在頂端,而且露出的比例不變 ——
//   固定列高、跟內容長、有沒有釘選欄都一樣。【AI 推導,工程修正;user 沒有逐字談過做法】
//   **成立的範圍**:密度屬性直接改在 DOM 上(本閘每一趟都是 document.documentElement.setAttribute,density.spec.md「動態切換」的寫法)。
//   外層密度屬性由 React 重畫時跟表格的列一起改的那條路 2026-12-04 BL-181 起也成立、由「外層由 React 改密度」那幾趟量(見檔頭)。
// 根因(驗證者 2026-12-02 逐步追蹤):TanStack Virtual 的列高補償以「上一次 scroll 事件時的位置 + 累計量」為準,產品換算捲動位置之後、
//   瀏覽器的 scroll 事件到之前,任何一次補償都把換算蓋掉;錨點又是在幾波補償之後才當場算。產品修法 = 錨點在偵測到密度改變那一刻記 +
//   換算之後立刻在表身補發一次 scroll 事件(data-table.tsx 密度觀察者與「列高估計值變了」那個 effect)。
// 步驟:載入(整頁密度 = from)→ 表身 scrollTop = 900 → 等靜止 → 記頂端那一列與列內位置 → 整頁切密度(切完**不**讀版面;
//   「切完立刻讀版面」那兩趟例外:同一個 evaluate 裡強迫排版,讓瀏覽器的尺寸觀察先到)→ 等標準列高真的變了 → 等靜止 → 再記。
// 斷言:頂端那一列的列號相同;列內位置 = 切之前的露出比例 × 切之後的列高(差 ≤ 2px);已掛上的相鄰列不重疊。
// 儀器(不成立 = 儀器失效):是虛擬捲動、沒有全部掛上;切之前 scrollTop > 0;有比標準列高高 4px 以上的列;整頁密度照網址套上 / 切到了;
//   密度真的變了(切之前頂端那一列的高度前後不同;那一列切完沒掛著時改看標準列高)。
// 修前(f4ad3f4c)實量:S-rah 標準 → 寬鬆 頂端列 18 → 24;S-pin 19 → 23、寬鬆 → 標準 16 → 17;S-hug「不讀版面」兩趟綠(BL-172 帶來的改善,這裡守住)。
// 靜止多等幾格(20 格 ≈ 333ms):捲動之後虛擬化器 250ms(isScrollingResetDelay)才把捲動中旗標放下、捲動中掛上的列補成完整版,10 格(166ms)可能在那之前就判靜止。
const RAH_STORY = 'design-system-components-datatable-展示--row-auto-height'
const FIXTURE_STORY = 'design-system-components-datatable-展示--first-line-matrix'
const HUG_FIXTURE = { size: 'md', hug: true, cols: ['t_wrap', 'c_span', 't_number'], rows: 'mixed', rowCount: 60, maxHeight: 300 }
const PIN_FIXTURE = { ...HUG_FIXTURE, cols: ['c_span', 't_wrap', 't_number'], pinLeft: ['c_span'], actions: 1 }
const FIX_FIXTURE = { ...HUG_FIXTURE, hug: false }
const HUG_ROW = '[data-data-table-outer] [role="row"][data-index]'
/** 切之前把表身捲到哪裡(px) */
// @value-role: fixture — 切密度前把表身捲到的位置,是造情境的輸入
const HUG_SCROLL_TOP_PX = 900
/** 列內位置與「露出比例 × 新列高」的容許差(px) */
// @value-source: governance/planning/2026-12-07-threshold-source-measurements.md 「容差 2px 在兩者之間」
const HUG_INROW_TOLERANCE_PX = 2
/** 至少要有一列比標準列高高這麼多(px),才是「跟內容長」的情境 */
// @value-source: governance/planning/2026-12-07-threshold-source-measurements.md 「下限 4px 在兩者之間」
const HUG_TALL_MIN_PX = 4
/** 讀數之前版面要連續幾格靜止(要比虛擬化器的 isScrollingResetDelay 250ms 長) */
const HUG_SETTLE_FRAMES = 20
const HUG_TABLES = {
  'S-hug': { what: '第一行夾具:自動行高、長短混排、60 列、表身上限 300(沒有釘選)', story: FIXTURE_STORY, cfg: HUG_FIXTURE },
  'S-pin': { what: '第一行夾具:同上 + 釘選左欄 + 列尾操作', story: FIXTURE_STORY, cfg: PIN_FIXTURE },
  'S-rah': { what: '展示「自動行高」頁上第一張虛擬捲動的表(第 4 張;釘選 + 自動行高)', story: RAH_STORY, cfg: null },
  'S-eq': { what: '展示「大量資料」:每一列都一樣高(一萬列)', story: STORY, cfg: null, fixed: true },
  'S-fix': { what: '第一行夾具:固定列高、60 列、表身上限 300(沒有釘選;只跑外層由 React 改密度、同任務程式捲動再切密度那四趟)', story: FIXTURE_STORY, cfg: FIX_FIXTURE, fixed: true },
}
const DIRECTIONS = [['md', 'lg', '標準 → 寬鬆'], ['lg', 'md', '寬鬆 → 標準']]
const HUG_TRIPS = [
  ...Object.keys(HUG_TABLES).filter((cell) => !HUG_TABLES[cell].fixed).flatMap((cell) => DIRECTIONS.map(([from, to, dir]) => ({ id: `${cell} ${dir}`, cell, from, to, readNow: false }))),
  ...DIRECTIONS.map(([from, to, dir]) => ({ id: `S-eq ${dir}`, cell: 'S-eq', from, to, readNow: false })),
  ...DIRECTIONS.map(([from, to, dir]) => ({ id: `S-pin ${dir}(切完立刻讀版面)`, cell: 'S-pin', from, to, readNow: true })),
  // 外層由 React 改密度(2026-12-04 BL-181):夾具外層的 data-density 由 __tblPatch({ density }) 改 —— 與表格的列同一次 React 重畫
  // (產品用 React 狀態控制外層容器的密度就走這條)。固定列高 / 自動行高 / 釘選 × 兩個方向;修前(BL-180 錨點在觀察者收到屬性那一刻才記)
  // 同一次重畫裡列先被重量、捲動位置先被補償,錨點記到的是被推過的位置(驗證者第六輪實量:釘選 + 自動行高列內偏 15.4px 或差一列、
  // 沒有釘選差一列或偏 13.4px、固定列高偏 20–22px)。
  ...['S-hug', 'S-pin', 'S-fix'].flatMap((cell) => DIRECTIONS.map(([from, to, dir]) => ({ id: `${cell} ${dir}(外層由 React 改密度)`, cell, from, to, readNow: false, react: true }))),
  // 同一個任務裡先程式捲動、再 setAttribute 切整頁密度(2026-12-04 BL-181 規格核對 M2):程式捲動不是虛擬化器的補償,切完要停在程式捲到的那一列
  // (e765cb7fd 只看「位置在 scroll 事件之後有沒有被動過」,跳回程式捲動之前那一列;修前建置與修後都對)。固定列高 / 自動行高 × 兩個方向
  ...['S-fix', 'S-hug'].flatMap((cell) => DIRECTIONS.map(([from, to, dir]) => ({ id: `${cell} ${dir}(同任務程式捲動再切密度)`, cell, from, to, readNow: false, progScroll: true }))),
]
/** 同任務程式捲動那幾趟:最後一次 scroll 事件之後、同一個任務裡把表身再程式捲多少(px;要讓頂端那一列換人,才分得出切完回到哪一列) */
// @value-role: fixture — 同任務程式捲動再捲的量(要讓頂端那一列換人),是造情境的輸入
const HUG_PROG_SCROLL_PX = 300
const HUG_IDS = HUG_TRIPS.map((t) => t.id)

// ── 判定(純函式;主跑與 --selftest 共用)──────────────────────────────────────────────────────────────────

/** 一次讀數能不能拿來判(動手前、動手後共用)。回 null = 可以;回字串 = 量不到的原因。 */
export function readingProblem(r, { scrolled = false } = {}) {
  if (!r) return '沒有讀數'
  if (r.err) return r.err
  if (!(r.rendered >= ROW_ESTIMATE_MIN_RENDERED_ROWS)) return `畫出來的虛擬列只有 ${r.rendered} 列(至少要 ${ROW_ESTIMATE_MIN_RENDERED_ROWS} 列)`
  if (!r.sameParent) return '虛擬列的父元素不是同一個(認不出「虛擬高度那一層」)'
  if (!Number.isInteger(r.n) || r.n <= 0) return `讀不到列數(表格根的 aria-rowcount − 1 = ${r.n})`
  if (r.n < r.rendered * ROW_ESTIMATE_MIN_ROWS_PER_RENDERED) return `列數 ${r.n} 太少(畫出來 ${r.rendered} 列,要 ≥ ${ROW_ESTIMATE_MIN_ROWS_PER_RENDERED} 倍)—— 沒畫出來的列決定不了總高,不是「大量資料」`
  if (!Array.isArray(r.heights) || r.heights.length !== 1) return `畫出來的列高不只一種(${(r.heights ?? []).join(' / ')})—— 不是固定行高`
  if (!Number.isInteger(r.heights[0]) || r.heights[0] <= 0) return `列高 ${r.heights[0]} 不是正整數 px(瀏覽器縮放、或根字級不是 16?)`
  if (!r.contiguous) return '畫出來的列沒有一列接一列'
  if (r.scrollTop === null || r.scrollTop === undefined) return '找不到捲動容器'
  if (!scrolled && r.scrollTop !== 0) return `捲動位置 ${r.scrollTop} 不是 0(這一格從頂端量;捲到中段才換密度是 S 那一格)`
  if (scrolled && !(r.scrollTop > 0)) return `捲動位置 ${r.scrollTop},沒有捲離頂端(S 要在中段量)`
  if (scrolled && !Number.isInteger(r.topIndex)) return `讀不到視窗頂端那一列(${r.topIndex})`
  if (!Number.isFinite(r.total)) return `虛擬高度那一層的高讀不到(${r.total})`
  return null
}

/** 動手前的舞台:整頁密度照網址套上了、「區塊」還是乾淨的。回 null = 可以;回字串 = 原因。 */
export function stageProblem(pre) {
  if (pre.htmlDensity !== 'md') return `html 的 data-density 是 ${JSON.stringify(pre.htmlDensity)},不是 "md"(整頁密度沒照網址套上)`
  if (pre.htmlUiSize !== null) return `html 帶了 data-ui-size=${JSON.stringify(pre.htmlUiSize)}(整頁應該只有 data-density)`
  if (!pre.regionExists) return `找不到 ${REGION}(「區塊」)`
  if (!pre.regionContainsTable) return `${REGION} 沒有包著表格`
  if (pre.regionDensity !== null || pre.regionUiSize !== null) return `${REGION} 動手前已經帶 data-density=${JSON.stringify(pre.regionDensity)} / data-ui-size=${JSON.stringify(pre.regionUiSize)}(「掛載之後才加」的前提不成立)`
  return null
}

const impliedEstimate = (r) => {
  const unrendered = r.n - r.rendered
  return unrendered > 0 ? `推回去,沒畫出來的 ${unrendered} 列用約 ${Math.round(((r.total - r.rendered * r.heights[0]) / unrendered) * 100) / 100} 估` : ''
}

/**
 * trips = [{ cell: 'C' | 'D' | 'E', err?, pre, post }](pre / post = probeInPage 的讀數)。
 * 回 { findings: [{ kind: 'red' | 'instrument', cell, text }], status: { M, C, D, E } };
 * status = 'green' | 'red' | 'instrument'(這一格沒量到)| 'unjudged'(M 紅了所以這一趟不往下判;或 M 有哪一趟沒量到)。
 * 少了任何一趟 = 那一格沒量 = instrument(不讓「0 趟 → 0 筆訊息」被讀成通過)。
 */
export function judge(trips) {
  const findings = []
  const status = {}
  let mJudged = 0
  let mRed = false
  for (const spec of CELLS) {
    const who = `[${spec.cell}] ${spec.what}`
    const instrument = (why) => { findings.push({ kind: 'instrument', cell: spec.cell, text: `${who}:${why}` }); status[spec.cell] = 'instrument' }
    const matches = (trips ?? []).filter((t) => t?.cell === spec.cell)
    if (matches.length !== 1) { instrument(`這一格應該剛好量一趟,實得 ${matches.length} 趟`); continue }
    const t = matches[0]
    if (t.err) { instrument(t.err); continue }
    const preProblem = readingProblem(t.pre, spec) ?? stageProblem(t.pre)
    if (preProblem) { instrument(`動手前 —— ${preProblem}`); continue }
    mJudged += 1
    const preRow = t.pre.heights[0]
    if (Math.abs(t.pre.total - t.pre.n * preRow) > ROW_ESTIMATE_TOTAL_TOLERANCE_PX) {
      mRed = true
      findings.push({ kind: 'red', cell: 'M', text: `[M] ${M_WHAT}(${spec.cell} 這一趟動手前):捲動總高 ${t.pre.total},應 ${t.pre.n * preRow}(= ${t.pre.n} 列 × ${preRow})。${impliedEstimate(t.pre)} —— 基準就不對,這一趟的 ${spec.cell} 不往下判` })
      status[spec.cell] = 'unjudged'
      continue
    }
    const postProblem = readingProblem(t.post, spec)
    if (postProblem) { instrument(`動手後 —— ${postProblem}`); continue }
    const off = Object.keys(spec.scene).filter((k) => t.post[k] !== spec.scene[k])
    if (off.length) { instrument(`動手後量到的不是這一格要的情境(${off.map((k) => `${k} = ${JSON.stringify(t.post[k])},應 ${JSON.stringify(spec.scene[k])}`).join(';')})`); continue }
    if (t.post.n !== t.pre.n) { instrument(`動手後列數變了(${t.pre.n} → ${t.post.n})`); continue }
    const postRow = t.post.heights[0]
    if (postRow === preRow) { instrument(`動手後畫出來的列高沒變(仍是 ${preRow})—— 這一區的密度沒有生效,量不到估計值有沒有跟上`); continue }
    if (Math.abs(t.post.total - t.post.n * postRow) > ROW_ESTIMATE_TOTAL_TOLERANCE_PX) {
      findings.push({ kind: 'red', cell: spec.cell, text: `${who}:捲動總高 ${t.post.total},應 ${t.post.n * postRow}(= ${t.post.n} 列 × ${postRow})。畫出來的 ${t.post.rendered} 列都是 ${postRow} 高;${impliedEstimate(t.post)} → 列高估計沒有跟著這一區的密度更新` })
      status[spec.cell] = 'red'
      continue
    }
    if (spec.scrolled && t.post.topIndex !== t.pre.topIndex) {
      findings.push({ kind: 'red', cell: spec.cell, text: `${who}:視窗頂端原本是第 ${t.pre.topIndex} 列,換密度之後變成第 ${t.post.topIndex} 列 —— 清量測快取時沒有把捲動位置換算回原本那一列,畫面跳到別的列` })
      status[spec.cell] = 'red'
      continue
    }
    status[spec.cell] = 'green'
  }
  status.M = mRed ? 'red' : mJudged === CELLS.length ? 'green' : 'unjudged'
  return { findings, status }
}

/** 靜態地板(純函式):範例自己傳了 estimateRowHeight,產品就不讀 token 了(data-table.tsx 那個 layout effect 直接 return)——
 *  C / D 會紅在「範例改了」而不是產品壞了。回 { err } = 讀不到範例;{ passes } = 有沒有傳。註解裡出現同樣寫法也會被認到(偏向多攔)。 */
export function storyPassesOwnEstimate(source, exportName = STORY_EXPORT) {
  const start = source.indexOf(`export const ${exportName}`)
  if (start < 0) return { err: `${STORY_SOURCE} 裡找不到 export const ${exportName}` }
  const next = source.indexOf('\nexport const ', start + 1)
  return { passes: /\bestimateRowHeight\s*[=:]/.test(source.slice(start, next < 0 ? source.length : next)) }
}

/** 破法有沒有真的打到(純函式)。回 null = 有;回字串 = 對照組不成立的原因。 */
export function sabotageProblem(mode, trips) {
  const { red } = SABOTAGES[mode]
  for (const t of trips) {
    if (!t.sab || t.sab.mode !== mode) return `${t.cell} 那一趟讀不到破法的狀態(init script 沒有裝上)`
    if (!(t.sab.observers >= 1)) return `${t.cell} 那一趟破法沒有標記到任何觀察器 —— 產品不再用 MutationObserver 訂密度屬性?對照組不成立,照新的實作改破法`
  }
  const hit = trips.find((t) => t.cell === red)
  if (!(hit?.sab?.dropped >= 1)) return `${red} 那一趟破法沒有丟掉任何紀錄(丟掉 ${hit?.sab?.dropped ?? '?'} 筆)—— 沒有真的弄壞,${red} 紅不紅都不算證據`
  return null
}

/** 破法 a 有沒有真的打到(純函式):每一趟捲動盒讀回的 overflow-anchor 都是 auto,而且每種表各至少一趟紅。 */
export function anchorSabotageProblem(hugTrips, status) {
  for (const t of hugTrips) if (t.sab?.mode !== 'a' || t.sab.anchor !== 'auto') return `${t.id} 那一趟表身的 overflow-anchor 讀回 ${t.sab?.anchor ?? '(讀不到)'},不是 auto —— 破法沒有裝上`
  const calm = Object.keys(HUG_TABLES).filter((cell) => !HUG_TRIPS.some((s) => s.cell === cell && status[s.id] === 'red'))
  return calm.length ? `${calm.join('、')} 沒有任何一趟紅 —— 錨定開著也不會多推,這條對照不成立` : null
}

/** 破法 z 有沒有真的打到(純函式):每一趟都讀得到破法狀態、都攔到 ≥ 1 筆補發的 scroll 事件(= 建置裡每一次換算都真的補發了)。 */
export function hugSabotageProblem(hugTrips) {
  for (const t of hugTrips) {
    if (!t.sab || t.sab.mode !== 'z') return `${t.id} 那一趟讀不到破法 z 的狀態(init script 沒有裝上)`
    if (!(t.sab.blocked >= 1)) return `${t.id} 那一趟沒有攔到任何補發的 scroll 事件(攔到 ${t.sab.blocked} 筆)—— 建置裡的換算沒有補發?`
  }
  return null
}

const sameStatus = (a, b) => CELL_ORDER.every((cell) => a[cell] === b[cell])
const STATUS_WORD = { green: '綠', red: '紅', instrument: '沒量到', unjudged: '沒判' }
const showStatus = (s) => CELL_ORDER.map((cell) => `${cell} ${STATUS_WORD[s[cell]] ?? s[cell]}`).join(' / ')
const sameHugStatus = (a, b) => HUG_IDS.every((id) => a[id] === b[id])
const showHugStatus = (s) => HUG_IDS.map((id) => `${id} ${STATUS_WORD[s[id]] ?? s[id]}`).join(' / ')

/** 跟內容長那幾趟,一次讀數能不能拿來判(切之前 / 切之後共用)。回 null = 可以;回字串 = 量不到的原因。 */
export function hugReadingProblem(r) {
  if (!r) return '沒有讀數'
  if (r.err) return r.err
  if (!(r.total > 0)) return `讀不到總列數(aria-rowcount − 1 = ${r.total})`
  if (r.mounted >= r.total) return `列全部掛上(${r.mounted} / ${r.total}),不是虛擬捲動的情境`
  if (!(r.x > 0)) return `讀不到標準列高(${r.x})`
  if (!r.top || !Number.isInteger(r.top.i) || !(r.top.h > 0)) return '讀不到視窗頂端那一列'
  return null
}

/**
 * trips = [{ id, cell, err?, pre, post }](pre / post = hugProbeInPage 的讀數;id 對 HUG_TRIPS)。
 * 回 { findings: [{ kind: 'red' | 'instrument', id, text }], status: { [id]: 'green' | 'red' | 'instrument' } };少一趟 / 多一趟 = 那一趟沒量到。
 */
export function judgeHug(trips) {
  const findings = []
  const status = {}
  for (const spec of HUG_TRIPS) {
    const who = `[${spec.id}] ${HUG_TABLES[spec.cell].what}`
    const instrument = (why) => { findings.push({ kind: 'instrument', id: spec.id, text: `${who}:${why}` }); status[spec.id] = 'instrument' }
    const matches = (trips ?? []).filter((t) => t?.id === spec.id)
    if (matches.length !== 1) { instrument(`這一趟應該剛好量一次,實得 ${matches.length} 次`); continue }
    const { err, pre, post, event } = matches[0]
    if (err) { instrument(err); continue }
    if (spec.progScroll && !hugReadingProblem(pre)) {
      // 程式捲到的位置上要真的掛著列(列頂不在視窗頂下方),而且頂端那一列跟 scroll 事件當下不同 —— 否則分不出切完回到哪一列
      if (!(pre.top.hidden >= -0.5)) { instrument(`程式捲動之後視窗頂端沒有掛著列(找到的第一列列頂在視窗頂下方 ${-pre.top.hidden}px)`); continue }
      if (!event?.top || event.top.i === pre.top.i) { instrument(`程式捲動之後頂端那一列沒換(scroll 事件當下列 ${event?.top?.i}、程式捲動後列 ${pre.top.i})—— 分不出切完回到哪一列`); continue }
    }
    // 外層由 React 改密度的那幾趟看夾具外層的 data-density(html 不動);其餘看 html
    const where = spec.react ? '夾具外層' : 'html'
    const densityOf = (r) => (spec.react ? r.regionDensity : r.htmlDensity)
    const preProblem = hugReadingProblem(pre)
      ?? (densityOf(pre) !== spec.from ? `${where} 的 data-density 是 ${JSON.stringify(densityOf(pre))},不是 "${spec.from}"(密度沒照網址 / 夾具設定套上)` : null)
      ?? (!(pre.scrollTop > 0) ? `切之前捲動位置 ${pre.scrollTop},沒有捲離頂端` : null)
      ?? (!HUG_TABLES[spec.cell].fixed && !(pre.tall >= HUG_TALL_MIN_PX) ? `沒有比標準列高 ${pre.x} 高 ${HUG_TALL_MIN_PX}px 以上的列(最多高 ${pre.tall}px)—— 不是跟內容長的情境` : null)
    if (preProblem) { instrument(`切之前 —— ${preProblem}`); continue }
    const postProblem = hugReadingProblem(post) ?? (densityOf(post) !== spec.to ? `${where} 的 data-density 是 ${JSON.stringify(densityOf(post))},不是 "${spec.to}"` : null)
    if (postProblem) { instrument(`切之後 —— ${postProblem}`); continue }
    const sameRowAfter = post.heights?.[pre.top.i]
    const changed = Number.isFinite(sameRowAfter) ? sameRowAfter !== pre.top.h : post.x !== pre.x
    if (!changed) { instrument(`密度沒有真的變(切之前頂端列 ${pre.top.i} 的高 ${pre.top.h},切之後 ${Number.isFinite(sameRowAfter) ? sameRowAfter : `沒掛著;標準列高 ${pre.x} → ${post.x}`})`); continue }
    const reasons = []
    if (post.top.i !== pre.top.i) reasons.push(`視窗頂端原本是列 ${pre.top.i}(列頂在視窗頂上方 ${pre.top.hidden}px、列高 ${pre.top.h}),切之後變成列 ${post.top.i} —— 畫面跳到別的列`)
    else {
      const want = Math.round((pre.top.hidden / pre.top.h) * post.top.h * 100) / 100
      if (Math.abs(post.top.hidden - want) > HUG_INROW_TOLERANCE_PX) reasons.push(`頂端仍是列 ${pre.top.i},但列內位置 ${post.top.hidden}px,應 ${want}px(= ${pre.top.hidden} / ${pre.top.h} × 新列高 ${post.top.h};容許 ${HUG_INROW_TOLERANCE_PX}px)—— 露出的比例變了`)
    }
    if (post.pairs?.length) reasons.push(`已掛上的列重疊:${post.pairs.slice(0, 3).join(';')}`)
    if (reasons.length) { findings.push({ kind: 'red', id: spec.id, text: `${who}:${reasons.join(';')}` }); status[spec.id] = 'red' } else status[spec.id] = 'green'
  }
  return { findings, status }
}

/**
 * 原始碼規則式(純函式;主跑與 --selftest 共用):產品修法的兩處都在 ——
 * (1) 密度觀察者的回呼在 setDensityEpoch 之前記錨點(列號 + 露出比例,帶 epoch);
 * (2) 「列高估計值變了」那個 effect 只用同一次密度訊號記的錨點,換算(scrollToOffset)之後**緊接著**在表身補發一次 scroll 事件。
 * 回 null = 成立;回字串 = 哪一條不成立。只看程式行(整行註解拿掉)。
 */
export function sourceRuleProblem(source) {
  const code = maskComments(source, { kind: 'tsx' }).split('\n').filter((l) => l.trim()).join('\n')
  const mo = code.indexOf('const mo = new MutationObserver((records) => {')
  const moEnd = mo >= 0 ? code.indexOf('setDensityEpoch((n) => n + 1)', mo) : -1
  if (mo < 0 || moEnd < 0) return '找不到密度觀察者(MutationObserver 回呼裡的 setDensityEpoch((n) => n + 1))'
  if (!/densityAnchorRef\.current = \{ epoch, index: item\.index, shown: /.test(code.slice(mo, moEnd))) return '密度觀察者的回呼沒有在 setDensityEpoch 之前記錨點(densityAnchorRef.current = { epoch, index, shown })'
  // BL-181:最後一次 scroll 事件之後虛擬化器補償過捲動位置(同一次 React 重畫裡被補償推過)→ 用 scroll 事件當下記的錨點;
  // 只看「位置有沒有被動過」不行 —— 程式捲動也會動,切完會跳回程式捲動之前那一列(規格核對 M2)
  if (!/atEvent && compensatedSinceScrollRef\.current \? atEvent : readTopAnchor\(/.test(code.slice(mo, moEnd))) return '密度觀察者沒有只在「scroll 事件之後虛擬化器補償過」時改用最後一次 scroll 事件當下記的錨點(BL-181)'
  // 記旗標與照預設寫之間只准先讀值(`const x = …`),不准夾別的敘述(例如提早 return;例外兩句,逐字比:表格已經拿掉、沒有盒子可寫的 `if (!box) return`,BL-1599;產品剛捲過、虛擬化器還不知道 → 補發捲動通知、這一筆不補,0.1.0-beta.170);不寫的條件逐字比:換資料那一次,或往上捲(BL-1461),挪不動也要寫(BL-1450);其餘補償一律寫 —— 見 SOURCE_MUTANTS 最後五項。
  const vz = code.indexOf('const virtualizer = useRowVirtualizer({')
  const vzEnd = vz >= 0 ? code.indexOf('\n  })', vz) : -1
  if (vz < 0 || vzEnd < 0 || !/scrollToFn: \(offset, options, instance\) => \{\s*if \(options\.adjustments !== undefined\) compensatedSinceScrollRef\.current = true(?:\s*const \w+ = [^;\n]+)*(?:\s*if \(!box\) return)?\s*if \(options\.adjustments !== undefined && !changed && !crossing && !awayRef\.current\.show && Math\.abs\(from - instance\['_lastSeenOffset'\]!\) > 1 && Math\.abs\(from - offset\) > 1\) \{ box\.dispatchEvent\(new Event\('scroll'\)\); return \}\s*const keep = withContent && options\.adjustments === undefined\n\s*const up = !called && instance\.scrollDirection === 'backward' && performance\.now\(\) - Math\.max\(shellRef\.current\.wheelAt, shellRef\.current\.drivenAt\) > SCROLL_END_MS\n\s*if \(!\(keep \|\| up\) \|\| !scrollWithContent\(box, Math\.min\(offset \+ \(options\.adjustments \?\? 0\), box\.scrollHeight - box\.clientHeight\)\)\) elementScroll\(offset, options, instance\)\n/.test(code.slice(vz, vzEnd))) return 'useVirtualizer 的 scrollToFn 沒有在補償(adjustments 有值)時記旗標、再照預設 elementScroll 寫(只有換資料那一次,或往上捲而且不是剛轉滾輪、不是表格自己捲,scrollWithContent 又說挪到了,才不寫;BL-181、BL-1461)'
  const onScroll = code.indexOf('const onCenterBodyScroll = React.useCallback(() => {')
  const onScrollEnd = onScroll >= 0 ? code.indexOf('}, [', onScroll) : -1
  if (onScroll < 0 || onScrollEnd < 0 || !/scrollAnchorRef\.current = readTopAnchor\(virtualizerRef\.current, cb\)/.test(code.slice(onScroll, onScrollEnd))) return 'center body 的 scroll 事件沒有記視窗頂端錨點(scrollAnchorRef.current = readTopAnchor(…);BL-181)'
  if (!/compensatedSinceScrollRef\.current = false/.test(code.slice(onScroll, onScrollEnd))) return 'center body 的 scroll 事件沒有把補償旗標歸零(compensatedSinceScrollRef.current = false;BL-181)'
  const fx = code.indexOf('const lastEstimateRef = React.useRef(resolvedEstimate)')
  const fxEnd = fx >= 0 ? code.indexOf('}, [resolvedEstimate, useVirtual, virtualizer])', fx) : -1
  if (fx < 0 || fxEnd < 0) return '找不到「列高估計值變了」那個 effect'
  const body = code.slice(fx, fxEnd)
  if (!/const own = signalled && signalled\.epoch === densityEpochRef\.current \? signalled : null/.test(body)) return '換算沒有用「同一次密度訊號記的錨點」(const own = … densityEpochRef.current …)'
  if (!/measurementsCache\[own \? own\.index : /.test(body) || !/\(own \? own\.shown : shown\)/.test(body)) return '換算的列號 / 露出比例沒有優先取錨點'
  if (!/virtualizer\.scrollToOffset\([^\n]*\)\n\s*el\?\.dispatchEvent\(new Event\('scroll'\)\)/.test(body)) return '換算(scrollToOffset)之後沒有緊接著在表身補發 scroll 事件'
  return null
}
/**
 * 機制層對照「補發 scroll 事件為什麼必要」(不開瀏覽器;2026-12-02 驗證者 fable-r6/tanstack-stale-offset.mjs 併入 --selftest)。
 * **守的是 @tanstack/virtual-core 的捲動補償機制,不是產品程式**:換算(scrollToOffset)之後、下一個 scroll 事件之前,套件記的捲動位置還是舊的,
 * 這段窗口裡的列高補償會算錯。重演:捲到 990 → 切密度後上方 12 列各 +8、每列補償一次 → 換算到列 18(錨點列)的新起點
 * → 換算之後**錨點上方**再一次列高變動(列 3,+7,第一次量到)。瀏覽器裡這個窗口時有時無(只攔補發的那支閘八趟全綠),這裡拿套件的 Virtualizer 配假的捲動元素確定地重演。
 * **判準(各代通用,以錨點列此刻的起點為準,不是換算當下的值)**:不補發那一臂 ≠ 錨點列起點(洞還在),補發那一臂 = 錨點列起點(補發有效)。
 * 升級套件之後「不補發」也等於錨點列起點 = 洞補上了、補發可能不再必要 → 自測失敗,提醒重新評估(不是產品紅);「補發」不等於 = 修法對新版無效 → 自測失敗。
 * 回 { instrument } = 量不到(套件載不進來 / 出口變了 / 重演前提不成立);{ problem } = 不符;{ detail } = 符合。
 *
 * ── 2026-12-13 判準改成錨點列(BL-011 鎖檔升到 react-virtual 3.14.34 / virtual-core 3.20.0;npm pack 三版本機重演)──
 * 修前判準是「= 換算當下的值(800)」:最後那一下動的是錨點**上方**的列(列 3 +7),錨點列被推到 807,停在 800 反而是錨點列跑掉 7px。
 * 三版同一個場景的數字(補償後 / 換算 / 錨點列此刻 / 不補發 / 補發;本機 npm pack 三版載入同一支 tanstackStaleOffsetCheck):
 * 3.13.23 = 1086 / 800 / 807 / 1093 / 807;3.19.17 = 1086 / 800 / 807 / 800 / 807;3.20.0 = 1086 / 800 / 807 / 800 / 807。
 * 3.13.x 以「舊位置 + 補償量」寫回 → 換算整個被蓋掉;3.19.x 起指令讀回前(`_awaitingCommandReadBack`)不補償 → 停在換算當下、錨點列被上方的列推走 7px。
 * 三版補發之後都 = 錨點列起點 → **補發在 3.20.0 上仍必要且有效**。修前 2026-12-06 以「= 換算當下」為準,把 3.19.x 的 800 讀成「洞已補上」,
 * 才寫了「範圍下緣 ≥ 3.14.16 就拿掉補發」的絆線;判準改正後那條絆線隨之退場,改由兩面對照(假的「已補洞」→ 紅、假的「補發被吞」→ 紅,見 fakeVirtualCore)守。
 */
export async function tanstackStaleOffsetCheck(loadCore = () => import('@tanstack/virtual-core'), { versionLabel } = {}) {
  let core
  try { core = await loadCore() } catch (error) { return { instrument: `載入 @tanstack/virtual-core 失敗(${String(error?.message ?? error).split('\n')[0]})` } }
  const { Virtualizer, elementScroll, observeElementOffset } = core ?? {}
  if (typeof Virtualizer !== 'function' || typeof elementScroll !== 'function' || typeof observeElementOffset !== 'function') return { instrument: '@tanstack/virtual-core 沒有 Virtualizer / elementScroll / observeElementOffset 出口(套件換了 API)' }
  let version = versionLabel ?? '?'
  if (versionLabel === undefined) try {
    const require = createRequire(import.meta.url)
    let dir = path.dirname(require.resolve('@tanstack/virtual-core'))
    for (let k = 0; k < 6 && version === '?'; k++, dir = path.dirname(dir)) {
      try { const pkg = JSON.parse(readFileSync(path.join(dir, 'package.json'), 'utf8')); if (pkg.name === '@tanstack/virtual-core') version = pkg.version } catch { /* 往上一層找 */ }
    }
  } catch { /* 版號只拿來印 */ }
  const scenario = (dispatch) => {
    const handlers = {}
    const win = { requestAnimationFrame: () => 0, cancelAnimationFrame: () => {}, performance: { now: () => 0 }, setTimeout: () => 0, clearTimeout: () => {} }
    const el = {
      scrollTop: 0, scrollHeight: 6000, clientHeight: 300, scrollWidth: 800, clientWidth: 800,
      scrollTo({ top }) { this.scrollTop = top },
      addEventListener(type, fn) { handlers[type] = fn }, removeEventListener() {},
      ownerDocument: { defaultView: win },
    }
    const v = new Virtualizer({
      count: 60, estimateSize: () => 40, getScrollElement: () => el, scrollToFn: elementScroll,
      observeElementRect: (_instance, cb) => { cb({ width: 800, height: 300 }); return () => {} },
      observeElementOffset, overscan: 5, isScrollingResetDelay: 250, useScrollendEvent: false,
    })
    v._willUpdate()
    const fireScroll = () => { if (!handlers.scroll) throw new Error('虛擬化器沒有在捲動元素上掛 scroll 監聽(observeElementOffset 換了做法)'); handlers.scroll({}) }
    v.getVirtualItems()
    el.scrollTop = 990; fireScroll()
    for (let i = 8; i < 20; i++) v.resizeItem(i, 48)
    const afterWaves = el.scrollTop
    v.getVirtualItemForOffset(0)
    const target = v.measurementsCache[18].start
    v.scrollToOffset(target, { align: 'start' })
    if (dispatch) fireScroll()
    v.resizeItem(3, 47)
    v.getVirtualItems()
    return { afterWaves, target, anchor: v.measurementsCache[18].start, final: el.scrollTop }
  }
  let a; let b
  try { a = scenario(false); b = scenario(true) } catch (error) { return { instrument: `重演中斷(${String(error?.message ?? error).split('\n')[0]})` } }
  if (!(a.afterWaves > 990) || a.target === a.afterWaves || a.anchor === a.target) return { instrument: `重演的前提不成立(補償後 ${a.afterWaves}、換算 ${a.target}、錨點列此刻 ${a.anchor}):上方列變高沒有補償、換算沒有移動、或錨點上方的列變高沒推動錨點列 —— 套件行為變了,對照不成立` }
  const detail = `@tanstack/virtual-core ${version}:捲到 990 → 補償後 ${a.afterWaves} → 換算 ${a.target} → 錨點上方列 3 變高後錨點列起點 ${a.anchor},不補發 ${a.final}、補發 ${b.final}`
  if (b.final !== b.anchor) return { problem: `${detail} —— 補發之後錨點列仍不在視窗頂端(差 ${b.final - b.anchor}):修法對這個版本的套件無效` }
  if (a.final === a.anchor) return { problem: `${detail} —— 不補發也讓錨點列留在視窗頂端:這個版本的套件已經不會算錯換算後的補償,補發可能不再必要,重新評估 data-table.tsx 的補發與本對照` }
  return { detail }
}

/**
 * 機制層對照的兩面用的假套件(2026-12-13):包住裝的 @tanstack/virtual-core,只改 scroll 事件什麼時候被讀回。
 * 'read-back-at-once' = scrollToOffset 寫完當下就送一次 scroll 事件(套件自己沒有「指令讀回前」的窗口);
 * 'swallow-read-back' = scrollToOffset 之後的 scroll 事件一律不交給套件(補發形同沒做)。
 */
export function fakeVirtualCore(mode) {
  return async () => {
    const core = await import('@tanstack/virtual-core')
    const observeElementOffset = (instance, cb) => {
      const el = instance.options.getScrollElement()
      const add = el.addEventListener
      el.addEventListener = function (type, fn, opts) {
        if (type === 'scroll') {
          const wrapped = (event) => { if (!instance.__swallowScroll) fn(event) }
          instance.__fireScroll = () => fn({})
          return add.call(el, type, wrapped, opts)
        }
        return add.call(el, type, fn, opts)
      }
      return core.observeElementOffset(instance, cb)
    }
    // scrollToOffset 是實例欄位(箭頭函式),不在原型上 → 在建構子裡包
    class FakeVirtualizer extends core.Virtualizer {
      constructor(options) {
        super(options)
        const scrollToOffset = this.scrollToOffset
        this.scrollToOffset = (...args) => {
          const result = scrollToOffset(...args)
          if (mode === 'read-back-at-once') this.__fireScroll?.()
          if (mode === 'swallow-read-back') this.__swallowScroll = true
          return result
        }
      }
    }
    return { ...core, Virtualizer: FakeVirtualizer, observeElementOffset }
  }
}

/** --selftest 的原始碼突變:每一個都必須讓規則式不成立 */
const SOURCE_MUTANTS = [
  ['字串裡有註解記號、後面才是註解掉的補償旗標(BL-817 同族:剝註解要認得字串)', (s) => s.replace('if (options.adjustments !== undefined) compensatedSinceScrollRef.current = true', "const glob = 'src/*'; // if (options.adjustments !== undefined) compensatedSinceScrollRef.current = true")],
  ['拿掉補發的 scroll 事件', (s) => s.replace("\n    el?.dispatchEvent(new Event('scroll'))", '')],
  ['錨點改回在 effect 裡當場算(不用切密度那一刻記的)', (s) => s.replace('const own = signalled && signalled.epoch === densityEpochRef.current ? signalled : null', 'const own: typeof signalled = null')],
  ['觀察者不用 scroll 事件當下記的錨點(改回 BL-180 一律當場算)', (s) => s.replace('atEvent && compensatedSinceScrollRef.current ? atEvent : readTopAnchor(', 'false ? atEvent : readTopAnchor(')],
  ['scroll 事件不記錨點', (s) => s.replace('scrollAnchorRef.current = readTopAnchor(virtualizerRef.current, cb)', 'void readTopAnchor')],
  ['觀察者改回「位置有沒有被動過」(e765cb7fd;程式捲動也被當成補償)', (s) => s.replace('atEvent && compensatedSinceScrollRef.current ? atEvent', 'atEvent && atEvent.top !== body.scrollTop ? atEvent')],
  ['scroll 事件不歸零補償旗標', (s) => s.replace('compensatedSinceScrollRef.current = false\n', '')],
  ['scrollToFn 不記補償', (s) => s.replace('if (options.adjustments !== undefined) compensatedSinceScrollRef.current = true', 'void options.adjustments')],
  ['scrollToFn 記了旗標卻在照預設寫之前提早結束(中間夾了別的敘述)', (s) => s.replace('\n      if (!(keep || up) || ', '\n      if (scrollingNow) return\n      if (!(keep || up) || ')],
  ['scrollToFn 補發捲動通知那一句把「藏起來再打開」也算進去', (s) => s.replace(' && !awayRef.current.show && Math.abs(from - ', ' && Math.abs(from - ')],
  ['scrollToFn 列高補償不分往上往下都走換資料那條不寫的路', (s) => s.replace('const keep = withContent && options.adjustments === undefined', 'const keep = withContent')],
  ['scrollToFn 往下捲的列高補償也走不寫的路', (s) => s.replace("const up = !called && instance.scrollDirection === 'backward' && ", 'const up = !called && ')],
  ['scrollToFn 換資料、往上捲那一次沒看有沒有挪到就不寫', (s) => s.replace(' || !scrollWithContent(box, Math.min(offset + (options.adjustments ?? 0), box.scrollHeight - box.clientHeight))) elementScroll', ') elementScroll')],
]

// ── 頁面函式(以 page.evaluate / waitForFunction / addInitScript 序列化傳入,不得引用外部變數)──────────────

/** 量虛擬高度那一層、畫出來的列,以及 html / 區塊的密度屬性現況。 */
const probeInPage = ({ rowSel, regionSel }) => {
  const r2 = (x) => Math.round(x * 100) / 100
  const html = document.documentElement
  const region = document.querySelector(regionSel)
  const stage = {
    htmlDensity: html.getAttribute('data-density'), htmlUiSize: html.getAttribute('data-ui-size'),
    regionExists: !!region, regionDensity: region ? region.getAttribute('data-density') : null, regionUiSize: region ? region.getAttribute('data-ui-size') : null,
  }
  const rows = [...document.querySelectorAll(rowSel)]
  if (!rows.length) return { ...stage, err: `找不到虛擬列 ${rowSel}` }
  const spacer = rows[0].parentElement
  let scroller = spacer.parentElement
  while (scroller && !/(auto|scroll)/.test(getComputedStyle(scroller).overflowY)) scroller = scroller.parentElement
  const table = spacer.closest('[role="table"], [role="grid"]')
  const box = spacer.getBoundingClientRect()
  const list = rows.map((r) => { const b = r.getBoundingClientRect(); return { i: Number(r.dataset.index), top: r2(b.top - box.top), h: r2(b.height) } }).sort((a, b) => a.i - b.i)
  return {
    ...stage,
    regionContainsTable: !!region && !!table && region.contains(table),
    n: table && table.hasAttribute('aria-rowcount') ? Number(table.getAttribute('aria-rowcount')) - 1 : null,
    total: r2(box.height),
    rendered: list.length,
    heights: [...new Set(list.map((x) => x.h))],
    contiguous: list.every((x, k) => k === 0 || Math.abs(x.top - (list[k - 1].top + list[k - 1].h)) <= 0.5),
    scrollTop: scroller ? Math.round(scroller.scrollTop) : null,
    // 視窗頂端那一列 = 底邊超過捲動容器上緣的第一列(S 那一格比動手前後是不是同一列)
    topIndex: (() => {
      if (!scroller) return null
      // 表頭在捲動盒裡黏頂(2026-12-14 起,BL-011 照 AG 37)時,看得到的表身從表頭下緣起算 —— 盒子上緣到表頭下緣那一段的列被表頭蓋住
      const hdr = scroller.querySelector('[role="rowgroup"].dtHeaderRowGroup')
      const top = (hdr ? hdr.getBoundingClientRect().bottom : scroller.getBoundingClientRect().top) + 0.5
      const hit = rows.map((r) => ({ i: Number(r.dataset.index), b: r.getBoundingClientRect() })).sort((a, b) => a.i - b.i).find((x) => x.b.bottom > top)
      return hit ? hit.i : null
    })(),
    sameParent: rows.every((r) => r.parentElement === spacer),
  }
}

/** S 那一格:把列數一半那一列捲到視窗頂端(用畫出來的列高算位置,與產品的估計值無關)。回捲完的 scrollTop;找不到捲動容器回 null。 */
const scrollToMiddleInPage = ({ rowSel }) => {
  const rows = [...document.querySelectorAll(rowSel)]
  if (!rows.length) return null
  let scroller = rows[0].parentElement.parentElement
  while (scroller && !/(auto|scroll)/.test(getComputedStyle(scroller).overflowY)) scroller = scroller.parentElement
  const table = rows[0].closest('[role="table"], [role="grid"]')
  const n = table && table.hasAttribute('aria-rowcount') ? Number(table.getAttribute('aria-rowcount')) - 1 : 0
  if (!scroller || !n) return null
  scroller.scrollTop = Math.floor(n / 2) * rows[0].getBoundingClientRect().height
  return scroller.scrollTop
}

/** 寫屬性並讀回(target 'html' = 文件根)。找不到目標回 null。 */
const writeAttributeInPage = ({ target, name, value }) => {
  const el = target === 'html' ? document.documentElement : document.querySelector(target)
  if (!el) return null
  el.setAttribute(name, value)
  return el.getAttribute(name)
}

/** waitForFunction 用:畫出來的列都變成跟先前不同的同一個高。 */
const rowsResizedInPage = ({ rowSel, preH, minRows }) => {
  const hs = [...document.querySelectorAll(rowSel)].map((r) => Math.round(r.getBoundingClientRect().height * 100) / 100)
  return hs.length >= minRows && hs.every((h) => h === hs[0]) && hs[0] !== preH
}

/** waitForFunction 用:畫出來的列一列接一列(虛擬化器已經照新的量測值重排 —— 列剛變高、還沒重排的那一瞬間,列是疊在一起的)。 */
const rowsContiguousInPage = ({ rowSel, minRows }) => {
  const list = [...document.querySelectorAll(rowSel)].map((r) => { const b = r.getBoundingClientRect(); return { i: Number(r.dataset.index), top: b.top, h: b.height } }).sort((a, b) => a.i - b.i)
  return list.length >= minRows && list.every((x, k) => k === 0 || Math.abs(x.top - (list[k - 1].top + list[k - 1].h)) <= 0.5)
}

/**
 * init script(--selftest 的破法;在 story 的任何程式之前裝上,因為產品的觀察器是掛載時建立的):把 MutationObserver 換成子類別。
 * 只有「observe() 的 attributeFilter 裡有 data-ui-size 或 data-density」的觀察器會被標記;被標記的觀察器收到紀錄時先過濾 ——
 * mode 'x' 丟掉 data-ui-size 的紀錄;'y' 丟掉 html 以外元素的 data-density 紀錄;過濾完是空的就不叫它的回呼。
 * 其他觀察器照舊(共用的靜止判定那一支沒有 attributeFilter,不受影響)。頁面上留 window.__rowEstimateSabotage 給閘讀回。
 */
const sabotageInPage = (mode) => {
  const Native = window.MutationObserver
  const density = new WeakSet()
  const state = { mode, observers: 0, dropped: 0 }
  window.__rowEstimateSabotage = state
  const keep = (r) => {
    if (mode === 'x') return r.attributeName !== 'data-ui-size'
    if (mode === 'y') return !(r.attributeName === 'data-density' && r.target !== document.documentElement)
    return true
  }
  window.MutationObserver = class extends Native {
    constructor(callback) {
      super((records, observer) => {
        if (!density.has(observer)) return callback(records, observer)
        const kept = records.filter(keep)
        state.dropped += records.length - kept.length
        if (kept.length) callback(kept, observer)
      })
    }
    observe(target, options) {
      const filter = options?.attributeFilter
      if (Array.isArray(filter) && (filter.includes('data-ui-size') || filter.includes('data-density'))) { density.add(this); state.observers += 1 }
      return super.observe(target, options)
    }
  }
}

/**
 * init script(--selftest 破法 a):把表身的 overflow-anchor 蓋回瀏覽器預設 auto(= 產品沒有關掉瀏覽器的捲動錨定)。
 * 看得到的列底下那塊不透明板(`data-row-shell-plate`,2026-12-28 起)跟著列一起移:瀏覽器挑它當錨點時多推的量多半剛好抵銷,
 * 二十趟只剩三趟紅。所以另外讓瀏覽器挑不到它(二十趟全紅;產品的保護還在時加這條仍全綠)。只關這一塊:
 * 掛著的列底下那塊底(`data-row-shell-cover`)一起關,會退回兩趟紅。2026-12-29 起產品自己關了它:data-table.tsx 畫 `data-row-shell-cover` 那一行的
 * `overflowAnchor: 'none'`(6525717ee,BL-1485 短表也墊骨架時加的;那一行長短表共用,長表也吃到),舊的寫法因此弄不壞。
 * 所以這裡把它改回瀏覽器預設。之後又弄不壞時,先看列底下哪一塊新標了不當錨點。判準與容許差沒有動。
 */
const browserAnchorOnInPage = () => {
  window.__rowEstimateAnchorOn = true
  document.addEventListener('DOMContentLoaded', () => { document.head.appendChild(document.createElement('style')).textContent = '[data-datatable-hscroll] { overflow-anchor: auto !important } [data-row-shell-plate] { overflow-anchor: none !important } [data-row-shell-cover] { overflow-anchor: auto !important }' })
}

/**
 * init script(--selftest 破法 z):在 window 的捕獲階段攔掉表身中央區上 isTrusted 為 false 的 scroll 事件 = 產品換算之後補發的那一次
 * 到不了虛擬化器(瀏覽器自己送的真事件照常)。頁面上留 window.__rowEstimateScrollBlock 給閘讀回攔了幾筆。
 * **只當「建置裡真的補發了」的執行期證據,不當紅燈對照**(2026-12-02 實作者實量,與框架 framing-r6 第 2.7 節預期的「S-pin、S-rah 必紅」不同):
 *   錨點改在切密度那一刻記之後,換算通常就是最後一次寫捲動位置,瀏覽器的 scroll 事件下一格就把虛擬化器對上 —— 只攔這一筆,
 *   四次實跑八趟裡分別 1 / 1 / 0 / 2 趟紅(紅在哪一趟也不固定:「切完立刻讀版面」標準 → 寬鬆、S-pin / S-rah 標準 → 寬鬆,時有時無)。另試過「同時扣住瀏覽器自己的事件 + 在頂端上方一列加高」
 *   造出補償窗口:破法那一臂兩次八趟全紅,但補發照常的對照臂三次有一次誤紅、一次量不到,也不穩定,沒有採用。
 *   補發這一步的紅燈對照 = 原始碼規則式的突變「拿掉補發」;行為上的紅燈 = 修前建置(f4ad3f4c)跑本閘 6 趟紅。
 */
const blockSyntheticScrollInPage = () => {
  const state = { mode: 'z', blocked: 0 }
  window.__rowEstimateScrollBlock = state
  window.addEventListener('scroll', (event) => {
    if (!event.isTrusted && event.target instanceof Element && event.target.matches('[data-datatable-hscroll], [data-datatable-panel="center"]')) { event.stopImmediatePropagation(); state.blocked += 1 }
  }, true)
}

/** 跟內容長那幾趟的讀數:頁上第一張虛擬捲動的表(不算格子裡的表)—— 頂端那一列、列內位置、相鄰列重疊、標準列高、整頁密度。 */
const hugProbeInPage = () => {
  const r2 = (x) => Math.round(x * 100) / 100
  const htmlDensity = document.documentElement.getAttribute('data-density')
  // 夾具外層(第一行夾具;外層由 React 改密度那幾趟讀它)
  const regionDensity = document.querySelector('[data-first-line-fixture]')?.getAttribute('data-density') ?? null
  const outers = [...document.querySelectorAll('[data-data-table-outer]')].filter((t) => !t.parentElement?.closest('[data-data-table-outer]'))
  const k = outers.findIndex((t) => t.querySelector('[role="row"][data-index]'))
  if (k < 0) return { htmlDensity, regionDensity, err: '找不到虛擬捲動的表(沒有 data-index 的列)' }
  const t = outers[k]
  const c = t.querySelector('[data-datatable-panel="center"]')
  if (!c) return { htmlDensity, err: '找不到表身中央區([data-datatable-panel="center"])' }
  // 2026-12-13 BL-011 第 2 步:捲動的是表身唯一捲動盒([data-datatable-hscroll]),中間面板在它裡面、自己不捲;列照舊從中間面板取
  const sc = c.closest('[data-datatable-hscroll]') ?? c
  // 表頭在捲動盒裡黏頂(2026-12-14 起,BL-011 照 AG 37)時,看得到的表身上緣 = 表頭下緣(同 data-table-invariants 讀 G 組的寫法);其餘結構 = 盒子上緣
  const sb = sc.getBoundingClientRect()
  const hdr = sc.querySelector('[role="rowgroup"].dtHeaderRowGroup')
  const cb = hdr ? { top: hdr.getBoundingClientRect().bottom } : sb
  // 2026-12-14(BL-011 照 AG 37):中央區是每列一條 lane(`[data-datatable-panel="center"]` 每列一個,第一個還可能是骨架帶),
  // 列要從整張表的每一條中央 lane 收;兩容器 / 三容器時只有一個中央面板,這條選擇器收到的是同一批列
  const rows = [...t.querySelectorAll('[data-datatable-panel="center"] [role="row"][data-row-index], [data-datatable-panel="center"][role="row"][data-row-index]')]
    .map((r) => { const b = r.getBoundingClientRect(); return { i: Number(r.getAttribute('data-row-index')), top: b.top, bottom: b.bottom, h: b.height } })
    .filter((x) => x.h > 0).sort((a, b) => a.top - b.top)
  const pairs = []
  for (let j = 1; j < rows.length; j++) { const d = rows[j - 1].bottom - rows[j].top; if (d > 0.5) pairs.push(`列 ${rows[j - 1].i} 壓到列 ${rows[j].i} ${r2(d)}px`) }
  const topRow = rows.find((x) => x.bottom > cb.top + 0.5)
  // aria-rowcount 掛在外框自己身上(與 data-table-invariants I53 同一種讀法);總列數 = aria-rowcount − 表頭一列
  const rcEl = t.matches('[aria-rowcount]') ? t : t.querySelector('[aria-rowcount]')
  const host = t.matches('[data-table-size]') ? t : t.querySelector('[data-table-size]')
  let x = 0
  if (host) { const p = document.createElement('div'); p.style.cssText = `position:absolute;visibility:hidden;height:var(--table-standard-row, var(--table-row-${host.getAttribute('data-table-size')}))`; host.appendChild(p); x = p.getBoundingClientRect().height; p.remove() }
  const hs = rows.map((r) => r.h)
  return {
    htmlDensity, regionDensity, ordinal: k + 1, scrollTop: Math.round(sc.scrollTop), total: rcEl ? Number(rcEl.getAttribute('aria-rowcount')) - 1 : -1, mounted: rows.length,
    x: r2(x), tall: hs.length && x > 0 ? r2(Math.max(...hs) - x) : 0, pairs,
    top: topRow ? { i: topRow.i, hidden: r2(cb.top - topRow.top), h: r2(topRow.h) } : null,
    heights: Object.fromEntries(rows.map((r) => [r.i, r2(r.h)])),
  }
}

/** 把頁上第一張虛擬捲動的表的表身捲到 y;回捲完的 scrollTop(找不到回 null) */
const scrollHugInPage = (y) => {
  const t = [...document.querySelectorAll('[data-data-table-outer]')].find((o) => !o.parentElement?.closest('[data-data-table-outer]') && o.querySelector('[role="row"][data-index]'))
  const c0 = t?.querySelector('[data-datatable-panel="center"]')
  const c = c0?.closest('[data-datatable-hscroll]') ?? c0 // 2026-12-13 BL-011 第 2 步:捲動盒
  if (!c) return null
  c.scrollTop = y
  return c.scrollTop
}

/** 整頁切密度;readNow = 同一個 evaluate 裡立刻強迫排版(讓瀏覽器的尺寸觀察先到)。回寫完讀回的值。 */
const switchDensityInPage = ({ to, readNow }) => {
  document.documentElement.setAttribute('data-density', to)
  if (readNow) { void document.body.offsetHeight; for (const c of document.querySelectorAll('[data-datatable-panel="center"]')) void c.getBoundingClientRect() }
  return document.documentElement.getAttribute('data-density')
}

/**
 * 同任務程式捲動再切密度(BL-181 規格核對 M2):同一個任務裡先讀一次(= 最後一次 scroll 事件當下)、把表身程式捲 by px、當場再讀一次
 * (切之前的讀數)、緊接著 setAttribute 切整頁密度。讀數函式 = 載入後裝在 window.__hugProbe 的 hugProbeInPage 原文(同一支,不另寫)。
 * 回 { event, pre, wrote } 或 { err }。
 */
const progScrollThenSwitchInPage = ({ by, to }) => {
  const probe = window.__hugProbe
  if (typeof probe !== 'function') return { err: '頁上沒有讀數函式(window.__hugProbe 沒裝上)' }
  const t = [...document.querySelectorAll('[data-data-table-outer]')].find((o) => !o.parentElement?.closest('[data-data-table-outer]') && o.querySelector('[role="row"][data-index]'))
  const c0 = t?.querySelector('[data-datatable-panel="center"]')
  const c = c0?.closest('[data-datatable-hscroll]') ?? c0 // 2026-12-13 BL-011 第 2 步:捲動盒
  if (!c) return { err: '找不到表身中央區([data-datatable-panel="center"])' }
  const event = probe()
  c.scrollTop = c.scrollTop + by
  const pre = probe()
  document.documentElement.setAttribute('data-density', to)
  return { event, pre, wrote: document.documentElement.getAttribute('data-density') }
}

/** 外層由 React 改密度:經第一行夾具的 __tblPatch 改外層 data-density(與表格的列同一次 React 重畫)。回 false = 夾具沒有 __tblPatch */
const patchDensityInPage = (to) => {
  if (typeof window.__tblPatch !== 'function') return false
  window.__tblPatch({ density: to })
  return true
}

/** waitForFunction 用:頁上第一張虛擬捲動的表的標準列高跟切之前不同(密度的 CSS 已經生效) */
const standardRowChangedInPage = (prevX) => {
  const t = [...document.querySelectorAll('[data-data-table-outer]')].find((o) => !o.parentElement?.closest('[data-data-table-outer]') && o.querySelector('[role="row"][data-index]'))
  const host = t && (t.matches('[data-table-size]') ? t : t.querySelector('[data-table-size]'))
  if (!host) return false
  const p = document.createElement('div'); p.style.cssText = `position:absolute;visibility:hidden;height:var(--table-standard-row, var(--table-row-${host.getAttribute('data-table-size')}))`
  host.appendChild(p); const x = Math.round(p.getBoundingClientRect().height * 100) / 100; p.remove()
  return x > 0 && x !== prevX
}

// ── 量測 ────────────────────────────────────────────────────────────────────────────────────────────────

const firstLine = (error) => String(error?.message ?? error).split('\n')[0]
const isTimeout = (error) => error?.name === 'TimeoutError'

/** 寫完屬性之後等三件事(檔頭「綠」)。回 null = 都到了;回字串 = 等不到哪一件(儀器失效)。逾時以外的錯往外丟。 */
async function waitForNewLayout(page, preH) {
  const arg = { rowSel: ROW, preH, minRows: ROW_ESTIMATE_MIN_RENDERED_ROWS }
  const seconds = ROW_ESTIMATE_WAIT_CAP_MS / 1000
  try { await page.waitForFunction(rowsResizedInPage, arg, { timeout: ROW_ESTIMATE_WAIT_CAP_MS }) } catch (error) {
    if (!isTimeout(error)) throw error
    return `寫完屬性 ${seconds} 秒內,畫出來的列沒有都變成新的同一個高(動手前 ${preH})—— 這一區的密度沒有生效;那是 CSS 那一面,不是本閘量的列高估計`
  }
  try { await page.waitForFunction(rowsContiguousInPage, arg, { timeout: ROW_ESTIMATE_WAIT_CAP_MS }) } catch (error) {
    if (!isTimeout(error)) throw error
    return `列變高之後 ${seconds} 秒內沒有一列接一列(虛擬化器沒有照新的量測重排)`
  }
  const settled = await settleAfterInteraction(page, { frames: ROW_ESTIMATE_SETTLE_FRAMES })
  return settled.ok ? null : `版面等不到連續 ${ROW_ESTIMATE_SETTLE_FRAMES} 格靜止`
}

async function measureTrip(page, url, spec, notFound) {
  const trip = { cell: spec.cell }
  try {
    await openStory(page, url, { waitFor: ROW, settleFrames: ROW_ESTIMATE_SETTLE_FRAMES, label: STORY, notFound })
    trip.pre = await page.evaluate(probeInPage, { rowSel: ROW, regionSel: REGION })
    if (spec.scrolled) {
      // S:先在頂端確認舞台(同其他格),再捲到中段、等列重新排好與版面靜止,動手前的讀數改用中段那一次
      if (readingProblem(trip.pre) ?? stageProblem(trip.pre)) return trip
      const at = await page.evaluate(scrollToMiddleInPage, { rowSel: ROW })
      if (!(at > 0)) { trip.err = `捲到中段失敗(捲完 scrollTop = ${at})`; return trip }
      try { await page.waitForFunction(rowsContiguousInPage, { rowSel: ROW, minRows: ROW_ESTIMATE_MIN_RENDERED_ROWS }, { timeout: ROW_ESTIMATE_WAIT_CAP_MS }) } catch (error) {
        if (!isTimeout(error)) throw error
        trip.err = '捲到中段之後列沒有一列接一列'; return trip
      }
      const settled = await settleAfterInteraction(page, { frames: ROW_ESTIMATE_SETTLE_FRAMES })
      if (!settled.ok) { trip.err = `捲到中段之後版面等不到連續 ${ROW_ESTIMATE_SETTLE_FRAMES} 格靜止`; return trip }
      trip.pre = await page.evaluate(probeInPage, { rowSel: ROW, regionSel: REGION })
    }
    if (readingProblem(trip.pre, spec) ?? stageProblem(trip.pre)) return trip // 舞台不對就不動手;原因由 judge 用同一支判定說
    const wrote = await page.evaluate(writeAttributeInPage, { target: spec.target, name: spec.name, value: spec.value })
    if (wrote !== spec.value) { trip.err = `在 ${spec.target} 寫 ${spec.name}="${spec.value}" 之後讀回 ${JSON.stringify(wrote)}`; return trip }
    const waited = await waitForNewLayout(page, trip.pre.heights[0])
    trip.sab = await page.evaluate(() => window.__rowEstimateSabotage ?? null)
    if (waited) { trip.err = waited; return trip }
    trip.post = await page.evaluate(probeInPage, { rowSel: ROW, regionSel: REGION })
  } catch (error) {
    trip.err = error instanceof StoryRenderInstrumentError ? `story 開不起來 —— ${error.detail}` : `量測中斷 —— ${firstLine(error)}`
  }
  return trip
}

/** 跟內容長那幾趟的一趟(檔頭「跟內容長的虛擬表」那段的步驟)。 */
async function measureHugTrip(page, origin, spec, notFound) {
  const trip = { id: spec.id, cell: spec.cell }
  const table = HUG_TABLES[spec.cell]
  // 外層由 React 改密度的那幾趟:夾具設定帶 density = from(外層一開始就帶屬性),整頁也是 from
  const cfg = table.cfg && spec.react ? { ...table.cfg, density: spec.from } : table.cfg
  const url = `${origin}/iframe.html?id=${encodeURIComponent(table.story)}&viewMode=story${cfg ? `&tblcfg=${encodeURIComponent(JSON.stringify(cfg))}` : ''}&globals=${encodeURIComponent(`theme:light;density:${spec.from}`)}`
  const seconds = ROW_ESTIMATE_WAIT_CAP_MS / 1000
  try {
    await openStory(page, url, { waitFor: HUG_ROW, settleFrames: HUG_SETTLE_FRAMES, label: table.story, notFound })
    const at = await page.evaluate(scrollHugInPage, HUG_SCROLL_TOP_PX)
    if (!(at > 0)) { trip.err = `把表身捲到 ${HUG_SCROLL_TOP_PX} 失敗(捲完 scrollTop = ${at})`; return trip }
    const s1 = await settleAfterInteraction(page, { frames: HUG_SETTLE_FRAMES })
    if (!s1.ok) { trip.err = `捲動之後版面等不到連續 ${HUG_SETTLE_FRAMES} 格靜止`; return trip }
    trip.pre = await page.evaluate(hugProbeInPage)
    if (hugReadingProblem(trip.pre)) return trip // 原因由 judgeHug 用同一支判定說
    if (spec.progScroll) {
      await page.evaluate(`window.__hugProbe = ${hugProbeInPage.toString()}`)
      const r = await page.evaluate(progScrollThenSwitchInPage, { by: HUG_PROG_SCROLL_PX, to: spec.to })
      if (r.err) { trip.err = r.err; return trip }
      trip.event = r.event
      trip.pre = r.pre
      if (hugReadingProblem(trip.pre)) return trip
      if (r.wrote !== spec.to) { trip.err = `在 html 寫 data-density="${spec.to}" 之後讀回 ${JSON.stringify(r.wrote)}`; return trip }
    } else if (spec.react) {
      if (!(await page.evaluate(patchDensityInPage, spec.to))) { trip.err = '夾具沒有 __tblPatch(外層由 React 改密度那條路量不到)'; return trip }
      try { await page.waitForFunction((to) => document.querySelector('[data-first-line-fixture]')?.getAttribute('data-density') === to, spec.to, { timeout: ROW_ESTIMATE_WAIT_CAP_MS }) } catch (error) {
        if (!isTimeout(error)) throw error
        trip.err = `__tblPatch({ density: "${spec.to}" }) 之後 ${seconds} 秒內夾具外層的 data-density 沒有變`; return trip
      }
    } else {
      const wrote = await page.evaluate(switchDensityInPage, { to: spec.to, readNow: spec.readNow })
      if (wrote !== spec.to) { trip.err = `在 html 寫 data-density="${spec.to}" 之後讀回 ${JSON.stringify(wrote)}`; return trip }
    }
    try { await page.waitForFunction(standardRowChangedInPage, trip.pre.x, { timeout: ROW_ESTIMATE_WAIT_CAP_MS }) } catch (error) {
      if (!isTimeout(error)) throw error
      trip.err = `切密度之後 ${seconds} 秒內標準列高沒有變(切之前 ${trip.pre.x})—— 密度的 CSS 沒有生效`; return trip
    }
    const s2 = await settleAfterInteraction(page, { frames: HUG_SETTLE_FRAMES })
    if (!s2.ok) { trip.err = `切密度之後版面等不到連續 ${HUG_SETTLE_FRAMES} 格靜止`; return trip }
    trip.sab = await page.evaluate(() => window.__rowEstimateScrollBlock ?? (window.__rowEstimateAnchorOn ? { mode: 'a', anchor: getComputedStyle([...document.querySelectorAll('[data-datatable-hscroll]')].find((c) => c.querySelector('[role="row"][data-index]')) ?? document.body).overflowAnchor } : null))
    trip.post = await page.evaluate(hugProbeInPage)
  } catch (error) {
    trip.err = error instanceof StoryRenderInstrumentError ? `story 開不起來 —— ${error.detail}` : `量測中斷 —— ${firstLine(error)}`
  }
  return trip
}

/**
 * 起伺服器 + 瀏覽器,C / D / E / S 各載入一次(cells),跟內容長那幾趟各載入一次(hug);
 * sabotage = 'x' | 'y' | 'z' | 'a' 時先裝破法(一種破法一個瀏覽器:init script 要在載入前裝)。回 { trips, hugTrips }。
 */
async function measure({ sabotage = null, cells = true, hug = true } = {}) {
  const server = await startA11yStaticServer({ rootDirectory: STATIC, defaultFile: 'iframe.html' })
  const browser = await launchBrowserOrSkip({}, { cleanup: () => server.stop() })
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
    if (sabotage === 'z') await page.addInitScript(blockSyntheticScrollInPage)
    else if (sabotage === 'a') await page.addInitScript(browserAnchorOnInPage)
    else if (sabotage) await page.addInitScript(sabotageInPage, sabotage)
    const url = `${server.origin}/iframe.html?id=${encodeURIComponent(STORY)}&viewMode=story&globals=${encodeURIComponent('theme:light;density:md')}`
    const trips = []
    if (cells) for (const spec of CELLS) trips.push(await measureTrip(page, url, spec, server.notFound))
    const hugTrips = []
    if (hug) for (const spec of HUG_TRIPS) hugTrips.push(await measureHugTrip(page, server.origin, spec, server.notFound))
    return { trips, hugTrips }
  } finally { await closeBrowserBetweenRounds(browser); await server.stop() }
}

// ── 輸出 ────────────────────────────────────────────────────────────────────────────────────────────────

const describeReading = (r) => (!r ? '(沒有讀數)' : r.err ? `(${r.err})` : `總高 ${r.total} / 列高 ${(r.heights ?? []).join('、')} / 畫出 ${r.rendered} 列 / 列數 ${r.n}`)
const describeTrip = (t) => `  ${t.cell} 這一趟:動手前 ${describeReading(t.pre)}${t.post ? ` → 動手後 ${describeReading(t.post)}` : ''}${t.err ? ` —— ${t.err}` : ''}`

/** 主跑的逐格輸出(每格一行;紅與沒量到印原因)。 */
function report(trips, { findings, status }) {
  for (const t of trips) console.log(describeTrip(t))
  const measured = (cell) => trips.find((t) => t.cell === cell)
  for (const cell of CELL_ORDER) {
    const mine = findings.filter((f) => f.cell === cell)
    for (const f of mine) console.log(f.kind === 'red' ? `✗ ${f.text}` : `✗ ${INSTRUMENT_FAIL_MARKER} ${f.text}`)
    if (status[cell] === 'green') {
      if (cell === 'M') console.log(`✓ [M] ${M_WHAT}:${CELLS.length} 趟動手前的捲動總高都 = 列數 × 列高(${CELLS.map((c) => measured(c.cell).pre.total).join(' / ')})`)
      else { const t = measured(cell); console.log(`✓ [${cell}] ${CELLS.find((c) => c.cell === cell).what}:捲動總高 ${t.pre.total} → ${t.post.total}(= ${t.post.n} 列 × ${t.post.heights[0]})${cell === 'S' ? `;視窗頂端前後都是第 ${t.post.topIndex} 列` : ''}`) }
    } else if (status[cell] === 'unjudged') {
      console.log(`– [${cell}] 沒有判(${cell === 'M' ? '有一趟動手前就沒量到' : '這一趟的基準 M 就不對'})`)
    }
  }
}

const describeHugReading = (r) => (!r ? '(沒有讀數)' : r.err ? `(${r.err})` : `頂端列 ${r.top?.i}(列頂在視窗頂上方 ${r.top?.hidden}px、列高 ${r.top?.h})scrollTop ${r.scrollTop} / 標準列高 ${r.x} / 掛上 ${r.mounted} / ${r.total} 列 / 第 ${r.ordinal} 張表`)

/** 跟內容長那幾趟的逐趟輸出(每趟一行讀數 + 一行判定)。 */
function reportHug(hugTrips, { findings, status }) {
  for (const t of hugTrips) console.log(`  ${t.id}:切之前 ${describeHugReading(t.pre)}${t.post ? ` → 切之後 ${describeHugReading(t.post)}` : ''}${t.err ? ` —— ${t.err}` : ''}`)
  for (const id of HUG_IDS) {
    for (const f of findings.filter((x) => x.id === id)) console.log(f.kind === 'red' ? `✗ ${f.text}` : `✗ ${INSTRUMENT_FAIL_MARKER} ${f.text}`)
    if (status[id] === 'green') { const t = hugTrips.find((x) => x.id === id); console.log(`✓ [${id}] 頂端仍是列 ${t.post.top.i},列內位置 ${t.pre.top.hidden}px / ${t.pre.top.h} → ${t.post.top.hidden}px / ${t.post.top.h},相鄰列不重疊`) }
  }
}

/** 原始碼規則式(讀這次 checkout 的 data-table.tsx)。回 { problem } 或 { err }(讀不到檔)。 */
function checkoutSourceRule() {
  let source
  try { source = readFileSync(path.join(REPO, PRODUCT_SOURCE), 'utf8') } catch (error) { return { err: `讀不到 ${PRODUCT_SOURCE}(${firstLine(error)})` } }
  return { source, problem: sourceRuleProblem(source) }
}

// ── --selftest ─────────────────────────────────────────────────────────────────────────────────────────

/** 不准出現在 --selftest 成功輸出裡的機讀標記(lib/gate-selftest-meta.mjs 看到就把這次自測讀成儀器失效 / 起不了瀏覽器 / 缺建置) */
const MACHINE_MARKERS = [INSTRUMENT_FAIL_MARKER, BROWSER_REQUIRED_MARKER, MISSING_BUILD_MARKER, STALE_BUILD_MARKER, SKIPPED_ENV_MARKER, 'storybook-static missing']
/** --selftest 的成功行一律經這裡:混進任何機讀標記就丟例外(寫錯當場現形,不用等夜間 lane 把綠的自測讀成紅)。 */
function say(line) {
  const index = MACHINE_MARKERS.findIndex((marker) => line.includes(marker))
  if (index >= 0) throw new Error(`selftest 的成功行混進了機讀標記(MACHINE_MARKERS 第 ${index + 1} 個)—— 故意造出來的失敗只拿來比對,不原樣印`)
  console.log(line)
}

/** (a) 判定表:不開瀏覽器,餵合成讀數。回不符的清單。 */
function selftestTable() {
  const problems = []
  const expect = (ok, message) => { if (!ok) problems.push(message) }
  const reading = (over = {}) => ({
    n: 10000, total: 400000, rendered: 18, heights: [40], contiguous: true, scrollTop: 0, sameParent: true,
    htmlDensity: 'md', htmlUiSize: null, regionExists: true, regionContainsTable: true, regionDensity: null, regionUiSize: null, ...over,
  })
  // S 那一格的讀數在中段:動手前 scrollTop 200000(第 5000 列 × 40)、動手後 240000(× 48),視窗頂端前後都是第 5000 列
  const midPre = { scrollTop: 200000, topIndex: 5000 }
  const midPost = { scrollTop: 240000, topIndex: 5000 }
  const after = (cell, over = {}) => reading({ total: 480000, rendered: 16, heights: [48], ...CELLS.find((c) => c.cell === cell).scene, ...(cell === 'S' ? midPost : {}), ...over })
  const trip = (cell, over = {}) => ({ cell, pre: reading(cell === 'S' ? midPre : {}), post: after(cell), ...over })
  const trips = (overByCell = {}) => CELLS.map(({ cell }) => trip(cell, overByCell[cell]))
  const GREEN = { M: 'green', C: 'green', D: 'green', E: 'green', S: 'green' }
  let rows = 0
  const check = (name, input, wantStatus, extra = () => true) => {
    rows += 1
    const verdict = judge(input)
    expect(sameStatus(verdict.status, wantStatus) && extra(verdict), `判定表「${name}」:應 ${showStatus(wantStatus)},實得 ${showStatus(verdict.status)}(${verdict.findings.map((f) => `${f.kind}@${f.cell}`).join('、') || '沒有訊息'})`)
  }
  const onlyRed = (cell) => (v) => v.findings.length === 1 && v.findings[0].kind === 'red' && v.findings[0].cell === cell
  const noRed = (v) => !v.findings.some((f) => f.kind === 'red')

  check('現況的形狀', trips(), GREEN, (v) => v.findings.length === 0)
  // 每一格各自「總高停在 400,144」→ 只紅那一格,訊息帶量到的與應該的數字
  for (const cell of ['C', 'D', 'E']) {
    check(`${cell} 的總高停在 400144`, trips({ [cell]: { post: after(cell, { total: 400144 }) } }), { ...GREEN, [cell]: 'red' },
      (v) => onlyRed(cell)(v) && v.findings[0].text.includes('400144') && v.findings[0].text.includes('480000') && v.findings[0].text.startsWith(`[${cell}]`))
  }
  // 容許差的邊界:差 1 綠、差 2 紅(兩個方向)
  check('C 多 1px', trips({ C: { post: after('C', { total: 480001 }) } }), GREEN)
  check('C 多 2px', trips({ C: { post: after('C', { total: 480002 }) } }), { ...GREEN, C: 'red' }, onlyRed('C'))
  check('C 少 2px', trips({ C: { post: after('C', { total: 479998 }) } }), { ...GREEN, C: 'red' }, onlyRed('C'))
  // M:掛載後就不對(估 36、列高 40)→ 只紅 M,那一趟的格不往下判(不是綠也不是紅)
  check('C 那一趟動手前總高 360000', trips({ C: { pre: reading({ total: 360000 }) } }), { M: 'red', C: 'unjudged', D: 'green', E: 'green', S: 'green' },
    (v) => onlyRed('M')(v) && v.findings[0].text.startsWith('[M]') && v.findings[0].text.includes('360000') && v.findings[0].text.includes('400000'))
  check('三趟動手前都不對', trips({ C: { pre: reading({ total: 360000 }) }, D: { pre: reading({ total: 360000 }) }, E: { pre: reading({ total: 360000 }) } }),
    { M: 'red', C: 'unjudged', D: 'unjudged', E: 'unjudged', S: 'green' }, (v) => v.findings.length === 3 && v.findings.every((f) => f.kind === 'red' && f.cell === 'M'))
  // 量不到:每一種各一筆,都落在 D 那一趟 —— D = 沒量到(不是紅也不是綠),C / E 照綠,沒有任何一筆紅
  const dPre = (over) => ({ D: { pre: reading(over) } })
  const dPost = (over) => ({ D: { post: after('D', over) } })
  const beforeActing = { M: 'unjudged', C: 'green', D: 'instrument', E: 'green', S: 'green' } // 動手前就量不到:那一趟的 M 也沒判
  const afterActing = { ...GREEN, D: 'instrument' }
  for (const [name, input, want] of [
    ['量測中斷', { D: { err: '量測中斷 —— 假的' } }, beforeActing],
    ['找不到虛擬列', { D: { pre: { ...reading(), err: '找不到虛擬列' } } }, beforeActing],
    ['畫出來的列只有 2 列', dPre({ rendered: 2 }), beforeActing],
    ['列的父元素不是同一個', dPre({ sameParent: false }), beforeActing],
    ['列數讀不到', dPre({ n: null }), beforeActing],
    ['列數太少(100 列、畫出 18 列)', dPre({ n: 100, total: 4000 }), beforeActing],
    ['列高兩種', dPre({ heights: [40, 44] }), beforeActing],
    ['列高不是整數', dPre({ heights: [40.5], total: 405000 }), beforeActing],
    ['列疊在一起', dPre({ contiguous: false }), beforeActing],
    ['找不到捲動容器', dPre({ scrollTop: null }), beforeActing],
    ['動手前捲動位置不是 0', dPre({ scrollTop: 200000 }), beforeActing],
    ['整頁密度不是 md', dPre({ htmlDensity: 'lg' }), beforeActing],
    ['html 帶了 data-ui-size', dPre({ htmlUiSize: 'lg' }), beforeActing],
    ['找不到 #storybook-root', dPre({ regionExists: false, regionContainsTable: false }), beforeActing],
    ['#storybook-root 沒有包著表格', dPre({ regionContainsTable: false }), beforeActing],
    ['區塊動手前就帶 data-density', dPre({ regionDensity: 'lg' }), beforeActing],
    ['區塊動手前就帶 data-ui-size', dPre({ regionUiSize: 'lg' }), beforeActing],
    ['動手後沒有讀數', { D: { post: undefined } }, afterActing],
    ['動手後列數變了', dPost({ n: 9999, total: 9999 * 48 }), afterActing],
    ['動手後列高沒變', { D: { post: reading({ regionDensity: 'lg' }) } }, afterActing],
    ['動手後列高兩種', dPost({ heights: [40, 48] }), afterActing],
    ['動手後列疊在一起', dPost({ contiguous: false }), afterActing],
    ['動手後屬性被洗掉(量到的不是這一格要的情境)', dPost({ regionDensity: null }), afterActing],
    // D 這一格從頂端量:動手後捲動位置不是 0 = 量的不是這一格的情境(捲到中段才換密度是 S 那一格)
    ['動手後捲動位置不是 0、總高 440080', dPost({ total: 440080, scrollTop: 104 }), afterActing],
    // S 那一格的量不到:沒捲離頂端、讀不到視窗頂端那一列
    ['S 動手前沒捲離頂端', { S: { pre: reading({ topIndex: 0 }) } }, { ...beforeActing, D: 'green', S: 'instrument' }],
    ['S 讀不到視窗頂端那一列', { S: { pre: reading({ scrollTop: 200000, topIndex: null }) } }, { ...beforeActing, D: 'green', S: 'instrument' }],
  ]) check(`量不到:${name}`, trips(input), want, noRed)
  // S:修前實量(總高 440,080)紅、畫面跳到別的列紅 —— 各自只紅 S
  check('S 總高停在 440080(修前 6030e219 實量)', trips({ S: { post: after('S', { total: 440080 }) } }), { ...GREEN, S: 'red' },
    (v) => onlyRed('S')(v) && v.findings[0].text.includes('440080') && v.findings[0].text.includes('480000'))
  check('S 換密度後視窗頂端變成別的列(沒換算捲動位置)', trips({ S: { post: after('S', { scrollTop: 200000, topIndex: 4166 }) } }), { ...GREEN, S: 'red' },
    (v) => onlyRed('S')(v) && v.findings[0].text.includes('第 5000 列') && v.findings[0].text.includes('第 4166 列'))
  // 少一趟 / 多一趟 / 一趟都沒有 → 那一格沒量到(0 趟不得被讀成通過)
  check('一趟都沒有', [], { M: 'unjudged', C: 'instrument', D: 'instrument', E: 'instrument', S: 'instrument' }, noRed)
  check('少了 E 那一趟', trips().filter((t) => t.cell !== 'E'), { M: 'unjudged', C: 'green', D: 'green', E: 'instrument', S: 'green' }, noRed)
  check('C 量了兩趟', [...trips(), trip('C')], { M: 'unjudged', C: 'instrument', D: 'green', E: 'green', S: 'green' }, noRed)

  // 靜態地板:範例自己傳了 estimateRowHeight
  const story = (body) => `export const NestedRows: Story = {}\n\nexport const VirtualScroll: Story = {\n  render: () => (\n    <DataTable columns={columns} data={largeData} maxHeight={500} overscan={10}${body} />\n  ),\n}\n\nexport const WithBulkActions: Story = { args: { estimateRowHeight: 36 } }\n`
  expect(storyPassesOwnEstimate(story('')).passes === false, '靜態地板:範例沒傳 estimateRowHeight 應放行(下一則 story 傳了不算)')
  expect(storyPassesOwnEstimate(story(' estimateRowHeight={36}')).passes === true, '靜態地板:範例傳了 estimateRowHeight={36} 應攔下')
  expect(typeof storyPassesOwnEstimate('export const Other: Story = {}\n').err === 'string', '靜態地板:找不到範例應回 err')
  rows += 3

  // 破法有沒有打到
  const sab = (mode, dropped, observers = 1) => CELLS.map(({ cell }) => ({ cell, sab: { mode, observers, dropped: dropped[cell] ?? 0 } }))
  expect(sabotageProblem('x', sab('x', { C: 1 })) === null, '破法 X:標記到 1 個觀察器、C 丟掉 1 筆 應成立')
  expect(sabotageProblem('y', sab('y', { D: 1 })) === null, '破法 Y:標記到 1 個觀察器、D 丟掉 1 筆 應成立')
  expect(typeof sabotageProblem('x', sab('x', { C: 1 }, 0)) === 'string', '破法 X:標記到 0 個觀察器 應不成立')
  expect(typeof sabotageProblem('x', sab('x', { D: 1 })) === 'string', '破法 X:C 那一趟丟掉 0 筆 應不成立(丟在別趟不算)')
  expect(typeof sabotageProblem('y', sab('x', { D: 1 })) === 'string', '破法 Y:頁面上裝的是 X 應不成立')
  expect(typeof sabotageProblem('y', CELLS.map(({ cell }) => ({ cell, sab: null }))) === 'string', '破法 Y:讀不到破法狀態 應不成立')
  rows += 6

  // 跟內容長那幾趟(judgeHug):現況形狀綠;頂端列換了 / 列內位置差 3px / 相鄰列重疊各只紅那一趟;差 2px 綠;量不到的每一種各一筆
  const hugRead = (over = {}) => ({ htmlDensity: 'md', ordinal: 1, scrollTop: 990, total: 60, mounted: 27, x: 40, tall: 51, pairs: [], top: { i: 18, hidden: 0, h: 83 }, heights: { 18: 83, 19: 41 }, ...over })
  const hugTrip = (spec, over = {}) => ({
    id: spec.id, cell: spec.cell,
    pre: hugRead({ htmlDensity: spec.from, regionDensity: spec.react ? spec.from : null, top: { i: 15, hidden: 45, h: 91 }, heights: { 15: 91 }, x: spec.from === 'md' ? 40 : 48 }),
    post: hugRead({ htmlDensity: spec.react ? spec.from : spec.to, regionDensity: spec.react ? spec.to : null, top: { i: 15, hidden: Math.round((45 / 91) * 83 * 100) / 100, h: 83 }, heights: { 15: 83 }, x: spec.to === 'md' ? 40 : 48 }),
    ...(spec.progScroll ? { event: hugRead({ htmlDensity: spec.from, top: { i: 9, hidden: 10, h: 91 } }) } : {}),
    ...over,
  })
  const hugTrips = (overById = {}) => HUG_TRIPS.map((spec) => hugTrip(spec, overById[spec.id]))
  const HUG_GREEN = Object.fromEntries(HUG_IDS.map((id) => [id, 'green']))
  const first = HUG_TRIPS[0]
  const postOf = (over) => ({ post: hugRead({ htmlDensity: first.to, heights: { 15: 83 }, x: first.to === 'md' ? 40 : 48, ...over }) })
  const preOf = (over) => ({ pre: hugRead({ htmlDensity: first.from, top: { i: 15, hidden: 45, h: 91 }, heights: { 15: 91 }, ...over }) })
  const hugCheck = (name, input, want, extra = () => true) => {
    rows += 1
    const v = judgeHug(input)
    expect(sameHugStatus(v.status, want) && extra(v), `判定表(跟內容長)「${name}」:應 ${showHugStatus(want)},實得 ${showHugStatus(v.status)}(${v.findings.map((f) => `${f.kind}@${f.id}`).join('、') || '沒有訊息'})`)
  }
  const onlyHug = (kind) => (v) => v.findings.length === 1 && v.findings[0].kind === kind && v.findings[0].id === first.id
  hugCheck('現況的形狀', hugTrips(), HUG_GREEN, (v) => v.findings.length === 0)
  hugCheck('頂端列 18 → 24(修前 f4ad3f4c 實量)', hugTrips({ [first.id]: postOf({ top: { i: 24, hidden: 0, h: 91 } }) }), { ...HUG_GREEN, [first.id]: 'red' }, (v) => onlyHug('red')(v) && v.findings[0].text.includes('列 15') && v.findings[0].text.includes('列 24'))
  hugCheck('列內位置差 3px', hugTrips({ [first.id]: postOf({ top: { i: 15, hidden: Math.round(((45 / 91) * 83 + 3) * 100) / 100, h: 83 } }) }), { ...HUG_GREEN, [first.id]: 'red' }, onlyHug('red'))
  hugCheck('列內位置差 2px(容許邊界)', hugTrips({ [first.id]: postOf({ top: { i: 15, hidden: Math.round(((45 / 91) * 83 + 2) * 100) / 100, h: 83 } }) }), HUG_GREEN)
  hugCheck('相鄰列重疊', hugTrips({ [first.id]: postOf({ top: { i: 15, hidden: Math.round((45 / 91) * 83 * 100) / 100, h: 83 }, pairs: ['列 15 壓到列 16 8px'] }) }), { ...HUG_GREEN, [first.id]: 'red' }, onlyHug('red'))
  const hugInstrument = { ...HUG_GREEN, [first.id]: 'instrument' }
  for (const [name, over] of [
    ['量測中斷', { err: '量測中斷 —— 假的' }],
    ['切之前讀數帶錯誤', preOf({ err: '找不到虛擬捲動的表' })],
    ['列全部掛上', preOf({ mounted: 60 })],
    ['總列數讀不到', preOf({ total: -1 })],
    ['標準列高讀不到', preOf({ x: 0 })],
    ['讀不到頂端那一列', preOf({ top: null })],
    ['整頁密度沒照網址套上', preOf({ htmlDensity: 'lg' })],
    ['切之前沒捲離頂端', preOf({ scrollTop: 0 })],
    ['沒有高 4px 以上的列', preOf({ tall: 3 })],
    ['切之後沒有讀數', { post: undefined }],
    ['切之後整頁密度不是 to', postOf({ htmlDensity: first.from })],
    ['密度沒有真的變(頂端列同高)', postOf({ heights: { 15: 91 } })],
    ['密度沒有真的變(頂端列沒掛著、標準列高相同)', postOf({ heights: {}, x: 40 })],
  ]) hugCheck(`量不到:${name}`, hugTrips({ [first.id]: over }), hugInstrument, (v) => !v.findings.some((f) => f.kind === 'red'))
  hugCheck('頂端列切完沒掛著、標準列高變了 → 照判(跳到別的列 = 紅)', hugTrips({ [first.id]: postOf({ heights: {}, top: { i: 24, hidden: 0, h: 91 } }) }), { ...HUG_GREEN, [first.id]: 'red' }, onlyHug('red'))
  const prog = HUG_TRIPS.find((s) => s.progScroll)
  const progOnly = (v) => v.findings.length === 1 && v.findings[0].kind === 'instrument' && v.findings[0].id === prog.id
  hugCheck('量不到:程式捲動之後頂端列沒換', hugTrips({ [prog.id]: { event: hugRead({ htmlDensity: prog.from, top: { i: 15, hidden: 0, h: 91 } }) } }), { ...HUG_GREEN, [prog.id]: 'instrument' }, progOnly)
  hugCheck('量不到:程式捲到的位置上沒有掛著列', hugTrips({ [prog.id]: { pre: hugRead({ htmlDensity: prog.from, top: { i: 15, hidden: -40, h: 91 }, heights: { 15: 91 } }) } }), { ...HUG_GREEN, [prog.id]: 'instrument' }, progOnly)
  hugCheck('程式捲動那一趟回到 scroll 事件當下那一列(e765cb7fd 的形狀)= 紅', hugTrips({ [prog.id]: { post: hugRead({ htmlDensity: prog.to, top: { i: 9, hidden: 10, h: 83 }, heights: { 15: 83 }, x: prog.to === 'md' ? 40 : 48 }) } }), { ...HUG_GREEN, [prog.id]: 'red' }, (v) => v.findings.length === 1 && v.findings[0].kind === 'red' && v.findings[0].id === prog.id)
  hugCheck('一趟都沒有', [], Object.fromEntries(HUG_IDS.map((id) => [id, 'instrument'])), (v) => !v.findings.some((f) => f.kind === 'red'))
  hugCheck('同一趟量了兩次', [...hugTrips(), hugTrip(first)], hugInstrument, (v) => !v.findings.some((f) => f.kind === 'red'))

  // 原始碼規則式:這次 checkout 的 data-table.tsx 成立;每個突變各自必須不成立(突變沒命中 = 對照組空轉,也算失敗)
  const rule = checkoutSourceRule()
  if (rule.err) expect(false, `原始碼規則式:${rule.err}`)
  else {
    expect(rule.problem === null, `原始碼規則式:這次 checkout 的 data-table.tsx 應成立,實得「${rule.problem}」`)
    for (const [name, mutate] of SOURCE_MUTANTS) {
      const broken = mutate(rule.source)
      expect(broken !== rule.source && sourceRuleProblem(broken) !== null, `原始碼突變「${name}」:${broken === rule.source ? '替換沒有命中(對照組空轉)' : '規則式仍成立'}`)
    }
  }
  rows += 1 + SOURCE_MUTANTS.length

  // 破法 z 有沒有打到:每一趟都攔到 ≥ 1 筆補發
  const zs = (blocked) => HUG_TRIPS.map((s) => ({ id: s.id, cell: s.cell, sab: { mode: 'z', blocked: blocked(s) } }))
  expect(hugSabotageProblem(zs(() => 1)) === null, '破法 Z:每一趟攔到 1 筆 應成立')
  expect(typeof hugSabotageProblem(zs((s) => (s.cell === 'S-hug' ? 0 : 1))) === 'string', '破法 Z:S-hug 那幾趟攔到 0 筆 應不成立')
  expect(typeof hugSabotageProblem(HUG_TRIPS.map((s) => ({ id: s.id, cell: s.cell, sab: null }))) === 'string', '破法 Z:讀不到破法狀態 應不成立')
  rows += 3

  // 破法 a 有沒有打到:每一趟讀回 auto,每種表各至少一趟紅
  const as = (anchor) => HUG_TRIPS.map((s) => ({ id: s.id, cell: s.cell, sab: { mode: 'a', anchor } }))
  const redExcept = (cell) => Object.fromEntries(HUG_TRIPS.map((s) => [s.id, s.cell === cell ? 'green' : 'red']))
  expect(anchorSabotageProblem(as('auto'), redExcept(null)) === null, '破法 A:讀回 auto、每種表都紅 應成立')
  expect(typeof anchorSabotageProblem(as('none'), redExcept(null)) === 'string', '破法 A:讀回 none(破法沒裝上)應不成立')
  expect(typeof anchorSabotageProblem(as('auto'), redExcept('S-fix')) === 'string', '破法 A:S-fix 一趟都沒紅 應不成立')
  rows += 3

  // 成功行的守門
  let threw = false
  const realLog = console.log
  console.log = () => {}
  try { say(`假的成功行 ${INSTRUMENT_FAIL_MARKER}`) } catch { threw = true } finally { console.log = realLog }
  expect(threw, 'say():成功行混進機讀標記應丟例外')
  rows += 1
  return { problems, rows }
}

/**
 * (c) 假建置:只有「無預覽」頁的 iframe.html → 主跑必須以儀器失效的標記與 exit 2 結束。回不符的原因或 null。
 * 子行程**經符號連結**叫自己(lib/direct-run.mjs runViaSymlink):同一格順便證明「是不是被直接執行」比的是真實路徑 ——
 * 只比字串的寫法經連結叫會什麼都不跑、exit 0,這一格就紅。
 */
function fakeBuildProblem() {
  const dir = mkdtempSync(path.join(tmpdir(), 'row-estimate-fake-build-'))
  try {
    writeFileSync(path.join(dir, 'iframe.html'), '<!doctype html><html><head><meta charset="utf-8"><title>fake build</title></head><body class="sb-show-nopreview"></body></html>\n')
    const run = runViaSymlink(import.meta.url, [`--static=${dir}`], { timeoutMs: 180000 })
    if (!run.made) return `假建置:經符號連結叫主跑的對照組沒有跑成(${run.why})`
    if (!run.naiveSkips || !run.helperRuns) return `假建置:連結路徑的判定不符(只比字串會判成被 import:${run.naiveSkips};isDirectRun:${run.helperRuns})—— 對照組不成立`
    const marked = run.text.includes(INSTRUMENT_FAIL_MARKER)
    const silent = run.status === 0 && !run.text.trim()
    return run.status === 2 && marked ? null : `假建置(只有「無預覽」頁、經符號連結叫)下主跑應以儀器失效的標記與結束碼 2 結束,實得結束碼 ${run.status}、${marked ? '有' : '沒有'}標記${silent ? ' —— 什麼都沒跑(「是不是被直接執行」是不是又只比字串?)' : ''}`
  } finally { rmSync(dir, { recursive: true, force: true }) }
}

/** 靜態地板(讀這次 checkout 的範例原始碼)。回 null = 過;回字串 = 儀器失效的原因。 */
function staticFloorProblem() {
  let source
  try { source = readFileSync(path.join(REPO, STORY_SOURCE), 'utf8') } catch (error) { return `讀不到 ${STORY_SOURCE}(${firstLine(error)})` }
  const floor = storyPassesOwnEstimate(source)
  if (floor.err) return floor.err
  return floor.passes ? `${STORY_SOURCE} 的 ${STORY_EXPORT} 自己傳了 estimateRowHeight —— 產品就不讀列高 token 了,這則量不到「估計值跟著密度」;把範例改回不傳,或換一則` : null
}

const instrumentExit = (lines) => {
  for (const line of lines) console.error(`✗ ${INSTRUMENT_FAIL_MARKER} ${line}`)
  console.error(`\n✗ data-table-row-estimate-density:${INSTRUMENT_FAIL_MARKER} —— 有東西沒有真的量到(見上),不當成通過,也不指控產品`)
  return 2
}

async function selftest() {
  const failures = []
  // (a) 判定表
  const table = selftestTable()
  if (table.problems.length) {
    for (const problem of table.problems) console.error(`✗ selftest:${problem}`)
    console.error('❌ data-table-row-estimate-density selftest FAIL(判定表就不對,後面的真建置對照不跑)')
    return 1
  }
  say(`✓ 判定表 ${table.rows} 筆:每一格各有該紅 / 該綠 / 量不到,容許差邊界、少一趟、範例自己傳估計值、破法沒打到、成功行守門都如預期`)
  // (a2) 機制層對照:補發 scroll 事件為什麼必要(不開瀏覽器;守 TanStack 的捲動補償機制,升級套件時告訴我們洞還在不在)
  const mech = await tanstackStaleOffsetCheck()
  if (mech.instrument) return instrumentExit([`機制層對照:${mech.instrument}`])
  if (mech.problem) failures.push(`機制層對照:${mech.problem}`)
  else say(`✓ 機制層對照(補發必要):${mech.detail}`)
  // 機制層對照自己的對照:套件載不進來 → 量不到(不得讀成通過)
  const mechBroken = await tanstackStaleOffsetCheck(() => Promise.reject(new Error('假的:套件不存在')))
  if (!mechBroken.instrument) failures.push('機制層對照:套件載不進來時應判成量不到,實得「' + (mechBroken.problem ?? mechBroken.detail) + '」')
  // 2026-12-13:判準兩面對照(假套件包在裝的版本外面,只改「scroll 事件什麼時候讀回」):
  //   「已補洞」= 指令寫完當下就讀回(套件自己不再有窗口)→ 不補發也 = 錨點列 → 必須紅「補發可能不再必要」(絆線);
  //   「補發被吞」= 指令之後的 scroll 事件都不讀(補發形同沒做)→ 補發那一臂也停在換算當下 → 必須紅「修法無效」。
  const fixedPkg = await tanstackStaleOffsetCheck(fakeVirtualCore('read-back-at-once'))
  if (!fixedPkg.problem?.includes('補發可能不再必要')) failures.push(`機制層對照:假的「已補洞」套件應紅(補發可能不再必要),實得「${fixedPkg.problem ?? fixedPkg.detail ?? fixedPkg.instrument}」`)
  const swallowed = await tanstackStaleOffsetCheck(fakeVirtualCore('swallow-read-back'))
  if (!swallowed.problem?.includes('修法對這個版本的套件無效')) failures.push(`機制層對照:假的「補發被吞」套件應紅(修法無效),實得「${swallowed.problem ?? swallowed.detail ?? swallowed.instrument}」`)
  if (fixedPkg.problem?.includes('補發可能不再必要') && swallowed.problem?.includes('修法對這個版本的套件無效')) say('✓ 機制層對照的兩面:假的「已補洞」→ 紅(補發可能不再必要);假的「補發被吞」→ 紅(修法無效)')
  const floor = staticFloorProblem()
  if (floor) return instrumentExit([floor])
  if (!staticArg) requireFreshStorybookBuild(STATIC, SOURCES)

  // (b) 真建置:現況必綠(固定列高五格 + 跟內容長二十趟),再各裝一種破法
  //   x / y 只動「訂了密度屬性的觀察器」,跟內容長那幾趟走整頁 html 的 data-density,不受影響 → 只量固定列高五格;
  //   a 只量跟內容長二十趟:每種表各至少一趟紅(哪幾趟紅不逐一點名:多推多少看表頭長高多少,方向與寫法不同都可能剛好落在容許差裡);
  //   z 只量跟內容長二十趟:不斷言紅綠(理由見 blockSyntheticScrollInPage),只斷言沒有量不到、每一趟都攔到 ≥ 1 筆補發,二十趟結果照印。
  const GREEN = { M: 'green', C: 'green', D: 'green', E: 'green', S: 'green' }
  const HUG_GREEN = Object.fromEntries(HUG_IDS.map((id) => [id, 'green']))
  const runs = [
    [null, '現況(不裝破法)', GREEN, HUG_GREEN],
    ['x', `破法 X(${SABOTAGES.x.what})`, { ...GREEN, C: 'red' }, null],
    ['y', `破法 Y(${SABOTAGES.y.what})`, { ...GREEN, D: 'red' }, null],
    ['z', `破法 Z(${SABOTAGES.z.what};執行期「真的補發了」的證據,不斷言紅)`, null, 'any'],
    ['a', `破法 A(${SABOTAGES.a.what})`, null, 'any'],
  ]
  for (const [mode, name, want, wantHug] of runs) {
    const { trips, hugTrips } = await measure({ sabotage: mode, cells: !!want, hug: !!wantHug })
    const verdict = want ? judge(trips) : { findings: [], status: {} }
    const hugVerdict = wantHug ? judgeHug(hugTrips) : { findings: [], status: {} }
    const unmeasured = [...verdict.findings, ...hugVerdict.findings].filter((f) => f.kind === 'instrument')
    if (unmeasured.length) return instrumentExit([`selftest ${name}:沒量到不能讀成「對照組被抓到」`, ...unmeasured.map((f) => f.text)])
    const hit = mode === 'z' ? hugSabotageProblem(hugTrips) : mode === 'a' ? anchorSabotageProblem(hugTrips, hugVerdict.status) : mode ? sabotageProblem(mode, trips) : null
    const reds = [...verdict.findings, ...hugVerdict.findings].filter((f) => f.kind === 'red').map((f) => f.text)
    const cellsOk = !want || sameStatus(verdict.status, want)
    const hugOk = !wantHug || wantHug === 'any' || sameHugStatus(hugVerdict.status, wantHug)
    if (!cellsOk || !hugOk) {
      failures.push(`${name}:${cellsOk ? '' : `固定列高五格應 ${showStatus(want)},實得 ${showStatus(verdict.status)};`}${hugOk ? '' : `跟內容長二十趟應 ${showHugStatus(wantHug)},實得 ${showHugStatus(hugVerdict.status)}`}${reds.length ? `\n    ${reds.join('\n    ')}` : ''}${mode ? '' : '\n    基準不乾淨,對照組沒有意義'}`)
    } else if (hit) failures.push(`${name}:${hit}`)
    else {
      const how = mode === 'z' ? `;每一趟攔到補發的 scroll 事件:${hugTrips.map((t) => `${t.id} ${t.sab.blocked} 筆`).join('、')}`
        : mode === 'a' ? `;每種表各至少一趟紅(共 ${reds.length} 筆)`
        : mode ? `;標記到 ${trips[0].sab.observers} 個觀察器、${SABOTAGES[mode].red} 那一趟丟掉 ${trips.find((t) => t.cell === SABOTAGES[mode].red).sab.dropped} 筆紀錄` : ''
      say(`✓ ${name}:${want ? showStatus(verdict.status) : '(固定列高五格不受這個破法影響,不重量)'}${wantHug ? `\n    ${showHugStatus(hugVerdict.status)}` : ''}${how}${reds.length ? `\n    ${reds.join('\n    ')}` : ''}`)
    }
  }

  // (c) 假建置:主跑的儀器失效出口
  const fake = fakeBuildProblem()
  if (fake) failures.push(fake)
  else say('✓ 假建置(只有「無預覽」頁、經符號連結叫):主跑以儀器失效的標記與結束碼 2 結束(不是通過,也不是指控產品;經連結叫也真的跑了)')

  if (failures.length) {
    for (const failure of failures) console.error(`✗ selftest:${failure}`)
    console.error('❌ data-table-row-estimate-density selftest FAIL')
    return 1
  }
  say('✅ data-table-row-estimate-density selftest PASS(判定表 + 原始碼規則式七個突變 + 機制層對照(不補發錨點列跑掉、補發留住;兩面假套件各紅)+ 現況五格與跟內容長二十趟綠 + 破法 X 只紅 C、Y 只紅 D、破法 Z 每一趟都攔到補發 + 破法 A 每種表各至少一趟紅 + 假建置走儀器失效出口)')
  return 0
}

async function main() {
  const floor = staticFloorProblem()
  if (floor) return instrumentExit([floor])
  // 原始碼規則式(產品修法的兩處都在;讀這次 checkout,與瀏覽器量的建置無關)
  const rule = checkoutSourceRule()
  if (rule.err) return instrumentExit([rule.err])
  if (!staticArg) requireFreshStorybookBuild(STATIC, SOURCES)
  const { trips, hugTrips } = await measure()
  const verdict = judge(trips)
  const hugVerdict = judgeHug(hugTrips)
  report(trips, verdict)
  console.log('\n--- 跟內容長的虛擬表,捲到中段才切密度(S-hug / S-pin / S-rah / S-eq / S-fix)---')
  reportHug(hugTrips, hugVerdict)
  if (rule.problem) console.log(`✗ [原始碼] ${PRODUCT_SOURCE}:${rule.problem}`)
  else console.log('✓ [原始碼] 密度觀察者在切密度那一刻記錨點;換算只用同一次訊號的錨點,scrollToOffset 之後緊接著補發 scroll 事件')
  if ([...verdict.findings, ...hugVerdict.findings].some((f) => f.kind === 'instrument')) return instrumentExit([])
  if (rule.problem || [...verdict.findings, ...hugVerdict.findings].some((f) => f.kind === 'red')) { console.error('\n❌ data-table-row-estimate-density FAIL'); return 1 }
  console.log('\n✅ data-table-row-estimate-density PASS(大量資料那則掛載後 / 區塊只寫 data-ui-size / 掛載後才在中間層加 data-density / 整頁密度切換 / 捲到中段才換密度:捲動總高 = 列數 × 畫出來的列高;中段那格視窗頂端仍是同一列;跟內容長的三種表兩個方向 + 釘選那格切完立刻讀版面:頂端仍是同一列、露出比例不變、相鄰列不重疊)')
  return 0
}

// 「是不是被直接執行」比真實路徑(lib/direct-run.mjs;本閘先用的寫法,2026-11-14 抽成共用):經符號連結的目錄執行時(/tmp → /private/tmp),
// 只比字串會判成「被 import」→ 什麼都不跑、exit 0(靜默通過)
if (isDirectRun(import.meta.url)) {
  let code
  try {
    code = await (process.argv.includes('--selftest') ? selftest() : main())
  } catch (error) {
    // 量測以外的地方丟出來的儀器失效(例:建置快照不完整)照樣走儀器失效出口;其餘是程式錯,照實往外丟
    if (!(error instanceof StoryRenderInstrumentError) && !String(error?.message ?? '').includes(INSTRUMENT_FAIL_MARKER)) throw error
    console.error(`✗ ${firstLine(error)}`)
    code = 2
  }
  process.exit(code)
}
