// 元件 componentMeta(tsx 的 `export const <name>Meta = { … } as const`)的唯一讀法(2026-12-19,BL-710 從 compile-stories.mjs 抽出)。
// 呼叫端:scripts/gates/static/compile-stories.mjs(spec frontmatter ↔ componentMeta 一致)、
//        scripts/tools/ui-geometry-contract.mjs(UI 幾何對照表的尺寸檔由 componentMeta.sizes 產生)。
// 求值在 vm 空沙箱(沒有 process / require),只給同檔「單行、本身就是純字面值」的頂層常數。

import vm from 'node:vm'

// componentMeta 可能引用同檔的字面常數(Tag:`sizes.sm.height: TAG_HEIGHT_PX.sm`)。空 context 求值會丟 ReferenceError,
// 元件就被當成「略過」—— 那是量具讀不懂,不是元件沒遷移(BL-279 搬進 PR CI 前實測:Tag 因此被略過)。
// 只收單行、本身就是純字面值的頂層常數:每個各自在空 context 求值,求得出來才放進 context;仍不給 process / require,沙箱邊界不變。
export function literalConstants(tsxContent) {
  const context = {}
  for (const match of tsxContent.matchAll(/^(?:export )?const ([A-Z][A-Z0-9_]*) = (.+?)(?: as const)?$/gm)) {
    try { context[match[1]] = vm.runInNewContext(`(${match[2]})`, {}, { timeout: 50 }) } catch { /* 不是純字面值:不放 */ }
  }
  return context
}

/**
 * 讀 tsx 文字裡的 componentMeta。
 * @param {string} tsxContent
 * @param {{ exportName?: string }} [options]  exportName 不給 = 第一個 `export const <任意>Meta = { … } as const`
 * @returns {{ found: false } | { found: true, meta?: object, error?: string }}
 */
export function readComponentMeta(tsxContent, { exportName = null } = {}) {
  const name = exportName ? exportName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') : '\\w+Meta'
  const match = tsxContent.match(new RegExp(`export const ${name} = (\\{[\\s\\S]*?\\n\\}) as const`))
  if (!match) return { found: false }
  // 裡層的 `as const`(Tag 的 sizes)是型別標註、不是 JS,求值前拿掉;漏了這一步,那支元件會被當成讀不懂(compile-stories 的遷移欠債那一項會紅)
  const literal = match[1].replace(/([}\]])\s+as const\b/g, '$1')
  try {
    return { found: true, meta: vm.runInNewContext(`(${literal})`, literalConstants(tsxContent), { timeout: 500 }) }
  } catch (e) {
    return { found: true, error: e.message }
  }
}
