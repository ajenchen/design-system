#!/usr/bin/env node
// @implements packages/design-system/ds-canonical/references/engineering-check-rules.md#供應鏈與安裝 「DS 的 `setup:governance`(`setup:all` 的一段)用釘死版本的 npm 裝依賴、Node 不得低於最低版本,接著裝瀏覽器、跑治理檢查,過程不得改動 git 看得到的檔案。」
// @implements packages/design-system/ds-canonical/references/engineering-check-rules.md#供應鏈與安裝 「照擋的是:會進產品的、critical、已同意但到期的、認列過而等級或範圍變了的。」
// @gate-contract
//   保證: 這棵樹用認證過的 npm、夠新的 Node、照鎖檔裝好依賴與瀏覽器;安裝過程沒有改到任何進版控的檔
//   紅: Node 太舊、npm 不在認證清單、packageManager 與鎖檔不一致、安裝改到鎖檔或安裝程式自己 → 指名並紅
//   綠: 乾淨的樹、以及鎖著認證過的舊版 npm 的參考樹 → 裝得起來(infra/governance/test/authority-setup.test.mjs 兩面都跑)

import { spawnSync } from 'node:child_process'
import { existsSync, lstatSync, readFileSync, realpathSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  GOVERNANCE_CLOSED_PROJECT_NPM_CONFIG_LINES,
  GOVERNANCE_DEPENDENCY_CERTIFIED_NPM_VERSIONS,
  GOVERNANCE_DEPENDENCY_EXACT_NPM_VERSION,
  GOVERNANCE_DEPENDENCY_MINIMUM_NODE_VERSION,
  CONSUMER_RELEASE_VULNERABILITY_POLICY,
  GOVERNANCE_VULNERABILITY_POLICIES,
  runClosedBootstrapStep,
  runVerifiedGovernanceDependencyBootstrap,
  sanitizeGovernanceBootstrapEnvironment,
} from '../../lib/governance-dependency-bootstrap.mjs'
import {
  resolveExactNpmArtifact,
} from '../../lib/verified-exact-npm-runtime.mjs'
import { toolAdvisoryNotice, toolOnlyFinding } from '../../lib/tool-advisories.mjs'
import {
  assertGitVisibleWorktreeUnchanged,
  captureGitVisibleWorktree,
} from '../../lib/worktree-fingerprint.mjs'

export const AUTHORITY_SETUP_COMMAND = 'node scripts/gates/static/setup-authority-governance.mjs'
export const AUTHORITY_DEPENDENCY_SETUP_COMMAND = 'node scripts/gates/static/setup-authority-governance.mjs --dependencies-only'
export const AUTHORITY_MINIMUM_NODE_VERSION = GOVERNANCE_DEPENDENCY_MINIMUM_NODE_VERSION
// DS 自己這棵樹鎖的 npm(BL-582 起 11.21.3)。`--root=<參考樹>` 裝的是舊 commit,那棵樹鎖的是它當時的 npm(0.1.0-beta.166 以前 = 11.19.0,BL-591 起不再認證、裝不起來),
// 只要求是認證清單之一、且 packageManager / 鎖檔根 / npm 本體三處一致 —— 與修補層歷史釘版只給參考樹的道理相同。
export const AUTHORITY_EXACT_NPM_VERSION = GOVERNANCE_DEPENDENCY_EXACT_NPM_VERSION
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
// 安裝不得改到的兩類檔,住處不同:安裝輸入屬於「被安裝的那棵樹」,安裝程式屬於「正在跑的這份治理程式」。
// 平常兩者是同一棵樹;`--root=<參考樹>` 時不是 —— 程式是 HEAD 的,參考樹可以是任何舊 commit,
// 舊樹裡沒有之後才加的程式檔(2026-12-04 PR #187:BL-217 加了 npm-registry-mirror.mjs,參考建置對 main 樹抓它 → ENOENT,
// 「Build the reference (main) Storybook」0 分鐘紅)。參考樹整棵 git 可見工作樹另由 afterStage 的指紋守。
export const DEPENDENCY_INSTALL_INPUT_PATHS = Object.freeze([
  'package.json',
  'package-lock.json',
  '.npmrc',
])
export const DEPENDENCY_PROGRAM_PATHS = Object.freeze([
  'scripts/gates/static/setup-authority-governance.mjs',
  'scripts/lib/governance-dependency-bootstrap.mjs',
  'scripts/lib/npm-registry-mirror.mjs',
  'scripts/lib/tool-advisories.mjs',
  'scripts/lib/verified-exact-npm-runtime.mjs',
  'scripts/lib/worktree-fingerprint.mjs',
])
const DEPENDENCY_AUTHORITY_PATHS = Object.freeze([...DEPENDENCY_INSTALL_INPUT_PATHS, ...DEPENDENCY_PROGRAM_PATHS])
const AUTHORITY_PATHS = Object.freeze([
  ...DEPENDENCY_AUTHORITY_PATHS,
  'scripts/gates/static/ensure-playwright-browsers.mjs',
  'scripts/gates/static/governance-build-graph.mjs',
  'infra/governance/bin/run-harnesses.mjs',
  'infra/governance/lib/harness-registry.mjs',
  'infra/governance/lib/playwright-runtime.mjs',
  'scripts/lib/playwright-runtime.mjs',
  'infra/governance/providers/harness-registry.json',
  'infra/governance/providers/harness-source-inventory.json',
])

function invariant(condition, message) {
  if (!condition) throw new Error(`GOV-AUTHORITY-SETUP-001:${message}`)
}

function regularBytes(root, path) {
  const absolute = join(root, path)
  const info = lstatSync(absolute)
  invariant(info.isFile() && !info.isSymbolicLink() && info.nlink === 1 && realpathSync(absolute) === absolute, `authority path is unsafe:${path}`)
  return readFileSync(absolute)
}

function authoritySnapshot(root, paths = AUTHORITY_PATHS) {
  return paths.map((path) => ({ path, bytes: regularBytes(root, path) }))
}

function assertAuthoritySnapshot(root, snapshot) {
  for (const entry of snapshot) invariant(regularBytes(root, entry.path).equals(entry.bytes), `setup mutated committed authority:${entry.path}`)
}

function stableVersionAtLeast(candidateValue, minimumValue) {
  const parse = (value) => {
    const match = String(value).match(/^v?(\d+)\.(\d+)\.(\d+)(?:[-+][0-9A-Za-z.-]+)?$/)
    invariant(match, `invalid Node.js version:${String(value)}`)
    return match.slice(1, 4)
  }
  const candidate = parse(candidateValue)
  const minimum = parse(minimumValue)
  for (let index = 0; index < 3; index += 1) {
    if (candidate[index] === minimum[index]) continue
    return candidate[index].length !== minimum[index].length
      ? candidate[index].length > minimum[index].length
      : candidate[index] > minimum[index]
  }
  return true
}

export function verifyAuthorityRuntime({
  root: requestedRoot = ROOT,
  nodeVersion = process.versions.node,
} = {}) {
  const root = realpathSync(resolve(requestedRoot))
  invariant(
    stableVersionAtLeast(nodeVersion, AUTHORITY_MINIMUM_NODE_VERSION),
    `Node.js ${AUTHORITY_MINIMUM_NODE_VERSION} or newer is required; received ${String(nodeVersion)}`,
  )
  const manifest = JSON.parse(regularBytes(root, 'package.json').toString('utf8'))
  const lock = JSON.parse(regularBytes(root, 'package-lock.json').toString('utf8'))
  invariant(manifest.scripts?.['setup:dependencies'] === AUTHORITY_DEPENDENCY_SETUP_COMMAND, 'package.json authority dependency setup command drifted')
  invariant(
    manifest.packageManager === `npm@${AUTHORITY_EXACT_NPM_VERSION}` && manifest.engines?.node === `>=${AUTHORITY_MINIMUM_NODE_VERSION}`,
    'authority runtime declaration drifted',
  )
  invariant(lock.lockfileVersion === 3 && lock.packages?.['']?.engines?.node === `>=${AUTHORITY_MINIMUM_NODE_VERSION}`, 'package-lock authority runtime declaration drifted')
  invariant(lock.packages?.['']?.devDependencies?.npm === AUTHORITY_EXACT_NPM_VERSION, 'package-lock root npm runtime declaration drifted')
  const npmArtifact = resolveExactNpmArtifact(root)
  invariant(npmArtifact.version === AUTHORITY_EXACT_NPM_VERSION, `authority npm runtime must remain exactly ${AUTHORITY_EXACT_NPM_VERSION}`)
  return Object.freeze({
    root,
    toolchain: Object.freeze({ node: String(nodeVersion), npm: npmArtifact.version }),
  })
}

// 被安裝的樹是不是 authority 樹(M37 三問,2026-12-12):要保證的是「這棵樹自己的 setup:dependencies 走的就是 authority 依賴 bootstrap」。
// 裝自己這棵樹 → 入口就是本程式,逐字比 AUTHORITY_DEPENDENCY_SETUP_COMMAND。裝別棵樹(--root=<參考樹>)→ 那棵樹可以是任何舊 commit,
// 本程式在那裡可能住在別的路徑(0.1.0-beta.162 把 scripts/ 第一層搬進子資料夾,main 的入口仍是 node scripts/setup-authority-governance.mjs);
// 拿本程式的路徑字串去比,量到的是「程式搬過家沒有」,不是「那棵樹是不是 authority 樹」—— 參考樹安裝因此在搬家那一版全紅。
// 別棵樹改成:入口必須是 `node <樹內路徑> --dependencies-only`,那個檔是那棵樹裡的一般檔,而且它自己逐字宣告
// AUTHORITY_DEPENDENCY_SETUP_COMMAND 就是這一行 —— 與那棵樹自己的程式在原地會做的比對是同一件事;只讀不執行那棵樹的任何程式。
const FOREIGN_DEPENDENCY_SETUP_COMMAND = /^node ((?:[A-Za-z0-9_-]+\/)+[A-Za-z0-9_.-]+\.mjs) --dependencies-only$/

function assertTreeDependencySetupEntry(authorityRoot, manifest, { foreignTree }) {
  const command = manifest.scripts?.['setup:dependencies']
  if (!foreignTree) {
    invariant(command === AUTHORITY_DEPENDENCY_SETUP_COMMAND, 'package.json authority dependency setup command drifted')
    return
  }
  const entry = typeof command === 'string' ? command.match(FOREIGN_DEPENDENCY_SETUP_COMMAND)?.[1] : undefined
  invariant(entry && existsSync(join(authorityRoot, entry)), `package.json authority dependency setup command drifted:${String(command)}`)
  const declared = regularBytes(authorityRoot, entry).toString('utf8').split('\n')
  invariant(
    declared.includes(`export const AUTHORITY_DEPENDENCY_SETUP_COMMAND = '${command}'`),
    `package.json authority dependency setup command drifted:${entry} does not declare itself as ${command}`,
  )
}

function runStep(command, args, { root, env, runner, timeoutMs }) {
  return runClosedBootstrapStep(command, args, {
    root,
    environment: env,
    runner,
    errorPrefix: 'GOV-AUTHORITY-SETUP-001',
    ...(timeoutMs === undefined ? {} : { timeoutMs }),
  })
}

export async function runAuthorityAllHarnessStep({ root: requestedRoot = ROOT, environment = process.env, runner = spawnSync } = {}) {
  const root = realpathSync(resolve(requestedRoot))
  // Keep the pre-install authority entrypoint dependency-free. The Harness contract loads only
  // after the exact locked dependency bootstrap has completed.
  const {
    deriveAuthorityAllHarnessTimeoutMs,
    readHarnessRegistry,
  } = await import('../../../infra/governance/lib/harness-registry.mjs')
  const registry = readHarnessRegistry(join(root, 'infra/governance/providers/harness-registry.json'))
  invariant(
    JSON.stringify(registry.runner?.command) === JSON.stringify(['node', 'infra/governance/bin/run-harnesses.mjs']),
    'Harness registry runner command drifted',
  )
  const timeoutMs = deriveAuthorityAllHarnessTimeoutMs(registry)
  return runStep(process.execPath, ['infra/governance/bin/run-harnesses.mjs'], { root, env: environment, runner, timeoutMs })
}

// 逐則查核過的治理用 npm 與兩個修補層釘版。0.1.0-beta.168 起設計系統自己的安裝不給旗標時,只有釘版與這裡逐字相同,才用已發布版使用端那套判法
//(沒認列的新一則、只在 npm 樹裡、不是 critical → 只提醒;範圍與 user 同意:lib/governance-dependency-bootstrap.mjs CONSUMER_RELEASE_VULNERABILITY_POLICY
// 上方)。釘版不同 = 這次改動換了 npm,報告裡的通報可能是它新帶進來的 → 回到 enforce 逐則擋。
// 換版時:先換 package.json、照 enforce 跑到全部逐則認列,**再**改這裡;同一次改兩邊等於跳過查核。
export const ADVISORY_REVIEWED_RUNTIME_PINS = Object.freeze({
  npm: '11.21.3',
  'npm-runtime-brace-expansion-patch': 'npm:brace-expansion@5.0.12',
  'npm-runtime-tar-patch': 'npm:tar@7.5.24',
})

/** 純函式:不給 --vulnerability-policy 時用哪個政策(manifest = 被安裝那棵樹的 package.json)。 */
export function defaultAuthorityVulnerabilityPolicy(manifest) {
  const reviewed = Object.entries(ADVISORY_REVIEWED_RUNTIME_PINS).every(([name, pin]) => manifest?.devDependencies?.[name] === pin)
  return reviewed ? CONSUMER_RELEASE_VULNERABILITY_POLICY : 'enforce'
}

export async function runAuthorityDependencySetup({
  root: requestedRoot = ROOT,
  platform = process.platform,
  nodeVersion = process.versions.node,
  baseEnvironment = process.env,
  runner = spawnSync,
  runtimeFactory,
  vulnerabilityPolicy: requestedVulnerabilityPolicy,
  programRoot: requestedProgramRoot = ROOT,
} = {}) {
  const root = realpathSync(resolve(requestedRoot))
  const programRoot = realpathSync(resolve(requestedProgramRoot))
  const vulnerabilityPolicy = requestedVulnerabilityPolicy ?? defaultAuthorityVulnerabilityPolicy(JSON.parse(regularBytes(root, 'package.json').toString('utf8')))
  const callerWorktree = captureGitVisibleWorktree(root)
  // 裝自己這棵樹:輸入與程式同處,整份清單交給 bootstrap(與修前逐位元相同)。
  // 裝別棵樹(--root):bootstrap 只守那棵樹的安裝輸入,程式檔在它真正所在的 programRoot 守。
  const foreignTree = root !== programRoot
  const programSnapshot = foreignTree ? authoritySnapshot(programRoot, DEPENDENCY_PROGRAM_PATHS) : null
  const dependencies = await runVerifiedGovernanceDependencyBootstrap({
    root,
    platform,
    nodeVersion,
    baseEnvironment,
    runner,
    vulnerabilityPolicy,
    advisoryNoticeAudience: 'authority',
    toolOnlyFinding: toolOnlyFinding(JSON.parse(regularBytes(root, 'package-lock.json').toString('utf8'))),
    ...(runtimeFactory ? { runtimeFactory } : {}),
    authorityPaths: foreignTree ? DEPENDENCY_INSTALL_INPUT_PATHS : DEPENDENCY_AUTHORITY_PATHS,
    expectedNpmrcLines: GOVERNANCE_CLOSED_PROJECT_NPM_CONFIG_LINES,
    errorPrefix: 'GOV-AUTHORITY-SETUP-001',
    validateRoleRepository(authorityRoot) {
      const manifest = JSON.parse(regularBytes(authorityRoot, 'package.json').toString('utf8'))
      const lock = JSON.parse(regularBytes(authorityRoot, 'package-lock.json').toString('utf8'))
      assertTreeDependencySetupEntry(authorityRoot, manifest, { foreignTree })
      const treeNpm = foreignTree ? resolveExactNpmArtifact(authorityRoot).version : AUTHORITY_EXACT_NPM_VERSION
      invariant(GOVERNANCE_DEPENDENCY_CERTIFIED_NPM_VERSIONS.includes(treeNpm), `reference tree npm runtime is not certified(${treeNpm})`)
      invariant(manifest.packageManager === `npm@${treeNpm}` && manifest.engines?.node === `>=${AUTHORITY_MINIMUM_NODE_VERSION}`, 'authority runtime declaration drifted')
      invariant(lock.packages?.['']?.engines?.node === `>=${AUTHORITY_MINIMUM_NODE_VERSION}`, 'package-lock authority runtime declaration drifted')
      invariant(lock.packages?.['']?.devDependencies?.npm === treeNpm, 'package-lock root npm runtime declaration drifted')
      invariant(resolveExactNpmArtifact(authorityRoot).version === treeNpm, `authority npm runtime must remain exactly ${treeNpm}`)
    },
    afterStage({ index }) {
      assertGitVisibleWorktreeUnchanged(root, callerWorktree, { label: `authority dependency stage ${index + 1}` })
      if (programSnapshot) assertAuthoritySnapshot(programRoot, programSnapshot)
    },
  })
  for (const line of toolAdvisoryNotice(dependencies.vulnerabilityAudit)) console.error(line)
  return dependencies
}

export async function runAuthorityGovernanceSetup(options = {}) {
  const {
    root: requestedRoot = ROOT,
    platform = process.platform,
    baseEnvironment = process.env,
    runner = spawnSync,
  } = options
  const root = realpathSync(resolve(requestedRoot))
  const manifest = JSON.parse(regularBytes(root, 'package.json').toString('utf8'))
  invariant(manifest.scripts?.['setup:governance'] === AUTHORITY_SETUP_COMMAND, 'package.json authority setup command drifted')
  const snapshot = authoritySnapshot(root)
  const callerWorktree = captureGitVisibleWorktree(root)
  const dependencies = await runAuthorityDependencySetup({ ...options, root, platform, baseEnvironment, runner })
  assertAuthoritySnapshot(root, snapshot)
  assertGitVisibleWorktreeUnchanged(root, callerWorktree, { label: 'authority dependency setup' })
  const environment = sanitizeGovernanceBootstrapEnvironment(baseEnvironment)
  runStep(process.execPath, ['scripts/gates/static/ensure-playwright-browsers.mjs', ...(platform === 'linux' ? ['--with-deps'] : [])], { root, env: environment, runner })
  assertGitVisibleWorktreeUnchanged(root, callerWorktree, { label: 'exact Playwright setup' })
  runStep(process.execPath, ['scripts/gates/static/governance-build-graph.mjs', '--check'], { root, env: environment, runner })
  assertGitVisibleWorktreeUnchanged(root, callerWorktree, { label: 'authority governance check' })
  // Ordinary setup:all = bootstrap + deterministic drift check only. The complete
  // All-Harness certification run is an explicit full-certification / CI gate, not a standard
  // workspace-setup prerequisite; opt in explicitly when a full local certification pass
  // is wanted.
  const withAllHarnesses = options.withAllHarnesses === true
    || String(baseEnvironment?.DS_SETUP_ALL_HARNESS || '') === '1'
    || process.argv.includes('--with-all-harnesses')
  if (withAllHarnesses) {
    await runAuthorityAllHarnessStep({ root, environment, runner })
    assertAuthoritySnapshot(root, snapshot)
    assertGitVisibleWorktreeUnchanged(root, callerWorktree, { label: 'All-Harness setup' })
  }
  return {
    root,
    toolchain: dependencies.toolchain,
    steps: [
      ...dependencies.steps,
      'exact-playwright-runtime',
      'authority-governance-check',
      ...(withAllHarnesses ? ['all-registered-harnesses'] : []),
    ],
  }
}

// 2026-09-23:`--dependencies-only` 多兩個只在視覺回歸重拍用的旗標 —— `--root=<dir>` 讓 HEAD 的治理程式對另一棵
// 簽出的參考樹安裝(它自己的歷史版 bootstrap 不可能知道之後才登記的弱點),`--vulnerability-policy=` 選一個只報告政策
// 讓弱點稽核只報告不擋(完整性照舊擋;政策清單與各自的理由住 lib/governance-dependency-bootstrap.mjs,2026-09-29 加
// governance-anchor 用的 report-protected-base-verifier;2026-12-04 起由 ci.yml verify-authority-candidate 使用,BL-230)。兩個旗標只接在 --dependencies-only 後面,各只能出現一次;其他形狀一律拒絕。
export const AUTHORITY_SETUP_USAGE = `usage: setup-authority-governance.mjs [--dependencies-only [--root=<dir>] [--vulnerability-policy=<${GOVERNANCE_VULNERABILITY_POLICIES.join('|')}>]|--verify-runtime]`

export function parseAuthoritySetupArguments(args) {
  invariant(Array.isArray(args) && args.every((value) => typeof value === 'string'), AUTHORITY_SETUP_USAGE)
  if (args.length === 0) return Object.freeze({ mode: 'governance-setup' })
  if (args[0] === '--verify-runtime') {
    invariant(args.length === 1, AUTHORITY_SETUP_USAGE)
    return Object.freeze({ mode: 'verify-runtime' })
  }
  invariant(args[0] === '--dependencies-only', AUTHORITY_SETUP_USAGE)
  const parsed = { mode: 'dependencies-only' }
  for (const argument of args.slice(1)) {
    const root = /^--root=(.+)$/.exec(argument)
    const policy = /^--vulnerability-policy=(.+)$/.exec(argument)
    if (root && parsed.root === undefined) {
      parsed.root = root[1]
    } else if (policy && parsed.vulnerabilityPolicy === undefined) {
      invariant(GOVERNANCE_VULNERABILITY_POLICIES.includes(policy[1]), `unsupported vulnerability policy:${policy[1]}`)
      parsed.vulnerabilityPolicy = policy[1]
    } else {
      invariant(false, AUTHORITY_SETUP_USAGE)
    }
  }
  return Object.freeze(parsed)
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  try {
    const parsed = parseAuthoritySetupArguments(process.argv.slice(2))
    const result = parsed.mode === 'dependencies-only'
      ? await runAuthorityDependencySetup({
        ...(parsed.root === undefined ? {} : { root: resolve(parsed.root) }),
        ...(parsed.vulnerabilityPolicy === undefined ? {} : { vulnerabilityPolicy: parsed.vulnerabilityPolicy }),
      })
      : parsed.mode === 'verify-runtime'
        ? verifyAuthorityRuntime()
        : await runAuthorityGovernanceSetup()
    const auditStatus = result.vulnerabilityAudit?.status ?? 'no audit receipt'
    const reportPolicy = (parsed.vulnerabilityPolicy && parsed.vulnerabilityPolicy !== 'enforce') || /^passed-with-/.test(auditStatus)
    const label = parsed.mode === 'dependencies-only'
      ? `dependency setup${reportPolicy ? `(vulnerability policy:${parsed.vulnerabilityPolicy ?? 'default'};${auditStatus})` : ''}`
      : parsed.mode === 'verify-runtime'
        ? 'runtime'
        : 'governance setup'
    console.log(`✅ DS-author ${label} verified:${result.root}`)
  } catch (error) {
    console.error(`❌ DS-author governance setup failed:${error.message}`)
    process.exit(1)
  }
}
