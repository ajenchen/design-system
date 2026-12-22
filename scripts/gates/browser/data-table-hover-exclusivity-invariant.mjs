#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#六之三、Runtime perf budget canonical 「不變式有兩半:**(a) 亮著的那一列是指標底下那一列**(下一段)、**(b) 同一時間最多一列亮**」 sha:e40000e154e3
 * @implements-reviewed 2026-12-22: 六之三只加兩條做法與機械閘的 S4:「用指標拖欄寬時,別的列不重畫」、「從畫面量回來的值沒變就不呼叫 setState」、「停住時掛幾列、拖欄寬重畫幾次」,都由捲動成本閘 S4 數;本檔引的句子、門檻與量法都沒變,判定不用改
 * @implements-reviewed 2026-12-20: 六之三只改三處說明 —— 色條群組改成「每種對齊一個群組位移」(對齊 data-table.tsx 的 2–4 組)、兩處 AG 數字補「自建的同內容對照頁」與示範頁的套件出處;預算、判準與數字都沒動,本檔判定不用改
 * @implements-reviewed 2026-12-20: 六之三這版(BL-723 規格核對 N1)只在「做法」骨架帶節點數那句補「有置右 / 置中欄時各多一個群組」(色條改照欄的對齊);本檔不量節點數,判定不用改
 * @implements-reviewed 2026-12-19: 六之三這版(BL-731)只改「零空白不變條件」底下骨架底怎麼畫的說明:「做法」寫明新的結構(新句「一帶只能有一個 `<svg>`、線自己不帶 `transform`」),「已知殘留」補 2026-12-19 的更正(每塊磚的光柵成本與兩處換畫法)。骨架底的結構與位置由表格主閘 S1 守;本檔引的句子、門檻與量法都沒變,本檔判定不用改
 * @implements-reviewed 2026-12-19: 六之三這版(第二輪規格核對 N10)只改「元素快取」那一條裡「序位留在鍵裡」這個取捨的理由與數字 —— 改引規格核對者在純表格頁量的數字(不降速在一個影格內;降速 4 倍沒到標竿、列為已知取捨),原本含對話框範例的數字留作補充。本檔引的句子、門檻與量法都沒變,本檔判定不用改
 * @implements-reviewed 2026-12-19: 只改出處標示(BL-269:查無原話的改標 AI 推導、找得到原話的補逐字),data-table-scroll-performance.spec.md#六之三、Runtime perf budget canonical 規範字沒變,判定不用改;改到的字:「**列元素快取的鍵不是列物件(2026-12-18,BL-677)**:資料陣列一換,表格引擎重建全部列物件,所以」「是不是同一列」「直接比內容 —— 列資料的身分(`row.original`,命中時再比第一層欄位值)、列在樹裡的位置與子孫(`lib/row-cache-key.ts` `rowStructureSignature`:序位、層級、父列 id、子樹)、同層有沒有可展開的列、可不可以展開與有沒有展開。」「沿用舊元素時它閉包裡是上一輪的列物件,所以列的渲染函式在列物件與格物件上能讀哪些成員由同一支閘逐一列管(`ROW_MEMBER_READS` / `CELL_MEMBER_READS`:只准讀」「每列依賴保證與新列物件相同」「或」「經 `row.table` 即時查」「的成員;多讀一個、把列物件交給沒列管的函式、另取別名 → 紅),白名單上」「每列只讀自己」「的讀法另逐字對照傳進去的是那一列(那一格)自己的 id(`OWN_ID_READS`;BL-678)。」「做法:這一列有沒有被選、哪一格在編輯 / 是格游標 / 在範圍內,是 `rowEl` 的每列依賴(`rowCellStateKey`),不在全表依賴;產品每次重畫現做的 props 不再換掉整張表 —— `tableOptions` 比內容(`lib/render-input-deps.ts`:逐鍵、`state` 往下一層,`on*` 與只在算列模型時才讀的函式不比)、`pinnedLeftColumns` / `pinnedRightColumns` 內容相同就沿用、`onCellCommit` 事件當下才讀、`rowActions` 換身分只讓每列的操作格重跑(傳穩定的參照連這一格都不重跑)、產品的逐列函式(`isRowSelectable` / `getRowAriaLabel` / `getRowHasExtraContent` / `getRowCanDrag` / `getRowDragDisabledReason`)比每一列的答案、不比函式身分(2026-12-19:傳行內函式不再讓整張表掛著的列全部重算;範例」「不可選取的列」「勾一列,真的重算的列元素 12 → 2)。」「**送出一格編輯只重算那一列(2026-12-18,BL-677)**:資料陣列換了、列物件全部重建,資料沒換身分而且位置沒變的列照樣沿用(500 列範例送出一格:真的重算的列元素 93 → 3;時間在證據檔第四節)。」「產品端的條件:改到的列給新物件、沒改到的列沿用原物件(每列都換新物件 = 每列都重算,結果正確、只是沒省到);就地改第一層欄位再傳新陣列照樣重畫,更深一層(欄位裡的物件 / 陣列)就地改比不到;樹狀資料改一個子列時它每一層上層列都要換新物件(那幾列跟著重畫,同層沒改到的兄弟列不重畫);自訂格讀別列的資料(父列、兄弟列)時別列變了這一列不重畫 —— 把那份資料放進這一列的資料,或讓 `columns` 換身分。」「新增 / 刪除一列時位置變了的列(它後面的每一列)仍重算:序位在鍵裡(`aria-rowindex` 與欄的 `accessorFn(row, index)` 都讀它)。」「序位不退出鍵(2026-12-19 判定):把序位拿出鍵的實驗建置,500 列範例新增一列 92.0 → 84.9ms、刪除一列 77.3 → 71.2ms,最多省 6–7ms(其餘在範例的對話框與提示訊息),而自訂格可以經 `row.index` 讀序位、表格偵測不到,退出之後那種格會顯示舊序號 —— 要安全退出得先加新的公開宣告,不值得。」「做法:捲動中的輕量版只給捲動中才掛上的列,畫過完整版的列不降回去(`data-table.tsx` `RowScrollGate`),一次重畫只換進一兩列的慢速捲動(鍵盤捲一列、慢慢滾)新列直接畫完整版、不先畫輕量版停捲再補(2026-12-18,BL-679;`SLOW_SCROLL_MAX_ENTERING_ROWS`,換進三列以上照舊先畫輕量版),只有開始捲動那一刻名片開著的那一列照舊換成輕量版(名片立刻收起;留著的話表格一捲,名片就跟著頭像移到指標底下、把之後的滾輪接走),捲動途中才打開的名片(開啟延遲在捲動中才到)打開的那一刻同樣只換那一列 —— 捲動期間沒有名片開著;格游標框的收起由圖層根節點上的標記決定,不用掛在表格根節點的 `:has()`(`data-table-interaction-layer.tsx` `useCellControlFocusMark`)。」「**機械閘** = `scripts/gates/browser/data-table-scroll-cost.mjs`:R0 每步真的重算的列 ≤ 換列數 + 2、R1 屬性變動、R2 節點增減、R3 commits ≤ 8(固定版本回歸預算:1 次虛擬捲動 + 5 次新列掛載副作用鏈,全在新列;Radix Tooltip / Checkbox 的 ref-state 可 batching,ref → 量測有先後依賴不能併)、**R4 單步內舊列裡被碰到的元件 fiber(含 bailout)最大值 ≤ 12(實測 0;舊列 = 步前就存在且不是最近 2 步內掛載的列,新列的掛載副作用鏈會跨到下一步的量測窗)、R5 表頭 ≤ 4(實測 0)**(fiber 歸因,React DevTools 同法;PerformedWork 會漏算」「執行了但 bailout」「所以另計 touched;逐步最大值不是平均;計數器丟例外即紅)、**R6 單列操作只重畫那一列:真的用滑鼠勾一列、點一格進編輯、送出一格編輯(最上層、沒有子列的列;2026-12-18,BL-677),真的重算的列元素各 ≤ 3(一列的左 / 中 / 右三段;量到 0、沒進編輯或格裡的字沒變 = 儀器失效);試算表範例另量三步(2026-12-18,BL-678)—— 方向鍵在畫面內移格游標、Shift+方向鍵拉範圍、Shift+點格,每一步真的重算的列元素 ≤ 答案變了的列數 × 段數(答案 = 這一列哪幾格在範圍裡、格游標在不在這一列,步前步後各從畫面讀一次),畫面要到那一步該有的樣子(游標到下一列 / 範圍蓋到該蓋的格)而且不得帶出捲動;同一趟跑對照組:拿掉」「格層級狀態」「那一項每列依賴後再拉一次範圍,同一套判定必須紅(列不重畫、範圍底色停在舊的樣子)**、**S1 鍵盤捲一列只動換進來的那一列:試算表範例用方向鍵把格游標移出可視範圍按 4 下,按下之前就掛著的列節點增刪 0 筆、單次樣式重算 ≤ 300 個元素、新換進來的列掛上之後它裡面的節點增刪 0 筆(= 直接畫完整版,沒有先畫輕量版停捲再換;2026-12-19)(同一趟跑三個對照組:表格根節點加回 `:has()` 規則必須超標、捲動時在舊列裡加減一個節點必須數得到、把」「慢速捲動新列直接畫完整版」「關掉必須數得到新列裡的增刪;捲動盒沒動或沒看到新節點 = 儀器失效)**、**S2 名片開著時開始捲動只換那一列:滑到頭像等名片打開後用滾輪捲,名片 1000ms 內收起而且那一列換成輕量版、收起後滾輪照常捲動表格、別列的頭像節點不換(名片沒打開或捲動盒沒動 = 儀器失效)**、**S3 名片正要開時慢慢捲,捲動期間名片不打開:滑到頭像後立刻用滾輪連續慢捲 1500ms(每 25ms 一小步、來回 1px,淨往下慢慢移,指標一直在同一個頭像上),捲動期間名片不打開、緊接著再滾兩格表格多捲 150px 以上(名片打開的那一趟,打開之前相鄰兩次捲動隔了 140ms 以上 = 中途停過,那一趟不算、重量;連 3 趟都這樣、滑到時指標底下不是有名片的頭像、慢捲結束時指標已經不在頭像上或慢捲的捲動不到 10 次 = 儀器失效)**、1px 步進 gBCR;`--selftest` = 預算歸零必紅 + 正向對照組(點全選 → 表頭與舊列都必須量到 render)。」「**零空白不變條件(2026-09-12;user 2026-09-12 原話(逐字)」「我認為任何情境」「理想」「上都不應該看到空白，但也不應該為了達成此目的而讓體驗和互動卡頓」「(登記簿 UD-H10);」「確認,改 data-table.tsx」「是轉述,查無原話 —— 2026-12-19 改標 AI 推導,BL-269)**:**送出的任何一幀,中央捲動區都不得有任何一帶是空的** —— 而且**不得為了達成它而讓幀距或長工變差**。」
 * @implements-reviewed 2026-12-19: 六之三這版(規格核對後)加三件 —— 「元素快取」那一條補「產品的逐列函式比每一列的答案、不比函式身分」;序位留在鍵裡那一句由待辦改成不退出鍵的判定與數字;機械閘 S1 加第三件(新換進來的列掛上之後它裡面的節點增刪 0 筆)與第三個對照組。本檔引的句子、門檻與量法都沒變,本檔判定不用改
 * @implements-reviewed 2026-12-18: 六之三這版(BL-677 / BL-678 / BL-679)在元素快取那一條加一段「列元素快取的鍵不是列物件(2026-12-18,BL-677)」、把資料一換掛著的列全部重算的舊句改成「送出一格編輯只重算那一列(2026-12-18,BL-677)」與產品端條件、加「一次重畫只換進一兩列的慢速捲動(鍵盤捲一列、慢慢滾)新列直接畫完整版、不先畫輕量版停捲再補」,機械閘 R6 加「試算表範例另量三步(2026-12-18,BL-678)」與送出一格編輯;這幾句由列快取閘與捲動成本閘守,本檔引的句子、門檻與量法都沒動,判定不用改
 * @implements-reviewed 2026-12-13: 六之三這版(BL-011 第 1 步)只把「元素快取」那一條的 v8 寫法改成 v9(新字「`table.store.state`(v8 `table.getState()`)」);門檻、量法與零空白目的地都沒變,本檔判定不用改
 * @implements-reviewed 2026-12-17: 六之三這版只把三段歷史紀錄逐字搬到 governance/planning/2026-12-17-bl011-scroll-performance-evidence.md,原處各留一段索引(新字「同一輪量到、但沒有採用的三條(2026-09-10,三容器結構)與當時的根因」「出殼的判準(2026-09-11;列殼已停用,判準不再作用)」);本檔引的句子、門檻與量法一字未改,判定不用改
 * @implements-reviewed 2026-12-17: 六之三同一天再加一段「單列操作只重畫那一列(2026-12-17,BL-011)」與機械閘的 R6(勾一列 / 編一格只重算那一列,由列快取閘與捲動成本閘守);本檔引的句子、門檻與量法都沒動,判定不用改
 * @implements-reviewed 2026-12-17: 六之三同一天第三次改:加一段「鍵盤捲一列只動換進來的那一列(2026-12-17,BL-011)」與機械閘的 S1(由捲動成本閘守),「單列操作只重畫那一列」的毫秒數改成指到證據檔;本檔引的句子、門檻與量法都沒動,判定不用改
 * @implements-reviewed 2026-12-17: 六之三同一天第四、五、六次改:第四次加「只有開始捲動那一刻名片開著的那一列照舊換成輕量版」與機械閘的 S2,第五次再補一句「捲動途中才打開的名片(開啟延遲在捲動中才到)打開的那一刻同樣只換那一列 —— 捲動期間沒有名片開著」、472 / 1682 兩個數字標明起點是哪一個提交,機械閘加 S3(名片正要開時慢慢捲,由捲動成本閘守),第六次把 S3 的儀器條件改成「名片打開的那一趟,打開之前相鄰兩次捲動隔了 140ms 以上 = 中途停過」(名片沒打開的那一趟不看間隔);本檔引的句子、門檻與量法都沒動,判定不用改
 * DataTable：同一時間最多一列 hover(2026-09-16,user：「捲動之後很容易會出現一個畫面同時有兩筆 row 呈現 hover 的狀態」)。
 *
 * SSOT：`components/DataTable/data-table-scroll-performance.spec.md`「同一時間最多一列 hover」段的不變式(2026-09-27 自 data-table.spec.md 拆出)——
 *   **同一時間最多一列被標記,而且是指標底下那一列**。
 * 根因(修前)：標記由三個寫入者各自加減,清除用「瀏覽器記得的舊索引」定址;捲動時瀏覽器的命中點落後畫面 1–4 列,
 *   補正先把標記移到新列,遲來的 mouseout 去刪一個早就清掉的索引(空轉)→ 舊列標記成孤兒 → 遲來的 mouseover 只加不清 → 兩列同時亮。
 *   而且補正的快速略過條件只看「指標底下那列有沒有被標」,髒狀態下永遠成立 → 不會自己好(實測等 10 秒、滑到別列、移出表格都不會好)。
 *
 * **手勢必須是合成器驅動的平滑捲動**(CDP `Input.synthesizeScrollGesture` + speed):
 *   `page.mouse.wheel` 的離散事件不會製造「瀏覽器命中點落後畫面」那段落差,舊版程式在它底下是綠的 —— 用它當手勢
 *   等於假綠(2026-09-16 實測:同一支閘用滾輪跑舊版 build 全綠,換成合成手勢立刻紅)。指標全程不動,只捲動。
 *
 * 量的是**畫面真相**不是屬性(M32)：比對每一列的 computed background,與「多數列的底色」不同者即為亮著;
 * 同時附記屬性與原生 `:hover`,三者不一致時一併印出。
 *
 * 對照組(--selftest)：在取樣前對另一列硬加標記(模擬孤兒),偵測器必須判紅;不紅 = 量具無效。
 * 真對照組:拿修前的 build 跑本閘(`--static=<舊 build>`)必紅 —— 2026-09-16 實測 12 組手勢中 5 組留下兩列。
 * 用法：node scripts/gates/browser/data-table-hover-exclusivity-invariant.mjs [--static=<dir>] [--selftest]
 *
 * **story 沒渲染出來 / 手勢沒送出去 = 儀器失效(exit 1,訊息標 INSTRUMENT-FAIL),不是產品裁決**(2026-09-25,M37):
 * 每一組都經 lib/launch-browser.mjs 的 openStory(全部瀏覽器閘共用的唯一實作)開 story —— 等 Storybook 回報渲染完成、
 * 通過 render-health、捲動區出現、版面連續靜止 SETTLE_FRAMES 個影格,才取指標座標。取代原本的 load + 等捲動區 +
 * 固定睡 1000ms(「過了 1 秒」只是「表格已排好版」的代理)。等不到 → 點名 story、附同源 404,兩種模式都 exit 1
 * (不用 2:本閘與它的 meta-test 約定 exit 2 = 沒有 storybook-static → 略過,用 2 等於讓沒量到被當成略過);
 * --selftest 不得把「沒量到」算成對照組結果。合成手勢被 CDP 拒絕也一樣:原本 `.catch(() => {})` 吞掉,
 * 等於沒捲就量「最多一列亮」—— 必然綠。
 * **手勢真的捲動了表格,才算量到**(同日):CDP 的 yDistance 負值 = 往下捲、正值 = 往上捲(實測 -1500 → scrollTop 0→1500)。
 * 原本只有 y<0 的案例先預捲,於是 y=200/600/1200 三組是從頂端往上捲 —— scrollTop 0 → 0,一格都沒動,
 * 「停下後最多一列亮」必然成立;而那三組正是註解說「最容易留下孤兒」的**往回捲**。現在每一組都先往下捲 1500px,
 * 並核對手勢前後 scrollTop 往預期方向變了;沒變 = 儀器失效(不是通過)。改後 8 組照樣全綠、對照組照樣全紅
 * (y>0 三組實測 scrollTop 1500 → 1300 / 900 / 300)。
 */
import fs from 'node:fs'; import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { launchBrowser, openStory, StoryRenderInstrumentError, requireFreshStorybookBuild } from '../../lib/launch-browser.mjs'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'
const REPO = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../..')
const arg = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d
const SELFTEST = process.argv.includes('--selftest')
const root = path.resolve(REPO, arg('static', 'storybook-static'))
// 建置存在、且不比被驗的原始碼舊:lib/launch-browser.mjs requireFreshStorybookBuild(全部瀏覽器閘同一份;2026-09-27,待辦總帳 C5)
requireFreshStorybookBuild(root, ['packages/design-system/src/components/DataTable/data-table.tsx'])
// 從本次獨佔的建置快照供檔(lib/a11y-static-server.mjs),不再讀活的 storybook-static —— 2026-09-24 別的 agent 同時 build-storybook 清空目錄,導致本機誤紅。
const server = await startA11yStaticServer({ rootDirectory: root, defaultFile: 'iframe.html' })
const printNotFound = () => { if (server.notFound.length) console.error('同源 404:', [...new Set(server.notFound)].join(', ')) }
const STORY = 'design-system-components-datatable-展示--roadmap-all-in-one'
// 開 story 後要求版面連續靜止幾個影格才取指標座標(量的是捲動區中心,要等排版與列的掛載副作用跑完)
const SETTLE_FRAMES = 10
/** 儀器失效:這一組沒量到(不是產品不符)。 */
class GestureInstrumentError extends Error {}

/** 停下後讀「畫面上亮著的列」:底色與多數列不同者。附記屬性與原生 :hover 供診斷。 */
const LIT = ([px, py]) => {
  const rows = [...document.querySelectorAll('[role="row"][data-row-index]')]
  const byBg = new Map()
  for (const r of rows) { const bg = getComputedStyle(r).backgroundColor; byBg.set(bg, (byBg.get(bg) ?? 0) + 1) }
  let base = null, most = -1
  for (const [bg, n] of byBg) if (n > most) { most = n; base = bg }
  const lit = rows.filter((r) => getComputedStyle(r).backgroundColor !== base)
  const under = (() => { const u = document.elementFromPoint(px, py); const ur = u instanceof Element ? u.closest('[data-row-index]') : null; return ur?.getAttribute('data-row-index') ?? null })()
  return {
    base, under,
    idx: [...new Set(lit.map((r) => r.getAttribute('data-row-index')))],
    attr: [...new Set([...document.querySelectorAll('[role="row"][data-hovered]')].map((r) => r.getAttribute('data-row-index')))],
    css: [...new Set(rows.filter((r) => r.matches(':hover')).map((r) => r.getAttribute('data-row-index')))],
  }
}

let browser
let failed = 0
let instrumentFailure = null
// 合成器驅動的平滑捲動:距離 × 速度(2026-09-16 重現矩陣;正負皆測 —— 往回捲最容易留下孤兒)
const CASES = [
  { y: -200, speed: 3000 }, { y: -200, speed: 6000 },
  { y: -600, speed: 3000 }, { y: -600, speed: 6000 },
  { y: -1200, speed: 6000 },
  { y: 200, speed: 3000 }, { y: 600, speed: 6000 }, { y: 1200, speed: 6000 },
]
try {
  browser = await launchBrowser(); const page = await browser.newPage({ viewport: { width: 1400, height: 800 } })
  const cdp = await page.context().newCDPSession(page)
  const rec = (ok, msg) => { console.log(`${ok ? '✓' : '✗'} ${msg}`); if (!ok) failed++ }
  let sampled = 0
  for (const c of CASES) {
    await openStory(page, `${server.origin}/iframe.html?id=${encodeURIComponent(STORY)}&viewMode=story`, {
      waitFor: '[data-datatable-hscroll]', settleFrames: SETTLE_FRAMES, notFound: server.notFound,
      navigationTimeoutMs: 90000, timeoutMs: 60000,
    })
    const point = await page.evaluate(() => {
      const cc = document.querySelector('[data-datatable-hscroll]') // 2026-12-13 BL-011 第 2 步:中間面板是整段虛擬高,取捲動盒的可視框中心
      const b = cc.getBoundingClientRect()
      return { x: Math.round(b.left + b.width / 2), y: Math.round(b.top + b.height / 2) }
    })
    // 手勢被 CDP 拒絕 = 這一組沒捲 → 儀器失效(不得讓「沒捲」量出「最多一列亮」)
    const gesture = (params) => cdp.send('Input.synthesizeScrollGesture', params).catch((error) => {
      throw new GestureInstrumentError(`合成捲動手勢被拒絕(y=${params.yDistance} speed=${params.speed}):${String(error?.message || error).split('\n')[0]}`)
    })
    const scrollTop = () => page.evaluate(() => document.querySelector('[data-datatable-hscroll]')?.scrollTop ?? null)
    // 每一組都先往下捲一段(yDistance 負值 = 往下),讓往回捲(y>0)的案例有空間 —— 從頂端往上捲一格都不會動
    await gesture({ x: point.x, y: point.y, yDistance: -1500, speed: 8000 }); await page.waitForTimeout(700) // 等預捲的慣性停下、虛擬列重畫
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: point.x, y: point.y })
    await page.waitForTimeout(400) // 等指標移入後的 hover 標記寫上
    const primed = await page.evaluate(() => document.querySelectorAll('[role="row"][data-hovered]').length > 0)
    if (!sampled) rec(primed, '前提：指標停在列上時該列已亮(否則這支閘空轉)')
    const topBefore = await scrollTop()
    await gesture({ x: point.x, y: point.y, yDistance: c.y, speed: c.speed })
    await page.waitForTimeout(1600) // 不變式本身的定義:手勢停下 1.6 秒後讀(遲到的 mouseover / 補正都在這段內發生)
    const topAfter = await scrollTop()
    // 手勢要真的把表格往預期方向捲動(y<0 往下 → scrollTop 變大;y>0 往上 → 變小),否則這一組量的是靜止的表格
    if (topBefore === null || topAfter === null || Math.sign(topAfter - topBefore) !== -Math.sign(c.y)) {
      throw new GestureInstrumentError(`y=${c.y} speed=${c.speed} 的手勢沒有把表格往${c.y < 0 ? '下' : '上'}捲(scrollTop ${topBefore} → ${topAfter}),這一組沒量到`)
    }
    if (SELFTEST) {
      // 注入時機在**量測前一刻**:這一段只驗「偵測器看不看得見兩列亮著」。
      // 早一點注入會被修好的 `setHoveredRow` 在下一次捲動 commit 掃掉(那正是修正生效的證明,但會讓對照組空轉)。
      // 真正證明「這支閘會在該紅的時候紅」的是**拿修前的 build 跑它**:2026-09-16 實測 y=-200/-600 speed=6000 兩組留下
      // [47,51] / [47,61](指標在 51 / 61,47 是孤兒),與 user 回報一致。
      await page.evaluate(() => {
        const rows = [...document.querySelectorAll('[role="row"][data-row-index]')].filter((r) => r.getBoundingClientRect().height > 0 && !r.hasAttribute('data-hovered'))
        if (rows[0]) rows[0].dataset.hovered = ''
      })
      await page.waitForTimeout(60) // 等硬加的標記重算樣式
    }
    const st = await page.evaluate(LIT, [point.x, point.y])
    sampled++
    const detail = `亮著的列 [${st.idx.join(',')}] / 屬性 [${st.attr.join(',')}] / 原生 :hover [${st.css.join(',')}];指標底下 row${st.under}`
    if (SELFTEST) rec(st.idx.length >= 2 || st.attr.length >= 2, `對照組 y=${c.y} speed=${c.speed}：硬加孤兒後必須量到 ≥2 列 | ${detail}`)
    else rec(st.idx.length <= 1 && st.attr.length <= 1, `y=${c.y} speed=${c.speed}(合成手勢,指標不動)→ 停下 1.6 秒後最多一列亮 | ${detail}`)
  }
} catch (error) {
  if (!(error instanceof StoryRenderInstrumentError) && !(error instanceof GestureInstrumentError)) { printNotFound(); throw error }
  instrumentFailure = error
} finally {
  await browser?.close()
  await server.stop()
}
// 儀器失效優先於任何判定(兩種模式都是):沒量到的那一組不是「最多一列亮」,也不是「對照組判紅」
if (instrumentFailure) {
  console.error(`✗ ${instrumentFailure instanceof StoryRenderInstrumentError ? instrumentFailure.message : `INSTRUMENT-FAIL story「${STORY}」${instrumentFailure.message} —— 這是儀器失效(沒量到),不是產品裁決`}`)
  printNotFound()
  process.exit(1)
}
if (failed) printNotFound()
if (SELFTEST) { const ok = failed === 0; console.log(ok ? `✓ selftest：對照組讓 ${CASES.length} 組手勢全判紅,量具有效` : '✗ selftest：對照組沒有全紅 —— 量具無效'); process.exit(ok ? 0 : 1) }
console.log(failed ? `✗ data-table-hover-exclusivity ${failed}/${CASES.length} 組失敗(SSOT：data-table.spec.md「列 hover」互斥不變式)` : `✅ data-table-hover-exclusivity PASS(${CASES.length} 組合成捲動手勢,停下後都最多一列亮)`)
process.exit(failed ? 1 : 0)
