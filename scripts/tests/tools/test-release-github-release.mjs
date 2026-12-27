#!/usr/bin/env node
/**
 * scripts/tools/release-github-release.mjs 的受管 workflow 檔段落(BL-254,2026-12-05)兩面對照。
 *
 * 錨:0.1.0-beta.160 改了範本管的 .github/workflows/sync-design-system.yml(lock hash 69cb1b5… → 3b202a7…),GitHub 不准 GITHUB_TOKEN
 * 推 workflow 檔,每個 consumer 的自動升級都會在推送那一步停下;160 靠帳本手寫補句才講到(b75aae40c),下一次改到受管檔還會再犯。
 *
 * @gate-contract
 *   保證: GitHub Release 說明在「這一版相對 consumer 升級起點(fork manifest 宣告的前一版)改到 .github/workflows/ 底下的受管檔」時,
 *         一定有「受管 workflow 檔變更」段、逐檔列出、寫明怎麼推;沒改到就不出段;讀回驗收看得到這一段被拿掉
 *   紅: 改了受管 workflow 檔卻沒出段 / 漏列檔 / 把新增或移除當成沒變 → 紅;只改非 workflow 的受管檔(例 .npmrc)卻出段 → 紅;
 *       上一版的受管檔清單或 fork manifest 讀不到、清單空、宣告的前一版不是更早的 exact 版號 → 必須丟錯(不得當成「沒改到」);
 *       讀回的說明拿掉那一段或其中一個檔名 → releaseNotesMissing 必須指名
 *   綠: 合成 git 讀回的各格照上面判;真 tag(v0.1.0-beta.157 / 158 / 159,永久不變)相對各自的前一版都沒改到受管 workflow 檔 → 不出段;
 *       純本機、只讀 git 物件,本機約 1 秒
 *   另驗(0.1.0-beta.168 enobufs 包):預設的封閉 git 讀取(gitRead,緩衝上限 = 共用的 GIT_OUTPUT_MAX_BYTES)讀得完真 HEAD 的帳本
 *       (2026-12-17 已 1,052,810 bytes,超過 Node 預設 1 MiB);超過 1 MiB 的兩面對照組在 scripts/tests/lib/test-git-path-at-rev.mjs
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  CONSUMER_LOCK_REPO_PATH, FORK_MANIFEST_REPO_PATH, MANAGED_WORKFLOW_HEADING,
  managedWorkflowChanges, releaseNotesMissing, renderManagedWorkflowNotes, withManagedWorkflowNotes,
  ARGV_SINGLE_ARG_LIMIT_BYTES, ghFailureMessage, releaseCreateArgs, releaseLedgerNotes, releaseNotesInputArgs,
} from '../../tools/release-github-release.mjs'
import { RELEASE_BODY_HARD_MAX } from '../../../packages/design-system/tools/changes/ledger.mjs'
import { formatCoverageVerdict, missingWorkflowFiles, parseWorkflowTree } from '../../tools/release-source-coverage.mjs'
import { GIT_OUTPUT_MAX_BYTES } from '../../lib/git-output-cap.mjs'
import { releaseTagCommitSteps } from '../../lib/release-tag-commit.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
let passed = 0
const check = (label, fn) => {
  try {
    fn()
    passed += 1
  } catch (error) {
    console.error(`✗ ${label}`)
    throw error
  }
}

const HEAD = 'a'.repeat(40)
const VERSION = '0.1.0-beta.160'
const PREVIOUS = '0.1.0-beta.159'
const h = (c) => c.repeat(64)
const RECEIVER = '.github/workflows/sync-design-system.yml'
const AUDIT = '.github/workflows/audit.yml'
const lock = (managedFiles) => JSON.stringify({ payload: { managedFiles } })
const manifest = (releaseVersion = PREVIOUS) => JSON.stringify({ providerLifecycle: { immutableHead: { releaseVersion } } })
const BASE = { [AUDIT]: h('1'), [RECEIVER]: h('2'), '.npmrc': h('3'), 'governance/consumer-governance.md': h('4') }
/** 合成的 git 讀回:只認 `show <ref>:<path>`,其餘一律 128(讀不到) */
const fakeGit = ({ head = BASE, previous = BASE, headManifest = manifest(), missing = [] } = {}) => (args) => {
  const files = {
    [`${HEAD}:${FORK_MANIFEST_REPO_PATH}`]: headManifest,
    [`${HEAD}:${CONSUMER_LOCK_REPO_PATH}`]: lock(head),
    [`refs/tags/v${PREVIOUS}:${CONSUMER_LOCK_REPO_PATH}`]: lock(previous),
  }
  const key = args[0] === 'show' ? args[1] : null
  if (key && key in files && !missing.includes(key)) return { status: 0, stdout: files[key], stderr: '' }
  return { status: 128, stdout: '', stderr: `fatal: invalid object name '${key}'` }
}
const changesOf = (options) => managedWorkflowChanges(HEAD, `v${VERSION}`, fakeGit(options))
const LEDGER_NOTES = { version: VERSION, ledger: { releases: {} }, entries: [], section: '## 新增(0 條)\n\n## 行為與畫面變更(0 條)\n\n## 破壞性變更(0 條)' }

// (一) 偵測:新增 / 修改 / 移除才算;非 workflow 的受管檔不算
check('改了 receiver → 一個檔、hash 照實', () => {
  const c = changesOf({ head: { ...BASE, [RECEIVER]: h('9') } })
  assert.equal(c.previousVersion, PREVIOUS)
  assert.deepEqual(c.changed, [{ path: RECEIVER, from: h('2'), to: h('9') }])
})
check('新增一個受管 workflow 檔 → 新增', () => assert.deepEqual(
  changesOf({ head: { ...BASE, '.github/workflows/ds-preview.yml': h('5') } }).changed,
  [{ path: '.github/workflows/ds-preview.yml', from: null, to: h('5') }]))
check('移除一個受管 workflow 檔 → 移除', () => {
  const { [AUDIT]: _removed, ...rest } = BASE
  assert.deepEqual(changesOf({ head: rest }).changed, [{ path: AUDIT, from: h('1'), to: null }])
})
check('只改非 workflow 的受管檔(.npmrc、治理文件)→ 沒有變更', () => assert.deepEqual(
  changesOf({ head: { ...BASE, '.npmrc': h('7'), 'governance/consumer-governance.md': h('8') } }).changed, []))
check('完全沒改 → 沒有變更', () => assert.deepEqual(changesOf().changed, []))

// (二) 讀不到 ≠ 沒改到:一律丟錯
const throwsLike = (options, pattern) => assert.throws(() => changesOf(options), pattern)
check('上一版 tag 的受管檔清單讀不到 → 丟錯', () => throwsLike({ missing: [`refs/tags/v${PREVIOUS}:${CONSUMER_LOCK_REPO_PATH}`] }, /讀不到不等於沒改到受管 workflow 檔/))
check('這一版的受管檔清單讀不到 → 丟錯', () => throwsLike({ missing: [`${HEAD}:${CONSUMER_LOCK_REPO_PATH}`] }, /cannot read/))
check('fork manifest 讀不到 → 丟錯', () => throwsLike({ missing: [`${HEAD}:${FORK_MANIFEST_REPO_PATH}`] }, /fork manifest/))
check('受管檔清單是空的 → 丟錯', () => throwsLike({ previous: {} }, /沒有清單不是沒有改動/))
check('宣告的前一版缺 / 等於這一版 → 丟錯', () => {
  throwsLike({ headManifest: JSON.stringify({ providerLifecycle: {} }) }, /releaseVersion/)
  throwsLike({ headManifest: manifest(VERSION) }, /releaseVersion/)
})
check('受管 workflow 檔的 hash 不是 sha256 → 丟錯', () => throwsLike({ head: { ...BASE, [RECEIVER]: 'nope' } }, /沒有 sha256/))

// (三) 說明段落:有變更才出段、放最前面、逐檔列、寫怎麼推;讀回驗收看得到被拿掉
const changed = changesOf({ head: { ...BASE, [RECEIVER]: h('9') } })
const notes = withManagedWorkflowNotes(LEDGER_NOTES, changed)
check('有變更 → 說明最前面是受管 workflow 檔段,列檔名與推法', () => {
  assert.ok(notes.section.startsWith(`## ${MANAGED_WORKFLOW_HEADING}(1 個)`), notes.section.slice(0, 80))
  assert.ok(notes.section.includes(`\`${RECEIVER}\`:改了(${'2'.repeat(12)} → ${'9'.repeat(12)})`))
  assert.ok(notes.section.includes(`npm run sync-all -- --apply --to ${VERSION}`))
  assert.ok(notes.section.includes('GITHUB_TOKEN') && notes.section.includes(PREVIOUS))
  assert.ok(notes.section.endsWith(LEDGER_NOTES.section), '帳本三段接在後面、內容不變')
})
check('沒有變更 → 不出段,說明 = 帳本三段', () => {
  const none = withManagedWorkflowNotes(LEDGER_NOTES, changesOf())
  assert.equal(renderManagedWorkflowNotes(changesOf()), '')
  assert.equal(none.section, LEDGER_NOTES.section)
  assert.deepEqual(releaseNotesMissing(none, none.section), [])
})
check('讀回:整段都在 → 不缺', () => assert.deepEqual(releaseNotesMissing(notes, notes.section), []))
check('讀回:拿掉整段 → 指名段名與檔名', () => assert.deepEqual(
  releaseNotesMissing(notes, LEDGER_NOTES.section), [`## ${MANAGED_WORKFLOW_HEADING}`, RECEIVER]))
check('讀回:段在、漏一個檔名 → 只指名那個檔', () => assert.deepEqual(
  releaseNotesMissing(notes, notes.section.split('\n').filter((line) => !line.startsWith(`- \`${RECEIVER}\``)).join('\n')), [RECEIVER]))

// 接線:正式流程(main)建 Release 與讀回驗收用的是同一份「帳本三段 + 受管 workflow 檔段」(main 要 gh 與 token,這裡釘原始碼)
check('main 把受管 workflow 檔段接進建 Release 與讀回驗收', () => {
  const source = readFileSync(join(ROOT, 'scripts/tools/release-github-release.mjs'), 'utf8')
  const main = source.slice(source.indexOf('async function main()'))
  assert.match(main, /const ledgerNotes = withManagedWorkflowNotes\(\s*releaseLedgerNotes\(expected\.gitHead, expected\.tag\),\s*managedWorkflowChanges\(expected\.gitHead, expected\.tag\),\s*\)/)
  assert.match(main, /releaseCreateArgs\(expected, ledgerNotes\.section\)/)
  assert.match(main, /ensureDraftReleaseNotes\(ghContext, expected, ledgerNotes\)/)
})

// (四) 真資料:已發布的 tag 上的 commit 永久不變。157 / 158 / 159 各自相對宣告的前一版都沒改到受管 workflow 檔(160 才改)
const git = (args) => {
  const result = spawnSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: GIT_OUTPUT_MAX_BYTES })
  return { status: result.status, stdout: result.stdout, stderr: result.stderr }
}
for (const version of ['0.1.0-beta.157', '0.1.0-beta.158', '0.1.0-beta.159']) {
  check(`真 tag v${version}:相對前一版沒改到受管 workflow 檔 → 不出段`, () => {
    const commit = git(['rev-parse', `refs/tags/v${version}^{commit}`])
    assert.equal(commit.status, 0, `本機讀不到 tag v${version}(CI 的 verify-static 是 fetch-depth: 0;本機先 git fetch origin --tags)`)
    const real = managedWorkflowChanges(commit.stdout.trim(), `v${version}`, git)
    assert.match(real.previousVersion, /^0\.1\.0-beta\.\d+$/)
    assert.deepEqual(real.changed, [])
  })
}

// (五) BL-474:說明經標準輸入交給 gh,不放進單一 argv。錨:0.1.0-beta.162(run 49067202105)帳本說明 132,301 位元組,
// 以 --notes 傳 → Linux 單一參數上限 131,072(MAX_ARG_STRLEN)→ spawn E2BIG,印「failed (exit null): 」空白。
const EXPECTED = { tag: 'v0.1.0-beta.999', repository: 'o/r', gitHead: HEAD }

// ── 發布標籤指到哪個 commit(npm 發布與 GitHub Release 共用 scripts/lib/release-tag-commit.mjs)──
const tagCommit = (replies) => {
  const asked = [], steps = releaseTagCommitSteps('o/r', 'v1/β')
  let step = steps.next()
  while (!step.done) { asked.push(step.value); step = steps.next(replies[asked.length - 1]) }
  return { commit: step.value, asked }
}
const SHA_A = 'a'.repeat(40), SHA_B = 'b'.repeat(40), refTo = (type, sha) => ({ object: { type, sha } })
check('標籤直接指 commit:讀兩次同一個路徑、標籤名的斜線保留其餘編碼', () => {
  const ref = 'repos/o/r/git/ref/tags/v1/%CE%B2'
  assert.deepEqual(tagCommit([refTo('commit', SHA_A), refTo('commit', SHA_A)]), { commit: SHA_A, asked: [ref, ref] })
})
check('附註標籤:再讀一次標籤物件,回它指的 commit', () => {
  const { commit, asked } = tagCommit([refTo('tag', SHA_B), { tag: 'v1/β', ...refTo('commit', SHA_A) }, refTo('tag', SHA_B)])
  assert.equal(commit, SHA_A)
  assert.equal(asked[1], `repos/o/r/git/tags/${SHA_B}`)
})
for (const [why, replies, pattern] of [
  ['中途被移走', [refTo('commit', SHA_A), refTo('commit', SHA_B)], /moved during remote verification/],
  ['附註標籤指到另一個標籤', [refTo('tag', SHA_B), { tag: 'v1/β', ...refTo('tag', SHA_A) }], /does not directly target a commit/],
  ['附註標籤的名字不是這一個', [refTo('tag', SHA_B), { tag: 'v2', ...refTo('commit', SHA_A) }], /does not directly target a commit/],
  ['指到 tree', [refTo('tree', SHA_A)], /unsupported Git object type/],
  ['讀不到', [null], /unsupported Git object type/],
  ['commit 編號不完整', [refTo('commit', 'abc'), refTo('commit', 'abc')], /did not resolve to a full commit ID/],
]) check(`標籤${why} → 停`, () => assert.throws(() => tagCommit(replies), pattern))
const longestArg = (args) => Math.max(...args.map((arg) => Buffer.byteLength(arg)))
check('建 Release:說明超過單一參數上限也不進 argv,改經標準輸入', () => {
  // 位元組數超過單一參數上限、字元數不超過 GitHub 的上限(一個中文字 3 位元組)
  const big = '## 破壞性變更\n' + '中'.repeat(ARGV_SINGLE_ARG_LIMIT_BYTES / 2)
  assert.ok(Buffer.byteLength(big) > ARGV_SINGLE_ARG_LIMIT_BYTES)
  const create = releaseCreateArgs(EXPECTED, big)
  assert.ok(longestArg(create.args) < 1024, `最長的參數 ${longestArg(create.args)} 位元組`)
  assert.deepEqual(create.args.slice(-2), ['--notes-file', '-'])
  assert.equal(create.args.includes('--notes'), false)
  assert.equal(create.input, big)
  assert.throws(() => releaseCreateArgs(EXPECTED, '  '), /ledger sections are required/)
  assert.throws(() => releaseNotesInputArgs(''), /ledger sections are required/)
})
check('BL-837:說明超過 GitHub Release 的 125,000 字元 → 先講明原因、不送出去;剛好等於上限照送', () => {
  assert.throws(() => releaseCreateArgs(EXPECTED, '中'.repeat(RELEASE_BODY_HARD_MAX + 1)), /125001 字元,超過 GitHub Release 的上限 125000/)
  assert.equal(releaseCreateArgs(EXPECTED, '中'.repeat(RELEASE_BODY_HARD_MAX)).input.length, RELEASE_BODY_HARD_MAX)
})
check('BL-837:範例舊名對照寫進說明、讀回要在;那個 head 沒有這個檔 = 沒登記;其他讀不到一律丟錯', () => {
  const ledger = JSON.stringify({ releases: { '9.9.9': { changes: [] } } })
  const moves = JSON.stringify({ releases: { '9.9.9': { 'components/Foo/foo.stories.tsx#Old': 'components/Foo/foo.stories.tsx#New' } } })
  const gitWith = (movesResult) => (args) => (args[1].endsWith('ds-changes.json') ? { status: 0, stdout: ledger, stderr: '' } : movesResult)
  const notes = releaseLedgerNotes(HEAD, 'v9.9.9', gitWith({ status: 0, stdout: moves, stderr: '' }))
  assert.match(notes.section, /## 範例改名或併掉\(1 則\)[\s\S]*`components\/Foo\/foo\.stories\.tsx`:`Old` → `New`/)
  assert.deepEqual(releaseNotesMissing(notes, notes.section), [])
  assert.deepEqual(releaseNotesMissing(notes, notes.section.replace('## 範例改名或併掉(1 則)', '')), ['## 範例改名或併掉(1 則)'])
  const none = releaseLedgerNotes(HEAD, 'v9.9.9', gitWith({ status: 128, stdout: '', stderr: "fatal: path 'packages/design-system/ds-story-moves.json' does not exist in 'abc'" }))
  assert.equal(none.section.includes('範例改名或併掉'), false)
  assert.throws(() => releaseLedgerNotes(HEAD, 'v9.9.9', gitWith({ status: 128, stdout: '', stderr: 'fatal: bad object' })), /cannot read .*ds-story-moves\.json/)
})
check('接線:寫入器原始碼沒有任何 --notes argv,建立與補說明都把說明當標準輸入傳', () => {
  const source = readFileSync(join(ROOT, 'scripts/tools/release-github-release.mjs'), 'utf8')
  assert.equal(/'--notes',/.test(source), false, '還有把說明放進 argv 的 --notes')
  assert.match(source, /ghRun\(ghContext, create\.args, create\.input\)/)
  assert.match(source, /ghRun\(ghContext, \['release', 'edit', expected\.tag, '--repo', expected\.repository, \.\.\.edit\.args\], edit\.input\)/)
})
check('gh 沒跑起來(結束碼 null)時,錯誤訊息帶 spawn 錯誤碼與訊號,不再是空白', () => {
  const e2big = ghFailureMessage(['release', 'create', 'v1'], { status: null, stderr: '', stdout: '', error: Object.assign(new Error('spawnSync gh E2BIG'), { code: 'E2BIG' }) })
  assert.match(e2big, /failed \(exit null\): spawn E2BIG/)
  assert.match(ghFailureMessage(['release', 'create', 'v1'], { status: null, signal: 'SIGTERM', stderr: '' }), /signal SIGTERM/)
  assert.match(ghFailureMessage(['release', 'view', 'v1'], { status: 1, stderr: 'HTTP 404' }), /failed \(exit 1\): HTTP 404$/)
  assert.match(ghFailureMessage(['release', 'view', 'v1'], { status: 1 }), /gh 沒有輸出,也沒有 spawn 錯誤/)
})
check('Release Recover 的寫入器跑主分支那一份(tag 樹那份可能帶著要修的錯),主分支那份有完整歷史與 tag', () => {
  const workflow = readFileSync(join(ROOT, '.github/workflows/release-recover.yml'), 'utf8')
  assert.match(workflow, /node "\$RUNNER_TEMP\/recovery-tools\/scripts\/tools\/release-github-release\.mjs"/)
  assert.equal(/^\s*node scripts\/tools\/release-github-release\.mjs/m.test(workflow), false, '還有跑 tag 樹那一份寫入器')
  const tooling = workflow.slice(workflow.indexOf('name: Checkout recovery tooling from protected main'))
  assert.match(tooling.slice(0, tooling.indexOf('- name:', 10)), /fetch-depth: 0/)
  // 0.1.0-beta.162 補建(run 49077199973):Node 版本檔排在「搬走並刪掉 recovery-tools」之後讀 → 檔已不在。
  // 工作區裡的 recovery-tools/ 只准在刪掉它的那一步之前被引用(之後一律走 $RUNNER_TEMP/recovery-tools)。
  const removedAt = workflow.indexOf('rm -rf recovery-tools')
  assert.ok(removedAt > 0, 'Recover 應有搬走並刪掉工作區 recovery-tools 的一步')
  const afterRemoval = workflow.slice(removedAt + 'rm -rf recovery-tools'.length).split(/\r?\n/)
    .filter((line) => !/^\s*#/.test(line) && /(^|[\s:'"=])recovery-tools\//.test(line))
  assert.deepEqual(afterRemoval, [], '刪掉 recovery-tools 之後還在引用工作區裡的 recovery-tools/')
  assert.ok(workflow.indexOf('node-version-file: recovery-tools/.node-version') < removedAt, 'Node 版本檔要在刪掉之前讀')
})
{
  const commit = git(['rev-parse', 'refs/tags/v0.1.0-beta.162^{commit}'])
  check('真 tag v0.1.0-beta.162:帳本說明確實超過單一參數上限,新的建立參數照樣不超過', () => {
    assert.equal(commit.status, 0, '本機讀不到 tag v0.1.0-beta.162(CI 的 verify-static 是 fetch-depth: 0;本機先 git fetch origin --tags)')
    const head = commit.stdout.trim()
    const notes = withManagedWorkflowNotes(releaseLedgerNotes(head, 'v0.1.0-beta.162', git), managedWorkflowChanges(head, 'v0.1.0-beta.162', git))
    assert.ok(Buffer.byteLength(notes.section) > ARGV_SINGLE_ARG_LIMIT_BYTES, `162 的說明 ${Buffer.byteLength(notes.section)} 位元組`)
    const create = releaseCreateArgs({ tag: 'v0.1.0-beta.162', repository: 'o/r', gitHead: head }, notes.section)
    assert.ok(longestArg(create.args) < ARGV_SINGLE_ARG_LIMIT_BYTES)
    assert.equal(create.input, notes.section)
  })
}

// (六) BL-486:Recover 建 Release 之前先比「tag 上的 workflow 檔」與「遠端每一條分支」;缺的時候具名失敗、指名需要 release-source/<tag>。
// 錨:162 只有 release-recover.yml 不在任何分支(run 49088835108 403)、推 release-source/v0.1.0-beta.162 後重派(run 49089485210)成功。
const BLOB = name => name.repeat(40).slice(0, 40)
check('判定:同路徑同內容在某條分支上才算;同路徑不同內容、同內容不同路徑都不算', () => {
  const tag = new Map([['.github/workflows/a.yml', BLOB('1')], ['.github/workflows/b.yml', BLOB('2')], ['.github/workflows/c.yml', BLOB('3')]])
  const branches = [
    { name: 'main', files: new Map([['.github/workflows/a.yml', BLOB('9')], ['.github/workflows/b.yml', BLOB('2')]]) },
    { name: 'other', files: new Map([['.github/workflows/renamed.yml', BLOB('3')]]) },
  ]
  assert.deepEqual(missingWorkflowFiles(tag, branches).map(item => item.path), ['.github/workflows/a.yml', '.github/workflows/c.yml'])
  assert.deepEqual(missingWorkflowFiles(tag, [...branches, { name: 'release-source/v1.2.3', files: new Map(tag) }]), [])
  assert.deepEqual(missingWorkflowFiles(new Map(), branches), [], 'tag 上沒有 workflow 檔 → 沒有缺')
  const tree = parseWorkflowTree(`100644 blob ${BLOB('1')}\t.github/workflows/a.yml\x00040000 tree ${BLOB('4')}\t.github/workflows/sub\x00100644 blob ${BLOB('5')}\tREADME.md\x00`)
  assert.deepEqual([...tree], [['.github/workflows/a.yml', BLOB('1')]], '只收 .github/workflows/ 底下的 blob')
  const red = formatCoverageVerdict({ tag: 'v1.2.3', commit: BLOB('a'), tagFileCount: 3, branchCount: 2, missing: [{ path: '.github/workflows/a.yml', blob: BLOB('1') }] })
  assert.match(red, /不在任何分支/)
  assert.match(red, /\.github\/workflows\/a\.yml/)
  assert.match(red, /refs\/heads\/release-source\/v1\.2\.3 指向 a{40}/)
})
{
  // 真 git 兩面對照:bare origin、main 在 tag 之後改了 a.yml → 紅且指名 a.yml(不提 b.yml);推 release-source/<tag> → 綠;遠端不存在 → 量不到(2)
  const root = mkdtempSync(join(tmpdir(), 'release-source-coverage-'))
  const env = { ...process.env, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null', GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@example.invalid', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@example.invalid' }
  const run = (args, cwd) => {
    const result = spawnSync('git', args, { cwd, env, encoding: 'utf8' })
    assert.equal(result.status, 0, `git ${args.join(' ')}:${result.stderr}`)
    return result.stdout.trim()
  }
  // 以字面路徑啟動(harness 來源政策:node 的腳本參數必須是字面字串);--repo 指定受測 repo,cwd 只決定腳本路徑怎麼解析
  const coverage = (work, tagCommit, remote = 'origin') => spawnSync(process.execPath, [
    'scripts/tools/release-source-coverage.mjs', '--repo', work, '--remote', remote, '--tag', 'v1.2.3', '--commit', tagCommit,
  ], { cwd: ROOT, env, encoding: 'utf8' })
  try {
    const origin = join(root, 'origin.git')
    const work = join(root, 'work')
    run(['init', '-q', '--bare', '-b', 'main', origin], root)
    run(['init', '-q', '-b', 'main', work], root)
    mkdirSync(join(work, '.github/workflows'), { recursive: true })
    writeFileSync(join(work, '.github/workflows/a.yml'), 'name: a\n')
    writeFileSync(join(work, '.github/workflows/b.yml'), 'name: b\n')
    run(['add', '.'], work)
    run(['commit', '-q', '-m', 'release'], work)
    const tagCommit = run(['rev-parse', 'HEAD'], work)
    writeFileSync(join(work, '.github/workflows/a.yml'), 'name: a\non: push\n')
    run(['commit', '-q', '-am', 'main moves past the tag and changes a.yml'], work)
    run(['remote', 'add', 'origin', origin], work)
    run(['push', '-q', 'origin', 'main'], work)
    const missing = coverage(work, tagCommit)
    check('缺分支 → 紅(結束碼 1)、指名 a.yml 與 release-source/v1.2.3,不提 b.yml', () => {
      assert.equal(missing.status, 1, missing.stdout + missing.stderr)
      assert.match(missing.stderr, /\.github\/workflows\/a\.yml/)
      assert.doesNotMatch(missing.stderr, /\.github\/workflows\/b\.yml/)
      assert.match(missing.stderr, new RegExp(`refs/heads/release-source/v1\\.2\\.3 指向 ${tagCommit}`))
    })
    run(['push', '-q', 'origin', `${tagCommit}:refs/heads/release-source/v1.2.3`], work)
    const covered = coverage(work, tagCommit)
    check('推 release-source/<tag> 之後 → 綠(結束碼 0),比到 2 條分支', () => {
      assert.equal(covered.status, 0, covered.stdout + covered.stderr)
      assert.match(covered.stdout, /2 支 workflow 檔都在某條分支上\(比了 2 條遠端分支\)/)
    })
    const unreachable = coverage(work, tagCommit, 'nowhere')
    check('遠端讀不到 → 量不到(結束碼 2),不是通過', () => {
      assert.equal(unreachable.status, 2, unreachable.stdout + unreachable.stderr)
      assert.match(unreachable.stderr, /量不到/)
    })
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
}
check('接線:Recover 的 bind job 在建 Release 的 job 之前跑這支;Release 在建 Release 之前先釘 release-source/<tag>', () => {
  const recover = readFileSync(join(ROOT, '.github/workflows/release-recover.yml'), 'utf8')
  const bindJob = recover.slice(recover.indexOf('  resolve-recovery-request:'), recover.indexOf('  recover-release-assets:'))
  assert.match(bindJob, /node scripts\/tools\/release-source-coverage\.mjs\s+--tag "\$RECOVERY_TAG"\s+--commit "\$RELEASE_COMMIT"/)
  assert.match(bindJob, /RELEASE_COMMIT: \$\{\{ steps\.identity\.outputs\.commit \}\}/)
  assert.match(bindJob, /RECOVERY_TAG: \$\{\{ steps\.identity\.outputs\.tag \}\}/)
  assert.ok(bindJob.indexOf('release-source-coverage.mjs') > bindJob.indexOf('id: identity'), '要在 bind 出 tag commit 之後')
  const release = readFileSync(join(ROOT, '.github/workflows/release.yml'), 'utf8')
  const githubJob = release.slice(release.indexOf('  publish-github-release:'))
  const pinAt = githubJob.indexOf('- name: Pin release-source branch to the exact release commit')
  assert.ok(pinAt > 0 && pinAt < githubJob.indexOf('- name: Create, publish, and verify exact release assets'), '釘分支要在建 Release 之前')
  const pin = githubJob.slice(pinAt, githubJob.indexOf('- name:', pinAt + 10))
  assert.match(pin, /ref="heads\/release-source\/\$RELEASE_TAG"/)
  assert.match(pin, /RELEASE_COMMIT: \$\{\{ needs\.resolve-release-request\.outputs\.release_commit \}\}/)
  assert.match(pin, /test "\$existing" = "\$RELEASE_COMMIT"/, '已存在的分支必須指向同一個 commit')
  assert.match(pin, /grep -q 'HTTP 404'/, '只有確定不存在(404)才建;其他讀取錯誤照停')
  assert.match(pin, /test "\$\(gh api "repos\/\$GITHUB_REPOSITORY\/git\/ref\/\$ref" --jq \.object\.sha\)" = "\$RELEASE_COMMIT"/, '建完讀回')
})

// (七) 0.1.0-beta.168 enobufs 包:發版當天預設走封閉 git(gitRead)讀帳本 —— 緩衝上限是共用的 GIT_OUTPUT_MAX_BYTES,不是會被撐破的固定數字。
// 讀不完(ENOBUFS)會丟「cannot read」、讀一半 JSON 會壞,所以讀得出這一節就是整份讀完了。
check('預設的封閉 git(gitRead)讀得完真 HEAD 的帳本(已超過 Node 預設 1 MiB)', () => {
  const head = git(['rev-parse', 'HEAD^{commit}'])
  assert.equal(head.status, 0, `讀不到 HEAD:${head.stderr}`)
  const shown = git(['show', 'HEAD:packages/design-system/ds-changes.json'])
  assert.equal(shown.status, 0, `讀不到 HEAD 的帳本:${shown.stderr}`)
  const newest = Object.keys(JSON.parse(shown.stdout).releases ?? {}).pop()
  assert.ok(newest, 'HEAD 的帳本沒有任何一節')
  const notes = releaseLedgerNotes(head.stdout.trim(), `v${newest}`)
  assert.equal(notes.version, newest)
  assert.equal(JSON.stringify(notes.ledger), JSON.stringify(JSON.parse(shown.stdout)), 'gitRead 讀到的帳本與整份帳本相同')
})

console.log(`✓ release-github-release 受管 workflow 檔段:${passed} 格全過(偵測 5、讀不到丟錯 6、說明與讀回 5、接線 1、真 tag 3、BL-474 argv 5、BL-486 release-source 5、共用緩衝上限 1、發布標籤指到哪個 commit 8;Recover 那格另驗刪掉之後不引用)`)
