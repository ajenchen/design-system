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
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  CONSUMER_LOCK_REPO_PATH, FORK_MANIFEST_REPO_PATH, MANAGED_WORKFLOW_HEADING,
  managedWorkflowChanges, releaseNotesMissing, renderManagedWorkflowNotes, withManagedWorkflowNotes,
  ARGV_SINGLE_ARG_LIMIT_BYTES, ghFailureMessage, releaseCreateArgs, releaseLedgerNotes, releaseNotesInputArgs,
} from '../../tools/release-github-release.mjs'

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
  const result = spawnSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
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
const longestArg = (args) => Math.max(...args.map((arg) => Buffer.byteLength(arg)))
check('建 Release:說明超過單一參數上限也不進 argv,改經標準輸入', () => {
  const big = '## 破壞性變更\n' + '中'.repeat(ARGV_SINGLE_ARG_LIMIT_BYTES)
  const create = releaseCreateArgs(EXPECTED, big)
  assert.ok(longestArg(create.args) < 1024, `最長的參數 ${longestArg(create.args)} 位元組`)
  assert.deepEqual(create.args.slice(-2), ['--notes-file', '-'])
  assert.equal(create.args.includes('--notes'), false)
  assert.equal(create.input, big)
  assert.throws(() => releaseCreateArgs(EXPECTED, '  '), /ledger sections are required/)
  assert.throws(() => releaseNotesInputArgs(''), /ledger sections are required/)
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

console.log(`✓ release-github-release 受管 workflow 檔段:${passed} 格全過(偵測 5、讀不到丟錯 6、說明與讀回 5、接線 1、真 tag 3、BL-474 argv 5;Recover 那格另驗刪掉之後不引用)`)
