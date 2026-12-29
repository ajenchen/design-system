// scripts/lib/repo-scratch.mjs 的兩面對照組(0.1.0-beta.167:BL-534 與同族)。
// 造一份「暫存目錄上層有別的 node_modules」的環境(上層放一份假的 react 0.0.0-poison),同一個裸模組 react:
//   os.tmpdir() 底下的探針資料夾 → 解析到上層那一份(改前的寫法;對照組證明儀器看得到汙染);
//   repoScratchDir() 開的資料夾 → 解析到 repo 自己的 react(就算 TMPDIR 指著汙染的那一層也一樣)。
// 共用前提檢查(foreignModuleFiles / foreignModulesInMeta)的判定表,與真的打包一次:暫存目錄上層那一份 react 被打包進去 → 指名它。
// 指定從別處解析、要某個大版號的打包(React 19 那幾支):那裡沒裝時不得悄悄往上拿 repo 根的那一份。
// 另守同族:哪些閘要守由原始碼算(凡是開暫存資料夾、又在同一支檔裡打包或解析的閘,見 probeGates),不寫死;每一支要嘛用 repoScratchDir
// 開暫存、閉包裡有前提檢查,要嘛列在 TMPDIR_OK 並寫理由。新寫的閘用 os.tmpdir() 開探針 → 紅;理由過期(那支已改好或已不打包)→ 也紅。不連網,約 2 秒。
// @implements packages/design-system/ds-canonical/rules/meta-patterns.md#M32 「任何量測／閘在拿它的**綠燈**當證據前,必須先證明它**在該紅的時候會紅**」
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { build } from 'esbuild'
import { InstrumentError, REACT19_TEMPLATE, bundleDsHarness } from '../../lib/ds-source-harness.mjs'
import { REPO_ROOT, REPO_SCRATCH_DIR, foreignModuleFiles, foreignModulesInMeta, repoScratchDir } from '../../lib/repo-scratch.mjs'

function poisonedTmp() {
  // 解析結果是實際路徑(/tmp 在 macOS 是 /private/tmp 的連結),比對前先取實際路徑
  const poison = realpathSync(mkdtempSync(join(tmpdir(), 'repo-scratch-poison-')))
  mkdirSync(join(poison, 'node_modules', 'react'), { recursive: true })
  writeFileSync(join(poison, 'node_modules', 'react', 'package.json'), JSON.stringify({ name: 'react', version: '0.0.0-poison', main: 'index.js' }))
  writeFileSync(join(poison, 'node_modules', 'react', 'index.js'), "module.exports = 'poison'\n")
  mkdirSync(join(poison, 't'))
  return poison
}
// 解析在另開的 node 行程裡做(腳本名寫死、cwd 指到被測的資料夾):harness 來源清單不收測試檔自己用 createRequire 載模組
const reactFrom = (dir) => {
  writeFileSync(join(dir, 'resolve-react.cjs'), "process.stdout.write(require.resolve('react'))\n")
  const r = spawnSync(process.execPath, ['--', 'resolve-react.cjs'], { cwd: dir, encoding: 'utf8', timeout: 30_000 })
  assert.equal(r.status, 0, `解析探針結束碼 ${r.status}:${r.stderr}`)
  return r.stdout
}

test('暫存目錄上層有別的 react:os.tmpdir() 底下解析到它(改前),repoScratchDir 底下解析到 repo 的(改後)', () => {
  const poison = poisonedTmp()
  const savedTmp = process.env.TMPDIR
  let scratch = null
  try {
    process.env.TMPDIR = join(poison, 't')
    // 對照組(改前的寫法):探針放在 os.tmpdir() 底下 → 往上先碰到汙染的那一份
    const before = mkdtempSync(join(tmpdir(), 'probe-'))
    assert.ok(reactFrom(before).startsWith(join(poison, 'node_modules') + sep), `對照組不成立:os.tmpdir() 底下應解析到汙染的 react,實得 ${reactFrom(before)}`)
    // 改後:同一個 TMPDIR 下,repoScratchDir 開在 repo 的 tmp/gate-scratch/ → 解析到 repo 自己的 react
    scratch = repoScratchDir('probe-')
    assert.ok(scratch.startsWith(join(REPO_ROOT, REPO_SCRATCH_DIR) + sep), `暫存資料夾應在 repo 的 ${REPO_SCRATCH_DIR}/ 底下,實得 ${scratch}`)
    assert.equal(reactFrom(scratch), realpathSync(join(REPO_ROOT, 'node_modules', 'react', 'index.js')))
    assert.ok(!reactFrom(scratch).startsWith(poison), '不得解析到暫存目錄上層的那一份')
  } finally {
    if (savedTmp === undefined) delete process.env.TMPDIR
    else process.env.TMPDIR = savedTmp
    if (scratch) rmSync(scratch, { recursive: true, force: true })
    rmSync(poison, { recursive: true, force: true })
  }
})

test('共用前提檢查的判定表:路徑含 node_modules、實際位置不在 repo(或准許的根)裡才算借到外面', () => {
  const outside = realpathSync(mkdtempSync(join(tmpdir(), 'repo-scratch-foreign-')))
  try {
    mkdirSync(join(outside, 'node_modules', 'x'), { recursive: true })
    writeFileSync(join(outside, 'node_modules', 'x', 'index.js'), '')
    // repo 裡指到外面的捷徑:實際位置在外面 → 算借到外面(捷徑本身在 repo 裡不算數)
    const scratch = repoScratchDir('foreign-link-')
    try {
      mkdirSync(join(scratch, 'node_modules'))
      symlinkSync(join(outside, 'node_modules', 'x'), join(scratch, 'node_modules', 'x'))
      const rows = [
        [join(REPO_ROOT, 'node_modules', 'react', 'index.js'), []],
        [join(REPO_ROOT, 'packages', 'design-system', 'src', 'index.ts'), []],
        [join(outside, 'node_modules', 'x', 'index.js'), [join(outside, 'node_modules', 'x', 'index.js')]],
        [join(outside, 'src', 'a.ts'), []],
        [join(scratch, 'node_modules', 'x', 'index.js'), [join(outside, 'node_modules', 'x', 'index.js')]],
      ]
      for (const [file, want] of rows) assert.deepEqual(foreignModuleFiles([file]), want, file)
      assert.deepEqual(foreignModuleFiles([join(outside, 'node_modules', 'x', 'index.js')], { allow: [outside] }), [], 'allow 列的根(例:要量的那棵樹)算裡面')
    } finally { rmSync(scratch, { recursive: true, force: true }) }
  } finally { rmSync(outside, { recursive: true, force: true }) }
})

test('真的打包一次:探針在 os.tmpdir() 底下 → 上層那一份 react 被打包進去,前提檢查指名它;在 repoScratchDir 底下 → 0 個', async () => {
  const poison = poisonedTmp()
  let scratch = null
  try {
    const bundleFrom = async (dir) => {
      writeFileSync(join(dir, 'probe.js'), "module.exports = require('react')\n")
      const result = await build({ entryPoints: [join(dir, 'probe.js')], bundle: true, write: false, metafile: true, platform: 'node', logLevel: 'silent', absWorkingDir: REPO_ROOT })
      return foreignModulesInMeta(result.metafile, { cwd: REPO_ROOT })
    }
    const before = await bundleFrom(join(poison, 't'))
    assert.deepEqual(before, [join(poison, 'node_modules', 'react', 'index.js')], '對照組不成立:os.tmpdir() 底下的探針應打包進上層那一份 react')
    scratch = repoScratchDir('probe-')
    assert.deepEqual(await bundleFrom(scratch), [], 'repoScratchDir 底下的探針只打包 repo 那一份')
  } finally {
    if (scratch) rmSync(scratch, { recursive: true, force: true })
    rmSync(poison, { recursive: true, force: true })
  }
})

test('指定要 React 19 的打包(bundleDsHarness 的 resolveFrom 寫了 major):那裡沒裝 → 講清楚缺什麼,不悄悄拿 repo 根的那一份;裝了 → 照打包(BL-1472)', async () => {
  const scratch = repoScratchDir('react-major-')
  try {
    writeFileSync(join(scratch, 'package.json'), '{}')
    const from = { ...REACT19_TEMPLATE, dir: scratch }
    const bundle = (resolveFrom) => bundleDsHarness({ root: REPO_ROOT, harness: "import { version } from 'react'\nimport { version as dom } from 'react-dom'\nconsole.log(version, dom)\n", harnessName: 'probe', resolveFrom })
    const rootVersion = JSON.parse(readFileSync(join(REPO_ROOT, 'node_modules', 'react', 'package.json'), 'utf8')).version
    assert.equal(REACT19_TEMPLATE.major, 19, '要 React 19 的那幾支都用這一份,少了 major 就回到不驗')
    // 對照組(改前):不驗版本 → 打包成功,裡面是 repo 根的那一份
    assert.ok((await bundle({ ...from, major: undefined })).includes(rootVersion), '對照組不成立:沒裝時應往上拿到 repo 根的 react')
    // 要一個 repo 根不會有的大版號:根哪天升到 19 這一條照樣量得到
    await assert.rejects(bundle({ ...from, major: 99 }), (error) => error instanceof InstrumentError && error.message.includes('要 react 99') && error.message.includes(rootVersion) && error.message.includes('npm ci'))
    for (const name of from.packages) {
      mkdirSync(join(scratch, 'node_modules', name), { recursive: true })
      writeFileSync(join(scratch, 'node_modules', name, 'package.json'), JSON.stringify({ name, version: name === 'react' ? '99.1.0' : '18.0.0', main: 'index.js' }))
      writeFileSync(join(scratch, 'node_modules', name, 'index.js'), "exports.version = '99.1.0-probe'\n")
    }
    // 只裝對一半也不算
    await assert.rejects(bundle({ ...from, major: 99 }), /要 react-dom 99/)
    writeFileSync(join(scratch, 'node_modules', 'react-dom', 'package.json'), JSON.stringify({ name: 'react-dom', version: '99.1.0', main: 'index.js' }))
    assert.ok((await bundle({ ...from, major: 99 })).includes('99.1.0-probe'))
  } finally { rmSync(scratch, { recursive: true, force: true }) }
})

// ── 同族由原始碼算(不寫死名單)────────────────────────────────────────────────────────────
// 「打包或解析探針的閘」= 同一支檔裡開暫存資料夾(mkdtempSync / repoScratchDir),又打包(esbuild)或解析(TypeScript program、
// 收一棵樹去打包 / 解析的 lib 入口 bundleDsHarness / measureSurface / measureExports)。只看檔案自己(不看它 import 的 lib):
// 只是 import 了一支內部用 TypeScript 的 lib、暫存放的是別的東西,不算 —— 那種一抓四十幾支,判不出東西。
// Node 執行期 import 暫存裡的檔(previous-release-upgrade-compat、button-variant R6)不在這一類:那些檔沒有裸模組的執行期匯入(0.1.0-beta.167 逐支判過)。
const PROBE_RE = /from\s+['"]esbuild['"]|import\(\s*['"]esbuild['"]\s*\)|['"]\.bin['"],\s*['"]esbuild['"]|\.bin\/esbuild|\.createProgram\(|\bresolveModuleName\(|\bbundleDsHarness\(|\bmeasureSurface\(|\bmeasureExports\(/
const TEMP_RE = /\bmkdtempSync\(|\brepoScratchDir\(/
const TMPDIR_MKDTEMP_RE = /mkdtempSync\([^)]*tmpdir\(\)/
const PREMISE_RE = /\bforeignModuleFiles\(|\bforeignModulesInMeta(?:file)?\(/
const SELF = new Set(['scripts/lib/repo-scratch.mjs', 'scripts/tests/lib/test-repo-scratch.mjs'])
/** 用 os.tmpdir() 開暫存也對的那幾支(逐支判過,理由寫在這裡;那支改好或不再打包 / 解析就要拿掉這一列)。 */
const TMPDIR_OK = {
  'scripts/gates/browser/data-table-invariants.mjs': '暫存只放開發模式 Storybook 的建置輸出(storybook build 的入口與工作目錄都在 repo);打包走 bundleDsHarness,從 DS 原始碼起算解析、輸出不落地,前提檢查在 ds-source-harness',
  'scripts/gates/browser/drag-announcement-invariant.mjs': '暫存只放 bundleDsHarness 打包好的輸出(依賴全打進去,從 DS 原始碼起算解析,前提檢查在 ds-source-harness)',
  'scripts/gates/browser/i18n-en-us-labels-invariant.mjs': '同上;另一次 esbuild 的 resolveDir 是 repo 裡的 en-us.ts',
  'scripts/gates/static/check-field-cascade-resolve.mjs': '暫存只放 bundleDsHarness 打包好的輸出(同上)',
  'scripts/tools/date-segment-format-invariant.mjs': '暫存只放 bundleDsHarness 打包好的輸出(同上)',
  'scripts/tools/i18n-labels-override-invariant.mjs': '暫存只放 bundleDsHarness 打包好的輸出(同上)',
  'scripts/tools/state-compare.mjs': '暫存只放拍下來的圖與結果;打包從 --source 那棵樹起算解析,前提檢查在 ds-source-harness',
  'scripts/lib/storybook-css-fixture.mjs': 'esbuild 的入口在 repo 裡(夾具原始碼),暫存只放打包輸出與 CSS',
  'scripts/lib/i18n-catalog.mjs': 'selftest 的合成樹自帶 stub,沒有裸模組可借',
  'scripts/tests/lib/test-ci-control-scope.mjs': '暫存只放假的檢查與步驟腳本(檢查只印自己收到的參數,沒有裸模組);另一次 esbuild 的 resolveDir 是 repo 裡的設計系統原始碼夾,不從暫存起算',
  'scripts/tests/gates/static/test-governance-build-graph.mjs': '刻意造不在 repo 裡的隔離 workspace(node_modules 捷徑指 repo 的依賴),測的就是這個情境;打包的 absWorkingDir 是 repo',
  'scripts/tests/test-design-system-codemod.mjs': '模擬使用端專案(夾具自帶 node_modules/@qijenchen/design-system),要的是上層沒有 repo 的套件',
  'scripts/tests/test-rewrite-declaration-path-aliases.mjs': '夾具只有相對匯入與路徑別名、沒有裸模組;而且是使用端視角的編譯,上層不該有 repo 的套件',
}
const trackedMjs = () => {
  const out = spawnSync('git', ['ls-files', '-z', '--', '*.mjs'], { cwd: REPO_ROOT, encoding: 'utf8' })
  assert.equal(out.status, 0, `git ls-files 失敗:${out.stderr}`)
  return out.stdout.split('\0').filter(Boolean)
}
const IMPORT_RE = /(?:from\s+|import\s*\(\s*)['"](\.{1,2}\/[^'"]+)['"]/g
/** 檔案本身加它 import 的 repo 內模組(遞迴)裡,有沒有呼叫前提檢查 */
function premiseInClosure(file, read) {
  const seen = new Set([file])
  const queue = [file]
  while (queue.length) {
    const current = queue.shift()
    const text = read(current)
    // 定義那一支(repo-scratch.mjs)不算:要的是有人真的呼叫它
    if (!SELF.has(current) && PREMISE_RE.test(text)) return true
    for (const match of text.matchAll(IMPORT_RE)) {
      const next = relative(REPO_ROOT, resolve(REPO_ROOT, dirname(current), match[1]))
      if (!seen.has(next) && existsSync(join(REPO_ROOT, next))) { seen.add(next); queue.push(next) }
    }
  }
  return false
}
/** 打包或解析探針的閘(由原始碼算) */
export function probeGates(files, read) {
  return files.filter((file) => !SELF.has(file)).filter((file) => { const text = read(file); return TEMP_RE.test(text) && PROBE_RE.test(text) })
}

test('打包或解析探針的閘(由原始碼算):用 repoScratchDir 開暫存、閉包裡有前提檢查;用 os.tmpdir() 的要列在 TMPDIR_OK 並寫理由', () => {
  const cache = new Map()
  const read = (file) => { if (!cache.has(file)) cache.set(file, readFileSync(join(REPO_ROOT, file), 'utf8')); return cache.get(file) }
  const gates = probeGates(trackedMjs(), read)
  assert.ok(gates.length >= 4, `量具沒有眼睛:只算出 ${gates.length} 支(至少有 public-surface / button-variant / rating / link 四支)`)
  const problems = []
  for (const file of gates) {
    const text = read(file)
    if (TMPDIR_OK[file]) {
      if (!TMPDIR_MKDTEMP_RE.test(text)) problems.push(`${file}:已不在 os.tmpdir() 開暫存,TMPDIR_OK 的理由過期,拿掉那一列`)
      continue
    }
    if (!/\brepoScratchDir\(/.test(text) || TMPDIR_MKDTEMP_RE.test(text)) problems.push(`${file}:打包或解析探針,卻用 os.tmpdir() 開暫存 —— 改用 scripts/lib/repo-scratch.mjs repoScratchDir,或在 TMPDIR_OK 寫理由`)
    else if (!premiseInClosure(file, read)) problems.push(`${file}:用了 repoScratchDir,但沒有前提檢查(foreignModuleFiles / foreignModulesInMeta)—— repo 缺套件時仍會借到 repo 上層那一份`)
  }
  for (const file of Object.keys(TMPDIR_OK)) if (!gates.includes(file)) problems.push(`${file}:不再是打包或解析探針的閘(或檔案不在了),TMPDIR_OK 那一列過期`)
  assert.deepEqual(problems, [])
  assert.equal(relative(REPO_ROOT, join(REPO_ROOT, REPO_SCRATCH_DIR)).split(sep)[0], 'tmp', '暫存根要在 .gitignore 排除的 tmp/ 底下')
})

test('同族判定的對照組:新寫一支用 os.tmpdir() 開探針又打包的閘 → 被算進來而且紅;改用 repoScratchDir 但沒有前提檢查 → 也紅', () => {
  const files = {
    'scripts/gates/static/new-probe-gate.mjs': "import { build } from 'esbuild'\nconst dir = mkdtempSync(join(tmpdir(), 'x-'))\n",
    'scripts/gates/static/new-probe-gate-2.mjs': "const dir = repoScratchDir('x-')\nspawnSync(join(ROOT, 'node_modules', '.bin', 'esbuild'), [])\n",
    'scripts/gates/static/only-output.mjs': "const dir = mkdtempSync(join(tmpdir(), 'x-'))\nwriteFileSync(join(dir, 'a.json'), '{}')\n",
  }
  const gates = probeGates(Object.keys(files), (file) => files[file])
  assert.deepEqual(gates, ['scripts/gates/static/new-probe-gate.mjs', 'scripts/gates/static/new-probe-gate-2.mjs'], '只寫輸出的不算打包或解析探針')
  assert.ok(TMPDIR_MKDTEMP_RE.test(files[gates[0]]) && !TMPDIR_OK[gates[0]], '第一支:os.tmpdir() 開探針、沒有理由 → 紅')
  assert.ok(!PREMISE_RE.test(files[gates[1]]), '第二支:沒有前提檢查 → 紅')
})
