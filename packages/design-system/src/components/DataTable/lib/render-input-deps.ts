/**
 * render-input-deps — 產品每次重畫都現做的 `tableOptions` 物件,轉成「會影響畫面的內容有沒有變」的依賴清單(純函式;2026-12-17 BL-011)。
 *
 * **Scope:Internal-only — DataTable 自用,非 public API**(同 `editing-rows.ts` / `sort-cycle.ts`:lib/ 資料夾 = internal helper,不進 root barrel)。
 *
 * 為什麼:列元素快取(data-table.tsx `epochDeps`)原本拿 `tableOptions` 的**身分**當全表依賴。產品幾乎都直接寫
 * `tableOptions={{ state: { sorting }, onSortingChange: setSorting }}` —— 每次父層重畫都是新物件,內容沒變、整張表掛著的列卻全部重畫
 * (受控選取時勾一列 = 一次父層重畫)。身分是「內容有沒有變」的代理(M37),這裡改成直接比內容:
 * - 逐鍵比(鍵排序後攤平成 `[鍵, 值, 鍵, 值, …]`,交給 `useDepsEpoch` 逐項 `Object.is`);
 * - `state` 往下攤一層(產品傳的 `state` 也是行內物件;裡面的 sorting / expanded… 才是會變的值);
 * - `on*` 事件回呼不列:它們只在事件當下由 TanStack 從最新的 options 讀(`useTable` 每次 render 都收到最新的 `tableOptions`),不是 render 輸入;
 * - 只在「算列模型」或「事件 / 逐列查詢當下」才被 TanStack 讀的函式(`LAZY_FUNCTION_KEYS`)不列:它們的身分本來就不會讓 TanStack 重算
 *   (@tanstack/table-core 9.3.1:核心列模型的依賴只有資料 `dist/core/row-models/createCoreRowModel.js:17`;篩選後列模型的依賴是
 *   上游列模型與篩選狀態 `dist/features/column-filtering/createFilteredRowModel.js:27`;列 id 在建列物件時算一次
 *   `dist/core/rows/coreRowsFeature.utils.js:200`)。其中列在 render 當下會讀到結果的兩個
 *   (`getRowCanExpand` / `getIsRowExpanded`,`dist/features/row-expanding/rowExpandingFeature.utils.js:231`、`:248`)由 data-table.tsx
 *   rowEl 的每列依賴直接比**結果**(`row.getCanExpand()` / `row.getIsExpanded()`)—— 函式換了而結果沒變就不重畫,結果變了的那幾列重畫;
 * - 其餘的值(含不在清單上的函式、`meta` 物件)照身分比 —— 它們可能在 render 當下被讀,身分變了就當內容變了
 *   (寧可多重畫,不讓舊列留著過期畫面)。
 *
 * 判定表、與「清單上每個鍵都有著落」的對照:`scripts/gates/static/data-table-row-cache-deps-invariant.mjs`(`RENDER_INPUT_TABLE` / `LAZY_KEY_COVERAGE`)。
 */
const isEventCallbackKey = (key: string): boolean => /^on[A-Z]/.test(key)
/** 值是函式時不列入的鍵(理由見檔頭;改這份清單要同時改閘的 `LAZY_KEY_COVERAGE`,每個鍵寫明它的結果由誰守) */
export const LAZY_FUNCTION_KEYS: ReadonlySet<string> = new Set(['getRowId', 'getSubRows', 'globalFilterFn', 'getRowCanExpand', 'getIsRowExpanded'])

export function tableOptionsRenderDeps(options: object | null | undefined): unknown[] {
  if (options == null) return []
  const record = options as Record<string, unknown>
  const out: unknown[] = []
  for (const key of Object.keys(record).sort()) {
    if (isEventCallbackKey(key)) continue
    const value = record[key]
    if (typeof value === 'function' && LAZY_FUNCTION_KEYS.has(key)) continue
    if (key === 'state' && value != null && typeof value === 'object') {
      const state = value as Record<string, unknown>
      for (const stateKey of Object.keys(state).sort()) out.push(`state.${stateKey}`, state[stateKey])
      continue
    }
    out.push(key, value)
  }
  return out
}
