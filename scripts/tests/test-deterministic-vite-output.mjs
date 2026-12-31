#!/usr/bin/env node
// @implements packages/design-system/src/components/Field/field.spec.md#如何宣告 block primitive(程式化機制) 「包起來寫、不另外寫一行指派:那一行打包工具當成有副作用,用不到的元件也會整支留在產品的包裡(`lib/named-component.ts`)。偏好尺寸 `fieldPreferredSize` 同一種寫法。」
import assert from 'node:assert/strict'
import { globSync, readFileSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import postcss from 'postcss'
import { build, parseAst } from 'vite'
import {
  deterministicViteOutputPlugin,
  normalizeViteEmptyCssPlaceholders,
  orderedModuleGraphPlugin,
} from '../../packages/design-system/vite-deterministic-output.mjs'
import { devDisplayNamesPlugin, displayNamesReadAtRuntime, guardOnce } from '../../packages/design-system/vite-dev-display-names.mjs'
import { dropInnerPureMarks, stripComments, stripCssComments } from '../../packages/design-system/vite-strip-comments.mjs'
import { dropUnreachedExports, listedNames, publicFileTest, reexportAll, reexportOnce, reexportOncePlugin, takenNames } from '../../packages/design-system/vite-reexport-once.mjs'

test('empty CSS placeholders are independent of checkout-path length', () => {
  const short = 'export const value = 1\n/* empty css     */\n'
  const long = 'export const value = 1\n/* empty css                                        */\n'
  const expected = 'export const value = 1\n/* empty css */\n'
  assert.equal(normalizeViteEmptyCssPlaceholders(short), expected)
  assert.equal(normalizeViteEmptyCssPlaceholders(long), expected)
  assert.equal(normalizeViteEmptyCssPlaceholders('const text = "/* empty css   */"\n'), 'const text = "/* empty css   */"\n')
})

test('the post-order bundle hook changes only chunk code and preserves line topology', () => {
  const map = { mappings: 'AAAA;AACA' }
  const chunk = { type: 'chunk', code: '/* empty css                    */\nexport {}\n', map }
  const asset = { type: 'asset', source: '/* empty css                    */\n' }
  const plugin = deterministicViteOutputPlugin()
  assert.equal(plugin.generateBundle.order, 'post')
  plugin.generateBundle.handler({}, { chunk, asset })
  assert.equal(chunk.code, '/* empty css */\nexport {}\n')
  assert.equal(chunk.map, map)
  assert.equal(asset.source, '/* empty css                    */\n')
})

test('the built DateGrid chunk contains only the canonical placeholder', () => {
  const output = readFileSync('packages/design-system/dist/components/DateGrid/date-grid.js', 'utf8')
  assert.match(output, /^\/\* empty css \*\/$/m)
  assert.doesNotMatch(output, /^\/\* empty css[\t ]{2,}\*\/$/m)
})

// 小相依圖:entry → left、right;left → leftChild,right → rightChild。`slow` 那一個最後才載完 / 轉換完。
const GRAPH = {
  entry: "import { l } from 'left'\nimport { r } from 'right'\nexport const out = [l, r]\n",
  left: "import { c } from 'leftChild'\nimport { unused } from 'pure'\nexport const l = c\n",
  right: "import { c } from 'rightChild'\nexport const r = c\n",
  leftChild: 'export const c = 1\n',
  rightChild: 'export const c = 2\n',
  pure: "import 'some-package'\nexport const unused = 1\n",
}
async function buildGraph({ slow, hook, plugins }) {
  const wait = (id) => (id === slow ? new Promise((resolve) => setTimeout(resolve, 60)) : null)
  let order
  const { output } = await build({
    configFile: false,
    logLevel: 'silent',
    build: { write: false, minify: false, modulePreload: false, rollupOptions: { input: { entry: 'entry' }, preserveEntrySignatures: 'strict' } },
    plugins: [...plugins, {
      name: 'virtual-graph',
      enforce: 'pre',
      resolveId: (id) => (id === 'some-package' ? { id, external: true } : { id, moduleSideEffects: id !== 'pure' }),
      load: async (id) => { if (hook === 'load') await wait(id); return GRAPH[id] },
      transform: async (_code, id) => { if (hook === 'transform') await wait(id); return null },
      buildEnd() { order = [...this.getModuleIds()].join(' ') },
    }],
  })
  return { order, code: output[0].code }
}

for (const hook of ['load', 'transform']) {
  test(`module order does not depend on which ${hook} finishes first`, async () => {
    const plugins = () => [orderedModuleGraphPlugin()]
    const [a, b] = [await buildGraph({ slow: 'left', hook, plugins: plugins() }), await buildGraph({ slow: 'right', hook, plugins: plugins() })]
    assert.equal(a.order, b.order)
    assert.equal(a.code, b.code)
    // 標了「沒有副作用」又沒用到的模組不得留下空匯入(只傳 id 給 this.load,標記就不見了)
    assert.doesNotMatch(a.code, /some-package/)
  })

  test(`control: without the plugin the ${hook} race changes the module order`, async () => {
    const [a, b] = [await buildGraph({ slow: 'left', hook, plugins: [] }), await buildGraph({ slow: 'right', hook, plugins: [] })]
    assert.notEqual(a.order, b.order)
  })
}

test('the library build uses the ordered module graph', () => {
  assert.match(readFileSync('packages/design-system/vite.config.ts', 'utf8'), /plugins: \[orderedModuleGraphPlugin\(\), /)
})

// 元件的 displayName 只在開發時給;執行時會拿來認元件的那幾個,正式版也要在。
const root = path.resolve('packages/design-system')
const sources = globSync('src/**/*.{ts,tsx}', { cwd: root }).filter((file) => !/\.stories\.tsx$/.test(file)).map((file) => readFileSync(path.join(root, file), 'utf8'))

test('找得到執行時會讀的名字;只寫不讀的檔、註解裡提到的不算', () => {
  const read = displayNamesReadAtRuntime(sources)
  for (const name of ['FieldLabel', 'FieldLabelAction', 'FieldDescription', 'FieldError', 'BreadcrumbItem', 'DropdownMenuLabel', 'DropdownMenuSeparator', 'DropdownMenuGroup']) assert.ok(read.has(name), name)
  assert.deepEqual([...displayNamesReadAtRuntime(["Button.displayName = 'Button'", "// x.displayName === 'Tag'\nconst a = 'Tag'"])], [])
  assert.deepEqual([...displayNamesReadAtRuntime(["if (type?.displayName === 'Tag') draw()\nBox.displayName = 'Box'"])], ['Tag', 'Box'])
  assert.deepEqual([...displayNamesReadAtRuntime(['if (type?.displayName === "Tag") draw()'])], ['Tag'])
})

test('只在同一行加上判斷,行數不變;執行時會讀的、`named()` 自己那一行不動', () => {
  const plugin = devDisplayNamesPlugin(root)
  plugin.buildStart()
  const run = (code) => plugin.transform(code, path.join(root, 'src/x.tsx'))?.code
  assert.equal(run("a\nButton.displayName = 'Button'\nb"), "a\nif (process.env.NODE_ENV !== 'production') Button.displayName = 'Button'\nb")
  assert.equal(run(";(Table as { displayName?: string }).displayName = 'Table'"), ";if (process.env.NODE_ENV !== 'production') (Table as { displayName?: string }).displayName = 'Table'")
  assert.equal(run("Close.displayName = Primitive.Close.displayName\nFieldLabel.displayName = 'FieldLabel'"), "if (process.env.NODE_ENV !== 'production') Close.displayName = Primitive.Close.displayName\nFieldLabel.displayName = 'FieldLabel'")
  assert.equal(run("  Inner.displayName = `Inner(${size})`"), "  if (process.env.NODE_ENV !== 'production') Inner.displayName = `Inner(${size})`")
  assert.equal(run("const Icon = named('ItemIcon', () => null)"), "const Icon = named(process.env.NODE_ENV !== 'production' ? 'ItemIcon' : undefined, () => null)")
  assert.equal(run("const Hint = named('FieldDescription', () => null)\n  component.displayName = displayName"), undefined)
  assert.equal(plugin.transform("X.displayName = 'X'", '/elsewhere/x.tsx'), null)
})

test('一個檔有好幾行同樣的判斷時只寫一次:先後與行數不變;只有一行的、函式裡的、行尾有註解的照舊', () => {
  const guard = "if (process.env.NODE_ENV !== 'production') "
  assert.equal(guardOnce(`${guard}A.displayName = 'A'\nconst b = 1\n;${guard}(B as { displayName?: string }).displayName = 'B'\n${guard}C.displayName = A.displayName\nend`),
    `\nconst b = 1\n\n${guard}{ A.displayName = 'A'; (B as { displayName?: string }).displayName = 'B'; C.displayName = A.displayName }\nend`)
  for (const code of [`${guard}A.displayName = 'A'\nb`, `${guard}A.displayName = 'A'\n  ${guard}B.displayName = 'B'`, `${guard}A.displayName = 'A' // x\n${guard}B.displayName = 'B'`]) assert.equal(guardOnce(code), code)
})

const load = async (mode, code) => {
  const [{ output }] = await build({
    configFile: false, logLevel: 'silent', mode,
    define: { 'process.env.NODE_ENV': JSON.stringify(mode) },
    build: { write: false, minify: false, lib: { entry: 'entry', formats: ['es'] }, rollupOptions: { external: [/^react/] } },
    plugins: [{ name: 'entry', enforce: 'pre', resolveId: (id) => (id.endsWith('/entry') ? 'entry' : null), load: (id) => (id === 'entry' ? code : null) }],
  })
  return output[0].code
}
test('打包好的元件庫:開發時有名字,正式版只剩執行時會讀的', async () => {
  const code = `import { Tag } from '${root}/dist/components/Tag/tag.js'\nimport { FieldLabel } from '${root}/dist/components/Field/field.js'\nexport { Tag, FieldLabel }\n`
  const [dev, prod] = [await load('development', code), await load('production', code)]
  assert.match(dev, /\bTag\.displayName = "Tag"/)
  assert.doesNotMatch(prod, /\bTag\.displayName = /)
  for (const out of [dev, prod]) assert.match(out, /\bFieldLabel\.displayName = "FieldLabel"/)
  // 執行時會讀的每一個名字,在出貨檔裡都沒有被加上判斷
  const shipped = globSync('dist/**/*.js', { cwd: root }).map((file) => readFileSync(path.join(root, file), 'utf8')).join('\n')
  const guarded = new Set([
    ...[...shipped.matchAll(/^\s*if \(process\.env\.NODE_ENV !== "production"\) (?:\{\n(?:  .*\n)+?\}|.*)/gm)].flatMap(([block]) => [...block.matchAll(/\.displayName = "(\w+)"/g)]),
    ...shipped.matchAll(/named\(process\.env\.NODE_ENV !== "production" \? "(\w+)"/g),
  ].map(([, name]) => name))
  assert.doesNotMatch(shipped, /^if \(process\.env\.NODE_ENV !== "production"\) \w+\.displayName = .*\n(?:\S.*\n)?if \(process\.env\.NODE_ENV !== "production"\) \w+\.displayName = /m)
  assert.ok(guarded.size > 100)
  assert.deepEqual([...displayNamesReadAtRuntime(sources)].filter((name) => guarded.has(name)), [])
})

// 給 Field 讀的宣告要跟元件包在一起(lib/named-component.ts `withStatics`)。另外寫一行 `X.fieldLayout = …`,只引同檔小工具的產品也會帶走整支元件
// (2026-12-27 前 DataTable 是這樣:只引一個算列高的函式就多約 121 KB)。
const declaredApart = (code) => [...stripComments(code).matchAll(/^\s*;?\(?([A-Z]\w*)[^\n]*?\.(?:fieldLayout|fieldPreferredSize)\s*=(?!=)/gm)].map(([, name]) => name)
test('給 Field 讀的宣告跟元件包在一起:沒有另外寫一行的;只引同檔的小工具,不帶走整張表格', async () => {
  assert.deepEqual(declaredApart("Row.fieldLayout = 'block'\n;(Grid as unknown as { fieldLayout: 'block' }).fieldLayout = 'block'\n;(Drop as unknown as { fieldLayout: (props: P) => 'block' }).fieldLayout = (props) =>\nEdit.fieldPreferredSize = 'sm'"), ['Row', 'Grid', 'Drop', 'Edit'])
  assert.deepEqual(declaredApart("const Row = withStatics({ fieldLayout: 'block' }, View)\n// Row.fieldLayout = 'block'\nif (type.fieldLayout === 'block') draw()"), [])
  assert.deepEqual(sources.flatMap(declaredApart), [])
  const from = `${root}/dist/components/DataTable/data-table.js`
  const [helper, table] = [await load('production', `export { dataTableStandardRowHeight } from '${from}'\n`), await load('production', `export { DataTable } from '${from}'\n`)]
  assert.match(table, /\bfunction DataTableInner\b/)
  assert.doesNotMatch(helper, /\bfunction DataTableInner\b/)
})

test('出貨的 JS 不帶註解:程式、字串、行號不變,打包工具要讀的標記留著', () => {
  const source = [
    "const a = /* @__PURE__ */ make(() => 1) // 說明",
    "const url = 'https://x.test/*' /* 區塊",
    "  第二行 */ + `// 不是註解 ${b /* 是 */}`",
    '/*! @license MIT */',
    'const C = () => <p title="//">{/* 說明 */}// 字</p>',
  ].join('\n')
  const out = stripComments(source, 'x.tsx')
  assert.equal(out.length, source.length)
  assert.deepEqual(out.split('\n').map((line) => line.trimEnd().replace(/ {2,}/g, ' ')), [
    'const a = /* @__PURE__ */ make(() => 1)',
    "const url = 'https://x.test/*'",
    ' + `// 不是註解 ${b }`',
    '/*! @license MIT */',
    'const C = () => <p title="//">{ }// 字</p>',
  ])
  // 真的出貨檔:一行註解都沒有,標記還在
  const files = globSync('dist/**/*.js', { cwd: root }).map((file) => [file, readFileSync(path.join(root, file), 'utf8')])
  assert.ok(files.length > 300)
  for (const [file, code] of files) assert.doesNotMatch(code, /^\s*\/\/(?!# sourceMappingURL)/m, file)
  assert.ok(files.some(([, code]) => code.includes('/* @__PURE__ */')))
})

test('「沒用到可以丟」的標記只留最外層:函式裡的拿掉,字串裡寫的、別的註解照舊,行數不變', () => {
  const code = [
    'const A = /* @__PURE__ */ React.forwardRef((props, ref) => {',
    '  const seen = /* @__PURE__ */ new Set(), text = "/* @__PURE__ */ new Set()";',
    '  return () => /* @__PURE__ */ new Map();',
    '});',
    'const B = Object.assign(A, {',
    '  Bar: /* @__PURE__ */ React.memo(A) /* kept */',
    '});',
    '',
  ].join('\n')
  const out = dropInnerPureMarks(code, parseAst)
  assert.equal(out, code.replace('seen = /* @__PURE__ */ new', 'seen = new').replace('=> /* @__PURE__ */ new', '=> new'))
  assert.equal(out.split('\n').length, code.split('\n').length)
  // 出貨檔:函式裡一個都不剩;最外層的 forwardRef 還帶著,沒用到的元件產品打包時才丟得掉
  for (const file of ['components/DataTable/data-table.js', 'components/Tooltip/tooltip.js']) {
    const built = readFileSync(path.join(root, 'dist', file), 'utf8')
    assert.equal(dropInnerPureMarks(built, parseAst), built, file)
    assert.match(built, /^const \w+ = .*\/\* @__PURE__ \*\/ /m, file)
  }
})

test('出貨的樣式檔不帶註解:規則一條都不變,授權聲明留著', () => {
  const source = '/* 說明 */\n.a {\n  /* 為什麼 */\n  color: red; /* 紅 */\n\n  background: url("/*x*/.png");\n}\n/*! @license MIT */\n'
  assert.equal(stripCssComments(source, 'x.css'), '.a {\n  color: red;\n  background: url("/*x*/.png");\n}\n/*! @license MIT */\n')
  const out = readFileSync(path.join(root, 'dist/index.css'), 'utf8')
  assert.doesNotMatch(out, /\/\*(?!!)/)
  // 兩支來源的樣式跟出貨檔逐條比:少一條、改一條、選擇器被切開都會紅
  const flat = (text) => text.replace(/\s+/g, ' ').trim()
  const rules = (css) => {
    const list = []
    postcss.parse(css).walk((node) => {
      if (node.type === 'rule') list.push(flat(node.selector))
      if (node.type === 'atrule') list.push(flat(`@${node.name} ${node.params}`))
      if (node.type === 'decl') list.push(flat(`${node.prop}: ${node.value}${node.important ? ' !important' : ''}`))
    })
    return list
  }
  const sources = ['packages/design-system/src/components/AgentPanel/agent-panel.css', 'node_modules/react-day-picker/src/style.css'].map((file) => readFileSync(file, 'utf8'))
  assert.deepEqual(rules(out), sources.flatMap(rules))
})

test('出貨檔併進去的第三方都附了授權:JS 一個都沒併,樣式只有 react-day-picker', () => {
  const src = path.join(root, 'src') + path.sep
  for (const file of globSync('dist/**/*.js.map', { cwd: root })) {
    const at = path.dirname(path.join(root, file))
    for (const source of JSON.parse(readFileSync(path.join(root, file), 'utf8')).sources) assert.ok(path.resolve(at, source).startsWith(src), `${file} 併進了 ${source}`)
  }
  // 樣式沒有對照圖:從原始碼 import 的樣式認,不是相對路徑、也不是自家別名 `@/` 的就是別人的
  const imported = globSync('src/**/*.{ts,tsx}', { cwd: root }).flatMap((file) => [...readFileSync(path.join(root, file), 'utf8').matchAll(/^import (?:[^'"]*from )?['"]((?!\.|@\/)[^'"]*\.css)['"]/gm)].map((m) => m[1]))
  assert.deepEqual([...new Set(imported)], ['react-day-picker/style.css'])
  const notices = readFileSync(path.join(root, 'THIRD_PARTY_NOTICES.md'), 'utf8')
  const { version } = JSON.parse(readFileSync('node_modules/react-day-picker/package.json', 'utf8'))
  assert.ok(notices.includes(readFileSync('node_modules/react-day-picker/LICENSE', 'utf8').trimEnd()), '授權全文跟裝著的那一版不同')
  assert.ok(notices.includes(`react-day-picker-${version}.tgz`), '版本跟裝著的不同')
})

// 只轉出口的檔:每個名字只寫一次。漏轉、轉錯名字、動到有程式的檔都要紅。
const once = (code) => reexportOnce(code, parseAst)
/** 一支檔對外的名字;`export *` 照來源檔算(`read` 給來源的程式),不帶預設匯出 */
const exportedNames = (code, read) => parseAst(code).body.flatMap((node) => {
  if (node.type === 'ExportNamedDeclaration') return node.specifiers.map(({ exported }) => exported.name ?? exported.value)
  return node.type === 'ExportAllDeclaration' ? exportedNames(...read(node.source.value)).filter((name) => name !== 'default') : []
}).sort()

test('只轉出口的檔併成一行:改名、預設匯出、同一個名字轉兩次、只為副作用的引入都照舊', () => {
  assert.equal(once('import { A, b as c, D } from "./x.js";\nimport "./side.js";\nimport E from "./e.js";\nexport {\n  A,\n  A as A2,\n  c,\n  D as default,\n  E\n};\n'),
    'export { A, A as A2, b as c, D as default } from "./x.js";\nimport "./side.js";\nexport { default as E } from "./e.js";\n')
})

test('來源的名字全部轉出去的那一行改成 export *;少一個、改名、有預設匯出、不知道來源有什麼的照舊', () => {
  const from = { './all.js': ['A', 'B'], './more.js': ['C', 'D'], './named.js': ['E'], './def.js': ['F', 'default'] }
  const all = (code) => reexportAll(code, parseAst, (file) => from[file])
  assert.equal(all('export { A, B } from "./all.js";\nexport { C } from "./more.js";\nexport { E as G } from "./named.js";\nexport { F, default } from "./def.js";\nexport { H } from "pkg";\nimport "./side.js";\n'),
    'export * from "./all.js";\nexport { C } from "./more.js";\nexport { E as G } from "./named.js";\nexport { F, default } from "./def.js";\nexport { H } from "pkg";\nimport "./side.js";\n')
  assert.equal(all('export { A, A as B } from "./all.js";\n'), 'export { A, A as B } from "./all.js";\n')
  // 來源的名單讀它自己的程式;它又整支轉出別支時,列不完就當作不知道
  assert.deepEqual(listedNames('const A = 1;\nexport {\n  A,\n  A as B\n};\nexport { C } from "./c.js";\n', parseAst), ['A', 'B', 'C'])
  assert.deepEqual(listedNames('export default 1;\n', parseAst), ['default'])
  assert.equal(listedNames('export { A } from "./a.js";\nexport * from "./b.js";\n', parseAst), undefined)
})

test('出貨檔:空的對照表不出,有自己程式的每一支都有對照表、檔尾也指得到', () => {
  const dist = path.join(root, 'dist')
  const files = globSync('**/*.js', { cwd: dist })
  let own = 0
  for (const file of files) {
    const code = readFileSync(path.join(dist, file), 'utf8')
    const hasOwn = parseAst(code).body.some((node) => !(/^Export(All|Named)/.test(node.type) && node.source) && node.type !== 'ImportDeclaration')
    const [, mapFile] = code.match(/^\/\/# sourceMappingURL=(\S+)$/m) ?? []
    assert.equal(Boolean(mapFile), hasOwn, `${file} ${hasOwn ? '少了對照表' : '帶著空的對照表'}`)
    if (!mapFile) continue
    own += 1
    assert.ok(JSON.parse(readFileSync(path.join(dist, path.dirname(file), mapFile), 'utf8')).sources.length > 0, file)
  }
  assert.ok(own > 300 && own < files.length)
  assert.equal(globSync('**/*.js.map', { cwd: dist }).length, own, '有對照表沒有檔案指過去')
})

test('有一條不合就整支不動:有自己的程式、檔頭指示、引進來沒轉出去、整包引入、帶屬性的引入', () => {
  for (const code of [
    'import { A } from "./x.js";\nconst b = 1;\nexport {\n  A,\n  b\n};\n',
    '"use client";\nimport { A } from "./x.js";\nexport {\n  A\n};\n',
    'import { A, B } from "./x.js";\nexport {\n  A\n};\n',
    'import * as X from "./x.js";\nexport {\n  X\n};\n',
    'export { A } from "./x.js";\nexport const b = 1;\n',
    'import j from "./a.json" with { type: "json" };\nexport {\n  j\n};\n',
  ]) assert.equal(once(code), code)
})

// 使用端把每個名字引進來、再打包一次,從接好的程式讀出每個名字的值。名字指到不存在的東西會建不起來,指錯會讀到別的值。
// 不用 node 去跑產物:測試不准執行臨時產生的程式(infra/governance/lib/harness-source-inventory.mjs)。
async function linkedValues(chunks, names) {
  const [{ output }] = await build({
    configFile: false, logLevel: 'silent',
    build: { write: false, minify: false, lib: { entry: 'consumer', formats: ['es'] } },
    plugins: [{
      name: 'virtual-consumer', enforce: 'pre',
      resolveId: (id, from) => (id.endsWith('/consumer') ? 'consumer' : path.posix.join(from === 'consumer' ? '.' : path.posix.dirname(from), id)),
      load: (id) => (id === 'consumer' ? `import { ${names.join(', ')} } from './entry.js'\nexport const values = [${names.join(', ')}]\n` : chunks.get(id)),
    }],
  })
  const constants = new Map(parseAst(output[0].code).body.flatMap((node) => (node.type === 'VariableDeclaration' ? node.declarations.map(({ id, init }) => [id.name, init]) : [])))
  return Object.fromEntries(constants.get('values').elements.map((item, index) => [names[index], constants.get(item.name).value]))
}

test('真的打包一次:有沒有這一步,對外的名字與值都一樣', async () => {
  const files = { entry: "export { one, two as second } from 'values'\nexport { default as Third } from 'third'\nexport { four, five } from 'whole'\n", whole: 'export const four = 4\nexport const five = 5\n', values: 'export const one = 1\nexport const two = 2\n', third: 'export default 3\n' }
  const run = async (plugins) => {
    const { output } = await build({
      configFile: false, logLevel: 'silent',
      build: { write: false, minify: false, modulePreload: false, rollupOptions: { input: { entry: 'entry' }, preserveEntrySignatures: 'strict', output: { preserveModules: true, entryFileNames: '[name].js' } } },
      plugins: [...plugins, { name: 'virtual-reexports', enforce: 'pre', resolveId: (id) => (files[id] ? id : null), load: (id) => files[id] }],
    })
    const code = output.find((chunk) => chunk.name === 'entry').code
    const chunks = new Map(output.map((chunk) => [chunk.fileName, chunk.code]))
    const names = exportedNames(code, (from) => [chunks.get(path.posix.normalize(from))])
    return { code, names, values: await linkedValues(chunks, names) }
  }
  const [{ code: before, names: namesBefore, values: valuesBefore }, { code: after, names: namesAfter, values: valuesAfter }] = [await run([]), await run([reexportOncePlugin()])]
  assert.match(before, /^import /m)
  assert.doesNotMatch(after, /^import /m)
  assert.match(after, /^export \* from "\.\/_virtual\/whole\.js";$/m)
  assert.deepEqual(namesAfter, ['Third', 'five', 'four', 'one', 'second'])
  assert.deepEqual(namesAfter, namesBefore)
  assert.deepEqual(valuesBefore, { one: 1, second: 2, Third: 3, four: 4, five: 5 })
  assert.deepEqual(valuesAfter, valuesBefore)
})

// 使用端進不去的檔:對外名單只留有人來拿的名字(規則住 vite-reexport-once.mjs dropUnreachedExports)。
test('沒人拿的名字從名單拿掉,專為轉手引進的那一行清空但行號不動;檔內還在用的、有人拿的、唯一的來源都照留', () => {
  const drop = (code, ...reached) => dropUnreachedExports(code, parseAst, new Set(reached))
  const code = 'import { use } from "./x.js";\nimport { hand, seen } from "./x.js";\nimport { solo } from "./only.js";\nimport { $a } from "./a.js";\nconst b = use($a);\nexport {\n  $a,\n  b,\n  hand,\n  solo,\n  seen as shown\n};\n'
  assert.equal(drop(code, 'b', 'shown'), 'import { use } from "./x.js";\nimport { seen } from "./x.js";\nimport "./only.js";\nimport { $a } from "./a.js";\nconst b = use($a);\nexport {\n  b,\n  seen as shown\n};\n')
  assert.equal(drop(code, 'b').split('\n').indexOf('const b = use($a);'), code.split('\n').indexOf('const b = use($a);'))
  assert.equal(drop(code), 'import { use } from "./x.js";\n\nimport "./only.js";\nimport { $a } from "./a.js";\nconst b = use($a);\nexport {};\n')
  assert.equal(drop(code, '$a', 'b', 'hand', 'solo', 'shown'), code)
  const twice = 'import { A } from "./x.js";\nexport {\n  A,\n  A as B\n};\n' // 同一個名字轉兩次、只有一個有人拿
  assert.equal(drop(twice, 'B'), 'import { A } from "./x.js";\nexport {\n  A as B\n};\n')
  assert.deepEqual(takenNames('import D, { a as b } from "./x.js";\nimport * as N from "./n.js";\nexport { c as d } from "./c.js";\nexport * from "./all.js";\nimport "./side.js";\nconst z = 1;\nexport { z };\n', parseAst),
    [['./x.js', 'default'], ['./x.js', 'a'], ['./n.js', '*'], ['./c.js', 'c'], ['./all.js', '*']])
  const isPublic = publicFileTest({ '.': { import: './dist/index.js' }, './hooks/*': { import: './dist/hooks/*.js' }, './components/*': { import: './dist/components/*/index.js' }, './package.json': './package.json' })
  assert.deepEqual(['index.js', 'hooks/a.js', 'hooks/a/b.js', 'components/Tag/index.js', 'components/Tag/tag.js', 'lib/x.js', 'components/index.js'].map(isPublic), [true, true, true, true, false, false, false])
})

test('真的打包一次:進不去的檔只留有人拿的名字,對外的與 import() 進來的一個不少', async () => {
  const files = { entry: "export { kept } from 'inner'\nexport const lazy = () => import('late')\n", inner: "import { base } from 'base'\nexport { extra } from 'base'\nexport const kept = base + 1\nexport const spare = kept + 1\n", base: 'export const base = 1\nexport const extra = 2\n', late: 'export const a = 1\nexport const b = 2\n' }
  const { output } = await build({
    configFile: false, logLevel: 'silent',
    build: { write: false, minify: false, modulePreload: false, rollupOptions: { input: { entry: 'entry', inner: 'inner' }, preserveEntrySignatures: 'strict', output: { preserveModules: true, entryFileNames: '[name].js' } } },
    plugins: [reexportOncePlugin({ isPublic: (file) => file === 'entry.js' }), { name: 'virtual-reexports', enforce: 'pre', resolveId: (id) => (files[id] ? id : null), load: (id) => files[id] }],
  })
  const namesOf = (name) => exportedNames(output.find(({ fileName }) => path.basename(fileName) === `${name}.js`).code, () => ['', () => []])
  assert.deepEqual(Object.fromEntries(['entry', 'inner', 'base', 'late'].map((name) => [name, namesOf(name)])), { entry: ['kept', 'lazy'], inner: ['kept'], base: ['base'], late: ['a', 'b'] })
})

test('出貨檔:使用端進不去的那些,名單上每個名字都有另一支來拿;使用端的檢查要讀的提醒清單還在', () => {
  const dist = path.join(root, 'dist')
  const isPublic = publicFileTest(JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8')).exports)
  const files = new Map(globSync('**/*.js', { cwd: dist }).map((file) => [file, readFileSync(path.join(dist, file), 'utf8')]))
  const taken = new Map([...files.keys()].map((file) => [file, new Set()]))
  const at = (file, from) => path.posix.join(path.posix.dirname(file), from)
  for (const [file, code] of files) {
    for (const [from, name] of takenNames(code, parseAst)) taken.get(at(file, from))?.add(name)
    for (const [, from] of code.matchAll(/\bimport\("(\.[^"]+)"\)/g)) taken.get(at(file, from)).add('*')
  }
  for (const [file, code] of files) {
    if (isPublic(file) || file === 'lib/dev-warnings.js' || taken.get(file).has('*')) continue
    assert.deepEqual((listedNames(code, parseAst) ?? []).filter((name) => !taken.get(file).has(name)), [], `${file} 還列著沒人拿的名字`)
  }
  for (const name of ['DS_DEV_WARNINGS', 'DS_DEV_WARNING_COLLECTOR_KEY']) assert.ok(listedNames(files.get('lib/dev-warnings.js'), parseAst).includes(name), name)
})

test('出貨檔:沒有一支還把名字寫兩次;每一支元件入口對外的名字,來源那一支都真的有', () => {
  const dist = path.join(root, 'dist')
  const names = new Map(globSync('**/*.js', { cwd: dist }).map((file) => [path.join(dist, file), readFileSync(path.join(dist, file), 'utf8')]))
  const namesOf = (file) => exportedNames(names.get(file), (from) => [names.get(path.resolve(path.dirname(file), from)), () => assert.fail('來源那一支不該再整支轉出')])
  let single = 0
  let whole = 0 // 名單跟來源一樣、寫成 `export *` 的那幾行(上面 `namesOf` 已照來源檔算過)
  for (const [file, code] of names) {
    assert.equal(once(code), code, `${path.relative(dist, file)} 還把名字寫兩次`)
    const listed = namesOf(file) // 兩個 `export *` 帶同一個名字時兩個都不算,產品就引不到
    assert.equal(new Set(listed).size, listed.length, `${path.relative(dist, file)} 有名字從兩支來`)
    for (const node of parseAst(code).body) {
      if (node.type === 'ExportAllDeclaration') whole += 1
      if (node.type !== 'ExportNamedDeclaration' || !node.source) continue
      single += 1
      const source = exportedNames(names.get(path.resolve(path.dirname(file), node.source.value)))
      assert.notDeepEqual(node.specifiers.map(({ local, exported }) => (local.name === exported.name ? local.name : '')).sort(), source, `${path.relative(dist, file)}:${node.source.value} 還把來源的名單抄一遍`)
      for (const { local } of node.specifiers) assert.ok(source.includes(local.name ?? local.value), `${path.relative(dist, file)}:${node.source.value} 沒有 ${local.name}`)
    }
  }
  assert.ok(single > 50 && single + whole > 200, `單列 ${single} 行、整支 ${whole} 行`)
  // 整包的入口要跟原始碼那份名單一個不少、一個不多(`export *` 那幾行照來源檔算)
  const barrel = stripComments(readFileSync(path.join(root, 'src/index.ts'), 'utf8'))
  const listed = [...barrel.matchAll(/^export \{([^}]*)\} from /gm)].flatMap(([, list]) => list.split(',').map((name) => name.trim().split(' as ').at(-1)).filter(Boolean))
  const starred = [...barrel.matchAll(/^export \* from '\.\/(.*)'/gm)].flatMap(([, from]) => exportedNames(names.get(path.join(dist, `${from}.js`)) ?? ''))
  assert.ok(listed.length > 300)
  assert.deepEqual(namesOf(path.join(dist, 'index.js')), [...new Set([...listed, ...starred])].sort())
})
