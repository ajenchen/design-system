#!/usr/bin/env node
// @implements packages/design-system/ds-canonical/rules/work-process.md#本機檢查 「的也是沒量到:閘印 INSTRUMENT-FAIL、照樣紅,不算過也不默默放行」 sha:fd0b54ecd656
// @implements-reviewed 2026-12-19: 住處 v23 規格核對必修 1、2(0.1.0-beta.168 wp21)「本機檢查」便宜那句改成「便宜的合計不超過總量上限(每個合回點預期省下的 CI 秒數,先收首輪紅過的步驟)就在包收據本機跑、不因跨包交 CI,超過的交 CI」、重檢查排隊那句改成「工具取的號,號主行程不在了就自動清,手寫號只提醒、不清」;本檔宣告實作的那幾句字沒變、意思沒變,判定不用改
// @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#六之三、Runtime perf budget canonical 「零骨架;內容延遲 p95 ≤ 兩幀(門檻 = max(34ms, 2 × 該機器截圖幀距的中位數))且單列最長 ≤ 3 倍門檻」 sha:e40000e154e3
// @implements-reviewed 2026-12-22: 六之三只加兩條做法與機械閘的 S4:「用指標拖欄寬時,別的列不重畫」、「從畫面量回來的值沒變就不呼叫 setState」、「停住時掛幾列、拖欄寬重畫幾次」,都由捲動成本閘 S4 數;本檔引的句子、門檻與量法都沒變,判定不用改
// @implements-reviewed 2026-12-20: 六之三只改三處說明 —— 色條群組改成「每種對齊一個群組位移」(對齊 data-table.tsx 的 2–4 組)、兩處 AG 數字補「自建的同內容對照頁」與示範頁的套件出處;預算、判準與數字都沒動,本檔判定不用改
// @implements-reviewed 2026-12-20: 六之三這版(BL-723 規格核對 N1)只在「做法」骨架帶節點數那句補「有置右 / 置中欄時各多一個群組」(色條改照欄的對齊);本檔不量節點數,判定不用改
// @implements-reviewed 2026-12-19: 六之三這版(BL-731)只改「零空白不變條件」底下骨架底怎麼畫的說明:「做法」寫明新的結構(新句「一帶只能有一個 `<svg>`、線自己不帶 `transform`」),「已知殘留」補 2026-12-19 的更正(每塊磚的光柵成本與兩處換畫法)。骨架底的結構與位置由表格主閘 S1 守;本檔引的句子、門檻與量法都沒變,本檔判定不用改
// @implements-reviewed 2026-12-19: 六之三這版(第二輪規格核對 N10)只改「元素快取」那一條裡「序位留在鍵裡」這個取捨的理由與數字 —— 改引規格核對者在純表格頁量的數字(不降速在一個影格內;降速 4 倍沒到標竿、列為已知取捨),原本含對話框範例的數字留作補充。本檔引的句子、門檻與量法都沒變,本檔判定不用改
// @implements-reviewed 2026-12-19: 只改出處標示(BL-269:查無原話的改標 AI 推導、找得到原話的補逐字),data-table-scroll-performance.spec.md#六之三、Runtime perf budget canonical 規範字沒變,判定不用改;改到的字:「**列元素快取的鍵不是列物件(2026-12-18,BL-677)**:資料陣列一換,表格引擎重建全部列物件,所以」「是不是同一列」「直接比內容 —— 列資料的身分(`row.original`,命中時再比第一層欄位值)、列在樹裡的位置與子孫(`lib/row-cache-key.ts` `rowStructureSignature`:序位、層級、父列 id、子樹)、同層有沒有可展開的列、可不可以展開與有沒有展開。」「沿用舊元素時它閉包裡是上一輪的列物件,所以列的渲染函式在列物件與格物件上能讀哪些成員由同一支閘逐一列管(`ROW_MEMBER_READS` / `CELL_MEMBER_READS`:只准讀」「每列依賴保證與新列物件相同」「或」「經 `row.table` 即時查」「的成員;多讀一個、把列物件交給沒列管的函式、另取別名 → 紅),白名單上」「每列只讀自己」「的讀法另逐字對照傳進去的是那一列(那一格)自己的 id(`OWN_ID_READS`;BL-678)。」「做法:這一列有沒有被選、哪一格在編輯 / 是格游標 / 在範圍內,是 `rowEl` 的每列依賴(`rowCellStateKey`),不在全表依賴;產品每次重畫現做的 props 不再換掉整張表 —— `tableOptions` 比內容(`lib/render-input-deps.ts`:逐鍵、`state` 往下一層,`on*` 與只在算列模型時才讀的函式不比)、`pinnedLeftColumns` / `pinnedRightColumns` 內容相同就沿用、`onCellCommit` 事件當下才讀、`rowActions` 換身分只讓每列的操作格重跑(傳穩定的參照連這一格都不重跑)、產品的逐列函式(`isRowSelectable` / `getRowAriaLabel` / `getRowHasExtraContent` / `getRowCanDrag` / `getRowDragDisabledReason`)比每一列的答案、不比函式身分(2026-12-19:傳行內函式不再讓整張表掛著的列全部重算;範例」「不可選取的列」「勾一列,真的重算的列元素 12 → 2)。」「**送出一格編輯只重算那一列(2026-12-18,BL-677)**:資料陣列換了、列物件全部重建,資料沒換身分而且位置沒變的列照樣沿用(500 列範例送出一格:真的重算的列元素 93 → 3;時間在證據檔第四節)。」「產品端的條件:改到的列給新物件、沒改到的列沿用原物件(每列都換新物件 = 每列都重算,結果正確、只是沒省到);就地改第一層欄位再傳新陣列照樣重畫,更深一層(欄位裡的物件 / 陣列)就地改比不到;樹狀資料改一個子列時它每一層上層列都要換新物件(那幾列跟著重畫,同層沒改到的兄弟列不重畫);自訂格讀別列的資料(父列、兄弟列)時別列變了這一列不重畫 —— 把那份資料放進這一列的資料,或讓 `columns` 換身分。」「新增 / 刪除一列時位置變了的列(它後面的每一列)仍重算:序位在鍵裡(`aria-rowindex` 與欄的 `accessorFn(row, index)` 都讀它)。」「序位不退出鍵(2026-12-19 判定):把序位拿出鍵的實驗建置,500 列範例新增一列 92.0 → 84.9ms、刪除一列 77.3 → 71.2ms,最多省 6–7ms(其餘在範例的對話框與提示訊息),而自訂格可以經 `row.index` 讀序位、表格偵測不到,退出之後那種格會顯示舊序號 —— 要安全退出得先加新的公開宣告,不值得。」「做法:捲動中的輕量版只給捲動中才掛上的列,畫過完整版的列不降回去(`data-table.tsx` `RowScrollGate`),一次重畫只換進一兩列的慢速捲動(鍵盤捲一列、慢慢滾)新列直接畫完整版、不先畫輕量版停捲再補(2026-12-18,BL-679;`SLOW_SCROLL_MAX_ENTERING_ROWS`,換進三列以上照舊先畫輕量版),只有開始捲動那一刻名片開著的那一列照舊換成輕量版(名片立刻收起;留著的話表格一捲,名片就跟著頭像移到指標底下、把之後的滾輪接走),捲動途中才打開的名片(開啟延遲在捲動中才到)打開的那一刻同樣只換那一列 —— 捲動期間沒有名片開著;格游標框的收起由圖層根節點上的標記決定,不用掛在表格根節點的 `:has()`(`data-table-interaction-layer.tsx` `useCellControlFocusMark`)。」「**機械閘** = `scripts/gates/browser/data-table-scroll-cost.mjs`:R0 每步真的重算的列 ≤ 換列數 + 2、R1 屬性變動、R2 節點增減、R3 commits ≤ 8(固定版本回歸預算:1 次虛擬捲動 + 5 次新列掛載副作用鏈,全在新列;Radix Tooltip / Checkbox 的 ref-state 可 batching,ref → 量測有先後依賴不能併)、**R4 單步內舊列裡被碰到的元件 fiber(含 bailout)最大值 ≤ 12(實測 0;舊列 = 步前就存在且不是最近 2 步內掛載的列,新列的掛載副作用鏈會跨到下一步的量測窗)、R5 表頭 ≤ 4(實測 0)**(fiber 歸因,React DevTools 同法;PerformedWork 會漏算」「執行了但 bailout」「所以另計 touched;逐步最大值不是平均;計數器丟例外即紅)、**R6 單列操作只重畫那一列:真的用滑鼠勾一列、點一格進編輯、送出一格編輯(最上層、沒有子列的列;2026-12-18,BL-677),真的重算的列元素各 ≤ 3(一列的左 / 中 / 右三段;量到 0、沒進編輯或格裡的字沒變 = 儀器失效);試算表範例另量三步(2026-12-18,BL-678)—— 方向鍵在畫面內移格游標、Shift+方向鍵拉範圍、Shift+點格,每一步真的重算的列元素 ≤ 答案變了的列數 × 段數(答案 = 這一列哪幾格在範圍裡、格游標在不在這一列,步前步後各從畫面讀一次),畫面要到那一步該有的樣子(游標到下一列 / 範圍蓋到該蓋的格)而且不得帶出捲動;同一趟跑對照組:拿掉」「格層級狀態」「那一項每列依賴後再拉一次範圍,同一套判定必須紅(列不重畫、範圍底色停在舊的樣子)**、**S1 鍵盤捲一列只動換進來的那一列:試算表範例用方向鍵把格游標移出可視範圍按 4 下,按下之前就掛著的列節點增刪 0 筆、單次樣式重算 ≤ 300 個元素、新換進來的列掛上之後它裡面的節點增刪 0 筆(= 直接畫完整版,沒有先畫輕量版停捲再換;2026-12-19)(同一趟跑三個對照組:表格根節點加回 `:has()` 規則必須超標、捲動時在舊列裡加減一個節點必須數得到、把」「慢速捲動新列直接畫完整版」「關掉必須數得到新列裡的增刪;捲動盒沒動或沒看到新節點 = 儀器失效)**、**S2 名片開著時開始捲動只換那一列:滑到頭像等名片打開後用滾輪捲,名片 1000ms 內收起而且那一列換成輕量版、收起後滾輪照常捲動表格、別列的頭像節點不換(名片沒打開或捲動盒沒動 = 儀器失效)**、**S3 名片正要開時慢慢捲,捲動期間名片不打開:滑到頭像後立刻用滾輪連續慢捲 1500ms(每 25ms 一小步、來回 1px,淨往下慢慢移,指標一直在同一個頭像上),捲動期間名片不打開、緊接著再滾兩格表格多捲 150px 以上(名片打開的那一趟,打開之前相鄰兩次捲動隔了 140ms 以上 = 中途停過,那一趟不算、重量;連 3 趟都這樣、滑到時指標底下不是有名片的頭像、慢捲結束時指標已經不在頭像上或慢捲的捲動不到 10 次 = 儀器失效)**、1px 步進 gBCR;`--selftest` = 預算歸零必紅 + 正向對照組(點全選 → 表頭與舊列都必須量到 render)。」「**零空白不變條件(2026-09-12;user 2026-09-12 原話(逐字)」「我認為任何情境」「理想」「上都不應該看到空白，但也不應該為了達成此目的而讓體驗和互動卡頓」「(登記簿 UD-H10);」「確認,改 data-table.tsx」「是轉述,查無原話 —— 2026-12-19 改標 AI 推導,BL-269)**:**送出的任何一幀,中央捲動區都不得有任何一帶是空的** —— 而且**不得為了達成它而讓幀距或長工變差**。」
// @implements-reviewed 2026-12-19: 六之三這版(規格核對後)加三件 —— 「元素快取」那一條補「產品的逐列函式比每一列的答案、不比函式身分」;序位留在鍵裡那一句由待辦改成不退出鍵的判定與數字;機械閘 S1 加第三件(新換進來的列掛上之後它裡面的節點增刪 0 筆)與第三個對照組。本檔引的句子、門檻與量法都沒變,本檔判定不用改
// @implements-reviewed 2026-12-18: 六之三這版(BL-677 / BL-678 / BL-679)在元素快取那一條加一段「列元素快取的鍵不是列物件(2026-12-18,BL-677)」、把資料一換掛著的列全部重算的舊句改成「送出一格編輯只重算那一列(2026-12-18,BL-677)」與產品端條件、加「一次重畫只換進一兩列的慢速捲動(鍵盤捲一列、慢慢滾)新列直接畫完整版、不先畫輕量版停捲再補」,機械閘 R6 加「試算表範例另量三步(2026-12-18,BL-678)」與送出一格編輯;這幾句由列快取閘與捲動成本閘守,本檔引的句子、門檻與量法都沒動,判定不用改
// @implements-reviewed 2026-12-13: 六之三這版(BL-011 第 1 步)只把「元素快取」那一條的 v8 寫法改成 v9(新字「`table.store.state`(v8 `table.getState()`)」);門檻、量法與零空白目的地都沒變,本檔判定不用改
// @implements-reviewed 2026-12-17: 六之三這版只把三段歷史紀錄逐字搬到 governance/planning/2026-12-17-bl011-scroll-performance-evidence.md,原處各留一段索引(新字「同一輪量到、但沒有採用的三條(2026-09-10,三容器結構)與當時的根因」「出殼的判準(2026-09-11;列殼已停用,判準不再作用)」);本檔引的句子、門檻與量法一字未改,判定不用改
// @implements-reviewed 2026-12-17: 六之三同一天再加一段「單列操作只重畫那一列(2026-12-17,BL-011)」與機械閘的 R6(勾一列 / 編一格只重算那一列,由列快取閘與捲動成本閘守);本檔引的句子、門檻與量法都沒動,判定不用改
// @implements-reviewed 2026-12-17: 六之三同一天第三次改:加一段「鍵盤捲一列只動換進來的那一列(2026-12-17,BL-011)」與機械閘的 S1(由捲動成本閘守),「單列操作只重畫那一列」的毫秒數改成指到證據檔;本檔引的句子、門檻與量法都沒動,判定不用改
// @implements-reviewed 2026-12-17: 六之三同一天第四、五、六次改:第四次加「只有開始捲動那一刻名片開著的那一列照舊換成輕量版」與機械閘的 S2,第五次再補一句「捲動途中才打開的名片(開啟延遲在捲動中才到)打開的那一刻同樣只換那一列 —— 捲動期間沒有名片開著」、472 / 1682 兩個數字標明起點是哪一個提交,機械閘加 S3(名片正要開時慢慢捲,由捲動成本閘守),第六次把 S3 的儀器條件改成「名片打開的那一趟,打開之前相鄰兩次捲動隔了 140ms 以上 = 中途停過」(名片沒打開的那一趟不看間隔);本檔引的句子、門檻與量法都沒動,判定不用改
// Sample actual PNG content availability during native inertial scroll inputs.
//
// 開 story 的等待(2026-09-25,M37):原本是 goto(load) + 等 [data-datatable-hscroll] 出現 + **固定睡 1800ms** 當
// 「表格已渲染穩定」的代理。現在改用 lib/launch-browser.mjs 的 openStory(全部瀏覽器閘共用的唯一實作):等 Storybook
// 回報渲染完成、render-health、被量的列本身出現、版面連續靜止 SETTLE_FRAMES 個影格才開始量。等不到 = 儀器失效
// (點名 story、附同源 404,exit 1)—— 不是表格的裁決。父程序只接受**本次執行、本次嘗試**寫的 summary.json
// (以 run nonce + attempt 認身分,不以「路徑上剛好有一份」認):子程序沒寫出 summary 就是沒量到,不得拿上一次執行
// 留在同一個 --out 的舊 summary 去判「停頓 → 重跑」或「慢機器判準 → 綠」。
import { launchBrowser, openStory, StoryRenderInstrumentError } from "../../lib/launch-browser.mjs";
import { dtVisibleBand } from '../../lib/data-table-visible-band.mjs'
import { MAX_ATTEMPTS as SHARED_MAX_ATTEMPTS, retryBackoffMs, EXTENSION_COOLDOWN_MS, deadlineMsFromEnv, extensionRoundPlan, attemptFits, STALL_FRACTION } from "../../lib/scroll-perception-budget.mjs";
import fs from "node:fs";
import path from "node:path";
import { PNG } from "pngjs";
import { startA11yStaticServer } from "../../lib/a11y-static-server.mjs";
import { startTrace, summarizeTrace, findMark, captureGapDiagnosis, TraceInstrumentError } from "../../lib/cdp-trace-summary.mjs";
import {
  analyzeContent,
  quantileSummary as quant,
  slowMachineVerdict,
} from "../../lib/data-table-content-metrics.mjs";
const arg = (n, d) =>
  process.argv.find((x) => x.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d;
const dir = arg("static", process.env.DT_STATIC ?? "storybook-static"),
  out = arg("out", "tmp/data-table-scroll-perception"),
  peak = +arg("peak", "3000"),
  dpr = +arg("dpr", "1"),
  profile = arg("profile", "inertia"),
  markers = arg("markers", "on") === "on";
fs.mkdirSync(out, { recursive: true });
// **每次嘗試各存一份**(2026-11-16,A25):原本每次重試覆寫同一個 --out —— summary.json / raw.json 只剩最後一次,
// frame-NNNN.png 只覆寫同編號,前幾次多出來的編號會殘留,artifact 裡混著不同次嘗試的幀。現在子程序寫進 `<out>/attempt-N/`
// (診斷趟寫 `<out>/diagnostic/`),父程序另寫 `<out>/attempts.json`(每次的擷取幀數、截圖時間戳、缺口),並把最後一次的
// summary.json 複製回 `<out>/summary.json`(既有讀者,例:test-data-table-scroll-perception.mjs,不必改)。
const attemptEnv = process.env.DT_PERCEPTION_ATTEMPT;
const attemptDirOf = (a) => path.join(out, a === "diag" ? "diagnostic" : `attempt-${a}`);
const runOut = attemptEnv ? attemptDirOf(attemptEnv) : out;
fs.mkdirSync(runOut, { recursive: true });
// 開 story 後要求版面連續靜止幾個影格才開始量(以影格計:慢機器 / 節流下只會等久一點,不會提早開始)
const SETTLE_FRAMES = 10;
// ── 停頓重跑(2026-09-10,fa4fea16 讀回):共享 runner 偶發 ≥ 100ms 的主執行緒停頓,合成器一次跳過整個視窗(單一 scroll 事件 ≥ 視窗高,
// 實測 526 / 467px)。那一跑量到的殼與延遲是「整窗跳轉」的設計反應(任何版本含 R17 都會先出殼),不是一般速度的證據。
// 偵測到整窗跳轉就重跑(每次全新頁面);全部都停頓才紅並指名原因。父程序只負責重跑,量測程式碼本身不變。
// 次數 3 → 5(2026-09-11):dpr2 的每張 PNG 是 dpr1 的四倍畫素,編碼一慢就踩到 100ms 送幀缺口門檻;
// c34e035c 的 dpr2 job 連三次都是 104 / 104 / 123ms(其餘覆蓋率全部正常:輸入區間 99%、行程 100%、首尾偏移準確),
// 這是 runner 擷取跟不上,不是表格。**門檻一格都沒放寬**,只是多給幾次機會;真的每次都缺口照樣紅。
// 冷卻後再一輪(2026-11-17,A26):一輪全部作廢(整窗跳轉、沒有一次擷取有效 → 原本直接 INSTRUMENT-FAIL)時,呼叫端有給截止時刻
// (DT_PERCEPTION_DEADLINE_EPOCH)而且放得進,就冷卻 30 秒、同一步再跑一輪;沒給 / 放不進照舊紅。判準一格不動。
// 結束碼契約(與檔頭「儀器失效 … exit 1」一致):表格未過 = 1;儀器失效(story 沒渲染完成 / 沒有本次 summary / 全部作廢)也是 1。
// 機讀分辨靠印出的 INSTRUMENT-FAIL 標記(story 沒渲染完成、全部作廢、每次都送幀缺口三條會印;lib/launch-browser.mjs INSTRUMENT_FAIL_MARKER 的說明),
// 送幀缺口那條 0.1.0-beta.168 wp21 才補上:原本只寫「(不是表格)」沒有標記,ci-instrument-rerun 不接,5 支 run 的 handles (a) 片直接紅(ci-red-rootcause-168.md);
// 帶標記後由它在另一台 runner 重跑一次,判準不動、再紅照樣紅(work-process.md「本機檢查」量不到 ≠ 通過;M37 第八個形狀)。
// 不靠結束碼;對照組另以 summary 的 captureCoverageValid 分辨。
if (!process.env.DT_PERCEPTION_ATTEMPT) {
  const { spawnSync } = await import("node:child_process");
  let code = 1;
  const attempts = [];
  const MAX_ATTEMPTS = SHARED_MAX_ATTEMPTS; // 共用 lib/scroll-perception-budget.mjs,不再各寫一份
  // 本次執行的身分:子程序把它寫進 summary.json,父程序只認這一份(同一個 --out 可能留著上一次執行的 summary)
  const RUN_NONCE = `${process.pid}-${Date.now()}`;
  // 送幀缺口門檻同樣要跟機器走(2026-09-11):50ee1d3b 那一跑五次的最長缺口是 114/110/116/103/109ms,
  // 全部只差門檻 100ms 一點點,而同一個 job 裡固定工作量的對照組顯示那台 runner 比校準點慢 ~40%。
  // 門檻依量到的 dpr 決定(captureGapLimitMs,唯一住處 lib/data-table-content-metrics.mjs:dpr1 100ms / dpr2 130ms);`DT_PERCEPTION_GAP_MS` 只剩本機覆寫。
  // 這條是**擷取有效性**判定,不是表格的品質判定 —— 放寬它不會放過任何表格的回歸,
  // 而其餘覆蓋率守衛(≥10 幀、≥10 個解碼位置、涵蓋 90% 輸入區間與行程、首尾偏移準確)一條都沒動。
  // 每次嘗試的證據(attempts.json):擷取幀數、截圖時間戳、缺口分布 —— 「送幀缺口」紅的時候,每一次都看得到
  const attemptLog = [];
  const writeAttempts = () => fs.writeFileSync(path.join(out, "attempts.json"), JSON.stringify({ run: RUN_NONCE, attempts: attemptLog }, null, 1));
  let finalCaptureGap = false;
  // 冷卻後再一輪(lib/scroll-perception-budget.mjs extensionRoundPlan;A26):一輪全部作廢而走到 INSTRUMENT-FAIL 時,
  // 截止時刻(DT_PERCEPTION_DEADLINE_EPOCH)放得進才把上限加一輪。判準與第一輪逐字相同,只是多量幾次。
  let limit = MAX_ATTEMPTS;
  let extended = false;
  const deadlineMs = deadlineMsFromEnv();
  const wallMs = []; // 每次嘗試的牆鐘(spawn → 子程序結束;CI 上收尾常多 ~30 秒,估延長輪要用真的數字)
  const slowestMs = () => Math.max(...wallMs);
  for (let attempt = 1; attempt <= limit; attempt++) {
    const inRound = extended ? attempt - MAX_ATTEMPTS : attempt;
    fs.rmSync(attemptDirOf(String(attempt)), { recursive: true, force: true });
    const spawnedAt = Date.now();
    const r = spawnSync(process.execPath, process.argv.slice(1), {
      stdio: "inherit",
      env: { ...process.env, DT_PERCEPTION_ATTEMPT: String(attempt), DT_PERCEPTION_RUN: RUN_NONCE },
    });
    wallMs.push(Date.now() - spawnedAt);
    code = r.status ?? 1;
    let summary = null;
    try {
      summary = JSON.parse(fs.readFileSync(path.join(attemptDirOf(String(attempt)), "summary.json"), "utf8"));
    } catch {}
    if (summary && summary.run === RUN_NONCE && summary.attempt === attempt) {
      fs.copyFileSync(path.join(attemptDirOf(String(attempt)), "summary.json"), path.join(out, "summary.json"));
      attemptLog.push({ attempt, round: extended ? 2 : 1, wallMs: wallMs.at(-1), exit: r.status, castFrames: summary.castFrames, frameIntervalMs: summary.frameIntervalMs, captureCoverageValid: summary.captureCoverageValid,
        reasons: summary.captureCoverage?.reasons ?? [], maxActiveGapMs: summary.captureCoverage?.maxActiveGapMs ?? null, maxActiveWallGapMs: summary.captureCoverage?.maxActiveWallGapMs ?? null, longestGap: summary.longestActiveGap ?? null,
        castGapsMs: summary.castGapsMs ?? null, stalled: summary.stalled, maxScrollEventJumpPx: summary.maxScrollEventJumpPx, castTs: summary.castTs ?? null });
    } else attemptLog.push({ attempt, round: extended ? 2 : 1, wallMs: wallMs.at(-1), exit: r.status, summary: "沒有本次的 summary.json(儀器失效)" });
    writeAttempts();
    if (summary && (summary.run !== RUN_NONCE || summary.attempt !== attempt)) summary = null;
    if (!summary) {
      // 沒量到 ≠ 停頓、也 ≠ 通過:子程序沒寫出本次的 summary(story 沒渲染完成 / 中途崩潰),訊息已由子程序印出
      console.log(`✗ 第 ${attempt} 次沒有產出本次的 summary.json(子程序 exit ${r.status ?? r.signal})—— 儀器失效:沒量到,不是表格的裁決,不重跑`);
      code = code || 1;
      break;
    }
    attempts.push(summary);
    // 擷取送幀缺口(2026-09-10,6fa90a71 讀回):bursts dpr1 在 runner 上零殼零白零延遲,唯一紅是 captureCoverage
    // 「active PNG gap exceeds 100 ms」(單一缺口 128ms,其餘 155 幀連續)—— CDP screencast 在共享 runner 上偶發漏送幾幀,
    // 那一跑對表格什麼都證明不了,與整窗跳轉同一類「儀器這次量不到」,同樣重跑;三次都缺口才紅並指名原因。
    const captureGap = summary && summary.captureCoverageValid === false &&
      Array.isArray(summary.captureCoverage?.reasons) && summary.captureCoverage.reasons.length > 0 &&
      summary.captureCoverage.reasons.every((r) => /active PNG gap|fewer than 10 active PNGs|PNGs cover less than 90% of the input interval/.test(r));
    // 重跑前退避(lib/scroll-perception-budget.mjs 的 retryBackoffMs,父行程逾時同一份推導;延長輪從 1.5s 重新起算);只是重跑節奏,不改任何判準。
    const backoffMs = retryBackoffMs(inRound);
    const wantRetry = (summary.stalled || captureGap) && attempt < limit;
    // 延長輪每次重跑前再對一次截止:放不進就停在這裡、用目前為止的嘗試下判定(第一輪照舊不看截止)
    const fits = !extended || attemptFits({ nowMs: Date.now(), deadlineMs, slowestAttemptMs: slowestMs(), backoffMs });
    if (wantRetry && fits) {
      console.log(
        summary.stalled
          ? `runner 停頓造成整窗跳轉(單一 scroll 事件 ${summary.maxScrollEventJumpPx}px ≥ 視窗 ${summary.setup?.rect?.height}px 的 ${summary.stallFraction === 1 ? "整個" : "3/4"}),第 ${attempt}/${limit} 次作廢,重跑`
          : `runner 送幀缺口(${summary.captureCoverage.reasons.join("; ")};畫面在捲動卻沒擷取到的時間最長 ${Math.round(summary.captureCoverage.maxActiveGapMs ?? 0)}ms、兩張擷取幀之間最長 ${Math.round(summary.captureCoverage.maxActiveWallGapMs ?? 0)}ms),第 ${attempt}/${limit} 次作廢,重跑`
      );
      console.log(`  ↷ 退避 ${backoffMs}ms 再重跑`);
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, backoffMs);
      continue;
    }
    if (wantRetry) console.log(`  延長輪第 ${inRound} 次之後,下一次(退避 ${backoffMs}ms + 最慢一次 ${Math.round(slowestMs() / 1000)}s)放不進截止 —— 停在第 ${attempt} 次下判定`);
    if (summary?.stalled) {
      // 三次都停頓 = 這台機器現在跟不上這個速度(9f22cc1c:runner 上 4500 dpr1 三次單步 435 / 421 / 460px,殼 11 / 16 / 6 幀)。
      // 那就是 AD62 列殼判準設計要處理的「慢機器極速捲動」:允許先出殼,但**不得留白**、擷取要有效、輸入要完整;
      // 用慢機器判準判這一跑,而不是宣稱「量不到」然後紅(對照:fast-scroll 閘對慢機器的斷言也是白區 / 補齊,不是零殼)。
      // 三次各是全新頁面;擷取有缺口的那幾次對「有沒有留白」什麼都說不了,取有效擷取的那一次當證據(75d33696:前兩次有送幀缺口、第三次擷取有效)
      // 判準本體 = lib 的 slowMachineVerdict(零空白 / 擷取有效 / 輸入完整 / 靜止後補齊);掃過視窗沒來得及補齊的列不算
      //(4ec7eb19 讀回:凍結 240ms 後一次跳 539px,列只在視窗待 90ms 就被捲走 → 舊判準的 unresolved = 0 把機器凍結算成表格)
      const validAttempts = attempts.filter((x) => x.captureCoverageValid);
      const verdicts = validAttempts.map((x) => slowMachineVerdict(x));
      const slowOk = validAttempts.length > 0 && verdicts.every((v) => v.ok);
      const stalledN = attempts.filter((x) => x.stalled).length;
      // 一輪全部作廢、一次有效擷取都沒有 → 先看截止前放不放得進「冷卻後再一輪」(A26);放得進就再量,判準一格不動
      let extensionNote = "";
      if (validAttempts.length === 0 && !extended) {
        const plan = extensionRoundPlan({ nowMs: Date.now(), deadlineMs, slowestAttemptMs: slowestMs() });
        if (plan.go) {
          console.log(`↷ ${attempts.length} 次全部作廢(整窗跳轉 ${stalledN} 次${attempts.length > stalledN ? `、送幀缺口 ${attempts.length - stalledN} 次` : ""})且沒有一次擷取有效:冷卻 ${EXTENSION_COOLDOWN_MS / 1000}s 後同一步再跑一輪(最多 ${MAX_ATTEMPTS} 次;估 ${Math.round(plan.estMs / 1000)}s,距截止 ${Math.round((deadlineMs - Date.now()) / 1000)}s)—— 判準不變`);
          Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, EXTENSION_COOLDOWN_MS);
          extended = true;
          limit += MAX_ATTEMPTS;
          continue;
        }
        extensionNote = { "no-deadline": "沒有截止時刻(DT_PERCEPTION_DEADLINE_EPOCH)= 不知道會不會超時,不延長", "no-estimate": "估不出一次要多久,不延長", budget: `冷卻後再一輪估 ${Math.round(plan.estMs / 1000)}s,截止前放不進,不延長` }[plan.why] ?? plan.why;
      } else if (extended) extensionNote = `已冷卻後再跑一輪(第 ${MAX_ATTEMPTS + 1}–${attempts.length} 次)`;
      // 一次有效擷取都沒有 → 慢機器判準沒有東西可判:這是儀器(runner)這段時間量不到,不是表格「未過」(M37:沒觀察到 ≠ 沒發生)。
      // 仍然紅(required job 不能把量不到讀成綠),但訊息要指名是儀器,不指控產品。
      if (validAttempts.length === 0) console.log(`✗ INSTRUMENT-FAIL:${attempts.length} 次全部作廢(整窗跳轉 ${stalledN} 次:${attempts.map((x) => x.maxScrollEventJumpPx).join(" / ")}px)且沒有一次擷取有效 —— runner 這段時間跟不上 ${summary.peak}px/s,慢機器判準沒有可判的樣本;不是表格的裁決,要重跑(${extensionNote})`);
      else console.log(
        `${slowOk ? "✓" : "✗"} ${attempts.length} 次都作廢(整窗跳轉 ${stalledN} 次):這台機器目前跟不上 ${summary.peak}px/s,改以慢機器判準判定 —— ` +
          `擷取有效的 ${validAttempts.length} 次全部零空白、輸入完整、靜止後補齊 ${slowOk ? "✓" : "✗"}` +
          (slowOk ? "" : `;未過:${verdicts.flatMap((v) => v.reasons).join(" / ")}`) +
          `(殼 ${attempts.map((x) => x.pixelShellFrames).join(" / ")} 幀與掃過視窗未補齊的列 ${attempts.map((x) => x.unresolved?.length ?? 0).join(" / ")} 是慢機器的「先出殼不留白」,不在判準內)`
      );
      code = slowOk ? 0 : 1;
    } else if (captureGap) { finalCaptureGap = true; console.log(`✗ INSTRUMENT-FAIL:${attempts.length} 次都碰到擷取送幀缺口:這台機器目前擷取不完整(不是表格);各次最長缺口 ${attempts.map((x) => Math.round(x.captureCoverage?.maxActiveGapMs ?? 0)).join(" / ")}ms`); }
    break;
  }
  // **送幀缺口紅的時候多跑一趟不計分的追蹤診斷**(2026-11-16,A25;data-table-scroll-performance.spec.md「dpr1 擷取缺口判定表」):
  // 最長缺口那段時間裡合成器有沒有照常出幀(DrawFrame)、主執行緒有沒有長工 —— 分辨「產品沒畫」與「截圖被搶不到 CPU」。
  // 這一趟開了 Tracing(有開銷),所以**不改 exit code**,只印判定與存證據(`<out>/diagnostic/`)。`DT_PERCEPTION_DIAG=off` 關掉。
  if (finalCaptureGap && process.env.DT_PERCEPTION_DIAG !== "off") {
    console.log("↷ 追蹤診斷(不計分):重跑一趟並收 CDP Tracing,看最長送幀缺口那段時間合成器與主執行緒在做什麼");
    fs.rmSync(attemptDirOf("diag"), { recursive: true, force: true });
    spawnSync(process.execPath, process.argv.slice(1), {
      stdio: "inherit",
      env: { ...process.env, DT_PERCEPTION_ATTEMPT: "diag", DT_PERCEPTION_RUN: RUN_NONCE, DT_PERCEPTION_TRACE: "1" },
    });
    try {
      const d = JSON.parse(fs.readFileSync(path.join(attemptDirOf("diag"), "summary.json"), "utf8"));
      attemptLog.push({ attempt: "diag", castFrames: d.castFrames, maxActiveGapMs: d.captureCoverage?.maxActiveGapMs ?? null, longestGap: d.longestActiveGap ?? null, traceDiagnosis: d.traceDiagnosis ?? null });
      writeAttempts();
      const v = d.traceDiagnosis;
      const text = { "capture-starved": "合成器照常出幀、主執行緒沒有長工 → 截圖被搶不到 CPU(量具問題,不是表格)", "main-thread-stall": "合成器也斷、主執行緒有長工 → 主執行緒停頓", "compositor-stall": "合成器也斷、主執行緒沒有長工 → 合成 / 光柵停頓(結構成本)", "main-busy-but-drawing": "合成器照常出幀、但主執行緒有長工", "no-data": "缺口前後一張合成幀都沒收到 → 儀器沒看到,不下結論" };
      console.log(v ? `  診斷:最長缺口 ${Math.round(d.longestActiveGap?.gapMs ?? NaN)}ms 期間 DrawFrame ${v.drawFramesInGap} 張(最大間隔 ${Number.isFinite(v.maxDrawGapMs) ? v.maxDrawGapMs.toFixed(1) : "-"}ms)、主執行緒長工 ${v.mainLongTasks} 個 → ${text[v.verdict] ?? v.verdict};忙碌 ms ${JSON.stringify(d.traceBusy ?? {})}` : `  診斷:這一趟沒有追蹤結果(${d.traceError ?? "沒有缺口可診斷"})`);
    } catch { console.log("  診斷:追蹤趟沒有寫出 summary.json(儀器失效,不影響判定)"); }
  }
  process.exit(code);
}
// 從本次獨佔的建置快照供檔(lib/a11y-static-server.mjs),不再讀活的 storybook-static —— 2026-09-24 別的 agent 同時 build-storybook 清空目錄,導致本機誤紅。
const server = await startA11yStaticServer({ rootDirectory: dir, defaultFile: "iframe.html" });
process.once("exit", (code) => {
  if (code && server.notFound.length) console.error("同源 404:", [...new Set(server.notFound)].join(", "));
});
let browser;
try {
  browser = await launchBrowser({ ignoreDefaultArgs: ["--hide-scrollbars"] });
  const page = await browser.newPage({
    viewport: { width: 1203, height: +arg("height", "592") },
    deviceScaleFactor: dpr,
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => {
    window.__r17 = {
      commits: 0,
      renders: [],
      scrolls: [],
      frames: [],
      mutations: [],
      on: false,
    };
    const renderers = new Map();
    window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
      supportsFiber: true,
      renderers,
      inject(r) {
        renderers.set(1, r);
        return 1;
      },
      onCommitFiberRoot() {
        window.__r17.commits++;
      },
      onCommitFiberUnmount() {},
      onPostCommitFiberRoot() {},
      checkDCE() {},
      on() {},
      off() {},
      emit() {},
      sub() {
        return () => {};
      },
    };
  });
  const cdp = await page.context().newCDPSession(page);
  // --cpu-throttle=<rate>:本機重現慢機器(與 fast-scroll / scroll-cost 同一機制);不當 CI 閘(節流不可跨機器校準,AD62)
  if (arg("cpu-throttle")) await cdp.send("Emulation.setCPUThrottlingRate", { rate: +arg("cpu-throttle") });
  await openStory(
    page,
    `${
      server.origin
    }/iframe.html?id=design-system-components-datatable-展示--roadmap-all-in-one&viewMode=story&${arg(
      "query",
      ""
    )}`,
    {
      waitFor: "[data-datatable-hscroll] [data-row-index]",
      settleFrames: SETTLE_FRAMES,
      notFound: server.notFound,
      // --cpu-throttle 節流下冷啟動慢數倍:上限放寬,成功與否仍由訊號本身決定
      timeoutMs: 60_000,
      settleTimeoutMs: 30_000,
    }
  );
  const setup = await page.evaluate(
    ({ markers, sabotage, sabotageSince, band }) => {
      const S = window.__r17,
        cb = document.querySelector("[data-datatable-hscroll]");
      cb.scrollTop = 0;
      // 2026-11-05(待辦總帳 Q2b):捲動盒同時裝著黏頂表頭與兩側釘選面板 —— 列只取中央面板裡的(修前捲動盒就是中央面板),
      // 量測框 = 看得見的列帶 ∩ 中央區(band,lib/data-table-visible-band.mjs;兩代結構同一個答案)。
      // 2026-12-14(BL-011 照 AG 37):中央區不再是**一個**面板 —— 每列一個列元素、各自一條中央 lane(`[data-datatable-panel="center"]`
      // 每列一個,第一個還可能是沒有列的骨架帶)。列一律逐列判「所屬面板是中央」:最近的 [data-datatable-panel] 是 center,
      // 或沒有任何面板(修前捲動盒自己就是中央面板)。三代結構同一個答案。
      const centerRows = () => [...cb.querySelectorAll("[data-row-index]")].filter((r) => {
        const p = r.closest("[data-datatable-panel]");
        return !p || p.getAttribute("data-datatable-panel") === "center";
      });
      const cbRect = cb.getBoundingClientRect();
      const rect = band
        ? { x: band.centerLeft, y: band.top, width: band.centerRight - band.centerLeft, height: band.bottom - band.top }
        : { x: cbRect.x, y: cbRect.y, width: cb.clientWidth, height: cb.clientHeight },
        rw = centerRows()[0].getBoundingClientRect();
      S.cb = cb;
      S.on = true;
      S.started = performance.now();
      S.initialCommits = S.commits;
      const ids = new WeakMap();
      let seq = 0;
      const nodeId = (e) => {
        if (!ids.has(e)) ids.set(e, ++seq);
        return ids.get(e);
      };
      // 標記放在中央區看得見那一塊的右緣內 48px;寫進列的是**相對於列左緣**的位置(中央列的左緣 = 中央面板左緣,scrollLeft = 0)
      const markerX = rect.x + rect.width - 48 - rw.left;
      const mark = () => {
        if (!markers) return;
        for (const row of centerRows()) {
          const code =
            (+row.dataset.rowIndex + 1) * 2 +
            (row.hasAttribute("data-row-shell") ? 1 : 0);
          const existing = row.querySelector("[data-r17-code]");
          if (existing?.dataset.r17Code === String(code)) continue;
          const bits = [
            1,
            0,
            1,
            0,
            ...Array.from({ length: 16 }, (_, i) => (code >> i) & 1),
          ];
          const m = existing ?? document.createElement("span");
          m.dataset.r17Code = String(code);
          m.setAttribute("aria-hidden", "true");
          m.style.cssText = `position:absolute;pointer-events:none;z-index:8;left:${markerX}px;top:0;bottom:1px;width:40px;contain:strict;background:linear-gradient(to right,${bits
            .map(
              (b, i) =>
                `${b ? "rgb(255,0,255)" : "rgb(0,255,255)"} ${i * 5}% ${
                  (i + 1) * 5
                }%`
            )
            .join(",")})`;
          if (!existing) row.append(m);
        }
      };
      const obs = new MutationObserver((rs) => {
        if (!S.on) return;
        const t = performance.now();
        for (const r of rs)
          if (r.type === "attributes")
            S.mutations.push({
              t,
              index: r.target.dataset.rowIndex,
              attr: r.attributeName,
              value: r.target.getAttribute(r.attributeName),
            });
        mark();
      });
      obs.observe(cb, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeFilter: ["data-row-shell", "data-row-index", "data-hovered"],
      });
      mark();
      if (sabotage !== "off") {
        // 對照組:新掛上的中央列,內容延遲 160ms 才出現。
        // 延遲從「這一列進到看得見的列帶」起算(sabotageSince = "visible",預設),不從掛上那一刻起算:
        // 表格在捲動方向那一側預掛 10 列(2026-12-17 到 2026-12-20 是 20 列)(data-table-scroll-performance.spec.md「預掛緩衝」),新列掛上時還在畫面外數百 px,
        // 從掛上起算的 160ms 在它進畫面前就過完了 —— 像素上什麼都沒延遲,對照組量不到自己造的故障
        //(0.1.0-beta.168 整合分支 CI 49907116669:meta-test「Actual delayed PNG content must be detected」紅;預掛 20 列 × 列高 40px
        //  = 800px,對照組速度 1500px/s 要 533ms 才到)。"mount" 保留舊起算點,只給兩面對照用。
        const hideRow = (row) => {
          if (sabotage === "on") row.dataset.rowShell = "";
          for (const c of row.querySelectorAll('[role="cell"],[role="gridcell"]'))
            c.style.visibility = "hidden";
          if (sabotage === "on")
            row.querySelector("[data-r17-code]")?.remove();
        };
        const showRowLater = (row) =>
          setTimeout(() => {
            if (sabotage === "on") row.removeAttribute("data-row-shell");
            for (const c of row.querySelectorAll('[role="cell"],[role="gridcell"]'))
              c.style.visibility = "";
            if (sabotage === "on")
              row.querySelector("[data-r17-code]")?.remove();
          }, 160);
        const inBand = (row) => {
          const r = row.getBoundingClientRect();
          return r.bottom > rect.y && r.top < rect.y + rect.height;
        };
        const waiting = new Set();
        const watch = () => {
          for (const row of waiting) {
            if (!row.isConnected) waiting.delete(row);
            else if (inBand(row)) { waiting.delete(row); showRowLater(row); }
          }
          requestAnimationFrame(watch);
        };
        if (sabotageSince !== "mount") requestAnimationFrame(watch);
        new MutationObserver(() => {
          for (const row of centerRows())
            if (!row.hasAttribute("data-r17-sab")) {
              row.dataset.r17Sab = "";
              hideRow(row);
              if (sabotageSince === "mount" || inBand(row)) showRowLater(row);
              else waiting.add(row);
            }
        }).observe(cb, { childList: true, subtree: true });
      }
      cb.addEventListener(
        "scroll",
        () => S.on && S.scrolls.push({ t: performance.now(), y: cb.scrollTop }),
        { passive: true }
      );
      const sample = (t) => {
        if (!S.on) return;
        S.frames.push({
          t,
          epoch: performance.timeOrigin + t,
          y: cb.scrollTop,
          commits: S.commits,
          rows: centerRows().map((e) => {
            const b = e.getBoundingClientRect();
            return {
              index: +e.dataset.rowIndex,
              id: nodeId(e),
              shell: e.hasAttribute("data-row-shell"),
              top: b.top,
              bottom: b.bottom,
              visible: b.bottom > rect.y && b.top < rect.y + rect.height,
            };
          }),
        });
        requestAnimationFrame(sample);
      };
      requestAnimationFrame(sample);
      return {
        x: rect.x + rect.width / 2,
        y: rect.y + rect.height / 2,
        rect: {
          x: rect.x,
          y: rect.y,
          width: rect.width,
          height: rect.height,
        },
        rowHeight: rw.height,
        markerX: rw.left + markerX,
        viewport: innerWidth,
        dpr: devicePixelRatio,
        timeOrigin: performance.timeOrigin,
        scrollHeight: cb.scrollHeight,
      };
    },
    { markers, sabotage: arg("sabotage", "off"), sabotageSince: arg("sabotage-since", "visible"), band: await page.evaluate(dtVisibleBand, 0) }
  );
  await page.mouse.move(setup.x, setup.y);
  // 游標移進表格後等 300ms:讓 hover 高亮與它引發的重畫在開始錄影之前走完(不算進捲動量測)
  await page.waitForTimeout(300);
  const cast = [];
  cdp.on("Page.screencastFrame", (e) => {
    cast.push({ data: e.data, ts: e.metadata.timestamp });
    cdp
      .send("Page.screencastFrameAck", { sessionId: e.sessionId })
      .catch(() => {});
  });
  await cdp.send("Page.startScreencast", { format: "png", everyNthFrame: 1 });
  // 追蹤診斷趟(父程序在「送幀缺口」紅之後才開,不計分):時間窗錨 = 頁內 console.timeStamp,同時記下當下的 epoch 毫秒,
  // 好把 screencast 的時間戳(epoch 秒)換算到 trace 的時鐘(µs)上
  const tracer = process.env.DT_PERCEPTION_TRACE === "1" ? await startTrace(browser) : null;
  const traceEpochAtStart = tracer ? await page.evaluate(() => { console.timeStamp("pc-trace-start"); return performance.timeOrigin + performance.now(); }) : null;
  const segments =
    profile === "bursts"
      ? Array.from({ length: 4 }, () => [
          { factor: 1, ms: 110 },
          { factor: 0.6, ms: 100 },
          { factor: 0.25, ms: 100 },
          { factor: 0.08, ms: 120 },
        ]).flat()
      : [
          { factor: 0.45, ms: 120 },
          { factor: 1, ms: 180 },
          { factor: 0.8, ms: 180 },
          { factor: 0.55, ms: 180 },
          { factor: 0.32, ms: 180 },
          { factor: 0.16, ms: 180 },
          { factor: 0.06, ms: 200 },
        ];
  const inputs = [];
  if (arg("input", "gesture") === "wheel") {
    const start = performance.now(),
      duration = profile === "bursts" ? 3000 : 1500,
      pending = [];
    for (let tick = 0; tick < (duration * 60) / 1000; tick++) {
      const t = tick / 60,
        phase = profile === "bursts" ? t % 0.75 : t;
      const factor =
          phase < 0.12
            ? 0.25 + (0.75 * phase) / 0.12
            : Math.exp(-(phase - 0.12) / 0.33),
        speed = peak * factor,
        distance = speed / 60;
      const wall = Date.now();
      // 一幀最多一個 tick:等 ack、再等頁面一個 rAF。不等的話慢機器會把多個 tick 合併成一個 scroll 事件、
      // 一次跳過整個視窗(runner 實測 704–904px),那是極速情境,不是這個閘要測的一般速度(2026-09-10,33e77458 讀回)。
      await cdp.send("Input.dispatchMouseEvent", {
        type: "mouseWheel",
        x: setup.x,
        y: setup.y,
        deltaX: 0,
        deltaY: distance,
      });
      await cdp.send("Runtime.evaluate", {
        expression: "new Promise((r) => requestAnimationFrame(() => r(1)))",
        awaitPromise: true,
      });
      inputs.push({ speed, distance, start: wall, end: Date.now() });
      await new Promise((r) =>
        setTimeout(
          r,
          Math.max(0, start + ((tick + 1) * 1000) / 60 - performance.now())
        )
      );
    }
    await Promise.all(pending);
  } else
    for (const s of segments) {
      const speed = Math.max(1, Math.round(peak * s.factor)),
        distance = Math.round((speed * s.ms) / 1000);
      const start = Date.now();
      await cdp.send("Input.synthesizeScrollGesture", {
        x: setup.x,
        y: setup.y,
        yDistance: -distance,
        speed,
        gestureSourceType: "mouse",
        preventFling: true,
      });
      inputs.push({ ...s, speed, distance, start, end: Date.now() });
    }
  const inputEnd = Date.now();
  // 輸入結束後繼續錄 900ms:量「靜止後補齊」與慣性尾段(這段是量測窗本身,不是等渲染)
  await page.waitForTimeout(900);
  await cdp.send("Page.stopScreencast");
  const captureEnd = Date.now();
  let traceEvents = null;
  if (tracer) { await page.evaluate(() => console.timeStamp("pc-trace-end")); traceEvents = await tracer.stop(); }
  const raw = await page.evaluate(() => {
    const S = window.__r17;
    S.on = false;
    return {
      frames: S.frames,
      scrolls: S.scrolls,
      mutations: S.mutations,
      commits: S.commits - S.initialCommits,
      finalY: S.cb.scrollTop,
      renders: S.renders,
    };
  });
  // CDP screencast 的幀在負載下可能亂序送達(GitHub runner 實測:相鄰兩幀時間戳倒 7ms);依擷取時間戳排序後再解碼,
  // 否則後面的 coverage 判定會把「亂序 7ms」當成「擷取壞了」讓整個 run 紅(2026-09-10,83ea771f 讀回)。
  const castReordered = cast.reduce((n, f, i) => n + (i > 0 && f.ts < cast[i - 1].ts ? 1 : 0), 0);
  cast.sort((a, b) => a.ts - b.ts);
  if (castReordered) console.log(`screencast 幀亂序 ${castReordered} 次,已依擷取時間戳排序`);
  const pixels = [];
  for (let i = 0; i < cast.length; i++) {
    const shot = cast[i],
      png = PNG.sync.read(Buffer.from(shot.data, "base64")),
      k = png.width / setup.viewport,
      rows = new Map();
    const color = (x, y) => {
      const o = (Math.floor(y) * png.width + Math.floor(x)) * 4;
      return [png.data[o], png.data[o + 1], png.data[o + 2]];
    };
    if (markers)
      for (
        let y = Math.ceil(setup.rect.y * k);
        y < Math.floor((setup.rect.y + setup.rect.height) * k);
        y++
      ) {
        const bits = [];
        let good = true;
        for (let b = 0; b < 20; b++) {
          const c = color((setup.markerX + b * 2 + 1) * k, y);
          if (
            c[2] < 210 ||
            Math.min(c[0], c[1]) > 45 ||
            Math.max(c[0], c[1]) < 210
          ) {
            good = false;
            break;
          }
          bits.push(c[0] > c[1] ? 1 : 0);
        }
        if (!good || bits.slice(0, 4).join("") !== "1010") continue;
        const code = bits.slice(4).reduce((v, b, j) => v + (b << j), 0),
          idx = (code >> 1) - 1,
          shell = !!(code & 1);
        if (idx < 0) continue;
        if (!rows.has(idx))
          rows.set(idx, {
            index: idx,
            shell,
            top: y / k,
            bottom: (y + 1) / k,
            ink: 0,
          });
        else rows.get(idx).bottom = (y + 1) / k;
        // Validate real rendered ink independently of the marker, using central visible content.
        for (
          let x = Math.ceil((setup.rect.x + 8) * k);
          x < (setup.markerX - 8) * k;
          x += 3
        ) {
          const c = color(x, y);
          if (Math.min(...c) < 130) rows.get(idx).ink++;
        }
      }
    // Independent shell-shape detector for marker-free observer controls. The first
    // title/status cells have real text; their simultaneous flat neutral bars are
    // specific to renderShellRow in this fixed Roadmap fixture (light theme).
    const shellScan = [];
    for (
      let y = Math.ceil(setup.rect.y * k);
      y < (setup.rect.y + setup.rect.height) * k;
      y++
    ) {
      const coords = [20, 40, 60, 80, 265, 280, 295];
      let good = true;
      for (const x of coords) {
        const c = color((setup.rect.x + x) * k, y);
        if (c.some((v) => v < 242 || v > 247)) {
          good = false;
          break;
        }
      }
      if (good) shellScan.push(y / k);
    }
    const rec = {
      ts: shot.ts,
      rows: [...rows.values()],
      shellScanLines: shellScan,
    };
    pixels.push(rec);
    if (
      i === 0 ||
      i === cast.length - 1 ||
      rec.rows.some((r) => r.shell) ||
      shellScan.length >= 4 ||
      arg("save", "some") === "all"
    )
      fs.writeFileSync(
        path.join(runOut, `frame-${String(i).padStart(4, "0")}.png`),
        Buffer.from(shot.data, "base64")
      );
  }
  const content = analyzeContent(pixels, setup, inputEnd, {
      inputStart: inputs[0]?.start,
      inputDistance: inputs.reduce((n, i) => n + i.distance, 0),
      finalY: raw.finalY,
      captureEnd,
    }),
    domDelays = [];
  const domSeen = new Map();
  for (const f of raw.frames)
    for (const r of f.rows.filter((r) => r.visible)) {
      if (!domSeen.has(r.index)) domSeen.set(r.index, { t: f.t, full: null });
      const e = domSeen.get(r.index);
      if (e.full == null && !r.shell) {
        e.full = f.t;
        domDelays.push(f.t - e.t);
      }
    }
  // 單一 scroll 事件最大跳距:wheel 輸入下 ≥ 視窗高 = tick 被合併成整窗跳轉(驅動失效),這一跑不是一般速度的證據
  const maxScrollEventJumpPx = (raw.scrolls ?? []).reduce(
    (m, e, i, a) => (i > 0 ? Math.max(m, Math.abs(e.y - a[i - 1].y)) : m),
    0
  );
  const wheelCoalesced =
    arg("input", "gesture") === "wheel" &&
    maxScrollEventJumpPx >= (setup.rect?.height ?? Infinity);
  // 任何輸入下單一 scroll 事件 ≥ 視窗高 = 整窗跳轉(主執行緒停頓或 tick 合併):父程序據此重跑
  // 停頓判準 = 單一 scroll 事件跳過視窗高的 3/4(2026-09-10,918a2821 讀回:runner 上 4500 inertia 一次跳 464px、視窗 466px,差 2px 沒被判成停頓,
  // 那一跑延遲 p95 45ms 全是那次停頓;正常 4500 的最大單步 235–244px,350px 留一倍餘裕)。dpr2 在共享 runner 上單步 350–600px 是常態
  //(079748fc / 75d33696),三次都停頓不再是紅 —— 父程序改以慢機器判準判定(零空白 / 擷取有效 / 輸入完整),殼幀是設計上的「先出殼不留白」。
  const stallFraction = STALL_FRACTION; // 共用 lib/scroll-perception-budget.mjs(對照組的停頓容忍度由它推導)
  const stalled = maxScrollEventJumpPx >= stallFraction * (setup.rect?.height ?? Infinity);
  if (wheelCoalesced)
    console.log(
      `✗ wheel tick 被合併成整窗跳轉:單一 scroll 事件最大 ${maxScrollEventJumpPx}px ≥ 視窗 ${setup.rect?.height}px(驅動失效,不是表格)`
    );
  // 這台機器的幀距(截圖幀時間戳差的中位數):延遲門檻以「幀」為單位 —— 本機 16.7ms 一幀,共享 runner 常常 30ms 一幀,
  // 「兩幀內出現」在 runner 上就是 60ms 不是 34ms(2026-09-10,5d4e7b06 讀回:dpr2 3000 零殼但 p95 35.0 / 最長 87.9)。
  const castGaps = cast.slice(1).map((f, i) => (f.ts - cast[i].ts) * 1000).filter((g) => g > 0).sort((a, b) => a - b);
  const frameIntervalMs = castGaps.length ? castGaps[Math.floor(castGaps.length / 2)] : 16.7;
  // 判定用缺口最長的那一段在哪:唯一算法在 lib captureMotionGaps(兩端位置沒變的那幾段不算,有位移的照牆鐘;BL-709 ②),
  // 這裡只取它的結果(gapMs = 那一段的牆鐘長度,給追蹤診斷對時間用;motionGapMs = 進判定的值)
  const longestActiveGap = content.captureCoverage?.longestActiveGap ?? null;
  let traceDiagnosis = null, traceBusy = null, traceError = null;
  if (traceEvents) {
    try {
      const t0 = findMark(traceEvents, "pc-trace-start"), t1 = findMark(traceEvents, "pc-trace-end");
      const sum = summarizeTrace(traceEvents, t0, t1);
      traceBusy = Object.fromEntries(Object.entries(sum.busy).map(([k, v]) => [k, Math.round(v)]));
      const toUs = (epochMs) => t0 + (epochMs - traceEpochAtStart) * 1000;
      if (longestActiveGap) traceDiagnosis = captureGapDiagnosis({ drawFrameTs: sum.drawFrameTs, mainTasks: sum.mainTasks, gapStartUs: toUs(longestActiveGap.startMs), gapEndUs: toUs(longestActiveGap.endMs) });
      fs.writeFileSync(path.join(runOut, "trace-summary.json"), JSON.stringify({ ...sum, byName: undefined, mainTasks: undefined, drawFrameTs: undefined, traceEpochAtStart, longestActiveGap, traceDiagnosis }, null, 1));
    } catch (e) { if (!(e instanceof TraceInstrumentError)) throw e; traceError = e.message; }
  }
  const latencyLimitMs = Math.max(+arg("max-latency", "34"), 2 * frameIntervalMs);
  const summary = {
    peak,
    dpr,
    profile,
    markers,
    dir,
    errors,
    setup,
    inputDistance: inputs.reduce((n, i) => n + i.distance, 0),
    finalY: raw.finalY,
    castFrames: cast.length,
    frameIntervalMs,
    latencyLimitMs,
    maxScrollEventJumpPx,
    wheelCoalesced,
    stalled,
    stallFraction,
    attempt: process.env.DT_PERCEPTION_ATTEMPT === "diag" ? "diag" : +(process.env.DT_PERCEPTION_ATTEMPT ?? 1),
    castTs: cast.map((f) => f.ts),
    castGapsMs: quant(castGaps),
    longestActiveGap,
    traceDiagnosis,
    traceBusy,
    traceError,
    run: process.env.DT_PERCEPTION_RUN ?? null,
    ...content,
    rows: undefined,
    shapeShellFrames: pixels.filter((f) => f.shellScanLines.length >= 4).length,
    domLatencyMs: quant(domDelays),
    domShellFrames: raw.frames.filter((f) =>
      f.rows.some((r) => r.shell && r.visible)
    ).length,
    commits: raw.commits,
  };
  fs.writeFileSync(
    path.join(runOut, "raw.json"),
    JSON.stringify(
      { inputs, inputEnd, setup, ...raw, pixels, rows: content.rows },
      null,
      1
    )
  );
  fs.writeFileSync(
    path.join(runOut, "summary.json"),
    JSON.stringify(summary, null, 2)
  );
  console.log(JSON.stringify(summary));
  if (
    arg("assert", "off") === "on" &&
    (summary.wheelCoalesced ||
      summary.stalled ||
      summary.pixelRows < 10 ||
      summary.castFrames < 10 ||
      summary.errors.length ||
      Math.abs(summary.finalY - summary.inputDistance) > 2 ||
      // 解不出任何完整列的幀(unmapped)只在斷言延遲時算:dpr2 在共享 runner 上是 raster 成本決定(6fdbd788:4500 dpr2 延遲 p95 154ms、
      // 4 幀還沒把任何一列畫完整;同 peak 的 dpr1 是 0),那是「機器畫不完」不是表格;零殼 / 空白 / 擷取覆蓋照斷言。
      (arg("latency-assert", "on") !== "off" && summary.unmappedFrames > 0) ||
      !summary.captureCoverageValid ||
      summary.pixelFullContentSamples < 10 ||
      summary.pixelBlankFullFrames > 0 ||
      // 延遲:p95 ≤ 兩幀(門檻 = max(34ms, 2 × 這台機器的幀距);系統性慢一定會反映在 p95),且單列最長 ≤ 3 × 門檻(≈ 6 幀;真正的卡死仍紅)。
      // 不用 max ≤ 34:共享 2 vCPU 的 runner 幀距 ~30ms,~100 列裡出現一次 3 幀的停頓是機器雜訊,不是表格(ddd758a8 / 5d4e7b06 讀回)。
      // --latency-assert=off:dpr2 在共享 2 vCPU runner 上是 raster 成本決定延遲(幀距正常 16ms 但 p95 72 / 最長 100),
      // 本機 2× 節流對照 main p95 83 / 117 vs 本分支 0 / 17、4× 235 / 268 vs 132 / 148 —— 本分支嚴格優於 main,runner 的數字是機器不是表格。
      // dpr2 仍斷言零殼 / 擷取 / 空白;延遲在 dpr1 斷言(runner 上穩定 0)。
      (arg("latency-assert", "on") !== "off" &&
        (summary.pixelLatencyMs.p95 > summary.latencyLimitMs ||
          summary.pixelLatencyMs.max > 3 * summary.latencyLimitMs)) ||
      summary.pixelShellFrames > 0 ||
      summary.shellAreaCssPxMs > 0 ||
      summary.unresolved.length)
  )
    process.exitCode = 1;
} catch (error) {
  if (!(error instanceof StoryRenderInstrumentError)) throw error;
  // 儀器失效:story 沒渲染完成就沒量(訊息點名 story、附同源 404)。不寫 summary.json —— 父程序據此判「沒量到」
  console.error(`✗ ${error.message}`);
  process.exitCode = 1;
} finally {
  await browser?.close();
  await server.stop();
}
