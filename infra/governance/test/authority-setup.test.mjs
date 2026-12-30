import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { appendFileSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { mock } from 'node:test'
import { basename, delimiter, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { CONSUMER_RELEASE_ADVISORY_CODE, SEMVER_ADVISORY_DISPOSITIONS } from '../../../scripts/lib/governance-dependency-bootstrap.mjs'
import { resolveClosedPrivateRuntimeBase } from '../../../scripts/lib/closed-tool-execution.mjs'
import { resolveExactNpmRuntimeContract, verifiedNodeTrustArgs } from '../../../scripts/lib/verified-exact-npm-runtime.mjs'
import {
  ADVISORY_REVIEWED_RUNTIME_PINS,
  AUTHORITY_DEPENDENCY_SETUP_COMMAND,
  AUTHORITY_MINIMUM_NODE_VERSION,
  DEPENDENCY_INSTALL_INPUT_PATHS,
  DEPENDENCY_PROGRAM_PATHS,
  defaultAuthorityVulnerabilityPolicy,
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
  // 0.1.0-beta.168:設計系統自己的安裝(npm run setup:dependencies / setup:all,不給旗標)與已發布版使用端同一套判法。
  // 只有「本版沒認列、整筆關在治理用 npm 樹、不是 critical」只提醒;其餘每一種各一格照擋。逐則印等級與網址。
  const NEW_URL = 'https://github.com/advisories/GHSA-new0-0000-0168'
  const advisory = (name, severity, fields = {}) => ({ source: 1299168, name, dependency: name, title: 'fixture', url: NEW_URL, severity, range: '<99.0.0', ...fields })
  const bundled = (name, severity, via, effects = ['npm']) => ({ name, severity, isDirect: false, via, effects, range: '*', nodes: [`node_modules/npm/node_modules/${name}`], fixAvailable: false })
  const npmFinding = (severity, via) => ({ name: 'npm', severity, isDirect: true, via, effects: [], range: '*', nodes: ['node_modules/npm'], fixAvailable: false })
  const newOne = (severity, tweak = () => {}) => {
    const findings = { ssri: bundled('ssri', severity, [advisory('ssri', severity)]), npm: npmFinding(severity, ['ssri']) }
    tweak(findings)
    return findings
  }
  const install = async (findings, options = {}) => {
    const count = (severity) => Object.values(findings).filter((finding) => finding.severity === severity).length
    const counts = { info: 0, low: count('low'), moderate: count('moderate'), high: count('high'), critical: count('critical'), total: Object.keys(findings).length }
    const printed = []
    const spy = mock.method(console, 'error', (line) => printed.push(String(line)))
    try {
      const result = await runAuthorityDependencySetup({
        root: ROOT,
        platform: 'linux',
        nodeVersion: AUTHORITY_MINIMUM_NODE_VERSION,
        runtimeFactory: runtimeFactory(ROOT),
        runner: (_command, args) => (args?.includes('--audit-level=high')
          ? { status: counts.high + counts.critical > 0 ? 1 : 0, stdout: JSON.stringify({ auditReportVersion: 2, vulnerabilities: findings, metadata: { vulnerabilities: counts } }), stderr: '' }
          : successfulRunnerResult(args)),
        ...options,
      })
      return { result, notice: printed.join('\n') }
    } finally { spy.mock.restore() }
  }

  for (const severity of ['moderate', 'high']) {
    const { result, notice } = await install(newOne(severity))
    assert.equal(result.vulnerabilityAudit.status, 'passed-with-untriaged-runtime-advisories', `${severity}:只提醒`)
    assert.ok(notice.includes(CONSUMER_RELEASE_ADVISORY_CODE), `${severity}:印代號`)
    assert.ok(notice.split('\n').includes(`   - [${severity}] ${NEW_URL}`), `${severity}:逐則一行,帶等級與網址`)
    assert.match(notice, /沒認列的 1 則/)
    assert.match(notice, /逐則查核後記進認列表/, '設計系統自己的修法')
    assert.doesNotMatch(notice, /sync-all/, '設計系統自己沒有「升級到下一版」可做')
    await assert.rejects(() => install(newOne(severity), { vulnerabilityPolicy: 'enforce' }), /unremediated high\/moderate finding:ssri/, `${severity}:明寫 enforce 照舊全擋`)
  }
  assert.equal((await install(newOne('low'))).result.vulnerabilityAudit.status, 'passed', 'low 原本就不擋')

  const row = SEMVER_ADVISORY_DISPOSITIONS.find((entry) => entry.disposition === 'accepted-risk')
  const acceptedPlusNew = (fields) => ({
    semver: bundled('semver', 'moderate', [advisory('semver', row.severity, { source: row.source, url: row.url, range: row.range, ...fields }), advisory('semver', 'moderate')]),
    npm: npmFinding('moderate', ['semver']),
  })
  // BL-1514:只打在不進產品的開發工具上 → 只提醒,逐筆印出;npm 自己帶的那一份一起被打到也一樣
  const onTree = (name, nodes, severity = 'high') => ({ [name]: { ...bundled(name, severity, [advisory(name, severity)], []), nodes } })
  for (const severity of ['moderate', 'high']) {
    const { result, notice } = await install(onTree('minimatch', ['node_modules/minimatch'], severity))
    assert.equal(result.vulnerabilityAudit.status, 'passed-with-tool-advisories')
    assert.ok(notice.includes('GOV-TOOL-ADVISORY') && notice.includes(`minimatch ${severity} ← ${NEW_URL}`), notice)
    await assert.rejects(() => install(onTree('minimatch', ['node_modules/minimatch'], severity), { vulnerabilityPolicy: 'enforce' }), /minimatch finding/, '明寫 enforce 照舊全擋')
  }
  const both = await install({
    minimatch: { ...bundled('minimatch', 'moderate', [advisory('minimatch', 'moderate')]), nodes: ['node_modules/minimatch', 'node_modules/npm/node_modules/minimatch'] },
    npm: npmFinding('moderate', ['minimatch']),
  })
  assert.deepEqual(both.result.vulnerabilityAudit.toolFindings.map((item) => item.name), ['minimatch'], '兩份都是工具 → 只提醒')
  // 上一種再加一筆 npm 樹裡、自己帶通報的:它不開 issue、沒有期限,不得搭便車,跟它單獨出現時一樣擋
  const crossing = { minimatch: { ...bundled('minimatch', 'moderate', [advisory('minimatch', 'moderate')]), nodes: ['node_modules/minimatch', 'node_modules/npm/node_modules/minimatch'] } }
  const npmOwn = { name: 'npm', severity: 'high', isDirect: true, via: [advisory('npm', 'high')], effects: [], range: '*', nodes: ['node_modules/npm'], fixAvailable: false }
  await assert.rejects(() => install({ npm: npmOwn }), /npm audit npm /, 'npm 自己的公告,單獨')
  await assert.rejects(() => install({ ...crossing, npm: { ...npmOwn, via: ['minimatch', advisory('npm', 'high')] } }), /npm audit npm /, 'npm 自己的公告 + 跨兩處的工具')
  await assert.rejects(() => install({ ...crossing, ssri: bundled('ssri', 'high', [advisory('ssri', 'high')]), npm: npmFinding('high', ['minimatch', 'ssri']) }), /ssri/, 'npm 內建套件的公告 + 跨兩處的工具')
  const dragged = (via) => ({ chalk: { ...bundled('chalk', 'moderate', via, []), nodes: ['node_modules/npm/node_modules/chalk'] } })
  assert.deepEqual((await install({ ...crossing, ...dragged(['minimatch']) })).result.vulnerabilityAudit.toolFindings.map((item) => item.name).sort(), ['chalk', 'minimatch'], '只是被那一筆牽連的照提醒')
  await assert.rejects(() => install({ ...crossing, ...dragged(['nowhere']) }), /chalk/, '找不到是被誰牽連 → 照擋')

  for (const [why, findings, pattern] of [
    ['critical', newOne('critical'), /unremediated critical finding:/],
    ['專案自己的樹', newOne('high', (value) => { value.ssri.nodes = ['node_modules/ssri'] }), /unremediated high\/moderate finding:ssri/],
    ['會進產品的(鎖檔沒標 dev)', onTree('@tanstack/react-table', ['node_modules/@tanstack/react-table']), /unremediated high\/moderate finding:@tanstack\/react-table/],
    ['會進產品的(只從 peer 走得到,npm 標成 dev)', onTree('react-is', ['node_modules/react-is']), /unremediated high\/moderate finding:react-is/],
    ['同一筆打在工具與會進產品的', onTree('minimatch', ['node_modules/minimatch', 'node_modules/react-is']), /minimatch finding/],
    ['工具但是 critical', onTree('minimatch', ['node_modules/minimatch'], 'critical'), /unremediated critical finding:minimatch/],
    ['認列過的那一則等級變了,又打在工具上', { semver: { ...bundled('semver', 'moderate', [advisory('semver', 'low', { source: row.source, url: row.url, range: row.range }), advisory('semver', 'moderate')], []), nodes: ['node_modules/semver'] } }, /semver finding/],
    ['已認列那一則的等級變了', acceptedPlusNew({ severity: 'low' }), /semver finding/],
    ['已認列那一則的範圍變了', acceptedPlusNew({ range: '>=7.0.0 <7.9.0' }), /semver finding/],
  ]) await assert.rejects(() => install(findings), pattern, `${why} → 照擋`)

  // 這次改動換了治理用 npm 或任一個修補層釘版 → 通報可能是它帶進來的,回到逐則擋;現在的 package.json 三個釘版都是查核過的那一版
  const manifest = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'))
  assert.equal(defaultAuthorityVulnerabilityPolicy(manifest), 'enforce-consumer-release')
  for (const name of ['npm', 'npm-runtime-brace-expansion-patch', 'npm-runtime-tar-patch']) {
    assert.equal(ADVISORY_REVIEWED_RUNTIME_PINS[name], manifest.devDependencies[name], `${name} 的查核記錄 = 現在的釘版`)
    for (const pin of [`${manifest.devDependencies[name]}9`, undefined]) assert.equal(defaultAuthorityVulnerabilityPolicy({ devDependencies: { ...manifest.devDependencies, [name]: pin } }), 'enforce', `${name}=${pin} → 逐則擋`)
  }
  assert.equal(defaultAuthorityVulnerabilityPolicy({}), 'enforce')

  // 同意到期:同一份報告,到期日當天只提醒新的那一則,隔天照擋
  const at = async (day, findings) => {
    mock.timers.enable({ apis: ['Date'], now: new Date(`${day}T12:00:00Z`) })
    try { return await install(findings) } finally { mock.timers.reset() }
  }
  const dayAfter = new Date(Date.parse(`${row.expiresOn}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10)
  const onExpiry = await at(row.expiresOn, acceptedPlusNew())
  assert.equal(onExpiry.result.vulnerabilityAudit.status, 'passed-with-untriaged-runtime-advisories')
  assert.ok(onExpiry.notice.includes(NEW_URL) && /沒認列的 1 則/.test(onExpiry.notice), '已認列的那一則不算進沒認列的清單')
  await assert.rejects(() => at(dayAfter, acceptedPlusNew()), /semver finding/, '同意過、已到期 → 照擋')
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
    {
      // 同一則只在 npm 樹裡的新通報:釘著沒查核過的 npm(這裡用另一個認證版)、不給政策 → 逐則擋;只有釘版那一處不同(查核過的那一版只提醒,見上面那一區塊)
      const tree = pinReferenceNpm(referenceTree(), { version: '11.19.0', integrity: NPM_11_19_0_INTEGRITY })
      const via = { source: 1299168, name: 'ssri', dependency: 'ssri', title: 'fixture', url: 'https://github.com/advisories/GHSA-new0-0000-0168', severity: 'moderate', range: '<99.0.0' }
      const finding = (name, fields) => ({ name, severity: 'moderate', isDirect: false, range: '*', fixAvailable: false, ...fields })
      const vulnerabilities = {
        ssri: finding('ssri', { via: [via], effects: ['npm'], nodes: ['node_modules/npm/node_modules/ssri'] }),
        npm: finding('npm', { isDirect: true, via: ['ssri'], effects: [], nodes: ['node_modules/npm'] }),
      }
      const setup = (options) => runAuthorityDependencySetup({
        root: tree,
        platform: 'linux',
        nodeVersion: AUTHORITY_MINIMUM_NODE_VERSION,
        runtimeFactory: runtimeFactory(tree),
        runner: (_command, args) => (args?.includes('--audit-level=high')
          ? { status: 0, stdout: JSON.stringify({ auditReportVersion: 2, vulnerabilities, metadata: { vulnerabilities: { info: 0, low: 0, moderate: 2, high: 0, critical: 0, total: 2 } } }), stderr: '' }
          : successfulRunnerResult(args)),
        ...options,
      })
      await assert.rejects(() => setup(), /unremediated high\/moderate finding:ssri/, '換過 npm、還沒查核 → 逐則擋')
      assert.equal((await setup({ vulnerabilityPolicy: 'enforce-consumer-release' })).vulnerabilityAudit.status, 'passed-with-untriaged-runtime-advisories', '反面:擋下來的只有預設政策這一處')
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
