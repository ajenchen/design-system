/**
 * row-cache-key — 列元素快取「這一列跟上一次畫的時候是不是同一列」的判斷(純函式;2026-12-18 BL-677)。
 *
 * **Scope:Internal-only — DataTable 自用,非 public API**(同 `render-input-deps.ts` / `editing-rows.ts`:lib/ 資料夾 = internal helper,不進 root barrel)。
 *
 * 為什麼:資料陣列一換(送出編輯、新增、刪除一列),表格引擎重建**全部**列物件(@tanstack/table-core 9.3.1
 * `dist/core/row-models/createCoreRowModel.js:17`,核心列模型的依賴是資料)。列元素快取原本拿「列物件的身分」當鍵 ——
 * 只改一列,整張表掛著的列也全部重算(500 列範例 93 個列元素)。列物件的身分是「這一列的內容與位置有沒有變」的代理(M37),
 * 這裡改成直接比那些內容:
 *
 * 1. **列資料**:`row.original` 的身分(data-table.tsx rowEl 的每列依賴第 0 項),另加第一層欄位值(`sameRowData`)——
 *    產品就地改欄位(`row.name = 'x'`)再傳新陣列時,身分沒變、值變了,那一列照樣重畫(改前因為整張表重算所以看不出來)。
 *    更深一層(欄位裡的物件 / 陣列就地改)比不到:改到的列請給新物件。
 * 2. **列在樹裡的位置與子孫**(`rowStructureSignature`):在父層的序位、層級、父列 id、整棵子樹
 *    (前序,每個節點 = 資料身分 + 層級)。任一項變了 = 換一個鍵。祖先的資料不在裡面:父列的資料換了,子列不重畫 ——
 *    產品更新樹狀資料時,改到的那一列的每一層上層列都得換成新物件(子列陣列換了);祖先算進來 = 改一個子列,
 *    同一個父列底下掛著的兄弟列全部跟著重畫。
 *
 * 這兩項加上 rowEl 其餘的每列依賴都沒變時,上一次畫出來的列元素(連同它閉包裡**上一輪的列物件**)直接沿用。舊列物件之所以還能用:
 * 表格引擎的列方法只有兩種 —— (a) 只讀這一列自己的 `original` / `index` / `depth` / `parentId` / `subRows`(上面兩項已保證與新列物件相同;
 * `getValue` = `accessorFn(row.original, row.index)`,`dist/core/rows/coreRowsFeature.utils.js:40-46`;`getCanExpand` 讀 `row.subRows.length`,
 * `dist/features/row-expanding/rowExpandingFeature.utils.js:247-249`);(b) 經 `row.table` 即時查表格此刻的狀態或列模型
 * (`getIsExpanded` / `toggleExpanded` 讀表格此刻的展開狀態、`getParentRow` 用 `parentId` 即時查,同檔 `:229-232`、`:189-217` 與
 * `coreRowsFeature.utils.js:117-120`)。data-table.tsx 的列渲染函式在列物件上能讀哪些成員由
 * `scripts/gates/static/data-table-row-cache-deps-invariant.mjs`(`ROW_MEMBER_READS` / `CELL_MEMBER_READS`)逐一列管;
 * 這支檔的判定表(`ROW_STRUCTURE_TABLE` / `ROW_DATA_TABLE`)與對照組也在那支閘。
 *
 * 3. **自訂格讀了整張表**(合計、排名、第幾 / 共幾、父列;2026-12-25):上面兩項看不出別列變了。自訂格一取用 `ctx.table`、或在 cell 函式裡呼叫
 *    `row.getParentRow()` / `row.getParentRows()`,就在這一份列元素上記一筆(`WholeTableReads`);列清單換了身分(資料、排序、篩選、展開、換頁),
 *    只有記過的那幾列重畫。DS 內建的格(有 `meta.type`)不經過這裡,不會被記。class 元件與 `React.memo` 包過的 cell 收整包 props,
 *    看不出它讀不讀,一律當成讀過(寧可多重畫,不留舊值)。
 *
 * 守不到的(消費端要知道):自訂格不經過上面的入口讀到**別列**的資料(`row.table` / `column.table` / `cell.table`、模組變數、ref),別列變了這一列不會重畫 ——
 * 改從 `ctx.table` 讀,或把那份資料放進這一列的資料。同層有沒有可展開的列(第一個內容格的箭頭佔位)是 DS 自己讀的
 * 兄弟列狀態,另由 data-table.tsx 的 `siblingsCanExpand` 放進每列依賴。
 */

/** 這支只讀的列物件形狀(TanStack Row 的子集;子列是同一種形狀) */
export interface RowKeySource {
  index: number
  depth?: number
  parentId?: string
  original: unknown
  subRows?: readonly RowKeySource[]
}

/**
 * 這一列在樹裡的位置與子孫的資料身分。
 * - 最上層、沒有子列的列(平面表的每一列)→ 回它的序位(數字;不配置陣列)。
 * - 其餘 → `[序位, 層級, 父列 id, …子樹前序(資料, 層級)]`。
 * 兩次的結果用 `sameRowStructure` 比。
 */
export function rowStructureSignature(row: RowKeySource): number | unknown[] {
  const depth = row.depth ?? 0
  const subRows = row.subRows
  if (depth === 0 && row.parentId == null && !(subRows && subRows.length > 0)) return row.index
  const out: unknown[] = [row.index, depth, row.parentId]
  const walk = (list: readonly RowKeySource[] | undefined) => {
    if (!list) return
    for (let i = 0; i < list.length; i++) {
      const child = list[i]
      out.push(child.original, child.depth ?? 0)
      walk(child.subRows)
    }
  }
  walk(subRows)
  return out
}

/** 兩次 `rowStructureSignature` 的結果是不是同一個位置、同一批子孫 */
export function sameRowStructure(a: number | unknown[] | undefined, b: number | unknown[] | undefined): boolean {
  if (a === undefined || b === undefined) return false
  if (typeof a === 'number' || typeof b === 'number') return a === b
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i++) if (!Object.is(a[i], b[i])) return false
  return true
}

/** 列資料第一層欄位值的快照(畫這一列的當下存;不是物件的列資料 → null,只比身分) */
export function rowDataSnapshot(original: unknown): Record<string, unknown> | null {
  if (original === null || typeof original !== 'object') return null
  return { ...(original as Record<string, unknown>) }
}

/**
 * 列資料(身分已經相同)的第一層欄位值是不是也跟快照一樣:鍵的數量相同、每個鍵的值 `Object.is` 相等。
 * 快照是 null(列資料不是物件)→ 視為相同(身分相同就夠了)。
 */
export function sameRowData(snapshot: Record<string, unknown> | null, original: unknown): boolean {
  if (snapshot === null) return true
  if (original === null || typeof original !== 'object') return false
  const record = original as Record<string, unknown>
  let count = 0
  for (const key in record) {
    if (!Object.prototype.hasOwnProperty.call(record, key)) continue
    count += 1
    if (!Object.prototype.hasOwnProperty.call(snapshot, key) || !Object.is(snapshot[key], record[key])) return false
  }
  return count === Object.keys(snapshot).length
}

/** 一份列元素(一列的一段)裡的自訂格有沒有讀過整張表;跟著那一份元素一起存、一起丟 */
export interface WholeTableReads { used: boolean }

/** 正在執行的那一支 cell 函式要記在哪(只在 `runCellRenderer` 裡有值;DS 自己呼叫 `getParentRow` 時沒有值,不記) */
let activeReads: WholeTableReads | null = null
const PARENT_READERS = ['getParentRow', 'getParentRows'] as const
const watchedRows = new WeakSet<object>()

/**
 * 子列的 `getParentRow` / `getParentRows` 補一層記錄。包在這一列的物件上而不是換一個代理物件:
 * 產品常寫 `table.getRowModel().rows.indexOf(row)`,交出去的必須是同一個列物件。
 */
function watchParentReads(row: unknown): void {
  if (row === null || typeof row !== 'object' || (row as RowKeySource).parentId == null || watchedRows.has(row)) return
  watchedRows.add(row)
  const methods = row as Record<string, unknown>
  for (const name of PARENT_READERS) {
    const read = methods[name]
    if (typeof read !== 'function') continue
    methods[name] = (...args: unknown[]) => {
      if (activeReads) activeReads.used = true
      return read.apply(row, args)
    }
  }
}

/** 交給自訂格的 context:內容與原本相同,只有取用 `table` 時記一筆 */
export function trackCellContext(context: object, reads: { current: WholeTableReads }): object {
  const source = context as { table: unknown; row: unknown }
  watchParentReads(source.row)
  return Object.defineProperty({ ...source }, 'table', {
    enumerable: true,
    configurable: true,
    get() {
      reads.current.used = true
      return source.table
    },
  })
}

/** 執行 cell 函式;期間讀父列記在 `reads` */
export function runCellRenderer(render: (context: unknown) => unknown, context: unknown, reads: WholeTableReads): unknown {
  const outer = activeReads
  activeReads = reads
  try {
    return render(context)
  } finally {
    activeReads = outer
  }
}

/** 列清單換了,而這一份列元素讀過整張表 → 要重畫 */
export function wholeTableStale(reads: WholeTableReads, drawnRows: unknown, rows: unknown): boolean {
  return reads.used && drawnRows !== rows
}
