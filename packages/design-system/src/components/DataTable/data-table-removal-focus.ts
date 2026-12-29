/**
 * @internal — DataTable 內建的「焦點所在的列被移除後接力」(2026-11-29,待辦 BL-062)。不進 barrel(只有 data-table.tsx 消費)。
 *
 * 規則住 `ds-canonical/references/keyboard-model-canonical.md`「鍵盤移除接力」表格列那一列:下一列同一個控件 → 上一列同一個控件 → 表格本身,
 * 絕不落到 body。順序判斷不在這裡另寫:呼叫 `lib/collection-removal-focus.ts` 的 `removalRelayTarget`(公開做法 `focusAfterCollectionRemoval` 同一支)。
 * 本檔只回答表格特有的兩件事 ——「同一個控件」在別列是哪一顆、什麼時候算「被移除」。
 *
 * - **時機**:列的 DOM 被拆掉之前(data-table.tsx 列的 callback ref 收到 null 的那一刻;React 18 在拆節點前先解 ref),鄰列都還在、焦點還在列上 →
 *   在那一刻把每一列的落點記下來;commit 之後(microtask)列真的不在文件裡、這一列的資料也不在了(不是捲出虛擬範圍、換頁、篩掉),
 *   焦點掉到 body / 已卸載的節點 → 照順序接力。同 TreeView 列接力(`tree-view.tsx` TreeItem 的 layout-effect cleanup + microtask)。
 * - **同一個控件**:焦點所在的格(`data-column-id` 的欄,勾選框那一欄也算 / `data-row-actions` 操作格)、格裡第幾個可聚焦的東西;焦點就在格上(試算表模式)= 那一格。
 * - **焦點在這一列開出來的浮層裡**(rowActions 的 ⋯ 選單、從選單開的確認框;BL-064):以浮層關閉後焦點要回去的那一顆為準
 *   (`restingFocusOf`),落點交給浮層關閉那一步(`replaceRemovedOpener`)。**拆列的那一刻就登記,不等 microtask**:「移除」多半在同一次更新裡
 *   拿掉列、收起浮層,而浮層收起那一刻就還焦點(`useExitStartFocusReturn` 的 MutationObserver),它可能排在 microtask 前面 —— 晚登記就問不到落點,
 *   焦點先掉到 body;表格在對話框裡時,收起動畫期間只要對話框裡有節點被拿掉(例:內容變短、捲軸收掉),Radix 就把焦點停在對話框外框,
 *   之後沒有人再還(2026-12-24 前)。
 * - **產品已經自己呼叫公開做法的照樣能用、不重複搬**:在 onClick 裡呼叫 → 移除前焦點已搬到下一列,這一列卸載時焦點不在列上、不動;
 *   在 ⋯ 選單 / 確認框裡呼叫 → 產品登記的接力(帶退路 fallback)勝出,內建不登記、也不在 microtask 搬。
 * - **表格本身**:沒有下一列、上一列(清空、或批次移除了全部)→ 表格根(`role="table"` / `"grid"`);根沒有 tabindex(非鍵盤導覽模式)時
 *   只在這一下補 `tabindex="-1"`、離開時拿掉【AI 推導:react-aria「focus the whole collection」的容器本來就可聚焦,DS 唯讀表格的根不可聚焦】。
 *   按「全選」再從批次動作列移除全部:「全選」不在任何一列裡,但列清空後它停用、接不住焦點 → 同樣落在表格本身。
 *
 * 世界級同一條(都是表格內建、不要產品呼叫):AG Grid 36.3.0 `findPositionToFocus` / `restoreFocusedCell`
 * (https://unpkg.com/ag-grid-community@36.3.0/dist/package/main.esm.mjs)、MUI X DataGrid 9.18.0 `useGridFocus`
 * (https://unpkg.com/@mui/x-data-grid@9.18.0/hooks/features/focus/useGridFocus.mjs)、react-stately 3.51.0 `useGridState`
 * (https://unpkg.com/react-stately@3.51.0/dist/private/grid/useGridState.mjs)。
 */
import { focusableContainer, orderBeforeRemoval, removalRelayTarget, renewedRelayTarget } from '@/design-system/lib/collection-removal-focus'
import { isOutOfSight } from '@/design-system/lib/overlay-anchor-visibility'
import { canTakeFocus, claimedLanding, handFocusTo, hasProductRemovedOpenerReplacement, isFocusLost, noteDetachingFocus, relayRemovedFocus, replaceRemovedOpener, restingFocusOf, standInFor } from '@/design-system/lib/overlay-focus-return'
import { attrValue } from '@/design-system/lib/attr-value'
import { claimLanding } from '@/design-system/lib/landing-claims'

/** 格裡可聚焦的東西(與 data-table.tsx 的格內控件同一類;停用的照樣數,位置才不會因停用而錯開 —— 停用的落點由 removalRelayTarget 跳過) */
const CELL_FOCUSABLE = 'a[href], button, input, select, textarea, [role="checkbox"], [tabindex]'

/** 一列裡「同一個控件」:同一欄(或操作格)、格裡同一個位置;`index` < 0 = 那一格本身 */
function controlIn(row: Element, slotSelector: string, index: number): HTMLElement | null {
  const cell = row.querySelector<HTMLElement>(slotSelector)
  if (!cell) return null
  return index < 0 ? cell : (cell.querySelectorAll<HTMLElement>(CELL_FOCUSABLE)[index] ?? null)
}

/** 與 `row` 同一區(左釘選 / 中間 / 右釘選)的每一列:列直接放在面板裡,同一區的就是兄弟(面板裡還有骨架帶,不算) */
const sameRegionRows = (region: Element) => [...region.children].filter((el): el is HTMLElement => el.matches('[data-row-index]')).sort((a, b) => Number(a.dataset.rowIndex) - Number(b.dataset.rowIndex))

/** 焦點在從表頭「全選」進去的批次動作列 / 確認框裡 → 登記落點 = 表格本身;關閉那一步只在「全選」接不住焦點(列清空、它停用了)時才用到,還能用就還給它。 */
function relayFocusFromHeader(row: HTMLElement, root: HTMLElement, isRowGone: () => unknown): void {
  const resting = restingFocusOf(row.ownerDocument.activeElement, root)
  if (!resting?.layers.length || !resting.element.closest('[role="columnheader"]') || !isRowGone()) return
  replaceRemovedOpener([resting.element, ...resting.layers], () => focusableContainer(root), 'builtin')
}

/** 這個元素在哪一張表裡(格子裡可以再放一張表) */
const tableOf = (el: Element) => el.closest('[role="table"], [role="grid"], [role="treegrid"]')
/** 展開列裡的另一張表不算 */
const ownIn = (table: HTMLElement, selector: string) => [...table.querySelectorAll<HTMLElement>(selector)].filter((el) => tableOf(el) === table)

/** 格,或列尾操作那一格(它沒有欄) */
const SLOT = '[data-column-id], [data-row-actions]'
const slotSelectorOf = (cell: HTMLElement) => cell.hasAttribute('data-row-actions') ? '[data-row-actions]' : `[data-column-id="${attrValue(cell.dataset.columnId ?? '')}"]`

/**
 * 欄換到另一區之前呼叫(左凍結欄放不下自動解凍、放得下恢復、產品改凍結欄;BL-1337):各區是不同的面板,換區 = 那一欄整格重新掛上,握著焦點的那一顆
 * 跟著被拆、焦點掉到 body,但同一顆換完還在畫面上。這裡記下它是表頭還是哪一筆、哪一欄、格裡第幾顆;回傳的函式在換完之後把焦點接回同一顆
 * (焦點沒掉就不動)。焦點不在這張表上 → null。焦點在格子開出來的浮層裡(欄位選單):浮層跟著格子收掉,接回打開它的那一顆。
 * 開關分頁或拖曳時連根節點一起換掉(BL-1347),所以換完的根節點由呼叫端交進來。認那一筆資料、不認第幾列:開關分頁後同一筆的列號會變。
 * 分頁列在表格旁邊、一起重新掛上(BL-1358):接回同名的那一顆,那一頁不在了 → 目前頁。
 * 同一顆不在了 → 剛結束編輯的那一格登記過落點(data-table.tsx restoreCellSelection 的 `claimLanding`)就照它;沒登記、那一筆在別頁、分頁列或拖曳把手收掉 → 表格本身。
 * 那一欄藏起來、或拿掉了 → 同一列的下一欄,沒有才上一欄:表頭停在那一欄的第一個控件;格停在那一格本身,不停在格裡的按鈕(正在打字的人接著按 `Enter` 會按下去)。
 * 這一列沒有別的欄了 → 表格本身。`grid`(試算表模式)的格不是停靠點、鍵盤在表格本身上 → 格一律接到表格本身。
 *
 * `by` = 這一次為什麼會拆掉:`'region'` 如上。沒有換區的兩種只管此刻就在格子裡的焦點(分頁列、把手各有自己的接力;在從這一格打開的對話框裡 → 是對話框的事,不拉回底下的表格),格子還在原地,同一顆不在了 → 停在那一格,不退到表格本身;那一筆不在了 → 不管,由下方的列接力:
 * - `'cell'`:格子錯誤出現或消失,那一格多包一層、裡面整個重新掛上 → 接回同一顆(鉛筆、勾選框)。
 * - `'data'`:資料或欄換了,那一格變成不能改 → 鉛筆、勾選框收掉了,停在那一格;同一個位置換成別的鈕也不接,免得再按一下按到別的事。
 *   欄位定義每次都是新的 → 整格重新掛上:同一個位置、同名的就是它,接回去;字也換了 → 先停在那一格。
 * 從這一顆打開的浮層還開著、或這一下才要打開 → 關掉時還給那時候的那一顆(BL-1474;data-table.spec.md「編輯結束後焦點」)。
 */
export function holdFocusAcrossRegions(root: HTMLElement, barOf: () => HTMLElement | null, by: 'region' | 'cell' | 'data', grid: boolean): ((now: HTMLElement) => void) | null {
  const doc = root.ownerDocument
  const isLost = (now: HTMLElement) => isFocusLost(doc.activeElement, now)
  const toTable = (now: HTMLElement) => { if (isLost(now)) handFocusTo(focusableContainer(now), { preventScroll: true }) }
  const find = (table: HTMLElement, selector: string) => ownIn(table, selector)[0] as HTMLElement | undefined
  const stay = by !== 'region'
  const nameOf = (el: Element) => `${el.getAttribute('role')}|${el.getAttribute('aria-label') ?? el.textContent}`
  const resting = restingFocusOf(doc.activeElement, root)
  const anchor = resting?.element
  const bar = stay ? null : barOf()
  const held = bar && !anchor ? restingFocusOf(doc.activeElement, bar)?.element : null
  if (bar && held) {
    // 認名字不認第幾顆:剛掛上的分頁列還沒照寬度收,顆數可能不同
    const name = nameOf(held), preventScroll = isOutOfSight(bar)
    return (now) => {
      if (!isLost(now)) return
      const controls = Array.from(barOf()?.querySelectorAll<HTMLElement>(CELL_FOCUSABLE) ?? []).filter(canTakeFocus) // 同一刻換到最後一頁:「下一頁」停用了,接不住
      const to = controls.find((el) => nameOf(el) === name) ?? controls.find((el) => el.getAttribute('aria-current') === 'page')
      if (to) handFocusTo(to, { preventScroll })
      else toTable(now)
    }
  }
  // 在表格旁邊、會跟著收掉的:拖曳把手
  if (!stay && (anchor === root || (!anchor && doc.activeElement?.closest('[data-dt-overlay-host]')?.parentElement?.contains(root)))) return toTable
  const cell = anchor?.closest<HTMLElement>(SLOT)
  if (!anchor || !cell || tableOf(cell) !== root) return null
  const index = anchor === cell ? -1 : Array.from(cell.querySelectorAll<HTMLElement>(CELL_FOCUSABLE)).indexOf(anchor)
  if (anchor !== cell && index < 0) return null
  const rowIndex = cell.closest<HTMLElement>('[data-row-index]')?.dataset.rowIndex
  const preventScroll = isOutOfSight(cell) // 本來就捲在畫面外 → 接焦點不捲(同下方的列)
  const name = nameOf(anchor)
  // 編輯器已經收掉 → 格裡同一個位置是別的東西(連結、大頭貼),不接
  const kind = (el: Element) => el.tagName + el.getAttribute('role')
  // 這一列(表頭 / 那一筆)的每一格,照畫面順序;格認那一筆資料,不認第幾列
  const line = ownIn(root, rowIndex == null ? '[role="columnheader"]' : `[data-row-index="${rowIndex}"] :is(${SLOT})`), at = line.indexOf(cell)
  const stops = line.map((el) => rowIndex == null ? `[role="columnheader"]${slotSelectorOf(el)}` : `[data-cell-id="${attrValue(el.dataset.cellId ?? '')}"]`)
  // 現在的那一格,與格裡同一個位置的同一種控件;那一格不在了才找這一列的其他格(`still`)
  const lookup = (now: HTMLElement) => {
    const own = find(now, stops[at]), still = own ? [] : stops.map((selector) => find(now, selector))
    const row = (own ?? still.find(Boolean))?.closest<HTMLElement>('[data-row-index]')?.dataset.rowIndex
    const moved = own ?? find(now, `[data-row-index="${row}"] ${slotSelectorOf(cell)}`)
    const same = moved && (index < 0 ? focusableContainer(moved) : moved.querySelectorAll<HTMLElement>(CELL_FOCUSABLE)[index])
    return { still, row, moved, same: same && kind(same) === kind(anchor) ? same : null }
  }
  return (now) => {
    if (stay && doc.activeElement === cell) focusableContainer(cell) // 那一格剛剛不再是停靠點:瀏覽器下一刻就會把焦點拿掉
    const { still, row, moved, same } = lookup(now)
    if (stay && !(rowIndex == null ? moved : row)) return // 列拿掉由那一列的接力管;標題列看那一欄還在不在
    // 從這一顆打開的浮層關掉時,它已經不是原本那一個節點 → 還給現在同一格、同一個位置的那一顆(關的那一刻才找:中間可能又重掛過)
    if (moved && !anchor.isConnected) replaceRemovedOpener([anchor, ...resting.layers], () => { const { moved, same } = lookup(now); return same ?? claimedLanding(cell) ?? (moved ? focusableContainer(moved) : null) }, 'builtin')
    // 在從這一格打開的浮層裡 → 由浮層關閉那一步還。那一格跟著換區、藏起來時,浮層也跟著收掉了才由這裡接
    if (!isLost(now) || (stay ? resting.layers.length : resting.layers.some((layer) => layer.isConnected))) return
    if (same && (by !== 'data' || same === anchor || nameOf(same) === name)) return handFocusTo(same, { preventScroll })
    const near = moved || (grid && row) ? null : removalRelayTarget(still.map((el) => (row ? el : el && [el, ...el.querySelectorAll<HTMLElement>(CELL_FOCUSABLE)].find((stop) => stop.tabIndex >= 0)) ?? null), at, null)
    const to = near ? (row ? focusableContainer(near) : near) : claimedLanding(cell) ?? focusableContainer((stay && moved) || now)
    if (!moved) claimLanding(cell, () => to) // 從它開出來的名單晚一步才收,來問的時候也是同一個落點
    if (!anchor.isConnected) standInFor(to, anchor)
    handFocusTo(to, { preventScroll: preventScroll || !near })
  }
}

/** 表格裡接力要問的那幾件(TanStack 的 `table` 本來就有) */
interface FoldableRow { id: string; getParentRows: () => FoldableRow[]; getIsExpanded: () => boolean }
interface FoldableTable { getCoreRowModel: () => { rowsById: Record<string, FoldableRow | undefined> }; getRowModel: () => { rows: FoldableRow[] } }

/**
 * 列的 DOM 被拆掉之前呼叫(`row` = 這一區的那一列;左 / 中 / 右三區各一份,只有握著焦點的那一份會動)。
 * `id` 那一列的資料已不在表格裡 → 照移除的順序接。資料還在、但產品把上層收起來了 → 收起的那一列(好幾層一起收 = 最外面那一層)同一個控件,
 * 它沒有那一顆 → 它的展開鈕(同 TreeView 收合分支的落點);那一列沒畫出來 → 表格本身。
 */
export function relayFocusFromDetachingRow(row: HTMLElement, root: HTMLElement | null, table: FoldableTable, id: string): void {
  if (!root) return
  const region = row.parentElement!, order = orderBeforeRemoval(region, row, () => sameRegionRows(region))
  /** 這一列為什麼被拆:資料不在了 = `true`;上層收起來了 = 收起的那一列此刻的 `data-row-index`;都不是(捲出虛擬範圍、換頁、篩掉)= 空的。拆列當下與 commit 之後都答得對:表格在這次 render 就拿到新資料 */
  const isRowGone = () => {
    const record = table.getCoreRowModel().rowsById[id]
    const folded = record?.getParentRows().find((up) => !up.getIsExpanded()) // 最外面的在前
    return folded ? `${table.getRowModel().rows.findIndex((r) => r.id === folded.id)}` : !record // 比 id:有排序、篩選時套件會重建這一列;在別頁 = '-1'
  }
  const resting = restingFocusOf(row.ownerDocument.activeElement, row)
  if (!resting) return relayFocusFromHeader(row, root, isRowGone)
  const anchor = resting.element
  // 用欄認格、不用 data-cell-id:勾選框那一格只有 data-column-id(修前焦點在勾選框上的列被移除就不接力)
  const cell = anchor.closest<HTMLElement>(SLOT)
  if (!cell || !row.contains(cell)) return
  const slotSelector = slotSelectorOf(cell)
  const slotIndex = anchor === cell ? -1 : Array.from(cell.querySelectorAll<HTMLElement>(CELL_FOCUSABLE)).indexOf(anchor)
  if (anchor !== cell && slotIndex < 0) return
  // 同一區的列,照畫面順序(data-row-index);沒有控件的列照樣佔位、落點是 null
  const rows = order()
  const index = rows.indexOf(row)
  if (index < 0) return
  // 要還的那一刻才找:欄位定義換了,每一格都重新掛上,現在記的節點那時已經拆掉
  const spotOf = (r: HTMLElement) => (r === row ? anchor : controlIn(r, slotSelector, slotIndex))
  const target = () => removalRelayTarget(rows.map(spotOf), index, null) ?? renewedRelayTarget(sameRegionRows(region).map(spotOf), index) ?? root
  const landing = () => {
    const at = isRowGone()
    // 收起的那一列在左 / 中 / 右各有一段,展開鈕可能在另一區;格子裡的另一張表不算
    const folded = typeof at === 'string' ? ownIn(root, `[data-row-index="${at}"]`) : []
    const to = [...folded.map((el) => controlIn(el, slotSelector, slotIndex)), ...folded.map((el) => controlIn(el, 'button[aria-expanded]', -1))].find(canTakeFocus) ?? (typeof at === 'string' ? root : target()) // 那一列沒畫出來(在別頁、捲在很遠)→ 表格本身,不接別人那一列
    return to === root ? focusableContainer(root) : to
  }
  const doc = row.ownerDocument
  // 那一列本來就捲在畫面外(別人刪的、資料重抓後不見了)→ 接焦點不捲,使用者正在看別處
  const preventScroll = isOutOfSight(row)
  if (resting.layers.length === 0 && isRowGone()) noteDetachingFocus(anchor)

  if (resting.layers.length > 0 && isRowGone()) {
    // 浮層關閉那一步來問時才算落點;焦點已被別處接走 → 不搶。已經在表格本身(下面 microtask 剛接到:這是最後剩下的那一列)→ 就是表格本身,
    // 不回 null:回 null 會改找後面的下一站,那一站在表格裡面,焦點又被搬過去(同下方分頁列)
    const handOver = () => {
      const now = doc.activeElement
      return now === root || isFocusLost(now, root) || resting.layers.some((layer) => layer.contains(now)) ? landing() : null
    }
    replaceRemovedOpener([anchor, ...resting.layers], handOver, 'builtin')
  }

  queueMicrotask(() => {
    if (row.isConnected || !isRowGone()) return // 只是重畫 / 捲出虛擬範圍 / 換頁 / 篩掉:不是移除
    if (resting.layers.length > 0 && hasProductRemovedOpenerReplacement(anchor)) return // 產品在浮層裡自己呼叫了公開做法 → 以它為準
    // 掉了 = body / 已卸載 / 落在包著表格的浮層外殼上(Radix FocusScope 在對話框裡把焦點搬到容器;同 isFocusLost 的 H16 判準)。
    // 還在浮層裡(確認框還沒收完)→ 上面登記過了,由浮層關閉那一步還;已被別處接走 → 不搶
    relayRemovedFocus(resting, root, landing, { preventScroll })
  })
}

/**
 * 分頁列的 DOM 被拆掉之前呼叫(`bar` = 分頁列;篩到 0 筆、載入中還沒有資料時整條不畫;BL-1358):焦點在分頁列裡、或在它開出來的「N 筆/頁」清單裡 → 表格本身。
 * 分頁列沒有下一項、上一項,直接用退路。`rootOf` 用函式:拿掉 `pagination` 時表格根會換一個節點,要拿 commit 之後的那一個。
 * `barOf` = 此刻的分頁列:有新的一條 = 只是跟著整張表重新掛上,不是收掉 → 由上方 `holdFocusAcrossRegions` 接回同一顆,這裡不接。
 */
export function relayFocusFromDetachingBar(bar: HTMLElement, rootOf: () => HTMLElement | null, barOf: () => HTMLElement | null): void {
  const doc = bar.ownerDocument
  const resting = restingFocusOf(doc.activeElement, bar)
  if (!resting) return
  const preventScroll = isOutOfSight(bar)
  const landing = () => { const root = rootOf(); return !barOf() && root?.isConnected ? focusableContainer(root) : null }
  // 清單開著:它收起後晚一步才還焦點,觸發鈕不在了會自己往後找下一站(焦點已在表格本身也會搬走)→ 登記落點
  // 來問時掉了、或已經在表格本身 → 表格本身;被別處接走 → 不搶
  const handOver = () => { const root = rootOf(), now = doc.activeElement; return now === root || isFocusLost(now, root) ? landing() : null }
  if (resting.layers.length > 0) replaceRemovedOpener([resting.element, ...resting.layers], handOver, 'builtin')
  else noteDetachingFocus(resting.element)
  queueMicrotask(() => {
    const root = rootOf()
    if (root && !bar.isConnected) relayRemovedFocus(resting, root, landing, { preventScroll })
  })
}
