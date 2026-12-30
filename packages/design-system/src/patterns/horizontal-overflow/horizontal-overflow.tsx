/**
 * @internal — DS-internal primitive module(2026-05-23 per `packages/design-system/ds-canonical/rules/ui-development.md` Public vs Internal canonical)。
 * end-user app 直接 import 無 functioning UI;由 Tabs / ChipGroup 等 DS 元件 wrap 消費 hook + helper components。
 */
import * as React from 'react'
import { useLayoutEffect } from '@/design-system/hooks/effects'
import { inStep, ownSizes } from '@/design-system/lib/in-step'
import { watchChildSizes } from '@/design-system/lib/watch-child-sizes'
import { smoothUnlessReduced } from '@/design-system/lib/scroll-behavior'
import { pointerPressActive } from '@/design-system/lib/pointer-focus-guard'
import { isStrayRepeat } from '@/design-system/lib/press-run'
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/design-system/components/Button/button'
import { useComposedRefs } from '@/design-system/lib/compose-refs'
import { named } from '@/design-system/lib/named-component'
import { useI18nLabels } from '@/design-system/lib/i18n/i18n-context'
import {
  useOverlaidScrollEdges,
  useScrollEdges,
  useOverflowIndices,
} from '@/design-system/hooks/use-overflow-items'

/**
 * Horizontal Overflow — canonical primitives + helpers
 *
 * 詳細設計原則與消費規則見 `horizontal-overflow.spec.md`。
 *
 * ── 核心規則 ──
 * 所有 horizontal overflow 的 affordance 一律是 `<Button variant="text" size="sm" iconOnly>`。
 * 無論內容是 Tab、Chip 還是縮圖列,overflow trigger 永遠同一套(Steps 與 SegmentedControl 不捲,見 spec「消費者清單」)。
 * 這是工具層,跟業務層(內容)解耦,不該跟內容爭視覺重量。
 *
 * ── 為什麼存在 ──
 * 過去 Tabs 和 Chip 兩邊各自 copy-paste `ScrollArrow` / `buildFadeMask` / 常數,
 * 導致 Chip menu trigger 漂移成 chip-shape(違反 mental model)。本 module 是
 * single source of truth,消除複製帶來的漂移空間。
 */

// ── Constants ─────────────────────────────────────────────────────────────

/** Fade mask 漸變寬度(px)*/
// code-quality-allow: dead-export — public constant — DS API surface,consumer 可引(即使當前 internal-only)
export const FADE_WIDTH = 16

/**
 * Scroll arrow(`OverflowScrollArrow`)的按鈕尺寸與它的寬 —— 同一個來源。
 * 箭頭 = `<Button size={ARROW_BUTTON_SIZE} iconOnly>`,iconOnly 是正方形(寬 = 高 = `--field-height-<size>`),
 * 跟著密度走:md 28 / lg 32(tokens/uiSize/uiSize.css)。遮罩的預留寬(`buildFadeMask` 的 reserveArrowWidth)與
 * 「選到就露出來」的遮擋寬(`useRevealSelected` 的 reserveArrowWidth)都傳 `ARROW_BUTTON_WIDTH_CSS`,不另寫數字。
 * 2026-12-17(BL-632 同族):原本是寫死的 `ARROW_BUTTON_WIDTH = 32`(lg 的值),md 時箭頭內緣外先多 4px 全透明才接淡出,
 * 內容在離箭頭 4px 處就看不見 —— 拿固定數字代替箭頭實際寬(M37)。閘:board-scroll-edge-invariant E 段(箭頭內緣到第一個看得見的像素)。
 */
export const ARROW_BUTTON_SIZE = 'sm' as const
export const ARROW_BUTTON_WIDTH_CSS = `var(--field-height-${ARROW_BUTTON_SIZE})`

/** 預留寬:數字 = px;字串 = CSS 長度(可含 var() / calc() / max(),例 `ARROW_BUTTON_WIDTH_CSS`),跟著所在元素的密度與變數解析 */
export type OverflowReserve = number | string
/** 寫進 calc() 用:沒有單位的 0 不能跟長度相加 */
const reserveCss = (v: OverflowReserve) => (isNaN(Number(v)) ? v : `${v}px`)

/**
 * 預留寬換成 px(「選到就露出來」要數字):數字原樣回;字串在捲動容器旁邊放一個看不見的探針量它的寬,
 * 變數與密度照捲動容器所在的位置解析 —— 跟遮罩(捲動容器上的 inline style)讀到同一個值。不放在裡面:容器自己在看增減,會整頁多量一輪。
 * `known` 記著用到的變數與字級各是多少:沒變就用上次的,不必再放探針(拖寬時每一步都放,瀏覽器每一步都要多排版)。
 */
function* resolveOverflowReservePx(host: HTMLElement, reserve: OverflowReserve, known: { vars?: string; px: number }): Generator<void, number> {
  const css = getComputedStyle(host)
  // 變數可能寫 rem / em:字級變了,字串沒變、寬會變
  const vars = String(reserve).replace(/--[\w-]+/g, (name) => css.getPropertyValue(name)) + css.fontSize + getComputedStyle(host.ownerDocument.documentElement).fontSize
  const probe = vars !== known.vars && host.ownerDocument.createElement('div')
  yield
  if (probe) {
    probe.style.cssText = `position:absolute;visibility:hidden;height:0;padding:0;border:0;width:${reserve}`
    host.after(probe)
  }
  yield
  if (probe) Object.assign(known, { vars, px: Number(reserve) || probe.offsetWidth })
  yield
  if (probe) probe.remove()
  yield
  yield // 「放不放得下」在這一步把捲動位置放回去,之後才輪到我們捲
  return known.px
}

/** 點一次 scroll arrow 滑動 80% 容器寬度 */
// code-quality-allow: dead-export — public constant — DS API surface,consumer 可引(即使當前 internal-only)
export const SCROLL_PAGE_RATIO = 0.8

// ── Helpers ───────────────────────────────────────────────────────────────

interface BuildFadeMaskArgs {
  canScroll: boolean
  atStart: boolean
  atEnd: boolean
  /**
   * 兩端被蓋住、要整段全透明的寬(數字 = px;字串 = CSS 長度,見 `OverflowReserve`)。淡出接在它後面、往內 `FADE_WIDTH`。
   * - Scroll 模式:傳 `ARROW_BUTTON_WIDTH_CSS`(箭頭實際寬,跟著密度),箭頭底下全透明、淡出從箭頭內緣開始,
   *   避免「透明 button icon 跟 item 文字視覺打架」
   * - Menu 模式:傳 0(或捲動容器外推出去、不該露字的那一段),沒有 arrow,fade 直接從容器邊緣開始
   */
  reserveArrowWidth?: OverflowReserve
  /** 尾端另給(不給 = 同 `reserveArrowWidth`):Tabs menu 模式起始端是外推的焦點框位置、尾端捲動區貼 ⌄ 不留 */
  reserveEndWidth?: OverflowReserve
}

/**
 * 計算 fade mask 的 `linear-gradient` 字串。
 *
 * 回傳 `undefined` 時代表「不需要 mask」(內容沒溢出),消費者該讓 `maskImage`
 * 等於 undefined 讓 CSS 恢復正常渲染。
 */
export function buildFadeMask({
  canScroll,
  atStart,
  atEnd,
  reserveArrowWidth = 0,
  reserveEndWidth = reserveArrowWidth,
}: BuildFadeMaskArgs): string | undefined {
  if (!canScroll) return undefined
  const start = reserveCss(reserveArrowWidth)
  const end = reserveCss(reserveEndWidth)
  // 第一個停點之前跟著那個停點的顏色:預留的那一段就是全透明
  const from = atStart ? 'black 0' : `transparent ${start}, black calc(${start} + ${FADE_WIDTH}px)`
  const to = atEnd ? 'black 100%' : `black calc(100% - ${end} - ${FADE_WIDTH}px), transparent calc(100% - ${end}), transparent 100%`
  return `linear-gradient(to right, ${from}, ${to})`
}

/**
 * Scroll by page helper。接收 scrollRef 回傳一個 `scrollByPage(direction)` 函式,
 * 呼叫後以 smooth 動畫(減少動態時直接到位)橫向滑動 `clientWidth × SCROLL_PAGE_RATIO`。
 *
 * 使用 useCallback 並以 scrollRef 為 dependency,確保消費者可以安全把回傳函式
 * 傳給 `<OverflowScrollArrow onClick>`。
 */
/** 箭頭翻頁發在捲動容器上的事件:使用者自己捲的(useRevealSelected 據此不在尺寸改變時搶回位置)。閘 overflow-reveal-selected 的揭露探針也認這個名字(對照組 mute-user-scroll,以及 U1 / U2 確認使用者的捲動訊號有送到的那一步);改名要一起改閘。 */
const OVERFLOW_USER_SCROLL_EVENT = 'ds-overflow-user-scroll'

export function useScrollByPage<T extends HTMLElement>(
  scrollRef: React.RefObject<T | null>,
): (direction: 'left' | 'right') => void {
  return React.useCallback(
    (direction: 'left' | 'right') => {
      const el = scrollRef.current
      if (!el) return
      // 告訴同一排的 useRevealSelected「這是使用者自己捲的」(尺寸改變時不搶回;2026-11-12)
      el.dispatchEvent(new Event(OVERFLOW_USER_SCROLL_EVENT))
      el.scrollBy?.({
        left: el.clientWidth * SCROLL_PAGE_RATIO * (direction === 'left' ? -1 : 1),
        behavior: smoothUnlessReduced(),
      })
    },
    [scrollRef],
  )
}

// ── 選到就露出來(reveal-selected)────────────────────────────────────────
//
// 契約 SSOT = horizontal-overflow.spec.md「選到就露出來」。對齊方式 B:一律把目標項置中,兩端到底時夾住(不留空白)。
// user 2026-11-11(逐字):「Chip 的問題確保有找到root cause，並修 root cause，然後我覺得 B比較好吧？」、
// 「「我建議 A。你還是想要 B 也完全可以，根因的修法三種都一樣。」都先B」。
//
// 根因(2026-11-11 研究,MASTER-TODO 11-11):捲動原本只寫在 Chip / Tabs 的 ⌄ 選單處理程式裡(requestAnimationFrame + scrollIntoView),
// 直接點擊走 Radix Toggle / Tabs Trigger、方向鍵靠瀏覽器 focus(Chromium 對水平「部分可見」的項目不捲),兩條路都沒有揭露;
// 這個模組也沒有「選到就露出來」的 primitive 與契約 → 各消費者各寫各的(縮圖列另一份 scrollIntoView)。
// 現在揭露只住這裡:消費者宣告「哪些元素是項目、選中寫在哪個屬性」,觸發來源不再分滑鼠 / 鍵盤 / 選單 / 程式。

/**
 * 揭露目標的捲動位置(純函式;閘 `scripts/gates/browser/overflow-reveal-selected-invariant.mjs` 量的就是它的結果)。
 * - 置中:項目中心對齊容器可視寬的中心;
 * - 夾住:算出來 < 0 或 > 最大捲動量時夾到兩端(到底時不留空白,此時項目落在靠那一端的半邊);
 * - 項目比「扣掉兩側遮擋後的可讀寬」還寬(置中也會被兩側箭頭 + 淡出切掉):改把開頭對齊左側可讀邊 ——【AI 推導】
 *   置中時兩頭都被切,對齊開頭至少讀得到標籤的開頭;實際 DS 內沒有這麼寬的項目(邊界保護,不是常態路徑)。
 */
export function computeRevealScrollLeft({
  itemStart,
  itemWidth,
  clientWidth,
  scrollWidth,
  obstruction,
}: {
  /** 項目在捲動內容座標系的左緣(px) */
  itemStart: number
  itemWidth: number
  clientWidth: number
  scrollWidth: number
  /** 單側被遮擋的寬度(px)= 預留給箭頭的寬度(換成 px)+ FADE_WIDTH */
  obstruction: number
}): number {
  const max = Math.max(0, scrollWidth - clientWidth)
  const target =
    itemWidth > clientWidth - 2 * obstruction
      ? itemStart - obstruction
      : itemStart + itemWidth / 2 - clientWidth / 2
  return Math.min(max, Math.max(0, target))
}

export interface UseRevealSelectedOptions {
  /** 這一排的項目(在捲動容器內找;Chip `[data-slot="chip"]` / Tabs `[role="tab"]` / 縮圖列 `[data-thumb-index]`) */
  itemSelector: string
  /** 「選中」寫在項目的哪個屬性、等於哪個值(Chip `data-state=on` / Tabs `aria-selected=true` / 縮圖列 `aria-current=true`);不傳 = 項目沒有「選中」,只跟鍵盤焦點(篩選面板的一列控件) */
  selectedAttribute?: { name: string; value: string }
  /** 兩側預留給箭頭的寬度,與同一排 `buildFadeMask` 傳的 `reserveArrowWidth` 同一個值(scroll 模式 `ARROW_BUTTON_WIDTH_CSS`、menu 模式 0);字串在每次揭露時換成 px(`resolveOverflowReservePx`) */
  reserveArrowWidth?: OverflowReserve
  /** @internal 怎麼看大小。一頁會有很多排的(Tabs / ChipGroup)傳 `sharedSizes`:整頁一起量(`lib/in-step.ts`) */
  sizesOf?: typeof ownSizes
}

function matchesSafe(el: Element, selector: string): boolean {
  try {
    return el.matches(selector)
  } catch {
    return false // 不支援的選擇器(舊測試環境的 :focus-visible)視為不成立
  }
}

/**
 * 選到就露出來 —— 水平溢出那一排的「目前項目」一律置中(對齊 B,兩端夾住)。觸發:
 * 1. **選中狀態改變**(滑鼠點、鍵盤 Space / Enter / 方向鍵自動啟用、⌄ 選單選取、consumer 程式改 value 全部同一條):
 *    看項目上的選中屬性(MutationObserver),不看事件來源 —— 選中狀態本身就是要保證的性質,不拿「哪個處理程式跑過」當代理(M37)。
 *    一次只有一個項目變成選中 → 揭露它;沒有項目變成選中、只有一個項目被取消(多選 Chip 點掉)→ 揭露被點掉的那一個(使用者剛動的就是它);
 *    一次多個變成選中(全選之類的批次)→ 不捲,沒有「使用者剛動的那一個」。
 * 2. **鍵盤焦點移到項目上**(`:focus-visible`、不是滑鼠按著的那一下;Chip 方向鍵只移焦點不選、Tab 進入整組、Tabs 手動啟用模式):滑鼠點擊的焦點不算,那一下由 1 處理。
 *    新加進來的項目一掛上去就是選中(沒有屬性變動)也算這一條(childList)。
 * 3. **容器尺寸改變**(含掛載後第一次排版):揭露「上一次揭露的項目」,還沒有就揭露唯一的選中項;多選且沒動過 → 不捲;
 *    上一次揭露之後使用者自己捲過 → 不捲(不搶回使用者的位置)。
 *    尺寸改變與掛載不用動畫(拖拉視窗時每一格都在變)。
 * 4. **被前面的項目推出去**(前面變寬、多了幾個):同 3 的項目,被推之前整顆看得到、之後看不到才揭露;使用者捲走的不拉回來;按住時不捲,放開再判。
 * 1 / 2 用 smooth,`prefers-reduced-motion: reduce` 時改瞬間。
 * 只捲這個容器本身(`scrollTo`),不用 `scrollIntoView` —— 後者會連帶捲動外層頁面與任何可捲動的祖先。
 */
export function useRevealSelected<T extends HTMLElement>(
  scrollRef: React.RefObject<T | null>,
  { itemSelector, selectedAttribute, reserveArrowWidth = 0, sizesOf = ownSizes }: UseRevealSelectedOptions,
): void {
  const attrName = selectedAttribute?.name
  const attrValue = selectedAttribute?.value
  /** 整塊藏起再打開(React `Activity`)會重跑下面整支 → 接著上一次記的,使用者捲走的不拉回來 */
  const keptRef = React.useRef<{ scroller: HTMLElement; anchor: HTMLElement | null; userScrolled: boolean; last: unknown; selected: HTMLElement[] } | null>(null)
  React.useEffect(() => {
    const scroller = scrollRef.current
    if (!scroller) return
    const kept = keptRef.current?.scroller === scroller ? keptRef.current : null
    let anchor = kept?.anchor ?? null
    const isItem = (el: EventTarget | Node | null): el is HTMLElement =>
      el instanceof HTMLElement && scroller.contains(el) && matchesSafe(el, itemSelector)
    const selectedItems = () => Array.from(scroller.querySelectorAll<HTMLElement>(itemSelector)).filter((el) => attrName && el.getAttribute(attrName) === attrValue)

    // 「上一次揭露之後使用者自己捲過」(2026-11-12 審查):自己捲開之後視窗一變寬窄就被拉回上次置中的那一項 = 搶走使用者的捲動位置。
    // 看的是**使用者的捲動輸入**(滾輪 / 觸控 / 在捲軸或空白處按下 / 箭頭翻頁),不看 scroll 事件 —— 容器變窄時瀏覽器把
    // scrollLeft 夾回範圍內也會發 scroll 事件,那不是使用者捲的(第一版用 scroll / scrollend 判,overflow-reveal-selected 的
    // 縮放格全部變成「沒置中」,就是被這種事件誤判)。
    let userScrolledSinceReveal = kept?.userScrolled ?? false
    const reserve = { px: 0 }
    const measure = function* (item: HTMLElement) {
      const obstruction = (yield* resolveOverflowReservePx(scroller, reserveArrowWidth, reserve)) + FADE_WIDTH
      const s = scroller.getBoundingClientRect()
      const r = item.getBoundingClientRect()
      // 祖先若在做縮放動畫(Dialog / FileViewer 進場),getBoundingClientRect 是縮放後的值 → 換回版面像素
      const k = s.width / scroller.offsetWidth || 1
      return {
        itemStart: (r.left - s.left) / k - scroller.clientLeft + scroller.scrollLeft,
        itemWidth: r.width / k,
        clientWidth: scroller.clientWidth,
        /** 容器自己的尺寸:沒變就是裡面的東西變了 */
        box: scroller.clientWidth + '/' + scroller.clientHeight,
        scrollWidth: scroller.scrollWidth,
        obstruction,
      }
    }
    type Placed = ReturnType<typeof measure> extends Generator<void, infer P> ? P : never
    /** 上一次量到的位置:被推之前看不看得到,用它配現在的捲動位置判 */
    let last = kept?.last as Placed | undefined
    /** 整顆看得到:沒有被兩側的箭頭與淡出蓋到(捲到底的那一側沒有箭頭與淡出);1px = 小數像素 */
    const readable = ({ itemStart, itemWidth, clientWidth, scrollWidth, obstruction }: Placed) => {
      const { scrollLeft } = scroller
      return itemStart + 1 > scrollLeft + (scrollLeft > 1 ? obstruction : 0)
        && itemStart + itemWidth - 1 < scrollLeft + clientWidth - (scrollLeft + clientWidth < scrollWidth - 1 ? obstruction : 0)
    }
    const reveal = (item: HTMLElement, animate: boolean, now: Placed) => {
      anchor = item
      userScrolledSinceReveal = false
      last = now
      // 一律呼叫(即使已在目標):同時取消進行中的 smooth 捲動,免得它把畫面帶到舊目標
      scroller.scrollTo?.({ left: computeRevealScrollLeft(last), behavior: animate ? smoothUnlessReduced() : 'auto' })
    }
    // 沒有「選中」的一列控件:停到的已經看得完整就不動(面板一打開焦點就在第一格,不能因此把左邊捲掉)
    const chosen = function* (item: HTMLElement) {
      const now = yield* measure(item)
      if (attrName || !readable(now)) reveal(item, true, now)
      else anchor = null
    }
    const markUserScroll = () => { userScrolledSinceReveal = true }
    // 在捲軸 / 容器空白處按下(拖捲軸);按在項目上是點選,由選中狀態那條處理
    const onPointerDown = (e: PointerEvent) => { if (e.target === scroller) userScrolledSinceReveal = true }
    scroller.addEventListener('wheel', markUserScroll, { passive: true })
    scroller.addEventListener('touchstart', markUserScroll, { passive: true })
    scroller.addEventListener('pointerdown', onPointerDown)
    scroller.addEventListener(OVERFLOW_USER_SCROLL_EVENT, markUserScroll)

    // 1. 選中狀態改變 —— 含「新加進來的項目一掛上去就是選中」(沒有屬性變動,只有 childList;2026-11-12 審查:
    //    FileViewer 原本的 useEffect([activeIndex]) 拿掉後,新縮圖帶著選中掛上來時捲去的是舊的那一個)
    let selected = kept?.selected ?? selectedItems()
    const justChosen = () => {
      const was = selected
      selected = selectedItems()
      const added = selected.filter((el) => !was.includes(el))
      const changed = added.length ? added : was.filter((el) => !selected.includes(el) && isItem(el))
      return changed.length === 1 ? changed[0] : null
    }
    const mo = new MutationObserver(() => {
      const item = justChosen()
      if (item) inStep([chosen(item)])
    })
    // 藏著的時候換了選中的 → 同掛上那一次,不用動畫
    const whileHidden = justChosen()
    if (whileHidden) { anchor = whileHidden; last = undefined; userScrolledSinceReveal = false }
    if (attrName) mo.observe(scroller, { attributes: true, attributeFilter: [attrName], subtree: true, childList: true })

    // 連點只算一下(horizontal-overflow.spec.md「選到就露出來」):第一下把那一項捲走了,第二下底下已經是別項 → 不算點它。
    // 只取消、不擋冒泡(lib/pointer-press.ts `pressLandedOnInner`):Radix 的項目看到取消就不選,自己接 onClick 的項目自己看 `defaultPrevented`
    const onlyOnce = (e: MouseEvent) => {
      const item = (e.target as Element).closest(itemSelector)
      if (attrName && item && isStrayRepeat(e, item)) e.preventDefault()
    }
    scroller.addEventListener('mousedown', onlyOnce, true)
    scroller.addEventListener('click', onlyOnce, true)

    // 2. 鍵盤焦點移到項目上。滑鼠按著的那一下不算:點輸入框瀏覽器也判 :focus-visible
    const page = scroller.ownerDocument
    const onFocusIn = (e: FocusEvent) => {
      if (isItem(e.target) && matchesSafe(e.target, ':focus-visible') && !pointerPressActive(page)) inStep([chosen(e.target)])
    }
    scroller.addEventListener('focusin', onFocusIn)

    // 3. 容器尺寸改變(掛上之後的第一次回呼 = 掛載後第一次排版)→ 使用者在上一次揭露之後自己捲過就不搶回他的位置
    // 4. 容器沒變、裡面有誰變寬、增減、換順序(BL-1320)→ 本來整顆看得到、現在看不到才捲,在繪製前補好、不用動畫;使用者捲走的不拉回來;按住時不捲,放開那一刻再判一次
    let frame = 0
    const judge = function* () {
      const item = isItem(anchor) ? anchor : selected.length === 1 ? selected[0] : null
      if (!item) return
      const now = yield* measure(item)
      if (last && last.box === now.box) {
        if (readable(now)) last = now
        else if (scroller.matches(':active')) {
          page.addEventListener('pointerup', onRelease)
          page.addEventListener('dragend', onRelease)
        } else {
          // 本來就看不到、使用者又沒捲過 = 上一次揭露的平順捲動還在路上:照樣平順地改去新的位置
          const seen = readable(last)
          if (seen || !userScrolledSinceReveal) reveal(item, !seen, now)
        }
      } else if (userScrolledSinceReveal) last = now
      else reveal(item, false, now)
    }
    // 下一格才判:放開的當下瀏覽器還算按著
    const onRelease = () => {
      stopWaiting()
      frame = requestAnimationFrame(sizes.again)
    }
    const stopWaiting = () => {
      page.removeEventListener('pointerup', onRelease)
      page.removeEventListener('dragend', onRelease)
      cancelAnimationFrame(frame)
    }
    const sizes = sizesOf(judge)
    const stopSizes = watchChildSizes(scroller.firstElementChild ?? scroller, sizes.again, [scroller], sizes)
    sizes.again() // 不等第一次通知:在尺寸通知裡才掛上的,第一次通知要等下一格

    return () => {
      keptRef.current = { scroller, anchor, userScrolled: userScrolledSinceReveal, last, selected }
      mo.disconnect()
      stopSizes()
      stopWaiting()
      scroller.removeEventListener('mousedown', onlyOnce, true)
      scroller.removeEventListener('click', onlyOnce, true)
      scroller.removeEventListener('focusin', onFocusIn)
      scroller.removeEventListener('wheel', markUserScroll)
      scroller.removeEventListener('touchstart', markUserScroll)
      scroller.removeEventListener('pointerdown', onPointerDown)
      scroller.removeEventListener(OVERFLOW_USER_SCROLL_EVENT, markUserScroll)
    }
  }, [scrollRef, itemSelector, attrName, attrValue, reserveArrowWidth, sizesOf])
}

// ── 讀屏名稱(換字;2026-11-29,0.1.0-beta.154 BL-012 片)────────────────────────────
//
// 三個消費者(Tabs / ChipGroup / FileViewer 縮圖列)的工具鈕讀屏名稱原本寫死中文。換字的取值順序照
// `lib/i18n/README.md`「Fallback chain」:元件的 `labels` prop → I18nProvider 的 `<componentKey>.<鍵>` → 下方 DS 預設(= 原本的字,一字不改)。
// 帶數字的 ⌄ 那一句是函式,同一條路(2026-12-01 起 I18nProvider 也收函式,BL-086)。

/** 左右捲動箭頭的 DS 預設讀屏名稱(唯一住處;OverflowScrollArrow 的預設與各消費者的 labels 預設都讀這裡) */
export const OVERFLOW_SCROLL_ARROW_DEFAULT_LABELS = {
  scrollLeft: '向左捲動', // i18n-allow: DS 預設(中文);消費者經 labels / I18nProvider 換
  scrollRight: '向右捲動', // i18n-allow: DS 預設
} as const

/** 水平溢出那一排工具鈕的讀屏名稱(Tabs `TabsListLabels` / ChipGroup `ChipGroupLabels` 都是這一份) */
export interface HorizontalOverflowLabels {
  /** ⌄ 的讀屏名稱(帶項目數) */
  overflowMenu: (count: number) => string
  /** 左捲動箭頭 */
  scrollLeft: string
  /** 右捲動箭頭 */
  scrollRight: string
}

/**
 * 解析讀屏名稱(每個鍵各自取):`overrides` → I18nProvider `<componentKey>.<鍵>` → `defaults`(字串與函式同一條路)。
 * `defaults` 請傳 module 層常數(memo 依它)。呼叫端的 `componentKey` 寫字面字串 —— `scripts/gates/static/i18n-label-catalog.mjs` 由呼叫端讀出鍵。
 */
export function useHorizontalOverflowLabels(
  componentKey: string,
  defaults: HorizontalOverflowLabels,
  overrides: Partial<HorizontalOverflowLabels> | undefined,
): HorizontalOverflowLabels {
  return useI18nLabels(componentKey, defaults, overrides)
}

// ── Primitives ────────────────────────────────────────────────────────────

export interface OverflowScrollArrowProps {
  direction: 'left' | 'right'
  onClick: () => void
  /**
   * 覆寫 aria-label(預設為「向左捲動」/「向右捲動」= `OVERFLOW_SCROLL_ARROW_DEFAULT_LABELS`)。
   * DS 消費者(Tabs / ChipGroup / FileViewer)一律傳解析後的 labels(見上方「讀屏名稱」),產品經各元件的 `labels` / I18nProvider 換字。
   */
  'aria-label'?: string
}

/**
 * 焦點接力(2026-09-29,待辦總帳 OE26;2026-12-26 起 ⌄ 也用):這幾顆工具鈕是條件渲染(spec「典型 scroll 模式組裝」:`!atEnd && canScroll`),
 * 鍵盤使用者按到底、或容器變寬變得放得下的那一下,焦點正停在它上面(⌄ 的選單開著時在選單裡),卸載會讓焦點掉到 body、下一次 Tab 從文件開頭重來。
 * layout-effect 的 cleanup 在 React 把節點拿掉之前跑,此時 activeElement 還在 → 交給同一個容器裡的另一側箭頭(到底時左箭頭一定在);
 * 沒有(內容不再溢出)→ 交給捲動容器本身(`useScrollEdges` 在容器上標 `data-overflow-scroller`,焦點給它時補 tabindex=-1)。
 * 同 BulkActionBar 的 return-focus,沒有新 prop。
 */
function useFocusRelay(ref: React.RefObject<HTMLButtonElement | null>) {
  useLayoutEffect(() => {
    const el = ref.current
    return () => {
      const active = document.activeElement
      if (!el || (active !== el && !document.getElementById(el.getAttribute('aria-controls') ?? '')?.contains(active))) return
      let host = el.parentElement
      while (host && !host.querySelector('[data-overflow-scroller]')) host = host.parentElement
      if (!host) return
      const row = host
      // 等這次 commit 做完再找另一側:同一次 commit 常常「卸掉這一側、掛上另一側」(捲回起點:左箭頭卸、右箭頭掛),
      // React 先做刪除再做插入,cleanup 當下另一側還不在 DOM 裡 —— 2026-09-29 第一版在這裡直接找,story 閘抓到焦點落到容器而不是箭頭。
      queueMicrotask(() => {
        const now = document.activeElement
        if (now && now !== document.body && row.contains(now)) return // 已有人接手(例如消費者自己搬了焦點)
        const other = Array.from(row.querySelectorAll<HTMLElement>('[data-overflow-arrow] button')).find((b) => b !== el && b.isConnected)
        if (other) { other.focus({ preventScroll: true }); return }
        const scroller = row.querySelector<HTMLElement>('[data-overflow-scroller]')
        if (!scroller) return
        if (!scroller.hasAttribute('tabindex')) scroller.setAttribute('tabindex', '-1')
        scroller.focus({ preventScroll: true })
      })
    }
  }, [ref])
}

/**
 * Scroll arrow button — canonical horizontal overflow affordance。
 *
 * **絕對定位**在容器的 `left-0` / `right-0`,使用 `pointer-events-none` 外層 +
 * `pointer-events-auto` 內層,讓 fade mask 下方仍可橫向滑動(arrow 只接受點
 * 自身的 click)。
 *
 * Root 是 `<Button variant="text" size="sm" iconOnly>`——跟 Tabs / Chip /
 * 未來所有消費者共用同一個按鈕視覺。
 */
export const OverflowScrollArrow: React.FC<OverflowScrollArrowProps> = ({
  direction,
  onClick,
  'aria-label': ariaLabel,
}) => {
  const defaultLabel = direction === 'left' ? OVERFLOW_SCROLL_ARROW_DEFAULT_LABELS.scrollLeft : OVERFLOW_SCROLL_ARROW_DEFAULT_LABELS.scrollRight
  const buttonRef = React.useRef<HTMLButtonElement>(null)
  useFocusRelay(buttonRef)
  return (
    <div
      data-overflow-arrow={direction}
      className={cn(
        'absolute top-0 bottom-0 flex items-center pointer-events-none z-10',
        direction === 'left' ? 'left-0' : 'right-0',
      )}
    >
      <div className="pointer-events-auto">
        <Button
          ref={buttonRef}
          variant="text"
          size={ARROW_BUTTON_SIZE}
          iconOnly
          startIcon={direction === 'left' ? ChevronLeft : ChevronRight}
          aria-label={ariaLabel ?? defaultLabel}
          onClick={onClick}
        />
      </div>
    </div>
  )
}

export interface OverflowMenuTriggerButtonProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  /**
   * Accessible label。消費者應傳入有語境的 label,例如
   * `"頁籤選單（共 5 個）"` 或 `"分類選單（共 8 個）"`。必填。
   */
  'aria-label': string
}

/**
 * Menu trigger button — canonical overflow menu affordance。
 *
 * Root 是 `<Button variant="text" size="sm" iconOnly startIcon={ChevronDown}>`。
 * **forwardRef + props spread** 讓 Radix `<DropdownMenuTrigger asChild>` 可以
 * 接管 onClick / aria-expanded / data-state 等 attributes。
 *
 * ── 為什麼不包 DropdownMenu ──
 * Menu 的內容(items)取決於消費者的資料結構(Tab 用 DropdownMenuItem + selected,
 * Chip 用 DropdownMenuCheckboxItem),所以只提供 trigger button,消費者自己
 * 把 `<DropdownMenu> <DropdownMenuTrigger asChild> <OverflowMenuTriggerButton /> ... </DropdownMenu>`
 * 串起來。
 */
export const OverflowMenuTriggerButton = /* @__PURE__ */ named('OverflowMenuTriggerButton', /* @__PURE__ */ React.forwardRef<
  HTMLButtonElement,
  OverflowMenuTriggerButtonProps
>(({ 'aria-label': ariaLabel, ...props }, ref) => {
  const buttonRef = React.useRef<HTMLButtonElement>(null)
  useFocusRelay(buttonRef)
  return (
    <Button
      ref={useComposedRefs(buttonRef, ref)}
      variant="text"
      size="sm"
      iconOnly
      startIcon={ChevronDown}
      aria-label={ariaLabel}
      {...props}
    />
  )
}))

// ── Hook re-exports ──────────────────────────────────────────────────────
// 讓消費者只從本 module import 所有 overflow 相關的 API。

export { useOverlaidScrollEdges, useScrollEdges, useOverflowIndices }
