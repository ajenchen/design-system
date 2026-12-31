import path from 'node:path'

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

/**
 * 轉出口的那一行把來源的名字全部列了一遍:名單來源自己已經寫過,改成 `export * from "…"`。
 * 只動名單跟來源對外的名字一個不少、一個不多、都沒改名的那一行(`namesOf` 給來源對外的名字,不知道就給 undefined);
 * `export *` 不帶預設匯出,來源有 `default` 的照舊。行數與先後都不變。
 */
export function reexportAll(code, parse, namesOf) {
  let result = code
  for (const node of parse(code).body.toReversed()) {
    if (node.type !== 'ExportNamedDeclaration' || !node.source || node.attributes?.length) continue
    const names = namesOf(node.source.value)
    const same = names?.length === node.specifiers.length && !names.includes('default')
      && node.specifiers.every(({ local, exported }) => local.name === exported.name && names.includes(local.name))
    if (same) result = `${result.slice(0, node.start)}export * from ${code.slice(node.source.start, node.source.end)};${result.slice(node.end)}`
  }
  return result
}

/** 一支檔自己列出來的對外名字。打包工具給的 `chunk.exports` 會多出檔裡沒有的名字(從別支轉手的),所以讀程式。 */
export function listedNames(code, parse) {
  const body = parse(code).body
  if (body.some(({ type, declaration }) => type === 'ExportAllDeclaration' || (type === 'ExportNamedDeclaration' && declaration))) return undefined // 只看清單列不完
  return body.flatMap((node) => (node.type === 'ExportNamedDeclaration' ? node.specifiers.map(({ exported }) => exported.name ?? exported.value) : node.type === 'ExportDefaultDeclaration' ? ['default'] : []))
}

/** 只轉出口的檔沒有自己的程式,對照表是空的(一個來源都沒有):檔尾指過去的那一行與那個檔都不出 */
export function dropEmptyMap(chunk, bundle) {
  if (!chunk.map || chunk.map.sources.length) return
  chunk.code = chunk.code.replace(/\/\/# sourceMappingURL=\S+\n?$/, '')
  delete bundle[chunk.sourcemapFileName]
}

export function reexportOncePlugin() {
  return {
    name: 'qijenchen-reexport-once',
    apply: 'build',
    generateBundle(_options, bundle) {
      const parse = (code) => this.parse(code)
      const chunks = Object.values(bundle).filter(({ type }) => type === 'chunk')
      for (const chunk of chunks) chunk.code = reexportOnce(chunk.code, parse)
      const source = new Map(chunks.map(({ fileName, code }) => [fileName, code]))
      const names = new Map()
      const namesOf = (file) => {
        if (!names.has(file)) names.set(file, source.has(file) ? listedNames(source.get(file), parse) : undefined)
        return names.get(file)
      }
      for (const chunk of chunks) chunk.code = reexportAll(chunk.code, parse, (from) => namesOf(path.posix.join(path.posix.dirname(chunk.fileName), from)))
      for (const chunk of chunks) dropEmptyMap(chunk, bundle)
    },
  }
}
