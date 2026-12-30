/**
 * @internal — Calendar 工具列末端的「…」(2026-12-04 BL-183 延伸到行事曆;calendar.spec.md「工具列」窄寬那條)。不從 index 匯出;
 * 公開的是 ./calendar-toolbar.tsx 的 `CalendarOverflowMenu`(產品放的那一顆)—— 兩者畫同一份(這裡的 `CalendarToolbarOverflowMenu`)。
 *
 * 工具列容器是 `useOverflowCollapse` 的容器(calendar.tsx;接線 ./calendar-toolbar-context.ts `useCalendarToolbarCollapse`);
 * 這一顆是它的末端溢出觸發鈕(action-bar.spec.md 第六節「末端溢出」:一個溢出按鈕,在操作列絕對末端;第七節「末端溢出的操作列」)。
 * **一列只有一顆**(2026-12-05 第 12 項,BL-244):
 *   - 產品放了 `CalendarOverflowMenu`(owner = product)就是那一顆;有固定項目(children)= **常駐**
 *    (= hook `registerTrigger(group, { pinned: true })`,action-bar.spec.md「七、空間不足時的降級」的「群組代表」那一條),選單 = 固定項目 → 分隔線 → 收起的項目;
 *     沒有固定項目 = 同下一條,只有收了東西才出現。
 *   - 沒放 = Calendar 自己接上(owner = fallback):看不看得見由 hook 寫在 `hidden` 上 —— 只有真的收了東西才出現、才佔位;
 *     一開始就帶 `hidden`,產品那一顆剛掛上、這一顆還沒拿掉的那一刻也不會被量進去。
 * 收起的項目照它們在工具列上的先後列:「新事件」(保留字,startIcon Plus)與產品 `CalendarToolbarItem` 的 `menuItem`;
 * 檢視切換換成下拉鈕、不收進來(segmented-control.spec.md「規模限制」)。
 * 固定項目與收起的項目之間一條分隔線(action-bar.spec.md 第六節「選單內用 section divider 表達功能分群」;同 action-bar.stories.tsx 段落群常駐選單:
 * 常駐項目在前、分隔線、收起的項目接在後面)【AI 推導】。
 *
 * ── 消費的 SSOT ──
 * - components: [Button(text sm iconOnly + MoreVertical;ui-development.md「Icon canonical」Overflow = MoreVertical), DropdownMenu(Item + startIcon、Separator)]
 * - patterns: [action-bar(第六節末端溢出:溢出鈕 text 無框、在所屬層末端;選單內 section divider 分群)]
 * - hooks: [useOverflowCollapse(registerTrigger / pinned;經 ./calendar-toolbar-context.ts)]
 * - lib: [flatten-children(有沒有固定項目:Fragment 包的沒成立條件不算)]
 * - 字串:讀屏名稱 `labels.toolbarMore`(預設「更多操作」,同 action-bar.stories.tsx 標題列「…」)、收起的項目有套用中時 `labels.toolbarMoreApplied`、「新事件」= `createLabel`,都由 calendar.tsx 給
 */
import * as React from 'react'
import { useLayoutEffect } from '@/design-system/hooks/effects'
import { MoreVertical, Plus } from 'lucide-react'
import { Button } from '@/design-system/components/Button/button'
import { DropdownMenu, PlainDropdownMenuContent as DropdownMenuContent, PlainDropdownMenuItem as DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/design-system/components/DropdownMenu/dropdown-menu'
import { flattenChildren } from '@/design-system/lib/flatten-children'
import { useOverflowMenuOpen } from '@/design-system/hooks/use-overflow-items'
import { byToolbarOrder, useCollapsedApplied } from '@/design-system/patterns/action-bar/_collapsed-applied'
import { TOOLBAR_CREATE_INDEX, TOOLBAR_ITEM_NO_SHRINK, useCalendarToolbar } from './calendar-toolbar-context'

export interface CalendarToolbarOverflowMenuProps {
  /** `product` = 產品放的 `CalendarOverflowMenu`;`fallback` = Calendar 在產品沒放時自己接上的 */
  owner: 'product' | 'fallback'
  /** 固定放在選單裡的項目(只有產品那一顆有) */
  children?: React.ReactNode
}

export function CalendarToolbarOverflowMenu({ owner, children }: CalendarToolbarOverflowMenuProps) {
  const { moreLabel, moreAppliedLabel, overflowTriggerRef, claimOverflow, collapsedIndices, toolbarItems } = useCalendarToolbar('CalendarOverflowMenu')
  const pinned = owner === 'product' && flattenChildren(children).length > 0
  const applied = useCollapsedApplied(toolbarItems.entries, toolbarItems.listeners, collapsedIndices)
  const menu = useOverflowMenuOpen(!pinned && collapsedIndices.length === 0)
  // 產品那一顆掛著時 Calendar 不接自己的(畫面更新前就拿掉,不會同時看到兩顆)
  useLayoutEffect(() => (owner === 'product' ? claimOverflow() : undefined), [owner, claimOverflow])
  return (
    <DropdownMenu {...menu}>
      <DropdownMenuTrigger asChild>
        <Button
          ref={overflowTriggerRef(owner, pinned)}
          hidden={pinned ? undefined : true}
          variant="text"
          size="sm"
          iconOnly
          startIcon={MoreVertical}
          aria-label={applied.length ? moreAppliedLabel(moreLabel, applied) : moreLabel}
          pressed={applied.length > 0 || undefined}
          data-calendar-toolbar-more=""
          className={TOOLBAR_ITEM_NO_SHRINK}
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <OverflowMenuBody fixed={children} pinned={pinned} />
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** 選單內容:固定項目 → 分隔線 → 收起的項目(開著時產品項目重畫就跟著重畫,menuItem 的狀態才會跟上) */
function OverflowMenuBody({ fixed, pinned }: { fixed: React.ReactNode; pinned: boolean }) {
  const { collapsedIndices, toolbarItems, create, createLabel } = useCalendarToolbar('CalendarOverflowMenu')
  const [, rerender] = React.useReducer((n: number) => n + 1, 0)
  useLayoutEffect(() => {
    toolbarItems.listeners.add(rerender)
    rerender() // 同 patterns/action-bar/toolbar.tsx OverflowMenuBody:整塊藏起再打開時補看一次
    return () => { toolbarItems.listeners.delete(rerender) }
  }, [toolbarItems])
  const collapsed = collapsedIndices
    .flatMap((index) => {
      const entry = toolbarItems.entries.get(index)
      return entry ? [{ index, entry }] : []
    })
    .sort((a, b) => byToolbarOrder(a.entry, b.entry))
  return (
    <>
      {fixed}
      {pinned && collapsed.length > 0 && <DropdownMenuSeparator />}
      {collapsed.map(({ index, entry }) =>
        index === TOOLBAR_CREATE_INDEX
          ? create !== 'hidden' && <DropdownMenuItem key={index} startIcon={Plus} onSelect={create.onClick}>{createLabel}</DropdownMenuItem>
          : <React.Fragment key={index}>{entry.menuItem}</React.Fragment>,
      )}
    </>
  )
}
