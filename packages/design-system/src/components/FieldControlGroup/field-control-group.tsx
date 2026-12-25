// ── 消費的 SSOT ──
// - patterns/element-anatomy/element-anatomy.spec.md(Field 家族邊界)
// - components/Field/field-wrapper.tsx(field-height token via h-field-{sm,md,lg})
// - components/Field/field-context.ts(useFieldContext / size cascade)
// - tokens/uiSize/uiSize.spec.md(--field-height-{sm,md,lg})
// - 世界級對照:Ant Space.Compact compact-item.ts(verified github.com/ant-design/ant-design/blob/master/components/style/compact-item.ts)
//   Bootstrap input-group.scss(verified github.com/twbs/bootstrap/blob/v5.3.3/scss/forms/_input-group.scss)
//
import * as React from 'react'
import { cn } from '@/lib/utils'
import type { SizingMode } from '@/design-system/components/Field/field-types'

/**
 * FieldControlGroup — 多個 Field controls 視覺接合成一個 input frame
 *
 * **Naming rationale**(2026-05-04):
 * - Taxonomic 一致:FieldGroup(多 Field 堆疊)/ FieldControlGroup(多 control 接合)— scope 區分
 * - 命名 idiom 一致:與 ButtonGroup 共享 <X>Group 命名(X = field control);但**機制不同** — ButtonGroup 是 gap 分離群組(flex gap-2),本元件才是 「border-collapse」 接合(負 margin 重疊 border)
 * - 不撞 RadioGroup/CheckboxGroup(那是 1-question 多 options semantic group)
 *
 * **Behavior canonical**(出處見 field-control-group.spec.md):
 * - 子 controls 保留自身 border + radius;不 strip
 * - 鄰接子用負 margin 重疊 border(用 z-index 確保 focus 在最上層,見下方 z-index 那一條)
 * - first child 只留左 radii / last child 只留右 radii / middle 全 0 radii
 * - z-index:default 2 / hover 3 / focus-within|自己的浮層開著(data-field-open)4(比滑過高一層,2026-11-13 起;
 *   規則與來源住 field-control-group.spec.md「States」)/ disabled 0
 * - Container `display: inline-flex`(預設)/ `width="fill"` → `display: flex; width: 100%`
 *   (2026-11-15 前叫 `block`;「尺寸:甲」起全 DS 的撐滿只叫 `width="fill"`,`block` 已移除)
 *
 * **Size**(FCG 不擁有 size API；不傳遞 size 給 children,無 Context Provider / 無 cloneElement;見 spec「Size」段):
 * - children 尺寸完全由 child 自己決定;FCG 只負責 「border-collapse」 接合(border / radius / z-index)
 * - Mode A:整個 FieldControlGroup 包進 Field 當 control slot,children 各自讀外層 `<Field>` 的 context size(是 Field 的 context,不是 FCG 的)
 * - Mode B:standalone 用,逐一給每個 child 設 `size`
 *
 * **Width 配置**(W-A):
 * - 子 controls 自管寬度:固定寬用欄位自己的 `width={數字}`(2026-11-15「尺寸:甲」;不要再寫 `className="「!w-[…]」"` 硬蓋)、
 *   吃剩下的空間用 `flex-1`
 * - FieldControlGroup 不另開 Cell wrapper(避免 indirection)
 *
 * **使用範例**:
 * ```tsx
 * // Filter row: 2 fixed select + 1 flex value
 * <FieldControlGroup>
 *   <Select width={140} options={fields} />
 *   <Select width={120} options={ops} />
 *   <Input className="flex-1" placeholder="輸入值..." />
 * </FieldControlGroup>
 *
 * // Phone: country code + number
 * <Field>
 *   <FieldLabel>電話</FieldLabel>
 *   <FieldControlGroup>
 *     <Select width={80} options={codes} />
 *     <Input className="flex-1" />
 *   </FieldControlGroup>
 * </Field>
 *
 * // Search + button
 * <FieldControlGroup>
 *   <Input className="flex-1" />
 *   <Button variant="primary">搜尋</Button>
 * </FieldControlGroup>
 * ```
 */

export interface FieldControlGroupProps extends React.HTMLAttributes<HTMLDivElement> {
  /**
   * 寬度模式:`'hug'`(預設)跟內容(`inline-flex`)/ `'fill'` 撐滿 parent(`flex w-full`)。
   * 全 DS 的「撐滿 / 跟內容」只用 `width`(`ds-canonical/references/props-naming.md`「尺寸參數」;user 2026-11-11「尺寸:甲」)。
   */
  width?: SizingMode
}

const FieldControlGroup = React.forwardRef<HTMLDivElement, FieldControlGroupProps>(
  ({ width = 'hug', className, children, ...props }, ref) => {
    return (
      <div
        ref={ref}
        // ── 接合機制:
        //   [&>*]:relative — 子套 relative 才能 z-index 生效
        //   [&>*]:z-[2] — default z 2
        //   [&>*+*]:-ml-[var(--field-border-width)] — 後一格往左疊一個欄位框寬,兩條框疊成一條
        //   滑過 → z 3。聚焦 / 自己的浮層開著 → z 4,比滑過高一層:
        //   只把聚焦那一格抬到最高(連結與規則住 field-control-group.spec.md「States」)
        //   first/middle/last radii:只有外側兩端留圓角
        // ── Children 自管 width(W-A);Group 自身僅控制 border/radius/z-index 接合機制
        className={cn(
          width === 'fill' ? 'flex w-full' : 'inline-flex',
          'items-stretch',
          // z-index baseline + active layer
          '[&>*]:relative [&>*]:z-[2]',
          // 2026-09-07 刪 「[&>*:focus]:z-[3]」 —— `:focus` 是 `:focus-within` 的子集(元素自己聚焦時
          // 它必然也 focus-within),下面 focus-within 那一條已完全涵蓋,純贅字。
          // 2026-11-12 加「開著」(2026-11-13 改認 `[&>*[data-field-open]]`):成員自己的浮層開著時焦點常在浮層裡(focus-within 不成立),
          // 但它仍維持聚焦的藍框(field.spec.md「Field state machine」表)→ 一樣要浮到鄰居上面,否則藍框被疊過來的鄰居蓋掉一邊。
          // 2026-11-13 聚焦 / 開著由 3 改 4、滑過留在 3(AI 建議、user 2026-11-13 採納;規則、原話與三家對照住 field-control-group.spec.md「States」)。
          // 改前三種同在 3,同層時 DOM 順序較後的在上 → 某一格聚焦 / 開著時滑過它右邊那格,兩格共用的那條線變成右邊那格滑過的灰。
          '[&>*:hover]:z-[3] [&>*:focus-within]:z-[4] [&>*[data-field-open]]:z-[4]',
          // 同一格「聚焦(或開著)又被滑過」:上一行三條的權重相同,誰贏看樣式表裡誰排後面,而 Tailwind 把任意變體照選擇器字母序排
          // (聚焦那條 → 滑過那條 → 開著那條;2026-11-13 拿 repo 裝的 tailwindcss 4.2.2 編這幾個 class 實看)—— 只寫上一行的話,
          // 聚焦又被滑過的那一格會被滑過那條蓋回 3。下面兩條多帶一個條件、權重較高,不看排序。
          '[&>*:focus-within:hover]:z-[4] [&>*[data-field-open]:hover]:z-[4]',
          // 停用 = 0,滑過也不抬;認誰、為什麼 → field-control-group.spec.md「停用的那一格」。只看成員自己,不往成員裡面找。
          // 多帶自己的 `[data-field-control-group]`:權重才高過上面滑過 / 聚焦那幾條,不看樣式表排序。
          '[&[data-field-control-group]>:is([data-field-mode=disabled],:disabled,[data-disabled-focusable]:not(:focus))]:z-0',
          // 驗證錯誤的成員,那一圈畫在紅框裡面:鄰居緊貼著,四周沒有空間(focus-canonical.md「問題二」;什麼時候畫 → field.spec.md「Error × focus 疊加 canonical」)
          '[&>[aria-invalid=true]:focus-visible:not([data-pointer-focus]):not(:read-write)]:focus-ring-inset-in-border [&>[aria-invalid=true][data-field-open][data-field-keyboard-open]]:focus-ring-inset-in-border',
          // border overlap(重疊一個欄位框寬,讀 --field-border-width;2026-11-25 前寫死 -ml-px,值不變)
          '[&>*+*]:-ml-[var(--field-border-width)]',
          // 共用的那條線只畫一次(field-control-group.spec.md「共用的那條線只畫一次」):線由疊在上面的那一格畫(層級 = 上面那幾條 z-index),
          // 被蓋住的那一格把自己那 1px 整欄裁掉(`seam-yield-*`,styles/base.css;框與底一起,底色、框色、大小都不碰)。只有深色會裁:淺色的底不透明,上面那格本來就蓋得住。兩邊都要有看得見的框才裁 —— `framed-control` 記號不夠:唯讀欄位、主要按鈕(text-on-emphasis)、按下的切換鈕
          // 有記號但框是透明的(停用時例外:下面 K12 那條補上框);aria-disabled 的按鈕整顆變淡,線會跟著淡掉。停用的在最底層:被滑過也不算抬高,旁邊沒停用的那格在它上面。
          // 左邊那格讓右欄(右邊疊在上面;左邊被滑過 / 聚焦 / 開著、或右邊停用時換左邊在上面,除非右邊正聚焦 / 開著)
          '[&>.framed-control:not([data-field-mode=readonly],:is(.text-on-emphasis,button:is([aria-disabled=true],[aria-pressed=true],[data-state=on])):not(:disabled,[data-disabled-focusable])):has(+.framed-control:not([data-field-mode=readonly],:is(.text-on-emphasis,button:is([aria-disabled=true],[aria-pressed=true],[data-state=on])):not(:disabled,[data-disabled-focusable]))):not(:is(:hover,:focus-within,[data-field-open],:has(+:is([data-field-mode=disabled],:disabled,[data-disabled-focusable]))):not([data-field-mode=disabled],:disabled,[data-disabled-focusable]:not(:focus)):not(:has(+:is(:focus-within,[data-field-open]))))]:seam-yield-right',
          // 右邊那格讓左欄(左邊疊在上面)
          '[&>.framed-control:not([data-field-mode=readonly],:is(.text-on-emphasis,button:is([aria-disabled=true],[aria-pressed=true],[data-state=on])):not(:disabled,[data-disabled-focusable])):is(:hover,:focus-within,[data-field-open],:has(+:is([data-field-mode=disabled],:disabled,[data-disabled-focusable]))):not([data-field-mode=disabled],:disabled,[data-disabled-focusable]:not(:focus))+.framed-control:not([data-field-mode=readonly],:is(.text-on-emphasis,button:is([aria-disabled=true],[aria-pressed=true],[data-state=on])):not(:disabled,[data-disabled-focusable])):not(:is(:focus-within,[data-field-open]))]:seam-yield-left',
          // border radius — 中間 0,首/尾保留外側 radii
          '[&>*:not(:first-child):not(:last-child)]:rounded-none',
          '[&>*:first-child:not(:last-child)]:rounded-r-none',
          '[&>*:last-child:not(:first-child)]:rounded-l-none',
          // 停用格的框(K12);為什麼補、兩個主題的顏色為什麼不同 → field-control-group.spec.md「停用的那一格」。灰底照全域 `bg-disabled`,不動。
          // 認 `framed-control` 記號 = 平常就沒有框的文字鈕不補;多帶自己的屬性 = 權重高過 Button 自己「停用又被滑過 / 按住」的框色
          '[&[data-field-control-group]>:is([data-field-mode=disabled],button.framed-control:is(:disabled,[data-disabled-focusable]))]:border-[var(--border-on-disabled)]',
          // 停用的次要、三級按鈕留著平常的底(Button 自己停用時底是透明的,深色的框少疊那一層就比旁邊暗)→ 同一段。按下的切換鈕停用時照 Button 自己的底
          '[&[data-field-control-group]>button.framed-control:is(:disabled,[data-disabled-focusable]):not(.text-on-emphasis,[aria-pressed=true],[data-state=on])]:bg-surface',
          className,
        )}
        data-field-control-group=""
        {...props}
      >
        {children}
      </div>
    )
  },
)
FieldControlGroup.displayName = 'FieldControlGroup'

// Story auto-compile metadata — Phase 4 migration(2026-05-10 #12 task complete)
// Per scripts/gates/static/compile-stories.mjs --check。FieldControlGroup is self-contained
// structural wrapper(「border-collapse」 pattern for Field controls)。
// **No own sizes** — 不暴露 size prop(不傳遞給 children,無 Context Provider /
// 無 cloneElement;children 尺寸自管,見上方 docblock「Size」段),
// so sizes:{} matches spec frontmatter (no sizes declared)。
export const fieldControlGroupMeta = {
  component: 'FieldControlGroup',
  family: 'self-contained',
  variants: {},
  sizes: {},  // self-contained wrapper;children 尺寸自管
  states: ['default', 'children-hover', 'children-focus', 'children-open', 'children-disabled'],
  tokens: {
    bg: ['var(--surface)'],  // disabled secondary / tertiary button cell keeps its resting bg
    fg: [],
    border: ['var(--border-on-disabled)'],  // K12 disabled cell border
  },
  defaultVariant: undefined,
  defaultSize: undefined,
} as const

export { FieldControlGroup }
