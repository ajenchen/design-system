// ════════════════════════════════════════════════════════════════════════════
// DataTable 欄拖曳的落點(純函式)
// ════════════════════════════════════════════════════════════════════════════
//
// 「這一刻放開,會換到哪一欄旁邊」只在這裡判一次:落點判定(data-table.tsx dndCollisionDetection)把答案當成 dnd-kit 的 over,
// 落點線、讀屏播報、放開寫回三者都讀那個 over —— 線出現 = 放開一定換,沒有線 = 放開不換。
// 規則(ds-canonical/references/drag-canonical.md「Collision canonical」下的「欄的落點」):拖過一欄的一半才換到它的另一邊。
// 起因:2026-05-12 Q1,user 抓:column 一拉起來就一定要換位置(轉述)—— dnd-kit 的 over 是指標底下那一欄,一碰到鄰欄就換;
// 對齊 MUI X 欄換位(https://mui.com/x/react-data-grid/column-ordering/)。

import type { ClientRect } from '@dnd-kit/core'

/** 往右拖 = 放在目標之後,往左拖 = 放在目標之前(被拖的那一欄都落在目標原本的位置) */
export function columnDropSide(order: readonly string[], sourceId: string, targetId: string): 'before' | 'after' {
  return order.indexOf(sourceId) < order.indexOf(targetId) ? 'after' : 'before'
}

/**
 * 放開會換到哪一欄旁邊;不會換 = null。
 * - `pointerX` = 指標停在 `overId` 那一欄的欄頭上時的位置:過了那一欄的一半 → 換到它旁邊;還沒過 → 換到前一個已經整欄拖過的那一欄旁邊
 *   (那一欄就是自己 = 還沒拖過任何一欄的一半 → 不換)。
 * - `pointerX` = null:鍵盤沒有指標,`overId` 是中心離拖影中心最近的那一欄;指標不在任何一個可放的欄頭上時,`overId` 是拖影碰到的那一欄。都是拖影的中心過了它的一半才換。
 */
export function resolveColumnDropTarget({ order, sourceId, overId, overRect, pointerX, ghostRect }: {
  /** 可以換位的欄,照畫面上由左到右的順序(左凍結 → 中間 → 右凍結);照欄序給的話,前一欄可能是別區的凍結欄 */
  order: readonly string[]
  sourceId: string
  overId: string
  overRect: Pick<ClientRect, 'left' | 'width'>
  pointerX: number | null
  ghostRect: Pick<ClientRect, 'left' | 'width'>
}): string | null {
  const from = order.indexOf(sourceId)
  const over = order.indexOf(overId)
  if (from === -1 || over === -1 || from === over) return null
  const step = from < over ? 1 : -1
  const at = pointerX ?? ghostRect.left + ghostRect.width / 2
  if ((at - (overRect.left + overRect.width / 2)) * step >= 0) return overId
  const passed = over - step
  return pointerX === null || passed === from ? null : order[passed]
}
