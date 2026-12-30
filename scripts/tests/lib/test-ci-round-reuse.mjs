// scripts/lib/ci-round-reuse.mjs 的判定表(BL-1506)。選法用真的 ci.yml 與 selectForGroups,不用假的選法;更早那一輪的逐格結果是照 ci.yml 展開的名字造的;合併結果用真的 git 小庫量。
// @gate-contract
//   保證: 只差帳 / 說明才沿用;草稿的綠、換鎖檔、改安裝程式、改 CI 設定、改檢查程式、main 前進、合併不起來、別的 PR / 事件 / 流程、被取消 / 過期 / 欄位讀不到 → 不沿用那一輪;
//         有格紅、缺、同名兩次、重跑才綠 → 那個 job 照跑;連推多顆直接跟真的跑過的那一輪比;靠它的輪不取消;放行前照同一套條件讀回;每一條規則拿掉之後,判定表至少一格會變
//   紅: 任一格不符 → 斷言失敗、exit 1
//   綠: 全部符合 → exit 0
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, symlinkSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { expectedCiJobNames, FULL_SUITE_CHECK_NAME, FULL_SUITE_SELECTIVE_NAME } from '../../lib/ci-full-suite.mjs'
import { selectableJobs, selectForGroups } from '../../gates/static/ci-steps-for-changes.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const doc = createRequire(join(ROOT, 'package.json'))('yaml').parse(readFileSync(join(ROOT, '.github/workflows/ci.yml'), 'utf8'))
const expected = expectedCiJobNames(doc)
const names = Object.fromEntries(selectableJobs(doc).map((k) => [k, expected.jobs[k].names]))
const ALL = Object.keys(names)
const H = (c) => c.repeat(40)
const NOW = Date.parse('2026-12-30T02:00:00Z')
const job = (name, conclusion = 'success', status = 'completed', attempt = 1) => ({ name, status, conclusion, run_attempt: attempt })
const allJobs = (patch = {}, suite = FULL_SUITE_CHECK_NAME) => [...Object.values(names).flat().map((n) => patch[n] ?? job(n)), ...(suite ? [job(suite)] : [])].filter((j) => j !== 'absent')
const now = (over = {}) => ({ event: 'pull_request', draft: false, pr: 201, workflow: 'ci.yml', head: H('b'), base: H('0'), ...over })
const prior = (over = {}) => ({ runId: 7, event: 'pull_request', pr: 201, workflow: 'ci.yml', head: H('a'), base: H('0'), draft: false, status: 'completed', conclusion: 'success', createdAt: '2026-12-30T01:00:00Z', planned: ALL, jobs: allJobs(), ...over })
const select = (files, more = {}) => selectForGroups({ doc, premerge: true, groups: [{ jobs: null, files, oldRefs: [], basis: '更早一輪' }], ...more })
const LEDGER = ['governance/backlog/items.json']
const SNAPSHOT = ['packages/design-system/product-template/manifest.json', 'template/ds-product-template/docs/04-ds-upgrade.md']
const READ_BY_ONE = 'packages/design-system/ds-canonical/references/focus-canonical.md'
assert.ok(select([READ_BY_ONE]).run.length > 0 && !select([READ_BY_ONE]).fullReasons.length, `${READ_BY_ONE} 已經沒有瀏覽器檢查讀它,換一個例子`)
const NESTED = 'verify-browser-nested-dismiss'
const cell = names[NESTED][0]
const cache = new Map()
const selectionOf = (files, more) => { const key = `${files.join()}${Boolean(more)}`; if (!cache.has(key)) cache.set(key, select(files, more)); return cache.get(key) }
/** 一輪更早的:round 改幾欄、差哪些檔;compared / selection 可以整個換掉 */
const candidate = ({ round = {}, files = LEDGER, more, ...over } = {}) => { const r = round === null ? null : prior(round); return { round: r, compared: { base: H('0'), from: r?.head, to: H('b'), files }, selection: selectionOf(files, more), ...over } }
const RUNNING = { status: 'in_progress', conclusion: null }
// 中間那一輪自己也是沿用:瀏覽器 job 一格都沒跑(GitHub 不列,或列成 skipped)
const reusedRound = (over = {}) => ({ round: { runId: 8, head: H('c'), createdAt: '2026-12-30T01:30:00Z', planned: [], jobs: [job(FULL_SUITE_CHECK_NAME)], ...over } })

// 每一列:[說明, { now?, list }, 預期 { mode, why?, run?, runCount?, cancel?, pending?, from? }]
const FULL = (why, more = {}) => ({ mode: 'full', why, ...more })
const NOT_RECORDS = /不只改帳或說明/
const table = [
  ['只改待辦、更早一輪全綠 → 全部沿用', { list: [candidate()] }, { mode: 'reuse', runCount: 0, cancel: [] }],
  ['只改規則說明(.md)→ 全部沿用', { list: [candidate({ files: ['packages/design-system/ds-canonical/rules/work-process.md'] })] }, { mode: 'reuse', runCount: 0 }],
  ['改範本說明、快照只是照來源重生 → 沿用', { list: [candidate({ files: SNAPSHOT, more: { snapshotRegenerated: () => ({ ok: true }) } })] }, { mode: 'reuse' }],
  ['快照不是單純重生 → 整輪', { list: [candidate({ files: SNAPSHOT })] }, FULL(/不只改帳|全套/)],
  ['還在跑、它自己要跑這些 job → 沿用、不取消它、等它的結果', { list: [candidate({ round: { ...RUNNING, jobs: [job(cell)] } })] }, { mode: 'reuse', runCount: 0, cancel: [], pending: true }],
  ['還在跑、不知道它要跑什麼 → 整輪', { list: [candidate({ round: { ...RUNNING, jobs: [], planned: null } })] }, FULL(/不知道它有沒有要跑/)],
  ['草稿那一輪(全綠)→ 整輪', { list: [candidate({ round: { draft: true, jobs: allJobs({}, FULL_SUITE_SELECTIVE_NAME) } })] }, FULL(/草稿/)],
  ['記成不是草稿、名字卻是草稿那一種 → 整輪(信讀回的)', { list: [candidate({ round: { jobs: allJobs({}, FULL_SUITE_SELECTIVE_NAME) } })] }, FULL(/草稿/)],
  ['草稿那一輪還在跑 → 整輪、取消它', { list: [candidate({ round: { draft: true, ...RUNNING, jobs: [] } })] }, FULL(/草稿/, { cancel: [7] })],
  ['這一輪是草稿 → 不走這裡', { now: { draft: true }, list: [candidate()] }, FULL(/這一輪是草稿/)],
  ['這一輪不是 PR → 整輪、不取消別人', { now: { event: 'push' }, list: [candidate({ round: RUNNING })] }, FULL(/事件 push/, { cancel: [] })],
  // 範圍:只准帳與說明
  ['換鎖檔 → 整輪、取消還在跑的', { list: [candidate({ files: ['package-lock.json', ...LEDGER], round: { ...RUNNING, jobs: [] } })] }, FULL(/共用設定改了/, { cancel: [7] })],
  ['改安裝程式(公告認列清單住在裡面)→ 整輪', { list: [candidate({ files: ['scripts/lib/governance-dependency-bootstrap.mjs'] })] }, FULL(/./)],
  ['改 CI 設定 → 整輪', { list: [candidate({ files: ['.github/workflows/ci.yml'] })] }, FULL(/CI 設定|全套/)],
  ['改產品原始碼 → 整輪', { list: [candidate({ files: ['packages/design-system/src/components/Button/button.tsx'] })] }, FULL(NOT_RECORDS)],
  ['改元件規格說明(會進建置)→ 整輪', { list: [candidate({ files: ['packages/design-system/src/components/Button/button.spec.md'] })] }, FULL(NOT_RECORDS)],
  ['只改發版工具 → 整輪(不是帳也不是說明)', { list: [candidate({ files: ['scripts/tools/release-orchestrator.mjs'] })] }, FULL(NOT_RECORDS)],
  ['只改一支瀏覽器檢查 → 整輪', { list: [candidate({ files: ['scripts/gates/browser/context-menu-invariant.mjs'] })] }, FULL(NOT_RECORDS)],
  ['刪掉一支共用程式 → 整輪', { list: [candidate({ files: ['scripts/lib/a-program-that-is-gone.mjs'] })] }, FULL(/./)],
  // 比什麼
  ['併進 main 合併不起來 → 整輪', { list: [candidate({ compared: null })] }, FULL(/合併結果/)],
  ['合併結果比的是別顆 → 整輪', { list: [candidate({ compared: { base: H('0'), from: H('a'), to: H('d'), files: LEDGER } })] }, FULL(/合併結果/)],
  ['選法看的檔跟合併結果不是同一份 → 整輪', { list: [candidate({ compared: { base: H('0'), from: H('a'), to: H('b'), files: [...LEDGER, 'scripts/lib/x.mjs'] } })] }, FULL(/不是同一份/)],
  // 更早那一輪是不是合格的證據
  ['main 前進過 → 整輪', { now: { base: H('1') }, list: [candidate()] }, FULL(/main 前進/)],
  ['提交不是 40 碼 → 整輪', { now: { base: '0' }, list: [candidate({ round: { base: '0' } })] }, FULL(/40 碼/)],
  ['那一輪是推送到 main 的 → 整輪', { list: [candidate({ round: { event: 'push' } })] }, FULL(/事件是 push/)],
  ['那一輪是別的 PR → 整輪、不取消它', { list: [candidate({ round: { pr: 202, ...RUNNING } })] }, FULL(/別的 PR/, { cancel: [] })],
  ['這一輪的 PR 編號讀不到 → 整輪', { now: { pr: undefined }, list: [candidate({ round: { pr: undefined } })] }, FULL(/別的 PR/)],
  ['那一輪是別支流程 → 整輪', { list: [candidate({ round: { workflow: 'governance-harnesses.yml' } })] }, FULL(/別支流程/)],
  ['那一輪被取消 → 整輪', { list: [candidate({ round: { conclusion: 'cancelled' } })] }, FULL(/沒有裁決/)],
  ['那一輪的狀態讀不懂 → 整輪', { list: [candidate({ round: { status: undefined, conclusion: null } })] }, FULL(/狀態讀不懂/)],
  ['跑完、沒有 Full suite 那一格 → 種類讀不到,整輪', { list: [candidate({ round: { jobs: allJobs({}, null) } })] }, FULL(/讀不到/)],
  ['超過 24 小時 → 整輪', { list: [candidate({ round: { createdAt: '2026-12-29T01:59:00Z' } })] }, FULL(/24 小時/)],
  ['時間在未來 → 整輪', { list: [candidate({ round: { createdAt: '2026-12-30T03:00:00Z' } })] }, FULL(/24 小時/)],
  ['時間讀不到 → 整輪', { list: [candidate({ round: { createdAt: undefined } })] }, FULL(/24 小時/)],
  ['逐格紀錄讀不到 → 整輪', { list: [candidate({ round: { jobs: null } })] }, FULL(/讀不到那一輪/)],
  ['那一輪整個讀不到 → 整輪', { list: [candidate({ round: null })] }, FULL(/讀不到那一輪/)],
  ['沒有更早的輪 → 整輪', { list: [] }, FULL(/沒有更早/)],
  ['更早的輪清單讀不到 → 整輪', { list: null }, FULL(/沒有更早/)],
  // 單一 job
  ['有一格紅 → 那個 job 照跑,其餘沿用', { list: [candidate({ round: { conclusion: 'failure', jobs: allJobs({ [cell]: job(cell, 'failure') }) } })] }, { mode: 'reuse', run: [NESTED] }],
  ['有一格逾時 → 那個 job 照跑', { list: [candidate({ round: { conclusion: 'failure', jobs: allJobs({ [cell]: job(cell, 'timed_out') }) } })] }, { mode: 'reuse', run: [NESTED] }],
  ['有一格重跑過才綠 → 那個 job 照跑', { list: [candidate({ round: { jobs: allJobs({ [cell]: job(cell, 'success', 'completed', 2) }) } })] }, { mode: 'reuse', run: [NESTED] }],
  ['有一格讀不到第幾次 → 那個 job 照跑', { list: [candidate({ round: { jobs: allJobs({ [cell]: job(cell, 'success', 'completed', null) }) } })] }, { mode: 'reuse', run: [NESTED] }],
  ['跑完卻有一格沒結束 → 那個 job 照跑', { list: [candidate({ round: { jobs: allJobs({ [cell]: job(cell, null, 'in_progress') }) } })] }, { mode: 'reuse', run: [NESTED] }],
  ['跑完卻少一格 → 那個 job 照跑', { list: [candidate({ round: { jobs: allJobs({ [cell]: 'absent' }) } })] }, { mode: 'reuse', run: [NESTED] }],
  ['同名的格出現兩次(一紅一綠)→ 那個 job 照跑', { list: [candidate({ round: { jobs: [...allJobs(), job(cell, 'failure')] } })] }, { mode: 'reuse', run: [NESTED] }],
  // 連推好幾顆
  ['連推三顆,中間那一輪也是沿用、已跑完 → 直接沿用真的跑過的那一輪', { list: [candidate(reusedRound()), candidate()] }, { mode: 'reuse', runCount: 0, from: 7 }],
  ['中間那一輪把沒跑的格列成 skipped → 一樣往更早找', { list: [candidate(reusedRound({ jobs: allJobs(Object.fromEntries(Object.values(names).flat().map((n) => [n, job(n, 'skipped')]))) })), candidate()] }, { mode: 'reuse', runCount: 0, from: 7 }],
  ['中間那一輪還在跑、它不跑這些 job → 沿用更早的,取消中間那一輪、不取消更早的', { list: [candidate(reusedRound({ ...RUNNING, jobs: [] })), candidate({ round: { ...RUNNING, jobs: [job(cell)] } })] }, { mode: 'reuse', runCount: 0, from: 7, cancel: [8], pending: true }],
  ['新的那一輪紅、更早那一輪綠 → 不拿更早的綠蓋過它', { list: [candidate({ round: { runId: 8, head: H('c'), createdAt: '2026-12-30T01:30:00Z', conclusion: 'failure', jobs: allJobs({ [cell]: job(cell, 'failure') }) } }), candidate()] }, { mode: 'reuse', run: [NESTED], from: 8 }],
  ['新的那一輪被取消、更早那一輪全綠 → 沿用更早的', { list: [candidate({ round: { runId: 8, head: H('c'), createdAt: '2026-12-30T01:30:00Z', conclusion: 'cancelled' } }), candidate()] }, { mode: 'reuse', runCount: 0, from: 7 }],
  ...[['被取消', { conclusion: 'cancelled' }], ['逾時', { conclusion: 'timed_out' }], ['是草稿', { draft: true, conclusion: 'failure' }], ['main 不同', { base: H('1'), conclusion: 'failure' }]].map(([label, over]) => [`較新一輪那一格紅、整輪${label} → 那個 job 照跑,不拿更早的綠蓋過`, { list: [candidate({ round: { runId: 8, head: H('c'), createdAt: '2026-12-30T01:30:00Z', ...over, jobs: allJobs({ [cell]: job(cell, 'failure') }, over.draft ? FULL_SUITE_SELECTIVE_NAME : FULL_SUITE_CHECK_NAME) } }), candidate()] }, { mode: 'reuse', run: [NESTED], from: 7 }]),
  ['較新一輪紅、清單順序給反 → 一樣照跑', { list: [candidate(), candidate({ round: { runId: 8, head: H('c'), createdAt: '2026-12-30T01:30:00Z', conclusion: 'failure', jobs: allJobs({ [cell]: job(cell, 'failure') }) } })] }, { mode: 'reuse', run: [NESTED], from: 8 }],
  ['較新一輪逐格讀不到 → 整輪', { list: [candidate({ round: { runId: 8, head: H('c'), createdAt: '2026-12-30T01:30:00Z', jobs: null } }), candidate()] }, FULL(/較新的一輪讀不到/)],
  ...['pr', 'workflow', 'event'].map((field) => [`較新一輪那一格紅、${field} 讀不到 → 照跑`, { list: [candidate({ round: { runId: 8, head: H('c'), createdAt: '2026-12-30T01:30:00Z', [field]: null, conclusion: 'failure', jobs: allJobs({ [cell]: job(cell, 'failure') }) } }), candidate()] }, { mode: 'reuse', run: [NESTED], from: 7 }]),
  ['兩輪建立時間相同、舊的排前面 → 用 run 編號分新舊', { list: [candidate(), candidate({ round: { runId: 8, head: H('c'), conclusion: 'failure', jobs: allJobs({ [cell]: job(cell, 'failure') }) } })] }, { mode: 'reuse', run: [NESTED], from: 8 }],
  ['別的 PR 那一格紅 → 不相干,照樣沿用', { list: [candidate({ round: { runId: 8, pr: 202, createdAt: '2026-12-30T01:30:00Z', conclusion: 'failure', jobs: allJobs({ [cell]: job(cell, 'failure') }) } }), candidate()] }, { mode: 'reuse', runCount: 0, from: 7 }],
  ['說明檔有一組瀏覽器檢查會讀 → 那一組照跑,其餘沿用', { list: [candidate({ files: [READ_BY_ONE] })] }, { mode: 'reuse', run: select([READ_BY_ONE]).run }],
  ['授權聲明(會併進建置)→ 整輪', { list: [candidate({ files: ['packages/design-system/THIRD_PARTY_NOTICES.md'] })] }, FULL(NOT_RECORDS)],
  ['governance/ 裡不是帳的檔 → 整輪', { list: [candidate({ files: ['governance/not-a-ledger.json'] })] }, FULL(/./)],
  ['那一輪沒有 run 編號 → 整輪', { list: [candidate({ round: { runId: undefined } })] }, FULL(/沒有 run 編號/)],
  ['別支流程還在跑 → 不取消它', { list: [candidate({ round: { workflow: 'governance-harnesses.yml', ...RUNNING } })] }, FULL(/別支流程/, { cancel: [] })],
  ['跟更早那一輪比已經差到程式 → 不往回接', { list: [candidate(reusedRound()), candidate({ files: ['scripts/tools/release-orchestrator.mjs'] })] }, FULL(/用不上|用得上/)],
]
const failures = (planRound) => {
  const bad = []
  for (const [label, input, want] of table) {
    try {
      const p = planRound({ now: now(input.now), candidates: input.list, names, nowMs: NOW })
      assert.equal(p.mode, want.mode, `${label}:${p.why ?? ''}`)
      if (want.why) assert.match(p.why, want.why)
      if ('runCount' in want) assert.equal(Object.keys(p.run).length, want.runCount)
      if (want.run) assert.deepEqual(Object.keys(p.run), want.run)
      if ('from' in want) assert.deepEqual([...new Set(Object.values(p.reuse).map((r) => r.runId))], [want.from])
      if ('cancel' in want) assert.deepEqual(p.cancel, want.cancel)
      if ('pending' in want) assert.equal(p.pending, want.pending)
    } catch (e) { bad.push(`${label} —— ${e.message.split('\n')[0]}`) }
  }
  return bad
}
// 放行前讀回
const evidenceRows = (() => {
  const reuse = { [NESTED]: { runId: 7, head: H('a') } }
  const round = (over = {}, more = {}) => ({ reuse, rounds: { 7: prior(over) }, ...more })
  return [
    ['每一格都綠 → 放行', round(), 'green'],
    ['這一輪一個都沒沿用 → 放行', { reuse: {}, rounds: {} }, 'green'],
    ['沿用清單讀不到 → 不放行', round({}, { reuse: null }), 'red'],
    ['沿用清單不是一份對照 → 不放行', round({}, { reuse: [] }), 'red'],
    ['有一格紅 → 不放行', round({ jobs: allJobs({ [cell]: job(cell, 'failure') }) }), 'red'],
    ['有一格被取消 → 不放行', round({ jobs: allJobs({ [cell]: job(cell, 'cancelled') }) }), 'red'],
    ['有一格不見 → 不放行', round({ jobs: allJobs({ [cell]: 'absent' }) }), 'red'],
    ['有一格是 skipped → 不放行', round({ jobs: allJobs({ [cell]: job(cell, 'skipped') }) }), 'red'],
    ['有一格讀不到第幾次 → 不放行', round({ jobs: allJobs({ [cell]: job(cell, 'success', 'completed', undefined) }).map((j) => (j.name === cell ? { ...j, run_attempt: undefined } : j)) }), 'red'],
    ['同名的格出現兩次 → 不放行', round({ jobs: [...allJobs(), job(cell, 'failure')] }), 'red'],
    ['整輪被取消 → 不放行', round({ conclusion: 'cancelled' }), 'red'],
    ['原來是草稿那一種 → 不放行', round({ jobs: allJobs({}, FULL_SUITE_SELECTIVE_NAME) }), 'red'],
    ['head 對不上 → 不放行', round({ head: H('c') }), 'red'],
    ['main 在等的時候前進了 → 不放行', round({}, { now: { base: H('1') } }), 'red'],
    ['來源是推送到 main 的那一輪 → 不放行', round({ event: 'push' }), 'red'],
    ['來源是別的 PR → 不放行', round({ pr: 202 }), 'red'],
    ['來源太舊 → 不放行', round({ createdAt: '2026-12-28T01:00:00Z' }), 'red'],
    ['讀不到那一輪 → 不放行', round({}, { rounds: {} }), 'red'],
    ['不知道格名 → 不放行', round({}, { reuse: { 'no-such-job': { runId: 7, head: H('a') } } }), 'red'],
    ['還在跑 → 等,不放行', round({ ...RUNNING, jobs: [job(cell)] }), 'running'],
    ['還在跑、已經有一格紅 → 不放行', round({ ...RUNNING, jobs: [job(cell, 'failure')] }), 'red'],
  ]
})()
const evidenceFailures = (verdictOf) => evidenceRows.filter(([, input, want]) => {
  try { const v = verdictOf({ now: now(input.now), reuse: input.reuse, names, rounds: input.rounds, nowMs: NOW }); return v.status !== want || v.ok !== (want === 'green') } catch { return true }
}).map(([l]) => l)

// 合併結果:真的 git 小庫。舊的一顆落後 main;新的一顆用「保留自己」併入 main —— 兩顆只差說明檔,併進 main 之後程式卻不同
const repo = mkdtempSync(join(tmpdir(), 'ci-round-reuse-git-'))
const git = (...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'commit.gpgsign=false', ...a], { cwd: repo, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
const commit = (files, message) => { for (const [f, text] of Object.entries(files)) writeFileSync(join(repo, f), text); git('add', '-A'); git('commit', '-q', '-m', message); return git('rev-parse', 'HEAD').trim() }
git('init', '-q', '-b', 'main')
commit({ 'app.mjs': 'old\n', 'note.md': '0\n', 'shared.mjs': 'x\n' }, 'start')
git('checkout', '-q', '-b', 'pr')
const older = commit({ 'note.md': '1\n' }, 'older')
git('checkout', '-q', 'main')
const main = commit({ 'app.mjs': 'fixed\n' }, 'fix on main')
git('checkout', '-q', 'pr')
git('merge', '-q', '-s', 'ours', '-m', 'keep mine', main)
const newer = commit({ 'note.md': '2\n' }, 'newer')
git('checkout', '-q', '-b', 'plain', older)
const plain = commit({ 'note.md': '3\n' }, 'plain')
const removed = (() => { git('checkout', '-q', '-b', 'removed', older); git('mv', 'shared.mjs', 'renamed.mjs'); git('commit', '-q', '-m', 'rename'); return git('rev-parse', 'HEAD').trim() })()
git('checkout', '-q', '-b', 'clash', older)
const clash = commit({ 'app.mjs': 'mine\n' }, 'clash')
const mergeFailures = (mergedChanges) => {
  const of = (to) => mergedChanges({ base: main, from: older, to, gitRun: git })?.files ?? null
  return [
    ['兩顆只差說明檔、合併後程式不同 → 看得到程式', newer, ['app.mjs', 'note.md']],
    ['一般只改說明 → 只有說明檔(落後 main 不算差異)', plain, ['note.md']],
    ['改名 → 新舊兩個路徑都列', removed, ['renamed.mjs', 'shared.mjs']],
    ['跟 main 衝突 → 讀不到', clash, null],
    ['那顆不在 → 讀不到', H('9'), null],
  ].filter(([, to, want]) => JSON.stringify(of(to)) !== JSON.stringify(want)).map(([l]) => l)
}
assert.deepEqual(git('diff', '--name-only', older, newer).trim().split('\n'), ['note.md'], '對照組:只比兩顆提交,看不到程式變了')

const source = readFileSync(join(ROOT, 'scripts/lib/ci-round-reuse.mjs'), 'utf8')
const real = await import('../../lib/ci-round-reuse.mjs')
const allFailures = (m) => [...failures(m.planRound), ...evidenceFailures(m.reuseEvidenceVerdict), ...mergeFailures(m.mergedChanges)]
assert.deepEqual(allFailures(real), [])
console.log(`✓ 判定表 ${table.length} 列、放行讀回 ${evidenceRows.length} 列、合併結果 5 列都符合`)

// 弄壞一次:每條規則各拿掉一次,一定要有列變紅
const off = (from) => [from, 'if (false)']
const broken = [
  ['不看草稿', ...off("if (kind === 'draft')")],
  ['不看讀回的名字', "if (names.has(FULL_SUITE_SELECTIVE_NAME)) return 'draft'", ''],
  ['不看 main', ...off('if (round.base !== now.base)')],
  ['不看 40 碼', ...off("if (![now?.head, now?.base, round.head, round.base].every((x) => OID.test(x ?? '')))")],
  ['不看那一輪的事件', ...off("if (round.event !== 'pull_request')")],
  ['不看哪個 PR', ...off('if (!now.pr || round.pr !== now.pr)')],
  ['PR 讀不到也算同一個', '!now.pr || ', ''],
  ['不看哪支流程', ...off('if (!now.workflow || round.workflow !== now.workflow)')],
  ['不看狀態讀不讀得懂', ...off("if (!['completed', 'in_progress', 'queued', 'waiting', 'pending', 'requested'].includes(round.status))")],
  ['不看被取消', ...off("if (round.status === 'completed' && !['success', 'failure'].includes(round.conclusion))")],
  ['不看多久以前', ...off('if (!(age >= 0 && age <= REUSE_MAX_AGE_MS))')],
  ['未來的時間也算', 'age >= 0 && ', ''],
  ['不看種類讀不到', ...off("if (kind !== 'pre-merge')")],
  ['這一輪不是 PR 也走', ...off("if (now?.event !== 'pull_request')")],
  ['這一輪是草稿也走', ...off('if (now.draft !== false)')],
  ['不看選法說全套', 'selection.fullReasons?.length || ', ''],
  ['不看合併結果', ...off('if (!compared || compared.base !== now.base || compared.from !== round.head || compared.to !== now.head || !Array.isArray(compared.files))')],
  ['不核對兩份檔案清單', ...off("if ([...selection.files].sort().join('\\0') !== [...compared.files].sort().join('\\0'))")],
  ['不限帳與說明', 'return other.length ? `不只改帳', 'return false ? `不只改帳'],
  ['元件規格也當說明', '(?!packages\\/design-system\\/src\\/|apps\\/|\\.github\\/)', ''],
  ['重生的快照不認', '!selection.regenerated?.includes(f) && ', ''],
  ['不看重跑', ...off('if (job.run_attempt !== 1)')],
  ['讀不到第幾次當第一次', 'if (job.run_attempt !== 1)', 'if ((job.run_attempt ?? 1) !== 1)'],
  ['紅的也當綠', ...off("if (job.conclusion !== 'success')")],
  ['沒結束也當綠', "if (job.status !== 'completed') { running = true; continue }", "if (job.status !== 'completed') continue"],
  ['同名只看其中一筆', ...off('if (found.length > 1)')],
  ['跑完了缺格也當會綠', "cells.state === 'running' && round.status !== 'completed' && Array", "cells.state === 'running' && Array"],
  ['不知道它要跑什麼也等它', "Array.isArray(round.planned) && round.planned.includes(job)", 'true'],
  ['略過當成壞掉,不往更早找', "if (job.status === 'completed' && job.conclusion === 'skipped') { running = true; continue }", ''],
  ['紅了還往更早找綠的', "if (cells.state === 'red') { why = `run ${round.runId} ${cells.why}`; break }", ''],
  ['不能當證據的輪紅了就不管', "if (cells.state === 'red') {", "if (cells.state === 'red' && !unfit) {"],
  ['不自己排順序', '.sort((a, b) => (at(a) === at(b) ? (Number(b?.round?.runId) || Infinity) - (Number(a?.round?.runId) || Infinity) || 0 : at(b) - at(a)))', ''],
  ['時間相同不比 run 編號', '(Number(b?.round?.runId) || Infinity) - (Number(a?.round?.runId) || Infinity) || 0', '0'],
  ['欄位讀不到當成無關', "value !== undefined && value !== null && value !== '' && value !== mine", 'value !== mine'],
  ['較新一輪讀不到也往更早找', "{ why = '較新的一輪讀不到,不知道它是不是紅的'; break }", 'continue'],
  ['別的 PR 的紅也擋', "!(other(round.event, 'pull_request') || other(round.pr, now.pr) || other(round.workflow, now.workflow)))", 'true)'],
  ['選法點名要跑的也沿用', 'if (!Object.hasOwn(selection.skip, job))', 'if (false)'],
  ['授權聲明也當說明', '(?!(?:.*\\/)?THIRD_PARTY_NOTICES\\.md$)', ''],
  ['整個 governance/ 都當帳', '^governance\\/(?:backlog|merge-points|planning|generated)\\/', '^governance\\/'],
  ['沒有 run 編號也用', "if (!round.runId) return '那一輪沒有 run 編號'", ''],
  ['取消別支流程的輪', ' && r.workflow === now.workflow && !Object', ' && !Object'],
  ['沿用時照樣取消它', '!Object.values(reuse).some((x) => x.runId === r.runId)', 'true'],
  ['整輪時不取消', 'cancel: mayCancel ? cancelOf({}) : []', 'cancel: []'],
  ['不是 PR 也取消別人', "一律全套`, false)", "一律全套`)"],
  ['取消別的 PR 的輪', ' && r.pr === now.pr && r.workflow', ' && r.workflow'],
  ['清單讀不到也放行', "return { ok: false, status: 'red', problems: ['讀不到沿用清單'] }", "return { ok: true, status: 'green', problems: [] }"],
  ['還在跑也放行', "running ? { ok: false, status: 'running', problems }", "running ? { ok: true, status: 'green', problems }"],
  ['讀回不重驗那一輪', 'const why = roundProblem({ now, round, nowMs }) ?? (round.head !== from.head', 'const why = (round?.head !== from.head'],
  ['讀回不對 head', "(round.head !== from.head ? 'head 對不上' : null)", 'null'],
  ['讀回不管格名', "if (!names?.[job]?.length) { problems.push(`${job}:不知道它在 GitHub 上叫什麼`); continue }", 'if (!names?.[job]?.length) continue'],
  ['只比兩顆提交', "gitRun('merge-tree', '--write-tree', base, head).trim()", "gitRun('rev-parse', `${head}^{tree}`).trim()"],
  ['改名只列新路徑', "'--no-renames', before", "'-M', before"],
]
const dir = join(mkdtempSync(join(tmpdir(), 'ci-round-reuse-')), 'scripts/lib')
mkdirSync(dir, { recursive: true })
for (const f of ['ci-full-suite.mjs', 'git-nul-paths.mjs']) symlinkSync(join(ROOT, 'scripts/lib', f), join(dir, f))
for (const [index, [label, from, to]] of broken.entries()) {
  assert.equal(source.split(from).length, 2, `「${label}」要改的那段要剛好出現一次`)
  const path = join(dir, `m${index}.mjs`)
  writeFileSync(path, source.replace(from, () => to))
  const red = allFailures(await import(pathToFileURL(path)))
  assert.ok(red.length, `弄壞「${label}」卻沒有任何一列變紅`)
  console.log(`✓ 弄壞「${label}」→ ${red.length} 列紅,例:${red[0].slice(0, 70)}`)
}
console.log(`✓ ${broken.length} 條各弄壞一次都會紅`)
