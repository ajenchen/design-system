#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#六之三、Runtime perf budget canonical 「**送出的任何一幀,中央捲動區都不得有任何一帶是空的**」 sha:e40000e154e3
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
 * 虛擬捲動壓力測試(2026-09-08 建)
 *
 * 由來:user 報過「50 筆虛擬表捲一捲就會出錯」(總帳 E1)。三種假設都複現不出 ——
 *   (1) 純捲動 12 次全高來回  (2) 拖曳中大幅捲動 10 次  (3) 捲到各位置後改資料集(排序)+ 捲動中改視窗高度
 * 複現不出就不能宣稱修好,但可以留下「再發生會被抓到」的機制,這支就是。
 *
 * 判準兩條(缺一不可):
 *   - 沒有 JS 例外(網路資源載入失敗要排除 —— 沙箱擋外部頭像,那不是元件的錯,
 *     不濾掉的話會固定收到 84 個假錯,把真錯淹掉)
 *   - **畫面不能空掉**:user 說的「出錯」也可能是空白而不是例外,所以量可見列數,
 *     而不是只聽 console。
 */
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'
// 靜態 import(舊版以 process.cwd() 拼路徑動態載入 —— 不在 repo 根目錄執行就載到別處或載不到)
import { launchBrowser, openStory, StoryRenderInstrumentError } from '../../lib/launch-browser.mjs'
// `--static-dir <目錄>`:改壓另一份 Storybook 建置(預設 <repo>/storybook-static;對照組用刪掉 story 檔的副本)
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const staticDirArg = process.argv.find((a) => a.startsWith('--static-dir='))?.slice('--static-dir='.length)
  ?? (process.argv.includes('--static-dir') ? process.argv[process.argv.indexOf('--static-dir') + 1] : null)
const STATIC = resolve(staticDirArg ?? join(ROOT, 'storybook-static'))
// 從本次獨佔的建置快照供檔(lib/a11y-static-server.mjs),不再讀活的 storybook-static —— 2026-09-24 別的 agent 同時 build-storybook 清空目錄,導致本機誤紅。
const sv=await startA11yStaticServer({ rootDirectory: STATIC, defaultFile: 'iframe.html' })
// 失敗(非零結束或拋錯)一律附上同源 404 帳本:下面的 console 過濾會吞掉「Failed to load resource」,缺檔只看得到這裡
process.once('exit', (code) => { if (code && sv.notFound.length) console.error('同源 404:', [...new Set(sv.notFound)].join(', ')) })
const b=await launchBrowser(); const p=await b.newPage()
const errs=[]
let blankSeen = 0
// 沒壓到 ≠ 沒出錯:story 開不起來(儀器失效)或找不到可捲動容器(什麼都沒壓到)都要紅,不得當成通過
const notExercised = []
// 對照組:綠燈要能證明它「該紅的時候會紅」(M32 sub-invariant)。
// --selftest 會在頁面裡丟一個真的例外,這支必須抓到並以 exit 1 收場。
const SELFTEST = process.argv.includes('--selftest')
p.on('pageerror', e=>errs.push('pageerror: '+String(e).split('\n')[0].slice(0,160)))
p.on('console', m=>{ if(m.type()==='error' && !/ERR_NAME_NOT_RESOLVED|Failed to load resource/.test(m.text())) errs.push('console: '+m.text().slice(0,160)) })

for (const id of ['design-system-components-datatable-展示--virtual-scroll','design-system-components-datatable-展示--row-drag-with-virtualization']) {
  console.log('\n▶ ' + id.replace('design-system-components-',''))
  // 等 Storybook 回報渲染完成、畫面健康、表格列出現、版面連續靜止 10 個影格(虛擬列量測收斂)才開始壓
  // (取代舊的 load + 固定睡 1800ms —— 那只是「已渲染」的代理)。開不起來 → 儀器失效,點名 story、列 404。
  try {
    await openStory(p, `${sv.origin}/iframe.html?id=${encodeURIComponent(id)}&viewMode=story`, {
      waitFor: '[role="row"]', settleFrames: 10, notFound: sv.notFound,
    })
  } catch (error) {
    if (!(error instanceof StoryRenderInstrumentError)) throw error
    console.log(`  ✗ ${error.message}`)
    notExercised.push(`${id}:儀器失效 —— ${error.detail}`)
    continue
  }
  if (SELFTEST) await p.evaluate(() => { setTimeout(() => { throw new Error('selftest 故意丟的例外') }, 10) })
  const before = errs.length

  // 假設:捲動中「資料集改變」會讓虛擬化的量測快取對不上。
  // 用真實使用者做得到的手段去改資料集:排序、篩選、切換欄位顯示。
  const scroller = await p.evaluate(() => {
    const els=[...document.querySelectorAll('*')].filter(e=>e.scrollHeight>e.clientHeight+50)
    if(!els.length) return null
    els.sort((a,b)=>b.scrollHeight-a.scrollHeight)
    els[0].setAttribute('data-vs','1'); return { h: els[0].scrollHeight, c: els[0].clientHeight }
  })
  if(!scroller){ console.log('  ✗ 找不到可捲動容器 —— 這則 story 什麼都沒壓到'); notExercised.push(`${id}:story 已渲染完成,但找不到可捲動容器(什麼都沒壓到,不算通過)`); continue }
  console.log(`  捲動容器 ${scroller.c}px 視窗 / ${scroller.h}px 內容`)

  // 1) 捲到中段後立刻排序(資料重排,虛擬列全部換人)
  for (const frac of [0.5, 0.8, 0.2, 0.95, 0.35]) {
    await p.evaluate((f) => { const e=document.querySelector('[data-vs]'); e.scrollTop = e.scrollHeight*f }, frac)
    // 刻意的短間隔(壓力手法本身):捲動後虛擬列還在重畫時就排序,不是「已渲染」的代理
    await p.waitForTimeout(90)
    const sorted = await p.evaluate(() => {
      const h=[...document.querySelectorAll('[role="columnheader"] button, [role="columnheader"]')].find(x=>x.textContent?.trim())
      if(h){ h.click(); return h.textContent.trim().slice(0,12) } return null
    })
    // 給排序後的重排一小段時間再取樣(量的是「重排中/剛重排完」會不會空掉,刻意不等到完全靜止)
    await p.waitForTimeout(220)
    if (sorted) process.stdout.write(`  捲到 ${Math.round(frac*100)}% 後點欄頭「${sorted}」`)
    const st = await p.evaluate(() => {
      const sc=document.querySelector('[data-vs]')
      const rows=[...document.querySelectorAll('[role="row"]')]
      const vis=rows.filter(r=>{const b=r.getBoundingClientRect();return b.height>0 && b.bottom>0 && b.top<innerHeight})
      return { total: rows.length, visible: vis.length, scrollTop: Math.round(sc.scrollTop), h: sc.scrollHeight,
               firstText: (vis[1]||vis[0])?.textContent?.trim().slice(0,18) || '(空)' }
    })
    const nowErrs = errs.length - before
    const blank = st.visible <= 1
    if (blank) blankSeen++
    console.log(` → 列 ${st.total}/可見 ${st.visible} @${st.scrollTop}px「${st.firstText}」${blank ? '  ⚠️ 畫面空掉' : ''}${nowErrs ? `  ⚠️ ${nowErrs} 個 JS 錯` : ''}`)
  }

  // 2) 捲動中同時大幅改變視窗高度(重新量測)
  for (const h of [400, 900, 300, 1000]) {
    await p.setViewportSize({ width: 1280, height: h })
    await p.evaluate(() => { const e=document.querySelector('[data-vs]'); e.scrollTop = e.scrollHeight*0.7 })
    // 刻意的短間隔(壓力手法本身):視窗高度改變的重新量測還沒收斂就下一次改變
    await p.waitForTimeout(200)
  }
  console.log(`  視窗高度 400→900→300→1000 捲動中改變 → 累計錯誤 ${errs.length - before}`)
}
await b.close(); await sv.stop()

if (notExercised.length) {
  // 儀器失效 / 沒壓到:不是產品裁決,也不是通過(selftest 亦同 —— 沒壓到的對照組證明不了任何事)
  console.log(`\n✗ 虛擬捲動壓力測試有 ${notExercised.length} 則 story 沒壓到(exit 2,不是產品裁決,也不算通過):`)
  notExercised.forEach((e) => console.log('  ' + e))
  process.exit(2)
}
if (SELFTEST) {
  const caught = errs.some((e) => /selftest 故意丟的例外/.test(e))
  console.log(caught ? '\n✓ selftest:注入例外時這支確實會紅' : '\n✗ selftest:注入了例外卻沒抓到 —— 這支的綠燈不算證據')
  process.exit(caught ? 0 : 1)
}
if (errs.length || blankSeen) {
  console.log(`\n✗ 虛擬捲動壓力測試失敗:${errs.length} 個 JS 錯、${blankSeen} 次畫面空掉`)
  errs.slice(0, 8).forEach((e) => console.log('  ' + e))
  process.exit(1)
}
console.log('\n✓ 虛擬捲動壓力測試通過(排序、捲動、視窗高度變化交錯下無例外且畫面不空)')
