import * as React from 'react'
import { useLayoutEffect } from '@/design-system/hooks/effects'
import { flushSync } from 'react-dom'
import { FIT_EPSILON_PX, layoutBorderBox, layoutContentBlockSize, layoutContentInlineSize, layoutOuterBlockSize, layoutOuterInlineSize } from '@/design-system/lib/layout-box'
import { compositeTabStopOf } from '@/design-system/lib/roving-list-keyboard'
import { dsDevWarn } from '@/design-system/lib/dev-warnings'
import { onFontsLoaded } from '@/design-system/lib/font-load'
import { ownSizes, sharedSizes, type Run, type Sizes } from '@/design-system/lib/in-step'
import { overflowJudge } from '@/design-system/lib/overflow-judge'
import { watchChildSizes, watchSpacing } from '@/design-system/lib/watch-child-sizes'

/**
 * 水平溢出追蹤 hooks — 給 Tabs / ChipGroup 等「一排水平 items 塞不下父容器」的元件共用。
 *
 * ── 設計原則 ──
 *   Scroll 模式與 Menu 模式是兩種處理策略：
 *
 *   1. **Scroll 模式**（Material / Polaris / Primer / iOS 作法）
 *      items 用原生 overflow-x-auto 水平滾動，邊緣 fade mask 指示還有內容。
 *      使用 `useScrollEdges()`：回傳 atStart / atEnd / canScroll，讓消費端
 *      決定 mask-image / scroll arrow 的顯示。
 *
 *   2. **Menu 模式**（Ant Design / Atlassian「動態 collapse-overflow」作法）
 *      塞不下的 items 收進 DropdownMenu。兩種用法、兩支 hook:
 *      - **捲動容器**:`useOverflowIndices()` —— 容器可以捲動(overflow-x-auto),回傳「此刻捲動位置看不到的」items;
 *      - **收合**:`useOverflowCollapse()`(2026-11-27,workspace H31)—— 容器不捲動,量容器寬與每一項的寬,
 *        依呼叫端給的優先順序把放不下的收進觸發鈕(工具列的末端溢出 / 群組溢出,`patterns/action-bar/action-bar.spec.md`
 *        第六、七節);**全部放得下時不扣觸發鈕寬、不出觸發鈕**,只有真的放不下才替它留位。
 *
 *      ⚠️ **`useOverflowIndices` 目前 0 consumer（reserved primitive）**：DS 內現有 menu 模式實作（Tabs / Chip）走的是
 *      「**show-all navigator**」派 — dropdown 永遠列**全部** items（不需動態 overflow 計算），**刻意不用**
 *      `useOverflowIndices`（見 tabs.tsx `MenuTabsList` / chip.tsx `MenuChipGroup` 註解）；選中項置中由
 *      horizontal-overflow 的 `useRevealSelected` 負責（2026-11-11 前各自用 local registerItem + scrollIntoView）。
 *      本 hook 保留給未來真正需要「collapse-overflow：只把塞不下的收進選單」的 consumer。
 *      **roving tabindex / a11y 語意由 consumer 的渲染方式決定**（hook 只回傳 indices，不操作
 *      DOM / tabindex），非 hook 本身保證。
 *
 * ── 為什麼分兩個 hook，不合一 ──
 *   Scroll 要的是停在哪一端，Menu 要的是哪幾項看不到，回傳的資料形狀不同，合一會讓 API 有一半是 noise。
 *   什麼時候重算、放不放得下的判定相同，共用一段（`useOverflowWatch`）。
 *   收合(`useOverflowCollapse`)與捲動容器(`useOverflowIndices`)也分開,理由相同:收合不看捲動位置、要優先順序與
 *   觸發鈕 / 分隔線的註冊,捲動容器都不需要。
 */

// ─────────────────────────────────────────────────────────────────────────────
// useScrollEdges — 給 scroll 模式
// ─────────────────────────────────────────────────────────────────────────────

// code-quality-allow: dead-export — hook return type — API surface for consumers who want to annotate
export interface UseScrollEdgesResult<T extends HTMLElement> {
  /** 綁在 scroll container 上的 ref */
  scrollRef: React.RefObject<T>
  /** scroll 位置在最左側（無法再往左）*/
  atStart: boolean
  /** scroll 位置在最右側（無法再往右）*/
  atEnd: boolean
  /** 內容總寬度超過可視寬度，有滾動空間 */
  canScroll: boolean
}

/**
 * 追蹤 scroll container 的滾動位置，用來決定左右 fade mask 是否顯示。
 *
 * `canScroll` 照「放得下的樣子」判,
 * 放不下才出現的鈕不會讓它變來變去(BL-1335)。
 *
 * 典型用法：
 * ```tsx
 * const { scrollRef, atStart, atEnd, canScroll } = useScrollEdges<HTMLDivElement>()
 * const maskImage = canScroll
 *   ? `linear-gradient(to right,
 *       ${atStart ? 'black' : 'transparent'} 0,
 *       black 16px,
 *       black calc(100% - 16px),
 *       ${atEnd ? 'black' : 'transparent'} 100%)`
 *   : undefined
 * return <div ref={scrollRef} className="overflow-x-auto" style={{ maskImage, WebkitMaskImage: maskImage }}>
 *   {items}
 * </div>
 * ```
 */
export function useScrollEdges<T extends HTMLElement = HTMLElement>(): UseScrollEdgesResult<T> {
  return useScrollEdgesBy<T>(overflowJudge, sharedSizes)
}

/** 直接量,不管放不下才出現的東西佔不佔寬 */
const measuredAsDrawn: typeof overflowJudge = (el) => ({ *overflows() { return el.scrollWidth > el.clientWidth + 1 }, drawn() {}, stop() {} })
/** @internal 放不下時旁邊不會多出或少掉東西的(箭頭疊在內容上:FileViewer 縮圖列)用這支,不必帶著 `overflowJudge` */
export function useOverlaidScrollEdges<T extends HTMLElement = HTMLElement>(): UseScrollEdgesResult<T> {
  return useScrollEdgesBy<T>(measuredAsDrawn, ownSizes)
}

function useScrollEdgesBy<T extends HTMLElement>(judgeOf: typeof overflowJudge, sizesOf: typeof ownSizes): UseScrollEdgesResult<T> {
  const scrollRef = React.useRef<T | null>(null)
  const [state, setState] = React.useState({ atStart: true, atEnd: true, canScroll: false })
  const edges = React.useCallback((el: T, canScroll: boolean) => {
    const atStart = el.scrollLeft <= 0
    const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 1
    setState((prev) =>
      prev.atStart === atStart && prev.atEnd === atEnd && prev.canScroll === canScroll
        ? prev
        : { atStart, atEnd, canScroll }
    )
  }, [])
  useOverflowWatch(scrollRef, state.canScroll, edges, judgeOf, sizesOf)
  React.useEffect(() => {
    const el = scrollRef.current
    // 標記捲動容器(2026-09-29,待辦總帳 OE26):OverflowScrollArrow 卸載時若焦點在它身上、另一側箭頭也不在,
    // 就把焦點交給這個容器 —— 靠這個屬性找到它,消費者不用多傳 ref。
    el?.setAttribute('data-overflow-scroller', '')
    return () => el?.removeAttribute('data-overflow-scroller')
  }, [])

  // 公開型別維持原樣(React 18 型別的 RefObject<T> 本來就是 T | null);React 19 型別的 useRef 多帶 | null,只在這裡與兩處回傳收回
  return { scrollRef: scrollRef as React.RefObject<T>, ...state }
}

/**
 * 捲動容器的大小、內容、捲動位置變了就叫 `draw(容器, 放不放得下, 接著看)`。
 * `shown` = 畫面上現在是不是「放不下」的樣子(箭頭、「…」在不在);`tail` = 尾端留白有多少不算內容(`lib/overflow-judge.ts`)。
 */
function useOverflowWatch<T extends HTMLElement>(
  ref: React.RefObject<T | null>, shown: boolean, draw: (el: T, overflows: boolean, sizes: Sizes) => void,
  judgeOf: typeof overflowJudge, sizesOf: typeof ownSizes, tail?: (el: T) => number,
): void {
  const judge = React.useRef<ReturnType<typeof overflowJudge> | null>(null)
  const recheck = React.useRef(() => {})
  useLayoutEffect(() => {
    judge.current?.drawn(shown)
    if (!shown) recheck.current() // 剛換回「放得下」的樣子:畫出來之前再量一次,放不下就當場換回去
  }, [shown])

  React.useEffect(() => {
    const el = ref.current
    if (!el) return

    let overflows = false
    const update = function* (): ReturnType<Run> {
      if (el.clientWidth === 0) return // 整塊藏著(例:切到別的分頁):量到的全是 0,留著原本的,切回來第一格箭頭才還在
      const was = overflows
      overflows = yield* fit.overflows()
      look()
      return overflows !== was
    }
    const fit = (judge.current ??= judgeOf(el, update, tail && (() => tail(el))))
    const sizes = sizesOf(update)
    // 捲動只影響停在哪,不會改變放不放得下,不重判
    const look = () => draw(el, overflows, sizes)
    recheck.current = sizes.again
    sizes.again()
    el.addEventListener('scroll', look, { passive: true })
    // 內容也看:間距跟著密度換時內容變寬,容器的尺寸不變、節點也沒動(BL-1307)
    // 尺寸通知在繪製前送達,整頁一起量、一起重畫,同一格就畫對(一開始藏著、第一次打開)
    const stopSizes = watchChildSizes(el, sizes.again, [], sizes)
    // 監聽 children 變化（items 增減、改字）
    const mo = new MutationObserver(sizes.again)
    mo.observe(el, { childList: true, subtree: true, characterData: true })

    return () => {
      el.removeEventListener('scroll', look)
      stopSizes()
      fit.stop()
      judge.current = null
      mo.disconnect()
    }
  }, [ref, draw, judgeOf, sizesOf, tail])
}

// ─────────────────────────────────────────────────────────────────────────────
// useOverflowIndices — 給 menu 模式
// ─────────────────────────────────────────────────────────────────────────────

export interface UseOverflowIndicesOptions {
  /**
   * 預留給 overflow trigger（如 "More" 按鈕）的右側寬度（px）。
   * 計算 items 是否溢出時會從 container clientWidth 扣掉這個值 —— **只在內容真的超出容器時才扣**:
   * 全部放得下(容器沒有可捲的內容)就不替觸發鈕留位(2026-11-27 H31,與 `useOverflowCollapse`、OverflowTagList 同一條;
   * 修前永遠扣,最後一兩顆明明放得下也被算成溢出 —— AgentPanel 附件列 2026-10-13 前就是這樣把放得下的最後一顆收進「+1」)。
   */
  reserveTriggerWidth?: number
}

// code-quality-allow: dead-export — hook return type — API surface for consumers who want to annotate
export interface UseOverflowIndicesResult<C extends HTMLElement> {
  /** 綁在 items 的父容器上 */
  containerRef: React.RefObject<C>
  /** 為每個 item 註冊 ref（回傳 callback ref）*/
  registerItem: (index: number) => (el: HTMLElement | null) => void
  /** DOM 順序上溢出的 item 索引（連續區間，從某個 index 到尾端）*/
  overflowIndices: number[]
  /** 至少有一個 item 溢出 */
  hasOverflow: boolean
  /** 依 index 取得對應 item 的 DOM 元素，供 scrollIntoView 等操作使用 */
  getItemAt: (index: number) => HTMLElement | undefined
}

/**
 * 每一項的左右邊,從容器看得見的左緣起算。
 * 量畫面上的位置:offsetLeft 是對最近的定位祖先量的,容器自己沒有 position 時不是從容器起算;scale = 外層正在縮放的動畫
 */
function spansIn(container: HTMLElement, items: Map<number, HTMLElement>): { index: number; left: number; right: number }[] {
  const box = container.getBoundingClientRect()
  const scale = box.width / container.offsetWidth || 1
  const from = (x: number) => (x - box.left) / scale - container.clientLeft
  return [...items].filter(([, el]) => el.offsetWidth).sort(([a], [b]) => a - b).map(([index, el]) => {
    const { left, right } = el.getBoundingClientRect()
    return { index, left: from(left), right: from(right) }
  })
}

/**
 * 追蹤一排水平 items 裡哪些「當前不在可視範圍內」。
 *
 * ── 演算法 ──
 *   對每個 item 檢查它的左右兩邊是否完全落在容器的可視範圍(右側扣掉 reserveTriggerWidth)內。
 *   沒完全落在內的就算溢出。沒有觸發鈕時全部放得下 → 沒有溢出,也不扣 reserveTriggerWidth。
 *   觸發鈕放在容器旁邊、有溢出才出現時,它一出現容器就變窄:放不放得下照「沒有它」的樣子量(`lib/overflow-judge.ts`),鈕才收得掉(不用登記它)。
 *
 *   **關鍵**：overflow 集合跟 scrollLeft 連動,不是靜態「原始佈局不 fit」集合。
 *   這是 Ant Design / Atlassian 世界級作法 —— menu 顯示「當下看不到的 items」,
 *   不是「原始溢出的 items」。
 *
 *   為什麼這樣對:
 *   - 使用者點 menu item → `scrollIntoView` → 原本 overflow 的 item 進入視圖,
 *     原本可見的 items 被推出去 → 下次開 menu 看到的是「剛被推出去的 items」,
 *     永遠能找到所有當前看不到的 items,不會卡住。
 *   - 靜態 overflow (只算原始佈局) 會造成 scroll 後無法回到前面的 items。
 *
 * ── 觸發重算 ──
 *   - 尺寸變化: 容器、item(後加的、換成另一個元素的也看)、觸發鈕旁邊的東西
 *   - 增減 item、改字
 *   - scroll event: scroll 位置變化
 *
 * ── 前提 ──
 *   items 在 DOM 裡始終存在 (不可 conditional render),並用 `registerItem(i)` 綁 ref。
 *   容器要可以 scroll (overflow-x-auto 或類似),否則 scrollLeft 永遠 0。
 *   **不捲動的工具列**(放不下就收進「…」、放得下就全部攤開)用下方的 `useOverflowCollapse`,不是這支。
 *
 * 典型用法:
 * ```tsx
 * const { containerRef, registerItem, overflowIndices, hasOverflow, getItemAt } =
 *   useOverflowIndices<HTMLDivElement>({ reserveTriggerWidth: 0 })
 *
 * // 選中項置中不在這裡寫:同一個捲動容器掛 horizontal-overflow 的 useRevealSelected(看選中屬性,
 * // 點擊 / 鍵盤 / 選單同一條;horizontal-overflow.spec.md「選到就露出來」)
 * const handleMenuSelect = (value: string) => onValueChange?.(value)
 *
 * return (
 *   <div className="flex items-center">
 *     <div ref={containerRef} className="flex-1 min-w-0 overflow-x-auto">
 *       <ItemList>
 *         {items.map((item, i) => React.cloneElement(item, { ref: registerItem(i) }))}
 *       </ItemList>
 *     </div>
 *     {hasOverflow && <OverflowMenu items={overflowIndices.map(i => items[i])} />}
 *   </div>
 * )
 * ```
 */
export function useOverflowIndices<C extends HTMLElement = HTMLElement>(
  options: UseOverflowIndicesOptions = {}
): UseOverflowIndicesResult<C> {
  const { reserveTriggerWidth = 0 } = options
  const containerRef = React.useRef<C | null>(null)
  const itemRefsMap = React.useRef<Map<number, HTMLElement>>(new Map())
  const [overflowIndices, setOverflowIndices] = React.useState<number[]>([])
  const hasOverflow = overflowIndices.length > 0

  const registerItem = React.useCallback((index: number) => {
    return (el: HTMLElement | null) => {
      if (el) {
        itemRefsMap.current.set(index, el)
      } else {
        itemRefsMap.current.delete(index)
      }
    }
  }, [])

  const draw = React.useCallback((container: C, overflows: boolean, sizes: Sizes) => {
    // 包在別層裡的、之後才加的:容器那邊看不到它們變寬
    itemRefsMap.current.forEach((el) => sizes.observe(el))
    // 容許 1px 的像素取整誤差,避免邊界 item 被誤判為 overflow
    const tolerance = 1
    // 全部放得下就不替觸發鈕留位(見 reserveTriggerWidth)
    const end = container.clientWidth - reserveTriggerWidth + tolerance
    const overflow = overflows ? spansIn(container, itemRefsMap.current).filter(({ left, right }) => left < -tolerance || right > end).map(({ index }) => index) : []
    setOverflowIndices((prev) => sameIndices(prev, overflow) ? prev : overflow)
  }, [reserveTriggerWidth])
  // 只剩尾端的留白超出去時,沒有一項看不到,不算溢出
  const tail = React.useCallback((container: C) => container.scrollWidth - container.scrollLeft - Math.max(0, ...spansIn(container, itemRefsMap.current).map(({ right }) => right)), [])
  useOverflowWatch(containerRef, hasOverflow, draw, overflowJudge, sharedSizes, tail)

  const getItemAt = React.useCallback(
    (index: number) => itemRefsMap.current.get(index),
    []
  )

  return {
    containerRef: containerRef as React.RefObject<C>,
    registerItem,
    overflowIndices,
    hasOverflow,
    getItemAt,
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 收合的決定 —— useOverflowCollapse 與 OverflowTagList 共用的唯一一份
// ─────────────────────────────────────────────────────────────────────────────

/** @internal 容差住 `lib/layout-box.ts`(量寬的那一支);這裡轉出口,原本從這裡拿的不變 */
export { FIT_EPSILON_PX }

/**
 * @internal 收起幾個:依收起順序,前 k 個收進觸發鈕(2026-11-27 H31 由 OverflowTagList 的決定抽出,M17 —— 全 DS 一份)。
 *
 * 兩段(與 rc-overflow「最後兩顆放得下就不留『+N』的位」同一條,出處見 `components/Combobox/combobox.spec.md`「單行溢出」):
 * ① **全部攤開、不留觸發鈕**:`contentWidth(0)` 放得下 → 0。全部放得下就不替觸發鈕留位、也不出觸發鈕。
 * ② 放不下:k = 1, 2, … 依序試,每個候選都把「收起前 k 個時會出現的觸發鈕」的寬算進去(`triggerWidth(k)`,含它的間距),
 *    取第一個放得下的 k;一個都放不下 → 全部收起(`count`)。
 * 內容寬已經放不下的候選不呼叫 `triggerWidth`(呼叫端量觸發鈕可能要強制版面 —— OverflowTagList 每個數字的「+N」寬不同,
 * 只在邊界附近量一兩個)。
 */
export function decideCollapsedCount(input: {
  /** 可收起的項目數 */
  count: number
  /** 可用寬(小數 px,與項目寬同一種單位) */
  available: number
  /** 收起前 k 個時,看得見的內容佔多寬(不含觸發鈕);k = 0 = 全部攤開 */
  contentWidth: (k: number) => number
  /** 收起前 k 個時,觸發鈕要多佔的寬(含它的間距);只在 k ≥ 1 時呼叫 */
  triggerWidth: (k: number) => number
}): number {
  const limit = input.available + FIT_EPSILON_PX
  const fits = (k: number): boolean => {
    const content = input.contentWidth(k)
    if (content > limit) return false
    return k === 0 || content + input.triggerWidth(k) <= limit
  }
  if (fits(0)) return 0
  for (let k = 1; k < input.count; k++) if (fits(k)) return k
  return input.count
}

// ─────────────────────────────────────────────────────────────────────────────
// useOverflowCollapse — 給不捲動的工具列(末端溢出 / 群組溢出)
// ─────────────────────────────────────────────────────────────────────────────

/** 不給 `group` 的項目、不帶參數的 `registerTrigger()` 用的群組 */
const DEFAULT_OVERFLOW_GROUP = ''

/** 沒註冊、可壓縮、下限是 0 卻有內容的子項帶這個屬性(會先被擠到看不見;action-bar.spec.md 七「搜尋框 / 標題」可壓縮項目要宣告下限) */
const FLOOR_MISSING_ATTR = 'data-overflow-floor-missing'
/** 收了東西、跟外層要的寬由墊片補滿(styles/base.css) */
const ROOM_ATTR = 'data-action-bar-room'
/** 收起來的 `hidden` 寫成這個值;產品藏的是別的值(React 寫空字串),所以先收、產品才藏的也認得出來(action-bar.spec.md 七「產品自己藏起來的不放出來」) */
const FOLDED = 'folded'
/** 已經警告過的(開發期警告每個元素只出一次) */
const warnedFloorMissing = new WeakSet<Element>()

export interface OverflowCollapseItemOptions {
  /**
   * 收起的先後:**數字越大越晚收**(與 Fluent UI `OverflowItem` 的 `priority` 同義:「A higher priority means the item overflows later.」,
   * https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-overflow/library/src/components/OverflowItem/OverflowItem.types.ts);
   * 預設 0。同值時索引大的(排在後面的)先收。誰先收由產品決定(action-bar.spec.md 第七節「搜尋框」表,user 2026-11-26 C30)。
   */
  priority?: number
  /**
   * 收進哪一組的觸發鈕(群組溢出:各群組各自管理,action-bar.spec.md 第六節)。不給 = 預設群組(末端溢出:整排一個觸發鈕)。
   * 該組沒有用 `registerTrigger(group)` 註冊觸發鈕 = 收起時整個隱藏、不出觸發鈕(第七節「群組溢出的操作列」第 3 條:單一按鈕的群組)。
   * 有註冊觸發鈕的具名群組,`priority` 最高的那一顆(同值取排在前面的)是**群組代表**,永遠不收(第七節第 2 條)。
   */
  group?: string
  /**
   * 放不下時**先收成只剩圖示、還放不下才收進觸發鈕**(action-bar.spec.md 第七節「末端溢出的操作列」第 3、4 條:業務操作降級,
   * 低優先等級先降為 icon-only、主按鈕最後保留 label)。預設 `false` = 照舊直接收進觸發鈕。
   * 只有**圖示本身就認得出這個動作**(同節第 4 條「降級後的 icon-only 業務操作需符合 icon-only 辨識度條件」、第四節「Icon 的適用性」)
   * 而且按鈕有圖示的才給 `true`;收成圖示時由呼叫端照 `iconOnlyIndices` 把那一顆畫成 `<Button iconOnly aria-label={文字}>`
   *(Button 自動補 Tooltip,第四節「所有 icon-only 按鈕必須設定 aria-label，Button 元件自動產生 tooltip」),收進選單時選單照常列文字。
   * 順序:每一顆能收成圖示的,收進觸發鈕之前一定先收成圖示;而且**要等每一顆能收成圖示的都收成圖示之後**,才開始把它們收進觸發鈕
   *(收成圖示讓同一列留住更多按鈕,不必先開選單);其餘照 `priority`(小的先)—— 不能只剩圖示的低優先項照舊比較早收進觸發鈕(第七節第 1 條)。
   * 主按鈕給最高的 `priority`、不給 `iconOnlyFallback`(第 3 條「主按鈕最後保留 label」:主按鈕保留字,不收成圖示)。
   * 兩種樣子的寬各自在畫出來時量、記住;換字或字型載入後,沒畫在畫面上的那一種要等它下次畫出來才更新。
   * 命名:`iconOnly` = 本 DS Button 的 `iconOnly`(只剩圖示)與 Fluent UI CommandBar 的 `iconOnly`(「Show only an icon for this item, not text.」,
   * https://github.com/microsoft/fluentui/blob/master/packages/react/src/components/CommandBar/CommandBar.types.ts);`Fallback` = 空間不夠時才退而用它。
   * 對照:Adobe React Spectrum ActionGroup `buttonLabelBehavior="collapse"`「the text is visible if space is available, and hidden when space is limited」
   * 「The labels will be automatically shown in tooltips when collapsed.」「The text is always visible when the item is collapsed into a menu.」
   *(https://react-spectrum.adobe.com/react-spectrum/ActionGroup.html,整組一起收)、Windows Ribbon 每顆控件在各尺寸宣告 `IsLabelVisible`、
   * 依 ScalingPolicy 由大到小縮,最後才收成下拉(https://learn.microsoft.com/en-us/windows/win32/windowsribbon/windowsribbon-templates)。
   */
  iconOnlyFallback?: boolean
  /**
   * 放不下時**換成一顆下拉選單鈕(按鈕上寫目前選的那一項)、不收進觸發鈕**(2026-12-04 D14;action-bar.spec.md 第七節「列裡有單選分段時」):
   * 給列裡的單選分段(`SegmentedControl`,例:行事曆的「日 / 週 / 月」)。分段控制自己的規則是放不下就換元件、不得收進溢出或捲動
   *(segmented-control.spec.md「何時不用」「規模限制」),所以它只有兩種樣子:分段(寬)與下拉鈕(窄),**永遠不進「…」**;
   * 換成下拉鈕之後仍放不下,照常往下收別的項目,能收的都收了仍放不下 → `overflowsAfterCollapse`。
   * 換的先後照 `priority`,與 `iconOnlyFallback` 的「收成圖示」同一列排(小的先);呼叫端照回傳的 `menuIndices` 畫下拉鈕的那一種。
   * 兩種樣子的寬同 `iconOnlyFallback`:各自在畫出來時量、記住,另一種沒量過時先讓它畫一次(畫面更新前完成)。與 `iconOnlyFallback` 二擇一,兩個都給時以這個為準。
   * 命名:`menu` = Primer SegmentedControl 窄寬「replace the control with an ActionMenu」(https://primer.style/product/components/segmented-control/guidelines/)
   * 與 Spectrum「ActionGroup collapses all items into a menu together when space is limited」「the selected item is displayed inside the menu button when collapsed」
   *(https://react-spectrum.adobe.com/react-spectrum/ActionGroup.html);本 DS 的元件名也是 `DropdownMenu`。`Fallback` 同 `iconOnlyFallback`。
   */
  menuFallback?: boolean
  /**
   * 下拉鈕**換成別的項目時最寬會多寬**(版面盒,含內距;給 `menuFallback` 用)。按鈕照目前那一項的字自然寬,
   * 但收不收只能看工具列多寬、不能看此刻選哪一項 —— 不然同一個寬度下換一次檢視,旁邊的按鈕就跟著收起或放回來。
   * 給了 = 判斷時一律以這個寬留位,比它窄的那一段由列裡撐開的項目(標題)吃掉;不給 = 照此刻畫的寬。
   * 量的當下呼叫最近一次給的那一個;每次重畫都給新函式也可以。選項會當場增減、換字的,另給 `menuKey`。
   */
  menuWidthOf?: (el: HTMLElement) => number
  /**
   * 下拉鈕此刻是哪幾項(例:各項的字接成一串),給 `menuFallback` 用。變了 = 選項增減或換字 → 當場重量;
   * 不給 = 選項不會變。要另外給,是因為選項變了、按鈕上目前那一項的字常常沒變,看尺寸看不出來。
   */
  menuKey?: string
}

export interface OverflowCollapseTriggerOptions {
  /**
   * 常駐觸發鈕:一律顯示(全部放得下也在),它的寬一律算進工具列 —— 群組溢出「永久的」那一種(action-bar.spec.md 第六節
   * 「群組溢出可以是永久的…或兩者疊加」:低頻項目本來就收在選單裡,放不下時同一組的項目再收進同一個選單)。
   * 選單內容由呼叫端排:常駐項目在前,`overflowIndicesOf(group)` 收起的項目接在後面。預設 `false`(只在該組有收起時出現)。
   * 命名:同 `AgentToolbar` 的 `pinned`(常駐顯示);Fluent UI `OverflowItem` 的 `pinned`「If true, the item will never overflow and will always be visible.」
   *(https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-overflow/library/src/components/OverflowItem/OverflowItem.types.ts);
   * MUI X「Pinned columns (also known as sticky, frozen, and locked) are visible at all times while scrolling」
   *(https://github.com/mui/mui-x/blob/master/docs/data/data-grid/column-pinning/column-pinning.md)。
   */
  pinned?: boolean
}

// code-quality-allow: dead-export — hook options type — API surface for consumers who want to annotate(2026-12-22 UP-54)
export interface UseOverflowCollapseOptions {
  /**
   * 項目排的方向。`'horizontal'`(預設)= 量寬;`'vertical'` = 量高:直向的一排(App Bar 這種圖示欄)放不下時把後面的收進「更多」。
   * 收合的先後、觸發鈕、群組、分隔線、下限與兩種樣子都是同一套規則,下面寫「寬」的地方直向時一律換成「高」:
   * 欄距 = `row-gap`、下限 = `min-h-*`、容器的高**不能由內容決定**(例如直排裡的 `flex-1 min-h-0`)。
   * 掛載後不換方向(換方向 = 另一個元件)。
   * 命名:同本 DS `ButtonGroup` / `Carousel` 的 `orientation`,與 WAI-ARIA `aria-orientation` 同兩個值。
   */
  orientation?: 'horizontal' | 'vertical'
  /**
   * @internal 容器的寬跟著項目走、最多長到這一列給它的寬(可縮、`min-w-0`;例 FileItem 列尾)時,由容器找出那一列(同一支函式,不要每次重畫換新的)。
   * 收起之後容器自己變窄了,列變寬、列裡別的字變短都不會讓它變寬 → 改看這一列:寬變了、裡面的字變了就重量。
   */
  rowOf?: (container: HTMLElement) => HTMLElement | null
  /**
   * @internal 配 `rowOf`:每次定案後告訴呼叫端收掉了多寬(px,都沒收 = 0;量之前先叫一次 0;同一支函式,不要每次重畫換新的)。
   * 外層的寬由內容決定時(`w-fit`、直排靠左、表格格子),整列要的寬得一直是全部攤開那麼寬,少的這一段由呼叫端補上;不補的話收了就跟著變窄,外面再放寬也不知道。
   */
  onFolded?: (container: HTMLElement, width: number) => void
  /**
   * @internal 配 `rowOf`:照現在的版面算,全部攤開的話這一排最多能有多寬(收著的時候也算得出來;同一支函式)。給了,列變寬變窄時就照上次量到的寬算收幾顆,不必攤開重量。
   */
  roomOf?: (container: HTMLElement) => number
  /**
   * @internal 呼叫端不會照 `overflowIndices` 自己再藏一次(`Toolbar`、`BulkActionBar` 與 `FileItem` 的按鈕列、`Calendar` 工具列)→ 收起來的那幾顆身上,別的 `hidden`、class、樣式一定是產品改的,變了就重量。
   * 不給 = 可能是呼叫端照抄的(`hidden`、class、樣式都有人這樣寫),一樣都不看,要等列寬再變:分不出來時不猜,猜錯會一直收放停不下來。
   */
  hiddenByProductOnly?: boolean
}

// code-quality-allow: dead-export — hook return type — API surface for consumers who want to annotate(2026-11-27 H31,見 action-bar.spec.md「量法」)
export interface UseOverflowCollapseResult<C extends HTMLElement> {
  /** 綁在工具列本身(項目、觸發鈕、分隔線的父元素);它的寬**不能由內容決定**(例如 `flex-1 min-w-0` 或 `w-full`;`Toolbar` 例外,見下方前提) */
  containerRef: React.RefObject<C>
  /** 為每個可收起的項目註冊(回傳 callback ref);`index` = 呼叫端自己的索引(回傳的 overflowIndices 用它) */
  registerItem: (index: number, options?: OverflowCollapseItemOptions) => (el: HTMLElement | null) => void
  /**
   * 註冊某一組的觸發鈕(不帶參數 = 預設群組)。觸發鈕**一律渲染**,看不看得見由 hook 寫在它的 `hidden` 上;
   * `{ pinned: true }` = 常駐觸發鈕(一律顯示,見 `OverflowCollapseTriggerOptions`)
   */
  registerTrigger: (group?: string, options?: OverflowCollapseTriggerOptions) => (el: HTMLElement | null) => void
  /** 註冊一條分隔線(容器的直接子項),`name` 每條一個。線的左邊、或它與下一條線之間收到沒有看得見的東西時,hook 連它一起隱藏
   *  (不留孤立的線,action-bar.spec.md 第五節;末端的「⋯」不算)。`name` 用某一組的名字 = 那一組**沒有觸發鈕**而且全部收起時也藏(線放在那一組後面時用) */
  registerDivider: (name: string) => (el: HTMLElement | null) => void
  /** 收起的項目索引(由小到大) */
  overflowIndices: number[]
  /** 至少收起一項 */
  hasOverflow: boolean
  /**
   * 此刻要畫成只剩圖示的項目索引(由小到大;只會出現 `iconOnlyFallback: true` 的項目,收進觸發鈕的不在裡面)。
   * 呼叫端照它渲染:`<Button iconOnly={iconOnly} aria-label={iconOnly ? 文字 : undefined}>{iconOnly ? null : 文字}</Button>`。
   * hook 量「只剩圖示」的寬時會先讓它畫一次(畫面更新前完成、看不到),所以呼叫端**一定要照這份畫**。
   */
  iconOnlyIndices: number[]
  /**
   * 此刻要畫成下拉選單鈕的項目索引(由小到大;只會出現 `menuFallback: true` 的項目)。量法同 `iconOnlyIndices`:
   * hook 量另一種樣子時會先讓它畫一次,呼叫端**一定要照這份畫**。
   */
  menuIndices: number[]
  /** 某一組收起的項目索引(由小到大;不帶參數 = 預設群組)—— 觸發鈕的選單列這些 */
  overflowIndicesOf: (group?: string) => number[]
  /**
   * 能收的都收了仍放不下(只剩群組代表、觸發鈕與分隔線,工具列仍比容器寬)。窄到這一步怎麼辦(改橫向捲動、換排法、整列收成一顆)
   * 由消費端決定 —— DS 只做到收合(action-bar.spec.md 七「搜尋框」表「空間連下限都放不下」那一列,user 2026-11-26 C30「應該是消費者自己去定義 rwd吧？」)。
   * 命名【AI 推導,2026-12-11 BL-090 補依據】:沒有兩家世界級逐字用過這個名字(命名三重 test 第 (2) 題不足),依據是 DS 內部詞 ——
   * 由這支 hook 既有的兩個字組成:`overflow` = 同一份回傳的 `hasOverflow` / `overflowIndices`,`Collapse` = hook 名 `useOverflowCollapse`
   *(action-bar.spec.md 第七節「群組繼續收合」的「收合」),合起來就是「收合之後仍溢出」;動詞形 `overflows` 照 Fluent UI `OverflowItem`
   * 的用法(「A higher priority means the item overflows later.」,出處同上方 `priority`,一家)。DS 內沒有同字不同義(第 (3) 題)。
   */
  overflowsAfterCollapse: boolean
}

/** `key` = 登記時的全部選項(同一項換了選項 = 另一支 ref) */
interface CollapseItemRecord { el: HTMLElement; key: string; priority: number; group: string; iconOnlyFallback: boolean; menuFallback: boolean }
interface CollapseDecision { indices: number[]; groupOf: Map<number, string>; iconOnly: number[]; menu: number[]; overflowsAfterCollapse: boolean }
/** 一步收合:`label` = 這一顆收成只剩圖示;`menu` = 這一顆換成下拉選單鈕;`collapse` = 這一顆收進觸發鈕 */
interface CollapseStep { kind: 'label' | 'menu' | 'collapse'; i: number; group: string; priority: number; key: number; reduce: number }

/** 上一次量到的寬排成的表(列變寬變窄時照它算) */
interface CollapseTable {
  /** 收了幾步 */
  k: number
  /** 給這麼寬,收幾步 */
  stepsAt: (available: number) => number
  /** 收 k 步時整排多寬 */
  sizeAt: (k: number) => number
  /** 收 k 步:寫回去,回那時的決定 */
  fold: (k: number, available: number) => CollapseDecision
  /** 看不到寬的那幾顆收起來時的長相:一收好就記(`note`);沒記到的當成變了 */
  looks: Map<HTMLElement, string | null>
  note: () => void
}

const EMPTY_COLLAPSE: CollapseDecision = { indices: [], groupOf: new Map(), iconOnly: [], menu: [], overflowsAfterCollapse: false }

/** 兩串號碼一樣(都由小到大排好) */
const sameIndices = (a: number[], b: number[]) => a.length === b.length && a.every((v, i) => v === b[i])

/** 兩個決定畫出來的樣子一樣(只剩圖示、下拉鈕的是同一批) */
const sameForms = (a: CollapseDecision, b: CollapseDecision) => sameIndices(a.iconOnly, b.iconOnly) && sameIndices(a.menu, b.menu)

/**
 * 收合的先後(規則的文字版在 action-bar.spec.md 第七節「量法」):
 * 收成圖示(`label`)/ 換成下拉鈕(`menu`)排在該顆的 priority;收進觸發鈕(`collapse`)排在該顆的 priority —— 但能收成圖示的那幾顆,
 * 收進觸發鈕要等每一顆能收成圖示的都收成圖示之後(呼叫端把 `key` 設成 max(priority, 能收成圖示的最高 priority))。
 * 同一個位置:換樣子(收成圖示 / 換成下拉鈕)先於收進觸發鈕;再依真正的 priority 小的先、索引大的先(沒有能換樣子的項目時 = 原本的順序)。
 */
function orderCollapseSteps(steps: CollapseStep[]): CollapseStep[] {
  const rank = (s: CollapseStep) => (s.kind === 'collapse' ? 1 : 0)
  return [...steps].sort((a, b) => a.key - b.key || rank(a) - rank(b) || a.priority - b.priority || b.i - a.i)
}

/** 量哪一軸:橫向量寬、直向量高;規則完全一樣,差別只在這張表 */
interface CollapseAxis {
  /** 容器的內容大小 */
  content: (el: Element) => number
  /** 一個子項連外距的大小 */
  outer: (el: Element) => number
  /** 一個子項的外框大小(不含外距) */
  box: (el: Element) => number
  gap: (cs: CSSStyleDeclaration) => number
  floor: (cs: CSSStyleDeclaration) => string
  clips: (cs: CSSStyleDeclaration) => boolean
  scroll: (el: HTMLElement) => number
  observedContent: (entry: ResizeObserverEntry) => number
  observedBox: (entry: ResizeObserverEntry) => number | undefined
  floorClass: string
}
/** 停手多久算停下來 */
const SETTLED_MS = 150
/** 高、內距、字級:密度、斷點、產品的 class 換了就不同。記著的寬靠它判斷還能不能用(拖寬每一步每一顆都讀,只讀這三項) */
const lookOf = (el: HTMLElement): string => {
  const cs = getComputedStyle(el)
  return `${el.offsetHeight} ${cs.paddingLeft} ${cs.fontSize}`
}
/** 看不到寬的(收起來的、沒出現的「⋯」)現在的長相:寫死的寬、內距、字級、class 換了就不同;寬是百分比的說不準 = null */
const hiddenLookOf = (el: HTMLElement): string | null => {
  const cs = getComputedStyle(el)
  const width = cs.width
  return width.includes('%') ? null : `${el.className} ${el.style.cssText} ${width} ${cs.paddingLeft} ${cs.fontSize}`
}
/** 外層的行內樣式,不含只決定它自己多寬多高、放哪裡的那幾項(拖寬一直在改的就是它們) */
const styleBeyondSize = (text: string | null): string =>
  (text ?? '').split(';').filter((d) => !/^\s*((min-|max-)?(width|height)|flex(-basis|-grow)?|grid-template-(columns|rows)|left|right|top|bottom|transform)\s*:/.test(d)).join(';').trim()
/** 有一層外層是容器查詢的容器:裡面的寬、出不出現可能跟著它的寬變,收起來的看不到 */
const inQueryContainer = (el: HTMLElement): boolean => {
  for (let outer: HTMLElement | null = el; outer; outer = outer.parentElement) if (!/^(normal)?$/.test(getComputedStyle(outer).containerType ?? '')) return true
  return false
}
/** 寬跟著外面變、從自己的長相看不出來的(百分比、容器查詢、裡面的東西看外層的 `group-` / `peer-`):不記寬,每次都重量 */
const followsOutside = (el: HTMLElement): boolean => {
  const cs = getComputedStyle(el)
  return `${cs.minWidth} ${cs.maxWidth} ${cs.flexBasis}`.includes('%') || el.matches('[class*="@"]') || el.querySelector('[class*="@"], [class*="group-"], [class*="peer-"]') !== null
}

/**
 * 一頁好幾排一起變寬變窄(一整列檔案卡)時,大家先算完再一起寫:各看各的話,第一排一寫,後面每一排一讀就逼瀏覽器重排一次。
 * 看著的元素 → 它那一排怎麼算(只讀);要寫的回傳出來,寫完還要讀的再回傳出來,大家都寫完才讀。
 * 不用 `lib/in-step.ts` 的 `sharedSizes`:那一支不說是誰變了,而且每一輪都當場重畫一次。
 */
type RowPlan = (entries: ResizeObserverEntry[]) => (() => (() => void) | void) | undefined
const rowPlans = new Map<Element, RowPlan>()
let rowSizes: ResizeObserver | undefined
const planRows = (entries: ResizeObserverEntry[]) => {
  const own = new Map<RowPlan, ResizeObserverEntry[]>()
  for (const entry of entries) {
    const plan = rowPlans.get(entry.target)
    if (plan) own.set(plan, [...(own.get(plan) ?? []), entry])
  }
  // 一排出錯不連累別排;錯照樣丟出去
  const guarded = <T,>(step: () => T): T | undefined => { try { return step() } catch (error) { queueMicrotask(() => { throw error }) } }
  const writes = [...own].map(([plan, mine]) => guarded(() => plan(mine)))
  const reads = writes.map((write) => write && guarded(write))
  for (const read of reads) if (read) guarded(read)
}
type Watcher = Pick<ResizeObserver, 'observe' | 'unobserve' | 'disconnect'>
/** 用法同 `ResizeObserver`,整頁共用一個 */
const watchTogether = (plan: RowPlan): Watcher => {
  const shared = (rowSizes ??= new ResizeObserver(planRows))
  const mine = new Set<Element>()
  const unobserve = (el: Element) => { if (mine.delete(el)) { rowPlans.delete(el); shared.unobserve(el) } }
  return { observe(el, options) { mine.add(el); rowPlans.set(el, plan); shared.observe(el, options) }, unobserve, disconnect: () => mine.forEach(unobserve) }
}

/** 能換樣子的項目某一種樣子的寬(連外距),與量到時的長相 */
interface FormWidth { width: number; look: string }
const COLLAPSE_AXES: Record<'horizontal' | 'vertical', CollapseAxis> = {
  horizontal: {
    content: layoutContentInlineSize,
    outer: layoutOuterInlineSize,
    box: (el) => layoutBorderBox(el).width,
    gap: (cs) => parseFloat(cs.columnGap) || 0,
    floor: (cs) => cs.minInlineSize,
    clips: (cs) => cs.overflowX !== 'visible',
    scroll: (el) => el.scrollWidth,
    observedContent: (e) => e.contentRect.width,
    observedBox: (e) => e.borderBoxSize?.[0]?.inlineSize,
    floorClass: 'min-w',
  },
  vertical: {
    content: layoutContentBlockSize,
    outer: layoutOuterBlockSize,
    box: (el) => layoutBorderBox(el).height,
    gap: (cs) => parseFloat(cs.rowGap) || 0,
    floor: (cs) => cs.minBlockSize,
    clips: (cs) => cs.overflowY !== 'visible',
    scroll: (el) => el.scrollHeight,
    observedContent: (e) => e.contentRect.height,
    observedBox: (e) => e.borderBoxSize?.[0]?.blockSize,
    floorClass: 'min-h',
  },
}

/**
 * `Toolbar` 已經在最窄寬,同一排還是比上一層寬:不夠的寬不在工具列身上(它有最窄寬),要看上一層的孩子加起來有沒有超過。
 * 只認上一層是不折行的橫排;其他用 `useOverflowCollapse` 的沒有最窄寬,一律不算。
 */
function toolbarRowSpills(container: HTMLElement, axis: CollapseAxis): boolean {
  return axis.box(container) <= parseFloat(bottomOf(container)) + FIT_EPSILON_PX && overflowsRow(container, axis)
}

/** `Toolbar` 家的容器(toolbar.tsx 寫的 `data-toolbar`):只有它有最窄寬、會替旁邊讓寬、收得比自己的寬還多 */
const isToolbar = (container: HTMLElement) => container.hasAttribute('data-toolbar')
/** 兩個量到的長度差超過容差(量不出數字的不算不同) */
const differs = (a: number, b: number) => Math.abs(a - b) > FIT_EPSILON_PX

/** 收到底還要多寬:寫在 `--action-bar-min-size` 上;旁邊有東西會讓的寫成 `max(收到底的寬, …)`,第一個數字就是 */
const bottomOf = (container: HTMLElement) => /[\d.]+px/.exec(container.style.getPropertyValue('--action-bar-min-size'))?.[0] ?? ''

/**
 * `Toolbar` 直接放在格線裡:算欄寬時百分比當 0,`min(100%, …)`(toolbar.tsx)等於沒有最窄,旁邊的字長一點就分到 0 寬、一顆都不收、整排疊出去。
 * 在格線裡不寫 100% 那一半;欄比最窄還窄時裡面本來就會超出,不靠它擋。還沒量過時的那一顆多寬,照 toolbar.tsx 那一條算出來的。產品自己寫了最窄寬的(style 或 class)不動
 */
function floorInGrid(container: HTMLElement) {
  const { style, parentElement } = container
  const ours = style.minWidth === 'var(--action-bar-min-size)'
  if (!isToolbar(container) || !parentElement || (style.minWidth && !ours)) return
  if (ours) style.minWidth = ''
  if (!/grid$/.test(getComputedStyle(parentElement).display)) return
  // 算出來不是那一條 = 產品用 class 換掉了
  const first = /^min\(100%, ([\d.]+px)\)$/.exec(getComputedStyle(container).minWidth)?.[1]
  if (!first) return
  if (!bottomOf(container)) style.setProperty('--action-bar-min-size', first)
  style.minWidth = 'var(--action-bar-min-size)'
}

/** `Toolbar` 放的那一層是不折行的橫排;不是就沒有 */
function rowOfToolbar(container: HTMLElement): { row: HTMLElement; cs: CSSStyleDeclaration } | null {
  const row = container.parentElement
  if (!row || !isToolbar(container)) return null
  const cs = getComputedStyle(row)
  return /flex$/.test(cs.display) && cs.flexDirection.startsWith('row') && cs.flexWrap === 'nowrap' ? { row, cs } : null
}

/** 那一排的孩子加起來比那一排寬 */
function overflowsRow(container: HTMLElement, axis: CollapseAxis): boolean {
  const { row, cs } = rowOfToolbar(container) ?? {}
  if (!row || !cs) return false
  const kids = Array.from(row.children).filter((el) => el.getClientRects().length > 0 && !/^(absolute|fixed)$/.test(getComputedStyle(el).position))
  return kids.reduce((sum, el) => sum + axis.outer(el), axis.gap(cs) * (kids.length - 1)) > axis.content(row) + FIT_EPSILON_PX
}

/** 裡面那一層凸出外面那一層多少時回報:每差 0.1% 一次(1,000px 寬 = 1px)。用 1% 的話,差 3px 就該收的那一步沒有人叫 */
const OUTSIDE_STEPS = /* @__PURE__ */ Array.from({ length: 1001 }, (_, i) => i / 1000)

/** 再外面那一層;`display: contents` 沒有自己的框,跳過 */
function outerOf(el: Element): HTMLElement | null {
  const outer = el.parentElement
  return outer && getComputedStyle(outer).display === 'contents' ? outerOf(outer) : outer
}

/** 整排、或跟它一樣寬的外層比再上一層還寬(`Toolbar`):撐住它的是按鈕加旁邊的下限,工具列分到的寬就不是外面給的 */
function toolbarRowPropped(container: HTMLElement, axis: CollapseAxis): boolean {
  if (!isToolbar(container)) return false
  for (let el = container.parentElement, outer = el && outerOf(el); el && outer; el = outer, outer = outerOf(el)) {
    const over = axis.box(el) - axis.content(outer)
    if (differs(over, 0)) return over > 0
  }
  return false
}

/** 同一排先讓的那幾個(`floors`:寫的下限)、其他照此刻寬算的(`fixed`)、那一排的間距;`px` / `percent` = 先讓的都縮到下限時一共多寬 */
interface Beside { row: HTMLElement; gap: number; floors: Map<HTMLElement, string>; fixed: HTMLElement[]; px: number; percent: number }

/**
 * `Toolbar` 同一排的:會縮、寫了下限的(標題、搜尋框、下拉)先縮到下限,按鈕才收(action-bar.spec.md 七「搜尋框 / 標題」)。只讀,不動它們。
 * 照瀏覽器分的、不替誰讓(回 null):會撐開卻沒寫下限的(讓了會縮到看不見)、另一條工具列(也要自己的寬)、產品自己改了這條工具列的寬或不准它折行(`flex-nowrap`)。
 */
function besideToolbar(container: HTMLElement, axis: CollapseAxis): Beside | null {
  const own = getComputedStyle(container)
  const { row, cs } = rowOfToolbar(container) ?? {}
  if (!row || !cs || own.flexWrap === 'nowrap' || !(parseFloat(own.flexGrow) > 0) || !/^(none|100%)$/.test(own.maxWidth) || !axis.floor(own).startsWith('min(100%')) return null
  const beside: Beside = { row, gap: axis.gap(cs), floors: new Map(), fixed: [], px: 0, percent: 0 }
  for (const el of Array.from(row.children)) {
    if (el === container || !(el instanceof HTMLElement)) continue
    const style = getComputedStyle(el)
    if (/^(absolute|fixed)$/.test(style.position)) continue
    if (style.display === 'none') { beside.fixed.push(el); continue }
    const floor = axis.floor(style)
    const declared = /^[\d.]+(px|%)$/.test(floor) && parseFloat(floor) > 0
    // 分頁列自己會收:最窄寬要收到底過一次才寫上去,拿來算的話,剛打開跟拖窄再拖回來是兩種樣子 → 照瀏覽器分(action-bar.spec.md 七「自己會收的一排」)
    if ((parseFloat(style.flexGrow) > 0 && !declared) || el.matches('[data-toolbar], [data-pagination]') || el.querySelector('[data-toolbar]')) return null
    if (!declared || !(parseFloat(style.flexShrink) > 0)) { beside.fixed.push(el); continue }
    beside.floors.set(el, floor)
    beside[floor.endsWith('%') ? 'percent' : 'px'] += parseFloat(floor)
  }
  return beside.floors.size ? beside : null
}

/** 沒註冊、以下限計的子項(標題、搜尋框、並排的下拉)現在的下限(computed `min-inline-size`,直向 `min-block-size`)與上一次決定時記下的,有一個不同就是變了(已卸載的不算) */
function floorsChanged(floors: Map<HTMLElement, string>, axis: CollapseAxis): boolean {
  for (const [el, was] of floors) if (el.isConnected && axis.floor(getComputedStyle(el)) !== was) return true
  return false
}

/**
 * @internal 「⋯」自己的選單開不開:裡面一項都沒有時一定是關的 —— 開著時變寬、全部放得下,「⋯」不見了,空選單不留在畫面左上角。
 * 直接展開在 `<DropdownMenu>` 上;焦點由 `useOverflowCollapse` 交給放回來的第一顆。
 */
export function useOverflowMenuOpen(empty: boolean): { open: boolean; onOpenChange: (open: boolean) => void } {
  const [open, onOpenChange] = React.useState(false)
  if (open && empty) onOpenChange(false)
  return { open: open && !empty, onOpenChange }
}

/**
 * 不捲動的工具列:量容器寬與每一項的寬,**依呼叫端給的優先順序**把放不下的收進觸發鈕;**全部放得下時不扣觸發鈕寬、不出觸發鈕**。
 * 規則 `patterns/action-bar/action-bar.spec.md` 第六節(末端溢出 / 群組溢出)與第七節(空間不足時的降級);2026-11-27 workspace H31。
 *
 * ── 兩種用法 ──
 *   - **末端溢出**(一個觸發鈕在最右):項目不給 `group`,`registerTrigger()` 綁那一顆「…」。
 *   - **群組溢出**(各群組各自的觸發鈕,如富文字工具列的格式 / 插入 / 段落):項目給 `group`,每組 `registerTrigger(group)`;
 *     只有收了東西的那一組會出觸發鈕,也只替那一組留位;常駐的群組溢出用 `registerTrigger(group, { pinned: true })`(一律顯示)。
 *     有觸發鈕的群組**至少留一顆代表**(priority 最高的;第七節第 2 條「保留最高頻的按鈕作為群組代表」),
 *     不會收到只剩觸發鈕夾在兩條分隔線之間(第五節「孤立檢查」)。單一按鈕的群組不註冊觸發鈕 —— 收起時整個隱藏,
 *     它旁邊的分隔線用 `registerDivider(group)` 交給 hook 一起藏。末端溢出(預設群組)沒有代表:可以全部收進「…」。
 *   - **先收文字、再收進選單**(選填,2026-12-01 BL-144;第七節「末端溢出的操作列」第 3、4 條):項目給 `iconOnlyFallback: true`,
 *     放不下時先收成只剩圖示(低 priority 先、主按鈕最後),每一顆能收成圖示的都收成圖示了仍放不下,才依 priority 收進觸發鈕;
 *     呼叫端照回傳的 `iconOnlyIndices` 把那幾顆畫成 `<Button iconOnly aria-label>`(自動 Tooltip)。不給 = 照舊直接收進觸發鈕(畫面不變)。
 *     「只剩圖示」的寬要畫出來才量得到:第一次(或換了項目)會先照上一次的收合把那幾顆換樣子畫一次,量完再決定,都在畫面更新前完成。
 *   - **單選分段換成下拉鈕**(選填,2026-12-04 D14;第七節「列裡有單選分段時」):分段控制給 `menuFallback: true`,放不下時依 priority
 *     換成一顆寫著目前值的下拉選單鈕、**永遠不收進觸發鈕**;呼叫端照回傳的 `menuIndices` 畫那一種。量法同上(兩種樣子都畫過才決定)。
 *     範例:Calendar 工具列的檢視切換(`components/Calendar/calendar-toolbar.tsx` `CalendarViewSwitch`)。
 *   能收的都收了仍放不下 → `overflowsAfterCollapse` = true,窄寬怎麼辦由消費端決定(改捲動等;見該欄位)。
 *   (捲動容器裡「此刻看不到的」收進選單是另一回事,用上方 `useOverflowIndices`。)
 *
 * ── 量法(與 OverflowTagList 同一套,決定是同一支 `decideCollapsedCount`)──
 *   ① **攤開**:每一項都顯示、觸發鈕轉成量尺(絕對定位、看不見、不佔位)、分隔線都顯示、沒註冊的可壓縮子項(標題、並排的下拉)不撐開、以下限計 —— 量到的寬與上一次決定無關。
 *   ② **量**(一次讀版面):容器內容寬;同一排每個子項連外距的寬 + 欄距(全部攤開時的總寬);每一項、每顆觸發鈕、每條分隔線各自的寬。
 *      一律量**版面盒**(`lib/layout-box.ts`),不量畫面上的大小:Dialog / Popover 開場 「zoom-in-95」 時祖先正在縮放,
 *      量畫面會多收、縮放結束 ResizeObserver 不再叫(2026-11-29 BL-040;修前門檻上方 0–6px 內多收 1–2 顆)。
 *   ③ **決定**:全部攤開放得下 → 不收、不出觸發鈕;否則依收起順序(`orderCollapseSteps`:收成圖示 / 收進觸發鈕兩種步驟排成一列)
 *      一步一步做,每個候選都把「那時會出現的觸發鈕」算進去,取第一個放得下的。
 *   ④ **寫回**:收起的項目、不需要的觸發鈕、孤立的分隔線直接寫 `hidden`(與 setState 同一個工作,畫面更新前定案,
 *     不會有一格畫面是「項目收了、選單還沒列」)。掛載與註冊有變時在 layout effect 裡做;之後由 ResizeObserver
 *     (容器、每一項、觸發鈕、分隔線,以及沒註冊、照常量的子項的寬變了)、直屬子項增減(MutationObserver)或視窗尺寸變了而標題的下限跟著變(斷點)
 *     觸發,回呼在下一格畫面之前跑,以 `flushSync` 同步提交。沒註冊的子項:「已選 3 項」變「已選 5,370 項」、選取變了多出一顆自訂動作,
 *     都不經過 `registerItem`,修前同一次掛載裡不重量、放不下也不收(2026-12-22 BL-633)。
 *   ⑤ **記著**(只有給 `roomOf` 的:檔案卡列尾,一頁會有好幾張一起變寬變窄):列的寬變了,照上次 ② 量到的寬做 ③ ④,不攤開;整頁先算完再一起寫。
 *     有誰變寬、換密度、跨斷點、字型載完、看不到寬的那幾顆換了樣子,或離下一步不到 0.05px → 照舊從 ① 重量。
 *
 * ── 直向 ──
 *   `useOverflowCollapse({ orientation: 'vertical' })`:直排的圖示欄(App Bar)量高度收進「更多」(2026-12-22 workspace UP-54)。常駐的項目
 *   (內建 app、永遠看得到的商店入口)不註冊就好,照常量、不收;自己寫死高度的加 `shrink-0`。範例 `action-bar.stories.tsx`「直向:放不下時收進更多」。
 *
 * ── 前提 ──
 *   - 項目、觸發鈕、分隔線都是容器的**直接子項**,同一排 flex、間距用 `gap`(`ButtonGroup` 就是)。中間不得夾 `display: contents` 的包裝。
 *   - 容器的寬**不由內容決定**(`flex-1 min-w-0`、`w-full`…);依內容寬的容器量不出放不放得下:攤開就變寬,永遠「放得下」;
 *     有 `iconOnlyFallback` 時反過來 —— 收成圖示後容器跟著變窄,量到的一直是放不下,放寬也變不回有字(2026-12-04 BL-183 實測)。
 *     `Toolbar`(`data-toolbar`)例外,放在依內容寬的外層也收得對:少掉的寬由本 hook 補(action-bar.spec.md 七「收了幾顆、幾顆只剩圖示,都不改變它要多寬」)。
 *   - 容器裡可以另有**不註冊、可壓縮**的子項(action-bar.spec.md 七「搜尋框 / 標題」的可壓縮項目):會撐開的標題 / 搜尋框(`flex-1`)、
 *     會縮但不撐開的並排下拉。每一個都要寫明確下限(`min-w-*`,不得是 0),hook 量的時候不讓它撐開、以下限計 —— 先縮到下限、按鈕才收,
 *     收到哪一階只看容器寬,與它的內容(標題、下拉的值)長短無關;下限是 0 卻有內容的帶 `data-overflow-floor-missing`。
 *     平常標題照 `flex-1` 拿剩下的全部寬、碰到按鈕才截斷。與按鈕的間距由它自己的 `margin-inline-end` 補足(量的時候連外距一起算)。
 *     下限可以隨視窗斷點變(`「min-w-30」 「md:min-w-40」` 這種寫法):視窗尺寸變了就比對下限,變了照新的下限重收,標題列寬沒變也一樣;
 *     視窗沒變、容器與項目寬也沒變時下限因別的原因變了(切 class、容器查詢),要等下一次寬度變化才重收。
 *   - 項目與觸發鈕一律渲染:不要照 `overflowIndices`、`hasOverflow` 決定畫不畫(產品暫時不要的那一顆可以不畫);hook 會把它們設成不可壓縮(`flex-shrink: 0`,第七節「操作群不可壓縮」),
 *     看不看得見寫在 `hidden` 上(`display: none`:不佔位、不在 Tab 路上、讀屏略過)。收起的項目由呼叫端放進觸發鈕的選單。
 *
 * 典型用法(群組溢出):
 * ```tsx
 * const { containerRef, registerItem, registerTrigger, overflowIndicesOf } = useOverflowCollapse<HTMLDivElement>()
 * return (
 *   <ButtonGroup ref={containerRef} className="flex-1 min-w-0">
 *     {formatActions.map((a, i) => <Button key={a.id} ref={registerItem(i, { group: 'format', priority: a.priority })} … />)}
 *     <OverflowMenu items={overflowIndicesOf('format').map((i) => formatActions[i])}>
 *       <Button ref={registerTrigger('format')} variant="text" size="sm" iconOnly startIcon={ChevronDown} aria-label="更多格式" />
 *     </OverflowMenu>
 *     <ButtonDivider />
 *     …
 *   </ButtonGroup>
 * )
 * ```
 *
 * 末端溢出 + 先收文字(`iconOnlyFallback`;範例 `action-bar.stories.tsx`「收合量測:末端溢出先收文字」):
 * ```tsx
 * const { containerRef, registerItem, registerTrigger, overflowIndices, iconOnlyIndices } = useOverflowCollapse<HTMLDivElement>()
 * {actions.map((a, i) => {
 *   const iconOnly = iconOnlyIndices.includes(i)
 *   return <Button key={a.id} ref={registerItem(i, { priority: a.priority, iconOnlyFallback: a.iconRecognizable })}
 *     startIcon={a.icon} iconOnly={iconOnly} aria-label={iconOnly ? a.label : undefined}>{iconOnly ? null : a.label}</Button>
 * })}
 * ```
 */
export function useOverflowCollapse<C extends HTMLElement = HTMLElement>({ orientation = 'horizontal', rowOf, onFolded, roomOf, hiddenByProductOnly = false }: UseOverflowCollapseOptions = {}): UseOverflowCollapseResult<C> {
  const axis = COLLAPSE_AXES[orientation]
  const containerRef = React.useRef<C | null>(null)
  const items = React.useRef(new Map<number, CollapseItemRecord>())
  const triggers = React.useRef(new Map<string, HTMLElement>())
  const menuOpen = () => [...triggers.current.values()].some((el) => el.getAttribute('aria-expanded') === 'true')
  /** 常駐觸發鈕的群組(`registerTrigger(group, { pinned: true })`) */
  const pinnedTriggers = React.useRef(new Set<string>())
  const dividers = React.useRef(new Map<string, HTMLElement>())
  const refCache = React.useRef(new Map<string, (el: HTMLElement | null) => void>())
  const observer = React.useRef<Watcher | null>(null)
  /** 這次決定用過的寬(ResizeObserver 拿來比:一樣就不重算)、沒註冊、以下限計的子項各自的下限(視窗尺寸變了拿來比:`floorsChanged`),
   *  當時沒註冊的直屬子項(`unregistered`:增減了拿來比)與視窗寬。`beside` = 同一排先讓的(`besideToolbar`)。`holds` = 給另一個寬時收的是不是一樣多。`still` = 自己變寬變窄時照記著的寬算、不必攤開重量的那幾種,有沒有變(外層換了樣子就作廢 = null,下一次照舊重量)。`table` = 給另一個寬時收幾顆、怎麼寫回(只有給 `roomOf` 的) */
  const used = React.useRef<{ contentW: number; widths: Map<Element, number>; floors: Map<HTMLElement, string>; unregistered: Set<Element>; gap: number; spills: boolean; beside: Beside | null; viewport: number; holds: (width: number) => boolean; still: ((width: number) => boolean) | null; table: CollapseTable | null } | null>(null)
  /** 監看中的「沒註冊、照常量」的子項 → 平常(不是攤開量的那一刻)最後看到的寬;還沒回報過 = undefined */
  const watched = React.useRef(new Map<Element, number | undefined>())
  /** 註冊有變(新項目、換優先順序、換群組、卸載)就加一:layout effect 只在它變了時重量 */
  const version = React.useRef(0)
  const decidedVersion = React.useRef(-1)
  /** 能換樣子的項目(只剩圖示 / 下拉鈕)兩種樣子各自的寬(連外距,不含欄距):`full` = 原本的樣子、`compact` = 精簡的那一種;
   *  量到哪一種就記哪一種;另一種還沒量過時先讓它畫一次再決定。
   *  同一種樣子這次的長相(`look`)跟上次不同 = 密度、字級換了,沒畫出來的那一種也不準了 → 忘掉它,重畫一次再量。
   *  長相不含寬:只換了字的,另一種樣子的寬沒變,重畫一次反而會把那一顆拆掉重裝(選單被關掉、焦點掉了) */
  const formWidths = React.useRef(new Map<number, { full?: FormWidth; compact?: FormWidth }>())
  /** 剛送出、還沒量的「先畫另一種樣子給 hook 量」(probe)那個決定;沒有 = null。有的時候下一次 layout effect 一定要重量,不看 version;
   *  畫面上還不是它(`renderedDecision` 的樣子與它不同)時不量、不定案、不消耗「只試一次」(2026-12-06 BL-277,見 decide) */
  const pendingProbe = React.useRef<CollapseDecision | null>(null)
  /** 換樣子時 Button 會重掛(只剩圖示多包一層 Tooltip):原本握著焦點的那一顆,重掛後把焦點還給它。
   *  記的是卸下的那個元素:React 也會對**同一個元素**先叫 ref(null) 再叫 ref(el)(元件把 ref 跟每次重繪都換新的 callback 合併時,
   *  例 Radix 的單選群組),那不是重掛、焦點也沒掉,不能動它 —— 2026-12-04 cal2:分段註冊進來後,方向鍵每換一格就被拉回外框、再被外框送回原處 */
  const refocus = React.useRef(new Map<number, HTMLElement>())
  /** 量之前握著焦點的元素、它屬於哪一顆(在「⋯」打開的選單裡 = 「⋯」)、那時的決定:按鈕一收起來瀏覽器就拿掉焦點,要先記(見 handOver)。
   *  一次決定可能量好幾輪(換樣子要重畫),只記第一輪的 */
  const holding = React.useRef<{ active: Element; el: Element; before: CollapseDecision } | null>(null)
  const [decision, setDecision] = React.useState<CollapseDecision>(EMPTY_COLLAPSE)
  /** 已送出的決定(setDecision 過的最後一個;可能還沒畫到畫面上):比「有沒有變」、收起的項目寫回 hidden 用 */
  const decisionRef = React.useRef<CollapseDecision>(EMPTY_COLLAPSE)
  /** 畫面上此刻畫的那一個決定 = 最近一次提交到畫面上的 render 的 `decision`(每次 layout effect 開頭記下):
   *  量「這一顆此刻是哪一種樣子」只能看它。`decisionRef` 是已送出的決定,不等於畫面 —— React StrictMode(開發模式)掛載時
   *  會在 probe 的重繪之前把 layout effect 多跑一次,那時已送出的是 probe、畫面上還是原本的樣子(2026-12-06 BL-277,M37) */
  const renderedDecision = React.useRef<CollapseDecision>(EMPTY_COLLAPSE)

  const track = React.useCallback((el: HTMLElement) => {
    el.style.flexShrink = '0'
    observer.current?.observe(el, { box: 'border-box' })
  }, [])
  const untrack = React.useCallback((el: HTMLElement) => { observer.current?.unobserve(el) }, [])

  const registeredElements = React.useCallback(() => new Set<Element>([
    ...[...items.current.values()].map((r) => r.el), ...triggers.current.values(), ...dividers.current.values(),
  ]), [])
  /** 監看名單改成這一次量到的那幾個(已經改成有註冊的由 track 接手,不能替它停掉) */
  const watch = React.useCallback((els: Set<Element>, registered: Set<Element>) => {
    for (const el of [...watched.current.keys()]) {
      if (els.has(el)) continue
      watched.current.delete(el)
      if (!registered.has(el)) observer.current?.unobserve(el)
    }
    for (const el of els) {
      if (watched.current.has(el)) continue
      watched.current.set(el, undefined)
      observer.current?.observe(el, { box: 'border-box' })
    }
  }, [])

  /** 每一項最近一次給的 `menuWidthOf`:不拿函式換了沒來判斷要不要重量 —— 每次重畫都給新函式的,會重畫、重量個不停 */
  const menuWidths = React.useRef(new Map<number, (el: HTMLElement) => number>())
  /** 每一項上次登記時的 `menuKey`:換了 = 選項增減或換字,沒畫出來的那一種樣子(分段)的寬也不準了 */
  const lastMenuKey = React.useRef(new Map<number, string>())
  /** 選單開著時選項變了的下拉鈕:重畫另一種樣子會把它拆掉重裝(選單被關掉、焦點掉了),先記著,等選單收完再忘掉那個寬、重量。`menu` = 那份選單的 id */
  const staleForms = React.useRef(new Map<number, { el: HTMLElement; menu: string | null }>())
  const cached = (key: string, make: () => (el: HTMLElement | null) => void) => {
    let ref = refCache.current.get(key)
    if (!ref) { ref = make(); refCache.current.set(key, ref) }
    return ref
  }

  const registerItem = (index: number, options: OverflowCollapseItemOptions = {}) => {
    const priority = options.priority ?? 0
    const group = options.group ?? DEFAULT_OVERFLOW_GROUP
    // 兩個都給時以 menuFallback 為準(見 OverflowCollapseItemOptions)
    const menuFallback = options.menuFallback ?? false
    const iconOnlyFallback = !menuFallback && (options.iconOnlyFallback ?? false)
    const menuKey = options.menuKey ?? ''
    const key = `item\u0000${index}\u0000${priority}\u0000${group}\u0000${iconOnlyFallback}\u0000${menuFallback}\u0000${menuKey}`
    if (options.menuWidthOf) menuWidths.current.set(index, options.menuWidthOf)
    else menuWidths.current.delete(index)
    return cached(key, () => (el) => {
      version.current++
      const prev = items.current.get(index)
      if (el) {
        if (prev && prev.el !== el) untrack(prev.el)
        if (menuFallback) {
          const last = lastMenuKey.current.get(index)
          lastMenuKey.current.set(index, menuKey)
          const changed = last !== undefined && last !== menuKey
          const waiting = staleForms.current.get(index)
          if (changed && el.getAttribute('aria-expanded') === 'true') staleForms.current.set(index, { el, menu: el.getAttribute('aria-controls') })
          else if (changed || (waiting && waiting.el !== el)) { staleForms.current.delete(index); formWidths.current.delete(index) }
        }
        items.current.set(index, { el, key, priority, group, iconOnlyFallback, menuFallback })
        track(el)
        // 換樣子重掛前握著焦點 → 還給新的那一顆(鍵盤使用者縮放視窗時焦點不掉到 body)
        // 只有「換成另一個元素」才是重掛;同一個元素重新接上 = 焦點沒離開過,只清掉紀錄、不動焦點
        const held = refocus.current.get(index)
        refocus.current.delete(index)
        if (!held || held === el || !el.isConnected) return
        if (!el.hidden) el.focus({ preventScroll: true })
        // 新的那一顆是複合元件(下拉鈕換回分段:分段的外框是 role="radiogroup"(Radix toggle-group 1.2.2 起;1.1.x 是 group)、本身 tabindex="0" 的 div)→ 焦點不能停在外框
        //(看不到焦點框、方向鍵沒反應、Tab 整組跳過;2026-12-04 cal2 核對必修 F),交給裡面的項目:
        // 焦點停在外框本身、或根本不在新元素裡,都接力。重掛當下群組的項目還沒登記(停靠點全是 -1、外框自己的「聚焦就轉給選中項」
        // 不會發生),所以由這裡直接找:落點 = `lib/roving-list-keyboard.ts` 的 `compositeTabStopOf`(上次停的 → 選中 → 第一個可用項;
        // keyboard-model-canonical.md「列上有小按鈕的一串」X1)。新元素本身是按鈕(分段換成下拉鈕那一向)→ 沒有項目、不動焦點。
        if (document.activeElement === el || !el.contains(document.activeElement)) {
          compositeTabStopOf(el)?.focus({ preventScroll: true })
        }
      } else if (prev?.key === key) { // 換了選項的同一項,新的那支先登記過了,不拿掉它
        // React 先叫舊的 ref(null) 才移除節點:此刻焦點還在它身上
        if (prev.el.contains(document.activeElement)) refocus.current.set(index, prev.el)
        items.current.delete(index)
        untrack(prev.el)
      }
    })
  }
  const registerSingle = (map: typeof triggers, kind: string, group: string, pinned = false) =>
    cached(`${kind}\u0000${group}\u0000${pinned}`, () => (el) => {
      version.current++
      const prev = map.current.get(group)
      if (prev && prev !== el) untrack(prev)
      if (el) { map.current.set(group, el); track(el) } else map.current.delete(group)
      if (map === triggers) pinnedTriggers.current[el && pinned ? 'add' : 'delete'](group)
    })
  const registerTrigger = (group: string = DEFAULT_OVERFLOW_GROUP, options: OverflowCollapseTriggerOptions = {}) =>
    registerSingle(triggers, 'trigger', group, options.pinned)
  const registerDivider = (group: string) => registerSingle(dividers, 'divider', group)

  /** 本 hook 收起來的那幾顆:呼叫端可能照抄一次 `hidden` 時(沒給 `hiddenByProductOnly`),這幾顆身上的不算產品藏的 */
  const foldedByHook = React.useRef(new WeakSet<HTMLElement>())
  const hiddenByProduct = React.useCallback((el: HTMLElement) => el.hidden && el.getAttribute('hidden') !== FOLDED && (hiddenByProductOnly || !foldedByHook.current.has(el)), [hiddenByProductOnly])
  /** 沒給 `hiddenByProductOnly` 時,每一顆看得見的時候是哪一種 `display`(量收起來的那幾顆用) */
  const displayOf = React.useRef(new WeakMap<HTMLElement, string>())
  /** 這一輪不佔位的項目(產品自己寫 `hidden`,或 class 在這個寬度藏起來):不量、不收、不進選單 */
  const absent = React.useRef(new Set<number>())

  /** 這一輪的列由分隔線切成幾段:`line` = 段前面那條(沒交給本 hook 的 = undefined)、`own` = 它用群組名登記時那一組的項目(那一組沒有觸發鈕才有)、
   *  `inside` = 段裡佔位的項目、`fixed` = 段裡還有不會收的東西(沒註冊的子項、具名群組常駐的觸發鈕)。末端的「⋯」不算任何一段的東西。沒有登記分隔線 = 空的 */
  const sections = React.useRef<{ line?: HTMLElement; own: number[]; inside: number[]; fixed: boolean }[]>([])
  /** 這幾顆收起來之後哪幾條線要藏:線的左邊與後面那一段都還有看得見的東西才留(action-bar.spec.md 第五節);用群組名登記的,那一組整組收起也藏 */
  const linesGone = React.useCallback((gone: Set<number>): HTMLElement[] => {
    let before = false
    return sections.current.flatMap(({ line, own, inside, fixed }) => {
      const here = fixed || inside.some((i) => !gone.has(i))
      const drop = !before || !here || (own.length > 0 && own.every((i) => gone.has(i)))
      before ||= here
      return line && drop ? [line] : []
    })
  }, [])

  /** 照一個決定寫回 DOM(收起的項目 / 不需要的觸發鈕 / 孤立的分隔線 → hidden);常駐觸發鈕一律顯示、產品自己藏的不動 */
  const apply = React.useCallback((collapsed: Set<number>) => {
    const shrunk = new Set<string>()
    for (const [i, r] of items.current) {
      if (absent.current.has(i)) {
        if (!hiddenByProduct(r.el)) foldedByHook.current.delete(r.el) // 這時不佔位 = 產品藏的,不再是我們收的:留著的話下次重量會照看得見的樣子算,又回到選單
        continue
      }
      if (collapsed.has(i)) { r.el.setAttribute('hidden', FOLDED); foldedByHook.current.add(r.el); shrunk.add(r.group) }
      else { r.el.hidden = false; foldedByHook.current.delete(r.el) }
    }
    for (const [g, el] of triggers.current) el.hidden = !pinnedTriggers.current.has(g) && !shrunk.has(g)
    const lines = linesGone(collapsed)
    for (const [, el] of dividers.current) el.hidden = lines.includes(el)
  }, [hiddenByProduct, linesGone])

  /** 這一格畫面裡換了幾次樣子 */
  const turns = React.useRef(0)
  /** 攤開 → 量 → 決定 → 寫回;容器量不到寬(還沒排版 / 被藏起來)時照上一次的決定寫回、回 null */
  const measure = React.useCallback(function decideNow(remeasured = false): CollapseDecision | null {
    const active = document.activeElement
    if (active && active !== document.body && active !== holding.current?.active) {
      const opener = [...triggers.current.values()].find((el) => document.getElementById(el.getAttribute('aria-controls') ?? '')?.contains(active))
      holding.current = { active, el: opener ?? active, before: decisionRef.current }
    }
    const container = containerRef.current
    const mounted = [...items.current].filter(([, r]) => r.el.isConnected)
    if (!container) return null
    // probe 已送出、畫面上還不是它:這一輪不量、不定案、不消耗「只試一次」,也不動 DOM(等 probe 畫出來的那一次 layout effect 再量)。
    // StrictMode 掛載時在 probe 重繪之前多跑的那一次 layout effect 就是這一輪:那時量到的是原本的樣子,修前記成另一種 →
    // 兩種同寬、收成圖示省 0px → 直接收進「…」、整顆不見(2026-12-06 BL-277,workspace 回報;閘 action-bar-toolbar-invariant「StrictMode」段)
    if (pendingProbe.current && !sameForms(renderedDecision.current, pendingProbe.current)) return null
    // 旁邊會讓的也在同一排時,先回到收到底的最窄寬再量:不然旁邊沒寫下限的(輸入框)被工具列上次要的寬壓窄,就照壓窄的算
    const asked = container.style.getPropertyValue('--action-bar-min-size')
    if (asked.startsWith('max(')) container.style.setProperty('--action-bar-min-size', bottomOf(container))
    floorInGrid(container)
    onFolded?.(container, 0) // 補的寬也先拿掉:全部攤開加上它,寬自動的表格會把這一欄排得更寬,量完又變窄,一直收放停不下來
    // ① 攤開(觸發鈕轉量尺:絕對定位、看不見;原本的行內樣式記下來,量完放回去)。常駐觸發鈕一律顯示、照常佔位
    absent.current = new Set()
    for (const [i, r] of mounted) {
      if (hiddenByProduct(r.el)) absent.current.add(i)
      else r.el.hidden = false
    }
    const saved = new Map<HTMLElement, [string, string]>()
    for (const [g, el] of triggers.current) {
      el.hidden = false
      if (pinnedTriggers.current.has(g)) continue
      saved.set(el, [el.style.position, el.style.visibility])
      // 直向留在排版裡量(絕對定位會讓它不再撐滿欄寬,字可能折成不同行數、量到的高就不對),下面加總時略過它
      if (orientation === 'horizontal') el.style.position = 'absolute'
      el.style.visibility = 'hidden'
    }
    for (const [, el] of dividers.current) el.hidden = false
    // 外層的寬由內容決定時(依內容寬、直排靠左、表格格子):跟外層要的寬一律是全部攤開、都是原本樣子那麼寬,少掉的那一段由看不見的墊片補(styles/base.css)。
    // 量的這一刻也要補(收起來的已經攤開,只差畫成精簡樣子的那幾顆省下的寬):不補的話外層跟著圖示變窄,同一個寬,畫著字量到放得下、
    // 畫著圖示量到放不下 —— 一打開就只剩圖示,跟會撐開的標題同列時還會兩種來回換、停不下來(React 丟錯,整塊消失)。
    // 只有 `Toolbar`,其他用這支的由旁邊的標題、檔名決定讓多少;兩端對齊的(`justify-between`)多一個墊片會被分到間隔,不補
    const cs = getComputedStyle(container)
    /** 補寬時要扣的間隔(-1 = 這一條不補)。只讀一次、最晚跟著量的那一段讀:收完寫完再讀會逼瀏覽器多算一次樣式 */
    let padGap: number | undefined
    const readPadGap = () => (padGap ??= isToolbar(container) && cs.display.endsWith('flex') && !cs.justifyContent.startsWith('space') ? axis.gap(cs) : -1)
    const pad = (room: number) => {
      const on = room > FIT_EPSILON_PX && readPadGap() >= 0
      container.toggleAttribute(ROOM_ATTR, on)
      if (!on) return
      container.style.setProperty('--action-bar-room', `${room}px`)
      container.style.setProperty('--action-bar-gap', `${readPadGap()}px`)
    }
    // 能換樣子的項目(只剩圖示 / 下拉鈕)此刻畫的是哪一種:畫面上那一個決定,不是已送出的
    const shownCompact = new Set([...renderedDecision.current.iconOnly, ...renderedDecision.current.menu])
    let saving = 0
    for (const [i, r] of mounted) {
      const { full, compact } = formWidths.current.get(i) ?? {}
      if (full && shownCompact.has(i) && !absent.current.has(i)) saving += full.width - (compact?.width ?? axis.outer(r.el))
    }
    pad(saving)
    // 沒註冊、可壓縮的子項一律以下限計(action-bar.spec.md 七「搜尋框 / 標題」可壓縮的項目:先縮到下限,按鈕才收;按鈕收不收不因值的長短而變)——
    //   · 會撐開的(標題列的標題、搜尋框:外層 flex-1):撐開的那一段是剩下的空間,算進去的話收成圖示省下的寬被它吃掉,量到的永遠「放不下」、
    //     放寬也變不回有字(2026-12-04 BL-183 實測:修前從 900px 寬起就一直只剩圖示);
    //   · 會縮、不撐開、宣告了下限的(並排的下拉:`min-w-*`):照它此刻的寬算,放寬時值越長越晚變回有字,值是 `min-w-0` 時永遠「放得下」、
    //     按鈕永遠不收(2026-12-05 BL-183 下游回報:任務詳情那一排的類型 / 狀態下拉)。
    // 同一條路:量的那一刻不撐開、基準寬歸零 → 排出來的寬 = 它的下限。下限沒宣告(`min-width: auto` 又不裁切)= 不會縮到內容以下,照常量。
    // 下限是 0 卻有內容(`min-w-0`、或 `truncate` 沒寫下限)= 會先被擠到看不見 → 標 `data-overflow-floor-missing`(閘 action-bar-toolbar-invariant「會縮的子項」)。
    const registered = registeredElements()
    const atFloor = new Map<HTMLElement, [string, string]>()
    const floors = new Map<HTMLElement, string>()
    const unregistered = new Set<Element>()
    const beside = besideToolbar(container, axis)
    for (const [el, floor] of beside?.floors ?? []) floors.set(el, floor)
    for (const child of Array.from(container.children)) {
      if (registered.has(child)) continue
      unregistered.add(child)
      if (!(child instanceof HTMLElement)) continue
      const style = getComputedStyle(child)
      const grows = parseFloat(style.flexGrow) > 0
      const declaredFloor = axis.floor(style) !== 'auto' || axis.clips(style)
      if (!grows && !(parseFloat(style.flexShrink) > 0 && declaredFloor)) continue
      // 這次以哪個下限計:記下來,下限隨視窗斷點變時拿來比(下方「視窗尺寸變了」)
      floors.set(child, axis.floor(style))
      atFloor.set(child, [child.style.flexGrow, child.style.flexBasis])
      child.style.flexGrow = '0'
      child.style.flexBasis = '0px'
    }
    // 攤開了還是不佔位的(例:`hidden 「2xl:inline-flex」` 在小螢幕)也不收、不進選單。容器自己沒排版時每一顆都不佔位 → 不判(下面 contentW ≤ 0 沿用上一次的決定)
    if (container.getClientRects().length > 0) {
      for (const [i, r] of mounted) if (r.el.getClientRects().length === 0 || (axis.box(r.el) < 0.5 && axis.scroll(r.el) < 0.5)) absent.current.add(i) // 沒排進版面的,寬寫死時 `box` 讀到的還是那個數
    }
    // 呼叫端可能照著收起的名單用 class、樣式又藏一次(沒給 `hiddenByProductOnly`):外面給的寬與視窗都沒變,我們收的那幾顆卻攤不開 → 量的這一刻照它看得見時的樣子攤開。
    // 不然它不算數、名單變短,呼叫端拿掉 class,又放不下、又收,每一格來回一次停不下來。寬或視窗變了照舊當成不佔位:產品用斷點藏的要跟上
    const copied = new Map<HTMLElement, [string, string]>()
    if (!hiddenByProductOnly) {
      const u = used.current
      const settled = u && window.innerWidth === u.viewport && Math.abs(axis.content(container) - u.contentW) <= FIT_EPSILON_PX
      for (const [i, r] of mounted) {
        if (!absent.current.has(i)) displayOf.current.set(r.el, getComputedStyle(r.el).display)
        else if (settled && foldedByHook.current.has(r.el) && displayOf.current.has(r.el)) copied.set(r.el, [r.el.style.display, r.el.style.getPropertyPriority('display')])
      }
      for (const el of copied.keys()) el.style.setProperty('display', displayOf.current.get(el)!, 'important')
      for (const [i, r] of mounted) if (copied.has(r.el)) absent.current.delete(i)
    }
    const records = mounted.filter(([i]) => !absent.current.has(i))
    const indexOf = new Map<Element, number>(records.map(([i, r]) => [r.el, i]))
    const nameOf = new Map<Element, string>([...dividers.current].map(([name, el]) => [el, name]))
    sections.current = nameOf.size ? [{ own: [], inside: [], fixed: false }] : []
    if (nameOf.size) for (const child of Array.from(container.children)) {
      const section = sections.current[sections.current.length - 1]
      const item = indexOf.get(child)
      const name = nameOf.get(child)
      if (name !== undefined) sections.current.push({ line: child as HTMLElement, own: triggers.current.has(name) ? [] : records.filter(([, r]) => r.group === name).map(([i]) => i), inside: [], fixed: false })
      else if (child.hasAttribute('data-action-divider')) sections.current.push({ own: [], inside: [], fixed: false })
      else if (item !== undefined) section.inside.push(item)
      else if (unregistered.has(child) ? child.getClientRects().length > 0 : [...triggers.current].some(([g, el]) => el === child && g !== DEFAULT_OVERFLOW_GROUP && pinnedTriggers.current.has(g))) section.fixed = true
    }
    // ② 量(這一次讀版面就把下面要量的全部排好;一律版面盒 —— lib/layout-box.ts,祖先縮放中也量到不縮放時的寬)
    let contentW = axis.content(container)
    const edges = axis.box(container) - contentW // 同一刻量:下面把觸發鈕放回去之後,寬由內容決定的容器會變
    const viewport = window.innerWidth // 會逼瀏覽器排版,跟著這一段一起讀
    const gap = axis.gap(cs)
    readPadGap()
    /** 沒註冊、照常量的子項:之後它們的寬變了要重量(以下限計的不在裡面 —— 收不收與它們此刻多寬無關) */
    const asIs = new Set<Element>()
    let natural = 0
    let flowCount = 0
    let widest = 0
    for (const child of Array.from(container.children)) {
      const pos = getComputedStyle(child).position
      if (pos === 'absolute' || pos === 'fixed' || saved.has(child as HTMLElement)) continue
      if (unregistered.has(child) && !atFloor.has(child as HTMLElement)) asIs.add(child)
      if (child.getClientRects().length === 0) continue
      const w = axis.outer(child)
      natural += w
      flowCount++
      widest = Math.max(widest, w)
    }
    natural += gap * Math.max(0, flowCount - 1)
    // 外層不准比內容窄的地方(直排靠左、flex 裡沒寫 min-w-0 的那一層),工具列被裡面最寬的那一顆(不折行的 = 剛好全部加起來;更窄 = 外面真的只給這麼多)撐住:這時的寬不是外面給的
    const propped = isToolbar(container) && ((cs.flexWrap === 'nowrap' ? Math.abs(contentW - natural) : contentW - widest) <= FIT_EPSILON_PX || toolbarRowPropped(container, axis))
    /** 旁邊有先讓的:整排多寬(`unfoldedRowW` = 全部攤開時) */
    let rowW = beside ? axis.content(beside.row) : 0
    const unfoldedRowW = rowW
    /** 外面真的給多寬:裡面的先不撐,換成一欄「要的是全部攤開那麼寬、可以縮到沒有」再量一次 —— 跟此刻畫成圖示還是有字無關。只動容器自己,裡面的焦點不會掉 */
    const given = (least?: number) => {
      const { cssText } = container.style
      container.style.cssText = `${cssText};display:grid;gap:0;grid-auto-flow:column;grid-auto-columns:0;grid-template-columns:minmax(0,${natural}px)${least === undefined ? '' : `;min-width:${least}px`}`
      const w = axis.content(container)
      // 整排也在這一刻讀:樣式放回去之後,整排會被攤開的按鈕撐寬(直排靠左)
      if (beside) rowW = axis.content(beside.row)
      container.style.cssText = cssText
      return w
    }
    // 以下限計的子項:下限是 0 卻有內容 = 沒宣告下限(寫回在下方還原那一步,不在讀版面中途寫)
    const floorMissing = new Map<HTMLElement, boolean>()
    for (const [child] of atFloor) floorMissing.set(child, axis.outer(child) < 0.5 && axis.scroll(child) > 0.5)
    // 不佔位的記成 0:它之後出現(產品打開、跨過斷點)寬就變了,才會重量
    const widths = new Map<Element, number>(mounted.filter(([i]) => absent.current.has(i)).map(([, r]) => [r.el, 0]))
    const footprint = (el: HTMLElement) => {
      const w = axis.outer(el)
      widths.set(el, axis.box(el))
      return w + gap
    }
    // 能換樣子的項目:量到的寬記進此刻畫的那一種;另一種沒量過 → 記下來,待會先讓它畫一次(probe)
    const missing: number[] = []
    const formOf = new Map<number, { full: number; compact: number }>()
    for (const [i, r] of records) {
      if (!r.iconOnlyFallback && !r.menuFallback) continue
      const form = shownCompact.has(i) ? 'compact' : 'full'
      const drawn = axis.outer(r.el)
      // 下拉鈕照目前那一項的字自然寬:以最寬那一項留位,收不收就跟此刻選哪一項無關(`menuWidthOf`);多留的這裡補進總寬
      const widest = form === 'compact' && r.menuFallback ? menuWidths.current.get(i) : undefined
      const now = widest ? Math.max(drawn, widest(r.el) + drawn - axis.box(r.el)) : drawn
      natural += now - drawn
      const look = lookOf(r.el)
      const known = formWidths.current.get(i)
      const next: { full?: FormWidth; compact?: FormWidth } = { ...((known?.[form]?.look ?? look) === look && known), [form]: { width: now, look } }
      formWidths.current.set(i, next)
      if (next.full === undefined || next.compact === undefined) missing.push(i)
      // 沒量到的那一種先當作與現在同寬(只在 probe 之後仍量不到時才用得到:等於這一顆不換樣子、也不算省到寬)
      formOf.set(i, { full: next.full?.width ?? now, compact: next.compact?.width ?? now })
    }
    // 群組代表(第七節第 2 條「保留最高頻的按鈕作為群組代表」):有觸發鈕的具名群組裡 priority 最高的那一顆(同值取索引小的 = 最晚收的),
    // 永遠不收 —— 不會收到只剩觸發鈕夾在兩條分隔線之間(第五節「孤立檢查」)。沒有觸發鈕的群組(單一按鈕)與末端溢出(預設群組)沒有代表
    const representativeOf = new Map<string, { i: number; priority: number }>()
    for (const [i, r] of records) {
      if (r.group === DEFAULT_OVERFLOW_GROUP || !triggers.current.has(r.group)) continue
      const best = representativeOf.get(r.group)
      if (!best || r.priority > best.priority || (r.priority === best.priority && i < best.i)) representativeOf.set(r.group, { i, priority: r.priority })
    }
    // 全部攤開、而且都是原本樣子時的總寬:此刻是精簡樣子(只剩圖示 / 下拉鈕)的那幾顆換回原本的寬
    for (const [i] of records) if (shownCompact.has(i) && formOf.has(i)) natural += formOf.get(i)!.full - formOf.get(i)!.compact
    // 收合的每一步(orderCollapseSteps):能收成圖示的先收成圖示、能換成下拉鈕的換成下拉鈕;收進觸發鈕照 priority
    //(群組代表不收進觸發鈕,但可以收成圖示;換成下拉鈕的永遠不收進觸發鈕 —— 分段控制不進溢出,segmented-control.spec.md「規模限制」)
    const labelPriorities = records.filter(([, r]) => r.iconOnlyFallback).map(([, r]) => r.priority)
    const labelMax = labelPriorities.length ? Math.max(...labelPriorities) : -Infinity
    const entries = records.map(([i, r]) => ({ i, r, w: footprint(r.el), form: formOf.get(i), groupRepresentative: representativeOf.get(r.group)?.i === i }))
    const rawSteps: CollapseStep[] = []
    for (const o of entries) {
      if (o.form) rawSteps.push({ kind: o.r.menuFallback ? 'menu' : 'label', i: o.i, group: o.r.group, priority: o.r.priority, key: o.r.priority, reduce: o.form.full - o.form.compact })
      // 能收成圖示的那一顆收進觸發鈕時省下的是「只剩圖示」那個寬
      if (!o.groupRepresentative && !o.r.menuFallback) rawSteps.push({ kind: 'collapse', i: o.i, group: o.r.group, priority: o.r.priority, key: o.form ? Math.max(o.r.priority, labelMax) : o.r.priority, reduce: o.form ? o.form.compact + gap : o.w })
    }
    if (beside) {
      const around = (el: HTMLElement) => axis.outer(el) - axis.box(el)
      beside.px += around(container)
      for (const el of beside.floors.keys()) beside.px += around(el) + beside.gap
      for (const el of beside.fixed) { asIs.add(el); if (el.getClientRects().length) beside.px += axis.outer(el) + beside.gap }
    }
    for (const el of asIs) widths.set(el, axis.box(el))
    const order = orderCollapseSteps(rawSteps)
    const triggerW = new Map<string, number>()
    for (const [g, el] of triggers.current) triggerW.set(g, footprint(el))
    const dividerW = new Map<HTMLElement, number>()
    for (const [, el] of dividers.current) dividerW.set(el, footprint(el))
    if (propped && order.length) contentW = given()
    /** 工具列有多寬可用:旁邊有先讓的 = 它們都縮到下限時 */
    const available = () => beside ? Math.max(contentW, rowW * (1 - beside.percent / 100) - beside.px - edges) : contentW
    for (const [el, [position, visibility]] of saved) { el.style.position = position; el.style.visibility = visibility }
    for (const [el, [display, priority]] of copied) el.style.setProperty('display', display, priority)
    for (const [el, [flexGrow, flexBasis]] of atFloor) {
      el.style.flexGrow = flexGrow
      el.style.flexBasis = flexBasis
      const missing = floorMissing.get(el) === true
      el.toggleAttribute(FLOOR_MISSING_ATTR, missing)
      // 開發期警告(慣例同 select-menu.tsx):同一個元素只警告一次
      if (missing && process.env.NODE_ENV !== 'production' && !warnedFloorMissing.has(el)) {
        warnedFloorMissing.add(el)
        dsDevWarn('overflow-collapse/item-without-min-width', `[useOverflowCollapse] 容器裡沒註冊、可壓縮的子項下限是 0(\`${axis.floorClass}-0\`,或 \`truncate\` 沒寫下限):它會先被擠到看不見,按鈕永遠不收。請寫明確下限 \`${axis.floorClass}-*\`(action-bar.spec.md 七「搜尋框 / 標題」第一列)。`, { detail: el })
      }
    }
    // 沒有寬(藏著、被擠到 0)量不出來 → 留著上一次的。之前量的也作廢:這段時間動作可能增減,回到同一個寬也要重量
    // `Toolbar` 第一次就被旁邊的擠到 0(還沒有最窄寬)除外:每一顆的寬量得到,往下算出最窄寬寫上去、從頭量一次
    if (contentW <= 0 && (!isToolbar(container) || container.style.getPropertyValue('--action-bar-min-size') || !container.getClientRects().length)) { used.current = null; apply(new Set(decisionRef.current.indices)); return null }
    // 另一種樣子還沒量過 → 照上一次的收合、把那幾顆換成另一種樣子畫一次(畫面更新前完成),量到了再決定。
    // 只試一次:畫了仍量不到(呼叫端沒照 iconOnlyIndices 畫)就照現在的寬決定,不無限重畫
    if (missing.length && !pendingProbe.current) {
      apply(new Set(decisionRef.current.indices))
      const probe = new Set(shownCompact)
      for (const i of missing) { if (probe.has(i)) probe.delete(i); else probe.add(i) }
      const menuItems = new Set(records.filter(([, r]) => r.menuFallback).map(([i]) => i))
      const sorted = [...probe].sort((a, b) => a - b)
      pendingProbe.current = { ...decisionRef.current, iconOnly: sorted.filter((i) => !menuItems.has(i)), menu: sorted.filter((i) => menuItems.has(i)) }
      return pendingProbe.current
    }
    pendingProbe.current = null
    // ③ 決定:預先算好「做完前 k 步」時的內容寬與觸發鈕寬(k = 0…n)
    const linesW = (gone: Set<number>) => linesGone(gone).reduce((sum, el) => sum + (dividerW.get(el) ?? 0), 0)
    const gone = new Set<number>()
    const contentAt = [natural - linesW(gone)]
    const triggerAt = [0]
    const opened = new Set<string>()
    let content = natural
    for (const o of order) {
      // 收成只剩圖示 / 換成下拉鈕:少掉「原本 − 精簡」的寬,不出觸發鈕
      content -= o.reduce
      let trigger = triggerAt[triggerAt.length - 1]
      if (o.kind === 'collapse') {
        gone.add(o.i)
        // 第一個收進這一組時才多出它的觸發鈕;常駐觸發鈕本來就在(已算進全部攤開的寬)
        if (!opened.has(o.group) && triggerW.has(o.group) && !pinnedTriggers.current.has(o.group)) trigger += triggerW.get(o.group)!
        opened.add(o.group)
      }
      // 藏起來的分隔線(apply 同一條)不佔位
      contentAt.push(content - linesW(gone))
      triggerAt.push(trigger)
    }
    // 收到底還要多寬(收不掉的固定鈕、群組代表、觸發鈕、分隔線、間距加起來;全部攤開更窄就照攤開的)。跟容器此刻多寬無關,不會來回跳。
    // 寫給 Toolbar 當最窄寬:旁邊的欄位起始寬加起來已經滿的時候,由它們讓(toolbar.tsx);其他用這支的元件由標題、搜尋框讓,不寫。
    // 這個數字變了,容器就可能跟著變寬 → 從頭量一次,只重來一次
    // 旁邊有先讓的:最窄 = 按鈕全部有字的寬,或整排扣掉旁邊的下限,取小的。寫成算式 = 之後那一排變寬變窄都由瀏覽器算
    const bottom = `${Math.ceil(Math.min(...contentAt.map((content, n) => content + triggerAt[n])) + edges)}px`
    const least = beside ? `max(${bottom}, min(${Math.ceil(edges + contentAt[0])}px, ${100 - beside.percent}% - ${beside.px}px))` : bottom
    if (!remeasured && isToolbar(container) && bottomOf(container) !== bottom) {
      container.style.setProperty('--action-bar-min-size', bottom)
      return decideNow(true)
    }
    if (beside) container.style.setProperty('--action-bar-min-size', least)
    const stepsAt = (available: number) => decideCollapsedCount({
      count: order.length,
      available,
      contentWidth: (n) => contentAt[n],
      triggerWidth: (n) => triggerAt[n],
    })
    // ④ 寫回(收進觸發鈕的直接寫 hidden;只剩圖示 / 下拉鈕的由呼叫端照 iconOnlyIndices / menuIndices 畫)
    const fold = (k: number, available: number): CollapseDecision => {
      const done = order.slice(0, k)
      const doneOf = (kind: CollapseStep['kind']) => done.filter((o) => o.kind === kind).map((o) => o.i).sort((a, b) => a - b)
      const indices = doneOf('collapse')
      apply(new Set(indices))
      // 為什麼要補:見上方 `onFolded`
      const room = contentAt[0] - contentAt[k] - triggerAt[k]
      pad(room)
      onFolded?.(container, Math.max(0, room))
      const groupOf = new Map<number, string>()
      for (const o of done) if (o.kind === 'collapse') groupOf.set(o.i, o.group)
      // 收完仍放不下:做完 k 步之後(k 可能已是全部)工具列仍比容器寬
      const overflowsAfterCollapse = contentAt[k] + triggerAt[k] > available + FIT_EPSILON_PX
      return { indices, groupOf, iconOnly: doneOf('label').filter((i) => !indices.includes(i)), menu: doneOf('menu'), overflowsAfterCollapse }
    }
    let k = stepsAt(available())
    /** 做完 n 步的樣子就是現在這個樣子 */
    const same = (n: number) => {
      const { indices, iconOnly, menu } = decisionRef.current
      return order.every((o, i) => o.kind === 'collapse' ? i < n === indices.includes(o.i) : indices.includes(o.i) || i < n === (iconOnly.includes(o.i) || menu.includes(o.i)))
    }
    // 要換樣子了才多量一次,以它為準:整排被按鈕加標題的下限撐住時,分到的寬跟此刻畫的是圖示還是字有關,照它換就會兩種來回換、停不下來(React 丟錯,整塊消失)。
    // 這一次量到的跟畫什麼無關 → 換過去之後再量,不是一樣就是再得到同一個答案。沒有要換就不多量,拖寬不變慢
    if (isToolbar(container) && !propped && !same(k)) {
      const w = given()
      if (w > 0) { contentW = w; k = stepsAt(available()) }
    }
    // 外層的寬由內容決定、又沒有上限時,那一排的最窄 = 標題整句字(不是它的下限)+ 畫出來最寬的那一顆,畫太寬整排就凸出去。
    // 要換樣子時先問一次「畫這麼寬會不會把整排撐寬」,會就多收幾步,到不撐為止。全部攤開都沒撐寬過的(大多數)不必問
    if (beside && k < order.length && (propped || !same(k)) && unfoldedRowW > rowW + FIT_EPSILON_PX) {
      const was = rowW
      const drawn = (n: number) => {
        const w = new Map(entries.map((o) => [o.i, o.form ? o.form.full : o.w - gap]))
        for (const o of order.slice(0, n)) { if (o.kind === 'collapse') w.delete(o.i); else w.set(o.i, (w.get(o.i) ?? 0) - o.reduce) }
        return Math.max(0, ...w.values())
      }
      given(drawn(k) + edges)
      const most = drawn(k) - (rowW - was)
      if (rowW > was + FIT_EPSILON_PX) while (k < order.length && drawn(k) > most + FIT_EPSILON_PX) k++
      rowW = was
    }
    // 同一格畫面裡換了好幾次還沒停(例:兩條工具列並排,各自照對方此刻的樣子決定)→ 這一格只准往收的方向換,不放回來;下一格從頭算
    if (turns.current > 3) for (let n = k + 1; n <= order.length; n++) if (same(n)) { k = n; break }
    const next = fold(k, available())
    const spills = toolbarRowSpills(container, axis)
    const followsOutsideNow = () => records.some(([, r]) => followsOutside(r.el))
    const tabled = roomOf && !formOf.size && !followsOutsideNow()
    const looks: CollapseTable['looks'] = new Map()
    const note = () => { for (const el of [...registeredElements()] as HTMLElement[]) if (el.hidden && !looks.has(el)) looks.set(el, hiddenLookOf(el)) }
    if (tabled) note()
    // 工具列自己變寬變窄、收的還是一樣多 → 不必攤開重量(拖寬時每一步都攤開,一頁十條就頓)。只算寬跟收幾顆無關的:旁邊沒有先讓的、沒有會換樣子的、
    // 收好之後跟攤開量的一樣寬(被按鈕撐住的,攤開會比較寬);收著的那幾顆看不到寬,會跟著外層的寬變的也不算。
    // 沒有比最寬的那一顆寬、離要變的邊界不到 0.05px 的照舊重量。
    // 做得到:拖的每一步都跟直接在那個寬打開一樣 —— 拖視窗、跨斷點、容器查詢、外層換 class、屬性、樣式都算。
    // 做不到:樣式表自己換掉,或靠外層自己與旁邊元素的狀態(`:hover`、`:focus-within`、`:has()`、`+`、`~`)去藏、去改收著的那幾顆 —— 沒有人通知,
    // 拖的途中可能少露一顆或多一顆「⋯」,不會凸出去,停手 0.15 秒(`SETTLED_MS`)後對回來
    const steady = hiddenByProductOnly && isToolbar(container) && !beside && !formOf.size && !propped && !spills
      && Math.abs(axis.content(container) - contentW) <= FIT_EPSILON_PX && !followsOutsideNow()
      && ([...registeredElements()] as HTMLElement[]).every((el) => !el.hidden || hiddenLookOf(el) !== null) && !inQueryContainer(container)
    const still = steady ? (w: number) => w > widest + FIT_EPSILON_PX && stepsAt(w - 0.05) === k && stepsAt(w + 0.05) === k
      && contentAt[k] + triggerAt[k] > w + FIT_EPSILON_PX === next.overflowsAfterCollapse : null
    // 量的時候是收到底的最窄寬,比有沒有變寬的要記寫回以後這個
    if (beside) { contentW = axis.content(container); for (const el of beside.floors.keys()) asIs.add(el) }
    used.current = { contentW, widths, floors, unregistered, gap, spills, beside, viewport, holds: (w) => stepsAt(w) === k, still, table: tabled ? { k, stepsAt, sizeAt: (n) => contentAt[n] + triggerAt[n], fold, looks, note } : null }
    watch(asIs, registered)
    // 或(`Toolbar`)整排仍比上一層寬
    return spills ? { ...next, overflowsAfterCollapse: true } : next
  }, [apply, axis, hiddenByProduct, hiddenByProductOnly, linesGone, onFolded, orientation, registeredElements, roomOf, watch])

  /** 看每一顆的內容與樣子變了沒的那一支(下面 `relabeled`) */
  const contentWatch = React.useRef<{ observer: MutationObserver; reread: (records: MutationRecord[]) => void } | null>(null)
  /** 量、收、寫回;自己寫的那幾筆當場取走,監看的那一支只會看到產品改的。量之前就在排隊的照原本的時機交給它 */
  const unseen = React.useCallback(<T,>(write: () => T): T => {
    const w = contentWatch.current
    const before = w?.observer.takeRecords()
    const next = write()
    w?.observer.takeRecords()
    if (before?.length) queueMicrotask(() => { if (contentWatch.current === w) w?.reread(before) })
    return next
  }, [])
  const decide = React.useCallback((): CollapseDecision | null => unseen(() => measure()), [measure, unseen])

  /**
   * 定案之後,握著焦點的那一顆不見了 → 焦點交給接替它的那一顆,不掉到 body;焦點還在、或已經在別處的不動:
   * 項目被收起來 → 收它的觸發鈕;觸發鈕不見了(全部放得下)→ 這次放回來的第一顆,停用的跳過;一顆都沒放回來(項目被拿掉)→ 同一組最靠近它的那一顆。
   */
  const handOver = React.useCallback(() => {
    const held = holding.current
    holding.current = null
    if (!held || (document.activeElement !== document.body && document.activeElement !== held.active)) return
    const { indices, groupOf } = decisionRef.current
    const folded = indices.find((i) => items.current.get(i)?.el.contains(held.el))
    if (folded !== undefined) return triggers.current.get(groupOf.get(folded) ?? DEFAULT_OVERFLOW_GROUP)?.focus({ preventScroll: true })
    const gone = [...triggers.current].find(([, el]) => el === held.el && el.hidden)
    if (!gone) return
    const shown = [...items.current].filter(([, r]) => r.group === gone[0] && !r.el.hidden)
      .sort(([, a], [, b]) => (a.el.compareDocumentPosition(b.el) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))
    const wasFolded = ([i]: [number, CollapseItemRecord]) => held.before.indices.includes(i)
    for (const [, { el }] of [...shown.filter(wasFolded), ...shown.filter((item) => !wasFolded(item)).reverse()]) {
      (compositeTabStopOf(el) ?? el).focus({ preventScroll: true })
      if (el.contains(document.activeElement)) return
    }
  }, [])

  /** 當場重畫之前叫:先不看,下一格再接著看(由下面看尺寸的那一段接上) */
  const rest = React.useRef(() => {})
  const commit = React.useCallback((next: CollapseDecision | null, sync: boolean) => {
    if (!next) return
    const prev = decisionRef.current
    const same = prev.overflowsAfterCollapse === next.overflowsAfterCollapse
      && sameIndices(prev.indices, next.indices)
      && prev.indices.every((v) => prev.groupOf.get(v) === next.groupOf.get(v))
      && sameForms(prev, next)
    if (same) return handOver()
    decisionRef.current = next
    if (!turns.current++) requestAnimationFrame(() => { turns.current = 0 })
    if (sync) { rest.current(); flushSync(() => setDecision(next)) }
    else setDecision(next)
  }, [handOver])

  // 掛載與註冊有變時:畫面更新前量、收、定案(layout effect 裡的 setState 在同一次畫面更新前同步重繪)
  useLayoutEffect(() => {
    // 這次提交到畫面上的是哪一個決定(本次 render 的 decision;StrictMode 多跑的那一次也是同一個 render,畫面也還是它)
    renderedDecision.current = decision
    // 換樣子重掛的那一顆在這之前(子項的 ref 先接上)已經拿回焦點;還留著的是真的卸載的項目,不留給之後同索引的新項目
    refocus.current.clear()
    // 剛送出 probe(另一種樣子畫好了)→ 一定重量,不看 version
    if (decidedVersion.current === version.current && !pendingProbe.current) return handOver()
    decidedVersion.current = version.current
    commit(decide(), false)
  })

  // 之後的重算:寬度變了(容器變寬變窄、項目換字、字型載入)才重量
  useLayoutEffect(() => {
    const container = containerRef.current
    if (!container || typeof ResizeObserver === 'undefined') return
    const row = rowOf?.(container)
    let rowSize = row ? axis.content(row) : 0
    let settled = 0
    const stale = (entry: ResizeObserverEntry): boolean => {
      const u = used.current
      if (!u) return true
      const t = entry.target
      if (t === row) {
        const was = rowSize
        rowSize = axis.observedContent(entry)
        return differs(rowSize, was)
      }
      if (t === container) {
        const now = axis.observedContent(entry)
        if (!differs(now, u.contentW)) return false // 量不出數字的也不重量
        clearTimeout(settled)
        if (!u.still?.(now) || toolbarRowPropped(container, axis)) return true
        u.contentW = now
        // 停手之後照舊攤開量一次(還在拖就往後延):沒有人通知的那幾種(見 `steady` 上面的「做不到」)這時對回來
        settled = window.setTimeout(measure, SETTLED_MS)
        return false
      }
      // 工具列停在最窄寬時自己不再變窄,整排放不放得下要看上一層;不折行、剛好跟按鈕加起來一樣寬的也是(直排靠左):上一層變窄了,它凸出去、寬不變
      if (t === container.parentElement) return toolbarRowSpills(container, axis) !== u.spills || (!decisionRef.current.overflowsAfterCollapse && (axis.box(container) > axis.content(t) + FIT_EPSILON_PX || toolbarRowPropped(container, axis)))
      // borderBoxSize 本身就是版面值(不受 transform 影響);舊瀏覽器沒給時同樣量版面盒
      const now = axis.observedBox(entry) ?? axis.box(t)
      if (watched.current.has(t)) {
        // 沒註冊的子項可能在放不下時被擠窄:攤開量的寬與平常的寬不一定相同,所以跟「上次看到的」比,第一次回報才跟量到的比
        const seen = watched.current.get(t) ?? u.widths.get(t)
        watched.current.set(t, now)
        const changed = seen === undefined || differs(now, seen)
        // 同一排先讓的:按鈕都放得下時它撐開、縮小都不用重量,除非整排放不下了(下限變大);收著的時候它應該就是下限那麼寬
        const floor = u.beside?.floors.get(t as HTMLElement)
        if (!changed || floor === undefined) return changed
        const { indices, iconOnly, menu } = decisionRef.current
        return indices.length + iconOnly.length + menu.length ? !floor.endsWith('%') && differs(now, parseFloat(floor)) : overflowsRow(container, axis)
      }
      const was = u.widths.get(t)
      // 自己收起來的不算變;產品剛把它藏起來的要重量(少佔一顆的寬,別的可能放得回來)
      if ((t as HTMLElement).hidden) return Boolean(was) && hiddenByProduct(t as HTMLElement) && [...items.current.values()].some((r) => r.el === t)
      return was === undefined || differs(now, was)
    }
    const measure = () => commit(decide(), true)
    /**
     * 只有列變寬變窄 → 照上次量到的寬算收幾顆,不攤開。這一段只讀(版面還沒被誰改過,不會逼瀏覽器重排);要改的回傳出來,等大家都算完才寫。
     * 表可能不準的(有一顆變寬、密度、斷點、字型、看不到寬的那幾顆換了樣子、離要變的邊界不到 0.05px)照舊攤開重量;焦點在裡面或「⋯」開著的也是,重畫才會當場做完。
     */
    const plan: RowPlan = (entries) => {
      const u = used.current
      const wasRow = rowSize
      let size: number | undefined
      const changed = entries.filter((entry) => {
        if (entry.target !== container) return stale(entry) && entry.target !== row
        size = axis.observedContent(entry)
        return false
      })
      if (!u || changed.length) return measure
      const { table } = u
      const folded = decisionRef.current.indices.length > 0
      const kept = size === undefined || Math.abs(size - (folded && table ? table.sizeAt(table.k) : u.contentW)) <= FIT_EPSILON_PX
      // 一顆都沒收:自己沒變窄就還放得下。收著的:列沒變、自己還是收好的那麼寬就不必算
      if (kept && (!folded || Math.abs(rowSize - wasRow) <= FIT_EPSILON_PX)) return
      if (!table || ([...registeredElements()] as HTMLElement[]).some((el) => { const look = el.hidden && hiddenLookOf(el); return look === null || (look && look !== table.looks.get(el)) })) return measure
      const available = folded ? roomOf!(container) : size!
      const k = table.stepsAt(available - 0.05)
      if (!(available > 0) || k !== table.stepsAt(available + 0.05)) return measure
      const contentW = k ? available : Math.min(available, table.sizeAt(0))
      if (k === table.k && table.sizeAt(k) > available + FIT_EPSILON_PX === decisionRef.current.overflowsAfterCollapse) { u.contentW = contentW; return }
      if (container.contains(document.activeElement) || menuOpen()) return measure
      return () => {
        // 收放會改到列的高:這一輪先不看列,下一格再接著看(同下面 rest)
        ro.unobserve(row!)
        cancelAnimationFrame(resume)
        resume = requestAnimationFrame(() => ro.observe(row!))
        table.k = k
        u.contentW = contentW
        decisionRef.current = unseen(() => table.fold(k, available))
        // 畫面這就對了;React 那一次重畫只改「⋯」選單裡列誰,選單關著,不必搶在這一格做完
        setDecision(decisionRef.current)
        return table.note
      }
    }
    const ro: Watcher = row && roomOf ? watchTogether(plan) : new ResizeObserver((entries) => {
      // 每一筆都要看過(stale 會記下看到的寬),不能找到一筆就停
      if (entries.filter(stale).length) measure()
    })
    let resume = 0
    // 當場收的是同一層的鄰居,會折行的容器自己的高也跟著變:瀏覽器這一輪送不出這些變化,會往頁面丟「ResizeObserver loop」錯誤。
    // 照樣畫面更新前收好,收之前先不看、下一格再接著看(接回來時每一個都會再比一次,漏不掉)
    rest.current = () => {
      ro.disconnect()
      observer.current = null
      cancelAnimationFrame(resume)
      resume = requestAnimationFrame(observeAll)
    }
    const observeAll = () => {
      observer.current = ro
      ro.observe(container)
      if (row) ro.observe(row)
      if (container.parentElement && isToolbar(container)) ro.observe(container.parentElement)
      for (const el of [...registeredElements(), ...watched.current.keys()]) ro.observe(el, { box: 'border-box' })
    }
    observeAll()
    // `Toolbar` 那一排被自己的按鈕撐住時,外面再變窄變寬,它和那一排的寬都不變:往外一層一層看裡面那層有沒有凸出外面那層,凸出多少變了才重量。
    // 看到還有空的那一層為止;那一層被擠到只剩 2px 的空,就再往外看。
    // 不用 ResizeObserver 看它們:它們的高跟著裡面任何東西變,瀏覽器那一輪送不完,會往頁面丟「ResizeObserver loop」錯誤
    const outside: IntersectionObserver[] = []
    const watchOutside = (measured = false) => {
      for (const io of outside.splice(0)) io.disconnect()
      if (!isToolbar(container) || typeof IntersectionObserver === 'undefined') return
      for (let el = container.parentElement, outer = el && outerOf(el), roomy = false; el && outer && !roomy; el = outer, outer = outerOf(el)) {
        const inner = el
        const root = outer
        const over = () => axis.box(inner) - axis.content(root)
        const free = (roomy = over() < -2)
        const cs = getComputedStyle(root)
        // 左右各往內縮 2px:裡面那層碰到邊就回報,不等它凸出去
        const inset = (side: 'Left' | 'Right') => `${-2 - Math.ceil(parseFloat(cs[`padding${side}`]) + parseFloat(cs[`border${side}Width`]))}px`
        /** 上次量的時候凸出多少、量到什麼。畫面剛出來時不能先記:那一刻可能還在試量的樣子,不是最後的 */
        let last = measured ? { over: over(), used: used.current } : null
        const io = new IntersectionObserver(() => {
          const now = over()
          const before = decisionRef.current
          const u = used.current
          // 分到的寬最多跟著外面少(多)這麼多;這樣算還是收一樣多,就不用攤開重量(左右捲:一點都沒變)
          const same = u && last?.used === u && u.holds(u.contentW - now + last.over)
          // 還凸出:要重量,除非已經收到底、又沒有變寬。不凸出了:上次凸出的,可能有位置放回來
          const again = !same && (now > FIT_EPSILON_PX ? (!before.overflowsAfterCollapse || (!!last && now < last.over)) && toolbarRowPropped(container, axis) : !!last && last.over > FIT_EPSILON_PX)
          if (again) measure()
          // 換了樣子、或那一層沒空了,才從頭看;都沒有就不再量
          if (decisionRef.current !== before || (free && now >= -2)) watchOutside(again)
          else if (again || (!last && before.overflowsAfterCollapse)) last = { over: now, used: used.current }
        }, { root, rootMargin: `999999px ${inset('Right')} 999999px ${inset('Left')}`, threshold: OUTSIDE_STEPS })
        io.observe(inner)
        outside.push(io)
      }
    }
    watchOutside()
    // 直屬子項增減:多一顆沒註冊的自訂動作時沒有人的寬變、也沒有 registerItem;有註冊的由上面的 layout effect 量過了 → 版本相同就不重算
    const mo = new MutationObserver(() => {
      const now = Array.from(container.children)
      const registered = registeredElements()
      const others = now.filter((el) => !registered.has(el))
      const was = used.current?.unregistered
      if (decidedVersion.current === version.current && was && others.length === was.size && others.every((el) => was.has(el))) return
      decidedVersion.current = version.current
      measure()
    })
    mo.observe(container, { childList: true })
    // 同一排多了、少了一個,或旁邊的換了下限、變成不能縮:工具列與它們此刻的寬可能都不變,看尺寸看不出來。
    // 沒有要讓的就不重量 —— 兩條工具列並排時也是,不然量的時候寫的樣式會讓兩條互相叫個不停
    const beside = isToolbar(container) ? container.parentElement : null
    const rowMo = new MutationObserver((records) => {
      if (records.some(({ type }) => type === 'childList')) watchRow()
      if (used.current?.beside || besideToolbar(container, axis)) measure()
    })
    const watchRow = () => {
      rowMo.disconnect()
      if (!beside) return
      rowMo.observe(beside, { childList: true })
      for (const el of Array.from(beside.children)) if (el !== container) rowMo.observe(el, { attributeFilter: ['class', 'style'] })
    }
    watchRow()
    // 列裡別的字變了(檔案大小變短、上傳中的 % 不見了):收起來的可能放得回去,而容器與列都沒變寬;容器自己的由下面那一段看。
    // 一顆都沒收、容器也沒被擠窄 → 不用重量(上傳中的 % 一直在變,不讓每張卡都白量一次)。被擠窄了就在這裡收,不等上面看尺寸那一段:
    // 那時才收,同一列的鄰居跟著變,瀏覽器那一輪送不完,會往頁面丟「ResizeObserver loop」錯誤。只讀不寫,好幾張卡一起變時排版只算一次
    const squeezed = () => !used.current || differs(axis.content(container), used.current.contentW)
    const rowText = new MutationObserver((records) => {
      if (records.some(({ target }) => !container.contains(target)) && (decisionRef.current.indices.length || squeezed())) measure()
    })
    if (row) rowText.observe(row, { subtree: true, childList: true, characterData: true })
    // 收起來的、只剩圖示的那幾顆換了字(收起來的還有:產品換它的 class、樣式、`hidden`):前者不佔位、後者畫面上沒有字,ResizeObserver 都看不到 → 自己看內容,變了就在下一格畫面之前重量
    //(BL-1223 修前:字變短、放得下了也留在「⋯」裡)。只剩圖示的那一顆換的是讀屏名稱:原本樣子的寬跟著作廢,重畫一次再量。
    let recheck = 0
    // 選單開著時收合,選單跟著變高變矮;看著選單外框的是 Floating UI,那一層比工具列淺 → 在尺寸通知裡收,瀏覽器那一輪送不完,會往頁面丟錯誤。
    // 所以選單開著時,每一格開頭先比一次、變了就收:尺寸通知在這之後才送,照樣同一格畫好(同 Floating UI autoUpdate 的 `animationFrame`)
    // 只認「⋯」自己的選單:工具列裡一直展開著的開關(例:側欄開關)不會跟著收合變,不能讓它每一格白跑
    let ahead = 0
    let seen = ''
    const sizes = () => [axis.content(container), ...[...registeredElements(), ...watched.current.keys()].map(axis.box)].join()
    const whileOpen = () => {
      cancelAnimationFrame(ahead)
      if (!menuOpen()) { seen = ''; return }
      if (seen && seen !== sizes()) measure()
      seen = sizes()
      ahead = requestAnimationFrame(whileOpen)
    }
    whileOpen()
    // 等著的下拉鈕(`staleForms`):選單關了、收起動畫跑完、焦點還回鈕上之後才重畫,焦點就跟著換到新的那一種樣子
    let closing = 0
    const remeasureClosed = () => {
      cancelAnimationFrame(closing)
      let gone = 0
      const wait = () => {
        const ready = [...staleForms.current].filter(([, { el }]) => el.getAttribute('aria-expanded') !== 'true')
        if (!ready.length) return
        gone = ready.some(([, { menu }]) => menu && document.getElementById(menu)) ? 0 : gone + 1
        if (gone < 3) { closing = requestAnimationFrame(wait); return }
        for (const [i] of ready) { staleForms.current.delete(i); formWidths.current.delete(i) }
        measure()
      }
      wait()
    }
    const reread = (records: MutationRecord[]) => {
      const { indices, iconOnly } = decisionRef.current
      let changed = false
      for (const { target, oldValue, attributeName } of records) {
        if (attributeName === 'aria-expanded') { whileOpen(); remeasureClosed(); continue }
        if (indices.some((i) => items.current.get(i)?.el.contains(target))) changed = true
        const i = attributeName === 'aria-label' && oldValue ? iconOnly.find((n) => items.current.get(n)?.el === target) : undefined
        const label = (target as Element).getAttribute?.('aria-label')
        if (i === undefined || !label || label === oldValue) continue // 沒有字 ↔ 有字 = 換樣子,不是換字
        formWidths.current.set(i, { ...formWidths.current.get(i), full: undefined })
        changed = true
      }
      if (!changed || recheck) return // 排了就等那一次:收著的那一顆裡有東西每格都在動時,取消重排會永遠輪不到
      recheck = requestAnimationFrame(() => { recheck = 0; measure() })
    }
    const relabeled = new MutationObserver(reread)
    contentWatch.current = { observer: relabeled, reread }
    relabeled.observe(container, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: hiddenByProductOnly ? ['aria-label', 'aria-expanded', 'class', 'style', 'hidden'] : ['aria-label', 'aria-expanded'], attributeOldValue: true })
    // 外層換了 class、屬性、樣式,收著的那幾顆可能跟著換寬、藏起來,從這裡看不到 → 記著的寬不能再用,下一次變寬變窄照舊攤開重量。只改外層自己寬高的不算
    const outerLook = new MutationObserver((records) => {
      const first = new Map<string, Map<Node, string | null>>()
      for (const { target, attributeName, oldValue } of records) {
        const of = first.get(attributeName!) ?? new Map<Node, string | null>()
        if (!of.has(target)) first.set(attributeName!, of.set(target, oldValue))
      }
      const changed = [...first].some(([name, of]) => [...of].some(([el, was]) => {
        const now = (el as Element).getAttribute(name)
        return name === 'style' ? styleBeyondSize(was) !== styleBeyondSize(now) : was !== now
      }))
      if (changed && used.current) used.current.still = null
    })
    if (hiddenByProductOnly && isToolbar(container)) {
      outerLook.observe(container, { attributeFilter: ['class'], attributeOldValue: true })
      for (let el = container.parentElement; el; el = el.parentElement) outerLook.observe(el, { attributes: true, attributeOldValue: true })
    }
    // 標題的下限隨視窗斷點變(例 `「min-w-30」 「md:min-w-40」`):跨過斷點時容器可能不變寬窄(固定寬、被側欄撐住),項目也沒變,
    // ResizeObserver 不會叫 —— 視窗尺寸變了就直接比對下限本身,變了才重量(2026-12-04 BL-183 實測:修前停在舊的那一階 ——
    // 跨到下限較大的一側,標題被撐到新下限、列溢出;跨到下限較小的一側,多收、放不回去;閘 action-bar-toolbar-invariant「標題列」斷點案)
    // 間距也一樣:換了間距(產品的 class、密度、斷點),容器與每一顆的寬都沒變(BL-1316)
    // 收起來的也一樣:它在這個視窗寬出不出現、多寬(例 `「max-sm:hidden」`)都看不到。列也變了寬的(檔案卡)由看尺寸的那一段量,不量兩次
    const forget = () => { if (used.current) used.current.table = null }
    const stopFonts = roomOf && onFontsLoaded(forget)
    const stopSpacing = watchSpacing(beside ? [container, beside] : [container], () => {
      forget()
      const u = used.current
      if (!u) return
      const crossed = () => hiddenByProductOnly && decisionRef.current.indices.length > 0 && window.innerWidth !== u.viewport && !(row && differs(axis.content(row), rowSize))
      // 整排換成可折行(或換回來):有沒有要讓的跟著變,也要重量
      if (axis.gap(getComputedStyle(container)) !== u.gap || !u.beside !== !besideToolbar(container, axis) || (u.beside && axis.gap(getComputedStyle(u.beside.row)) !== u.beside.gap) || floorsChanged(u.floors, axis) || crossed()) measure()
    })
    return () => { clearTimeout(settled); outerLook.disconnect(); cancelAnimationFrame(resume); cancelAnimationFrame(recheck); cancelAnimationFrame(ahead); cancelAnimationFrame(closing); ro.disconnect(); stopFonts?.(); mo.disconnect(); rowMo.disconnect(); rowText.disconnect(); relabeled.disconnect(); contentWatch.current = null; observer.current = null; for (const io of outside) io.disconnect(); stopSpacing() }
  }, [axis, commit, decide, hiddenByProduct, hiddenByProductOnly, registeredElements, roomOf, rowOf, unseen])

  const overflowIndicesOf = React.useCallback(
    (group: string = DEFAULT_OVERFLOW_GROUP) => decision.indices.filter((i) => decision.groupOf.get(i) === group),
    [decision]
  )

  return {
    containerRef: containerRef as React.RefObject<C>,
    registerItem,
    registerTrigger,
    registerDivider,
    overflowIndices: decision.indices,
    hasOverflow: decision.indices.length > 0,
    iconOnlyIndices: decision.iconOnly,
    menuIndices: decision.menu,
    overflowIndicesOf,
    overflowsAfterCollapse: decision.overflowsAfterCollapse,
  }
}
