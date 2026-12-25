#!/usr/bin/env node
// @gate-contract
//   保證: 推上公開 repo 之前的禁用字檢查判得對 —— 沒過、掃不了、等不到結論都不放行;掃過的同一份不重掃;別的 repo 不管
//   紅: 把任一格的判定改成放行(掃描失敗、連不上、逾時)或改成重複送掃 → assert 丟錯、exit 1
//   綠: 全部情境判對、exit 0;I/O 全是注入的假物件,不連網,重跑結果相同
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { checkOutgoing, headVerdict, outgoingBundleArgs, outgoingId, pushedCommits, pushedNames, targetsPublic } from '../../tools/public-push-check.mjs'

const A = 'a'.repeat(40)
const B = 'b'.repeat(40)
const zero = '0'.repeat(40)

for (const url of ['https://github.com/ajenchen/design-system.git', 'git@github.com:ajenchen/design-system.git', 'https://github.com/ajenchen/design-system']) assert.equal(targetsPublic(url), true, url)
for (const url of ['https://github.com/someone/design-system.git', 'https://github.com/ajenchen/workspace.git', '/tmp/ajenchen-design-system', '']) assert.equal(targetsPublic(url), false, url)

const stdin = `refs/heads/x ${A} refs/heads/feature/x ${zero}\n(delete) ${zero} refs/heads/old ${B}\nrefs/tags/v1 ${A} refs/tags/v1 ${zero}\n`
assert.deepEqual(pushedCommits(stdin), [A], '刪分支不算、同一個 commit 只算一次')
assert.deepEqual(pushedNames(stdin), ['feature/x', 'v1'])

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
