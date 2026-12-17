import * as React from 'react'

import { cn } from '@/lib/utils'

/**
 * WidthContainer — 內容區裡「有最大寬的內容」那一層:最大寬 + 水平置中 + 左右至少 loose
 *
 * ── 定位 ──
 * 頁面主區、右側面板 body、寬側板這類內容區裡,要最大寬的那一整塊內容(不分種類:表單、設定頁、文件文章、總覽卡片清單)包這一層。
 * 內容寬 = min(maxWidth, 所在區塊寬 − 2 × `--layout-space-loose`):區塊寬於「maxWidth + 2 × loose」時內容停在 maxWidth、
 * 在區塊裡水平置中;窄了跟著縮,兩側固定 loose。不包 = 現況(填滿),DS 不給預設值、不給檔位。
 * 規格與狀態疊加表:`width-container.spec.md`(BL-586,user 2026-12-16 定案甲 + A + 一)。
 *
 * ── 實作基礎 ──
 * 自建(native `<div>`):這是一條版面規則,沒有既有 primitive 可包;形狀照 DS 唯一先例 Dialog「最大寬、四邊至少 48、窄了往內縮」
 * (`../Dialog/dialog.spec.md`「寬度檔位」),外部對照與出處只住 spec「世界級對照」。
 * 這一層就是內容的左右內距那一層(layoutSpace.spec.md 規則 1 的 B「父層管」):放進去的那一層不再寫 px-loose,
 * 否則窄的時候兩側變 2 × loose(同一段距離只由一層給)。
 *
 * ── 消費的 SSOT ──
 * - components: []
 * - patterns: []
 * - tokens: [--layout-space-loose]
 * - spec refs: [width-container.spec.md, ../../tokens/layoutSpace/layoutSpace.spec.md(規則 1), ../Dialog/dialog.spec.md(寬度檔位),
 *              ../AppShell/app-shell.spec.md(Main slot / Aside body), ../Field/field-group.spec.md, ../../../ds-canonical/references/props-naming.md(尺寸參數)]
 */

export interface WidthContainerProps extends React.HTMLAttributes<HTMLDivElement> {
  /**
   * 內容的最大寬(px,不含兩側 loose)。區塊寬於「maxWidth + 2 × loose」時內容停在這個寬、水平置中;
   * 窄了跟著縮,兩側固定 `--layout-space-loose`。必填:不需要最大寬就不要包這一層(= 填滿,現況)。
   */
  maxWidth: number
}

const WidthContainer = React.forwardRef<HTMLDivElement, WidthContainerProps>(
  ({ maxWidth, className, style, ...props }, ref) => (
    <div
      ref={ref}
      // 量測閘的入口(scripts/gates/browser/header-content-sides-invariant.mjs「版心」段):找得到每一個實例、讀得到使用端給的最大寬
      data-width-container=""
      data-max-width={maxWidth}
      className={cn('mx-auto w-full px-[var(--layout-space-loose)]', className)}
      // border-box:框寬上限 = 內容最大寬 + 兩側 loose → 內容寬 = min(maxWidth, 區塊寬 − 2 × loose)
      style={{ maxWidth: `calc(${maxWidth}px + 2 * var(--layout-space-loose))`, ...style }}
      {...props}
    />
  ),
)
WidthContainer.displayName = 'WidthContainer'

// Story auto-compile metadata
export const widthContainerMeta = {
  component: 'WidthContainer',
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

export { WidthContainer }
