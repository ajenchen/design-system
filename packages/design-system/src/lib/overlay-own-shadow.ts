/**
 * @internal — 浮層的陰影何時畫回本體(只給用 `elevation-200-apart` 的浮層;styles/base.css「浮層陰影自己一層」)。
 * 那一層是 `position: fixed` 的 `::before`,以外面的定位框為準。產品在本體寫了會讓本體變成定位基準的樣式(模糊、變形、
 * contain),它就改以本體為準、被本體的 overflow 裁掉;產品用 `style` 寫了 `boxShadow`,那一層也不知道。這時陰影照一般寫法畫在本體上。
 * 不帶條件、不帶 `!` 的陰影 class(`shadow-none`)由 tailwind-merge 直接取代,不必經過這裡(lib/utils.ts 的 shadow 那一組)。
 */

import type { CSSProperties } from 'react'

const REBASING_CLASS = /(?:^|[\s:!])-?(?:backdrop-|blur|brightness-|contrast-|saturate|grayscale|sepia|invert|hue-rotate|drop-shadow|filter|transform|translate-|scale-|rotate-|skew-|perspective-|will-change-|contain-|\[(?:contain|filter|backdrop-filter|transform|translate|scale|rotate|perspective|will-change|box-shadow):)/
const REBASING_STYLE = ['boxShadow', 'filter', 'backdropFilter', 'transform', 'translate', 'scale', 'rotate', 'perspective', 'willChange', 'contain'] as const
// 帶條件的(`hover:shadow-none`、`data-[…]:shadow-…`)與帶 `!` 的陰影 class,tailwind-merge 當成另一組、不會取代那一層
const UNMERGED_SHADOW_CLASS = /[:!]shadow(?:-|\s|$)|(?:^|\s)shadow\S*!/

/** @internal — 產品不直接用;浮層元件自己套 */
export function withOwnShadow(classes: string, className?: string, style?: CSSProperties): string {
  const rebased = REBASING_CLASS.test(className ?? '') || UNMERGED_SHADOW_CLASS.test(className ?? '') || REBASING_STYLE.some((key) => style?.[key] !== undefined)
  return rebased ? classes.replace('elevation-200-apart', 'shadow-[var(--elevation-200)]') : classes
}
