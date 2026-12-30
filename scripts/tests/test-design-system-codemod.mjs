#!/usr/bin/env node
// @implements packages/design-system/ds-canonical/references/props-naming.md#相容政策 「消費端升版讀已裝套件裡的帳本、跑 `npx qijenchen-ds-codemod upgrade`(自動改帶 `fix` 的條目」
// 消費端升版指令(packages/design-system/tools/codemods)的對照組。
// 每種 fix op(rename-prop / rename-export / rename-token / add-column-meta / replace-import / add-type-argument / remove-option-keys)一組:合成「已裝的 DS 套件」(型別 + 帳本)與用舊寫法的消費端,
// 改寫前 typecheck 必紅、改寫後必綠;歧義一組:擋下的檔逐位元不動、其他檔照改;讀不到帳本 / 版本 = 儀器失效。
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { chmodSync, cpSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { transformSync } from 'esbuild'
import { dirname, join, relative, resolve } from 'node:path'
import test from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'
import ts from 'typescript'
import { PNG } from 'pngjs'
import { extract as extractTar } from '../../node_modules/npm/node_modules/tar/dist/esm/index.js'
import {
  CodemodInstrumentError,
  UPGRADE_STAMP_FILE,
  applyCodemodProposal,
  buildRules,
  checkCodemodProposal,
  planCodemod,
  readInstalledLedger,
  resolveFromVersion,
  upgradeConsumer,
  watchList,
} from '../../packages/design-system/tools/codemods/index.mjs'
import { compareVersions, entriesBetween, ledgerShapeProblems } from '../../packages/design-system/tools/changes/ledger.mjs'
import { ACCOUNT_PATH, accountUpgrade } from '../../packages/design-system/tools/codemods/accounting.mjs'
import { readUpgradeGuide, runCodemodCli } from '../../packages/design-system/tools/codemods/cli.mjs'
import {
  applyAtomicOperations,
  compareUtf8Bytes,
  sha256,
  stableStringify,
} from '../../packages/design-system/tools/shared/safe-filesystem.mjs'

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const NPM_CLI = join(REPO_ROOT, 'node_modules/npm/bin/npm-cli.js')
const DS_DIR = 'node_modules/@qijenchen/design-system'
const SPEC = 'src/components/X/x.spec.md「做法」'

function fixture(files) {
  const root = mkdtempSync(join(tmpdir(), 'design-system-codemod-'))
  for (const [path, body] of Object.entries(files)) {
    const target = join(root, path)
    mkdirSync(dirname(target), { recursive: true })
    writeFileSync(target, body)
  }
  return root
}

const JSX_GLOBAL = 'declare global { namespace JSX { interface Element { readonly __el?: true } interface IntrinsicElements { [name: string]: unknown } } }\nexport {}\n'

/** 合成「已裝的 DS」:型別(index.d.ts)+ 帳本;version 9.9.2,帳本兩節 9.9.1 / 9.9.2 */
function installedPackage(typesDts, sections) {
  const ledger = { $comment: 'fixture', releases: sections }
  return {
    [`${DS_DIR}/package.json`]: JSON.stringify({ name: '@qijenchen/design-system', version: '9.9.2', types: 'index.d.ts' }),
    [`${DS_DIR}/index.d.ts`]: typesDts,
    [`${DS_DIR}/ds-changes.json`]: JSON.stringify(ledger),
    'src/jsx.d.ts': JSX_GLOBAL,
  }
}
const entry = (version, slug, o) => ({ id: `${version}/${slug}`, do: '照新規格改。', spec: SPEC, ...o })

function typecheck(root) {
  const files = []
  const walk = (dir) => { for (const name of readdirSync(join(root, dir))) { const rel = `${dir}/${name}`; if (lstatSync(join(root, rel)).isDirectory()) walk(rel); else if (/\.tsx?$/.test(name)) files.push(join(root, rel)) } }
  walk('src')
  const program = ts.createProgram(files, {
    strict: true, noEmit: true, jsx: ts.JsxEmit.Preserve, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler,
    target: ts.ScriptTarget.ES2022, types: [], skipLibCheck: true, baseUrl: root,
  })
  return ts.getPreEmitDiagnostics(program).map((d) => ts.flattenDiagnosticMessageText(d.messageText, ' '))
}
const installedAt = (root) => readInstalledLedger(join(root, DS_DIR))
// 合成夾具不是 git repo:改寫前的「未 commit 就拒跑」檢查另有一組 git 夾具的測試,這裡明給 force
const run = (root, extra = {}) => upgradeConsumer({ repoRoot: root, sourceRoots: ['src'], from: '9.9.0', installed: installedAt(root), force: true, ...extra })
const git = (cwd, ...args) => execFileSync('git', ['-c', 'user.name=Codemod Fixture', '-c', 'user.email=codemod@example.invalid', '-c', 'commit.gpgsign=false', ...args], { cwd, stdio: 'pipe', encoding: 'utf8' })

test('rename-prop:舊參數 typecheck 紅 → upgrade 改名並照值對照改值 → 綠,第二次跑零改動', () => {
  const root = fixture({
    ...installedPackage(`export declare function DataTable(props: { maxHeight?: number | 'none' | '100%' }): JSX.Element
export declare function Button(props: { width?: 'fill' | 'hug'; children?: unknown }): JSX.Element
export declare function Rating(props: { size?: 'sm' | 'md' }): JSX.Element
`, {
      '9.9.1': { changes: [
        entry('9.9.1', 'rating-xs', { surface: 'prop', target: 'RatingProps.size', change: 'narrowed', fix: { op: 'rename-prop', components: ['Rating'], from: 'size', to: 'size', values: { xs: 'sm' } } }),
      ] },
      '9.9.2': { changes: [
        entry('9.9.2', 'height', { surface: 'prop', target: 'DataTableProps.height', change: 'renamed', to: 'DataTableProps.maxHeight', fix: { op: 'rename-prop', components: ['DataTable'], from: 'height', to: 'maxHeight', values: { auto: 'none', '100%': '100%' }, pxToNumber: true } }),
        entry('9.9.2', 'fullWidth', { surface: 'prop', target: 'ButtonProps.fullWidth', change: 'renamed', to: 'ButtonProps.width', fix: { op: 'rename-prop', components: ['Button'], from: 'fullWidth', to: 'width', values: { true: 'fill', false: 'hug' } } }),
      ] },
    }),
    'src/app.tsx': `import { Button, DataTable, Rating as Stars } from '@qijenchen/design-system'
export const A = () => <DataTable height="auto" />
export const B = () => <DataTable height="400px" />
export const C = () => <DataTable height={"100%"} />
export const D = () => <Button fullWidth>送出</Button>
export const E = () => <Button fullWidth={false}>取消</Button>
export const F = () => <Stars size="xs" />
export const G = () => <Stars size="md" />
`,
  })
  assert.ok(typecheck(root).length >= 6, `改寫前必紅:${typecheck(root).join(' | ')}`)
  const { proposal, applied } = run(root)
  assert.equal(applied, true)
  assert.equal(proposal.blockers.length, 0)
  const after = readFileSync(join(root, 'src/app.tsx'), 'utf8')
  for (const needle of ['<DataTable maxHeight="none" />', '<DataTable maxHeight={400} />', '<DataTable maxHeight="100%" />', '<Button width="fill">', '<Button width="hug">', '<Stars size="sm" />', '<Stars size="md" />']) assert.ok(after.includes(needle), `改寫後應含 ${needle}:\n${after}`)
  assert.deepEqual(typecheck(root), [], '改寫後必綠')
  assert.equal(checkCodemodProposal({ repoRoot: root, proposal }).state, 'applied')
  const second = run(root)
  assert.equal(second.proposal.files.length, 0, '第二次跑零改動(冪等)')
})

test('rename-export:沒別名的 import 連同檔內引用一起改、別名 import 只改來源名、namespace 存取改屬性名 → typecheck 紅 → 綠', () => {
  const root = fixture({
    ...installedPackage(`export declare function evaluateTree(tree: unknown, row: unknown): boolean
export declare const ui: { evaluateTree: typeof evaluateTree }
`, {
      '9.9.2': { changes: [entry('9.9.2', 'match', { surface: 'export', target: 'legacyMatch', change: 'renamed', to: 'evaluateTree', fix: { op: 'rename-export', from: 'legacyMatch', to: 'evaluateTree' } })] },
    }),
    'src/direct.ts': `import { legacyMatch } from '@qijenchen/design-system'\nexport const ok = legacyMatch({}, {}) && [legacyMatch].length > 0\n`,
    'src/alias.ts': `import { legacyMatch as match } from '@qijenchen/design-system'\nexport const ok = match({}, {})\n`,
    'src/namespace.ts': `import * as DS from '@qijenchen/design-system'\nexport const ok = DS.legacyMatch({}, {})\n`,
  })
  assert.ok(typecheck(root).length >= 3, `改寫前必紅:${typecheck(root).join(' | ')}`)
  run(root)
  assert.equal(readFileSync(join(root, 'src/direct.ts'), 'utf8'), `import { evaluateTree } from '@qijenchen/design-system'\nexport const ok = evaluateTree({}, {}) && [evaluateTree].length > 0\n`)
  assert.match(readFileSync(join(root, 'src/alias.ts'), 'utf8'), /import \{ evaluateTree as match \}/)
  assert.match(readFileSync(join(root, 'src/namespace.ts'), 'utf8'), /DS\.evaluateTree\(/)
  assert.deepEqual(typecheck(root), [], '改寫後必綠')
})

test('rename-token:同一節的改名同時生效不串接(sm→md、xs→sm)、CSS 與 class 一起改 → typecheck 紅 → 綠', () => {
  const root = fixture({
    ...installedPackage(`export type RadiusToken = '--radius-sm' | '--radius-md'
export declare function cssVar(name: RadiusToken): string
`, {
      '9.9.2': { changes: [
        entry('9.9.2', 'radius-xs', { surface: 'token', target: '--radius-xs', change: 'renamed', to: '--radius-sm', fix: { op: 'rename-token', from: '--radius-xs', to: '--radius-sm', classes: { prefixes: ['rounded', 'rounded-t'], from: 'xs', to: 'sm' } } }),
        entry('9.9.2', 'radius-sm', { surface: 'token', target: '--radius-sm', change: 'behavior', fix: { op: 'rename-token', from: '--radius-sm', to: '--radius-md', classes: { prefixes: ['rounded', 'rounded-t'], from: 'sm', to: 'md' } } }),
      ] },
    }),
    'src/tokens.ts': `import { cssVar } from '@qijenchen/design-system'\nexport const small = cssVar('--radius-xs')\nexport const old4 = cssVar('--radius-sm')\nexport const cls = 'rounded-xs hover:rounded-t-sm rounded-sm-ish'\n`,
    'src/app.css': '.a { border-radius: var(--radius-xs); }\n.b { border-radius: var(--radius-sm); }\n',
  })
  // 改寫前:'--radius-xs' 不在型別允許集合 → 紅
  assert.ok(typecheck(root).length >= 1, `改寫前必紅:${typecheck(root).join(' | ')}`)
  run(root)
  assert.equal(readFileSync(join(root, 'src/tokens.ts'), 'utf8'), `import { cssVar } from '@qijenchen/design-system'\nexport const small = cssVar('--radius-sm')\nexport const old4 = cssVar('--radius-md')\nexport const cls = 'rounded-sm hover:rounded-t-md rounded-sm-ish'\n`)
  assert.equal(readFileSync(join(root, 'src/app.css'), 'utf8'), '.a { border-radius: var(--radius-sm); }\n.b { border-radius: var(--radius-md); }\n')
  assert.deepEqual(typecheck(root), [], '改寫後必綠')
})

test('歧義擋下不改:動態值、新舊參數並存、新名字已存在 → 那幾個檔逐位元不動並列在報告;其他檔照改', () => {
  const root = fixture({
    ...installedPackage(`export declare function DataTable(props: { maxHeight?: number | 'none' }): JSX.Element
export declare function evaluateTree(): boolean
`, {
      '9.9.2': { changes: [
        entry('9.9.2', 'height', { surface: 'prop', target: 'DataTableProps.height', change: 'renamed', to: 'DataTableProps.maxHeight', fix: { op: 'rename-prop', components: ['DataTable'], from: 'height', to: 'maxHeight', values: { auto: 'none' }, pxToNumber: true } }),
        entry('9.9.2', 'match', { surface: 'export', target: 'legacyMatch', change: 'renamed', to: 'evaluateTree', fix: { op: 'rename-export', from: 'legacyMatch', to: 'evaluateTree' } }),
      ] },
    }),
    'src/dynamic.tsx': `import { DataTable } from '@qijenchen/design-system'\nexport const A = ({ h }: { h: string }) => <DataTable height={h} />\n`,
    'src/both.tsx': `import { DataTable } from '@qijenchen/design-system'\nexport const A = () => <DataTable height="auto" maxHeight={3} />\n`,
    'src/unmapped.tsx': `import { DataTable } from '@qijenchen/design-system'\nexport const A = () => <DataTable height="50vh" />\n`,
    'src/clash.ts': `import { legacyMatch } from '@qijenchen/design-system'\nconst evaluateTree = 1\nexport const ok = legacyMatch() && evaluateTree\n`,
    'src/clean.tsx': `import { DataTable } from '@qijenchen/design-system'\nexport const A = () => <DataTable height="auto" />\n`,
  })
  const before = Object.fromEntries(['dynamic.tsx', 'both.tsx', 'unmapped.tsx', 'clash.ts'].map((f) => [f, readFileSync(join(root, 'src', f))]))
  const { proposal, report } = run(root)
  assert.deepEqual([...new Set(proposal.blockers.map((b) => b.path))].sort(), ['src/both.tsx', 'src/clash.ts', 'src/dynamic.tsx', 'src/unmapped.tsx'])
  for (const [f, bytes] of Object.entries(before)) assert.deepEqual(readFileSync(join(root, 'src', f)), bytes, `${f} 有歧義,必須逐位元不動`)
  assert.equal(readFileSync(join(root, 'src/clean.tsx'), 'utf8'), `import { DataTable } from '@qijenchen/design-system'\nexport const A = () => <DataTable maxHeight="none" />\n`)
  assert.match(report, /## 擋下沒改\(有歧義,\d+ 處/)
  assert.match(report, /src\/dynamic\.tsx:2/)
})

test('跨節串接(A→B、B→C ⇒ A→C)、勘誤蓋過舊條目的 fix、剩下的條目列出 檔:行 / 做法 / 規格', () => {
  const root = fixture({
    ...installedPackage(`export declare function Tag(props: { removeAriaLabel?: string; tone?: 'a' }): JSX.Element
export declare function DialogContent(props: { width?: number }): JSX.Element
`, {
      '9.9.1': { changes: [
        entry('9.9.1', 'dismiss', { surface: 'prop', target: 'TagProps.dismissLabel', change: 'renamed', to: 'TagProps.closeLabel', fix: { op: 'rename-prop', components: ['Tag'], from: 'dismissLabel', to: 'closeLabel' } }),
        entry('9.9.1', 'typo', { surface: 'prop', target: 'TagProps.color', change: 'renamed', to: 'TagProps.tone', fix: { op: 'rename-prop', components: ['Tag'], from: 'color', to: 'toneTypo' } }),
      ] },
      '9.9.2': {
        changes: [
          entry('9.9.2', 'close', { surface: 'prop', target: 'TagProps.closeLabel', change: 'renamed', to: 'TagProps.removeAriaLabel', fix: { op: 'rename-prop', components: ['Tag'], from: 'closeLabel', to: 'removeAriaLabel' } }),
          entry('9.9.2', 'dialog-width', { surface: 'default', target: 'DialogContent.width', change: 'behavior', do: '沒傳 width 的對話框預設寬變了。', spec: SPEC }),
        ],
        errata: [{ supersedes: '9.9.1/typo', fix: { op: 'rename-prop', components: ['Tag'], from: 'color', to: 'tone' } }],
      },
    }),
    'src/app.tsx': `import { Tag, DialogContent } from '@qijenchen/design-system'\nexport const A = () => <Tag dismissLabel="x" color="a" />\nexport const B = () => <DialogContent />\n`,
  })
  assert.ok(typecheck(root).length >= 1, `改寫前必紅:${typecheck(root).join(' | ')}`)
  const { report } = run(root)
  assert.equal(readFileSync(join(root, 'src/app.tsx'), 'utf8'), `import { Tag, DialogContent } from '@qijenchen/design-system'\nexport const A = () => <Tag removeAriaLabel="x" tone="a" />\nexport const B = () => <DialogContent />\n`)
  assert.deepEqual(typecheck(root), [])
  // Dialog 的 default 條目:沒傳 width 的使用處要列出(檔:行),附做法與 node_modules 裡的規格段落
  assert.match(report, /### `9\.9\.2\/dialog-width` 行為 `DialogContent\.width`/)
  assert.match(report, /- `src\/app\.tsx`:3 —— <DialogContent>\(沒傳 width\)/)
  assert.match(report, /規格:node_modules\/@qijenchen\/design-system\/src\/components\/X\/x\.spec\.md「做法」/)
  assert.match(report, /勘誤已套用:`9\.9\.1\/typo`\(9\.9\.2\)/)
})

// add-column-meta(2026-12-04 BL-168 (2):跟內容長的表的文字欄補 wrap: true,畫面才不變)—— 輸入 / 輸出 + 改不到的逐筆列出
const WRAP_FIX = { op: 'add-column-meta', components: ['DataTable'], columnsProp: 'columns', when: { prop: 'rowHeight', value: 'hug' },
  types: { string: {}, title: { skipIf: ['onRowOpen'], reviewIf: ['getRowHref'] } }, key: 'wrap', value: true }
test('add-column-meta:追得到的 hug 表文字欄補 wrap: true(字面陣列 / useMemo / 展開 / columnHelper / 同名不同函式);追不到、共用、export、動態的逐筆列出不改;第二次跑零改動', () => {
  const root = fixture({
    ...installedPackage('export declare function DataTable(props: Record<string, unknown>): JSX.Element\nexport declare function createColumnHelper<T>(): any\n', {
      '9.9.2': { changes: [entry('9.9.2', 'wrap', { surface: 'behavior', target: 'DataTable', change: 'behavior', do: '跟內容長的表,要換行的文字欄補 wrap: true。', fix: WRAP_FIX })] },
    }),
    'src/shared.ts': "export const importedCols = [{ accessorKey: 'a', meta: { type: 'string' } }]\n",
    'src/app.tsx': `import * as React from 'react'
import { DataTable, createColumnHelper } from '@qijenchen/design-system'
import { importedCols } from './shared'
const h = createColumnHelper<{ a: string }>()
const base = [h.accessor('a', { header: 'A', meta: { type: 'string', width: 100 } })]
const hugOnly = [...base, { accessorKey: 'b', meta: { type: 'number' } }]
const shared = [{ accessorKey: 's', meta: { type: 'string' } }]
export const exported = [{ accessorKey: 'e', meta: { type: 'string' } }]
export function One() {
  const cols = React.useMemo(() => {
    return [
      { accessorKey: 'n', meta: { type: 'string', editable: true } },
      { accessorKey: 't', meta: { type: 'title' } },
      { accessorKey: 'o', meta: { type: 'title', onRowOpen: () => {} } },
      { accessorKey: 'h', meta: { type: 'title', getRowHref: () => '/x' } },
      { accessorKey: 'w', meta: { type: 'string', wrap: true } },
      { accessorKey: 'f', meta: { type: 'string', wrap: false } },
      { accessorKey: 'd', meta: { type: 'date' } },
    ]
  }, [])
  return <DataTable columns={cols} rowHeight="hug" />
}
export function Two() {
  const cols = [{ accessorKey: 'x', meta: { type: 'string' } }]
  return <DataTable columns={cols} />
}
export const A = () => <DataTable columns={hugOnly} rowHeight="hug" />
export const B = () => <DataTable columns={shared} rowHeight="hug" />
export const C = () => <DataTable columns={shared} />
export const D = () => <DataTable columns={exported} rowHeight="hug" />
export const E = () => <DataTable columns={importedCols} rowHeight="hug" />
export const F = () => <DataTable columns={['a'].map((k) => ({ accessorKey: k, meta: { type: 'string' } }))} rowHeight="hug" />
export const G = ({ hug }: { hug: boolean }) => <DataTable columns={hugOnly} rowHeight={hug ? 'hug' : undefined} />
export const H = () => <DataTable columns={[{ accessorKey: 'i', meta: { type: 'string' } }]} rowHeight="hug" />
`,
  })
  const { proposal, report } = run(root)
  const after = readFileSync(join(root, 'src/app.tsx'), 'utf8')
  // base 經由 hugOnly 的展開給 A(hug)與 G(rowHeight 動態)用 → 追得到但不能確定每一張都是 hug,列出不改
  assert.ok(after.includes("h.accessor('a', { header: 'A', meta: { type: 'string', width: 100 } })"), `base 也被動態 rowHeight 的 G 用到,不得改:\n${after}`)
  for (const needle of [
    "{ accessorKey: 'n', meta: { type: 'string', wrap: true, editable: true } }",
    "{ accessorKey: 't', meta: { type: 'title', wrap: true } }",
    "{ accessorKey: 'o', meta: { type: 'title', onRowOpen: () => {} } }",
    "{ accessorKey: 'h', meta: { type: 'title', getRowHref: () => '/x' } }",
    "{ accessorKey: 'w', meta: { type: 'string', wrap: true } }",
    "{ accessorKey: 'f', meta: { type: 'string', wrap: false } }",
    "{ accessorKey: 'd', meta: { type: 'date' } }",
    "const cols = [{ accessorKey: 'x', meta: { type: 'string' } }]",
    "const shared = [{ accessorKey: 's', meta: { type: 'string' } }]",
    "export const exported = [{ accessorKey: 'e', meta: { type: 'string' } }]",
    "columns={[{ accessorKey: 'i', meta: { type: 'string', wrap: true } }]} rowHeight=\"hug\"",
  ]) assert.ok(after.includes(needle), `改寫後應含 ${needle}:\n${after}`)
  assert.equal(proposal.files.length, 1)
  assert.equal(proposal.files[0].edits.length, 3, '只改 n、t、i 三欄')
  assert.equal(proposal.blockers.length, 0, '列出的不擋同檔其他改寫')
  const notes = proposal.sites.map((s) => `${s.line}|${s.note}`)
  const expectSite = (line, pattern) => assert.ok(notes.some((n) => n.startsWith(`${line}|`) && pattern.test(n)), `第 ${line} 行應列出 ${pattern}:\n${notes.join('\n')}`)
  expectSite(5, /base.*也用在:第 33 行的 <DataTable>\(rowHeight 是動態值\)/)
  expectSite(15, /getRowHref.*要人工判斷/)
  expectSite(17, /已經寫了 meta\.wrap\(wrap: false\)/)
  expectSite(7, /shared.*第 29 行的 <DataTable>\(不是 rowHeight="hug"\)/)
  expectSite(8, /exported.*export 出去/)
  expectSite(31, /importedCols 從別的檔 import/)
  expectSite(32, /執行時才組出來/)
  expectSite(33, /rowHeight 是動態值/)
  assert.equal(proposal.sites.length, 8, `列出的地方正好 8 處:\n${notes.join('\n')}`)
  assert.equal(readFileSync(join(root, 'src/shared.ts'), 'utf8'), "export const importedCols = [{ accessorKey: 'a', meta: { type: 'string' } }]\n", '別的檔不追、不改')
  assert.match(report, /`9\.9\.2\/wrap` 行為 `DataTable`:已自動改 3 處;要人工處理 \/ 確認 8 處/)
  assert.match(report, /column-meta:9\.9\.2\/wrap:`type: 'string'` → `type: 'string', wrap: true`/)
  const second = run(root)
  assert.equal(second.proposal.files.length, 0, '第二次跑零改動(冪等)')
})

test('add-column-meta 的帳本形狀:缺欄位、types 形狀錯、不認得的鍵都指名', () => {
  const problems = (fix) => ledgerShapeProblems({ releases: { '9.9.2': { changes: [entry('9.9.2', 'w', { surface: 'behavior', target: 'DataTable', change: 'behavior', fix })] } } })
  assert.deepEqual(problems(WRAP_FIX), [])
  assert.ok(problems({ ...WRAP_FIX, components: [] }).some((p) => p.includes('components')))
  assert.ok(problems({ ...WRAP_FIX, when: { prop: 'rowHeight' } }).some((p) => p.includes('when')))
  assert.ok(problems({ ...WRAP_FIX, types: { title: { skipIf: 'onRowOpen' } } }).some((p) => p.includes('types.title')))
  assert.ok(problems({ ...WRAP_FIX, value: { a: 1 } }).some((p) => p.includes('value')))
  assert.ok(problems({ ...WRAP_FIX, from: 'x' }).some((p) => p.includes('不認得 fix.from')))
})

// 外部套件換版(2026-12-13 BL-011:TanStack Table 8 → 9)—— 消費端照 v8 寫的三種寫法:從 TanStack import createColumnHelper、
// ColumnDef<Row> 少了功能集合參數、tableOptions 傳了 v9 已刪的 getXRowModel。改寫前 typecheck 必紅、改寫後必綠、第二次跑零改動。
const TANSTACK_V9_DTS = `export interface TableFeatures { readonly __features?: true }
export interface ColumnDef<TFeatures extends TableFeatures, TData, TValue = unknown> { readonly __f?: TFeatures; readonly __d?: TData; readonly __v?: TValue; header?: string }
export declare function createColumnHelper<TFeatures extends TableFeatures, TData>(): unknown
export type SortingState = Array<{ id: string; desc: boolean }>
`
const DS_V9_DTS = `import type { ColumnDef, TableFeatures } from '@tanstack/react-table'
export type DataTableFeatures = TableFeatures & { readonly __ds?: true }
export declare function createDataTableColumnHelper<TData>(): { accessor: <K extends keyof TData & string>(key: K, def?: { header?: string }) => ColumnDef<DataTableFeatures, TData, TData[K]> }
export declare function DataTable<TData>(props: { data: TData[]; columns: Array<ColumnDef<DataTableFeatures, TData, any>>; tableOptions?: { enableSorting?: boolean } }): JSX.Element
`
const TANSTACK_FIXES = [
  { op: 'replace-import', module: '@tanstack/react-table', from: 'createColumnHelper', to: 'createDataTableColumnHelper' },
  { op: 'add-type-argument', module: '@tanstack/react-table', type: 'ColumnDef', argument: 'DataTableFeatures', counts: [1, 2] },
  { op: 'remove-option-keys', components: ['DataTable'], prop: 'tableOptions', keys: ['getCoreRowModel', 'getFilteredRowModel', 'getSortedRowModel', 'getExpandedRowModel'], module: '@tanstack/react-table' },
]
const tanstackPackage = (sections) => ({
  ...installedPackage(DS_V9_DTS, sections),
  'node_modules/@tanstack/react-table/package.json': JSON.stringify({ name: '@tanstack/react-table', version: '9.3.1', types: 'index.d.ts' }),
  'node_modules/@tanstack/react-table/index.d.ts': TANSTACK_V9_DTS,
})
// 第一條宣告 DS 換了 @tanstack/react-table 的大版(跟真帳本一樣只宣告在一條上;升版指令只認這個宣告)
const tanstackSections = () => ({ '9.9.2': { changes: TANSTACK_FIXES.map((fix, i) => entry('9.9.2', `tanstack-v9-${i}`, {
  surface: 'type', target: ['DataTableColumnDef', 'DataTableColumnDef', 'DataTableProps.tableOptions'][i], change: 'narrowed', fix,
  ...(i === 0 ? { externalMajors: ['@tanstack/react-table'] } : {}),
})) } })

test('replace-import / add-type-argument / remove-option-keys:TanStack v8 寫法 typecheck 紅 → upgrade 換 DS 出口、補功能集合參數、拿掉已刪的列模型 → 綠,第二次跑零改動', () => {
  const root = fixture({
    ...tanstackPackage(tanstackSections()),
    'src/table.tsx': `import { createColumnHelper, getFilteredRowModel, getSortedRowModel, type ColumnDef, type SortingState } from '@tanstack/react-table'
import { DataTable } from '@qijenchen/design-system'
type Row = { id: string; title: string }
const col = createColumnHelper<Row>()
export const columns = [col.accessor('title', { header: '標題' })]
export const extra: ColumnDef<Row>[] = []
export const sorted: SortingState = []
export const View = ({ rows }: { rows: Row[] }) => <DataTable data={rows} columns={columns} tableOptions={{ enableSorting: true, getFilteredRowModel: getFilteredRowModel(), getSortedRowModel: getSortedRowModel() }} />
`,
    'src/aliased.tsx': `import { createColumnHelper as helper } from '@tanstack/react-table'
import type * as TT from '@tanstack/react-table'
type Task = { key: string }
export const h = helper<Task>()
export type TaskColumn = TT.ColumnDef<Task, string>
export type Already = TT.ColumnDef<TT.TableFeatures, Task, string>
`,
  })
  const before = typecheck(root)
  assert.ok(before.length >= 5, `改寫前必紅:${before.join(' | ')}`)
  const { proposal, applied } = run(root)
  assert.equal(applied, true)
  assert.deepEqual(proposal.blockers, [])
  assert.equal(readFileSync(join(root, 'src/table.tsx'), 'utf8'), `import { type ColumnDef, type SortingState } from '@tanstack/react-table'
import { DataTable, createDataTableColumnHelper, type DataTableFeatures } from '@qijenchen/design-system'
type Row = { id: string; title: string }
const col = createDataTableColumnHelper<Row>()
export const columns = [col.accessor('title', { header: '標題' })]
export const extra: ColumnDef<DataTableFeatures, Row>[] = []
export const sorted: SortingState = []
export const View = ({ rows }: { rows: Row[] }) => <DataTable data={rows} columns={columns} tableOptions={{ enableSorting: true }} />
`)
  assert.equal(readFileSync(join(root, 'src/aliased.tsx'), 'utf8'), `import type * as TT from '@tanstack/react-table'
import { createDataTableColumnHelper as helper, type DataTableFeatures } from '@qijenchen/design-system'
type Task = { key: string }
export const h = helper<Task>()
export type TaskColumn = TT.ColumnDef<DataTableFeatures, Task, string>
export type Already = TT.ColumnDef<TT.TableFeatures, Task, string>
`, '別名 import 只換來源、不改檔內名字;已經是三個型別參數的不動;沒有 DS import 時新增一行')
  assert.deepEqual(typecheck(root), [], '改寫後必綠')
  assert.equal(checkCodemodProposal({ repoRoot: root, proposal }).state, 'applied')
  const second = run(root)
  assert.equal(second.proposal.files.length, 0, '第二次跑零改動(冪等)')
})

test('外部套件換版的歧義:本檔已有同名的東西 → 整檔不動;tableOptions 不是字面物件 / 有展開 → 列出要人工確認、同檔其他改寫照做', () => {
  const root = fixture({
    ...tanstackPackage(tanstackSections()),
    'src/clash.tsx': `import { createColumnHelper } from '@tanstack/react-table'
const createDataTableColumnHelper = 1
export const h = createColumnHelper<{ a: string }>()
export const n = createDataTableColumnHelper
`,
    'src/dynamic.tsx': `import { getFilteredRowModel, type ColumnDef } from '@tanstack/react-table'
import { DataTable } from '@qijenchen/design-system'
type Row = { a: string }
const options = { getFilteredRowModel: getFilteredRowModel() }
export const cols: ColumnDef<Row>[] = []
export const A = ({ rows }: { rows: Row[] }) => <DataTable data={rows} columns={cols} tableOptions={options} />
export const B = ({ rows }: { rows: Row[] }) => <DataTable data={rows} columns={cols} tableOptions={{ ...options, getSortedRowModel: undefined }} />
`,
  })
  const clashBefore = readFileSync(join(root, 'src/clash.tsx'))
  const { proposal } = run(root)
  assert.ok(proposal.blockers.some((b) => b.path === 'src/clash.tsx' && /createDataTableColumnHelper already exists/.test(b.message)), JSON.stringify(proposal.blockers))
  assert.ok(readFileSync(join(root, 'src/clash.tsx')).equals(clashBefore), '擋下的檔逐位元不動')
  const dynamic = readFileSync(join(root, 'src/dynamic.tsx'), 'utf8')
  assert.ok(dynamic.includes('const options = { getFilteredRowModel: getFilteredRowModel() }'), '不是字面物件的不改')
  assert.ok(dynamic.includes("import { getFilteredRowModel, type ColumnDef } from '@tanstack/react-table'"), '還有人用的 import 不拿掉')
  assert.ok(dynamic.includes('tableOptions={{ ...options }}'), '字面物件裡的已刪鍵照拿掉')
  assert.ok(dynamic.includes('ColumnDef<DataTableFeatures, Row>[]'), '同檔的型別參數照補')
  const notes = proposal.sites.filter((s) => s.path === 'src/dynamic.tsx').map((s) => `${s.line}|${s.note}`)
  assert.ok(notes.some((n) => n.startsWith('6|') && /不是字面物件/.test(n)), notes.join('\n'))
  assert.ok(notes.some((n) => n.startsWith('7|') && /展開/.test(n)), notes.join('\n'))
})

test('外部套件換版的帳本形狀:module 不得是 DS 自己、counts 要是正整數、不認得的鍵都指名', () => {
  const problems = (fix) => ledgerShapeProblems({ releases: { '9.9.2': { changes: [entry('9.9.2', 'x', { surface: 'type', target: 'DataTableColumnDef', change: 'narrowed', fix })] } } })
  for (const fix of TANSTACK_FIXES) assert.deepEqual(problems(fix), [], fix.op)
  assert.ok(problems({ ...TANSTACK_FIXES[0], module: '@qijenchen/design-system' }).some((p) => p.includes('module')))
  assert.ok(problems({ ...TANSTACK_FIXES[0], to: 'not an identifier' }).some((p) => p.includes('to')))
  assert.ok(problems({ ...TANSTACK_FIXES[1], counts: [0] }).some((p) => p.includes('counts')))
  assert.ok(problems({ ...TANSTACK_FIXES[1], extra: 1 }).some((p) => p.includes('fix.extra')))
  assert.ok(problems({ ...TANSTACK_FIXES[2], keys: [] }).some((p) => p.includes('keys')))
  assert.ok(problems({ ...TANSTACK_FIXES[2], components: ['dataTable'] }).some((p) => p.includes('components')))
})

test('儀器失效:讀不到帳本 / 版本不是 semver / 讀不出升版前的版本,一律丟 CodemodInstrumentError(不當成沒有要改的)', () => {
  const root = fixture({ ...installedPackage('export {}\n', { '9.9.2': { changes: [] } }), 'src/a.ts': 'export const a = 1\n' })
  unlinkSync(join(root, DS_DIR, 'ds-changes.json'))
  assert.throws(() => readInstalledLedger(join(root, DS_DIR)), CodemodInstrumentError)
  const bad = fixture({ [`${DS_DIR}/package.json`]: JSON.stringify({ name: '@qijenchen/design-system', version: 'latest' }), [`${DS_DIR}/ds-changes.json`]: '{"releases":{}}' })
  assert.throws(() => readInstalledLedger(join(bad, DS_DIR)), CodemodInstrumentError)
  const noGit = () => null
  assert.throws(() => resolveFromVersion({ repoRoot: root, installed: '9.9.2', readGit: noGit }), CodemodInstrumentError)
  const headSays = (v) => (_, args) => (args[1] === 'HEAD:package.json' ? JSON.stringify({ dependencies: { '@qijenchen/design-system': v } }) : JSON.stringify({ dependencies: { '@qijenchen/design-system': '9.9.0' } }))
  assert.equal(resolveFromVersion({ repoRoot: root, installed: '9.9.2', readGit: headSays('9.9.1') }), '9.9.1', '沒給 --from:讀 HEAD 宣告的舊版')
  assert.equal(resolveFromVersion({ repoRoot: root, installed: '9.9.2', readGit: headSays('9.9.2') }), '9.9.2', 'HEAD 已經是新版 = 這次升版已 commit,不再往 main 找舊版(否則重套)')
  assert.throws(() => resolveFromVersion({ repoRoot: root, from: '9.9.3', installed: '9.9.2' }), CodemodInstrumentError)
})

test('proposal digest、規劃後被動過的檔、mode 改變、symbolic link、交易鎖都擋下', () => {
  const pkg = installedPackage('export declare function Input(props: { width?: "hug" }): JSX.Element\n', {
    '9.9.2': { changes: [entry('9.9.2', 'auto', { surface: 'prop', target: 'InputProps.autoWidth', change: 'renamed', to: 'InputProps.width', fix: { op: 'rename-prop', components: ['Input'], from: 'autoWidth', to: 'width', values: { true: 'hug' } } })] },
  })
  const source = `import { Input } from '@qijenchen/design-system'\nexport const A = () => <Input autoWidth />\n`
  const root = fixture({ ...pkg, 'src/a.tsx': source })
  const plan = () => planCodemod({ repoRoot: root, sourceRoots: ['src'], from: '9.9.0', installed: installedAt(root) })
  const proposal = plan()
  const forged = structuredClone(proposal)
  forged.files[0].edits[0].to = 'forged'
  assert.throws(() => checkCodemodProposal({ repoRoot: root, proposal: forged }), /digest is invalid/)
  writeFileSync(join(root, 'src/a.tsx'), `${source}// concurrent\n`)
  assert.throws(() => applyCodemodProposal({ repoRoot: root, proposal, expectedProposalDigest: proposal.proposalDigest }), /neither the before nor after image/)
  writeFileSync(join(root, 'src/a.tsx'), source)
  writeFileSync(join(root, 'src/new.ts'), 'export const rogue = true\n')
  assert.throws(() => checkCodemodProposal({ repoRoot: root, proposal }), /gained, lost, or renamed/)
  unlinkSync(join(root, 'src/new.ts'))
  chmodSync(join(root, 'src/a.tsx'), 0o700)
  assert.throws(() => applyCodemodProposal({ repoRoot: root, proposal, expectedProposalDigest: proposal.proposalDigest }), /mode changed/)
  chmodSync(join(root, 'src/a.tsx'), proposal.inventory[0].mode)
  writeFileSync(join(root, '.qijenchen-ds-codemod.lock'), 'first-writer\n')
  assert.throws(() => applyCodemodProposal({ repoRoot: root, proposal, expectedProposalDigest: proposal.proposalDigest }), /another tool transaction is active/)
  assert.equal(readFileSync(join(root, 'src/a.tsx'), 'utf8'), source)
  unlinkSync(join(root, '.qijenchen-ds-codemod.lock'))
  assert.equal(applyCodemodProposal({ repoRoot: root, proposal, expectedProposalDigest: proposal.proposalDigest }).state, 'applied')
  const outside = fixture({ 'outside.ts': 'export const outside = true\n' })
  symlinkSync(outside, join(root, 'src/poison'))
  assert.throws(() => plan(), /symbolic link/)
})

test('路徑與 digest 用 UTF-8 位元組排序,不受 Intl 地區設定影響', () => {
  const pkg = installedPackage('export declare function Input(props: { width?: "hug" }): JSX.Element\n', {
    '9.9.2': { changes: [entry('9.9.2', 'auto', { surface: 'prop', target: 'InputProps.autoWidth', change: 'renamed', to: 'InputProps.width', fix: { op: 'rename-prop', components: ['Input'], from: 'autoWidth', to: 'width', values: { true: 'hug' } } })] },
  })
  const body = `import { Input } from '@qijenchen/design-system'\nexport const A = () => <Input autoWidth />\n`
  const root = fixture({ ...pkg, 'src/ä-input.tsx': body, 'src/z-input.tsx': body })
  const descriptor = Object.getOwnPropertyDescriptor(String.prototype, 'localeCompare')
  const plans = ['en-US', 'sv-SE'].map((locale) => {
    const collator = new Intl.Collator(locale)
    Object.defineProperty(String.prototype, 'localeCompare', { ...descriptor, value(other) { return collator.compare(String(this), String(other)) } })
    try { return planCodemod({ repoRoot: root, sourceRoots: ['src'], from: '9.9.0', installed: installedAt(root) }) } finally { Object.defineProperty(String.prototype, 'localeCompare', descriptor) }
  })
  assert.equal(plans[0].proposalDigest, plans[1].proposalDigest)
  assert.deepEqual(plans[0].files.map((r) => r.path), ['src/ä-input.tsx', 'src/z-input.tsx'].sort(compareUtf8Bytes))
  assert.deepEqual(Object.keys(JSON.parse(stableStringify({ 'ä-key': true, 'z-key': true }))), ['z-key', 'ä-key'])
})

test('CLI:upgrade 印 markdown 報告、讀不到帳本 exit 2(儀器失效)', () => {
  const root = fixture({
    ...installedPackage('export declare function Input(props: { width?: "hug" }): JSX.Element\n', {
      '9.9.2': { changes: [entry('9.9.2', 'auto', { surface: 'prop', target: 'InputProps.autoWidth', change: 'renamed', to: 'InputProps.width', fix: { op: 'rename-prop', components: ['Input'], from: 'autoWidth', to: 'width', values: { true: 'hug' } } })] },
    }),
    'src/a.tsx': `import { Input } from '@qijenchen/design-system'\nexport const A = () => <Input autoWidth />\n`,
  })
  const chunks = []
  const write = process.stdout.write
  process.stdout.write = (chunk) => { chunks.push(String(chunk)); return true }
  try {
    assert.equal(runCodemodCli(['upgrade', '--root', root, '--source', 'src', '--from', '9.9.0', '--force'], { installed: installedAt(root) }), 0)
  } finally { process.stdout.write = write }
  assert.match(chunks.join(''), /# DS 升版:9\.9\.0 → 9\.9\.2/)
  assert.match(readFileSync(join(root, 'src/a.tsx'), 'utf8'), /<Input width="hug" \/>/)
})

test('同一次執行所有改名一次對照(xs→sm 與 sm→md 不連鎖);未 commit 就拒跑,跑兩次 = 跑一次;commit 後 HEAD 已是新版 → 零改動,硬給舊 --from 由戳記擋', () => {
  const radius = { prefixes: ['rounded'] }
  const root = fixture({
    ...installedPackage('export {}\n', {
      '9.9.2': { changes: [
        entry('9.9.2', 'radius-xs', { surface: 'token', target: '--radius-xs', change: 'renamed', to: '--radius-sm', fix: { op: 'rename-token', from: '--radius-xs', to: '--radius-sm', classes: { ...radius, from: 'xs', to: 'sm' } } }),
        entry('9.9.2', 'radius-sm', { surface: 'token', target: '--radius-sm', change: 'default', fix: { op: 'rename-token', from: '--radius-sm', to: '--radius-md', classes: { ...radius, from: 'sm', to: 'md' } } }),
      ] },
    }),
    'package.json': JSON.stringify({ dependencies: { '@qijenchen/design-system': '9.9.0' } }),
    'src/app.css': '.chip { border-radius: var(--radius-xs); }\n.card { border-radius: var(--radius-sm); }\n',
    'src/app.tsx': "export const cls = 'rounded-xs rounded-sm'\n",
  })
  git(root, 'init', '--quiet')
  writeFileSync(join(root, '.gitignore'), 'node_modules\n')
  git(root, 'add', '-A')
  git(root, 'commit', '--quiet', '-m', 'consumer at 9.9.0')
  // sync-all 先改版號(package.json 未 commit 不擋)
  writeFileSync(join(root, 'package.json'), JSON.stringify({ dependencies: { '@qijenchen/design-system': '9.9.2' } }))
  const upgrade = (extra = {}) => upgradeConsumer({ repoRoot: root, sourceRoots: ['src'], installed: installedAt(root), ...extra })
  const first = upgrade()
  assert.equal(first.proposal.from, '9.9.0', 'from 讀 HEAD 宣告的舊版')
  const once = { css: readFileSync(join(root, 'src/app.css'), 'utf8'), tsx: readFileSync(join(root, 'src/app.tsx'), 'utf8') }
  assert.equal(once.css, '.chip { border-radius: var(--radius-sm); }\n.card { border-radius: var(--radius-md); }\n', '同時替換:xs → sm、sm → md,不連鎖')
  assert.equal(once.tsx, "export const cls = 'rounded-sm rounded-md'\n")
  assert.throws(() => upgrade(), /uncommitted changes in the source roots/, '第二次跑:範圍內有未 commit 的改動 → 擋')
  assert.deepEqual({ css: readFileSync(join(root, 'src/app.css'), 'utf8'), tsx: readFileSync(join(root, 'src/app.tsx'), 'utf8') }, once, '跑兩次 = 跑一次')
  git(root, 'add', '-A')
  git(root, 'commit', '--quiet', '-m', 'upgrade to 9.9.2')
  const after = upgrade()
  assert.equal(after.proposal.entries.length, 0, 'commit 後 HEAD 已宣告 9.9.2 → 沒有要改的')
  assert.equal(after.proposal.files.length, 0)
  assert.throws(() => upgrade({ from: '9.9.0' }), /already ran over src/, '硬給舊 --from 會重套已 commit 的改名 → 擋(擋它的是 .git 的戳記,不是 HEAD 宣告的版本)')
  assert.deepEqual({ css: readFileSync(join(root, 'src/app.css'), 'utf8'), tsx: readFileSync(join(root, 'src/app.tsx'), 'utf8') }, once)
})

test('重跑三種順序:只跑一次照常跑;跑完只 commit src(版號還沒 commit)再跑 → 戳記擋;跑完什麼都不 commit 再跑 → 擋;戳記在 .git 底下不會被 commit', () => {
  const radius = { prefixes: ['rounded'] }
  const make = () => {
    const root = fixture({
      ...installedPackage('export {}\n', {
        '9.9.2': { changes: [
          entry('9.9.2', 'radius-xs', { surface: 'token', target: '--radius-xs', change: 'renamed', to: '--radius-sm', fix: { op: 'rename-token', from: '--radius-xs', to: '--radius-sm', classes: { ...radius, from: 'xs', to: 'sm' } } }),
          entry('9.9.2', 'radius-sm', { surface: 'token', target: '--radius-sm', change: 'default', fix: { op: 'rename-token', from: '--radius-sm', to: '--radius-md', classes: { ...radius, from: 'sm', to: 'md' } } }),
        ] },
      }),
      'package.json': JSON.stringify({ dependencies: { '@qijenchen/design-system': '9.9.0' } }),
      'src/app.css': '.chip { border-radius: var(--radius-xs); }\n',
    })
    writeFileSync(join(root, '.gitignore'), 'node_modules\n')
    git(root, 'init', '--quiet'); git(root, 'add', '-A'); git(root, 'commit', '--quiet', '-m', 'consumer at 9.9.0')
    writeFileSync(join(root, 'package.json'), JSON.stringify({ dependencies: { '@qijenchen/design-system': '9.9.2' } }))
    const upgrade = (extra = {}) => upgradeConsumer({ repoRoot: root, sourceRoots: ['src'], installed: installedAt(root), ...extra })
    const css = () => readFileSync(join(root, 'src/app.css'), 'utf8')
    return { root, upgrade, css }
  }
  const once = '.chip { border-radius: var(--radius-sm); }\n'
  // (1) 只跑一次
  const a = make()
  const first = a.upgrade()
  assert.equal(first.proposal.from, '9.9.0')
  assert.equal(first.applied, true)
  assert.equal(first.stamped, true, '套用成功 → .git 底下留戳記')
  assert.equal(a.css(), once)
  const stamp = JSON.parse(readFileSync(join(a.root, '.git', UPGRADE_STAMP_FILE), 'utf8'))
  assert.deepEqual(stamp.runs, [{ from: '9.9.0', to: '9.9.2', sourceRoots: ['src'], files: ['src/app.css'] }])
  assert.doesNotMatch(git(a.root, 'status', '--porcelain=v1', '--untracked-files=all'), new RegExp(UPGRADE_STAMP_FILE), '戳記不在工作樹,不會被 commit')
  // (2) 跑完只 commit src、版號還沒 commit → HEAD 仍宣告 9.9.0、src 乾淨,只有戳記擋得住
  git(a.root, 'add', 'src'); git(a.root, 'commit', '--quiet', '-m', 'codemod')
  assert.throws(() => a.upgrade(), /already ran over src/, '同一組 9.9.0 → 9.9.2 再跑 → 擋')
  assert.equal(a.css(), once, '被擋 = 檔案沒動(xs 改成的 sm 沒有再變 md)')
  const forced = a.upgrade({ force: true })
  assert.equal(forced.proposal.from, '9.9.0', '--force 照跑(使用者明說要重套)')
  // (3) 跑完什麼都不 commit 再跑
  const b = make()
  b.upgrade()
  assert.throws(() => b.upgrade(), /uncommitted changes in the source roots|already ran over/, '什麼都沒 commit 再跑 → 擋')
  assert.equal(b.css(), once)
  // 不是 git repo(--force):拿不到 .git → 不留戳記,報告寫明不要再跑
  const c = fixture({
    ...installedPackage('export {}\n', { '9.9.2': { changes: [entry('9.9.2', 'radius-xs', { surface: 'token', target: '--radius-xs', change: 'renamed', to: '--radius-sm', fix: { op: 'rename-token', from: '--radius-xs', to: '--radius-sm' } })] } }),
    'src/app.css': '.chip { border-radius: var(--radius-xs); }\n',
  })
  const loose = run(c)
  assert.equal(loose.stamped, false)
  assert.match(loose.report, /沒有留下重跑戳記/)
})

// BL-543 ①(2026-12-15 workspace#121):升級交易先 commit 版號(HEAD 已宣告新版)、再跑 upgrade --from <舊版>。
// 「這一組 from → to 已經套過」只認 .git 的戳記:沒戳記、沒有未 commit 的檔 → 照跑;跑過一次留了戳記 → 擋。
test('升級交易先 commit 版號:還沒跑過 → --from 照跑(不靠 --force);跑過一次留了戳記 → 擋;沒給 --from 時報告寫明要明給', () => {
  const radius = { prefixes: ['rounded'] }
  const root = fixture({
    ...installedPackage('export {}\n', {
      '9.9.2': { changes: [
        entry('9.9.2', 'radius-xs', { surface: 'token', target: '--radius-xs', change: 'renamed', to: '--radius-sm', fix: { op: 'rename-token', from: '--radius-xs', to: '--radius-sm', classes: { ...radius, from: 'xs', to: 'sm' } } }),
        entry('9.9.2', 'radius-sm', { surface: 'token', target: '--radius-sm', change: 'default', fix: { op: 'rename-token', from: '--radius-sm', to: '--radius-md', classes: { ...radius, from: 'sm', to: 'md' } } }),
      ] },
    }),
    'package.json': JSON.stringify({ dependencies: { '@qijenchen/design-system': '9.9.0' } }),
    'src/app.css': '.chip { border-radius: var(--radius-xs); }\n.card { border-radius: var(--radius-sm); }\n',
  })
  writeFileSync(join(root, '.gitignore'), 'node_modules\n')
  git(root, 'init', '--quiet'); git(root, 'add', '-A'); git(root, 'commit', '--quiet', '-m', 'consumer at 9.9.0')
  // 升級交易的第一個 commit:只改版號
  writeFileSync(join(root, 'package.json'), JSON.stringify({ dependencies: { '@qijenchen/design-system': '9.9.2' } }))
  git(root, 'add', '-A'); git(root, 'commit', '--quiet', '-m', 'chore(ds): sync v9.9.2')
  const upgrade = (extra = {}) => upgradeConsumer({ repoRoot: root, sourceRoots: ['src'], installed: installedAt(root), ...extra })
  const css = () => readFileSync(join(root, 'src/app.css'), 'utf8')
  const untouched = css()
  // 沒給 --from:HEAD 已宣告 9.9.2,讀不出起點 → 零改動,報告指名要明給 --from(不默默當成沒事)
  const silent = upgrade()
  assert.equal(silent.proposal.entries.length, 0)
  assert.equal(css(), untouched)
  assert.match(silent.report, /HEAD 已宣告 @qijenchen\/design-system@9\.9\.2.*--from/)
  // 對照組一:版號已 commit、還沒跑過 → 照跑
  const first = upgrade({ from: '9.9.0' })
  assert.equal(first.applied, true, '版號先 commit 的升級交易:沒有戳記、沒有未 commit 的檔 → 照跑')
  assert.equal(first.stamped, true)
  const once = '.chip { border-radius: var(--radius-sm); }\n.card { border-radius: var(--radius-md); }\n'
  assert.equal(css(), once)
  // 對照組二:跑過一次留了戳記 → 擋(src commit 了、工作樹乾淨,只有戳記擋得住)
  git(root, 'add', '-A'); git(root, 'commit', '--quiet', '-m', 'codemod')
  assert.throws(() => upgrade({ from: '9.9.0' }), /already ran over src/)
  assert.equal(css(), once, '被擋 = sm 沒有再變 md')
})

// BL-543 ②:改寫既有 import 的具名清單只動被拿掉 / 加上的名字;原本多行就一個名字一行、照原縮排,原本一行才寫一行
test('import 換行照原樣:多行的 import(有 / 沒有結尾逗號、註解)拿掉與加上名字後仍是一個名字一行;一行的仍是一行', () => {
  const root = fixture({
    ...tanstackPackage(tanstackSections()),
    'src/multi.tsx': `import {
  DataTable,
  type DataTableFeatures as Features,
} from '@qijenchen/design-system'
import {
  createColumnHelper, // v8 的欄 helper
  type ColumnDef,
  type SortingState,
} from '@tanstack/react-table'
type Row = { id: string; title: string }
const col = createColumnHelper<Row>()
export const columns = [col.accessor('title', { header: '標題' })]
export const extra: ColumnDef<Features, Row>[] = []
export const sorted: SortingState = []
export const View = ({ rows }: { rows: Row[] }) => <DataTable data={rows} columns={columns} />
`,
    'src/multi-no-trailing.tsx': `import {
    DataTable
} from '@qijenchen/design-system'
import {
    type SortingState,
    createColumnHelper
} from '@tanstack/react-table'
type Row = { id: string }
export const h = createColumnHelper<Row>()
export const sorted: SortingState = []
export const View = ({ rows }: { rows: Row[] }) => <DataTable data={rows} columns={[]} />
`,
    'src/single.tsx': `import { DataTable } from '@qijenchen/design-system'
import { createColumnHelper, type SortingState } from '@tanstack/react-table'
type Row = { id: string }
export const h = createColumnHelper<Row>()
export const sorted: SortingState = []
export const View = ({ rows }: { rows: Row[] }) => <DataTable data={rows} columns={[]} />
`,
  })
  const { proposal } = run(root)
  assert.deepEqual(proposal.blockers, [])
  assert.equal(readFileSync(join(root, 'src/multi.tsx'), 'utf8').split('\nconst col')[0], `import {
  DataTable,
  type DataTableFeatures as Features,
  createDataTableColumnHelper,
} from '@qijenchen/design-system'
import {
  type ColumnDef,
  type SortingState,
} from '@tanstack/react-table'
type Row = { id: string; title: string }`, '多行、有結尾逗號:加上的名字自成一行照原縮排;拿掉的那一行連同它的註解一起拿掉')
  assert.equal(readFileSync(join(root, 'src/multi-no-trailing.tsx'), 'utf8').split('\ntype Row')[0], `import {
    DataTable,
    createDataTableColumnHelper
} from '@qijenchen/design-system'
import {
    type SortingState
} from '@tanstack/react-table'`, '多行、沒有結尾逗號、4 格縮排:照原樣')
  assert.equal(readFileSync(join(root, 'src/single.tsx'), 'utf8').split('\ntype Row')[0], `import { DataTable, createDataTableColumnHelper } from '@qijenchen/design-system'
import { type SortingState } from '@tanstack/react-table'`, '原本一行就一行')
  assert.deepEqual(typecheck(root), [], '改寫後必綠')
})

// BL-543 ③:DS 換掉底下的外部套件(TanStack Table 8 → 9)時,消費端自己 package.json 直接相依舊大版 → 範圍升到 DS 鎖的同一個大版並列進報告;
// 對它做的 declare module 宣告合併、沒約束的型別參數傳給新版有約束的位置 → 列成要手改(附條目的做法與規格)。
// 對照:改寫後 typecheck 剩下的錯誤,檔:行逐項對得上報告列的手改處。
const TANSTACK_V9_ROWDATA_DTS = `export type RowData = Record<string, any> | Array<any>
export interface TableFeatures { readonly __features?: true }
export interface ColumnMeta<TFeatures extends TableFeatures, TData extends RowData, TValue = unknown> { readonly __m?: [TFeatures, TData, TValue] }
export interface ColumnDef<TFeatures extends TableFeatures, TData extends RowData, TValue = unknown> { readonly __f?: TFeatures; readonly __d?: TData; readonly __v?: TValue; header?: string; meta?: ColumnMeta<TFeatures, TData, TValue> }
export declare function createColumnHelper<TFeatures extends TableFeatures, TData extends RowData>(): unknown
`
const DS_V9_ROWDATA_DTS = `import type { ColumnDef, RowData, TableFeatures } from '@tanstack/react-table'
export type DataTableFeatures = TableFeatures & { readonly __ds?: true }
export type DataTableColumnDef<TData extends RowData, TValue = unknown> = ColumnDef<DataTableFeatures, TData, TValue>
export declare function createDataTableColumnHelper<TData extends RowData>(): unknown
export declare function DataTable<TData extends RowData>(props: { data: TData[]; columns: Array<DataTableColumnDef<TData, any>> }): JSX.Element
`
function typecheckSites(root) {
  const files = []
  const walk = (dir) => { for (const name of readdirSync(join(root, dir))) { const rel = `${dir}/${name}`; if (lstatSync(join(root, rel)).isDirectory()) walk(rel); else if (/\.tsx?$/.test(name)) files.push(join(root, rel)) } }
  walk('src')
  const program = ts.createProgram(files, {
    strict: true, noEmit: true, jsx: ts.JsxEmit.Preserve, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler,
    target: ts.ScriptTarget.ES2022, types: [], skipLibCheck: true, baseUrl: root,
  })
  return ts.getPreEmitDiagnostics(program).filter((d) => d.file).map((d) => ({ path: relative(root, d.file.fileName), line: d.file.getLineAndCharacterOfPosition(d.start).line + 1, code: d.code }))
}

test('外部套件換大版:自己直接相依的舊大版升到 DS 鎖的範圍(列進報告、提醒 npm install);declare module 與沒約束的型別參數列成要手改,typecheck 剩下的錯誤逐項對得上', () => {
  const files = {
    ...tanstackPackage(tanstackSections()),
    [`${DS_DIR}/package.json`]: JSON.stringify({ name: '@qijenchen/design-system', version: '9.9.2', types: 'index.d.ts', dependencies: { '@tanstack/react-table': '^9.3.1' } }),
    [`${DS_DIR}/index.d.ts`]: DS_V9_ROWDATA_DTS,
    'node_modules/@tanstack/react-table/index.d.ts': TANSTACK_V9_ROWDATA_DTS,
    'package.json': `${JSON.stringify({ dependencies: { '@qijenchen/design-system': '9.9.0', '@tanstack/react-table': '^8.21.3' } }, null, 2)}\n`,
    'src/apps/exact/package.json': `${JSON.stringify({ devDependencies: { '@tanstack/react-table': '8.21.3' } }, null, 2)}\n`,
    'src/apps/current/package.json': `${JSON.stringify({ dependencies: { '@tanstack/react-table': '^9.0.0' } }, null, 2)}\n`,
    'src/apps/linked/package.json': `${JSON.stringify({ dependencies: { '@tanstack/react-table': 'workspace:*' } }, null, 2)}\n`,
    'src/meta.ts': `import type { DataTableColumnDef, DataTableFeatures } from '@qijenchen/design-system'
import type { ColumnDef, RowData } from '@tanstack/react-table'
export type Meta<Row> = NonNullable<DataTableColumnDef<Row>['meta']>
export type Raw<Row> = ColumnDef<DataTableFeatures, Row>
export type Ok<Row extends RowData> = DataTableColumnDef<Row>
export type Value<V> = DataTableColumnDef<{ id: string }, V>
`,
    'src/augment.ts': `import type { RowData } from '@tanstack/react-table'
declare module '@tanstack/react-table' {
  interface ColumnMeta<TData extends RowData, TValue> {
    label?: string
  }
}
export {}
`,
  }
  const root = fixture(files)
  const { proposal, report } = run(root, { sourceRoots: ['.'] })
  assert.deepEqual(proposal.blockers, [])
  const anchor = '9.9.2/tanstack-v9-0'
  // 相依範圍:舊大版(^8 / 精確的 8)→ DS 鎖的 ^9.3.1;已是 9 的不動;看不出來的列出
  assert.equal(JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).dependencies['@tanstack/react-table'], '^9.3.1')
  assert.equal(JSON.parse(readFileSync(join(root, 'src/apps/exact/package.json'), 'utf8')).devDependencies['@tanstack/react-table'], '^9.3.1')
  assert.equal(readFileSync(join(root, 'src/apps/current/package.json'), 'utf8'), files['src/apps/current/package.json'], '已是 DS 鎖的同一個大版 → 不動')
  assert.equal(readFileSync(join(root, 'src/apps/linked/package.json'), 'utf8'), files['src/apps/linked/package.json'])
  assert.equal(readFileSync(join(root, 'package.json'), 'utf8'), files['package.json'].replace('"^8.21.3"', '"^9.3.1"'), '只換範圍字串,排版照原樣')
  assert.deepEqual(proposal.files.flatMap((f) => f.edits.filter((e) => e.rule === `dependency:${anchor}`).map(() => f.path)), ['package.json', 'src/apps/exact/package.json'])
  assert.match(report, /- `package\.json:\d+` dependency:9\.9\.2\/tanstack-v9-0:`"\^8\.21\.3"` → `"\^9\.3\.1"`/)
  assert.match(report, /`package\.json`、`src\/apps\/exact\/package\.json` 的相依範圍改了:先跑 npm install/)
  const sites = proposal.sites.filter((s) => s.id === anchor)
  const at = (path) => sites.filter((s) => s.path === path).map((s) => `${s.line}|${s.note}`)
  assert.ok(at('src/apps/linked/package.json').some((n) => /workspace:\*.*看不出/.test(n)), at('src/apps/linked/package.json').join('\n'))
  assert.ok(at('src/augment.ts').some((n) => n.startsWith('2|') && /declare module '@tanstack\/react-table'.*TS2428/.test(n)), at('src/augment.ts').join('\n'))
  assert.deepEqual(at('src/meta.ts').map((n) => n.split('|')[0]), ['3', '4'], `只有沒約束、而且新版那個位置有約束的兩處:\n${at('src/meta.ts').join('\n')}`)
  assert.match(at('src/meta.ts')[0], /型別參數 Row 沒有約束、傳給 DataTableColumnDef<…> 的第 1 個型別參數,新版宣告是 `TData extends RowData`.*Row extends RowData/)
  assert.match(report, /### `9\.9\.2\/tanstack-v9-0`[\s\S]*src\/meta\.ts`:3, 4/)
  // typecheck 剩下的錯誤 = 報告列的手改處(同一個檔;型別參數逐行對上,宣告合併在 declare module 那一段裡)
  const errors = typecheckSites(root)
  assert.ok(errors.length >= 3, `改寫後還有手改項 → 必紅:${JSON.stringify(errors)}`)
  for (const error of errors) {
    const listed = sites.filter((s) => s.path === error.path)
    assert.ok(listed.length, `typecheck 錯誤 ${error.path}:${error.line} TS${error.code} 沒有列在報告裡`)
    if (error.code === 2344) assert.ok(listed.some((s) => s.line === error.line), `TS2344 ${error.path}:${error.line} 要逐行對上`)
  }
  for (const site of sites.filter((s) => /TS2344/.test(s.note))) assert.ok(errors.some((e) => e.path === site.path && e.line === site.line && e.code === 2344), `報告列的 ${site.path}:${site.line} 要真的是 TS2344(不列不存在的問題)`)
  const second = run(root, { sourceRoots: ['.'] })
  assert.equal(second.proposal.files.length, 0, '第二次跑零改動(範圍已是同一個大版)')
})

test('外部套件換大版:--source 指到子資料夾時,範圍上層各資料夾的 package.json 也對齊;範圍外的不動', () => {
  const v8 = `${JSON.stringify({ dependencies: { '@tanstack/react-table': '^8.21.3' } }, null, 2)}\n`
  const root = fixture({
    ...tanstackPackage(tanstackSections()),
    [`${DS_DIR}/package.json`]: JSON.stringify({ name: '@qijenchen/design-system', version: '9.9.2', types: 'index.d.ts', dependencies: { '@tanstack/react-table': '^9.3.1' } }),
    'package.json': v8,
    'src/package.json': v8,
    'src/app/package.json': v8,
    'src/app/view.ts': "export const view = 1\n",
    'other/package.json': v8,
  })
  const { proposal } = run(root, { sourceRoots: ['src/app'] })
  const range = (path) => JSON.parse(readFileSync(join(root, path), 'utf8')).dependencies['@tanstack/react-table']
  assert.deepEqual(['package.json', 'src/package.json', 'src/app/package.json', 'other/package.json'].map(range), ['^9.3.1', '^9.3.1', '^9.3.1', '^8.21.3'])
  assert.deepEqual(proposal.files.map((f) => f.path), ['package.json', 'src/app/package.json', 'src/package.json'])
})

// 換大版不一定帶機械修法(0.1.0-beta.165 的 react-day-picker 9 → 10 只有規則條目)—— 升版指令只認條目的 externalMajors 宣告。
// 兩面:有宣告 → 消費端直接相依的 9 升到 DS 鎖的 ^10.0.2、列進報告;同一份帳本拿掉宣告 → 不動;只有外部套件修法(fix.module)沒有宣告 → 不動(不從 fix 推測)。
const DAY_PICKER_RULE = (o = {}) => entry('9.9.2', 'DateGrid.react-day-picker-10', {
  surface: 'rule', target: 'DateGrid 透傳的 react-day-picker 參數', change: 'rule', ...o,
})
const dayPickerConsumer = (sections, dsDeps = { 'react-day-picker': '^10.0.2' }) => ({
  ...installedPackage('export declare const DateGrid: unknown\n', sections),
  [`${DS_DIR}/package.json`]: JSON.stringify({ name: '@qijenchen/design-system', version: '9.9.2', types: 'index.d.ts', dependencies: dsDeps }),
  'package.json': `${JSON.stringify({ dependencies: { '@qijenchen/design-system': '9.9.0', 'react-day-picker': '^9.14.0', 'legacy-icons': '^1.4.0' } }, null, 2)}\n`,
  'src/view.ts': "export const view = 1\n",
})

test('外部套件換大版只認帳本宣告(第三波):react-day-picker 9 → 10 沒有機械修法也對齊並列出;拿掉宣告就不動;只有 fix.module 沒宣告不推測', () => {
  const declared = fixture(dayPickerConsumer({ '9.9.2': { changes: [DAY_PICKER_RULE({ externalMajors: ['react-day-picker'] })] } }))
  const { proposal, report } = run(declared, { sourceRoots: ['.'] })
  assert.equal(JSON.parse(readFileSync(join(declared, 'package.json'), 'utf8')).dependencies['react-day-picker'], '^10.0.2')
  assert.deepEqual(proposal.files.map((f) => [f.path, f.edits.map((e) => e.rule)]), [['package.json', ['dependency:9.9.2/DateGrid.react-day-picker-10']]])
  assert.match(report, /- `package\.json:\d+` dependency:9\.9\.2\/DateGrid\.react-day-picker-10:`"\^9\.14\.0"` → `"\^10\.0\.2"`/)
  assert.match(report, /`package\.json` 的相依範圍改了:先跑 npm install/)

  const undeclared = fixture(dayPickerConsumer({ '9.9.2': { changes: [DAY_PICKER_RULE()] } }))
  const before = readFileSync(join(undeclared, 'package.json'), 'utf8')
  assert.equal(run(undeclared, { sourceRoots: ['.'] }).proposal.files.length, 0, '同一份帳本拿掉 externalMajors → 不動(對齊靠的是宣告)')
  assert.equal(readFileSync(join(undeclared, 'package.json'), 'utf8'), before)

  // 外部套件修法指的模組(legacy-icons;DS 鎖 ^2、消費端 ^1)沒有宣告換大版 → 不改它的範圍
  const fixOnly = fixture({
    ...dayPickerConsumer({ '9.9.2': { changes: [entry('9.9.2', 'legacy-icon-helper', {
      surface: 'export', target: 'IconHelper', change: 'removed', fix: { op: 'replace-import', module: 'legacy-icons', from: 'IconHelper', to: 'DsIconHelper' },
    })] } }, { 'legacy-icons': '^2.0.0' }),
  })
  const fixOnlyRun = run(fixOnly, { sourceRoots: ['.'] })
  assert.equal(JSON.parse(readFileSync(join(fixOnly, 'package.json'), 'utf8')).dependencies['legacy-icons'], '^1.4.0', 'fix.module 不是「換了大版」的宣告')
  assert.deepEqual(fixOnlyRun.proposal.files, [])
})

// node 跑得動、TypeScript 解析不了的檔(換行後的 `{` 被當成箭頭函式的參數)—— 沒有任何規則碰得到的略過不擋、列在報告;
// 碰得到的(提到 DS、提到換了大版的外部套件、有 token 要改)照擋,整檔不動。
const TS_PARSE_QUIRK = 'const ok = {}\nconst variant = (patch) => ({ ...ok, ...patch })\n{ const a = 1 }\n'

test('解析不了的檔:沒有規則碰得到 → 略過列進報告;提到 DS / 換了大版的外部套件 / 有 token 要改 → 照擋不動', () => {
  const files = {
    ...installedPackage('export declare const Button: unknown\n', { '9.9.2': { changes: [
      entry('9.9.2', 'radius-xs', { surface: 'token', target: '--radius-xs', change: 'renamed', to: '--radius-sm', fix: { op: 'rename-token', from: '--radius-xs', to: '--radius-sm' } }),
      DAY_PICKER_RULE({ externalMajors: ['react-day-picker'] }),
    ] } }),
    'src/scripts/plain.mjs': TS_PARSE_QUIRK,
    'src/scripts/uses-ds.mjs': `import { Button } from '@qijenchen/design-system'\n${TS_PARSE_QUIRK}export { Button }\n`,
    'src/scripts/uses-picker.mjs': `export const lib = 'react-day-picker'\n${TS_PARSE_QUIRK}`,
    'src/scripts/token.mjs': `export const radius = 'var(--radius-xs)'\n${TS_PARSE_QUIRK}`,
  }
  assert.ok(ts.createSourceFile('x.mjs', TS_PARSE_QUIRK, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS).parseDiagnostics.length > 0, '對照組前提:這段 TypeScript 解析不了')
  // 照 ECMAScript 模組規則解析得了(esbuild 只解析不執行;語法錯會丟例外)。不用 node --check 讀標準輸入、也不用 node:vm —— harness 來源清單兩種都不收
  transformSync(TS_PARSE_QUIRK, { loader: 'js', format: 'esm' })
  const root = fixture(files)
  const { proposal, report } = run(root)
  assert.deepEqual(proposal.skipped.map((r) => r.path), ['src/scripts/plain.mjs'])
  assert.equal(proposal.skipped[0].line, 3)
  assert.deepEqual([...new Set(proposal.blockers.map((b) => `${b.path}|${b.rule}`))].sort(), [
    'src/scripts/token.mjs|syntax-error', 'src/scripts/uses-ds.mjs|syntax-error', 'src/scripts/uses-picker.mjs|syntax-error',
  ], '可能要改的檔照擋')
  assert.equal(proposal.files.length, 0, '擋下的檔整個不動(token 那一行也不改)')
  for (const [path, body] of Object.entries(files)) if (path.startsWith('src/scripts/')) assert.equal(readFileSync(join(root, path), 'utf8'), body)
  assert.match(report, /## 解析不了、略過\(1 個檔;[^\n]*\)\n\n- `src\/scripts\/plain\.mjs:3` /)
  assert.doesNotMatch(report, /擋下沒改[^\n]*\n\n(?:- [^\n]*\n)*- `src\/scripts\/plain\.mjs/, '略過的檔不列在擋下')
})

test('沒跨過外部套件換版的升級:package.json 不改、不列宣告合併與型別參數', () => {
  const root = fixture({
    ...installedPackage(DS_V9_ROWDATA_DTS, { '9.9.2': { changes: [entry('9.9.2', 'fullWidth', { surface: 'prop', target: 'ButtonProps.fullWidth', change: 'removed' })] } }),
    'node_modules/@tanstack/react-table/package.json': JSON.stringify({ name: '@tanstack/react-table', version: '9.3.1', types: 'index.d.ts' }),
    'node_modules/@tanstack/react-table/index.d.ts': TANSTACK_V9_ROWDATA_DTS,
    'package.json': JSON.stringify({ dependencies: { '@tanstack/react-table': '^8.21.3' } }),
    'src/meta.ts': "import type { DataTableColumnDef } from '@qijenchen/design-system'\nexport type Meta<Row> = DataTableColumnDef<Row>\n",
  })
  const { proposal } = run(root, { sourceRoots: ['.'] })
  assert.equal(proposal.files.length, 0)
  assert.deepEqual(proposal.sites, [])
  assert.ok(proposal.inventory.some((row) => row.path === 'package.json'), 'package.json 仍在 inventory(規劃後被動過照樣擋)')
})

test('帳本裡同一個參數被兩條以上規則碰到的每一組(改名的舊名 / 新名、沒有 fix 的條目)× 每種寫法:不當機、沒有內部錯誤、報告照出', () => {
  const ledgerPath = join(REPO_ROOT, 'packages/design-system/ds-changes.json')
  const ledger = JSON.parse(readFileSync(ledgerPath, 'utf8'))
  const to = Object.keys(ledger.releases).sort(compareVersions).at(-1)
  const selected = entriesBetween(ledger, { from: '0.0.0', to })
  const rules = buildRules(selected)
  const watch = watchList(selected)
  const touches = new Map()
  const touch = (component, prop, label) => { const key = `${component}\0${prop}`; if (!touches.has(key)) touches.set(key, []); touches.get(key).push(label) }
  for (const rule of rules.props.values()) {
    touch(rule.component, rule.from, `規則 ${rule.ids.join('+')} 的舊名`)
    if (rule.to !== rule.from) touch(rule.component, rule.to, `規則 ${rule.ids.join('+')} 的新名`)
  }
  for (const w of watch.components) touch(w.component, w.prop, `條目 ${w.entry.id}`)
  const collisions = [...touches].filter(([, list]) => list.length >= 2).map(([key, list]) => ({ component: key.split('\0')[0], prop: key.split('\0')[1], list }))
  assert.ok(collisions.some((c) => c.component === 'Input' && c.prop === 'width'), `帳本列舉要包含審查抓到的 Input.width × autoWidth,實得 ${collisions.map((c) => `${c.component}.${c.prop}`).join(', ')}`)
  const literal = (key) => (key === 'true' || key === 'false' ? `{${key}}` : /^-?\d+(?:\.\d+)?$/.test(key) ? `{${key}}` : JSON.stringify(key))
  const files = {
    [`${DS_DIR}/package.json`]: JSON.stringify({ name: '@qijenchen/design-system', version: to }),
    [`${DS_DIR}/ds-changes.json`]: JSON.stringify(ledger),
  }
  collisions.forEach(({ component, prop }, index) => {
    const related = [...rules.props.values()].filter((r) => r.component === component && (r.from === prop || r.to === prop))
    const names = [...new Set([prop, ...related.flatMap((r) => [r.from, r.to])])]
    const values = new Set(['', '={true}', '={false}', '="x"', '={1}', '={dyn}'])
    for (const r of related) for (const key of Object.keys(r.values ?? {})) values.add(`=${literal(key)}`)
    const elements = [`<${component} {...rest} />`, `<${component} ${names.join(' ')} />`]
    for (const name of names) for (const value of values) elements.push(`<${component} ${name}${value} />`)
    files[`src/collision-${index}.tsx`] = `import { ${component} } from '@qijenchen/design-system'\nexport const C = ({ dyn, rest }: any) => <>\n${elements.map((e) => `  ${e}`).join('\n')}\n</>\n`
  })
  const root = fixture(files)
  const { proposal, report } = upgradeConsumer({ repoRoot: root, sourceRoots: ['src'], from: '0.0.0', installed: installedAt(root), dryRun: true })
  const internal = proposal.blockers.filter((b) => b.rule === 'codemod-internal-error')
  assert.deepEqual(internal, [], `${collisions.length} 組碰撞(${collisions.map((c) => `${c.component}.${c.prop}:${c.list.join(' / ')}`).join(';')})裡不准有任何一條規則丟錯`)
  assert.match(report, /## 條目一覽/)
})

test('任何一條規則丟錯:只有那個檔擋下(codemod-internal-error)、其他檔照改、報告照出,整次執行不當掉', () => {
  const root = fixture({
    ...installedPackage(`export declare function Button(props: { width?: 'fill' | 'hug'; children?: unknown }): JSX.Element\n`, {
      '9.9.2': { changes: [entry('9.9.2', 'fullWidth', { surface: 'prop', target: 'ButtonProps.fullWidth', change: 'renamed', to: 'ButtonProps.width', fix: { op: 'rename-prop', components: ['Button'], from: 'fullWidth', to: 'width', values: { true: 'fill', false: null } } })] },
    }),
    'src/a.tsx': `import { Button } from '@qijenchen/design-system'\nexport const A = () => <Button fullWidth="boom">x</Button>\n`,
    'src/b.tsx': `import { Button } from '@qijenchen/design-system'\nexport const B = () => <Button fullWidth>y</Button>\n`,
  })
  const installed = installedAt(root)
  // 注入規則實作的錯:值對照裡放一個序列化會丟錯的值(BigInt),模擬某條規則在某種寫法上出 bug
  installed.ledger.releases['9.9.2'].changes[0].fix.values.boom = 10n
  const before = readFileSync(join(root, 'src/a.tsx'), 'utf8')
  const { proposal, report } = upgradeConsumer({ repoRoot: root, sourceRoots: ['src'], from: '9.9.0', installed, force: true })
  assert.deepEqual(proposal.blockers.map((b) => [b.path, b.rule]), [['src/a.tsx', 'codemod-internal-error']])
  assert.equal(readFileSync(join(root, 'src/a.tsx'), 'utf8'), before, '出錯的檔逐位元不動')
  assert.match(readFileSync(join(root, 'src/b.tsx'), 'utf8'), /<Button width="fill">y<\/Button>/, '其他檔照改')
  assert.match(report, /src\/a\.tsx/)
  assert.match(report, /判斷時出錯/)
})

test('fullWidth={false} 直接拿掉(直排 ButtonGroup 裡仍撐滿);fullWidth 與 {true} 照對照改;動態值擋下', () => {
  const root = fixture({
    ...installedPackage(`export declare function Button(props: { width?: 'fill' | 'hug'; children?: unknown }): JSX.Element
export declare function ButtonGroup(props: { orientation?: 'vertical'; children?: unknown }): JSX.Element
`, {
      '9.9.2': { changes: [entry('9.9.2', 'fullWidth', { surface: 'prop', target: 'ButtonProps.fullWidth', change: 'renamed', to: 'ButtonProps.width', fix: { op: 'rename-prop', components: ['Button'], from: 'fullWidth', to: 'width', values: { true: 'fill', false: null } } })] },
    }),
    'src/app.tsx': `import { Button, ButtonGroup } from '@qijenchen/design-system'
export const A = () => <ButtonGroup orientation="vertical"><Button fullWidth={false}>取消</Button><Button fullWidth>送出</Button><Button fullWidth={true}>好</Button></ButtonGroup>
`,
    'src/dynamic.tsx': `import { Button } from '@qijenchen/design-system'\nexport const B = ({ wide }: { wide: boolean }) => <Button fullWidth={wide}>x</Button>\n`,
  })
  const { proposal } = run(root)
  assert.equal(readFileSync(join(root, 'src/app.tsx'), 'utf8'), `import { Button, ButtonGroup } from '@qijenchen/design-system'
export const A = () => <ButtonGroup orientation="vertical"><Button>取消</Button><Button width="fill">送出</Button><Button width="fill">好</Button></ButtonGroup>
`)
  assert.deepEqual(proposal.blockers.map((b) => b.path), ['src/dynamic.tsx'])
  assert.deepEqual(typecheck(root).filter((m) => !/fullWidth/.test(m)), [])
})

// 0.1.0-beta.160 DataTableProps.rowHeight 移除(BL-168 (3)):參數整個拿掉的寫法 = 同名 rename-prop、每個值對到 null。
// 跟上一節 autoRowHeight → rowHeight 改名(0.1.0-beta.149 的實際帳本條目)串起來:從更早的版本升上來的 autoRowHeight 也一起拿掉。
test('參數移除(同名 rename-prop、值對到 null):rowHeight="hug" 與串接前的 autoRowHeight 都拿掉;動態值列出不猜;typecheck 紅 → 綠,第二次跑零改動', () => {
  const root = fixture({
    ...installedPackage(`export declare function DataTable(props: { data?: unknown[]; maxHeight?: number | 'none' }): JSX.Element
`, {
      '9.9.1': { changes: [entry('9.9.1', 'autoRowHeight', { surface: 'prop', target: 'DataTableProps.autoRowHeight', change: 'renamed', to: 'DataTableProps.rowHeight', fix: { op: 'rename-prop', components: ['DataTable'], from: 'autoRowHeight', to: 'rowHeight', values: { true: 'hug', false: null } } })] },
      '9.9.2': { changes: [entry('9.9.2', 'rowHeight', { surface: 'prop', target: 'DataTableProps.rowHeight', change: 'removed', fix: { op: 'rename-prop', components: ['DataTable'], from: 'rowHeight', to: 'rowHeight', values: { hug: null } } })] },
    }),
    'src/app.tsx': `import { DataTable } from '@qijenchen/design-system'
export const A = () => <DataTable data={[]} rowHeight="hug" maxHeight="none" />
export const B = () => <DataTable rowHeight={'hug'} />
export const C = () => <DataTable autoRowHeight data={[]} />
export const D = () => <DataTable autoRowHeight={false} />
export const E = () => (
  <DataTable
    data={[]}
    rowHeight="hug"
  />
)
`,
    'src/dynamic.tsx': `import { DataTable } from '@qijenchen/design-system'\nexport const F = ({ mode }: { mode: 'hug' | undefined }) => <DataTable rowHeight={mode} />\n`,
  })
  assert.ok(typecheck(root).length >= 6, `改寫前必紅:${typecheck(root).join(' | ')}`)
  const { proposal } = run(root)
  // 同名規則遇到動態值 = 列成要人工確認的地方(sites),不擋其他檔、不猜(index.mjs applyPropRule 的 from === to 分支)
  assert.equal(proposal.blockers.length, 0)
  assert.deepEqual(proposal.sites.filter((s) => /動態值/.test(s.note)).map((s) => s.path), ['src/dynamic.tsx'], '動態值列出、不猜')
  assert.equal(readFileSync(join(root, 'src/app.tsx'), 'utf8'), `import { DataTable } from '@qijenchen/design-system'
export const A = () => <DataTable data={[]} maxHeight="none" />
export const B = () => <DataTable />
export const C = () => <DataTable data={[]} />
export const D = () => <DataTable />
export const E = () => (
  <DataTable
    data={[]}
  />
)
`)
  assert.deepEqual(typecheck(root).filter((m) => !/rowHeight/.test(m)), [], '改寫後只剩擋下那一檔的動態值')
  const second = run(root)
  assert.equal(second.proposal.files.length, 0, '第二次跑零改動(冪等)')
})

test('報告列出範圍內每一條的狀態:已改 N 處 / 0 處 / 可能經由 spread 帶入 / 要人工處理 / 只能人工查', () => {
  const root = fixture({
    ...installedPackage(`export declare function Button(props: { width?: 'fill' | 'hug' }): JSX.Element
export declare function DialogContent(props: { width?: number }): JSX.Element
export declare function DataTable(props: Record<string, unknown>): JSX.Element
export declare function useShell(): { layout: string }
`, {
      '9.9.2': { changes: [
        entry('9.9.2', 'fullWidth', { surface: 'prop', target: 'ButtonProps.fullWidth', change: 'renamed', to: 'ButtonProps.width', fix: { op: 'rename-prop', components: ['Button'], from: 'fullWidth', to: 'width', values: { true: 'fill', false: null } } }),
        entry('9.9.2', 'maxWidth', { surface: 'prop', target: 'DialogContentProps.maxWidth', change: 'renamed', to: 'DialogContentProps.width', fix: { op: 'rename-prop', components: ['DialogContent'], from: 'maxWidth', to: 'width', pxToNumber: true } }),
        entry('9.9.2', 'isMobile', { surface: 'type', target: 'ShellContextValue.isMobile', change: 'removed' }),
        entry('9.9.2', 'gone', { surface: 'export', target: 'goneHelper', change: 'removed' }),
        // 行為類但帶 codemod 規則:規則真的逐張表掃過、0 處 → 寫「0 處」,不是「只能人工查」(2026-12-06 workspace 回報:160 的換行逐欄掃完 0 處卻印成只能人工查)
        entry('9.9.2', 'wrap', { surface: 'behavior', target: 'DataTable 換不換行逐欄決定', change: 'behavior', do: '跟內容長的表,要換行的文字欄補 wrap: true。', fix: WRAP_FIX }),
      ] },
    }),
    'src/app.tsx': `import { Button, useShell } from '@qijenchen/design-system'
const p = { fullWidth: true }
export const A = () => <><Button fullWidth>a</Button><Button {...p}>b</Button></>
export const B = () => useShell().layout
`,
  })
  const { report } = run(root)
  assert.match(report, /## 條目一覽\(5 條,每一條都列\)/)
  assert.match(report, /`9\.9\.2\/fullWidth` 改名 `ButtonProps\.fullWidth` → `ButtonProps\.width`:已自動改 1 處;可能經由 spread 帶入 1 處\(要確認\)/)
  assert.match(report, /`9\.9\.2\/maxWidth` 改名 `DialogContentProps\.maxWidth` → `DialogContentProps\.width`:0 處\(掃描範圍內沒用到\)/)
  assert.match(report, /`9\.9\.2\/isMobile` 移除 `ShellContextValue\.isMobile`:這類只能人工查/)
  assert.match(report, /`9\.9\.2\/gone` 移除 `goneHelper`:0 處/)
  assert.match(report, /`9\.9\.2\/wrap` [^`]*`DataTable 換不換行逐欄決定`:0 處\(掃描範圍內沒用到\)/)
  assert.match(report, /- `src\/app\.tsx`:3 —— <Button \{\.\.\.spread\}> 可能帶著舊參數 fullWidth,要確認/)
  assert.match(report, /先跑 typecheck、lint:imports、build,再逐條交代:`npm run ds:migrate -- account --root \. --from [^`]*`\(不帶 --source/)
  // 順序:沒交代完 setup:all 會擋下並移除 node_modules,所以交代在前
  assert.match(report, /交代完再跑 npm run setup:all.*最後跑 npm run verify:consumer\(.*audit:a11y\)/)
})

test('shared multi-file writer rolls back exact before-images after a mid-publication failure', () => {
  const root = fixture({ 'a.ts': 'before-a\n', 'b.ts': 'before-b\n' })
  const beforeA = Buffer.from('before-a\n')
  const beforeB = Buffer.from('before-b\n')
  const afterA = Buffer.from('after-a\n')
  const afterB = Buffer.from('after-b\n')
  assert.throws(() => applyAtomicOperations({
    root,
    fail: (message) => { throw new Error(message) },
    lockName: '.fixture.lock',
    operations: [
      { action: 'replace', path: 'a.ts', beforeSha256: sha256(beforeA), beforeMode: 0o644, afterSha256: sha256(afterA), afterBytes: afterA, mode: 0o644 },
      { action: 'replace', path: 'b.ts', beforeSha256: sha256(beforeB), beforeMode: 0o644, afterSha256: sha256(afterB), afterBytes: afterB, mode: 0o644 },
    ],
    afterOperation: ({ index }) => { if (index === 0) throw new Error('fixture publication failure') },
  }), /fixture publication failure/)
  assert.equal(readFileSync(join(root, 'a.ts'), 'utf8'), 'before-a\n')
  assert.equal(readFileSync(join(root, 'b.ts'), 'utf8'), 'before-b\n')
})

test('post-commit backup or lock cleanup failures never roll applied targets back', () => {
  for (const fault of ['backup-cleanup', 'lock-release']) {
    const root = fixture({ 'a.ts': 'before-a\n' })
    const before = Buffer.from('before-a\n')
    const after = Buffer.from('after-a\n')
    const mode = lstatSync(join(root, 'a.ts')).mode & 0o777
    assert.throws(() => applyAtomicOperations({
      root,
      fail: (message) => { throw new Error(message) },
      lockName: '.fixture.lock',
      operations: [
        { action: 'replace', path: 'a.ts', beforeSha256: sha256(before), beforeMode: mode, afterSha256: sha256(after), afterBytes: after, mode },
      ],
      ...(fault === 'backup-cleanup'
        ? { beforeBackupCleanup: () => { throw new Error('injected backup cleanup failure') } }
        : { beforeLockRelease: () => { throw new Error('injected lock release failure') } }),
    }), /atomic transaction committed but (?:before-image cleanup|lock release) failed/)
    assert.deepEqual(readFileSync(join(root, 'a.ts')), after)
    assert.equal(lstatSync(join(root, 'a.ts')).mode & 0o777, mode)
    assert.equal(readFileSync(join(root, '.fixture.lock'), 'utf8').trim(), String(process.pid))
    const backups = readdirSync(root).filter((name) => name.startsWith('.qijenchen-before-'))
    assert.equal(backups.length, fault === 'backup-cleanup' ? 1 : 0)
    unlinkSync(join(root, '.fixture.lock'))
  }
})

test('packed npm archive ships the ledger and both CLIs; upgrade runs against the real ledger in an isolated fixture', () => {
  const staging = mkdtempSync(join(tmpdir(), 'design-system-packed-cli-'))
  const packed = JSON.parse(execFileSync(process.execPath, ['--', NPM_CLI, 'pack', './packages/design-system', '--json', '--pack-destination', staging], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    env: { ...process.env, npm_config_ignore_scripts: 'true' },
  }))[0]
  assert.ok(packed.files.some((file) => file.path === 'ds-changes.json'), 'npm 包必須帶 ds-changes.json')
  const packageRoot = join(staging, 'runtime/node_modules/@qijenchen/design-system')
  mkdirSync(packageRoot, { recursive: true })
  extractTar({ file: join(staging, packed.filename), cwd: packageRoot, strip: 1, sync: true })
  const runtimeModules = join(staging, 'runtime/node_modules')
  cpSync(join(REPO_ROOT, 'node_modules/typescript'), join(runtimeModules, 'typescript'), { recursive: true })
  cpSync(join(REPO_ROOT, 'node_modules/pngjs'), join(runtimeModules, 'pngjs'), { recursive: true })
  const manifest = JSON.parse(readFileSync(join(packageRoot, 'package.json'), 'utf8'))
  assert.equal(manifest.dependencies.typescript, '5.9.3')
  assert.equal(manifest.dependencies.pngjs, '7.0.0')
  assert.equal(manifest.bin['qijenchen-ds-codemod'], './tools/codemods/cli.mjs')
  assert.equal(manifest.bin['qijenchen-ds-visual-baseline'], './tools/visual-baseline/cli.mjs')
  assert.equal(manifest.exports['./ds-changes.json'], './ds-changes.json')

  const consumer = join(staging, 'runtime/consumer')
  mkdirSync(join(consumer, 'src'), { recursive: true })
  const binRoot = join(consumer, 'node_modules/.bin')
  mkdirSync(binRoot, { recursive: true })
  for (const [name, path] of Object.entries(manifest.bin)) {
    symlinkSync(relative(binRoot, join(packageRoot, path)), join(binRoot, name))
  }
  // 真實帳本:0.1.0-beta.146 節的 Rating size="xs" → "sm"(rename-prop 值對照)
  writeFileSync(join(consumer, 'src/app.tsx'), `import { Rating } from '@qijenchen/design-system'\nexport const App = () => <Rating size="xs" />\n`)
  const report = execFileSync(process.execPath, ['--', NPM_CLI, 'exec', '--offline', '--', 'qijenchen-ds-codemod', 'upgrade', '--root', consumer, '--source', 'src', '--from', '0.1.0-beta.145', '--force', '--report', 'upgrade.md'], {
    cwd: consumer,
    encoding: 'utf8',
    env: { ...process.env, NODE_PATH: join(staging, 'no-ambient-node-path'), npm_config_ignore_scripts: 'true' },
    stdio: 'pipe',
  })
  assert.match(report, /# DS 升版:0\.1\.0-beta\.145 → /)
  assert.match(readFileSync(join(consumer, 'src/app.tsx'), 'utf8'), /<Rating size="sm" \/>/)
  assert.match(readFileSync(join(consumer, 'upgrade.md'), 'utf8'), /0\.1\.0-beta\.148\/useIsNarrowViewport/)

  const image = new PNG({ width: 1, height: 1 })
  image.data.set([10, 20, 30, 255])
  mkdirSync(join(consumer, 'candidate'))
  mkdirSync(join(consumer, 'baseline'))
  writeFileSync(join(consumer, 'candidate/image.png'), PNG.sync.write(image))
  image.data.set([30, 20, 10, 255])
  writeFileSync(join(consumer, 'baseline/image.png'), PNG.sync.write(image))
  writeFileSync(join(consumer, 'statements.json'), `${JSON.stringify({ 'image.png': 'Changed the reviewed foreground and contrast.' })}\n`)
  execFileSync('git', ['init', '--quiet'], { cwd: consumer, stdio: 'pipe' })
  execFileSync('git', ['remote', 'add', 'origin', 'https://github.com/qijenchen-fixtures/packed-cli.git'], { cwd: consumer, stdio: 'pipe' })
  execFileSync('git', ['add', '--', 'src', 'candidate', 'baseline', 'statements.json'], { cwd: consumer, stdio: 'pipe' })
  execFileSync('git', ['-c', 'user.name=Packed CLI Fixture', '-c', 'user.email=packed-cli@example.invalid', '-c', 'commit.gpgsign=false', 'commit', '--quiet', '-m', 'packed cli base'], { cwd: consumer, stdio: 'pipe' })
  execFileSync(process.execPath, ['--', NPM_CLI, 'exec', '--offline', '--', 'qijenchen-ds-visual-baseline', 'plan', '--root', consumer, '--author', 'clean-room-author', '--candidate', 'candidate', '--baseline', 'baseline', '--statements', 'statements.json', '--output', 'visual.json'], {
    cwd: consumer,
    env: { ...process.env, NODE_PATH: join(staging, 'no-ambient-node-path'), npm_config_ignore_scripts: 'true' },
    stdio: 'pipe',
  })
  const visual = JSON.parse(readFileSync(join(consumer, 'visual.json'), 'utf8'))
  assert.equal(visual.pngParserVersion, 'pngjs@7.0.0')
  assert.equal(visual.reviewTrust.status, 'not-activated')
  assert.throws(() => execFileSync(process.execPath, ['--', NPM_CLI, 'exec', '--offline', '--', 'qijenchen-ds-visual-baseline', 'check', '--root', consumer, '--proposal', 'visual.json'], {
    cwd: consumer,
    env: { ...process.env, NODE_PATH: join(staging, 'no-ambient-node-path'), npm_config_ignore_scripts: 'true' },
    stdio: 'pipe',
  }), (error) => {
    assert.equal(error.status, 1)
    assert.match(error.stderr.toString('utf8'), /pending visual changes require --review/)
    return true
  })
})

// ── 升版逐條交代(account)──────────────────────────────────────────────────────────
const behavior = (version, slug, target, o = {}) => entry(version, slug, { surface: 'behavior', target, change: 'behavior', ...o })
const accountFixture = (app = "import { OrderList, notify, type PanelProps } from '@qijenchen/design-system'\nexport const page = () => { notify(); return <OrderList /> }\nexport type P = PanelProps\n") => fixture({
  ...installedPackage('export declare function OrderList(): JSX.Element\nexport declare function notify(): void\nexport interface PanelProps {}\n', {
    '9.9.1': { changes: [
      behavior('9.9.1', 'order-list.rows', 'OrderList 每一列的上下留白'),
      behavior('9.9.1', 'map.zoom', 'RegionMap 縮放'),
    ] },
    '9.9.2': { changes: [
      behavior('9.9.2', 'notify.duration', 'notify() 的停留時間'),
      behavior('9.9.2', 'panel.flush', 'PanelProps.flush'),
      behavior('9.9.2', 'order-list.internal', 'OrderList 內部包裝', { do: '不用改。' }),
      behavior('9.9.2', 'order-list.guard', 'OrderList 外面再包一層框線', { surface: 'rule', change: 'rule', do: '自己包框線的寫法會被擋,拿掉那一層。' }),
      behavior('9.9.2', 'reading-order', '畫面的閱讀順序'),
    ] },
  }),
  [`${DS_DIR}/src/components/OrderList/order-list.tsx`]: 'export function OrderList() { return null }\n',
  [`${DS_DIR}/src/components/RegionMap/region-map.tsx`]: 'export function RegionMap() { return null }\n',
  [`${DS_DIR}/src/components/Panel/panel.tsx`]: 'export interface PanelProps {}\nexport const Panel = () => null\n',
  [`${DS_DIR}/src/lib/notify.ts`]: 'export function notify() {}\n',
  'src/page.tsx': app,
  [ACCOUNT_PATH]: JSON.stringify({ schemaVersion: 1, items: [{ id: 'ORD-7', title: '北區訂單清單的列距', status: 'open' }] }),
})
const accountAt = (root, extra = {}) => accountUpgrade({ repoRoot: root, sourceRoots: ['src'], from: '9.9.0', installed: installedAt(root), ...extra })
const recordAt = (root) => JSON.parse(readFileSync(join(root, ACCOUNT_PATH), 'utf8'))
const answer = (root, answers) => {
  const document = recordAt(root)
  document.dsUpgrade.entries = document.dsUpgrade.entries.map((row) => answers[row.id] ? { id: row.id, ...answers[row.id] } : row)
  writeFileSync(join(root, ACCOUNT_PATH), JSON.stringify(document))
}

test('account:跨兩版一次列完;沒用到、寫明不用改、檢查會擋的自動判,用到的與看不出來的才問', () => {
  const root = accountFixture()
  const { account, complete, report } = accountAt(root)
  assert.equal(complete, false)
  assert.deepEqual(account.entries.map((row) => row.id), ['9.9.1/order-list.rows', '9.9.2/notify.duration', '9.9.2/panel.flush', '9.9.2/reading-order'])
  assert.ok(account.entries.every((row) => row.outcome === 'pending'))
  assert.deepEqual(account.auto.clear, ['9.9.1/map.zoom', '9.9.2/order-list.internal'])
  assert.deepEqual(account.auto.checked, ['9.9.2/order-list.guard'])
  assert.match(report, /✗ `9\.9\.1\/order-list\.rows`[\s\S]*`src\/page\.tsx`:1/)
  assert.deepEqual(recordAt(root).dsUpgrade, account)
  assert.equal(recordAt(root).items[0].id, 'ORD-7', '原本的待辦照留')
})

test('account:產品改成用到那個元件 → 原本自動判不適用的那一條變成要交代(對照:沒用到就不問)', () => {
  const root = accountFixture("import { RegionMap } from '@qijenchen/design-system'\nexport const page = () => <RegionMap />\n")
  const ids = accountAt(root).account.entries.map((row) => row.id)
  assert.ok(ids.includes('9.9.1/map.zoom'))
  assert.ok(!ids.includes('9.9.1/order-list.rows'))
})

test('account:逐條寫了合格的答案才算完成;缺理由、待辦編號不存在都還是沒交代;答案重跑照留', () => {
  const root = accountFixture()
  assert.equal(accountAt(root).complete, false)
  const good = {
    '9.9.1/order-list.rows': { outcome: 'backlog', item: 'ORD-7' },
    '9.9.2/notify.duration': { outcome: 'not-applicable', note: '自己傳了停留時間' },
    '9.9.2/panel.flush': { outcome: 'changed', note: 'src/page.tsx' },
    '9.9.2/reading-order': { outcome: 'changed', note: 'src/page.tsx' },
  }
  answer(root, good)
  const done = accountAt(root)
  assert.equal(done.complete, true)
  assert.match(done.report, /每一條都交代了/)
  for (const [id, bad] of [
    ['9.9.1/order-list.rows', { outcome: 'backlog', item: 'ORD-8' }],
    ['9.9.2/notify.duration', { outcome: 'not-applicable' }],
    ['9.9.2/panel.flush', { outcome: 'changed', note: ' ' }],
    ['9.9.2/reading-order', { outcome: 'pending' }],
  ]) {
    answer(root, { ...good, [id]: bad })
    const result = accountAt(root)
    assert.deepEqual([...result.problems.keys()], [id])
    answer(root, good)
  }
  assert.equal(accountAt(root).complete, true, '改回來就又算完成')
})

test('account:上一版還有沒交代的,再升一版時一起列;交代完的才從終點接著算', () => {
  const root = accountFixture()
  const installed = (version) => { const pkg = installedAt(root); return { ...pkg, version } }
  accountAt(root, { installed: installed('9.9.1') })
  const carried = accountUpgrade({ repoRoot: root, sourceRoots: ['src'], from: '9.9.1', installed: installed('9.9.2') })
  assert.equal(carried.account.from, '9.9.0')
  assert.ok(carried.account.entries.some((row) => row.id === '9.9.1/order-list.rows'))
  const clean = accountFixture()
  accountAt(clean, { installed: installed('9.9.1') })
  answer(clean, { '9.9.1/order-list.rows': { outcome: 'changed', note: 'src/page.tsx' } })
  const next = accountUpgrade({ repoRoot: clean, sourceRoots: ['src'], installed: installed('9.9.2') })
  assert.equal(next.account.from, '9.9.1')
  assert.ok(!next.account.entries.some((row) => row.id === '9.9.1/order-list.rows'))
})

test('account:只看一部分 → 寫明看了哪些、其餘沒看,沒看到的不寫成不適用,紀錄不動、不算完成;看完整個產品就照常', () => {
  const root = accountFixture()
  mkdirSync(join(root, 'apps/map/src'), { recursive: true })
  writeFileSync(join(root, 'apps/map/src/map.tsx'), "import { RegionMap } from '@qijenchen/design-system'\nexport const map = () => <RegionMap />\n")
  writeFileSync(join(root, 'apps/map/build.mjs'), 'export const unrelated = true\n')
  const before = readFileSync(join(root, ACCOUNT_PATH), 'utf8')
  const partial = accountAt(root)
  const zoom = partial.plan.entries.find((row) => row.id === '9.9.1/map.zoom')
  assert.equal(zoom.state, 'unseen')
  assert.deepEqual(partial.account.auto.clear, ['9.9.2/order-list.internal'], '條目自己寫明不用改的跟看了哪裡無關')
  assert.deepEqual(partial.plan.unseen, ['apps/map/src/map.tsx'], '跟 DS 無關的腳本不算沒看')
  assert.equal(partial.complete, false)
  assert.match(partial.report, /只看了 src,其餘沒看\*\*:apps\/map\(1 個檔\)/)
  assert.match(partial.report, /## 沒看完,還不能說不適用\n\n- `9\.9\.1\/map\.zoom`/)
  assert.equal(readFileSync(join(root, ACCOUNT_PATH), 'utf8'), before)
  for (const sourceRoots of [['.'], ['src', 'apps']]) {
    const whole = accountAt(root, { sourceRoots })
    assert.deepEqual(whole.plan.unseen, [])
    assert.ok(whole.account.entries.some((row) => row.id === '9.9.1/map.zoom'), '看完才知道有用到')
    assert.doesNotMatch(whole.report, /其餘沒看|沒看完/)
    assert.deepEqual(recordAt(root).dsUpgrade, whole.account)
  }
})

test('account 指令:還有沒交代的結束碼 1、交代完 0;--dry-run 不寫檔', () => {
  const root = accountFixture()
  const before = readFileSync(join(root, ACCOUNT_PATH), 'utf8')
  const cli = (...extra) => {
    const write = process.stdout.write
    process.stdout.write = () => true
    try { return runCodemodCli(['account', '--root', root, '--source', 'src', '--from', '9.9.0', ...extra], { installed: installedAt(root) }) } finally { process.stdout.write = write }
  }
  assert.equal(cli('--dry-run'), 1)
  assert.equal(readFileSync(join(root, ACCOUNT_PATH), 'utf8'), before)
  assert.throws(() => cli('--report', '../outside.md'), /output must be a file below --root/)
  assert.equal(readFileSync(join(root, ACCOUNT_PATH), 'utf8'), before, '報告路徑指到專案外 → 紀錄也不能先寫進去')
  assert.equal(cli(), 1)
  answer(root, Object.fromEntries(recordAt(root).dsUpgrade.entries.map((row) => [row.id, { outcome: 'not-applicable', note: '這一頁沒有這種畫面' }])))
  assert.equal(cli(), 0)
})

test('guide 指令:印出這一版範本的升級文件,逐位元等於範本那份;多給參數擋下;缺檔或內容不符 = 儀器失效,不印半份', () => {
  const guide = readFileSync(new URL('../../template/ds-product-template/docs/04-ds-upgrade.md', import.meta.url), 'utf8')
  const printed = []
  const write = process.stdout.write
  process.stdout.write = (chunk) => { printed.push(String(chunk)); return true }
  try { assert.equal(runCodemodCli(['guide']), 0) } finally { process.stdout.write = write }
  assert.equal(printed.join(''), guide)
  assert.throws(() => runCodemodCli(['guide', '--root', '.']), /guide does not accept options/)
  const payload = mkdtempSync(join(tmpdir(), 'design-system-codemod-guide-'))
  mkdirSync(join(payload, 'blobs'))
  const at = pathToFileURL(`${payload}/`)
  const sha256 = 'a'.repeat(64)
  for (const files of [[], [{ path: 'docs/04-ds-upgrade.md', sha256 }]]) {
    writeFileSync(join(payload, 'manifest.json'), JSON.stringify({ files }))
    assert.throws(() => readUpgradeGuide(at), CodemodInstrumentError)
  }
  writeFileSync(join(payload, 'blobs', `${sha256}.blob`), '被改過的內容')
  assert.throws(() => readUpgradeGuide(at), /does not match its sha256/)
})
