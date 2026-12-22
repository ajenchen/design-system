#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#六之三、Runtime perf budget canonical 「快取的正確性完全取決於 `epochDeps` / `headerEpochDeps` 有沒有列全:漏一個 = 舊列拿到過期資料」 sha:e40000e154e3
 * @implements-reviewed 2026-12-22: 六之三只加兩條做法與機械閘的 S4:「用指標拖欄寬時,別的列不重畫」、「從畫面量回來的值沒變就不呼叫 setState」、「停住時掛幾列、拖欄寬重畫幾次」,都由捲動成本閘 S4 數;本檔引的句子、門檻與量法都沒變,白名單補上拖欄寬用的 ref 與逐格表頭快取,判定規則不用改
 * @implements-reviewed 2026-12-20: 六之三這版(BL-723 規格核對 N1)只在「做法」骨架帶節點數那句補「有置右 / 置中欄時各多一個群組」(色條改照欄的對齊);本檔不量節點數,判定不用改
 * @implements-reviewed 2026-12-19: 六之三這版(BL-731)只改「零空白不變條件」底下骨架底怎麼畫的說明:「做法」寫明新的結構(新句「一帶只能有一個 `<svg>`、線自己不帶 `transform`」),「已知殘留」補 2026-12-19 的更正(每塊磚的光柵成本與兩處換畫法)。骨架底的結構與位置由表格主閘 S1 守;本檔引的句子、門檻與量法都沒變,本檔判定不用改
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#六之三、Runtime perf budget canonical 「比每一列的答案、不比函式身分」 sha:e40000e154e3
 * @implements-reviewed 2026-12-13: 六之三這版(BL-011 第 1 步)只把「元素快取」那一條的 v8 寫法改成 v9(新字「`table.store.state`(v8 `table.getState()`)」);門檻、量法與零空白目的地都沒變,本檔判定不用改
 * @implements-reviewed 2026-12-17: 六之三這版只把三段歷史紀錄逐字搬到 governance/planning/2026-12-17-bl011-scroll-performance-evidence.md,原處各留一段索引(新字「同一輪量到、但沒有採用的三條(2026-09-10,三容器結構)與當時的根因」「出殼的判準(2026-09-11;列殼已停用,判準不再作用)」);本檔引的句子、門檻與量法一字未改,判定不用改
 * @implements-reviewed 2026-12-17: 六之三同一天第三次改:加一段「鍵盤捲一列只動換進來的那一列(2026-12-17,BL-011)」與機械閘的 S1(由捲動成本閘守),「單列操作只重畫那一列」的毫秒數改成指到證據檔;本檔引的句子、門檻與量法都沒動,判定不用改
 * @implements-reviewed 2026-12-17: 六之三同一天第四、五、六次改:第四次加「只有開始捲動那一刻名片開著的那一列照舊換成輕量版」與機械閘的 S2,第五次再補一句「捲動途中才打開的名片(開啟延遲在捲動中才到)打開的那一刻同樣只換那一列 —— 捲動期間沒有名片開著」、472 / 1682 兩個數字標明起點是哪一個提交,機械閘加 S3(名片正要開時慢慢捲,由捲動成本閘守),第六次把 S3 的儀器條件改成「名片打開的那一趟,打開之前相鄰兩次捲動隔了 140ms 以上 = 中途停過」(名片沒打開的那一趟不看間隔);本檔引的句子、門檻與量法都沒動,判定不用改
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#六之三、Runtime perf budget canonical 「這一列有沒有被選、哪一格在編輯 / 是格游標 / 在範圍內,是 `rowEl` 的每列依賴(`rowCellStateKey`),不在全表依賴」 sha:e40000e154e3
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#六之三、Runtime perf budget canonical 「`tableOptions` 比內容(`lib/render-input-deps.ts`:逐鍵、`state` 往下一層,`on*` 與只在算列模型時才讀的函式不比)」 sha:e40000e154e3
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#六之三、Runtime perf budget canonical 「勾一列、點一格進編輯、試算表移格游標 / 拉範圍,只有答案變了的那幾列重算」 sha:e40000e154e3
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#六之三、Runtime perf budget canonical 「列在樹裡的位置與子孫(`lib/row-cache-key.ts` `rowStructureSignature`:序位、層級、父列 id、子樹)」 sha:e40000e154e3
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#六之三、Runtime perf budget canonical 「列的渲染函式在列物件與格物件上能讀哪些成員由同一支閘逐一列管」 sha:e40000e154e3
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#六之三、Runtime perf budget canonical 「另逐字對照傳進去的是那一列(那一格)自己的 id」 sha:e40000e154e3
 * @implements-reviewed 2026-12-20: 六之三只改三處說明 —— 色條群組改成「每種對齊一個群組位移」(對齊 data-table.tsx 的 2–4 組)、兩處 AG 數字補「自建的同內容對照頁」與示範頁的套件出處;預算、判準與數字都沒動,本檔判定不用改
 * @implements-reviewed 2026-12-19: 六之三這版(第二輪規格核對 N10)只改「元素快取」那一條裡「序位留在鍵裡」這個取捨的理由與數字 —— 改引規格核對者在純表格頁量的數字(不降速在一個影格內;降速 4 倍沒到標竿、列為已知取捨),原本含對話框範例的數字留作補充。本檔引的句子、門檻與量法都沒變,本檔判定不用改
 * @implements-reviewed 2026-12-19: 只改出處標示(BL-269:查無原話的改標 AI 推導、找得到原話的補逐字),data-table-scroll-performance.spec.md#六之三、Runtime perf budget canonical 規範字沒變,判定不用改;改到的字:「**列元素快取的鍵不是列物件(2026-12-18,BL-677)**:資料陣列一換,表格引擎重建全部列物件,所以」「是不是同一列」「直接比內容 —— 列資料的身分(`row.original`,命中時再比第一層欄位值)、列在樹裡的位置與子孫(`lib/row-cache-key.ts` `rowStructureSignature`:序位、層級、父列 id、子樹)、同層有沒有可展開的列、可不可以展開與有沒有展開。」「沿用舊元素時它閉包裡是上一輪的列物件,所以列的渲染函式在列物件與格物件上能讀哪些成員由同一支閘逐一列管(`ROW_MEMBER_READS` / `CELL_MEMBER_READS`:只准讀」「每列依賴保證與新列物件相同」「或」「經 `row.table` 即時查」「的成員;多讀一個、把列物件交給沒列管的函式、另取別名 → 紅),白名單上」「每列只讀自己」「的讀法另逐字對照傳進去的是那一列(那一格)自己的 id(`OWN_ID_READS`;BL-678)。」「做法:這一列有沒有被選、哪一格在編輯 / 是格游標 / 在範圍內,是 `rowEl` 的每列依賴(`rowCellStateKey`),不在全表依賴;產品每次重畫現做的 props 不再換掉整張表 —— `tableOptions` 比內容(`lib/render-input-deps.ts`:逐鍵、`state` 往下一層,`on*` 與只在算列模型時才讀的函式不比)、`pinnedLeftColumns` / `pinnedRightColumns` 內容相同就沿用、`onCellCommit` 事件當下才讀、`rowActions` 換身分只讓每列的操作格重跑(傳穩定的參照連這一格都不重跑)、產品的逐列函式(`isRowSelectable` / `getRowAriaLabel` / `getRowHasExtraContent` / `getRowCanDrag` / `getRowDragDisabledReason`)比每一列的答案、不比函式身分(2026-12-19:傳行內函式不再讓整張表掛著的列全部重算;範例」「不可選取的列」「勾一列,真的重算的列元素 12 → 2)。」「**送出一格編輯只重算那一列(2026-12-18,BL-677)**:資料陣列換了、列物件全部重建,資料沒換身分而且位置沒變的列照樣沿用(500 列範例送出一格:真的重算的列元素 93 → 3;時間在證據檔第四節)。」「產品端的條件:改到的列給新物件、沒改到的列沿用原物件(每列都換新物件 = 每列都重算,結果正確、只是沒省到);就地改第一層欄位再傳新陣列照樣重畫,更深一層(欄位裡的物件 / 陣列)就地改比不到;樹狀資料改一個子列時它每一層上層列都要換新物件(那幾列跟著重畫,同層沒改到的兄弟列不重畫);自訂格讀別列的資料(父列、兄弟列)時別列變了這一列不重畫 —— 把那份資料放進這一列的資料,或讓 `columns` 換身分。」「新增 / 刪除一列時位置變了的列(它後面的每一列)仍重算:序位在鍵裡(`aria-rowindex` 與欄的 `accessorFn(row, index)` 都讀它)。」「序位不退出鍵(2026-12-19 判定):把序位拿出鍵的實驗建置,500 列範例新增一列 92.0 → 84.9ms、刪除一列 77.3 → 71.2ms,最多省 6–7ms(其餘在範例的對話框與提示訊息),而自訂格可以經 `row.index` 讀序位、表格偵測不到,退出之後那種格會顯示舊序號 —— 要安全退出得先加新的公開宣告,不值得。」「做法:捲動中的輕量版只給捲動中才掛上的列,畫過完整版的列不降回去(`data-table.tsx` `RowScrollGate`),一次重畫只換進一兩列的慢速捲動(鍵盤捲一列、慢慢滾)新列直接畫完整版、不先畫輕量版停捲再補(2026-12-18,BL-679;`SLOW_SCROLL_MAX_ENTERING_ROWS`,換進三列以上照舊先畫輕量版),只有開始捲動那一刻名片開著的那一列照舊換成輕量版(名片立刻收起;留著的話表格一捲,名片就跟著頭像移到指標底下、把之後的滾輪接走),捲動途中才打開的名片(開啟延遲在捲動中才到)打開的那一刻同樣只換那一列 —— 捲動期間沒有名片開著;格游標框的收起由圖層根節點上的標記決定,不用掛在表格根節點的 `:has()`(`data-table-interaction-layer.tsx` `useCellControlFocusMark`)。」「**機械閘** = `scripts/gates/browser/data-table-scroll-cost.mjs`:R0 每步真的重算的列 ≤ 換列數 + 2、R1 屬性變動、R2 節點增減、R3 commits ≤ 8(固定版本回歸預算:1 次虛擬捲動 + 5 次新列掛載副作用鏈,全在新列;Radix Tooltip / Checkbox 的 ref-state 可 batching,ref → 量測有先後依賴不能併)、**R4 單步內舊列裡被碰到的元件 fiber(含 bailout)最大值 ≤ 12(實測 0;舊列 = 步前就存在且不是最近 2 步內掛載的列,新列的掛載副作用鏈會跨到下一步的量測窗)、R5 表頭 ≤ 4(實測 0)**(fiber 歸因,React DevTools 同法;PerformedWork 會漏算」「執行了但 bailout」「所以另計 touched;逐步最大值不是平均;計數器丟例外即紅)、**R6 單列操作只重畫那一列:真的用滑鼠勾一列、點一格進編輯、送出一格編輯(最上層、沒有子列的列;2026-12-18,BL-677),真的重算的列元素各 ≤ 3(一列的左 / 中 / 右三段;量到 0、沒進編輯或格裡的字沒變 = 儀器失效);試算表範例另量三步(2026-12-18,BL-678)—— 方向鍵在畫面內移格游標、Shift+方向鍵拉範圍、Shift+點格,每一步真的重算的列元素 ≤ 答案變了的列數 × 段數(答案 = 這一列哪幾格在範圍裡、格游標在不在這一列,步前步後各從畫面讀一次),畫面要到那一步該有的樣子(游標到下一列 / 範圍蓋到該蓋的格)而且不得帶出捲動;同一趟跑對照組:拿掉」「格層級狀態」「那一項每列依賴後再拉一次範圍,同一套判定必須紅(列不重畫、範圍底色停在舊的樣子)**、**S1 鍵盤捲一列只動換進來的那一列:試算表範例用方向鍵把格游標移出可視範圍按 4 下,按下之前就掛著的列節點增刪 0 筆、單次樣式重算 ≤ 300 個元素、新換進來的列掛上之後它裡面的節點增刪 0 筆(= 直接畫完整版,沒有先畫輕量版停捲再換;2026-12-19)(同一趟跑三個對照組:表格根節點加回 `:has()` 規則必須超標、捲動時在舊列裡加減一個節點必須數得到、把」「慢速捲動新列直接畫完整版」「關掉必須數得到新列裡的增刪;捲動盒沒動或沒看到新節點 = 儀器失效)**、**S2 名片開著時開始捲動只換那一列:滑到頭像等名片打開後用滾輪捲,名片 1000ms 內收起而且那一列換成輕量版、收起後滾輪照常捲動表格、別列的頭像節點不換(名片沒打開或捲動盒沒動 = 儀器失效)**、**S3 名片正要開時慢慢捲,捲動期間名片不打開:滑到頭像後立刻用滾輪連續慢捲 1500ms(每 25ms 一小步、來回 1px,淨往下慢慢移,指標一直在同一個頭像上),捲動期間名片不打開、緊接著再滾兩格表格多捲 150px 以上(名片打開的那一趟,打開之前相鄰兩次捲動隔了 140ms 以上 = 中途停過,那一趟不算、重量;連 3 趟都這樣、滑到時指標底下不是有名片的頭像、慢捲結束時指標已經不在頭像上或慢捲的捲動不到 10 次 = 儀器失效)**、1px 步進 gBCR;`--selftest` = 預算歸零必紅 + 正向對照組(點全選 → 表頭與舊列都必須量到 render)。」「**零空白不變條件(2026-09-12;user 2026-09-12 原話(逐字)」「我認為任何情境」「理想」「上都不應該看到空白，但也不應該為了達成此目的而讓體驗和互動卡頓」「(登記簿 UD-H10);」「確認,改 data-table.tsx」「是轉述,查無原話 —— 2026-12-19 改標 AI 推導,BL-269)**:**送出的任何一幀,中央捲動區都不得有任何一帶是空的** —— 而且**不得為了達成它而讓幀距或長工變差**。」
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#九、Row Actions 「函式換身分時每列的操作格各重跑一次、列的其他格不動(2026-12-17)」 sha:e6c955019757
 * DataTable 列 / 表頭元素快取的依賴完整性閘(2026-09-08;Codex R7 校正後 v2)。
 *
 * 列元素快取(`data-table.tsx` 的 `rowElCacheRef` + `rowRenderEpoch`)與表頭快取(`headerElCacheRef` + `headerCellsEpoch`)
 * 靠手列的 `epochDeps` / `headerEpochDeps` 判斷「舊元素可以直接重用」。手列會漏:I2 抓到 `resolvedWidths`(自動分配欄寬)
 * 沒列 → 欄寬變了舊列不重算,顯示↔編輯寬差 0.59px。本閘用 TypeScript 語法樹把 `renderRowFresh` / `renderHeaderRowFresh`
 * (含它們呼叫的、宣告在祖先作用域裡的 helper)讀到的每一個外層變數列出來,每一個都必須 (a) 在 deps 裡,或 (b) 在白名單
 * (附「為何不需要」的理由)。多出任何一個未分類的變數就紅。
 *
 * 本閘能證明什麼、不能證明什麼(Codex R7 Q4 verdict,逐字採納):
 * - 能:直接讀取的外層變數有沒有進 deps(lexical free variables)。
 * - 不能:透過 `ref.current`、`table.getState()` / `table.options` 等 getter 讀到的**可變值**——那些要靠 deps 明列對應的
 *   state / props(`tableStateForEpoch.*`、`tableOptions`),本閘只確認 `table` / ref 本身有被分類;也不能檢查 useCallback
 *   本體的 stale capture(那是 exhaustive-deps lint 的職責,本 repo 目前沒開)。
 *
 * 對照組(M32「儀器要先有對照組」):`--selftest` (1) 把 `resolvedWidths` 從 deps 拿掉必須紅;(2) 四個合成 fixture 覆蓋
 * Codex R7 抓到的假陰性:巢狀作用域同名遮蔽、`function` 宣告的 helper、同名 helper 覆蓋、型別位置的識別字不算讀取。
 */
import ts from 'typescript'
import { readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const REPO = join(dirname(fileURLToPath(import.meta.url)), '../../..')
const FILE = join(REPO, 'packages/design-system/src/components/DataTable/data-table.tsx')
const SELFTEST = process.argv.includes('--selftest')
const renderInput = await import(join(REPO, 'packages/design-system/src/components/DataTable/lib/render-input-deps.ts'))
const rowKey = await import(join(REPO, 'packages/design-system/src/components/DataTable/lib/row-cache-key.ts'))

/** 不需要進 epochDeps 的外層變數 + 理由(每一條都是可驗證的事實) */
const ALLOW_ROW = {
  cellEl: 'render-time helper,本閘已展開其自由變數',
  colsToIds: 'render-time helper,本閘已展開其自由變數',
  getRegionCells: 'render-time helper,本閘已展開其自由變數',
  hoverProps: 'render-time helper(回傳空物件),本閘已展開其自由變數',
  isLastInRegion: 'render-time helper,本閘已展開其自由變數',
  renderCellContent: 'render-time helper,本閘已展開其自由變數',
  inFirstLineSlot: 'render-time helper(BL-045 第一行盒包裝,只讀模組常數 FIRST_LINE_SLOT),本閘已展開其自由變數',
  rowVerticalAlign: 'render-time helper(BL-168 (8)(9):這一列實際的對齊 = resolveRowVerticalAlign(整張表的對齊, 這一列此刻有沒有格子錯誤 / 產品宣告的額外內容)),本閘已展開其自由變數(middleAligned、cellErrors 須在 epochDeps:任一變了,列就重畫;getRowHasExtraContent 比每一列的答案,見 PER_ROW_DEPS)',
  isCenter: 'renderBodyRows 的 per-region 常數;快取 key 含 regionKey,不同 region 不共用快取(primary 分配改成動態時本條失效)',
  isRight: 'renderBodyRows 的 per-region 常數;快取 key 含 regionKey',
  isPrimaryRegion: 'renderBodyRows 的 per-region 常數;快取 key 含 regionKey',
  regionRole: 'renderBodyRows 的 per-region 常數;快取 key 含 regionKey',
  setEditingCellId: 'useState setter,身分恆定',
  setRangeAnchor: 'useState setter,身分恆定',
  setRangeFocus: 'useState setter,身分恆定',
  setSelectedCellId: 'useState setter,身分恆定',
  sharedRowHeights: '每列只讀 `.get(idx)` / `.has(idx)`;Map<number, number> 下 get 為 undefined ⇔ !has,已在 rowEl 的 per-row deps(`sharedRowHeights.get(idx)`)',
  table: 'TanStack v9 useTable 第一次回傳的包裝物件(data-table.tsx 以 useRef 固定)身分恆定,但它的 state / options 會變:state 經 tableStateForEpoch.* 個別列入、options 經 tableOptions 與各 enable* prop 列入;自訂 header / cell renderer 若讀 table 其他狀態不在本閘保證內',
  cols: 'renderBodyRows 的 per-region 參數,已在 rowEl 的 per-row deps',
  radioTabStopId: '每列只讀「自己是不是單選的 Tab 停點」(`rowId === radioTabStopId`),已在 rowEl 的 per-row deps(`row.id === radioTabStopId`;BL-366,虛擬捲動換範圍時只重畫變的兩列)',
  tableRef: 'useRef;只在列節點的 ref callback 解開當下讀 .current(BL-062 列被移除後的焦點接力,data-table-removal-focus.ts),不是 render 輸入',  isSelectedId: '每列只讀「自己有沒有被選」(選取格的 `isSelectedId(rowId)`),已在 rowEl 的 per-row deps(`enabled && isSelectedId(row.id)`;2026-12-17 BL-011:勾一列只重畫那一列,不放全表 epoch)',
  editingCellId: '每格只讀「正在編輯的是不是自己」(`isEditingThisCell`),已在 rowEl 的 per-row deps(`rowCellStateKey(row.id)` 逐欄用同一個算式比;2026-12-17 BL-011)',
  selectedCellId: '每格只讀「格游標是不是在自己」(`isSelectedCell`),已在 rowEl 的 per-row deps(`rowCellStateKey(row.id)`;2026-12-17 BL-011)',
  rangeCellIdSet: '每格只讀「選取範圍有沒有蓋到自己」(`data-range-cell`),已在 rowEl 的 per-row deps(`rowCellStateKey(row.id)`;2026-12-17 BL-011)',
  isRowSelectable: '產品的逐列函式(多半是行內函式,每次重畫換身分):每列只讀「自己能不能選」,已在 rowEl 的 per-row deps(`enabled && isRowSelectable != null && !isRowSelectable(row.original)`;2026-12-19)',
  getRowAriaLabel: '產品的逐列函式:每列只讀「自己的選取框讀屏名」,已在 rowEl 的 per-row deps(`enabled && getRowAriaLabel?.(row.original)`;2026-12-19)',
  getRowHasExtraContent: '產品的逐列函式:每列只讀「自己此刻有沒有額外內容」(rowVerticalAlign),已在 rowEl 的 per-row deps(`getRowHasExtraContent?.(row.original) === true`;2026-12-19)',
  rowDragDisabledReasonOf: '包住產品的 getRowCanDrag / getRowDragDisabledReason 與 labels:每列只讀「自己的把手停用原因」,已在 rowEl 的 per-row deps(把手出現的條件 && `rowDragDisabledReasonOf(row.id)`;2026-12-19)',
  rangeAnchorRef: 'useRef;只在格的點擊事件當下讀 .current(Shift+點格時有沒有範圍起點),不是 render 輸入(2026-12-17 BL-011:rangeAnchor 不再是全表依賴,沒重畫的列經 ref 讀最新值)',
}
/**
 * 逐列依賴(2026-12-17 BL-011):白名單理由寫「已在 rowEl 的 per-row deps」的名字,這裡逐一驗 rowEl 的 deps 陣列真的有那個算式 ——
 * 名字放進白名單、算式卻沒進每列依賴 = 狀態變了舊列不重畫(勾了不打勾、游標框不動),而上面的自由變數檢查看不出來。
 */
const PER_ROW_DEPS = {
  cols: 'cols',
  sharedRowHeights: 'sharedRowHeights.get(idx)',
  radioTabStopId: 'row.id === radioTabStopId',
  isSelectedId: 'enabled && isSelectedId(row.id)',
  editingCellId: 'rowCellStateKey(row.id)',
  selectedCellId: 'rowCellStateKey(row.id)',
  rangeCellIdSet: 'rowCellStateKey(row.id)',
  isRowSelectable: 'enabled && isRowSelectable != null && !isRowSelectable(row.original)',
  getRowAriaLabel: 'enabled && getRowAriaLabel?.(row.original)',
  getRowHasExtraContent: 'getRowHasExtraContent?.(row.original) === true',
  rowDragDisabledReasonOf: 'enableRowDrag && ((row.depth ?? 0) === 0 || enableSubRowDrag) && isPrimaryRegion && rowDragDisabledReasonOf(row.id)',
}
/**
 * 產品的逐列函式(2026-12-19):比每一列的答案、不比函式身分(產品多半傳行內函式,比身分 = 產品每重畫一次整張表掛著的列全部重算)。
 * 所以這幾個名字不得回到全表依賴;勾選一列的處理函式(它在全表依賴)也不得把 isRowSelectable 列進自己的依賴 —— 事件當下經 ref 讀。
 */
const ROW_ANSWER_FUNCTIONS = ['isRowSelectable', 'getRowAriaLabel', 'getRowHasExtraContent', 'rowDragDisabledReasonOf']
const TOGGLE_ROW_SHAPE = /const selectableNow = isRowSelectableRef\.current\n[\s\S]{0,2600}?\n  \}, \[mode, setSelection\]\)/
/**
 * tableOptions 用內容判斷有沒有變(`lib/render-input-deps.ts`)。那份清單(`LAZY_FUNCTION_KEYS`)上的函式不比身分,所以每個鍵都要在這裡寫明
 * 「它的結果由誰守」:`rowDep` = rowEl 的每列依賴直接比結果(少了那一項 = 函式換了舊列不重畫);`modelOnly` = TanStack 只在算列模型時讀,
 * 身分本來就不觸發重算(出處見該檔檔頭)。清單與這裡對不上(多一個沒著落的鍵、少一個)→ 紅。
 */
const LAZY_KEY_COVERAGE = {
  getRowCanExpand: { rowDep: 'row.getCanExpand()' },
  getIsRowExpanded: { rowDep: 'row.getIsExpanded()' },
  getRowId: { modelOnly: '列 id 在建列物件時算一次(coreRowsFeature.utils.js:200),之後讀 row.id' },
  getSubRows: { modelOnly: '核心列模型的依賴只有資料(createCoreRowModel.js:17)' },
  globalFilterFn: { modelOnly: '篩選後列模型的依賴是上游列模型與篩選狀態(createFilteredRowModel.js:27)' },
}
/** `tableOptionsRenderDeps` 判定表:[說明, 前一次的 options, 這一次的 options, 期望「算有變」嗎](期望值是規則,不是抄輸出) */
const fnA = () => 1; const fnB = () => 2; const sortingA = [{ id: 'a', desc: false }]; const metaA = { k: 1 }
const RENDER_INPUT_TABLE = [
  ['行內物件、內容每一項都同一個 → 沒變', { enableSorting: true, state: { sorting: sortingA } }, { enableSorting: true, state: { sorting: sortingA } }, false],
  ['布林選項變了 → 有變', { enableSorting: true }, { enableSorting: false }, true],
  ['state 裡的值換了 → 有變', { state: { sorting: sortingA } }, { state: { sorting: [] } }, true],
  ['state 多一個鍵 → 有變', { state: { sorting: sortingA } }, { state: { sorting: sortingA, expanded: {} } }, true],
  ['on* 事件回呼換了身分 → 沒變', { onSortingChange: fnA, state: {} }, { onSortingChange: fnB, state: {} }, false],
  ['getRowId / getSubRows / globalFilterFn 換了身分 → 沒變(TanStack 只在算列模型時讀)', { getRowId: fnA, getSubRows: fnA, globalFilterFn: fnA }, { getRowId: fnB, getSubRows: fnB, globalFilterFn: fnB }, false],
  ['getRowCanExpand / getIsRowExpanded 換了身分 → 沒變(結果由每列依賴守)', { getRowCanExpand: fnA, getIsRowExpanded: fnA }, { getRowCanExpand: fnB, getIsRowExpanded: fnB }, false],
  ['不在清單上的函式換了身分 → 有變', { getRowCanSelect: fnA }, { getRowCanSelect: fnB }, true],
  ['meta 物件換了身分 → 有變', { meta: metaA }, { meta: { k: 1 } }, true],
  ['清單上的鍵給的不是函式(布林)→ 照值比', { getRowCanExpand: true }, { getRowCanExpand: false }, true],
  ['undefined 與空物件 → 沒變', undefined, {}, false],
  ['少一個鍵 → 有變', { enableSorting: true, enableHiding: true }, { enableSorting: true }, true],
]
/**
 * 列物件(TanStack Row)在列的渲染函式裡能讀的成員(2026-12-18 BL-677)。
 * 列元素快取沿用上一次的元素時,它閉包裡的是**上一輪的列物件**(資料陣列一換,表格引擎重建全部列物件;lib/row-cache-key.ts 檔頭)。
 * 舊列物件上能讀的成員只有兩種:(a) 值由 rowEl 的每列依賴保證與新列物件相同;(b) 經 row.table 即時查表格此刻的狀態。
 * 每一項寫明是哪一種;多一個沒列的成員、把整個列物件交給沒列管的函式、另取別名 → 紅。
 * 看得到的範圍:名字叫 `row` 的變數、任何 `x.row`(例 `cell.row`)。參數換了別的名字的看不到 —— 所以 ROW_HANDOFF 另驗 helper 的參數名。
 */
const ROW_MEMBER_READS = {
  id: '(a) 快取的鍵含列 id;同一個鍵 = 同一個 id',
  original: '(a) rowEl 每列依賴第 0 項 row.original(身分);命中時再比第一層欄位值(sameRowData)',
  depth: '(a) rowEl 每列依賴 rowStructureKey(row)(lib/row-cache-key.ts 簽章含層級)',
  getVisibleCells: '(a) 格的清單由欄決定(欄可見性 / 順序在全表依賴 tableStateForEpoch.*、cols 在每列依賴);格物件上能讀的成員另由 CELL_MEMBER_READS 列管',
  getCanExpand: '(a) rowEl 每列依賴 row.getCanExpand()(每次 render 用新列物件算、比結果)',
  getIsExpanded: '(b) 經 row.table 以列 id 讀表格此刻的展開狀態;結果另在 rowEl 每列依賴 row.getIsExpanded()',
  getToggleExpandedHandler: '(b) 回傳的函式在點擊當下以列 id 切換表格此刻的展開狀態;它在 render 時記下的「可不可以展開」= rowEl 每列依賴 row.getCanExpand()',
}
/** 格物件(這一列的舊格)能讀的成員,同上 */
const CELL_MEMBER_READS = {
  id: '(a) `${列 id}_${欄 id}`:列 id 在快取的鍵、欄在 cols',
  column: '(a) 欄物件;cols 在每列依賴(欄定義換了 cols 換身分)',
  row: '這一格所屬的列物件 —— 能讀的成員照 ROW_MEMBER_READS',
  getValue: '(a) accessorFn(row.original, row.index)(table-core coreRowsFeature.utils.js:40-46):row.original 在每列依賴第 0 項、row.index 在 rowStructureKey(row)',
  getContext: '交給產品的 cell renderer(flexRender);裡面的列物件能安全讀的範圍寫在 lib/row-cache-key.ts 檔頭「守不到的」與 data-table-scroll-performance.spec.md「六之三」的「送出一格編輯只重算那一列」',
}
/** 整個列物件可以交給誰:都是本閘會展開的 helper,而且收它的那個參數必須叫 `row`(才看得到它在裡面讀了什麼) */
const ROW_HANDOFF = {
  getRegionCells: 'render-time helper,本閘已展開',
  rowVerticalAlign: 'render-time helper,本閘已展開',
}
/**
 * 「這一列是不是同一列」的每列依賴(2026-12-18 BL-677):少任何一項 = 那件事變了舊列不重畫。
 * 另驗:同層可展開旗標是 rowEl 算一次、同時放進依賴並交給 renderRowFresh 的同一個值;命中時再比第一層欄位值;快取存快照;
 * 列清單(rows)不在全表依賴(放了 = 送出一格編輯整張表掛著的列全部重算)。
 */
const ROW_IDENTITY_DEPS = {
  'row.original': '列資料的身分',
  'rowStructureKey(row)': '這一列在樹裡的位置與子孫(lib/row-cache-key.ts)',
  siblingExpand: '同層有沒有可展開的列(第一個內容格的箭頭佔位)',
}
const ROW_IDENTITY_SHAPES = [
  ['同層可展開旗標在 rowEl 算一次、緊接著放進每列依賴', /const siblingExpand = siblingsCanExpand\(row\)\n\s*const deps: unknown\[\] = \[/],
  ['同一個旗標交給 renderRowFresh(畫出來的與依賴比的是同一個值)', /renderRowFresh\(row, idx, opts, siblingExpand\)/],
  ['命中時再比第一層欄位值(就地改欄位再傳新陣列也要重畫)', /if \(hit && depsSame && \(hit\.row === row \|\| sameRowData\(hit\.data, row\.original\)\)\)/],
  ['快取存這一次的列物件與第一層欄位值快照', /rowElCacheRef\.current\.set\(cacheKey, \{[^}\n]*\brow, data: rowDataSnapshot\(row\.original\) \}\)/],
]
/** 這兩支每一代(列清單換身分)重算一次的 helper 必須讀到的外層變數:少讀一個 = 那件事變了還拿上一代的答案 */
const ROW_IDENTITY_HELPERS = [
  { fn: 'rowStructureKey', reads: ['rows', 'rowStructureRef'] },
  { fn: 'siblingsCanExpand', reads: ['rows', 'rowRenderEpoch', 'tableOptions', 'table', 'siblingExpandRef'] },
]
/**
 * 白名單上「每列只讀自己」的讀法,傳進去的必須是那一列(那一格)自己的 id(2026-12-18 BL-678 (2))。
 * 修前白名單只比名字:之後有人在格的渲染裡寫 `isSelectedId(別列的 id)`、或在事件閉包裡讀 `selectedCellId`,名字照樣放行,
 * 而那一列的每列依賴只比自己的答案 —— 別列變了它不重畫。這裡把每一處用法(區域別名先展開成原式)逐字對照;對不上 → 紅。
 */
const OWN_ID_READS = {
  isSelectedId: ['isSelectedId(cell.row.id)'],
  radioTabStopId: ['cell.row.id === radioTabStopId'],
  editingCellId: ['editingCellId === cellEditId(cell.row.id, cell.column.id)'],
  selectedCellId: ['selectedCellId === `${cell.row.id}:${cell.column.id}`'],
  rangeCellIdSet: ['rangeCellIdSet.has(`${cell.row.id}:${cell.column.id}`)'],
  sharedRowHeights: ['sharedRowHeights.get(idx)', 'sharedRowHeights.has(idx)'],
}
/** lib/row-cache-key.ts 判定表(期望值是規則,不是抄輸出)。列物件用最小形狀:{ index, depth, parentId, original, subRows } */
const dA = { n: 'a' }; const dB = { n: 'b' }; const dC = { n: 'c' }; const dD = { n: 'd' }; const dP = { n: 'p' }
const flatRow = (index, original) => ({ index, depth: 0, parentId: undefined, original, subRows: [] })
const treeRow = (index, depth, parentId, original, subRows = []) => ({ index, depth, parentId, original, subRows })
const kids = (...list) => list.map((item, i) => (Array.isArray(item) ? treeRow(i, 1, 'p', item[0], item[1].map((g, j) => treeRow(j, 2, 'x', g))) : treeRow(i, 1, 'p', item)))
const parentRow = (original, ...list) => treeRow(0, 0, undefined, original, kids(...list))
const ROW_STRUCTURE_TABLE = [
  ['平面列、序位相同 → 同', flatRow(3, dA), flatRow(3, dA), true],
  ['平面列、資料換了而序位相同 → 同(自己的資料由每列依賴第 0 項比,不在簽章)', flatRow(3, dA), flatRow(3, dB), true],
  ['平面列、序位變了 → 不同', flatRow(3, dA), flatRow(4, dA), false],
  ['子列、位置與父列都相同 → 同', treeRow(1, 1, 'p', dA), treeRow(1, 1, 'p', dA), true],
  ['子列換了父列 → 不同', treeRow(1, 1, 'p', dA), treeRow(1, 1, 'q', dA), false],
  ['子列層級變了 → 不同', treeRow(1, 1, 'p', dA), treeRow(1, 2, 'p', dA), false],
  ['子列在父層的序位變了 → 不同', treeRow(0, 1, 'p', dA), treeRow(1, 1, 'p', dA), false],
  ['父列、子列物件是新的而資料是同一批 → 同', parentRow(dP, dA, dB), parentRow(dP, dA, dB), true],
  ['父列自己的資料換了、子列沒變 → 同(自己的資料由第 0 項比)', parentRow(dP, dA, dB), parentRow(dD, dA, dB), true],
  ['父列、其中一個子列的資料換了 → 不同', parentRow(dP, dA, dB), parentRow(dP, dA, dC), false],
  ['父列、多一個子列 → 不同', parentRow(dP, dA), parentRow(dP, dA, dB), false],
  ['父列、少一個子列 → 不同', parentRow(dP, dA, dB), parentRow(dP, dA), false],
  ['父列、子列順序換了 → 不同', parentRow(dP, dA, dB), parentRow(dP, dB, dA), false],
  ['父列、孫列的資料換了 → 不同', parentRow(dP, [dA, [dC]], dB), parentRow(dP, [dA, [dD]], dB), false],
  ['父列、孫列升成子列(前序的資料順序相同、層級不同)→ 不同', parentRow(dP, [dA, [dC]], dB), parentRow(dP, dA, dC, dB), false],
  ['平面列變成有子列 → 不同', flatRow(0, dP), parentRow(dP, dA), false],
]
/** [說明, 做出列資料, 快照之後對它做的事, 期望「與快照相同」嗎] */
const ROW_DATA_TABLE = [
  ['沒動 → 同', () => ({ a: 1, b: 'x' }), () => {}, true],
  ['就地改一個欄位 → 不同', () => ({ a: 1, b: 'x' }), (o) => { o.b = 'y' }, false],
  ['就地加一個欄位 → 不同', () => ({ a: 1 }), (o) => { o.b = 'y' }, false],
  ['就地刪一個欄位 → 不同', () => ({ a: 1, b: 'x' }), (o) => { delete o.b }, false],
  ['欄位值是 NaN、沒動 → 同', () => ({ a: NaN }), () => {}, true],
  ['欄位裡的物件就地改(更深一層)→ 同(比不到;lib 檔頭與規格寫明:改到的列請給新物件)', () => ({ a: { deep: 1 } }), (o) => { o.a.deep = 2 }, true],
]
/** `rowCellStateKey`(格層級狀態的每列代表)本體必須讀到的狀態:少讀一個 = 那個狀態變了沒有任何一列重畫 */
const CELL_STATE_KEY = { fn: 'rowCellStateKey', reads: ['editingCellId', 'selectedCellId', 'rangeCellIdSet'] }

/** 表頭快取(headerEpochDeps 含 rowRenderEpoch,所以 epochDeps 裡的名字也算已涵蓋) */
const ALLOW_HEADER = {
  colsToIds: 'render-time helper,本閘已展開其自由變數',
  getRegionHeaders: 'render-time helper,本閘已展開其自由變數',
  headerCellEl: 'render-time helper,本閘已展開其自由變數',
  isLastInRegion: 'render-time helper,本閘已展開其自由變數',
  centerBodyWidthRef: 'useRef;只在事件當下讀 .current(auto-fit 的上限;量測時與 centerBodyWidth state 一起寫),不是 render 輸入(2026-12-14 B-5:改讀 state 會被表頭快取關成舊寬)',
  liveColumnResizeRef: 'useRef;只在事件當下讀寫',
  pointerResizingRef: 'useRef;只在事件當下讀寫(指標拖欄寬進行中,2026-12-22)',
  holdingSizingRef: 'useRef;只在事件當下讀寫(這一次拖曳是否已經把列凍在舊寬,2026-12-22)',
  setHeldColumnSizing: 'React.useState 的 setter,身分恆定;只在事件當下呼叫(2026-12-22)',
  headerCellCacheRef: 'useRef;逐格快取本體,不是 render 輸入 —— 每一格的鍵 = 欄陣列 + headerCellsEpoch(= 本閘驗的 headerEpochDeps)+ 位置 + 自己的寬(2026-12-22)',
  headerCellsEpoch: 'headerEpochDeps 每一項相同就回同一個號碼,是 deps 的摘要、不是另一個輸入(2026-12-22)',
  prevColumnSizingRef: 'useRef;只在事件當下讀寫',
  tableRef: 'useRef;只在事件當下讀 .current',
  headerIdBase: 'React.useId() 回傳值,元件生命週期內恆定(欄頭 id / 欄寬把手 aria-controls 的前綴)',
  applyHeaderSorting: 'useCallback([table]),身分恆定;只在事件當下呼叫(表頭點擊 / 鍵盤 / ⌄ 選單),不是 render 輸入(2026-11-03 多重排序)',
  headerActionsPlaceholder: '只畫在右區表頭(isRight 分支);renderHeaderRow 的每區 deps 對右區另列它(其他區恆為 null),虛擬捲動換範圍只重畫右區那一列(2026-11-27 H8)',
  table: ALLOW_ROW.table,
}
const TARGETS = [
  { name: 'renderRowFresh', depsVar: 'epochDeps', allow: ALLOW_ROW, inherit: null },
  // 列殼(2026-09-09)也走同一份快取,依賴同樣要列全(Codex R9);白名單與真列共用,「沒人用的白名單項」只在真列那一筆檢查
  { name: 'renderShellRow', depsVar: 'epochDeps', allow: ALLOW_ROW, inherit: null, sharedAllow: true },
  { name: 'renderHeaderRowFresh', depsVar: 'headerEpochDeps', allow: ALLOW_HEADER, inherit: 'epochDeps' },
]

const isFnLike = (n) => ts.isFunctionDeclaration(n) || ts.isArrowFunction(n) || ts.isFunctionExpression(n) || ts.isMethodDeclaration(n)
const isScope = (n) => isFnLike(n) || ts.isBlock(n) || ts.isForStatement(n) || ts.isForOfStatement(n) || ts.isForInStatement(n) || ts.isCaseBlock(n)
const bind = (b, set) => { if (!b) return; if (ts.isIdentifier(b)) set.add(b.text); else if (ts.isObjectBindingPattern(b) || ts.isArrayBindingPattern(b)) b.elements.forEach((e) => e.name && bind(e.name, set)) }
/** 識別字是不是「讀取一個變數」(排除 property 名、JSX attribute 名、型別位置) */
const isValueRead = (n) => {
  const par = n.parent
  if ((ts.isPropertyAccessExpression(par) && par.name === n) || (ts.isPropertyAssignment(par) && par.name === n) || (ts.isBindingElement(par) && par.propertyName === n) || ts.isJsxAttribute(par) || ts.isPropertySignature(par) || ts.isMethodSignature(par) || ts.isTypeParameterDeclaration(par)) return false
  if (ts.isPropertyAssignment(par) && par.name === n) return false
  for (let q = par; q && !ts.isStatement(q) && !isFnLike(q); q = q.parent) {
    if (ts.isTypeNode(q) || ts.isTypeAliasDeclaration(q) || ts.isInterfaceDeclaration(q)) return false
  }
  return true
}
/** 該節點直接宣告的名字(不進入巢狀 scope) */
const declaredIn = (scope) => {
  const set = new Set()
  if (isFnLike(scope)) for (const p of scope.parameters) bind(p.name, set)
  const root = isFnLike(scope) ? scope.body : scope   // 函式本體的 Block 屬於函式自己的 scope,不是巢狀 scope
  const v = (n) => {
    if (n !== root && isScope(n)) { if (ts.isFunctionDeclaration(n) && n.name) set.add(n.name.text); return }
    if (ts.isVariableDeclaration(n)) bind(n.name, set)
    if (ts.isFunctionDeclaration(n) && n.name) set.add(n.name.text)
    ts.forEachChild(n, v)
  }
  if (root) v(root)
  return set
}

/** 分析:回傳 target 讀到的、宣告在其祖先函式鏈上的名字 */
export function analyze(src, targetName, fileName = 'x.tsx') {
  const sf = ts.createSourceFile(fileName, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  // 所有具名函式(可能重名):以宣告節點為準,解析時取「包住使用點的最近祖先 scope 裡」的那一個
  const fnDecls = []
  const idx = (n) => {
    if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.initializer && isFnLike(n.initializer)) fnDecls.push({ name: n.name.text, fn: n.initializer, scopeNode: n })
    if (ts.isFunctionDeclaration(n) && n.name) fnDecls.push({ name: n.name.text, fn: n, scopeNode: n })
    ts.forEachChild(n, idx)
  }
  idx(sf)
  const target = fnDecls.find((d) => d.name === targetName)
  if (!target) return null
  const ancestors = []; for (let p = target.fn.parent; p; p = p.parent) if (isFnLike(p)) ancestors.push(p)
  const outermost = ancestors[ancestors.length - 1]
  const inAncestorChain = (node) => outermost && outermost.pos <= node.pos && node.end <= outermost.end
  // 祖先鏈宣告的名字(以最近的祖先 scope 為準;巢狀函式內的宣告不算)
  const ancestorDeclared = new Map()
  for (const a of ancestors) { const set = declaredIn(a); for (const n of set) if (!ancestorDeclared.has(n)) ancestorDeclared.set(n, a) }
  const resolveFn = (name, useSite) => {
    const cands = fnDecls.filter((d) => d.name === name && inAncestorChain(d.fn) && !(d.fn.pos <= useSite.pos && useSite.end <= d.fn.end))
    // 取宣告在「包住 useSite 的最小 scope」裡的那個(最近的可見宣告)
    let best = null
    for (const c of cands) { let sc = c.scopeNode.parent; while (sc && !isScope(sc)) sc = sc.parent; if (sc && sc.pos <= useSite.pos && useSite.end <= sc.end) { if (!best || (sc.end - sc.pos) < (best.span)) best = { fn: c.fn, span: sc.end - sc.pos } } }
    return best ? best.fn : null
  }
  const used = new Set(); const seen = new Set()
  const walkFn = (fn) => {
    if (seen.has(fn)) return; seen.add(fn)
    // scope 堆疊:每個 function / block 一層,宣告只遮蔽自己與內層
    const scopes = []
    const visible = (name) => scopes.some((s) => s.has(name))
    const visit = (n) => {
      const opens = n === fn || isScope(n)
      if (opens) scopes.push(declaredIn(n))
      if (ts.isIdentifier(n) && isValueRead(n)) {
        const t = n.text
        if (!visible(t) && ancestorDeclared.has(t)) {
          used.add(t)
          const f = resolveFn(t, n)
          if (f) walkFn(f)
        }
      }
      ts.forEachChild(n, visit)
      if (opens) scopes.pop()
    }
    visit(fn)
  }
  walkFn(target.fn)
  const paramsOf = (name) => fnDecls.filter((d) => d.name === name && inAncestorChain(d.fn)).map((d) => d.fn.parameters.map((q) => (ts.isIdentifier(q.name) ? q.name.text : '')))
  return { used, ancestors: ancestors.length, fns: [...seen], paramsOf }
}

const isDeclName = (n) => { const par = n.parent; return (ts.isParameter(par) || ts.isVariableDeclaration(par) || ts.isBindingElement(par)) && par.name === n }
const unwrap = (n) => { let e = n; let par = n.parent; while (ts.isParenthesizedExpression(par) || ts.isNonNullExpression(par) || ts.isAsExpression(par)) { e = par; par = par.parent } return [e, par] }
const TEST_OPS = new Set([ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken, ts.SyntaxKind.EqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsToken, ts.SyntaxKind.AmpersandAmpersandToken, ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken])
/**
 * 列物件 / 格物件在列的渲染函式(含展開的 helper、裡面的事件閉包)裡的每一處用法。
 * 回傳 `{ kind: 'row' | 'cell' | 'handoff' | 'other', name, line, text, argIndex? }`。
 */
export function rowObjectUses(src, targetNames, fileName = 'x.tsx') {
  const uses = []; const done = new Set(); let paramsOf = () => []
  for (const t of targetNames) {
    const r = analyze(src, t, fileName); if (!r) return null
    paramsOf = r.paramsOf
    for (const fn of r.fns) {
      const sf = fn.getSourceFile()
      const lineOf = (n) => sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1
      const record = (n, u) => { const k = `${n.pos}:${n.end}:${u.kind}:${u.name}`; if (done.has(k)) return; done.add(k); uses.push({ ...u, line: lineOf(n) }) }
      const classify = (n, kind) => {
        const [e, par] = unwrap(n)
        if (ts.isPropertyAccessExpression(par) && par.expression === e) return record(n, { kind, name: par.name.text })
        if (ts.isVariableDeclaration(par) && par.initializer === e && ts.isObjectBindingPattern(par.name)) { for (const el of par.name.elements) record(el, { kind, name: (el.propertyName ?? el.name).getText(sf) }); return }
        if (kind === 'cell') return   // 整個格物件交給 helper / 比較:格上能讀的成員已逐一列管,這裡不另管
        if (ts.isCallExpression(par) && par.arguments.includes(e)) return record(n, { kind: 'handoff', name: par.expression.getText(sf), argIndex: par.arguments.indexOf(e) })
        if ((ts.isBinaryExpression(par) && TEST_OPS.has(par.operatorToken.kind)) || (ts.isConditionalExpression(par) && par.condition === e) || ts.isPrefixUnaryExpression(par) || (ts.isIfStatement(par) && par.expression === e)) return
        record(n, { kind: 'other', name: ts.SyntaxKind[par.kind], text: par.getText(sf).replace(/\s+/g, ' ').slice(0, 80) })
      }
      const visit = (n) => {
        if ((ts.isIdentifier(n) && n.text === 'row' && isValueRead(n) && !isDeclName(n)) || (ts.isPropertyAccessExpression(n) && n.name.text === 'row')) classify(n, 'row')
        else if (ts.isIdentifier(n) && n.text === 'cell' && isValueRead(n) && !isDeclName(n)) classify(n, 'cell')
        ts.forEachChild(n, visit)
      }
      visit(fn)
    }
  }
  return { uses, paramsOf }
}
/** 列物件用法檢查:回傳不合格的項 */
function checkRowObject(src) {
  const r = rowObjectUses(src, ['renderRowFresh', 'renderShellRow'], FILE); if (!r) return ['找不到 renderRowFresh / renderShellRow']
  const bad = []; const seenRow = new Set(); const seenCell = new Set(); const seenHandoff = new Set()
  for (const u of r.uses) {
    if (u.kind === 'row') { seenRow.add(u.name); if (!(u.name in ROW_MEMBER_READS)) bad.push(`列物件成員 row.${u.name}(第 ${u.line} 行)沒有列管:沿用的列元素閉包裡是上一輪的列物件,先證明讀它不會過期再加進 ROW_MEMBER_READS`) }
    else if (u.kind === 'cell') { seenCell.add(u.name); if (!(u.name in CELL_MEMBER_READS)) bad.push(`格物件成員 cell.${u.name}(第 ${u.line} 行)沒有列管(CELL_MEMBER_READS)`) }
    else if (u.kind === 'handoff') {
      seenHandoff.add(u.name)
      if (!(u.name in ROW_HANDOFF)) bad.push(`整個列物件交給 ${u.name}(第 ${u.line} 行):只能交給 ROW_HANDOFF 列管的 helper`)
      else { const ps = r.paramsOf(u.name); if (!ps.length || ps.some((q) => q[u.argIndex] !== 'row')) bad.push(`${u.name} 收列物件的參數不叫 row(第 ${u.line} 行;本閘看不到它在裡面讀了什麼)`) }
    } else bad.push(`列物件被另取別名或放進別的結構(第 ${u.line} 行:${u.text})`)
  }
  for (const k of Object.keys(ROW_MEMBER_READS)) if (!seenRow.has(k)) bad.push(`ROW_MEMBER_READS 裡已沒人讀的成員(清掉):${k}`)
  for (const k of Object.keys(CELL_MEMBER_READS)) if (!seenCell.has(k)) bad.push(`CELL_MEMBER_READS 裡已沒人讀的成員(清掉):${k}`)
  for (const k of Object.keys(ROW_HANDOFF)) if (!seenHandoff.has(k)) bad.push(`ROW_HANDOFF 裡已沒人用的 helper(清掉):${k}`)
  return bad
}
/**
 * 「每列只讀自己」的讀法逐處對照(BL-678 (2)):找出名字的每一次讀取 → 取包住它的呼叫 / 比較式 → 區域別名(同一支函式裡 `const x = <式子>`)
 * 展開成原式 → 必須逐字等於 OWN_ID_READS 列的寫法之一。
 */
export function ownIdReads(src, targetNames, names, fileName = 'x.tsx') {
  const out = []; const done = new Set()
  for (const t of targetNames) {
    const r = analyze(src, t, fileName); if (!r) return null
    for (const fn of r.fns) {
      const sf = fn.getSourceFile()
      // 這支函式裡(含巢狀區塊,不含巢狀函式的參數)的 const 別名;同名取最靠近使用點、宣告在使用點之前的那一個
      const aliases = []
      const collect = (n) => { if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.initializer && !isFnLike(n.initializer)) aliases.push(n); ts.forEachChild(n, collect) }
      collect(fn)
      const aliasOf = (id) => { let best = null; for (const d of aliases) if (d.name.text === id.text && d.end <= id.pos && (!best || d.pos > best.pos)) best = d; return best }
      const SIMPLE = (n) => ts.isPropertyAccessExpression(n) || ts.isTemplateExpression(n) || ts.isIdentifier(n)
      const expand = (node, depth = 0) => {
        if (depth > 6) return node.getText(sf)
        if (ts.isIdentifier(node)) { const d = isValueRead(node) && !isDeclName(node) ? aliasOf(node) : null; return d && SIMPLE(d.initializer) ? expand(d.initializer, depth + 1) : node.text }
        let text = ''; let at = node.getStart(sf)
        const kidsOf = []; ts.forEachChild(node, (c) => { kidsOf.push(c) })
        for (const c of kidsOf) { text += sf.text.slice(at, c.getStart(sf)) + expand(c, depth + 1); at = c.end }
        return text + sf.text.slice(at, node.end)
      }
      const visit = (n) => {
        if (ts.isIdentifier(n) && names.includes(n.text) && isValueRead(n) && !isDeclName(n)) {
          let top = n
          while (ts.isPropertyAccessExpression(top.parent) && top.parent.expression === top) top = top.parent
          const usage = (ts.isCallExpression(top.parent) && top.parent.expression === top) || ts.isBinaryExpression(top.parent) ? top.parent : top
          const k = `${n.pos}:${n.end}`
          if (!done.has(k)) { done.add(k); out.push({ name: n.text, line: sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1, text: expand(usage).replace(/\s+/g, ' ').trim() }) }
        }
        ts.forEachChild(n, visit)
      }
      visit(fn)
    }
  }
  return out
}
function checkOwnIdReads(src) {
  const found = ownIdReads(src, ['renderRowFresh', 'renderShellRow'], Object.keys(OWN_ID_READS), FILE); if (!found) return ['找不到 renderRowFresh / renderShellRow']
  const bad = []
  for (const u of found) if (!OWN_ID_READS[u.name].includes(u.text)) bad.push(`${u.name}(第 ${u.line} 行)讀的不是這一列 / 這一格自己的答案:「${u.text}」不在 OWN_ID_READS(准的寫法:${OWN_ID_READS[u.name].join(' 或 ')})`)
  for (const [name, forms] of Object.entries(OWN_ID_READS)) {
    if (!(name in ALLOW_ROW)) bad.push(`${name}:OWN_ID_READS 有、白名單沒有(兩邊要一起改)`)
    for (const form of forms) if (!found.some((u) => u.name === name && u.text === form)) bad.push(`${name}:OWN_ID_READS 的寫法「${form}」已沒人用(清掉)`)
  }
  return bad
}
/** lib/row-cache-key.ts 判定表逐格。`impl` 可換成對照組(selftest) */
function checkRowKey(impl) {
  const bad = []
  for (const [label, a, b, expectSame] of ROW_STRUCTURE_TABLE) { const same = impl.sameRowStructure(impl.rowStructureSignature(a), impl.rowStructureSignature(b)); if (same !== expectSame) bad.push(`列位置判定表「${label}」:期望${expectSame ? '同' : '不同'},得到${same ? '同' : '不同'}`) }
  for (const [label, make, mutate, expectSame] of ROW_DATA_TABLE) { const o = make(); const snap = impl.rowDataSnapshot(o); mutate(o); const same = impl.sameRowData(snap, o); if (same !== expectSame) bad.push(`列資料判定表「${label}」:期望${expectSame ? '同' : '不同'},得到${same ? '同' : '不同'}`) }
  if (impl.sameRowData(impl.rowDataSnapshot('文字'), '文字') !== true) bad.push('列資料判定表「列資料不是物件 → 只比身分,視為同」不成立')
  return bad
}

/** rowEl 的每列依賴陣列(`const deps: unknown[] = [row.original, idx, …]`)→ 逐項算式(頂層逗號切開;括號裡的逗號不切) */
const readRowDeps = (src) => {
  const m = src.match(/const deps: unknown\[\] = \[(row\.original, idx,[^\n]*)\]\n/); if (!m) return null
  const out = []; let depth = 0; let cur = ''
  for (const ch of m[1]) { if (ch === '(' || ch === '[') depth++; if (ch === ')' || ch === ']') depth--; if (ch === ',' && depth === 0) { out.push(cur.trim()); cur = '' } else cur += ch }
  if (cur.trim()) out.push(cur.trim())
  return new Set(out)
}
/** 逐列依賴檢查:回傳缺的項(`名字 → 算式`) */
function checkPerRow(src) {
  const rowDeps = readRowDeps(src); if (!rowDeps) return ['找不到 rowEl 的 deps 陣列']
  const bad = []
  for (const [name, expr] of Object.entries(PER_ROW_DEPS)) {
    if (!(name in ALLOW_ROW)) bad.push(`${name}:PER_ROW_DEPS 有、白名單沒有(兩邊要一起改)`)
    if (!rowDeps.has(expr)) bad.push(`${name} → rowEl 的 deps 少了「${expr}」`)
  }
  for (const [key, cover] of Object.entries(LAZY_KEY_COVERAGE)) if (cover.rowDep && !rowDeps.has(cover.rowDep)) bad.push(`${key}(tableOptions 不比它的身分)→ rowEl 的 deps 少了「${cover.rowDep}」`)
  // 「這一列是不是同一列」(2026-12-18 BL-677)
  for (const [expr, what] of Object.entries(ROW_IDENTITY_DEPS)) if (!rowDeps.has(expr)) bad.push(`rowEl 的 deps 少了「${expr}」(${what})`)
  for (const [what, shape] of ROW_IDENTITY_SHAPES) if (!shape.test(src)) bad.push(`列身分:${what} —— 找不到這個寫法`)
  for (const name of ROW_ANSWER_FUNCTIONS) if (readDeps(src, 'epochDeps')?.has(name)) bad.push(`${name}:列在 epochDeps(產品的逐列函式比每一列的答案;比身分 = 產品傳行內函式時每重畫一次整張表掛著的列全部重算)`)
  if (!TOGGLE_ROW_SHAPE.test(src)) bad.push('toggleRow:找不到「isRowSelectable 事件當下經 ref 讀、依賴只有 mode 與 setSelection」的寫法(把 isRowSelectable 列進它的依賴 = 產品傳行內函式時它每次換身分,而它在全表依賴)')
  if (readDeps(src, 'epochDeps')?.has('rows')) bad.push('rows:列在 epochDeps(資料一換它就換身分 = 送出一格編輯整張表掛著的列全部重算;每一列自己的資料、位置與子孫由 rowEl 的每列依賴比)')
  for (const h of ROW_IDENTITY_HELPERS) { const a = analyze(src, h.fn, FILE); if (!a) bad.push(`找不到 ${h.fn}`); else for (const k of h.reads) if (!a.used.has(k)) bad.push(`${h.fn} 沒有讀 ${k}`) }
  const r = analyze(src, CELL_STATE_KEY.fn, FILE)
  if (!r) bad.push(`找不到 ${CELL_STATE_KEY.fn}`)
  else for (const k of CELL_STATE_KEY.reads) if (!r.used.has(k)) bad.push(`${CELL_STATE_KEY.fn} 沒有讀 ${k}`)
  // 列操作的 render prop(rowActions,data-table.spec.md「九、Row Actions」):函式換身分只讓每列的操作格重跑。
  // 列的渲染函式直接呼叫它 = 它得進全表依賴 = 函式一換整張表掛著的列全部重畫 → 兩處都不准;操作格經 context 訂閱(RowActionsSlot)
  if (analyze(src, 'renderRowFresh', FILE)?.used.has('rowActions')) bad.push('rowActions:renderRowFresh 直接讀了它(列操作要由 RowActionsSlot 經 context 訂閱)')
  if (readDeps(src, 'epochDeps')?.has('rowActions')) bad.push('rowActions:列在 epochDeps(函式換身分會讓整張表掛著的列重畫)')
  if ('rowActions' in ALLOW_ROW) bad.push('rowActions:列在白名單(列的渲染函式不該讀它)')
  if (!/<DataTableRowActionsRenderContext\.Provider value=\{rowActions\b/.test(src)) bad.push('rowActions:找不到把它交給 DataTableRowActionsRenderContext 的 Provider')
  if (!/<RowActionsSlot original=\{row\.original\} \/>/.test(src)) bad.push('rowActions:列的操作格沒有用 RowActionsSlot')
  return bad
}

const readDeps = (src, varName) => { const m = src.match(new RegExp(`const ${varName}: unknown\\[\\] = \\[([\\s\\S]*?)\\]\\n`)); if (!m) return null; return new Set(m[1].split('\n').filter((l) => !l.trim().startsWith('//')).join(',').split(',').map((s) => s.trim()).filter(Boolean)) }

/** tableOptions 內容比對:判定表逐格 + 清單與 LAZY_KEY_COVERAGE 一一對應。`impl` 可換成對照組(selftest)。 */
const sameDeps = (a, b) => a.length === b.length && a.every((v, i) => Object.is(v, b[i]))
function checkRenderInput(impl, lazyKeys) {
  const bad = []
  for (const [label, prev, next, expectChanged] of RENDER_INPUT_TABLE) { const changed = !sameDeps(impl(prev), impl(next)); if (changed !== expectChanged) bad.push(`判定表「${label}」:期望${expectChanged ? '有變' : '沒變'},得到${changed ? '有變' : '沒變'}`) }
  const want = Object.keys(LAZY_KEY_COVERAGE).sort().join(','); const got = [...lazyKeys].sort().join(',')
  if (want !== got) bad.push(`LAZY_FUNCTION_KEYS(${got})與 LAZY_KEY_COVERAGE(${want})對不上 —— 清單上每個鍵都要寫明結果由誰守`)
  return bad
}

function run(src) {
  let failed = 0; const missingAll = []
  for (const T of TARGETS) {
    const r = analyze(src, T.name, FILE)
    if (!r) { console.log(`✗ 找不到 ${T.name}`); return { failed: 1, missing: [] } }
    const deps = readDeps(src, T.depsVar); if (!deps) { console.log(`✗ 找不到 ${T.depsVar}`); return { failed: 1, missing: [] } }
    const inherited = T.inherit && deps.has('rowRenderEpoch') ? readDeps(src, T.inherit) : null
    const inDeps = (k) => deps.has(k) || deps.has('tableStateForEpoch.' + k) || (inherited ? inherited.has(k) || inherited.has('tableStateForEpoch.' + k) : false)
    const ALLOW = T.allow; const used = r.used
    const missing = [...used].filter((k) => !inDeps(k) && !(k in ALLOW)).sort()
    const staleAllow = T.sharedAllow ? [] : Object.keys(ALLOW).filter((k) => !used.has(k))
    const both = Object.keys(ALLOW).filter((k) => deps.has(k))
    console.log(`${T.name} 外層變數 ${used.size} 個:${T.depsVar} 命中 ${[...used].filter(inDeps).length},白名單 ${[...used].filter((k) => k in ALLOW && !inDeps(k)).length}`)
    if (missing.length) { failed++; missingAll.push(...missing); console.log(`✗ ${T.name}:未分類的外層變數(要進 ${T.depsVar} 或白名單附理由):${missing.join(', ')}`) }
    if (staleAllow.length) { failed++; console.log(`✗ ${T.name}:白名單裡已沒人用的名字(清掉):${staleAllow.join(', ')}`) }
    if (both.length) { failed++; console.log(`✗ ${T.name}:同時在 deps 與白名單(擇一):${both.join(', ')}`) }
  }
  const perRow = checkPerRow(src)
  if (perRow.length) { failed++; console.log(`✗ 逐列依賴:${perRow.join(';')}`) }
  const rowObject = checkRowObject(src)
  if (rowObject.length) { failed++; console.log(`✗ 列物件的讀法:${rowObject.join(';')}`) }
  const ownId = checkOwnIdReads(src)
  if (ownId.length) { failed++; console.log(`✗ 每列只讀自己:${ownId.join(';')}`) }
  return { failed, missing: missingAll, perRow, rowObject, ownId }
}

if (SELFTEST) {
  let bad = 0
  // (1) 拿掉 resolvedWidths 必紅
  const src = readFileSync(FILE, 'utf8')
  const stripped = src.replace(/(const epochDeps: unknown\[\] = \[[\s\S]*?)\bresolvedWidths, /, '$1')
  if (stripped === src) { console.log('✗ selftest:找不到 resolvedWidths 可拿掉'); bad++ }
  else { const r = run(stripped); if (r.failed && r.missing.includes('resolvedWidths')) console.log('✓ selftest 1:拿掉 resolvedWidths 後閘會紅'); else { console.log('✗ selftest 1:拿掉 resolvedWidths 後閘沒紅'); bad++ } }
  // (1b) 逐列依賴(2026-12-17 BL-011):從 rowEl 的 deps 拿掉「這一列有沒有被選」/「這一列的格層級狀態」、或 rowCellStateKey 不讀格游標 → 必紅
  const perRowMutants = [
    ['rowEl deps 拿掉 enabled && isSelectedId(row.id)', (t) => t.replace(', enabled && isSelectedId(row.id)', ''), 'isSelectedId'],
    ['rowEl deps 拿掉 rowCellStateKey(row.id)', (t) => t.replace(', rowCellStateKey(row.id),', ','), 'editingCellId'],
    ['rowEl deps 拿掉「這一列能不能選」', (t) => t.replace(', enabled && isRowSelectable != null && !isRowSelectable(row.original)', ''), 'isRowSelectable'],
    ['rowEl deps 拿掉「這一列選取框的讀屏名」', (t) => t.replace(', enabled && getRowAriaLabel?.(row.original)', ''), 'getRowAriaLabel'],
    ['rowEl deps 拿掉「這一列有沒有額外內容」', (t) => t.replace(', getRowHasExtraContent?.(row.original) === true', ''), 'getRowHasExtraContent'],
    ['rowEl deps 拿掉「這一列把手的停用原因」', (t) => t.replace(' && isPrimaryRegion && rowDragDisabledReasonOf(row.id), row.getCanExpand()', ' && isPrimaryRegion, row.getCanExpand()'), 'rowDragDisabledReasonOf'],
    ['isRowSelectable 放回全表依賴(改前)', (t) => t.replace('enterCellEdit, isCellEditable, toggleRow, activeDragId,', 'enterCellEdit, isCellEditable, toggleRow, isRowSelectable, activeDragId,'), 'isRowSelectable:列在 epochDeps'],
    ['rowDragDisabledReasonOf 放回全表依賴(改前)', (t) => t.replace('    tableLabels,\n', '    tableLabels, rowDragDisabledReasonOf,\n'), 'rowDragDisabledReasonOf:列在 epochDeps'],
    ['勾選一列的處理函式把 isRowSelectable 列回自己的依賴(改前)', (t) => t.replace('  }, [mode, setSelection])', '  }, [isRowSelectable, mode, setSelection])'), 'toggleRow:找不到'],
    ['rowCellStateKey 不讀 selectedCellId', (t) => t.replace('const hasCursor = spreadsheetMode && selectedCellId != null', 'const hasCursor = false').replace('if (hasCursor && selectedCellId === sheetId)', 'if (hasCursor)'), 'selectedCellId'],
  ]
  for (const [label, mutate, expectName] of perRowMutants) {
    const mutated = mutate(src)
    if (mutated === src) { console.log(`✗ selftest:突變「${label}」沒有套上(原始碼形狀變了,更新突變)`); bad++; continue }
    const r = run(mutated)
    if (r.failed && r.perRow.some((l) => l.includes(expectName))) console.log(`✓ selftest:${label} → 紅`); else { console.log(`✗ selftest:${label} 沒紅`); bad++ }
  }
  // (1c) tableOptions 內容比對的對照組:拿身分當依賴(改前)、函式一律不比、清單多一個沒著落的鍵 → 都必紅;現行實作 → 綠
  const renderInputControls = [
    ['拿整個物件的身分當依賴(改前)', (o) => [o], renderInput.LAZY_FUNCTION_KEYS],
    ['函式一律不比(連不在清單上的)', (o) => renderInput.tableOptionsRenderDeps(o).filter((v) => typeof v !== 'function'), renderInput.LAZY_FUNCTION_KEYS],
    ['清單多一個沒寫著落的鍵', renderInput.tableOptionsRenderDeps, new Set([...renderInput.LAZY_FUNCTION_KEYS, 'getRowCanSelect'])],
  ]
  for (const [label, impl, keys] of renderInputControls) { if (checkRenderInput(impl, keys).length) console.log(`✓ selftest:tableOptions 對照組「${label}」→ 紅`); else { console.log(`✗ selftest:tableOptions 對照組「${label}」沒紅`); bad++ } }
  if (checkRenderInput(renderInput.tableOptionsRenderDeps, renderInput.LAZY_FUNCTION_KEYS).length === 0) console.log('✓ selftest:tableOptions 現行實作 → 綠'); else { console.log('✗ selftest:tableOptions 現行實作紅了'); bad++ }
  const lazyMutant = src.replace(', row.getCanExpand(), row.getIsExpanded()]', ']')
  if (lazyMutant === src) { console.log('✗ selftest:突變「rowEl deps 拿掉 row.getCanExpand()」沒有套上'); bad++ }
  else { const r = run(lazyMutant); if (r.failed && r.perRow.some((l) => l.includes('getRowCanExpand'))) console.log('✓ selftest:rowEl deps 拿掉 row.getCanExpand() / row.getIsExpanded() → 紅'); else { console.log('✗ selftest:rowEl deps 拿掉 row.getCanExpand() 沒紅'); bad++ } }
  // (1d) 列操作的 render prop:列的渲染函式直接呼叫它、或把它列進全表依賴 → 必紅
  const rowActionsMutants = [
    ['列的操作格直接呼叫 rowActions(row.original)、並把它列進全表依賴(改前)', (t) => t.replace('<RowActionsSlot original={row.original} />', '{rowActions!(row.original)}').replace('    cellErrors, onCellCommit, ', '    cellErrors, onCellCommit, rowActions, ')],
    ['拿掉交給 context 的 Provider', (t) => t.replace('<DataTableRowActionsRenderContext.Provider value={rowActions as', '<DataTableRowActionsRenderContext.Provider value={undefined as')],
  ]
  for (const [label, mutate] of rowActionsMutants) {
    const mutated = mutate(src)
    if (mutated === src) { console.log(`✗ selftest:突變「${label}」沒有套上(原始碼形狀變了,更新突變)`); bad++; continue }
    const r = run(mutated)
    if (r.failed && r.perRow.some((l) => l.startsWith('rowActions:'))) console.log(`✓ selftest:${label} → 紅`); else { console.log(`✗ selftest:${label} 沒紅`); bad++ }
  }
  // (1e) 「這一列是不是同一列」(2026-12-18 BL-677):每列依賴少一項、命中不比欄位值、列清單放回全表依賴、helper 不看列清單 → 必紅
  const identityMutants = [
    ['rowEl deps 拿掉 rowStructureKey(row)', (t) => t.replace(', rowStructureKey(row), siblingExpand,', ', siblingExpand,'), 'rowStructureKey(row)'],
    ['rowEl deps 拿掉 siblingExpand', (t) => t.replace(', rowStructureKey(row), siblingExpand,', ', rowStructureKey(row),'), 'siblingExpand'],
    ['命中時不比第一層欄位值', (t) => t.replace('if (hit && depsSame && (hit.row === row || sameRowData(hit.data, row.original)))', 'if (hit && depsSame)'), '命中時再比第一層欄位值'],
    ['renderRowFresh 自己另掃同層(不收 rowEl 算好的旗標)', (t) => t.replace('renderRowFresh(row, idx, opts, siblingExpand)', 'renderRowFresh(row, idx, opts, siblingsCanExpand(row))'), '同一個旗標交給 renderRowFresh'],
    ['列清單放回全表依賴(改前)', (t) => t.replace('    cellErrors, onCellCommit, ', '    rows, cellErrors, onCellCommit, '), 'rows:列在 epochDeps'],
    ['siblingsCanExpand 不看列清單換了沒', (t) => t.replace('if (S.rows !== rows || S.epoch !== rowRenderEpoch || S.canExpandFn !== canExpandFn) { S.rows = rows; ', 'if (S.epoch !== rowRenderEpoch || S.canExpandFn !== canExpandFn) { '), 'siblingsCanExpand 沒有讀 rows'],
    ['rowStructureKey 不看列清單換了沒', (t) => t.replace('if (S.rows !== rows) { S.rows = rows; S.prev = S.cur; S.cur = new Map() }', ''), 'rowStructureKey 沒有讀 rows'],
  ]
  for (const [label, mutate, expectText] of identityMutants) {
    const mutated = mutate(src)
    if (mutated === src) { console.log(`✗ selftest:突變「${label}」沒有套上(原始碼形狀變了,更新突變)`); bad++; continue }
    const r = run(mutated)
    if (r.failed && r.perRow.some((l) => l.includes(expectText))) console.log(`✓ selftest:${label} → 紅`); else { console.log(`✗ selftest:${label} 沒紅`); bad++ }
  }
  // (1f) 列物件的讀法:多讀一個沒列管的成員、整個列物件交給沒列管的函式、另取別名 → 必紅
  const rowObjectMutants = [
    ['列的渲染讀 row.index(沒列管)', (t) => t.replace('          data-row-index={idx}\n          data-sortable-row-id=', '          data-row-index={row.index}\n          data-sortable-row-id='), 'row.index'],
    ['格的渲染讀 cell.row.subRows(沒列管)', (t) => t.replace('const siblingHasExpand = isFirstContent && siblingExpand', 'const siblingHasExpand = isFirstContent && (siblingExpand || cell.row.subRows.length > 0)'), 'row.subRows'],
    ['格的渲染自己查父列(改前)', (t) => t.replace('const siblingHasExpand = isFirstContent && siblingExpand', 'const siblingHasExpand = isFirstContent && (cell.row.getParentRow?.()?.subRows ?? []).length > 0'), 'row.getParentRow'],
    ['整個列物件交給沒列管的函式', (t) => t.replace('const showDragHandle = enableRowDrag', 'const showDragHandle = judgeRowMove(row) && enableRowDrag'), '整個列物件交給 judgeRowMove'],
    ['列物件另取別名', (t) => t.replace('      const anyDragActive = activeDragId != null\n', '      const anyDragActive = activeDragId != null\n      const staleRow = row\n'), '另取別名'],
  ]
  for (const [label, mutate, expectText] of rowObjectMutants) {
    const mutated = mutate(src)
    if (mutated === src) { console.log(`✗ selftest:突變「${label}」沒有套上(原始碼形狀變了,更新突變)`); bad++; continue }
    const r = run(mutated)
    if (r.failed && r.rowObject.some((l) => l.includes(expectText))) console.log(`✓ selftest:${label} → 紅`); else { console.log(`✗ selftest:${label} 沒紅`); bad++ }
  }
  // (1g) 每列只讀自己(BL-678 (2)):名字照舊、傳進去的不是自己的 id → 必紅(修前白名單只比名字,這三個都放行)
  const ownIdMutants = [
    ['選取格問別列有沒有被選', (t) => t.replace('checked={isSelectedId(rowId)}', 'checked={isSelectedId(rowId) || isSelectedId(String(cell.row.depth))}'), 'isSelectedId'],
    ['範圍底色問的不是自己這一格', (t) => t.replace('rangeCellIdSet.has(`${cell.row.id}:${cell.column.id}`)', 'rangeCellIdSet.has(`${cell.row.id}:name`)'), 'rangeCellIdSet'],
    ['區域別名改指別的 id(名字還叫 cellRowId)', (t) => t.replace('    const cellRowId = cell.row.id\n', '    const cellRowId = cell.column.id\n'), 'editingCellId'],
    ['事件閉包裡讀格游標(沒重畫的列拿到的是舊值)', (t) => t.replace('const siblingHasExpand = isFirstContent && siblingExpand', 'const siblingHasExpand = isFirstContent && siblingExpand\n    const staleCursorRead = () => selectedCellId != null'), 'selectedCellId'],
  ]
  for (const [label, mutate, expectName] of ownIdMutants) {
    const mutated = mutate(src)
    if (mutated === src) { console.log(`✗ selftest:突變「${label}」沒有套上(原始碼形狀變了,更新突變)`); bad++; continue }
    const r = run(mutated)
    if (r.failed && r.ownId.some((l) => l.startsWith(expectName))) console.log(`✓ selftest:${label} → 紅`); else { console.log(`✗ selftest:${label} 沒紅`); bad++ }
  }
  // (1h) lib/row-cache-key.ts 判定表的對照組:只比序位、子樹不記層級、欄位值一律算相同、不比欄位數 → 都必紅;現行實作 → 綠
  const rowKeyControls = [
    ['簽章只看序位(不看子樹)', { ...rowKey, rowStructureSignature: (row) => row.index }],
    ['簽章不看父列 id', { ...rowKey, rowStructureSignature: (row) => { const sig = rowKey.rowStructureSignature(row); return typeof sig === 'number' ? sig : sig.filter((_, i) => i !== 2) } }],
    ['子樹不記層級', { ...rowKey, rowStructureSignature: (row) => { const sig = rowKey.rowStructureSignature(row); return typeof sig === 'number' ? sig : [...sig.slice(0, 3), ...sig.slice(3).filter((_, i) => i % 2 === 0)] } }],
    ['欄位值一律算相同', { ...rowKey, sameRowData: () => true }],
    ['不比欄位數(少了欄位看不出來)', { ...rowKey, sameRowData: (snap, o) => snap === null || Object.keys(o).every((k) => Object.is(snap[k], o[k])) }],
  ]
  for (const [label, impl] of rowKeyControls) { if (checkRowKey(impl).length) console.log(`✓ selftest:列快取鍵對照組「${label}」→ 紅`); else { console.log(`✗ selftest:列快取鍵對照組「${label}」沒紅`); bad++ } }
  if (checkRowKey(rowKey).length === 0) console.log('✓ selftest:列快取鍵現行實作 → 綠'); else { console.log(`✗ selftest:列快取鍵現行實作紅了:${checkRowKey(rowKey).join(';')}`); bad++ }
  // (2) 合成 fixture:Codex R7 抓到的四種假陰性
  const fixtures = [
    ['巢狀作用域同名遮蔽不得蓋掉外層讀取', `function Outer(){ const x = 1; const y = 2; const target = () => { const inner = () => { const x = 9; return x }; inner(); return x + y } ; return target }`, ['x', 'y']],
    ['function 宣告的 helper 要被登記並展開', `function Outer(){ const z = 1; function helper(){ return z } const target = () => helper(); return target }`, ['helper', 'z']],
    ['同名 helper:取包住使用點的最近宣告', `function Outer(){ const a = 1; const b = 2; const helper = () => a; const target = () => { const helper = () => b; return helper() }; return [target, helper] }`, ['b']],
    ['型別位置的識別字不算讀取', `function Outer(){ const ref = 1; const w = 2; const target = () => { const p: { ref?: number } = {}; return p.ref ?? w } ; return target }`, ['w']],
  ]
  for (const [label, code, expected] of fixtures) {
    const r = analyze(code, 'target')
    const got = [...r.used].sort().join(','); const want = [...expected].sort().join(',')
    if (got === want) console.log(`✓ selftest fixture:${label}`); else { console.log(`✗ selftest fixture:${label} —— 期望 [${want}] 得到 [${got}]`); bad++ }
  }
  process.exit(bad ? 1 : 0)
}

const { failed } = run(readFileSync(FILE, 'utf8'))
const renderInputBad = checkRenderInput(renderInput.tableOptionsRenderDeps, renderInput.LAZY_FUNCTION_KEYS)
if (renderInputBad.length) console.log(`✗ tableOptions 內容比對:${renderInputBad.join(';')}`)
const rowKeyBad = checkRowKey(rowKey)
if (rowKeyBad.length) console.log(`✗ 列快取鍵(lib/row-cache-key.ts):${rowKeyBad.join(';')}`)
if (failed || renderInputBad.length || rowKeyBad.length) process.exit(1)
console.log('✓ 列 / 表頭快取依賴完整(lexical free variables;ref.current / table getter 的可變值另靠 deps 明列 state 與 props)')
