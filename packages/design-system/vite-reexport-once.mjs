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

/**
 * 使用端進不去的檔(`package.json` 的 `exports` 沒開),對外名單裡「發布的檔沒有一支來拿」的名字拿掉;`reached` = 有人拿的名字。
 * 專為轉手而引進的那個名字也一起不引:同一個來源還有別行 → 這行清空,沒有 → 留 `import "…"`,載入的先後不變。
 * 每一行都留在原來的行號上(對照表照樣對得上);名單在檔尾,少幾行不影響前面。
 */
export function dropUnreachedExports(code, parse, reached) {
  const body = parse(code).body
  const text = (node) => code.slice(node.start, node.end)
  const list = body.findLast((node) => node.type === 'ExportNamedDeclaration' && !node.source && !node.declaration)
  const kept = list?.specifiers.filter(({ exported }) => reached.has(exported.name ?? exported.value))
  if (!list || kept.length === list.specifiers.length) return code
  const cuts = [[list.start, list.end, kept.length ? `export {\n${kept.map((item) => `  ${text(item)}`).join(',\n')}\n};` : 'export {};']]
  const gone = new Set(list.specifiers.filter((item) => !kept.includes(item)).map(({ local }) => local.name))
  for (const { local } of kept) gone.delete(local.name)
  const imports = body.filter((node) => node.type === 'ImportDeclaration' && node.specifiers.length)
  // 引進一次、名單一次以外還出現過(連字串、檔名裡的也算)就當作檔內還在用,寧可多留
  const usedElsewhere = (name) => (code.match(new RegExp(`(?<![\\w$])${name.replaceAll('$', '\\$')}(?![\\w$])`, 'g')) ?? []).length > 2
  for (const node of imports) {
    const stay = node.specifiers.filter(({ local }) => !gone.has(local.name) || usedElsewhere(local.name))
    if (stay.length === node.specifiers.length || node.specifiers.some(({ type }) => type !== 'ImportSpecifier')) continue
    const twin = imports.some((other) => other !== node && other.source.value === node.source.value)
    cuts.push([node.start, node.end, stay.length ? `import { ${stay.map(text).join(', ')} } from ${text(node.source)};` : twin ? '' : `import ${text(node.source)};`])
  }
  let result = code
  for (const [start, end, next] of cuts.sort((a, b) => b[0] - a[0])) result = result.slice(0, start) + next + result.slice(end)
  return result
}

/** 一支檔從別支拿了哪些名字:`[[來源, 名字], …]`;整支拿(`import * as`、`export *`)的名字記成 `*` */
export function takenNames(code, parse) {
  return parse(code).body.filter(({ source }) => source).flatMap(({ type, source, specifiers }) => (type === 'ExportAllDeclaration'
    ? [[source.value, '*']]
    : specifiers.map((item) => [source.value, item.type === 'ImportNamespaceSpecifier' ? '*' : item.type === 'ImportDefaultSpecifier' ? 'default' : ((id) => id.name ?? id.value)(item.imported ?? item.local)])))
}

/** `package.json` 的 `exports` 開給使用端的檔(相對於 dist):`./dist/hooks/*.js` 這種照 `*` 比對 */
export function publicFileTest(exportsMap) {
  const targets = Object.values(exportsMap).map((entry) => entry.import ?? entry).filter((target) => typeof target === 'string' && target.startsWith('./dist/'))
  const patterns = targets.map((target) => new RegExp(`^${target.slice('./dist/'.length).split('*').map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.+')}$`))
  return (fileName) => patterns.some((pattern) => pattern.test(fileName))
}

/** 只轉出口的檔沒有自己的程式,對照表是空的(一個來源都沒有):檔尾指過去的那一行與那個檔都不出 */
export function dropEmptyMap(chunk, bundle) {
  if (!chunk.map || chunk.map.sources.length) return
  chunk.code = chunk.code.replace(/\/\/# sourceMappingURL=\S+\n?$/, '')
  delete bundle[chunk.sourcemapFileName]
}

/** `isPublic`:使用端(或照路徑直接讀的工具)進得去的檔,那幾支的對外名單一個不動。沒給就全部不動 */
export function reexportOncePlugin({ isPublic = () => true } = {}) {
  return {
    name: 'qijenchen-reexport-once',
    apply: 'build',
    generateBundle(_options, bundle) {
      const parse = (code) => this.parse(code)
      const chunks = Object.values(bundle).filter(({ type }) => type === 'chunk')
      for (const chunk of chunks) chunk.code = reexportOnce(chunk.code, parse)
      const at = (chunk, from) => path.posix.join(path.posix.dirname(chunk.fileName), from)
      // 拿掉一支的轉手,可能讓它的來源也沒人拿,所以做到不再變。`import()` 進來的整支都算有人拿
      const lazy = new Set(chunks.flatMap(({ dynamicImports }) => dynamicImports ?? []))
      for (let changed = true; changed;) {
        changed = false
        const reached = new Map(chunks.map(({ fileName }) => [fileName, new Set()]))
        for (const chunk of chunks) for (const [from, name] of takenNames(chunk.code, parse)) reached.get(at(chunk, from))?.add(name)
        for (const chunk of chunks) {
          if (isPublic(chunk.fileName) || lazy.has(chunk.fileName) || reached.get(chunk.fileName).has('*')) continue
          const next = dropUnreachedExports(chunk.code, parse, reached.get(chunk.fileName))
          if (next !== chunk.code) { chunk.code = next; changed = true }
        }
      }
      const source = new Map(chunks.map(({ fileName, code }) => [fileName, code]))
      const names = new Map()
      const namesOf = (file) => {
        if (!names.has(file)) names.set(file, source.has(file) ? listedNames(source.get(file), parse) : undefined)
        return names.get(file)
      }
      for (const chunk of chunks) chunk.code = reexportAll(chunk.code, parse, (from) => namesOf(at(chunk, from)))
      for (const chunk of chunks) dropEmptyMap(chunk, bundle)
    },
  }
}
