/**
 * categorical-color-maps.mjs — 把 tokens/categorical-color.ts 實際算出來的色表交給檢查。
 *
 * 色表有兩種寫法:樣式名逐字列(Tailwind 要掃得到),CSS 變數值由 `perHue` 照色相清單產生。
 * 只讀字面會漏掉後者,所以執行原始碼、拿匯出的值。那支檔沒有 import;有了 → 丟錯(儀器失效,不當成通過)。
 */
import ts from 'typescript'

/** 原始碼 → 匯出的物件(`{ CATEGORICAL_HUES, CAT_SUBTLE, … }`) */
export function loadCategoricalMaps(source) {
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } })
  const exports = {}
  new Function('exports', 'require', outputText)(exports, (id) => { throw new Error(`categorical-color.ts 引入了 ${id},本工具只會讀沒有 import 的色表`) })
  return exports
}
