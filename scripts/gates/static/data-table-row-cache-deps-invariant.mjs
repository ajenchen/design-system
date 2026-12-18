#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#六之三、Runtime perf budget canonical 「快取的正確性完全取決於 `epochDeps` / `headerEpochDeps` 有沒有列全:漏一個 = 舊列拿到過期資料」 sha:2733ecaf5c1e
 * @implements-reviewed 2026-12-13: 六之三這版(BL-011 第 1 步)只把「元素快取」那一條的 v8 寫法改成 v9(新字「`table.store.state`(v8 `table.getState()`)」);門檻、量法與零空白目的地都沒變,本檔判定不用改
 * @implements-reviewed 2026-12-17: 六之三這版只把三段歷史紀錄逐字搬到 governance/planning/2026-12-17-bl011-scroll-performance-evidence.md,原處各留一段索引(新字「同一輪量到、但沒有採用的三條(2026-09-10,三容器結構)與當時的根因」「出殼的判準(2026-09-11;列殼已停用,判準不再作用)」);本檔引的句子、門檻與量法一字未改,判定不用改
 * @implements-reviewed 2026-12-17: 六之三同一天第三次改:加一段「鍵盤捲一列只動換進來的那一列(2026-12-17,BL-011)」與機械閘的 S1(由捲動成本閘守),「單列操作只重畫那一列」的毫秒數改成指到證據檔;本檔引的句子、門檻與量法都沒動,判定不用改
 * @implements-reviewed 2026-12-17: 六之三同一天第四、五、六次改:第四次加「只有開始捲動那一刻名片開著的那一列照舊換成輕量版」與機械閘的 S2,第五次再補一句「捲動途中才打開的名片(開啟延遲在捲動中才到)打開的那一刻同樣只換那一列 —— 捲動期間沒有名片開著」、472 / 1682 兩個數字標明起點是哪一個提交,機械閘加 S3(名片正要開時慢慢捲,由捲動成本閘守),第六次把 S3 的儀器條件改成「名片打開的那一趟,打開之前相鄰兩次捲動隔了 140ms 以上 = 中途停過」(名片沒打開的那一趟不看間隔);本檔引的句子、門檻與量法都沒動,判定不用改
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#六之三、Runtime perf budget canonical 「這一列有沒有被選、哪一格在編輯 / 是格游標 / 在範圍內,是 `rowEl` 的每列依賴(`rowCellStateKey`),不在全表依賴」 sha:2733ecaf5c1e
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#六之三、Runtime perf budget canonical 「`tableOptions` 比內容(`lib/render-input-deps.ts`:逐鍵、`state` 往下一層,`on*` 與只在算列模型時才讀的函式不比)」 sha:2733ecaf5c1e
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#六之三、Runtime perf budget canonical 「勾一列、點一格進編輯、試算表移格游標 / 拉範圍,只有答案變了的那幾列重算」 sha:2733ecaf5c1e
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#九、Row Actions 「函式換身分時每列的操作格各重跑一次、列的其他格不動(2026-12-17)」 sha:e6c955019757
 * DataTable 列 / 表頭元素快取的依賴完整性閘(2026-09-08;Codex R7 校正後 v2)。
 *
 * 列元素快取(`data-table.tsx` 的 `rowElCacheRef` + `rowRenderEpoch`)與表頭快取(`headerElCacheRef` + `headerRenderEpoch`)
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

/** 不需要進 epochDeps 的外層變數 + 理由(每一條都是可驗證的事實) */
const ALLOW_ROW = {
  cellEl: 'render-time helper,本閘已展開其自由變數',
  colsToIds: 'render-time helper,本閘已展開其自由變數',
  getRegionCells: 'render-time helper,本閘已展開其自由變數',
  hoverProps: 'render-time helper(回傳空物件),本閘已展開其自由變數',
  isLastInRegion: 'render-time helper,本閘已展開其自由變數',
  renderCellContent: 'render-time helper,本閘已展開其自由變數',
  inFirstLineSlot: 'render-time helper(BL-045 第一行盒包裝,只讀模組常數 FIRST_LINE_SLOT),本閘已展開其自由變數',
  rowVerticalAlign: 'render-time helper(BL-168 (8)(9):這一列實際的對齊 = resolveRowVerticalAlign(整張表的對齊, 這一列此刻有沒有格子錯誤 / 產品宣告的額外內容)),本閘已展開其自由變數(middleAligned、cellErrors、getRowHasExtraContent 須在 epochDeps:任一變了,列就重畫)',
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
}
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
  return { used, ancestors: ancestors.length }
}

/** rowEl 的每列依賴陣列(`const deps: unknown[] = [row, idx, …]`)→ 逐項算式(頂層逗號切開;括號裡的逗號不切) */
const readRowDeps = (src) => {
  const m = src.match(/const deps: unknown\[\] = \[(row, idx,[^\n]*)\]\n/); if (!m) return null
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
  return { failed, missing: missingAll, perRow }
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
    ['列的操作格直接呼叫 rowActions(row.original)、並把它列進全表依賴(改前)', (t) => t.replace('<RowActionsSlot original={row.original} />', '{rowActions!(row.original)}').replace('rows, cellErrors, onCellCommit, ', 'rows, cellErrors, onCellCommit, rowActions, ')],
    ['拿掉交給 context 的 Provider', (t) => t.replace('<DataTableRowActionsRenderContext.Provider value={rowActions as', '<DataTableRowActionsRenderContext.Provider value={undefined as')],
  ]
  for (const [label, mutate] of rowActionsMutants) {
    const mutated = mutate(src)
    if (mutated === src) { console.log(`✗ selftest:突變「${label}」沒有套上(原始碼形狀變了,更新突變)`); bad++; continue }
    const r = run(mutated)
    if (r.failed && r.perRow.some((l) => l.startsWith('rowActions:'))) console.log(`✓ selftest:${label} → 紅`); else { console.log(`✗ selftest:${label} 沒紅`); bad++ }
  }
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
if (failed || renderInputBad.length) process.exit(1)
console.log('✓ 列 / 表頭快取依賴完整(lexical free variables;ref.current / table getter 的可變值另靠 deps 明列 state 與 props)')
