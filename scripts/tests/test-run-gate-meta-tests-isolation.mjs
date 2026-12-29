#!/usr/bin/env node
// @implements packages/design-system/ds-canonical/references/governance-audit-coverage.md#覆蓋表 「`run-gate-meta-tests.mjs`(一次性 disposable snapshot 內執行 paired mutation tests)」
// @implements infra/governance/providers/harness-authority-contracts.json#entries.entryId=fake-green-ratchet 「Gate meta-tests execute in a disposable snapshot whose caller bytes, modes, types and Git state are fingerprinted before and after.」
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import {
  chmodSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  readlinkSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, posix, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { REFERENCE_STORYBOOK, bringReferenceBuild, collectMemberDiagnostics, fitAnnotationMessage, gateMetaBudgetWarnings, gateMetaFailureAnnotations, laneResultFailed, memberDiagnosticsTrigger, printResult, runGateMetaTests } from '../tools/run-gate-meta-tests.mjs'
import { describeEscaped, escapedDescendants } from '../lib/member-process.mjs'
import { ANNOTATION_MESSAGE_LIMIT } from '../gates/static/ci-tail-keep-annotations.mjs'
import {
  captureFrozenRepositoryManifest,
  createDisposableRepositorySnapshot,
  removeDisposableRepositorySnapshot,
  verifySnapshotAgainstManifest,
} from '../lib/disposable-repository-snapshot.mjs'
import { captureDeepAuditSnapshot } from '../lib/deep-audit-evidence-contract.mjs'

const NO_EXCLUSIONS = Object.freeze({ schemaVersion: 2, entries: [] })
const RUNNER = 'scripts/tools/run-gate-meta-tests.mjs'

// 單一 remainder lane(storybook absent)的 lane 文件:fixture 的全部 meta-test 都在這一條。
function singleLane(members, { memberTimeoutMs = 30_000, totalTimeoutMs = 150_000, memberTimeoutOverrides = [] } = {}) {
  return {
    runner: RUNNER,
    lanes: [{
      id: 'core',
      storybook: 'absent',
      membership: 'remainder',
      memberTimeoutMs,
      memberTimeoutOverrides,
      totalTimeoutMs,
      members: members.map(stem => `scripts/test-${stem}.mjs`).sort(),
    }],
  }
}

async function withBrowserlessNestedFixtureEnvironment(callback) {
  const hadExplicitRuntime = Object.hasOwn(process.env, 'PLAYWRIGHT_BROWSERS_PATH')
  const explicitRuntime = process.env.PLAYWRIGHT_BROWSERS_PATH
  delete process.env.PLAYWRIGHT_BROWSERS_PATH
  assert.equal(Object.hasOwn(process.env, 'PLAYWRIGHT_BROWSERS_PATH'), false)
  try {
    return await callback()
  } finally {
    if (hadExplicitRuntime) process.env.PLAYWRIGHT_BROWSERS_PATH = explicitRuntime
    else delete process.env.PLAYWRIGHT_BROWSERS_PATH
    assert.equal(Object.hasOwn(process.env, 'PLAYWRIGHT_BROWSERS_PATH'), hadExplicitRuntime)
    assert.equal(process.env.PLAYWRIGHT_BROWSERS_PATH, explicitRuntime)
  }
}

function git(root, args) {
  return execFileSync('git', ['-C', root, ...args], { encoding: 'utf8' }).trim()
}

function write(root, path, value, mode = 0o644) {
  const target = join(root, path)
  mkdirSync(dirname(target), { recursive: true })
  writeFileSync(target, value)
  chmodSync(target, mode)
}

function tree(root, current = root) {
  const rows = []
  for (const name of readdirSync(current).sort()) {
    const path = join(current, name)
    const rel = relative(root, path).split('\\').join('/')
    const info = lstatSync(path)
    const mode = (info.mode & 0o7777).toString(8)
    if (info.isSymbolicLink()) rows.push(['link', rel, mode, readlinkSync(path)])
    else if (info.isDirectory()) rows.push(['dir', rel, mode], ...tree(root, path))
    else if (info.isFile()) rows.push(['file', rel, mode, readFileSync(path).toString('base64')])
    else rows.push(['special', rel, mode])
  }
  return rows
}

function fixture() {
  const root = mkdtempSync(join(tmpdir(), 'gate-meta-caller-'))
  git(root, ['init', '-q'])
  git(root, ['config', 'user.name', 'Gate Meta Test'])
  git(root, ['config', 'user.email', 'gate-meta@example.invalid'])
  write(root, '.gitignore', 'node_modules/\nignored-secret/\n')
  mkdirSync(join(root, 'ignored-secret'), { recursive: true })
  write(root, 'ignored-secret/credential.txt', 'must-never-enter-snapshot\n')
  symlinkSync('/definitely-not-a-snapshot-input', join(root, 'ignored-secret', 'escape-link'))
  execFileSync('mkfifo', [join(root, 'ignored-secret', 'special-pipe')])
  write(root, 'target.txt', 'committed\n')
  write(root, 'authority-baseline/visual.txt', 'canonical-authority-bytes\n')
  write(root, 'mirror-baseline/visual.txt', 'legacy-mirror-bytes-must-not-be-read-through-link\n')
  write(root, 'packages/workspace/workspace.txt', 'workspace-caller\n')
  write(root, 'packages/workspace/node_modules/workspace-only/sentinel.txt', 'workspace-dependency-caller\n')
  write(root, 'node_modules/probe/sentinel.txt', 'dependency-caller\n')
  write(root, 'node_modules/probe/node_modules/nested-cli/bin.mjs', 'nested-cli-caller\n')
  mkdirSync(join(root, 'node_modules/probe/node_modules/.bin'), { recursive: true })
  symlinkSync('../nested-cli/bin.mjs', join(root, 'node_modules/probe/node_modules/.bin/nested-cli'))
  write(root, 'node_modules/.package-lock.json', JSON.stringify({
    lockfileVersion: 3,
    packages: {
      'node_modules/probe': { version: '1.0.0' },
      'node_modules/probe/node_modules/nested-cli': { version: '1.0.0' },
      'node_modules/@fixture/workspace': { link: true, resolved: 'packages/workspace' },
      'packages/workspace/node_modules/workspace-only': { version: '1.0.0' },
    },
  }))
  mkdirSync(join(root, 'node_modules/@fixture'), { recursive: true })
  symlinkSync('../../packages/workspace', join(root, 'node_modules/@fixture/workspace'))
  write(root, 'scripts/crash-probe.mjs', 'process.exit(0)\n')
  write(root, 'scripts/test-crash-probe.mjs', `
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { chmodSync, existsSync, lstatSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
const callerHome = ${JSON.stringify(process.env.HOME ?? '')}
assert.equal(process.env.INIT_CWD, process.env.GOVERNANCE_DISPOSABLE_SNAPSHOT_ROOT)
const runtimeParent = dirname(process.env.GOVERNANCE_DISPOSABLE_SNAPSHOT_ROOT)
assert.notEqual(process.env.HOME ?? '', callerHome)
assert.notEqual(process.env.HOME, process.env.GOVERNANCE_DISPOSABLE_SNAPSHOT_ROOT)
assert.equal(resolve(process.env.HOME), join(runtimeParent, 'runtime', 'home'))
for (const key of ['TMPDIR', 'TMP', 'TEMP', 'XDG_CACHE_HOME', 'npm_config_cache', 'NPM_CONFIG_CACHE', 'COREPACK_HOME']) {
  const target = resolve(process.env[key])
  const rel = relative(runtimeParent, target)
  assert.equal(isAbsolute(rel) || rel === '..' || rel.startsWith('..' + sep), false, key + ' escaped disposable runtime')
}
assert.equal(readFileSync('target.txt', 'utf8'), 'working\\n')
assert.equal(execFileSync('git', ['show', ':target.txt'], { encoding: 'utf8' }), 'staged\\n')
assert.equal(execFileSync('git', ['show', 'HEAD:target.txt'], { encoding: 'utf8' }), 'committed\\n')
assert.match(execFileSync('git', ['ls-files', '-s', '--', 'target.txt'], { encoding: 'utf8' }), /^100644 /)
assert.equal(lstatSync('target.txt').mode & 0o777, 0o755)
assert.equal(existsSync('untracked.txt'), true)
assert.equal(existsSync('ignored-secret'), false)
assert.equal(readFileSync('node_modules/probe/sentinel.txt', 'utf8'), 'dependency-caller\\n')
assert.equal(readFileSync('node_modules/probe/node_modules/.bin/nested-cli', 'utf8'), 'nested-cli-caller\\n')
assert.equal(readFileSync('packages/workspace/node_modules/workspace-only/sentinel.txt', 'utf8'), 'workspace-dependency-caller\\n')
assert.equal(realpathSync('node_modules/@fixture/workspace'), realpathSync('packages/workspace'))
writeFileSync('target.txt', 'MUTATED-IN-SNAPSHOT\\n')
chmodSync('target.txt', 0o644)
writeFileSync('node_modules/probe/sentinel.txt', 'MUTATED-DEPENDENCY-VIEW\\n')
writeFileSync('node_modules/probe/node_modules/nested-cli/bin.mjs', 'MUTATED-NESTED-DEPENDENCY\\n')
writeFileSync('packages/workspace/node_modules/workspace-only/sentinel.txt', 'MUTATED-WORKSPACE-DEPENDENCY\\n')
writeFileSync('node_modules/@fixture/workspace/workspace.txt', 'MUTATED-WORKSPACE-VIA-DEPENDENCY\\n')
writeFileSync('crash-residue.txt', 'must die with snapshot\\n')
writeFileSync(join(tmpdir(), 'crash-temp-residue.txt'), 'must die with snapshot runtime\\n')
process.kill(process.pid, 'SIGKILL')
`)
  git(root, ['add', '.'])
  git(root, ['commit', '-qm', 'fixture'])
  write(root, 'target.txt', 'staged\n')
  git(root, ['add', 'target.txt'])
  write(root, 'target.txt', 'working\n')
  chmodSync(join(root, 'target.txt'), 0o755)
  write(root, 'untracked.txt', 'untracked-current-bytes\n', 0o600)
  rmSync(join(root, 'mirror-baseline'), { recursive: true, force: true })
  symlinkSync('authority-baseline', join(root, 'mirror-baseline'))
  return root
}

{
  const root = fixture()
  try {
    const before = tree(root)
    const frozen = captureDeepAuditSnapshot(root)
    assert.equal(frozen.inventory.find((row) => row.path === 'target.txt')?.mode, '100755')
    assert.equal(frozen.inventory.find((row) => row.path === 'mirror-baseline')?.kind, 'symlink')
    const shadowed = frozen.inventory.find((row) => row.path === 'mirror-baseline/visual.txt')
    assert.deepEqual(shadowed, {
      path: 'mirror-baseline/visual.txt',
      kind: 'missing',
      mode: '100644',
      bytes: 0,
      sha256: shadowed.sha256,
    })
    assert.notEqual(shadowed.sha256, frozen.inventory.find((row) => row.path === 'authority-baseline/visual.txt')?.sha256)
    const result = await withBrowserlessNestedFixtureEnvironment(() => runGateMetaTests({
      root,
      dependencyRoot: root,
      exclusionDocument: NO_EXCLUSIONS,
      pairedMetaDocument: singleLane(['crash-probe']),
      log: () => {},
    }))
    assert.equal(result.total, 1)
    assert.equal(result.discoverable, 1)
    assert.equal(result.ran, 1)
    assert.deepEqual(result.excludedByClass, {
      'deterministic-isolated': [],
      'environmental-observation': [],
    })
    assert.equal(result.pass, 0)
    assert.equal(result.failed.length, 1)
    assert.equal(result.failed[0].status, 'failed')
    assert.match(String(result.failed[0].code), /SIGKILL|unknown/)
    assert.deepEqual(result.callerDrift, [])
    assert.equal(result.cleaned, true)
    assert.deepEqual(tree(root), before, 'crashed mutation probe changed caller bytes/modes/types or Git state')
    assert.equal(readFileSync(join(root, 'target.txt'), 'utf8'), 'working\n')
    assert.equal((lstatSync(join(root, 'target.txt')).mode & 0o777), 0o755)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
}

{
  const root = fixture()
  let snapshot = null
  try {
    const frozen = captureFrozenRepositoryManifest(root)
    assert.equal(frozen.inventory.find((row) => row.path === 'target.txt')?.mode, '100755')
    chmodSync(join(root, 'target.txt'), 0o644)
    assert.throws(
      () => {
        snapshot = createDisposableRepositorySnapshot({ root, dependencyRoot: root, manifest: frozen })
      },
      /manifest path executable mode changed before materialization:target\.txt/,
    )
    assert.equal(snapshot, null)
  } finally {
    removeDisposableRepositorySnapshot(snapshot)
    rmSync(root, { recursive: true, force: true })
  }
}

{
  const root = fixture()
  const outside = mkdtempSync(join(tmpdir(), 'dependency-root-outside-'))
  let snapshot = null
  try {
    const frozen = captureFrozenRepositoryManifest(root)
    snapshot = createDisposableRepositorySnapshot({ root, dependencyRoot: root, manifest: frozen })
    const dependencyRoots = snapshot.dependencyViews.map(({ label }) => label)
    assert.deepEqual(dependencyRoots, ['node_modules', 'packages/workspace/node_modules'])
    assert.throws(
      () => verifySnapshotAgainstManifest(snapshot.snapshotRoot, frozen, { dependencyRoots: ['node_modules'] }),
      /snapshot contains a path outside the frozen manifest:packages\/workspace\/node_modules/,
    )
    const verified = verifySnapshotAgainstManifest(snapshot.snapshotRoot, frozen, { dependencyRoots })
    assert.equal(verified.inventoryEntries, frozen.inventory.length)

    write(outside, 'sentinel.txt', 'outside-unchanged\n')
    const workspaceDependencies = join(snapshot.snapshotRoot, 'packages/workspace/node_modules')
    rmSync(workspaceDependencies, { recursive: true, force: true })
    symlinkSync(relative(dirname(workspaceDependencies), outside), workspaceDependencies)
    assert.throws(
      () => verifySnapshotAgainstManifest(snapshot.snapshotRoot, frozen, { dependencyRoots }),
      /dependency root is not a real directory:packages\/workspace\/node_modules/,
    )
    assert.equal(readFileSync(join(outside, 'sentinel.txt'), 'utf8'), 'outside-unchanged\n')
  } finally {
    removeDisposableRepositorySnapshot(snapshot)
    rmSync(root, { recursive: true, force: true })
    rmSync(outside, { recursive: true, force: true })
  }
}

{
  const root = mkdtempSync(join(tmpdir(), 'snapshot-invalid-shadow-topology-'))
  try {
    symlinkSync('target', join(root, 'alias'))
    assert.throws(() => verifySnapshotAgainstManifest(root, {
      inventory: [
        { path: 'alias', kind: 'symlink', mode: '120000', bytes: 6, sha256: '0'.repeat(64) },
        { path: 'alias/child', kind: 'file', mode: '100644', bytes: 1, sha256: '1'.repeat(64) },
      ],
    }), /non-missing descendant below symlink leaf/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
}

{
  const root = fixture()
  const outside = mkdtempSync(join(tmpdir(), 'gate-meta-outside-'))
  try {
    write(outside, 'sentinel.txt', 'outside-unchanged\n')
    symlinkSync(relative(join(root, 'node_modules'), outside), join(root, 'node_modules/escape-parent'))
    const before = tree(root)
    await assert.rejects(
      () => withBrowserlessNestedFixtureEnvironment(() => runGateMetaTests({
        root,
        dependencyRoot: root,
        exclusionDocument: NO_EXCLUSIONS,
        pairedMetaDocument: singleLane(['crash-probe']),
        log: () => {},
      })),
      /symbolic link escapes repository/,
    )
    assert.deepEqual(tree(root), before)
    assert.equal(readFileSync(join(outside, 'sentinel.txt'), 'utf8'), 'outside-unchanged\n')
  } finally {
    rmSync(root, { recursive: true, force: true })
    rmSync(outside, { recursive: true, force: true })
  }
}

{
  const root = mkdtempSync(join(tmpdir(), 'snapshot-missing-symlink-'))
  try {
    symlinkSync('does-not-exist', join(root, 'expected-missing'))
    assert.throws(() => verifySnapshotAgainstManifest(root, {
      inventory: [{ path: 'expected-missing', kind: 'missing', mode: '100644', bytes: 0, sha256: '0'.repeat(64) }],
    }), /tracked-missing path materialized unexpectedly/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
}

// ── Lanes(2026-10-14,待辦總帳 SM2):逐支即時印出、單支預算點名、lane 預算點名、storybook 只由 lane 建 ──
// 最小 lane fixture:每個成員 = scripts/<stem>.mjs(閘,恆綠)+ scripts/test-<stem>.mjs(給定的 meta-test 原始碼)。
function laneFixture(members, { npm = null } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'gate-meta-lane-'))
  git(root, ['init', '-q'])
  git(root, ['config', 'user.name', 'Gate Meta Test'])
  git(root, ['config', 'user.email', 'gate-meta@example.invalid'])
  write(root, '.gitignore', 'node_modules/\nstorybook-static/\n*.marker\n')
  write(root, 'package.json', '{"name":"gate-meta-lane-fixture","private":true}\n')
  write(root, 'node_modules/.package-lock.json', JSON.stringify({ lockfileVersion: 3, packages: {} }))
  if (npm) write(root, 'node_modules/.bin/npm', npm, 0o755)
  for (const [stem, source] of Object.entries(members)) {
    write(root, `scripts/${stem}.mjs`, 'process.exit(0)\n')
    write(root, `scripts/test-${stem}.mjs`, source)
  }
  git(root, ['add', '.'])
  git(root, ['commit', '-qm', 'lane fixture'])
  return root
}

const sleep = (ms) => new Promise(done => setTimeout(done, ms))

{
  // (1) 開始 / 結束行當下就印(handshake:成員要等「開始」那行被印出來才會結束 —— 輸出若照舊存到最後才印,這支會卡到逾時而紅)
  // (2) 超過單支預算 → 點名、而且整個行程群組(含孫行程)被收掉;(3) storybook absent 的 lane 裡「缺 storybook-static」的略過 = 放錯 lane;
  // (4) 環境略過照舊計 pass 但列出;(5) 成員在快照裡留下 0o500 目錄,快照照樣移得掉
  const outside = mkdtempSync(join(tmpdir(), 'gate-meta-lane-outside-'))
  const release = join(outside, 'release')
  const sentinel = join(outside, 'grandchild-survived')
  const grandchild = join(outside, 'grandchild.mjs')
  writeFileSync(grandchild, `import { writeFileSync } from 'node:fs'\nsetTimeout(() => writeFileSync(${JSON.stringify(sentinel)}, 'survived\\n'), 3000)\n`)
  const root = laneFixture({
    'a-handshake': `import { existsSync } from 'node:fs'\nconst started = Date.now()\nconst wait = setInterval(() => {\n  if (existsSync(${JSON.stringify(release)})) { clearInterval(wait); process.exit(0) }\n  if (Date.now() - started > 15000) { clearInterval(wait); console.error('start line never streamed'); process.exit(7) }\n}, 25)\n`,
    'b-hang-with-grandchild': `import { spawn } from 'node:child_process'\nspawn(process.execPath, ['--', ${JSON.stringify(grandchild)}], { stdio: 'ignore' })\nsetInterval(() => {}, 1000)\n`,
    'c-needs-storybook': `console.log('· 略過:scripts/c-needs-storybook.mjs 缺 storybook-static(exit 2)—— 這是缺前置,不是產品壞掉;')\nprocess.exit(0)\n`,
    'd-env-skip': `console.log('· 略過:scripts/d-env-skip.mjs 起不了環境(exit 0;閘印了 SKIPPED-ENV 或 Playwright 啟動失敗)')\nprocess.exit(0)\n`,
    'e-readonly-residue': `import { chmodSync, mkdirSync, writeFileSync } from 'node:fs'\nimport { tmpdir } from 'node:os'\nimport { join } from 'node:path'\nconst locked = join(tmpdir(), 'locked')\nmkdirSync(join(locked, 'inner'), { recursive: true })\nwriteFileSync(join(locked, 'inner', 'residue.txt'), 'x')\nchmodSync(locked, 0o500)\nprocess.exit(0)\n`,
  })
  try {
    const before = tree(root)
    const lines = []
    let killedAt = 0
    const result = await withBrowserlessNestedFixtureEnvironment(() => runGateMetaTests({
      root,
      dependencyRoot: root,
      exclusionDocument: NO_EXCLUSIONS,
      pairedMetaDocument: singleLane(['a-handshake', 'b-hang-with-grandchild', 'c-needs-storybook', 'd-env-skip', 'e-readonly-residue'], {
        memberTimeoutMs: 20_000,
        totalTimeoutMs: 200_000,
        memberTimeoutOverrides: [{ path: 'scripts/test-b-hang-with-grandchild.mjs', timeoutMs: 1_500 }],
      }),
      log: (line) => {
        lines.push(line)
        if (line.includes('▶ test-a-handshake.mjs')) writeFileSync(release, 'go\n')
        if (line.includes('⏱ test-b-hang-with-grandchild.mjs')) killedAt = Date.now()
      },
    }))
    const statuses = Object.fromEntries(result.timings.map(timing => [timing.stem, timing.status]))
    assert.deepEqual(statuses, {
      'a-handshake': 'passed',
      'b-hang-with-grandchild': 'timed-out',
      'c-needs-storybook': 'misassigned',
      'd-env-skip': 'skipped',
      'e-readonly-residue': 'passed',
    }, lines.join('\n'))
    assert.deepEqual(result.failed.map(({ stem, status }) => [stem, status]), [
      ['b-hang-with-grandchild', 'timed-out'],
      ['c-needs-storybook', 'misassigned'],
    ])
    assert.equal(result.failed[0].budgetMs, 1_500)
    assert.ok(result.failed[0].durationMs < 1_500 + 2_000 + 5_000, `budget kill took ${result.failed[0].durationMs}ms`)
    assert.deepEqual(result.skipped, ['d-env-skip'])
    assert.equal(result.pass, 3)
    assert.deepEqual(result.notRun, [])
    assert.equal(laneResultFailed(result), true)
    // 每支都是「開始」在前、「結束」在後,而且下一支的開始在上一支的結束之後 —— 逐支即時,不是最後一次倒出來
    const marks = lines.filter(line => /\[gate-meta core \d\/5\] [▶✓✗⏱·]/u.test(line)).map(line => line.replace(/^.*\] (\S) (test-[^ (]+).*$/u, '$1 $2'))
    assert.deepEqual(marks, [
      '▶ test-a-handshake.mjs', '✓ test-a-handshake.mjs',
      '▶ test-b-hang-with-grandchild.mjs', '⏱ test-b-hang-with-grandchild.mjs',
      '▶ test-c-needs-storybook.mjs', '✗ test-c-needs-storybook.mjs',
      '▶ test-d-env-skip.mjs', '· test-d-env-skip.mjs',
      '▶ test-e-readonly-residue.mjs', '✓ test-e-readonly-residue.mjs',
    ], lines.join('\n'))
    assert.match(lines.find(line => line.includes('⏱ test-b-hang-with-grandchild.mjs')), /超過單支預算 1\.5s/)
    assert.match(lines.find(line => line.includes('✗ test-c-needs-storybook.mjs')), /放錯 lane/)
    assert.match(lines.at(-1), /lane 結束:通過 2、略過 1、紅 2、沒跑到 0/)
    assert.deepEqual(result.callerDrift, [])
    assert.equal(result.cleaned, true, 'a 0o500 directory left inside the snapshot must not keep the snapshot on disk')
    assert.deepEqual(tree(root), before)
    // 孫行程排在 3 秒後寫檔;單支預算到點時整個行程群組被終止,所以它永遠寫不出來
    await sleep(Math.max(0, killedAt + 3_500 - Date.now()))
    assert.equal(existsSync(sentinel), false, 'a grandchild of a timed-out meta-test survived the process-group kill')
  } finally {
    rmSync(root, { recursive: true, force: true })
    rmSync(outside, { recursive: true, force: true })
  }
}

{
  // 成員是閘自己(沒有另寫測試檔):經真的共用跑法跑,現況與對照組兩面都算數,印出來的名字是閘的檔名。
  // 全部閘走同一條指令,所以再驗一面:共用跑法默默不跑(結束碼 0、什麼都沒印)時,閘的成員全部要紅,不能一起綠。
  const SHARED = 'scripts/lib/gate-selftest-meta.mjs'
  const repository = fileURLToPath(new URL('../..', import.meta.url))
  const gate = (baseline, control) => `if (process.argv.includes('--selftest')) { ${control} } else { ${baseline} }\n`
  const [green, caught] = ["console.log('✅ PASS')", "console.log('✓ 合成違規被抓到')"]
  const GATES = {
    'a-both-sides-hold': [gate(green, caught), 'passed'],
    'b-control-never-red': [gate(green, "console.log('✗ 合成違規沒被抓到'); process.exitCode = 1"), 'failed'],
    'c-red-now': [gate("console.log('✗ 1 條不符'); process.exitCode = 1", caught), 'failed'],
    'd-needs-build': [gate("console.log('✗ MISSING-BUILD'); process.exitCode = 2", caught), 'misassigned'],
  }
  const file = (stem) => `gates/static/${stem}-invariant.mjs`
  const runGates = async (sharedRuns) => {
    const root = laneFixture({})
    try {
      const bring = (path) => {
        if (existsSync(join(root, path))) return
        const text = readFileSync(join(repository, path), 'utf8')
        write(root, path, text)
        for (const [, spec] of text.matchAll(/^(?:import|export|\}) .*?from '(\.[^']+)'/gmu)) bring(posix.join(posix.dirname(path), spec))
      }
      if (sharedRuns) bring(SHARED)
      else write(root, SHARED, 'export {}\n')
      write(root, 'node_modules/playwright/package.json', '{"name":"playwright","version":"0.0.0","type":"module","exports":"./index.mjs"}\n')
      write(root, 'node_modules/playwright/index.mjs', 'export const chromium = {}\n')
      for (const [stem, [source]] of Object.entries(GATES)) write(root, `scripts/${file(stem)}`, source)
      const document = singleLane([])
      document.lanes[0].members = Object.keys(GATES).map((stem) => `scripts/${file(stem)}`)
      const lines = []
      const result = await withBrowserlessNestedFixtureEnvironment(() => runGateMetaTests({
        root, dependencyRoot: root, exclusionDocument: NO_EXCLUSIONS, pairedMetaDocument: document, log: line => lines.push(line),
      }))
      assert.equal(laneResultFailed(result), true)
      return { result, lines, statuses: result.timings.map((timing) => [timing.file, timing.status]) }
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  }
  const real = await runGates(true)
  assert.deepEqual(real.statuses, Object.entries(GATES).map(([stem, [, status]]) => [file(stem), status]), real.lines.join('\n'))
  assert.match(real.result.failed.find(({ stem }) => stem.startsWith('b-')).detail, /零證據/u, '對照組永遠抓不到的閘要紅,而且說得出是哪一面')
  assert.deepEqual(gateMetaFailureAnnotations(real.result).map(line => line.slice(0, line.indexOf('::', 2))), ['b-control-never-red', 'c-red-now', 'd-needs-build']
    .map((stem) => `::error title=gate-meta core ${stem}-invariant.mjs`))
  const silent = await runGates(false)
  assert.deepEqual(silent.statuses, Object.keys(GATES).map((stem) => [file(stem), 'failed']), silent.lines.join('\n'))
  assert.equal(silent.lines.filter((line) => line.includes('沒印出對照組的結果')).length, Object.keys(GATES).length)
}

{
  // (BL-055 evidence[22] / 原 BL-292;0.1.0-beta.168 sched 包修正輪)被 ⏱ 終止那支「自成一個行程群組」的子孫也要收掉 ——
  // Playwright 讓 Chromium 自成一組,只終止成員的群組收不到它(CI:⏱ 之後殘留 chrome-headless pgid = 自己、ppid 1,緊接的下一支紅)。
  // 純函式:行程表 → 該收哪些群組 / 行程
  const rows = [
    { pid: 10, pgid: 10, ppid: 1 }, // runner 自己(不是被終止那支的子孫)
    { pid: 20, pgid: 20, ppid: 10 }, // 被終止的成員(自成一組,detached)
    { pid: 21, pgid: 20, ppid: 20 }, // 同組的孫行程:終止成員群組就收得到
    { pid: 30, pgid: 30, ppid: 20 }, // Chromium:自成一組、領頭是子孫 → 整組收
    { pid: 31, pgid: 30, ppid: 30 }, // Chromium 的子行程(同組)
    { pid: 40, pgid: 99, ppid: 21 }, // 跑到別人群組裡的子孫(領頭不是子孫)→ 只收它自己
    { pid: 50, pgid: 50, ppid: 1 }, // 不相干的行程:不得碰
  ]
  assert.deepEqual(escapedDescendants(rows, 20), { groups: [30], pids: [40] })
  assert.deepEqual(escapedDescendants(rows, 50), { groups: [], pids: [] })
  assert.equal(describeEscaped(null), '')
  assert.match(describeEscaped({ groups: [30], pids: [40], unreadable: null }), /另收逃出群組的子孫.*行程群組 30.*行程 40/u)
  assert.match(describeEscaped({ groups: [], pids: [], unreadable: '行程表量不到(EPERM),只收得到成員自己的行程群組' }), /量不到/u)
  assert.equal(describeEscaped({ groups: [], pids: [], unreadable: null }), ';沒有逃出群組的子孫')

  // 實跑兩面:成員起一支 detached 孫行程(像 Chromium),然後卡住。孫行程一起來就寫 pid,3 秒後寫哨兵檔。
  const outside = mkdtempSync(join(tmpdir(), 'gate-meta-escaped-'))
  const grandchild = join(outside, 'escaped-grandchild.mjs')
  writeFileSync(grandchild, "import { writeFileSync } from 'node:fs'\nconst [pidFile, sentinel] = process.argv.slice(2)\nwriteFileSync(pidFile, String(process.pid))\nsetTimeout(() => writeFileSync(sentinel, 'survived\\n'), 3000)\nsetInterval(() => {}, 1000)\n")
  const memberSource = (pidFile, sentinel) => `import { spawn } from 'node:child_process'\nspawn(process.execPath, ['--', ${JSON.stringify(grandchild)}, ${JSON.stringify(pidFile)}, ${JSON.stringify(sentinel)}], { detached: true, stdio: 'ignore' }).unref()\nsetInterval(() => {}, 1000)\n`
  const alive = (pid) => { try { process.kill(pid, 0); return true } catch { return false } }
  const waitFor = async (predicate, ms) => { const until = Date.now() + ms; while (!predicate() && Date.now() < until) await sleep(25); return predicate() }
  const reapPidFile = (pidFile) => { if (existsSync(pidFile)) { const pid = Number(readFileSync(pidFile, 'utf8')); if (alive(pid)) process.kill(pid, 'SIGKILL') } }
  // 對照組 = 修前的終止法:只對成員的行程群組送 SIGKILL → 自成一組的孫行程活下來、寫出哨兵(夾具真的會留孤兒)
  const controlPid = join(outside, 'control.pid')
  const controlSentinel = join(outside, 'control-survived')
  const controlMember = join(outside, 'control-member.mjs')
  writeFileSync(controlMember, memberSource(controlPid, controlSentinel))
  const controlChild = spawn(process.execPath, ['--', controlMember], { detached: true, stdio: 'ignore' })
  try {
    assert.ok(await waitFor(() => existsSync(controlPid), 10_000), '對照組的孫行程沒起來')
    process.kill(-controlChild.pid, 'SIGKILL')
    assert.ok(await waitFor(() => existsSync(controlSentinel), 6_000), '對照組:只收成員群組時,自成一組的孫行程應該活下來寫出哨兵(夾具沒有重現孤兒)')
  } finally {
    reapPidFile(controlPid)
  }
  // 實驗組:經 runner 逾時終止 → 孫行程被收掉、哨兵寫不出來;⏱ 那一行點名收了哪個群組
  const pidFile = join(outside, 'runner.pid')
  const sentinel = join(outside, 'runner-survived')
  const root = laneFixture({ 'f-hang-with-escaped-grandchild': memberSource(pidFile, sentinel) })
  try {
    const lines = []
    let killedAt = 0
    const result = await withBrowserlessNestedFixtureEnvironment(() => runGateMetaTests({
      root,
      dependencyRoot: root,
      exclusionDocument: NO_EXCLUSIONS,
      pairedMetaDocument: singleLane(['f-hang-with-escaped-grandchild'], {
        memberTimeoutMs: 20_000,
        totalTimeoutMs: 200_000,
        memberTimeoutOverrides: [{ path: 'scripts/test-f-hang-with-escaped-grandchild.mjs', timeoutMs: 2_500 }],
      }),
      log: (line) => {
        lines.push(line)
        if (line.includes('⏱ test-f-hang-with-escaped-grandchild.mjs')) killedAt = Date.now()
      },
    }))
    assert.deepEqual(result.timings.map(timing => [timing.stem, timing.status]), [['f-hang-with-escaped-grandchild', 'timed-out']], lines.join('\n'))
    assert.ok(existsSync(pidFile), `孫行程沒起來(單支預算 2.5s 內沒寫出 pid):\n${lines.join('\n')}`)
    const timeoutLine = lines.find(line => line.includes('⏱ test-f-hang-with-escaped-grandchild.mjs'))
    if (/行程表量不到/u.test(timeoutLine) && process.env.GITHUB_ACTIONS !== 'true') {
      // 本機沙箱擋 ps:runner 只收得到成員自己的群組 —— 量不到,不判(GitHub Actions 的 Linux 上照判)
      console.log(`⚠ 沒量到:逃出群組的子孫收掉沒有(${timeoutLine.replace(/^.*;/u, '')});CI 照判`)
      assert.match(gateMetaFailureAnnotations(result).join('\n'), /timed-out\(.*行程表量不到/u, '量不到也照實帶進指名行(不寫成沒有)')
    } else {
      const grandchildPid = Number(readFileSync(pidFile, 'utf8'))
      assert.match(timeoutLine, new RegExp(`另收逃出群組的子孫\\(Chromium 等\\):行程群組 ${grandchildPid}`, 'u'), timeoutLine)
      // 指名行(::error)也帶同一句:讀回只讀 check-run 註解就知道收了哪個群組
      assert.match(gateMetaFailureAnnotations(result).join('\n'), new RegExp(`timed-out\\(.*另收逃出群組的子孫\\(Chromium 等\\):行程群組 ${grandchildPid}`, 'u'))
      await sleep(Math.max(0, killedAt + 3_500 - Date.now()))
      assert.equal(existsSync(sentinel), false, '被 ⏱ 終止那支自成一組的孫行程活下來了(只收了成員自己的群組)')
      assert.equal(alive(grandchildPid), false, `孫行程 pid ${grandchildPid} 還活著`)
    }
  } finally {
    reapPidFile(pidFile)
    rmSync(root, { recursive: true, force: true })
    rmSync(outside, { recursive: true, force: true })
  }
}

{
  // 合併基底的參考建置帶進快照(0.1.0-beta.168 sched 包修正輪必修 4):呼叫端有 tmp/ref-storybook → 原樣複製進快照;沒有 → 不動、回 null
  const caller = mkdtempSync(join(tmpdir(), 'gate-meta-ref-caller-'))
  const snapshotRoot = mkdtempSync(join(tmpdir(), 'gate-meta-ref-snapshot-'))
  try {
    assert.equal(bringReferenceBuild({ callerRoot: caller, snapshotRoot }), null)
    assert.equal(existsSync(join(snapshotRoot, REFERENCE_STORYBOOK)), false, '呼叫端沒有參考建置時不得在快照裡造一份')
    mkdirSync(join(caller, REFERENCE_STORYBOOK, 'assets'), { recursive: true })
    writeFileSync(join(caller, REFERENCE_STORYBOOK, 'iframe.html'), '<html></html>\n')
    writeFileSync(join(caller, REFERENCE_STORYBOOK, 'build-info.json'), '{"commit":"0000000000000000000000000000000000000001"}\n')
    writeFileSync(join(caller, REFERENCE_STORYBOOK, 'assets', 'a.js'), 'x\n')
    assert.match(bringReferenceBuild({ callerRoot: caller, snapshotRoot }), /參考建置帶進快照/u)
    for (const rel of ['iframe.html', 'build-info.json', 'assets/a.js']) {
      assert.equal(readFileSync(join(snapshotRoot, REFERENCE_STORYBOOK, rel), 'utf8'), readFileSync(join(caller, REFERENCE_STORYBOOK, rel), 'utf8'), rel)
    }
  } finally {
    rmSync(caller, { recursive: true, force: true })
    rmSync(snapshotRoot, { recursive: true, force: true })
  }
}

{
  // lane 預算(含建快照)用完:點名當時在跑的那支(或在開始前就用完)與沒跑到的清單;outer 上限永遠不會先到
  const root = laneFixture({
    'a-quick': 'process.exit(0)\n',
    'b-sleeper': 'setInterval(() => {}, 1000)\n',
    'c-never': 'process.exit(0)\n',
  })
  try {
    const lines = []
    const result = await withBrowserlessNestedFixtureEnvironment(() => runGateMetaTests({
      root,
      dependencyRoot: root,
      exclusionDocument: NO_EXCLUSIONS,
      // 可用時間 = 130s − 收尾保留 120s = 10s = 單支預算 → 第二支拿到的一定少於自己的單支預算 → 判 lane-deadline
      pairedMetaDocument: singleLane(['a-quick', 'b-sleeper', 'c-never'], { memberTimeoutMs: 10_000, totalTimeoutMs: 130_000 }),
      log: line => lines.push(line),
    }))
    assert.equal(result.laneDeadlineReached, true, lines.join('\n'))
    assert.ok(result.notRun.includes('test-c-never.mjs'), lines.join('\n'))
    const sleeper = result.failed.find(({ stem }) => stem === 'b-sleeper')
    assert.ok(sleeper?.status === 'lane-deadline' || result.notRun.includes('test-b-sleeper.mjs'), lines.join('\n'))
    if (sleeper) assert.ok(lines.some(line => /⏱ test-b-sleeper\.mjs 在 lane 預算用完時被終止/u.test(line)), lines.join('\n'))
    assert.ok(lines.some(line => /⛔ lane 預算.*沒跑到 \d+ 支:.*test-c-never\.mjs/u.test(line)), lines.join('\n'))
    assert.ok(result.durationMs < 130_000, `lane overran its own budget:${result.durationMs}ms`)
    assert.equal(laneResultFailed(result), true)
    assert.equal(result.cleaned, true)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
}

{
  // storybook: "lane-build":runner 先在快照裡 build(假 npm 照 build:lib / build-storybook 產生建置),成員拿到
  // GOVERNANCE_BROWSER_REQUIRED=1 與 storybook-static;在這種 lane 裡「略過」= 紅。build 失敗 → 一支都不跑、全部點名。
  const npm = (failStorybook) => [
    '#!/usr/bin/env node',
    "const fs = require('node:fs')",
    'const [command, , script] = process.argv.slice(2)',
    "if (command !== 'run') process.exit(64)",
    "if (script === 'build:lib') { fs.writeFileSync('lib.marker', 'ok'); process.exit(0) }",
    "if (script === 'build-storybook') {",
    failStorybook ? "  console.error('storybook build exploded'); process.exit(1)" : "  if (!fs.existsSync('lib.marker')) process.exit(66)",
    "  fs.mkdirSync('storybook-static', { recursive: true })",
    "  fs.writeFileSync('storybook-static/iframe.html', '<!doctype html>')",
    "  fs.writeFileSync('storybook-static/index.json', '{}')",
    '  process.exit(0)',
    '}',
    'process.exit(65)',
    '',
  ].join('\n')
  const members = {
    'a-browser': "import { existsSync } from 'node:fs'\nif (process.env.GOVERNANCE_BROWSER_REQUIRED !== '1') process.exit(8)\nif (!existsSync('storybook-static/iframe.html')) process.exit(9)\nprocess.exit(0)\n",
    'b-skips-anyway': "console.log('· 略過:scripts/b-skips-anyway.mjs 起不了環境(exit 0)')\nprocess.exit(0)\n",
  }
  const document = {
    runner: RUNNER,
    lanes: [
      {
        id: 'browser-1',
        storybook: 'lane-build',
        storybookBuildTimeoutMs: 30_000,
        membership: 'declared',
        memberTimeoutMs: 20_000,
        memberTimeoutOverrides: [],
        totalTimeoutMs: 200_000,
        members: ['scripts/test-a-browser.mjs', 'scripts/test-b-skips-anyway.mjs'],
      },
      { id: 'core', storybook: 'absent', membership: 'remainder', memberTimeoutMs: 20_000, memberTimeoutOverrides: [], totalTimeoutMs: 200_000, members: [] },
    ],
  }
  for (const failStorybook of [false, true]) {
    const root = laneFixture(members, { npm: npm(failStorybook) })
    try {
      const before = tree(root)
      const lines = []
      const result = await withBrowserlessNestedFixtureEnvironment(() => runGateMetaTests({
        root,
        dependencyRoot: root,
        exclusionDocument: NO_EXCLUSIONS,
        pairedMetaDocument: document,
        lane: 'browser-1',
        log: line => lines.push(line),
      }))
      if (failStorybook) {
        assert.equal(result.storybookBuild.status, 'failed', lines.join('\n'))
        assert.deepEqual(result.timings, [])
        assert.deepEqual(result.notRun, ['test-a-browser.mjs', 'test-b-skips-anyway.mjs'])
        assert.ok(lines.some(line => /storybook build exploded/u.test(line)), 'the build failure tail must be printed')
      } else {
        assert.equal(result.storybookBuild.status, 'passed', lines.join('\n'))
        assert.deepEqual(result.timings.map(({ stem, status }) => [stem, status]), [
          ['a-browser', 'passed'],
          ['b-skips-anyway', 'skipped-in-browser-lane'],
        ], lines.join('\n'))
        assert.deepEqual(result.notRun, [])
      }
      assert.equal(laneResultFailed(result), true)
      assert.equal(result.cleaned, true)
      assert.deepEqual(result.callerDrift, [])
      assert.deepEqual(tree(root), before, 'the lane build must stay inside the disposable snapshot')
      await assert.rejects(
        () => withBrowserlessNestedFixtureEnvironment(() => runGateMetaTests({
          root,
          dependencyRoot: root,
          exclusionDocument: NO_EXCLUSIONS,
          pairedMetaDocument: document,
          log: () => {},
        })),
        /a lane id is required/,
      )
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  }
}

{
  // 只印不判的環境儀器(2026-12-19,0.1.0-beta.168 sched 包;BL-055 / BL-292):⏱ 終止之後、看得出瀏覽器起不來的紅、緊接 ⏱ 之後的紅
  // 三種時候印 /dev/shm、可用記憶體、群組外殘留行程;狀態一個都不變(兩面:同一份 lane 拿掉儀器時的狀態 = 有儀器時的狀態)
  const shmStat = { blocks: 16_384, bfree: 4_096, bsize: 4_096 }
  const probe = {
    shm: () => shmStat,
    memory: () => ({ availableBytes: 512 * 1024 * 1024, totalBytes: 7 * 1024 * 1024 * 1024, source: 'MemAvailable' }),
    processes: () => [
      { pid: 100, pgid: 100, ppid: 1, etime: '10:00', rssKiB: 1024, comm: 'node' },
      { pid: 200, pgid: 100, ppid: 100, etime: '09:00', rssKiB: 1024, comm: 'node' },
      { pid: 300, pgid: 300, ppid: 1, etime: '00:42', rssKiB: 204_800, comm: 'chrome' },
      { pid: 301, pgid: 301, ppid: 1, etime: '00:40', rssKiB: 1024, comm: 'bash' },
    ],
    disk: () => ({ path: '/tmp', stat: { blocks: 262_144, bavail: 65_536, bsize: 4_096 } }),
    selfPid: () => 200,
  }
  // 量具本身:摘要指名四項;祖先(100)與同群組不算殘留,群組外的 chrome 算,bash 不是瀏覽器 / node 不列
  const [summary, ...rows] = collectMemberDiagnostics(probe)
  assert.match(summary, /\/dev\/shm 已用 48 MiB \/ 64 MiB\(75%\)/u, summary)
  assert.match(summary, /可用記憶體 512 MiB \/ 7168 MiB\(MemAvailable\)/u, summary)
  assert.match(summary, /群組外殘留瀏覽器 \/ node 行程 1 支/u, summary)
  assert.match(summary, /暫存區磁碟\(\/tmp\)可用 256 MiB \/ 1024 MiB/u, summary)
  assert.deepEqual(rows.map(row => row.replace(/ rss .*/u, '')), ['pid 300 pgid 300 ppid 1 已跑 00:42'])
  // 量不到不印 0(M37):每一項丟錯 → 該項印「量不到」與原因,其他項照印;沒有 /dev/shm 的平台照實說
  const broken = collectMemberDiagnostics({ ...probe, shm: () => { throw new Error('EACCES') }, processes: () => { throw new Error('spawnSync ps EPERM') } })[0]
  assert.match(broken, /\/dev\/shm 量不到\(EACCES\)/u, broken)
  assert.match(broken, /行程表 量不到\(spawnSync ps EPERM\)/u, broken)
  assert.match(broken, /可用記憶體 512 MiB/u, broken)
  assert.match(collectMemberDiagnostics({ ...probe, disk: () => { throw new Error('ENOENT') } })[0], /暫存區磁碟 量不到\(ENOENT\)/u)
  assert.match(collectMemberDiagnostics({ ...probe, shm: () => null })[0], /\/dev\/shm 不存在/u)
  assert.match(collectMemberDiagnostics({ ...probe, selfPid: () => 999 })[0], /行程表裡沒有本 runner pid 999/u)
  // 觸發判定表
  assert.equal(memberDiagnosticsTrigger({ status: 'timed-out' }), 'timeout')
  assert.equal(memberDiagnosticsTrigger({ status: 'lane-deadline' }), 'timeout')
  assert.equal(memberDiagnosticsTrigger({ status: 'failed', tail: 'browserType.launch: Target page, context or browser has been closed\nsignal=SIGSEGV' }), 'browser-launch')
  assert.equal(memberDiagnosticsTrigger({ status: 'failed', tail: 'assertion failed' }), null)
  assert.equal(memberDiagnosticsTrigger({ status: 'failed', tail: 'assertion failed', afterTimeout: true }), 'after-timeout')
  assert.equal(memberDiagnosticsTrigger({ status: 'passed', tail: 'SIGSEGV in a fixture string', afterTimeout: true }), null, '綠的不印')
  assert.equal(memberDiagnosticsTrigger({ status: 'skipped', afterTimeout: true }), null)

  // 實跑一條 lane:a 逾時被終止 → b 緊接著紅 → c 紅、輸出像瀏覽器崩潰 → d 普通紅(不印)→ e 綠
  const members = {
    'a-hang': 'setInterval(() => {}, 1000)\n',
    'b-red-after-timeout': "console.error('expected 3 rows, got 2')\nprocess.exit(1)\n",
    'c-chromium-segv': "console.error('browserType.launch: Target page, context or browser has been closed')\nconsole.error('[pid=4242][err] Received signal 11 SEGV_MAPERR; SIGSEGV')\nprocess.exit(1)\n",
    'd-plain-red': "console.error('plain assertion')\nprocess.exit(1)\n",
    'e-green': "import { appendFileSync } from 'node:fs'\nappendFileSync(process.env.GATE_META_BROWSER_RELAUNCH_LOG, 'BROWSER-RELAUNCH: signal=SIGSEGV\\n')\nprocess.exit(0)\n",
  }
  const document = singleLane(Object.keys(members), {
    memberTimeoutMs: 20_000,
    totalTimeoutMs: 200_000,
    memberTimeoutOverrides: [{ path: 'scripts/test-a-hang.mjs', timeoutMs: 1_500 }],
  })
  const runLane = async (options) => {
    const root = laneFixture(members)
    try {
      const lines = []
      const result = await withBrowserlessNestedFixtureEnvironment(() => runGateMetaTests({
        root, dependencyRoot: root, exclusionDocument: NO_EXCLUSIONS, pairedMetaDocument: document, log: line => lines.push(line), ...options,
      }))
      return { result, lines }
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  }
  const instrumented = await runLane({ diagnosticProbe: probe, environment: { GITHUB_ACTIONS: 'true' } })
  const { result, lines } = instrumented
  const statusOf = (run) => run.result.timings.map(({ stem, status }) => [stem, status])
  assert.deepEqual(statusOf(instrumented), [
    ['a-hang', 'timed-out'], ['b-red-after-timeout', 'failed'], ['c-chromium-segv', 'failed'], ['d-plain-red', 'failed'], ['e-green', 'passed'],
  ], lines.join('\n'))
  const diag = lines.filter(line => line.includes('🔎 環境(只印不判'))
  assert.deepEqual(diag.map(line => line.replace(/^.*\[gate-meta core (\d)\/5\] 🔎 環境\(只印不判;([^)]*)\).*$/u, '$1 $2')), [
    '1 被 ⏱ 終止之後', '2 緊接上一支 ⏱ 之後紅', '3 輸出看得出瀏覽器起不來 / 崩潰',
  ], lines.join('\n'))
  assert.ok(diag.every(line => /\/dev\/shm 已用 48 MiB/u.test(line) && /群組外殘留瀏覽器 \/ node 行程 1 支/u.test(line)), diag.join('\n'))
  assert.ok(lines.some(line => line.includes('pid 300 pgid 300 ppid 1 已跑 00:42')), '殘留行程逐支列出')
  const notices = lines.filter(line => line.startsWith('::notice title=gate-meta 環境(只印不判)::'))
  assert.equal(notices.length, 3, 'GitHub Actions 上每次印環境都另印一行 ::notice(讀回只讀 check-run 註解)')
  assert.ok(notices.every(line => !line.slice('::notice'.length).includes('\n')), 'notice 是單行')
  assert.ok(notices.every(line => line.includes('pid 300 pgid 300 ppid 1 已跑 00:42')), '殘留行程逐支也進 notice(讀回不讀日誌也看得到是哪幾支)')
  assert.match(lines.find(line => line.includes('✗ test-b-red-after-timeout.mjs')), / —— 緊接上一支 ⏱ 之後$/u)
  assert.doesNotMatch(lines.find(line => line.includes('✗ test-c-chromium-segv.mjs')), /緊接上一支 ⏱/u, '上一支不是 ⏱ 就不標')
  assert.deepEqual(result.failed.filter(failure => failure.afterTimeout).map(failure => failure.stem), ['b-red-after-timeout'])
  // 兩面:不在 GitHub Actions 不印 notice;儀器只印不判 —— 換一個「什麼都量不到」的量具,狀態與紅的清單完全相同
  const quiet = await runLane({ diagnosticProbe: { ...probe, shm: () => { throw new Error('x') }, memory: () => { throw new Error('y') }, processes: () => { throw new Error('z') } }, environment: {} })
  assert.deepEqual(statusOf(quiet), statusOf(instrumented), '儀器量不量得到都不改任何一支的狀態')
  assert.deepEqual(quiet.result.failed.map(({ stem, status }) => [stem, status]), result.failed.map(({ stem, status }) => [stem, status]))
  assert.equal(quiet.lines.filter(line => line.startsWith('::notice')).length, 0, '不在 GitHub Actions 不印 ::notice')
  assert.equal(quiet.lines.filter(line => /🔎 環境.*量不到/u.test(line)).length, 3, '量不到照樣在同三個時點印出「量不到」')

  // 指名行(BL-055,2026-12-19):讓 lane 結束碼變 1 的每一項各一行 ::error,讀回不讀日誌就知道哪幾支紅、紅在哪
  const unescape = (text) => text.replace(/%0D/g, '\r').replace(/%0A/g, '\n').replace(/%25/g, '%')
  const messageOf = (line) => unescape(line.slice(line.indexOf('::', 2) + 2))
  // 逐支用時(只印不判;0.1.0-beta.168 sched 包修正輪必修 2):GitHub Actions 上整條 lane 一則 ::notice,每一支都在、最慢的在最後
  const timingNotices = lines.filter(line => line.startsWith('::notice title=gate-meta core 逐支用時(只印不判)::'))
  assert.equal(timingNotices.length, 1, lines.join('\n'))
  assert.match(lines.at(-1), /lane 結束/u, '逐支用時印在「lane 結束」之前:那一行留在最後(GitHub Actions 上別的 lane 測試也拿最後一行當摘要)')
  const timingRows = messageOf(timingNotices[0]).split('\n').slice(1)
  assert.deepEqual(timingRows.map(row => row.replace(/^.* (test-[^ ]+\.mjs)(?: 重開瀏覽器 \d+ 次)?$/u, '$1')).sort(), result.timings.map(({ file }) => file).sort(), '每一支都列')
  // 瀏覽器剛開就當掉、共用啟動又開一次:判定照舊是綠,但這一支重開過幾次、怎麼結束的,日誌與註解都看得到(BL-055)
  assert.deepEqual(timingRows.filter(row => row.includes('重開瀏覽器')).map(row => row.replace(/^.* (test-)/u, '$1')), ['test-e-green.mjs 重開瀏覽器 1 次'], timingRows.join('\n'))
  assert.equal(lines.filter(line => line.trim() === 'BROWSER-RELAUNCH: signal=SIGSEGV').length, 1, lines.join('\n'))
  assert.ok(timingRows.at(-1).includes('test-a-hang.mjs') && /timed-out/u.test(timingRows.at(-1)), `最慢的(被 ⏱ 那支)在最後:${timingRows.at(-1)}`)
  assert.ok(timingRows.every(row => /^\S+ \/ \S+\(\d+%\)(?:passed|failed|timed-out) test-/u.test(row)), timingRows.join('\n'))
  const named = gateMetaFailureAnnotations(result)
  assert.equal(laneResultFailed(result), true)
  assert.deepEqual(named.map(line => line.slice(0, line.indexOf('::', 2))), [
    '::error title=gate-meta core test-a-hang.mjs', '::error title=gate-meta core test-b-red-after-timeout.mjs',
    '::error title=gate-meta core test-c-chromium-segv.mjs', '::error title=gate-meta core test-d-plain-red.mjs',
  ], named.join('\n'))
  // 逾時那一則尾巴帶「另收了哪些逃出群組的子孫 / 沒有 / 行程表量不到」(哪一種看環境;三種都不准缺)
  assert.match(messageOf(named[0]), /^timed-out\(.* \/ 單支預算 1\.5s;(?:另收逃出群組的子孫|沒有逃出群組的子孫|行程表量不到)/u, named[0])
  assert.match(messageOf(named[1]), /^failed exit 1\(.*;緊接上一支 ⏱ 之後\)\nexpected 3 rows, got 2$/u, named[1])
  assert.match(messageOf(named[2]), /SIGSEGV/u, '輸出最後幾行進註解')
  assert.ok(named.every(line => !line.includes('\n')), '指名行是單行')
  // 兩面:printResult 只在 GitHub Actions 上印指名行;綠的 lane 一行都不印(有指名行 ⇔ laneResultFailed)
  const printed = (environment, input = result) => { const out = []; printResult(input, { out: line => out.push(line), err: line => out.push(line), environment }); return out.filter(line => line.startsWith('::error')) }
  assert.deepEqual(printed({ GITHUB_ACTIONS: 'true' }), named)
  assert.deepEqual(printed({}), [], '本機輸出不變')
  const green = { ...result, failed: [], notRun: [], callerDrift: [], cleaned: true }
  assert.equal(laneResultFailed(green), false)
  assert.deepEqual(printed({ GITHUB_ACTIONS: 'true' }, green), [], '綠的不印')
  assert.deepEqual(gateMetaFailureAnnotations({ ...green, notRun: ['x.mjs'] }).length, 1, '沒跑到也是讓結束碼變 1 的一項')
  // 單支用到預算八成:綠的也先提醒,不改結束碼;撞滿的已經有紅的指名行,不再提醒一次
  const near = { ...green, timings: [['near', 80_000, 'passed'], ['under', 79_999, 'passed'], ['over', 100_000, 'timed-out']].map(([stem, durationMs, status]) => ({ file: `test-${stem}.mjs`, durationMs, budgetMs: 100_000, status })) }
  assert.deepEqual(gateMetaBudgetWarnings(near).map(line => line.slice(0, line.indexOf('::', 2))), ['::warning title=gate-meta core test-near.mjs 快用完單支預算'])
  assert.equal(laneResultFailed(near), false, '只提醒')
  const warned = []; printResult(near, { out: line => warned.push(line), err: line => warned.push(line), environment: { GITHUB_ACTIONS: 'true' } })
  assert.deepEqual(warned.filter(line => line.startsWith('::')), gateMetaBudgetWarnings(near))
  // 則數上限:GitHub 每步每種最多存 10 則 → 12 項 = 9 則逐支 + 1 則彙總(彙總點名剩下 3 支);每則 ≤ ANNOTATION_MESSAGE_LIMIT 位元組
  const many = { ...green, failed: Array.from({ length: 12 }, (_, index) => ({ stem: `m${index}`, file: `test-m${index}.mjs`, status: 'failed', code: 1, durationMs: 1000, budgetMs: 60_000, detail: Array.from({ length: 400 }, (__, line) => `第 ${line} 行 輸出 ${'字'.repeat(30)}`).join('\n') })) }
  const capped = gateMetaFailureAnnotations(many)
  assert.equal(capped.length, 10)
  assert.match(capped[9], /^::error title=gate-meta core 另有 3 項::/u)
  assert.ok(['m9', 'm10', 'm11'].every(stem => messageOf(capped[9]).includes(`test-${stem}.mjs`)), capped[9])
  assert.ok(capped.every(line => Buffer.byteLength(messageOf(line), 'utf8') <= ANNOTATION_MESSAGE_LIMIT), '每則不超過單則上限')
  assert.match(messageOf(capped[0]), /…前 \d+ 行沒列\(全文在該步驟日誌\)\n第 \d+ 行/u, '放不下時留最後幾行、前段併成一行')
  assert.match(messageOf(capped[0]), /第 399 行/u, '最後一行一定在')
  assert.equal(fitAnnotationMessage('head', ['a', 'b']), 'head\na\nb', '放得下就全放')
  // 不符的那一項在最後 8 行之前:指名行另帶輸出裡標了 ✗ 的行(放不下時先丟較早的輸出,✗ 行留著)
  const early = { ...green, failed: [{ stem: 'early', file: 'test-early.mjs', status: 'failed', code: 1, durationMs: 1000, budgetMs: 60_000, detail: Array.from({ length: 8 }, (_, line) => `✓ 對照 ${line}`).join('\n'), failureLines: ['✗ B1 每一支都停在被拒的那個 mktemp -d', '✗ test-early:1 項不符'] }] }
  const earlyMessage = messageOf(gateMetaFailureAnnotations(early)[0])
  assert.match(earlyMessage, /— 輸出裡標了 ✗ 的行 —\n✗ B1 每一支都停在被拒的那個 mktemp -d\n✗ test-early:1 項不符$/u, earlyMessage)
  const crowded = { ...early, failed: [{ ...early.failed[0], detail: Array.from({ length: 8 }, (_, line) => `✓ ${'很長的輸出'.repeat(120)} ${line}`).join('\n') }] }
  const crowdedMessage = messageOf(gateMetaFailureAnnotations(crowded)[0])
  assert.ok(Buffer.byteLength(crowdedMessage, 'utf8') <= ANNOTATION_MESSAGE_LIMIT && crowdedMessage.endsWith('✗ test-early:1 項不符'), '放不下時 ✗ 行優先留著')
  assert.ok(result.failed.find(failure => failure.stem === 'b-red-after-timeout').failureLines.length === 0, '沒有 ✗ 標記的輸出不另帶')
}

console.log('✓ disposable gate meta-test snapshot preserves Git/worktree/dependencies, nested .bin links and crash containment; lanes stream per-test lines, enforce explicit per-test and lane budgets, own the Storybook build and clean read-only residue')
