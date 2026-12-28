// code-quality-allow: file-size — foundational composite(Tabs + TabsList 三種 overflow 模式 + TabsTrigger 的 inlineAction portal 量測 + TabsContent,共用 size / value / overlay 三個 context 與焦點框位置常數);2026-11-29 已把尾端插槽與 ⌄ 面板拆到 tabs-trailing.tsx、inlineAction 幾何在 tabs-inline-action-geometry.ts,三種模式的列再拆要跨檔傳 context 與 class 常數
import * as React from 'react'
import { useLayoutEffect } from '@/design-system/hooks/effects'
import { flattenChildren } from '@/design-system/lib/flatten-children'
import { createPortal } from 'react-dom'
import * as TabsPrimitive from '@radix-ui/react-tabs'
import { cva } from 'class-variance-authority'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  useScrollEdges,
  useScrollByPage,
  useRevealSelected,
  useHorizontalOverflowLabels,
  buildFadeMask,
  ARROW_BUTTON_WIDTH_CSS,
  OverflowScrollArrow,
} from '@/design-system/patterns/horizontal-overflow/horizontal-overflow'
import {
  TABS_TRAILING_CONTROL_CLASS,
  TABS_TRAILING_GAP_CLASS,
  TABS_TRAILING_AFTER_SCROLLER_CLASS,
  TABS_LIST_DEFAULT_LABELS,
  TabsEndSlot,
  resolveTabsEndContent,
  TabsOverflowMenu,
  toTabsOverflowMenuItems,
  useRowOverflowing,
  type TabsListEndContent,
  type TabsListEndContentState,
  type TabsListLabels,
  type TabsOverflowMenuItem,
  type TabsOverflowMenuRenderProps,
} from './tabs-trailing'
import { TabsBeforeSwap, TabsRegistryContext, initialTabValue, useTabsDisabledFallback } from './tabs-disabled-fallback'
import { TabsReorder, TabsReorderContext, useTabsSortableTrigger, type TabsReorderState, type TabsSortableTrigger } from './tabs-reorder'
import { useComposedRefs } from '@/design-system/lib/compose-refs'
import { sharedSizes } from '@/design-system/lib/in-step'
import { hasSlotContent } from '@/design-system/lib/slot-content'

// 「選到就露出來」(horizontal-overflow.spec.md):Tabs 的項目與選中屬性。scroll / menu 兩模式共用,只差兩側箭頭預留寬。
const TABS_REVEAL = { itemSelector: '[role="tab"]', selectedAttribute: { name: 'aria-selected', value: 'true' }, sizesOf: sharedSizes } as const
import { ICON_SIZE, DISCLOSURE_INDICATOR_SIZE, DISCLOSURE_INDICATOR_STROKE_PX } from '@/design-system/tokens/uiSize/icon-size'
import { ChevronDown, ChevronUp, ChevronLeft, ChevronRight } from 'lucide-react'
/** endIcon 是「下拉 / 方向箭頭」的那幾顆(Lucide 別名 ChevronDownIcon 等是同一個元件,參照相等)—— 只有它們走下拉箭頭尺寸 */
const TABS_DISCLOSURE_ARROWS: ReadonlySet<LucideIcon> = new Set([ChevronDown, ChevronUp, ChevronLeft, ChevronRight])
import { STACK_GAP_PX } from '@/design-system/tokens/uiSize/stack-gap'
import { useControllable } from '@/design-system/hooks/use-controllable'
import { isGivenBack } from '@/design-system/lib/overlay-focus-return'
import { pointerFocusGuard, pointerPressActive } from '@/design-system/lib/pointer-focus-guard'
import { relayContextMenu } from '@/design-system/lib/context-menu-relay'
import {
  getTabsInlineActionPaddingRight,
  mergeTabsInlineActionStyle,
  resolveTabsInlineActionPosition,
} from './tabs-inline-action-geometry'
import { followTabsRow } from './tabs-inline-action-row'

/**
 * Tabs — 基於 Radix Tabs，橋接設計系統 token
 *
 * ── 定位 ──
 *   同一上下文底下切換平行的 view。切 view（不是切 value）。
 *   局部內容或欄位的值用 SegmentedControl；有先後順序用 Steps；換到別的對象或別的主功能用 navigation(判準 tabs.spec.md「Tabs 與 SegmentedControl 的分界」)。
 *
 * ── Size ──
 *   sm   --tab-height-sm（32/40），★ 預設(2026-05-17 從 md 改),overlay / chrome / dense
 *   md   --tab-height-md（40/48），future tier 無 recommended use case
 *   lg   --tab-height-lg（48/56 = --chrome-header-height),page-level hero / 獨立 tabs 取代 chrome header
 *
 * ── 寬度行為 ──
 *   Trigger 寬度永遠由內容決定（hug content）+ 左右各一個「焦點框的位置」(見下方 TABS_FOCUS_ROOM_PX)。
 *   字與字的距離為 --layout-space-loose（16px / 24px lg density）;triggers 之間的 gap 扣掉兩側的焦點框位置。
 *
 * ── Trigger 結構 ──
 *   [startIcon?] [label] [suffix: badge? + endIcon?]
 *   slot 間 gap-2，suffix 內 gap-1
 *
 * ── Selected underline ──
 *   使用 ::after 絕對定位在 bottom: -1px，2px primary（2026-07-06 起:持續選中站 base;AI 推導,BL-269），
 *   蓋住 TabsList 的 1px gray border（單一視覺線條，不雙線）。
 *   溢出模式(scroll / menu)的灰線改由外層 TabsOverflowBaseline 畫(遮罩外),TabsList border 只留 1px 透明列給選中底線疊合,
 *   見下方 TabsOverflowBaseline 註解。
 */

// ── 焦點框的位置(2026-11-27,E13 A「零位移補內距」;SSOT = tabs.spec.md「焦點框不壓字」)──
// tab 的焦點框往內畫(`focus-ring-inset`:2px 線、往內退 2px,styles/base.css),而 tab 原本左右零內距 → 鍵盤聚焦時框壓在字上。
// 做法:每個 tab 左右各補「框寬 2px + `--stack-gap` 2px 縫」= 4px(框內緣離字 2px);分頁之間的 gap 少 2 × 4px、
// 第一個 / 最後一個 tab 各往外借 4px、選中底線兩端各縮 4px —— 字、底線的位置與長度都跟補之前一樣,平常畫面 0 像素差。
// 溢出模式(scroll / menu)的捲動容器會裁掉第一個 tab 借出去的 4px,所以捲動容器同樣「負外距撐大、等量內距推回」
//(Combobox `tagRowFocusRoomClass` 同一個做法),遮罩與「選到就露出來」的預留寬跟著加同一個數字,畫面位置不變。
// 值只寫這一處:這個數字經 TabsList 外層的 `--tab-focus-room` 給 CSS 讀,遮罩 / 揭露 / inlineAction 幾何直接用數字。
// CSS 讀它一律帶後備值 0px(`var(--tab-focus-room,0px)`):`tabsTriggerVariants` 是公開出口,在 TabsList 外單獨用時沒有這個變數,
// 沒後備值的話選中底線的 left / right 失效、寬度變 0(2026-11-27 規格核對抓到);後備 0 = 補內距之前的樣子。閘:F7「單獨使用」那一格。
// 閘:scripts/gates/browser/focus-indicator-invariants.mjs F7(框內緣到字 ≥ 2、平常畫面字與底線位置不變)。
const TABS_FOCUS_RING_WIDTH_PX = 2 // = styles/base.css `@utility focus-ring-inset` 的線寬(outline: 2px)
const TABS_FOCUS_ROOM_PX = TABS_FOCUS_RING_WIDTH_PX + STACK_GAP_PX
const TABS_FOCUS_ROOM_STYLE = { '--tab-focus-room': `${TABS_FOCUS_ROOM_PX}px` } as React.CSSProperties
// lg:分頁蓋在底線那 1px 列上(tabsTriggerVariants lg 的 -mb-px),⌄ 與尾端插槽就不再讓那 1px(tabs-trailing.tsx),中線才跟字同一條
const TABS_LG_ROW_STYLE = { ...TABS_FOCUS_ROOM_STYLE, '--tab-line-row': '0px' } as React.CSSProperties
// 溢出模式的捲動容器:裁切邊往外推一個焦點框的位置,內容(tablist)用等量內距推回原位
const TABS_SCROLLER_FOCUS_ROOM_CLASS = '-mx-[var(--tab-focus-room,0px)] px-[var(--tab-focus-room,0px)]'
// 選單模式(menu)的捲動容器(BL-632;scroll-area.spec.md「捲動區撐到邊界」做法 4「負外距把內距搬進內容」):
//   左邊往外推「焦點框位置」與「容器注入的內距 --tab-inset(頁首的 loose,HEADER_TABS_SLOT_WRAPPER_CLASS)」較大的那個、等量內距推回 ——
//   頁首裡捲動區撐到頁首邊,捲動中的分頁一路捲到頁首邊才被切;捲回開頭第一個字照舊離邊一份 loose。單獨使用時沒有 --tab-inset = 只推焦點框位置(同上一個常數)。
//   右邊照舊只推焦點框位置:接著的是 ⌄ / 尾端插槽(TABS_TRAILING_AFTER_SCROLLER_CLASS 留同一個焦點框位置 → 捲動區的裁切邊 = 鈕的左緣)。
// 捲動模式(scroll)不用這個:左右箭頭蓋在捲動區兩端,箭頭就是邊界(捲動內容在箭頭底下淡出),箭頭照頁首內容列對齊、離邊一份 loose。
const TABS_MENU_SCROLLER_ROOM_CLASS =
  'ml-[calc(-1_*_max(var(--tab-focus-room,0px),var(--tab-inset,0px)))] pl-[max(var(--tab-focus-room,0px),var(--tab-inset,0px))] -mr-[var(--tab-focus-room,0px)] pr-[var(--tab-focus-room,0px)]'
// 選單模式後面接著 ⌄ / 尾端插槽時,最後一個字到它的那一份 loose 放進捲動內容(tablist 尾端):扣掉鈕左邊留的焦點框位置,合起來 = 一份 loose。這裡是 `data-end-room` 的值,留多寬寫在 tabs.css
const TABS_LIST_END_BEFORE_TRAILING = 'tabs'
// 遮罩兩端整段全透明的寬(= 捲動區的裁切邊到「該露字的邊界」的距離;horizontal-overflow buildFadeMask,2026-12-17 BL-632 同族):
//   捲動模式:捲動容器外推一個焦點框位置 + 箭頭實際寬(跟著密度,ARROW_BUTTON_WIDTH_CSS)→ 淡出從箭頭內緣開始。
//   選單模式起始端:捲動容器外推的「焦點框位置與 --tab-inset 較大者」裡,超出容器邊的那一段 = max(0, 焦點框位置 − --tab-inset)
//     → 單獨使用 = 焦點框位置(淡出從 Tabs 邊開始)、頁首裡 = 0(淡出從頁首邊開始);尾端捲動區貼 ⌄ / 尾端插槽 = 0。
//   「選到就露出來」的遮擋寬傳同一個值。
const TABS_SCROLL_MASK_RESERVE = `calc(${ARROW_BUTTON_WIDTH_CSS} + ${TABS_FOCUS_ROOM_PX}px)`
const TABS_MENU_MASK_RESERVE_START = `max(0px, ${TABS_FOCUS_ROOM_PX}px - var(--tab-inset, 0px))`

// ── Size context ──
type TabsSize = 'sm' | 'md' | 'lg'
type TabsOverflow = 'none' | 'scroll' | 'menu'

interface TabsContextValue {
  size: TabsSize
}
const TabsContext = React.createContext<TabsContextValue>({ size: 'md' })

// ── Inline-action overlay context(2026-07-18 決策1,axe aria-required-children 正規修)──
// role=tablist 只能擁有 role=tab;per-tab inlineAction(如「更多 ▾」dropdown)若 DOM-在 tablist 內
// = critical 違規(axe 實測確認)。Radix 要求 trigger 為 TabsList 的 React 子代(roving focus
// context),故 trigger 必 DOM-在 tablist 內;唯一正規解 = 把 action **portal 出 tablist** 到一個
// sibling overlay 層,以 trigger 的量測座標定位(涵蓋 3 種 overflow 模式,viewport-relative)。
// aria-owns 不可行:axe required-children 計 DOM-owned 子代,不因 aria-owns 排除。
// 代價(user 2026-07-18 接受):鍵盤 Tab 序 = 全部 tab 後才到 action(action 現為 overlay 內獨立 tab stop)。
const TabsActionOverlayContext = React.createContext<HTMLDivElement | null>(null)

// ── Root ──
// Wrap Radix Tabs 以支援 value/onValueChange 的 context pass-through
// （menu 模式的 overflow items 需要能 proxy click 觸發同一個 onValueChange）
interface TabsProps extends React.ComponentPropsWithoutRef<typeof TabsPrimitive.Root> {}

const TabsValueContext = React.createContext<{
  value?: string
  onValueChange?: (value: string) => void
}>({})


/** 選單要列出的分頁:Fragment 包的與條件渲染的照 `lib/flatten-children.ts` 攤平,只留元素(tablist 裡的 triggers 原樣渲染,不經這裡) */
const tabTriggers = (children: React.ReactNode): React.ReactElement[] =>
  flattenChildren(children).filter((child): child is React.ReactElement => React.isValidElement(child))

const Tabs = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.Root>,
  TabsProps
>(({ value, onValueChange, defaultValue, children, ...props }, ref) => {
  // Wrapper mirror 是 Tabs 與 overflow menu proxy 的共同 SSOT。空字串代表尚未選取，
  // 因此 Radix 從 mount 起恆為 controlled；未提供 defaultValue 的第一次選取也不會
  // 從 value=undefined 翻成字串而觸發 uncontrolled → controlled 警告。
  // 預設頁停用時第一次畫就換成第一個可用的(tabs.spec.md「目前的分頁被停用時」;tabs-disabled-fallback.ts)
  const [initialValue] = React.useState(() =>
    value === undefined
      ? initialTabValue(defaultValue ?? '', children, { trigger: TabsTrigger, skip: [Tabs, TabsContent] })
      : defaultValue ?? '')
  const [currentValue, setCurrentValue] = useControllable<string>({
    value,
    defaultValue: initialValue,
    onChange: onValueChange,
  })
  const registry = useTabsDisabledFallback({ value: currentValue, controlled: value !== undefined, manual: props.activationMode === 'manual', select: setCurrentValue })
  // 一開始就換過頁也要讓產品知道現在是哪一頁;只通知一次
  const initialChange = React.useRef(value === undefined && initialValue !== (defaultValue ?? '') ? initialValue : null)
  React.useEffect(() => {
    if (initialChange.current === null) return
    const next = initialChange.current
    initialChange.current = null
    onValueChange?.(next)
  }, [onValueChange])

  const valueContext = React.useMemo(
    () => ({ value: currentValue, onValueChange: setCurrentValue }),
    [currentValue, setCurrentValue]
  )

  return (
    <TabsRegistryContext.Provider value={registry}>
      <TabsValueContext.Provider value={valueContext}>
        <TabsBeforeSwap value={currentValue} swap={registry.swap} />
        <TabsPrimitive.Root
          ref={ref}
          value={currentValue}
          onValueChange={registry.pick}
          {...props}
          // 鍵盤走進整排 → 選中的那一顆。Radix 平常自己會送;滑鼠按過分頁或它開的選單之後,它把下一次當成滑鼠點的,焦點就停在整排容器、方向鍵沒反應
          onFocus={(e) => {
            props.onFocus?.(e)
            if (e.target.matches('[data-slot="tabs-list"]:focus-visible')) e.target.querySelector<HTMLElement>('[data-state="active"]')?.focus()
          }}
          // Root 本來是裸 Radix(`display: block`),在「高度受限的 flex column 容器」裡會**斷鏈**:
          // Dialog / Sheet 的契約是 header/footer `shrink-0` + Body `flex-1 min-h-0` → 空間不夠時 body 內捲
          // (`dialog.spec.md`「父層契約」:「內容溢出走 body 捲動」)。但只要中間夾一層 `display: block` 且
          // `min-height: auto` 的 wrapper,那層就收縮不了,整包內容原樣頂出容器 —— 2026-09-12 user 截圖的
          // 「dialog body 內容超出容器」正是這個:Tabs Root 在 204px 的 dialog 裡撐到 271px。
          // Root 自己成為可收縮的 flex column 之後,這條鏈在任何容器裡都自然接上,consumer 不需要背咒語。
          // 不受限的容器裡 `flex: 0 1 auto` 的 basis 仍是內容高,所以一般用法幾何完全不變(已逐 story 比對 Δ=0)。
          className={cn(
            'flex min-h-0 data-[orientation=horizontal]:flex-col data-[orientation=vertical]:flex-row',
            props.className
          )}
        >
          {children}
        </TabsPrimitive.Root>
      </TabsValueContext.Provider>
    </TabsRegistryContext.Provider>
  )
})
Tabs.displayName = 'Tabs'

// ── List ──
// data-slot="tabs-list" 契約(2026-07-30):三種 overflow 模式的 role=tablist 元素
// (TabsPrimitive.List)一律自標 `data-slot="tabs-list"`,供容器與閘以 attribute contract 找到 tablist。
// header 的內距(HEADER_TABS_SLOT_WRAPPER_CLASS)2026-11-29 起不再注入在它身上,改注入 `data-tabs-inset`(見下方 TABS_INSET_ATTR;
// none 模式兩個標記在同一個元素上,溢出模式 / 有尾端插槽時在捲動區外的分頁列)。
// 對齊 shadcn v4 tabs.tsx `<TabsPrimitive.List data-slot="tabs-list">` idiom
// (https://github.com/shadcn-ui/ui/blob/main/apps/v4/registry/new-york-v4/ui/tabs.tsx)
// + DS 既有 data-unbounded 標記式契約(overlay-surface.tsx CHROME_UNBOUNDED_SLOT)。
// 背景:beta.86 inlineAction overlay(fc2a3a5c)包 `<div class="relative">` 後,tablist DOM 深度
// 不再穩定,結構性 direct-child 選擇器不可靠 → 顯式契約免疫未來 DOM 重構。
// TabsList 基礎 class — inline-flex 單列 + gap-loose + 底部 border-divider
// 2026-05-18 改 border-border → border-divider(per user verbatim「我認為應該把 tabs 的
// 下底線統一改成是 divider 色吧?」+「做」approval):
// - 跟 Dialog / Sheet / Popover / Sidebar header `border-b border-divider`(neutral-4)同色
// - tabs 進 header(tabsSlot)時 tabs underline = chrome separator,跟 dialog 其他 separator 視覺一致
// - Selected trigger 2px primary 仍 overlay underlying divider(對比 primary >> divider 不弱)
// - 對齊 `color.spec.md`「T-junction connectivity 原則」段 outer-vs-divider 判準(Dialog 結構,T-junction 思路適用)
const TABS_LIST_BASE = [
  'inline-flex items-stretch',
  // 字與字的距離 = --layout-space-loose;每個 tab 左右各多一個焦點框的位置(TABS_FOCUS_ROOM_PX),gap 扣掉兩份
  'gap-[calc(var(--layout-space-loose)_-_2_*_var(--tab-focus-room,0px))]',
  'border-b border-divider',
].join(' ')

// 溢出模式(scroll / menu)的 TabsList:border 寬度保留、顏色透明,灰線改由外層 TabsOverflowBaseline 畫(見其註解)。
// 寬度保留的理由:選中底線 `after:bottom-[-1px]` 的下半要疊在這 1px 列上;拿掉 border,tablist 矮 1px,
// 下半落到捲動容器(overflow-y-hidden)外被裁掉 → 選中底線只剩 1px。
const TABS_OVERFLOW_LIST_CLASS = 'min-w-full border-transparent'

/**
 * 溢出模式(scroll / menu)的分頁列灰線(2026-11-17)。
 *
 * 為什麼不是 TabsList 自己的 border:溢出模式的 TabsList 在帶 mask-image 的捲動容器裡,遮罩淡化的是整個內容 ——
 * 連 border 一起淡掉。scroll 模式右箭頭底下沒有線;menu 模式捲動區右端淡掉,⌄ 容器自己的 border 才接上,中間斷一格。
 * 違反 tabs.spec.md「TabsList 容器寬度」:底線連成整條、右端達內容區邊緣。
 *
 * 做法:畫在遮罩**外**的外層容器(absolute 貼底、寬 = 外層全寬,含箭頭與 ⌄ 底下),一處 owner。
 * 繪製順序:它在 DOM 裡排在捲動容器前面。捲動容器有 mask → 自成疊放層;沒有 mask(塞得下)時 tab 本身是 relative —— 兩種情況都在它之後繪製,
 * 選中 tab 的 2px 主色底線(::after)蓋在它上面,不會被灰線蓋掉下半(閘:header-tabs-slot-invariants W1-選中底線)。
 *
 * TabsList 的 border 在溢出模式改透明(TABS_OVERFLOW_LIST_CLASS),不是兩條一起畫:`--divider` 是 9% 黑(color.spec.md `border-divider` 列),
 * 兩層疊起來,沒淡出的地方約 17%、淡出區回到 9% —— 一條線兩種深淺,也比其他 chrome 分隔線深。
 */
function TabsOverflowBaseline() {
  return (
    <div
      aria-hidden
      data-tabs-baseline
      className="pointer-events-none absolute inset-x-0 bottom-0 border-b border-divider"
    />
  )
}

// 分頁列尾端的兩件工具(尾端插槽 `endContent`、⌄ 與它的面板)住 tabs-trailing.tsx(2026-11-29,0.1.0-beta.154;
// SSOT = tabs.spec.md「尾端插槽」「⌄ 面板內容」)。

/**
 * 容器的左右內距該加在哪一層(2026-11-29,0.1.0-beta.154;header-canonical.spec.md W2、tabs.spec.md「TabsList 容器寬度」)。
 * Tabs 在「要吃容器內距」的那一個元素上標 `data-tabs-inset`,ChromeHeader / SurfaceHeader 的 tabsSlot 對它注入 `--layout-space-loose`
 *(HEADER_TABS_SLOT_WRAPPER_CLASS):
 *   - none 模式、沒有尾端插槽 → tablist 自己(灰線是它的 border,要跨滿;內距只把分頁推進來,不會捲)。
 *   - scroll / menu 模式、或 none + 尾端插槽 → 分頁列最外層(灰線 TabsOverflowBaseline 那一層):內距落在捲動區、⌄、尾端插槽**外面**,
 *     灰線 absolute 貼 padding box 照樣跨滿到邊。同一層另外拿到 `--tab-inset`(= 注入的內距):menu 模式的捲動區用它把左邊推回頁首邊
 *     (TABS_MENU_SCROLLER_ROOM_CLASS,BL-632「捲動區撐到邊界」),內距改放在捲動內容裡;scroll 模式的左右箭頭就是邊界,不推。2026-11-29 前一律注入在 tablist(捲動區**裡面**):內距跟著內容捲走(捲到底分頁字被切在
 *     頁首邊上)、套不到 ⌄ / 尾端插槽(⌄ 右緣貼頁首邊、最後一個字到 ⌄ 32 = 兩份 loose)—— user 2026-11-29 原話(問句):「為何 tabs內的元素看起來幾乎貼邊？」。
 * 閘:scripts/gates/browser/header-tabs-slot-invariants.mjs W2-溢出(頁首裡 ⌄ / 箭頭 / 捲動區的內距、最後一個字到 ⌄,標準與寬鬆密度)。
 */
const TABS_INSET_ATTR = { 'data-tabs-inset': '' } as const

interface TabsListBaseProps
  extends React.ComponentPropsWithoutRef<typeof TabsPrimitive.List> {
  size?: TabsSize
  /**
   * Overflow 處理模式。詳見 tabs.spec.md 的 overflow 段。
   *   'none'   ★ 預設，不處理，triggers 溢出父容器（適用 tabs 數量可控的情境）
   *   'scroll' 單行橫向滾動 + 邊緣 fade mask
   *   'menu'   show-all navigator——全部 triggers 一直顯示在底層 overflow-x-auto 捲動容器內,
   */
  overflow?: TabsOverflow
  /**
   * 尾端插槽(2026-11-29):緊接最後一個分頁、在 `role=tablist` 之外的內容,典型是「+」新增分頁
   * (建議 `<Button variant="text" size="sm" iconOnly startIcon={Plus} aria-label="新增檢視" />`,與 ⌄ 同一個樣式)。
   * 幾何與 ⌄ 相同(離捲動區 `--layout-space-loose`、右邊不另留白、分隔線延伸到它底下)。分頁放不下時:scroll / menu 模式它留在右端、
   * 分頁在它左邊捲;none 模式不處理溢出,它跟著分頁一起超出外框(要留在右端請用 scroll / menu)。
   * 寫成函式可拿到 `{ overflowing }`,自己決定放不下時要不要畫(例:放不下就交給 ⌄,面板裡另放新增入口 —— 回傳 null 就整個不畫)。
   * 與 ⌄ 同時出現時順序是 [尾端插槽][⌄]。放不下就收起時,收起後換上的 ⌄ 與它同寬才不會在放得下 / 放不下之間來回跳 ——
   * 所以建議同一個樣式;none 模式沒有 ⌄ 接手,收起會來回跳,要收放請用 menu 模式。見 tabs.spec.md「尾端插槽」。
   */
  endContent?: TabsListEndContent
  /**
   * ⌄ 面板的內容(2026-11-29;只有 `overflow="menu"` 有 ⌄):不傳 = DS 預設的分頁清單(DropdownMenu,點了切分頁);
   * 傳了 = 點 ⌄ 開一個面板(Popover,寬度跟內容),裡面放這個函式回傳的內容 —— 例:可排序的檢視清單 + 底部「新增檢視」。
   * 拿到 `{ items, value, select, close }`;面板的讀屏名稱 = ⌄ 的讀屏名稱。見 tabs.spec.md「⌄ 面板內容」。
   */
  renderOverflowMenu?: (props: TabsOverflowMenuRenderProps) => React.ReactNode
  /**
   * ⌄ 與左右箭頭的讀屏名稱(Partial,與 DS 預設合併;2026-11-29)。取值順序照 `lib/i18n/README.md`「Fallback chain」:
   * 這裡 → I18nProvider 的 `tabs.scrollLeft` / `tabs.scrollRight` → 預設「向左捲動」/「向右捲動」;
   * ⌄ 的 `overflowMenu(count)` 同一條路,provider 的 `tabs.overflowMenu` 收函式(預設「頁籤選單（共 N 個）」)。
   */
  labels?: Partial<TabsListLabels>
}

/**
 * 分頁列直接拖曳排序(2026-12-01,BL-061;user 2026-11-29「這題可以」,預設不開)。見 tabs.spec.md「拖曳排序」。
 * - `enableReorder`:開關。不傳 / false = 不能拖,畫面與行為跟沒有這個參數時一樣。
 * - `onReorder(values)`:放下且順序真的變了才呼叫,收到全部分頁的新順序(TabsTrigger 的 value);順序由產品持有 ——
 *   照它改 children 的順序才會生效(⌄ 面板讀同一份 children,所以跟著變)。開了開關就必填(型別層擋,M23(f):沒有內建行為的回呼不能省)。
 */
type TabsListReorderProps =
  | { enableReorder?: false; onReorder?: (values: string[]) => void }
  | { enableReorder: true; onReorder: (values: string[]) => void }

type TabsListProps = TabsListBaseProps & TabsListReorderProps

const TabsList = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.List>,
  TabsListProps
>(({ className, size = 'sm', overflow = 'none', endContent, renderOverflowMenu, labels: labelsProp, enableReorder = false, onReorder, children, ...props }, ref) => {
  const tabsSizeContext = React.useMemo(() => ({ size }), [size])
  // Overlay 層(決策1):per-tab inlineAction 由 TabsTrigger portal 到此,DOM-在 tablist 外,
  // 以量測座標定位在對應 tab 之上。pointer-events-none(action span 自帶 auto);z 疊在 tab 之上。
  const [overlayEl, setOverlayEl] = React.useState<HTMLDivElement | null>(null)
  const labels = useHorizontalOverflowLabels('tabs', TABS_LIST_DEFAULT_LABELS, labelsProp)
  // 尾端插槽的外框形狀看「有沒有傳 endContent」,不看它這一次回傳什麼:放不下時產品收起「+」,
  // 捲動容器不能因此重掛(捲動位置、量測都會重來)
  const hasEnd = endContent !== undefined

  let listNode: React.ReactNode
  if (overflow === 'scroll') {
    listNode = (
      <ScrollTabsList ref={ref} className={className} endContent={endContent} hasEnd={hasEnd} labels={labels} {...props}>
        {children}
      </ScrollTabsList>
    )
  } else if (overflow === 'menu') {
    listNode = (
      <MenuTabsList
        ref={ref}
        className={className}
        endContent={endContent}
        hasEnd={hasEnd}
        renderOverflowMenu={renderOverflowMenu}
        labels={labels}
        {...props}
      >
        {children}
      </MenuTabsList>
    )
  } else if (hasEnd) {
    listNode = (
      <NoneTabsListWithEnd ref={ref} className={className} endContent={endContent} {...props}>
        {children}
      </NoneTabsListWithEnd>
    )
  } else {
    // none（預設）
    listNode = (
      <TabsPrimitive.List
        ref={ref}
        data-slot="tabs-list"
        {...TABS_INSET_ATTR}
        className={cn(TABS_LIST_BASE, 'w-full', className)}
        {...props}
      >
        {children}
      </TabsPrimitive.List>
    )
  }

  // 拖曳排序(BL-061;tabs-reorder.tsx):開了才包 DndContext,分頁清單與 ⌄ 面板同一份(toTabsOverflowMenuItems);沒開 = 原樣,DOM 一個節點都不多
  const reorderItems = React.useMemo(
    () => (enableReorder ? toTabsOverflowMenuItems(tabTriggers(children)) : []),
    [enableReorder, children]
  )
  if (enableReorder && onReorder) {
    listNode = <TabsReorder items={reorderItems} onReorder={onReorder}>{listNode}</TabsReorder>
  }

  return (
    <TabsContext.Provider value={tabsSizeContext}>
      <TabsActionOverlayContext.Provider value={overlayEl}>
        {/* --tab-focus-room 的唯一宣告處(值 = TABS_FOCUS_ROOM_PX);tablist、捲動容器、每個 trigger 都在它底下 */}
        <div className="relative" style={size === 'lg' ? TABS_LG_ROW_STYLE : TABS_FOCUS_ROOM_STYLE}>
          {listNode}
          {/* inline-action overlay:sibling of tablist(非其 DOM 子代)→ 修 axe aria-required-children */}
          <div ref={setOverlayEl} className="pointer-events-none absolute inset-0 z-10" />
        </div>
      </TabsActionOverlayContext.Provider>
    </TabsContext.Provider>
  )
})
TabsList.displayName = 'TabsList'

// ── 溢出模式捲動區的樣式(scroll / menu 共用)──
// 有遮罩 = 捲得動 → 捲動區同時自己一層(BL-907):沒有的話,每次開始捲都要等主執行緒。疊在上面、會接指標的箭頭也要(TABS_ARROW_LAYER_CLASS)。
// 只在有遮罩時給:遮罩底下的字本來就是灰階,自己一層不會改字的邊緣;沒有遮罩時字可能是次像素的,給了會變灰階。
const tabsScrollerStyle = (maskImage: string | undefined): React.CSSProperties => ({
  maskImage,
  WebkitMaskImage: maskImage,
  willChange: maskImage ? 'scroll-position' : undefined,
})
// 會捲的兩種模式:一欄 `minmax(0, 1fr)` 的格線,最寬仍是全部分頁、最窄算 0,整組才准比全部分頁窄(跟標題同一排時不凸出外層)。
// 寫在這一層、不在最外層寫 `min-w-0`:`none` 不會捲,最外層一縮,分頁就超出自己的框、蓋到旁邊的鈕(tabs.spec.md「內部結構」)
const TABS_SCROLLER_FITS_CLASS = 'grid min-w-0 grid-cols-1'
const TABS_ARROW_LAYER_CLASS = '[&>[data-overflow-arrow]]:will-change-[opacity]'

// ── Scroll mode ──
//
// 共同策略:
//   - 容器 overflow-x-auto + overflow-y-hidden(真的可滾;明示 y-hidden 阻 CSS overflow-3 spec「一軸 auto 時另軸 visible compute auto」)
//   - 選中 / 鍵盤焦點 / 容器尺寸改變 → useRevealSelected 把那個 tab 置中(對齊 B,兩端夾住;horizontal-overflow.spec.md「選到就露出來」)。
//     2026-11-11 前這裡寫「鍵盤焦點可 scroll-into-view」,實測不成立:Chromium 對水平「部分可見」的項目 focus 不捲,
//     方向鍵選中的 tab 可以整顆落在箭頭 + 淡出底下(可讀 0)。
//   - 分頁列底邊兩件事分兩個 owner(2026-11-17):
//     · TabsList 的 border-b(TABS_LIST_BASE)負責「和選中底線疊合」—— 選中 tab 的 `after:bottom:-1px` 下半疊在這 1px 列上;
//       它留在捲動容器裡、不搬到 outer(outer border-b 在捲動容器外,下半會被 overflow-y-hidden 裁掉,2026-05-19 y promote bug)。
//       溢出模式這條 border 只留寬度、顏色透明(TABS_OVERFLOW_LIST_CLASS)。
//     · outer 的 TabsOverflowBaseline 負責「灰線連成整條」—— 畫在遮罩外,淡出區、箭頭與 ⌄ 底下也有線(捲動容器的遮罩會連 border 一起淡掉)。
//   - mask / arrow / fade 全部從 horizontal-overflow pattern module 取得——
//     參見 `patterns/horizontal-overflow/horizontal-overflow.spec.md`
//   - Menu 模式 = scroll 模式 + 額外的 ⌄ quick-jump button,點 menu item 只觸發 onValueChange,
//     置中由同一個 useRevealSelected 做(與直接點、方向鍵同一條)
// 單行水平滾動 + 邊緣 fade mask 延伸到 arrow button 底下 + 左右 always-visible arrows
//   - 鍵盤: Radix 原生方向鍵(自動啟用 = 選中改變)→ useRevealSelected 置中
//   - Trackpad: 兩指橫向滑動
//   - 滑鼠滾輪: 點 arrow buttons (Shift+wheel 太隱晦)

/** scroll / menu / none+尾端插槽 三種列共用:尾端插槽與讀屏名稱(TabsList 已解析好) */
interface TabsListModeProps extends React.ComponentPropsWithoutRef<typeof TabsPrimitive.List> {
  endContent?: TabsListEndContent
  /** 有傳 endContent(看 prop 有沒有給,不看這一次畫不畫;見 TabsList 註解) */
  hasEnd?: boolean
  labels?: TabsListLabels
}

const ScrollTabsList = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.List>,
  TabsListModeProps
>(({ className, children, endContent, hasEnd = false, labels = TABS_LIST_DEFAULT_LABELS, ...props }, ref) => {
  const { scrollRef, atStart, atEnd, canScroll } = useScrollEdges<HTMLDivElement>()
  const scrollByPage = useScrollByPage(scrollRef)
  // 捲動容器兩側各外推一個焦點框的位置(TABS_SCROLLER_FOCUS_ROOM_CLASS)→ 預留寬 = 箭頭實際寬 + 同一個數字,淡出從箭頭內緣開始
  useRevealSelected(scrollRef, { ...TABS_REVEAL, reserveArrowWidth: TABS_SCROLL_MASK_RESERVE })
  const maskImage = buildFadeMask({
    canScroll,
    atStart,
    atEnd,
    reserveArrowWidth: TABS_SCROLL_MASK_RESERVE,
  })

  const scrollArea = (
    // 2026-05-19 fix(scroll-overflow underline clip + y auto-promote):
    //   outer 撤 `border-b` → 「和選中底線疊合」的那 1px 列交給 `TabsList`(TABS_LIST_BASE 的 border-b)
    //   把 trigger `after:bottom-[-1px]` 2px underline 的下半部 1px 收進 list border-box,
    //   再加 `overflow-y-hidden` 明示阻 browser y auto-promote(CSS overflow-3 spec:
    //   overflow-x:auto + overflow-y:visible 必 compute auto)。
    //   不加 `pb-px`(list border 已接 -1px 部分,加 pb 多 1px 多餘空白)。
    // 2026-11-17 灰線本身改由 outer 的 TabsOverflowBaseline 畫(遮罩外,右箭頭底下也連著);TabsList border 只留透明的 1px 列。
    //   原本灰線就是 TabsList border,在帶 mask 的捲動容器裡,右側 箭頭 32 + 淡出 16px 連線一起淡掉(箭頭底下沒有線)。
    //   同步 horizontal-overflow.spec.md「典型 scroll 模式組裝」「典型 menu 模式組裝」與 tabs.spec.md「TabsList 容器寬度」。
    // 2026-11-29 有尾端插槽時:捲動區(含兩側箭頭)跟著內容寬、放不下才縮(flex 0 1 auto),插槽緊接在它後面;沒有時撐滿(flex-1)。
    //   灰線一律由外面那一列畫(延伸到插槽底下);那一列也是吃容器內距的那一層(TABS_INSET_ATTR):內距在這裡(箭頭的定位框)外面,
    //   箭頭貼捲動區的邊、不貼頁首的邊 —— 2026-11-29 前沒有尾端插槽時這裡就是最外層,頁首內距只能注入在 tablist(跟著內容捲走)。
    <div className={cn('relative', TABS_SCROLLER_FITS_CLASS, hasEnd ? 'flex-initial' : 'flex-1', TABS_ARROW_LAYER_CLASS)}>
      <div
        ref={scrollRef}
        className={cn('overflow-x-auto overflow-y-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden', TABS_SCROLLER_FOCUS_ROOM_CLASS)}
        style={tabsScrollerStyle(maskImage)}
      >
        <TabsPrimitive.List
          ref={ref}
          data-slot="tabs-list"
          className={cn(TABS_LIST_BASE, TABS_OVERFLOW_LIST_CLASS, className)}
          {...props}
        >
          {children}
        </TabsPrimitive.List>
      </div>
      {!atStart && canScroll && (
        <OverflowScrollArrow direction="left" aria-label={labels.scrollLeft} onClick={() => scrollByPage('left')} />
      )}
      {!atEnd && canScroll && (
        <OverflowScrollArrow direction="right" aria-label={labels.scrollRight} onClick={() => scrollByPage('right')} />
      )}
    </div>
  )
  return (
    <div {...TABS_INSET_ATTR} className="relative flex items-stretch">
      {/* 排在捲動區前面 = 先畫;捲動容器(mask 自成疊放層)與箭頭蓋在它上面,選中底線不被灰線蓋 */}
      <TabsOverflowBaseline />
      {scrollArea}
      {hasEnd && <TabsEndSlot endContent={endContent} overflowing={canScroll} />}
    </div>
  )
})
ScrollTabsList.displayName = 'ScrollTabsList'

// ── none 模式 + 尾端插槽(2026-11-29)──
// none 模式本來的 TabsList 撐滿(w-full)、灰線是它自己的 border;有尾端插槽時 TabsList 改成跟著內容寬,插槽才能緊接最後一個分頁 ——
// 灰線改由外面這一列畫(同溢出模式的 TabsOverflowBaseline),TabsList 的 border 只留透明的 1px 列給選中底線疊合,延伸到插槽底下、右端達邊緣。
// 不處理溢出(none 的定義),放不下就照樣超出;overflowing 量這一列有沒有超出(useRowOverflowing)。
const NoneTabsListWithEnd = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.List>,
  TabsListModeProps
>(({ className, children, endContent, ...props }, ref) => {
  const [rowEl, setRowEl] = React.useState<HTMLDivElement | null>(null)
  const overflowing = useRowOverflowing(rowEl)
  return (
    <div ref={setRowEl} {...TABS_INSET_ATTR} className="relative flex items-stretch">
      <TabsOverflowBaseline />
      <TabsPrimitive.List
        ref={ref}
        data-slot="tabs-list"
        className={cn(TABS_LIST_BASE, 'border-transparent', className)}
        {...props}
      >
        {children}
      </TabsPrimitive.List>
      <TabsEndSlot endContent={endContent} overflowing={overflowing} />
    </div>
  )
})
NoneTabsListWithEnd.displayName = 'NoneTabsListWithEnd'

// ── Menu mode ──
// Show-all navigator pattern:
//   - Menu 永遠顯示全部 tabs,active 的用 checked 標記 (單選語意)
//   - 點 menu item = onValueChange;選中一改,useRevealSelected 把該 tab 捲到視圖中央(與直接點、方向鍵同一條)
//   - Menu 內容穩定,跟 scroll 位置無關,使用者對「⌄ = navigator」的直覺一致
//
// 為什麼底層仍是 overflow-x-auto 而非 overflow-hidden:
//   - 置中靠捲動容器的 scrollLeft(useRevealSelected 的 scrollTo),需要真實 scroll 容器;trackpad 兩指橫滑也要
//   - scrollbar 用 CSS 隱藏,視覺看不出來
//
// Fade mask 純視覺,軟化內容硬邊,跟 menu 機制正交 (兩者可並存)。
// Menu button 出現條件: canScroll (有溢出空間才需要 navigator)。

// code-quality-allow: long-function — foundational composite main body — 拆 sub-fn 會複雜化 local state / ref / context binding
const MenuTabsList = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.List>,
  TabsListModeProps & { renderOverflowMenu?: (props: TabsOverflowMenuRenderProps) => React.ReactNode }
>(({ className, children, endContent, hasEnd = false, labels = TABS_LIST_DEFAULT_LABELS, renderOverflowMenu, ...props }, ref) => {
  const { scrollRef, atStart, atEnd, canScroll } = useScrollEdges<HTMLDivElement>()
  const { onValueChange, value: activeValue } = React.useContext(TabsValueContext)
  // 不用 useOverflowIndices:menu 永遠顯示全部,不需要動態 overflow 計算。
  // 預留寬 = 捲動容器起始端外推、超出容器邊的那一段(TABS_MENU_MASK_RESERVE_START);menu 模式沒有箭頭
  useRevealSelected(scrollRef, { ...TABS_REVEAL, reserveArrowWidth: TABS_MENU_MASK_RESERVE_START })

  // Fragment-safe:攤平 <>…</> 讓條件渲染的溢出 tabs 也進 dropdown(見 tabTriggers)
  const items = React.useMemo(
    () => tabTriggers(children),
    [children]
  )
  const menuItems = React.useMemo(() => toTabsOverflowMenuItems(items), [items])
  // 尾端插槽這一輪真的畫出東西嗎(endContent 寫成函式可回 null:放不下就不畫「+」)—— 決定 ⌄ 前面是插槽還是捲動區、tablist 尾端要不要留字到鈕的 loose
  const endShown = hasEnd && resolveTabsEndContent(endContent, canScroll) !== null

  // Menu 模式沒有 arrows,但仍套 fade mask 軟化內容硬邊:起始端只透明超出容器邊的那一段、尾端貼 ⌄ 不留(TABS_MENU_MASK_RESERVE_START 註解)
  const maskImage = buildFadeMask({ canScroll, atStart, atEnd, reserveArrowWidth: TABS_MENU_MASK_RESERVE_START, reserveEndWidth: 0 })

  return (
    // 2026-05-19 fix(scroll-overflow underline clip + y auto-promote,parallel to ScrollTabsList):
    //   outer 改 items-stretch(⌄ 容器與捲動區同高)+ 撤 border。
    //   list 套 TABS_LIST_BASE(border-b = 和選中底線疊合的 1px 列),inner scroll 加 overflow-y-hidden。
    // 2026-11-17 灰線改由 outer 的 TabsOverflowBaseline 一處畫完(遮罩外、橫跨捲動區與 ⌄ 底下),outer 加 relative 給它定位:
    //   原本是 TabsList border(在帶 mask 的捲動容器裡,右端 16px 跟著淡掉)+ ⌄ 容器自帶 border-b 兩段接起來,
    //   淡出那段斷一格。⌄ 容器不再畫線,改 pb-px 讓出最底那 1px 列(同 TabsList 的透明 border 列)——
    //   ⌄ 照舊在「扣掉線那一列」的高度裡置中,與分頁文字同一條中線(拿掉後不補,⌄ 會往下偏 0.5px)。
    // 2026-11-29 這一列也是吃容器內距的那一層(TABS_INSET_ATTR):⌄ 右緣離頁首邊一份 loose。
    // 2026-12-17(BL-632)捲動區撐到邊:左邊推回頁首邊(TABS_MENU_SCROLLER_ROOM_CLASS)、右邊貼 ⌄ / 尾端插槽,兩份 loose 都放進捲動內容
    //   (左 = 捲動容器的等量內距,右 = tablist 尾端 TABS_LIST_END_BEFORE_TRAILING)—— 修前捲動中的分頁在頁首邊內 16px、⌄ 左邊 12px 就被切掉。
    <div {...TABS_INSET_ATTR} className="relative flex items-stretch">
      {/* 排在捲動容器前面 = 先畫;捲動容器(mask 自成疊放層)蓋在它上面,選中底線不被灰線蓋 */}
      <TabsOverflowBaseline />
      {/* 有尾端插槽時捲動區跟著內容寬、放不下才縮(flex 0 1 auto),插槽才緊接最後一個分頁;沒有時照舊撐滿(flex-1) */}
      <div className={cn(TABS_SCROLLER_FITS_CLASS, hasEnd ? 'flex-initial' : 'flex-1')}>
        <div
          ref={scrollRef}
          className={cn('overflow-x-auto overflow-y-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden', TABS_MENU_SCROLLER_ROOM_CLASS)}
          style={tabsScrollerStyle(maskImage)}
        >
          <TabsPrimitive.List
            ref={ref}
            data-slot="tabs-list"
            className={cn(TABS_LIST_BASE, TABS_OVERFLOW_LIST_CLASS, className)}
            {...props}
            data-end-room={endShown || canScroll ? TABS_LIST_END_BEFORE_TRAILING : undefined}
          >
            {children}
          </TabsPrimitive.List>
        </div>
      </div>
      {/* 兩顆同時出現時 [尾端插槽][⌄](user 2026-11-29「按照規則擺在下拉箭頭左側」);外框同一個常數 = 同幾何 */}
      {hasEnd && <TabsEndSlot endContent={endContent} overflowing={canScroll} afterScroller />}
      {canScroll && (
        <div className={cn(TABS_TRAILING_CONTROL_CLASS, endShown ? TABS_TRAILING_GAP_CLASS : TABS_TRAILING_AFTER_SCROLLER_CLASS)}>
          {/* 預設清單(DropdownMenu + selected)或產品的面板(renderOverflowMenu → Popover),見 tabs-trailing.tsx */}
          <TabsOverflowMenu
            items={menuItems}
            value={activeValue ?? ''}
            onValueChange={onValueChange}
            label={labels.overflowMenu(items.length)}
            renderOverflowMenu={renderOverflowMenu}
          />
        </div>
      )}
    </div>
  )
})
MenuTabsList.displayName = 'MenuTabsList'

// ── Trigger ──
const tabsTriggerVariants = cva(
  [
    'relative inline-flex items-center justify-center',
    'gap-2',
    'whitespace-nowrap',
    'font-medium text-fg-secondary',
    // 不寫 transition-colors:滑過的字色一律瞬間(tokens/motion/motion.spec.md「hover 回饋不做過渡」;2026-09-26 由底色延伸到字色,
    // 待辦總帳 L9 / N4(3))。選中切換的**底線**過渡在下方 `after:transition-colors`,那是選中切換(每個分頁自己的底線淡出 / 淡入,不會滑過去)不是滑過,保留(L9 範圍明文排除)。
    'cursor-pointer select-none',
    // 焦點框往內:tab 高 = 分頁列高,上下淨空 0(focus-canonical「問題二」驗算表;2026-09-09 Codex R13 抓到規格寫內框、
    // 實作卻是全域外框,在 overflow-scroll 的 TabsList 裡上下各被裁 3–4px)
    // 滑鼠點分頁不畫框(BL-106):Radix Tabs 1.2.1 在 mousedown 自己 focus() → Chromium 判 :focus-visible;分頁掛 pointerFocusGuard(下方 TabsTrigger)
    'focus-visible:not-data-pointer-focus:focus-ring-inset',
    // 左右各一個焦點框的位置(TABS_FOCUS_ROOM_PX = 框 2px + --stack-gap 2px):框內緣離字 2px,不壓字(2026-11-27 E13 A)。
    // 第一個 / 最後一個 tab 往外借同一個寬度、TabsList 的 gap 扣掉兩份 → 字的位置與補之前相同(第一個字仍對齊下方內容左緣)。
    'px-[var(--tab-focus-room,0px)] first:-ml-[var(--tab-focus-room,0px)] last:-mr-[var(--tab-focus-room,0px)]',
    // selected underline：::after 絕對定位在 bottom:-1px，2px primary（持續選中 base）
    // 兩端各縮一個焦點框的位置 → 底線仍貼字寬(tabs.spec.md「對標對象與故意的偏離 › label 不包 `<span>` padding wrapper」的用意:底線 fit content)
    // 底線蓋住 TabsList 的 1px gray border，視覺單一線條
    'after:absolute after:left-[var(--tab-focus-room,0px)] after:right-[var(--tab-focus-room,0px)] after:bottom-[-1px] after:h-0.5',
    'after:bg-transparent after:transition-colors after:duration-150',
    // hover（未選）：文字轉深
    'hover:text-foreground',
    // 巢狀 hover(2026-09-25,user 選了 AI 列的選項『卡片保留、按鈕再亮一層 (Recommended)』;SSOT = tabs.spec.md `inlineAction` 條「指標在 inlineAction 上時」):
    // 指標在這個 tab 的 inlineAction 上時,tab 保留上一行的 hover 字色,action 再亮自己那層。
    // action 依 ARIA required-children 被 portal 到 tablist 外(見 TabsTrigger 的 portal 註解),指標在它上面時 trigger 不算 :hover,
    // CSS 也寫不出「哪顆 action 對應哪個 trigger」→ 由 portal 外層 span 的原生 mouseenter/leave(與 `:hover` 同進同出,BL-006)在 trigger 上標 `data-action-hover`。
    // 值與上一行 `hover:` 同一個;改那一行必須同步改這一行。
    'data-[action-hover]:text-foreground',
    // selected
    'data-[state=active]:text-foreground data-[state=active]:font-medium',
    // 2026-07-06 原記 user 拍板(查無原話 —— 2026-12-19 改標 AI 推導,BL-269):選中底線 hover 階 → primary base(持續選中站 base)
    'data-[state=active]:after:bg-primary',
    // disabled：cursor-not-allowed + 不吃 hover 色
    // 不用 pointer-events-none，否則 cursor 不會改變；button[disabled] 本身就擋 click
    'disabled:cursor-not-allowed disabled:text-fg-disabled',
    'disabled:hover:text-fg-disabled',
    // 停用的 tab 同樣不吃「指標在 inlineAction 上」的字色(與上一行同理;特異性 (0,3,0) 不靠輸出順序)
    'disabled:data-[action-hover]:text-fg-disabled',
    // 選中又停用(整排都停用、或產品自己控制時):字與底線都變灰,底線留著才看得出在哪一頁(tabs.spec.md「目前的分頁被停用時」)。
    // 少了字色那一段,同特異度、排在後面的 `data-[state=active]:text-foreground` 會蓋掉停用色 —— 字不變灰,滑過才變灰
    'disabled:data-[state=active]:text-fg-disabled disabled:data-[state=active]:after:bg-border',
    // 灰底線的下半疊在整排的灰線上,兩條都半透明,疊起來比上半重(深色灰階 99 對 71、淺色 197 對 217;主色不透明,看不出來)。
    // 下半 1px 改用下框畫、畫淡一點,疊完等於上半(tabs.spec.md「Underline 與 TabsList border 的視覺關係」)。45% = 兩個主題算出來的值取中間:
    // (--border − --divider) ÷ (1 − --divider) ÷ --border,淺 43.9%、深 47.1%;實量跟上半最多差 1 階。
    // 用下框、不用漸層:瀏覽器縮放時跟 TabsList 的 1px 灰線一起取整。框色平常就給(框寬 0 看不到),停用那一下才不會先閃一條字色
    'after:border-b-[color-mix(in_oklab,var(--border)_45%,transparent)]',
    'disabled:data-[state=active]:after:border-b disabled:data-[state=active]:after:bg-clip-padding',
  ],
  {
    variants: {
      size: {
        // leading-compact：trigger 是單行文字容器，使用 1.3 行高避免 text-body/body-lg 預設 1.5 造成垂直偏移
        sm: 'h-[var(--tab-height-sm)] text-body leading-compact',
        md: 'h-[var(--tab-height-md)] text-body leading-compact',
        // lg 取代外框標頭,整列含底線 = 標頭高(header-canonical.spec.md「B 家族」總高含底線):分頁往下蓋住那 1px 線的列(-mb-px),
        // 選中底線因此貼分頁自己的底(after:bottom-0)。尾端工具鈕同步不讓那 1px(TABS_LG_ROW_STYLE)
        lg: 'h-[var(--tab-height-lg)] -mb-px after:bottom-0 text-body-lg leading-compact',
      },
    },
    defaultVariants: {
      // size = 'sm' per header-canonical.spec.md W6:overlay / chrome / dense toolbar
      // 都用 sm;獨立 page hero 用 lg。md 為 future tier(無 recommended use case)。
      // 2026-05-17 從 'md' 改 'sm'(M31 codex 比稿後)— production consumer = 0,
      // 影響面限 stories baseline(已過 visual diff gate)。
      size: 'sm',
    },
  }
)

interface TabsTriggerProps
  // asChild Omit(2026-07-18 決策2):Tab trigger 固定渲染 [startIcon?, <span>{children}</span>,
  // suffix?] 多節點陣列 → Radix Slot 的 React.Children.only 恆 crash(每個 tab 都會)。
  // children(label)保留合法;TabsRoot / TabsList 為真容器不收窄。
  extends Omit<React.ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger>, 'asChild'> {
  /** 左側 icon（LucideIcon） */
  startIcon?: LucideIcon
  /** 右側 badge（通常是計數指示器） */
  badge?: React.ReactNode
  /**
   * 右側純視覺 indicator(LucideIcon)。**僅限方向 / 狀態 indicator**:ChevronDown / Pin / Star。
   * **不要拼 click 行為** — endIcon 是 tab body 的一部分,點到也是切 tab。
   * 需要「點該後綴開 dropdown / menu」場景請用 `inlineAction` slot(2026-05-21 拆分)。
   */
  endIcon?: LucideIcon
  /**
   * Inline action slot(2026-05-21 v3 加;user 指示截圖裡的後綴應該是 inline action,而且點它跟點
   * tab 其他地方要有不同反應):
   * 提供 `<ItemInlineAction>` / `<DropdownMenuTrigger asChild><ItemInlineAction ... /></DropdownMenuTrigger>`
   * 等獨立 click target。**DOM 上是 trigger 的 sibling(絕對定位),非巢狀 button**
   * (2026-07-05 D4 修:Radix TabsTrigger 是原生 `<button>`,巢 button = HTML 不合法 +
   * axe nested-interactive;同 SidebarMenuButton suffixNode canonical),inline action
   * 點擊天然不落在 tab body,達成 split-click 行為。
   *
   * 跟 endIcon 區別:endIcon = 純視覺 indicator(無獨立行為,連同 tab 一起 click),
   * inlineAction = 獨立 click target(自己的 handler,不切 tab)。語意分家明確。
   */
  inlineAction?: React.ReactNode
}

// 分頁列開了拖曳排序(TabsList enableReorder → TabsReorderContext)時,每個分頁多掛一份拖曳接線(tabs-reorder.tsx);
// 沒開 = 直接畫 TabsTriggerBase,跟加這個功能之前一模一樣。兩種是不同元件(不是條件呼叫 hook):開關切換時分頁重掛。
const TabsTrigger = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.Trigger>,
  TabsTriggerProps
>((props, ref) => {
  const reorder = React.useContext(TabsReorderContext)
  if (reorder) return <SortableTabsTrigger {...props} ref={ref} reorder={reorder} />
  return <TabsTriggerBase {...props} ref={ref} />
})
TabsTrigger.displayName = 'TabsTrigger'

const SortableTabsTrigger = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.Trigger>,
  TabsTriggerProps & { reorder: TabsReorderState }
>(({ reorder, ...props }, ref) => {
  const sortable = useTabsSortableTrigger(reorder, props.value, Boolean(props.disabled))
  return <TabsTriggerBase {...props} ref={ref} sortable={sortable} />
})
SortableTabsTrigger.displayName = 'SortableTabsTrigger'

const TabsTriggerBase = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.Trigger>,
  TabsTriggerProps & { sortable?: TabsSortableTrigger }
>(({ className, startIcon: StartIcon, badge, endIcon: EndIcon, inlineAction, children, style, sortable, ...props }, ref) => {
  const { size } = React.useContext(TabsContext)
  const overlayEl = React.useContext(TabsActionOverlayContext)
  // 2026-05-18 改 import ICON_SIZE SSOT(per user『做完』approval,消除 M17 違反 7+ 重複 ternary)
  const iconSize = ICON_SIZE[size as 'sm' | 'md' | 'lg']
  const hasSuffix = hasSlotContent(badge) || EndIcon !== undefined
  // inlineAction 幾何:trigger 以 paddingRight 預留 action 空間 — icon 寬 + sibling
  // canonical gap-2(8px)+ 焦點框的位置(2026-11-27)。badge/endIcon 是 trigger 內 suffix，不得壓縮與獨立 action 的間距。2026-07-05 修 button-巢-button
  // (sibling 佈局);2026-07-18 決策1 再進化:action 不再是 tablist DOM 內的 sibling(axe
  // aria-required-children critical),改 portal 到 TabsList 的 overlay 層(tablist 外),以量測座標
  // 定位在 trigger 右緣。trigger 仍在 tablist 內(Radix roving focus 要求)。
  const hasAction = hasSlotContent(inlineAction)
  // action 右緣離 trigger 右緣一個焦點框的位置(TABS_FOCUS_ROOM_PX),框不壓 action;字與 action 的位置跟補之前相同
  const actionPaddingRight = getTabsInlineActionPaddingRight(iconSize, hasAction, TABS_FOCUS_ROOM_PX)

  // 量測 trigger 位置(viewport-relative,涵蓋 none/scroll/menu 三模式),同步 overlay 內 action 座標。
  const triggerElRef = React.useRef<HTMLButtonElement | null>(null)
  const action = React.useRef<HTMLSpanElement | null>(null)
  // 拖曳排序開著時,分頁本身就是被拖的那一項(dnd-kit 的節點 = 這個 trigger)
  const setSortableNodeRef = sortable?.setNodeRef
  const setTriggerRef = useComposedRefs<HTMLButtonElement>(React.useCallback((el: HTMLButtonElement | null) => {
      triggerElRef.current = el
      setSortableNodeRef?.(el)
    }, [setSortableNodeRef]), ref)
  // 登記給 Tabs:目前這一頁停用時要換到哪一頁(tabs-disabled-fallback.ts)
  const registry = React.useContext(TabsRegistryContext)
  const { value: tabValue, disabled = false } = props
  // 瀏覽器一停用就拿掉焦點 → 重畫時先看、真的換上畫面才記(那一遍可能不會換上);停用之後的重畫不改它
  const focusedBeforeDisable = React.useRef(false)
  const focused = disabled && triggerElRef.current?.matches(':focus') === true
  React.useInsertionEffect(() => { if (focused || !disabled) focusedBeforeDisable.current = focused })
  useLayoutEffect(() => {
    const el = triggerElRef.current
    return el && registry ? registry.register(tabValue, { el, action, disabled, hadFocus: focusedBeforeDisable.current }) : undefined
  }, [registry, tabValue, disabled])
  // 拖曳中分頁以 transform 移動(整列的監看 tabs-inline-action-row.ts 量不到)→ 位移一變就重擺 inlineAction,action 跟著分頁走
  const sortableTransform = sortable?.style.transform
  const [actionPos, setActionPos] = React.useState<{ left: number; top: number; height: number } | null>(null)

  // 巢狀 hover(2026-09-25,user 選了 AI 列的選項『卡片保留、按鈕再亮一層 (Recommended)』;SSOT = tabs.spec.md `inlineAction` 條「指標在 inlineAction 上時」):
  // 指標在 portal 出去的 action 上時,在 trigger 標 `data-action-hover`,cva 的 `data-[action-hover]:text-foreground` 讀它。
  // - 用**原生** mouseenter/leave,不用 React 的 onMouseEnter/Leave:React 依元件樹算進出,而 inlineAction 裡的
  //   DropdownMenuContent 是這個 span 的元件樹後代(DOM 卻在 body)—— 指標移進選單時 React 不發 leave,選單關掉時節點卸載
  //   也不發,標記就殘留在 tab 上。原生事件依 DOM 樹,跟其他宿主(Sidebar 列、表頭)一致。
  // - 用 mouse 那一組、不用 pointer 那一組(2026-12-04,BL-006「手機也有滑過、行為跟桌機一樣」):mouseenter / mouseleave 跟 CSS `:hover`
  //   同進同出 —— 滑鼠兩組同時發;觸控點一下時瀏覽器發 mouseover 並讓被點的元素停在 `:hover`,點到別處才發 mouseout,
  //   而觸控的 pointerleave 在手指抬起時就發(點一下會閃一下)。tab 自己的 `hover:` 已在所有裝置生效(styles/base.css),這個標記跟它同一個狀態,不分指標種類。
  //   (2026-12-04 前用 pointerenter/leave 並略過觸控,對齊當時 `hover:` 的 `@media (hover:hover)`。)
  // - span 卸載(量測後不相交 / 拿掉 inlineAction)時指標可能還停在上面、收不到 leave → cleanup 一併撤標,免得 tab 殘亮。
  const [actionWrapEl, setActionWrapEl] = React.useState<HTMLSpanElement | null>(null)
  React.useEffect(() => {
    if (!actionWrapEl) return
    action.current = actionWrapEl
    const enter = () => triggerElRef.current?.setAttribute('data-action-hover', '')
    const leave = () => triggerElRef.current?.removeAttribute('data-action-hover')
    actionWrapEl.addEventListener('mouseenter', enter)
    actionWrapEl.addEventListener('mouseleave', leave)
    return () => {
      actionWrapEl.removeEventListener('mouseenter', enter)
      actionWrapEl.removeEventListener('mouseleave', leave)
      leave()
    }
  }, [actionWrapEl])

  useLayoutEffect(() => {
    const list = triggerElRef.current?.closest<HTMLElement>('[data-slot="tabs-list"]')
    if (!hasAction || !overlayEl || !list) return
    return followTabsRow(overlayEl, list, ({ overlay, clips }) => {
      const trigger = triggerElRef.current?.getBoundingClientRect()
      if (!trigger) return
      const next = resolveTabsInlineActionPosition({ trigger, overlay, clips, actionWidth: iconSize, endInset: TABS_FOCUS_ROOM_PX })
      setActionPos((prev) => (prev?.left === next?.left && prev?.top === next?.top && prev?.height === next?.height ? prev : next))
    })
  }, [hasAction, iconSize, overlayEl, sortableTransform])

  const trigger = (
    <TabsPrimitive.Trigger
      ref={setTriggerRef}
      className={cn(tabsTriggerVariants({ size }), className)}
      {...props}
      // 拖曳排序開著時多一段操作說明(dnd-kit 的「按空白鍵或 Enter 提起…」);消費端自己的 aria-describedby 照留
      aria-describedby={sortable?.describedBy ? [props['aria-describedby'], sortable.describedBy].filter(Boolean).join(' ') : props['aria-describedby']}
      // 指標按下時聚焦的分頁不畫鍵盤焦點框(focus-canonical.md「鍵盤游標只由鍵盤移動;滑鼠只上色」;lib/pointer-focus-guard.ts 第三個差異,BL-106)。
      // 消費端的同名事件先跑,再交給拖曳排序(開著時)與守衛;鍵盤(Tab / 方向鍵)聚焦照瀏覽器畫框
      onPointerDown={(e) => { props.onPointerDown?.(e); sortable?.onPointerDown?.(e); pointerFocusGuard.onPointerDown(e) }}
      onFocus={(e) => {
        props.onFocus?.(e)
        pointerFocusGuard.onFocus(e)
        // 舊版 Radix(1.2.6)一聚焦就切換。右鍵選單、從它開的對話框關掉時還回來的焦點不是使用者走過來的 → 不切換,Tab 停點也留在選中的那一顆(tabs.spec.md「A11y 預設」)。
        // 整排已經沒有選中的(選中的那一顆剛被刪掉,焦點接到隔壁)→ 切過去,否則內容整片空白(tabs-disabled-fallback.ts)
        // 滑鼠按下的那一下由 Radix 的 onMouseDown 選;舊版接著聚焦又選一次,`onValueChange` 會通知兩次
        if (registry?.focused(tabValue) && (isGivenBack(e.currentTarget) || pointerPressActive(document))) e.preventDefault()
      }}
      onKeyDown={(e) => { props.onKeyDown?.(e); sortable?.onKeyDown(e); pointerFocusGuard.onKeyDown(e) }}
      onBlur={(e) => { props.onBlur?.(e); pointerFocusGuard.onBlur(e) }}
      style={sortable ? { ...mergeTabsInlineActionStyle(style, actionPaddingRight), ...sortable.style } : mergeTabsInlineActionStyle(style, actionPaddingRight)}
    >
      {StartIcon && <StartIcon size={iconSize} aria-hidden />}
      {hasSlotContent(children) && <span>{children}</span>}
      {hasSuffix && (
        <span className="inline-flex items-center gap-1">
          {badge}
          {/* endIcon 有兩種(tabs.spec.md「單個 Trigger 內部」):下拉箭頭照 Button 縮成 10 / lg 12、線粗同主圖示(button.spec.md「下拉箭頭的尺寸」,BL-043);
              Pin / Star 這類狀態徽記是內容圖示,維持主圖示尺寸【AI 推導:決定只講下拉箭頭】 */}
          {EndIcon && (TABS_DISCLOSURE_ARROWS.has(EndIcon)
            ? <EndIcon size={DISCLOSURE_INDICATOR_SIZE[size as 'sm' | 'md' | 'lg']} strokeWidth={DISCLOSURE_INDICATOR_STROKE_PX[size as 'sm' | 'md' | 'lg']} absoluteStrokeWidth aria-hidden />
            : <EndIcon size={iconSize} aria-hidden />)}
        </span>
      )}
    </TabsPrimitive.Trigger>
  )

  if (!hasAction) return trigger

  return (
    <>
      {trigger}
      {overlayEl &&
        actionPos &&
        createPortal(
          // action portal 到 overlay(tablist 外);left = trigger 右緣 − 焦點框位置 + `-translate-x-full` → action
          // 右緣對齊 trigger 的內距邊(2026-11-27 前對齊 trigger 右緣;trigger 加內距後位置不變);top/height + items-center → 垂直置中(同原 right-0 + top-1/2 幾何)。
          // 外層 span 與 trigger 同高,但 action 本身只有 icon 高 —— span 上下各多出一塊(預設 sm:32px 高的 tab、16px 的 action,實測上下各 8px)。
          // 那兩塊若接指標:指到時分頁字變深(巢狀滑過的 data-action-hover),點下去卻不切分頁 =「亮著卻點不到」
          //(待辦總帳 N53②;hit-area-canonical.md「它要防的失敗是單向的:看到亮起來卻點不到」)。
          // 所以 span 自己不接指標、只有 action 接([&>*]:pointer-events-auto):上下兩塊落回底下的 trigger(那是 trigger
          // 右緣預留的 paddingRight 區,tabs.spec.md `inlineAction` 條),點了切分頁、滑過由 trigger 自己的 :hover 變色。
          // 原生 mouseenter/leave 仍在指標進出 action 時送到 span(事件依 DOM 樹傳給祖先,與 pointer-events 無關),巢狀滑過照常。
          // 在 action 上按右鍵 = 在這個分頁上按右鍵(tabs.spec.md `inlineAction` 條)。
          <span
            ref={setActionWrapEl}
            {...relayContextMenu(props.onContextMenu, triggerElRef)}
            className="pointer-events-none [&>*]:pointer-events-auto absolute inline-flex -translate-x-full items-center"
            style={{ left: actionPos.left, top: actionPos.top, height: actionPos.height }}
          >
            {inlineAction}
          </span>,
          overlayEl,
        )}
    </>
  )
})
TabsTriggerBase.displayName = 'TabsTriggerBase'

// ── Content ──
const TabsContent = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Content>
>(({ className, ...props }, ref) => {
  const { value, id } = props
  const registry = React.useContext(TabsRegistryContext)
  const contentRef = React.useRef<HTMLDivElement | null>(null)
  const setRef = useComposedRefs<HTMLDivElement>(contentRef, ref)
  useLayoutEffect(() => { if (contentRef.current) registry?.registerPanel(value, contentRef.current) }, [registry, value, id])
  return <TabsPrimitive.Content
    ref={setRef}
    className={cn(
      // 與 TabsList 的間距 canonical(2026-06-12 user 拍板):--layout-space-tight(md 12px,
      // density 連動)。依 layoutSpace.spec「親疏 3 級」:Tabs↔Content 同 bundle(第一級,
      // 元件 spec own),值取規則 3「直接功能依賴 = tight」精神(分頁列按了會換下面的內容 = 操作驅動)。
      // 收斂原 DS-wide 四種土法(無間距 / 「mt-4」 / 「p-4」 / pt-4 — M17 假 SSOT)。
      // full-height 佈局(AppShell pane)用 className="mt-0" 覆寫(tailwind-merge)。
      'mt-[var(--layout-space-tight)]',
      // DS 自己擺空狀態的兩處(AppShell 主內容區直接放的分頁面板、右側面板主體裡的分頁面板),面板裡只有一個沒傳 placement 的 Empty → 不給上外距:
      // 分頁列 → 空狀態那一段只由 Empty 給(兩處都靠上、上下各 2 × bottom;layoutSpace.css「其他 DS 容器」,layoutSpace.spec.md 規則 4
      // 「同一段距離只由一層給」;BL-392,2026-12-12)。其他地方(自己寫的卡片裡等,DS 判不出框)與有傳 placement 的照舊。
      '[[data-app-shell-main-column]>main>&]:has-[>[data-empty]:not([data-empty-placement]):only-child]:mt-0',
      '[[data-app-shell-aside-body]>[data-radix-scroll-area-viewport]>*>&]:has-[>[data-empty]:not([data-empty-placement]):only-child]:mt-0',
      className
    )}
    {...props}
  />
})
TabsContent.displayName = 'TabsContent'

// Story auto-compile metadata — Phase 1 mechanical migration(2026-04-24)
// Phase 2 fill needed: purpose descriptions + when rationale + world-class refs
export const tabsMeta = {
  component: 'Tabs',
  family: null, // non-family composite / overlay / layout
  variants: {

  },
  // 注:`fieldHeight` 為 meta 通用 height key;Tabs **不複用 field-height**,值為 `--tab-height-*`(md density,對齊 spec.md size table + tabs.css)
  sizes: {
    sm: { fieldHeight: 32, iconSize: 16, typography: 'body' },
    md: { fieldHeight: 40, iconSize: 16, typography: 'body' },
    lg: { fieldHeight: 48, iconSize: 20, typography: 'body-lg' },
  },
  // 'selected' = 選中 tab(Radix DOM attr 為 data-state="active",meta 詞彙統一用 'selected' 避免與「按壓 active」混用;2026-07-07)
  states: ['default', 'hover', 'selected', 'focus-visible', 'disabled'],
  tokens: {
    bg: ['bg-primary', 'bg-transparent', 'bg-divider', 'bg-border'], // bg-divider:溢出模式的灰線 TabsOverflowBaseline(2026-11-17);bg-border:選中又停用的底線
    fg: ['text-fg-disabled', 'text-fg-secondary', 'text-foreground'],
    ring: ['focus-ring-inset', '--ring'],
  },
  defaultSize: 'sm',
} as const

export { Tabs, TabsList, TabsTrigger, TabsContent, tabsTriggerVariants }
// 尾端插槽 / ⌄ 面板 / 讀屏名稱的型別宣告在 tabs-trailing.tsx(@internal 模組,子路徑 index 不轉它),由這裡轉出口
export type {
  TabsSize,
  TabsListProps,
  TabsTriggerProps,
  TabsListEndContentState,
  TabsListLabels,
  TabsOverflowMenuItem,
  TabsOverflowMenuRenderProps,
}
