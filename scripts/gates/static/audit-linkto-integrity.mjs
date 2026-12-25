#!/usr/bin/env node
// @implements packages/design-system/ds-canonical/rules/story-rules.md#整頁情境 「確無適用範例才用 `@story-baseline-allow:` 寫明原因。」
// @implements packages/design-system/ds-canonical/rules/story-rules.md#整頁情境 「沿用真實結構，在檔頭標明 `// @story-baseline: <path>#<StoryName>`。」
// @implements packages/design-system/ds-canonical/rules/story-rules.md#範例最高準則 「公開範例只能連到讀者可見的頁面或範例，改名、刪除或改為測試專用時一併更新所有連結。」
// @gate-contract
//   保證: 用 Storybook 的索引核對 DS 和 apps 的 LinkTo、StoryLink。公開來源不可指向 test-only 或 !dev。標頭量測及本輪畫面比對可使用測試範例，但 ID 必須存在。
//         公開元件的自動文件頁在側欄找得到:第一則範例不可以是 test-only。
//         說明文字裡用 Markdown 寫的 ?path= 連結、範例改名對照表(ds-story-moves.json)的新名,也不可以指到只供測試的範例;
//         `!dev` 的內部頁連出去也一樣(內部頁彼此可以互連)。寫了 parameters.docs.description 就要有文件頁放得下它。
//   紅: --check 遇到連結不完整、不能解析、目標消失或被隱藏，列出來源行號並 exit 1。
//   綠: 每個目標都能解析時 exit 0。內部頁面之間可互連，仍須指向實際範例。
import { existsSync, globSync, readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { readFileAtRev } from '../../lib/git-path-at-rev.mjs'
import { activeDeclarations, parseDeclarations } from '../../lib/data-table-baseline-judge.mjs'
import { basename } from 'node:path'
import referenceRules from '../../../packages/design-system/ds-canonical/references/story-baseline-registry.json' with { type: 'json' }
import { combineTags } from 'storybook/internal/csf'
import { loadCsf } from 'storybook/internal/csf-tools'
import { sanitize } from 'storybook/internal/csf'

const files = globSync(['packages/design-system/src/**/*.stories.tsx', 'apps/**/*.stories.tsx'], {
  exclude: ['**/node_modules/**', '**/storybook-static/**', '**/dist/**'],
})
if (files.length === 0) throw new Error('找不到 *.stories.tsx，請在專案根目錄執行')
const pages = new Map()
const ids = new Set()
const links = []
const visibleIds = new Set() // 讀者在側欄看得到的範例與文件頁
const markdownLinks = []
const storyRefs = new Map() // <src 底下的路徑>#<匯出名> → 是不是測試範例以外的
const STORY_MOVES = 'packages/design-system/ds-story-moves.json'
const broken = []
if (typeof referenceRules.additionalStoryReference !== 'string' || !referenceRules.additionalStoryReference.trim()) {
  throw new Error('story-baseline-registry 缺少 additionalStoryReference')
}
const additional = new RegExp(referenceRules.additionalStoryReference, 'g')
const baselines = []
const filesByName = new Map()
const exportsByFile = new Map()
const root = 'packages/design-system/src/'
const registry = 'packages/design-system/ds-canonical/references/story-baseline-registry.json'

// 範例原始碼的引用依匯出名定位，介面連結依顯示名定位。註解可在 ID 後另寫用途。
function record(at, refPath, key) {
  const path = refPath.replace(/^(?:node_modules\/)?@qijenchen\/design-system\//, root)
  const file = /^(?:components|patterns|tokens)\//.test(path) ? root + path : path.startsWith('src/') ? 'packages/design-system/' + path : path
  baselines.push({ at, file, key })
}
function baseline(at, ref) {
  const match = ref.match(/^([^#\s]+)#([A-Za-z_$][\w$]*)/)
  const helper = /(?:^|\/)_[a-z-]*demo[a-z-]*\.tsx?$|story-helpers\.tsx?$|(?:^|\/)stories-helpers\//
  if (!match || (!match[1].endsWith('.stories.tsx') && !helper.test(match[1]))) {
    broken.push(`${at}  請標明範例路徑及匯出名 path#Export`)
    return
  }
  let [, refPath, key] = match
  if (refPath.endsWith('.stories.tsx')) record(at, refPath, key)
  // 與使用端同一份語法，處理後續完整路徑及同檔「+ #匯出名」。色碼和一般註解不當成引用。
  for (const [, path, name, sibling] of ref.slice(match[0].length).matchAll(additional)) {
    refPath = path ?? refPath
    if (refPath.endsWith('.stories.tsx')) record(at, refPath, name ?? sibling)
  }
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
  const probes = new Set()
  const exports = new Set()
  exportsByFile.set(fileName, exports)
  if (fileName.startsWith(root)) {
    const name = basename(fileName)
    filesByName.set(name, filesByName.has(name) ? null : fileName)
  }
  for (const comment of csf._file.path.node.body[0]?.leadingComments ?? []) {
    const marker = comment.value.trim().match(/^@story-baseline(-allow)?:[ \t]*(.*)/)
    if (!marker) continue
    const at = fileName + ':' + comment.loc.start.line
    if (!marker[1]) baseline(at, marker[2])
    else if (!marker[2].trim()) broken.push(`${at}  請說明無適用範例的原因`)
  }
  for (const { title, name, exportName, tags, __id } of csf.indexInputs) {
    ids.add(__id)
    exports.add(exportName)
    const effective = combineTags('dev', ...tags)
    const visible = effective.includes('dev') && !effective.includes('test-only')
    if (visible) visibleIds.add(__id)
    if (fileName.startsWith(root)) storyRefs.set(`${fileName.slice(root.length)}#${exportName}`, !effective.includes('test-only'))
    if (effective.includes('test-only')) probes.add(csf.getStoryExport(exportName))
    if (!visible) hidden.add(csf.getStoryExport(exportName))
    if (!pages.has(title)) pages.set(title, new Map())
    const page = pages.get(title)
    page.set(name, page.has(name) ? null : visible ? 'public' : effective.includes('test-only') ? 'probe' : 'internal')
  }

  const internal = /^Design System\/Internal(?: Patterns)?\//.test(csf.meta.title)
  // 任何一則帶 autodocs 就有文件頁，那一頁的標籤只看第一則(storybook/dist/core-server/index.js:16902-16903 `indexInputs[0].tags`)。
  // 第一則是 test-only，共用的側欄過濾(ds-devmode/manager.tsx)就把整頁文件藏掉。!dev 不會：內建過濾放行自動文件頁(manager-api/index.js:1897-1898)。
  const [lead] = csf.indexInputs
  const has = (story, tag) => combineTags(...story.tags).includes(tag)
  if (!internal && lead && has(lead, 'test-only') && csf.indexInputs.some(story => has(story, 'autodocs'))) {
    broken.push(`${fileName}  第一則 ${lead.exportName} 是 test-only，「${lead.title}」的文件頁會跟著從側欄消失(文件頁的標籤只看第一則)。把 ${lead.exportName} 移到給讀者看的範例後面`)
  }

  // 文件頁只列帶 autodocs 又不是 test-only 的範例;說明寫在別的地方,讀者看不到。
  const hasDocs = csf.indexInputs.some(story => has(story, 'autodocs'))
  if (hasDocs && lead && !has(lead, 'test-only')) visibleIds.add(`${sanitize(csf.meta.title)}--docs`)
  csf._file.path.traverse({
    ObjectProperty(path) {
      if ((path.node.key.name ?? path.node.key.value) !== 'description') return
      const docs = path.parentPath.parentPath
      const parameters = docs?.parentPath?.parentPath
      if ((docs?.node.key?.name ?? docs?.node.key?.value) !== 'docs' || (parameters?.node.key?.name ?? parameters?.node.key?.value) !== 'parameters') return
      const story = csf.indexInputs.find(({ exportName }) => path.findParent(parent => parent.node === csf.getStoryExport(exportName)))
      if (story ? has(story, 'test-only') || has(story, 'autodocs') : hasDocs) return
      broken.push(`${fileName}:${path.node.loc.start.line}  ${story ? story.exportName : '整頁'} 的 parameters.docs.description 沒有人看得到(這一頁沒有文件頁)。把說明寫到畫面上`)
    },
    'StringLiteral|TemplateElement'(path) {
      if (path.findParent(parent => probes.has(parent.node))) return
      const text = path.isStringLiteral() ? path.node.value : path.node.value.cooked ?? path.node.value.raw
      for (const [, id] of text.matchAll(/\]\(\s*[^)\s]*[?&]path=\/(?:story|docs)\/([^)&\s]+)/g)) {
        markdownLinks.push({ at: `${fileName}:${path.node.loc.start.line}`, id: decodeURIComponent(id) })
      }
    },
  })

  if (!/StoryLink|LinkTo|@storybook\/addon-links/.test(code)) continue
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
      // 內部頁(!dev)彼此可以互連;test-only 誰都看不到,只有測試範例自己可以指過去。
      const from = path.findParent(parent => probes.has(parent.node)) ? 'probe'
        : internal || path.findParent(parent => hidden.has(parent.node)) ? 'internal' : 'public'
      links.push({ tag, at: fileName + ':' + path.node.loc.start.line, kind, name, from })
    },
  })
}

for (const { tag, at, kind, name, from } of links) {
  const page = pages.get(kind)
  const label = `${at}  ${tag} name="${name ?? '?'}" kind="${kind ?? '?'}"`
  // addon-links 的 React LinkTo 只在標題與名稱俱全時導覽。
  if (!kind || !name) broken.push(`${label} 請明寫可靜態解析的頁面與範例名稱`)
  else if (!page) broken.push(`${label} 找不到頁面`)
  else if (!page.has(name)) broken.push(`${label} 找不到範例`)
  else if (page.get(name) === null) broken.push(`${label} 存在同名範例，無法確定連結目標`)
  else if (from !== 'probe' && page.get(name) !== 'public' && !(from === 'internal' && page.get(name) === 'internal')) broken.push(`${label} 讀者看不到此範例`)
}

for (const { at, id } of markdownLinks) {
  if (visibleIds.has(id)) continue
  broken.push(`${at}  說明文字的連結 ?path=…/${id} ${ids.has(id) ? '讀者看不到此範例' : '找不到這一頁或範例'}`)
}
// 新名不存在由 release-notes-coverage-invariant.mjs 擋;這裡只看讀者點過去看不看得到。
if (existsSync(STORY_MOVES)) {
  for (const [release, moves] of Object.entries(JSON.parse(readFileSync(STORY_MOVES, 'utf8')).releases)) {
    for (const [old, to] of Object.entries(moves)) {
      if (storyRefs.get(to) === false) broken.push(`${STORY_MOVES} ${release} ${old}  新名 ${to} 只供測試、讀者看不到,改指公開的範例`)
    }
  }
}

for (const { at, file, key } of baselines) {
  const target = file.includes('/') ? file : filesByName.get(file)
  if (!exportsByFile.get(target)?.has(key)) broken.push(`${at}  找不到引用的範例 ${file}#${key}`)
}
// 只看本輪使用的畫面。過去驗收過的宣告可留在帳本，測試也可以使用不公開的範例。
function missingStoryTargets(ids, cases, declarations, previous) {
  const errors = []
  for (const { id, story } of cases) {
    if (!ids.has(story)) errors.push(`標頭量測 ${id} 找不到範例 ${story}`)
  }
  for (const [key, declaration] of activeDeclarations(declarations, previous)) {
    const match = /^stories(?:-lg)?\|(.+)$/.exec(key)
    if (match && !ids.has(match[1])) errors.push(`畫面比對 ${declaration.change} 找不到範例 ${key}`)
  }
  return errors
}

if (process.argv.includes('--selftest')) {
  const { default: assert } = await import('node:assert/strict')
  // 由檢查程式組成的 ID 必須指到一個 story，與是否在側欄公開無關。
  const prefix = 'components-chat-'
  const cases = [{ id: 'user-first', story: prefix + 'demo--first' }]
  const retired = { key: 'stories|retired', change: 'past', reason: 'archived' }
  const current = [retired, ...['stories|view', 'stories-lg|view', 'matrix|fixture'].map(key => ({
    key, change: 'now', reason: 'changed',
  }))]
  function verify(ids) {
    return missingStoryTargets(new Set(ids), cases, current, [retired])
  }
  assert.deepEqual(verify(['components-chat-demo--first', 'view']), [])
  assert.deepEqual(verify(['view']), ['標頭量測 user-first 找不到範例 components-chat-demo--first'])
  assert.deepEqual(verify([cases[0].story]), [
    '畫面比對 now 找不到範例 stories|view',
    '畫面比對 now 找不到範例 stories-lg|view',
  ])
  console.log('✓ 量測入口與生效中的畫面比對目標存在，歷史記錄及非範例夾具不誤判')
}

// 完整 DS 專案另核對量測程式實際組成的 ID。局部範例或連結測試不需帶整份 DS 歷史。
if (existsSync(registry)) {
  const { CASES, BELOW_CONTENT_CASES } = await import('../browser/header-first-gap-invariant.mjs')
  const file = 'scripts/data/data-table-baseline-declared.json'
  const base = execFileSync('git', ['merge-base', 'HEAD', 'origin/main'], { encoding: 'utf8' }).trim()
  const prior = readFileAtRev(base, file)
  const previous = prior ? parseDeclarations(JSON.parse(prior.text), prior.path) : null
  const current = parseDeclarations(JSON.parse(readFileSync(file, 'utf8')), file)
  broken.push(...missingStoryTargets(ids, [...CASES, ...BELOW_CONTENT_CASES], current, previous))
}
console.log(`baselines: ${baselines.length}`)
console.log(`stories scanned: ${files.length} | titles: ${pages.size} | links: ${links.length} | 斷鏈: ${broken.length}`)
for (const error of broken) console.log(error)
if (broken.length && process.argv.includes('--check')) process.exitCode = 1
