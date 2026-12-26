// @internal 模組:Tabs 內部用,子路徑 index 不轉出口(scripts/gates/static/gen-component-indexes.mjs 檔頭 @internal 排除);對外的四個型別由 tabs.tsx 轉出口
import * as React from 'react'
import { cn } from '@/lib/utils'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from '@/design-system/components/DropdownMenu/dropdown-menu'
import { Popover, PopoverTrigger, PopoverContent } from '@/design-system/components/Popover/popover'
import {
  OVERFLOW_SCROLL_ARROW_DEFAULT_LABELS,
  OverflowMenuTriggerButton,
  type HorizontalOverflowLabels,
} from '@/design-system/patterns/horizontal-overflow/horizontal-overflow'
import { formatCount } from '@/design-system/lib/format-count'
import { watchChildSizes } from '@/design-system/lib/watch-child-sizes'
import { onFontsLoaded } from '@/design-system/lib/font-load'
import { isLaidOut } from '@/design-system/lib/when-laid-out'
import { inStep, sharedSizes } from '@/design-system/lib/in-step'
import { readRegionDensity } from '@/design-system/lib/overlay-density'

/**
 * Tabs 分頁列尾端的兩件工具:尾端插槽(`TabsList endContent`)與 ⌄(`overflow="menu"`)的面板。
 * 2026-11-29(0.1.0-beta.154)從 tabs.tsx 拆出(那一檔已到行數上限);SSOT = tabs.spec.md「尾端插槽」「⌄ 面板內容」。
 *
 * ── 消費的 SSOT ──
 *   ⌄ 觸發鈕:horizontal-overflow `OverflowMenuTriggerButton`(Button text sm iconOnly + ChevronDown)
 *   預設分頁清單:DropdownMenu + DropdownMenuItem `selected`(與 SelectMenu 單選同一套選中底色)
 *   產品自訂面板:Popover + PopoverContent `width="hug"`(同 DataTable 三個工具面板的浮層)
 *   讀屏名稱:horizontal-overflow `HorizontalOverflowLabels`(lib/i18n/README.md「Fallback chain」)
 */

// ── 尾端工具鈕的位置 ──
// ⌄ 與尾端插槽用**同一個**外框:緊接在捲動區(none 模式 = tablist)後面、左邊空 `--layout-space-loose`、右邊不加留白
// (⌄ 原本就是這樣,不改它)、讓出最底那 1px 分隔線列(pb-px,與分頁文字同一條中線)。兩者幾何相同是 user 的描述
// (2026-11-29:「這個add與最後一個tabs的距離和尺寸和至少的右邊距，其實都跟下拉箭頭一樣」),所以是一個常數,不是兩份同值。
// 閘:scripts/gates/browser/header-tabs-slot-invariants.mjs W4(插槽與 ⌄ 的距離 / 尺寸 / 右留白逐一比)。
/** @internal Tabs 內部用(⌄ 與尾端插槽的外框) */
export const TABS_TRAILING_CONTROL_CLASS = 'shrink-0 pb-px flex items-center'
/**
 * @internal 尾端工具鈕左邊的空:前面是**不捲動**的東西(none 模式的 tablist、[尾端插槽][⌄] 的插槽)→ 一份 loose;
 * 前面是**捲動區**(scroll / menu 模式)→ 只留一個焦點框的位置(捲動容器外推的那一截落在這裡,捲動區的裁切邊 = 鈕的左緣),
 * 字到鈕那一份 loose 改放在捲動內容的尾端(tabs.tsx TABS_LIST_END_BEFORE_TRAILING;scroll-area.spec.md「捲動區撐到邊界」,BL-632)。
 */
export const TABS_TRAILING_GAP_CLASS = 'pl-[var(--layout-space-loose)]'
/** @internal 見 TABS_TRAILING_GAP_CLASS */
export const TABS_TRAILING_AFTER_SCROLLER_CLASS = 'pl-[var(--tab-focus-room,0px)]'

/** 尾端插槽拿到的狀態(`endContent` 寫成函式時) */
export interface TabsListEndContentState {
  /**
   * 分頁現在放不下。scroll / menu 模式 = 捲動區可捲(左右箭頭 / ⌄ 出現的同一個條件);
   * none 模式 = 分頁列(含尾端插槽)超出 TabsList 的寬(none 不處理溢出,照樣量給產品看)。
   */
  overflowing: boolean
}

/** @internal `TabsListProps.endContent` 的型別 */
export type TabsListEndContent = React.ReactNode | ((state: TabsListEndContentState) => React.ReactNode)

/**
 * @internal 尾端插槽:算出內容,空的(null / undefined / 布林 / 空字串)就不畫外框 —— 外框的左邊留白不能單獨留在畫面上
 */
/**
 * @internal 尾端插槽這一輪畫不畫得出東西(`endContent` 寫成函式時可以回 null,例:放不下就不畫「+」);
 * TabsEndSlot 與 menu 模式判「⌄ 前面是不是捲動區」共用這一份
 */
export function resolveTabsEndContent(endContent: TabsListEndContent | undefined, overflowing: boolean): React.ReactNode {
  if (endContent === undefined) return null
  const node = typeof endContent === 'function' ? endContent({ overflowing }) : endContent
  return node == null || typeof node === 'boolean' || node === '' ? null : node
}

export function TabsEndSlot({ endContent, overflowing, afterScroller = false }: { endContent: TabsListEndContent; overflowing: boolean; afterScroller?: boolean }) {
  const node = resolveTabsEndContent(endContent, overflowing)
  if (node === null) return null
  return (
    <div data-tabs-end="" className={cn(TABS_TRAILING_CONTROL_CLASS, afterScroller ? TABS_TRAILING_AFTER_SCROLLER_CLASS : TABS_TRAILING_GAP_CLASS)}>
      {node}
    </div>
  )
}

/**
 * @internal none 模式的「放不下」:這一列的內容寬超出自己的寬(列不捲動,內容照樣溢出;scrollWidth 量得到溢出那一段)
 */
export function useRowOverflowing(row: HTMLElement | null): boolean {
  const [overflowing, setOverflowing] = React.useState(false)
  const swapped = React.useRef(false)
  const recheck = React.useRef(() => {})
  React.useLayoutEffect(() => {
    swapped.current = overflowing
    if (!overflowing) recheck.current() // 剛把插槽放回來:畫出來之前再量一次,放不下就當場換回去
  }, [overflowing])
  React.useEffect(() => {
    if (!row) return
    const list = row.querySelector<HTMLElement>('[data-slot="tabs-list"]') ?? row
    // 插槽可能放不下就收掉:收著的時候用它收掉前佔的寬(連內距)補回來判,不然收掉就放得下、放回來又放不下,一直閃(BL-1335)
    let rest = 0
    let tier = ''
    let was = false
    const update = function* () {
      if (!isLaidOut(row)) return // 藏著:量到的都是 0,留著藏之前的
      const density = JSON.stringify(readRegionDensity(row))
      const slotted = !swapped.current || !!row.querySelector('[data-tabs-end]')
      if (slotted) { rest = row.scrollWidth - list.offsetWidth; tier = density }
      // 收著的時候換了密度:記著的寬過期,先放回來重量
      const now = tier === density && list.offsetWidth + rest > row.clientWidth + 1
      setOverflowing(now)
      const resizes = now !== was
      was = now
      return resizes
    }
    const sizes = sharedSizes(update)
    recheck.current = () => { inStep([update()]) } // 同一次重畫裡做完:排到下一輪的話,插槽放不下就變窄的會每格來回
    sizes.again()
    // 內容變寬或變窄不改變這一列自己的大小 → 一併看列裡的每一塊(分頁列、尾端插槽)與每個分頁
    const stops = [row, list].map((el) => watchChildSizes(el, sizes.again, [], sizes))
    // 字型檔晚到:收著的插槽不佔位、沒有尺寸通知,記著的寬是備用字型的 → 當過期,同換密度那一條
    stops.push(onFontsLoaded(() => { tier = ''; sizes.again() }))
    return () => stops.forEach((stop) => stop())
  }, [row])
  return overflowing
}

// ── 讀屏名稱 ──

/** Tabs 分頁列工具鈕的讀屏名稱(⌄ 與左右箭頭;取值順序見 `TabsListProps.labels`) */
export type TabsListLabels = HorizontalOverflowLabels

/** @internal DS 預設讀屏名稱(= 2026-11-29 前寫死的字) */
export const TABS_LIST_DEFAULT_LABELS: TabsListLabels = {
  overflowMenu: (count) => `頁籤選單（共 ${formatCount(count)} 個）`, // i18n-allow: DS 預設(帶參數;labels prop / I18nProvider 可換)
  ...OVERFLOW_SCROLL_ARROW_DEFAULT_LABELS,
}

// ── ⌄ 面板 ──

/** ⌄ 面板裡的一個分頁(由 TabsTrigger 的 props 讀出,順序同畫面) */
export interface TabsOverflowMenuItem {
  value: string
  /** TabsTrigger 的 children(分頁名稱) */
  label: React.ReactNode
  disabled: boolean
}

/** `renderOverflowMenu` 拿到的東西 */
export interface TabsOverflowMenuRenderProps {
  /** 全部分頁(不只溢出的那些,同預設清單) */
  items: TabsOverflowMenuItem[]
  /** 目前選中的分頁 value */
  value: string
  /** 切到某個分頁(與直接點分頁同一條:選中一改,「選到就露出來」把它捲到中央);不會關面板 */
  select: (value: string) => void
  /** 關掉面板(焦點回 ⌄) */
  close: () => void
}

/** @internal 從 TabsTrigger 元素讀出面板要的分頁資料(value 不是字串的略過,同預設清單) */
export function toTabsOverflowMenuItems(triggers: React.ReactElement[]): TabsOverflowMenuItem[] {
  const out: TabsOverflowMenuItem[] = []
  for (const trigger of triggers) {
    const p = trigger.props as { value?: unknown; children?: React.ReactNode; disabled?: boolean }
    if (typeof p.value !== 'string') continue
    out.push({ value: p.value, label: p.children, disabled: !!p.disabled })
  }
  return out
}

interface TabsOverflowMenuProps {
  items: TabsOverflowMenuItem[]
  value: string
  onValueChange?: (value: string) => void
  /** ⌄ 的讀屏名稱(已帶分頁數) */
  label: string
  renderOverflowMenu?: (props: TabsOverflowMenuRenderProps) => React.ReactNode
}

/**
 * @internal ⌄ 與它打開的東西。外框(位置)由呼叫端給(TABS_TRAILING_CONTROL_CLASS)。
 * - 沒傳 `renderOverflowMenu`:DS 預設的分頁清單(DropdownMenu;單選 active 用 DropdownMenuItem 的 selected →
 *   bg-neutral-selected 持續選中背景,跟 SelectMenu 單選同一套 canonical 視覺,不可用 className 發明樣式)。
 * - 傳了:Popover 面板,內容由產品畫。不用 DropdownMenu:選單(role=menu)裡只能放選單項,產品面板常有拖曳把手、
 *   底部建立列等不是選單項的東西;Popover 是一般面板(DataTable 三個工具面板同一個殼)。
 */
export function TabsOverflowMenu({ items, value, onValueChange, label, renderOverflowMenu }: TabsOverflowMenuProps) {
  const [open, setOpen] = React.useState(false)
  const select = React.useCallback((next: string) => onValueChange?.(next), [onValueChange])
  const close = React.useCallback(() => setOpen(false), [])

  if (renderOverflowMenu) {
    return (
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <OverflowMenuTriggerButton aria-label={label} />
        </PopoverTrigger>
        {/* 面板的讀屏名稱 = ⌄ 的讀屏名稱;寬度跟內容(面板自己決定,同 DataTable 工具面板);PopoverContent 本身不帶內距,由內容自己給(PopoverHeader / Body 等) */}
        <PopoverContent align="end" width="hug" aria-label={label}>
          {renderOverflowMenu({ items, value, select, close })}
        </PopoverContent>
      </Popover>
    )
  }

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <OverflowMenuTriggerButton aria-label={label} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {items.map((item) => (
          <DropdownMenuItem
            key={item.value}
            disabled={item.disabled}
            selected={value === item.value}
            onSelect={() => select(item.value)}
          >
            {item.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
