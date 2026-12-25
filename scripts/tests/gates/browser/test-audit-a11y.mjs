#!/usr/bin/env node
import assert from 'node:assert/strict'
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  a11yShardIndex,
  applyA11yBaselineDelta,
  A11Y_SETTLED_MUTED_ALPHA,
  applyA11yLinuxOnlyBaseline,
  buildA11yBaselineDocument,
  collectUndecidedText,
  createA11yIncompleteMap,
  createA11yStoryCorpus,
  evaluateA11yRegressionGate as evaluateWithUndecided,
  evaluateA11yScanIntegrity,
  evaluateA11ySeverityGate,
  findUnnamedFormControls,
  isSettledMutedText,
  mergeA11yIncompleteBaseline,
  parseA11yAuditArgs,
  planA11yBaselineDelta,
  UNDECIDED_FONT_DRIFT,
  UNNAMED_CONTROL_RULE,
} from '../../../lib/a11y-gate.mjs'
import { resolveA11yStaticFile } from '../../../lib/a11y-static-server.mjs'

// 這一檔前半的對照組只看違規,判不出的字一律 0;判不出那一段自己傳(檔尾「判不出的字」)
const evaluateA11yRegressionGate = (input) => evaluateWithUndecided({ incompleteByStory: {}, ...input })

const storyId = 'fixture-button--default'
const ruleId = 'color-contrast'
const fingerprint = `${storyId}|${ruleId}`
const fixtureCorpus = createA11yStoryCorpus([storyId])
const baselineDocument = {
  _meta: {
    purpose: 'closed paired mutation fixture',
    stories: fixtureCorpus.storyIds.length,
    storyIds: fixtureCorpus.storyIds,
    storyIdsSha256: fixtureCorpus.storyIdsSha256,
  },
  fingerprints: { [fingerprint]: 1 },
  incomplete: {},
}
const results = {
  summary: {
    bySeverity: { critical: 0, serious: 0, moderate: 1, minor: 0 },
  },
  violationsByStory: {
    [storyId]: [{ id: ruleId, impact: 'moderate', help: 'fixture contrast', nodes: 1 }],
  },
}
const original = structuredClone(results)

const baseline = evaluateA11yRegressionGate({
  violationsByStory: results.violationsByStory,
  baselineDocument,
  scannedStoryIds: fixtureCorpus.storyIds,
})
assert.equal(baseline.ok, true, 'an unchanged governed fingerprint must pass')
assert.deepEqual(baseline.currentFingerprints, baselineDocument.fingerprints)

try {
  results.violationsByStory[storyId][0].nodes = 2
  const mutated = evaluateA11yRegressionGate({
    violationsByStory: results.violationsByStory,
    baselineDocument,
    scannedStoryIds: fixtureCorpus.storyIds,
  })
  assert.equal(mutated.ok, false, 'an added violating node must fail the regression gate')
  assert.deepEqual(mutated.regressions, [{ key: fingerprint, base: 1, now: 2 }])
} finally {
  results.violationsByStory = structuredClone(original.violationsByStory)
}

const restored = evaluateA11yRegressionGate({
  violationsByStory: results.violationsByStory,
  baselineDocument,
  scannedStoryIds: fixtureCorpus.storyIds,
})
assert.equal(restored.ok, true, 'restoring the exact axe result must restore PASS')
assert.deepEqual(restored.regressions, [])

const defaultBaseline = evaluateA11ySeverityGate(results)
assert.deepEqual(defaultBaseline, { ok: true, hard: 0, auditErrors: [] })
try {
  results.summary.bySeverity.serious = 1
  const defaultMutation = evaluateA11ySeverityGate(results)
  assert.deepEqual(defaultMutation, { ok: false, hard: 1, auditErrors: [] }, 'a serious violation must fail developer mode')
} finally {
  results.summary = structuredClone(original.summary)
}
assert.deepEqual(evaluateA11ySeverityGate(results), { ok: true, hard: 0, auditErrors: [] }, 'severity restore must pass')

const auditErrorViolations = {
  [storyId]: [{ id: 'audit-error', impact: 'serious', help: 'fixture render failure', nodes: 1 }],
}
const auditError = evaluateA11yRegressionGate({
  violationsByStory: auditErrorViolations,
  baselineDocument,
  scannedStoryIds: fixtureCorpus.storyIds,
})
assert.equal(auditError.ok, false, 'an incomplete scan must block the regression gate')
assert.deepEqual(auditError.auditErrors, [storyId], 'infrastructure errors must remain visible')
assert.deepEqual(auditError.currentFingerprints, {}, 'infrastructure errors are not WCAG fingerprints')
assert.deepEqual(
  evaluateA11yScanIntegrity(auditErrorViolations),
  { ok: false, auditErrors: [storyId] },
  'scan integrity must fail closed before baseline-write, gate, or severity decisions',
)
assert.deepEqual(
  evaluateA11ySeverityGate({ summary: original.summary, violationsByStory: auditErrorViolations }),
  { ok: false, hard: 0, auditErrors: [storyId] },
  'developer mode must not treat a render failure as a clean scan',
)

assert.throws(
  () => evaluateA11yRegressionGate({ violationsByStory: {}, baselineDocument: {} }),
  /baseline must contain a fingerprints object/,
  'a malformed baseline must fail closed',
)
assert.throws(
  () => evaluateA11yRegressionGate({
    violationsByStory: { [storyId]: [{ id: ruleId, nodes: 0 }] },
    baselineDocument,
    scannedStoryIds: fixtureCorpus.storyIds,
  }),
  /nodes must be a positive safe integer/,
  'malformed axe output must fail closed',
)

const secondStoryId = 'fixture-input--default'
const twoStoryCorpus = createA11yStoryCorpus([storyId, secondStoryId])
const twoStoryBaseline = {
  _meta: {
    purpose: 'corpus mutation fixture',
    stories: twoStoryCorpus.storyIds.length,
    storyIds: twoStoryCorpus.storyIds,
    storyIdsSha256: twoStoryCorpus.storyIdsSha256,
  },
  fingerprints: baselineDocument.fingerprints,
  incomplete: {},
}
const completeCorpusDecision = evaluateA11yRegressionGate({
  violationsByStory: results.violationsByStory,
  baselineDocument: twoStoryBaseline,
  scannedStoryIds: twoStoryCorpus.storyIds,
})
assert.equal(completeCorpusDecision.ok, true, 'a complete corpus with a passing story omitted from violations must pass')

const missingCorpusDecision = evaluateA11yRegressionGate({
  violationsByStory: results.violationsByStory,
  baselineDocument: twoStoryBaseline,
  scannedStoryIds: [storyId],
})
assert.equal(missingCorpusDecision.ok, false, 'removing a passing story from the scan corpus must fail closed')
assert.deepEqual(missingCorpusDecision.corpus.missingStoryIds, [secondStoryId])

const replacementStoryId = 'fixture-select--default'
const replacedCorpusDecision = evaluateA11yRegressionGate({
  violationsByStory: results.violationsByStory,
  baselineDocument: twoStoryBaseline,
  scannedStoryIds: [storyId, replacementStoryId],
})
assert.equal(replacedCorpusDecision.ok, false, 'same-count story replacement must fail closed')
assert.deepEqual(replacedCorpusDecision.corpus.missingStoryIds, [secondStoryId])
assert.deepEqual(replacedCorpusDecision.corpus.unexpectedStoryIds, [replacementStoryId])

assert.throws(
  () => evaluateA11yRegressionGate({
    violationsByStory: results.violationsByStory,
    baselineDocument: {
      ...twoStoryBaseline,
      _meta: { ...twoStoryBaseline._meta, storyIdsSha256: '0'.repeat(64) },
    },
    scannedStoryIds: twoStoryCorpus.storyIds,
  }),
  /storyIdsSha256 does not match/,
  'a forged corpus digest must fail closed',
)
// 分片判定(2026-12-01 BL-046):兩則各落在哪一片由 story id 的雜湊決定;每一片只對基線的同一片 ——
// 各片照實掃 → 各自綠;某一片少掃一則 / 掃進別片的 / 換成一則不在基線的 → 那一片紅(或 fail closed),聯集 = 全掃的判定
{
  const n = 2
  const shardOf = id => a11yShardIndex(id, n)
  assert.equal(shardOf(storyId), a11yShardIndex(storyId, n), 'shard index is a pure function of the story id')
  // 找一個 n,讓兩則落在不同片(驗「各片各自對上」);n = 2 時若同片,改用 3..8 裡第一個分得開的
  const split = [2, 3, 4, 5, 6, 7, 8].find(m => a11yShardIndex(storyId, m) !== a11yShardIndex(secondStoryId, m))
  assert.ok(split, 'fixture stories must land in different shards for some n ≤ 8')
  const decide = (k, ids, violations = {}) => evaluateA11yRegressionGate({ violationsByStory: violations, baselineDocument: twoStoryBaseline, scannedStoryIds: ids, shard: { k, n: split } })
  const kA = a11yShardIndex(storyId, split), kB = a11yShardIndex(secondStoryId, split)
  assert.equal(decide(kA, [storyId], results.violationsByStory).ok, true, 'each shard compared with its own slice of the baseline passes')
  assert.equal(decide(kB, [secondStoryId]).ok, true, 'the other shard passes on its own slice')
  const grown = structuredClone(results.violationsByStory)
  grown[storyId][0].nodes += 1
  const grownDecision = decide(kA, [storyId], grown)
  assert.equal(grownDecision.ok, false, 'a node-count regression in the shard is still red')
  assert.deepEqual(grownDecision.regressions.map(item => item.key), [fingerprint])
  assert.throws(() => decide(kA, [storyId, secondStoryId], results.violationsByStory), /outside shard/, 'a story from another shard in the scan must fail closed')
  // 換成一則不在基線的 story:它落在哪一片,那一片就多一則(unexpected);原本那則所在的片少一則(missing)
  const replacement = ['fixture-select--default', 'fixture-tabs--default', 'fixture-menu--default', 'fixture-card--default'].find(id => a11yShardIndex(id, split) === kB)
  assert.ok(replacement, 'need a replacement story landing in the second story shard')
  const replaced = decide(kB, [replacement])
  assert.equal(replaced.ok, false, 'same-count replacement inside one shard must fail closed')
  assert.deepEqual([replaced.corpus.missingStoryIds, replaced.corpus.unexpectedStoryIds], [[secondStoryId], [replacement]])
  const dropped = decide(kB, [secondStoryId, replacement])
  assert.equal(dropped.ok, false, 'an extra story not in the baseline is red in the shard it lands in')
  assert.throws(() => evaluateA11yRegressionGate({ violationsByStory: {}, baselineDocument: twoStoryBaseline, scannedStoryIds: [storyId], shard: { k: 2, n: 2 } }), /shard must be/)
}

assert.throws(
  () => evaluateA11yScanIntegrity({ [storyId]: [{ id: 'audit-error', nodes: 0 }] }),
  /nodes must be a positive safe integer/,
  'malformed scan errors must fail closed too',
)

assert.deepEqual(
  parseA11yAuditArgs(['--verbose', '--story=2', '--tag=button']),
  { limit: 2, tag: 'button', verbose: true, gate: false, writeBaseline: false, newOnly: false, shard: null },
)
assert.equal(parseA11yAuditArgs(['--baseline-write', '--new-only']).newOnly, true)
// 分片(2026-12-01 BL-046):只准跟 --gate 一起用;k / n 寫法封閉
assert.deepEqual(parseA11yAuditArgs(['--gate', '--shard=1/2']).shard, { k: 1, n: 2 })
for (const unsafeArgs of [
  ['--gate', '--story=1'],
  ['--gate', '--tag=button'],
  ['--baseline-write', '--story=1'],
  ['--gate', '--baseline-write'],
  ['--new-only'],
  ['--gate', '--new-only'],
  ['--baseline-write', '--new-only', '--tag=button'],
  ['--gate', '--gate'],
  ['--unknown'],
  ['--story=0'],
  ['--shard=0/2'],
  ['--baseline-write', '--shard=0/2'],
  ['--gate', '--shard=2/2'],
  ['--gate', '--shard=0/9'],
  ['--gate', '--shard=0/0'],
  ['--gate', '--shard=a/2'],
  ['--gate', '--shard=0/2', '--shard=1/2'],
]) {
  assert.throws(() => parseA11yAuditArgs(unsafeArgs), /a11y audit gate blocked/, `unsafe argv must be rejected:${unsafeArgs.join(' ')}`)
}

const staticFixture = realpathSync(mkdtempSync(join(tmpdir(), 'a11y-static-containment-')))
try {
  const root = join(staticFixture, 'storybook-static')
  const siblingSecret = join(staticFixture, 'secret.txt')
  const iframe = join(root, 'iframe.html')
  mkdirSync(root)
  writeFileSync(iframe, '<!doctype html><title>safe</title>')
  writeFileSync(siblingSecret, 'must-not-be-served')
  assert.equal(resolveA11yStaticFile(root, '/iframe.html?x=1', { defaultFile: 'iframe.html' }), iframe)
  assert.equal(resolveA11yStaticFile(root, '/', { defaultFile: 'iframe.html' }), iframe)
  for (const requestUrl of [
    '/../../secret.txt',
    '/%2e%2e/%2e%2e/secret.txt',
    '/%2e%2e%2fsecret.txt',
    '/%ZZ',
  ]) assert.equal(resolveA11yStaticFile(root, requestUrl, { defaultFile: 'iframe.html' }), null, `traversal must reject:${requestUrl}`)
  const symlink = join(root, 'escape.txt')
  symlinkSync(siblingSecret, symlink)
  assert.equal(resolveA11yStaticFile(root, '/escape.txt', { defaultFile: 'iframe.html' }), null, 'symlink escape must reject')
} finally {
  rmSync(staticFixture, { recursive: true, force: true })
}

const canonicalBaseline = JSON.parse(readFileSync(
  fileURLToPath(new URL('../../../../infra/governance/baseline/a11y-baseline.json', import.meta.url)),
  'utf8',
))
const canonicalViolations = {}
for (const [key, nodes] of Object.entries(canonicalBaseline.fingerprints)) {
  const [canonicalStoryId, canonicalRuleId] = key.split('|')
  canonicalViolations[canonicalStoryId] ||= []
  canonicalViolations[canonicalStoryId].push({ id: canonicalRuleId, nodes })
}
assert.equal(
  evaluateA11yRegressionGate({
    violationsByStory: canonicalViolations,
    baselineDocument: canonicalBaseline,
    scannedStoryIds: canonicalBaseline._meta.storyIds,
  }).ok,
  true,
  'the complete governed baseline must remain compatible with the tested comparator',
)

const productionSource = readFileSync(fileURLToPath(new URL('../../../gates/browser/audit-a11y.mjs', import.meta.url)), 'utf8')
assert.match(productionSource, /evaluateA11yRegressionGate\(\{/, 'production CLI must call the tested regression gate')
assert.match(productionSource, /scannedStoryIds: scanCorpus\.storyIds/, 'production CLI must bind the complete scanned story corpus')
assert.match(productionSource, /completedStoryIds\.push\(s\.id\)/, 'production CLI must record each completed story instead of assuming the manifest was scanned')
assert.match(productionSource, /scanCorpus\.storyIdsSha256 !== expectedScanCorpus\.storyIdsSha256/, 'production CLI must reject an incomplete completed-scan corpus')
// 基線文件由 lib 的 buildA11yBaselineDocument 組(它寫 corpus.storyIdsSha256;下面「macOS 連寫兩次」那段實跑驗證寫出去的摘要)
assert.match(productionSource, /buildA11yBaselineDocument\(\{\s*merged,\s*incomplete,\s*corpus: scanCorpus,/, 'baseline writes must bind the sorted story corpus digest')
assert.match(productionSource, /evaluateA11yScanIntegrity\(results\.violationsByStory\)/, 'production CLI must block scan errors before all output modes')
assert.match(productionSource, /evaluateA11ySeverityGate\(results\)/, 'production CLI must call the tested severity gate')
assert.match(productionSource, /startA11yStaticServer\(\{ rootDirectory: STORYBOOK_DIR/, 'production CLI must use the owned contained server')
// 2026-09-25:渲染完成 / render-health 改由共用的 openStory(lib/launch-browser.mjs)負責 —— 它在導覽前掛監聽、
// 等 Storybook 回報渲染完成、跑 render-health(空畫面 / 錯誤頁 / 關鍵資源失敗 / 頁面例外),等不到就丟例外。
// 這裡鎖的是「每則 story 都走那條路、沒有關掉任何一步、沒有退回睡眠代理、沒量到就 fail closed」。
assert.match(productionSource, /await openStory\(page, url, \{[^}]*notFound: server\.notFound/, 'production CLI must open every story through the shared openStory (render finished + render health) with the 404 ledger')
assert.doesNotMatch(productionSource, /(?:health|requireRenderFinished|fonts): false/, 'production CLI must not switch off any openStory readiness step')
assert.doesNotMatch(productionSource, /waitUntil: 'networkidle'|waitForTimeout\(/, 'production CLI must not use a load / sleep proxy for "the story rendered"')
assert.match(productionSource, /results\.violationsByStory\[s\.id\] = \[\{ id: 'audit-error'/, 'an unrendered story must fail closed as audit-error, never as a WCAG pass')
assert.doesNotMatch(productionSource, /--(?:fixture|skip-a11y|mock-axe)\b/, 'production CLI must expose no test bypass')

const smokeSource = readFileSync(fileURLToPath(new URL('../../../tools/storybook-smoke-test.mjs', import.meta.url)), 'utf8')
// 2026-09-25:smoke 不再起 python 子行程供檔(那條斷言防的是「子行程輸出管線沒人讀而卡住」),
// 改成行程內的共用伺服器 —— 從本次獨佔的建置快照供檔、帶同源 404 帳本。鎖新的不變式,並確認子行程不會回流。
assert.match(smokeSource, /startA11yStaticServer\(\{ rootDirectory: STATIC_DIR/, 'smoke must serve the build through the shared in-process snapshot server')
assert.doesNotMatch(smokeSource, /\bspawn\(|python3? -m http\.server/, 'smoke must not reintroduce a child static-server process')
assert.match(smokeSource, /if \(unprobed\.length > 0\)[\s\S]*?exitCode = 1/, 'any unprobed story must fail the smoke gate')
assert.match(smokeSource, /if \(failures\.length === 0 && unprobed\.length === 0\)/, 'smoke success must require complete coverage and zero failures')
assert.doesNotMatch(smokeSource, /unprobed[^\n]*(?:非致命|nonfatal)|(?:非致命|nonfatal)[^\n]*unprobed/i, 'unprobed coverage must never be documented as nonfatal')

const staticServerSource = readFileSync(fileURLToPath(new URL('../../../lib/a11y-static-server.mjs', import.meta.url)), 'utf8')
assert.match(staticServerSource, /LOOPBACK_HOST = '127\.0\.0\.1'/, 'a11y server must bind explicit IPv4 loopback')
assert.match(staticServerSource, /server\.listen\(0, LOOPBACK_HOST/, 'a11y server must own an ephemeral port')

// ── 表單控件的讀屏名稱(2026-10-21 r1b fields N3;axe 不報自建 combobox)──
// 對照組:名稱空白的 combobox / textbox 必算、有名稱 / 被 AX 樹忽略 / 不是表單控件的角色必不算
const axFixture = [
  { role: { value: 'combobox' }, name: { value: '' } }, // 修前 Select 範例:div[role=combobox] 沒有 aria-label、沒有 FieldLabel
  { role: { value: 'textbox' }, name: { value: '  ' } },
  { role: { value: 'combobox' }, name: { value: '商品分類' } },
  { role: { value: 'combobox' }, name: { value: '' }, ignored: true },
  { role: { value: 'button' }, name: { value: '' } },
]
const unnamed = findUnnamedFormControls(axFixture)
assert.equal(unnamed.length, 2, 'blank-named combobox / textbox must be counted; named, ignored and non-form roles must not')
assert.deepEqual(unnamed.map((n) => n.role.value), ['combobox', 'textbox'])
assert.throws(() => findUnnamedFormControls(null), /AX nodes must be an array/, 'a missing AX tree must fail closed, never count as zero unnamed controls')
// 新規則上線後新增的那一格是回歸(基線沒有這個指紋 → 紅)
const unnamedGate = evaluateA11yRegressionGate({
  violationsByStory: { [storyId]: [...structuredClone(original.violationsByStory[storyId]), { id: UNNAMED_CONTROL_RULE, impact: 'serious', help: 'fixture', nodes: 1 }] },
  baselineDocument,
  scannedStoryIds: fixtureCorpus.storyIds,
})
assert.equal(unnamedGate.ok, false, 'a newly unnamed form control must be a regression against the governed baseline')
assert.match(productionSource, /findUnnamedFormControls\(axNodes\)/, 'production CLI must run the tested unnamed-control check on every story')
assert.match(productionSource, /cdp\.send\('Accessibility\.getFullAXTree'\)/, 'production CLI must read the browser-computed AX tree (what a screen reader gets), not a DOM attribute proxy')

// ── --baseline-write 的平台保護(2026-11-20,A123 / A121-F2):只有 Linux 量得到的指紋,別的平台寫基線時保留基線原值 ──
// 錨例:e017c41c 在 macOS 重產基線,把 2f367ee3 寫入的 Linux 實測 23 / 41 寫回 22 / 40 → 只在 Linux 跑的 a11y drift 每天紅。
{
  const linuxKey = `${storyId}|${ruleId}`
  const otherStory = 'fixture-select--default'
  const corpusIds = [storyId, otherStory]
  const linuxCorpus = createA11yStoryCorpus(corpusIds)
  const previous = {
    _meta: { storyIds: linuxCorpus.storyIds, linuxOnly: { [linuxKey]: 'fixture:9px 小標只有 Linux 計入' } },
    fingerprints: { [linuxKey]: 23, [`${otherStory}|${ruleId}`]: 5 },
  }
  const macMeasured = { [linuxKey]: 22, [`${otherStory}|${ruleId}`]: 5 }
  // 對照組(拿掉登記 = 改前的行為):macOS 量到的 22 直接寫進去 —— 這就是 e017c41c 的形狀
  const unguarded = applyA11yLinuxOnlyBaseline({ measuredFingerprints: macMeasured, previousDocument: { ...previous, _meta: { storyIds: linuxCorpus.storyIds } }, platform: 'darwin', storyIds: corpusIds })
  assert.equal(unguarded.fingerprints[linuxKey], 22, 'control: without _meta.linuxOnly a macOS write takes the macOS count')
  // 有登記:macOS 寫基線保留 Linux 的 23,其餘指紋照本機實量
  const mac = applyA11yLinuxOnlyBaseline({ measuredFingerprints: macMeasured, previousDocument: previous, platform: 'darwin', storyIds: corpusIds })
  assert.equal(mac.fingerprints[linuxKey], 23, 'a macOS baseline write must keep the Linux-only value')
  assert.deepEqual(mac.kept, [{ key: linuxKey, measured: 22, kept: 23 }])
  assert.equal(mac.fingerprints[`${otherStory}|${ruleId}`], 5, 'unregistered fingerprints still take the local measurement')
  assert.deepEqual(Object.keys(mac.linuxOnly), [linuxKey], 'the registration must survive a macOS write')
  // macOS 量不到那個指紋(0)也一樣保留
  const macZero = applyA11yLinuxOnlyBaseline({ measuredFingerprints: { [`${otherStory}|${ruleId}`]: 5 }, previousDocument: previous, platform: 'darwin', storyIds: corpusIds })
  assert.equal(macZero.fingerprints[linuxKey], 23, 'a Linux-only fingerprint macOS cannot see at all is still kept')
  // 基線裡沒有 Linux 值可保留 → 拒寫(不准把本機值冒充 Linux 值)
  assert.throws(() => applyA11yLinuxOnlyBaseline({ measuredFingerprints: macMeasured, previousDocument: { ...previous, fingerprints: {} }, platform: 'darwin', storyIds: corpusIds }),
    /沒有它的 Linux 實測值/, 'a registered fingerprint without a stored Linux value must refuse a non-Linux write')
  // Linux 寫基線:照實量;實量裡沒有了 → 登記拿掉
  const linux = applyA11yLinuxOnlyBaseline({ measuredFingerprints: { [linuxKey]: 24, [`${otherStory}|${ruleId}`]: 5 }, previousDocument: previous, platform: 'linux', storyIds: corpusIds })
  assert.equal(linux.fingerprints[linuxKey], 24, 'a Linux write takes the Linux measurement')
  assert.deepEqual(Object.keys(linux.linuxOnly), [linuxKey])
  const linuxGone = applyA11yLinuxOnlyBaseline({ measuredFingerprints: { [`${otherStory}|${ruleId}`]: 5 }, previousDocument: previous, platform: 'linux', storyIds: corpusIds })
  assert.equal(Object.hasOwn(linuxGone.fingerprints, linuxKey), false)
  assert.deepEqual(linuxGone.linuxOnly, {}, 'a Linux write that no longer sees the fingerprint drops its registration')
  // story 已不在掃描範圍 → 登記拿掉
  const removed = applyA11yLinuxOnlyBaseline({ measuredFingerprints: { [`${otherStory}|${ruleId}`]: 5 }, previousDocument: previous, platform: 'darwin', storyIds: [otherStory] })
  assert.deepEqual(removed.linuxOnly, {}, 'a registration whose story left the corpus is dropped')
  assert.throws(() => applyA11yLinuxOnlyBaseline({ measuredFingerprints: macMeasured, previousDocument: { ...previous, _meta: { linuxOnly: { [linuxKey]: '' } } }, platform: 'darwin', storyIds: corpusIds }),
    /must state its reason/, 'a registration without a reason must fail closed')
  // 現行基線:每一筆登記都有正整數的 Linux 值(否則 macOS 上 --baseline-write 會拒寫),而且 macOS 量少一格時保留原值
  for (const [key, reason] of Object.entries(canonicalBaseline._meta.linuxOnly ?? {})) {
    assert.ok(Number.isSafeInteger(canonicalBaseline.fingerprints[key]) && canonicalBaseline.fingerprints[key] > 0, `${key} registered as Linux-only must carry its Linux value`)
    assert.ok(typeof reason === 'string' && reason.trim(), `${key} must state why it is Linux-only`)
    const lower = { ...canonicalBaseline.fingerprints, [key]: canonicalBaseline.fingerprints[key] - 1 }
    const kept = applyA11yLinuxOnlyBaseline({ measuredFingerprints: lower, previousDocument: canonicalBaseline, platform: 'darwin', storyIds: canonicalBaseline._meta.storyIds })
    assert.equal(kept.fingerprints[key], canonicalBaseline.fingerprints[key], `${key} must survive a macOS baseline write`)
  }
  assert.match(productionSource, /applyA11yLinuxOnlyBaseline\(\{[\s\S]*?platform: process\.platform/, 'production --baseline-write must route through the tested Linux-only guard with the real platform')
}

// ── macOS 連寫兩次基線(2026-11-20,A123 r1 審查 minor):登記要跟著寫回,第二次才保得住 ──
// 錨例(審查實跑):正式流程寫檔時拿掉寫回 _meta.linuxOnly 的那一行,上一段照樣綠 —— 第一次 macOS 寫基線 23 / 41 保住、登記卻被抹掉;
// 第二次 macOS 寫基線沒有登記可認,寫回 22 / 40。這一段跑的是正式流程寫出去的那一份文件(buildA11yBaselineDocument),
// 經過一次 JSON 來回(= 寫進檔案、下一次再讀回來),不是另組一份。
{
  const writeOnMac = (previousDocument, measuredFingerprints) => {
    const storyIds = previousDocument._meta.storyIds
    const merged = applyA11yLinuxOnlyBaseline({ measuredFingerprints, previousDocument, platform: 'darwin', storyIds })
    const incomplete = mergeA11yIncompleteBaseline({ measured: {}, previousDocument, platform: 'darwin', storyIds })
    const document = buildA11yBaselineDocument({ merged, incomplete, corpus: createA11yStoryCorpus(storyIds), generatedAt: '2026-11-20T00:00:00.000Z' })
    return JSON.parse(JSON.stringify(document, null, 2))
  }
  const registered = Object.keys(canonicalBaseline._meta.linuxOnly ?? {})
  assert.ok(registered.length > 0, 'the governed baseline must carry the Linux-only registrations this sequence protects')
  // macOS 量到的 = 每個登記的指紋少一(22 / 40 那一種),其餘照基線
  const macMeasured = { ...canonicalBaseline.fingerprints }
  for (const key of registered) macMeasured[key] = canonicalBaseline.fingerprints[key] - 1
  const first = writeOnMac(canonicalBaseline, macMeasured)
  const second = writeOnMac(first, macMeasured)
  for (const key of registered) {
    assert.equal(first._meta.linuxOnly?.[key], canonicalBaseline._meta.linuxOnly[key], `${key}: the first macOS write must write the _meta.linuxOnly registration back`)
    assert.equal(first.fingerprints[key], canonicalBaseline.fingerprints[key], `${key}: the first macOS write must keep the Linux value`)
    assert.equal(second.fingerprints[key], canonicalBaseline.fingerprints[key], `${key}: a second macOS write must still keep the Linux value(${canonicalBaseline.fingerprints[key]}, not ${macMeasured[key]})`)
    assert.equal(second._meta.linuxOnly?.[key], canonicalBaseline._meta.linuxOnly[key], `${key}: the registration and its reason must survive repeated macOS writes`)
  }
  assert.deepEqual(second, first, 'repeated macOS writes with the same measurement must be stable')
  // 寫出去的文件綁的是這次掃描的 story 清單與摘要,而且原樣就是 gate 收得下的基線
  const scanned = createA11yStoryCorpus(canonicalBaseline._meta.storyIds)
  assert.equal(second._meta.storyIdsSha256, scanned.storyIdsSha256, 'the written baseline must bind the sorted story corpus digest')
  assert.equal(second._meta.stories, scanned.storyIds.length)
  const secondViolations = {}
  for (const [key, nodes] of Object.entries(second.fingerprints)) {
    const [writtenStoryId, writtenRuleId] = key.split('|')
    secondViolations[writtenStoryId] ||= []
    secondViolations[writtenStoryId].push({ id: writtenRuleId, nodes })
  }
  assert.equal(evaluateA11yRegressionGate({ violationsByStory: secondViolations, baselineDocument: second, scannedStoryIds: scanned.storyIds }).ok, true,
    'the written baseline must be a document the regression gate accepts')
  assert.match(productionSource, /JSON\.stringify\(buildA11yBaselineDocument\(\{/, 'production --baseline-write must write the tested document builder output')
  assert.doesNotMatch(productionSource, /_meta:\s*\{/, 'production must not assemble a second, untested baseline document')
  console.log(`   macOS 連寫兩次基線:${registered.map((key) => `${key.split('|')[0]} = ${second.fingerprints[key]}`).join('、')}(登記仍在)`)
}

// ── --baseline-write --new-only:用現行基線走一次「改名一則 + 刪一則」,兩面都測 ──
{
  const previousText = readFileSync(new URL('../../../../infra/governance/baseline/a11y-baseline.json', import.meta.url), 'utf8')
  const previousDocument = JSON.parse(previousText)
  const withFingerprint = Object.keys(previousDocument.fingerprints)[0].split('|')[0]
  const registered = Object.keys(previousDocument._meta.linuxOnly ?? {})[0]?.split('|')[0]
  const renamed = previousDocument._meta.storyIds.find((id) => id !== withFingerprint && id !== registered)
  const fresh = `${renamed}-renamed`
  const gone = new Set([renamed, withFingerprint, ...(registered ? [registered] : [])])
  const builtStoryIds = [...previousDocument._meta.storyIds.filter((id) => !gone.has(id)), fresh]
  const write = (violationsByStory, scannedStoryIds = [fresh]) => applyA11yBaselineDelta({ previousDocument, builtStoryIds, scannedStoryIds, violationsByStory, incompleteByStory: {} })

  assert.deepEqual(planA11yBaselineDelta({ previousDocument, builtStoryIds }), { added: [fresh], removed: [...gone].sort() }, 'only the corpus difference may be scanned')
  const { document } = write({})
  // 其他列逐位元組相同:舊檔拿掉「該動的那幾列」,跟新檔拿掉「該動的那幾列」要一字不差
  const touched = (line) => [...gone, fresh].some((id) => line.includes(`"${id}"`) || line.includes(`"${id}|`)) || /^    "(stories|storyIdsSha256|fingerprints)": /.test(line)
  const rest = (text) => text.split('\n').filter((line) => !touched(line)).map((line) => line.replace(/,$/, ''))
  assert.deepEqual(rest(JSON.stringify(document, null, 2)), rest(previousText), 'every untouched baseline line must stay byte-identical')
  assert.ok(document._meta.storyIds.includes(fresh) && !Object.keys(document.fingerprints).some((key) => gone.has(key.split('|')[0])), 'the new story is registered and removed stories leave no fingerprint')
  assert.equal(document._meta.generatedAt, previousDocument._meta.generatedAt, 'numbers that were not re-measured must keep their measurement date')
  const violationsByStory = {}
  for (const [key, nodes] of Object.entries(document.fingerprints)) (violationsByStory[key.split('|')[0]] ||= []).push({ id: key.split('|')[1], nodes })
  const gate = (extra = {}) => evaluateA11yRegressionGate({ violationsByStory: { ...violationsByStory, ...extra }, baselineDocument: document, scannedStoryIds: builtStoryIds })
  assert.equal(gate().ok, true, 'the full-scan gate accepts the written baseline')
  assert.equal(gate({ [fresh]: [{ id: ruleId, nodes: 1 }] }).ok, false, 'a later violation in the new story is still a regression')

  assert.throws(() => write({ [fresh]: [{ id: ruleId, nodes: 1 }] }), /new stories have violations/, 'a new story with one violation must not be registered')
  // 唯一例外:整則只有已定案的淡灰字 → 照數登記;混一個別的違規、或別的規則 → 整份拒寫
  const contrast = `${fresh}|color-contrast`
  const settled = (nodes, settledNodes, extra = []) => applyA11yBaselineDelta({ previousDocument, builtStoryIds, scannedStoryIds: [fresh], violationsByStory: { [fresh]: [{ id: 'color-contrast', nodes }, ...extra] }, incompleteByStory: {}, settledNodes: { [contrast]: settledNodes } })
  assert.equal(settled(2, 2).document.fingerprints[contrast], 2, 'a new story whose only violations are the settled muted text is registered with its count')
  assert.deepEqual(rest(JSON.stringify(settled(2, 2).document, null, 2)), rest(previousText), 'registering the settled count must not move any other line')
  assert.throws(() => settled(3, 2), /new stories have violations/, 'settled muted text plus one other contrast violation must be refused')
  assert.throws(() => settled(2, 2, [{ id: 'button-name', nodes: 1 }]), /button-name = 1/, 'settled muted text plus another rule must be refused')
  const muted = (fg, bg, rule = 'color-contrast') => isSettledMutedText({ ruleId: rule, fg, bg })
  assert.ok(muted('#8c8c8c', '#ffffff') && muted('#878787', '#f5f5f5'), '--fg-muted on white and on a light grey surface is the settled exception')
  for (const [fg, bg] of [['#bfbfbf', '#ffffff'], ['#767676', '#f5f5f5'], ['#2f85fe', '#ffffff'], ['#8c8c8c', '#f5f5f5'], [undefined, '#ffffff']]) assert.equal(muted(fg, bg), false, `${fg} on ${bg} is not the settled exception`)
  assert.equal(muted('#8c8c8c', '#ffffff', 'link-in-text-block'), false, 'only the contrast rule has the settled exception')
  const primitives = readFileSync(new URL('../../../../packages/design-system/src/tokens/color/primitives.css', import.meta.url), 'utf8')
  assert.equal(Number(/--_na7:\s*(\d+)%/.exec(primitives)?.[1]) / 100, A11Y_SETTLED_MUTED_ALPHA, 'the settled exception must follow the light --fg-muted token')

  assert.throws(() => write({ [fresh]: [{ id: 'audit-error', nodes: 1 }] }), /story scan failed/, 'a new story that was not measured must not be registered')
  assert.throws(() => write({}, []), /must scan exactly/, 'an unscanned new story must not be registered')
  assert.throws(() => applyA11yBaselineDelta({ previousDocument: { ...previousDocument, _meta: { ...previousDocument._meta, storyIdsSha256: '0' } }, builtStoryIds, scannedStoryIds: [fresh], violationsByStory: {}, incompleteByStory: {} }), /storyIdsSha256/, 'a baseline that no longer matches its own digest must not be extended')
}

// ── 判不出的字(2026-12-25 K169):違規變少、判不出變多 = 看不見了,不是修好 ──
{
  // axe 4.11.3 的真實形狀:color-contrast 的 incomplete 節點,原因在 any[0].data.messageKey;別條規則的 incomplete 不算
  const node = (reason, target) => ({ target: [target], any: [{ id: 'color-contrast', data: { messageKey: reason } }] })
  const incomplete = [
    { id: 'color-contrast', nodes: [node('bgOverlap', '.day-1'), node('bgOverlap', '.day-2'), node('bgGradient', '.legend')] },
    { id: 'bypass', nodes: [node('internal-link-present', 'html')] },
  ]
  const collected = collectUndecidedText(incomplete)
  assert.deepEqual(collected.map(({ reason, nodes }) => [reason, nodes]), [['bgGradient', 1], ['bgOverlap', 2]], 'only undecided contrast text is counted, by reason')
  assert.deepEqual(collected[1].targets, ['.day-1', '.day-2'], 'a red result must be able to name the elements')
  assert.deepEqual(collectUndecidedText([]), [])
  assert.throws(() => collectUndecidedText(undefined), /incomplete must be an array/, 'an axe result without incomplete must not read as zero undecided')

  const [month, other] = ['fixture-calendar--month', 'fixture-select--default']
  const corpus = createA11yStoryCorpus([month, other])
  const count = (nodes, reason = 'bgOverlap') => [{ id: ruleId, reason, nodes }]
  const document = {
    _meta: { generatedAt: '2026-12-25T00:00:00.000Z', stories: 2, storyIds: corpus.storyIds, storyIdsSha256: corpus.storyIdsSha256 },
    fingerprints: { [`${month}|${ruleId}`]: 5 },
    incomplete: createA11yIncompleteMap({ [month]: count(1), [other]: count(3) }),
  }
  assert.deepEqual(document.incomplete, { [`${month}|${ruleId}|bgOverlap`]: 1, [`${other}|${ruleId}|bgOverlap`]: 3 })
  const decide = ({ violations = 5, undecided = { [month]: count(1), [other]: count(3) }, baselineDocument: baselineUsed = document, ...rest } = {}) => evaluateWithUndecided({
    violationsByStory: violations ? { [month]: [{ id: ruleId, nodes: violations }] } : {}, incompleteByStory: undecided, baselineDocument: baselineUsed, scannedStoryIds: corpus.storyIds, ...rest,
  })
  assert.equal(decide().ok, true, 'the same counts pass')
  // 對照組 = 真的發生過的那一次(捲動內容加 isolation: isolate,行事曆月檢視):違規 5 → 0、判不出 1 → 51
  const blinded = decide({ violations: 0, undecided: { [month]: count(51), [other]: count(3) } })
  assert.equal(blinded.regressions.length, 0, 'control: looking at violations alone calls this an improvement')
  assert.equal(blinded.ok, false, 'fewer violations with more undecided text must fail')
  assert.deepEqual(blinded.undecided.increased, [{ storyId: month, base: 1, now: 51, reasons: [{ reason: 'bgOverlap', base: 1, now: 51 }] }])
  // 換一套西文字型會讓本來就有判不出的範例差幾個:範圍內只列出;超過、或不合格同時變少 → 紅
  const drift = decide({ undecided: { [month]: count(1), [other]: count(3 + UNDECIDED_FONT_DRIFT) } })
  assert.deepEqual([drift.ok, drift.undecided.increased.length, drift.undecided.drifted.map(({ storyId }) => storyId)], [true, 0, [other]], 'a small increase in a story that already had undecided text is listed, not blocked')
  assert.equal(decide({ undecided: { [month]: count(1), [other]: count(4 + UNDECIDED_FONT_DRIFT) } }).ok, false, 'an increase beyond the font drift fails even when violations are unchanged')
  assert.equal(decide({ violations: 4, undecided: { [month]: count(2), [other]: count(3) } }).ok, false, 'one violation turning into one undecided text fails whatever the size')
  const clean = { ...document, incomplete: createA11yIncompleteMap({ [month]: count(1) }) }
  assert.equal(decide({ baselineDocument: clean, undecided: { [month]: count(1), [other]: count(1) } }).ok, false, 'a story whose text was all decided must stay decided')
  assert.equal(decide({ undecided: { [other]: count(3) } }).ok, true, 'fewer undecided texts pass')
  assert.equal(decide({ undecided: { [month]: count(1, 'bgGradient'), [other]: count(3) } }).ok, true, 'the same text undecided for another reason is not a loss of coverage')
  // 基線沒有那一欄:說先重掃,不當成 0
  const { incomplete: _dropped, ...legacy } = document
  const legacyDecision = decide({ baselineDocument: legacy })
  assert.deepEqual([legacyDecision.ok, legacyDecision.undecided.missing, legacyDecision.undecided.increased.length], [false, true, 0], 'a baseline without the column must ask for a rescan instead of reporting every story')
  assert.throws(() => decide({ undecided: undefined, baselineDocument: { ...document, incomplete: [] } }), /incomplete must be an object/)
  assert.throws(() => evaluateWithUndecided({ violationsByStory: {}, baselineDocument: document, scannedStoryIds: corpus.storyIds }), /incompleteByStory must be an object/, 'a caller that forgets the undecided counts must not pass')
  // 分片:各片只比自己那一片
  const split = [2, 3, 4, 5, 6, 7, 8].find((n) => a11yShardIndex(month, n) !== a11yShardIndex(other, n))
  const shardDecision = (undecided) => evaluateWithUndecided({ violationsByStory: {}, incompleteByStory: undecided, baselineDocument: document, scannedStoryIds: [other], shard: { k: a11yShardIndex(other, split), n: split } })
  assert.equal(shardDecision({ [other]: count(3) }).ok, true, 'a shard is compared with its own slice only')
  assert.equal(shardDecision({ [other]: count(4 + UNDECIDED_FONT_DRIFT) }).ok, false)
  // 別的平台字寬不同:只回報、不紅;寫基線保留 Linux 的數字
  const mac = decide({ undecided: { [month]: count(10), [other]: count(3) }, platform: 'darwin' })
  assert.deepEqual([mac.ok, mac.undecided.judged, mac.undecided.increased.length], [true, false, 1], 'undecided counts are judged on Linux only')
  assert.deepEqual(mergeA11yIncompleteBaseline({ measured: { [`${month}|${ruleId}|bgOverlap`]: 9 }, previousDocument: document, platform: 'darwin', storyIds: [month] }), { [`${month}|${ruleId}|bgOverlap`]: 1 }, 'a macOS write keeps the Linux counts and drops removed stories')
  assert.throws(() => mergeA11yIncompleteBaseline({ measured: {}, previousDocument: legacy, platform: 'darwin', storyIds: [month] }), /只能在 Linux/, 'a macOS write must not invent the first Linux column')
  assert.throws(() => buildA11yBaselineDocument({ merged: { fingerprints: {}, linuxOnly: {} }, corpus, generatedAt: '2026-12-25T00:00:00.000Z' }), /incomplete/, 'a baseline must not be written without the undecided counts')
  // --new-only:新範例的判不出照數登記,其他則的數字不動
  const fresh = 'fixture-tree--default'
  const delta = applyA11yBaselineDelta({ previousDocument: document, builtStoryIds: [month, fresh], scannedStoryIds: [fresh], violationsByStory: {}, incompleteByStory: { [fresh]: count(2) } })
  assert.deepEqual(delta.document.incomplete, { [`${month}|${ruleId}|bgOverlap`]: 1, [`${fresh}|${ruleId}|bgOverlap`]: 2 })
  assert.throws(() => applyA11yBaselineDelta({ previousDocument: legacy, builtStoryIds: [month, fresh], scannedStoryIds: [fresh], violationsByStory: {}, incompleteByStory: {} }), /先整份重掃/)
  assert.match(productionSource, /collectUndecidedText\(result\.incomplete\)/, 'production CLI must read the undecided results of every story')
  assert.match(productionSource, /incompleteByStory: results\.incompleteByStory,[\s\S]{0,160}platform: process\.platform/, 'production --gate must judge the undecided counts with the real platform')
}

console.log('✅ a11y paired mutation: regression + scan-integrity + argv + static containment fail closed(no browser/external network)')
