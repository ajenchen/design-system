import { clsx, type ClassValue } from 'clsx'
import { createTailwindMerge, getDefaultConfig, type Config } from 'tailwind-merge'
import { dsDevWarn } from './dev-warnings'

// `[…]` 任意值。判的字串跟 tailwind-merge 的 `validators.isArbitraryValue` 一樣(它前面那一段 `標籤:` 是選填的);
// 不取用它的 `validators`:那是一整包判斷函式,取一個就全部進每個元件的包,壓縮後多約 200 位元組。
const isArbitraryValue = (value: string) => /^\[.+\]$/.test(value)

/**
 * 擴充 tailwind-merge,讓它認識設計系統的自訂 utility。
 *
 * tailwind-merge 看到認不得的 `text-{xxx}` 一律當成文字色。**不是顏色的才要登記** —— 沒登記就會跟真的顏色算同一組,後寫的把先寫的刪掉。
 *
 * 實際發生過的 bug:`text-body`(font-size 14px)沒登記、被當成顏色,`cn('text-body', 'text-fg-secondary')` 把它刪掉,
 * 元件繼承父層 16px,description 永遠跟 label 同字級。所以字級全部列在 font-size;
 * 文字色(`text-fg-secondary` / `text-error` …)不列,預設就對,新增顏色也不用動這裡(檢查:scripts/tests/test-line-anchor-utilities.mjs (7))。
 */
// 直接加在 `getDefaultConfig()` 回的那一份上(每次呼叫都是新的物件)。不用 `extendTailwindMerge`:它做同一件事,
// 但另外帶進一套合併設定的程式(覆寫、主題、修飾……)到每個元件的包。
const twMerge = createTailwindMerge((): Config<string, string> => {
  const config: Config<string, string> = getDefaultConfig()
  const { classGroups, conflictingClassGroups } = config
  const add = (group: string, ...classes: Config<string, string>['classGroups'][string][number][]) => {
    classGroups[group] = [...(classGroups[group] ?? []), ...classes]
  }
  add('font-size', { text: ['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'body-lg', 'body', 'caption', 'footnote'] })
  // Custom opacity utility(對應 tokens/opacity/opacity.css `@utility opacity-disabled`)。
  // 不註冊 group → tailwind-merge 用 default opacity-N heuristic,可能誤判 class 衝突。
  add('opacity', 'opacity-disabled')
  // 「底」的滑過 / 按住疊層(對應 tokens/color/semantic.css `@utility 「bg-interaction-hover」 / -active`;
  // color.spec.md「Hover 換色配對總則」,待辦總帳 B8)。它們寫的是 background-image,不是底色 ——
  // 不註冊的話 tailwind-merge 把 `bg-*` 一律猜成 bg-color,`cn('bg-surface', '「bg-interaction-hover」')`
  // 會把 bg-surface 刪掉,底色整個消失(2026-09-25 以 tailwind-merge 3.5 實測)。登記在 bg-image 才對得上它真正寫的屬性。
  add('bg-image', { 'bg-interaction': ['hover', 'active', 'selected', 'selected-hover', 'selected-active'] })
  // tw-animate-css 的 `fill-mode-*`(animation-fill-mode)。不登記的話 tailwind-merge 把它當成 SVG 的 `fill-{color}`,
  // 同一個變體下遇到 `fill-current` / 「fill-primary」 會被當成衝突刪掉(2026-10-07 實測:`「fill-mode-forwards」 fill-current` → `fill-current`)。
  // 開合動畫的收尾靠它(tokens/motion/closed-end-state.ts),被刪 = 收起後的樣子又只剩 JS 補丁撐。
  add('animation-fill-mode', { 'fill-mode': ['none', 'forwards', 'backwards', 'both'] })
  // 「第一行中線」的兩份底層寫法(styles/base.css `@utility line-slot` / `line-bleed-*`,element-anatomy.spec.md「第一行中線」)。
  // line-bleed 寫的是 margin-block → 登記進 my:後寫的 `my-*` 蓋掉它、它也蓋掉先寫的 `my-*`(不登記時兩個都留,
  // 0.1.0-beta.168 試做實測 `cn('my-2', '「line-bleed-[…]」')`)。`/[錨線]` 修飾:tailwind-merge 認不得就去掉修飾再比,一樣落在 my。
  add('my', { 'line-bleed': [isArbitraryValue] })
  // line-slot 一次寫 display + align-items + height 三個屬性:自己一組,後寫的它蓋掉先寫的那三組(下一行 conflictingClassGroups)。
  // 反過來先寫它、後寫 `h-*` / `items-*` / `hidden` 時兩個都留 —— 單一屬性的 class 在 CSS 裡排在它後面,照樣蓋過它那一個屬性。
  add('line-slot', 'line-slot', { 'line-slot': [isArbitraryValue] })
  conflictingClassGroups['line-slot'] = ['display', 'align-items', 'h']
  return config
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
  const whole = Math.round(n)
  if (whole !== n || n > 6) {
    if (process.env.NODE_ENV !== 'production') {
      dsDevWarn('line-clamp/out-of-range', `[DS] line-clamp 值 ${n} 超出 canonical 範圍 1-6(或非整數)→ clamp 回 6。請傳 1-6 整數。`)
    }
  }
  // 限行數一定同時帶斷字:沒有空白的長字(網址、檔名、編號)不斷的話會撐出格子、被切掉半個字,也沒有「…」。
  // 用 break-words 不用 wrap-anywhere:它不改內容的最小寬度,欄寬與選單寬照舊;放得下的字不受影響。
  return `${LINE_CLAMP[Math.min(6, Math.max(1, whole))]} break-words`
}
