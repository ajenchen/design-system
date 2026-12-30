// scripts/lib/ci-round-reuse.mjs 的判定表(BL-1506)。選法用真的 ci.yml 與 selectForGroups,不用假的選法;更早那一輪的逐格結果是照 ci.yml 展開的名字造的;合併結果用真的 git 小庫量。
// @gate-contract
//   保證: 只差帳 / 說明才沿用;草稿的綠、換鎖檔、改安裝程式、改 CI 設定、改檢查程式、main 前進、合併不起來、別的 PR / 事件 / 流程、被取消 / 過期 / 欄位讀不到 → 不沿用那一輪;
//         有格紅、缺、同名兩次、重跑才綠 → 那個 job 照跑;連推多顆直接跟真的跑過的那一輪比;靠它的輪不取消;放行前照同一套條件讀回;已知的每一種寫錯都有一列擋著,每個輸入欄位都有一列換過,每一種理由都有一列走到
//   紅: 任一格不符 → 斷言失敗、exit 1
//   綠: 全部符合 → exit 0
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import yaml from 'yaml'
import { expectedCiJobNames, FULL_SUITE_CHECK_NAME, FULL_SUITE_SELECTIVE_NAME } from '../../lib/ci-full-suite.mjs'
import { mergedChanges, planRound, reuseEvidenceVerdict, selectionForRound } from '../../lib/ci-round-reuse.mjs'
import { scopeSelf, selectableJobs, selectForGroups } from '../../gates/static/ci-steps-for-changes.mjs'
import { unsaidReasons } from '../../lib/unsaid-reasons.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const doc = yaml.parse(readFileSync(join(ROOT, '.github/workflows/ci.yml'), 'utf8'))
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
// 只差範本快照:清單從 before 變成 after(真的 selectionForRound;快照本身跟來源一致)
const manifestOf = (files, more = {}) => JSON.stringify({ schemaVersion: 1, designSystemVersion: '1.0.0', files: Object.entries(files).map(([path, sha256]) => ({ path, sha256, mode: '644' })), ...more })
const TEMPLATE = { 'docs/a.md': '1', 'src/App.tsx': '2' }
const blob = (sha256) => `packages/design-system/product-template/blobs/${sha256}.blob`
const snapshotCandidate = (after, before = manifestOf(TEMPLATE), files = SNAPSHOT) => {
  const compared = { base: H('0'), from: H('a'), to: H('b'), before: H('e'), after: H('f'), files }
  const readFile = (ref, path) => (path === SNAPSHOT[0] ? { [H('e')]: before, [H('f')]: after }[ref] ?? null : null)
  return candidate({ compared, selection: selectionForRound({ selector: { selectForGroups, scopeSelf }, doc, yaml, compared, readFile, snapshotRegenerated: () => ({ ok: true }) }) })
}
const RUNNING = { status: 'in_progress', conclusion: null }
// 中間那一輪自己也是沿用:瀏覽器 job 一格都沒跑(GitHub 不列,或列成 skipped)
const reusedRound = (over = {}) => ({ round: { runId: 8, head: H('c'), createdAt: '2026-12-30T01:30:00Z', planned: [], jobs: [job(FULL_SUITE_CHECK_NAME)], ...over } })

// 每一列:[說明, { now?, list }, 預期 { mode, why?, run?, runCount?, cancel?, pending?, from? }]
const FULL = (why, more = {}) => ({ mode: 'full', why, ...more })
const NOT_RECORDS = /不只改帳或說明/
const table = [
  ['只改待辦、更早一輪全綠 → 全部沿用', { list: [candidate()] }, { mode: 'reuse', runCount: 0, cancel: [] }],
  ['只改規則說明(.md)→ 全部沿用', { list: [candidate({ files: ['packages/design-system/ds-canonical/rules/work-process.md'] })] }, { mode: 'reuse', runCount: 0 }],
  ['改範本說明、快照只是照來源重生 → 沿用', { list: [snapshotCandidate(manifestOf({ ...TEMPLATE, 'docs/a.md': '3' }), undefined, [...SNAPSHOT, blob('1'), blob('3')])] }, { mode: 'reuse' }],
  ['前一輪快照過期、這一推只補重生、內容含非 .md → 整輪', { list: [snapshotCandidate(manifestOf({ 'docs/a.md': '1', 'src/App.tsx': '3' }), undefined, SNAPSHOT.slice(0, 1))] }, FULL(NOT_RECORDS)],
  ['前一輪一份程式的內容檔被改壞、清單沒變,這一推重生還原 → 整輪', { list: [snapshotCandidate(manifestOf(TEMPLATE), undefined, [blob('2')])] }, FULL(NOT_RECORDS)],
  ['還原改壞的程式內容檔、同時改一份說明 → 整輪', { list: [snapshotCandidate(manifestOf({ ...TEMPLATE, 'docs/a.md': '3' }), undefined, [...SNAPSHOT, blob('1'), blob('2'), blob('3')])] }, FULL(NOT_RECORDS)],
  ['重生後多一個非 .md 的檔 → 整輪', { list: [snapshotCandidate(manifestOf({ ...TEMPLATE, 'src/B.tsx': '1' }))] }, FULL(NOT_RECORDS)],
  ['重生後少一個非 .md 的檔 → 整輪', { list: [snapshotCandidate(manifestOf({ 'docs/a.md': '1' }))] }, FULL(NOT_RECORDS)],
  ['重生後版號也變 → 整輪', { list: [snapshotCandidate(manifestOf(TEMPLATE, { designSystemVersion: '1.0.1' }))] }, FULL(NOT_RECORDS)],
  ['快照的舊清單讀不到 → 整輪', { list: [snapshotCandidate(manifestOf(TEMPLATE), null)] }, FULL(NOT_RECORDS)],
  ['改待辦、治理那兩份跟著重算 → 沿用', { list: [candidate({ files: [...LEDGER, 'governance/control-plane.lock.json', 'governance/generated/PROVENANCE.md', 'governance/generated/control-plane.json'] })] }, { mode: 'reuse', runCount: 0 }],
  ...['backlog/x.mjs', 'merge-points/x.ts', 'planning/x.sh'].map((file) => [`帳的資料夾裡放程式(${file})→ 整輪`, { list: [candidate({ files: [`governance/${file}`] })] }, FULL(NOT_RECORDS)]),
  ['改治理產生的 adapter → 整輪', { list: [candidate({ files: ['governance/generated/adapters/claude-hook.mjs'] })] }, FULL(NOT_RECORDS)],
  ['改治理產生的 providers/*.json → 整輪', { list: [candidate({ files: ['governance/generated/providers/claude.json'] })] }, FULL(NOT_RECORDS)],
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
  ['改 .github 裡的說明 → 整輪(那個資料夾是流程設定,不當帳)', { list: [candidate({ files: ['.github/pull_request_template.md'] })] }, FULL(NOT_RECORDS)],
  ['只改發版工具 → 整輪(不是帳也不是說明)', { list: [candidate({ files: ['scripts/tools/release-orchestrator.mjs'] })] }, FULL(NOT_RECORDS)],
  ['只改一支瀏覽器檢查 → 整輪', { list: [candidate({ files: ['scripts/gates/browser/context-menu-invariant.mjs'] })] }, FULL(NOT_RECORDS)],
  ['刪掉一支共用程式 → 整輪', { list: [candidate({ files: ['scripts/lib/a-program-that-is-gone.mjs'] })] }, FULL(/./)],
  // 比什麼
  ['併進 main 合併不起來 → 整輪', { list: [candidate({ compared: null })] }, FULL(/合併結果/)],
  ['合併結果比的是別顆 → 整輪', { list: [candidate({ compared: { base: H('0'), from: H('a'), to: H('d'), files: LEDGER } })] }, FULL(/合併結果/)],
  ['選法看的檔跟合併結果不是同一份 → 整輪', { list: [candidate({ compared: { base: H('0'), from: H('a'), to: H('b'), files: [...LEDGER, 'scripts/lib/x.mjs'] } })] }, FULL(/不是同一份/)],
  ['選法讀不到 → 整輪', { list: [candidate({ selection: null })] }, FULL(/讀不到選法/)],
  ['選法沒說哪些可以略過、也沒寫理由 → 整輪', { list: [candidate({ selection: { files: LEDGER, fullReasons: [], skip: {}, reasons: {} } })] }, FULL(/選法沒說可以略過/)],
  // 更早那一輪是不是合格的證據
  ['main 前進過 → 整輪', { now: { base: H('1') }, list: [candidate()] }, FULL(/main 前進/)],
  ['提交不是 40 碼 → 整輪', { now: { base: '0' }, list: [candidate({ round: { base: '0' } })] }, FULL(/40 碼/)],
  ['這一輪自己的 head 讀不到 → 整輪', { now: { head: null }, list: [candidate()] }, FULL(/40 碼/)],
  ['兩輪的流程都讀不到 → 整輪(不當成同一支)', { now: { workflow: undefined }, list: [candidate({ round: { workflow: undefined } })] }, FULL(/別支流程/)],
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
const failures = (planRound, said) => {
  const bad = []
  for (const [label, input, want] of table) {
    try {
      const p = planRound({ now: now(input.now), candidates: input.list, names, nowMs: NOW })
      said.push(`${p.why ?? ''}`, ...Object.values(p.run))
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
const evidenceFailures = (verdictOf, said) => evidenceRows.filter(([, input, want]) => {
  try { const v = verdictOf({ now: now(input.now), reuse: input.reuse, names, rounds: input.rounds, nowMs: NOW }); said.push(...v.problems); return v.status !== want || v.ok !== (want === 'green') } catch { return true }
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
const mergeRows = [
  ['兩顆只差說明檔、合併後程式不同 → 看得到程式', newer, ['app.mjs', 'note.md']],
  ['一般只改說明 → 只有說明檔(落後 main 不算差異)', plain, ['note.md']],
  ['改名 → 新舊兩個路徑都列', removed, ['renamed.mjs', 'shared.mjs']],
  ['跟 main 衝突 → 讀不到', clash, null],
  ['那顆不在 → 讀不到', H('9'), null],
]
const mergeFailures = (mergedChanges) => mergeRows.filter(([, to, want]) => JSON.stringify(mergedChanges({ base: main, from: older, to, gitRun: git })?.files ?? null) !== JSON.stringify(want)).map(([l]) => l)
assert.deepEqual(git('diff', '--name-only', older, newer).trim().split('\n'), ['note.md'], '對照組:只比兩顆提交,看不到程式變了')

// 每一列擋的寫錯:[寫錯的樣子, 它會讓哪一列的答案變掉]。這份對照來自 BL-1506 那次把每一種寫錯真的改進程式量到的結果(不在這裡重跑:測試不載入改過的程式)。
// 改判定時:多一條規則 = 多一列判定表 + 這裡多一筆;刪列之前,先替它擋的那幾種寫錯找到別的列。
const GUARDS = [
  ['不看草稿', '草稿那一輪(全綠)→ 整輪'],
  ['不看讀回的名字', '記成不是草稿、名字卻是草稿那一種 → 整輪(信讀回的)'],
  ['不看 main', 'main 前進過 → 整輪'],
  ['不看 40 碼', '提交不是 40 碼 → 整輪'],
  ['不看那一輪的事件', '那一輪是推送到 main 的 → 整輪'],
  ['不看哪個 PR', '那一輪是別的 PR → 整輪、不取消它'],
  ['PR 讀不到也算同一個', '這一輪的 PR 編號讀不到 → 整輪'],
  ['不看哪支流程', '那一輪是別支流程 → 整輪'],
  ['不看狀態讀不讀得懂', '那一輪的狀態讀不懂 → 整輪'],
  ['不看被取消', '那一輪被取消 → 整輪'],
  ['不看多久以前', '超過 24 小時 → 整輪'],
  ['未來的時間也算', '時間在未來 → 整輪'],
  ['不看種類讀不到', '跑完、沒有 Full suite 那一格 → 種類讀不到,整輪'],
  ['這一輪不是 PR 也走', '這一輪不是 PR → 整輪、不取消別人'],
  ['這一輪是草稿也走', '這一輪是草稿 → 不走這裡'],
  ['不看選法說全套', '換鎖檔 → 整輪、取消還在跑的'],
  ['不看合併結果', '併進 main 合併不起來 → 整輪'],
  ['不核對兩份檔案清單', '選法看的檔跟合併結果不是同一份 → 整輪'],
  ['不限帳與說明', '快照不是單純重生 → 整輪'],
  ['元件規格也當說明', '改元件規格說明(會進建置)→ 整輪'],
  ['重生的快照不認', '改範本說明、快照只是照來源重生 → 沿用'],
  ['重生的快照不看內容', '前一輪快照過期、這一推只補重生、內容含非 .md → 整輪'],
  ['快照只比清單、不看內容檔', '前一輪一份程式的內容檔被改壞、清單沒變,這一推重生還原 → 整輪'],
  ['清單有說明變,內容檔就全放行', '還原改壞的程式內容檔、同時改一份說明 → 整輪'],
  ['帳的資料夾放什麼都當帳', '帳的資料夾裡放程式(backlog/x.mjs)→ 整輪'],
  ['快照只看兩邊都有的檔', '重生後多一個非 .md 的檔 → 整輪'],
  ['快照不看少掉的檔', '重生後少一個非 .md 的檔 → 整輪'],
  ['快照不看其他欄位', '重生後版號也變 → 整輪'],
  ['快照清單讀不到當沒變', '快照的舊清單讀不到 → 整輪'],
  ['治理產生的程式也當帳', '改治理產生的 adapter → 整輪'],
  ['治理產生的設定也當帳', '改治理產生的 providers/*.json → 整輪'],
  ['治理重算的兩份不當帳', '改待辦、治理那兩份跟著重算 → 沿用'],
  ['不看重跑', '有一格重跑過才綠 → 那個 job 照跑'],
  ['讀不到第幾次當第一次', '有一格讀不到第幾次 → 那個 job 照跑'],
  ['紅的也當綠', '有一格紅 → 那個 job 照跑,其餘沿用'],
  ['沒結束也當綠', '跑完卻有一格沒結束 → 那個 job 照跑'],
  ['同名只看其中一筆', '同名的格出現兩次(一紅一綠)→ 那個 job 照跑'],
  ['跑完了缺格也當會綠', '跑完卻有一格沒結束 → 那個 job 照跑'],
  ['不知道它要跑什麼也等它', '還在跑、不知道它要跑什麼 → 整輪'],
  ['略過當成壞掉,不往更早找', '中間那一輪把沒跑的格列成 skipped → 一樣往更早找'],
  ['紅了還往更早找綠的', '新的那一輪紅、更早那一輪綠 → 不拿更早的綠蓋過它'],
  ['不能當證據的輪紅了就不管', '較新一輪那一格紅、整輪被取消 → 那個 job 照跑,不拿更早的綠蓋過'],
  ['不自己排順序', '較新一輪紅、清單順序給反 → 一樣照跑'],
  ['時間相同不比 run 編號', '兩輪建立時間相同、舊的排前面 → 用 run 編號分新舊'],
  ['欄位讀不到當成無關', '較新一輪那一格紅、pr 讀不到 → 照跑'],
  ['較新一輪讀不到也往更早找', '較新一輪逐格讀不到 → 整輪'],
  ['別的 PR 的紅也擋', '別的 PR 那一格紅 → 不相干,照樣沿用'],
  ['選法點名要跑的也沿用', '說明檔有一組瀏覽器檢查會讀 → 那一組照跑,其餘沿用'],
  ['授權聲明也當說明', '授權聲明(會併進建置)→ 整輪'],
  ['整個 governance/ 都當帳', 'governance/ 裡不是帳的檔 → 整輪'],
  ['沒有 run 編號也用', '那一輪沒有 run 編號 → 整輪'],
  ['取消別支流程的輪', '別支流程還在跑 → 不取消它'],
  ['沿用時照樣取消它', '還在跑、它自己要跑這些 job → 沿用、不取消它、等它的結果'],
  ['整輪時不取消', '草稿那一輪還在跑 → 整輪、取消它'],
  ['不是 PR 也取消別人', '這一輪不是 PR → 整輪、不取消別人'],
  ['取消別的 PR 的輪', '那一輪是別的 PR → 整輪、不取消它'],
  ['清單讀不到也放行', '沿用清單讀不到 → 不放行'],
  ['還在跑也放行', '還在跑 → 等,不放行'],
  ['讀回不重驗那一輪', '整輪被取消 → 不放行'],
  ['讀回不對 head', 'head 對不上 → 不放行'],
  ['讀回不管格名', '不知道格名 → 不放行'],
  ['只比兩顆提交', '兩顆只差說明檔、合併後程式不同 → 看得到程式'],
  ['改名只列新路徑', '改名 → 新舊兩個路徑都列'],
]
const labels = [...table, ...evidenceRows, ...mergeRows].map(([label]) => label)
assert.equal(new Set(labels).size, labels.length, '判定表有兩列同名,對照分不出是哪一列')
for (const [mistake, label] of GUARDS) assert.equal(labels.filter((l) => l === label).length, 1, `「${mistake}」要靠「${label}」擋,判定表卻沒有這一列`)

const said = []
assert.deepEqual([...failures(planRound, said), ...evidenceFailures(reuseEvidenceVerdict, said), ...mergeFailures(mergedChanges)], [])
console.log(`✓ 判定表 ${table.length} 列、放行讀回 ${evidenceRows.length} 列、合併結果 ${mergeRows.length} 列都符合;${GUARDS.length} 種寫錯各有一列擋著`)

// 每一個輸入欄位都有一列把它換掉;每一種寫得出來的理由都有一列走到(新加一條判定、沒有補列 → 紅)
const rounds = [...table.flatMap(([, input]) => (input.list ?? []).map((c) => c.round)), ...evidenceRows.flatMap(([, input]) => Object.values(input.rounds))].filter(Boolean)
const changed = (standard, seen) => Object.keys(standard).filter((k) => !seen.some((r) => JSON.stringify(r[k]) !== JSON.stringify(standard[k])))
assert.deepEqual(changed(prior(), rounds), [], '更早那一輪的這幾個欄位沒有任何一列換過')
assert.deepEqual(changed(now(), [...table, ...evidenceRows].map(([, input]) => now(input.now))), [], '這一輪的這幾個欄位沒有任何一列換過')
// 「合併結果不是一棵樹」只在 mergedChanges 裡丟出、當場接住變成讀不到(合併結果那幾列),不會變成理由
assert.deepEqual(unsaidReasons(join(ROOT, 'scripts/lib/ci-round-reuse.mjs'), said, ['合併結果不是一棵樹']), [], '程式寫得出這幾句理由,判定表卻沒有一列走到')
console.log('✓ 每個輸入欄位都有一列換過、每一種理由都有一列走到')
