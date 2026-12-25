/**
 * 內部檔(`@internal`,元件的出口不帶它)。這個標記刻意不寫在行首:`checkboxVariants` 經 `checkbox.tsx` 照舊公開,寫在行首會連它一起收掉。
 * 勾選框的長相(框 + 勾 / 半選橫槓 + 類別色),唯一一份(2026-12-22,BL-791)。
 *
 * 兩個消費者:
 *   - `checkbox.tsx` 真的勾選框:Radix 管狀態與鍵盤,長相用這裡的 class 與圖示;
 *   - `CheckboxIndicatorBox` 選單列裡的狀態指示(`Menu/menu-item.tsx`):整列才是控件,這一格只是畫面(aria-hidden + inert)。
 *     看得見的節點跟 Radix 停在同一個狀態時一樣(同一組 class、`data-state`、停用);少的是 Radix 給表單用的隱形 `<input>`、`value` 與自動編的 `id`,也不帶 Radix 的狀態、表單橋接與本元件的 Field 接線 ——
 *     修前每一列掛一整顆 Checkbox:Combobox 打包多帶勾選框與開關兩個元件,而且選單開在 `<Field>` 裡時每一顆都沿用 Field 的 id(重複 id)。
 */
// @story-baseline: packages/design-system/src/components/Checkbox/checkbox.stories.tsx#States
// ── 消費的 SSOT ──
// - 色與圓角:語意 token(primary / border / surface);類別色 tokens/categorical-color.ts
// - 圖示:lucide Check / Minus;整塊不可互動:lib/inert.ts
// - 設計規則:./checkbox.spec.md
import { Check, Minus } from "lucide-react"
import { cva } from "class-variance-authority"

import { cn } from "@/lib/utils"
import { CAT_INTERACT, CAT_SOLID_TOKENS, type CategoricalHue } from "@/design-system/tokens/categorical-color"
import { INERT_SPREAD } from "@/design-system/lib/inert"

type CheckboxSize = 'sm' | 'md' | 'lg'

// ── Variants ────────────────────────────────────────────────────────────────
// 三種尺寸（sm/md=16px, lg=20px），對齊 icon 系統與 SelectionItem。

export const checkboxVariants = cva(
  [
    'grid place-content-center shrink-0 rounded-md',
    'border border-border bg-surface',
    // @hover-transition-allow: 這條過渡的主人是 checked ↔ unchecked 的狀態切換,
    //   不是 hover;而且它是控件大小的點目標,不是指標掃過去的列面。hover 一律瞬間的規則見 tokens/motion/motion.spec.md。
    'transition-colors duration-150',
    'hover:border-border-hover',
    'data-[state=checked]:bg-primary data-[state=checked]:text-on-emphasis data-[state=checked]:border-primary',
    'data-[state=checked]:hover:bg-primary-hover data-[state=checked]:hover:border-primary-hover',
    'data-[state=indeterminate]:bg-primary data-[state=indeterminate]:text-on-emphasis data-[state=indeterminate]:border-primary',
    'data-[state=indeterminate]:hover:bg-primary-hover data-[state=indeterminate]:hover:border-primary-hover',
    'disabled:cursor-not-allowed disabled:bg-disabled disabled:border-transparent disabled:hover:border-transparent',
    'disabled:data-[state=checked]:bg-disabled disabled:data-[state=checked]:text-fg-disabled disabled:data-[state=checked]:border-transparent',
    'disabled:data-[state=indeterminate]:bg-disabled disabled:data-[state=indeterminate]:text-fg-disabled disabled:data-[state=indeterminate]:border-transparent',
    // readOnly：鎖定互動但維持 checked/unchecked 視覺
    'data-[readonly=true]:pointer-events-none data-[readonly=true]:cursor-default',
    // readOnly × hover:每個勾選狀態釘在**自己的**靜止值,不升 hover 階(checkbox.spec.md「狀態」表 readonly 列)。
    // pointer-events-none 擋不住:指標停在 SelectionItem 的 <label for> 上時,HTML 讓被標記的控件一起進入 :hover。
    // 原本只有一條 「data-[readonly=true]:hover:border-border」:bg 沒釘、已勾選的框與它同特異度且排在後面 → 滑過 label
    // 仍轉 primary-hover;而且 border-border 是「未勾選」的靜止值,就算贏了也會把已勾選的框變灰。
    // 寫法同本檔 disabled 守衛(`disabled:hover:border-transparent`)與 switch.tsx 的 `disabled:data-[state=…]:hover:`。
    // `enabled:`:readOnly 與 disabled 同時成立時靜止外觀本來就是 disabled,hover 交給 disabled 自己的規則,這裡不搶。
    'data-[readonly=true]:enabled:data-[state=unchecked]:hover:border-border',
    'data-[readonly=true]:enabled:data-[state=checked]:hover:bg-primary data-[readonly=true]:enabled:data-[state=checked]:hover:border-primary',
    'data-[readonly=true]:enabled:data-[state=indeterminate]:hover:bg-primary data-[readonly=true]:enabled:data-[state=indeterminate]:hover:border-primary',
  ],
  {
    variants: {
      size: {
        sm: 'h-4 w-4',
        md: 'h-4 w-4',
        lg: 'h-5 w-5',
      },
    },
    defaultVariants: {
      size: 'md',
    },
  }
)

// ── 類別色(`color`,2026-12-01,BL-127;checkbox.spec.md「類別色」)───────────────────────────────────
// 勾選框同時是顏色圖例時(行事曆的來源清單:勾 = 顯示這個來源的事件),整顆染成那個類別色:框線、勾選後的底、滑過都換成色相,
// 勾號 / 半選橫槓的顏色 = 類別色實心底的前景那一條(categorical-color.ts「實心底字色原則」的白 / 深分桶,`CAT_SOLID_TOKENS[color].text`,
// 與 Tag 實心款同一張表;不另立勾號專用的表 —— user 2026-12-01)、滑過 = 該色相的 semantic hover(CAT_INTERACT,深色模式方向已算好)。
// user 2026-12-01(BL-127 source,逐字):「這題應該是選甲，但還是要確保元件可以設計得ssot且符合我們一致的設計語言且不違背世界級的設計」(甲 = 勾選框染成來源色)。
// 世界級:MUI X Event Calendar 來源樹的勾選框不分狀態都染成來源色 `color: 'var(--event-main)'`
// (https://github.com/mui/mui-x/blob/c491e013ab52c2341e723fb3ec97f31810ef09cb/packages/x-scheduler/src/event-calendar/resources-tree/ResourcesTree.tsx)。
// 做法:色值放在元素上的三個變數(值全取自 categorical-color.ts,不新增色),class 只寫一份(不為 12 色相各寫一套 class);
// 停用照舊全滅(disabled 那幾條的選擇器比這裡多一層,蓋得過;M24 state > emphasis);readonly × hover 釘在自己的靜止值(同未染色版)。
const COLORED_CHECKBOX_CLASS = [
  'border-[color:var(--checkbox-accent)] hover:border-[color:var(--checkbox-accent-hover)]',
  'data-[state=checked]:bg-[var(--checkbox-accent)] data-[state=checked]:border-[color:var(--checkbox-accent)] data-[state=checked]:text-[var(--checkbox-accent-fg)]',
  'data-[state=checked]:hover:bg-[var(--checkbox-accent-hover)] data-[state=checked]:hover:border-[color:var(--checkbox-accent-hover)]',
  'data-[state=indeterminate]:bg-[var(--checkbox-accent)] data-[state=indeterminate]:border-[color:var(--checkbox-accent)] data-[state=indeterminate]:text-[var(--checkbox-accent-fg)]',
  'data-[state=indeterminate]:hover:bg-[var(--checkbox-accent-hover)] data-[state=indeterminate]:hover:border-[color:var(--checkbox-accent-hover)]',
  'data-[readonly=true]:enabled:data-[state=unchecked]:hover:border-[color:var(--checkbox-accent)]',
  'data-[readonly=true]:enabled:data-[state=checked]:hover:bg-[var(--checkbox-accent)] data-[readonly=true]:enabled:data-[state=checked]:hover:border-[color:var(--checkbox-accent)]',
  'data-[readonly=true]:enabled:data-[state=indeterminate]:hover:bg-[var(--checkbox-accent)] data-[readonly=true]:enabled:data-[state=indeterminate]:hover:border-[color:var(--checkbox-accent)]',
].join(' ')

/**
 * 某色相的三個變數(值全取自 categorical-color.ts):實心底 step-6 與它上面的前景(勾號 / 半選橫槓)= `CAT_SOLID_TOKENS`、semantic hover。
 * 勾號色不在這裡自己判(scripts/gates/static/categorical-color-invariants.mjs I4「勾號接線」格守這一行)。
 */
export function coloredCheckboxVars(color: CategoricalHue): React.CSSProperties {
  return {
    '--checkbox-accent': CAT_SOLID_TOKENS[color].bg,
    '--checkbox-accent-fg': CAT_SOLID_TOKENS[color].text,
    '--checkbox-accent-hover': CAT_INTERACT[color].hover,
  } as React.CSSProperties
}

// ── Check Icon Size ─────────────────────────────────────────────────────────
const checkIconSize: Record<string, number> = { sm: 12, md: 12, lg: 16 }

// ── Check Icon Stroke Weight ────────────────────────────────────────────────
// 16px 以下 icon 視覺不夠顯眼 → 用較粗 stroke 補償。Lucide 預設 strokeWidth=2 在
// 12px 下 render 約 1px 線寬,視覺偏細;加粗到 3.5(render ≈ 1.75px)才有足夠視覺權重。
// 16px 用 2.5(render ≈ 1.67px)讓 checked 態的 check icon 夠顯眼。
//
// 為什麼不是 3 / 2:本 session 實測 3 / 2 在 storybook 上兩個 size 的 render 線寬差僅
// 0.17px(1.5 vs 1.33),使用者肉眼看不出差異(image #64 回報)。改為 3.5 / 2.5:
//   - md 12px × 3.5 → 1.75px 線寬
//   - lg 16px × 2.5 → 1.67px 線寬
// 兩者仍接近但 md 的線寬 **絕對值** 跟 16px 預設(1.33)有更明顯差異,視覺上「小 check 更粗」。
//
// checkmark 在 <16px 下加粗補償。
// 為什麼不用 Lucide absoluteStrokeWidth:那保持「絕對 px 粗細」,我們反而要「小尺寸比例更粗」。
//
// Check 與 Minus(indeterminate)共用此規則;Switch 的 SPECS.checkStroke 採同樣值。
// 2026-05-18 簡化 per user 視覺證:sm/md 3.5 與 lg 2.5 看不出差別(image #64 + 2nd round
// 圖一 video proof)+「做完」approval:
// - 原 {3.5, 3.5, 2.5} → effective render thickness 1.75 / 1.75 / 1.67 = 跨 size 差 0.08px(視覺看不出)
// - 改 {3, 3, 2.5} 保留 sm/md 小尺寸 legibility insurance
//   + lg 仍稍粗於 Lucide default 2(保留 compensation 主旨,但不過度差異化)
// ⚠️ 2026-06-12:發現 base.css `.lucide{stroke-width:1.75}` 全域規則自 2026-04-08 起
// 無條件蓋掉本 prop(CSS class > SVG attribute)→ 本表從未真渲染過,上述 05-18 視覺
// 測試兩者實為 0.875px(證據污染)。base.css 已改 `[stroke-width='2']` 限定,本表自此
// 真實生效(pixel 驗證 1.50px)。SSOT → packages/design-system/ds-canonical/references/ui-dev-rules.md「小尺寸 icon stroke 補償」
const checkStrokeWidth: Record<string, number> = { sm: 3, md: 3, lg: 2.5 }

/** 框的 class:尺寸 + 類別色(兩個消費者同一份) */
export function checkboxBoxClass(size: CheckboxSize | null | undefined, color?: CategoricalHue): string {
  return cn(checkboxVariants({ size }), color && COLORED_CHECKBOX_CLASS)
}

export const CHECKBOX_INDICATOR_CLASS = 'group/indicator grid place-content-center text-current'

/** 勾與半選橫槓:兩個都在,顯示哪一個由外層 `group/indicator` 的 `data-state` 決定(CSS) */
export function CheckboxGlyphs({ size }: { size: CheckboxSize }) {
  const px = checkIconSize[size]
  const stroke = checkStrokeWidth[size]
  return (
    <>
      <Minus className="hidden group-data-[state=indeterminate]/indicator:block" style={{ width: px, height: px }} strokeWidth={stroke} />
      <Check className="hidden group-data-[state=checked]/indicator:block" style={{ width: px, height: px }} strokeWidth={stroke} />
    </>
  )
}

/** 選單列裡的勾選狀態指示:只有畫面,不可聚焦、不進無障礙樹(checked 由整列宣告) */
export function CheckboxIndicatorBox({ size, checked, color, disabled }: {
  size: CheckboxSize
  checked: boolean | 'indeterminate'
  color?: CategoricalHue
  disabled?: boolean
}) {
  const state = checked === 'indeterminate' ? 'indeterminate' : checked ? 'checked' : 'unchecked'
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked === 'indeterminate' ? 'mixed' : checked}
      data-state={state}
      data-disabled={disabled ? '' : undefined}
      disabled={disabled}
      tabIndex={-1}
      aria-hidden
      {...INERT_SPREAD}
      className={cn(checkboxBoxClass(size, color), 'pointer-events-none')}
      style={color ? coloredCheckboxVars(color) : undefined}
    >
      {state !== 'unchecked' && (
        <span data-state={state} data-disabled={disabled ? '' : undefined} className={CHECKBOX_INDICATOR_CLASS} style={{ pointerEvents: 'none' }}>
          <CheckboxGlyphs size={size} />
        </span>
      )}
    </button>
  )
}
