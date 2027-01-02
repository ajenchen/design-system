#!/usr/bin/env node
// @implements packages/design-system/src/components/DataTable/data-table.spec.md#六之二、Column 寬度 API 「(1) cell width = column width(跟 padding/state/mode 無關)(2) view↔edit cell width 0 delta (3) view↔edit cell height 0 delta(textarea `field-sizing:content`)(4) Field 填滿 cell 高度(1px 容差於 cell.border-r)(5) No-resize column ≥ meta.width。」
// @implements packages/design-system/src/components/DataTable/data-table.spec.md#六之二、Column 寬度 API 「欄寬與橫捲都跟一開始就那樣的表一樣(閘 I69)」
// @implements packages/design-system/src/components/DataTable/data-table.spec.md#四、行高模式 「**這個前提只對載體成立**(文字 / 數字 / 金額 / 網址(可編輯與唯讀)/ 可開啟詳情的文字(標題欄)/ 多行文字 / `DataTableCellContent`;框只有一份 `nakedCellViewBorderY`(`../Field/field-wrapper.tsx`),唯讀網址與可開啟的文字走 LinkInput 不包外殼那一支,表格裡一樣帶這兩條框 —— 0.1.0-beta.168 BL-755 起;修前那一支只畫裸的字,換行的標題兩行時第一行比同列別格高 1px。**置中的列**沒有第一行要對,換行的可開啟標題在那裡不帶(`data-table.css` `data-link-wrap`),換成兩行的那一列才不會白白高 2px);其餘內容(下拉 / 日期 / 時間 / 人員 / 多人 / 勾選框 / 開關 / 標籤、自訂格、選取格、展開箭頭、列操作鈕)高度各不相同,所以**第一行盒由格子給**(2026-11-28 BL-045):不在編輯的格,內層包裝不撐滿整列、最小高 = `--table-first-line`(一行字 + 2 × `--field-border-width` = 編輯框的第一行;`data-table.css` 註冊成長度、每一格用自己的字級算好)、比它矮的置中、比它高的多行內容從盒頂開始(載體剛好等高,位置不變);選取格的勾選框 / 單選鈕與列操作鈕放進「第一行槽」(高 = 盒高,24px 鈕上下等量溢出、不把列撐高;兩格補資料格同一份字級);巢狀展開箭頭的槽同一個盒;DS 的 Tag 區(單選標籤 / 多選 / 多人)檢視與編輯都只佔一行(`../Field/field-controls.spec.md`「Tag 自己的 y」格內那一條)。」
// @implements packages/design-system/src/components/LinkInput/link-input.spec.md#View 模式幾何（不包 wrapper） 「表格格(`variant="naked"`)裡的這一支也帶上下各一條 `--field-border-width` 的透明框(`nakedCellViewBorderY`,與 Field 檢視外殼同一份;左右不畫),表格的第一行盒公式才成立 —— 換行的標題兩行時第一行跟同列別格同高;置中的列沒有第一行要對,表格把換行標題的這兩條框拿掉(`../DataTable/data-table.spec.md`「四、行高模式」第一行盒那一段;0.1.0-beta.168 BL-755)。」
// @implements packages/design-system/src/components/DataTable/data-table.spec.md#A11y 預設 「聚焦後方向鍵 / PageUp/Down / Home/End / 空白鍵捲動表身、不改選取,步距同瀏覽器原生的量級」
// @implements packages/design-system/src/components/DataTable/data-table.spec.md#A11y 預設 「**從表外按 Tab / Shift+Tab 進來的第一站也同 main**(2026-12-17,【AI 推導,工程修正】):瀏覽器落在捲動盒 DOM 的第一站 / 最後一站,與 main 的那一站不同時元件轉過去 —— 往前進來,表頭與左 lane 都沒有控件的表第一站是捲動區(不是第一列中間的控件;表身不因此橫捲);往回進來,第一站是右 / 中 lane 最後一個控件(不是排在 DOM 最後的捲動區停點)。」
// @implements packages/design-system/src/components/DataTable/data-table.spec.md#A11y 預設 「**滑鼠點唯讀格交給捲動區的焦點不畫框,之後真的按了鍵才畫**(同 main 滑鼠點出來的焦點;停點是程式聚焦,掛 `data-pointer-focus`,`lib/pointer-focus-guard.ts`;閘 I32 步驟 7)。」
// @implements packages/design-system/src/components/DataTable/data-table.spec.md#二、高度模式(有高度約束 vs 無高度約束,決定可用的功能組合) 「載入途中表格與捲動盒每一格都等於父層當時給的高,不一階一階長、不先超出再縮(使用者 2026-05-21 回報(轉述));之後外框變高、變矮(拖面板、拉視窗)同一格畫面就跟上。」
// @implements packages/design-system/src/components/DataTable/data-table.spec.md#Row drag 「拖曳中照常量新掛上的列(只有被拖的那一列不量;2026-12-02 BL-175 撤掉 v3 的「drag 期 freeze `measureElement`」—— commit 7958dc63 原文「to stop transform vs measurement competition」,防的是當時 `useSortable` 套在每一列的 transform,v10 / v15 起列上沒有那個 transform,留著只讓拖曳中才捲進來的列照估計值排、高的列互相壓;【AI 推導,工程修正】;閘 I53)」
// @implements packages/design-system/src/components/DataTable/data-table.spec.md#Row drag 「**拖曳中表身捲到哪裡就停在哪裡**(2026-12-17,【AI 推導,工程修正】:`DndContext` 的 `autoScroll` 關掉 dnd-kit 的版面位移補償 `layoutShiftCompensation` —— 它每次「被拖的節點出現」都把最近的捲動容器捲回那個節點拖起時的畫面位置,虛擬捲動下被拖的列捲出預掛範圍再回到範圍內就會把整個表身拉回去;拖影是 DragOverlay、來源列留在原位,拖起那一刻本來就沒有位移要補;自動捲動見下一條;閘 I53「捲動的位置沒有被拉回去」)」
// @implements packages/design-system/src/components/DataTable/data-table.spec.md#Row drag 「實作問瀏覽器指標底下由上往下是哪些元素(`elementsFromPoint`),略過拖影(`DragOverlay` 的複製品與 dnd-kit 包在外面的定位層),取最上面那個元素所屬、屬於這張表的列(格子裡的表格也開了列拖曳時往上找到外層自己的列)。列界在小數像素時,瀏覽器可能同時命中兩列。先保留最上層的遮擋判斷,只有命中這張表的不同列時,才用兩列當下含 transform 的外框確認指標的縱座標在哪一列(含上緣、不含下緣)。」
// @implements packages/design-system/src/components/DataTable/data-table.spec.md#A11y 預設 「**中央欄的焦點與點擊**：鍵盤移到被釘選欄遮住的控件時，要捲動到看得見該格。滑鼠或觸控按下已露出的部分，從按下到點擊完成都要維持原本的點擊位置，避免控件移開而漏掉點擊。」
// @implements packages/design-system/src/components/DataTable/data-table.spec.md#Nested rows — forward TanStack 「第 2 層以下的第一個內容格開頭放一個沒有字的圖(`role="img"` + 名字「第 2 層」,`labels.rowLevel`)」
// @implements packages/design-system/src/components/DataTable/data-table.spec.md#Nested rows — forward TanStack 「根節點是 `treegrid`,列帶 `aria-level`(最上層 = 1),能展開的列另帶 `aria-expanded`」
// @implements packages/design-system/src/components/DataTable/data-table.spec.md#八、a11y 預設 「兩者都是**放開才切換**、按住不放不切換」
// @implements packages/design-system/src/components/DataTable/data-table.spec.md#十一、Cell 單行截斷原則 「cell 回傳字串 / 數字 = 純文字,DataTable 照上面單行截斷 + 截斷才出提示」
// @implements packages/design-system/src/components/DataTable/data-table.spec.md#十一、Cell 單行截斷原則 「截斷必顯 `...`(禁硬裁無 ellipsis」
// @implements packages/design-system/src/components/DataTable/data-table.spec.md#十一、Cell 單行截斷原則 「放不下時在字中斷行、撐高那一列,不切掉」
// @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#六之三、Runtime perf budget canonical 「**30 列以內、整張直接畫的短表,表身捲得動時也墊同一塊骨架**」
// @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#六之三、Runtime perf budget canonical 「一帶只能有一個 `<svg>`、線自己不帶 `transform`」
// @implements packages/design-system/src/components/DataTable/data-table.spec.md#三、三區域架構 「實底上面那幾層用鋪滿整個盒子的內陰影實心填、不用同色漸層」
// @implements packages/design-system/src/components/DataTable/data-table.spec.md#十三、狀態處理職責邊界 「表頭照 columns 照常畫(勾選欄、操作欄、釘選、欄寬與載入完相同,載入前後每一欄的位置不變;資料多到長出佔版面的直捲軸時照常讓出捲軸寬,同任何一張表長出捲軸)」
// @implements packages/design-system/src/components/DataTable/data-table.spec.md#十三、狀態處理職責邊界 「每一欄的色條照該欄的對齊,與資料到了之後的內容同一側」
// @implements packages/design-system/src/components/DataTable/data-table.spec.md#十三、狀態處理職責邊界 「不出 Empty、不畫分頁列(筆數還不知道)、表格根節點 `aria-busy`、骨架 `aria-hidden`」
// @implements packages/design-system/src/components/DataTable/data-table.spec.md#十三、狀態處理職責邊界 「骨架高度 = 有分頁:每頁筆數那麼多列」
// @implements packages/design-system/src/components/DataTable/data-table.spec.md#十三、狀態處理職責邊界 「有高度上限:剛好填滿」
// @implements packages/design-system/src/components/DataTable/data-table.spec.md#十三、狀態處理職責邊界 「都沒有:10 列」 value:I61_UNBOUNDED_ROWS
// @implements packages/design-system/src/components/DataTable/data-table.spec.md#四、互動 「多選但產品收掉全選(三、全選邏輯末段,2026-12-11 BL-408)也一樣,表頭選取格與「可選的列為 0」時一樣停用、不畫勾選框」
// @implements packages/design-system/src/components/DataTable/data-table.spec.md#Overlay + cell error SSOT(Phase 9) 「**顏色**:跟表單欄位的錯誤訊息同一個(`text-error-text`,`../Field/field.tsx` `FieldError`)」
// @implements packages/design-system/src/components/DataTable/data-table.spec.md#Inline create row 「- **高度** = 這張表的標準列高 `dataTableStandardRowHeight(size, standardRowHeight)`(與 data row 精確同高」
// @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#六之三、Runtime perf budget canonical 「長的照舊(格內寬的 60%),短的 40%,固定不隨機,同一列同一欄每次都一樣長」
// @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#捲動開始不回主執行緒(2026-12-17,BL-011)【AI 推導 2026-12-17,依同機實測】 「**捲軸外面也不得有圓角裁切**」
// @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#捲動開始不回主執行緒(2026-12-17,BL-011)【AI 推導 2026-12-17,依同機實測】 「對話框裡(DialogContent 的 `data-dialog-height`;不含 Sheet)不給」
// DataTable invariants test — 守 spec.md L4「不變條件」5 條:
//   (1) cell width = column width(跟 padding/state/mode 無關)
//   (2) display↔edit cell width 0 delta
//   (3) display↔edit cell height 0 delta(textarea field-sizing:content)
//   (4) Field 填滿 cell 高度(1px 容差於 cell.border-r)
//   (5) No-resize column ≥ meta.width
//
// 改 columnSizeStyle / 切 layout 由 PR CI 的 verify-browser-datatable 跑此 script(fail → exit 1,該 job 紅);pre-commit 只提醒、不跑(BL-742)。
// Run: `npm run test:datatable-invariants` 或 `node scripts/gates/browser/data-table-invariants.mjs [--build=<storybook 建置目錄>] [--shard=<0|1>/2]`

// 2026-09-07:儲存格選擇器一律用 `:is([role="cell"], [role="gridcell"])` ——
// DataTable 的 role 自即日起是條件式的(spreadsheetMode → grid/gridcell,否則 table/cell,
// 見 data-table.tsx 根節點註解)。只寫一種的閘會在另一種模式下查不到東西而假綠。
//
// **必須用 `:is()` 不能寫成 `A B, C`**:CSS 選擇器清單的逗號在**最上層**分割,
// `[role="row"][data-row-index="0"] [role="cell"], [role="gridcell"]` 的第二段會脫離
// row 的範圍變成掃全文件 —— 2026-09-07 我自己機械替換時就踩了這個,
// I23 當場多量到別列的儲存格、Δ 406px。
import { inflateSync as zlibInflate } from 'node:zlib'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { StorybookBuildNotStableError } from '../../lib/storybook-static-snapshot.mjs'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'
import { openStory, StoryRenderInstrumentError, isBrowserRequired, launchBrowserOrSkip, requireStorybookBuild, requireFreshStorybookBuild, settleAfterInteraction, installPendingTimerLedger, untilSettled } from '../../lib/launch-browser.mjs'
import { measureRangeHoverPin, rangeHoverPinVerdict, rangeHoverVerdictCases, formatPixel } from '../../lib/data-table-range-hover.mjs'
import { describeCjkFont, probeCjkFont } from '../../lib/cjk-font-probe.mjs'
import { PNG } from 'pngjs'
import { bundleDsHarness, compileDsCss, mutantFor, REPO_ROOT, replaceOnce, shardFromArgs } from '../../lib/ds-source-harness.mjs'
import { ciShardCount } from '../../lib/ci-shard-count.mjs'
import { ringEdgeGaps as ringEdgeProbe } from '../../lib/ring-edge-probe.mjs'
// I40:select 欄依列可選項的純函式(DataTable 內部 lib;判定表直接拿真的那支跑,不抄一份)
import { rowSelectOptions } from '../../../packages/design-system/src/components/DataTable/lib/row-select-options.ts'
// I52:整列置中能不能生效的純函式(DataTable 內部 lib;判定表直接拿真的那支跑)
import { middleAlignBlockedBy, middleAlignWarning, readMiddleRowCells, resolveRowVerticalAlign, resolveVerticalAlign, rowHeightVariesWarning, splitExtraContentHits, undeclaredExtraContentRows, undeclaredExtraContentWarning } from '../../../packages/design-system/src/components/DataTable/lib/vertical-align.ts'
// I52「提醒收集」(BL-428 / BL-429):代號登記表、記錄驗形與認領判定用消費端範本測試的同一份(不抄一份)
import { evaluateDsDevWarnings, loadDsDevWarningRegistry, parseDsDevWarningClaims, validateDsDevWarningRecords } from '../../audit-consumer-a11y.mjs'
// T 段判定表:樹狀搬移的純函式(拖曳與列選單共用的那一份,2026-12-04 BL-084)
import * as rowMove from '../../../packages/design-system/src/components/DataTable/lib/row-move.ts'
import { maskComments } from '../../lib/source-comments.mjs'
import { summarizeOutput } from '../../lib/failure-lines.mjs'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '../../..')
/** 原始碼規則只看程式:註解換成空白(判法住 scripts/lib/source-comments.mjs)、空行拿掉 */
const dropBlank = (code) => code.split('\n').filter((l) => l.trim()).join('\n')
const codeLines = (src) => dropBlank(maskComments(src, { kind: 'tsx' }))
// `--build=<dir>`(預設 storybook-static):量另一份建置。給對照組用 —— 在建置的**複本**上注入違規 / 拔檔,
// 不必動工作樹裡的 storybook-static(別的閘與 agent 正在讀它)。
/** 分片見下方 firstHalf / secondHalf。片數寫錯、ci.yml 少一片或重複(ciShardCount 自己丟錯)都在啟動時紅 */
const SHARD = shardFromArgs()
if (SHARD) {
  const inCi = ciShardCount('scripts/gates/browser/data-table-invariants.mjs')
  if (SHARD.n !== 2 || inCi !== 2) { console.error(`✗ INSTRUMENT-FAIL --shard 分 ${SHARD.n} 片、ci.yml 分 ${inCi} 片,這支只有兩半`); process.exit(1) }
}
const STATIC = resolve(ROOT, process.argv.find((a) => a.startsWith('--build='))?.slice('--build='.length) ?? 'storybook-static')

// 沒有建置 → MISSING-BUILD(缺前置,不是產品裁決;lib/launch-browser.mjs 的共用標記與退出碼)
requireStorybookBuild(join(STATIC, 'index.json'))
// **stale-build 守衛**(2026-09-03 補;失敗記憶索引既有條目:「storybook-smoke 驗舊 build = 假綠」):
// 只檢查目錄存不存在會讓「改了 src 但沒重建」的情況拿到假綠 —— 量到的是上一版的 DOM。
// I27 量的是 PeoplePicker 的頭像串,只盯 DataTable 會讓它拿到假綠 —— 斷言依賴哪個目錄就必須盯哪個目錄(2026-09-06 補;原本只有 DataTable)。
// 判定住在 lib/launch-browser.mjs requireFreshStorybookBuild(全部瀏覽器閘同一份;2026-09-27,待辦總帳 C5「缺建置標記寫法不一」):
// 共用標記 STALE-BUILD + exit 2(缺前置,不是產品裁決;gate-selftest-meta 認得)。
requireFreshStorybookBuild(STATIC, [
  'packages/design-system/src/components/DataTable',
  'packages/design-system/src/components/PeoplePicker',
])

// **供檔與啟動一律走共用實作**(2026-09-25 收斂,M17):
// 原本本檔自己一份 http.createServer + 自己的快照 + 自己的 404 帳本、自己一份 chromium.launch 參數 ——
// 三樣都跟全部瀏覽器閘共用的 lib 重複,修一份另一份不會跟著好。現在:
//   - 供檔 = lib/a11y-static-server.mjs 的 startA11yStaticServer。`snapshot: true` = **一律**先凍結成本次獨佔的快照
//     (缺 build-info.json、複製期間被重建、建置不完整 → 以 INSTRUMENT-FAIL 拒絕),與本檔 2026-09-24 起的行為相同:
//     守衛驗的那份建置就是量測讀的那份,別人同時 build-storybook 也不會讓導覽 404
//     (2026-09-24 本機實紅過一次,在 :156 被判成「表格沒有列」)。另附路徑逃逸 / 符號連結防護,本檔原本沒有。
//   - 同源 404 帳本 = server.notFound(快照不會再變,任何 404 都是「建置缺檔」或「story 要了不存在的檔」)。
//   - 啟動 = lib/launch-browser.mjs 的 launchBrowserOrSkip(沙箱必要參數 + 起不來時的唯一政策,見下)。
let server
try {
  server = await startA11yStaticServer({ rootDirectory: STATIC, defaultFile: 'index.html', snapshot: true })
} catch (error) {
  if (!(error instanceof StorybookBuildNotStableError)) throw error
  console.error(`✗ ${error.message}`)
  process.exit(1)
}
const BASE = server.origin
// 任何未攔截的失敗(例如量測途中的例外)一併印出 404 帳本,不讓「儀器沒拿到檔」被讀成「元件沒渲染」(M37)。
process.on('uncaughtException', (error) => {
  console.error(error)
  if (server.notFound.length) console.error(`\n⚠️  本次執行有 ${server.notFound.length} 個同源請求 404(快照 ${server.snapshot?.dir}):\n   ${[...new Set(server.notFound)].join('\n   ')}`)
  process.exit(1)
})

// **不要讓 Playwright 藏捲軸**(2026-09-05 稽核 2-17 / 3-03 / 1-07 / 2-16 / 2-08 的共同根因):
// headless 啟動時 Playwright 預設無條件帶 `--hide-scrollbars`
// (node_modules/playwright-core/lib/server/chromium/chromium.js:288-291,playwright-core 1.59.1),
// Blink 因此一條捲軸都不建 → gutter 恆 0 → 本檔所有「捲軸佔版面」分支(水平捲軸的位置 I17a/b、讓位帶 I13b、
// 捲軸寬 I17e)在 CI 從沒被走到,把修法整段還原也全綠。拿掉這個預設參數後 Linux headless Chromium
// 就畫 classic 捲軸:Aura 主題預設 15px,`scrollbar-width: thin` 取 2/3 → 10px
// (chromium/src `third_party/blink/renderer/core/scroll/scrollbar_theme_aura.cc`
//  `kThinProportion = 2.f / 3.f`、`ScrollbarThickness()`)。
// 既有的透明邊框模擬全部保留,但期望值一律改寫成「注入前 + 注入量」的相對式,真 gutter 存在時照樣成立。
// 2026-09-07:少了 `--single-process --no-sandbox`,本 repo 的沙箱起不了 Chromium,這支就一路回 SKIPPED-ENV(exit 0)
// —— **這一整套 DataTable 不變條件從來沒真的跑過**。那兩個參數現在由 launchBrowser 的 SANDBOX_ARGS 統一給;
// 這裡只多傳 `ignoreDefaultArgs: ['--hide-scrollbars']`(本套件要量真實捲軸寬度)。
// 起不來:受限沙箱(Mach lookup 封閉)→ SKIPPED-ENV exit 0(環境開不了瀏覽器,不是不變條件失敗);
// CI 的瀏覽器 job 宣告 GOVERNANCE_BROWSER_REQUIRED=1 → BROWSER-REQUIRED exit 1,不准略過。
// 判斷與訊息是 lib/launch-browser.mjs exitOnBrowserLaunchFailure 的單一實作;只攔啟動階段,
// 瀏覽器成功啟動後的任何量測失敗仍然 fail closed。
const browser = await launchBrowserOrSkip({ ignoreDefaultArgs: ['--hide-scrollbars'] }, {
  cleanup: () => server.stop(),
  hint: '此環境(受限沙箱)結構上無法跑 browser invariant;請於可開瀏覽器環境執行 npm run test:datatable-invariants 補驗。',
})
const page = await browser.newPage({ viewport: { width: 2600, height: 800 } })
await installPendingTimerLedger(page, { currentDocument: true })

const failures = []
const passes = []
/**
 * 「沒驗」的獨立帳本(2026-09-27,M37):環境結構上量不到(例:overlay 捲軸機器 gutter 恆 0,軌道不渲染)的斷言,
 * **不進通過數、也不進失敗數**,結尾單獨印出。2026-09-27 之前這幾條是 `record(…, true)` 記成通過 —— 把「沒驗」寫進通過數,
 * 「✓ All N invariants pass」就多算了幾條從沒量過的。只在**非必需瀏覽器**的環境允許記到這裡:CI 的瀏覽器 job
 * (GOVERNANCE_BROWSER_REQUIRED=1,啟動已拿掉 --hide-scrollbars,一定畫得出 classic 捲軸)量不到就是儀器壞了,要紅。
 */
const unverified = []

function record(invariant, label, pass, detail = '') {
  if (pass) passes.push(`✓ ${invariant} | ${label}`)
  else failures.push(`✗ ${invariant} | ${label} | ${detail}`)
}
function recordUnverified(invariant, label, reason) {
  unverified.push(`⏭ ${invariant} | ${label} | 未驗:${reason}`)
}

// ── 開 story:一律經 openStory(2026-09-25)──────────────────────────────────────
// 原本 30 處都是 `goto(networkidle) + waitForSelector + 固定睡 300–700ms`:networkidle 與固定睡眠都是
// 「已渲染 / 版面已穩」的代理(M37)—— 缺 story 檔時只會 30 秒後丟一個不點名 story 的 Playwright 逾時。
// 現在由 lib/launch-browser.mjs 的 openStory(全部瀏覽器閘共用)證明:Storybook 回報這則 story 渲染完成(含 play)
// → 畫面健康(非錯誤頁、根節點有內容、無關鍵資源 404、無頁面例外)→ 被量的元素出現 → 連續 10 個影格
// 無 DOM 變動、無進行中的有限長度動畫(欄寬分配是 ResizeObserver → setState → 重畫,一格一格推進;
// 以影格計,慢的機器只會等久一點,不會提早量)。
// 等不到 = 儀器失效:點名 story、附 Storybook 錯誤原文與 404,exit 1 —— 不是產品裁決,已記的結果也不算數。
const SETTLE_FRAMES = 10
// 中文字型前提(BL-276):換行、截斷、撐高那幾格靠中文字寬,第一則 story 開好就確認一次;不成立 = 儀器失效 exit 1,不在這支閘裡補字寬
let cjkFont = null
async function loadStory(url, waitFor, notFound = server.notFound) {
  try {
    const opened = await openStory(page, url, { waitFor, settleFrames: SETTLE_FRAMES, notFound })
    if (!cjkFont) {
      cjkFont = await probeCjkFont(page, { within: '#storybook-root' })
      console.log(describeCjkFont(cjkFont))
      if (!cjkFont.ok) {
        console.error(`\n✗ 儀器失效:${describeCjkFont(cjkFont)}`)
        await browser.close().catch(() => {})
        await server.stop()
        process.exit(1)
      }
    }
    return opened
  } catch (error) {
    if (!(error instanceof StoryRenderInstrumentError)) throw error
    console.error(`\n✗ ${error.message}`)
    console.error(`✗ 儀器失效:這一輪在 story「${error.storyId}」中斷 —— 之前已記的 ${passes.length} 條通過 / ${failures.length} 條失敗不完整,不得當作結果。`)
    if (failures.length) console.error(failures.join('\n'))
    await browser.close().catch(() => {})
    await server.stop()
    process.exit(1)
  }
}

// ── 開發模式 Storybook(I52「提醒收集」用;2026-12-11 協調者採乙案:DS 的開發檢查只在非正式建置跑,靜態 Storybook 是正式建置)──
// `--dev-build=<dir>`:用一份已建好的開發模式建置(照樣過 stale-build 守衛);沒給 = 這一輪自己建到獨佔的暫存資料夾
// (`NODE_ENV=development storybook build`;CI 的 DataTable job 不另加步驟、ci.yml 不動)。建不出來 = 儀器失效 exit 1。只在第一次用到時建。
let devStorybookServer = null
let devStorybookTemp = null
async function devStorybook() {
  if (devStorybookServer) return devStorybookServer
  const given = process.argv.find((a) => a.startsWith('--dev-build='))?.slice('--dev-build='.length)
  let dir
  if (given) {
    dir = resolve(ROOT, given)
    requireFreshStorybookBuild(dir, ['packages/design-system/src/components/DataTable', 'packages/design-system/src/lib'], { hint: '用 `NODE_ENV=development npx storybook build --output-dir <dir>` 重建,或拿掉 --dev-build 讓閘自己建' })
  } else {
    devStorybookTemp = mkdtempSync(join(tmpdir(), 'dt-dev-storybook-'))
    dir = devStorybookTemp
    console.log(`\n開發模式 Storybook:NODE_ENV=development storybook build → ${dir}`)
    const built = spawnSync(process.execPath, [join(ROOT, 'node_modules/storybook/dist/bin/dispatcher.js'), 'build', '--output-dir', dir, '--quiet'], {
      cwd: ROOT, env: { ...process.env, NODE_ENV: 'development' }, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024,
    })
    if (built.status !== 0) {
      console.error(`✗ 儀器失效:開發模式 Storybook 建不出來(exit ${built.status ?? built.signal})—— I52 提醒收集量不到,不讀成 0 則\n${summarizeOutput(`${built.stderr || ''}\n${built.stdout || ''}`.trim(), { tailLines: 30 }).lines.join('\n')}`)
      await browser.close().catch(() => {})
      await server.stop()
      rmSync(devStorybookTemp, { recursive: true, force: true })
      process.exit(1)
    }
  }
  devStorybookServer = await startA11yStaticServer({ rootDirectory: dir, defaultFile: 'index.html' })
  return devStorybookServer
}

/** 規格寫的骨架尺寸(data-table-scroll-performance.spec.md「樣子」:`h-3 w-3/5` / 系統欄 `h-4 w-4`);[, 系統欄高, 系統欄寬, 色條高, 寬比分子, 寬比分母],找不到 = null */
function skeletonGeometryInSpec() {
  const spec = readFileSync(join(ROOT, 'packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md'), 'utf8')
  const m = spec.match(/\*\*樣子\*\*[^\n]*`h-(\d+) w-(\d+)\/(\d+)` \/ 系統欄 `h-(\d+) w-(\d+)`/u)
  return m ? [m[0], m[4], m[5], m[1], m[2], m[3]] : null
}

// ── 整頁自己打包的弄壞對照,各開自己的瀏覽器同時跑 ─────────────────────────────
// 每一個都是「空白頁 → 塞進打包好的那一頁 → 量」,不靠前一個留下的畫面;大半時間在等版面靜止,排隊跑只是空等。
// 每條線一個自己的瀏覽器(剪貼簿、視窗大小、焦點都不共用),同一條線一次只跑一個;主線照舊往下量。
// 收尾一定要過 finishBreaks:有一個沒跑到、或途中丟錯,都算失敗。
const BREAK_LINES = 3
const breakQueue = []
const breakLines = new Set()
const breaksDone = []
let breaksQueued = 0
/** 排一組對照;run(page, 那一列) 收到自己那條線的分頁 */
function queueBreaks(invariant, rows, run) {
  for (const row of rows) breakQueue.push({ name: `${invariant} ${row[0]}`, go: (tab) => run(tab, row) })
  breaksQueued += rows.length
  startBreakLines()
}
function startBreakLines() {
  while (breakLines.size < Math.min(BREAK_LINES, breakQueue.length)) {
    const line = runBreakLine().finally(() => breakLines.delete(line))
    breakLines.add(line)
  }
}
async function runBreakLine() {
  const own = await launchBrowserOrSkip({ ignoreDefaultArgs: ['--hide-scrollbars'] }, { cleanup: () => server.stop() })
  try {
    const tab = await own.newPage({ viewport: { width: 1000, height: 900 } })
    await installPendingTimerLedger(tab, { currentDocument: true })
    for (let job; (job = breakQueue.shift());) {
      let error = null
      try { await job.go(tab) } catch (thrown) { error = thrown }
      breaksDone.push(job.name)
      if (error) record('儀器', `${job.name}:途中丟錯`, false, String(error?.stack ?? error))
    }
  } finally {
    await own.close()
  }
}
async function finishBreaks() {
  // 一條線正在收尾時才排進來的,那條線不會再拿:這裡補開
  while (breakLines.size || breakQueue.length) { startBreakLines(); await Promise.all(breakLines) }
  if (breaksDone.length !== breaksQueued) record('儀器', '排進去的對照每一個都跑到', false, `排 ${breaksQueued} 個、跑 ${breaksDone.length} 個`)
}

// ── 兩半都用的小工具 ─────────────────────────────────────────────
async function recordSkeletonBandDom(storyLabel) {
  const src = readFileSync(join(ROOT, 'packages/design-system/src/components/DataTable/data-table.tsx'), 'utf8')
  const shell = skeletonGeometryInSpec()
  const short = Number((src.match(/const SKELETON_BAR_SHORT = ([\d.]+)/u) ?? [])[1])
  const geom = shell && short ? { sysW: Number(shell[2]) * 4, ratio: Number(shell[4]) / Number(shell[5]), short } : null
  const dom = await page.evaluate((geom) => {
    const out = { bands: 0, keys: [], extra: [...document.querySelectorAll('[data-datatable-panel]')].filter((p) => p.querySelectorAll('[data-row-shell-band]').length > 1).length, svgs: [], lineTransforms: 0, transformed: [], movers: [], bars: 0, sysBars: 0, byAlign: {}, worstLeft: 0, worstWidth: 0, notes: [], cycles: 0, badCycle: [] }
    // 這條線在第 r 列有沒有畫色條:列中線那一點落在虛線的實段裡
    const drawn = (l, r, pitch) => {
      const s = getComputedStyle(l), dash = s.strokeDasharray.split(/[ ,]+/u).map(parseFloat), total = dash.reduce((a, b) => a + b, 0)
      let p = ((r + 0.5) * pitch + parseFloat(s.strokeDashoffset)) % total; if (p < 0) p += total
      let i = 0; while (p >= dash[i]) { p -= dash[i]; i++ }
      return i % 2 === 0
    }
    for (const band of document.querySelectorAll('[data-row-shell-band]')) {
      out.bands++
      out.svgs.push(band.querySelectorAll('svg').length)
      const bandKey = band.getAttribute('data-row-shell-band')
      out.keys.push(bandKey)
      const all = [...band.querySelectorAll('*')]
      out.transformed.push(all.filter((el) => getComputedStyle(el).transform !== 'none').length)
      out.movers.push(...all.filter((el) => getComputedStyle(el).translate !== 'none' || el.getAnimations().length).map((el) => `${bandKey}/${el.tagName}`))
      out.lineTransforms += all.filter((el) => el.localName === 'line' && getComputedStyle(el).transform !== 'none').length
      const panel = band.closest('[data-datatable-panel]'); const side = panel?.getAttribute('data-datatable-panel')
      // 只對自己那張表的表頭(一頁好幾張表的範例,同一側的表頭不只一份)
      const heads = [...(band.closest('[data-data-table-outer]') ?? document).querySelectorAll(`[data-datatable-header-panel="${side}"] [role="columnheader"]`)].map((h) => h.getBoundingClientRect())
      const cell = panel?.querySelector(':is([role="cell"], [role="gridcell"])')
      const pad = cell ? parseFloat(getComputedStyle(cell).paddingLeft) : NaN
      const pitch = getComputedStyle(band.querySelector('svg > line')).strokeDasharray.split(/[ ,]+/u).reduce((a, b) => a + parseFloat(b), 0)
      const byCol = {}
      ;[...band.querySelectorAll('svg > g')].forEach((g, gi) => {
        const key = g.getAttribute('data-skeleton-group')
        const sys = key === 'system'
        if (!['data-left', 'data-right', 'data-center', 'system', 'short-left', 'short-right'].includes(key)) { out.notes.push(`${side} 第 ${gi + 1} 組沒有可認的 data-skeleton-group(${key})`); return }
        for (const l of g.querySelectorAll('line')) {
          const r = l.getBoundingClientRect(); const sw = parseFloat(getComputedStyle(l).strokeWidth)
          const cx = r.left + r.width / 2
          const h = heads.find((x) => cx >= x.left && cx < x.right)
          if (!h || !Number.isFinite(pad) || !Number.isFinite(sw) || !geom) { out.notes.push(`${side} ${key} 組有一條線對不到欄(中心 ${cx.toFixed(1)}、格內距 ${pad})`); continue }
          out.bars++; if (sys) out.sysBars++; else out.byAlign[key] = (out.byAlign[key] ?? 0) + 1
          const full = (h.width - 2 * pad) * geom.ratio, less = (h.width - 2 * pad) * geom.short
          const isShort = key.startsWith('short-') || (key === 'data-center' && Math.abs(sw - less) < Math.abs(sw - full))
          if (!sys) (byCol[heads.indexOf(h)] ??= []).push({ isShort, rows: [0, 1, 2, 3, 4, 5, 6].filter((r) => drawn(l, r, pitch)) })
          const off = key.endsWith('-right') ? (cx + sw / 2) - (h.right - pad) : key === 'data-center' ? cx - (h.left + h.width / 2) : (cx - sw / 2) - (h.left + pad)
          out.worstLeft = Math.max(out.worstLeft, Math.abs(off))
          out.worstWidth = Math.max(out.worstWidth, Math.abs(sw - (sys ? geom.sysW : isShort ? less : full)))
        }
      })
      // 載入中那一塊每列一樣長(一欄一條線);捲動時的那一塊每列剛好一根、有長有短
      for (const [col, ls] of Object.entries(byCol)) {
        out.cycles++
        const all = ls.flatMap((l) => l.rows).sort().join('')
        const shorts = ls.filter((l) => l.isShort).flatMap((l) => l.rows).sort().join('')
        if (all !== '0123456') out.badCycle.push(`${side} ${bandKey} 第 ${col} 欄每列不是剛好一根(${all})`)
        if (bandKey === 'loading' ? shorts !== '' : !shorts) out.badCycle.push(`${side} ${bandKey} 第 ${col} 欄長短不對(短的列:${shorts || '沒有'})`)
      }
    }
    return out
  }, geom)
  record('S1', `${storyLabel}:骨架帶一帶只有一個 <svg>、線自己不帶 transform、帶裡有 transform 的元素最多五個(靠左 / 置右 / 系統欄,與短色條的靠左 / 置右)`,
    dom.bands > 0 && dom.svgs.every((n) => n === 1) && dom.lineTransforms === 0 && dom.transformed.every((n) => n <= 5),
    `帶 ${dom.bands} 條、每帶 <svg> 數 [${dom.svgs.join(',')}]、帶 transform 的線 ${dom.lineTransforms} 條、每帶有 transform 的元素 [${dom.transformed.join(',')}]`)
  record('S1', `${storyLabel}:骨架帶裡跟著捲動移的,只准墊底那一帶(under)包著 <svg> 的那一層,一帶最多一個`,
    dom.movers.every((m) => m === 'under/DIV') && dom.movers.length <= dom.bands,
    `跟著捲動移的 [${dom.movers.join(',')}]`)
  record('S1', `${storyLabel}:骨架帶每根色條照所在群組的對齊落在欄裡(靠左 / 系統欄:左緣 = 欄左緣 + 格內距;置右:右緣 = 欄右緣 − 格內距;置中:中心 = 欄中心)、寬 = 規格的寬(差 ≤ 0.5px)`,
    !!geom && dom.bars > 0 && dom.notes.length === 0 && dom.worstLeft <= 0.5 && dom.worstWidth <= 0.5,
    `量到 ${dom.bars} 根(系統欄 ${dom.sysBars} 根;資料欄 ${JSON.stringify(dom.byAlign)})、對齊邊最大差 ${dom.worstLeft.toFixed(2)}px、寬最大差 ${dom.worstWidth.toFixed(2)}px${dom.notes.length ? ';' + dom.notes.slice(0, 3).join(';') : ''}`)
  record('S1', `${storyLabel}:每個面板的捲動骨架只有黏在可視範圍的那一塊(under),沒有跟著內容捲的`,
    dom.keys.length > 0 && dom.keys.every((k) => k === 'under' || k === 'loading') && dom.extra === 0, `[${dom.keys.join(',')}]`)
  record('S1', `${storyLabel}:骨架帶每一欄每一列剛好一根色條,捲動時的有長有短`,
    dom.cycles > 0 && dom.badCycle.length === 0, `量到 ${dom.cycles} 欄次;${dom.badCycle.slice(0, 3).join(';')}`)
  return dom
}
const px = (img, x, y) => {
  const i = (Math.round(y) * img.w + Math.round(x)) * img.ch
  return [img.data[i], img.data[i + 1], img.data[i + 2]]
}
const FIRST_LINE_STORY = 'design-system-components-datatable-展示--first-line-matrix'
/** 把手掛上的那一顆現在按不按得到:畫著、而且它中心點底下最上面的就是它。回中心座標或 null */
const gripAt = (idx) => page.evaluate((idx) => {
  for (const h of document.querySelectorAll(`[data-row-drag-handle][data-hover-row-index="${idx}"]`)) {
    const b = h.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2
    const top = document.elementFromPoint(x, y)
    if (Number(getComputedStyle(h).opacity) > 0 && top && h.contains(top)) return { x, y }
  }
  return null
}, String(idx))
/**
 * 用滑鼠拖起一列,回按下去的那一點(= 把手中心)。`at` = 列上的一點、`by` = 按住之後每一步移多少。
 * 每一步都等到「真的可以做下一步」才做,不看把手掛上沒有:列高第一次量到時表格會補一次捲動,把手跟著收起、滑鼠再動才出來
 * (data-table.spec.md「捲動即藏、真實移動才顯」)。慢機器上那一次捲動落在「滑到列上」與「按下」之間,只等掛上就按 = 按在列上、拖不起來(2026-12-26,6 倍減速 24 次 11 次)。
 * 上限只防永遠等不到(那時丟例外 = 儀器失效),不決定結果。
 */
const grabRow = async (idx, at, by = { x: 2, y: 2 }, steps = 6) => {
  const until = Date.now() + 30_000
  for (let k = 0; ; k++) {
    if (Date.now() > until) throw new Error(`列 ${idx} 的把手 30 秒內按不到`)
    await page.mouse.move(at.x + (k % 2), at.y); await settleAfterInteraction(page)
    const grip = await gripAt(idx)
    if (!grip) continue
    await page.mouse.move(grip.x, grip.y); await settleAfterInteraction(page)
    const still = await gripAt(idx)
    if (!still || Math.abs(still.x - grip.x) > 1 || Math.abs(still.y - grip.y) > 1) continue
    await page.mouse.down()
    for (let i = 1; i <= steps; i++) await page.mouse.move(grip.x + i * by.x, grip.y + i * by.y)
    await page.waitForFunction(() => [...document.querySelectorAll('[aria-hidden="true"]')].some((el) => el.querySelector(':scope > [role="row"]') && !el.closest('[data-data-table-outer]')), null, { timeout: 30_000 })
    return grip
  }
}
const firstLineUrl = (cfg, base = BASE) => `${base}/iframe.html?id=${encodeURIComponent(FIRST_LINE_STORY)}&viewMode=story&tblcfg=${encodeURIComponent(JSON.stringify(cfg))}`
/* I32 步驟 9(BL-674):沿用 I11 的大量資料範例。每次從中段起步,不讓前一個鍵失效或捲到頂底造成假綠。
 * 頁距照實際表身可視高度判量級(至多留兩列重疊),不抄元件算式。單盒停點必須接手按鍵,否則瀏覽器
 * 可能替它捲動祖先、掩蓋代捲遺失。舊版直接聚焦捲動盒,保留原生行為。 */
async function assertScrollStopKeys() {
  for (const [key, dir] of [['PageDown', 1], ['PageUp', -1], ['Space', 1], ['Shift+Space', -1], ['End', 1], ['Home', -1]]) {
    const label = `捲動區停點 ${key}`
    const start = await page.evaluate(() => {
      const box = document.querySelector('[data-datatable-hscroll]')
      const stop = box?.querySelector('[data-datatable-rows]') ? box.querySelector('[data-datatable-scroll-stop]') : box
      const row = box?.querySelector('[role="row"][data-row-index]')
      if (!row || stop?.tabIndex !== 0) return null
      const header = box.querySelector('.dtHeaderBand')?.getBoundingClientRect().height ?? 0
      const height = box.clientHeight - header
      const step = row.getBoundingClientRect().height
      const max = box.scrollHeight - box.clientHeight
      if (height <= 4 * step || step <= 0 || max < 4 * height) return null
      stop.focus({ preventScroll: true })
      box.scrollTop = Math.floor(max / 2)
      if (document.activeElement !== stop) return null
      return { top: box.scrollTop, max, height, step, left: box.scrollLeft, delegated: stop !== box }
    })
    if (!start || !(await settleAfterInteraction(page, { frames: SETTLE_FRAMES })).ok) {
      record('I32', label, false, 'INSTRUMENT-FAIL 無法在可翻頁的表格聚焦捲動區並穩定起步')
      return
    }
    const handled = await page.evaluateHandle(() => {
      const probe = { target: document.activeElement }
      const listen = (event) => {
        if (event.key === 'Shift') return
        window.removeEventListener('keydown', listen, true)
        probe.event = event
      }
      window.addEventListener('keydown', listen, true)
      return probe
    })
    await page.keyboard.press(key)
    const stable = await settleAfterInteraction(page, { frames: SETTLE_FRAMES })
    const end = await handled.evaluate(({ target, event }) => {
      const box = document.querySelector('[data-datatable-hscroll]')
      return box && { top: box.scrollTop, left: box.scrollLeft, keydown: !!event?.defaultPrevented,
        focused: event?.target === target && document.activeElement === target }
    })
    await handled.dispose()
    if (!stable.ok || !end) {
      record('I32', label, false, 'INSTRUMENT-FAIL 按鍵後表格消失或版面未靜止')
      return
    }
    const distance = dir * (end.top - start.top)
    const moved = key === 'Home' ? end.top <= 1 : key === 'End' ? Math.abs(start.max - end.top) <= 1
      : distance >= start.height - 2 * start.step && distance <= start.height + 1
    record('I32', label, moved && end.focused && end.left === start.left && (!start.delegated || end.keydown),
      `起點 ${JSON.stringify(start)},終點 ${JSON.stringify(end)}`)
  }
}


/**
 * 前半、後半(2026-12-27,BL-1450):這支從頭到尾一條龍,CI 那一步 20.7 分(上限 25)。`--shard=0/2` 只跑前半、`--shard=1/2` 只跑後半,不給 = 兩半都跑;
 * 兩半各自從載入 story 開始,互不靠對方留下的畫面。新的一段加在哪一半都可以,看 CI 哪一格比較短。
 * 兩個函式的內容不縮排:四千多行一起縮排,每一行都會變動,別的分支疊不上來、blame 也斷掉。
 */
const firstHalf = async () => {
// ── S1:未掛載區骨架底只准消費 Skeleton 同一顆 token(2026-09-15,user 問「骨架底跟 Skeleton 有 SSOT 嗎」)──
// SSOT:data-table-scroll-performance.spec.md「零空白不變條件」段的「做法」(骨架底;2026-09-27 自 data-table.spec.md 拆出)(bar = `--muted`、列底線 = `--divider`,幾何 = 規格的 Skeleton 尺寸)+ skeleton.spec.md「bg-muted」段。
// 這層的顏色寫在 `unmountedSkeletonStyle` 回傳的樣式裡(2026-12-19 起是 SVG 虛線的 stroke,之前是 CSS 漸層),所以守「原始碼消費的是 token、不是字面色值」——
// `unmountedSkeletonStyle` 函式體必含 var(--muted) 與 var(--divider),且不得出現 #hex / rgb( / oklch( 字面色。
// 畫法也在這裡守(2026-12-19,BL-011;同段「做法」與 data-table.tsx 骨架底檔頭的同機數字):色條與列底線是虛線的實段(實心矩形),不是漸層 ——
// 漸層光柵時逐像素計算,降速快捲時最前緣那一排磚來不及畫完就缺圖;列底線那條線的線寬要等於帶寬(`100cqw`,帶宣告成容器),
// 寫成很大的固定值時光柵每塊磚都要展開線寬範圍內的所有實段,比漸層還貴。
{
  const src = readFileSync(join(ROOT, 'packages/design-system/src/components/DataTable/data-table.tsx'), 'utf8')
  const start = src.indexOf('const unmountedSkeletonStyle = (')
  const end = start >= 0 ? src.indexOf('\n}\n', start) : -1
  const body = start >= 0 && end > start ? src.slice(start, end) : ''
  record('S1', '骨架底函式 unmountedSkeletonStyle 存在', body.length > 0, 'data-table.tsx 找不到 unmountedSkeletonStyle')
  record('S1', '骨架底 bar 消費 var(--muted)(= Skeleton bg-muted 同一顆 token)', body.includes('var(--muted)'))
  record('S1', '骨架底列底線消費 var(--divider)(= 真列 border-divider 同一顆 token)', body.includes('var(--divider)'))
  const literal = body.match(/#[0-9a-fA-F]{3,8}\b|\brgba?\(|\boklch\(|\bhsl\(/u)
  record('S1', '骨架底沒有字面色值(只准 token)', !literal, literal ? `發現 ${literal[0]}` : '')
  const painted = body.match(/gradient|backgroundImage|background-image/u)
  record('S1', '骨架底不用漸層 / 底圖畫(函式體沒有 gradient、backgroundImage)', !painted, painted ? `發現 ${painted[0]}` : '')
  record('S1', '骨架底的色條與列底線是虛線的實段(函式體有 strokeDasharray)', body.includes('strokeDasharray'))
  record('S1', "列底線的線寬 = 帶寬(函式體有 strokeWidth: '100cqw',帶宣告 containerType: 'inline-size')",
    body.includes("strokeWidth: '100cqw'") && /data-row-shell-band=\{key\}[\s\S]{0,400}containerType: 'inline-size'/u.test(src),
    "缺 strokeWidth: '100cqw',或 [data-row-shell-band] 那個元素沒有宣告 containerType: 'inline-size'")
  // 結構(2026-12-19,BL-731;data-table.tsx 骨架底檔頭「結構上有三件事不能改」第 1 點):一帶只有一個 <svg>、線自己不帶 transform,
  // 隨格內距 token 變的位移只放在群組上(2026-12-20 起每種對齊一組:靠左 / 置右 / 系統欄有位移,置中沒有)。每條線各帶一個 transform、
  // 或每欄一個 <svg>,畫面一樣,但大步距捲動時每隔幾步整帶重畫(同機逐步量:每趟重畫的磚數是這個結構的兩倍多,證據「4-14」)。
  // 「一帶只有一個 <svg>」字串檢查分不出來,由下方 S1(畫面)量 DOM。
  const bandMarkup = (src.match(/data-row-shell-band=\{key\}[\s\S]*?<\/svg>/u) ?? [''])[0]
  const lineTags = bandMarkup.match(/<line\b[^>]*>/gu) ?? []
  const shifts = body.match(/transform:/gu) ?? []
  const shiftGroups = ['data-left', 'system', 'data-right', 'short-left', 'short-right'].filter((k) => new RegExp(`\\['${k}', (?:'[^']+'|\`[^\`]+\`)\\]`, 'u').test(body))
  const shifted = body.match(/\['[\w-]+', (?:'[^']+'|`[^`]+`)\]/gu) ?? [] // 清單裡有位移的每一筆:多一組、同一組寫兩筆也要抓到
  const shiftOnGroup = /groups: [^\n]*\{ key, shift: by \? \{ transform: `translateX\(\$\{by\}\)` \} : undefined,/u.test(body)
  record('S1', '骨架帶的線自己不帶 transform:位移只放在群組上(函式體的 transform 剛好一處、寫在群組上;有位移的群組剛好五組 = 靠左 / 系統欄 / 置右,與短色條的靠左 / 置右;標記裡的 <line> 沒有 transform)',
    lineTags.length > 0 && lineTags.every((t) => !/transform/u.test(t)) && shifts.length === 1 && shiftOnGroup && shiftGroups.length === 5 && shifted.length === 5 && body.includes("['data-center', '']"),
    `<line> ${lineTags.length} 個、其中帶 transform ${lineTags.filter((t) => /transform/u.test(t)).length} 個;函式體 transform ${shifts.length} 處、帶位移的群組 [${shiftGroups.join(',')}]`)
  // 幾何:骨架底的色條尺寸 = 規格寫的 `Skeleton` 尺寸(h-3 w-3/5 / 系統欄 h-4 w-4;data-table-scroll-performance.spec.md「樣子」)。
  // 虛線的樣式只能吃數字,所以在這裡把規格與程式兩份對起來:一邊改了、另一邊沒跟 → 紅。
  const shell = skeletonGeometryInSpec()
  record('S1', '規格寫的骨架尺寸找得到(h-N w-A/B / 系統欄 h-N w-N)', !!shell, '找不到 data-table-scroll-performance.spec.md「樣子」的尺寸')
  if (shell) {
    const sysH = Number(shell[1]) * 4, barH = Number(shell[3]) * 4, ratio = Number(shell[4]) / Number(shell[5])
    record('S1', `骨架底色條高 = 規格的高(${barH}px;系統欄 ${sysH}px)`, body.includes(`sys ? ${sysH} : ${barH}`), `band 缺 "sys ? ${sysH} : ${barH}"`)
    record('S1', `骨架底長色條的寬比 = 規格的寬比(${ratio})`, src.includes(`const SKELETON_BAR_LONG = ${ratio}\n`), `SKELETON_BAR_LONG 不是 ${ratio}`)
  }
}

// ── S1(畫面):骨架帶畫出來的結構與位置(2026-12-19,BL-731)──
// 上面 S1 讀的是原始碼;這裡量畫出來的東西(掛在已經載入的虛擬捲動範例上,不另開頁):
//   (1) 一帶只有一個 <svg>、線自己不帶 transform、帶裡有 transform 的元素最多五個(靠左 / 置右 / 系統欄,與短色條的靠左 / 置右)。每條線各帶一個
//       transform、或每欄一個 <svg>,畫面一樣,但大步距捲動時每隔幾步整帶重畫(同機逐步量:每趟重畫的磚數兩倍多,BL-011 證據「4-14」);
//       原始碼的字串檢查分不出「迴圈裡的 <svg>」,所以這一條量 DOM。
//   (2) 每根色條照它所在群組的對齊(`data-skeleton-group`):靠左 / 系統欄 = 左緣在「欄左緣 + 格內距」、置右 = 右緣在「欄右緣 − 格內距」、
//       置中 = 中心在欄中心;寬 = 規格的寬(系統欄固定寬、其餘 (欄寬 − 2 × 格內距) × 寬比);短的那幾條用 `SKELETON_BAR_SHORT`。
//       位置裡隨格內距變的那一段是群組位移湊出來的(unmountedSkeletonStyle 裡的算式),算式或 token 改了沒跟上 → 紅。
//       「群組的對齊 = 那一欄格子的對齊」不在這裡量(這裡沒有載入完的格子可比),由 I61 對載入完那一格量。
//   (3) 每一欄的長短兩條線合起來,每一列剛好一根色條;捲動時的那一塊有長有短,載入中的那一塊每列一樣長;每個面板的捲動骨架剛好一塊。
// 沒有骨架帶、或一根色條都沒量到 → 紅(量不到不算過)。

// ── INVARIANT (5):No-resize column width ≥ meta.width ──
await loadStory(`${BASE}/iframe.html?id=design-system-components-datatable-展示--row-auto-height-inline-edit&viewMode=story`, '[role="row"][data-row-index]')

// RowAutoHeightInlineEdit story uses meta.width: SKU 100 / Product 240 / Category 160 / Note 360 / Price 100
// 此 story 沒 selection,沒 __select__ column → idx 從 0 起
const expectedMinWidths = {
  0: { name: 'SKU',      minWidth: 100 },
  1: { name: 'Product',  minWidth: 240 },
  2: { name: 'Category', minWidth: 160 },
  3: { name: 'Note',     minWidth: 360 },
  4: { name: 'Price',    minWidth: 100 },
}
for (const [colIdx, expected] of Object.entries(expectedMinWidths)) {
  const width = await page.evaluate((idx) => {
    const cell = document.querySelectorAll('[role="row"][data-row-index="0"] :is([role="cell"], [role="gridcell"])')[Number(idx)]
    return cell?.getBoundingClientRect().width ?? null
  }, colIdx)
  record('I5', `${expected.name} ≥ meta.width(${expected.minWidth})`, width !== null && width >= expected.minWidth - 0.5, `actual ${width}`)
}

// ── INVARIANTS (1)(2)(3)(4):display↔edit stability ──
// **覆蓋範圍 2026-09-04 從 4 種型別擴到 13 種**(缺陷 T)。原本只跑 RowAutoHeightInlineEdit 的
// string / select / textarea / currency 四種;date / time / person / multiPerson / boolean / url /
// multiSelect / number / tag 的 0-delta **只有推導、沒有斷言過**。`InlineEdit` story 本來就把 13 種
// 型別全部放進可編輯欄(data-table.stories.tsx#InlineEdit),缺的只是把閘指過去 —— 不必新增 story。
const checkDisplayEditStability = async (storyId, cellTypes, waitSelector = '[role="row"][data-row-index]') => {
  await loadStory(`${BASE}/iframe.html?id=${storyId}&viewMode=story`, waitSelector)
  for (const t of cellTypes) {
    if (t.skipEdit) continue
    const display = await page.evaluate(({ row, col }) => {
      const cell = document.querySelectorAll(`[role="row"][data-row-index="${row}"] :is([role="cell"], [role="gridcell"])`)[col]
      if (!cell) return null
      const r = cell.getBoundingClientRect()
      return { width: r.width, height: r.height, left: r.left, top: r.top }
    }, t)
    if (!display) {
      // I1 真 assertion 路徑未進入 → 不可假綠,record fail
      record('I1', `${t.label} display↔edit cell width 一致`, false, 'cell not found(I1 真測路徑未進入)')
      continue
    }

    if (t.editEntry === 'pencil') {
      // url 量 Pencil 這個入口(點格是開連結、不進編輯,由 data-table-link-cell-invariant L2 量;cell-registry.tsx UrlCell `aria-label="編輯連結"`;
      // 缺陷 T,2026-09-29 補):真的把指標移進格子讓它顯出來,再點鈕本身 —— 不用 JS `.click()` 跳過揭示(M32)。
      await page.mouse.move(display.left + display.width / 2, display.top + display.height / 2)
      await untilSettled(page) // 等滑過揭示(hover 回饋不做過渡,這裡等的是 hover 事件派發後的重繪)
      const pencil = await page.evaluate(({ row, col }) => {
        const cell = document.querySelectorAll(`[role="row"][data-row-index="${row}"] :is([role="cell"], [role="gridcell"])`)[col]
        const btn = cell?.querySelector('button[aria-label="編輯連結"]')
        if (!btn) return null
        const r = btn.getBoundingClientRect()
        // 有效不透明度 = 一路乘到格子(2026-10-13 起揭示的 opacity class 掛在鉛筆外層的 span 上,按鈕自己恆 1)
        let opacity = 1
        for (let el = btn; el && el !== cell; el = el.parentElement) opacity *= Number(getComputedStyle(el).opacity)
        return { x: r.left + r.width / 2, y: r.top + r.height / 2, opacity, w: r.width }
      }, t)
      if (!pencil || pencil.w === 0 || Number(pencil.opacity) === 0) {
        record('I1', `${t.label} display↔edit cell width 一致`, false, `滑過後找不到可見的 Pencil 鈕(I1 真測路徑未進入):${JSON.stringify(pencil)}`)
        continue
      }
      await page.mouse.click(pencil.x, pencil.y)
    } else {
      await page.mouse.click(display.left + display.width / 2, display.top + 20)
    }
    await untilSettled(page) // 等點擊後儲存格切進 edit 態(Field 掛上 + 版面重算)

    const edit = await page.evaluate(({ row, col }) => {
      const cell = document.querySelectorAll(`[role="row"][data-row-index="${row}"] :is([role="cell"], [role="gridcell"])`)[col]
      const field = cell.querySelector('[data-field-mode="edit"], textarea')
      if (!field) return null
      const cr = cell.getBoundingClientRect()
      const fr = field.getBoundingClientRect()
      const cellBorderR = parseFloat(window.getComputedStyle(cell).borderRightWidth) || 0
      return { cellWidth: cr.width, cellHeight: cr.height, fieldWidth: fr.width, fieldHeight: fr.height, cellBorderR }
    }, t)

    await page.keyboard.press('Escape')
    await untilSettled(page) // 等 Escape 退出 edit 態回到 display

    if (!edit) {
      // 沒進 edit mode。**只有 boolean 是設計上就沒有 in-cell 編輯欄位的**(Checkbox 直接 toggle);
      // url 有 in-cell 編輯欄位,這裡量 Pencil 這個入口(上方 `editEntry: 'pencil'` 路徑;點格是開連結、不進編輯,由 data-table-link-cell-invariant L2 量;
      // 2026-09-29 之前這裡把 url 也寫成「設計上就沒有」而跳過,缺陷 T 登記待補的就是這一格)。boolean 標成 SKIP 並印出來,
      // 讓覆蓋範圍是「明示的」而不是「靜默的」;其餘型別沒進 edit 就是真的壞了,照樣紅。
      // (2026-09-04 逐格實測校正:multiSelect / person / multiPerson / date / time **都有**
      //  in-cell Field —— date 會同時開 Popover,但 cell 內仍有 `data-field-mode="edit"`。
      //  原本我憑印象把這五種標成「走 Popover 不適用」,量過才發現是錯的。)
      if (t.noInCellField) {
        console.log(`⏭  I1-4 ${t.label} — 設計上無 in-cell 編輯欄位(Checkbox 直接 toggle;試算表 Enter / F2 進格內的勾選框、不進編輯器),不適用 0-delta 斷言`)
        continue
      }
      record('I1', `${t.label} display↔edit cell width 一致`, false, 'no edit field — I1 真測路徑未進入')
      record('I1-4', t.label, false, 'no edit field')
      continue
    }

    const widthDelta = Math.abs(display.width - edit.cellWidth)
    const heightDelta = Math.abs(display.height - edit.cellHeight)
    const fieldVsCell = Math.abs(edit.cellHeight - edit.fieldHeight)

    // I1:display↔edit cell 寬度一致(cell width = column width,跟 padding/state/mode 無關)
    record('I1', `${t.label} display↔edit cell 寬度一致(>1px = fail)`, widthDelta <= 1, `display ${display.width.toFixed(2)} vs edit ${edit.cellWidth.toFixed(2)}, delta ${widthDelta.toFixed(2)}`)
    record('I2', `${t.label} display↔edit width 0 delta`, widthDelta < 0.5, `delta ${widthDelta.toFixed(2)}`)
    record('I3', `${t.label} display↔edit height 0 delta`, heightDelta < 0.5, `delta ${heightDelta.toFixed(2)}`)
    record('I4', `${t.label} Field 填滿 cell 高度`, fieldVsCell < 1, `cell-field delta ${fieldVsCell.toFixed(2)}`)
  }
}

// (a) 自動行高 + inline edit:原有四種型別 + 長文換行列
await checkDisplayEditStability('design-system-components-datatable-展示--row-auto-height-inline-edit', [
  { row: 0, col: 0, label: 'SKU(string readonly)', skipEdit: true },
  { row: 0, col: 1, label: 'Product(string)' },
  { row: 0, col: 2, label: 'Category(select)' },
  { row: 0, col: 3, label: 'Note(textarea long-wrap)' },
  { row: 0, col: 4, label: 'Price(currency)' },
  { row: 2, col: 3, label: 'Note PRD-0003 long-wrap' },
])

// (b) 固定行高 + inline edit:補齊其餘九種型別(缺陷 T)。欄序見 data-table.stories.tsx#InlineEdit。
await checkDisplayEditStability('design-system-components-datatable-展示--inline-edit', [
  { row: 0, col: 0, label: 'SKU(string readonly)', skipEdit: true },
  { row: 0, col: 1, label: 'Product(string)' },
  { row: 0, col: 2, label: 'Qty(number)' },
  { row: 0, col: 3, label: 'Category(select)' },
  { row: 0, col: 4, label: 'Stock(select)' },
  { row: 0, col: 5, label: 'Tags(multiSelect)' },
  { row: 0, col: 6, label: 'Owner(person)' },
  { row: 0, col: 7, label: 'Reviewers(multiPerson)' },
  { row: 0, col: 8, label: 'In(boolean)', noInCellField: true },
  // url 量 Pencil 這個入口(點格是開連結、不進編輯,由 data-table-link-cell-invariant L2 量;缺陷 T「登記待補」→ 2026-09-29 補上;edit 態是 naked Input,帶 data-field-mode="edit")
  { row: 0, col: 9, label: 'URL(url,Pencil 入口)', editEntry: 'pencil' },
  { row: 0, col: 10, label: 'Price(currency)' },
  { row: 0, col: 11, label: 'Release(date)' },
  { row: 0, col: 12, label: 'Reminder(time)' },
])

// ── INVARIANT (6):cell/header 字級隨 size 對齊 Field family — 全 cell-type @lg 必 16px ──
// Q2 機械防呆(2026-06-08 user 問「怎麼避免以後新 field 又漏傳 size」):
// StringCell/NumberCell 曾漏傳 size → naked display fallback 'md' → lg 字卡 14px(commit 84f0c6b6 修)。
// 此 I6 跨「全 cell-type」守門:任何 display cell 內文字載體 @lg computed font-size ≠ 16px(text-body-lg)
// → fail。新增 cell 若漏掉 size 繼承 → 字卡 14px → CI 紅,不靠人 review(mechanical = primary defense)。
// 用 Inspector @size=lg + pinnedLeft=false(全欄在同一 row,涵蓋 string/select/currency/date 多 cell-type)。
await loadStory(`${BASE}/iframe.html?id=design-system-components-datatable-設計規格--inspector&viewMode=story&args=size:lg;pinnedLeft:false`, '[role="columnheader"]')
const lgFonts = await page.evaluate(() => {
  const leafFont = (root) => {
    let best = null
    const walk = (el) => { for (const n of el.childNodes) { if (n.nodeType === 3 && n.textContent.trim()) best = el; else if (n.nodeType === 1) walk(n) } }
    walk(root)
    return best ? Math.round(parseFloat(getComputedStyle(best).fontSize)) : null
  }
  const headers = [...document.querySelectorAll('[role="columnheader"]')].map(h => ({ label: (h.textContent || '').trim().slice(0, 10), px: leafFont(h) }))
  const firstRow = document.querySelector('[role="row"][data-row-index="0"]')
  const cells = firstRow ? [...firstRow.children].map(c => ({ label: (c.textContent || '').trim().slice(0, 10), px: leafFont(c) })) : []
  return { headers, cells }
})
const EXPECT_LG_FONT = 16  // text-body-lg(typography.css)
for (const h of lgFonts.headers) {
  if (h.px != null) record('I6', `header "${h.label}" @lg font = 16px(text-body-lg)`, h.px === EXPECT_LG_FONT, `got ${h.px}px(應 16,字級沒隨 size)`)
}
for (const c of lgFonts.cells) {
  if (c.px != null) record('I6', `cell "${c.label}" @lg font = 16px(對齊 Field,防漏傳 size)`, c.px === EXPECT_LG_FONT, `got ${c.px}px(應 16,該 cell 漏繼承 size?)`)
}

// ── INVARIANT (7):fixed-height row 絕對高度 == --table-row-{size} token(2026-07-10 #95 defense)──
// 病根(2026-07-09 campaign root cause):`.h-table-row-${size}` 動態 Tailwind class 模板字串靜默不生成
// → row 塌成內容高度(non-editable 33 / editable 44,而非 token 40)。I1-I4 只驗 display↔edit **一致性**
// (兩態同塌 → 0 delta → 假綠,抓不到「絕對高度崩」)。I7 驗「fixed row 絕對高度 == token 值」補此洞。
// root cause 另有 write-time hook `check_dynamic_tailwind_class.sh` 攔動態 class;I7 = runtime 防線第二層。
// 用 Inspector(設計規格,fixed-height 非 rowHeight="hug")@ sm/md/lg 三尺寸;預設密度 token。
// 值的住處:components/DataTable/data-table.css 的 :root 段(2026-11-11 從 uiSize.css 搬來;不寫行號,行號會漂)。
// 2026-12-04(BL-168 (4),governance/planning/2026-12-01-datatable-row-height.md 5.2):量**每一列**(不只第 0 列)、容差 ±1 → ±0.5。
// 收緊前:每列 +1px 的建置複本上 I7 照樣綠(第 0 列 41 對 40,差 1 ≤ 1)—— 量不到 1px;收緊後同一份複本必紅(對照組紀錄在 BL-168 evidence)。
// 單行列的框高 = x:1px 下分隔線含在 x 裡面,最後一列沒有分隔線也是 x。0.1.0-beta.160 列高合成一套(BL-168 (3))後每一列都跟內容長(data-row-auto),
// Inspector 的列都是單行 → 每一列照量,不再濾掉 data-row-auto(濾了會一列都不剩,下面「只量到 0 列」紅)。
const ROW_TOKEN = { sm: 32, md: 40, lg: 48 }  // 預設密度 --table-row-{size}(data-table.css :root 段)
for (const [size, expectPx] of Object.entries(ROW_TOKEN)) {
  await loadStory(`${BASE}/iframe.html?id=design-system-components-datatable-設計規格--inspector&viewMode=story&args=size:${size};pinnedLeft:false`, '[role="row"][data-row-index="0"]')
  const rows = await page.evaluate(() => [...document.querySelectorAll('[role="row"][data-row-index]')]
    .map((row) => ({ idx: row.getAttribute('data-row-index'), h: row.getBoundingClientRect().height })))
  const wrong = rows.filter((r) => Math.abs(r.h - expectPx) > 0.5)
  record('I7', `單行列高 @${size}:每一列 == --table-row-${size}(${expectPx}px ±0.5;量到 ${rows.length} 列)`, rows.length >= 2 && wrong.length === 0,
    rows.length < 2 ? `只量到 ${rows.length} 列(儀器:Inspector 應有多列)` : `${wrong.map((r) => `r${r.idx} ${r.h.toFixed(2)}`).join(' | ')}(應 ${expectPx};防 row 塌陷 / 多 1px regression)`)
}

// ── INVARIANT (8):全 cell 型別 view 態內容垂直置中(2026-08-20 user 拍板「所有 table-cell
//    內容都要合規,閘門要夠通用」;錨例:beta.100 da3 批修把多選人員外殼改純 block →
//    基線行盒把頭像串推頂 6.4px,一個月無人抓 — 因像素閘只掛 DataTable 自家檔)──
//    量法:每個 body cell 取「可見內容子樹聯集框」中心 vs cell 中心,|Δ| ≤ 1.5px。
await loadStory(`${BASE}/iframe.html?id=design-system-components-datatable-展示--inline-edit&viewMode=story`, '[role="row"]')
const centeringReport = await page.evaluate(() => {
  const headers = [...document.querySelectorAll('[role="columnheader"]')].map(h => (h.textContent || '').trim().slice(0, 18))
  const rows = [...document.querySelectorAll('[role="row"]')].slice(1, 4) // 前 3 個 body rows
  const out = []
  rows.forEach((row, ri) => {
    ;[...row.children].forEach((cell, ci) => {
      const cr = cell.getBoundingClientRect()
      if (cr.height < 8 || cr.width < 8) return
      let top = Infinity, bottom = -Infinity
      for (const el of cell.querySelectorAll('*')) {
        const cs = getComputedStyle(el)
        if (cs.position === 'absolute' || cs.visibility === 'hidden' || cs.display === 'none') continue
        const r = el.getBoundingClientRect()
        if (r.height === 0 || r.width === 0) continue
        // 只取葉層可見內容(圖、文字載體),避免高度=cell 的佈局容器稀釋量測
        const isLeafContent = el.tagName === 'IMG' || (el.children.length === 0 && (el.textContent || '').trim())
        if (!isLeafContent) continue
        top = Math.min(top, r.top); bottom = Math.max(bottom, r.bottom)
      }
      if (top === Infinity) return // 空 cell
      const delta = ((top + bottom) / 2) - ((cr.top + cr.bottom) / 2)
      out.push({ col: headers[ci] || `col${ci}`, row: ri, delta: +delta.toFixed(2) })
    })
  })
  return out
})
for (const c of centeringReport) {
  record('I8', `cell 內容垂直置中 [${c.col}] row${c.row}`, Math.abs(c.delta) <= 1.5, `中心偏移 ${c.delta}px(>±1.5 = 內容被行盒/對齊鏈推離,防 beta.100 類迴歸)`)
}

// ── INVARIANT (9):1px 線畫法機制統一(2026-08-20 user 拍板)——凍結邊界必為 1px 偽元素,
//    禁陰影畫線(非整數縮放下陰影與背景盒柵格化取整不同 → 粗細分家 1 vs 2 實體像素)──
await loadStory(`${BASE}/iframe.html?id=design-system-components-datatable-展示--pinned-columns&viewMode=story`, '[data-datatable-header-panel]')
const lineReport = await page.evaluate(() => {
  const panels = [...document.querySelectorAll('.dtPanelBoundaryRight, .dtPanelBoundaryLeft')]
  return panels.map(p => {
    const after = getComputedStyle(p, '::after')
    return {
      cls: p.className.includes('Right') ? 'Right' : 'Left',
      afterW: after.width,
      afterBg: after.backgroundColor,
      shadow: getComputedStyle(p).boxShadow,
    }
  })
})
record('I9', `凍結邊界 panel 存在(${lineReport.length} 個)`, lineReport.length > 0, 'pinned story 找不到 boundary panel')
for (const p of lineReport) {
  record('I9', `boundary ${p.cls} = 1px 偽元素`, p.afterW === '1px' && p.afterBg !== 'rgba(0, 0, 0, 0)', `::after width=${p.afterW} bg=${p.afterBg}`)
  record('I9', `boundary ${p.cls} 無陰影畫線`, p.shadow === 'none', `box-shadow=${p.shadow}(禁陰影畫線)`)
}

// I9 續:`.dtCellGrid`(inlineEdit 模式的 body 欄間線)。2026-09-04 補 —— 原本 I9 只掃釘選面板,
// 而且載入的是非 inlineEdit 的 PinnedColumns story,`.dtCellGrid` 根本不在畫面上,所以它用陰影畫線
// 這件事一直掃不到:表頭欄間線是真元素、正下方 body 是陰影,非整數縮放下粗細會分家。
await loadStory(`${BASE}/iframe.html?id=design-system-components-datatable-展示--inline-edit&viewMode=story`, '.dtCellGrid')
const cellGridReport = await page.evaluate(() => {
  const cells = [...document.querySelectorAll('.dtCellGrid')]
  const shadowed = cells.filter((c) => getComputedStyle(c).boxShadow !== 'none').length
  const withLine = cells.filter((c) => {
    const a = getComputedStyle(c, '::after')
    return a.content !== 'none' && a.width === '1px' && a.backgroundColor !== 'rgba(0, 0, 0, 0)'
  }).length
  const lastChildren = cells.filter((c) => c.matches(':last-child'))
  const lastWithLine = lastChildren.filter((c) => getComputedStyle(c, '::after').content !== 'none').length
  return { total: cells.length, shadowed, withLine, last: lastChildren.length, lastWithLine }
})
record('I9', `.dtCellGrid 存在(${cellGridReport.total} 個)`, cellGridReport.total > 0, 'inlineEdit story 找不到 .dtCellGrid')
record('I9', '.dtCellGrid 無陰影畫線', cellGridReport.shadowed === 0, `${cellGridReport.shadowed} 個仍用 box-shadow 畫線(禁;表頭同欄位置是真元素,會粗細分家)`)
record('I9', '.dtCellGrid 欄間線 = 1px 偽元素', cellGridReport.withLine === cellGridReport.total - cellGridReport.last, `畫線 ${cellGridReport.withLine} vs 應畫 ${cellGridReport.total - cellGridReport.last}`)
record('I9', '.dtCellGrid 每 panel 最右 cell 不重複畫線', cellGridReport.lastWithLine === 0, `${cellGridReport.lastWithLine} 個最右 cell 仍畫線(會與凍結邊界/外框疊成 2px)`)

// ── I10:**表頭一律靠左**,對齊只作用在儲存格內容(2026-09-04 user 拍板)──
// 「header 的規格就是要一致,只有內容會置右」。表頭是結構標籤,一整列標題要對齊同一條左緣;
// 數值右對齊是為了讓位數在**資料之間**縱向比較,標題不是資料、不參與那個比較。
// 這條 2026-09-03 的第一版守的正好是相反的事(要求標題跟著儲存格跑到右邊),那是我未經拍板的
// 擅自改動,連同它一起撤回。現在拆成兩件各自可量的事實:
//   (a) 所有欄位的**標題左緣**落在同一條線(彼此差 ≤1.5px)—— 任何人再把 align 傳回表頭就會紅;
//   (b) 右對齊欄的**儲存格內容右緣**確實貼齊該 cell 的右內緣 —— 內容的對齊不能被順手拿掉。
await loadStory(`${BASE}/iframe.html?id=design-system-components-datatable-展示--with-pagination&viewMode=story`, '[role="columnheader"]')
const alignReport = await page.evaluate(() => {
  const textRect = (el) => {
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
    let n
    while ((n = w.nextNode())) {
      const t = n.textContent.trim()
      if (t) {
        const r = document.createRange()
        r.selectNodeContents(n)
        const b = r.getBoundingClientRect()
        if (b.width > 0) return { text: t.slice(0, 12), left: b.left, right: b.right }
      }
    }
    return null
  }
  const heads = [...document.querySelectorAll('[role="columnheader"]')]
  // **`role="cell"` 不是 `gridcell`**(2026-09-03 抓到:這條寫錯選擇器 → `row` 恆為 undefined →
  // 迴圈零次 → **一條紀錄都不產生,看起來就像通過**)。DataTable 的 body cell 一律是 `role="cell"`;
  // `gridcell` 只出現在 Calendar / DateGrid。下方另加「真的量到欄」守衛,防止再次空轉。
  const row = [...document.querySelectorAll('[role="row"]')].find((r) => r.querySelector(':is([role="cell"], [role="gridcell"])'))
  const cells = row ? [...row.querySelectorAll(':is([role="cell"], [role="gridcell"])')] : []
  return heads.slice(0, cells.length).map((h, i) => {
    const hb = h.getBoundingClientRect()
    const cb = cells[i].getBoundingClientRect()
    const cs = getComputedStyle(h)
    const ccs = getComputedStyle(cells[i])
    return {
      headJustify: cs.justifyContent,
      cellJustify: ccs.justifyContent,
      // 標題文字左緣相對於自己 cell 的左內緣 —— 用相對值才能跨欄比較(各欄起點不同)。
      headPadLeft: parseFloat(cs.paddingLeft) || 0,
      headTextOffset: (() => { const t = textRect(h); return t ? t.left - hb.left : null })(),
      cellPadRight: parseFloat(ccs.paddingRight) || 0,
      cellTextRightGap: (() => { const t = textRect(cells[i]); return t ? cb.right - t.right : null })(),
      text: (textRect(h) || {}).text,
    }
  })
})
let rightAligned = 0
for (const col of alignReport) {
  if (col.headTextOffset == null) continue
  // (a) 標題一律靠左 = 文字左緣距 cell 左緣 == 該 cell 的左內距(沒有被 justify 推走)
  const drift = Math.abs(col.headTextOffset - col.headPadLeft)
  record('I10', `表頭「${col.text}」靠左(不跟欄位 align 走)`, drift <= 1.5,
    `標題左緣距 cell 左緣 ${col.headTextOffset.toFixed(1)} vs 左內距 ${col.headPadLeft.toFixed(1)}(差 ${drift.toFixed(1)};>1.5 = 對齊又被傳回表頭)`)
  record('I10', `表頭「${col.text}」不使用 justify 對齊`, ['normal', 'flex-start', 'flow-start'].includes(col.headJustify),
    `justify-content=${col.headJustify}(表頭不得出現 flex-end / center)`)
  // (b) 右對齊欄的內容仍要貼齊右內緣(Chrome 159 起 flex-end 的計算值改叫 flow-end,兩個名字都認)
  if (['flex-end', 'flow-end'].includes(col.cellJustify) && col.cellTextRightGap != null) {
    rightAligned++
    const gap = Math.abs(col.cellTextRightGap - col.cellPadRight)
    record('I10', `右對齊欄「${col.text}」的儲存格內容仍貼齊右內緣`, gap <= 1.5,
      `內容右緣距 cell 右緣 ${col.cellTextRightGap.toFixed(1)} vs 右內距 ${col.cellPadRight.toFixed(1)}(差 ${gap.toFixed(1)})`)
  }
}
record('I10', '真的量到欄(否則上面的斷言是空轉)', alignReport.length > 0, `量到 ${alignReport.length} 欄`)
record('I10', '真的量到右對齊欄(瀏覽器換了計算值的名字時,上面 (b) 會整條不跑)', rightAligned > 0, `量到 ${rightAligned} 欄`)

// ── I11:欄寬「算一次」——header 與 body 讀同一個整數(2026-09-03 改為 AG Grid v33 模型)──
// 舊模型把分配交給 CSS flex,由瀏覽器在 header 與 body 兩個容器各跑一次,只要可用寬度差一點
// (捲軸、border、取整),`flex-grow:1` 就把差額平均攤到每一欄並逐欄累積(實測 7 欄增量恰為 15/7)。
// 新模型照 AG Grid v33:欄寬由 `distributeColumnWidths` 算一次,header cell 與 body cell 寫**同一個整數**,
// 容器寬差只會變成 header 尾端空白。這條驗的就是那個恆等式,順帶驗兩邊水平捲動範圍相等
// (header 內容尾端補了 `vScrollbarSpacer`,對應 AG Grid `CenterWidthFeature` 的 addSpacer)。
await loadStory(`${BASE}/iframe.html?id=design-system-components-datatable-展示--virtual-scroll&viewMode=story`, '[data-datatable-header-panel="center"]')
await recordSkeletonBandDom('虛擬捲動範例')
const widthReport = await page.evaluate(() => {
  const hp = document.querySelector('[data-datatable-header-panel="center"]')
  // 單盒結構(2026-12-14,照 AG Grid 37.0.0):表頭與列在同一個捲動盒裡,中間區是每一列裡的 lane —— 取第一條有列的 lane;
  // 捲動範圍兩邊共用一個盒子,「表頭可捲範圍」= 盒子的範圍 + 表頭中間區右緣超出列中間 lane 右緣的量(兩者右緣相同 = 範圍相等)
  const box = document.querySelector('[data-datatable-hscroll]')
  const rowsArea = box?.querySelector('[data-datatable-rows]')
  const bp = rowsArea ? [...rowsArea.querySelectorAll('[data-datatable-panel="center"]')].find((l) => l.querySelector('[role="row"]')) : document.querySelector('[data-datatable-panel="center"]')
  if (!hp || !bp) return null
  const inBox = !!rowsArea && box.contains(hp)
  const vProxyW = box?.parentElement?.querySelector('[data-datatable-vscroll-proxy]:not([data-overlay])')?.offsetWidth ?? 0
  const laneW = (side) => box?.querySelector(`[data-datatable-header-panel="${side}"]`)?.offsetWidth ?? 0
  const heads = [...hp.querySelectorAll('[role="columnheader"]')]
  const row = [...bp.querySelectorAll('[role="row"]')].find((r) => r.querySelector(':is([role="cell"], [role="gridcell"])'))
  const cells = row ? [...row.querySelectorAll(':is([role="cell"], [role="gridcell"])')] : []
  const n = Math.min(heads.length, cells.length)
  let worstWidth = 0
  let worstLeft = 0
  for (let i = 0; i < n; i++) {
    const h = heads[i].getBoundingClientRect()
    const c = cells[i].getBoundingClientRect()
    worstWidth = Math.max(worstWidth, Math.abs(h.width - c.width))
    worstLeft = Math.max(worstLeft, Math.abs(h.left - c.left))
  }
  const boxRange = inBox ? box.scrollWidth - box.clientWidth : 0
  return {
    columns: n,
    worstWidth,
    worstLeft,
    headerRange: inBox ? boxRange + (hp.getBoundingClientRect().right - bp.getBoundingClientRect().right) : hp.scrollWidth - hp.clientWidth,
    bodyRange: inBox ? boxRange : bp.scrollWidth - bp.clientWidth,
    sumWidths: cells.reduce((a, c) => a + c.getBoundingClientRect().width, 0),
    // 單盒結構:中間欄可分到的寬 = 捲動盒可視寬 − 左右釘選寬 − 佔版面的直向代理寬(元件 `centerBodyWidth` 同一條式子)
    bodyContentWidth: inBox ? box.clientWidth - laneW('left') - laneW('right') - vProxyW : bp.clientWidth,
    hasHorizontalOverflow: inBox ? boxRange > 0 : bp.scrollWidth > bp.clientWidth,
  }
})
if (!widthReport) {
  record('I11', 'center header/body panel 存在', false, 'panel selector 找不到')
} else {
  record('I11', '真的量到多欄(否則下面的斷言是空轉)', widthReport.columns >= 2, `量到 ${widthReport.columns} 欄`)
  record(
    'I11',
    `${widthReport.columns} 欄的 header 與 cell 寬度是同一個整數`,
    widthReport.worstWidth <= 0.01,
    `worst width delta ${widthReport.worstWidth.toFixed(3)}px`,
  )
  record(
    'I11',
    `${widthReport.columns} 欄的 header 與 cell 左緣全部重合`,
    widthReport.worstLeft <= 0.5,
    `worst left delta ${widthReport.worstLeft.toFixed(2)}px`,
  )
  if (!widthReport.hasHorizontalOverflow) {
    record(
      'I11',
      '沒有水平溢出時,欄寬總和正好填滿 body 內容寬',
      Math.abs(widthReport.sumWidths - widthReport.bodyContentWidth) <= 0.5,
      `Σ widths ${widthReport.sumWidths.toFixed(1)} vs body ${widthReport.bodyContentWidth}`,
    )
  }
}

await assertScrollStopKeys()

// I11 續:header 與 body 的水平捲動範圍相等(2026-10-13 搬過來):原本量在上面的 virtual-scroll @2600 寬 ——
// 那則 story 在這個寬度**根本沒有水平溢出**,0 比 0 是空轉(待辦總帳 Q2a 調查抓到),而且它沒開欄寬調整,
// 凸出的把手(多 3px)那一型結構上量不到。改量兩則**有欄寬調整**、在 900 寬下**真的有水平溢出**的表;沒有溢出 = 儀器失效(紅),不是通過。
// 兩邊範圍不等的後果:捲到最右端 header 落後 / 超前 —— 少一個捲軸寬(spacer 的那一半)或多凸出去的把手(clip 的那一半)。
{
  const prevViewport = page.viewportSize()
  await page.setViewportSize({ width: 900, height: 800 })
  for (const id of ['roadmap-all-in-one', 'column-resize']) {
    await loadStory(`${BASE}/iframe.html?id=design-system-components-datatable-展示--${id}&viewMode=story`, '[data-datatable-header-panel="center"]')
    const ranges = await page.evaluate(() => [...document.querySelectorAll('[data-datatable-hscroll]')].map((bp) => {
      const hp = bp.closest('[role="table"], [role="grid"]')?.querySelector('[data-datatable-header-panel="center"]')
      if (!hp) return null
      // 單盒結構(2026-12-14):表頭在捲動盒裡 —— 同上方 widthReport,表頭可捲範圍 = 盒子範圍 + 表頭中間區右緣超出列中間 lane 右緣的量
      const lane = bp.contains(hp) ? [...bp.querySelectorAll('[data-datatable-rows] [data-datatable-panel="center"]')].find((l) => l.querySelector('[role="row"]')) : null
      const body = bp.scrollWidth - bp.clientWidth
      return lane ? { header: body + (hp.getBoundingClientRect().right - lane.getBoundingClientRect().right), body } : { header: hp.scrollWidth - hp.clientWidth, body }
    }).filter(Boolean))
    if (ranges.length === 0) { record('I11', `${id}:儀器`, false, 'INSTRUMENT-FAIL 找不到表頭 / 表身中央區'); continue }
    ranges.forEach((r, i) => {
      if (!(r.body > 0)) { record('I11', `${id} 表 ${i + 1}:儀器`, false, `INSTRUMENT-FAIL 900 寬下沒有水平溢出(可捲 ${r.body})—— 這條斷言會空轉`); return }
      record('I11', `${id} 表 ${i + 1}:header 與 body 的水平捲動範圍相等(真的有水平溢出,可捲 ${r.body})`, Math.abs(r.header - r.body) <= 0.5, `header ${r.header} vs body ${r.body}`)
    })
  }
  await page.setViewportSize(prevViewport)
}

// ── I11c:「算一次」對**三個區**都成立(2026-09-03 補;原本 I11/I11b 只取 panel="center")──
// 對照 AG Grid v33:`HeaderCellCtrl.setupWidth` 與 `CellPositionFeature.onWidthChanged` **不分區**,
// left/center/right 一律寫同一個 `getActualWidth()`;釘選欄只是不參與 flex 分配,不是不走「算一次」。
// 沒有這條斷言時,釘選區可以整區退回舊的 CSS flex 模型而 CI 全綠(那正是 2026-09-03 對照抓到的
// 真缺陷:我先前只把 center 改成算一次)。
await loadStory(`${BASE}/iframe.html?id=design-system-components-datatable-展示--pinned-columns&viewMode=story`, '[data-datatable-panel="center"]')
const measureRegions = () => {
  const out = []
  for (const region of ['left', 'center', 'right']) {
    const hp = document.querySelector(`[data-datatable-header-panel="${region}"]`)
    const bp = document.querySelector(`[data-datatable-panel="${region}"]`)
    if (!hp || !bp) continue
    const heads = [...hp.querySelectorAll('[role="columnheader"]')]
    const row = [...bp.querySelectorAll('[role="row"]')].find((r) => r.querySelector(':is([role="cell"], [role="gridcell"])'))
    const cells = row ? [...row.querySelectorAll(':is([role="cell"], [role="gridcell"])')] : []
    const n = Math.min(heads.length, cells.length)
    let worstWidth = 0
    let worstLeft = 0
    // 釘選區每一欄還要帶回「模型事實」(缺陷 B,2026-09-05 稽核 2-02 補):只比「header 與 cell 同寬」抓不到
    // 釘選區退回舊 CSS flex 模型 —— 兩個面板寫同一個寬度時,兩邊 flex 各自分配的結果逐欄相同,寬度恆等式
    // 照樣成立。能區分模型的是 `columnSizeStyle` 的 resolvedWidth 出口寫的那組值:`flex: 0 0 w` + `width`
    // + `maxWidth` 都是同一個整數(舊模型是 `flex: 1 1 base`、沒有 maxWidth)。
    const pinned = []
    for (let i = 0; i < n; i++) {
      const h = heads[i].getBoundingClientRect()
      const c = cells[i].getBoundingClientRect()
      worstWidth = Math.max(worstWidth, Math.abs(h.width - c.width))
      worstLeft = Math.max(worstLeft, Math.abs(h.left - c.left))
      if (region !== 'center') {
        pinned.push({
          id: cells[i].getAttribute('data-column-id') || heads[i].getAttribute('data-column-id') || `#${i}`,
          width: c.width,
          headGrow: getComputedStyle(heads[i]).flexGrow,
          cellGrow: getComputedStyle(cells[i]).flexGrow,
          headW: heads[i].style.width, headMax: heads[i].style.maxWidth,
          cellW: cells[i].style.width, cellMax: cells[i].style.maxWidth,
        })
      }
    }
    out.push({ region, columns: n, worstWidth, worstLeft, pinned })
  }
  return out
}
const regionReport = await page.evaluate(measureRegions)
// 釘選欄的基準寬 = story 宣告的 `meta.width`(data-table.stories.tsx `baseColumns`:sku 100 / updatedAt 120;
// 兩支 story 都用 `columnsWithPrice`)。釘選欄不參與 flex 分配,解析寬就是 `round(meta.width)`(spec 不變條件 (6))。
const PINNED_BASE_WIDTH = { sku: 100, updatedAt: 120 }
// **不能無條件要求每區都有欄**(2026-09-03 抓到會誤紅):`rowActions` 也會產生右區,但那一格
// header 端是沒有 role 的 invisible 佔位 div、body 端才有 `role="cell"` → 右區 `n = 0`。
// 所以改成:有 columnheader 的區才斷言;並用**兩支 story 合起來**保證三區都真的被斷言過
// (`pinned-columns` 給 left+center,`row-drag-interactive` 有 `pinnedRightColumns` 給 right)。
const assertedRegions = new Set()
const recordRegions = (report, storyLabel) => {
  for (const r of report) {
    if (r.columns === 0) continue // 該區只有 rowActions 佔位格,沒有資料欄可比
    assertedRegions.add(r.region)
    record(
      'I11c',
      `${storyLabel} ${r.region} 區 ${r.columns} 欄的 header 與 cell 寬度是同一個整數`,
      r.worstWidth <= 0.01,
      `worst width delta ${r.worstWidth.toFixed(3)}px`,
    )
    record(
      'I11c',
      `${storyLabel} ${r.region} 區 ${r.columns} 欄的 header 與 cell 左緣全部重合`,
      r.worstLeft <= 0.5,
      `worst left delta ${r.worstLeft.toFixed(2)}px`,
    )
    for (const p of r.pinned) {
      record(
        'I11c',
        `${storyLabel} ${r.region} 區「${p.id}」header/cell 寫絕對整數、不參與 flex 分配(flex-grow 0 + maxWidth;缺陷 B)`,
        p.headGrow === '0' && p.cellGrow === '0'
          && p.headW !== '' && p.headW === p.headMax && p.cellW === p.cellMax && p.headW === p.cellW
          && Number.isInteger(p.width),
        `flex-grow head ${p.headGrow} / cell ${p.cellGrow};inline width/maxWidth head ${p.headW}/${p.headMax} cell ${p.cellW}/${p.cellMax};量到 ${p.width}(退回 flex 1 1 base 就會少 maxWidth)`,
      )
      const expected = PINNED_BASE_WIDTH[p.id]
      if (expected != null) {
        record(
          'I11c',
          `${storyLabel} ${r.region} 區「${p.id}」寬 === round(meta.width) = ${expected}`,
          Math.abs(p.width - expected) <= 0.01,
          `量到 ${p.width}px(釘選欄不參與分配,解析寬就是宣告值)`,
        )
      }
    }
  }
}
recordRegions(regionReport, '欄位釘選')

// 右釘選區:`row-drag-interactive`(列拖曳重排(含釘選欄))是全 repo 唯一帶 `pinnedRightColumns` 的 story。
await loadStory(`${BASE}/iframe.html?id=design-system-components-datatable-展示--row-drag-interactive&viewMode=story`, '[data-datatable-panel="center"]')
recordRegions(await page.evaluate(measureRegions), '列拖曳重排')

// 三區都必須真的被斷言過 —— 少一區就是「該區的欄寬可以整區退回舊模型而 CI 全綠」。
record(
  'I11c',
  'left / center / right 三區都真的被斷言過(否則該區沒人守)',
  ['left', 'center', 'right'].every((r) => assertedRegions.has(r)),
  `已斷言:${[...assertedRegions].sort().join('/') || '無'}`,
)

// ── I11b:造出「捲軸佔版面」後,上面的恆等式仍必須成立 ────────────────────────────
// 這支 story(height auto)自然狀態沒有垂直捲軸;而 Playwright headless 預設還會帶 `--hide-scrollbars`
// 把所有捲軸藏掉(啟動處已拿掉,見上方 launch 註解)。不管哪一種,補償分支都要靠刺激才走得到:
// 用一條 15px 透明右邊框造出與真捲軸同型的內容盒縮減(`clientWidth` 不含 border、`offsetWidth` 含)。
// 期望值一律寫「注入前 + 注入量」,真 gutter 存在時也成立。
const SIM_BORDER = 15
const simulated = await page.evaluate(async (border) => {
  // 2026-12-13 BL-011 第 2 步:表身唯一捲動盒 = [data-datatable-hscroll](面板不再是捲動盒);列從中間面板取
  const bp = document.querySelector('[data-datatable-hscroll]')
  const hp = document.querySelector('[data-datatable-header-panel="center"]')
  if (!bp || !hp) return null
  // 單盒結構(2026-12-14,照 AG Grid 37.0.0):表頭在捲動盒裡、原生捲軸藏起來,佔版面的直捲軸是盒子右側的直向代理(寬 = 傳統捲軸厚度,
  // 元件用 .dtScrollbarProbe 量);表頭的讓位條 = 代理上面那一格 [data-datatable-vscroll-start]。刺激改成「這台機器的捲軸是 15px 傳統捲軸」
  // (::-webkit-scrollbar 造 Windows 幾何,同 M32 儀器錨例 (e))+ 盒子壓矮到直向捲得動(ResizeObserver 因盒子變矮而響、元件重量)。
  const inBox = bp.contains(hp)
  const rowsHost = (inBox ? [...bp.querySelectorAll('[data-datatable-rows] [data-datatable-panel="center"]')].find((l) => l.querySelector('[role="row"]')) : bp.querySelector('[data-datatable-panel="center"]')) ?? bp
  const vProxyW = () => bp.parentElement?.querySelector('[data-datatable-vscroll-proxy]:not([data-overlay])')?.offsetWidth ?? 0
  const strip = () => inBox
    ? bp.parentElement?.querySelector('[data-datatable-vscroll-start]')?.offsetWidth ?? 0
    : bp.closest('[role="table"], [role="grid"]')?.querySelector('[data-datatable-header-vscroll-strip]')?.offsetWidth ?? 0
  const gutterNow = () => (inBox ? vProxyW() : bp.offsetWidth - bp.clientWidth)
  const baseline = gutterNow()
  // 缺陷 I 的橫軸 spacer:元件量的是 `header.clientWidth − body.clientWidth`,寫進 header 內層 wrapper 的
  // `minWidth = centerColsWidth + vScrollbarSpacer`;body 內層 wrapper 的 `minWidth = centerColsWidth`。
  // 兩個 inline 值相減就是 spacer 本身,注入後必須恰好長出 `border`。(以上是兩容器時代的寫法;單盒結構(BL-011)下
  // header 內層 = centerColsWidth、讓位改由讓位條承擔,見下方 I11b 最後兩條斷言。)
  const headInner = hp.firstElementChild
  const bodyInner = bp.querySelector(':scope > div:not([role="presentation"])')
  const spacerBefore = hp.clientWidth - bp.clientWidth
  const savedMaxHeight = bp.style.maxHeight
  let sim = null
  if (inBox) {
    sim = document.createElement('style')
    sim.textContent = `.dtScrollbarProbe::-webkit-scrollbar,[data-datatable-vscroll-proxy]::-webkit-scrollbar,[data-datatable-hscroll-proxy]::-webkit-scrollbar{width:${border}px;height:${border}px}`
    document.head.appendChild(sim)
    bp.style.maxHeight = '160px'
  } else bp.style.borderRight = `${border}px solid transparent`
  // **等收斂再量,不要用固定延遲**(2026-09-03:固定 250ms 會量在重排中途,CI 因此拿到
  // 「Σ 780 vs body 531」這種前後不一致的快照而誤紅)。改成輪詢到「欄寬總和連續兩次相同」為止。
  const sumNow = () => {
    const r = [...rowsHost.querySelectorAll('[role="row"]')].find((x) => x.querySelector(':is([role="cell"], [role="gridcell"])'))
    return r ? [...r.querySelectorAll(':is([role="cell"], [role="gridcell"])')].reduce((a, c) => a + c.getBoundingClientRect().width, 0) : 0
  }
  // 收斂條件同時看 header 內層 minWidth:欄寬總和在溢出時本來就不會變,只看它會太早判「穩定」。
  let last = ''
  let stable = 0
  for (let i = 0; i < 60 && stable < 2; i++) {
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
    await new Promise((r) => setTimeout(r, 50)) // 固定等待:輪詢間隔,等的是連續兩次相同
    const cur = `${Math.round(sumNow())}|${headInner ? headInner.style.minWidth : ''}|${strip()}|${hp.clientWidth}`
    stable = cur === last ? stable + 1 : 0
    last = cur
  }
  const heads = [...hp.querySelectorAll('[role="columnheader"]')]
  const row = [...rowsHost.querySelectorAll('[role="row"]')].find((r) => r.querySelector(':is([role="cell"], [role="gridcell"])'))
  const cells = row ? [...row.querySelectorAll(':is([role="cell"], [role="gridcell"])')] : []
  const n = Math.min(heads.length, cells.length)
  let worstWidth = 0
  let worstLeft = 0
  for (let i = 0; i < n; i++) {
    const h = heads[i].getBoundingClientRect()
    const c = cells[i].getBoundingClientRect()
    worstWidth = Math.max(worstWidth, Math.abs(h.width - c.width))
    worstLeft = Math.max(worstLeft, Math.abs(h.left - c.left))
  }
  const boxRange = bp.scrollWidth - bp.clientWidth
  const out = {
    baseline,
    gutter: gutterNow(),
    columns: n,
    worstWidth,
    worstLeft,
    // 單盒結構:同 I11 widthReport —— 表頭可捲範圍 = 盒子範圍 + 表頭中間區右緣超出列中間 lane 右緣的量
    headerRange: inBox ? boxRange + (hp.getBoundingClientRect().right - rowsHost.getBoundingClientRect().right) : hp.scrollWidth - hp.clientWidth,
    bodyRange: boxRange,
    sumWidths: cells.reduce((a, c) => a + c.getBoundingClientRect().width, 0),
    bodyContentWidth: bp.clientWidth,
    spacerBefore,
    spacerAfter: inBox ? hp.offsetWidth - parseFloat(headInner?.style.minWidth ?? 'NaN') : hp.clientWidth - bp.clientWidth,
    headInnerMin: headInner ? parseFloat(headInner.style.minWidth) : null,
    bodyInnerMin: bodyInner ? parseFloat(bodyInner.style.minWidth) : null,
    stripAfter: strip(),
  }
  if (sim) { sim.remove(); bp.style.maxHeight = savedMaxHeight } else bp.style.borderRight = ''
  return out
}, SIM_BORDER)
if (!simulated) {
  record('I11b', 'center header/body panel 存在', false, 'panel selector 找不到')
} else {
  record(
    'I11b',
    `造出佔版面的 ${SIM_BORDER}px(捲軸分支確實被走到)`,
    Math.abs(simulated.gutter - (simulated.baseline + SIM_BORDER)) <= 0.5,
    `baseline ${simulated.baseline} + ${SIM_BORDER} → 量到 ${simulated.gutter}`,
  )
  record('I11b', '真的量到多欄(否則下面的斷言是空轉)', simulated.columns >= 2, `量到 ${simulated.columns} 欄`)
  record(
    'I11b',
    '捲軸佔位時 header 與 cell 寬度仍是同一個整數',
    simulated.worstWidth <= 0.01,
    `worst width delta ${simulated.worstWidth.toFixed(3)}px`,
  )
  record(
    'I11b',
    '捲軸佔位時每欄左緣仍全部重合',
    simulated.worstLeft <= 0.5,
    `worst left delta ${simulated.worstLeft.toFixed(2)}px`,
  )
  // **2026-09-05 補回捲動範圍與 spacer 的斷言**(稽核 2-09 / 2-19)。2026-09-03 這裡曾寫「RO 看不到透明
  // 邊框造成的變化,所以元件不可能重量、這兩條恆為 false」而刻意不斷言;那個理由在缺陷 S 的寬度哨兵
  // (`width:100%`、0 高,I16 實測會跟著內容盒縮)進來之後已不成立 —— 哨兵的 border-box 真的變了,
  // RO 一定響,元件會重量、重繪。所以現在可以、也必須斷言:注入後 header 與 body 的水平捲動範圍仍相等
  // (缺陷 I 的橫軸 spacer 在 CI 終於有真閘;兩容器時代拿掉 `+ vScrollbarSpacer` 這裡就紅,單盒結構下沒有重量),
  // 且讓位恰好是「注入前的讓位 + 注入量」(兩容器時代量 header / body 內層 minWidth 之差,單盒結構改量讓位條寬)。
  record(
    'I11b',
    `注入 ${SIM_BORDER}px 後 header 與 body 的水平捲動範圍仍相等(缺陷 I 橫軸 spacer 真閘)`,
    Math.abs(simulated.headerRange - simulated.bodyRange) <= 0.5,
    `header ${simulated.headerRange} vs body ${simulated.bodyRange}(spacer ${simulated.spacerBefore} → ${simulated.spacerAfter})`,
  )
  // 2026-12-13 BL-011 第 2 步:表頭不再把讓位寬加進中間內層 minWidth,改成右面板之後一格讓位條
  // ([data-datatable-header-vscroll-strip]);它的寬必須恰好等於表身捲動盒此刻讓給直捲軸的寬(注入前 + 注入量)。
  record(
    'I11b',
    `表頭讓位條寬 === 表身捲動盒的直捲軸讓位寬(注入後恰好長 ${SIM_BORDER})`,
    Math.abs(simulated.stripAfter - simulated.gutter) <= 0.5,
    `讓位條 ${simulated.stripAfter} vs 捲動盒讓位 ${simulated.gutter}(注入前 ${simulated.baseline})`,
  )
  record(
    'I11b',
    `header 內層 minWidth === centerColsWidth(= Σ 中間欄寬;不含讓位)`,
    simulated.headInnerMin != null && Math.abs(simulated.headInnerMin - simulated.sumWidths) <= 0.5,
    `header inner ${simulated.headInnerMin} vs Σ 中間欄寬 ${simulated.sumWidths}`,
  )
}

// ── I13:分隔線必須真的「畫」出來,而且橫貫全表 / 頂天立地(2026-09-04)──
// 為什麼這一組要取像素、不能量版面:第一版 I13 比的是 `getComputedStyle(el, '::after').height`
// 與 border-box 高,兩者都是 255 → 斷言通過,但那條線被面板自己的 `overflow:hidden` 裁掉,
// **一個像素都沒畫出來**;同一版也完全沒有「捲動之後線還在不在」這個維度,而表頭底線當時
// 掛在捲動容器內,捲到底時右側 74% 沒有線。兩個真 bug 各自從版面量測的兩個盲點溜過去。
// 這正是 M32「pixel-quantified verify ≠ attribute existence」禁止的那一類,所以改成:
//   I13a 表頭底線沿底緣逐點取像素,scrollLeft=0 與 scrollLeft=max 兩種狀態都要整條一致
//   I13b 凍結邊界線從表頭頂到列區底(2026-12-13 起 = 表身捲動盒底 = 水平捲軸上緣;修前含讓給水平捲軸的那條帶)逐點取像素,整條一致
//   I13c 線色必須與旁邊的底色可分辨(擋掉「整條都沒畫,取樣點彼此當然一致」的退化通過)

// 最小 PNG 解碼(Chromium 螢幕擷取固定是 8-bit、非交錯;deviceScaleFactor=1 時 CSS px = 裝置 px)。
function decodePng(buf) {
  let off = 8 // 跳過簽章
  let w = 0, h = 0, colorType = 0
  const idat = []
  while (off < buf.length) {
    const len = buf.readUInt32BE(off)
    const type = buf.toString('ascii', off + 4, off + 8)
    const data = buf.subarray(off + 8, off + 8 + len)
    if (type === 'IHDR') {
      w = data.readUInt32BE(0); h = data.readUInt32BE(4)
      if (data[8] !== 8) throw new Error(`只支援 8-bit PNG,收到 ${data[8]}`)
      colorType = data[9]
      if (data[12] !== 0) throw new Error('只支援非交錯 PNG')
    } else if (type === 'IDAT') idat.push(data)
    else if (type === 'IEND') break
    off += 12 + len
  }
  const ch = colorType === 6 ? 4 : colorType === 2 ? 3 : 0
  if (!ch) throw new Error(`只支援 RGB/RGBA,colorType=${colorType}`)
  const raw = zlibInflate(Buffer.concat(idat))
  const out = Buffer.alloc(w * h * ch)
  const stride = w * ch
  for (let y = 0; y < h; y++) {
    const filter = raw[y * (stride + 1)]
    const line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1))
    for (let x = 0; x < stride; x++) {
      const a = x >= ch ? out[y * stride + x - ch] : 0          // 左
      const b = y > 0 ? out[(y - 1) * stride + x] : 0            // 上
      const c = x >= ch && y > 0 ? out[(y - 1) * stride + x - ch] : 0 // 左上
      let v = line[x]
      if (filter === 1) v += a
      else if (filter === 2) v += b
      else if (filter === 3) v += (a + b) >> 1
      else if (filter === 4) {
        const pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c)
        v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c
      }
      out[y * stride + x] = v & 0xff
    }
  }
  return { w, h, ch, data: out }
}
const dist = (a, b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2]))

await loadStory(`${BASE}/iframe.html?id=design-system-components-datatable-展示--pinned-columns&viewMode=story`, '[data-datatable-panel="center"]')
// 截圖只拍得到視窗裡的東西:視窗拉到整頁那麼高,兩張表才都整張在裡面(2026-12-22 run 51036597044:範例頁變高,第二張表的下半截落在
// 視窗外,取樣點讀到 undefined → 色差 NaN,被判成凍結線沒畫)。量完還原
const prevViewI13 = page.viewportSize()
const pageHeightI13 = await page.evaluate(() => Math.ceil(document.documentElement.scrollHeight))
if (pageHeightI13 > prevViewI13.height) {
  await page.setViewportSize({ width: prevViewI13.width, height: pageHeightI13 })
  await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))))
}

// 幾何:表頭列群組(底線的宿主)、列區外層(邊界線的宿主)、釘選面板寬。
const geom = await page.evaluate(() => {
  // 2026-12-13 BL-011 第 2 步:表身唯一捲動盒 [data-datatable-hscroll] 的父層 = 列區外層(同改之前中間面板的父層)
  const centers = [...document.querySelectorAll('[data-datatable-hscroll]')]
  return centers.map((c, i) => {
    const bodyWrap = c.parentElement
    const root = bodyWrap.parentElement
    const headRow = root.querySelector('[role="rowgroup"].dtHeaderRowGroup')
    const r = (el) => { const b = el.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height, right: b.right, bottom: b.bottom } }
    const hl = root.querySelector('[data-datatable-header-panel="left"]')
    const hr = root.querySelector('[data-datatable-header-panel="right"]')
    return {
      table: i,
      root: r(root),
      headRow: headRow ? r(headRow) : null,
      // 單盒結構(2026-12-14):表頭列群組在捲動盒裡、寬 = 整個可捲內容寬,看得到的只有盒子那一段 —— 底線只掃盒子可視範圍內那一段
      box: headRow && c.contains(headRow) ? r(c) : null,
      bodyWrap: r(bodyWrap),
      leftW: hl ? Math.round(hl.getBoundingClientRect().width) : 0,
      rightW: hr ? Math.round(hr.getBoundingClientRect().width) : 0,
      maxScroll: c.scrollWidth - c.clientWidth,
    }
  })
})

// 沿一條線逐點取像素,回傳「與第一點的最大色差」與「與旁邊底色的最小色差」。
const scanLine = (img, ox, oy, pts, refPts) => {
  const on = pts.map(([x, y]) => px(img, x - ox, y - oy))
  const off = refPts.map(([x, y]) => px(img, x - ox, y - oy))
  const drift = Math.max(...on.map((p) => dist(p, on[0])))
  const contrast = Math.min(...on.map((p, i) => dist(p, off[i])))
  // 取樣點落在截圖外 = 沒量到,不是線沒畫(照樣紅,但訊息要說對)
  const outside = [...on, ...off].filter((p) => p.some((v) => v === undefined)).length
  return { drift, contrast, n: on.length, outside }
}

// 「每張表都真的量到表頭底線」本身是一條斷言(2026-11-05 審查 D5 同族,M37 第八形「沒量到 ≠ 沒事」):
// 下方 `if (!g.headRow) continue` 遇到找不到表頭的表會把 I13a–c 整組靜默跳過 —— 結構一換、選擇器沒跟上,
// I13 就變成 0 條仍綠(PR #169 Q2b 那輪 invariants 3 份 log 的 I13 都是 0 條)。找不到就紅。
record('I13g', `pinned-columns 每張表都找得到表頭列群組(${geom.filter((g) => g.headRow).length} / ${geom.length})`,
  geom.length > 0 && geom.every((g) => g.headRow), '找不到表頭 = I13a–c 整組會被跳過(結構換代後選擇器沒跟上)')

for (const g of geom) {
  if (!g.headRow) continue
  const shot = async () => decodePng(await page.screenshot({ clip: { x: Math.floor(g.root.x), y: Math.floor(g.root.y), width: Math.ceil(g.root.w), height: Math.ceil(g.root.h) } }))
  const ox = Math.floor(g.root.x), oy = Math.floor(g.root.y)
  const N = 40
  const lerp = (a, b, i) => a + ((b - a) * i) / (N - 1)

  // 沒有水平捲動量時下面的 `scrollLeft=max` 那一態會被 `continue` 掉 —— 那正是表頭底線缺陷現形的狀態,
  // 不能靜默消失(2026-09-05 稽核 1-06 補;同 I11 / I11b 的「真的量到」守衛)。
  record('I13a', `表格 ${g.table} 真的有水平捲動量(否則 scrollLeft=max 那一態是空轉)`, g.maxScroll > 0, `maxScroll ${g.maxScroll}(story 在 2600px 視窗下已不溢出?)`)
  for (const state of ['scrollLeft=0', 'scrollLeft=max']) {
    if (state === 'scrollLeft=max' && g.maxScroll > 0) {
      await page.evaluate((i) => { const c = [...document.querySelectorAll('[data-datatable-hscroll]')][i]; c.scrollLeft = c.scrollWidth - c.clientWidth }, g.table)
      await untilSettled(page) // 等 scrollLeft 改動後的重繪(sticky / 底線跟著捲動重畫)
    } else if (state === 'scrollLeft=max') continue
    const img = await shot()
    // I13a 表頭底線:底緣那一列像素,從表格內緣左到內緣右(避開圓角 4px)
    const yLine = g.headRow.bottom - 1
    const onPts = [], offPts = []
    for (let i = 0; i < N; i++) {
      // 單盒結構:表頭列群組會跟著盒子橫捲(左緣可能在盒外),取「表頭列群組 ∩ 盒子」那一段;盒子位置不隨捲動變
      const x = g.box ? lerp(Math.max(g.box.x, g.headRow.x) + 4, Math.min(g.box.right, g.headRow.right) - 5, i) : lerp(g.headRow.x + 4, g.headRow.right - 5, i)
      onPts.push([x, yLine]); offPts.push([x, yLine - 4]) // 參照:表頭底色
    }
    const a = scanLine(img, ox, oy, onPts, offPts)
    record('I13a', `表格 ${g.table} 表頭底線整條畫得出來(${state},${a.n} 點)`, a.drift <= 12, `取樣點最大色差 ${a.drift}(>12 = 有一段沒畫;捲動時線若跟著內容走,右側會整段缺)`)
    record('I13c', `表格 ${g.table} 表頭底線與表頭底色可分辨(${state})`, a.contrast >= 4, `最小對比 ${a.contrast}(<4 = 整條都沒畫,取樣點當然彼此一致)`)
  }
  await page.evaluate((i) => { const c = [...document.querySelectorAll('[data-datatable-hscroll]')][i]; c.scrollLeft = 0 }, g.table)
  await untilSettled(page) // 等捲回 0 的重繪

  // I13b 凍結邊界線:從表頭頂掃到表身捲動盒底(= 水平捲軸上緣),整條必須同色
  // 2026-12-13 BL-011 第 2 步:原本「先在釘選面板注入 15px 透明下邊框造出讓位帶」那一步退場 —— 讓位帶(凹槽 + 補高邊框)整個機制已拿掉,
  // 水平捲軸改成表身下方一整條原生代理(跨過釘選區),凍結線停在它的上緣、不穿過(data-table.spec.md「三、三區域架構」)。
  // 這裡改驗:(1) 有傳統捲軸時代理真的在捲動盒正下方(否則「畫到捲軸上緣」那段掃的不是捲軸邊);(2) 線從表頭頂一路畫到捲動盒底;
  // 右線的位置 = 表頭右釘選區左緣(直捲軸在整表最右、右釘選區左邊,不再是列區外層右緣 − 右釘選寬)。
  const band = await page.evaluate((i) => {
    const c = [...document.querySelectorAll('[data-datatable-hscroll]')][i]
    const wrap = c.parentElement
    const root = wrap.parentElement
    const proxy = wrap.querySelector(':scope > [data-datatable-hscroll-proxy]')
    const hr = root.querySelector('[data-datatable-header-panel="right"]')
    const r = (el) => { const b = el.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height, right: b.right, bottom: b.bottom } }
    return {
      classic: !!proxy && !proxy.hasAttribute('data-overlay'),
      proxyTopGap: proxy ? +(proxy.getBoundingClientRect().top - c.getBoundingClientRect().bottom).toFixed(2) : null,
      root: r(root),
      bodyWrap: { ...r(wrap), bottom: c.getBoundingClientRect().bottom },
      rightX: hr ? hr.getBoundingClientRect().left : null,
    }
  }, g.table)
  if (band.classic) record('I13b', `表格 ${g.table} 水平捲軸(代理)緊貼表身捲動盒下緣(凍結線畫到的就是捲軸上緣)`, Math.abs(band.proxyTopGap) <= 0.5, `代理上緣 − 捲動盒下緣 = ${band.proxyTopGap}`)
  const img2 = decodePng(await page.screenshot({ clip: { x: Math.floor(band.root.x), y: Math.floor(band.root.y), width: Math.ceil(band.root.w), height: Math.ceil(band.root.h) } }))
  const ox2 = Math.floor(band.root.x), oy2 = Math.floor(band.root.y)
  const top = g.headRow.y + 2, bot = band.bodyWrap.bottom - 2
  for (const [side, lineX, refDx] of [
    ['left', band.bodyWrap.x + g.leftW - 1, -3],
    ['right', band.rightX, 3],
  ]) {
    if ((side === 'left' ? g.leftW : g.rightW) === 0) continue
    const onPts = [], offPts = []
    for (let i = 0; i < N; i++) {
      const y = lerp(top, bot, i)
      onPts.push([lineX, y]); offPts.push([lineX + refDx, y])
    }
    const b = scanLine(img2, ox2, oy2, onPts, offPts)
    record('I13b', `表格 ${g.table} ${side} 凍結邊界線從表頭頂畫到表身捲動盒底(水平捲軸上緣,${b.n} 點)`, b.drift <= 12, b.outside ? `${b.outside} 個取樣點落在截圖外 = 沒量到(表格不在視窗裡),不是線沒畫` : `取樣點最大色差 ${b.drift}(>12 = 有一段沒畫出來)`)
    record('I13c', `表格 ${g.table} ${side} 凍結邊界線與相鄰底色可分辨`, b.contrast >= 4, `最小對比 ${b.contrast}`)
  }
}
await page.setViewportSize(prevViewI13)

// ── I12:pinned 與 center 的可視列高必須一致(spec 六之二不變條件 (7))── 三區在同一個捲動盒裡、橫捲軸是盒外的代理,不用補高;這裡驗的是三區同一個捲動盒、可視列高與面板高一致。
// 與 I11b 同樣用透明邊框造出「捲軸佔位」:啟動已拿掉 Playwright 的 `--hide-scrollbars`,CI 現在有真 gutter,
// 這條注入在真 gutter 之上再加 15px,期望值寫成「注入前 + 注入量」(真 gutter 10 → 25),兩種環境都成立。
await loadStory(`${BASE}/iframe.html?id=design-system-components-datatable-展示--pinned-columns&viewMode=story`, '[data-datatable-panel="left"]')
const SIM_H_BORDER = 15
const pinnedReport = await page.evaluate(async (border) => {
  // 2026-12-13 BL-011 第 2 步:三個面板都在表身唯一的捲動盒([data-datatable-hscroll])裡,水平捲軸是盒外的代理 ——
  // 「釘選區補等高」這個補償不存在了,要保證的同一個性質(三區可視列高一致、捲到底三區同時到底)改成量:
  // 三個面板屬於同一個捲動盒、在盒的可視框內露出的高度相同;盒底被捲軸佔掉時(注入 15px 下邊框)三區一起少。
  const bodies = [...document.querySelectorAll('[data-datatable-hscroll]')]
  const idx = bodies.length > 1 ? 1 : 0
  const center = bodies[idx]
  if (!center) return null
  const left = center.querySelector('[data-datatable-panel="left"]')
  const mid = center.querySelector('[data-datatable-panel="center"]')
  const right = center.querySelector('[data-datatable-panel="right"]')
  if (!left || !mid) return null
  const hGutterBefore = center.offsetHeight - center.clientHeight
  center.style.borderBottom = `${border}px solid transparent`
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
  for (let i = 0; i < 12; i++) await new Promise((r) => requestAnimationFrame(r)) // 等重算那一輪(ResizeObserver → 重畫)跑完;用影格不用毫秒,機器慢只會等久一點
  const box = center.getBoundingClientRect()
  const clipTop = box.top + center.clientTop, clipBottom = clipTop + center.clientHeight
  const visible = (p) => { const r = p.getBoundingClientRect(); return Math.max(0, Math.min(r.bottom, clipBottom) - Math.max(r.top, clipTop)) }
  const out = {
    hGutterBefore,
    hGutter: center.offsetHeight - center.clientHeight,
    sameBox: [left, mid, right].filter(Boolean).every((p) => p.closest('[data-datatable-hscroll]') === center),
    centerVisible: visible(mid),
    leftVisible: visible(left),
    rightVisible: right ? visible(right) : null,
    maxScroll: [center.scrollHeight - center.clientHeight, center.scrollHeight - center.clientHeight, right ? center.scrollHeight - center.clientHeight : null],
    panelHeights: [left.offsetHeight, mid.offsetHeight, right ? right.offsetHeight : null],
  }
  center.style.borderBottom = ''
  return out
}, SIM_H_BORDER)
if (!pinnedReport) {
  record('I12', 'pinned + center body panel 存在', false, 'panel selector 找不到')
} else {
  record('I12', `造出佔版面的水平捲軸高度(hGutter = 注入前 + ${SIM_H_BORDER};補償分支確實被走到)`,
    Math.abs(pinnedReport.hGutter - (pinnedReport.hGutterBefore + SIM_H_BORDER)) <= 0.5,
    `注入前 ${pinnedReport.hGutterBefore} + ${SIM_H_BORDER} → 量到 ${pinnedReport.hGutter}px`)
  record(
    'I12',
    '三區都在同一個表身捲動盒裡(釘選區不需要補高;BL-011 第 2 步)',
    pinnedReport.sameBox,
    `sameBox ${pinnedReport.sameBox}`,
  )
  record(
    'I12',
    'pinned 與 center 的裁切邊以內可視列高一致(否則 pinned 會多露出一條列)',
    Math.abs(pinnedReport.leftVisible - pinnedReport.centerVisible) <= 0.5
      && (pinnedReport.rightVisible == null || Math.abs(pinnedReport.rightVisible - pinnedReport.centerVisible) <= 0.5),
    `left ${pinnedReport.leftVisible} / center ${pinnedReport.centerVisible} / right ${pinnedReport.rightVisible}`,
  )
  record(
    'I12',
    '三區可捲動量一致(補的空間不能藏住最後一列)',
    pinnedReport.panelHeights.every((h) => h == null || Math.abs(h - pinnedReport.panelHeights[1]) <= 0.5),
    `maxScroll ${JSON.stringify(pinnedReport.maxScroll)} / 面板高 ${JSON.stringify(pinnedReport.panelHeights)}`,
  )
}

// ── Output ──
console.log(`\n=== DataTable Invariants Test ===`)
console.log(`PASS: ${passes.length}`)
console.log(`FAIL: ${failures.length}\n`)
if (passes.length > 0) console.log(passes.join('\n'))
// ── I14:**自動行高的單行列高 == token**(2026-09-04 補;先前完全沒有閘門)──
// I7 只驗「固定行高 == token」,而自動行高是由內容反推高度,是另一條路徑 —— 它一路靜默多 2px:
// cell 垂直內距的公式假設「內容高 = 1lh」,但 view 態的內容載體(Field / Textarea 的 view × naked)
// 自帶 1px 透明上下框(read↔edit 零跳的幾何佔位),實際內容高是 1lh + 2px。固定行高把它吸收掉
// (高度被 h-table-row-* 釘死 + overflow-hidden),自動行高沒有可吸收的地方,於是 md 單行量到 42 而非 40。
// 公式補上扣框寬(當時寫 `- 1px`;2026-12-12 BL-447 起收進第一行盒 --table-first-line 的 2 × --field-border-width)後,這條把「單行 = token」變成可量的事實,任何人再把它拿掉就會紅。
await loadStory(`${BASE}/iframe.html?id=design-system-components-datatable-展示--row-auto-height-inline-edit&viewMode=story`, ':is([role="cell"], [role="gridcell"])')
for (const size of ['sm', 'md', 'lg']) {
  const r = await page.evaluate((sz) => {
    const t = document.querySelector('[role="table"]')
    const host = t.closest('[data-table-size]') || t
    const prev = host.getAttribute('data-table-size')
    host.setAttribute('data-table-size', sz)
    // token 是 rem,要先讓瀏覽器解析成 px,不能直接 parseFloat 字面值。
    const probe = document.createElement('div')
    probe.style.cssText = 'position:absolute;visibility:hidden'
    probe.style.height = getComputedStyle(t).getPropertyValue(`--table-row-${sz}`)
    t.appendChild(probe)
    const tokenPx = probe.getBoundingClientRect().height
    probe.remove()
    // 2026-12-04(BL-168 (4),規劃檔 5.2):原本取「最矮的列」、容差 ±1 —— 最後一列沒有分隔線,永遠是 x,每列 +1px 量不到。
    // 改成**每一列**的框高 = 模型值 ±0.5:取大者(x, 最高那一格的內容 + 上內距 + 下內距 + 這一列的下分隔線)(BL-168 (1) 起分隔線含在列高裡;
    // 2026-12-12 BL-447 起上下內距各扣半條線寬、上下相等 —— data-table.spec.md「四、行高模式」)。內容高 = 格高 − 實際上下內距(不拿格高本身代替內容 + 內距,
    // 列上多出來的任何高度 —— 內距、框、外距 —— 都會讓框高 ≠ 模型值)。上下內距分開量、不拿上內距 × 2 代替(修前模型寫死「內容 + 2 × 上內距」,
    // 上下不等的 0.5px 正好被 ±0.5 放過);另驗每一格上內距 = 下內距(下一條)。
    const rows = [...t.querySelectorAll('[role="row"]')].filter((x) => x.querySelector(':is([role="cell"], [role="gridcell"])'))
    const measured = rows.map((row) => {
      const h = row.getBoundingClientRect().height
      const bb = parseFloat(getComputedStyle(row).borderBottomWidth) || 0
      let content = 0; let pads = null; const asym = []
      for (const cell of row.querySelectorAll(':is([role="cell"], [role="gridcell"])')) {
        if (cell.closest('[role="row"]') !== row) continue
        const cs = getComputedStyle(cell)
        const pt = parseFloat(cs.paddingTop) || 0; const pb = parseFloat(cs.paddingBottom) || 0
        content = Math.max(content, cell.getBoundingClientRect().height - pt - pb)
        if (pt > 0 || pb > 0) {
          pads = pads == null ? pt + pb : Math.max(pads, pt + pb)
          if (Math.abs(pt - pb) > 0.01) asym.push(`${cell.getAttribute('data-column-id') ?? '?'} ${pt}/${pb}`)
        }
      }
      const model = Math.max(tokenPx, content + (pads ?? 0) + bb)
      return { h, model, bb, asym, padded: pads != null }
    })
    if (prev) host.setAttribute('data-table-size', prev)
    return { tokenPx: +tokenPx.toFixed(2), rows: measured.map((m) => ({ h: +m.h.toFixed(2), model: +m.model.toFixed(2), bb: m.bb, asym: m.asym, padded: m.padded })) }
  }, size)
  const wrong = r.rows.map((row, i) => ({ ...row, i })).filter((row) => Math.abs(row.h - row.model) > 0.5)
  record('I14', `自動行高每一列框高 @${size} == 取大者(--table-row-${size} ${r.tokenPx}px, 內容 + 上內距 + 下內距 + 分隔線)(±0.5;量到 ${r.rows.length} 列)`,
    r.rows.length >= 2 && wrong.length === 0,
    r.rows.length < 2 ? `只量到 ${r.rows.length} 列(儀器)` : `${wrong.map((row) => `r${row.i} ${row.h}(應 ${row.model},分隔線 ${row.bb})`).join(' | ')}(多出來的高度 = 列上有內容與內距以外的東西;2026-09-04 的 2px 是內容載體的透明框沒被 cell-py 公式扣掉)`)
  const lopsided = r.rows.map((row, i) => ({ ...row, i })).filter((row) => row.asym.length > 0)
  const paddedRows = r.rows.filter((row) => row.padded).length
  record('I14', `自動行高 @${size}:每一格上內距 = 下內距(±0.01;量到 ${paddedRows} 列有內距的格)`,
    paddedRows >= 2 && lopsided.length === 0,
    paddedRows < 2 ? `只量到 ${paddedRows} 列有內距(儀器失效)` : lopsided.map((row) => `r${row.i}(分隔線 ${row.bb}):${row.asym.slice(0, 3).join('、')}`).join(' | '))
}

// ── I14(2026-11-28 擴,BL-045):**每一格的第一行同一條線**(data-table.spec.md「四、行高模式」第一行規則)──
// 上面那段只量一則讀者範例的「最矮列 ≈ token」,容差 1、只看 string 格撐出來的列 —— 下拉 / 日期 / 勾選框 / 標籤 / 操作鈕 /
// 選取格 / 展開箭頭 / 自訂格各偏 0.5–4.5px 它都綠(研究 research-table-alignment-2026-11-28 第二、三節)。
// 這裡用 test-only 夾具「第一行對齊夾具」(_first-line-fixture.tsx;組合經網址參數 tblcfg 換)量整個矩陣:
//   13 種註冊格(唯讀 + 可編輯)、自訂字 / 圖示 + 字、公開第一行寫法(DataTableCellContent:頭像 + 名字 + email、24px Tag / 頭像 / xs 鈕)、
//   選取(多選 / 單選)、巢狀展開箭頭、列操作、釘選左右、拖曳、寬鬆密度、空的多行文字格、錯誤列、多列 Tag,× sm / md / lg。
// 斷言:(a) 每一格第一行中線 = 看得到的區域中線 (標準列高 − 這一列的下分隔線) ÷ 2(±0.1;2026-12-12 BL-447 起,修前比 x ÷ 2、±0.5 —— 有分隔線的列
//           內容低 0.5 剛好卡在容差上放過);字在控件裡 —— Tag 的字、按鈕的字 —— 量控件;字在控件外 —— 人員格、頭像 + 名字 —— 字與控件兩個都量;
//       (b) 單行的列:列高 = 標準列高(分隔線含在裡面,±0.5),三區同高;(c) 每一格上內距 = 下內距。
// 對照組(M32,實跑):91a56393 現行碼紅(下拉 −1、勾選框 −3.5、操作鈕列 42、多行列選取格 +21、空多行文字格列 20);修後綠;
// 拿掉第一行盒的最小高(FIRST_LINE_BOX 的 min-h)再紅。
const FL_TYPED = ['t_string', 't_number', 't_currency', 't_date', 't_time', 't_select', 't_selecttag', 't_multi', 't_person', 't_multiperson', 't_bool', 't_switch', 't_url', 't_title']
const firstLineCases = (size) => [
  // t_titlewrap(BL-755):換行的可開啟標題兩行時第一行跟同列別格同高 —— 唯讀組是缺陷面(修前 LinkInput 不包外殼那一支沒有上下透明框,−1.00)、可編輯組是對照面
  ['註冊格唯讀(多行列混排)', { size, hug: true, cols: [...FL_TYPED, 't_wrap', 't_titlewrap'], rows: 'mixed', rowCount: 3, width: 2520 }],
  ['註冊格可編輯(多行列混排)', { size, hug: true, cols: [...FL_TYPED, 't_wrap', 't_titlewrap'], rows: 'mixed', rowCount: 3, width: 2520, editable: true, inlineEdit: true }],
  ['註冊格可編輯(全單行)', { size, hug: true, cols: FL_TYPED, rows: 'single', rowCount: 2, width: 2300, editable: true, inlineEdit: true }, { single: true }],
  ['自訂字 / 圖示 + 字', { size, hug: true, cols: ['c_prim', 'c_span', 'c_flex', 'c_itemprefix', 'c_num', 't_wrap'], rows: 'mixed', rowCount: 3 }],
  ['公開第一行寫法(兩行內容)', { size, hug: true, cols: ['f_assignee', 'f_avatar', 'f_tag', 'f_btn', 'c_span', 't_wrap'], rows: 'mixed', rowCount: 3, width: 1400 }],
  ['公開第一行寫法(全單行)', { size, hug: true, cols: ['f_avatar', 'f_tag', 'f_btn', 'c_span'], rows: 'single', rowCount: 2 }, { single: true }],
  ['選取 + 拖曳 + 巢狀 + 釘選左右 + 列操作', { size, hug: true, cols: ['t_string', 't_select', 't_bool', 't_person', 't_multi', 't_currency', 'c_span', 't_wrap'], rows: 'mixed', rowCount: 3, selectable: 'multi', drag: true, nested: true, pinLeft: ['t_string'], pinRight: ['t_currency'], actions: 2, editable: true, inlineEdit: true, width: 1700 }],
  ['單選選取', { size, hug: true, cols: ['t_string', 't_wrap'], rows: 'mixed', rowCount: 3, selectable: 'single' }],
  ['列操作 + 釘選(全單行)', { size, hug: true, cols: ['t_string', 't_select', 't_currency'], rows: 'single', rowCount: 3, actions: 2, pinLeft: ['t_string'] }, { single: true }],
  ['多列 Tag(換行)', { size, hug: true, cols: ['t_string', 't_multiwrap', 't_multi'], rows: 'mixed', rowCount: 3, width: 700 }],
  ['寬鬆密度', { size, hug: true, cols: ['t_string', 't_select', 't_bool', 'c_span', 't_wrap'], rows: 'mixed', rowCount: 3, density: 'lg', selectable: 'multi', actions: 1 }],
  ['空的多行文字格', { size, hug: true, cols: ['t_wrap'], rows: 'single', rowCount: 2, emptyNote: true, editable: true, inlineEdit: true }, { single: true }],
  ['錯誤訊息列', { size, hug: true, cols: ['t_string', 't_select', 't_currency', 'c_span'], rows: 'single', rowCount: 4, errors: true, editable: true, inlineEdit: true }],
]
/**
 * 「字」的第一行中線量**行盒**中線,不量字面盒中線(2026-12-02,驗證者 fable-r7/framing-i50.md;CI Linux 第一次跑 I50 紅 2 條的根因之一)。
 * `Range.getClientRects()` 給的是字型的字面盒(上緣 = 基線 − 上升高度、下緣 = 基線 + 下降高度);行高減字面盒高是奇數時,瀏覽器把字面盒放進行盒會差半個像素
 * —— 本機字型 14px 字面盒 17、行高 21(差 4,對稱);CI 容器的字型、Arial、Georgia 字面盒 16(差 5,偏上 0.5)。行盒的位置只看行高與版面,跟字型無關。
 * 做法:行盒中線 = 字面盒中線 − 這個字型在行盒裡的偏移。偏移用一個看不見的探針量:區塊的字型 / 行高取那段文字最近的非行內祖先的計算後樣式,
 * 裡面放一個行內元素(字型 / 行高取文字父元素的計算後樣式)放那段文字本身;偏移 = 探針裡字面盒中線 − 探針區塊中線。同一組樣式 + 文字只量一次(快取)。
 * 探針量不到(字面盒或區塊高 0)= NaN → 呼叫端判儀器失效,不當成偏移 0。通過那一行印出量到的偏移(CI 紀錄看得出探針有在作用)。
 * 用在 measureFirstLines 的「字」(I14)、measureStandardRows 的 firstTextMid(I50 / I51 / I52),與進編輯前後的位移(I1-4,firstLineEditProbe / overlayEditorProbe):
 * I1-4 檢視量字、編輯量輸入框的內容盒(= 行盒),兩邊量法不同,所以字也要扣(2026-12-12 BL-447 容差收到 ≤0.1 時補;修前「同一格兩個狀態相減,不用扣」不成立)。
 */
const installLineBoxProbe = () => {
  if (window.__dtLineBox) return
  const cache = new Map()
  const isInline = (el) => { const d = getComputedStyle(el).display; return /^inline/.test(d) && !/^inline-(block|flex|grid|table)/.test(d) }
  const blockOf = (el) => { let e = el; while (e && isInline(e)) e = e.parentElement; return e ?? el }
  // 探針放的是**那段文字本身**(前 24 個字),不是固定的樣本字:字型堆疊沒有的字會換備用字型,備用字型的上升 / 下降不同,
  // 用同一段字才與格子裡用到的字型一致(【AI 推導】;這一項沒有單獨量到差別,下一段的 font 簡寫才是實量到的原因)。快取鍵含文字。
  // 字型逐項抄(不用 `font` 簡寫):計算後的 `font` 簡寫表達不了 font-variant-numeric 等,遇到 tabular-nums 的格子(時間 / 數字)會回空字串,
  // 探針就落回頁面預設字型 —— 2026-12-02 實作者實量,lg 的時間格 / 數字格因此量出 −0.5,那幾格的區塊盒與字面盒中線其實都正好 24.00。
  const fontCss = (cs) => `font-family:${cs.fontFamily};font-size:${cs.fontSize};font-weight:${cs.fontWeight};font-style:${cs.fontStyle};font-stretch:${cs.fontStretch};font-variant-numeric:${cs.fontVariantNumeric};line-height:${cs.lineHeight}`
  const offsetOf = (parent, text) => {
    const bs = fontCss(getComputedStyle(blockOf(parent))); const ps = fontCss(getComputedStyle(parent)); const sample = String(text ?? '').trim().slice(0, 24) || 'Hg'
    const key = `${bs}|${ps}|${sample}`
    if (cache.has(key)) return cache.get(key)
    const b = document.createElement('div'); b.style.cssText = `position:absolute;visibility:hidden;white-space:nowrap;margin:0;padding:0;border:0;${bs}`
    const s = document.createElement('span'); s.style.cssText = ps; s.textContent = sample
    b.appendChild(s); document.body.appendChild(b)
    const range = document.createRange(); range.selectNodeContents(s.firstChild)
    const g = [...range.getClientRects()].find((r) => r.width > 0 && r.height > 0); const bb = b.getBoundingClientRect(); b.remove()
    const d = g && bb.height > 0 ? (g.top + g.bottom) / 2 - (bb.top + bb.bottom) / 2 : NaN
    cache.set(key, d); return d
  }
  window.__dtLineBox = { offsetOf, seen: () => [...new Set([...cache.values()].map((v) => (Number.isFinite(v) ? Math.round(v * 100) / 100 : 'NaN')))] }
}
/** 通過那一行印出的字型偏移(例:「字型偏 0」「字型偏 -0.5」);量不到的探針另列 */
const fontOffsetNote = (m) => `字型偏 ${(m.lineOffsets ?? []).join(' / ') || '(沒量)'}`
/** 字型偏移探針量不到 → 儀器失效的原因;量得到 → '' */
const lineProbeProblem = (m) => (m.lineProbeFails?.length ? `儀器失效:字型偏移探針量不到(${m.lineProbeFails.slice(0, 4).join('、')})` : '')
/** 在頁面裡量:每一列(三區合併)的列高、分隔線、每一格第一行中線(相對列頂;「字」量行盒中線,見 installLineBoxProbe)。 */
const measureFirstLines = async () => { await page.evaluate(installLineBoxProbe); return page.evaluate(() => {
  const lineBox = window.__dtLineBox; const lineProbeFails = []
  const root = document.querySelector('[data-first-line-fixture]')
  const r2 = (n) => Math.round(n * 100) / 100
  const visible = (el) => { const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden') return false; let o = 1; for (let e = el; e && e !== root; e = e.parentElement) o *= Number(getComputedStyle(e).opacity); return o > 0.01 }
  const CTL = 'button, [role="checkbox"], [role="switch"], [role="radio"], img, svg, [data-avatar-size], [data-tag-root], input, textarea'
  const firstText = (cell) => {
    const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT); let n
    while ((n = walker.nextNode())) {
      if (!n.textContent?.trim()) continue
      const p = n.parentElement
      if (!p || !visible(p) || p.closest('[role="alert"], [data-dt-cell-error], .sr-only')) continue
      const range = document.createRange(); range.selectNodeContents(n)
      const rects = [...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0)
      if (rects.length) return { node: n, rect: rects.reduce((a, b) => (b.top < a.top - 0.5 ? b : a), rects[0]) }
    }
    return null
  }
  const firstCtl = (cell) => {
    for (const el of cell.querySelectorAll(CTL)) {
      if (!visible(el) || el.closest('[role="alert"], [data-dt-cell-error]')) continue
      const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue
      const outer = el.parentElement?.closest(CTL); if (outer && cell.contains(outer)) continue
      return { el, rect: r }
    }
    return null
  }
  const table = root.querySelector('[role="table"], [role="grid"]')
  const size = table.closest('[data-table-size]')?.getAttribute('data-table-size')
  const probe = document.createElement('div'); probe.style.cssText = 'position:absolute;visibility:hidden'
  probe.style.height = getComputedStyle(table).getPropertyValue(`--table-row-${size}`); table.appendChild(probe)
  const tokenPx = probe.getBoundingClientRect().height; probe.remove()
  const rows = new Map()
  for (const rowEl of root.querySelectorAll('[role="row"][data-row-index]')) {
    const idx = Number(rowEl.getAttribute('data-row-index'))
    const rr = rowEl.getBoundingClientRect()
    if (!rows.has(idx)) rows.set(idx, { idx, bb: parseFloat(getComputedStyle(rowEl).borderBottomWidth) || 0, heights: [], marks: [], need: 0, asym: [], padded: 0 })
    const e = rows.get(idx); e.heights.push(r2(rr.height))
    for (const cell of rowEl.children) {
      if (!/^(cell|gridcell)$/.test(cell.getAttribute('role') ?? '')) continue
      // 模型值(BL-168 (3),規劃檔 5.9 第 1 條;2026-12-12 BL-447):這一格要的列高 = 格裡排版中的子元素(不含絕對定位)自己的高 + 上內距 + 下內距 + 這一列的下分隔線。
      // 量子元素自己的框,不量格高:列被釘高、超出隱藏時格子跟著被壓,子元素照樣是內容的高 → 模型值 > 列高 → 紅(對照組見 test-data-table-invariants ㉗)。
      // 刻意溢出的東西(第一行槽裡的 24px 鈕上下各溢出 1px)不在子元素的框裡,不會被算進來。上下內距分開量(修前寫死 2 × 上內距)。
      { const ccs = getComputedStyle(cell); const pt = parseFloat(ccs.paddingTop) || 0; const pb = parseFloat(ccs.paddingBottom) || 0; let kid = 0
        for (const k of cell.children) { const kcs = getComputedStyle(k); if (/^(absolute|fixed)$/.test(kcs.position) || kcs.display === 'none') continue; kid = Math.max(kid, k.getBoundingClientRect().height) }
        e.need = Math.max(e.need, r2(kid + pt + pb + e.bb))
        if (pt > 0 || pb > 0) { e.padded++; if (Math.abs(pt - pb) > 0.01) e.asym.push(`${cell.getAttribute('data-column-id') ?? '列操作'} ${r2(pt)}/${r2(pb)}`) } }
      const col = cell.getAttribute('data-column-id') ?? '列操作'
      const t = firstText(cell); const c = firstCtl(cell)
      // 可開啟的文字 / 網址的按鈕(data-link-stretch)是整段字的外框:字換成兩行時它的中線在兩行中間 —— 那種格量字的第一行行盒,不量按鈕(BL-755)
      const textInCtl = t && c && c.el.contains(t.node) && !c.el.matches('[data-link-stretch]')
      if (t && !textInCtl) {
        // 行盒中線 = 字面盒中線 − 字型偏移(installLineBoxProbe);量不到 → 這一處記成儀器失效,不當成偏移 0
        const off = lineBox.offsetOf(t.node.parentElement, t.node.textContent)
        if (Number.isFinite(off)) e.marks.push({ col, what: '字', mid: r2((t.rect.top + t.rect.bottom) / 2 - off - rr.top) })
        else lineProbeFails.push(`r${idx} ${col}`)
      }
      // 控件也要在第一行:字在控件裡、格裡沒有字,或它本身就是第一行的一員(頭像 / 勾選框 / 開關 / 單選鈕 / Tag / 巢狀展開箭頭)
      if (c && (textInCtl || !t || c.el.matches('[data-avatar-size], [role="checkbox"], [role="switch"], [role="radio"], [data-tag-root], button[aria-expanded]'))) {
        e.marks.push({ col, what: c.el.matches('[data-tag-root]') ? 'Tag' : c.el.matches('[data-avatar-size]') ? '頭像' : c.el.matches('button[aria-expanded]') ? '展開箭頭' : c.el.getAttribute('role') ?? c.el.tagName.toLowerCase(), mid: r2((c.rect.top + c.rect.bottom) / 2 - rr.top) })
      }
    }
  }
  return { tokenPx: r2(tokenPx), rows: [...rows.values()], lineOffsets: lineBox.seen(), lineProbeFails }
}) }
for (const size of ['sm', 'md', 'lg']) {
  for (const [label, cfg, opts = {}] of firstLineCases(size)) {
    await loadStory(firstLineUrl(cfg), '[data-first-line-fixture] [role="row"][data-row-index]')
    const m = await measureFirstLines()
    // 看得到的區域中線(2026-12-12 BL-447,data-table.spec.md「四、行高模式」):每一列各自 (x − 那一列的下分隔線) ÷ 2,最後一列沒有分隔線 = x ÷ 2
    const target = (row) => (m.tokenPx - row.bb) / 2
    const off = m.rows.flatMap((row) => row.marks.filter((k) => Math.abs(k.mid - target(row)) > 0.1).map((k) => `r${row.idx} ${k.col} ${k.what} ${(k.mid - target(row)).toFixed(2)}`))
    const marks = m.rows.reduce((n, row) => n + row.marks.length, 0)
    const probeBad = lineProbeProblem(m)
    const worst = Math.max(0, ...m.rows.flatMap((row) => row.marks.map((k) => Math.abs(k.mid - target(row)))))
    record('I14', `${size} ${label}:每一格第一行中線 = 看得到的區域中線 (標準列高 − 分隔線) ÷ 2(±0.1;量到 ${marks} 處;最大差 ${worst.toFixed(2)};${fontOffsetNote(m)})`, !probeBad && marks > 0 && off.length === 0,
      probeBad || (marks === 0 ? '一處都沒量到(夾具沒渲染或選擇器失效,不是通過)' : `偏離:${off.slice(0, 12).join(' | ')}${off.length > 12 ? ` …共 ${off.length} 處` : ''}`))
    const lopsided = m.rows.filter((row) => row.asym.length > 0).map((row) => `r${row.idx}(分隔線 ${row.bb}):${row.asym.slice(0, 4).join('、')}`)
    const padded = m.rows.reduce((n, row) => n + row.padded, 0)
    record('I14', `${size} ${label}:每一格上內距 = 下內距(±0.01;量到 ${padded} 格有內距)`, padded > 0 && lopsided.length === 0,
      padded === 0 ? '一格有內距的都沒量到(儀器失效)' : lopsided.slice(0, 8).join(' | '))
    const spreads = m.rows.filter((row) => Math.max(...row.heights) - Math.min(...row.heights) > 0.5).map((row) => `r${row.idx} ${row.heights.join('/')}`)
    record('I14', `${size} ${label}:同一列各區等高`, spreads.length === 0, spreads.join(' | '))
    // 列高只有一套(BL-168 (3);規劃檔 5.9 第 1 條):每一列框高 = 取大者(x, 內容 + 上內距 + 下內距 + 分隔線)±0.5,單行到多行同一條(夾具的 hug 鍵已不影響畫面)
    const offModel = m.rows.filter((row) => Math.abs(Math.max(...row.heights) - Math.max(m.tokenPx, row.need)) > 0.5).map((row) => `r${row.idx} ${Math.max(...row.heights)}(應 ${Math.max(m.tokenPx, row.need)})`)
    record('I14', `${size} ${label}:每一列框高 = 取大者(${m.tokenPx}, 內容 + 上內距 + 下內距 + 分隔線)(±0.5;量到 ${m.rows.length} 列)`, m.rows.length > 0 && offModel.length === 0, m.rows.length ? offModel.join(' | ') : '沒有列')
    if (opts.single) {
      // BL-168 (1) 起分隔線含在列高裡:單行列高 = x,有沒有分隔線都一樣(修前算式是「列高 − 分隔線 = x」)
      const wrong = m.rows.filter((row) => Math.abs(Math.max(...row.heights) - m.tokenPx) > 0.5).map((row) => `r${row.idx} ${Math.max(...row.heights)}(分隔線 ${row.bb})`)
      record('I14', `${size} ${label}:單行列高 = --table-row-${size}(${m.tokenPx}px,分隔線含在裡面)`, m.rows.length > 0 && wrong.length === 0, wrong.length ? wrong.join(' | ') : '沒有列')
    }
  }
}

// ── I50–I52(2026-12-01,BL-159):標準列高 `standardRowHeight` 與整列置中 `verticalAlign`(data-table.spec.md「四、行高模式」)──
// 期望值由這裡從參數算(標準密度 = 傳入值、寬鬆密度 + 8、小於 32 夾到 32 / 寬鬆 40),不從頁面讀 token 回推(M37:被驗的值不能拿來當答案)。
// I50 標準列高:單行列高 = x(分隔線含在裡面);上下內距相等 = (x − 一行字高 − 2 × 框寬 − 這一列的分隔線) ÷ 2;
//     每一格第一行中線 = 看得到的區域中線 (x − 分隔線) ÷ 2(2026-12-12 BL-447 起;修前 = x ÷ 2,有分隔線的列內容低 0.5);
//     表頭不跟 x(2026-12-10,0.1.0-beta.162):傳了 x 的表,三區每一個表頭列的高、表頭格的高與上內距 = 同尺寸同密度沒傳 x 的那張表
//     (= 尺寸 × 密度那一檔;user 2026-12-10「…table header 的padding似乎不用跟著 table body row走,否則變得好高…」,修前表頭 = x);
//     虛擬捲動估計值 = x(60 列 × x 的捲動總高,只掛上幾列時估計值錯了就會差;另在 Dialog 裡掛載一次 —— 掛載時對話框正在進場縮放);
//     x 太小 → 夾到下限;表格格子裡的表格各用自己的 x(外層傳了、內層沒傳 → 內層照自己的檔);拖曳影子的列高 = 被拖那一列。
// I51 整列置中:各格內容、選取勾選框、列尾操作、展開箭頭的中線 = 列中線(看得到的區域中線 (列高 − 分隔線) ÷ 2,±0.1;BL-447 起);同一張表明寫 top 時至少一格偏離(儀器對照:量得出差別);
//     列高跟對齊無關:同一張表明寫 top / middle 逐列等高,全部單行的表每一格第一行中線也相同;不寫 verticalAlign = 自動:
//     沒有擋因的表 = 明寫 middle(2026-12-01 預設改成自動;「不寫」不再等於靠上,凡是要靠上的對照一律明寫 top)。
// I52 擋下的兩種表(可編輯欄 / 換行欄)不寫 verticalAlign → 照第一行規則畫 = 明寫 top;明寫 middle:可編輯的表退回第一行規則
//     (每一格第一行中線 = (x − 分隔線) ÷ 2),有換行欄的表照做置中(2026-12-11 BL-428 user 選甲;各格內容中線 = 列中線);
//     格子錯誤逐列(BL-168 (8)):置中的表只有此刻有錯的那一列照第一行規則,其他列逐像素不動(sm / md / lg、三區);
//     判定的純函式 lib/vertical-align.ts(擋因 middleAlignBlockedBy、三態決議 resolveVerticalAlign、警告字句 middleAlignWarning、逐列 resolveRowVerticalAlign)
//     跑判定表 + 突變對照組 + 呼叫端(data-table.tsx 真的拿它們決定整張表 / 每一列的對齊與警不警告)。
// 開發時提醒(BL-429 起一律經 lib/dev-warnings.ts 的出口 dsDevWarn):只在非正式建置跑(2026-12-11 協調者採乙案),靜態 Storybook 是正式建置、
//     一則都不做 —— I52「提醒收集」另開閘自己建的開發模式 Storybook、網址帶 dsdevwarn 時在頁面程式之前放收集器記下每一則,其他量測照正式建置跑。
//     x 太小的提醒(I50)仍靠程式碼核對(2026-12-01 第一版在這裡量警告,當時正式建置恆 0 則 = 量不到,已拿掉)。
// 不傳兩個參數 = 改前的樣子:由既有 I7 / I14 與視覺基線守(本段不重驗)。
const expectStandardRow = (x, density) => Math.max(32, x) + (density === 'lg' ? 8 : 0)
/** 表頭列高 = 尺寸 × 密度那一檔(標準密度 sm 32 / md 40 / lg 48,寬鬆 +8;data-table.spec.md「一、Table Size」),從參數算、不從頁面讀 token */
const expectHeaderRow = (size, density) => ({ sm: 32, md: 40, lg: 48 })[size] + (density === 'lg' ? 8 : 0)
/** 表頭:三區每一個表頭列的高、第一個表頭格的高與上內距(表頭格內容高、在列裡置中) */
const measureHeader = () => page.evaluate(() => {
  const r2 = (n) => Math.round(n * 100) / 100
  const root = document.querySelector('[data-first-line-fixture]')
  const host = root.querySelector('[data-table-size]')
  const own = (sel) => [...host.querySelectorAll(sel)].filter((el) => el.closest('[data-table-size]') === host)
  const rows = own('.dtHeaderRowGroup [role="row"]')
  const cell = own('.dtHeaderRowGroup [role="columnheader"]').find((c) => !c.querySelector('[role="checkbox"]'))
  return { rowH: rows.map((r) => r2(r.getBoundingClientRect().height)), cellH: cell ? r2(cell.getBoundingClientRect().height) : null, padTop: cell ? r2(parseFloat(getComputedStyle(cell).paddingTop)) : null }
})
/** 量一張夾具表:生效標準列高(探針)、表頭高、每一列(三區合併)的列高 / 分隔線 / 第一行中線 / 內容中線、某一格的上下內距與一行字高、表身捲動總高。 */
const measureStandardRows = async () => { await page.evaluate(installLineBoxProbe); return page.evaluate(() => {
  const lineBox = window.__dtLineBox; const lineProbeFails = []
  const root = document.querySelector('[data-first-line-fixture]')
  const r2 = (n) => Math.round(n * 100) / 100
  const table = root.querySelector('[role="table"], [role="grid"]')
  const host = table.closest('[data-table-size]')
  const size = host?.getAttribute('data-table-size')
  const probe = document.createElement('div'); probe.style.cssText = `position:absolute;visibility:hidden;height:var(--table-standard-row, var(--table-row-${size}))`
  host.appendChild(probe); const xPx = probe.getBoundingClientRect().height; probe.remove()
  const header = root.querySelector('[role="row"]:not([data-row-index])')
  const anyCell = root.querySelector('[role="row"][data-row-index] [data-cell-id]')
  const cs = anyCell ? getComputedStyle(anyCell) : null
  const anyRow = anyCell?.closest('[role="row"]')
  const padRowDivider = anyRow ? parseFloat(getComputedStyle(anyRow).borderBottomWidth) || 0 : null
  const fieldBorder = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--field-border-width')) || 0
  const center = root.querySelector('[data-datatable-panel="center"]')
  const visible = (el) => { const s = getComputedStyle(el); return s.display !== 'none' && s.visibility !== 'hidden' && el.getBoundingClientRect().height > 0 }
  const firstTextMid = (cell, top) => {
    const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT); let n
    while ((n = walker.nextNode())) {
      if (!n.textContent?.trim() || !n.parentElement || !visible(n.parentElement) || n.parentElement.closest('[role="alert"], [data-dt-cell-error], .sr-only')) continue
      const range = document.createRange(); range.selectNodeContents(n)
      const rects = [...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0)
      if (rects.length) {
        // 行盒中線 = 字面盒中線 − 字型偏移(installLineBoxProbe);量不到 → NaN(呼叫端記成儀器失效)
        const f = rects.reduce((a, b) => (b.top < a.top - 0.5 ? b : a), rects[0]); const off = lineBox.offsetOf(n.parentElement, n.textContent)
        return Number.isFinite(off) ? r2((f.top + f.bottom) / 2 - off - top) : NaN
      }
    }
    return null
  }
  const rows = new Map()
  for (const rowEl of root.querySelectorAll('[role="row"][data-row-index]')) {
    const idx = Number(rowEl.getAttribute('data-row-index'))
    const rr = rowEl.getBoundingClientRect()
    const bb = parseFloat(getComputedStyle(rowEl).borderBottomWidth) || 0
    if (!rows.has(idx)) rows.set(idx, { idx, bb, heights: [], first: [], blocks: [] })
    const e = rows.get(idx); e.heights.push(r2(rr.height))
    const mid = (el) => { const r = el.getBoundingClientRect(); return r2((r.top + r.bottom) / 2 - rr.top) }
    for (const cell of rowEl.children) {
      if (!/^(cell|gridcell)$/.test(cell.getAttribute('role') ?? '')) continue
      const col = cell.getAttribute('data-column-id') ?? '列操作'
      const t = firstTextMid(cell, rr.top)
      if (Number.isNaN(t)) lineProbeFails.push(`r${idx} ${col}`); else if (t != null) e.first.push({ col, mid: t })
      // 內容塊:選取格 = 勾選框 / 單選鈕;列操作 = 按鈕;資料格 = 內層包裝的第一個子元素(格子實際渲染的內容根)+ 展開箭頭
      if (col === '__select__') { const c = cell.querySelector('[role="checkbox"], [role="radio"]'); if (c) e.blocks.push({ col, what: '選取', mid: mid(c) }) }
      else if (cell.hasAttribute('data-row-actions')) { const b = cell.querySelector('button'); if (b) e.blocks.push({ col, what: '列操作', mid: mid(b) }) }
      else {
        const chevron = cell.querySelector('button[aria-expanded]'); if (chevron) e.blocks.push({ col, what: '展開箭頭', mid: mid(chevron) })
        const inner = cell.lastElementChild; const content = inner?.firstElementChild
        if (content && visible(content)) e.blocks.push({ col, what: '內容', mid: mid(content) })
      }
    }
  }
  return {
    xPx: r2(xPx), headerH: header ? r2(header.getBoundingClientRect().height) : null,
    padTop: cs ? r2(parseFloat(cs.paddingTop)) : null, padBottom: cs ? r2(parseFloat(cs.paddingBottom)) : null, padRowDivider, lineH: cs ? r2(parseFloat(cs.lineHeight)) : null, fieldBorder,
    // 表身捲動總高:main / F2 = 中間面板的捲動高;單盒結構(2026-12-14)表頭也在捲動盒裡 → 量列容器的高(= 虛擬化器的總高)
    scrollH: root.querySelector('[data-datatable-rows]') ? root.querySelector('[data-datatable-rows]').offsetHeight : center ? center.scrollHeight : null,
    rowCount: root.querySelectorAll('[role="row"][data-row-index]').length,
    rows: [...rows.values()], lineOffsets: lineBox.seen(), lineProbeFails,
  }
}) }
// I50:標準列高
const STD_CASES = [
  ['md x=56(合成前的固定表)', { size: 'md', hug: false, cols: ['t_string', 'c_span', 't_select'], rows: 'single', rowCount: 3, standardRowHeight: 56 }, 56, null],
  ['md 自動行高 x=56', { size: 'md', hug: true, cols: ['t_string', 'c_span', 'f_avatar', 't_select', 't_bool'], rows: 'single', rowCount: 3, standardRowHeight: 56, selectable: 'multi', actions: 1 }, 56, null],
  ['sm 自動行高 x=48(size 不影響 x)', { size: 'sm', hug: true, cols: ['t_string', 'c_span', 't_currency'], rows: 'single', rowCount: 3, standardRowHeight: 48 }, 48, null],
  ['md 自動行高 x=56 寬鬆密度(+8)', { size: 'md', hug: true, cols: ['t_string', 'c_span', 't_select'], rows: 'single', rowCount: 3, standardRowHeight: 56, density: 'lg', selectable: 'multi' }, 56, 'lg'],
  ['md 自動行高 x=20(夾到下限 32)', { size: 'md', hug: true, cols: ['t_string', 'c_span'], rows: 'single', rowCount: 3, standardRowHeight: 20 }, 20, null],
  ['lg x=20 寬鬆密度(夾到下限 40;合成前的固定表)', { size: 'lg', hug: false, cols: ['t_string', 'c_span'], rows: 'single', rowCount: 3, standardRowHeight: 20, density: 'lg' }, 20, 'lg'],
]
for (const [label, cfg, x, density] of STD_CASES) {
  await loadStory(firstLineUrl(cfg), '[data-first-line-fixture] [role="row"][data-row-index]')
  const m = await measureStandardRows()
  const want = expectStandardRow(x, density)
  record('I50', `${label}:生效標準列高 = ${want}`, Math.abs(m.xPx - want) <= 0.5, `量到 ${m.xPx}`)
  // BL-168 (1) 起兩種模式的分隔線都含在列高裡(修前自動行高的算式是「列高 − 分隔線 = x」)
  const wrongH = m.rows.filter((row) => Math.abs(Math.max(...row.heights) - want) > 0.5).map((row) => `r${row.idx} ${Math.max(...row.heights)}(分隔線 ${row.bb})`)
  record('I50', `${label}:單行列高 = ${want}(分隔線含在裡面)`, m.rows.length > 0 && wrongH.length === 0, wrongH.length ? wrongH.join(' | ') : '沒有列')
  // 表頭不跟 x:同一張表量完,再開同尺寸同密度、不傳 x 的那一張比(修前表頭 = x,修後 = 尺寸那一檔)
  const hx = await measureHeader()
  const { standardRowHeight: _x, ...noX } = cfg
  await loadStory(firstLineUrl(noX), '[data-first-line-fixture] [role="row"][data-row-index]')
  const h0 = await measureHeader()
  const wantHeader = expectHeaderRow(cfg.size, density)
  const sameAs = (a, b) => a != null && b != null && Math.abs(a - b) <= 0.5
  record('I50', `${label}:表頭列高 = 同尺寸沒傳 standardRowHeight 的表頭 = ${wantHeader}(三區每一列;不跟 x)`,
    hx.rowH.length > 0 && h0.rowH.length > 0 && hx.rowH.every((h) => sameAs(h, wantHeader)) && h0.rowH.every((h) => sameAs(h, wantHeader)),
    `傳了 x 的表頭列 ${hx.rowH.join('/') || '沒有'};沒傳 x 的 ${h0.rowH.join('/') || '沒有'}`)
  record('I50', `${label}:表頭格高與上內距 = 同尺寸沒傳 standardRowHeight 的表頭格`, sameAs(hx.cellH, h0.cellH) && sameAs(hx.padTop, h0.padTop),
    `傳了 x:格高 ${hx.cellH}、上內距 ${hx.padTop};沒傳 x:格高 ${h0.cellH}、上內距 ${h0.padTop}`)
  // 2026-12-12 BL-447:上下內距相等 = (x − 一行字高 − 2 × 框寬 − 這一格所在列的分隔線) ÷ 2(量的是第 0 列,有分隔線;修前上 = (x − 一行字高) ÷ 2 − 框寬、下少 1)
  const wantPad = m.lineH != null && m.padRowDivider != null ? (want - m.lineH - 2 * m.fieldBorder - m.padRowDivider) / 2 : NaN
  record('I50', `${label}:上下內距 = (${want} − 一行字高 ${m.lineH} − 2 × 框寬 ${m.fieldBorder} − 分隔線 ${m.padRowDivider}) ÷ 2,上下相等`,
    m.padTop != null && m.padBottom != null && Math.abs(m.padTop - wantPad) <= 0.01 && Math.abs(m.padBottom - wantPad) <= 0.01, `上內距 ${m.padTop}、下內距 ${m.padBottom},應 ${wantPad}`)
  // 期望值(2026-12-02,fable-r7/framing-i50.md;CI Linux 原文「md 固定列高 x=56:… r0 t_string -1.00 | … r1 t_select -1.00」
  // 「lg 固定列高 x=20 寬鬆密度(夾到下限 40):… r0 t_string -1.00 | … r1 c_span -1.00」,紅的都是有分隔線的列 0 / 1):
  //   跟內容長:行的中線 = 內距 + 框寬 + 半行高 = x ÷ 2,不受分隔線影響;
  //   固定列高:列高被釘成 x、1px 下分隔線含在 x 裡面(當時的規格;0.1.0-beta.160 起列高合成一套,現行見 data-table.spec.md「分隔線含在列高裡」),內容在 x − 分隔線裡置中
  //   → 每一列各自 (x − 那一列的分隔線寬) ÷ 2(最後一列沒有分隔線 = x ÷ 2)。修前一律拿 x ÷ 2 比,有分隔線的列在每台機器上都是 −0.5 踩線,
  //   再疊上字面盒在 CI 字型下偏上 0.5(installLineBoxProbe)就變 −1.0。容差維持 ±0.5,不放寬:本機有分隔線的列由 −0.5 變 0,判定變嚴。
  // 紅例 / 綠例(驗證者 fable-r7/i50fix.mjs 實跑,同一份建置只注入字型):Arial / Georgia 下舊量法「md 固定列高 x=56」6 / 9、「lg 固定列高 x=20 寬鬆」4 / 6 處 −1.00
  //   (與 CI 逐格相同),新量法六組全部 0 差;每一格內容往下推 1px → 新量法六組全紅,舊量法在那種字型下六組 0 處偏離(漏報)。對照組 = test-data-table-invariants.mjs ㉖。
  // 0.1.0-beta.160 列高合成一套(BL-168 (3),規劃檔 5.6 (3b′)):沒有「固定列高」了,每一列都照第一行規則;0.1.0-beta.160–161 中線 = x ÷ 2、不扣分隔線
  //(有分隔線的列比看得到的區域中線低 0.5 = 規劃檔 5.8 庚)。2026-12-12 BL-447(user 選甲:以看得到的區域置中)起回到每一列各自 (x − 分隔線) ÷ 2,
  // 容差 ±0.5 收到 ±0.1 —— 舊的 x ÷ 2 剛好卡在 ±0.5 上,量不出那 0.5。夾具的 hug 鍵不再影響畫面,兩組期望值相同。
  const targetOf = (row) => (want - row.bb) / 2
  const off = m.rows.flatMap((row) => row.first.filter((k) => Math.abs(k.mid - targetOf(row)) > 0.1).map((k) => `r${row.idx} ${k.col} ${(k.mid - targetOf(row)).toFixed(2)}`))
  const marks = m.rows.reduce((n, row) => n + row.first.length, 0)
  const probeBad = lineProbeProblem(m)
  const worst = Math.max(0, ...m.rows.flatMap((row) => row.first.map((k) => Math.abs(k.mid - targetOf(row)))))
  record('I50', `${label}:每一格第一行中線 = (${want} − 分隔線) ÷ 2(±0.1;量到 ${marks} 處;最大差 ${worst.toFixed(2)};${fontOffsetNote(m)})`, !probeBad && marks > 0 && off.length === 0,
    probeBad || (marks === 0 ? '一處都沒量到' : off.slice(0, 10).join(' | ')))
}
// I50 比一行高的內容 × 表頭線(2026-12-13,BL-461;user 逐字「然後確保第一列真的上下邊距對稱」):讀者看到的範例「自訂標準列高:影片素材庫」
//   (data-table.stories.tsx RowHeightStandardThumbnails,standardRowHeight={48}、縮圖 54 比一行高),每一列量「縮圖頂 − 上面那條線的下緣」與
//   「這一列自己的分隔線上緣 − 縮圖底」:兩者相等(±0.1),而且 = (x − 第一行盒 − 這一列的分隔線) ÷ 2(data-table.css「格子的上下內距」公式)。
//   上面那條線:第 0 列 = 表頭的下分隔線(.dtHeaderRowGroup::after 畫出來的那條,從表頭群組的框與 ::after 的 bottom / height 算出它的下緣);
//   其他列 = 上一列的下分隔線(上一列框的下緣)。上面 STD_CASES 量的是列框裡的內距(computed padding),表頭線若畫到第一列裡面(::after 往下伸)
//   列框與內距都不變、量不到 —— 這一條改量「看得到的那條線」到縮圖的距離。x = 48 是範例傳的參數(期望值從參數算,不讀頁面的 --table-standard-row);
//   範例改了 x 這條會紅,要一起改。寬鬆密度另跑一次(x + 8)。量不到表頭線 / 縮圖 / 少於 3 列 = 儀器失效,不讀成通過。
{
  const THUMB_STORY = 'design-system-components-datatable-展示--row-height-standard-thumbnails'
  const THUMB_X = 48
  for (const density of [null, 'lg']) {
    const url = `${BASE}/iframe.html?id=${encodeURIComponent(THUMB_STORY)}&viewMode=story${density ? `&globals=${encodeURIComponent(`density:${density}`)}` : ''}`
    await loadStory(url, '[data-datatable-panel="center"] [role="row"][data-row-index] [data-column-id="thumbnail"]')
    const m = await page.evaluate(() => {
      const r2 = (n) => Math.round(n * 100) / 100
      const host = document.querySelector('[data-table-size]')
      // 表頭列群組:main / F2 是根元素的子代;單盒結構(2026-12-14)在捲動盒裡黏頂 —— 取這張表自己的那一個(不取格子裡的表格的)
      const group = host ? [...host.querySelectorAll('.dtHeaderRowGroup')].find((el) => el.closest('[data-table-size]') === host) ?? null : null
      const after = group ? getComputedStyle(group, '::after') : null
      const lineBottom = group && after && after.content !== 'none' ? group.getBoundingClientRect().bottom - parseFloat(after.bottom) : NaN
      const lineH = parseFloat(after?.height ?? '')
      const anyCell = document.querySelector('[data-datatable-panel="center"] [role="row"][data-row-index] [data-cell-id]')
      const lh = anyCell ? parseFloat(getComputedStyle(anyCell).lineHeight) : NaN
      const fieldBorder = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--field-border-width')) || 0
      const rows = [...document.querySelectorAll('[data-datatable-panel="center"] [role="row"][data-row-index]')]
        .sort((a, b) => Number(a.getAttribute('data-row-index')) - Number(b.getAttribute('data-row-index')))
      const out = []
      let above = lineBottom
      for (const row of rows) {
        const rr = row.getBoundingClientRect()
        const bb = parseFloat(getComputedStyle(row).borderBottomWidth) || 0
        const thumb = row.querySelector('[data-column-id="thumbnail"]')?.lastElementChild?.firstElementChild
        const tr = thumb?.getBoundingClientRect()
        out.push({ idx: Number(row.getAttribute('data-row-index')), bb, rowH: r2(rr.height), thumbH: tr ? r2(tr.height) : null,
          top: tr ? r2(tr.top - above) : null, bottom: tr ? r2(rr.bottom - bb - tr.bottom) : null })
        above = rr.bottom
      }
      return { lineBottom: r2(lineBottom), lineH: r2(lineH), lh: r2(lh), fieldBorder, rows: out }
    })
    const want = expectStandardRow(THUMB_X, density)
    const tag = `有縮圖的範例(standardRowHeight=${THUMB_X}${density ? '、寬鬆密度' : ''})`
    const bad = !Number.isFinite(m.lineBottom) || !(m.lineH > 0) ? '量不到表頭的下分隔線(.dtHeaderRowGroup::after)'
      : !Number.isFinite(m.lh) ? '量不到格子的行高'
      : m.rows.length < 3 ? `只量到 ${m.rows.length} 列`
      : m.rows.some((r) => r.thumbH == null || r.thumbH < 40) ? `縮圖量不到或太矮:${m.rows.map((r) => `r${r.idx} ${r.thumbH}`).join(' / ')}`
      : null
    if (bad) { record('I50', `${tag}:儀器`, false, `INSTRUMENT-FAIL ${bad}`); continue }
    const pad = (r) => (want - m.lh - 2 * m.fieldBorder - r.bb) / 2
    const lines = m.rows.map((r) => `r${r.idx} 上 ${r.top} / 下 ${r.bottom}(應 ${pad(r)},分隔線 ${r.bb})`).join(' | ')
    record('I50', `${tag}:每一列縮圖到上面那條線 = 到自己的分隔線(第一列從表頭線量起,±0.1)`,
      m.rows.every((r) => Math.abs(r.top - r.bottom) <= 0.1), lines)
    record('I50', `${tag}:縮圖上下距離 = (${want} − 一行字高 ${m.lh} − 2 × 框寬 ${m.fieldBorder} − 這一列的分隔線) ÷ 2(±0.1)`,
      m.rows.every((r) => Math.abs(r.top - pad(r)) <= 0.1 && Math.abs(r.bottom - pad(r)) <= 0.1), lines)
  }
}
// I50 估計值:60 列 × x=56、表身上限 300(> 30 列 → 虛擬捲動,只掛上一部分列)。估計值錯了,還沒量過的列照估計值排 → 捲動總高 ≠ 60 × 56
{
  await loadStory(firstLineUrl({ size: 'md', hug: false, cols: ['t_string', 'c_span'], rows: 'single', rowCount: 60, standardRowHeight: 56, maxHeight: 300 }), '[data-first-line-fixture] [role="row"][data-row-index]')
  const m = await measureStandardRows()
  record('I50', `虛擬捲動估計值 = x:捲動總高 = 60 × 56(實際掛上 ${m.rowCount} 列)`, m.rowCount > 0 && m.rowCount < 60 && m.scrollH != null && Math.abs(m.scrollH - 60 * 56) <= 1,
    m.rowCount >= 60 ? `60 列全掛上了(沒有虛擬捲動,量不到估計值;儀器失效)` : `捲動總高 ${m.scrollH},應 ${60 * 56}`)
}
// I50 估計值 × 跟內容長(2026-12-04,BL-168 (1) 性質 ④:估計值 = 實際列高,差 0):同一組 60 列,rowHeight="hug"、每一列單行。
// 修前有分隔線的自動列 = x + 1,掛上、量過的列各多 1px → 捲動總高 = 60 × 56 + 掛上的列數(約 6–8);抹平後 = 60 × 56。
{
  await loadStory(firstLineUrl({ size: 'md', hug: true, cols: ['t_string', 'c_span'], rows: 'single', rowCount: 60, standardRowHeight: 56, maxHeight: 300 }), '[data-first-line-fixture] [role="row"][data-row-index]')
  const m = await measureStandardRows()
  record('I50', `虛擬捲動估計值 = 實際列高(跟內容長、單行列):捲動總高 = 60 × 56(實際掛上 ${m.rowCount} 列)`, m.rowCount > 0 && m.rowCount < 60 && m.scrollH != null && Math.abs(m.scrollH - 60 * 56) <= 0.5,
    m.rowCount >= 60 ? `60 列全掛上了(沒有虛擬捲動,量不到估計值;儀器失效)` : `捲動總高 ${m.scrollH},應 ${60 * 56}`)
}
// I50 自組列(2026-12-04,BL-168 (1) 性質 ⑤:產品照 dataTableStandardRowHeight 自組的列與資料列等高,差 0)。
// 夾具 composedRow 在表格下面放一列,高 = dataTableStandardRowHeight(size, standardRowHeight)(寫法照 data-table.tsx 該函式註解的「+ 新增」列);
// 每一列資料列(含有分隔線的列)都要等於它。修前跟內容長的表有分隔線的列 = x + 1 → 紅;固定列高的表兩邊本來就相等(對照)。
for (const c of [
  { size: 'md', hug: true }, { size: 'md', hug: true, standardRowHeight: 56 }, { size: 'lg', hug: true, density: 'lg' },
  { size: 'sm', hug: true, standardRowHeight: 48, density: 'lg' }, { size: 'md', hug: false }, { size: 'md', hug: false, standardRowHeight: 56 },
]) {
  await loadStory(firstLineUrl({ ...c, cols: ['t_string', 'c_span'], rows: 'single', rowCount: 3, composedRow: true }), '[data-first-line-composed-row]')
  const m = await page.evaluate(() => {
    const root = document.querySelector('[data-first-line-fixture]')
    const composed = root.querySelector('[data-first-line-composed-row]')?.getBoundingClientRect().height ?? null
    const rows = [...root.querySelectorAll('[role="row"][data-row-index]')].map((r) => Math.round(r.getBoundingClientRect().height * 100) / 100)
    return { composed, rows }
  })
  const label = `${c.size}${c.hug ? '' : '(合成前的固定表)'}${c.standardRowHeight ? ` x=${c.standardRowHeight}` : ''}${c.density === 'lg' ? ' 寬鬆密度' : ''}`
  const wrong = m.composed == null ? [] : m.rows.filter((h) => Math.abs(h - m.composed) > 0.5)
  record('I50', `${label}:產品自組的列(dataTableStandardRowHeight)= 每一列資料列(差 0,分隔線含在裡面;量到 ${m.rows.length} 列)`,
    m.composed != null && m.rows.length > 0 && wrong.length === 0,
    m.composed == null ? '找不到自組列(夾具沒有 composedRow;儀器失效)' : `自組 ${m.composed},資料列 ${m.rows.join(' / ')}`)
}
// I50 估計值讀的是探針的計算後長度,不是畫面上的盒(Dialog / Popover 進場縮放時畫面上的盒是縮過的;2026-12-01 驗證實量 3223 ≠ 3360)
{
  const src = readFileSync(join(ROOT, 'packages/design-system/src/components/DataTable/data-table.tsx'), 'utf8')
  const holds = (t) => /const measured = parseFloat\(getComputedStyle\(probe\)\.height\)/.test(t) && !/probe\.getBoundingClientRect\(\)/.test(t)
  record('I50', '原始碼|估計值探針讀 getComputedStyle(probe).height(不讀 getBoundingClientRect)', holds(src))
  const broken = src.replace('const measured = parseFloat(getComputedStyle(probe).height)', 'const measured = probe.getBoundingClientRect().height')
  record('I50', '原始碼對照組|改回讀畫面上的盒後規則式必須不成立', broken !== src && !holds(broken), broken === src ? '改壞的替換沒有命中(對照組空轉)' : '')
}
// I50 估計值 × Dialog:同一組 60 列 × x=56,表格放在打開的 Dialog 裡(掛載那一刻對話框正在進場縮放);等動畫結束再量捲動總高
{
  await loadStory(firstLineUrl({ size: 'md', hug: false, cols: ['t_string', 'c_span'], rows: 'single', rowCount: 60, standardRowHeight: 56, maxHeight: 300, inDialog: true }), '[data-first-line-dialog] [role="row"][data-row-index]')
  await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => null))))
  const d = await page.evaluate(() => {
    const host = document.querySelector('[data-first-line-dialog]')
    const center = host?.querySelector('[data-datatable-panel="center"]')
    const rowsArea = host?.querySelector('[data-datatable-rows]') // 單盒結構:同上一格,量列容器的高
    return { inDialog: !!host?.closest('[role="dialog"]'), scrollH: rowsArea ? rowsArea.offsetHeight : center ? center.scrollHeight : null, rowCount: host ? host.querySelectorAll('[role="row"][data-row-index]').length : 0 }
  })
  record('I50', `虛擬捲動估計值 = x(放在 Dialog 裡):捲動總高 = 60 × 56(實際掛上 ${d.rowCount} 列)`, d.inDialog && d.rowCount > 0 && d.rowCount < 60 && d.scrollH != null && Math.abs(d.scrollH - 60 * 56) <= 1,
    !d.inDialog ? '表格不在 role=dialog 裡(夾具沒放進對話框;儀器失效)' : d.rowCount >= 60 ? '60 列全掛上了(沒有虛擬捲動;儀器失效)' : `捲動總高 ${d.scrollH},應 ${60 * 56}`)
}
// I50 巢狀:表格格子裡的表格各用自己的 x(自訂屬性會繼承 —— 內層沒自己宣告就吃到外層的值;2026-12-01 驗證實量內層 56 / 內距 16.5)
const measureNested = () => page.evaluate(() => {
  const r2 = (n) => Math.round(n * 100) / 100
  const fixture = document.querySelector('[data-first-line-fixture]')
  const outer = fixture.querySelector('[data-table-size]')
  const inner = fixture.querySelector('[data-first-line-inner] [data-table-size]')
  const own = (host, sel) => [...host.querySelectorAll(sel)].filter((el) => el.closest('[data-table-size]') === host)
  const info = (host) => {
    const rows = own(host, '[role="row"][data-row-index]')
    const header = own(host, '[role="row"]:not([data-row-index])')[0]
    const cell = rows[0]?.querySelector('[data-cell-id]')
    const cs = cell ? getComputedStyle(cell) : null
    const bb = rows[0] ? parseFloat(getComputedStyle(rows[0]).borderBottomWidth) || 0 : null
    return { rowH: rows.map((r) => r2(r.getBoundingClientRect().height)), headerH: header ? r2(header.getBoundingClientRect().height) : null, padTop: cs ? r2(parseFloat(cs.paddingTop)) : null, padBottom: cs ? r2(parseFloat(cs.paddingBottom)) : null, bb, lineH: cs ? r2(parseFloat(cs.lineHeight)) : null }
  }
  return { outer: info(outer), inner: inner ? info(inner) : null, fieldBorder: parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--field-border-width')) || 0 }
})
for (const [label, cfg, innerX] of [
  ['格子裡的表格(外層 x=56、內層沒傳)', { size: 'md', hug: true, standardRowHeight: 56, cols: ['c_span', 'c_inner'], rows: 'single', rowCount: 2 }, 40],
  ['格子裡的表格(外層沒傳、內層 x=48)', { size: 'md', hug: true, cols: ['c_span', 'c_inner48'], rows: 'single', rowCount: 2 }, 48],
]) {
  await loadStory(firstLineUrl(cfg), '[data-first-line-inner] [role="row"][data-row-index]')
  const m = await measureNested()
  if (!m.inner) { record('I50', `${label}:找到內層表格`, false, '夾具沒有畫出內層表格(儀器失效)'); continue }
  // 表頭不跟 x(2026-12-10):兩層都是 md → 表頭 40(標準密度),修前外層 / 內層表頭 = 各自的 x
  record('I50', `${label}:外層表頭高 = ${expectHeaderRow('md', null)}(不跟外層的 x)`, m.outer.headerH != null && Math.abs(m.outer.headerH - expectHeaderRow('md', null)) <= 0.5, `外層表頭 ${m.outer.headerH}`)
  record('I50', `${label}:內層列高 = ${innerX}`, m.inner.rowH.length > 0 && m.inner.rowH.every((h) => Math.abs(h - innerX) <= 0.5), `內層列高 ${m.inner.rowH.join('/')}`)
  record('I50', `${label}:內層表頭高 = ${expectHeaderRow('md', null)}(不跟內層的 x)`, m.inner.headerH != null && Math.abs(m.inner.headerH - expectHeaderRow('md', null)) <= 0.5, `內層表頭 ${m.inner.headerH}`)
  const wantPad = m.inner.lineH != null && m.inner.bb != null ? (innerX - m.inner.lineH - 2 * m.fieldBorder - m.inner.bb) / 2 : NaN
  record('I50', `${label}:內層上下內距 = (${innerX} − 一行字高 ${m.inner.lineH} − 2 × 框寬 − 分隔線 ${m.inner.bb}) ÷ 2`,
    m.inner.padTop != null && m.inner.padBottom != null && Math.abs(m.inner.padTop - wantPad) <= 0.01 && Math.abs(m.inner.padBottom - wantPad) <= 0.01, `內層上內距 ${m.inner.padTop}、下內距 ${m.inner.padBottom},應 ${wantPad}`)
}
// I50 拖曳影子:傳了 x 的表,拖曳影子(在根元素外的 DragOverlay)列高 = 被拖那一列(2026-12-01 驗證實量 x=56 固定 56 → 影子 40、自動 57 → 41)
// 2026-12-04 BL-170 加 sm / lg 沒傳 x 的自動行高表各一組:影子外殼一律帶 data-table-size(修前只有傳了 x 的帶 → sm 影子 41 對 33、lg 41 對 49;
// md 剛好相同,所以只加 sm / lg)。
for (const [label, cfg] of [
  ['拖曳影子(合成前的固定表 x=56)', { size: 'md', hug: false, drag: true, standardRowHeight: 56, cols: ['c_span', 't_number'], rows: 'single', rowCount: 3 }],
  ['拖曳影子(自動行高 x=56)', { size: 'md', hug: true, drag: true, standardRowHeight: 56, cols: ['c_span', 't_number'], rows: 'single', rowCount: 3 }],
  ['拖曳影子(自動行高 sm、沒傳 x)', { size: 'sm', hug: true, drag: true, cols: ['c_span', 't_number'], rows: 'single', rowCount: 3 }],
  ['拖曳影子(自動行高 lg、沒傳 x)', { size: 'lg', hug: true, drag: true, cols: ['c_span', 't_number'], rows: 'single', rowCount: 3 }],
]) {
  await loadStory(firstLineUrl(cfg), '[data-first-line-fixture] [role="row"][data-row-index="1"]')
  let g = null
  try {
    const rowBox = await page.evaluate(() => { const b = document.querySelector('[data-first-line-fixture] [role="row"][data-row-index="1"]').getBoundingClientRect(); return { x: b.x, y: b.y, h: b.height } })
    await grabRow(1, { x: rowBox.x + 210, y: rowBox.y + rowBox.h / 2 }, { x: 6, y: 6 }, 8)
    g = await page.evaluate(() => {
      const r2 = (n) => Math.round(n * 100) / 100
      const src = document.querySelector('[data-first-line-fixture] [role="row"][data-row-index="1"]')
      const wrap = [...document.querySelectorAll('[aria-hidden="true"]')].find((el) => el.querySelector(':scope > [role="row"]') && !el.closest('[data-data-table-outer]'))
      const ghost = wrap?.querySelector(':scope > [role="row"]')
      return { sourceH: src ? r2(src.getBoundingClientRect().height) : null, ghostH: ghost ? r2(ghost.getBoundingClientRect().height) : null }
    })
  } catch (error) {
    g = { error: String(error?.message ?? error).slice(0, 160) }
  } finally {
    await page.mouse.up().catch(() => null)
  }
  record('I50', `${label}:影子列高 = 被拖那一列`, g && g.ghostH != null && g.sourceH != null && Math.abs(g.ghostH - g.sourceH) <= 0.5,
    g?.error ? `拖不起來(儀器失效):${g.error}` : `被拖那列 ${g?.sourceH}、影子 ${g?.ghostH}`)
}
// I51 整列置中
const MIDDLE_CFG = { size: 'md', hug: true, cols: ['f_assignee', 'c_select32', 'c_span', 'f_tag', 't_number', 't_title'], rows: 'single', rowCount: 4, selectable: 'multi', actions: 2, nested: true, width: 1460 }
for (const [label, cfg, middle] of [['整列置中', { ...MIDDLE_CFG, verticalAlign: 'middle' }, true], ['同一張表明寫 top(對照)', { ...MIDDLE_CFG, verticalAlign: 'top' }, false], ['整列置中 × 寬鬆密度 × x=56', { ...MIDDLE_CFG, verticalAlign: 'middle', density: 'lg', standardRowHeight: 56 }, true]]) {
  await loadStory(firstLineUrl(cfg), '[data-first-line-fixture] [role="row"][data-row-index]')
  const m = await measureStandardRows()
  const offCenter = m.rows.flatMap((row) => {
    // 列中線 = 看得到的區域中線 (列高 − 分隔線) ÷ 2(2026-12-12 BL-447;0.1.0-beta.160–161 是列高 ÷ 2,有分隔線的列低 0.5,±0.5 剛好放過 → 收到 ±0.1)
    const center = (Math.max(...row.heights) - row.bb) / 2
    return row.blocks.filter((b) => Math.abs(b.mid - center) > 0.1).map((b) => `r${row.idx} ${b.col} ${b.what} ${(b.mid - center).toFixed(2)}`)
  })
  const blocks = m.rows.reduce((n, row) => n + row.blocks.length, 0)
  const kinds = new Set(m.rows.flatMap((row) => row.blocks.map((b) => b.what)))
  const grown = m.rows.some((row) => Math.max(...row.heights) > m.xPx + 4)
  if (middle) {
    record('I51', `${label}:各格內容 / 選取 / 列操作 / 展開箭頭中線 = 列中線 (列高 − 分隔線) ÷ 2(±0.1;量到 ${blocks} 處)`, blocks > 0 && ['內容', '選取', '列操作', '展開箭頭'].every((k) => kinds.has(k)) && offCenter.length === 0,
      blocks === 0 ? '一處都沒量到' : `${[...kinds].join('/')};偏離:${offCenter.slice(0, 10).join(' | ')}`)
    record('I51', `${label}:列跟著內容長(有比標準列高 ${m.xPx} 高的列,置中才有意義)`, grown, `列高 ${m.rows.map((r) => Math.max(...r.heights)).join('/')}`)
  } else {
    record('I51', `${label}:靠上時至少一格不在列中線(儀器量得出置中與靠上的差別)`, offCenter.length > 0, `全部 ${blocks} 處都在列中線 —— 量具分不出兩種對齊`)
  }
}
// I51 列高跟對齊無關:同一張表明寫 top / middle 逐列等高;全部單行的表每一格第一行中線也相同(= 兩者逐像素相同的代理)
// 兩個方向各有紅例(2026-12-01 驗證實量):
//   - 變高(勾選框 / 列操作,修前置中拿掉第一行槽與補字級):修前 7649d4b3 md 字 + 數字欄 + 勾選 + 列操作 41 → 42、lg 48 → 49、md x=56 56 → 57;
//   - 變矮(只有自訂文字格:沒有欄位載體、沒有第一行槽,高度全靠第一行盒的最小高):修前 7649d4b3 md 41 → 39;
//     修正後把置中盒(FIRST_LINE_BOX_MIDDLE)的最小高拿掉,md 41 → 39、sm 33 → 31、lg 49 → 47、md x=56 57 → 55。
//   帶數字欄的組抓不到「變矮」:數字欄的欄位載體自己就有一行高,撐住了列(「md 字 + 數字欄 + 頭像」「sm 字 + 數字欄 + 勾選」兩組在修前本來就等高,留著當廣度)。
for (const [label, cfg, singleLine] of [
  ['md 字 + 數字欄 + 頭像', { size: 'md', hug: true, cols: ['c_span', 't_number', 'f_avatar'], rows: 'single', rowCount: 3 }, true],
  ['md 字 + 數字欄 + 頭像 + 勾選 + 列操作', { size: 'md', hug: true, cols: ['c_span', 't_number', 'f_avatar'], rows: 'single', rowCount: 3, selectable: 'multi', actions: 2 }, true],
  ['sm 字 + 數字欄 + 勾選', { size: 'sm', hug: true, cols: ['c_span', 't_number'], rows: 'single', rowCount: 3, selectable: 'multi' }, true],
  ['lg 字 + 數字欄 + 勾選 + 列操作', { size: 'lg', hug: true, cols: ['c_span', 't_number'], rows: 'single', rowCount: 3, selectable: 'multi', actions: 2 }, true],
  ['md x=56 字 + 數字欄 + 勾選 + 列操作', { size: 'md', hug: true, standardRowHeight: 56, cols: ['c_span', 't_number'], rows: 'single', rowCount: 3, selectable: 'multi', actions: 2 }, true],
  ['只有自訂文字格 md', { size: 'md', hug: true, cols: ['c_span', 'c_flex', 'c_num'], rows: 'single', rowCount: 3 }, true],
  ['只有自訂文字格 sm', { size: 'sm', hug: true, cols: ['c_span', 'c_flex', 'c_num'], rows: 'single', rowCount: 3 }, true],
  ['只有自訂文字格 lg', { size: 'lg', hug: true, cols: ['c_span', 'c_flex', 'c_num'], rows: 'single', rowCount: 3 }, true],
  ['只有自訂文字格 md x=56', { size: 'md', hug: true, standardRowHeight: 56, cols: ['c_span', 'c_flex', 'c_num'], rows: 'single', rowCount: 3 }, true],
  ['成員表那組(多行內容)', MIDDLE_CFG, false],
]) {
  await loadStory(firstLineUrl({ ...cfg, verticalAlign: 'top' }), '[data-first-line-fixture] [role="row"][data-row-index]')
  const top = await measureStandardRows()
  await loadStory(firstLineUrl({ ...cfg, verticalAlign: 'middle' }), '[data-first-line-fixture] [role="row"][data-row-index]')
  const mid = await measureStandardRows()
  const hOf = (m) => new Map(m.rows.map((row) => [row.idx, Math.max(...row.heights)]))
  const ht = hOf(top); const hm = hOf(mid)
  const diffH = [...ht].filter(([i, h]) => !hm.has(i) || Math.abs(hm.get(i) - h) > 0.5).map(([i, h]) => `r${i} 靠上 ${h} / 置中 ${hm.get(i)}`)
  record('I51', `置中對靠上逐列等高|${label}`, ht.size > 0 && ht.size === hm.size && diffH.length === 0, ht.size === 0 ? '沒有列' : diffH.join(' | ') || `列數 ${ht.size} / ${hm.size}`)
  if (singleLine) {
    const key = (m) => new Map(m.rows.flatMap((row) => row.first.map((k) => [`r${row.idx} ${k.col}`, k.mid])))
    const kt = key(top); const km = key(mid)
    const diffMid = [...kt].filter(([k, v]) => !km.has(k) || Math.abs(km.get(k) - v) > 0.5).map(([k, v]) => `${k} 靠上 ${v} / 置中 ${km.get(k)}`)
    const probeBad = lineProbeProblem(top) || lineProbeProblem(mid)
    record('I51', `置中對靠上逐列等高|${label}:全部單行,每一格第一行中線相同(量到 ${kt.size} 處)`, !probeBad && kt.size > 0 && kt.size === km.size && diffMid.length === 0, probeBad || (kt.size === 0 ? '一處都沒量到' : diffMid.slice(0, 8).join(' | ') || `處數 ${kt.size} / ${km.size}`))
  }
}
// I51 上一組的例外:換行的可開啟標題(唯讀,LinkInput 不包外殼那一支)自帶的上下透明框只為了靠上的列第一行對齊,**置中的列不帶** ——
// 帶了只會讓換成兩行的那一列白白高 2 × 框寬(md 59 → 61)。一行的列兩種對齊等高(都由第一行盒的最小高撐)。
// 修前紅:拿掉 data-table.css 那一條(`[data-link-wrap]`),三個尺寸都量到靠上 = 置中。
for (const size of ['sm', 'md', 'lg']) {
  const cfg = { size, hug: true, cols: ['t_titlewrap'], rows: 'mixed', rowCount: 3, width: 260 }
  const heights = async (verticalAlign) => { await loadStory(firstLineUrl({ ...cfg, verticalAlign }), '[data-first-line-fixture] [role="row"][data-row-index]'); const m = await measureStandardRows(); return { x: m.xPx, h: m.rows.map((r) => Math.max(...r.heights)) } }
  const top = await heights('top'); const mid = await heights('middle')
  const border = await page.evaluate(() => { const s = document.body.appendChild(document.createElement('i')); s.style.cssText = 'display:block;height:var(--field-border-width)'; const h = s.getBoundingClientRect().height; s.remove(); return h })
  const two = mid.h.map((h, i) => [h > mid.x + 5, top.h[i] - h])
  const bad = two.filter(([wrapped, d]) => Math.abs(d - (wrapped ? 2 * border : 0)) > 0.1)
  record('I51', `唯讀標題換成兩行|${size}:置中的列不帶上下框(靠上比置中高 2 × 框寬;一行的列等高)`, border > 0 && top.h.length === mid.h.length && two.some(([w]) => w) && two.some(([w]) => !w) && bad.length === 0, `靠上 ${top.h.join('/')};置中 ${mid.h.join('/')};框寬 ${border}`)
}
// I51 不寫 verticalAlign = 自動:沒有擋因的表 = 明寫 "middle"(逐列等高、各塊中線相同);儀器對照 = 同一張表明寫 "top" 至少一塊不同
const blockKey = (m) => new Map(m.rows.flatMap((row) => row.blocks.map((b) => [`r${row.idx} ${b.col} ${b.what}`, b.mid])))
const rowHeights = (m) => new Map(m.rows.map((row) => [row.idx, Math.max(...row.heights)]))
for (const [label, cfg] of [
  ['成員表那組', MIDDLE_CFG],
  ['只有自訂格(兩行 + 32 下拉)', { size: 'md', hug: true, cols: ['c_twoline', 'c_select32', 'c_span'], rows: 'single', rowCount: 3, selectable: 'multi', actions: 1 }],
]) {
  await loadStory(firstLineUrl(cfg), '[data-first-line-fixture] [role="row"][data-row-index]')
  const auto = await measureStandardRows()
  await loadStory(firstLineUrl({ ...cfg, verticalAlign: 'middle' }), '[data-first-line-fixture] [role="row"][data-row-index]')
  const mid = await measureStandardRows()
  await loadStory(firstLineUrl({ ...cfg, verticalAlign: 'top' }), '[data-first-line-fixture] [role="row"][data-row-index]')
  const top = await measureStandardRows()
  const ka = blockKey(auto); const km = blockKey(mid); const kt = blockKey(top)
  const ha = rowHeights(auto); const hm = rowHeights(mid)
  const diff = [...km].filter(([k, v]) => !ka.has(k) || Math.abs(ka.get(k) - v) > 0.5).map(([k, v]) => `${k} 置中 ${v} / 不寫 ${ka.get(k)}`)
    .concat([...hm].filter(([i, h]) => !ha.has(i) || Math.abs(ha.get(i) - h) > 0.5).map(([i, h]) => `r${i} 列高 置中 ${h} / 不寫 ${ha.get(i)}`))
  record('I51', `不寫 = 自動|${label}:沒有擋因 = 明寫 middle(量到 ${km.size} 塊)`, km.size > 0 && ka.size === km.size && diff.length === 0, km.size === 0 ? '一塊都沒量到' : diff.slice(0, 8).join(' | ') || `塊數 ${km.size} / ${ka.size}`)
  const differs = [...kt].some(([k, v]) => km.has(k) && Math.abs(km.get(k) - v) > 0.5)
  record('I51', `不寫 = 自動|${label}:儀器對照 —— 明寫 top 與明寫 middle 量得出差別`, differs, '明寫 top 與 middle 每一塊都一樣 —— 這組量不出對齊差別')
}
// I52 擋下的兩種表不寫 verticalAlign = 明寫 "top"(每一格第一行中線、列高相同);自動被擋不提醒 —— 由下方三態判定表的「警告」欄
// 與「提醒收集」(換行欄的表不寫 = 0 則)守,這裡只量畫面
for (const [label, cfg] of [
  ['有可編輯欄', { size: 'md', hug: true, cols: ['t_string', 'c_span', 'f_assignee'], rows: 'single', rowCount: 3, editable: true, inlineEdit: true }],
  ['有換行欄', { size: 'md', hug: true, cols: ['c_span', 't_wrap'], rows: 'mixed', rowCount: 3 }],
]) {
  await loadStory(firstLineUrl(cfg), '[data-first-line-fixture] [role="row"][data-row-index]')
  const auto = await measureStandardRows()
  await loadStory(firstLineUrl({ ...cfg, verticalAlign: 'top' }), '[data-first-line-fixture] [role="row"][data-row-index]')
  const top = await measureStandardRows()
  const fk = (m) => new Map(m.rows.flatMap((row) => row.first.map((k) => [`r${row.idx} ${k.col}`, k.mid])))
  const fa = fk(auto); const ft = fk(top)
  const ha = rowHeights(auto); const ht = rowHeights(top)
  const grown = auto.rows.some((row) => Math.max(...row.heights) > auto.xPx + 4)
  const diff = [...ft].filter(([k, v]) => !fa.has(k) || Math.abs(fa.get(k) - v) > 0.5).map(([k, v]) => `${k} top ${v} / 不寫 ${fa.get(k)}`)
    .concat([...ht].filter(([i, h]) => !ha.has(i) || Math.abs(ha.get(i) - h) > 0.5).map(([i, h]) => `r${i} 列高 top ${h} / 不寫 ${ha.get(i)}`))
  const probeBad = lineProbeProblem(auto) || lineProbeProblem(top)
  record('I52', `${label} + 不寫 verticalAlign:= 明寫 top(量到 ${ft.size} 處)`, !probeBad && ft.size > 0 && grown && diff.length === 0,
    probeBad || (!grown ? '沒有比標準列高高的列(兩種對齊畫起來一樣,分不出靠上與否;儀器失效)' : diff.slice(0, 8).join(' | ') || `處數 ${ft.size} / ${fa.size}`))
}
// I52 明寫 middle(2026-12-11 BL-428 起兩種表分開):可編輯的表 → 退回第一行規則(每一格第一行中線 = (標準列高 − 分隔線) ÷ 2);
// 有換行欄的表 → 照做置中(各格內容中線 = 列中線;user 選甲「產品寫了置中就照做」)。對照組:同一張換行欄表明寫 top 至少一格不在列中線
// (儀器量得出置中與靠上的差別;BL-428 前這張表的期望是「退回第一行規則」,改回去兩條都會紅)
{
  const cfg = { size: 'md', hug: true, cols: ['t_string', 'c_span', 'f_assignee'], rows: 'single', rowCount: 3, editable: true, inlineEdit: true, verticalAlign: 'middle' }
  await loadStory(firstLineUrl(cfg), '[data-first-line-fixture] [role="row"][data-row-index]')
  const m = await measureStandardRows()
  const firstAt = (row) => (m.xPx - row.bb) / 2
  const off = m.rows.flatMap((row) => row.first.filter((k) => Math.abs(k.mid - firstAt(row)) > 0.1).map((k) => `r${row.idx} ${k.col} ${(k.mid - firstAt(row)).toFixed(2)}`))
  const marks = m.rows.reduce((n, row) => n + row.first.length, 0)
  const grown = m.rows.some((row) => Math.max(...row.heights) > m.xPx + 4)
  const probeBad = lineProbeProblem(m)
  const worst = Math.max(0, ...m.rows.flatMap((row) => row.first.map((k) => Math.abs(k.mid - firstAt(row)))))
  record('I52', `有可編輯欄 + verticalAlign="middle":退回第一行規則(每一格第一行中線 = (${m.xPx} − 分隔線) ÷ 2,±0.1;量到 ${marks} 處;最大差 ${worst.toFixed(2)};${fontOffsetNote(m)})`, !probeBad && marks > 0 && grown && off.length === 0,
    probeBad || (!grown ? '沒有比標準列高高的列(兩種對齊畫起來一樣,分不出退回與否;儀器失效)' : off.slice(0, 10).join(' | ')))
}
/** 各塊(內容 / 選取 / 列操作 / 展開箭頭)中線離列中線 (列高 − 分隔線) ÷ 2 超過 0.1 的那幾塊(同 I51 整列置中的量法) */
const offRowCenter = (m) => m.rows.flatMap((row) => {
  const center = (Math.max(...row.heights) - row.bb) / 2
  return row.blocks.filter((b) => Math.abs(b.mid - center) > 0.1).map((b) => `r${row.idx} ${b.col} ${b.what} ${(b.mid - center).toFixed(2)}`)
})
{
  const cfg = { size: 'md', hug: true, cols: ['c_span', 't_wrap'], rows: 'mixed', rowCount: 3 }
  await loadStory(firstLineUrl({ ...cfg, verticalAlign: 'middle' }), '[data-first-line-fixture] [role="row"][data-row-index]')
  const mid = await measureStandardRows()
  await loadStory(firstLineUrl({ ...cfg, verticalAlign: 'top' }), '[data-first-line-fixture] [role="row"][data-row-index]')
  const top = await measureStandardRows()
  const blocks = mid.rows.reduce((n, row) => n + row.blocks.length, 0)
  const grown = mid.rows.some((row) => Math.max(...row.heights) > mid.xPx + 4)
  const off = offRowCenter(mid)
  record('I52', `有換行欄 + verticalAlign="middle":照做置中(各格內容中線 = 列中線 (列高 − 分隔線) ÷ 2,±0.1;量到 ${blocks} 處)`, blocks > 0 && grown && off.length === 0,
    !grown ? '沒有比標準列高高的列(置中與靠上畫起來一樣;儀器失效)' : off.slice(0, 10).join(' | '))
  const topOff = offRowCenter(top)
  record('I52', '有換行欄 + verticalAlign="middle":儀器對照 —— 同一張表明寫 top 至少一格不在列中線', topOff.length > 0, `明寫 top 全部 ${top.rows.reduce((n, row) => n + row.blocks.length, 0)} 處都在列中線 —— 量具分不出兩種對齊`)
}
// I52 逐列(BL-168 (8);user 2026-12-04「錯誤訊息的對齊要回到逐列」):置中的表執行期加一列錯誤(__tblPatch,PRD-002 的金額格),
// sm / md / lg 逐檔、三區(左釘選 / 中 / 列尾操作)一起量 ——
//   ① 錯誤列每一格第一行中線 = (x − 分隔線) ÷ 2,三區同高;② 沒錯的列(單行表、多行表各一張)在別列出現錯誤前後逐像素相同(第一行中線、內容塊中線、列高;±0.05);
//   ③ 錯誤訊息從一行變兩行,錯誤列其他格的第一行中線不動。判定是純函式 perRowErrorVerdict,回傳不成立的條號。
//   對照組:同一張多行表改成整張表靠上(明寫 top)→ 必紅且指名 ②;「錯誤列照樣置中」要改程式,在建置複本注入跑(①③ 指名)。
//   BL-168 (9) 同一套量法量產品宣告(getRowHasExtraContent):那一列 ①、其他列 ②;對照組 = 長出內容卻沒宣告(無視訊號)必紅且指名 ①。
const PER_ROW_ERR = { cell: 'PRD-002:t_currency', col: 't_currency', idx: 1 }
const perRowErrorVerdict = (m0, m1, m2) => {
  const bad = []
  const near = (a, b, tol) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol
  const byIdx = (m, i) => m.rows.find((r) => r.idx === i)
  const e1 = byIdx(m1, PER_ROW_ERR.idx); const e2 = byIdx(m2, PER_ROW_ERR.idx)
  if (!e1 || !e2 || !e1.first.length) return ['儀器失效:量不到錯誤列']
  for (const k of e1.first) if (!near(k.mid, (m1.xPx - e1.bb) / 2, 0.1)) bad.push(`① r${PER_ROW_ERR.idx} ${k.col} 第一行中線 ${k.mid} ≠ ${(m1.xPx - e1.bb) / 2}`)
  if (Math.max(...e1.heights) - Math.min(...e1.heights) > 0.5) bad.push(`① r${PER_ROW_ERR.idx} 三區不同高 ${e1.heights.join('/')}`)
  let compared = 0
  for (const r0 of m0.rows) {
    if (r0.idx === PER_ROW_ERR.idx) continue
    const r1 = byIdx(m1, r0.idx)
    if (!r1) { bad.push(`② r${r0.idx} 加錯誤後量不到`); continue }
    r0.heights.forEach((h, i) => { compared++; if (!near(h, r1.heights[i], 0.05)) bad.push(`② r${r0.idx} 列高 ${h} → ${r1.heights[i]}`) })
    for (const k of r0.first) { compared++; const k1 = r1.first.find((x) => x.col === k.col); if (!k1 || !near(k.mid, k1.mid, 0.05)) bad.push(`② r${r0.idx} ${k.col} 第一行中線 ${k.mid} → ${k1?.mid}`) }
    for (const b of r0.blocks) { compared++; const b1 = r1.blocks.find((x) => x.col === b.col && x.what === b.what); if (!b1 || !near(b.mid, b1.mid, 0.05)) bad.push(`② r${r0.idx} ${b.col} ${b.what} 中線 ${b.mid} → ${b1?.mid}`) }
  }
  if (compared === 0) bad.push('儀器失效:沒有沒錯的列可比')
  for (const k of e1.first) {
    if (k.col === PER_ROW_ERR.col) continue
    const k2 = e2.first.find((x) => x.col === k.col)
    if (!k2 || !near(k.mid, k2.mid, 0.05)) bad.push(`③ r${PER_ROW_ERR.idx} ${k.col} 訊息變兩行後第一行中線 ${k.mid} → ${k2?.mid}`)
  }
  return bad
}
{
  const patch = async (p) => { await page.evaluate((p) => window.__tblPatch(p), p); await settleAfterInteraction(page); await settleAfterInteraction(page) }
  const alerts = () => page.evaluate((id) => document.querySelectorAll(`[data-first-line-fixture] [data-cell-id="${id}"] li, [data-first-line-fixture] [data-cell-id="${id}"] [data-dt-cell-error]`).length, PER_ROW_ERR.cell)
  const run = async (cfg) => {
    await loadStory(firstLineUrl(cfg), '[data-first-line-fixture] [role="row"][data-row-index]')
    if (!(await page.evaluate(() => typeof window.__tblPatch === 'function'))) return { instrument: '夾具沒有 __tblPatch' }
    const m0 = await measureStandardRows()
    await patch({ errorMap: { [PER_ROW_ERR.cell]: '金額必填' } })
    const n1 = await alerts(); const m1 = await measureStandardRows()
    await patch({ errorMap: { [PER_ROW_ERR.cell]: ['金額必填', '金額需大於 0'] } })
    const n2 = await alerts(); const m2 = await measureStandardRows()
    const probeBad = lineProbeProblem(m0) || lineProbeProblem(m1) || lineProbeProblem(m2)
    const instrument = probeBad || (n1 === 0 ? '加錯誤後畫面上沒有錯誤訊息' : n2 <= n1 ? `訊息沒有變兩行(${n1} → ${n2})` : '')
    return { instrument, m0, m1, m2 }
  }
  // 產品條件內容(BL-168 (9)):同一列(PRD-002)的 c_span 格執行期多一行產品自己的提示;declared = 有沒有用 getRowHasExtraContent 宣告
  const hints = () => page.evaluate(() => document.querySelectorAll('[data-first-line-fixture] [data-extra-hint]').length)
  const runExtra = async (cfg, declared) => {
    await loadStory(firstLineUrl(cfg), '[data-first-line-fixture] [role="row"][data-row-index]')
    if (!(await page.evaluate(() => typeof window.__tblPatch === 'function'))) return { instrument: '夾具沒有 __tblPatch' }
    const m0 = await measureStandardRows()
    await patch({ extraRows: [PER_ROW_ERR.cell.split(':')[0]], extraDeclared: declared })
    const n1 = await hints(); const m1 = await measureStandardRows()
    const probeBad = lineProbeProblem(m0) || lineProbeProblem(m1)
    const grew = m1.rows.find((r) => r.idx === PER_ROW_ERR.idx)?.heights.some((h) => h > m1.xPx + 4)
    const instrument = probeBad || (n1 !== 1 ? `畫面上的產品提示 ${n1} 則(要 1 則)` : !grew ? '那一列沒有長高(分不出靠上與置中)' : '')
    return { instrument, m0, m1 }
  }
  for (const size of ['sm', 'md', 'lg']) {
    // 多行表用公開第一行寫法的兩行格(f_assignee = DataTableCellContent + ItemPrefix):第一行規則只保證公開寫法的第一行在 (x − 分隔線) ÷ 2;
    // 沒包 DataTableCellContent 的自訂兩行塊(c_twoline)在靠上的列本來就從第一行盒頂開始(md 19 / 20,任何靠上的表都一樣),不拿它驗 ①
    for (const [kind, cols] of [['單行表', ['c_span', 't_currency']], ['多行表(公開寫法的兩行格)', ['c_span', 't_currency', 'f_assignee']]]) {
      const cfg = { size, hug: true, cols, rows: 'single', rowCount: 4, pinLeft: ['c_span'], actions: 1 }
      const r = await run(cfg)
      const bad = r.instrument ? [] : perRowErrorVerdict(r.m0, r.m1, r.m2)
      record('I52', `逐列|${size} ${kind}:置中的表一列出錯 → 只有那一列照第一行規則(①②③)`, !r.instrument && bad.length === 0, r.instrument ? `儀器失效:${r.instrument}` : bad.slice(0, 6).join(' | '))
      if (kind.startsWith('多行')) {
        // 對照組:整張表靠上(明寫 top)時同一套量法必紅、指名 ②(沒錯的多行列離開列中線)
        const t = await run({ ...cfg, verticalAlign: 'top' })
        const tBad = t.instrument ? [] : perRowErrorVerdict(r.m0, t.m1, t.m2)
        record('I52', `逐列對照組|${size} ${kind}:改成整張表靠上 → 判定必紅且指名 ②`, !t.instrument && tBad.some((b) => b.startsWith('②')), t.instrument ? `儀器失效:${t.instrument}` : `得 ${tBad.slice(0, 3).join(' | ') || '0 條(量不出差別)'}`)
      }
      // 產品宣告(getRowHasExtraContent):①(那一列每一格第一行中線 = (x − 分隔線) ÷ 2、三區同高)②(其他列逐像素不動);沒有第二次變化,③ 不適用(m2 = m1)
      const x = await runExtra(cfg, true)
      const xBad = x.instrument ? [] : perRowErrorVerdict(x.m0, x.m1, x.m1)
      record('I52', `逐列|${size} ${kind}:置中的表一列宣告產品額外內容(getRowHasExtraContent)→ 只有那一列照第一行規則(①②)`, !x.instrument && xBad.length === 0, x.instrument ? `儀器失效:${x.instrument}` : xBad.slice(0, 6).join(' | '))
      // 對照組:長出同樣的內容卻沒宣告(= 表格無視訊號時的畫面;規格邊角 ④)→ 判定必紅且指名 ①
      const u = await runExtra(cfg, false)
      const uBad = u.instrument ? [] : perRowErrorVerdict(u.m0, u.m1, u.m1)
      record('I52', `逐列對照組|${size} ${kind}:長出內容卻沒宣告(無視訊號)→ 判定必紅且指名 ①`, !u.instrument && uBad.some((b) => b.startsWith('①')), u.instrument ? `儀器失效:${u.instrument}` : `得 ${uBad.slice(0, 3).join(' | ') || '0 條(量不出差別)'}`)
    }
  }
}
// I52 判定表:lib/vertical-align.ts 的 middleAlignBlockedBy(真的那支)—— 期望值是手寫的規則,不是抄輸出;每個突變至少被一格抓到
// BL-168 (8)(user 2026-12-04「錯誤訊息的對齊要回到逐列」):cellErrors 不是表層擋因;判定表照樣餵「傳了 cellErrors」這一欄
// (真的那支不讀它),好讓「把 cellErrors 加回表層擋因」這個突變有格子可以抓。逐列決議另一張表(resolveRowVerticalAlign)。
{
  const C = (meta) => ({ meta })
  const ROWS = (fn) => fn // 只當標記:editable 可以是「依列判斷」的函式
  // 換不換行逐欄決定(2026-12-04 BL-168 (2)):只有欄定義寫了 meta.wrap: true 的欄算換行欄;沒標的文字欄 / 可開啟文字欄單行截斷
  // [名稱, 欄, spreadsheetMode, 傳了 cellErrors, 期望]
  const CASES = [
    ['自訂格 + 數字 + 人員,沒有可編輯 / 換行 → 可以置中', [C(undefined), C({ type: 'number' }), C({ type: 'person' })], false, false, null],
    ['meta.editable: true → editable', [C({ type: 'number', editable: true })], false, false, 'editable'],
    ['meta.editable 是依列判斷的函式 → editable(不逐列呼叫)', [C({ type: 'number', editable: ROWS(() => false) })], false, false, 'editable'],
    ['meta.editable: false → 不算可編輯', [C({ type: 'number', editable: false })], false, false, null],
    ['試算表模式 → editable(就算沒有可編輯欄)', [C({ type: 'number' })], true, false, 'editable'],
    ['meta.wrap: true → wrap', [C({ type: 'multiSelect', wrap: true })], false, false, 'wrap'],
    ['文字欄標了 wrap: true → wrap', [C({ type: 'string', wrap: true })], false, false, 'wrap'],
    ['文字欄沒標 wrap → 不算換行(單行截斷)', [C({ type: 'string' })], false, false, null],
    ['沒給開啟目標的可開啟文字欄、沒標 wrap → 不算換行(單行截斷)', [C({ type: 'title' })], false, false, null],
    ['meta.wrap: false → 不算換行', [C({ type: 'string', wrap: false })], false, false, null],
    ['傳了 cellErrors、沒有可編輯 / 換行 → 仍可以置中(錯誤只讓出錯那一列靠上)', [C({ type: 'number' })], false, true, null],
    ['可編輯 + 換行 + 錯誤 → 先報 editable', [C({ type: 'string', editable: true, wrap: true })], false, true, 'editable'],
    ['換行 + 錯誤 → wrap', [C({ type: 'number', wrap: true })], false, true, 'wrap'],
  ]
  const judge = (impl, [, cols, spreadsheetMode, hasCellErrors, want]) => {
    let got
    try { got = impl(cols, { spreadsheetMode, hasCellErrors }) } catch (error) { return { ok: false, got: `丟例外 ${error.message}` } }
    return { ok: got === want, got: String(got) }
  }
  for (const c of CASES) { const v = judge(middleAlignBlockedBy, c); record('I52', `判定表|${c[0]}`, v.ok, `得 ${v.got},期望 ${c[4]}`) }
  // 判定表多一欄:警告字句(lib/vertical-align.ts middleAlignWarning)寫出原因與退回的規則 —— 期望的關鍵字是手寫的,不是抄輸出。
  // BL-428 起只剩可編輯一種(明寫 middle 遇換行欄照做置中,那一則是量到列高變了才提醒,見下方「沒宣告提醒」的 rowHeightVariesWarning)
  const WARN = [
    ['editable', ['verticalAlign="middle" 不適用', '可編輯欄', 'meta.editable', 'spreadsheetMode', '第一行規則', '四、行高模式']],
  ]
  const judgeWarn = (impl, [, words]) => { const t = impl(); return { ok: typeof t === 'string' && t.startsWith('[DataTable]') && words.every((w) => t.includes(w)), got: t } }
  for (const w of WARN) { const v = judgeWarn(middleAlignWarning, w); record('I52', `判定表|警告字句(${w[0]})寫出原因與退回的規則`, v.ok, `得「${v.got}」`) }
  const WARN_MUTANTS = [
    ['警告不寫原因', () => '[DataTable] verticalAlign="middle" 不適用,照第一行規則靠上畫'],
    ['警告漏寫試算表模式', () => middleAlignWarning().replace(',或 spreadsheetMode', '')],
    ['警告不寫規格出處', () => middleAlignWarning().replace('「四、行高模式」', '')],
  ]
  for (const [name, impl] of WARN_MUTANTS) {
    const caught = WARN.filter((w) => !judgeWarn(impl, w).ok).length
    record('I52', `判定表對照組|突變「${name}」被抓到 ${caught} 格(必須 ≥ 1)`, caught >= 1)
  }
  const MUTANTS = [
    ['看 inlineEdit 不看 meta.editable(可編輯欄放行)', (cols, o) => middleAlignBlockedBy(cols.map((c) => ({ meta: { ...c.meta, editable: undefined } })), o)],
    ['試算表模式放行', (cols, o) => middleAlignBlockedBy(cols, { ...o, spreadsheetMode: false })],
    ['換行欄放行(不看 meta.wrap)', (cols, o) => middleAlignBlockedBy(cols.map((c) => ({ meta: { ...c.meta, wrap: undefined } })), o)],
    ['文字欄一律算換行(舊規則:跟內容長的表不看 meta.wrap)', (cols, o) => middleAlignBlockedBy(cols.map((c) => (['string', 'title'].includes(c.meta?.type) ? { meta: { ...c.meta, wrap: true } } : c)), o)],
    ['wrap 只要有寫就算(wrap: false 也擋)', (cols, o) => middleAlignBlockedBy(cols.map((c) => (c.meta && 'wrap' in c.meta ? { meta: { ...c.meta, wrap: true } } : c)), o)],
    ['把 cellErrors 加回表層擋因(0.1.0-beta.160 第一版)', (cols, o) => middleAlignBlockedBy(cols, o) ?? (o.hasCellErrors ? 'cellErrors' : null)],
  ]
  for (const [name, impl] of MUTANTS) {
    const caught = CASES.filter((c) => !judge(impl, c).ok).length
    record('I52', `判定表對照組|突變「${name}」被抓到 ${caught} 格(必須 ≥ 1)`, caught >= 1)
  }
  // 逐列判定表(lib/vertical-align.ts resolveRowVerticalAlign,真的那支):整張表的對齊 × 這一列此刻有沒有格子錯誤 × 產品有沒有宣告額外內容
  // (getRowHasExtraContent;BL-168 (9))= 8 格,期望值手寫:置中的表裡任一訊號為真 → 這一列靠上;靠上的表兩個訊號都沒作用
  const ROW_CASES = [
    ['置中的表 × 有錯 × 沒宣告 → 這一列靠上(第一行規則)', 'middle', true, false, 'top'],
    ['置中的表 × 沒錯 × 沒宣告 → 照表置中', 'middle', false, false, 'middle'],
    ['置中的表 × 沒錯 × 宣告有額外內容 → 這一列靠上', 'middle', false, true, 'top'],
    ['置中的表 × 有錯 × 宣告有額外內容 → 這一列靠上(兩者同時)', 'middle', true, true, 'top'],
    ['靠上的表 × 有錯 × 沒宣告 → 靠上(沒作用)', 'top', true, false, 'top'],
    ['靠上的表 × 沒錯 × 宣告有額外內容 → 靠上(沒作用)', 'top', false, true, 'top'],
    ['靠上的表 × 有錯 × 宣告有額外內容 → 靠上', 'top', true, true, 'top'],
    ['靠上的表 × 沒錯 × 沒宣告 → 靠上', 'top', false, false, 'top'],
  ]
  const judgeRow = (impl, [, table, err, extra, want]) => { let got; try { got = impl(table, { cellError: err, extraContent: extra }) } catch (error) { return { ok: false, got: `丟例外 ${error.message}` } } return { ok: got === want, got: String(got) } }
  for (const c of ROW_CASES) { const v = judgeRow(resolveRowVerticalAlign, c); record('I52', `逐列判定表|${c[0]}`, v.ok, `得 ${v.got},期望 ${c[4]}`) }
  const ROW_MUTANTS = [
    ['無視列錯誤', (table, r) => resolveRowVerticalAlign(table, { ...r, cellError: false })],
    ['無視產品訊號', (table, r) => resolveRowVerticalAlign(table, { ...r, extraContent: false })],
    ['兩個訊號都要為真才靠上', (table, r) => (table === 'middle' && !(r.cellError && r.extraContent) ? 'middle' : 'top')],
    ['有錯的列反而置中', (table, r) => (r.cellError ? 'middle' : table)],
  ]
  for (const [name, impl] of ROW_MUTANTS) {
    const caught = ROW_CASES.filter((c) => !judgeRow(impl, c).ok).length
    record('I52', `逐列判定表對照組|突變「${name}」被抓到 ${caught} 格(必須 ≥ 1)`, caught >= 1)
  }
  // 三態判定表(lib/vertical-align.ts resolveVerticalAlign,真的那支):要求值(不寫 / top / middle)× 擋因(沒有 / 兩種)= 9 格,期望值手寫。
  // 2026-12-11 BL-428(user 選甲):明寫 middle × 換行欄 → 照做置中、不警告(列高變了由「沒宣告提醒」實量後提醒);明寫 middle × 可編輯 → 照舊退回並警告;
  // 不寫 × 換行欄 → 照舊靠上(自動仍讀 middleBlockedBy)
  const RV = [undefined, 'top', 'middle']
  const BLOCKS = [null, 'editable', 'wrap']
  const wantRV = (req, block) => req === 'top' ? { middle: false, warn: false }
    : block === null ? { middle: true, warn: false }
    : block === 'wrap' && req === 'middle' ? { middle: true, warn: false }
    : { middle: false, warn: req === 'middle' }
  const rvCases = RV.flatMap((req) => BLOCKS.map((block) => [req, block]))
  const judgeRV = (impl, [req, block]) => { const got = impl(req, block); const w = wantRV(req, block); return { ok: !!got && got.middle === w.middle && got.warn === w.warn, got: JSON.stringify(got) } }
  for (const c of rvCases) {
    const v = judgeRV(resolveVerticalAlign, c)
    record('I52', `三態判定表|${c[0] ?? '不寫'} × ${c[1] ?? '沒有擋因'} → ${JSON.stringify(wantRV(...c))}`, v.ok, `得 ${v.got}`)
  }
  const RV_MUTANTS = [
    ['不寫當成 top(預設改回靠上)', (req, block) => resolveVerticalAlign(req ?? 'top', block)],
    ['自動被擋也警告', (req, block) => { const r = resolveVerticalAlign(req, block); return block !== null && req !== 'top' ? { ...r, warn: true } : r }],
    ['明寫 top 仍置中', (req, block) => req === 'top' && block === null ? { middle: true, warn: false } : resolveVerticalAlign(req, block)],
    ['明寫 middle 被擋不警告', (req, block) => ({ ...resolveVerticalAlign(req, block), warn: false })],
    ['明寫 middle 遇換行欄仍退回(BL-428 前)', (req, block) => (req === 'middle' && block === 'wrap' ? { middle: false, warn: true } : resolveVerticalAlign(req, block))],
    ['可編輯也放行(明寫 middle 照做)', (req, block) => (req === 'middle' && block === 'editable' ? { middle: true, warn: false } : resolveVerticalAlign(req, block))],
    ['不寫遇換行欄也置中(自動不讀擋因)', (req, block) => (req === undefined && block === 'wrap' ? { middle: true, warn: false } : resolveVerticalAlign(req, block))],
  ]
  for (const [name, impl] of RV_MUTANTS) {
    const caught = rvCases.filter((c) => !judgeRV(impl, c).ok).length
    record('I52', `三態判定表對照組|突變「${name}」被抓到 ${caught} 格(必須 ≥ 1)`, caught >= 1)
  }
  // 呼叫端:data-table.tsx 真的拿這幾支決定對齊(表層只傳 spreadsheetMode,不看 cellErrors;0.1.0-beta.160 列高合成一套後每一張表都適用),
  // 每一列 / 每一格 / 浮層編輯器的對齊都讀 rowVerticalAlign(row) = resolveRowVerticalAlign(整張表的對齊, { 這一列的格子錯誤, 產品宣告的額外內容 }),
  // data-table.tsx 只在那裡呼叫一次,不另寫一份判斷(BL-168 (8)(9))
  //(其他地方直接讀整張表的 middleAligned 由 audit-data-table-row-mode-ssot.mjs 逐行攔)
  const src = readFileSync(join(ROOT, 'packages/design-system/src/components/DataTable/data-table.tsx'), 'utf8')
  const holds = (t) => /middleAlignBlockedBy\(columns, \{ spreadsheetMode \}\)/.test(t)
    && /const verticalAlignResolved = resolveVerticalAlign\(verticalAlign, middleBlockedBy\)/.test(t)
    && /const middleAligned = verticalAlignResolved\.middle\b/.test(t)
    && /const warnMiddleBlocked = verticalAlignResolved\.warn\b/.test(t)
    && /if \(process\.env\.NODE_ENV !== 'production' && warnMiddleBlocked\)\s*dsDevWarn\('datatable\/middle-on-editable', middleAlignWarning\(\), \{ subject: dsDevSubjectOf\(tableRef\.current\) \}\)/.test(t)
    && /const rowVerticalAlign = \(row: [^)]*\): 'top' \| 'middle' => resolveRowVerticalAlign\(middleAligned \? 'middle' : 'top', \{\s*cellError: cellErrors != null && row\.getVisibleCells\(\)\.some\(\(c\) => errorMessagesOf\(cellErrors\[`\$\{row\.id\}:\$\{c\.column\.id\}`\]\)\.length > 0\),\s*extraContent: getRowHasExtraContent\?\.\(row\.original\) === true,\s*\}\)/.test(t)
    && (t.match(/resolveRowVerticalAlign\(/g) ?? []).length === 1
    && /const rowMiddle = rowVerticalAlign\(row\) === 'middle'/.test(t)
    && /cellEl\(cell, isLastInRegion\(ci, arr\.length, isRight\), rowMiddle[,)]/.test(t)
    && /rowVerticalAlign\(row\) === 'middle' \? 'items-center' : 'items-start'/.test(t)
  record('I52', '呼叫端|data-table.tsx 以 middleAlignBlockedBy(columns, { spreadsheetMode }) + resolveVerticalAlign 決定整張表的對齊與警不警告(只在 warn 為真時經 dsDevWarn 印、代號 datatable/middle-on-editable)、警告用 middleAlignWarning;列 / 格(rowMiddle 傳進 cellEl)/ 浮層編輯器都讀 rowVerticalAlign(row),它是唯一呼叫 resolveRowVerticalAlign(…, { cellError, extraContent: getRowHasExtraContent?.(row.original) === true }) 的地方', holds(src))
  const brokenRow = src.replace('    cellError: cellErrors != null && row.getVisibleCells().some((c) => ', '    cellError: false && row.getVisibleCells().some((c) => ')
  record('I52', '呼叫端對照組|列的對齊無視這一列的錯誤後規則式必須不成立', brokenRow !== src && !holds(brokenRow), brokenRow === src ? '改壞的替換沒有命中(對照組空轉)' : '')
  const brokenSignal = src.replace('    extraContent: getRowHasExtraContent?.(row.original) === true,', '    extraContent: false,')
  record('I52', '呼叫端對照組|列的對齊無視產品訊號(getRowHasExtraContent)後規則式必須不成立', brokenSignal !== src && !holds(brokenSignal), brokenSignal === src ? '改壞的替換沒有命中(對照組空轉)' : '')
  const brokenSecond = src.replace("rowVerticalAlign(row) === 'middle' ? 'items-center' : 'items-start'", "resolveRowVerticalAlign(middleAligned ? 'middle' : 'top', { cellError: false, extraContent: false }) === 'middle' ? 'items-center' : 'items-start'")
  record('I52', '呼叫端對照組|浮層編輯器另寫一份逐列推導後規則式必須不成立', brokenSecond !== src && !holds(brokenSecond), brokenSecond === src ? '改壞的替換沒有命中(對照組空轉)' : '')
  const brokenCell = src.replace('cellEl(cell, isLastInRegion(ci, arr.length, isRight), rowMiddle,', 'cellEl(cell, isLastInRegion(ci, arr.length, isRight), middleAligned,')
  record('I52', '呼叫端對照組|格子改讀整張表的對齊(不讀這一列的)後規則式必須不成立', brokenCell !== src && !holds(brokenCell), brokenCell === src ? '改壞的替換沒有命中(對照組空轉)' : '')
  const brokenTable = src.replace('middleAlignBlockedBy(columns, { spreadsheetMode })', 'middleAlignBlockedBy(columns, { spreadsheetMode, hasCellErrors: cellErrors !== undefined })')
  record('I52', '呼叫端對照組|把 cellErrors 加回表層擋因後規則式必須不成立', brokenTable !== src && !holds(brokenTable), brokenTable === src ? '改壞的替換沒有命中(對照組空轉)' : '')
  const broken3 = src.replace('resolveVerticalAlign(verticalAlign, middleBlockedBy)', "resolveVerticalAlign(verticalAlign ?? 'top', middleBlockedBy)")
  record('I52', '呼叫端對照組|預設改回靠上(不寫當 top)後規則式必須不成立', broken3 !== src && !holds(broken3), broken3 === src ? '改壞的替換沒有命中(對照組空轉)' : '')
  // 「自動被擋不警告」由三態判定表的警告欄 + 這條 + 下方「提醒收集」(換行欄的表不寫 = 0 則)守:警告只在 warnMiddleBlocked 為真時印
  const broken4 = src.replace("if (process.env.NODE_ENV !== 'production' && warnMiddleBlocked)", "if (process.env.NODE_ENV !== 'production' && middleBlockedBy !== null)")
  record('I52', '呼叫端對照組|警告改成只看有沒有擋因(自動被擋也警告)後規則式必須不成立', broken4 !== src && !holds(broken4), broken4 === src ? '改壞的替換沒有命中(對照組空轉)' : '')
  const broken2 = src.replace("dsDevWarn('datatable/middle-on-editable', middleAlignWarning(), {", "dsDevWarn('datatable/middle-on-editable', '[DataTable] verticalAlign 不適用', {")
  record('I52', '呼叫端對照組|警告改成自己寫字句後規則式必須不成立', broken2 !== src && !holds(broken2), broken2 === src ? '改壞的替換沒有命中(對照組空轉)' : '')
  const broken5 = src.replace("if (process.env.NODE_ENV !== 'production' && warnMiddleBlocked)", 'if (warnMiddleBlocked)')
  record('I52', '呼叫端對照組|拿掉開發判斷(正式建置也檢查、帶著字句)後規則式必須不成立', broken5 !== src && !holds(broken5), broken5 === src ? '改壞的替換沒有命中(對照組空轉)' : '')
  // 開頭 return 的寫法 esbuild 會把 middleAlignWarning 留在正式包(lib/dev-warnings.ts)
  const broken6 = src.replace("if (process.env.NODE_ENV !== 'production' && warnMiddleBlocked)", "if (process.env.NODE_ENV === 'production' || !warnMiddleBlocked) return")
  record('I52', '呼叫端對照組|改回開頭 return(字句的函式留在正式包)後規則式必須不成立', broken6 !== src && !holds(broken6), broken6 === src ? '改壞的替換沒有命中(對照組空轉)' : '')
}

// ── I52「沒宣告提醒」(2026-12-11 BL-416;BL-428 加第 (5) 件與換行欄那一則;規格「四、行高模式」垂直對齊開發時提醒)──
// 置中的表裡有一列比其他置中列高 → 開發時提醒一次、逐一指名那幾列與撐高它的欄:撐高的是換行欄 → datatable/middle-row-height-varies
// (明寫置中、列高卻會變),其他欄 → datatable/undeclared-extra-content(長出沒宣告的內容);分則 = lib/vertical-align.ts splitExtraContentHits。
// 判準(lib/vertical-align.ts undeclaredExtraContentRows):格 (1) 盒比一行高 + (2) 不是 DS 自己負責置中的兩行格撐的 + (3) 比同一欄在其他置中列裡最矮的還高
// + (4) 第一行真的錯開(第一行中線離盒中線 > 1px;只有部分列是 32 下拉這種單一控件時,前三件都成立但畫面沒錯開);
// 列 (5) 比此刻置中列裡最矮的一列高(> 0.5px,沒有「差一點可以」的容許值;BL-428 —— 換行欄最多兩行、同一列另一格每一列三行時 (1)–(4) 都成立、列高卻不變)。
// 分五層驗:(a) 判定表 + 突變(真的那支);(b) 兩則字句 + 分則判定表;(c) 呼叫端規則式 + 對照組;
// (d) 瀏覽器兩面對照:把真的 readMiddleRowCells + undeclaredExtraContentRows 原始碼注入頁面(data-table.tsx 開發檢查跑的同一支),
//     DS 的成員表與全部單行的表不得報、每一列都手寫兩行的表不得報、宣告了的不得報;第一行對齊夾具「長出內容卻沒宣告」必報且指名那一列那一欄;
// (e) 提醒收集(BL-428 / BL-429):閘自己建的開發模式 Storybook 在載入前放收集器,讀回 DS 真的記下的提醒(代號、哪一張表、字句),再交給消費端的認領判定;正式建置那一份同一個夾具 0 則當對照組。
{
  const F = 22 // 判定表用的第一行盒高(md:一行 20 + 上下框 1;數字只要自洽,判定與尺寸無關)
  // lineOff(第一行中線離盒中線)預設 = 內容往下疊(第一行在盒頂,離中線半個多出來的高);單一控件(32 下拉)寫 0
  // 列高預設 = 那一列最高的盒(列由最高的格撐);要單獨驗 (5) 的格另外寫列高
  const row = (rowIndex, cells, height) => {
    const cs = cells.map(([colId, box, dsTwoLine = null, lineOff = Math.max(0, (box - F) / 2)]) => ({ colId, box, dsTwoLine, lineOff }))
    return { rowIndex, height: height ?? Math.max(...cs.map((c) => c.box)), cells: cs }
  }
  const single = (n, cols) => Array.from({ length: n }, (_, i) => row(i, cols.map((c) => [c, F])))
  // 列高不變的換行欄表:換行欄最多兩行(40)、c_threeline 每一列三行(58)
  const clamp = (wrapBox, height) => [row(0, [['t_wrapclamp', F], ['c_threeline', 58]]), row(1, [['t_wrapclamp', wrapBox], ['c_threeline', 58]], height), row(2, [['t_wrapclamp', F], ['c_threeline', 58]])]
  // [名稱, 列, 期望(列號 → 欄)];期望值是手寫的規則,不是抄輸出
  const CASES = [
    ['全部單行的表 → 不報', single(4, ['name', 'amount']), []],
    ['成員表:每一列頭像 + 名字 + email(DS 兩行格)、32 的角色下拉 → 不報', [0, 1, 2, 3].map((i) => row(i, [['member', 38, 38], ['role', 32, null, 0], ['joined', F]])), []],
    ['成員表角色欄:擁有者那一列純文字、其他列 32 的角色下拉(單一控件,中線 = 盒中線)→ 不報(第一行沒錯開;核對後補)', [row(0, [['member', 38, 38], ['role', F]]), ...[1, 2, 3].map((i) => row(i, [['member', 38, 38], ['role', 32, null, 0]]))], []],
    ['第一行中線離盒中線剛好 1px(容差內)→ 不報', [row(0, [['c_span', F]]), row(1, [['c_span', 40, null, 1]])], []],
    ['第一行量不到(NaN)→ 不報(看不到不指控)', [row(0, [['c_span', F]]), row(1, [['c_span', 40, null, NaN]])], []],
    ['夾具:只有一列的自訂格多一行提示、沒宣告 → 報那一列那一欄', [row(0, [['c_span', F], ['amount', F]]), row(1, [['c_span', 40], ['amount', F]]), row(2, [['c_span', F], ['amount', F]])], [[1, ['c_span']]]],
    ['每一列都手寫兩行的格(同一欄每一列一樣高)→ 不報(每一列都有的第二行不用宣告)', [0, 1, 2].map((i) => row(i, [['owner', 36], ['amount', F]])), []],
    ['同一列另一欄每一列都兩行、只有一欄長出來 → 只報長出來的那一欄(每一列都有的不算)', [row(0, [['a', F], ['owner', 36]]), row(1, [['a', 54], ['owner', 36]]), row(2, [['a', F], ['owner', 36]])], [[1, ['a']]]],
    ['DS 兩行格只出現在某一列(description 條件出現)→ 不報(DS 自己負責置中)', [row(0, [['member', 38, 38]]), row(1, [['member', F]]), row(2, [['member', F]])], []],
    ['DS 兩行格外又多一行產品內容(盒比那一塊高)、只有那一列 → 報', [row(0, [['member', 38, 38]]), row(1, [['member', 54, 38]]), row(2, [['member', 38, 38]])], [[1, ['member']]]],
    ['只有一列置中(比不出是不是每一列都有)→ 不報', [row(0, [['c_span', 40]])], []],
    ['比同欄最矮的高 0.4px(容差內;第一行錯開寫成 5px,只驗盒高容差這一件)→ 不報', [row(0, [['c_span', F]]), row(1, [['c_span', F + 0.4, null, 5]])], []],
    ['兩列各長出不同欄 → 依列序各報各的欄', [row(0, [['a', F], ['b', F]]), row(1, [['a', 40], ['b', F]]), row(2, [['a', F], ['b', 44]])], [[1, ['a']], [2, ['b']]]],
    ['量到比一行矮的盒(儀器讀錯第一行盒高;不可能的輸入;第一行錯開寫成 5px,只驗「比一行高」這一件)→ 不報', [row(0, [['a', 10]]), row(1, [['a', 20, null, 5]])], []],
    // (5)(BL-428):列高不變的表不報;列高變了 —— 哪怕只多 1px —— 就報
    ['換行欄最多兩行、同一列另一格每一列三行(列高不變)→ 不報((5);換行那一格 (1)–(4) 都成立)', clamp(40), []],
    ['換行欄撐過每一列三行的格(那一列比其他列高)→ 報那一列的換行欄', clamp(76), [[1, ['t_wrapclamp']]]],
    ['那一列比最矮的列高 1px(超過次像素就報;沒有「差一點可以」的容許值)→ 報', clamp(59), [[1, ['t_wrapclamp']]]],
    ['那一列比最矮的列高 0.4px(次像素捨入)→ 不報', clamp(40, 58.4), []],
    ['那一列列高量不到(NaN)→ 不報(看不到不指控)', [row(0, [['c_span', F]]), row(1, [['c_span', 40]], NaN), row(2, [['c_span', F]])], []],
  ]
  const fmt = (r) => JSON.stringify(r.map((x) => [x.rowIndex, x.colIds]))
  const judge = (impl, [, rows, want]) => { let got; try { got = impl(rows, F) } catch (error) { return { ok: false, got: `丟例外 ${error.message}` } } return { ok: fmt(got) === JSON.stringify(want), got: fmt(got) } }
  for (const c of CASES) { const v = judge(undeclaredExtraContentRows, c); record('I52', `沒宣告提醒判定表|${c[0]}`, v.ok, `得 ${v.got},期望 ${JSON.stringify(c[2])}`) }
  // 突變:同一條規則拿掉或改壞其中一件(寫成可調的一份,只給對照組用;正本只有 lib 那支)
  const variant = ({ tol = 0.5, line = true, sameCol = true, ds = 'compare', off = true, offTol = 1, rowCheck = true, rowTol = tol, nanAsTall = false }) => (rows, f) => {
    const colMin = new Map()
    let rowMin = Infinity
    for (const r of rows) {
      if (Number.isFinite(r.height)) rowMin = Math.min(rowMin, r.height)
      for (const c of r.cells) colMin.set(c.colId, Math.min(colMin.get(c.colId) ?? Infinity, c.box))
    }
    const heightOf = (r) => (nanAsTall && !Number.isFinite(r.height) ? Infinity : r.height)
    return rows.filter((r) => !rowCheck || heightOf(r) > rowMin + rowTol).map((r) => ({ rowIndex: r.rowIndex, colIds: r.cells.filter((c) => (!line || c.box > f + tol)
      && !(ds === 'compare' ? c.dsTwoLine != null && c.box <= c.dsTwoLine + tol : ds === 'always' ? c.dsTwoLine != null : false)
      && (!sameCol || c.box > colMin.get(c.colId) + tol)
      && (!off || c.lineOff > offTol)).map((c) => c.colId) })).filter((r) => r.colIds.length > 0)
  }
  const MUTANTS = [
    ['不比同一欄(每一列都有的也報)', variant({ sameCol: false })],
    ['不認 DS 兩行格', variant({ ds: 'never' })],
    ['DS 兩行格一律放行(不比那一塊的高)', variant({ ds: 'always' })],
    ['拿掉容差', variant({ tol: 0 })],
    ['不看比一行高', variant({ line: false })],
    ['不看第一行有沒有錯開(只看盒高 = 核對前的判準)', variant({ off: false })],
    ['第一行錯開不留容差', variant({ offTol: 0 })],
    ['拿掉 (5)(列高不變的表也報 = BL-428 前的判準)', variant({ rowCheck: false })],
    ['列高留「差一點可以」的容許值(4px)', variant({ rowTol: 4 })],
    ['列高量不到當成最高(看不到也指控)', variant({ nanAsTall: true })],
    ['只報第一列', (rows, f) => undeclaredExtraContentRows(rows, f).slice(0, 1)],
  ]
  // 對照組的對照:突變產生器什麼都不改時必須跟正本同一個答案(否則上面「被抓到」可能只是產生器自己寫錯)
  record('I52', '沒宣告提醒判定表對照組|突變產生器不改任何一件時與正本逐格相同', CASES.every((c) => judge(variant({}), c).ok))
  for (const [name, impl] of MUTANTS) {
    const caught = CASES.filter((c) => !judge(impl, c).ok).length
    record('I52', `沒宣告提醒判定表對照組|突變「${name}」被抓到 ${caught} 格(必須 ≥ 1)`, caught >= 1)
  }
  // (b) 兩則字句:逐一指名每一列與每一欄、寫出三個做法(整張表 top / 那一列宣告 / 消費端認領)與規格出處(期望的關鍵字手寫)
  const SENTENCES = [
    ['長出沒宣告的內容(undeclaredExtraContentWarning)', undeclaredExtraContentWarning, 'c_span', 'c_flex', ['[DataTable]', 'getRowHasExtraContent', 'verticalAlign="top"', '認領', '邊角 ④']],
    ['明寫置中但列高會變(rowHeightVariesWarning)', rowHeightVariesWarning, 't_wrapclamp', 't_wrap', ['[DataTable]', 'verticalAlign="middle"', 'verticalAlign="top"', 'getRowHasExtraContent', '認領', '四、行高模式']],
  ]
  for (const [name, fn, colA, colB, words] of SENTENCES) {
    const ONE = [{ rowId: 'PRD-002', colIds: [colA] }]
    const TWO = [{ rowId: 'PRD-002', colIds: [colA] }, { rowId: 'PRD-004', colIds: [colA, colB] }]
    const sentenceOk = (impl) => [ONE, TWO].every((rows) => {
      const t = impl(rows)
      return typeof t === 'string' && words.every((w) => t.includes(w)) && rows.every((r) => t.includes(`列「${r.rowId}」`) && r.colIds.every((c) => t.includes(`「${c}」`)))
    })
    record('I52', `沒宣告提醒判定表|${name}逐一指名每一列與每一欄、寫出三個做法與規格出處`, sentenceOk(fn), `得「${fn(TWO)}」`)
    for (const [mutant, impl] of [
      ['不指名列', (rows) => fn(rows.map((r) => ({ ...r, rowId: '' })))],
      ['只指名第一列', (rows) => fn(rows.slice(0, 1))],
      ['不寫可以認領', (rows) => fn(rows).replaceAll('認領', '')],
    ]) record('I52', `沒宣告提醒判定表對照組|${name}突變「${mutant}」被抓到`, !sentenceOk(impl))
  }
  // 分則判定表(lib/vertical-align.ts splitExtraContentHits,真的那支):撐高的欄是換行欄 → 換行那一則;其他 → 沒宣告那一則;同一列兩種都有 → 兩則各帶自己那幾欄
  const WRAP_COLS = new Set(['t_wrapclamp', 't_wrap'])
  const SPLIT = [
    ['沒有命中 → 兩則都空', [], { wrap: [], undeclared: [] }],
    ['換行欄撐高 → 換行那一則', [{ rowIndex: 1, colIds: ['t_wrapclamp'] }], { wrap: [[1, ['t_wrapclamp']]], undeclared: [] }],
    ['自訂格撐高 → 沒宣告那一則', [{ rowIndex: 1, colIds: ['c_span'] }], { wrap: [], undeclared: [[1, ['c_span']]] }],
    ['同一列兩種都有 → 兩則各列一次、各帶自己那幾欄', [{ rowIndex: 2, colIds: ['c_span', 't_wrap'] }], { wrap: [[2, ['t_wrap']]], undeclared: [[2, ['c_span']]] }],
    ['兩列各一種 → 各歸各的', [{ rowIndex: 1, colIds: ['t_wrapclamp'] }, { rowIndex: 3, colIds: ['c_span'] }], { wrap: [[1, ['t_wrapclamp']]], undeclared: [[3, ['c_span']]] }],
  ]
  const fmtSplit = (r) => JSON.stringify({ wrap: r.wrap.map((x) => [x.rowIndex, x.colIds]), undeclared: r.undeclared.map((x) => [x.rowIndex, x.colIds]) })
  const judgeSplit = (impl, [, hits, want]) => { let got; try { got = impl(hits, WRAP_COLS) } catch (error) { return { ok: false, got: `丟例外 ${error.message}` } } return { ok: fmtSplit(got) === JSON.stringify(want), got: fmtSplit(got) } }
  for (const c of SPLIT) { const v = judgeSplit(splitExtraContentHits, c); record('I52', `沒宣告提醒分則判定表|${c[0]}`, v.ok, `得 ${v.got},期望 ${JSON.stringify(c[2])}`) }
  const copy = (h) => ({ rowIndex: h.rowIndex, colIds: [...h.colIds] })
  for (const [name, impl] of [
    ['全部算沒宣告(BL-416 原樣:換行欄也報成沒宣告)', (hits) => ({ wrap: [], undeclared: hits.map(copy) })],
    ['同一列兩種都有只算換行', (hits, w) => { const r = splitExtraContentHits(hits, w); const inWrap = new Set(r.wrap.map((x) => x.rowIndex)); return { wrap: r.wrap, undeclared: r.undeclared.filter((x) => !inWrap.has(x.rowIndex)) } }],
    ['整列的欄一起帶走(不分欄)', (hits, w) => ({ wrap: hits.filter((h) => h.colIds.some((c) => w.has(c))).map(copy), undeclared: hits.filter((h) => h.colIds.some((c) => !w.has(c))).map(copy) })],
  ]) {
    const caught = SPLIT.filter((c) => !judgeSplit(impl, c).ok).length
    record('I52', `沒宣告提醒分則判定表對照組|突變「${name}」被抓到 ${caught} 格(必須 ≥ 1)`, caught >= 1)
  }
  // (c) 呼叫端:只在非正式建置(process.env.NODE_ENV !== 'production';2026-12-11 協調者採乙案)、整張表置中、而且有自訂格或有換行欄(= 明寫 middle;BL-428)時量;
  //     量法 = readMiddleRowCells(表格根節點, 版面盒高),判定 = undeclaredExtraContentRows,分則 = splitExtraContentHits(換行欄 = meta.wrap 的欄),
  //     兩則各經 dsDevWarn 印一次、記下這張表(dsDevSubjectOf(根節點))、逐一指名那幾列;記號:第一行盒(有錯 / 沒錯兩支放的是同一個 contentBox)標 data-dt-cell-box、列標 data-row-align
  const src = readFileSync(join(ROOT, 'packages/design-system/src/components/DataTable/data-table.tsx'), 'utf8')
  const holds = (t) => /if \(process\.env\.NODE_ENV !== 'production' && extraContentWarnedRef\.current\.size !== 2 && middleAligned && \(hasCustomCells \|\| middleBlockedBy === 'wrap'\)\) \{\s*const frame = requestAnimationFrame\(/.test(t)
    && /const read = root \? readMiddleRowCells\(root, layoutBoxHeight\) : null/.test(t)
    && /const wrapColIds = new Set\(table\.getAllLeafColumns\(\)\.filter\(\(c\) => \(c\.columnDef\.meta as \{ wrap\?: boolean \} \| undefined\)\?\.wrap === true\)\.map\(\(c\) => c\.id\)\)/.test(t)
    && /const split = splitExtraContentHits\(undeclaredExtraContentRows\(read\.rows, read\.firstLine\), wrapColIds\)/.test(t)
    && /const subject = dsDevSubjectOf\(root\)/.test(t)
    && /hits\.flatMap\(\(h\) => \{ const row = rows\[h\.rowIndex\]; return row \? \[\{ rowId: row\.id, colIds: h\.colIds \}\] : \[\] \}\)/.test(t)
    && /const wrapRows = named\(split\.wrap\)\s*if \(wrapRows\.length > 0 && !warned\.has\('wrap'\)\) \{\s*warned\.add\('wrap'\)\s*dsDevWarn\('datatable\/middle-row-height-varies', rowHeightVariesWarning\(wrapRows\), \{ subject \}\)/.test(t)
    && /const undeclaredRows = named\(split\.undeclared\)\s*if \(undeclaredRows\.length > 0 && !warned\.has\('undeclared'\)\) \{\s*warned\.add\('undeclared'\)\s*dsDevWarn\('datatable\/undeclared-extra-content', undeclaredExtraContentWarning\(undeclaredRows\), \{ subject \}\)/.test(t)
    && /const hasCustomCells = columns\.some\(\(c\) => !c\.meta\?\.type\)/.test(t)
    && (t.match(/data-dt-cell-box=/g) ?? []).length === 1 && /const contentBox = \(\s*<span data-dt-cell-box=\{firstLineBox \? cell\.column\.id : undefined\} className=/.test(t) && (t.match(/\{contentBox\}/g) ?? []).length === 2
    && /data-row-align=\{rowMiddle \? 'middle' : 'top'\}/.test(t)
  record('I52', '沒宣告提醒呼叫端|data-table.tsx 只在非正式建置、整張表置中且有自訂格或換行欄時以 readMiddleRowCells(根節點, layoutBoxHeight) + undeclaredExtraContentRows 判、splitExtraContentHits 分則,兩則各經 dsDevWarn 印一次(記下這張表、逐一指名那幾列);第一行盒(有錯 / 沒錯兩支同一個)標 data-dt-cell-box、列標 data-row-align', holds(src))
  const CALL_BROKEN = [
    ['拿掉開發判斷(正式建置也量、帶著字句)', "if (process.env.NODE_ENV !== 'production' && extraContentWarnedRef.current.size !== 2", 'if (extraContentWarnedRef.current.size !== 2'],
    ['改回開頭 return(量與判的函式、字句留在正式包;lib/dev-warnings.ts)', "if (process.env.NODE_ENV !== 'production' && extraContentWarnedRef.current.size !== 2 && middleAligned && (hasCustomCells || middleBlockedBy === 'wrap')) {", "if (process.env.NODE_ENV === 'production' || extraContentWarnedRef.current.size === 2 || !middleAligned || !(hasCustomCells || middleBlockedBy === 'wrap')) return"],
    ['明寫置中的換行欄表不量(只量有自訂格的表 = BL-416 原樣)', "&& (hasCustomCells || middleBlockedBy === 'wrap')) {", '&& hasCustomCells) {'],
    ['換行那一則不只提醒一次', "warned.add('wrap')\n", '\n'],
    ['第一行盒沒標記號', '<span data-dt-cell-box={firstLineBox ? cell.column.id : undefined} className={cn(', '<span className={cn('],
    ['有錯誤訊息的格另寫一個沒標記號的盒', '              {contentBox}\n', "              <span className={cn('flex-1 min-w-0 flex', firstLineBoxClass)}>{content}</span>\n"],
    ['列不標實際對齊', "data-row-align={rowMiddle ? 'middle' : 'top'}", "data-row-align={middleAligned ? 'middle' : 'top'}"],
    ['換行那一則改成自己寫字句', 'rowHeightVariesWarning(wrapRows)', "'[DataTable] 列高會變'"],
    ['沒宣告那一則改成自己寫字句', 'undeclaredExtraContentWarning(undeclaredRows)', "'[DataTable] 有列沒宣告'"],
    ['不分兩則(換行欄也報成沒宣告)', 'splitExtraContentHits(undeclaredExtraContentRows(read.rows, read.firstLine), wrapColIds)', '{ wrap: [], undeclared: undeclaredExtraContentRows(read.rows, read.firstLine) }'],
    ['只指名第一列', 'hits.flatMap((h) =>', 'hits.slice(0, 1).flatMap((h) =>'],
  ]
  for (const [name, from, to] of CALL_BROKEN) {
    const broken = src.replace(from, to)
    record('I52', `沒宣告提醒呼叫端對照組|${name}後規則式必須不成立`, broken !== src && !holds(broken), broken === src ? '改壞的替換沒有命中(對照組空轉)' : '')
  }
  // (d) 瀏覽器兩面對照(真的那兩支注入頁面;量法 = 版面盒高,同 lib/layout-box.ts —— DS 全域 border-box,computed height 就是外框)
  const detect = () => page.evaluate(([readSrc, judgeSrc]) => {
    const read = new Function(`return (${readSrc})`)()
    const judgeRows = new Function(`return (${judgeSrc})`)()
    const roots = [...document.querySelectorAll('[data-data-table-outer]')].filter((el) => !el.parentElement?.closest('[data-data-table-outer]'))
    return roots.map((root) => {
      const r = read(root, (el) => parseFloat(getComputedStyle(el).height))
      if (!r) return { err: '量不到第一行盒' }
      const cells = r.rows.flatMap((x) => x.cells)
      const tall = cells.filter((c) => c.box > r.firstLine + 0.5).length
      // DS 兩行格:讀得到那一塊、而且盒高沒超過它(條件 (2) 在真的 DOM 上認得出來)
      const ds = cells.filter((c) => c.dsTwoLine != null && c.box > r.firstLine + 0.5 && c.box <= c.dsTwoLine + 0.5).length
      return { firstLine: r.firstLine, rows: r.rows.length, cells: cells.length, tall, ds, hits: judgeRows(r.rows, r.firstLine), samples: r.rows }
    })
  }, [readMiddleRowCells.toString(), undeclaredExtraContentRows.toString()])
  const show = (t) => (t.err ? t.err : `置中列 ${t.rows}、格 ${t.cells}、比一行高 ${t.tall}、DS 兩行格 ${t.ds}、報 ${JSON.stringify(t.hits.map((h) => [h.rowIndex, h.colIds]))}`)
  // 不得報:DS 的成員表(展示「自動行高 × 整列置中:專案成員」;每一列都比一行高 —— 儀器必須看得到那些高的格、認得出成員那一格是 DS 兩行格,否則「不報」是空轉)
  await loadStory(`${BASE}/iframe.html?id=design-system-components-datatable-展示--row-height-middle-members&viewMode=story`, '[role="row"][data-row-index]')
  {
    const [t] = await detect()
    const seen = t && !t.err && t.rows >= 4 && t.tall >= 4 && t.ds >= 4
    record('I52', `沒宣告提醒瀏覽器|DS 成員表(頭像 + 名字 + email、32 的角色下拉,每一列都比一行高)不報(${t ? show(t) : '沒有表'})`, !!seen && t.hits.length === 0, seen ? '' : '儀器失效:量不到四列置中的列、看不到比一行高的格、或認不出 DS 兩行格(不報是空轉)')
  }
  for (const size of ['sm', 'md', 'lg']) {
    const base = { size, hug: true, cols: ['t_string', 'c_span', 't_currency'], rows: 'single', rowCount: 4, pinLeft: ['t_string'], actions: 1 }
    const load = async (cfg) => { await loadStory(firstLineUrl(cfg), '[data-first-line-fixture] [role="row"][data-row-index]'); const [t] = await detect(); return t }
    const flat = await load(base)
    record('I52', `沒宣告提醒瀏覽器|${size} 全部單行的表(含自訂格、三區)不報(${flat ? show(flat) : '沒有表'})`, !!flat && !flat.err && flat.rows === 4 && flat.tall === 0 && flat.hits.length === 0, flat && !flat.err && flat.rows === 4 ? '' : '儀器失效:量不到四列置中的列')
    const undeclared = await load({ ...base, extraRows: ['PRD-002'], extraDeclared: false })
    const want = JSON.stringify([[1, ['c_span']]])
    record('I52', `沒宣告提醒瀏覽器|${size} 夾具長出內容卻沒宣告 → 必報第 2 列(PRD-002)的 c_span(${undeclared ? show(undeclared) : '沒有表'})`, !!undeclared && !undeclared.err && JSON.stringify(undeclared.hits.map((h) => [h.rowIndex, h.colIds])) === want, `期望 ${want}`)
    const declared = await load({ ...base, extraRows: ['PRD-002'] })
    record('I52', `沒宣告提醒瀏覽器|${size} 同一列宣告了(getRowHasExtraContent)→ 那一列靠上、不報(${declared ? show(declared) : '沒有表'})`, !!declared && !declared.err && declared.rows === 3 && declared.hits.length === 0, declared && !declared.err && declared.rows === 3 ? '' : '儀器失效:置中的列不是 3 列(宣告的那一列應該靠上、不在量測範圍)')
    // 不得報(核對後補):成員表角色欄 —— 擁有者那一列純文字、其他列 32 的角色下拉(夾具 c_role)。三列的下拉比一行高、成員格是 DS 兩行格,
    // 儀器必須看得到(否則「不報」是空轉);下拉第一行(下拉裡的字)的中線離盒中線 ≤ 1px。
    // 對照組:同一份量測交給「不看第一行有沒有錯開」(= 核對前的判準)必報那三列的 c_role —— 弄壞判準一次會紅。
    const role = await load({ ...base, cols: ['f_person', 'c_role', 't_date'], pinLeft: ['f_person'] })
    const roleCells = role && !role.err ? role.samples.flatMap((r) => r.cells.filter((c) => c.colId === 'c_role').map((c) => ({ ...c, rowIndex: r.rowIndex }))) : []
    const roleTall = roleCells.filter((c) => c.box > role.firstLine + 0.5)
    const roleSeen = !!role && !role.err && role.rows === 4 && roleTall.length === 3 && role.ds >= 4
    const roleOff = roleTall.length ? Math.max(...roleTall.map((c) => c.lineOff)) : NaN
    record('I52', `沒宣告提醒瀏覽器|${size} 成員表角色欄(擁有者純文字、其他列 32 的角色下拉)第一行沒錯開 → 不報(${role ? show(role) : '沒有表'};下拉第一行離盒中線最多 ${Number.isFinite(roleOff) ? roleOff.toFixed(2) : 'NaN'}px)`,
      roleSeen && roleOff <= 1 && role.hits.length === 0, roleSeen ? '' : '儀器失效:量不到四列置中的列、看不到三格 32 的下拉、或認不出 DS 兩行格')
    const oldRule = roleSeen ? JSON.stringify(variant({ off: false, rowCheck: false })(role.samples, role.firstLine).map((h) => [h.rowIndex, h.colIds])) : '(沒量到)'
    record('I52', `沒宣告提醒瀏覽器對照組|${size} 同一份量測交給「不看第一行有沒有錯開、也不看列高」(核對前的判準)→ 必報第 2-4 列的 c_role(得 ${oldRule})`,
      oldRule === JSON.stringify([[1, ['c_role']], [2, ['c_role']], [3, ['c_role']]]))
    const twoLine = await load({ ...base, cols: ['t_string', 'c_twoline', 't_currency'] })
    record('I52', `沒宣告提醒瀏覽器|${size} 每一列都手寫兩行的格不報(每一列都有的第二行不用宣告;${twoLine ? show(twoLine) : '沒有表'})`, !!twoLine && !twoLine.err && twoLine.rows === 4 && twoLine.tall >= 4 && twoLine.hits.length === 0, twoLine && !twoLine.err && twoLine.tall >= 4 ? '' : '儀器失效:看不到每一列都比一行高的格(不報是空轉)')
  }
  // (e) 提醒收集(2026-12-11 BL-428 / BL-429):DS 的開發檢查只在非正式建置跑(協調者採乙案),靜態 Storybook 是正式建置、什麼都不會記 ——
  //     這一節開閘自己建的**開發模式 Storybook**(devStorybookOrigin:`NODE_ENV=development storybook build`,或 `--dev-build=<dir>` 給一份新鮮的)。
  //     網址帶 dsdevwarn 的那幾次在任何頁面程式跑之前放收集器(key = lib/dev-warnings.ts DS_DEV_WARNING_COLLECTOR_KEY,讀登記表用消費端測試的
  //     同一支 loadDsDevWarningRegistry),DS 記下每一則。讀回 = 真的記下的代號 / 哪一張表 / 字句;頁面沒有收集器 = 儀器失效(不讀成「0 則」)。
  const { registry, collectorKey } = await loadDsDevWarningRegistry({ modulePath: join(ROOT, 'packages/design-system/src/lib/dev-warnings.ts') })
  const dev = await devStorybook()
  await page.addInitScript((key) => { if (new URLSearchParams(location.search).has('dsdevwarn')) globalThis[key] = [] }, collectorKey)
  const readRecords = async () => {
    const raw = await page.evaluate((key) => (Array.isArray(globalThis[key]) ? JSON.parse(JSON.stringify(globalThis[key])) : null), collectorKey)
    return raw == null ? null : validateDsDevWarningRecords(raw)
  }
  const noCollector = '儀器失效:頁面沒有收集器(沒在頁面程式之前放、或網址沒帶 dsdevwarn)—— 不讀成 0 則'
  // 對照組:同一個夾具(列高會變、該記一則)開在正式建置的靜態 Storybook → 收集器在、0 則(正式建置不做開發檢查);開發模式那一份才記得到
  await loadStory(`${firstLineUrl({ size: 'md', hug: true, cols: ['t_string', 't_wrapclamp'], rows: 'single', rowCount: 4, wrapMaxLines: 4, longNoteRows: ['PRD-002'], verticalAlign: 'middle', label: 'Approvals' })}&dsdevwarn=1`, '[data-first-line-fixture] [role="row"][data-row-index]')
  const prodRecords = await readRecords()
  record('I52', `提醒收集對照組|同一個列高會變的夾具開在正式建置的靜態 Storybook → 0 則(得 ${prodRecords ? JSON.stringify(prodRecords.map((r) => r.code)) : '沒有收集器'};正式建置不做開發檢查,這一節才開開發模式建置)`,
    !!prodRecords && prodRecords.length === 0, !prodRecords ? noCollector : JSON.stringify(prodRecords))
  const collect = async (cfg) => {
    await loadStory(`${firstLineUrl(cfg, dev.origin)}&dsdevwarn=1`, '[data-first-line-fixture] [role="row"][data-row-index]', dev.notFound)
    const records = await readRecords()
    const m = await measureStandardRows()
    const [t] = await detect()
    return { records, m, t }
  }
  const codesOf = (x) => JSON.stringify((x.records ?? []).map((r) => [r.code, r.subject]))
  const heightsOf = (m) => m.rows.map((r) => Math.max(...r.heights))
  // 列高不變:換行欄最多兩行(PRD-002 的字變長也只到兩行)、c_threeline 每一列三行 → 照做置中、0 則
  const CONST = { size: 'md', hug: true, cols: ['t_wrapclamp', 'c_threeline'], rows: 'single', rowCount: 4, longNoteRows: ['PRD-002'], verticalAlign: 'middle', label: 'Approvals' }
  const k = await collect(CONST)
  const kHeights = heightsOf(k.m)
  const kSame = kHeights.length === 4 && Math.max(...kHeights) - Math.min(...kHeights) <= 0.5
  const kWrapTall = !!k.t && !k.t.err && k.t.samples.some((r) => r.rowIndex === 1 && r.cells.some((c) => c.colId === 't_wrapclamp' && c.box > k.t.firstLine + 0.5))
  const kOff = offRowCenter(k.m)
  record('I52', `提醒收集|明寫置中 × 換行欄最多兩行 × 每一列三行的自訂格(列高不變)→ 照做置中、0 則提醒(得 ${k.records ? codesOf(k) : '沒有收集器'};列高 ${kHeights.join('/')})`,
    !!k.records && kSame && kWrapTall && kOff.length === 0 && k.records.length === 0,
    !k.records ? noCollector : !kWrapTall ? '儀器失效:PRD-002 的換行欄沒有比一行高(這組測不到 (5))' : !kSame ? `列高不一樣:${kHeights.join('/')}` : kOff.length ? `沒有置中:${kOff.slice(0, 6).join(' | ')}` : codesOf(k))
  // (5) 兩面:同一份量測交給拿掉 (5) 的判準(BL-428 前)→ 必誤報 PRD-002 的換行欄;真的那支 → 不報
  const noRowCheck = kWrapTall ? fmt(variant({ rowCheck: false })(k.t.samples, k.t.firstLine)) : '(沒量到)'
  record('I52', `提醒收集對照組|同一份量測交給拿掉 (5) 的判準 → 必誤報第 2 列(PRD-002)的 t_wrapclamp(得 ${noRowCheck});真的那支不報(得 ${kWrapTall ? fmt(k.t.hits) : '沒量到'})`,
    noRowCheck === JSON.stringify([[1, ['t_wrapclamp']]]) && kWrapTall && k.t.hits.length === 0)
  // 列高會變:換行欄放寬到四行、PRD-002 的字變長 → 照做置中 + 一則 datatable/middle-row-height-varies(乙類),記下 Approvals、指名 PRD-002 與 t_wrapclamp
  const isVaries = (x) => !!x.records && x.records.length === 1 && x.records[0].code === 'datatable/middle-row-height-varies' && x.records[0].subject === 'Approvals'
    && x.records[0].message.includes('列「PRD-002」') && x.records[0].message.includes('「t_wrapclamp」') && registry.get(x.records[0].code)?.kind === 'tradeoff'
  const v = await collect({ ...CONST, wrapMaxLines: 4 })
  const vHeights = heightsOf(v.m)
  const vOff = offRowCenter(v.m)
  record('I52', `提醒收集|明寫置中 × 換行欄放寬到四行、PRD-002 字變長(列高會變)→ 照做置中 + 一則 datatable/middle-row-height-varies,記下 Approvals、指名 PRD-002 與 t_wrapclamp(得 ${v.records ? codesOf(v) : '沒有收集器'};列高 ${vHeights.join('/')})`,
    isVaries(v) && vOff.length === 0 && vHeights[1] > Math.min(...vHeights) + 0.5,
    !v.records ? noCollector : vOff.length ? `沒有照做置中:${vOff.slice(0, 6).join(' | ')}` : !(vHeights[1] > Math.min(...vHeights) + 0.5) ? `儀器失效:PRD-002 沒有比其他列高(${vHeights.join('/')})` : JSON.stringify(v.records))
  // 沒有自訂格也量(BL-428 放寬量的表):只有內建欄 t_string + 換行欄
  const NO_CUSTOM = { size: 'md', hug: true, cols: ['t_string', 't_wrapclamp'], rows: 'single', rowCount: 4, wrapMaxLines: 4, longNoteRows: ['PRD-002'], verticalAlign: 'middle', label: 'Approvals' }
  const n = await collect(NO_CUSTOM)
  record('I52', `提醒收集|沒有自訂格、明寫置中的換行欄表列高會變 → 也量、一則 datatable/middle-row-height-varies(得 ${n.records ? codesOf(n) : '沒有收集器'})`, isVaries(n), !n.records ? noCollector : JSON.stringify(n.records))
  // 同一張表明寫 top、不寫(自動被擋)→ 0 則
  const nTop = await collect({ ...NO_CUSTOM, verticalAlign: 'top' })
  const nAuto = await collect({ ...NO_CUSTOM, verticalAlign: undefined })
  record('I52', `提醒收集|同一張表明寫 top / 不寫(自動靠上)→ 0 則(得 top ${nTop.records ? codesOf(nTop) : '沒有收集器'}、不寫 ${nAuto.records ? codesOf(nAuto) : '沒有收集器'})`,
    !!nTop.records && !!nAuto.records && nTop.records.length === 0 && nAuto.records.length === 0, !nTop.records || !nAuto.records ? noCollector : `${codesOf(nTop)} / ${codesOf(nAuto)}`)
  // 可編輯的表明寫 middle → 一則 datatable/middle-on-editable(甲類寫錯)
  const e = await collect({ size: 'md', hug: true, cols: ['t_string', 'c_span', 'f_assignee'], rows: 'single', rowCount: 3, editable: true, inlineEdit: true, verticalAlign: 'middle', label: 'Approvals' })
  const eOk = !!e.records && e.records.length === 1 && e.records[0].code === 'datatable/middle-on-editable' && e.records[0].subject === 'Approvals' && registry.get(e.records[0].code)?.kind === 'misuse'
  record('I52', `提醒收集|可編輯的表明寫 middle → 一則 datatable/middle-on-editable(寫錯類),記下 Approvals(得 ${e.records ? codesOf(e) : '沒有收集器'})`, eOk, !e.records ? noCollector : JSON.stringify(e.records))
  // 標準列高夾到下限的提醒:只在真的被夾時印(寬鬆密度的下限與生效值都 +8,所以 32–39 沒被夾;修前拿原值比寬鬆的 40,合法的值也印,而且這一類不能認領)
  for (const [density, x, want, warns] of [['lg', 36, 44, false], ['lg', 32, 40, false], ['lg', 30, 40, true], [null, 32, 32, false], [null, 30, 32, true]]) {
    const s = await collect({ size: 'md', hug: false, cols: ['t_string'], rows: 'single', rowCount: 2, standardRowHeight: x, label: 'Approvals', ...(density ? { density } : {}) })
    const hs = heightsOf(s.m)
    // 同一張表的同一則只算一次(同產品稽核 evaluateDsDevWarnings):掛載後密度訊號會再讀一次、印同一句
    const codes = JSON.stringify([...new Set((s.records ?? []).map((r) => JSON.stringify([r.code, r.subject])))].map((r) => JSON.parse(r)))
    const wantCodes = warns ? [['datatable/standard-row-height-below-min', 'Approvals']] : []
    record('I50', `提醒|standardRowHeight ${x}${density ? '、寬鬆密度' : ''}:列高 ${want},${warns ? '被夾到下限 → 印一則 datatable/standard-row-height-below-min' : '沒被夾 → 0 則'}(得 ${s.records ? codes : '沒有收集器'};列高 ${hs.join('/')})`,
      !!s.records && hs.length === 2 && hs.every((h) => Math.abs(h - want) <= 0.5) && codes === JSON.stringify(wantCodes), !s.records ? noCollector : JSON.stringify(s.records))
  }
  // 消費端判定兩面(scripts/audit-consumer-a11y.mjs 同一支 parseDsDevWarningClaims + evaluateDsDevWarnings;認領檔一行 = 代號 | 哪一個 | 理由)
  const CLAIM = 'datatable/middle-row-height-varies | Approvals | 擁有者決定置中:事由換行的那幾列往下漂是已知代價'
  const judgeApp = (records, claimText) => {
    const parsed = parseDsDevWarningClaims(claimText)
    return { errors: parsed.errors, ...evaluateDsDevWarnings({ recordsByApp: { fixture: records ?? [] }, claims: parsed.claims, registry }) }
  }
  const types = (j) => j.red.map((r) => r.type).sort().join(',')
  const consumer = [
    ['列高會變、沒認領 → 紅(unclaimed)', judgeApp(v.records, ''), (j) => types(j) === 'unclaimed'],
    ['同一張表明寫 top → 綠', judgeApp(nTop.records, ''), (j) => j.red.length === 0 && j.claimed.length === 0],
    ['列高會變、認領了 → 綠且印出認領', judgeApp(v.records, CLAIM), (j) => j.errors.length === 0 && j.red.length === 0 && j.claimed.length === 1 && j.claimed[0].reason.includes('擁有者決定置中')],
    ['認領拿掉 → 紅(unclaimed)', judgeApp(v.records, '# 認領拿掉了\n'), (j) => types(j) === 'unclaimed'],
    ['列高不變的表認領了、這次沒觸發 → 綠、只印', judgeApp(k.records, CLAIM), (j) => j.red.length === 0 && j.unusedClaims.length === 1],
    ['可編輯的表寫 middle 還認領 → 紅(misuse + claimed-misuse)', judgeApp(e.records, 'datatable/middle-on-editable | Approvals | 想保留置中'), (j) => types(j) === 'claimed-misuse,misuse'],
  ]
  for (const [name, j, ok] of consumer) {
    const live = !!v.records && !!nTop.records && !!k.records && !!e.records
    record('I52', `提醒收集|消費端判定:${name}(紅 ${types(j) || '無'})`, live && ok(j), live ? JSON.stringify({ red: j.red.map((r) => [r.type, r.code]), claimed: j.claimed.length, unused: j.unusedClaims.length }) : noCollector)
  }
  // 公開範例「明寫置中 × 換行欄:費用報銷核准」:每一列等高(事由最多兩行、申請人每一列三行)→ 照做置中、0 則;
  // 儀器必須看得到事由真的換行(有一列事由那一格比一行高),否則「0 則」是空轉
  await loadStory(`${dev.origin}/iframe.html?id=design-system-components-datatable-展示--row-height-middle-wrap-expenses&viewMode=story&dsdevwarn=1`, '[role="row"][data-row-index]', dev.notFound)
  {
    const records = await readRecords()
    const [t] = await detect()
    const geo = await page.evaluate(() => {
      const root = [...document.querySelectorAll('[data-data-table-outer]')].find((el) => !el.parentElement?.closest('[data-data-table-outer]'))
      const byIndex = new Map()
      for (const rowEl of root.querySelectorAll('[role="row"][data-row-index]')) {
        if (rowEl.closest('[data-data-table-outer]') !== root) continue
        const idx = Number(rowEl.getAttribute('data-row-index'))
        const rr = rowEl.getBoundingClientRect()
        const e = byIndex.get(idx) ?? { idx, h: 0, bb: parseFloat(getComputedStyle(rowEl).borderBottomWidth) || 0, mids: [] }
        e.h = Math.max(e.h, rr.height)
        for (const cell of rowEl.children) {
          if (!/^(cell|gridcell)$/.test(cell.getAttribute('role') ?? '')) continue
          const col = cell.getAttribute('data-column-id') ?? '列操作'
          const content = col === '__select__' ? cell.querySelector('[role="checkbox"]') : cell.lastElementChild?.firstElementChild
          if (!content) continue
          const r = content.getBoundingClientRect()
          if (r.height > 0) e.mids.push({ col, mid: (r.top + r.bottom) / 2 - rr.top })
        }
        byIndex.set(idx, e)
      }
      return [...byIndex.values()]
    })
    const hs = geo.map((r) => r.h)
    const same = hs.length === 5 && Math.max(...hs) - Math.min(...hs) <= 0.5
    // 列中線 = 看得到的區域中線 (列高 − 分隔線) ÷ 2(BL-447)
    const off = geo.flatMap((r) => r.mids.filter((x) => Math.abs(x.mid - (r.h - r.bb) / 2) > 0.5).map((x) => `r${r.idx} ${x.col} ${(x.mid - (r.h - r.bb) / 2).toFixed(2)}`))
    const reasonWraps = !!t && !t.err && t.samples.some((r) => r.cells.some((c) => c.colId === 'reason' && c.box > t.firstLine + 0.5))
    record('I52', `提醒收集|公開範例「明寫置中 × 換行欄:費用報銷核准」每一列等高 → 照做置中、0 則(得 ${records ? records.length : '沒有收集器'} 則;列高 ${hs.map((h) => h.toFixed(2)).join('/')})`,
      !!records && records.length === 0 && same && reasonWraps && off.length === 0 && geo.reduce((n, r) => n + r.mids.length, 0) > 0,
      !records ? noCollector : !reasonWraps ? '儀器失效:報銷事由沒有一格換行(0 則是空轉)' : !same ? `列高不一樣:${hs.join('/')}` : off.length ? `沒有置中:${off.slice(0, 6).join(' | ')}` : JSON.stringify(records))
  }
  console.log('\n--- I52 沒宣告提醒(BL-416 / BL-428)與提醒收集(BL-429)---')
  console.log([...passes, ...failures].filter((l) => l.includes(' I52 | 沒宣告提醒') || l.includes(' I52 | 提醒收集')).join('\n'))
}

// ── I57(2026-12-04,BL-168 (10)):「頭像 + 兩行字」的頭像大小跟整張表的對齊(data-table.spec.md「十一之一」)──
// 規則(user 2026-12-04「甲可以，確保所有這次範疇的表格修正一氣呵成且ssot且在設計上合理有邏輯沒有衝突且沒有漂移」,甲 = 協調者提的這條):
//   整張表置中 → AVATAR_SIZE.block[尺寸]、頭像中線 = 兩行字整塊中線,置中的列再 = 列中線;整張表靠上 → AVATAR_SIZE.inline[尺寸]、頭像中線 = 第一行中線;
//   逐列靠上(格子錯誤 / 產品宣告額外內容)的列不換大小;只有一行字 → inline。容差:尺寸 ±0.5、中線 ±1。
// 三層:(a) 判定表(純函式,瀏覽器那層用同一支)(b) 原始碼:DS 裡每個「頭像 + 兩行字」的 DataTable 格都用公開寫法(DataTableCellContent avatar + description),
//   所在範例都登記在 I57_STORIES(瀏覽器只量登記的)(c) 瀏覽器:登記的範例 + 第一行夾具 sm / md / lg × 置中(含逐列靠上兩列)/ 靠上;
//   對照組 = 置中的表裡使用端手寫 24 的那一格(夾具 f_assignee)必被判錯、指名大小與中線。
// 範圍的實測(2026-12-04,datatable4):有 DataTable 又提到頭像的範例檔裡 68 則非 test-only 範例逐則開過,畫出「頭像 + 兩行字」格子的
//   只有登記的三則(費時 90 秒,不放進每支 PR;新範例由 (b) 逼著登記)。(b) 的界線:只認 DataTableCellContent 裡的寫法,
//   不包 DataTableCellContent 的手寫兩行(夾具 c_twoline 那種量測探針)不在範圍。
const I57_AVATAR = (() => {
  const m = readFileSync(join(ROOT, 'packages/design-system/src/patterns/element-anatomy/item-anatomy.tsx'), 'utf8')
    .match(/inline:\s*\{\s*sm:\s*(\d+),\s*md:\s*(\d+),\s*lg:\s*(\d+)\s*\},\s*block:\s*\{\s*sm:\s*(\d+),\s*md:\s*(\d+),\s*lg:\s*(\d+)\s*\}/)
  return m ? { inline: { sm: +m[1], md: +m[2], lg: +m[3] }, block: { sm: +m[4], md: +m[5], lg: +m[6] } } : null
})()
/** c = { table: 'middle'|'top', rowTop, size, lines, avatarPx, avatarMid, textMid, firstMid, rowMid } → { mode, errs }(量不到的值是 NaN → 判錯) */
const avatarCellVerdict = (c) => {
  const mode = c.lines >= 2 && c.table === 'middle' ? 'block' : 'inline'
  const want = I57_AVATAR?.[mode]?.[c.size]
  const errs = []
  if (!(Math.abs(c.avatarPx - want) <= 0.5)) errs.push(`頭像 ${c.avatarPx} ≠ ${mode} ${want}`)
  if (mode === 'block') {
    if (!(Math.abs(c.avatarMid - c.textMid) <= 1)) errs.push(`頭像中線 ${c.avatarMid} ≠ 兩行字整塊中線 ${c.textMid}`)
    if (!c.rowTop && !(Math.abs(c.textMid - c.rowMid) <= 1)) errs.push(`兩行字整塊中線 ${c.textMid} ≠ 列中線 ${c.rowMid}`)
  } else if (!(Math.abs(c.avatarMid - c.firstMid) <= 1)) errs.push(`頭像中線 ${c.avatarMid} ≠ 第一行中線 ${c.firstMid}`)
  return { mode, errs }
}
{
  record('I57', '儀器|讀得到 item-anatomy.tsx 的 AVATAR_SIZE 兩組', I57_AVATAR != null, '正規式對不上 AVATAR_SIZE 的寫法(要更新本閘)')
  const md = { size: 'md', lines: 2, textMid: 27.8, firstMid: 20, rowMid: 27.8, rowTop: false }
  const TABLE = [
    ['置中 × 兩行 × 32 對齊兩行字整塊 = 列中線', { ...md, table: 'middle', avatarPx: 32, avatarMid: 27.8 }, 0],
    ['置中 × 兩行 × 手寫 24 對第一行(大小、中線兩處錯)', { ...md, table: 'middle', avatarPx: 24, avatarMid: 20 }, 2],
    ['置中 × 兩行 × 32 卻對第一行', { ...md, table: 'middle', avatarPx: 32, avatarMid: 20 }, 1],
    ['置中 × 逐列靠上的列 × 32 對齊兩行字(不比列中線)', { ...md, table: 'middle', rowTop: true, rowMid: 40.3, avatarPx: 32, avatarMid: 27.8 }, 0],
    ['置中 × 逐列靠上的列 × 換成 24(逐列靠上不換大小)', { ...md, table: 'middle', rowTop: true, rowMid: 40.3, avatarPx: 24, avatarMid: 20 }, 2],
    ['置中 × 兩行字整塊不在列中線', { ...md, table: 'middle', avatarPx: 32, avatarMid: 20, textMid: 20 }, 1],
    ['靠上 × 兩行 × 24 對第一行', { ...md, table: 'top', avatarPx: 24, avatarMid: 20 }, 0],
    ['靠上 × 兩行 × 32 對齊兩行字', { ...md, table: 'top', avatarPx: 32, avatarMid: 27.8 }, 2],
    ['置中 × 一行 × 24 對第一行(一行字不受影響)', { ...md, table: 'middle', lines: 1, avatarPx: 24, avatarMid: 27.8, firstMid: 27.8, textMid: 27.8 }, 0],
    ['置中 × 一行 × 32', { ...md, table: 'middle', lines: 1, avatarPx: 32, avatarMid: 27.8, firstMid: 27.8, textMid: 27.8 }, 1],
    ['lg 置中 × 兩行 × 40', { ...md, size: 'lg', table: 'middle', avatarPx: 40, avatarMid: 31.8, textMid: 31.8, rowMid: 31.8 }, 0],
    ['sm 靠上 × 兩行 × 手寫 24(sm 是 20)', { ...md, size: 'sm', table: 'top', avatarPx: 24, avatarMid: 16, firstMid: 16 }, 1],
    ['量不到(NaN)', { ...md, table: 'middle', avatarPx: NaN, avatarMid: NaN }, 2],
  ]
  for (const [name, c, n] of TABLE) {
    const v = avatarCellVerdict(c)
    record('I57', `判定表|${name}:${n} 處錯`, v.errs.length === n, `實得 ${v.errs.length}:${v.errs.join(';') || '無'}`)
  }
}
// (b) 原始碼:登記的範例(story id 由 exportName 推得的那一則;table = 整張表的對齊,topRows = 逐列靠上的列序,依範例資料)
const I57_STORIES = [
  { exportName: 'RowAutoHeightCustomCells', id: 'design-system-components-datatable-展示--row-auto-height-custom-cells', table: 'top', topRows: [] }, // 有換行欄(Key / 標題)
  { exportName: 'RowHeightMiddleMembers', id: 'design-system-components-datatable-展示--row-height-middle-members', table: 'middle', topRows: [] }, // 不寫 verticalAlign、沒有擋因
  // 第 3 / 4 行有格子錯誤(IMPORT_PREVIEW_ERRORS)、第 5 行宣告額外內容(currentRole)→ 列序 1 / 2 / 3 逐列靠上
  { exportName: 'CellErrorsImportPreview', id: 'design-system-components-datatable-展示--cell-errors-import-preview', table: 'middle', topRows: [1, 2, 3] },
]
/** 純函式:[{ rel, text }] → { apiUses, handWritten }(各 { rel, line, owner = 所屬 export, fixtureCol = 夾具的欄 key });下方對照組用合成原文跑同一支 */
const scanAvatarCellSources = (sources) => {
  const apiUses = []; const handWritten = []
  for (const { rel, text: t } of sources) {
    for (const m of t.matchAll(/<DataTableCellContent\b/g)) {
      // 一個元素 = 到它的結束標籤為止;結束標籤在下一個開頭之後(自我結束的寫法)就只看到下一個開頭(不跨進別的格)
      const close = t.indexOf('</DataTableCellContent>', m.index)
      const next = t.indexOf('<DataTableCellContent', m.index + 1)
      const end = close >= 0 && (next < 0 || close < next) ? close : next < 0 ? m.index + 400 : next
      const seg = t.slice(m.index, end)
      const before = t.slice(0, m.index)
      const where = { rel, line: before.split('\n').length, owner: [...before.matchAll(/^export const (\w+)/gm)].pop()?.[1] ?? null, fixtureCol: [...before.matchAll(/case '(\w+)'/g)].pop()?.[1] ?? null }
      if (/\bavatar=\{/.test(seg) && /\bdescription=/.test(seg)) apiUses.push(where)
      else if (/<(Item)?Avatar\b/.test(seg) && /text-caption/.test(seg)) handWritten.push(where)
    }
  }
  return { apiUses, handWritten }
}
const isI57Fixture = (w) => /_first-line-fixture\.tsx$/.test(w.rel)
/** 判定:{ unregistered, stale, badHand, controlKept }(登記表 = I57_STORIES) */
const judgeAvatarCellSources = ({ apiUses, handWritten }, stories) => ({
  unregistered: apiUses.filter((w) => !isI57Fixture(w) && !stories.some((s) => s.exportName === w.owner)),
  stale: stories.filter((s) => !apiUses.some((w) => w.owner === s.exportName)),
  badHand: handWritten.filter((w) => !(isI57Fixture(w) && w.fixtureCol === 'f_assignee')),
  controlKept: handWritten.some((w) => isI57Fixture(w) && w.fixtureCol === 'f_assignee'),
})
{
  // 對照組(合成原文,不寫檔):範例改回手寫 24 + 兩行字 → badHand 指名;沒登記的範例用公開寫法 → unregistered 指名;登記的範例沒了公開寫法 → stale
  const S = 'a.stories.tsx'
  const api = '<DataTableCellContent avatar={{ alt: n }} description={e}>{n}</DataTableCellContent>'
  const hand = '<DataTableCellContent><ItemPrefix><Avatar size={24} alt={n} /></ItemPrefix><span className="flex flex-col"><span>{n}</span><span className="text-caption">{e}</span></span></DataTableCellContent>'
  const reg = [{ exportName: 'Members' }]
  const cases = [
    ['登記的範例用公開寫法', [{ rel: S, text: `export const Members = () => ${api}` }], (j) => !j.unregistered.length && !j.stale.length && !j.badHand.length],
    ['登記的範例改回手寫 24 + 兩行字', [{ rel: S, text: `export const Members = () => ${hand}` }], (j) => j.badHand.length === 1 && j.badHand[0].owner === 'Members' && j.stale.length === 1],
    ['沒登記的範例用公開寫法', [{ rel: S, text: `export const Members = () => ${api}\nexport const Other = () => ${api}` }], (j) => j.unregistered.length === 1 && j.unregistered[0].owner === 'Other'],
    ['一行字(沒有 description)不算', [{ rel: S, text: `export const Members = () => ${api}\nexport const One = () => <DataTableCellContent avatar={{ alt: n }}>{n}</DataTableCellContent>` }], (j) => !j.unregistered.length],
    ['夾具 f_assignee 的手寫是對照組、別的欄手寫要紅', [{ rel: 'x/_first-line-fixture.tsx', text: `case 'f_assignee': ${hand}\ncase 'f_other': ${hand}` }], (j) => j.controlKept && j.badHand.length === 1 && j.badHand[0].fixtureCol === 'f_other'],
  ]
  for (const [name, src, ok] of cases) {
    const j = judgeAvatarCellSources(scanAvatarCellSources(src), reg)
    record('I57', `原始碼判定表|${name}`, ok(j), JSON.stringify(j))
  }
  const SRC_DIR = join(ROOT, 'packages/design-system/src')
  const sources = []
  const walk = (dir) => { for (const e of readdirSync(dir, { withFileTypes: true })) { const p = join(dir, e.name); if (e.isDirectory()) walk(p); else if (e.name.endsWith('.tsx') && e.name !== 'data-table.tsx') { const text = readFileSync(p, 'utf8'); if (text.includes('<DataTableCellContent')) sources.push({ rel: p.slice(ROOT.length + 1), text }) } } }
  walk(SRC_DIR)
  const scan = scanAvatarCellSources(sources)
  const j = judgeAvatarCellSources(scan, I57_STORIES)
  record('I57', `原始碼|儀器:掃到用 DataTableCellContent 的 ${sources.length} 個檔、找得到公開寫法(${scan.apiUses.length} 處)`, scan.apiUses.length >= I57_STORIES.length, `只找到 ${scan.apiUses.length} 處`)
  record('I57', '原始碼|每個「頭像 + 兩行字」公開寫法所在的範例都登記在 I57_STORIES(瀏覽器那層才量得到)', j.unregistered.length === 0,
    j.unregistered.map((w) => `${w.rel}:${w.line}(${w.owner ?? '找不到所屬範例'})`).join(' | '))
  record('I57', '原始碼|登記的範例每一則都還有公開寫法(登記沒過期)', j.stale.length === 0, j.stale.map((s) => s.exportName).join(' / '))
  record('I57', '原始碼|DataTableCellContent 裡沒有手寫的頭像 + 兩行字(要用 avatar + description;夾具 f_assignee 是對照組)', j.badHand.length === 0,
    j.badHand.map((w) => `${w.rel}:${w.line}`).join(' | '))
  record('I57', '原始碼|對照組還在(夾具 f_assignee 手寫 24 + 兩行字)', j.controlKept, '夾具的對照組不見了 —— (c) 的對照組會空轉')
}
// (c) 瀏覽器:量每一列裡每個頭像 + 它旁邊那塊字(往上找第一個有字、不是頭像的兄弟元素);字塊裡有字的葉節點分幾行 = lines
const measureAvatarCells = () => page.evaluate(() => {
  const r2 = (n) => Math.round(n * 100) / 100
  const out = []
  for (const rowEl of document.querySelectorAll('[role="row"][data-row-index]')) {
    const host = rowEl.closest('[data-table-size]'); const rr = rowEl.getBoundingClientRect()
    for (const av of rowEl.querySelectorAll('[data-avatar-size]')) {
      const cell = av.closest('[data-column-id]'); if (!cell) continue
      let p = av; let text = null
      while (p && p !== cell) {
        const sib = p.nextElementSibling
        if (sib && sib.textContent.trim() && !sib.matches('[data-avatar-size]') && !sib.querySelector('[data-avatar-size]')) { text = sib; break }
        p = p.parentElement
      }
      if (!text) continue
      const leaves = [...text.querySelectorAll('*'), text].filter((el) => el.children.length === 0 && el.textContent.trim() && el.getBoundingClientRect().height > 0)
        .sort((x, y) => x.getBoundingClientRect().top - y.getBoundingClientRect().top)
      if (!leaves.length) continue
      const a = av.getBoundingClientRect(); const t = text.getBoundingClientRect(); const f = leaves[0].getBoundingClientRect()
      out.push({
        row: Number(rowEl.getAttribute('data-row-index')), col: cell.getAttribute('data-column-id'), size: host?.getAttribute('data-table-size'),
        lines: new Set(leaves.map((el) => Math.round(el.getBoundingClientRect().top))).size,
        avatarPx: r2(a.height), avatarMid: r2((a.top + a.bottom) / 2 - rr.top), textMid: r2((t.top + t.bottom) / 2 - rr.top),
        // 列中線 = 看得到的區域中線 (列高 − 分隔線) ÷ 2(2026-12-12 BL-447)
        firstMid: r2((f.top + f.bottom) / 2 - rr.top), rowMid: r2((rr.height - (parseFloat(getComputedStyle(rowEl).borderBottomWidth) || 0)) / 2),
      })
    }
  }
  return out
})
const judgeAvatarCells = (cells, table, topRows) => cells.map((c) => ({ c, v: avatarCellVerdict({ ...c, table, rowTop: topRows.includes(c.row) }) }))
for (const s of I57_STORIES) {
  await loadStory(`${BASE}/iframe.html?id=${encodeURIComponent(s.id)}&viewMode=story`, '[role="row"][data-row-index] [data-avatar-size]')
  const cells = (await measureAvatarCells()).filter((c) => c.lines >= 2)
  const bad = judgeAvatarCells(cells, s.table, s.topRows).filter((j) => j.v.errs.length)
  record('I57', `範例 ${s.exportName}(整張表${s.table === 'middle' ? '置中' : '靠上'}):${cells.length} 格頭像 + 兩行字照規則`, cells.length > 0 && bad.length === 0,
    cells.length === 0 ? '一格都沒量到(儀器失效)' : bad.map((j) => `r${j.c.row} ${j.c.col} ${j.v.errs.join('、')}`).join(' | '))
}
for (const size of ['sm', 'md', 'lg']) {
  // 置中:不寫 verticalAlign(沒有擋因 = 置中);PRD-002 / PRD-003 的 c_span 出錯(一則 / 兩則)→ 列序 1 / 2 逐列靠上。
  // (2026-12-04 說明行曾改 14px、這裡跟著多加一則錯誤;user 定「只改顏色，字維持 12px」後回到原設定,列序 1 / 2 照舊量得出逐列靠上 —— 下面儀器那一條守)
  // 不用產品宣告的額外內容當這裡的成因:夾具的提示只多一行 caption,那一列的高 = 兩行字塊、看不出逐列靠上(2026-12-04 實量:列序 2 字塊中線 = 列中線);
  // 兩種成因走同一支 rowVerticalAlign(I52 判定表),頭像大小只讀整張表的對齊(audit-data-table-row-mode-ssot 守那一行)
  const mid = { size, hug: true, cols: ['f_person', 'f_assignee', 'f_person1', 'c_span'], rows: 'single', rowCount: 3, errorMap: { 'PRD-002:c_span': '負責人必填', 'PRD-003:c_span': ['格式不正確', '長度需小於 20 個字'] } }
  for (const [label, cfg, table, topRows] of [[`${size} 整張表置中(列序 1 / 2 出錯)`, mid, 'middle', [1, 2]], [`${size} 整張表靠上`, { ...mid, verticalAlign: 'top', errorMap: undefined }, 'top', []]]) {
    await loadStory(firstLineUrl(cfg), '[data-first-line-fixture] [role="row"][data-row-index] [data-avatar-size]')
    const cells = await measureAvatarCells()
    const judged = judgeAvatarCells(cells.filter((c) => c.col === 'f_person' || c.col === 'f_person1'), table, topRows)
    const bad = judged.filter((j) => j.v.errs.length)
    const two = judged.filter((j) => j.c.col === 'f_person' && j.c.lines >= 2).length
    const one = judged.filter((j) => j.c.col === 'f_person1' && j.c.lines === 1).length
    record('I57', `夾具 ${label}:公開寫法 兩行 ${two} 格 / 一行 ${one} 格照規則`, two === 3 && one === 3 && bad.length === 0,
      `${two === 3 && one === 3 ? '' : `兩行 / 一行應各 3 格,實得 ${two} / ${one};`}${bad.map((j) => `r${j.c.row} ${j.c.col} ${j.v.errs.join('、')}`).join(' | ')}`)
    if (table === 'middle') {
      // 逐列靠上真的發生(那兩列比字塊高、字塊不在列中線),「逐列靠上不換大小」才不是空話
      const grown = topRows.every((r) => cells.some((c) => c.row === r && c.col === 'f_person' && c.rowMid - c.textMid > 1))
      record('I57', `夾具 ${label}:儀器|列序 ${topRows.join(' / ')} 真的逐列靠上(列比字塊高)`, grown, JSON.stringify(cells.filter((c) => c.col === 'f_person').map((c) => [c.row, c.textMid, c.rowMid])))
      // 對照組:同一張置中的表裡手寫 24 的 f_assignee 每一格都必被判錯,而且指名「頭像 24 ≠ block」與中線
      const ctl = judgeAvatarCells(cells.filter((c) => c.col === 'f_assignee'), table, topRows)
      const named = ctl.length === 3 && ctl.every((j) => j.v.errs.some((e) => /^頭像 24 ≠ block/.test(e)) && j.v.errs.some((e) => /頭像中線/.test(e)))
      record('I57', `夾具 ${label}:對照組|手寫 24 的頭像 + 兩行字(f_assignee)每一格都被判錯、指名大小與中線`, named,
        ctl.map((j) => `r${j.c.row} ${j.v.errs.join('、') || '沒被判錯'}`).join(' | ') || '一格都沒量到')
    }
  }
}

// ── I53(2026-12-01,BL-172):虛擬捲動 + 自動行高,清尺寸快取之後已掛上的列不重疊 ──
// 根因:TanStack Virtual 的 measure() 只清尺寸快取、不重量已掛上的列 —— 沒重畫、尺寸也沒變的列停在估計值,比估計值高的列壓到下一列。
// 產品只准經 data-table.tsx measureKeepingMountedRows 清快取(清完把仍掛著的列量回真實高度)。
// 量法:同一張表的列(三區合併、照畫面上下排)前一列的底 ≤ 後一列的頂 + 0.5。儀器:這張表真的是虛擬捲動(有 data-index 的列、沒有全部掛上),
// 而且有比估計值(這張表生效的標準列高)高 4px 以上的列(列都不比估計值高時清快取也疊不起來,量不出差別)—— 不成立 = 儀器失效,紅但不指控產品。
// 紅例(修前 b1c42345 實跑):寬鬆密度載入展示「自動行高」→ 第 4 張表列 0 高 91 壓到列 1 43px(= 91 − 48,載入後 3 秒、捲 1px 都還在);
// 第一行夾具虛擬捲動 + 自動行高 + 列拖曳(兩行的列)→ 拖起來與取消後每一列壓下一列 14.59px。
const measureRowOverlap = (scopeSel) => page.evaluate((scopeSel) => [...document.querySelectorAll(scopeSel)].map((table) => {
  const r2 = (n) => Math.round(n * 100) / 100
  const byIdx = new Map()
  for (const r of table.querySelectorAll('[role="row"][data-row-index]')) {
    const b = r.getBoundingClientRect(); if (b.height <= 0) continue
    const k = Number(r.getAttribute('data-row-index')); const c = byIdx.get(k)
    byIdx.set(k, c ? { top: Math.min(c.top, b.top), bottom: Math.max(c.bottom, b.bottom), h: Math.max(c.h, b.height) } : { top: b.top, bottom: b.bottom, h: b.height })
  }
  const rows = [...byIdx.entries()].sort((a, b) => a[1].top - b[1].top)
  const pairs = []
  for (let i = 1; i < rows.length; i++) { const d = rows[i - 1][1].bottom - rows[i][1].top; if (d > 0.5) pairs.push(`列 ${rows[i - 1][0]}(高 ${r2(rows[i - 1][1].h)})壓到列 ${rows[i][0]} ${r2(d)}px`) }
  const heights = rows.map(([, v]) => v.h)
  // aria-rowcount 掛在外框自己身上(data-table.tsx 同一個元素帶 data-data-table-outer 與 role / aria-rowcount),querySelector 只找後代 → 先看自己
  // (2026-12-01 第四輪驗證:原本只往裡面找,每張表都讀成 −1,「沒有全部掛上」那條永遠不成立)。總列數 = aria-rowcount − 表頭一列
  const rcEl = table.matches('[aria-rowcount]') ? table : table.querySelector('[aria-rowcount]')
  const total = rcEl ? Number(rcEl.getAttribute('aria-rowcount')) - 1 : -1
  // 估計值 = 這張表生效的標準列高(虛擬捲動照它排還沒量到的列;探針讀同一個變數,與 I50 同一種量法)
  const host = table.matches('[data-table-size]') ? table : table.querySelector('[data-table-size]')
  let x = 0
  if (host) { const p = document.createElement('div'); p.style.cssText = `position:absolute;visibility:hidden;height:var(--table-standard-row, var(--table-row-${host.getAttribute('data-table-size')}))`; host.appendChild(p); x = p.getBoundingClientRect().height; p.remove() }
  return { virtual: !!table.querySelector('[role="row"][data-index]'), mounted: rows.length, total, x: r2(x), tall: heights.length && x > 0 ? r2(Math.max(...heights) - x) : 0, pairs, ids: rows.map(([k]) => k) }
}), scopeSel)
/** 這一張表能不能拿來判重疊;不能 → 回原因(儀器失效),能 → '' */
const overlapInstrument = (t) => !t ? '找不到這張表' : !t.virtual ? '不是虛擬捲動(沒有 data-index 的列)' : !(t.total > 0) ? `讀不到總列數(aria-rowcount;得 ${t.total})` : t.mounted >= t.total ? `列全部掛上(${t.mounted} / ${t.total}),不是虛擬捲動的情境` : !(t.x > 0) ? '讀不到標準列高(估計值)' : t.tall <= 4 ? `沒有比標準列高 ${t.x} 高 4px 以上的列(最多高 ${t.tall}px),清快取也疊不起來、量不出差別` : ''
const recordNoOverlap = (label, t) => {
  const instrument = overlapInstrument(t)
  record('I53', `${label}:已掛上的列不重疊(掛上 ${t?.mounted ?? 0} 列)`, !instrument && t.pairs.length === 0, instrument ? `儀器失效:${instrument}` : t.pairs.slice(0, 4).join(';'))
}
{
  // (a) 寬鬆密度載入:估計值從退路 40 讀成 48 → 清快取(驗證者 2026-12-01 實量的紅例)
  await loadStory(`${BASE}/iframe.html?id=${encodeURIComponent('design-system-components-datatable-展示--row-auto-height')}&viewMode=story&globals=${encodeURIComponent('density:lg')}`, '[data-data-table-outer] [role="row"][data-index]')
  const virt = (await measureRowOverlap('[data-data-table-outer]')).filter((t) => t.virtual)
  if (!virt.length) record('I53', '寬鬆密度載入展示「自動行高」:虛擬捲動的表', false, '儀器失效:一張虛擬捲動的表都沒找到')
  virt.forEach((t, i) => recordNoOverlap(`寬鬆密度載入展示「自動行高」虛擬捲動表 ${i + 1}`, t))
  // (b) 標準密度載入後整頁切寬鬆密度(掛載後才改密度;估計值 40 → 48 清快取)
  await loadStory(`${BASE}/iframe.html?id=${encodeURIComponent('design-system-components-datatable-展示--row-auto-height')}&viewMode=story&globals=${encodeURIComponent('density:md')}`, '[data-data-table-outer] [role="row"][data-index]')
  await page.evaluate(() => document.documentElement.setAttribute('data-density', 'lg'))
  await settleAfterInteraction(page)
  const switched = (await measureRowOverlap('[data-data-table-outer]')).filter((t) => t.virtual)
  if (!switched.length) record('I53', '掛載後切寬鬆密度:虛擬捲動的表', false, '儀器失效:一張虛擬捲動的表都沒找到')
  switched.forEach((t, i) => recordNoOverlap(`標準密度載入後切寬鬆密度 虛擬捲動表 ${i + 1}`, t))
}
{
  // 儀器對照:虛擬捲動但 35 列全部掛上的夾具(表身上限 5000)→ 必須判成儀器失效、不准記成通過;同時證明總列數真的讀得到(= 35)
  await loadStory(firstLineUrl({ size: 'md', hug: true, cols: ['c_twoline', 'c_span'], rows: 'single', rowCount: 35, maxHeight: 5000 }), '[data-first-line-fixture] [role="row"][data-row-index="1"]')
  const full = (await measureRowOverlap('[data-first-line-fixture] [data-data-table-outer]'))[0]
  record('I53', '儀器對照|虛擬捲動但 35 列全部掛上 → 判成儀器失效(總列數讀到 35)', !!full && full.virtual && full.total === 35 && full.mounted === 35 && /全部掛上/.test(overlapInstrument(full)),
    full ? `虛擬 ${full.virtual}、總列數 ${full.total}、掛上 ${full.mounted}、判定「${overlapInstrument(full) || '可以量'}」` : '找不到夾具表')
}
{
  // (c) 列拖曳:拖起來與取消之後(拖曳開始 / 結束都會重算虛擬捲動;2026-12-01 前那一處直接 measure(),拖曳中又不量列)
  const cfg = { size: 'md', hug: true, drag: true, cols: ['c_twoline', 'c_span'], rows: 'single', rowCount: 60, maxHeight: 300 }
  await loadStory(firstLineUrl(cfg), '[data-first-line-fixture] [role="row"][data-row-index="1"]')
  const scope = '[data-first-line-fixture] [data-data-table-outer]'
  let during = null; let after = null; let error = null
  try {
    const rowBox = await page.evaluate(() => { const b = document.querySelector('[data-first-line-fixture] [role="row"][data-row-index="1"]').getBoundingClientRect(); return { x: b.x, y: b.y, h: b.height } })
    await grabRow(1, { x: rowBox.x + 210, y: rowBox.y + rowBox.h / 2 }, { x: 2, y: 3 }, 8)
    await settleAfterInteraction(page)
    during = (await measureRowOverlap(scope))[0]
    await page.keyboard.press('Escape')
    await page.mouse.up()
    await settleAfterInteraction(page)
    after = (await measureRowOverlap(scope))[0]
  } catch (e) {
    error = String(e?.message ?? e).slice(0, 160)
  } finally {
    await page.mouse.up().catch(() => null)
  }
  if (error) record('I53', '列拖曳(虛擬捲動 + 自動行高):拖得起來', false, `儀器失效:${error}`)
  else { recordNoOverlap('列拖曳中(虛擬捲動 + 自動行高、兩行的列)', during); recordNoOverlap('取消列拖曳後(虛擬捲動 + 自動行高、兩行的列)', after) }
}
// (d)(e)(2026-12-02,BL-175):拖曳中才捲進視窗的列 —— 修前列的 ref 在拖曳中整個略過 measureElement,新掛上的列照估計值排
// (驗證者實量:往下自動捲 17 處、往上 25 處各 14.59px)。捲動直接設表身 scrollTop(與機器速度無關),再動 1px 讓拖曳照常更新。
// 儀器條件(不成立 = 儀器失效):① 虛擬捲動(overlapInstrument);② 量的當下拖曳還在(浮影存在);③ 已掛上的列至少 3 列不在拖起時那一批;④ 有比標準列高高 4px 以上的列(overlapInstrument)。
// 同一趟另記一條(2026-12-02 第六輪,BL-177 G7 的自動行高那一半):量完重疊、按 Esc 之前,**指標底下恰好一列、落點線恰好一條、兩者同一列**。
// 與重疊那條分開記(test-data-table-invariants.mjs ㉓ 只認重疊那條)。只量元素外框、不呼叫 elementsFromPoint(理由同 G 組:㉕ 要把它弄壞)。
// 指標座標 = 這一趟最後一次 mouse.move 的位置;落點線判法同 G 組 gState().lines。
// 另加兩項儀器條件:⑤ 指標底下的列不是被拖的那一列(是的話本來就不該有落點線);⑥ 指標在表身外框之內。
// 對照組:test-data-table-invariants.mjs ㉕ 的注入範圍含第一行夾具(拖曳中 elementsFromPoint 回空)→ 這兩條紅在「沒有落點」。
const dragOverlayPresent = () => page.evaluate(() => [...document.querySelectorAll('[aria-hidden="true"]')].some((el) => el.querySelector(':scope > [role="row"]') && !el.closest('[data-data-table-outer]')))
/** 指標底下的列(中央區有 data-sortable-row-id 的列,外框包含指標)與落點線所在的列;指標在不在表身外框之內 */
const dropUnderPointer = (bodySel, ptr) => page.evaluate(([sel, p]) => {
  // 中間區可能是一個面板(兩個面板的結構)或每列一條 lane(照 AG 37 的結構):全部收
  const cs = [...document.querySelectorAll(sel)]
  const c = cs[0]
  if (!c) return null
  const inBox = (b) => p.y >= b.top && p.y < b.bottom && p.x >= b.left && p.x < b.right
  const under = []; const lines = []
  for (const r of cs.flatMap((x) => [...x.querySelectorAll('[role="row"][data-sortable-row-id]')])) {
    const b = r.getBoundingClientRect()
    if (b.height > 0 && inBox(b)) under.push({ row: r.getAttribute('data-row-index'), id: r.getAttribute('data-sortable-row-id') })
    // 落點線 = lib/drag-visual.ts dropIndicatorRow(列裡 aria-hidden 的 h-0.5 bg-primary;top-0 = 前面、bottom-0 = 後面),與 G 組 gState 同一種認法
    for (const el of r.children) {
      if (el.getAttribute('aria-hidden') != null && el.classList.contains('bg-primary') && el.classList.contains('h-0.5')) lines.push({ row: r.getAttribute('data-row-index'), id: r.getAttribute('data-sortable-row-id'), side: el.classList.contains('top-0') ? 'before' : 'after' })
    }
  }
  // 外框 = 表身捲動盒(傳進來的是中間面板時往上找;面板高 = 全部列高,拿它當外框會把視窗外的點也算進來)
  return { under, lines, inBody: inBox((c.closest('[data-datatable-hscroll]') ?? c).getBoundingClientRect()) }
}, [bodySel, ptr])
for (const [label, fromBottom, delta] of [['拖曳中往下捲(虛擬捲動 + 自動行高、兩行的列)', false, 900], ['拖曳中往上捲(先捲到底再拖、虛擬捲動 + 自動行高、兩行的列)', true, -900]]) {
  const cfg = { size: 'md', hug: true, drag: true, cols: ['c_twoline', 'c_span'], rows: 'single', rowCount: 60, maxHeight: 300 }
  await loadStory(firstLineUrl(cfg), '[data-first-line-fixture] [role="row"][data-row-index="1"]')
  const scope = '[data-first-line-fixture] [data-data-table-outer]'
  // 2026-12-13 BL-011 第 2 步:捲的是表身唯一捲動盒;列從中間面板取 —— 盒裡還有列操作的右區(同一列在兩區各一個 row,取到右區那個會指錯位置、落點線算兩條)
  const body = '[data-first-line-fixture] [data-datatable-hscroll]'
  const rowsHost = '[data-first-line-fixture] [data-datatable-panel="center"]'
  let res = null; let error = null
  try {
    if (fromBottom) { await page.evaluate((sel) => { const b = document.querySelector(sel); b.scrollTop = b.scrollHeight }, body); await settleAfterInteraction(page) }
    // 拖起視窗裡第二列(往上那一趟是捲到底之後畫面上的列)
    const target = await page.evaluate(([sel, host]) => {
      const b = document.querySelector(sel).getBoundingClientRect()
      const rows = [...document.querySelectorAll(`${host} [role="row"][data-row-index]`)].map((r) => ({ i: r.getAttribute('data-row-index'), id: r.getAttribute('data-sortable-row-id'), b: r.getBoundingClientRect() })).filter((x) => x.b.top >= b.top && x.b.bottom <= b.bottom).sort((a, c) => a.b.top - c.b.top)
      const r = rows[1] ?? rows[0]
      return r ? { i: r.i, id: r.id, x: r.b.x, y: r.b.y, h: r.b.height } : null
    }, [body, rowsHost])
    if (!target) throw new Error('視窗裡找不到可以拖的列')
    const grip = await grabRow(target.i, { x: target.x + 210, y: target.y + target.h / 2 }, { x: 2, y: 1 }, 8)
    await settleAfterInteraction(page)
    const before = new Set((await measureRowOverlap(scope))[0]?.ids ?? [])
    const topBefore = await page.evaluate((sel) => document.querySelector(sel).scrollTop, body)
    await page.evaluate(([sel, d]) => { document.querySelector(sel).scrollTop += d }, [body, delta])
    const ptr = { x: grip.x + 17, y: grip.y + 9 }
    await page.mouse.move(ptr.x, ptr.y)
    await settleAfterInteraction(page)
    const t = (await measureRowOverlap(scope))[0]
    res = { t, overlay: await dragOverlayPresent(), fresh: (t?.ids ?? []).filter((k) => !before.has(k)).length, drop: await dropUnderPointer(rowsHost, ptr), src: target.id, moved: (await page.evaluate((sel) => document.querySelector(sel).scrollTop, body)) - topBefore }
    await page.keyboard.press('Escape')
    await page.mouse.up()
  } catch (e) {
    error = String(e?.message ?? e).slice(0, 160)
  } finally {
    await page.mouse.up().catch(() => null)
  }
  // (f)(2026-12-17,BL-011):拖曳中捲動的位置沒有被拉回去。要保證的性質:拖曳中表身捲到哪裡就停在哪裡 —— 被拖的那一列捲出預掛範圍(卸載)、
  //   之後又回到範圍內(重新掛上)時,不得把表身拉回「那一列回到拖起時的畫面位置」。根因與修法見 data-table.tsx `<DndContext autoScroll>` 的註解
  //   (dnd-kit 的版面位移補償每次被拖的節點出現都重算一次)。量法:這一趟直接把 scrollTop 加 delta,靜止後 scrollTop 的淨變化要與 delta 同方向、
  //   至少一半(往上那一趟虛擬捲動會為新量到的列補正位置,實測淨變化 −676 / 要求 −900;被拉回時是 +336 —— 方向相反)。
  //   儀器條件:拖得起來、量的當下拖曳還在。對照組(實跑 2026-12-17):修前建置 68f4d3867「往上」那一趟淨變化 +336(回到最底)、同一趟新掛上 0 列;
  //   原始碼層的對照組在本段最後(dragScroll.options)。
  const moveInstrument = error ? `拖不起來:${error}` : !res.overlay ? '量的當下拖曳已經結束(浮影不在)' : ''
  const moved = Math.round(res?.moved ?? 0)
  record('I53', `${label}:捲動的位置沒有被拉回去(要 ${delta}px)`, !moveInstrument && Math.sign(moved) === Math.sign(delta) && Math.abs(moved) >= Math.abs(delta) / 2, moveInstrument ? `儀器失效:${moveInstrument}` : `靜止後淨變化 ${moved}px`)
  const instrument = error ? `拖不起來:${error}` : !res.overlay ? '量的當下拖曳已經結束(浮影不在)' : res.fresh < 3 ? `拖起之後新掛上的列只有 ${res.fresh} 列(< 3),量不到「拖曳中才捲進來的列」(捲動位置淨變化 ${moved}px / 要 ${delta}px)` : overlapInstrument(res.t)
  record('I53', `${label}:新掛上的列不重疊(新掛上 ${res?.fresh ?? 0} 列)`, !instrument && res.t.pairs.length === 0, instrument ? `儀器失效:${instrument}` : res.t.pairs.slice(0, 4).join(';'))
  // 落點 = 指標底下那一列(上方檔頭「同一趟另記一條」):儀器沿用 ①–④,另加 ⑤ ⑥
  const d = res?.drop
  const dropInstrument = instrument || (!d ? '讀不到表身' : !d.inBody ? '指標不在表身外框之內' : !res.src ? '讀不到被拖那一列的 id' : d.under.some((u) => u.id === res.src) ? `指標底下是被拖的那一列(${res.src}),本來就不該有落點線` : '')
  const dropOk = !!d && d.under.length === 1 && d.lines.length === 1 && d.lines[0].id === d.under[0].id
  const dropDetail = d ? `指標底下 ${d.under.length} 列(${d.under.map((u) => `列 ${u.row} ${u.id}`).join('、') || '無'});${d.lines.length ? `落點線 ${d.lines.map((l) => `列 ${l.row} ${l.id}${l.side === 'before' ? '前面' : '後面'}`).join('、')}` : '沒有落點(沒有落點線)'}` : ''
  record('I53', `${label}:落點線所在的列 = 指標底下那一列`, !dropInstrument && dropOk, dropInstrument ? `儀器失效:${dropInstrument}` : dropDetail)
}
{
  // 原始碼(2026-12-17,I53 (f)):表格的 DndContext 把 dnd-kit 的版面位移補償關掉(autoScroll 傳 dragScroll.options、那份設定 layoutShiftCompensation: false)。
  // 對照組:拿掉 autoScroll 那一行、把 false 改回 true,規則式都必須不成立。
  const src = readFileSync(join(ROOT, 'packages/design-system/src/components/DataTable/data-table.tsx'), 'utf8')
  const code = codeLines
  const holds = (t) => /const \[dragScroll\] = React\.useState\([\s\S]{0,400}?\boptions: \{ layoutShiftCompensation: false,/.test(code(t)) && /<DndContext\b[\s\S]{0,4000}?\bautoScroll=\{dragScroll\.options\}/.test(code(t))
  record('I53', '原始碼|表格的 DndContext 關掉 dnd-kit 的版面位移補償(被拖的列重新掛上時不把表身拉回去)', holds(src))
  for (const [name, broken] of [
    ['拿掉 autoScroll 那一行', src.replace(/^\s*autoScroll=\{dragScroll\.options\}\n/m, '')],
    ['layoutShiftCompensation 改回 true', src.replace('options: { layoutShiftCompensation: false,', 'options: { layoutShiftCompensation: true,')],
  ]) record('I53', `原始碼對照組|${name}後規則式必須不成立`, broken !== src && !holds(broken), broken === src ? '改壞的替換沒有命中(對照組空轉)' : '')
}
{
  // 原始碼(BL-175):列的 ref(virtualizer.measureElement)掛上的條件不含 activeDragId(只有被拖的那一列不量);對照組 = 加回 `activeDragId == null` 必須不成立
  // 量高在中面板那一列上(2026-12-28 BL-1418 起列自己定位,外面沒有另一層),條件寫在列的 ref 裡
  const src = readFileSync(join(ROOT, 'packages/design-system/src/components/DataTable/data-table.tsx'), 'utf8')
  const holds = (t) => /if \(isCenter && top !== undefined && !isThisRowDragging && virtualizer\.elementsCache\.get\(row\.id\) !== el\) virtualizer\.measureElement\(el\)/.test(t)
  record('I53', '原始碼|列的 ref 量列高的條件不含 activeDragId(拖曳中照常量其他列,只有被拖的那一列不量)', holds(src))
  const broken = src.replace('top !== undefined && !isThisRowDragging && ', '$&activeDragId == null && ')
  record('I53', '原始碼對照組|加回 activeDragId == null(拖曳中整個略過)後規則式必須不成立', broken !== src && !holds(broken), broken === src ? '改壞的替換沒有命中(對照組空轉)' : '')
}
{
  // 原始碼:清虛擬捲動尺寸快取只准經 measureKeepingMountedRows(本檔唯一的 .measure() 在它裡面),而且它清完會把仍掛著的列量回真實高度。
  // 對照組:估計值那一處改回直接 measure()、拖曳那一處加回 measure()、輔助函式拿掉量回那一段 —— 三種寫法規則式都必須不成立。
  const src = readFileSync(join(ROOT, 'packages/design-system/src/components/DataTable/data-table.tsx'), 'utf8')
  const code = codeLines
  const holds = (t) => /function measureKeepingMountedRows\(v: [^)]*\) \{\s*v\.measure\(\)\s*v\.getVirtualItemForOffset\(0\)\s*for \(const node of v\.elementsCache\.values\(\)\) \{[\s\S]*?v\.resizeItem\(index, v\.options\.measureElement\(node, undefined, v\)\)/.test(t)
    && (code(t).match(/\.measure\(\)/g) ?? []).length === 1
    && /^\s*measureKeepingMountedRows\(virtualizer\)$/m.test(t)
  record('I53', '原始碼|清虛擬捲動尺寸快取只經 measureKeepingMountedRows(全檔唯一的 .measure()),清完量回仍掛著的列', holds(src))
  for (const [name, broken] of [
    ['估計值那一處改回直接 virtualizer.measure()', src.replace(/^(\s*)measureKeepingMountedRows\(virtualizer\)$/m, '$1virtualizer.measure()')],
    ['拖曳那一處加回 virtualizer.measure()', src.replace('activeDragIdRef.current = activeDragId\n  }, [activeDragId])', 'activeDragIdRef.current = activeDragId\n    if (enableRowDrag && useVirtual) virtualizer.measure()\n  }, [activeDragId, enableRowDrag, useVirtual, virtualizer])')],
    ['輔助函式清完不量回', src.replace('for (const node of v.elementsCache.values())', 'for (const node of [] as Element[])')],
  ]) record('I53', `原始碼對照組|${name}後規則式必須不成立`, broken !== src && !holds(broken), broken === src ? '改壞的替換沒有命中(對照組空轉)' : '')
}

// ── I54(2026-12-04,BL-203):內建欄型在窄欄 —— 單行 + 省略號、不硬裁、不溢出 ──
// 規則出處:data-table.spec.md「四、行高模式」:只有 `wrap: true` 的欄可換行,其餘單行截斷(0.1.0-beta.160 列高合成一套後每一張表都是這條)。
// user 2026-12-02:「另外你有確保表格內的單行內容在空間不足時會變'...'嗎？」(待辦 BL-203)。
// 量法(M32:量像素,不看 class):第一行夾具,cell-registry 12 型 14 種畫法(不含 wrap 那兩種)全部欄寬鎖成 I54_COL_WIDTH
//   (= 使用者拖得到的最窄寬 MIN_COLUMN_WIDTH),md 的固定 / 自動行高 × 唯讀 / 可編輯,另加 lg 固定可編輯、sm 自動唯讀。每一格:
//   ① 每段字(文字節點的 Range 外框)只佔一行;
//   ② 字超出看得到的範圍時,最近的裁切層(overflow ≠ visible)必須是 text-overflow: ellipsis、而且那一層自己沒被外層裁到
//      (否則省略號畫在看不到的地方 = 硬裁);沒有任何裁切層 = 溢出。那一層還必須是這段字自己的區塊容器:text-overflow 只管自己容器裡的
//      行內內容,外層裁切層的省略號畫不到裡層區塊的字(2026-12-22 前漏了這一條:數字與金額欄的字在裡層區塊、省略號設在外層 span,
//      計算值對、畫面上是直接切掉,這支照樣綠;BL-816);
//   ③ 圖形(svg / img / 勾選框 / 開關)不得被切一半(完全看得到或完全看不到),也不得畫到格子外;
//   ④ 字看得到的部分不得畫進格子左右內距(進了內距 = 省略號層比格子內容盒寬,字貼著格線)。
// 儀器(不成立 = 儀器失效,紅但不指控產品):格寬真的 ≤ I54_COL_WIDTH + 1;每一種畫法至少量到一格;整輪至少有一段字被截(窄得夠);
//   名字、數量、金額用長值(夾具 longValues):短值放得下,數字與金額欄一段被截的字都沒有,綠了也沒量到東西(BL-816);字型偏移與此無關(不量中線)。
// 對照組(同一輪):注入 `text-overflow: clip`(拿掉省略號)→ ② 必紅;注入 `white-space: normal`(允許換行)→ ① 或 ② 必紅;
//   格內各層 `overflow: visible`(省略號層不裁、只剩格子本身裁)→ ② 必紅;省略號只設在外層、字自己的區塊不裁 → ② 必紅。
// 欄寬 = 使用者拖得到的最窄寬(DataTable 原始碼的 `MIN_COLUMN_WIDTH`,讀原始碼、不抄數字):比它更窄的欄只有產品自己寫 minWidth 才會出現
const I54_COL_WIDTH = Number(readFileSync(join(ROOT, 'packages/design-system/src/components/DataTable/data-table.tsx'), 'utf8').match(/export const MIN_COLUMN_WIDTH = (\d+)/)?.[1])
if (!(I54_COL_WIDTH > 0)) { console.error('✗ I54 儀器失效:讀不到 DataTable 原始碼的 MIN_COLUMN_WIDTH(改名或搬家了?)'); process.exit(1) }
const I54_COLS = ['t_string', 't_number', 't_currency', 't_date', 't_time', 't_select', 't_selecttag', 't_multi', 't_person', 't_multiperson', 't_bool', 't_switch', 't_url', 't_title']
const measureNarrowCells = (cols, wrapCols = []) => page.evaluate(({ cols, wrapCols }) => {
  const root = document.querySelector('[data-first-line-fixture] [data-data-table-outer]')
  if (!root) return { err: '找不到夾具表格' }
  // 行內元素(display: inline)的 overflow / text-overflow 不作用(CSS Overflow 3:overflow 只套在區塊容器等),計算值寫 hidden 也不裁 —— 不算裁切層
  const clips = (cs) => !/^(inline|contents)$/.test(cs.display) && (cs.overflowX !== 'visible' || cs.overflowY !== 'visible' || /paint|strict|content/.test(cs.contain))
  const isHidden = (el) => { for (let a = el; a; a = a.parentElement) { const cs = getComputedStyle(a); if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) return true; if (a.matches('[data-data-table-outer]')) break } return false }
  const srOnly = (el) => { for (let a = el; a; a = a.parentElement) { const cs = getComputedStyle(a); if (cs.position === 'absolute' && a.getBoundingClientRect().width <= 1) return true; if (a.matches('[role="cell"], [role="gridcell"]')) break } return false }
  const out = { cells: [], widths: {} }
  for (const col of cols) {
    const cells = [...root.querySelectorAll(`:is([role="cell"], [role="gridcell"])[data-column-id="${col}"]`)]
    out.widths[col] = cells.map((c) => Math.round(c.getBoundingClientRect().width * 100) / 100)
    for (const cell of cells) {
      const cb = cell.getBoundingClientRect()
      // 格子的內容盒(扣左右框與內距):字看得到的部分不得畫進內距 —— 進了內距就是貼著格線、跟表頭字不同一條線
      const ccs0 = getComputedStyle(cell)
      const contentL = cb.left + parseFloat(ccs0.borderLeftWidth) + parseFloat(ccs0.paddingLeft)
      const contentR = cb.right - parseFloat(ccs0.borderRightWidth) - parseFloat(ccs0.paddingRight)
      // el 往上到 cell(含)每一層裁切的交集
      const clipBox = (el) => {
        let box = { l: -Infinity, t: -Infinity, r: Infinity, b: Infinity }
        for (let a = el; a; a = a.parentElement) {
          if (clips(getComputedStyle(a))) { const r = a.getBoundingClientRect(); box = { l: Math.max(box.l, r.left), t: Math.max(box.t, r.top), r: Math.min(box.r, r.right), b: Math.min(box.b, r.bottom) } }
          if (a === cell) break
        }
        return box
      }
      const issues = []
      let texts = 0; let truncated = 0
      const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT)
      for (let t = walker.nextNode(); t; t = walker.nextNode()) {
        if (!t.textContent.trim()) continue
        const p = t.parentElement
        if (!p || isHidden(p) || srOnly(p)) continue
        const range = document.createRange(); range.selectNodeContents(t)
        const rects = [...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0)
        if (!rects.length) continue
        texts += 1
        const text = t.textContent.trim().slice(0, 24)
        const full = { l: Math.min(...rects.map((r) => r.left)), r: Math.max(...rects.map((r) => r.right)), t: Math.min(...rects.map((r) => r.top)), b: Math.max(...rects.map((r) => r.bottom)) }
        const lines = new Set(rects.map((r) => Math.round(r.top))).size
        if (lines > 1 && !wrapCols.includes(col)) issues.push(`「${text}」換成 ${lines} 行`)
        const clip = clipBox(p)
        const cut = full.r > clip.r + 0.5 || full.l < clip.l - 0.5
        const visL = Math.max(full.l, clip.l); const visR = Math.min(full.r, clip.r)
        if (visR > contentR + 0.5 || visL < contentL - 0.5) issues.push(`「${text}」看得到的部分畫進格子內距(字 ${visL.toFixed(1)}–${visR.toFixed(1)},內容盒 ${contentL.toFixed(1)}–${contentR.toFixed(1)})`)
        if (!cut) {
          if (full.r > cb.right + 0.5 || full.l < cb.left - 0.5) issues.push(`「${text}」畫到格子外(字 ${full.l.toFixed(1)}–${full.r.toFixed(1)},格 ${cb.left.toFixed(1)}–${cb.right.toFixed(1)})`)
          continue
        }
        // 最近的裁切層
        let c = null
        for (let a = p; a; a = a.parentElement) { if (clips(getComputedStyle(a))) { c = a; break } if (a === cell) break }
        if (!c) { issues.push(`「${text}」超出看得到的範圍,沒有任何裁切層(溢出)`); continue }
        const ccs = getComputedStyle(c)
        const ws = getComputedStyle(p).whiteSpace
        const name = c === cell ? '格子本身' : `${c.tagName.toLowerCase()}.${[...c.classList].slice(0, 3).join('.')}`
        if (ccs.textOverflow !== 'ellipsis') { issues.push(`「${text}」被 ${name} 硬裁(text-overflow: ${ccs.textOverflow})`); continue }
        let own = p
        while (own !== cell && getComputedStyle(own).display === 'inline') own = own.parentElement
        if (own !== c || /flex|grid/.test(ccs.display)) { issues.push(`「${text}」被 ${name} 硬裁(省略號設在外層,這段字自己的區塊容器是 ${own.tagName.toLowerCase()}.${[...own.classList].slice(0, 3).join('.')},畫不出來)`); continue }
        const cr = c.getBoundingClientRect()
        const outer = c === cell ? { r: Infinity, l: -Infinity } : clipBox(c.parentElement)
        if (cr.right > outer.r + 0.5) { issues.push(`「${text}」的省略號層 ${name} 自己被外層裁掉 ${(cr.right - outer.r).toFixed(1)}px(省略號看不到)`); continue }
        if (!/nowrap|pre/.test(ws)) { issues.push(`「${text}」white-space: ${ws}(省略號只在不換行時出現)`); continue }
        truncated += 1
      }
      for (const g of cell.querySelectorAll('svg, img, [role="checkbox"], [role="switch"]')) {
        if (isHidden(g) || srOnly(g)) continue
        if (g.parentElement?.closest('svg')) continue
        const r = g.getBoundingClientRect(); if (r.width <= 0 || r.height <= 0) continue
        const clip = clipBox(g.parentElement)
        const visL = Math.max(r.left, clip.l); const visR = Math.min(r.right, clip.r)
        if (visR <= visL) continue // 完全看不到(被收進「+N」之類)
        const label = g.getAttribute('role') ?? g.tagName.toLowerCase()
        if (r.left < clip.l - 0.5 || r.right > clip.r + 0.5) issues.push(`${label} 被切一半(${r.left.toFixed(1)}–${r.right.toFixed(1)},看得到 ${visL.toFixed(1)}–${visR.toFixed(1)})`)
        else if (visR > cb.right + 0.5 || visL < cb.left - 0.5) issues.push(`${label} 畫到格子外`)
      }
      out.cells.push({ col, row: cell.closest('[role="row"]')?.getAttribute('data-row-index'), width: Math.round(cb.width * 100) / 100, texts, truncated, issues })
    }
  }
  return out
}, { cols, wrapCols })
// 哪幾欄是換行欄(可以多行,只查不硬裁不溢出):跟表格自己判斷「有沒有換行欄」同一支 —— lib/vertical-align.ts middleAlignBlockedBy(真的那支,
// 單欄丟進去回 'wrap' 就是換行欄;換行只在跟內容長的表生效)。夾具欄的 meta 照 _first-line-fixture.tsx buildColumn
// (只取判斷用得到的 type / wrap;editable 不給,免得判成 'editable')。2026-12-04 BL-168 (2) 起逐欄換行:這裡跟著那支走。
const I54_META = { t_string: { type: 'string' }, t_number: { type: 'number' }, t_currency: { type: 'currency' }, t_date: { type: 'date' }, t_time: { type: 'time' },
  t_select: { type: 'select' }, t_selecttag: { type: 'select' }, t_multi: { type: 'multiSelect' }, t_person: { type: 'person' }, t_multiperson: { type: 'multiPerson' },
  t_bool: { type: 'boolean' }, t_switch: { type: 'boolean' }, t_url: { type: 'url' }, t_title: { type: 'title', onRowOpen: () => {} } }
const i54WrapCols = () => I54_COLS.filter((c) => middleAlignBlockedBy([{ meta: I54_META[c] }], { spreadsheetMode: false }) === 'wrap')
// 0.1.0-beta.160 列高合成一套(BL-168 (3)):原本「固定 / 自動行高」各一組,夾具的 hug 鍵不再影響畫面 → 合成兩兩相同的組
const I54_CONFIGS = [
  ['md 唯讀', { size: 'md', editable: false }],
  ['md 可編輯', { size: 'md', editable: true }],
  // 字級跟尺寸走(sm / md 14px、lg 16px):兩端各補一組
  ['lg 可編輯', { size: 'lg', editable: true }],
  ['sm 唯讀', { size: 'sm', editable: false }],
]
for (const [label, base] of I54_CONFIGS) {
  const cfg = { ...base, cols: I54_COLS, rows: 'single', rowCount: 3, colWidth: I54_COL_WIDTH, longValues: true, width: 1400 }
  await loadStory(firstLineUrl(cfg), '[data-first-line-fixture] [role="row"][data-row-index="1"]')
  const wrapCols = i54WrapCols()
  const m = await measureNarrowCells(I54_COLS, wrapCols)
  if (m.err) { record('I54', `${label}:儀器`, false, `儀器失效:${m.err}`); continue }
  const wide = Object.entries(m.widths).filter(([, ws]) => !ws.length || ws.some((w) => w > I54_COL_WIDTH + 1))
  const totalTruncated = m.cells.reduce((s, c) => s + c.truncated, 0)
  if (wide.length || totalTruncated === 0) {
    record('I54', `${label}:儀器(格寬 ≤ ${I54_COL_WIDTH + 1}、每種畫法都量到、至少一段字被截)`, false,
      `儀器失效:${wide.length ? `欄寬不窄或沒量到 ${wide.map(([c, ws]) => `${c}=${ws.join('/') || '0 格'}`).join('、')}` : ''}${totalTruncated === 0 ? ' 沒有任何一段字被截(窄得不夠)' : ''}`)
    continue
  }
  for (const col of I54_COLS) {
    const mine = m.cells.filter((c) => c.col === col)
    const bad = mine.filter((c) => c.issues.length)
    record('I54', `${label} ${col}:窄欄 ${I54_COL_WIDTH}px ${wrapCols.includes(col) ? '換行欄(可多行)' : '單行'}、被截的字有省略號、不硬裁不溢出(${mine.length} 格,被截 ${mine.reduce((s, c) => s + c.truncated, 0)} 段)`,
      bad.length === 0, bad.slice(0, 2).map((c) => `列 ${c.row}:${c.issues.slice(0, 3).join(';')}`).join(' | '))
  }
}
// 對照組:同一張表注入四種破法,各自必須量到問題(量不到 = 這支量具抓不到它要抓的那件事)
{
  await loadStory(firstLineUrl({ size: 'md', hug: false, editable: false, cols: I54_COLS, rows: 'single', rowCount: 3, colWidth: I54_COL_WIDTH, longValues: true, width: 1400 }), '[data-first-line-fixture] [role="row"][data-row-index="1"]')
  for (const [name, css] of [['拿掉省略號(text-overflow: clip)', '[data-first-line-fixture] *{text-overflow:clip!important}'], ['允許換行(white-space: normal)', '[data-first-line-fixture] *{white-space:normal!important}'],
    ['格內各層不裁切(overflow: visible;只剩格子本身裁 = 硬裁)', '[data-first-line-fixture] [role="cell"] *{overflow:visible!important}'],
    ['省略號設在外層、字自己的區塊不裁切(BL-816 修前數字與金額欄的樣子)', '[data-first-line-fixture] [role="cell"] .truncate{display:block!important;overflow:visible!important;text-overflow:clip!important}[data-first-line-fixture] [role="cell"] :has(>.truncate){display:block!important;overflow:hidden!important;text-overflow:ellipsis!important}']]) {
    const tag = await page.addStyleTag({ content: css })
    await settleAfterInteraction(page)
    const m = await measureNarrowCells(I54_COLS)
    const flagged = (m.cells ?? []).filter((c) => c.issues.length).length
    record('I54', `對照組|${name}:量到有問題的格 > 0(實得 ${flagged})`, flagged > 0, m.err ?? '')
    await tag.evaluate((el) => el.remove())
    await settleAfterInteraction(page)
  }
}

// ── I55(2026-12-04,BL-005):凍結欄 RWD —— 可捲動區不到門檻,從最右的左凍結欄逐欄解凍;夠寬在同一門檻恢復 ──
// 規則:data-table.spec.md「Left / Right 區」的「凍結欄 RWD」句。門檻讀**規格**那一句的數字(user 定的值住規格;
// 原始碼常數 lib/pinned-fit.ts 被改掉而規格沒改 → 這裡紅),閘不另抄一份數字。
// 量法(量版面,不看 state):第一行夾具,欄寬鎖成 I55_COL_W(colWidth),左凍結兩欄;用 __tblPatch 改外框寬(不重新掛載),
// 每一步讀表格框寬(根元素 clientWidth)、左表頭面板裡的欄 id 與面板寬、右表頭面板寬。
// 三組:無右區 / 有列操作(右區寬量出來,算進佔用)/ 選取欄 + 右凍結欄(選取欄永遠留、右凍結欄不解凍)。
// 每組:由寬變窄過兩欄各自的「門檻 / 門檻 − 1」邊界 → 由窄變寬過同樣邊界(恢復同門檻、無遲滯)→ 窄到全解後直接回最寬(全部恢復)。
// 焦點(2026-12-26,BL-1337;規格同一句的「焦點留在同一顆」):換區 = 那一欄整格重新掛上。每一步之前把鍵盤焦點放在兩個凍結欄之一的表頭控件上
//   (輪流),換完焦點要還在同一欄的同一顆;最後產品自己取消凍結、再凍結各一次,同一條。
// 編輯中(BL-1346):凍結欄的格子打字打到一半時變窄、變寬、產品取消凍結,編輯器不能重新掛上(字還在、可以接著打),那一欄等編輯結束才換區。用點另一格結束時,等那一下按完才換,被點的那一格照樣進編輯。
//   沒有一步真的換了區 = 沒驗到東西 → 儀器失效。
// 儀器(不成立 = 儀器失效,紅但不指控產品):框寬真的是要的值;最寬時兩欄都凍結、左面板寬 = 選取欄寬 + 兩欄寬。
// 對照組(實跑,2026-12-04):原始碼門檻改 101 且拿掉恢復的突變建置 → 「變窄」邊界紅(門檻)、「窄到全解後回最寬」紅(恢復);修前建置:夾具沒有 colWidth(欄寬不是 I55_COL_W)→ 三組都是儀器失效(不是產品判定);門檻下緣(可捲動區 99 必須解凍)沒有突變紅,兩面靠同一建置相鄰兩步(100 → 兩欄凍、99 → 一欄凍)讀到兩種狀態。
const I55_MIN = Number(readFileSync(join(ROOT, 'packages/design-system/src/components/DataTable/data-table.spec.md'), 'utf8').match(/凍結欄 RWD[^\n]*?< \*\*(\d+)px\*\*/)?.[1])
if (!(I55_MIN > 0)) { console.error('✗ I55 儀器失效:讀不到 data-table.spec.md「凍結欄 RWD」句的門檻(< **Npx**)'); process.exit(1) }
const I55_COL_W = 150
const I55_PINS = ['t_string', 't_number']
const I55_COLS = ['t_string', 't_number', 't_currency', 't_date', 't_time', 't_select']
const i55Read = () => page.evaluate(() => {
  const root = document.querySelector('[data-first-line-fixture] [data-data-table-outer]')
  if (!root) return { err: '找不到表格根節點' }
  const left = root.querySelector('[data-datatable-header-panel="left"]')
  const right = root.querySelector('[data-datatable-header-panel="right"]')
  const ids = left ? [...new Set([...left.querySelectorAll('[data-column-id]')].map((e) => e.getAttribute('data-column-id')))].filter((id) => id !== '__select__') : []
  return { frame: root.clientWidth, ids, leftW: left ? left.offsetWidth : 0, rightW: right ? right.offsetWidth : 0 }
})
for (const [label, extra] of [['無右區', {}], ['有列操作', { actions: 2 }], ['選取欄 + 右凍結欄', { selectable: 'multi', pinRight: ['t_select'] }]]) {
  const WIDE = 1100
  await loadStory(firstLineUrl({ size: 'md', hug: false, editable: false, cols: I55_COLS, rows: 'single', rowCount: 3, colWidth: I55_COL_W, width: WIDE, pinLeft: I55_PINS, ...extra }),
    '[data-first-line-fixture] [data-datatable-header-panel="left"]')
  const r0 = await i55Read()
  const base = r0.leftW - I55_PINS.length * I55_COL_W // 選取欄寬(沒有選取欄 = 0)
  const instrOk = !r0.err && r0.ids.join() === I55_PINS.join() && base >= 0 && (extra.selectable ? base > 0 : base === 0) && (extra.actions || extra.pinRight ? r0.rightW > 0 : r0.rightW === 0)
  if (!instrOk) { record('I55', `${label}:儀器(最寬時兩欄都凍結、左面板寬 = 選取欄 + 兩欄)`, false, `儀器失效:${r0.err ?? JSON.stringify(r0)}`); continue }
  const delta = WIDE - r0.frame // 夾具外框寬 − 表格框寬(內距 + 邊框)
  const R = r0.rightW
  const fullAt = base + 2 * I55_COL_W + R + I55_MIN // 兩欄都留的最小框寬
  const oneAt = base + I55_COL_W + R + I55_MIN // 只留第一欄的最小框寬
  let turn = 0, moved = 0
  const focusOf = (id) => page.evaluate((colId) => {
    const root = document.querySelector('[data-first-line-fixture] [data-data-table-outer]')
    const controls = () => [...root.querySelectorAll(`[role="columnheader"][data-column-id="${colId}"] :is(button, [tabindex])`)].filter((e) => e.tabIndex >= 0 && e.getClientRects().length)
    const pinned = () => !!root.querySelector(`[data-datatable-header-panel="left"] [data-column-id="${colId}"]`)
    const now = document.activeElement
    const got = { at: controls().indexOf(now), pinned: pinned(), what: now === document.body ? 'body' : (now.getAttribute('aria-label') || now.textContent || now.tagName).slice(0, 20) }
    return got
  }, id)
  const step = async (frame, want, phase) => {
    const col = I55_PINS[turn++ % I55_PINS.length]
    await page.evaluate((colId) => { const c = [...document.querySelectorAll(`[data-first-line-fixture] [role="columnheader"][data-column-id="${colId}"] :is(button, [tabindex])`)].filter((e) => e.tabIndex >= 0 && e.getClientRects().length); c.at(-1)?.focus({ preventScroll: true }) }, col)
    const before = await focusOf(col)
    await page.evaluate((w) => window.__tblPatch({ width: w }), frame + delta)
    await settleAfterInteraction(page); await settleAfterInteraction(page)
    const r = await i55Read()
    const after = await focusOf(col)
    if (before.at >= 0 && before.pinned !== after.pinned) {
      moved++
      record('I55', `${label} ${phase}:框寬 ${frame},「${col}」${after.pinned ? '恢復凍結' : '解凍'}時鍵盤焦點留在同一顆`, after.at === before.at, `換之前「${before.what}」(第 ${before.at + 1} 顆)→ 換之後「${after.what}」(第 ${after.at + 1} 顆)`)
    }
    const name = `${label} ${phase}:框寬 ${frame}(可捲動區 ${frame - base - R - want.length * I55_COL_W}px)→ 凍結 [${want.join(', ') || '無'}]`
    if (r.err || r.frame !== frame) { record('I55', name, false, `儀器失效:框寬 ${r.frame ?? r.err}(要 ${frame})`); return }
    const ok = r.ids.join() === want.join() && r.leftW === (want.length || base ? base + want.length * I55_COL_W : 0) && r.rightW === R
    record('I55', name, ok, `實得凍結 [${r.ids.join(', ') || '無'}]、左面板 ${r.leftW}、右面板 ${r.rightW}`)
  }
  const both = I55_PINS, one = I55_PINS.slice(0, 1), none = []
  await step(fullAt, both, '變窄'); await step(fullAt - 1, one, '變窄'); await step(oneAt, one, '變窄'); await step(oneAt - 1, none, '變窄')
  await step(oneAt, one, '變寬恢復'); await step(fullAt - 1, one, '變寬恢復'); await step(fullAt, both, '變寬恢復')
  await step(oneAt - 40, none, '窄到全解'); await step(WIDE - delta, both, '窄到全解後回最寬')
  // 產品自己改凍結欄(欄位設定、按鈕):同一條,焦點也留在同一顆
  for (const [phase, pinLeft] of [['取消凍結', I55_PINS.slice(0, 1)], ['凍結', I55_PINS]]) {
    const col = I55_PINS[1]
    await page.evaluate((colId) => { const c = [...document.querySelectorAll(`[data-first-line-fixture] [role="columnheader"][data-column-id="${colId}"] :is(button, [tabindex])`)].filter((e) => e.tabIndex >= 0 && e.getClientRects().length); c.at(-1)?.focus({ preventScroll: true }) }, col)
    const before = await focusOf(col)
    await page.evaluate((next) => window.__tblPatch({ pinLeft: next }), pinLeft)
    await settleAfterInteraction(page)
    const after = await focusOf(col)
    const instr = before.at < 0 || before.pinned === after.pinned ? '儀器失效:焦點沒放上去,或那一欄沒有換區;' : ''
    record('I55', `${label} 產品${phase}「${col}」時鍵盤焦點留在同一顆`, !instr && after.at === before.at, `${instr}換之前「${before.what}」(第 ${before.at + 1} 顆)→ 換之後「${after.what}」(第 ${after.at + 1} 顆)`)
  }
  if (!moved) record('I55', `${label}:儀器(握著焦點的那一欄至少換一次區)`, false, '儀器失效:一次都沒換,焦點沒驗到')
}

{
  const WIDE = 1100, NARROW = 260, col = I55_PINS[0]
  await loadStory(firstLineUrl({ size: 'md', hug: false, editable: true, cols: I55_COLS, rows: 'single', rowCount: 3, colWidth: I55_COL_W, width: WIDE, pinLeft: I55_PINS }),
    '[data-first-line-fixture] [data-datatable-header-panel="left"]')
  const editor = () => page.evaluate((colId) => { const a = document.activeElement; const inCell = a?.closest('[data-column-id]')?.getAttribute('data-column-id') === colId; return inCell && /^(INPUT|TEXTAREA)$/.test(a.tagName) ? a.value : null }, col)
  for (const [phase, from, to, held, after] of [
    ['變窄', { width: WIDE }, { width: NARROW }, I55_PINS, []],
    ['變寬', { width: NARROW }, { width: WIDE }, [], I55_PINS],
    ['產品取消凍結', { width: WIDE, pinLeft: I55_PINS }, { pinLeft: [] }, I55_PINS, []],
  ]) {
    await page.evaluate((patch) => window.__tblPatch(patch), from)
    await settleAfterInteraction(page); await settleAfterInteraction(page)
    const cell = page.locator(`[data-first-line-fixture] [data-row-index="1"] [data-column-id="${col}"]`).first()
    await cell.click(); await settleAfterInteraction(page)
    if ((await editor()) == null) { await cell.dblclick(); await settleAfterInteraction(page) }
    const start = await editor()
    if (start == null) { record('I55', `編輯中${phase}:儀器(點得進凍結欄的編輯)`, false, '儀器失效:點了沒有進編輯'); continue }
    await page.keyboard.press('End'); await page.keyboard.type('草稿')
    await page.evaluate((patch) => window.__tblPatch(patch), to)
    await settleAfterInteraction(page); await settleAfterInteraction(page)
    const kept = await editor(), during = (await i55Read()).ids
    record('I55', `編輯中${phase}:打到一半的字還在、那一欄先不換區`, kept === `${start}草稿` && during.join() === held.join(), `字「${kept}」(要「${start}草稿」)、凍結 [${during.join(', ') || '無'}](要 [${held.join(', ') || '無'}])`)
    await page.keyboard.press('Enter'); await settleAfterInteraction(page)
    if ((await editor()) != null) { await page.keyboard.press('Escape'); await settleAfterInteraction(page) }
    const done = (await i55Read()).ids
    record('I55', `編輯中${phase}:編輯結束就換區`, done.join() === after.join(), `凍結 [${done.join(', ') || '無'}](要 [${after.join(', ') || '無'}])`)
    // 用「點另一格」結束:編輯在滑鼠按下那一刻就結束,當場換區會把被按著的那一格換掉 → 這一下點擊落空、焦點掉到 body
    await page.evaluate((patch) => window.__tblPatch(patch), from)
    await settleAfterInteraction(page); await settleAfterInteraction(page)
    await cell.click(); await settleAfterInteraction(page)
    if ((await editor()) == null) { record('I55', `編輯中${phase}後點另一格:儀器(點得進凍結欄的編輯)`, false, '儀器失效:點了沒有進編輯'); continue }
    await page.evaluate((patch) => window.__tblPatch(patch), to)
    await settleAfterInteraction(page); await settleAfterInteraction(page)
    await page.locator(`[data-first-line-fixture] [data-row-index="2"] [data-column-id="${col}"]`).first().click()
    await settleAfterInteraction(page); await settleAfterInteraction(page)
    const next = await page.evaluate(() => { const a = document.activeElement; return { row: a?.closest('[data-row-index]')?.getAttribute('data-row-index') ?? null, tag: a?.tagName ?? null } })
    const moved = (await i55Read()).ids
    record('I55', `編輯中${phase}後點另一格:那一格進編輯、欄也換區`, next.row === '2' && /^(INPUT|TEXTAREA)$/.test(next.tag) && moved.join() === after.join(), `焦點在第 ${next.row ?? '?'} 列的 ${next.tag}(要第 2 列的編輯器)、凍結 [${moved.join(', ') || '無'}](要 [${after.join(', ') || '無'}])`)
    await page.keyboard.press('Escape'); await settleAfterInteraction(page)
  }
}

// ── I58(2026-12-08,BL-362):表身不限高時外框縮窄 —— 欄寬重分配那一下水平捲軸出現又消失,捲軸凹槽要跟著重量 ──
// 要保證的性質(data-table-known-defects.spec.md 缺陷 W):表身不限高、內容放得下的表,外框縮窄 40px 後 300ms 內
//   `.dtScrollbarTrough` 0 個、左右釘選面板下邊框 0,之後一直是 0;真有溢出的表凹槽高 = 真捲軸高、面板下邊框 = 真捲軸高,一直在。
// 量法(量版面,不看 state):第一行夾具(欄寬可分配、不鎖 colWidth)左凍結一欄;__tblPatch 把外框縮 40px(不重新掛載),
//   之後每 30ms 取樣 2.5 秒:凹槽個數與高、兩側面板 border-bottom-width、表身 offsetHeight − clientHeight(真捲軸高)。
// 儀器(不成立 = 儀器失效,紅但不指控產品):縮窄前放得下的表真的放得下(真捲軸 0、凹槽 0)、溢出的表縮窄前就有真捲軸;
//   放得下的表縮窄那一下真的出現過水平捲軸 —— 閘自己掛一支 border-box 的 ResizeObserver 在表身上,記到 offsetHeight − clientHeight > 0
//   才算重現了「出現又消失」(沒有重現 = 這條沒驗到東西)。需要經典捲軸(本檔頂端拿掉 --hide-scrollbars;本機捲軸不佔版面 → 記未驗)。
// 對照組(實跑 2026-12-08,`--build=` 436bf038 + 夾具的建置):兩張放得下的表都紅「2.5 秒內一直沒清掉:凹槽 [15] / [15, 15]、真捲軸 0、
//   面板下邊框 [15] / [15, 15](縮窄那一下觀察者記到真捲軸 [15, 0])」,溢出的表綠;修後建置三張全綠。
// 2026-12-13 BL-011 第 2 步改量法(同一個性質):凹槽與面板補高退場,水平捲軸是表身下方的原生代理 —— 「捲軸帶」改數佔版面的代理
//   ([data-datatable-hscroll-proxy]:not([data-overlay]))個數與高;「真捲軸」= 表身捲動盒此刻橫向溢出時,元件探針量到的捲軸厚度;
//   「縮窄那一下出現過」改由每個 rAF 取樣真捲軸(表身捲動盒 overflow-x:hidden,border-box 觀察者看不到水平捲軸了)。溢出的表:捲軸帶 1 條、
//   高 = 真捲軸高、釘選面板下邊框 0。實測(2026-12-13 本分支):中間面板沒掛觀察者時放得下那張紅「2.5 秒內一直沒清掉:捲軸帶 [15]、真捲軸 0」
//   (欄寬重分配只改中間面板的寬,沒人重量),data-table.tsx 補觀察中間面板之後三張全綠。
{
  const I58_COLS = ['t_string', 't_number', 't_currency', 't_date', 't_time', 't_select']
  const i58Sample = (from) => page.evaluate(async (from) => {
    // 2026-12-13 BL-011 第 2 步:凹槽(.dtScrollbarTrough)與釘選面板補高退場,水平捲軸改成表身下方一整條代理
    // ([data-datatable-hscroll-proxy],傳統捲軸時佔版面)。同一個性質(缺陷 W:放得下之後不留一條空的捲軸帶)改量:
    // 「捲軸帶」= 佔版面的代理高;「真捲軸」= 表身此刻真的橫向溢出時該有的捲軸厚度(元件的探針量,溢出才算)。
    const root = document.querySelector('[data-first-line-fixture] [data-data-table-outer]')
    const body = root?.querySelector('[data-datatable-hscroll]')
    if (!body) return { err: '找不到表身' }
    const left = root.querySelector('[data-datatable-panel="left"]')
    const right = root.querySelector('[data-datatable-panel="right"]')
    const probe = root.querySelector('.dtScrollbarProbe')
    const thick = () => (probe ? probe.offsetHeight - probe.clientHeight : 0)
    const real = () => (body.scrollWidth - body.clientWidth > 0.5 ? thick() : 0)
    const snap = () => ({
      troughs: [...root.querySelectorAll('[data-datatable-hscroll-proxy]:not([data-overlay])')].map((t) => t.offsetHeight),
      gutter: real(),
      borders: [left, right].filter(Boolean).map((p) => parseFloat(getComputedStyle(p).borderBottomWidth)),
    })
    const before = snap()
    const seen = []
    let watching = true
    const watch = () => { if (!watching) return; seen.push(real()); requestAnimationFrame(watch) }
    requestAnimationFrame(watch)
    const ro = { disconnect: () => { watching = false } }
    const t0 = performance.now()
    window.__tblPatch({ width: from - 40 })
    const samples = []
    while (performance.now() - t0 < 2500) {
      await new Promise((r) => setTimeout(r, 30)) // 固定等待:取樣節奏(2.5 秒的取樣窗)
      samples.push({ t: Math.round(performance.now() - t0), ...snap() })
    }
    ro.disconnect()
    return { before, seen, samples, panels: [left, right].filter(Boolean).length }
  }, from)
  for (const [label, extra] of [['放得下(只有左凍結)', { width: 1100 }], ['放得下(左凍結 + 列操作)', { width: 1100, actions: 2 }], ['真有溢出(左凍結 + 列操作)', { width: 700, actions: 2, overflow: true }]]) {
    const { overflow, ...cfg } = extra
    await loadStory(firstLineUrl({ size: 'md', hug: false, editable: false, cols: I58_COLS, rows: 'single', rowCount: 3, pinLeft: ['t_string'], ...cfg }),
      '[data-first-line-fixture] [data-datatable-panel="left"]')
    const r = await i58Sample(cfg.width)
    if (r.err) { record('I58', `${label}:儀器`, false, `儀器失效:${r.err}`); continue }
    const fmt = (s) => `捲軸帶 [${s.troughs.join(', ')}]、真捲軸 ${s.gutter}、面板下邊框 [${s.borders.join(', ')}]`
    if (!overflow) {
      const transient = r.seen.some((g) => g > 0)
      if (r.before.gutter !== 0 || r.before.troughs.length !== 0 || !transient) {
        if (!transient && r.before.gutter === 0 && !isBrowserRequired() && r.samples.every((s) => s.gutter === 0 && s.troughs.length === 0)) {
          recordUnverified('I58', `${label}:縮窄 40px 後凹槽重量`, '本環境捲軸不佔版面(縮窄那一下量不到水平捲軸),請在 classic 捲軸環境(CI 的瀏覽器 job)補驗')
          continue
        }
        record('I58', `${label}:儀器(縮窄前放得下、縮窄那一下真的出現過水平捲軸)`, false,
          `儀器失效:縮窄前 ${fmt(r.before)};閘的 border-box 觀察者記到真捲軸 [${r.seen.join(', ')}]`)
        continue
      }
      const clear = (s) => s.troughs.length === 0 && s.gutter === 0 && s.borders.every((b) => b === 0)
      const firstClear = r.samples.findIndex(clear)
      const settledAt = firstClear >= 0 ? r.samples[firstClear].t : null
      const stays = firstClear >= 0 && r.samples.slice(firstClear).every(clear)
      const last = r.samples.at(-1)
      record('I58', `${label}:外框縮窄 40px 後 300ms 內水平捲軸帶(佔版面的代理)0 條、釘選面板下邊框 0,之後一直是 0`,
        settledAt != null && settledAt <= 300 && stays,
        settledAt == null ? `2.5 秒內一直沒清掉:最後一筆 ${fmt(last)}(縮窄那一下觀察者記到真捲軸 [${r.seen.join(', ')}])` : `${settledAt}ms 才清掉${stays ? '' : ',之後又出現'};最後一筆 ${fmt(last)}`)
    } else {
      if (!(r.before.gutter > 0)) {
        if (!isBrowserRequired()) { recordUnverified('I58', `${label}:凹槽保留`, '本環境捲軸不佔版面(真捲軸高 0)'); continue }
        record('I58', `${label}:儀器(縮窄前就有真捲軸)`, false, `儀器失效:縮窄前 ${fmt(r.before)}`)
        continue
      }
      const okSample = (s) => s.gutter > 0 && s.troughs.length === 1 && s.troughs.every((h) => h === s.gutter) && s.borders.every((b) => b === 0)
      const kept = r.samples.filter((s) => s.t >= 300)
      const bad = kept.find((s) => !okSample(s))
      record('I58', `${label}:外框縮窄 40px 後水平捲軸帶保留(一整條、高 = 真捲軸高;${r.panels} 個釘選面板不補下邊框)`, kept.length > 0 && !bad, bad ? `${bad.t}ms:${fmt(bad)}` : '')
    }
  }
  console.log('\n--- I58 不限高的表縮窄後捲軸凹槽重量 ---')
  console.log([...passes, ...failures, ...unverified].filter((l) => l.includes(' I58 | ')).join('\n'))
}

// ── I59(2026-12-11,BL-408):多選但產品收掉全選(showSelectAll={false})—— 表頭全選勾選框與 Cmd/Ctrl+A 一起收,逐列勾選照舊 ──
// 規格:data-table.spec.md「L2 選取」三、全選邏輯末段、四、互動(表頭全選格只在有全選時可點)、八、a11y(Cmd/Ctrl+A)。
// 範例「多選但不給全選」:選「全部」= showSelectAll={false};選了類別 = 預設 true。同一張表切類別就是對照組(同一份 DOM、只差這個參數)。
{
  await loadStory(`${BASE}/iframe.html?id=design-system-components-datatable-展示--selection-without-select-all&viewMode=story`, '[role="row"][data-row-index]')
  const state = () => page.evaluate(() => {
    const root = document.querySelector('[data-data-table-outer]')
    const rowChecks = [...root.querySelectorAll('[role="row"][data-row-index] [role="checkbox"]')]
    return {
      headerBoxes: root.querySelectorAll('[role="columnheader"] [role="checkbox"]').length,
      rows: root.querySelectorAll('[data-datatable-panel="left"] [role="row"][data-row-index]').length,
      rowBoxes: rowChecks.length,
      checked: rowChecks.filter((c) => c.getAttribute('aria-checked') === 'true').length,
    }
  })
  // 表頭選取格 = 左凍結區表頭的第一格(選取欄自動釘左;不靠勾選框找,勾選框沒畫時照樣點得到那一格)
  const headerSelectCell = page.locator('[data-datatable-header-panel="left"] [role="columnheader"]').first()
  const firstRowBox = page.locator('[data-datatable-panel="left"] [role="row"][data-row-index="0"] [role="checkbox"]').first()
  const s0 = await state()
  const ready = s0.rows >= 3 && s0.rowBoxes === s0.rows
  record('I59', `前置|「全部」時每一列都有勾選框(${s0.rowBoxes} / ${s0.rows} 列)`, ready, JSON.stringify(s0))
  if (ready) {
    record('I59', '「全部」(showSelectAll={false}):表頭沒有全選勾選框', s0.headerBoxes === 0, JSON.stringify(s0))
    await headerSelectCell.click()
    await settleAfterInteraction(page)
    const s1 = await state()
    record('I59', '「全部」:點表頭選取格不選任何一列', s1.checked === 0, JSON.stringify(s1))
    await firstRowBox.click()
    await settleAfterInteraction(page)
    const s2 = await state()
    record('I59', '「全部」:逐列勾選照舊(勾第一列 = 1 列)', s2.checked === 1, JSON.stringify(s2))
    await page.keyboard.press('Control+a')
    await settleAfterInteraction(page)
    const s3 = await state()
    record('I59', '「全部」:Cmd/Ctrl+A 不全選(仍 1 列)', s3.checked === 1, JSON.stringify(s3))
    await page.keyboard.press('Escape')
    await settleAfterInteraction(page)
    const s4 = await state()
    record('I59', '「全部」:Esc 清除照舊(0 列)', s4.checked === 0, JSON.stringify(s4))
    // 對照組:同一張表選了類別(showSelectAll 預設 true)→ 表頭勾選框回來、Cmd/Ctrl+A 全選可見列(這一組不紅,上面的「不全選」才有意義)
    await page.getByRole('radio', { name: '費用報銷' }).click()
    await settleAfterInteraction(page)
    const c0 = await state()
    record('I59', `對照組|選了類別「費用報銷」:表頭全選勾選框回來(${c0.headerBoxes} 個)`, c0.headerBoxes === 1 && c0.rows >= 2 && c0.rows < s0.rows, JSON.stringify(c0))
    await firstRowBox.click()
    await settleAfterInteraction(page)
    await page.keyboard.press('Control+a')
    await settleAfterInteraction(page)
    const c1 = await state()
    record('I59', `對照組|選了類別:Cmd/Ctrl+A 全選可見列(${c1.checked} / ${c1.rows})`, c1.rows >= 2 && c1.checked === c1.rows, JSON.stringify(c1))
    await page.keyboard.press('Escape')
    await settleAfterInteraction(page)
    await headerSelectCell.click()
    await settleAfterInteraction(page)
    const c2 = await state()
    record('I59', `對照組|選了類別:點表頭選取格全選可見列(${c2.checked} / ${c2.rows})`, c2.rows >= 2 && c2.checked === c2.rows, JSON.stringify(c2))
  }
  console.log('\n--- I59 多選但收掉全選(showSelectAll)---')
  console.log([...passes, ...failures].filter((l) => l.includes(' I59 | ')).join('\n'))
}

// ── 測試用的較寬字型(I63 / I15「字型晚到」共用;2026-12-14 BL-512 / BL-513)──────────────────────────────
// DS 不出貨的字:Storybook 自帶的 Nunito Sans(node_modules/storybook;建置 Storybook 本來就裝)經 FontFace 的 sizeAdjust 放大 150% ——
// 比任何平台的備用字都寬,不靠這台機器裝了哪些字(回報的情境是「字型較寬」,寬多少不重要,重要的是放不下)。
// 由 page.route 供應(網址每次不同,不吃快取):wideFont.hold 是 Promise 時攔住不給 = 「表格畫好之後才載入」。
// 字只套在指定欄的身體格(installWideFont 的 cols;表頭不換),備用字照 DS 的 --font-sans。
const WIDE_FONT_FAMILY = 'DtGateWide'
const WIDE_FONT_PATH = join(ROOT, 'node_modules/storybook/assets/browser/nunito-sans-regular.woff2')
const WIDE_FONT_BYTES = existsSync(WIDE_FONT_PATH) ? readFileSync(WIDE_FONT_PATH) : null
const WIDE_FONT_MISSING = `儀器失效:讀不到測試字型 ${WIDE_FONT_PATH.slice(ROOT.length + 1)}(Storybook 改了自帶字型的位置?)`
const wideFont = { requests: 0, hold: null }
await page.route('**/__dt-gate-font/**', async (route) => {
  wideFont.requests += 1
  if (wideFont.hold) await wideFont.hold
  await route.fulfill({ status: 200, contentType: 'font/woff2', body: WIDE_FONT_BYTES ?? Buffer.alloc(0), headers: { 'cache-control': 'no-store' } })
})
/** 頁面裡執行(page.evaluate / addInitScript 共用,不得引用外層變數):把測試字加進 document.fonts、立刻開始載入,並指定哪幾欄的身體格用它。
 *  wait = true:等載完再回(回 document.fonts.check 的結果);false:立刻回 true(字型被攔住時不會卡在這裡)。 */
function installWideFont({ family, cols, wait }) {
  const face = new FontFace(family, `url("/__dt-gate-font/wide.woff2?n=${Date.now()}-${Math.random()}") format("woff2")`, { sizeAdjust: '150%', display: 'swap' })
  document.fonts.add(face)
  const sheet = new CSSStyleSheet()
  sheet.replaceSync(`[data-first-line-fixture] :is([role="cell"],[role="gridcell"]):is(${cols.map((c) => `[data-column-id="${c}"]`).join(',')}){font-family:'${family}',var(--font-sans)}`)
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]
  const loading = face.load()
  return wait ? loading.then(() => document.fonts.check(`14px '${family}'`), () => false) : true
}
// 網址帶 dtsynccount 的那幾次,在任何頁面程式之前放三樣量具(I15「字型晚到」):
//   ① window.__dtHeightSyncStats —— DataTable 三區等高每重量一趟記一次(data-table.tsx syncSharedRowHeights 的閘用計數器;沒放就不計)
//   ② window.__dtFontProbe —— 這一頁 loadingdone 發生幾次、其中幾次在表格第一次重量之後;此刻掛在 document.fonts 上的 loadingdone 聽者有幾支
//      (包 document.fonts 的 add / removeEventListener 記帳 —— 卸載沒移除 = 聽者越疊越多)
//   ③ 帶 dtfontfirst 時:測試字在頁面程式之前就開始載(字型一開始就在,量「不多量」那一格)
const fontProbeInit = (family, cols, install) => {
  const q = new URLSearchParams(location.search)
  if (!q.has('dtsynccount')) return
  window.__dtHeightSyncStats = { passes: 0, full: 0 }
  const fonts = document.fonts
  const add = fonts.addEventListener.bind(fonts)
  const remove = fonts.removeEventListener.bind(fonts)
  const live = new Set()
  fonts.addEventListener = (type, fn, opts) => { if (type === 'loadingdone') live.add(fn); return add(type, fn, opts) }
  fonts.removeEventListener = (type, fn, opts) => { if (type === 'loadingdone') live.delete(fn); return remove(type, fn, opts) }
  const probe = { done: 0, doneAfterMount: 0, firstLoaded: null }
  probe.liveListeners = () => live.size
  window.__dtFontProbe = probe
  add('loadingdone', () => { probe.done += 1; if (window.__dtHeightSyncStats.passes > 0) probe.doneAfterMount += 1 })
  // 載完那一刻記下表格已經重量了幾趟(0 = 表格掛上之前字型就在)
  if (q.has('dtfontfirst')) void install({ family, cols, wait: true }).then(() => { probe.firstLoaded = window.__dtHeightSyncStats.passes })
}
// 同一支 installWideFont 原文串進初始化腳本(不抄第二份)
await page.addInitScript({ content: `(${fontProbeInit})(${JSON.stringify(WIDE_FONT_FAMILY)}, ${JSON.stringify(['c_fnel'])}, ${installWideFont})` })

// ── I63(2026-12-14,BL-512):自訂格的 cell 寫成函式、回傳純文字 / 數字 —— 照純文字單行截斷 + 截斷才出提示 ──────────────
// 規則:data-table.spec.md「十一、Cell 單行截斷原則」的「使用端自訂 cell」與「十一之一」bypass 那句:判斷看 cell 函式的**回傳值**
//   (字串 / 數字 → TruncatedText;元素 → 使用端自己排版、不包)。修前看的是 flexRender 的結果,而 flexRender 對任何函式都包成元素
//   → 函式型 cell(含只寫 accessor 時 TanStack 的預設 cell)永不截斷,較寬的字型下「2026/11/23 09:20」在 148 寬的欄換成兩行、整列撐高(workspace 回報)。
// 量法:第一行夾具,c_fnstr(`cell: () => '2026/11/23 09:20'`,沒有 meta.type、寬 148)、c_fnnum(回傳數字、靠右)、c_acc(只寫 accessorKey、
//   沒寫 cell = TanStack 的預設 cell)、c_fnel(同一段字、cell 回傳元素);四欄換上測試字(上方,放大 150%)。
//   ① c_fnstr / c_fnnum / c_acc:I54 的 measureNarrowCells —— 單行、被截的字有省略號、不硬裁不溢出,每一格都被截;
//   ② c_fnstr 被截那一格滑過,出現完整值的提示(截斷才出提示;BL-512 規格「同族」那句的 DataTable 這一半 —— Input 只讀檢視那一半不在這裡);
//   ③ c_fnel:DataTable 不替回傳元素的格截斷 —— 同一段字照使用端的排版換成兩行(判斷真的看回傳值,不是一律包)。
// 儀器(不成立 = 儀器失效,不指控產品):測試字真的載入(document.fonts.check);c_fnstr / c_fnnum / c_acc 格寬 148±1;那三欄每一格的字**排成一行時**比格子內容盒寬
//   (= 放不下,不截就得換行 —— 量法與修沒修無關)。
// 對照組:把修正拿掉的建置(renderCellContent 照舊看 flexRender 的結果)跑這支 → ① c_fnstr / c_fnnum / c_acc 紅、指名「換成 2 行」,② 紅(實作者 2026-12-14 實跑,
//   見交付回報);同一輪另注入 white-space: normal → ① 必紅(量具抓得到換行)。
// 「回傳元素的既有自訂格逐像素不變」不在這裡量:CI 的 DataTable 逐像素基準閘(scripts/tools/data-table-baseline-invariant.mjs)逐則比,沒宣告的範例一則都不能變。
{
  const I63_CUT = ['c_fnstr', 'c_fnnum', 'c_acc']
  const I63_COLS = [...I63_CUT, 'c_fnel']
  const cfg = { size: 'md', cols: I63_COLS, rows: 'single', rowCount: 3, width: 1400, colWidth: 148 }
  // 排成一行時的寬 vs 格子內容盒(儀器;跟 DataTable 怎麼包無關:另放一個同字型、不換行的探針量)
  const overflowProbe = (cols) => page.evaluate((cols) => cols.map((col) => {
    const cells = [...document.querySelectorAll(`[data-first-line-fixture] :is([role="cell"],[role="gridcell"])[data-column-id="${col}"]`)]
    return cells.map((cell) => {
      const cs = getComputedStyle(cell)
      const content = cell.getBoundingClientRect().width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - parseFloat(cs.borderLeftWidth) - parseFloat(cs.borderRightWidth)
      const probe = document.createElement('span')
      probe.style.cssText = `position:absolute;visibility:hidden;white-space:nowrap;font:${cs.font};letter-spacing:${cs.letterSpacing}`
      probe.textContent = cell.textContent.trim()
      document.body.appendChild(probe)
      const one = probe.getBoundingClientRect().width
      probe.remove()
      return { col, width: Math.round(cell.getBoundingClientRect().width * 100) / 100, content: Math.round(content * 10) / 10, one: Math.round(one * 10) / 10, family: cs.fontFamily.split(',')[0] }
    })
  }).flat(), cols)
  await loadStory(firstLineUrl(cfg), '[data-first-line-fixture] [role="row"][data-row-index="1"]')
  if (!WIDE_FONT_BYTES) record('I63', '儀器(測試字型)', false, WIDE_FONT_MISSING)
  else {
    const loaded = await page.evaluate(installWideFont, { family: WIDE_FONT_FAMILY, cols: I63_COLS, wait: true })
    await settleAfterInteraction(page); await settleAfterInteraction(page)
    const probe = await overflowProbe(I63_CUT)
    const narrow = probe.filter((p) => Math.abs(p.width - 148) > 1)
    const fits = probe.filter((p) => !(p.one > p.content + 1))
    const notWide = probe.filter((p) => !p.family.includes(WIDE_FONT_FAMILY))
    const instrument = !loaded ? '測試字型沒載入(document.fonts.check 為假)'
      : probe.length < 9 ? `只量到 ${probe.length} 格(要 c_fnstr / c_fnnum / c_acc 各 3 格)`
      : notWide.length ? `測試字型沒套上:${notWide.map((p) => `${p.col} 用 ${p.family}`).join('、')}`
      : narrow.length ? `欄寬不是 148:${narrow.map((p) => `${p.col}=${p.width}`).join('、')}`
      : fits.length ? `字排成一行放得下(窄得不夠,量不到截斷):${fits.map((p) => `${p.col} 一行 ${p.one} ≤ 內容盒 ${p.content}`).join('、')}` : ''
    if (instrument) record('I63', '儀器(測試字型載入且套上、欄寬 148、字排成一行放不下)', false, `儀器失效:${instrument}`)
    else {
      const m = await measureNarrowCells(I63_CUT)
      for (const col of I63_CUT) {
        const mine = m.cells.filter((c) => c.col === col)
        const bad = mine.filter((c) => c.issues.length || c.truncated === 0)
        record('I63', `① ${col}(${col === 'c_acc' ? '只寫 accessorKey、沒寫 cell = TanStack 預設 cell' : col === 'c_fnstr' ? 'cell 回傳字串' : 'cell 回傳數字'}、沒有 meta.type、較寬的字):單行、被截的字有省略號、不硬裁不溢出(${mine.length} 格,被截 ${mine.reduce((s, c) => s + c.truncated, 0)} 段)`,
          mine.length === 3 && bad.length === 0, mine.length !== 3 ? `量到 ${mine.length} 格` : bad.slice(0, 2).map((c) => `列 ${c.row}:${c.issues.slice(0, 3).join(';') || '放不下卻沒被截(字超出卻沒有省略號層)'}`).join(' | '))
      }
      // ② 被截才出提示:滑過 c_fnstr 第一格 → 提示內容 = 完整值
      const target = page.locator('[data-first-line-fixture] [role="row"][data-row-index="0"] :is([role="cell"],[role="gridcell"])[data-column-id="c_fnstr"]').first()
      await target.hover()
      const tip = await page.waitForFunction(() => document.querySelector('[role="tooltip"]')?.textContent?.trim() || null, null, { timeout: 4000 }).then((h) => h.jsonValue()).catch(() => null)
      record('I63', `② c_fnstr 被截的那一格滑過出現完整值的提示(實得 ${tip == null ? '沒有提示' : `「${tip}」`})`, tip === '2026/11/23 09:20')
      await page.mouse.move(0, 0)
      await settleAfterInteraction(page)
      // ③ 回傳元素的格不替它截斷:同一段字照使用端的排版換行(c_fnel 每一格兩行以上)
      const el = await page.evaluate(() => [...document.querySelectorAll('[data-first-line-fixture] :is([role="cell"],[role="gridcell"])[data-column-id="c_fnel"]')].map((cell) => {
        const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT)
        let lines = 0
        for (let t = walker.nextNode(); t; t = walker.nextNode()) {
          if (!t.textContent.trim()) continue
          const r = document.createRange(); r.selectNodeContents(t)
          lines = Math.max(lines, new Set([...r.getClientRects()].filter((x) => x.width > 0).map((x) => Math.round(x.top))).size)
        }
        return lines
      }))
      record('I63', `③ c_fnel(cell 回傳元素、同一段字):DataTable 不替它截斷,照使用端的排版換行(每一格行數 ${el.join(' / ') || '沒量到'})`, el.length === 3 && el.every((n) => n >= 2))
      // 對照組:允許換行 → ① 的量具必須量到 c_fnstr 換行
      const tag = await page.addStyleTag({ content: '[data-first-line-fixture] [data-column-id="c_fnstr"] *{white-space:normal!important}' })
      await settleAfterInteraction(page)
      const broken = await measureNarrowCells(['c_fnstr'])
      const flagged = (broken.cells ?? []).filter((c) => c.issues.some((s) => /換成 \d+ 行/.test(s))).length
      record('I63', `對照組|c_fnstr 允許換行(white-space: normal):① 量到換行的格 > 0(實得 ${flagged})`, flagged > 0, broken.err ?? '')
      await tag.evaluate((n) => n.remove())
      await settleAfterInteraction(page)
    }
  }
  console.log('\n--- I63 cell 回傳純文字的自訂格單行截斷(BL-512)---')
  console.log([...passes, ...failures].filter((l) => l.includes(' I63 | ')).join('\n'))
}

// ── I67(2026-12-25):自訂格讀整張表的資料,別列變了這一格要跟著更新;沒讀的列不多畫 ──────────────────────────────
// 規則:data-table-scroll-performance.spec.md「六之三」的「產品端怎麼給,才只重畫該重畫的列」。
// 量法:第一行夾具,c_pos(第幾 / 共幾)、c_share(佔比)從 cell 拿到的 table 讀,c_parent 讀父列;__tblData 換資料、不重新掛載。
//   ① 加一列 → 每一列的共幾、佔比都跟著變;② 改最後一列的數量 → 其他列的佔比跟著變;③ 父列改名 → 子列那一格跟著變;
//   ④ 同一張表拿掉讀整張表的欄,改一列只重算那一列(__dtRowRenderStats.fresh = 1;BL-677 省下的還在);有讀的表同一個動作每一列都重算(計數器活著)。
{
  const colText = (col) => page.evaluate((c) => [...document.querySelectorAll(`[data-first-line-fixture] :is([role="cell"],[role="gridcell"])[data-column-id="${c}"]`)].map((e) => e.textContent.trim()), col)
  const update = async (fn) => {
    await page.evaluate((body) => { window.__dtRowRenderStats = { fresh: 0 }; window.__tblData(new Function('rows', body)) }, fn)
    await settleAfterInteraction(page)
    return page.evaluate(() => { const n = window.__dtRowRenderStats.fresh; delete window.__dtRowRenderStats; return n })
  }
  const same = (got, want) => JSON.stringify(got) === JSON.stringify(want)
  const EDIT_LAST = "return rows.map((r, i) => (i === rows.length - 1 ? { ...r, qty: r.qty + 1000 } : r))"
  const base = { size: 'md', rows: 'single', rowCount: 4, width: 900 }
  await loadStory(firstLineUrl({ ...base, cols: ['t_string', 't_number', 'c_pos', 'c_share'] }), '[data-first-line-fixture] [role="row"][data-row-index="3"]')
  const before = await colText('c_pos')
  record('I67', `儀器|四列、還沒動:第幾 / 共幾 = ${before.join('、')}`, same(before, ['1 / 4', '2 / 4', '3 / 4', '4 / 4']))
  await update("return [...rows, { ...rows[0], id: 'PRD-NEW', name: 'New', qty: 528 }]")
  const pos = await colText('c_pos'); const share = await colText('c_share')
  record('I67', `① 加一列:第幾 / 共幾 = ${pos.join('、')}`, same(pos, ['1 / 5', '2 / 5', '3 / 5', '4 / 5', '5 / 5']))
  record('I67', `① 加一列:佔比 = ${share.join('、')}`, same(share, ['10%', '11%', '12%', '14%', '53%']))
  const readers = await update(EDIT_LAST)
  const share2 = await colText('c_share')
  record('I67', `② 改最後一列的數量:佔比 = ${share2.join('、')}`, same(share2, ['5%', '6%', '6%', '7%', '76%']))
  record('I67', `④ 對照組|每一列都讀整張表:改一列,五列都重算(重算 ${readers})`, readers === 5)
  await loadStory(firstLineUrl({ ...base, cols: ['t_string', 'c_parent'], nested: true, rowCount: 1 }), '[data-first-line-fixture] [role="row"][data-row-index="2"]')
  await update("return rows.map((r) => ({ ...r, name: 'Renamed' }))")
  const parent = await colText('c_parent')
  record('I67', `③ 父列改名:子列那一格 = ${parent.join('、')}`, same(parent, ['-', 'Renamed', 'Renamed']))
  await loadStory(firstLineUrl({ ...base, cols: ['t_string', 't_number', 'c_num', 'c_acc'] }), '[data-first-line-fixture] [role="row"][data-row-index="3"]')
  const plain = await update(EDIT_LAST)
  record('I67', `④ 沒讀整張表的自訂格:改一列只重算那一列(重算 ${plain})`, plain === 1)
  console.log('\n--- I67 自訂格讀整張表 ---')
  console.log([...passes, ...failures].filter((l) => l.includes(' I67 | ')).join('\n'))
}

// ── I1–I4 擴(2026-11-28,BL-045):自動行高進入編輯,第一行不位移、列高不變 —— 12 種可進編輯的註冊格 × 單行列 / 多行列 × 三尺寸 ──
// 上面 checkDisplayEditStability 只量格盒(寬 / 高),自動行高只量 4 種;這裡量「字」:檢視的第一行中線 vs 編輯框裡的第一行中線
// (輸入框 = 框內內容盒中線;多行輸入框 = 框內第一行;Tag / 頭像區 = 第一顆的中線),與這一列的列高。
// 對照組(實跑):91a56393 現行碼紅(下拉 / 日期 / 時間 / 人員 +1、多人 +1.5–2.5、標籤 md 進編輯列 +2)。
const EDIT_COLS = ['t_string', 't_number', 't_currency', 't_date', 't_time', 't_select', 't_selecttag', 't_multi', 't_person', 't_multiperson', 't_url', 't_title', 't_wrap']
// 「字」量行盒中線(字面盒中線 − 字型偏移,installLineBoxProbe):2026-12-12 BL-447 位移容差由 ≤0.5 收到 ≤0.1 時補上 —— 檢視量的是字,編輯量的是輸入框的
// 內容盒(= 行盒),兩邊量法不同;字型的字面盒在行盒裡偏 0.5 的機器(CI Linux,見 installLineBoxProbe)上不扣就會誤報 0.5。量不到偏移 → textProbeFail(儀器失效)。
const firstLineEditProbe = async (row, colId) => { await page.evaluate(installLineBoxProbe); return page.evaluate(({ row, colId }) => {
  const rowEl = document.querySelector(`[data-first-line-fixture] [role="row"][data-row-index="${row}"]`)
  const cell = rowEl?.querySelector(`[data-column-id="${colId}"]`)
  if (!cell) return null
  const rr = rowEl.getBoundingClientRect(); const cr = cell.getBoundingClientRect()
  let text = null; let textProbeFail = false
  const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT); let n
  while ((n = walker.nextNode())) {
    if (!n.textContent.trim()) continue
    const p = n.parentElement; const cs = getComputedStyle(p)
    if (cs.visibility === 'hidden' || cs.display === 'none' || p.closest('.sr-only, [data-tag-root], [data-avatar-size]')) continue
    const range = document.createRange(); range.selectNodeContents(n)
    const rects = [...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0)
    if (!rects.length) continue
    const f = rects.reduce((a, b) => (b.top < a.top - 0.5 ? b : a), rects[0])
    const off = window.__dtLineBox.offsetOf(p, n.textContent)
    if (Number.isFinite(off)) text = (f.top + f.bottom) / 2 - off - rr.top; else textProbeFail = true
    break
  }
  let input = null
  const inp = cell.querySelector('input:not([type="hidden"]):not([aria-hidden="true"]), textarea')
  if (inp && inp.getBoundingClientRect().width > 4) {
    const ir = inp.getBoundingClientRect(); const cs = getComputedStyle(inp)
    const bt = parseFloat(cs.borderTopWidth), pt = parseFloat(cs.paddingTop), bb = parseFloat(cs.borderBottomWidth), pb = parseFloat(cs.paddingBottom)
    const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.2
    input = ir.top - rr.top + bt + pt + (inp.tagName === 'TEXTAREA' ? lh / 2 : (ir.height - bt - bb - pt - pb) / 2)
  }
  let ctl = null
  for (const el of cell.querySelectorAll('[data-tag-root], [data-avatar-size]')) { const r = el.getBoundingClientRect(); if (r.width && r.height) { ctl = (r.top + r.bottom) / 2 - rr.top; break } }
  return { rowH: rr.height, x: cr.left, y: cr.top, w: cr.width, h: cr.height, text, textProbeFail, input, ctl, editing: !!cell.querySelector('[data-field-mode="edit"], textarea') }
}, { row, colId }) }
for (const size of ['sm', 'md', 'lg']) {
  await loadStory(firstLineUrl({ size, hug: true, cols: EDIT_COLS, rows: 'mixed', rowCount: 3, width: 2300, editable: true, inlineEdit: true }), '[data-first-line-fixture] [role="row"][data-row-index]')
  // 最後一列(r2)沒有分隔線、上下內距不扣線寬:2026-12-12 BL-447 起一起量(有線、沒線兩種內距都要進編輯不位移)
  for (const row of [1, 0, 2]) {
    for (const colId of EDIT_COLS) {
      const label = `${size} ${colId} ${row === 1 ? '單行列' : row === 2 ? '最後一列' : '多行列'}`
      const v = await firstLineEditProbe(row, colId)
      if (!v) { record('I1-4', `${label} 進編輯第一行不位移`, false, 'cell not found(真測路徑未進入)'); continue }
      if (colId === 't_url' || colId === 't_title') {
        // 網址格 / 可開啟的文字欄(2026-11-29)的編輯入口是鉛筆(滑過格才出現,cell-registry UrlCell);真的把指標移進格子再點鈕本身(同上方 I1 的 pencil 路徑)
        await page.mouse.move(v.x + v.w / 2, v.y + Math.min(v.h / 2, 20))
        await settleAfterInteraction(page, { frames: 4 })
        const pencil = await page.evaluate(({ row, colId }) => {
          const b = document.querySelector(`[data-first-line-fixture] [role="row"][data-row-index="${row}"] [data-column-id="${colId}"] [data-link-edit-entry] button`)
          if (!b) return null
          const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
        }, { row, colId })
        if (!pencil) { record('I1-4', `${label} 進編輯第一行不位移`, false, '滑過後找不到鉛筆鈕(真測路徑未進入)'); continue }
        await page.mouse.click(pencil.x, pencil.y)
      } else {
        await page.mouse.click(v.x + v.w - 6, v.y + Math.min(v.h - 4, 14))
      }
      await settleAfterInteraction(page, { frames: 10 })
      await page.mouse.move(5, 790)
      await settleAfterInteraction(page, { frames: 4 })
      const e = await firstLineEditProbe(row, colId)
      await page.keyboard.press('Escape')
      await settleAfterInteraction(page, { frames: 6 })
      await page.mouse.click(5, 5)
      await settleAfterInteraction(page, { frames: 4 })
      if (!e?.editing) { record('I1-4', `${label} 進編輯第一行不位移`, false, '沒進入編輯(真測路徑未進入)'); continue }
      const tagLike = /selecttag|t_multi$|multiperson/.test(colId)
      // 標籤類格兩邊都量標籤盒(ctl):檢視時格裡另有「+N」計數字,量它的字形中線會吃到字型的上下留白(2026-11-29 CI Linux:sm 多選
      // 「+2」字形中線 15.20、標籤盒 16.00 → 誤判位移 0.80;mac 15.7 / 16)。編輯端本來就先取 ctl,兩邊同一個量法(M37)。
      const vm = tagLike ? (v.ctl ?? v.text) : (v.text ?? v.ctl)
      const em = tagLike ? (e.ctl ?? e.input ?? e.text) : (e.input ?? e.text ?? e.ctl)
      const dMid = vm != null && em != null ? em - vm : null
      const probeFail = v.textProbeFail || e.textProbeFail
      record('I1-4', `${label} 進編輯第一行不位移(≤0.1)`, !probeFail && dMid != null && Math.abs(dMid) <= 0.1, probeFail ? '儀器失效:字型偏移探針量不到' : dMid == null ? `量不到第一行(檢視 ${vm} / 編輯 ${em})` : `檢視 ${vm.toFixed(2)} → 編輯 ${em.toFixed(2)},位移 ${dMid.toFixed(2)}`)
      record('I1-4', `${label} 進編輯列高不變`, Math.abs(e.rowH - v.rowH) <= 0.5, `列高 ${v.rowH} → ${e.rowH}`)
    }
  }
}
// ── I1-4 浮層組(2026-12-04 BL-168 (6) / BL-054):開 experimentalSpreadsheetOverlay + experimentalActiveEditorController(夾具 overlay)時,
// 編輯框畫在浮層(`[data-active-editor-host]`)、格子留在檢視。量法同上:檢視的第一行中線 vs 浮層編輯框的第一行中線(都對這一列的列頂)、列高不變。
// 跟內容長的表(單行列 / 多行列)+ 固定列高的表(單行列,修前就對,守它不退)× 三尺寸。修前(浮層寫死單行、整列置中)多行列偏 31.5–37px。
const overlayEditorProbe = async (row) => { await page.evaluate(installLineBoxProbe); return page.evaluate((row) => {
  const rowEl = document.querySelector(`[data-first-line-fixture] [role="row"][data-row-index="${row}"]`)
  const host = document.querySelector('[data-active-editor-host]')
  if (!rowEl || !host) return null
  const rr = rowEl.getBoundingClientRect()
  // 三種量法同就地編輯那一支(firstLineEditProbe):字(行盒中線)、輸入框、標籤 / 頭像盒;只是根節點換成浮層的編輯框宿主
  let text = null; let textProbeFail = false
  const walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT); let n
  while ((n = walker.nextNode())) {
    if (!n.textContent.trim()) continue
    const p = n.parentElement; const cs = getComputedStyle(p)
    if (cs.visibility === 'hidden' || cs.display === 'none' || p.closest('.sr-only, [data-tag-root], [data-avatar-size]')) continue
    const range = document.createRange(); range.selectNodeContents(n)
    const rects = [...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0)
    if (!rects.length) continue
    const f = rects.reduce((a, b) => (b.top < a.top - 0.5 ? b : a), rects[0])
    const off = window.__dtLineBox.offsetOf(p, n.textContent)
    if (Number.isFinite(off)) text = (f.top + f.bottom) / 2 - off - rr.top; else textProbeFail = true
    break
  }
  let input = null
  const inp = host.querySelector('input:not([type="hidden"]):not([aria-hidden="true"]), textarea')
  if (inp && inp.getBoundingClientRect().width > 4) {
    const ir = inp.getBoundingClientRect(); const cs = getComputedStyle(inp)
    const bt = parseFloat(cs.borderTopWidth), pt = parseFloat(cs.paddingTop), bb = parseFloat(cs.borderBottomWidth), pb = parseFloat(cs.paddingBottom)
    const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.2
    input = ir.top - rr.top + bt + pt + (inp.tagName === 'TEXTAREA' ? lh / 2 : (ir.height - bt - bb - pt - pb) / 2)
  }
  let ctl = null
  for (const el of host.querySelectorAll('[data-tag-root], [data-avatar-size]')) { const r = el.getBoundingClientRect(); if (r.width && r.height) { ctl = (r.top + r.bottom) / 2 - rr.top; break } }
  // 浮層編輯框宿主帶的分隔線旗標要 = 它所在那一列的(2026-12-12 BL-447:宿主掛在列外,旗標決定它的上下內距扣不扣半條線寬)
  return { rowH: rr.height, text, textProbeFail, input, ctl, hostDivider: host.hasAttribute('data-row-divider'), rowDivider: rowEl.hasAttribute('data-row-divider') }
}, row) }
const OVERLAY_COLS = EDIT_COLS.filter((c) => c !== 't_url' && c !== 't_title') // 鉛筆入口的兩種格另由 data-table-link-cell-invariant 量
for (const size of ['sm', 'md', 'lg']) {
  // 最後一列(r2)沒有分隔線:2026-12-12 BL-447 起一起量,宿主的旗標兩面都看得到(有分隔線的列帶、沒有的不帶)
  for (const [mode, cfg, rowsToProbe] of [['多行列混排', { hug: true, rows: 'mixed' }, [1, 0, 2]], ['全單行(合成前的固定表)', { hug: false, rows: 'single' }, [1, 2]]]) {
    await loadStory(firstLineUrl({ size, ...cfg, cols: OVERLAY_COLS, rowCount: 3, width: 2100, editable: true, inlineEdit: true, overlay: true }), '[data-first-line-fixture] [role="row"][data-row-index]')
    const flags = []
    for (const row of rowsToProbe) {
      for (const colId of OVERLAY_COLS) {
        const label = `浮層 ${size} ${mode} ${colId} ${row === 1 ? '單行列' : row === 2 ? '最後一列' : '多行列'}`
        const v = await firstLineEditProbe(row, colId)
        if (!v) { record('I1-4', `${label} 進編輯第一行不位移`, false, 'cell not found(真測路徑未進入)'); continue }
        await page.mouse.click(v.x + v.w - 6, v.y + Math.min(v.h - 4, 14))
        await settleAfterInteraction(page, { frames: 10 })
        await page.mouse.move(5, 790)
        await settleAfterInteraction(page, { frames: 4 })
        const e = await overlayEditorProbe(row)
        await page.keyboard.press('Escape')
        await settleAfterInteraction(page, { frames: 6 })
        await page.mouse.click(5, 5)
        await settleAfterInteraction(page, { frames: 4 })
        if (!e) { record('I1-4', `${label} 進編輯第一行不位移`, false, '浮層沒有編輯框(真測路徑未進入)'); continue }
        const tagLike = /selecttag|t_multi$|multiperson/.test(colId)
        const vm = tagLike ? (v.ctl ?? v.text) : (v.text ?? v.ctl)
        const em = tagLike ? (e.ctl ?? e.input ?? e.text) : (e.input ?? e.text ?? e.ctl)
        const dMid = vm != null && em != null ? em - vm : null
        const probeFail = v.textProbeFail || e.textProbeFail
        record('I1-4', `${label} 進編輯第一行不位移(≤0.1)`, !probeFail && dMid != null && Math.abs(dMid) <= 0.1, probeFail ? '儀器失效:字型偏移探針量不到' : dMid == null ? `量不到第一行(檢視 ${vm} / 編輯 ${em})` : `檢視 ${vm.toFixed(2)} → 編輯 ${em.toFixed(2)},位移 ${dMid.toFixed(2)}`)
        record('I1-4', `${label} 進編輯列高不變`, Math.abs(e.rowH - v.rowH) <= 0.5, `列高 ${v.rowH} → ${e.rowH}`)
        flags.push({ k: `r${row} ${colId}`, host: e.hostDivider, row: e.rowDivider })
      }
    }
    const wrongFlag = flags.filter((f) => f.host !== f.row)
    record('I1-4', `浮層 ${size} ${mode}:編輯框宿主的分隔線旗標 = 所在列(量到 ${flags.length} 格,其中所在列有分隔線 ${flags.filter((f) => f.row).length} 格)`,
      flags.some((f) => f.row) && flags.some((f) => !f.row) && wrongFlag.length === 0,
      flags.length === 0 ? '一格都沒量到(儀器失效)' : !flags.some((f) => f.row) || !flags.some((f) => !f.row) ? '量到的格所在列全有或全沒有分隔線(分不出帶不帶旗標;儀器失效)' : wrongFlag.slice(0, 6).map((f) => `${f.k} 宿主 ${f.host ? '有' : '沒有'}、列 ${f.row ? '有' : '沒有'}`).join(' | '))
  }
}
// ── I1-4 Enter(2026-12-04 BL-168 (2b)):跟內容長的表裡,換行欄(t_wrap,meta.wrap: true)的編輯器是多行輸入、Enter 換行不提交;
// 不換行的文字欄(t_string)是單行輸入、Enter 提交(夾具 onCellCommit 寫回資料,量格裡的字)。規格 data-table.spec.md「Inline edit」例外那句。
// 兩欄各量:編輯器是哪一種元素、按 Enter 之後還在不在編輯、字有沒有寫回。真測路徑沒進入(沒進編輯 / 找不到編輯器)= 紅,不跳過。
{
  await loadStory(firstLineUrl({ size: 'md', hug: true, cols: ['t_string', 't_wrap'], rows: 'mixed', rowCount: 3, editable: true, inlineEdit: true }), '[data-first-line-fixture] [role="row"][data-row-index]')
  const cellState = (colId) => page.evaluate((colId) => {
    const cell = document.querySelector(`[data-first-line-fixture] [role="row"][data-row-index="1"] [data-column-id="${colId}"]`)
    if (!cell) return null
    const editor = cell.querySelector('textarea:not([readonly]), input:not([type="hidden"]):not([readonly])')
    return { editor: editor && document.activeElement === editor ? editor.tagName : null, value: editor?.value ?? null, text: cell.textContent }
  }, colId)
  for (const [colId, want] of [['t_string', { editor: 'INPUT', staysEditing: false }], ['t_wrap', { editor: 'TEXTAREA', staysEditing: true }]]) {
    const label = `md 自動行高 ${colId}(${want.staysEditing ? '換行欄' : '不換行欄'})`
    const box = await page.evaluate((colId) => { const r = document.querySelector(`[data-first-line-fixture] [role="row"][data-row-index="1"] [data-column-id="${colId}"]`)?.getBoundingClientRect(); return r ? { x: r.left + r.width - 6, y: r.top + 14 } : null }, colId)
    if (!box) { record('I1-4', `${label} Enter`, false, 'cell not found(真測路徑未進入)'); continue }
    await page.mouse.click(box.x, box.y)
    await settleAfterInteraction(page, { frames: 10 })
    const before = await cellState(colId)
    if (!before?.editor) { record('I1-4', `${label} Enter`, false, `沒進入編輯(真測路徑未進入):${JSON.stringify(before)}`); continue }
    record('I1-4', `${label} 編輯器 = ${want.editor === 'INPUT' ? '單行輸入' : '多行輸入'}`, before.editor === want.editor, `得 ${before.editor}`)
    await page.keyboard.press('End')
    await page.keyboard.type('Z')
    await page.keyboard.press('Enter')
    await settleAfterInteraction(page, { frames: 10 })
    const after = await cellState(colId)
    if (want.staysEditing) {
      record('I1-4', `${label} Enter 換行、不提交(還在編輯)`, after?.editor === want.editor && /Z\n$/.test(after.value ?? ''), JSON.stringify(after))
      await page.keyboard.press(process.platform === 'darwin' ? 'Meta+Enter' : 'Control+Enter')
      await settleAfterInteraction(page, { frames: 10 })
      const committed = await cellState(colId)
      record('I1-4', `${label} Cmd/Ctrl+Enter 提交`, committed && !committed.editor && committed.text.includes('Z'), JSON.stringify(committed))
    } else {
      record('I1-4', `${label} Enter 提交(離開編輯、字寫回)`, after && !after.editor && after.text.trimEnd().endsWith('Z'), JSON.stringify(after))
    }
    await page.mouse.click(5, 5)
    await settleAfterInteraction(page, { frames: 4 })
  }
}
// ── I56(2026-12-04,BL-168 (2)):換不換行逐欄決定 —— 跟內容長的表,同一份長字、同寬的兩欄:沒標 wrap(t_nowrap)每一列 = x、字單行截斷;
// 標了 wrap: true(t_wrap)長字那一列 > x、字多行。規格 data-table.spec.md「四、行高模式」自動行高那條。三尺寸各一張;長字的列 = 第 0 列(rows: 'mixed')。
for (const [size, x] of [['sm', 32], ['md', 40], ['lg', 48]]) {
  for (const [colId, wraps] of [['t_nowrap', false], ['t_wrap', true]]) {
    await loadStory(firstLineUrl({ size, hug: true, cols: ['c_span', colId], rows: 'mixed', rowCount: 3 }), '[data-first-line-fixture] [role="row"][data-row-index]')
    const m = await page.evaluate((colId) => [...document.querySelectorAll('[data-first-line-fixture] [data-datatable-panel="center"] [role="row"][data-row-index]')].map((row) => {
      const cell = row.querySelector(`[data-column-id="${colId}"]`)
      if (!cell) return null
      // 行數只數字形(文字節點)的行框:元素盒(輸入框外殼、包裝)頂端不同,不能拿來數行
      const lines = new Set()
      const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT); let n
      while ((n = walker.nextNode())) {
        if (!n.textContent.trim() || n.parentElement.closest('.sr-only')) continue
        const range = document.createRange(); range.selectNodeContents(n)
        for (const r of range.getClientRects()) if (r.width > 0 && r.height > 0) lines.add(Math.round(r.top))
      }
      const clip = [...cell.querySelectorAll('*')].some((el) => el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflowX !== 'visible')
      return { h: row.getBoundingClientRect().height, lines: lines.size, clip }
    }), colId)
    const label = `${size} ${colId}(${wraps ? '標了 wrap' : '沒標 wrap'})`
    if (!m.length || m.some((r) => !r)) { record('I56', `${label}`, false, `量不到(真測路徑未進入):${JSON.stringify(m)}`); continue }
    if (wraps) record('I56', `${label} 長字那一列 > x、字多行`, m[0].h > x + 0.5 && m[0].lines > 1, `列高 ${m.map((r) => r.h).join(' / ')},第 0 列 ${m[0].lines} 行`)
    else record('I56', `${label} 每一列 = x、字單行截斷`, m.every((r) => Math.abs(r.h - x) <= 0.5 && r.lines === 1) && m[0].clip, `列高 ${m.map((r) => r.h).join(' / ')},行數 ${m.map((r) => r.lines).join(' / ')},長字被截斷 ${m[0].clip}`)
  }
}
// I56 之二(2026-12-25):標了 wrap 的**自訂格**放沒有空白的長字 —— 在欄內斷成多行、整段字都在格子的內容盒裡(修前 DataTableCellContent 裡圖示旁的字
// 縮不下最小寬,一行畫出去被格子切掉);並排的短字、一般句子不在字中斷開。規格 data-table.spec.md「十一、Cell 單行截斷原則」的「換行欄的長字」。
// 對照組:四種長字注入 overflow-wrap: break-word(= 修前)→ 圖示旁的兩種必須量到超出;短字與句子注入 anywhere → 短字必須量到被擠斷。
{
  const LONG_COLS = ['w_str', 'w_el', 'w_content', 'w_contentel']
  const WORDS = 'This product requires special packaging'
  const measure = () => page.evaluate((cols) => Object.fromEntries(cols.map((col) => {
    const cell = document.querySelector(`[data-first-line-fixture] [role="row"][data-row-index="0"] [data-column-id="${col}"]`)
    if (!cell) return [col, null]
    const pad = parseFloat(getComputedStyle(cell).paddingRight), box = cell.getBoundingClientRect()
    const linesOf = (root) => {
      const lines = new Map(); let right = -Infinity, bottom = -Infinity
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        if (!n.textContent.trim() || n.parentElement.closest('.line-slot, .sr-only')) continue
        for (let i = 0; i < n.data.length; i++) {
          const range = document.createRange(); range.setStart(n, i); range.setEnd(n, i + 1)
          const r = range.getClientRects()[0]; if (!r || !r.width) continue
          const y = Math.round(r.top); lines.set(y, (lines.get(y) ?? '') + n.data[i]); right = Math.max(right, r.right); bottom = Math.max(bottom, r.bottom)
        }
      }
      return { lines: [...lines.values()].map((l) => l.trim()), right, bottom }
    }
    const text = linesOf(cell), short = cell.querySelector('[data-short]')
    return [col, { lines: text.lines, over: Math.round((text.right - (box.right - pad)) * 10) / 10, overBottom: Math.round((text.bottom - box.bottom) * 10) / 10, short: short ? linesOf(short).lines.length : null }]
  })), [...LONG_COLS, 'w_pair', 'w_nested', 'w_words'])
  const withCss = async (content) => {
    const tag = await page.addStyleTag({ content }); await settleAfterInteraction(page)
    const m = await measure()
    await tag.evaluate((n) => n.remove()); await settleAfterInteraction(page)
    return m
  }
  const brief = (r) => (r ? `${r.lines.length} 行、超出 ${r.over}px${r.short == null ? '' : `、短字 ${r.short} 行`}` : '沒量到')
  for (const size of ['sm', 'md', 'lg']) {
    await loadStory(firstLineUrl({ size, cols: [...LONG_COLS, 'w_pair', 'w_nested', 'w_words'], rows: 'single', rowCount: 2, width: 1400 }), '[data-first-line-fixture] [role="row"][data-row-index="0"]')
    const m = await measure()
    for (const col of LONG_COLS) record('I56', `${size} ${col}(換行的自訂格、沒有空白的長字)斷成多行、整段字在欄內`, m[col] != null && m[col].lines.length > 1 && m[col].over <= 0.5 && m[col].overBottom <= 0.5, brief(m[col]))
    for (const [col, name] of [['w_pair', '並排的短字配長句'], ['w_nested', '圖示旁那一塊裡面又並排兩段']]) record('I56', `${size} ${col}(${name})短字不在字中斷開`, m[col]?.short === 1, brief(m[col]))
    record('I56', `${size} w_words(圖示配一般句子)只在空白處換行、不超出`, m.w_words != null && m.w_words.over <= 0.5 && m.w_words.lines.length > 1 && m.w_words.lines.join(' ').startsWith(WORDS), `${brief(m.w_words)}:${m.w_words?.lines.slice(0, 3).join(' | ')}`)
    if (size !== 'md') continue
    const before = await withCss('[data-first-line-fixture] [data-column-id] *{overflow-wrap:break-word!important}')
    for (const col of ['w_content', 'w_contentel']) record('I56', `對照組|${col} 只在字放不下時斷(break-word)必須量到超出欄寬`, before[col]?.over > 1, brief(before[col]))
    const loose = await withCss('[data-first-line-fixture] :is([data-column-id="w_pair"], [data-column-id="w_nested"]) *{overflow-wrap:anywhere!important}')
    for (const col of ['w_pair', 'w_nested']) record('I56', `對照組|${col} 改成 anywhere 必須量到短字被擠斷`, loose[col]?.short > 1, brief(loose[col]))
  }
}

/* ── I15:列高單一真相來源(缺陷 F)—— 同一列在三區必須等高 ────────────────────────
 * 兩容器架構下同一列是三個獨立 DOM row;auto-height 時每區只看得到自己那幾欄。
 * 撐高的 Note 欄在 center、釘選的 SKU 在 left、Row Actions 在 right —— 這是缺陷唯一會現形的組合。
 * 量的是 `getBoundingClientRect().height`(不是 offsetHeight:後者取整會把 0.5px 的錯位抹成「已對齊」)。
 */
await loadStory(`${BASE}/iframe.html?id=design-system-components-datatable-展示--row-auto-height&viewMode=story`, '[data-datatable-panel="left"]')
await recordSkeletonBandDom('可變列高範例')
const rowHeightReport = await page.evaluate(() => {
  // 掃**每一張**有三個區的表(第 3 個 pane 是非虛擬、第 4 個是虛擬 50 筆),不是只看第一張。
  // 單盒結構(2026-12-18 BL-673 起每一側一整塊面板):一張表 = 一個列容器 [data-datatable-rows],同一區 = 它底下那一側的面板;
  // 三容器(main / F2):一張表 = 中間面板的父層,同一區 = 那一側的面板 —— 兩種都是直屬子元素
  const tables = [...new Set([...document.querySelectorAll('[data-datatable-panel="center"]')].map((c) => c.closest('[data-datatable-rows]') ?? c.parentElement))]
  const out = []
  for (const w of tables) {
    const byIndex = new Map()
    let regions = 0
    for (const side of ['left', 'center', 'right']) {
      const ps = [w.querySelector(`:scope > [data-datatable-panel="${side}"]`)].filter(Boolean)
      if (!ps.length) continue
      regions += 1
      for (const row of ps.flatMap((p) => [...p.querySelectorAll('[data-row-auto][data-row-index]')])) {
        const i = Number(row.getAttribute('data-row-index'))
        // getBoundingClientRect 不是 offsetHeight:後者取整,三區各差 0.5px 時會被抹成「已對齊」的假象。
        const h = row.getBoundingClientRect().height
        if (!byIndex.has(i)) byIndex.set(i, {})
        byIndex.get(i)[side] = +h.toFixed(2)
      }
    }
    if (regions < 2 || byIndex.size === 0) continue
    const rows = [...byIndex.entries()].map(([i, m]) => {
      const hs = Object.values(m)
      return { i, ...m, spread: +(Math.max(...hs) - Math.min(...hs)).toFixed(2), n: hs.length }
    })
    const allH = rows.flatMap((r) => ['left', 'center', 'right'].map((k) => r[k]).filter((v) => v != null))
    out.push({
      regions,
      nRows: rows.length,
      distinctHeights: [...new Set(allH)].length,
      worst: rows.reduce((a, r) => (r.spread > a.spread ? r : a), { spread: -1 }),
    })
  }
  return out
})
record('I15', '真的有多區 × auto-height 的表可量(否則下面的斷言是空轉)', rowHeightReport.length >= 2,
  `量到 ${rowHeightReport.length} 張(story 第 3 pane 非虛擬 + 第 4 pane 虛擬 50 筆)`)
rowHeightReport.forEach((t, i) => {
  record('I15', `表 ${i + 1}:量到 ${t.regions} 個區、${t.nRows} 列 auto-height 列`, t.regions === 3 && t.nRows > 0,
    JSON.stringify({ regions: t.regions, nRows: t.nRows }))
  record('I15', `表 ${i + 1}:真的有被撐高的列(否則全表同高,對齊斷言恆真)`, t.distinctHeights >= 2,
    `列高種類 ${t.distinctHeights}(全部一樣 = wrap 沒生效,這張表沒在測它該測的東西)`)
  record('I15', `表 ${i + 1}:同一列在三區等高(最差 ${t.worst.spread}px)`, t.worst.spread <= 0.5,
    `最差在第 ${t.worst.i} 列:${JSON.stringify(t.worst)}(>0.5 = 三區各算各的高度,同一列在左右釘選區與中段錯開)`)
})

/* ── I15 續(2026-12-02,BL-176):掛載後切密度,多區自動行高表的列高跟著新密度、三區等高 ──
 * 不變式(data-table.spec.md「三、三區域架構」):行內 min-height 永遠 = 此刻三區不帶 min-height 的自然高度的最大值;會改變自然高度的輸入
 * 都要觸發全量重量。修前密度不在清單上(驗證者實量:寬鬆 → 標準,表 3 / 表 4 停在 91 / 49 / 69,應 83 / 41 / 61;標準 → 寬鬆,表 4 左 83 中 91 右 83)。
 * 參考 = 直接用那個密度載入時每張多區表每一列的高(三區最大值);儀器條件:兩份參考至少一列不同(否則切密度量不出差別)。
 * 情境 A:寬鬆載入 → 整頁切標準;情境 B:標準載入 → 切寬鬆。斷言:① 同一列三區等高;② 每列高 = 目標密度那份參考 ±0.5;
 * ③ 虛擬那張相鄰已掛上的列不重疊(> 0.5)、空隙不超過 1。
 */
// 單盒結構(2026-12-14):同 I15 —— 一張表 = 列容器,同一區 = 每一列裡那一側的 lane
const measureRegionRows = () => page.evaluate(() => [...new Set([...document.querySelectorAll('[data-datatable-panel="center"]')].map((c) => c.closest('[data-datatable-rows]') ?? c.parentElement))].map((w) => {
  const byIndex = new Map(); let regions = 0
  for (const side of ['left', 'center', 'right']) {
    const ps = [w.querySelector(`:scope > [data-datatable-panel="${side}"]`)].filter(Boolean)
    if (!ps.length) continue
    regions += 1
    for (const row of ps.flatMap((p) => [...p.querySelectorAll('[data-row-auto][data-row-index]')])) {
      const i = Number(row.getAttribute('data-row-index')); const b = row.getBoundingClientRect()
      const e = byIndex.get(i) ?? { hs: [], top: Infinity, bottom: -Infinity }
      e.hs.push(+b.height.toFixed(2)); e.top = Math.min(e.top, b.top); e.bottom = Math.max(e.bottom, b.bottom); byIndex.set(i, e)
    }
  }
  return { regions, virtual: !!w.querySelector('[role="row"][data-index]'), rows: [...byIndex.entries()].map(([i, e]) => ({ i, h: Math.max(...e.hs), spread: +(Math.max(...e.hs) - Math.min(...e.hs)).toFixed(2), top: e.top, bottom: e.bottom })) }
}).filter((t) => t.regions >= 2 && t.rows.length > 0))
const RAH = 'design-system-components-datatable-展示--row-auto-height'
// 切密度那兩個情境的網址多帶 dtswitch=1(Storybook 不讀它):meta-test ㉔ 只打這兩趟,不打參考與 I53 同一則範例的載入(互相遮蔽,2026-12-02 實測)
const loadRah = (d, switching = false) => loadStory(`${BASE}/iframe.html?id=${encodeURIComponent(RAH)}&viewMode=story&globals=${encodeURIComponent('density:' + d)}${switching ? '&dtswitch=1' : ''}`, '[data-datatable-panel="left"] [data-row-auto]')
{
  await loadRah('lg'); const refLg = await measureRegionRows()
  await loadRah('md'); const refMd = await measureRegionRows()
  const refsDiffer = refLg.length > 0 && refLg.length === refMd.length && refLg.some((t, k) => t.rows.some((r) => { const m = refMd[k].rows.find((x) => x.i === r.i); return m && Math.abs(m.h - r.h) > 0.5 }))
  record('I15', '切密度|兩份參考(寬鬆 / 標準載入)量得到多區表、而且至少一列不同(儀器)', refsDiffer, `寬鬆 ${refLg.length} 張、標準 ${refMd.length} 張`)
  for (const [label, from, to, ref] of [['情境 A 寬鬆載入 → 切標準', 'lg', 'md', refMd], ['情境 B 標準載入 → 切寬鬆', 'md', 'lg', refLg]]) {
    await loadRah(from, true)
    await page.evaluate((d) => document.documentElement.setAttribute('data-density', d), to)
    await settleAfterInteraction(page); await settleAfterInteraction(page)
    const now = await measureRegionRows()
    if (!refsDiffer || now.length !== ref.length) { record('I15', `切密度|${label}:量得到同樣的多區表`, false, `儀器失效:參考 ${ref.length} 張、切後 ${now.length} 張`); continue }
    now.forEach((t, k) => {
      const spread = t.rows.filter((r) => r.spread > 0.5).map((r) => `r${r.i} 三區差 ${r.spread}`)
      record('I15', `切密度|${label} 表 ${k + 1}:同一列三區等高`, spread.length === 0, spread.slice(0, 4).join(';'))
      const off = t.rows.flatMap((r) => { const m = ref[k].rows.find((x) => x.i === r.i); return m && Math.abs(m.h - r.h) > 0.5 ? [`r${r.i} ${r.h}(直接載入 ${m.h})`] : [] })
      const compared = t.rows.filter((r) => ref[k].rows.some((x) => x.i === r.i)).length
      record('I15', `切密度|${label} 表 ${k + 1}:每列高 = 直接用目標密度載入的高(比到 ${compared} 列)`, compared > 0 && off.length === 0, compared === 0 ? '一列都沒比到' : off.slice(0, 4).join(';'))
      if (t.virtual) {
        const sorted = [...t.rows].sort((a, b) => a.top - b.top)
        const bad = []; for (let j = 1; j < sorted.length; j++) { const d = sorted[j].top - sorted[j - 1].bottom; if (d < -0.5 || d > 1) bad.push(`r${sorted[j - 1].i}→r${sorted[j].i} ${d.toFixed(2)}`) }
        record('I15', `切密度|${label} 表 ${k + 1}(虛擬):相鄰列不重疊、空隙不超過 1`, sorted.length > 1 && bad.length === 0, bad.slice(0, 4).join(';'))
      }
    })
  }
  // 原始碼:三區等高全量重量的依賴含密度訊號(與同族四項 + 分配後欄寬),而且密度訊號只有一支觀察者、不在估計值那個會 early return 的 effect 裡
  const src = readFileSync(join(ROOT, 'packages/design-system/src/components/DataTable/data-table.tsx'), 'utf8')
  const holds = (t) => /useLayoutEffect\(\(\) => \{ syncSharedRowHeights\(true\) \}, \[syncSharedRowHeights, rows, columnSizingState, size, densityEpoch, standardRowHeight, cellErrorsKey, extraContentKey, columnVisibilityKey, columnPinningKey, resolvedWidthsKey\]\)/.test(t)
    && (t.match(/attributeFilter: \['data-density', 'data-ui-size'\]/g) ?? []).length === 1
    && /setDensityEpoch\(\(n\) => n \+ 1\)/.test(t)
    && /\}, \[estimateRowHeight, size, standardRowHeight, densityEpoch, setTokenEstimate\]\)/.test(t)
  record('I15', '原始碼|三區等高全量重量依賴密度訊號(+ standardRowHeight / cellErrors / 產品宣告的額外內容 / 欄顯示 / 釘選 / 分配後欄寬),密度只有一支觀察者', holds(src))
  // 全量重量的依賴每拿掉一個鍵 = 一個對照組(同族判定表實測過的五種輸入 + 密度訊號;2026-12-02 協調者:一次性量測頁之外要有閘守)
  const FULL_DEPS = 'syncSharedRowHeights, rows, columnSizingState, size, densityEpoch, standardRowHeight, cellErrorsKey, extraContentKey, columnVisibilityKey, columnPinningKey, resolvedWidthsKey'
  const withoutDep = (dep) => src.replace(`[${FULL_DEPS}]`, `[${FULL_DEPS.split(', ').filter((d) => d !== dep).join(', ')}]`)
  for (const [name, broken] of [
    ...['densityEpoch', 'standardRowHeight', 'cellErrorsKey', 'extraContentKey', 'columnVisibilityKey', 'columnPinningKey', 'resolvedWidthsKey'].map((dep) => [`全量重量拿掉 ${dep}`, withoutDep(dep)]),
    ['估計值重讀拿掉密度訊號', src.replace('}, [estimateRowHeight, size, standardRowHeight, densityEpoch, setTokenEstimate])', '}, [estimateRowHeight, size, standardRowHeight, setTokenEstimate])')],
  ]) record('I15', `原始碼對照組|${name}後規則式必須不成立`, broken !== src && !holds(broken), broken === src ? '改壞的替換沒有命中(對照組空轉)' : '')
}
/* I15 續 2(2026-12-02,BL-176 同族):掛載後執行期改四種輸入,多區自動行高表照樣三區等高、而且 = 三區自然高度的最大值(±0.5)。
 * 夾具 = 第一行夾具(釘選左 + 列尾操作 = 三區;長短備註混排;表身上限 260 = 容器固定高,列被撐住時面板尺寸不變、ResizeObserver 不響),
 * 用 __tblPatch 改輸入(不重新掛載)。改的方向取同族判定表裡修前會紅的那一邊:standardRowHeight 改大、cellErrors 多一條、藏起長欄、
 * 先把長欄釘到左邊再取消。儀器:改動真的到了畫面(各情境自己的判準)、量得到三區。
 * 對照組:全量重量依賴拿掉這五個鍵的建置(實作者 2026-12-02 另建一份實跑),這四條必紅;原始碼層每個鍵各一個對照組(上方)。
 */
const measureSharedInvariant = () => page.evaluate(() => {
  const host = document.querySelector('[data-first-line-fixture] [data-data-table-outer]')
  const byIdx = new Map(); let regions = 0
  for (const side of ['left', 'center', 'right']) {
    // 同一區可能是一個面板(兩個面板的結構)或每列一條 lane(照 AG 37 的結構):全部收
    const ps = [...(host?.querySelectorAll(`[data-datatable-panel="${side}"]`) ?? [])]; if (!ps.length) continue
    regions += 1
    for (const row of ps.flatMap((p) => [...p.querySelectorAll('[data-row-auto][data-row-index]')])) {
      const i = Number(row.dataset.rowIndex); const e = byIdx.get(i) ?? { h: [], nat: [] }
      e.h.push(parseFloat(getComputedStyle(row).height))
      const saved = row.style.minHeight; row.style.minHeight = ''; e.nat.push(parseFloat(getComputedStyle(row).height)); row.style.minHeight = saved
      byIdx.set(i, e)
    }
  }
  const r2 = (n) => Math.round(n * 100) / 100
  const bad = []
  for (const [i, e] of byIdx) {
    const spread = Math.max(...e.h) - Math.min(...e.h); const h = Math.max(...e.h); const nat = Math.max(...e.nat)
    if (spread > 0.5) bad.push(`r${i} 三區 ${e.h.map(r2).join('/')}`)
    else if (Math.abs(h - nat) > 0.5) bad.push(`r${i} 高 ${r2(h)} ≠ 自然高度最大值 ${r2(nat)}`)
  }
  const tallest = Math.max(0, ...[...byIdx.values()].map((e) => Math.max(...e.nat)))
  return { regions, rows: byIdx.size, bad, tallest }
})
{
  const BASE_CFG = { size: 'md', hug: true, cols: ['c_span', 't_wrap', 't_number'], rows: 'mixed', rowCount: 6, pinLeft: ['c_span'], actions: 1, maxHeight: 260, hide: [], errorMap: { 'PRD-002:t_number': '此欄位必填' } }
  const patch = async (p) => { await page.evaluate((p) => window.__tblPatch(p), p); await settleAfterInteraction(page); await settleAfterInteraction(page) }
  const probeStd = () => page.evaluate(() => { const h = document.querySelector('[data-first-line-fixture] [data-table-size]'); const d = document.createElement('div'); d.style.cssText = 'position:absolute;visibility:hidden;height:var(--table-standard-row)'; h.appendChild(d); const x = d.getBoundingClientRect().height; d.remove(); return x })
  const countIn = (sel) => page.evaluate((sel) => document.querySelectorAll(sel).length, sel)
  for (const [label, steps, landed] of [
    ['執行期改 standardRowHeight(改大到 64)', [{ standardRowHeight: 64 }], async () => Math.abs((await probeStd()) - 64) <= 0.5],
    ['cellErrors 內容變(多一條,仍非空)', [{ errorMap: { 'PRD-002:t_number': '此欄位必填', 'PRD-004:t_number': '格式不正確' } }], async () => (await countIn('[data-first-line-fixture] [data-cell-id="PRD-004:t_number"] [data-dt-cell-error], [data-first-line-fixture] [data-cell-id="PRD-004:t_number"] [data-field-error]')) > 0 || (await page.evaluate(() => /格式不正確/.test(document.querySelector('[data-first-line-fixture]')?.textContent ?? '')))],
    ['藏起長欄(t_wrap)', [{ hide: ['t_wrap'] }], async () => (await countIn('[data-first-line-fixture] [data-column-id="t_wrap"]')) === 0],
    ['取消釘選(先把長欄釘到左邊、再拿掉)', [{ pinLeft: ['c_span', 't_wrap'] }, { pinLeft: ['c_span'] }], async () => (await countIn('[data-first-line-fixture] [data-datatable-panel="center"] [data-column-id="t_wrap"]')) > 0 && (await countIn('[data-first-line-fixture] [data-datatable-panel="left"] [data-column-id="t_wrap"]')) === 0],
  ]) {
    await loadStory(firstLineUrl(BASE_CFG), '[data-first-line-fixture] [data-datatable-panel="left"] [data-row-auto]')
    const before = await measureSharedInvariant()
    if (!(await page.evaluate(() => typeof window.__tblPatch === 'function'))) { record('I15', `執行期改輸入|${label}`, false, '儀器失效:夾具沒有 __tblPatch'); continue }
    for (const s of steps) await patch(s)
    const ok = await landed()
    const m = await measureSharedInvariant()
    const instrument = before.bad.length ? `改之前就不成立(${before.bad.slice(0, 2).join(';')})` : m.regions < 3 ? `只量到 ${m.regions} 個區` : !ok ? '改動沒有到畫面' : ''
    record('I15', `執行期改輸入|${label}:三區等高且 = 自然高度最大值(${m.rows} 列)`, !instrument && m.bad.length === 0, instrument ? `儀器失效:${instrument}` : m.bad.slice(0, 4).join(';'))
  }
  // 產品宣告的額外內容(getRowHasExtraContent,BL-168 (9);2026-12-04 Fable 核對必修 2):產品換函式、資料不變(rows 不換身分)時也要全量重量。
  // 兩個方向各一格,取修前會紅的那一邊(2026-12-04 實量,修前建置 fba9bf7e2):
  //   消失 —— 容器可長(出現時面板變高、觀察者會響,列被量成 55.59)→ 內容收起後列要縮回自然高度;修前停在 55.59、自然 40。
  //   出現 —— 容器固定高(表身上限 260、12 列:面板尺寸不變、觀察者不響)→ 三區要等高;修前 55.59 / 40 / 40。
  // 夾具 = I52 逐列那一組(c_span 左釘選 + 列尾操作 = 三區、沒有擋因 = 置中),__tblPatch 只改 extraRows(資料是夾具的 state,不換身分)。
  // 儀器:提示真的出現 / 收起(data-extra-hint 數)、那一列真的長高過(自然高度最大值 > 標準列高)、量得到三區。
  // 對照組:同一支閘 `--build=` 指向修前的建置(全量重量的依賴沒有 extraContentKey),這兩格必紅、指名;原始碼層的對照組在上方(拿掉 extraContentKey)。
  const XCFG = { size: 'md', hug: true, cols: ['c_span', 't_currency'], rows: 'single', rowCount: 4, pinLeft: ['c_span'], actions: 1 }
  const hintsNow = () => countIn('[data-first-line-fixture] [data-extra-hint]')
  for (const [label, cfg, steps, wantHints] of [
    ['產品額外內容消失(容器可長):列縮回', XCFG, [{ extraRows: ['PRD-002'] }, { extraRows: [] }], [1, 0]],
    ['產品額外內容出現(容器固定高、12 列)', { ...XCFG, maxHeight: 260, rowCount: 12 }, [{ extraRows: ['PRD-002'] }], [1]],
  ]) {
    await loadStory(firstLineUrl(cfg), '[data-first-line-fixture] [data-datatable-panel="left"] [data-row-auto]')
    const before = await measureSharedInvariant()
    if (!(await page.evaluate(() => typeof window.__tblPatch === 'function'))) { record('I15', `執行期改輸入|${label}`, false, '儀器失效:夾具沒有 __tblPatch'); continue }
    const std = await probeStd()
    let grew = false; let hintsOk = true
    for (const [k, s] of steps.entries()) {
      await patch(s)
      if ((await hintsNow()) !== wantHints[k]) hintsOk = false
      if (k === 0) grew = (await measureSharedInvariant()).tallest > std + 0.5
    }
    const m = await measureSharedInvariant()
    const instrument = before.bad.length ? `改之前就不成立(${before.bad.slice(0, 2).join(';')})` : m.regions < 3 ? `只量到 ${m.regions} 個區` : !hintsOk ? '提示沒有照步驟出現 / 收起' : !grew ? `那一列沒有長高(自然高度最大值 ≤ 標準列高 ${std})` : ''
    record('I15', `執行期改輸入|${label}:三區等高且 = 自然高度最大值(${m.rows} 列)`, !instrument && m.bad.length === 0, instrument ? `儀器失效:${instrument}` : m.bad.slice(0, 4).join(';'))
  }
}

/* I15 續 3(2026-12-14,BL-513):表格畫好之後才載入的字型換上 —— 三區照樣等高;每次有字型載完重量一次;閒著不量;字型一開始就在時不多量;卸載移除聽者
 * 不變式同上(data-table.spec.md「三、三區域架構」三區等高:任何會改變列自然高度的輸入都要全量重量)。字型換上不經 render;表身固定高時列變高也不改
 * 三區面板的尺寸、ResizeObserver 不響。修前只聽一次 document.fonts.ready(只在第一次載完時 resolve):之後才載入的字型(unicode-range 分段字型、
 * 晚掛上的 web font)換上時,中間那格換成兩行、釘選區停在一行高(workspace 回報的形狀:中間 59 / 釘選 40)。
 * 夾具:viewport 1440×500(回報的視窗),c_span 釘左 + c_fnel(cell 回傳元素、寬 148,較寬的字下自己換兩行)+ 列尾操作 = 三區;表身上限 260、12 列(固定高)。
 * 步驟:畫好(備用字)→ 加測試字並只套在 c_fnel(上方 installWideFont)→ 字型請求被攔住(備用字照畫)→ 放行 → loadingdone → 量。
 * 斷言:① 三區等高且 = 三區自然高度最大值(measureSharedInvariant);② 放行後全量重量的次數 = 這段期間 loadingdone 的次數(每次載完重量一次);
 *   ③ 畫好後閒置 30 影格重量 0 次(不輪詢);④ 字型一開始就在(表格掛上前就載完)vs 這一頁完全沒有測試字:掛載到畫好的重量次數相同(字型在不多量);
 *   ⑤ 同一張表重新掛載後 document.fonts 上的 loadingdone 聽者仍是 1 支、換成單區的表是 0 支(卸載時移除)。
 * 儀器(不成立 = 儀器失效):字型請求真的被攔到、放行後 document.fonts.check 為真、c_fnel 那一格真的長高(自然高度最大值 > 標準列高)、量得到三區、
 *   計數器有掛上(畫好時重量次數 > 0);④ 那一趟字型真的在表格第一次重量之前就載完、之後沒有 loadingdone。
 * 對照組:把修正拿掉的建置(照舊只聽 fonts.ready)跑這支 → ① ⑤ 紅(實作者 2026-12-14 實跑,見交付回報);原始碼層另有對照組(本段最後)。
 */
{
  const FCFG = { size: 'md', cols: ['c_span', 'c_fnel'], pinLeft: ['c_span'], actions: 1, rows: 'single', rowCount: 12, maxHeight: 260, colWidth: 148 }
  const fontUrl = (extra = '') => `${firstLineUrl(FCFG)}&dtsynccount=1${extra}`
  const ready = '[data-first-line-fixture] [data-datatable-panel="left"] [data-row-auto]'
  const stats = () => page.evaluate(() => {
    const s = window.__dtHeightSyncStats; const p = window.__dtFontProbe
    return s && p ? { passes: s.passes, full: s.full, done: p.done, doneAfterMount: p.doneAfterMount, firstLoaded: p.firstLoaded, live: p.liveListeners() } : null
  })
  const idleFrames = (n) => page.evaluate((n) => new Promise((r) => { let k = 0; const tick = () => (++k >= n ? r() : requestAnimationFrame(tick)); requestAnimationFrame(tick) }), n)
  const stdHeight = () => page.evaluate(() => { const h = document.querySelector('[data-first-line-fixture] [data-table-size]'); const d = document.createElement('div'); d.style.cssText = 'position:absolute;visibility:hidden;height:var(--table-standard-row)'; h.appendChild(d); const x = d.getBoundingClientRect().height; d.remove(); return x })
  const prevViewport = page.viewportSize()
  await page.setViewportSize({ width: 1440, height: 500 })
  if (!WIDE_FONT_BYTES) record('I15', '字型晚到|儀器(測試字型)', false, WIDE_FONT_MISSING)
  else {
    // ── 晚到:① ② ③ ⑤ ──
    await loadStory(fontUrl(), ready)
    await settleAfterInteraction(page)
    const s0 = await stats()
    const before = await measureSharedInvariant()
    await idleFrames(30)
    const s1 = await stats()
    let release
    wideFont.hold = new Promise((r) => { release = r })
    const reqBefore = wideFont.requests
    await page.evaluate(installWideFont, { family: WIDE_FONT_FAMILY, cols: ['c_fnel'], wait: false })
    const t0 = Date.now()
    while (wideFont.requests === reqBefore && Date.now() - t0 < 5000) await new Promise((r) => setTimeout(r, 50)) // 固定等待:輪詢間隔,等的是字型請求送出
    const intercepted = wideFont.requests > reqBefore
    await settleAfterInteraction(page)
    const held = await measureSharedInvariant()
    const s2 = await stats()
    release(); wideFont.hold = null
    const loaded = await page.evaluate(async (family) => { await document.fonts.ready; return document.fonts.check(`14px '${family}'`) }, WIDE_FONT_FAMILY)
    await settleAfterInteraction(page); await settleAfterInteraction(page)
    const s3 = await stats()
    const std = await stdHeight()
    const after = await measureSharedInvariant()
    const instrument = !s0 ? '頁面沒有計數器(網址沒帶 dtsynccount、或初始化腳本沒跑)'
      : s0.passes === 0 ? '畫好時重量次數 0(計數器沒接上 —— 這張表該量)'
      : before.bad.length ? `換字前就不成立(${before.bad.slice(0, 2).join(';')})`
      : held.bad.length ? `字型還沒到(備用字)就不成立(${held.bad.slice(0, 2).join(';')})`
      : !intercepted ? '字型請求沒被攔到(測試字沒有在畫好之後才開始載)'
      : !loaded ? '放行後測試字沒載入(document.fonts.check 為假)'
      : after.regions < 3 ? `只量到 ${after.regions} 個區`
      : !(after.tallest > std + 0.5) ? `c_fnel 沒有長高(自然高度最大值 ${after.tallest} ≤ 標準列高 ${std};字沒換寬)` : ''
    record('I15', `字型晚到|① 畫好之後才載入的字型換上:三區等高且 = 自然高度最大值(${after.rows} 列;最高 ${Math.round(after.tallest * 100) / 100}、標準列高 ${std})`,
      !instrument && after.bad.length === 0, instrument ? `儀器失效:${instrument}` : after.bad.slice(0, 4).join(';'))
    if (!instrument) {
      const fullByFont = s3.full - s2.full; const doneByFont = s3.done - s2.done
      record('I15', `字型晚到|② 每次有字型載完重量一次(放行後全量重量 ${fullByFont} 次、loadingdone ${doneByFont} 次)`, doneByFont >= 1 && fullByFont === doneByFont)
      record('I15', `字型晚到|③ 畫好後閒置 30 影格不重量(實得 ${s1.passes - s0.passes} 次)`, s1.passes === s0.passes)
      // ⑤ 卸載時移除:同一張表重新掛載(__tblSet 換 key)→ 聽者仍 1 支;換成單區的表(不量三區、不聽字型)→ 0 支
      const liveNow = s3.live
      await page.evaluate((c) => window.__tblSet(c), FCFG); await settleAfterInteraction(page)
      const liveRemount = (await stats())?.live
      await page.evaluate((c) => window.__tblSet(c), { ...FCFG, pinLeft: [], actions: 0 }); await settleAfterInteraction(page)
      const liveSingle = (await stats())?.live
      record('I15', `字型晚到|⑤ 卸載時移除聽者(畫好 ${liveNow} 支 → 重新掛載 ${liveRemount} 支 → 換成單區的表 ${liveSingle} 支)`, liveNow === 1 && liveRemount === 1 && liveSingle === 0)
    }
    // ── ④ 字型一開始就在 vs 完全沒有測試字:掛載到畫好的重量次數相同 ──
    await loadStory(fontUrl('&dtfontfirst=1'), ready)
    await settleAfterInteraction(page); await settleAfterInteraction(page)
    const first = await stats()
    const firstTall = (await measureSharedInvariant()).tallest
    await loadStory(fontUrl(), ready)
    await settleAfterInteraction(page); await settleAfterInteraction(page)
    const none = await stats()
    const std4 = await stdHeight()
    const instrument4 = !first || !none ? '頁面沒有計數器'
      : first.firstLoaded !== 0 ? `測試字不是在表格掛上前就載完(載完時已重量 ${first.firstLoaded} 趟)`
      : first.doneAfterMount !== 0 ? `表格掛上之後還有 ${first.doneAfterMount} 次 loadingdone(字型不是一開始就在)`
      : !(firstTall > std4 + 0.5) ? `測試字一開始就在時 c_fnel 沒有長高(${firstTall} ≤ ${std4};字沒套上)` : ''
    record('I15', `字型晚到|④ 字型一開始就在時不多量(掛載到畫好:字型在 ${first?.passes} 趟 / 沒有測試字 ${none?.passes} 趟)`,
      !instrument4 && first.passes === none.passes, instrument4 ? `儀器失效:${instrument4}` : '')
  }
  await page.setViewportSize(prevViewport)
  // 原始碼:字型那條只聽 loadingdone(加在觀察者同一個 effect、cleanup 移除),不另聽 fonts.ready、不輪詢。
  // 加與移除住共用的 lib/font-load.ts `onFontsLoaded`(BL-1292),兩個檔一起看
  const src = readFileSync(join(ROOT, 'packages/design-system/src/components/DataTable/data-table.tsx'), 'utf8')
  const fontLoadSrc = readFileSync(join(ROOT, 'packages/design-system/src/lib/font-load.ts'), 'utf8')
  const fontHolds = (t, lib = fontLoadSrc) => {
    const signal = maskComments(lib, { kind: 'ts' })
    // 只看程式、不看註解(註解會寫「修前只聽 fonts.ready」這種沿革)
    // 三區觀察者那一段(BL-1343 起跟列容器同進退,寫成 callback 交給 WhileMounted)= 依賴 [rowsMayGrow, multiRegion, syncSharedRowHeights] 的那一個;單盒結構(BL-011 B)觀察者帶 entries 只認寬變,不綁觀察者寫法、只取 effect 範圍
    const effect = (maskComments(t, { kind: 'tsx' }).match(/React\.useCallback\(\(\) => \{\n\s*if \(!rowsMayGrow \|\| !multiRegion\) return[\s\S]*?\}, \[rowsMayGrow, multiRegion, syncSharedRowHeights\]\)/)?.[0] ?? '')
    return /const stopFonts = onFontsLoaded\(/.test(effect) && /return \(\) => \{ stopFonts\(\);/.test(effect)
      && /fonts\?\.addEventListener\('loadingdone', callback\)/.test(signal) && /return \(\) => fonts\?\.removeEventListener\('loadingdone', callback\)/.test(signal)
      && ![effect, signal].some((text) => /fonts\??\.ready|requestAnimationFrame|setInterval|setTimeout/.test(text))
  }
  record('I15', '字型晚到|原始碼:三區觀察者那個 effect 聽 loadingdone、cleanup 移除;不另聽 fonts.ready、不輪詢', fontHolds(src))
  for (const [name, broken, brokenLib = fontLoadSrc] of [
    ['拿掉 cleanup 的停止', src.replace('return () => { stopFonts(); watch.disconnect()', 'return () => { watch.disconnect()')],
    ['共用那一支不移除', src, fontLoadSrc.replace("return () => fonts?.removeEventListener('loadingdone', callback)", 'return () => {}')],
    ['共用那一支改回只聽 fonts.ready', src, fontLoadSrc.replace("fonts?.addEventListener('loadingdone', callback)", 'void fonts?.ready.then(callback)')],
    // 註解記號在字串裡、違規在後面(BL-817 同族):以前從 'image/*' 剝到 effect 裡下一個註解結尾,多聽的那一條看不到
    ['字串裡有註解記號、後面另聽 fonts.ready', src.replace('const stopFonts = onFontsLoaded(', "const accept = 'image/*'; void document.fonts?.ready.then(syncSharedRowHeights); /* 說明 */ const stopFonts = onFontsLoaded(")],
    ['改成每幀輪詢', src.replace('const stopFonts = onFontsLoaded(', 'const poll = () => { syncSharedRowHeights(); requestAnimationFrame(poll) }; const stopFonts = onFontsLoaded(')],
  ]) record('I15', `字型晚到|原始碼對照組|${name}後規則式必須不成立`, (broken !== src || brokenLib !== fontLoadSrc) && !fontHolds(broken, brokenLib), broken === src && brokenLib === fontLoadSrc ? '改壞的替換沒有命中(對照組空轉)' : '')
  console.log('\n--- I15 字型晚到(BL-513)---')
  console.log([...passes, ...failures].filter((l) => l.includes(' I15 | 字型晚到')).join('\n'))
}

/* ── I16:缺陷 S 的寬度觀測點 —— 它必須真的跟著「內容盒」走 ──────────────────────────
 * 垂直捲軸出現時 center body 的 border-box 一點都沒變(捲軸從內部吃掉空間),所以觀察 body 本身的
 * ResizeObserver 一次都不會響(2026-09-03 實測 fire 0 次)。補償因此只剩「React 重繪後量一次」,
 * 圖片載入撐高列 / 字體 swap / 動畫結束這些不經 React 的變化會讓它停在過期值。
 *
 * 解法是放一個 `width:100%` 的哨兵 —— 它的 border-box **就是** clientWidth,所以捲軸一出現它就變。
 * 這條閘驗的是那個等式本身,不是「有沒有加那個 class」。
 *
 * **不依賴真捲軸**:Playwright headless 預設帶 `--hide-scrollbars`(啟動處已拿掉),等真垂直捲軸出現才驗
 * 在沒有垂直溢出的表上也會變成空轉。改成注入一條 20px 的透明右邊框 —— `clientWidth` 不含 border,所以它
 * 造出的是與捲軸**同型**的內容盒縮減(這也是本檔 I11b / I12 既有的模擬手法)。
 *
 * **驗的是結果,不是 CSS 前提**(2026-09-05 稽核 2-19):第一版只在同一個同步 task 裡「注入 → 量 → 還原 → 量」,
 * 哨兵寬 === clientWidth 這種 `width:100%` 的 CSS 事實在有沒有 `ro.observe(sentinel)` 時都成立,RO 回呼根本
 * 沒機會在兩次量測之間跑 —— 把整條機制拿掉也全綠。現在注入後**等到 RO → 重量 → 重繪收斂**,斷言 header
 * 內層 wrapper 的 `minWidth`(= centerColsWidth + vScrollbarSpacer)不經任何 React 事件(列數不變)就恰好長
 * 20px,還原後回到原值;補償停在過期值就紅。
 */
await loadStory(`${BASE}/iframe.html?id=design-system-components-datatable-展示--pinned-columns&viewMode=story`, '[data-datatable-hscroll]')
const SIM_V_BORDER = 20
const sentinelReport = await page.evaluate(async (simPx) => {
  // rAF 在被隱藏/節流的頁籤裡不會觸發,所以跟計時器賽跑:哪個先到算哪個。
  // (只用 rAF 會在隱藏頁籤裡永遠掛住;只用計時器則在可見頁籤裡可能量在重繪之前。)
  const frames = () => new Promise((r) => {
    let done = false
    const fin = () => { if (!done) { done = true; r() } }
    requestAnimationFrame(() => requestAnimationFrame(fin))
    setTimeout(fin, 120)
  })
  // 等「header 內層 minWidth 連續兩次相同」—— RO 回呼 → setState → 重繪不是同步的,固定延遲會量在中途。
  const settle = async (read) => {
    let last = null, stable = 0
    for (let i = 0; i < 40 && stable < 2; i++) {
      await frames(); await new Promise((r) => setTimeout(r, 30)) // 固定等待:輪詢間隔,等的是連續兩次相同
      const cur = read(); stable = cur === last ? stable + 1 : 0; last = cur
    }
  }
  const out = []
  for (const b of document.querySelectorAll('[data-datatable-hscroll]')) {
    const sen = b.querySelector(':scope > [role="presentation"]')
    if (!sen) { out.push({ hasSentinel: false }); continue }
    // 2026-12-13 BL-011 第 2 步:補償改成表頭右邊的讓位條([data-datatable-header-vscroll-strip],寬 = 直捲軸讓位寬,
    // 讓位寬 0 時不畫);「header 內層 minWidth」不再含讓位。量讓位條的寬,同一個性質:不經 React 事件(列數不變)就跟上。
    const tableEl = b.closest('[role="table"], [role="grid"]')
    const headInner = tableEl?.querySelector('[data-datatable-header-panel="center"]')
    const headMin = () => (headInner ? tableEl.querySelector('[data-datatable-header-vscroll-strip]')?.offsetWidth ?? 0 : null)
    const rows = () => b.querySelectorAll('[role="row"]').length
    const senW = () => +sen.getBoundingClientRect().width.toFixed(2)
    const natural = { sen: senW(), client: b.clientWidth, h: sen.getBoundingClientRect().height, headMin: headMin(), rows: rows() }
    // 單盒結構(2026-12-14,照 AG Grid 37.0.0 `.ag-grid-viewport{scrollbar-width:none}`):表頭在捲動盒裡、盒子的原生捲軸藏起來,直 / 橫都由代理當手把。
    // 量「盒子自己畫出來的捲軸厚度」(offsetWidth − clientWidth − 左右邊框;本檔啟動時拿掉 --hide-scrollbars,傳統捲軸 15px)= 0
    // → 缺陷 S 的刺激(捲軸從捲動盒內容盒吃空間)在這個結構不存在;下面「讓位條跟上」那兩條改印不適用。
    const inBox = !!headInner && b.contains(headInner)
    const cs = getComputedStyle(b)
    const nativeBar = inBox ? { v: b.offsetWidth - b.clientWidth - parseFloat(cs.borderLeftWidth) - parseFloat(cs.borderRightWidth), h: b.offsetHeight - b.clientHeight - parseFloat(cs.borderTopWidth) - parseFloat(cs.borderBottomWidth), vOverflow: b.scrollHeight - b.clientHeight > 1, hOverflow: b.scrollWidth - b.clientWidth > 1 } : null
    // 造出與「垂直捲軸出現」同型的內容盒縮減
    const prev = b.style.borderRight
    b.style.borderRight = `${simPx}px solid transparent`
    void b.offsetWidth
    // 同步那一刻:CSS 事實(哨兵寬跟著 clientWidth)
    const shrunk = { sen: senW(), client: b.clientWidth }
    // 等 RO → 重量 → 重繪收斂:結果(header 內層 minWidth 跟上)
    await settle(headMin)
    const settled = { headMin: headMin(), rows: rows() }
    b.style.borderRight = prev
    void b.offsetWidth
    const restored = { sen: senW(), client: b.clientWidth }
    await settle(headMin)
    restored.headMin = headMin()
    out.push({ hasSentinel: true, ariaHidden: sen.getAttribute('aria-hidden') !== null, hasHeader: headInner != null, natural, shrunk, settled, restored, nativeBar })
  }
  return out
}, SIM_V_BORDER)

record('I16', `真的量到 center body(否則下面的斷言是空轉)`, sentinelReport.length > 0, `量到 ${sentinelReport.length} 個`)
sentinelReport.forEach((r, i) => {
  record('I16', `表 ${i + 1}:寬度哨兵存在、0 高、不進無障礙樹`, r.hasSentinel && r.natural?.h === 0 && r.ariaHidden,
    JSON.stringify({ hasSentinel: r.hasSentinel, h: r.natural?.h, ariaHidden: r.ariaHidden }))
  if (!r.hasSentinel) return
  record('I16', `表 ${i + 1}:哨兵寬 === 內容盒寬(自然狀態)`, Math.abs(r.natural.sen - r.natural.client) <= 0.5,
    `sentinel ${r.natural.sen} vs clientWidth ${r.natural.client}`)
  record('I16', `表 ${i + 1}:內容盒縮 ${SIM_V_BORDER}px 時哨兵跟著縮(= 捲軸出現時 RO 會響)`,
    Math.abs(r.shrunk.sen - r.shrunk.client) <= 0.5 && Math.abs(r.natural.sen - r.shrunk.sen - SIM_V_BORDER) <= 0.5,
    `${r.natural.sen} → ${r.shrunk.sen}(clientWidth ${r.natural.client} → ${r.shrunk.client})`)
  record('I16', `表 ${i + 1}:還原後回到原值(哨兵不會卡住)`, Math.abs(r.restored.sen - r.natural.sen) <= 0.5,
    `${r.shrunk.sen} → ${r.restored.sen}(原 ${r.natural.sen})`)
  if (r.nativeBar) {
    record('I16', `表 ${i + 1}:單盒結構 捲動盒不畫原生捲軸(傳統捲軸環境下厚度 0;缺陷 S 的刺激不存在)`, (r.nativeBar.vOverflow || r.nativeBar.hOverflow) && Math.abs(r.nativeBar.v) <= 0.5 && Math.abs(r.nativeBar.h) <= 0.5,
      `盒子自己的直 / 橫捲軸厚度 ${r.nativeBar.v} / ${r.nativeBar.h}(直向溢出 ${r.nativeBar.vOverflow}、橫向溢出 ${r.nativeBar.hOverflow};兩向都沒溢出 = 量不到,判紅)`)
    console.log(`⏭  I16 表 ${i + 1} — 單盒結構:沒有表頭讓位條(直向代理在盒外、寬 = 捲軸厚度探針),「讓位條不經 React 事件就跟上」不適用`)
    return
  }
  // 缺陷 S 的結果本身:補償要不經 React 事件就跟上(列數不變 = 沒有任何 React 狀態變化推動重量)。
  record('I16', `表 ${i + 1}:內容盒縮 ${SIM_V_BORDER}px 後表頭讓位條不經 React 事件就長 ${SIM_V_BORDER}(缺陷 S 結果)`,
    r.hasHeader && Math.abs(r.settled.headMin - r.natural.headMin - SIM_V_BORDER) <= 0.5 && r.settled.rows === r.natural.rows,
    `表頭讓位條 ${r.natural.headMin} → ${r.settled.headMin}(應 +${SIM_V_BORDER});列數 ${r.natural.rows} → ${r.settled.rows}(沒跟上 = RO 沒響、補償停在過期值)`)
  record('I16', `表 ${i + 1}:還原後表頭讓位條回到原值`,
    r.hasHeader && Math.abs(r.restored.headMin - r.natural.headMin) <= 0.5,
    `${r.settled.headMin} → ${r.restored.headMin}(原 ${r.natural.headMin})`)
})

/* ── I17:捲軸帶與釘選欄滾輪(2026-09-05)────────────────────────────────────────
 * 兩個都是實測抓到、而且都是「看起來有做、其實沒作用」的那一類:
 *   (a) 水平捲軸是表身下方一整條原生捲動元素,跨過釘選區;掛進會捲動的盒子裡,一捲就跟著跑掉。
 *   (b) 釘選欄是 `overflow:hidden`,滾輪事件在它身上什麼都不會發生 → 使用者把游標放在
 *       SKU / 名稱 / ⋮ 上滾輪,表格完全不動。轉發到 center body。
 * 滾輪那半(I17c/d)不依賴真捲軸;**捲軸那半(I17a/b/e)需要 classic 捲軸環境** —— Playwright headless 預設
 * `--hide-scrollbars` 會讓 gutter 恆 0,先前這裡只印一行 ⏭ 靜默跳過,CI 從沒真的斷言過
 * (2026-09-05 稽核 2-17 / 3-03)。啟動處已拿掉該參數,CI 一定走得到;gutter = 0 只剩本機 overlay 捲軸機器。
 * 2026-09-27(M37):gutter = 0 那三條原本 `record(…, true)` 記成**通過**(「沒驗」被算進 ✓ All N pass)—— 改記進獨立的
 * 「未驗」帳本(不進通過數、不進失敗數,結尾單獨印);而在必需瀏覽器的 lane(GOVERNANCE_BROWSER_REQUIRED=1,CI)量到 gutter 0
 * 就是儀器壞了(--hide-scrollbars 又回來了之類),以 INSTRUMENT-FAIL 紅。
 * 順帶守捲軸寬(I17e):Chromium 走瀏覽器原生寬(`scrollbar-width: auto`、佔位 ≥ 15px);改成 `thin`(10px)這裡就紅。
 */
await loadStory(`${BASE}/iframe.html?id=design-system-components-datatable-展示--pinned-columns&viewMode=story`, '[data-datatable-panel="left"]')
const scrollUxReport = await page.evaluate(async () => {
  // 2026-12-13 BL-011 第 2 步:水平捲軸改成表身下方一整條原生代理捲動元素([data-datatable-hscroll-proxy]),
  // I17a/b/e 量的就是它:在表身捲動盒下緣、寬 = 表身寬 − 直捲軸寬(跨過釘選區不分段)、捲動後不飄、
  // 捲軸在 Chromium 走原生且佔位 ≥ 15px。滾輪那半:直向在釘選欄上是瀏覽器原生捲動(三區同一個捲動盒),
  // 合成事件不會觸發原生捲動,改由下方 Node 端以真滑鼠滾輪量(I17c);Shift+滾輪橫向仍是元件的 wheel 監聽,合成事件量得到(I17d)。
  const nextFrames = async (n) => { for (let i = 0; i < n; i++) await new Promise((r) => requestAnimationFrame(r)) }
  const out = []
  for (const cb of document.querySelectorAll('[data-datatable-hscroll]')) {
    const wrap = cb.parentElement
    const left = cb.querySelector('[data-datatable-panel="left"]')
    const right = cb.querySelector('[data-datatable-panel="right"]')
    const proxy = wrap.querySelector(':scope > [data-datatable-hscroll-proxy]')
    const overlay = !!proxy?.hasAttribute('data-overlay')
    const gutter = proxy && !overlay ? proxy.offsetHeight - proxy.clientHeight : 0
    const scrollbarWidth = proxy ? getComputedStyle(proxy).scrollbarWidth : null
    // 單盒結構(2026-12-14):盒子原生捲軸藏起來,直捲軸是盒外的直向代理(傳統捲軸時寬 = 厚度);橫向代理寬 = 表身寬 − 它
    const vProxy = wrap.querySelector('[data-datatable-vscroll-proxy]:not([data-overlay])')
    const vGutter = (cb.offsetWidth - cb.clientWidth) || (vProxy ? vProxy.offsetWidth : 0)
    const cbr = cb.getBoundingClientRect()
    const pr = proxy ? proxy.getBoundingClientRect() : null
    const geom = pr ? { topGap: +(pr.top - cbr.bottom).toFixed(2), leftGap: +(pr.left - cbr.left).toFixed(2), width: +pr.width.toFixed(2), expect: +(cbr.width - vGutter).toFixed(2) } : null
    cb.scrollTop = 0; cb.dispatchEvent(new Event('scroll')); await nextFrames(3)
    const before = proxy ? [+proxy.getBoundingClientRect().top.toFixed(2)] : []
    cb.scrollTop = 200; cb.dispatchEvent(new Event('scroll')); await nextFrames(4)
    const after = proxy ? [+proxy.getBoundingClientRect().top.toFixed(2)] : []
    cb.scrollTop = 0; cb.dispatchEvent(new Event('scroll')); await nextFrames(3)
    const canScrollY = cb.scrollHeight > cb.clientHeight
    const canScrollX = cb.scrollWidth > cb.clientWidth
    let wheelShift = null
    // 照 AG 37 的結構(2026-12-14):表頭與釘選 lane 都在捲動盒裡,Shift+滾輪由瀏覽器原生處理、沒有轉發程式 —— 合成事件量不到,改由下方 Node 端真滑鼠量(I17d)
    const inBox = !!cb.querySelector('[data-datatable-header-panel]')
    if (left && canScrollX && !inBox) {
      cb.scrollLeft = 0; cb.scrollTop = 0
      left.dispatchEvent(new WheelEvent('wheel', { deltaY: 120, deltaX: 0, shiftKey: true, bubbles: true, cancelable: true }))
      await nextFrames(4)
      wheelShift = { x: cb.scrollLeft, y: cb.scrollTop }
      cb.scrollLeft = 0; cb.scrollTop = 0; cb.dispatchEvent(new Event('scroll'))
    }
    const box = (p) => { if (!p) return null; const r = p.getBoundingClientRect(); const l = Math.max(r.left, cbr.left), rr = Math.min(r.right, cbr.left + cb.clientWidth); return rr - l > 4 ? { x: Math.round((l + rr) / 2), y: Math.round(cbr.top + Math.min(cb.clientHeight, 200) / 2) } : null }
    out.push({
      gutter, scrollbarWidth, troughs: proxy ? 1 : 0, overlay, geom,
      aligned: !!geom && (overlay ? Math.abs(geom.topGap + proxy.offsetHeight) <= 0.5 : Math.abs(geom.topGap) <= 0.5) && Math.abs(geom.leftGap) <= 0.5 && Math.abs(geom.width - geom.expect) <= 0.5,
      stable: JSON.stringify(before) === JSON.stringify(after),
      canScrollY, canScrollX, wheelShift, inBox, leftPt: box(left), rightPt: box(right),
    })
  }
  return out
})
// I17c:真滑鼠滾輪停在釘選欄上往下捲 180px,整表(同一個捲動盒)跟著捲 —— 三區同盒,原生捲動
for (const [i, r] of scrollUxReport.entries()) {
  if (!r.canScrollY) continue
  for (const side of ['left', 'right']) {
    // 表可能在視窗外(第二張表):先捲進視窗再取點(真滑鼠只打得到畫面上的東西)
    const pt = await page.evaluate(([k, sd]) => {
      const cb = document.querySelectorAll('[data-datatable-hscroll]')[k]; cb.scrollTop = 0
      cb.scrollIntoView({ block: 'center' })
      const p = cb.querySelector(`[data-datatable-panel="${sd}"]`); if (!p) return null
      const cbr = cb.getBoundingClientRect(); const pr = p.getBoundingClientRect()
      const l = Math.max(pr.left, cbr.left), rr = Math.min(pr.right, cbr.left + cb.clientWidth)
      return rr - l > 4 ? { x: Math.round((l + rr) / 2), y: Math.round(cbr.top + Math.min(cb.clientHeight, 200) / 2) } : null
    }, [i, side])
    if (!pt) { r[side === 'left' ? 'wheelDelta' : 'wheelRight'] = side === 'left' ? 'no-point' : null; continue }
    await page.mouse.move(pt.x, pt.y)
    await page.mouse.wheel(0, 180)
    let y = 0
    for (let t = 0; t < 30; t++) { await page.waitForTimeout(50); const ny = await page.evaluate((k) => document.querySelectorAll('[data-datatable-hscroll]')[k].scrollTop, i); if (ny === y && ny > 0) break; y = ny } // 固定等待:輪詢間隔,等的是捲動位置不再變
    r[side === 'left' ? 'wheelDelta' : 'wheelRight'] = Math.round(y)
    await page.evaluate((k) => { const cb = document.querySelectorAll('[data-datatable-hscroll]')[k]; cb.scrollTop = 0 }, i)
  }
}
// I17d(照 AG 37 的結構):同一個 Shift+滾輪手勢(真滑鼠),指標在左釘選欄與在中間區,捲動盒的位移必須相同 = 與 center 原生同義
//(平台把 Shift+滾輪轉成橫向與否由瀏覽器 / 作業系統決定,兩處同一條原生路徑;兩處都沒動 = 儀器失效)
// macOS 上 CDP 送的 Shift+滾輪瀏覽器不轉成橫向(轉換在作業系統那一層),表又沒有直向溢出時兩處都不動 ——
// 這時改送瀏覽器原生的橫向滾輪(deltaX,= 會轉換的平台上 Shift+滾輪變成的那個事件),仍比「兩處同一個結果」。
for (const [i, r] of scrollUxReport.entries()) {
  if (!r.inBox || !r.canScrollX) continue
  for (const gesture of ['shift', 'deltaX']) {
  const got = { gesture }
  for (const side of ['left', 'center']) {
    const pt = await page.evaluate(([k, sd]) => {
      const cb = document.querySelectorAll('[data-datatable-hscroll]')[k]; cb.scrollTop = 0; cb.scrollLeft = 0
      cb.scrollIntoView({ block: 'center' })
      const cbr = cb.getBoundingClientRect()
      const y = Math.round(cbr.top + Math.min(cb.clientHeight, 200) / 2)
      if (sd === 'center') {
        const l = cb.querySelector('[data-datatable-panel="left"]')?.getBoundingClientRect().right ?? cbr.left
        const rr = cb.querySelector('[data-datatable-panel="right"]')?.getBoundingClientRect().left ?? cbr.left + cb.clientWidth
        return rr - l > 8 ? { x: Math.round((l + rr) / 2), y } : null
      }
      const p = cb.querySelector('[data-datatable-panel="left"]'); if (!p) return null
      const pr = p.getBoundingClientRect(); return pr.width > 4 ? { x: Math.round(pr.left + pr.width / 2), y } : null
    }, [i, side])
    if (!pt) { got[side] = null; continue }
    await page.mouse.move(pt.x, pt.y)
    if (gesture === 'shift') { await page.keyboard.down('Shift'); await page.mouse.wheel(0, 120); await page.keyboard.up('Shift') } else await page.mouse.wheel(120, 0)
    let last = ''
    for (let t = 0; t < 30; t++) { await page.waitForTimeout(50); const v = await page.evaluate((k) => { const cb = document.querySelectorAll('[data-datatable-hscroll]')[k]; return `${Math.round(cb.scrollLeft)},${Math.round(cb.scrollTop)}` }, i); if (v === last && v !== '0,0') break; last = v } // 固定等待:輪詢間隔,等的是捲動位置不再變
    const [x, y] = last.split(',').map(Number); got[side] = { x, y }
    await page.evaluate((k) => { const cb = document.querySelectorAll('[data-datatable-hscroll]')[k]; cb.scrollTop = 0; cb.scrollLeft = 0 }, i)
  }
  r.shiftNative = got
  if (!got.center || got.center.x !== 0 || got.center.y !== 0) break
  }
}
record('I17', `真的量到 center body(否則下面的斷言是空轉)`, scrollUxReport.length > 0, `量到 ${scrollUxReport.length} 張表`)
scrollUxReport.forEach((r, i) => {
  if (r.gutter > 0) {
    record('I17a', `表 ${i + 1}:水平捲軸是表身下方一整條(緊貼捲動盒下緣、寬 = 表身寬 − 直捲軸寬,gutter ${r.gutter}px)`, r.troughs > 0 && r.aligned,
      `代理 ${r.troughs} 條,幾何 ${JSON.stringify(r.geom)}(分段 / 掛錯層會差一個釘選寬或 gutter 的高度)`)
    record('I17b', `表 ${i + 1}:捲動後水平捲軸不飄`, r.stable, '掛在會捲動的盒子裡就會跟著跑掉')
    // 寬照瀏覽器預設(只有 Firefox 用 thin),正本 = data-table.css;這裡跑在 Chromium,故驗 auto。
    // 改成 thin 又撤回的經過 → governance/planning/2026-09-06-focus-and-drag-remediation.md「AD27」。
    record('I17e', `表 ${i + 1}:水平捲軸(代理)在 Chromium 走原生寬(scrollbar-width:auto、佔位 ≥ 15px)`,
      r.scrollbarWidth === 'auto' && r.gutter >= 15,
      `computed scrollbar-width=${r.scrollbarWidth},gutter ${r.gutter}px(原生 Aura 15px;thin 會是 10)`)
  } else if (isBrowserRequired()) {
    // 必需瀏覽器的 lane(CI):啟動已拿掉 --hide-scrollbars,Linux headless 一定畫 classic 捲軸(Aura 15px)。量到 gutter 0
    // = 儀器壞了(參數又回來了 / 量錯盒子),不是「這半不適用」—— 紅,不得記成未驗(M37:沒觀察到 ≠ 沒發生)。
    record('I17a', `表 ${i + 1}:必需瀏覽器的 lane 量到 gutter 0`, false, 'INSTRUMENT-FAIL 這個 lane 一定畫得出 classic 捲軸,gutter 0 代表儀器壞了(--hide-scrollbars 回來了?)—— 水平捲軸的位置、捲動後不飄、佔位三條都沒量到')
  } else {
    // 本機 overlay 捲軸機器(macOS)才會走到這裡:捲軸不佔版面、代理捲軸不畫出來,這三條**沒驗**。記進獨立的未驗帳本 ——
    // 不是通過(2026-09-27 之前記 true,把「沒驗」算進 ✓ All N pass),也不是失敗(環境結構上量不到,不是產品裁決)。
    const reason = `本環境捲軸不佔版面(gutter 0),代理捲軸不畫出來;請在 classic 捲軸環境(CI 的瀏覽器 job)補驗`
    recordUnverified('I17a', `表 ${i + 1}:水平捲軸是表身下方一整條`, reason)
    recordUnverified('I17b', `表 ${i + 1}:捲動後水平捲軸不飄`, reason)
    recordUnverified('I17e', `表 ${i + 1}:水平捲軸(代理)在 Chromium 走原生寬(scrollbar-width:auto、佔位 ≥ 15px)`, reason)
  }
  if (r.canScrollY) {
    record('I17c', `表 ${i + 1}:左釘選欄滾輪轉發到 center`, r.wheelDelta === 180,
      `wheel(0,180) 之後 center scrollTop = ${r.wheelDelta}(0 = 釘選欄吃不到滾輪)`)
    if (r.wheelRight !== null) {
      record('I17c', `表 ${i + 1}:右釘選欄滾輪轉發到 center`, r.wheelRight === 180,
        `wheel(0,180) 之後 center scrollTop = ${r.wheelRight}`)
    }
  } else {
    console.log(`⏭  I17c 表 ${i + 1} — center 沒有垂直溢出,滾輪本來就該冒泡給頁面,不適用`)
  }
  if (r.shiftNative) {
    const { left: L, center: C, gesture } = r.shiftNative
    const instrument = !L || !C ? '取不到釘選欄 / 中間區的點' : (C.x === 0 && C.y === 0) ? '中間區的 Shift+滾輪與橫向滾輪都沒動(手勢沒送進去)' : ''
    record('I17d', `表 ${i + 1}:釘選欄 Shift+滾輪 = 與中間區同一個原生結果(照 AG 37 的結構,三區同一個捲動盒)`,
      !instrument && L.x === C.x && L.y === C.y, instrument ? `儀器失效:${instrument}` : `${gesture === 'shift' ? 'Shift+滾輪' : '本平台 Shift+滾輪不轉橫向,改送原生橫向滾輪'}:左釘選欄 ${L.x} / ${L.y};中間區 ${C.x} / ${C.y}(scrollLeft / scrollTop)`)
  }
  if (r.wheelShift) {
    record('I17d', `表 ${i + 1}:釘選欄 Shift+滾輪 = 橫向(與 center 原生、v33 gridBodyCtrl.ts#L394-L411 同義)`,
      r.wheelShift.x === 120 && r.wheelShift.y === 0,
      `shift+wheel(0,120) 之後 center scrollLeft = ${r.wheelShift.x} / scrollTop = ${r.wheelShift.y}(應 120 / 0)`)
  }
})

/* ── I18 / I19:次要區導回 center、程式化同步不回彈(2026-09-05 稽核補閘)────────────────
 * 缺陷 C(次要區被瀏覽器捲動要導回 center)與缺陷 γ(程式化寫入不得回推 center)先前都只有
 * 手動 Chrome 實測 —— 把 onSecondaryScroll 或 writtenRef 整段拿掉,所有既有閘照樣全綠。
 * 這裡量 scrollLeft / scrollTop 的數值,不看屬性。頁籤隱藏時瀏覽器不派發 scroll 事件,所以每次寫入後
 * 手動 dispatch,並等兩幀讓 React 的 onScroll 跑完。
 */
const syncReport = await page.evaluate(async () => {
  // 等事件鏈跑完(scroll → React 更新 → 重畫):用影格不用毫秒,機器慢時影格也跟著慢,不會提早讀
  const settle = async () => { for (let i = 0; i < 12; i++) await new Promise((r) => requestAnimationFrame(r)) }
  /**
   * 寫一個捲動位置,然後等瀏覽器把整條事件鏈跑完。
   *
   * **絕不對「下游」元素補送 scroll 事件**(2026-09-05 兩次 CI 紅燈的真正原因,job 101317387250 /
   * 101320337631 皆 `I19b center 382 應 392`):
   * 寫 center 之後,元件會把值寫進 header,瀏覽器**自己**會為 header 送一顆 scroll,
   * 防回彈紀錄在那一顆就被正確吞掉並清除。此時若閘再對 header 補送第二顆,它找不到紀錄,
   * 就會把 header 被夾過的值推回 center —— 那是閘自己製造出來的失敗,現實中不存在
   * (真實瀏覽器一次寫入只會有一顆事件)。
   * 補送只保留給「連被寫入的那個元素自己都沒收到事件」的環境(隱藏頁籤不派發 scroll),
   * 而且只補在被寫入的那個元素上。
   */
  const write = async (el, axis, value) => {
    let saw = false
    const mark = () => { saw = true }
    el.addEventListener('scroll', mark)
    const before = axis === 'x' ? el.scrollLeft : el.scrollTop
    if (axis === 'x') el.scrollLeft = value
    else el.scrollTop = value
    const after = axis === 'x' ? el.scrollLeft : el.scrollTop
    await settle()
    if (!saw && after !== before) el.dispatchEvent(new Event('scroll'))
    el.removeEventListener('scroll', mark)
    await settle()
  }
  const out = []
  for (const cb of document.querySelectorAll('[data-datatable-hscroll]')) {
    const wrap = cb.parentElement
    const left = wrap.querySelector(':scope > [data-datatable-panel="left"]')
    const right = wrap.querySelector(':scope > [data-datatable-panel="right"]')
    const header = cb.closest('[role="table"]')?.querySelector('[data-datatable-header-panel="center"]')
    const r = { canX: cb.scrollWidth > cb.clientWidth, canY: cb.scrollHeight > cb.clientHeight }
    // 單盒結構(2026-12-14,照 AG Grid 37.0.0):表頭在捲動盒裡黏頂,不是自己的捲動盒 —— 缺陷 C / γ(兩個捲動盒互相導回、回彈)結構上不存在。
    // 改量這個結構要保證的事:表頭中間區自己捲不動(可捲範圍 0、寫 scrollLeft 不動),盒子捲到 200 / 最右時表頭第一欄與表身第一欄左緣重合。
    if (header && cb.contains(header)) {
      const firstBodyCell = () => cb.querySelector('[data-datatable-rows] [data-datatable-panel="center"] [role="row"] :is([role="cell"], [role="gridcell"])')
      const firstHeadCell = () => header.querySelector('[role="columnheader"]')
      const gap = () => { const h = firstHeadCell(); const b = firstBodyCell(); return h && b ? Math.abs(h.getBoundingClientRect().left - b.getBoundingClientRect().left) : null }
      header.scrollLeft = 200
      r.inBox = { overflowX: getComputedStyle(header).overflowX, headerAfterWrite: header.scrollLeft }
      if (r.canX) {
        await write(cb, 'x', 200); r.inBox.at200 = { center: cb.scrollLeft, gap: gap() }
        const max = cb.scrollWidth - cb.clientWidth
        await write(cb, 'x', max); r.inBox.atMax = { center: cb.scrollLeft, max, gap: gap() }
        await write(cb, 'x', 0)
      }
      out.push(r)
      continue
    }
    if (r.canX && header) {
      await write(cb, 'x', 0)
      // 這一顆是「使用者捲 header」——header 才是被寫入的元素,補送(若需要)也只補在它身上。
      await write(header, 'x', 200)
      r.headerRedirect = { center: cb.scrollLeft, header: header.scrollLeft }
      const max = cb.scrollWidth - cb.clientWidth
      // 寫完 center 就結束:header 的事件由元件寫入時瀏覽器自己送,閘不得再補一顆(見 write 註解)。
      await write(cb, 'x', max)
      r.noBounce = { max, center: cb.scrollLeft, header: header.scrollLeft }
      // 從 header 那一邊推到底(使用者指標停在表頭上捲):header 寫到它自己的最大值 → 元件把 center 推過去 → 兩邊相等
      await write(cb, 'x', 0)
      await write(header, 'x', header.scrollWidth - header.clientWidth)
      r.fromHeader = { center: cb.scrollLeft, header: header.scrollLeft, max }
      // 把 header 的可捲範圍縮小 40px(縮它的內容盒,不碰 body,才不會被補償邏輯抵消):
      // center 捲到 max → header 被夾在 max−40 → 那一筆事件值 = 被夾後的值 → 必須被認出並吞掉,center 不得被推回
      const inner = header.firstElementChild
      const prevMin = inner.style.minWidth
      inner.style.minWidth = `${inner.getBoundingClientRect().width - 40}px`
      await write(cb, 'x', 0)
      await write(cb, 'x', max)
      r.mismatch = { center: cb.scrollLeft, expected: max, header: header.scrollLeft,
        headerRange: header.scrollWidth - header.clientWidth }
      inner.style.minWidth = prevMin
      await write(cb, 'x', 0)
      // I19c 保險(2026-10-13,待辦總帳 Q2a):header 的可捲範圍**比 center 大** 40px(不論多出來的是凸出的把手、取整還是量錯)。
      // center 到底被夾住、位置沒變就不發 scroll 事件 —— 修前 header 停在 center 到不了的地方。元件必須當場把 header 拉回 center。
      inner.style.minWidth = `${inner.getBoundingClientRect().width + 40}px`
      await write(cb, 'x', max)
      await write(header, 'x', header.scrollWidth - header.clientWidth)
      r.headerWider = { center: cb.scrollLeft, header: header.scrollLeft, max, headerRange: header.scrollWidth - header.clientWidth }
      inner.style.minWidth = prevMin
      await write(cb, 'x', 0)
    }
    if (r.canY && left) {
      await write(cb, 'y', 0)
      // 使用者捲左釘選欄 → 元件導回 center → center 的事件由瀏覽器自己送,右側跟著校準;閘不補送。
      await write(left, 'y', 300)
      r.leftRedirect = { center: cb.scrollTop, left: left.scrollTop, right: right ? right.scrollTop : null }
      await write(cb, 'y', 0)
    }
    out.push(r)
  }
  return out
})
record('I18', `真的量到 center body(否則下面的斷言是空轉)`, syncReport.length > 0, `量到 ${syncReport.length} 張表`)
syncReport.forEach((r, i) => {
  if (r.inBox) {
    record('I18a', `表 ${i + 1}:表頭在捲動盒裡(單盒結構)—— 表頭中間區不是捲動盒(overflow-x visible / clip、寫 200 後 scrollLeft 仍 0)`,
      ['visible', 'clip'].includes(r.inBox.overflowX) && r.inBox.headerAfterWrite === 0, `表頭 overflow-x ${r.inBox.overflowX}、寫 200 後 scrollLeft ${r.inBox.headerAfterWrite}`)
    if (r.inBox.at200) {
      record('I19a', `表 ${i + 1}:盒子捲到 200 / 最右,表頭第一欄與表身第一欄左緣重合(±0.5)`,
        r.inBox.at200.center === 200 && r.inBox.atMax.center === r.inBox.atMax.max && r.inBox.at200.gap != null && r.inBox.at200.gap <= 0.5 && r.inBox.atMax.gap != null && r.inBox.atMax.gap <= 0.5,
        `200:盒子 ${r.inBox.at200.center} 錯開 ${r.inBox.at200.gap};最右 ${r.inBox.atMax.max}:盒子 ${r.inBox.atMax.center} 錯開 ${r.inBox.atMax.gap}`)
    } else console.log(`⏭  I19a 表 ${i + 1} — 沒有水平溢出,不適用`)
    console.log(`⏭  I18b/I19b/I19c 表 ${i + 1} — 單盒結構:表頭與釘選 lane 都不是捲動盒,沒有「導回 / 回彈」這條路徑(兩個捲動盒結構才有)`)
    return
  }
  if (r.headerRedirect) {
    record('I18a', `表 ${i + 1}:header 被捲動 200 → 導回 center(缺陷 C)`,
      r.headerRedirect.center === 200 && r.headerRedirect.header === 200,
      `center ${r.headerRedirect.center} / header ${r.headerRedirect.header}(應 200 / 200)`)
    record('I19a', `表 ${i + 1}:center 捲到最右不回彈,header 跟上`,
      r.noBounce.center === r.noBounce.max && r.noBounce.header === r.noBounce.max,
      `max ${r.noBounce.max}:center ${r.noBounce.center} / header ${r.noBounce.header}`)
    record('I19b', `表 ${i + 1}:header 可捲範圍被縮小時,被夾過的那一筆被吞掉、center 不被推回(缺陷 γ)`,
      r.mismatch.center === r.mismatch.expected,
      `center ${r.mismatch.center}(應停在 ${r.mismatch.expected};header 被夾在 ${r.mismatch.header},其可捲範圍 ${r.mismatch.headerRange})`)
    // 2026-10-13(待辦總帳 Q2a):原本 header 落後 / 超前也算通過 —— 只看「center 沒被推回」。補上 header = center:
    // header 可捲範圍被縮小時,header 停在它自己的最大值(能跟多遠跟多遠);自然狀態下從 header 那一邊推到底,兩邊相等。
    record('I19b', `表 ${i + 1}:header 可捲範圍被縮小時,header 跟到它自己的最大值(不落後更多)`,
      r.mismatch.header === r.mismatch.headerRange,
      `header ${r.mismatch.header}(其可捲範圍 ${r.mismatch.headerRange})`)
    record('I19b', `表 ${i + 1}:從 header 那一邊推到底 → header = center = 最大值`,
      r.fromHeader.center === r.fromHeader.max && r.fromHeader.header === r.fromHeader.center,
      `center ${r.fromHeader.center} / header ${r.fromHeader.header}(max ${r.fromHeader.max})`)
    record('I19c', `表 ${i + 1}:header 可捲範圍比 center 大 40px、center 已到底被夾住 → header 當場被拉回 center(保險)`,
      r.headerWider.headerRange > r.headerWider.max && r.headerWider.center === r.headerWider.max && r.headerWider.header === r.headerWider.center,
      `center ${r.headerWider.center} / header ${r.headerWider.header}(center max ${r.headerWider.max},header 可捲 ${r.headerWider.headerRange})`)
  } else {
    console.log(`⏭  I18a/I19 表 ${i + 1} — center 沒有水平溢出,不適用`)
  }
  if (r.leftRedirect) {
    record('I18b', `表 ${i + 1}:左釘選欄被捲動 300 → 導回 center 並校準右側(缺陷 C)`,
      r.leftRedirect.center === 300 && (r.leftRedirect.right === null || r.leftRedirect.right === 300),
      `center ${r.leftRedirect.center} / right ${r.leftRedirect.right}(應 300 / 300)`)
  } else {
    console.log(`⏭  I18b 表 ${i + 1} — center 沒有垂直溢出,不適用`)
  }
})

/* ── I20–I26:2026-09-05 對抗式稽核補閘(缺陷 E / A / N / L / T + 一-04 / 一-05)────────────
 * 共同背景:這七條「已修」的修正本身都在 invariant 層,但**沒有任何一條有 runtime 閘**——把修正整段
 * revert,既有 I1–I19 全綠(稽核 verdict:unverified-or-vacuous-test)。以下每條都量 rect / computed
 * style 的數值(M32:pixel-quantified ≠ attribute existence),並各帶「真的量到目標」守衛防空轉。
 * 共用工具:`--neutral-hover` 等 token 的期望值不寫死,改用同一 scope 內的 probe 元素解析出 rgb 再比。
 */
const I20_PLUS_STORY = (name) => `${BASE}/iframe.html?id=design-system-components-datatable-展示--${name}&viewMode=story`
const rectMid = (r) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 })

/* ── I20:釘選欄 header 的 hover ⌄ / 排序箭頭**不得**改變面板寬與 center 欄位版面(缺陷 E)──
 * 根 invariant:釘選面板寬是「Σ 該區解析欄寬」算出來的常數(data-table.tsx `panelWidth`,對照 AG Grid
 * v33.3.2 `pinnedColumnService.ts#L166-L190` `setupHeaderPinnedWidth` 由 `leftWidth`/`rightWidth` 寫常數:
 * https://raw.githubusercontent.com/ag-grid/ag-grid/v33.3.2/packages/ag-grid-community/src/pinnedColumns/pinnedColumnService.ts),
 * header 內容的固有寬(含 hover 才出現的 ⌄、排序後才出現的箭頭)不得參與版面。修前是「量 header 面板
 * offsetWidth → 灌給 body」,hover 一下 center 每欄就重排。這裡真的 hover、真的排序,前後逐欄比 rect。
 * 守衛:⌄ 必須真的顯出來(rect 寬 > 0)、排序箭頭 svg 必須真的出現,否則量到的只是靜止狀態(= I11c 已有)。
 */
const snapPinnedRegion = (sideArg) => {
  const hp = document.querySelector(`[data-datatable-header-panel="${sideArg}"]`)
  if (!hp) return null
  const root = hp.closest('[role="table"]')
  const bp = root.querySelector(`[data-datatable-panel="${sideArg}"]`)
  const chp = root.querySelector('[data-datatable-header-panel="center"]')
  const cbp = root.querySelector('[data-datatable-panel="center"]')
  const rects = (els) => els.map((e) => { const r = e.getBoundingClientRect(); return [+r.left.toFixed(2), +r.width.toFixed(2)] })
  const row = [...cbp.querySelectorAll('[role="row"]')].find((r) => r.querySelector(':is([role="cell"], [role="gridcell"])'))
  const firstHead = hp.querySelector('[role="columnheader"]')
  const menuBtn = firstHead?.querySelector('[aria-label$="欄位選單"]')
  const sortIcon = firstHead?.querySelector('[role="button"] svg')
  const hr = firstHead?.getBoundingClientRect()
  const sortZone = firstHead?.querySelector('[role="button"]')?.getBoundingClientRect()
  return {
    panelHeaderW: +hp.getBoundingClientRect().width.toFixed(2),
    panelBodyW: +bp.getBoundingClientRect().width.toFixed(2),
    centerHeadLeft: +chp.getBoundingClientRect().left.toFixed(2),
    heads: rects([...chp.querySelectorAll('[role="columnheader"]')]),
    cells: rects(row ? [...row.querySelectorAll(':is([role="cell"], [role="gridcell"])')] : []),
    firstHead: hr ? { left: hr.left, top: hr.top, width: hr.width, height: hr.height } : null,
    sortZone: sortZone ? { left: sortZone.left, top: sortZone.top, width: sortZone.width, height: sortZone.height } : null,
    menuW: menuBtn ? +menuBtn.getBoundingClientRect().width.toFixed(2) : 0,
    sortIconW: sortIcon ? +sortIcon.getBoundingClientRect().width.toFixed(2) : 0,
    ariaSort: firstHead?.getAttribute('aria-sort') ?? null,
  }
}
const worstDelta = (a, b) => {
  if (a.length !== b.length) return Infinity
  let worst = 0
  for (let i = 0; i < a.length; i++) worst = Math.max(worst, Math.abs(a[i][0] - b[i][0]), Math.abs(a[i][1] - b[i][1]))
  return worst
}
const assertPinnedHeaderStable = async (storyName, side, label) => {
  await loadStory(I20_PLUS_STORY(storyName), `[data-datatable-header-panel="${side}"]`)
  // 先把游標停到表格外,確保 baseline 是「沒有 hover」的靜止狀態
  await page.mouse.move(5, 5)
  await untilSettled(page) // 等游標移出後 hover 態(⌄ 顯示)退掉
  const base = await page.evaluate(snapPinnedRegion, side)
  if (!base || !base.firstHead) {
    record('I20', `${label}:${side} 釘選 header 存在`, false, 'header panel / columnheader 找不到(I20 真測路徑未進入)')
    return
  }
  record('I20', `${label}:真的量到 center 多欄(否則下面的斷言是空轉)`, base.heads.length >= 2 && base.cells.length >= 2, `heads ${base.heads.length} / cells ${base.cells.length}`)
  // (1) hover 第一個釘選 columnheader → ⌄ 顯出來 → 面板寬與 center 每欄 rect 必須一個像素都不動
  const m = rectMid(base.firstHead)
  await page.mouse.move(m.x, m.y)
  await untilSettled(page) // 等 hover 後 ⌄ 顯示的轉場
  const hovered = await page.evaluate(snapPinnedRegion, side)
  record('I20', `${label}:hover 後 ⌄ 真的顯示出來(否則沒測到 hover 元素)`, hovered.menuW > 0, `⌄ rect 寬 ${hovered.menuW}(0 = 沒顯示 / 選擇器沒命中)`)
  record('I20', `${label}:hover ⌄ 時 ${side} header 面板寬不變`, Math.abs(hovered.panelHeaderW - base.panelHeaderW) <= 0.5, `${base.panelHeaderW} → ${hovered.panelHeaderW}`)
  record('I20', `${label}:hover ⌄ 時 ${side} body 面板寬不變`, Math.abs(hovered.panelBodyW - base.panelBodyW) <= 0.5, `${base.panelBodyW} → ${hovered.panelBodyW}`)
  record('I20', `${label}:hover ⌄ 時 center 每欄 header / cell 的 left 與 width 全部不動`,
    worstDelta(base.heads, hovered.heads) <= 0.5 && worstDelta(base.cells, hovered.cells) <= 0.5 && Math.abs(base.centerHeadLeft - hovered.centerHeadLeft) <= 0.5,
    `worst head Δ ${worstDelta(base.heads, hovered.heads).toFixed(2)} / cell Δ ${worstDelta(base.cells, hovered.cells).toFixed(2)} / center 左緣 Δ ${Math.abs(base.centerHeadLeft - hovered.centerHeadLeft).toFixed(2)}(>0.5 = header 固有寬又參與版面)`)
  // (2) 點排序區 → 排序箭頭出現(header 內容又多一個 icon)→ 版面仍不得動
  if (base.sortZone) {
    const s = rectMid(base.sortZone)
    await page.mouse.click(s.x, s.y)
    await untilSettled(page) // 等排序後列重排與排序箭頭畫出
    const sorted = await page.evaluate(snapPinnedRegion, side)
    record('I20', `${label}:排序箭頭真的畫出來(否則沒測到排序態)`, sorted.sortIconW > 0 && sorted.ariaSort !== 'none', `箭頭 svg 寬 ${sorted.sortIconW} / aria-sort=${sorted.ariaSort}`)
    record('I20', `${label}:排序後 ${side} header / body 面板寬不變`,
      Math.abs(sorted.panelHeaderW - base.panelHeaderW) <= 0.5 && Math.abs(sorted.panelBodyW - base.panelBodyW) <= 0.5,
      `header ${base.panelHeaderW} → ${sorted.panelHeaderW} / body ${base.panelBodyW} → ${sorted.panelBodyW}`)
    record('I20', `${label}:排序後 center 每欄 header 的 left 與 width 全部不動`,
      worstDelta(base.heads, sorted.heads) <= 0.5 && Math.abs(base.centerHeadLeft - sorted.centerHeadLeft) <= 0.5,
      `worst head Δ ${worstDelta(base.heads, sorted.heads).toFixed(2)}(列會重排所以不比 cell 的內容,但欄位 rect 仍由 header 決定)`)
    // 不還原排序:2026-11-11 起表頭排序是兩態(升冪 ↔ 降冪),再點也回不到「沒排序」(修前這裡點兩下走完三態);
    // 本函式之後沒有同一則 story 的量測 —— 下一次呼叫由 loadStory 重新開 story,排序狀態從頭開始。
  } else {
    record('I20', `${label}:第一個釘選欄可排序(否則排序那半沒測到)`, false, 'sort zone 找不到')
  }
  await page.mouse.move(5, 5)
}
// 左釘選:`pinned-columns`(第一張表,SKU 釘左 + rowActions);右釘選:`row-drag-interactive`(Updated 釘右)
await assertPinnedHeaderStable('pinned-columns', 'left', '欄位釘選')
await assertPinnedHeaderStable('row-drag-interactive', 'right', '列拖曳重排')

/* ── I21:rowActions 佔位格 —— header 佔位與 body 操作格必須同寬同左緣(缺陷 A)──
 * 根 invariant:操作格不走「欄寬只算一次」(spec 六之二不變條件 (9) 的唯一例外),header 與 body 的右區各自用 CSS flex 排,右區的參與者
 * 集合與 flex 因子必須兩邊一致(header 佔位 `flex-1` = body 操作格 `flex-1`,data-table.tsx `renderHeaderRow`
 * / `renderBodyRows`),剩餘空間才會分到同一格。AG Grid v33 沒有佔位格(操作欄是有寬度的 column),
 * 這是 DS 自己的殘留(data-table-known-defects.spec.md 缺陷 A)。I11c 遇到「右區 0 個 columnheader」會直接 continue,
 * 所以佔位格從來沒被比過 —— 把 header 的 `flex-1` 拿掉,CI 照樣全綠。
 * 目前全 repo 沒有「pinnedRightColumns + rowActions」同時成立的 story;先對 `pinned-columns`(右區只有
 * rowActions)量佔位格本身;有欄位的右區組合待該 story 補上後再把它加進下面的 story 清單即可。
 */
const measureActionsPlaceholder = () => {
  const hp = document.querySelector('[data-datatable-header-panel="right"]')
  if (!hp) return null
  const root = hp.closest('[role="table"]')
  const bp = root.querySelector('[data-datatable-panel="right"]')
  // header 佔位 = 右 header 列裡唯一 `aria-hidden` 的 invisible div(裡面渲染一份假 actions)
  const placeholder = [...hp.querySelectorAll('div[aria-hidden="true"]')].find((d) => d.children.length > 0) ?? hp.querySelector('div[aria-hidden="true"]')
  const row = [...bp.querySelectorAll('[role="row"]')].find((r) => r.querySelector(':is([role="cell"], [role="gridcell"])'))
  const cells = row ? [...row.querySelectorAll(':is([role="cell"], [role="gridcell"])')] : []
  const actionsCell = cells[cells.length - 1] ?? null
  const r = (el) => { const b = el.getBoundingClientRect(); return { left: +b.left.toFixed(2), width: +b.width.toFixed(2) } }
  return {
    placeholder: placeholder ? { ...r(placeholder), children: placeholder.children.length } : null,
    actionsCell: actionsCell ? r(actionsCell) : null,
    headerPanelW: +hp.getBoundingClientRect().width.toFixed(2),
    bodyPanelW: +bp.getBoundingClientRect().width.toFixed(2),
  }
}
await loadStory(I20_PLUS_STORY('pinned-columns'), '[data-datatable-header-panel="right"]')
const placeholderReport = await page.evaluate(measureActionsPlaceholder)
if (!placeholderReport || !placeholderReport.placeholder || !placeholderReport.actionsCell) {
  record('I21', 'rowActions 的 header 佔位與 body 操作格都存在', false, `placeholder ${JSON.stringify(placeholderReport?.placeholder)} / cell ${JSON.stringify(placeholderReport?.actionsCell)}(I21 真測路徑未進入)`)
} else {
  const p = placeholderReport
  record('I21', '佔位格真的渲染了假 actions 而且有寬(否則下面的比較是空轉)', p.placeholder.children > 0 && p.placeholder.width > 0, `children ${p.placeholder.children} / width ${p.placeholder.width}`)
  record('I21', 'header 佔位格與 body 操作格同寬', Math.abs(p.placeholder.width - p.actionsCell.width) <= 0.5, `header ${p.placeholder.width} vs body ${p.actionsCell.width}(>0.5 = 兩邊 flex 因子分家,剩餘空間分給不同的格)`)
  record('I21', 'header 佔位格與 body 操作格左緣重合', Math.abs(p.placeholder.left - p.actionsCell.left) <= 0.5, `header ${p.placeholder.left} vs body ${p.actionsCell.left}`)
  record('I21', 'hasRowActions 時右 header 面板(量測來源)與右 body 面板同寬', Math.abs(p.headerPanelW - p.bodyPanelW) <= 0.5, `header ${p.headerPanelW} vs body ${p.bodyPanelW}`)
}

/* ── I22:中段總寬只有一個住所 —— header 內層與 body 內層的 minWidth 讀同一個數字(缺陷 N)──
 * 根 invariant:決定 header / body 水平捲動範圍的中段 wrapper `minWidth` 只能有一份計算(`centerColsWidth`),
 * header 那份只多加 `vScrollbarSpacer`(垂直捲軸 gutter)。AG Grid v33.3.2 的單一來源是**資料欄位**
 * `visibleCols.bodyWidth`(visibleColsService.ts#L53),由 header / body **各自的** `CenterWidthFeature`
 * 實例讀取(centerWidthFeature.ts#L33-L57,header 端 addSpacer=true:
 * https://raw.githubusercontent.com/ag-grid/ag-grid/v33.3.2/packages/ag-grid-community/src/gridBodyComp/centerWidthFeature.ts)
 * —— 兩個實例、一個資料欄位,與這裡「兩個 wrapper、一個 `centerColsWidth`」同構。
 * I11 只比 scrollWidth − clientWidth(整體捲動範圍),`renderBodyRows` 內若再長出第二份公式而且在 spacer = 0 時
 * (捲軸不佔版面的機器、或沒有垂直捲軸的表;CI 自 2026-10-13 起是 15px classic 捲軸,不在此列)數值巧合相同,I11 不會紅;這裡直接讀兩個 wrapper 的 computed `min-width`,並在水平溢出的 story 上
 * 驗它就是 Σ 欄寬(溢出時 Σ resolved = Σ base,column-widths.ts:36-37)。
 */
const measureCenterMinWidth = () => {
  const out = []
  for (const hp of document.querySelectorAll('[data-datatable-header-panel="center"]')) {
    const root = hp.closest('[role="table"]')
    const bp = root?.querySelector('[data-datatable-panel="center"]')
    if (!bp) continue
    // 照 AG 37 的 lane 結構(2026-12-14):中間區的寬寫在每列的中間 lane 上(= centerColsWidth + 直捲軸寬,同表頭中間面板),
    // 兩邊都含直捲軸寬,spacer = 直向代理捲軸的厚度(overlay 捲軸 = 0)
    const inB = !!bp.closest('[data-datatable-rows]')
    const vP = inB ? root.querySelector('[data-datatable-vscroll-proxy]:not([data-overlay])') : null
    const hInner = inB ? hp : hp.firstElementChild
    const bInner = inB ? bp : [...bp.children].find((c) => c.getAttribute('role') !== 'presentation' && c.style.minWidth)
    if (!hInner || !bInner) { out.push({ missing: true }); continue }
    const spacer = inB ? (vP ? vP.offsetWidth : 0) : bp.offsetWidth - bp.clientWidth // 垂直捲軸 gutter(overlay 捲軸 = 0;CI 自 2026-10-13 起是 15px classic 捲軸)
    const heads = [...hp.querySelectorAll('[role="columnheader"]')]
    const sumHeads = heads.reduce((a, h) => a + h.getBoundingClientRect().width, 0)
    out.push({
      headMin: parseFloat(getComputedStyle(hInner).minWidth) || 0,
      // 照 AG 37 的 lane 結構:lane 的寬含直捲軸寬,扣掉後才是中間欄寬總和(同兩個面板結構的 body 內層)
      bodyMin: (parseFloat(getComputedStyle(bInner).minWidth) || 0) - (inB ? spacer : 0),
      headInnerW: +hInner.getBoundingClientRect().width.toFixed(2),
      bodyInnerW: +(bInner.getBoundingClientRect().width - (inB ? spacer : 0)).toFixed(2),
      spacer,
      sumHeads: +sumHeads.toFixed(2),
      overflow: inB ? (() => { const sc = bp.closest('[data-datatable-hscroll]'); return sc.scrollWidth > sc.clientWidth })() : bp.scrollWidth > bp.clientWidth,
      columns: heads.length,
    })
  }
  return out
}
for (const [storyName, label] of [['virtual-scroll', '大量資料'], ['pinned-columns', '欄位釘選']]) {
  await loadStory(I20_PLUS_STORY(storyName), '[data-datatable-panel="center"]')
  const minWidthReport = await page.evaluate(measureCenterMinWidth)
  record('I22', `${label}:真的量到 center wrapper(否則下面的斷言是空轉)`, minWidthReport.length > 0 && minWidthReport.every((r) => !r.missing), `量到 ${minWidthReport.length} 張表`)
  minWidthReport.forEach((r, i) => {
    if (r.missing) return
    record('I22', `${label} 表 ${i + 1}:body 內層 minWidth 有值且量到多欄`, r.bodyMin > 0 && r.columns >= 2, `minWidth ${r.bodyMin} / ${r.columns} 欄`)
    record('I22', `${label} 表 ${i + 1}:header 內層 minWidth − 垂直捲軸 spacer === body 內層 minWidth(同一個 centerColsWidth)`,
      Math.abs(r.headMin - r.spacer - r.bodyMin) <= 0.5, `header ${r.headMin} − spacer ${r.spacer} vs body ${r.bodyMin}(≠ = 中段總寬有第二份計算)`)
    record('I22', `${label} 表 ${i + 1}:兩個內層 wrapper 的實際寬也只差 spacer`,
      Math.abs(r.headInnerW - r.spacer - r.bodyInnerW) <= 0.5, `header ${r.headInnerW} − ${r.spacer} vs body ${r.bodyInnerW}`)
    if (r.overflow) {
      record('I22', `${label} 表 ${i + 1}:水平溢出時 body 內層 minWidth === Σ 欄寬(minWidth 真的在管捲動範圍)`,
        Math.abs(r.bodyMin - r.sumHeads) <= 0.5, `minWidth ${r.bodyMin} vs Σ header 寬 ${r.sumHeads}`)
    }
  })
}

/* ── I23:「自動調整寬度」必須量到內容真正需要的寬(缺陷 L)──
 * 根 invariant:auto-fit 量的是 header 與 cell 內容在**不受目前欄寬限制**的排版脈絡下的 max-content 寬
 * (data-table.tsx `measureNaturalWidth`:clone 進離畫面 dummy、`width:max-content`),對照 AG Grid v33.3.2
 * `autoWidthCalculator.ts#L95-L99`(`cloneNode(true)` + `style.width = ''`)、#L31-L36(header 一併量,
 * `skipHeaderOnAutoSize` 預設 false):
 * https://raw.githubusercontent.com/ag-grid/ag-grid/v33.3.2/packages/ag-grid-community/src/rendering/autoWidthCalculator.ts
 * 修前量的是已被裁字的元素(scrollWidth 只回「現在的寬」)、只量 firstElementChild、不量 header ——
 * 這條路徑在一天內修了三次(fa2541ed → 7a8a2c3a → b38bb5d3),每次都是手動抓到,沒有任何閘。
 * 這裡真的打開欄位選單、點「自動調整寬度」,然後:
 *   (a) 該欄每個 cell 與 header 內任何 `text-overflow: ellipsis` 載體都沒有被截斷
 *       (判準直接用元件那一支:hooks/use-truncated.ts `isCut`,打包進頁面,這裡不另抄一份)—— 前提守衛:調整前至少一格是真的被截斷;
 *   (b) 新欄寬與內容右緣之間的餘裕落在 [0, AUTO_FIT_BUFFER + 6](+6 = view×naked 載體 1px 透明框 + 取整):上限擋「把 hover ⌄ / 開著的選單也算進去」
 *       (7a8a2c3a 那類 +24px),下限擋「還是被裁」;
 *   (c) 新欄寬 ≤ center body 可視寬 + buffer(b38bb5d3 的 pre-wrap 上限);
 *   (d) 再按一次結果相同(選單開著時量與關著時量同值)。
 * 只有 `column-resize` story 開了 enableColumnResize(選單項只在 resize 模式渲染);它沒有 wrap 欄與樹狀欄,
 * 也沒有「標題比所有 cell 長」的欄,這三個路徑待對應 story 補上後把 (a)–(d) 套過去即可。
 */
const AUTO_FIT_BUFFER_EXPECTED = 8 // data-table.tsx `AUTO_FIT_BUFFER`
/** 元件判「字有沒有被截」的那一支(hooks/use-truncated.ts `isCut`)→ 頁面上的 `window.__dsIsCut`;沒有畫 React,所以不必換嚴格模式 */
const isCutBundle = async (mutate) => {
  const code = await bundleDsHarness({ root: REPO_ROOT, harness: "import { isCut } from './hooks/use-truncated'; window.__dsIsCut = isCut", harnessName: 'is-cut.ts', mutate, ownsReactMode: true }); mutate?.assertApplied()
  return code
}
const measureAutoFitColumn = (colId) => {
  const root = document.querySelector('[data-datatable-header-panel="center"]')?.closest('[role="table"]')
  if (!root) return null
  const head = root.querySelector(`[role="columnheader"][data-column-id="${colId}"]`)
  const cells = [...root.querySelectorAll(`:is([role="cell"], [role="gridcell"])[data-column-id="${colId}"]`)]
  if (!head || cells.length === 0) return null
  const centerBody = root.querySelector('[data-datatable-panel="center"]')
  const truncatedIn = (el) => [...el.querySelectorAll('*')].some((e) => getComputedStyle(e).textOverflow === 'ellipsis' && window.__dsIsCut(e))
  // 內容右緣:走文字節點的 Range(不被 overflow 裁切),取最右的那一個
  const textRight = (el) => {
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
    let right = -Infinity
    let n
    while ((n = w.nextNode())) {
      if (!n.textContent.trim()) continue
      const r = document.createRange(); r.selectNodeContents(n)
      const b = r.getBoundingClientRect()
      if (b.width > 0) right = Math.max(right, b.right)
    }
    return right
  }
  const padR = parseFloat(getComputedStyle(cells[0]).paddingRight) || 0
  const all = [head, ...cells]
  const occupied = Math.max(...all.map((el) => textRight(el) - el.getBoundingClientRect().left + padR))
  const widths = all.map((el) => +el.getBoundingClientRect().width.toFixed(2))
  return {
    headW: widths[0],
    worstCellVsHead: Math.max(...widths.slice(1).map((w) => Math.abs(w - widths[0]))),
    truncatedCells: cells.filter(truncatedIn).length,
    headTruncated: truncatedIn(head),
    occupied: +occupied.toFixed(2),
    // 2026-12-13 BL-011 第 2 步:中間面板不再是捲動盒;可視寬 = 表身捲動盒內容寬 − 左右釘選面板寬
    centerClientW: (() => { const sc = root.querySelector('[data-datatable-hscroll]'); if (!sc) return centerBody?.clientWidth ?? null; const w = (side) => sc.querySelector(`[data-datatable-panel="${side}"]`)?.offsetWidth ?? 0; return sc.clientWidth - w('left') - w('right') })(),
    headLabel: (head.textContent || '').trim(),
  }
}
const runAutoFit = async (colId, headLabel) => {
  const headSel = `[data-datatable-header-panel="center"] [role="columnheader"][data-column-id="${colId}"]`
  await page.locator(headSel).first().hover()
  await untilSettled(page) // 等 hover 後 ⌄ 欄位選單鈕顯示的轉場
  await page.locator(`${headSel} [aria-label="${headLabel} 欄位選單"]`).first().click()
  const item = page.getByRole('menuitem', { name: '自動調整寬度' })
  await item.waitFor({ state: 'visible', timeout: 3000 })
  await item.click()
  await untilSettled(page) // 等「自動調整寬度」後欄寬重算與選單關閉的轉場
  await page.mouse.move(5, 5)
}
const IS_CUT = await isCutBundle()
// 差不到 1px:兩個整數一樣,畫面上已經有「…」。表格範例的品名差很多,只比整數也抓得到,所以另外搭一格;弄壞 = 元件那一支只比整數。
for (const [who, code, sees] of [
  ['字只超出 0.4px(整數一樣)也算被截斷', IS_CUT, true],
  ['對照組|判準改回只比整數 → 看不出來', await isCutBundle(mutantFor(REPO_ROOT, 'hooks/use-truncated.ts', (text) => replaceOnce(text, /(el\.scrollWidth > el\.clientWidth) \|\| \(!el\.childElementCount && textOverflows\(el\)\)/, '$1'))), false],
]) {
  await page.goto('about:blank')
  await page.setContent(`<!doctype html><body style="margin:0;font:16px sans-serif"><div role="table"><div data-datatable-header-panel="center"><div role="columnheader" data-column-id="x">x</div></div>
    <div data-datatable-panel="center"><div role="cell" data-column-id="x"><span style="display:inline-block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">審核通過的品名</span></div></div></div>`)
  await page.addScriptTag({ content: code })
  const at = await page.evaluate(() => {
    const el = document.querySelector('[role="cell"] span'), need = Math.round(el.getBoundingClientRect().width) + 0.2
    el.style.letterSpacing = `${(need - el.getBoundingClientRect().width) / el.textContent.length}px` // 字寬停在「整數 + 0.2」,少 0.4 之後兩邊取整一樣
    const text = el.getBoundingClientRect().width
    el.style.width = `${text - 0.4}px`
    return { text, box: el.getBoundingClientRect().width, scroll: el.scrollWidth, client: el.clientWidth }
  })
  const cut = (await page.evaluate(measureAutoFitColumn, 'x')).truncatedCells
  record('I23', who, at.scroll === at.client && cut === (sees ? 1 : 0), `字 ${at.text.toFixed(2)} / 格 ${at.box.toFixed(2)}(整數 ${at.scroll} / ${at.client})→ 截斷 ${cut} 格`)
}
await loadStory(I20_PLUS_STORY('column-resize'), '[role="columnheader"][data-column-id="name"]')
await page.addScriptTag({ content: IS_CUT })
const AUTO_FIT_COL = 'name' // ColumnResize 第一張表:Product 欄 meta.width 280,長品名被截斷
const beforeFit = await page.evaluate(measureAutoFitColumn, AUTO_FIT_COL)
if (!beforeFit) {
  record('I23', 'auto-fit 目標欄存在', false, 'column-resize story 找不到 name 欄(I23 真測路徑未進入)')
} else {
  record('I23', '調整前至少一格真的被截斷(否則 auto-fit 沒東西可修,斷言空轉)', beforeFit.truncatedCells >= 1, `截斷 ${beforeFit.truncatedCells} 格 / 欄寬 ${beforeFit.headW}`)
  let afterFit = null
  let againFit = null
  try {
    await runAutoFit(AUTO_FIT_COL, beforeFit.headLabel)
    afterFit = await page.evaluate(measureAutoFitColumn, AUTO_FIT_COL)
    await runAutoFit(AUTO_FIT_COL, beforeFit.headLabel)
    againFit = await page.evaluate(measureAutoFitColumn, AUTO_FIT_COL)
  } catch (error) {
    record('I23', '欄位選單 →「自動調整寬度」真的能點到', false, String(error?.message || error).split('\n')[0])
  }
  if (afterFit && againFit) {
    const slack = afterFit.headW - afterFit.occupied
    record('I23', '按下後欄寬真的變了(否則後面的斷言是空轉)', afterFit.headW > beforeFit.headW + 0.5, `${beforeFit.headW} → ${afterFit.headW}`)
    record('I23', '按下後該欄 header 與每個 cell 仍是同一個整數', afterFit.worstCellVsHead <= 0.01, `worst Δ ${afterFit.worstCellVsHead.toFixed(3)}`)
    record('I23', '(a) 按下後該欄沒有任何 cell 還被截斷', afterFit.truncatedCells === 0, `仍截斷 ${afterFit.truncatedCells} 格(>0 = 量的是「現在的寬」不是「需要的寬」)`)
    record('I23', '(a) 按下後 header 標題沒被截斷(header 也要量,v33 skipHeaderOnAutoSize 預設 false)', !afterFit.headTruncated, `headTruncated=${afterFit.headTruncated}`)
    record('I23', `(b) 新欄寬與內容右緣的餘裕落在 [0, ${AUTO_FIT_BUFFER_EXPECTED} + 6]`, slack >= 0 && slack <= AUTO_FIT_BUFFER_EXPECTED + 6,
      `欄寬 ${afterFit.headW} − 內容佔用 ${afterFit.occupied} = ${slack.toFixed(2)}(<0 = 還在裁;>${AUTO_FIT_BUFFER_EXPECTED + 6} = 把 hover ⌄ / 開著的選單也算進去了)`)
    record('I23', '(c) 新欄寬 ≤ center body 可視寬 + buffer(不會 auto-fit 到比看得見的表還寬)',
      afterFit.centerClientW != null && afterFit.headW <= afterFit.centerClientW + AUTO_FIT_BUFFER_EXPECTED, `${afterFit.headW} vs 可視寬 ${afterFit.centerClientW}`)
    record('I23', '(d) 再按一次結果相同(選單開著量與關著量同值,量測不受 UI 狀態影響)', Math.abs(againFit.headW - afterFit.headW) <= 0.01, `${afterFit.headW} → ${againFit.headW}`)
  }
}

/* ── I24:url 型別的 view↔edit 0-delta(缺陷 T 的漏網型別)──
 * I1–I4 的 harness 把 url 標成 `noInCellField`(「設計上沒有 in-cell 編輯欄位」)—— 那句只對 boolean 成立。
 * url 有 in-cell 編輯欄位:滑過 / 聚焦出現的 Pencil(`aria-label="編輯連結"`,cell-registry.tsx UrlCell)按下去就渲染 `<Input variant="naked">`,
 * wrapper 帶 `data-field-mode="edit"`;spec 第十二段 url 列與 navigate-valued 通用類別第 4 條都要求「edit
 * 觸發後 = 一般 field 行為契約,與其他型別零特例」,所以 (2)(3)(4) 三條不變條件對 url 同樣成立、也同樣可量。
 * 這裡走 Pencil 這個入口(hover cell → click Pencil;點格是開連結、不進編輯,由 data-table-link-cell-invariant L2 量),量的三個 delta 與 I1–I4 同門檻。
 */
await loadStory(I20_PLUS_STORY('inline-edit'), '[role="row"][data-row-index]')
const URL_CELL = { row: 0, col: 9 } // 欄序見 data-table.stories.tsx InlineEdit editableColumns(col 9 = url)
const urlDisplay = await page.evaluate(({ row, col }) => {
  const cell = document.querySelectorAll(`[role="row"][data-row-index="${row}"] :is([role="cell"], [role="gridcell"])`)[col]
  if (!cell) return null
  const r = cell.getBoundingClientRect()
  return { width: r.width, height: r.height, left: r.left, top: r.top }
}, URL_CELL)
if (!urlDisplay) {
  record('I24', 'URL(url) display↔edit cell 寬度一致', false, 'cell not found(I24 真測路徑未進入)')
} else {
  const c = rectMid(urlDisplay)
  await page.mouse.move(c.x, c.y)
  await untilSettled(page) // 等 hover 後 Pencil 鈕顯示的轉場
  let urlEdit = null
  try {
    const pencil = page.locator(`[role="row"][data-row-index="${URL_CELL.row}"] :is([role="cell"], [role="gridcell"])`).nth(URL_CELL.col).locator('[aria-label="編輯連結"]')
    await pencil.click({ timeout: 3000 })
    await untilSettled(page) // 等點 Pencil 後儲存格切進 edit 態
    urlEdit = await page.evaluate(({ row, col }) => {
      const cell = document.querySelectorAll(`[role="row"][data-row-index="${row}"] :is([role="cell"], [role="gridcell"])`)[col]
      const field = cell?.querySelector('[data-field-mode="edit"], textarea')
      if (!field) return null
      const cr = cell.getBoundingClientRect()
      const fr = field.getBoundingClientRect()
      return { cellWidth: cr.width, cellHeight: cr.height, fieldHeight: fr.height }
    }, URL_CELL)
  } catch (error) {
    record('I24', 'URL(url) hover 後 Pencil 真的能點到', false, String(error?.message || error).split('\n')[0])
  }
  await page.keyboard.press('Escape')
  await untilSettled(page) // 等 Escape 退出 edit 態
  await page.mouse.move(5, 5)
  if (!urlEdit) {
    record('I24', 'URL(url) 經 Pencil 進 edit 後 cell 內有 data-field-mode="edit" 的 Field', false, 'no edit field — url 有 in-cell Field(cell-registry UrlCell edit 分支),沒進 = 真的壞了')
  } else {
    const widthDelta = Math.abs(urlDisplay.width - urlEdit.cellWidth)
    const heightDelta = Math.abs(urlDisplay.height - urlEdit.cellHeight)
    const fieldVsCell = Math.abs(urlEdit.cellHeight - urlEdit.fieldHeight)
    record('I24', 'URL(url) display↔edit cell 寬度一致(>1px = fail)', widthDelta <= 1, `display ${urlDisplay.width.toFixed(2)} vs edit ${urlEdit.cellWidth.toFixed(2)}, delta ${widthDelta.toFixed(2)}`)
    record('I24', 'URL(url) display↔edit width 0 delta', widthDelta < 0.5, `delta ${widthDelta.toFixed(2)}`)
    record('I24', 'URL(url) display↔edit height 0 delta', heightDelta < 0.5, `delta ${heightDelta.toFixed(2)}`)
    record('I24', 'URL(url) Field 填滿 cell 高度', fieldVsCell < 1, `cell-field delta ${fieldVsCell.toFixed(2)}`)
  }
}

/* ── I25:巢狀列展開箭頭 = ItemPrefix + ItemInlineActionButton 的幾何(一-04)──
 * 根 invariant:同目的行內圖示按鈕與 prefix 槽必消費 item-anatomy primitive:按鈕盒 = `ICON_SIZE[size]`
 * (tokens/uiSize/icon-size.ts:63-67,md 16)、hover 底色 overlay = `INLINE_ACTION_HOVER_BG_SIZE[size]`(item-anatomy.tsx,md 18)
 * 且置中於按鈕;槽寬 + `mr-2` 必與 `--tree-indent-{size}`(uiSize.css 的 `--tree-indent-sm/md/lg`)同源,子列的箭頭 / 文字
 * 因此每深一層剛好位移一個 indent。修前是手刻 `w-4 h-4 mr-2` 的 button,三個常數與 token 分家。
 * 唯一的像素證據是 2026-08-01 的 curated baseline(早於修正、非 required check)。這裡對 `nested-rows`
 * (md)量按鈕 rect、真 hover 後 overlay 的 rect 與 computed 底色、相鄰兩層的箭頭 / 文字左緣差、以及
 * 葉節點列(空槽)的文字左緣是否仍與同層有箭頭的列對齊。sm / lg 與 rowHeight="hug" 的巢狀 story 尚不存在
 * (render 不吃 args),補上後把 size 對應的期望值(16/16/20、18/18/22、24/24/28)套過去即可。
 */
const CHEVRON_EXPECT_MD = { box: 16, hoverBg: 18 } // ICON_SIZE.md / INLINE_ACTION_HOVER_BG_SIZE.md
await loadStory(I20_PLUS_STORY('nested-rows'), ':is([role="cell"], [role="gridcell"]) button[aria-expanded]')
const nestedGeom = await page.evaluate(() => {
  const root = document.querySelector('[role="table"]')
  const t = root.closest('[data-table-size]') || root
  const probe = document.createElement('div')
  probe.style.cssText = 'position:absolute;visibility:hidden'
  probe.style.width = getComputedStyle(t).getPropertyValue('--tree-indent-md')
  root.appendChild(probe)
  const indentPx = probe.getBoundingClientRect().width
  probe.remove()
  const textLeft = (el) => {
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
    let n
    while ((n = w.nextNode())) {
      if (!n.textContent.trim()) continue
      const r = document.createRange(); r.selectNodeContents(n)
      const b = r.getBoundingClientRect()
      if (b.width > 0) return b.left
    }
    return null
  }
  const cellByText = (needle) => [...root.querySelectorAll(':is([role="cell"], [role="gridcell"])')].find((c) => (c.textContent || '').includes(needle))
  const info = (needle) => {
    const cell = cellByText(needle)
    if (!cell) return null
    const btn = cell.querySelector('button[aria-expanded]')
    const br = btn?.getBoundingClientRect()
    return {
      rowIndex: cell.closest('[data-row-index]')?.getAttribute('data-row-index') ?? null,
      textLeft: textLeft(cell),
      btn: br ? { left: br.left, top: br.top, width: +br.width.toFixed(2), height: +br.height.toFixed(2) } : null,
    }
  }
  return {
    indentPx,
    d0: info('Q1 行銷活動'),      // depth 0,可展開
    d1: info('社群素材設計'),      // depth 1,可展開
    d1leaf: info('KOL 合作協調'),  // depth 1,葉節點(空槽)
    d2leaf: info('Instagram post 設計'), // depth 2,葉節點
  }
})
if (!nestedGeom.d0?.btn || !nestedGeom.d1?.btn || !nestedGeom.d1leaf || !nestedGeom.d2leaf) {
  record('I25', '巢狀列 depth 0 / 1 / 2 都真的渲染出來(否則下面的斷言是空轉)', false, JSON.stringify({ d0: !!nestedGeom.d0?.btn, d1: !!nestedGeom.d1?.btn, d1leaf: !!nestedGeom.d1leaf, d2leaf: !!nestedGeom.d2leaf }))
} else {
  const g = nestedGeom
  record('I25', `--tree-indent-md 解析成 px(${g.indentPx})`, g.indentPx > 0, `probe 量到 ${g.indentPx}`)
  for (const [k, v] of [['depth 0', g.d0.btn], ['depth 1', g.d1.btn]]) {
    record('I25', `${k} 箭頭按鈕盒 = ICON_SIZE.md(${CHEVRON_EXPECT_MD.box}×${CHEVRON_EXPECT_MD.box})`,
      Math.abs(v.width - CHEVRON_EXPECT_MD.box) <= 0.5 && Math.abs(v.height - CHEVRON_EXPECT_MD.box) <= 0.5, `${v.width}×${v.height}`)
  }
  record('I25', 'depth 1 箭頭左緣 − depth 0 箭頭左緣 === --tree-indent-md(每深一層剛好一個 indent)',
    Math.abs((g.d1.btn.left - g.d0.btn.left) - g.indentPx) <= 0.5, `Δ ${(g.d1.btn.left - g.d0.btn.left).toFixed(2)} vs token ${g.indentPx}`)
  record('I25', 'depth 1 文字左緣 − depth 0 文字左緣 === --tree-indent-md', Math.abs((g.d1.textLeft - g.d0.textLeft) - g.indentPx) <= 0.5, `Δ ${(g.d1.textLeft - g.d0.textLeft).toFixed(2)} vs ${g.indentPx}`)
  record('I25', 'depth 2 葉節點文字左緣 − depth 1 文字左緣 === --tree-indent-md(空槽仍鎖寬)', Math.abs((g.d2leaf.textLeft - g.d1.textLeft) - g.indentPx) <= 0.5, `Δ ${(g.d2leaf.textLeft - g.d1.textLeft).toFixed(2)} vs ${g.indentPx}`)
  record('I25', 'depth 1 葉節點(空槽)文字左緣 === depth 1 有箭頭列的文字左緣', Math.abs(g.d1leaf.textLeft - g.d1.textLeft) <= 0.5, `${g.d1leaf.textLeft.toFixed(2)} vs ${g.d1.textLeft.toFixed(2)}`)
  // 箭頭右緣到文字左緣 = mr-2(8)+ 文字載體(view×naked)的 1px 透明框 → 落在 [8, 10],且兩層相同
  const gap0 = g.d0.textLeft - (g.d0.btn.left + g.d0.btn.width)
  const gap1 = g.d1.textLeft - (g.d1.btn.left + g.d1.btn.width)
  record('I25', '箭頭右緣到文字左緣落在 [mr-2, mr-2 + 2](槽寬 = 盒寬,沒有多出來的補償空白)', gap0 >= 8 - 0.5 && gap0 <= 10 + 0.5,
    `gap ${gap0.toFixed(2)}(indent ${g.indentPx} − 盒 ${CHEVRON_EXPECT_MD.box} = ${g.indentPx - CHEVRON_EXPECT_MD.box} 為 mr-2 期望值)`)
  record('I25', 'depth 0 與 depth 1 的箭頭→文字間距相同', Math.abs(gap0 - gap1) <= 0.5, `${gap0.toFixed(2)} vs ${gap1.toFixed(2)}`)
  // 真 hover:overlay span 的 rect 與 computed 底色(不是看 class 有沒有掛)
  const m = rectMid(g.d0.btn)
  await page.mouse.move(m.x, m.y)
  await untilSettled(page) // 等 hover overlay 底色的轉場
  const hov = await page.evaluate(() => {
    const cell = [...document.querySelectorAll(':is([role="cell"], [role="gridcell"])')].find((c) => (c.textContent || '').includes('Q1 行銷活動'))
    const btn = cell?.querySelector('button[aria-expanded]')
    const overlay = btn?.firstElementChild
    if (!btn || !overlay) return null
    const probe = document.createElement('div')
    probe.style.cssText = 'position:absolute;visibility:hidden;background-color:var(--neutral-hover)'
    btn.closest('[role="table"]').appendChild(probe)
    const expected = getComputedStyle(probe).backgroundColor
    probe.remove()
    const b = btn.getBoundingClientRect(); const o = overlay.getBoundingClientRect()
    return {
      w: +o.width.toFixed(2), h: +o.height.toFixed(2),
      centerDx: +((o.left + o.width / 2) - (b.left + b.width / 2)).toFixed(2),
      centerDy: +((o.top + o.height / 2) - (b.top + b.height / 2)).toFixed(2),
      bg: getComputedStyle(overlay).backgroundColor, expected,
    }
  })
  if (!hov) record('I25', 'hover overlay span 存在', false, '按鈕或 overlay 找不到')
  else {
    record('I25', `hover 後 overlay = INLINE_ACTION_HOVER_BG_SIZE.md(${CHEVRON_EXPECT_MD.hoverBg}×${CHEVRON_EXPECT_MD.hoverBg})並置中於按鈕`,
      Math.abs(hov.w - CHEVRON_EXPECT_MD.hoverBg) <= 0.5 && Math.abs(hov.h - CHEVRON_EXPECT_MD.hoverBg) <= 0.5 && Math.abs(hov.centerDx) <= 0.5 && Math.abs(hov.centerDy) <= 0.5,
      `${hov.w}×${hov.h},中心偏移 (${hov.centerDx}, ${hov.centerDy})`)
    record('I25', 'hover 後 overlay 底色 = --neutral-hover(computed 值,非 transparent)', hov.bg === hov.expected && hov.bg !== 'rgba(0, 0, 0, 0)', `got ${hov.bg} / expected ${hov.expected}`)
  }
  await page.mouse.move(5, 5)
}

/* ── I26:整列 hover 底色在指標停到 SVG(圖示)上時不得消失,三區同步(一-05)──
 * 根 invariant:事件委派的 target 守衛必以 `Element` 判定(lucide 圖示是 `SVGElement`,`instanceof
 * HTMLElement` 恆 false → onMouseOut 誤判「離開列」刪掉 data-hovered、onMouseOver 又 early return)。
 * AG Grid v33 走 per-row mouseenter/mouseleave(rowCtrl.ts#L1486-L1522),沒有這個坑;本 DS 三區同步
 * hover 是已記載的模型差異,所以要自己守。spec:整列 hover = neutral-hover(data-table.spec.md「八、Row 狀態」「hover 用 neutral-hover」)。
 * 用 Playwright 真實 `page.mouse.move` 依序停在 (a) center cell 文字 (b) rowActions 的 Pencil svg
 * (c) 左釘選 cell,每步斷言該列在三區都有 data-hovered **而且** computed 背景 === --neutral-hover 的解析值
 * (probe 同 scope 解析,不是看屬性有沒有);移出表格後底色回到透明。
 */
const measureRowHover = (rowIdx) => {
  const root = document.querySelector('[role="table"]')
  const probe = document.createElement('div')
  probe.style.cssText = 'position:absolute;visibility:hidden;background-color:var(--neutral-hover)'
  root.appendChild(probe)
  const expected = getComputedStyle(probe).backgroundColor
  probe.remove()
  // 區數 = 有幾種區(左 / 中 / 右);照 AG 37 的 lane 結構每列各有一組 lane,不能數元素個數
  const regions = new Set([...root.querySelectorAll('[data-datatable-panel]')].map((p) => p.getAttribute('data-datatable-panel'))).size
  const rows = [...root.querySelectorAll(`[data-row-index="${rowIdx}"]`)]
  const bgs = rows.map((r) => getComputedStyle(r).backgroundColor)
  const otherIdx = rowIdx === 0 ? 1 : 0
  const other = [...root.querySelectorAll(`[data-row-index="${otherIdx}"]`)].map((r) => getComputedStyle(r).backgroundColor)
  return {
    regions,
    rowsFound: rows.length,
    hovered: rows.filter((r) => r.hasAttribute('data-hovered')).length,
    allHoverBg: rows.length > 0 && bgs.every((b) => b === expected),
    noneHoverBg: bgs.every((b) => b !== expected),
    otherClean: other.every((b) => b !== expected),
    expected, bgs,
  }
}
const hoverTargetPoint = ({ kind, rowIdx }) => {
  const root = document.querySelector('[role="table"]')
  const el = (() => {
    if (kind === 'center-text') return root.querySelector(`[data-datatable-panel="center"] [data-row-index="${rowIdx}"] :is([role="cell"], [role="gridcell"])`)
    if (kind === 'actions-svg') return root.querySelector(`[data-datatable-panel="right"] [data-row-index="${rowIdx}"] button svg`)
    if (kind === 'left-cell') return root.querySelector(`[data-datatable-panel="left"] [data-row-index="${rowIdx}"] :is([role="cell"], [role="gridcell"])`)
    if (kind === 'chevron-svg') return root.querySelector(`[data-row-index="${rowIdx}"] button[aria-expanded] svg`)
    return null
  })()
  if (!el) return null
  const r = el.getBoundingClientRect()
  const table = root.getBoundingClientRect()
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, tag: el.tagName.toLowerCase(), outside: { x: table.left + 10, y: table.top - 15 } }
}
const HOVER_ROW = 1
for (const [storyName, label, steps] of [
  ['pinned-columns', '欄位釘選', ['center-text', 'actions-svg', 'left-cell']],
  ['nested-rows', '巢狀列', ['center-text', 'chevron-svg']],
]) {
  await loadStory(I20_PLUS_STORY(storyName), `[data-row-index="${HOVER_ROW}"]`)
  await page.mouse.move(5, 5)
  await untilSettled(page) // 等游標移出後列 hover 態退掉
  const idle = await page.evaluate(measureRowHover, HOVER_ROW)
  record('I26', `${label}:真的量到多區 × 該列(否則下面的斷言是空轉)`, idle.regions >= 2 && idle.rowsFound === idle.regions, `regions ${idle.regions} / 該列 DOM ${idle.rowsFound}`)
  record('I26', `${label}:未 hover 時該列底色不是 --neutral-hover`, idle.hovered === 0 && idle.noneHoverBg, `hovered ${idle.hovered} / bgs ${JSON.stringify(idle.bgs)}`)
  let lastPoint = null
  for (const kind of steps) {
    const pt = await page.evaluate(hoverTargetPoint, { kind, rowIdx: HOVER_ROW })
    if (!pt) { record('I26', `${label}:hover 目標 ${kind} 存在`, false, '選擇器找不到'); continue }
    lastPoint = pt
    await page.mouse.move(pt.x, pt.y)
    await untilSettled(page) // 等列 hover 委派(data-hovered)與底色轉場
    const r = await page.evaluate(measureRowHover, HOVER_ROW)
    if (kind.endsWith('-svg')) record('I26', `${label}:${kind} 的目標真的是 <svg>(否則沒測到 SVGElement 路徑)`, pt.tag === 'svg', `tag=${pt.tag}`)
    record('I26', `${label}:指標停在 ${kind} 時該列在 ${r.regions} 區都有 data-hovered`, r.hovered === r.regions, `hovered ${r.hovered} / regions ${r.regions}`)
    record('I26', `${label}:指標停在 ${kind} 時該列 ${r.regions} 區 computed 底色 === --neutral-hover`, r.allHoverBg, `bgs ${JSON.stringify(r.bgs)} / expected ${r.expected}`)
    record('I26', `${label}:指標停在 ${kind} 時其他列沒有 hover 底色`, r.otherClean, '其他列也亮 = 委派範圍錯')
  }
  if (lastPoint) {
    await page.mouse.move(lastPoint.outside.x, lastPoint.outside.y)
    await untilSettled(page) // 等移出表格後 hover 態退掉
    const out = await page.evaluate(measureRowHover, HOVER_ROW)
    record('I26', `${label}:移出表格後該列 data-hovered 歸零且底色回透明`, out.hovered === 0 && out.noneHoverBg, `hovered ${out.hovered} / bgs ${JSON.stringify(out.bgs)}`)
  }
}

}

const secondHalf = async () => {
/* ── I27:頭像串的溢出判斷必須量「被分配到的空間」,不得量自己 ────────────────────
 * 根 invariant:量測結果會回頭改變量測對象時,就形成單向棘輪。原碼把 ResizeObserver 掛在
 * stack 自己(`inline-flex`,寬度 = 目前畫了幾顆圓),於是「少畫一顆 → 量到更窄 → 再少畫一顆」;
 * 而「0 顆 avatar + 一個 +N」正是這條公式的穩定不動點(slots ≤ 1 ⇒ visible = 0,chip 只佔
 * 24px ⇒ 下次量到 24 ⇒ slots 仍 1),空間還回來也永遠回不去 —— 症狀就是「明明還有空間卻只剩
 * 一顆 +N,重整才會好」。
 *
 * 同檔的編輯路徑(Combobox)本來就是量 `[class*="flex-1"][class*="min-w-0"]` 這個被分配到的盒子,
 * 只有顯示路徑量自己 —— 兩條路徑對同一個 cell 寬度得到不同答案,正是 avatar-stack-overflow.ts
 * 檔頭宣稱已經修掉的那個 SSOT 違反,實際上只修了一半。
 *
 * 這條閘分三層:
 *   (a) 原始碼層 —— 量測對象必須來自祖先,且寬度為 0 時不得拿去算(deterministic,會抓到原 bug)。
 *   (b) DOM 層 —— 有空位時不得顯示 +N。
 *   (c) 擠窄再放寬,顆數要回到原本。本 story 每列最多 2 人、擠不出收合,所以從原始碼另打包一頁八個人的。 */
{
  const src = readFileSync(join(ROOT, 'packages/design-system/src/components/PeoplePicker/person-display.tsx'), 'utf8')
  // 必須先剝掉註解 —— 那段註解裡引用了舊寫法(`availablePx: el.clientWidth`)當反面教材,
  // 不剝的話正則會打到註解,變成永遠 FAIL 的假閘。
  // 2026-09-07 C9 修 + 同日再修:
  //   (1) 原本取「第一個 React.useLayoutEffect 起算固定 2600 字元」—— indexOf 抓第一個、
  //       2600 是憑經驗的長度,程式一長視窗就切在半路;
  //   (2) 第一版改用 `ro.observe` 當錨,但**先切窗、後剝註解**,於是被檔案上方那句
  //       「原本 `ro.observe(el)` …」的**註解**騙走錨點,三條斷言一起假紅。
  // 現行:**先剝註解、再找錨點**,而且找不到錨點就當場 FAIL(fail closed)。
  const code = codeLines(src), room = codeLines(readFileSync(join(ROOT, 'packages/design-system/src/lib/hug-room.ts'), 'utf8'))
  // 2026-12-27 起量與觀察交給共用的 lib/hug-room.ts,量哪一格由 `stackRoom({ slot })`(avatar-stack-overflow.ts)的 `slot` 給:看它。守的是「不得量自己」,
  // 所以頭像串自己不論寫成 `el` 還是 `containerRef.current` 都算。那一支有沒有真的觀察它,不看寫法(一搬家就認不得),在下面擠窄再放寬量
  const roomOf = (text) => text.match(/\bstackRoom\(\{\s*slot:\s*([^,{}]+?)\s*,/)?.[1] ?? ''
  const watchesSelf = (text) => /^(el|containerRef\.current)!?$/.test(roomOf(text))
  // 擠窄再放寬,顆數要回到原本(8 個人、欄位那一格 400 → 80 → 400px;範例每列最多 2 人,擠不出來,直接從原始碼打包一頁)。
  // 兩個弄壞的對照:那一格不看了(擠窄沒人叫醒,照畫 8 顆、超出去)、改成看頭像串自己(修前:少畫一顆就更窄,放寬也回不來)→ 都不能算跟上。
  // 表格格子(`data-column-id`)另外量:那裡沒有墊片撐出「全部露出來」的寬,外層再把最寬設成內容寬,就永遠停在先畫的那幾位(2026-12-27)。欄位與產品在 `cell` 裡自己放的都走同一條。
  const stackPage = (room, content) => `
    import * as React from 'react'; import { createRoot } from 'react-dom/client'
    import { MultiPersonDisplay } from './components/PeoplePicker/person-display'; import { PeoplePicker } from './components/PeoplePicker/people-picker'; import { TooltipProvider } from './components/Tooltip/tooltip'
    const PEOPLE = ['王小明', '陳怡君', '林志豪', '張雅婷', '黃建宏', '吳佩珊', '劉家豪', '蔡宜庭'].map((name, i) => ({ id: String(i), name }))
    createRoot(document.getElementById('root')).render(<TooltipProvider><div data-room="" ${room} style={{ display: 'flex', width: 400 }}>${content}</div></TooltipProvider>)`
  const STACK_PAGE = stackPage('', '<MultiPersonDisplay value={PEOPLE} measured />'), CELL_PAGE = stackPage('data-column-id="people"', '<PeoplePicker multiple mode="view" people={PEOPLE} value={PEOPLE} />')
  const stackCss = await compileDsCss({ root: REPO_ROOT, extraSources: [STACK_PAGE, CELL_PAGE] })
  for (const [who, file, breakIt, harness = STACK_PAGE] of [
    ['擠窄再放寬,畫幾顆頭像回到原本', null, null],
    ['表格格子裡:放得下就全部露出來,擠窄再放寬也回到原本', null, null, CELL_PAGE],
    ['對照組|那一格變寬變窄沒有人看 → 顆數不跟著變', 'lib/hug-room.ts', (text) => replaceOnce(text, /    observer\.observe\(each\)\n/, '')],
    ['對照組|改成看頭像串自己 → 放寬也回不來', 'components/PeoplePicker/person-display.tsx', (text) => replaceOnce(text, /slot: el\.parentElement, stack: el,/, 'slot: el,')],
    ['對照組|表格格子裡最寬照樣設成內容寬 → 只剩先畫的那幾位', 'components/PeoplePicker/people-picker.tsx', (text) => replaceOnce(text, / in-data-column-id:max-w-none/, ''), CELL_PAGE],
  ]) {
    const mutate = breakIt ? mutantFor(REPO_ROOT, file, breakIt) : undefined
    const bundle = await bundleDsHarness({ root: REPO_ROOT, harness, harnessName: 'avatar-stack-room.tsx', mutate }); mutate?.assertApplied()
    await page.goto('about:blank'); await page.setContent('<!doctype html><html data-theme="light"><body><div id="root"></div></body></html>')
    await page.addStyleTag({ content: stackCss }); await page.addScriptTag({ content: bundle }); await page.waitForSelector('[data-room] [data-avatar-size]')
    const seen = []
    for (const width of [400, 80, 400]) {
      await page.evaluate((w) => { document.querySelector('[data-room]').style.width = `${w}px` }, width); await untilSettled(page, `那一格改成 ${width}px`, { pendingTimers: false })
      seen.push(await page.evaluate(() => document.querySelectorAll('[data-room] [data-avatar-size]').length))
    }
    const [wide, narrow, back] = seen
    const follows = wide === 8 && narrow < wide && back === wide // 量自己的那一種,第一次就量少了
    record('I27a', who, wide > 0 && follows === !breakIt, `400 / 80 / 400px 各畫 ${seen.join(' / ')} 顆`)
  }
  // 真的表格:上面那一格是照格子的樣子搭的,表格自己改了格子的結構它看不到。8、5、3 個人,434px 新開,用欄寬把手拖到最窄(表格的下限 80px)、放寬一點、再拉寬。
  // 數字是 0.1.0-beta.167 量到的(頭像寬是固定的,跟字型無關)。一道弄壞:格子裡最寬照樣設成內容寬 → 434px 只露 3 位(2026-12-27 的錯)
  // 標籤欄也量:標籤寬跟著字型變,不寫數字,拖窄、放寬一點、拖回 434px 之後要跟新開時一樣。一道弄壞:格子只記最窄的那一次 → 拖回來也露不回來
  const REAL_TABLE_PAGE = (column) => `
    import * as React from 'react'; import { createRoot } from 'react-dom/client'
    import { DataTable } from './components/DataTable/data-table'; import { TooltipProvider } from './components/Tooltip/tooltip'
    const PEOPLE = ['王小明', '陳怡君', '林志豪', '張雅婷', '黃建宏', '吳佩珊', '劉家豪', '蔡宜庭'].map((name, i) => ({ id: String(i), name }))
    const rows = [8, 5, 3].map((n) => ({ id: 'r' + n, name: n + ' 人', people: PEOPLE.slice(0, n), tags: PEOPLE.slice(0, n).map((p) => p.id) }))
    const columns = [${column}, { accessorKey: 'name', header: '名稱', size: 200 }]
    createRoot(document.getElementById('root')).render(<TooltipProvider><div style={{ width: 634 }}><DataTable data={rows} columns={columns} getRowId={(row) => row.id} enableColumnResize aria-label="審核" /></div></TooltipProvider>)`
  const REAL_TABLE_167 = '434px 8/5/3 → 80px 1/1/1 → 110px 2/2/3 → 454px 8/5/3'
  const PEOPLE_COLUMN = { page: REAL_TABLE_PAGE("{ accessorKey: 'people', header: '審核人', size: 434, minSize: 60, meta: { type: 'multiPerson', people: PEOPLE } }"), item: '[data-avatar-size]', drags: [-374, 30, 344] }
  const TAGS_COLUMN = { page: REAL_TABLE_PAGE("{ accessorKey: 'tags', header: '標籤', size: 434, minSize: 60, meta: { type: 'multiSelect', options: PEOPLE.map((p) => ({ value: p.id, label: p.name })) } }"), item: '[data-tag-root]', drags: [-374, 30, 324] }
  const comesBack = (seen) => { const [open, narrow, , back] = seen.map((at) => at.split(' ')[1].split('/').map(Number)); return open.every((n, i) => n > 0 && narrow[i] < n) && back.join() === open.join() }
  const realTableCss = await compileDsCss({ root: REPO_ROOT, extraSources: [PEOPLE_COLUMN.page, TAGS_COLUMN.page] })
  for (const [who, column, file, breakIt] of [
    ['真的表格:8、5、3 個人,新開、拖窄、再拖寬,露幾個跟 0.1.0-beta.167 相同', PEOPLE_COLUMN],
    ['對照組|真的表格格子裡最寬照樣設成內容寬 → 434px 也只露 3 位', PEOPLE_COLUMN, 'components/PeoplePicker/people-picker.tsx', (text) => replaceOnce(text, / in-data-column-id:max-w-none/, '')],
    ['真的表格:8、5、3 個標籤,拖窄、再拖回原寬,露幾個跟新開時相同', TAGS_COLUMN],
    ['對照組|真的表格格子只記最窄的那一次 → 標籤拖回原寬也露不回來', TAGS_COLUMN, 'lib/hug-room.ts', (text) => replaceOnce(text, /row\.px = layoutContentInlineSize\(row\.entry\.slot\)/, 'row.px = (row.entry.slot as any).__least = Math.min((row.entry.slot as any).__least ?? Infinity, layoutContentInlineSize(row.entry.slot))')],
  ]) {
    const mutate = breakIt ? mutantFor(REPO_ROOT, file, breakIt) : undefined
    const bundle = await bundleDsHarness({ root: REPO_ROOT, harness: column.page, harnessName: 'people-cell-table.tsx', mutate }); mutate?.assertApplied()
    await page.goto('about:blank'); await page.setContent('<!doctype html><html data-theme="light"><body><div id="root"></div></body></html>')
    await page.addStyleTag({ content: realTableCss }); await page.addScriptTag({ content: bundle }); await page.waitForSelector(`[role="row"] ${column.item}`)
    const look = async (at) => { await untilSettled(page, at, { pendingTimers: false }); return page.evaluate((item) => { const cells = [...document.querySelectorAll(':is([role="cell"], [role="gridcell"]):is([data-column-id="people"], [data-column-id="tags"])')]; return `${Math.round(cells[0].getBoundingClientRect().width)}px ${cells.map((cell) => [...cell.querySelectorAll(item)].filter((one) => one.getClientRects().length).length).join('/')}` }, column.item) }
    const seen = [await look('表格新開')]
    for (const by of column.drags) {
      const handle = await page.locator('[role="separator"]').first().boundingBox(), x = handle.x + handle.width / 2, y = handle.y + handle.height / 2
      await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + by / 2, y, { steps: 4 }); await page.mouse.move(x + by, y, { steps: 4 }); await page.mouse.up()
      seen.push(await look(`欄寬拖 ${by}px`))
    }
    const got = seen.join(' → ')
    if (column === TAGS_COLUMN) record('I27a', who, comesBack(seen) === !breakIt && seen[0].startsWith('434px') && seen[3].startsWith('434px'), got)
    else record('I27a', who, breakIt ? got !== REAL_TABLE_167 && seen[0].startsWith('434px 3/') : got === REAL_TABLE_167, `${got}(0.1.0-beta.167:${REAL_TABLE_167})`)
  }
  record('I27a', '顯示路徑的 ResizeObserver 不得觀察頭像串自己(那會形成單向棘輪)',
    roomOf(code) !== '' && !watchesSelf(code), `stackRoom({ slot: ${roomOf(code) || '找不到'} })`)
  for (const self of ['el', 'containerRef.current']) {
    const broken = code.replace(/\bstackRoom\(\{\s*slot: el\.parentElement,/, `stackRoom({ slot: ${self},`)
    record('I27a', `對照組|改成觀察頭像串自己(${self})必須判錯`, broken !== code && watchesSelf(broken), broken === code ? '改壞的替換沒有命中(對照組空轉)' : `stackRoom({ slot: ${roomOf(broken)} })`)
  }
  record('I27a', '寬度取自那一格(`slot`),不得取自頭像串自己',
    /\bpx = layoutContentInlineSize\(row\.entry\.slot\)/.test(room) && !/\b(?:el|containerRef\.current)!?\.(?:clientWidth|offsetWidth|getBoundingClientRect)|layout\w+\((?:el|containerRef\.current)\b/.test(code), '')
  // 守的是「還沒有版面就不拿去算、直接離開」,不是哪一種寫法:那一格沒畫出來(藏著、還沒排版)時,這一列不進這次重算
  const guard = room.match(/if \(!entry\.slot\.getClientRects\(\)\[0\]\) (return[^\n]*)/)
  record('I27a', '寬度 ≤ 0(尚未佈局)時不得拿去算,否則會鎖進收縮態',
    /^return \[\]\s*;?$/.test(guard?.[1].trim() ?? ''), guard ? `守衛寫法:${guard[0].replace(/\s+/g, ' ').slice(0, 80)}` : '缺少早退守衛')
}
await loadStory(`${BASE}/iframe.html?id=design-system-components-datatable-展示--inline-edit&viewMode=story`, ':is([role="cell"], [role="gridcell"])')
{
  const st = await page.evaluate(() => {
    const hdrs = [...document.querySelectorAll('[role="columnheader"]')]
    const idx = hdrs.findIndex((h) => (h.innerText || '').includes('Reviewers'))
    if (idx < 0) return null
    const cells = [...document.querySelectorAll('[role="row"]')]
      .map((r) => r.querySelectorAll(':is([role="cell"], [role="gridcell"])')[idx]).filter(Boolean)
    // 2026-09-07 C9 修:原本用 `img >= 2` 挑儲存格 —— 但這條閘要抓的**正是**「棘輪成
    // 1 顆頭像 + 一個 +N」的狀態,那種儲存格只有 1 張圖,會被這個條件跳過。
    // 也就是它結構上看不見自己要抓的 bug。改成:凡是有頭像串的儲存格全部檢查。
    const withStack = cells.filter((c) => c.querySelector('span.inline-flex'))
    if (!withStack.length) return null
    const rows = withStack.map((c) => {
      const grp = c.querySelector('span.inline-flex')
      return {
        plus: /\+\d/.test(c.innerText),
        imgs: c.querySelectorAll('img').length,
        ownW: +grp.getBoundingClientRect().width.toFixed(1),
        availW: +grp.parentElement.getBoundingClientRect().width.toFixed(1),
      }
    })
    // 回報「最糟的一列」:有 +N 而且還有空位的那一列最能代表棘輪
    const worst = rows.filter((r) => r.plus).sort((a, b) => (b.availW - b.ownW) - (a.availW - a.ownW))[0] || rows[0]
    return { ...worst, examined: rows.length, plusRows: rows.filter((r) => r.plus).length }
  })
  if (!st) record('I27b', 'Reviewers 欄找得到頭像串(否則以下斷言空轉)', false, '找不到任何有頭像串的儲存格')
  else {
    record('I27b', `檢查了 ${st.examined} 個有頭像串的儲存格(0 個 = 這條閘空轉)`, st.examined > 0, JSON.stringify(st))
    record('I27b', `還有空位時不得顯示 +N(可用 ${st.availW}px,只佔 ${st.ownW}px)`,
      !st.plus || st.availW <= st.ownW + 1, JSON.stringify(st))
    record('I27b', '被分配到的容器確實比頭像串自身寬(兩者相等的話這條閘抓不到棘輪)',
      st.availW > st.ownW + 1, `avail ${st.availW} / own ${st.ownW}`)
  }
}

/* ── I27c:外層貼齊內容(`w-fit`)時,量測不得自我回饋(2026-09-07 B1)────────────────────
 * 欄位多寬由內容決定,露幾顆又看欄位多寬:拿自己的寬去算,就會少畫一顆 → 欄位變窄 → 再少畫一顆。
 * 修之前實測:720px 容器 + 6 人,只畫「A|B|C|+3」、欄位縮到 116px;填滿寬的那個畫滿 6 人。
 * 現在跟外層要的一律是「全部露出來」的寬(lib/hug-room.ts),不隨露幾顆變。
 * 兩個對照:同一個容器裡,外層貼齊內容(標籤寫 hug)與填滿寬(fill)要顯示同樣多人。 */
await loadStory(`${BASE}/iframe.html?id=design-system-components-peoplepicker-展示--hug-width-multi-stack&viewMode=story`, '[data-field-mode]')
{
  const st = await page.evaluate(() => {
    const fields = [...document.querySelectorAll('[data-field-mode]')]
    const pick = (re) => {
      const f = fields.find((x) => re.test(x.getAttribute('aria-label') || ''))
      if (!f) return null
      return { w: +f.getBoundingClientRect().width.toFixed(0), plus: (f.innerText.match(/\+\d+/) || [''])[0] }
    }
    return { hug: pick(/hug/), fill: pick(/fill/), container: 720 }
  })
  if (!st.hug || !st.fill) record('I27c', 'hug / fill 對照組都在(否則以下斷言空轉)', false, JSON.stringify(st))
  else {
    record('I27c', `hug 與 fill 在同寬容器下顯示同樣多人(hug +N「${st.hug.plus || '無'}」/ fill +N「${st.fill.plus || '無'}」)`,
      st.hug.plus === st.fill.plus, JSON.stringify(st))
    record('I27c', '外層貼齊內容的欄位仍是內容寬(沒退化成填滿寬,否則這條閘測不到)',
      st.hug.w < st.container, `${st.hug.w}px / 容器 ${st.container}px`)
  }
}


/* ── I28:dark mode 底色分層 —— 三區與表頭必須同層 ─────────────────────────────
 * 根 invariant:`--surface` 在 dark 是**半透明**白 8%,所以「誰宣告 bg-surface」不是等價選擇 ——
 * 多宣告一層就多疊一次,亮度會差。root(`tableFrameVariants`)本來就宣告了 bg-surface;
 * 若列區容器或釘選面板再宣告一次,body 就疊兩層、而 header 列群組只有 root 一層,
 * dark mode 下表身比表頭亮(2026-09-06 實際發生過:修捲軸接縫時多加了一層)。
 *
 * **為什麼要專門為 dark mode 開一條**:本檔其餘所有斷言都跑在預設(亮色)主題,而 light 的
 * `--surface` 是不透明的,疊幾層都看不出來 —— 這一整類缺陷在亮色下**結構上不可見**。
 * 同日兩個視覺回歸(捲軸接縫、表頭表身反轉)都只在 dark mode 顯現,亮色閘全綠。 */
/** 一個元素在實底(background-color)上面還疊了哪幾層顏色,由上到下。認得兩種寫法,其餘回 null(認不得 = 不放行):
 *  - 底圖裡的同色漸層 `linear-gradient(c, c)` = 一層 c(`none` 不算一層);
 *  - 鋪滿整個盒子的內陰影(位移 0、模糊 0、往內擴的量 ≥ 盒子短邊的一半)= 一層它的顏色;全透明的不算一層。
 *  內陰影畫在底圖上面,所以順序是「內陰影各層 → 底圖各層」。 */
function i28PaintLayers({ img, shadow, w, h }, TRANSPARENT) {
  const splitTop = (str) => { const out = []; let depth = 0, cur = ''; for (const ch of str) { if (ch === '(') depth++; else if (ch === ')') depth--; if (ch === ',' && depth === 0) { out.push(cur.trim()); cur = '' } else cur += ch } if (cur.trim()) out.push(cur.trim()); return out }
  const layers = []
  for (const part of splitTop(shadow && shadow !== 'none' ? shadow : '')) {
    const m = part.match(/^(.*\S)\s+(-?[\d.]+)px\s+(-?[\d.]+)px\s+([\d.]+)px\s+([\d.]+)px\s+inset$/su)
    if (!m) return null
    const [, color, x, y, blur, spread] = m
    if (Number(x) !== 0 || Number(y) !== 0 || Number(blur) !== 0 || Number(spread) < Math.min(w, h) / 2) return null
    if (color !== TRANSPARENT) layers.push(color)
  }
  for (const part of splitTop(img ?? 'none')) {
    if (part === 'none') continue
    const m = part.match(/^linear-gradient\((.*)\)$/su)
    const stops = m ? splitTop(m[1]) : []
    if (stops.length !== 2 || stops[0] !== stops[1]) return null
    if (stops[0] !== TRANSPARENT) layers.push(stops[0])
  }
  return layers
}
await loadStory(`${BASE}/iframe.html?id=design-system-components-datatable-展示--pinned-columns&viewMode=story&globals=theme:dark`, '[role="row"]')
{
  const tone = await page.evaluate(() => {
    const cb = document.querySelector('[data-datatable-hscroll]')
    if (!cb) return null
    const row = cb.parentElement
    const hdr = document.querySelector('.dtHeaderRowGroup')
    const root = hdr ? hdr.closest('[class*="rounded-md"]') : null
    const bg = (el) => (el ? getComputedStyle(el).backgroundColor : null)
    const TRANSPARENT = 'rgba(0, 0, 0, 0)'
    return {
      theme: document.documentElement.getAttribute('data-theme')
        || (document.body.getAttribute('data-theme') || '(none)'),
      rootBg: bg(root),
      headerBg: bg(hdr),
      bodyBg: bg(row),
      panelBgs: [...row.children].filter((el) => !el.hasAttribute('data-datatable-hscroll')
        && !/overflow-x-scroll/.test(el.className)).map((el) => bg(el)),
      // 照 AG 37 的結構(2026-12-14):表頭在捲動盒裡黏頂、釘選 lane 每列 sticky,兩者必須不透明(列從底下捲過去);
      // 兩者同一種畫法(`--canvas` 實底 + 一層 `--surface` = root 在頁面底色上的顏色,data-table.css `.dtHeaderBand` / `.dtStickyLane`)
      inBox: !!hdr && cb.contains(hdr),
      headerImg: hdr ? getComputedStyle(hdr).backgroundImage : null,
      lane: (() => { const l = cb.querySelector('[data-datatable-panel="left"].dtStickyLane'); return l ? { bg: bg(l), img: getComputedStyle(l).backgroundImage, shadow: getComputedStyle(l).boxShadow, w: l.clientWidth, h: l.clientHeight } : null })(),
      TRANSPARENT,
    }
  })
  if (!tone) record('I28', 'dark mode 表格結構取得(否則以下斷言空轉)', false, '找不到 hscroll 容器')
  else {
    record('I28', `真的處在 dark 主題(theme=${tone.theme})`,
      tone.theme === 'dark', `data-theme=${tone.theme}`)
    record('I28', `root 是唯一宣告底色的那一層(root=${tone.rootBg})`,
      !!tone.rootBg && tone.rootBg !== tone.TRANSPARENT, `root ${tone.rootBg}`)
    record('I28', '列區容器不得再宣告底色(否則 body 疊兩層、表身比表頭亮)',
      tone.bodyBg === tone.TRANSPARENT, `body ${tone.bodyBg}`)
    record('I28', '釘選面板不得各自宣告底色(否則捲軸帶左右與中間不同色)',
      tone.panelBgs.every((b) => b === tone.TRANSPARENT), `panels ${JSON.stringify(tone.panelBgs)}`)
    if (tone.inBox) {
      // 要守的性質 = 「兩邊實底相同、上面疊的層數與顏色相同」(深色的 --surface 半透明,多疊一層就變亮);
      // 2026-12-19 以前比的是「兩邊的底圖字串相同、剛好一條漸層」—— 那是寫法,不是性質:列區的釘選面板改用內陰影實心填
      // (同樣幾層、便宜十幾倍,data-table.css)之後字串不同、性質沒變。層的讀法見 i28PaintLayers。
      const headerLayers = i28PaintLayers({ img: tone.headerImg, shadow: 'none', w: 0, h: 0 }, tone.TRANSPARENT)
      const laneLayers = tone.lane ? i28PaintLayers(tone.lane, tone.TRANSPARENT) : null
      record('I28', '黏頂表頭與釘選 lane 同樣的不透明底(同一個實底 + 上面同樣只疊一層 --surface,= root 在頁面底色上的顏色;照 AG 37。比層數與顏色,不比寫法)',
        !!tone.lane && tone.lane.bg !== tone.TRANSPARENT && tone.headerBg === tone.lane.bg
          && !!headerLayers && !!laneLayers && headerLayers.length === 1 && laneLayers.length === 1 && headerLayers[0] === laneLayers[0],
        `header ${tone.headerBg} ${tone.headerImg} → 層 ${JSON.stringify(headerLayers)} / lane ${JSON.stringify(tone.lane)} → 層 ${JSON.stringify(laneLayers)}`)
      record('I28', '列區的釘選面板不用底圖畫(同色漸層每塊磚的光柵成本是實心填的十幾倍,快捲時釘選區與中央區前緣會露白;BL-011 證據「4-14」)',
        !!tone.lane && tone.lane.img === 'none', `lane background-image=${tone.lane?.img}`)
    } else {
      record('I28', '表頭列群組與列區同層(兩者都不自畫,皆由 root 提供)',
        tone.headerBg === tone.bodyBg, `header ${tone.headerBg} / body ${tone.bodyBg}`)
    }
  }
}


/* ── I29:根節點 role 與儲存格 role 必須同源(2026-09-07)───────────────────────
 * `spreadsheetMode` 才宣稱 `grid`(容器管理鍵盤導覽、儲存格可聚焦 —— 方向鍵移動游標、
 * Enter/F2 進編輯);其餘維持 `table`。
 * 先前一律宣稱 `table` 卻同時掛 `tabIndex=0` + 方向鍵導覽 = **宣稱與行為不一致**:
 * 螢幕閱讀器使用者被告知這是靜態表格、不會知道要按方向鍵,而且瀏覽模式會把方向鍵攔去朗讀。
 * 反過來也不能一律 grid —— 非 spreadsheet 的儲存格不可聚焦,宣稱 grid 會讓 AT 進入
 * 它提供不了的互動模式,比宣稱 table 更糟。
 * 這條閘守「兩者同源」:grid ⇒ 全部 gridcell、table ⇒ 全部 cell,不得混用。
 * 行為也要對得上宣稱:焦點在表格根節點時按方向鍵,grid ⇒ 長出格游標、table ⇒ 一個都沒有(沒有游標,就沒有「列游標沒有指示」的問題)。
 * 勾選模式另開一則:它的根節點也是 Tab 停靠點(I30),最容易被順手接上方向鍵。 */
for (const [storyId, expectRole] of [
  ['design-system-components-datatable-展示--inline-edit-with-spreadsheet-overlay', 'grid'],
  ['design-system-components-datatable-展示--inline-edit', 'table'],
  ['design-system-components-datatable-展示--selection-keyboard-and-shift', 'table'],
]) {
  await loadStory(`${BASE}/iframe.html?id=${storyId}&viewMode=story`, '[role="row"]')
  const r = await page.evaluate(() => {
    const t = document.querySelector('[role="table"],[role="grid"]')
    return { root: t ? t.getAttribute('role') : null,
      cells: document.querySelectorAll('[role="cell"]').length,
      gridcells: document.querySelectorAll('[role="gridcell"]').length }
  })
  const short = storyId.split('--')[1]
  record('I29', `${short} 根節點 role = ${expectRole}`, r.root === expectRole, `實得 ${r.root}`)
  record('I29', `${short} 儲存格 role 與根節點同源(不得混用)`,
    expectRole === 'grid' ? (r.gridcells > 0 && r.cells === 0) : (r.cells > 0 && r.gridcells === 0),
    `cell=${r.cells} gridcell=${r.gridcells}`)
  await page.focus('[role="table"],[role="grid"]')
  for (const key of ['ArrowDown', 'ArrowDown', 'ArrowRight']) await page.keyboard.press(key)
  await untilSettled(page) // 等游標格的選取框畫出來
  const cursors = await page.evaluate(() => document.querySelectorAll('[data-selected-cell-id], [aria-selected="true"], [role="table"][aria-activedescendant], [role="grid"][aria-activedescendant]').length)
  record('I29', `${short} 按方向鍵${expectRole === 'grid' ? '長出格游標' : '不長出格游標'}`, expectRole === 'grid' ? cursors > 0 : cursors === 0, `游標 ${cursors} 個`)
}

/* ── I30:表格根節點的焦點框 —— 鍵盤要畫、滑鼠不准畫(2026-09-07)──────────────
 * 這條同時守兩個方向,少一個都會出事:
 *   (a) **鍵盤 Tab 落在表格根節點時必須畫**。先前一律 `outline-none`,
 *       實測 Tab 進來時根節點與表內**都沒有任何線索**(WCAG 2.4.7)。
 *       那句既有註解說「儲存格選取框 IS the visual focus indicator」只在
 *       **已選過一格之後**才成立。
 *   (b) **滑鼠點擊(含 Shift+點擊)不准畫**。2026-05-12 user 抓過
 *       「按 shift 那麼容易會在 table 外圈出現一層藍色邊框」——
 *       只補 (a) 而讓 (b) 回流的話,等於把修好的東西弄回去。
 * 今天的實測是:點擊會讓焦點落在列的核取方塊上,根節點根本不命中 `:focus-visible`;
 * 只有鍵盤 Tab 會。框用**內**描邊,正好避開原始抱怨的「外圈多一圈」形狀。 */
for (const storyId of ['design-system-components-datatable-展示--selection-keyboard-and-shift']) {
  await loadStory(`${BASE}/iframe.html?id=${storyId}&viewMode=story`, '[data-data-table-outer]')
  const drawn = () => page.evaluate(() => {
    const t = document.querySelector('[data-data-table-outer]')
    const cs = getComputedStyle(t)
    return { focused: document.activeElement === t, focusVisible: t.matches(':focus-visible'),
      outline: `${cs.outlineStyle} ${cs.outlineWidth}@${cs.outlineOffset}`,
      drawn: cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0 }
  })
  // (b) 先驗滑鼠 —— 一般點擊與 Shift+點擊都不得畫
  const rowBox = await (await page.$('[role="row"][data-row-index="1"]')).boundingBox()
  await page.mouse.click(rowBox.x + rowBox.width / 2, rowBox.y + rowBox.height / 2)
  await untilSettled(page) // 等點擊後焦點落定與 :focus-visible 判定(焦點框的顏色轉場)
  const afterClick = await drawn()
  await page.keyboard.down('Shift')
  const rowBox2 = await (await page.$('[role="row"][data-row-index="3"]')).boundingBox()
  await page.mouse.click(rowBox2.x + rowBox2.width / 2, rowBox2.y + rowBox2.height / 2)
  await page.keyboard.up('Shift')
  await untilSettled(page) // 同上(Shift+點擊)
  const afterShiftClick = await drawn()
  record('I30', '滑鼠點擊後表格根節點不得畫焦點框', !afterClick.drawn || !afterClick.focused, JSON.stringify(afterClick))
  record('I30', 'Shift+點擊後也不得畫(2026-05-12 user 抓過的那個)', !afterShiftClick.drawn || !afterShiftClick.focused, JSON.stringify(afterShiftClick))
  // (a) 再驗鍵盤 —— Tab 進來必須畫
  // 先等表格本身出現再開始按 Tab(M37):只睡固定時間的話,story 沒渲染時下面會紅成
  // 「Tab 走不到表格根節點」—— 指控鍵盤行為,而真正的事實是「沒東西可走」。
  await loadStory(`${BASE}/iframe.html?id=${storyId}&viewMode=story`, '[data-data-table-outer]')
  let landed = false
  for (let i = 0; i < 25; i++) {
    await page.keyboard.press('Tab'); await untilSettled(page) // 等 Tab 後焦點移動
    if ((await drawn()).focused) { landed = true; break }
  }
  const afterTab = await drawn()
  record('I30', '鍵盤 Tab 走得到表格根節點', landed, JSON.stringify(afterTab))
  record('I30', '鍵盤 Tab 落在表格根節點時必須畫焦點框(WCAG 2.4.7)', landed && afterTab.drawn, JSON.stringify(afterTab))
}

/* ── I31:區間格在列被滑過時兩個主題都釘住(2026-09-25,待辦總帳 C12⑦ / C1 K16)──────────────
 * user 2026-09-26 同意 R21 第 5 題 (a)「兩個主題都維持原色」—— 深色自即日起判紅(原本未決時只回報的分支已刪)。
 * 依據不是「同選中列」(那條 item-anatomy 規則管選單與清單列,套不到表格格,R21 已撤回),而是 DS 既有三條:
 * 不新增 token、彩色底不疊層、`--primary-subtle` 被滑過從不換底(data-table.spec.md「試算表模式」段)。
 * 淺色 `--primary-subtle` 不透明、深色是 alpha,
 * 修前深色的列滑過層會從區間格底下透上來(#1C304A → #243851),淺色維持不變 —— 只量淺色的閘結構上看不到。
 * 修法在 `data-table.css`(含區間格的列被滑過時,滑過層改畫在非區間格上)。
 * 量測、判定與判定表都在 lib/data-table-range-hover.mjs(唯一住所)。判定表在量之前先跑一遍:判定本身錯了,量到什麼都不算數。
 * 儀器對照:同一列的非區間格必須有變色、列必須帶 data-hovered、取樣像素必須屬於那一格 —— 任一不成立記成儀器失效(紅),
 * 不得當成「區間格沒變」。 */
for (const [name, input, want] of rangeHoverVerdictCases()) {
  const got = rangeHoverPinVerdict(input).verdict
  record('I31', `判定表:${name}`, got === want, `期望 ${want},得 ${got}`)
}
for (const theme of ['light', 'dark']) {
  let m
  try {
    m = await measureRangeHoverPin(page, { origin: BASE, theme, notFound: server.notFound })
  } catch (error) {
    if (!(error instanceof StoryRenderInstrumentError)) throw error
    record('I31', `${theme}:區間格 × 列滑過量得到(儀器)`, false, `INSTRUMENT-FAIL ${error.detail}`)
    continue
  }
  const v = rangeHoverPinVerdict(m)
  const tag = v.verdict === 'instrument' ? 'INSTRUMENT-FAIL ' : ''
  const label = `${theme}:區間格在列被滑過時釘住(${formatPixel(m.rangeRest)} → ${formatPixel(m.rangeHover)}),非區間格照常變色`
  record('I31', label, v.verdict === 'pass', `${tag}${v.problems.join(';')}`)
}

// ── I32 / I33 共用:試算表 story、格的選擇器、互動後等版面停(不用固定睡眠 —— M37)─────────────
const SHEET_STORY = 'design-system-components-datatable-展示--inline-edit-with-spreadsheet-overlay'
const SHEET_URL = `${BASE}/iframe.html?id=${SHEET_STORY}&viewMode=story`
const SHEET_READY = '[role="row"][data-row-index="3"] [role="gridcell"]'
/** 第 r 列第 c 格的 data-cell-id(欄序:SKU 唯讀 / Product / Qty / Category / In 開關 / URL 連結) */
const sheetCellId = (r, c) => page.evaluate(([r, c]) => document.querySelector(`[role="row"][data-row-index="${r}"]`)
  ?.querySelectorAll(':scope > [role="gridcell"]')[c]?.getAttribute('data-cell-id') ?? null, [r, c])
/** 以 data-cell-id 取格的矩形(不靠 nth-child —— 列裡還可能有拖曳把手等非格子代) */
const sheetCellBox = (id) => page.evaluate((id) => {
  const b = id ? document.querySelector(`[data-cell-id="${CSS.escape(id)}"]`)?.getBoundingClientRect() : null
  return b ? { x: b.x, y: b.y, width: b.width, height: b.height } : null
}, id)
/** 互動後等版面靜止;等不到 = 儀器失效(呼叫端記紅,不當成產品裁決) */
const settled = async () => (await settleAfterInteraction(page, { frames: 10 })).ok


/* ── I32:試算表模式一次只有一個焦點框(2026-09-26,user 同意 R21 第 5 題 (b))─────────────────
 * 要保證的性質(逐字):焦點在表格根節點上時,表格上**恰好一個**焦點指示(根節點的框與格游標框不同時出現)——
 *   有格游標 → 那一格的 DS 焦點框(`focus-ring-inset` = 2px solid `--ring`、outline-offset -2px),表格根節點不畫;
 *   沒有格游標(按 Esc 清掉之後)→ 由表格根節點畫(否則焦點在表上卻什麼都看不到,WCAG 2.4.7)。
 * SSOT:`ds-canonical/references/focus-canonical.md` A 類(「DataTable 根」)+「框怎麼畫」只准三種幾何;
 *   data-table.spec.md「試算表模式」段。
 * 修前實測:Tab 進表、點格後按 ↓,都是「根節點 2px 內描邊 + 格上 1px `--primary`」兩個框(R21)。
 * 儀器對照(M32:綠燈要先證明它會紅):每一步先證明「根節點此刻就是焦點,而且命中 :focus-visible」
 *   —— 那正是修前會畫外圈的條件;再證明格游標真的存在、而且框的矩形就是那一格(`data-cell-id`)。
 *   條件不成立記成 INSTRUMENT-FAIL(紅),不拿來判產品。焦點框顏色用同一頁 `var(--ring)` 解出的值比,不寫死色值。
 * 焦點離開格線區(2026-09-26,AI 依 user (b) 推導,對齊 AG Grid / MUI X / APG —— data-table.spec.md「試算表模式」段):
 *   步驟 1b:從根節點 Tab 到表頭控件 → 畫面上**只剩那個控件自己的焦點框**,格游標框收起;
 *   步驟 1c:Shift+Tab 回根節點 → 格游標框在**同一格**重現(位置保留,不是重新放到第一格)。
 *   儀器:1b 先證明焦點真的落在表頭控件(在表格根節點裡、不在任何格裡、它自己畫了框),1c 先證明焦點回到根節點。
 * 對照組:同一支腳本 `--build=` 指向修前的建置,步驟 1、2 必紅(兩個框、1px);步驟 3 修前修後都綠(Esc 後本來就由根節點畫)。
 *   1b 另以「格游標框常駐」的建置(本批第一版)當對照,必紅(表頭控件的框 + 格游標框兩個)。 */
{
  const readFocus = () => page.evaluate(() => {
    const root = document.querySelector('[data-data-table-outer]')
    const probe = document.createElement('div')
    probe.style.outline = '2px solid var(--ring)'
    root.appendChild(probe)
    const ringColor = getComputedStyle(probe).outlineColor
    probe.remove()
    const drawn = (cs) => cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0
    const geo = (cs) => ({ style: cs.outlineStyle, width: parseFloat(cs.outlineWidth), offset: parseFloat(cs.outlineOffset), color: cs.outlineColor })
    const rcs = getComputedStyle(root)
    const rings = [...document.querySelectorAll('[data-selected-cell-id]')]
    const ring = rings[0] ?? null
    const cursor = ring?.getAttribute('data-selected-cell-id') ?? null
    const cell = cursor ? document.querySelector(`[data-cell-id="${CSS.escape(cursor)}"]`) : null
    const rb = ring?.getBoundingClientRect()
    const cb = cell?.getBoundingClientRect()
    return {
      rootFocused: document.activeElement === root,
      rootFocusVisible: root.matches(':focus-visible'),
      rootDrawn: drawn(rcs), root: geo(rcs),
      rings: rings.length, cursor,
      ringDrawn: ring ? drawn(getComputedStyle(ring)) : false,
      ring: ring ? geo(getComputedStyle(ring)) : null,
      ringOnCell: !!(rb && cb && Math.abs(rb.x - cb.x) < 1 && Math.abs(rb.y - cb.y) < 1
        && Math.abs(rb.width - cb.width) < 1 && Math.abs(rb.height - cb.height) < 1),
      ringColor,
    }
  })
  const isDsRing = (g, ringColor) => !!g && g.style === 'solid' && g.width === 2 && g.offset === -2 && g.color === ringColor
  const describe = (f) => JSON.stringify({ root: f.rootDrawn ? f.root : 'none', cursor: f.cursor, ring: f.ring, ringColor: f.ringColor })
  /* 步驟 3b / 6(2026-12-14,BL-011 規格核對 B-10 的回歸防線):焦點框**畫出來**的樣子 —— 沿四邊逐點取像素,框的兩格都要是框色。
   * 上面幾步只讀 computed outline(屬性層);單盒結構下黏頂表頭(z 2)、釘選 lane(z 3)、格裡有定位的內容都可能畫在 outline 上面,
   * 屬性對、畫面只剩 1px(M32:DOM-pass ≠ visual-pass)。
   * 量法(實作在 scripts/lib/ring-edge-probe.mjs):整頁把 `--ring` 換成洋紅 rgb(255,0,255)(頁面上不會有的顏色)再截圖,框所在的兩格逐點判「是不是洋紅」;圓角那 8px 不判
   *   (框沿圓角彎,直線上的兩格會落在角外)。**不用「聚焦前後兩張的差」**:框色 `--ring` 與勾選後的勾選框底色 `--primary` 同色,
   *   框畫在勾選框上面時兩張在那裡一樣,差值法會把「畫在上面」誤判成「被蓋」(2026-12-14 差值探針就這樣把 B 的停點框誤判成被蓋 3/9/3/9px;
   *   換洋紅框重量 0 被蓋)。
   * 儀器:洋紅真的套上(同一頁解出 var(--ring))、焦點在受測元素上而且命中 :focus-visible、框的矩形整個在視窗內。
   * 對照組(實跑 2026-12-14,同一支腳本 `--build=`):main 90891756 步驟 6 紅(停點框 = 捲動盒自己的 outline,格是它有定位的子代、
   *   畫在祖先的 outline 之後,右緣勾選框那幾列被蓋);B fdbc7776(根節點疊畫層之前)步驟 3b 紅(頂邊被表頭格蓋掉內側那 1px);
   *   B 修後兩步都綠。meta-test 另以注入 CSS 打紅兩步(拿掉疊畫層 / 停點框出現時把列容器抬到框上面)。 */
  // 量法只住 scripts/lib/ring-edge-probe.mjs(2026-12-17 收成一份,M17;原本這裡有一份同樣的實作)。rect = 框畫出來的矩形
  //(捲動區停點的框畫在盒外的 `.dtScrollStopRing`,不是拿焦點的那個元素自己的盒),focusSel = 拿焦點的元素。
  const ringEdgeGaps = async (rect, focusSel) => {
    const g = await ringEdgeProbe(page, { selector: focusSel, rect, settle: settled })
    return g.instrument.length ? g : { ...g, segs: g.segs.slice(0, 8) }
  }
  // 有格游標的兩個步驟:根節點是焦點且命中 :focus-visible(儀器)→ 恰好一個框、那個框是格游標的 DS 焦點框
  const checkCursorStep = (step, f, instrumentOk) => {
    const instrument = []
    if (!instrumentOk) instrument.push('互動後版面沒有靜止')
    if (!f.rootFocused) instrument.push('焦點不在表格根節點')
    if (!f.rootFocusVisible) instrument.push('根節點沒命中 :focus-visible(修前會畫外圈的條件沒成立,量不到要守的事)')
    if (f.rings !== 1 || !f.cursor) instrument.push(`格游標框數量 ${f.rings}(應為 1)`)
    else if (!f.ringOnCell) instrument.push(`格游標框的矩形不是 ${f.cursor} 那一格`)
    if (instrument.length) { record('I32', `${step}:儀器`, false, `INSTRUMENT-FAIL ${instrument.join(';')}`); return }
    const count = (f.rootDrawn ? 1 : 0) + (f.ringDrawn ? 1 : 0)
    record('I32', `${step}:恰好一個焦點框(表格根節點不另畫)`, count === 1 && !f.rootDrawn, `框數 ${count}:${describe(f)}`)
    record('I32', `${step}:格游標框 = DS 焦點框(2px solid --ring,往內 2px)`, isDsRing(f.ring, f.ringColor), describe(f))
  }

  // 步驟 1:鍵盤 Tab 進表(onFocus 會把游標放上第一格)
  await loadStory(SHEET_URL, SHEET_READY)
  let landed = false
  for (let i = 0; i < 25; i++) {
    await page.keyboard.press('Tab')
    if (await page.evaluate(() => document.activeElement === document.querySelector('[data-data-table-outer]'))) { landed = true; break }
  }
  let ok = await settled()
  const afterTab = await readFocus()
  if (!landed) record('I32', 'Tab 進表:儀器', false, 'INSTRUMENT-FAIL 按 25 次 Tab 走不到表格根節點')
  else {
    checkCursorStep('Tab 進表', afterTab, ok)

    // 步驟 1b:再按 Tab 到表頭控件(排序區)—— 只剩那個控件的焦點框,格游標框收起
    await page.keyboard.press('Tab')
    ok = await settled()
    const onHeader = await page.evaluate(() => {
      const root = document.querySelector('[data-data-table-outer]')
      const a = document.activeElement
      const cs = a ? getComputedStyle(a) : null
      return {
        inRoot: !!a && a !== root && root.contains(a),
        inCell: !!a?.closest('[role="gridcell"]'),
        inHeader: !!a?.closest('[role="columnheader"]'),
        activeDrawn: !!cs && cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0,
        active: a ? `${a.tagName.toLowerCase()}${a.getAttribute('aria-label') ? `[${a.getAttribute('aria-label')}]` : ''} "${(a.textContent || '').trim().slice(0, 20)}"` : null,
      }
    })
    const header = await readFocus()
    const instrument = []
    if (!ok) instrument.push('互動後版面沒有靜止')
    if (!onHeader.inRoot || onHeader.inCell || !onHeader.inHeader) instrument.push(`Tab 之後焦點不在表頭控件上(${onHeader.active})`)
    if (!onHeader.activeDrawn) instrument.push(`表頭控件自己沒畫焦點框(${onHeader.active})—— 量不到「只剩一個」`)
    if (instrument.length) record('I32', 'Tab 到表頭控件:儀器', false, `INSTRUMENT-FAIL ${instrument.join(';')}`)
    else {
      const count = 1 + (header.rootDrawn ? 1 : 0) + (header.ringDrawn ? 1 : 0)
      record('I32', `Tab 到表頭控件(${onHeader.active}):只剩那個控件的焦點框,格游標框收起`,
        count === 1 && header.rings === 0, `框數 ${count}:${describe(header)}`)

      // 步驟 1c:Shift+Tab 回根節點 —— 格游標框在同一格重現(位置保留)
      await page.keyboard.press('Shift+Tab')
      ok = await settled()
      const back = await readFocus()
      if (!ok || !back.rootFocused) record('I32', 'Shift+Tab 回表格:儀器', false, `INSTRUMENT-FAIL ${!ok ? '互動後版面沒有靜止' : '焦點沒有回到表格根節點'}`)
      else {
        record('I32', `Shift+Tab 回表格:格游標框在同一格重現(${afterTab.cursor})`, back.cursor === afterTab.cursor && back.ringOnCell && back.ringDrawn, describe(back))
        record('I32', 'Shift+Tab 回表格:恰好一個焦點框、是 DS 焦點框', !back.rootDrawn && isDsRing(back.ring, back.ringColor), describe(back))
      }
    }
  }

  // 步驟 2:滑鼠點 Product 第 0 列,再按 ↓(修前這一步根節點變成 :focus-visible 而畫外圈)
  await loadStory(SHEET_URL, SHEET_READY)
  const p0 = await sheetCellBox(await sheetCellId(0, 1))
  if (!p0) record('I32', '點格後按 ↓:儀器', false, 'INSTRUMENT-FAIL 找不到第 0 列 Product 格')
  else {
    await page.mouse.click(p0.x + p0.width / 2, p0.y + p0.height / 2)
    ok = await settled()
    await page.keyboard.press('ArrowDown')
    ok = (await settled()) && ok
    const afterDown = await readFocus()
    const want = await sheetCellId(1, 1)
    if (afterDown.cursor !== want) record('I32', '點格後按 ↓:儀器', false, `INSTRUMENT-FAIL 格游標應在 ${want},實得 ${afterDown.cursor}`)
    else checkCursorStep('點格後按 ↓', afterDown, ok)

    // 步驟 3:按 Esc 清掉格游標(行為不變)→ 焦點仍在表上,改由根節點畫同一種內描邊
    await page.keyboard.press('Escape')
    ok = await settled()
    const afterEsc = await readFocus()
    const instrument = []
    if (!ok) instrument.push('互動後版面沒有靜止')
    if (!afterEsc.rootFocused) instrument.push('焦點不在表格根節點')
    if (!afterEsc.rootFocusVisible) instrument.push('根節點沒命中 :focus-visible')
    if (instrument.length) record('I32', 'Esc 之後:儀器', false, `INSTRUMENT-FAIL ${instrument.join(';')}`)
    else {
      record('I32', 'Esc 之後:格游標已清(Esc 行為不變)', afterEsc.rings === 0, describe(afterEsc))
      record('I32', 'Esc 之後:由表格根節點畫 DS 焦點框(恰好一個,WCAG 2.4.7)', afterEsc.rings === 0 && isDsRing(afterEsc.root, afterEsc.ringColor), describe(afterEsc))
      // 步驟 3b:同一刻根節點的框畫出來是四邊完整 2px(表頭格、釘選 lane 不得蓋掉內側那 1px)
      const rootRect = await page.evaluate(() => { const b = document.querySelector('[data-data-table-outer]').getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height } })
      const g = await ringEdgeGaps(rootRect, '[data-data-table-outer]')
      if (g.instrument.length) record('I32', 'Esc 之後根節點的框沿四邊逐點:儀器', false, `INSTRUMENT-FAIL ${g.instrument.join(';')}`)
      else record('I32', 'Esc 之後根節點的框沿四邊逐點 2px(洋紅框,沒有一點被蓋)', g.total === 0 && g.drawn > 0, `框 [${g.rect}] 缺 ${g.total} 點${g.segs.length ? ':' + g.segs.join(' / ') : ''}`)
    }
  }

  // 步驟 6:捲動區停點的框(非試算表的就地編輯;1280 寬下右緣是勾選欄 —— 勾選後的勾選框底色與框同色、而且是有定位的格裡的內容)。
  //   停點 = B 的 `[data-datatable-scroll-stop]`(框畫在盒外的 `.dtScrollStopRing`);main 的對照組 = 中間捲動盒自己(框 = 它的 outline)。
  {
    const prevViewport = page.viewportSize()
    await page.setViewportSize({ width: 1280, height: 800 })
    await loadStory(`${BASE}/iframe.html?id=design-system-components-datatable-展示--inline-edit&viewMode=story`, '[role="row"][data-row-index="3"]')
    await page.keyboard.press('Shift')  // 鍵盤操作過 → 程式聚焦命中 :focus-visible(停點的 onFocus 據此標出框)
    const stop = await page.evaluate(() => {
      const sel = document.querySelector('[data-datatable-scroll-stop]') ? '[data-datatable-scroll-stop]' : '[data-datatable-hscroll][tabindex="0"]'
      const el = document.querySelector(sel)
      if (!el) return null
      el.focus({ preventScroll: true })
      const b = (document.querySelector('.dtScrollStopRing') ?? el).getBoundingClientRect()
      return { sel, rect: { x: b.x, y: b.y, w: b.width, h: b.height } }
    })
    if (!stop) record('I32', '捲動區停點的框沿四邊逐點:儀器', false, 'INSTRUMENT-FAIL 找不到捲動區停點(就地編輯範例在 1280 寬下應有水平溢出)')
    else {
      const g = await ringEdgeGaps(stop.rect, stop.sel)
      if (g.instrument.length) record('I32', '捲動區停點的框沿四邊逐點:儀器', false, `INSTRUMENT-FAIL ${g.instrument.join(';')}`)
      else record('I32', '捲動區停點的框沿四邊逐點 2px(洋紅框,勾選框等格內容不得蓋過)', g.total === 0 && g.drawn > 0, `框 [${g.rect}] 缺 ${g.total} 點${g.segs.length ? ':' + g.segs.join(' / ') : ''}`)
    }
    await page.evaluate(() => document.activeElement?.blur())

    /* 步驟 7(2026-12-17,BL-011):滑鼠點唯讀格 → 焦點交給捲動區停點,但**不畫框**;之後真的按了鍵才畫(同 main:滑鼠點出來的焦點瀏覽器不畫框)。
     *   修前(68f4d3867):停點是程式呼叫 focus() 拿到焦點,瀏覽器一律判 :focus-visible → 滑鼠點一下唯讀格,整個捲動區就出現焦點框
     *   (逐狀態對照 inline-edit「點第 0 格」那一格 5512 像素不同抓到)。修法:data-table.tsx focusScrollStopOnCellPointer 掛 data-pointer-focus。
     *   量法兩種結構通用:B 讀框圖層 `.dtScrollStopRing[data-visible]`;main 的對照組讀捲動盒自己 :focus-visible。全新載入、之前沒按過任何鍵。
     *   儀器:點完焦點真的在捲動區(停點或捲動盒);點的那一格是中間區的唯讀格(SKU)。對照組:修前建置這一條紅(點完就有框),main 綠。 */
    await loadStory(`${BASE}/iframe.html?id=design-system-components-datatable-展示--inline-edit&viewMode=story`, '[role="row"][data-row-index="3"]')
    const ringState = () => page.evaluate(() => {
      const a = document.activeElement
      const onStop = !!a && (a.hasAttribute('data-datatable-scroll-stop') || a.matches('[data-datatable-hscroll][tabindex="0"], [data-datatable-panel="center"][tabindex="0"]'))
      const layer = document.querySelector('.dtScrollStopRing')
      return { onStop, shown: onStop && (layer ? layer.hasAttribute('data-visible') : a.matches(':focus-visible')), where: !a || a === document.body ? 'body' : `${a.tagName.toLowerCase()}[${a.getAttribute('role') ?? ''}]` }
    })
    const ro = await page.evaluate(() => {
      const cell = document.querySelector('[data-cell-id="PRD-001:sku"]')
      const b = cell?.getBoundingClientRect()
      return b ? { x: b.left + b.width / 2, y: b.top + b.height / 2 } : null
    })
    if (!ro) record('I32', '滑鼠點唯讀格之後捲動區不畫焦點框:儀器', false, 'INSTRUMENT-FAIL 找不到唯讀的 SKU 格(PRD-001:sku)')
    else {
      await page.mouse.click(ro.x, ro.y)
      await settled()
      const clicked = await ringState()
      await page.keyboard.press('ArrowDown')
      await settled()
      const keyed = await ringState()
      if (!clicked.onStop) record('I32', '滑鼠點唯讀格之後捲動區不畫焦點框:儀器', false, `INSTRUMENT-FAIL 點完焦點不在捲動區(在 ${clicked.where})`)
      else {
        record('I32', '滑鼠點唯讀格:焦點在捲動區、不畫焦點框', !clicked.shown, clicked.shown ? '點完就出現焦點框' : '')
        record('I32', '滑鼠點唯讀格之後按 ↓:捲動區畫出焦點框', keyed.onStop && keyed.shown, keyed.onStop ? '按鍵後仍沒有焦點框' : `按鍵後焦點跑到 ${keyed.where}`)
      }
    }
    await page.evaluate(() => document.activeElement?.blur())

    /* 步驟 8(2026-12-17,BL-011):用 Tab / Shift+Tab 從表外走進來的第一站 = main 的那一站(data-table.tsx onBodyFocusIn)。
     *   範例「NoFocusableHeaderProbe」(表頭沒有控件、沒有左釘選控件、有捲動區停點、中間區每列一個頭像控件):main 往前第一站是捲動區、
     *   往回第一站是最後一列的控件。修前(68f4d3867,Tab 順序探針實測):往前第一站是第一列的頭像(停點往前永遠走不到,表身還被瀏覽器橫捲 282px);
     *   全新載入後往回第一站是停點、再往回直接離開表格(中間區的控件整段跳過)。範例「InlineEdit」往回第一站 main 是最後一列的格、修前是停點。
     *   「表身不橫捲」另外量:瀏覽器把焦點放到 DOM 第一站(畫面外的頭像)時已經替它橫捲,只把焦點轉走、不捲回去的話停點拿到焦點但表身停在 282px
     *   (2026-12-17 第一版修法就是這樣,被這一條擋下)。
     *   儀器:範例真的有停點;往前那一趟按 Tab 之前焦點在 body。對照組:修前建置三條都紅,main 三條都綠。 */
    const firstStop = async (story, key) => {
      await loadStory(`${BASE}/iframe.html?id=design-system-components-datatable-展示--${story}&viewMode=story`, '[role="row"][data-row-index="3"]')
      const hasStop = await page.evaluate(() => !!document.querySelector('[data-datatable-scroll-stop], [data-datatable-hscroll][tabindex="0"], [data-datatable-panel="center"][tabindex="0"]') && document.activeElement === document.body)
      await page.keyboard.press(key)
      await settled()
      return { hasStop, ...(await page.evaluate(() => {
        const a = document.activeElement
        const box = document.querySelector('[data-datatable-hscroll]') ?? document.querySelector('[data-datatable-panel="center"]')
        const stop = !!a && (a.hasAttribute('data-datatable-scroll-stop') || a.matches('[data-datatable-hscroll][tabindex="0"], [data-datatable-panel="center"][tabindex="0"]'))
        const row = a?.closest?.('[data-row-index]')
        return { stop, row: row ? Number(row.getAttribute('data-row-index')) : null, rows: document.querySelectorAll('[data-datatable-panel="center"] [data-row-index]').length, left: box ? box.scrollLeft : null, where: !a || a === document.body ? 'body' : `${a.tagName.toLowerCase()}[${a.getAttribute('role') ?? ''}]${row ? ` 列 ${row.getAttribute('data-row-index')}` : ''}` }
      })) }
    }
    for (const [story, key, label, want] of [
      ['no-focusable-header-probe', 'Tab', '表頭沒有控件的表,Tab 進來第一站是捲動區(表身不橫捲)', (r) => r.stop && r.left === 0],
      ['no-focusable-header-probe', 'Shift+Tab', '表頭沒有控件的表,Shift+Tab 進來第一站是最後一列的控件', (r) => !r.stop && r.row === r.rows - 1],
      ['inline-edit', 'Shift+Tab', '就地編輯的表,Shift+Tab 進來第一站是最後一列的格', (r) => !r.stop && r.row === r.rows - 1],
    ]) {
      const r = await firstStop(story, key)
      if (!r.hasStop) record('I32', `${label}:儀器`, false, 'INSTRUMENT-FAIL 範例沒有捲動區停點,或按鍵前焦點不在 body')
      else record('I32', label, want(r), `落在 ${r.where}${r.stop ? '(捲動區)' : ''},表身橫向位移 ${r.left}`)
    }
    await page.evaluate(() => document.activeElement?.blur())
    await page.setViewportSize(prevViewport)
  }

  // 被左釘選欄遮住一部分的連結。按下取得焦點到放開之間不能移動標的，鍵盤則要捲回整格。
  {
    await loadStory(firstLineUrl({ size: 'md', hug: false, width: 520, cols: ['c_link', 't_string', 't_number', 't_select', 't_bool'],
      rows: 'single', rowCount: 8, maxHeight: 200, selectable: 'multi' }), '[data-datatable-panel="center"] a[href]')
    const probe = await page.evaluateHandle(() => {
      const link = document.querySelector('[data-datatable-panel="center"] a[href]')
      const box = link?.closest('[data-datatable-hscroll]')
      if (!box) return null
      const probe = { box, link, clicked: false }
      link.addEventListener('click', e => { e.preventDefault(); probe.clicked = e.isTrusted }, { once: true })
      box.scrollLeft = 36
      return probe
    })
    await settled()
    const pos = await probe.evaluate(p => {
      if (!p) return null
      const { link, box } = p
      const edge = box.querySelector('[data-datatable-panel="left"]')?.getBoundingClientRect().right
      const r = link.getBoundingClientRect()
      const x = edge + 5, y = r.top + r.height / 2
      if (!(r.left < edge && edge < r.right && link.contains(document.elementFromPoint(x, y)))) return null
      return { x, y, before: box.scrollLeft }
    })
    if (!pos) record('I32', '釘選欄旁只露出一部分的連結能命中', false, '樣本沒有跨過釘選區邊緣')
    else {
      await page.mouse.click(pos.x, pos.y)
      await settled()
      const hit = await probe.evaluate(p => ({ clicked: p.clicked, after: p.box.scrollLeft, focused: document.activeElement === p.link }))
      record('I32', '左釘選欄旁按下連結不搬動點擊位置', hit.clicked && hit.after === pos.before,
        `收到 click ${hit.clicked}，水平捲動 ${pos.before} → ${hit.after}，連結取得焦點 ${hit.focused}`)
    }
    await probe.dispose()
  }

  // 步驟 10 (BL-360) 對話框末端的表格。步驟 8 只量進表，步驟 9 直接聚焦停點，兩者都不會經過最後勾選框 → 停點這次 Tab。
  // 單盒停點位在 DOM 最後。修前同鍵先到停點，再被 Dialog 送回首站。保留冒泡，下一鍵才進中央欄。
  {
    const label = 'Dialog 表格末端從最後勾選框按 Tab 只到捲動區'
    await loadStory(firstLineUrl({ size: 'md', hug: false, cols: ['c_link', 't_string'], rows: 'single', rowCount: 8,
      maxHeight: 200, selectable: 'multi', inDialog: true }), '[data-first-line-dialog] [role="row"][data-row-index]')
    const probe = await page.evaluateHandle(() => {
      const host = document.querySelector('[data-first-line-dialog]')
      if (!host) return null
      const dialog = host.closest('[role="dialog"]')
      const from = [...host.querySelectorAll('[data-datatable-panel="left"] [data-row-index] [role="checkbox"]')].at(-1)
      const link = host.querySelector('[data-datatable-panel="center"] a[href]')
      const stop = host.querySelector('[data-datatable-scroll-stop], [data-datatable-panel="center"][tabindex="0"]')
      const box = host.querySelector('[data-datatable-hscroll]') ?? stop
      if (!dialog || !from || !link || !stop || stop.tabIndex !== 0 || box.scrollHeight <= box.clientHeight) return null
      const last = [...dialog.querySelectorAll('button, input, a[href], [tabindex], select, textarea')]
        .filter(el => el.tabIndex >= 0 && !el.matches(':disabled') && el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden').at(-1)
      if (stop.hasAttribute('data-datatable-scroll-stop') && last !== stop) return null
      from.focus()
      if (document.activeElement !== from) return null
      const probe = { stop, link, events: [], checked: from.getAttribute('aria-checked'), from }
      window.addEventListener('keydown', e => { probe.bubbled = e.isTrusted && e.key === 'Tab' && e.target === from }, { once: true })
      const observe = e => probe.events.push(e.target === stop ? 'stop' : e.target.tagName)
      window.addEventListener('focusin', observe, true)
      probe.finish = () => window.removeEventListener('focusin', observe, true)
      return probe
    })
    if (!(await probe.evaluate(p => !!p)) || !(await settled())) {
      record('I32', label, false, 'INSTRUMENT-FAIL 未取得可捲動的 Dialog 末端表格、中心連結或最後勾選框')
    } else {
      await page.keyboard.press('Tab')
      const stable = await settled()
      const r = await probe.evaluate(({ stop, bubbled, events, from, checked }) => ({
        bubbled, events, focused: document.activeElement === stop && stop.matches(':focus-visible'), unchanged: from.getAttribute('aria-checked') === checked,
      }))
      record('I32', label, stable && r.bubbled && r.focused && r.unchanged && r.events.length === 1 && r.events[0] === 'stop',
        stable ? JSON.stringify(r) : 'INSTRUMENT-FAIL Tab 後版面沒有靜止')
      await page.keyboard.press('Tab')
      const nextStable = await settled()
      record('I32', 'Dialog 捲動區下一鍵進中央欄', nextStable && await probe.evaluate(({ link }) => document.activeElement === link),
        nextStable ? '未落在第一個連結' : 'INSTRUMENT-FAIL 第二次 Tab 後版面沒有靜止')
    }
    await probe.evaluate(p => p?.finish())
    await probe.dispose()
  }

  /* 步驟 11(2026-12-24):從頭按 Tab 走一遍,表裡每一個停得了的都到過剛好一次;Shift+Tab 走一遍 = 反過來的同一份。
   *   三組都是改成單一捲動盒之後才壞的(data-table.tsx bodyTabOrder / hasTabStopBetween):
   *   空狀態裡的按鈕不在順序裡,兩個方向都跳過;格子裡再放一張表,內層的按鈕算了兩次,往下 Tab 一直繞;
   *   內層那張表自己可勾選又要捲,勾選框全被當成排在捲動區之後,從外面 Tab 進來整段跳過。
   *   儀器:每一組該有的那幾種停點真的都在(空狀態的按鈕 / 兩張內層表各自的捲動區停點)。 */
  {
    const walkAll = async (key) => {
      await page.evaluate(() => document.activeElement?.blur())
      const seen = []
      while (seen.length < 80) {
        await page.keyboard.press(key)
        await settled()
        const at = await page.evaluate(() => (document.activeElement === document.body ? -1 : window.__tabStops.indexOf(document.activeElement)))
        if (at < 0 && (await page.evaluate(() => document.activeElement === document.body))) break
        if (seen.push(at) !== new Set(seen).size) break
      }
      return seen
    }
    for (const [label, cfg, ready, stops] of [
      ['空表格(空狀態有按鈕、要橫捲)', { cols: ['t_string', 't_number', 't_select', 't_bool'], width: 420, rowCount: 0, emptyAction: true }, '[data-datatable-empty] button', { '[data-datatable-empty] button': 1, '[data-datatable-scroll-stop]': 1 }],
      ['格子裡的表格(可勾選、要捲、每列有按鈕)', { cols: ['t_string', 'c_inner_tabs'], width: 420, rowCount: 2, actions: 1, selectable: 'multi' }, '[data-first-line-inner] [data-row-index="1"]', { '[data-first-line-inner] [data-datatable-scroll-stop]': 2, '[data-datatable-scroll-stop]': 3, '[data-first-line-inner] [data-row-actions] button': 4 }],
    ]) {
      await loadStory(firstLineUrl({ size: 'md', hug: false, rows: 'single', ...cfg }), ready)
      const missing = await page.evaluate((stops) => {
        window.__tabStops = [...document.querySelectorAll('[data-first-line-fixture] :is(a[href], button, input, select, textarea, [tabindex])')]
          .filter((el) => el.tabIndex >= 0 && !el.matches(':disabled') && !el.closest('[inert], [aria-hidden="true"]') && el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden')
        return Object.entries(stops).filter(([sel, n]) => window.__tabStops.filter((el) => el.matches(sel)).length !== n).map(([sel]) => sel)
      }, stops)
      if (missing.length) { record('I32', `Tab 走一遍:${label}:儀器`, false, `INSTRUMENT-FAIL 停點數不對:${missing.join('、')}`); continue }
      const total = await page.evaluate(() => window.__tabStops.length)
      const names = (list) => page.evaluate((list) => list.map((i) => { const el = window.__tabStops[i]; return el ? (el.getAttribute('aria-label') ?? el.textContent ?? el.tagName).trim().slice(0, 16) : '不在表裡' }), list)
      const forward = await walkAll('Tab')
      const backward = await walkAll('Shift+Tab')
      const skipped = [...Array(total).keys()].filter((i) => !forward.includes(i))
      record('I32', `Tab 走一遍:${label}每一站剛好到一次`, forward.length === total && !skipped.length && !forward.includes(-1),
        `${total} 站走到 ${forward.length} 站;跳過 ${JSON.stringify(await names(skipped))};最後停在 ${JSON.stringify(await names(forward.slice(-1)))}`)
      record('I32', `Shift+Tab 走一遍:${label}是反過來的同一份`, backward.length === total && backward.every((i, k) => i === forward[total - 1 - k]),
        `${total} 站走到 ${backward.length} 站;順序 ${JSON.stringify(await names(backward))}`)
    }
    await page.evaluate(() => document.activeElement?.blur())
  }

  /* 步驟 4、5(2026-09-26,M37「有游標」要量的是「游標格此刻畫得出來」,不是「id 還有值」):
   *   4. 游標所在的列被篩掉 → 游標清掉;Tab 進表從第一列重新起算,仍恰好一個框。
   *      修前:id 留著、格不在列模型裡 → 格上沒框、根節點也不畫(`hasCellCursor` 讀 id 非空)= 鍵盤聚焦零指示。
   *      儀器:先證明篩選前游標真的在第 0 列、篩選後第 0 列已換成別列(列模型真的變了)、Tab 之後焦點真的在根節點。
   *   5. 虛擬捲動:點第 0 列後按 ↓ 25 次 → 游標格必須掛在 DOM 上、而且整格在捲動區可視範圍內。
   *      修前:格走到畫面外就卸載,`[data-selected-cell-id]` 0 個。
   *      儀器:先證明這則 story 真的在虛擬捲動(列數 60 > 30、限高),否則第 5 步量不到要守的事。 */
  const CURSOR_URL = `${BASE}/iframe.html?id=design-system-components-datatable-展示--spreadsheet-cursor-contract&viewMode=story`
  await loadStory(CURSOR_URL, SHEET_READY)
  const firstCellIdAt = (r) => page.evaluate((r) => document.querySelector(`[role="row"][data-row-index="${r}"] [data-cell-id]`)?.getAttribute('data-cell-id') ?? null, r)
  const cursorRowOf = (cellId) => (cellId ? cellId.slice(0, cellId.lastIndexOf(':')) : null)
  {
    const c0 = await sheetCellBox(await sheetCellId(0, 1))
    const row0 = cursorRowOf(await firstCellIdAt(0))
    if (!c0 || !row0) record('I32', '篩掉游標列:儀器', false, 'INSTRUMENT-FAIL 找不到第 0 列 Product 格')
    else {
      await page.mouse.click(c0.x + c0.width / 2, c0.y + c0.height / 2)
      ok = await settled()
      const before = await readFocus()
      const filter = page.locator('[data-sheet-filter]')
      await filter.fill('#2')
      ok = (await settled()) && ok
      const row0After = cursorRowOf(await firstCellIdAt(0))
      const instrument = []
      if (!ok) instrument.push('互動後版面沒有靜止')
      if (cursorRowOf(before.cursor) !== row0) instrument.push(`篩選前游標不在第 0 列(${before.cursor})`)
      if (!row0After || row0After === row0) instrument.push('篩選後第 0 列沒換(列模型沒變,量不到要守的事)')
      if (instrument.length) record('I32', '篩掉游標列:儀器', false, `INSTRUMENT-FAIL ${instrument.join(';')}`)
      else {
        const dangling = await page.evaluate(() => document.querySelectorAll('[data-selected-cell-id]').length)
        record('I32', '篩掉游標列:游標框不留在畫面上(列不在了)', dangling === 0, `框數 ${dangling}`)
        await page.keyboard.press('Tab')  // 篩選框 → 表格根節點(根節點在它的子孫之前)
        ok = await settled()
        const back = await readFocus()
        if (!ok || !back.rootFocused || !back.rootFocusVisible) record('I32', '篩掉游標列後 Tab 進表:儀器', false, `INSTRUMENT-FAIL ${!ok ? '互動後版面沒有靜止' : '焦點沒有落在表格根節點 / 沒命中 :focus-visible'}`)
        else {
          record('I32', `篩掉游標列後 Tab 進表:游標從第一列重新起算(${back.cursor})`, cursorRowOf(back.cursor) === row0After && back.ringOnCell, describe(back))
          record('I32', '篩掉游標列後 Tab 進表:恰好一個焦點框(不是零指示)', back.rings === 1 && back.ringDrawn && !back.rootDrawn, describe(back))
        }
      }
    }
  }
  {
    await loadStory(CURSOR_URL, SHEET_READY)
    const virtual = await page.evaluate(() => {
      const rows = document.querySelectorAll('[role="row"][data-row-index]').length
      const body = document.querySelector('[data-datatable-hscroll]')
      return { renderedRows: rows, scrollable: !!body && body.scrollHeight > body.clientHeight + 1 }
    })
    const c0 = await sheetCellBox(await sheetCellId(0, 1))
    if (!c0 || !virtual.scrollable || virtual.renderedRows >= 60) record('I32', '虛擬捲動下游標格捲進可視範圍:儀器', false, `INSTRUMENT-FAIL ${!c0 ? '找不到第 0 列 Product 格' : `story 不在虛擬捲動(渲染列 ${virtual.renderedRows} / 可捲 ${virtual.scrollable})`}`)
    else {
      await page.mouse.click(c0.x + c0.width / 2, c0.y + c0.height / 2)
      ok = await settled()
      for (let i = 0; i < 25; i++) { await page.keyboard.press('ArrowDown'); ok = (await settled()) && ok }
      const f = await readFocus()
      const geometry = await page.evaluate(() => {
        const ring = document.querySelector('[data-selected-cell-id]')
        const id = ring?.getAttribute('data-selected-cell-id')
        const cell = id ? document.querySelector(`[data-cell-id="${CSS.escape(id)}"]`) : null
        const body = document.querySelector('[data-datatable-hscroll]')
        if (!cell || !body) return { mounted: !!cell, inView: false }
        const c = cell.getBoundingClientRect(), b = body.getBoundingClientRect()
        return { mounted: true, inView: c.top >= b.top - 0.5 && c.bottom <= b.bottom + 0.5, cellTop: c.top, bodyTop: b.top, bodyBottom: b.bottom }
      })
      if (!ok) record('I32', '虛擬捲動下游標格捲進可視範圍:儀器', false, 'INSTRUMENT-FAIL 互動後版面沒有靜止')
      else {
        record('I32', '虛擬捲動:↓ 25 次後游標格仍掛在 DOM 上、且有框', geometry.mounted && f.rings === 1 && f.ringOnCell, JSON.stringify({ ...geometry, cursor: f.cursor }))
        record('I32', '虛擬捲動:游標格整格在捲動區可視範圍內', geometry.inView, JSON.stringify(geometry))
      }
    }
  }

  // 步驟 6(2026-11-26,workspace F 組 F3):表格祖先帶 `transform: translateZ(0)`(AppShell portalContainer 舞台、DS Dialog 進場動畫同類)
  // → 格游標框仍 = 那一格(±1px)。互動圖層是 position:fixed inset:0,祖先帶 transform 時定位基準換成那個祖先;修前用視窗座標,
  // 實測格子在 (1051,171)、框畫在 (1307,201)(偏出祖先原點 +256 / +30)。修法:lib/fixed-layer-origin.ts originFromInsetLayer。
  // 儀器:先證明位移真的生效(格子左緣離視窗左緣 > 200px),否則量的是沒有祖先的情況(空轉 → 紅)。
  await loadStory(SHEET_URL, SHEET_READY)
  await page.addStyleTag({ content: '#storybook-root{transform:translateZ(0);margin:30px 0 0 240px}' })
  ok = await settled()
  const shifted = await sheetCellBox(await sheetCellId(0, 1))
  if (!ok || !shifted || shifted.x <= 200) record('I32', '祖先帶 translateZ(0):儀器', false, `INSTRUMENT-FAIL ${!ok ? '加祖先樣式後版面沒有靜止' : !shifted ? '找不到第 0 列 Product 格' : `格子左緣 ${shifted.x}px —— 位移沒生效`}`)
  else {
    await page.mouse.click(shifted.x + shifted.width / 2, shifted.y + shifted.height / 2)
    ok = await settled()
    const m = await page.evaluate(() => {
      const ring = document.querySelector('[data-selected-cell-id]')
      const id = ring?.getAttribute('data-selected-cell-id')
      const cell = id ? document.querySelector(`[data-cell-id="${CSS.escape(id)}"]`) : null
      const rb = ring?.getBoundingClientRect(), cb = cell?.getBoundingClientRect()
      return rb && cb ? { id, dx: rb.x - cb.x, dy: rb.y - cb.y, dw: rb.width - cb.width, dh: rb.height - cb.height } : { id: id ?? null, err: ring ? '找不到格游標對應的格' : '沒有格游標框' }
    })
    if (!ok || m.err) record('I32', '祖先帶 translateZ(0):儀器', false, `INSTRUMENT-FAIL ${!ok ? '點格後版面沒有靜止' : m.err}`)
    else record('I32', '祖先帶 translateZ(0):格游標框 = 那一格(左上與寬高差都 ≤ 1px)',
      Math.abs(m.dx) <= 1 && Math.abs(m.dy) <= 1 && Math.abs(m.dw) <= 1 && Math.abs(m.dh) <= 1, JSON.stringify(m))
  }

  // 步驟 7(BL-1308,2026-12-26):格游標框、滑過框畫著時,旁邊的內容把表格推走(沒有捲動,視窗與表格外框都沒變大小)→ 框還在格上。
  // 修前框停在舊位置(上方多 15px 就差 15px)。對照組:同一頁把 IntersectionObserver 換成不動作的,框必須離開格,否則這一步沒量到東西。
  for (const [name, css] of [['上方多 15px', 'padding-top:15px'], ['往右推 40px', 'position:relative;left:40px']]) for (const broken of [false, true]) {
    await loadStory(SHEET_URL, SHEET_READY)
    if (broken) await page.evaluate(() => { window.IntersectionObserver = class { observe() {} disconnect() {} unobserve() {} takeRecords() { return [] } } })
    const at = await sheetCellBox(await sheetCellId(0, 1)), over = await sheetCellBox(await sheetCellId(2, 2))
    await page.mouse.click(at.x + at.width / 2, at.y + at.height / 2)
    // 靠右下:推 15 / 40px 之後指標仍在同一格上
    await page.mouse.move(over.x + over.width - 6, over.y + over.height - 6)
    ok = await settled()
    const offsets = () => page.evaluate(() => {
      const ring = document.querySelector('[data-selected-cell-id]')
      const layer = ring?.closest('[data-data-table-outer] > [aria-hidden]')
      const cells = [...document.querySelectorAll('[data-cell-id]')].map((el) => el.getBoundingClientRect())
      const frames = layer ? [...layer.querySelectorAll('*')].filter((el) => getComputedStyle(el).outlineStyle !== 'none').map((el) => el.getBoundingClientRect()) : []
      return frames.map((f) => Math.min(...cells.map((c) => Math.max(Math.abs(c.x - f.x), Math.abs(c.y - f.y), Math.abs(c.width - f.width), Math.abs(c.height - f.height)))))
    })
    const before = await offsets()
    await page.evaluate((c) => { document.querySelector('#storybook-root').style.cssText += `;${c}` }, css)
    ok = (await settled()) && ok
    const now = await sheetCellBox(await sheetCellId(0, 1)), after = await offsets()
    const pushed = Math.abs(now.x - at.x) + Math.abs(now.y - at.y)
    if (!ok || before.length !== 2 || before.some((v) => v > 1) || pushed < 10) record('I32', `${name}:儀器`, false, `INSTRUMENT-FAIL ${JSON.stringify({ ok, before, pushed })}`)
    else if (broken) record('I32', `${name}、對照組(看不到移動)→ 量得到框離開格`, after.some((v) => v > 1), JSON.stringify(after))
    else record('I32', `${name} → 格游標框與滑過框都跟著格(差 ≤ 1px)`, after.length === 2 && after.every((v) => v <= 1), JSON.stringify(after))
  }
}

/* ── I33:試算表模式點任何格,格游標都跟過去(2026-09-26,user 同意 R21 第 5 題 (c))──────────
 * 要保證的性質(逐字):點唯讀格、開關格的空白處、連結格的空白處,格游標(`[data-selected-cell-id]`)都移到
 * 被點的那一格,之後按 ↓ 從**新位置**往下走;點開關格空白處**第一下**不得切換值(已選的格再點一下切換,2026-11-27 起,下方「I33 續」)、
 * 點連結格空白處不得開連結;
 * 唯讀格再點一次不進編輯(沒有可進的編輯)。滑過樣式不在本條範圍(不變)。
 * SSOT:data-table.spec.md「試算表模式」段(W3C APG grid:每一格都可聚焦,不論能不能編輯)。
 * 修前:只有「可編輯、非開關、非連結」的格掛點擊,三者點了游標都留在原格,↓ 從舊位置走(R21 實測)。
 * 儀器對照:(1) 同一流程點可編輯格 Product 必須移動 —— 否則儀器根本沒在量點擊;
 *   (2) 起點游標先放在第 0 列 Product,「移到那一格」才分得出「本來就在那一格」;
 *   (3) 點擊落點用 elementFromPoint 證明屬於那一格、而且不在任何互動控件裡(勾選框 / 連結 / 按鈕),找不到 = 儀器失效。
 * 對照組:`--build=` 指向修前的建置,唯讀 / 開關空白 / 連結空白三格必紅,可編輯格那格照綠。 */
for (const [label, r, c, kind] of [
  ['唯讀格 SKU', 2, 0, 'readonly'],
  ['開關格的空白處', 1, 4, 'switch'],
  ['連結格的空白處', 2, 5, 'link'],
  ['可編輯格 Product(儀器對照:這格修前修後都要移動)', 2, 1, 'control'],
]) {
  await loadStory(SHEET_URL, SHEET_READY)
  const startId = await sheetCellId(0, 1)
  const start = await sheetCellBox(startId)
  const targetId = await sheetCellId(r, c)
  const belowId = await sheetCellId(r + 1, c)
  if (!start || !startId || !targetId || !belowId) { record('I33', `${label}:儀器`, false, 'INSTRUMENT-FAIL 找不到起點格 / 目標格 / 下一列同欄的格'); continue }
  await page.mouse.click(start.x + start.width / 2, start.y + start.height / 2)
  let ok = await settled()
  const cursorOf = () => page.evaluate(() => document.querySelector('[data-selected-cell-id]')?.getAttribute('data-selected-cell-id') ?? null)
  const startCursor = await cursorOf()
  // 目標格裡找一個「屬於那一格、不在互動控件裡」的落點(由右往左掃;開關與連結的控件靠左,空白在右)
  // **連結格另算**(2026-10-13,待辦總帳 Q3a):要驗的是「看起來空白的地方」—— 取網址文字**畫出來的範圍**右邊、鉛筆左邊的正中間,
  // 不看那一點的 DOM 是不是連結元素。修前的挑法(「不在任何連結元素裡的點」)永遠挑不到「看起來空白、其實還在連結盒裡」的那一段
  // (連結是 block、撐滿整格),所以閘一直綠 —— 拿「不在連結元素裡」代替了「看起來是空白」(M37)。對照組 7777b61c 必紅(點下去開連結)。
  const point = await page.evaluate(([id, kind]) => {
    const cell = document.querySelector(`[data-cell-id="${CSS.escape(id)}"]`)
    if (!cell) return null
    const b = cell.getBoundingClientRect()
    if (kind === 'link') {
      const a = cell.querySelector('a[href]')
      const pencil = cell.querySelector('[data-link-edit-entry] button, button[aria-label="編輯連結"]')
      if (!a || !pencil) return null
      const walker = document.createTreeWalker(a, NodeFilter.SHOW_TEXT)
      let right = -Infinity
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        if (!n.textContent.trim()) continue
        const range = document.createRange(); range.selectNodeContents(n); right = Math.max(right, range.getBoundingClientRect().right)
      }
      const pl = pencil.getBoundingClientRect().left
      if (!Number.isFinite(right) || pl - right < 8) return null
      return { x: (right + 2 + pl - 2) / 2, y: b.y + b.height / 2 }
    }
    const interactive = 'a[href], button, input, textarea, select, [role="checkbox"], [role="switch"], [role="combobox"]'
    for (const y of [b.y + b.height / 2, b.y + 4, b.y + b.height - 4]) {
      for (let x = b.x + b.width - 6; x > b.x + 3; x -= 2) {
        const el = document.elementFromPoint(x, y)
        if (el && cell.contains(el) && !el.closest(interactive)) return { x, y }
      }
    }
    return null
  }, [targetId, kind])
  const checkedOf = () => page.evaluate((id) => document.querySelector(`[data-cell-id="${CSS.escape(id)}"] [role="checkbox"]`)?.getAttribute('aria-checked') ?? null, targetId)
  const checkedBefore = await checkedOf()
  const urlBefore = page.url()
  const pagesBefore = page.context().pages().length
  const instrument = []
  if (!ok) instrument.push('點起點格後版面沒有靜止')
  if (startCursor !== startId) instrument.push(`起點格游標應在 ${startId},實得 ${startCursor}`)
  if (!point) instrument.push(`在 ${targetId} 裡找不到不屬於互動控件的落點`)
  if (kind === 'switch' && checkedBefore == null) instrument.push('開關格裡找不到勾選框(量不到「值不變」)')
  if (instrument.length) { record('I33', `${label}:儀器`, false, `INSTRUMENT-FAIL ${instrument.join(';')}`); continue }
  await page.mouse.click(point.x, point.y)
  ok = await settled()
  const afterClick = await cursorOf()
  if (!ok) { record('I33', `${label}:儀器`, false, 'INSTRUMENT-FAIL 點擊後版面沒有靜止'); continue }
  record('I33', `${label}:點下去格游標移到 ${targetId}`, afterClick === targetId, `起點 ${startCursor} → 點後 ${afterClick}`)
  if (kind === 'switch') record('I33', `${label}:點空白處不切換值`, (await checkedOf()) === checkedBefore, `aria-checked ${checkedBefore} → ${await checkedOf()}`)
  if (kind === 'link') record('I33', `${label}:點空白處不開連結`, page.url() === urlBefore && page.context().pages().length === pagesBefore, `頁數 ${pagesBefore} → ${page.context().pages().length}`)
  if (kind === 'readonly') {
    await page.mouse.click(point.x, point.y)
    ok = await settled()
    const editors = await page.evaluate(() => document.querySelectorAll('[data-active-editor-host], [data-field-mode="edit"]').length)
    record('I33', `${label}:再點一次不進編輯、游標留在原格`, ok && editors === 0 && (await cursorOf()) === targetId, `編輯器 ${editors} 個,游標 ${await cursorOf()}`)
  }
  await page.keyboard.press('ArrowDown')
  ok = await settled()
  const afterDown = await cursorOf()
  record('I33', `${label}:之後按 ↓ 從新位置往下走(→ ${belowId})`, ok && afterDown === belowId, `↓ 後 ${afterDown}`)
}

/* I33 續:開關格(布林格)**已選的格再點空白處 = 切換**(2026-11-27,data-table.spec.md「格的主要動作:整格是點擊範圍」;
 * 取代 2026-09-26「boolean 再點一次:沒有可進的編輯,游標留在原格」)。
 * 要保證的性質(逐字):試算表模式點布林格的空白處,第一下只選格(值不變,上面那條);同一處再點一下切換值並送出,再點一下又切回來。
 * 儀器對照:(1) 第一下之後格游標真的在這一格(否則第二下量的是「沒選中」的那一下);(2) 落點在勾選框的盒子外面至少 6px
 *   —— 證明點的是空白處,不是勾選框本身(那條「點控件一下就切換」由 I44 量);(3) 讀得到 aria-checked。
 * 對照組:test-data-table-invariants.mjs 注入 `[data-bool-stretch]::before{display:none}`(= 修前:空白處不是勾選框的範圍)→ 本條必紅。 */
{
  await loadStory(SHEET_URL, SHEET_READY)
  const targetId = await sheetCellId(1, 4)
  const geo = targetId ? await page.evaluate((id) => {
    const cell = document.querySelector(`[data-cell-id="${CSS.escape(id)}"]`)
    const box = cell?.querySelector('[role="checkbox"]')?.getBoundingClientRect()
    if (!cell || !box) return null
    const b = cell.getBoundingClientRect()
    const x = b.right - 6
    return { x, y: b.top + b.height / 2, gap: x - box.right }
  }, targetId) : null
  const checkedOf = () => page.evaluate((id) => document.querySelector(`[data-cell-id="${CSS.escape(id)}"] [role="checkbox"]`)?.getAttribute('aria-checked') ?? null, targetId)
  const cursorOf = () => page.evaluate(() => document.querySelector('[data-selected-cell-id]')?.getAttribute('data-selected-cell-id') ?? null)
  if (!geo || geo.gap < 6) record('I33', '開關格已選再點:儀器', false, `INSTRUMENT-FAIL 找不到開關格或空白處離勾選框不到 6px(${JSON.stringify({ targetId, geo })})`)
  else {
    const v0 = await checkedOf()
    await page.mouse.click(geo.x, geo.y)
    let ok = await settled()
    const c1 = await cursorOf(); const v1 = await checkedOf()
    if (!ok || c1 !== targetId || v0 == null) record('I33', '開關格已選再點:儀器', false, `INSTRUMENT-FAIL 第一下之後格游標不在 ${targetId}(${c1})或讀不到值(${v0})`)
    else {
      await page.mouse.click(geo.x, geo.y)
      ok = await settled()
      const v2 = await checkedOf()
      record('I33', '開關格已選的格再點空白處 → 切換值', ok && v1 === v0 && v2 != null && v2 !== v1, `aria-checked ${v0} →(第一下)${v1} →(第二下)${v2}`)
      await page.mouse.click(geo.x, geo.y)
      ok = await settled()
      const v3 = await checkedOf()
      record('I33', '開關格再點一下 → 又切回來(格已選中,每一下都切換)', ok && v3 === v1, `aria-checked ${v2} → ${v3}`)
    }
  }
  console.log('\n--- I33 試算表點格(含已選再點切換)---')
  console.log([...passes, ...failures].filter((l) => l.includes(' I33 | ')).join('\n'))
}

/* ── I34:勾選格整格可點(2026-09-29,待辦總帳 N13 ②)──────────────────────────────────────
 * 要保證的性質(逐字):選取欄的列身格,點在勾選框**之外**的格內空白處也會切換這一列的選取(容器 div 掛 onClick + cursor-pointer,
 * `hit-area-canonical.md` 對照表第 13 列「整格(約 40px)」;2026-09-24 曾拿「懸停回饋形狀 ≡ 命中區」把 onClick 拿掉,查四家一手 0/4 成立,當天改回)。
 * SSOT:data-table.spec.md「L2 Selection」+ hit-area-canonical.md 第 13 列。
 * 儀器對照:(1) 落點用 elementFromPoint 證明屬於那一格、且不在勾選框 / 任何控件裡,找不到 = 儀器失效;
 *   (2) 點勾選框本身必須切回來(證明狀態讀得到、勾選框自己沒壞);(3) 點旁邊的資料格不得切換(證明不是「點哪裡都選」)。
 * 對照組:test-data-table-invariants.mjs 在建置複本注入 `[data-column-id="__select__"]{pointer-events:none}`(子代 auto)
 *   = 空白處點不到容器 → 必紅。 */
{
  const SEL_STORY = `${BASE}/iframe.html?id=design-system-components-datatable-展示--selection-keyboard-and-shift&viewMode=story`
  const SEL_CELL = '[role="row"][data-row-index="1"] [data-column-id="__select__"]'
  await loadStory(SEL_STORY, SEL_CELL)
  const geo = await page.evaluate((sel) => {
    const cell = document.querySelector(sel)
    const box = cell?.querySelector('[role="checkbox"]')
    if (!cell || !box) return null
    const c = cell.getBoundingClientRect(); const b = box.getBoundingClientRect()
    const interactive = 'button, a[href], input, [role="checkbox"], [role="radio"]'
    let blank = null
    for (let x = c.left + 3; x < b.left - 1; x += 1) {
      const y = c.top + c.height / 2
      const el = document.elementFromPoint(x, y)
      if (el && cell.contains(el) && !el.closest(interactive)) { blank = { x, y }; break }
    }
    // 對照用的資料格:同一個 data-row-index 的任一個不是選取欄的格。選取欄住在凍結區,凍結區與中央區各自渲染自己的
    // [role="row"](同一個 data-row-index),所以不能只在選取格自己的 row 裡找。
    const rowIndex = cell.closest('[role="row"]')?.getAttribute('data-row-index')
    const dataCell = rowIndex == null ? null
      : document.querySelector(`[role="row"][data-row-index="${rowIndex}"] :is([role="cell"], [role="gridcell"]):not([data-column-id="__select__"])`)?.getBoundingClientRect()
    return { cell: { w: c.width, h: c.height }, box: { x: b.left + b.width / 2, y: b.top + b.height / 2, w: b.width }, blank,
      data: dataCell ? { x: dataCell.left + dataCell.width / 2, y: dataCell.top + dataCell.height / 2 } : null }
  }, SEL_CELL)
  const checked = () => page.evaluate((sel) => document.querySelector(`${sel} [role="checkbox"]`)?.getAttribute('aria-checked') ?? null, SEL_CELL)
  const before = await checked()
  if (!geo || !geo.blank || !geo.data || before !== 'false') {
    record('I34', '儀器', false, `INSTRUMENT-FAIL 找不到勾選格 / 格內勾選框以外的空白落點 / 旁邊的資料格,或起始狀態不是未勾(${JSON.stringify({ geo, before })})`)
  } else {
    await page.mouse.click(geo.blank.x, geo.blank.y)
    let ok = await settled()
    const afterBlank = await checked()
    record('I34', `勾選格空白處(x=${geo.blank.x.toFixed(1)},勾選框左緣外 ${(geo.box.x - geo.box.w / 2 - geo.blank.x).toFixed(1)}px)點下去 → 這一列勾起來`, ok && afterBlank === 'true', `aria-checked ${before} → ${afterBlank}`)
    await page.mouse.click(geo.box.x, geo.box.y)
    ok = await settled()
    const afterBox = await checked()
    record('I34', '對照:點勾選框本身 → 切回未勾(狀態讀得到、勾選框沒壞)', ok && afterBox === 'false', `aria-checked ${afterBlank} → ${afterBox}`)
    await page.mouse.click(geo.data.x, geo.data.y)
    ok = await settled()
    const afterData = await checked()
    record('I34', '對照:點旁邊的資料格 → 不切換(不是點哪裡都選)', ok && afterData === 'false', `aria-checked ${afterBox} → ${afterData}`)
    await page.mouse.move(0, 0)
  }
}

/* ── I60:列勾選框的 Space 放開才切換(2026-12-13,BL-483)──────────────────────────────────────
 * 要保證的性質(逐字):焦點在列勾選框上,Space 按住不放(含連發)不切換、放開才切換;Shift+Space 同一個時機(放開時從錨點列擴選到這一列);
 *   按下後焦點離開、在別處放開不切換。對齊 DS 自己的 Checkbox / Switch(Radix 按鈕,瀏覽器原生放開才補 click)。
 * SSOT:data-table.spec.md「L2 Selection」八、a11y 預設 鍵盤那一條;「與標竿的差異」鍵盤選取列。
 * 儀器對照:每一條先讀「之前」的值,讀不到 / 起始不是未勾 = 儀器失效;放開那一條必須真的翻面(證明按鍵送得進去、狀態讀得到),
 *   「按住不切換」才有意義。對照組 = 「按住不放時不切換」本身:修前(按下就切換)的建置必紅 —— 2026-12-13 以 main 0aceb220 的建置實跑過
 *   (BL-483 回報);test-data-table-invariants.mjs 在建置複本注入「Space 按下就在列勾選框上補一次 click」(= 修前的形狀)→ 必紅(㉛)。
 *   第 3 條的對照組另有 ㉜:注入「沒收到按下、只收到放開的那一顆列勾選框也補 click」(= 拿掉 armed 判斷)→ 第 3 條必紅。 */
{
  const SEL_STORY = `${BASE}/iframe.html?id=design-system-components-datatable-展示--selection-keyboard-and-shift&viewMode=story`
  const box = (i) => `[role="row"][data-row-index="${i}"] [data-column-id="__select__"] [role="checkbox"]`
  await loadStory(SEL_STORY, box(5))
  const checkedOf = (i) => page.evaluate((sel) => document.querySelector(sel)?.getAttribute('aria-checked') ?? null, box(i))
  const states = async () => [await checkedOf(1), await checkedOf(2), await checkedOf(3), await checkedOf(5)]
  const before = await states()
  if (before.some((v) => v !== 'false')) {
    record('I60', '儀器', false, `INSTRUMENT-FAIL 列 1 / 2 / 3 / 5 的勾選框讀不到或起始不是未勾(${JSON.stringify(before)})`)
  } else {
    // (1) 單獨 Space:按下(第一下)→ 連發兩下 → 放開
    await page.focus(box(1))
    await page.keyboard.down('Space'); let ok = await settled()
    const heldFirst = await checkedOf(1)
    await page.keyboard.down('Space'); await page.keyboard.down('Space'); ok = (await settled()) && ok // 第二、三下 = 按住不放的連發(repeat)
    const heldRepeat = await checkedOf(1)
    await page.keyboard.up('Space'); ok = (await settled()) && ok
    const released = await checkedOf(1)
    record('I60', '對照:按住 Space 不放(含連發)不切換', ok && heldFirst === 'false' && heldRepeat === 'false', `按下後 ${heldFirst}、連發後 ${heldRepeat}(應都是 false)`)
    record('I60', '放開 Space → 這一列勾起來', ok && released === 'true', `aria-checked false → ${released}`)
    // (2) Shift+Space:錨點 = 列 1(上一步),焦點到列 3,按住時列 2 / 3 不變,放開後 1–3 全勾
    await page.focus(box(3))
    await page.keyboard.down('Shift'); await page.keyboard.down('Space'); ok = (await settled()) && ok
    const heldShift = [await checkedOf(2), await checkedOf(3)]
    await page.keyboard.up('Space'); ok = (await settled()) && ok
    await page.keyboard.up('Shift')
    const afterShift = [await checkedOf(1), await checkedOf(2), await checkedOf(3)]
    record('I60', 'Shift+Space 按住時不擴選(列 2 / 3 不變)', ok && heldShift.every((v) => v === 'false'), `列 2 / 3:${JSON.stringify(heldShift)}`)
    record('I60', 'Shift+Space 放開 → 從錨點列 1 擴選到列 3', ok && afterShift.every((v) => v === 'true'), `列 1 / 2 / 3:${JSON.stringify(afterShift)}`)
    // (3) 按下後焦點離開(Tab),在別處放開 → 原本那一列不切換,**接到焦點的那一格也不切換**(同原生按鈕:沒收到按下的那一顆,只收到放開也不補 click)。
    //   2026-12-13 規格核對必修 3:原本只看第 5 列,可是放開那一下落在 Tab 之後的焦點上(這則 story 是第 6 列的勾選框),
    //   拿掉 armed 判斷 = 第 6 列被勾、第 5 列不動 → 原判定全綠。所以改成:焦點必須真的落在另一顆列勾選框上(否則這條是空話 = 儀器失效),
    //   而且放開前後**全部**列勾選框的狀態一模一樣。對照組 = test-data-table-invariants.mjs ㉜(注入「只收到放開的那一顆也補 click」)→ 必紅。
    const allBoxes = () => page.evaluate(() => [...document.querySelectorAll('[role="row"][data-row-index] [data-column-id="__select__"] [role="checkbox"]')]
      .map((el) => `${el.closest('[data-row-index]').getAttribute('data-row-index')}:${el.getAttribute('aria-checked')}`).join(' '))
    await page.focus(box(5))
    await page.keyboard.down('Space'); await page.keyboard.press('Tab'); ok = (await settled()) && ok
    const landed = await page.evaluate((sel) => {
      const a = document.activeElement
      const onRowBox = !!a?.matches?.('[role="row"][data-row-index] [data-column-id="__select__"] [role="checkbox"]')
      return { movedAway: a !== document.querySelector(sel), onRowBox, row: onRowBox ? a.closest('[data-row-index]').getAttribute('data-row-index') : null }
    }, box(5))
    const beforeUp = await allBoxes()
    await page.keyboard.up('Space'); ok = (await settled()) && ok
    const afterUp = await allBoxes()
    // 分兩條記:㉛(按下就 click)會讓第 5 列在按下時就勾起來、紅在「原本那一列」;「接到焦點的那一格」只比放開前後,㉛ 不會讓它紅 → ㉜ 的紅才算數。
    record('I60', '按下 Space 後焦點離開、在別處放開 → 原本那一列不切換', ok && landed.movedAway && /(^| )5:false( |$)/.test(afterUp), `焦點離開 ${landed.movedAway};放開後 ${afterUp}`)
    if (!landed.onRowBox) record('I60', '按下 Space 後焦點離開、在別處放開 → 接到焦點的那一格(與其他列)不切換', false, `INSTRUMENT-FAIL Tab 之後焦點沒落在另一顆列勾選框上(${JSON.stringify(landed)}),這條量不到`)
    else record('I60', '按下 Space 後焦點離開、在別處放開 → 接到焦點的那一格(與其他列)不切換', ok && beforeUp === afterUp, `焦點落在第 ${landed.row} 列;放開前 ${beforeUp} / 放開後 ${afterUp}`)
  }
}

/* ── I64–I66、I70、I71:表格跟外面的關係(2026-12-24)──────────────────────────────────────────────────
 * 直接在範例頁上改根節點的樣式、加產品會放的東西,量「點到誰」與真的畫出來的樣式。每一條帶一個拿掉修正的對照,對照要紅。 */
const FRAME_URL = `${BASE}/iframe.html?id=design-system-components-datatable-展示--pinned-columns&viewMode=story`
const frameRead = (style, control, read) => page.evaluate(async ({ style, control, read }) => {
  const root = document.querySelector('[data-data-table-outer]'); const before = root.getAttribute('style') ?? ''
  const sheet = document.createElement('style'); sheet.textContent = control ?? ''; document.head.append(sheet)
  Object.assign(root.style, style); root.scrollIntoView({ block: 'start' })
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
  const out = (0, eval)(`(${read})`)(root)
  sheet.remove(); root.setAttribute('style', before)
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
  return out
}, { style, control, read: String(read) })
// I64:根節點被壓得比內容矮(父層高度不夠 / 產品給了高度或上限)→ 內容裁在外框裡,外框下面的東西點得到(data-table.spec.md「二、高度模式」)
await loadStory(FRAME_URL, '[role="row"]')
{
  const spill = (root) => { const r = root.getBoundingClientRect(); return { h: r.height, below: [0.1, 0.5, 0.9].map((k) => root.contains(document.elementFromPoint(r.x + r.width * k, r.bottom + 12))) } }
  for (const [name, style] of [['height', { height: '120px' }], ['max-height', { maxHeight: '120px' }]]) {
    const ok = await frameRead(style, null, spill)
    record('I64', `${name} 壓到 120px:外框下面 12px 點到的不是表格`, Math.abs(ok.h - 120) < 1 && ok.below.every((x) => !x), JSON.stringify(ok))
  }
  const bad = await frameRead({ height: '120px' }, '[data-data-table-outer] > * { flex-shrink: 0 !important }', spill)
  record('I64', '對照:裁切的那一層不跟著縮,量得到列蓋在外框外', bad.below.some(Boolean), JSON.stringify(bad))
}

// I65:表格裡的層級不跟產品比 —— z-index 1 的遮罩蓋得住表頭、釘選欄與外框線(data-table.spec.md「六、外框規則」)
await loadStory(FRAME_URL, '[role="row"]')
{
  const cover = (root) => {
    const parent = root.parentElement; const was = parent.style.position; parent.style.position = 'relative'
    const mask = document.createElement('div'); mask.style.cssText = 'position:absolute;inset:0;z-index:1;background:white'; parent.append(mask)
    const over = [...root.querySelectorAll('[data-datatable-header-panel], [data-datatable-panel="left"]')].map((el) => { const r = el.getBoundingClientRect(); return document.elementFromPoint(r.x + 20, r.y + 12) === mask })
    mask.remove(); parent.style.position = was; return over
  }
  const ok = await frameRead({}, null, cover)
  record('I65', 'z-index 1 的遮罩蓋得住表頭三區與左釘選欄', ok.length >= 3 && ok.every(Boolean), JSON.stringify(ok))
  const bad = await frameRead({}, '[data-data-table-outer] { isolation: auto !important }', cover)
  record('I65', '對照:根節點不自成一層,表頭浮到遮罩上面', bad.some((x) => !x), JSON.stringify(bad))
}

// I70:對話框裡外框那一圈不自成一層(data-table-scroll-performance.spec.md「捲動開始不回主執行緒」)。停在半個像素時,自成一層的上緣線少掉第一格。
// 看真的像素:線塗紅、版面落在整數、整塊用 transform 下移半格(= 置中的對話框),線碰到的第一格要有紅
await loadStory(FRAME_URL, '[role="row"]')
{
  const firstRow = async (css) => {
    const at = await page.evaluate(async (css) => {
      const root = document.querySelector('[data-data-table-outer]'); const wrap = root.parentElement; wrap.setAttribute('data-dialog-height', '')
      const sheet = document.createElement('style'); sheet.id = 'probe-i70'; sheet.textContent = `[data-data-table-outer] { --divider: rgb(255, 0, 0) } ${css}`; document.head.append(sheet)
      const top = root.getBoundingClientRect().top; wrap.style.cssText = `position: relative; top: ${Math.ceil(top) - top}px; transform: translateY(0.5px)`
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
      const box = root.getBoundingClientRect(); return { x: Math.round(box.x + box.width / 2), y: Math.floor(box.y), half: box.y % 1 }
    }, css)
    const { data } = PNG.sync.read(await page.screenshot({ clip: { x: at.x, y: at.y - 1, width: 1, height: 2 } }))
    await page.evaluate(() => { document.getElementById('probe-i70').remove(); const wrap = document.querySelector('[data-dialog-height]'); wrap.removeAttribute('data-dialog-height'); wrap.style.cssText = '' })
    const [above, line] = [0, 4].map((i) => [...data.slice(i, i + 3)])
    return { half: at.half, above, line, drawn: line[0] - line[1] > 40 && above[0] - above[1] < 10 }
  }
  const ok = await firstRow('')
  record('I70', '對話框停在半個像素,表格上緣那條線的第一格看得到', ok.half === 0.5 && ok.drawn, JSON.stringify(ok))
  const bad = await firstRow('.dtFrameEdge { will-change: opacity !important }')
  record('I70', '對照:外框那一圈自成一層,第一格不見', bad.half === 0.5 && !bad.drawn, JSON.stringify(bad))
}

// I66:產品自己改外框或底色有作用(data-table.spec.md「六、外框規則」)。沒改時不得動到預設那一圈
await loadStory(FRAME_URL, '[role="row"]')
{
  const look = (root) => {
    const css = (el, pseudo) => getComputedStyle(el, pseudo); const own = css(root); const lane = css(root.querySelector('[data-datatable-panel="left"]')); const edges = [...root.querySelectorAll(':scope > .dtFrameEdge')]; const rings = new Set(edges.map((el) => css(el).display === 'none' ? 'none' : css(el, '::before').boxShadow)); const head = css(root.querySelector('.dtHeaderBand'))
    return { own: root.hasAttribute('data-own-frame'), ring: edges.length === 4 && rings.size === 1 ? [...rings][0] : `四條細邊不一致:${[...rings].join(' / ')}`, line: `${own.borderTopWidth} ${own.borderTopColor}`, clip: own.overflowY, body: css(root.querySelector('.dtScrollBackdrop')).backgroundColor, lane: lane.boxShadow, head: head.backgroundImage }
  }
  const base = await frameRead({}, null, look)
  record('I66', '沒改:外框由最上層那一圈畫,根節點不裁切', !base.own && base.ring !== 'none' && base.clip === 'visible', JSON.stringify(base))
  for (const [name, style, line] of [['框寬 0', { borderWidth: '0px' }, /^0px /], ['框寬 2px', { borderWidth: '2px' }, /^2px (?!rgba\(255, 255, 255, 0\))/], ['框色', { borderColor: 'rgb(200, 0, 0)' }, /^1px rgb\(200, 0, 0\)$/]]) {
    const m = await frameRead(style, null, look)
    record('I66', `${name}:根節點照產品的畫、內容照圓角裁切,最上層那一圈不再畫`, line.test(m.line) && m.ring === 'none' && m.clip === 'hidden', JSON.stringify(m))
  }
  const RED = 'rgb(200, 100, 0)'; const tint = await frameRead({ backgroundColor: RED }, null, look)
  record('I66', '底色:表身、釘選欄、黏頂表頭都疊產品的顏色', tint.body === RED && tint.lane.includes(RED) && tint.head.includes(RED) && tint.ring !== 'none', JSON.stringify(tint))
  // class 沒變、樣式卻變的兩種:視窗先寬後窄(斷點)、滑過
  const sheet = await page.addStyleTag({ content: '@media (max-width: 1200px) { [data-data-table-outer] { border-inline-width: 0 !important; background-color: rgb(0, 100, 200) !important } } [data-data-table-outer]:hover { border-color: rgb(200, 0, 0) !important }' })
  const nowLook = () => page.evaluate((read) => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r((0, eval)(`(${read})`)(document.querySelector('[data-data-table-outer]')))))), String(look))
  await page.mouse.move(1, 1); const wide = await nowLook(); const size = page.viewportSize(); await page.setViewportSize({ width: 1000, height: size.height }); const narrow = await nowLook()
  record('I66', '斷點:先寬後窄,外框與底色跟著換', !wide.own && narrow.own && narrow.body === 'rgb(0, 100, 200)', JSON.stringify({ wide, narrow }))
  await page.setViewportSize(size); const back = await nowLook(); const box = await page.locator('[data-data-table-outer]').first().boundingBox(); await page.mouse.move(box.x + 60, box.y + 60); const over = await nowLook(); await page.mouse.move(1, 1); const out = await nowLook()
  record('I66', '拉回去就還原;滑過才換的外框滑過時有、離開就沒有', !back.own && over.own && over.line === '1px rgb(200, 0, 0)' && !out.own, JSON.stringify({ back, over, out }))
  await sheet.evaluate((el) => el.remove())
  // 滑進滑出、焦點進出、子層漸變走完都會重看一次外觀;外框的樣子沒變就不准動標記 —— 它管裁切與往下傳的框色,拿掉再放回去會讓整張表的樣式重算兩次
  // (2026-12-25:改過外框的可編輯表,點格子到畫面更新 16 → 48 毫秒)。量的是「標記被寫了幾次」,不量毫秒
  const markWrites = async (style, slip = false) => {
    await page.mouse.move(1, 1)
    await page.evaluate(({ style, slip }) => {
      const root = document.querySelector('[data-data-table-outer]'); window.__was = root.getAttribute('style') ?? ''; Object.assign(root.style, style)
      window.__seen = { writes: 0, focusin: 0, focusout: 0, pointerenter: 0, transitionend: 0 }
      window.__stop = new AbortController(); const { signal } = window.__stop
      for (const type of ['focusin', 'focusout', 'pointerenter', 'transitionend']) root.addEventListener(type, () => { window.__seen[type]++; if (slip) { root.toggleAttribute('data-own-frame'); root.toggleAttribute('data-own-frame') } }, { signal })
      return new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => { window.__marks = new MutationObserver((list) => { window.__seen.writes += list.length }); window.__marks.observe(root, { attributeFilter: ['data-own-frame'] }); r() })))
    }, { style, slip })
    const at = await page.locator('[data-data-table-outer]').first().boundingBox(); await page.mouse.move(at.x + 60, at.y + 60); await nowLook()
    const stops = page.locator('[data-data-table-outer] :is(button, input, [tabindex="0"])'); await stops.first().focus(); await nowLook(); await stops.nth(1).focus(); await nowLook()
    await page.evaluate(() => { document.activeElement?.blur(); document.querySelector('[data-data-table-outer] [role="cell"], [data-data-table-outer] [role="gridcell"]')?.dispatchEvent(new TransitionEvent('transitionend', { bubbles: true, propertyName: 'color' })) }); await nowLook()
    await page.mouse.move(1, 1); await nowLook()
    const seen = await page.evaluate(() => { window.__marks.disconnect(); window.__stop.abort(); const root = document.querySelector('[data-data-table-outer]'); const marked = root.hasAttribute('data-own-frame'); root.setAttribute('style', window.__was); return { ...window.__seen, marked } }); await nowLook()
    return seen
  }
  const poked = (m) => m.focusin >= 2 && m.focusout >= 1 && m.pointerenter >= 1 && m.transitionend >= 1
  for (const [name, style, marked] of [['沒改外框', {}, false], ['框寬 2px', { borderWidth: '2px' }, true], ['框色', { borderColor: 'rgb(200, 0, 0)' }, true], ['框色寫成跟預設同一顆', { borderColor: 'var(--divider)' }, true]]) {
    const m = await markWrites(style)
    if (!poked(m)) record('I66', `${name}:滑過、焦點進出、漸變走完都不動外框標記`, false, `INSTRUMENT-FAIL 該發生的事件沒有全部發生(${JSON.stringify(m)})`)
    else record('I66', `${name}:滑過、焦點進出、漸變走完都不動外框標記`, m.writes === 0 && m.marked === marked, JSON.stringify(m))
  }
  const slipped = await markWrites({ borderWidth: '2px' }, true)
  record('I66', '對照:每次都拿掉再放回標記,數得到', slipped.writes > 0, JSON.stringify(slipped))
  // 滑過時換成跟預設同一顆框色:看起來一樣,離開後仍要還原成最上層那一圈
  const same = await page.addStyleTag({ content: '[data-data-table-outer]:hover { border-color: var(--divider) !important }' })
  const onSame = await page.locator('[data-data-table-outer]').first().boundingBox(); await page.mouse.move(onSame.x + 60, onSame.y + 60); const sameOver = await nowLook(); await page.mouse.move(1, 1); const sameOut = await nowLook()
  record('I66', '滑過時換成跟預設同一顆框色,離開就還原', sameOver.own && !sameOut.own && sameOut.ring !== 'none', JSON.stringify({ sameOver, sameOut }))
  await same.evaluate((el) => el.remove())
  // 外框自己帶顏色漸變:滑鼠離開、漸變走完之後就停,不會自己一直重寫(拿掉標記會再觸發一次漸變,走完又重看 → 修前停不下來)
  const fade = await page.addStyleTag({ content: '[data-data-table-outer] { transition: border-color 80ms linear !important } [data-data-table-outer]:hover { border-color: rgb(200, 0, 0) !important }' })
  const idleWrites = (slip) => page.evaluate((slip) => new Promise((done) => {
    const root = document.querySelector('[data-data-table-outer]'); let n = 0; const marks = new MutationObserver((list) => { n += list.length }); marks.observe(root, { attributeFilter: ['data-own-frame'] })
    const again = slip ? setInterval(() => { root.toggleAttribute('data-own-frame'); root.toggleAttribute('data-own-frame') }, 80) : 0
    setTimeout(() => { clearInterval(again); marks.disconnect(); done(n) }, 300)
  }), slip)
  const fadeAt = await page.locator('[data-data-table-outer]').first().boundingBox(); await page.mouse.move(fadeAt.x + 60, fadeAt.y + 60)
  // 等到框色對了(滑過 = 紅,離開 = 不紅)、漸變走完、標記連續 15 格沒動;一直停不下來的最多等 180 格就往下走,由下面兩列照實判紅
  const fadeDone = (red) => page.evaluate((red) => new Promise((done) => {
    const root = document.querySelector('[data-data-table-outer]'); let quiet = 0; let writes = 0; let frames = 0
    const marks = new MutationObserver((list) => { writes += list.length }); marks.observe(root, { attributeFilter: ['data-own-frame'] })
    const step = () => {
      const still = !writes && !root.getAnimations().length && (getComputedStyle(root).borderTopColor === 'rgb(200, 0, 0)') === red
      writes = 0; quiet = still ? quiet + 1 : 0
      if (quiet >= 15 || ++frames > 180) { marks.disconnect(); done(quiet >= 15) } else requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
  }), red)
  await fadeDone(true); const fadeOver = await nowLook(); await page.mouse.move(1, 1); await fadeDone(false)
  const idle = await idleWrites(false); const looped = await idleWrites(true)
  if (!fadeOver.own || fadeOver.line !== '1px rgb(200, 0, 0)') record('I66', '外框帶漸變:離開後標記停下來', false, `INSTRUMENT-FAIL 滑過時外框沒換成產品的顏色(${JSON.stringify(fadeOver)})`)
  else record('I66', '外框帶漸變:離開後標記停下來', idle === 0, `靜止 300 毫秒內寫了 ${idle} 次(應為 0)`)
  record('I66', '對照:一直重寫的,數得到', looped > 0, `${looped} 次`)
  await fade.evaluate((el) => el.remove())
  // 漸變途中與走完的框色都要跟「外框一直由根節點自己畫」的元素一樣(BL-1159):旁邊放一個一般元素,同樣的框、同樣的漸變、一起換色,
  // 兩邊停在同一個時間點比。修前走完標記還留著(拿掉標記再讀,讀到的是漸變的起點)。停在固定的時間點量,不看牆鐘。
  for (const [name, over] of [['紅色', 'rgb(200, 0, 0)'], ['透明', 'transparent']]) {
    const tint = await page.addStyleTag({ content: `[data-data-table-outer], #i66-probe { transition: border-color 400ms linear !important } #i66-probe { border: 1px solid color-mix(in oklab, var(--divider) 100%, transparent) } [data-data-table-outer][data-i66], #i66-probe[data-i66] { border-color: ${over} !important }` })
    const seen = await page.evaluate(async () => {
      const root = document.querySelector('[data-data-table-outer]'); const probe = document.createElement('div'); probe.id = 'i66-probe'; root.parentElement.append(probe)
      const frames = (n) => new Promise((ok) => { const step = () => (n-- > 0 ? requestAnimationFrame(step) : ok()); step() })
      const both = [root, probe]; const own = () => root.hasAttribute('data-own-frame'); const colors = () => both.map((el) => getComputedStyle(el).borderTopColor)
      const turn = async (on) => {
        for (const el of both) el.toggleAttribute('data-i66', on)
        await frames(3)
        const running = both.map((el) => el.getAnimations().filter((a) => a.transitionProperty === 'border-top-color'))
        for (const a of running.flat()) { a.pause(); a.currentTime = 200 }
        const mid = { colors: colors(), own: own(), moving: running.map((a) => a.length) }
        for (const el of both) for (const a of el.getAnimations()) a.finish()
        await frames(6)
        for (const el of both) for (const a of el.getAnimations()) a.finish()
        await frames(6)
        return { mid, end: { colors: colors(), own: own() } }
      }
      await frames(2); const calm = own(); const into = await turn(true); const out = await turn(false); probe.remove()
      return { calm, into, out }
    })
    const moved = [seen.into, seen.out].every((t) => t.mid.moving.every((n) => n === 1))
    if (!moved) record('I66', `外框漸變成${name}`, false, `INSTRUMENT-FAIL 兩邊沒有各走一段漸變(${JSON.stringify(seen)})`)
    else {
      const same = ({ colors: [a, b] }) => a === b
      record('I66', `外框漸變成${name}:進去途中、停住、離開途中的框色,都跟一般元素一樣`, seen.into.mid.own && same(seen.into.mid) && seen.into.end.own && same(seen.into.end) && seen.out.mid.own && same(seen.out.mid), JSON.stringify(seen))
      record('I66', `外框漸變成${name}:離開走完就還原`, !seen.calm && !seen.out.end.own, JSON.stringify(seen.out.end))
    }
    await tint.evaluate((el) => el.remove())
  }
  // 用 `data-*` 屬性換外框(`data-[invalid=true]:border-…`):屬性一變就換,不用等滑過(2026-12-25;原本只看 class 與 style)
  const invalid = await page.addStyleTag({ content: '[data-data-table-outer][data-invalid="true"] { border-color: rgb(200, 0, 0) !important }' })
  const setInvalid = (on) => page.evaluate((on) => { const root = document.querySelector('[data-data-table-outer]'); if (on) root.setAttribute('data-invalid', 'true'); else root.removeAttribute('data-invalid') }, on)
  await setInvalid(true); const wrong = await nowLook(); await setInvalid(false); const right = await nowLook()
  record('I66', '外框跟著 data-* 屬性換,屬性拿掉就還原', wrong.own && wrong.line === '1px rgb(200, 0, 0)' && !right.own, JSON.stringify({ wrong, right }))
  await invalid.evaluate((el) => el.remove())
  // 深色、外面那一層滑過才換底色:捲動盒墊的實底跟著換,離開就還原;經過表格再離開也不卡在滑過的顏色(2026-12-25)
  const wrap = await page.addStyleTag({ content: '[data-probe-wrap] { padding: 30px; background: rgb(20, 20, 20) !important } [data-probe-wrap]:hover { background: rgb(90, 20, 20) !important }' })
  await page.evaluate(() => { const root = document.querySelector('[data-data-table-outer]'); const el = root.parentElement; window.__wrapWas = [el.className, el.getAttribute('data-theme')]; el.setAttribute('data-probe-wrap', ''); el.setAttribute('data-theme', 'dark'); el.classList.add('dark') })
  const ground = async () => { await nowLook(); return page.evaluate(() => getComputedStyle(document.querySelector('[data-datatable-hscroll]')).backgroundColor) }
  const wrapAt = await page.locator('[data-probe-wrap]').boundingBox(); const pad = [wrapAt.x + 8, wrapAt.y + 8]
  const calm = await ground(); await page.mouse.move(...pad); const lit = await ground(); await page.mouse.move(wrapAt.x + 120, wrapAt.y + 80); await ground(); await page.mouse.move(...pad); await ground(); await page.mouse.move(1, 1); const after = await ground()
  record('I66', '深色:外面那一層滑過換底色,表格跟著換、離開就還原', calm === 'rgb(20, 20, 20)' && lit === 'rgb(90, 20, 20)' && after === calm, `平常 ${calm};滑過 ${lit};經過表格再離開 ${after}`)
  await page.evaluate(() => { const el = document.querySelector('[data-probe-wrap]'); el.removeAttribute('data-probe-wrap'); el.className = window.__wrapWas[0]; if (window.__wrapWas[1] === null) el.removeAttribute('data-theme'); else el.setAttribute('data-theme', window.__wrapWas[1]) })
  await wrap.evaluate((el) => el.remove())
  const bad = await frameRead({ borderWidth: '2px' }, '[data-own-frame] > .dtFrameEdge { display: block !important }', look)
  record('I66', '對照:最上層照舊畫預設那一圈,量得到', bad.ring !== 'none', JSON.stringify(bad))
}

// I71:佔版面的兩條捲軸與交會處,從自己往外到根節點,沒有「圓角 + 裁切」或 clip-path(data-table-scroll-performance.spec.md「捲軸外面也不得有圓角裁切」)
const wideView = page.viewportSize(); await page.setViewportSize({ width: 1200, height: 800 }) // 兩千多寬放得下所有欄,沒有橫捲軸
await loadStory(`${BASE}/iframe.html?id=design-system-components-datatable-展示--roadmap-all-in-one&viewMode=story`, '[data-datatable-hscroll-proxy]')
{
  const barClips = (root) => [...root.querySelectorAll(':is([data-datatable-vscroll-proxy], [data-datatable-hscroll-proxy]):not([data-overlay]), [data-datatable-scroll-corner]')].map((bar) => {
    for (let at = bar; at !== root.parentElement; at = at.parentElement) { const c = getComputedStyle(at); if (c.clipPath !== 'none' || (c.overflowY !== 'visible' && [c.borderTopLeftRadius, c.borderTopRightRadius, c.borderBottomRightRadius, c.borderBottomLeftRadius].some((r) => parseFloat(r) > 0))) return true }
    return false
  })
  const bars = await frameRead({}, null, barClips)
  if (!bars.length && !isBrowserRequired()) recordUnverified('I71', '佔版面的捲軸外面沒有圓角裁切', '本環境捲軸不佔版面;請在 classic 捲軸環境(CI 的瀏覽器 job)補驗')
  else {
    record('I71', '佔版面的兩條捲軸與交會處外面沒有圓角裁切', bars.length === 3 && !bars.some(Boolean), bars.length === 3 ? JSON.stringify(bars) : `INSTRUMENT-FAIL 要 3 個(直、橫、交會處),量到 ${bars.length}`)
    const wrapped = await frameRead({}, '[data-data-table-outer] :has(> [data-datatable-vscroll-proxy]) { overflow: hidden !important; border-radius: 0.01px !important }', barClips)
    record('I71', '對照:直捲軸包一層圓角 0.01px 的裁切,量得到', wrapped.filter(Boolean).length === 1, JSON.stringify(wrapped))
    const outer = await frameRead({}, '[data-data-table-outer] { overflow: hidden !important }', barClips)
    record('I71', '對照:根節點改回圓角裁切,三個都量得到', outer.length === 3 && outer.every(Boolean), JSON.stringify(outer))
  }
}
await page.setViewportSize(wideView)

/* ── I35:試算表 Shift+方向鍵擴大區間(2026-09-29,待辦總帳 N46)──────────────────────────────
 * 要保證的性質(逐字):有格游標時按 Shift+方向鍵,起點(格游標 `[data-selected-cell-id]`)不動、區間(`[data-range-cell]`)往那個方向長一格;
 * 第二下從上一次的終點繼續;放開 Shift 再按方向鍵 = 一般移動,區間清空、游標移到新格。
 * SSOT:data-table.spec.md「Keyboard 行為」Shift+↑↓←→ 條(AG Grid / MUI X 一手引文在該條)。
 * 儀器對照:先證明起點格游標真的在 (0,1)(否則「不動」是空話);對照組 = test-data-table-invariants.mjs 在建置複本的 iframe.html
 *   注入捕獲階段吞掉 Shift+方向鍵的 script(= 2026-09-29 前 Shift 被忽略的形狀)→ 必紅。 */
{
  await loadStory(SHEET_URL, SHEET_READY)
  const id01 = await sheetCellId(0, 1); const id11 = await sheetCellId(1, 1); const id21 = await sheetCellId(2, 1); const id02 = await sheetCellId(0, 2)
  const start = await sheetCellBox(id01)
  const cursorOf = () => page.evaluate(() => document.querySelector('[data-selected-cell-id]')?.getAttribute('data-selected-cell-id') ?? null)
  const rangeIds = () => page.evaluate(() => [...document.querySelectorAll('[data-range-cell]')].map((el) => el.getAttribute('data-cell-id')).sort())
  if (!start || !id01 || !id11 || !id21 || !id02) record('I35', '儀器', false, 'INSTRUMENT-FAIL 找不到 (0,1) / (1,1) / (2,1) / (0,2) 格')
  else {
    await page.mouse.click(start.x + start.width / 2, start.y + start.height / 2)
    let ok = await settled()
    const c0 = await cursorOf()
    if (!ok || c0 !== id01) record('I35', '儀器', false, `INSTRUMENT-FAIL 點 (0,1) 後格游標應在 ${id01},實得 ${c0}`)
    else {
      await page.keyboard.press('Shift+ArrowDown'); ok = (await settled()) && ok
      const r1 = await rangeIds(); const c1 = await cursorOf()
      await page.keyboard.press('Shift+ArrowDown'); ok = (await settled()) && ok
      const r2 = await rangeIds(); const c2 = await cursorOf()
      record('I35', 'Shift+↓ 一下:區間 = (0,1)+(1,1),起點不動', ok && JSON.stringify(r1) === JSON.stringify([id01, id11].sort()) && c1 === id01, `區間 ${JSON.stringify(r1)} / 游標 ${c1}`)
      record('I35', 'Shift+↓ 第二下:區間從上一次的終點長到 (2,1),起點仍不動', ok && JSON.stringify(r2) === JSON.stringify([id01, id11, id21].sort()) && c2 === id01, `區間 ${JSON.stringify(r2)} / 游標 ${c2}`)
      await page.keyboard.press('ArrowRight'); ok = (await settled()) && ok
      const r3 = await rangeIds(); const c3 = await cursorOf()
      record('I35', '放開 Shift 按 →:一般移動,區間清空、游標到 (0,2)', ok && r3.length === 0 && c3 === id02, `區間 ${JSON.stringify(r3)} / 游標 ${c3}`)
      await page.keyboard.press('Shift+ArrowLeft'); ok = (await settled()) && ok
      const r4 = await rangeIds(); const c4 = await cursorOf()
      record('I35', '再 Shift+←:從新起點 (0,2) 往左長到 (0,1),起點不動', ok && JSON.stringify(r4) === JSON.stringify([id01, id02].sort()) && c4 === id02, `區間 ${JSON.stringify(r4)} / 游標 ${c4}`)
    }
  }
}

/* ── I36:編輯中再按 F2 = 結算、回到格導覽(2026-09-29,待辦總帳 N46)──────────────────────────
 * 要保證的性質(逐字):文字型可編輯格(Product)按 F2 進編輯;打字後再按 F2 → 編輯器關閉、值留著(commit)、格游標回到同一格;
 * 之後方向鍵從這一格繼續走(格導覽已還原)。
 * SSOT:keyboard-model-canonical.md「F2 恆為進到格裡的控件,再按一次回到格導覽」(APG "A subsequent press of F2 restores grid navigation functions.");
 *   data-table.spec.md「Keyboard 行為」Enter / F2 條;實作 field-edit-keys.ts `commitOnF2`。
 * 儀器對照:先證明 F2 真的開了編輯器、焦點在輸入框(否則「再按 F2 關掉」是空話);對照組 = test-data-table-invariants.mjs 注入
 *   捕獲階段吞掉輸入框裡 F2 的 script(= 2026-09-29 前 F2 在編輯中無作用)→ 必紅。 */
{
  await loadStory(SHEET_URL, SHEET_READY)
  const id21 = await sheetCellId(2, 1); const id31 = await sheetCellId(3, 1)
  const box = await sheetCellBox(id21)
  const cursorOf = () => page.evaluate(() => document.querySelector('[data-selected-cell-id]')?.getAttribute('data-selected-cell-id') ?? null)
  const editors = () => page.evaluate(() => document.querySelectorAll('[data-active-editor-host] input, [data-active-editor-host] textarea, [data-field-mode="edit"] input, [data-field-mode="edit"] textarea').length)
  const cellText = () => page.evaluate((id) => document.querySelector(`[data-cell-id="${CSS.escape(id)}"]`)?.textContent?.trim() ?? null, id21)
  if (!box || !id21 || !id31) record('I36', '儀器', false, 'INSTRUMENT-FAIL 找不到 (2,1) / (3,1) 格')
  else {
    const textBefore = await cellText()
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
    let ok = await settled()
    await page.keyboard.press('F2'); ok = (await settled()) && ok
    const opened = await editors()
    const focusIsInput = await page.evaluate(() => ['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName ?? ''))
    if (!ok || opened !== 1 || !focusIsInput) record('I36', '儀器', false, `INSTRUMENT-FAIL F2 沒有把 (2,1) 打開成編輯器(編輯器 ${opened} 個,焦點在輸入框=${focusIsInput})`)
    else {
      await page.keyboard.press('End')
      await page.keyboard.type(' 補', { delay: 20 })
      await page.keyboard.press('F2'); ok = (await settled()) && ok
      const closed = await editors(); const c = await cursorOf(); const textAfter = await cellText()
      record('I36', '編輯中再按 F2:編輯器關閉、格游標回到同一格', ok && closed === 0 && c === id21, `編輯器 ${closed} 個 / 游標 ${c}`)
      record('I36', '編輯中再按 F2:打的字留著(結算,不是丟掉)', ok && textAfter !== null && textBefore !== null && textAfter.endsWith('補') && textAfter !== textBefore, `「${textBefore}」→「${textAfter}」`)
      await page.keyboard.press('ArrowDown'); ok = (await settled()) && ok
      const cDown = await cursorOf()
      record('I36', 'F2 出格後 ↓ 從同一格往下走(格導覽已還原)', ok && cDown === id31, `↓ 後 ${cDown}`)
    }
  }
}

// ── I37:填滿高度(height="100%")量的是 outer 真正拿到的格子,而且表頭 / 兄弟變高要重算(2026-09-29,待辦總帳 OE3)──
// SSOT:data-table.spec.md「二、高度模式」。兩面對照(改前的建置實測):父層加 40px 內距 → 表身底比外框底多 39px、
// 表頭墊高 20px → 多 19px(外框 overflow:hidden 把水平捲軸與最後一列裁掉)。改後兩者都要 ≤ 1px,且 body 上限恰好少掉注入量。
// 量法:取像素(getBoundingClientRect),不是讀 style 字面;每次注入後等版面連續靜止(100ms 穩定窗 + rAF 都在裡面)。
{
  // 本段自己印每一條(檔尾只印失敗;這段是 2026-09-29 新閘,通過與否都要看得到)
  const rec = (label, ok, detail = '') => { record('I37', label, ok, detail); console.log(`${ok ? '✓' : '✗'} I37 | ${label}${detail ? ' | ' + detail : ''}`) }
  // S1 短表(BL-1485):30 列以內整張直接畫,捲得動時每個面板也要墊骨架,上面一塊不透明的底從頭蓋到尾;兩塊都不當捲動錨定的基準。
  // 弄壞的對照:拿掉一塊骨架、把一塊底縮短 → 都要量得出來
  {
    const rec = (label, ok, detail = '') => { record('S1', label, ok, detail); console.log(`${ok ? '✓' : '✗'} S1 | ${label}${detail ? ' | ' + detail : ''}`) }
    const shortStory = `${BASE}/iframe.html?id=design-system-components-datatable-展示--with-bulk-actions&viewMode=story`
    const readShort = () => page.evaluate(() => {
      const box = document.querySelector('[data-datatable-hscroll]'), rows = box.querySelector('[data-datatable-rows]').getBoundingClientRect()
      const view = box.clientHeight - box.querySelector('.dtHeaderRowGroup').offsetHeight
      const bad = [...box.querySelectorAll('[data-datatable-panel]')].flatMap((p) => {
        const side = p.dataset.datatablePanel, band = p.querySelector('[data-row-shell-band="under"]'), cover = p.querySelector('[data-row-shell-cover]')
        if (!band || !cover) return [`${side} 缺${band ? '底' : '骨架'}`]
        const c = cover.getBoundingClientRect(), out = []
        if (Math.abs(band.offsetHeight - view) > 1) out.push(`${side} 骨架高 ${band.offsetHeight}、看得到的高 ${view}`)
        if (Math.abs(c.top - rows.top) > 1 || Math.abs(c.bottom - rows.bottom) > 1) out.push(`${side} 底沒從頭蓋到尾`)
        if ([band, cover].some((el) => getComputedStyle(el).overflowAnchor !== 'none')) out.push(`${side} 會被當成捲動錨定的基準`)
        return out
      })
      return { bad, can: box.scrollHeight - box.clientHeight, bands: box.querySelectorAll('[data-row-shell-band]').length, drawn: box.querySelectorAll('[data-datatable-panel="center"] [role="row"]').length }
    })
    await page.setViewportSize({ width: 1400, height: 240 })
    await loadStory(shortStory, '[data-datatable-panel="center"] [role="row"]')
    const short = await readShort()
    rec('短表捲得動時,每個面板都墊著骨架與一塊從頭蓋到尾的底', short.can > 1 && short.drawn <= 30 && short.bad.length === 0, `可捲 ${short.can}px、${short.drawn} 列;${short.bad.join(';')}`)
    await page.evaluate(() => { const c = document.querySelector('[data-row-shell-cover]'); if (c) c.style.height = '50%' })
    const cut = await readShort()
    await page.evaluate(() => document.querySelector('[data-row-shell-band]')?.remove())
    const gone = await readShort()
    rec('短表的弄壞對照:底縮短、骨架拿掉都量得出來', cut.bad.some((x) => x.includes('蓋到尾')) && gone.bad.some((x) => x.includes('缺骨架')), `${cut.bad.join(';')} / ${gone.bad.join(';')}`)
    await page.setViewportSize({ width: 1400, height: 700 })
    await loadStory(shortStory, '[data-datatable-panel="center"] [role="row"]')
    const still = await readShort()
    rec('短表捲不動時不墊', still.can <= 1 && still.bands === 0, `可捲 ${still.can}px、${still.bands} 塊`)
  }
  await page.setViewportSize({ width: 1400, height: 700 })
  await loadStory(`${BASE}/iframe.html?id=design-system-components-datatable-展示--roadmap-all-in-one&viewMode=story`, '[data-datatable-panel="center"] [role="row"]')
  await recordSkeletonBandDom('路線圖範例(有釘選欄與系統欄)')
  const measureFill = () => page.evaluate(() => {
    const root = document.querySelector('[role="table"], [role="grid"]')
    const body = document.querySelector('[data-datatable-hscroll]')
    if (!root || !body) return null
    let parent = root.parentElement
    while (parent && getComputedStyle(parent).display === 'contents') parent = parent.parentElement
    const pcs = getComputedStyle(parent)
    const pr = parent.getBoundingClientRect()
    const px = (v) => parseFloat(v) || 0
    // 表頭 = 表頭列群組(兩個面板的結構是根節點第一個子元素;照 AG 37 的結構在捲動盒裡黏頂)
    const R = root.getBoundingClientRect(), B = body.getBoundingClientRect(), H = (root.querySelector('.dtHeaderRowGroup') ?? root.firstElementChild).getBoundingClientRect()
    return { rootBottom: R.bottom, parentContentBottom: pr.bottom - px(pcs.paddingBottom) - px(pcs.borderBottomWidth), bodyBottom: B.bottom, bodyMax: body.parentElement.getBoundingClientRect().height, headerH: H.height, overflow: getComputedStyle(root).overflow, rows: body.querySelectorAll('[role="row"]').length }
  })
  // 上限量捲動盒外面那一層(表身外層)此刻的高,不讀樣式:父層是直排時由 CSS 分,沒有哪一處寫著這個數字(這則範例的資料超過格子,量到的高就是上限)。
  // 注入之後等的是**上限真的變了**(那一層的高換了值;元件 100ms 穩定窗 + rAF 都在裡面),不是固定睡眠也不是「版面靜了」
  // 的代理(靜止判定會在穩定窗還沒到之前就回來,2026-09-29 第一版就是這樣量到 590 → 590);3 秒還沒換 = 沒重算(產品裁決,紅)。
  const inject = async (fn, arg) => {
    const before = await page.evaluate(() => document.querySelector('[data-datatable-hscroll]').parentElement.getBoundingClientRect().height)
    await page.evaluate(fn, arg)
    const changed = await page.waitForFunction((prev) => document.querySelector('[data-datatable-hscroll]').parentElement.getBoundingClientRect().height !== prev, before, { timeout: 3000, polling: 'raf' }).then(() => true).catch(() => false)
    const s = await settleAfterInteraction(page, { frames: 10, capMs: 4000 })
    return changed && s.ok
  }
  const fillBase = await measureFill()
  if (!fillBase) rec('填滿高度:找得到外框 / 中央表身', false, 'selector 找不到')
  else {
    // 前提:這支 story 的資料多到會被上限裁(否則 hug 狀態下「表身底 ≤ 外框底」恆真,下面的斷言空轉)
    rec('前提:外框撐到父層內容盒底(資料超過格子,填滿而非 hug)', Math.abs(fillBase.rootBottom - fillBase.parentContentBottom) <= 1 && fillBase.bodyMax > 0, JSON.stringify(fillBase))
    rec('自然狀態:表身底不超出外框底(外框 overflow:hidden 才會裁)', fillBase.bodyBottom <= fillBase.rootBottom + 1, `body ${fillBase.bodyBottom} / root ${fillBase.rootBottom}`)
    const PAD = 40, HEAD = 20
    const padOk = await inject((n) => { let p = document.querySelector('[role="table"], [role="grid"]').parentElement; while (p && getComputedStyle(p).display === 'contents') p = p.parentElement; p.style.paddingBottom = `${n}px` }, PAD)
    const padded = await measureFill()
    rec(`父層加 ${PAD}px 內距:外框跟著父層內容盒縮、表身底 ≤ 外框底(量的是內容盒不是 border-box)`, padOk && padded.bodyBottom <= padded.rootBottom + 1 && Math.abs(padded.rootBottom - padded.parentContentBottom) <= 1, JSON.stringify(padded))
    rec(`父層加 ${PAD}px 內距:body 上限恰好少 ${PAD}(±1)`, Math.abs((fillBase.bodyMax - padded.bodyMax) - PAD) <= 1, `${fillBase.bodyMax} → ${padded.bodyMax}`)
    await inject(() => { let p = document.querySelector('[role="table"], [role="grid"]').parentElement; while (p && getComputedStyle(p).display === 'contents') p = p.parentElement; p.style.paddingBottom = '' })
    const restored = await measureFill()
    rec('拿掉內距後 body 上限回到原值', Math.abs(restored.bodyMax - fillBase.bodyMax) <= 1, `${restored.bodyMax} vs ${fillBase.bodyMax}`)
    // 照 AG 37 的結構(2026-12-14):表頭在捲動盒裡黏頂,盒高本身就含表頭 —— 表頭變高時盒子上限不變(列區在盒裡少 HEAD),
    // 只等版面靜止;兩個面板的結構照舊等上限換值
    const hdrInBox = await page.evaluate(() => !!document.querySelector('[data-datatable-hscroll] .dtHeaderRowGroup'))
    const headOk = hdrInBox
      ? (await page.evaluate((n) => { const r = document.querySelector('[role="table"], [role="grid"]'); r.querySelector('.dtHeaderRowGroup').style.paddingBottom = `${n}px` }, HEAD), (await settleAfterInteraction(page, { frames: 10, capMs: 4000 })).ok)
      : await inject((n) => { document.querySelector('[role="table"], [role="grid"]').firstElementChild.style.paddingBottom = `${n}px` }, HEAD)
    const tallHeader = await measureFill()
    rec(`表頭墊高 ${HEAD}px(父層盒子不變):表身重算、底 ≤ 外框底(表頭在觀察名單上)`, headOk && tallHeader.headerH >= fillBase.headerH + HEAD - 1 && tallHeader.bodyBottom <= tallHeader.rootBottom + 1, JSON.stringify(tallHeader))
    rec(hdrInBox ? `表頭墊高 ${HEAD}px:表頭在捲動盒裡,盒子上限不變(±1)` : `表頭墊高 ${HEAD}px:body 上限恰好少 ${HEAD}(±1)`,
      Math.abs((fillBase.bodyMax - tallHeader.bodyMax) - (hdrInBox ? 0 : HEAD)) <= 1, `${fillBase.bodyMax} → ${tallHeader.bodyMax}`)
    if (hdrInBox) { await page.evaluate(() => { document.querySelector('[role="table"], [role="grid"]').querySelector('.dtHeaderRowGroup').style.paddingBottom = '' }); await settleAfterInteraction(page, { frames: 10, capMs: 4000 }) }
    else await inject(() => { document.querySelector('[role="table"], [role="grid"]').firstElementChild.style.paddingBottom = '' })
    // 外框一格一格變高、變矮(拖面板、拉視窗):每一格畫出來,表格外框與捲動盒的底都貼著父層內容盒的底(BL-1237)。
    // 修前每次都等版面連續 100ms 沒變才套新上限:變高時底下空一塊,變矮時捲動盒超出外框。每一格等畫完再量,跟機器快慢無關。
    const followSteps = () => page.evaluate(async () => {
      const root = document.querySelector('[role="table"], [role="grid"]'); const box = root.querySelector('[data-datatable-hscroll]')
      let parent = root.parentElement; while (getComputedStyle(parent).display === 'contents') parent = parent.parentElement
      const full = parent.getBoundingClientRect().height; parent.style.flex = 'none'; const px = (v) => parseFloat(v) || 0
      const painted = () => new Promise((ok) => requestAnimationFrame(() => { const c = new MessageChannel(); c.port1.onmessage = ok; c.port2.postMessage(0) }))
      const worst = { grow: 0, shrink: 0 }
      const steps = 20, low = Math.round(full * 0.6)
      parent.style.height = `${low}px`; await new Promise((ok) => setTimeout(ok, 400)) // 固定等待:起點要在外框停住之後;修前的版本隔一段時間才跟上,沒有「跟完了」的訊號可等
      for (const way of ['grow', 'shrink']) for (let i = 1; i <= steps; i++) {
        const t = way === 'grow' ? i / steps : 1 - i / steps
        parent.style.height = `${low + (full - low) * t}px`; await painted()
        const cs = getComputedStyle(parent); const floor = parent.getBoundingClientRect().bottom - px(cs.paddingBottom) - px(cs.borderBottomWidth)
const edge = root.getBoundingClientRect().bottom
        worst[way] = Math.max(worst[way], Math.abs(floor - edge), box.getBoundingClientRect().bottom - edge)
      }
      parent.style.height = ''; parent.style.flex = ''
      return { ...worst, moved: Math.round(full - low) }
    })
    const follow = await followSteps()
    rec('外框一格一格變高:每一格表格都貼著底', follow.moved > 50 && follow.grow <= 2, JSON.stringify(follow))
    rec('外框一格一格變矮:每一格捲動盒都不超出外框', follow.moved > 50 && follow.shrink <= 2, JSON.stringify(follow))
    // 寬高一起變(拖視窗的角),橫向捲軸在途中出現、消失:那一格表格照樣貼著底。捲軸一換,整張表會重畫,重畫不得把舊的上限寫回去。
    // 每一趟的起點停久一點:有第二份上限的寫法,停手時才記下起點那一份。每一步連看三格:捲軸換掉的那次重畫不一定跟量測同一格
    const followDiagonal = () => page.evaluate(async () => {
      const root = document.querySelector('[role="table"], [role="grid"]')
      let parent = root.parentElement; while (getComputedStyle(parent).display === 'contents') parent = parent.parentElement
      const full = parent.getBoundingClientRect().height; parent.style.flex = 'none'; const px = (v) => parseFloat(v) || 0
      const painted = () => new Promise((ok) => requestAnimationFrame(() => { const c = new MessageChannel(); c.port1.onmessage = ok; c.port2.postMessage(0) }))
      const bar = () => !!root.querySelector('[data-datatable-hscroll-proxy]')
      const steps = 24, low = Math.round(full * 0.6); let worst = 0, flips = 0
      for (const way of ['grow', 'shrink']) for (let i = 0; i <= steps; i++) {
        const t = way === 'grow' ? i / steps : 1 - i / steps, had = bar()
        parent.style.height = `${low + (full - low) * t}px`; parent.style.width = `${900 + 1600 * t}px`
        if (i === 0) { await new Promise((ok) => setTimeout(ok, 400)); continue } // 固定等待:起點要停過穩定窗,沒有「停好了」的訊號可等
        const cs = getComputedStyle(parent)
        for (let frame = 0; frame < 3; frame++) {
          await painted()
          worst = Math.max(worst, Math.abs(parent.getBoundingClientRect().bottom - px(cs.paddingBottom) - px(cs.borderBottomWidth) - root.getBoundingClientRect().bottom))
        }
        if (bar() !== had) flips++
      }
      parent.style.height = ''; parent.style.width = ''; parent.style.flex = ''
      return { worst: +worst.toFixed(1), flips }
    })
    const diagonal = await followDiagonal()
    rec('外框寬高一起變、橫向捲軸途中出現又消失:每一格表格都貼著底', diagonal.flips >= 2 && diagonal.worst <= 2, JSON.stringify(diagonal))
    // 父層換成格線排、上面一條工具列:量格子的那一支不扣格線排的兄弟,捲動盒也不得超出外框(外框裡面由 CSS 縮)
    const inGrid = await page.evaluate(async () => {
      const root = document.querySelector('[role="table"], [role="grid"]'); const box = root.querySelector('[data-datatable-hscroll]')
      let parent = root.parentElement; while (getComputedStyle(parent).display === 'contents') parent = parent.parentElement
      const was = parent.style.cssText, bar = document.createElement('div'); bar.style.height = '60px'
      parent.style.cssText += `;height:${parent.getBoundingClientRect().height}px;flex:none;display:grid;grid-template-rows:auto minmax(0,1fr)`; parent.prepend(bar)
      await new Promise((ok) => setTimeout(ok, 400)) // 固定等待:等量測停過穩定窗,沒有訊號可等
      const got = { over: +(box.getBoundingClientRect().bottom - root.getBoundingClientRect().bottom).toFixed(1), scrolls: box.scrollHeight > box.clientHeight + 1 }
      bar.remove(); parent.style.cssText = was; await new Promise((ok) => setTimeout(ok, 400)) // 固定等待:同上,還原後停好再往下量
      return got
    })
    rec('父層是格線排、上面有工具列:捲動盒不超出外框', inGrid.scrolls && inGrid.over <= 1, JSON.stringify(inGrid))
    // 直排的父層由 CSS 分:只有 max-height 時縮小再放大要長得回來(量父層再寫回去會鎖死在小的那個高);工具列沒寫 shrink-0 也不得被壓扁
    const inColumn = await page.evaluate(async () => {
      const root = document.querySelector('[role="table"], [role="grid"]')
      let parent = root.parentElement; while (getComputedStyle(parent).display === 'contents') parent = parent.parentElement
      const was = parent.style.cssText, bar = document.createElement('div'); bar.style.height = '60px'; parent.prepend(bar)
      const got = { column: getComputedStyle(parent).flexDirection, heights: [], bar: null }
      for (const max of [600, 300, 600]) {
        parent.style.cssText = `${was};height:auto;flex:none;max-height:${max}px`
        await new Promise((ok) => setTimeout(ok, 400)) // 固定等待:等量測都停下來,沒有訊號可等
        got.heights.push(Math.round(parent.getBoundingClientRect().height)); got.bar = Math.min(got.bar ?? 1e9, bar.getBoundingClientRect().height)
      }
      bar.remove(); parent.style.cssText = was; await new Promise((ok) => setTimeout(ok, 400)) // 固定等待:同上
      return got
    })
    rec('直排的父層只有 max-height:縮小再放大,表格長得回來', inColumn.column === 'column' && inColumn.heights.join() === '600,300,600', JSON.stringify(inColumn))
    rec('直排的父層裡工具列沒寫 shrink-0:不被表格壓扁', inColumn.bar >= 59.99, JSON.stringify(inColumn))
    const stuck = await page.addStyleTag({ content: `[data-datatable-hscroll] { max-height: ${Math.round(fillBase.bodyMax / 2)}px !important }` })
    const lagged = await followSteps()
    rec('對照:上限不跟著變,量得到', lagged.grow > 10, JSON.stringify(lagged))
    await stuck.evaluate((el) => el.remove())
  }
  // 載入時不得一階一階長(user 2026-05-21 回報「高度一階一階長」(轉述)):直接量那個現象 —— 表格一出現就逐格記父層當時給的高、表格外框的高、
  // 捲動盒底換算成的表格高,每一格都要相等(差 ≤ 0.5px)、不倒退、不比父層多一階。使用者看得到的是表格外框(捲動盒超出的部分被它裁掉):它的階數三份建置都跟父層一樣。只量「不超出」不夠:停在中間的高再跳也不會超出。
  // 2026-12-26 前這裡判的是「等停了才套上限,只套一次」:那是一種寫法,不是使用者看到的東西;改成量現象時三份建置各記過一次,
  // 捲動盒跟父層差最多 0.1.0-beta.167 392px、改前 40px,都先超出再縮回一次。
  // 三種載入:父層一次到位、分 13 階長、分階長而且主執行緒放慢 6 倍。兩個弄壞的對照:拿掉 CSS 保底(捲動盒不縮、超出外框)、分階套上限(停在中間的高),都要紅。
  await page.addInitScript(() => {
    const ask = new URLSearchParams(location.search), mode = ask.get('dt-fill'), broken = ask.get('dt-break')
    if (!mode) return
    let on = false; const out = window.__fill = { rows: [], done: false }
    new MutationObserver(() => {
      const first = document.querySelector('[data-dt-fill-height]'); if (on || !first?.querySelector('[data-datatable-hscroll]')) return
      on = true; let parent = first.parentElement; while (getComputedStyle(parent).display === 'contents') parent = parent.parentElement
      if (broken === 'css') document.head.append(Object.assign(document.createElement('style'), { textContent: '[data-datatable-hscroll] { flex-shrink: 0 !important; max-height: 520px !important }' /* 固定上限:不給的話整張表 1,512 列全掛上去,範例自己先報錯 */ }))
      parent.style.flex = 'none'; let i = 0
      const cap = document.head.appendChild(document.createElement('style'))
      const give = () => {
        parent.style.height = `${mode === 'once' ? 440 : 200 + 20 * Math.min(i, 12)}px`
        // 寫在樣式表:寫在 style 上,元件收到大小變了、同一格就改回來,等於沒弄壞(2026-12-27 之前晚一格才改,才看得到停在中間)
        if (broken === 'steps') cap.textContent = `[data-dt-fill-height] :has(> [data-datatable-hscroll]) { max-height: ${140 + 60 * Math.floor(i / 5)}px !important }`
      }
      give()
      const tick = () => requestAnimationFrame(() => {
        i++; give()
        const painted = new MessageChannel(); painted.port1.onmessage = () => {
          const root = document.querySelector('[data-dt-fill-height]'), box = root.querySelector('[data-datatable-hscroll]'), bar = root.querySelector('[data-datatable-hscroll-proxy]:not([data-overlay])')
          const cs = getComputedStyle(parent), px = (v) => parseFloat(v) || 0, R = root.getBoundingClientRect()
          out.rows.push([parent.getBoundingClientRect().height - px(cs.paddingTop) - px(cs.paddingBottom) - px(cs.borderTopWidth) - px(cs.borderBottomWidth), R.height,
            (bar ?? box).getBoundingClientRect().bottom - R.top + px(getComputedStyle(root).borderBottomWidth)].map((v) => Math.round(v * 10) / 10))
          if (out.rows.length < 45) tick(); else out.done = true
        }; painted.port2.postMessage(0)
      }); tick()
    }).observe(document, { childList: true, subtree: true })
  })
  const judgeFill = (rows) => {
    const steps = (k) => rows.filter((r, i) => i === 0 || r[k] !== rows[i - 1][k]).length
    const part = (k) => ({ off: Math.max(...rows.map((r) => Math.abs(r[k] - r[0]))), steps: steps(k), back: rows.filter((r, i) => i && r[k] < rows[i - 1][k] - 0.5 && r[0] >= rows[i - 1][0]).length })
    const got = { given: steps(0), table: part(1), box: part(2) }
    return { ok: [got.table, got.box].every((p) => p.off <= 0.5 && p.back === 0 && p.steps <= got.given), got }
  }
  const slowDown = await page.context().newCDPSession(page)
  for (const [label, mode, rate, broken] of [['父層一次到位', 'once', 1], ['父層分階長', 'steps', 1], ['父層分階長、主執行緒慢 6 倍', 'steps', 6], ['拿掉 CSS 保底', 'steps', 1, 'css'], ['分階套上限', 'once', 1, 'steps']]) {
    await slowDown.send('Emulation.setCPUThrottlingRate', { rate })
    await loadStory(`${BASE}/iframe.html?id=design-system-components-datatable-展示--roadmap-all-in-one&viewMode=story&dt-fill=${mode}${broken ? `&dt-break=${broken}` : ''}`, '[data-datatable-panel="center"] [role="row"]')
    await page.waitForFunction(() => window.__fill?.done, null, { timeout: 30000 }).catch(() => {})
    const rows = await page.evaluate(() => (window.__fill?.done ? window.__fill.rows : null))
    if (!rows) { rec(`載入時 ${label}`, false, 'INSTRUMENT-FAIL 30 秒內沒記滿 45 格'); continue }
    const { ok, got } = judgeFill(rows)
    if (broken) rec(`對照:${label} → 載入那一條要紅`, !ok, JSON.stringify(got))
    else rec(`載入時 ${label}:每一格表格與捲動盒都等於父層給的高,不倒退、不多一階`, ok, JSON.stringify(got))
  }
  await slowDown.send('Emulation.setCPUThrottlingRate', { rate: 1 }); await slowDown.detach()

  // 父層是一般區塊、高由表格撐著、只有 max-height(60vh):CSS 分不出來,由程式量。量的必須是「最多給多高」,不是「現在多高」,
  // 不然列變多、視窗放大都長不回來;有分頁列時要塞進父層的是外面那一層。範例沒有這種父層,直接從原始碼打包一頁量。
  // 十六個弄壞的對照:量父層現在的高(列變多、視窗與外面來回要紅)、外面那一層不寫上限(兩種分頁要紅)、外框不是直排時不壓裡面那一層、量的那一下讓捲動盒攤開或讓直捲軸變高(捲動位置要紅)、有分頁列的那一層拿掉 min-w-0(橫排要紅)、抽離版面的表格照 CSS 分、抽離版面又自己給了高的也照剩下的壓、換定位時不重量(用 class、用 style 各一)、用 style 換時整段重來(捲動位置要紅)、父層只在掛上時找一次、父層改上限時不重量、只看到父層為止、父層 style 一變就重量、父層改上限時重綁(頁面收到錯誤);其餘照樣綠。
  const FILL_PAGE = `
    import * as React from 'react'; import { createRoot } from 'react-dom/client'
    import { DataTable } from './components/DataTable/data-table'; import { TooltipProvider } from './components/Tooltip/tooltip'; import { ScrollArea } from './components/ScrollArea/scroll-area'
    // 外框的 class 由量測端傳進來,樣式只編這一頁與元件原始碼裡寫到的,所以要在這裡寫一次(前後要留空白,貼著中文標點掃不到): block hidden md:block absolute inset-0 inset-x-0 bottom-0
    const COLS = [{ accessorKey: 'name', header: '品名', size: 200 }, { accessorKey: 'stock', header: '庫存', size: 120 }]
    const WIDE = [...COLS, ...['倉別', '供應商', '採購單', '到貨日', '備註'].map((header, i) => ({ accessorKey: 'more' + i, header, size: 200 }))]
    const rows = (n) => Array.from({ length: n }, (_, i) => ({ id: String(i), name: '棉質上衣 ' + i, stock: 40 + i }))
    function App() {
      const [s, set] = React.useState({ n: 4, paged: false, fixed: false }); window.__set = set
      // 內容區:外面會捲、裡面至少撐滿、多了就跟著長(對話框、側板、頁面);wrap = 產品在裡面再包一層直排
      const pane = <DataTable key={s.k} columns={COLS} data={rows(s.n)} maxHeight="100%" getRowId={(r) => r.id} aria-label="庫存" loading={s.loading} pagination={s.paged || undefined} />
      const inner = <div data-parent="" style={{ minHeight: '100%', padding: 16, boxSizing: 'border-box' }}>{s.above && <div style={{ height: s.above }}>說明</div>}{s.wrap ? <div style={{ display: 'flex', flexDirection: 'column' }}><div style={{ height: 40 }}>工具列</div>{pane}</div> : s.wide ? <div style={{ overflowX: 'auto' }}>{pane}</div> : pane}</div>
      if (s.pane) return s.area ? <ScrollArea fillY style={{ height: s.pane, width: 700 }}>{inner}</ScrollArea> : <div data-pane="" style={{ [s.hug ? 'maxHeight' : 'height']: s.pane, width: 700, overflow: 'auto' }}>{inner}</div>
      return <div style={{ height: s.outside, maxHeight: s.grand }}><div data-parent="" style={{ position: 'relative', width: 700, transform: s.shift && 'translateX(' + s.shift + 'px)', ...(s.fixed ? { height: 500 } : { maxHeight: s.limit ?? (s.outside ? '100%' : '60vh') }), ...(s.column && { display: 'flex', flexDirection: 'column' }), ...(s.row && { display: 'flex' }) }}>
        {s.fixed && <div data-bar="" style={{ height: 60, flexShrink: 0 }}>工具列</div>}
        <div style={s.layer ?? { display: 'contents' }}><DataTable key={s.k} className={s.cls} style={s.css} columns={s.row ? WIDE : COLS} data={rows(s.n)} maxHeight="100%" getRowId={(r) => r.id} aria-label="庫存" pagination={s.paged || undefined} /></div>
      </div></div>
    }
    createRoot(document.getElementById('root')).render(<TooltipProvider><App /></TooltipProvider>)`
  const EARLY = '內容區:資料先到,停在看得到的高、自己捲、只畫看得到的列', LATE = '內容區:先開、資料晚到(0 → 80 → 1,500、篩到 0 再回來、骨架換成資料)', SIZED = '內容區變高變矮、上面多一塊又收掉:跟得上', LOOPS = '內容區上面那塊變高變矮:頁面收到 0 次 ResizeObserver loop', CROWDED = '內容區裡別的東西佔掉一半以上:表格留看得到的一半高、自己捲,不會忽然整張長開', HUGGED = '內容區的高跟著內容:4 筆不撐滿、骨架也不撐滿'
  const FILL_BREAKS = [
    ['正式', null, []],
    ['對照:量父層現在的高', (src) => replaceOnce(src, /if \(!fixed\) box\.style\.paddingBottom = '99999px'/, ''), ['列由 4 筆變 60 筆', '視窗 900 → 400 → 900', '上限 100%:列變多、外面 500 → 220 → 500', '執行中父層只改上限', '上限寫在父層再外面一層,執行中改大改小']],
    ['對照:外面那一層不寫上限', (src) => replaceOnce(src, /;\(paged \?\? body\)\.style\.maxHeight = /, ';body.style.maxHeight = '), ['分頁列出現', '固定高 + 工具列 + 分頁', '外框寫 absolute bottom-0:讓開分頁列、工具列']], // 第三列也要紅:外面那一層高過父層,照它剩下的壓,表格蓋住分頁列 48px
    ['對照:外框不是直排時不壓裡面那一層', (src) => replaceOnce(src, /own\.display !== 'flex'/, 'false'), ['外框寫 hidden md:block', '外框寫 hidden md:block,捲到底後視窗改大小,捲動位置不動']], // 第二列也要紅:捲動盒整個攤開、沒有東西可捲,捲動位置一直是 0
    ['對照:量之前上限沒有壓成 0', (src) => replaceOnce(src, /maxHeight: '0px', borderBottom/, 'borderBottom'), ['外框寫 hidden md:block,捲到底後視窗改大小,捲動位置不動']],
    ['對照:撐內距不撐框線', (src) => replaceOnce(replaceOnce(src, /borderBottom: '99999px solid'/, "paddingBottom: '99999px'"), /body\.style\.borderBottom = ''/, "body.style.paddingBottom = ''"), ['外框寫 hidden md:block,捲到底後視窗改大小,捲動位置不動']],
    ['對照:有分頁列的那一層拿掉 min-w-0', (src) => replaceOnce(src, /'flex min-w-0 flex-col gap-/, "'flex flex-col gap-"), ['橫排、欄很寬:不撐出父層右緣']],
    ['對照:抽離版面的表格照 CSS 分', (src) => replaceOnce(src, /const lifted = [^\n]*/, 'const lifted = false'), ['外框寫 absolute bottom-0:讓開分頁列、工具列', '執行中換定位:換回一般不超出、換出去填滿、捲動位置不動']], // 第二列也要紅:換出去後照一般的壓,底下空 60px
    ['對照:抽離版面、自己給了高的也照剩下的壓', (src) => replaceOnce(src, /Math\.max\(left, table\.clientHeight\)/, 'left'), ['外框寫 absolute inset-0:填滿外框,底下不留空白', '執行中換定位:換回一般不超出、換出去填滿、捲動位置不動']], // 第二列也要紅:同一種空白
    ['對照:用 class 換定位時不重量', (src) => replaceOnce(src, /childList\.observe\(table, [^\n]*/, ''), ['執行中換定位:換回一般不超出、換出去填滿、捲動位置不動']],
    ['對照:用 style 換定位時不重量', (src) => replaceOnce(src, /\[style\?\.position\]\)/, '[])'), ['執行中換定位:換回一般不超出、換出去填滿、捲動位置不動']],
    ['對照:父層只在掛上時找一次', (src) => replaceOnce(src, /const found = resolveFillHeightParent\(outer\)/, 'const found = parentEl ?? resolveFillHeightParent(outer)'), ['執行中父層換人:外面那一層長出盒子、又收掉']],
    ['對照:父層改上限時不重量', (src) => replaceOnce(src, /limits\.observe\(el, [^\n]*/, ''), ['執行中父層只改上限', '上限寫在父層再外面一層,執行中改大改小', '父層只改跟高無關的 style:不重量']], // 最後一列也要紅:改上限時也不量了
    ['對照:只看到父層為止', (src) => replaceOnce(src, /limits\.observe\(el, /, 'if (!layers.slice(0, -1).includes(parentEl)) limits.observe(el, '), ['上限寫在父層再外面一層,執行中改大改小']],
    ['對照:父層 style 一變就重量', (src) => replaceOnce(src, /if \(now === limit\) return/, ''), ['父層只改跟高無關的 style:不重量']],
    ['對照:父層改上限時重綁,不當場量', (src) => replaceOnce(src, /limit = now\n\s*compute\(\)/, 'bind()'), ['父層只改上限:頁面收到 0 次 ResizeObserver loop']],
    ['對照:用 style 換定位時整段重來', (src) => replaceOnce(src, /showsPaginationBar, loadingBody\]\)/, 'showsPaginationBar, loadingBody, style?.position])'), ['執行中換定位:換回一般不超出、換出去填滿、捲動位置不動']],
    // 內容區那幾列的弄壞(最後一格 true):只跑那幾列;上面那些也不跑它們,省時間
    ['對照:父層會一直長就不設上限', (src) => replaceOnce(src, /const scroller = scrollerOf\(parent, [^\n]*/, 'const scroller = null as HTMLElement | null'), [EARLY, LATE, SIZED, CROWDED], true],
    ['對照:掛上時晚一步才量', (src) => replaceOnce(src, /compute\(\) \/\/ 畫之前先算一次/, 'queueMicrotask(compute)'), [EARLY, LATE, SIZED, CROWDED], true],
    ['對照:不認 ScrollArea 的記號', (src) => replaceOnce(src, /el\.hasAttribute\('data-radix-scroll-area-viewport'\) \|\| /, ''), [EARLY, SIZED], true], // 第二列也要紅:裡面有三步是 1,500 筆一開始就在 ScrollArea 裡。「0 次 ResizeObserver loop」不紅:捲動盒由量格子時決定,掛好之後量得到捲,晚一點就認得
    ['對照:只看父層那一層的兄弟', (src) => replaceOnce(src, /!scroller \|\| el === scroller \? null : el\.parentElement/, 'null'), [SIZED], true],
    ['對照:上面那塊變高時當場算', (src) => replaceOnce(src, /if \(!growing \|\| /, 'if (true || '), [LOOPS], true],
    ['對照:別的東西再多也只給剩下的', (src) => replaceOnce(src, /Math\.max\(room, Math\.floor\(scroller\.clientHeight \/ 2\)\)/, 'Math.max(0, room)'), [CROWDED], true],
    ['對照:只橫捲的那一層也當成捲動盒', (src) => replaceOnce(src, /\(el\) => el\.clientHeight < 99999/, '() => true'), [SIZED], true],
    ['對照:骨架照樣撐滿', (src) => replaceOnce(src, /!loadingBody \|\| grows/, '!loadingBody'), [HUGGED], true],
  ]
  const fillCss = await compileDsCss({ root: REPO_ROOT, extraSources: [FILL_PAGE] })
  queueBreaks('I37', FILL_BREAKS, async (page, [who, breakIt, mustFail, panes]) => {
    const mutate = breakIt ? mutantFor(REPO_ROOT, 'components/DataTable/data-table.tsx', breakIt) : undefined
    const code = await bundleDsHarness({ root: REPO_ROOT, harness: FILL_PAGE, harnessName: 'fill-block-parent.tsx', mutate }); mutate?.assertApplied()
    const tab = page; await tab.setViewportSize({ width: 1000, height: 900 }); await tab.goto('about:blank')
    await tab.setContent('<!doctype html><html data-theme="light"><body style="margin:0"><div id="root"></div></body></html>')
    await tab.addStyleTag({ content: fillCss }); await tab.addScriptTag({ content: code }); await tab.waitForSelector('[data-datatable-hscroll] [role="row"]')
    // [父層高, 表格(或分頁列)底離父層底, 捲動位置]
    const look = async () => { await settleAfterInteraction(tab, { frames: 10, capMs: 4000 }); return tab.evaluate(() => { const box = document.querySelector('[data-parent]').getBoundingClientRect(), last = document.querySelector('[data-parent] nav') ?? document.querySelector('[data-data-table-outer]'); return [box.height, last.getBoundingClientRect().bottom - box.bottom, document.querySelector('[data-datatable-hscroll]').scrollTop].map((v) => Math.round(v * 10) / 10) }) }
    const ask = async (state) => { await tab.evaluate((next) => window.__set(next), state); return look() }
    const got = {}, fits = ([height, over], want) => Math.abs(height - want) <= 0.5 && Math.abs(over) <= 0.5
    const judge = () => { if (!breakIt) for (const [name, [ok, seen]] of Object.entries(got)) rec(`一般區塊的父層:${name}`, ok, JSON.stringify(seen))
      else rec(`一般區塊的父層 ${who} → 只紅「${mustFail.join('」「')}」`, Object.entries(got).every(([name, [ok]]) => ok !== mustFail.includes(name)), JSON.stringify(got)) }
    await look()
    if (!breakIt || panes) {
      // 內容區裡的表格:資料先到、晚到都停在看得到的高、自己捲、表頭黏著、只畫看得到的列(先開對話框、1,500 筆晚到時,全部畫出來會卡好幾秒)。
      // [表格底離看得到的底, 內容區自己還要捲多少, 途中最多畫出幾列, 捲到底後表頭離內容區頂, 內容區高]
      await tab.evaluate(() => { const count = () => { window.__drawn = Math.max(window.__drawn ?? 0, document.querySelectorAll('[data-datatable-hscroll] [role="row"]').length) }; new MutationObserver(count).observe(document, { childList: true, subtree: true }) })
      const inPane = async (state) => { await tab.evaluate(() => { window.__drawn = 0 }); await ask({ paged: false, pane: 500, ...state }); return tab.evaluate(async () => {
        const pane = document.querySelector('[data-pane], [data-radix-scroll-area-viewport]'), last = document.querySelector('[data-data-table-outer]'), box = document.querySelector('[data-datatable-hscroll]'), top = pane.getBoundingClientRect().top
        const gap = pane.getBoundingClientRect().bottom - last.getBoundingClientRect().bottom, more = pane.scrollHeight - pane.clientHeight
        if (box) box.scrollTop = 1e6; pane.scrollTop = 1e6; await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(ok))))
        const head = document.querySelector('[role="columnheader"]').getBoundingClientRect().top - top; if (box) box.scrollTop = 0; pane.scrollTop = 0
        return [gap, more, window.__drawn, head, pane.clientHeight].map((v) => Math.round(v * 10) / 10) }) }
      const stops = ([gap, more, drawn, head]) => Math.abs(gap - 16) <= 1 && more <= 0 && drawn < 80 && head >= 0
      const early = [], late = [], PANES = { 一般: {}, 上面有一塊: { above: 100 }, 再包一層直排: { wrap: true }, 'ScrollArea(對話框、側板)': { area: true }, 高跟著內容: { hug: true } }
      for (const [name, extra] of Object.entries(PANES)) {
        early.push([name, ...await inPane({ n: 1500, k: 'early' + name, ...extra })])
        for (const n of [0, 80, 1500, 0, 1500]) { const seen = await inPane({ n, k: 'late' + name, ...extra }); if (n) late.push([name, ...seen]) }
        await inPane({ n: 0, k: 'load' + name, loading: true, ...extra }); late.push([name, ...await inPane({ n: 1500, k: 'load' + name, ...extra })])
      }
      got[EARLY] = [early.every(([, ...r]) => stops(r)), early]
      got[LATE] = [late.every(([, ...r]) => stops(r)), late]
      // 內容區變高變矮、上面(含更外面一層)多一塊又收掉:跟著變;別的東西佔掉一半以上:表格留看得到的一半高
      const resized = []; for (const more of [{ pane: 300 }, { pane: 600 }, { above: 80 }, {}, { above: 80, wrap: true, k: 'size2' }, { wrap: true, k: 'size2' }, { above: 130, wide: true, k: 'size4' }, { above: 40, wide: true, k: 'size4' }]) resized.push(await inPane({ n: 1500, k: 'size', ...more }))
      // 上面那塊在 ScrollArea 裡變高、變矮:頁面不丟「ResizeObserver loop」錯誤
      await tab.evaluate(() => { window.__paneLoops = 0; window.addEventListener('error', (e) => { if (/ResizeObserver loop/.test(e.message)) window.__paneLoops++ }) })
      for (const above of [40, 120, 60]) resized.push(await inPane({ n: 1500, k: 'size3', area: true, above }))
      const loops = await tab.evaluate(() => window.__paneLoops); got[LOOPS] = [loops === 0, loops]
      got[SIZED] = [resized.every((r) => stops(r)), resized]
// 上面那塊由剛好一半走到兩倍高:表格一直是 250(看得到的一半),外面剛好再捲「多出來的」那一段
      const crowded = []; for (const above of [217, 219, 400, 1000]) { const seen = await inPane({ n: 1500, k: 'crowd', above }); crowded.push([above, await tab.evaluate(() => Math.round(document.querySelector('[data-data-table-outer]').getBoundingClientRect().height)), seen[1], seen[2]]) }
      // 捲到一半時跨過那條線再回來:高度連續、捲動位置不動
      const crossed = []; for (const above of [150, 300, 150]) { await ask({ n: 1500, pane: 500, k: 'cross', above }); if (!crossed.length) { await tab.evaluate(() => { document.querySelector('[data-datatable-hscroll]').scrollTop = 2000 }); await look() } crossed.push(await tab.evaluate(() => [Math.round(document.querySelector('[data-data-table-outer]').getBoundingClientRect().height), document.querySelector('[data-datatable-hscroll]').scrollTop])) }
      got[CROWDED] = [JSON.stringify(crossed) === '[[318,2000],[250,2000],[318,2000]]' && crowded.every(([above, height, more, drawn]) => Math.abs(height - Math.max(250, 468 - above)) <= 1 && Math.abs(more - Math.max(0, above + 32 + 250 - 500)) <= 1 && drawn < 80), [...crowded, crossed]]
      // 高跟著內容的內容區(對話框 height="hug"):4 筆就 4 筆高,載入中的骨架照預設列數、不把它撐滿再縮回來
      const small = [await inPane({ n: 4, k: 'hug', hug: true, pane: 800 }), await inPane({ n: 0, k: 'hugload', hug: true, pane: 800, loading: true })]; got[HUGGED] = [small.every(([, , , , height]) => height > 100 && height < 700), small]
    }
    if (panes) { judge(); return }
    const many = await ask({ n: 60, paged: false, fixed: false }); got['列由 4 筆變 60 筆'] = [fits(many, 540), many]
    await tab.evaluate(() => { document.querySelector('[data-datatable-hscroll]').scrollTop = 120 })
    const back = []; for (const height of [900, 400, 900]) { await tab.setViewportSize({ width: 1000, height }); back.push(await look()) }
    got['視窗 900 → 400 → 900'] = [back.every((r, i) => fits(r, [540, 240, 540][i]) && r[2] === 120), back]
    const paged = await ask({ n: 60, paged: true, fixed: false }); got['分頁列出現'] = [fits(paged, 540), paged]
    const fixed = await ask({ n: 60, paged: true, fixed: true }); got['固定高 + 工具列 + 分頁'] = [fits(fixed, 500), fixed]
    // 高限寫在再外面一層、父層只寫 max-height:100%(只有 min-h-0 也是這一種):4 筆時跟著內容、不必直捲,變多、外面縮小再放大都填滿
    const outside = [await ask({ n: 4, paged: false, fixed: false, outside: 500 })]; const roomy = await tab.evaluate(() => { const box = document.querySelector('[data-datatable-hscroll]'); return box.scrollHeight - box.clientHeight })
    for (const height of [500, 220, 500]) outside.push(await ask({ n: 60, paged: false, fixed: false, outside: height }))
    got['上限 100%:列變多、外面 500 → 220 → 500'] = [roomy <= 0 && outside.slice(1).every((r, i) => fits(r, [500, 220, 500][i])), [roomy, ...outside]]
    // 產品改了外框的 display(手機藏、桌面顯示):外框不是直排了,捲動盒照樣不畫到外框外、4 筆變 60 筆照樣長
    const loose = [], kept = []; for (const more of [{ column: true, paged: false }, { column: false, paged: true }]) for (const n of [4, 60]) {
      await ask({ n, fixed: true, cls: 'hidden md:block', ...more })
      loose.push(await tab.evaluate(() => { const [table, box] = ['[data-data-table-outer]', '[data-datatable-hscroll]'].map((s) => document.querySelector(s).getBoundingClientRect()); return [table.height, box.bottom - table.bottom].map((v) => Math.round(v * 10) / 10) }))
      if (n === 4) continue
      // 捲到底之後視窗改大小(每次都會重量一次):捲動位置不動
      await tab.evaluate(() => { document.querySelector('[data-datatable-hscroll]').scrollTop = 1e6 }); const seen = [(await look())[2]]
      for (const height of [860, 900]) { await tab.setViewportSize({ width: 1000, height }); seen.push((await look())[2]) }
      kept.push(seen)
    }
    got['外框寫 hidden md:block'] = [loose.every(([, over]) => over <= 0.5) && loose[1][0] === 440 && loose[3][0] > loose[2][0], loose]
    got['外框寫 hidden md:block,捲到底後視窗改大小,捲動位置不動'] = [kept.every(([top, ...after]) => top > 100 && after.every((v) => v === top)), kept]
    // 橫排父層、欄比父層寬:有沒有分頁列都在表格裡橫捲,不撐出父層右緣(BL-1400)。[表格超出父層右緣, 分頁列超出, 表格裡可橫捲多少]
    const beside = []; for (const isPaged of [true, false]) {
      await ask({ n: 60, paged: isPaged, fixed: false, row: true })
      beside.push(await tab.evaluate(() => { const right = (s) => document.querySelector(s)?.getBoundingClientRect().right ?? 0, box = document.querySelector('[data-datatable-hscroll]'); return [right('[data-data-table-outer]') - right('[data-parent]'), right('[data-parent] nav') - right('[data-parent]'), box.scrollWidth - box.clientWidth].map((v) => Math.round(v * 10) / 10) }))
    }
    got['橫排、欄很寬:不撐出父層右緣'] = [beside.every(([table, bar, more]) => table <= 0.5 && bar <= 0.5 && more > 0), beside]
    // 產品把表格抽離版面(absolute):CSS 不會替它扣掉分頁列、工具列,照樣要讓開;自己給了高(inset-0)就填滿,底下不留空白(BL-1237)
    // [表格頂離前面那一塊的底, 表格底離父層底, 捲動盒底離表格底, 表格高];另記捲到底、視窗改大小前後的捲動位置
    const lifted = async (state) => {
      await ask({ n: 60, fixed: true, ...state })
      const measure = () => tab.evaluate(() => { const rect = (s) => document.querySelector(s)?.getBoundingClientRect(), table = rect('[data-data-table-outer]'), before = rect('[data-parent] nav') ?? rect('[data-bar]'); return [table.top - before.bottom, table.bottom - rect('[data-parent]').bottom, rect('[data-datatable-hscroll]').bottom - table.bottom, table.height].map((v) => Math.round(v * 10) / 10) })
      const seen = await measure(); await tab.evaluate(() => { document.querySelector('[data-datatable-hscroll]').scrollTop = 1e6 }); const tops = [(await look())[2]]
      for (const height of [860, 900]) { await tab.setViewportSize({ width: 1000, height }); tops.push((await look())[2]) }
      return [...seen, tops]
    }
    const stays = ([top, ...after]) => top > 100 && after.every((v) => v === top)
    const bottom = [await lifted({ cls: 'absolute inset-x-0 bottom-0', paged: true }), await lifted({ cls: 'absolute inset-x-0 bottom-0', paged: false, column: true })]
    got['外框寫 absolute bottom-0:讓開分頁列、工具列'] = [bottom.every(([gap, end, over, height, tops]) => gap >= -0.5 && Math.abs(end) <= 0.5 && over <= 0.5 && height > 300 && stays(tops)), bottom]
    const filled = [await lifted({ cls: 'absolute inset-0', paged: true }), await lifted({ cls: 'absolute inset-0', paged: false, column: true })]
    got['外框寫 absolute inset-0:填滿外框,底下不留空白'] = [filled.every(([, end, over, height, tops]) => Math.abs(end) <= 0.5 && Math.abs(over) <= 1.5 && height === 500 && stays(tops)), filled]
    // 執行中換定位(展開 / 收合):沒有東西變大小,也要重量,捲到一半的位置不動。用 class、用 style、寫了 block 再用 style 各一次:
    // 以 absolute inset-0 掛上、捲到 120 → 換回一般 → 再換出去。[換回一般:表格底離父層底, 表格高, 再換出去:捲動盒底離表格底, 兩次換完的捲動位置]
    const swapped = [], pinned = { position: 'absolute', inset: 0 }; for (const [k, [home, away]] of [[{}, { cls: 'absolute inset-0' }], [{}, { css: pinned }], [{ cls: 'block' }, { css: pinned }]].entries()) {
      const edges = () => tab.evaluate(() => { const [box, table, scroller] = ['[data-parent]', '[data-data-table-outer]', '[data-datatable-hscroll]'].map((s) => document.querySelector(s).getBoundingClientRect()); return [table.bottom - box.bottom, table.height, scroller.bottom - table.bottom].map((v) => Math.round(v * 10) / 10) })
      const base = { n: 60, fixed: true, k: `swap${k}`, ...home }
      await ask({ ...base, ...away }); await tab.evaluate(() => { document.querySelector('[data-datatable-hscroll]').scrollTop = 120 }); await look()
      const back = await ask(base), [over, height] = await edges(), out = await ask({ ...base, ...away }); swapped.push([over, height, (await edges())[2], back[2], out[2]])
    }
    got['執行中換定位:換回一般不超出、換出去填滿、捲動位置不動'] = [swapped.every(([over, height, gap, ...tops]) => Math.abs(over) <= 0.5 && height === 440 && Math.abs(gap) <= 1.5 && tops.every((v) => v === 120)), swapped]
    // 執行中父層換人(外面那一層由沒有盒子變成高 300 的盒子,再變回來)、父層只改上限(300 → 600):都沒有表格自己的東西變大小,也要跟上。每一步 [表格高, 捲動盒底離表格底, 捲動位置]
    const follow = async (steps) => { const seen = []; for (const [i, step] of steps.entries()) { const [, , top] = await ask({ n: 60, ...step }); if (!i) { await tab.evaluate(() => { document.querySelector('[data-datatable-hscroll]').scrollTop = 120 }); await look() }
      seen.push(await tab.evaluate((top) => { const [table, box] = ['[data-data-table-outer]', '[data-datatable-hscroll]'].map((s) => document.querySelector(s).getBoundingClientRect()); return [table.height, box.bottom - table.bottom, top].map((v) => Math.round(v * 10) / 10) }, i ? top : 120)) } return seen }
    const kept120 = (seen, heights) => seen.every(([height, over, top], i) => height === heights[i] && Math.abs(over) <= 1.5 && top === 120)
    const layer = { fixed: true, k: 'layer', cls: 'block' }, moved = await follow([layer, { ...layer, layer: { height: 300 } }, layer])
    got['執行中父層換人:外面那一層長出盒子、又收掉'] = [kept120(moved, [440, 300, 440]), moved]
    const limited = await follow([{ limit: 300, k: 'limit' }, { limit: 600, k: 'limit' }, { limit: 300, k: 'limit' }])
    got['執行中父層只改上限'] = [kept120(limited, [300, 600, 300]), limited]
    // 上限寫在父層再外面一層(父層 inherit)
    const grand = await follow([300, 600, 200, 500].map((max) => ({ grand: max, limit: 'inherit', k: 'grand' })))
    got['上限寫在父層再外面一層,執行中改大改小'] = [kept120(grand, [300, 600, 200, 500]), grand]
    // 拖動、進場動畫每一格都在改父層的 style:跟高無關的不重量(只有上限的父層,重量一次要多排兩次版)。數父層的 computedStyleMap 被讀幾次:只有量的時候會讀
    await ask({ n: 60, limit: 300, k: 'limit' }) // 先掛好再開始數:掛上時本來就會量
    await tab.evaluate(() => { window.__reads = 0; window.__loops = 0; const real = Element.prototype.computedStyleMap; Element.prototype.computedStyleMap = function () { if (this.matches('[data-parent]')) window.__reads += 1; return real.call(this) }; window.addEventListener('error', (event) => { if (/ResizeObserver loop/.test(event.message)) window.__loops += 1 }) })
    for (const shift of [1, 2, 3]) await ask({ n: 60, limit: 300, k: 'limit', shift })
    const idle = await tab.evaluate(() => window.__reads); await ask({ n: 60, limit: 600, k: 'limit', shift: 3 }); const measured = await tab.evaluate(() => window.__reads)
    got['父層只改跟高無關的 style:不重量'] = [idle === 0 && measured > 0, [idle, measured]]
    // 頁面跟著變高時,瀏覽器不丟「ResizeObserver loop」錯誤(產品的錯誤監看會收到)
    for (const limit of [300, 500, 350, 600]) await ask({ n: 60, limit, k: 'limit' })
    const loops = await tab.evaluate(() => window.__loops); got['父層只改上限:頁面收到 0 次 ResizeObserver loop'] = [loops === 0, loops]
    judge()
  })
}

// ── I68:樹狀表的層級讀屏聽得到(2026-12-27;WCAG 1.3.1)────────────────────────────────
// SSOT:data-table.spec.md「Nested rows」a11y 那一條與「ARIA / Pattern」。一般樹狀表的根節點是 `table`,列不准帶 aria-level(WAI-ARIA 1.2 row)→ 第 2 層以下的第一格有一個有名字、沒有字的圖;
// 試算表模式是 `treegrid`,列帶 aria-level / aria-expanded。範例沒有三層 + 左右釘選 + 虛擬捲動的樹狀表,直接從原始碼打包一頁量。
{
  const rec = (label, ok, detail = '') => { record('I68', label, ok, detail); console.log(`${ok ? '✓' : '✗'} I68 | ${label}${detail ? ' | ' + detail : ''}`) }
  const TREE_PAGE = `
    import * as React from 'react'; import { createRoot } from 'react-dom/client'; import { flushSync } from 'react-dom'
    import { DataTable } from './components/DataTable/data-table'; import { TooltipProvider } from './components/Tooltip/tooltip'
    const COLS = [{ accessorKey: 'no', header: '編號', size: 200 }, { accessorKey: 'name', header: '任務', size: 300 }, { accessorKey: 'owner', header: '負責人', size: 300 }, { accessorKey: 'state', header: '狀態', size: 120 }]
    // 列 id = 在樹裡的位置(3-0-1 = 第 3 層);每一枝三層,展開後 120 列,走虛擬捲動
    const node = (id, kids) => ({ id, no: 'T' + id, name: '巡檢項目 ' + id, owner: '王小明', state: '進行中', ...(kids && { kids }) })
    const TREE = Array.from({ length: 12 }, (_, i) => node(String(i), [0, 1, 2].map((j) => node(i + '-' + j, [0, 1].map((k) => node(i + '-' + j + '-' + k))))))
    const FLAT = Array.from({ length: 60 }, (_, i) => node(String(i)))
    function App() { const [s, set] = React.useState({ tree: true }), [expanded, setExpanded] = React.useState(true); window.__set = (next) => flushSync(() => { set(next); if (next.expanded !== undefined) setExpanded(next.expanded) })
      return <TooltipProvider><DataTable key={s.k} aria-label="任務" columns={COLS} data={s.tree ? TREE : FLAT} getRowId={(r) => r.id} maxHeight={300} style={{ width: 640 }} pinnedLeftColumns={s.pinned ? ['no'] : undefined} pinnedRightColumns={s.pinned ? ['state'] : undefined} spreadsheetMode={s.sheet} labels={s.labels && { rowLevel: (n) => 'L' + n }} tableOptions={s.tree ? { getSubRows: (r) => r.kids, state: { expanded }, onExpandedChange: setExpanded } : undefined} /></TooltipProvider> }
    createRoot(document.getElementById('root')).render(<App />)`
  const [PLAIN, SILENT, SHEET, FOLD, FLAT_SAME] = ['一般樹狀表:第 2 層以下第一格念得出第幾層,最上層不念,捲到哪都對', '一般樹狀表:多的那個圖沒有字、不佔位,複製(純文字、帶格式)與頁內搜尋帶不走', '試算表模式的樹狀表:treegrid,三個面板的列都帶層級,能展開的才帶展開', '收合、再展開、換字:跟著變', '不是樹狀的表:一個字都沒多']
  const TREE_BREAKS = [
    ['正式', null, []],
    ['對照:不放那個圖', (src) => replaceOnce(src, /depth > 0 && !isTreeGrid && </, 'false && <'), [PLAIN, SILENT, FOLD]],
    ['對照:最上層也念', (src) => replaceOnce(src, /depth > 0 && !isTreeGrid && </, '!isTreeGrid && <'), [PLAIN, FOLD]],
    ['對照:改放隱藏的字', (src) => replaceOnce(src, /<span data-dt-row-level role="img" aria-label=\{tableLabels\.rowLevel\(depth \+ 1\)\} className="sr-only select-none" \/>/, '<span className="sr-only">{tableLabels.rowLevel(depth + 1)}</span>'), [PLAIN, SILENT, FOLD]],
    ['對照:那個圖可以被選取', (src) => replaceOnce(src, /className="sr-only select-none" \/>/, 'className="sr-only" />'), [SILENT]],
    ['對照:試算表模式的樹狀表仍宣稱 grid', (src) => replaceOnce(src, /isTreeGrid \? 'treegrid' : 'grid'/, "'grid'"), [SHEET]],
    ['對照:層級由 0 起算', (src) => replaceOnce(src, /'aria-level': row\.depth \+ 1/, "'aria-level': row.depth"), [SHEET]],
    ['對照:table、grid 的列也掛層級', (src) => replaceOnce(src, /\.\.\.\(isTreeGrid && \{ 'aria-level'/, "...({ 'aria-level'"), [PLAIN, FOLD, FLAT_SAME]],
  ]
  const treeCss = await compileDsCss({ root: REPO_ROOT, extraSources: [TREE_PAGE] })
  queueBreaks('I68', TREE_BREAKS, async (page, [who, breakIt, mustFail]) => {
    const mutate = breakIt ? mutantFor(REPO_ROOT, 'components/DataTable/data-table.tsx', breakIt) : undefined
    const code = await bundleDsHarness({ root: REPO_ROOT, harness: TREE_PAGE, harnessName: 'tree-levels.tsx', mutate }); mutate?.assertApplied()
    await page.setViewportSize({ width: 1000, height: 700 }); await page.goto('about:blank')
    await page.setContent('<!doctype html><html data-theme="light"><body><div id="root"></div></body></html>')
    await page.addStyleTag({ content: treeCss }); await page.addScriptTag({ content: code }); await page.waitForSelector('[data-datatable-hscroll] [role="row"]')
    const settle = () => settleAfterInteraction(page, { frames: 10, capMs: 4000 })
    const show = async (state) => { await page.evaluate((next) => window.__set(next), state); await settle() }
    // 每一列(同一個 aria-rowindex 的幾段合起來):[id, 每一段的 aria-level, 每一段的 aria-expanded, 圖的名字];看頂、中、底三個位置
    const read = async () => { const seen = {}; for (const at of [0, 0.5, 1]) {
      await page.evaluate((t) => { const box = document.querySelector('[data-datatable-hscroll]'); box.scrollTop = (box.scrollHeight - box.clientHeight) * t }, at); await settle()
      Object.assign(seen, await page.evaluate(() => { const out = {}; for (const row of document.querySelectorAll('[data-datatable-rows] [role="row"]')) {
        const id = [...row.querySelectorAll('[data-cell-id]')][0]?.dataset.cellId.split(':')[0]; if (id === undefined) continue
        const r = (out[id] ??= { levels: [], open: [], says: [] }); r.levels.push(row.getAttribute('aria-level')); r.open.push(row.getAttribute('aria-expanded')); r.says.push(...[...row.querySelectorAll('[role="img"]')].map((e) => e.getAttribute('aria-label'))) } return out })) } return seen }
    const role = () => page.evaluate(() => document.querySelector('[data-data-table-outer]').getAttribute('role'))
    const depthOf = (id) => id.split('-').length, got = {}
    const says = (rows, word) => Object.entries(rows).every(([id, r]) => r.levels.every((v) => v === null) && r.open.every((v) => v === null) && r.says.join() === (depthOf(id) > 1 ? word(depthOf(id)) : ''))
    const many = (rows) => Object.keys(rows).length > 30 && new Set(Object.keys(rows).map(depthOf)).size === 3
    const zh = (n) => `第 ${n} 層`
    await show({ tree: true, k: 'plain' }); const plain = await read(), plainRole = await role()
    await show({ tree: true, k: 'pinned', pinned: true }); const pinned = await read()
    got[PLAIN] = [plainRole === 'table' && many(plain) && says(plain, zh) && many(pinned) && says(pinned, zh), [plainRole, Object.entries(plain).slice(0, 4), Object.entries(pinned).slice(0, 3)]]
    // 沒有字(整張表的字、選取起來複製的字都找不到「層」)、不佔位(拿掉之後每一格、每一顆箭頭都不動)
    await show({ tree: true, k: 'plain2' })
    const quiet = await page.evaluate(() => { const table = document.querySelector('[data-data-table-outer]'), marks = [...table.querySelectorAll('[role="img"][aria-label^="第"]')]; const at = () => [...table.querySelectorAll('[role="cell"], [data-dt-expander], [data-datatable-rows] [role="row"]')].map((e) => { const b = e.getBoundingClientRect(); return [b.x, b.y, b.width, b.height].join() }).join('|')
      const sel = getSelection(); sel.removeAllRanges(); sel.selectAllChildren(table); const copied = sel.toString(); sel.removeAllRanges()
      const before = at(); for (const m of marks) m.style.display = 'none'; const same = at() === before; for (const m of marks) m.style.display = ''
      return [marks.length, table.textContent.includes('層'), copied.includes('層'), copied.includes('巡檢項目'), same] })
    // 帶格式的複製(貼到文件、試算表)也不帶:真的按複製、貼進可編輯的一塊,看貼出來的 HTML
    await page.evaluate(() => getSelection().selectAllChildren(document.querySelector('[data-data-table-outer]'))); await page.keyboard.press('ControlOrMeta+c')
    await page.evaluate(() => { const box = document.createElement('div'); box.id = 'paste'; box.contentEditable = 'true'; document.body.append(box); box.focus() }); await page.keyboard.press('ControlOrMeta+v')
    const pasted = await page.evaluate(() => { const box = document.getElementById('paste'), html = box.innerHTML; box.remove(); return [html.includes('巡檢項目'), html.includes('層')] })
    got[SILENT] = [quiet[0] > 5 && !quiet[1] && !quiet[2] && quiet[3] && quiet[4] && pasted[0] && !pasted[1], [...quiet, ...pasted]]
    await show({ tree: true, sheet: true, pinned: true, k: 'sheet' }); const sheet = await read(), sheetRole = await role(), cells = await page.evaluate(() => document.querySelectorAll('[data-datatable-rows] [role="cell"]').length)
    got[SHEET] = [sheetRole === 'treegrid' && cells === 0 && many(sheet) && Object.entries(sheet).every(([id, r]) => r.levels.length >= 3 && r.levels.every((v) => v === String(depthOf(id))) && r.open.every((v) => v === (depthOf(id) < 3 ? 'true' : null)) && r.says.length === 0), [sheetRole, cells, Object.entries(sheet).slice(0, 4)]]
    // 只留第一枝展開:沒展開的列收起來,留下的層級照樣對;換字跟著換
    await show({ tree: true, k: 'fold', expanded: { 0: true } }); const folded = await read(); await show({ tree: true, k: 'fold', labels: true, expanded: { 0: true, '0-1': true } }); const reopened = await read()
    got[FOLD] = [Object.keys(folded).length === 15 && says(folded, zh) && Object.keys(reopened).length === 17 && says(reopened, (n) => `L${n}`), [Object.entries(folded).slice(0, 3), Object.entries(reopened).slice(0, 5)]]
    await show({ tree: false, k: 'flat' }); const flat = await read(), flatRole = await role(); await show({ tree: false, sheet: true, k: 'flat2' }); const flatSheet = await read(), flatSheetRole = await role()
    got[FLAT_SAME] = [flatRole === 'table' && flatSheetRole === 'grid' && [flat, flatSheet].every((rows) => Object.keys(rows).length > 20 && Object.values(rows).every((r) => r.levels.every((v) => v === null) && r.open.every((v) => v === null) && !r.says.length)), [flatRole, flatSheetRole, Object.entries(flat).slice(0, 2)]]
    if (!breakIt) for (const [name, [ok, seen]] of Object.entries(got)) rec(name, ok, JSON.stringify(seen))
    else rec(`${who} → 只紅「${mustFail.join('」「')}」`, Object.entries(got).every(([name, [ok]]) => ok !== mustFail.includes(name)), JSON.stringify(Object.fromEntries(Object.entries(got).map(([name, [ok]]) => [name, ok]))))
  })
}

// ── I69:執行中多出、拿掉一塊(勾選欄、操作欄、釘選欄),或開關列拖曳之後,欄寬照樣跟得上(2026-12-27)──────────────
// SSOT:data-table.spec.md 六之二不變條件 (6)「可以分的寬」。量法 = 同一張表執行中變過去,跟「一開始就那樣」的新表比每一欄表頭的左緣與寬、捲動盒的內容寬、有沒有橫捲軸。
// 2026-12-14 單盒結構後,多出一塊時捲動盒、表頭中間、內容那一層都不變大小,等觀察器響就停在舊的欄寬(0.1.0-beta.167 會縮);開關列拖曳是整張表換節點,觀察器盯著舊的(0.1.0-beta.167 也這樣)。
{
  const rec = (label, ok, detail = '') => { record('I69', label, ok, detail); console.log(`${ok ? '✓' : '✗'} I69 | ${label}${detail ? ' | ' + detail : ''}`) }
  const WIDTH_PAGE = `
    import * as React from 'react'; import { createRoot } from 'react-dom/client'; import { flushSync } from 'react-dom'
    import { DataTable } from './components/DataTable/data-table'; import { TooltipProvider } from './components/Tooltip/tooltip'
    const COLS = [{ accessorKey: 'no', header: '單號', size: 160 }, { accessorKey: 'vendor', header: '供應商', size: 220 }, { accessorKey: 'price', header: '金額', size: 120 }]
    const ROWS = Array.from({ length: 60 }, (_, i) => ({ id: 'r' + i, no: 'PO-' + i, vendor: '華東區供應商 ' + i, price: i * 120 })), LEFT = ['no'], RIGHT = ['price'], act = () => <button type="button" style={{ width: 64 }}>編輯</button>, noop = () => {}
    function App() { const [s, set] = React.useState({}); window.__set = (next) => flushSync(() => set(next))
      return <TooltipProvider><div data-density={s.density} style={{ width: s.w ?? 700, height: 400 }}><DataTable key={s.k} aria-label="採購單" columns={COLS} data={s.few ? ROWS.slice(0, 6) : ROWS} getRowId={(r) => r.id} maxHeight={s.max ?? 300} selectable={s.sel || undefined} rowActions={s.act ? act : undefined} pinnedLeftColumns={s.left ? LEFT : undefined} pinnedRightColumns={s.right ? RIGHT : undefined} enableRowDrag={s.drag} onRowReorder={noop} enableColumnResize={s.resize} /></div></TooltipProvider> }
    createRoot(document.getElementById('root')).render(<App />)`
  const [MORE, LESS, FRAME, DRAGGED] = ['多出一塊:欄寬、橫捲跟一開始就有的新表一樣', '拿掉一塊:欄寬長回去,跟一開始就沒有的新表一樣', '開、關列拖曳之後外框變寬、變窄、換密度:照樣跟上', '使用者拖過的欄寬:多出、拿掉一塊都不變']
  const WIDTH_BREAKS = [
    ['正式', null, []],
    ['對照:外框或直捲軸變了才重算可以分的寬(修前)', (src) => replaceOnce(src, /const centerBodyWidth = (scrollBoxWidth && [^\n]*)/, 'const centerBodyWidth = React.useMemo(() => $1, [scrollBoxWidth, vScrollbarSpacer])'), [MORE, LESS, FRAME]], // 第三列也要紅:開了列拖曳多出操作欄,換密度時外框沒變寬,欄寬還停在舊的
    ['對照:整張表重新掛上,觀察器不重接(修前)', (src) => replaceOnce(src, /(roBorder\.disconnect\(\) \}\n {2}\}, \[measureScrollbarGutters), frame, bumpShellTick\]/, '$1]'), [MORE, FRAME]], // 第一列也要紅:開列拖曳那一刻就換了節點,縮好之後沒有人重看,橫捲軸還留著
    ['對照:拖欄寬模式也重新分配', (src) => replaceOnce(replaceOnce(src, /enableColumnResize \? 0 : centerBodyWidth/, 'centerBodyWidth'), /if \(enableColumnResize\) return NO_RESOLVED_WIDTHS/, ''), [DRAGGED]],
  ]
  const widthCss = await compileDsCss({ root: REPO_ROOT, extraSources: [WIDTH_PAGE] })
  queueBreaks('I69', WIDTH_BREAKS, async (page, [who, breakIt, mustFail]) => {
    const mutate = breakIt ? mutantFor(REPO_ROOT, 'components/DataTable/data-table.tsx', breakIt) : undefined
    const code = await bundleDsHarness({ root: REPO_ROOT, harness: WIDTH_PAGE, harnessName: 'column-widths.tsx', mutate }); mutate?.assertApplied()
    await page.setViewportSize({ width: 1200, height: 700 }); await page.goto('about:blank')
    await page.setContent('<!doctype html><html data-theme="light"><body><div id="root"></div></body></html>')
    await page.addStyleTag({ content: widthCss }); await page.addScriptTag({ content: code }); await page.waitForSelector('[data-datatable-hscroll] [role="row"]')
    let key = 0; const seen = { [MORE]: [], [LESS]: [], [FRAME]: [], [DRAGGED]: [] }
    const show = async (state) => { await page.evaluate((next) => window.__set(next), state); await settleAfterInteraction(page, { frames: 6, capMs: 4000 }) }
    const read = () => page.evaluate(() => { const box = document.querySelector('[data-datatable-hscroll]'), left = box.getBoundingClientRect().left; return [...document.querySelectorAll('[role="columnheader"]')].map((h) => { const r = h.getBoundingClientRect(); return `${Math.round(r.left - left)}+${Math.round(r.width)}` }).join(' ') + ` 內容 ${box.scrollWidth}/${box.clientWidth} 高 ${box.scrollHeight}${document.querySelector('[data-datatable-hscroll-proxy]') ? ' 橫捲' : ''}` })
    const fresh = async (state) => { await show({ ...state, k: 'fresh' + ++key }); return read() }
    const same = (name, what, live, want) => { if (live !== want) seen[name].push(`${what}:${live} ≠ ${want}`) }
    const BLOCKS = { 勾選欄: { sel: true }, 操作欄: { act: true }, 釘左欄: { left: true }, 釘右欄: { right: true }, 列拖曳: { drag: true }, 勾選加操作: { sel: true, act: true } }
    for (const [shape, base] of [['固定上限', {}], ['沒有上限', { max: 'none', few: true }], ['填滿高度', { max: '100%' }]]) {
      const without = await fresh(base)
      for (const [block, on] of Object.entries(BLOCKS)) {
        const want = await fresh({ ...base, ...on }), k = 'live' + ++key
        await show({ ...base, k }); await show({ ...base, ...on, k }); same(MORE, `${shape} ${block}`, await read(), want)
        // 一開始就有、執行中拿掉:從新的一張開始,不接在上面後面(記著舊值的表,多了再拿掉剛好回到記著的那個,量不到)
        await show({ ...base, ...on, k: k + 'on' }); await show({ ...base, k: k + 'on' }); same(LESS, `${shape} ${block}`, await read(), without)
      }
      // 開著、開了又關:整張表換過節點,之後外面再變
      for (const [what, steps] of [['開著', [{ drag: true }]], ['開了又關', [{ drag: true }, { drag: false }]]]) for (const later of [{ w: 1000 }, { w: 420 }, { density: 'lg' }]) {
        const k = 'frame' + ++key, end = { ...base, ...steps.at(-1), ...later }
        await show({ ...base, k }); for (const step of steps) await show({ ...base, ...step, k }); await show({ ...end, k })
        const live = await read(); same(FRAME, `${shape} ${what} ${JSON.stringify(later)}`, live, await fresh(end))
      }
    }
    // 真的拖一次第一欄的把手,再多出、拿掉勾選欄與操作欄:每一欄的寬都不變
    const width = () => page.evaluate(() => ['no', 'vendor', 'price'].map((id) => Math.round(document.querySelector(`[role="columnheader"][data-column-id="${id}"]`).getBoundingClientRect().width)).join())
    await show({ resize: true, k: 'drag' }); const grip = await page.locator('[role="separator"]').first().boundingBox()
    await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2); await page.mouse.down(); await page.mouse.move(grip.x + 80, grip.y + 8, { steps: 4 }); await page.mouse.up(); await page.mouse.move(1190, 690)
    await settleAfterInteraction(page, { frames: 6, capMs: 4000 }); const mine = await width(), after = []
    for (const on of [{ sel: true, act: true }, {}, { left: true }, {}]) { await show({ resize: true, k: 'drag', ...on }); after.push(await width()) }
    if (!(parseInt(mine) > 200 && after.every((w) => w === mine) && mine.endsWith(',220,120'))) seen[DRAGGED].push(`拖完 ${mine},之後 ${after.join(' / ')}`)
    if (!breakIt) for (const [name, off] of Object.entries(seen)) rec(name, off.length === 0, off.slice(0, 4).join(';') || (name === DRAGGED ? `拖完 ${mine}` : ''))
    else rec(`${who} → 只紅「${mustFail.join('」「')}」`, Object.entries(seen).every(([name, off]) => (off.length === 0) !== mustFail.includes(name)), JSON.stringify(Object.fromEntries(Object.entries(seen).map(([name, off]) => [name, off.length]))))
  })
}

// ── I39:編輯中的列捲走再捲回,編輯框 / 焦點 / 草稿都還在(2026-11-05 審查 D2 立;2026-11-16 A25 拆出「捲走」這一半先上)──────
// 列被捲出虛擬範圍就被卸載 → 一般 inlineEdit 打到一半的草稿沒提交也沒提示就丟了、覆蓋層編輯器焦點掉到 body(兩容器結構就有,
// 2026-11-16 瀏覽器實測:roadmap 一般 inlineEdit 捲到底再捲回值回到原值)。修法:編輯中的列永遠在虛擬範圍裡(data-table.tsx `editingRowIndexes`)。
// 用程式捲到底再捲回量,跟平台鍵位無關(Linux CI 一樣量得到)。「覆蓋層編輯中按 End / PageDown 表格不捲」那一半跟單一捲動盒一起上(Q2b)。
{
  const prevView = page.viewportSize()
  await page.setViewportSize({ width: 1280, height: 900 })
  const edState = (rootSel) => page.evaluate((rootSel) => {
    const root = document.querySelector(rootSel)
    const sc = root.querySelector('[data-datatable-hscroll]') ?? root.querySelector('[data-datatable-panel="center"]')
    const a = document.activeElement
    const ed = a && /^(INPUT|TEXTAREA)$/.test(a.tagName) && root.contains(a) ? a : null
    return { active: a === document.body ? 'BODY' : a?.tagName ?? 'none', editing: !!ed, value: ed ? ed.value : null, scrollTop: sc.scrollTop, scrollMax: sc.scrollHeight - sc.clientHeight }
  }, rootSel)
  const scrollTo = async (rootSel, y) => { await page.evaluate(([rootSel, y]) => { const root = document.querySelector(rootSel); const sc = root.querySelector('[data-datatable-hscroll]') ?? root.querySelector('[data-datatable-panel="center"]'); sc.scrollTop = y }, [rootSel, y]); await settleAfterInteraction(page, { frames: 10 }) }
  for (const [label, storyId, enter, rootSel] of [
    ['覆蓋層編輯器(試算表)', 'spreadsheet-cursor-contract', 'double', '[role="grid"][data-data-table-outer]'],
    ['一般 inlineEdit', 'roadmap-all-in-one', 'single', '[data-data-table-outer]'],
  ]) {
    await loadStory(`${BASE}/iframe.html?id=design-system-components-datatable-展示--${storyId}&viewMode=story`, '[data-cell-id]')
    // 第 2 列第一個點下去會出文字輸入框的格
    const cells = await page.evaluate((rootSel) => [...document.querySelector(rootSel).querySelectorAll('[data-datatable-panel="center"] [role="row"]')].slice(1, 2)
      .flatMap((r) => [...r.querySelectorAll('[data-cell-id]')].map((c) => { const b = c.getBoundingClientRect(); return { id: c.getAttribute('data-cell-id'), x: b.left + Math.min(b.width / 2, 60), y: b.top + b.height / 2 } }))
      .filter((c) => c.x > 0 && c.x < 1200), rootSel)
    let found = null
    for (const c of cells) {
      await page.mouse.click(c.x, c.y)
      if (enter === 'double') { await settleAfterInteraction(page, { frames: 4 }); await page.mouse.click(c.x, c.y) }
      await settleAfterInteraction(page, { frames: 6 })
      const ok = await page.evaluate(() => { const a = document.activeElement; return !!a && a.tagName === 'INPUT' && (a.type === 'text' || a.type === '') })
      if (ok) { found = c; break }
      await page.keyboard.press('Escape')
      await settleAfterInteraction(page, { frames: 4 })
    }
    if (!found) { record('I39', `${label}:找得到可輸入文字的格(否則以下斷言空轉)`, false, `候選 ${cells.length} 格都沒有文字輸入框`); continue }
    await page.keyboard.type('ZZ')
    await settleAfterInteraction(page, { frames: 4 })
    const s0 = await edState(rootSel)
    record('I39', `${label}:前置 —— 編輯中、草稿以 ZZ 結尾(格 ${found.id})`, s0.editing && /ZZ$/.test(s0.value ?? ''), JSON.stringify(s0))
    const before = await edState(rootSel)
    if (before.scrollMax < 200) { record('I39', `${label}:表格真的捲得動(scrollMax ${before.scrollMax})`, false, '捲不動 = 捲走那一半是空轉'); continue }
    await scrollTo(rootSel, before.scrollMax)
    const far = await edState(rootSel)
    await scrollTo(rootSel, before.scrollTop)
    const back = await edState(rootSel)
    record('I39', `${label}:編輯中表格被捲到底(${far.scrollTop})再捲回來 —— 編輯框沒被卸載、焦點與草稿都還在`,
      far.scrollTop > before.scrollTop + 100 && far.editing && back.editing && /ZZ$/.test(back.value ?? ''), `捲到底 ${JSON.stringify(far)} / 捲回 ${JSON.stringify(back)}`)
    await page.keyboard.press('Escape')
  }
  await page.setViewportSize(prevView)
}

// ── I40:select 欄依列可選項(`meta.getRowOptions`;2026-11-26,user 第五輪決策卡 C4 點選「B:只列可選的」)──────────────
// 規則住 data-table.spec.md「七、Column Type」依列可選項段。三件事 + 各自的對照組:
//   (a) 判定表:lib/row-select-options.ts 的 rowSelectOptions(真的那支)—— 期望值是手寫的規則,不是抄輸出;
//       四個突變(忽略 getRowOptions / 不補回目前值 / 補回放最後 / 把停用項濾掉)每個都必須被至少一格抓到,抓不到 = 判定表沒在分辨。
//   (b) 呼叫端(M32「值是誰算的」):SelectCell 編輯態吃 rowSelectOptions(整欄, getRowOptions(row), 值)、檢視態仍吃整欄;
//       data-table.tsx 兩條畫格子的路都把 row 傳進格子;篩選面板的值清單讀整欄 meta.options。每條規則式都在記憶體裡的壞版本上跑一次,必須不成立。
//   (c) 瀏覽器(專案排程全功能整合,狀態欄):完成的列選單沒有「未開始」、目前值「完成」補回且打勾、觸發欄位顯示「完成」;
//       未開始的列選單不同(同一欄每列不同);儀器對照 = 同一支讀選單的程式讀優先級欄(沒有 getRowOptions)要讀到全部 4 項;
//       篩選面板的狀態值清單仍是整欄 5 項(照整欄順序)。test-data-table-invariants.mjs 另在建置複本裡往這兩個選單塞 / 拔一項,證明 (c) 會紅。
{
  // (a) 判定表
  const S = (value, label, extra = {}) => Object.freeze({ value, label, ...extra })
  const NS = S('not-started', '未開始'), IP = S('in-progress', '進行中'), BL = S('blocked', '受阻'), DN = S('done', '完成'), CX = S('cancelled', '取消')
  const COL = Object.freeze([NS, IP, BL, DN, CX])
  const F = (...xs) => Object.freeze(xs)
  // [名稱, 整欄, 這一列(undefined = 沒給 getRowOptions), 目前值, 期望(value 依序), 期望停用旗標(選填)]
  const CASES = [
    ['沒給 getRowOptions → 整欄全部(現況)', COL, undefined, 'done', ['not-started', 'in-progress', 'blocked', 'done', 'cancelled']],
    ['目前值在這一列清單裡 → 原樣、照回傳順序', COL, F(IP, BL, DN), 'in-progress', ['in-progress', 'blocked', 'done']],
    ['目前值「完成」不在清單(只能回進行中)→ 補回在整欄順序的位置', COL, F(IP), 'done', ['in-progress', 'done']],
    ['補回插在中間:受阻 → 清單 [進行中, 取消]', COL, F(IP, CX), 'blocked', ['in-progress', 'blocked', 'cancelled']],
    ['補回插在最前:未開始 → 清單 [進行中, 取消]', COL, F(IP, CX), 'not-started', ['not-started', 'in-progress', 'cancelled']],
    ['整欄也沒有目前值 → 不補(交給 Select 原值顯示)', COL, F(IP), 'archived', ['in-progress']],
    ['目前值是 null → 不補', COL, F(IP, CX), null, ['in-progress', 'cancelled']],
    ['目前值是空字串 → 不補', COL, F(IP, CX), '', ['in-progress', 'cancelled']],
    ['這一列沒有任何可選 → 只剩目前值', COL, F(), 'done', ['done']],
    ['列出但停用:回傳項目的 disabled 原樣保留(不被濾掉)', COL, F(S('not-started', '未開始', { disabled: true }), IP, S('done', '完成', { disabled: true })), 'in-progress', ['not-started', 'in-progress', 'done'], [true, false, true]],
  ]
  const judge = (impl, [, col, row, value, wantValues, wantDisabled]) => {
    let got
    try { got = impl(col, row, value) } catch (error) { return { ok: false, got: `丟例外 ${error.message}` } }
    const values = got.map((o) => o.value)
    const okValues = JSON.stringify(values) === JSON.stringify(wantValues)
    const okDisabled = !wantDisabled || JSON.stringify(got.map((o) => o.disabled === true)) === JSON.stringify(wantDisabled)
    // 補回的那一項 = 整欄那一項(文字一致,觸發欄位才顯示「完成」不是 done)
    const okLabels = got.every((o) => { const c = col.find((x) => x.value === o.value); return !c || o.label === c.label })
    return { ok: okValues && okDisabled && okLabels, got: `[${values}]${wantDisabled ? ` 停用 [${got.map((o) => o.disabled === true)}]` : ''}` }
  }
  for (const c of CASES) {
    const v = judge(rowSelectOptions, c)
    record('I40', `判定表|${c[0]}`, v.ok, `得 ${v.got},期望 [${c[4]}]`)
  }
  const MUTANTS = [
    ['忽略 getRowOptions(編輯器永遠列整欄)', (col) => [...col]],
    ['不補回目前值(值被清成原始字)', (col, row) => [...(row ?? col)]],
    ['補回放在最後(不照整欄順序)', (col, row, value) => { if (row === undefined) return [...col]; const cur = col.find((o) => o.value === value); return value == null || value === '' || !cur || row.some((o) => o.value === value) ? [...row] : [...row, cur] }],
    ['把停用項濾掉(「列出但停用」做不到)', (col, row, value) => rowSelectOptions(col, row?.filter((o) => !o.disabled), value)],
  ]
  for (const [name, impl] of MUTANTS) {
    const caught = CASES.filter((c) => !judge(impl, c).ok).length
    record('I40', `判定表對照組|突變「${name}」被抓到 ${caught} 格(必須 ≥ 1)`, caught >= 1)
  }

  // (b) 呼叫端:每條規則式在真原始碼上成立、在記憶體裡的壞版本上不成立
  const DT = 'packages/design-system/src/components/DataTable'
  const cellSrc = readFileSync(join(ROOT, DT, 'cell-registry.tsx'), 'utf8')
  const tableSrc = readFileSync(join(ROOT, DT, 'data-table.tsx'), 'utf8')
  const filterSrc = readFileSync(join(ROOT, DT, 'data-table-filter-panel.tsx'), 'utf8')
  const selectCellBody = (src) => { const s = src.indexOf('function SelectCell('); const e = src.indexOf('function MultiSelectCell(', s); return s >= 0 && e > s ? src.slice(s, e) : '' }
  const CALLERS = [
    ['SelectCell 編輯態的選項 = rowSelectOptions(整欄 meta.options, meta.getRowOptions(row), 值)', cellSrc,
      (src) => { const b = selectCellBody(src); return /rowSelectOptions\(meta\?\.options \?\? \[\], [^\n]*meta\.getRowOptions\(row\)[^\n]*, value\)/.test(b) && /key="edit"[\s\S]*?options=\{editOptions \?\? \[\]\}/.test(b) },
      (src) => src.replace('options={editOptions ?? []}', 'options={meta?.options ?? []}')],
    ['SelectCell 檢視態仍用整欄 meta.options 查顯示文字', cellSrc,
      (src) => /key="view"[\s\S]*?options=\{meta\?\.options \?\? \[\]\}[\s\S]*?key="edit"/.test(selectCellBody(src)),
      (src) => { const b = selectCellBody(src); return src.replace(b, b.replace(/(key="view"[\s\S]*?)options=\{meta\?\.options \?\? \[\]\}/, '$1options={editOptions ?? []}')) }],
    ['data-table.tsx 一般格(MemoCellSlot)把 row.original 傳進格子', tableSrc,
      (src) => /row=\{cell\.row\.original\}/.test(src) && /onRequestEdit=\{onRequestEdit\}\s*ariaLabel=\{ariaLabel\}\s*row=\{row\}/.test(src),
      (src) => src.replace('row={cell.row.original}', '')],
    ['data-table.tsx 試算表浮層編輯器(activeEditorRender)也把 row.original 傳進格子', tableSrc,
      (src) => /mode="edit"[\s\S]{0,1200}?row=\{row\.original\}/.test(src),
      (src) => src.replace(/row=\{row\.original\}/, '')],
    ['篩選面板的值清單讀整欄 meta.options,全檔不讀 getRowOptions', filterSrc,
      (src) => /options: meta\?\.options,/.test(src) && !/getRowOptions/.test(src),
      (src) => src.replace('options: meta?.options,', 'options: meta?.getRowOptions?.({}) ?? meta?.options,')],
  ]
  for (const [name, src, holds, breakIt] of CALLERS) {
    record('I40', `呼叫端|${name}`, holds(src))
    const broken = breakIt(src)
    record('I40', `呼叫端對照組|${name}:改壞後規則式必須不成立`, broken !== src && !holds(broken), broken === src ? '改壞的替換沒有命中(對照組空轉)' : '')
  }

  // (c) 瀏覽器
  const prevView = page.viewportSize()
  await page.setViewportSize({ width: 1280, height: 900 })
  await loadStory(`${BASE}/iframe.html?id=design-system-components-datatable-展示--roadmap-all-in-one&viewMode=story`, '[data-cell-id]')
  // 讀目前開著的選單(cmdk):每一項的文字、是否打勾(內層 MenuItem 的 data-selected)、是否停用
  const readMenu = () => page.evaluate(() => {
    const roots = [...document.querySelectorAll('[data-radix-popper-content-wrapper] [cmdk-root]')]
    const opts = roots.flatMap((r) => [...r.querySelectorAll('[role="option"]')])
    return opts.map((o) => ({ label: o.textContent.trim(), checked: !!o.querySelector('[role="presentation"][data-selected]'), disabled: o.getAttribute('aria-disabled') === 'true' }))
  })
  const waitMenu = async () => {
    try { await page.waitForSelector('[data-radix-popper-content-wrapper] [cmdk-root] [role="option"]', { timeout: 5000 }) } catch { return false }
    await settleAfterInteraction(page, { frames: 6 })
    return true
  }
  const closeAll = async () => { for (let i = 0; i < 3; i++) { await page.keyboard.press('Escape'); await settleAfterInteraction(page, { frames: 4 }) } }
  const openCellEditor = async (cellId) => {
    const box = await page.evaluate((cellId) => {
      const c = [...document.querySelectorAll(`[data-cell-id="${cellId}"]`)].find((el) => el.getBoundingClientRect().width > 0)
      if (!c) return null
      const b = c.getBoundingClientRect()
      return { x: b.left + Math.min(b.width / 2, 50), y: b.top + b.height / 2 }
    }, cellId)
    if (!box) return { ok: false, why: `找不到格 ${cellId}` }
    await page.mouse.click(box.x, box.y)
    if (!(await waitMenu())) return { ok: false, why: `點 ${cellId} 後 5 秒內沒有選單` }
    const trigger = await page.evaluate((cellId) => {
      const c = [...document.querySelectorAll(`[data-cell-id="${cellId}"]`)].find((el) => el.getBoundingClientRect().width > 0)
      const t = c?.querySelector('[role="combobox"]')
      return t ? t.textContent.trim() : null
    }, cellId)
    return { ok: true, menu: await readMenu(), trigger }
  }
  const labels = (m) => m.map((o) => o.label)
  const FULL = ['未開始', '進行中', '受阻', '完成', '取消']

  // 儀器對照:同一支讀選單的程式讀優先級欄(沒有 getRowOptions)→ 全部 4 項。讀不到全部 = 下面「沒有某一項」不算數。
  const pri = await openCellEditor('RDM-103:priority')
  const instrumentOk = pri.ok && JSON.stringify(labels(pri.menu)) === JSON.stringify(['P0', 'P1', 'P2', 'P3'])
  record('I40', '瀏覽器儀器對照|讀選單的程式在優先級欄(沒有 getRowOptions)讀到全部 4 項 P0–P3', instrumentOk, pri.ok ? `讀到 [${labels(pri.menu)}]` : `INSTRUMENT-FAIL ${pri.why}`)
  await closeAll()
  if (instrumentOk) {
    // 完成的列(RDM-103):只能重新開啟回進行中 → 選單 [進行中, 完成(補回、打勾)];未開始不出現
    const done = await openCellEditor('RDM-103:status')
    record('I40', '瀏覽器|完成的列(RDM-103):選單 = [進行中, 完成],不允許的「未開始」「受阻」「取消」不出現',
      done.ok && JSON.stringify(labels(done.menu)) === JSON.stringify(['進行中', '完成']), done.ok ? `選單 [${labels(done.menu)}]` : done.why)
    record('I40', '瀏覽器|完成的列:目前值不在該列清單也正確顯示 —— 選單裡「完成」打勾、觸發欄位顯示「完成」(不是 done、不是空白)',
      done.ok && done.menu.some((o) => o.label === '完成' && o.checked) && done.menu.filter((o) => o.checked).length === 1 && done.trigger === '完成',
      done.ok ? `打勾 [${done.menu.filter((o) => o.checked).map((o) => o.label)}],觸發欄位「${done.trigger}」` : done.why)
    await closeAll()
    // 未開始的列(RDM-101):[未開始(補回、打勾), 進行中, 取消] —— 同一欄每列不同
    const ns = await openCellEditor('RDM-101:status')
    record('I40', '瀏覽器|未開始的列(RDM-101):選單 = [未開始, 進行中, 取消](與完成的列不同 = 依列),「完成」不出現',
      ns.ok && JSON.stringify(labels(ns.menu)) === JSON.stringify(['未開始', '進行中', '取消']) && ns.menu.find((o) => o.label === '未開始')?.checked === true, ns.ok ? `選單 [${labels(ns.menu)}]` : ns.why)
    await closeAll()
    // Esc 取消後值沒變(補回的那一項只是顯示,不會自己提交)
    const after = await page.evaluate(() => [...document.querySelectorAll('[data-cell-id="RDM-103:status"]')].find((el) => el.getBoundingClientRect().width > 0)?.textContent.trim())
    record('I40', '瀏覽器|開過編輯器再 Esc,完成的列仍顯示「完成」(補回不會改值)', after === '完成', `格子文字「${after}」`)
  }

  // 篩選面板:狀態欄的值清單仍是整欄 5 項(照整欄順序)
  const filterMenu = await (async () => {
    const btn = page.locator('button[aria-label="篩選"]').first()
    if (!(await btn.count())) return { ok: false, why: '找不到「篩選」按鈕' }
    await btn.click()
    try { await page.waitForSelector('[aria-label="篩選欄位"]', { timeout: 5000 }) } catch { return { ok: false, why: '篩選面板沒有出現欄位下拉' } }
    await settleAfterInteraction(page, { frames: 6 })
    await page.locator('[aria-label="篩選欄位"]').first().click()
    if (!(await waitMenu())) return { ok: false, why: '欄位下拉沒有選單' }
    await page.locator('[data-radix-popper-content-wrapper] [cmdk-root] [role="option"]', { hasText: /^狀態$/ }).first().click()
    await settleAfterInteraction(page, { frames: 6 })
    try { await page.waitForSelector('[aria-label="狀態 篩選值"]', { timeout: 5000 }) } catch { return { ok: false, why: '選了狀態後沒有「狀態 篩選值」' } }
    await page.locator('[aria-label="狀態 篩選值"]').first().click()
    if (!(await waitMenu())) return { ok: false, why: '狀態篩選值沒有選單' }
    return { ok: true, menu: await readMenu() }
  })()
  record('I40', '瀏覽器|篩選面板的狀態值清單 = 整欄 5 項 [未開始, 進行中, 受阻, 完成, 取消](不受 getRowOptions 影響)',
    filterMenu.ok && JSON.stringify(labels(filterMenu.menu)) === JSON.stringify(FULL), filterMenu.ok ? `讀到 [${labels(filterMenu.menu)}]` : `INSTRUMENT-FAIL ${filterMenu.why}`)
  await closeAll()
  await page.setViewportSize(prevView)
  // 本段逐條印出(上面的 PASS 清單只印到 I1–I8 那一段;I40 的判定表、對照組與瀏覽器結果要看得到,不只算進總數)
  console.log('\n--- I40 select 欄依列可選項 ---')
  console.log([...passes, ...failures].filter((l) => l.includes(' I40 | ')).join('\n'))
}

// ── I41:釘選欄的空表 —— 空狀態「跨全欄」畫面上也跨、Empty 對可見寬置中、表身沒有凍結線(2026-11-26,產品 canary 回報 C2)──────
// data-table.spec.md「空表」;story = 展示 / 空狀態「釘選欄的空表」(左釘選 SKU 100、右釘選 Updated 120 + 操作欄、欄寬總和 1000 > 容器 640)。
// 量像素:Empty 裡看得到的東西(文字 + 插圖)的外接框中心 vs 中間捲動區可見寬的中心,差 ≤ 1px;捲到最右再量一次(sticky 才留得住)。
// 表身那一段:沒有左右釘選面板、沒有凍結線元素;表頭照常有左右釘選區(前置:證明量到的是有釘選的那張)。可橫捲 → 中間區是 tab stop 且有名稱。
// 對照組(2026-11-26 實跑兩組):
// (1) 修前建置:data-table.tsx 的空表程式碼還原成 bd8fe7ae(story 與本閘用新版),另建一份 Storybook 用 --build= 量 →
//     前置綠(表頭左右釘選 2 區、可捲 386px);I41 其餘四條全紅:表身面板 2 個 / 凍結線 1 個、捲動 0 中心差 193px、
//     中間區沒有 tab stop(tabindex 與名稱都沒有)、捲到最右中心差 −193px;本閘其他斷言全綠(只紅這四條)。
// (2) 修後建置注入 CSS 只拿掉 Empty 內層的 sticky(C2 實作者實跑)→ 捲到最右那一條紅(中心差 −386px)。
{
  const STORY_EMPTY = `${BASE}/iframe.html?id=design-system-components-datatable-展示--empty-state&viewMode=story`
  await loadStory(STORY_EMPTY, '[data-datatable-header-panel="left"]')
  const pickRoot = () => {
    const roots = [...document.querySelectorAll('[data-data-table-outer]')]
      .filter((r) => r.querySelector('[data-datatable-header-panel="left"]') && r.querySelector('[role="row"][aria-rowindex="2"] [aria-colspan]'))
    return roots.length === 1 ? roots[0] : null
  }
  const measureEmpty = () => page.evaluate((pickSrc) => {
    const pick = new Function(`return (${pickSrc})()`)
    const root = pick()
    if (!root) return { err: '找不到唯一一張「有左釘選表頭的空表」' }
    const sc = root.querySelector('[data-datatable-hscroll]')
    const cell = root.querySelector('[role="row"][aria-rowindex="2"] [aria-colspan]')
    // 看得到的東西 = 文字節點 + svg 插圖(不量區塊盒:區塊盒可能是整格寬,中心恆等於格中心,量不出偏移)
    const rects = []
    const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT)
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (!n.textContent.trim()) continue
      const rg = document.createRange(); rg.selectNodeContents(n)
      for (const r of rg.getClientRects()) if (r.width > 0) rects.push(r)
    }
    for (const svg of cell.querySelectorAll('svg')) { const r = svg.getBoundingClientRect(); if (r.width > 0) rects.push(r) }
    if (!rects.length) return { err: 'Empty 裡量不到任何文字或插圖' }
    const left = Math.min(...rects.map((r) => r.left)), right = Math.max(...rects.map((r) => r.right))
    const s = sc.getBoundingClientRect()
    const visibleCenter = s.left + sc.clientLeft + sc.clientWidth / 2
    return {
      delta: Math.round(((left + right) / 2 - visibleCenter) * 100) / 100,
      scrollLeft: Math.round(sc.scrollLeft), maxScroll: sc.scrollWidth - sc.clientWidth,
      boundaries: root.querySelectorAll('.dtLeftBoundary, .dtRightBoundary').length,
      bodyPanels: root.querySelectorAll('[data-datatable-panel="left"], [data-datatable-panel="right"]').length,
      headerPanels: root.querySelectorAll('[data-datatable-header-panel="left"], [data-datatable-header-panel="right"]').length,
      // 捲動區的停點:捲動盒本身,或(照 AG 37 的結構,表頭與列都在捲動盒裡)捲動盒裡的 [data-datatable-scroll-stop]
      tabIndex: (sc.querySelector('[data-datatable-scroll-stop]') ?? sc).getAttribute('tabindex'), label: (sc.querySelector('[data-datatable-scroll-stop]') ?? sc).getAttribute('aria-label'), colspan: cell.getAttribute('aria-colspan'),
    }
  }, pickRoot.toString())
  const at0 = await measureEmpty()
  if (at0.err) record('I41', '釘選欄的空表:量得到(否則以下斷言空轉)', false, at0.err)
  else {
    record('I41', `前置:這張空表真的有左右釘選表頭(${at0.headerPanels} 區)、欄寬總和比可見寬寬(可捲 ${at0.maxScroll}px)`, at0.headerPanels === 2 && at0.maxScroll > 40, JSON.stringify(at0))
    record('I41', '空表的表身沒有左右釘選面板、沒有凍結線元素(凍結線只畫在表頭那一段)', at0.bodyPanels === 0 && at0.boundaries === 0, JSON.stringify(at0))
    record('I41', `Empty 對可見寬置中(捲動 0:中心差 ${at0.delta}px,≤ 1)`, Math.abs(at0.delta) <= 1, JSON.stringify(at0))
    record('I41', '可橫捲的空表:中間捲動區是 tab stop 且有名稱(scrollable-region-focusable)', at0.tabIndex === '0' && !!at0.label, JSON.stringify(at0))
    await page.evaluate((pickSrc) => {
      const root = new Function(`return (${pickSrc})()`)()
      const sc = root.querySelector('[data-datatable-hscroll]')
      sc.scrollLeft = sc.scrollWidth
    }, pickRoot.toString())
    await settleAfterInteraction(page, { frames: SETTLE_FRAMES })
    const atMax = await measureEmpty()
    record('I41', `捲到最右(${atMax.scrollLeft} / ${atMax.maxScroll}px)Empty 仍在可見寬中央(中心差 ${atMax.delta}px,≤ 1)`,
      !atMax.err && atMax.scrollLeft >= atMax.maxScroll - 1 && atMax.scrollLeft > 40 && Math.abs(atMax.delta) <= 1, JSON.stringify(atMax))
  }
}

// ── I61:載入中(`loading`,2026-12-19 BL-723)—— 表頭照欄位照常畫、表身是骨架,載入前後每一欄的位置不變 ──────────────────────
// 要保證的性質(逐字,data-table.spec.md「十三、狀態處理職責邊界」):還沒有資料列時傳 loading,表頭照 columns 照常畫
// (勾選欄、操作欄、釘選、欄寬與載入完相同,載入前後每一欄的位置不變)、表身畫骨架、不出 Empty、不畫分頁列、根節點 aria-busy、骨架 aria-hidden;
// 骨架高度:有高度上限剛好填滿、有分頁每頁筆數那麼多列。
// 量法:story = 展示 / 載入中。前兩格同一份設定(勾選欄 + 左釘選訂單編號 + ⋮ 操作欄、maxHeight 240),只差 data / loading。
// 表頭:逐格量每一個 columnheader,再加三個表頭面板本身(⋮ 操作欄在右面板裡不是 columnheader,是一塊照各列操作鈕量寬的隱形佔位,
// 只能從右面板的寬看出它在不在、寬對不對)的寬與位置(左 / 中兩區量到表格外框左緣的距離;右面板量到「外框右緣 − 直捲軸寬」的距離),
// 兩格逐一比(差 ≤ 0.5px、格數與順序相同)。
// **在「捲軸不佔版面」的幾何下比**(macOS 預設 overlay 捲軸;URL 帶 `i61overlay` 時開頁前注入三種代理 / 探針的 `::-webkit-scrollbar{width:0}`):
// 載入完那一格 12 列、超過上限,傳統捲軸機器上會長出直捲軸 —— 欄寬分配的可用寬扣掉捲軸(`resolvedWidths` 取 `centerBodyWidth`)、右釘選區讓出捲軸寬,
// 這是任何一張表長出捲軸都會有的位移(AG Grid 37 `updatePinnedColumnStickyOffsets` 同),不是載入中造成的,不得混進比較。
// 前置會驗兩格的直捲軸寬都是 0(注入真的生效),否則比較不公平 → 紅(儀器失效,不是放行)。其餘各條在預設(傳統捲軸)幾何下量。
// 比對函式 `i61HeaderDiff` 獨立成具名函式;對照組直接抽本段原文跑(把載入中那一格的勾選欄拿掉 = 產品端自畫骨架少了系統欄,必須紅;經過見 BL-723、commit 8e8fa3578)。
// 骨架色條的對齊(2026-12-20,BL-723 規格核對 N1;data-table.spec.md「十三」「每一欄的色條照該欄的對齊」):也在「捲軸不佔版面」的幾何下量,
// 載入中每一根資料欄色條對到載入完那一格同一欄格子的內容那一側(靠左欄左緣 = 格左緣 + 格內距、置右欄右緣 = 格右緣 − 格內距、置中欄中心 = 格中心),
// 差 ≤ 0.5px;這則的金額欄是 currency(置右),靠左與置右都量不到就紅。對照組:改版前的建置(色條一律靠左)必須只紅這一條;
// 置右群組的位移正負號寫反(+0.4 × 格內距)也必須紅。
const I61_UNBOUNDED_ROWS = 10
function i61HeaderDiff(a, b) {
  if (!a?.length || !b?.length) return { ok: false, why: `表頭量不到(載入中 ${a?.length ?? 0} 格、載入完 ${b?.length ?? 0} 格)` }
  if (a.length !== b.length) return { ok: false, why: `表頭格數不同(載入中 ${a.length}:${a.map((c) => c.key).join('|')};載入完 ${b.length}:${b.map((c) => c.key).join('|')})` }
  const bad = a.map((c, i) => ({ i, key: c.key, keyB: b[i].key, lane: c.lane, laneB: b[i].lane, dx: Math.round((c.x - b[i].x) * 100) / 100, dw: Math.round((c.w - b[i].w) * 100) / 100 }))
    .filter((d) => d.key !== d.keyB || d.lane !== d.laneB || Math.abs(d.dx) > 0.5 || Math.abs(d.dw) > 0.5)
  return bad.length ? { ok: false, why: `位置不同 ${bad.length} 格:${JSON.stringify(bad.slice(0, 4))}` } : { ok: true, why: `${a.length} 格位置相同` }
}
/** 頁面裡執行(不得引用外層變數):載入範例的三張表，或第一行夾具的無上限表。 */
function i61Measure(scope) {
  const outerOf = (sel) => document.querySelector(`${sel} [data-data-table-outer]`)
  const vTOf = (root) => parseFloat(root?.querySelector('[style*="--table-vscroll-w"]')?.style.getPropertyValue('--table-vscroll-w') ?? 'NaN')
  const header = (root) => {
    if (!root) return null
    const o = root.getBoundingClientRect()
    const vT = vTOf(root)
    const at = (el, lane, key) => {
      const r = el.getBoundingClientRect()
      return { key, lane, x: lane === 'right' ? (o.right - vT) - r.right : r.left - o.left, w: r.width }
    }
    // 只量畫得出來的格:display:none 的格子還在 DOM 裡,但使用者看不到它,不算在表頭裡(否則少一欄也比得出「格數相同」)
    const shown = (el) => el.getClientRects().length > 0
    return [...root.querySelectorAll('[data-datatable-header-panel]')].filter(shown).flatMap((panel) => {
      const lane = panel.getAttribute('data-datatable-header-panel')
      return [at(panel, lane, `panel:${lane}`), ...[...panel.querySelectorAll('[role="columnheader"]')].filter(shown).map((el) => {
        const text = el.textContent.trim()
        return at(el, lane, text || (el.querySelector('[role="checkbox"]') ? 'select' : `empty@${lane}`))
      })]
    })
  }
  const body = (root) => {
    if (!root) return null
    const sc = root.querySelector('[data-datatable-hscroll]')
    const rows = root.querySelector('[data-datatable-rows]')
    const hdr = root.querySelector('.dtHeaderRowGroup')
    const bands = [...root.querySelectorAll('[data-row-shell-band="loading"]')]
    const r2 = (n) => Math.round(n * 100) / 100
    return {
      vT: vTOf(root),
      busy: root.getAttribute('aria-busy'), rowsBusy: rows?.getAttribute('aria-busy') ?? null,
      empty: root.querySelectorAll('[data-datatable-empty]').length,
      dataRows: root.querySelectorAll('[data-datatable-rows] [data-datatable-panel="center"] [role="row"][data-row-index]').length,
      bands: bands.length, bandsHidden: bands.every((b) => b.getAttribute('aria-hidden') === 'true'),
      bandPanels: bands.map((b) => b.closest('[data-datatable-panel]')?.getAttribute('data-datatable-panel')).join(','),
      bandH: bands.map((b) => r2(b.getBoundingClientRect().height)),
      bandAnim: bands.map((b) => getComputedStyle(b).animationName).join(','),
      rowsH: rows ? r2(rows.getBoundingClientRect().height) : null,
      viewH: sc && hdr ? r2(sc.clientHeight - hdr.offsetHeight) : null,
      pagerBars: root.parentElement?.querySelectorAll('[data-layout-region="control-row"]').length ?? 0,
      rowH: root.querySelector('[data-datatable-panel="center"] [role="row"][data-row-index]')?.getBoundingClientRect().height ?? null,
    }
  }
  // 骨架色條的對齊 vs 載入完那一格同一欄格子的對齊:兩格欄位位置相同(表頭逐格比過),所以拿「量到表格外框左緣的距離」直接對。
  // 只認畫出來的線(`svg > g > line`,不靠群組名,改版前的建置也量得到),系統欄(格子的 data-column-id 是 __ 開頭)略過。
  const skeletonAlign = (ld, ok) => {
    if (!ld || !ok) return null
    const oL = ld.getBoundingClientRect().left, oK = ok.getBoundingClientRect().left
    const out = { bars: 0, sys: 0, byAlign: {}, worst: 0, bad: [], notes: [] }
    for (const band of ld.querySelectorAll('[data-row-shell-band="loading"]')) {
      const lane = band.closest('[data-datatable-panel]')?.getAttribute('data-datatable-panel')
      const cells = [...ok.querySelectorAll(`[data-datatable-panel="${lane}"] [role="row"][data-row-index="0"] :is([role="cell"], [role="gridcell"])`)]
        .map((c) => ({ c, r: c.getBoundingClientRect() }))
      for (const l of band.querySelectorAll('svg > g > line')) {
        const r = l.getBoundingClientRect(); const sw = parseFloat(getComputedStyle(l).strokeWidth)
        const cx = r.left + r.width / 2 - oL
        const hit = cells.find(({ r: b }) => cx >= b.left - oK && cx < b.right - oK)
        if (!hit || !Number.isFinite(sw)) { out.notes.push(`${lane} 有一根色條對不到載入完那一格的格子(中心 ${cx.toFixed(1)})`); continue }
        const col = hit.c.getAttribute('data-column-id')
        if (!col || col.startsWith('__')) { out.sys++; continue }
        const cs = getComputedStyle(hit.c)
        const align = cs.textAlign === 'right' || cs.textAlign === 'end' ? 'right' : cs.textAlign === 'center' ? 'center' : 'left'
        const L = hit.r.left - oK, R = hit.r.right - oK
        const off = align === 'right' ? (cx + sw / 2) - (R - parseFloat(cs.paddingRight))
          : align === 'center' ? cx - (L + R) / 2 : (cx - sw / 2) - (L + parseFloat(cs.paddingLeft))
        out.bars++; out.byAlign[align] = (out.byAlign[align] ?? 0) + 1
        out.worst = Math.max(out.worst, Math.abs(off))
        if (Math.abs(off) > 0.5) out.bad.push({ col, align, off: Math.round(off * 100) / 100 })
      }
    }
    return out
  }
  if (scope === 'unbounded') return body(outerOf('[data-first-line-fixture]'))
  const loading = outerOf('[data-datatable-loading-pair="loading"]')
  const loaded = outerOf('[data-datatable-loading-pair="loaded"]')
  const paged = [...document.querySelectorAll('[data-data-table-outer]')].find((r) => !r.closest('[data-datatable-loading-pair]')) ?? null
  return { headLoading: header(loading), headLoaded: header(loaded), loading: body(loading), loaded: body(loaded), paged: body(paged), align: skeletonAlign(loading, loaded) }
}
{
  const STORY_LOADING = `${BASE}/iframe.html?id=design-system-components-datatable-展示--loading&viewMode=story`
  const READY = '[data-datatable-loading-pair="loaded"] [role="row"][data-row-index]'
  await page.addInitScript(() => {
    if (!new URLSearchParams(location.search).has('i61overlay')) return
    const s = document.createElement('style')
    s.textContent = '.dtScrollbarProbe::-webkit-scrollbar,[data-datatable-vscroll-proxy]::-webkit-scrollbar,[data-datatable-hscroll-proxy]::-webkit-scrollbar{width:0;height:0}'
    // 開頁腳本跑的時候文件可能還沒有根節點(實測:直接 documentElement.appendChild 拋 null)→ 等根節點出現再掛
    const add = () => (document.head ?? document.documentElement).appendChild(s)
    if (document.documentElement) add()
    else new MutationObserver((_, ob) => { if (document.documentElement) { ob.disconnect(); add() } }).observe(document, { childList: true })
  })
  // (1)捲軸不佔版面的幾何:表頭逐格比
  await loadStory(`${STORY_LOADING}&i61overlay=1`, READY)
  await settleAfterInteraction(page, { frames: SETTLE_FRAMES })
  const o = await page.evaluate(i61Measure)
  // (2)預設幾何(這台的傳統捲軸):其餘各條
  await loadStory(STORY_LOADING, READY)
  await settleAfterInteraction(page, { frames: SETTLE_FRAMES })
  const m = await page.evaluate(i61Measure)
  if (!o.loading || !o.loaded || !m.loading || !m.loaded || !m.paged) record('I61', '載入中:三張表都量得到(否則以下斷言空轉)', false, JSON.stringify({ o, m }).slice(0, 400))
  else {
    const d = i61HeaderDiff(o.headLoading, o.headLoaded)
    const rightW = (h) => h.find((c) => c.key === 'panel:right')?.w ?? 0
    record('I61', `前置:載入完那一格真的有資料列(${o.loaded.dataRows} 列);表頭有勾選欄、左釘選區、右釘選區(⋮ 操作欄,寬 ${rightW(o.headLoaded)}px);兩格直捲軸寬都是 0(捲軸不佔版面的幾何真的生效)`,
      o.loaded.dataRows > 0 && o.headLoaded.some((c) => c.key === 'select') && o.headLoaded.some((c) => c.key === 'panel:left') && rightW(o.headLoaded) > 0 && o.loading.vT === 0 && o.loaded.vT === 0,
      JSON.stringify({ head: o.headLoaded.map((c) => `${c.key}@${c.lane}:${Math.round(c.w)}`), vT: [o.loading.vT, o.loaded.vT] }))
    record('I61', `載入中與載入完,表頭每一格與三個表頭面板的寬與位置相同(含勾選欄、左釘選欄、右側 ⋮ 操作欄;${d.why})`, d.ok, d.why)
    const al = o.align
    record('I61', `載入中:骨架色條的對齊 = 載入完那一格同一欄格子的對齊(靠左欄對左緣、置右欄對右緣、置中欄對中心;${al ? `資料欄 ${al.bars} 根 ${JSON.stringify(al.byAlign)}、系統欄略過 ${al.sys} 根、最大差 ${al.worst.toFixed(2)}px` : '量不到'};靠左與置右都要量到,否則空轉)`,
      // 兩格欄位位置相同才比得了:直捲軸寬不是 0(捲軸不佔版面的注入沒生效)= 比較不公平 → 紅(儀器失效,不是放行)
      !!al && o.loading.vT === 0 && o.loaded.vT === 0 && al.notes.length === 0 && (al.byAlign.left ?? 0) > 0 && (al.byAlign.right ?? 0) > 0 && al.bad.length === 0,
      al ? `直捲軸寬 ${o.loading.vT} / ${o.loaded.vT};${JSON.stringify(al.bad.slice(0, 4))}${al.notes.length ? ';' + al.notes.slice(0, 3).join(';') : ''}` : '')
    const keysA = (m.headLoading ?? []).map((c) => `${c.key}@${c.lane}`).join('|'), keysB = (m.headLoaded ?? []).map((c) => `${c.key}@${c.lane}`).join('|')
    record('I61', `傳統捲軸幾何下,載入中與載入完的表頭欄位與順序相同(直捲軸寬 ${m.loading.vT} / ${m.loaded.vT}px)`, keysA !== '' && keysA === keysB, `${keysA} ≠ ${keysB}`)
    record('I61', '載入中:沒有空狀態、沒有資料列,根節點與列容器都標 aria-busy', m.loading.empty === 0 && m.loading.dataRows === 0 && m.loading.busy === 'true' && m.loading.rowsBusy === 'true', JSON.stringify(m.loading))
    record('I61', `載入中:左 / 中 / 右三個面板各一條骨架帶、都 aria-hidden、照 Skeleton 脈動(${m.loading.bandPanels};${m.loading.bandAnim})`,
      m.loading.bands === 3 && m.loading.bandPanels === 'left,center,right' && m.loading.bandsHidden && m.loading.bandAnim.split(',').every((a) => a && a !== 'none'), JSON.stringify(m.loading))
    record('I61', `載入中:骨架剛好填滿高度上限(三條帶 ${m.loading.bandH.join(' / ')}、列區 ${m.loading.rowsH}、可視 ${m.loading.viewH}px,差 ≤ 1)`,
      m.loading.bandH.length === 3 && m.loading.bandH.every((h) => Math.abs(h - m.loading.viewH) <= 1) && Math.abs(m.loading.rowsH - m.loading.viewH) <= 1 && m.loading.viewH > 100, JSON.stringify(m.loading))
    record('I61', '載入完:不再標 aria-busy、沒有載入中的骨架帶', m.loaded.busy === null && m.loaded.rowsBusy === null && m.loaded.bands === 0, JSON.stringify(m.loaded))
    const rowH = m.loaded.rowH
    record('I61', `分頁的表格載入中:骨架 = 每頁 10 筆那麼高(帶 ${m.paged.bandH[0]}px = 10 × 列高 ${rowH}px,差 ≤ 1)、沒有分頁列、沒有空狀態`,
      m.paged.bands === 1 && rowH > 0 && Math.abs(m.paged.bandH[0] - 10 * rowH) <= 1 && m.paged.pagerBars === 0 && m.paged.empty === 0, JSON.stringify({ ...m.paged, rowH }))

    // 分頁範例的 10 來自 pageSize。用既有量測頁獨立驗證沒有分頁、也沒有高度上限的預設值。
    await loadStory(firstLineUrl({ cols: ['t_string', 'c_primnum'], rowCount: 0, loading: true }), '[data-first-line-fixture] [data-data-table-outer]')
    const free = await page.evaluate(i61Measure, 'unbounded')
    const expectedHeight = I61_UNBOUNDED_ROWS * rowH
    const count = free?.bands === 1 && rowH > 0 ? free.bandH[0] / rowH : null
    record('I61', `無分頁且無高度上限的骨架應有 ${I61_UNBOUNDED_ROWS} 列，實測 ${count ?? '無法量到'} 列`,
      count !== null && Math.abs(free.bandH[0] - expectedHeight) <= 1 && Math.abs(free.rowsH - expectedHeight) <= 1 &&
      free.busy === 'true' && free.rowsBusy === 'true' && free.bandsHidden && free.dataRows === 0 && free.empty === 0 && free.pagerBars === 0, JSON.stringify({ free, rowH }))
  }
}

// ── I62:格子錯誤怎麼唸 —— 一次只有一格 → 立刻唸的播報區唸那一則;一次好幾格 → 只由 polite 區唸一句「N 格有錯」────────
// 規格 data-table.spec.md「Cell errors」;實作 lib/cell-error-announcement.tsx。畫面不變,所以只量讀屏讀得到的東西:
//   兩個播報區唸過的字(換了幾次都記)、格裡的訊息都不掛 `alert`、每一格的 aria-describedby 是否仍指向自己的訊息、訊息 id 不跟別張表撞;
//   以及表格前面只多一個不佔位的節點(多一個,使用端用相鄰選取器調間距的地方就整張表位移)。
//   出錯的列還沒畫出來時也唸得到,捲到那一列、捲走再捲回來都不再唸(BL-1048:修前沒畫出來就不唸、捲回來又唸一次)。
// 修前:一次出現幾格就掛幾個 alert。對照組:test-data-table-invariants.mjs 在建置複本把 alert 全掛回格裡 → 「一次好幾格」與「捲回來」必紅。
// 顏色那一條是畫面:訊息的字色 = 同一個位置的 `--error-text`(表單欄位 FieldError 用的那個),不是 `--error`。兩個 token 算出來一樣就分不出對錯 → 記成儀器失效。
//   對照組:同一支 meta-test 在建置複本把訊息染回 `--error` → 「顏色」那一條必紅。
{
  const ERRS = { 'PRD-001:t_number': '數量必填', 'PRD-002:t_number': '數量不可小於 0', 'PRD-003:t_number': '格式不正確' }
  const ONE = { 'PRD-001:t_number': '數量必填' }
  const cfg = (errorMap, more) => firstLineUrl({ size: 'md', hug: true, cols: ['c_span', 't_number'], rows: 'single', rowCount: 5, editable: true, inlineEdit: true, errorMap, ...more })
  const load = async (errorMap, more = {}) => {
    await loadStory(cfg(errorMap, more), '[data-first-line-fixture] [role="row"][data-row-index]')
    await page.evaluate(() => {
      window.__alertsSaid = []
      // 會打斷讀屏的每一次:立刻唸的播報區換字、或帶著字的 alert 掛上來
      const LOUD = '[role="alert"], [data-cell-error-alert-region]'
      const add = (el) => { if (el?.nodeType === 1) for (const a of new Set([el.closest(LOUD), ...el.querySelectorAll(LOUD)])) if (a?.textContent) window.__alertsSaid.push(a.textContent) }
      new MutationObserver((list) => list.forEach((m) => (m.type === 'childList' ? m.addedNodes.forEach((n) => add(n.nodeType === 1 ? n : n.parentElement)) : add(m.type === 'attributes' ? m.target : m.target.parentElement))))
        .observe(document.querySelector('[data-first-line-fixture]'), { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['role'] })
    })
  }
  const read = () => page.evaluate(() => {
    const errors = [...document.querySelectorAll('[data-first-line-fixture] [data-cell-id] [data-dt-cell-error]')]
    const text = (name) => document.querySelector(`[data-first-line-fixture] [${name}]`)?.textContent ?? null
    const region = document.querySelector('[data-first-line-fixture] [data-cell-error-live-region]')
    return {
      errors: errors.length, cellAlerts: errors.filter((e) => e.getAttribute('role') === 'alert').length, said: window.__alertsSaid.splice(0),
      region: text('data-cell-error-live-region'), live: region?.getAttribute('aria-live') ?? null,
      described: errors.every((e) => e.closest('[data-cell-id]').getAttribute('aria-describedby') === e.id && document.querySelectorAll(`[id="${CSS.escape(e.id)}"]`).length === 1),
    }
  })
  /** 播報晚一點才放進去:等到立刻唸的播報區出現這句(等不到照實讀回,由斷言判紅) */
  const alerted = async (text) => { await page.waitForFunction((t) => document.querySelector('[data-first-line-fixture] [data-cell-error-alert-region]')?.textContent === t, text, { timeout: 3000 }).catch(() => {}); return read() }
  /** 播報晚一點才放進去:等到字出現(等不到照實讀回,由斷言判紅) */
  const said = async (text) => { await page.waitForFunction((t) => document.querySelector('[data-first-line-fixture] [data-cell-error-live-region]')?.textContent === t, text, { timeout: 3000 }).catch(() => {}); return read() }
  const patch = async (errorMap) => { await page.evaluate((errorMap) => window.__tblPatch({ errorMap }), errorMap); await settleAfterInteraction(page) }
  const check = (name, ok, m) => record('I62', name, ok, JSON.stringify(m))

  await load(ERRS)
  let m = await said('3 格有錯')
  check('一次出現好幾格(載入就有 3 格):沒有一格掛 alert,polite 區唸「3 格有錯」,每一格仍指向自己的訊息',
    m.errors === 3 && m.cellAlerts === 0 && m.said.length === 0 && m.region === '3 格有錯' && m.live === 'polite' && m.described, m)
  const tint = await page.evaluate(() => {
    const errors = [...document.querySelectorAll('[data-first-line-fixture] [data-cell-id] [data-dt-cell-error]')]
    const token = (name) => { const p = document.createElement('span'); p.style.color = `var(${name})`; errors[0].append(p); const c = getComputedStyle(p).color; p.remove(); return c }
    return { colors: [...new Set(errors.map((e) => getComputedStyle(e).color))], formError: token('--error-text'), error: token('--error') }
  })
  if (tint.formError === tint.error) record('I62', '錯誤訊息的顏色', false, `INSTRUMENT-FAIL:--error-text 與 --error 算出來同值(${tint.error}),這一條分不出對錯`)
  else check('錯誤訊息的顏色跟表單欄位的同一個(--error-text)', tint.colors.length === 1 && tint.colors[0] === tint.formError, tint)
  const before = await page.evaluate(() => {
    const regions = [...document.querySelectorAll('[data-first-line-fixture] :is([data-sort-live-region], [data-cell-error-live-region], [data-cell-error-alert-region])')]
    const row = document.querySelector('[data-first-line-fixture] [role="row"]')
    let root = row
    while (root && !regions.some((r) => root.parentElement.contains(r))) root = root.parentElement
    const hidden = []
    for (let e = root?.previousElementSibling; e && getComputedStyle(e).position === 'absolute'; e = e.previousElementSibling) hidden.push(e.className)
    return { regions: regions.length, hidden, inTable: regions.some((r) => r.closest('[role="table"], [role="grid"]')) }
  })
  check('排序與格子錯誤三個播報區都在,表格前面只多一個不佔位的節點', before.regions === 3 && before.hidden.length === 1 && !before.inTable, before)
  await patch({ ...ERRS, 'PRD-002:t_number': '數量不可大於 999' })
  m = await alerted('數量不可大於 999')
  check('好幾格之後只換一格的訊息:只唸那一格', m.errors === 3 && m.said.join() === '數量不可大於 999' && m.region === '3 格有錯', m)
  await page.click('[data-first-line-fixture] [data-cell-id="PRD-003:t_number"]')
  await page.waitForSelector('[data-first-line-fixture] [data-cell-id="PRD-003:t_number"] input', { timeout: 3000 }).catch(() => {})
  const editing = await read()
  await page.keyboard.press('Escape'); await settleAfterInteraction(page)
  m = await alerted('格式不正確')
  check('好幾格裡的一格改過、錯誤還在:回到那一格時照單格唸', editing.errors === 2 && editing.said.length === 0 && m.errors === 3 && m.said.join() === '格式不正確', { editing, after: m })
  await patch({})
  m = await said('')
  check('錯誤都改好:播報區清空', m.errors === 0 && m.region === '', m)

  await load({})
  await patch(ONE)
  m = await alerted('數量必填')
  check('只有一格出錯:唸那一則訊息,不唸「N 格有錯」', m.errors === 1 && m.said.length > 0 && m.said.every((t) => t === '數量必填') && m.region === '' && m.described, m)
  await patch({ ...ONE, 'PRD-004:t_number': '格式不正確' })
  m = await alerted('格式不正確')
  check('再多一格:只唸新的那一格', m.errors === 2 && m.said.join() === '格式不正確' && m.region === '', m)
  await patch({ ...ONE, 'PRD-004:t_number': '格式不正確', 'PRD-002:t_number': '數量不可小於 0', 'PRD-003:t_number': '數量必填' })
  m = await said('4 格有錯')
  check('之後一次又多兩格:不再各自打斷,唸「4 格有錯」', m.errors === 4 && m.said.length === 0 && m.region === '4 格有錯', m)

  // 出錯的列在畫面外、還沒畫出來
  const FAR = 'PRD-180:t_number'
  await load({}, { rowCount: 200, maxHeight: 320 })
  const scrollTo = async (row) => {
    await page.evaluate((row) => {
      const outer = document.querySelector('[data-first-line-fixture] [data-data-table-outer]')
      const box = [...outer.querySelectorAll('*')].find((e) => e.scrollHeight > e.clientHeight + 400 && /auto|scroll/.test(getComputedStyle(e).overflowY))
      box.scrollTop = row === 0 ? 0 : (box.scrollHeight * (row - 4)) / 200
    }, row)
    await settleAfterInteraction(page)
  }
  await patch({ [FAR]: '數量不可小於 0' })
  const unseen = await alerted('數量不可小於 0')
  await scrollTo(180); const shown = await read()
  await scrollTo(0); const gone = await read()
  await scrollTo(180); const again = await read()
  check('出錯的列還沒畫出來也唸得到,捲到那一列、捲走再捲回來都不再唸',
    unseen.errors === 0 && unseen.said.join() === '數量不可小於 0' && shown.errors === 1 && gone.errors === 0 && again.errors === 1 && !shown.said.length && !gone.said.length && !again.said.length,
    { unseen, shown, gone, again })
  // 通過的也印:對照組要看得到「只有一格出錯」還是綠的(test-data-table-invariants.mjs)
  console.log([...passes, ...failures].filter((l) => l.includes(' I62 | ')).join('\n'))
}

// ── I42:名片(portal)上的點擊不算點儲存格(2026-11-26,workspace F 組 F1)──────────────────────────────
// 要保證的性質(逐字):點畫在 portal 的頭像名片(按鈕或空白),**不算點那一格** ——
//   一般模式:格子不進編輯(沒有選人清單、格內沒有 combobox / aria-expanded);
//   試算表模式:格游標不搬到頭像那一格、沒有編輯器。
// SSOT:data-table.spec.md「Inline Edit」段「click cell 只認落在格子 DOM 裡的點擊」+「試算表模式」點任何格那一列;
//   判準 lib/pointer-press.ts `pressLandedInDom`(React 文件 createPortal「Events from portals propagate according to the React tree」)。
// 修前(beta.150 / 151 建置實跑):InlineEdit 的 Owner(person)與 Reviewers(multiPerson)× {傳訊息, 語音通話, 查看更多, 名片空白}
//   8 種全部進編輯(listbox 0 → 1)。
// 儀器(M32):(1) 名片等名片元素本身出現(waitFor,不用固定睡眠);沒開 = INSTRUMENT-FAIL 紅,不當通過。
//   (2) 對照列:點同一格的內距必須進編輯 / 必須把格游標搬過去 —— 證明「進編輯」「游標搬過去」量得到。
//   (3) 「名片空白」的落點先證明在名片裡、不在任何按鈕上。
// 試算表模式讀游標:點名片的按鈕焦點會移到按鈕上,格游標框只在焦點在格線區時才畫(gridHasFocus)→ 點完把焦點還給表格根節點
//   (程式 focus,不命中 :focus-visible → 不會替空游標放第一格)再讀 `[data-selected-cell-id]`。修好後點外清除會先把游標清掉,
//   所以斷言寫「不是頭像那一格」,不寫「保留原格」(點外清除本身是 user 2026-12-23 選定,data-table.spec.md「焦點離開格線區時格游標框收起」)。
// 對照組:建置複本把 `pressLandedInDom` 的判斷改成恆真(等同修前)→ 本段一般模式 6 條與試算表 2 條必紅、對照列照綠。
{
  const INLINE_URL = `${BASE}/iframe.html?id=design-system-components-datatable-展示--inline-edit&viewMode=story`
  const CURSOR_URL = `${BASE}/iframe.html?id=design-system-components-datatable-展示--spreadsheet-cursor-contract&viewMode=story`
  const editState = (id) => page.evaluate((id) => {
    const cell = document.querySelector(`[data-cell-id="${CSS.escape(id)}"]`)
    return {
      found: !!cell,
      listboxes: [...document.querySelectorAll('[role="listbox"]')].filter((n) => n.getBoundingClientRect().height > 0).length,
      comboboxInCell: cell ? cell.querySelectorAll('[role="combobox"]').length : -1,
      expandedInCell: cell ? cell.querySelectorAll('[aria-expanded="true"]').length : -1,
      activeEditor: document.querySelectorAll('[data-active-editor-host] [role="combobox"], [data-active-editor-host] input').length,
    }
  }, id)
  const entered = (s) => s.listboxes > 0 || s.comboboxInCell > 0 || s.expandedInCell > 0 || s.activeEditor > 0
  /** 滑過格裡的頭像 → 等名片元素本身可見(有「傳訊息」鈕的 popper);等不到回 null(呼叫端記 INSTRUMENT-FAIL) */
  const openCard = async (id) => {
    await page.mouse.move(2, 2)
    try {
      await page.locator(`[data-cell-id="${id}"] [role="img"][tabindex="0"]`).first().hover({ timeout: 5000 })
      const card = page.locator('[data-radix-popper-content-wrapper]').filter({ has: page.getByRole('button', { name: '傳訊息' }) }).first()
      await card.waitFor({ state: 'visible', timeout: 5000 })
      return card
    } catch { return null }
  }
  /** 點名片上的 target;回傳儀器問題(空字串 = 點到了) */
  const clickOnCard = async (card, target) => {
    if (target !== '名片空白') {
      try { await card.getByRole('button', { name: target }).click({ timeout: 5000 }); return '' } catch (e) { return `名片上找不到 / 點不到「${target}」:${String(e.message).split('\n')[0]}` }
    }
    const box = await card.boundingBox()
    if (!box) return '名片沒有矩形'
    const x = box.x + box.width - 12, y = box.y + 20
    const where = await page.evaluate(([x, y]) => {
      const el = document.elementFromPoint(x, y)
      return { inCard: !!el?.closest('[data-radix-popper-content-wrapper]'), onControl: !!el?.closest('button, a[href], input, [role="button"]') }
    }, [x, y])
    if (!where.inCard || where.onControl) return `名片空白落點 (${Math.round(x)},${Math.round(y)}) 不在名片空白處:${JSON.stringify(where)}`
    await page.mouse.click(x, y)
    return ''
  }
  const TARGETS = ['傳訊息', '語音通話', '名片空白']

  // (a)(b) 一般模式:InlineEdit 的 Owner(person)/ Reviewers(multiPerson)
  for (const id of ['PRD-001:owner', 'PRD-001:reviewers']) {
    // 對照列:點格子自己的內距 → 必須進編輯(證明量得到「進編輯」)
    await loadStory(INLINE_URL, `[data-cell-id="${id}"]`)
    const c0 = await editState(id)
    await page.locator(`[data-cell-id="${id}"]`).click({ position: { x: 4, y: 4 } })
    const cOk = await settled()
    const c1 = await editState(id)
    record('I42', `一般模式 ${id}:對照列 —— 點格子內距進編輯(儀器看得到進編輯)`, cOk && c0.found && !entered(c0) && entered(c1), `前 ${JSON.stringify(c0)} → 後 ${JSON.stringify(c1)}${cOk ? '' : ' / 互動後版面沒有靜止'}`)
    for (const target of TARGETS) {
      await loadStory(INLINE_URL, `[data-cell-id="${id}"]`)
      const card = await openCard(id)
      if (!card) { record('I42', `一般模式 ${id} × ${target}:儀器`, false, 'INSTRUMENT-FAIL 滑過頭像後名片沒出現(量不到要守的事)'); continue }
      const before = await editState(id)
      if (entered(before)) { record('I42', `一般模式 ${id} × ${target}:儀器`, false, `INSTRUMENT-FAIL 開名片前格子已在編輯 ${JSON.stringify(before)}`); continue }
      const problem = await clickOnCard(card, target)
      if (problem) { record('I42', `一般模式 ${id} × ${target}:儀器`, false, `INSTRUMENT-FAIL ${problem}`); continue }
      const ok = await settled()
      const after = await editState(id)
      record('I42', `一般模式 ${id}:點名片「${target}」格子不進編輯`, ok && !entered(after), `${JSON.stringify(after)}${ok ? '' : ' / 互動後版面沒有靜止'}`)
    }
  }

  // (c) 試算表模式:SpreadsheetCursorContract 最後一欄 Owner(person)
  const OWNER = 'SKU-001:owner', OTHER = 'SKU-001:name'
  const cursorNow = () => page.evaluate(() => document.querySelector('[data-selected-cell-id]')?.getAttribute('data-selected-cell-id') ?? null)
  const refocusRoot = () => page.evaluate(() => document.querySelector('[data-data-table-outer]')?.focus({ preventScroll: true }))
  // 對照列:點頭像那一格的內距 → 游標必須搬到那一格(證明量得到「游標搬到頭像那一格」)
  await loadStory(CURSOR_URL, `[data-cell-id="${OWNER}"]`)
  await page.locator(`[data-cell-id="${OTHER}"]`).click({ position: { x: 4, y: 4 } })
  let sOk = await settled()
  const sStart = await cursorNow()
  await page.locator(`[data-cell-id="${OWNER}"]`).click({ position: { x: 4, y: 4 } })
  sOk = (await settled()) && sOk
  const sCtl = await cursorNow()
  record('I42', `試算表 ${OWNER}:對照列 —— 先選 ${OTHER} 再點頭像那一格內距,游標搬過去(儀器看得到)`, sOk && sStart === OTHER && sCtl === OWNER, `起點 ${sStart} → ${sCtl}`)
  for (const target of ['傳訊息', '名片空白']) {
    await loadStory(CURSOR_URL, `[data-cell-id="${OWNER}"]`)
    await page.locator(`[data-cell-id="${OTHER}"]`).click({ position: { x: 4, y: 4 } })
    const preOk = await settled()
    const start = await cursorNow()
    if (!preOk || start !== OTHER) { record('I42', `試算表 × ${target}:儀器`, false, `INSTRUMENT-FAIL 先選 ${OTHER} 沒成功(游標 ${start})`); continue }
    const card = await openCard(OWNER)
    if (!card) { record('I42', `試算表 × ${target}:儀器`, false, 'INSTRUMENT-FAIL 滑過頭像後名片沒出現'); continue }
    const problem = await clickOnCard(card, target)
    if (problem) { record('I42', `試算表 × ${target}:儀器`, false, `INSTRUMENT-FAIL ${problem}`); continue }
    let ok = await settled()
    await refocusRoot()
    ok = (await settled()) && ok
    const cursor = await cursorNow()
    const st = await editState(OWNER)
    record('I42', `試算表:點名片「${target}」格游標不搬到頭像那一格、沒有編輯器`, ok && cursor !== OWNER && !entered(st), `游標 ${cursor} / ${JSON.stringify(st)}${ok ? '' : ' / 互動後版面沒有靜止'}`)
  }
  console.log('\n--- I42 名片 portal 點擊不算點格 ---')
  console.log([...passes, ...failures].filter((l) => l.includes(' I42 | ')).join('\n'))
}

// ── I43:每列操作數量不一時,每一列的操作格都沒被裁(2026-11-27,workspace H 組 H8)──────────────────────────
// 要保證的性質(逐字):**每一列**的操作鈕都完整落在表身右區裡(沒被裁、沒伸出去),而且表頭佔位、每一列的操作格、兩邊右區面板同寬。
// SSOT:data-table.spec.md 操作欄那一句(表頭隱形佔位 = 畫出來的每一列疊在同一格,寬 = 最寬那列);data-table.tsx headerActionsPlaceholder。
// story = 展示「每列操作數量不一」(test-only):第一列沒有操作(rowActions 回 null)、第三列兩顆、其他一顆;下面那張 200 列走虛擬捲動,捲到中段再量一次。
// 量法(M37):只量「操作格 scrollWidth ≤ clientWidth」是代理 —— 操作格是 flex-1 + shrink-0,最小寬 = 自己的內容,修前它不會內部溢出,
//   而是整格伸出右區面板被裁掉。所以另量每顆鈕的外框是否落在表身右區面板裡(±0.5px),兩條都要過。
// 前置(儀器):第一列 0 顆、第三列 2 顆(證明量的是那個夾具);任一張表找不到右區 = INSTRUMENT-FAIL 紅。
// 對照組(2026-11-27 實跑):修後建置複本注入 CSS 只留佔位格第一份(`[data-dt-actions-placeholder] > :not(:first-child){display:none}` = 修前「只畫 rows[0]」)→
//   本段「鈕在面板裡」「每列與表頭同寬」紅;還原綠。
{
  const URL_VARY = `${BASE}/iframe.html?id=design-system-components-datatable-展示--row-actions-varying-width&viewMode=story`
  await loadStory(URL_VARY, '[data-case="virtual"] [data-datatable-panel="right"] [role="row"][data-row-index]')
  const measureCase = (c) => page.evaluate((c) => {
    const root = document.querySelector(`[data-case="${c}"] [data-data-table-outer]`)
    const hp = root?.querySelector('[data-datatable-header-panel="right"]')
    const bp = root?.querySelector('[data-datatable-panel="right"]')
    if (!hp || !bp) return { err: `data-case=${c}:找不到右區表頭 / 表身面板` }
    const ph = hp.querySelector('[data-dt-actions-placeholder]') ?? [...hp.querySelectorAll('div[aria-hidden="true"]')].find((d) => d.children.length > 0)
    if (!ph) return { err: `data-case=${c}:找不到表頭操作格佔位` }
    const r2 = (n) => Math.round(n * 100) / 100
    // 照 AG 37 的 lane 結構(2026-12-14):右區 lane 每列一個,每列量它自己那條 lane 的框(兩個面板的結構只有一個右區面板,同一支)
    const lanes = [...root.querySelectorAll('[data-datatable-panel="right"]')]
    const pr = bp.getBoundingClientRect()
    const rows = lanes.flatMap((lane) => [...lane.querySelectorAll('[role="row"][data-row-index]')].map((row) => [row, lane.getBoundingClientRect()])).map(([row, pr]) => {
      const cells = row.querySelectorAll(':is([role="cell"], [role="gridcell"])')
      const cell = cells[cells.length - 1]
      if (!cell) return null
      const cr = cell.getBoundingClientRect()
      const buttons = [...cell.querySelectorAll('button')].map((b) => b.getBoundingClientRect())
      const outside = buttons.filter((b) => b.left < pr.left - 0.5 || b.right > pr.right + 0.5).length
      return { idx: Number(row.dataset.rowIndex), buttons: buttons.length, outside, cellW: r2(cr.width), scrollW: cell.scrollWidth, clientW: cell.clientWidth }
    }).filter(Boolean)
    return { phW: r2(ph.getBoundingClientRect().width), headerW: r2(hp.getBoundingClientRect().width), bodyW: r2(pr.width), rows }
  }, c)
  const judge = (label, m) => {
    if (m.err) { record('I43', `${label}:儀器`, false, `INSTRUMENT-FAIL ${m.err}`); return }
    if (!m.rows.length) { record('I43', `${label}:儀器`, false, 'INSTRUMENT-FAIL 右區一列操作格都沒量到'); return }
    const bad = (pred) => m.rows.filter(pred).map((r) => `#${r.idx}`)
    const clipped = bad((r) => r.outside > 0)
    record('I43', `${label}:每一列的操作鈕都在表身右區面板裡(${m.rows.length} 列)`, clipped.length === 0, `伸出 / 被裁:${clipped.join(' ')}(面板寬 ${m.bodyW};${JSON.stringify(m.rows.filter((r) => r.outside > 0).slice(0, 3))})`)
    const overflow = bad((r) => r.scrollW > r.clientW)
    record('I43', `${label}:每一列的操作格 scrollWidth ≤ clientWidth`, overflow.length === 0, `溢出:${overflow.join(' ')}`)
    const off = bad((r) => Math.abs(r.cellW - m.phW) > 0.5)
    record('I43', `${label}:每一列的操作格與表頭佔位同寬(佔位 ${m.phW})`, off.length === 0, `不同寬:${off.join(' ')}(${JSON.stringify(m.rows.filter((r) => Math.abs(r.cellW - m.phW) > 0.5).slice(0, 3).map((r) => [r.idx, r.cellW]))})`)
    record('I43', `${label}:表頭右區與表身右區同寬`, Math.abs(m.headerW - m.bodyW) <= 0.5, `表頭 ${m.headerW} vs 表身 ${m.bodyW}`)
  }
  const page0 = await measureCase('page')
  if (!page0.err) {
    const r0 = page0.rows.find((r) => r.idx === 0), r2 = page0.rows.find((r) => r.idx === 2)
    record('I43', '前置:一頁 6 筆的夾具 —— 第一列 0 顆鈕、第三列 2 顆(量的是那個夾具)', r0?.buttons === 0 && r2?.buttons === 2, `第一列 ${r0?.buttons} / 第三列 ${r2?.buttons}`)
  }
  judge('一頁 6 筆', page0)
  judge('200 筆虛擬捲動(頂端)', await measureCase('virtual'))
  await page.evaluate(() => {
    const root = document.querySelector('[data-case="virtual"] [data-data-table-outer]')
    const sc = root.querySelector('[data-datatable-hscroll]') ?? root.querySelector('[data-datatable-panel="center"]')
    sc.scrollTop = Math.round((sc.scrollHeight - sc.clientHeight) / 2)
  })
  const mid = await settleAfterInteraction(page, { frames: 10, capMs: 4000 })
  const midM = await measureCase('virtual')
  if (!mid.ok) record('I43', '200 筆虛擬捲動(中段):儀器', false, 'INSTRUMENT-FAIL 捲到中段後版面等不到靜止')
  else {
    record('I43', '前置:捲到中段後畫出來的是中段的列(不是頂端那幾列)', !midM.err && midM.rows.some((r) => r.idx > 50), JSON.stringify(midM.rows?.map((r) => r.idx).slice(0, 5)))
    judge('200 筆虛擬捲動(中段)', midM)
  }
  // 空表 → 第一筆(2026-12-01,BL-143;data-table.spec.md「Row actions」操作欄寬那一句):空表時操作欄已是一顆 xs 圖示鈕的寬(> 0),
  // 按「新增商品」加入第一筆(一顆編輯鈕)之後,每一欄的表頭寬與右區寬都不變(±0.5px)。修前空表操作欄 0,第一筆出現時從 0 長出來、其他欄跟著縮。
  // 對照組:0.1.0-beta.157 程式 + 本範例的建置必紅(實跑紀錄見回報)。
  const widthsEmpty = () => page.evaluate(() => {
    const root = document.querySelector('[data-case="empty-then-first"] [data-data-table-outer]')
    if (!root) return { err: '找不到空表那一張' }
    const cols = [...root.querySelectorAll('[data-datatable-header-panel] [role="columnheader"]')].map((h) => Math.round(h.getBoundingClientRect().width * 100) / 100)
    const right = root.querySelector('[data-datatable-header-panel="right"]')
    // 列數 = 不同的 data-row-index 個數(同一列在左 / 中 / 右區各有一個 row 節點)
    // 操作格佔位扣掉左右內距後的內容寬 —— 量的是「操作欄的內容寬 ≥ 一顆 xs 鈕」本身(右區寬含內距,修前空表也有 24 的內距,拿它比 24 量不出來)
    const ph = right?.querySelector('[data-dt-actions-placeholder]')
    const phCs = ph ? getComputedStyle(ph) : null
    const phInner = ph ? Math.round((ph.getBoundingClientRect().width - parseFloat(phCs.paddingLeft) - parseFloat(phCs.paddingRight)) * 100) / 100 : null
    const xs = document.createElement('div'); xs.style.cssText = 'position:absolute;visibility:hidden;height:var(--field-height-xs);width:var(--field-height-xs)'; root.appendChild(xs)
    const xsW = xs.getBoundingClientRect().width; xs.remove()
    return { rows: new Set([...root.querySelectorAll('[data-datatable-panel] [role="row"][data-row-index]')].map((r) => r.getAttribute('data-row-index'))).size, cols, rightW: right ? Math.round(right.getBoundingClientRect().width * 100) / 100 : null, phInner, xsW }
  })
  const e0 = await widthsEmpty()
  const addBtn = await page.$('[data-case="empty-then-first"] button')
  if (e0.err || !addBtn || e0.rows !== 0 || e0.rightW == null) record('I43', '空表新增第一筆:儀器', false, `INSTRUMENT-FAIL ${e0.err ?? (addBtn ? `一開始不是空表或沒有右區(${JSON.stringify(e0)})` : '找不到「新增商品」')}`)
  else {
    record('I43', `空表新增第一筆:空表時操作欄內容寬 ${e0.phInner}px ≥ 一顆 xs 圖示鈕 ${e0.xsW}px`, e0.phInner != null && e0.xsW > 0 && e0.phInner >= e0.xsW - 0.5, JSON.stringify(e0))
    await addBtn.click()
    const settled = await settleAfterInteraction(page, { frames: 10, capMs: 4000 })
    const e1 = await widthsEmpty()
    if (!settled.ok || e1.rows !== 1) record('I43', '空表新增第一筆:儀器', false, `INSTRUMENT-FAIL 按「新增商品」後不是一列 / 版面沒靜止(${JSON.stringify(e1)})`)
    else {
      const moved = e0.cols.map((w, i) => [i, w, e1.cols[i]]).filter(([, a, b]) => !(Math.abs(a - b) <= 0.5))
      record('I43', '空表新增第一筆:每一欄的表頭寬不變(±0.5px)', e0.cols.length === e1.cols.length && moved.length === 0, `變了:${JSON.stringify(moved)}`)
      record('I43', '空表新增第一筆:右區(操作欄)寬不變(±0.5px)', Math.abs(e0.rightW - e1.rightW) <= 0.5, `${e0.rightW} → ${e1.rightW}`)
    }
  }
  console.log('\n--- I43 每列操作數量不一 ---')
  console.log([...passes, ...failures].filter((l) => l.includes(' I43 | ')).join('\n'))
}

/* ── I44:布林欄的控件 meta.control(2026-11-27,決策頁第 9 題乙)──────────────────────────────────────
 * 要保證的性質(逐字):`control: 'switch'` 的可編輯格畫開關(role="switch" + aria-checked、名字 = 欄標題),預設欄照舊是勾選框;
 *   兩種點控件都切換;焦點在開關上按空白鍵切換;唯讀格兩種欄都畫 ✓ / ✗(格裡沒有互動控件)。
 * SSOT:data-table.spec.md「七、Column Type」的「布林欄的控件」+ checkbox.spec.md「表格格子裡」。story:DataTable 展示「布林欄:開關與勾選」。
 * 儀器對照:每一條先讀「之前」的值,讀不到 = 儀器失效;切換後值要真的翻面(不是「沒報錯」)。
 * 對照組:test-data-table-invariants.mjs 在建置複本注入「目標在 role=switch 裡的 click 一律吞掉」(= 開關不接點擊)
 *   → 「點開關」「空白鍵」兩條必紅,勾選框那條照常綠(證明不是整張表壞掉)。 */
{
  const BC_URL = `${BASE}/iframe.html?id=design-system-components-datatable-展示--boolean-control&viewMode=story`
  const cellSel = (row, col) => `[data-cell-id="${row}:${col}"]`
  await loadStory(BC_URL, `${cellSel('C-1002', 'autoRenew')} [role="switch"]`)
  const read = (row, col) => page.evaluate((sel) => {
    const c = document.querySelector(sel)
    if (!c) return null
    const sw = c.querySelectorAll('[role="switch"]'); const cb = c.querySelectorAll('[role="checkbox"]')
    const ctl = sw[0] ?? cb[0] ?? null
    return { switches: sw.length, checkboxes: cb.length, checked: ctl?.getAttribute('aria-checked') ?? null, name: ctl?.getAttribute('aria-label') ?? null,
      icons: c.querySelectorAll('svg').length, interactive: c.querySelectorAll('button, input, [role="switch"], [role="checkbox"]').length }
  }, cellSel(row, col))
  const center = (row, col, role) => page.evaluate(([sel, r]) => {
    const el = document.querySelector(`${sel} [role="${r}"]`)
    if (!el) return null
    const b = el.getBoundingClientRect()
    return { x: b.left + b.width / 2, y: b.top + b.height / 2 }
  }, [cellSel(row, col), role])
  const sw2 = await read('C-1002', 'autoRenew'); const cb2 = await read('C-1002', 'paid')
  const ro1 = await read('C-1001', 'autoRenew'); const ro2 = await read('C-1001', 'paid')
  if (!sw2 || !cb2 || !ro1 || !ro2) record('I44', '儀器', false, `INSTRUMENT-FAIL 找不到「布林欄:開關與勾選」的格(${JSON.stringify({ sw2, cb2, ro1, ro2 })})`)
  else {
    record('I44', '開關欄(control: switch)的可編輯格是開關:role="switch" + aria-checked、名字 = 依列給的「青田設計工作室 自動續約」(meta.ariaLabel 函式,2026-11-29 H9)、沒有勾選框',
      sw2.switches === 1 && sw2.checkboxes === 0 && /^(true|false)$/.test(sw2.checked ?? '') && sw2.name === '青田設計工作室 自動續約', JSON.stringify(sw2))
    record('I44', '預設欄照舊是勾選框:role="checkbox"、名字 = 依列給的「青田設計工作室 已付款」(meta.ariaLabel 函式,2026-11-29 H9)、沒有開關',
      cb2.checkboxes === 1 && cb2.switches === 0 && cb2.name === '青田設計工作室 已付款', JSON.stringify(cb2))
    record('I44', '唯讀格(合約客戶)兩種欄都畫 ✓ / ✗、格裡沒有互動控件',
      ro1.interactive === 0 && ro2.interactive === 0 && ro1.icons >= 1 && ro2.icons >= 1, `開關欄 ${JSON.stringify(ro1)};勾選欄 ${JSON.stringify(ro2)}`)
    // 點開關:C-1002 自動續約 false → true
    const p = await center('C-1002', 'autoRenew', 'switch')
    if (!p || sw2.checked !== 'false') record('I44', '點開關:儀器', false, `INSTRUMENT-FAIL 起始值不是 false 或量不到開關位置(${JSON.stringify({ p, before: sw2.checked })})`)
    else {
      await page.mouse.click(p.x, p.y)
      const ok = await settled()
      const after = (await read('C-1002', 'autoRenew'))?.checked ?? null
      record('I44', '點開關 → 切換並存起來(自動續約 false → true)', ok && after === 'true', `aria-checked ${sw2.checked} → ${after}`)
    }
    // 空白鍵:C-1003 自動續約 true → false(焦點直接放在開關上;Enter / F2 進格裡控件那條由試算表的閘守,型別同 boolean)
    const sw3 = await read('C-1003', 'autoRenew')
    if (!sw3 || sw3.checked !== 'true') record('I44', '空白鍵:儀器', false, `INSTRUMENT-FAIL C-1003 自動續約起始值不是 true(${JSON.stringify(sw3)})`)
    else {
      await page.locator(`${cellSel('C-1003', 'autoRenew')} [role="switch"]`).focus()
      await page.keyboard.press('Space')
      const ok = await settled()
      const after = (await read('C-1003', 'autoRenew'))?.checked ?? null
      record('I44', '焦點在開關上按空白鍵 → 切換(自動續約 true → false)', ok && after === 'false', `aria-checked ${sw3.checked} → ${after}`)
    }
    // 對照:勾選框照常可點(C-1003 已付款 false → true)—— 對照組注入只吞開關,這一條必須照樣綠
    const cb3 = await read('C-1003', 'paid')
    const q = await center('C-1003', 'paid', 'checkbox')
    if (!cb3 || !q || cb3.checked !== 'false') record('I44', '勾選框對照:儀器', false, `INSTRUMENT-FAIL C-1003 已付款起始值不是 false 或量不到位置(${JSON.stringify({ cb3, q })})`)
    else {
      await page.mouse.click(q.x, q.y)
      const ok = await settled()
      const after = (await read('C-1003', 'paid'))?.checked ?? null
      record('I44', '對照:點勾選框 → 切換(已付款 false → true)', ok && after === 'true', `aria-checked ${cb3.checked} → ${after}`)
    }
  }

  /* I44 續:格的主要動作整格都是點擊範圍(2026-11-27,data-table.spec.md「格的主要動作:整格是點擊範圍」;user 原話見該段)。
   * 要保證的性質(逐字):
   *   一般模式 —— 可編輯布林格(勾選框、開關兩種)點格裡空白處就切換並送出;滑過空白處,控件出自己的滑過色(與滑過控件本身同色)、游標手形;
   *     唯讀格點空白處沒有變化、沒有手形。
   *   試算表模式(「布林欄:試算表模式」)—— 點控件本身一下就切換;點空白處第一下只選格(值不變)、已選的格再點一下切換;
   *     選取欄點空白處 / 點勾選框都一下就切換這一列的勾選,格游標不動(不搬進選取欄、也不搬到別格)。
   * 儀器對照:(1) 空白落點在控件盒子外面至少 6px、在格裡(證明不是點到控件本身);(2) 每一條先讀「之前」的值,讀不到 = 儀器失效;
   *   (3) 滑過色等控件自己的過渡跑完再讀(`getAnimations().finished`;M32 儀器錨例 (c) 過渡中間值),而且先證明「滑過控件本身」顏色真的會變
   *   —— 不會變就量不出「空白處同色」,記儀器失效;(4) 試算表選取欄那條先證明格游標在一格資料格上(「不動」才分得出來)。
   * 對照組(test-data-table-invariants.mjs):`[data-bool-stretch]::before{display:none}`(= 修前:只有控件本身能點)→ 一般模式空白處兩條、
   *   滑過那條、試算表「已選再點」必紅,「點控件本身」照綠;`[data-dt-select-first] [data-bool-stretch]::before{display:block}`(= 試算表第一下就切換)
   *   → 「第一下只選格」必紅;選取欄的勾選框被點後順手點同列客戶格(= 游標被搬走)→ 「格游標不動」必紅;既有 I34 注入(選取格容器吞點擊)→ 選取欄空白處那條必紅。 */
  const blankOf = (sel) => page.evaluate((sel) => {
    const cell = document.querySelector(sel)
    const ctl = cell?.querySelector('[role="checkbox"], [role="switch"], [role="img"]')
    if (!cell || !ctl) return null
    const b = cell.getBoundingClientRect(); const c = ctl.getBoundingClientRect()
    const x = b.right - 6; const y = b.top + b.height / 2
    return { x, y, gap: x - c.right, inCell: x > b.left && x < b.right && y > b.top && y < b.bottom }
  }, sel)
  const ctlCenter = (sel) => page.evaluate((sel) => {
    const el = document.querySelector(sel)?.querySelector('[role="checkbox"], [role="switch"]')
    if (!el) return null
    const b = el.getBoundingClientRect()
    return { x: b.left + b.width / 2, y: b.top + b.height / 2 }
  }, sel)
  const ctlState = (sel) => page.evaluate(async (sel) => {
    const el = document.querySelector(sel)?.querySelector('[role="checkbox"], [role="switch"]')
    if (!el) return null
    await Promise.all(el.getAnimations().map((a) => a.finished.catch(() => null)))
    return { bg: getComputedStyle(el).backgroundColor, checked: el.getAttribute('aria-checked') }
  }, sel)
  const pointInfo = (p) => page.evaluate((p) => {
    const el = document.elementFromPoint(p.x, p.y)
    const ctl = el?.closest('[role="checkbox"], [role="switch"], button')
    return { ctl: ctl ? (ctl.getAttribute('role') ?? ctl.tagName.toLowerCase()) : null, cursor: el ? getComputedStyle(el).cursor : null }
  }, p)
  const okBlank = (p) => p && p.inCell && p.gap >= 6
  // ── 一般模式(「布林欄:開關與勾選」,上面已動過 C-1002 / C-1003;這裡只用 C-1004 與唯讀的 C-1001)──
  for (const [col, role, label] of [['paid', 'checkbox', '勾選格'], ['autoRenew', 'switch', '開關格']]) {
    const sel = cellSel('C-1004', col)
    const p = await blankOf(sel); const q = await ctlCenter(sel)
    await page.mouse.move(2, 2); await settled()
    const rest = await ctlState(sel)
    if (!okBlank(p) || !q || !rest || rest.checked !== 'true') { record('I44', `一般模式 ${label}:儀器`, false, `INSTRUMENT-FAIL 空白落點 / 控件 / 起始值 true 有缺(${JSON.stringify({ p, q, rest })})`); continue }
    await page.mouse.move(q.x, q.y); await settled()
    const onCtl = await ctlState(sel)
    await page.mouse.move(p.x, p.y); await settled()
    const onBlank = await ctlState(sel); const info = await pointInfo(p)
    if (onCtl.bg === rest.bg) record('I44', `一般模式 ${label} 滑過:儀器`, false, `INSTRUMENT-FAIL 滑過控件本身顏色沒變(${rest.bg}),量不出空白處的滑過`)
    else record('I44', `一般模式 ${label}:滑過格裡空白處 → 控件出自己的滑過色(與滑過控件本身同色)、游標手形`,
      onBlank.bg === onCtl.bg && info.ctl === role && info.cursor === 'pointer', `靜止 ${rest.bg} / 滑過控件 ${onCtl.bg} / 滑過空白處 ${onBlank.bg};落點 ${JSON.stringify(info)}`)
    await page.mouse.click(p.x, p.y)
    const ok = await settled()
    const after = await ctlState(sel)
    record('I44', `一般模式 ${label}:點格裡空白處(控件盒子外 ${Math.round(p.gap)}px)→ 切換並存起來(C-1004 true → false)`, ok && after?.checked === 'false', `aria-checked true → ${after?.checked}`)
  }
  {
    const sel = cellSel('C-1001', 'paid')
    const p = await blankOf(sel)
    const label = () => page.evaluate((sel) => document.querySelector(sel)?.querySelector('[role="img"]')?.getAttribute('aria-label') ?? null, sel)
    const before = await label()
    if (!okBlank(p) || before == null) record('I44', '一般模式 唯讀格:儀器', false, `INSTRUMENT-FAIL 找不到唯讀格的值圖示或空白落點(${JSON.stringify({ p, before })})`)
    else {
      await page.mouse.move(p.x, p.y); await settled()
      const info = await pointInfo(p)
      await page.mouse.click(p.x, p.y)
      const ok = await settled()
      record('I44', '一般模式 唯讀格(合約客戶):點空白處沒有變化、落點不是控件、沒有手形', ok && (await label()) === before && info.ctl == null && info.cursor !== 'pointer', `值 ${before} → ${await label()};落點 ${JSON.stringify(info)}`)
    }
  }
  // ── 試算表模式(「布林欄:試算表模式」)──
  const BC2_URL = `${BASE}/iframe.html?id=design-system-components-datatable-展示--boolean-control-spreadsheet&viewMode=story`
  await loadStory(BC2_URL, `${cellSel('C-1002', 'autoRenew')} [role="switch"]`)
  const cursorOf = () => page.evaluate(() => document.querySelector('[data-selected-cell-id]')?.getAttribute('data-selected-cell-id') ?? null)
  // 點控件本身(格沒選中)→ 一下就切換:C-1003 已付款 false → true、C-1002 自動續約 false → true
  for (const [row, col, label, from, to] of [['C-1003', 'paid', '勾選框', 'false', 'true'], ['C-1002', 'autoRenew', '開關', 'false', 'true']]) {
    const sel = cellSel(row, col)
    const q = await ctlCenter(sel); const before = await ctlState(sel)
    if (!q || before?.checked !== from || (await cursorOf()) === `${row}:${col}`) { record('I44', `試算表 點${label}本身:儀器`, false, `INSTRUMENT-FAIL 起始值不是 ${from}、量不到位置,或格已選中(${JSON.stringify({ q, before, cursor: await cursorOf() })})`); continue }
    await page.mouse.click(q.x, q.y)
    const ok = await settled()
    record('I44', `試算表 點${label}本身(格沒選中)→ 一下就切換(${row} ${from} → ${to})`, ok && (await ctlState(sel))?.checked === to, `aria-checked ${from} → ${(await ctlState(sel))?.checked}`)
  }
  // 點空白處:第一下只選格、已選的格再點一下切換(C-1004 已付款 / 自動續約,起始都是 true)
  for (const [col, label] of [['paid', '勾選格'], ['autoRenew', '開關格']]) {
    const sel = cellSel('C-1004', col)
    const p = await blankOf(sel); const v0 = (await ctlState(sel))?.checked
    if (!okBlank(p) || v0 !== 'true' || (await cursorOf()) === `C-1004:${col}`) { record('I44', `試算表 ${label}空白處:儀器`, false, `INSTRUMENT-FAIL 空白落點 / 起始值 true / 格未選中 有缺(${JSON.stringify({ p, v0, cursor: await cursorOf() })})`); continue }
    await page.mouse.click(p.x, p.y)
    let ok = await settled()
    const c1 = await cursorOf(); const v1 = (await ctlState(sel))?.checked
    record('I44', `試算表 ${label}:點空白處第一下只選格(格游標到 C-1004:${col}、值不變)`, ok && c1 === `C-1004:${col}` && v1 === 'true', `游標 ${c1};aria-checked true → ${v1}`)
    if (c1 !== `C-1004:${col}`) continue
    await page.mouse.click(p.x, p.y)
    ok = await settled()
    record('I44', `試算表 ${label}:已選的格再點空白處 → 切換(true → false)`, ok && (await ctlState(sel))?.checked === 'false', `aria-checked ${v1} → ${(await ctlState(sel))?.checked}`)
  }
  // 選取欄:點空白處 / 點勾選框都一下就切換,格游標不動(先把游標放在 C-1002 客戶格)
  {
    // 選取欄可能畫在另一個釘選面板的同一列(同 data-row-index、不同 role=row 元素)—— 用列序配對,不靠 closest 同一個列元素
    const selCellOf = (row) => page.evaluate((row) => {
      const idx = document.querySelector(`[data-cell-id="${row}:customer"]`)?.closest('[data-row-index]')?.getAttribute('data-row-index')
      const c = idx == null ? null : [...document.querySelectorAll(`[data-row-index="${idx}"] [data-column-id="__select__"]`)][0]
      const box = c?.querySelector('[role="checkbox"]')
      if (!c || !box) return null
      const b = c.getBoundingClientRect(); const k = box.getBoundingClientRect()
      return { blank: { x: b.right - 4, y: b.top + 4, gap: b.right - 4 - k.right }, box: { x: k.left + k.width / 2, y: k.top + k.height / 2 }, checked: box.getAttribute('aria-checked') }
    }, row)
    const start = await page.evaluate(() => { const b = document.querySelector('[data-cell-id="C-1002:customer"]')?.getBoundingClientRect(); return b ? { x: b.left + 20, y: b.top + b.height / 2 } : null })
    if (start) { await page.mouse.click(start.x, start.y); await settled() }
    const c0 = await cursorOf(); const s0 = await selCellOf('C-1003')
    if (c0 !== 'C-1002:customer' || !s0 || s0.checked !== 'false' || s0.blank.gap < 3) record('I44', '試算表 選取欄:儀器', false, `INSTRUMENT-FAIL 格游標沒先放在 C-1002:customer(${c0})、或選取格 / 空白落點 / 起始未勾 有缺(${JSON.stringify(s0)})`)
    else {
      await page.mouse.click(s0.blank.x, s0.blank.y)
      let ok = await settled()
      const s1 = await selCellOf('C-1003'); const c1 = await cursorOf()
      record('I44', '試算表 選取欄:點空白處一下就勾選這一列', ok && s1?.checked === 'true', `aria-checked false → ${s1?.checked}`)
      record('I44', '試算表 選取欄:點空白處後格游標不動(仍在 C-1002:customer)', ok && c1 === c0, `游標 ${c0} → ${c1}`)
      await page.mouse.click(s0.box.x, s0.box.y)
      ok = await settled()
      const s2 = await selCellOf('C-1003'); const c2 = await cursorOf()
      record('I44', '試算表 選取欄:點勾選框一下就切換(取消勾選)', ok && s2?.checked === 'false', `aria-checked ${s1?.checked} → ${s2?.checked}`)
      record('I44', '試算表 選取欄:點勾選框後格游標不動(仍在 C-1002:customer)', ok && c2 === c0, `游標 ${c0} → ${c2}`)
    }
  }
  console.log('\n--- I44 布林欄的控件 ---')
  console.log([...passes, ...failures].filter((l) => l.includes(' I44 | ')).join('\n'))
}
/* ── I45:公開的 focusCell(apiRef;2026-11-29,工作區 H12)────────────────────────────────────────────────
 * 要保證的性質(逐字,data-table.spec.md「Focus」段):`apiRef.current.focusCell(rowId, columnId)` 把焦點放到那一格,跟表格自己的
 *   格游標 / 鍵盤焦點同一套 —— 試算表模式格游標移過去(焦點在表格上、之後方向鍵從那一格走),一般模式焦點落在那一格的 Tab 停靠點;
 *   看不到的列、看不到的欄都先捲過去(虛擬捲動:那一列原本沒掛上);找不到的列回 false、什麼都不動。不進編輯。
 * story:DataTable 展示「程式指定焦點格」(試算表,500 列虛擬捲動)+ test-only「程式指定焦點格:一般模式量測頁」(價格可就地編輯)。
 * 儀器對照(兩面):呼叫前目標那一格**不在 DOM**(虛擬捲動沒掛上)、焦點在搜尋框 —— 先證明「沒捲過去 / 焦點沒動」量得出來,
 *   之後才看呼叫後的結果;呼叫前就已經在畫面裡 = 儀器失效(量不出捲動)。
 * 對照組(弄壞會紅;0.1.0-beta.155 補):test-data-table-invariants.mjs 在建置複本注入 ⑫ 試算表範例按「前往」後焦點一進表格就搬回輸入框
 *   (= focusCell 沒放焦點)→「格游標 + 焦點在表格裡」「之後按 ↓」必紅,「找不到的 SKU」「不進編輯」照綠;⑬ 量測頁吞掉表格裡的程式捲動
 *   (= focusCell 沒捲過去)→「一般模式:捲進畫面、焦點落在那一格」必紅。
 * 390 寬另量 Shift+方向鍵(同檔 spec「Keyboard 行為」Shift+↑↓←→ 條「走到畫面外的終點捲進畫面」)與起點在畫面外時按 F2:對照組 = 同一支測試的
 *   SOURCE_BREAKS「⑫ 擴範圍」「⑫ 進編輯」(擴完不捲、進編輯前不捲回起點)→ 五條必紅。起點的列已卸載的四條:對照組 =「⑫ 進控件」(不等列掛上)、
 *   「⑫ 看值」(只看值、不看展開箭頭)、「⑫ 照捲」(沒有東西可進也捲)。
 * 範例的排法也在這裡守(2026-12-24):找不到時「前往」仍與輸入框同一行。⑫ 同一則另外把「前往」往下推 25px(= 修前按鈕在 Field 外面、
 *   `items-end` 對到錯誤字底)→「找不到時『前往』仍與輸入框同一行」必紅。 */
{
  const FC_URL = (id) => `${BASE}/iframe.html?id=design-system-components-datatable-展示--${id}&viewMode=story`
  const fcState = (cellId) => page.evaluate((cellId) => {
    const cell = document.querySelector(`[data-cell-id="${CSS.escape(cellId)}"]`)
    const root = document.querySelector('[data-data-table-outer]')
    const body = root?.querySelector('[role="rowgroup"][tabindex], [role="rowgroup"]:not(.dtHeaderRowGroup)')
    let visible = false, visibleX = false
    if (cell) {
      const c = cell.getBoundingClientRect(); const v = (cell.closest('.overflow-y-auto') ?? root).getBoundingClientRect()
      visible = c.top >= v.top - 0.5 && c.bottom <= v.bottom + 0.5 && c.height > 0
      visibleX = c.left >= v.left - 0.5 && c.right <= v.right + 0.5 && c.width > 0
    }
    const a = document.activeElement
    return {
      mounted: !!cell, visible, visibleX, body: !!body,
      cursor: document.querySelector('[data-selected-cell-id]')?.getAttribute('data-selected-cell-id') ?? null,
      activeInTable: !!root && !!a && root.contains(a), activeIsCell: !!cell && a === cell,
      activeTag: a?.tagName ?? null, editors: root?.querySelectorAll('[data-field-mode="edit"]').length ?? 0,
      error: [...document.querySelectorAll('[id$="-error"], [data-field-error]')].map((e) => e.textContent.trim()).filter(Boolean).join('|'),
    }
  }, cellId)
  // 「前往」跟輸入框同一行:量兩者的上下緣差(「找不到」長在整排下面,不把按鈕往下推)
  const goRow = () => page.evaluate(() => {
    const input = document.querySelector('input[placeholder^="例:"]')?.closest('[data-field-mode]')?.getBoundingClientRect()
    const go = [...document.querySelectorAll('button[type="submit"]')].find((b) => b.textContent.trim() === '前往')?.getBoundingClientRect()
    return input && go && input.height > 0 && go.height > 0 ? { top: go.top - input.top, bottom: go.bottom - input.bottom } : null
  })
  const goTo = async (sku, how = 'button') => {
    await page.fill('input[placeholder^="例:"]', sku)
    if (how === 'enter') { await page.focus('input[placeholder^="例:"]'); await page.keyboard.press('Enter') }
    else await page.getByRole('button', { name: '前往' }).click()
    return settleAfterInteraction(page, { frames: 12 })
  }

  // 試算表模式
  await loadStory(FC_URL('focus-cell'), '[data-data-table-outer] [data-cell-id]')
  const pre = await fcState('PRD-0420:price')
  if (pre.mounted || pre.visible) record('I45', '儀器', false, `INSTRUMENT-FAIL 呼叫前第 420 列就已掛上(${JSON.stringify(pre)})—— 量不出「捲過去」`)
  else {
    const s1 = (await goTo('PRD-0420')).ok
    const a = await fcState('PRD-0420:price')
    record('I45', '試算表:focusCell 之前第 420 列沒掛上;之後捲進畫面', s1 && a.mounted && a.visible, JSON.stringify(a))
    record('I45', '試算表:格游標 = PRD-0420:price(同點一下那一格),焦點在表格裡', s1 && a.cursor === 'PRD-0420:price' && a.activeInTable, JSON.stringify(a))
    record('I45', '試算表:不進編輯', s1 && a.editors === 0, JSON.stringify(a))
    await page.keyboard.press('ArrowDown')
    await settleAfterInteraction(page, { frames: 8 })
    const b = await fcState('PRD-0421:price')
    record('I45', '試算表:之後按 ↓ 從那一格走(格游標 = PRD-0421:price)', b.cursor === 'PRD-0421:price', JSON.stringify(b))
    const before = b.cursor
    const s2 = (await goTo('PRD-9999')).ok
    const n = await fcState('PRD-9999:price')
    record('I45', '試算表:找不到的 SKU → focusCell 回 false(畫面顯示「找不到這個 SKU」)、格游標不動', s2 && /找不到這個 SKU/.test(n.error) && !n.activeInTable && (n.cursor === null || n.cursor === before), JSON.stringify(n))
    const row = await goRow()
    if (!row) record('I45', '儀器', false, 'INSTRUMENT-FAIL 量不到輸入框或「前往」')
    else record('I45', '試算表:找不到時「前往」仍與輸入框同一行(錯誤長在整排下面)', s2 && /找不到這個 SKU/.test(n.error) && Math.abs(row.top) <= 0.5 && Math.abs(row.bottom) <= 0.5, `上緣差 ${row.top}px、下緣差 ${row.bottom}px`)
  }
  // 390 寬(價格欄在畫面右邊外面):那一列還沒掛上時,直向、橫向一次都捲到(BL-1640;修前只往下捲,停在看不到的欄)
  {
    const desktop = page.viewportSize()
    await page.setViewportSize({ width: 390, height: 800 })
    await loadStory(FC_URL('focus-cell'), '[data-data-table-outer] [data-cell-id]')
    // 滾輪把格游標捲走:回到最左、往下 6000px。回傳那一列是不是真的卸載了
    const scrollAway = async (cellId) => {
      const box = await page.locator('[data-data-table-outer]').boundingBox()
      await page.mouse.move(box.x + 100, box.y + 200)
      await page.mouse.wheel(-3000, 0)
      await page.mouse.wheel(0, 6000)
      await settleAfterInteraction(page, { frames: 12 })
      return !(await fcState(cellId)).mounted
    }
    const near = await fcState('PRD-0001:price'), far = await fcState('PRD-0420:price')
    if (!near.mounted || near.visibleX || far.mounted) record('I45', '儀器', false, `INSTRUMENT-FAIL 390 寬:呼叫前價格欄就看得到,或第 420 列已經掛上(${JSON.stringify({ near, far })})`)
    else {
      await goTo('PRD-0420', 'enter')
      const a = await fcState('PRD-0420:price')
      record('I45', '試算表 390 寬:沒掛上的遠列、畫面右邊外的欄 → 一次就直橫都捲進畫面', a.visible && a.visibleX, JSON.stringify(a))
      const gone = await scrollAway('PRD-0420:price')
      await goTo('PRD-0420', 'enter')
      const again = await fcState('PRD-0420:price')
      record('I45', '試算表 390 寬:捲走後同一格再叫一次 → 直橫都捲回來', gone && again.visible && again.visibleX, `${gone ? '' : 'INSTRUMENT-FAIL 沒捲走;'}${JSON.stringify(again)}`)
      const gone2 = await scrollAway('PRD-0420:price')
      await page.keyboard.press('ArrowDown')
      await settleAfterInteraction(page, { frames: 12 })
      const next = await fcState('PRD-0421:price')
      record('I45', '試算表 390 寬:捲走後按 ↓ → 下一格直橫都捲進畫面', gone2 && next.visible && next.visibleX, `${gone2 ? '' : 'INSTRUMENT-FAIL 沒捲走;'}${JSON.stringify(next)}`)
    }
    // Shift+方向鍵擴大範圍:起點(格游標)不動,走到畫面外的那一端要看得到;往回縮時也看那一端,不是起點
    await loadStory(FC_URL('focus-cell'), '[data-data-table-outer] [data-cell-id]')
    await page.click('[data-cell-id="PRD-0001:sku"]')
    const extendTo = async (key, times, endId) => {
      for (let i = 0; i < times; i++) await page.keyboard.press(key)
      await settleAfterInteraction(page, { frames: 12 })
      return { ...(await fcState(endId)), inRange: await page.evaluate((id) => !!document.querySelector(`[data-cell-id="${CSS.escape(id)}"][data-range-cell]`), endId) }
    }
    for (const [key, times, endId, label] of [
      ['Shift+ArrowRight', 6, 'PRD-0001:price', '→ 六下到畫面右邊外的欄'],
      ['Shift+ArrowLeft', 5, 'PRD-0001:name', '← 五下縮回左邊的欄'],
      ['Shift+ArrowDown', 30, 'PRD-0031:name', '↓ 三十下到還沒畫出來的列'],
      ['Shift+ArrowUp', 25, 'PRD-0006:name', '↑ 二十五下縮回上面的列'],
    ]) {
      const end = await extendTo(key, times, endId)
      record('I45', `試算表 390 寬:按住 Shift 按 ${label} → 範圍的那一端捲進畫面`, end.inRange && end.visible && end.visibleX, JSON.stringify(end))
    }
    // 起點留在畫面外時按 F2:要編輯的是起點那一格,先捲回來(編輯器疊在格子上面、不在格子裡,瀏覽器不會替它捲)
    await loadStory(FC_URL('spreadsheet-cursor-contract'), '[data-data-table-outer] [data-cell-id]')
    await page.click('[data-cell-id="SKU-001:name"]')
    const atEnd = await extendTo('Shift+ArrowDown', 30, 'SKU-031:name')
    const startAway = !(await fcState('SKU-001:name')).visible
    await page.keyboard.press('F2')
    await settleAfterInteraction(page, { frames: 12 })
    const editing = await fcState('SKU-001:name')
    record('I45', '試算表 390 寬:範圍擴到起點離開畫面後按 F2 → 起點捲回畫面、編輯器開在那一格', atEnd.visible && startAway && editing.visible && editing.editors === 1, `${startAway ? '' : 'INSTRUMENT-FAIL 起點還在畫面裡;'}${JSON.stringify(editing)}`)
    // 起點裝的是控件、那一列已經卸載:按一下就要到(等列掛上再把焦點放到控件),不是進編輯框、也不是要再按一次。
    // 第三種:格不能改、值也沒有東西可開,控件是樹狀表格的展開箭頭 —— 有沒有控件要看格裡實際畫了什麼,看值看不出來
    for (const [label, cfg, startId, key, widget] of [
      ['網址格', { cols: ['t_url', 't_string'], editable: true }, 'PRD-001:t_url', 'F2', 'a[href]'],
      ['勾選格', { cols: ['t_bool', 't_string'], editable: true }, 'PRD-001:t_bool', 'Enter', '[role="checkbox"]'],
      ['唯讀勾選格裡的展開箭頭', { cols: ['t_bool', 't_string'], editable: false, nested: true }, 'PRD-001:t_bool', 'Enter', 'button'],
      ['唯讀、沒有控件的勾選格', { cols: ['t_bool', 't_string'], editable: false }, 'PRD-001:t_bool', 'Enter', null], // 沒有東西可進 = 不動
    ]) {
      await loadStory(firstLineUrl({ size: 'md', ...cfg, inlineEdit: true, spreadsheet: true, overlay: true, rowCount: 60, maxHeight: 300 }), `[data-cell-id="${startId}"]`)
      await page.click('[data-cell-id="PRD-001:t_string"]')
      await page.keyboard.press('ArrowLeft')
      const gone = !(await extendTo('Shift+ArrowDown', 30, startId)).mounted
      await page.keyboard.press(key)
      await settleAfterInteraction(page, { frames: 12 })
      const at = { ...(await fcState(startId)), onWidget: !!widget && await page.evaluate(([id, widget]) => document.activeElement.matches(`[data-cell-id="${id}"] ${widget}`), [startId, widget]) }
      record('I45', `試算表 390 寬:起點是${label}、那一列已經卸載,按一下 ${key} → ${widget ? '起點捲回畫面、焦點在格裡的控件' : '不捲、焦點留在表格上'}`, gone && (widget ? at.visible && at.onWidget : !at.mounted && at.activeInTable) && at.editors === 0, `${gone ? '' : 'INSTRUMENT-FAIL 起點那一列還掛著;'}${JSON.stringify(at)}`)
    }
    await page.setViewportSize(desktop)
  }
  // 一般模式(價格可就地編輯 → 價格格是 Tab 停靠點)
  await loadStory(FC_URL('focus-cell-probe'), '[data-data-table-outer] [data-cell-id]')
  const pre2 = await fcState('PRD-0300:price')
  if (pre2.mounted) record('I45', '儀器', false, `INSTRUMENT-FAIL 一般模式呼叫前第 300 列就已掛上(${JSON.stringify(pre2)})`)
  else {
    const s3 = (await goTo('PRD-0300', 'enter')).ok
    const c = await fcState('PRD-0300:price')
    record('I45', '一般模式:捲進畫面、焦點落在那一格(可編輯格 = Tab 停靠點)、不進編輯', s3 && c.visible && c.activeIsCell && c.editors === 0, JSON.stringify(c))
  }
  console.log('\n--- I45 公開的 focusCell ---')
  console.log([...passes, ...failures].filter((l) => l.includes(' I45 | ')).join('\n'))
}
/* ── I46:日期格的不可選日期 meta.disabledDate(date, row)(2026-12-01,BL-142)────────────────────────────────────────
 * 要保證的性質(逐字,data-table.spec.md「七、Column Type」的「日期格的不可選日期」段):編輯器日曆上,disabledDate 回 true 的日子不能選
 *   (照 DatePicker「不可選日期」:不能點);依列 —— 第一列開始日 4/10,截止日的日曆上 4/9 停用、4/10 / 4/15 可選。
 * story:DataTable 展示「日期格的不可選日期:截止日不早於開始日」(test-only)。日子用 react-day-picker 的 data-day(ISO)認,不認讀屏文字。
 * 對照組:不把 meta.disabledDate 轉給 DatePicker 的建置 → 4/9 可選必紅(實跑紀錄見 BL-142 的 commit 訊息)。 */
{
  await loadStory(`${BASE}/iframe.html?id=design-system-components-datatable-展示--date-cell-disabled-dates&viewMode=story`, '[role="row"][data-row-index="0"]')
  const dueCell = await page.$('[role="row"][data-row-index="0"] [data-column-id="due"]')
  if (!dueCell) record('I46', '儀器', false, 'INSTRUMENT-FAIL 找不到第一列的截止日格')
  else {
    await dueCell.click()
    const opened = await page.waitForSelector('[data-radix-popper-content-wrapper] [data-day="2026-04-15"]', { timeout: 5000 }).then(() => true, () => false)
    if (!opened) record('I46', '儀器', false, 'INSTRUMENT-FAIL 點截止日格 5 秒內沒有打開日曆(4 月)')
    else {
      const days = await page.evaluate(() => Object.fromEntries(['2026-04-09', '2026-04-10', '2026-04-15'].map((d) => {
        const td = document.querySelector(`[data-radix-popper-content-wrapper] [data-day="${d}"]`)
        const btn = td?.querySelector('button')
        return [d, { tdDisabled: td?.getAttribute('data-disabled') === 'true', btnDisabled: !!btn?.disabled }]
      })))
      record('I46', '截止日的日曆:早於這一列開始日(4/10)的 4/9 停用', days['2026-04-09'].tdDisabled && days['2026-04-09'].btnDisabled, JSON.stringify(days))
      record('I46', '截止日的日曆:開始日當天 4/10 與之後的 4/15 可選', !days['2026-04-10'].tdDisabled && !days['2026-04-15'].tdDisabled, JSON.stringify(days))
    }
    await page.keyboard.press('Escape')
  }
  console.log('\n--- I46 日期格的不可選日期 ---')
  console.log([...passes, ...failures].filter((l) => l.includes(' I46 | ')).join('\n'))
}
/* ── G1–G7:列拖曳的落點 = 指標底下、畫面上看得到的那一列(2026-12-02,0.1.0-beta.158,BL-177)────────────────────────
 * 要保證的性質(逐字,data-table.spec.md「Row drag」段「列拖曳的落點」):列拖曳時,落點 = 指標底下、畫面上真的看得到的那一列;
 *   那一列是被拖的那一列、不是同一層的列、或指標底下根本不是這張表的列 → 沒有落點(不重排)。
 * 根因(修前):dnd-kit 預設量法扣掉列自己的 transform,虛擬捲動的列矩形全疊在內容最頂那一列(data-table.tsx rowDropCollisionDetection 註解;2026-12-04 前叫 sameParentCollisionDetection)。
 * story:DataTable 展示「列拖曳重排」(200 列、固定列高、onRowReorder 真的重排)。重排結果一律讀 data-sortable-row-id 的順序,不用畫面座標。
 * 儀器(不成立 = 儀器失效,紅但不指控產品)只量元素外框,**不呼叫 elementsFromPoint**(test-data-table-invariants.mjs ㉕ 要把它弄壞):
 *   是虛擬捲動(有 data-index 的列、沒有全部掛上);拖得起來(浮影出現);G1 / G2 斷言前 scrollTop = 0 而且指標 y 在列 0 的框內;
 *   G3 指標在表頭框內;G4 指標在表格外框之外;G5 指標在自己那一列框內;G6 指標在列 4 框內;G7 真的自動捲動過、指標底下恰好一列。
 * 現行建置(cfb19b4f)實跑:G1 沒有落點線、「未變更順序」;G2 落點線在列 22、放下後被拖的列不在最前面;G3 落點線在列 0、PRD-0003 排到最前;
 *   G4 落點線在列 24、PRD-0003 被搬走;G5(4 組)/ G6 / G7 綠。G2 若改成拖曳中直接設 scrollTop = 0(不經自動捲動)現行建置是**綠**的
 *   (落點線在列 0、排到最前)—— 那個寫法量不出這個錯,所以照實跑自動捲動;G3 從 scrollTop 0 開始就會紅(落點線在列 0)。
 * 「自動捲動 / 捲動之後落點 = 指標底下那一列」分兩處守:固定列高在這裡的 G7;跟內容長(自動行高、虛擬捲動)在 I53 (d)(e)
 *   「落點線所在的列 = 指標底下那一列」兩條(2026-12-02 第六輪;N1 讓拖曳中照常量新列之後,自動行高的表拖曳中不再疊列)。
 * 對照組:本段最後的原始碼規則式三個突變;test-data-table-invariants.mjs ㉕(拖曳中 elementsFromPoint 回空 → G1 / G2 / G6 / G7 與
 *   I53 (d)(e) 落點那兩條紅在「沒有落點」,G3–G5 照綠)。 */
{
  const G_URL = `${BASE}/iframe.html?id=${encodeURIComponent('design-system-components-datatable-展示--row-drag-with-virtualization')}&viewMode=story`
  const G_READY = '[data-data-table-outer] [data-datatable-panel="center"] [role="row"][data-row-index="1"]'
  const gState = () => page.evaluate(() => {
    const t = document.querySelector('[data-data-table-outer]')
    const c = t?.querySelector('[data-datatable-panel="center"]')
    if (!t || !c) return null
    const sc = c.closest('[data-datatable-hscroll]') ?? c // 2026-12-13 BL-011 第 2 步:捲動盒 ≠ 中間面板
    const box = (el) => { const b = el.getBoundingClientRect(); return { top: b.top, bottom: b.bottom, left: b.left, right: b.right } }
    const ids = {}; const rects = {}; const lines = []
    // 照 AG 37 的 lane 結構(2026-12-14):中間 lane 每列一個,列要從整張表找;表頭在捲動盒裡黏頂時,看得到的表身從表頭下緣起算
    for (const r of t.querySelectorAll('[data-datatable-panel="center"] [role="row"][data-row-index]')) {
      ids[r.dataset.rowIndex] = r.dataset.sortableRowId; rects[r.dataset.rowIndex] = box(r)
      // 落點線 = lib/drag-visual.ts dropIndicatorRow(列裡 aria-hidden 的 h-0.5 bg-primary;top-0 = 前面、bottom-0 = 後面)
      for (const el of r.children) {
        if (el.getAttribute('aria-hidden') != null && el.classList.contains('bg-primary') && el.classList.contains('h-0.5')) lines.push({ row: Number(r.dataset.rowIndex), id: r.dataset.sortableRowId, side: el.classList.contains('top-0') ? 'before' : 'after' })
      }
    }
    const header = t.querySelector('[role="rowgroup"].dtHeaderRowGroup')
    return {
      // aria-rowcount 掛在外框自己身上(與 I53 同一種讀法)
      virtual: !!t.querySelector('[data-datatable-panel="center"] [role="row"][data-index]'), total: Number(t.getAttribute('aria-rowcount')) - 1, mounted: Object.keys(ids).length,
      scrollTop: sc.scrollTop, ids, rects, lines,
      ghost: [...document.querySelectorAll('[aria-hidden="true"]')].some((el) => el.querySelector(':scope > [role="row"]') && !el.closest('[data-data-table-outer]')),
      outer: box(t), body: header && sc.contains(header) ? { ...box(sc), top: header.getBoundingClientRect().bottom } : box(sc), header: header ? box(header) : null,
      live: [...document.querySelectorAll('[aria-live]')].map((e) => e.textContent.trim()).filter(Boolean).join(' / ').slice(0, 80),
    }
  })
  const gScroll = async (y) => { await page.evaluate((y) => { document.querySelector('[data-data-table-outer] [data-datatable-hscroll]').scrollTop = y }, y); await settleAfterInteraction(page) }
  const gFresh = async (scrollTop = 0) => { await loadStory(G_URL, G_READY); if (scrollTop) await gScroll(scrollTop); return gState() }
  const gVisible = (s) => Object.entries(s.rects).filter(([, b]) => b.top >= s.body.top + 2 && b.bottom <= s.body.bottom - 2).sort((a, b) => a[1].top - b[1].top).map(([i]) => i)
  const gFrames = (n) => page.evaluate((n) => new Promise((r) => { let k = 0; const f = () => (++k >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f) }), n)
  const inBox = (p, b) => !!b && p.y >= b.top && p.y < b.bottom && p.x >= b.left && p.x < b.right
  // 拖起第 i 列:滑到那一列 → 等把手出現 → 按住把手、拖過啟動距離 → 等浮影出現;回傳指標位置
  const gGrab = async (i) => {
    const rb = await page.evaluate((i) => { const b = document.querySelector(`[data-data-table-outer] [data-datatable-panel="center"] [role="row"][data-row-index="${i}"]`)?.getBoundingClientRect(); return b ? { x: b.x, y: b.y, h: b.height } : null }, i)
    if (!rb) throw new Error(`列 ${i} 沒掛上`)
    const c = await grabRow(i, { x: rb.x + 210, y: rb.y + rb.h / 2 })
    return { x: c.x + 12, y: c.y + 12 }
  }
  const gGlide = async (from, to, steps = 8) => { for (let k = 1; k <= steps; k++) await page.mouse.move(from.x + (to.x - from.x) * k / steps, from.y + (to.y - from.y) * k / steps) }
  // 順序有沒有變:捲回拖曳前的位置,逐一比對兩次都掛上的列(至少 10 列才算量得到)
  const gSameOrder = async (before) => {
    await gScroll(before.scrollTop)
    const after = await gState()
    const common = Object.keys(before.ids).filter((i) => i in after.ids)
    return { n: common.length, diff: common.filter((i) => before.ids[i] !== after.ids[i]).map((i) => `列 ${i}:${before.ids[i]} → ${after.ids[i]}`), live: after.live }
  }
  const gInstrument = (d, extra = '') => !d ? '讀不到表格' : !d.virtual ? '不是虛擬捲動(沒有 data-index 的列)' : !(d.total > d.mounted) ? `列全部掛上(${d.mounted} / ${d.total})` : !d.ghost ? '拖曳中沒有浮影(拖不起來)' : extra
  const lineText = (d) => (d.lines.length ? `落點線 ${d.lines.map((l) => `列 ${l.row}(${l.id})${l.side === 'before' ? '前面' : '後面'}`).join('、')}` : '沒有落點(沒有落點線)')
  // 一則情境:fn 回傳 { instrument, ok, detail };任何例外 = 儀器失效。結束一律放開滑鼠
  const gRun = async (inv, label, fn) => {
    let r
    try { r = await fn() } catch (e) { r = { instrument: String(e?.message ?? e).slice(0, 160) } } finally { await page.mouse.up().catch(() => null) }
    record(inv, label, !r.instrument && r.ok, r.instrument ? `儀器失效:${r.instrument}` : r.detail)
  }
  const idxOf = (ids, id) => Object.entries(ids).find(([, v]) => v === id)?.[0]

  await gRun('G1', '不捲動,列 5 拖到列 0:落點線在列 0 前面、放下後被拖的列排到最前面', async () => {
    const s0 = await gFresh(); const src = s0.ids['5']; const r0 = s0.rects['0']
    const p = await gGrab(5)
    const ptr = { x: r0.left + 300, y: (r0.top + r0.bottom) / 2 }
    await gGlide(p, { x: ptr.x - 1, y: ptr.y - 1 }); await page.mouse.move(ptr.x, ptr.y); await settleAfterInteraction(page)
    const d = await gState()
    const instrument = gInstrument(d, d.scrollTop !== 0 ? `scrollTop = ${d.scrollTop}(要 0)` : !inBox(ptr, d.rects['0']) ? '指標不在列 0 的框內' : '')
    await page.mouse.up(); await settleAfterInteraction(page)
    const a = await gState()
    const ok = d.lines.length === 1 && d.lines[0].row === 0 && d.lines[0].side === 'before' && a.ids['0'] === src
    return { instrument, ok, detail: `${lineText(d)};放下後列 0 = ${a.ids['0']}(被拖的是 ${src});播報「${a.live}」` }
  })
  await gRun('G2', '捲到 2000 拖起一列、自動往上捲到頂、指標停在列 0:落點線在列 0 前面、放下後被拖的列排到最前面', async () => {
    const s0 = await gFresh(2000); const vis = gVisible(s0)
    if (vis.length < 6) return { instrument: `捲到 2000 後完整看得到的列只有 ${vis.length} 列` }
    const srcIdx = vis[vis.length - 1]; const src = s0.ids[srcIdx]; const b = s0.body
    await gGrab(Number(srcIdx))
    // 自動捲動:指標停在捲動區頂邊內 6px(dnd-kit 預設 autoScroll 的感應帶),每 100ms 動 1px,直到連續兩次讀到 scrollTop 0(最多 15 秒)
    const top = () => page.evaluate(() => document.querySelector('[data-data-table-outer] [data-datatable-hscroll]').scrollTop)
    let prev = -1
    for (let k = 0; k < 150; k++) { await page.mouse.move(b.left + 300 + (k % 2), b.top + 6); await page.waitForTimeout(100); const now = await top(); if (now === 0 && prev === 0) break; prev = now } // 固定等待:拖曳時的指標節奏,等的是捲到頂
    for (let k = 0; k < 4; k++) { await page.mouse.move(b.left + 302 + (k % 2), b.top + 6 + (k % 2)); await gFrames(3) }
    await settleAfterInteraction(page)
    const ptr = { x: b.left + 303, y: b.top + 7 }
    const d = await gState()
    const instrument = gInstrument(d, d.scrollTop !== 0 ? `自動捲動沒捲到頂(scrollTop = ${d.scrollTop})` : !inBox(ptr, d.rects['0']) ? '指標不在列 0 的框內' : '')
    await page.mouse.up(); await settleAfterInteraction(page)
    const a = await gState()
    const ok = d.lines.length === 1 && d.lines[0].row === 0 && d.lines[0].side === 'before' && a.ids['0'] === src
    return { instrument, ok, detail: `${lineText(d)};放下後列 0 = ${a.ids['0']}(被拖的是原本列 ${srcIdx} 的 ${src});播報「${a.live}」` }
  })
  {
    // G3、G4 同一次載入(兩則都不該重排;各自拿拖曳前的順序比)
    await gFresh()
    await gRun('G3', '拖起列 2、指標移到表頭上放開:沒有落點、順序不變', async () => {
      const before = await gState(); const h = before.header
      if (!h) return { instrument: '找不到表頭列群組(.dtHeaderRowGroup)' }
      const p = await gGrab(2)
      const ptr = { x: before.body.left + 301, y: (h.top + h.bottom) / 2 }
      await gGlide(p, { x: ptr.x - 1, y: ptr.y - 1 }); await page.mouse.move(ptr.x, ptr.y); await settleAfterInteraction(page)
      const d = await gState()
      const instrument = gInstrument(d, !inBox(ptr, d.header) ? '指標不在表頭的框內' : '')
      await page.mouse.up(); await settleAfterInteraction(page)
      const o = await gSameOrder(before)
      return { instrument: instrument || (o.n < 10 ? `前後都掛上的列只有 ${o.n} 列` : ''), ok: d.lines.length === 0 && o.diff.length === 0, detail: `${lineText(d)};順序${o.diff.length ? `變了:${o.diff.slice(0, 3).join(';')}` : '不變'};播報「${o.live}」` }
    })
    await gRun('G4', '拖起列 2、指標移到表身底下 70px(表格外)放開:沒有落點、順序不變', async () => {
      const before = await gState()
      const p = await gGrab(2)
      const ptr = { x: before.body.left + 301, y: before.body.bottom + 71 }
      await gGlide(p, { x: ptr.x - 1, y: ptr.y - 1 }); await page.mouse.move(ptr.x, ptr.y)
      // 指標在捲動區下方,dnd-kit 會一路往下自動捲(畫面一直在變,等不到靜止):等 3 格讓這一下的落點判定與重畫生效就讀
      await gFrames(3)
      const d = await gState()
      const instrument = gInstrument(d, !(ptr.y >= d.outer.bottom) ? `指標不在表格外框之外(外框底 ${d.outer.bottom}、指標 ${ptr.y})` : '')
      await page.mouse.up(); await settleAfterInteraction(page)
      const o = await gSameOrder(before)
      return { instrument: instrument || (o.n < 10 ? `前後都掛上的列只有 ${o.n} 列` : ''), ok: d.lines.length === 0 && o.diff.length === 0, detail: `${lineText(d)}(拖曳中 scrollTop ${d.scrollTop});順序${o.diff.length ? `變了:${o.diff.slice(0, 3).join(';')}` : '不變'};播報「${o.live}」` }
    })
  }
  {
    // G5:拖起後不離開自己那一列就放開 —— 最頂三列 + 捲到 1000 的一列(同一次載入,各自拿拖曳前的順序比)
    await gFresh()
    for (const [scrollTop, pick] of [[0, () => '0'], [0, () => '1'], [0, () => '2'], [1000, (vis) => vis[3]]]) {
      await gRun('G5', `原位放開(scrollTop ${scrollTop}、${scrollTop ? '畫面上第 4 列' : `列 ${pick()}`}):沒有落點、順序不變`, async () => {
        await gScroll(scrollTop)
        const before = await gState(); const i = pick(gVisible(before))
        if (i == null) return { instrument: '找不到要拖的列' }
        const p = await gGrab(Number(i))
        await page.mouse.move(p.x + 2, p.y + 3); await page.mouse.move(p.x + 3, p.y + 4); await settleAfterInteraction(page)
        const ptr = { x: p.x + 3, y: p.y + 4 }
        const d = await gState()
        const instrument = gInstrument(d, !inBox(ptr, d.rects[i]) ? `指標不在自己那一列(列 ${i})的框內` : '')
        await page.mouse.up(); await settleAfterInteraction(page)
        const o = await gSameOrder(before)
        return { instrument: instrument || (o.n < 10 ? `前後都掛上的列只有 ${o.n} 列` : ''), ok: d.lines.length === 0 && o.diff.length === 0, detail: `列 ${i}:${lineText(d)};順序${o.diff.length ? `變了:${o.diff.slice(0, 3).join(';')}` : '不變'};播報「${o.live}」` }
      })
    }
  }
  await gRun('G6', '列 1 拖到列 4 下半:落點線在列 4 後面、放下後順序 = 列 1 排到列 4 後面', async () => {
    const s0 = await gFresh(); const want = ['0', '2', '3', '4', '1', '5'].map((i) => s0.ids[i]); const r4 = s0.rects['4']
    const p = await gGrab(1)
    const ptr = { x: r4.left + 300, y: r4.bottom - 4 }
    await gGlide(p, ptr, 6); await settleAfterInteraction(page)
    const d = await gState()
    const instrument = gInstrument(d, !inBox(ptr, d.rects['4']) ? '指標不在列 4 的框內' : '')
    await page.mouse.up(); await settleAfterInteraction(page)
    const a = await gState(); const got = ['0', '1', '2', '3', '4', '5'].map((i) => a.ids[i])
    const ok = d.lines.length === 1 && d.lines[0].row === 4 && d.lines[0].side === 'after' && got.join() === want.join()
    return { instrument, ok, detail: `${lineText(d)};放下後列 0–5 = ${got.join(' ')}(期望 ${want.join(' ')})` }
  })
  await gRun('G7', '拖起列 2、自動往下捲後停在表身中間:落點線所在的列 = 指標底下那一列,放下後落在它旁邊', async () => {
    const s0 = await gFresh(); const src = s0.ids['2']; const b = s0.body
    await gGrab(2)
    // 自動捲動:指標停在捲動區底邊內 6px,每 100ms 動 1px,共 2.5 秒(之後的儀器條件確認真的捲過)
    for (let k = 0; k < 25; k++) { await page.mouse.move(b.left + 300 + (k % 2), b.bottom - 6); await page.waitForTimeout(100) } // 固定等待:拖曳時的指標節奏(自動捲動要靠指標一直在動)
    const ptr = { x: b.left + 301, y: (b.top + b.bottom) / 2 + 10 }
    await page.mouse.move(ptr.x - 1, ptr.y - 1); await page.mouse.move(ptr.x, ptr.y); await settleAfterInteraction(page)
    const d = await gState()
    const under = Object.entries(d.rects).filter(([, r]) => inBox(ptr, r)).map(([i]) => i)
    const instrument = gInstrument(d, !(d.scrollTop > 0) ? '沒有自動捲動(scrollTop 0)' : under.length !== 1 ? `指標底下有 ${under.length} 列(要恰好一列)` : '')
    await page.mouse.up(); await settleAfterInteraction(page)
    const a = await gState()
    const target = under.length === 1 ? d.ids[under[0]] : null
    const side = d.lines[0]?.side
    const gap = Number(idxOf(a.ids, src)) - Number(idxOf(a.ids, target))
    const ok = d.lines.length === 1 && d.lines[0].id === target && gap === (side === 'after' ? 1 : -1)
    // 失敗時一併印出判讀要用的幾個數(2026-12-17:整合分支上偶發一次「指標在列 69、落點線在列 70 後面」,同一份建置重跑 13 次重現不了,
    // 當時的輸出不夠判斷是落點過期還是指標落在兩列交界):捲動位置、指標 y、指標底下那一列與落點線那一列的上下緣、掛上的範圍。
    const rectText = (i) => (d.rects[i] ? `列 ${i} 上緣 ${Math.round(d.rects[i].top * 100) / 100} 下緣 ${Math.round(d.rects[i].bottom * 100) / 100}` : `列 ${i} 沒掛上`)
    const diag = ok ? '' : `;scrollTop ${d.scrollTop}、指標 y ${Math.round(ptr.y * 100) / 100}、${under.map(rectText).join('、')}${d.lines[0] && String(d.lines[0].row) !== under[0] ? `、${rectText(String(d.lines[0].row))}` : ''}、掛上 ${Math.min(...Object.keys(d.ids).map(Number))}–${Math.max(...Object.keys(d.ids).map(Number))}`
    return { instrument, ok, detail: `指標底下 = 列 ${under[0]}(${target});${lineText(d)};放下後 ${src} 在列 ${idxOf(a.ids, src)}、${target} 在列 ${idxOf(a.ids, target)}${diag}` }
  })
  // 穩定重現 G7 的列界情形，不依賴自動捲動剛好停在特定像素。原本的自動捲動案例仍獨立量。
  for (const offset of [-0.5, 0]) {
    await gRun('G7', `列界 ${offset}px:指標所在的列決定落點線和放下後的位置(含上緣、不含下緣)`, async () => {
      const initial = await gFresh(640)
      const visible = gVisible(initial)
      if (visible.length < 8) return { instrument: '可見列不足' }
      const source = visible[1]
      const boundary = visible[6]
      const src = initial.ids[source]
      const ptr = { x: initial.body.left + 301, y: initial.rects[boundary].top + offset }
      await gGrab(source)
      await page.mouse.move(ptr.x - 1, ptr.y - 1)
      await page.mouse.move(ptr.x, ptr.y)
      const before = await settleAfterInteraction(page)
      const d = await gState()
      const under = Object.keys(d.rects).filter((i) => inBox(ptr, d.rects[i]))
      const expected = offset < 0 ? visible[5] : boundary
      const instrument = gInstrument(d, !before.ok || d.scrollTop !== initial.scrollTop ? '指標定位後捲動區不穩定'
        : under.length !== 1 || under[0] !== expected || ptr.y !== d.rects[boundary]?.top + offset ? '沒有量到指定列界' : '')
      await page.mouse.up()
      const after = await settleAfterInteraction(page)
      const a = await gState()
      const target = initial.ids[expected]
      const gap = Number(idxOf(a.ids, src)) - Number(idxOf(a.ids, target))
      const ok = d.lines.length === 1 && d.lines[0].id === target && gap === (d.lines[0].side === 'after' ? 1 : -1)
      return { instrument: instrument || (!after.ok ? '放下後不穩定' : ''), ok, detail: `指標在列 ${expected};${lineText(d)};放下後差 ${gap} 列` }
    })
  }
  {
    // 指標路徑先尊重遮擋。僅在同時命中兩列時用兩列自己的實際外框解歧，不讀 dnd-kit 的舊矩形。
    const src = readFileSync(join(ROOT, 'packages/design-system/src/components/DataTable/data-table.tsx'), 'utf8')
    const pointerPath = (t) => {
      const s = t.indexOf('const rowDropCollisionDetection: CollisionDetection = React.useCallback(')
      const e = s >= 0 ? t.indexOf('}, [parentMap])', s) : -1
      if (s < 0 || e < 0) return ''
      const code = dropBlank(maskComments(t, { kind: 'tsx' }).slice(s, e))
      const k = code.indexOf('if (!cursor) {'); const close = k >= 0 ? code.indexOf('\n    }\n', k) : -1
      return close > k ? code.slice(close) : ''
    }
    const holds = (t) => {
      const p = pointerPath(t)
      const start = p.indexOf('const hits = table.ownerDocument.elementsFromPoint(cursor.x, cursor.y)')
      const top = p.indexOf('const topmost = hits.find((el) => !isGhost(el))')
      const own = p.indexOf('let row = ownRow(topmost)')
      const reject = p.indexOf('if (!row) return []', own)
      const other = p.indexOf('const other = ownRow(el)')
      const distinct = p.indexOf('if (other.dataset.sortableRowId === row.dataset.sortableRowId) continue')
      const firstBox = p.indexOf('const first = row.getBoundingClientRect()')
      const secondBox = p.indexOf('const second = other.getBoundingClientRect()')
      // 只有兩個都來自當下命中清單、分屬不同列的實際節點可以量。仍禁止掃全表或讀舊矩形。
      return start >= 0 && top > start && own > top && reject > own && other > reject && distinct > other && firstBox > distinct && secondBox > firstBox
        && p.includes('if (!topmost) return []') && p.includes("const ownRow = (el: Element) => ownClosest(table, el, '[data-sortable-row-id]')") && p.includes('if (!other) break')
        && p.includes('const el = hits[i]') && p.includes('if (row.contains(el) || el.contains(row) || isGhost(el)) continue')
        && p.includes('cursor.y >= first.top && cursor.y < first.bottom') && p.includes('cursor.y >= second.top && cursor.y < second.bottom')
        && !/pointerWithin\(|rectIntersection\(|rect\.current|querySelectorAll\(/.test(p)
        && (p.match(/getBoundingClientRect\(/g) ?? []).length === 2 && /ref=\{dragGhostRef\}/.test(t)
    }
    record('G', '原始碼|rowDropCollisionDetection 先查 elementsFromPoint(略過拖影)，只在兩列交界比對當下列框，不讀 dnd-kit 矩形;拖影節點接上 dragGhostRef', holds(src))
    const ANCHOR = '    if (!table) return []\n'
    for (const [name, broken] of [
      ['加回原位判定(指標 y 在 active.rect.current.initial 範圍內 = 原位)', src.replace(ANCHOR, `${ANCHOR}    const activeRect = args.active?.rect.current.initial\n    if (activeRect && cursor.y >= activeRect.top && cursor.y <= activeRect.bottom) return []\n`)],
      ['加回 pointerWithin 優先', src.replace(ANCHOR, `${ANCHOR}    const hit = pointerWithin({ ...args, droppableContainers: args.droppableContainers.filter((c) => String(c.id) !== activeId) })\n    if (hit.length > 0) return hit\n`)],
      ['讓指標恰在下緣時仍選到上一列', src.replace('cursor.y < first.bottom', 'cursor.y <= first.bottom')],
      ['穿過外層遮擋', src.replace('const topmost = hits.find((el) => !isGhost(el))', 'const topmost = hits.find((el) => table.contains(el))')],
      ['改回只比列的外框、不看遮擋', src.replace('table.ownerDocument.elementsFromPoint(cursor.x, cursor.y)', 'Array.from(table.querySelectorAll<HTMLElement>(\'[role="row"][data-sortable-row-id]\')).find((el) => { const r = el.getBoundingClientRect(); return cursor.y >= r.top && cursor.y <= r.bottom && cursor.x >= r.left && cursor.x <= r.right })')],
    ]) record('G', `原始碼對照組|${name}後規則式必須不成立`, broken !== src && !holds(broken), broken === src ? '改壞的替換沒有命中(對照組空轉)' : '')
    // 2026-12-04(BL-084):釘選區(mirror)的列不向 dnd-kit 註冊任何節點。同 id 的 droppable 註冊兩份 → 後掛的釘選區那份蓋掉 center,
    // dnd-kit 拿它的可捲動祖先(釘選面板 overflow hidden)決定自動捲動誰 → 拖到頂邊不往上捲。瀏覽器面由 G2 量(列拖曳重排 story
    // 有 DS 自動補的 ⋯ 欄 = 右側釘選區;修前 build 實跑 G2「自動捲動沒捲到頂(scrollTop = 2028)」);這裡守原始碼,對照組 = 加回 useDroppable。
    const mirrorBody = (t) => { const s = t.indexOf('function MirrorRowProvider('); const e = s >= 0 ? t.indexOf('\n}\n', s) : -1; return s >= 0 && e > s ? t.slice(s, e) : '' }
    const mirrorHolds = (t) => { const b = mirrorBody(maskComments(t, { kind: 'tsx' })); return b.length > 0 && !/\buse(Droppable|Draggable|Sortable)\(/.test(b) }
    record('G', '原始碼|MirrorRowProvider(釘選區的列)不掛 useDroppable / useDraggable / useSortable', mirrorHolds(src), mirrorBody(src) ? '' : '找不到 MirrorRowProvider(儀器失效)')
    const MIRROR_ANCHOR = '  const ctxValue: SortableRowCtxValue = React.useMemo(() => ({\n    setNodeRef: mirrorRowNodeRef,'
    const mirrorBroken = src.replace(MIRROR_ANCHOR, `  const droppable = useDroppable({ id: 'x', data: { type: 'row' } })\n${MIRROR_ANCHOR.replace('mirrorRowNodeRef', 'droppable.setNodeRef')}`)
    record('G', '原始碼對照組|MirrorRowProvider 加回 useDroppable 後規則式必須不成立', mirrorBroken !== src && !mirrorHolds(mirrorBroken), mirrorBroken === src ? '改壞的替換沒有命中(對照組空轉)' : '')
  }
  console.log('\n--- G1–G7 列拖曳的落點 ---')
  console.log([...passes, ...failures].filter((l) => / G\d? \| /.test(l)).join('\n'))
}
/* ── T0–T10:樹狀搬移、點得到的替代路徑與把手只在滑過時出現(2026-12-04,0.1.0-beta.160,BL-084 + BL-029;T10 2026-12-05 改寫)──────────────────────────────────────
 * 要保證的性質(data-table.spec.md Row drag「樹狀搬移」「點得到的替代路徑」):
 *   T0 DS 範例開了列拖曳又有自己的 ⋯(rowActions)→ 那個 ⋯ 裡有 DataTableRowMoveItems(沒有 = 沒有替代路徑)
 *   TP 位置分段 / 子孫 / 原位 / 「上層 + 第幾個」換算的純函式判定表(./lib/row-move.ts;拖曳與選單共用的那一份,被測的就是產品呼叫的那支)
 *   T1 子列把手只看 enableSubRowDrag(開了 → 子任務滑過有把手;沒開的表 → 最上層有、子任務沒有)
 *   T2 指標在目標列中段 = 放進去(整列落點底色、沒有落點線;放下後成為它的最後一個子列、縮排同它的子列);上緣 = 之前(對照組)
 *   T3 判斷回呼不允許的位置沒有落點、放下不搬;同一個手勢在沒有產品規則的量測頁上有落點(對照組:擋下它的是判斷回呼)
 *   T4 不能放進自己的子孫(DS 自己擋;量測頁沒有判斷回呼);非子孫照常放進去(對照組)
 *   T5 只用選單「移到…」把子任務移到另一個任務底下;同一流程按「取消」不動(對照組)
 *   T6 「上層」下拉只列判斷回呼允許放在它底下任一位置(含放進去)的列、排除自己與子孫(兩張表、兩個來源,整串逐項比)
 *   T7 「上移 / 下移」:在最前 / 最後那一項停用、帶原因,另一項真的換位置並播報;DS 自動補的 ⋯ 只出現在能搬的列
 *   T8 「移到…」(模態對話框)開著、列又收到一次滑進時,那一列的把手收起(data-table.spec.md「層級與並存」:被浮層擋住的樹 = inert 或 aria-hidden);
 *      關掉對話框後同一顆把手畫回來(對照組)
 *   T9 樹狀搬移在虛擬捲動 + 左右釘選欄的表上(bl084 核對 M3;下游要件「虛擬捲動與左右釘選欄」):捲到中段把子任務放進另一個任務;
 *      指標停在左側 / 右側釘選欄那一格放開 = 同一列(各一條)。兩面對照在 test-data-table-invariants.mjs ㉘ (i)(j)
 *   T10 鍵盤焦點不帶出把手、只有滑過才出現(2026-12-05 定案 = 回到原本版本,依 user 授權;撤回 12-04 BL-029 part miss158-14 的「聚焦也出現」):指標在表外 Tab 進列 → 不出現;
 *      同一列滑過 → 出現(對照組);指標離開、焦點仍在列裡 → 收起。弄壞的那一面在 ㉘ (k)
 *   T11–T14(2026-12-06 BL-257;下游 workspace 160 預檢「BL-084 缺 (a)–(d)」;量測頁「任務與子任務 × 搬移:產品規則」):
 *   T11 getRowCanDrag 回 false 的列(已完成;2026-12-08 BL-316 起):把手滑過照樣出現、停用、拖不起來,讀屏名與 Tooltip 念原因
 *       (產品給的 getRowDragDisabledReason;量測頁 &args=lockReason:default 不傳 → 表格預設);DS 自動補的 ⋯ 照畫、
 *       上移 / 下移 / 移到… 全部停用帶同一句;其餘列照常(對照組);被鎖的列照樣是別的列的落點。弄壞的那一面在 ㉘ (l)
 *   T12 寫回回呼的結果:Promise 解成 true → 結果出來的那一刻才念「已移動」(念的時候順序已換);解成 false → 順序不變、念「未變更順序」、
 *       從頭到尾沒念過「已移動」(選單與指標拖曳兩條路各一條)。修前(回傳值不看、當下就念)的那一面在 ㉘ (m)
 *       2026-12-11 BL-296 補三條(量測頁 rowWrite 參數):同步回 false(選單)、Promise 被拒絕(指標拖曳)→ 同上;
 *       結果晚到、下一趟已開始(選單下移等 1.5 秒,其間拖起另一列)→ 不念第一筆的「已移動」(對照組 = 寫回成功那條:沒有下一趟照念)。
 *       一趟一趟的代號(lib/row-move.ts createRowWriteTrips)的序列另在 TP 判定表(晚到 / 卸載 / 卸載再掛回;兩個修前樣子的對照組)
 *   T13 指標放開在這張表、判斷回呼擋下的列上 → onRowDropRejected(來源, 那一列)一次(產品提示出現、指名那一列);
 *       放開在表格外、原位、按 Esc 取消 → 不呼叫(三個對照組)。弄壞兩面(不呼叫 / 亂呼叫)在 ㉘ (n)(o)
 *   T14 getRowName:提起的播報與「移到…」的「上層」下拉念產品給的名字(工作項目編號);沒傳的表念標題欄(對照組)。弄壞的那一面在 ㉘ (p)
 *   T15 rowMoveActions(BL-257 (e);同 TreeView moveActions):量測頁的 moveMenu 參數(網址 &args=moveMenu:<名>)切換 ——
 *       預設 ⋯ 依序上移 / 下移 / 移到…(對照組);['move-to'] 只剩移到…、把手照舊;['move-to', 'up', 'down'] 照陣列順序;
 *       [] 每一列都沒有 DS 補的 ⋯、把手照舊。頁面 data-move-menu 回報拿到的參數,拿錯 = 儀器失效。弄壞的那一面在 ㉘ (q)(r)
 *       2026-12-11 BL-296:非樹狀模式(量測頁 reorderOnly,只傳 onRowReorder)× ['move-to'] → 「移到…」略過、一項不剩 → 沒有 ⋯、把手照舊;
 *       對照組 = 同一模式不傳 rowMoveActions → ⋯ 是上移、下移。弄壞的那一面在 ㉘ (s)
 * story:展示「任務與子任務 × 搬移」(兩層規則)/ test-only「任務與子任務 × 搬移:不限層級(量測頁)」「…:虛擬捲動 + 釘選欄(量測頁)」「…:產品規則(量測頁)」/ 既有「巢狀列 × 拖曳重排」(沒開 enableSubRowDrag)。
 * 順序一律讀 data-sortable-row-id;層級讀標題字的左緣(縮排 = 使用者看得到的層級)。等元素一律 waitForSelector / settleAfterInteraction,不用固定睡眠。 */
{
  // ── T0:靜態 —— DS 範例的 <DataTable> 開了 enableRowDrag 又傳 rowActions,rowActions 裡必有 DataTableRowMoveItems ──
  const storyFiles = []
  const walkStories = (dir) => {
    for (const name of readdirSync(dir)) {
      const p = join(dir, name)
      if (statSync(p).isDirectory()) { if (name !== 'node_modules') walkStories(p) } else if (name.endsWith('.stories.tsx')) storyFiles.push(p)
    }
  }
  walkStories(join(ROOT, 'packages/design-system/src'))
  // 每一個(行首的)<DataTable 開標籤:從標籤名往後掃到大括號外的第一個 `>`(略過字串與註解)= 它的參數;
  // 掃到檔尾都沒收尾 = 儀器失效,點名 檔:行
  const t0TagEnd = (text, from) => {
    let depth = 0; let q = null
    for (let k = from; k < text.length; k++) {
      const ch = text[k]
      if (q) { if (ch === '\\') k++; else if (ch === q) q = null; continue }
      if (ch === '/' && text[k + 1] === '/') { const nl = text.indexOf('\n', k); if (nl < 0) return -1; k = nl; continue }
      if (ch === '/' && text[k + 1] === '*') { const e = text.indexOf('*/', k + 2); if (e < 0) return -1; k = e + 1; continue }
      if (ch === '"' || ch === "'" || ch === '`') q = ch
      else if (ch === '{') depth++
      else if (ch === '}') depth--
      else if (ch === '>' && depth === 0) return k
    }
    return -1
  }
  const t0Scan = (text) => {
    const hits = []; const lost = []
    for (const m of text.matchAll(/^[ \t]*<DataTable(?=[\s/>])/gm)) {
      const line = text.slice(0, m.index).split('\n').length
      const end = t0TagEnd(text, m.index + m[0].length)
      if (end < 0) { lost.push(line); continue }
      const props = text.slice(m.index, end + 1)
      // rowActions 是行內函式 → 那段裡要有;是別處定義的函式名 → 同一個檔裡要有(粗判,範例檔一律這兩種寫法)
      if (/\benableRowDrag\b(?!\s*=\s*\{false\})/.test(props) && /\browActions=\{/.test(props)) hits.push({ line, ok: /<DataTableRowMoveItems\s*\/>/.test(props) || (!/\browActions=\{\(/.test(props) && /<DataTableRowMoveItems\s*\/>/.test(text)) })
    }
    return { hits, lost }
  }
  // 儀器對照:收尾掃描認得單行、多行、參數裡有箭頭函式 / 字串 / 註解的開標籤(三格各自算出正確的參數段)
  for (const [what, src, want] of [
    ['單行自閉合', '  <DataTable data={rows} enableRowDrag rowActions={(r) => <X a="b>c" />} />\n', 1],
    ['多行、參數裡有註解與箭頭', '    <DataTable\n      // 這裡的 > 不是收尾\n      enableRowDrag\n      rowActions={(row) => (row.ok ? <A /> : null)}\n    />\n', 1],
    ['沒開列拖曳', '<DataTable\n  rowActions={(r) => <A />}\n/>\n', 0],
  ]) {
    const r = t0Scan(src)
    record('T0', `儀器|收尾掃描:${what}`, r.lost.length === 0 && r.hits.length === want, `掃到 ${r.hits.length} 張、找不到收尾 ${r.lost.length} 處(應為 ${want} 張、0 處)`)
  }
  const t0 = storyFiles.map((f) => ({ f: f.slice(ROOT.length + 1), ...t0Scan(readFileSync(f, 'utf8')) }))
  const t0Hits = t0.flatMap((x) => x.hits.map((h) => ({ ...h, f: x.f })))
  const t0Lost = t0.flatMap((x) => x.lost.map((l) => `${x.f}:${l}`))
  record('T0', `範例裡開了列拖曳又有自己的 ⋯ 的表(${t0Hits.length} 張)都在 ⋯ 裡放了 DataTableRowMoveItems`,
    t0Hits.length > 0 && t0Lost.length === 0 && t0Hits.every((h) => h.ok),
    t0Hits.length === 0 ? '一張都沒掃到(儀器失效)' : t0Lost.length ? `找不到 <DataTable 的收尾(儀器失效):${t0Lost.join('、')}` : t0Hits.filter((h) => !h.ok).map((h) => `${h.f}:${h.line} 沒放`).join('、'))
  {
    // 對照組:把展示檔裡的 <DataTableRowMoveItems /> 拿掉,同一支掃描必須指名那一張表
    const f = join(ROOT, 'packages/design-system/src/components/DataTable/data-table.stories.tsx')
    const src = readFileSync(f, 'utf8'); const broken = src.replace(/\s*<DataTableRowMoveItems \/>/g, '')
    const r = t0Scan(broken)
    record('T0', '對照組|展示檔拿掉 DataTableRowMoveItems 後掃描必須指名沒放的表', broken !== src && r.hits.some((h) => !h.ok), broken === src ? '改壞的替換沒有命中(對照組空轉)' : '')
  }

  // ── TP:純函式判定表(A(A1, A2)、B(B1)、C)──
  const parentOf = new Map([['A', ''], ['A1', 'A'], ['A2', 'A'], ['B', ''], ['B1', 'B'], ['C', '']])
  const tree = rowMove.buildRowTree(['A', 'A1', 'A2', 'B', 'B1', 'C'], parentOf)
  const J = (v) => JSON.stringify(v)
  // 判定表吃一份「模組」:正式跑產品那一份(rowMove);對照組換掉其中一支函式,同一張表必須在指名的那一格紅
  const tpTable = (m) => [
    ['A2 在 A 的子樹裡', m.isRowInSubtree(tree, 'A2', 'A'), true],
    ['A 自己算在 A 的子樹裡', m.isRowInSubtree(tree, 'A', 'A'), true],
    ['B 不在 A 的子樹裡', m.isRowInSubtree(tree, 'B', 'A'), false],
    ['A 不能放到自己的子列 A1(循環)', m.isRowMoveStructurallyValid(tree, 'A', 'A1'), false],
    ['A1 可以放到 A(子列到上層)', m.isRowMoveStructurallyValid(tree, 'A1', 'A'), true],
    ['A1 放進 B = B 底下第 2 個', J(m.rowMoveLanding(tree, 'A1', 'B', 'inside')), J({ parentId: 'B', index: 1 })],
    ['C 放在 A 之前 = 最上層第 1 個', J(m.rowMoveLanding(tree, 'C', 'A', 'before')), J({ parentId: '', index: 0 })],
    ['A1 放在 A2 之前 = 原位', m.isRowMoveNoop(tree, 'A1', 'A2', 'before'), true],
    ['A2 放進 A = 原位(本來就是最後一個子列)', m.isRowMoveNoop(tree, 'A2', 'A', 'inside'), true],
    ['A1 放進 A ≠ 原位(會排到最後)', m.isRowMoveNoop(tree, 'A1', 'A', 'inside'), false],
    ['「移到…」B 底下最後 = 放進 B', J(m.rowMoveSlot(tree, 'A1', 'B', 1)), J({ targetId: 'B', position: 'inside' })],
    ['「移到…」最上層第 1 個 = A 之前', J(m.rowMoveSlot(tree, 'A1', '', 0)), J({ targetId: 'A', position: 'before' })],
    ['「移到…」最上層最後 = C 之後', J(m.rowMoveSlot(tree, 'A1', '', 3)), J({ targetId: 'C', position: 'after' })],
    ['「移到…」超出範圍 = 沒有', m.rowMoveSlot(tree, 'A1', '', 4), null],
    ['A1 上移 = 沒有(已在最前)', m.rowSiblingStep(tree, 'A1', 'up'), null],
    ['A1 下移 = A2 之後', J(m.rowSiblingStep(tree, 'A1', 'down')), J({ targetId: 'A2', position: 'after' })],
    ['能放進去:上 10% = 之前', m.rowDropZone(0.1, true, false), 'before'],
    ['能放進去:中段 = 放進去', m.rowDropZone(0.5, true, false), 'inside'],
    ['能放進去:下 10% = 之後', m.rowDropZone(0.9, true, false), 'after'],
    ['能放進去、展開有子列:下 10% = 放進去', m.rowDropZone(0.9, true, true), 'inside'],
    ['不能放進去:下半 = 之後', m.rowDropZone(0.6, false, false), 'after'],
    ['不能放進去、展開有子列:下半 = 沒有', m.rowDropZone(0.6, false, true), null],
    ['不能放進去:上半 = 之前', m.rowDropZone(0.4, false, true), 'before'],
    ['量不到比例 = 沒有', m.rowDropZone(Number.NaN, true, false), null],
    // 寫回結果晚到時只念最新一趟(BL-296;createRowWriteTrips):量序列,不是靜態幾格 —— 選單搬移(第 1 趟)→ 結果還沒出來就拖起另一列(第 2 趟)
    // → 第 1 趟的結果晚到;再量拖曳放開時的寫回(屬於拖曳開始那一趟)、表格卸載、StrictMode 卸載再掛回
    ...((s) => [
      ['寫回第 1 趟的結果馬上出來 = 念', s.firstNow, true],
      ['第 1 趟的結果晚到、第 2 趟已開始 = 不念', s.firstLate, false],
      ['第 2 趟(拖曳開始開的號,放開時寫回)的結果 = 念', s.secondNow, true],
      ['表格卸載後才出來的結果 = 不念', s.afterUnmount, false],
      ['卸載再掛回(StrictMode)後的結果 = 念', s.afterRemount, true],
    ])((() => {
      const trips = m.createRowWriteTrips()
      const first = trips.begin()
      const firstNow = trips.isCurrent(first)
      trips.begin()
      const second = trips.current()
      const firstLate = trips.isCurrent(first)
      const secondNow = trips.isCurrent(second)
      trips.setMounted(false)
      const afterUnmount = trips.isCurrent(second)
      trips.setMounted(true)
      return { firstNow, firstLate, secondNow, afterUnmount, afterRemount: trips.isCurrent(second) }
    })()),
  ]
  for (const [label, got, want] of tpTable(rowMove)) record('TP', `判定表|${label}`, got === want, `得到 ${got},應為 ${want}`)
  // 對照組(弄壞會紅且指名):各換掉一支產品函式,判定表必須正好在那一格紅(其他格照綠 = 表格認得出是哪一件事壞了)
  for (const [what, broken, expectRed] of [
    ['拿掉子孫防護(isRowMoveStructurallyValid 只擋自己)', { isRowMoveStructurallyValid: (t, s, g) => s !== g }, ['A 不能放到自己的子列 A1(循環)']],
    ['拿掉「放進去」區(rowDropZone 一律當成不能放進去)', { rowDropZone: (r, _inside, expanded) => rowMove.rowDropZone(r, false, expanded) },['能放進去:中段 = 放進去', '能放進去、展開有子列:下 10% = 放進去']],
    ['原位判斷一律「不是原位」(isRowMoveNoop 回 false)', { isRowMoveNoop: () => false }, ['A1 放在 A2 之前 = 原位', 'A2 放進 A = 原位(本來就是最後一個子列)']],
    // BL-296 修前的樣子:不看是哪一趟(結果出來就念)/ 不看表格還在不在
    ['寫回結果不看是哪一趟(只看表格在不在)', { createRowWriteTrips: () => { const t = rowMove.createRowWriteTrips(); let on = true; return { ...t, isCurrent: () => on, setMounted: (v) => { on = v } } } }, ['第 1 趟的結果晚到、第 2 趟已開始 = 不念']],
    ['寫回結果不看表格還在不在', { createRowWriteTrips: () => { const t = rowMove.createRowWriteTrips(); return { ...t, isCurrent: (n) => n === t.current() } } }, ['表格卸載後才出來的結果 = 不念']],
  ]) {
    const red = tpTable({ ...rowMove, ...broken }).filter(([, got, want]) => got !== want).map(([l]) => l)
    record('TP', `對照組|${what} → 判定表正好紅在 ${expectRed.join('、')}`, J(red) === J(expectRed), `實際紅:${red.join('、') || '沒有'}`)
  }

  // ── 瀏覽器 ──
  // 每一趟網址帶自己的標記 bl084=<趟名>(Storybook 不讀這個參數):test-data-table-invariants.mjs ㉘ 依它只弄壞指定的那一趟,
  // 其他趟(含同一則範例的對照組)不受影響 —— 同 I15 的 dtswitch=1
  const tUrl = (s, tag) => `${BASE}/iframe.html?id=${encodeURIComponent(`design-system-components-datatable-展示--${s}`)}&viewMode=story&bl084=${tag}`
  const T_READY = '[data-data-table-outer] [data-datatable-panel="center"] [role="row"][data-row-index="1"]'
  const tLoad = (s, tag) => loadStory(tUrl(s, tag), T_READY)
  // 中間區每一列(照列號):id、框、落點線(lib/drag-visual.ts dropIndicatorRow)、放進去的底色(dropIndicatorInside = bg-drop-target)、標題字左緣
  const tState = () => page.evaluate(() => {
    // 照 AG 37 的 lane 結構(2026-12-14):中間 lane 每列一個,中間區的列要從整張表找
    const c = document.querySelector('[data-data-table-outer]')
    if (!c?.querySelector('[data-datatable-panel="center"]')) return null
    const rows = [...c.querySelectorAll('[data-datatable-panel="center"] [role="row"][data-row-index]')].sort((a, b) => Number(a.dataset.rowIndex) - Number(b.dataset.rowIndex)).map((r) => {
      const b = r.getBoundingClientRect()
      const lines = [...r.children].filter((el) => el.getAttribute('aria-hidden') != null && el.classList.contains('bg-primary') && el.classList.contains('h-0.5')).map((el) => (el.classList.contains('top-0') ? 'before' : 'after'))
      let textLeft = null
      const w = document.createTreeWalker(r, NodeFilter.SHOW_TEXT)
      for (let n = w.nextNode(); n; n = w.nextNode()) {
        if (!n.textContent.trim()) continue
        const rg = document.createRange(); rg.selectNodeContents(n); const tb = rg.getBoundingClientRect()
        if (tb.width > 1) { textLeft = Math.round(tb.left * 100) / 100; break }
      }
      return { idx: Number(r.dataset.rowIndex), id: r.dataset.sortableRowId, top: b.top, bottom: b.bottom, left: b.left, lines, inside: r.classList.contains('bg-drop-target'), textLeft }
    })
    return {
      rows,
      ghost: [...document.querySelectorAll('[aria-hidden="true"]')].some((el) => el.querySelector(':scope > [role="row"]') && !el.closest('[data-data-table-outer]')),
      live: [...document.querySelectorAll('[aria-live]')].map((e) => e.textContent.trim()).filter(Boolean).join(' / ').slice(0, 160),
    }
  })
  const tRow = (s, id) => s.rows.find((r) => r.id === id)
  const tIds = (s) => s.rows.map((r) => r.id).join(' ')
  const tMarks = (s) => s.rows.flatMap((r) => [...r.lines.map((l) => `${r.id}:${l}`), ...(r.inside ? [`${r.id}:inside`] : [])])
  const tHover = async (r) => { await page.mouse.move(r.left + 200, (r.top + r.bottom) / 2); await page.mouse.move(r.left + 210, (r.top + r.bottom) / 2 + 1) }
  // 拖起某一列:滑到那一列 → 等它的把手出現 → 按住、拖過啟動距離 → 等拖影出現;回傳指標位置
  const tGrab = async (id) => {
    const r = tRow(await tState(), id)
    if (!r) throw new Error(`列 ${id} 沒掛上`)
    const c = await grabRow(r.idx, { x: r.left + 210, y: (r.top + r.bottom) / 2 })
    return { x: c.x + 12, y: c.y + 12 }
  }
  // 拖到目標列的某個高度比例(0 = 列頂、1 = 列底),等落點判定與重畫穩定後讀狀態;放開、等穩定後再讀一次
  const tDragTo = async (sourceId, targetId, ratio) => {
    const p = await tGrab(sourceId)
    const t = tRow(await tState(), targetId)
    if (!t) throw new Error(`列 ${targetId} 沒掛上`)
    const ptr = { x: t.left + 300, y: t.top + (t.bottom - t.top) * ratio }
    for (let k = 1; k <= 8; k++) await page.mouse.move(p.x + (ptr.x - 1 - p.x) * k / 8, p.y + (ptr.y - 1 - p.y) * k / 8)
    await page.mouse.move(ptr.x, ptr.y); await settleAfterInteraction(page)
    const during = await tState()
    await page.mouse.up(); await settleAfterInteraction(page)
    const after = await tState()
    const tb = tRow(during, targetId)
    const instrument = !during.ghost ? '拖曳中沒有拖影(拖不起來)' : !tb || ptr.y < tb.top || ptr.y >= tb.bottom ? `指標不在 ${targetId} 的框內` : ''
    return { during, after, instrument }
  }
  const tRun = async (inv, label, fn) => {
    let r
    try { r = await fn() } catch (e) { r = { instrument: String(e?.message ?? e).slice(0, 160) } } finally { await page.mouse.up().catch(() => null) }
    record(inv, label, !r.instrument && r.ok, r.instrument ? `儀器失效:${r.instrument}` : r.detail)
  }
  const near = (a, b) => a != null && b != null && Math.abs(a - b) < 0.5

  // T1
  await tRun('T1', '開了子列把手(任務與子任務 × 搬移):子任務「串接新版金流 API」滑過有把手', async () => {
    await tLoad('subtask-move', 'T1on')
    const r = tRow(await tState(), 'SHOP-103')
    if (!r) return { instrument: '找不到子任務 SHOP-103' }
    await tHover(r)
    const h = await page.waitForSelector(`[data-hover-row-index="${r.idx}"]`, { state: 'visible', timeout: 5000 }).catch(() => null)
    return { ok: !!h, detail: '滑過子任務 5 秒內沒有把手' }
  })
  // 與上一條互為對照:開關兩面各一條(這一條的儀器對照 = 同一張表最上層滑過量得到把手)
  await tRun('T1', '沒開子列把手(巢狀列 × 拖曳重排):子任務滑過沒有把手(最上層有)', async () => {
    await tLoad('nested-rows-with-drag', 'T1off')
    const s = await tState(); const top = tRow(s, 'task-1'); const sub = tRow(s, 'task-1-1')
    if (!top || !sub) return { instrument: '找不到 task-1 / task-1-1' }
    await tHover(top)
    const h = await page.waitForSelector(`[data-hover-row-index="${top.idx}"]`, { state: 'visible', timeout: 5000 }).catch(() => null)
    if (!h) return { instrument: '最上層那一列滑過也沒有把手(量不到把手)' }
    await tHover(sub); await settleAfterInteraction(page)
    const n = await page.evaluate((i) => document.querySelectorAll(`[data-hover-row-index="${i}"]`).length, sub.idx)
    return { ok: n === 0, detail: `子任務滑過後有 ${n} 顆它的把手` }
  })

  // T2
  await tRun('T2', '「串接新版金流 API」拖到「會員登入改用單一登入」(收合、有子任務)中段:整列落點底色、沒有落點線;放下後是它的最後一個子任務、縮排同它的子任務', async () => {
    await tLoad('subtask-move', 'T2in')
    const { during, after, instrument } = await tDragTo('SHOP-103', 'SHOP-110', 0.5)
    const ids = after.rows.map((r) => r.id)
    const placed = ids.indexOf('SHOP-103') === ids.indexOf('SHOP-112') + 1 && ids.indexOf('SHOP-112') > 0 && near(tRow(after, 'SHOP-103')?.textLeft, tRow(after, 'SHOP-111')?.textLeft)
    return { instrument, ok: tMarks(during).join() === 'SHOP-110:inside' && placed && /『會員登入改用單一登入』底下/.test(after.live),
      detail: `拖曳中 ${tMarks(during).join('、') || '沒有落點'};放下後 ${tIds(after)};字左緣 SHOP-103 ${tRow(after, 'SHOP-103')?.textLeft} / SHOP-111 ${tRow(after, 'SHOP-111')?.textLeft};播報「${after.live}」` }
  })
  await tRun('T2', '對照組|同一列拖到「會員登入改用單一登入」上緣:落點線在它前面、沒有底色;放下後排在它前面、縮排同最上層', async () => {
    await tLoad('subtask-move', 'T2before')
    const { during, after, instrument } = await tDragTo('SHOP-103', 'SHOP-110', 0.12)
    const ids = after.rows.map((r) => r.id)
    const placed = ids.indexOf('SHOP-110') === ids.indexOf('SHOP-103') + 1 && near(tRow(after, 'SHOP-103')?.textLeft, tRow(after, 'SHOP-110')?.textLeft)
    return { instrument, ok: tMarks(during).join() === 'SHOP-110:before' && placed, detail: `拖曳中 ${tMarks(during).join('、') || '沒有落點'};放下後 ${tIds(after)}` }
  })

  // T3
  // 比例 0.12:兩張表都落在「之前」區(能放進去時上 25%、不能時上半)—— 同一個手勢,差別只在有沒有判斷回呼
  await tRun('T3', '有子任務的「會員登入改用單一登入」拖到子任務「串接新版金流 API」上緣(放下後它的子任務會變成第三層,判斷回呼不允許):沒有落點、放下順序不變', async () => {
    await tLoad('subtask-move', 'T3')
    const before = tIds(await tState())
    const { during, after, instrument } = await tDragTo('SHOP-110', 'SHOP-103', 0.12)
    return { instrument, ok: tMarks(during).length === 0 && tIds(after) === before, detail: `拖曳中 ${tMarks(during).join('、') || '沒有落點'};放下後 ${tIds(after)}(之前 ${before})` }
  })
  await tRun('T3', '對照組|同一個手勢在沒有產品規則的量測頁:落點線在「串接新版金流 API」前面、放下後排進去', async () => {
    await tLoad('subtask-move-unrestricted', 'T3c')
    const { during, after, instrument } = await tDragTo('SHOP-110', 'SHOP-103', 0.12)
    const ids = after.rows.map((r) => r.id)
    return { instrument, ok: tMarks(during).join() === 'SHOP-103:before' && ids.indexOf('SHOP-103') === ids.indexOf('SHOP-110') + 1, detail: `拖曳中 ${tMarks(during).join('、') || '沒有落點'};放下後 ${tIds(after)}` }
  })

  // T4
  await tRun('T4', '量測頁(沒有判斷回呼):「結帳頁改版」拖到自己的子任務「串接新版金流 API」中段:沒有落點、放下順序不變', async () => {
    await tLoad('subtask-move-unrestricted', 'T4')
    const before = tIds(await tState())
    const { during, after, instrument } = await tDragTo('SHOP-101', 'SHOP-103', 0.5)
    return { instrument, ok: tMarks(during).length === 0 && tIds(after) === before, detail: `拖曳中 ${tMarks(during).join('、') || '沒有落點'};放下後 ${tIds(after)}(之前 ${before})` }
  })
  await tRun('T4', '對照組|同一列拖到不是子孫的「修正行動版購物車跑版」中段:整列落點底色、放下後成為它的子任務', async () => {
    await tLoad('subtask-move-unrestricted', 'T4c')
    const { during, after, instrument } = await tDragTo('SHOP-101', 'SHOP-120', 0.5)
    const ids = after.rows.map((r) => r.id)
    const indented = (tRow(after, 'SHOP-101')?.textLeft ?? 0) > (tRow(after, 'SHOP-120')?.textLeft ?? Infinity) + 4
    return { instrument, ok: tMarks(during).join() === 'SHOP-120:inside' && ids.indexOf('SHOP-101') === ids.indexOf('SHOP-120') + 1 && indented, detail: `拖曳中 ${tMarks(during).join('、') || '沒有落點'};放下後 ${tIds(after)};字左緣 SHOP-101 ${tRow(after, 'SHOP-101')?.textLeft} / SHOP-120 ${tRow(after, 'SHOP-120')?.textLeft}` }
  })

  // ── 選單 ──
  const tOpenMenu = async (id) => {
    const btn = await page.waitForSelector(`[data-data-table-outer] [role="row"][data-sortable-row-id="${id}"] [data-row-move-menu]`, { state: 'visible', timeout: 5000 })
    await btn.hover(); await btn.click()
    await page.waitForSelector('[role="menu"][data-state="open"] [data-row-move-item]', { state: 'visible', timeout: 5000 })
    // 看得到 ≠ 開好了:項目一出現就按 Esc,選單偶爾還沒接上 Esc(探針 2026-12-05:這樣按 6 / 20 沒關、合回點建置 7 / 20;
    // 等影格穩定後再按 0 / 20)。等穩態(影格計,與機器快慢無關),不睡固定時間
    await settleAfterInteraction(page)
  }
  const tMenuItems = () => page.evaluate(() => [...document.querySelectorAll('[role="menu"][data-state="open"] [data-row-move-item]')].map((el) => ({
    kind: el.getAttribute('data-row-move-item'), text: el.textContent.trim(),
    disabled: el.getAttribute('aria-disabled') === 'true' || el.hasAttribute('data-disabled'),
    reason: (el.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean).map((i) => document.getElementById(i)?.textContent?.trim()).filter(Boolean).join(' '),
  })))
  const tClickItem = async (kind) => { await page.click(`[role="menu"][data-state="open"] [data-row-move-item="${kind}"]`); await page.waitForSelector('[role="menu"]', { state: 'hidden', timeout: 5000 }) }
  // 對話框「上層」下拉:打開、讀每個選項的第一段字(名字;說明行在後面)
  const tParentOptions = async () => {
    const combo = await page.waitForSelector('[data-row-move-dialog] [role="combobox"]', { state: 'visible', timeout: 5000 })
    await combo.click()
    await page.waitForSelector('[role="listbox"] [role="option"]', { state: 'visible', timeout: 5000 })
    return page.evaluate(() => [...document.querySelectorAll('[role="listbox"] [role="option"]')].map((o) => {
      const w = document.createTreeWalker(o, NodeFilter.SHOW_TEXT)
      for (let n = w.nextNode(); n; n = w.nextNode()) if (n.textContent.trim()) return n.textContent.trim()
      return ''
    }))
  }
  const tPick = async (label) => {
    const ok = await page.evaluate((label) => {
      const o = [...document.querySelectorAll('[role="listbox"] [role="option"]')].find((x) => x.textContent.trim().startsWith(label))
      if (o) o.setAttribute('data-t-pick', '')
      return !!o
    }, label)
    if (!ok) throw new Error(`下拉裡沒有「${label}」`)
    await page.click('[role="listbox"] [data-t-pick]')
    await page.waitForSelector('[role="listbox"]', { state: 'hidden', timeout: 5000 })
  }
  const tMoveViaDialog = async (id, parentLabel, button) => {
    await tOpenMenu(id); await tClickItem('move-to')
    await page.waitForSelector('[data-row-move-dialog]', { state: 'visible', timeout: 5000 })
    await tParentOptions(); await tPick(parentLabel)
    if (button === 'submit') {
      await page.waitForSelector('[data-row-move-dialog] [data-row-move-submit]:not([disabled])', { timeout: 5000 })
      await page.click('[data-row-move-dialog] [data-row-move-submit]')
    } else {
      await page.locator('[data-row-move-dialog] button', { hasText: '取消' }).first().click()
    }
    await page.waitForSelector('[data-row-move-dialog]', { state: 'hidden', timeout: 5000 })
    await settleAfterInteraction(page)
  }

  // T5
  await tRun('T5', '只用選單:「串接新版金流 API」⋯ → 移到… → 上層「修正行動版購物車跑版」→ 移動:成為它的子任務(排在它後面、縮排同子任務)並播報', async () => {
    await tLoad('subtask-move', 'T5move')
    await tMoveViaDialog('SHOP-103', '修正行動版購物車跑版', 'submit')
    const a = await tState(); const ids = a.rows.map((r) => r.id)
    const ok = ids.indexOf('SHOP-103') === ids.indexOf('SHOP-120') + 1 && near(tRow(a, 'SHOP-103')?.textLeft, tRow(a, 'SHOP-102')?.textLeft) && /『修正行動版購物車跑版』底下/.test(a.live)
    return { ok, detail: `移動後 ${tIds(a)};字左緣 SHOP-103 ${tRow(a, 'SHOP-103')?.textLeft} / SHOP-102 ${tRow(a, 'SHOP-102')?.textLeft};播報「${a.live}」` }
  })
  await tRun('T5', '對照組|同一流程選好上層後按「取消」:對話框關閉、順序不變', async () => {
    await tLoad('subtask-move', 'T5cancel')
    const before = tIds(await tState())
    await tMoveViaDialog('SHOP-103', '修正行動版購物車跑版', 'cancel')
    const a = await tState()
    return { ok: tIds(a) === before, detail: `取消後 ${tIds(a)}(之前 ${before})` }
  })

  // T6
  for (const [story, id, want, why, tag] of [
    ['subtask-move', 'SHOP-103', ['沒有上層', '結帳頁改版', '會員登入改用單一登入', '修正行動版購物車跑版', '訂單匯出 CSV'], '兩層規則:子任務不能當上層;排除自己', 'T6judge'],
    ['subtask-move-unrestricted', 'SHOP-101', ['沒有上層', '會員登入改用單一登入', '串接 Google 登入', '舊帳號資料搬移', '修正行動版購物車跑版', '訂單匯出 CSV'], '沒有產品規則:排除自己與三個子任務', 'T6desc'],
  ]) {
    await tRun('T6', `「上層」下拉(${story} / ${id}):${why}`, async () => {
      await tLoad(story, tag)
      await tOpenMenu(id); await tClickItem('move-to')
      await page.waitForSelector('[data-row-move-dialog]', { state: 'visible', timeout: 5000 })
      const got = await tParentOptions()
      if (got.length === 0) return { instrument: '下拉一個選項都沒讀到' }
      return { ok: J(got) === J(want), detail: `實得 ${got.join(' / ')};應為 ${want.join(' / ')}` }
    })
  }

  // T7
  await tRun('T7', '「上移 / 下移」:第一個子任務「上移」停用帶原因、「下移」真的換位置並播報;最後一個子任務反過來', async () => {
    await tLoad('subtask-move', 'T7')
    await tOpenMenu('SHOP-102'); const first = await tMenuItems()
    await page.keyboard.press('Escape'); await page.waitForSelector('[role="menu"]', { state: 'hidden', timeout: 5000 })
    await tOpenMenu('SHOP-104'); const last = await tMenuItems()
    await page.keyboard.press('Escape'); await page.waitForSelector('[role="menu"]', { state: 'hidden', timeout: 5000 })
    const pick = (items, kind) => items.find((x) => x.kind === kind)
    if (!pick(first, 'up') || !pick(last, 'down')) return { instrument: `選單沒有上移 / 下移(${J(first)})` }
    const reasons = pick(first, 'up').disabled && pick(first, 'up').reason === '已經在最前面' && !pick(first, 'down').disabled
      && pick(last, 'down').disabled && pick(last, 'down').reason === '已經在最後面' && !pick(last, 'up').disabled
    await tOpenMenu('SHOP-102'); await tClickItem('down'); await settleAfterInteraction(page)
    const a = await tState()
    const moved = tIds(a).startsWith('SHOP-101 SHOP-103 SHOP-102 SHOP-104') && /『設計付款方式選單』，第 2 項，共 3 項/.test(a.live)
    return { ok: reasons && moved, detail: `第一個:${J(first.map((x) => [x.kind, x.disabled, x.reason]))};最後一個:${J(last.map((x) => [x.kind, x.disabled, x.reason]))};下移後 ${tIds(a)};播報「${a.live}」` }
  })
  for (const [story, want] of [['subtask-move', ['SHOP-101', 'SHOP-102', 'SHOP-103', 'SHOP-104', 'SHOP-110', 'SHOP-120', 'SHOP-121']], ['nested-rows-with-drag', ['task-1', 'task-2']]]) {
    await tRun('T7', `DS 自動補的 ⋯ 只出現在能搬的列(${story}${story === 'nested-rows-with-drag' ? ':沒開子列把手 → 子任務沒有' : ':開了子列把手 → 每一列都有'})`, async () => {
      await tLoad(story, 'T7b')
      const got = await page.evaluate(() => [...new Set([...document.querySelectorAll('[data-data-table-outer] [role="row"][data-sortable-row-id]')].filter((r) => r.querySelector('[data-row-move-menu]')).map((r) => r.dataset.sortableRowId))])
      const rows = (await tState()).rows.length
      return { instrument: rows < 3 ? `只掛上 ${rows} 列` : '', ok: J(got) === J(want), detail: `有 ⋯ 的列 ${got.join(' ')};應為 ${want.join(' ')}` }
    })
  }

  // T8(2026-12-04,BL-084;協調者看「移到…」截圖抓到把手露在遮罩下):對話框開著時被搬那一列的把手收起。
  //   指標一落到選單,列的滑過就熄(data-table.tsx `watchPointerOver`),所以量之前對那一列補送一次滑進;關掉對話框後指標又到了別處,再補一次(= 觸控點列後開模態對話框;
  //   真觸控的重現:hasTouch 點列 → 程式開「移到…」,修前把手 opacity 1)。修前只認 inert,模態對話框設的是 aria-hidden → 把手照畫、點不到。
  //   兩個前提先量(列仍算滑過、列在被擋住的樹裡),沒有 = 儀器失效,不准當成「沒畫把手」放行(M37 第八種:沒量到 ≠ 沒發生)。
  //   對照組:同一頁按 Esc 關掉對話框 → 擋住解除、再滑進 → 同一顆把手畫回來(量具看得到畫著的把手;收起跟著「被擋住」走)。
  //   等的是條件本身(waitForFunction),不睡固定時間;把手淡入淡出的穩態 = computed opacity 正好 0 / 1。
  const t8State = () => page.evaluate(() => {
    const row = document.querySelector('[data-data-table-outer] [data-datatable-panel="center"] [role="row"][data-sortable-row-id="SHOP-103"]')
    const idx = row?.getAttribute('data-row-index')
    const h = idx != null ? document.querySelector(`[data-hover-row-index="${idx}"]`) : null
    return { hovered: !!row?.hasAttribute('data-hovered'), blocked: !!row?.closest('[inert],[aria-hidden="true"]'), dialog: !!document.querySelector('[data-row-move-dialog]'), opacity: h ? getComputedStyle(h).opacity : null }
  })
  const t8Wait = (want) => page.waitForFunction((want) => {
    const row = document.querySelector('[data-data-table-outer] [data-datatable-panel="center"] [role="row"][data-sortable-row-id="SHOP-103"]')
    const h = row ? document.querySelector(`[data-hover-row-index="${row.getAttribute('data-row-index')}"]`) : null
    return want === 'hidden' ? !h || getComputedStyle(h).opacity === '0' : !!h && getComputedStyle(h).opacity === '1'
  }, want, { timeout: 5000 }).then(() => true, () => false)
  const t8Over = () => page.evaluate(() => document.querySelector('[data-data-table-outer] [data-datatable-panel="center"] [role="row"][data-sortable-row-id="SHOP-103"] [data-cell-id]')?.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })))
  let t8Open = false
  await tRun('T8', '「移到…」對話框開著、列收到滑進:被搬那一列「串接新版金流 API」的把手收起', async () => {
    // 先把真的滑鼠停到視窗右下角的空白處(這則範例的表在左上):前幾條留下的滑鼠位置若落在表上,換頁 / 遮罩蓋上來時瀏覽器會在那裡
    // 補送滑過 / 離開事件,把下面補送的滑過狀態換到別列 —— 第一次整支跑就是這樣紅在儀器失效(列已不算滑過),單獨跑的探針沒有前一條的滑鼠位置
    const vp = page.viewportSize()
    await page.mouse.move(vp.width - 1, vp.height - 1)
    await tLoad('subtask-move-dialog-open', 'T8')
    await page.waitForSelector('[data-row-move-dialog]', { state: 'visible', timeout: 5000 })
    await settleAfterInteraction(page)
    t8Open = true
    await t8Over()
    const pre = await t8State()
    if (!pre.hovered) return { instrument: '對話框開著時補送滑進,列仍不算滑過 —— 量不到這個情境' }
    if (!pre.blocked) return { instrument: '對話框開著時列不在 inert / aria-hidden 的樹裡 —— 對話框不再擋住表格,這條量不到' }
    const hid = await t8Wait('hidden')
    const s = await t8State()
    return { ok: hid, detail: `把手 opacity ${s.opacity ?? '(沒有把手)'};列滑過 ${s.hovered}、在被擋住的樹裡 ${s.blocked}` }
  })
  await tRun('T8', '對照組|同一頁按 Esc 關掉對話框:擋住解除、再滑進 → 同一顆把手畫回來', async () => {
    if (!t8Open) return { instrument: '上一條沒打開對話框,對照組沒有起點' }
    await page.keyboard.press('Escape')
    await page.waitForSelector('[data-row-move-dialog]', { state: 'hidden', timeout: 5000 })
    await settleAfterInteraction(page)
    await t8Over()
    const shown = await t8Wait('shown')
    const s = await t8State()
    if (!s.hovered) return { instrument: '關掉對話框後列不算滑過了 —— 對照組量不到「同一顆把手畫回來」' }
    return { ok: shown && !s.blocked, detail: `把手 opacity ${s.opacity ?? '(沒有把手)'};列滑過 ${s.hovered}、在被擋住的樹裡 ${s.blocked}` }
  })

  // T9(2026-12-04,bl084 規格核對 M3;下游要件「虛擬捲動與左右釘選欄」,data-table.spec.md「樹狀搬移」那一句):
  // 量測頁 subtask-move-virtual-pinned = 60 列全部展開、表格高度上限(虛擬捲動;2026-12-14 單盒結構起每一列靠行內 top 定位,沒有 transform)、編號欄釘在左邊、狀態欄釘在右邊。
  // 落點 = 指標底下看得到的那一列(BL-177),這裡量樹狀模式在這種表上也成立:捲到中段放進去、指標停在釘選欄的格上放開。
  const T9_STORY = 'subtask-move-virtual-pinned'
  // 捲到第 29 列的位置(功能「首頁推薦排序」SHOP-300 那一組在上方,下一組「結帳頁地址自動完成」SHOP-310 也在畫面上)
  const t9Ready = async (tag) => {
    await tLoad(T9_STORY, tag)
    const h = await page.evaluate(() => document.querySelector('[data-data-table-outer] [data-datatable-panel="center"] [role="row"][data-row-index="0"]')?.getBoundingClientRect().height ?? 0)
    if (!h) return '量不到第 0 列的高'
    await page.evaluate((y) => { document.querySelector('[data-data-table-outer] [data-datatable-hscroll]').scrollTop = y }, Math.round(h * 29))
    await settleAfterInteraction(page)
    const env = await page.evaluate(() => {
      const t = document.querySelector('[data-data-table-outer]')
      const c = t?.querySelector('[data-datatable-panel="center"]')
      const sc = c?.closest('[data-datatable-hscroll]') ?? c
      // 照 AG 37 的 lane 結構(2026-12-14):中間 lane 每列一個,列從整張表找;表頭在捲動盒裡黏頂時,看得到的表身從表頭下緣起算
      const hdr = t?.querySelector('[role="rowgroup"].dtHeaderRowGroup')
      const sb = sc?.getBoundingClientRect()
      const body = sb && hdr && sc.contains(hdr) ? { top: hdr.getBoundingClientRect().bottom, bottom: sb.bottom } : sb
      const full = (id) => { const r = t?.querySelector(`[data-datatable-panel="center"] [role="row"][data-sortable-row-id="${id}"]`)?.getBoundingClientRect(); return !!r && !!body && r.top >= body.top && r.bottom <= body.bottom }
      const pinned = (side) => !!t?.querySelector(`[data-datatable-panel="${side}"] [role="row"][data-sortable-row-id="SHOP-310"] [data-column-id="${side === 'left' ? 'id' : 'status'}"]`)
      return { virtual: !!t?.querySelector('[data-datatable-panel="center"] [role="row"][data-index]'), scrollTop: sc?.scrollTop ?? 0, left: pinned('left'), right: pinned('right'), src: full('SHOP-301'), dst: full('SHOP-310') }
    })
    if (!env.virtual || env.scrollTop < h * 20) return `不是虛擬捲動中段(虛擬 ${env.virtual}、scrollTop ${env.scrollTop})`
    if (!env.left || !env.right) return `釘選區量不到 SHOP-310 那一列的釘選格(左側編號 ${env.left}、右側狀態 ${env.right})`
    if (!env.src || !env.dst) return `捲到中段後 SHOP-301 / SHOP-310 不是整列在畫面上(${env.src} / ${env.dst})`
    return ''
  }
  // 放下後:SHOP-301 成為 SHOP-310 的最後一個子任務(排在 SHOP-312 後面、縮排同 SHOP-311)、播報換了上層
  const t9Placed = (after) => {
    const ids = after.rows.map((r) => r.id)
    return ids.indexOf('SHOP-312') >= 0 && ids.indexOf('SHOP-301') === ids.indexOf('SHOP-312') + 1 && near(tRow(after, 'SHOP-301')?.textLeft, tRow(after, 'SHOP-311')?.textLeft) && /『結帳頁地址自動完成』底下/.test(after.live)
  }
  await tRun('T9', '虛擬捲動中段(60 列全部展開、捲到第 29 列):子任務「首頁推薦排序:規格與設計稿」拖到任務「結帳頁地址自動完成」中段 → 整列落點底色;放下後是它最後一個子任務、播報換了上層', async () => {
    const env = await t9Ready('T9virt')
    if (env) return { instrument: env }
    const { during, after, instrument } = await tDragTo('SHOP-301', 'SHOP-310', 0.5)
    return { instrument, ok: tMarks(during).join() === 'SHOP-310:inside' && t9Placed(after),
      detail: `拖曳中 ${tMarks(during).join('、') || '沒有落點'};放下後 ${tIds(after)};字左緣 SHOP-301 ${tRow(after, 'SHOP-301')?.textLeft} / SHOP-311 ${tRow(after, 'SHOP-311')?.textLeft};播報「${after.live}」` }
  })
  // 左 / 右兩側各一條,同一個手勢:指標停在 SHOP-310 那一列的釘選格(左 = 編號、右 = 狀態)中段放開;網址標記 T9pin / T9pinR(㉘ (j) 兩條都弄壞)
  for (const [side, tag, label, col] of [['left', 'T9pin', '左側', '編號'], ['right', 'T9pinR', '右側', '狀態']]) {
    await tRun('T9', `指標停在${label}釘選欄(${col}欄)那一格放開:落點是同一列 —— 同一個手勢,指標在 SHOP-310 的${col}格中段 → 放進去、寫回`, async () => {
      const env = await t9Ready(tag)
      if (env) return { instrument: env }
      const p = await tGrab('SHOP-301')
      const cellSel = `[data-data-table-outer] [data-datatable-panel="${side}"] [role="row"][data-sortable-row-id="SHOP-310"] [data-column-id="${side === 'left' ? 'id' : 'status'}"]`
      const cellBox = await page.evaluate((sel) => document.querySelector(sel)?.getBoundingClientRect().toJSON() ?? null, cellSel)
      if (!cellBox) return { instrument: `拖起後量不到${label}釘選區 SHOP-310 的${col}格` }
      const ptr = { x: cellBox.left + Math.min(40, cellBox.width / 2), y: cellBox.top + cellBox.height / 2 }
      for (let k = 1; k <= 8; k++) await page.mouse.move(p.x + (ptr.x - 1 - p.x) * k / 8, p.y + (ptr.y - 1 - p.y) * k / 8)
      await page.mouse.move(ptr.x, ptr.y); await settleAfterInteraction(page)
      // 「指標在釘選區 SHOP-310 那一格上」用幾何判(放開前一刻重量):指標正下方最上層是拖影(DragOverlay:position fixed、在表格外、
      // 跟著指標),elementFromPoint 只會拿到它;elementsFromPoint 又是對照組 ㉘ (j) 弄壞的對象(注入後整頁都讀到被改過的版本),不能拿來當儀器
      const where = await page.evaluate(([x, y, s, sel]) => {
        // 釘選區:三個面板的結構(main)是一個面板;單盒結構(2026-12-14,照 AG 37)是每列一條 lane —— 任何一條包住指標都算
        const inside = (q) => [...document.querySelectorAll(q)].some((el) => { const b = el.getBoundingClientRect(); return x >= b.left && x < b.right && y >= b.top && y < b.bottom })
        return inside(`[data-data-table-outer] [data-datatable-panel="${s}"]`) && inside(sel)
      }, [ptr.x, ptr.y, side, cellSel])
      const during = await tState()
      await page.mouse.up(); await settleAfterInteraction(page)
      const after = await tState()
      if (!during.ghost) return { instrument: '拖曳中沒有拖影(拖不起來)' }
      if (!where) return { instrument: `指標不在${label}釘選區上(量不到「在釘選欄上放開」這個情境)` }
      return { ok: tMarks(during).join() === 'SHOP-310:inside' && t9Placed(after),
        detail: `拖曳中 ${tMarks(during).join('、') || '沒有落點'};放下後 ${tIds(after)};播報「${after.live}」` }
    })
  }

  // T10(2026-12-05 改寫;data-table.spec.md「Row drag」Handle 條「只在滑過時出現,鍵盤焦點不帶出」;2026-12-05 定案 = 回到原本版本,依 user 授權,原話在該條):
  // 把手不在 Tab 順序、不能用鍵盤操作 → 鍵盤焦點不帶出把手,只有指標滑過才出現。2026-12-04(BL-029 part miss158-14)曾改成「聚焦也出現」,已撤回。
  // 三條,同一個焦點全程留在同一列:(1) 指標停在表外、Tab 進列 → 把手不出現;(2) 對照組:同一列滑過 → 把手出現、在列中心
  // (證明這一列有把手、量具看得到它,(1) 的「沒出現」不是量不到);(3) 指標離開、焦點仍在列裡 → 把手收起。
  // 「沒出現」要給它出現的機會才算數:(1) 等到把手的目標 opacity(inline style,React commit 當下就寫)或算出的 opacity 變成非 0,
  // 等不到才判不出現;弄壞的那一面在 test-data-table-invariants.mjs ㉘ (k)(鍵盤焦點帶出把手 → (1)(3) 紅且指名)。
  const t10Focus = () => page.evaluate(() => {
    const a = document.activeElement
    const r = a?.closest?.('[data-data-table-outer] [role="row"][data-row-index]')
    if (!r) return null
    const b = r.getBoundingClientRect()
    return { idx: Number(r.dataset.rowIndex), fv: a.matches(':focus-visible'), cy: b.top + b.height / 2, what: `${a.tagName.toLowerCase()}「${(a.getAttribute('aria-label') ?? a.textContent ?? '').trim().slice(0, 16)}」` }
  })
  const t10Handle = (idx) => page.evaluate((i) => {
    const h = document.querySelector(`[data-hover-row-index="${i}"]`)
    if (!h) return { op: 0, target: null, cy: null }
    const b = h.getBoundingClientRect()
    return { op: Number(getComputedStyle(h).opacity), target: h.style.opacity, cy: b.top + b.height / 2 }
  }, idx)
  // 等把手的 opacity 穩定在目標值(淡入淡出 150ms);等不到就讀當下值,由判定說話
  const t10Wait = (idx, shown) => page.waitForFunction(([i, s]) => {
    const h = document.querySelector(`[data-hover-row-index="${i}"]`)
    const op = h ? Number(getComputedStyle(h).opacity) : 0
    return s ? op === 1 : op === 0
  }, [idx, shown], { timeout: 3000 }).then(() => true, () => false)
  // 等把手「開始出現」(目標 opacity 或算出的 opacity 非 0):出現 = true;1500ms 內都沒有 = false
  const t10Appears = (idx) => page.waitForFunction((i) => {
    const h = document.querySelector(`[data-hover-row-index="${i}"]`)
    return !!h && (Number(h.style.opacity || 0) > 0 || Number(getComputedStyle(h).opacity) > 0)
  }, idx, { timeout: 1500 }).then(() => true, () => false)
  const t10Park = async () => { const vp = page.viewportSize(); await page.mouse.move(vp.width - 1, vp.height - 1) }
  // 指標真的在表外嗎:問瀏覽器停放點底下是什麼(不讀 data-hovered —— 焦點把列標成滑過,正是要抓的那種錯)
  const t10PointerOutside = () => page.evaluate(([x, y]) => {
    const el = document.elementFromPoint(x, y)
    return !el?.closest?.('[data-data-table-outer]') && !el?.closest?.('[data-row-drag-handle]')
  }, [page.viewportSize().width - 1, page.viewportSize().height - 1])
  const t10Hovered = () => page.evaluate(() => document.querySelectorAll('[data-data-table-outer] [data-hovered]').length)
  let t10First = null
  await tRun('T10', '鍵盤 Tab 進到列裡(指標停在表外):那一列的把手不出現', async () => {
    await t10Park()
    await tLoad('subtask-move', 'T10kb')
    await t10Park()
    await page.evaluate(() => { if (document.activeElement instanceof HTMLElement) document.activeElement.blur() })
    let f = null
    for (let k = 0; k < 25 && !f; k++) { await page.keyboard.press('Tab'); f = await t10Focus() }
    if (!f) return { instrument: '按 25 次 Tab 焦點沒進到任何一列' }
    if (!f.fv) return { instrument: `焦點進了第 ${f.idx} 列(${f.what})但不是 :focus-visible —— 量不到「鍵盤聚焦」` }
    if (!(await t10PointerOutside())) return { instrument: '指標停放點底下是表格或把手 —— 分不出是焦點還是滑過' }
    t10First = f
    await settleAfterInteraction(page)
    const appeared = await t10Appears(f.idx)
    const h = await t10Handle(f.idx)
    const hovered = await t10Hovered()
    return { ok: !appeared && h.op === 0, detail: appeared || h.op !== 0
      ? `鍵盤焦點帶出了把手:焦點在第 ${f.idx} 列 ${f.what}、指標在表外,把手 opacity ${h.op}(目標 ${h.target || '-'})、中心 ${h.cy?.toFixed(1) ?? '-'};算滑過的列 ${hovered}`
      : `焦點在第 ${f.idx} 列 ${f.what}、指標在表外,1.5 秒內把手沒有出現(opacity ${h.op})` }
  })
  await tRun('T10', '對照組|同一列滑過(焦點仍在列裡):把手出現、在列中心', async () => {
    if (!t10First) return { instrument: '第一條沒把焦點放進列裡,對照組沒有起點' }
    const at = await page.evaluate((i) => {
      const r = document.querySelector(`[data-data-table-outer] [data-datatable-panel="center"] [role="row"][data-row-index="${i}"]`)
      if (!r) return null
      const b = r.getBoundingClientRect()
      return { x: b.left + b.width * 0.6, y: b.top + b.height / 2 }
    }, t10First.idx)
    if (!at) return { instrument: `找不到第 ${t10First.idx} 列` }
    await page.mouse.move(at.x, at.y)
    await t10Wait(t10First.idx, true)
    const f = await t10Focus()
    if (!f || f.idx !== t10First.idx || !f.fv) return { instrument: `滑過之後焦點不在第 ${t10First.idx} 列(或不是 :focus-visible)` }
    const h = await t10Handle(t10First.idx)
    return { ok: h.op === 1 && h.cy != null && Math.abs(h.cy - f.cy) < 1, detail: `滑過第 ${f.idx} 列:把手 opacity ${h.op}、中心 ${h.cy?.toFixed(1) ?? '(沒有把手)'} / 列中心 ${f.cy.toFixed(1)}` }
  })
  await tRun('T10', '指標離開表格、焦點仍在那一列:把手收起', async () => {
    if (!t10First) return { instrument: '第一條沒把焦點放進列裡' }
    const before = await t10Handle(t10First.idx)
    if (before.op !== 1) return { instrument: `滑過時把手沒有出現(opacity ${before.op}),量不到「離開後收起」` }
    await t10Park()
    if (!(await t10PointerOutside())) return { instrument: '指標停放點底下是表格或把手' }
    await t10Wait(t10First.idx, false)
    const f = await t10Focus()
    if (!f || f.idx !== t10First.idx || !f.fv) return { instrument: `指標離開後焦點不在第 ${t10First.idx} 列(或不是 :focus-visible)` }
    const h = await t10Handle(t10First.idx)
    return { ok: h.op === 0, detail: h.op === 0 ? `焦點仍在第 ${f.idx} 列 ${f.what};指標離開後把手 opacity 0` : `鍵盤焦點留住了把手:焦點仍在第 ${f.idx} 列 ${f.what}、指標在表外,把手 opacity ${h.op}` }
  })

  // ── T11–T14:產品自己的規則(2026-12-06 BL-257;量測頁「任務與子任務 × 搬移:產品規則」)──
  //   量測頁:已完成的任務鎖定(getRowCanDrag)、念工作項目編號(getRowName)、寫回等伺服器(onRowMove 回 Promise,SHOP-104 被拒絕)、
  //   放到判斷回呼擋下的列上方跳提示(onRowDropRejected → [data-row-move-notice])。
  const T_RULES = 'subtask-move-product-rules'
  const tNotice = () => page.evaluate(() => document.querySelector('[data-row-move-notice]')?.textContent.trim() ?? null)
  const tDragLive = () => page.evaluate(() => document.querySelector('[data-drag-live-region]')?.textContent.trim() ?? null)
  // 播報紀錄:畫面每變一次,記下拖曳播報區的字與當下的列順序 —— 判「念『已移動』的那一刻順序換了沒有」看的是因果順序,不靠時間
  //(寫回等 300ms;修前當下就念,念的時候順序還沒換 —— 與機器快慢無關)
  const tRecord = () => page.evaluate(() => {
    const read = () => {
      const c = document.querySelector('[data-data-table-outer]')
      const order = c ? [...c.querySelectorAll('[data-datatable-panel="center"] [role="row"][data-row-index]')].sort((a, b) => Number(a.dataset.rowIndex) - Number(b.dataset.rowIndex)).map((r) => r.dataset.sortableRowId).join(' ') : ''
      return { live: document.querySelector('[data-drag-live-region]')?.textContent.trim() ?? '', order }
    }
    const log = [read()]
    window.__tRulesLog = log
    window.__tRulesObs?.disconnect()
    window.__tRulesObs = new MutationObserver(() => { const r = read(); const last = log[log.length - 1]; if (r.live !== last.live || r.order !== last.order) log.push(r) })
    window.__tRulesObs.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['data-row-index'] })
  })
  const tLog = () => page.evaluate(() => window.__tRulesLog ?? [])
  const tMenuRows = () => page.evaluate(() => [...new Set([...document.querySelectorAll('[data-data-table-outer] [role="row"][data-sortable-row-id]')].filter((r) => r.querySelector('[data-row-move-menu]')).map((r) => r.dataset.sortableRowId))])

  // T11(2026-12-08 BL-316 起;BL-257 (a) 時量的是「沒有把手、沒有 ⋯」):鎖定的列 = 把手滑過照樣出現、停用、按住拖動拖不起來、
  //   讀屏名與 Tooltip 念這一列不能搬的原因;它的 ⋯ 照畫、上移 / 下移 / 移到… 全部停用、帶同一句(DropdownMenuItem disabledReason)。
  //   原因由產品給(getRowDragDisabledReason)或不傳時念表格預設(labels.rowDragDisabledReason);量測頁 lockReason 參數切換,
  //   頁面 data-lock-reason 回報實際拿到的參數(拿錯 = 儀器失效)
  const T11_REASON = { product: '已完成的任務不能移動,要調整請先重新開啟', default: '這一列無法移動' }
  const t11Locked = async (tag, lockReason) => {
    await loadStory(`${tUrl(T_RULES, tag)}${lockReason === 'default' ? '&args=lockReason:default' : ''}`, T_READY)
    const got = await page.evaluate(() => document.querySelector('[data-lock-reason]')?.getAttribute('data-lock-reason') ?? null)
    if (got !== lockReason) return { instrument: `量測頁拿到的 lockReason 是 ${got}(要 ${lockReason};網址參數沒有生效)` }
    const want = T11_REASON[lockReason]
    const s = await tState(); const locked = tRow(s, 'SHOP-102'); const open = tRow(s, 'SHOP-103')
    if (!locked || !open) return { instrument: '找不到 SHOP-102 / SHOP-103' }
    await tHover(open)
    if (!(await page.waitForSelector(`[data-hover-row-index="${open.idx}"]`, { state: 'visible', timeout: 5000 }).catch(() => null))) return { instrument: '未完成的那一列滑過也沒有把手(量不到把手)' }
    await tHover(locked)
    const handle = await page.waitForSelector(`[data-hover-row-index="${locked.idx}"]`, { state: 'visible', timeout: 5000 }).catch(() => null)
    const bad = []
    if (!handle) bad.push('鎖定的列滑過 5 秒內沒有把手')
    else {
      const a = await handle.evaluate((el) => ({ disabled: el.getAttribute('aria-disabled'), label: el.getAttribute('aria-label') }))
      // 指標移到把手上 → Tooltip(DS Tooltip 的滑過延遲;等 Tooltip 元素本身,不睡固定時間)
      const hb = await handle.boundingBox()
      const c = { x: hb.x + hb.width / 2, y: hb.y + hb.height / 2 }
      await page.mouse.move(c.x, c.y)
      const tip = await page.waitForSelector('[role="tooltip"]', { state: 'attached', timeout: 5000 }).then((el) => el.evaluate((n) => n.textContent.trim()), () => null)
      // 按住拖動(同 tGrab 的動法再多走幾步):不該拖起來 —— 沒有拖影
      await page.mouse.down()
      for (let k = 1; k <= 8; k++) await page.mouse.move(c.x + k * 3, c.y + k * 6)
      await settleAfterInteraction(page)
      const ghost = (await tState()).ghost
      await page.mouse.up(); await settleAfterInteraction(page)
      if (a.disabled !== 'true') bad.push(`把手 aria-disabled=${a.disabled}`)
      if (a.label !== want) bad.push(`把手讀屏名「${a.label}」`)
      if (tip !== want) bad.push(`滑過把手的 Tooltip「${tip}」`)
      if (ghost) bad.push('按住把手拖動拖起來了')
    }
    if (tIds(await tState()) !== tIds(s)) bad.push(`順序變了:${tIds(await tState())}`)
    const menus = await tMenuRows()
    const wantMenus = ['SHOP-101', 'SHOP-102', 'SHOP-103', 'SHOP-104', 'SHOP-110', 'SHOP-120', 'SHOP-121']
    if (J(menus) !== J(wantMenus)) bad.push(`有 ⋯ 的列 ${menus.join(' ')}(應為 ${wantMenus.join(' ')})`)
    if (menus.includes('SHOP-102')) {
      await tOpenMenu('SHOP-102')
      const items = await tMenuItems()
      if (J(items.map((i) => i.kind)) !== J(['up', 'down', 'move-to'])) bad.push(`⋯ 的搬移項 ${items.map((i) => i.kind).join(' ')}`)
      const wrong = items.filter((i) => !i.disabled || i.reason !== want)
      if (wrong.length) bad.push(`搬移項 ${wrong.map((i) => `${i.kind} 停用 ${i.disabled}、原因「${i.reason}」`).join(';')}`)
    }
    return { ok: bad.length === 0, detail: bad.length ? bad.join(';') : `把手停用、讀屏名與 Tooltip「${want}」、拖不起來;⋯ 上移 / 下移 / 移到… 全部停用帶同一句` }
  }
  await tRun('T11', '產品規則量測頁:已完成的「設計付款方式選單」(getRowCanDrag 回 false)滑過有停用的把手、拖不起來、讀屏名與 Tooltip 念產品給的原因;⋯ 照畫、搬移項全部停用帶同一句', () => t11Locked('T11', 'product'))
  await tRun('T11', '產品規則量測頁(不傳 getRowDragDisabledReason):鎖定的列把手與 ⋯ 搬移項念表格預設「這一列無法移動」', () => t11Locked('T11default', 'default'))
  await tRun('T11', '對照組|同一張表未完成的子任務「串接新版金流 API」滑過有把手、有 ⋯', async () => {
    await tLoad(T_RULES, 'T11c')
    const open = tRow(await tState(), 'SHOP-103')
    if (!open) return { instrument: '找不到 SHOP-103' }
    await tHover(open)
    const h = await page.waitForSelector(`[data-hover-row-index="${open.idx}"]`, { state: 'visible', timeout: 5000 }).catch(() => null)
    const menus = await tMenuRows()
    return { ok: !!h && menus.includes('SHOP-103'), detail: `把手 ${h ? '有' : '沒有'};有 ⋯ 的列 ${menus.join(' ')}` }
  })
  await tRun('T11', '鎖定的列照樣是別的列的落點:「串接新版金流 API」拖到「設計付款方式選單」上緣 → 落點線在它前面', async () => {
    await tLoad(T_RULES, 'T11target')
    const { during, instrument } = await tDragTo('SHOP-103', 'SHOP-102', 0.12)
    return { instrument, ok: tMarks(during).join() === 'SHOP-102:before', detail: `拖曳中 ${tMarks(during).join('、') || '沒有落點'}` }
  })

  // T12
  await tRun('T12', '寫回成功(Promise 300ms 後 true):「串接新版金流 API」⋯ → 下移,念「已移動」的那一刻順序已經換了;念編號(getRowName)', async () => {
    await tLoad(T_RULES, 'T12ok')
    const before = tIds(await tState())
    await tRecord()
    await tOpenMenu('SHOP-103'); await tClickItem('down')
    const done = await page.waitForFunction(() => /已移動/.test(document.querySelector('[data-drag-live-region]')?.textContent ?? '') || !!document.querySelector('[data-row-move-notice]'), null, { timeout: 10000 }).then(() => true, () => false)
    await settleAfterInteraction(page)
    const log = await tLog(); const after = await tState()
    if (log.length < 2) return { instrument: '播報紀錄沒有任何變化(紀錄器沒接上)' }
    const first = log.find((r) => /已移動/.test(r.live))
    const want = 'SHOP-101 SHOP-102 SHOP-104 SHOP-103 SHOP-110 SHOP-120 SHOP-121'
    const ok = done && !!first && first.order !== before && tIds(after) === want && /已移動列『SHOP-103』，第 3 項，共 3 項/.test(first.live)
    return { ok, detail: first ? `念「${first.live}」時順序 ${first.order}(之前 ${before});最後 ${tIds(after)}` : `沒念過「已移動」;播報 ${J(log.map((r) => r.live))};最後 ${tIds(after)}` }
  })
  await tRun('T12', '寫回失敗(Promise 300ms 後 false):「撰寫結帳流程端對端測試」⋯ → 上移,順序不變、念「未變更順序」、從頭到尾沒念過「已移動」', async () => {
    await tLoad(T_RULES, 'T12fail')
    const before = tIds(await tState())
    await tRecord()
    await tOpenMenu('SHOP-104'); await tClickItem('up')
    if (!(await page.waitForSelector('[data-row-move-notice]', { state: 'visible', timeout: 10000 }).catch(() => null))) return { instrument: '產品的寫回 10 秒內沒有回結果(提示沒出現)' }
    await page.waitForFunction(() => document.querySelector('[data-drag-live-region]')?.textContent.trim() === '未變更順序', null, { timeout: 5000 }).catch(() => null)
    const log = await tLog(); const after = await tState()
    const moved = log.filter((r) => /已移動/.test(r.live)).map((r) => r.live)
    return { ok: tIds(after) === before && (await tDragLive()) === '未變更順序' && moved.length === 0, detail: `最後 ${tIds(after)}(之前 ${before});播報「${await tDragLive()}」;念過「已移動」${moved.length} 次${moved.length ? `(${moved[0]})` : ''}` }
  })
  await tRun('T12', '寫回失敗(指標拖曳):「撰寫結帳流程端對端測試」拖到「串接新版金流 API」上緣放開,順序不變、念「未變更順序」、沒念過「已移動」', async () => {
    await tLoad(T_RULES, 'T12drag')
    const before = tIds(await tState())
    await tRecord()
    const { during, after: released, instrument } = await tDragTo('SHOP-104', 'SHOP-103', 0.12)
    if (instrument) return { instrument }
    if (!(await page.waitForSelector('[data-row-move-notice]', { state: 'visible', timeout: 10000 }).catch(() => null))) return { instrument: `產品的寫回 10 秒內沒有回結果(提示沒出現;拖曳中 ${tMarks(during).join('、') || '沒有落點'})` }
    await page.waitForFunction(() => document.querySelector('[data-drag-live-region]')?.textContent.trim() === '未變更順序', null, { timeout: 5000 }).catch(() => null)
    const log = await tLog(); const after = await tState()
    const moved = log.filter((r) => /已移動/.test(r.live)).map((r) => r.live)
    return { ok: tMarks(during).join() === 'SHOP-103:before' && tIds(released) === before && tIds(after) === before && (await tDragLive()) === '未變更順序' && moved.length === 0,
      detail: `拖曳中 ${tMarks(during).join('、') || '沒有落點'};最後 ${tIds(after)}(之前 ${before});播報「${await tDragLive()}」;念過「已移動」${moved.length} 次${moved.length ? `(${moved[0]})` : ''}` }
  })
  // T12 其餘三條(BL-296):寫回的另外兩種失敗(同步回 false、Promise 被拒絕)與「結果晚到、下一趟已開始」。
  //   量測頁 rowWrite 參數切換寫回怎麼回(網址 &args=rowWrite:<名>);頁面 data-row-write 回報實際拿到的參數(拿錯 = 儀器失效)
  const t12Load = async (tag, rowWrite) => {
    await loadStory(`${tUrl(T_RULES, tag)}&args=rowWrite:${rowWrite}`, T_READY)
    const got = await page.evaluate(() => document.querySelector('[data-row-write]')?.getAttribute('data-row-write') ?? null)
    return got === rowWrite ? null : `量測頁拿到的 rowWrite 是 ${got}(要 ${rowWrite};網址參數沒有生效)`
  }
  await tRun('T12', '寫回失敗(同步回 false,前端當場擋下):「撰寫結帳流程端對端測試」⋯ → 上移,順序不變、念「未變更順序」、從頭到尾沒念過「已移動」', async () => {
    const bad = await t12Load('T12sync', 'local-check'); if (bad) return { instrument: bad }
    const before = tIds(await tState())
    await tRecord()
    await tOpenMenu('SHOP-104'); await tClickItem('up')
    if (!(await page.waitForSelector('[data-row-move-notice]', { state: 'visible', timeout: 10000 }).catch(() => null))) return { instrument: '產品的寫回 10 秒內沒有回結果(提示沒出現)' }
    await page.waitForFunction(() => document.querySelector('[data-drag-live-region]')?.textContent.trim() === '未變更順序', null, { timeout: 5000 }).catch(() => null)
    const log = await tLog(); const after = await tState()
    const moved = log.filter((r) => /已移動/.test(r.live)).map((r) => r.live)
    return { ok: tIds(after) === before && (await tDragLive()) === '未變更順序' && moved.length === 0, detail: `最後 ${tIds(after)}(之前 ${before});播報「${await tDragLive()}」;念過「已移動」${moved.length} 次${moved.length ? `(${moved[0]})` : ''}` }
  })
  await tRun('T12', '寫回被拒絕(網路斷線,Promise 被拒絕;指標拖曳):「撰寫結帳流程端對端測試」拖到「串接新版金流 API」上緣放開,順序不變、念「未變更順序」、沒念過「已移動」', async () => {
    const bad = await t12Load('T12reject', 'offline'); if (bad) return { instrument: bad }
    const before = tIds(await tState())
    await tRecord()
    const { during, after: released, instrument } = await tDragTo('SHOP-104', 'SHOP-103', 0.12)
    if (instrument) return { instrument }
    if (!(await page.waitForSelector('[data-row-move-notice]', { state: 'visible', timeout: 10000 }).catch(() => null))) return { instrument: `產品的寫回 10 秒內沒有回結果(提示沒出現;拖曳中 ${tMarks(during).join('、') || '沒有落點'})` }
    await page.waitForFunction(() => document.querySelector('[data-drag-live-region]')?.textContent.trim() === '未變更順序', null, { timeout: 5000 }).catch(() => null)
    const log = await tLog(); const after = await tState()
    const moved = log.filter((r) => /已移動/.test(r.live)).map((r) => r.live)
    return { ok: tMarks(during).join() === 'SHOP-103:before' && tIds(released) === before && tIds(after) === before && (await tDragLive()) === '未變更順序' && moved.length === 0,
      detail: `拖曳中 ${tMarks(during).join('、') || '沒有落點'};最後 ${tIds(after)}(之前 ${before});播報「${await tDragLive()}」;念過「已移動」${moved.length} 次${moved.length ? `(${moved[0]})` : ''}` }
  })
  // 晚到:選單「下移」送出(伺服器忙 1.5 秒)→ 結果還沒出來就拖起「修正行動版購物車跑版」(下一趟)→ 第一筆的結果在拖曳中出來(順序換了)
  //   → 不念第一筆的「已移動」(會蓋掉此刻的拖曳播報)。對照組 = 上面「寫回成功」那條:沒有下一趟時結果出來照念
  await tRun('T12', '結果晚到、下一趟已開始:「串接新版金流 API」⋯ → 下移(伺服器 1.5 秒)後馬上拖起「修正行動版購物車跑版」,第一筆的結果在拖曳中出來 → 不念第一筆的「已移動」', async () => {
    const bad = await t12Load('T12late', 'slow'); if (bad) return { instrument: bad }
    const want = 'SHOP-101 SHOP-102 SHOP-104 SHOP-103 SHOP-110 SHOP-120 SHOP-121'
    await tRecord()
    await tOpenMenu('SHOP-103'); await tClickItem('down')
    await tGrab('SHOP-120')
    const landed = await page.waitForFunction((w) => {
      const c = document.querySelector('[data-data-table-outer]')
      return !!c && [...c.querySelectorAll('[data-datatable-panel="center"] [role="row"][data-row-index]')].sort((a, b) => Number(a.dataset.rowIndex) - Number(b.dataset.rowIndex)).map((r) => r.dataset.sortableRowId).join(' ') === w
    }, want, { timeout: 10000 }).then(() => true, () => false)
    await settleAfterInteraction(page)
    const live = await tDragLive()
    const s = await tState()
    await page.keyboard.press('Escape'); await page.mouse.up(); await settleAfterInteraction(page)
    if (!landed) return { instrument: `第一筆寫回 10 秒內沒有出來(順序沒換成 ${want})` }
    if (!s.ghost) return { instrument: '第一筆結果出來時已經沒有拖影(下一趟沒有在進行)' }
    const log = await tLog()
    const stale = log.filter((r) => /已移動列『SHOP-103』/.test(r.live)).map((r) => r.live)
    return { ok: stale.length === 0 && /^已提起列『SHOP-120』/.test(live ?? ''), detail: `第一筆結果出來後播報「${live}」;念過第一筆的「已移動」${stale.length} 次${stale.length ? `(${stale[0]})` : ''}` }
  })

  // T13
  await tRun('T13', '「會員登入改用單一登入」(有子任務)拖到子任務「串接新版金流 API」上緣放開(判斷回呼擋下):沒有落點、onRowDropRejected 指名那一列', async () => {
    await tLoad(T_RULES, 'T13')
    const before = tIds(await tState())
    const { during, after, instrument } = await tDragTo('SHOP-110', 'SHOP-103', 0.12)
    const notice = await tNotice()
    return { instrument, ok: tMarks(during).length === 0 && tIds(after) === before && /SHOP-110 不能放在 SHOP-103 這裡/.test(notice ?? ''), detail: `拖曳中 ${tMarks(during).join('、') || '沒有落點'};放下後 ${tIds(after)};提示「${notice ?? '(沒有)'}」` }
  })
  // 三個對照組:沒有落點、但不是「放到這張表的列上被擋」→ 不呼叫
  const t13NoCall = async (tag, how) => {
    await tLoad(T_RULES, tag)
    const p = await tGrab('SHOP-110')
    let target = null
    if (how === 'out') {
      const box = await page.evaluate(() => { const b = document.querySelector('[data-data-table-outer]').getBoundingClientRect(); return { left: b.left, bottom: b.bottom, vh: window.innerHeight } })
      target = { x: box.left + 200, y: box.bottom + 60 }
      if (target.y >= box.vh) return { instrument: `表格下方沒有空間(表底 ${box.bottom}、視窗高 ${box.vh})` }
    } else if (how === 'esc') {
      const t = tRow(await tState(), 'SHOP-103')
      target = { x: t.left + 300, y: t.top + (t.bottom - t.top) * 0.12 }
    }
    if (target) { for (let k = 1; k <= 8; k++) await page.mouse.move(p.x + (target.x - p.x) * k / 8, p.y + (target.y - p.y) * k / 8) }
    await settleAfterInteraction(page)
    const during = await tState()
    if (!during.ghost) return { instrument: '拖曳中沒有拖影(拖不起來)' }
    if (how === 'esc') { await page.keyboard.press('Escape'); await settleAfterInteraction(page) }
    await page.mouse.up(); await settleAfterInteraction(page)
    const notice = await tNotice()
    return { ok: notice == null && tMarks(during).length === 0, detail: `拖曳中 ${tMarks(during).join('、') || '沒有落點'};提示「${notice ?? '(沒有)'}」` }
  }
  await tRun('T13', '對照組|同一列拖到表格外放開:不呼叫 onRowDropRejected', () => t13NoCall('T13out', 'out'))
  await tRun('T13', '對照組|同一列拖起來在原位放開:不呼叫 onRowDropRejected', () => t13NoCall('T13home', 'home'))
  await tRun('T13', '對照組|同一列拖到被擋的位置後按 Esc 取消再放開:不呼叫 onRowDropRejected', () => t13NoCall('T13esc', 'esc'))

  // T14
  await tRun('T14', 'getRowName(念工作項目編號):提起「串接新版金流 API」念『SHOP-103』,「移到…」的「上層」下拉列編號', async () => {
    await tLoad(T_RULES, 'T14')
    await tRecord(); await tGrab('SHOP-103')
    const picked = (await tLog()).map((r) => r.live).find((s) => /^已提起/.test(s)) ?? null
    await page.keyboard.press('Escape'); await page.mouse.up(); await settleAfterInteraction(page)
    await tOpenMenu('SHOP-103'); await tClickItem('move-to')
    await page.waitForSelector('[data-row-move-dialog]', { state: 'visible', timeout: 5000 })
    const options = await tParentOptions()
    if (options.length === 0) return { instrument: '下拉一個選項都沒讀到' }
    const want = ['沒有上層', 'SHOP-101', 'SHOP-110', 'SHOP-120', 'SHOP-121']
    return { ok: /^已提起列『SHOP-103』/.test(picked ?? '') && J(options) === J(want), detail: `提起播報「${picked}」;上層下拉 ${options.join(' / ')}(應為 ${want.join(' / ')})` }
  })
  await tRun('T14', '對照組|沒傳 getRowName 的同一張表(任務與子任務 × 搬移):提起念標題『串接新版金流 API』', async () => {
    await tLoad('subtask-move', 'T14c')
    await tRecord(); await tGrab('SHOP-103')
    const picked = (await tLog()).map((r) => r.live).find((s) => /^已提起/.test(s)) ?? null
    return { ok: /^已提起列『串接新版金流 API』/.test(picked ?? ''), detail: `提起播報「${picked}」` }
  })

  // T15(BL-257 (e)):rowMoveActions —— 量測頁 moveMenu 參數切換列 ⋯ 放哪幾項;頁面 data-move-menu 回報實際拿到的參數(拿錯 = 儀器失效,不是元件錯)
  const t15Load = async (tag, menu) => {
    await loadStory(`${tUrl(T_RULES, tag)}${menu ? `&args=moveMenu:${menu}` : ''}`, T_READY)
    const got = await page.evaluate(() => document.querySelector('[data-move-menu]')?.getAttribute('data-move-menu') ?? null)
    return got === (menu ?? 'all') ? null : `量測頁拿到的 moveMenu 是 ${got}(要 ${menu ?? 'all'};網址參數沒有生效)`
  }
  // 打開那一列的 ⋯、讀搬移項(只等選單本身,不等搬移項 —— 弄壞時項目可能一個都沒有,要量得到「沒有」而不是逾時)
  const t15Items = async (id) => {
    const btn = await page.waitForSelector(`[data-data-table-outer] [role="row"][data-sortable-row-id="${id}"] [data-row-move-menu]`, { state: 'visible', timeout: 5000 })
    await btn.hover(); await btn.click()
    await page.waitForSelector('[role="menu"][data-state="open"]', { state: 'visible', timeout: 5000 })
    await settleAfterInteraction(page)
    const kinds = (await tMenuItems()).map((i) => i.kind)
    await page.keyboard.press('Escape'); await page.waitForSelector('[role="menu"]', { state: 'hidden', timeout: 5000 }).catch(() => null)
    return kinds
  }
  const t15Handle = async (id) => {
    const r = tRow(await tState(), id)
    if (!r) return null
    await tHover(r)
    return !!(await page.waitForSelector(`[data-hover-row-index="${r.idx}"]`, { state: 'visible', timeout: 5000 }).catch(() => null))
  }
  await tRun('T15', '對照組|預設(不傳 rowMoveActions):「串接新版金流 API」的 ⋯ 依序是上移、下移、移到…', async () => {
    const bad = await t15Load('T15all'); if (bad) return { instrument: bad }
    const kinds = await t15Items('SHOP-103')
    return { ok: J(kinds) === J(['up', 'down', 'move-to']), detail: `⋯ 裡 ${kinds.join(' / ') || '沒有搬移項'}` }
  })
  await tRun('T15', "rowMoveActions={['move-to']}:⋯ 只剩「移到…」;把手照舊", async () => {
    const bad = await t15Load('T15only', 'move-to-only'); if (bad) return { instrument: bad }
    const h = await t15Handle('SHOP-103'); if (h == null) return { instrument: '找不到 SHOP-103' }
    const kinds = await t15Items('SHOP-103')
    return { ok: h && J(kinds) === J(['move-to']), detail: `把手 ${h ? '有' : '沒有'};⋯ 裡 ${kinds.join(' / ') || '沒有搬移項'}` }
  })
  await tRun('T15', "rowMoveActions={['move-to', 'up', 'down']}:⋯ 照陣列的順序", async () => {
    const bad = await t15Load('T15order', 'move-to-first'); if (bad) return { instrument: bad }
    const kinds = await t15Items('SHOP-103')
    return { ok: J(kinds) === J(['move-to', 'up', 'down']), detail: `⋯ 裡 ${kinds.join(' / ') || '沒有搬移項'}` }
  })
  await tRun('T15', 'rowMoveActions={[]}:每一列都沒有 DS 補的 ⋯;把手照舊', async () => {
    const bad = await t15Load('T15none', 'none'); if (bad) return { instrument: bad }
    const h = await t15Handle('SHOP-103'); if (h == null) return { instrument: '找不到 SHOP-103' }
    const menus = await tMenuRows()
    return { ok: h && menus.length === 0, detail: `把手 ${h ? '有' : '沒有'};有 ⋯ 的列 ${menus.join(' ') || '沒有'}` }
  })
  // 非樹狀模式(BL-296):只傳 onRowReorder 時「移到…」略過(data-table.tsx rowMoveActions 的 treeMove 過濾)——
  //   ['move-to'] 濾完一項都不剩 = DS 不補 ⋯;量測頁 reorderOnly 參數切換,頁面 data-reorder-only 回報實際拿到的參數
  const t15ReorderLoad = async (tag, menu) => {
    await loadStory(`${tUrl(T_RULES, tag)}&args=${menu ? `moveMenu:${menu};` : ''}reorderOnly:!true`, T_READY)
    const got = await page.evaluate(() => [document.querySelector('[data-move-menu]')?.getAttribute('data-move-menu') ?? null, document.querySelector('[data-reorder-only]')?.getAttribute('data-reorder-only') ?? null])
    return J(got) === J([menu ?? 'all', 'true']) ? null : `量測頁拿到的 moveMenu / reorderOnly 是 ${got.join(' / ')}(要 ${menu ?? 'all'} / true;網址參數沒有生效)`
  }
  await tRun('T15', "非樹狀模式(只傳 onRowReorder)× rowMoveActions={['move-to']}:「移到…」略過、一項都不剩 → 每一列都沒有 DS 補的 ⋯;把手照舊", async () => {
    const bad = await t15ReorderLoad('T15reorder', 'move-to-only'); if (bad) return { instrument: bad }
    const h = await t15Handle('SHOP-103'); if (h == null) return { instrument: '找不到 SHOP-103' }
    const menus = await tMenuRows()
    return { ok: h && menus.length === 0, detail: `把手 ${h ? '有' : '沒有'};有 ⋯ 的列 ${menus.join(' ') || '沒有'}` }
  })
  await tRun('T15', '對照組|非樹狀模式 × 預設(不傳 rowMoveActions):「串接新版金流 API」的 ⋯ 是上移、下移(沒有「移到…」)', async () => {
    const bad = await t15ReorderLoad('T15reorderc'); if (bad) return { instrument: bad }
    const kinds = await t15Items('SHOP-103')
    return { ok: J(kinds) === J(['up', 'down']), detail: `⋯ 裡 ${kinds.join(' / ') || '沒有搬移項'}` }
  })

  console.log('\n--- T0–T15 樹狀搬移、點得到的替代路徑、把手只在滑過時出現、產品自己的規則 ---')
  console.log([...passes, ...failures].filter((l) => / T(1[0-5]|[0-9P]) \| /.test(l)).join('\n'))
}
}

if (!SHARD || SHARD.k === 0) await firstHalf()
if (!SHARD || SHARD.k === 1) await secondHalf()
await finishBreaks()
if (!passes.length && !failures.length) failures.push(`✗ 儀器 | 這一片一條都沒量到(${process.argv.slice(2).join(' ')})`)

// I14 第一行規則 / I1-4 進編輯第一行(2026-11-28 擴):量在上方「Output」摘要之後,這裡印出,讓通過的每一條都看得到(不只失敗)
console.log('\n--- I14 每一格第一行同一條線 / I1-4 進編輯第一行不位移 ---')
console.log([...passes, ...failures].filter((l) => / I14 \| | I1-4 \| (sm|md|lg) /.test(l)).join('\n'))
// I50 / I52 每一格第一行中線(2026-12-02):通過的也印 —— 標籤帶量到的字型偏移,CI 紀錄看得出行盒探針有在作用(installLineBoxProbe)
console.log('\n--- I50 / I52 每一格第一行中線(行盒;標籤帶字型偏移)---')
console.log([...passes, ...failures].filter((l) => / I5[02] \| /.test(l) && /第一行中線/.test(l)).join('\n'))

if (failures.length > 0) {
  console.log('\n--- FAILURES ---')
  console.log(failures.join('\n'))
}
// 未驗的獨立帳本:不進通過數、不進失敗數,但一定印出來(靜默跳過 = 覆蓋率在沒有訊號的情況下縮水)
if (unverified.length > 0) {
  console.log(`\n--- 未驗(${unverified.length} 條;環境結構上量不到,不計入通過也不計入失敗)---`)
  console.log(unverified.join('\n'))
}

await browser.close()
await server.stop()
await devStorybookServer?.stop()
if (devStorybookTemp) rmSync(devStorybookTemp, { recursive: true, force: true })

if (failures.length > 0) {
  console.error(`\n✗ ${failures.length} invariant(s) failed. Block commit.`)
  process.exit(1)
}
console.log(`\n✓ ${SHARD ? `第 ${SHARD.k}/${SHARD.n} 片:` : ''}All ${passes.length} invariants pass.${unverified.length ? `(另 ${unverified.length} 條未驗:I17 環境無傳統捲軸,見上方帳本)` : ''}`)
process.exit(0)
