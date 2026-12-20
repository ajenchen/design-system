#!/usr/bin/env node
// @implements packages/design-system/ds-canonical/rules/story-rules.md#範例最高準則 「公開範例只能連到讀者可見的頁面或範例，改名、刪除或改為測試專用時一併更新所有連結。」 sha:98de739f1fe9
// @gate-contract
//   保證: 用 Storybook 的索引核對 DS 和 apps 的 LinkTo、StoryLink。公開來源不可指向 test-only 或 !dev。
//   紅: --check 遇到連結不完整、不能解析、目標消失或被隱藏，列出來源行號並 exit 1。
//   綠: 每個目標都能解析時 exit 0。內部頁面之間可互連，仍須指向實際範例。
import { existsSync, globSync, readFileSync } from 'node:fs'
import { combineTags } from 'storybook/internal/csf'
import { loadCsf } from 'storybook/internal/csf-tools'

const files = globSync(['packages/design-system/src/**/*.stories.tsx', 'apps/**/*.stories.tsx'], {
  exclude: ['**/node_modules/**', '**/storybook-static/**', '**/dist/**'],
})
if (files.length === 0) throw new Error('找不到 *.stories.tsx，請在專案根目錄執行')
const pages = new Map()
const links = []
const baselines = []
const exportsByFile = new Map()
const root = 'packages/design-system/src/'
const registry = 'packages/design-system/ds-canonical/references/story-baseline-registry.json'

// 範例原始碼的引用依匯出名定位，介面連結依顯示名定位。註解可在 ID 後另寫用途。
function baseline(at, ref) {
  const match = ref.match(/^(\S+\.stories\.tsx)#([\w$]*)/)
  if (!match) return // 也允許引用非 story 的共用工具。
  const [, refPath, key] = match
  const path = refPath.replace(/^@qijenchen\/design-system\//, root)
  const file = /^(?:components|patterns|tokens)\//.test(path) ? root + path : path
  baselines.push({ at, file, key })
}
if (existsSync(registry)) {
  for (const [name, entry] of Object.entries(JSON.parse(readFileSync(registry, 'utf8')).components)) {
    baseline(registry + '#' + name, entry.baseline)
  }
}

// CSF 的 Babel 路徑可解析同檔常數，無須執行範例程式。
function attributeValue(attribute) {
  let value = attribute.get('value')
  if (!value.node) return
  if (value.isJSXExpressionContainer()) value = value.get('expression')
  value = value.resolve()
  while (value.isTSAsExpression() || value.isTSSatisfiesExpression()) value = value.get('expression')
  const result = value.evaluate()
  if (result.confident && typeof result.value === 'string') return result.value
}

for (const fileName of files) {
  const code = readFileSync(fileName, 'utf8')
  const csf = loadCsf(code, { fileName, makeTitle: title => title }).parse()
  const hidden = new Set()
  const exports = new Set()
  exportsByFile.set(fileName, exports)
  for (const comment of csf._file.path.node.body[0]?.leadingComments ?? []) {
    const marker = comment.value.trim().match(/^@story-baseline:\s*(.+)/)
    if (marker) baseline(fileName + ':' + comment.loc.start.line, marker[1])
  }
  for (const { title, name, exportName, tags } of csf.indexInputs) {
    exports.add(exportName)
    const effective = combineTags('dev', ...tags)
    const visible = effective.includes('dev') && !effective.includes('test-only')
    if (!visible) hidden.add(csf.getStoryExport(exportName))
    if (!pages.has(title)) pages.set(title, new Map())
    const page = pages.get(title)
    page.set(name, page.has(name) ? null : visible)
  }

  if (!/StoryLink|LinkTo|@storybook\/addon-links/.test(code)) continue
  const internal = /^Design System\/Internal(?: Patterns)?\//.test(csf.meta.title)
  const aliases = new Map([['StoryLink', 'StoryLink'], ['LinkTo', 'LinkTo']])
  for (const node of csf._file.path.node.body) {
    if (node.type !== 'ImportDeclaration') continue
    for (const specifier of node.specifiers) {
      if (specifier.imported?.name === 'StoryLink') aliases.set(specifier.local.name, 'StoryLink')
      if (node.source.value === '@storybook/addon-links/react' && specifier.type === 'ImportDefaultSpecifier') {
        aliases.set(specifier.local.name, 'LinkTo')
      }
    }
  }
  csf._file.path.traverse({
    JSXOpeningElement(path) {
      const tag = aliases.get(path.node.name.name)
      if (!tag) return
      const values = new Map()
      for (const attr of path.get('attributes')) {
        if (attr.isJSXAttribute() && ['title', 'kind', 'name', 'story'].includes(attr.node.name.name)) {
          values.set(attr.node.name.name, attributeValue(attr))
        }
      }
      const kind = values.get(tag === 'LinkTo' && values.has('title') ? 'title' : 'kind')
      const name = values.get(tag === 'LinkTo' && !values.has('name') ? 'story' : 'name')
      const visible = !internal && !path.findParent(parent => hidden.has(parent.node))
      links.push({ tag, at: fileName + ':' + path.node.loc.start.line, kind, name, visible })
    },
  })
}

const broken = []
for (const { tag, at, kind, name, visible } of links) {
  const page = pages.get(kind)
  const label = `${at}  ${tag} name="${name ?? '?'}" kind="${kind ?? '?'}"`
  // addon-links 的 React LinkTo 只在標題與名稱俱全時導覽。
  if (!kind || !name) broken.push(`${label} 請明寫可靜態解析的頁面與範例名稱`)
  else if (!page) broken.push(`${label} 找不到頁面`)
  else if (!page.has(name)) broken.push(`${label} 找不到範例`)
  else if (page.get(name) === null) broken.push(`${label} 存在同名範例，無法確定連結目標`)
  else if (visible && !page.get(name)) broken.push(`${label} 讀者看不到此範例`)
}

for (const { at, file, key } of baselines) {
  if (!exportsByFile.get(file)?.has(key)) broken.push(`${at}  找不到引用的範例 ${file}#${key}`)
}
console.log(`baselines: ${baselines.length}`)
console.log(`stories scanned: ${files.length} | titles: ${pages.size} | links: ${links.length} | 斷鏈: ${broken.length}`)
for (const error of broken) console.log(error)
if (broken.length && process.argv.includes('--check')) process.exitCode = 1
