#!/usr/bin/env node
// @implements packages/design-system/ds-canonical/references/governance-audit-coverage.md#覆蓋表 「Harness registry 從 checker inventory + execution owner 即時重算；任一 test 改成 external-only 就立即產生 gap 並 fail closed，不靠人工維護總數。」
// @implements infra/governance/providers/harness-authority-contracts.json#entries.entryId=fake-green-ratchet 「former browser, build, registry and model gaps use closed fixtures while retaining their live E2E or external-readback owners」
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  createGateMetaTestInventory,
  GATE_META_LANE_CLEANUP_RESERVE_MS,
  gateMetaLaneCommand,
  gateMetaLaneMemberBudgets,
  gateMetaMemberArgs,
  gateMetaMemberReported,
  gateMetaTestRequiresStorybookBuild,
  isGateMember,
  isGateMetaLaneCommand,
  synchronizeGateMetaLaneMembers,
  validateGateMetaLanes,
} from '../lib/gate-meta-test-inventory.mjs'

const ROOT = realpathSync(resolve(dirname(fileURLToPath(import.meta.url)), '../..'))
const inventory = createGateMetaTestInventory({ root: ROOT })

assert.deepEqual(inventory.excluded.map((entry) => entry.stem), [
  'codex-run-guarded',
])
assert.deepEqual(inventory.excludedByClass['deterministic-isolated'].map((entry) => entry.stem), [
  'codex-run-guarded',
])
assert.deepEqual(inventory.excludedByClass['environmental-observation'].map((entry) => entry.stem), [
])
assert.equal(inventory.discoverable.length, inventory.runnable.length + inventory.excluded.length)
assert.deepEqual(
  inventory.runnable.filter(({ stem }) => inventory.excluded.some((entry) => entry.stem === stem)),
  [],
)

for (const entry of inventory.excluded.filter((candidate) => candidate.executionClass === 'deterministic-isolated')) {
  assert.equal(entry.executionOwner.kind, 'harness-registry')
  assert.deepEqual(entry.executionOwner.command, ['node', entry.harness])
}

function write(root, path, value) {
  const target = join(root, path)
  mkdirSync(dirname(target), { recursive: true })
  writeFileSync(target, value)
}

function fixtureEntry(stem = 'sample-gate') {
  const harness = `scripts/test-${stem}.mjs`
  return {
    stem,
    executionClass: 'deterministic-isolated',
    portabilityPolicy: 'required',
    harness,
    fallback: null,
    executionOwner: {
      kind: 'harness-registry',
      path: 'infra/governance/providers/harness-registry.json',
      command: ['node', harness],
    },
    reason: 'Isolated deterministic fixture.',
  }
}

const fixtureRoot = mkdtempSync(join(tmpdir(), 'gate-meta-inventory-'))
try {
  write(fixtureRoot, 'scripts/sample-gate.mjs', 'process.exit(0)\n')
  write(fixtureRoot, 'scripts/test-sample-gate.mjs', 'process.exit(0)\n')
  write(fixtureRoot, 'infra/governance/providers/harness-registry.json', `${JSON.stringify({
    entries: [{ commands: [['node', 'scripts/test-sample-gate.mjs']] }],
  }, null, 2)}\n`)
  const document = { schemaVersion: 2, entries: [fixtureEntry()] }
  const valid = createGateMetaTestInventory({ root: fixtureRoot, exclusionDocument: document })
  assert.equal(valid.discoverable.length, 1)
  assert.equal(valid.runnable.length, 0)

  // 一支配對測試多跑同一族的閘:沒有同名測試的那幾支也算有配對;同名的優先;只跑現況(runGateBaseline)或只在註解裡提到的不算
  const family = [
    "import { runGateBaseline, runGateSelftestMeta } from '../../../lib/gate-selftest-meta.mjs'",
    "const BASE = ['scripts/gates/static/baseline-only-invariant.mjs', '--check']",
    "runGateSelftestMeta('scripts/gates/static/host-invariant.mjs')",
    "runGateSelftestMeta('scripts/gates/static/guest-invariant.mjs')",
    "runGateSelftestMeta('scripts/gates/static/own-invariant.mjs')",
    'runGateBaseline(BASE)',
    "// runGateSelftestMeta('scripts/gates/static/comment-invariant.mjs')",
    '',
  ].join('\n')
  for (const stem of ['host', 'guest', 'own', 'baseline-only', 'comment']) write(fixtureRoot, `scripts/gates/static/${stem}-invariant.mjs`, 'process.exit(0)\n')
  write(fixtureRoot, 'scripts/tests/gates/static/test-host-invariant.mjs', family)
  write(fixtureRoot, 'scripts/tests/gates/static/test-own-invariant.mjs', 'process.exit(0)\n')
  assert.deepEqual(
    createGateMetaTestInventory({ root: fixtureRoot, exclusionDocument: document }).runnable.map(({ stem, file, gateRel }) => `${stem} ← ${file} ${gateRel}`),
    [
      'guest-invariant ← test-host-invariant.mjs scripts/gates/static/guest-invariant.mjs',
      'host-invariant ← test-host-invariant.mjs scripts/gates/static/host-invariant.mjs',
      'own-invariant ← test-own-invariant.mjs scripts/gates/static/own-invariant.mjs',
    ],
  )

  // 沒有測試檔的閘:自己處理 --selftest → 自己配自己、執行單位就是閘的檔,自動進名單。看的是程式,不是字樣:
  // 認錯一支不理會旗標的閘,帶著 --selftest 跑只是把現況再跑一次、照樣結束碼 0,會被讀成「對照組被抓到」。
  // 前面兩種配對照舊優先:guest 與 own 也加上 --selftest,配對仍是原本那兩支測試檔。
  const readsFlag = "if (process.argv.includes('--selftest')) process.exit(0)\n"
  const selftestForms = {
    'argv-direct': [true, readsFlag],
    'argv-held': [true, 'const args = new Set(process.argv.slice(2))\nconst SELFTEST = args.has("--selftest")\n'],
    'argv-sliced': [true, "const argv = process.argv.slice(2)\nif (argv.indexOf('--selftest') >= 0) process.exit(0)\n"],
    'in-comment': [false, "// process.argv.includes('--selftest')\n"],
    'in-string': [false, 'const usage = "process.argv.includes(\'--selftest\')"\n'],
    'for-another-gate': [false, "spawnSync(process.execPath, ['scripts/gates/static/other-invariant.mjs', '--selftest'])\n"],
    'longer-flag': [false, "if (process.argv.includes('--selftest-only')) process.exit(0)\n"],
    'not-argv': [false, "const FLAGS = ['--selftest']\nif (FLAGS.includes('--selftest')) process.exit(0)\n"],
    'held-in-comment': [false, "// const args = process.argv\nif (args.includes('--selftest')) process.exit(0)\n"],
  }
  for (const [stem, [, source]] of Object.entries(selftestForms)) write(fixtureRoot, `scripts/gates/static/${stem}-invariant.mjs`, source)
  for (const stem of ['guest', 'own']) write(fixtureRoot, `scripts/gates/static/${stem}-invariant.mjs`, readsFlag)
  const withSelftests = createGateMetaTestInventory({ root: fixtureRoot, exclusionDocument: document }).runnable
  assert.deepEqual(
    withSelftests.filter(({ rel, gateRel }) => rel === gateRel).map(({ rel }) => rel).sort(),
    Object.entries(selftestForms).filter(([, [runs]]) => runs).map(([stem]) => `scripts/gates/static/${stem}-invariant.mjs`).sort(),
    'a gate without a test file is its own meta-test exactly when its code reads --selftest from argv',
  )
  assert.deepEqual(withSelftests.filter(({ stem }) => /^(?:guest|own)-/.test(stem)).map(({ file }) => file).sort(), ['test-host-invariant.mjs', 'test-own-invariant.mjs'])
  const gateMember = 'scripts/gates/static/argv-direct-invariant.mjs'
  const excludedGate = { ...fixtureEntry('argv-direct-invariant'), harness: gateMember }
  excludedGate.executionOwner = { ...excludedGate.executionOwner, command: ['node', gateMember] }
  assert.throws(
    () => createGateMetaTestInventory({ root: fixtureRoot, exclusionDocument: { schemaVersion: 2, entries: [excludedGate] } }),
    /cannot be excluded/,
    'an excluded gate would only run its baseline: the control group would be gone',
  )

  assert.throws(
    () => createGateMetaTestInventory({
      root: fixtureRoot,
      exclusionDocument: { schemaVersion: 2, entries: [fixtureEntry('ghost-gate')] },
    }),
    /ghost-gate is inert/,
    'an exclusion without a discovered gate/test pair must be rejected',
  )

  const misclassified = fixtureEntry()
  misclassified.executionClass = 'environmental-observation'
  assert.throws(
    () => createGateMetaTestInventory({
      root: fixtureRoot,
      exclusionDocument: { schemaVersion: 2, entries: [misclassified] },
    }),
    /environmental observation must be portability-excluded/,
    'class and portability policy must not contradict each other',
  )

  const ownerless = fixtureEntry()
  ownerless.executionOwner.command = ['node', 'scripts/test-some-other-gate.mjs']
  assert.throws(
    () => createGateMetaTestInventory({
      root: fixtureRoot,
      exclusionDocument: { schemaVersion: 2, entries: [ownerless] },
    }),
    /deterministic owner command must execute exactly/,
    'a deterministic exclusion without exact harness execution evidence must be rejected',
  )
} finally {
  rmSync(fixtureRoot, { recursive: true, force: true })
}

// ── Gate meta-test lanes(2026-10-14,SM2):每支恰好一個 lane、預算明文、remainder 由產生器算 ──
{
  // 現行 repo:harness-source-inventory.json 的 lane 宣告恰好分割現行 runnable(與 harness 驗證同一份實作)
  const document = JSON.parse(readFileSync(join(ROOT, 'infra/governance/providers/harness-source-inventory.json'), 'utf8'))
  const runnablePaths = inventory.runnable.map(({ rel }) => rel)
  assert.equal(validateGateMetaLanes(document.pairedMeta, { runnablePaths }), document.pairedMeta)
  assert.deepEqual(
    synchronizeGateMetaLaneMembers(document.pairedMeta, { runnablePaths }),
    document.pairedMeta,
    'remainder lane members are stale —— run npm run governance:generate',
  )
  for (const lane of document.pairedMeta.lanes) {
    assert.deepEqual(gateMetaLaneCommand(lane.id), ['node', 'scripts/tools/run-gate-meta-tests.mjs', '--lane', lane.id])
    assert.equal(isGateMetaLaneCommand(gateMetaLaneCommand(lane.id)), true)
  }
  assert.equal(isGateMetaLaneCommand(['node', 'scripts/tools/run-gate-meta-tests.mjs']), false, 'the bare runner is not a lane command')
  assert.equal(isGateMetaLaneCommand(['node', 'scripts/tools/run-gate-meta-tests.mjs', '--lane', 'Core']), false)

  const paths = ['scripts/test-a.mjs', 'scripts/test-b.mjs', 'scripts/test-c.mjs', 'scripts/test-d.mjs']
  const lane = (overrides) => ({
    id: 'core',
    storybook: 'absent',
    membership: 'remainder',
    memberTimeoutMs: 60_000,
    memberTimeoutOverrides: [],
    totalTimeoutMs: 600_000,
    members: [],
    ...overrides,
  })
  const browser = (overrides = {}) => lane({
    id: 'browser-1',
    storybook: 'lane-build',
    storybookBuildTimeoutMs: 300_000,
    membership: 'declared',
    members: ['scripts/test-b.mjs', 'scripts/test-d.mjs'],
    memberTimeoutOverrides: [{ path: 'scripts/test-d.mjs', timeoutMs: 120_000 }],
    ...overrides,
  })
  const document2 = (lanes) => ({ runner: 'scripts/tools/run-gate-meta-tests.mjs', lanes })

  // 成員怎麼跑:測試檔直接跑;閘經共用跑法跑(現況 + 對照組)。閘的成員結束碼 0 還要印出結果才算數,測試檔照舊只看結束碼
  const [gateMember, testMember] = ['scripts/gates/static/a-invariant.mjs', 'scripts/tests/gates/static/test-a-invariant.mjs']
  assert.deepEqual(gateMetaMemberArgs(gateMember), ['scripts/lib/gate-selftest-meta.mjs', gateMember])
  assert.deepEqual(gateMetaMemberArgs(testMember), [testMember])
  assert.equal(isGateMember('infra/governance/test/check-run-trust.test.mjs'), false, 'a suite member that merely starts with check- is not a gate')
  for (const [member, output, reported] of [
    [gateMember, `✓ baseline PASS(現況乾淨):${gateMember}\n✓ 對照組被抓到(閘在該紅的時候會紅):${gateMember}\n`, true],
    [gateMember, `· 略過:${gateMember} 缺 storybook-static(exit 2)\n`, true],
    [gateMember, `✓ baseline PASS(現況乾淨):${gateMember}\n`, false],
    [gateMember, '', false],
    [testMember, '', true],
  ]) assert.equal(gateMetaMemberReported(member, output), reported, `${member}:${JSON.stringify(output)}`)
  const good = synchronizeGateMetaLaneMembers(document2([browser(), lane()]), { runnablePaths: paths })
  assert.deepEqual(good.lanes.find(({ id }) => id === 'core').members, ['scripts/test-a.mjs', 'scripts/test-c.mjs'], 'remainder = runnable − declared')
  assert.deepEqual(gateMetaLaneMemberBudgets(good.lanes[0]), [
    { path: 'scripts/test-b.mjs', budgetMs: 60_000 },
    { path: 'scripts/test-d.mjs', budgetMs: 120_000 },
  ], 'per-test budget = explicit override, otherwise the lane default')

  const rejects = (lanes, pattern, why, runnable = paths) => assert.throws(
    () => validateGateMetaLanes(document2(lanes), { runnablePaths: runnable }),
    pattern,
    why,
  )
  const core = lane({ members: ['scripts/test-a.mjs', 'scripts/test-c.mjs'] })
  rejects([browser(), core], /in no lane/, 'a runnable meta-test without a lane must be rejected', [...paths, 'scripts/test-e.mjs'])
  rejects([browser(), lane({ members: ['scripts/test-a.mjs', 'scripts/test-b.mjs', 'scripts/test-c.mjs'] })], /declared in two lanes/, 'one test in two lanes would run twice')
  rejects([browser({ members: ['scripts/test-b.mjs', 'scripts/test-d.mjs', 'scripts/test-z.mjs'] }), core], /not runnable gate meta-tests/, 'a renamed or removed member must be named, not silently dropped')
  rejects([browser(), lane({ storybook: 'lane-build', storybookBuildTimeoutMs: 1_000, members: core.members })], /must be storybook "absent"/, 'the default lane may not silently provide a build')
  rejects([browser({ membership: 'remainder' }), core], /exactly one lane must have membership "remainder"/, 'two remainder lanes are ambiguous')
  rejects([core, browser()], /sorted/, 'lanes must be sorted by id')
  assert.doesNotThrow(() => validateGateMetaLanes(
    document2([browser(), lane({ members: ['scripts/gates/static/a-invariant.mjs', 'scripts/test-a.mjs', 'scripts/test-c.mjs'] })]),
    { runnablePaths: [...paths, 'scripts/gates/static/a-invariant.mjs'] },
  ), 'a gate that carries its own --selftest is a lane member under its own path')
  rejects([browser(), lane({ members: ['scripts/lib/helper.mjs', ...core.members] })], /neither a test-\*\.mjs nor a checker gate/, 'a helper is not something a lane can run', [...paths, 'scripts/lib/helper.mjs'])
  const unbudgetedBuild = browser()
  delete unbudgetedBuild.storybookBuildTimeoutMs
  rejects([unbudgetedBuild, core], /keys must be exactly/, 'a lane-build lane must declare its build budget')
  rejects([browser(), lane({ members: core.members, storybookBuildTimeoutMs: 1_000 })], /keys must be exactly/, 'an absent lane may not carry a build budget')
  rejects([browser({ memberTimeoutOverrides: [{ path: 'scripts/test-a.mjs', timeoutMs: 120_000 }] }), core], /non-member/, 'an override for a test outside the lane is meaningless')
  rejects([browser({ memberTimeoutOverrides: [{ path: 'scripts/test-d.mjs', timeoutMs: 60_000 }] }), core], /repeats the lane default/, 'a redundant override hides the real default')
  rejects([browser({ memberTimeoutOverrides: [{ path: 'scripts/test-d.mjs', timeoutMs: 999_999 }] }), core], /between 1000 and 600000/, 'a per-test budget larger than the lane budget is a lie')
  rejects(
    [browser({ totalTimeoutMs: 300_000 + 120_000 + GATE_META_LANE_CLEANUP_RESERVE_MS - 1 }), core],
    /cannot fit storybook build/,
    'the largest test must still get its full budget after the build and before the cleanup reserve',
  )
  assert.doesNotThrow(() => validateGateMetaLanes(
    document2([browser({ totalTimeoutMs: 300_000 + 120_000 + GATE_META_LANE_CLEANUP_RESERVE_MS }), core]),
    { runnablePaths: paths },
  ), 'the exact floor (build + largest budget + cleanup reserve) is accepted')
  assert.throws(
    () => synchronizeGateMetaLaneMembers(document2([browser({ members: ['scripts/test-b.mjs', 'scripts/test-z.mjs'], memberTimeoutOverrides: [] }), lane()]), { runnablePaths: paths }),
    /scripts\/test-z\.mjs@browser-1/,
    'the generator names a stale declared member instead of dropping it into the remainder lane',
  )

  // 不建 Storybook 的 lane 可以不只一條(2026-12-24 core 拆成平行的三段):拆出去的是人寫的宣告、remainder 自動收剩下的;
  // 兩段都列同一支、或拆出去的 lane 收了需要建置的那支,照樣紅
  const split = (overrides = {}) => lane({ id: 'core-2', membership: 'declared', members: ['scripts/test-c.mjs'], ...overrides })
  assert.deepEqual(
    synchronizeGateMetaLaneMembers(document2([browser(), lane(), split()]), { runnablePaths: paths }).lanes.map(({ id, members }) => [id, members]),
    [['browser-1', ['scripts/test-b.mjs', 'scripts/test-d.mjs']], ['core', ['scripts/test-a.mjs']], ['core-2', ['scripts/test-c.mjs']]],
    'the remainder lane keeps everything the split-off lane does not declare',
  )
  rejects([browser(), core, split()], /scripts\/test-c\.mjs is declared in two lanes:core and core-2/, 'a split-off test left in the remainder would run twice')
  assert.throws(
    () => validateGateMetaLanes(document2([browser(), lane({ members: ['scripts/test-a.mjs'] }), split()]), { runnablePaths: paths, storybookRequiredPaths: ['scripts/test-c.mjs'] }),
    /scripts\/test-c\.mjs@core-2/,
    'a split-off lane without a build may not hold a test that needs one',
  )

  // 需要 storybook-static 的 meta-test 不得落在 storybook "absent" 的 lane(2026-12-06,BL-055 夜間 core lane 8 支放錯 lane)—— 兩面對照:
  // 同一支 test-c 在 absent 的 core → 紅且指名「路徑@lane」;同一份宣告、需要建置的是 lane-build 裡的 test-d → 過;
  // 產生器(synchronize)不得把需要建置、卻沒宣告的那支默默收進 remainder,而是指名它。
  const needsBuild = (required) => ({ runnablePaths: paths, storybookRequiredPaths: required })
  assert.throws(
    () => validateGateMetaLanes(document2([browser(), core]), needsBuild(['scripts/test-c.mjs'])),
    /storybook "absent" lane[^]*scripts\/test-c\.mjs@core/,
    'a meta-test that needs storybook-static in the absent remainder lane must be named with its lane',
  )
  assert.doesNotThrow(
    () => validateGateMetaLanes(document2([browser(), core]), needsBuild(['scripts/test-d.mjs'])),
    'the same requirement inside a lane-build lane is accepted',
  )
  assert.throws(
    () => synchronizeGateMetaLaneMembers(document2([browser(), lane()]), needsBuild(['scripts/test-a.mjs', 'scripts/test-c.mjs'])),
    /scripts\/test-a\.mjs@core, scripts\/test-c\.mjs@core/,
    'the generator names every undeclared storybook meta-test instead of parking it in the remainder lane',
  )
  // 判定式本身也要兩面:真 repo 裡會讀 storybook-static 的閘(分道直接列它)→ 需要;純原始碼的 meta-test → 不需要;
  // 原始碼打包進空白頁、不讀建置的瀏覽器閘(core 裡的 datepicker 那支)→ 不需要(它留在 core 是對的)。
  assert.equal(gateMetaTestRequiresStorybookBuild(ROOT, 'scripts/gates/browser/coachmark-corner-invariant.mjs'), true)
  assert.equal(gateMetaTestRequiresStorybookBuild(ROOT, 'scripts/tests/gates/static/test-governance-build-graph.mjs'), false)
  assert.equal(gateMetaTestRequiresStorybookBuild(ROOT, 'scripts/gates/browser/datepicker-range-active-underline-invariant.mjs'), false)
  // `const GATE = 'scripts/x.mjs'` 再 `runGateSelftestMeta(GATE)` 的寫法(17 支用它;2026-12-06 規格核對 M1:原本認不出,
  // 放回 core 時產生器與 --check 都照綠)。兩面:同一支閘,const 寫法與字面寫法都判需要;閘不讀建置 → 兩種寫法都不需要;
  // 真 repo 的 global-body-font(const 寫法、閘讀 storybook-static)→ 需要(放進 core 由 --check 指名,報告記兩面實跑);
  // 刻意跑在 core 的 hover-reveal-uniform-actions → 不需要。
  const fixtureRoot = mkdtempSync(join(tmpdir(), 'gate-meta-const-'))
  try {
    mkdirSync(join(fixtureRoot, 'scripts'), { recursive: true })
    const write = (path, text) => writeFileSync(join(fixtureRoot, path), text)
    write('scripts/build-gate.mjs', "requireFreshStorybookBuild('x')\n")
    write('scripts/source-gate.mjs', "console.log('source only')\n")
    write('scripts/test-const-build.mjs', "const GATE = 'scripts/build-gate.mjs'\nrunGateSelftestMeta(GATE, { selftestArgs: ['--selftest'] })\n")
    write('scripts/test-literal-build.mjs', "runGateSelftestMeta('scripts/build-gate.mjs')\n")
    write('scripts/test-const-source.mjs', "const GATE = 'scripts/source-gate.mjs'\nrunGateSelftestMeta(GATE)\n")
    assert.equal(gateMetaTestRequiresStorybookBuild(fixtureRoot, 'scripts/test-const-build.mjs'), true, 'the const GATE form must follow the named gate')
    assert.equal(gateMetaTestRequiresStorybookBuild(fixtureRoot, 'scripts/test-literal-build.mjs'), true)
    assert.equal(gateMetaTestRequiresStorybookBuild(fixtureRoot, 'scripts/test-const-source.mjs'), false, 'a const gate that never reads the build is not flagged')
  } finally {
    rmSync(fixtureRoot, { recursive: true, force: true })
  }
  assert.equal(gateMetaTestRequiresStorybookBuild(ROOT, 'scripts/tests/gates/browser/test-global-body-font-invariant.mjs'), true)
  assert.equal(gateMetaTestRequiresStorybookBuild(ROOT, 'scripts/tests/gates/browser/test-hover-reveal-uniform-actions-invariant.mjs'), false)
}

console.log('✅ gate meta-test inventory is single-source, classified, non-inert, and execution-owner backed')
