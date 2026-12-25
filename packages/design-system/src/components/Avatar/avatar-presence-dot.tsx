/**
 * PresenceDot — 在線狀態點的公開零件:放在「字前面那一格」(選單列、名單列、名片狀態列)的狀態點。
 *
 * ── 定位 ──
 * 頭像、名片、選單用同一個點(BL-426,user 2026-12-19「共用零件 可以」):形狀與顏色只有一份(`./avatar-presence.tsx`),
 * 頭像上的點由 Avatar `status` 畫,字前面那一格由本元件畫。點多大照它所在的位置(avatar.spec.md「PresenceDot(公開零件)」):
 * 圖示格 = `ICON_SIZE[列尺寸]`(sm / md 16、lg 20),點 = 圖示格 − 2(14 / 18),放在圖示格正中間 ——
 * 跟同一欄的圓形圖示同大、字的起點跟有圖示的列對齊。列尺寸不傳就跟所在的列(row primitive 的 RowSizeProvider),不在列裡 = md。
 * 點本身不念(`aria-hidden`):狀態要寫成旁邊的字(選單項的 label、名片狀態列的字),不能只放一個點。
 *
 * ── 實作基礎 ──
 * 消費:`./avatar-presence.tsx` `PresenceDotShape`(畫法)+ `presenceDotSizeInIconCell`(算法);
 *       `patterns/element-anatomy/item-anatomy.tsx` `useRowSize`(所在列的尺寸,同 `ItemIcon`)。
 * 對應 pattern:item-anatomy 前綴格(menu-item.spec.md `startContent`「佔位與排列邏輯跟 startIcon 一模一樣」—— 本元件自帶圖示格大小的外框,
 *       放進 startContent 跟放一個圖示一樣寬)。
 *
 * ── 消費的 SSOT ──
 * - tokens:`ICON_SIZE`(tokens/uiSize/icon-size.ts,圖示格);顏色經 `PresenceDotShape` 走 `--status-*`,本檔不讀顏色。
 * - spec refs:`./avatar.spec.md`「PresenceDot(公開零件)」「Status 形狀(五態)」;`../Menu/menu-item.spec.md` `startContent`;
 *   `../ProfileCard/profile-card.spec.md`「Status 區」。
 * - 世界級對照:presence 單獨做成公開元件 —— Fluent `PresenceBadge`
 *   (https://github.com/microsoft/fluentui/tree/master/packages/react-components/react-badge/library/src/components/PresenceBadge)、
 *   Atlassian `@atlaskit/avatar` 具名匯出 `Presence`(https://unpkg.com/@atlaskit/avatar/dist/types/index.d.ts)。
 */
import * as React from 'react'
import { cn } from '@/lib/utils'
import { useRowSize } from '@/design-system/patterns/element-anatomy/item-anatomy'
import { ICON_SIZE, type RowSize } from '@/design-system/tokens/uiSize/icon-size'
import { PresenceDotShape, presenceDotSizeInIconCell, type PresenceStatus } from './avatar-presence'

export interface PresenceDotProps extends Omit<React.HTMLAttributes<HTMLSpanElement>, 'children'> {
  /** 在線狀態(五種;形狀與顏色見 avatar.spec.md「Status 形狀(五態)」)。旁邊要有同一個狀態的字 */
  status: PresenceStatus
  /**
   * 所在那一列的尺寸:圖示格 = `ICON_SIZE[size]`(sm / md 16、lg 20),點 = 圖示格 − 2(14 / 18)。
   * 不傳 = 跟所在的列(DropdownMenu / SelectMenu 等選單容器已給),不在選單容器裡 = md;單獨用 `MenuItem` 時照它的 `size` 傳。
   */
  size?: RowSize
}

/**
 * 字前面那一格的在線狀態點。選單列:`<DropdownMenuItem startContent={<PresenceDot status="busy" />}>忙碌</DropdownMenuItem>`。
 * 頭像右下角不用它 —— 用 Avatar `status`(點的大小跟頭像走,avatar.spec.md「Status dot 尺寸與比例」)。
 */
export const PresenceDot = React.forwardRef<HTMLSpanElement, PresenceDotProps>(
  ({ status, size: sizeProp, className, style, ...props }, ref) => {
    const rowSize = useRowSize()
    const cellPx = ICON_SIZE[sizeProp ?? rowSize]
    return (
      <span
        ref={ref}
        aria-hidden
        data-presence-dot=""
        className={cn('inline-flex shrink-0 items-center justify-center', className)}
        style={{ width: cellPx, height: cellPx, ...style }}
        {...props}
      >
        <PresenceDotShape status={status} sizePx={presenceDotSizeInIconCell(cellPx)} />
      </span>
    )
  },
)
PresenceDot.displayName = 'PresenceDot'
