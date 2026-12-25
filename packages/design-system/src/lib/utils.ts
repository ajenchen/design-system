import { clsx, type ClassValue } from 'clsx'
import { extendTailwindMerge, validators } from 'tailwind-merge'
import { dsDevWarn } from './dev-warnings'

/**
 * 擴充 tailwind-merge,讓它認識設計系統的自訂 typography 與 text-color utilities。
 *
 * 預設 tailwind-merge 看到 `text-{xxx}` 自訂 class 會用 heuristic 猜它是 font-size
 * 還是 color——猜錯就會把不該放在同一組的 class 誤判為衝突,然後 strip 掉其中一個。
 *
 * 實際發生過的 bug:`text-body`(font-size 14px)和 `text-fg-secondary`(color)
 * 被同時放進 font-size group,tailwind-merge 把 `text-body` 吃掉,導致元件
 * inherit 父層 16px,description 永遠跟 label 同字級。
 *
 * 修法:**font-size group 和 text-color group 都明確列舉**,不留猜測空間。
 */
// 泛型參數 = 本檔新增(非 tailwind-merge 內建)的 class group id;內建的(font-size / text-color / opacity / bg-image)只是擴充成員
const twMerge = extendTailwindMerge<'animation-fill-mode' | 'line-slot'>({
  extend: {
    classGroups: {
      'font-size': [
        'text-h1', 'text-h2', 'text-h3', 'text-h4', 'text-h5', 'text-h6',
        'text-body-lg', 'text-body', 'text-caption', 'text-footnote',
      ],
      // 自訂 text-color utilities(對應 semantic.css 的 `@theme inline --color-*` bridge)。
      //
      // 任何新增的 text-{semantic-name} color utility 都必須在這裡登記,否則
      // tailwind-merge 會誤判成 font-size 與 typography 衝突(歷史 bug:
      // text-body + text-fg-secondary 被 strip)。
      //
      // 完整家族對齊 semantic.css: 5 狀態色(primary/error/success/warning/info)
      // × 3 互動階(base/hover/active)+ text(on-subtle-bg)+ subtle(含 primary)
      // + notification(紅 badge)+ neutral foreground 四階。
      'text-color': [
        // Neutral foreground 家族
        'text-foreground',
        'text-fg-secondary',
        'text-fg-muted',
        'text-fg-disabled',
        'text-inverse-fg',
        'text-on-emphasis',       // 白字於白字對比不低於綠色的飽和色底(Avatar / Tag solid / Steps filled indicator)
        'text-on-emphasis-dark',  // 深字於白字對比低於綠色的亮色底(目前 yellow/amber/lime solid;原 warning-foreground)

        // Status 基色(base)
        'text-primary',
        'text-error',
        'text-success',
        'text-warning',
        'text-info',
        'text-notification',

        // Status 互動階(hover / active)
        'text-primary-hover',
        'text-primary-active',
        'text-error-hover',
        'text-error-active',
        'text-success-hover',
        'text-success-active',
        'text-warning-hover',
        'text-warning-active',
        'text-info-hover',
        'text-info-active',

        // on-subtle-bg 版本(深色文字配淺色底)
        'text-primary-text',
        'text-error-text',
        'text-success-text',
        'text-warning-text',
        'text-info-text',

        // Subtle 文字(少用,保持完整家族一致)
        'text-primary-subtle',
        'text-error-subtle',
        'text-success-subtle',
        'text-warning-subtle',
        'text-info-subtle',
      ],
      // Custom opacity utility(對應 tokens/opacity/opacity.css `@utility opacity-disabled`)。
      // 不註冊 group → tailwind-merge 用 default opacity-N heuristic,可能誤判 class 衝突。
      'opacity': ['opacity-disabled'],
      // 「底」的滑過 / 按住疊層(對應 tokens/color/semantic.css `@utility bg-interaction-hover / -active`;
      // color.spec.md「Hover 換色配對總則」,待辦總帳 B8)。它們寫的是 background-image,不是底色 ——
      // 不註冊的話 tailwind-merge 把 `bg-*` 一律猜成 bg-color,`cn('bg-surface', 'bg-interaction-hover')`
      // 會把 bg-surface 刪掉,底色整個消失(2026-09-25 以 tailwind-merge 3.5 實測)。登記在 bg-image 才對得上它真正寫的屬性。
      'bg-image': ['bg-interaction-hover', 'bg-interaction-active', 'bg-interaction-selected', 'bg-interaction-selected-hover', 'bg-interaction-selected-active'],
      // tw-animate-css 的 `fill-mode-*`(animation-fill-mode)。不登記的話 tailwind-merge 把它當成 SVG 的 `fill-{color}`,
      // 同一個變體下遇到 `fill-current` / 「fill-primary」 會被當成衝突刪掉(2026-10-07 實測:`fill-mode-forwards fill-current` → `fill-current`)。
      // 開合動畫的收尾靠它(tokens/motion/closed-end-state.ts),被刪 = 收起後的樣子又只剩 JS 補丁撐。
      'animation-fill-mode': ['fill-mode-none', 'fill-mode-forwards', 'fill-mode-backwards', 'fill-mode-both'],
      // 「第一行中線」的兩份底層寫法(styles/base.css `@utility line-slot` / `line-bleed-*`,element-anatomy.spec.md「第一行中線」)。
      // line-bleed 寫的是 margin-block → 登記進 my:後寫的 `my-*` 蓋掉它、它也蓋掉先寫的 `my-*`(不登記時兩個都留,
      // 0.1.0-beta.168 試做實測 `cn('my-2', '「line-bleed-[…]」')`)。`/[錨線]` 修飾:tailwind-merge 認不得就去掉修飾再比,一樣落在 my。
      'my': [{ 'line-bleed': [validators.isArbitraryValue] }],
      // line-slot 一次寫 display + align-items + height 三個屬性:自己一組,後寫的它蓋掉先寫的那三組(下方 conflictingClassGroups)。
      // 反過來先寫它、後寫 `h-*` / `items-*` / `hidden` 時兩個都留 —— 單一屬性的 class 在 CSS 裡排在它後面,照樣蓋過它那一個屬性。
      'line-slot': ['line-slot', { 'line-slot': [validators.isArbitraryValue] }],
    },
    conflictingClassGroups: {
      'line-slot': ['display', 'align-items', 'h'],
    },
  },
})

/**
 * cn() — Tailwind class 合併工具
 *
 * 用法：
 *   cn("px-4 py-2", isActive && "bg-primary", className)
 *
 * 原理：clsx 處理條件式 class，twMerge 解決 Tailwind class 衝突
 * 例如 cn("px-4", "px-2") → "px-2"（後者優先）
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// ── line-clamp 安全對照(2026-07-18 決策4)────────────────────────────────────
// 動態 `line-clamp-${n}` / `line-clamp-[${n}]` = Tailwind 掃不到具體值 → silent 失效(失敗記憶索引:
//   「Tailwind v4 動態 class」陷阱)。此 map 全靜態字串 → Tailwind 可掃。canonical 上限 1-6(spec maxLines/
//   descriptionClamp ≤6);超界值 dev-warn + clamp 回 6(不 crash、不靜默失效)。null/0/undefined → 不 clamp。
const LINE_CLAMP: Record<number, string> = {
  1: 'line-clamp-1', 2: 'line-clamp-2', 3: 'line-clamp-3',
  4: 'line-clamp-4', 5: 'line-clamp-5', 6: 'line-clamp-6',
}
export function lineClampClass(n: number | undefined | null): string | undefined {
  if (n == null || n <= 0) return undefined
  const rounded = Math.round(n)
  if (rounded !== n || n > 6) {
    if (process.env.NODE_ENV !== 'production') {
      dsDevWarn('line-clamp/out-of-range', `[DS] line-clamp 值 ${n} 超出 canonical 範圍 1-6(或非整數)→ clamp 回 6。請傳 1-6 整數。`)
    }
  }
  // 限行數一定同時帶斷字:沒有空白的長字(網址、檔名、編號)不斷的話會撐出格子、被切掉半個字,也沒有「…」。
  // 用 break-words 不用 wrap-anywhere:它不改內容的最小寬度,欄寬與選單寬照舊;放得下的字不受影響。
  return `${LINE_CLAMP[Math.min(6, Math.max(1, rounded))]} break-words`
}
/** 列的 `labelMaxLines` / `descMaxLines`(MenuItem、SelectionItem):'none'、0 與超過 6 都不截(兩個 prop 的說明)。 */
export function maxLinesClass(maxLines: number | 'none'): string | undefined {
  return maxLines === 'none' || maxLines > 6 ? undefined : lineClampClass(maxLines)
}
