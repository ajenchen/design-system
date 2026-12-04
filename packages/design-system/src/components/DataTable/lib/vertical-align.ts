/**
 * vertical-align — 表格整列置中還是靠上、要不要開發時警告(純函式;2026-12-01 BL-159;0.1.0-beta.160 列高合成一套後每一張表都套)。
 *
 * **Scope:Internal-only — DataTable 自用,非 public API**(同 `row-select-options.ts`:lib/ 資料夾 = internal helper,不進 root barrel)。
 * 對外的 API 是 DataTable 的 `verticalAlign`;規則 → data-table.spec.md「四、行高模式」的「垂直對齊 `verticalAlign`」段。
 *
 * 三支,呼叫端(data-table.tsx)只有一處用它們:
 *   - `middleAlignBlockedBy`:這張表有沒有「不能置中」的原因(擋因),見下。
 *   - `resolveVerticalAlign`:要求值(不寫 / `'top'` / `'middle'`)× 擋因 → 置不置中、警不警告(三態決議;2026-12-01 user 同意方向、
 *     驗證者評估後落地:「可以置中的表沒指定時預設置中」)。不寫 = 自動:沒有擋因 → 置中、有擋因 → 靠上,都不警告(自動被擋是設計好的退路);
 *     明寫 `'top'` → 靠上、不警告;明寫 `'middle'` → 沒有擋因置中、有擋因退回靠上並警告。
 *   - `middleAlignWarning`:明寫 `'middle'` 被擋時的警告字句。
 *
 * 三種擋因(回傳原因),依序判:
 *   - `'editable'`:有任一可編輯欄(`meta.editable` 為真值 —— 布林 true 或「依列判斷」的函式,函式不逐列呼叫:這一欄可能有可編輯的格就算),
 *     或試算表模式(試算表模式是為編輯而開的)。看的是 `meta.editable`,不是 `inlineEdit`(那只是視覺模式,能不能編輯不看它)。
 *   - `'wrap'`:有任一換行欄 = 欄定義寫了 `meta.wrap: true`。換不換行逐欄決定(2026-12-04 BL-168 (2)):沒標的文字欄 / 可開啟文字欄
 *     一律單行截斷(cell-registry.tsx StringCell),不再因為表格跟內容長就換行。這支保持零相依,量測閘才能在 Node 直接跑真的這支。
 *   - `'cellErrors'`:傳了 `cellErrors`(不論此刻有沒有錯誤:錯誤隨時會出現,出現時那一列往下長、置中的多行列裡錯誤訊息位置不可預期)。
 * 都不是 → `null`(可以置中)。
 *
 * 判定表與突變對照組:`scripts/data-table-invariants.mjs` I52。
 */
export type MiddleAlignBlock = 'editable' | 'wrap' | 'cellErrors'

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
    hasCellErrors: boolean
  },
): MiddleAlignBlock | null {
  if (opts.spreadsheetMode || columns.some((c) => !!c.meta?.editable)) return 'editable'
  if (columns.some((c) => c.meta?.wrap === true)) return 'wrap'
  if (opts.hasCellErrors) return 'cellErrors'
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
    : block === 'wrap'
      ? '有換行欄(meta.wrap)' // i18n-dev-only: 同上(只給寫程式的人看)
      : '傳了 cellErrors' // i18n-dev-only: 同上(只給寫程式的人看)
  return `[DataTable] verticalAlign="middle" 不適用:${why},照第一行規則靠上畫(data-table.spec.md「四、行高模式」)。` // i18n-dev-only: 開發時警告全文,只進 console.warn
}
