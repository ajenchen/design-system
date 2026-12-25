/**
 * Icon Size SSOT — token 層宣告
 *
 * Owner:本檔 `ICON_SIZE`(`patterns/element-anatomy/item-anatomy.tsx` 照舊 export 同一個 binding,row primitive 的 import 路徑不變)
 * Spec:`packages/design-system/src/tokens/uiSize/uiSize.spec.md` 「Icon 尺寸 Tier」段
 *
 * ── 為什麼宣告住 token 層 ──
 * Row primitive(MenuItem / TreeView / Sidebar / DropdownMenu / SelectionItem / Item-anatomy 等)與
 * form control(Button / Input / Combobox / DatePicker / Tabs / Select / SegmentedControl 等)消費同一個 tier。
 * Form control 不該 cross-domain import patterns/element-anatomy(components→patterns 反向 dependency);
 * `tokens/uiSize/` 作 token home 是 cross-domain SSOT 的慣例(token 是 DS 內最底層,所有 layer 都可 consume 不違反 dependency direction)。
 * 所以本檔**不 import patterns / components**(`RowSize` 型別也宣告在這裡,item-anatomy re-export):0.1.0-beta.161 前宣告住 item-anatomy、
 * 本檔 re-export,頂層 `DISCLOSURE_INDICATOR_STROKE_PX` 一讀 `ICON_SIZE`,只 import Button 的下游打包就連帶打進整個 item-anatomy
 * (Avatar → HoverCard → Radix HoverCard…;排程 size-limit 的 Button 項因此超標)。
 *
 * ── Tier ──
 * `field-height-xs / sm / md` → icon **16px**
 * `field-height-lg`           → icon **20px**
 *
 * 詳 uiSize.spec.md「Icon 尺寸 Tier」段(段名指法免行號漂移;stroke 下限 12px / Tag-Field 配對 / etc.)
 *
 * ── Consumer 用法 ──
 * ```tsx
 * import { ICON_SIZE } from '@/design-system/tokens/uiSize/icon-size'
 *
 * // sm/md → 16, lg → 20
 * <LucideIcon size={ICON_SIZE[size]} />
 *
 * // form control xs(field-height-xs 24)用 ICON_SIZE.sm(同 16,per uiSize.spec.md「Icon 尺寸 Tier」段)
 * <LucideIcon size={size === 'xs' ? ICON_SIZE.sm : ICON_SIZE[size]} />
 * ```
 *
 * ── 防漂移 ──
 * 1. uiSize.spec.md「Icon 尺寸 Tier」段 codify 16/16/16/20 tier(text-based canonical)
 * 2. 本 const 程式化 SSOT(type-safe Record<RowSize, number>)
 * 3. DS 自己的檔案寫 18 或 21–31(含省略 `size` = lucide 預設 24)→ `scripts/lint-ds-internal-imports.mjs` 的 `icon-off-scale` 紅,奇數 → 同檔 `icon-odd-size` 紅;10 / 12 / 14 與 32 以上不擋,要自己核對。產品不受這兩條管
 *
 * ── Carve-out(不適用本 SSOT)──
 * - `rating.spec.md` Rating 可以點的星 20/24/24(identity scale;出處 Ant 20 / MUI 24 在該 spec「為什麼不完全對齊 icon tier」;唯讀精簡版「★ 數值」的星走本 tier)
 * - `avatar.spec.md` Avatar 內 icon `round_even(size × 0.6)`(Material/Apple HIG)
 * - `empty.tsx` Empty 用 Avatar 48 wrap → icon 28(Avatar formula derived)
 * - `file-viewer.tsx` thumb 64 → icon 20(thumbnail file-type indicator,hardcode 無公式)
 * - `circular-progress.tsx` `strokeWidth = max(2, size/10)`(stroke ring 厚度公式,非 icon)
 * - `steps.tsx` INDICATOR_ICON_SIZE `{sm:0, md:16, lg:20}`(部分對齊 tier,sm 因圓圈 8px 太小)
 * - `slider.tsx` thumb 固定不隨 size 變(視覺 single tier)
 * - `checkbox.tsx` + `switch.tsx` check `{sm:12, md:12, lg:16}`(form-control internal,stroke 下限)
 *
 * 品牌標誌(標題列與入口鈕 24)見 uiSize.spec.md「Icon 尺寸 Tier」的例外表。詳 uiSize.spec.md「跨 regime pointer index」段。
 */
/** Row primitive 的 size 變體,對齊 `--field-height-*` token family(`patterns/element-anatomy/item-anatomy.tsx` re-export 同一個型別) */
export type RowSize = 'sm' | 'md' | 'lg'

/**
 * Icon 尺寸(px)per row size。
 *
 * - sm / md: 16px(標準 row icon)
 * - lg: 20px(對齊 text-body-lg 的視覺重量)
 *
 * **用法**:透過 Lucide icon 的 `size` prop 直接傳入,不要用 CSS `[&>svg]:size-*`
 * selector——當 icon 被包在 `<ItemPrefix>` 的 `h-[1lh]` wrapper 內時,
 * `>` 直接子選擇器會失效,Lucide icon 會 fallback 到預設 24px。
 */
export const ICON_SIZE: Record<RowSize, number> = {
  sm: 16,
  md: 16,
  lg: 20,
}

/**
 * Pill 家族(Button / Chip / TabsTrigger)後綴與 SplitButton 箭頭鈕的**下拉箭頭**盒大小(px):xs / sm / md 10、lg 12;
 * 線粗 `DISCLOSURE_INDICATOR_STROKE_PX`(用 Lucide `absoluteStrokeWidth`,盒縮小線不變細)、顏色跟字同色(不另上色)。
 * 規則與出處住 `components/Button/button.spec.md`「下拉箭頭的尺寸」(user 2026-11-28 核准 C,待辦 BL-043;0.1.0-beta.154 起)。
 * 是 uiSize.spec.md「Icon 尺寸 Tier」的 carve-out:箭頭是附屬指示,比主圖示小一級(主圖示 16 / 20 照舊)。
 */
export const DISCLOSURE_INDICATOR_SIZE = { xs: 10, sm: 10, md: 10, lg: 12 } as const satisfies Record<'xs' | 'sm' | 'md' | 'lg', number>

/**
 * 主圖示的線粗(Lucide 24 格座標)= `styles/base.css` 的 `.lucide[stroke-width='2'] { stroke-width: 1.75 }`(DS 全域預設;兩處同值,由 `scripts/tools/token-twin-invariant.mjs` 比對,只改一邊 CI 紅)。
 * 主圖示等比縮放:實畫像素 = 1.75 / 24 × 圖示框(16 → 1.17px、20 → 1.46px)。
 */
const MAIN_ICON_STROKE_WIDTH = 1.75

/**
 * 下拉箭頭的線粗(實際像素)= 同尺寸旁邊主圖示的實畫線粗 = 1.75 / 24 × 主圖示框:xs / sm / md 主圖示 16 → 1.17、lg 主圖示 20 → 1.46。
 * 箭頭盒縮到 10 / 12,線不跟著變細(Lucide `absoluteStrokeWidth`),所以每個尺寸箭頭都跟旁邊主圖示同粗
 * (user 2026-12-06「箭頭跟旁邊主圖示同粗就沒問題」,定案乙,BL-270;0.1.0-beta.161 起。之前 4/3、5/3 是拿 Lucide 原廠 2 算的,漏了 base.css 調細成 1.75,箭頭比主圖示略粗)。
 */
export const DISCLOSURE_INDICATOR_STROKE_PX = {
  xs: (MAIN_ICON_STROKE_WIDTH / 24) * ICON_SIZE.sm,
  sm: (MAIN_ICON_STROKE_WIDTH / 24) * ICON_SIZE.sm,
  md: (MAIN_ICON_STROKE_WIDTH / 24) * ICON_SIZE.md,
  lg: (MAIN_ICON_STROKE_WIDTH / 24) * ICON_SIZE.lg,
} as const satisfies Record<'xs' | 'sm' | 'md' | 'lg', number>
