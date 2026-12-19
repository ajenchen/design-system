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
 * 例外只有 DS 自帶兩側 loose 的浮層 body(DialogBody / SheetBody / SurfaceBody,PopoverBody 等包它的也是):它們把
 * `--width-container-px` 設成 0,這一層就不再給自己的 loose —— 內容寬仍 = min(maxWidth, body 寬 − 2 × loose),窄時兩側只有 body 那一個 loose
 * (BL-630;spec「版面規則」「狀態疊加」浮層 body 那一欄)。CSS 變數照祖先繼承,中間隔了沒有左右內距的包層(TabsContent、form)也接得到。
 *
 * ── 消費的 SSOT ──
 * - components: []
 * - patterns: []
 * - tokens: [--layout-space-loose, --width-container-px(本元件的左右內距;浮層 body 設 0,同 --item-px 由容器設、列消費的寫法)]
 * - spec refs: [width-container.spec.md, ../../tokens/layoutSpace/layoutSpace.spec.md(規則 1), ../Dialog/dialog.spec.md(寬度檔位、不加文字行寬上限),
 *              ../AppShell/app-shell.spec.md(Main slot / Aside body), ../Field/field-group.spec.md, ../../../ds-canonical/references/props-naming.md(尺寸參數),
 *              ../../patterns/overlay-surface/overlay-surface.spec.md(浮層 body 左右 loose)]
 */

/** 本元件左右內距的變數:沒設 = `--layout-space-loose`;自帶兩側 loose 的浮層 body 設 0(那一層已經給了)。 */
const SIDE = 'var(--width-container-px, var(--layout-space-loose))'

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
      className={cn('mx-auto w-full px-[var(--width-container-px,var(--layout-space-loose))]', className)}
      // border-box:框寬上限 = 內容最大寬 + 自己的兩側內距 → 內容寬 = min(maxWidth, 區塊寬 − 2 × loose)
      // (浮層 body 裡自己的內距 = 0、body 給 loose:框寬上限 = maxWidth,框在 body 內容框裡置中,算出來同一條公式)
      style={{ maxWidth: `calc(${maxWidth}px + 2 * ${SIDE})`, ...style }}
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
