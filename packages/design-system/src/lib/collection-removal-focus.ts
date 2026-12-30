/**
 * 「清單裡的一項被移除後,焦點交給誰」的唯一實作(2026-10-01 由三份收成一支;2026-11-29 起公開,由 root 出口)。
 *
 * 規則住 `ds-canonical/references/keyboard-model-canonical.md`「鍵盤移除接力」,本檔只寫做法:
 * 焦點會跟著被移除的東西一起消失(焦點在被移除的那一項裡,或在清單容器裡別的東西上)→ 下一項的落點 → 上一項的落點 →
 * (整份清單換了編號、原本的一項都不剩)新清單同一個位置 → 退路 `fallback`
 * (Combobox:欄位內搜尋框或觸發區;FileUpload:上傳鈕 / 拖放區;AgentPanel 輸入盒:textarea;產品自組清單:清單上方的新增 / 搜尋欄位);
 * 焦點不在這些地方(浮層內搜尋框握著焦點、Safari 點按鈕不給焦點、焦點已被別處接走)→ **不搶**。焦點不可因 DOM unmount 掉到 `body`。
 * 順序判斷只有一支 `removalRelayTarget`:本檔的公開做法、浮層關閉時的延後接力(下段)、DataTable 內建(`components/DataTable/data-table-removal-focus.ts`)、TreeView 的列(`components/TreeView/tree-view.tsx`)、行事曆議程的列(`components/Calendar/calendar-detail-state.ts`)、分頁(`components/Tabs/tabs-disabled-fallback.ts`)、頁碼(`components/Pagination/pagination.tsx`)、選單的選項(`components/DropdownMenu/dropdown-menu-item-removal.ts`)都呼叫它。
 *
 * 落點 = 容器裡符合 `selector` 的元素,每一項一個。預設是每一項的移除鈕(`data-collection-remove` 記號):DS 的 Tag ×、PeoplePicker 頭像 ×、
 * FileUpload 檔案列 ×、AgentPanel 輸入盒附件 ×,以及產品自組清單的列尾 ×、DataTable `rowActions` 裡的 × 都掛這個記號。
 * 焦點停在「列」上的清單(側欄 SidebarMenu:一串一個 Tab 停靠點)把 `selector` 指到列。
 * **只算接得住焦點的落點**:有盒子(`getClientRects()`)、`visibility` 是 visible、不是 disabled —— DataTable 表頭量寬用的那一份隱形
 * rowActions(`visibility: hidden`,2026-11-27 起每一列一份)、`display: none` 的、停用的、已卸載的都跳過(2026-11-29 前只看盒子)。
 *
 * 「下一項」以**被移除的那一項**為基準(`removed`:那一項裡的任何元素 —— 點到的 ×,或整列),沒傳才用此刻握著焦點的那一個落點:
 * 焦點在列上(路線乙:列是停靠點、× 不在 Tab 路上)用鍵盤 / 滑鼠移除時,基準是被移除的那一列的 ×,不是焦點所在。
 * React commit 之後下一個 frame 再看一次:焦點掉到 body 或停在已卸載的節點上(剛聚焦的那顆被重掛 —— PeoplePicker 剩 1 項時頭像堆疊換成
 * 頭像 + 名字;清單用索引當 key 時後面每一列都換了元素)→ 照同一條順序在新的落點裡補上;焦點已被別處接走就不搶。
 *
 * **從這一項開出來的浮層裡移除**(2026-11-29,BL-064:列上的 ⋯ 選單「刪除」、確認對話框的「刪除」):焦點此刻在浮層裡,浮層關閉時要還焦點的
 * 那一顆(⋯ 觸發鈕)跟著這一項一起被移除 —— 修前浮層照常還給它、它已不在文件裡,焦點掉到 body。這時以「浮層關閉後焦點要回去的那一顆」
 * (`restingFocusOf`,沿著浮層的開啟者往回找到清單裡)當作焦點所在,在移除前把落點算好、交給浮層關閉那一步
 * (`lib/overlay-focus-return.ts` `replaceRemovedOpener`;DropdownMenu 的關閉與 Dialog / Sheet / Popover 的 `returnFocusToOpener` 都會問它),
 * 不在浮層還開著時搶焦點。`removed` 傳浮層裡按下的那一顆也可以(會追回開啟浮層的那一顆)。
 * 晚一點才拿掉(等伺服器回應):浮層先關、焦點回到那一項,等它真的離開畫面、焦點那時還在它裡面才接(`relayWhenRemoved`)。
 *
 * 誰用哪一支:DS 自己畫的 ×(Combobox / PeoplePicker 標籤、輸入盒附件 → `RemoveButtonRelay`;FileUpload 的列 → `relayDetachingItem`)等東西真的不見了才接,
 * 產品先問、按了取消就不動;產品自組清單在自己確定要拿掉的那一刻呼叫公開的 `focusAfterCollectionRemoval`。
 * TreeView 的列接力(`tree-view.tsx`)在列卸載的那一刻自己做(列是 DS 渲染的),順序與退路都用本檔的 `removalRelayTarget`、`focusableContainer`。
 * 2026-11-29 公開(下游工作區 11-27 回報 H15:產品端只好照規則自己寫一份 `removeFocus.ts`;H19:側欄沒有規定刪掉一列後焦點去哪):
 * 清空時的落點改必填(Combobox 原本的預設落點 `role="combobox"` 搬回 Combobox 自己的呼叫處)、加 `selector`、`removed` 可傳那一項裡的任何元素、
 * 落點加看 visibility / disabled、「焦點在任何一顆移除鈕上就動」收窄成「沒傳 `removed` 時」(傳了 `removed` 就只看它與容器)。
 * 那個參數 2026-11-29 公開前叫 `owner`(沿用 combobox / file-upload 規格的「owner / 擁有者」),公開時過命名三重 test 改叫 `fallback`:
 * 世界級沒有人用 owner 指「清空時的落點」(WAI-ARIA 的 owning element = 祖先或 aria-owns 指向者,意思不同);
 * focus-trap `fallbackFocus`、Headless UI `initialFocusFallback` 都用 fallback,DS 內 `overlay-focus-return.ts` 的 `fallback`(開啟者不在時的退路)同義。
 * 依據與對照表 → keyboard-model-canonical.md「鍵盤移除接力」「公開名的命名三重 test」。
 *
 * 世界級同一條:React Aria TagGroup 移除後焦點給下一個 / 上一個 Tag、都沒有則回欄位
 * (https://github.com/adobe/react-spectrum/blob/956ecbcb8803f0d0d5d5d973bb169d70c52aea02/packages/react-aria/src/tag/useTagGroup.ts#L143-L150);
 * rc-select 清空後聚焦容器(https://github.com/react-component/select/blob/59dd34ad6e216a3935fa2b5c50521cd3f0448567/src/BaseSelect/index.tsx#L711-L721)。
 */

import * as React from 'react'
import { useLayoutEffect } from '@/design-system/hooks/effects'
import { focusTargetOutside } from '@/design-system/lib/focus-after-trigger'
import { canTakeFocus, giveBack, handFocusTo, hasProductRemovedOpenerReplacement, isFocusLost, noteDetachingFocus, relayRemovedFocus, replaceRemovedOpener, restingFocusOf } from '@/design-system/lib/overlay-focus-return'

/** 每一項的移除鈕掛 `data-collection-remove`(Tag 的 ×、PeoplePicker 頭像的 ×、FileUpload 的 ×、產品清單列尾的 ×);本選擇器是 `selector` 的預設值。 */
export const COLLECTION_REMOVE_SELECTOR = '[data-collection-remove]'

/** 列尾放不下時移除鈕收在「⋯」裡(還在 DOM,只是 `hidden`;patterns/action-bar/_plain-actions.tsx)→ 那一顆「⋯」替它當落點 */
const standIn = (el: HTMLElement) => (el.hidden && el.parentElement?.querySelector<HTMLElement>(':scope > [data-row-actions-more]')) || el
const allTargets = (container: Element, selector: string) => Array.from(container.querySelectorAll<HTMLElement>(selector), standIn)
/** @internal 這一項的移除鈕(收在「⋯」裡時是「⋯」);沒有就是 null */
export const removeButtonOf = (item: Element): HTMLElement | null => allTargets(item, COLLECTION_REMOVE_SELECTOR)[0] ?? null

/**
 * @internal 唯一的接力順序(不進 root 出口;公開做法、浮層關閉時的延後接力、DataTable 內建、TreeView 的列共用):
 * `all` = 每一項的落點(原順序,被移除的那一項也在裡面;某一項沒有落點就是 null),`index` = 被移除的那一項;
 * 下一項 → 上一項 → (給了 `renewed` = 新清單每一項的落點)原本的一項都不在了 → 新清單的同一個位置 → `fallback`(寫成函式 = 輪到它才算)。
 * 順序與退路只寫在這裡,呼叫端不自己再接一段 `??`:各寫一份時,少接一份沒有人會發現。**呼叫當下**才看誰接得住焦點 —— 在移除之後呼叫時,已卸載的落點沒有盒子、自動跳過(批次移除:後面幾項也一起走了)。
 */
export function removalRelayTarget(all: readonly (HTMLElement | null)[], index: number, fallback: HTMLElement | null | (() => HTMLElement | null), renewed?: () => readonly (HTMLElement | null)[]): HTMLElement | null {
  const next = index >= 0 ? all.slice(index + 1).find(canTakeFocus) : undefined
  const prev = index >= 0 ? all.slice(0, index).reverse().find(canTakeFocus) : undefined
  const target = next ?? prev ?? (renewed ? renewedRelayTarget(renewed(), index) : null) ?? fallback
  return typeof target === 'function' ? target() : target
}

/**
 * 原本的每一項都不在了(產品把整份清單重新給一次,每一項換了編號)→ 新的清單裡排在同一個位置的那一項,沒有就前一項。
 * `now` = 新清單每一項的落點,`at` = 握著焦點的那一項原本排第幾。規則見 keyboard-model-canonical.md「鍵盤移除接力」第 4 條。
 */
const renewedRelayTarget = (now: readonly (HTMLElement | null)[], at: number): HTMLElement | null =>
  at < 0 ? null : removalRelayTarget([...now.slice(0, at), null, ...now.slice(at)], at, null)

const orders = new WeakMap<Element, readonly HTMLElement[]>()
/**
 * @internal 這次更新開始拆之前,`host` 裡的每一項照什麼順序排。React 一項一項拆:輪到握著焦點的那一項時,前面的已經不在文件裡,那時才數會排錯位置。
 * **每一項**要拆掉的那一刻都要呼叫(不管焦點在不在它裡面),第一個呼叫的替大家記下來;這次更新做完就丟掉。
 */
export function orderBeforeRemoval(host: Element, item: HTMLElement, read: () => readonly HTMLElement[]): () => readonly HTMLElement[] {
  if (!orders.has(host)) {
    orders.set(host, read())
    queueMicrotask(() => orders.delete(host))
  }
  const order = orders.get(host)!
  return () => (order.includes(item) ? order : read()) // 同一刻接連更新兩次、第二次才有的那一項 → 現在數
}

/**
 * @internal 清單清空、焦點落在清單容器本身時用(DataTable 的表格根、TreeView 的樹):容器平常不可聚焦,只在這一下補 `tabindex="-1"`、焦點離開時拿掉;
 * 本來就有 tabindex 的不動。
 */
export function focusableContainer(container: HTMLElement): HTMLElement {
  if (!container.hasAttribute('tabindex')) {
    container.tabIndex = -1
    container.addEventListener('blur', () => container.removeAttribute('tabindex'), { once: true })
  }
  return container
}

/**
 * @internal 不是自己按的、從外面被拿掉(別人刪了它):那一項**正要拆掉、節點還在**的那一刻呼叫(layout effect 的 cleanup,位置還算得出來),拆完才搬焦點。
 * 焦點在它裡面、或在從它打開的浮層裡才動,預設不捲動(拿掉它的不是使用者);`read` = 此刻的每一項,`spotOf` = 一項的落點(預設那一項本身),
 * `host` = 收回焦點的那個元件,拆完還在畫面上的那一塊。
 */
export function relayDetachingItem(item: HTMLElement, read: () => readonly HTMLElement[], host: HTMLElement, fallback: () => HTMLElement | null, options: FocusOptions = { preventScroll: true }, spotOf: (item: HTMLElement) => HTMLElement | null = (el) => el): void {
  const order = orderBeforeRemoval(host, item, read)
  const held = restingFocusOf(item.ownerDocument.activeElement, item)
  if (!held) return
  const { element, layers } = held
  const all = order(), at = all.indexOf(item)
  const landing = () => removalRelayTarget(all.map(spotOf), at, fallback, () => read().map(spotOf))
  if (layers.length === 0) noteDetachingFocus(element)
  else replaceRemovedOpener([element, ...layers], () => {
    const now = host.ownerDocument.activeElement
    return isFocusLost(now, host) || layers.some((layer) => layer.contains(now)) ? landing() : null
  }, 'builtin')
  queueMicrotask(() => {
    if (item.isConnected || !host.isConnected || (layers.length > 0 && hasProductRemovedOpenerReplacement(element))) return
    relayRemovedFocus(held, host, landing, options)
  })
}

/**
 * @internal 收起就拆掉內容的一塊(手風琴的一段、思考塊)裡最外層的那個 div:放在 Radix 的 Content 裡面。內容拆掉時焦點還在裡面、或在從它打開的浮層裡 → 標題鈕;
 * 標題同時變成停用 → 它的下一站。整塊一起拿掉、產品自己搬走焦點 → 不動。
 */
// 回傳型別寫明:讓它自己推,型別檔會把整份 HTML 屬性攤開,React 19 型別的版本含 18 沒有的名字,裝 18 型別的使用端就紅
export function FoldedBody(props: React.HTMLAttributes<HTMLDivElement>): React.ReactElement {
  const ref = React.useRef<HTMLDivElement>(null)
  useLayoutEffect(() => () => {
    const body = ref.current, content = body?.parentElement, host = content?.parentElement
    // 手風琴的內容指得到自己的標題;思考塊沒有指,標題是那一塊的第一顆按鈕
    const trigger = host && (document.getElementById(content.getAttribute('aria-labelledby') ?? '') ?? host.querySelector('button'))
    if (!body || !trigger) return
    relayDetachingItem(body, () => [], host, () => (canTakeFocus(trigger) ? trigger : focusTargetOutside(trigger)), {}) // 標題可能在畫面外(收起很長的一段)→ 要捲進來,看得到焦點在哪
  }, [])
  return React.createElement('div', { ...props, ref })
}

/**
 * @internal 按了「+N」卡(`card`)裡的 ×、通知產品之前呼叫(`OverflowTagList`):替那顆 × 登記接力落點。
 * 產品先問再刪時,確認框一開卡片就收掉,那顆 × 當場不在了,看它還在不在認不出東西有沒有被移除 → 改看同一項在那一列裡收著的那一格(`cell`,一直在):
 * 關閉確認框來問時,它不見了 → 退路(卡片裡的 × 不在那一列的接力序上);還收著(按了取消)→ 不答,照原來位置回「+N」;
 * 問的時候它放回那一列了(別的被拿掉,「+N」可能跟著不見)→ 它自己的 ×。
 */
export function noteFoldedRemoval(card: HTMLElement | null, cell: Element | undefined, fallback: () => HTMLElement | null): void {
  const pressed = document.activeElement
  if (cell && pressed && card?.contains(pressed)) replaceRemovedOpener([pressed], () => (!cell.isConnected ? removalRelayTarget([], -1, fallback) : cell.matches('[hidden]') ? null : removeButtonOf(cell)), 'builtin')
}

/** @internal Tag 列(`OverflowTagList`)上的記號:焦點要交出去,由那一列量完寬再交。空字串 = 交給「+N」;數字 = 「+N」不見了,交給放回來的第一顆(從 0 數) */
export const FOLDED_FOCUS_ATTR = 'data-overflow-folded-focus'
/** @internal 收著的那一格現在的落點:放回來了 → 它的 × 或頭像;還收著 → 「+N」(還沒畫好就是 null) */
export const unfoldedStop = (cell: Element | null | undefined): HTMLElement | null =>
  (cell?.matches('[hidden]') ? cell.parentElement?.lastElementChild : cell)?.querySelector<HTMLElement>('[tabindex="0"]:not([data-tag-root]), button') ?? null

/**
 * @internal 一列移除鈕(Combobox / PeoplePicker 的標籤、AgentPanel 輸入盒的附件):× 在這次更新裡不見了,而焦點停在它上面、或在從它打開的確認框裡
 *(自己按 × 刪、從外面拿掉那一項、只剩一人時頭像換成姓名、那一項變成不能移除)→ 下一顆 × → 上一顆 → 退路;「+N」卡(`card` = 它的 id)裡的 × 直接到退路;
 * 停在「+N」本身、收著的都拿掉了它才跟著不見,也到退路;還有收著的沒拿掉(別的拿掉了、放得下了)→ 做記號,由那一列量完寬再交。放在那一列旁邊,什麼都不畫。
 * 只看 × 還在不在,不在按下時先搬:產品先問再刪、按了取消,或不讓刪,焦點都還在原本那顆 ×(2026-12-28 前先搬到下一顆,再按一次 Enter 會刪到別的)。
 * 用 class:`getSnapshotBeforeUpdate` 在動畫面之前跑,那時 × 還在、位置算得出來;effect 的 cleanup 太晚(最後一個附件拿掉時整列已經先拆了)。
 */
export class RemoveButtonRelay extends React.Component<{ row: () => HTMLElement | null | undefined; card: string; fallback: () => HTMLElement | null }> {
  getSnapshotBeforeUpdate() {
    const row = this.props.row(), card = document.getElementById(this.props.card)
    const held = row && restingFocusOf(document.activeElement, { contains: (el) => row.contains(el) || !!card?.contains(el) })
    if (!held?.element.matches(`${COLLECTION_REMOVE_SELECTOR}, [data-overflow-indicator]`)) return null
    const all = allTargets(row!, COLLECTION_REMOVE_SELECTOR), at = all.indexOf(held.element)
    const folded = at < 0 && row!.contains(held.element) ? Array.from(row!.querySelectorAll('[data-overflow-list] > [hidden]')) : []
    const landing = () => {
      if (held.element.isConnected) return null
      const back = folded.find((cell) => cell.isConnected), list = back?.parentElement
      if (back && list) {
        const stop = unfoldedStop(back)
        if (!stop) list.setAttribute(FOLDED_FOCUS_ATTR, `${Array.from(list.children).indexOf(back)}`)
        return stop
      }
      return removalRelayTarget(all, at, this.props.fallback, () => allTargets(row!, COLLECTION_REMOVE_SELECTOR))
    }
    if (held.layers.length) replaceRemovedOpener([held.element, ...held.layers], landing, 'builtin')
    return landing
  }
  componentDidUpdate(_props: unknown, _state: unknown, landing: (() => HTMLElement | null) | null) {
    const to = landing?.()
    if (to && isFocusLost(document.activeElement, to)) handFocusTo(to, { preventScroll: true })
  }
  render() { return null }
}

/**
 * 被移除那一項裡的元素 → 那一項的落點:自己(或祖先)就是落點 → 它;否則由它往上找,第一個包住落點的祖先若剛好只包住一個 → 那一個
 * (例:側欄的列與列上的動作鈕是兄弟,傳動作鈕也找得到同一列的列鈕)。包住兩個以上 = 已走出這一項 → 找不到。
 */
function targetOfItem(removed: HTMLElement, container: Element, selector: string, all: readonly HTMLElement[]): HTMLElement | null {
  const self = removed.closest<HTMLElement>(selector)
  if (self && all.includes(self)) return self
  for (let el: Element | null = removed; el && el !== container; el = el.parentElement) {
    const inside = all.filter((target) => el!.contains(target))
    if (inside.length === 1) return inside[0]
    if (inside.length > 1) return null
  }
  return null
}

export interface CollectionRemovalFocusOptions {
  /**
   * 下一項、上一項都沒有(清單清空)時的落點:清單上方的新增 / 搜尋欄位、上傳鈕、輸入盒…。
   * 必填 —— 沒有它,清單清空時焦點只能掉到 `body`;此刻真的不在畫面上時傳 `null`(那一下就不動焦點)。
   */
  fallback: HTMLElement | null
  /**
   * 被移除那一項裡的元素(點到的 ×,或整列),是「下一項 / 上一項」的基準;沒傳 = 此刻握著焦點的那一個落點。
   * 從這一項開出來的浮層裡移除(⋯ 選單項、確認框的按鈕)時傳浮層裡按下的那一顆也可以:會追回開啟浮層、住在這一項裡的那一顆。
   */
  removed?: HTMLElement | null
  /** 每一項的接力落點(CSS 選擇器,每一項一個);預設 `COLLECTION_REMOVE_SELECTOR`(每一項的移除鈕)。列本身是停靠點的清單(側欄)指到列。 */
  selector?: string
}

/** 還在等它離開畫面的那一項 → 等它的那一個;刪除失敗、之後再刪同一項 → 只留最後一次的(落點照那時的清單算) */
const waiting = new WeakMap<HTMLElement, MutationObserver>()

/** 晚一點才拿掉的那一項:它離開畫面的那一刻焦點在它裡面 → 接到落點;使用者已經走開(到別處、或點了空白)→ 不搶 */
function relayWhenRemoved(item: HTMLElement, landing: () => HTMLElement | null): void {
  waiting.get(item)?.disconnect()
  let held = false
  // 握著焦點被拿掉時也會收到 focusout:等這一步做完,那一項已經不在畫面上 → 不算走開
  const track = () => queueMicrotask(() => { if (item.isConnected) held = item.contains(document.activeElement) })
  item.addEventListener('focusin', track)
  item.addEventListener('focusout', track)
  const observer = new MutationObserver(() => {
    if (item.isConnected) return
    observer.disconnect()
    const to = held && landing()
    if (to && isFocusLost(document.activeElement, to)) giveBack(to)
  })
  observer.observe(item.ownerDocument, { childList: true, subtree: true })
  waiting.set(item, observer)
}

/**
 * 在呼叫 `onRemove` / 更新 state **之前**呼叫(那時被移除的那一項還在 DOM,位置算得出來);`container` = 包住所有項的清單容器。
 * 回傳是否動了焦點(焦點不在被移除的那一項、也不在容器裡 → `false`,不搶);焦點在這一項開出來的浮層裡時,回傳 `true` = 已交給浮層關閉那一步。
 *
 * ```tsx
 * <Button variant="text" size="xs" iconOnly startIcon={X} aria-label={`移除 ${m.name}`} data-collection-remove
 *   onClick={(e) => { focusAfterCollectionRemoval(listRef.current, { removed: e.currentTarget, fallback: addInputRef.current }); onRemove(m.id) }} />
 * ```
 */
export function focusAfterCollectionRemoval(
  container: HTMLElement | null,
  { fallback: emptyTarget, removed, selector = COLLECTION_REMOVE_SELECTOR }: CollectionRemovalFocusOptions,
): boolean {
  if (!container) return false
  const focused = document.activeElement
  if (!focused || focused === document.body) return false
  // 焦點在這一項開出來的浮層裡(BL-064)→ 以浮層關閉後焦點要回去的那一顆為準;那一顆不在被移除的這一項裡(例:Combobox「+N」卡的觸發點)→ 照舊看焦點本身
  const resting = restingFocusOf(focused, container)
  const item = removed ? standIn(restingFocusOf(removed, container)?.element ?? removed) : null
  const viaLayer = !!resting && resting.layers.length > 0 && (item ? item.contains(resting.element) : !!resting.element.closest(selector))
  const active = viaLayer && resting ? resting.element : focused
  // 焦點會跟著消失才動:在容器裡;或在被移除的那一項上 —— 傳了 removed 就看它,沒傳就看焦點是不是某一個落點(含 portal 裡的 +N 卡那幾顆)
  const onRemoved = item ? item.contains(active) : !!active.closest(selector)
  if (!container.contains(active) && !onRemoved) return false

  const all = allTargets(container, selector)
  const basis = (item ? targetOfItem(item, container, selector, all) : null) ?? active.closest<HTMLElement>(selector)
  const index = basis ? all.indexOf(basis) : -1
  // 清單清空:傳進來的退路;傳 null → 清單容器本身,但只在它接得住焦點時(有 tabindex:DataTable 可鍵盤導覽的根、role="grid" / "listbox" 這類)
  // —— react-aria useSelectableCollection「If the focused key becomes null (e.g. the last item is deleted), focus the whole collection.」
  const fallback = emptyTarget ?? (container.hasAttribute('tabindex') ? container : null)
  // commit 之後落點若被重掛:在「拿掉被移除那一項之後」的落點裡,它排第幾個 —— 照這個位置在新的落點裡補
  const planned = removalRelayTarget(all, index, fallback)
  const rescueIndex = !planned || planned === fallback ? -1 : all.filter((el) => el !== basis && canTakeFocus(el)).indexOf(planned)
  const rescue = () => (rescueIndex >= 0 ? allTargets(container, selector).filter(canTakeFocus)[rescueIndex] : undefined) ?? fallback

  if (viaLayer && resting) {
    // 浮層還開著:現在搬焦點會被浮層的焦點鎖拉回去、浮層關閉時又被它還給已移除的那一顆 —— 交給浮層關閉那一步,那時(項已移除)才算落點
    const landing = () => {
      const target = removalRelayTarget(all, index, fallback)
      return target && target !== fallback ? target : rescue()
    }
    replaceRemovedOpener([resting.element, ...resting.layers], landing)
    relayWhenRemoved(item ?? resting.element, landing)
    return true
  }

  const target = planned
  if (!target) return false
  handFocusTo(target)

  window.requestAnimationFrame(() => {
    const now = document.activeElement
    // 焦點還在某個活著的元素上(剛聚焦的那顆、或已被別處接走)→ 不搶;只有掉到 body / 落在已卸載的節點上才補
    if (now && now !== document.body && now.isConnected) return
    const to = rescue()
    if (to) handFocusTo(to)
  })
  return true
}
