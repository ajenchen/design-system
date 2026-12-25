// scripts/lib/git-path-at-rev.mjs 的兩面測試(M32 對照組:該讀到舊內容的要讀到、該是 null 的要是 null、量不到的要丟錯)。
// @implements packages/design-system/ds-canonical/rules/meta-patterns.md#M37 「量測拿到 `NaN`／空集合／零筆,代表的是「這次沒看到」,不是「那件事沒發生」」
// 全部在 mkdtemp 的暫存 git repo 跑,不連網、不寫本 repo(最後一題只唯讀量本 repo HEAD 的檔案大小);重跑結果相同。CI:ci.yml governance-control-plane
// 「Deterministic checks that used to run only in skills / weekly / hooks(BL-279)」那一步。
//
// @gate-contract
//   保證: 現在的路徑在某個 commit 時「搬過」→ 讀到舊路徑那一份;「真的新加」→ null;rev 讀不到 / 證明不了沒有 → 丟錯(不是 null)。
//         另重現 0.1.0-beta.162 DataTable 逐像素閘的症狀:宣告清單搬過檔,基準用新路徑讀不到 → 兩筆舊宣告同時生效、丟例外;
//         跟著改名讀 → 只有這一次新加的那一筆生效;搬檔那一步沒改、之後才大改(兩端相似度 < 50%)→ 逐個 commit 追得到舊路徑
//         (只比兩端的對照組認不出);淺 clone / 逐個追失敗 → 丟錯
//         共用緩衝上限 GIT_OUTPUT_MAX_BYTES(0.1.0-beta.168;住 scripts/lib/git-output-cap.mjs):超過 1 MiB 的 git show,修前寫法(不帶 maxBuffer)ENOBUFS、
//         帶共用上限(execFileSync / spawnGitRunner / readFileAtRev / 封閉 git)讀得完整;真 repo 最大的追蹤檔到上限的 1/4 就紅
//         列檔名怎麼切(BL-832;住 scripts/lib/git-nul-paths.mjs):真 repo、檔名有中文與空白,不帶 -z 用換行切讀錯(對照組),
//         帶 -z 交給 splitNulPaths / parseStatusPathsZ / parseNameStatusZ 讀對,改名取新路徑
//   紅: 任一面錯(搬過的讀成 null、新加的讀到東西、讀不到被當成 null、對照組的天真讀法沒有失敗、
//       修前寫法讀超過 1 MiB 的檔沒有 ENOBUFS、共用上限讀不完整、最大的追蹤檔到上限的 1/4)→ 斷言失敗、exit 1
//   綠: 全部符合 → exit 0
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { GitPathAtRevError, createGitPathReader, parseRenameLog, parseRenameStatus, pathAtRev, readFileAtRev, spawnGitRunner } from '../../lib/git-path-at-rev.mjs'
import { parseNameStatusZ, parseStatusPathsZ, splitNulPaths } from '../../lib/git-nul-paths.mjs'
import { GIT_OUTPUT_MAX_BYTES } from '../../lib/git-output-cap.mjs'
import { runClosedGit } from '../../lib/closed-tool-execution.mjs'
import { activeDeclarations, parseDeclarations } from '../../lib/data-table-baseline-judge.mjs'

const MOVED_FROM = 'scripts/declared.json'
const MOVED_TO = 'scripts/data/declared.json'
const FRESH = 'scripts/data/fresh.json'
const KEPT = 'package.json'

const entry = (key, change) => ({ key, change, reason: `${change} 讓 ${key} 這一則的畫面變了;這一句只是夾具,讓兩版內容夠相似、git 認得出是改名(相似度 ≥ 50%)` })
const BASE_DOC = { schemaVersion: 1, entries: [entry('stories|agentpanel--fab', 'BL-168 (3)'), entry('stories|agentpanel--fab', 'BL-233 (scroll-area 1.4.1)')] }
const HEAD_DOC = { schemaVersion: 1, entries: [...BASE_DOC.entries, entry('stories|datatable--subtask', 'BL-316')] }
const json = (value) => `${JSON.stringify(value, null, 2)}\n`

/** 暫存 repo:base = 清單在舊路徑;head = 搬到 scripts/data/ 並多一筆、另新加一個檔、package.json 原地改 */
function fixtureRepo() {
  const dir = mkdtempSync(join(tmpdir(), 'git-path-at-rev-'))
  if (!dir || !existsSync(dir)) throw new Error('mktemp 失敗')
  const run = (...args) => spawnSync('git', args, { cwd: dir, encoding: 'utf8' })
  const git = (...args) => {
    const r = run(...args)
    if (r.status !== 0) throw new Error(`夾具 git ${args.join(' ')} 失敗:${r.stderr}`)
    return r.stdout.trim()
  }
  const write = (path, text) => { mkdirSync(dirname(join(dir, path)), { recursive: true }); writeFileSync(join(dir, path), text) }
  git('init', '-q', '-b', 'main')
  git('config', 'user.email', 'fixture@example.invalid')
  git('config', 'user.name', 'fixture')
  git('config', 'commit.gpgsign', 'false')
  write(MOVED_FROM, json(BASE_DOC))
  write(KEPT, json({ name: 'fixture', version: '1.0.0' }))
  git('add', '-A')
  git('commit', '-q', '-m', 'base')
  const base = git('rev-parse', 'HEAD')
  mkdirSync(dirname(join(dir, MOVED_TO)), { recursive: true })
  git('mv', MOVED_FROM, MOVED_TO)
  write(MOVED_TO, json(HEAD_DOC))
  write(FRESH, json({ fresh: true }))
  write(KEPT, json({ name: 'fixture', version: '1.0.1' }))
  git('add', '-A')
  git('commit', '-q', '-m', 'move')
  return { dir, base, run, cleanup: () => rmSync(dir, { recursive: true, force: true }) }
}

test('搬過的檔:用新路徑讀基準 → 讀到舊路徑那一份;對照組:天真的 git show <基準>:<新路徑> 讀不到', () => {
  const repo = fixtureRepo()
  try {
    const naive = repo.run('show', `${repo.base}:${MOVED_TO}`)
    assert.notEqual(naive.status, 0, '對照組:天真讀法必須失敗(否則這支測試證明不了任何事)')
    const shown = readFileAtRev(repo.base, MOVED_TO, { root: repo.dir })
    assert.equal(shown?.path, MOVED_FROM, '回報的是那時候的路徑')
    assert.deepEqual(JSON.parse(shown.text), BASE_DOC, '內容是基準那一份,不是現在這一份')
    assert.equal(pathAtRev(repo.base, MOVED_TO, { root: repo.dir }), MOVED_FROM)
  } finally { repo.cleanup() }
})

test('真的新加的檔 → null;原地改的檔 → 原路徑、舊內容', () => {
  const repo = fixtureRepo()
  try {
    const reader = createGitPathReader({ root: repo.dir })
    assert.equal(reader.readAt(repo.base, FRESH), null, '基準確定沒有 → null')
    assert.equal(reader.pathAt(repo.base, FRESH), null)
    const kept = reader.readAt(repo.base, KEPT)
    assert.equal(kept?.path, KEPT)
    assert.equal(JSON.parse(kept.text).version, '1.0.0')
    assert.equal(reader.pathAt('HEAD', MOVED_TO), MOVED_TO, 'HEAD 自己那一份 = 原路徑')
  } finally { repo.cleanup() }
})

test('改名偵測不得帶路徑限定:限定成新路徑時 git 配不成對(這支不帶,所以認得出)', () => {
  const repo = fixtureRepo()
  try {
    const limited = repo.run('diff', '-M', '--name-status', '--diff-filter=R', repo.base, 'HEAD', '--', MOVED_TO)
    assert.equal(limited.status, 0)
    assert.equal(limited.stdout.trim(), '', '對照組:限定路徑的改名偵測是空的')
    const renames = createGitPathReader({ root: repo.dir }).renamesFrom(repo.base)
    assert.equal(renames.get(MOVED_TO), MOVED_FROM)
    assert.equal(renames.has(FRESH), false)
  } finally { repo.cleanup() }
})

test('讀不到 ≠ 沒有:rev 不存在 → 丟錯;假 git 證明不了「那棵樹沒有」→ 丟錯,不回 null', () => {
  const repo = fixtureRepo()
  try {
    assert.throws(() => readFileAtRev('no-such-ref', KEPT, { root: repo.dir }), GitPathAtRevError)
    assert.throws(() => pathAtRev('no-such-ref', FRESH, { root: repo.dir }), GitPathAtRevError)
  } finally { repo.cleanup() }
  // show 失敗、改名表空、cat-file 沒說是 commit(例:網路檔案系統壞掉、假的 origin/main)→ 量不到
  // 新的兩個呼叫(是不是淺 clone、逐個 commit 追改名)照真的 git 回答:不是淺 clone、沒有改名
  const history = (args) => (args[0] === 'rev-parse' ? { ok: true, stdout: 'false\n' } : args[0] === 'log' ? { ok: true, stdout: '' } : null)
  const blind = (args) => history(args) ?? (args[0] === 'show' || (args[0] === 'cat-file' && args[1] === '-e') ? { ok: false, stdout: '', stderr: 'fatal' } : { ok: true, stdout: '' })
  assert.throws(() => createGitPathReader({ git: blind }).readAt('origin/main', 'x.json'), /確認 origin\/main 是 commit/)
  assert.throws(() => createGitPathReader({ git: blind }).pathAt('origin/main', 'x.json'), /確認 origin\/main 是 commit/)
  // 改名偵測本身失敗 → 丟錯(不當成沒有改名)
  const noDiff = (args) => (args[0] === 'diff' ? { ok: false, stdout: '', stderr: 'bad revision' } : { ok: false, stdout: '' })
  assert.throws(() => createGitPathReader({ git: noDiff }).readAt('origin/main', 'x.json'), /找改名/)
  // 有正面證明(是 commit、ls-tree 空)才是 null
  const absent = (args) => history(args) ?? (args[0] === 'cat-file' && args[1] === '-t' ? { ok: true, stdout: 'commit\n' } : args[0] === 'ls-tree' || args[0] === 'diff' ? { ok: true, stdout: '' } : { ok: false, stdout: '' })
  assert.equal(createGitPathReader({ git: absent }).readAt('origin/main', 'x.json'), null)
  // 淺 clone(歷史可能不完整)→ 丟錯,不回 null;逐個追改名的 git log 失敗 → 丟錯
  const shallow = (args) => (args[0] === 'rev-parse' ? { ok: true, stdout: 'true\n' } : absent(args))
  assert.throws(() => createGitPathReader({ git: shallow }).readAt('origin/main', 'x.json'), /淺 clone/)
  const noLog = (args) => (args[0] === 'log' ? { ok: false, stdout: '', stderr: 'bad range' } : absent(args))
  assert.throws(() => createGitPathReader({ git: noLog }).readAt('origin/main', 'x.json'), /逐個 commit 找改名/)
})

test('parseRenameLog:每個 commit 一張改名表,新的在前;沒有改名的 commit 不出現;格式壞丟錯', () => {
  const steps = parseRenameLog('\x01aaa\0\nR100\0dir/b.json\0dir/c.json\0\x01bbb\0\nR097\0a.json\0dir/b.json\0')
  assert.deepEqual(steps.map((m) => [...m]), [[['dir/c.json', 'dir/b.json']], [['dir/b.json', 'a.json']]])
  assert.equal(parseRenameLog('').length, 0)
  assert.throws(() => parseRenameLog('\x01沒有NUL'), GitPathAtRevError)
})

test('搬檔那一步沒改、之後才大改(兩端相似度 < 50%)→ 逐個 commit 追得到舊路徑;對照組:只比兩端認不出', () => {
  const repo = fixtureRepo()
  try {
    // 在 move 之後再大改:清單從 3 筆長到 63 筆(0.1.0-beta.162 實際是 362 → 663 筆)
    const grown = { schemaVersion: 1, entries: [...HEAD_DOC.entries, ...Array.from({ length: 60 }, (_, i) => entry(`stories|grown--${i}`, `BL-9${i}`))] }
    writeFileSync(join(repo.dir, MOVED_TO), json(grown))
    repo.run('add', '-A')
    assert.equal(repo.run('commit', '-q', '-m', 'grow').status, 0, '夾具:commit grow')
    const reader = createGitPathReader({ root: repo.dir })
    assert.equal(reader.renamesFrom(repo.base).get(MOVED_TO), undefined, '對照組:只比兩端配不成對(否則這組證明不了逐個追的必要)')
    const shown = reader.readAt(repo.base, MOVED_TO)
    assert.equal(shown?.path, MOVED_FROM, '逐個 commit 追到舊路徑')
    assert.deepEqual(JSON.parse(shown.text), BASE_DOC, '內容是基準那一份')
    const candidate = parseDeclarations(grown, MOVED_TO)
    const base = parseDeclarations(JSON.parse(shown.text), `${repo.base}:${shown.path}`)
    assert.equal(activeDeclarations(candidate, base).size, 61, '生效的只有這次新加的 61 筆,兩筆舊宣告不生效(不丟例外)')
    assert.equal(reader.pathAt(repo.base, FRESH), null, '真的新加的照樣是 null')
  } finally { repo.cleanup() }
})

test('CI 的 PR 合併預覽 commit(第一個父節點 = main):搬檔與大改都在分支上 → 照樣追得到舊路徑;對照組:只沿第一父節點走追不到', () => {
  const repo = fixtureRepo()
  try {
    const grown = { schemaVersion: 1, entries: [...HEAD_DOC.entries, ...Array.from({ length: 60 }, (_, i) => entry(`stories|grown--${i}`, `BL-9${i}`))] }
    // fixtureRepo 的 move 在 main 上;改成:main 退回 base,move + grow 都在分支 pr 上,再在 main 造合併預覽 commit
    assert.equal(repo.run('branch', 'pr').status, 0, '夾具:branch pr')
    assert.equal(repo.run('checkout', '-q', 'pr').status, 0, '夾具:checkout pr')
    writeFileSync(join(repo.dir, MOVED_TO), json(grown))
    repo.run('add', '-A')
    assert.equal(repo.run('commit', '-q', '-m', 'grow').status, 0, '夾具:commit grow')
    assert.equal(repo.run('checkout', '-q', 'main').status, 0, '夾具:checkout main')
    assert.equal(repo.run('reset', '-q', '--hard', repo.base).status, 0, '夾具:main 退回 base')
    assert.equal(repo.run('merge', '-q', '--no-ff', '-m', 'Merge pr into main', 'pr').status, 0, '夾具:合併預覽 commit')
    const parent1 = repo.run('rev-parse', 'HEAD^1').stdout.trim()
    assert.equal(parent1, repo.base, '夾具:合併 commit 的第一個父節點是 main(= base)')
    const firstParentOnly = repo.run('log', '-z', '--first-parent', '--diff-merges=first-parent', '-M', '-l0', '--diff-filter=R', '--name-status', '--format=%x01%H', `${repo.base}..HEAD`)
    assert.equal(parseRenameLog(firstParentOnly.stdout).length, 0, '對照組:只沿第一父節點走,一個改名都看不到(0.1.0-beta.162 第一版的寫法,CI 六片紅)')
    const reader = createGitPathReader({ root: repo.dir })
    assert.equal(reader.renamesFrom(repo.base).get(MOVED_TO), undefined, '對照組:只比兩端也配不成對')
    const shown = reader.readAt(repo.base, MOVED_TO)
    assert.equal(shown?.path, MOVED_FROM, '走整段歷史追到舊路徑')
    assert.deepEqual(JSON.parse(shown.text), BASE_DOC, '內容是基準那一份')
    assert.equal(reader.pathAt(repo.base, FRESH), null, '真的新加的照樣是 null')
  } finally { repo.cleanup() }
})

test('基準之後才新增、之後又搬家的檔 → null(逐個 commit 串回去是它新增時的名字,那個名字在基準也不存在);兩個名字都要正面證明不存在', () => {
  const repo = fixtureRepo()
  try {
    // 0.1.0-beta.162 實例:scripts/board-scroll-edge-invariant.mjs 在分支上新增,BL-315 再搬到 scripts/gates/browser/ —— 第一版走整段歷史時讀成「讀不到舊路徑」丟錯
    const BORN = 'scripts/born-on-branch.mjs'
    const LATER = 'scripts/gates/born-on-branch.mjs'
    const body = Array.from({ length: 40 }, (_, i) => `export const line${i} = ${i} // 夾具:夠長,git 認得出是改名`).join('\n') + '\n'
    writeFileSync(join(repo.dir, BORN), body)
    repo.run('add', '-A')
    assert.equal(repo.run('commit', '-q', '-m', 'born').status, 0, '夾具:commit born')
    mkdirSync(join(repo.dir, 'scripts/gates'), { recursive: true })
    assert.equal(repo.run('mv', BORN, LATER).status, 0, '夾具:git mv')
    assert.equal(repo.run('commit', '-q', '-m', 'move born').status, 0, '夾具:commit move born')
    const reader = createGitPathReader({ root: repo.dir })
    assert.equal(reader.renamedFrom(repo.base, LATER), BORN, '前提:逐個 commit 串得到新增時的名字(否則這組證明不了要處理它)')
    assert.equal(reader.pathAt(repo.base, LATER), null, 'pathAt:基準時還沒有 → null,不是丟錯')
    assert.equal(reader.readAt(repo.base, LATER), null, 'readAt:同上')
    // 對照組:證明不了「基準沒有」(假 git 的 ls-tree 失敗)→ 照樣丟錯,不回 null
    const real = (args) => { const r = spawnSync('git', args, { cwd: repo.dir, encoding: 'utf8' }); return { ok: r.status === 0, stdout: r.stdout, stderr: r.stderr } }
    const blindTree = createGitPathReader({ root: repo.dir, git: (args) => (args[0] === 'ls-tree' ? { ok: false, stdout: '', stderr: '假的 ls-tree 失敗' } : real(args)) })
    assert.throws(() => blindTree.readAt(repo.base, LATER), GitPathAtRevError, '證明不了不存在 → 丟錯')
  } finally { repo.cleanup() }
})

test('parseRenameStatus:-z 輸出只收改名;其他狀態略過;看不懂的狀態丟錯', () => {
  assert.deepEqual([...parseRenameStatus('R080\0a/old.json\0b/new.json\0')], [['b/new.json', 'a/old.json']])
  assert.deepEqual([...parseRenameStatus('M\0x.json\0R100\0o\0n\0A\0y.json\0C075\0c1\0c2\0')], [['n', 'o']])
  assert.equal(parseRenameStatus('').size, 0)
  assert.throws(() => parseRenameStatus('R080\0only-one\0'), GitPathAtRevError)
  assert.throws(() => parseRenameStatus('??\0x\0'), GitPathAtRevError)
})

test('DataTable 逐像素閘的症狀重現:清單搬過檔,基準讀成 null → 兩筆舊宣告同時生效(丟例外);跟著改名讀 → 只有新加的那一筆生效', () => {
  const repo = fixtureRepo()
  try {
    const candidate = parseDeclarations(HEAD_DOC, MOVED_TO)
    assert.throws(() => activeDeclarations(candidate, null), /這一次生效了兩筆/, '對照組:基準當成沒有 = CI 上那個紅')
    const shown = readFileAtRev(repo.base, MOVED_TO, { root: repo.dir })
    const base = parseDeclarations(JSON.parse(shown.text), `${repo.base}:${shown.path}`)
    assert.deepEqual([...activeDeclarations(candidate, base).keys()], ['stories|datatable--subtask'])
  } finally { repo.cleanup() }
})

// ── 共用緩衝上限 GIT_OUTPUT_MAX_BYTES(0.1.0-beta.168 enobufs 包)──────────────────────────────────────────────────────
// 錨:帳本 packages/design-system/ds-changes.json 長到 1,052,810 bytes,test-release-consent 的 `execFileSync('git', ['show', 'HEAD:<帳本>'])`
// 沒帶 maxBuffer(Node 預設 1 MiB)→ spawnSync git ENOBUFS、Verify static 紅。夾具自己造一個超過 1 MiB 的檔,不靠真帳本的大小。
const ONE_MIB = 1024 * 1024

test('超過 1 MiB 的 git show:修前寫法(不帶 maxBuffer)ENOBUFS;帶共用上限讀得完整(execFileSync / spawnGitRunner / readFileAtRev / 封閉 git)', () => {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'git-output-cap-')))
  if (!dir || !existsSync(dir)) throw new Error('mktemp 失敗')
  try {
    const git = (...args) => {
      const r = spawnSync('git', args, { cwd: dir, encoding: 'utf8' })
      if (r.status !== 0) throw new Error(`夾具 git ${args.join(' ')} 失敗:${r.stderr}`)
    }
    git('init', '-q', '-b', 'main')
    git('config', 'user.email', 'fixture@example.invalid')
    git('config', 'user.name', 'fixture')
    git('config', 'commit.gpgsign', 'false')
    // 跟帳本同型:一行一筆、中文為主(UTF-8 一字 3 bytes),總長 1.5 MiB 以上
    const line = '        {"id":"0.1.0-beta.999/--color-fixture","surface":"token","do":"暗色主題下這個色階的值改了,亮色不變;寫法不用改。"},\n'
    const text = `{"releases":[\n${line.repeat(Math.ceil((1.5 * ONE_MIB) / Buffer.byteLength(line)))}]}\n`
    const bytes = Buffer.byteLength(text)
    assert.ok(bytes > 1.5 * ONE_MIB, `前提:夾具檔超過 1.5 MiB(實得 ${bytes})`)
    writeFileSync(join(dir, 'ds-changes.json'), text)
    git('add', '-A')
    git('commit', '-q', '-m', 'big ledger')
    const show = ['show', 'HEAD:ds-changes.json']

    // 修前(對照組):test-release-consent 原本那一行的寫法 —— 必須 ENOBUFS,否則這組證明不了上限有作用
    assert.throws(() => execFileSync('git', show, { cwd: dir, encoding: 'utf8', input: undefined }), (error) => error?.code === 'ENOBUFS',
      '修前寫法:execFileSync 不帶 maxBuffer 讀超過 1 MiB → ENOBUFS')
    assert.equal(spawnSync('git', show, { cwd: dir, encoding: 'utf8' }).error?.code, 'ENOBUFS', '修前寫法:spawnSync 不帶 maxBuffer 同樣 ENOBUFS')

    // 修後:同一個讀取帶共用上限 → 一個位元組不少
    assert.equal(Buffer.byteLength(execFileSync('git', show, { cwd: dir, encoding: 'utf8', input: undefined, maxBuffer: GIT_OUTPUT_MAX_BYTES })), bytes, 'execFileSync + GIT_OUTPUT_MAX_BYTES 讀得完整')
    const runner = spawnGitRunner(dir)(show)
    assert.equal(runner.ok, true, `spawnGitRunner 讀得到:${runner.stderr}`)
    assert.equal(Buffer.byteLength(runner.stdout), bytes, 'spawnGitRunner(預設執行器)讀得完整')
    assert.equal(Buffer.byteLength(readFileAtRev('HEAD', 'ds-changes.json', { root: dir }).text), bytes, 'readFileAtRev 讀得完整')
    // 封閉 git(發版工具 release-github-release.mjs 走這條):共用上限不超過封閉 git 容許的最大值,而且讀得完整
    const closed = runClosedGit(show, { cwd: dir, maxOutputBytes: GIT_OUTPUT_MAX_BYTES, timeoutMs: 15_000 })
    assert.equal(closed.error?.code, undefined, `封閉 git 帶共用上限不丟錯:${closed.error?.message}`)
    assert.equal(closed.status, 0, `封閉 git 讀得到:${closed.stderr}`)
    assert.equal(Buffer.byteLength(closed.stdout), bytes, '封閉 git + GIT_OUTPUT_MAX_BYTES 讀得完整')
    assert.equal(runClosedGit(show, { cwd: dir, maxOutputBytes: ONE_MIB, timeoutMs: 15_000 }).error?.code, 'ENOBUFS', '對照組:封閉 git 上限 1 MiB → ENOBUFS')
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('共用上限的餘裕:真 repo HEAD 最大的追蹤檔不到 GIT_OUTPUT_MAX_BYTES 的 1/4(到了就紅,在任何 git 讀取 ENOBUFS 之前先點名)', () => {
  // 1/4:待辦正本 2026-12-02 → 12-17 平均一天長約 0.18 MiB,到 1/4(64 MiB)時離上限還有 192 MiB,照那個速度約 1000 天 —— 夠拆檔或改值
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
  const listed = spawnGitRunner(root)(['ls-tree', '-r', '-l', '-z', 'HEAD'])
  assert.equal(listed.ok, true, `讀不到本 repo HEAD 的 ls-tree:${listed.stderr}`)
  const blobs = listed.stdout.split('\0').filter(Boolean).map((record) => {
    const match = /^\d{6} blob [0-9a-f]{40,64} +(\d+)\t(.+)$/s.exec(record)
    return match ? { size: Number(match[1]), path: match[2] } : null
  }).filter(Boolean)
  assert.ok(blobs.length > 1000, `量具拿得到資料:本 repo 追蹤檔至少上千個,實得 ${blobs.length}`)
  const largest = blobs.reduce((top, blob) => (blob.size > top.size ? blob : top))
  assert.ok(largest.size * 4 <= GIT_OUTPUT_MAX_BYTES,
    `${largest.path} 有 ${largest.size} bytes,已到 git 共用緩衝上限 GIT_OUTPUT_MAX_BYTES(${GIT_OUTPUT_MAX_BYTES})的 1/4 —— `
    + '拆檔(待辦正本 / 帳本),或改 scripts/lib/git-output-cap.mjs 那一個值(封閉 git 的上限要一起看),別等到某個 git show 丟 ENOBUFS')
})

test('列檔名(BL-832):檔名有中文與空白 —— 不帶 -z 用換行切讀錯,帶 -z 讀對;改名取新路徑;讀不懂就丟錯', () => {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'git-nul-paths-')))
  try {
    const git = (...args) => execFileSync('git', ['-c', 'user.email=t@example.invalid', '-c', 'user.name=t', '-c', 'commit.gpgsign=false', ...args], { cwd: dir, encoding: 'utf8' })
    const MIXED = 'src/訂單 列表.stories.tsx'
    git('init', '-q', '-b', 'main')
    mkdirSync(join(dir, 'src'))
    for (const [path, text] of [[MIXED, 'export const A = 1\n'], ['src/plain.stories.tsx', 'export const B = 2\n'], ['src/舊 名.ts', '改名用的內容,夠長才認得出是同一個檔\n']]) writeFileSync(join(dir, path), text)
    git('add', '-A'); git('commit', '-qm', 'base')
    // 對照組(修前的寫法):換行切 + 看副檔名 → 有中文的那支不見了,而且沒有任何錯誤
    const naive = git('ls-files').split('\n').filter((path) => /\.stories\.tsx$/.test(path))
    assert.deepEqual(naive, ['src/plain.stories.tsx'], '不帶 -z 居然讀對 —— 這個對照組已經證明不了 -z 有用')
    const isStory = (path) => /\.stories\.tsx$/.test(path)
    for (const args of [['ls-files', '-z'], ['ls-tree', '-r', '-z', '--name-only', 'HEAD'], ['grep', '-l', '-z', 'export const', 'HEAD', '--']]) {
      assert.deepEqual(splitNulPaths(git(...args)).map((path) => path.replace(/^HEAD:/, '')).filter(isStory).sort(), ['src/plain.stories.tsx', MIXED].sort(), args.join(' '))
    }
    for (const path of splitNulPaths(git('ls-files', '-z'))) assert.ok(existsSync(join(dir, path)), `${path} 打得開`)
    git('mv', 'src/舊 名.ts', 'src/新 名.ts')
    writeFileSync(join(dir, MIXED), 'export const A = 3\n')
    writeFileSync(join(dir, '沒 追蹤.md'), 'x\n')
    assert.deepEqual(parseStatusPathsZ(git('status', '--porcelain', '-z', '--untracked-files=all')).sort(), [MIXED, 'src/新 名.ts', '沒 追蹤.md'].sort(), 'status:改名只取新路徑')
    git('add', '-A')
    assert.deepEqual(parseNameStatusZ(git('diff', '--cached', '-M', '--name-status', '-z')).map((row) => `${row.status} ${row.path}`).sort(), [`M ${MIXED}`, 'R src/新 名.ts', 'A 沒 追蹤.md'].sort())
    assert.throws(() => parseNameStatusZ(git('diff', '--cached', '-M', '--name-status')), /讀不懂/, '不帶 -z 的輸出 → 丟錯,不是 0 個檔')
    assert.deepEqual([splitNulPaths(''), splitNulPaths(null), parseStatusPathsZ('')], [[], [], []])
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
