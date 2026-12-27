#!/usr/bin/env node
// @implements packages/design-system/src/components/Field/field.spec.md#如何宣告 block primitive(程式化機制) 「包起來寫、不另外寫一行指派:那一行打包工具當成有副作用,用不到的元件也會整支留在產品的包裡(`lib/named-component.ts`)。偏好尺寸 `fieldPreferredSize` 同一種寫法。」
import assert from 'node:assert/strict'
import { globSync, readFileSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import postcss from 'postcss'
import { build } from 'vite'
import {
  deterministicViteOutputPlugin,
  normalizeViteEmptyCssPlaceholders,
  orderedModuleGraphPlugin,
} from '../../packages/design-system/vite-deterministic-output.mjs'
import { devDisplayNamesPlugin, displayNamesReadAtRuntime } from '../../packages/design-system/vite-dev-display-names.mjs'
import { stripComments, stripCssComments } from '../../packages/design-system/vite-strip-comments.mjs'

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
  const guarded = new Set([...shipped.matchAll(/^\s*if \(process\.env\.NODE_ENV !== "production"\) .*displayName = "(\w+)"|named\(process\.env\.NODE_ENV !== "production" \? "(\w+)"/gm)].map(([, assigned, named]) => assigned ?? named))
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
