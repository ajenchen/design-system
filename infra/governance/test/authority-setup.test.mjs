import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { appendFileSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, delimiter, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { resolveClosedPrivateRuntimeBase } from '../../../scripts/lib/closed-tool-execution.mjs'
import { resolveExactNpmRuntimeContract, verifiedNodeTrustArgs } from '../../../scripts/lib/verified-exact-npm-runtime.mjs'
import {
  AUTHORITY_DEPENDENCY_SETUP_COMMAND,
  AUTHORITY_MINIMUM_NODE_VERSION,
  DEPENDENCY_INSTALL_INPUT_PATHS,
  DEPENDENCY_PROGRAM_PATHS,
  runAuthorityDependencySetup,
  runAuthorityGovernanceSetup,
} from '../../../scripts/gates/static/setup-authority-governance.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const PREREQUISITE_EXECUTABLES = Object.freeze(['bash', 'git', 'jq', 'python3'])

function assertClosedPrerequisiteCalls(calls, platform) {
  assert.equal(calls.length, PREREQUISITE_EXECUTABLES.length)
  const toolRoot = dirname(calls[0].command)
  const temporaryRelative = relative(resolveClosedPrivateRuntimeBase(platform), toolRoot)
  assert.ok(isAbsolute(toolRoot))
  assert.match(basename(toolRoot), /^qijenchen-closed-hook-tools-[A-Za-z0-9_-]+$/)
  assert.ok(
    temporaryRelative !== ''
      && temporaryRelative !== '..'
      && !temporaryRelative.startsWith(`..${sep}`)
      && !isAbsolute(temporaryRelative),
  )
  calls.forEach((call, index) => {
    assert.equal(call.command, resolve(toolRoot, PREREQUISITE_EXECUTABLES[index]))
    assert.equal(call.shell, false)
    assert.equal(call.environment.PATH.split(delimiter)[0], toolRoot)
  })
}

function runtimeFactory(root) {
  const artifact = resolveExactNpmRuntimeContract(root)
  // Spread the contract instead of re-listing fields, exactly like the sibling stub in
  // scripts/tests/test-setup-governance.mjs: re-listing went stale the moment the second overlay
  // (npm-runtime-tar-patch) was pinned, and the stale stub failed the real capability assertion.
  const securityOverlay = {
    schemaVersion: 1,
    kind: 'verified-npm-runtime-security-overlay-receipt',
    status: 'applied',
    ...artifact.securityOverlay,
    npmVersion: artifact.version,
    treeDigest: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
  }
  const installedOverlay = {
    schemaVersion: 1,
    kind: 'verified-installed-npm-security-overlay-receipt',
    status: 'verified',
    identityDigest: securityOverlay.identityDigest,
    npmVersion: securityOverlay.npmVersion,
    package: securityOverlay.package,
    version: securityOverlay.version,
    integrity: securityOverlay.integrity,
    target: securityOverlay.target,
    treeDigest: securityOverlay.treeDigest,
    auditClosureDigest: 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
    auditClosure: [
      { path: 'node_modules/brace-expansion', name: 'brace-expansion', version: '5.0.8', dependency: null },
      { path: 'node_modules/minimatch', name: 'minimatch', version: '10.2.5', dependency: { name: 'brace-expansion', range: '^5.0.5' } },
      { path: 'node_modules/npm-runtime-brace-expansion-patch', name: 'brace-expansion', version: '5.0.8', dependency: null },
      { path: 'node_modules/eslint', name: 'eslint', version: '10.8.0', dependency: { name: 'minimatch', range: '^10.2.5' } },
    ],
  }
  return async () => ({
    cli: '/verified/npm-cli.js',
    artifact,
    securityOverlay,
    toolchain: { node: process.versions.node, npm: artifact.version },
    applyInstalledSecurityOverlay() { return installedOverlay },
    verifyInstalledSecurityOverlay() { return installedOverlay },
    cleanup() {},
  })
}

function successfulRunnerResult(args) {
  if (args?.includes('--audit-level=high')) {
    return {
      status: 0,
      stdout: JSON.stringify({
        auditReportVersion: 2,
        vulnerabilities: {},
        metadata: {
          vulnerabilities: { info: 0, low: 0, moderate: 0, high: 0, critical: 0, total: 0 },
          dependencies: { prod: 0, dev: 0, optional: 0, peer: 0, peerOptional: 0, total: 0 },
        },
      }),
      stderr: '',
    }
  }
  // 簽章檢查要印出驗過哪些證明(GOV-NPM-REGISTRY-004,BL-1294):沒印出來 = 沒驗,照樣紅
  if (args?.includes('signatures')) return { status: 0, stdout: JSON.stringify({ invalid: [], missing: [], verified: [] }), stderr: '' }
  return { status: 0 }
}

{
  const calls = []
  const result = await runAuthorityGovernanceSetup({
    root: ROOT,
    platform: 'darwin',
    nodeVersion: AUTHORITY_MINIMUM_NODE_VERSION,
    baseEnvironment: {
      PATH: process.env.PATH,
      PLAYWRIGHT_BROWSERS_PATH: '/unreviewed/cache',
      // 帶帳密的代理照舊剝除(2026-11-26 起不帶帳密的 HTTPS_PROXY / NO_PROXY 會轉送,見下一個區塊)。
      HTTPS_PROXY: 'https://attacker:secret@attacker.invalid',
      HTTP_PROXY: 'http://attacker.invalid',
      ALL_PROXY: 'http://attacker.invalid',
      SSL_CERT_FILE: '/tmp/attacker.pem',
      NODE_TLS_REJECT_UNAUTHORIZED: '0',
      LD_PRELOAD: '/tmp/attacker.so',
      BASH_ENV: '/tmp/attacker.sh',
      GIT_CONFIG_GLOBAL: '/tmp/attacker.gitconfig',
      NPM_CONFIG_USERCONFIG: '/tmp/attacker.npmrc',
      ANTHROPIC_API_KEY: 'secret',
    },
    runtimeFactory: runtimeFactory(ROOT),
    runner(command, args, options) {
      calls.push({ command, args, shell: options.shell, cwd: options.cwd, environment: options.env })
      return successfulRunnerResult(args)
    },
  })
  assert.equal(result.toolchain.npm, '11.21.3', 'DS 自己(authority)鎖的治理版 npm(BL-582,0.1.0-beta.167 起)')
  // Ordinary setup ends at the deterministic governance check; the complete All-Harness
  // is release-time (or explicit opt-in via withAllHarnesses / DS_SETUP_ALL_HARNESS=1).
  assert.deepEqual(result.steps, [
    'verified-exact-npm-runtime',
    'locked-install',
    'signature-audit',
    'vulnerability-audit',
    'exact-playwright-runtime',
    'authority-governance-check',
  ])
  assert.equal(calls.length, 9)
  assertClosedPrerequisiteCalls(calls.slice(0, 4), 'darwin')
  assert.ok(calls.slice(4).every((call) => call.command === process.execPath && call.shell === false && call.cwd === ROOT))
  // 2026-11-26:鎖定 npm 一律以 --use-system-ca(本 Node 支援時)開頭,接著才是 exact CLI 與 npm 參數。
  const trustArgs = verifiedNodeTrustArgs()
  assert.ok(calls.slice(4, 7).every((call) => JSON.stringify(call.args.slice(0, trustArgs.length)) === JSON.stringify(trustArgs)))
  assert.deepEqual(calls.slice(4, 7).map((call) => call.args[trustArgs.length + 1]), ['ci', 'audit', 'audit'])
  assert.deepEqual(calls.slice(7).map((call) => call.args), [
    ['scripts/gates/static/ensure-playwright-browsers.mjs'],
    ['scripts/gates/static/governance-build-graph.mjs', '--check'],
  ])
  for (const call of calls) {
    for (const hostile of [
      'PLAYWRIGHT_BROWSERS_PATH', 'HTTPS_PROXY', 'HTTP_PROXY', 'ALL_PROXY', 'SSL_CERT_FILE', 'NODE_TLS_REJECT_UNAUTHORIZED',
      'LD_PRELOAD', 'BASH_ENV', 'GIT_CONFIG_GLOBAL', 'ANTHROPIC_API_KEY',
    ]) assert.equal(Object.hasOwn(call.environment, hostile), false, `${hostile} leaked to ${call.command}`)
  }
}

{
  // 2026-11-26(雲端 setup:all 的 audit signatures ENOTFOUND tuf-repo-cdn.sigstore.dev):不帶帳密的 HTTPS_PROXY / NO_PROXY
  // 轉送到鎖定 npm 三步與 Playwright 安裝(setup:all 路徑上會連網的子行程),只用來路由;HTTP_PROXY / ALL_PROXY / CA 變數照舊剝除。
  // 封閉前置工具探針(前 4 個呼叫)不連網、環境另建,不帶代理。判定只住 resolveGovernanceProxyForwarding。
  const calls = []
  await runAuthorityGovernanceSetup({
    root: ROOT,
    platform: 'darwin',
    nodeVersion: AUTHORITY_MINIMUM_NODE_VERSION,
    baseEnvironment: {
      PATH: process.env.PATH,
      HTTPS_PROXY: 'http://proxy.internal:3128',
      NO_PROXY: 'localhost,registry.npmjs.org',
      HTTP_PROXY: 'http://proxy.internal:3128',
      ALL_PROXY: 'http://proxy.internal:3128',
      SSL_CERT_FILE: '/tmp/attacker.pem',
    },
    runtimeFactory: runtimeFactory(ROOT),
    runner(command, args, options) {
      calls.push({ command, args, environment: options.env })
      return successfulRunnerResult(args)
    },
  })
  assert.equal(calls.length, 9)
  for (const call of calls.slice(0, 4)) assert.equal(Object.hasOwn(call.environment, 'HTTPS_PROXY'), false, 'closed prerequisite probes never route anywhere')
  for (const call of calls.slice(4, 8)) {
    assert.equal(call.environment.HTTPS_PROXY, 'http://proxy.internal:3128', `credential-free HTTPS_PROXY must reach ${call.args.join(' ')}`)
    assert.equal(call.environment.NO_PROXY, 'localhost,registry.npmjs.org')
    for (const hostile of ['HTTP_PROXY', 'ALL_PROXY', 'SSL_CERT_FILE']) assert.equal(Object.hasOwn(call.environment, hostile), false, `${hostile} leaked`)
  }
  assert.deepEqual(calls[7].args, ['scripts/gates/static/ensure-playwright-browsers.mjs'])
}

{
  // Explicit opt-in still runs the timeout-derived All-Harness step as the final stage.
  const calls = []
  const result = await runAuthorityGovernanceSetup({
    root: ROOT,
    platform: 'darwin',
    nodeVersion: AUTHORITY_MINIMUM_NODE_VERSION,
    baseEnvironment: { PATH: process.env.PATH },
    withAllHarnesses: true,
    runtimeFactory: runtimeFactory(ROOT),
    runner(command, args, options) {
      calls.push({ command, args, shell: options.shell })
      return successfulRunnerResult(args)
    },
  })
  assert.deepEqual(result.steps.slice(-3), [
    'exact-playwright-runtime',
    'authority-governance-check',
    'all-registered-harnesses',
  ])
  assert.deepEqual(calls.at(-1).args, ['infra/governance/bin/run-harnesses.mjs'])
}

{
  assert.equal(AUTHORITY_DEPENDENCY_SETUP_COMMAND, 'node scripts/gates/static/setup-authority-governance.mjs --dependencies-only')
  const calls = []
  const result = await runAuthorityDependencySetup({
    root: ROOT,
    platform: 'linux',
    nodeVersion: AUTHORITY_MINIMUM_NODE_VERSION,
    runtimeFactory: runtimeFactory(ROOT),
    runner(command, args, options) {
      calls.push({ command, args, shell: options.shell, environment: options.env })
      return successfulRunnerResult(args)
    },
  })
  assert.deepEqual(result.steps, ['verified-exact-npm-runtime', 'locked-install', 'signature-audit', 'vulnerability-audit'])
  assert.equal(calls.length, 7)
  assertClosedPrerequisiteCalls(calls.slice(0, 4), 'linux')
  assert.ok(calls.slice(4).every((call) => call.command === process.execPath && call.shell === false))
}

{
  const calls = []
  await runAuthorityGovernanceSetup({
    root: ROOT,
    platform: 'linux',
    nodeVersion: AUTHORITY_MINIMUM_NODE_VERSION,
    runtimeFactory: runtimeFactory(ROOT),
    runner(command, args, options) {
      calls.push({ command, args, shell: options.shell })
      return successfulRunnerResult(args)
    },
  })
  assert.deepEqual(calls[7].args, ['scripts/gates/static/ensure-playwright-browsers.mjs', '--with-deps'])
  assert.ok(calls.slice(4).every((call) => call.command === process.execPath && call.shell === false))
}

await assert.rejects(
  () => runAuthorityGovernanceSetup({
    root: ROOT,
    platform: 'darwin',
    nodeVersion: '22.12.9',
    runtimeFactory: runtimeFactory(ROOT),
    runner: (_command, args) => successfulRunnerResult(args),
  }),
  /Node\.js 22\.13\.0 or newer is required/,
)

await assert.rejects(
  () => runAuthorityGovernanceSetup({
    root: ROOT,
    platform: 'win32',
    nodeVersion: AUTHORITY_MINIMUM_NODE_VERSION,
    runtimeFactory: runtimeFactory(ROOT),
    runner: (_command, args) => successfulRunnerResult(args),
  }),
  /native Windows is unsupported/,
)

{
  // 2026-12-04(PR #187「Build the reference (main) Storybook」0 分鐘紅):ci.yml 參考建置與 visual-regression.yml 重拍都用
  // HEAD 的程式 `--dependencies-only --root=<參考樹>` 裝一棵舊樹;舊樹沒有之後才加的程式檔(BL-217 的 npm-registry-mirror.mjs),
  // 修前整份清單對參考樹抓 → ENOENT。這裡的參考樹只放三個安裝輸入與它自己的入口檔、沒有任何其他 scripts/,就是「比程式舊」的最極端形狀。
  // 兩面:舊樹要裝得起來;安裝中改到參考樹的安裝輸入、或改到程式所在處的程式檔,都必須紅(守的東西沒有變少)。
  const scratch = []
  const directory = (prefix) => {
    const path = realpathSync(mkdtempSync(join(tmpdir(), prefix)))
    scratch.push(path)
    return path
  }
  // 2026-12-12(0.1.0-beta.162 搬檔,參考建置 ×8 紅 GOV-AUTHORITY-SETUP-001 dependency setup command drifted):參考樹的入口是**它自己那時候**的
  // 路徑(main 的是 node scripts/setup-authority-governance.mjs),不是本程式現在的路徑。夾具照真實的舊樹放:package.json 的入口指向舊路徑,
  // 舊路徑上是那棵樹自己的入口程式(只放它逐字宣告自己的那一行)。`entry` 給對照組換成別的形狀。
  const LEGACY_ENTRY = 'scripts/setup-authority-governance.mjs'
  const referenceTree = ({ entry = LEGACY_ENTRY, declares = `node ${LEGACY_ENTRY} --dependencies-only`, writeEntry = true } = {}) => {
    const tree = directory('authority-reference-tree-')
    for (const path of DEPENDENCY_INSTALL_INPUT_PATHS) copyFileSync(join(ROOT, path), join(tree, path))
    const manifest = JSON.parse(readFileSync(join(tree, 'package.json'), 'utf8'))
    assert.equal(manifest.scripts['setup:dependencies'], AUTHORITY_DEPENDENCY_SETUP_COMMAND, 'the fixture starts from the current entry before relocating it')
    manifest.scripts['setup:dependencies'] = `node ${entry} --dependencies-only`
    writeFileSync(join(tree, 'package.json'), `${JSON.stringify(manifest, null, 2)}\n`)
    if (writeEntry) {
      mkdirSync(dirname(join(tree, entry)), { recursive: true })
      writeFileSync(join(tree, entry), `export const AUTHORITY_DEPENDENCY_SETUP_COMMAND = '${declares}'\n`)
    }
    for (const args of [['init', '-q'], ['add', '-A']]) {
      const result = spawnSync('git', args, { cwd: tree, encoding: 'utf8' })
      assert.equal(result.status, 0, `git ${args.join(' ')} in the reference fixture:${result.stderr}`)
    }
    return tree
  }
  const programCopy = () => {
    const programRoot = directory('authority-program-root-')
    for (const path of DEPENDENCY_PROGRAM_PATHS) {
      mkdirSync(dirname(join(programRoot, path)), { recursive: true })
      copyFileSync(join(ROOT, path), join(programRoot, path))
    }
    return programRoot
  }
  const isLockedInstall = (args) => Array.isArray(args) && args.includes('ci')
  try {
    {
      const tree = referenceTree()
      const calls = []
      const result = await runAuthorityDependencySetup({
        root: tree,
        platform: 'linux',
        nodeVersion: AUTHORITY_MINIMUM_NODE_VERSION,
        vulnerabilityPolicy: 'report-render-only-reference',
        runtimeFactory: runtimeFactory(tree),
        runner(command, args, options) {
          calls.push({ args, cwd: options.cwd })
          return successfulRunnerResult(args)
        },
      })
      assert.deepEqual(result.steps, ['verified-exact-npm-runtime', 'locked-install', 'signature-audit', 'vulnerability-audit'])
      assert.equal(calls.filter((call) => isLockedInstall(call.args)).length, 1)
      assert.equal(calls.find((call) => isLockedInstall(call.args)).cwd, tree, 'the locked install must run inside the reference tree')
    }
    // BL-582(0.1.0-beta.167):本程式起 DS 鎖 npm 11.21.3,參考樹(main / 上一個已發布版)仍鎖 11.19.0。參考樹只要求 npm 是認證清單之一、
    // packageManager / 鎖檔根 / npm 本體三處一致;不認證的版本(11.20.0)或三處不一致 → 紅。
    const pinReferenceNpm = (tree, { version, integrity, packageManager = `npm@${version}` }) => {
      const manifest = JSON.parse(readFileSync(join(tree, 'package.json'), 'utf8'))
      manifest.packageManager = packageManager
      manifest.devDependencies.npm = version
      writeFileSync(join(tree, 'package.json'), `${JSON.stringify(manifest, null, 2)}\n`)
      const lock = JSON.parse(readFileSync(join(tree, 'package-lock.json'), 'utf8'))
      lock.packages[''].devDependencies.npm = version
      Object.assign(lock.packages['node_modules/npm'], { version, resolved: `https://registry.npmjs.org/npm/-/npm-${version}.tgz`, integrity })
      writeFileSync(join(tree, 'package-lock.json'), `${JSON.stringify(lock, null, 2)}\n`)
      return tree
    }
    const NPM_11_19_0_INTEGRITY = 'sha512-SDd/hHg3KqHE5Ht2NHWxNYNtqCQ2pXAPLl6OtQhPyED5PHsRfrOtO199MZTIG2cQoQ1ZRI9t28shrD+2cr3AAw=='
    {
      const tree = pinReferenceNpm(referenceTree(), { version: '11.19.0', integrity: NPM_11_19_0_INTEGRITY })
      const result = await runAuthorityDependencySetup({
        root: tree,
        platform: 'linux',
        nodeVersion: AUTHORITY_MINIMUM_NODE_VERSION,
        vulnerabilityPolicy: 'report-render-only-reference',
        runtimeFactory: runtimeFactory(tree),
        runner: (_command, args) => successfulRunnerResult(args),
      })
      assert.equal(result.toolchain.npm, '11.19.0', 'a reference tree still locked to the historical certified npm installs with its own npm')
    }
    for (const [label, pin, pattern] of [
      ['an uncertified npm', { version: '11.20.0', integrity: NPM_11_19_0_INTEGRITY }, /GOV-AUTHORITY-SETUP-001:reference tree npm runtime is not certified\(11\.20\.0\)/],
      ['packageManager disagreeing with the lock', { version: '11.19.0', integrity: NPM_11_19_0_INTEGRITY, packageManager: 'npm@11.21.3' }, /GOV-AUTHORITY-SETUP-001:authority runtime declaration drifted/],
    ]) {
      const tree = pinReferenceNpm(referenceTree(), pin)
      await assert.rejects(
        () => runAuthorityDependencySetup({
          root: tree,
          platform: 'linux',
          nodeVersion: AUTHORITY_MINIMUM_NODE_VERSION,
          vulnerabilityPolicy: 'report-render-only-reference',
          runtimeFactory: async () => assert.fail('a rejected reference tree must not build a runtime'),
          runner: (_command, args) => successfulRunnerResult(args),
        }),
        pattern,
        `a reference tree pinning ${label} must fail closed`,
      )
    }
    // 對照組:入口指到的檔沒有宣告自己是這一行(例:消費端的 setup 程式)、或入口檔不在那棵樹裡 → 仍然紅(守的是「它是 authority 樹」,沒有變少)。
    for (const [label, shape] of [
      ['an entry that does not declare itself as the authority dependency setup', { entry: 'scripts/setup-governance.mjs', declares: 'node scripts/setup-governance.mjs' }],
      ['an entry file missing from the reference tree', { writeEntry: false }],
    ]) {
      const tree = referenceTree(shape)
      await assert.rejects(
        () => runAuthorityDependencySetup({
          root: tree,
          platform: 'linux',
          nodeVersion: AUTHORITY_MINIMUM_NODE_VERSION,
          vulnerabilityPolicy: 'report-render-only-reference',
          runtimeFactory: runtimeFactory(tree),
          runner: (_command, args) => successfulRunnerResult(args),
        }),
        /GOV-AUTHORITY-SETUP-001:package\.json authority dependency setup command drifted/,
        `${label} must still fail the authority-role check`,
      )
    }
    {
      const tree = referenceTree()
      await assert.rejects(
        () => runAuthorityDependencySetup({
          root: tree,
          platform: 'linux',
          nodeVersion: AUTHORITY_MINIMUM_NODE_VERSION,
          vulnerabilityPolicy: 'report-render-only-reference',
          runtimeFactory: runtimeFactory(tree),
          runner(_command, args) {
            if (isLockedInstall(args)) appendFileSync(join(tree, 'package-lock.json'), '\n')
            return successfulRunnerResult(args)
          },
        }),
        /bootstrap install mutated committed setup authority:package-lock\.json/,
        'a reference-tree install input mutated by the install must still fail closed',
      )
    }
    {
      const tree = referenceTree()
      const programRoot = programCopy()
      await assert.rejects(
        () => runAuthorityDependencySetup({
          root: tree,
          programRoot,
          platform: 'linux',
          nodeVersion: AUTHORITY_MINIMUM_NODE_VERSION,
          vulnerabilityPolicy: 'report-render-only-reference',
          runtimeFactory: runtimeFactory(tree),
          runner(_command, args) {
            if (isLockedInstall(args)) appendFileSync(join(programRoot, 'scripts/lib/npm-registry-mirror.mjs'), '\n')
            return successfulRunnerResult(args)
          },
        }),
        /setup mutated committed authority:scripts\/lib\/npm-registry-mirror\.mjs/,
        'the running program mutated during a foreign-tree install must still fail closed',
      )
    }
  } finally {
    for (const path of scratch) rmSync(path, { recursive: true, force: true })
  }
}

console.log('✓ DS-author setup is one exact-runtime command with closed install, browser, governance and Harness stages')
