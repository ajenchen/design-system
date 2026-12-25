/**
 * SortableList — 面板裡一條直的、可拖曳排序的短清單(2026-12-04,0.1.0-beta.160,BL-078)。
 *
 * ── 定位 ──
 * 欄位顯示面板(DataTable)、排序面板(DataTable)、Tabs 展示「專案檢視分頁」⌄ 面板三處同一個形狀(Rule-of-3):
 * 拖曳接線(感測器 / 把手 / 來源半透)+ 讀屏播報 + 拖曳中 `Esc` 只取消拖曳 + 一列一列可拖。
 * 0.1.0-beta.154 只公開了接線(`lib/drag-sortable-list.ts`),產品要自己裝 `@dnd-kit` 並自己組(版本範圍要跟 DS 一致才共用同一份,
 * 兩份時拖曳靜默失效)。本元件把 `DndContext` / `SortableContext` / 播報 / `Esc` 層包在裡面,產品只給順序與收新順序。
 *
 * 兩個出口:
 *   - `SortableList`:清單本身(誰能拖、拖完的新順序、讀屏念什麼)。列可以是本檔的 `SortableListItem`,
 *     也可以是產品 / DS 自己的列(排序面板的「欄位 + 方向 + 刪除」那種欄位列)—— 自己的列用 `useSortableListItem` 接把手。
 *   - `SortableListItem`:選單列樣式的一列 = [把手][圖示?][名稱][後綴?]。可以不帶後綴(眼睛不是必帶的)、可以標選中、可以點整列。
 * 面板的殼(標題列、底部「新增」)不在這裡:放 PopoverHeader / PopoverFooter(spec「組成面板」)。
 *
 * ── 實作基礎 ──
 * 消費:`@dnd-kit/core` DndContext + `@dnd-kit/sortable` SortableContext(verticalListSortingStrategy)+ `arrayMove`;
 *       `lib/drag-sortable-list.ts`(useSortableListSensors / useSortableListItem);`lib/drag-announcements.ts`(useDragAccessibility);
 *       `MenuItem`(Family 1 選單列;role="presentation",外層不是 listbox);`ItemInlineActionButton`(把手)。
 * 對應 pattern:item-anatomy Family 1、`ds-canonical/references/drag-canonical.md`「小型可排序清單」。
 *
 * ── 消費的 SSOT ──
 * - components: [MenuItem(列:列高 / 內距 / 字級 / 滑過與選中底色 / 後綴與內容的最小距離)]
 * - patterns: [item-anatomy(ItemInlineActionButton 當把手;「整列可點時,誰當那顆控件」:列不是按鈕、鍵盤由列內一顆看不見的原生按鈕承接,
 *              焦點框畫在列上 —— 同 FileItem;「選中 × 互動疊加」由 MenuItem 實作),
 *              overlay-surface(List-as-region:清單外框 py-2 + data-layout-region="unbounded"、列自帶左右內距 = `gutter="surface"`;
 *              參數名與值沿用 Command 的 `gutter` / `'surface'`)]
 * - tokens: [--layout-space-loose(列的左右內距,經 `--item-px` 交給 MenuItem;欄位顯示面板 / Tabs 範例原本就是這個值),
 *            --opacity-disabled(拖曳中來源半透,經 dragSourceStyle)]
 * - lib: [drag-sortable-list(感測器:指標 8px 才算拖、鍵盤抓取模式;每一列的把手接線),drag-announcements(播報 + polite 區域 + Esc 層),
 *         drag-visual(dragHandleCursorClass:把手只有 grab 游標;drag-visual.ts 記為 2026-05-07 user directive)]
 * - spec refs: [sortable-list.spec.md, item-anatomy.spec.md, drag-canonical.md, keyboard-model-canonical.md, inline-action.spec.md, menu-item.spec.md]
 */
import * as React from 'react'
import { GripVertical, Lock, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { DndContext, closestCenter, type DragEndEvent } from '@dnd-kit/core'
import { SortableContext, arrayMove, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { FieldInnerLayerProvider } from '@/design-system/components/Field/field-context'
import { MenuItem } from '@/design-system/components/Menu/menu-item'
import { ItemInlineActionButton, ItemLabel } from '@/design-system/patterns/element-anatomy/item-anatomy'
import { useComposedRefs } from '@/design-system/lib/compose-refs'
import { type DragItemKind, type DragOutcome, useDragAccessibility } from '@/design-system/lib/drag-announcements'
import { dragHandleCursorClass } from '@/design-system/lib/drag-visual'
import { useSortableListItem, useSortableListSensors } from '@/design-system/lib/drag-sortable-list'
import { pressLandedInDom, pressLandedOnInner } from '@/design-system/lib/pointer-press'
import { useI18n } from '@/design-system/lib/i18n/i18n-context'

/**
 * 可點的列裡另有自己動作的零件:看不見的鍵盤按鈕(自己呼叫 `onSelect`)、把手,以及 `endContent` 裡的控件
 * (按鈕 / 連結 / 開關 / 勾選框 / 輸入框;同 FileItem `FILE_ITEM_OWN_CLICK` 的邊界)。列的 click 落在它們上面時略過,
 * 不在零件上 `stopPropagation`(item-anatomy.spec.md「suffix 可以塞什麼」Inline Action 列;2026-12-04 BL-214:擋了冒泡,
 * 頁面上別的非 modal 浮層「點外面關閉」會失效)。
 */
const SORTABLE_LIST_ITEM_OWN_CLICK = '[data-sortable-list-handle], button, a[href], input, textarea, select, label, [role="button"], [role="switch"], [role="checkbox"], [role="combobox"]'

/** 一次拖曳搬了什麼(`onReorder` 第二個參數)。位置都是 `items` 裡的位置(0 起算)。 */
export interface SortableListMove {
  /** 被拖的那一列 */
  id: string
  /** 放下時越過的那一列(被拖的列放到它原本的位置) */
  overId: string
  /** 被拖的列原本在 `items` 的第幾個 */
  from: number
  /** 放下後在 `items` 的第幾個 */
  to: number
}

export interface SortableListProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'children'> {
  /**
   * 可以拖的列,由上到下(列的 `id`)。不能拖的列(鎖定欄:`SortableListItem locked`)不要放進來 —— 它照樣畫在清單裡、佔位,
   * 但別列排不到它的位置上。
   */
  items: readonly string[]
  /**
   * 放下、而且順序真的變了才呼叫:`next` = 搬完的 `items`;`move` = 搬了哪一列、越過哪一列。
   * 順序由產品持有(同 TabsList `onReorder`、DataTable 欄位顯示面板 `onColumnOrderChange`),產品照它改列的順序才生效。
   * 必填:沒有內建的存法(meta-patterns M23(f))。
   */
  onReorder: (next: string[], move: SortableListMove) => void
  /**
   * 讀屏念的名稱(提起 / 移過 / 放下 / 取消都念它;drag-canonical.md invariant 9:念名稱 + 位置、永不念內部 id)。
   * 回 `undefined` = 這一列沒有名字,只念種類與位置。
   */
  getItemName: (id: string) => string | undefined
  /** 讀屏念的種類字:DS 認得的(`'column'` 欄位 / `'sort'` 排序條件 / `'item'` 項目 …)或產品自己的 `{ text: '檢視' }` */
  itemKind: DragItemKind
  /**
   * 讀屏念「第 n 項,共 m 項」用哪一份順序(預設 = `items`)。清單只列出完整順序的一部分時傳完整的那一份
   * (例:欄位顯示面板念的是欄在整張表裡第幾欄,含面板沒列的選取欄、鎖定欄)。
   */
  announceOrder?: readonly string[]
  /**
   * 清單的版面(同 Command `gutter` 的 `'surface'`:清單放在有標題列的浮層內文裡):
   * - 不傳 / `'surface'` = List-as-region 選單列清單(overlay-surface.spec.md「List-as-region in overlay body」):
   *   上下 8px、標 `data-layout-region="unbounded"`、列的左右內距 = `--layout-space-loose`(經 `--item-px` 交給 MenuItem),
   *   前緣對齊浮層標題。`SortableListItem` 的清單用這個。
   * - `'none'` = 不給任何版面:自訂列(例:排序面板的「欄位 + 方向 + 刪除」列)由 `className` 自己排。
   */
  gutter?: 'surface' | 'none'
  /**
   * 拖曳中按 `Esc` 只取消拖曳的範圍(drag-canonical.md invariant 8;不傳 = 清單本身)。
   * 清單放在面板裡、面板還有別的可聚焦控件(搜尋框、「加排序」鈕)時傳**面板根**:指標拖曳中焦點可能還留在那些控件上
   * (Safari / macOS Firefox 點按鈕不移焦點),浮層守門是從焦點往上找 `Esc` 層(`lib/overlay-escape.ts`),層只蓋到清單就找不到,
   * 整個浮層會被關掉。傳元素本身(呼叫端用 state 接 ref),同 `useDragAccessibility` 的 `container`。
   */
  escapeLayerElement?: HTMLElement | null
  /** 列(`SortableListItem` 或用 `useSortableListItem` 接把手的自訂列) */
  children: React.ReactNode
}

/**
 * 清單本身。根節點是一個 `div`,內含拖曳接線、讀屏 polite 區域(sr-only,不佔版面)與拖曳中的 `Esc` 層;版面見 `gutter`。
 */
export const SortableList = React.forwardRef<HTMLDivElement, SortableListProps>(
  ({ items, onReorder, getItemName, itemKind, announceOrder, gutter = 'surface', escapeLayerElement, children, className, style, ...props }, ref) => {
    const surface = gutter === 'surface'
    const sensors = useSortableListSensors()
    const order = announceOrder ?? items
    // 播報「有沒有真的搬」:onDragEnd 開頭清空、真的搬了才設(lib/drag-announcements.ts 契約)
    const outcomeRef = React.useRef<DragOutcome | null>(null)
    const drag = useDragAccessibility({
      getOutcome: () => outcomeRef.current,
      // 可排序清單:移過念「之前 / 之後」(BL-171)
      sortable: true,
      kind: itemKind,
      describe: (item) => {
        const index = order.indexOf(String(item.id))
        return { name: getItemName(String(item.id)), position: index >= 0 ? index + 1 : undefined }
      },
    })
    const handleDragEnd = ({ active, over }: DragEndEvent) => {
      outcomeRef.current = null
      if (!over || active.id === over.id) return
      const id = String(active.id)
      const overId = String(over.id)
      const from = items.indexOf(id)
      const to = items.indexOf(overId)
      if (from < 0 || to < 0) return
      const position = order.indexOf(overId)
      outcomeRef.current = { kind: itemKind, name: getItemName(id), position: position >= 0 ? position + 1 : undefined, count: order.length }
      onReorder(arrayMove([...items], from, to), { id, overId, from, to })
    }
    // 拖曳中的 Esc 層只有一份定義:`drag.escapeLayer`(lib/drag-announcements.ts;標記 + 捕獲階段獨占這一下,拖曳外是空物件)。
    // 沒給 escapeLayerElement → spread 在清單根;給了(面板根)→ 把同一份掛到那個元素上,清單根就不掛。
    // 這裡不另寫判斷,只搬運 —— escape-and-focus 契約的突變「拖曳中不宣告 Esc 層」改的是 lib 那一份,兩條路都會跟著紅。
    const { escapeLayer } = drag
    React.useEffect(() => {
      if (!escapeLayerElement) return
      const { onKeyDownCapture, ...attributes } = escapeLayer
      const entries = Object.entries(attributes)
      const previous = entries.map(([name]) => [name, escapeLayerElement.getAttribute(name)] as const)
      for (const [name, value] of entries) escapeLayerElement.setAttribute(name, String(value))
      // 原生捕獲監聽轉給同一支 handler:它只讀 key 與 nativeEvent(claimEscape 標的是原生事件)
      const onKeyDown = (event: KeyboardEvent) => onKeyDownCapture?.({ key: event.key, nativeEvent: event } as React.KeyboardEvent)
      if (onKeyDownCapture) escapeLayerElement.addEventListener('keydown', onKeyDown, true)
      return () => {
        if (onKeyDownCapture) escapeLayerElement.removeEventListener('keydown', onKeyDown, true)
        for (const [name, value] of previous) {
          if (value === null) escapeLayerElement.removeAttribute(name)
          else escapeLayerElement.setAttribute(name, value)
        }
      }
    }, [escapeLayerElement, escapeLayer])
    return (
      // 拖曳中按 Esc 只取消拖曳、外層 Popover 不關(drag-canonical.md invariant 8):escapeLayer 拖曳中才有屬性;給了 escapeLayerElement 就掛在那裡、這裡不掛
      <div
        ref={ref}
        // List-as-region:清單外框自帶上下內距、標 unbounded(沒有框的 region,上下留白由自己給;layoutSpace.spec.md 規則 4)
        data-layout-region={surface ? 'unbounded' : undefined}
        // @layout-space-magic-ok: 清單自帶的上下 8 = DS 選單清單的固定內距(MenuGroup / DropdownMenuContent 的 py-2;overlay-surface.spec.md「List-as-region」判定條件原文寫 py-2),不是區塊間距 token
        className={surface ? cn('flex flex-col py-2', className) : className}
        style={surface ? ({ '--item-px': 'var(--layout-space-loose)', ...style } as React.CSSProperties) : style}
        {...props}
        {...(escapeLayerElement ? {} : drag.escapeLayer)}
      >
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd} accessibility={drag.accessibility}>
          {drag.liveRegion}
          <SortableContext items={items as string[]} strategy={verticalListSortingStrategy}>
            {/* 清單放在 Field 裡時,每一列的控件是那一列的、不是這個 Field 的(field.spec.md「一個 Field 放一組控件」) */}
            <FieldInnerLayerProvider>{children}</FieldInnerLayerProvider>
          </SortableContext>
        </DndContext>
      </div>
    )
  },
)
SortableList.displayName = 'SortableList'

/** 點整列的那一種:列有滑過底色與手指游標,鍵盤由列內一顆看不見的按鈕承接 */
interface SortableListItemSelectProps {
  /**
   * 點整列(或鍵盤 Tab 到這一列按 Enter / 空白鍵)= 這一列的主要動作(例:切到這個檢視)。點把手、點後綴裡的按鈕都不會觸發。
   * 不傳 = 這一列不能點(設定列:只有把手與後綴的動作,沒有滑過底色)—— 同 MenuItem「點了會不會有反應」(menu-item.tsx `interactive`,
   * user D17「如果row不能被點擊就不會有hover底色吧？」)。
   */
  onSelect: () => void
  /** 鍵盤那顆按鈕的讀屏名稱(說出按了會怎樣,例:`切到「本週到期」`)。有 `onSelect` 就必填 */
  selectLabel: string
  /** 選中這一列(例:目前的檢視):選中底色,讀屏念「目前」(`aria-current`) */
  selected?: boolean
}
interface SortableListItemStaticProps {
  onSelect?: never
  selectLabel?: never
  /** 不能點的列不標選中(選中是「點了換到這一列」的結果) */
  selected?: never
}

export type SortableListItemProps = {
  /** 列的 id(= `SortableList items` 裡的值;鎖定的列不在 `items` 裡) */
  id: string
  /** 列的名稱 */
  children: React.ReactNode
  /** 名稱前的圖示(代表內容 → 與字同色;item-anatomy.spec.md「Icon 色彩原則」) */
  startIcon?: LucideIcon
  /** 列的右端後綴(例:欄位顯示面板的眼睛鈕)。不傳 = 沒有後綴 */
  endContent?: React.ReactNode
  /** 鎖定:不能拖、別列排不到它的位置;把手位改成鎖頭圖示;不能點的列名稱改停用色,可點的列維持正文色(例:DataTable 永遠在第一欄的欄位) */
  locked?: boolean
  /** 把手的讀屏名稱(例:`拖曳重排`;一排同名分不出哪一列時帶名稱:`拖曳重排「清單」`) */
  dragHandleLabel: string
} & (SortableListItemSelectProps | SortableListItemStaticProps)

/**
 * 選單列樣式的一列:[把手][圖示?][名稱][後綴?](MenuItem md)。
 * 把手 = ItemInlineActionButton md + GripVertical(只有 grab 游標);拖曳中整列跟著移、來源半透。
 */
export const SortableListItem = React.forwardRef<HTMLDivElement, SortableListItemProps>(
  ({ id, children, startIcon: StartIcon, endContent, locked = false, dragHandleLabel, onSelect, selectLabel, selected }, forwardedRef) => {
    // Conditional hooks 不行 —— 永遠呼 useSortable(經 lib/drag-sortable-list.ts),鎖定列 disabled(listeners no-op)
    const sortable = useSortableListItem(id, { disabled: locked })
    // ref callback 只依賴 setNodeRef(dnd-kit 給的穩定函式)與 forwardedRef —— 先解構,依賴才寫得出來(react-hooks/exhaustive-deps)
    const { setNodeRef } = sortable
    const ref = useComposedRefs<HTMLDivElement>(React.useCallback((el: HTMLDivElement | null) => {
      setNodeRef(el)
    }, [setNodeRef]), forwardedRef)
    const selectable = onSelect !== undefined
    const { t } = useI18n()
    const lockId = React.useId()
    return (
      <MenuItem
        ref={ref}
        style={sortable.style}
        // 外層不是 listbox:列不宣告 option(MenuItem「ARIA 單一 owner gate」);可點的列由下面那顆按鈕承接鍵盤
        role="presentation"
        selected={selectable ? selected : undefined}
        // 點鍵盤按鈕(它自己呼叫 onSelect)、把手、後綴控件的那一下冒到列上時略過(SORTABLE_LIST_ITEM_OWN_CLICK;BL-214 起零件不擋冒泡);
        // 後綴 ⋯ 選單畫在 body、照元件樹冒上來的點擊也不算點這一列(pressLandedInDom)
        onClick={selectable ? (event: React.MouseEvent<HTMLElement>) => { if (pressLandedInDom(event) && !pressLandedOnInner(event, SORTABLE_LIST_ITEM_OWN_CLICK)) onSelect() } : undefined}
        // relative:裝住看不見的鍵盤按鈕;焦點在它身上時框畫在列上(內描邊,同 file-item.tsx)
        // group/menu-item:列自帶 hover 群組(同 Sidebar 列 / AgentPanel 列的做法),endContent 裡的列尾 ItemSuffix hoverReveal(預設群組 'menu-item')才找得到宿主、滑過 / 鍵盤聚焦才出現(BL-256)
        className={cn('group/menu-item', selectable && 'relative has-[[data-row-focus-target]:focus-visible]:focus-ring-inset')}
        startContent={
          <span className="flex items-center gap-2">
            {selectable && (
              // 只接鍵盤的整列控件(FileItem 同一做法):Enter / 空白鍵 = 列的主要動作;看不見、不接指標(sr-only),滑鼠由列的 onClick 接
              <button
                type="button"
                className="sr-only"
                data-row-focus-target=""
                aria-label={selectLabel}
                aria-current={selected ? 'true' : undefined}
                aria-describedby={locked ? lockId : undefined}
                // 冒到列上時列認得它(SORTABLE_LIST_ITEM_OWN_CLICK)、不再叫一次,不擋冒泡(BL-214)
                onClick={() => onSelect()}
              />
            )}
            {locked ? (
              // 「不能搬」只有這顆鎖頭在說,所以它有名稱;可點的列另由鍵盤按鈕的說明指到它,Tab 停上去也聽得到
              <Lock size={16} className="text-fg-muted" role="img" id={lockId} aria-label={t('sortable-list', 'locked', '已鎖定')} />
            ) : (
              <ItemInlineActionButton
                icon={GripVertical}
                size="md"
                aria-label={dragHandleLabel}
                className={dragHandleCursorClass}
                {...sortable.handleProps}
                // 把手在可點的列裡:點把手(含拖完放開)不觸發列的動作 —— 由列略過(SORTABLE_LIST_ITEM_OWN_CLICK),不擋冒泡(BL-214)
                data-sortable-list-handle=""
              />
            )}
            {StartIcon && <StartIcon size={16} aria-hidden />}
          </span>
        }
        endContent={endContent}
        // 名稱單行截斷、尾端「…」、截斷才顯示全文(truncated-text.spec.md:14;同改用前欄位顯示面板的 ItemLabel)。
        // MenuItem 預設的 line-clamp-1 遇到中間沒有斷點的名稱(snake_case 欄位 id)會硬裁、沒有「…」,所以這裡不讓它 clamp,
        // 名稱交給 ItemLabel(block:在 MenuItem 的名稱欄裡佔滿寬度,truncate 才量得到寬)
        labelMaxLines="none"
      >
        <ItemLabel className={cn('block', locked && !selectable && 'text-fg-disabled')}>{children}</ItemLabel>
      </MenuItem>
    )
  },
)
SortableListItem.displayName = 'SortableListItem'

/**
 * Story auto-compile 中繼資料(scripts/gates/static/compile-stories.mjs 讀;建置 / 稽核用的說明,元件本身不讀它,畫面與行為不受影響)。
 * 值全部取自 sortable-list.spec.md 與本檔,key 與 spec frontmatter 對齊(variants / sizes 皆空)。
 */
export const sortableListMeta = {
  component: 'SortableList',
  family: 1, // 對齊 sortable-list.spec.md frontmatter family: 1(列 = MenuItem md,item-anatomy Family 1)
  variants: {},
  sizes: {}, // 列固定 md,沒有 size 參數(spec frontmatter `sizes: {}` 與其註解)
  // 列的長相全部來自 MenuItem md(spec「結構」),狀態詞同 menuItemMeta:
  // hover / selected 只在可點的列(onSelect + selectLabel;spec「參數」可點 / 不能點是兩種列);
  // focus-visible = 可點的列鍵盤控件聚焦時框畫在整列(本檔 focus-ring-inset),把手與後綴各畫自己的框(spec「行為」焦點框);
  // disabled = 鎖定又不能點的列(locked:名稱停用色 text-fg-disabled、不能拖;spec「結構」鎖定的列)。
  // 拖曳中來源半透(--opacity-disabled,經 dragSourceStyle)不另列狀態詞,同 treeViewMeta(會拖的樹也不列)。
  states: ['default', 'hover', 'selected', 'focus-visible', 'disabled'],
  tokens: {
    bg: [], // 列的滑過 / 選中底色由 MenuItem 畫(menuItemMeta.tokens.bg)
    fg: ['text-fg-disabled', 'text-fg-muted'],
    ring: ['focus-ring-inset'],
  },
} as const
