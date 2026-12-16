#!/usr/bin/env node
import assert from 'node:assert/strict'
import {
  cpSync, existsSync, lstatSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import {
  deriveProviderProductManagedInventory,
  lifecycleSnapshotSha256,
  providerInventorySha256,
  validateProviderLifecycleLedger,
} from '../lib/provider-lifecycle.mjs'
import { relativeRuntimeImports, runtimeDependencyCandidates } from '../lib/runtime-dependency-closure.mjs'

const ROOT = join(fileURLToPath(new URL('..', import.meta.url)), '..')
// 夾具要複製的程式 = 兩支入口的相對 import closure(2026-12-06,BL-055 夜間第一次讀回):原本手抄 8 個模組,
// 0.1.0-beta.160 讓 refresh-fork-launchers.mjs 多 import scripts/lib/consumer-control-plane-policy.mjs 之後夾具缺檔、
// ERR_MODULE_NOT_FOUND;這支只在夜間 harness 跑,PR 沒擋。改由 build graph 同一支 closure 掃描器推導(M17),入口多 import 什麼就多複製什麼。
const FIXTURE_ENTRYPOINTS = ['scripts/generators/sync-version-to-all-manifests.mjs', 'scripts/refresh-fork-launchers.mjs']
function fixtureRuntimeClosure(root = ROOT, entrypoints = FIXTURE_ENTRYPOINTS) {
  const seen = new Set()
  const queue = [...entrypoints]
  while (queue.length) {
    const path = queue.shift()
    if (seen.has(path)) continue
    seen.add(path)
    for (const dependency of relativeRuntimeImports(readFileSync(join(root, path), 'utf8'))) {
      const { target, candidates } = runtimeDependencyCandidates(path, dependency)
      const resolved = candidates.find(candidate => existsSync(join(root, candidate)))
      assert.ok(resolved, `fixture runtime closure:${path} imports ${dependency.specifier}(${target})but it does not exist`)
      queue.push(resolved)
    }
  }
  return [...seen].sort()
}
const FIXTURE_MODULES = fixtureRuntimeClosure()
// 兩面對照:closure 必須含 0.1.0-beta.160 新增的那條邊(弄壞前的手抄清單就是少了它),也必須含兩支入口本身。
assert.ok(FIXTURE_MODULES.includes('scripts/lib/consumer-control-plane-policy.mjs'), 'closure misses the refresh-fork-launchers.mjs import edge')
for (const entrypoint of FIXTURE_ENTRYPOINTS) assert.ok(FIXTURE_MODULES.includes(entrypoint), `closure misses its own entrypoint ${entrypoint}`)
const PROVIDER_REGISTRY = join(ROOT, 'packages/governance/canonical/providers.json')

function writeJson(root, path, value, mode = 0o644) {
  const target = join(root, path)
  mkdirSync(join(target, '..'), { recursive: true })
  writeFileSync(target, JSON.stringify(value, null, 2) + '\n', { mode })
}

// --check 要讀「最近一個已發布 release tag」(2026-11-28):夾具是自己的 git repo,建好時把 0.1.0-beta.94 標成已發布。
function git(root, ...args) {
  const result = spawnSync('git', [
    '-c', 'user.name=fixture', '-c', 'user.email=fixture@example.invalid',
    '-c', 'commit.gpgsign=false', '-c', 'tag.gpgsign=false', '-c', 'init.defaultBranch=main', ...args,
  ], { cwd: root, encoding: 'utf8' })
  assert.equal(result.status, 0, `git ${args.join(' ')}:${result.stderr}`)
  return result.stdout
}

function publishTag(root, tag) {
  git(root, 'add', '-A')
  git(root, 'commit', '-q', '--allow-empty', '-m', tag)
  git(root, 'tag', tag)
}

function fixture() {
  const root = mkdtempSync(join(tmpdir(), 'governance-version-sync-'))
  for (const path of FIXTURE_MODULES) {
    mkdirSync(join(root, path, '..'), { recursive: true })
    cpSync(join(ROOT, path), join(root, path))
  }
  writeJson(root, 'packages/design-system/package.json', { name: '@qijenchen/design-system', version: '0.1.0-beta.95' })
  writeJson(root, '.claude-plugin/plugin.json', { name: 'design-system', version: '0.1.0-beta.94' }, 0o600)
  writeJson(root, '.claude-plugin/marketplace.json', { metadata: { version: '0.1.0-beta.94' }, plugins: [{ name: 'design-system', version: '0.1.0-beta.94' }] })
  writeJson(root, 'packages/storybook-config/package.json', { name: '@qijenchen/storybook-config', version: '0.1.0-beta.94' }, 0o640)
  writeJson(root, 'packages/governance/package.json', { name: '@qijenchen/governance', version: '0.1.0-beta.94' })
  writeJson(root, 'template/ds-product-template/package.json', { name: 'ds-product-template', private: true, dependencies: { '@qijenchen/design-system': '0.1.0-beta.94', '@qijenchen/storybook-config': '0.1.0-beta.94' } })
  writeJson(root, 'package-lock.json', {
    name: 'fixture', version: '0.0.0', lockfileVersion: 3, requires: true,
    packages: {
      '': { name: 'fixture', version: '0.0.0' },
      'node_modules/@qijenchen/design-system': { resolved: 'packages/design-system', link: true },
      'node_modules/@qijenchen/storybook-config': { resolved: 'packages/storybook-config', link: true },
      'node_modules/@qijenchen/governance': { resolved: 'packages/governance', link: true },
      'packages/design-system': { name: '@qijenchen/design-system', version: '0.1.0-beta.94', untouched: 'sentinel' },
      'packages/storybook-config': { name: '@qijenchen/storybook-config', version: '0.1.0-beta.94' },
      'packages/governance': { name: '@qijenchen/governance', version: '0.1.0-beta.94' },
    },
  }, 0o640)
  const providerRegistry = JSON.parse(readFileSync(PROVIDER_REGISTRY, 'utf8'))
  const providers = deriveProviderProductManagedInventory(providerRegistry)
  const genesis = {
    releaseVersion: '0.1.0-beta.94',
    previousSnapshotSha256: null,
    providers,
    retiredProviders: [],
  }
  writeJson(root, 'packages/governance/canonical/providers.json', providerRegistry)
  writeJson(root, 'packages/governance/canonical/provider-lifecycle.json', {
    $schema: './schemas/provider-lifecycle.schema.json',
    schemaVersion: 1,
    kind: 'provider-lifecycle-ledger',
    immutableHead: {
      providerInventorySha256: providerInventorySha256(providers),
      releaseVersion: genesis.releaseVersion,
      snapshotSha256: lifecycleSnapshotSha256(genesis),
    },
    snapshots: [genesis],
  })
  git(root, 'init', '-q')
  publishTag(root, 'v0.1.0-beta.94')
  return root
}

function run(root, ...args) {
  return spawnSync(process.execPath, ['scripts/generators/sync-version-to-all-manifests.mjs', ...args], { cwd: root, encoding: 'utf8' })
}

function runInjectedFailure(root, afterRenames) {
  return spawnSync(process.execPath, ['scripts/generators/sync-version-to-all-manifests.mjs'], {
    cwd: root,
    encoding: 'utf8',
    env: { ...process.env, NODE_ENV: 'test', GOV_VERSION_SYNC_TEST_FAIL_AFTER_RENAMES: String(afterRenames) },
  })
}

function snapshot(root) {
  return [
    'packages/design-system/package.json',
    '.claude-plugin/plugin.json',
    '.claude-plugin/marketplace.json',
    'packages/storybook-config/package.json',
    'packages/governance/package.json',
    'template/ds-product-template/package.json',
    'package-lock.json',
    'packages/governance/canonical/providers.json',
    'packages/governance/canonical/provider-lifecycle.json',
  ].map((path) => [path, readFileSync(join(root, path), 'utf8')])
}

function assertSnapshot(root, before) {
  for (const [path, content] of before) assert.equal(readFileSync(join(root, path), 'utf8'), content, path)
}

{
  const root = fixture()
  const result = run(root)
  assert.equal(result.status, 0, result.stderr)
  assert.equal(JSON.parse(readFileSync(join(root, 'packages/governance/package.json'))).version, '0.1.0-beta.95')
  assert.equal(JSON.parse(readFileSync(join(root, 'template/ds-product-template/package.json'))).dependencies['@qijenchen/design-system'], '0.1.0-beta.95')
  const lock = JSON.parse(readFileSync(join(root, 'package-lock.json')))
  assert.equal(lock.packages['packages/design-system'].version, '0.1.0-beta.95')
  assert.equal(lock.packages['packages/storybook-config'].version, '0.1.0-beta.95')
  assert.equal(lock.packages['packages/governance'].version, '0.1.0-beta.95')
  assert.equal(lock.packages['packages/design-system'].untouched, 'sentinel')
  const lifecycle = JSON.parse(readFileSync(join(root, 'packages/governance/canonical/provider-lifecycle.json')))
  assert.equal(lifecycle.snapshots.length, 2)
  assert.equal(lifecycle.snapshots[0].releaseVersion, '0.1.0-beta.94')
  assert.equal(lifecycle.snapshots[1].releaseVersion, '0.1.0-beta.95')
  assert.equal(lifecycle.immutableHead.releaseVersion, '0.1.0-beta.94')
  assert.equal(lifecycle.immutableHead.snapshotSha256, lifecycleSnapshotSha256(lifecycle.snapshots[0]))
  assert.equal(lifecycle.snapshots[1].previousSnapshotSha256, lifecycle.immutableHead.snapshotSha256)
  assert.equal(lifecycle.immutableHead.providerInventorySha256, providerInventorySha256(lifecycle.snapshots[0].providers))
  assert.equal(lstatSync(join(root, 'package-lock.json')).mode & 0o777, 0o640)
  assert.equal(lstatSync(join(root, 'packages/storybook-config/package.json')).mode & 0o777, 0o640)
  assert.equal(lstatSync(join(root, '.claude-plugin/plugin.json')).mode & 0o777, 0o600)
  assert.equal(run(root, '--check').status, 0)
  const after = snapshot(root)
  assert.equal(run(root).status, 0)
  assertSnapshot(root, after)
  assert.equal(run(root, '--unknown').status, 1)
}

{
  const root = fixture()
  const before = snapshot(root)
  const result = runInjectedFailure(root, 7)
  assert.notEqual(result.status, 0)
  assert.match(result.stderr, /injected version transaction failure/)
  assertSnapshot(root, before)
  for (const directory of ['.claude-plugin', 'packages/storybook-config', 'packages/governance', 'packages/governance/canonical', 'template/ds-product-template', '.']) {
    assert.equal(readdirSync(join(root, directory)).some((name) => /\.(?:tmp|bak)-version-/.test(name)), false, directory)
  }
}

{
  const root = fixture()
  const registryPath = join(root, 'packages/governance/canonical/providers.json')
  const registry = JSON.parse(readFileSync(registryPath, 'utf8'))
  const provider = registry.providers.find((candidate) => candidate.adapter?.generate)
  provider.adapter.discovery.configPaths.push('.zz-version-sync-inventory-change.json')
  provider.adapter.discovery.configPaths.sort()
  writeJson(root, 'packages/governance/canonical/providers.json', registry)
  const before = snapshot(root)
  const result = run(root)
  assert.notEqual(result.status, 0)
  assert.match(result.stderr, /provider topology changed.*explicit provider lifecycle migration/)
  assertSnapshot(root, before)
}

{
  const root = fixture()
  const before = snapshot(root)
  const result = run(root, '--check')
  assert.notEqual(result.status, 0)
  assert.match(result.stderr, /version drift/)
  assertSnapshot(root, before)
}

{
  const root = fixture()
  const sentinel = join(mkdtempSync(join(tmpdir(), 'governance-version-sentinel-')), 'plugin.json')
  writeFileSync(sentinel, 'sentinel\n')
  unlinkSync(join(root, '.claude-plugin/plugin.json'))
  symlinkSync(sentinel, join(root, '.claude-plugin/plugin.json'))
  const before = readFileSync(join(root, 'packages/storybook-config/package.json'), 'utf8')
  const result = run(root)
  assert.notEqual(result.status, 0)
  assert.match(result.stderr, /symlink/)
  assert.equal(readFileSync(sentinel, 'utf8'), 'sentinel\n')
  assert.equal(readFileSync(join(root, 'packages/storybook-config/package.json'), 'utf8'), before)
}

{
  const root = fixture()
  const outside = mkdtempSync(join(tmpdir(), 'governance-version-parent-'))
  writeJson(outside, 'marketplace.json', { sentinel: true })
  rmSync(join(root, '.claude-plugin'), { recursive: true })
  symlinkSync(outside, join(root, '.claude-plugin'))
  const result = run(root)
  assert.notEqual(result.status, 0)
  assert.match(result.stderr, /symlink/)
  assert.deepEqual(JSON.parse(readFileSync(join(outside, 'marketplace.json'))), { sentinel: true })
}

for (const corrupt of [
  (root) => writeJson(root, '.claude-plugin/marketplace.json', { metadata: {}, plugins: [] }),
  (root) => writeJson(root, 'template/ds-product-template/package.json', { name: 'ds-product-template', private: true, dependencies: { '@qijenchen/design-system': '0.1.0-beta.94' } }),
  (root) => writeJson(root, 'packages/design-system/package.json', { name: '@qijenchen/design-system', version: 'v0.1.0' }),
  (root) => writeJson(root, 'packages/design-system/package.json', { name: '@qijenchen/design-system', version: '0.01.0-beta.95' }),
  (root) => {
    const value = JSON.parse(readFileSync(join(root, 'package-lock.json')))
    value.packages['packages/design-system'].name = '@qijenchen/wrong'
    writeJson(root, 'package-lock.json', value)
  },
  (root) => {
    const value = JSON.parse(readFileSync(join(root, 'package-lock.json')))
    value.packages['node_modules/@qijenchen/governance'].resolved = 'packages/wrong'
    writeJson(root, 'package-lock.json', value)
  },
]) {
  const root = fixture()
  corrupt(root)
  const before = snapshot(root)
  const result = run(root)
  assert.notEqual(result.status, 0)
  assertSnapshot(root, before)
}

{
  const root = fixture()
  const outside = mkdtempSync(join(tmpdir(), 'governance-version-source-'))
  const sentinel = join(outside, 'package.json')
  writeFileSync(sentinel, '{"name":"@qijenchen/design-system","version":"0.1.0-beta.95"}\n')
  unlinkSync(join(root, 'packages/design-system/package.json'))
  symlinkSync(sentinel, join(root, 'packages/design-system/package.json'))
  const result = run(root)
  assert.notEqual(result.status, 0)
  assert.match(result.stderr, /symlink/)
  assert.equal(readFileSync(sentinel, 'utf8'), '{"name":"@qijenchen/design-system","version":"0.1.0-beta.95"}\n')
}

// ── --last-published:救火路徑(2026-09-21 beta.143)先前零測試、零執行面(2026-09-22 稽核)──
// 三面:該截斷會截斷並還原 immutableHead / 沒有殘留就不動 / 指到不在帳本的版本會擋。
{
  const root = fixture()
  const lifecyclePath = join(root, 'packages/governance/canonical/provider-lifecycle.json')
  const seed = JSON.parse(readFileSync(lifecyclePath))
  const genesis = seed.snapshots[0]
  // 造出「bump 了兩次卻沒發成」的殘留:94(已發布)→ 95 → 96,immutableHead 指 95
  const s95 = { releaseVersion: '0.1.0-beta.95', previousSnapshotSha256: lifecycleSnapshotSha256(genesis), providers: genesis.providers, retiredProviders: [] }
  const s96 = { releaseVersion: '0.1.0-beta.96', previousSnapshotSha256: lifecycleSnapshotSha256(s95), providers: genesis.providers, retiredProviders: [] }
  writeJson(root, 'packages/governance/canonical/provider-lifecycle.json', {
    ...seed,
    immutableHead: { providerInventorySha256: providerInventorySha256(s95.providers), releaseVersion: '0.1.0-beta.95', snapshotSha256: lifecycleSnapshotSha256(s95) },
    snapshots: [genesis, s95, s96],
  })
  writeJson(root, 'packages/design-system/package.json', { name: '@qijenchen/design-system', version: '0.1.0-beta.97' })

  // 面 1:告訴它「consumer 裝著 94」→ 95/96 是殘留,丟掉;97 接在 94 後面;immutableHead = 94
  const truncated = run(root, '--last-published', '0.1.0-beta.94')
  assert.equal(truncated.status, 0, truncated.stderr)
  assert.match(truncated.stdout, /丟棄未發布的尾端快照:0\.1\.0-beta\.95 \/ 0\.1\.0-beta\.96/)
  const after = JSON.parse(readFileSync(lifecyclePath))
  assert.deepEqual(after.snapshots.map((item) => item.releaseVersion), ['0.1.0-beta.94', '0.1.0-beta.97'])
  assert.equal(after.immutableHead.releaseVersion, '0.1.0-beta.94')
  assert.equal(after.immutableHead.snapshotSha256, lifecycleSnapshotSha256(after.snapshots[0]))
  assert.equal(after.snapshots[1].previousSnapshotSha256, after.immutableHead.snapshotSha256)
  // 產物必須過帳本驗證(截斷 + 還原不是隨便剪)
  validateProviderLifecycleLedger({ ledger: after, registry: JSON.parse(readFileSync(join(root, 'packages/governance/canonical/providers.json'))), releaseVersion: '0.1.0-beta.97' })

  // 面 2:沒有殘留時,帶旗標與不帶旗標結果必須完全相同(不得多剪)
  const rootB = fixture()
  const plain = run(rootB); assert.equal(plain.status, 0, plain.stderr)
  const plainLifecycle = readFileSync(join(rootB, 'packages/governance/canonical/provider-lifecycle.json'), 'utf8')
  const rootC = fixture()
  const flagged = run(rootC, '--last-published', '0.1.0-beta.94'); assert.equal(flagged.status, 0, flagged.stderr)
  assert.doesNotMatch(flagged.stdout, /丟棄/)
  assert.equal(readFileSync(join(rootC, 'packages/governance/canonical/provider-lifecycle.json'), 'utf8'), plainLifecycle)

  // 面 3:指到不在帳本裡的版本 → 擋,而且不得動到任何檔
  const rootD = fixture()
  const before = snapshot(rootD)
  const rejected = run(rootD, '--last-published', '0.1.0-beta.1')
  assert.notEqual(rejected.status, 0)
  assert.match(rejected.stderr, /is not a retained lifecycle snapshot/)
  assertSnapshot(rootD, before)
  // 旗標缺值 / 非 semver 也擋
  assert.notEqual(run(fixture(), '--last-published').status, 0)
  assert.notEqual(run(fixture(), '--last-published', 'latest').status, 0)
}

// ── --check:帳本必含最近一個已發布 release tag 的版本(2026-11-28,0.1.0-beta.153 事故)──
// 事故形狀:合回時帳本衝突取我方,丟掉已發布的 152、153 改從 151 接上 —— 那條鏈本身合法,原本的驗證全綠。
// 這裡造同一個形狀(已發布 94,帳本 93 → 95),證明舊驗證放行、新的一格擋下;放回 94 → 綠;讀不到 tag → 紅。
{
  const root = fixture()
  assert.equal(run(root).status, 0) // 94 → 95,帳本 [94, 95]
  assert.equal(run(root, '--check').status, 0, '最近 tag v0.1.0-beta.94 在帳本裡 → 綠')
  const lifecyclePath = 'packages/governance/canonical/provider-lifecycle.json'
  const registry = JSON.parse(readFileSync(join(root, 'packages/governance/canonical/providers.json'), 'utf8'))
  const bumped = JSON.parse(readFileSync(join(root, lifecyclePath), 'utf8'))
  const providers = bumped.snapshots[0].providers
  const s93 = { releaseVersion: '0.1.0-beta.93', previousSnapshotSha256: null, providers, retiredProviders: [] }
  const s94 = { releaseVersion: '0.1.0-beta.94', previousSnapshotSha256: lifecycleSnapshotSha256(s93), providers, retiredProviders: [] }
  const head = (snapshot) => ({ providerInventorySha256: providerInventorySha256(providers), releaseVersion: snapshot.releaseVersion, snapshotSha256: lifecycleSnapshotSha256(snapshot) })
  const chain = (...snapshots) => {
    const linked = snapshots.map((snapshot) => ({ ...snapshot }))
    for (let index = 1; index < linked.length; index += 1) linked[index].previousSnapshotSha256 = lifecycleSnapshotSha256(linked[index - 1])
    return { ...bumped, immutableHead: head(linked.at(-2)), snapshots: linked }
  }
  const s95 = { releaseVersion: '0.1.0-beta.95', previousSnapshotSha256: null, providers, retiredProviders: [] }

  // 紅:93 → 95(少了已發布的 94)。先證明舊的鏈驗證放行這個形狀,擋下只來自新的一格。
  const missing = chain(s93, s95)
  assert.doesNotThrow(() => validateProviderLifecycleLedger({ ledger: missing, registry, releaseVersion: '0.1.0-beta.95' }))
  writeJson(root, lifecyclePath, missing)
  const red = run(root, '--check')
  assert.notEqual(red.status, 0)
  assert.match(red.stderr, /帳本沒有最近一個已發布版本 0\.1\.0-beta\.94/)

  // 綠:放回 94(93 → 94 → 95)
  writeJson(root, lifecyclePath, chain(s93, s94, s95))
  assert.equal(run(root, '--check').status, 0, '帳本含 94 → 綠')

  // 紅:沒有 tag / 不是 git repo —— 讀不到就不是通過
  git(root, 'tag', '-d', 'v0.1.0-beta.94')
  const noTag = run(root, '--check')
  assert.notEqual(noTag.status, 0)
  assert.match(noTag.stderr, /讀不到最近一個已發布的 release tag/)
  rmSync(join(root, '.git'), { recursive: true })
  const noRepo = run(root, '--check')
  assert.notEqual(noRepo.status, 0)
  assert.match(noRepo.stderr, /讀不到最近一個已發布的 release tag/)
}

// ── 退出升級鏈的版本(WITHDRAWN_RELEASES,2026-12-15 0.1.0-beta.164 起)──
// 夾具把自己那份 consumer-control-plane-policy.mjs 的登記改成「95 退出、綁回 94」,造出同一個形狀:94、95 都已發布,下一版 96。
// 四面:登記了 → bump 時自動丟 95、96 直接接 94、--check 綠(最近一個沒退出的 tag 是 94);沒登記(對照組)→ 96 接 95;
// immutableHead 綁在退出版本上 → --check 紅;沒登記卻丟了已發布的 95 → 照舊紅(這條放寬只給登記過的版本)。
{
  const withdraw = (root, version = '0.1.0-beta.95', previous = '0.1.0-beta.94') => {
    const policyPath = join(root, 'scripts/lib/consumer-control-plane-policy.mjs')
    const policy = readFileSync(policyPath, 'utf8')
    const patched = policy.replace(/version: '0\.1\.0-beta\.164',\n(\s+)previous: '0\.1\.0-beta\.163',/, `version: '${version}',\n$1previous: '${previous}',`)
    assert.notEqual(patched, policy, 'fixture: 登記的形狀變了,這裡要跟著改')
    writeFileSync(policyPath, patched)
  }
  const lifecyclePath = 'packages/governance/canonical/provider-lifecycle.json'
  const publishedThenBumped = (registered) => {
    const root = fixture()
    if (registered) withdraw(root)
    assert.equal(run(root).status, 0) // 94 → 95
    publishTag(root, 'v0.1.0-beta.95')
    writeJson(root, 'packages/design-system/package.json', { name: '@qijenchen/design-system', version: '0.1.0-beta.96' })
    const bumped = run(root)
    assert.equal(bumped.status, 0, bumped.stderr)
    return { root, bumped, ledger: JSON.parse(readFileSync(join(root, lifecyclePath), 'utf8')) }
  }

  // 面 1:登記了 → 丟 95,96 直接接 94,--check 綠
  const withdrawn = publishedThenBumped(true)
  assert.match(withdrawn.bumped.stdout, /丟棄退出升級鏈的尾端快照:0\.1\.0-beta\.95;0\.1\.0-beta\.96 直接接 0\.1\.0-beta\.94/)
  assert.deepEqual(withdrawn.ledger.snapshots.map((item) => item.releaseVersion), ['0.1.0-beta.94', '0.1.0-beta.96'])
  assert.equal(withdrawn.ledger.immutableHead.releaseVersion, '0.1.0-beta.94')
  assert.equal(withdrawn.ledger.snapshots[1].previousSnapshotSha256, withdrawn.ledger.immutableHead.snapshotSha256)
  validateProviderLifecycleLedger({ ledger: withdrawn.ledger, registry: JSON.parse(readFileSync(join(withdrawn.root, 'packages/governance/canonical/providers.json'), 'utf8')), releaseVersion: '0.1.0-beta.96' })
  const green = run(withdrawn.root, '--check')
  assert.equal(green.status, 0, green.stderr)
  assert.equal(run(withdrawn.root).status, 0, '冪等:再跑一次不再丟東西')
  assert.deepEqual(JSON.parse(readFileSync(join(withdrawn.root, lifecyclePath), 'utf8')).snapshots.map((item) => item.releaseVersion), ['0.1.0-beta.94', '0.1.0-beta.96'])

  // 面 2(對照組):沒登記 → 照舊 96 接 95,不丟任何東西
  const ordinary = publishedThenBumped(false)
  assert.doesNotMatch(ordinary.bumped.stdout, /退出升級鏈/)
  assert.deepEqual(ordinary.ledger.snapshots.map((item) => item.releaseVersion), ['0.1.0-beta.94', '0.1.0-beta.95', '0.1.0-beta.96'])
  assert.equal(ordinary.ledger.immutableHead.releaseVersion, '0.1.0-beta.95')
  assert.equal(run(ordinary.root, '--check').status, 0)

  // 面 3:登記了,帳本卻還讓 96 綁在 95(把對照組的帳本搬過去)→ --check 紅
  writeJson(withdrawn.root, lifecyclePath, ordinary.ledger)
  const boundToWithdrawn = run(withdrawn.root, '--check')
  assert.notEqual(boundToWithdrawn.status, 0)
  assert.match(boundToWithdrawn.stderr, /immutableHead 綁在退出升級鏈的 0\.1\.0-beta\.95/)

  // 面 4:沒登記卻丟了已發布的 95(把面 1 的帳本搬過去)→ 照舊紅在「帳本沒有最近一個已發布版本」
  writeJson(ordinary.root, lifecyclePath, withdrawn.ledger)
  const unregistered = run(ordinary.root, '--check')
  assert.notEqual(unregistered.status, 0)
  assert.match(unregistered.stderr, /帳本沒有最近一個已發布版本 0\.1\.0-beta\.95/)

  // 面 5(BL-533 C S4):丟掉之後帳本還剩兩筆以上 —— 走 restoredHead = snapshots.at(-2) 那一條主路徑(面 1 只剩一筆,只走到 ?? at(-1)):
  // 94 → 95 → 96 都已發布、96 退出(綁回 95)→ bump 到 97:丟 96,97 直接接 95;bump 前的驗證要求 immutableHead = 倒數第二筆 = 94
  const deep = fixture()
  withdraw(deep, '0.1.0-beta.96', '0.1.0-beta.95')
  assert.equal(run(deep).status, 0) // 94 → 95
  publishTag(deep, 'v0.1.0-beta.95')
  writeJson(deep, 'packages/design-system/package.json', { name: '@qijenchen/design-system', version: '0.1.0-beta.96' })
  assert.equal(run(deep).status, 0) // 95 → 96
  publishTag(deep, 'v0.1.0-beta.96')
  assert.deepEqual(JSON.parse(readFileSync(join(deep, lifecyclePath), 'utf8')).snapshots.map((item) => item.releaseVersion), ['0.1.0-beta.94', '0.1.0-beta.95', '0.1.0-beta.96'], '夾具:丟之前三筆')
  writeJson(deep, 'packages/design-system/package.json', { name: '@qijenchen/design-system', version: '0.1.0-beta.97' })
  const deepBumped = run(deep)
  assert.equal(deepBumped.status, 0, deepBumped.stderr)
  assert.match(deepBumped.stdout, /丟棄退出升級鏈的尾端快照:0\.1\.0-beta\.96;0\.1\.0-beta\.97 直接接 0\.1\.0-beta\.95/)
  const deepLedger = JSON.parse(readFileSync(join(deep, lifecyclePath), 'utf8'))
  assert.deepEqual(deepLedger.snapshots.map((item) => item.releaseVersion), ['0.1.0-beta.94', '0.1.0-beta.95', '0.1.0-beta.97'])
  assert.equal(deepLedger.immutableHead.releaseVersion, '0.1.0-beta.95')
  assert.equal(deepLedger.snapshots[2].previousSnapshotSha256, deepLedger.immutableHead.snapshotSha256)
  const deepGreen = run(deep, '--check')
  assert.equal(deepGreen.status, 0, deepGreen.stderr)
}

console.log('✓ version SSOT sync atomically advances an unchanged provider lifecycle, is idempotent, checks without writes, blocks topology drift/symlinks, preserves mode, rolls back mid-transaction, --last-published truncates only unreleased tail snapshots, --check requires the latest published release tag in the lifecycle ledger, and a registered withdrawn release is dropped on bump and skipped by --check')
