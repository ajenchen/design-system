/**
 * 只轉出口的檔(每個元件的 `index.js`、整包的 `index.js`):打包工具先 `import { X } from "…"`、再 `export { X }`,每個名字寫兩次。
 * 併成一行 `export { X } from "…"`:來源的先後、對外的名字都不變,使用端打包出來的程式也一樣。
 * 只動「每個引進來的名字都轉出去、沒有別的程式」的檔;有一條不合就整支照舊。
 */
export function reexportOnce(code, parse) {
  const imports = []
  const outside = new Map() // 檔內的名字 → 對外的名字(可以不只一個)
  const cuts = []
  const text = (node) => code.slice(node.start, node.end)
  for (const node of parse(code).body) {
    if (node.type === 'ImportDeclaration' && !node.attributes?.length) imports.push(node)
    else if (node.type === 'ExportNamedDeclaration' && !node.source && !node.declaration) {
      for (const { local, exported } of node.specifiers) outside.set(text(local), [...(outside.get(text(local)) ?? []), text(exported)])
      cuts.push([node.start, code[node.end] === '\n' ? node.end + 1 : node.end, ''])
    } else return code
  }
  for (const node of imports) {
    const names = []
    for (const item of node.specifiers) {
      const out = outside.get(item.local.name)
      if (!out || item.type === 'ImportNamespaceSpecifier') return code
      outside.delete(item.local.name)
      const from = item.type === 'ImportDefaultSpecifier' ? 'default' : text(item.imported)
      names.push(...out.map((to) => (to === from ? to : `${from} as ${to}`)))
    }
    if (names.length) cuts.push([node.start, node.end, `export { ${names.join(', ')} } from ${text(node.source)};`])
  }
  if (outside.size) return code
  let result = code
  for (const [start, end, next] of cuts.sort((a, b) => b[0] - a[0])) result = result.slice(0, start) + next + result.slice(end)
  return result
}

/** 這些檔的對照表本來就是空的(沒有自己的程式),不用跟著改 */
export function reexportOncePlugin() {
  return {
    name: 'qijenchen-reexport-once',
    apply: 'build',
    generateBundle(_options, bundle) {
      for (const output of Object.values(bundle)) {
        if (output.type === 'chunk') output.code = reexportOnce(output.code, (code) => this.parse(code))
      }
    },
  }
}
