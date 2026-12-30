// @internal — Calendar 內部的一段事件(月格的列 / 長條、時間格的方塊、「+N」清單與議程的列;BL-018 由 calendar.tsx 拆出,內容逐字搬移);不從 index 匯出
// (scripts/gates/static/gen-component-indexes.mjs findFeatureSiblings:檔頭 10 行含 @internal 的 `calendar-*.tsx` 不 re-export)。只給 Calendar 資料夾裡的檔用。
import * as React from 'react'
import { escapeLayerProps } from '@/design-system/lib/overlay-escape'
import { cn } from '@/lib/utils'
import { CAT_EVENT, CAT_EVENT_OPEN, CAT_ACCENT, CAT_EVENT_NEUTRAL, type CategoricalColor } from '@/design-system/tokens/categorical-color'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/design-system/components/Tooltip/tooltip'
import { ItemContent, ROW_TEXT_PADDING } from '@/design-system/patterns/element-anatomy/item-anatomy'
import { useLayoutEffect } from '@/design-system/hooks/effects'
import { observeShared, useTruncated } from '@/design-system/hooks/use-truncated'
import { calendarPieceWidth } from './calendar-geometry'
import type { CalendarEventSegment, CalendarLayoutPiece } from './calendar-layout'
import type { CalendarEvent } from './calendar-props'

/**
 * ── 消費的 SSOT ──(與 calendar.tsx 檔頭同一份,這裡只列本檔用到的)
 * - components: [Tooltip(截斷時顯完整標題,tooltip.spec.md:30), TruncatedText 的 useTruncated(truncated-text.spec.md「兩層架構」)]
 * - tokens: categorical-color.ts(長條 CAT_EVENT / 詳情開著 CAT_EVENT_OPEN / 色條 CAT_ACCENT;neutral CAT_EVENT_NEUTRAL),
 *   --tag-height-md(列高), --neutral-hover(有時段列滑過), --fg-secondary / --foreground【TIMECOLOR(定)】, --canvas + --surface(長條墊底),
 *   --calendar-accent-w / --calendar-accent-inset / --calendar-gap / --calendar-text-inset(calendar-geometry.ts 元件內變數)
 * - 幾何: ./calendar-geometry.ts calendarPieceWidth(跨格長條的寬)
 * - lib: lib/overlay-escape.ts escapeLayerProps(格內模式是焦點所在控件自己的一層)
 * - spec refs: calendar.spec.md「事件的兩種長相」「間距」「renderEventTile 的鍵盤責任歸屬」「滑過責任歸屬」「「+N」清單浮層」;
 *   calendar-views.spec.md「事件方塊」
 */

// ── 事件的顏色(calendar.spec.md「事件的兩種長相」【C2】)──────────────────────────────────
// **消費 categorical-color SSOT**,與 Tag / Avatar 共用色相,key X 一律對 `--color-X-*`(1:1):
//   長條(全天 / 跨日)= CAT_EVENT(淡底 step-1 + 字 step-7 + 滑過 step-2),唯讀的也一樣(每一筆都點得開);
//   有時段 = 透明列 + 左側色條 CAT_ACCENT(step-6,只給顏色;寬由 calendar-geometry.ts 給);
//   neutral(不是色相)= CAT_EVENT_NEUTRAL 的同三鍵(--secondary 底 / --foreground 字 / --secondary-hover;色條 --color-neutral-9)。
//   色條永遠代表來源(user 2026-12-01 定 CLICKUP-BAR,calendar-decision-ledger.spec.md;calendar.spec.md 同表「前綴」列):
//   色條的顏色 = 來源色(沒有來源 → 事件的顏色),底色 = 類別色 → 來源色 → blue;屬於某個來源的事件,有底色的長相(長條、時間格方塊)
//   也在字前面畫一條來源色條(寬 2、離方塊左 / 上 / 下各 2,與有時段列的色條同一套 CALENDAR_BAR_GEOMETRY【BAR-2PX(定)】;判斷 calendar-layout.ts calendarEventBar)。
// 2026-11-25 前全天事件是淡底 + 左側 3px 實心邊框(CAT_ACCENT 當時是 「border-l-[3px]」),有時段是淡底。
// 色條的幾何【BAR-2PX(定),user 2026-12-02「…所以有事件沒事件只差在底色」→「都改這個樣式」;calendar.spec.md「事件的兩種長相」】:
// 有底色的長相(來源色條 data-calendar-source-bar)與只有色條的有時段列(data-calendar-accent)同一份 class —— 寬 --calendar-accent-w(2)、
// 離方塊左 / 上 / 下各 --calendar-accent-inset(2)、高 = 方塊高 − 4(flex 子項 self-stretch + 上下外距)、圓角 rounded-sm(寬 2 時兩端半圓)。
// 色條後面接間隔 4 → 字左緣 2 + 2 + 4 = --calendar-text-inset(8),與沒有色條的長條同一條線(calendar-geometry.ts「離左 + 色條寬 + 間隔 = 文字內距」)。
// 色條內縮後完全落在方塊的 4px 圓角裡面,方塊那一層裁不裁都碰不到它(四角對稱不再靠「那一層不裁切」,時間格方塊還原成那一層裁切;實量見 SS8 / SS9)。
const HC_EDGE_INSIDE = { outlineOffset: -1 } // 強制高對比的輪廓(styles/base.css `.hc-edge`)往內畫:清單第一筆貼著捲動區上緣,畫在外面會被裁掉;平常沒有輪廓
const CALENDAR_BAR_GEOMETRY = 'shrink-0 self-stretch w-[var(--calendar-accent-w)] my-[var(--calendar-accent-inset)] ms-[var(--calendar-accent-inset)] rounded-sm'
// 色表在 MonthEventPiece 裡直接按名字取(不先包成物件再當 prop 傳下去):hover class 住在 .ts 的色表裡,scripts/gates/static/hover-instant-invariant.mjs
// 靠名字追「帶著 hover class 的識別字」進到同一個 cn() —— 包一層 prop 就追不到,有人在那裡加 transition-colors 也不會紅。
/**
 * 最後一道:收到的是「事件自己的 ?? 來源的」顏色(eventColorOf 先經 calendar-layout.ts calendarEventColor),兩者都沒有 = blue
 * (calendar.spec.md「CalendarEvent」下方);認不得的值(JS 或 `as` 繞過型別)也當沒傳,不畫成沒有底色的長條。
 */
export function resolveEventColor(color: CategoricalColor | undefined): CategoricalColor {
  if (color === 'neutral') return color
  return color !== undefined && Object.prototype.hasOwnProperty.call(CAT_EVENT, color) ? color : 'blue'
}

// ── 一段事件(格內一列,或跨格長條)────────────────────────────────────────────────────
// 外層 = 位置(車道 = 事件區第幾列)、寬(跨格長條畫過後面幾格)、命中、角色、鍵盤 —— 預設方塊與 renderEventTile 自訂方塊共用這一個外層
//(calendar.spec.md「renderEventTile 的鍵盤責任歸屬」);裡面才是長相。

/** 點一段事件要做什麼(由 Calendar 本體的 eventModeOf 一支給)。每一筆都點得開;唯讀的那一筆一樣,詳情只能看。 */
export interface EventPieceMode {
  onEventClick: (event: CalendarEvent, details: { anchor: HTMLElement }) => void
  /**
   * 滑鼠主鍵按下這一段的那一刻(click 之前)。只有點了開內建詳情的事件有:詳情開著時按下另一筆(或同一筆),
   * 照升版前的時序先關、click 再開(./calendar-detail-state.ts pressDetailOpener)
   */
  onEventPress?: (press: PointerEvent) => void
}

/**
 * 一段事件放在哪(宿主):
 *   格陣裡(grid)= 車道、涵蓋的日子、跨格寬 —— 可點時是 `role="button"` 的 div(格陣只有一個 Tab 停靠點,經格內導覽走到);
 *   「+N」清單裡(placement 為 null)= 一列一筆、鋪滿清單寬 —— 可點時是原生 `<button>`(不在格陣裡,沒有 gridcell 的限制;
 *   calendar.spec.md「「+N」清單浮層」鍵盤與焦點【AI 推導】)。長相、命中與點擊結果兩邊同一份(calendar.spec.md 同段內容「與格內同樣式、同互動」)。
 */
interface MonthEventPiecePlacement {
  kind?: undefined
  /** 車道(0 起)= 事件區第幾列 */
  lane: number
  /** 這一段涵蓋的看得見的日子(yyyy-MM-dd,空白分隔):格內導覽依日子查這一段(長條的 DOM 只在第一格) */
  covers: string
  /** 跨格長條的寬(calendar-geometry.ts calendarPieceWidth);只在一格裡 = undefined */
  width: string | undefined
}

/**
 * 週 / 日時間格裡的一塊(calendar-views.spec.md「事件方塊」):DOM 放在開始那一格(半小時)裡、絕對定位畫過後面幾格(同月格長條「DOM 在第一格」的做法 ——
 * ARIA 規定 row 底下只能是 gridcell)。位置與寬(並排第幾道)由 TimeGridView 依 calendar-layout.ts layoutTimeDay 算好交進來。
 */
interface TimeEventPiecePlacement {
  kind: 'time'
  lane: number
  /** 這一天(yyyy-MM-dd):格內導覽依日子與時刻查這一塊 */
  covers: string
  /** 這一天裡的開始 / 結束(牆上分鐘):格內導覽的順序與「進格落在蓋住這個時段的第一筆」 */
  startMinute: number
  endMinute: number
  /** 上緣 / 高 / 左 / 寬(相對開始那一格) */
  style: React.CSSProperties
}

interface MonthEventPieceShellProps extends React.HTMLAttributes<HTMLElement> {
  event: CalendarEvent
  segment: CalendarEventSegment
  /** 格陣裡的位置;null = 「+N」清單 / 議程裡的一列 */
  placement: MonthEventPiecePlacement | TimeEventPiecePlacement | null
  /** 底下墊一層不透明的格子底(預設長相的長條,見 MonthEventPiece) */
  underlay: boolean
  mode: EventPieceMode
  /** 讀屏名稱(labels.event 的結果,Calendar 本體算好) */
  name: string
  /** 詳情是從這一段 / 這一列開的、而且還開著(掛 data-detail-open;維持滑過色,calendar.spec.md「點清單裡的事件」【AI 推導】) */
  detailOpen: boolean
}

const MonthEventPieceShell = React.forwardRef<HTMLElement, MonthEventPieceShellProps>(function MonthEventPieceShell(
  { event, segment, placement, underlay, mode, name, detailOpen, className, style, onClick, onKeyDown, children, ...restProps },
  ref,
) {
  // 每一段 / 每一列都帶事件 id:詳情關掉時打開它的那一段不在了(事件被移走)→ 焦點改給事件新位置的方塊(calendar.spec.md「點外面」最後一句)
  const rest = { ...restProps, 'data-calendar-event-id': event.id, 'data-detail-open': detailOpen ? '' : undefined }
  // 可點時的按下(EventPieceMode onEventPress):呼叫端自己的 onPointerDown 照跑,主鍵才交出去
  const { onEventPress } = mode
  const handlePointerDown = (e: React.PointerEvent<HTMLElement>) => {
    restProps.onPointerDown?.(e)
    if (e.button === 0) onEventPress?.(e.nativeEvent)
  }
  // 外形 = 事件列 = Tag md(calendar.spec.md「間距」【SPACING(定)】):高 h-[var(--tag-height-md)](24)、rounded-md。
  // 斷開那一端直角【Q3(定)】:斷開 = 這一段不含事件真正的起點 / 終點(segment.isStart / isEnd 為假 —— 換週、可見範圍外、被「+N」切開、
  // 被藏起來的日子切開都是;calendar-layout.ts CalendarEventSegment 的定義)。只拿掉該端圓角,不新增箭頭等形狀。
  // relative:長條畫過後面幾格,後面的格子是它的兄弟、DOM 順序在後 —— 不定位時後畫的格子(含滑過底)會蓋在長條上、點擊也落到格子
  //(POC 實測:不定位時長條第 3 天那段的命中是第 3 格)。定位元素在同一層疊順序裡晚於所有不定位的格子,所以格子本身**不得**是定位元素。
  // 時間格的一塊(placement.kind 'time'):絕對定位、高 = 長度;斷開端是上 / 下兩端(過夜事件分兩天畫,calendar-views.spec.md「過夜事件」)。
  // z-1:後面的格子(同一層的定位元素、DOM 在後)不會蓋住從前面格子畫下來的方塊。
  const isTime = placement?.kind === 'time'
  const shape = cn(
    isTime ? 'absolute z-1 rounded-md' : 'relative h-[var(--tag-height-md)] rounded-md',
    !segment.isStart && (isTime ? 'rounded-t-none' : 'rounded-s-none'),
    !segment.isEnd && (isTime ? 'rounded-b-none' : 'rounded-e-none'),
    // 不透明的格子底 = Calendar 根節點的 --surface 疊在頁面底 --canvas 上(兩層背景:surface 是圖層、canvas 是底色)。
    // 深色主題的類別淡底 step-1 與 --surface 都是半透明(primitives.css 深色 step-1..4 的 alpha 公式、semantic.css 深色 --surface),
    // 長條直接蓋在格線上會透出格線(研究 research3 BAR mock BARM-X1);墊這一層後,長條底下是跟格子一樣的底,格線被蓋掉。
    // 淺色主題兩者都不透明,畫面不變。消費既有 token,不另調顏色【AI 推導】。
    underlay && 'bg-canvas bg-[image:linear-gradient(var(--surface),var(--surface))]',
    className,
  )
  // 「+N」清單裡的一列:原生 <button>,不帶格陣的屬性(不是格內導覽的 widget、不算在格子的事件裡)
  if (!placement) {
    return (
      <button
        ref={ref as React.Ref<HTMLButtonElement>}
        type="button"
        {...rest}
        style={style}
        data-calendar-list-row=""
        onPointerDown={handlePointerDown}
        onClick={(e) => {
          onClick?.(e)
          // anchor = 被點的那一列(calendar.spec.md「點清單裡的事件」:onEventClick 帶 { anchor } = 被點的那一列)
          mode.onEventClick(event, { anchor: e.currentTarget })
        }}
        aria-label={name}
        // 焦點框往內(focus-canonical.md「問題二」:淨空 < 4 → 往內):清單只有內文區會捲,標題列在捲動區外、底部內距捲到底才看得到,
        // 第一列(鍵盤打開清單時焦點落在它)貼著捲動區頂邊 → 淨空 0;往外畫的話上緣被捲動區裁掉(2026-11-27 R8 實量:上緣 0 px 可見)
        // block:列的外框高 = h-[var(--tag-height-md)],與字型無關(calendar.spec.md「「+N」清單浮層」高度與捲動的半列原則以列高 24 算)。<button> 預設 inline-block,
        // 放在 listitem 裡會坐在一行文字的基線上,listitem 高 = max(24, 按鈕基線以上 + 那一行字型的下緣),下緣大的字型把每列撐高 ——
        // 2026-11-26 Linux CI 每個有時段列 25(色條是空 span,按鈕基線落在色條底),9 列累積 7px,最後一列切在 5 不是 12(calendar-month ML-rowh / ML-half)。
        className={cn(shape, 'block w-full text-start cursor-pointer focus-visible:not-data-pointer-focus:focus-ring-inset')}
      >
        {children}
      </button>
    )
  }
  // 時間格的一塊多帶開始 / 結束(牆上分鐘):格內導覽排順序、F2 進格找蓋住那個時段的第一筆(calendar-views.spec.md「鍵盤」)。
  // 月格的一段:車道 = 事件區第幾列(事件區是 grid、列高 h-[var(--tag-height-md)]、列距 --calendar-gap),寬 = 這一段畫過的格數
  const placed = placement.kind === 'time'
    ? { style: { ...style, ...placement.style }, 'data-calendar-start': placement.startMinute, 'data-calendar-end': placement.endMinute }
    : { style: { ...style, gridRow: placement.lane + 1, width: placement.width } }
  return (
    <div
      ref={ref as React.Ref<HTMLDivElement>}
      {...rest}
      data-calendar-covers={placement.covers}
      data-calendar-lane={placement.lane}
      {...placed}
      role="button"
      // 2026-09-24:tile 從 tabIndex=0 改 -1。role="grid" 要求整個格陣只有一個 Tab 停靠點
      //(W3C APG Grid Pattern「only one element in the entire grid is included in the tab sequence」,https://www.w3.org/WAI/ARIA/apg/patterns/grid/);
      // tile 改由格內導覽抵達(F2 進格、Escape 出格),詳 calendar.spec.md「A11y 預設」。
      tabIndex={-1}
      data-calendar-tile=""
      {...escapeLayerProps(true)}
      onPointerDown={handlePointerDown}
      onClick={(e) => {
        onClick?.(e)
        // 點事件不會變成在這天新增【Q6(定)】:格子略過落在事件上的點擊(CALENDAR_OWN_CLICK;長條的 DOM 在它這一週第一個看得見的日子,
        // 不略過會在錯的日子新增 —— calendar.spec.md「命中區」下方那段)。不擋冒泡:擋了別的開著的浮層不關(BL-214 (B))
        // anchor = 這一段的外層(被點的那一列 / 那一段;calendar.spec.md「API」【總帳更正 #4】)
        mode.onEventClick(event, { anchor: e.currentTarget })
      }}
      onKeyDown={(e) => {
        onKeyDown?.(e)
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          e.stopPropagation()
          mode.onEventClick(event, { anchor: e.currentTarget })
        }
      }}
      // 讀屏名稱 =「{標題}，{開始時間 或 起訖日期}{，全天}」(calendar.spec.md「A11y 預設」事件列那條【AI 推導】;字串在 labels.event)。
      // 2026-11-25 前是「事件:{標題}」—— 聽不到時間與日期,格內兩筆同名事件分不出來。
      aria-label={name}
      // 焦點框往外(= 不寫 class,走全域 :focus-visible):四周最小淨空 = 列距 4、格子內距 4 ≥ 4(calendar.spec.md「焦點框」、focus-canonical.md「問題二」)。
      // 跨日長條同一條:框畫在整段外層上(calendar.spec.md「A11y 預設」格內那段「焦點框畫在整段上」;量測 calendar-month-invariant E4)。
      className={cn(shape, 'cursor-pointer')}
    >
      {children}
    </div>
  )
})

/** 比「寫過標題了沒」用:空白與大小寫不算(兩段字用外距隔開時,中間沒有空白字元) */
const squash = (text: string) => text.replace(/\s+/gu, '').toLowerCase()

/**
 * 方塊上看得到的字。不用 innerText:它會照 CSS 換大小寫,隔著外距的兩段行內字中間沒有空白,藏著(display: none)時整個退回 textContent。
 * 一段一段讀:沒有版面的、自己藏起來的(visibility)不算;跟前一段不相連的補一個空白。
 */
function visibleText(el: HTMLElement): string {
  const range = document.createRange()
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
  // 整個行事曆藏著時每一段都是 hidden,打開時沒有任何通知 → 跟外層比,不看是不是 hidden
  const shown = getComputedStyle(el).visibility
  let text = ''
  let last: DOMRect | undefined
  while (walker.nextNode()) {
    const node = walker.currentNode as Text
    range.selectNodeContents(node)
    const box = range.getBoundingClientRect()
    if (!box.width || getComputedStyle(node.parentElement!).visibility !== shown) continue
    const joined = last && (Math.abs(box.left - last.right) < 1 || Math.abs(box.right - last.left) < 1) && box.top < last.bottom && last.top < box.bottom
    text += (joined ? '' : ' ') + node.data
    last = box
  }
  return text.replace(/\s+/gu, ' ').trim()
}

/**
 * 自訂方塊(renderEventTile)的外層:讀屏名稱裡標題那一段換成方塊上看得到的字(calendar.spec.md「A11y 預設」事件列那條【AI 推導】)。
 * 按鈕的 aria-label 會蓋掉裡面的字,產品多畫的編號、優先度不放進名稱就念不到、語音也叫不到
 *(WCAG 2.5.3 Label in Name,https://www.w3.org/WAI/WCAG22/Understanding/label-in-name.html)。
 * 方塊沒寫出完整標題(只有圖、只寫編號)時後面補上標題。
 * 不用 aria-labelledby 接「內容 + 時間」:瀏覽器在兩段中間一定插一個空格,而且從 labels.event(產品可換掉的整句)拆不出時間那一段。
 * 內容自己更新(產品元件的 state)不經過這裡的 render,所以看 DOM 變動;藏著時沒有版面、讀不到,先不動,打開時大小會變,那時再讀。
 */
function CustomEventPieceShell({ nameOf, event, children, ...shell }: Omit<MonthEventPieceShellProps, 'name'> & { nameOf: (title: string) => string }) {
  const ref = React.useRef<HTMLElement>(null)
  const [text, setText] = React.useState('')
  useLayoutEffect(() => {
    const el = ref.current!
    const read = () => { if (el.getClientRects().length) setText(visibleText(el)) }
    read()
    const observer = new MutationObserver(read)
    observer.observe(el, { subtree: true, childList: true, characterData: true, attributeFilter: ['class', 'style', 'hidden'] })
    const stop = observeShared(el, read)
    return () => { observer.disconnect(); stop() }
  }, [])
  const { title } = event
  const label = !text ? title : squash(text).includes(squash(title)) ? text : `${text} ${title}`
  return <MonthEventPieceShell ref={ref} {...shell} event={event} name={nameOf(label)}>{children}</MonthEventPieceShell>
}

/**
 * 一段事件:預設長相或 renderEventTile 自訂內容,外層都是 MonthEventPieceShell。預設長相分兩種(calendar.spec.md「事件的兩種長相」【C2】):
 *   長條(全天,或有時段且滿 24 小時;版面 kind 'bar')= 類別淡底 + 標題(滿 24 小時的有時段長條在含真起點的那一段標題前加開始時間);
 *   有時段(未滿 24 小時;kind 'timed')= 透明列 + 左側色條 + 開始時間 + 標題。
 * 截斷 → tooltip 顯完整標題(tooltip.spec.md:30,僅實際截斷時);外層是 interactive host → trigger = 外層本體、量測內層文字 span ——
 * useTruncated 自組 pattern(truncated-text.spec.md「兩層架構(對齊世界級聯集)」;範本 inline-edit.tsx `singleLinePlainView` + tag.tsx)。
 */
export function MonthEventPiece({
  entry,
  segment,
  grid,
  color,
  bar,
  time,
  meta = null,
  nameOf,
  mode,
  renderEventTile,
  detailOpen = false,
  block = null,
}: {
  entry: CalendarLayoutPiece<CalendarEvent>['entry']
  segment: CalendarEventSegment
  /**
   * 週 / 日時間格裡的一塊(calendar-views.spec.md「事件方塊」【WEEK-LOOK(定)】):給了就不看 `grid`,畫成絕對定位的方塊 ——
   * 淡底(長條同一組色)、標題在前;屬於某個來源時字前面有一條來源色條(同長條,CLICKUP-BAR;與 WEEK-LOOK「沒有色條」的關係見
   * calendar-views.spec.md「事件方塊」【AI 解讀】);`lines` = 寫幾行字(長度 ≥ 1 小時 2 行:標題 / 時間區間;其餘 1 行「標題 開始時間」——
   * 不到 30 分的照 30 分畫、一樣寫一行【SHORT-30(定)】)。兩行的先退成只寫 `startText`;時間都放不下就不寫,只留標題。
   */
  block?: { placement: TimeEventPiecePlacement; lines: 1 | 2; startText: string; rangeText: string } | null
  /**
   * 格陣裡的這一段:車道、涵蓋的日子、橫跨幾格、最後一格是不是這一列最右那一格(那格不畫右格線,寬度式子少扣一條)。
   * null = 「+N」清單裡的一列(calendar-layout.ts layoutDay;一筆一列、鋪滿清單寬)。
   */
  grid: { lane: number; covers: string; span: number; endsAtLastColumn: boolean } | null
  /** 這筆事件的顏色(eventColorOf 解析過:事件自己的 → 所屬來源的 → 都沒有 / 認不得 = blue) */
  color: CategoricalColor
  /**
   * 色條(Calendar 的 barOf → calendar-layout.ts calendarEventBar;calendar.spec.md「事件的兩種長相」前綴列【CLICKUP-BAR(定)】):
   * `color` = 色條的顏色(來源色;沒有來源 → 事件的顏色;解析過,認不得 / 都沒有 = blue);`onFill` = 有底色的長相要不要畫(屬於某個來源才畫)。
   * 有時段的透明列一律畫;兩種長相同一套幾何:寬 2、離方塊左 / 上 / 下 2、高 = 方塊高 − 4、圓頭(CALENDAR_BAR_GEOMETRY,BAR-2PX(定))。
   */
  bar: { color: CategoricalColor; onFill: boolean }
  /** 畫在標題前的開始時間(已依 locale / eventTimeFormat 格式化);null = 這一段不畫時間(全天、長條的非起點段、窄寬) */
  time: string | null
  /**
   * 議程的第二行(calendar-views.spec.md「議程」事件列):給了就畫成兩行(標題 / 時間 · 第幾天 · 地點),列高照閱讀列、`time` 不看。
   * null = 一行(格子裡、「+N」清單)
   */
  meta?: EventListText['meta']
  /** 讀屏名稱:收到標題那一段的字,回 labels.event 組好的整句(時間那一段由呼叫端先帶好) */
  nameOf: (title: string) => string
  mode: EventPieceMode
  renderEventTile?: (event: CalendarEvent, segment: CalendarEventSegment) => React.ReactNode
  /** 詳情從這一段 / 這一列開、還開著:維持自己的滑過色(CAT_EVENT_OPEN / CAT_EVENT_NEUTRAL.open / 透明列 --neutral-hover) */
  detailOpen?: boolean
}) {
  const { event } = entry
  // 時間出現 / 消失(窄寬切換)也會改變文字寬,一起當重量的依據
  const { ref: truncationRef, isTruncated } = useTruncated<HTMLSpanElement>({ deps: [event.title, time, block?.lines, block?.startText] })
  const shell = {
    event,
    segment,
    placement: block ? block.placement : grid ? { lane: grid.lane, covers: grid.covers, width: calendarPieceWidth(grid.span, grid.endsAtLastColumn) } : null,
    mode,
    name: nameOf(event.title),
    detailOpen,
  }
  const { ref: metaRef, isTruncated: metaTruncated } = useTruncated<HTMLSpanElement>({ deps: [meta?.time, meta?.rest] })
  // 「詳情開著」的記號也掛在畫顏色的內層(Tailwind data-[detail-open]: 看元素自己);自訂內容只有外層帶,由 consumer 自己畫
  const openMark = detailOpen ? { 'data-detail-open': '' } : null
  // 色條的顏色(來源 step-6,CAT_ACCENT;neutral 是 --color-neutral-9 —— 只有沒來源的中性灰事件的有時段色條會用到)
  const accentClass = bar.color === 'neutral' ? CAT_EVENT_NEUTRAL.accent : CAT_ACCENT[bar.color]
  // 有底色的長相裡的來源色條(calendar.spec.md「事件的兩種長相」前綴列【CLICKUP-BAR(定)】,幾何【BAR-2PX(定)】= 上方 CALENDAR_BAR_GEOMETRY,
  // 與有時段列的色條同一份):字前面、離方塊左 / 上 / 下各 2、寬 2、圓角;接續段方塊左緣維持直角(user 2026-12-02「還是維持現狀好了？」),色條照樣內縮。
  // 字的左緣照舊離方塊左緣 --calendar-text-inset(8):離左 2 + 色條 2 + 文字自己的左內距 4(--calendar-gap)。色條是畫顏色那一層裡的
  // flex 子項;**畫顏色那一層不能是定位元素** —— 清單列 / 議程列的焦點框往內 2px 畫在外層按鈕上(MonthEventPieceShell 的 focus-ring-inset),
  // 那一層鋪滿整列、定位了會整個蓋住它(2026-12-01 規格核對實量;量測 scripts/gates/browser/calendar-month-invariant.mjs SS5)。色條離邊 2、在框那 2px 帶的內側,
  // 它本身定位也蓋不到框(calendar.spec.md「事件的兩種長相」組合列),現行不定位。滑過 / 詳情開著只換底色,色條不變。
  // 裝飾,讀屏不念(aria-hidden)。
  const fillBar = bar.onFill ? (
    <span aria-hidden data-calendar-source-bar={bar.color} className={cn(CALENDAR_BAR_GEOMETRY, accentClass)} />
  ) : null
  // 長條與時間格方塊的色:CAT_EVENT(帶滑過 step-2);neutral = CAT_EVENT_NEUTRAL 的同一鍵。詳情開著時維持滑過色:CAT_EVENT_OPEN / CAT_EVENT_NEUTRAL.open
  const fillClass = color === 'neutral'
    ? cn(CAT_EVENT_NEUTRAL.event, CAT_EVENT_NEUTRAL.open)
    : cn(CAT_EVENT[color], CAT_EVENT_OPEN[color])
  // 恆 wrap、未截斷 open={false} 靜默(truncated-text.spec.md always-wrap:條件 wrap 會 remount 丟 RO 訂閱)。
  // 用滑鼠關掉詳情後焦點由程式還給這一段:不跳提示由 DS Tooltip 統一處理(程式搬來、不是 :focus-visible 的焦點不開;
  // ../../patterns/element-anatomy/truncated-text.spec.md「A11y 預設」),本檔不另寫。
  const withTitleTip = (piece: React.ReactElement) => (
    <Tooltip open={isTruncated ? undefined : false}>
      <TooltipTrigger asChild>{piece}</TooltipTrigger>
      <TooltipContent>{event.title}</TooltipContent>
    </Tooltip>
  )
  if (block && !renderEventTile) {
    // 時間格的方塊(calendar-views.spec.md「事件方塊」):長相 = 月格長條同一組色(CAT_EVENT 淡底 step-1 / 字 step-7 / 滑過 step-2;neutral 同長條),
    // 沒有來源的事件沒有色條【WEEK-LOOK(定)】;屬於某個來源時字前面有來源色條(上方 fillBar,同長條【CLICKUP-BAR(定)】;與 WEEK-LOOK 原話的關係
    // calendar-views.spec.md「事件方塊」【AI 解讀】);外層墊不透明底(深色不透出格線,同長條)。字:標題在前(研究第十節);左右內距 8 = 事件列的文字內距。
    // 有色條時那一層改成橫排:色條(離左 / 上 / 下各 2、寬 2)、字那一欄自帶左內距 4(2 + 2 + 4 = 8,字的起點不跳)。
    // 那一層照舊裁切(overflow-hidden):色條內縮後整條落在方塊 4px 圓角裡面,裁切碰不到它,四角對稱(user 2026-12-02「圖一這裡的圓角沒有對稱欸」
    // 那時色條貼邊撐滿、被方塊圓角裁到;BAR-2PX 之後不再發生,量測 SS9)。
    // 每一塊至少一行字(不到 30 分的照 30 分畫、寫一行【SHORT-30(定)】;2026-12-08 前不到 30 分不寫字、提示恆可出現);截斷時才出提示。
    // 開始在 23:30 之後的也是一整行:方塊往下畫過 24:00,不壓回【MIDNIGHT-EXTEND(定)】(calendar-layout.ts layoutTimeDay)—— 方塊一律裝得下一行字,提示只看左右截斷。
    // 時間放不下就整個不寫,刪節號只會是標題的(calendar-views.spec.md「事件方塊」內容):每一列固定一行高、可以換行、裁掉多的 ——
    // 時間放得下就在同一行,放不下就整個換到看不見的下一行(字自己不折行:折了會有半行往上頂進看得見的那一行),不會截成半個時間,也不用量字寬。
    // 提示因此只看標題那一段。
    const lines = (
      <>
        {/* 字列 24 高、但不超過方塊:半小時方塊只有 24 − 2 − 1 = 21 高,固定 24 會讓字偏下 1.5(2026-11-29 user 審核頁問「是否因為格子太小導致…文字…偏下」) */}
        <div className="flex flex-wrap gap-x-[var(--calendar-gap)] h-[var(--tag-height-md)] max-h-full overflow-hidden">
          <div className="flex items-center h-full max-w-full"><span ref={truncationRef} className="min-w-0 truncate">{event.title}</span></div>
          {block.lines === 1 && <div data-calendar-time="" className="flex items-center h-full whitespace-nowrap">{block.startText}</div>}
        </div>
        {block.lines === 2 && (
          // 整段起訖 → 只寫開始時間 → 不寫(calendar-views.spec.md「事件方塊」內容),都靠換行、不量字寬:整段放得下時留在這一行,把前面短寫法那一格擠到剩零寬;
          // 放不下就換到看不見的下一行,短寫法那一格撐滿這一行。那一格裡面同一招(開頭零寬的空格子佔住第一行):連短的都放不下就也換下去。
          // 短寫法放在 ::after:方塊的文字內容只有一份時間,用文字找事件的測試不會讀到兩個。
          <div className="flex flex-wrap h-[1lh] overflow-hidden">
            <div aria-hidden data-calendar-time-short={block.startText} className="flex flex-wrap h-full flex-[1_1_0] min-w-0 overflow-hidden whitespace-nowrap before:content-[''] before:h-full after:content-[attr(data-calendar-time-short)] after:h-full" />
            <div data-calendar-time="" className="h-full whitespace-nowrap grow-[9999]">{block.rangeText}</div>
          </div>
        )}
      </>
    )
    return withTitleTip(
      <MonthEventPieceShell {...shell} underlay>
        <div {...openMark} data-calendar-block="" style={HC_EDGE_INSIDE} className={cn('hc-edge h-full rounded-[inherit] overflow-hidden text-body font-normal', fillBar ? 'flex pe-[var(--calendar-text-inset)]' : 'px-[var(--calendar-text-inset)]', fillClass)}>
          {fillBar}
          {fillBar ? <div className="min-w-0 flex-1 ps-[var(--calendar-gap)]">{lines}</div> : lines}
        </div>
      </MonthEventPieceShell>,
    )
  }
  if (renderEventTile) {
    // 自訂內容:外層只 own 位置、命中與鍵盤,不畫滑過、不墊底(它不知道自訂內容的靜止底;calendar.spec.md「renderEventTile 的滑過責任歸屬」)。
    // 第二段起照樣呼叫,segment 帶這一段的延續資訊(isSegmentRepeat = 不是畫面上第一段)。
    // overflow-clip:自訂內容裁在這一段的外形裡(含圓角與斷開端直角)。格子只裁上下、不裁左右(讓長條畫過去),所以「別畫出這一段」由外層負責 ——
    // 回傳比一列高、或比這一段寬又不自己截斷的內容(例:不換行的長字),不裁的話會畫到下一列 / 隔壁格,而且外層是定位元素,
    // 下一列與隔壁格的點擊也被它接走(2026-11-25 規格核對實測:60 高的內容底 190、外層底 154;不換行內容右緣 1133、格右緣 907)。
    // 用 clip 不用 hidden:只裁不捲,外層不會變成捲動容器。外層自己的焦點框(全域 :focus-visible 的 outline)畫在外框外面,不受自己的 overflow 影響。
    // 只加在自訂內容這一支:預設長相的內層與外層同大小、同圓角,本來就不會畫出去;加了反而在圓角上再裁一次、四角各 2–3 個畫素變淡
    //(實測團隊行事曆角落畫素差最多 55 / 255),所以預設長相不加 —— 量測 scripts/gates/browser/calendar-month-invariant.mjs CT1–CT3。
    return <CustomEventPieceShell {...shell} nameOf={nameOf} underlay={false} className="overflow-clip">{renderEventTile(event, segment)}</CustomEventPieceShell>
  }
  if (meta) {
    // 議程的兩行列(calendar-views.spec.md「議程」事件列):兩種長相、色條、直角、滑過同一行的列;只有列高、第二行、色條到字不同。
    // 上下留白 = ROW_TEXT_PADDING.reading.md、兩行間隔 = ItemContent 的閱讀那一格(同左邊的日期欄 → 日期對標題、星期對第二行)。
    // 色條到字 8(兩行列的例外,calendar.spec.md「間距」有時段的色條列);有底色而沒有來源的不畫色條,字仍在同一條線(離左 2 + 寬 2 + 8 = 12)。
    // 標題 medium、第二行一般【AGENDA-TITLE(定)】:只有議程的兩行列;月 / 週 / 日與「+N」清單的標題照舊一般字重。
    // 兩行各自截斷;提示只有外層這一個(鍵盤走到這一列也看得到),寫被截到的那幾行 —— 字自己截在 ItemContent 的 span 裡面,它的內建提示量不到截斷、不會跳第二個。
    const filled = entry.kind === 'bar'
    const accent = filled ? fillBar : <span aria-hidden data-calendar-accent="" className={cn(CALENDAR_BAR_GEOMETRY, accentClass)} />
    const metaText = [meta.time, meta.rest].filter(Boolean).join(' · ')
    return (
      <Tooltip open={isTruncated || metaTruncated ? undefined : false}>
        <TooltipTrigger asChild>
          <MonthEventPieceShell {...shell} underlay={false} className="h-auto">
            <div
              {...openMark}
              style={filled ? HC_EDGE_INSIDE : undefined}
              className={cn(
                'flex rounded-[inherit] gap-[var(--calendar-text-inset)] pe-[var(--calendar-text-inset)] font-normal',
                !accent && 'ps-[calc(var(--calendar-accent-inset)+var(--calendar-accent-w)+var(--calendar-text-inset))]',
                filled ? cn('hc-edge', fillClass) : 'text-foreground hover:bg-neutral-hover data-[detail-open]:bg-neutral-hover',
              )}
            >
              {accent}
              <ItemContent
                mode="reading"
                labelTruncate={false}
                labelClassName="font-medium"
                label={<span ref={truncationRef} className="block truncate">{event.title}</span>}
                description={<span ref={metaRef} className="block truncate"><span data-calendar-time="">{meta.time}</span>{meta.rest && ` · ${meta.rest}`}</span>}
                descriptionClassName={filled ? 'text-inherit' : undefined}
                className={ROW_TEXT_PADDING.reading.md}
              />
            </div>
          </MonthEventPieceShell>
        </TooltipTrigger>
        <TooltipContent>
          {isTruncated && <div>{event.title}</div>}
          {metaTruncated && <div>{metaText}</div>}
        </TooltipContent>
      </Tooltip>
    )
  }
  // 預設長相:事件列 = Tag md(calendar.spec.md「間距」【SPACING(定)】)—— text-body 14px font-normal,字左緣離列左緣 8(兩種長相同一條線)。
  // 被「+N」切開或換週切開的片段一樣畫標題【AI 推導:只剩色塊沒有標題的片段讀不出是哪件事;calendar-layout.ts CalendarEventSegment】。
  // 時間與標題是同一行文字(時間在前,中間隔一個格內空隙 4【AI 推導】):一起截斷、省略號只在行尾 —— 放不下先截到標題,時間仍在;
  // 標題連兩個字都放不下時 `time` 傳 null、整個不寫時間(calendar.spec.md「窄寬度」)。
  // 不拆成兩個各自截斷的盒子(那樣時間會被裁成半個字,或標題寬度歸零)。時間的元素帶 data-calendar-time、色條帶 data-calendar-accent(量測用)。
  const isBar = entry.kind === 'bar'
  const timeSpan = time !== null ? (
    // 時間 text-fg-secondary、標題 text-foreground【TIMECOLOR(定)】(長條裡兩者都是類別字色 step-7,同一張表的左欄)
    <span data-calendar-time="" className={cn('me-[var(--calendar-gap)]', !isBar && 'text-fg-secondary')}>{time}</span>
  ) : null
  return withTitleTip(
    // 墊底只在格陣裡(蓋住格線);清單裡沒有格線,長條直接疊在浮層底上【AI 推導】
    <MonthEventPieceShell {...shell} underlay={isBar && grid !== null}>
      {isBar ? (
        // 長條(左欄):類別淡底 + 字 step-7,滑過 step-2(CAT_EVENT)【維持 U10】;屬於某個來源時字前面有來源色條(上方 fillBar【CLICKUP-BAR(定)】)。
        // 文字左右內距 8 用 Tag 的兩層結構表示(外層 4 + 文字 4,同 tag.tsx 的 size md 與 data-tag-text 那兩層),兩層都讀 --calendar-gap;
        // 有色條時色條佔外層左邊那 4(離左 2 + 寬 2,外層左內距 0),字的起點一樣是 8。
        // 顏色畫在內層(圓角跟外層 rounded-[inherit]):外層是長條墊底那一層(深色主題不透出格線),內層疊類別淡底與滑過。
        <div {...openMark} style={HC_EDGE_INSIDE} className={cn('hc-edge flex items-center h-full rounded-[inherit] text-body font-normal', fillBar ? 'pe-[var(--calendar-gap)]' : 'px-[var(--calendar-gap)]', fillClass)}>
          {fillBar}
          <span ref={truncationRef} className="min-w-0 truncate px-[var(--calendar-gap)]">{timeSpan}{event.title}</span>
        </div>
      ) : (
        // 有時段(右欄):透明列(permanent transparent,只在滑過 / 焦點時看得見 rounded-md 的形狀),可點時滑過 = 透明底的配對 --neutral-hover
        //(color.spec.md「Hover 換色配對總則」;瞬間切換、不做過渡【維持 U2】)。
        // 左側色條佔 Tag 的「Tag px」那 4(離左 2 + 寬 2,calendar-geometry.ts)、後接列內間隔 4(gap,=「Text px」)→ 字左緣 8,
        // 與長條同一條線(calendar.spec.md「間距」有時段的色條列;修 2026-11-25 前有色條的字右偏 3px)。
        // 幾何與有底色的來源色條同一份(CALENDAR_BAR_GEOMETRY:離列左 / 上 / 下各 2、寬 2、高 = 列高 − 4、圓角)【BAR-2PX(定),
        // 2026-12-02 取代 BAR(定) 的「字高、上下置中」】;顏色 = 來源 step-6(色條永遠代表來源【CLICKUP-BAR(定)】;沒有來源 → 事件的顏色,
        // CAT_ACCENT;neutral 是 --color-neutral-9)。有沒有底色只差在底色。裝飾,讀屏不念(aria-hidden)。
        <div {...openMark} className={cn('flex items-center h-full rounded-[inherit] gap-[var(--calendar-gap)] pe-[var(--calendar-text-inset)] text-body font-normal hover:bg-neutral-hover data-[detail-open]:bg-neutral-hover')}>
          <span aria-hidden data-calendar-accent="" className={cn(CALENDAR_BAR_GEOMETRY, accentClass)} />
          <span ref={truncationRef} className="min-w-0 truncate text-foreground">{timeSpan}{event.title}</span>
        </div>
      )}
    </MonthEventPieceShell>,
  )
}

/** 一筆事件怎麼畫、點了做什麼(Calendar 本體給,月格 / 時間格 / 議程 / 「+N」清單同一份) */
export interface EventLook {
  /** 這一筆畫出來的顏色(事件自己的 > 來源的 > blue) */
  eventColorOf: (event: CalendarEvent) => CategoricalColor
  /** 色條的顏色與有底色的長相畫不畫(CLICKUP-BAR) */
  barOf: (event: CalendarEvent) => { color: CategoricalColor; onFill: boolean }
  eventModeOf: (event: CalendarEvent) => EventPieceMode
  renderEventTile?: (event: CalendarEvent, segment: CalendarEventSegment) => React.ReactNode
}

/** 清單裡一列的字:「+N」清單只有一行(時間在標題前);議程多給 `meta` = 第二行(時間,以及「第幾天」與地點) */
export interface EventListText {
  time: string | null
  meta?: { time: string; rest: string } | null
  nameOf: (title: string) => string
}

/** 清單裡的一列(「+N」清單、議程):跟格內同一個元件,只換宿主 = 原生 <button> */
export function eventListItem(
  entry: React.ComponentProps<typeof MonthEventPiece>['entry'],
  segment: CalendarEventSegment,
  text: EventListText,
  detailOpen: boolean,
  { eventColorOf, barOf, eventModeOf, renderEventTile }: EventLook,
) {
  return (
    <div key={entry.event.id} role="listitem">
      <MonthEventPiece entry={entry} segment={segment} color={eventColorOf(entry.event)} bar={barOf(entry.event)} mode={eventModeOf(entry.event)} renderEventTile={renderEventTile}
        {...text} grid={null} detailOpen={detailOpen} />
    </div>
  )
}
