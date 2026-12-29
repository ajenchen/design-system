/**
 * Toolbar — 預設就會收合的工具列(action-bar pattern 的 runtime 件;2026-12-19 BL-633,0.1.0-beta.168)
 *
 * @story-baseline: packages/design-system/src/patterns/action-bar/action-bar.stories.tsx#Overflow(「溢出機制」:末端 ⋯ 與群組溢出的收合鈕、組間分隔線;BL-633 之前那一則用 ButtonGroup + DemoMenu 手排,本檔照它收成元件)
 *
 * ── 定位 ──
 * 產品只給「有哪些按鈕(含分群)、誰先收(priority)、收起時在選單裡顯示什麼(menuItem)」;
 * 量寬、收合、觸發鈕、選單、群組之間的分隔線、分隔線跟著整組一起藏、整條一個 Tab 停點 + 方向鍵,都由這裡做。
 * 行為全部照 `action-bar.spec.md` 第五、六、七節既有規則,本檔不新訂行為(那三節是唯一住處,這裡只寫怎麼落地):
 *   - 第六節「判斷標準」:沒有任何一組給 `overflow` = **末端溢出**(預設):整條一顆「⋯」在最末端,選單裡依群組用分隔線分段;
 *     任一組給了 `overflow` = **群組溢出**:各組收進自己的觸發鈕(圖示表達那一群、讀屏名稱帶群組名),⋯ 不出現(「不與末端溢出混用」)。
 *   - 第五節:群組之間自動放 `ButtonDivider`(理由 1 群組溢出右側 / 理由 2 兩側同類;產品分的群就是功能分群,理由 4 的兩個功能域 = 兩組各自的內容)。
 *     收到線的左邊、或它後面那一組沒有看得見的東西時,那條線一起藏(`registerDivider`,不留孤立的線;「⋯」不算)。
 *   - 第七節「量法」:收合只有一份 = `hooks/use-overflow-items.ts` `useOverflowCollapse`(本檔只是把它接好;priority / 群組代表 /
 *     常駐觸發鈕 / 只剩圖示 / 換成下拉鈕 / 收完仍放不下全部是那支 hook 的既有行為)。
 * ChromeHeader 不收合(header-canonical.spec.md「Layer 3」`contentRowRef` 那段的界線):標題列要收合 = 把 `<Toolbar>` 放進 ChromeHeader 的 children。
 *
 * ── 鍵盤(keyboard-model-canonical.md「工具列:整條一站 + ← →」;user 2026-12-19 BL-633 source[8] 照建議定案)──
 * `role="toolbar"`:整條只停一次 Tab;← → 換上 / 下一顆、Home / End 到頭尾,不繞回;Tab / Shift+Tab 一下離開。
 * 走得到的控件少於 3 顆(極窄時收到只剩兩顆)= `role="group"`、每顆一站(APG「Use toolbar as a grouping element only if the group contains
 * 3 or more controls.」;門檻 = `TOOLBAR_MIN_CONTROLS`)。
 * 判定與執行只有一份 = `lib/roving-list-keyboard.ts`(`resolveToolbarKey` + `applyRovingAction`),宿主 hook = `lib/toolbar-keyboard.ts` `useToolbarKeyboard`。BulkActionBar 的根就是一條 `<Toolbar size="md">`。
 *
 * ── 為什麼是獨立元件、不是 ChromeHeader 的一個 prop(M18 / M21 三題,交件報告有全文)──
 * (1) ChromeHeader 加 prop 做不到:工具列也坐在標題列以外的地方(富文字編輯器的工具列、批次操作列、表格工具列的右半),
 *     ChromeHeader 只負責頁首那一列的排版(header-canonical.spec.md「Layer 3 — Primitive consumption(元件現況)」:「ChromeHeader 仍只負責 slot 排版、不自己收合」);
 * (2) 世界級都把工具列做成獨立元件:Fluent UI 的 react-toolbar 套件 `role: 'toolbar'`
 *     (https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-toolbar/library/src/components/Toolbar/useToolbar.ts)、
 *     Radix Toolbar(https://www.radix-ui.com/primitives/docs/components/toolbar)、
 *     React Spectrum ActionGroup(https://react-spectrum.adobe.com/react-spectrum/ActionGroup.html);
 * (3) 資料形狀不同:頁首是固定插槽(標題 / 分頁 / 左格),工具列是「一串有分群與先後的項目 + 收起時的選單項」。
 *
 * ── API(照 Calendar 工具列零件的既有寫法:`CalendarToolbarItem` priority / menuItem、`CalendarOverflowMenu` 固定項目 = 常駐)──
 *   <Toolbar aria-label>                      工具列本身(ButtonGroup + role="toolbar" / 不足 3 顆 "group";寬由外面給,自己 flex-1,最窄見下方 `Toolbar`)
 *     <ToolbarGroup overflow?>                一組(不畫 DOM;第二組起前面自動一條分隔線)。overflow = 這組自己的收合鈕
 *       <ToolbarItem priority menuItem>       一顆會收的項目(element 子項 = 直接接上;函式子項 = 拿到 iconOnly / menu 與 itemProps 自己接)
 *     <ToolbarOverflowMenu>                   末端「⋯」放固定項目時才需要放(放了 = 常駐);沒放 = 末端溢出模式下 Toolbar 自己接一顆,收了東西才出現
 * 沒包 ToolbarItem 的按鈕永遠不收 = 只給一直要在的那幾顆(帶字的主按鈕);只有圖示的工具沒有字可以先收,照樣要包(第七節「末端溢出的操作列」第 2 條:放不下時依先後收進「…」)。
 * 工具列裡有自己要用 ← → 的控件(輸入框、滑桿、單選鈕、頁籤、膠囊群組…)= `role="group"`、每顆一站;能不放就不放:W3C APG Toolbar「Avoid including controls whose operation requires the pair of
 * arrow keys used for toolbar navigation.」(https://www.w3.org/WAI/ARIA/apg/patterns/toolbar/)—— 搜尋框放工具列外面(action-bar.spec.md 第七節「搜尋框 / 標題」)。
 *
 * ── 消費的 SSOT ──
 * - components: [Button(text iconOnly:觸發鈕、⋯;尺寸 = `size`,預設 sm), ButtonGroup + ButtonDivider(分隔線幾何 = action-bar.spec.md「分隔線幾何」唯一實作),
 *   DropdownMenu(Content / Separator;選單鍵盤與浮層由它 own)]
 * - hooks: [useOverflowCollapse(registerItem / registerTrigger / registerDivider / overflowIndicesOf / iconOnlyIndices / menuIndices / overflowsAfterCollapse)]
 * - lib: [toolbar-keyboard(useToolbarKeyboard;判定在 roving-list-keyboard)、flatten-children(攤平 children)、i18n(`toolbar.more` = 末端 ⋯ 的讀屏名稱,預設「更多操作」同 Calendar `labels.toolbarMore`)]
 * - patterns: [action-bar(第五、六、七節), header-canonical(ChromeHeader 只排版、不收合)]
 * - Overflow 圖示 = MoreVertical(ui-development.md「Icon canonical」Overflow)
 */
import * as React from 'react'
import { useLayoutEffect } from '@/design-system/hooks/effects'
import { Slot } from '@radix-ui/react-slot'
import { MoreVertical, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/design-system/components/Button/button'
import { ButtonDivider, ButtonGroup } from '@/design-system/components/Button/button-group'
import { DropdownMenu, DropdownMenuContent, DropdownMenuSeparator, DropdownMenuTrigger } from '@/design-system/components/DropdownMenu/dropdown-menu'
import { useOverflowCollapse, useOverflowMenuOpen, type UseOverflowCollapseResult } from '@/design-system/hooks/use-overflow-items'
import { useComposedRefs } from '@/design-system/lib/compose-refs'
import { flattenChildren } from '@/design-system/lib/flatten-children'
import { useToolbarKeyboard } from '@/design-system/lib/toolbar-keyboard'
import { ToolbarRadiosContext } from '@/design-system/lib/toolbar-radios-context'
import { useI18nLabels } from '@/design-system/lib/i18n/i18n-context'

// ── i18n ──
// code-quality-allow: dead-export — public API(consumer i18n override,同 BulkActionBarLabels);2026-12-20 複查:src/index.ts 仍匯出 ToolbarLabels,理由成立
export interface ToolbarLabels {
  /** 末端「⋯」的讀屏名稱(預設「更多操作」,同 Calendar `labels.toolbarMore`) */
  more: string
  /** 收進選單的項目裡有已套用的:收合鈕的名稱(預設「更多操作(已套用:篩選、排序)」);`label` = 這顆鈕原本的名稱 */
  moreApplied: (label: string, applied: string[]) => string
}
// code-quality-allow: dead-export — public API(consumer spread + override);2026-12-20 複查:src/index.ts 仍匯出 TOOLBAR_DEFAULT_LABELS,理由成立
export const TOOLBAR_DEFAULT_LABELS: ToolbarLabels = {
  more: '更多操作',
  moreApplied: (label, applied) => `${label}(已套用:${applied.join('、')})`,
}

/** 末端溢出用的群組(= useOverflowCollapse 不帶參數的預設群組) */
const END_GROUP = ''

/** 一顆會收的項目留給選單的東西 */
interface ToolbarEntry { el: HTMLElement | null; menuItem: React.ReactNode; applied?: string; group: string; section: number }

interface ToolbarContextValue {
  collapse: UseOverflowCollapseResult<HTMLDivElement>
  /** 末端溢出(預設)/ 群組溢出(任一組給了 overflow)—— action-bar.spec.md 第六節「判斷標準」 */
  mode: 'end' | 'group'
  allocate: () => number
  entries: { map: Map<number, ToolbarEntry>; listeners: Set<() => void> }
  labels: ToolbarLabels
  size: 'sm' | 'md'
}
const ToolbarContext = React.createContext<ToolbarContextValue | null>(null)
/** 第幾組(Toolbar 依直屬子項的先後給):0 = 第一組,前面不放線 */
const ToolbarGroupOrdinalContext = React.createContext(-1)
interface ToolbarGroupContextValue { group: string; section: number }
const ToolbarGroupContext = React.createContext<ToolbarGroupContextValue>({ group: END_GROUP, section: -1 })

function useToolbarContext(part: string): ToolbarContextValue {
  const ctx = React.useContext(ToolbarContext)
  if (!ctx) throw new Error(`<${part}> must be rendered inside <Toolbar>`)
  return ctx
}

/** 選單項依它在工具列上的先後排(DOM 順序;量不到元素的排最後)—— 同 calendar-toolbar-overflow.tsx byToolbarOrder */
function byToolbarOrder(a: ToolbarEntry, b: ToolbarEntry) {
  if (!a.el || !b.el) return a.el ? -1 : b.el ? 1 : 0
  return a.el.compareDocumentPosition(b.el) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1
}

type ToolbarLabelProps =
  | { 'aria-label': string; 'aria-labelledby'?: never }
  | { 'aria-labelledby': string; 'aria-label'?: never }

export type ToolbarProps = Omit<React.HTMLAttributes<HTMLDivElement>, 'role' | 'aria-label' | 'aria-labelledby'> & ToolbarLabelProps & {
  /** 這一列按鈕的尺寸(預設 sm):收合鈕(末端 ⋯、群組收合鈕)畫成同一個尺寸。列裡是 md 按鈕時給 md(例:BulkActionBar) */
  size?: 'sm' | 'md'
  /** 換掉預設字(末端 ⋯ 的讀屏名稱);沒給照 I18nProvider `toolbar.<鍵>` → 預設 */
  labels?: Partial<ToolbarLabels>
}

/**
 * 工具列本身。名稱必給,型別層二擇一 —— W3C APG Toolbar:有看得見的標題時「it is referenced by aria-labelledby on the toolbar element」,
 * 否則「the toolbar element has a label provided by aria-label」(https://www.w3.org/WAI/ARIA/apg/patterns/toolbar/)。
 * 收合量的是「外面給它多寬」:本身 `flex-1`,放在 ChromeHeader / 任何橫排裡會拿剩下的寬;外層依內容寬時,跟外層要的一直是全部攤開那麼寬(action-bar.spec.md 七);
 * 同一排有會縮、寫了下限的(標題、搜尋框的 `flex-1 min-w-*`、下拉的 `min-w-*`)時,它們先縮到下限,按鈕才收;沒寫下限的照瀏覽器對半分。
 * 最窄 = 收到底還留著的那幾顆加起來(`--action-bar-min-size`,`useOverflowCollapse` 量好寫上來;還沒量到時先照一顆的寬):旁邊的欄位、搜尋框起始寬
 * 加起來已經滿的時候,由它們讓。最窄是 0 會分到 0 寬、收合量不到,按鈕直排疊到外面。容器比這還窄時不超過容器(`min(100%, …)`);
 * 最窄寬寫 min-content 也不行:不折行的那種(BulkActionBar)會變成全部按鈕加起來,一顆都收不了。
 */
export const Toolbar = React.forwardRef<HTMLDivElement, ToolbarProps>(function Toolbar(
  { children, className, size = 'sm', labels: labelsOverride, onKeyDownCapture, onFocusCapture, ...props },
  ref,
) {
  const collapse = useOverflowCollapse<HTMLDivElement>({ hiddenByProductOnly: true })
  const labels = useI18nLabels('toolbar', TOOLBAR_DEFAULT_LABELS, labelsOverride)
  // 攤平 Fragment:要看到直屬的 ToolbarGroup / ToolbarOverflowMenu 才能放線、判模式
  const flat = flattenChildren(children)
  const isGroup = (c: React.ReactNode): c is React.ReactElement<ToolbarGroupProps> => React.isValidElement(c) && c.type === ToolbarGroup
  const mode: 'end' | 'group' = flat.some((c) => isGroup(c) && c.props.overflow != null) ? 'group' : 'end'
  const hasProductMenu = flat.some((c) => React.isValidElement(c) && c.type === ToolbarOverflowMenu)
  const nextIndex = React.useRef(0)
  const allocate = React.useCallback(() => nextIndex.current++, [])
  const entries = React.useRef<ToolbarContextValue['entries']>({ map: new Map(), listeners: new Set() }).current
  const ctx = React.useMemo<ToolbarContextValue>(() => ({ collapse, mode, allocate, entries, labels, size }), [collapse, mode, allocate, entries, labels, size])

  const keyboard = useToolbarKeyboard<HTMLDivElement>()
  const keyboardRef = keyboard.ref
  const { containerRef } = collapse
  const setRoot = useComposedRefs<HTMLDivElement>(React.useCallback((el: HTMLDivElement | null) => {
    ;(containerRef as React.MutableRefObject<HTMLDivElement | null>).current = el
    keyboardRef(el)
  }, [containerRef, keyboardRef]), ref)

  let groupIndex = 0
  const content = flat.map((child, i) => {
    if (!isGroup(child)) return child
    const value = groupIndex++
    return <ToolbarGroupOrdinalContext.Provider key={child.key ?? `g${i}`} value={value}>{child}</ToolbarGroupOrdinalContext.Provider>
  })

  return (
    <ToolbarContext.Provider value={ctx}>
      <ButtonGroup
        ref={setRoot}
        role={keyboard.role}
        data-toolbar=""
        data-toolbar-mode={mode}
        data-toolbar-overflowing={collapse.overflowsAfterCollapse ? '' : undefined}
        className={cn('flex-1', size === 'md' ? 'min-w-[min(100%,var(--action-bar-min-size,var(--field-height-md)))]' : 'min-w-[min(100%,var(--action-bar-min-size,var(--field-height-sm)))]', className)}
        onKeyDownCapture={(e) => { onKeyDownCapture?.(e); keyboard.onKeyDownCapture(e) }}
        onFocusCapture={(e) => { onFocusCapture?.(e); keyboard.onFocusCapture(e) }}
        {...props}
      >
        {/* 裡面的單選分段(SegmentedControl)改當工具列的控件(W3C APG Toolbar 範例的 radio group https://www.w3.org/WAI/ARIA/apg/patterns/toolbar/examples/toolbar/ ;ToolbarRadiosContext) */}
        <ToolbarRadiosContext.Provider value={keyboard.role}>
          {content}
          {mode === 'end' && !hasProductMenu && <OverflowMenu />}
        </ToolbarRadiosContext.Provider>
      </ButtonGroup>
    </ToolbarContext.Provider>
  )
})
Toolbar.displayName = 'Toolbar'

export interface ToolbarGroupOverflow {
  /** 收合鈕的讀屏名稱,帶群組名(例「更多格式」;action-bar.spec.md 第六節「讀屏名稱帶群組名」) */
  label: string
  /** 收合鈕的圖示,表達那一群(例 格式 ChevronDown、插入 Plus);⋯ 只給末端溢出(第六節) */
  icon: LucideIcon
  /**
   * 這一群本來就收在選單裡的低頻項目(`DropdownMenuItem`…)。給了 = 收合鈕**常駐**(第六節「永久的」群組溢出,
   * = hook `registerTrigger(group, { pinned: true })`),放不下時同一組收起的項目接在後面、中間一條分隔線。
   */
  children?: React.ReactNode
}

export interface ToolbarGroupProps {
  /**
   * 這一組自己的收合鈕(群組溢出,第六節)。工具列裡任一組給了它 = 群組溢出模式:沒給的組放不下時**整組隱藏**
   *(第七節「群組溢出的操作列」第 3 條:單一按鈕的群組不需要溢出),前面那條線一起藏。
   * 全部的組都沒給 = 末端溢出(預設):收起的項目都進末端「⋯」,選單裡依組分段。
   */
  overflow?: ToolbarGroupOverflow
  children: React.ReactNode
}

/** 一組。不畫 DOM(項目要是工具列的直屬子項,hook 才量得到);第二組起前面自動一條 ButtonDivider */
export function ToolbarGroup({ overflow, children }: ToolbarGroupProps) {
  const ctx = useToolbarContext('ToolbarGroup')
  const groupIndex = React.useContext(ToolbarGroupOrdinalContext)
  const id = React.useId()
  const group = ctx.mode === 'group' ? `g${groupIndex}${id}` : END_GROUP
  const value = React.useMemo(() => ({ group, section: groupIndex }), [group, groupIndex])
  // 前面那條線交給收合程式:左邊、或這一組收到沒有看得見的東西時一起藏(末端溢出全部的組共用一個群組名,線要有自己的名字)
  const line = ctx.mode === 'group' ? group : `${groupIndex}${id}`
  return (
    <ToolbarGroupContext.Provider value={value}>
      {groupIndex > 0 && (
        <ButtonDivider
          ref={ctx.collapse.registerDivider(line)}
          data-toolbar-divider={line}
        />
      )}
      {children}
      {overflow && <OverflowMenu group={group} overflow={overflow} />}
    </ToolbarGroupContext.Provider>
  )
}

/** 函式子項拿到的東西:此刻的樣子,與要接到那一顆真正元素上的 props(含 ref) */
export interface ToolbarItemRenderState {
  /** 此刻要畫成只剩圖示(`fallback="iconOnly"` 才會是 true):畫 `<Button iconOnly aria-label={原本的字}>` */
  iconOnly: boolean
  /** 此刻要畫成下拉鈕(`fallback="menu"` 才會是 true) */
  menu: boolean
  /** 接到工具列上那一顆真正的元素(例:包在 DropdownMenuTrigger asChild 裡的 Button)上 */
  itemProps: { ref: (el: HTMLElement | null) => void } & Record<`data-${string}`, string>
}

export interface ToolbarItemProps {
  /**
   * 收起的先後:數字越大越晚收(同 `useOverflowCollapse` 的 `priority`)。必填:誰先收由產品決定(action-bar.spec.md 第七節「量法」)。
   * 有收合鈕的組,priority 最高的那一顆是群組代表、永遠不收(第七節第 2 條);主按鈕給最高(第 3 條「主按鈕最後保留 label」)。
   */
  priority: number
  /** 收起時在選單裡顯示的東西(一般按鈕給帶同一個圖示與字的 `DropdownMenuItem`;會開選單的給 `DropdownMenuSub`)—— 同 `CalendarToolbarItem` */
  menuItem: React.ReactNode
  /**
   * 這一項現在有東西套用著(篩選有條件、排序有欄位)時給它的名字(例「篩選」),沒套用就不給。收進選單後,收合鈕跟著變成按下的樣子、
   * 名稱說出是哪幾項(action-bar.spec.md 第七節「收起來的項目有套用中的條件」)。攤開時的樣子由項目自己畫(Button 的 `pressed`)。
   */
  applied?: string
  /**
   * 放不下時先換樣子、還放不下才收(第七節):`iconOnly` = 先收成只剩圖示(只給圖示本身認得出的,第 4 條);
   * `menu` = 換成一顆下拉鈕、不進選單(第七節「列裡有單選分段時」)。用了就要給函式子項,照 `iconOnly` / `menu` 畫。
   */
  fallback?: 'iconOnly' | 'menu'
  /**
   * 一個元素(直接接上,例 `<Button …/>`),或函式(拿到此刻的樣子與 itemProps,自己接到真正的元素上)。
   * 暫時不要這一顆:在它身上寫 `hidden`,或整個 `ToolbarItem` 不畫。
   */
  children: React.ReactElement | ((state: ToolbarItemRenderState) => React.ReactNode)
}

/**
 * 一顆會收的項目。沒包的按鈕永遠不收。工具列上的那一顆元素本身就是 hook 量、寫 `hidden` 的元素(不另包一層):
 * 換樣子時(只剩圖示多包 Tooltip)那一顆會重掛,hook 才能把焦點還給新的那一顆(use-overflow-items.ts registerItem「換樣子重掛」)。
 */
export function ToolbarItem({ priority, menuItem, applied, fallback, children }: ToolbarItemProps) {
  const ctx = useToolbarContext('ToolbarItem')
  const { group, section } = React.useContext(ToolbarGroupContext)
  const [index] = React.useState(ctx.allocate)
  const register = ctx.collapse.registerItem(index, { priority, group, iconOnlyFallback: fallback === 'iconOnly', menuFallback: fallback === 'menu' })
  const elRef = React.useRef<HTMLElement | null>(null)
  const ref = React.useCallback((el: HTMLElement | null) => {
    elRef.current = el
    register(el)
  }, [register])
  // 每次畫完把最新的 menuItem 交給選單(開著時通知它重畫);卸下時拿掉 —— 同 CalendarToolbarItem
  useLayoutEffect(() => {
    ctx.entries.map.set(index, { el: elRef.current, menuItem, applied, group, section })
    for (const notify of ctx.entries.listeners) notify()
    return () => { ctx.entries.map.delete(index) }
  })
  const itemProps = {
    ref,
    'data-toolbar-item': String(index),
    'data-toolbar-priority': String(priority),
    'data-toolbar-group': group,
    ...(fallback ? { 'data-toolbar-fallback': fallback } : {}),
  }
  if (typeof children === 'function') {
    return <>{children({ iconOnly: ctx.collapse.iconOnlyIndices.includes(index), menu: ctx.collapse.menuIndices.includes(index), itemProps })}</>
  }
  return <Slot {...itemProps}>{children}</Slot>
}

/** 選單內容:固定項目 → 分隔線 → 收起的項目(依工具列上的先後;換組時一條分隔線 = 第六節「選單內用 section divider 表達功能分群」) */
function OverflowMenuBody({ group, fixed, pinned }: { group: string; fixed: React.ReactNode; pinned: boolean }) {
  const ctx = useToolbarContext('Toolbar')
  const [, rerender] = React.useReducer((n: number) => n + 1, 0)
  useLayoutEffect(() => {
    ctx.entries.listeners.add(rerender)
    rerender() // 選單開著時整塊藏起再打開(React `Activity`):每一顆藏起時拿掉、打開時比這裡先交回來 → 補看一次,不然選單是空的
    return () => { ctx.entries.listeners.delete(rerender) }
  }, [ctx.entries])
  const collapsed = ctx.collapse.overflowIndicesOf(group)
    .flatMap((i) => {
      const entry = ctx.entries.map.get(i)
      return entry ? [{ i, entry }] : []
    })
    .sort((a, b) => byToolbarOrder(a.entry, b.entry))
  return (
    <>
      {fixed}
      {pinned && collapsed.length > 0 && <DropdownMenuSeparator />}
      {collapsed.map(({ i, entry }, n) => (
        <React.Fragment key={i}>
          {n > 0 && collapsed[n - 1].entry.section !== entry.section && <DropdownMenuSeparator />}
          {entry.menuItem}
        </React.Fragment>
      ))}
    </>
  )
}

/** 收進這一組的項目裡,套用中的那幾項的名字(工具列上的先後)。項目每次畫完都會通知;名字沒變就不重畫 */
function useCollapsedApplied(group: string): string[] {
  const { entries, collapse } = useToolbarContext('Toolbar')
  const { overflowIndicesOf } = collapse
  const [key, setKey] = React.useState('')
  useLayoutEffect(() => {
    const read = () => setKey(overflowIndicesOf(group)
      .flatMap((i) => entries.map.get(i) ?? [])
      .sort(byToolbarOrder)
      .flatMap((entry) => entry.applied ?? [])
      .join('\n'))
    entries.listeners.add(read)
    read()
    return () => { entries.listeners.delete(read) }
  }, [entries, overflowIndicesOf, group])
  return key ? key.split('\n') : []
}

/** 收合鈕與它的選單:群組溢出(給 `overflow`)與末端「⋯」(產品放的 ToolbarOverflowMenu、Toolbar 自己接上的)同一份 */
// @overlay-open-skip: 收合鈕的選單只在有收起時才有內容;打開的樣子由 dropdown-menu.stories.tsx 負責
function OverflowMenu({ group = END_GROUP, overflow, fixed = overflow?.children }: { group?: string; overflow?: ToolbarGroupOverflow; fixed?: React.ReactNode }) {
  const ctx = useToolbarContext('ToolbarOverflowMenu')
  const pinned = flattenChildren(fixed).length > 0
  const applied = useCollapsedApplied(group)
  const label = overflow?.label ?? ctx.labels.more
  const menu = useOverflowMenuOpen(!pinned && ctx.collapse.overflowIndicesOf(group).length === 0)
  return (
    <DropdownMenu {...menu}>
      <DropdownMenuTrigger asChild>
        <Button
          ref={ctx.collapse.registerTrigger(group, { pinned })}
          variant="text"
          size={ctx.size}
          iconOnly
          startIcon={overflow?.icon ?? MoreVertical}
          aria-label={applied.length ? ctx.labels.moreApplied(label, applied) : label}
          pressed={applied.length > 0 || undefined}
          data-toolbar-trigger={group}
          data-toolbar-pinned={pinned ? '' : undefined}
        />
      </DropdownMenuTrigger>
      {/* 群組溢出接在那一群後面:選單往起點對齊(同 action-bar.stories.tsx「群組溢出」範例 align="start") */}
      <DropdownMenuContent align={overflow ? 'start' : 'end'}>
        <OverflowMenuBody group={group} fixed={fixed} pinned={pinned} />
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export interface ToolbarOverflowMenuProps {
  /**
   * 產品固定放在末端「⋯」裡的項目(例:匯出、檢視設定)。給了 = 常駐,收起的項目接在後面、中間一條分隔線;
   * 不給 = 只有收了東西才出現(跟沒放這一顆、Toolbar 自己接上的一樣)。同 `CalendarOverflowMenu`。
   */
  children?: React.ReactNode
}

/** 末端「⋯」(第六節「末端溢出」:一個溢出按鈕,在操作列絕對末端)。放在 Toolbar 的最後一個;放了 Toolbar 就不接自己的,一列只有一顆 */
export function ToolbarOverflowMenu({ children }: ToolbarOverflowMenuProps) {
  return <OverflowMenu fixed={children} />
}
