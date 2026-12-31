#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#六之三、Runtime perf budget canonical 「快取的正確性完全取決於 `epochDeps` / `headerEpochDeps` 有沒有列全:漏一個 = 舊列拿到過期資料」
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#六之三、Runtime perf budget canonical 「比每一列的答案、不比函式身分」
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#六之三、Runtime perf budget canonical 「這一列有沒有被選、哪一格在編輯 / 是格游標 / 在範圍內,是 `rowEl` 的每列依賴(`rowCellStateKey`),不在全表依賴」
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#六之三、Runtime perf budget canonical 「`tableOptions` 比內容(`lib/render-input-deps.ts`:逐鍵、`state` 往下一層,`on*` 與只在算列模型時才讀的函式不比)」
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#六之三、Runtime perf budget canonical 「勾一列、點一格進編輯、試算表移格游標 / 拉範圍,只有答案變了的那幾列重算」
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#六之三、Runtime perf budget canonical 「列在樹裡的位置與子孫(`lib/row-cache-key.ts` `rowStructureSignature`:序位、層級、父列 id、子樹)」
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#六之三、Runtime perf budget canonical 「列的渲染函式在列物件與格物件上能讀哪些成員由同一支閘逐一列管」
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#六之三、Runtime perf budget canonical 「另逐字對照傳進去的是那一列(那一格)自己的 id」
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#九、Row Actions 「函式換身分時每列的操作格各重跑一次、列的其他格不動(2026-12-17)」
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
 *   本體的 stale capture(那是 exhaustive-deps lint 的職責,`npm run check:react-hooks` 會擋)。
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
  isLastInRegion: 'render-time helper,本閘已展開其自由變數',
  renderCellContent: 'render-time helper,本閘已展開其自由變數',
  inFirstLineSlot: 'render-time helper(BL-045 第一行盒包裝,只讀模組常數 FIRST_LINE_SLOT),本閘已展開其自由變數',
  rowVerticalAlign: 'render-time helper(BL-168 (8)(9):這一列實際的對齊 = resolveRowVerticalAlign(整張表的對齊, 這一列此刻有沒有格子錯誤 / 產品宣告的額外內容)),本閘已展開其自由變數(middleAligned、cellErrors 須在 epochDeps:任一變了,列就重畫;getRowHasExtraContent 比每一列的答案,見 PER_ROW_DEPS)',
  isCenter: 'renderBodyRows 的 per-region 常數;快取 key 含 regionKey,不同 region 不共用快取(primary 分配改成動態時本條失效)',
  isRight: 'renderBodyRows 的 per-region 常數;快取 key 含 regionKey',
  isPrimaryRegion: 'renderBodyRows 的 per-region 常數;快取 key 含 regionKey',
  headerIdBase: 'React.useId() 回傳值,元件生命週期內恆定(欄頭 id、欄寬把手 aria-controls、格子錯誤說明 id 的前綴)',
  cellPicks: 'React.useState 建一次、從不換的 Map;逐格只取自己那一份交給編輯器,只在選的當下讀寫(剛送出、產品還沒換上的值)',
  moveCellCursor: 'React.useCallback(…, []):只呼叫三個 useState setter(格游標、範圍起點、範圍終點),身分恆定(2026-12-31)',
  setRangeFocus: 'useState setter,身分恆定',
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
const TOGGLE_ROW_SHAPE = /const selectableNow = isRowSelectableRef\.current\n[\s\S]{0,2600}?\n  \}, \[mode, setSelection, isRowSelectableRef, isSelectedIdRef\]\)/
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
  isThisRowDraggingNow: '這一列是不是正被拖著(交給 renderRowFresh 當 isThisRowDragging)',
  rowDrop: '拖曳落在這一列的哪一側(交給 renderRowFresh 當 dropSide)',
}
const ROW_IDENTITY_SHAPES = [
  ['同層可展開旗標在 rowEl 算一次、緊接著放進每列依賴', /const siblingExpand = siblingsCanExpand\(row\)\n\s*const deps: unknown\[\] = \[/],
  ['同一個旗標交給 renderRowFresh(畫出來的與依賴比的是同一個值)', /renderRowFresh\(row, idx, isLast, siblingExpand, reads, isThisRowDraggingNow, rowDrop\)/],
  ['拖曳中與落點線交給 renderRowFresh 的值,也在每列依賴裡(它們從參數進去,自由變數檢查看不到;2026-12-31)', /const deps: unknown\[\] = \[row\.original, idx, isLast, cols, rowDrop, isThisRowDraggingNow,/],
  ['命中時再比第一層欄位值(就地改欄位再傳新陣列也要重畫)', /if \(hit && depsSame && !tableStale && \(hit\.row === row \|\| sameRowData\(hit\.data, row\.original\)\)\)/],
  ['快取存這一次的列物件與第一層欄位值快照', /rowElCacheRef\.current\.set\(cacheKey, \{[^}\n]*\brow, data: rowDataSnapshot\(row\.original\), rows, reads \}\)/],
  ['自訂格讀過整張表的列,列清單換了就重畫(2026-12-25)', /const tableStale = hit != null && wholeTableStale\(hit\.reads, hit\.rows, rows\)\n\s*if \(hit && depsSame && !tableStale/],
  ['沿用的列記下這一代列清單', /hit\.row = row\n\s*hit\.rows = rows/],
  ['自訂格(cell 函式)拿到的是會記一筆的 context', /<ConsumerCell key=\{consumerCellKey\(template\)\}[^\n]* reads=\{reads\} \/>/],
  ['純文字的自訂格,字沒變就不重畫(拖外框時每一步整張表都重畫,2026-12-28)', /const CellText = React\.memo\(TruncatedText\)\n[\s\S]*?return <CellText>\{out\}<\/CellText>/],
  ['自訂格(class / memo 元件)拿到的是會記一筆的 context', /flexRender\(template, trackCellContext\(cell\.getContext\(\), \{ current: reads \}\)/],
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
/** 自訂格讀了什麼才算「讀過整張表」(2026-12-25):[說明, 父列 id, 讀法, 期望記一筆嗎] */
const WHOLE_TABLE_TABLE = [
  ['只讀這一列的資料與值', undefined, (c) => [c.row.original, c.getValue(), c.renderValue(), c.row.getValue('a'), c.column, c.cell], false],
  ['取用 ctx.table', undefined, (c) => c.table.getRowModel().rows.length, true],
  ['拿自己在整張表的位置', undefined, (c, row) => c.table.getRowModel().rows.indexOf(row), true],
  ['展開整包 context 往下傳', undefined, (c) => ({ ...c }), true],
  ['子列讀父列', 'p', (c) => c.row.getParentRow(), true],
  ['子列讀每一層父列', 'p', (c) => c.row.getParentRows(), true],
  ['子列只讀自己', 'p', (c) => c.row.original, false],
]
/** `rowCellStateKey`(格層級狀態的每列代表)本體必須讀到的狀態:少讀一個 = 那個狀態變了沒有任何一列重畫 */
const CELL_STATE_KEY = { fn: 'rowCellStateKey', reads: ['editingCellId', 'selectedCellId', 'rangeCellIdSet'] }

/** 表頭快取(headerEpochDeps 含 rowRenderEpoch,所以 epochDeps 裡的名字也算已涵蓋) */
const ALLOW_HEADER = {
  SortSlot: '由 headerWraps 二選一的元件(對齊第一行的格 / span);headerWraps 在 headerEpochDeps(BL-1580)',
  columnResizeWires: 'render-time helper,只組欄寬把手的事件回呼:讀的是 ref、恆定的 setter 與 table,事件當下才跑(一欄與一組的把手共用,BL-1580)',
  headerAlign: '由 headerWraps 推出來的 class;headerWraps 在 headerEpochDeps(BL-1580)',
  colsToIds: 'render-time helper,本閘已展開其自由變數',
  getRegionHeaders: 'render-time helper,本閘已展開其自由變數',
  headerCellEl: 'render-time helper,本閘已展開其自由變數',
  isLastInRegion: 'render-time helper,本閘已展開其自由變數',
  centerBodyWidthRef: 'useRef;只在事件當下讀 .current(auto-fit 的上限;每次重畫照算好的 centerBodyWidth 寫),不是 render 輸入(2026-12-14 B-5:改讀 state 會被表頭快取關成舊寬)',
  liveColumnResizeRef: 'useRef;只在事件當下讀寫',
  pointerResizingRef: 'useRef;只在事件當下讀寫(指標拖欄寬進行中,2026-12-22)',
  holdingSizingRef: 'useRef;只在事件當下讀寫(這一次拖曳是否已經把列凍在舊寬,2026-12-22)',
  setHeldColumnSizing: 'React.useState 的 setter,身分恆定;只在事件當下呼叫(2026-12-22)',
  headerCellCacheRef: 'useRef;逐格快取本體,不是 render 輸入 —— 每一格的鍵 = 欄陣列 + headerCellsEpoch(= 本閘驗的 headerEpochDeps)+ 位置 + 自己的寬(2026-12-22)',
  headerCellsEpoch: 'headerEpochDeps 每一項相同就回同一個號碼,是 deps 的摘要、不是另一個輸入(2026-12-22)',
  columnDragRelease: 'React.useState(createDragReleaseGuard) 建一次、從不換的物件;只在事件當下讀寫(拖過欄之後放開的那一下點擊不算排序,2026-12-25)',
  tableRef: 'useRef;只在事件當下讀 .current',
  headerIdBase: ALLOW_ROW.headerIdBase,
  applyHeaderSorting: '每次重畫新建的一般函式,只讀 table(恆定)與 tableLabels(在 epochDeps,字一換表頭就重畫);只在事件當下呼叫(表頭點擊 / 鍵盤 / ⌄ 選單),不是 render 輸入(2026-11-03 多重排序;2026-12-31 拿掉 useCallback)',
  setSortAnnouncement: 'React.useState 的 setter,身分恆定;只在事件當下呼叫(排序後的播報,2026-12-31)',
  headerActionsPlaceholder: '只畫在右區表頭(isRight 分支);renderHeaderRow 的每區 deps 對右區另列它(其他區恆為 null),虛擬捲動換範圍只重畫右區那一列(2026-11-27 H8)',
  table: ALLOW_ROW.table,
}
const TARGETS = [
  { name: 'renderRowFresh', depsVar: 'epochDeps', allow: ALLOW_ROW, inherit: null },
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
  const r = rowObjectUses(src, ['renderRowFresh'], FILE); if (!r) return ['找不到 renderRowFresh']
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
  const found = ownIdReads(src, ['renderRowFresh'], Object.keys(OWN_ID_READS), FILE); if (!found) return ['找不到 renderRowFresh']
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
  for (const [label, parentId, read, expectUsed] of WHOLE_TABLE_TABLE) {
    const parent = { original: dP }
    const row = { index: 0, depth: parentId ? 1 : 0, parentId, original: dA, subRows: [], getValue: () => 1, getParentRow: () => parent, getParentRows: () => [parent] }
    const table = { getRowModel: () => ({ rows: [row] }) }
    const reads = { used: false }
    const ctx = impl.trackCellContext({ table, row, column: {}, cell: {}, getValue: () => 1, renderValue: () => 1 }, { current: reads })
    impl.runCellRenderer((c) => read(c, row), ctx, reads)
    if (reads.used !== expectUsed) bad.push(`讀整張表判定表「${label}」:期望${expectUsed ? '記' : '不記'},得到${reads.used ? '記' : '不記'}`)
    if (ctx.row !== row || ctx.table !== table) bad.push(`讀整張表判定表「${label}」:交出去的列或表不是同一個物件(產品會拿它去 indexOf)`)
    reads.used = false; row.getParentRow()
    if (reads.used) bad.push(`讀整張表判定表「${label}」:DS 自己查父列也被記了`)
  }
  const listA = []; const listB = []
  for (const [label, used, drawn, now, expected] of [['讀過、列清單換了 → 重畫', true, listA, listB, true], ['讀過、列清單沒換 → 沿用', true, listA, listA, false], ['沒讀過、列清單換了 → 沿用', false, listA, listB, false]]) if (impl.wholeTableStale({ used }, drawn, now) !== expected) bad.push(`讀整張表判定表「${label}」不成立`)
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
  if (!TOGGLE_ROW_SHAPE.test(src)) bad.push('toggleRow:找不到「isRowSelectable 事件當下經 ref 讀、依賴只有 mode、setSelection 與兩個身分恆定的 ref」的寫法(把 isRowSelectable 列進它的依賴 = 產品傳行內函式時它每次換身分,而它在全表依賴)')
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
    const staleAllow = Object.keys(ALLOW).filter((k) => !used.has(k))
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
    ['勾選一列的處理函式把 isRowSelectable 列回自己的依賴(改前)', (t) => t.replace('  }, [mode, setSelection, isRowSelectableRef, isSelectedIdRef])', '  }, [isRowSelectable, mode, setSelection, isRowSelectableRef, isSelectedIdRef])'), 'toggleRow:找不到'],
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
    ['命中時不比第一層欄位值', (t) => t.replace('if (hit && depsSame && !tableStale && (hit.row === row || sameRowData(hit.data, row.original)))', 'if (hit && depsSame && !tableStale)'), '命中時再比第一層欄位值'],
    ['renderRowFresh 自己另掃同層(不收 rowEl 算好的旗標)', (t) => t.replace('renderRowFresh(row, idx, isLast, siblingExpand, reads, ', 'renderRowFresh(row, idx, isLast, siblingsCanExpand(row), reads, '), '同一個旗標交給 renderRowFresh'],
    ['落點線不進每列依賴(拖過去的列不畫線)', (t) => t.replace('cols, rowDrop, isThisRowDraggingNow, activeDragId', 'cols, isThisRowDraggingNow, activeDragId'), '拖曳中與落點線'],
    ['拖曳中不進每列依賴(被拖的列不變淡)', (t) => t.replace('cols, rowDrop, isThisRowDraggingNow, activeDragId', 'cols, rowDrop, activeDragId'), '拖曳中與落點線'],
    ['讀過整張表的列也照樣沿用(改前)', (t) => t.replace('wholeTableStale(hit.reads, hit.rows, rows)', 'false'), '自訂格讀過整張表的列'],
    ['純文字的自訂格每次都重畫', (t) => t.replace('<CellText>{out}</CellText>', '<TruncatedText>{out}</TruncatedText>'), '字沒變就不重畫'],
    ['交給 cell 函式時不記', (t) => t.replace(' reads={reads} />', ' reads={{ used: false }} />'), 'cell 函式'],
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
    ['格的渲染讀 cell.row.subRows(沒列管)', (t) => t.replace('const showNestedPrefix = isFirstContent && (depth > 0 || canExpand || siblingExpand)', 'const showNestedPrefix = isFirstContent && (depth > 0 || canExpand || siblingExpand || cell.row.subRows.length > 0)'), 'row.subRows'],
    ['格的渲染自己查父列(改前)', (t) => t.replace('const showNestedPrefix = isFirstContent && (depth > 0 || canExpand || siblingExpand)', 'const showNestedPrefix = isFirstContent && (depth > 0 || canExpand || (cell.row.getParentRow?.()?.subRows ?? []).length > 0)'), 'row.getParentRow'],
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
    ['範圍底色問的不是自己這一格', (t) => t.replace('rangeCellIdSet.has(cellSpreadsheetId)', 'rangeCellIdSet.has(`${cell.row.id}:name`)'), 'rangeCellIdSet'],
    ['區域別名改指別的 id(名字還叫 cellRowId)', (t) => t.replace('    const cellRowId = cell.row.id\n', '    const cellRowId = cell.column.id\n'), 'editingCellId'],
    ['事件閉包裡讀格游標(沒重畫的列拿到的是舊值)', (t) => t.replace('const showNestedPrefix = isFirstContent && (depth > 0 || canExpand || siblingExpand)', 'const showNestedPrefix = isFirstContent && (depth > 0 || canExpand || siblingExpand)\n    const staleCursorRead = () => selectedCellId != null'), 'selectedCellId'],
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
    ['取用 ctx.table 不記', { ...rowKey, trackCellContext: (context) => ({ ...context }) }],
    ['只要是自訂格就記(省下的又沒了)', { ...rowKey, runCellRenderer: (render, context, reads) => { reads.used = true; return render(context) } }],
    ['不比列清單換了沒', { ...rowKey, wholeTableStale: () => false }],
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
