// 看板檢視頁範例:工作項目卡片(`_` 前綴 = 示範用的私有 helper,不進 index)。照抄下游 Tasks `pages/work-items/WorkItemCard.tsx`。
// ── 消費的 SSOT ──
// - 卡片:DS 不提供 Card(../../patterns/header-canonical/header-canonical.spec.md「何時不用」;待辦 BL-156)→ token 自組:
//   bg-surface + border-divider + rounded-md;滑過浮起 = --elevation-100-hover(elevation.spec.md:看板卡滑過)
// - 整張卡可點:item-anatomy.spec.md「整列可點時,誰當那顆控件」實作後果表 —— 列不是按鈕又要能用鍵盤 → 一顆覆蓋整張卡的原生控件,焦點框畫在卡上
// - 拖曳影像:../../lib/drag-visual.ts dragGhostClass(TreeView / DataTable 同一串:bg-surface-raised + --elevation-200 + border-border + rounded-md,不變淡)
// - 人員:../Avatar/avatar.tsx(單人 + 名片)、../PeoplePicker/person-display.tsx MultiPersonDisplay(兩人以上疊起來)
// - 優先級:../Tag/tag.tsx Tag size="sm"(高 = TAG_HEIGHT_PX.sm)
//
// 卡片三列:
//   1. 類型圖示 16 →(4)類型名「｜」編號;右邊負責人頭像 20(兩個以上疊起來、超過兩個 +N)。列高 = 頭像高 20
//   2.(4)標題 14px medium,最多兩行
//   3.(8)狀態靠左;優先級 Tag →(4)到期日靠右。列高 = Tag 高 20
//   沒有值的不畫。內距上下 tight、左右 loose,鎖在標準密度(data-layout-space="md";下游 Tasks owner:卡片內距不隨密度)。
// 互動:整張卡只有「點擊」與「拖曳」。可聚焦的是標題那顆按鈕(Enter / 空白鍵打開詳情),它的 ::after 蓋滿整張卡當點擊範圍,
// 焦點框畫在整張卡外圈(2px、往外 --stack-gap);標題在 DOM 排第一(讀屏先念標題),畫面上用 order 排回第二列。
// 頭像疊在點擊範圍上面才收得到滑過(出名片);點頭像 = 打開詳情。拖曳由看板掛在整張卡上(_board-drag.tsx)。
import { forwardRef, useRef, type HTMLAttributes, type Ref } from 'react'
import { Avatar } from '@/design-system/components/Avatar/avatar'
import { MultiPersonDisplay, buildPersonProfileCard } from '@/design-system/components/PeoplePicker/person-display'
import { TAG_HEIGHT_PX, Tag } from '@/design-system/components/Tag/tag'
import { cn, lineClampClass } from '@/lib/utils'
import { dragGhostClass } from '@/design-system/lib/drag-visual'
import type { Member, Status, WorkItem, WorkItemType } from './_board-data'
import { formatDate, PRIORITY_TAG_VARIANT, StatusIndicator, toPersonValue, TypeIcon } from './_board-meta'
import { BOARD_CARD_LAYOUT } from './_board-layout'

/** 頭像 20 = DS 頭像堆疊 sm 的大小;一個人與多個人同一個大小,也是第一列的高 */
const CARD_AVATAR_PX = 20

const FIRST_ROW_STYLE = { height: CARD_AVATAR_PX }
const AVATAR_SLOT_STYLE = { lineHeight: `${CARD_AVATAR_PX}px` }
const LAST_ROW_STYLE = { height: TAG_HEIGHT_PX.sm }

export interface BoardCardProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  item: WorkItem
  type?: WorkItemType
  status?: Status
  assignees: Member[]
  /** 點卡片 = 打開詳情;拖曳影像不傳(不可點) */
  onOpen?: (id: string) => void
  /** 拖曳影像(跟著指標走的那一份):換成浮層外觀、不可互動 */
  overlay?: boolean
}

function CardAssignees({ assignees }: { assignees: Member[] }) {
  if (assignees.length === 1) {
    const person = toPersonValue(assignees[0])
    return <Avatar src={person.avatarUrl} alt={person.name} size={CARD_AVATAR_PX} hoverCard={buildPersonProfileCard(person)} />
  }
  return <MultiPersonDisplay value={assignees.map(toPersonValue)} size="sm" max={2} />
}

export const BoardCard = forwardRef(function BoardCard(
  { item, type, status, assignees, onOpen, overlay = false, className, ...rest }: BoardCardProps,
  ref: Ref<HTMLDivElement>,
) {
  const titleRef = useRef<HTMLButtonElement>(null)
  /** 點頭像 = 點卡片:先把焦點交給標題那顆按鈕再打開詳情(關掉詳情時焦點回到卡片,不會回到頭像又跳出名片) */
  const openFromAvatar = () => {
    titleRef.current?.focus({ preventScroll: true })
    onOpen?.(item.id)
  }
  return (
    <div
      ref={ref}
      {...rest}
      data-layout-space="md"
      data-work-item-card={overlay ? undefined : item.id}
      className={cn(
        'relative flex flex-col rounded-md border px-[var(--layout-space-loose)] py-[var(--layout-space-tight)] text-body',
        overlay
          ? cn(dragGhostClass, 'cursor-grabbing')
          : 'border-divider bg-surface hover:shadow-[var(--elevation-100-hover)]',
        className,
      )}
    >
      {overlay ? (
        <span className={cn('order-2 font-medium text-foreground', lineClampClass(2), BOARD_CARD_LAYOUT.title)}>{item.title}</span>
      ) : (
        <button
          ref={titleRef}
          type="button"
          data-card-title
          onClick={() => onOpen?.(item.id)}
          className={cn(
            // @focus-suppress C — 標題鈕自己的外描邊關掉,框改畫在撐滿整張卡的 ::after(下方第 3 行,圓角同卡;幾何 = 全域預設 2px --ring 往外 --stack-gap);承擔者:_board-card.tsx:91
            'order-2 cursor-pointer text-left font-medium text-foreground focus-visible:outline-none',
            lineClampClass(2), BOARD_CARD_LAYOUT.title,
            "after:absolute after:inset-0 after:rounded-md after:content-['']",
            'focus-visible:after:outline-2 focus-visible:after:outline-ring focus-visible:after:outline-offset-[var(--stack-gap)]',
          )}
        >
          {item.title}
        </button>
      )}
      <div className="order-1 flex min-w-0 items-center gap-[var(--layout-space-tight)] text-fg-secondary" style={FIRST_ROW_STYLE}>
        <span className={cn('flex min-w-0 flex-1 items-center', BOARD_CARD_LAYOUT.inline)}>
          {type && <TypeIcon type={type} size="md" />}
          <span className="truncate">
            {type ? `${type.name}｜` : ''}
            <span className="tabular-nums">{item.index}</span>
          </span>
        </span>
        {assignees.length > 0 && (
          // 疊在點擊範圍上面(滑過才出得了名片);行高 = 頭像高(頭像堆疊外框預設是一行字高 21)
          <span className="relative z-[1] flex shrink-0 cursor-pointer" style={AVATAR_SLOT_STYLE} onClick={onOpen ? openFromAvatar : undefined}>
            <CardAssignees assignees={assignees} />
          </span>
        )}
      </div>
      <div
        className={cn('order-3 flex min-w-0 items-center gap-[var(--layout-space-tight)] text-fg-secondary', BOARD_CARD_LAYOUT.lastRow)}
        style={LAST_ROW_STYLE}
      >
        {status && <StatusIndicator status={status} compact className="min-w-0 flex-1" />}
        {(item.priority || item.dueDate) && (
          <span className={cn('ml-auto flex shrink-0 items-center', BOARD_CARD_LAYOUT.inline)}>
            {item.priority && (
              <Tag size="sm" color={PRIORITY_TAG_VARIANT[item.priority]}>
                {item.priority}
              </Tag>
            )}
            {item.dueDate && <span className="tabular-nums">{formatDate(item.dueDate)}</span>}
          </span>
        )}
      </div>
    </div>
  )
})
