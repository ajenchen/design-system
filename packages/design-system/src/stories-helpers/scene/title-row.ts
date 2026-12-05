/**
 * 標題列的標題 —— 示範用的版面值(2026-12-04 BL-183)。
 *
 * SSOT:`patterns/action-bar/action-bar.spec.md` 七「搜尋框 / 標題」:標題是列裡會撐開的可壓縮項目(外層 `flex-1` + 明確下限、沒有上限,
 * 單行、截斷才顯示全文 = `TruncatedText`),操作群 `shrink-0`,標題 ↔ 操作群 = `--layout-space-loose`。
 * 值只在這裡定一次,DS 示範的標題列都消費它(ActionBar「溢出機制」的 TitleRow、Header Anatomy 的 chrome 標頭、AppShell 範例的頁面標頭)。
 * **不建 token**:同搜尋框下限(`stories-helpers/scene/data-toolbar.tsx`),只有範例用到 = `tokens/token-system.spec.md`「判斷流程」第 0 題不成立;
 * 產品端自己的標題列依規格表自訂。
 */

/** 標題下限:唯一一處(換值只改這一行)。160px —— user 2026-12-04 定(原話「標題可以照你建議」,建議值 160;出處 action-bar.spec.md 七「下限」列) */
export const TITLE_ROW_TITLE_MIN = 'min-w-40'

/**
 * 標題 ↔ 操作群 = loose:標題放在 `ChromeHeader`(欄距 `gap-2`)裡時,標題自己補 loose − gap-2 的行尾外距,
 * 標題在按鈕前一個 loose 就截斷。操作群內部鈕與鈕仍是 `gap-2`(action-bar.spec.md 第五節「水平間距」)。
 * 標題後面沒有操作時不要加(那時右邊是標頭自己的內距)。
 */
export const TITLE_ROW_TITLE_GAP = 'me-[calc(var(--layout-space-loose)_-_var(--spacing)_*_2)]'
