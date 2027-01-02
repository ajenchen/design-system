// ═══════════════════════════════════════════════════════════════════════════
// DataTable 樹狀搬移的純函式(2026-12-04,0.1.0-beta.160,BL-084 + BL-029)
// ═══════════════════════════════════════════════════════════════════════════
//
// 指標拖曳(data-table.tsx 列的落點)與點得到的替代路徑(列選單「上移 / 下移 / 移到…」)共用這一份:
// 位置怎麼判、哪些目標不合法(來源自己與它的子孫)、哪些是原位(不送出)、「移到…」對話框的「上層 + 第幾個」
// 換成寫回回呼收的 (目標列, 位置)。只做樹的結構判斷;產品規則(子任務只能在任務底下…)由 `canDropRow` 判。
// 規格:data-table.spec.md「Row drag」的「樹狀搬移」「點得到的替代路徑」兩條。

/** 搬到目標列的哪裡:之前 / 之後(同一層)/ 放進去(成為它的最後一個子列) */
export type DataTableRowMovePosition = 'before' | 'after' | 'inside'

/**
 * 列 ⋯ 選單裡的一個搬移項:上移 / 下移 / 移到…(「移到…」只有樹狀模式才有)。DataTable `rowMoveActions` 陣列的元素
 * (2026-12-06,BL-257 (e);同 TreeView `TreeMoveAction`,值 = 選單項的 `data-row-move-item`)。
 */
export type DataTableRowMoveAction = 'up' | 'down' | 'move-to'

/** 預設全放,順序 = 選單原本的順序(上移、下移、移到…) */
export const DEFAULT_ROW_MOVE_ACTIONS: readonly DataTableRowMoveAction[] = ['up', 'down', 'move-to']

/** 最上層的上層(表格沒有一列是它) */
export const ROW_TREE_ROOT = ''

/** 列的樹:每一列的上層(最上層 = `ROW_TREE_ROOT`)與每個上層底下的子列(照資料順序) */
export interface RowTree {
  parentOf: ReadonlyMap<string, string>
  childrenOf: ReadonlyMap<string, readonly string[]>
}

/** 由「依資料順序走過的列 id」與「每一列的上層」組出 `RowTree` */
export function buildRowTree(orderedIds: readonly string[], parentOf: ReadonlyMap<string, string>): RowTree {
  const childrenOf = new Map<string, string[]>()
  for (const id of orderedIds) {
    const parentId = parentOf.get(id)
    if (parentId === undefined) continue
    const list = childrenOf.get(parentId)
    if (list) list.push(id)
    else childrenOf.set(parentId, [id])
  }
  return { parentOf, childrenOf }
}

/** `candidateId` 是 `rootId` 自己或它的子孫(沿上層往上走;同 TreeView `isInSubtree`) */
export function isRowInSubtree(tree: RowTree, candidateId: string, rootId: string): boolean {
  const seen = new Set<string>()
  let current: string | undefined = candidateId
  while (current !== undefined && current !== ROW_TREE_ROOT && !seen.has(current)) {
    if (current === rootId) return true
    seen.add(current)
    current = tree.parentOf.get(current)
  }
  return false
}

/** 結構上放得了:兩列都在樹裡、目標不是來源自己或它的子孫(放進子孫底下 = 循環) */
export function isRowMoveStructurallyValid(tree: RowTree, sourceId: string, targetId: string): boolean {
  return tree.parentOf.has(sourceId) && tree.parentOf.has(targetId) && !isRowInSubtree(tree, targetId, sourceId)
}

/** 那個上層底下的列,不含來源自己 */
export const siblingsWithout = (tree: RowTree, parentId: string, sourceId: string | null): string[] => (tree.childrenOf.get(parentId) ?? []).filter((id) => id !== sourceId)

/** 搬完之後:上層,與在那個上層底下第幾個(0 起算;數的時候不含來源自己) */
export function rowMoveLanding(tree: RowTree, sourceId: string, targetId: string, position: DataTableRowMovePosition): { parentId: string; index: number } | null {
  if (position === 'inside') {
    if (!tree.parentOf.has(targetId)) return null
    return { parentId: targetId, index: siblingsWithout(tree, targetId, sourceId).length }
  }
  const parentId = tree.parentOf.get(targetId)
  if (parentId === undefined) return null
  const siblings = siblingsWithout(tree, parentId, sourceId)
  const at = siblings.indexOf(targetId)
  if (at < 0) return null
  return { parentId, index: position === 'before' ? at : at + 1 }
}

/** 原位:搬完的上層與位置都跟現在一樣(不送出;同 `isReorderNoop` 的「放回原位不算重排」) */
export function isRowMoveNoop(tree: RowTree, sourceId: string, targetId: string, position: DataTableRowMovePosition): boolean {
  const landing = rowMoveLanding(tree, sourceId, targetId, position)
  if (!landing) return true
  const parentId = tree.parentOf.get(sourceId)
  if (landing.parentId !== parentId) return false
  return landing.index === (tree.childrenOf.get(parentId) ?? []).indexOf(sourceId)
}

/**
 * 「移到…」對話框選的「上層 + 第幾個」→ (目標列, 位置):
 * 前面還有列 → 放在那一列之前;放最後 → 上層是一列就「放進去」(= 接在它的子列最後,指標拖曳放進去也是這個意思),
 * 上層是最上層就「最後一列之後」。`index` 0 起算、不含來源自己;超出範圍 = null。
 */
export function rowMoveSlot(tree: RowTree, sourceId: string, parentId: string, index: number): { targetId: string; position: DataTableRowMovePosition } | null {
  const siblings = siblingsWithout(tree, parentId, sourceId)
  if (!Number.isInteger(index) || index < 0 || index > siblings.length) return null
  if (index < siblings.length) return { targetId: siblings[index], position: 'before' }
  if (parentId !== ROW_TREE_ROOT) return tree.parentOf.has(parentId) ? { targetId: parentId, position: 'inside' } : null
  return siblings.length > 0 ? { targetId: siblings[siblings.length - 1], position: 'after' } : null
}

/** 上移 / 下移:同一層前一列之前 / 後一列之後;已經在最前 / 最後 = null */
export function rowSiblingStep(tree: RowTree, sourceId: string, direction: 'up' | 'down'): { targetId: string; position: 'before' | 'after' } | null {
  const parentId = tree.parentOf.get(sourceId)
  if (parentId === undefined) return null
  const siblings = tree.childrenOf.get(parentId) ?? []
  const at = siblings.indexOf(sourceId)
  if (at < 0) return null
  if (direction === 'up') return at > 0 ? { targetId: siblings[at - 1], position: 'before' } : null
  return at < siblings.length - 1 ? { targetId: siblings[at + 1], position: 'after' } : null
}

/**
 * 指標在目標列的哪一段 → 位置(`ratio` = (指標 y − 列頂) / 列高,0–1)。照 TreeView(tree-view.tsx `handleDragOver`):
 * 能放進去 → 上 25% 之前、中 50% 放進去、下 25% 之後;不能放進去 → 上半之前、下半之後。
 * 目標展開著、底下有看得到的子列:「之後」的落點線會畫在它和第一個子列之間、看起來像放進去 → 下段併進「放進去」;
 * 不能放進去時下半沒有落點(要放在它後面,指標移到它最後一個子列的下半或下一列的上半)【AI 推導 2026-12-04】。
 * 對照:Atlassian 官方樹狀範例 `tree-item.tsx`「// Don't allow 'reorder-after' on expanded items」
 * `'reorder-after': item.isOpen && item.children.length ? 'not-available' : 'available'`
 * (https://github.com/atlassian/pragmatic-drag-and-drop/blob/main/packages/documentation/examples/pieces/tree/tree-item.tsx )。
 */
export function rowDropZone(ratio: number, insideAllowed: boolean, expandedWithChildren: boolean): DataTableRowMovePosition | null {
  if (!Number.isFinite(ratio)) return null
  if (insideAllowed) {
    if (ratio < 0.25) return 'before'
    if (ratio > 0.75 && !expandedWithChildren) return 'after'
    return 'inside'
  }
  if (ratio < 0.5) return 'before'
  return expandedWithChildren ? null : 'after'
}

/**
 * 寫回結果晚到時只念最新一趟(2026-12-11 BL-296;data-table.spec.md「樹狀搬移」末段「產品自己的規則」(b)):
 * 寫回回呼回 Promise 時,結果出來那一刻表格可能已經卸載、或使用者已經開始下一趟(又拖起一列、又從選單搬了一次),
 * 這時念上一趟的「已移動 / 未變更順序」會蓋掉此刻該聽到的那一句。每開始一趟就換一個號,結果出來時還是最新那一號、表格也還在才念。
 */
export interface RowWriteTrips {
  /** 新的一趟開始(拖曳開始、選單搬移):之前還沒出來的結果一律不念。回這一趟的號 */
  begin: () => number
  /** 目前這一趟的號(拖曳放開時的寫回屬於拖曳開始那一趟) */
  current: () => number
  /** 這一號的結果現在還該不該念:是最新一趟、而且表格還掛著 */
  isCurrent: (trip: number) => boolean
  /** 表格掛上 / 卸載(StrictMode 會卸載再掛回,所以是旗標、不是只能關一次) */
  setMounted: (mounted: boolean) => void
}

export function createRowWriteTrips(): RowWriteTrips {
  let latest = 0
  let mounted = true
  return {
    begin: () => { latest += 1; return latest },
    current: () => latest,
    isCurrent: (trip) => mounted && trip === latest,
    setMounted: (value) => { mounted = value },
  }
}
