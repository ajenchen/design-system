import { attrValue } from '@/design-system/lib/attr-value'
/**
 * 格子裡可以再放一張表,列號、欄 id、格號都會跟外層撞。在表格裡找列、找格,只認「最近的那張表就是 `table`」的(BL-1323)。
 */
const TABLE = '[data-data-table-outer]'
const owns = (table: Element | null, el: Element) => el.closest(TABLE) === table

/** 往外找第一個屬於 `table` 的;從內層表出發會找到裝著它的那一個,從別張表出發 = null */
export function ownClosest(table: Element | null, from: Element | null | undefined, selector: string): HTMLElement | null {
  let el = from?.closest<HTMLElement>(selector) ?? null
  while (el && !owns(table, el)) el = el.parentElement?.closest<HTMLElement>(selector) ?? null
  return el
}
export const ownAll = (table: Element, selector: string): HTMLElement[] => [...table.querySelectorAll<HTMLElement>(selector)].filter((el) => owns(table, el))

/** 第一個就是自己的(絕大多數)就不必整張表找 */
export function ownCell(table: Element | null | undefined, cellId: string): HTMLElement | null {
  const selector = `[data-cell-id="${attrValue(cellId)}"]`
  const first = table?.querySelector<HTMLElement>(selector) ?? null
  return !table || !first || owns(table, first) ? first : ownAll(table, selector)[0] ?? null
}
/** 列容器底下屬於這張表的列:照結構(面板 > 每列的定位外層 > 列)往下數,不必逐列往外找(捲動時會跑) */
export const OWN_ROW = ':scope > [data-datatable-panel] > * > [data-row-index]'

/**
 * 指標滑進任何元素就叫 `over`;回傳的函式拆掉監聽。
 * 指標底下的元素被換掉(點格進編輯、刪列、篩選)後緊接著離開,瀏覽器不送滑出,只有新到的元素收到滑進。寫在檔案層級,document 只拿著呼叫端給的那一支。
 * 聽 `pointerover` 不聽 `mouseover`:它排在 `pointerenter` 前面。從左釘選欄跳到右釘選欄時,左邊要先清、右邊再標;反過來會把右邊剛標的清掉。
 */
export function watchPointerOver(over: (e: PointerEvent) => unknown): () => void {
  document.addEventListener('pointerover', over)
  return () => document.removeEventListener('pointerover', over)
}
