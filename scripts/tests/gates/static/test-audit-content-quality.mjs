#!/usr/bin/env node
// meta-test for audit-content-quality — 注入已知違規 → gate 必 exit != 0 → 還原(PNG gate-meta-test 家族)
// Gate 掃 packages/design-system/src/components/**/*.stories.tsx;無 --fix 時偵測到 violation 即 exit 1。
// 注入:非 anatomy showcase story 加 deprecated 序號 name(`'1. …'`)→ trips Check 4a nonAnatomyNumbering。
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync, unlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { dirname, join, resolve, sep } from 'node:path'

// 用原檢查腳本的絕對路徑載入依賴。只有子行程的工作目錄決定掃描哪棵樹。
const repoRoot = dirname(dirname(dirname(dirname(dirname(fileURLToPath(import.meta.url))))))
const gate = join(repoRoot, 'scripts/gates/static/audit-content-quality.mjs')
function runOut(cwd) {
  const result = spawnSync(process.execPath, ['--', gate, '--check'], { cwd, encoding: 'utf8' })
  if (result.error) throw result.error
  if (result.status !== 0 && (result.status !== 1 || !result.stdout.includes('violation(s)'))) {
    throw new Error('檢查未正常完成，不能把執行錯誤當成抓到違規。' + result.stderr)
  }
  return result
}
let ok = true

// 1) 現況必 PASS，全庫只讀。
if (runOut(repoRoot).status !== 0) { console.error('✗ baseline run 應 PASS 卻 FAIL'); process.exit(1) }

// 注入測試只在暫存目錄改副本。既有測項遇到缺少錨點會直接 process.exit，離開時一律清理。
const fixtureRoot = mkdtempSync(join(tmpdir(), 'audit-content-quality-'))
process.once('exit', () => rmSync(fixtureRoot, { recursive: true, force: true }))
function fixtureFile(rel) {
  const target = resolve(fixtureRoot, rel)
  if (!target.startsWith(fixtureRoot + sep)) throw new Error('測試檔超出暫存目錄 ' + rel)
  mkdirSync(dirname(target), { recursive: true })
  copyFileSync(join(repoRoot, rel), target)
  return target
}
// story 名稱裡可以夾元件名,閘從元件資料夾讀;只要資料夾名,不抄內容
for (const name of readdirSync(join(repoRoot, 'packages/design-system/src/components'))) mkdirSync(join(fixtureRoot, 'packages/design-system/src/components', name), { recursive: true })
mkdirSync(join(fixtureRoot, 'apps/template/src'), { recursive: true })
mkdirSync(join(fixtureRoot, 'packages/design-system/src/stories-helpers'), { recursive: true })
const managerTarget = fixtureFile('packages/storybook-config/addons/ds-devmode/manager.tsx')
const previewTarget = fixtureFile('packages/storybook-config/preview.tsx')
const target = fixtureFile('packages/design-system/src/components/Button/button.stories.tsx')
const anatomyTarget = fixtureFile('packages/design-system/src/components/Button/button.anatomy.stories.tsx')
const principlesTarget = fixtureFile('packages/design-system/src/components/Button/button.principles.stories.tsx')
const teachingTarget = fixtureFile('packages/design-system/src/components/Tabs/tabs.principles.stories.tsx')
const specTarget = fixtureFile('packages/design-system/src/components/Select/select.anatomy.stories.tsx')
const pkg = fixtureFile('package.json')
fixtureFile('.storybook/main.ts')
fixtureFile('packages/storybook-config/addons-preset.ts')
const preset = fixtureFile('packages/storybook-config/addons/ds-devmode/preset.ts')
const tokenTitle = fixtureFile('packages/design-system/src/tokens/layoutSpace/layoutSpace.stories.tsx')
const patternTitle = fixtureFile('packages/design-system/src/patterns/action-bar/action-bar.stories.tsx')
const appTarget = fixtureFile('apps/template/src/App.stories.tsx')
const smokeTarget = fixtureFile('apps/template/src/DsImportSmoke.stories.tsx')
// 測試範例清單取自正本,只留範本那兩個檔;Button 有幾題會整檔換掉,只在 11a 列
const probeListPath = fixtureFile('scripts/data/storybook-probe-inventory.json')
const probeList = JSON.parse(readFileSync(probeListPath, 'utf8')).stories
const writeProbeList = files => writeFileSync(probeListPath, JSON.stringify({ stories: Object.fromEntries(files.map(file => [file, probeList[file]])) }))
const probeFiles = ['apps/template/src/App.stories.tsx', 'apps/template/src/DsImportSmoke.stories.tsx']
writeProbeList(probeFiles)
const run = () => runOut(fixtureRoot).status
if (run() !== 0) throw new Error('注入前的暫存樣本應通過檢查')

// 2) 注入違規 → 必 FAIL → 還原
const orig = readFileSync(target, 'utf8')
// Let CSF resolve a local title constant. Same-named local components, a shadowed import,
// lexical require and explicitly controlled docks are valid.
try {
  writeFileSync(target, `import { AgentPanelDock as Dock } from '@qijenchen/design-system'
import * as DS from '@qijenchen/design-system'
const title = 'Design System/Components/Button/展示'
const state = { defaultOpen: false }
const AgentPanelDock = () => null
function local(Dock, require) { require('storybook/test'); return <Dock /> }
const valid = <><AgentPanelDock /><Dock {...state} /><DS.AgentPanelDock open={shown} />
  <div role="listbox"><div role={'option'} onKeyDown={move} /></div></>
` + orig.replace("title: 'Design System/Components/Button/展示'", 'title').replace('export default meta', 'export {meta as default}'))
  const result = runOut(fixtureRoot)
  if (result.status !== 0) throw new Error('合法的標題常數、匯入別名或區域同名被誤判\n' + result.stdout + result.stderr)
  console.log('✓ 同檔 title 常數、default 別名及同名區域變數均可用')
} finally { writeFileSync(target, orig) }
// One process for independent negative controls. Require each diagnostic specifically.
const contractEdits = [
  [target, s => s.replace('/Button/展示', '/Button/Button 展示').replace('@storybook/react-vite', '@storybook/react')
    + "\nconst tools = 'storybook/test'\nexport function bad_name() {return import(tools)}\n",
    ['Story title 與來源或子頁不符', 'Story 匯出須用 PascalCase', 'Story 型別須從 @storybook/react-vite 匯入', '測試工具須從 storybook/test 靜態匯入']],
  [previewTarget, s => s.replace('initialGlobals: sharedInitialGlobals', 'oldGlobals: sharedInitialGlobals').replace('afterEach: sharedAfterEach', 'oldCleanup: sharedAfterEach'),
    ['共用預覽缺少 initialGlobals', '共用預覽缺少 afterEach']],
  [anatomyTarget, s => s + `
import { AgentPanelDock as Dock } from '@qijenchen/design-system'
const props = { logoState: 'still' }
const role = 'option'
const probe = <><Dock {...props} /><select><option role={role} onKeyDown={move} /></select></>
`,
    ['AgentPanelDock 須明確傳入', '原生選單內的 option 不應重複綁定']],
  [tokenTitle, s => s.replace('/Tokens/LayoutSpace', '/Tokens/Layout Space'), ['/Tokens/Layout Space']],
  [patternTitle, s => s.replace('/Patterns/Action Bar', '/Patterns/ActionBar')
    .replace('export default meta', 'export {meta as default}').replace("tags: ['autodocs']", "tags: ['test-only']"),
    ['/Patterns/ActionBar', 'test-only 只能標在個別測試範例']],
  [pkg, s => s.replace(/"storybook": "(\d+\.\d+\.\d+)"/, '"storybook": "^$1"'), ['storybook 須指定精確版號', '@storybook/react-vite 應與 storybook 版號一致']],
  [preset, () => 'module.exports = {}', ['Storybook 設定須使用 ESM 匯出']],
]
const contractBefore = contractEdits.map(([file]) => readFileSync(file, 'utf8'))
try {
  contractEdits.forEach(([file, change], i) => writeFileSync(file, change(contractBefore[i])))
  const r = runOut(fixtureRoot)
  if (r.status !== 1 || !contractEdits.every(([, , messages]) => messages.every(msg => r.stdout.includes(msg)))) {
    throw new Error('Storybook 設定、匯入或命名反例未命中\n' + r.stdout + r.stderr)
  }
  console.log('✓ Storybook 標題、匯出、匯入、精確版號及 ESM 均命中對應反例')
} finally {
  contractEdits.forEach(([file], i) => writeFileSync(file, contractBefore[i]))
}
try {
  // deprecated 2026-04-26:非 anatomy stories 不該有序號 name(Check 4a nonAnatomyNumbering)
  const injected = orig + `\nexport const InjectedNumberingViolation = {\n  name: '1. 注入序號違規測試',\n};\n`
  writeFileSync(target, injected)
  const code = run()
  if (code === 0) { console.error('✗ 注入違規後 gate 未 FAIL(detection 失效)'); ok = false }
  else console.log('✓ 注入違規被抓(exit ' + code + ')')
} finally {
  writeFileSync(target, orig)
}

// 3) JSX canvas 的 Markdown emphasis 會把 ** 原樣顯示,gate 必抓。
try {
  const injected = orig + `\nconst injectedMarkdownToken = '跨 expression';\nexport const InjectedMarkdownViolation = {\n  name: '注入星號違規測試',\n  render: () => <p>這是**不會被解析的 {injectedMarkdownToken} 粗體**</p>,\n};\n`
  writeFileSync(target, injected)
  const code = run()
  if (code === 0) { console.error('✗ 注入 literal Markdown 後 gate 未 FAIL'); ok = false }
  else console.log('✓ 注入 literal Markdown 被抓(exit ' + code + ')')
} finally {
  writeFileSync(target, orig)
}

// 3b) Markdown 反引號在畫面上會原樣顯示(2026-10-20 T12;規格頁與展示頁 2026-10-21 F8),每一頁都抓,逐個比對檔與行。
//     字串先放進資料陣列再 map 出來(Props 表的說明欄)也會上畫面,一樣要抓(2026-10-21 複驗 D1)。
//     教學頁的 <code> 裡再隔一層元素、或寫在屬性上,也是給人讀的字。這一面與兩個 be2f1324 舊版檔原由 tutorial-page-invariant R10 判,2026-12-23 併進來。
const teachingOrig = readFileSync(teachingTarget, 'utf8')
const specOrig = readFileSync(specTarget, 'utf8')
const oldPages = [['AppShell/app-shell', 41], ['Badge/badge', 339]].map(([name, line]) => {
  const page = join(fixtureRoot, `packages/design-system/src/components/${name}.principles.stories.tsx`)
  copyFileSync(join(repoRoot, `scripts/test-fixtures/tutorial-page/${name.split('/')[1]}.principles.stories.be2f1324.tsx.txt`), page)
  return [page, line]
})
const lineOf = (text, needle) => text.slice(0, text.indexOf(needle)).split('\n').length
try {
  const teaching = teachingOrig + `
export const InjectedBacktick = {
  name: '注入反引號',
  render: () => (
    <>
      <p>適合 \`t1\` 的場景</p>
      <p>{'適合 \`t2\` 的場景'}</p>
      <TutorialRule title="規則" note="用 \`t3\` 標示啟用" />
      <code><span>\`t4\`</span></code>
      <code title="用 \`t5\`">x</code>
    </>
  ),
}
`
  const spec = specOrig + `
const injectedPropRows = [['variant', '2026-07-09 \`s1\` 退役']]
export const InjectedSpecBacktick = {
  name: '注入規格頁反引號',
  render: () => <p>欄位高度跟 \`s2\` 走</p>,
}
`
  writeFileSync(teachingTarget, teaching)
  writeFileSync(specTarget, spec)
  const r = runOut(fixtureRoot)
  const expected = [
    ...['`t1`', '`t2`', '`t3`', '`t4`', '`t5`'].map(sample => `tabs.principles.stories.tsx:${lineOf(teaching, sample)} ${sample}`),
    ...['`s1`', '`s2`'].map(sample => `select.anatomy.stories.tsx:${lineOf(spec, sample)} ${sample}`),
    ...oldPages.map(([page, line]) => `${page.split('/').at(-1)}:${line} \``),
  ]
  const missed = expected.filter(text => !r.stdout.includes(text))
  if (r.status !== 1 || missed.length || !r.stdout.includes('改用 <code>')) { console.error('✗ literal 反引號沒被抓', missed); ok = false }
  else console.log('✓ literal 反引號 ' + expected.length + ' 處都指名到行(教學頁五種寫法、規格頁兩種、舊版檔兩處)')

  // 讀者看不到原字、或會被渲染成程式碼的位置不算:<code> 裡的樣板字串、docs.description、argTypes description、docs.source;規格頁的 <pre> 裡可以再分層
  writeFileSync(teachingTarget, teachingOrig + `\nexport const InjectedBacktickInCode = {\n  name: '程式碼字樣不算',\n  render: () => <p><code>{'formatter={(v) => \`$\${v}\`}'}</code></p>,\n}\n`)
  writeFileSync(specTarget, specOrig + `
export const InjectedRenderedBacktick = {
  name: '文件與程式碼區塊的反引號不算',
  argTypes: { size: { description: '尺寸 \`sm\` / \`md\`' } },
  parameters: { docs: { description: { story: '欄位高度跟 \`--field-height-md\` 走' }, source: { code: 'const label = \`已移除\`' } } },
  render: () => <pre><span>\`尺寸\`</span></pre>,
}
`)
  oldPages.forEach(([page]) => unlinkSync(page))
  const green = runOut(fixtureRoot)
  if (green.status !== 0) { console.error('✗ 程式碼或文件導讀裡的反引號被誤判', green.stdout); ok = false }
  else console.log('✓ <code> / <pre>、docs.description、argTypes description、docs.source 裡的反引號不算')
} finally {
  writeFileSync(teachingTarget, teachingOrig)
  writeFileSync(specTarget, specOrig)
}

// 4) Reader-facing Autodocs 缺 component 導讀時必 FAIL。
const docsDescriptionBlock = /\n  parameters: \{\n    docs: \{\n      description: \{\n        component: [^\n]+\n      \},\n    \},\n  \},/
if (!docsDescriptionBlock.test(orig)) {
  console.error('✗ 目標檔缺 Autodocs description anchor — 注入基礎失效')
  process.exit(1)
}
try {
  writeFileSync(target, orig.replace(docsDescriptionBlock, ''))
  const code = run()
  if (code === 0) { console.error('✗ 移除 Autodocs component description 後 gate 未 FAIL'); ok = false }
  else console.log('✓ 缺 Autodocs component description 被抓(exit ' + code + ')')
} finally {
  writeFileSync(target, orig)
}

// 5) Anatomy canonical display name 必精確匹配。
const anatomyOrig = readFileSync(anatomyTarget, 'utf8')
try {
  writeFileSync(anatomyTarget, anatomyOrig.replace("name: '元件總覽'", "name: '總覽（錯誤注入）'"))
  const code = run()
  if (code === 0) { console.error('✗ anatomy canonical 顯示名漂移後 gate 未 FAIL'); ok = false }
  else console.log('✓ anatomy canonical 顯示名漂移被抓(exit ' + code + ')')
} finally {
  writeFileSync(anatomyTarget, anatomyOrig)
}

// 6) Missing canonical section 必有該 section 自己的 scoped rationale；
//    不相干的 rationale 不可當整檔 escape。
try {
  const injected = `// @anatomy-rationale:\n// ColorMatrix N/A — 注入測試的合法但不相干理由。\n${anatomyOrig}`
    .replace('export const SizeMatrix =', 'export const InjectedMissingSizeMatrix =')
  writeFileSync(anatomyTarget, injected)
  const code = run()
  if (code === 0) { console.error('✗ missing SizeMatrix 借用不相干 rationale 後 gate 未 FAIL'); ok = false }
  else console.log('✓ missing anatomy section 的 scoped rationale 規則被抓(exit ' + code + ')')
} finally {
  writeFileSync(anatomyTarget, anatomyOrig)
}

// 7) Showcase 只要求一個有代表性的 reader-facing story；不強迫 export 名為 Default。
try {
  writeFileSync(target, orig.replace('export const Default: Story =', 'export const RepresentativeBaseline: Story ='))
  const code = run()
  if (code !== 0) { console.error('✗ 非 Default 的 representative showcase 應 PASS 卻 FAIL'); ok = false }
  else console.log('✓ 非 Default 的 representative showcase 可通過')
} finally {
  writeFileSync(target, orig)
}

// 8) 完全沒有 reader-facing export 的 showcase 必 FAIL。
try {
  writeFileSync(target, orig.replace(/^export const /gm, 'const '))
  const code = run()
  if (code === 0) { console.error('✗ 空 showcase gate 未 FAIL'); ok = false }
  else console.log('✓ 空 showcase 被抓(exit ' + code + ')')
} finally {
  writeFileSync(target, orig)
}

// 9) 單一完整 integrated UsageGuidance 合法；任意 thin non-decision story 不合法。
const principlesOrig = readFileSync(principlesTarget, 'utf8')
const singleIntegrated = principlesOrig.replace(
  /^export const (?!UsageGuidance\b)/gm,
  'const ',
)
try {
  writeFileSync(principlesTarget, singleIntegrated)
  const code = run()
  if (code !== 0) { console.error('✗ 單一 integrated UsageGuidance 應 PASS 卻 FAIL'); ok = false }
  else console.log('✓ 單一 integrated UsageGuidance 可通過')
} finally {
  writeFileSync(principlesTarget, principlesOrig)
}
try {
  writeFileSync(principlesTarget, singleIntegrated.replace('export const UsageGuidance', 'export const StylingNotes'))
  const code = run()
  if (code === 0) { console.error('✗ 單一 thin non-decision principle gate 未 FAIL'); ok = false }
  else console.log('✓ 單一 thin non-decision principle 被抓(exit ' + code + ')')
} finally {
  writeFileSync(principlesTarget, principlesOrig)
}

// 10) test-only 不得與 !test/!dev 組合而從 automation surface 消失。
if (!orig.includes("tags: ['test-only']")) {
  console.error('✗ 目標檔缺 test-only probe anchor — 注入基礎失效')
  process.exit(1)
}
try {
  writeFileSync(target, orig.replace("tags: ['test-only']", "tags: ['test-only', '!test']"))
  const code = run()
  if (code === 0) { console.error('✗ test-only + !test visibility drift 未被抓'); ok = false }
  else console.log('✓ test-only + !test visibility drift 被抓(exit ' + code + ')')
} finally {
  writeFileSync(target, orig)
}

// 11) shared Autodocs filter 是 visibility contract，不可只靠每檔約定。
const previewOrig = readFileSync(previewTarget, 'utf8')
const previewFilter = "filter: (story: { tags?: string[] }) => !story.tags?.includes('test-only'),"
if (!previewOrig.includes(previewFilter)) {
  console.error('✗ shared preview 缺 test-only filter anchor — 注入基礎失效')
  process.exit(1)
}
try {
  writeFileSync(previewTarget, previewOrig.replace(previewFilter, 'filter: () => true,'))
  const code = run()
  if (code === 0) { console.error('✗ 移除 shared Autodocs test-only filter 後 gate 未 FAIL'); ok = false }
  else console.log('✓ shared Autodocs test-only filter 漂移被抓(exit ' + code + ')')
} finally {
  writeFileSync(previewTarget, previewOrig)
}

// 11a) 測試範例清單與側欄過濾:一次弄壞八處,每一處都要各自指名(訊息只會來自那一處);還原後回綠。
const probeBreaks = [
  [target, text => text.replace(/(export const DismissHoverState[\s\S]*?)tags: \['test-only'\]/, '$1tags: []'), 'DismissHoverState 是測試範例,標籤須恰好是 [\'test-only\'],現在是 []'],
  [target, text => text.replace(/(export const HoverFocusState[\s\S]*?)tags: \['test-only'\]/, "$1tags: ['test-only', 'autodocs']"), 'HoverFocusState 是測試範例,標籤須恰好是 [\'test-only\'],現在是 ["test-only","autodocs"]'],
  [target, text => text.replace('export const TooltipVisible', 'export const TooltipShown'), 'TooltipVisible 在測試範例清單裡,檔案卻沒有這一則'],
  [target, text => `${text}\nconst hiddenBase = { tags: ['!autodocs'] }\n`, '共用設定不可用 !autodocs 取代 test-only'],
  [managerTarget, text => text.replace("!item.tags?.includes('test-only')", 'true'), 'shared sidebar test-only filter missing'],
  [appTarget, text => text.replace(/^( +)title: /m, "$1tags: ['autodocs'],\n$1title: "), 'App.stories.tsx: 範本的頁不開文件頁(autodocs)'],
  [smokeTarget, text => text.replace('{allKeys.length}</span> exports', '63/63</span> exports'), 'DsImportSmoke.stories.tsx: 元件數寫死了,要取自實際匯出'],
]
const probeOriginals = new Map([target, managerTarget, appTarget, smokeTarget].map(file => [file, readFileSync(file, 'utf8')]))
try {
  for (const [file, mutate, expected] of probeBreaks) {
    const before = readFileSync(file, 'utf8')
    writeFileSync(file, mutate(before))
    if (readFileSync(file, 'utf8') === before) { console.error('✗ 注入點不見了:' + expected); process.exit(1) }
  }
  writeProbeList([...probeFiles, ...['Button/button', 'Dialog/dialog'].map(name => `packages/design-system/src/components/${name}.stories.tsx`)])
  const r = runOut(fixtureRoot)
  for (const expected of [...probeBreaks.map(([, , message]) => message), 'Dialog/dialog.stories.tsx: 測試範例清單列了這個檔,實際沒有掃到']) {
    if (r.status !== 0 && r.stdout.includes(expected)) console.log('✓ 被抓:' + expected)
    else { console.error('✗ 沒抓到:' + expected); ok = false }
  }
} finally {
  for (const [file, text] of probeOriginals) writeFileSync(file, text)
  writeProbeList([...probeFiles, 'packages/design-system/src/components/Button/button.stories.tsx'])
}
if (run() !== 0) { console.error('✗ 檔案還原後(清單仍列 Button 三則)應回綠'); ok = false }
writeProbeList(probeFiles)

// 11b) 一個 title 只能有一個 CSF 檔(2026-10-13):另開一個與 Button 展示頁同 title 的檔(裡面有一則給人看的範例,
//      其他規則都不會紅)→ 必須以「title 被兩個檔共用」紅 —— 只看 exit code 會被別條規則掩護,所以比對那一條的訊息。
const dupFile = join(fixtureRoot, 'packages/design-system/src/components/Button/button-injected-duplicate-title.stories.tsx')
const buttonTitle = orig.match(/^\s*title:\s*['"]([^'"]+)['"]/m)?.[1]
if (!buttonTitle) { console.error('✗ Button 展示檔讀不到 title — 注入基礎失效'); process.exit(1) }
try {
  writeFileSync(dupFile, `import type { Meta, StoryObj } from '@storybook/react-vite'\nconst meta: Meta = { title: '${buttonTitle}' }\nexport default meta\nexport const InjectedDuplicateTitle: StoryObj = { name: '注入的同 title 檔' }\n`)
  const r = runOut(fixtureRoot)
  const hit = (r.status ?? 1) !== 0 && /title "[^"]+" is shared by 2 CSF files/.test(r.stdout)
  if (!hit) { console.error('✗ 兩個 CSF 檔共用同一個 title 未被抓(exit ' + r.status + ')'); ok = false }
  else console.log('✓ 兩個 CSF 檔共用同一個 title 被抓(exit ' + r.status + ')')
} finally {
  try { unlinkSync(dupFile) } catch {}
}

// 11c) 複製到剪貼簿的 Toast 不得用 success(Detects 7,2026-11-26;toast.spec.md 變體表 neutral 例「已複製到剪貼簿」)。
//      紅面比對該條的訊息 + 檔名(只看 exit code 會被別條規則掩護);綠面同一位置只換變體 / 換成「另做一份」的標題 → exit 0。
const COPY_RULE = /複製到剪貼簿的 Toast 用了 success/
const copyFaces = [
  { red: true, what: "toast({ variant: 'success' }) + 複製連結", render: `<button onClick={() => toast({ variant: 'success', title: '已複製任務連結' })}>分享</button>` },
  { red: false, what: "同一則改 variant: 'neutral'", render: `<button onClick={() => toast({ variant: 'neutral', title: '已複製任務連結' })}>分享</button>` },
  { red: false, what: "「已複製一份」(另做一份,不是剪貼簿)用 success", render: `<button onClick={() => toast({ variant: 'success', title: '已複製一份' })}>建立副本</button>` },
  { red: true, what: 'done(複製類標題) 沒給變體(預設 success)', render: `<button onClick={done('已複製分享連結')}>分享</button>` },
  { red: false, what: "done(複製類標題, 'neutral')", render: `<button onClick={done('已複製分享連結', 'neutral')}>分享</button>` },
  { red: true, what: 'DemoMenu 項 { done: 複製類標題 } 沒給 doneVariant', render: `<DemoMenu items={[{ label: '複製連結', done: '已複製連結' }]}><button>更多</button></DemoMenu>` },
  { red: false, what: "DemoMenu 項加 doneVariant: 'neutral'", render: `<DemoMenu items={[{ label: '複製連結', done: '已複製連結', doneVariant: 'neutral' }]}><button>更多</button></DemoMenu>` },
]
try {
  for (const face of copyFaces) {
    writeFileSync(specTarget, specOrig + `\nexport const InjectedCopyToast = {\n  name: '注入複製類 Toast',\n  render: () => ${face.render},\n};\n`)
    const r = runOut(fixtureRoot)
    const hit = (r.status ?? 1) !== 0 && COPY_RULE.test(r.stdout) && r.stdout.includes('select.anatomy.stories.tsx')
    if (face.red && !hit) { console.error(`✗ ${face.what} 未被抓(exit ${r.status})`); ok = false }
    else if (!face.red && r.status !== 0) { console.error(`✗ ${face.what} 被誤判(exit ${r.status})`); ok = false }
    else console.log(`✓ ${face.what} → ${face.red ? '紅' : '綠'}(exit ${r.status})`)
  }
} finally {
  writeFileSync(specTarget, specOrig)
}
// 真檔兩面:把 2026-11-26 修好的那一處改回去(action-bar 的分享鈕;stories-helpers 場景元件的複製 Toast 改寫 success)→ 必紅並指名該檔
for (const { rel, from, to } of [
  { rel: 'packages/design-system/src/patterns/action-bar/action-bar.stories.tsx', from: "done('已複製分享連結', 'neutral')", to: "done('已複製分享連結')" },
  { rel: 'packages/design-system/src/stories-helpers/scene/agent-demo.tsx', from: "toast({ title: '已複製到剪貼簿' })", to: "toast({ variant: 'success', title: '已複製到剪貼簿' })" },
]) {
  const realTarget = fixtureFile(rel)
  const realOrig = readFileSync(realTarget, 'utf8')
  if (!realOrig.includes(from)) { console.error(`✗ ${rel} 缺注入錨點「${from}」— 注入基礎失效`); process.exit(1) }
  try {
    writeFileSync(realTarget, realOrig.replace(from, to))
    const r = runOut(fixtureRoot)
    const hit = (r.status ?? 1) !== 0 && COPY_RULE.test(r.stdout) && r.stdout.includes(rel)
    if (!hit) { console.error(`✗ ${rel} 改回 success 未被抓(exit ${r.status})`); ok = false }
    else console.log(`✓ ${rel} 改回 success 被抓(exit ${r.status})`)
  } finally {
    writeFileSync(realTarget, realOrig)
  }
}

// 11e) 範例的做法跟規格相反(Detects 11,BL-968)。紅面比對該條的標題、檔名與原因;綠面同一種寫法照規格 → exit 0。
const AGAINST_SPEC = /範例的做法跟規格相反/
const demoActionsTarget = fixtureFile('packages/design-system/src/stories-helpers/examples/demo-actions.tsx')
const boardMetaTarget = fixtureFile('packages/design-system/src/components/AppShell/_board-meta.tsx')
const swapOnce = (text, from, to) => {
  if (text.split(from).length !== 2) { console.error(`✗ 注入錨點「${from}」應剛好一處 — 注入基礎失效`); process.exit(1) }
  return text.replace(from, () => to)
}
const injectExample = render => text => text + `\nexport const InjectedAgainstSpec = {\n  name: '注入跟規格相反的做法',\n  render: () => ${render},\n};\n`
const mainTabs = (rule, list, labels) => `<TutorialRule ${rule}><Tabs><TabsList${list}>${labels.map(label => `<TabsTrigger value="${label}">${label}</TabsTrigger>`).join('')}</TabsList></Tabs></TutorialRule>`
const againstSpecFaces = [
  // 真檔:三處各改回修前的寫法
  { red: '加 danger={false}', file: demoActionsTarget, what: '「移到垃圾桶」的確認鈕改回紅底', edit: t => swapOnce(t, '<ConfirmAction danger={false} ', '<ConfirmAction ') },
  { red: '狀態圖示用了字的顏色', file: boardMetaTarget, what: '看板進行中圖示改回字的顏色', edit: t => swapOnce(t, "{ icon: CircleFadingCheck, colorClass: 'text-info' }", "{ icon: CircleFadingCheck, colorClass: 'text-info-text' }") },
  { red: '狀態圖示用了字的顏色', file: boardMetaTarget, what: '看板等待中圖示改回字的顏色', edit: t => swapOnce(t, "Pending: { icon: RefreshCw, colorClass: 'text-info' }", "Pending: { icon: RefreshCw, colorClass: 'text-info-text' }") },
  { red: '用 size="lg"', file: teachingTarget, what: '主功能頁籤改回小尺寸', edit: t => swapOnce(t, '<TabsList size="lg">', '<TabsList>') },
  { red: '在說明寫「沒有側欄」', file: teachingTarget, what: '主功能頁籤的說明拿掉前提', edit: t => swapOnce(t, '沒有側欄、主功能不到 3 個時', '主功能不到 3 個時') },
  { red: '主功能不到 3 個(現在 3 個', file: teachingTarget, what: '主功能頁籤加回第三個', edit: t => swapOnce(t, '<TabsTrigger value="customers">顧客</TabsTrigger>', '<TabsTrigger value="customers">顧客</TabsTrigger><TabsTrigger value="products">產品</TabsTrigger>') },
  // 合成:不經共用元件、自己寫的
  { red: '拿掉 danger', file: specTarget, what: '自己寫的「移到垃圾桶」紅底主按鈕', edit: injectExample('<Button variant="primary" danger>移到垃圾桶</Button>') },
  { red: '拿掉 danger', file: specTarget, what: '只有圖示的「移到垃圾桶」紅底主按鈕', edit: injectExample('<Button variant="primary" danger iconOnly aria-label="移到垃圾桶" />') },
  { red: '', file: specTarget, what: '救不回來的刪除用紅底主按鈕', edit: injectExample('<Button variant="primary" danger>永久刪除</Button>') },
  { red: '', file: specTarget, what: '「清空垃圾桶」的確認框用紅底', edit: injectExample('<ConfirmAction title="是否清空垃圾桶" body="清空後不可以還原。" confirmLabel="清空垃圾桶">{() => null}</ConfirmAction>') },
  { red: '', file: specTarget, what: '「刪除後無法復原」的確認框用紅底', edit: injectExample('<ConfirmAction title="是否刪除檔案" body="刪除後無法復原。" confirmLabel="刪除">{() => null}</ConfirmAction>') },
  { red: '', file: specTarget, what: '「移到垃圾桶」寫 danger={false}', edit: injectExample('<Button variant="primary" danger={false}>移到垃圾桶</Button>') },
  { red: '', file: specTarget, what: '同色淡底上的圖示用字的顏色', edit: injectExample("[{ icon: Info, colorClass: 'bg-info-subtle text-info-text' }]") },
  { red: '', file: specTarget, what: '沒有側欄、兩個主功能、大尺寸', edit: injectExample(mainTabs('title="主導覽" note="沒有側欄時"', ' size="lg"', ['訂單', '顧客'])) },
  { red: '', file: specTarget, what: '沒有教學外框、字寫在圖說裡', edit: injectExample('<><Tabs><TabsList size="lg"><TabsTrigger value="a">訂單</TabsTrigger><TabsTrigger value="b">顧客</TabsTrigger></TabsList></Tabs><ExampleCaption>沒有側欄時的主導覽。</ExampleCaption></>') },
  { red: '', file: specTarget, what: '標題是 ❌ 的反例', edit: injectExample(mainTabs('title="❌ 把網站導覽做成分頁"', '', ['訂單', '顧客', '產品'])) },
  { red: '', file: specTarget, what: '同一個對象的平行內容', edit: injectExample(mainTabs('title="專案"', '', ['總覽', '成員', '設定'])) },
]
for (const face of againstSpecFaces) {
  const prev = readFileSync(face.file, 'utf8')
  try {
    writeFileSync(face.file, face.edit(prev))
    const r = runOut(fixtureRoot)
    const line = r.stdout.split('\n').find(l => l.includes(face.file.slice(fixtureRoot.length + 1)) && face.red && l.includes(face.red))
    if (face.red && !(r.status !== 0 && AGAINST_SPEC.test(r.stdout) && line)) { console.error(`✗ ${face.what} 未被抓(exit ${r.status})`); ok = false }
    else if (!face.red && r.status !== 0) { console.error(`✗ ${face.what} 被誤判(exit ${r.status})\n${r.stdout}`); ok = false }
    else console.log(`✓ ${face.what} → ${face.red ? '紅' : '綠'}(exit ${r.status})`)
  } finally {
    writeFileSync(face.file, prev)
  }
}

// 11d) 退役的密度用字「一般密度 / 大密度」(Detects 8,2026-12-11 BL-165)。紅面比對該條訊息 + 檔名 + 行號;
//      綠面:同一處改寫成「標準 / 寬鬆」、白名單原文片段原封不動 → exit 0;白名單那一行另加一個舊用字 → 仍紅(白名單只包住原文片段)。
const DENSITY_RULE = /退役的密度用字/
const densityFaces = [
  { red: true, rel: 'packages/design-system/src/components/Field/field.spec.md', what: '規格加一句「大密度」', edit: (t) => t + '\n大密度下欄位高 40。\n' },
  { red: false, rel: 'packages/design-system/src/components/Field/field.spec.md', what: '同一句改「寬鬆密度」', edit: (t) => t + '\n寬鬆密度下欄位高 40。\n' },
  { red: true, rel: 'packages/design-system/src/components/Button/button.stories.tsx', what: 'story 字串寫「一般密度」', edit: (t) => t + "\nexport const InjectedDensityWording = {\n  name: '一般密度的按鈕',\n};\n" },
  { red: true, rel: 'packages/design-system/src/components/AppShell/_board-layout.ts', what: '元件註解改回「一般密度」(2026-12-11 修好的那一處)', edit: (t) => t.replace('鎖標準密度,見 _board-card.tsx', '鎖一般密度,見 _board-card.tsx') },
  { red: false, rel: 'packages/design-system/src/tokens/density/density.spec.md', what: '白名單的原句原封不動', edit: (t) => t },
  { red: true, rel: 'packages/design-system/src/tokens/density/density.spec.md', what: '白名單那一行另加一個「一般密度」', edit: (t) => t.replace('「大密度」字面讀起來是更擠', '「大密度」字面讀起來是更擠(一般密度另計)') },
]
for (const face of densityFaces) {
  const realTarget = fixtureFile(face.rel)
  const realOrig = readFileSync(realTarget, 'utf8')
  const edited = face.edit(realOrig)
  if (face.red && edited === realOrig) { console.error(`✗ ${face.what}:注入錨點不在 ${face.rel} — 注入基礎失效`); process.exit(1) }
  try {
    writeFileSync(realTarget, edited)
    const r = runOut(fixtureRoot)
    const hit = (r.status ?? 1) !== 0 && DENSITY_RULE.test(r.stdout) && r.stdout.includes(face.rel + ':')
    if (face.red && !hit) { console.error(`✗ ${face.what} 未被抓(exit ${r.status})`); ok = false }
    else if (!face.red && r.status !== 0) { console.error(`✗ ${face.what} 被誤判(exit ${r.status})`); ok = false }
    else console.log(`✓ ${face.what} → ${face.red ? '紅' : '綠'}(exit ${r.status})`)
  } finally {
    writeFileSync(realTarget, realOrig)
  }
}

// 11d2) story 名稱與手寫的表格捲動區(Detects 9、10;原 test-audit-story-quality.mjs,2026-12-23 併進來)。
//       每一條規則一個名稱,同一輪注入;逐條比對「檔:行「名稱」+ 哪一條」,避免另一條碰巧紅。合法的名稱另跑一輪,必須綠。
const nameFaces = [
  ['L2 階層', '內部代號(layer-code)'], ['canonical 寫法', '內部代號(canonical-leak)'], ['依 spec B 排列', '內部代號(spec-code)'],
  ['Stream B 的版面', '內部代號(stream-code)'], ['Phase 3 之後', '內部代號(phase-code)'], ['W3 規則', '內部代號(w-rule)'],
  ['Dim 12 的例子', '內部代號(dim-code)'], ['M17 規則', '內部代號(m-rule)'],
  ['Lorem ipsum 佔位文字', '佔位文字(lorem-ipsum)'], ['Hello World', '佔位文字(hello-world)'], ['Option A 與其他', '佔位文字(option-letter)'],
  ['Foo 與 Bar', '佔位文字(foo-bar)'], ['按鈕一', '佔位文字(chinese-numeric-button)'], ['Test 1', '佔位文字(test-numeric)'],
  ['Upload manager', '整個名稱只有英文'], ['Compact 版面', '夾了英文 Compact'],
  ['送出按鈕(確認 pixel 零偏)', '寫成驗證備註(paren-verify-note)'], ['低調標籤(Tag 對齊)', '寫成驗證備註(paren-element-align-note)'],
  ['欄位對齊驗證', '寫成驗證備註(qa-verify-compound)'], ['測試', '寫成驗證備註(verify-verb-name)'],
  ['items-center 置中', '塞了 CSS 術語(tailwind-class)'], ['調整 line-height', '塞了 CSS 術語(css-property)'],
]
const storyNamed = (name, i) => `\nexport const InjectedName${i} = {\n  name: '${name}',\n  render: () => <p>第 ${i} 則</p>,\n}\n`
const scrollTable = '<div className="overflow-x-auto" tabIndex={0}>{/* 說明 */}<table><tbody /></table></div>'
try {
  const showcase = orig + nameFaces.map(([name], i) => storyNamed(name, i)).join('')
  // 內部代號、佔位文字、全英文只看展示頁;夾英文、驗證備註、CSS 術語三種頁都看
  const teaching = teachingOrig + storyNamed('Compact 的說明', 0)
  const spec = specOrig + `\nconst injectedScroll = ${scrollTable}\n`
  writeFileSync(target, showcase)
  writeFileSync(teachingTarget, teaching)
  writeFileSync(specTarget, spec)
  const r = runOut(fixtureRoot)
  const expected = [
    ...nameFaces.map(([name, issue]) => `button.stories.tsx:${lineOf(showcase, `name: '${name}'`)}「${name}」${issue}`),
    `tabs.principles.stories.tsx:${lineOf(teaching, "name: 'Compact 的說明'")}「Compact 的說明」夾了英文 Compact`,
    `select.anatomy.stories.tsx:${lineOf(spec, scrollTable)}`,
  ]
  const missed = expected.filter(text => !r.stdout.includes(text))
  if (r.status !== 1 || missed.length || !r.stdout.includes('手寫捲動區包表格')) { console.error('✗ story 名稱或手寫捲動區沒被抓', missed); ok = false }
  else console.log(`✓ story 名稱 ${nameFaces.length} 條規則、教學頁夾英文、手寫捲動區包表格都指名到行`)

  const legal = ['DataTable 的批次操作', '低調 vs 實心對照', '表單驗證時機', 'Q3 營收', '從 Figma 匯入', '含 loadingText 的送出']
  writeFileSync(target, orig + legal.map(storyNamed).join(''))
  writeFileSync(teachingTarget, teachingOrig + "\nconst people = [\n  {\n    name: 'Ada Chen',\n  },\n  {\n    name: 'report.pdf',\n  },\n]\n")
  writeFileSync(specTarget, specOrig + '\nconst injectedScroll = <><ScrollArea><table><tbody /></table><ScrollBar orientation="horizontal" /></ScrollArea><div className="overflow-x-auto"><pre>x</pre></div></>\n')
  const green = runOut(fixtureRoot)
  if (green.status !== 0) { console.error('✗ 元件名、品牌、比較情境、人名與檔名資料、ScrollArea 表格被誤判', green.stdout); ok = false }
  else console.log('✓ 元件名、品牌、比較情境、人名與檔名資料、ScrollArea 表格可通過')
} finally {
  writeFileSync(target, orig)
  writeFileSync(teachingTarget, teachingOrig)
  writeFileSync(specTarget, specOrig)
}
// 真檔兩處:展示頁的第一個名稱換成佔位文字、規格頁的共用表格(DocTable,自帶 ScrollArea)換回手寫捲動區 → 都要指名到行
for (const [rel, from, to, tail] of [
  ['packages/design-system/src/patterns/action-bar/action-bar.stories.tsx', /(^export const \w+[^=\n]*=\s*\{\s*name:\s*)['"][^'"\n]+['"]/m, "$1'Lorem ipsum 佔位文字'", '「Lorem ipsum 佔位文字」佔位文字(lorem-ipsum)'],
  ['packages/design-system/src/components/Avatar/avatar.anatomy.stories.tsx', /<DocTable\b[^>]*>/, '<div className="overflow-x-auto" tabIndex={0}><table>', ''],
]) {
  const realTarget = fixtureFile(rel)
  const realOrig = readFileSync(realTarget, 'utf8')
  const edited = realOrig.replace(from, to)
  if (edited === realOrig) { console.error(`✗ ${rel} 的注入錨點沒命中 — 注入基礎失效`); process.exit(1) }
  try {
    writeFileSync(realTarget, edited)
    const r = runOut(fixtureRoot)
    const place = `${rel}:${lineOf(edited, tail ? "'Lorem ipsum 佔位文字'" : '<div className="overflow-x-auto" tabIndex={0}><table>')}${tail}`
    if (r.status !== 1 || !r.stdout.includes(place)) { console.error(`✗ ${place} 沒被抓(exit ${r.status})`); ok = false }
    else console.log(`✓ ${place} 被抓`)
  } finally {
    writeFileSync(realTarget, realOrig)
  }
}

// 11e) 在同一輪比對各條診斷，避免另一條規則碰巧出錯也讓測試通過。
const publicExamples = `
export const WithFile = { name: '附加文件', render: renderUpload, play: attachFile }
export const WithoutFile = { name: '移除文件', render: renderUpload, play: removeFile }
export const InPanel = { name: '側欄上傳', render: renderUpload, parameters: { layout: 'padded' } }
export const InPage = { name: '整頁上傳', render: renderUpload, parameters: { layout: 'fullscreen' } }
export const FirstLineMatrix = { name: '首列預覽', args: { rows: 1 } }
export const AllRows = { name: '完整預覽', args: { rows: 3 } }
export const AllSizes = { name: '附加文件', tags: ['test-only'] }
export const Small = { name: '窄版', tags: ['test-only'] }
export const Large = { name: '寬版', tags: ['test-only'] }
const upload = { ...WithFile } as const
export const Retry = { ...upload, name: '上傳重試', play: retry }
export const Centered = { ...upload, name: '置中上傳', parameters: { layout: 'centered' } }
export const InDrawer = { ...upload, name: '抽屜上傳', decorators: [drawer] }
export const Dynamic = { ...upload, ...fromContext(), name: '依權限上傳' }
export const Replace = { ...upload, name: '替換附件' }
Replace.play = replaceFile
`
try {
  writeFileSync(target, publicExamples)
  writeFileSync(principlesTarget, `
export const WhenToUse = { name: '附加文件' }
export const WhenNotToUse = { name: '何時改貼連結' }
`)
  const green = runOut(fixtureRoot)
  if (green.status !== 0) { console.error('✗ 不同參數、互動、版面或跨頁同名、隱藏測試被誤判', green.stdout); ok = false }
  else console.log('✓ 不同參數、互動、版面和跨頁同名可通過，隱藏測試不影響公開頁')

  writeFileSync(target, publicExamples + `
export const Attach = () => <Upload />
Attach.storyName = '附加文件'
export const Copy = { name: '加入附件', render: renderUpload, play: attachFile } satisfies Story
export const Rewrite = { ...WithFile, name: '選擇附件', parameters: { docs: { description: { story: '選擇文件後上傳' } } } }
export const Chained = { ...upload, name: '上傳檔案' }
export const Renamed = { ...Chained }
Renamed.storyName = '加入檔案'
export const LastWins = { play: retry, ...upload, name: '上傳到這裡' }
export const AllVariants = { name: '全部樣式' }
export const SizeMatrix = { name: '全部尺寸' }
export const StateBehavior = { name: '全部狀態' }
`)
  writeFileSync(principlesTarget, `
export const UsageGuidance = { name: '使用指引', tags: ['test-only'] }
export const WhenToUse = { name: '附加文件' }
export const WhenNotToUse = { name: '何時改貼連結', tags: ['test-only'] }
`)
  writeFileSync(anatomyTarget, anatomyOrig.replace("name: '元件總覽'", "name: '元件總覽', tags: ['test-only']"))
  const red = runOut(fixtureRoot)
  for (const diagnostic of [
    'WithFile 與 Attach 同名', 'WithFile 與 Copy 除名稱外完全相同',
    'WithFile 與 Rewrite 除名稱外完全相同', 'WithFile 與 Chained 除名稱外完全相同',
    'WithFile 與 Renamed 除名稱外完全相同', 'WithFile 與 LastWins 除名稱外完全相同',
    'button.stories.tsx: [AllVariants, SizeMatrix, StateBehavior]',
    'button.principles.stories.tsx: decision dimensions=1/2 exports=[WhenToUse]',
    'button.anatomy.stories.tsx: Overview 不可用 test-only 隱藏規格',
  ]) {
    if (red.status !== 1 || !red.stdout.includes(diagnostic)) { console.error('✗ 未抓到', diagnostic); ok = false }
    else console.log('✓', diagnostic)
  }
} finally {
  writeFileSync(target, orig)
  writeFileSync(principlesTarget, principlesOrig)
  writeFileSync(anatomyTarget, anatomyOrig)
}

// 11f) 文件介紹和排版不能製造新情境。保留引號內空白、不同的版面與互動。
const first = `export const Save = { name: '儲存', render: () => <button>確認</button> }\n`
const amended = `export const Same = {
  name: '確認儲存',
  parameters: { docs: { description: { story: '再按一次' } } },
  render: () => /* 新的說明 */ <button>確認</button>,
}\n`
const emptyInspector = "export const Inspector = { name: '元件檢閱器', render: () => null }\n"
const optionInspector = `export const Inspector = {
  name: '元件檢閱器', args: { tone: 'quiet' },
  argTypes: { tone: { options: ['normal', 'loud'] } }, render: TonePicker,
}\n`
const replaceInspector = story => anatomyOrig.replace('export const Inspector', story + 'export const OtherInspector')
  .replace("OtherInspector = {\n  name: '元件檢閱器'", "OtherInspector = {\n  name: '控制樣本'")
const missingSize = anatomyOrig.replace('export const SizeMatrix', 'export const OtherSize')
const tableOnly = emptyInspector.replace('=> null', '=> <div><table><tbody><tr><td>屬性</td></tr></tbody></table></div>')
const localRow = tableOnly.replace('<tr><td>屬性</td></tr>', '<Attribute label="名稱" />')
const rowRenderer = 'function Attribute({ label }) { return <tr><td>{label}</td></tr> }\n'
// 新增、修改、刪除都看實際匯出的欄位。註解、資料列和鄰近的 story 不能替代它。
const page = (tags, body = first) => `export default { title: 'Design System/Components/Checkout/展示', tags: [${tags}] } as const\n${body}`
const helperTarget = join(fixtureRoot, 'packages/design-system/src/stories-helpers/flow/order-flow.stories.tsx')
mkdirSync(dirname(helperTarget), { recursive: true })
const helperPage = (kind, tags) => `export default { title: 'Design System/${kind}/OrderFlow/展示' } as const\n${first.replace('render:', tags + 'render:')}`
writeFileSync(helperTarget, helperPage('Internal', "tags: ['test-only'], "))
const copy = "export const Backup = { ...Save, name: '另存' }"
const excluded = page('', first + copy).replace('tags: []', "excludeStories: ['Backup']")
const checks = [
  [target, page('', first + copy), 'Save 與 Backup 除名稱外完全相同'],
  [target, page('', first + copy.replace('...Save', '...Save, play: submit')), ''],
  [target, excluded, ''],
  [target, excluded.replace("['Backup']", "/^Backup$/"), ''],
  [target, excluded.replace("excludeStories: ['Backup']", "includeStories: ['Save']"), ''],
  [target, page("'test-only'"), 'test-only 只能標在個別測試範例'],
  [target, page("'!dev'"), 'meta 不可用 !dev 隱藏公開範例'],
  [target, page('', first.replace('render:', "tags: ['!dev'], render:")), 'Save 不可用 !dev 隱藏公開範例'],
  [target, page("'!test'", first + "export const Probe = { name: '截圖', tags: ['test-only'] }"), 'Probe 測試範例須保留直接網址與測試能力'],
  [target, page("'!dev'").replace('/Components/', '/Internal/'), ''],
  [target, page('', first + "// tags: ['!autodocs']"), ''],
  [target, page("'autodocs'", first + "const data = { description: { component: '這段示意資料並非整頁元件的導讀，不可借來補缺。' } }"), '[missing Autodocs component description]'],
  [target, page('', "export const Lost = { args: { name: '借用資料列' } }\n" + first), 'button.stories.tsx: Lost'],
  [anatomyTarget, rowRenderer + replaceInspector(localRow), 'Inspector 只有屬性表'],
  [anatomyTarget, rowRenderer.replace('{label}', '<input value={label} />') + replaceInspector(localRow), ''],
  [anatomyTarget, replaceInspector(tableOnly), 'Inspector 只有屬性表'],
  [anatomyTarget, replaceInspector(tableOnly.replace('<div>', '<div><Preview />')), ''],
  [anatomyTarget, replaceInspector(tableOnly.replace('屬性', '<button>摺疊</button>')), ''],
  [target, first + amended, 'Save 與 Same 除名稱外完全相同'],
  [target, first + amended.replace('>確認<', '>再次確認<'), ''],
  [target, first + amended.replace('docs: {', "layout: 'fullscreen', docs: {"), ''],
  [anatomyTarget, replaceInspector(emptyInspector), 'Inspector 不能只有空預覽'],
  [anatomyTarget, replaceInspector(optionInspector), 'Inspector tone 的初始值不在可選項內'],
  [anatomyTarget, replaceInspector(optionInspector.replace("'normal'", "'quiet'")), ''],
  [anatomyTarget, '// @anatomy-rationale:\n// SizeMatrix N/A —\n// ColorMatrix N/A — 此元件完全沿用外層的配色。\n' + missingSize,
    'missing SizeMatrix without scoped'],
  [anatomyTarget, '// @anatomy-rationale:\n// SizeMatrix N/A — 此範例只接受由外層提供的固定尺寸。\n' + missingSize, ''],
  // stories-helpers:整檔 test-only 又掛 Internal 才過;漏標或掛到公開群組各紅一次。
  // 字串裡有註解記號(image/*),佔位文案寫在它後面照抓;真的寫在註解裡不算
  [target, orig + "\nconst accept = 'image/*'\nconst label = '按鈕一'\n/* 說明 */\n", '按鈕一/二/三'],
  [target, orig + "\nconst accept = 'image/*'\n/* 按鈕一 */\n// 按鈕二\n", ''],
  [target, orig + "\nconst note = '配色跟頁面上的按鈕一樣，箭頭按鈕一直顯示'\n", ''],
  [helperTarget, helperPage('Internal', "tags: ['test-only'], "), ''],
  [helperTarget, helperPage('Internal', ''), 'Save 放在 stories-helpers,只供自動量測,須標 test-only'],
  [helperTarget, helperPage('Components', "tags: ['test-only'], "), 'Story title 與來源或子頁不符：Design System/Components/OrderFlow/展示'],
]
for (const [file, next, expected] of checks) {
  const prev = readFileSync(file, 'utf8')
  try {
    writeFileSync(file, next)
    const { status, stdout } = runOut(fixtureRoot)
    if (status !== (expected ? 1 : 0) || !stdout.includes(expected)) {
      console.error('✗ 規格檢閱反例未依預期判定', expected, stdout)
      ok = false
    } else console.log('✓', expected || '不同操作或合法規格可通過')
  } finally { writeFileSync(file, prev) }
}

// 11g) 同一個元件的兩則公開範例寫了同一句(Detects 12):抓整句,也抓逗號後面那半句;跨檔照抓。
//      不算:只有前半句的條件相同、測試範例、示範資料、別的元件、兩則共用同一段。
const told = (name, label, text, tag = 'DocText', tags = '') => `export const ${name} = { name: '${label}', ${tags}render: () => <div><${tag}>${text}</${tag}><input /></div> }\n`
const phone = '手機寬度下，時間欄排在月曆下面。'
const oneLine = "const Note = () => <DocText>" + phone + "</DocText>\n"
const repeats = [
  ['整句,展示對設計原則', told('Save', '選時間', '先選日期。' + phone), told('WhenToUse', '何時使用', phone, 'li'), '設計原則「何時使用」 與 展示「選時間」 寫了同一句:手機寬度下，時間欄排在月曆下面'],
  ['逗號後面那半句', told('Save', '選時間', '換成英文時，姓名在上面的排法不會變。'), told('WhenToUse', '何時使用', '語言改成英文，姓名在上面的排法不會變。', 'li'), '寫了同一句:姓名在上面的排法不會變'],
  ['文件頁描述也算', `export const Save = { name: '選時間', parameters: { docs: { description: { story: '${phone}' } } }, render: () => <input /> }\n`, told('WhenToUse', '何時使用', phone, 'li'), '寫了同一句:手機寬度下，時間欄排在月曆下面'],
  ['條件相同、結果不同', told('Save', '選時間', '圖片載入失敗或無法預覽時，改用檔案圖示。'), told('WhenToUse', '何時使用', '圖片載入失敗或無法預覽時，仍然可以下載。', 'li'), ''],
  ['測試範例', told('Save', '選時間', phone), told('WhenToUse', '何時使用', '日期不必選到幾點。', 'li') + told('Probe', '窄版', phone, 'li', "tags: ['test-only'], "), ''],
  ['示範資料', told('Save', '選時間', phone, 'TabsContent'), told('WhenToUse', '何時使用', phone, 'TabsContent'), ''],
  ['同檔共用的一段', oneLine + told('Save', '選時間', '先選日期。').replace('<input />', '<Note />') + told('Range', '選起訖', '先選起日。').replace('<input />', '<Note />'), told('WhenToUse', '何時使用', '日期不必選到幾點。', 'li'), ''],
]
const otherOrig = readFileSync(teachingTarget, 'utf8')
try {
  writeFileSync(teachingTarget, otherOrig + told('Elsewhere', '別的元件', phone))
  for (const [what, showcase, guidance, expected] of repeats) {
    writeFileSync(target, showcase)
    writeFileSync(principlesTarget, guidance + "export const WhenNotToUse = { name: '何時改貼連結' }\n")
    const { status, stdout } = runOut(fixtureRoot)
    if (status !== (expected ? 1 : 0) || !stdout.includes(expected)) { console.error('✗ 重複的句子判錯:', what, stdout); ok = false }
    else console.log('✓', expected ? '抓到重複的句子:' : '不算重複:', what)
  }
} finally {
  writeFileSync(teachingTarget, otherOrig)
  writeFileSync(target, orig)
  writeFileSync(principlesTarget, principlesOrig)
}

// 12) 暫存樣本還原後與真實全庫都必須通過。
if (run() !== 0) { console.error('✗ 暫存樣本還原後應 PASS'); ok = false }
if (runOut(repoRoot).status !== 0) { console.error('✗ 還原後應 PASS'); process.exit(1) }
console.log(ok ? '✅ meta-test PASS' : '❌ meta-test FAIL')
process.exit(ok ? 0 : 1)
