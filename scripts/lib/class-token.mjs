// 一個 class 字切成變體與本體 —— 檢查共用的唯一一份(0.1.0-beta.168 以前 8 支檢查各有一份,其中 3 份不認圓括號)。
// 只有括號外的 `:` 才是分隔:`[&:hover]:bg-x`、`group-data-[state=open]/menu:bg-x`、`hover:bg-(color:--x)` 裡的冒號不切。
// 隨 npm 出貨的 scripts/lint-ds-internal-imports.mjs 自己帶一份:產品端沒有 scripts/lib,讀不到這裡。

/** `md:hover:!bg-x` → { variants: ['md', 'hover'], utility: '!bg-x' }(`!` 留著;要去掉用 utilityBase) */
export function splitVariants(token) {
  const parts = ['']
  let depth = 0
  for (const ch of token) {
    if (ch === '[' || ch === '(') depth += 1
    else if (ch === ']' || ch === ')') depth = Math.max(0, depth - 1)
    if (ch === ':' && depth === 0) parts.push('')
    else parts[parts.length - 1] += ch
  }
  return { variants: parts.slice(0, -1), utility: parts.at(-1) }
}

/** 去掉變體與前後 `!`(強制優先)的本體 */
export const utilityBase = (token) => splitVariants(token).utility.replace(/^!|!$/g, '')
