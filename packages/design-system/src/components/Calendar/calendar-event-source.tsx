/**
 * Calendar 的「來源」零件(BL-112 / BL-127,0.1.0-beta.158;規則 calendar-parts.spec.md「來源」)
 *
 * 來源 = 事件從哪裡來(某一本行事曆、任務、公司活動…)。DS 只做零件 —— 資料模型(`CalendarEventSource` + 事件的 `eventSourceId`)、
 * 來源清單的一列(`CalendarEventSourceItem`)、新增來源的入口(`CalendarAddEventSourceButton`)、顯示 / 隱藏參數(Calendar 的
 * `eventSourceVisibility`);要不要放面板、放哪(工具列浮層或常駐側欄)、⋯ 裡有哪些操作(改色、改名、移除、取消訂閱…),由產品定。
 * user 2026-12-01(逐字,governance/backlog/items.json BL-137 source):「Q4照你建議」(Q4 建議 = DS 做來源零件(資料模型、清單一列、新增入口、
 * 顯示 / 隱藏參數),產品決定要不要放面板、放哪、要哪些操作);BL-127:「這題應該是選甲，但還是要確保元件可以設計得ssot且符合我們一致的設計語言且不違背世界級的設計」
 * (甲 = 顯示 / 隱藏開關是勾選框、染成來源色)。
 *
 * ── 消費的 SSOT ──
 * - components: [Checkbox(類別色 `color`,checkbox.spec.md「類別色」), Button(tertiary sm + Plus = 面板裡「加一筆」的既有寫法,
 *   DataTableSortManager「加排序」/ DataTableFilterPanel「加篩選」同一顆)]
 * - patterns: [element-anatomy/item-anatomy(SelectionItem variant:selectionItemStyles 的列距與上下內距、leading-compact 掃描列行高、
 *   ItemPrefix 對齊第一行、ItemLabel 截斷提示、ItemSuffix 列的右端後綴)]
 * - tokens: [categorical-color.ts(來源色 = 12 色相之一,來源沒傳色 = blue,與事件的最後一道相同), --layout-space-loose(列自帶的左右內距,容器那一層不再給 ——
 *   寫法同 overlay-surface.spec.md「List-as-region in overlay body」的清單列與 DataTable 欄位顯示面板的列)]
 * - 放哪:本零件**只放非浮層的清單**(常駐側欄、設定頁);浮層裡的來源清單走 `<CommandItem checkbox checkboxColor checked>` 選單列
 *   (calendar-parts.spec.md「來源」清單一列(浮層);overlay-surface.spec.md「浮層的 body 是一份可選清單」)。
 * - 列的版型照 DataTable 欄位顯示面板的列(2026-12-04 起是 SortableList/sortable-list.tsx 的 SortableListItem;之前是該面板私有的 VisibilityRow):左右 loose、上下照 md 掃描列、
 *   前綴對齊第一行、名稱單行截斷、列尾後綴與名稱的最小距離 = 列的右內距。
 *
 * 世界級:Google 日曆左側「My calendars」逐本勾選顯示、旁邊的選單改色(https://support.google.com/calendar/answer/37095?hl=en「Pick the color for your calendar」;
 * https://support.google.com/calendar/answer/37100?hl=en「uncheck the calendar you want to hide」);Apple 行事曆「Changing a calendar’s color changes the color of all of its events.」
 * (https://support.apple.com/guide/calendar/icl1030/mac);MUI X Event Calendar 來源樹 = 多選勾選框、勾選框染成來源色
 * (https://github.com/mui/mui-x/blob/c491e013ab52c2341e723fb3ec97f31810ef09cb/packages/x-scheduler/src/event-calendar/resources-tree/ResourcesTree.tsx)。
 */
import * as React from 'react'
import { Plus } from 'lucide-react'
import { Button } from '@/design-system/components/Button/button'
import { Checkbox } from '@/design-system/components/Checkbox/checkbox'
import { ItemLabel, ItemPrefix, ItemSuffix } from '@/design-system/patterns/element-anatomy/item-anatomy'
import { selectionItemStyles } from '@/design-system/components/SelectionControl/selection-item'
import { useI18n } from '@/design-system/lib/i18n/i18n-context'
import type { CategoricalHue } from '@/design-system/tokens/categorical-color'
import { cn } from '@/lib/utils'
import { hasSlotContent } from '@/design-system/lib/slot-content'

/**
 * 一個來源(某一本行事曆、任務、公司活動…)。事件以 `eventSourceId` 指向它的 `id`。
 * - `color`:這個來源的事件沒指定 `color` 時用它(事件自己的 > 來源的 > blue);也是清單裡勾選框的顏色。12 色相之一 ——
 *   沒有 `neutral`:neutral 的意思是「不屬於任何類別」(calendar.spec.md「事件的兩種長相」),來源本身就是一種分類【AI 推導】。
 * - `readOnly`:整個來源唯讀(訂閱來的、沒有編輯權限的):它的事件同單筆 `readOnly` —— 照樣點得開,詳情每一欄只能看。
 * 顏色、顯示與否是每個人自己的偏好,由產品存(Calendar 的 `eventSourceVisibility` 受控),不寫在來源上。
 */
export interface CalendarEventSource {
  id: string
  name: string
  color?: CategoricalHue
  readOnly?: boolean
}

/** 來源沒傳顏色時用的顏色(= 事件沒傳顏色時的預設,calendar.spec.md「CalendarEvent」下方);不匯出 */
const CALENDAR_DEFAULT_SOURCE_COLOR: CategoricalHue = 'blue'

export interface CalendarEventSourceItemProps {
  source: CalendarEventSource
  /** 這個來源目前顯示嗎(= Calendar `eventSourceVisibility[source.id] !== false`;產品存、清單與行事曆讀同一份) */
  visible: boolean
  /** 勾 / 取消勾:產品更新自己存的那一份(必填 —— 元件沒有內建的存法,M23(f)) */
  onVisibleChange: (visible: boolean) => void
  /**
   * 列尾的操作位(產品給,例:⋯ 選單 —— 改色、改名、從清單移除 / 取消訂閱、刪除;各自的權限由產品判斷)。
   * 沒有操作就不傳,這一格不畫。放 `Button variant="text" size="xs" iconOnly` 一類的列內小按鈕(item-anatomy 行內動作)。
   */
  actions?: React.ReactNode
  /** 停用(例:同步中、沒有權限看):勾選框照 Checkbox 停用全滅(不染色)、名稱降色 */
  disabled?: boolean
}

/**
 * 來源清單的一列:〔勾選框(染成來源色)〕〔名稱〕……〔操作位〕。勾 = 顯示這個來源的事件,點名稱也會切換(`<label for>`)。
 * 列自己帶左右 loose 與 md 掃描列的上下內距(容器那一層不再給左右內距 —— 同 DataTable 欄位顯示面板的列)。
 * **只放非浮層的清單**(常駐側欄、設定頁);浮層裡走 `<CommandItem checkbox checkboxColor checked>`(calendar-parts.spec.md「來源」),
 * 收進工具列「⋯」的子選單走 `<DropdownMenuCheckboxItem checkboxColor checked>`。
 * 一組來源用 `role="group"` + 名稱包起來(例「我的行事曆」),分組與標題由產品放。
 */
export const CalendarEventSourceItem = React.forwardRef<HTMLDivElement, CalendarEventSourceItemProps>(
  ({ source, visible, onVisibleChange, actions, disabled }, ref) => {
    const checkboxId = React.useId()
    return (
      <div
        ref={ref}
        data-calendar-event-source={source.id}
        // 列 = item-anatomy 的 SelectionItem variant(前綴是勾選框;flex / 間距 / 字級 / 上下內距讀 selectionItemStyles,不在這裡寫數字)
        // + 掃描列的行高 leading-compact(同 item-anatomy ROW_PADDING_BY_SIZE 與 DataTable 欄位顯示面板的列)+ 清單列自帶的左右 loose(同 DataTable 欄位顯示面板的列)
        className={cn(selectionItemStyles({ size: 'md' }), 'leading-compact w-full px-[var(--layout-space-loose)]')}
      >
        <ItemPrefix>
          <Checkbox
            id={checkboxId}
            color={source.color ?? CALENDAR_DEFAULT_SOURCE_COLOR}
            checked={visible}
            onCheckedChange={(next) => onVisibleChange(next === true)}
            disabled={disabled}
          />
        </ItemPrefix>
        {/* 名稱 = 勾選框的名稱(label for);單行截斷、截斷才出完整提示(ItemLabel 內建) */}
        <label
          htmlFor={checkboxId}
          className={cn('flex min-w-0 flex-1', disabled ? 'cursor-not-allowed text-fg-disabled' : 'cursor-pointer text-foreground')}
        >
          <ItemLabel>{source.name}</ItemLabel>
        </label>
        {hasSlotContent(actions) && <ItemSuffix rowPaddingEnd="var(--layout-space-loose)">{actions}</ItemSuffix>}
      </div>
    )
  },
)
CalendarEventSourceItem.displayName = 'CalendarEventSourceItem'

export interface CalendarAddEventSourceButtonProps {
  /** 按了開產品的「新增來源」流程(基本 = 一個對話框填名稱、選顏色;要接網址、專案的產品自己加欄位)。必填:元件沒有內建的新增流程(M23(f)) */
  onClick: () => void
  /** 字;不傳 = I18nProvider `calendar.addEventSource` → 預設「新增來源」 */
  label?: string
}

/**
 * 新增來源的入口:`Button tertiary sm` + Plus —— 面板裡「加一筆」的既有寫法(DataTableSortManager「加排序」、DataTableFilterPanel「加篩選」同一顆)。
 * 放在浮層來源清單的底部。常駐側欄不用這顆:群組標題列尾放 `SidebarGroupAction`(Plus,讀屏名稱同字),按下去先出選單挑現成的,這一顆放那張選單的底部(calendar-parts.spec.md「來源」側欄＋的選單)。
 */
export const CalendarAddEventSourceButton = React.forwardRef<HTMLButtonElement, CalendarAddEventSourceButtonProps>(
  ({ onClick, label }, ref) => {
    const { t } = useI18n()
    const text = label ?? t('calendar', 'addEventSource', '新增來源') // i18n-allow: DS 預設
    return (
      <Button ref={ref} variant="tertiary" size="sm" startIcon={Plus} onClick={onClick}>
        {text}
      </Button>
    )
  },
)
CalendarAddEventSourceButton.displayName = 'CalendarAddEventSourceButton'
