// scripts/lib/repo-scratch.mjs 的兩面對照組(0.1.0-beta.167:BL-534 與同族)。
// 造一份「暫存目錄上層有別的 node_modules」的環境(上層放一份假的 react 0.0.0-poison),同一個裸模組 react:
//   os.tmpdir() 底下的探針資料夾 → 解析到上層那一份(改前的寫法;對照組證明儀器看得到汙染);
//   repoScratchDir() 開的資料夾 → 解析到 repo 自己的 react(就算 TMPDIR 指著汙染的那一層也一樣)。
// 另守同族:改過的幾支閘不得再用 os.tmpdir() 開探針 / 解 tag 的資料夾(改回去就紅)。不連網,約 1 秒。
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join, relative, sep } from 'node:path'
import { REPO_ROOT, REPO_SCRATCH_DIR, repoScratchDir } from '../../lib/repo-scratch.mjs'

function poisonedTmp() {
  // 解析結果是實際路徑(/tmp 在 macOS 是 /private/tmp 的連結),比對前先取實際路徑
  const poison = realpathSync(mkdtempSync(join(tmpdir(), 'repo-scratch-poison-')))
  mkdirSync(join(poison, 'node_modules', 'react'), { recursive: true })
  writeFileSync(join(poison, 'node_modules', 'react', 'package.json'), JSON.stringify({ name: 'react', version: '0.0.0-poison', main: 'index.js' }))
  writeFileSync(join(poison, 'node_modules', 'react', 'index.js'), "module.exports = 'poison'\n")
  mkdirSync(join(poison, 't'))
  return poison
}
const reactFrom = (dir) => createRequire(join(dir, 'probe.cjs')).resolve('react')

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
    assert.equal(reactFrom(scratch), createRequire(join(REPO_ROOT, 'package.json')).resolve('react'))
    assert.ok(!reactFrom(scratch).startsWith(poison), '不得解析到暫存目錄上層的那一份')
  } finally {
    if (savedTmp === undefined) delete process.env.TMPDIR
    else process.env.TMPDIR = savedTmp
    if (scratch) rmSync(scratch, { recursive: true, force: true })
    rmSync(poison, { recursive: true, force: true })
  }
})

// 同族(探針 / 打包夾具 / 解開的 tag 要用 repo 的套件):改成 repoScratchDir 的每一支。改回 os.tmpdir() → 紅。
// 不在這裡的同形呼叫點與判定(打包全收進 bundle、只寫輸出、全新消費端安裝要的是上層沒有 node_modules)寫在 0.1.0-beta.167 的待辦證據。
const CONSUMERS = [
  'scripts/gates/static/public-surface-invariant.mjs',
  'scripts/gates/browser/button-variant-invariant.mjs',
  'scripts/tools/rating-field-size-invariant.mjs',
  'scripts/tools/link-input-url-display-invariant.mjs',
]
test('同族的閘都用 repoScratchDir,不再用 os.tmpdir() 開探針 / 解 tag 的資料夾', () => {
  for (const file of CONSUMERS) {
    const text = readFileSync(join(REPO_ROOT, file), 'utf8')
    assert.match(text, /repoScratchDir\(/, `${file} 沒有用 repoScratchDir`)
    assert.doesNotMatch(text, /mkdtempSync\([^)]*tmpdir\(\)/, `${file} 還在 os.tmpdir() 底下開暫存資料夾`)
  }
  assert.equal(relative(REPO_ROOT, join(REPO_ROOT, REPO_SCRATCH_DIR)).split(sep)[0], 'tmp', '暫存根要在 .gitignore 排除的 tmp/ 底下')
})
