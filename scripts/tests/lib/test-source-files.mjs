#!/usr/bin/env node
/**
 * 「要看的檔不見了,檢查不得說沒有問題」(BL-1551)。
 *
 * @gate-contract
 *   保證: 抄一份沒有 components/ 與 patterns/ 的樹,scripts/gates/static/ 裡每一支列 DS 原始碼的檢查都要紅;用共用列檔函式的,還要寫明少了哪一個夾。
 *         哪些要跑是從原始碼自動列的(寫到 DS 原始碼夾、而且自己列檔),新加的檢查不用登記就會被跑到。
 *   紅: 有一支照樣綠 → 指名;GREEN_IS_RIGHT 裡已經會紅、或已經不在名單範圍的 → 也紅(過期的例外)。
 *   綠: 全部照預期;只寫暫存夾,不改 repo,不讀時間。
 */
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { availableParallelism, tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { splitNulPaths } from '../../lib/git-nul-paths.mjs'
import { maskComments } from '../../lib/source-comments.mjs'
import { NothingToCheckError, sourceFiles } from '../../lib/source-files.mjs'

const ROOT = fileURLToPath(new URL('../../..', import.meta.url))
const GATES = 'scripts/gates/static'
const DS_SRC = 'packages/design-system/src'
/** 整個原始碼夾,或元件 / 樣式夾;只讀 tokens 某一檔的不算 */
const LISTS_UNITS = new RegExp(`${DS_SRC}(?:['"\`]|/(?:\\*|\\{|components|patterns))`)

/** 元件與樣式夾不見時,綠是對的:它要看的不在那兩個夾。例外要寫它看的是什麼。 */
const GREEN_IS_RIGHT = new Map([
  ['token-allowlist-invariant.mjs', '只看 tokens 底下的 css 與登記檔'],
  ['ds-range-latest-root.mjs', '--check 只比 package.json 與兩份鎖檔;原始碼是給瀏覽器那一趟整包複製用的'],
])

/** 列 DS 原始碼的檢查:程式(不算註解)裡寫到那個夾,而且自己列檔。 */
function gatesListingDsSource() {
  return readdirSync(join(ROOT, GATES)).filter((name) => name.endsWith('.mjs')).filter((name) => {
    const code = maskComments(readFileSync(join(ROOT, GATES, name), 'utf8'))
    return LISTS_UNITS.test(code) && /\b(?:readdirSync|globSync|sourceFiles|shippedFiles)\(/.test(code)
  })
}

// ── 列檔函式自己 ──
const scratch = mkdtempSync(join(tmpdir(), 'source-files-'))
assert.ok(scratch)
try {
  const put = (path) => { mkdirSync(dirname(join(scratch, path)), { recursive: true }); writeFileSync(join(scratch, path), '') }
  for (const path of ['a/components/x.tsx', 'a/lib/y.tsx', 'a/node_modules/z.tsx', 'b/n.md']) put(path)
  const list = (...args) => sourceFiles(args[0], args[1], { root: scratch, ...args[2] })
  const missing = (name, run) => assert.throws(run, (error) => error instanceof NothingToCheckError && error.message.includes(name), name)
  assert.deepEqual(list('a', /\.tsx$/), ['a/components/x.tsx', 'a/lib/y.tsx'], '排序過、不進 node_modules')
  assert.deepEqual(list('a', /\.tsx$/, { skip: ['lib'] }), ['a/components/x.tsx'])
  assert.deepEqual(list('a/**/*.tsx'), ['a/components/x.tsx', 'a/lib/y.tsx'], 'glob 同一套規則')
  missing('b', () => list(['a/**/*.tsx', 'b/**/*.tsx']))
  missing('c', () => list(['a', 'c'], /\.tsx$/))
  missing('b', () => list(['a', 'b'], /\.tsx$/))
  missing('a/patterns', () => list('a', /\.tsx$/, { inside: ['components', 'patterns'] }))

  // ── 每一支檢查:在少了元件的樹上跑 ──
  const tree = join(scratch, 'tree')
  const gone = new RegExp(`^${DS_SRC}/(?:components|patterns)/`)
  const tracked = splitNulPaths(execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', 'scripts', 'packages', 'apps', 'governance', 'infra', 'package.json', 'package-lock.json', 'AGENTS.md', 'CLAUDE.md'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }))
  for (const path of tracked) if (!gone.test(path) && existsSync(join(ROOT, path)) && !/\.(?:png|jpe?g|gif|mp4|woff2?)$/.test(path)) cpSync(join(ROOT, path), join(tree, path))
  symlinkSync(join(ROOT, 'node_modules'), join(tree, 'node_modules'))
  const gates = gatesListingDsSource()
  assert.ok(gates.length >= 30, `只認出 ${gates.length} 支列 DS 原始碼的檢查 —— 認法壞了`)
  const problems = [...GREEN_IS_RIGHT.keys()].filter((name) => !gates.includes(name)).map((name) => `${name}:例外過期(已經不列 DS 原始碼)`)
  const queue = [...gates]
  const worker = async () => {
    for (let name = queue.shift(); name; name = queue.shift()) {
      const { code, out } = await new Promise((done) => {
        const child = spawn(process.execPath, [join(GATES, name), '--check'], { cwd: tree })
        let out = ''
        child.stdout.on('data', (chunk) => { out += chunk })
        child.stderr.on('data', (chunk) => { out += chunk })
        child.on('close', (code) => done({ code, out }))
      })
      const shared = /\b(?:sourceFiles|requireSubjects|shippedFiles)\(/.test(readFileSync(join(ROOT, GATES, name), 'utf8'))
      if (GREEN_IS_RIGHT.has(name)) { if (code !== 0) problems.push(`${name}:例外過期(已經會紅)`) }
      else if (code === 0) problems.push(`${name}:元件與樣式夾整個不見,照樣綠 —— ${out.trim().split('\n').at(-1).slice(0, 120)}`)
      else if (shared && !/沒有東西可檢查|ENOENT: .*packages\/design-system\/src/.test(out)) problems.push(`${name}:紅了,但沒寫明少了哪一個夾 —— ${out.trim().split('\n').at(-1).slice(0, 120)}`)
    }
  }
  await Promise.all(Array.from({ length: availableParallelism() }, worker))
  assert.deepEqual(problems.sort(), [])
  console.log(`✓ 列檔函式;${gates.length} 支列 DS 原始碼的檢查,元件不見時都不說沒有問題(例外 ${GREEN_IS_RIGHT.size} 支)`)
} finally {
  rmSync(scratch, { recursive: true, force: true })
}
