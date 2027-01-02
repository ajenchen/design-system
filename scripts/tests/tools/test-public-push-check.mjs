#!/usr/bin/env node
// @gate-contract
//   保證: 推上公開 repo 之前的禁用字檢查判得對 —— 沒過、掃不了、等不到結論都不放行;掃過的同一份不重掃;別的 repo 不管
//   紅: 把任一格的判定改成放行(掃描失敗、連不上、逾時)或改成重複送掃 → assert 丟錯、exit 1
//   綠: 全部情境判對、exit 0;I/O 全是注入的假物件,不連網,重跑結果相同
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { argProblems, isFirstRedRun } from '../../gates/static/ci-steps-for-changes.mjs'
import { FIRST_RED_DATA, firstRedDrift, firstRedState, priorFirstRedPass, saveFirstRedPass } from '../../lib/check-placement.mjs'
import { checkOutgoing, checkRound, FIRST_RED_ARGS, firstRedReport, headVerdict, liveRoundsOf, outgoingBundleArgs, outgoingId, pushedBranches, pushedCommits, pushedNames, targetsPublic } from '../../tools/public-push-check.mjs'

const A = 'a'.repeat(40)
const B = 'b'.repeat(40)
const zero = '0'.repeat(40)

for (const url of ['https://github.com/ajenchen/design-system.git', 'git@github.com:ajenchen/design-system.git', 'https://github.com/ajenchen/design-system']) assert.equal(targetsPublic(url), true, url)
for (const url of ['https://github.com/someone/design-system.git', 'https://github.com/ajenchen/workspace.git', '/tmp/ajenchen-design-system', '']) assert.equal(targetsPublic(url), false, url)

const stdin = `refs/heads/x ${A} refs/heads/feature/x ${zero}\n(delete) ${zero} refs/heads/old ${B}\nrefs/tags/v1 ${A} refs/tags/v1 ${zero}\n`
assert.deepEqual(pushedCommits(stdin), [A], '刪分支不算、同一個 commit 只算一次')
assert.deepEqual(pushedNames(stdin), ['feature/x', 'v1'])
assert.deepEqual(pushedBranches(stdin), [{ sha: A, branch: 'feature/x' }], '標籤與刪分支不會開整輪')
assert.deepEqual(pushedBranches(`refs/heads/x ${A} refs/heads/x ${A}\n`), [], '內容沒變 → 不會開新的一輪')

// BL-1513:PR 已是正式時,推送前就判合併會停的事
const round = (over = {}, pull = { state: 'ready', number: 7, head: B }) => {
  const asked = []
  const deps = { pullRequest: () => pull, head: () => A, dirty: () => false, liveRounds: () => { asked.push('live'); return [] }, stops: (what) => { asked.push(what); return [] }, fetchMain: () => { asked.push('fetch-main'); return { ok: true } }, priorPass: () => ({ at: null, drift: [] }), firstRed: () => { asked.push('first-red'); return { status: 0, output: '' } }, ...over }
  return { ...checkRound([{ sha: A, branch: 'feature/x' }], deps), asked }
}
const named = 'defense-health/overlap/a › b'
assert.deepEqual(round(), { ok: true, message: '合併會停的事都清了,首輪紅過的那幾支也過了', asked: ['live', { live: [], sha: A, branch: 'feature/x' }, 'fetch-main', 'first-red'] }, '都清了 → 先抓主線、再跑首輪紅過的,放行')
const stopped = round({ stops: () => [`${named}:重疊候選`] })
assert.equal(stopped.ok, false, '有沒人點名的鍵 → 推送紅')
assert.ok(stopped.message.includes(named), '印得出是哪一個鍵')
assert.deepEqual(round({ stops: () => [named] }, { state: 'none' }), { ok: true, message: null, asked: [] }, '沒有 PR → 推上去不開檢查,不判、不多讀')
// BL-1021:草稿推一次一樣開一輪 → 停點不判,首輪紅過的那幾支照跑;紅、沒量到、不是現在這份內容都不送
assert.deepEqual(round({ stops: () => [named] }, { state: 'draft' }), { ok: true, message: '首輪紅過的那幾支過了', asked: ['fetch-main', 'first-red'] }, '草稿:停點不判(也不多讀),首輪紅過的照跑')
for (const over of [{ firstRed: () => ({ status: 1, output: 'DONE fails=1' }) }, { firstRed: () => ({ status: 2, output: 'boom' }) }, { fetchMain: () => ({ ok: false, detail: 'offline' }) }, { head: () => B }, { dirty: () => true }]) assert.equal(round(over, { state: 'draft' }).ok, false, `草稿:${Object.keys(over)[0]} → 不送`)
assert.equal(round({}, { state: 'unreadable' }).ok, false, '讀不到是不是草稿 → 不放行')
const still = [{ id: 5, status: 'in_progress' }]
assert.deepEqual([round({ liveRounds: () => still }).ok, round({ liveRounds: () => still }).asked.find((x) => x.live)?.live], [true, still], '上一輪還在跑 → 不擋,但算進停點的讀數')
assert.equal(round({ liveRounds: () => still, stops: ({ live }) => (live.length ? [named] : []) }).ok, false, '算進去之後會停 → 擋')
assert.match(round({ liveRounds: () => null }).message, /不是不合格.*再推一次/, '讀不到 → 不放行,講清楚是讀不到、怎麼重試')
assert.equal(round({ liveRounds: () => null }).ok, false)
assert.match(round({ stops: () => ['讀不到(不是不合格) x'] }).message, /讀不到的那幾項:再推一次/)
assert.doesNotMatch(stopped.message, /再推一次/, '真的沒清的不叫人重試')
assert.equal(round({ head: () => B }).ok, false, '推的不是現在的 HEAD → 停點判的是別份內容')
assert.equal(round({ dirty: () => true }).ok, false, '有沒提交的改動 → 同上')
// BL-1021:停點清了才跑首輪紅過的那幾支;紅、沒量到、起不來都不送
assert.ok(!stopped.asked.includes('first-red'), '停點沒清 → 不花跑名單的時間')
const noMain = round({ fetchMain: () => ({ ok: false, detail: 'offline' }) })
assert.deepEqual([noMain.ok, noMain.asked.includes('first-red')], [false, false], '抓不到主線 → 沒量到、不送,也不拿舊的主線去跑')
assert.match(noMain.message, /沒量到.*offline/)
const summary = '比對用的主線 origin/main = abc\nOK   [1/3] a\nDONE fails=1 ok=1 skipped=1\n  FAIL [2] b → log\n  SKIP [3] c:交 PR CI\n'
const red = round({ firstRed: () => ({ status: 1, output: summary }) })
assert.equal(red.ok, false, '首輪紅過的又紅 → 不送')
assert.match(red.message, /有紅[\s\S]*比對用的主線 origin\/main = abc[\s\S]*FAIL \[2\] b/)
assert.doesNotMatch(red.message, /SKIP|OK   \[1/, '只印總結與紅的,不印交 CI 的')
for (const status of [2, null]) assert.match(round({ firstRed: () => ({ status, output: 'boom' }) }).message, /沒量到[\s\S]*boom/, `結束碼 ${status} → 沒量到,不送`)
// 同一個 commit 剛跑過而且全過 → 沿用;commit、工作樹、主線、發布標籤、裝好的套件、名單任一樣變了就重跑(真的 git 庫,讀寫都走工具那一支)
const passRepo = mkdtempSync(join(tmpdir(), 'first-red-pass-'))
try {
  const git = (...args) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd: passRepo, encoding: 'utf8' }).trim()
  const list = join(passRepo, FIRST_RED_DATA)
  git('init', '-q')
  mkdirSync(dirname(list), { recursive: true })
  writeFileSync(list, '{"reds":[]}')
  const installed = join(passRepo, 'node_modules/.package-lock.json')
  mkdirSync(dirname(installed), { recursive: true })
  writeFileSync(installed, '{}')
  writeFileSync(join(passRepo, '.gitignore'), 'node_modules\n')
  git('add', '.')
  git('commit', '-qm', 'base')
  git('update-ref', 'refs/remotes/origin/main', 'HEAD')
  git('commit', '-q', '--allow-empty', '-m', 'work')
  const facts = () => firstRedState(passRepo, { main: git('rev-parse', 'origin/main'), tags: git('for-each-ref', 'refs/tags') })
  const push = (state) => { const out = round({ priorPass: () => priorFirstRedPass(passRepo, facts()) }, { state }); assert.equal(out.ok, true); return [out.asked.includes('first-red') ? '重跑' : '沿用', out.message] }
  assert.equal(push('draft')[0], '重跑', '沒有紀錄')
  const first = facts()
  assert.deepEqual(firstRedState(passRepo, { main: first.main, tags: `${git('for-each-ref', 'refs/tags')}\n` }), first, '寫紀錄的與推送的讀法不同(結尾有沒有換行)→ 同一份')
  assert.deepEqual(saveFirstRedPass(passRepo, first, facts(), '2027-01-01T00:00:00Z'), [])
  for (const state of ['draft', 'ready']) {
    assert.equal(push(state)[0], '沿用', state)
    assert.match(push(state)[1], /沿用這個 commit 在 2027-01-01T00:00:00Z 全過的那一筆/)
  }
  const head = git('rev-parse', 'HEAD')
  for (const [fact, breakIt, restore] of [
    ['commit', () => git('commit', '-q', '--allow-empty', '-m', 'more'), () => git('reset', '-q', '--hard', head)],
    ['工作樹', () => writeFileSync(join(passRepo, 'new.txt'), 'x'), () => rmSync(join(passRepo, 'new.txt'))],
    ['主線', () => git('update-ref', 'refs/remotes/origin/main', head), () => git('update-ref', 'refs/remotes/origin/main', `${head}~1`)],
    // 發布那一步在主線沒動的時候打標籤;公開介面那一支從最近的標籤比起,同一個 commit 會從過變紅
    ['發布標籤', () => git('tag', 'v1', 'HEAD~1'), () => git('tag', '-d', 'v1')],
    ['裝好的套件', () => writeFileSync(installed, '{"a":1}'), () => writeFileSync(installed, '{}')],
    ['裝好的套件', () => rmSync(installed), () => writeFileSync(installed, '{}')],
    // 名單單獨變:把 git 看不到的改動也算進來(標成不看的檔,工作樹仍是乾淨的)
    ['名單', () => { git('update-index', '--skip-worktree', FIRST_RED_DATA); writeFileSync(list, '{"reds":[1]}') }, () => { writeFileSync(list, '{"reds":[]}'); git('update-index', '--no-skip-worktree', FIRST_RED_DATA) }],
  ]) {
    breakIt()
    assert.deepEqual([priorFirstRedPass(passRepo, facts()).drift, push('draft')[0]], [[fact], '重跑'], `只有${fact}變了`)
    assert.deepEqual(saveFirstRedPass(passRepo, first, facts()), [fact], `跑到一半${fact}變了 → 不留紀錄`)
    restore()
    assert.equal(push('draft')[0], '沿用', `${fact}還原`)
  }
  // 少一樣就不是六樣都比過
  for (const key of ['head', 'clean', 'main', 'tags', 'packages', 'list']) assert.equal(firstRedDrift({ ...first, [key]: undefined }, { ...first, [key]: undefined }).length, 1, key)
} finally { rmSync(passRepo, { recursive: true, force: true }) }
// 只有推送前那一種跑法會留紀錄;縮過範圍的不算
assert.equal(isFirstRedRun([...FIRST_RED_ARGS.slice(1), '--receipt=a.json', '--log-dir=b']), true)
for (const args of [['--job=x'], ['--files=a'], ['--base=HEAD~1'], ['--head=HEAD'], ['--ledger=a.json'], ['--no-ci']]) assert.equal(isFirstRedRun([...FIRST_RED_ARGS.slice(1), ...args]), false, args[0])
assert.equal(isFirstRedRun(['--merge-point', '--run']), false)
assert.equal(firstRedReport('x'), '  x')
assert.equal(argProblems(FIRST_RED_ARGS.slice(1)), null, '掛鉤用的參數是那支工具收的')
const runsBody = (runs) => ({ ok: true, text: JSON.stringify({ workflow_runs: runs }) })
assert.deepEqual(liveRoundsOf(runsBody([{ id: 1, status: 'completed' }, { id: 2, status: 'in_progress' }, { id: 3, status: 'queued' }])).map((run) => run.id), [2, 3])
for (const bad of [{ ok: false, text: '' }, { ok: true, text: 'x' }, { ok: true, text: '{}' }]) assert.equal(liveRoundsOf(bad), null, '讀不到 ≠ 沒有在跑')

const what = { heads: [A], names: ['feature/x'], texts: [] }
const id = outgoingId({ ...what })
assert.notEqual(id, outgoingId({ ...what, names: ['other'] }), '名稱也會公開,換名字要重掃')
const run = (over) => ({ id: 1, display_title: `Denylist before a public push ${id}`, status: 'completed', conclusion: 'success', html_url: 'u', ...over })

/** 假的 I/O:frames = 每次讀 runs 依序給的結果(最後一格重複) */
function fake(frames, over = {}) {
  let clock = 0
  let at = 0
  const calls = { submit: 0 }
  return {
    calls,
    now: () => clock,
    sleep: async (ms) => { clock += ms },
    runs: async () => { const frame = frames[Math.min(at++, frames.length - 1)]; if (frame instanceof Error) throw frame; return frame },
    submit: async () => { calls.submit++ },
    report: async () => '第 1 條 a.txt:3',
    ...over,
  }
}
const check = async (frames, over, input = what) => { const deps = fake(frames, over); return { ...(await checkOutgoing(input, deps)), submits: deps.calls.submit } }

let r = await check([[]], {}, { heads: [], names: ['x'], texts: [] })
assert.deepEqual([r.ok, r.submits], [true, 0], '沒有新 commit → 不掃')
r = await check([[run()]])
assert.deepEqual([r.ok, r.submits], [true, 0], '掃過而且過了 → 沿用')
r = await check([[], [run({ status: 'in_progress', conclusion: null })], [run()]])
assert.deepEqual([r.ok, r.submits], [true, 1], '沒掃過 → 送一次、等到過')
r = await check([[run({ status: 'queued', conclusion: null })], [run()]])
assert.deepEqual([r.ok, r.submits], [true, 0], '正在掃 → 不重送')
r = await check([[], [run({ conclusion: 'failure' })]])
assert.equal(r.ok, false)
assert.match(r.message, /a\.txt:3/, '沒過 → 印位置')
r = await check([[run({ conclusion: 'failure' })], [run({ conclusion: 'failure' })], [run({ conclusion: 'failure' }), run({ id: 2 })]])
assert.deepEqual([r.ok, r.submits], [true, 1], '上次掃不了 → 重掃,看新的那一次')
assert.equal((await check([new Error('404')])).ok, false, '連不上 → 不放行')
assert.equal((await check([[]], { submit: async () => { throw new Error('403') } })).ok, false, '送不出去 → 不放行')
assert.equal((await check([[]])).ok, false, '等不到結論 → 不放行')

assert.equal(headVerdict([run()], A).state, 'pass', '合併前只認 head,不管當時用哪個分支名推')
assert.equal(headVerdict([run()], B).state, 'none')
assert.equal(headVerdict([run({ conclusion: 'failure' })], A).state, 'fail')

// 真的 git:c1 沒掃就推上 origin 的分支,再推 c2 —— 兩筆都要包進去;只補掃已在 origin 的 c1 也包得出來(修前:空 bundle,git exit 128)
const repo = mkdtempSync(join(tmpdir(), 'public-push-range-'))
try {
  const git = (...args) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'commit.gpgsign=false', ...args], { cwd: repo, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
  const commit = (message) => { git('commit', '-q', '--no-verify', '--allow-empty', '-m', message); return git('rev-parse', 'HEAD') }
  git('init', '-q')
  git('update-ref', 'refs/remotes/origin/main', commit('main'))
  const c1 = commit('c1')
  git('update-ref', 'refs/remotes/origin/feature', c1)
  git('update-ref', 'refs/public-push/one', c1)
  const c2 = commit('c2')
  git('update-ref', 'refs/public-push/two', c2)
  const bundled = (ref) => {
    git(...outgoingBundleArgs(join(repo, 'out.bundle'), [ref]))
    git('bundle', 'unbundle', join(repo, 'out.bundle'))
    const args = outgoingBundleArgs('x', [ref])
    return git('rev-list', '--reverse', ...args.slice(3)).split('\n')
  }
  assert.deepEqual(bundled('refs/public-push/two'), [c1, c2], '沒掃就推上去的 c1 漏掉了,裁決卻蓋到整個 PR')
  assert.deepEqual(bundled('refs/public-push/one'), [c1], '已在 origin 的 head 補掃不了')
} finally {
  rmSync(repo, { recursive: true, force: true })
}

const hook = readFileSync(new URL('../../../.husky/pre-push', import.meta.url), 'utf8')
assert.match(hook, /^exec node scripts\/tools\/public-push-check\.mjs --remote="\$1" --url="\$2"$/m, 'git 的推送入口要叫這支')
console.log('✓ public-push-check:推送目標、代號沿用、送掃、失敗與逾時都判對')
