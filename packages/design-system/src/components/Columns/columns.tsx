import * as React from 'react'
import { flattenChildren } from '@/design-system/lib/flatten-children'

import { cn } from '@/lib/utils'
import { CONTENT_BLOCK_WIDTH_MIN } from '@/design-system/lib/content-block-width'
import { dsDevWarn } from '@/design-system/lib/dev-warnings'

/**
 * Columns — 左右兩塊內容並排,放不下就改上下排
 *
 * ── 定位 ──
 * 一個區塊裡左右並排的兩塊內容(例:通知規則卡片裡「Email 通知 / 站內通知」)包這一層。判斷看這一層自己的寬(放兩塊的那一區),
 * 不看整個螢幕:寬 ≥ 2 × 240 + `--layout-space-loose`(標準密度 496、寬鬆 504)並排、兩塊等寬;窄了上下排、每塊整條寬;
 * 中間的間距並排時是左右、上下排時是上下,同一個 loose。規格與七個情境:`columns.spec.md`(BL-724,user 2026-12-19 在決策頁採納)。
 *
 * ── 實作基礎 ──
 * 自建(native `<div>` + CSS Grid):`repeat(auto-fit, minmax(min(240px, 100%), 1fr))`。門檻從格子的排法自己算出來
 * (2 × 下限 + gap),不用 JS 量寬、不用視窗斷點、不寫死 496;空的欄由 auto-fit 收掉,兩塊撐滿;min(…, 100%) 讓比 240 還窄的區塊不溢出。
 * 閱讀順序 = 原始碼順序(不用 order),換排不改讀屏與 Tab 順序。外部對照與出處只住 spec「世界級對照」。
 *
 * ── 消費的 SSOT ──
 * - components: []
 * - patterns: []
 * - tokens: [--layout-space-loose]
 * - spec refs: [columns.spec.md, ../../tokens/layoutSpace/layoutSpace.spec.md(總原則:並列 → loose), ../Sidebar/sidebar.spec.md(尺寸規範:240),
 *              ../AppShell/app-shell.spec.md(版面規則 §8), ../WidthContainer/width-container.spec.md(版面規則)]
 */

// 每塊下限 = 側欄 / 右側面板沒設時的最小寬(值只住 lib/content-block-width.ts;兩個讀者一起變)
const COLUMNS_TEMPLATE = `repeat(auto-fit, minmax(min(${CONTENT_BLOCK_WIDTH_MIN}px, 100%), 1fr))`

export interface ColumnsProps extends React.HTMLAttributes<HTMLDivElement> {
  /**
   * 左右兩塊:先寫的在左,上下排時在上。只放一塊時那一塊撐滿;放三塊以上沒有定義(開發階段提醒 `columns/child-count`)。
   */
  children: React.ReactNode
}

const Columns = React.forwardRef<HTMLDivElement, ColumnsProps>(
  ({ className, style, children, ...props }, ref) => {
    const count = flattenChildren(children).length
    React.useEffect(() => {
      if (process.env.NODE_ENV === 'production') return
      if (count > 2) dsDevWarn('columns/child-count', `[Columns] 只排左右兩塊,這裡放了 ${count} 塊;三塊以上怎麼換排沒有定義(columns.spec.md「為什麼只收兩塊」)。`)
    }, [count])
    return (
      <div
        ref={ref}
        // 量測閘的入口(scripts/gates/browser/header-content-sides-invariant.mjs 並排段):找得到每一個實例
        data-columns=""
        className={cn('grid gap-[var(--layout-space-loose)]', className)}
        style={{ gridTemplateColumns: COLUMNS_TEMPLATE, ...style }}
        {...props}
      >
        {children}
      </div>
    )
  },
)
Columns.displayName = 'Columns'

// Story auto-compile metadata
export const columnsMeta = {
  component: 'Columns',
  family: 'self-contained', // 純版面容器,沒有 slot 結構(對齊 spec frontmatter family: self-contained)
  variants: {},
  sizes: {},
  states: ['default'], // 非互動容器,沒有 hover / focus / active / disabled(spec「為何無 ColorMatrix / SizeMatrix / StateBehavior」)
  tokens: {
    bg: [],
    fg: [],
    ring: [],
  },
} as const

export { Columns }
