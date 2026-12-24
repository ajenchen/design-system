import * as React from 'react'

import { cn } from '@/lib/utils'
import { CONTENT_BLOCK_WIDTH_MIN } from '@/design-system/lib/content-block-width'

/**
 * Columns — 幾塊內容等寬並排,放不下就換到下一列
 *
 * ── 定位 ──
 * 一個區塊裡並排的幾塊內容(例:通知規則卡片裡「Email 通知 / 站內通知」)包這一層。判斷看這一層自己的寬(放這幾塊的那一區),
 * 不看整個螢幕:放得下幾欄就排幾欄、每欄等寬且至少 240,放不下的換到下一列;兩塊時 ≥ 2 × 240 + 左右間距(標準密度 496、寬鬆 504)並排。
 * 左右、上下的間距分開設,預設都是 `--layout-space-loose`。規格與情境表:`columns.spec.md`(BL-724 兩塊;幾塊都可以與兩個間距 user 2026-12-24 核准)。
 *
 * ── 實作基礎 ──
 * 自建(native `<div>` + CSS Grid):`repeat(auto-fit, minmax(min(240px, 100%), 1fr))`。排幾欄由格子自己算
 * (n × 下限 + (n − 1) × 左右間距 ≤ 寬),不用 JS 量寬、不用視窗斷點、不寫死 496;空的欄由 auto-fit 收掉,幾塊撐滿;min(…, 100%) 讓比 240 還窄的區塊不溢出。
 * 閱讀順序 = 原始碼順序(不用 order),換列不改讀屏與 Tab 順序。外部對照與出處只住 spec「世界級對照」。
 *
 * ── 消費的 SSOT ──
 * - components: []
 * - patterns: []
 * - tokens: [--layout-space-loose, --layout-space-tight]
 * - spec refs: [columns.spec.md, ../../tokens/layoutSpace/layoutSpace.spec.md(總原則:並列 → loose), ../Sidebar/sidebar.spec.md(尺寸規範:240),
 *              ../AppShell/app-shell.spec.md(版面規則 §8), ../WidthContainer/width-container.spec.md(版面規則)]
 */

// 每塊下限 = 側欄 / 右側面板沒設時的最小寬(值只住 lib/content-block-width.ts;兩個讀者一起變)
const COLUMNS_TEMPLATE = `repeat(auto-fit, minmax(min(${CONTENT_BLOCK_WIDTH_MIN}px, 100%), 1fr))`

// 有名字的三種間距 = layoutSpace 規則 3 的三級;`loose-2x` 由 loose 推出(「組 ↔ 組」),不是另一個 token
const NAMED_GAPS: Record<string, string> = {
  tight: 'var(--layout-space-tight)',
  loose: 'var(--layout-space-loose)',
  'loose-2x': 'calc(var(--layout-space-loose) * 2)',
}

// `string & {}`:也收任何 CSS 長度,同時讓編輯器列得出三個有名字的值
type ColumnsGap = 'tight' | 'loose' | 'loose-2x' | number | (string & {})

const gapToCss = (gap: ColumnsGap | undefined) => (typeof gap === 'string' ? NAMED_GAPS[gap] ?? gap : gap)

export interface ColumnsProps extends React.HTMLAttributes<HTMLDivElement> {
  /** 並排的幾塊內容:依序從左到右,放不下的換到下一列。只放一塊時那一塊撐滿。 */
  children: React.ReactNode
  /**
   * 左右兩欄之間的距離,也決定多寬才並排(放得下幾欄 = 幾個 240 加上中間的間距)。
   * 先用 `tight` / `loose` / `loose-2x`,跟著密度變;有理由才填數字(px)或 CSS 長度,那兩種不跟密度變。
   * @default 'loose'
   */
  columnGap?: ColumnsGap
  /**
   * 換列之後,上下兩列之間的距離。收的值同 `columnGap`,兩個方向各設各的。
   * @default 'loose'
   */
  rowGap?: ColumnsGap
}

const Columns = React.forwardRef<HTMLDivElement, ColumnsProps>(
  ({ className, style, columnGap, rowGap, children, ...props }, ref) => (
    <div
      ref={ref}
      // 量測閘的入口(scripts/gates/browser/header-content-sides-invariant.mjs 並排段):找得到每一個實例,有設間距的那一個方向帶設的值
      data-columns=""
      data-column-gap={columnGap}
      data-row-gap={rowGap}
      className={cn('grid gap-[var(--layout-space-loose)]', className)}
      style={{ gridTemplateColumns: COLUMNS_TEMPLATE, columnGap: gapToCss(columnGap), rowGap: gapToCss(rowGap), ...style }}
      {...props}
    >
      {children}
    </div>
  ),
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
