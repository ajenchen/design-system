#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#六之三、Runtime perf budget canonical 「**指標底下那一列永遠有 hover 反應」 sha:e40000e154e3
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
 * 「指標底下那一列永遠有 hover 反應」不變式(2026-09-11)
 *
 * user 原話:「連 hover table row 的反應都是延遲很久,游標明明到了,table row 的反應卻要等好一陣子」。
 *
 * 根因(兩層,都實測過):
 *   1. **殼列沒有 hover 可供性**。`renderShellRow` 原本不帶 `data-[hovered]:bg-neutral-hover`,
 *      而殼列是帶 `data-row-index` 的 —— hover 代理會把 `data-hovered` 標上去,卻什麼都不顯示。
 *      指標停著不動、底下那列在捲動中被套殼,看到的就是「游標在上面、整列沒反應」。
 *      4× 節流實測:殼存活 505ms,期間 6 幀完全沒有 hover 反應。
 *   2. **捲動中瀏覽器不重新派送 hover**。整段合成手勢期間指標底下那一列一次 `mouseover` 都沒收到,
 *      `data-hovered` 留在早已捲出視窗的舊列上。CSS `:hover` 沒這問題(瀏覽器每幀自己算),
 *      AG Grid(`.ag-row:hover`)/ MUI X 都走 CSS;本表為了跨三個捲動區同步同一「邏輯列」才用代理,
 *      所以得自己補上瀏覽器免費提供的那一半 → `syncHoverUnderPointer` 在每次捲動 commit 後對一次。
 *
 * 量法:指標放在中央捲動區正中央後**完全不動**,逐幀用 `elementFromPoint` 取指標底下那一列,
 *   記錄它有沒有 `data-hovered` 以及背景色是不是透明。不變式 = **沒有任何一幀是「沒有 hover 反應」**。
 *   對照組(`--selftest`):注入 CSS 把 `[data-hovered]` 的底色改透明 → 必須紅(證明這支閘在該紅時會紅)。
 *
 * **2026-09-14 兩處修正**(列殼機制停用後,這支閘的前提與對照組雙雙失效):
 *   - 舊前提要求「真的出現過殼」,列殼停用後殼恆為 0,前提結構上不可能成立。改成
 *     「殼出現過 **或** 指標底下那一列真的換過(≥3 個不同的 data-row-index)」—— 兩種機制下都不會空轉。
 *   - 舊對照組改寫 bundle 裡殼列的 class 串,實測**改寫了 1 個 chunk 但 hover 照樣正常**
 *     (0/159 幀沒反應)—— 它打不到這支閘實際觀測的那個元素,是「該紅不會紅」的假對照。
 *     改成注入 CSS,直接讓觀測到的底色變透明,與實作寫法無關。
 *
 * **開 story(2026-09-25)**:改用 lib/launch-browser.mjs 的 openStory(全部瀏覽器閘共用的唯一實作)——
 *   Storybook 回報渲染完成(含 play)+ render-health + 被量的捲動區本身 + 版面連續 10 影格靜止,才開始放指標。
 *   取代原本的 `networkidle` + 固定睡 1500ms(兩者都是「畫面就緒」的代理)。story 開不起來 = 儀器失效:
 *   點名 story、附同源 404、exit 1(不用 2:lib/gate-selftest-meta.mjs 在 2026-09-25 修正前把 exit 2 讀成「環境起不來 → 略過」,沒量到會被 meta-test 當成綠)—— 不是產品裁決,**--selftest 下也不會被算成「對照組如預期紅了」**。
 *
 *   node scripts/gates/browser/data-table-row-under-pointer-invariant.mjs [--build=<dir>] [--cpu=4] [--selftest]
 */
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { launchBrowser, openStory, StoryRenderInstrumentError } from '../../lib/launch-browser.mjs'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'

const REPO = join(dirname(fileURLToPath(import.meta.url)), '../../..')
const arg = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d
const BUILD = arg('build', join(REPO, 'storybook-static'))
const CPU = Number(arg('cpu', '4'))
const SELFTEST = process.argv.includes('--selftest')
const STORY = 'design-system-components-datatable-%E5%B1%95%E7%A4%BA--roadmap-all-in-one'

const server = await startA11yStaticServer({ rootDirectory: BUILD, defaultFile: 'iframe.html' })
const browser = await launchBrowser()
let fail = 0
let instrument = null
try {
  const page = await browser.newPage({ viewport: { width: 1400, height: 800 } })
  const cdp = await page.context().newCDPSession(page)
  try {
    // 渲染完成(含 play)+ render-health + 被量的捲動區本身 + 版面連續 10 影格靜止(下一步就量捲動區的幾何放指標)
    await openStory(page, `${server.origin}/iframe.html?id=${STORY}&viewMode=story`, {
      waitFor: '[data-datatable-hscroll]', settleFrames: 10, navigationTimeoutMs: 120_000, timeoutMs: 60_000, notFound: server.notFound,
    })
  } catch (error) {
    if (!(error instanceof StoryRenderInstrumentError)) throw error
    instrument = error
  }
  if (!instrument) {
    // 對照組:直接讓這支閘**觀測到的那個底色**變透明。與實作寫的是哪一條 class 無關,
    // 所以不會像舊版那樣「改寫了 bundle 卻打不到觀測對象」。
    if (SELFTEST) await page.addStyleTag({ content: '[data-hovered]{background-color:transparent !important}' })
    if (CPU > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU })

    const box = await page.locator('[data-datatable-hscroll]').first().boundingBox()
    const X = Math.round(box.x + box.width / 2)
    const Y = Math.round(box.y + box.height / 2)
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: X, y: Y })
    // 400ms:等指標移入後的 hover 派送(mouseover → data-hovered)與底色 transition 走完,再量「放上去先有 hover 底色」這個前提
    await page.waitForTimeout(400)

    // 逐幀取樣裝在頁面內(每次 evaluate 的往返會把殼的存活期整段跳過去)
    await page.evaluate(([px, py]) => {
      const S = (window.__RUP = { rows: [], t0: performance.now() })
      const tick = () => {
        const row = document.elementFromPoint(px, py)?.closest('[role="row"]')
        S.rows.push(row
          ? { t: Math.round(performance.now() - S.t0), shell: row.hasAttribute('data-row-shell'), idx: row.getAttribute('data-row-index'), hovered: row.hasAttribute('data-hovered'), bg: getComputedStyle(row).backgroundColor }
          : { t: Math.round(performance.now() - S.t0), row: null })
        requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    }, [X, Y])

    const before = await page.evaluate(([px, py]) => {
      const row = document.elementFromPoint(px, py)?.closest('[role="row"]')
      return row ? { shell: row.hasAttribute('data-row-shell'), hovered: row.hasAttribute('data-hovered'), bg: getComputedStyle(row).backgroundColor } : null
    }, [X, Y])

    await cdp.send('Input.synthesizeScrollGesture', { x: X, y: Y, yDistance: -4000, speed: 6000 })
    // 2500ms 是取樣窗:手勢結束後頁內逐幀取樣繼續跑,涵蓋捲動停下後的列補齊期間(不變式要求「整段捲動與補齊期間」)
    await page.waitForTimeout(2500)
    const samples = await page.evaluate(() => window.__RUP.rows)

    const transparent = (bg) => !bg || bg === 'rgba(0, 0, 0, 0)' || bg === 'transparent'
    const dead = samples.filter((s) => s.row !== null && (!s.hovered || transparent(s.bg)))
    const shellFrames = samples.filter((s) => s.shell).length
    const ck = (name, ok, detail = '') => { console.log(`${ok ? '✓' : '✗'} ${name}${detail ? ' | ' + detail : ''}`); if (!ok) fail++ }

    // 這條是**正式跑**的前提。對照組刻意把底色改透明,它必然紅 —— 那是預期行為不是失敗,所以跳過。
    if (!SELFTEST) ck('前提:指標放上去先有 hover 底色(否則後面量的不是這件事)', !!before && before.hovered && !transparent(before.bg), JSON.stringify(before))
    const idxSeen = new Set(samples.map((s) => s.idx).filter((v) => v != null)).size
    ck(`前提:取樣涵蓋整段手勢(≥ 20 幀),且指標底下真的換過列或出現過殼(否則這支閘空轉)`,
      samples.length >= 20 && (shellFrames > 0 || idxSeen >= 3),
      `取樣 ${samples.length} 幀、其中殼 ${shellFrames} 幀、指標底下出現過 ${idxSeen} 個不同的列`)
    const detail = `沒有 hover 反應的幀 ${dead.length}/${samples.length}` + (dead.length ? `;最後一次在 ${dead[dead.length - 1].t}ms(${JSON.stringify(dead[dead.length - 1])})` : '')
    if (SELFTEST) {
      ck('對照組(注入 CSS 讓 [data-hovered] 底色透明):必須量到「游標在上面卻沒反應」', dead.length > 0, detail)
    } else {
      ck('指標完全不動時,底下那一列在整段捲動與補齊期間都有 hover 反應(底色 + data-hovered)', dead.length === 0, detail)
    }
  }
} finally {
  await browser.close()
  await server.stop()
}
if (instrument) {
  // 沒量到 ≠ 通過,也 ≠ 對照組紅了:一幀都沒取樣,本次不下任何判定
  console.log(`✗ ${instrument.message}`)
  process.exit(1)
}
if (SELFTEST) {
  // 對照組的成功條件 = 那條斷言**紅了**(fail === 0 代表破壞之後還是全綠 = 儀器該紅沒紅)。
  if (fail > 0) { console.log('\n✗ 對照組:破壞之後仍有斷言沒紅 —— 儀器無效'); process.exit(1) }
  console.log('\n✓ 對照組:底色改透明後如預期量到沒反應(儀器有效)')
  process.exit(0)
}
console.log(fail ? `\n✗ ${fail} 項未通過` : '\n✓ 指標底下的列:全程有 hover 反應')
process.exit(fail ? 1 : 0)
