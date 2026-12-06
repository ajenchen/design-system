/**
 * pinned-fit — 左凍結欄放不下時逐欄解凍、夠寬恢復(純函式;2026-12-04 BL-005)。
 *
 * **Scope:Internal-only — DataTable 自用,非 public API**(同 `vertical-align.ts`:lib/ 資料夾 = internal helper,不進 root barrel)。
 * 呼叫端只有 data-table.tsx 一處(`effectivePinnedLeft` 上方的 layout effect);規則(門檻、量法、順序、只左側、恢復、出處)
 * → data-table.spec.md 三區域架構「Left / Right 區」那一段的「凍結欄 RWD」句,本檔不另寫第二份。
 *
 * 規則(user 2026-11-27「凍結欄 rwd 不就是之前從下游傳回來的待辦嗎？跟notion 一樣的設計啊？你是否遺漏了？」、
 * 2026-12-04「基本上就是跟notion一樣,反正至少要留有合適的可捲動區否則解凍」(節錄,全文在待辦 BL-005);
 * 門檻值 = 協調者 2026-12-04 用 user 的 Chrome 實測 Notion,user 同日「反正這個值你研究完成之後就照你建議」):
 *   可捲動區寬 = 表格框寬(左區 + 中間捲動區 + 右區,中間區含垂直捲軸)− 左凍結區寬 − 右區寬。
 *   < `UNFREEZE_MIN_SCROLL_AREA_PX` → 從最靠捲動區(最右邊)的左凍結欄開始逐欄解凍,直到 ≥ 門檻或左凍結欄全解;
 *   寬度回來同一個門檻恢復(沒有遲滯)。產品傳的 `pinnedLeftColumns` 不變,只影響這一刻畫成凍結還是一般欄。
 *   只動左凍結欄(Notion 只有左凍結;右區 —— `pinnedRightColumns` 與列操作 —— 不自動解凍,寬度算進佔用)。
 *   `keep` 為真的欄(選取欄 `__select__`,表格自己加的、不是產品設的凍結)永遠留著。
 */

/** 可捲動區至少要留的寬(px)。Notion 實測(2026-12-04,凍結寬 280 / 480 兩組都在「框寬 − 凍結寬 = 100」切換) */
export const UNFREEZE_MIN_SCROLL_AREA_PX = 100

/**
 * 這一刻真的凍結的左欄(依序、是 `pinned` 的前綴,`keep` 的欄一律在)。
 * `frameWidth` ≤ 0(還沒量到)→ 原樣回傳。沒有需要解凍時回傳**同一個陣列**(呼叫端 memo 身分穩定)。
 */
export function fitPinnedLeft(
  pinned: readonly string[],
  opts: { frameWidth: number; rightWidth: number; widthOf: (id: string) => number; keep?: (id: string) => boolean },
): readonly string[] {
  const { frameWidth, rightWidth, widthOf, keep } = opts
  if (!(frameWidth > 0) || pinned.length === 0) return pinned
  let kept = pinned.length
  let used = pinned.reduce((sum, id) => sum + widthOf(id), 0)
  while (kept > 0 && frameWidth - used - rightWidth < UNFREEZE_MIN_SCROLL_AREA_PX) {
    const id = pinned[kept - 1]
    if (keep?.(id)) break
    used -= widthOf(id)
    kept -= 1
  }
  return kept === pinned.length ? pinned : pinned.slice(0, kept)
}
