#!/usr/bin/env node
// @gate-contract
//   保證: 在暫存目錄驗證跨頁更名、隱藏與刪除,以及 LinkTo / StoryLink 只認 Storybook 實際收錄的顯示名。測試不會改寫工作中的範例。
//   紅: 斷鏈未被攔下、未指出來源或一般連結被誤擋、錯收資料名稱 / 隱藏目標 / 漏掉換行或順序不同的連結、文件頁會消失卻沒指名或誤擋時退出 1。
//   綠: 原名、改名後同步連結、還原後都能通過，退出 0。
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const gate = fileURLToPath(new URL('../../../gates/static/audit-linkto-integrity.mjs', import.meta.url))
const cwd = mkdtempSync(join(tmpdir(), 'story-navigation-'))
function check(diagnostic, count = diagnostic ? 2 : 0, extra = []) {
  const { status, stdout, stderr } = spawnSync(process.execPath, ['--', gate, '--check', ...extra], { cwd, encoding: 'utf8' })
  assert.equal(status, diagnostic ? 1 : 0, stderr + stdout)
  assert.ok(stdout.includes(`links: 2 | 斷鏈: ${count}`), stdout)
  if (diagnostic) {
    assert.match(stdout, /apps\/guide\/(?:usage|reference)\.stories\.tsx:\d+/)
    assert.match(stdout, diagnostic)
  }
}

try {
  const dir = join(cwd, 'packages/design-system/src')
  const app = join(cwd, 'apps/guide')
  mkdirSync(dir, { recursive: true })
  mkdirSync(app, { recursive: true })
  const target = join(dir, 'example.stories.tsx')
  function example(name, tags = []) {
    writeFileSync(target, `const meta = { title: 'Design System/Example/展示', tags: ${JSON.stringify(tags)} }
export default meta
export const Search = { name: '${name}' }`)
  }
  function link(name) {
    writeFileSync(join(app, 'usage.stories.tsx'), `import Go from '@storybook/addon-links/react'
import { StoryLink as Demo } from './examples'
export default { title: 'Apps/Guide' }
const page = 'Design System/Example/展示' as const
export const Instructions = { render: () => <>
  <Demo kind={page} name="${name}" />
  <Go story="${name}" title={page} />
</> }`)
  }
  example('搜尋')
  link('搜尋')
  check(null, 0, ['--selftest'])
  example('搜尋成員')
  check(/找不到範例/)
  link('搜尋成員')
  check()
  example('搜尋成員', ['test-only'])
  check(/讀者看不到/)
  rmSync(target)
  check(/找不到頁面/)
  example('搜尋成員')
  check()
  for (const [marker, diagnostic] of [
    ['baseline: none', /path#Export/],
    ['baseline: example.stories.tsx', /path#Export/],
    ['baseline:', /path#Export/],
    ['baseline-allow:  ', /請說明無適用範例/],
    ['baseline-allow: 原子控制項沒有可引用的組合'],
  ]) {
    writeFileSync(join(app, 'reference.stories.tsx'), `// @story-${marker}
export default { title: 'Apps/Guide/Reference' }
export const Case = {}`)
    check(diagnostic, diagnostic ? 1 : 0)
  }
  // 元件的基準範例使用匯出名定位，更改顯示文字不應誤判。
  function cite(key, prefix = "packages/design-system/src") {
    writeFileSync(join(app, 'reference.stories.tsx'), `// @story-baseline: ${prefix}/example.stories.tsx#${key} (既有範例)
export default { title: 'Apps/Guide/Reference' }
export const Case = { name: '搜尋範例' }`)
  }
  cite('Search')
  check()
  cite('Retired')
  check(/找不到引用的範例 .*#Retired/, 1)
  cite('Search', '@qijenchen/design-system')
  check()
  // 減少範例時只移除第二個匯出，第一個仍有效，色碼不當成引用。
  cite('Search + #Retired')
  check(/找不到引用的範例 .*#Retired/, 1)
  cite('Search — 另見 example.stories.tsx#Retired。')
  check(/找不到引用的範例 .*#Retired/, 1)
  cite('Search + #Search — 另見 example.stories.tsx#Search，背景色 #3bd')
  check()
  cite('Search + #Search — 字色 #abcdef')
  check()
} finally {
  rmSync(cwd, { recursive: true, force: true })
}

// 兩種連結(StoryLink / LinkTo)只接受可見範例的顯示名;每個錯誤連結各報一處來源與原因。
const namesCwd = mkdtempSync(join(tmpdir(), 'story-links-'))
const namesDir = join(namesCwd, 'packages/design-system/src/components/Example')
function checkDisplayNames(cases) {
  const links = ['StoryLink', 'LinkTo'].flatMap(tag => cases.map(([props]) => `<${tag}
  ${props} />`))
  writeFileSync(join(namesDir, 'example.principles.stories.tsx'), `export default { title: 'Design System/Example/設計原則' }
const page = 'Design System/Example/展示'
export const UsageGuidance = {
  render: () => <>
    {/* <StoryLink kind="不存在" name="註解" /> */}
    ${links.join('\n')}
  </>,
}`)
  const { status, stdout, stderr } = spawnSync(process.execPath, ['--', gate, '--check'], { cwd: namesCwd, encoding: 'utf8' })
  const diagnostics = cases.map(([, reason]) => reason).filter(Boolean)
  assert.equal(status, diagnostics.length ? 1 : 0, stderr + stdout)
  assert.ok(stdout.includes(`links: ${links.length} | 斷鏈: ${2 * diagnostics.length}`), stdout)
  const errors = stdout.trim().split('\n').filter(line => line.includes('example.principles.stories.tsx:'))
  assert.equal(errors.length, 2 * diagnostics.length, stdout)
  errors.forEach((line, index) => assert.match(line, diagnostics[index % diagnostics.length]))
}

try {
  mkdirSync(namesDir, { recursive: true })
  writeFileSync(join(namesDir, 'example.stories.tsx'), `export default { title: 'Design System/Example/展示', excludeStories: ['Helper'] }
export const Save = { name: '儲存變更', args: {
  name: '只是資料',
} }
export const ResetForm = {}
export const Probe = { name: '測試', tags: ['test-only'] }
export const Hidden = { tags: ['!dev'] }
export const Helper = {}
export const First = { name: '同名' }
export const Second = { name: '同名', tags: ['test-only'] }
`)
  const valid = [
    ['name={"儲存變更"} kind={page}'],
    ['kind="Design System/Example/展示" name={`Reset Form`}'],
  ]
  checkDisplayNames(valid)
  checkDisplayNames([
    ...valid,
    ['name="儲存變更" kind="已移除頁面"', /已移除頁面.*找不到頁面/],
    ['name="規格已變" kind={page}', /規格已變.*找不到範例/],
    ['kind={page} name="Save"', /Save.*找不到範例/],
    ['kind={page} name="只是資料"', /只是資料.*找不到範例/],
    ['kind={page} name="Helper"', /Helper.*找不到範例/],
    ['kind={page} name="測試"', /測試.*讀者看不到/],
    ['kind={page} name="Hidden"', /Hidden.*讀者看不到/],
    ['kind={page} name="同名"', /存在同名範例/],
    ['kind={page}', /請明寫/],
    ['name={getStory()} kind={page}', /請明寫/],
  ])
  checkDisplayNames(valid)
} finally {
  rmSync(namesCwd, { recursive: true, force: true })
}

// 文件頁的標籤只看第一則：第一則是 test-only，整頁文件就從側欄消失。每組左邊會消失，要指名檔案、那一則與那一頁；右邊不會，要放行。
const docsCwd = mkdtempSync(join(tmpdir(), 'story-docs-'))
const docsDir = join(docsCwd, 'packages/design-system/src/components/Order')
const save = "export const Save = { name: '儲存變更' }\n"
const snapshot = "export const Snapshot = { name: '開啟快照', tags: ['test-only'] }\n"
const docsPage = (name, body, tags = "'autodocs'", group = 'Components') => `export default { title: 'Design System/${group}/${name}/展示', tags: [${tags}] }\n${body}`
const docsPages = {
  // 測試範例排第一 → 移到後面
  OrderForm: [docsPage('OrderForm', snapshot + save), docsPage('OrderForm', save + snapshot)],
  // 標籤寫成同檔常數 → 內部零件照既有例外
  OrderHistory: [docsPage('OrderHistory', "const probe = ['test-only']\n" + snapshot.replace("['test-only']", 'probe') + save), docsPage('OrderHistory', snapshot + save, "'autodocs'", 'Internal')],
  // 排序清單決定誰是第一則，兩個方向都要對
  InvoiceList: [docsPage('InvoiceList', save + snapshot + "export const __namedExportsOrder = ['Snapshot', 'Save']\n"), docsPage('InvoiceList', snapshot + save + "export const __namedExportsOrder = ['Save', 'Snapshot']\n")],
  // 事後指定標籤 → 第一則是 !dev 時，文件頁照樣列在側欄
  MemberList: [docsPage('MemberList', "export const Snapshot = { name: '開啟快照' }\nSnapshot.tags = ['test-only']\n" + save), docsPage('MemberList', snapshot.replace('test-only', '!dev') + save)],
  // 只有後面那一則開文件頁 → 每一則都關掉，就沒有文件頁
  RefundPanel: [docsPage('RefundPanel', snapshot + save.replace(' }', ", tags: ['autodocs'] }"), ''), docsPage('RefundPanel', snapshot.replace("'test-only'", "'test-only', '!autodocs'") + save.replace(' }', ", tags: ['!autodocs'] }"))],
}
function checkDocsPages(pick) {
  for (const [name, variants] of Object.entries(docsPages)) writeFileSync(join(docsDir, `${name}.stories.tsx`), variants[pick])
  const { status, stdout, stderr } = spawnSync(process.execPath, ['--', gate, '--check'], { cwd: docsCwd, encoding: 'utf8' })
  assert.equal(status, pick ? 0 : 1, stderr + stdout)
  return stdout.split('\n').filter(line => line.includes('從側欄消失')).sort()
}

try {
  mkdirSync(docsDir, { recursive: true })
  const hidden = checkDocsPages(0)
  const names = Object.keys(docsPages).sort()
  assert.equal(hidden.length, names.length, hidden.join('\n'))
  names.forEach((name, index) => assert.ok(hidden[index].includes(`/${name}.stories.tsx  第一則 Snapshot 是 test-only，「Design System/Components/${name}/展示」的文件頁`), hidden[index]))
  assert.deepEqual(checkDocsPages(1), [])
} finally {
  rmSync(docsCwd, { recursive: true, force: true })
}
// 說明文字的 Markdown 連結、內部頁的連結、沒有文件頁的說明、範例改名對照表:每一種先放一個弄壞的,要指名來源;改對就放行(BL-973)。
const textCwd = mkdtempSync(join(tmpdir(), 'story-text-'))
const textDir = join(textCwd, 'packages/design-system/src/components/Order')
const orderStories = `export default { title: 'Design System/Components/Order/展示', tags: ['autodocs'] }
export const Save = { name: '儲存變更' }
export const Snapshot = { name: '開啟快照', tags: ['test-only'] }
`
const orderPage = 'design-system-components-order-展示'
function guide({ target = 'save', kind = 'story', docs = '', tags = '', name = '儲存變更', story = '' } = {}) {
  return `import { StoryLink } from './examples'
export default { title: 'Design System/Internal/Guide', tags: [${tags}], parameters: { ${docs} } }
export const Rule = { ${story} render: () => <p>{'看 [訂單範例](?path=/${kind}/${orderPage}--${target}) 的寫法'}<StoryLink kind="Design System/Components/Order/展示" name="${name}" /></p> }`
}
function checkText(page, moved, diagnostic) {
  writeFileSync(join(textDir, 'guide.stories.tsx'), page)
  writeFileSync(join(textCwd, 'packages/design-system/ds-story-moves.json'), JSON.stringify({ releases: { '1.0.0': { 'components/Order/order.stories.tsx#Old': `components/Order/order.stories.tsx#${moved}` } } }))
  const { status, stdout, stderr } = spawnSync(process.execPath, ['--', gate, '--check'], { cwd: textCwd, encoding: 'utf8' })
  assert.equal(status, diagnostic ? 1 : 0, stderr + stdout)
  assert.ok(stdout.includes(`斷鏈: ${diagnostic ? 1 : 0}\n`), stdout)
  if (diagnostic) assert.match(stdout, diagnostic)
}
try {
  mkdirSync(textDir, { recursive: true })
  writeFileSync(join(textDir, 'order.stories.tsx'), orderStories)
  const description = "docs: { description: { component: '訂單的規則' } }"
  checkText(guide(), 'Save')
  checkText(guide({ kind: 'docs', target: 'docs' }), 'Save')
  checkText(guide({ target: 'snapshot' }), 'Save', /guide\.stories\.tsx:3 .*--snapshot 讀者看不到/)
  checkText(guide({ target: 'saved' }), 'Save', /guide\.stories\.tsx:3 .*--saved 找不到/)
  // 內部頁(!dev)連到測試範例
  checkText(guide({ tags: "'!dev'", name: '開啟快照' }), 'Save', /guide\.stories\.tsx:3 .*讀者看不到/)
  // 測試範例自己可以連
  checkText(guide({ name: '開啟快照', target: 'snapshot', story: "tags: ['test-only']," }), 'Save')
  checkText(guide({ docs: description }), 'Save', /guide\.stories\.tsx:2  整頁 的 parameters\.docs\.description 沒有人看得到/)
  checkText(guide({ docs: description, tags: "'autodocs'" }), 'Save')
  checkText(guide({ story: `parameters: { ${description.replace('component', 'story')} },` }), 'Save', /guide\.stories\.tsx:3  Rule 的 parameters/)
  checkText(guide(), 'Snapshot', /ds-story-moves\.json 1\.0\.0 .*#Old  新名 .*#Snapshot 只供測試/)
} finally {
  rmSync(textCwd, { recursive: true, force: true })
}
console.log('✓ 跨頁連結能偵測更名、隱藏與移除;兩種連結都只接受可見範例的顯示名;文件頁會從側欄消失時指名第一則;說明文字的連結、內部頁、沒有文件頁的說明、改名對照表都查')
