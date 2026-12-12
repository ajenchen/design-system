/**
 * row-divider — 列下分隔線的旗標 `data-row-divider`:全表唯一的寫法與讀法(2026-12-12,BL-447)。
 *
 * **Scope:Internal-only — DataTable 自用,非 public API**(lib/ 資料夾 = internal helper,不進 root barrel)。
 *
 * 一個旗標管兩件事(`../data-table.css`「格子的上下內距」段):
 *   - `[role="row"][data-row-divider]` 畫這一列的下分隔線;
 *   - `[data-row-divider]` 讓格子的上下內距各扣半條線寬(內容在看得到的區域置中,規則 = `../data-table.spec.md`「四、行高模式」)。
 * 畫了線就一定扣、扣了就一定有線 —— 不准另外在列上寫 `border-b`,也不准在別處寫這個屬性
 * (閘:`scripts/gates/static/audit-data-table-row-mode-ssot.mjs` 第三段)。
 *
 * 寫它的三處:真的列、快速捲動時的列殼(`../data-table.tsx`)、試算表浮層的編輯框宿主
 * (`../data-table-interaction-layer.tsx` ActiveEditorHost,值 = 它所在那一列有沒有 —— 編輯框的內距才跟格子同一個值,進編輯不位移)。
 */

/** 這一列有沒有下分隔線 → 要展開到元素上的屬性(沒有 = 不帶) */
export const rowDividerAttr = (show: boolean): { 'data-row-divider'?: '' } => (show ? { 'data-row-divider': '' } : {})

/** 這一格所在的那一列(最近的 role=row,不是外層表格的列)有沒有下分隔線 */
export const cellRowHasDivider = (cell: Element): boolean => cell.closest('[role="row"]')?.hasAttribute('data-row-divider') ?? false
