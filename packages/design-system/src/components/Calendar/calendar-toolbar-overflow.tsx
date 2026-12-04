/**
 * @internal — Calendar 工具列末端的「…」(2026-12-04 BL-183 延伸到行事曆;calendar.spec.md「工具列」窄寬那條)。不從 index 匯出。
 *
 * 工具列容器是 `useOverflowCollapse` 的容器(calendar.tsx);這一顆是它的末端溢出觸發鈕(action-bar.spec.md 第六節「末端溢出」、
 * 第七節「末端溢出的操作列」):**一律渲染**,看不看得見由 hook 寫在 `hidden` 上 —— 只有「新事件」真的收進來時才出現、才佔位。
 * 預設排法與產品自己組的 `toolbar` 都在最後接這一顆(同一個工具列容器;產品組的工具列只要放了 `CalendarCreateButton` 就一樣會收)。
 * 選單裡只有收進來的項目:目前只有「新事件」(檢視切換換成下拉鈕、不收進來 —— segmented-control.spec.md「規模限制」)。
 *
 * ── 消費的 SSOT ──
 * - components: [Button(text sm iconOnly + MoreVertical;ui-development.md「Icon canonical」Overflow = MoreVertical), DropdownMenu(Item + startIcon)]
 * - patterns: [action-bar(第六節末端溢出:溢出鈕 text 無框、在所屬層末端)]
 * - 字串:讀屏名稱 `labels.toolbarMore`(預設「更多操作」,同 action-bar.stories.tsx 標題列「…」)、「新事件」= `createLabel`,都由 calendar.tsx 給
 */
import { MoreVertical, Plus } from 'lucide-react'
import { Button } from '@/design-system/components/Button/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/design-system/components/DropdownMenu/dropdown-menu'
import { TOOLBAR_ITEM_NO_SHRINK } from './calendar-toolbar-context'

export interface CalendarToolbarOverflowProps {
  /** hook 的 `registerTrigger()` */
  triggerRef: (el: HTMLElement | null) => void
  /** 「…」的讀屏名稱 */
  label: string
  /** 「新事件」收進來了(hook 的 `overflowIndices` 含它)才列;頁面明示 `hideCreate` 時不會收進來 */
  create: { label: string; onClick: () => void } | null
}

export function CalendarToolbarOverflow({ triggerRef, label, create }: CalendarToolbarOverflowProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button ref={triggerRef} variant="text" size="sm" iconOnly startIcon={MoreVertical} aria-label={label} data-calendar-toolbar-more="" className={TOOLBAR_ITEM_NO_SHRINK} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {create && <DropdownMenuItem startIcon={Plus} onSelect={create.onClick}>{create.label}</DropdownMenuItem>}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
