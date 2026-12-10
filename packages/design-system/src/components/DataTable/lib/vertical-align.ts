/**
 * vertical-align — 表格整列置中還是靠上、要不要開發時警告(純函式;2026-12-01 BL-159;0.1.0-beta.160 列高合成一套後每一張表都套)。
 *
 * **Scope:Internal-only — DataTable 自用,非 public API**(同 `row-select-options.ts`:lib/ 資料夾 = internal helper,不進 root barrel)。
 * 對外的 API 是 DataTable 的 `verticalAlign`;規則 → data-table.spec.md「四、行高模式」的「垂直對齊 `verticalAlign`」段。
 *
 * 對齊四支,呼叫端(data-table.tsx)前三支只有一處用、第四支是每一列 / 每一格對齊的唯一來源:
 *   - `middleAlignBlockedBy`:這張表有沒有「不能置中」的原因(擋因),見下。
 *   - `resolveVerticalAlign`:要求值(不寫 / `'top'` / `'middle'`)× 擋因 → 置不置中、警不警告(三態決議;2026-12-01 user 同意方向、
 *     驗證者評估後落地:「可以置中的表沒指定時預設置中」)。不寫 = 自動:沒有擋因 → 置中、有擋因 → 靠上,都不警告(自動被擋是設計好的退路);
 *     明寫 `'top'` → 靠上、不警告;明寫 `'middle'` → 沒有擋因置中、有擋因退回靠上並警告。
 *   - `middleAlignWarning`:明寫 `'middle'` 被擋時的警告字句。
 *   - `resolveRowVerticalAlign`:整張表的對齊 × 這一列此刻有沒有格子錯誤或產品宣告的額外內容 → 這一列實際的對齊(2026-12-04 BL-168 (8)(9),
 *     user 原話「錯誤訊息的對齊要回到逐列」、消費端逐列開關「1. 要」):會長高的列照第一行規則靠上,其他列照整張表。
 *     data-table.tsx 只在 `rowVerticalAlign` 一處呼叫它;選取格、內容格、列尾操作、展開箭頭、浮層編輯器都只讀那一個值。
 *   - 檔尾三支(2026-12-11 BL-416):置中的表裡「長出內容卻沒宣告」的開發提醒(量畫面、只警告,不改對齊),說明在那一段。
 *
 * 兩種擋因(回傳原因),依序判:
 *   - `'editable'`:有任一可編輯欄(`meta.editable` 為真值 —— 布林 true 或「依列判斷」的函式,函式不逐列呼叫:這一欄可能有可編輯的格就算),
 *     或試算表模式(試算表模式是為編輯而開的)。看的是 `meta.editable`,不是 `inlineEdit`(那只是視覺模式,能不能編輯不看它)。
 *   - `'wrap'`:有任一換行欄 = 欄定義寫了 `meta.wrap: true`。換不換行逐欄決定(2026-12-04 BL-168 (2)):沒標的文字欄 / 可開啟文字欄
 *     一律單行截斷(cell-registry.tsx StringCell),不再因為表格跟內容長就換行。這支保持零相依,量測閘才能在 Node 直接跑真的這支。
 * 都不是 → `null`(可以置中)。`cellErrors` 不是擋因(BL-168 (8);0.1.0-beta.160 第一版曾是):錯誤只讓出錯的那一列靠上(`resolveRowVerticalAlign`)。
 *
 * 判定表與突變對照組:`scripts/data-table-invariants.mjs` I52。
 */
export type MiddleAlignBlock = 'editable' | 'wrap'

/** 欄定義裡這支會讀的部分(DataTableColumnDef 的 meta;只讀) */
// any-allow: column meta free-form bag(同 CellComponentProps.meta;公開的 meta 型別在 column-types.ts)
type ColumnMeta = Record<string, any>

interface ColumnLike {
  meta?: ColumnMeta
}

export function middleAlignBlockedBy(
  columns: readonly ColumnLike[],
  opts: {
    spreadsheetMode: boolean
  },
): MiddleAlignBlock | null {
  if (opts.spreadsheetMode || columns.some((c) => !!c.meta?.editable)) return 'editable'
  if (columns.some((c) => c.meta?.wrap === true)) return 'wrap'
  return null
}

/**
 * 三態決議:要求值 × 擋因 → 置不置中、警不警告(每一張表;0.1.0-beta.160 前只管 `rowHeight="hug"` 的表)。
 *   不寫(自動)  :沒有擋因 → 置中;有擋因 → 靠上。都不警告。
 *   `'top'`       :一律靠上,不警告。
 *   `'middle'`    :沒有擋因 → 置中;有擋因 → 退回靠上並警告(產品明寫要置中卻做不到,要讓它知道)。
 */
export function resolveVerticalAlign(
  requested: 'top' | 'middle' | undefined,
  blockedBy: MiddleAlignBlock | null,
): { middle: boolean; warn: boolean } {
  if (requested === 'top') return { middle: false, warn: false }
  if (blockedBy !== null) return { middle: false, warn: requested === 'middle' }
  return { middle: true, warn: false }
}

/** 明寫 `'middle'` 被擋時的開發時警告(字句寫出原因與退回的規則;呼叫端 `console.warn` 它) */
export function middleAlignWarning(block: MiddleAlignBlock): string {
  const why = block === 'editable'
    ? '有可編輯欄(meta.editable,或 spreadsheetMode)' // i18n-dev-only: 原因字串只進開發模式 console.warn(data-table.tsx middleAlignWarning 呼叫端),不上畫面
    : '有換行欄(meta.wrap)' // i18n-dev-only: 同上(只給寫程式的人看)
  return `[DataTable] verticalAlign="middle" 不適用:${why},照第一行規則靠上畫(data-table.spec.md「四、行高模式」)。` // i18n-dev-only: 開發時警告全文,只進 console.warn
}

/**
 * 這一列實際的對齊(逐列;BL-168 (8)(9)):整張表置中、而這一列此刻會比一行高 —— 有格子錯誤(`cellError`),或產品用
 * `getRowHasExtraContent` 宣告此刻有額外內容(`extraContent`)—— → 這一列照第一行規則靠上(內容齊頂、多的往下長);其他情況照整張表。
 * 靠上的表,兩個訊號都不改任何事。輸入只有這兩個逐列宣告的訊號,不量內容(「會長高的範圍決定對齊的單位」,規格「垂直對齊」段)。
 */
export function resolveRowVerticalAlign(tableAlign: 'top' | 'middle', row: { cellError: boolean; extraContent: boolean }): 'top' | 'middle' {
  return tableAlign === 'middle' && !row.cellError && !row.extraContent ? 'middle' : 'top'
}

// ── 長出內容卻沒宣告的開發提醒(2026-12-11 BL-416;規格「四、行高模式」垂直對齊邊角 ④)──
// 只提醒、不改對齊:對齊照舊只讀宣告(resolveRowVerticalAlign),DS 不拿量到的內容決定對齊。下面三支,呼叫端(data-table.tsx)各一處:
//   - `readMiddleRowCells`:從畫面讀此刻照整張表置中的列、每一格第一行盒的高與第一行離盒中線多遠(零相依:量法由呼叫端傳入;量測閘把原始碼注入頁面跑同一支)。
//   - `undeclaredExtraContentRows`:判哪幾列「長出內容卻沒宣告」(純函式;判定表 = scripts/data-table-invariants.mjs I52 的「沒宣告提醒」)。
//   - `undeclaredExtraContentWarning`:警告字句(指名那一列與撐高它的欄)。

/** 一格的量測:第一行盒的版面高、盒裡 DS 自己負責置中的兩行格(DataTableCellContent 的 description,由 ItemContent 畫)那一塊的版面高、
 *  這一格第一行的中線離盒中線多遠(px,絕對值;置中列裡盒中線 = 同一列單行格第一行所在的那條線;量不到 = NaN) */
export interface ExtraContentCellSample { colId: string; box: number; dsTwoLine: number | null; lineOff: number }
/** 一列(三區同一列合併):`rowIndex` = 列元素的 data-row-index */
export interface ExtraContentRowSample { rowIndex: number; cells: ExtraContentCellSample[] }

/**
 * 哪幾列「長出內容卻沒宣告」。輸入只放此刻照整張表置中的列(沒宣告 `getRowHasExtraContent`、沒有 `cellErrors`)。
 * 一格算長出來,四件都要成立:
 *   (1) 盒比一行高(> `firstLine` = 第一行盒高):列高 = 取大者(x, 盒 + 上下內距),盒比一行高 ⇔ 這一格把列撐得比標準列高 x 高;
 *   (2) 撐高它的不是 DS 自己負責置中的兩行格:盒裡有那一塊、盒高沒超過它 → DS 的(成員表的頭像 + 名字 + email),不報;
 *   (3) 條件出現:比同一欄在其他置中列裡最矮的那一格還高。每一列都有的(同一欄每一列一樣高:成員表 32 的角色下拉、每一列都手寫兩行的格)
 *       不用宣告(帳本 0.1.0-beta.162 勘誤:「每一列都有的第二行與 DataTableCellContent 的 description 不用宣告」),不報;
 *       只有一列置中的表比不出來,也不報 —— 誤報比沉默更貴(meta-patterns M32;BL-416 原文);
 *   (4) 第一行真的錯開(2026-12-11 核對後補;要保證的是「第一行在畫面上錯開」,(1) 的「比一行高」只是代理值 —— M37):
 *       這一格第一行的中線離盒中線超過 1px(`lineOff`)。只有部分列放了比一行高的**單一控件**(擁有者那一列純文字、其他列 32 的角色下拉)
 *       時,控件中線就是盒中線、跟同列文字同一條線,(1)(2)(3) 都成立但畫面沒錯開,照警告去宣告反而讓那一列靠上 → 不報。
 *       容差 1px:字面盒放進行盒會差半個像素(scripts/data-table-invariants.mjs `installLineBoxProbe` 註解量到的 CI 字型偏 0.5),
 *       與 I57 比中線的 ≤ 1 同一個容差;長出一行字至少錯開半行,遠大於它。量不到(NaN)不報。
 * 回傳有長出來的格的列(依輸入順序)與那些欄。本函式自給自足(不讀模組層的值):量測閘用 `toString()` 注入頁面跑同一支。
 */
export function undeclaredExtraContentRows(rows: readonly ExtraContentRowSample[], firstLine: number): { rowIndex: number; colIds: string[] }[] {
  // 盒高比較的容差(px):同 I14 / I51 的 ±0.5(小數版面值的捨入)
  const GROW_TOLERANCE_PX = 0.5
  // 第一行中線離盒中線的容差(px):見上面 (4)
  const LINE_OFF_TOLERANCE_PX = 1
  const colMin = new Map<string, number>()
  for (const r of rows) for (const c of r.cells) colMin.set(c.colId, Math.min(colMin.get(c.colId) ?? Infinity, c.box))
  const out: { rowIndex: number; colIds: string[] }[] = []
  for (const r of rows) {
    const colIds = r.cells
      .filter((c) => c.box > firstLine + GROW_TOLERANCE_PX
        && !(c.dsTwoLine != null && c.box <= c.dsTwoLine + GROW_TOLERANCE_PX)
        && c.box > (colMin.get(c.colId) ?? c.box) + GROW_TOLERANCE_PX
        && c.lineOff > LINE_OFF_TOLERANCE_PX)
      .map((c) => c.colId)
    if (colIds.length > 0) out.push({ rowIndex: r.rowIndex, colIds })
  }
  return out
}

/**
 * 從畫面讀 `undeclaredExtraContentRows` 的輸入。只讀 DataTable 自己標的記號:置中的列 `[data-row-index][data-row-align="middle"]`
 * (三區同一列依 data-row-index 合併)、第一行盒 `[data-dt-cell-box]`(值 = 欄 id;編輯中的格沒有盒、不讀)、
 * DS 兩行格 `[data-table-cell-text][data-item-desc]`(量它的外層 = DataTableCellContent 根節點,含上下透明框)。
 * 格子裡的表格是另一張表:最近的表格根節點(`[data-data-table-outer]`)不是 `root` 的一律略過。
 * 第一行(`lineOff`)= 盒裡最上面那一行字(看得見的文字節點、字面盒最上緣;略過 `.sr-only` 與錯誤提示 `[role="alert"]`);
 * 一個字都沒有才取最上面的控件(按鈕 / 勾選 / 開關 / 圖片 / 圖示 / 輸入框)—— 同 I14 量第一行的取法(先字、後控件)。
 * `boxHeight` = 版面盒高(data-table.tsx 傳 lib/layout-box.ts 那一支);一個盒都沒有 → null(量不到,不判)。
 * 本函式必須自給自足(只用參數與 DOM):量測閘用 `toString()` 注入頁面執行。
 */
export function readMiddleRowCells(root: Element, boxHeight: (el: Element) => number): { firstLine: number; rows: ExtraContentRowSample[] } | null {
  const OUTER = '[data-data-table-outer]'
  const CONTROL = 'button, [role="checkbox"], [role="switch"], [role="radio"], [role="combobox"], img, svg, input, textarea'
  // 第一行中線離盒中線多遠(見函式說明);量不到 → NaN
  const lineOffOf = (box: Element): number => {
    const b = box.getBoundingClientRect()
    const first: { r: DOMRect | null } = { r: null }
    const take = (r: DOMRect) => { if (r.width > 0 && r.height > 0 && (!first.r || r.top < first.r.top - 0.5)) first.r = r }
    const walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT)
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const p = n.parentElement
      if (!n.textContent?.trim() || !p || p.closest('.sr-only, [role="alert"]') || getComputedStyle(p).visibility === 'hidden') continue
      const range = document.createRange()
      range.selectNodeContents(n)
      Array.from(range.getClientRects()).forEach(take)
    }
    if (!first.r) box.querySelectorAll(CONTROL).forEach((el) => take(el.getBoundingClientRect()))
    const t = first.r
    return t ? Math.abs(t.top + t.height / 2 - (b.top + b.height / 2)) : NaN
  }
  const byIndex = new Map<number, ExtraContentRowSample>()
  let firstLine = NaN
  root.querySelectorAll('[data-row-index][data-row-align="middle"]').forEach((rowEl) => {
    if (rowEl.closest(OUTER) !== root) return
    const rowIndex = Number(rowEl.getAttribute('data-row-index'))
    if (!Number.isFinite(rowIndex)) return
    const sample: ExtraContentRowSample = byIndex.get(rowIndex) ?? { rowIndex, cells: [] }
    byIndex.set(rowIndex, sample)
    rowEl.querySelectorAll('[data-dt-cell-box]').forEach((box) => {
      if (box.closest(OUTER) !== root) return
      if (!Number.isFinite(firstLine)) firstLine = parseFloat(getComputedStyle(box).minHeight)
      let dsTwoLine: number | null = null
      box.querySelectorAll('[data-table-cell-text][data-item-desc]').forEach((text) => {
        const block = text.parentElement
        if (block && text.closest(OUTER) === root) dsTwoLine = Math.max(dsTwoLine ?? 0, boxHeight(block))
      })
      sample.cells.push({ colId: box.getAttribute('data-dt-cell-box') ?? '', box: boxHeight(box), dsTwoLine, lineOff: lineOffOf(box) })
    })
  })
  return Number.isFinite(firstLine) ? { firstLine, rows: [...byIndex.values()] } : null
}

/** 長出內容卻沒宣告的開發時警告(指名那一列與撐高它的欄;呼叫端 `console.warn` 它,每張表一次) */
export function undeclaredExtraContentWarning(rowId: string, colIds: readonly string[]): string {
  return `[DataTable] 整列置中的表裡,列「${rowId}」的 ${colIds.map((c) => `「${c}」`).join('、')} 欄長出了比一行高、又不是每一列都有的內容,這一列卻沒宣告:` // i18n-dev-only: 開發時警告全文,只進 console.warn(data-table.tsx 呼叫端),不上畫面
    + '那一列照置中長高,同列其他格的第一行會往下漂。只在某些列、某些時候出現的內容(狀態提示、失敗原因、「N 則未送出」這類第二行)' // i18n-dev-only: 同上
    + '用 getRowHasExtraContent(row) 宣告那一列,或整張表寫 verticalAlign="top"(data-table.spec.md「四、行高模式」垂直對齊邊角 ④)。' // i18n-dev-only: 同上
}
