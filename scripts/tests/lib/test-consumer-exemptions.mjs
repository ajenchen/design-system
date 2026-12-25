#!/usr/bin/env node
// BL-711:出貨檢查在產品端的帳(scripts/lib/consumer-exemptions.mjs)—— 收據形狀、標記 → 檢查、擋 / 豁免 / 漏 / 耗時,逐項兩面對照。
// 不連網、不讀產品 repo:收據是本檔造的 governance:check --json 形狀,標記主人讀暫存資料夾裡的假 fork(另一題讀 repo 真的 fork,確認 13 支出貨 hook 對得到)。
// 主軸是「沒量到 ≠ 0」:沒收據、重播被跳過、舊版收據沒有 blockedByCheck / timing、分流紀錄沒有 escapedDrift 欄,每一格都要印理由不印 0;
// 對照組 = 同一份資料補上那一欄,同一格就變成數字。
// @implements packages/design-system/ds-canonical/skills/consumer-feedback-triage/SKILL.md#Step 8 — 紀錄 「沒有這一欄 = 沒判,release:status 印」
// @implements packages/design-system/ds-canonical/skills/consumer-feedback-triage/SKILL.md#Step 8 — 紀錄 「算每道出貨檢查在產品端擋了幾次、被豁免幾處(誤擋候選)、漏了幾次、governance:check 耗時」

import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import {
  FORK_DIR,
  RECEIPTS_DIR,
  UNDEFINED_UTILITY_CHECK,
  MARKER_REGISTRY_CHECKS,
  RECEIPT_KIND,
  defenseLedger,
  escapedByCheck,
  formatConsumerLedgerLines,
  formatLedger,
  markerOwners,
  packReceipt,
  parseCandidateRecord,
  readConsumerLedger,
  readConsumerReturns,
  receiptProblems,
  shippedCheckTimeout,
  templateJobTimeoutMinutes,
  triageProblems,
} from '../../lib/consumer-exemptions.mjs'
import { CATCH_PENDING, CONSUMER_GOVERNANCE_CHECK, ESCAPE_PENDING, defenseCatches, defenseEscapes } from '../../lib/consumer-uiux-coverage.mjs'
import { RESULT_MARKER } from '../../lib/registry-install-runner.mjs'
import { MODE_IDS, ROUNDS } from '../../lib/registry-install-verification.mjs'

const report = ({ skipped = false, blocked = { 'PostToolUse:check_layout_space_magic_numbers.sh': { cells: 2, lines: 5 } }, timing = true } = {}) => ({
  schemaVersion: 1,
  ok: false,
  role: 'consumer',
  hooksRequired: false,
  diagnostics: [],
  evidence: {
    release: { designSystem: '0.1.0-beta.168', storybookConfig: '0.1.0-beta.168' },
    staticReplay: { skippedForPreexistingBlocker: skipped, hookExecutions: skipped ? 0 : 40, hooks: ['PostToolUse:check_layout_space_magic_numbers.sh', 'PreToolUse:check_story_invariants.sh', 'PostToolUse:check_story_invariants.sh'] },
    // blocked: null = 收據的 DS 版還沒有這一欄(預設參數吃掉 undefined,所以用 null 表示)
    contentDebt: blocked === null ? { recordedFindings: 0 } : { recordedFindings: 0, blockedByCheck: blocked },
    exemptions: { total: 6, files: 3, byMarker: { 'layout-space-magic-ok': 3, 'story-baseline-allow': 2, 'product-own-ok': 1 }, entries: [] },
  },
  ...(timing ? { timing: { schemaVersion: 1, totalMs: 300_000, replay: { wallMs: 250_000, concurrency: 7, hooks: [{ hook: 'PostToolUse:check_layout_space_magic_numbers.sh', executions: 30, totalMs: 9_000, maxMs: 500 }, { hook: 'PreToolUse:check_story_invariants.sh', executions: 5, totalMs: 1_000, maxMs: 300 }, { hook: 'PostToolUse:check_story_invariants.sh', executions: 5, totalMs: 500, maxMs: 120 }] } } } : {}),
})
const envelope = (overrides = {}, reportOptions = {}) => ({
  schemaVersion: 1,
  kind: RECEIPT_KIND,
  product: 'workspace',
  dsVersion: '0.1.0-beta.168',
  receivedVia: '升級 PR 附檔',
  receivedAt: '2026-12-19',
  report: report(reportOptions),
  ...overrides,
})

/** 同一份收據換一個 DS 版(外層與 report 一起換,才是真的那一版)。 */
const atVersion = (version, overrides = {}) => {
  const value = envelope({ dsVersion: version, ...overrides })
  value.report.evidence.release.designSystem = version
  return value
}

function fakeFork() {
  const root = mkdtempSync(join(tmpdir(), 'consumer-exemptions-'))
  const hooks = join(root, 'hooks')
  mkdirSync(join(root, 'consumer', 'lib'), { recursive: true })
  mkdirSync(hooks, { recursive: true })
  writeFileSync(join(hooks, 'check_layout_space_magic_numbers.sh'), "ESCAPE_MARKER='@layout-space-magic-ok:'\n")
  writeFileSync(join(hooks, 'check_story_invariants.sh'), "grep -qE '@story-baseline-allow:'\n")
  writeFileSync(join(hooks, 'check_consumer_app_invariants.sh'), "grep -qE '@story-baseline-allow:|@consumer-catalog-allow:'\n")
  // 登記處列出每一個標記,但它只查理由、不被豁免 —— 不算主人
  writeFileSync(join(hooks, MARKER_REGISTRY_CHECKS[0]), "#   - @layout-space-magic-ok:(x escape)\n#   - @story-baseline-allow:\n")
  writeFileSync(join(root, 'consumer', 'lib', 'product-workspaces.mjs'), "export const WORKSPACE_BOUNDARY_ESCAPE = '@workspace-boundary-allow:'\n")
  return root
}

test('標記主人照出貨原文機械對:登記處不算主人、一個標記幾支認就各記一次、checker lib 也算', () => {
  const owners = markerOwners(fakeFork())
  assert.deepEqual(owners.get('layout-space-magic-ok'), ['check_layout_space_magic_numbers.sh'])
  assert.deepEqual(owners.get('story-baseline-allow'), ['check_consumer_app_invariants.sh', 'check_story_invariants.sh'])
  assert.deepEqual(owners.get('workspace-boundary-allow'), ['product-workspaces.mjs'])
  assert.equal(owners.get('product-own-ok'), undefined)
})

test('repo 真的 fork:產品最常用的豁免標記都對得到出貨檢查(對照組 = 登記處被排除)', () => {
  const owners = markerOwners(FORK_DIR)
  assert.deepEqual(owners.get('layout-space-magic-ok'), ['check_layout_space_magic_numbers.sh'])
  assert.deepEqual(owners.get('token-registry-ok'), ['check_opacity_token_usage.sh'])
  assert.ok(owners.get('story-baseline-allow').includes('check_story_invariants.sh'))
  for (const list of owners.values()) assert.ok(!list.includes(MARKER_REGISTRY_CHECKS[0]))
})

test('沒收據 = not-received,印「沒收到」不印 0;對照組:一份收據就有數字', () => {
  const owners = markerOwners(fakeFork())
  const none = defenseLedger({ receipts: [], triage: [], owners })
  assert.equal(none.status, 'not-received')
  const noneLines = formatLedger(none, shippedCheckTimeout([], 25)).join('\n')
  assert.match(noneLines, /沒收到產品回傳的 governance:check 收據/)
  assert.match(noneLines, /耗時:沒收到/)
  assert.doesNotMatch(noneLines, /擋 0|豁免 0|漏 0/)

  const got = defenseLedger({ receipts: [envelope()], triage: [], owners })
  assert.equal(got.status, 'received')
  assert.deepEqual(got.checks['check_layout_space_magic_numbers.sh'].blocked, { cells: 2, lines: 5 })
  assert.equal(got.checks['check_layout_space_magic_numbers.sh'].exempted, 3)
  assert.equal(got.checks['check_story_invariants.sh'].exempted, 2)
  assert.equal(got.checks['check_consumer_app_invariants.sh'].exempted, 2)
  assert.deepEqual(got.receipts[0].unmappedExemptions, { 'product-own-ok': 1 })
  // 收據裡有重播、卻沒擋到的檢查 = 真的 0(看得到、沒發生),不是沒量到
  assert.deepEqual(got.checks['check_story_invariants.sh'].blocked, { cells: 0, lines: 0 })
})

test('重播被既存 BLOCKER 跳過 / 舊版收據沒有 blockedByCheck → 擋了幾次沒量到(不是 0);對照組 = 有重播有欄位', () => {
  const owners = markerOwners(fakeFork())
  for (const [label, options] of [['skipped', { skipped: true }], ['old-version', { blocked: null }]]) {
    const ledger = defenseLedger({ receipts: [envelope({}, options)], triage: [], owners })
    assert.equal(ledger.checks['check_layout_space_magic_numbers.sh'].blocked, null, label)
    assert.ok(ledger.receipts[0].blockedWhy, label)
    assert.match(formatLedger(ledger, null).join('\n'), /擋了幾次沒量到/, label)
    // 豁免是另一份清單(產品原始碼現掃),重播跳過也照樣有
    assert.equal(ledger.checks['check_layout_space_magic_numbers.sh'].exempted, 3, label)
  }
  const control = defenseLedger({ receipts: [envelope()], triage: [], owners })
  for (const name of ['check_layout_space_magic_numbers.sh', 'check_story_invariants.sh']) assert.ok(control.checks[name].blocked, name)
  // 沒列在重播清單、只有豁免的那一支:照樣沒量到(不印擋 0)
  assert.equal(control.checks['check_consumer_app_invariants.sh'].blocked, null)
})

test('分流紀錄:沒有 escapedDrift 欄 = 漏了幾次沒量到;有欄位(含 null = 判過沒漏)才算數', () => {
  const owners = markerOwners(fakeFork())
  const oldFormat = [{ items: [{ id: 'E1', class: 'bug' }] }]
  const judged = [{ items: [
    { id: 'E1', escapedDrift: { drift: 'apps/a.tsx:3 手刻欄位標籤', shouldHaveBlocked: 'check_field_family_invariants.sh', why: '標籤與控制項距離沒有規則' } },
    { id: 'E2', escapedDrift: { drift: 'apps/b.tsx:9 選取色當底', shouldHaveBlocked: 'none', why: '要看情境' } },
    { id: 'E3', escapedDrift: null },
  ] }]
  assert.deepEqual(escapedByCheck(oldFormat), { judged: 0, byCheck: {} })
  assert.deepEqual(escapedByCheck(judged), { judged: 3, byCheck: { 'check_field_family_invariants.sh': 1, none: 1 } })
  const unmeasured = formatLedger(defenseLedger({ receipts: [envelope()], triage: oldFormat, owners }), null).join('\n')
  assert.match(unmeasured, /漏了幾次沒量到/)
  const measured = defenseLedger({ receipts: [envelope()], triage: judged, owners })
  assert.equal(measured.checks['check_field_family_invariants.sh'].escaped, 1)
  assert.equal(measured.checks.none.escaped, 1)
  assert.match(formatLedger(measured, null).join('\n'), /check_layout_space_magic_numbers\.sh:擋 2 格 5 行;豁免 3 處;漏 0 次/)
  assert.deepEqual(triageProblems(judged), [])
  assert.equal(triageProblems([{ id: 'X', escapedDrift: { drift: 'a' } }]).length, 2)
})

test('耗時對範本 job 上限:超過 80% 照實標;沒 timing 的舊收據 = 沒量到;上限讀 audit.yml 原文', () => {
  const owners = markerOwners(fakeFork())
  const ledger = defenseLedger({ receipts: [envelope()], triage: [], owners })
  assert.deepEqual(shippedCheckTimeout(ledger.receipts, 25), { status: 'within', product: 'workspace', dsVersion: '0.1.0-beta.168', totalMs: 300_000, limitMinutes: 25, share: 0.2 })
  assert.equal(shippedCheckTimeout(ledger.receipts, 6).status, 'over-80-percent')
  const old = defenseLedger({ receipts: [envelope({}, { timing: false })], triage: [], owners })
  assert.equal(shippedCheckTimeout(old.receipts, 25).status, 'unmeasured')
  assert.equal(shippedCheckTimeout(ledger.receipts, null).status, 'unmeasured')
  assert.equal(templateJobTimeoutMinutes('jobs:\n  audit:\n    timeout-minutes: 25\n    steps:\n      - run: npm run verify:consumer\n'), 25)
  assert.equal(templateJobTimeoutMinutes('jobs:\n  audit:\n    steps:\n      - run: npm run verify:consumer\n'), null)
})

test('收據形狀:缺來源 / 不是 governance:check 原文 → 指名;資料夾讀法把壞檔列成問題、不當成收到', () => {
  assert.deepEqual(receiptProblems(envelope()), [])
  assert.ok(receiptProblems(envelope({ product: '' })).some((p) => p.includes('product')))
  assert.ok(receiptProblems(envelope({ report: { foo: 1 } })).some((p) => p.includes('governance:check --json')))
  assert.ok(receiptProblems({ ...envelope(), kind: 'other' }).some((p) => p.includes('kind')))
  const root = mkdtempSync(join(tmpdir(), 'consumer-receipts-'))
  const dir = join(root, 'governance', 'consumer-receipts', 'workspace')
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, '0.1.0-beta.168.json'), JSON.stringify(envelope()))
  writeFileSync(join(dir, '0.1.0-beta.167.json'), JSON.stringify(atVersion('0.1.0-beta.167', { receivedAt: 'yesterday' })))
  writeFileSync(join(dir, 'triage-2026-12-19.json'), JSON.stringify([{ id: 'E1', escapedDrift: null }]))
  const read = readConsumerReturns({ root })
  assert.equal(read.receipts.length, 1)
  assert.equal(read.triage.length, 1)
  assert.equal(read.problems.length, 1)
  assert.match(read.problems[0], /0\.1\.0-beta\.167\.json:receivedAt/)
})

test('收件只留數字(兩面):--pack 之後產品的路徑、原始碼、理由、登記人都不在,帳的數字一樣;沒拿掉原文的整份不收', () => {
  const secret = '北區名單.tsx'
  const original = { ...report(), extra: secret, diagnostics: [{ ruleId: 'GOV-CONTENT-001', severity: 'BLOCKER', message: secret, evidence: secret }] }
  original.evidence.exemptions.entries = [{ file: secret, line: 3, marker: 'layout-space-magic-ok', reason: secret }]
  original.evidence.contentDebt.registrations = [{ by: secret, reason: secret }]
  original.evidence.git = { head: secret }
  const meta = { product: 'acme-notes', receivedVia: '升級回報', receivedAt: '2026-12-22', candidateCommit: 'a'.repeat(40) }
  const packed = packReceipt(JSON.stringify(original), meta)
  assert.deepEqual(receiptProblems(packed), [])
  assert.ok(!JSON.stringify(packed).includes(secret))
  assert.deepEqual(packed.report.diagnostics, [{ ruleId: 'GOV-CONTENT-001', severity: 'BLOCKER' }])
  // 產品把報告包在 output 底下也認
  assert.deepEqual(packReceipt(JSON.stringify({ exitCode: 1, output: original }), meta).report, packed.report)
  const owners = markerOwners(fakeFork())
  const [a, b] = [packed, envelope({ product: 'acme-notes' })].map((receipt) => defenseLedger({ receipts: [receipt], owners }))
  assert.deepEqual(a.checks, b.checks)
  assert.match(formatLedger(a).join('\n'), /候選 aaaaaaaaa\(不是正式版\)/)
  assert.doesNotMatch(formatLedger(b).join('\n'), /候選/)
  const problems = receiptProblems({ ...packed, report: original }).join('\n')
  for (const field of ['exemptions.entries', 'contentDebt.registrations', 'report.diagnostics']) assert.ok(problems.includes(field), field)
  assert.ok(receiptProblems({ ...packed, candidateCommit: 'abc' }).some((p) => p.includes('candidateCommit')))
})

// 收據 → 覆蓋表「抓到真問題 / 漏擋」兩欄(BL-711;scripts/lib/consumer-uiux-coverage.mjs)。假產品 acme-notes,只寫在暫存資料夾。
const acmeRepo = (files) => {
  const root = mkdtempSync(join(tmpdir(), 'consumer-coverage-'))
  const dir = join(root, RECEIPTS_DIR, 'acme-notes')
  mkdirSync(dir, { recursive: true })
  for (const [name, value] of Object.entries(files)) writeFileSync(join(dir, name), typeof value === 'string' ? value : JSON.stringify(value))
  const read = readConsumerReturns({ root })
  return { problems: read.problems, ledger: defenseLedger({ receipts: read.receipts, triage: read.triage, owners: markerOwners(fakeFork()) }) }
}
const magicHook = { kind: 'hook', ref: 'check_layout_space_magic_numbers.sh#C.1' }

test('覆蓋表接收據:好收據的擋 / 豁免 / 漏擋數字對;沒收到印「沒收到」;收據沒有的那一道印量不到', () => {
  const good = envelope({ product: 'acme-notes' })
  good.report.evidence.undefinedUtilities = { files: 4, findings: 0, alreadyRecorded: 0, themes: [], unavailable: [] }
  const read = acmeRepo({
    '0.1.0-beta.168.json': good,
    'triage-2026-12-22.json': [{ id: 'A1', escapedDrift: { drift: 'apps/notes/a.tsx:3 手寫間距', shouldHaveBlocked: 'check_layout_space_magic_numbers.sh', why: '變數組的 class' } }, { id: 'A2', escapedDrift: null }],
  })
  assert.deepEqual(read.problems, [])
  assert.equal(defenseCatches(magicHook, read), '擋 2 格 5 行(1 份收據);豁免 3 處(誤擋候選)')
  assert.equal(defenseEscapes(magicHook, read), '漏 1 次')
  assert.equal(defenseCatches({ kind: 'gov', ref: 'GOV-UNDEFINED-UTILITY-001' }, read), '擋 0 格 0 行(1 份收據);豁免 0 處(誤擋候選)')
  assert.match(defenseCatches({ kind: 'step', ref: 'typecheck' }, read), /^量不到/)
  // 沒重播、只在豁免清單出現的那一支 = 沒量到,不是擋 0
  assert.match(defenseCatches({ kind: 'hook', ref: 'check_consumer_app_invariants.sh#C24' }, read), /^擋了幾次沒量到;豁免 2 處/)
  const none = acmeRepo({})
  assert.equal(defenseCatches(magicHook, none), CATCH_PENDING)
  assert.equal(defenseEscapes(magicHook, none), ESCAPE_PENDING)
  assert.match(CATCH_PENDING + ESCAPE_PENDING, /^沒收到.*沒收到/)
  // 未定義 class 那一道的鍵與產生者逐字一致
  const [event, hook] = [/UNDEFINED_UTILITY_DEBT_EVENT = '([^']+)'/, /UNDEFINED_UTILITY_DEBT_HOOK = '([^']+)'/].map((re) => re.exec(readFileSync(CONSUMER_GOVERNANCE_CHECK, 'utf8'))[1])
  assert.equal(`${event}:${hook}`, UNDEFINED_UTILITY_CHECK)
})

test('壞收據逐一指名檔與欄,不算收到:壞 JSON、缺欄、版本不符、負數、總數對不上、放錯產品或位置', () => {
  const edit = (change) => { const value = envelope({ product: 'acme-notes' }); change(value, value.report.evidence); return value }
  for (const [label, value, field] of [
    ['壞 JSON', '{oops', /讀不懂/],
    ['缺 exemptions', edit((_, e) => { delete e.exemptions }), /缺 report\.evidence\.exemptions/],
    ['缺 staticReplay', edit((_, e) => { delete e.staticReplay }), /缺 report\.evidence\.staticReplay/],
    ['缺 release', edit((_, e) => { e.release = null }), /缺 report\.evidence\.release\.designSystem/],
    ['版本與報告不符', edit((_, e) => { e.release.designSystem = '0.1.0-beta.167' }), /dsVersion 寫 0\.1\.0-beta\.168,report\.evidence\.release\.designSystem 是 0\.1\.0-beta\.167/],
    ['版本與檔名不符', atVersion('0.1.0-beta.167', { product: 'acme-notes' }), /dsVersion 寫 0\.1\.0-beta\.167,路徑是 0\.1\.0-beta\.168/],
    ['產品與資料夾不符', envelope({ product: 'other-app' }), /product 寫 other-app,路徑是 acme-notes/],
    ['擋的行數是負的', edit((_, e) => { Object.values(e.contentDebt.blockedByCheck)[0].lines = -1 }), /blockedByCheck\["PostToolUse:check_layout_space_magic_numbers\.sh"\]\.lines .*-1/],
    ['豁免是負的', edit((_, e) => { e.exemptions.byMarker['layout-space-magic-ok'] = -3 }), /byMarker\.layout-space-magic-ok .*-3/],
    ['總數對不上', edit((_, e) => { e.exemptions.total = 9 }), /exemptions\.total 是 9,byMarker 加起來是 6/],
    ['耗時是負的', edit((v) => { v.report.timing.replay.hooks[1].totalMs = -5 }), /timing\.replay\.hooks\[1\]\.totalMs .*-5/],
  ]) {
    const read = acmeRepo({ '0.1.0-beta.168.json': value })
    assert.equal(read.problems.length, 1, `${label}:${read.problems.join(' / ')}`)
    assert.ok(read.problems[0].startsWith(`${RECEIPTS_DIR}/acme-notes/0.1.0-beta.168.json:`), label)
    assert.match(read.problems[0], field, label)
    assert.equal(read.ledger.status, 'not-received', label)
  }
  const root = mkdtempSync(join(tmpdir(), 'consumer-misplaced-'))
  mkdirSync(join(root, RECEIPTS_DIR), { recursive: true })
  writeFileSync(join(root, RECEIPTS_DIR, 'governance-check-receipt.json'), '{}')
  assert.match(readConsumerReturns({ root }).problems.join(), /governance-check-receipt\.json:放錯位置/)
})

test('release:status 的那幾行:repo 現況讀得到、沒收據印「沒收到」;讀壞印量不到', () => {
  const reading = readConsumerLedger(process.cwd())
  const lines = formatConsumerLedgerLines(reading)
  assert.ok(lines.length >= 2)
  assert.match(lines[0], /^ {3}ⓘ /)
  if (reading.ledger.status === 'not-received') assert.match(lines.join('\n'), /沒收到/)
  assert.deepEqual(formatConsumerLedgerLines(undefined), [])
  assert.match(formatConsumerLedgerLines({ error: 'boom' })[0], /量不到\(boom/)
})

// ── G-30 (2):產品自己的候選驗證執行紀錄(verify-registry-install 的輸出原樣附回)──
// 兩面:每個回合 green → pass;任一 red → fail;skipped / 儀器失效 / 缺回合 → 沒量到(不算 pass);形狀不對逐條指名。
const recordLine = (rows, prefix = '') => `${prefix}${RESULT_MARKER}${JSON.stringify(rows)}`
const cells = (overrides = {}) => MODE_IDS.flatMap((mode) => ROUNDS.map((round) => ({ cell: `${mode}/${round}`, result: overrides[`${mode}/${round}`] ?? 'green', failures: 0, checks: 3 })))

test('候選執行紀錄:每格 green = pass、任一 red = fail;CI log 前面帶時間戳照認;sha256 綁原文', () => {
  const text = ['  [https-open/fresh] 封閉項目:…', recordLine(cells(), '2026-12-19T10:00:00.0000000Z '), '✓ 4 格全過'].join('\n')
  const ok = parseCandidateRecord(text)
  assert.deepEqual(ok.problems, [])
  assert.deepEqual(ok.missing, [])
  assert.deepEqual(ok.results, Object.fromEntries(MODE_IDS.map((mode) => [mode, 'pass'])))
  assert.equal(ok.rows.length, MODE_IDS.length * ROUNDS.length)
  assert.match(ok.sha256[0], /^[a-f0-9]{64}$/)
  assert.notEqual(parseCandidateRecord(`${text}\n`).sha256[0], ok.sha256[0], '原文差一個字 sha256 就不同')
  const red = parseCandidateRecord(recordLine(cells({ [`${MODE_IDS[1]}/upgrade`]: 'red' })))
  assert.equal(red.results[MODE_IDS[1]], 'fail')
  assert.equal(red.results[MODE_IDS[0]], 'pass')
  // 分成兩份紀錄附回(每個模式各跑一次)也一樣
  const [first, second] = [cells().slice(0, ROUNDS.length), cells().slice(ROUNDS.length)]
  assert.deepEqual(parseCandidateRecord([recordLine(first), recordLine(second)]).results, ok.results)
})

test('候選執行紀錄:skipped / 儀器失效 / 缺回合 = 沒量到(不是 pass);對照組 = 同一份補上那一格就是 pass', () => {
  const skipped = parseCandidateRecord(recordLine(cells({ [`${MODE_IDS[0]}/upgrade`]: 'skipped' }).map((row) => (row.result === 'skipped' ? { ...row, why: '產品標 --first-release' } : row))))
  assert.equal(skipped.results[MODE_IDS[0]], undefined)
  assert.match(skipped.missing.map((item) => item.why).join(), /upgrade skipped\(產品標 --first-release\)/)
  const instrument = parseCandidateRecord(recordLine([{ cell: 'all', result: 'instrument', why: '缺 --candidate' }]))
  assert.deepEqual(instrument.problems, [])
  assert.deepEqual(instrument.results, {})
  assert.equal(instrument.missing.length, MODE_IDS.length)
  assert.match(instrument.missing[0].why, /儀器失效\(缺 --candidate\)/)
  const partial = parseCandidateRecord(recordLine(cells().filter((row) => row.cell !== `${MODE_IDS[1]}/fresh`)))
  assert.match(partial.missing.map((item) => item.why).join(), new RegExp(`${MODE_IDS[1]}/fresh 紀錄裡沒有`))
  assert.equal(parseCandidateRecord(recordLine(cells())).missing.length, 0, '對照組:每格都在 → 沒有沒量到')
})

test('候選執行紀錄形狀不對逐條指名:沒有那一行、JSON 壞、退場 / 不認得的格、不認得的回合 / 結果、同一格兩次', () => {
  assert.match(parseCandidateRecord('✓ 4 格全過').problems[0], /沒有 REGISTRY-INSTALL-RESULT 那一行/)
  assert.match(parseCandidateRecord(`${RESULT_MARKER}{oops`).problems[0], /不是 JSON 陣列/)
  const bad = parseCandidateRecord(recordLine([
    ...cells(),
    { cell: 'https-auth/fresh', result: 'green' },
    { cell: 'nope/fresh', result: 'green' },
    { cell: `${MODE_IDS[0]}/later`, result: 'green' },
    { cell: `${MODE_IDS[0]}/fresh`, result: 'green' },
    { cell: 'all', result: 'green' },
  ]))
  const text = bad.problems.join('\n')
  assert.match(text, /https-auth 是退場的驗證格\(現在是 https-open\)/)
  assert.match(text, /nope\/fresh:不是現行的驗證格/)
  assert.match(text, /不認得的回合 later/)
  assert.match(text, new RegExp(`${MODE_IDS[0]}/fresh 出現兩次`))
  assert.match(text, /all 那一格只會是 instrument/)
  assert.match(parseCandidateRecord(recordLine([{ cell: `${MODE_IDS[0]}/fresh`, result: 'ok' }])).problems[0], /不認得的結果 ok/)
  assert.deepEqual(parseCandidateRecord(recordLine(cells())).problems, [], '對照組:runner 原樣的輸出沒有問題')
})
