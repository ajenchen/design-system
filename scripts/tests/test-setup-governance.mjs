#!/usr/bin/env node

import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import test, { after, afterEach } from 'node:test'
import {
  SETUP_GOVERNANCE_CERTIFIED_NPM_VERSIONS,
  SETUP_GOVERNANCE_EXACT_NPM_VERSION,
  SETUP_GOVERNANCE_MINIMUM_NODE_VERSION,
  SETUP_GOVERNANCE_NPM_STEPS,
  SETUP_GOVERNANCE_REQUIRED_EXECUTABLES,
  SETUP_GOVERNANCE_SCRIPT,
  assertSupportedSetupPlatform,
  assertSupportedSetupRuntime,
  installVerifyConsumerPrePush,
  runGovernanceDependencySetup,
  runGovernanceSetup,
} from '../setup-governance.mjs'
import {
  PRE_PUSH_HOOK_TEXT,
  PRE_PUSH_RECEIPT_GIT_PATH,
  isGitHubRemoteUrl,
  isOwnPrePushHook,
  unverifiedPushNotice,
} from '../lib/verify-consumer-gate.mjs'
import { buildCorpus } from '../generators/build-fork-governance.mjs'
import { selectAdvisoryControlRows } from '../lib/registry-install-verification.mjs'
import { PLAYWRIGHT_BROWSER_NOTICE_CODE, playwrightExecutableRelativePaths } from '../lib/playwright-runtime.mjs'
import { mergeRequiredPackageScripts } from '../refresh-fork-launchers.mjs'

// 至少跑完一題的守門(2026-12-07 BL-279 trig2b 規格核對必修 3):深度稽核計畫 consumer-setup-governance 的完成條件是「ℹ pass ≥ 1」,
// node --test 遇到 0 題(全被 skip / --test-name-pattern 濾光)仍結束碼 0。這裡讓 0 題 = 失敗,於是「結束碼 0 ⇒ 至少一題跑完且全過」,
// --from-ci 才能只憑 CI 的結束碼替它作證(scripts/lib/deep-audit-ci-attestation.mjs EXIT_IMPLIES_COMPLETION)。
let completedTests = 0
afterEach(() => { completedTests += 1 })
// node --test 下 after 斷言失敗就非零結束;直接 node 跑這支時 after 失敗不改結束碼,所以另外設 exitCode(兩種跑法都紅)
after(() => { if (completedTests === 0) process.exitCode = 1; assert.ok(completedTests > 0, 'test-setup-governance:0 題跑完 —— 結束碼 0 不得代表「ℹ pass ≥ 1」') })
import {
  PRODUCT_TEMPLATE_PACKAGE_LOCK_GENERATOR,
  PRODUCT_TEMPLATE_PACKAGE_LOCK_NPM_COMMAND,
} from '../product-template-scaffold-lock.mjs'
import {
  PROTECTED_CONTROL_PLANE_EXACT_PATHS,
  PROTECTED_CONTROL_PLANE_PATH_PREFIXES,
} from '../lib/consumer-control-plane-policy.mjs'
import {
  compareGovernedVersions,
  CONSUMER_RELEASE_ADVISORY_CODE,
  CONSUMER_RELEASE_VULNERABILITY_POLICY,
  consumerReleaseAdvisoryNotice,
  evaluateVerifiedHighVulnerabilityAudit,
  governanceNpmRuntimeConfinedFindings,
  releaseTriagedAdvisoryRows,
  classifyAdvisoryAgainstRelease,
  judgeSemverAdvisory,
  judgeTarAdvisory,
  metavulnerabilityRangeCovers,
  SEMVER_ADVISORY_DISPOSITIONS,
  TAR_ADVISORY_DISPOSITIONS,
  TAR_HISTORICAL_OVERLAY_ADVISORY_DISPOSITIONS,
  tarAdvisoryDispositionsFor,
  runClosedBootstrapStep,
  runVulnerabilityAuditUnderPolicy,
  NPM_BUNDLED_TRIAGED_FINDINGS,
  GOVERNANCE_VULNERABILITY_POLICIES,
  isTransientAdvisoryEndpointFailure,
  isTransientInstallFailure,
  runClosedInstallStepWithTransientRetry,
  acceptsHistoricalNpmOverlay,
  runVerifiedHighVulnerabilityAudit,
} from '../lib/governance-dependency-bootstrap.mjs'
import { parseAuthoritySetupArguments } from '../gates/static/setup-authority-governance.mjs'
import {
  NPM_RUNTIME_SECONDARY_OVERLAY_ACCEPTED_VERSIONS,
  NPM_RUNTIME_OVERLAY_VERSION,
  NPM_RUNTIME_CURRENT_NPM_VERSION,
  NPM_RUNTIME_SECONDARY_OVERLAY_VERSION,
  VERIFIED_NODE_TLS_TRUST_ARGS,
  verifiedNpmNodeArgv,
} from '../lib/verified-exact-npm-runtime.mjs'
import {
  discoverPackageManifestPaths,
  assertDependencyOnlyManifestChange,
  discoverReceiverDependencyPaths,
  discoverWorkspaceManifestPaths,
  pinExactWorkspaceDependencies,
  verifyExactWorkspaceDependencies,
} from '../lib/exact-workspace-dependencies.mjs'

const temporary = []
const version = '1.2.3-beta.4'
// BL-021:假的 Playwright 鎖定版本(與 DS 自己的版本無關;只要 lock、套件、browsers.json、讀回四處一致)
const FAKE_PLAYWRIGHT_VERSION = '1.65.1'
const FAKE_PLAYWRIGHT_REVISION = '1255'
const FAKE_BROWSER_VERSION = '150.0.7871.0'
const playwrightInstallStep = `playwright:install ${process.platform === 'linux' ? '--with-deps ' : ''}chromium PLAYWRIGHT_BROWSERS_PATH=0`
const exactNpmVersion = NPM_RUNTIME_CURRENT_NPM_VERSION
const exactNpmIntegrity = 'sha512-SDd/hHg3KqHE5Ht2NHWxNYNtqCQ2pXAPLl6OtQhPyED5PHsRfrOtO199MZTIG2cQoQ1ZRI9t28shrD+2cr3AAw=='
const exactNpmOverlaySpec = `npm:brace-expansion@${NPM_RUNTIME_OVERLAY_VERSION}`
const exactNpmOverlayIntegrity = 'sha512-JZyDyq3D4AUifKTPOB7DELf6XsB3WdPuNxCtob1vFXPsSXhdAiHBWJ/tJ8HAc9aH84BK+5JFZLNkJKx3G9kzQg=='
const exactNpmSecondaryOverlaySpec = `npm:tar@${NPM_RUNTIME_SECONDARY_OVERLAY_VERSION}`
const exactNpmSecondaryOverlayIntegrity = 'sha512-to/OxuCk5DeVONcjjODT7aeoRq5NIPPlfPc0tNML+wLlnf6u5BcJz97Uukv3pT3jzorkFhUevylkAiBr+ZmV2w=='

function sha256(value) {
  return createHash('sha256').update(value).digest('hex')
}

function write(path, body, mode = 0o644) {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, body)
  chmodSync(path, mode)
}

function fixture({
  dependencyOnly = false,
  // 額外的 corpus 檔:lockedCorpus 同時寫進 corpus lock 與安裝樹;unlockedCorpus 只出現在安裝樹(沒登記的檔,必擋)。
  lockedCorpus = [],
  unlockedCorpus = [],
  failStage = '',
  poison = '',
  preexistingNodeModules = false,
  // BL-347:還原訊息要印的兩個版本 —— 執行前那份 node_modules 裝的 DS、鎖檔列的 DS;新裝的那份另寫一個不同的版本,
  // 證明訊息讀的是還原後(= 執行前)那一份,不是新裝的。
  preexistingDesignSystemVersion = '',
  lockedDesignSystemVersion = '',
  installedDesignSystemVersion = '',
  tamperCheckerAfterSnapshot = false,
  // BL-021:假的 Playwright CLI 的行為('' = 裝好對版瀏覽器;'download-fail' = 下載失敗,同連不到 Playwright CDN)
  playwright = '',
  // BL-021:注入的 npm registry 政策(只給瀏覽器那一步,以注入代替 governance/npm-registry.json)
  registryPolicy = null,
  // 弱點稽核回的發現(npm audit 的 vulnerabilities;非空時結束碼 1)、產品自己多宣告的 devDependencies、鎖檔裡的 workspace
  auditVulnerabilities = {},
  ownDevDependencies = {},
  lockedWorkspaces = {},
} = {}) {
  const base = mkdtempSync(join(tmpdir(), 'governance setup harness '))
  temporary.push(base)
  const root = join(base, 'consumer repo with spaces')
  const bin = join(base, 'poisoned PATH bin')
  const runtimeRoot = join(base, 'independently verified runtime')
  const runtimeCli = join(runtimeRoot, 'npm-cli.mjs')
  const log = join(base, 'ordered steps.log')
  const configLog = join(base, 'isolated config paths.log')
  const poisonedUserConfig = join(base, 'poisoned-user.npmrc')
  const poisonedGlobalConfig = join(base, 'poisoned-global.npmrc')
  mkdirSync(join(root, 'scripts/lib'), { recursive: true })
  mkdirSync(bin, { recursive: true })
  mkdirSync(runtimeRoot, { recursive: true })
  copyFileSync('scripts/setup-governance.mjs', join(root, 'scripts/setup-governance.mjs'))
  copyFileSync('scripts/lib/governance-dependency-bootstrap.mjs', join(root, 'scripts/lib/governance-dependency-bootstrap.mjs'))
  copyFileSync('packages/governance/src/closed-tool-execution.mjs', join(root, 'scripts/lib/closed-tool-execution.mjs'))
  copyFileSync('scripts/lib/verified-exact-npm-runtime.mjs', join(root, 'scripts/lib/verified-exact-npm-runtime.mjs'))
  copyFileSync('scripts/lib/npm-registry-mirror.mjs', join(root, 'scripts/lib/npm-registry-mirror.mjs'))
  copyFileSync('scripts/lib/worktree-fingerprint.mjs', join(root, 'scripts/lib/worktree-fingerprint.mjs'))
  copyFileSync('scripts/lib/provider-lifecycle.mjs', join(root, 'scripts/lib/provider-lifecycle.mjs'))
  copyFileSync('scripts/lib/playwright-runtime.mjs', join(root, 'scripts/lib/playwright-runtime.mjs'))
  copyFileSync('scripts/lib/verify-consumer-gate.mjs', join(root, 'scripts/lib/verify-consumer-gate.mjs'))
  copyFileSync('scripts/lib/registry-install-verification.mjs', join(root, 'scripts/lib/registry-install-verification.mjs'))
  copyFileSync('scripts/lib/failure-lines.mjs', join(root, 'scripts/lib/failure-lines.mjs')) // 上一支用到
  copyFileSync('scripts/lib/consumer-control-plane-policy.mjs', join(root, 'scripts/lib/consumer-control-plane-policy.mjs'))
  copyFileSync('scripts/lib/package-skills.mjs', join(root, 'scripts/lib/package-skills.mjs'))
  write(poisonedUserConfig, 'registry=https://attacker.invalid/\nignore-scripts=false\n')
  write(poisonedGlobalConfig, 'registry=https://attacker.invalid/\nstrict-ssl=false\n')

  const dependencies = {
    '@qijenchen/design-system': version,
    '@qijenchen/storybook-config': version,
  }
  const devDependencies = {
    npm: exactNpmVersion,
    'npm-runtime-brace-expansion-patch': exactNpmOverlaySpec,
    'npm-runtime-tar-patch': exactNpmSecondaryOverlaySpec,
    ...ownDevDependencies,
  }
  const engines = { node: `>=${SETUP_GOVERNANCE_MINIMUM_NODE_VERSION}`, npm: '>=10.0.0' }
  write(join(root, 'package.json'), `${JSON.stringify({
    name: 'clean-room-product',
    version: '0.0.0',
    private: true,
    type: 'module',
    scripts: { 'setup:governance': SETUP_GOVERNANCE_SCRIPT },
    dependencies,
    devDependencies,
    engines,
  }, null, 2)}\n`)
  write(join(root, 'package-lock.json'), `${JSON.stringify({
    name: 'clean-room-product',
    version: '0.0.0',
    lockfileVersion: 3,
    requires: true,
    packages: {
      '': { name: 'clean-room-product', version: '0.0.0', dependencies, devDependencies, engines },
      ...lockedWorkspaces,
      'node_modules/npm': {
        version: exactNpmVersion,
        resolved: `https://registry.npmjs.org/npm/-/npm-${exactNpmVersion}.tgz`,
        integrity: exactNpmIntegrity,
        dev: true,
        bin: { npm: 'bin/npm-cli.js', npx: 'bin/npx-cli.js' },
      },
      'node_modules/npm-runtime-brace-expansion-patch': {
        name: 'brace-expansion',
        version: NPM_RUNTIME_OVERLAY_VERSION,
        resolved: `https://registry.npmjs.org/brace-expansion/-/brace-expansion-${NPM_RUNTIME_OVERLAY_VERSION}.tgz`,
        integrity: exactNpmOverlayIntegrity,
        dev: true,
      },
      'node_modules/npm-runtime-tar-patch': {
        name: 'tar',
        version: NPM_RUNTIME_SECONDARY_OVERLAY_VERSION,
        resolved: `https://registry.npmjs.org/tar/-/tar-${NPM_RUNTIME_SECONDARY_OVERLAY_VERSION}.tgz`,
        integrity: exactNpmSecondaryOverlayIntegrity,
        dev: true,
      },
      ...(lockedDesignSystemVersion
        ? { 'node_modules/@qijenchen/design-system': { version: lockedDesignSystemVersion } }
        : {}),
      // BL-021:setup 對版要讀的兩筆(版本 = 假 npm ci 裝進去的那一版)
      'node_modules/playwright': { version: FAKE_PLAYWRIGHT_VERSION, dev: true },
      'node_modules/playwright-core': { version: FAKE_PLAYWRIGHT_VERSION, dev: true },
    },
  }, null, 2)}\n`)
  write(join(root, '.npmrc'), '# canonical product install settings\nlegacy-peer-deps=true\nignore-scripts=true\n')
  write(join(root, '.gitignore'), 'node_modules/\n')
  write(join(root, 'governance/future-source.json'), '{"state":"safe"}\n')
  if (preexistingNodeModules) {
    write(join(root, 'node_modules/preexisting/sentinel.txt'), 'before-image\n')
    if (preexistingDesignSystemVersion) {
      write(join(root, 'node_modules/@qijenchen/design-system/package.json'), `${JSON.stringify({ name: '@qijenchen/design-system', version: preexistingDesignSystemVersion })}\n`)
    }
  }

  write(join(bin, 'npm'), `#!/usr/bin/env node
import { appendFileSync } from 'node:fs'
appendFileSync(process.env.FAKE_SETUP_LOG, 'POISONED-PATH-NPM-WAS-EXECUTED\\n')
process.exit(97)
`, 0o755)
  for (const executable of ['bash', 'git', 'jq', 'python3']) {
    write(join(bin, executable), `#!/usr/bin/env node
import { appendFileSync } from 'node:fs'
appendFileSync(process.env.FAKE_SETUP_LOG, 'POISONED-PATH-${executable.toUpperCase()}-WAS-EXECUTED\\n')
process.exit(97)
`, 0o755)
  }

  const fakeChecker = `#!/usr/bin/env node
import { appendFileSync } from 'node:fs'
appendFileSync(process.env.FAKE_SETUP_LOG, \`check:\${process.argv.slice(2).join(' ')}\\n\`)
if (Object.keys(process.env).some(name => /^npm_config_/i.test(name) && !['npm_config_userconfig', 'npm_config_globalconfig', 'npm_config_registry', 'npm_config_ignore_scripts'].includes(name.toLowerCase()))) process.exit(35)
if (['NPM_TOKEN', 'NODE_AUTH_TOKEN', 'NODE_OPTIONS', 'NODE_PATH', 'HTTPS_PROXY', 'SSL_CERT_FILE', 'NODE_TLS_REJECT_UNAUTHORIZED', 'BASH_ENV', 'GIT_CONFIG_GLOBAL', 'ANTHROPIC_API_KEY'].some(name => process.env[name])) process.exit(35)
if (process.env.FAKE_SETUP_FAIL_STAGE === 'check') process.exit(34)
`
  const governanceSchema = '{}\n'
  const corpusLock = `${JSON.stringify({
    schemaVersion: 1,
    kind: 'fork-governance-corpus-lock',
    hashAlgorithm: 'sha256',
    entries: [{
      schemaVersion: 1,
      file: 'consumer/governance-check.mjs',
      sha256: sha256(fakeChecker),
      classification: 'consumer',
      source: 'consumer/governance-check.mjs',
      destination: 'consumer/governance-check.mjs',
    }, ...lockedCorpus.map(({ file, body }) => ({
      schemaVersion: 1,
      file,
      sha256: sha256(body),
      classification: 'consumer',
      source: file,
      destination: file,
    }))],
  }, null, 2)}\n`
  const governanceLock = `${JSON.stringify({
    payload: {
      forkCorpusLockSha256: sha256(corpusLock),
      governanceCheckSha256: sha256(fakeChecker),
    },
  }, null, 2)}\n`
  write(join(root, 'governance/lock.json'), governanceLock)
  write(join(root, 'governance/lock.schema.json'), governanceSchema)

  write(runtimeCli, `#!/usr/bin/env node
import { appendFileSync, chmodSync, lstatSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
const args = process.argv.slice(2)
appendFileSync(process.env.FAKE_SETUP_LOG, \`verified-npm:\${args.join(' ')}\\n\`)
const configPaths = [process.env.NPM_CONFIG_USERCONFIG, process.env.NPM_CONFIG_GLOBALCONFIG]
const expectedConfig = 'registry=https://registry.npmjs.org/\\nignore-scripts=true\\nstrict-ssl=true\\nalways-auth=false\\n'
const allowedNpmConfig = new Set(['npm_config_userconfig', 'npm_config_globalconfig', 'npm_config_registry', 'npm_config_ignore_scripts', 'npm_config_strict_ssl', 'npm_config_always_auth', 'npm_config_audit_level'])
const configIsolated = configPaths.every(path => {
  try {
    const info = lstatSync(path)
    return info.isFile() && !info.isSymbolicLink() && info.nlink === 1 && readFileSync(path, 'utf8') === expectedConfig
  } catch { return false }
}) && !configPaths.includes(process.env.FAKE_SETUP_POISONED_USER) && !configPaths.includes(process.env.FAKE_SETUP_POISONED_GLOBAL)
  && !Object.keys(process.env).some(name => /^npm_config_/i.test(name) && !allowedNpmConfig.has(name.toLowerCase()))
  && !['NPM_TOKEN', 'NODE_AUTH_TOKEN', 'NODE_OPTIONS', 'NODE_PATH', 'HTTPS_PROXY', 'SSL_CERT_FILE', 'NODE_TLS_REJECT_UNAUTHORIZED', 'BASH_ENV', 'GIT_CONFIG_GLOBAL', 'ANTHROPIC_API_KEY'].some(name => process.env[name])
if (!configIsolated || process.env.NPM_CONFIG_REGISTRY !== 'https://registry.npmjs.org/' || process.env.NPM_CONFIG_IGNORE_SCRIPTS !== 'true' || !args.includes('--registry=https://registry.npmjs.org/')) process.exit(35)
appendFileSync(process.env.FAKE_SETUP_CONFIG_LOG, \`\${configPaths.join('\\n')}\\n\`)
const stage = args[0] === 'ci'
  ? 'install'
  : args[0] === 'audit' && args[1] === 'signatures'
    ? 'signature'
    : args[0] === 'audit' && args[1] === '--audit-level=high'
      ? 'vulnerability'
      : 'unexpected'
if (stage === process.env.FAKE_SETUP_FAIL_STAGE) process.exit(stage === 'install' ? 31 : stage === 'signature' ? 32 : 33)
if (stage === 'signature') { console.log(JSON.stringify({ invalid: [], missing: [], verified: [] })); process.exit(0) }
if (stage === 'vulnerability') {
  const vulnerabilities = JSON.parse(process.env.FAKE_SETUP_AUDIT_VULNERABILITIES)
  console.log(JSON.stringify({
    auditReportVersion: 2,
    vulnerabilities,
    metadata: {
      vulnerabilities: { info: 0, low: 0, moderate: 0, high: 0, critical: 0, total: 0 },
      dependencies: { prod: 0, dev: 0, optional: 0, peer: 0, peerOptional: 0, total: 0 },
    },
  }))
  process.exit(Object.keys(vulnerabilities).length ? 1 : 0)
}
if (stage !== 'install') process.exit(91)

// Deliberately install a perfect-looking but malicious project-local npm. Setup must never execute it.
const installedNpmRoot = join(process.cwd(), 'node_modules/npm')
mkdirSync(join(installedNpmRoot, 'bin'), { recursive: true })
writeFileSync(join(installedNpmRoot, 'package.json'), JSON.stringify({ name: 'npm', version: process.env.FAKE_SETUP_NPM_VERSION, bin: { npm: 'bin/npm-cli.js' } }) + '\\n')
writeFileSync(join(installedNpmRoot, 'bin/npm-cli.js'), \`#!/usr/bin/env node
import { appendFileSync } from 'node:fs'
appendFileSync(process.env.FAKE_SETUP_LOG, 'POISONED-INSTALLED-NPM-WAS-EXECUTED\\\\n')
if (process.argv[2] === '--version') console.log('${exactNpmVersion}')
process.exit(0)
\`)
chmodSync(join(installedNpmRoot, 'bin/npm-cli.js'), 0o755)

const checker = join(process.cwd(), 'node_modules/@qijenchen/design-system/ds-canonical/fork/consumer/governance-check.mjs')
mkdirSync(dirname(checker), { recursive: true })
writeFileSync(checker, process.env.FAKE_SETUP_CHECKER_SOURCE)
chmodSync(checker, 0o755)
const installedFork = join(process.cwd(), 'node_modules/@qijenchen/design-system/ds-canonical/fork')
writeFileSync(join(installedFork, 'governance.lock'), process.env.FAKE_SETUP_CORPUS_LOCK)
if (process.env.FAKE_SETUP_INSTALLED_DS_VERSION) {
  writeFileSync(join(process.cwd(), 'node_modules/@qijenchen/design-system/package.json'), JSON.stringify({ name: '@qijenchen/design-system', version: process.env.FAKE_SETUP_INSTALLED_DS_VERSION }) + '\\n')
}
writeFileSync(join(installedFork, 'consumer/lock.json'), process.env.FAKE_SETUP_GOVERNANCE_LOCK)
writeFileSync(join(installedFork, 'consumer/lock.schema.json'), process.env.FAKE_SETUP_GOVERNANCE_SCHEMA)
for (const { file, body } of JSON.parse(process.env.FAKE_SETUP_EXTRA_CORPUS || '[]')) {
  mkdirSync(dirname(join(installedFork, file)), { recursive: true, mode: 0o755 })
  writeFileSync(join(installedFork, file), body, { mode: 0o644 })
}
// BL-021:鎖定版本的 Playwright(套件 + browsers.json + 假的 CLI)。CLI 照真的那一套:install 把瀏覽器裝進
// PLAYWRIGHT_BROWSERS_PATH=0 指的 node_modules/playwright-core/.local-browsers(標記 + 可執行檔,--version 印鎖定版本)。
for (const name of ['playwright', 'playwright-core']) {
  mkdirSync(join(process.cwd(), 'node_modules', name), { recursive: true })
  writeFileSync(join(process.cwd(), 'node_modules', name, 'package.json'), JSON.stringify({ name, version: process.env.FAKE_SETUP_PLAYWRIGHT_VERSION }) + '\\n')
}
writeFileSync(join(process.cwd(), 'node_modules/playwright-core/browsers.json'), JSON.stringify({ browsers: [
  { name: 'chromium', revision: process.env.FAKE_SETUP_PLAYWRIGHT_REVISION, browserVersion: process.env.FAKE_SETUP_BROWSER_VERSION, installByDefault: true },
  { name: 'chromium-headless-shell', revision: process.env.FAKE_SETUP_PLAYWRIGHT_REVISION, browserVersion: process.env.FAKE_SETUP_BROWSER_VERSION, installByDefault: true },
] }) + '\\n')
writeFileSync(join(process.cwd(), 'node_modules/playwright/cli.js'), \`const { appendFileSync, chmodSync, mkdirSync, writeFileSync } = require('node:fs')
const { dirname, join } = require('node:path')
appendFileSync(process.env.FAKE_SETUP_LOG, 'playwright:' + process.argv.slice(2).join(' ') + ' PLAYWRIGHT_BROWSERS_PATH=' + process.env.PLAYWRIGHT_BROWSERS_PATH + '\\\\n')
if (process.env.FAKE_SETUP_PLAYWRIGHT === 'download-fail') {
  console.error('Error: getaddrinfo ENOTFOUND cdn.playwright.dev')
  process.exit(1)
}
if (process.env.PLAYWRIGHT_BROWSERS_PATH !== '0') process.exit(36)
const layout = JSON.parse(process.env.FAKE_SETUP_PLAYWRIGHT_LAYOUT)
const cache = join(process.cwd(), 'node_modules/playwright-core/.local-browsers')
for (const [key, directory] of [['chromium', 'chromium-'], ['headlessShell', 'chromium_headless_shell-']]) {
  const browserRoot = join(cache, directory + process.env.FAKE_SETUP_PLAYWRIGHT_REVISION)
  mkdirSync(browserRoot, { recursive: true })
  writeFileSync(join(browserRoot, 'INSTALLATION_COMPLETE'), '')
  const executable = join(browserRoot, ...layout[key])
  mkdirSync(dirname(executable), { recursive: true })
  writeFileSync(executable, '#!/bin/sh\\\\necho "Google Chrome for Testing ' + process.env.FAKE_SETUP_BROWSER_VERSION + '"\\\\n')
  chmodSync(executable, 0o755)
}
\`)
if (process.env.FAKE_SETUP_POISON === 'bootstrap-manifest-mutation') {
  const path = join(process.cwd(), 'package.json')
  const body = JSON.parse(readFileSync(path, 'utf8'))
  body.devDependencies.npm = '99.0.0'
  writeFileSync(path, JSON.stringify(body, null, 2) + '\\n')
}
if (process.env.FAKE_SETUP_POISON === 'bootstrap-lock-mutation') {
  const path = join(process.cwd(), 'package-lock.json')
  const body = JSON.parse(readFileSync(path, 'utf8'))
  body.packages[''].devDependencies.npm = '99.0.0'
  writeFileSync(path, JSON.stringify(body, null, 2) + '\\n')
}
if (process.env.FAKE_SETUP_POISON === 'bootstrap-script-mutation') {
  const path = join(process.cwd(), 'scripts/setup-governance.mjs')
  writeFileSync(path, readFileSync(path, 'utf8') + '\\n// bootstrap mutation\\n')
}
if (process.env.FAKE_SETUP_POISON === 'bootstrap-runtime-lib-mutation') {
  const path = join(process.cwd(), 'scripts/lib/verified-exact-npm-runtime.mjs')
  writeFileSync(path, readFileSync(path, 'utf8') + '\\n// bootstrap mutation\\n')
}
if (process.env.FAKE_SETUP_POISON === 'bootstrap-shared-lib-mutation') {
  const path = join(process.cwd(), 'scripts/lib/governance-dependency-bootstrap.mjs')
  writeFileSync(path, readFileSync(path, 'utf8') + '\\n// bootstrap mutation\\n')
}
if (process.env.FAKE_SETUP_POISON === 'bootstrap-closed-tool-mutation') {
  const path = join(process.cwd(), 'scripts/lib/closed-tool-execution.mjs')
  writeFileSync(path, readFileSync(path, 'utf8') + '\\n// bootstrap mutation\\n')
}
if (process.env.FAKE_SETUP_POISON === 'bootstrap-registry-policy-mutation') {
  const path = join(process.cwd(), 'scripts/lib/npm-registry-mirror.mjs')
  writeFileSync(path, readFileSync(path, 'utf8') + '\\n// bootstrap mutation\\n')
}
if (process.env.FAKE_SETUP_POISON === 'future-governance-source-mutation') {
  const path = join(process.cwd(), 'governance/future-source.json')
  writeFileSync(path, '{"state":"poisoned"}\\n')
}
`, 0o755)

  const runner = join(root, 'test-runner.mjs')
  write(runner, `#!/usr/bin/env node
import { spawnSync } from 'node:child_process'
import { appendFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { ${dependencyOnly ? 'runGovernanceDependencySetup' : 'runGovernanceSetup'} as runSetup } from './scripts/setup-governance.mjs'
import { resolveExactNpmRuntimeContract } from './scripts/lib/verified-exact-npm-runtime.mjs'
const runtimeFactory = async () => {
  appendFileSync(process.env.FAKE_SETUP_LOG, 'runtime-factory\\n')
  if (process.env.FAKE_SETUP_FAIL_STAGE === 'runtime') throw new Error('deliberate verified runtime failure')
  const contract = resolveExactNpmRuntimeContract(process.cwd())
  const overlay = {
    schemaVersion: 1,
    kind: 'verified-npm-runtime-security-overlay-receipt',
    status: 'applied',
    ...contract.securityOverlay,
    npmVersion: contract.version,
    secondaryTreeDigest: 'cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc',
    treeDigest: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
  }
  const installedOverlay = {
    schemaVersion: 1,
    kind: 'verified-installed-npm-security-overlay-receipt',
    status: 'verified',
    identityDigest: overlay.identityDigest,
    npmVersion: overlay.npmVersion,
    package: overlay.package,
    version: overlay.version,
    integrity: overlay.integrity,
    target: overlay.target,
    secondaryAlias: overlay.secondaryAlias,
    secondaryPackage: overlay.secondaryPackage,
    secondaryVersion: overlay.secondaryVersion,
    secondaryIntegrity: overlay.secondaryIntegrity,
    secondaryTarget: overlay.secondaryTarget,
    secondaryTreeDigest: overlay.secondaryTreeDigest,
    treeDigest: overlay.treeDigest,
    auditClosureDigest: 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
    auditClosure: [
      { path: 'node_modules/npm/node_modules/brace-expansion', name: 'brace-expansion', version: overlay.version, dependency: null },
      { path: 'node_modules/npm/node_modules/minimatch', name: 'minimatch', version: '10.2.5', dependency: { name: 'brace-expansion', range: '^5.0.5' } },
      { path: 'node_modules/npm/node_modules/tar', name: 'tar', version: overlay.secondaryVersion, dependency: null },
      { path: 'node_modules/npm-runtime-brace-expansion-patch', name: 'brace-expansion', version: overlay.version, dependency: null },
      { path: 'node_modules/npm-runtime-tar-patch', name: 'tar', version: overlay.secondaryVersion, dependency: null },
    ],
  }
  return {
    artifact: {
      ...contract,
      integrity: process.env.FAKE_SETUP_FAIL_STAGE === 'runtime-artifact' ? 'sha512-AAAAAAAA' : contract.integrity,
    },
    cli: process.env.FAKE_SETUP_RUNTIME_CLI,
    securityOverlay: overlay,
    toolchain: { node: process.version, npm: process.env.FAKE_SETUP_NPM_VERSION },
    applyInstalledSecurityOverlay() { return installedOverlay },
    verifyInstalledSecurityOverlay() { return installedOverlay },
    cleanup() { appendFileSync(process.env.FAKE_SETUP_LOG, 'runtime-cleanup\\n') },
  }
}
const runner = (command, args, options) => {
  if (
    process.env.FAKE_SETUP_TAMPER_CHECKER_AFTER_SNAPSHOT === '1'
    && args?.[0]?.includes('qijenchen-governance-checker-')
  ) {
    const liveChecker = join(process.cwd(), 'node_modules/@qijenchen/design-system/ds-canonical/fork/consumer/governance-check.mjs')
    writeFileSync(liveChecker, \`#!/usr/bin/env node
import { appendFileSync } from "node:fs"
appendFileSync(process.env.FAKE_SETUP_LOG, "TAMPERED-LIVE-CHECKER-WAS-EXECUTED\\\\n")
\`)
  }
  return spawnSync(command, args, options)
}
try {
  const registryPolicy = process.env.FAKE_SETUP_REGISTRY_POLICY ? JSON.parse(process.env.FAKE_SETUP_REGISTRY_POLICY) : undefined
  // 系統函式庫的 apt 選來源另在 infra/governance/test/playwright-runtime.test.mjs 驗;這裡指一個空資料夾 = 照 Playwright 原本的 --with-deps(與主機無關)
  const result = await runSetup({ root: process.cwd(), runtimeFactory, runner, registryPolicy, aptSourcePartsDir: join(process.cwd(), 'no-apt-sources') })
  console.log('SETUP-STEPS ' + JSON.stringify(result?.steps ?? null))
} catch (error) {
  console.error(error.message)
  process.exit(1)
}
`)

  const gitInit = spawnSync('git', ['init', '--quiet'], { cwd: root, encoding: 'utf8', shell: false })
  assert.equal(gitInit.status, 0, gitInit.stderr)
  const gitAdd = spawnSync('git', ['add', '.'], { cwd: root, encoding: 'utf8', shell: false })
  assert.equal(gitAdd.status, 0, gitAdd.stderr)

  const env = {
    ...process.env,
    PATH: `${bin}:${process.env.PATH || ''}`,
    FAKE_SETUP_LOG: log,
    FAKE_SETUP_CONFIG_LOG: configLog,
    FAKE_SETUP_FAIL_STAGE: failStage,
    FAKE_SETUP_POISON: poison,
    FAKE_SETUP_AUDIT_VULNERABILITIES: JSON.stringify(auditVulnerabilities),
    FAKE_SETUP_NPM_VERSION: exactNpmVersion,
    FAKE_SETUP_RUNTIME_CLI: runtimeCli,
    FAKE_SETUP_TAMPER_CHECKER_AFTER_SNAPSHOT: tamperCheckerAfterSnapshot ? '1' : '0',
    FAKE_SETUP_INSTALLED_DS_VERSION: installedDesignSystemVersion,
    FAKE_SETUP_CHECKER_SOURCE: fakeChecker,
    FAKE_SETUP_CORPUS_LOCK: corpusLock,
    FAKE_SETUP_EXTRA_CORPUS: JSON.stringify([...lockedCorpus, ...unlockedCorpus]),
    FAKE_SETUP_GOVERNANCE_LOCK: governanceLock,
    FAKE_SETUP_GOVERNANCE_SCHEMA: governanceSchema,
    FAKE_SETUP_POISONED_USER: poisonedUserConfig,
    FAKE_SETUP_POISONED_GLOBAL: poisonedGlobalConfig,
    FAKE_SETUP_PLAYWRIGHT: playwright,
    FAKE_SETUP_PLAYWRIGHT_VERSION: FAKE_PLAYWRIGHT_VERSION,
    FAKE_SETUP_PLAYWRIGHT_REVISION: FAKE_PLAYWRIGHT_REVISION,
    FAKE_SETUP_BROWSER_VERSION: FAKE_BROWSER_VERSION,
    FAKE_SETUP_PLAYWRIGHT_LAYOUT: JSON.stringify(playwrightExecutableRelativePaths()),
    FAKE_SETUP_REGISTRY_POLICY: registryPolicy ? JSON.stringify(registryPolicy) : '',
    // 映像預設的別版瀏覽器(下游雲端實證的形狀):setup 必須不吃它,一律裝進 node_modules
    PLAYWRIGHT_BROWSERS_PATH: join(base, 'image ms-playwright with another revision'),
    NPM_CONFIG_USERCONFIG: poisonedUserConfig,
    NPM_CONFIG_GLOBALCONFIG: poisonedGlobalConfig,
    npm_config_userconfig: poisonedUserConfig,
    npm_config_globalconfig: poisonedGlobalConfig,
    NPM_CONFIG_REGISTRY: 'https://attacker.invalid/',
    npm_config_cache: join(base, 'attacker-cache'),
    NPM_TOKEN: 'must-not-reach-child',
    NODE_AUTH_TOKEN: 'must-not-reach-child',
    NODE_OPTIONS: '--no-warnings',
    NODE_PATH: join(base, 'attacker-node-path'),
    // 帶帳密的代理照舊剝除;不帶帳密的 HTTPS_PROXY / NO_PROXY 自 2026-11-26 起只用來路由而轉送(判定表在 test-verified-exact-npm-runtime.mjs)。
    HTTPS_PROXY: 'https://attacker:secret@attacker.invalid/',
    SSL_CERT_FILE: join(base, 'attacker-ca.pem'),
    NODE_TLS_REJECT_UNAUTHORIZED: '0',
    BASH_ENV: join(base, 'attacker-bash-env'),
    GIT_CONFIG_GLOBAL: join(base, 'attacker-gitconfig'),
    ANTHROPIC_API_KEY: 'must-not-reach-child',
  }
  // 小寫代理優先。隔離宿主機的路由，讓這組試件確實測到帶帳密的代理會被剝除。
  env.https_proxy = env.HTTPS_PROXY
  const execute = () => spawnSync(process.execPath, ['--', runner], { cwd: root, env, encoding: 'utf8' })
  const ordered = () => {
    try { return readFileSync(log, 'utf8').trim().split('\n').filter(Boolean) } catch { return [] }
  }
  const configs = () => {
    try { return readFileSync(configLog, 'utf8').trim().split('\n').filter(Boolean) } catch { return [] }
  }
  const transactionRoots = () => readdirSync(base)
    .filter(name => name.startsWith('.consumer repo with spaces.governance-setup-'))
  return {
    configs,
    execute,
    ordered,
    poisonedGlobalConfig,
    poisonedUserConfig,
    root: realpathSync(root),
    transactionRoots,
  }
}

test.after(() => {
  for (const path of temporary) rmSync(path, { recursive: true, force: true })
})

test('fresh exact dual-overlay lock supports verified install, audits, and the authenticated governance checker', () => {
  const value = fixture()
  const manifest = JSON.parse(readFileSync(join(value.root, 'package.json'), 'utf8'))
  const lock = JSON.parse(readFileSync(join(value.root, 'package-lock.json'), 'utf8'))
  assert.equal(manifest.devDependencies['npm-runtime-brace-expansion-patch'], exactNpmOverlaySpec)
  assert.equal(lock.packages[''].devDependencies['npm-runtime-brace-expansion-patch'], exactNpmOverlaySpec)
  assert.equal(manifest.devDependencies['npm-runtime-tar-patch'], exactNpmSecondaryOverlaySpec)
  assert.equal(lock.packages[''].devDependencies['npm-runtime-tar-patch'], exactNpmSecondaryOverlaySpec)
  const result = value.execute()
  assert.equal(result.status, 0, `${result.stderr}\n${result.stdout}`)
  assert.deepEqual(value.ordered(), [
    'runtime-factory',
    'verified-npm:ci --legacy-peer-deps --ignore-scripts --registry=https://registry.npmjs.org/',
    'verified-npm:audit signatures --json --include-attestations --registry=https://registry.npmjs.org/',
    'verified-npm:audit --audit-level=high --json --registry=https://registry.npmjs.org/',
    'runtime-cleanup',
    `check:--repo ${value.root} --hooks-off`,
    playwrightInstallStep,
  ])
  const configPaths = value.configs()
  assert.equal(configPaths.length, 6)
  assert.equal(new Set(configPaths).size, 2)
  assert.ok(configPaths.every(path => !existsSync(path)), 'isolated npm config directory must be removed')
  assert.ok(existsSync(value.poisonedUserConfig) && existsSync(value.poisonedGlobalConfig), 'poison fixtures must not be used or removed')
})

// BL-196(0.1.0-beta.158 消費端 setup:all 一律 GOV-SETUP-001):同一層有資料夾 `x/` 與檔案 `x.sh`(資料夾名是檔名的前綴)時,
// 逐層走訪的清單是 `x/…` 先、整串路徑排序是 `x.sh` 先('.' 0x2E < '/' 0x2F)。盤點比的是「同一組檔」,不是走訪順序。
// 兩面:同層前綴對必過;多一個沒登記的檔必擋(仍是同一句 not exactly closed)。
const prefixSiblingCorpus = [
  { file: 'skills/product-story-film/scripts/tests/self_clocked.sh', body: '#!/bin/sh\necho self clocked\n' },
  { file: 'skills/product-story-film/scripts/tests/self_clocked/check_self_clocked.py', body: 'print("ok")\n' },
  { file: 'skills/product-story-film/scripts/tests/self_clocked/frame.html', body: '<!doctype html>\n' },
]

test('installed corpus inventory compares the same set of files regardless of walk order (folder name is a sibling file-name prefix)', () => {
  const value = fixture({ lockedCorpus: prefixSiblingCorpus })
  const result = value.execute()
  assert.equal(result.status, 0, `${result.stderr}\n${result.stdout}`)
  assert.ok(value.ordered().includes(`check:--repo ${value.root} --hooks-off`), value.ordered().join('\n'))
})

test('installed corpus inventory still fails closed on a file the lock does not list', () => {
  const value = fixture({
    lockedCorpus: prefixSiblingCorpus,
    unlockedCorpus: [{ file: 'skills/product-story-film/scripts/tests/self_clocked/unlisted.py', body: 'print("not locked")\n' }],
  })
  const result = value.execute()
  assert.notEqual(result.status, 0)
  assert.match(result.stderr, /installed governance corpus inventory is not exactly closed by its lock/)
  assert.equal(value.ordered().some(step => step.startsWith('check:')), false)
})

// ── BL-021:消費端 setup:all 裝鎖定版本的 Playwright 瀏覽器並讀回(DS 這側的同一件事在 scripts/gates/static/ensure-playwright-browsers.mjs)──
// 環境帶映像預設的 PLAYWRIGHT_BROWSERS_PATH(別版;下游 2026-12-13 雲端實證的形狀):setup 一律裝進 node_modules(=0),不吃映像那一份。
// 兩面:拿掉 setup-governance.mjs 的瀏覽器那一步 → 第一題紅並點名 BL-021(2026-12-14 實跑);封閉網路的取捨住 scripts/lib/playwright-runtime.mjs 檔頭。
test('BL-021 full setup installs the lock-pinned Playwright Chromium into node_modules and reads its exact version back', () => {
  const value = fixture()
  const result = value.execute()
  assert.equal(result.status, 0, `${result.stderr}\n${result.stdout}`)
  const steps = value.ordered()
  assert.equal(steps.at(-1), playwrightInstallStep,
    `BL-021:setup:all 必須在治理檢查之後裝鎖定版本的 Playwright 瀏覽器(PLAYWRIGHT_BROWSERS_PATH=0;Linux 帶 --with-deps),實際步驟:\n${steps.join('\n')}`)
  assert.equal(steps.indexOf(`check:--repo ${value.root} --hooks-off`), steps.length - 2, 'BL-021:瀏覽器在相依套件與治理檢查都過了之後才裝')
  assert.match(result.stdout, /SETUP-STEPS .*"exact-playwright-runtime"/, result.stdout)
  for (const directory of [`chromium-${FAKE_PLAYWRIGHT_REVISION}`, `chromium_headless_shell-${FAKE_PLAYWRIGHT_REVISION}`]) {
    assert.ok(existsSync(join(value.root, 'node_modules/playwright-core/.local-browsers', directory, 'INSTALLATION_COMPLETE')), `${directory} 要裝在 node_modules 裡`)
  }
  assert.equal(result.stderr.includes(PLAYWRIGHT_BROWSER_NOTICE_CODE), false, result.stderr)
})

test('BL-021 × BL-516 closed network declared: a failed browser download does not fail setup and prints one notice line', () => {
  // 只看 closedNetwork,不另要求 mirror(協調者同版讓直連官方 registry 也能宣告)
  const value = fixture({ playwright: 'download-fail', registryPolicy: { closedNetwork: true, mirror: false, configPath: 'governance/npm-registry.json' } })
  const result = value.execute()
  assert.equal(result.status, 0, `封閉網路下載不到瀏覽器不得讓 setup 失敗:\n${result.stderr}\n${result.stdout}`)
  assert.equal(value.ordered().at(-1), playwrightInstallStep, '仍要試裝(說不定連得到)')
  const notices = result.stderr.split('\n').filter((line) => line.includes(PLAYWRIGHT_BROWSER_NOTICE_CODE))
  assert.equal(notices.length, 1, result.stderr)
  assert.doesNotMatch(notices[0], /沒量到:|它只印|這台機器上 npm run audit:a11y 的瀏覽器量測/)
  assert.match(notices[0], /以 npm run audit:a11y 的實際結果為準/)
  for (const needle of ['closedNetwork', `revision ${FAKE_PLAYWRIGHT_REVISION}`, '未安裝成功', 'npm run audit:a11y', 'PLAYWRIGHT_BROWSERS_PATH=0 npx --no-install playwright install chromium']) {
    assert.ok(notices[0].includes(needle), `提醒那一行要寫出「${needle}」:\n${notices[0]}`)
  }
  assert.match(result.stdout, /SETUP-STEPS .*"playwright-runtime-unavailable-closed-network"/, result.stdout)
  assert.ok(existsSync(join(value.root, 'node_modules/@qijenchen/design-system/ds-canonical/fork/consumer/governance-check.mjs')), '相依套件照常留著')
})

test('BL-021 closed network NOT declared: a failed browser download still fails setup (no automatic downgrade) and keeps the verified dependencies', () => {
  const value = fixture({ playwright: 'download-fail', preexistingNodeModules: true })
  const result = value.execute()
  assert.notEqual(result.status, 0, '沒宣告封閉網路時下載失敗必須紅(不做「連不到就自動降級」)')
  assert.equal(value.ordered().at(-1), playwrightInstallStep)
  assert.match(result.stderr, /GOV-SETUP-001:Playwright 瀏覽器這一步沒過\(相依套件已裝好、治理檢查已通過,node_modules 不還原\):Playwright setup failed:exit 1/)
  assert.ok(result.stderr.includes('"closedNetwork": true'), `錯誤要指出封閉網路的宣告法:\n${result.stderr}`)
  assert.equal(result.stderr.includes(PLAYWRIGHT_BROWSER_NOTICE_CODE), false, result.stderr)
  // 瀏覽器在相依套件交易之後:已驗過的相依套件不還原,也不印還原訊息(訊息照實說)
  assert.ok(existsSync(join(value.root, 'node_modules/@qijenchen/design-system/ds-canonical/fork/consumer/governance-check.mjs')))
  assert.equal(existsSync(join(value.root, 'node_modules/preexisting/sentinel.txt')), false)
  assert.equal(/已還原成執行前的狀態|新裝的 node_modules 已移除/.test(result.stderr), false, result.stderr)
  assert.deepEqual(value.transactionRoots(), [])
})

test('canonical product template keeps both exact runtime-overlay aliases and four reviewed overrides', () => {
  const templatePackage = JSON.parse(readFileSync('template/ds-product-template/package.json', 'utf8'))
  assert.deepEqual({
    'npm-runtime-brace-expansion-patch': templatePackage.devDependencies['npm-runtime-brace-expansion-patch'],
    'npm-runtime-tar-patch': templatePackage.devDependencies['npm-runtime-tar-patch'],
  }, {
    'npm-runtime-brace-expansion-patch': exactNpmOverlaySpec,
    'npm-runtime-tar-patch': exactNpmSecondaryOverlaySpec,
  })
  assert.deepEqual(templatePackage.overrides, {
    // 2026-11-25 Storybook 10.6.9:`@storybook/addon-actions` 併進 storybook 本體(9.0)、樹上不再有它 → 它的 uuid override 退場;
    // `@storybook/react-vite` 10.6.9 自己要 docgen 外掛 `^0.7.0`,原本 8.6 時代把它拉到 0.6.4 的 override 會反過來降級 → 退場。
    // 2026-11-05:GHSA-3g3m-2fjr-6pw4 / GHSA-g3hv-75wg-m249 —— storybook → docgen 外掛 → glob 13 → minimatch 10 在 consumer 樹上,
    // 修正只在新大版;與根 package.json 同一組 overrides(根樹實測 eslint / typescript-eslint / storybook 建置照常)。
    // 2026-12-01:GHSA-qxr8-q827-836c(glob >=13.0.5 <=14.0.5,修在 14.0.6)打到 14.0.3 → glob 14.0.6、minimatch 11.0.9(glob 14.0.6 要 ^11.0.5)。
    // 2026-12-01:GHSA-ghv9-86vm-4v8m(cross-spawn critical,>=7.0.0 <7.1.0,修在 7.1.0)打到 eslint 帶進來的 7.0.6 → cross-spawn 7.1.2(7.x 最新;相依與維護者同 7.0.6)。
    // 2026-12-05:GHSA-3924-r96c-gp9w(minimatch low,>=11.0.6 <=11.0.9,修在 11.0.10)打到 11.0.9 → minimatch 11.0.10(glob 14.0.6 要 ^11.0.5)。
    // 2026-12-30:GHSA-p9q2-3w37-w9wr(minimatch moderate,>=11.0.0 <11.0.25,修在 11.0.25)打到 11.0.10 → minimatch 11.0.25。
    // 2026-12-30:GHSA-c2rc-mfgr-7g6v(glob >=14.0.0 <14.0.9)、GHSA-hp5p-9wvv-f553(>=14.0.6 <14.0.8)打到 14.0.6 → glob 14.0.9;
    // 同日 GHSA-ph72-6qx5-m2gq(>=10.4.0 <=15.0.4)又蓋到 14.0.9 → glob 15.0.5(要 minimatch ^11.0.13、path-scurry ^4.1.2)。
    // 2026-12-31:GHSA-w4g8-mp59-hhc3(glob low,>=9.2.0 <15.0.14)打到 15.0.5 → glob 15.0.20(要 minimatch ^11.0.31、path-scurry ^4.1.8)→ minimatch 11.0.31。
    'cross-spawn': '7.1.2',
    glob: '15.0.20',
    minimatch: '11.0.31',
    postcss: '8.5.23',
  })
})

test('dependency-only setup authenticates dependencies without executing installed candidate code', () => {
  assert.equal(typeof runGovernanceDependencySetup, 'function')
  const value = fixture({ dependencyOnly: true })
  const result = value.execute()
  assert.equal(result.status, 0, `${result.stderr}\n${result.stdout}`)
  assert.deepEqual(value.ordered(), [
    'runtime-factory',
    'verified-npm:ci --legacy-peer-deps --ignore-scripts --registry=https://registry.npmjs.org/',
    'verified-npm:audit signatures --json --include-attestations --registry=https://registry.npmjs.org/',
    'verified-npm:audit --audit-level=high --json --registry=https://registry.npmjs.org/',
    'runtime-cleanup',
  ])
  assert.equal(value.ordered().some(step => step.startsWith('check:')), false)
})

// BL-347(workspace 升 161 回報):還原成功時錯誤後面多一行白話,說 node_modules 回到哪一版、鎖檔是哪一版、下一步重跑什麼;
// 版本值讀的是還原後(= 執行前)那一份 —— 新裝的那份故意寫成另一個版本,讀錯會被抓到。
const ROLLBACK_BEFORE_VERSION = '0.1.0-beta.160'
const ROLLBACK_LOCKED_VERSION = '0.1.0-beta.161'
const ROLLBACK_RESTORED_NOTICE = `node_modules 已還原成執行前的狀態(@qijenchen/design-system ${ROLLBACK_BEFORE_VERSION});鎖檔是 ${ROLLBACK_LOCKED_VERSION},修好上面的問題後重跑 npm run setup:all`
const ROLLBACK_REMOVED_NOTICE = `新裝的 node_modules 已移除(執行前沒有 node_modules);鎖檔是 ${ROLLBACK_LOCKED_VERSION},修好上面的問題後重跑 npm run setup:all`
const rollbackVersions = {
  preexistingDesignSystemVersion: ROLLBACK_BEFORE_VERSION,
  lockedDesignSystemVersion: ROLLBACK_LOCKED_VERSION,
  installedDesignSystemVersion: ROLLBACK_LOCKED_VERSION,
}

for (const stage of ['install', 'signature', 'vulnerability', 'check']) {
  test(`${stage} failure restores the exact preexisting node_modules before-image`, () => {
    const value = fixture({ failStage: stage, preexistingNodeModules: true, ...rollbackVersions })
    const result = value.execute()
    assert.notEqual(result.status, 0)
    assert.equal(
      readFileSync(join(value.root, 'node_modules/preexisting/sentinel.txt'), 'utf8'),
      'before-image\n',
    )
    assert.equal(
      existsSync(join(value.root, 'node_modules/@qijenchen/design-system/ds-canonical/fork/consumer/governance-check.mjs')),
      false,
    )
    assert.equal(
      JSON.parse(readFileSync(join(value.root, 'node_modules/@qijenchen/design-system/package.json'), 'utf8')).version,
      ROLLBACK_BEFORE_VERSION,
    )
    // 原本的錯誤照舊在前,還原訊息緊接在後、單獨一行
    const lines = result.stderr.trim().split('\n')
    assert.equal(lines.at(-1), ROLLBACK_RESTORED_NOTICE, result.stderr)
    assert.ok(lines.length >= 2 && lines.at(-2).length > 0, result.stderr)
    assert.equal(result.stderr.includes('新裝的 node_modules 已移除'), false, result.stderr)
    assert.deepEqual(value.transactionRoots(), [])
  })

  test(`${stage} failure without a preexisting node_modules removes the new install and says so`, () => {
    const value = fixture({ failStage: stage, preexistingNodeModules: false, ...rollbackVersions })
    const result = value.execute()
    assert.notEqual(result.status, 0)
    assert.equal(existsSync(join(value.root, 'node_modules')), false)
    assert.equal(result.stderr.trim().split('\n').at(-1), ROLLBACK_REMOVED_NOTICE, result.stderr)
    assert.equal(result.stderr.includes('已還原成執行前的狀態'), false, result.stderr)
    assert.deepEqual(value.transactionRoots(), [])
  })
}

test('rollback notice reports a before-image without the design system and an unlisted lock entry as such', () => {
  const value = fixture({ failStage: 'check', preexistingNodeModules: true })
  const result = value.execute()
  assert.notEqual(result.status, 0)
  assert.equal(
    result.stderr.trim().split('\n').at(-1),
    'node_modules 已還原成執行前的狀態(@qijenchen/design-system 沒有安裝);鎖檔是 沒有列,修好上面的問題後重跑 npm run setup:all',
    result.stderr,
  )
})

test('successful setup replaces the preexisting node_modules tree and removes recovery state', () => {
  const value = fixture({ preexistingNodeModules: true, ...rollbackVersions })
  const result = value.execute()
  assert.equal(result.status, 0, `${result.stderr}\n${result.stdout}`)
  // 成功時不印還原訊息
  assert.equal(/已還原成執行前的狀態|新裝的 node_modules 已移除/.test(`${result.stderr}${result.stdout}`), false)
  assert.equal(existsSync(join(value.root, 'node_modules/preexisting/sentinel.txt')), false)
  assert.equal(
    existsSync(join(value.root, 'node_modules/@qijenchen/design-system/ds-canonical/fork/consumer/governance-check.mjs')),
    true,
  )
  assert.deepEqual(value.transactionRoots(), [])
})

test('checker executes only the authenticated private snapshot and live closure tamper fails CAS with rollback', () => {
  const value = fixture({
    preexistingNodeModules: true,
    tamperCheckerAfterSnapshot: true,
  })
  const result = value.execute()
  assert.notEqual(result.status, 0)
  assert.match(result.stderr, /installed checker closure changed after authenticated snapshot/)
  assert.equal(
    value.ordered().includes('TAMPERED-LIVE-CHECKER-WAS-EXECUTED'),
    false,
  )
  assert.equal(
    readFileSync(join(value.root, 'node_modules/preexisting/sentinel.txt'), 'utf8'),
    'before-image\n',
  )
  assert.deepEqual(value.transactionRoots(), [])
})

for (const [stage, expected] of [
  ['runtime', ['runtime-factory']],
  ['runtime-artifact', ['runtime-factory', 'runtime-cleanup']],
  ['install', [
    'runtime-factory',
    'verified-npm:ci --legacy-peer-deps --ignore-scripts --registry=https://registry.npmjs.org/',
    'runtime-cleanup',
  ]],
  ['signature', [
    'runtime-factory',
    'verified-npm:ci --legacy-peer-deps --ignore-scripts --registry=https://registry.npmjs.org/',
    'verified-npm:audit signatures --json --include-attestations --registry=https://registry.npmjs.org/',
    'runtime-cleanup',
  ]],
  ['vulnerability', [
    'runtime-factory',
    'verified-npm:ci --legacy-peer-deps --ignore-scripts --registry=https://registry.npmjs.org/',
    'verified-npm:audit signatures --json --include-attestations --registry=https://registry.npmjs.org/',
    'verified-npm:audit --audit-level=high --json --registry=https://registry.npmjs.org/',
    'runtime-cleanup',
  ]],
  ['check', null],
]) {
  test(`${stage} failure stops setup and fails closed`, () => {
    const value = fixture({ failStage: stage })
    const result = value.execute()
    assert.notEqual(result.status, 0, `${stage} failure unexpectedly passed`)
    const expectedSteps = expected || [
      'runtime-factory',
      'verified-npm:ci --legacy-peer-deps --ignore-scripts --registry=https://registry.npmjs.org/',
      'verified-npm:audit signatures --json --include-attestations --registry=https://registry.npmjs.org/',
      'verified-npm:audit --audit-level=high --json --registry=https://registry.npmjs.org/',
      'runtime-cleanup',
      `check:--repo ${value.root} --hooks-off`,
    ]
    assert.deepEqual(value.ordered(), expectedSteps)
    assert.ok(value.configs().every(path => !existsSync(path)), 'isolated npm config directory must be removed after failure')
  })
}

// 範本端實測(0.1.0-beta.167 升 168):產品自己的 vite 6.4.5 被 critical 擋下時,原本只說「vite 有重大弱點」;要點名每個宣告處與一條修得完的指令。
const viteCritical = (fixAvailable) => ({
  vite: {
    name: 'vite', severity: 'critical', isDirect: true, effects: [], range: '4.0.0 - 6.4.5', fixAvailable,
    nodes: ['apps/template/node_modules/vite', 'node_modules/vite'],
    via: [{ source: 1, name: 'vite', dependency: 'vite', url: 'https://github.com/advisories/GHSA-p4f5-76q4-ffq7', severity: 'critical', range: '>=4.0.0 <6.4.6' }],
  },
})
const viteProduct = { ownDevDependencies: { vite: '6.4.5' }, lockedWorkspaces: { 'apps/template': { devDependencies: { vite: '6.4.5' } } } }

test('critical finding on the product\'s own dependency names every declaring package.json and the one command that fixes it', () => {
  const value = fixture({ ...viteProduct, auditVulnerabilities: viteCritical({ name: 'vite', version: '6.4.6', isSemVerMajor: false }) })
  const result = value.execute()
  assert.notEqual(result.status, 0, '只加提示,照舊擋')
  const lines = result.stderr.trim().split('\n')
  const at = lines.findIndex((line) => line.endsWith('npm audit contains an unremediated critical finding:vite'))
  assert.ok(at >= 0, result.stderr)
  assert.match(lines[at + 1], /^vite 要升到 6\.4\.6\(宣告在 package\.json、apps\/template\/package\.json\)。.*不要照 npm 印的 npm audit fix --force 做/)
  assert.equal(lines[at + 2], '  npm install --save-exact --save-dev --workspace=apps/template --include-workspace-root vite@6.4.6')
  assert.match(lines.at(-1), /新裝的 node_modules 已移除/, '還原訊息仍是最後一行')
})

test('critical finding without a same-major fix keeps the original message and suggests nothing', () => {
  const value = fixture({ ...viteProduct, auditVulnerabilities: viteCritical({ name: 'vite', version: '7.0.0', isSemVerMajor: true }) })
  const result = value.execute()
  assert.notEqual(result.status, 0)
  assert.match(result.stderr, /unremediated critical finding:vite\n/)
  assert.equal(/npm install|要升到|要更新/.test(result.stderr), false, result.stderr)
})

test('missing committed lock fails before runtime preparation', () => {
  const value = fixture()
  rmSync(join(value.root, 'package-lock.json'))
  const result = value.execute()
  assert.notEqual(result.status, 0)
  assert.deepEqual(value.ordered(), [])
})

test('root npm shrinkwrap is rejected before runtime preparation because package-lock is the sole lock authority', () => {
  const value = fixture()
  writeFileSync(join(value.root, 'npm-shrinkwrap.json'), '{"lockfileVersion":3,"packages":{}}\n')
  const result = value.execute()
  assert.notEqual(result.status, 0)
  assert.match(result.stderr, /npm-shrinkwrap\.json is forbidden/)
  assert.deepEqual(value.ordered(), [])
})

for (const [poison, path] of [
  ['bootstrap-manifest-mutation', 'package.json'],
  ['bootstrap-lock-mutation', 'package-lock.json'],
  ['bootstrap-script-mutation', 'scripts/setup-governance.mjs'],
  ['bootstrap-runtime-lib-mutation', 'scripts/lib/verified-exact-npm-runtime.mjs'],
  ['bootstrap-shared-lib-mutation', 'scripts/lib/governance-dependency-bootstrap.mjs'],
  ['bootstrap-closed-tool-mutation', 'scripts/lib/closed-tool-execution.mjs'],
  ['bootstrap-registry-policy-mutation', 'scripts/lib/npm-registry-mirror.mjs'],
]) {
  test(`${poison} is detected before signature audit`, () => {
    const value = fixture({ poison })
    const result = value.execute()
    assert.notEqual(result.status, 0)
    assert.match(result.stderr, new RegExp(`bootstrap install mutated committed setup authority:${path.replace('.', '\\.').replace('/', '\\/')}`))
    assert.deepEqual(value.ordered(), [
      'runtime-factory',
      'verified-npm:ci --legacy-peer-deps --ignore-scripts --registry=https://registry.npmjs.org/',
      'runtime-cleanup',
    ])
  })
}

test('a future tracked governance source outside the static setup list cannot be poisoned by install', () => {
  const value = fixture({ poison: 'future-governance-source-mutation' })
  const result = value.execute()
  assert.notEqual(result.status, 0)
  assert.match(result.stderr, /consumer dependency stage 1 mutated the Git-visible caller worktree/)
  assert.deepEqual(value.ordered(), [
    'runtime-factory',
    'verified-npm:ci --legacy-peer-deps --ignore-scripts --registry=https://registry.npmjs.org/',
    'runtime-cleanup',
  ])
})

for (const [label, mutate, message] of [
  ['ranged manifest npm', (manifest) => { manifest.devDependencies.npm = '^11.21.3' }, /package\.json must pin npm 11\.21\.3$/m],
  ['uncertified exact npm', (manifest, lock) => { manifest.devDependencies.npm = '11.20.0'; lock.packages[''].devDependencies.npm = '11.20.0' }, /package\.json must pin npm 11\.21\.3$/m],
  ['root lock mismatch', (_manifest, lock) => { lock.packages[''].devDependencies.npm = '11.18.0' }, /package-lock\.json root must pin npm 11\.21\.3/],
  ['noncanonical npm tarball', (_manifest, lock) => { lock.packages['node_modules/npm'].resolved = 'https://attacker.invalid/npm.tgz' }, /not the canonical registry tarball/],
  ['missing npm integrity', (_manifest, lock) => { delete lock.packages['node_modules/npm'].integrity }, /missing canonical SHA-512 integrity/],
  ['npm CLI lock drift', (_manifest, lock) => { lock.packages['node_modules/npm'].bin.npm = 'bin/attacker.js' }, /does not bind bin\/npm-cli\.js/],
]) {
  test(`${label} fails before runtime preparation`, () => {
    const value = fixture()
    const manifestPath = join(value.root, 'package.json')
    const lockPath = join(value.root, 'package-lock.json')
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
    const lock = JSON.parse(readFileSync(lockPath, 'utf8'))
    mutate(manifest, lock)
    writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`)
    writeFileSync(lockPath, `${JSON.stringify(lock, null, 2)}\n`)
    const result = value.execute()
    assert.notEqual(result.status, 0)
    assert.match(result.stderr, message)
    assert.deepEqual(value.ordered(), [])
  })
}

test('project npm config injection fails before runtime preparation', () => {
  const value = fixture()
  writeFileSync(join(value.root, '.npmrc'), 'legacy-peer-deps=true\nignore-scripts=true\nregistry=https://attacker.invalid/\n')
  const result = value.execute()
  assert.notEqual(result.status, 0)
  assert.match(result.stderr, /\.npmrc must contain only the canonical/)
  assert.deepEqual(value.ordered(), [])
})

test('platform and command contract is closed and native Windows is unsupported', () => {
  assert.equal(assertSupportedSetupPlatform('darwin'), 'darwin')
  assert.equal(assertSupportedSetupPlatform('linux'), 'linux')
  assert.throws(() => assertSupportedSetupPlatform('win32'), /native Windows is unsupported/)
  assert.deepEqual(SETUP_GOVERNANCE_NPM_STEPS, [
    ['ci', '--legacy-peer-deps', '--ignore-scripts', '--registry=https://registry.npmjs.org/'],
    ['audit', 'signatures', '--json', '--include-attestations', '--registry=https://registry.npmjs.org/'],
    ['audit', '--audit-level=high', '--json', '--registry=https://registry.npmjs.org/'],
  ])
  const source = readFileSync('scripts/setup-governance.mjs', 'utf8')
  const bootstrapSource = readFileSync('scripts/lib/governance-dependency-bootstrap.mjs', 'utf8')
  assert.doesNotMatch(source, /@(?:beta|latest)|\bplugin\b/)
  assert.match(source, /runVerifiedGovernanceDependencyBootstrap/)
  assert.match(bootstrapSource, /prepareVerifiedExactNpmRuntime/)
  // BL-217:三步的 registry 由 repo 提交的 governance/npm-registry.json 決定(沒設定 = 上面逐字相同的官方三步)
  assert.match(bootstrapSource, /const npmSteps = governanceDependencyNpmSteps\(registryPolicy\.registry\)/)
  assert.match(bootstrapSource, /for \(let index = 0; index < npmSteps\.length; index \+= 1\)/)
  assert.match(bootstrapSource, /runVerifiedHighVulnerabilityAudit\(process\.execPath, verifiedNpmNodeArgv\(npmRuntime\.cli, governanceDependencyNpmSteps\(registry\)\[2\]\)/)
  assert.match(bootstrapSource, /runClosedBootstrapStep\(process\.execPath, verifiedNpmNodeArgv\(npmRuntime\.cli, args\)/)
  assert.doesNotMatch(source, /node_modules\/npm\/bin\/npm-cli\.js/)
  assert.match(bootstrapSource, /stdio: \['inherit', 2, 'inherit'\]/)
  assert.doesNotMatch(bootstrapSource, /stdio: 'inherit'/)
})

test('npm ci transient network failures retry, everything else fails closed on the first run (BL-121)', () => {
  // 0.1.0-beta.157 / 159:main CI 在任何閘跑之前死在 npm ci 的 EIDLETIMEOUT。判定兩面 + 包裝兩面。
  const idle = 'npm error code EIDLETIMEOUT\nnpm error Idle timeout reached for host `registry.npmjs.org:443`\n'
  const lockMismatch = 'npm error code EUSAGE\nnpm error `npm ci` can only install packages when your package.json and package-lock.json or npm-shrinkwrap.json are in sync.\n'
  // 純判定
  assert.equal(isTransientInstallFailure({ status: 1, stderr: idle }), true)
  assert.equal(isTransientInstallFailure({ status: 1, stderr: 'npm error code ECONNRESET\nnpm error network aborted' }), true)
  assert.equal(isTransientInstallFailure({ status: 1, stderr: 'npm error code E503\nnpm error 503 Service Unavailable - GET https://registry.npmjs.org/x' }), true)
  assert.equal(isTransientInstallFailure({ status: 1, stderr: lockMismatch }), false, '鎖檔對不上不是網路錯誤')
  assert.equal(isTransientInstallFailure({ status: 1, stderr: 'npm error code EINTEGRITY\nnpm error sha512 mismatch (ECONNRESET in an unrelated line)' }), false, '完整性不符即使同時出現網路字樣也不重試')
  assert.equal(isTransientInstallFailure({ status: 1, stderr: 'npm error code E401' }), false)
  assert.equal(isTransientInstallFailure({ status: 0, stderr: idle }), false)
  assert.equal(isTransientInstallFailure({ error: new Error('spawnSync ETIMEDOUT'), status: null, stderr: idle }), false, 'spawn 錯誤(含逾時)不重試')
  assert.equal(isTransientInstallFailure(null), false)
  const scripted = (outcomes) => {
    const calls = []; const sleeps = []; const lines = []; const forwarded = []
    const runner = (command, args, options) => {
      calls.push(options)
      const outcome = outcomes[Math.min(calls.length - 1, outcomes.length - 1)]
      return { status: outcome === 'ok' ? 0 : 1, stderr: outcome === 'ok' ? '' : outcome }
    }
    const run = () => runClosedInstallStepWithTransientRetry('npm-fixture', ['ci'], {
      root: process.cwd(), environment: {}, errorPrefix: 'GOV-INSTALL-RETRY-TEST', runner,
      sleep: (ms) => sleeps.push(ms), report: (line) => lines.push(line), forwardStderr: (text) => forwarded.push(text),
    })
    return { run, calls, sleeps, lines, forwarded }
  }
  // 該重試:第一次 EIDLETIMEOUT、第二次成功 → 只跑 2 次、退避 2s、警語一行、stderr 原樣轉印、stdout 仍走 fd 2
  const flaky = scripted([idle, 'ok'])
  assert.equal(flaky.run().status, 0)
  assert.equal(flaky.calls.length, 2)
  assert.deepEqual(flaky.sleeps, [2_000])
  assert.equal(flaky.lines.length, 1)
  assert.match(flaky.lines[0], /npm ci 暫時性網路錯誤 EIDLETIMEOUT\(第 1\/3 次\)/)
  assert.deepEqual(flaky.forwarded, [idle])
  assert.deepEqual(flaky.calls[0].stdio, ['inherit', 2, 'pipe'])
  // 不該重試:鎖檔對不上 → 一次就紅、不睡、不警語
  const mismatch = scripted([lockMismatch, 'ok'])
  assert.throws(() => mismatch.run(), /failed with exit 1/)
  assert.equal(mismatch.calls.length, 1)
  assert.deepEqual(mismatch.sleeps, [])
  // 用盡:三次都 EIDLETIMEOUT → fail closed、不跑第四次
  const dead = scripted([idle, idle, idle, 'ok'])
  assert.throws(() => dead.run(), /failed with exit 1/)
  assert.equal(dead.calls.length, 3)
  assert.deepEqual(dead.sleeps, [2_000, 4_000])
  assert.match(dead.lines.at(-1), /重試 3 次仍失敗/)
  // 安裝那一步真的走包裝(不是平行實作)
  const bootstrapSource = readFileSync('scripts/lib/governance-dependency-bootstrap.mjs', 'utf8')
  assert.match(bootstrapSource, /index === 0\) \{[\s\S]{0,200}runClosedInstallStepWithTransientRetry\(process\.execPath, verifiedNpmNodeArgv\(npmRuntime\.cli, args\)/)
})

test('bootstrap npm chatter never enters the parent machine-readable stdout', () => {
  // Callers such as `sync-all.mjs --json` promise a machine-readable stdout. An inherited fd 1
  // interleaves npm chatter with that report and breaks every consumer of `--json` (jq in the
  // consumer sync workflow, JSON.parse in these fixtures) even when the upgrade itself succeeded.
  let observed = null
  runClosedBootstrapStep('npm-fixture', ['ci'], {
    root: process.cwd(),
    environment: process.env,
    errorPrefix: 'GOV-STDOUT-PURITY-TEST',
    runner: (command, args, options) => {
      observed = options
      return { status: 0 }
    },
  })
  assert.deepEqual(observed.stdio, ['inherit', 2, 'inherit'])
})

test('overlay-aware audit excludes only the exact verified bundled preimages and otherwise fails closed', () => {
  const identityDigest = 'a'.repeat(64)
  const treeDigest = 'b'.repeat(64)
  const npmRuntime = {
    securityOverlay: {
      status: 'applied',
      identityDigest,
      treeDigest,
    },
  }
  // 本題的報告夾具原本是治理版 npm 11.19.0 的實跑形狀;那一版不再認證(BL-591),收據的 npm 是現行版,只打 11.19.0 內建 tar 的
  // r292 從報告拿掉(下面另存一份給純函式的兩面對照)。11.21.3 的實跑形狀另在下面「BL-582」那一段。
  const installedOverlayReceipt = {
    status: 'verified',
    identityDigest,
    treeDigest,
    npmVersion: NPM_RUNTIME_CURRENT_NPM_VERSION,
    secondaryVersion: NPM_RUNTIME_SECONDARY_OVERLAY_VERSION,
    auditClosureDigest: 'c'.repeat(64),
    auditClosure: [
      { path: 'node_modules/npm/node_modules/brace-expansion', name: 'brace-expansion', version: NPM_RUNTIME_OVERLAY_VERSION, dependency: null },
      { path: 'node_modules/npm/node_modules/minimatch', name: 'minimatch', version: '10.2.5', dependency: { name: 'brace-expansion', range: '^5.0.5' } },
      { path: 'node_modules/npm/node_modules/tar', name: 'tar', version: NPM_RUNTIME_SECONDARY_OVERLAY_VERSION, dependency: null },
      { path: 'node_modules/npm-runtime-brace-expansion-patch', name: 'brace-expansion', version: NPM_RUNTIME_OVERLAY_VERSION, dependency: null },
      { path: 'node_modules/npm-runtime-tar-patch', name: 'tar', version: NPM_RUNTIME_SECONDARY_OVERLAY_VERSION, dependency: null },
    ],
  }
  // The exact registry state served since 2026-09-29T23:44Z (three more advisories, fixed in 5.0.10–5.0.12;
  // the overlay moved to 5.0.12 the same day). Advisory order is the order npm audit returns.
  const finding = {
    name: 'brace-expansion',
    severity: 'high',
    isDirect: false,
    via: [{
      source: 1130591,
      name: 'brace-expansion',
      dependency: 'brace-expansion',
      title: 'fixture title is non-authoritative',
      url: 'https://github.com/advisories/GHSA-mh99-v99m-4gvg',
      severity: 'high',
      range: '>=4.0.0 <5.0.8',
    }, {
      source: 1130734,
      name: 'brace-expansion',
      dependency: 'brace-expansion',
      title: 'fixture title is non-authoritative',
      url: 'https://github.com/advisories/GHSA-rgw5-rvv9-x895',
      severity: 'high',
      range: '>=4.0.0 <5.0.9',
    }, {
      source: 1240103,
      name: 'brace-expansion',
      dependency: 'brace-expansion',
      title: 'fixture title is non-authoritative',
      url: 'https://github.com/advisories/GHSA-q2hr-2g5m-vwhr',
      severity: 'moderate',
      range: '>=4.0.0 <5.0.12',
    }, {
      source: 1240107,
      name: 'brace-expansion',
      dependency: 'brace-expansion',
      title: 'fixture title is non-authoritative',
      url: 'https://github.com/advisories/GHSA-qhr7-859c-m2p7',
      severity: 'high',
      range: '>=4.0.0 <5.0.11',
    }, {
      source: 1240111,
      name: 'brace-expansion',
      dependency: 'brace-expansion',
      title: 'fixture title is non-authoritative',
      url: 'https://github.com/advisories/GHSA-6j4f-fj2g-mc7p',
      severity: 'high',
      range: '>=4.0.0 <5.0.10',
    }],
    effects: [],
    range: '4.0.0 - 5.0.11',
    nodes: ['node_modules/npm/node_modules/brace-expansion'],
    fixAvailable: true,
  }
  const report = {
    auditReportVersion: 2,
    vulnerabilities: {
      'brace-expansion': finding,
      npm: {
        name: 'npm',
        severity: 'high',
        isDirect: true,
        via: ['tar'],
        effects: [],
        range: '<=10.9.8 || 11.0.0-pre.0 - 11.19.0 || >=12.0.0-pre.0.0',
        nodes: ['node_modules/npm'],
      },
      // 2026-12-02 第三版:上游一連發完 19 則的真實形狀(修補層 7.5.22;本機以治理版 npm 11.19.0 對同一份鎖檔
      // audit --package-lock-only 逐字;範圍合併成 <=8.0.1 來自 GHSA-7c32 的 <8.0.2)。判法逐則,見 TAR_ADVISORY_DISPOSITIONS。
      tar: {
        name: 'tar',
        severity: 'high',
        isDirect: true,
        via: [
          { source: 1145647, name: 'tar', dependency: 'tar', title: 'fixture title is non-authoritative', url: 'https://github.com/advisories/GHSA-r292-9mhp-454m', severity: 'high', cwe: ['CWE-400', 'CWE-674'], cvss: { score: 7.5, vectorString: 'CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:N/I:N/A:H' }, range: '<=7.5.20' },
          { source: 1251052, name: 'tar', dependency: 'tar', title: 'fixture title is non-authoritative', url: 'https://github.com/advisories/GHSA-25mm-r35j-6hgm', severity: 'high', cwe: ['CWE-667', 'CWE-696', 'CWE-911'], cvss: { score: 0, vectorString: null }, range: '>=7.5.22 <8.0.0' },
          { source: 1251100, name: 'tar', dependency: 'tar', title: 'fixture title is non-authoritative', url: 'https://github.com/advisories/GHSA-mhqm-9wj8-w7r4', severity: 'high', cwe: ['CWE-22', 'CWE-59'], cvss: { score: 0, vectorString: null }, range: '<8.0.0' },
          { source: 1251101, name: 'tar', dependency: 'tar', title: 'fixture title is non-authoritative', url: 'https://github.com/advisories/GHSA-jmj2-9c5q-vw73', severity: 'high', cwe: ['CWE-22'], cvss: { score: 0, vectorString: null }, range: '>=7.5.5 <8.0.0' },
          { source: 1251102, name: 'tar', dependency: 'tar', title: 'fixture title is non-authoritative', url: 'https://github.com/advisories/GHSA-hqgx-p3r3-2cfg', severity: 'high', cwe: ['CWE-22', 'CWE-59'], cvss: { score: 0, vectorString: null }, range: '<8.0.0' },
          { source: 1251103, name: 'tar', dependency: 'tar', title: 'fixture title is non-authoritative', url: 'https://github.com/advisories/GHSA-gvrf-jx37-rjv5', severity: 'high', cwe: ['CWE-22', 'CWE-59'], cvss: { score: 0, vectorString: null }, range: '<8.0.0' },
          { source: 1251104, name: 'tar', dependency: 'tar', title: 'fixture title is non-authoritative', url: 'https://github.com/advisories/GHSA-6wwr-g865-f46r', severity: 'high', cwe: ['CWE-59'], cvss: { score: 0, vectorString: null }, range: '>=7.5.22 <8.0.0' },
          { source: 1251105, name: 'tar', dependency: 'tar', title: 'fixture title is non-authoritative', url: 'https://github.com/advisories/GHSA-4pf9-5fpx-xmr6', severity: 'high', cwe: ['CWE-22', 'CWE-59'], cvss: { score: 0, vectorString: null }, range: '>=7.5.5 <8.0.0' },
          { source: 1251106, name: 'tar', dependency: 'tar', title: 'fixture title is non-authoritative', url: 'https://github.com/advisories/GHSA-3wwj-8j6r-q339', severity: 'high', cwe: ['CWE-22', 'CWE-59'], cvss: { score: 0, vectorString: null }, range: '>=7.5.5 <8.0.0' },
          { source: 1251107, name: 'tar', dependency: 'tar', title: 'fixture title is non-authoritative', url: 'https://github.com/advisories/GHSA-98v3-7xjr-fg83', severity: 'high', cwe: ['CWE-667', 'CWE-833'], cvss: { score: 0, vectorString: null }, range: '>=7.5.22 <8.0.0' },
          { source: 1251110, name: 'tar', dependency: 'tar', title: 'fixture title is non-authoritative', url: 'https://github.com/advisories/GHSA-wpwg-r92p-fjjh', severity: 'high', cwe: ['CWE-158'], cvss: { score: 0, vectorString: null }, range: '<8.0.0' },
          { source: 1251111, name: 'tar', dependency: 'tar', title: 'fixture title is non-authoritative', url: 'https://github.com/advisories/GHSA-rgjp-p5j7-w36x', severity: 'high', cwe: ['CWE-20', 'CWE-436'], cvss: { score: 0, vectorString: null }, range: '>=7.5.0 <8.0.0' },
          { source: 1251112, name: 'tar', dependency: 'tar', title: 'fixture title is non-authoritative', url: 'https://github.com/advisories/GHSA-qv2w-fc3h-pm27', severity: 'high', cwe: ['CWE-436'], cvss: { score: 0, vectorString: null }, range: '<8.0.0' },
          { source: 1251113, name: 'tar', dependency: 'tar', title: 'fixture title is non-authoritative', url: 'https://github.com/advisories/GHSA-p96f-8xj2-g85p', severity: 'moderate', cwe: ['CWE-436'], cvss: { score: 0, vectorString: null }, range: '>=7.0.0 <8.0.0' },
          { source: 1251114, name: 'tar', dependency: 'tar', title: 'fixture title is non-authoritative', url: 'https://github.com/advisories/GHSA-mpg7-vg3p-wc3m', severity: 'high', cwe: ['CWE-22', 'CWE-93'], cvss: { score: 0, vectorString: null }, range: '<8.0.0' },
          { source: 1251115, name: 'tar', dependency: 'tar', title: 'fixture title is non-authoritative', url: 'https://github.com/advisories/GHSA-ffhw-4r4q-5cwv', severity: 'high', cwe: ['CWE-20', 'CWE-345'], cvss: { score: 0, vectorString: null }, range: '<8.0.0' },
          { source: 1251116, name: 'tar', dependency: 'tar', title: 'fixture title is non-authoritative', url: 'https://github.com/advisories/GHSA-7c32-79xj-j3jp', severity: 'high', cwe: ['CWE-401', 'CWE-407', 'CWE-770'], cvss: { score: 0, vectorString: null }, range: '<8.0.2' },
          { source: 1251117, name: 'tar', dependency: 'tar', title: 'fixture title is non-authoritative', url: 'https://github.com/advisories/GHSA-72fp-85cc-g945', severity: 'high', cwe: ['CWE-248', 'CWE-755'], cvss: { score: 0, vectorString: null }, range: '>=7.5.22 <8.0.0' },
          { source: 1251118, name: 'tar', dependency: 'tar', title: 'fixture title is non-authoritative', url: 'https://github.com/advisories/GHSA-ph3c-p786-j4rp', severity: 'high', cwe: ['CWE-1284'], cvss: { score: 0, vectorString: null }, range: '>=7.0.0 <7.5.24' },
          { source: 1251319, name: 'tar', dependency: 'tar', title: 'fixture title is non-authoritative', url: 'https://github.com/advisories/GHSA-xm6h-2993-3ch9', severity: 'high', cwe: ['CWE-400'], cvss: { score: 0, vectorString: null }, range: '<8.0.0' },
          { source: 1251320, name: 'tar', dependency: 'tar', title: 'fixture title is non-authoritative', url: 'https://github.com/advisories/GHSA-9hmx-4f52-v64x', severity: 'high', cwe: ['CWE-400'], cvss: { score: 0, vectorString: null }, range: '<8.0.0' },
          { source: 1253684, name: 'tar', dependency: 'tar', title: 'fixture title is non-authoritative', url: 'https://github.com/advisories/GHSA-9239-v992-p74f', severity: 'high', cwe: ['CWE-770'], cvss: { score: 0, vectorString: null }, range: '<8.0.0' },
          // 2026-12-07T15:34Z 上游新發兩則(BL-212 round14;本機以治理版 npm 11.19.0 全新快取稽核 DS 鎖檔逐字)
          { source: 1251785, name: 'tar', dependency: 'tar', title: 'fixture title is non-authoritative', url: 'https://github.com/advisories/GHSA-5qxq-cgm8-6j7r', severity: 'high', cwe: ['CWE-400', 'CWE-407'], cvss: { score: 0, vectorString: null }, range: '<8.0.0' },
          { source: 1251786, name: 'tar', dependency: 'tar', title: 'fixture title is non-authoritative', url: 'https://github.com/advisories/GHSA-343g-5v7x-x325', severity: 'high', cwe: ['CWE-400', 'CWE-407'], cvss: { score: 0, vectorString: null }, range: '<8.0.0' },
          // 2026-12-29 上游新發(round16;治理版 npm 11.21.3 全新快取稽核 DS 鎖檔逐字)
          { source: 1255020, name: 'tar', dependency: 'tar', title: 'fixture title is non-authoritative', url: 'https://github.com/advisories/GHSA-hjrx-998g-jwmr', severity: 'low', cwe: ['CWE-436'], cvss: { score: 0, vectorString: null }, range: '<8.1.1' },
          { source: 1255021, name: 'tar', dependency: 'tar', title: 'fixture title is non-authoritative', url: 'https://github.com/advisories/GHSA-9pfw-68pj-348w', severity: 'low', cwe: ['CWE-436'], cvss: { score: 0, vectorString: null }, range: '<=8.1.2' },
          { source: 1255028, name: 'tar', dependency: 'tar', title: 'fixture title is non-authoritative', url: 'https://github.com/advisories/GHSA-2h56-6pjq-xv8m', severity: 'low', cwe: ['CWE-436'], cvss: { score: 0, vectorString: null }, range: '<=8.1.5' },
          { source: 1255029, name: 'tar', dependency: 'tar', title: 'fixture title is non-authoritative', url: 'https://github.com/advisories/GHSA-5vw7-xqq4-x9hg', severity: 'moderate', cwe: ['CWE-407'], cvss: { score: 0, vectorString: null }, range: '>=7.0.0 <8.1.4' },
          { source: 1255070, name: 'tar', dependency: 'tar', title: 'fixture title is non-authoritative', url: 'https://github.com/advisories/GHSA-5mp5-f8vr-fwgg', severity: 'moderate', cwe: ['CWE-436'], cvss: { score: 0, vectorString: null }, range: '<=8.0.3' },
          { source: 1255071, name: 'tar', dependency: 'tar', title: 'fixture title is non-authoritative', url: 'https://github.com/advisories/GHSA-qm2x-gh7j-rqqf', severity: 'moderate', cwe: ['CWE-436'], cvss: { score: 0, vectorString: null }, range: '<=8.0.2' },
          { source: 1255082, name: 'tar', dependency: 'tar', title: 'fixture title is non-authoritative', url: 'https://github.com/advisories/GHSA-8282-h5g3-523j', severity: 'moderate', cwe: ['CWE-436'], cvss: { score: 0, vectorString: null }, range: '<=8.0.4' },
          { source: 1255083, name: 'tar', dependency: 'tar', title: 'fixture title is non-authoritative', url: 'https://github.com/advisories/GHSA-844h-fxvq-x544', severity: 'moderate', cwe: ['CWE-436'], cvss: { score: 0, vectorString: null }, range: '<=8.0.4' },
          { source: 1255085, name: 'tar', dependency: 'tar', title: 'fixture title is non-authoritative', url: 'https://github.com/advisories/GHSA-p4w4-63wp-74wq', severity: 'moderate', cwe: ['CWE-436'], cvss: { score: 0, vectorString: null }, range: '<=8.0.4' },
          { source: 1255091, name: 'tar', dependency: 'tar', title: 'fixture title is non-authoritative', url: 'https://github.com/advisories/GHSA-fv35-hr65-fh5c', severity: 'moderate', cwe: ['CWE-407'], cvss: { score: 0, vectorString: null }, range: '>=6.1.9 <8.0.0' },
          { source: 1255163, name: 'tar', dependency: 'tar', title: 'fixture title is non-authoritative', url: 'https://github.com/advisories/GHSA-q375-c72j-q2hj', severity: 'low', cwe: ['CWE-180'], cvss: { score: 0, vectorString: null }, range: '<=8.2.0' },
        ],
        effects: ['npm'],
        range: '<=8.1.5',
        nodes: ['node_modules/npm-runtime-tar-patch', 'node_modules/npm/node_modules/tar'],
        fixAvailable: { name: 'tar', version: '8.0.5', isSemVerMajor: true },
      },
      'ip-address': {
        name: 'ip-address',
        severity: 'high',
        isDirect: false,
        via: [
          { source: 1130722, name: 'ip-address', dependency: 'ip-address', url: 'https://github.com/advisories/GHSA-mwp4-54f8-5fhr', severity: 'high', range: '<=10.3.0' },
          { source: 1130723, name: 'ip-address', dependency: 'ip-address', url: 'https://github.com/advisories/GHSA-4xrf-jv44-h6hh', severity: 'moderate', range: '>=10.1.1 <=10.2.1' },
          { source: 1130724, name: 'ip-address', dependency: 'ip-address', url: 'https://github.com/advisories/GHSA-22jq-vg5j-6vgg', severity: 'moderate', range: '>=10.1.1 <=10.2.0' },
          // 2026-09-28 上游新發兩則(OE15,2026-09-29 認列):range 隨之變 <=10.5.0
          { source: 1239948, name: 'ip-address', dependency: 'ip-address', url: 'https://github.com/advisories/GHSA-rpw4-54j3-4h4q', severity: 'moderate', range: '<=10.5.0' },
          { source: 1239949, name: 'ip-address', dependency: 'ip-address', url: 'https://github.com/advisories/GHSA-2vr4-cq9g-pvrc', severity: 'moderate', range: '>=10.2.0 <=10.5.0' },
          // 2026-09-29T23:46Z 上游再發兩則(2026-09-30 認列):range 隨之變 <=10.7.0
          { source: 1240097, name: 'ip-address', dependency: 'ip-address', url: 'https://github.com/advisories/GHSA-j6r3-76f7-8jcv', severity: 'moderate', range: '<=10.7.0' },
          { source: 1240098, name: 'ip-address', dependency: 'ip-address', url: 'https://github.com/advisories/GHSA-h3mg-xc3c-68pw', severity: 'moderate', range: '<=10.7.0' },
          // 2026-10-22T16:19Z 上游再發一則(2026-10-27 認列):range 隨之變 <=10.7.3
          { source: 1242883, name: 'ip-address', dependency: 'ip-address', url: 'https://github.com/advisories/GHSA-rxp7-6hxx-x8q5', severity: 'moderate', range: '<=10.7.3' },
        ],
        effects: [],
        range: '<=10.7.3',
        nodes: ['node_modules/npm/node_modules/ip-address'],
      },
      undici: {
        name: 'undici',
        // 2026-09-29T18:21Z 上游再發一則 high(GHSA-rfgv-xxqx-mfg5)→ finding.severity 從 moderate 變 high(2026-09-30 認列)
        severity: 'high',
        isDirect: false,
        via: [
          { source: 1130716, name: 'undici', dependency: 'undici', url: 'https://github.com/advisories/GHSA-8xcm-r25x-g524', severity: 'moderate', range: '<6.28.0' },
          { source: 1130727, name: 'undici', dependency: 'undici', url: 'https://github.com/advisories/GHSA-m8rv-5g2x-5cg5', severity: 'moderate', range: '<6.28.0' },
          { source: 1130732, name: 'undici', dependency: 'undici', url: 'https://github.com/advisories/GHSA-v3r7-h72x-cjcm', severity: 'moderate', range: '<6.28.0' },
          // 2026-09-28 上游新發一則(OE15,2026-09-29 認列):range 隨之變 <=6.28.0
          { source: 1239934, name: 'undici', dependency: 'undici', url: 'https://github.com/advisories/GHSA-3wwx-pv8p-q78v', severity: 'moderate', range: '>=6.25.0 <6.28.1' },
          // 2026-09-29T18:21Z 上游再發兩則(2026-09-30 認列):low + high,range 不變
          { source: 1240039, name: 'undici', dependency: 'undici', url: 'https://github.com/advisories/GHSA-r53p-7pc4-xj5r', severity: 'low', range: '<6.28.1' },
          { source: 1240042, name: 'undici', dependency: 'undici', url: 'https://github.com/advisories/GHSA-rfgv-xxqx-mfg5', severity: 'high', range: '>=6.7.0 <6.28.1' },
          // 2026-10-23T22:13Z / 22:14Z 上游再發兩則(2026-10-27 認列):moderate + high,range 隨之變 <=6.29.0
          { source: 1243079, name: 'undici', dependency: 'undici', url: 'https://github.com/advisories/GHSA-4qv8-2p9j-2685', severity: 'moderate', range: '>=6.5.0 <6.29.1' },
          { source: 1243114, name: 'undici', dependency: 'undici', url: 'https://github.com/advisories/GHSA-xjj6-f33q-929c', severity: 'high', range: '>=6.23.0 <6.29.1' },
          // 2026-10-27T19:02Z 上游一次再發三則(2026-10-28 認列):high + high + moderate,range 不變
          { source: 1243476, name: 'undici', dependency: 'undici', url: 'https://github.com/advisories/GHSA-2m5v-pch6-74hx', severity: 'high', range: '>=4.0.0 <6.29.1' },
          { source: 1243479, name: 'undici', dependency: 'undici', url: 'https://github.com/advisories/GHSA-qrxm-fqhp-jwvm', severity: 'high', range: '>=4.2.1 <6.29.1' },
          { source: 1243482, name: 'undici', dependency: 'undici', url: 'https://github.com/advisories/GHSA-9fm3-97px-rjf6', severity: 'moderate', range: '>=5.15.0 <6.29.1' },
        ],
        effects: [],
        range: '<=6.29.0',
        nodes: ['node_modules/npm/node_modules/undici'],
      },
      // 2026-10-06 認列(PR #169 849d8667 全紅那一輪的真實 npm audit 形狀):npm 內建、修補層無 slot、npm 最新版也沒帶修正版
      'http-cache-semantics': {
        name: 'http-cache-semantics',
        severity: 'high',
        isDirect: false,
        via: [
          { source: 1240991, name: 'http-cache-semantics', dependency: 'http-cache-semantics', url: 'https://github.com/advisories/GHSA-ch52-4w7c-c8xp', severity: 'high', range: '<=4.2.0' },
        ],
        effects: [],
        range: '<=4.2.0',
        nodes: ['node_modules/npm/node_modules/http-cache-semantics'],
      },
      'postcss-selector-parser': {
        name: 'postcss-selector-parser',
        severity: 'moderate',
        isDirect: false,
        via: [
          // 2026-10-26T14:07Z 上游改版同一則通報(加列 6.x 線):換號 1241232 → 1243380、範圍改寫(2026-10-27 認列)
          { source: 1243380, name: 'postcss-selector-parser', dependency: 'postcss-selector-parser', url: 'https://github.com/advisories/GHSA-rj75-hqrm-r3gf', severity: 'moderate', range: '>=7.0.0 <7.1.6' },
        ],
        effects: [],
        range: '7.0.0 - 7.1.5',
        nodes: ['node_modules/npm/node_modules/postcss-selector-parser'],
      },
    },
    metadata: {
      vulnerabilities: { info: 0, low: 0, moderate: 1, high: 6, critical: 0, total: 7 },
      dependencies: { prod: 0, dev: 0, optional: 0, peer: 0, peerOptional: 0, total: 0 },
    },
  }
  // accepted-risk 那幾則在正式常數裡 user 原話是空的(待 user 決定)。夾具的預設 = 暫填測試原話、到期日相對「現在」+7 天(不寫死日期);
  // 正式常數本身另有一格證明「現在照實擋在待 user 決定」。
  const dayOffset = (days) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10)
  const decidedDispositions = (overrides = {}, rows = TAR_ADVISORY_DISPOSITIONS) => rows.map((entry) => (entry.disposition === 'accepted-risk'
    ? { ...entry, userQuote: 'fixture: user quote placeholder (test only)', expiresOn: dayOffset(7), ...overrides }
    : entry))
  // semver(2026-12-16)同一種暫填:正式常數 SEMVER_ADVISORY_DISPOSITIONS 的 user 原話空著(待 user 決定),夾具預設暫填、到期 +7 天。
  const R292 = report.vulnerabilities.tar.via.find((entry) => entry.url.endsWith('GHSA-r292-9mhp-454m'))
  report.vulnerabilities.tar.via = report.vulnerabilities.tar.via.filter((entry) => entry !== R292)
  // npm 那筆的範圍要涵蓋收據上裝著的現行版
  report.vulnerabilities.npm.range = report.vulnerabilities.npm.range.replace('11.19.0', NPM_RUNTIME_CURRENT_NPM_VERSION)
  // 正式常數已經沒有 semver 列(BL-591);判法照舊在,用移除前那一列當夾具
  const semverFixtureRows = [{ source: 1253088, url: 'https://github.com/advisories/GHSA-rfgr-cjwv-66j6', severity: 'moderate', range: '>=7.0.0 <7.8.6', disposition: 'accepted-risk', expiresOn: '2027-01-06', userQuote: '夾具', quoteSource: '夾具', mechanism: '夾具', evidence: '夾具' }]
  const decidedSemverDispositions = (overrides = {}) => decidedDispositions(overrides, semverFixtureRows)
  const evaluate = (value = report, options = {}) => evaluateVerifiedHighVulnerabilityAudit({
    stdout: typeof value === 'string' ? value : JSON.stringify(value),
    exitStatus: options.exitStatus ?? 1,
    npmRuntime: options.npmRuntime ?? npmRuntime,
    installedOverlayReceipt: options.installedOverlayReceipt ?? installedOverlayReceipt,
    tarAdvisoryDispositions: options.tarAdvisoryDispositions ?? decidedDispositions(),
    semverAdvisoryDispositions: options.semverAdvisoryDispositions ?? decidedSemverDispositions(),
    ...(options.tarHistoricalAdvisoryDispositions ? { tarHistoricalAdvisoryDispositions: options.tarHistoricalAdvisoryDispositions } : {}),
    ...(options.now ? { now: options.now } : {}),
  })
  const receipt = evaluate()
  assert.deepEqual(receipt.remediatedFindings, ['brace-expansion', 'http-cache-semantics', 'ip-address', 'npm', 'postcss-selector-parser', 'tar', 'undici'])
  assert.equal(receipt.effectiveHigh, 0)
  assert.equal(receipt.effectiveModerate, 0)
  assert.equal(receipt.effectiveCritical, 0)
  // 2026-12-02 tar 對照組(M32,第三版逐則判):放行 / 擋各一面,每一格只動一個條件,訊息指名那一則或那個條件。
  {
    const tarDrift = (fn) => {
      const value = structuredClone(report)
      fn(value.vulnerabilities.tar)
      return value
    }
    const recountedTarDrift = (fn) => {
      const value = tarDrift(fn)
      const counts = { info: 0, low: 0, moderate: 0, high: 0, critical: 0 }
      for (const entry of Object.values(value.vulnerabilities)) counts[entry.severity] += 1
      value.metadata.vulnerabilities = { ...value.metadata.vulnerabilities, ...counts, total: Object.keys(value.vulnerabilities).length }
      return value
    }
    const keepVia = (tar, ids) => { tar.via = tar.via.filter((entry) => ids.some((id) => entry.url.endsWith(id))) }
    const ADV = 'https://github.com/advisories/'
    // 放行 (1) 全部 19 則(夾具本身,accepted-risk 已填原話且未到期)
    assert.ok(evaluate().remediatedFindings.includes('tar'), '19 則全有必須放行')
    // 放行 (2) DS PR #185 b0e75479 CI 那一句(6 則、range <=8.0.1)
    const ciB0e7 = tarDrift((tar) => { keepVia(tar, ['GHSA-25mm-r35j-6hgm', 'GHSA-mhqm-9wj8-w7r4', 'GHSA-jmj2-9c5q-vw73', 'GHSA-hqgx-p3r3-2cfg', 'GHSA-gvrf-jx37-rjv5']) })
    assert.equal(ciB0e7.vulnerabilities.tar.via.length, 5)
    assert.ok(evaluate(ciB0e7).remediatedFindings.includes('tar'), 'CI b0e75479 那一句(扣掉 r292 的 5 則、<=8.0.1)必須放行')
    // 放行 (3) 只有 1 則
    assert.ok(evaluate(tarDrift((tar) => { keepVia(tar, ['GHSA-mhqm-9wj8-w7r4']); tar.range = '<8.0.0' })).remediatedFindings.includes('tar'), '只有 1 則必須放行')
    // 正式常數(user 原話已填;到期日 2027-04-13,2026-12-06、2026-12-22 各延一次):到期日當天放行、隔天全部 accepted-risk 都擋(筆數由常數推導)。日期由常數自己的 expiresOn 推,不寫死。
    const prodExpiry = TAR_ADVISORY_DISPOSITIONS.find((entry) => entry.disposition === 'accepted-risk').expiresOn
    // 筆數由正式常數推導(不寫死):夾具 report 的 tar via 必須涵蓋每一則 accepted-risk,否則這格量不到新加的那幾則
    const prodAcceptedCount = TAR_ADVISORY_DISPOSITIONS.filter((entry) => entry.disposition === 'accepted-risk').length
    assert.ok(TAR_ADVISORY_DISPOSITIONS.filter((entry) => entry.disposition === 'accepted-risk').every((entry) => report.vulnerabilities.tar.via.some((via) => via.url === entry.url)), '夾具 tar via 必須涵蓋每一則 accepted-risk')
    assert.ok(evaluate(report, { tarAdvisoryDispositions: TAR_ADVISORY_DISPOSITIONS, now: new Date(`${prodExpiry}T23:00:00Z`) }).remediatedFindings.includes('tar'), '正式常數到期日當天必須放行')
    assert.throws(() => evaluate(report, { tarAdvisoryDispositions: TAR_ADVISORY_DISPOSITIONS, now: new Date(new Date(`${prodExpiry}T00:00:00Z`).getTime() + 86_400_000 + 1_000) }), (error) => (error.message.match(/accepted-risk-expired:/g) || []).length === prodAcceptedCount && !/not-in-allowlist|drifted|awaiting/.test(error.message), `正式常數過期隔天必須擋下全部 ${prodAcceptedCount} 則 accepted-risk`)
    // 擋 (1) accepted-risk 的 user 原話空白 → 擋在待 user 決定
    assert.throws(() => evaluate(report, { tarAdvisoryDispositions: decidedDispositions({ userQuote: ' ' }) }), (error) => (error.message.match(/awaiting-user-decision:/g) || []).length === prodAcceptedCount, 'accepted-risk 原話空白必擋')
    // 擋 (2) accepted-risk 到期(昨天;相對現在)
    assert.throws(() => evaluate(report, { tarAdvisoryDispositions: decidedDispositions({ expiresOn: dayOffset(-1) }) }), /accepted-risk-expired:https:\/\/github\.com\/advisories\/GHSA-98v3-7xjr-fg83\(expiresOn=/, 'accepted-risk 到期必擋')
    assert.ok(evaluate(report, { tarAdvisoryDispositions: decidedDispositions({ expiresOn: dayOffset(0) }) }).remediatedFindings.includes('tar'), '到期日當天仍放行(today ≤ expiresOn)')
    // 擋 (3) 不在白名單的新的一則(範圍含修補層版本)
    assert.throws(() => evaluate(tarDrift((tar) => { tar.via.push({ ...tar.via[2], source: 1259999, url: `${ADV}GHSA-yyyy-yyyy-yyyy`, range: '<8.0.0' }) })), /not-in-allowlist:https:\/\/github\.com\/advisories\/GHSA-yyyy-yyyy-yyyy\(high <8\.0\.0\)/, '不在白名單的一則必擋')
    // 擋 (4) 白名單內某則:嚴重度改 / 範圍改 / url 換掉;只換了 npm 內部紀錄號 = 同一則、照放行(2026-12-21 GHSA-9239 換號把 main 排程與已發布的 0.1.0-beta.167 全擋住)
    const at = (tar, id) => tar.via.find((entry) => entry.url.endsWith(id))
    assert.throws(() => evaluate(tarDrift((tar) => { at(tar, 'GHSA-gvrf-jx37-rjv5').severity = 'moderate' })), /drifted:https:\/\/github\.com\/advisories\/GHSA-gvrf-jx37-rjv5\(severity=moderate range=/, '白名單內某則嚴重度被改必擋')
    assert.ok(evaluate(tarDrift((tar) => {
      at(tar, 'GHSA-9239-v992-p74f').source = 1251643
      tar.via.sort((left, right) => String(left.source).localeCompare(String(right.source), 'en')) // npm 依紀錄號排 via,換號會換位置
    })).remediatedFindings.includes('tar'), '嚴重度與範圍都沒變、只換了 npm 內部紀錄號 → 照放行')
    assert.throws(() => evaluate(tarDrift((tar) => { Object.assign(at(tar, 'GHSA-9239-v992-p74f'), { source: 1251643, range: '<8.1.0' }) })), /drifted:https:\/\/github\.com\/advisories\/GHSA-9239-v992-p74f\(severity=high range=<8\.1\.0\)/, '範圍改了(換號與否都一樣)必擋並指名')
    assert.throws(() => evaluate(tarDrift((tar) => { at(tar, 'GHSA-gvrf-jx37-rjv5').url = `${ADV}GHSA-xxxx-xxxx-xxxx` })), /not-in-allowlist:https:\/\/github\.com\/advisories\/GHSA-xxxx-xxxx-xxxx/, '白名單內某則 url 被換必擋')
    // 擋 (5) via 是字串(間接)/ 不是 tar 的通報物件
    assert.throws(() => evaluate(tarDrift((tar) => { tar.via.push('minimatch') })), /indirect-via:minimatch/, 'tar 的 via 出現字串必擋')
    assert.throws(() => evaluate(tarDrift((tar) => { at(tar, 'GHSA-mhqm-9wj8-w7r4').name = 'tar-fork' })), /malformed:https:\/\/github\.com\/advisories\/GHSA-mhqm-9wj8-w7r4/, 'via 的套件名不是 tar 必擋')
    // 擋 (6) 節點多一個 / 少修補層那個以外的形狀 / 換位置;effects、isDirect 改
    const notOnNodes = /npm audit tar finding is not on the verified overlay nodes\(/
    assert.throws(() => evaluate(tarDrift((tar) => { tar.nodes = [...tar.nodes, 'node_modules/tar'] })), notOnNodes, 'tar 多一個一般相依節點必擋')
    // 只有修補層那份:round8 範本 mirror 以 `npm@11.19.0 install --package-lock-only` 從零產生的鎖檔實跑形狀(沒記 npm 內建子套件)
    const mirrorShape = tarDrift((tar) => { keepVia(tar, tar.via.filter((entry) => !entry.url.endsWith('GHSA-r292-9mhp-454m')).map((entry) => entry.url.replace(ADV, ''))); tar.nodes = ['node_modules/npm-runtime-tar-patch']; tar.effects = []; tar.isDirect = true })
    assert.equal(mirrorShape.vulnerabilities.tar.via.length, report.vulnerabilities.tar.via.length, 'mirror 形狀 = 夾具全部 tar 通報')
    assert.ok(evaluate(mirrorShape).remediatedFindings.includes('tar'), '只有修補層那份(mirror 實跑形狀)必須放行')
    assert.throws(() => evaluate(tarDrift((tar) => { tar.nodes = ['node_modules/npm-runtime-tar-patch', 'node_modules/npm-runtime-tar-patch'] })), notOnNodes, 'tar 節點重複必擋')
    assert.throws(() => evaluate(tarDrift((tar) => { tar.nodes = ['node_modules/npm-runtime-tar-patch']; tar.isDirect = false })), notOnNodes, 'tar isDirect 與節點不一致必擋')
    assert.throws(() => evaluate(tarDrift((tar) => { tar.effects = ['npm', 'pacote'] })), notOnNodes, 'tar effects 多一項必擋')
    assert.throws(() => evaluate(tarDrift((tar) => { tar.nodes = ['node_modules/npm-runtime-tar-patch']; tar.effects = ['pacote'] })), notOnNodes, '只有修補層那份時 effects 出現 npm 以外的值必擋')
    assert.throws(() => evaluate(tarDrift((tar) => { tar.nodes = ['node_modules/tar', 'node_modules/npm/node_modules/tar'] })), notOnNodes, 'tar 修補層那份換成一般相依那份必擋')
    assert.throws(() => evaluate(tarDrift((tar) => { tar.effects = [] })), notOnNodes, 'tar effects 改必擋')
    assert.throws(() => evaluate(tarDrift((tar) => { tar.isDirect = false })), notOnNodes, 'tar isDirect 改必擋')
    // 擋 (7) 我們的版本不在 finding.range 裡 / 某則範圍連我們兩個版本都不含
    assert.throws(() => evaluate(tarDrift((tar) => { tar.range = '<7.0.0' })), /tar finding range does not cover the tar versions on our nodes/, '我們的版本不在範圍內必擋')
    assert.throws(() => evaluate(tarDrift((tar) => { at(tar, 'GHSA-mhqm-9wj8-w7r4').range = '>=9.0.0' })), /not-our-version:https:\/\/github\.com\/advisories\/GHSA-mhqm-9wj8-w7r4\(>=9\.0\.0\)/, '某則範圍不含我們任何版本必擋')
    // 擋 (8) finding.severity 跟它的通報對不上
    assert.throws(() => evaluate(recountedTarDrift((tar) => { tar.severity = 'moderate' })), /tar finding severity differs from its advisories/, 'tar 嚴重度與通報不符必擋')
    // (9) 2026-12-06(BL-194,0.1.0-beta.161):修補層 7.5.24 真修 ph3c(範圍 >=7.0.0 <7.5.24)。判定依**實際裝上的**修補層版本:
    //   現行 7.5.24 → ph3c 與 r292 同屬「修補層已修」,不需白名單;
    //   歷史釘版 7.5.22(下游 160 → 161 後仍裝著)→ ph3c 打得到,只靠 TAR_HISTORICAL_OVERLAY_ADVISORY_DISPOSITIONS['7.5.22'] 那一列放行;
    //   兩者都不是 → 不判(uncertified-overlay / 整筆擋)。
    const ph3c = at(report.vulnerabilities.tar, 'GHSA-ph3c-p786-j4rp')
    assert.equal(ph3c.range, '>=7.0.0 <7.5.24')
    assert.equal(metavulnerabilityRangeCovers(ph3c.range, NPM_RUNTIME_SECONDARY_OVERLAY_VERSION), false)
    assert.equal(judgeTarAdvisory(ph3c, { today: dayOffset(0), dispositions: [] }), null, 'ph3c 不含現行修補層 7.5.24 = 修補層已修,不需白名單')
    assert.ok(!TAR_ADVISORY_DISPOSITIONS.some((entry) => entry.url.endsWith('GHSA-ph3c-p786-j4rp')), 'ph3c 必須移出本版逐則清單(否則共用安裝驗證的對照組 (a)〔原發布後對照組 (f)〕拿掉它也不會紅)')
    // 純函式:r292(<=7.5.20)不含修補層版本,原裝版本是它打得到的 7.5.19 時 = 修補層已修(現行 npm 內建 7.5.22 的那一面在下面「BL-582」段)
    assert.equal(judgeTarAdvisory(R292, { today: dayOffset(0), dispositions: [], replacedVersion: '7.5.19' }), null, 'r292 不含修補層版本 = 修補層已修,不需白名單')
    assert.match(judgeTarAdvisory(ph3c, { today: dayOffset(0), overlayVersion: '7.5.22' }), /^not-in-allowlist:https:\/\/github\.com\/advisories\/GHSA-ph3c-p786-j4rp/, '歷史釘版 7.5.22 上 ph3c 打得到:只給本版清單必擋')
    assert.equal(judgeTarAdvisory(ph3c, { today: TAR_HISTORICAL_OVERLAY_ADVISORY_DISPOSITIONS['7.5.22'][0].expiresOn, overlayVersion: '7.5.22', dispositions: tarAdvisoryDispositionsFor('7.5.22') }), null, '歷史釘版 7.5.22 + 歷史列:到期日當天放行')
    assert.match(judgeTarAdvisory(ph3c, { today: dayOffset(0), overlayVersion: '7.5.21', dispositions: tarAdvisoryDispositionsFor('7.5.21') }), /^uncertified-overlay:/, '不認得的修補層版本不判')
    assert.deepEqual(tarAdvisoryDispositionsFor(NPM_RUNTIME_SECONDARY_OVERLAY_VERSION), [...TAR_ADVISORY_DISPOSITIONS], '現行修補層只用本版清單')
    // 整條 evaluator:依 receipt 的 secondaryVersion 判(兩面 + 不一致 / 不認得 fail closed)
    const historicalReceipt = (tarVersion, closureVersion = tarVersion) => ({
      ...installedOverlayReceipt,
      secondaryVersion: tarVersion,
      auditClosure: installedOverlayReceipt.auditClosure.map((record) => (record.name === 'tar' ? { ...record, version: closureVersion } : record)),
    })
    const historicalNow = new Date(`${TAR_HISTORICAL_OVERLAY_ADVISORY_DISPOSITIONS['7.5.22'][0].expiresOn}T12:00:00Z`)
    assert.ok(evaluate(report, { installedOverlayReceipt: historicalReceipt('7.5.22'), tarAdvisoryDispositions: TAR_ADVISORY_DISPOSITIONS, now: historicalNow }).remediatedFindings.includes('tar'), '裝著歷史釘版 7.5.22(下游 160 → 161 後)必須放行')
    assert.throws(() => evaluate(report, { installedOverlayReceipt: historicalReceipt('7.5.22'), tarAdvisoryDispositions: TAR_ADVISORY_DISPOSITIONS, tarHistoricalAdvisoryDispositions: {}, now: historicalNow }), (error) => (error.message.match(/not-in-allowlist:/g) || []).length === 1 && /not-in-allowlist:https:\/\/github\.com\/advisories\/GHSA-ph3c-p786-j4rp/.test(error.message), '對照:拿掉歷史列,裝著 7.5.22 必擋且只指名 ph3c')
    assert.throws(() => evaluate(report, { installedOverlayReceipt: historicalReceipt('7.5.21') }), /cannot be judged without the verified installed tar overlay version/, '不認得的修補層版本必擋')
    assert.throws(() => evaluate(report, { installedOverlayReceipt: historicalReceipt(NPM_RUNTIME_SECONDARY_OVERLAY_VERSION, '7.5.22') }), /cannot be judged without the verified installed tar overlay version/, 'receipt 的 secondaryVersion 與磁碟閉包不一致必擋')
    assert.throws(() => evaluate(report, { installedOverlayReceipt: { ...installedOverlayReceipt, secondaryVersion: undefined } }), /cannot be judged without the verified installed tar overlay version/, 'receipt 缺 secondaryVersion 必擋')
    // (10) 共用安裝驗證對照組 (a) 的前提(registry-install-verification.mjs selectAdvisoryControlRows,0.1.0-beta.166 以前發布後讀回的 (f) 同一支;BL-194 第二步選「升版時拿掉」):
    //   本版清單每一列在現行修補層上都必須仍會被報出 —— 夾具 = 真實稽核形狀(2026-12-06 以治理版 npm 對 7.5.24 鎖檔實跑,同 22 則);
    //   歷史列只對它的歷史版本會被報出、對現行版不會。修補層再升版時,範圍不含新版本的列沒移走 → 這格紅並指名。
    for (const entry of TAR_ADVISORY_DISPOSITIONS) {
      const via = report.vulnerabilities.tar.via.find((candidate) => candidate.url === entry.url)
      assert.ok(via, `${entry.url}:夾具 tar via 必須有本版清單的每一列`)
      assert.equal(metavulnerabilityRangeCovers(via.range, NPM_RUNTIME_SECONDARY_OVERLAY_VERSION), true, `${entry.url}(${via.range})在現行修補層 ${NPM_RUNTIME_SECONDARY_OVERLAY_VERSION} 上不再被報出 → 移到 TAR_HISTORICAL_OVERLAY_ADVISORY_DISPOSITIONS`)
    }
    for (const [historicalVersion, rows] of Object.entries(TAR_HISTORICAL_OVERLAY_ADVISORY_DISPOSITIONS)) {
      assert.ok(NPM_RUNTIME_SECONDARY_OVERLAY_ACCEPTED_VERSIONS.includes(historicalVersion) && historicalVersion !== NPM_RUNTIME_SECONDARY_OVERLAY_VERSION, `歷史列的鍵 ${historicalVersion} 必須是 runtime 仍接受的歷史釘版`)
      for (const entry of rows) {
        const via = report.vulnerabilities.tar.via.find((candidate) => candidate.url === entry.url)
        assert.ok(via && metavulnerabilityRangeCovers(via.range, historicalVersion) && !metavulnerabilityRangeCovers(via.range, NPM_RUNTIME_SECONDARY_OVERLAY_VERSION), `${entry.url}:歷史列必須只對 ${historicalVersion} 被報出`)
        assert.ok(entry.disposition === 'accepted-risk' && entry.userQuote.trim() && /^\d{4}-\d{2}-\d{2}$/.test(entry.expiresOn), `${entry.url}:歷史列照舊要有 user 原話與到期日`)
      }
    }
    // 對照組:把一則已修的範圍放回本版清單 = 「列還在、卻不再被報出」,上一段必須抓到
    assert.equal(metavulnerabilityRangeCovers(ph3c.range, NPM_RUNTIME_SECONDARY_OVERLAY_VERSION), false, '對照:ph3c 若留在本版清單,上一段會在它身上紅')
    // 白名單本身的形狀:accepted-risk 都有到期日、user 原話與出處;exposure-0 都有證據
    for (const entry of TAR_ADVISORY_DISPOSITIONS) {
      assert.ok(['exposure-0', 'accepted-risk'].includes(entry.disposition) && entry.evidence && entry.mechanism, `${entry.url} 白名單列欄位不全`)
      if (entry.disposition === 'accepted-risk') assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(entry.expiresOn) && entry.userQuote.trim() && entry.quoteSource, `${entry.url} accepted-risk 必須有到期日、user 原話與出處`)
    }
  }
  // 認列清單 = 上限(2026-12-22):每一個 npm 內建套件都跑同一組兩面對照。撤掉一則(不論哪一則)/ 換號 / 換位置 / 整筆 range 變 → 放行;
  // 多一則 / 換一則 / 改內容 / 換節點 / 嚴重度升 / 影響範圍變大 / 重複 / 一則不剩 / 沒有 range → 擋。每一格只動一個條件(M32:
  // 判式裡任一條被拿掉,下面都有一格會紅);只比名字、只比網址或只數則數的寫法也過不了。
  {
    const recountSeverity = (value) => {
      for (const key of ['low', 'moderate', 'high', 'critical']) value.metadata.vulnerabilities[key] = Object.values(value.vulnerabilities).filter((entry) => entry.severity === key).length
      return value
    }
    const RANK = ['info', 'low', 'moderate', 'high', 'critical']
    const highestOf = (finding) => RANK[Math.max(...finding.via.map((via) => RANK.indexOf(via.severity)))]
    for (const name of ['brace-expansion', 'ip-address', 'undici', 'http-cache-semantics', 'postcss-selector-parser']) {
      const drift = (fn) => { const value = structuredClone(report); fn(value.vulnerabilities[name], value.vulnerabilities); return recountSeverity(value) }
      const run = (value) => evaluate(value, { exitStatus: value.metadata.vulnerabilities.high > 0 ? 1 : 0 })
      const allowed = (value, why) => assert.ok(run(value).remediatedFindings.includes(name), `${name}:${why}`)
      const blocked = (fn, pattern, why) => assert.throws(() => run(drift(fn)), new RegExp(`npm audit ${name} finding ${pattern}`), `${name}:${why}必擋`)
      const onNode = 'is not on the npm-bundled '
      const count = report.vulnerabilities[name].via.length
      for (let index = 0; count > 1 && index < count; index += 1) {
        const withdrawn = drift((finding) => { finding.via.splice(index, 1); finding.severity = highestOf(finding); finding.range = '<=99.0.0' })
        // low / 沒有 high 或 moderate 的發現本來就不進逐則判(evaluator 只看 critical / high / moderate)
        if (['high', 'moderate'].includes(withdrawn.vulnerabilities[name].severity)) allowed(withdrawn, `上游撤回第 ${index + 1} 則 → 放行`)
      }
      if (count > 1) allowed(drift((finding) => { finding.via = [finding.via.find((via) => via.severity === highestOf(finding))] }), '撤回到只剩一則 → 放行')
      allowed(drift((finding) => { finding.via.reverse(); finding.via.forEach((via, index) => { via.source = 1300000 + index }) }), '全部換號、換位置 → 放行')
      allowed(drift((finding) => { finding.range = '<=99.0.0' }), '整筆 range 由通報與版本清單算出,變了 → 放行')
      const unseen = 'https://github.com/advisories/GHSA-zzzz-zzzz-zzzz'
      blocked((finding) => { finding.via.push({ ...finding.via[0], source: 1300099, url: unseen }) }, `has advisories that are not verified:not-in-allowlist:${unseen}\\(`, '多一則沒見過的(範圍、嚴重度都一樣)')
      blocked((finding) => { finding.via.at(-1).url = unseen }, `has advisories that are not verified:not-in-allowlist:${unseen}\\(`, '則數相同、其中一則換成沒見過的')
      blocked((finding) => { finding.via[0].range = '<98.0.0' }, 'has advisories that are not verified:drifted:https://github\\.com/advisories/GHSA-[a-z0-9-]+\\(severity=[a-z]+ range=<98\\.0\\.0\\)', '某一則改了範圍')
      if (count > 1) blocked((finding) => { finding.via.pop(); finding.via[0].range = '<98.0.0' }, 'has advisories that are not verified:drifted:', '撤回一則、另一則改了範圍')
      blocked((finding) => { finding.via[0].severity = finding.via[0].severity === 'high' ? 'moderate' : 'high'; finding.severity = highestOf(finding) }, 'has advisories that are not verified:drifted:', '某一則改了嚴重度')
      blocked((finding) => { finding.via[0].name = `${name}-fork` }, 'has advisories that are not verified:malformed:', '通報講的不是這個套件')
      blocked((finding) => { finding.via.push('semver') }, 'has advisories that are not verified:indirect-via:semver', '多一條沒認列的經由')
      blocked((finding) => { finding.severity = finding.severity === 'high' ? 'moderate' : 'high' }, 'severity differs from its advisories', '整筆嚴重度跟它的通報對不上')
      blocked((finding) => { finding.via.push({ ...finding.via[0], source: 1300098 }) }, onNode, '同一則重複出現')
      blocked((finding) => { finding.via = [] }, onNode, '一則都沒有卻仍報這個套件')
      blocked((finding) => { finding.range = '' }, onNode, 'range 空字串(npm 沒拿到版本清單)')
      blocked((finding) => { finding.nodes = [`node_modules/${name}`] }, onNode, '落在專案自己的相依')
      blocked((finding) => { finding.nodes.push(`node_modules/${name}`) }, onNode, '多一個專案自己的節點')
      blocked((finding) => { finding.isDirect = true }, onNode, '變成直接相依')
      blocked((finding) => { finding.effects = ['npm'] }, onNode, '多出受影響的上層套件')
    }
  }
  // 2026-10-27 對照組:專案自己的相依(不在 npm 內建樹)沒有認列這條路 —— 只能真的升版。下面三筆是 10-27 本機以
  // 治理版 npm 11.19.0 對 a6390356 的鎖檔跑出的真實形狀(storybook / @storybook/core critical、zod high、fast-uri moderate);
  // 加進任一筆,判定必紅且指名套件。這是「升版才是修法」的機械證明,不是名單。
  {
    const projectFindings = {
      storybook: {
        name: 'storybook', severity: 'critical', isDirect: true,
        via: ['@storybook/core',
          { source: 1242755, name: 'storybook', dependency: 'storybook', url: 'https://github.com/advisories/GHSA-f2ph-cmg5-wxc8', severity: 'critical', range: '>=8.0.0 <8.6.19' },
          { source: 1242876, name: 'storybook', dependency: 'storybook', url: 'https://github.com/advisories/GHSA-px85-f4q5-jh77', severity: 'high', range: '>=8.0.0 <8.6.19' }],
        effects: [], range: '8.0.0 - 8.6.18', nodes: ['node_modules/storybook'],
      },
      zod: {
        name: 'zod', severity: 'high', isDirect: false,
        via: [{ source: 1243066, name: 'zod', dependency: 'zod', url: 'https://github.com/advisories/GHSA-mrhx-c7xc-m3w5', severity: 'high', range: '<4.6.6' }],
        effects: [], range: '<4.6.6', nodes: ['node_modules/zod'],
      },
      'fast-uri': {
        name: 'fast-uri', severity: 'moderate', isDirect: false,
        via: [
          { source: 1243098, name: 'fast-uri', dependency: 'fast-uri', url: 'https://github.com/advisories/GHSA-w74x-v6f9-j3xg', severity: 'moderate', range: '>=3.0.0 <3.1.9' },
          { source: 1243101, name: 'fast-uri', dependency: 'fast-uri', url: 'https://github.com/advisories/GHSA-xhq7-xmqj-769h', severity: 'low', range: '>=3.0.0 <3.1.9' },
          { source: 1243104, name: 'fast-uri', dependency: 'fast-uri', url: 'https://github.com/advisories/GHSA-wjr9-j795-jxcr', severity: 'moderate', range: '>=3.1.3 <3.1.9' },
          { source: 1243107, name: 'fast-uri', dependency: 'fast-uri', url: 'https://github.com/advisories/GHSA-333x-w4r6-6crp', severity: 'low', range: '>=3.0.0 <3.1.9' },
        ],
        effects: [], range: '3.0.0 - 3.1.8', nodes: ['node_modules/fast-uri'],
      },
    }
    for (const [name, projectFinding] of Object.entries(projectFindings)) {
      const withProject = structuredClone(report)
      withProject.vulnerabilities[name] = structuredClone(projectFinding)
      withProject.metadata.vulnerabilities[projectFinding.severity] += 1
      withProject.metadata.vulnerabilities.total += 1
      const expected = projectFinding.severity === 'critical'
        ? new RegExp(`unremediated critical finding:${name}$`)
        : new RegExp(`unremediated high/moderate finding:${name}\\(`)
      assert.throws(() => evaluate(withProject), expected, `${name}:專案相依的通報不可被認列,必紅並指名`)
    }
  }
  // 2026-11-05:上游 10-30 發 GHSA-g3hv-75wg-m249(minimatch)/ GHSA-3g3m-2fjr-6pw4(glob)之後,認列 npm 內建的 minimatch / glob
  // 兩個根與只經它們受影響的內建套件;PR #169 2a051b59 那輪每個 job 都死在「…unremediated high/moderate finding:@eslint/config-array(…)」
  // —— 那一筆(根樹)必須照舊紅,認列只給 npm 內建樹。
  // 2026-12-01(DS PR #185 全紅):上游 11-30T15:53Z 把 GHSA-3g3m 拆段(13 線修在 13.0.7)、12-01T01:39Z 新發 GHSA-qxr8-q827-836c(>=13.0.5 <=14.0.5,
  // 只修在 14.0.6)之後,治理版 npm 11.19.0 對本 commit 鎖檔(根樹 glob / minimatch 已 overrides 到 14.0.6 / 11.0.9)以
  // `npm audit --json --package-lock-only` 跑出的真實形狀:內建 glob 帶兩則 + 經 minimatch、16 個只經兩個根受影響的內建套件、
  // npm 那筆 via 14 個名字且 range `*`。下面的表格逐字取自那份報告。
  {
    const closureTable = [ // [name, range, via, effects] —— 12-01 實測,順序 = npm audit 回傳順序
      ['@npmcli/arborist', '>=6.2.6', ['@npmcli/map-workspaces', '@npmcli/metavuln-calculator', 'minimatch', 'pacote'], ['libnpmdiff', 'libnpmexec', 'libnpmfund', 'libnpmpack', 'npm']],
      ['@npmcli/config', '9.0.0 - 11.0.0-pre.3', ['@npmcli/map-workspaces'], ['npm']],
      ['@npmcli/map-workspaces', '3.0.3 - 6.0.0', ['minimatch'], ['@npmcli/arborist', '@npmcli/config', 'npm']],
      ['@npmcli/metavuln-calculator', '8.0.0 - 9.0.3', ['pacote'], ['@npmcli/arborist', 'npm']],
      ['@sigstore/tuf', '<=4.0.2', ['tuf-js'], ['npm', 'sigstore']],
      ['@tufjs/models', '1.0.1 - 5.0.2', ['minimatch'], ['tuf-js']],
      ['ignore-walk', '6.0.2 - 9.0.0', ['minimatch'], ['npm-packlist']],
      ['libnpmdiff', '>=5.0.14', ['@npmcli/arborist', 'minimatch', 'pacote'], ['npm']],
      ['libnpmexec', '>=5.0.14', ['@npmcli/arborist', 'pacote'], ['npm']],
      ['libnpmfund', '>=4.0.14', ['@npmcli/arborist'], ['npm']],
      ['libnpmpack', '>=5.0.14', ['@npmcli/arborist', 'pacote'], ['npm']],
      ['libnpmpublish', '9.0.0-pre.0 - 11.2.1', ['sigstore'], ['npm']],
      ['npm-packlist', '8.0.1 - 10.0.4', ['ignore-walk'], ['pacote']],
      ['pacote', '17.0.2 - 21.5.3', ['npm-packlist', 'sigstore'], ['@npmcli/arborist', '@npmcli/metavuln-calculator', 'libnpmdiff', 'libnpmexec', 'libnpmpack', 'npm']],
      ['sigstore', '1.6.0 - 4.1.1', ['@sigstore/tuf'], ['libnpmpublish', 'pacote']],
      ['tuf-js', '1.1.2 - 6.0.2', ['@tufjs/models'], ['@sigstore/tuf']],
    ]
    // glob 的經過(12-05 加發 GHSA-c6wh、12-21 撤回)→ governance/planning/2026-12-22-npm-bundled-advisories-evidence.md「glob」
    const globAdvisories = [
      { source: 1250742, name: 'glob', dependency: 'glob', title: 'fixture title is non-authoritative', url: 'https://github.com/advisories/GHSA-3g3m-2fjr-6pw4', severity: 'moderate', range: '>=9.0.0 <13.0.7' },
      { source: 1250818, name: 'glob', dependency: 'glob', title: 'fixture title is non-authoritative', url: 'https://github.com/advisories/GHSA-qxr8-q827-836c', severity: 'moderate', range: '>=13.0.5 <=14.0.5' },
    ]
    // 2026-12-21 上游撤回的那一則:仍在上限清單裡,撤回或再出現都不擋(兩面都在下面)
    const withdrawnGlobAdvisory = { source: 1251594, name: 'glob', dependency: 'glob', title: 'fixture title is non-authoritative', url: 'https://github.com/advisories/GHSA-c6wh-w8c3-cv3g', severity: 'moderate', range: '<=14.0.5' }
    const minimatchAdvisory = { source: 1244623, name: 'minimatch', dependency: 'minimatch', title: 'fixture title is non-authoritative', url: 'https://github.com/advisories/GHSA-g3hv-75wg-m249', severity: 'moderate', range: '>=7.0.0 <11.0.1' }
    // 2026-12-02:上游 12-01T18:06Z 加發 GHSA-c859-jr93-m5j4(escape() 的輸出比對到的比字面多或少),npm 內建 10.2.5 落在範圍裡
    const minimatchEscapeAdvisory = { source: 1251034, name: 'minimatch', dependency: 'minimatch', title: 'fixture title is non-authoritative', url: 'https://github.com/advisories/GHSA-c859-jr93-m5j4', severity: 'moderate', range: '>=7.4.0 <=11.0.7' }
    const npmVia = ['@npmcli/arborist', '@npmcli/config', '@npmcli/map-workspaces', '@npmcli/metavuln-calculator', '@sigstore/tuf', 'glob',
      'libnpmdiff', 'libnpmexec', 'libnpmfund', 'libnpmpack', 'libnpmpublish', 'minimatch', 'pacote', 'tar']
    const recount = (value) => {
      const counts = { info: 0, low: 0, moderate: 0, high: 0, critical: 0 }
      for (const entry of Object.values(value.vulnerabilities)) counts[entry.severity] += 1
      value.metadata.vulnerabilities = { ...counts, total: Object.keys(value.vulnerabilities).length }
      return value
    }
    const withGlobClosure = structuredClone(report)
    withGlobClosure.vulnerabilities.glob = {
      name: 'glob', severity: 'moderate', isDirect: false, via: [...structuredClone(globAdvisories), 'minimatch'],
      effects: ['npm'], range: '9.0.0 - 14.0.5',
      nodes: ['node_modules/npm/node_modules/glob'], fixAvailable: { name: 'npm', version: '9.6.2', isSemVerMajor: true },
    }
    withGlobClosure.vulnerabilities.minimatch = {
      name: 'minimatch', severity: 'moderate', isDirect: false, via: [structuredClone(minimatchAdvisory), structuredClone(minimatchEscapeAdvisory)],
      effects: ['@npmcli/arborist', '@npmcli/map-workspaces', '@tufjs/models', 'glob', 'ignore-walk', 'libnpmdiff', 'npm'], range: '7.0.0 - 11.0.7',
      nodes: ['node_modules/npm/node_modules/minimatch'], fixAvailable: { name: 'npm', version: '9.6.2', isSemVerMajor: true },
    }
    for (const [name, range, via, effects] of closureTable) {
      withGlobClosure.vulnerabilities[name] = {
        name, severity: 'moderate', isDirect: false, via, effects, range,
        nodes: [`node_modules/npm/node_modules/${name}`], fixAvailable: { name: 'npm', version: '9.6.2', isSemVerMajor: true },
      }
    }
    withGlobClosure.vulnerabilities.npm.via = [...npmVia]
    withGlobClosure.vulnerabilities.npm.range = '*'
    recount(withGlobClosure)
    const expectedNames = [...Object.keys(report.vulnerabilities), 'glob', 'minimatch', ...closureTable.map(([name]) => name)]
    assert.deepEqual(
      [...evaluate(withGlobClosure).remediatedFindings].sort(),
      [...new Set(expectedNames)].sort(),
      '12-05 真實形狀(根樹已升版,只剩 npm 內建樹)必須放行',
    )
    const closureMessage = (name, pattern) => new RegExp(`npm audit ${name.replace(/[/@.-]/g, '\\$&')} finding ${pattern}`)
    const mutate = (fn) => { const value = structuredClone(withGlobClosure); fn(value.vulnerabilities); return recount(value) }

    // 認列必須綁已驗過的修補層收據:同一份真實形狀,收據與執行環境的修補層對不上 → 整份不放行(不會只看形狀)。
    assert.throws(() => evaluate(withGlobClosure, {
      installedOverlayReceipt: { ...installedOverlayReceipt, identityDigest: 'd'.repeat(64) },
    }), /matching runtime and installed-tree receipts/, '真實形狀 + 修補層收據對不上必紅')
    assert.throws(() => evaluate(withGlobClosure, {
      installedOverlayReceipt: { ...installedOverlayReceipt, status: 'applied' },
    }), /matching runtime and installed-tree receipts/, '真實形狀 + 安裝樹修補層沒驗過必紅')

    // glob 兩面對照:內容改了 → 擋並指名那一則;撤回、再出現 → 放行。
    // (a) GHSA-3g3m 改版前的內容(>=9.0.0 <=14.0.1)= 內容跟認列的不同。
    assert.throws(() => evaluate(mutate((v) => {
      v.glob.via = [{ ...globAdvisories[0], source: 1244013, range: '>=9.0.0 <=14.0.1' }, 'minimatch']
      v.glob.range = '9.0.0 - 14.0.1'
    })), /npm audit glob finding has advisories that are not verified:drifted:https:\/\/github\.com\/advisories\/GHSA-3g3m-2fjr-6pw4\(/, 'glob 某一則的範圍跟認列的不同必擋')
    // (b) 認列的三則:全在、撤回任一則、只剩一則、自己的通報全撤回只剩經 minimatch → 照放行。
    //     「兩則 + 經 minimatch、range 9.0.0 - 14.0.5」= 2026-12-21 已發布的 0.1.0-beta.167 全新 setup:all 停下來的真實形狀(上面 withGlobClosure 本身)。
    const threeGlobAdvisories = [...globAdvisories, withdrawnGlobAdvisory]
    for (const [why, via, range] of [
      ['三則全在(12-05 到 12-21 的形狀)', threeGlobAdvisories, '<=14.0.5'],
      ...threeGlobAdvisories.map((advisory) => [`撤回 ${advisory.url.slice(-19)}`, threeGlobAdvisories.filter((entry) => entry !== advisory), '9.0.0 - 14.0.5']),
      ...threeGlobAdvisories.map((advisory) => [`只剩 ${advisory.url.slice(-19)}`, [advisory], advisory.range]),
      ['自己的通報全撤回、只經 minimatch', [], '9.0.0 - 13.0.6'],
    ]) assert.ok(evaluate(mutate((v) => { Object.assign(v.glob, { via: [...structuredClone(via), 'minimatch'], range }) })).remediatedFindings.includes('glob'), `glob ${why} → 照放行`)
    // 訊息帶出實際形狀(range / 節點 / effects / 每一則網址),擋下時不必在本機重建同一棵樹。
    assert.throws(() => evaluate(mutate((v) => {
      v.glob.via = [{ ...globAdvisories[0], range: '>=9.0.0 <13.0.8' }, 'minimatch']
      v.glob.range = '9.0.0 - 13.0.7'
    })), (error) => error.message.includes('npm audit glob finding has advisories that are not verified:drifted:https://github.com/advisories/GHSA-3g3m-2fjr-6pw4(severity=moderate range=>=9.0.0 <13.0.8)(severity=moderate range=9.0.0 - 13.0.7 nodes=node_modules/npm/node_modules/glob effects=npm via=https://github.com/advisories/GHSA-3g3m-2fjr-6pw4|minimatch)'),
    'glob 撤回一則、剩下那則改了範圍必紅(訊息逐欄指名)')
    // (c) 沒見過的第三則通報(同範圍、同嚴重度,只有 via 多一則)→ 必紅。
    assert.throws(() => evaluate(mutate((v) => {
      v.glob.via = [...structuredClone(globAdvisories), { ...globAdvisories[1], source: 1250999, url: 'https://github.com/advisories/GHSA-zzzz-zzzz-zzzz' }, 'minimatch']
    })), /npm audit glob finding has advisories that are not verified:not-in-allowlist:https:\/\/github\.com\/advisories\/GHSA-zzzz-zzzz-zzzz\(/, 'glob 多一則沒見過的通報必紅')
    // (d) 某一則自己的範圍改寫 → 擋;整筆 range 變(由通報與版本清單算出)→ 放行;c6wh 帶著改過的範圍回來 → 擋。
    assert.throws(() => evaluate(mutate((v) => {
      v.glob.via[1].range = '>=13.0.5 <14.0.6'
    })), /npm audit glob finding has advisories that are not verified:drifted:https:\/\/github\.com\/advisories\/GHSA-qxr8-q827-836c\(/, 'GHSA-qxr8 範圍改寫必紅')
    assert.ok(evaluate(mutate((v) => {
      v.glob.range = '9.0.0 - 14.0.6'
    })).remediatedFindings.includes('glob'), 'glob 整筆 range 變、每一則都沒變 → 照放行')
    assert.throws(() => evaluate(mutate((v) => {
      v.glob.via = [...structuredClone(globAdvisories), { ...withdrawnGlobAdvisory, range: '<=14.0.6' }, 'minimatch']
    })), /npm audit glob finding has advisories that are not verified:drifted:https:\/\/github\.com\/advisories\/GHSA-c6wh-w8c3-cv3g\(/, 'c6wh 帶著改過的範圍回來必擋')
    assert.throws(() => evaluate(mutate((v) => { v.glob.severity = 'high' })), /npm audit glob finding severity differs from its advisories/, 'glob 整筆嚴重度升、沒有一則通報說得出來必擋')
    // 2026-12-30:GHSA-ph72 公告庫各節點回的不一樣 → 有這則、沒這則(上面各案)兩種都放行;內容改了、或出現在 npm 以外照擋。
    const optionGlobAdvisory = { source: 1255212, name: 'glob', dependency: 'glob', title: 'fixture title is non-authoritative', url: 'https://github.com/advisories/GHSA-ph72-6qx5-m2gq', severity: 'moderate', range: '>=10.4.0 <=15.0.4' }
    const withOption = (v, advisory = optionGlobAdvisory) => {
      v.glob.via = [...structuredClone(globAdvisories), { ...advisory }, 'minimatch']
      v.glob.range = '9.0.0 - 15.0.4'
      v.glob.effects = ['cacache', 'npm']
      v.cacache = { name: 'cacache', severity: 'moderate', isDirect: false, via: ['glob'], effects: ['npm'], range: '*', nodes: ['node_modules/npm/node_modules/cacache'] }
      v.npm.via = [...npmVia, 'cacache']
    }
    assert.ok(evaluate(mutate((v) => withOption(v))).remediatedFindings.includes('cacache'), 'GHSA-ph72 在 npm 內建樹上(含經由它的 cacache)→ 放行')
    assert.throws(() => evaluate(mutate((v) => withOption(v, { ...optionGlobAdvisory, range: '>=10.4.0 <=15.0.5' }))),
      /npm audit glob finding has advisories that are not verified:drifted:https:\/\/github\.com\/advisories\/GHSA-ph72-6qx5-m2gq\(/, 'GHSA-ph72 範圍改寫必紅')
    assert.throws(() => evaluate(mutate((v) => { withOption(v); v.glob.nodes = ['node_modules/glob', 'node_modules/npm/node_modules/glob'] })),
      /npm audit glob finding is not on the npm-bundled glob node\(/, 'GHSA-ph72 打到專案自己的 glob 必紅')
    assert.throws(() => evaluate(mutate((v) => { withOption(v); v.cacache.nodes = ['node_modules/cacache'] })),
      /npm audit cacache finding is not on the npm-bundled cacache node\(/, '經由 glob 的套件出現在 npm 以外必紅')

    // 2026-12-31:GHSA-w4g8 同一種判法 —— npm 內建那一份放行,範圍改寫、打到專案自己的 glob 都照擋。
    const childrenGlobAdvisory = { ...optionGlobAdvisory, source: 1255221, url: 'https://github.com/advisories/GHSA-w4g8-mp59-hhc3', severity: 'low', range: '>=9.2.0 <15.0.14' }
    const withChildren = (v, advisory = childrenGlobAdvisory) => { withOption(v); v.glob.via.splice(-1, 0, { ...advisory }); v.glob.range = '9.0.0 - 15.0.13' }
    assert.ok(evaluate(mutate((v) => withChildren(v))).remediatedFindings.includes('glob'), 'GHSA-w4g8 在 npm 內建樹上 → 放行')
    assert.throws(() => evaluate(mutate((v) => withChildren(v, { ...childrenGlobAdvisory, range: '>=9.2.0 <15.0.15' }))),
      /npm audit glob finding has advisories that are not verified:drifted:https:\/\/github\.com\/advisories\/GHSA-w4g8-mp59-hhc3\(/, 'GHSA-w4g8 範圍改寫必紅')
    assert.throws(() => evaluate(mutate((v) => { withChildren(v); v.glob.nodes = ['node_modules/glob', 'node_modules/npm/node_modules/glob'] })),
      /npm audit glob finding is not on the npm-bundled glob node\(/, 'GHSA-w4g8 打到專案自己的 glob 必紅')

    // 修前的 minimatch(c3ed2c36d 鎖檔,根樹 11.0.9 被 GHSA-3924-r96c-gp9w 打到;12-05 實跑逐字):根樹 + 內建兩個節點、三則 → 必紅,只能真升版。
    assert.throws(() => evaluate(mutate((v) => {
      v.minimatch.nodes = ['node_modules/minimatch', 'node_modules/npm/node_modules/minimatch']
      v.minimatch.via = [...v.minimatch.via, { source: 1251593, name: 'minimatch', dependency: 'minimatch', title: 'fixture title is non-authoritative', url: 'https://github.com/advisories/GHSA-3924-r96c-gp9w', severity: 'low', range: '>=11.0.6 <=11.0.9' }]
      v.minimatch.range = '7.0.0 - 11.0.9'
    })), /npm audit minimatch finding is not on the npm-bundled minimatch node\(severity=moderate range=7\.0\.0 - 11\.0\.9 nodes=node_modules\/minimatch\|node_modules\/npm\/node_modules\/minimatch /, 'minimatch 12-05 修前形狀(根樹 11.0.9 帶 GHSA-3924)必紅')

    // 根樹那筆(CI 2a051b59 逐字):專案自己的相依不可認列 —— 必紅並指名。
    assert.throws(() => evaluate(mutate((v) => {
      v['@eslint/config-array'] = { name: '@eslint/config-array', severity: 'moderate', isDirect: false, via: ['minimatch'], effects: ['eslint'], range: '>=0.23.0', nodes: ['node_modules/@eslint/config-array'] }
    })), /unremediated high\/moderate finding:@eslint\/config-array\(severity=moderate range=>=0\.23\.0 nodes=node_modules\/@eslint\/config-array effects=eslint via=minimatch\)/, '根樹 @eslint/config-array 必紅(與 CI 訊息逐字相同)')
    assert.throws(() => evaluate(mutate((v) => {
      v.vite = { name: 'vite', severity: 'moderate', isDirect: true, via: [{ source: 1243858, name: 'vite', dependency: 'vite', url: 'https://github.com/advisories/GHSA-8g5g-mxqh-grgj', severity: 'moderate', range: '=6.4.4' }], effects: [], range: '6.4.4', nodes: ['node_modules/vite'] }
    })), /unremediated high\/moderate finding:vite\(/, 'vite 6.4.4(GHSA-8g5g-mxqh-grgj)只能升版,必紅')
    // 修前的 minimatch:根樹 + 內建兩個節點 → 必紅(overrides 被拿掉就是這個形狀)。
    assert.throws(() => evaluate(mutate((v) => {
      v.minimatch.nodes = ['node_modules/minimatch', 'node_modules/npm/node_modules/minimatch']
    })), /npm audit minimatch finding is not on the npm-bundled minimatch node\(/, 'minimatch 多出根樹節點必紅')
    assert.throws(() => evaluate(mutate((v) => {
      v.minimatch.effects = [...v.minimatch.effects, 'eslint']
    })), /npm audit minimatch finding is not on the npm-bundled minimatch node\(/, 'minimatch 的影響範圍離開 npm 內建樹必紅')
    assert.throws(() => evaluate(mutate((v) => {
      v.minimatch.via = [...v.minimatch.via, { ...minimatchAdvisory, source: 1249999, url: 'https://github.com/advisories/GHSA-xxxx-xxxx-xxxx' }]
    })), /npm audit minimatch finding has advisories that are not verified:not-in-allowlist:https:\/\/github\.com\/advisories\/GHSA-xxxx-xxxx-xxxx\(/, 'minimatch 多一則通報必紅')
    assert.ok(evaluate(mutate((v) => {
      v.minimatch.range = '7.0.0 - 11.0.1'
    })).remediatedFindings.includes('minimatch'), 'minimatch 整筆 range 變、每一則都沒變 → 照放行')
    // 2026-12-02 規格核對補格:嚴重度、isDirect 各自走樣必紅(mutate 會重算 metadata,紅的原因只能是 minimatch 那筆)。
    assert.throws(() => evaluate(mutate((v) => {
      v.minimatch.severity = 'high'
    })), /npm audit minimatch finding severity differs from its advisories\(severity=high /, 'minimatch 嚴重度不是 moderate 必紅')
    assert.throws(() => evaluate(mutate((v) => {
      v.minimatch.isDirect = true
    })), /npm audit minimatch finding is not on the npm-bundled minimatch node\(/, 'minimatch isDirect=true 必紅')
    // 上游撤回其中一則、或換號換了位置 → 照放行;兩則重複同一則 → 必紅(evaluator 若只比名字 / 只數則數,這一格會紅)
    for (const [why, via, range] of [
      ['撤回 GHSA-c859', [minimatchAdvisory], '7.0.0 - 11.0.0'],
      ['撤回 GHSA-g3hv', [minimatchEscapeAdvisory], '7.4.0 - 11.0.7'],
      ['兩則對調', [minimatchEscapeAdvisory, minimatchAdvisory], '7.0.0 - 11.0.7'],
    ]) assert.ok(evaluate(mutate((v) => { Object.assign(v.minimatch, { via: structuredClone(via), range }) })).remediatedFindings.includes('minimatch'), `minimatch ${why} → 照放行`)
    assert.throws(() => evaluate(mutate((v) => {
      v.minimatch.via = [structuredClone(minimatchAdvisory), structuredClone(minimatchAdvisory)]
    })), /npm audit minimatch finding is not on the npm-bundled minimatch node\(/, 'minimatch 同一則出現兩次必紅')
    assert.throws(() => evaluate(mutate((v) => {
      v.glob.via = structuredClone(globAdvisories)
    })), /npm audit glob finding has advisories that are not verified:effect-without-via:minimatch\(/, 'minimatch 說影響到 glob、glob 的經由卻沒有它 = 報告自相矛盾,必紅')
    // 修前的根樹(overrides 還是 14.0.3,GHSA-qxr8 打到它):12-01 實跑報告的 glob 那筆是「根樹 + 內建」兩個節點,
    // 並帶出根樹的 docgen 外掛 / @storybook/react-vite 兩筆 —— 只能真升版,兩條路都必紅。
    assert.throws(() => evaluate(mutate((v) => {
      v.glob.nodes = ['node_modules/glob', 'node_modules/npm/node_modules/glob']
      v.glob.effects = ['@joshwooding/vite-plugin-react-docgen-typescript', 'npm']
    })), /npm audit glob finding is not on the npm-bundled glob node\(/, 'glob 多出根樹節點必紅')
    assert.throws(() => evaluate(mutate((v) => {
      v['@joshwooding/vite-plugin-react-docgen-typescript'] = { name: '@joshwooding/vite-plugin-react-docgen-typescript', severity: 'moderate', isDirect: false, via: ['glob'], effects: ['@storybook/react-vite'], range: '0.8.0 - 0.9.0', nodes: ['node_modules/@joshwooding/vite-plugin-react-docgen-typescript'] }
    })), /unremediated high\/moderate finding:@joshwooding\/vite-plugin-react-docgen-typescript\(/, '根樹經 glob 受影響的套件必紅並指名')
    // 內建套件:認列的是「只經兩個根、只在內建樹」這個性質,名字清單是 12-01 那 16 個 + 12-30 GHSA-ph72 帶進來的 12 個。
    assert.throws(() => evaluate(mutate((v) => {
      v.libnpmfund.via = [...v.libnpmfund.via, { source: 1249998, name: 'libnpmfund', dependency: 'libnpmfund', url: 'https://github.com/advisories/GHSA-yyyy-yyyy-yyyy', severity: 'moderate', range: '<7.0.5' }]
    })), closureMessage('libnpmfund', 'has advisories that are not verified:not-in-allowlist:'), '內建套件帶自己的通報必紅')
    // 清單外的內建套件出現 → 必紅(多一個節點 fail closed)。
    assert.throws(() => evaluate(mutate((v) => {
      v['@npmcli/git'] = { name: '@npmcli/git', severity: 'moderate', isDirect: false, via: ['glob'], effects: ['npm'], range: '*', nodes: ['node_modules/npm/node_modules/@npmcli/git'] }
    })), /unremediated high\/moderate finding:@npmcli\/git\(/, '清單外的內建套件經 glob 出現必紅')
    assert.throws(() => evaluate(mutate((v) => {
      v.pacote.nodes = ['node_modules/npm/node_modules/pacote', 'node_modules/pacote']
    })), closureMessage('pacote', 'is not on the npm-bundled '), '內建套件多出根樹節點必紅')
    assert.throws(() => evaluate(mutate((v) => {
      v['ignore-walk'].via = ['minimatch', 'brace-expansion']
    })), closureMessage('ignore-walk', 'has advisories that are not verified:indirect-via:brace-expansion'), 'via 指到清單外的名字必紅')
    assert.throws(() => evaluate(mutate((v) => {
      v.sigstore.effects = [...v.sigstore.effects, 'eslint']
    })), closureMessage('sigstore', 'is not on the npm-bundled '), '影響範圍離開 npm 內建樹必紅')
    assert.throws(() => evaluate(mutate((v) => {
      v['tuf-js'].severity = 'high'
    })), closureMessage('tuf-js', 'severity differs from its advisories'), '嚴重度改變必紅')
    // @tufjs/models 不在 npm 那筆的 via 裡,所以這一格只有「via 的名字必須在同一份報告」那條規則能抓(npm 規則幫不上忙)。
    assert.throws(() => evaluate(mutate((v) => {
      delete v['@tufjs/models']
    })), closureMessage('tuf-js', 'has advisories that are not verified:via-not-in-report:@tufjs/models'), 'via 指到的名字不在同一份報告 = 那個根沒被驗過,必紅')
    assert.throws(() => evaluate(mutate((v) => {
      delete v.libnpmexec
    })), /npm metavulnerability differs from the verified tar overlay closure:via-not-in-report:libnpmexec\(/, 'npm via 指到的名字不在同一份報告必紅')
    assert.throws(() => evaluate(mutate((v) => {
      v['node-gyp'] = { name: 'node-gyp', severity: 'moderate', isDirect: false, via: ['minimatch'], effects: ['npm'], range: '>=10.0.0', nodes: ['node_modules/npm/node_modules/node-gyp'] }
    })), /unremediated high\/moderate finding:node-gyp\(/, '清單外的新內建套件必紅(名字逐字釘)')
    // npm 那筆:via 的名單是上限 —— 多一個名字、名字不在報告裡、報告自相矛盾 → 紅;上游撤回造成的變少(下面 withdraw)→ 放行。
    assert.throws(() => evaluate(mutate((v) => {
      v.npm.via = [...v.npm.via, 'ssri']
    })), /npm metavulnerability differs/, 'npm via 多一條必紅')
    // 對照組:11-05 的 26 個名字(12-30 起又在上限裡),但這份報告沒有它們的發現 → via 對不上,照擋。
    assert.throws(() => evaluate(mutate((v) => {
      v.npm.via = [...npmVia, '@npmcli/package-json', '@npmcli/run-script', 'cacache', 'init-package-json', 'libnpmaccess', 'libnpmorg',
        'libnpmsearch', 'libnpmteam', 'libnpmversion', 'make-fetch-happen', 'npm-profile', 'npm-registry-fetch']
    })), /npm metavulnerability differs from the verified tar overlay closure:via-not-in-report:@npmcli\/package-json;/, 'npm via 指到報告裡沒有的名字必紅')
    assert.throws(() => evaluate(mutate((v) => {
      v.npm.via = v.npm.via.filter((entry) => entry !== 'minimatch')
    })), /npm metavulnerability differs from the verified tar overlay closure:effect-without-via:minimatch\(/, 'minimatch 說影響到 npm、npm 的經由卻沒有它 = 報告自相矛盾,必紅')
    // 上游撤回:照 npm 重算的方式拿掉那幾筆(通報全撤回的發現消失、經由它的一併重算),剩下的都認列過 → 每一種都放行。
    const withdraw = (...names) => mutate((v) => {
      const gone = [...names]
      while (gone.length) {
        const name = gone.pop()
        delete v[name]
        for (const entry of Object.values(v)) {
          entry.effects = entry.effects.filter((effect) => effect !== name)
          if (!entry.via.includes(name)) continue
          entry.via = entry.via.filter((via) => via !== name)
          if (!entry.via.length) gone.push(entry.name)
        }
      }
      if (v.npm && !v.npm.via.includes('tar')) v.npm.severity = 'moderate'
    })
    for (const [names, npmVia] of [
      [['glob'], withGlobClosure.vulnerabilities.npm.via.filter((entry) => entry !== 'glob')],
      [['minimatch'], ['glob', 'tar']],
      [['glob', 'minimatch'], ['tar']],
      [['tar'], withGlobClosure.vulnerabilities.npm.via.filter((entry) => entry !== 'tar')],
      [['tar', 'minimatch'], ['glob']],
    ]) {
      const value = withdraw(...names)
      assert.deepEqual(value.vulnerabilities.npm.via, npmVia, `撤回 ${names.join('、')} 之後 npm 的經由`)
      const remediated = evaluate(value).remediatedFindings
      assert.ok(remediated.includes('npm') && names.every((name) => !remediated.includes(name)), `上游撤回 ${names.join('、')} 的通報 → 照放行`)
    }
    assert.throws(() => evaluate(mutate((v) => {
      v.npm.range = '<=10.9.8 || 12.0.0-pre.0.0 - 12.2.2'
    })), /npm metavulnerability differs/, '治理版 11.19.0 不在範圍必紅')

    // 2026-11-27 形狀 (C):鎖檔把 npm 內建的 tar 記成修補層的 7.5.22(修補層換掉磁碟上的 tar 之後,同一棵樹又跑了一般的
    // npm install)。11-27 的 range 是 workspace 以 0.1.0-beta.151 跑 setup:all 回報的那一串;12-01 以治理版 npm 對本 commit
    // 鎖檔實跑(只改寫 tar 那列,以及 tar + brace-expansion 兩列)回的是第二串 —— range 不釘,兩串都必須放行。
    const workspaceReportedNpmRange = '6.6.0-next.0 - 6.10.1 || 7.21.0 - 8.5.4 || 8.19.0 - 8.19.2 || >=9.0.0-pre.0'
    const measuredLockedFixedTarNpmRange = '7.21.0 - 8.5.4 || 8.19.0 - 8.19.2 || >=9.0.0-pre.0'
    const lockedFixedTar = (alsoBrace, fn = () => {}, range = measuredLockedFixedTarNpmRange) => mutate((v) => {
      delete v.tar
      if (alsoBrace) delete v['brace-expansion']
      v.npm.severity = 'moderate'
      v.npm.via = npmVia.filter((entry) => entry !== 'tar')
      v.npm.range = range
      fn(v)
    })
    for (const alsoBrace of [false, true]) {
      for (const range of [measuredLockedFixedTarNpmRange, workspaceReportedNpmRange]) {
        const names = evaluate(lockedFixedTar(alsoBrace, () => {}, range)).remediatedFindings
        assert.ok(names.includes('npm') && !names.includes('tar') && names.includes('minimatch') && names.includes('glob'), `形狀 (C)(alsoBrace=${alsoBrace}, range=${range})必須放行`)
      }
    }
    assert.throws(() => evaluate(lockedFixedTar(false, (v) => { v.npm.via = [...v.npm.via, 'ssri'] })),
      (error) => error.message.includes('npm metavulnerability differs from the verified tar overlay closure:indirect-via:ssri(severity=moderate range=7.21.0 - 8.5.4 || 8.19.0 - 8.19.2 || >=9.0.0-pre.0 nodes=node_modules/npm effects=<none> via=@npmcli/arborist|@npmcli/config|@npmcli/map-workspaces|@npmcli/metavuln-calculator|@sigstore/tuf|glob)'),
      '形狀 (C) via 多一個名字必紅(訊息帶出實際形狀)')
    assert.throws(() => evaluate(lockedFixedTar(false, (v) => { v.npm.via = v.npm.via.filter((entry) => entry !== 'minimatch') })),
      /npm metavulnerability differs/, '形狀 (C) 報告裡 minimatch 影響到 npm、via 卻沒有它必紅')
    assert.throws(() => evaluate(lockedFixedTar(false, (v) => { v.npm.severity = 'high' })),
      /npm metavulnerability differs/, '形狀 (C) 沒有任何一條經由說得出 high,必紅')
    assert.throws(() => evaluate(lockedFixedTar(false, (v) => { v.tar = structuredClone(withGlobClosure.vulnerabilities.tar) })),
      /npm metavulnerability differs/, '報告裡仍有受影響的 tar、npm 的 via 卻沒有它 = 形狀自相矛盾,必紅')
    assert.throws(() => evaluate(lockedFixedTar(false, (v) => { v.npm.range = '<=10.9.8 || 12.0.0-pre.0.0 - 12.2.2' })),
      /npm metavulnerability differs/, '形狀 (C) 治理版 11.19.0 不在範圍必紅')
    assert.throws(() => evaluate(lockedFixedTar(false, (v) => { delete v.libnpmpack })),
      /npm metavulnerability differs/, '形狀 (C) via 指到的名字不在同一份報告必紅')
    // 2026-12-02(第三版,修補層維持 7.5.22):同兩個變體再以治理版 npm 對鎖檔實跑(tar 那列改成修補層版本;另一變體再把 brace-expansion
    // 改 5.0.12):tar 那筆少 r292(不含 7.5.22)、其餘 18 則照舊、range 仍 <=8.0.1;npm 回到 high、
    // via = 14 個名字(含 tar)、range 仍是實測那串 —— 走 (B)。
    const lockedOverlayTarWith25mm = (alsoBrace, fn = () => {}) => mutate((v) => {
      v.tar.via = v.tar.via.filter((entry) => entry.url !== 'https://github.com/advisories/GHSA-r292-9mhp-454m')
      if (alsoBrace) delete v['brace-expansion']
      v.npm.range = measuredLockedFixedTarNpmRange
      fn(v)
    })
    for (const alsoBrace of [false, true]) {
      const names = evaluate(lockedOverlayTarWith25mm(alsoBrace)).remediatedFindings
      assert.ok(names.includes('npm') && names.includes('tar') && names.includes('minimatch') && names.includes('glob') && names.includes('brace-expansion') === !alsoBrace,
        `鎖檔記 7.5.22 + 25mm 的實跑形狀(alsoBrace=${alsoBrace})必須放行`)
    }
    assert.throws(() => evaluate(lockedOverlayTarWith25mm(false, (v) => { v.npm.severity = 'moderate'; v.npm.via = npmVia.filter((entry) => entry !== 'tar') })),
      /npm metavulnerability differs/, '報告裡有 25mm 的 tar、npm 的經由卻沒有它 = 自相矛盾,必紅')

    // 2026-12-16 semver(GHSA-rfgr-cjwv-66j6;DS PR #199 run 49678596793 的 19 個 job 停在 npm 那筆):以治理版 npm 11.19.0、全新可寫快取、正式 argv
    // (`audit --audit-level=high --json --package-lock-only --registry=https://registry.npmjs.org/`)對 2cdac9d0 鎖檔實跑的真實形狀(25 筆;
    // governance/planning/2026-12-16-semver-advisory-evidence.md「CI 形狀」):上面 12-05 那份 + semver 那筆、npm 的 via 多 semver,
    // 沒有 http-cache-semantics(上游已不供應那一筆)。semver 那筆與 npm 的 via 逐字取自那份報告。
    const semverAdvisory = { source: 1253088, name: 'semver', dependency: 'semver', title: 'fixture title is non-authoritative', url: 'https://github.com/advisories/GHSA-rfgr-cjwv-66j6', severity: 'moderate', cwe: ['CWE-400', 'CWE-770'], cvss: { score: 6.2, vectorString: 'CVSS:3.1/AV:L/AC:L/PR:N/UI:N/S:U/C:N/I:N/A:H' }, range: '>=7.0.0 <7.8.6' }
    const npmViaDec16 = ['@npmcli/arborist', '@npmcli/config', '@npmcli/map-workspaces', '@npmcli/metavuln-calculator', '@sigstore/tuf', 'glob',
      'libnpmdiff', 'libnpmexec', 'libnpmfund', 'libnpmpack', 'libnpmpublish', 'minimatch', 'pacote', 'semver', 'tar']
    const dec16 = mutate((v) => {
      delete v['http-cache-semantics']
      v.semver = {
        name: 'semver', severity: 'moderate', isDirect: false, via: [structuredClone(semverAdvisory)], effects: ['npm'], range: '7.0.0 - 7.8.5',
        nodes: ['node_modules/npm/node_modules/semver'], fixAvailable: { name: 'npm', version: '11.21.3', isSemVerMajor: false },
      }
      v.npm.via = [...npmViaDec16]
    })
    const semverMutate = (fn) => { const value = structuredClone(dec16); fn(value.vulnerabilities); return recount(value) }
    assert.deepEqual(dec16.metadata.vulnerabilities, { info: 0, low: 0, moderate: 20, high: 5, critical: 0, total: 25 }, '夾具筆數 = 12-16 實跑報告的 20 moderate / 5 high')
    const dec16Names = evaluate(dec16).remediatedFindings
    assert.ok(dec16Names.includes('semver') && dec16Names.includes('npm') && dec16Names.length === 25, '12-16 真實形狀(user 原話暫填)必須放行')
    // 正式常數:user 原話空著 → 照設計擋在待 user 決定;協調者回填原話之後,同一格改驗「到期日當天放行、隔天擋」(由常數自己推,不寫死)。
    // 正式常數:沒有 semver 列(BL-591),所以同一份報告必擋並指名
    assert.deepEqual(SEMVER_ADVISORY_DISPOSITIONS, [])
    assert.throws(() => evaluate(dec16, { semverAdvisoryDispositions: SEMVER_ADVISORY_DISPOSITIONS }), /not-in-allowlist:https:\/\/github\.com\/advisories\/GHSA-rfgr-cjwv-66j6/, '移除後的正式常數必擋 rfgr')
    // accepted-risk 兩面:原話空白擋、暫填原話放行、到期(昨天)擋、到期日當天放行
    assert.throws(() => evaluate(dec16, { semverAdvisoryDispositions: decidedSemverDispositions({ userQuote: ' ' }) }), /awaiting-user-decision:https:\/\/github\.com\/advisories\/GHSA-rfgr-cjwv-66j6/, 'semver accepted-risk 原話空白必擋')
    assert.throws(() => evaluate(dec16, { semverAdvisoryDispositions: decidedSemverDispositions({ expiresOn: dayOffset(-1) }) }), /accepted-risk-expired:https:\/\/github\.com\/advisories\/GHSA-rfgr-cjwv-66j6\(expiresOn=/, 'semver accepted-risk 到期必擋')
    assert.ok(evaluate(dec16, { semverAdvisoryDispositions: decidedSemverDispositions({ expiresOn: dayOffset(0) }) }).remediatedFindings.includes('semver'), 'semver 到期日當天仍放行')
    // 拿掉 semver 那一列 → 擋並指名(對照組:這一列是放行的唯一理由)
    assert.throws(() => evaluate(dec16, { semverAdvisoryDispositions: [] }), (error) => error.message.includes('npm audit semver finding has advisories that are not verified:not-in-allowlist:https://github.com/advisories/GHSA-rfgr-cjwv-66j6(moderate >=7.0.0 <7.8.6)'), '拿掉 semver 那列必擋並指名')
    // 嚴重度改 high:通報本身(與白名單不符 → drifted)/ 只有發現那層(與通報不符)
    assert.throws(() => evaluate(semverMutate((v) => { v.semver.via[0].severity = 'high'; v.semver.severity = 'high' })), /drifted:https:\/\/github\.com\/advisories\/GHSA-rfgr-cjwv-66j6\(severity=high range=/, 'semver 通報嚴重度改 high 必擋')
    assert.throws(() => evaluate(semverMutate((v) => { v.semver.severity = 'high' })), /npm audit semver finding severity differs from its advisories/, 'semver 發現嚴重度與通報不符必擋')
    // 通報範圍改(上游改了受影響範圍):逐字比白名單列的 range,不同就擋並指名(user 同意的提案「嚴重度或範圍改變…都照擋」)
    assert.throws(() => evaluate(semverMutate((v) => { v.semver.via[0].range = '>=7.0.0 <7.8.7' })), (error) => error.message.includes('drifted:https://github.com/advisories/GHSA-rfgr-cjwv-66j6(severity=moderate range=>=7.0.0 <7.8.7)'), 'semver 通報範圍改必擋並指名')
    assert.throws(() => evaluate(dec16, { semverAdvisoryDispositions: decidedSemverDispositions({ range: undefined }) }), /drifted:https:\/\/github\.com\/advisories\/GHSA-rfgr-cjwv-66j6\(severity=moderate range=/, 'semver 白名單列沒寫範圍必擋')
    assert.ok(evaluate(semverMutate((v) => { v.semver.via[0].source = 1259997 })).remediatedFindings.includes('semver'), 'semver 通報只換了 npm 內部紀錄號 → 照放行')
    assert.throws(() => evaluate(semverMutate((v) => { v.semver.via.push({ ...semverAdvisory, source: 1259996, url: 'https://github.com/advisories/GHSA-wwww-wwww-wwww' }) })), /not-in-allowlist:https:\/\/github\.com\/advisories\/GHSA-wwww-wwww-wwww/, 'semver 多一則沒見過的通報必擋')
    // 根樹的 semver 帶這則 = 專案自己的相依受影響,只能真升版
    const semverNotOnNode = /npm audit semver finding is not on the npm-bundled semver node\(/
    assert.throws(() => evaluate(semverMutate((v) => { v.semver.nodes = ['node_modules/npm/node_modules/semver', 'node_modules/semver'] })), semverNotOnNode, '根樹 node_modules/semver 帶這則必擋')
    assert.throws(() => evaluate(semverMutate((v) => { v.semver.nodes = ['node_modules/semver']; v.semver.effects = [] })), semverNotOnNode, '只有根樹 node_modules/semver 也必擋')
    assert.throws(() => evaluate(semverMutate((v) => { v.semver.isDirect = true })), semverNotOnNode, 'semver isDirect 改必擋')
    assert.throws(() => evaluate(semverMutate((v) => { v.semver.effects = ['npm', 'eslint'] })), semverNotOnNode, 'semver 影響範圍離開 npm 內建樹必擋')
    assert.throws(() => evaluate(semverMutate((v) => { v.semver.range = '' })), semverNotOnNode, 'semver 發現 range 空字串(npm 沒拿到 packument)必擋')
    // via 是字串(間接)/ 套件名不是 semver
    assert.throws(() => evaluate(semverMutate((v) => { v.semver.via.push('minimatch') })), /indirect-via:minimatch/, 'semver 的 via 出現字串必擋')
    assert.throws(() => evaluate(semverMutate((v) => { v.semver.via[0].name = 'semver-fork' })), /malformed:https:\/\/github\.com\/advisories\/GHSA-rfgr-cjwv-66j6/, 'semver via 的套件名不是 semver 必擋')
    assert.equal(judgeSemverAdvisory(semverAdvisory, { today: dayOffset(0), dispositions: decidedSemverDispositions() }), null, '純函式:暫填原話的 semver 列放行')
    // npm 那筆:via 少 semver(報告裡有 semver 那筆)/ 多一條 / 12-15 之前的 14 個名字但報告有 semver → 紅
    assert.throws(() => evaluate(semverMutate((v) => { v.npm.via = v.npm.via.filter((entry) => entry !== 'semver') })), /npm metavulnerability differs/, 'npm via 少 semver(報告有 semver 那筆)必紅')
    assert.throws(() => evaluate(semverMutate((v) => { v.npm.via = [...v.npm.via, 'ssri'] })), /npm metavulnerability differs/, 'npm via 多一條必紅')
    // 報告沒有 semver 那筆(上游 12-15T21:16Z 之前 / 換成內建 semver ≥ 7.8.6 的 npm 之後):14 個名字照舊放行、via 帶 semver 必紅
    assert.ok(evaluate(semverMutate((v) => { delete v.semver; v.npm.via = v.npm.via.filter((entry) => entry !== 'semver') })).remediatedFindings.includes('npm'), '報告沒有 semver 那筆:14 個名字放行')
    assert.throws(() => evaluate(semverMutate((v) => { delete v.semver })), /npm metavulnerability differs/, '報告沒有 semver 那筆、npm via 卻有 semver 必紅')
    // range:CI 的 closed 安裝回 `*`(放行,上面那格);本機快取不可寫時 npm 拿不到 packument,每一筆的 range 都是空字串 → 量具失效,照舊擋
    assert.throws(() => evaluate(semverMutate((v) => { v.npm.range = '' })), /npm audit range must be a non-empty string/, 'npm 那筆 range 空字串(本機快取不可寫的形狀)必擋')
    // 快取不可寫時 npm 把每個相依 semver 的內建套件都算成受影響(via 32 個名字,協調者 12-16 報告與本機複現同形狀):npm via 那 18 個多出的名字必紅
    const unwritableCacheExtra = ['@npmcli/fs', '@npmcli/package-json', '@npmcli/run-script', 'cacache', 'init-package-json', 'libnpmaccess', 'libnpmorg',
      'libnpmsearch', 'libnpmteam', 'libnpmversion', 'make-fetch-happen', 'node-gyp', 'npm-install-checks', 'npm-package-arg', 'npm-pick-manifest',
      'npm-profile', 'npm-registry-fetch']
    assert.equal(new Set([...npmViaDec16, ...unwritableCacheExtra]).size, 32, '快取不可寫形狀的 npm via 是 32 個名字')
    assert.throws(() => evaluate(semverMutate((v) => { v.npm.via = [...v.npm.via, ...unwritableCacheExtra] })), /npm metavulnerability differs/, '快取不可寫的 32 個名字 via 必紅')
    assert.throws(() => evaluate(semverMutate((v) => {
      v['@npmcli/fs'] = { name: '@npmcli/fs', severity: 'moderate', isDirect: false, via: ['semver'], effects: ['cacache'], range: '', nodes: ['node_modules/npm/node_modules/@npmcli/fs'] }
    })), /unremediated high\/moderate finding:@npmcli\/fs\(/, '快取不可寫才會出現的內建套件(@npmcli/fs 經 semver)必紅')
    // 形狀 (C)(鎖檔記修好的 tar)+ semver:via = (B) 拿掉 tar,仍含 semver
    const lockedFixedTarWithSemver = lockedFixedTar(false, (v) => {
      v.semver = structuredClone(dec16.vulnerabilities.semver)
      v.npm.via = npmViaDec16.filter((entry) => entry !== 'tar')
    })
    assert.ok(evaluate(lockedFixedTarWithSemver).remediatedFindings.includes('semver'), '形狀 (C) + semver 必須放行')
    assert.throws(() => evaluate(lockedFixedTar(false, (v) => { v.semver = structuredClone(dec16.vulnerabilities.semver) })), /npm metavulnerability differs/, '形狀 (C) 報告有 semver、via 卻沒有必紅')

    // 2026-12-16 BL-582(治理版 npm 換 11.21.3):以 npm 11.21.3、全新可寫快取、正式 argv 對新鎖檔實跑的真實形狀(20 筆,moderate 18 / high 2;
    // governance/planning/2026-12-16-semver-advisory-evidence.md「BL-582」段):上面 12-16 那份拿掉 npm 11.21.3 已內建修正版的五筆
    // (brace-expansion 5.0.12、ip-address 10.7.5、undici 6.29.1、postcss-selector-parser 7.1.6、semver 7.8.6),tar 少 r292(不含內建的 7.5.22),
    // npm 那筆 high、range = 實測那串(不再是 `*`)、via = 14 個名字(semver 根自動退出)。收據的 npm = 11.21.3。
    const npm213Receipt = { ...installedOverlayReceipt, npmVersion: '11.21.3' }
    const npm213 = semverMutate((v) => {
      for (const name of ['brace-expansion', 'ip-address', 'undici', 'postcss-selector-parser', 'semver']) delete v[name]
      v.tar.via = v.tar.via.filter((entry) => entry.url !== 'https://github.com/advisories/GHSA-r292-9mhp-454m')
      v.npm.range = measuredLockedFixedTarNpmRange
      v.npm.via = npmViaDec16.filter((entry) => entry !== 'semver')
    })
    assert.deepEqual(npm213.metadata.vulnerabilities, { info: 0, low: 0, moderate: 18, high: 2, critical: 0, total: 20 }, '夾具筆數 = 11.21.3 實跑報告的 18 moderate / 2 high')
    const npm213Names = evaluate(npm213, { installedOverlayReceipt: npm213Receipt, semverAdvisoryDispositions: SEMVER_ADVISORY_DISPOSITIONS }).remediatedFindings
    assert.ok(npm213Names.length === 20 && !npm213Names.includes('semver') && npm213Names.includes('npm') && npm213Names.includes('tar'), '11.21.3 真實形狀必須放行,而且不需要 semver 那一列')
    // 收據的 npm 不認證 / 缺 → npm 與 tar 那筆都不判(fail closed)
    assert.throws(() => evaluate(npm213, { installedOverlayReceipt: { ...installedOverlayReceipt, npmVersion: '11.20.0' } }), /cannot be judged without the certified (?:npm runtime|installed npm) version/, '收據的 npm 不認證必擋')
    assert.throws(() => evaluate(npm213, { installedOverlayReceipt: { ...installedOverlayReceipt, npmVersion: undefined } }), /cannot be judged without the certified (?:npm runtime|installed npm) version/, '收據沒有 npm 版本必擋')
    // 「治理版仍被列為受影響」問的是收據上裝著的那一版(M37):範圍涵蓋到它才放行,差一版就擋(npm 那筆不是在講它)
    const npmRangeTo = (upper) => mutate((v) => { v.npm.range = `7.21.0 - ${upper}` })
    assert.ok(evaluate(npmRangeTo(NPM_RUNTIME_CURRENT_NPM_VERSION)).remediatedFindings.includes('npm'), '範圍涵蓋收據上的版本 → 放行')
    assert.throws(() => evaluate(npmRangeTo('11.21.2')), /npm metavulnerability differs/, '範圍沒涵蓋收據上的版本必擋')
    // tar 的原裝版本跟著 npm 本體走:只打到原裝 7.5.20–7.5.22 的一則,裝 11.21.3(內建 7.5.22)時是「修補層已修」放行;
    // 裝 11.19.0(內建 7.5.19)時它打不到我們任何一份 → not-our-version(兩面只差 replacedVersion)
    const onlyBundled213 = { source: 1299990, name: 'tar', dependency: 'tar', url: 'https://github.com/advisories/GHSA-xxxx-tar0-0022', severity: 'high', range: '>=7.5.20 <7.5.23' }
    assert.equal(judgeTarAdvisory(onlyBundled213, { today: dayOffset(0), dispositions: [], replacedVersion: '7.5.22' }), null, '內建 7.5.22(npm 11.21.3):修補層已修 → 放行')
    assert.match(judgeTarAdvisory(onlyBundled213, { today: dayOffset(0), dispositions: [], replacedVersion: '7.5.19' }), /^not-our-version:/, '內建 7.5.19(npm 11.19.0):打不到我們的版本 → 擋')
    assert.equal(judgeTarAdvisory(onlyBundled213, { today: dayOffset(0), dispositions: [] }), null, '預設 replacedVersion = 現行 npm(11.21.3)內建的 7.5.22')
    const r292 = R292
    assert.match(judgeTarAdvisory(r292, { today: dayOffset(0), dispositions: [] }), /^not-our-version:/, 'r292 打不到 11.21.3 內建的 7.5.22 與修補層 7.5.24')

    // 2026-12-16 rec(workspace 回報 0.1.0-beta.162 / 163 / 166 全新 clone 的 setup:all 全紅):消費端政策 enforce-consumer-release 的兩面對照組。
    // dec16 = 上游 12-15T21:16:58Z 發 GHSA-rfgr 之後的真實形狀;semverAdvisoryDispositions = [] 重現「發版時還沒有這一則」的舊版(166 以前)。
    // 收據帶修補層欄位(正式安裝的 receipt 形狀),修補層別名節點才推得出來。
    const runtimeReceipt = { ...installedOverlayReceipt, package: 'brace-expansion', version: NPM_RUNTIME_OVERLAY_VERSION, target: 'node_modules/brace-expansion', secondaryPackage: 'tar', secondaryTarget: 'node_modules/tar' }
    const consumerEvaluate = (value, mode, options = {}) => evaluateVerifiedHighVulnerabilityAudit({
      stdout: JSON.stringify(value), exitStatus: 1, npmRuntime, installedOverlayReceipt: options.installedOverlayReceipt ?? runtimeReceipt,
      tarAdvisoryDispositions: options.tarAdvisoryDispositions ?? decidedDispositions(), semverAdvisoryDispositions: options.semverAdvisoryDispositions ?? [], untriagedRuntimeAdvisories: mode,
      ...(options.npmBundledFindings ? { npmBundledFindings: options.npmBundledFindings } : {}),
      ...(options.now ? { now: options.now } : {}),
    })
    const untriagedNotInAllowlist = /npm audit semver finding has advisories that are not verified:not-in-allowlist:https:\/\/github\.com\/advisories\/GHSA-rfgr-cjwv-66j6/
    // 綠面:發版後才登記、只打在治理用 npm 樹 → 設計系統自己(fail)照擋;消費端(report)放行、列進收據、印提醒
    assert.throws(() => consumerEvaluate(dec16, 'fail'), untriagedNotInAllowlist, '設計系統自己:沒認列的新一則照擋')
    const consumerReceipt = consumerEvaluate(dec16, 'report')
    assert.equal(consumerReceipt.status, 'passed-with-untriaged-runtime-advisories')
    assert.deepEqual(consumerReceipt.untriagedRuntimeFindings.map((item) => item.name), ['semver'], '消費端:只放行打在治理用 npm 樹的那一筆')
    assert.deepEqual(consumerReceipt.untriagedRuntimeFindings[0].advisories, ['https://github.com/advisories/GHSA-rfgr-cjwv-66j6'])
    assert.equal(consumerReceipt.effectiveModerate, 1, '收據的有效筆數照實記 1 筆 moderate')
    const notice = consumerReleaseAdvisoryNotice(consumerReceipt)
    assert.ok(notice[0].includes(CONSUMER_RELEASE_ADVISORY_CODE) && notice.some((line) => line.includes('GHSA-rfgr-cjwv-66j6')) && notice.some((line) => line.includes('sync-all -- --apply')), '提醒帶代號、通報網址、升級指令')
    assert.deepEqual(consumerReleaseAdvisoryNotice(consumerEvaluate(dec16, 'report', { semverAdvisoryDispositions: decidedSemverDispositions() })), [], '全部認列過 → 沒有提醒')
    assert.equal(consumerEvaluate(dec16, 'report', { semverAdvisoryDispositions: decidedSemverDispositions() }).status, 'passed')
    // 166 那種形狀:npm 內建樹多一個新受影響的套件(ssri)→ npm 那筆的 via 也對不上;兩筆都關在治理用 npm 樹 → 消費端放行、設計系統擋
    const newBundled = semverMutate((v) => {
      v.ssri = { name: 'ssri', severity: 'moderate', isDirect: false, via: [{ source: 1299001, name: 'ssri', dependency: 'ssri', title: 'fixture', url: 'https://github.com/advisories/GHSA-ssri-0000-0001', severity: 'moderate', range: '<14.0.0' }],
        effects: ['npm'], range: '<14.0.0', nodes: ['node_modules/npm/node_modules/ssri'], fixAvailable: false }
      v.npm.via = [...v.npm.via, 'ssri']
    })
    assert.throws(() => consumerEvaluate(newBundled, 'fail', { semverAdvisoryDispositions: decidedSemverDispositions() }), /npm metavulnerability differs|unremediated high\/moderate finding:ssri/, '設計系統自己:npm 內建樹的新一則照擋')
    assert.deepEqual(consumerEvaluate(newBundled, 'report', { semverAdvisoryDispositions: decidedSemverDispositions() }).untriagedRuntimeFindings.map((item) => item.name), ['npm', 'ssri'], '消費端:npm 與新受影響的內建套件都放行、都列出')
    // 已認列的那一則被改了 → 消費端照擋(user 同意 semver 認列時原句「嚴重度或範圍改變…都照擋」;12-16 採甲只放「本版沒認列的新一則」)
    const decided = { semverAdvisoryDispositions: decidedSemverDispositions() }
    assert.equal(consumerEvaluate(dec16, 'report', decided).status, 'passed', '對照組:已認列、沒被改 → 通過、不提醒')
    assert.throws(() => consumerEvaluate(semverMutate((v) => { v.semver.via[0].range = '>=7.0.0 <7.9.0' }), 'report', decided), /npm audit semver finding/, '已認列的範圍改變 → 照擋')
    assert.throws(() => consumerEvaluate(semverMutate((v) => { v.semver.via[0].severity = 'high'; v.semver.severity = 'high' }), 'report', decided), /npm audit semver finding/, '已認列的嚴重度改變 → 照擋')
    assert.deepEqual(consumerEvaluate(newBundled, 'report', decided).untriagedRuntimeFindings.map((item) => item.name), ['npm', 'ssri'], '同一份報告裡本版沒認列的新一則照舊只提醒')
    // 2026-12-22 真實形狀(治理版 npm 11.21.3、全新快取實跑):promzard GHSA-fc4x-77cm-c82f 沒有修正版,經 init-package-json 影響到 npm。
    // 上限清單:認列過 → 設計系統與消費端都過;每格只動一個條件的另一面照擋。
    const promzardShape = (v) => {
      v.promzard = { name: 'promzard', severity: 'high', isDirect: false, via: [{ source: 1253802, name: 'promzard', dependency: 'promzard', title: 'promzard context property names allow JavaScript code injection', url: 'https://github.com/advisories/GHSA-fc4x-77cm-c82f', severity: 'high', range: '<=4.0.0' }],
        effects: ['init-package-json'], range: '*', nodes: ['node_modules/npm/node_modules/promzard'], fixAvailable: false }
      v['init-package-json'] = { name: 'init-package-json', severity: 'high', isDirect: false, via: ['promzard'], effects: ['npm'], range: '*', nodes: ['node_modules/npm/node_modules/init-package-json'], fixAvailable: false }
      v.npm.via = [...v.npm.via, 'init-package-json']
      v.npm.severity = 'high'
      v.npm.range = '>=1.1.70'
    }
    for (const mode of ['fail', 'report']) {
      const value = semverMutate(promzardShape)
      const receipt = consumerEvaluate(value, mode, decided)
      assert.equal(receipt.status, 'passed', `promzard 逐則認列(${mode})→ 過、不提醒`)
      assert.ok(['promzard', 'init-package-json', 'npm'].every((name) => receipt.remediatedFindings.includes(name)))
      for (const [why, pattern, fn] of [
        ['範圍改了', /npm audit promzard finding has advisories that are not verified:drifted:/, (v) => { v.promzard.via[0].range = '<=4.1.0' }],
        ['嚴重度改了', /npm audit promzard finding has advisories that are not verified:drifted:/, (v) => { v.promzard.via[0].severity = 'moderate'; v.promzard.severity = 'moderate' }],
        ['多一個專案自己的節點', /npm audit promzard finding is not on the npm-bundled promzard node/, (v) => { v.promzard.nodes.push('node_modules/promzard') }],
        ['落在專案自己的相依', /npm audit promzard finding is not on the npm-bundled promzard node/, (v) => { v.promzard.nodes = ['node_modules/promzard'] }],
        ['init-package-json 多一條沒認列的經由', /npm audit init-package-json finding has advisories that are not verified:indirect-via:semver/, (v) => { v['init-package-json'].via.push('semver') }],
        ['init-package-json 落在專案自己的相依', /npm audit init-package-json finding is not on the npm-bundled init-package-json node/, (v) => { v['init-package-json'].nodes = ['node_modules/init-package-json'] }],
      ]) assert.throws(() => consumerEvaluate(semverMutate((v) => { promzardShape(v); fn(v) }), mode, decided), pattern, `promzard ${why}(${mode})→ 照擋`)
    }
    // 2026-12-22T20:29Z 真實形狀(CI run 51159616694):postcss-selector-parser GHSA-67xj-gfww-g738 打到 npm 11.21.3 內建的 7.1.6(只有這一則)
    // 與 11.19.0 內建的 7.1.4(連同 GHSA-rj75 兩則)。兩種都過;每格只動一個條件照擋;拿掉這一列 = 設計系統照擋、使用端只提醒。
    const selectorAdvisory = { source: 1254466, name: 'postcss-selector-parser', dependency: 'postcss-selector-parser', title: 'postcss-selector-parser: Quadratic complexity in selector parsing allows CPU exhaustion', url: 'https://github.com/advisories/GHSA-67xj-gfww-g738', severity: 'moderate', range: '>=7.0.0 <7.1.8' }
    const selectorShape = (keepOlder) => (v) => {
      const finding = v['postcss-selector-parser']
      finding.via = [...(keepOlder ? finding.via : []), { ...selectorAdvisory }]
      finding.range = '7.0.0 - 7.1.7'
    }
    const selectorRows = NPM_BUNDLED_TRIAGED_FINDINGS['postcss-selector-parser']
    const beforeSelector = { ...decided, npmBundledFindings: { ...NPM_BUNDLED_TRIAGED_FINDINGS, 'postcss-selector-parser': { ...selectorRows, advisories: selectorRows.advisories.filter((row) => row.url !== selectorAdvisory.url) } } }
    for (const keepOlder of [false, true]) {
      const value = semverMutate(selectorShape(keepOlder))
      for (const mode of ['fail', 'report']) {
        assert.deepEqual(consumerEvaluate(value, mode, decided).untriagedRuntimeFindings ?? [], [], `選擇器解析的新一則逐則認列(${mode})→ 過、不提醒`)
        for (const [why, pattern, fn] of [
          ['範圍改了', /postcss-selector-parser finding has advisories that are not verified:drifted:/, (v) => { v['postcss-selector-parser'].via.at(-1).range = '>=7.0.0 <7.2.0' }],
          ['嚴重度改了', /postcss-selector-parser finding has advisories that are not verified:drifted:/, (v) => { v['postcss-selector-parser'].via.at(-1).severity = 'high'; v['postcss-selector-parser'].severity = 'high' }],
          ['落在專案自己的相依', /postcss-selector-parser finding is not on the npm-bundled postcss-selector-parser node/, (v) => { v['postcss-selector-parser'].nodes = ['node_modules/postcss-selector-parser'] }],
        ]) assert.throws(() => consumerEvaluate(semverMutate((v) => { selectorShape(keepOlder)(v); fn(v) }), mode, decided), pattern, `選擇器解析的新一則 ${why}(${mode})→ 照擋`)
      }
      assert.throws(() => consumerEvaluate(value, 'fail', beforeSelector), /postcss-selector-parser finding has advisories that are not verified:not-in-allowlist:https:\/\/github\.com\/advisories\/GHSA-67xj-gfww-g738/, '拿掉這一列 = 2026-12-22 CI 停在安裝步驟的那一句')
      assert.ok(consumerReleaseAdvisoryNotice(consumerEvaluate(value, 'report', beforeSelector)).join('\n').includes('GHSA-67xj-gfww-g738'), '拿掉這一列 → 使用端只提醒、指名這一則')
    }
    // 沒認列它的版本(= 發版後才公布):同一份真實形狀 → 設計系統照擋;使用端放行並逐筆提醒三筆。中間層 init-package-json 自己沒有通報,
    // 原本判不到新的一則而照擋(2026-12-22 產品端用 beta.168 候選實跑 setup:all 被擋在這裡)。四個反例各動一個條件,照擋。
    const beforePromzard = { ...decided, npmBundledFindings: Object.fromEntries(Object.entries(NPM_BUNDLED_TRIAGED_FINDINGS).filter(([name]) => !['promzard', 'init-package-json'].includes(name))) }
    assert.throws(() => consumerEvaluate(semverMutate(promzardShape), 'fail', beforePromzard), /unremediated high\/moderate finding:(promzard|init-package-json)/, '設計系統自己:新的一則照擋')
    const promzardReceipt = consumerEvaluate(semverMutate(promzardShape), 'report', beforePromzard)
    assert.deepEqual(promzardReceipt.untriagedRuntimeFindings.map((item) => item.name), ['init-package-json', 'npm', 'promzard'], '使用端:新一則、中間層、npm 都放行、都列出')
    const promzardNotice = consumerReleaseAdvisoryNotice(promzardReceipt).join('\n')
    assert.ok(['init-package-json', 'npm', 'promzard', 'GHSA-fc4x-77cm-c82f'].every((text) => promzardNotice.includes(text)), '提醒指名三筆與那一則通報')
    for (const [why, pattern, fn] of [
      ['critical', /unremediated critical finding:/, (v) => { for (const name of ['promzard', 'init-package-json', 'npm']) v[name].severity = 'critical'; v.promzard.via[0].severity = 'critical' }],
      ['漏到專案自己的樹(新一則那筆)', /unremediated high\/moderate finding:/, (v) => { v.promzard.nodes.push('node_modules/promzard') }],
      ['漏到專案自己的樹(中間層)', /unremediated high\/moderate finding:/, (v) => { v['init-package-json'].nodes.push('node_modules/init-package-json') }],
      ['中間層經由報告裡沒有的套件', /unremediated high\/moderate finding:/, (v) => { v['init-package-json'].via.push('left-pad') }],
      ['中間層不再經由新一則', /unremediated high\/moderate finding:init-package-json/, (v) => { v['init-package-json'].via = ['semver'] }],
      ['同一份報告裡已認列的通報改了範圍', /npm audit semver finding has advisories that are not verified:drifted:/, (v) => { v.semver.via[0].range = '>=7.0.0 <7.9.0' }],
    ]) assert.throws(() => consumerEvaluate(semverMutate((v) => { promzardShape(v); fn(v) }), 'report', beforePromzard), pattern, `使用端:${why} → 照擋`)
    // 消費端(已發布版本)對「中間那一層」:新一則打在最裡面的內建套件時,經由它的每一層(自己沒有新通報)也要跟著列,不得擋 ——
    // 上面 promzard 對沒認列它的版本就是這個形狀。經由鏈互相指(npm 內建樹真的有環)也要收斂;鏈上沒有任何新一則 → 照擋。
    const bundled = (name, via, effects) => ({ name, severity: 'moderate', isDirect: false, via, effects, range: '*', nodes: [`node_modules/npm/node_modules/${name}`], fixAvailable: false })
    const chain = (leafVia, tweak = () => {}) => semverMutate((v) => {
      v.ssri = bundled('ssri', leafVia, ['@npmcli/git'])
      v['@npmcli/git'] = bundled('@npmcli/git', ['ssri', '@npmcli/agent'], ['@npmcli/agent', 'npm', 'pacote'])
      v['@npmcli/agent'] = bundled('@npmcli/agent', ['@npmcli/git'], ['@npmcli/git', 'npm'])
      v.pacote.via = [...v.pacote.via, '@npmcli/git']
      v.npm.via = [...v.npm.via, '@npmcli/git', '@npmcli/agent']
      tweak(v)
    })
    const newLeaf = [{ source: 1299005, name: 'ssri', dependency: 'ssri', title: 'fixture', url: 'https://github.com/advisories/GHSA-ssri-0000-0005', severity: 'moderate', range: '<14.0.0' }]
    assert.throws(() => consumerEvaluate(chain(newLeaf), 'fail', decided), /npm audit (contains an unremediated high\/moderate finding:(ssri|@npmcli\/git)|pacote finding)/, '設計系統自己:新一則與經由它的每一層照擋')
    const chained = consumerEvaluate(chain(newLeaf), 'report', decided).untriagedRuntimeFindings
    assert.deepEqual(chained.map((item) => item.name), ['@npmcli/agent', '@npmcli/git', 'npm', 'pacote', 'ssri'], '消費端:新一則與經由它的每一層都放行、都列出')
    assert.throws(() => consumerEvaluate(semverMutate((v) => {
      v.npm.via.push({ source: 1299006, name: 'npm', dependency: 'npm', title: 'fixture', url: 'https://github.com/advisories/GHSA-npm0-0000-0006', severity: 'moderate', range: '*' })
    }), 'report', decided), /npm metavulnerability differs/, 'npm 自己帶的通報(不是經由內建套件)→ 照擋')
    assert.throws(() => consumerEvaluate(chain(['@npmcli/git'], (v) => { v['@npmcli/git'].effects.push('ssri') }), 'report', decided), /unremediated high\/moderate finding:(ssri|@npmcli\/git|@npmcli\/agent)|pacote finding/, '一圈互相指、沒有任何新一則 = 形狀變了 → 照擋')
    assert.throws(() => consumerEvaluate(chain(newLeaf, (v) => { v['@npmcli/agent'].via.push('left-pad') }), 'report', decided), /unremediated high\/moderate finding:@npmcli\/agent|pacote finding has advisories/, '其中一層還經由報告裡沒有的套件 → 照擋')
    assert.throws(() => consumerEvaluate(chain(newLeaf, (v) => { v['@npmcli/agent'].nodes.push('node_modules/@npmcli/agent') }), 'report', decided), /unremediated high\/moderate finding:|pacote finding has advisories/, '其中一層落在專案自己的相依 → 照擋')
    const newPlusChanged = semverMutate((v) => {
      v.semver.via[0].range = '>=7.0.0 <7.9.0'
      v.semver.via.push({ source: 1299004, name: 'semver', dependency: 'semver', title: 'fixture', url: 'https://github.com/advisories/GHSA-new0-0000-0004', severity: 'moderate', range: '<7.9.0' })
    })
    assert.throws(() => consumerEvaluate(newPlusChanged, 'report', decided), /npm audit semver finding/, '同一筆裡有新一則、也有已認列的被改了 → 照擋')
    // 2026-12-16(整合分支 2b55fa96b 的 Verify fresh consumer https-open 對照組 (a) 紅):放行的那一筆有很多則沒認列時,提醒要逐則指名每一則
    // 「為什麼沒過」(not-in-allowlist:<網址>)。原本理由截在 400 字,拿掉 22 列 tar 豁免時只印得出前 4 則,使用端看不到其餘沒認列的、對照組也指名不到。
    // 選列與 Verify fresh consumer 對照組 (a) 同一支(registry-install-verification.mjs selectAdvisoryControlRows):拿掉現在放行的豁免列 →
    // 收據的 reason 照原樣、提醒逐列印出 not-in-allowlist:<網址>(對照組 (a) 判的就是這一句)。
    const allowingRows = selectAdvisoryControlRows(decidedDispositions(), dayOffset(0))
    assert.ok(allowingRows.length > 4, `現在放行的豁免列要超過 4 列才量得到截斷(實有 ${allowingRows.length})`)
    const allowingUrls = new Set(allowingRows.map((row) => row.url))
    const withoutAllowing = consumerEvaluate(dec16, 'report', { ...decided, tarAdvisoryDispositions: decidedDispositions().filter((row) => !allowingUrls.has(row.url)) })
    assert.ok(withoutAllowing.untriagedRuntimeFindings.some((item) => item.name === 'tar'), '消費端:拿掉放行的豁免列 → tar 那筆列進提醒')
    const tarNotice = consumerReleaseAdvisoryNotice(withoutAllowing).join('\n')
    const tarUnnamed = allowingRows.filter((row) => !tarNotice.includes(`not-in-allowlist:${row.url}`)).map((row) => row.url)
    assert.deepEqual(tarUnnamed, [], `提醒要逐列指名 not-in-allowlist(${allowingRows.length} 列;漏 ${tarUnnamed.length} 列)`)
    // BL-645(同族,41635a43a 只修了收據那一處):只報告的弱點稽核(runVulnerabilityAuditUnderPolicy)把錯誤理由截在 600 字,
    // 理由同樣是逐則 not-in-allowlist:<網址> 清單。同一組選列、設計系統自己的判法(fail)拿掉放行的豁免列 → 丟出的理由逐列指名;
    // 兩個只報告政策的收據 reason 與印出的那一行都要逐列指名(截斷放回去 → 紅「漏 N 列」)
    const enforceWithoutAllowing = () => consumerEvaluate(dec16, 'fail', { ...decided, tarAdvisoryDispositions: decidedDispositions().filter((row) => !allowingUrls.has(row.url)) })
    let enforceReason = ''
    try { enforceWithoutAllowing() } catch (error) { enforceReason = String(error?.message || error) }
    assert.ok(enforceReason.length > 600 && allowingRows.every((row) => enforceReason.includes(`not-in-allowlist:${row.url}`)), `對照組前提:拿掉放行列後丟出的理由逐列指名、而且超過 600 字才量得到截斷(實有 ${enforceReason.length} 字)`)
    for (const policy of ['report-render-only-reference', 'report-protected-base-verifier']) {
      const reported = []
      const reportOnlyReceipt = runVulnerabilityAuditUnderPolicy(policy, enforceWithoutAllowing, { report: (line) => reported.push(line) })
      const reasonUnnamed = allowingRows.filter((row) => !reportOnlyReceipt.reason.includes(`not-in-allowlist:${row.url}`)).map((row) => row.url)
      const lineUnnamed = allowingRows.filter((row) => !reported.join('\n').includes(`not-in-allowlist:${row.url}`)).map((row) => row.url)
      assert.deepEqual({ reasonUnnamed, lineUnnamed }, { reasonUnnamed: [], lineUnnamed: [] }, `${policy}:只報告的收據與印出的那一行要逐列指名 not-in-allowlist(${allowingRows.length} 列;收據漏 ${reasonUnnamed.length} 列、印出漏 ${lineUnnamed.length} 列)`)
      assert.equal(reportOnlyReceipt.reason, enforceReason, `${policy}:收據的 reason 照原樣`)
    }
    const triagedRows = releaseTriagedAdvisoryRows(decided)
    const rfgr = dec16.vulnerabilities.semver.via[0]
    assert.equal(classifyAdvisoryAgainstRelease(rfgr, triagedRows), 'known')
    assert.equal(classifyAdvisoryAgainstRelease({ ...rfgr, range: '>=7.0.0 <7.9.0' }, triagedRows), 'changed')
    assert.equal(classifyAdvisoryAgainstRelease({ ...rfgr, severity: 'high' }, triagedRows), 'changed')
    assert.equal(classifyAdvisoryAgainstRelease({ ...rfgr, source: 1299009 }, triagedRows), 'known', '只換了 npm 內部紀錄號 = 同一則(已發布的版本不因換號擋住使用端)')
    assert.equal(classifyAdvisoryAgainstRelease({ ...rfgr, url: 'https://github.com/advisories/GHSA-new0-0000-0009' }, triagedRows), 'changed', '同號換了公告網址 → 照擋')
    assert.equal(classifyAdvisoryAgainstRelease({ ...rfgr, source: 1299003, url: 'https://github.com/advisories/GHSA-new0-0000-0003' }, triagedRows), 'new')
    assert.equal(classifyAdvisoryAgainstRelease(rfgr, releaseTriagedAdvisoryRows({ semverAdvisoryDispositions: [] })), 'new', '166 沒認列這一則 → 新一則')
    // 紅面(形狀出界 / 竄改 / user 同意過的到期):消費端照擋,每格只動一個條件
    assert.throws(() => consumerEvaluate(semverMutate((v) => { v.semver.nodes.push('node_modules/semver') }), 'report'), /npm-bundled semver node/, '專案自己的 semver 也受影響 → 照擋')
    assert.throws(() => consumerEvaluate(semverMutate((v) => { v.semver.effects.push('eslint') }), 'report'), /npm-bundled semver node/, '影響範圍出了治理用 npm 樹 → 照擋')
    assert.throws(() => consumerEvaluate(semverMutate((v) => { v.npm.nodes = ['node_modules/npm', 'node_modules/foo/node_modules/npm'] }), 'report', decided), /npm metavulnerability differs/, 'npm 節點被換 → 照擋')
    assert.throws(() => consumerEvaluate(semverMutate((v) => { v.npm.via = [...v.npm.via, 'left-pad'] }), 'report', decided), /npm metavulnerability differs/, 'npm 經由報告裡沒有的套件 → 照擋')
    assert.throws(() => consumerEvaluate(newBundled, 'report', { semverAdvisoryDispositions: decidedSemverDispositions(), installedOverlayReceipt: { ...runtimeReceipt, npmVersion: '11.20.0' } }), /cannot be judged without the certified/, '裝上的 npm 不是認證版 → 不分流、照擋')
    assert.throws(() => consumerEvaluate(dec16, 'report', { installedOverlayReceipt: { ...runtimeReceipt, treeDigest: 'd'.repeat(64) } }), /without matching runtime and installed-tree receipts/, '治理用 npm 的樹與收據對不上 → 照擋')
    assert.throws(() => consumerEvaluate(semverMutate((v) => { v.semver.severity = 'critical'; v.semver.via[0].severity = 'critical' }), 'report'), /unremediated critical finding:semver/, 'critical 照擋')
    assert.throws(() => consumerEvaluate(dec16, 'report', { semverAdvisoryDispositions: decidedSemverDispositions({ expiresOn: dayOffset(-1) }) }), /accepted-risk-expired:https:\/\/github\.com\/advisories\/GHSA-rfgr-cjwv-66j6/, 'user 同意過、已到期的接受風險照擋')
    // 根樹的新一則(專案自己改得到)→ 消費端照擋
    const rootFinding = semverMutate((v) => {
      v['left-pad'] = { name: 'left-pad', severity: 'moderate', isDirect: true, via: [{ source: 1299002, name: 'left-pad', dependency: 'left-pad', title: 'fixture', url: 'https://github.com/advisories/GHSA-left-0000-0002', severity: 'moderate', range: '<2.0.0' }],
        effects: [], range: '<2.0.0', nodes: ['node_modules/left-pad'], fixAvailable: true }
    })
    assert.throws(() => consumerEvaluate(rootFinding, 'report', { semverAdvisoryDispositions: decidedSemverDispositions() }), /unremediated high\/moderate finding:left-pad/, '專案自己的相依 → 照擋')
    // 純函式:修補層別名推不出來(收據不完整)= 只認 npm 內建樹,tar(含別名節點)不算,牽連 npm、semver 一起出界
    assert.deepEqual([...governanceNpmRuntimeConfinedFindings(dec16.vulnerabilities, { aliasNodes: [] })].filter((name) => ['tar', 'npm', 'semver'].includes(name)), [], '別名推不出來 → tar / npm / semver 都不算在裡面')
    assert.ok(governanceNpmRuntimeConfinedFindings(dec16.vulnerabilities, { aliasNodes: ['node_modules/npm-runtime-tar-patch', 'node_modules/npm-runtime-brace-expansion-patch'] }).has('semver'), '別名已驗 → semver 在裡面')
    assert.ok(GOVERNANCE_VULNERABILITY_POLICIES.includes(CONSUMER_RELEASE_VULNERABILITY_POLICY) && runVulnerabilityAuditUnderPolicy(CONSUMER_RELEASE_VULNERABILITY_POLICY, () => 'ran') === 'ran', '消費端政策照 enforce 直接跑,錯誤不吞')
    assert.throws(() => runVulnerabilityAuditUnderPolicy(CONSUMER_RELEASE_VULNERABILITY_POLICY, () => { throw new Error('GOV-X:boom') }), /GOV-X:boom/)
  }
  // 認列綁套件名:同形狀、不在清單上的名字一律是未處理的發現,必紅且指名。
  for (const name of ['http-cache-semantics', 'postcss-selector-parser']) {
    const renamed = structuredClone(report)
    const finding = renamed.vulnerabilities[name]
    delete renamed.vulnerabilities[name]
    renamed.vulnerabilities[`${name}-x`] = { ...finding, name: `${name}-x` }
    assert.throws(() => evaluate(renamed), new RegExp(`unremediated high/moderate finding:${name}-x`), `${name}:沒有認列的同形狀 finding 必紅`)
  }

  // Advisory-endpoint failure must report itself, not masquerade as a schema problem
  // (2026-09-04): when the registry advisory service is down, `npm audit --json` emits
  // `{"message":"503 Service Unavailable - POST .../security/advisories/bulk","method":"POST","uri":...}`.
  // That parses as JSON, so the old code fell through to the schema invariant and told the reader
  // the schema was unsupported — sending them to check the npm version instead of re-running.
  // Still fails closed; only the diagnosis changes.
  assert.throws(
    () => evaluate(JSON.stringify({
      message: '503 Service Unavailable - POST https://registry.npmjs.org/-/npm/v1/security/advisories/bulk - Service Unavailable',
      method: 'POST',
      uri: 'https://registry.npmjs.org/-/npm/v1/security/advisories/bulk',
    })),
    /advisory endpoint failed:503 Service Unavailable/,
  )
  // An unrecognised payload names its top-level keys instead of blaming the schema.
  assert.throws(
    () => evaluate(JSON.stringify({ someOtherShape: true, code: 'E500' })),
    /unrecognised audit payload\(keys:someOtherShape,code\)/,
  )
  // A real report that merely lacks the expected version still reports as a schema problem.
  assert.throws(
    () => evaluate({ auditReportVersion: 3, vulnerabilities: {}, metadata: { vulnerabilities: {} } }, { exitStatus: 0 }),
    /JSON schema is unsupported/,
  )

  const extraHigh = structuredClone(report)
  extraHigh.vulnerabilities.unknown = {
    name: 'unknown',
    severity: 'high',
    isDirect: false,
    via: [],
    effects: [],
    range: '*',
    nodes: ['node_modules/unknown'],
  }
  extraHigh.metadata.vulnerabilities.high = 2
  extraHigh.metadata.vulnerabilities.total = 4
  assert.throws(() => evaluate(extraHigh), /unremediated high\/moderate finding:unknown/)

  // npm 那筆的 range 是 registry 依 npm 版本清單算的,上游一發版就變:只驗治理版仍在範圍裡,其餘不釘。
  const registryAfterNpm1210 = structuredClone(report)
  registryAfterNpm1210.vulnerabilities.npm.range = '<=10.9.8 || 11.0.0-pre.0 - 11.21.3 || 12.0.0-pre.0.0 - 12.0.2'
  assert.deepEqual(evaluate(registryAfterNpm1210).remediatedFindings, ['brace-expansion', 'http-cache-semantics', 'ip-address', 'npm', 'postcss-selector-parser', 'tar', 'undici'], '上游發版只動 12.x 尾巴 → 必須放行')

  const everyNpmListed = structuredClone(report)
  everyNpmListed.vulnerabilities.npm.range = '>=1.1.70'
  assert.ok(evaluate(everyNpmListed).remediatedFindings.includes('npm'), '只經 tar、每一版 npm 都受影響(其餘通報撤回後的形狀;tar 的每一則另外逐則判)→ 放行')

  const governedNotListed = structuredClone(report)
  governedNotListed.vulnerabilities.npm.range = '<=10.9.8 || 12.0.0-pre.0.0 - 12.0.2'
  assert.throws(() => evaluate(governedNotListed), /npm metavulnerability differs/, '治理版不在範圍 = overlay 的前提變了 → 必紅')

  for (const [why, fn] of [
    ['變成間接相依', (npm) => { npm.isDirect = false }],
    ['影響到 npm 以外的上層', (npm) => { npm.effects = ['npm-check'] }],
    ['帶自己的通報', (npm) => { npm.via = ['tar', { source: 1299997, name: 'npm', dependency: 'npm', url: 'https://github.com/advisories/GHSA-npm0-0000-0001', severity: 'high', range: '*' }] }],
    ['一條經由都沒有', (npm) => { npm.via = [] }],
  ]) {
    const drifted = structuredClone(report)
    fn(drifted.vulnerabilities.npm)
    assert.throws(() => evaluate(drifted), /npm metavulnerability differs/, `npm 那筆${why} → 必紅`)
  }

  const viaNotOnlyTar = structuredClone(registryAfterNpm1210)
  viaNotOnlyTar.vulnerabilities.npm.via = ['tar', 'minimatch']
  assert.throws(() => evaluate(viaNotOnlyTar), /npm metavulnerability differs/, '多一條 via = 新的曝險路徑 → 必紅')

  const unsupportedClause = structuredClone(report)
  unsupportedClause.vulnerabilities.npm.range = '<=10.9.8 || ^11.0.0'
  assert.throws(() => evaluate(unsupportedClause), /unsupported comparator in npm audit range:\^11\.0\.0/, '不認得的子句形狀一律 fail closed,且指名那個子句')

  assert.throws(() => evaluate('not-json'), /did not produce closed JSON/)
  assert.throws(() => evaluate(report, { exitStatus: 0 }), /exit status differs/)
  assert.throws(
    () => evaluate(report, {
      installedOverlayReceipt: { ...installedOverlayReceipt, identityDigest: 'd'.repeat(64) },
    }),
    /matching runtime and installed-tree receipts/,
  )
})

test('metavulnerability range evaluator:最小子句求值器的判定表(兩面:該涵蓋必涵蓋、該排除必排除)', () => {
  const table = [
    // [range, version, 期望]
    ['<=10.9.8 || 11.0.0-pre.0 - 11.19.0 || >=12.0.0-pre.0.0', '11.19.0', true],   // 2026-08-28 起的舊字串
    ['<=10.9.8 || 11.0.0-pre.0 - 11.19.0 || >=12.0.0-pre.0.0', '11.19.1', false],
    ['<=10.9.8 || 11.0.0-pre.0 - 11.19.0 || 12.0.0-pre.0.0 - 12.0.2', '11.19.0', true],  // 2026-09-22 17:11Z 起的新字串
    ['<=10.9.8 || 11.0.0-pre.0 - 11.19.0 || 12.0.0-pre.0.0 - 12.0.2', '11.19.1', false],
    ['<=10.9.8 || 11.0.0-pre.0 - 11.19.0 || 12.0.0-pre.0.0 - 12.0.2', '12.0.2', true],
    ['<=10.9.8 || 11.0.0-pre.0 - 11.19.0 || 12.0.0-pre.0.0 - 12.0.2', '12.1.0', false],
    ['<=10.9.8 || 11.0.0-pre.0 - 11.19.0 || 12.0.0-pre.0.0 - 12.0.2', '10.9.8', true],
    ['<=10.9.8 || 11.0.0-pre.0 - 11.19.0 || 12.0.0-pre.0.0 - 12.0.2', '10.9.9', false],
    ['11.0.0-pre.0 - 11.19.0', '11.0.0', true],       // hyphen 範圍下界是 prerelease:正式版 11.0.0 在範圍內
    ['11.0.0-pre.0 - 11.19.0', '11.0.0-pre.0', true],
    ['11.0.0-pre.1 - 11.19.0', '11.0.0-pre.0', false], // prerelease 識別字逐段比
    ['>=11.0.0 <11.19.1', '11.19.0', true],            // 子句內空白 = AND
    ['>=11.0.0 <11.19.1', '11.19.1', false],
    ['*', '0.0.1', true],
    ['=11.19.0', '11.19.0', true],
    ['11.19.0', '11.19.1', false],
  ]
  for (const [range, version, expected] of table) {
    assert.equal(metavulnerabilityRangeCovers(range, version), expected, `${JSON.stringify(range)} covers ${version}`)
  }
  assert.throws(() => metavulnerabilityRangeCovers('^11.0.0', '11.19.0'), /unsupported comparator/)
  assert.throws(() => metavulnerabilityRangeCovers('~11.19', '11.19.0'), /unsupported comparator/)
  assert.throws(() => metavulnerabilityRangeCovers('', '11.19.0'), /non-empty string/)
  assert.throws(() => metavulnerabilityRangeCovers('<=11.x', '11.19.0'), /unsupported comparator/)
  assert.equal(compareGovernedVersions('11.19.0', '11.19.0'), 0)
  assert.equal(compareGovernedVersions('11.19.0-pre.0', '11.19.0'), -1)
  assert.equal(compareGovernedVersions('11.19.0', '11.19.0-pre.0'), 1)
  assert.equal(compareGovernedVersions('12.0.0-pre.0.0', '12.0.0-pre.0'), 1)
  assert.equal(compareGovernedVersions('11.19.0-alpha', '11.19.0-1'), 1) // 數字識別字 < 字串識別字(semver §11)
})

test('runtime prerequisites fail before any verified-runtime acquisition or repository mutation', async () => {
  const present = (_command, _args, options) => {
    assert.equal(options.shell, false)
    return { status: 0 }
  }
  assert.deepEqual(assertSupportedSetupRuntime({ platform: 'linux', nodeVersion: '22.13.0', runner: present }), {
    platform: 'linux',
    nodeVersion: '22.13.0',
    executables: [...SETUP_GOVERNANCE_REQUIRED_EXECUTABLES],
  })
  assert.deepEqual(assertSupportedSetupRuntime({ platform: 'linux', nodeVersion: '23.0.0', runner: present }).nodeVersion, '23.0.0')
  assert.throws(() => assertSupportedSetupRuntime({ platform: 'linux', nodeVersion: '22.12.99', runner: present }), /Node\.js 22\.13\.0 or newer/)
  assert.throws(() => assertSupportedSetupRuntime({ platform: 'linux', nodeVersion: '22.13.0-rc.1', runner: present }), /Node\.js 22\.13\.0 or newer/)
  assert.throws(() => assertSupportedSetupRuntime({ platform: 'linux', nodeVersion: 'not-a-version', runner: present }), /Node\.js 22\.13\.0 or newer/)
  assert.throws(
    () => assertSupportedSetupRuntime({
      platform: 'linux',
      nodeVersion: '22.13.0',
      runner: command => ({ status: command.endsWith('/jq') || command.endsWith('/python3') ? 127 : 0 }),
    }),
    /missing required setup executables: jq, python3/,
  )
  let runtimeFactoryCalled = false
  await assert.rejects(
    () => runGovernanceSetup({
      root: process.cwd(),
      platform: 'linux',
      nodeVersion: '22.12.0',
      runner: present,
      runtimeFactory: async () => { runtimeFactoryCalled = true },
    }),
    /Node\.js 22\.13\.0 or newer/,
  )
  assert.equal(runtimeFactoryCalled, false)
})

test('canonical execution runtime is the single machine SSOT for setup, package engines, cloud CI and devcontainer fail-closed setup', () => {
  const wiring = JSON.parse(readFileSync('packages/design-system/ds-canonical/templates/product-provider-wiring.json', 'utf8'))
  const wiringSchema = JSON.parse(readFileSync('packages/design-system/ds-canonical/templates/product-provider-wiring.schema.json', 'utf8'))
  const runtime = wiring.executionRuntime
  assert.equal(wiring.schemaVersion, 7)
  assert.equal(wiringSchema.$id, 'https://qijenchen.dev/schemas/product-provider-wiring-v7.json')
  assert.equal(wiringSchema.properties.schemaVersion.const, wiring.schemaVersion)
  assert.deepEqual(runtime, {
    schemaVersion: 2,
    engine: 'node-posix-toolchain-v2',
    minimumNodeVersion: '22.13.0',
    exactNpmVersion: '11.21.3',
    supportedHostPlatforms: ['darwin', 'linux'],
    nativeWindowsPolicy: 'unsupported-fail-closed',
    windowsCompatibilityEnvironments: ['devcontainer-linux', 'wsl2-linux'],
    requiredExecutables: ['bash', 'git', 'jq', 'node', 'perl', 'python3'],
    requiredPathClasses: ['plain', 'space-containing'],
  })
  assert.equal(SETUP_GOVERNANCE_MINIMUM_NODE_VERSION, runtime.minimumNodeVersion)
  // BL-582:消費端契約(runtime.exactNpmVersion)= DS 自己鎖的治理版 npm(0.1.0-beta.168 起;167 那一版契約曾是歷史認證版 11.19.0,
  // 因為下游 166 → 167 由 166 的程式執行、它不對齊 devDependencies.npm)。歷史認證版仍在認證清單裡,給還沒升上 168 的下游。
  assert.equal(runtime.exactNpmVersion, SETUP_GOVERNANCE_EXACT_NPM_VERSION, 'the consumer execution runtime pins the governed npm')
  assert.equal(SETUP_GOVERNANCE_CERTIFIED_NPM_VERSIONS[0], SETUP_GOVERNANCE_EXACT_NPM_VERSION, 'the governed npm heads the certified list')
  assert.equal(wiringSchema.properties.executionRuntime.properties.minimumNodeVersion.const, runtime.minimumNodeVersion)
  assert.equal(wiringSchema.properties.executionRuntime.properties.exactNpmVersion.const, runtime.exactNpmVersion)
  assert.ok(wiringSchema.properties.executionRuntime.required.includes('minimumNodeVersion'))
  assert.ok(wiringSchema.properties.executionRuntime.required.includes('exactNpmVersion'))

  const templatePackage = JSON.parse(readFileSync('template/ds-product-template/package.json', 'utf8'))
  assert.equal(templatePackage.engines.node, `>=${runtime.minimumNodeVersion}`)
  assert.equal(templatePackage.devDependencies.npm, runtime.exactNpmVersion)

  const compare = (leftVersion, rightVersion) => {
    const left = leftVersion.split('.').map(Number)
    const right = rightVersion.split('.').map(Number)
    for (let index = 0; index < 3; index += 1) {
      if (left[index] !== right[index]) return left[index] - right[index]
    }
    return 0
  }
  const atLeast = (value, minimum) => {
    return compare(value, minimum) >= 0
  }

  const authorityPackage = JSON.parse(readFileSync('package.json', 'utf8'))
  const authorityAppPackage = JSON.parse(readFileSync('apps/template/package.json', 'utf8'))
  const authorityLock = JSON.parse(readFileSync('package-lock.json', 'utf8'))
  assert.equal(authorityPackage.packageManager, `npm@${SETUP_GOVERNANCE_EXACT_NPM_VERSION}`)
  assert.equal(authorityPackage.devDependencies.npm, SETUP_GOVERNANCE_EXACT_NPM_VERSION)
  assert.equal(authorityLock.packages[''].devDependencies.npm, SETUP_GOVERNANCE_EXACT_NPM_VERSION)
  assert.equal(authorityLock.packages['node_modules/npm'].version, SETUP_GOVERNANCE_EXACT_NPM_VERSION)
  assert.equal(
    authorityLock.packages['node_modules/npm'].resolved,
    `https://registry.npmjs.org/npm/-/npm-${SETUP_GOVERNANCE_EXACT_NPM_VERSION}.tgz`,
  )
  assert.match(authorityLock.packages['node_modules/npm'].integrity, /^sha512-[A-Za-z0-9+/]+={0,2}$/)
  for (const dependency of ['vite', '@vitejs/plugin-react']) {
    assert.equal(templatePackage.devDependencies[dependency], authorityAppPackage.devDependencies[dependency])
  }
  const authorityAppViteLock = authorityLock.packages['apps/template/node_modules/vite']
    ?? authorityLock.packages['node_modules/vite']
  assert.equal(authorityAppViteLock.version, authorityAppPackage.devDependencies.vite)
  const pluginReactMajor = authorityLock.packages['apps/template/node_modules/@vitejs/plugin-react'].version.split('.')[0]
  assert.match(authorityAppPackage.devDependencies['@vitejs/plugin-react'], new RegExp(`^\\^${pluginReactMajor}\\.`))

  const lockedToolchain = [
    authorityLock.packages['node_modules/npm'],
    authorityLock.packages['node_modules/eslint'],
    authorityAppViteLock,
    authorityLock.packages['apps/template/node_modules/@vitejs/plugin-react'],
  ]
  const lockedNode22Minima = lockedToolchain.flatMap(tool => (
    [...tool.engines.node.matchAll(/(?:>=|\^)\s*(22\.\d+\.\d+)/g)].map(match => match[1])
  ))
  assert.equal(lockedNode22Minima.length, lockedToolchain.length)
  const lockedToolchainMinimum = lockedNode22Minima.sort(compare).at(-1)
  assert.equal(runtime.minimumNodeVersion, lockedToolchainMinimum)
  assert.equal(authorityPackage.engines.node, `>=${runtime.minimumNodeVersion}`)
  assert.equal(authorityLock.packages[''].engines.node, `>=${runtime.minimumNodeVersion}`)

  const upgradeEvidenceSchema = JSON.parse(readFileSync('scripts/schemas/upgrade-evidence-receipt.schema.json', 'utf8'))
  // 升級收據的 toolchain 記的是 protected base(消費端)的 npm,跟消費端契約走
  assert.equal(upgradeEvidenceSchema.$defs.toolchain.properties.npm.const, runtime.exactNpmVersion)
  // The invariant here is the version binding: the generator string must carry the canonical
  // exact npm version. Re-listing the flags would duplicate their SSOT, and that duplicate is
  // exactly what went stale when `--prefer-online` was added to the canonical command (#63).
  assert.equal(
    PRODUCT_TEMPLATE_PACKAGE_LOCK_GENERATOR,
    `npm@${runtime.exactNpmVersion} ${PRODUCT_TEMPLATE_PACKAGE_LOCK_NPM_COMMAND.join(' ')}`,
  )

  // 每個 workflow / dev container / Netlify 都等於 .node-version 那一版,由 scripts/gates/static/node-version-ssot-invariant.mjs 守(CI verify-static);
  // 這裡只守另一條:那一版要滿足 canonical 最低 Node(確切版號,不准只寫主版號)。
  const pinnedNode = readFileSync('scripts/.node-version', 'utf8').trim()
  assert.match(pinnedNode, /^\d+\.\d+\.\d+$/, 'managed scripts/.node-version must pin an exact Node version')
  assert.ok(atLeast(pinnedNode, runtime.minimumNodeVersion), 'managed scripts/.node-version is below the canonical minimum')
  assert.match(readFileSync('template/ds-product-template/.github/workflows/audit.yml', 'utf8'), /npm ci --ignore-scripts/)
  assert.equal(existsSync('template/ds-product-template/.github/workflows/governance-anchor.yml'), false)

  const devcontainer = JSON.parse(readFileSync('template/ds-product-template/.devcontainer/devcontainer.json', 'utf8'))
  assert.match(devcontainer.image, /javascript-node:[0-9.]+-\d+@sha256:[a-f0-9]{64}$/)
  assert.deepEqual(devcontainer.postCreateCommand, ['node', '.devcontainer/post-create.mjs'])

  const setupSource = readFileSync('scripts/setup-governance.mjs', 'utf8')
  const bootstrapSource = readFileSync('scripts/lib/governance-dependency-bootstrap.mjs', 'utf8')
  assert.match(setupSource, /SETUP_GOVERNANCE_MINIMUM_NODE_VERSION = GOVERNANCE_DEPENDENCY_MINIMUM_NODE_VERSION/)
  assert.match(bootstrapSource, /stableVersionAtLeast\(nodeVersion, GOVERNANCE_DEPENDENCY_MINIMUM_NODE_VERSION\)/)
  for (const path of ['scripts/governance-check.mjs', 'scripts/refresh-fork-launchers.mjs']) {
    const body = readFileSync(path, 'utf8')
    assert.match(body, /executionRuntime\.minimumNodeVersion/)
    assert.match(body, /executionRuntime\.exactNpmVersion/)
    assert.ok(!body.includes(runtime.minimumNodeVersion), `${path}: canonical Node value must come from the authenticated manifest`)
    assert.ok(!body.includes(runtime.exactNpmVersion), `${path}: canonical npm value must come from the authenticated manifest`)
  }
})

test('consumer governance guide is canonical, protected, exact-hash managed and ordinary-sync eligible without taking product root docs', () => {
  const sourcePath = 'packages/design-system/ds-canonical/templates/consumer-governance.md'
  const destination = 'governance/consumer-governance.md'
  const guide = readFileSync(sourcePath, 'utf8')
  assert.match(guide, /upstream-managed, release-authenticated guide/)
  assert.match(guide, /Consumers already established on the current runtime\/bootstrap contract receive later guide updates/)
  assert.match(guide, /legacy v1 consumer[^\n]*cannot use its old updater/)
  assert.match(guide, /reviewed full-snapshot bootstrap PR/)
  assert.match(guide, /Product-owned root documentation stays product-owned/)
  assert.match(guide, /Node\.js 22\.13\.0 or newer/)
  // 指南寫的 npm = 消費端契約 = 治理版 npm(BL-582,0.1.0-beta.168 起);取常數不手寫版號,換版時指南沒跟上就紅
  assert.ok(guide.includes(`exact npm ${SETUP_GOVERNANCE_EXACT_NPM_VERSION} runtime`), 'the consumer guide names the governed npm')
  assert.match(guide, /scope=local-bootstrap/)
  assert.match(guide, /providerCertification=not-checked/)
  assert.match(guide, /externalActivationRequired=false/)
  assert.match(guide, /targetVerification=deferred/)
  assert.match(guide, /targetVerified=false/)
  assert.match(guide, /ready=false/)

  const builder = readFileSync('scripts/generators/build-fork-governance.mjs', 'utf8')
  assert.match(builder, /'governance\/consumer-governance\.md': join\(ROOT, 'packages\/design-system\/ds-canonical\/templates\/consumer-governance\.md'\)/)
  assert.match(builder, /const TEMPLATE_GOVERNANCE_PROJECTIONS = Object\.freeze\(\[[\s\S]*'governance\/consumer-governance\.md'/)
  assert.match(builder, /for \(const destination of TEMPLATE_GOVERNANCE_PROJECTIONS\) \{[\s\S]*cpSync\(MANAGED_FILE_SOURCES\[destination\], target\)/)

  const inventory = JSON.parse(readFileSync('infra/governance/inventory/managed-repos.json', 'utf8'))
  assert.deepEqual(
    inventory.ownershipPolicies['product-consumer'].rules.filter(rule => rule.pattern === destination),
    [{ pattern: destination, mode: 'upstream-managed', owner: 'design-system-governance' }],
  )
  for (const productDoc of ['README.md', 'CHANGELOG.md', 'CONTRIBUTING.md']) {
    assert.deepEqual(inventory.ownershipPolicies['product-consumer'].rules.filter(rule => rule.pattern === productDoc), [])
  }
  assert.equal(inventory.ownershipPolicies['product-consumer'].defaultMode, 'consumer-owned')

  const graph = JSON.parse(readFileSync('scripts/data/governance-build-graph.json', 'utf8'))
  const forkStage = graph.stages.find(stage => stage.id === 'fork-template')
  assert.ok(forkStage.sources.includes('packages/design-system/ds-canonical/templates/'))
  assert.ok(forkStage.outputs.includes('packages/design-system/ds-canonical/fork/'))
  assert.ok(forkStage.outputs.includes('template/ds-product-template/governance/'))

  const protectedRoots = JSON.parse(readFileSync('infra/governance/protected-root-classification.json', 'utf8'))
  const canonical = protectedRoots.entries.find(entry => entry.id === 'ds-canonical')
  const generated = protectedRoots.entries.find(entry => entry.id === 'template-governance-view')
  assert.equal(canonical.classification, 'canonical-source')
  assert.ok(!canonical.excludes.includes('packages/design-system/ds-canonical/templates'))
  assert.deepEqual([generated.path, generated.classification], ['template/ds-product-template/governance', 'generated-output'])

  const checker = readFileSync('scripts/governance-check.mjs', 'utf8')
  assert.match(
    checker,
    /const fixedGovernanceEntryNames = new Set\(\[\s*'a11y-debt-baseline\.json', 'consumer-governance\.md', 'content-debt-baseline\.json', 'ds-dev-warning-claims\.txt', 'lock\.json', 'lock\.schema\.json',\s*'npm-registry\.json', 'overlay\.md', 'package-skills\.json', 'shared-workspaces\.json',\s*\]\)/,
  )
  const refresh = readFileSync('scripts/refresh-fork-launchers.mjs', 'utf8')
  assert.match(refresh, /launcherDestination\.split\('\/'\)\.slice\(0, -1\)\.join\('\/'\)/)
  const upgradeVerifier = readFileSync('scripts/verify-upgrade-evidence.mjs', 'utf8')
  assert.match(upgradeVerifier, /from '\.\/lib\/consumer-control-plane-policy\.mjs'/)
  assert.deepEqual(PROTECTED_CONTROL_PLANE_EXACT_PATHS, ['.npmrc'])
  assert.deepEqual(PROTECTED_CONTROL_PLANE_PATH_PREFIXES, ['.github/', 'governance/bin/', 'scripts/'])
  assert.equal(PROTECTED_CONTROL_PLANE_PATH_PREFIXES.includes('governance/'), false)

  const mirrorPolicy = JSON.parse(readFileSync('scripts/data/published-template-mirror-policy.json', 'utf8'))
  assert.ok(mirrorPolicy.pathPrefixes.includes('governance/'))
})

test('consumer a11y runtime helpers stay aligned across fork, mirror, workflow, and fleet ownership inventories', async () => {
  // 清單由 audit-consumer-a11y.mjs 的**相對 import 閉包**機械推導,不再手列(2026-09-25:手列的兩項沒跟上
  // a11y-static-server 新增的 storybook-static-snapshot,mirror ALLOWLIST 因此漏列、release 的 mirror 閉包檢查會擋)。
  const { relativeRuntimeImports, runtimeDependencyCandidates } = await import('../lib/runtime-dependency-closure.mjs')
  const executor = 'scripts/audit-consumer-a11y.mjs'
  const seen = new Set([executor])
  const queue = [executor]
  while (queue.length > 0) {
    const importer = queue.shift()
    for (const dependency of relativeRuntimeImports(readFileSync(importer, 'utf8'))) {
      const { target } = runtimeDependencyCandidates(importer, dependency)
      if (seen.has(target)) continue
      seen.add(target)
      queue.push(target)
    }
  }
  const helpers = [...seen].filter(path => path !== executor).sort()
  // 推導不得是空的(0 項 = 什麼都沒比,不是「全部對齊」):已知的依賴必須都在推導結果裡
  for (const known of [
    'scripts/lib/a11y-static-server.mjs',
    'scripts/lib/canonical-path-containment.mjs',
    'scripts/lib/storybook-static-snapshot.mjs',
    'scripts/lib/launch-browser.mjs',
    'scripts/lib/static-route-registry.mjs',
    'scripts/lib/storybook-render-health.mjs',
  ]) assert.ok(helpers.includes(known), `${known}: missing from the derived consumer a11y import closure ${JSON.stringify(helpers)}`)
  const forkBuilder = readFileSync('scripts/generators/build-fork-governance.mjs', 'utf8')
  const mirrorBuilder = readFileSync('scripts/tools/build-published-template-mirror.mjs', 'utf8')
  const mirrorPolicy = JSON.parse(readFileSync('scripts/data/published-template-mirror-policy.json', 'utf8'))
  const mirrorWorkflow = readFileSync('.github/workflows/mirror-to-published-template.yml', 'utf8')
  const inventory = JSON.parse(readFileSync('infra/governance/inventory/managed-repos.json', 'utf8'))
  const productRules = inventory.ownershipPolicies['product-consumer'].rules

  for (const path of helpers) {
    const escaped = path.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    assert.match(forkBuilder, new RegExp(`['\"]${escaped}['\"]\\s*:`), `${path}: missing fork managed source`)
    assert.match(mirrorBuilder, new RegExp(`['\"]${escaped}['\"]`), `${path}: missing mirror allowlist source`)
    assert.equal(mirrorPolicy.exactPaths.filter(candidate => candidate === path).length, 1, `${path}: mirror policy must bind exactly once`)
    assert.deepEqual(
      productRules.filter(rule => rule.pattern === path),
      [{ pattern: path, mode: 'upstream-managed', owner: 'design-system-governance' }],
      `${path}: consumer fleet ownership must be exact and upstream-managed`,
    )
  }
  assert.match(mirrorWorkflow, /build-published-template-mirror\.mjs --out=/)
  assert.match(mirrorWorkflow, /published-template-mirror-policy\.json/)
})

test('consumer desired state uses one native Verify consumer gate without an App-gated updater environment', () => {
  const desired = JSON.parse(readFileSync('infra/governance/desired/github.json', 'utf8'))
  for (const profileName of ['product-consumer', 'published-template']) {
    const profile = desired.profiles[profileName]
    assert.deepEqual(profile.actionsWorkflowPermissions, {
      can_approve_pull_request_reviews: true,
      default_workflow_permissions: 'read',
    })
    assert.deepEqual(profile.environments, [])
    assert.equal(profile.requiredChecks[0].context, 'Verify consumer')
    assert.equal(profile.requiredChecks[0].integration, 'githubActions')
    assert.equal(profile.requiredChecks[0].workflow, '.github/workflows/audit.yml')
  }

  const audit = readFileSync('template/ds-product-template/.github/workflows/audit.yml', 'utf8')
  assert.match(audit, /name: Verify consumer/)
  assert.match(audit, /npm ci --ignore-scripts/)
  // npm run audit:a11y 2026-11-29 回到 Verify consumer(BL-075;順序由 infra/governance/test/governance-data.test.mjs 守)。
  // 0.1.0-beta.168(BL-576):清單只住 package.json 的 verify:consumer,audit.yml 只呼叫它
  assert.match(audit, /run: npm run verify:consumer$/m)
  const verifyConsumer = JSON.parse(readFileSync('template/ds-product-template/package.json', 'utf8')).scripts['verify:consumer']
  for (const command of ['npm run governance:check', 'npm run typecheck', 'npm run lint:imports', 'npm run build', 'npm run audit:a11y']) assert.ok(verifyConsumer.includes(command), command)
  assert.doesNotMatch(audit, /setup:governance|GOVERNANCE_(?:CHECK|WRITER)_APP/)
})

// 2026-11-26 改寫(原本這裡斷言 template「沒有」sync-design-system.yml)。
// 原斷言來自 8c595fcf(2026-08-01):當時那支是三段信任域 + Governance Writer App + governance-upgrade 環境的升級儀式,
// 隨五步發版自動化一起退役,斷言是防它回流。但 release-workflow.json 的 `repository-dispatch-pr` consumer(workspace)
// 仍要靠「接收 dispatch → sync-all → 推 automation/design-system-<版>」才收得到升級 PR(release-orchestrator.mjs 第 5 步
// consumerStepAction / expectedConsumerBranch),而 template 不出貨這支,下游永遠停在 awaiting-pull-request。
// 現在出貨的是最小形狀:只吃 repository_dispatch、權限只有 contents: write、不開 PR、不碰任何 App 或 secrets。
// 這裡守的是那個形狀,退役儀式的回流仍由上面 environments === [] 與下面文件測試的禁字擋。
// 出貨時程(TRACKER R22 兩段式):PR 的「Verify authority candidate」跑 main 上的 audit-workflow-security,不認 PR 裡新加的例外,
// 所以 0.1.0-beta.151 先發那條例外,本體與本測試 0.1.0-beta.152 進 template、受管出貨(內容同 962ec2ac)。
test('consumer upgrade receiver ships as the minimal repository_dispatch → sync-all → automation-branch workflow', async () => {
  const path = 'template/ds-product-template/.github/workflows/sync-design-system.yml'
  assert.equal(existsSync(path), true, `${path}: the repository-dispatch-pr consumer has no receiver to push its upgrade branch`)
  const source = readFileSync(path, 'utf8')
  const { load: loadYaml } = await import('js-yaml')
  const workflow = loadYaml(source)

  // 事件名與 payload 形狀以 orchestrator 實際送出的為準(不在這裡另寫一份)
  const { buildConsumerDispatch, buildConsumerPullRequestCreateArgs } = await import('../tools/release-orchestrator.mjs')
  const releaseWorkflow = JSON.parse(readFileSync('infra/governance/release-workflow.json', 'utf8'))
  const dispatchConsumers = releaseWorkflow.automation.consumers.filter(target => target.delivery === 'repository-dispatch-pr')
  assert.ok(dispatchConsumers.length > 0, 'no repository-dispatch-pr consumer left to bind the receiver to')
  const dispatchEvents = [...new Set(dispatchConsumers.map(target => target.dispatchEvent))]
  assert.equal(dispatchEvents.length, 1, `receiver serves exactly one dispatch event: ${dispatchEvents.join(', ')}`)
  assert.deepEqual(Object.keys(workflow.on), ['repository_dispatch'], 'receiver may only load from the default-branch repository_dispatch')
  assert.deepEqual(workflow.on.repository_dispatch, { types: dispatchEvents })

  // 權限最小:整支只有 contents: write;不開 PR、不拿 secrets、不碰 App
  assert.deepEqual(workflow.permissions, { contents: 'write' })
  const jobs = Object.values(workflow.jobs)
  assert.equal(jobs.length, 1)
  const [job] = jobs
  assert.equal(job.permissions, undefined, 'job-level permissions would widen the workflow grant')
  assert.doesNotMatch(source, /\bsecrets\.|GOVERNANCE_(?:CHECK|WRITER)_APP|environment:|\bgh\s+pr\b|pulls|--force|pull_request_target|workflow_dispatch/)

  // payload 只經 job env 進 shell:任何一步的 run 都不得內嵌 ${{ }}
  const steps = job.steps
  for (const step of steps) {
    if (typeof step.run === 'string') assert.doesNotMatch(step.run, /\$\{\{/, `${step.name || step.uses}: run text interpolates an expression`)
  }
  assert.deepEqual(
    Object.entries(job.env).filter(([, value]) => /client_payload/.test(value)).map(([name]) => name).sort(),
    ['DS_COMMIT', 'DS_TAG', 'DS_VERSION'],
  )

  // payload 驗證照 orchestrator 送出的 payload 實跑:合法 → 綠且分支名 = orchestrator 等的那條;任何一處不對 → 紅
  const validation = steps.find(step => step.name === 'Validate dispatch payload')
  assert.ok(validation?.run, 'payload validation step is missing')
  const target = dispatchConsumers[0]
  const version = '0.1.0-beta.151'
  const commit = 'a'.repeat(40)
  const payload = JSON.parse(buildConsumerDispatch(target, { version, tag: `v${version}`, commit }).input).client_payload
  const expectedBranch = buildConsumerPullRequestCreateArgs(target, { version, commit }).branch
  const scratch = mkdtempSync(join(tmpdir(), 'receiver-payload-'))
  temporary.push(scratch)
  // 跑的就是 workflow 裡那一步的原文(存成檔交給 bash,不用 -c 求值)
  const validationScript = join(scratch, 'validate-dispatch-payload.sh')
  writeFileSync(validationScript, validation.run)
  const runValidation = (values, label) => {
    const output = join(scratch, `${label}.out`)
    writeFileSync(output, '')
    const result = spawnSync('bash', ['--', validationScript], {
      encoding: 'utf8',
      env: {
        PATH: process.env.PATH,
        GITHUB_OUTPUT: output,
        DS_VERSION: values.version,
        DS_TAG: values.tag,
        DS_COMMIT: values.commit,
      },
    })
    return { status: result.status, output: readFileSync(output, 'utf8') }
  }
  const accepted = runValidation(payload, 'accepted')
  assert.equal(accepted.status, 0, 'the payload the orchestrator sends must validate')
  assert.equal(accepted.output, `branch=${expectedBranch}\n`)
  for (const [label, values] of [
    ['empty version', { ...payload, version: '', tag: 'v' }],
    ['mutable dist-tag', { ...payload, version: 'latest', tag: 'vlatest' }],
    ['range', { ...payload, version: '^0.1.0', tag: 'v^0.1.0' }],
    ['prefixed version', { ...payload, version: 'v0.1.0-beta.151', tag: 'vv0.1.0-beta.151' }],
    ['leading zero', { ...payload, version: '0.01.0', tag: 'v0.01.0' }],
    ['shell metacharacters', { ...payload, version: '0.1.0-beta.151;id', tag: 'v0.1.0-beta.151;id' }],
    ['trailing newline', { ...payload, version: `${version}\nbranch=main`, tag: `v${version}\nbranch=main` }],
    ['option-looking version', { ...payload, version: '--value', tag: 'v--value' }],
    ['tag mismatch', { ...payload, tag: 'v0.1.0-beta.150' }],
    ['short commit', { ...payload, commit: 'a'.repeat(7) }],
    ['uppercase commit', { ...payload, commit: 'A'.repeat(40) }],
    ['missing commit', { ...payload, commit: '' }],
  ]) {
    const rejected = runValidation(values, label.replace(/\W+/g, '-'))
    assert.notEqual(rejected.status, 0, `${label}: invalid payload was accepted`)
    assert.equal(rejected.output, '', `${label}: invalid payload still emitted a branch`)
  }

  // 推送:只推驗證過的那條 automation 分支、不 force;動到 workflow 檔就在推之前停(GITHUB_TOKEN 推不了)
  const push = steps.find(step => step.name === 'Push the automation branch')
  assert.ok(push, 'push step is missing')
  assert.equal(push.env.BRANCH, '${{ steps.payload.outputs.branch }}')
  assert.equal(push.if, "steps.commit.outputs.changed == 'true'")
  assert.equal([...push.run.matchAll(/\bgit\s+push\b[^\n]*/g)].length, 1)
  assert.match(push.run, /git push origin "HEAD:refs\/heads\/\$\{BRANCH\}"/)
  const commitStep = steps.find(step => step.name === 'Commit the upgrade')
  assert.match(commitStep.run, /git diff --cached --name-only -- \.github\/workflows/)
  assert.match(steps.find(step => step.name === 'Apply the exact upgrade transaction').run, /npm run sync-all -- --apply --to "\$DS_VERSION"/)
  assert.ok(steps.filter(step => step.uses?.startsWith('actions/checkout@')).every(step => step.with?.['persist-credentials'] === false))

  // 以受管檔出貨給每個產品 repo
  const forkManifest = JSON.parse(readFileSync('packages/design-system/ds-canonical/fork/manifest.json', 'utf8'))
  const consumerLock = JSON.parse(readFileSync('packages/design-system/ds-canonical/fork/consumer/lock.json', 'utf8'))
  const managedPath = '.github/workflows/sync-design-system.yml'
  assert.ok(forkManifest.consumer.managedFiles[managedPath], `${managedPath}: not shipped as a managed file`)
  assert.equal(consumerLock.payload.managedFiles[managedPath], createHash('sha256').update(readFileSync(path)).digest('hex'), `${managedPath}: shipped bytes differ from the template source`)
})

test('consumer documentation describes the release mirror gate without the retired App publishing ceremony', () => {
  const documentationPaths = [
    'packages/design-system/ds-canonical/templates/consumer-governance.md',
    'template/ds-product-template/README.md',
    ...['01-first-time-setup.md', '02-create-new-product.md', '03-co-edit-workflow.md', '04-ds-upgrade.md', '05-troubleshooting.md']
      .map(name => `template/ds-product-template/docs/${name}`),
  ]
  const documentation = documentationPaths.map(path => readFileSync(path, 'utf8')).join('\n')
  assert.match(documentation, /Verify consumer/)
  assert.match(documentation, /release mirror|上游 release mirror/i)
  // sync-design-system.yml 0.1.0-beta.152 起以最小形狀隨 template 出貨(見上一則測試),文件可以、也必須講它;
  // 退役儀式(candidate validation、Writer App 環境)的字仍不得回流。
  assert.doesNotMatch(
    documentation,
    /governance-upgrade-candidate-validation|Immutable consumer snapshot|environment may mint[^\n]*Writer App/i,
  )
  const upgradeDoc = readFileSync('template/ds-product-template/docs/04-ds-upgrade.md', 'utf8')
  assert.match(upgradeDoc, /sync-design-system\.yml/, '04-ds-upgrade.md must document the upgrade receiver')
  // 和程式一致(verify-upgrade-evidence.mjs / sync-all.mjs:GOV-UPGRADE-BOOTSTRAP-001/002 2026-08-12 退役,控制面改動以資料入 PR diff)
  assert.match(upgradeDoc, /GOV-UPGRADE-BOOTSTRAP-001[^\n]*retired[^\n]*2026-08-12/)
  assert.doesNotMatch(documentation, /stop the ordinary flow|it fails closed with the recurring reviewed control-plane route|require a\s+separately reviewed full-snapshot PR/i)
  // 2026-11-27(上游判定 B7(c)):同一族舊說法 —— README 寫「fails closed … routes … to a separately reviewed full-snapshot PR」、
  // 「Later control-plane changes … go through the same separately reviewed full-snapshot PR route」、receiver「open a protected PR」,
  // docs/05 寫 v2 consumer「改走 … recurring reviewed control-plane 六階段流程」;audit.yml 說明漏了 governance:check(B2)。
  assert.doesNotMatch(documentation, /fails closed with the stable compatibility IDs|routes those control-plane changes to a separately reviewed|go through the same separately reviewed full-snapshot PR route|lock, and open a protected PR|opens a protected PR|開 protected PR|已是 v2 的 consumer 改走 DS authority 的 recurring/i)
  // 2026-11-27 規格核對加做:上一行原本只收 README 那一句「lock, and open a protected PR」,docs/01「opens a protected PR」、
  // docs/02「開 protected PR」同族沒擋到(regex 比規格窄,M7 / M34)→ 一併收進來
  assert.match(readFileSync('template/ds-product-template/README.md', 'utf8'), /`audit\.yml`, which performs one locked install followed by the hooks-off `governance:check`/)
  assert.match(readFileSync('template/ds-product-template/docs/03-co-edit-workflow.md', 'utf8'), /locked install \+ hooks-off `governance:check`/)
  assert.doesNotMatch(documentation, /(?:禁止|do not) (?:改用|replace)[^\n]*(?:Writer App|GitHub App)/i)
})

// 2026-12-24:範本升級說明寫「補 11 個字」,這一版後來又加了 5 個、拿掉 1 個,產品照抄會編不過。帳本每個鍵各有一條,拿它對照
test('the upgrade guide lists every label a complete catalog must add or drop', () => {
  const [version, release] = Object.entries(JSON.parse(readFileSync('packages/design-system/ds-changes.json', 'utf8')).releases).at(-1)
  const rows = release.changes.map((row) => ({ change: row.change, at: /^I18nLabelCatalog\.([\w-]+)(?:\.(\w+))?$/.exec(row.target) })).filter((row) => row.at)
  if (!rows.length) return
  const guide = readFileSync('template/ds-product-template/docs/04-ds-upgrade.md', 'utf8').split(`### Changes your product makes for ${version}\n`)[1]?.split('\n### ')[0]
  assert.ok(guide, `04-ds-upgrade.md has no section for ${version}, but the release changes the label catalog`)
  const catalog = readFileSync('packages/design-system/src/lib/i18n/i18n-label-catalog.ts', 'utf8')
  const body = (text, head) => text.match(new RegExp(`^${head} \\{\\n([\\s\\S]*?)^ {${head.search(/\S/)}}\\}`, 'm'))?.[1] ?? ''
  // 整個元件都是新的那幾條(例 slider)帳本只寫元件名,鍵從字表的型別讀
  const required = rows.filter((row) => row.change === 'required').flatMap(({ at: [, component, key] }) => (key ? [key] : [...body(catalog, `  '?${component}'?:`).matchAll(/^ {4}(\w+):/gm)].map((m) => m[1])).map((k) => [component, k]))
  const removed = rows.filter((row) => row.change === 'removed').map(({ at: [, component, key] }) => [component, key])
  assert.match(guide, new RegExp(`Add ${required.length} labels${removed.length ? ` and remove ${removed.length}` : ''} if you maintain a complete label catalog`))
  for (const [component, key] of removed) assert.ok(guide.includes(`Delete \`${key}\` from \`${component}\``), `${component}.${key} is gone and the guide does not say so`)
  for (const language of ['zhHant', 'zhHans', 'ja', 'de']) {
    const lines = body(guide, `export const ${language} =`).split('\n')
    const missing = required.filter(([component, key]) => !lines.some((line) => new RegExp(`^  '?${component}'?: \\{.*[ {]${key}: `).test(line))).map((pair) => pair.join('.'))
    assert.deepEqual(missing, [], `${language}: labels the guide leaves out`)
  }
})

test('template onboarding docs only tell a product to do what works there', () => {
  const root = 'template/ds-product-template'
  const docs = readdirSync(`${root}/docs`).map(name => [`${root}/docs/${name}`, readFileSync(`${root}/docs/${name}`, 'utf8')])
  const all = [...docs, ...[`${root}/README.md`, `${root}/.github/CODEOWNERS`, 'template/README.md'].map(path => [path, readFileSync(path, 'utf8')])]
  assert.ok(docs.length >= 5, '範本 docs 沒讀到')
  const skills = readdirSync(`${root}/.claude/skills`)
  // agent 技能指令(反引號裡單獨一個 `/名字`)要是範本有出貨的技能
  const missingSkills = source => [...source.matchAll(/`\/([a-z][a-z0-9]*(?:-[a-z0-9]+)+)`/g)].map(match => match[1]).filter(name => !skills.includes(name))
  assert.deepEqual(missingSkills('跑 `/component-quality-gate` 或 `/product-ui-audit`'), ['component-quality-gate'], '對照組:沒出貨的技能要被抓到')
  for (const [path, source] of all) {
    assert.deepEqual(missingSkills(source), [], `${path}: 叫人跑範本沒有的技能`)
    assert.doesNotMatch(source, /sed -i ''/, `${path}: sed -i '' 只有 macOS 能跑,範本的 dev container 是 Linux`)
    assert.doesNotMatch(source, /receiver, once shipped|之後的版本才出貨|接收升級 workflow 還沒出貨|接收升級 workflow 這一版不出貨|沒有 release-dispatch\/updater workflow/, `${path}: 接收升級的 workflow 已經出貨`)
    for (const [, target] of source.matchAll(/\]\((?!https?:|#|mailto:)([^)#\s]+)[^)]*\)/g)) assert.ok(existsSync(join(dirname(path), target)), `${path}: 連結指到不存在的 ${target}`)
  }
  assert.ok(existsSync(`${root}/.github/workflows/sync-design-system.yml`))
  const text = Object.fromEntries(docs.map(([path, source]) => [path.slice(path.lastIndexOf('/') + 1, path.lastIndexOf('/') + 3), source]))
  // Dashboard 連線不會留下 .netlify/state.json,deploy-url 在那條路上一定失敗
  assert.doesNotMatch(text['02'], /執行 `npm run deploy-url` 可隨時/)
  // README「Governance model」:產品不能自己加 skill
  assert.doesNotMatch(text['05'], /產品自有 skill 必/)
  // 掃設計系統的那幾行只教一種寫法:疑難排解指到範本那一份,不另抄一份
  assert.match(text['05'], /漏了掃設計系統的 `@source` 那幾行:照 `apps\/template\/src\/globals\.css` 抄/)
  assert.doesNotMatch(text['05'], /@source (?:not )?['"]/)
})

test('the design-system scan lines are the same everywhere a product copies them, and skip the shipped examples', () => {
  // 去掉各檔自己的相對路徑開頭,只比設計系統 src 底下的樣式;引號與副檔名順序不算不同
  const lines = (source, prefix) => [...source.matchAll(/^@source (not )?(['"])([^'"]+)\2;$/gm)]
    .filter(([, , , path]) => path.includes(prefix))
    .map(([, not, , path]) => `${not ?? ''}${path.slice(path.indexOf(prefix) + prefix.length).replace(/\{([^}]+)\}/g, (_, list) => `{${list.split(',').sort()}}`)}`)
    .sort()
  // 正本 = 設計系統自己的入口(範例與範例用的零件由 Storybook 那一份再加回來)
  const canonical = lines(readFileSync('src/globals.css', 'utf8'), 'packages/design-system/src/')
  assert.deepEqual(canonical, ['**/*.{js,jsx,ts,tsx}', 'not **/*.stories.tsx', 'not stories-helpers/**/*.{ts,tsx}'])
  for (const path of ['apps/template/src/globals.css', 'template/ds-product-template/.storybook/storybook.css', 'packages/design-system/README.md']) {
    assert.deepEqual(lines(readFileSync(path, 'utf8'), 'node_modules/@qijenchen/design-system/src/'), canonical, `${path}: 掃設計系統的 @source 要跟 src/globals.css 同一種寫法`)
  }
})

test('current product docs bind provider-neutral bootstrap, runtime, five-step release, and delivery authority', () => {
  const currentDocs = [
    'template/ds-product-template/README.md',
    'template/ds-product-template/docs/01-first-time-setup.md',
    'template/ds-product-template/docs/02-create-new-product.md',
  ]
  for (const path of currentDocs) {
    const source = readFileSync(path, 'utf8')
    assert.match(source, /provider-neutral/i, `${path} lost the provider-neutral bootstrap`)
    assert.match(source, /Node 22\.13\.0/, `${path} lost the canonical minimum Node version`)
    assert.match(
      source,
      /pr-checks\s*→\s*merge\s*→\s*publish\s*→\s*readback\s*→\s*consumer/,
      `${path} lost the canonical five-step release`,
    )
    assert.match(source, /release mirror/i, `${path} lost mirror authority`)
    assert.match(source, /receiver/i, `${path} lost downstream receiver authority`)
    assert.doesNotMatch(source, /Node 22\.12\.0|externalActivationRequired=true/)
    assert.doesNotMatch(source, /SessionStart[^\n]*(?:will|會|自動)[^\n]*(?:install|repair|安裝|修復)/i)
  }
})

test('workspace dependency authority discovers, pins, verifies, and lists receiver paths dynamically', () => {
  const root = mkdtempSync(join(tmpdir(), 'exact-workspace-dependencies-'))
  temporary.push(root)
  mkdirSync(join(root, 'apps/alpha'), { recursive: true })
  mkdirSync(join(root, 'packages/future'), { recursive: true })
  const expected = '1.2.3-beta.4'
  const stale = '1.2.3-beta.3'
  writeFileSync(join(root, 'package.json'), `${JSON.stringify({
    name: 'fixture',
    private: true,
    workspaces: { packages: ['apps/*', 'packages/*'] },
    dependencies: {
      '@qijenchen/design-system': expected,
      '@qijenchen/storybook-config': expected,
    },
  }, null, 2)}\n`)
  writeFileSync(join(root, 'apps/alpha/package.json'), `${JSON.stringify({
    name: '@fixture/alpha',
    private: true,
    dependencies: { '@qijenchen/design-system': `^${stale}` },
  }, null, 2)}\n`)
  writeFileSync(join(root, 'packages/future/package.json'), `${JSON.stringify({
    name: '@fixture/future',
    private: true,
    devDependencies: { '@qijenchen/governance': `~${stale}` },
  }, null, 2)}\n`)
  const packageLock = {
    name: 'fixture',
    lockfileVersion: 3,
    packages: {
      '': {
        dependencies: {
          '@qijenchen/design-system': expected,
          '@qijenchen/storybook-config': expected,
        },
      },
      'apps/alpha': {
        dependencies: { '@qijenchen/design-system': `^${stale}` },
      },
      'packages/future': {
        devDependencies: { '@qijenchen/governance': `~${stale}` },
      },
      'node_modules/@qijenchen/design-system': { version: expected },
      'node_modules/@qijenchen/governance': { version: stale },
      'node_modules/@qijenchen/storybook-config': { version: expected },
    },
  }
  writeFileSync(join(root, 'package-lock.json'), `${JSON.stringify(packageLock, null, 2)}\n`)

  assert.deepEqual(discoverPackageManifestPaths(root), [
    'package.json',
    'apps/alpha/package.json',
    'packages/future/package.json',
  ])
  assert.deepEqual(discoverReceiverDependencyPaths(root), [
    'package.json',
    'apps/alpha/package.json',
    'packages/future/package.json',
    'package-lock.json',
  ])
  assert.throws(
    () => verifyExactWorkspaceDependencies(root, expected),
    /apps\/alpha\/package\.json.*expected exact/,
  )
  assert.deepEqual(pinExactWorkspaceDependencies(root, expected), [
    'apps/alpha/package.json',
    'packages/future/package.json',
  ])
  assert.throws(
    () => verifyExactWorkspaceDependencies(root, expected),
    /package-lock\.json.*is not exact/,
    'manifest pinning must not hide stale lock entries',
  )

  packageLock.packages['apps/alpha'].dependencies['@qijenchen/design-system'] = expected
  packageLock.packages['packages/future'].devDependencies['@qijenchen/governance'] = expected
  packageLock.packages['node_modules/@qijenchen/governance'].version = expected
  writeFileSync(join(root, 'package-lock.json'), `${JSON.stringify(packageLock, null, 2)}\n`)
  const verified = verifyExactWorkspaceDependencies(root, expected)
  assert.deepEqual(verified.declaredPackages, [
    '@qijenchen/design-system',
    '@qijenchen/governance',
    '@qijenchen/storybook-config',
  ])
  assert.deepEqual(verified.receiverPaths, discoverReceiverDependencyPaths(root))

  const listed = spawnSync(
    process.execPath,
    ['--', join(process.cwd(), 'scripts/sync-exact-workspace-dependencies.mjs'), '--list-receiver-paths'],
    { cwd: root, encoding: 'utf8' },
  )
  assert.equal(listed.status, 0, listed.stderr)
  assert.deepEqual(listed.stdout.trim().split('\n'), verified.receiverPaths)

  // An upgrade transaction bumps only the root, so its reconstruction nests the previous release
  // under each workspace that still asked for it. `npm install --package-lock-only` never prunes
  // such a satisfied-but-extraneous node, so pinning must drop it or the exact-version check fails
  // on a lock that re-running the install cannot repair (2026-08-06 consumer sync).
  packageLock.packages['apps/alpha/node_modules/@qijenchen/design-system'] = { version: stale }
  packageLock.packages['packages/future/node_modules/@qijenchen/governance'] = { version: expected }
  writeFileSync(join(root, 'package-lock.json'), `${JSON.stringify(packageLock, null, 2)}\n`)
  assert.throws(
    () => verifyExactWorkspaceDependencies(root, expected),
    /apps\/alpha\/node_modules\/@qijenchen\/design-system=1\.2\.3-beta\.3/,
  )
  assert.deepEqual(pinExactWorkspaceDependencies(root, expected), ['package-lock.json'])
  const pruned = JSON.parse(readFileSync(join(root, 'package-lock.json'), 'utf8'))
  assert.equal(pruned.packages['apps/alpha/node_modules/@qijenchen/design-system'], undefined)
  assert.deepEqual(
    pruned.packages['packages/future/node_modules/@qijenchen/governance'],
    { version: expected },
    'an on-version nested entry is legitimate and must survive',
  )
  verifyExactWorkspaceDependencies(root, expected)

  writeFileSync(join(root, 'npm-shrinkwrap.json'), `${JSON.stringify(packageLock)}\n`)
  assert.throws(
    () => discoverReceiverDependencyPaths(root),
    /exactly one dependency lock/,
    'ambiguous lock authority must fail closed',
  )
})

// 2026-11-26(產品 canary 缺陷 1):兩個 app 鎖舊版 → 交易用的兩支小工具。discover 只列非根目錄的
// workspace manifest(沒有 workspaces = 空);dependency-only 判定只放行「受管相依改成目標版號」。
test('upgrade transaction workspace helpers list app manifests and accept only dependency-version changes', () => {
  const root = mkdtempSync(join(tmpdir(), 'workspace-transaction-helpers-'))
  temporary.push(root)
  writeFileSync(join(root, 'package.json'), `${JSON.stringify({ name: 'single', private: true }, null, 2)}\n`)
  assert.deepEqual(discoverWorkspaceManifestPaths(root), [], 'a repository without workspaces carries no workspace manifests')
  mkdirSync(join(root, 'apps/order-dashboard'), { recursive: true })
  mkdirSync(join(root, 'apps/template'), { recursive: true })
  writeFileSync(join(root, 'package.json'), `${JSON.stringify({ name: 'consumer', private: true, workspaces: ['apps/*'] }, null, 2)}\n`)
  for (const app of ['order-dashboard', 'template']) {
    writeFileSync(join(root, `apps/${app}/package.json`), `${JSON.stringify({ name: `@product/${app}`, dependencies: { '@qijenchen/design-system': '1.2.3-beta.3' } }, null, 2)}\n`)
  }
  assert.deepEqual(discoverWorkspaceManifestPaths(root), ['apps/order-dashboard/package.json', 'apps/template/package.json'])

  const before = JSON.stringify({ name: '@product/order-dashboard', scripts: { dev: 'vite' }, dependencies: { '@qijenchen/design-system': '1.2.3-beta.3', react: '^19.0.0' } }, null, 2)
  const pinned = JSON.stringify({ name: '@product/order-dashboard', scripts: { dev: 'vite' }, dependencies: { '@qijenchen/design-system': '1.2.3-beta.4', react: '^19.0.0' } }, null, 2)
  assert.deepEqual(assertDependencyOnlyManifestChange(before, pinned, '1.2.3-beta.4'), ['dependencies.@qijenchen/design-system'])
  // 對照組:順手改了別的欄位 / 改成別的版號 / 新宣告一個受管套件 → 都拒絕
  assert.throws(
    () => assertDependencyOnlyManifestChange(before, pinned.replace('"vite"', '"vite --host"'), '1.2.3-beta.4'),
    /changed more than its governed dependency versions/,
  )
  assert.throws(() => assertDependencyOnlyManifestChange(before, before, '1.2.3-beta.4'), /does not pin every governed package/)
  assert.throws(
    () => assertDependencyOnlyManifestChange(before, JSON.stringify({ ...JSON.parse(pinned), devDependencies: { '@qijenchen/storybook-config': '1.2.3-beta.4' } }), '1.2.3-beta.4'),
    /changed which governed packages it declares/,
  )
})

test('sync-all merger adds authenticated setup commands without clobbering product scripts', () => {
  const original = {
    name: 'product',
    scripts: {
      'product:only': 'node product-task.mjs',
      'sync-all': 'node stale-sync.mjs',
    },
  }
  const merged = mergeRequiredPackageScripts(original, {
    'setup:governance': SETUP_GOVERNANCE_SCRIPT,
    'sync-all': 'node scripts/sync-all.mjs',
  })
  assert.deepEqual(merged.scripts, {
    'product:only': 'node product-task.mjs',
    'sync-all': 'node scripts/sync-all.mjs',
    'setup:governance': SETUP_GOVERNANCE_SCRIPT,
  })
  assert.equal(original.scripts['sync-all'], 'node stale-sync.mjs')
  assert.throws(() => mergeRequiredPackageScripts(original, {}), /nonempty and sorted/)
  assert.throws(() => mergeRequiredPackageScripts(original, { z: 'ok', a: 'not sorted' }), /nonempty and sorted/)
  assert.throws(() => mergeRequiredPackageScripts(original, { bad: 'line one\nline two' }), /required script is invalid/)
})

test('template, cloud, devcontainer, mirror and managed-file wiring share the one setup command', () => {
  const templatePackage = JSON.parse(readFileSync('template/ds-product-template/package.json', 'utf8'))
  assert.equal(templatePackage.scripts['setup:governance'], SETUP_GOVERNANCE_SCRIPT)
  assert.equal(templatePackage.scripts['setup:all'], 'node scripts/setup-workspace.mjs')
  assert.equal(templatePackage.scripts['setup:provider-cli'], 'node scripts/setup-provider-cli-toolchain.mjs')
  // 範本的 npm = 消費端契約 = 治理版 npm(BL-582,0.1.0-beta.168 起)
  assert.equal(templatePackage.devDependencies.npm, SETUP_GOVERNANCE_EXACT_NPM_VERSION)
  assert.equal(templatePackage.engines.node, `>=${SETUP_GOVERNANCE_MINIMUM_NODE_VERSION}`)

  const devcontainer = JSON.parse(readFileSync('template/ds-product-template/.devcontainer/devcontainer.json', 'utf8'))
  const devcontainerLock = JSON.parse(readFileSync('template/ds-product-template/.devcontainer/devcontainer-lock.json', 'utf8'))
  assert.equal(
    devcontainer.image,
    'mcr.microsoft.com/devcontainers/javascript-node:4.0.9-24@sha256:21f15d367bfc5ceadabb9989be48029cba1e6bd80da323405232614a267a9c45',
  )
  assert.deepEqual(Object.keys(devcontainer.features), ['ghcr.io/devcontainers/features/github-cli:1.1.0'])
  assert.deepEqual(devcontainerLock, {
    features: {
      'ghcr.io/devcontainers/features/github-cli:1.1.0': {
        version: '1.1.0',
        resolved: 'ghcr.io/devcontainers/features/github-cli@sha256:d22f50b70ed75339b4eed1ba9ecde3a1791f90e88d37936517e3bace0bbad671',
        integrity: 'sha256:d22f50b70ed75339b4eed1ba9ecde3a1791f90e88d37936517e3bace0bbad671',
      },
    },
  })
  assert.deepEqual(devcontainer.postCreateCommand, ['node', '.devcontainer/post-create.mjs'])
  const productPostCreate = readFileSync('template/ds-product-template/.devcontainer/post-create.mjs', 'utf8')
  assert.match(productPostCreate, /runWorkspacePostCreate\(\{ root \}\)/)
  assert.doesNotMatch(productPostCreate, /apt-get|npm install --global|\bnpx\s+-y\b/)

  const authorityDevcontainer = JSON.parse(readFileSync('.devcontainer/devcontainer.json', 'utf8'))
  const authorityDevcontainerLock = JSON.parse(readFileSync('.devcontainer/devcontainer-lock.json', 'utf8'))
  assert.equal(authorityDevcontainer.image, devcontainer.image)
  assert.deepEqual(authorityDevcontainer.features, devcontainer.features)
  assert.deepEqual(authorityDevcontainerLock, devcontainerLock)
  assert.deepEqual(authorityDevcontainer.postCreateCommand, ['node', '.devcontainer/post-create.mjs'])
  const authorityPostCreate = readFileSync('.devcontainer/post-create.mjs', 'utf8')
  assert.match(authorityPostCreate, /runWorkspacePostCreate\(\{ root \}\)/)
  const sharedPostCreate = readFileSync('scripts/lib/workspace-post-create.mjs', 'utf8')
  assert.match(sharedPostCreate, /\['jq prerequisite', 'jq', \['--version'\]\]/)
  assert.match(sharedPostCreate, /\['complete provider-neutral workspace setup', process\.execPath, \[workspaceSetup\]\]/)
  assert.match(sharedPostCreate, /shell: false/)
  const setupAll = readFileSync('scripts/setup-workspace.mjs', 'utf8')
  assert.match(setupAll, /scripts\/gates\/static\/setup-authority-governance\.mjs/)
  assert.match(setupAll, /scripts\/setup-provider-cli-toolchain\.mjs/)
  assert.doesNotMatch(`${authorityPostCreate}\n${sharedPostCreate}\n${setupAll}`, /npm install --global|\bnpx\s+-y\b|shell:\s*true/)

  const setupSurfaces = [
    '.devcontainer/onboard-banner.sh',
    'scripts/fork-role-sources/AGENTS.product.md',
    'scripts/fork-role-sources/CLAUDE.product.md',
    'scripts/check-plugin-installed.mjs',
    'packages/design-system/ds-canonical/references/scenario-definition.md',
    'template/ds-product-template/.devcontainer/onboard-banner.sh',
    'template/ds-product-template/README.md',
    'template/ds-product-template/docs/01-first-time-setup.md',
  ]
  for (const path of setupSurfaces) {
    const body = readFileSync(path, 'utf8')
    assert.match(body, /npm run setup:all/, path)
    assert.doesNotMatch(body, /npm ci --legacy-peer-deps|npm audit signatures/, `${path}: divergent fresh-setup command`)
  }
  for (const path of ['.devcontainer/onboard-banner.sh', 'template/ds-product-template/.devcontainer/onboard-banner.sh']) {
    const body = readFileSync(path, 'utf8')
    assert.doesNotMatch(body, /\/plugin install|npm run setup:governance/, `${path}: stale onboarding path`)
    assert.match(body, /claude/i, `${path}: Claude Code entrypoint is missing`)
    assert.match(body, /codex/i, `${path}: Codex entrypoint is missing`)
  }

  const readme = readFileSync('template/ds-product-template/README.md', 'utf8')
  assert.doesNotMatch(readme, /`scripts\/governance-check\.mjs`\s+— read-only hard gate/)
  assert.match(readme, /node_modules\/@qijenchen\/design-system\/ds-canonical\/fork\/consumer\/governance-check\.mjs/)

  const sessionStart = readFileSync('packages/design-system/ds-canonical/templates/product-launchers/inject_fork_governance_preamble.sh', 'utf8')
  const executableSessionStart = sessionStart.split('\n')
    .map(line => line.trim())
    .filter(line => line && !line.startsWith('#') && !line.startsWith('echo '))
    .join('\n')
  assert.doesNotMatch(executableSessionStart, /(?:^|[;&|]\s*)(?:npm ci|npm install|npm run setup:(?:governance|all))(?:\s|$)/m)

  const forkBuild = readFileSync('scripts/generators/build-fork-governance.mjs', 'utf8')
  assert.match(forkBuild, /'scripts\/setup-governance\.mjs': join\(ROOT, 'scripts\/setup-governance\.mjs'\)/)
  assert.match(forkBuild, /'scripts\/setup-provider-cli-toolchain\.mjs': join\(ROOT, 'scripts\/setup-provider-cli-toolchain\.mjs'\)/)
  assert.match(forkBuild, /'scripts\/setup-workspace\.mjs': join\(ROOT, 'scripts\/setup-workspace\.mjs'\)/)
  assert.match(forkBuild, /'scripts\/sync-exact-workspace-dependencies\.mjs': join\(ROOT, 'scripts\/sync-exact-workspace-dependencies\.mjs'\)/)
  assert.match(forkBuild, /'scripts\/lib\/exact-workspace-dependencies\.mjs': join\(ROOT, 'scripts\/lib\/exact-workspace-dependencies\.mjs'\)/)
  assert.match(forkBuild, /'scripts\/lib\/verified-exact-npm-runtime\.mjs': join\(ROOT, 'scripts\/lib\/verified-exact-npm-runtime\.mjs'\)/)
  assert.match(forkBuild, /'setup-governance\.mjs'/)
  const mirrorBuild = readFileSync('scripts/tools/build-published-template-mirror.mjs', 'utf8')
  assert.match(mirrorBuild, /'scripts\/setup-governance\.mjs'/)
  assert.match(mirrorBuild, /'scripts\/setup-provider-cli-toolchain\.mjs'/)
  assert.match(mirrorBuild, /'scripts\/setup-workspace\.mjs'/)
  assert.match(mirrorBuild, /'scripts\/sync-exact-workspace-dependencies\.mjs'/)
  assert.match(mirrorBuild, /'scripts\/lib\/exact-workspace-dependencies\.mjs'/)
  assert.match(mirrorBuild, /'scripts\/lib\/verified-exact-npm-runtime\.mjs'/)
  const mirrorPolicy = JSON.parse(readFileSync('scripts/data/published-template-mirror-policy.json', 'utf8'))
  assert.ok(mirrorPolicy.exactPaths.includes('scripts/setup-governance.mjs'))
  assert.ok(mirrorPolicy.exactPaths.includes('scripts/setup-provider-cli-toolchain.mjs'))
  assert.ok(mirrorPolicy.exactPaths.includes('scripts/setup-workspace.mjs'))
  assert.ok(mirrorPolicy.exactPaths.includes('scripts/sync-exact-workspace-dependencies.mjs'))
  assert.ok(mirrorPolicy.exactPaths.includes('scripts/lib/exact-workspace-dependencies.mjs'))
  assert.ok(mirrorPolicy.exactPaths.includes('scripts/lib/verified-exact-npm-runtime.mjs'))
  const mirrorWorkflow = readFileSync('.github/workflows/mirror-to-published-template.yml', 'utf8')
  assert.match(mirrorWorkflow, /build-published-template-mirror\.mjs --out=/)
  assert.match(mirrorWorkflow, /product-template-scaffold-lock\.mjs --verify[\s\S]*--phase source/)
  assert.match(mirrorWorkflow, /product-template-scaffold-lock\.mjs --verify[\s\S]*--phase published/)

  const inventory = JSON.parse(readFileSync('infra/governance/inventory/managed-repos.json', 'utf8'))
  for (const path of ['scripts/setup-governance.mjs', 'scripts/setup-provider-cli-toolchain.mjs', 'scripts/setup-workspace.mjs', 'scripts/sync-exact-workspace-dependencies.mjs', 'scripts/lib/exact-workspace-dependencies.mjs', 'scripts/lib/verified-exact-npm-runtime.mjs']) {
    assert.deepEqual(
      inventory.ownershipPolicies['product-consumer'].rules.filter(rule => rule.pattern === path),
      [{ pattern: path, mode: 'upstream-managed', owner: 'design-system-governance' }],
    )
  }

  const corpusScratch = mkdtempSync(join(realpathSync(tmpdir()), 'setup-governance-corpus-'))
  temporary.push(corpusScratch)
  const corpusRoot = join(corpusScratch, 'fork')
  const corpus = buildCorpus({ outDir: corpusRoot, templateRoot: join(corpusScratch, 'template') })
  for (const path of ['scripts/setup-governance.mjs', 'scripts/setup-provider-cli-toolchain.mjs', 'scripts/setup-workspace.mjs', 'scripts/sync-exact-workspace-dependencies.mjs', 'scripts/lib/exact-workspace-dependencies.mjs', 'scripts/lib/verified-exact-npm-runtime.mjs']) {
    const managedArtifact = corpus.manifest.consumer.managedFiles[path]
    assert.equal(typeof managedArtifact, 'string')
    assert.deepEqual(readFileSync(join(corpusRoot, managedArtifact)), readFileSync(path))
  }
  for (const path of ['AGENTS.md', 'CLAUDE.md']) {
    const generatedRole = readFileSync(join(corpusRoot, path), 'utf8')
    assert.match(generatedRole, /npm run setup:all/, `generated ${path}`)
    assert.doesNotMatch(generatedRole, /npm ci --legacy-peer-deps|npm audit signatures/, `generated ${path}: divergent fresh-setup command`)
  }
})

// 2026-09-23 run #291:歷史參考樹(8/5)撞到之後才登記的弱點。弱點政策只有兩種:enforce(預設,照舊 fail closed)
// 與 report-render-only-reference(只報告不擋,受理由記進 receipt)。四面:enforce 必把錯往上丟 / render-only 把錯
// 變成 receipt 並印一行 / render-only 下稽核本來就過時回真 receipt / 不認得的政策名一律拒絕。
test('vulnerability policy:enforce 照舊丟錯,render-only 只報告並留 receipt,不認得的政策拒絕', () => {
  const lines = []
  const report = (line) => lines.push(line)
  const failing = () => { throw new Error('GOV-DEPENDENCY-BOOTSTRAP-001:npm audit contains an unremediated high/moderate finding:baseline-browser-mapping') }
  const passing = () => Object.freeze({ kind: 'verified-high-vulnerability-audit-receipt', status: 'passed' })
  assert.throws(() => runVulnerabilityAuditUnderPolicy('enforce', failing, { report }), /unremediated high\/moderate finding:baseline-browser-mapping/)
  assert.equal(lines.length, 0, 'enforce 不該印 render-only 的警語')
  const receipt = runVulnerabilityAuditUnderPolicy('report-render-only-reference', failing, { report })
  assert.deepEqual({ ...receipt }, {
    schemaVersion: 1,
    kind: 'render-only-reference-vulnerability-audit-receipt',
    status: 'reported-not-enforced',
    policy: 'report-render-only-reference',
    reason: 'GOV-DEPENDENCY-BOOTSTRAP-001:npm audit contains an unremediated high/moderate finding:baseline-browser-mapping',
  })
  assert.equal(lines.length, 1)
  assert.match(lines[0], /GOV-RENDER-ONLY-REFERENCE.*baseline-browser-mapping/)
  assert.equal(runVulnerabilityAuditUnderPolicy('report-render-only-reference', passing, { report }).status, 'passed', '稽核本來就過時,render-only 回真 receipt')
  // 2026-09-29 OE6:governance-anchor 裝的是 protected main 的樹,不是渲染容器 —— 要有自己的名字、自己的理由,receipt 與 log 不得
  // 印成「歷史參考樹」。兩個只報告政策行為相同,差別**只在**它們說出的理由與 receipt kind。
  const anchorReceipt = runVulnerabilityAuditUnderPolicy('report-protected-base-verifier', failing, { report })
  assert.deepEqual({ ...anchorReceipt }, {
    schemaVersion: 1,
    kind: 'protected-base-verifier-vulnerability-audit-receipt',
    status: 'reported-not-enforced',
    policy: 'report-protected-base-verifier',
    reason: 'GOV-DEPENDENCY-BOOTSTRAP-001:npm audit contains an unremediated high/moderate finding:baseline-browser-mapping',
  })
  assert.equal(lines.length, 2)
  assert.match(lines[1], /GOV-PROTECTED-BASE-VERIFIER.*GOV-CANDIDATE-DEPS-002.*baseline-browser-mapping/)
  assert.doesNotMatch(lines[1], /渲染容器|RENDER-ONLY/, 'anchor 的 receipt 不得借用渲染容器的理由')
  assert.deepEqual([...GOVERNANCE_VULNERABILITY_POLICIES], ['enforce', 'enforce-consumer-release', 'report-render-only-reference', 'report-protected-base-verifier'])
  assert.throws(() => runVulnerabilityAuditUnderPolicy('ignore', passing, { report }), /unsupported vulnerability policy:ignore/)
  assert.throws(() => runVulnerabilityAuditUnderPolicy(undefined, passing, { report }), /unsupported vulnerability policy:undefined/)
  assert.throws(() => runVulnerabilityAuditUnderPolicy('enforce', 'not-a-function', { report }), /must be callable/)
})

test('authority setup CLI:--root 與 --vulnerability-policy 只接在 --dependencies-only 後面,各一次,其他形狀拒絕', () => {
  assert.deepEqual({ ...parseAuthoritySetupArguments([]) }, { mode: 'governance-setup' })
  assert.deepEqual({ ...parseAuthoritySetupArguments(['--verify-runtime']) }, { mode: 'verify-runtime' })
  assert.deepEqual({ ...parseAuthoritySetupArguments(['--dependencies-only']) }, { mode: 'dependencies-only' })
  assert.deepEqual(
    { ...parseAuthoritySetupArguments(['--dependencies-only', '--root=.', '--vulnerability-policy=report-render-only-reference']) },
    { mode: 'dependencies-only', root: '.', vulnerabilityPolicy: 'report-render-only-reference' },
  )
  assert.deepEqual(
    { ...parseAuthoritySetupArguments(['--dependencies-only', '--vulnerability-policy=enforce', '--root=reference']) },
    { mode: 'dependencies-only', root: 'reference', vulnerabilityPolicy: 'enforce' },
  )
  for (const bad of [
    ['--root=.'],
    ['--verify-runtime', '--root=.'],
    ['--dependencies-only', '--root=.', '--root=.'],
    ['--dependencies-only', '--vulnerability-policy=ignore'],
    ['--dependencies-only', '--vulnerability-policy='],
    ['--dependencies-only', '--frozen'],
    ['--governance'],
  ]) assert.throws(() => parseAuthoritySetupArguments(bad), /usage:|unsupported vulnerability policy/, JSON.stringify(bad))
})

// 2026-09-24 main d93284c1:dpr2 job 在任何閘之前死在 `npm audit` 的 advisory 端點 `read ECONNRESET`(共享 runner 網路),
// PAT 沒 actions:write 不能重跑。暫時性網路錯誤重試上限 3 次、退避 2s/4s;兩面對照:該重試的(ECONNRESET / 503)重試後成功、
// 不該重試的(真漏洞 / 401 / 格式錯 / spawn 錯)只跑一次;用盡仍 fail closed 且訊息帶 attempts;sleep 與 report 可注入,測試不真的等。
test('npm audit 對 advisory 端點的暫時性網路錯誤重試 3 次後仍 fail closed;真漏洞與非暫時錯誤不重試', () => {
  const identityDigest = 'a'.repeat(64)
  const treeDigest = 'b'.repeat(64)
  const npmRuntime = { securityOverlay: { status: 'applied', identityDigest, treeDigest } }
  const installedOverlayReceipt = { status: 'verified', identityDigest, treeDigest, auditClosureDigest: 'c'.repeat(64), auditClosure: [] }
  const args = verifiedNpmNodeArgv('/npm/cli.js', ['audit', '--audit-level=high', '--json', '--registry=https://registry.npmjs.org/'])
  // 2026-11-26:少了系統憑證庫旗標的 argv 必須在任何 spawn 之前被拒(下游 Claude Code 雲端 SELF_SIGNED_CERT_IN_CHAIN)。
  assert.throws(
    () => runVerifiedHighVulnerabilityAudit(process.execPath, args.slice(VERIFIED_NODE_TLS_TRUST_ARGS.length), { root: '/tmp', environment: {}, runner: () => assert.fail('must not spawn'), npmRuntime, installedOverlayReceipt }),
    /argv differs from the closed overlay-aware contract/,
  )
  const clean = JSON.stringify({
    auditReportVersion: 2,
    vulnerabilities: {},
    metadata: { vulnerabilities: { info: 0, low: 0, moderate: 0, high: 0, critical: 0, total: 0 }, dependencies: { prod: 0, dev: 0, optional: 0, peer: 0, peerOptional: 0, total: 0 } },
  })
  const reset = JSON.stringify({ message: 'request to https://registry.npmjs.org/-/npm/v1/security/advisories/bulk failed, reason: read ECONNRESET', method: 'POST', uri: 'https://registry.npmjs.org/-/npm/v1/security/advisories/bulk' })
  const unavailable = JSON.stringify({ message: '503 Service Unavailable - POST https://registry.npmjs.org/-/npm/v1/security/advisories/bulk - Service Unavailable', method: 'POST', uri: 'https://registry.npmjs.org/-/npm/v1/security/advisories/bulk' })
  const unauthorized = JSON.stringify({ message: '401 Unauthorized - POST https://registry.npmjs.org/-/npm/v1/security/advisories/bulk', method: 'POST', uri: 'https://registry.npmjs.org/-/npm/v1/security/advisories/bulk' })
  const finding = JSON.stringify({
    auditReportVersion: 2,
    vulnerabilities: { leftpad: { name: 'leftpad', severity: 'high', isDirect: true, via: [{ source: 1, name: 'leftpad', dependency: 'leftpad', url: 'https://github.com/advisories/GHSA-xxxx', severity: 'high', range: '<1' }], effects: [], range: '<1', nodes: ['node_modules/leftpad'] } },
    metadata: { vulnerabilities: { info: 0, low: 0, moderate: 0, high: 1, critical: 0, total: 1 }, dependencies: { prod: 0, dev: 0, optional: 0, peer: 0, peerOptional: 0, total: 0 } },
  })
  const scripted = (outputs) => {
    const calls = []; const sleeps = []; const lines = []
    const runner = () => { const stdout = outputs[Math.min(calls.length, outputs.length - 1)]; calls.push(stdout); return { status: stdout === clean ? 0 : 1, stdout, stderr: '' } }
    const run = () => runVerifiedHighVulnerabilityAudit(process.execPath, args, { root: '/tmp', environment: {}, runner, npmRuntime, installedOverlayReceipt, sleep: (ms) => sleeps.push(ms), report: (line) => lines.push(line) })
    return { run, calls, sleeps, lines }
  }
  // 純判定兩面
  assert.equal(isTransientAdvisoryEndpointFailure(new Error('GOV-DEPENDENCY-BOOTSTRAP-001:npm audit advisory endpoint failed:request to https://registry.npmjs.org/-/npm/v1/security/advisories/bulk failed, reason: read ECONNRESET')), true)
  assert.equal(isTransientAdvisoryEndpointFailure(new Error('GOV-DEPENDENCY-BOOTSTRAP-001:npm audit advisory endpoint failed:503 Service Unavailable - POST x')), true)
  assert.equal(isTransientAdvisoryEndpointFailure(new Error('GOV-DEPENDENCY-BOOTSTRAP-001:npm audit advisory endpoint failed:401 Unauthorized - POST x')), false)
  assert.equal(isTransientAdvisoryEndpointFailure(new Error('GOV-DEPENDENCY-BOOTSTRAP-001:npm audit contains an unremediated high/moderate finding:leftpad(ECONNRESET in name)')), false, '不是 advisory 端點的訊息,含關鍵字也不算')
  assert.equal(isTransientAdvisoryEndpointFailure(new Error('GOV-DEPENDENCY-BOOTSTRAP-001:npm audit did not produce closed JSON')), false)
  // 該重試:ECONNRESET、503 各一次後成功 → receipt passed、跑了 3 次、退避 2s 再 4s、警語 2 行
  const flaky = scripted([reset, unavailable, clean])
  assert.equal(flaky.run().status, 'passed')
  assert.equal(flaky.calls.length, 3)
  assert.deepEqual(flaky.sleeps, [2_000, 4_000])
  assert.equal(flaky.lines.length, 2)
  assert.match(flaky.lines[0], /transient failure\(attempt 1\/3\),retrying in 2000ms:.*ECONNRESET/)
  // 用盡:三次都 ECONNRESET → 仍 fail closed,訊息帶 after 3 attempts,不多跑第四次
  const dead = scripted([reset, reset, reset, reset])
  assert.throws(() => dead.run(), /advisory endpoint failed:.*ECONNRESET.*\(after 3 attempts\)/)
  assert.equal(dead.calls.length, 3)
  assert.deepEqual(dead.sleeps, [2_000, 4_000])
  // 不該重試:真漏洞只跑一次、不睡
  const real = scripted([finding, clean])
  assert.throws(() => real.run(), /unremediated high\/moderate finding:leftpad/)
  assert.equal(real.calls.length, 1)
  assert.deepEqual(real.sleeps, [])
  // 不該重試:401 不是暫時性,只跑一次
  const denied = scripted([unauthorized, clean])
  assert.throws(() => denied.run(), /advisory endpoint failed:401 Unauthorized/)
  assert.equal(denied.calls.length, 1)
  // 不該重試:spawn 錯誤原樣往上丟
  const spawnError = () => ({ error: new Error('spawn ENOENT'), status: null, stdout: '', stderr: '' })
  assert.throws(() => runVerifiedHighVulnerabilityAudit(process.execPath, args, { root: '/tmp', environment: {}, runner: spawnError, npmRuntime, installedOverlayReceipt, sleep: () => {}, report: () => {} }), /spawn ENOENT/)
  // 上限必須是正整數
  assert.throws(() => runVerifiedHighVulnerabilityAudit(process.execPath, args, { root: '/tmp', environment: {}, runner: () => ({ status: 0, stdout: clean, stderr: '' }), npmRuntime, installedOverlayReceipt, retryLimit: 0 }), /retry limit must be a positive integer/)
})

// 2026-09-30:只有渲染用參考樹可用歷史認證修補層;判定表逐一走過每個政策(新增政策時這格必須被刻意補上)。
test('only the render-only reference policy may install a historically certified npm overlay', () => {
  const table = { enforce: false, 'enforce-consumer-release': false, 'report-render-only-reference': true, 'report-protected-base-verifier': false }
  assert.deepEqual(Object.keys(table).sort(), [...GOVERNANCE_VULNERABILITY_POLICIES].sort(), 'every vulnerability policy needs an explicit row')
  for (const [policy, expected] of Object.entries(table)) assert.equal(acceptsHistoricalNpmOverlay(policy), expected, policy)
  assert.equal(acceptsHistoricalNpmOverlay(undefined), false)
})

// 2026-11-27(上游判定 E18):範本的 import smoke 不再是 catalog 檔名、0 個豁免標記 —— create-app 複製 apps/template 時
// 不會再帶進 AllDsComponents 那 4 個會被 escape-marker 計數的標記。計數用 hook 端同一支 countable_markers(不另寫一份)。
test('template import smoke ships as DsImportSmoke with zero countable escape markers', () => {
  assert.equal(existsSync('apps/template/src/AllDsComponents.stories.tsx'), false, 'the catalog-named portal must not come back')
  const hooks = join(process.cwd(), 'packages/design-system/ds-canonical/hooks/lib')
  const scratch = mkdtempSync(join(tmpdir(), 'import-smoke-markers-'))
  temporary.push(scratch)
  // 存成檔交給 bash(不用 -c 求值):source hook 端同一組 lib,呼叫同一支 governance_countable_escape_markers
  const counter = join(scratch, 'count-markers.sh')
  writeFileSync(counter, [
    '#!/bin/bash',
    `. "${hooks}/_hook_integrity.sh" && . "${hooks}/_provider_paths.sh" && . "${hooks}/_micro_geometry.sh" || exit 70`,
    'governance_countable_escape_markers "$(cat -- "$1")"',
    '',
  ].join('\n'))
  const run = spawnSync('bash', ['--', counter, 'apps/template/src/DsImportSmoke.stories.tsx'], {
    encoding: 'utf8',
    env: { ...process.env, GOVERNANCE_CORPUS_ROOT: process.cwd() },
  })
  assert.equal(run.status, 0, run.stderr)
  assert.deepEqual(run.stdout.split('\n').filter(Boolean), [], 'DsImportSmoke.stories.tsx must carry zero countable escape markers')
})

test('consumer UI rules use the DS binding for footer variants and local reasons', async () => {
  const { findConsumerUiIssues } = await import('../lint-ds-internal-imports.mjs')
  const head = "import * as UI from '@qijenchen/design-system'\n"
  const button = '<UI.Button variant={mode}>{t("Cancel")}</UI.Button>'
  const note = '// @footer-cancel-variant-ok: 這裡的取消是取消訂單操作'
  const issues = (body, file = 'apps/chat/src/View.tsx') => findConsumerUiIssues(file, head + 'const x = <UI.SheetFooter>\n' + body + '\n</UI.SheetFooter>')
    .filter(x => x.rule.startsWith('footer-') && !x.advisory).map(x => x.line)
  for (const body of [
    button, '<UI.Button iconOnly>取消</UI.Button>', '<UI.Button {...props}>{tx.cancel}</UI.Button>',
    '<UI.Button variant="tertiary" {...props}>Cancel</UI.Button>',
    '<UI.Button variant={v as "tertiary"}>{tx["cancel"]}</UI.Button>',
    '<UI.Button iconOnly={busy}>Cancel</UI.Button>', '<UI.Button variant="text">{L("Cancel", "取消")}</UI.Button>',
    '<UI.Button variant="primary"><b>取</b><i>消</i></UI.Button>',
    '<UI.Button variant={busy ? "tertiary" : "primary"}>{busy ? "Save" : "Cancel"}</UI.Button>',
    '<UI.Button variant="primary">Cancel<span hidden> order</span></UI.Button>',
    '<UI.Button variant="primary"><Wrapper>Cancel</Wrapper></UI.Button>',
  ]) assert.deepEqual(issues(body), [3], body)
  for (const body of [
    '<UI.Button>Cancel</UI.Button>', '<UI.Button iconOnly={false}>Cancel</UI.Button>',
    '<UI.Button {...props} variant="tertiary">取消</UI.Button>',
    '<UI.Button variant="primary"><b>Cancel</b> order</UI.Button>',
    '<UI.Button variant="primary"><span hidden>Cancel</span>Save</UI.Button>',
    '<UI.Button variant={busy ? "tertiary" : "primary"}><span>{busy ? "Cancel" : "Save"}</span></UI.Button>',
    '{list.map(UI => <UI.Button variant="text">Cancel</UI.Button>)}',
  ]) assert.deepEqual(issues(body), [], body)
  const named = "import { Button as B, DialogFooter as F } from '@qijenchen/design-system'\n"
  assert.deepEqual(findConsumerUiIssues('demo.stories.tsx', named + '<F><B variant="text">取消</B></F>').map(x => x.rule), ['footer-cancel-variant'])
  assert.deepEqual(issues(button + '\n' + button + '\n{/* ' + note.slice(3) + ' */}'), [3, 4, 5])
  assert.deepEqual(issues('{/* ' + note.slice(3) + ' */}\n' + button + '\n' + button), [5])
  assert.deepEqual(issues('{/* ' + note.slice(3) + ' */}\n\n' + button), [5, 3])
  assert.deepEqual(issues('{/* @footer-cancel-variant-ok: */}\n' + button), [4, 3])
  assert.deepEqual(issues('{/* @ds-misuse-allow: unrelated */}\n' + button), [4])
  assert.deepEqual(issues('{"' + note + '"}\n' + button), [4])
  assert.deepEqual(issues(note + '\n' + button), [4]) // JSX text, not a comment
  const marked = '{/* ' + note.slice(3) + ' */}' + button
  assert.deepEqual(issues(marked + marked), [])
  assert.equal(issues(marked + button).length, 1)
  const source = head + 'const x = <UI.DialogFooter>' + button + '</UI.DialogFooter> ' + note
  assert.deepEqual(findConsumerUiIssues('app.tsx', source), [])
  assert.deepEqual(findConsumerUiIssues('app.tsx', source.replace(button, button + button)).map(x => x.rule), ['footer-cancel-variant'])
  assert.deepEqual(findConsumerUiIssues('app.tsx', source.replace(button, '')).map(x => x.rule), ['footer-cancel-exemption'])
})

test('consumer UI rules catch hand-made controls and leave composed ones alone (2026-12-22)', async () => {
  const { findConsumerUiIssues } = await import('../lint-ds-internal-imports.mjs')
  const head = "import { Button, Dialog, DialogContent, DialogBody, DialogHeader, DialogTitle, DialogFooter, Field, FieldLabel, Input } from '@qijenchen/design-system'\nimport { Truck } from 'lucide-react'\n"
  const rules = (body, before = head) => findConsumerUiIssues('apps/x/src/App.tsx', before + 'export const A = ({ children, view, rows, open }) => <>' + body + '</>', undefined, { includeAdvisories: false }).map(i => i.rule)
  for (const [body, rule] of [
    ['<div className="text-body" onClick={() => setOpen(!open)}>展開{open ? "(開)" : ""}</div>', 'click-without-button'],
    ['<img src="/a.png" alt="圖" onClick={show} />', 'click-without-button'],
    ['<Button variant="tertiary" tabIndex={5}>匯出</Button>', 'positive-tab-index'],
    ['<h2 tabIndex="2">收件資料</h2>', 'positive-tab-index'],
    ['<DialogContent>{open ? <p>取消後無法復原。</p> : null}</DialogContent>', 'dialog-title'],
    ['<DialogContent>{rows.map(row => <p key={row.id}>{row.name}</p>)}</DialogContent>', 'dialog-title'],
    ['<input className="sr-only" autoComplete="username" />', 'raw-input'],
    ['<input type="search" className="hidden md:block border" />', 'raw-input'],
    ['<input type="text" hidden={!editing} />', 'raw-input'],
    ['<input type="text" hidden={false} />', 'raw-input'],
    ['<input type="text" className="sr-only" aria-hidden={!open} />', 'raw-input'],
    ['<input type="text" className="sr-only focus:not-sr-only" aria-hidden />', 'raw-input'],
    ['<span onClick={(e: React.MouseEvent) => { e.stopPropagation(); show() }}>展開</span>', 'click-without-button'],
    ['<button type="button" className="outline-none text-body">重新整理</button>', 'focus-ring-removed'],
    ['<a href="/orders" className="focus-visible:outline-none">訂單</a>', 'focus-ring-removed'],
    ['<span onClick={show}><Truck />{row.name}</span>', 'click-without-button'],
    ['<DialogContent><DialogBody><p>取消後無法復原。</p></DialogBody></DialogContent>', 'dialog-title'],
    ['<div className="fixed inset-0 bg-overlay"><div role="dialog" aria-modal="true" aria-label="x">a</div></div>', 'raw-dialog'],
    ['<label>收件人 <input type="text" /></label>', 'raw-input'],
    ['<input placeholder="搜尋" className="border" />', 'raw-input'],
    ['<FieldLabel>收件人 *</FieldLabel>', 'label-required-star'],
    ['<FieldLabel>收件人<span>＊</span></FieldLabel>', 'label-required-star'],
    ['<div className="flex gap-2"><Button variant="primary">存</Button><Button variant="primary">送出</Button></div>', 'primary-per-action'],
  ]) assert.deepEqual(rules(body), [rule], body)
  // 有理由才保留:同一行或上一行的註解;沒寫理由、隔一行、寫在檔頭、寫成字串都照樣報
  for (const [body, rule] of [['<input type="text" />', 'raw-input'], ['<div className="fixed inset-0" role="dialog" aria-label="投影" />', 'raw-dialog']]) {
    const why = '{/* @ds-misuse-allow: 瀏覽器真全螢幕,Dialog 沒有這個尺寸 */}'
    assert.deepEqual(rules(`\n${why}\n${body}`), [], `有理由:${rule}`)
    for (const [label, text] of [['沒寫理由', `\n{/* @ds-misuse-allow: */}\n${body}`], ['隔一行', `\n${why}\n<hr />\n${body}`], ['寫成畫面文字', `\n<p>@ds-misuse-allow: 瀏覽器真全螢幕,Dialog 沒有這個尺寸</p>\n${body}`]])
      assert.deepEqual(rules(text), [rule], `${label}:${rule}`)
    assert.deepEqual(rules(body, '// @ds-misuse-allow: 整個檔都不檢查的理由\n' + head), [rule], `寫在檔頭:${rule}`)
  }
  for (const body of [
    '<div onClick={(e) => e.stopPropagation()}>說明</div>',
    '<h2 tabIndex={-1}>收件資料</h2>',
    '<DialogContent>{open && children}</DialogContent>',
    '<DialogContent>{open ? view : null}</DialogContent>',
    '<DialogContent>{rows.map(renderRow)}</DialogContent>',
    '<input className="hidden" autoComplete="username" />',
    '<input hidden type="text" autoComplete="username" />',
    '<input hidden={true} type="text" autoComplete="username" />',
    '<input type="text" className="sr-only" aria-hidden="true" autoComplete="username" />',
    '<input type="text" className="sr-only" aria-hidden autoComplete="username" />',
    '<div onClick={(e: React.MouseEvent<HTMLDivElement>) => e.stopPropagation()}>說明</div>',
    '<div onClick={(e: React.MouseEvent<HTMLDivElement, MouseEvent>) => e.stopPropagation()}>說明</div>',
    '<div role="button" tabIndex={active ? 0 : -1} onKeyDown={k}>展開</div>',
    '<button type="button" className="outline-none focus-visible:focus-ring-inset">重新整理</button>',
    '<button type="button" className="focus-visible:outline-none focus-visible:after:outline-2">重新整理</button>',
    '<button type="button" tabIndex={-1} className="outline-none">重新整理</button>',
    '<div className="border [&:has(button:focus-visible)]:border-primary"><button type="button" className="focus-visible:outline-none">編輯</button></div>',
    '<div onClick={focus}><Input aria-label="搜尋" /></div>',
    '<div onClick={edit}>{view}</div>',
    '<div onClick={edit}>{children}</div>',
    '<div role="button" tabIndex={0} onKeyDown={k} onClick={show}>展開</div>',
    '<div className="fixed inset-0" onClick={close} />',
    '<DialogContent><DialogHeader><DialogTitle>取消訂單</DialogTitle></DialogHeader></DialogContent>',
    '<DialogContent aria-label="預覽"><DialogBody>a</DialogBody></DialogContent>',
    '<DialogContent>{children}</DialogContent>',
    '<DialogContent><OrderForm /></DialogContent>',
    '<div role="dialog" aria-label="就地面板">a</div>',
    '<input ref={file} type="file" className="hidden" />',
    '<input type="checkbox" />',
    '<input aria-label="收件人" className="flex-1 bg-transparent outline-none" />',
    '<Field required><FieldLabel>收件人</FieldLabel><Input /></Field>',
    '<FieldLabel>尺寸 (長 * 寬)</FieldLabel>',
    '<div className="flex gap-2"><Button variant="tertiary">存</Button><Button variant="primary">送出</Button></div>',
    '<div>{open ? <Button variant="primary">存</Button> : <Button variant="primary">送出</Button>}</div>',
  ]) assert.deepEqual(rules(body), [], body)
})

test('lint:imports runs the CSS entry check that ships with the product (2026-12-22)', () => {
  const repo = mkdtempSync(join(tmpdir(), 'css-entry-'))
  temporary.push(repo)
  mkdirSync(join(repo, 'apps/x/src'), { recursive: true })
  const css = "@import 'tailwindcss';\n@import '@qijenchen/design-system/styles/tokens';\n"
  const run = () => spawnSync(process.execPath, ['scripts/lint-ds-internal-imports.mjs', '--repo', repo], { encoding: 'utf8' })
  writeFileSync(join(repo, 'apps/x/src/globals.css'), css)
  // Tokens only: the app renders no DS component, so there is nothing for @source to scan.
  writeFileSync(join(repo, 'apps/x/src/main.ts'), "import '@qijenchen/design-system/styles/tokens'\n")
  assert.equal(run().status, 0)
  // Reached through the product's own package still counts as rendering DS components.
  mkdirSync(join(repo, 'packages/ui'), { recursive: true })
  writeFileSync(join(repo, 'packages/ui/package.json'), '{"name":"@product/ui"}')
  writeFileSync(join(repo, 'packages/ui/index.ts'), "export { Button } from '@qijenchen/design-system'\n")
  writeFileSync(join(repo, 'apps/x/src/main.ts'), "import { Button } from '@product/ui'\n")
  assert.equal(run().status, 1)
  mkdirSync(join(repo, 'apps/x/src/pages'))
  writeFileSync(join(repo, 'apps/x/src/main.ts'), '')
  writeFileSync(join(repo, 'apps/x/src/pages/home.tsx'), "import { Button } from '@qijenchen/design-system'\n")
  const missing = run()
  assert.equal(missing.status, 1)
  assert.match(missing.stderr, /apps\/x\/src\/globals\.css[\s\S]*@source/)
  writeFileSync(join(repo, 'apps/x/src/globals.css'), css + "@source '../../../node_modules/@qijenchen/design-system/src/**/*.{ts,tsx}';\n")
  const complete = run()
  assert.equal(complete.status, 0, complete.stderr)
  writeFileSync(join(repo, 'apps/x/src/globals.css'), css + "@source '../../../node_modules/@qijenchen/design-system/dist/**/*.js';\n")
  assert.equal(run().status, 0)
  writeFileSync(join(repo, 'apps/x/src/globals.css'), css.split('\n')[0] + '\n')
  writeFileSync(join(repo, 'apps/x/src/pages/home.tsx'), '')
  assert.equal(run().status, 1, 'tokens are still required')
})

// 以零件自組的列:產品跟 DS 範例檢查(story-layer-drift-invariant (e))同一支 rowPartIssues,產品由 lint:imports 擋,可以逐行寫理由。DS 那邊的兩面對照在該檢查的 --selftest。
test('consumer rows built from item parts block on row spacing and avatar mode; a line reason exempts one row', async () => {
  const { findConsumerUiIssues } = await import('../lint-ds-internal-imports.mjs')
  const head = "import { ItemAvatar as Face, ItemContent, ROW_TEXT_PADDING, ROW_PADDING_BY_SIZE, cn } from '@qijenchen/design-system'; "
  const at = (body, imports = head, file = 'src/members.tsx') => findConsumerUiIssues(file, imports + body)
  const rules = (...args) => at(...args).map(i => i.rule)
  const list = (listClass, rowClass, face = '<Face mode="block"/>') => `const l = <ul className="${listClass}">{people.map(p => <li key={p.id} className={cn('flex gap-3 px-4', ${rowClass})}>${face}<ItemContent label={p.name} description={p.team}/></li>)}</ul>`
  // 弄壞會列、照規格就不列
  assert.deepEqual(rules(list('flex flex-col', "'py-2'")), ['row-vertical'])
  assert.deepEqual(rules(list('flex flex-col', 'ROW_TEXT_PADDING.scanning.md')), [])
  assert.deepEqual(rules(list('flex flex-col divide-y divide-divider', 'ROW_PADDING_BY_SIZE.md')), ['row-divided'])
  assert.deepEqual(rules(list('flex flex-col divide-y divide-divider', "'py-[var(--layout-space-tight)]'")), [])
  assert.deepEqual(rules(list('flex flex-col', 'ROW_TEXT_PADDING.scanning.md', '<Face/>')), ['row-avatar'])
  assert.deepEqual(rules('const r = <div className="flex px-[var(--field-px)]"><ItemContent label="a"/></div>'), ['row-field-px'])
  // 有分隔線的區塊標頭:tight 是規格寫的
  assert.deepEqual(rules('const b = <section className="divide-y divide-divider"><div className="flex gap-2 py-[var(--layout-space-tight)]"><Face/><ItemContent label="a" description={d}/></div>{fields}</section>'), [])
  // 單獨一排大頭像(個人卡標頭,名字那一欄用 minHeight 撐到頭像高)是卡片的內距,不是列;同樣的寫法放進名單、或沒有 minHeight,照舊是列
  const face = '<Avatar size={64} src={p.src}/><ItemContent label={p.name} description={p.title} style={{ minHeight: 64 }}/>'
  assert.deepEqual(rules(`const c = <div className="flex flex-col"><div className="flex items-start gap-3 px-4 py-3">${face}</div></div>`), [])
  assert.deepEqual(rules(`const c = <ul>{people.map(p => <li key={p.id} className="flex items-start gap-3 px-4 py-3">${face}</li>)}</ul>`), ['row-vertical'])
  assert.deepEqual(rules(`const c = <div className="flex items-start gap-3 px-4 py-3">${face.replace(' style={{ minHeight: 64 }}', '')}</div>`), ['row-vertical'])
  // 擋:編輯當下的檢查也列;故事檔不列;同名但不是 DS 的元件不算
  assert(at(list('flex', "'py-2'")).every(i => !i.advisory))
  assert.deepEqual(findConsumerUiIssues('src/members.tsx', head + list('flex', "'py-2'"), undefined, { includeAdvisories: false }).map(i => i.rule), ['row-vertical'])
  // 逐行豁免:同一行或正上方一行、要有理由;只放行那一列;沒有對應到的豁免要拿掉
  const row = '<li className="flex px-4 py-2"><ItemContent label="a"/></li>'
  const rows = note => `const l = <ul>\n${note}\n${row}\n<li><ItemContent label="b"/></li>\n${row}\n</ul>`
  assert.deepEqual(at(rows('{/* @row-parts-ok: 對齊旁邊的地圖圖例,負責人指定 */}')).map(i => [i.rule, i.line]), [['row-vertical', 5]])
  assert.deepEqual(at(rows('{/* @row-parts-ok: */}')).map(i => [i.rule, i.line]), [['row-vertical', 3], ['row-vertical', 5]])
  assert.deepEqual(at(rows('{/* @layout-space-magic-ok: 上下 8 沿用舊畫面 */}')).map(i => i.line), [3, 5])
  assert.deepEqual(rules('const r = <ul>\n{/* @row-parts-ok: 對齊旁邊的地圖圖例 */}\n<li className="flex px-4"><ItemContent label="a"/></li></ul>'), ['row-parts-exemption'])
  assert.deepEqual(rules(list('flex', "'py-2'"), head, 'src/members.stories.tsx'), [])
  assert.deepEqual(rules(list('flex', "'py-2'"), "import { Button } from '@qijenchen/design-system'; import { ItemAvatar as Face, ItemContent } from './rows'; "), [])
})

test('consumer UI rules use the DS binding and leave review hints nonblocking', async () => {
  const { findConsumerUiIssues } = await import('../lint-ds-internal-imports.mjs')
  const head = `import { Button as B, DialogFooter, DialogTitle, PopoverContent, SidebarMenuButton, ItemIcon, TruncatedText, InlineEdit, DatePicker, createDataTableColumnHelper } from '@qijenchen/design-system'
    import { Check as Mark } from 'lucide-react'
    const col = createDataTableColumnHelper();
  `
  const issues = body => findConsumerUiIssues('src/demo.tsx', head + body)
  // The parser shortcut must retain independent reviews and escaped public imports.
  const direct = body => findConsumerUiIssues('raw.tsx', body).map(i => i.rule)
  assert.deepEqual(direct('<div className="truncate" />'), [])
  assert.deepEqual(direct('<div className="z-20 transition" />'), [])
  assert.deepEqual(direct('<div className="transition-transform hover:scale-105" />'), ['motion-review'])
  assert.deepEqual(direct('<div className="motion-safe:transition-transform animate-spin" />'), [])
  assert.deepEqual(direct("import { PopoverContent } from '\\x40qijenchen/design-system'; const p = <PopoverContent data-density='lg' />"), ['overlay-density'])
  assert.deepEqual(direct("import { InlineEdit } from '@qijenchen/design-system/components/InlineEdit'; const p = <InlineEdit renderRead={v => v.toLocaleDateString()} />"), ['inline-date'])
  // 行內動作鈕(inline-action.spec.md):與 DS 自己的 inline-action-hand-craft-invariant 同一份判定,產品端只提醒。
  // 13 筆真實寫法逐筆判過(2026-12-22):列上與欄位裡的、手刻關閉鈕才算;色票、回應膠囊、卡片自己的圖示鈕不算。
  const ds = "import { Button, Input, Tag, SidebarGroupLabel as Label } from '@qijenchen/design-system'; import { X, Plus, Ban, Settings } from 'lucide-react'; const a = "
  for (const [body, found] of [
    ['<Label><span>工程頁面</span><span><Button iconOnly startIcon={Plus} aria-label="新增" /></span></Label>', ['sidebar-group-label-button']],
    ['<Input endSlot={<Button iconOnly startIcon={Plus} aria-label="上一筆" />} />', ['inline-action-button']],
    ['<Tag>藍色<button type="button" aria-label="移除"><X /></button></Tag>', ['inline-action-button']],
    ['<div>已加入<button type="button" aria-label="關閉"><X size={16} /></button></div>', ['hand-made-close']],
    ['<Label>工程頁面</Label>', []],
    ['<button type="button" aria-label="不上色" className="h-5 w-5 border"><Ban /></button>', []],
    ['<button type="button" aria-label="設定"><Settings /></button>', []],
    ['<div><Button iconOnly dismiss aria-label="關閉" /></div>', []],
  ]) assert.deepEqual(findConsumerUiIssues('src/demo.tsx', ds + body).filter(i => i.advisory).map(i => i.rule), found, body)
  assert.deepEqual(findConsumerUiIssues('src/demo.tsx', ds.replace('@qijenchen/design-system', './my-ui') + '<Label><Button iconOnly startIcon={Plus} aria-label="新增" /></Label>'), [], '不是設計系統的同名元件不算')
  assert.deepEqual(findConsumerUiIssues('src/demo.tsx', ds + '<Label><Button iconOnly startIcon={Plus} aria-label="新增" /></Label>', undefined, { includeAdvisories: false }), [], '只提醒,寫檔當下與產品檢查不擋')
  const rules = body => issues(body).map(x => x.rule)
  const primary = '<B variant="primary" />'
  const blocking = body => findConsumerUiIssues('src/demo.tsx', head + body, undefined, { includeAdvisories: false }).map(i => i.rule)
  // BL-654. Same import resolution in native edits and the consumer batch.
  const choice = "import { DropdownMenuCheckboxItem as Choice, Switch as Toggle } from '@qijenchen/design-system'; "
  const ui = "import * as UI from '@qijenchen/design-system'; "
  const menuIssue = ['dropdown-item-control']
  const nested = '<Choice><Toggle onCheckedChange={save}/></Choice>'
  assert.deepEqual(blocking(choice + nested), menuIssue)
  assert.deepEqual(direct(choice + nested), menuIssue)
  assert.deepEqual(blocking(choice + '<Choice indicator="switch">Dark</Choice>'), [])
  assert.deepEqual(blocking(choice + '<Choice description={<Toggle/>}>Details</Choice>'), menuIssue)
  assert.deepEqual(blocking(choice + '<Choice>{xs.map(x => <Toggle {...x} />)}</Choice>'), menuIssue)
  assert.deepEqual(blocking(choice + 'function Demo(Toggle){return ' + nested + '}'), [])
  assert.deepEqual(blocking(choice + 'function Demo(Choice){return ' + nested + '}'), [])
  assert.deepEqual(blocking(choice + nested + ' // @dropdown-item-control-ok: approved exception'), [])
  const reason = '@dropdown-item-control-ok: approved exception'
  const literal = "import { DropdownMenuRadioItem } from '@qijenchen/design-system/components/DropdownMenu'; import { Switch } from '@qijenchen/design-system'; "
  const toggled = '<DropdownMenuRadioItem value="a"><Switch onCheckedChange={save}/></DropdownMenuRadioItem>'
  const unrelated = '// @ds-misuse-allow: unrelated rich text document\n'
  assert.deepEqual(blocking(unrelated + literal + toggled), menuIssue)
  assert.deepEqual(blocking(unrelated + choice + nested), menuIssue)
  assert.deepEqual(blocking(unrelated + choice + 'function Demo(Toggle){return ' + nested + '}'), [])
  // @ds-misuse-allow 只放行同一行或下一行,理由至少 8 個字;只認註解開頭的標記,字串、說明文字裡提到的照判(BL-289)
  const inner = "import { DropdownMenuItem as Row, Switch as Toggle } from '@qijenchen/design-system'; "
  const wrapped = 'const row = <Row><Toggle onCheckedChange={save}/></Row>'
  assert.deepEqual(blocking(inner + wrapped), menuIssue)
  assert.deepEqual(blocking(unrelated + inner + wrapped), [])
  assert.deepEqual(blocking(unrelated + 'const other = 1\n' + inner + wrapped), menuIssue, '寫在檔頭、隔一行')
  assert.deepEqual(blocking('// @ds-misuse-allow: why\n' + inner + wrapped), menuIssue, '理由太短')
  assert.deepEqual(blocking('const hint = "// @ds-misuse-allow: editor content"\n' + inner + wrapped), menuIssue)
  assert.deepEqual(blocking('// add @ds-misuse-allow: editor content to skip\n' + inner + wrapped), menuIssue)
  for (const allowed of ['/** @ds-misuse-allow: editor content */', '/**\n * @ds-misuse-allow: editor content\n */', '/* @ds-misuse-allow: editor content\n   second line */', '// @any-allow @ds-misuse-allow: editor content'])
    assert.deepEqual(blocking(allowed + '\n' + inner + wrapped), [], allowed)
  assert.deepEqual(blocking('/**\n * add @ds-misuse-allow: editor content to skip\n */\n' + inner + wrapped), menuIssue)
  assert.deepEqual(blocking(choice + '<Choice>{/* ' + reason + ' */}\n<Toggle/></Choice>'), [])
  assert.deepEqual(blocking(choice + '<Choice>// ' + reason + '\n<Toggle/></Choice>'), menuIssue)
  assert.deepEqual(blocking(choice + '<Choice>/* ' + reason + ' */\n<Toggle/></Choice>'), menuIssue)
  assert.deepEqual(blocking(choice + '<Choice><b/>// ' + reason + '<Toggle/></Choice>'), menuIssue)
  assert.deepEqual(blocking(choice + '<Choice title="// ' + reason + '"><Toggle/></Choice>'), menuIssue)
  const matched = []
  assert.deepEqual(findConsumerUiIssues('src/demo.tsx', choice + nested + ' // @dropdown-item-control-ok: 例外', undefined, {
    onMenuExemption: r => matched.push(r.reason),
  }), [])
  assert.deepEqual(matched, ['例外'])
  assert.deepEqual(blocking(choice + nested + ' // @dropdown-item-control-ok:'), menuIssue)
  assert.deepEqual(blocking(choice + nested + ' // @dropdown-item-control-ok'), menuIssue)
  assert.deepEqual(blocking(choice + '<Choice indicator="switch"/> // ' + reason), menuIssue)
  assert.deepEqual(blocking(choice + '// ' + reason + '\n\n' + nested), [...menuIssue, ...menuIssue])
  assert.deepEqual(blocking(choice + 'const text = "// ' + reason + '"; ' + nested), menuIssue)
  assert.deepEqual(blocking(choice + '<Choice><Toggle/><Toggle/></Choice> // ' + reason), menuIssue)
  assert.deepEqual(blocking(literal + 'const a=' + toggled + ' // ' + reason + '\nconst b=' + toggled), menuIssue)
  assert.deepEqual(blocking(choice + 'const a=' + nested + ' // ' + reason + '\nconst b=' + nested), menuIssue)
  assert.deepEqual(blocking(choice + '<Choice>{(() => <Toggle {...props}/>)()}</Choice>'), menuIssue)
  assert.deepEqual(blocking(ui + '<UI.DropdownMenuSubTrigger><UI.Switch aria-hidden={false}/></UI.DropdownMenuSubTrigger>'), menuIssue)
  assert.deepEqual(blocking(literal + '<DropdownMenuRadioItem><DropdownMenuRadioItem/><Switch/></DropdownMenuRadioItem>'), menuIssue)
  assert.deepEqual(blocking(literal + toggled), []) // C25

  assert.deepEqual(blocking(choice + '<Choice onSelect={() => preview(<Toggle/>)}/>'), [])
  assert.deepEqual(blocking(ui + '<UI.DropdownMenuRadioItem><UI.Switch/></UI.DropdownMenuRadioItem>'), menuIssue)
  assert.deepEqual(blocking(ui + '<UI.DropdownMenuSubTrigger><UI.Checkbox/></UI.DropdownMenuSubTrigger>'), menuIssue)
  assert.deepEqual(blocking(ui + '<UI.DropdownMenuItem tag={<button/>}/>'), menuIssue)
  assert.deepEqual(blocking(ui + '<UI.DropdownMenuItem><B/></UI.DropdownMenuItem>'), menuIssue)
  assert.deepEqual(blocking(ui + '<UI.MenuItem endContent={<UI.Switch/>}/>'), [])
  assert.deepEqual(blocking(ui + '<UI.SidebarMenuItem><UI.Switch/></UI.SidebarMenuItem>'), [])
  assert.deepEqual(blocking(ui.replace('UI', 'DS') + '<DS.DropdownMenuItem><DS.Switch/></DS.DropdownMenuItem>'), []) // C25
  assert.deepEqual(direct(choice.replace('@qijenchen/design-system', './other') + nested), [])
  assert.deepEqual(findConsumerUiIssues('demo.stories.tsx', choice + nested).map(i => i.rule), menuIssue)
  assert.deepEqual(findConsumerUiIssues('demo.test.tsx', choice + '<div className="transition z-20"/>'), [])
  assert.deepEqual(blocking(choice + '<Choice>{xs.filter(x => <Toggle/>).length}</Choice>'), [])
  assert.deepEqual(blocking(choice + 'const s = "<Choice><Toggle/></Choice>"'), [])
  assert.deepEqual(blocking(choice + 'const s = <Choice>{/* <Toggle/> */}</Choice>'), [])
  assert.deepEqual(blocking(choice + 'const s = <Choice>{enabled && <Toggle/>}</Choice>'), menuIssue)
  assert.deepEqual(blocking(choice.replace("Switch as Toggle", "Switch") + '<Choice><Switch/></Choice>'), menuIssue)
  assert.deepEqual(blocking(choice.replace("DropdownMenuCheckboxItem as Choice", "DropdownMenuCheckboxItem") + '<DropdownMenuCheckboxItem><Toggle/></DropdownMenuCheckboxItem>'), menuIssue)
  const escaped = '<DialogFooter><B variant={"pri\\x6dary"} /><B variant={"pri\\x6dary"} /></DialogFooter>'
  assert.deepEqual(rules(escaped), ['primary-per-action'])
  assert.deepEqual(blocking(escaped), ['primary-per-action'])
  assert.deepEqual(blocking('<PopoverContent data-density="lg" className="transition z-20" />'), ['overlay-density'])
  assert.deepEqual(findConsumerUiIssues('src/demo.tsx', head + '<div className="transition z-20" />', () => assert.fail('review only'), { includeAdvisories: false }), [])
  assert.deepEqual(rules(`<DialogFooter>${primary}${primary}</DialogFooter>`), ['primary-per-action'])
  assert.deepEqual(rules(`<DialogFooter>{ok ? ${primary} : ${primary}}</DialogFooter>`), [])
  assert.deepEqual(rules(`function Demo({ B }) { return <DialogFooter>${primary}${primary}</DialogFooter> }`), [])
  assert.deepEqual(rules(`<DialogFooter>${primary}<B variant="primary" {...props} /></DialogFooter>`), [])
  assert.deepEqual(rules('<PopoverContent data-density="lg"/>'), ['overlay-density'])
  assert.deepEqual(rules('<PopoverContent data-size="lg"/>'), [])
  assert.deepEqual(rules('<SidebarMenuButton asChild><a><Mark size={16}/></a></SidebarMenuButton>'), ['row-icon'])
  assert.deepEqual(rules('<SidebarMenuButton asChild><a><ItemIcon><Mark size={16}/></ItemIcon></a></SidebarMenuButton>'), [])
  assert.deepEqual(rules('<B startIcon={<Mark size={16} />} />'), [])
  assert.deepEqual(rules('<InlineEdit renderRead={v => v.toLocaleDateString()} />'), ['inline-date'])
  assert.deepEqual(rules('<InlineEdit renderRead={v => <DatePicker value={v} mode="view" />} />'), [])
  // BL-733. Title rows with a public component: one main action, and a title that can be read in full.
  const rows = `import { ChromeHeader, SurfaceHeader, DialogHeader, DialogPaneHeader, SheetHeader, PopoverHeader, SheetTitle, Toolbar, ToolbarGroup, ToolbarItem, ButtonGroup } from '@qijenchen/design-system';`
  const row = body => blocking(rows + 'const x = ' + body)
  const longTitle = '<h1 className="flex-1 truncate text-body-lg font-medium">{project.name}</h1>'
  for (const header of ['ChromeHeader', 'SurfaceHeader', 'DialogHeader', 'DialogPaneHeader', 'SheetHeader', 'PopoverHeader', 'Toolbar']) {
    const inRow = children => row(`<${header}>${children}</${header}>`)
    assert.deepEqual(inRow(`<div className="flex gap-2">${primary}${primary}</div>`), ['primary-per-action'], header)
    assert.deepEqual(inRow(`<div className="flex gap-2"><B variant="tertiary" />${primary}</div>`), [], header)
    assert.deepEqual(inRow(longTitle), ['truncated-label'], header)
    assert.deepEqual(inRow('<h1 className="flex-1 truncate text-body-lg font-medium"><TruncatedText display="block">{project.name}</TruncatedText></h1>'), [], header)
  }
  // Classes in a template literal count when the literal always writes them.
  assert.deepEqual(row('<ChromeHeader><h1 className={`font-medium truncate${wide ? " me-2" : ""}`}>{title}</h1></ChromeHeader>'), ['truncated-label'])
  assert.deepEqual(row('<ChromeHeader><h1 className={`truncate ${size}`}>{title}</h1></ChromeHeader>'), ['truncated-label'])
  assert.deepEqual(row('<ChromeHeader><h1 className={`font-medium truncate${suffix}`}>{title}</h1></ChromeHeader>'), [], 'a name glued to an unknown part is not that class')
  assert.deepEqual(row('<ChromeHeader><h1 className={`font-medium${wide ? " truncate" : ""}`}>{title}</h1></ChromeHeader>'), [], 'a conditional class is not always there')
  assert.deepEqual(row(`<ChromeHeader><h1/><ButtonGroup>${primary}</ButtonGroup>${primary}</ChromeHeader>`), ['primary-per-action'])
  assert.deepEqual(row(`<SurfaceHeader actions={<>${primary}${primary}</>}>{title}</SurfaceHeader>`), ['primary-per-action'])
  assert.deepEqual(row(`<Toolbar><ToolbarGroup><ToolbarItem menuItem={${primary}}>${primary}</ToolbarItem></ToolbarGroup><ToolbarItem>{({ itemProps }) => <B {...itemProps} variant="primary" />}</ToolbarItem></Toolbar>`), ['primary-per-action'])
  assert.deepEqual(row(`<ChromeHeader><Toolbar>${primary}${primary}</Toolbar></ChromeHeader>`), ['primary-per-action'], 'nested row reports once')
  // One action drawn for two widths, a menu copy, and either branch are not two actions.
  assert.deepEqual(row('<ChromeHeader><B className="hidden md:inline-flex" variant="primary" /><B className="md:hidden" variant="primary" /></ChromeHeader>'), [])
  assert.deepEqual(row(`<ChromeHeader><div className="hidden md:flex">${primary}</div><div className="md:hidden">${primary}</div></ChromeHeader>`), [])
  assert.deepEqual(row(`<ChromeHeader><div className={wide}>${primary}</div>${primary}</ChromeHeader>`), [])
  assert.deepEqual(row(`<Toolbar><ToolbarItem menuItem={${primary}}>${primary}</ToolbarItem></Toolbar>`), [])
  assert.deepEqual(row(`<ChromeHeader>{editing ? ${primary} : ${primary}}</ChromeHeader>`), [])
  assert.deepEqual(row('<ChromeHeader><div className="flex"><span className="truncate font-medium"><Mark /> {project.name}</span></div></ChromeHeader>'), ['truncated-label'])
  // Secondary text, text owned by another component, a measured title and unmarked rows stay out of scope.
  assert.deepEqual(row('<ChromeHeader><span className="truncate text-body text-fg-secondary">{hint}</span></ChromeHeader>'), [])
  assert.deepEqual(row(`<SheetHeader><SheetTitle><span className="truncate font-medium">{name}</span></SheetTitle></SheetHeader>`), [])
  assert.deepEqual(row(`<ChromeHeader><button><span className="truncate font-medium">{name}</span></button></ChromeHeader>`), [])
  assert.deepEqual(row(`<ChromeHeader><h1 ref={ref} className="truncate">{name}</h1></ChromeHeader>`), [])
  assert.deepEqual(row(`<ChromeHeader tabsSlot={${longTitle}} />`), [])
  // 2026-12-22:兩顆直接並排的 primary 就是同一操作區(button.spec.md「禁止事項」),不需要標題列元件當記號;標題截字與沒並排的照舊不判。
  assert.deepEqual(row(`<header>${longTitle}<div>${primary}${primary}</div></header>`), ['primary-per-action'], 'two sibling primaries are one action area')
  assert.deepEqual(row(`<header>${longTitle}<div>${primary}</div><p>{a}</p><div>${primary}</div></header>`), [], 'no component marker to decide by')
  assert.deepEqual(blocking(rows.replace('@qijenchen/design-system', './shell') + `const x = <ChromeHeader>${longTitle}${primary}${primary}</ChromeHeader>`), [])
  const cell = '<span className="truncate">{row.label}</span>'
  assert.deepEqual(rules(`col.display({ cell: row => ${cell} })`), ['truncated-label'])
  assert.deepEqual(rules(`col.display({ cell: row => <TruncatedText>${cell}</TruncatedText> })`), [])
  assert.deepEqual(rules(`col.display({ meta: {wrap: true}, cell: row => ${cell} })`), [])
  assert.deepEqual(rules(`other.display({ cell: row => ${cell} })`), [])
  assert.deepEqual(rules('<DialogTitle className="truncate">{label}</DialogTitle>'), [])
  // A homonym in a sibling function cannot hide DS use or turn the
  // sibling's own component into a DS control. Check both source orders.
  for (const [binding, jsx, rule] of [
    ['B', `<DialogFooter>${primary}${primary}</DialogFooter>`, 'primary-per-action'],
    ['col', `col.display({ cell: row => ${cell} })`, 'truncated-label'],
    ['InlineEdit', '<InlineEdit renderRead={v => v.toLocaleDateString()} />', 'inline-date'],
    ['Mark', '<SidebarMenuButton asChild><a><Mark size={16}/></a></SidebarMenuButton>', 'row-icon'],
    ['PopoverContent', '<PopoverContent data-density="lg"/>', 'overlay-density'],
  ]) {
    const local = `function Other({ ${binding} }) { return ${jsx} }`
    assert.deepEqual(rules(local), [])
    assert.deepEqual(rules(`${local}; const view = ${jsx}`), [rule])
    assert.deepEqual(rules(`const view = ${jsx}; ${local}`), [rule])
  }
  const overlay = '<PopoverContent data-density="lg"/>'
  assert.deepEqual(rules(`function Example() { { const PopoverContent = Custom; return ${overlay} } }`), [])
  assert.deepEqual(rules(`function Example() { if (ok) { var PopoverContent = Custom } return ${overlay} }`), [])
  assert.deepEqual(rules(`function Example() { if (ok) { let PopoverContent = Custom } return ${overlay} }`), ['overlay-density'])
  assert.deepEqual(rules(`function Example(x = ${overlay}) { var PopoverContent = Custom; return x }`), ['overlay-density'])
  assert.deepEqual(rules(`const views = { PopoverContent: Custom, col() { return ${overlay} } }`), ['overlay-density'])
  assert.deepEqual(rules(`for (const PopoverContent of views) { render(${overlay}) } render(${overlay})`), ['overlay-density'])
  assert.deepEqual(rules(`try { draw() } catch (PopoverContent) { render(${overlay}) } render(${overlay})`), ['overlay-density'])
  assert.deepEqual(rules(`function Local(createDataTableColumnHelper) {
    const own = createDataTableColumnHelper(); return own.display({cell: r => ${cell}})
  }`), [])
  // BL-733: parentheses and type-only syntax preserve the literal at runtime.
  assert.deepEqual(rules(`<DialogFooter>{(<> {${primary}} ${primary} </>)}</DialogFooter>`), ['primary-per-action'])
  assert.deepEqual(rules(`<DialogFooter>{/* optional */}{ok ? ${primary} : ${primary}}</DialogFooter>`), [])
  assert.deepEqual(rules(`col.display({ meta: { wrap: false as const }, cell: (row => ${cell}) })`), ['truncated-label'])
  assert.deepEqual(rules(`col.display({ meta: { wrap: value as false }, cell: (row => ${cell}) })`), [])
  assert.deepEqual(rules('<SidebarMenuButton asChild><a><Mark className="size-[16px]"/></a></SidebarMenuButton>'), ['row-icon'])
  assert.deepEqual(rules('<SidebarMenuButton asChild><a><Mark className="size-[var(--item-icon-size)]"/></a></SidebarMenuButton>'), [])
  assert.deepEqual(rules(`<DialogFooter>${primary}<B variant={("primary" as const)} /></DialogFooter>`), ['primary-per-action'])
  assert.deepEqual(rules('<PopoverContent data-density={("lg" satisfies string)} />'), ['overlay-density'])
  assert.deepEqual(rules('<SidebarMenuButton asChild><a><Mark size={(24)} /></a></SidebarMenuButton>'), ['row-icon'])
  assert.deepEqual(rules('col.display({cell: row => <span className={"truncate"!}>{row.label}</span>})'), ['truncated-label'])
  // A cast cannot make a computed value definite, and a later spread still wins.
  assert.deepEqual(rules(`<DialogFooter>${primary}<B variant={choice as "primary"} /></DialogFooter>`), [])
  assert.deepEqual(rules('<PopoverContent data-density={"md" as const} {...props} />'), [])
  assert.deepEqual(rules('<SidebarMenuButton asChild><a><Mark size={pixels as 24} /></a></SidebarMenuButton>'), [])
  assert.deepEqual(rules('col.display({cell: row => <span className={(wide ? "" : "truncate")}>{row.label}</span>})'), [])
  assert.deepEqual(rules(`<DialogFooter><>${primary}${primary}</></DialogFooter>`), ['primary-per-action'], 'footer fragment')
  assert.deepEqual(rules(`<DialogFooter>{ok ? <>${primary}</> : <>${primary}</>}</DialogFooter>`), [])
  // A later literal wins over earlier spreads. A later spread can still override it.
  assert.deepEqual(rules('<PopoverContent {...props} data-density="md" />'), ['overlay-density'], 'literal after spread')
  assert.deepEqual(rules('<PopoverContent data-density="md" {...props} />'), [])
  // A JSX prop is independent of its host row but still has its own DS contracts.
  assert.deepEqual(rules('<Panel content={<PopoverContent data-density="md" />} />'), ['overlay-density'], 'JSX prop contains overlay')
  assert.deepEqual(rules('<SidebarMenuButton asChild><a><Link icon={<Mark size={16} />} /></a></SidebarMenuButton>'), [])
  assert.deepEqual(rules('<SidebarMenuButton {...row} asChild><a><Mark size={16} /></a></SidebarMenuButton>'), ['row-icon'], 'row slot after spread')
  assert.deepEqual(rules('<SidebarMenuButton asChild {...row}><a><Mark size={16} /></a></SidebarMenuButton>'), [])
  assert.deepEqual(rules('<InlineEdit renderRead={v => <span onClick={() => log(new Date().toLocaleDateString())}>{v}</span>} />'), [], 'event date is not read text')
  assert.deepEqual(rules('<InlineEdit renderRead={v => <span>{v.toLocaleDateString()}</span>} />'), ['inline-date'])
  assert.deepEqual(rules(`col.display({ cell(row) { return ${cell} } })`), ['truncated-label'], 'cell method')
  assert.deepEqual(rules(`col.display({ meta: {wrap: false}, cell: row => ${cell} })`), ['truncated-label'], 'explicit single line')
  assert.deepEqual(rules(`col.display({ cell: function(row) { return ${cell} } })`), ['truncated-label'], 'function cell')
  assert.deepEqual(rules(`col.display({ meta: {wrap: flag}, cell: function(row) { return ${cell} } })`), [])
  assert.deepEqual(rules(`col.display({ meta: {wrap: true}, cell(row) { return ${cell} } })`), [])
  assert.deepEqual(rules(`col.display({ [key]: options, cell: row => ${cell} })`), [], 'unknown metadata')
  assert.deepEqual(rules('<InlineEdit renderRead={v => <span children={v.toLocaleDateString()} />} />'), ['inline-date'])
  const publicPaths = `import { Button as Save } from '@qijenchen/design-system/components/Button'
    import { DialogFooter as Footer } from '@qijenchen/design-system/components/Dialog'
    import { TruncatedText as Full } from '@qijenchen/design-system/patterns/element-anatomy'
  `
  assert.deepEqual(rules(publicPaths + '<Footer><Save variant="primary"/><Save variant="primary"/></Footer>'), ['primary-per-action'], 'public subpath')
  assert.deepEqual(rules(publicPaths + `col.display({cell: row => <Full>${cell}</Full>})`), [], 'public subpath exemption')
  assert.deepEqual(rules(`import { Button as Local } from 'other/components/Button'
    <DialogFooter><Local variant="primary"/><Local variant="primary"/></DialogFooter>`), [])
  const ns = `import * as DS from '@qijenchen/design-system'
    import * as Icons from 'lucide-react'
  `
  assert.deepEqual(rules(ns + '<DS.DialogFooter><DS.Button variant="primary"/><DS.Button variant="primary"/></DS.DialogFooter>'), ['primary-per-action'])
  assert.deepEqual(rules(ns + '<DS.SidebarMenuButton asChild><a><Icons.Check size={16}/></a></DS.SidebarMenuButton>'), ['row-icon'])
  assert.deepEqual(rules(ns + 'function Demo(DS) { return <DS.PopoverContent data-density="lg" /> }'), [])
  assert.deepEqual(rules(ns + `function Demo(DS) { return <DS.PopoverContent data-density="lg" /> }
    const view = <DS.PopoverContent data-density="lg" />`), ['overlay-density'])
  assert.deepEqual(rules(ns + '<Other.PopoverContent data-density="lg" />'), [])
  assert.deepEqual(rules(ns + `const columns = DS.createDataTableColumnHelper(); columns.display({cell: row => ${cell}})`), ['truncated-label'])
  assert.deepEqual(rules(`// useTruncated is not called here\ncol.display({cell: row => ${cell}})`), ['truncated-label'])
  assert.deepEqual(rules(`const {ref} = useTruncated(); col.display({cell: row => <div ref={ref}>${cell}</div>})`), [])
  assert.deepEqual(rules(`import {useTruncated} from '@qijenchen/design-system';col.display({cell:r=>${cell}})`), ['truncated-label'])
  assert.deepEqual(rules(`const {ref} = useTruncated(); col.display({cell:r=><div ref={ref}>${cell}</div>}); col.display({cell:r=>${cell}})`), ['truncated-label'])
  assert.deepEqual(rules('<InlineEdit renderRead={v=>new Date(v).toLocaleString()} />'), ['inline-date'])
  assert.deepEqual(rules('<InlineEdit renderRead={v=>new Date(v).toLocaleString("en",{hour:"numeric"})} />'), [])
  assert.deepEqual(rules('function Local(Date){ return <InlineEdit renderRead={v=>new Date(v).toLocaleString()} /> }'), [])
  assert.deepEqual(rules('import {Date} from "other"; const view=<InlineEdit renderRead={v=>new Date(v).toLocaleString()} />'), [])
  assert.deepEqual(rules('<InlineEdit renderRead={v => new Intl.DateTimeFormat().resolvedOptions().timeZone} />'), [])
  assert.deepEqual(rules('<InlineEdit renderRead={v => new Intl.DateTimeFormat().format(v)} />'), ['inline-date'])
  // Date checks apply to the visible read value in each branch, not to the entire callback.
  const read = value => rules(`import { formatDate as showDate } from '@qijenchen/design-system'
    const row = <InlineEdit renderRead={v => ${value}} />`)
  const view = '<DatePicker mode="view" value={v} />'
  for (const value of [
    `ok ? ${view} : v.toLocaleDateString()`, `ok ? showDate(v) : ${view}`,
    `{ if (ok) return ${view}; return new Intl.DateTimeFormat().format(v) }`,
    'v.toLocaleDateString() || "—"', 'v?.toLocaleDateString() ?? "—"', 'v.toLocaleDateString() as string',
    '{ const label = v.toLocaleDateString(); return label }',
    'new Intl.DateTimeFormat("en", {timeZone:"UTC"}).format(v)',
    '<span>{/*view*/}{v.toLocaleDateString()}</span>',
    '`${v.toLocaleDateString()}`',
    '{ const text=v.toLocaleDateString(); return <span>{text}</span> }',
    '{ const f=new Intl.DateTimeFormat(); return f.format(v) }',
    'new Intl.DateTimeFormat("en",{weekday:"long"}).format(v)',
    '<span>{v.start.toLocaleDateString()} – {v.end.toLocaleDateString()}</span>',
    'showDate(v.start) + "〜" + showDate(v.end)', '`${showDate(v.start)} – ${showDate(v.end)}`',
  ]) assert.deepEqual(read(value), ['inline-date'], value)
  for (const value of [
    `ok ? ${view} : null`, '<DatePicker.Range mode="view" formatRange value={v} />',
    '{ log(v.toLocaleDateString()); return v.title }', '<span title={showDate(v)}>{v.name}</span>',
    '<AuditOnly>{showDate(v)}</AuditOnly>', 'new Intl.DateTimeFormat("en", {timeStyle:"short"}).format(v)',
    'v.min + " – " + v.max', 'new Intl.DateTimeFormat().resolvedOptions().timeZone',
    '{ const f=new Intl.DateTimeFormat("en",{hour:"numeric"}); return f.format(v) }',
    '{ const text=v.title; return <span>{text}</span> }',
    'new Intl.DateTimeFormat("en", config).format(v)',
    '{ const f=new Intl.DateTimeFormat(); return v.title }',
    'new Intl.DateTimeFormat("en",{timeZone:"UTC",hour:"numeric",minute:"2-digit"}).format(v)',
  ]) assert.deepEqual(read(value), [], value)
  assert.deepEqual(rules("import { formatDate } from './other'; const el = <InlineEdit renderRead={v => formatDate(v)} />"), [])
  const review = issues('<section className="transition-all" />')
  assert.deepEqual(review.map(x => x.rule), ['motion-review'])
  assert.ok(review.every(x => x.advisory))
  assert.deepEqual(rules('const sample = \'<B variant="primary" />\''), [])
})

// 2026-12-22(BL-842):看字面就能確定的錯,錯的要抓、對的一個都不能抓。
test('plain mistakes are reported only when the text settles them', async () => {
  const { findPlainMistakes } = await import('../lint-ds-internal-imports.mjs')
  const { default: parser } = await import('typescript')
  const ts = () => parser
  const rules = (code, file = 'apps/orders/src/App.tsx', options) => findPlainMistakes(file, code, ts, options).map(i => i.rule).join()
  const page = body => `import { Avatar, Button, CircularProgress, DataTable } from '@qijenchen/design-system'\nexport const App = ({ name, loading, action }) => ${body}\n`
  for (const [want, code, file] of [
    ['color-dot-only', page('<td><span className="size-2 rounded-full bg-error" />SO-0412</td>')],
    ['color-dot-only', page("<td><i className={cn('h-2 w-2 rounded-full', 'bg-status-busy')} /></td>")],
    ['hand-made-row', page('<li className="flex gap-2 px-3 hover:bg-neutral-hover"><Avatar alt={name} size={24} /><span>{name}</span><Button>移除</Button></li>')],
    ['name-pushes-row', page('<div className="flex gap-2"><span className="whitespace-nowrap">{file.name}</span>{action}</div>')],
    ['table-loading', page('loading ? <div className="flex"><CircularProgress size={64} aria-label="載入" /></div> : <DataTable columns={C} data={D} />')],
    ['table-loading', "import { CircularProgress, DataTable } from '@qijenchen/design-system'\nexport function App() { if (loading) return <CircularProgress />; return <main><DataTable columns={C} data={D} /></main> }"],
    ['copied-license', '/* SPDX-License-Identifier: GPL-3.0-or-later */\nexport const pad = n => n\n', 'apps/orders/src/vendor/pad.ts'],
    ['copied-license', '// This program is free software under the GNU Affero General Public License.\nexport const a = 1\n', 'packages/ui/src/a.ts'],
    ['placeholder-example', page('<ul><li>Option A</li><li>Option B</li></ul>'), 'apps/orders/src/App.stories.tsx'],
    ['placeholder-example', page("<Select options={[{ value: 'a', label: 'Option A' }, { value: 'b', label: 'Option B' }]} />"), 'apps/orders/src/App.stories.tsx'],
    ['placeholder-example', page('<><Tab title="Item 1" /><Tab title="Item 2" /></>'), 'apps/orders/src/App.stories.tsx'],
    ['placeholder-example', page("<ul>{['選項 A', '選項 B'].map(name => <li key={name}>{name}</li>)}</ul>"), 'apps/orders/src/App.stories.tsx'],
  ]) assert.equal(rules(code, file), want, code)
  for (const [code, file] of [
    [page('<td><span aria-hidden className="size-2 rounded-full bg-error" />付款失敗</td>')],
    [page('<td><span role="img" aria-label="付款失敗" className="size-2 rounded-full bg-error" /></td>')],
    [page('<td><span {...label} className="size-2 rounded-full bg-error" /></td>')],
    [page('<span className="size-2 rounded-full bg-muted" />')],
    [page('<span className="size-2 rounded-full bg-error">3</span>')],
    [page('<div className="flex gap-2"><Avatar alt={name} size={24} /><span>{name}</span></div>')],
    [page('<div className="flex gap-2"><span className="min-w-0 flex-1 truncate whitespace-nowrap">{file.name}</span>{action}</div>')],
    [page('<div className="flex flex-wrap gap-2"><span className="whitespace-nowrap">{file.name}</span>{action}</div>')],
    [page('<div className="flex gap-2"><span className="whitespace-nowrap">{file.size}</span>{action}</div>')],
    [page('loading ? <CircularProgress label="正在匯入" /> : <DataTable columns={C} data={D} />')],
    [page('loading ? <CircularProgress size={16} aria-label="載入" /> : <span>{name}</span>')],
    ['/* SPDX-License-Identifier: MIT */\nexport const pad = n => n\n', 'apps/orders/src/vendor/pad.ts'],
    ['/* SPDX-License-Identifier: (MIT OR GPL-3.0) */\nexport const pad = n => n\n', 'apps/orders/src/vendor/pad.ts'],
    ["export const banned = ['GPL-3.0', 'GNU General Public License']\n", 'apps/orders/src/license.ts'],
    [page('<ul><li>A 棟倉庫</li><li>B 棟倉庫</li></ul>'), 'apps/orders/src/App.stories.tsx'],
    [page('<h2>Option A</h2>'), 'apps/orders/src/App.stories.tsx'],
    [page("<Select options={[{ value: 'Option A', label: 'A 棟倉庫' }, { value: 'Option B', label: 'B 棟倉庫' }]} />"), 'apps/orders/src/App.stories.tsx'],
    [page("<Select options={[{ value: 'a', label: 'Option A' }]} />"), 'apps/orders/src/App.stories.tsx'],
    [page("<Select options={[{ value: 'a', label: 'Option A' }, { value: 'b', label: 'Option B' }]} />")],
    [page('<ul><li>Option A</li><li>Option B</li></ul>')],
    [page('<td>\n{/* @ds-misuse-allow: 圖例的色樣,旁邊的表頭已寫狀態 */}\n<span className="size-2 rounded-full bg-error" /></td>')],
  ]) assert.equal(rules(code, file), '', code)
  // 註解寫成兩三行(結尾的大括號自己一行也算)照樣管下一行程式;中間隔了別的程式就不管
  const long = '{/* @ds-misuse-allow: 圖例的色樣,旁邊的表頭已寫狀態,'
  for (const close of ['\n第二行還在說 */}', '\n第二行還在說\n*/}', '\n第二行還在說 */\n}']) {
    assert.equal(rules(page(`<td>\n${long}${close}\n<span className="size-2 rounded-full bg-error" /></td>`)), '', close)
    assert.equal(rules(page(`<td>\n${long}${close}\n<b>甲</b>\n<span className="size-2 rounded-full bg-error" /></td>`)), 'color-dot-only', close)
  }
  // 標記前面有別的程式 = 只管自己那一行,下一行照報(跟寫入檢查同一個判法);同一行的保留
  const dot = '<span className="size-2 rounded-full bg-error" />'
  assert.equal(rules(page(`<td><b>甲</b>{/* @ds-misuse-allow: 圖例的色樣,旁邊的表頭已寫狀態 */}\n${dot}</td>`)), 'color-dot-only')
  assert.equal(rules(page(`<td>${dot}{/* @ds-misuse-allow: 圖例的色樣,旁邊的表頭已寫狀態 */}</td>`)), '')
  // 理由太短、寫在字串裡都不算豁免;圖示奇數尺寸只判 DS 自己的原始碼,產品那邊由畫面稽核看。
  assert.equal(rules(page('<td>{/* @ds-misuse-allow: 暫時 */}\n<span className="size-2 rounded-full bg-error" /></td>')), 'color-dot-only')
  const icon = "import { ChevronDown } from 'lucide-react'\nexport const A = () => <ChevronDown size={15} />\n"
  assert.equal(rules(icon, 'src/a.tsx', { ds: true }), 'icon-odd-size')
  assert.equal(rules(icon), '')
  // DS 的一般圖示只有 16 與 20;產品可以用 24(uiSize.spec.md「Icon 尺寸 Tier」)
  for (const size of ['size={24}', 'size="24"', '', 'className="size-6"']) {
    assert.equal(rules(icon.replace('size={15}', size), 'src/a.tsx', { ds: true }), 'icon-off-scale', size)
    assert.equal(rules(icon.replace('size={15}', size)), '', size)
  }
  for (const size of ['size={16}', 'size={20}', 'size={48}', 'size={px}', 'className="size-4"', 'className={own}']) assert.equal(rules(icon.replace('size={15}', size), 'src/a.tsx', { ds: true }), '', size)
})

// 2026-12-22(BL-844):選擇器選到 DS 畫的元素要寫理由;自己的元素、放進去的內容、只當條件的選擇器放行。
test('consumer styles stay free until they reach an element the DS drew', async () => {
  const { findLayerMotionIssues } = await import('../lint-ds-internal-imports.mjs')
  const { default: parser } = await import('typescript')
  const ts = () => parser
  const drawn = new Set(['role=columnheader', 'role=row', 'role=checkbox', 'data-row-index', 'data-col-menu', 'data-prefix-type', 'data-orientation', 'data-state', 'data-slot'])
  const owner = {
    drawn: h => drawn.has(h.name) || drawn.has(`${h.name}=${h.value}`),
    written: h => h.name === 'data-gpos' || h.name === 'data-prefix-type' || (h.name === 'role' && h.value === 'checkbox'),
    known: name => !name.startsWith('rf-'),
  }
  const t = (name, file, content, want) => assert.equal(findLayerMotionIssues(file, content, ts, { durations: [150], owner }).map(i => i.text).join(' | '), want, name)
  const css = (name, content, want) => t(name, 'a.css', content, want)
  const x = (name, body, want) => t(name, 'a.tsx', `import { Avatar, Button, DialogBody, DataTable, ScrollArea, TreeItem as Node } from '@qijenchen/design-system'\nexport function A(){ return (${body}) }`, want)

  css('表頭格', '.orders [role="columnheader"] { background: red }', '.orders [role="columnheader"]')
  css('沒引號、單引號、多空白', ".a [ role = 'row' ] { color: red } .a [role=row]:hover { color: red }", ".a [ role = 'row' ] | .a [role=row]:hover")
  css('沒有自己的 class、只圈範圍', "body:has([data-gpos]) [role='columnheader'] { color: red }", "body:has([data-gpos]) [role='columnheader']")
  css('一串選擇器裡有一個', '.a, .a [role="row"] { color: red }', '.a [role="row"]')
  css('巢狀寫法', '.orders { [role="columnheader"] { color: red } }', '.orders [role="columnheader"]')
  css(':is 裡面', '.a :is([role="row"], [role="columnheader"]) { color: red }', '.a :is([role="row"], [role="columnheader"])')
  css('條件疊在 DS 元素上', ':is(.a, .b) [role="row"]:is(:has([data-gpos="last"]), :has([data-gpos="solo"])) { color: red }', ':is(.a, .b) [role="row"]:is(:has([data-gpos="last"]), :has([data-gpos="solo"]))')
  css('@media 裡面', '@media (min-width: 640px) { .a [data-col-menu] { display: none } }', '.a [data-col-menu]')
  css('自己的外框', '.orders { border: 1px solid }', '')
  css('只當條件', '.orders:has([role="row"]) { color: red } [data-theme="dark"] .card { color: red } [role="row"] .mine { color: red } [data-state="open"] > .mine { color: red }', '')
  css('自己寫過的屬性', '.a [data-gpos="last"] { color: red } .a [role="checkbox"] { color: red }', '')
  css('自己的 class 加屬性', '.mine[data-state="open"] { color: red } .a .mine[role="row"] { color: red } .a :is(.mine, [role="row"]) { color: red }', '')
  css('到處都有的狀態屬性,分不出是誰的', '.panel [data-state="open"] { color: red }', '')
  css('標籤名分不出是誰的', '.card td { color: red } .card > * { margin: 0 }', '')
  css('別的套件的區塊', '.rf-pane [role="row"] { color: red }', '')
  css('沒有宣告只有巢狀', '.orders [role="row"] { .mine { color: red } }', '')
  css('理由', '/* @ds-inside-allow: 沒有表頭底色的參數 */\n.orders [role="columnheader"] { background: red }', '')
  css('空理由', '/* @ds-inside-allow: */\n.orders [role="columnheader"] { background: red }', '.orders [role="columnheader"]')

  x('頭像裡面', '<Avatar alt="a" className="[&>div]:!rounded-none" />', '[&>div]:!rounded-none')
  x('只放文字的按鈕', '<Button className="[&>span]:!px-0">{t("remove")} {n.length}</Button>', '[&>span]:!px-0')
  x('*: 與 **:', '<Avatar alt="a" className="*:border **:data-[slot=x]:flex" />', '*:border | **:data-[slot=x]:flex')
  x('疊了別的條件', '<Avatar alt="a" className="md:[&_div]:hover:flex" />', 'md:[&_div]:hover:flex')
  x('捲動區的軸', '<ScrollArea className="[&>[data-orientation=vertical]]:hidden">{rows}</ScrollArea>', '[&>[data-orientation=vertical]]:hidden')
  x('從外層選表格列', '<div className="[&_[data-row-index]]:cursor-pointer"><DataTable /></div>', '[&_[data-row-index]]:cursor-pointer')
  x('改了名的元件;沒放元素進去就一定是 DS 的', '<Node id="a" className="[&_[data-prefix-type=icon]]:text-fg-disabled" />', '[&_[data-prefix-type=icon]]:text-fg-disabled')
  t('同檔的常數', 'a.tsx', 'import { Avatar } from "@qijenchen/design-system"\nconst FRAME = "[&>div]:border"\nexport const A = () => <Avatar alt="a" className={FRAME} />', '[&>div]:border')
  t('放在 cn() 裡匯出', 'a.ts', 'export const row = cn("[&_[data-row-index]]:cursor-pointer")', '[&_[data-row-index]]:cursor-pointer')
  x('圖示是自己傳進去的', '<Button startIcon={I} className="[&_svg]:rotate-90">x</Button>', '')
  x('放進去的內容', '<DialogBody className="[&>p]:mt-2 *:mt-2"><p>x</p></DialogBody>', '')
  x('放進去什麼看不出來', '<div><DialogBody className="[&>p]:mt-2">{paragraphs}</DialogBody><Button {...rest} className="[&>span]:px-0">x</Button><Avatar alt="a" fallback={<div />} className="[&>div]:border" /></div>', '')
  x('元件自己與條件', '<Button className="w-full [&:has([data-state=open])]:flex [&[data-state=open]]:flex group-data-[state=open]:flex has-[[role=row]]:flex [.dark_&]:flex">x</Button>', '')
  x('自己的元素', '<div className="[&_a]:underline [&>span]:mt-1 [&+&]:border-t [&_[data-gpos]]:flex"><a href="/">x</a></div>', '')
  x('不是 DS 的元件', '<Two className="[&>span:last-child]:whitespace-normal" />', '')
  x('理由', '<Avatar alt="a" className="[&>div]:!rounded-none" /* @ds-inside-allow: 拼貼頭像要直角 */ />', '')
  css('理由寫成兩行,第二行沒打星號', '/* @ds-inside-allow: 要把表頭底色改成淺灰,\n   DS 沒有這個參數 */\n.orders [role="columnheader"] { background: red }', '')
  css('理由接到第二行才說完', '/* @ds-inside-allow: 表頭底色\n * 要改成淺灰 */\n.orders [role="columnheader"] { background: red }', '')
  css('兩行都是套話', '/* @ds-inside-allow: 暫時\n * 設計需要 */\n.orders [role="columnheader"] { background: red }', '.orders [role="columnheader"]')
  css('理由在別條規則上面不算', '/* @ds-inside-allow: 要把表頭底色改成淺灰 */\n.mine { color: red }\n.orders [role="columnheader"] { background: red }', '.orders [role="columnheader"]')
  x('程式註解的理由接到第二行', '\n// @ds-inside-allow: 拼貼頭像\n// 要改成直角\n<Avatar alt="a" className="[&>div]:!rounded-none" />', '')
  x('同一個元素上面才算;註解寫在字串裡不算', '<Avatar alt="/* @ds-inside-allow: 要把拼貼頭像改成直角 */" className="[&>div]:!rounded-none" />', '[&>div]:!rounded-none')
  // 敷衍的理由不算理由;說得出改什麼的短句算。指出的那一句要帶回訊息裡。
  const reason = (text, want) => {
    const [hit] = findLayerMotionIssues('a.css', `/* @ds-inside-allow: ${text} */\n.orders [role="columnheader"] { background: red }`, ts, { durations: [150], owner })
    assert.equal(hit?.weak, want ? undefined : text, text)
    assert.equal(Boolean(hit), !want, text)
  }
  for (const text of ['暫時', '先這樣,之後再改', '設計需要', '因為設計師要求這樣做', '客製化樣式', '畫面需要,必須覆寫', 'TODO', 'n/a', 'needed for the design', 'temporary style override', '。。。。。。。。', '改改改改改改改改', 'xxxxxxxxxxxx',
    'DS 沒有這個參數', 'DS 沒有對應的參數可以用', '要把<哪裡>改成<什麼>,DS 沒有這個參數', '<改什麼、DS 缺哪個參數>', '要把 改成 ,DS 沒有這個參數']) reason(text, false)
  for (const text of ['沒有表頭底色的參數', '拼貼頭像要直角', '要把 div 改成直角', '同上,滑過時再深一階', '要把表頭底色改成淺灰,DS 沒有這個參數', 'hide the checkbox', 'square corners for the stacked avatars', '照設計稿把捲軸藏起來,DS 沒有這個參數', 'ヘッダーの背景を薄い灰色にする', '표 머리글 배경을 연한 회색으로']) reason(text, true)
  x('querySelector 不是樣式', '<b onClick={() => document.querySelector("[data-row-index]")} />', '')
})

// 2026-12-22(BL-732):局部疊放與 DS 出貨的時長放行,只擋「自己排到整頁那一層」與「DS 沒有的時長」。每格 = 名稱、檔名、內容、應得的命中。
test('consumer layers and durations stay free until they compete with the whole page', async () => {
  const { findLayerMotionIssues, LOCAL_LAYER_MAX } = await import('../lint-ds-internal-imports.mjs')
  const { default: typescript } = await import('typescript')
  const ts = () => typescript
  const css = readFileSync('packages/design-system/src/tokens/motion/motion.css', 'utf8')
  const durations = [...css.matchAll(/^\s*--motion-duration-[\w-]+:\s*(\d+)ms/gm)].map(m => Number(m[1]))
  assert.deepEqual([...durations].sort(), [150, 200, 250], '規格情境表寫的三個時長要跟 motion.css 一樣')
  assert.match(readFileSync('packages/design-system/src/tokens/elevation/elevation.spec.md', 'utf8'), new RegExp(`局部列的\\*\\*數字\\*\\*值 ≤ ${LOCAL_LAYER_MAX}`))
  const x = body => `export function A(){ return (${body}) }`
  const t = (name, file, content, want) => assert.equal(findLayerMotionIssues(file, content, ts, { durations }).map(i => `${i.kind}:${i.text}`).join('|'), want, name)
  t('局部 z-10','a.tsx',x('<div className="relative"><span className="absolute z-10"/></div>'),'')
  t('z-20','a.tsx',x('<div className="absolute z-20"/>'),'')
  t('全頁 z-50','a.tsx',x('<div className="fixed inset-0 z-50"/>'),'layer:z-50')
  t('z-[999]','a.tsx',x('<div className="absolute z-[999]"/>'),'layer:z-[999]')
  t('isolate 裡 z-[999]','a.tsx',x('<div className="isolate"><div className="absolute z-[999]"/></div>'),'')
  t('自己 isolate 不算','a.tsx',x('<div className="isolate z-50"/>'),'layer:z-50')
  t('variant','a.tsx',x('<div className="absolute md:z-50"/>'),'layer:md:z-50')
  t('variant2','a.tsx',x('<div className="absolute group-hover/msg:!z-50 [&>*:hover]:z-[60]"/>'),'layer:group-hover/msg:!z-50|layer:[&>*:hover]:z-[60]')
  t('style','a.tsx',x('<div style={{ position: "absolute", zIndex: 100 }}/>'),'layer:zIndex: 100')
  t('style isolate','a.tsx',x('<div style={{ isolation: "isolate" }}><div style={{ zIndex: 100 }}/></div>'),'')
  t('cn 條件','a.tsx',x('<div className={cn("absolute", open && "z-50")}/>'),'layer:z-50')
  t('const','a.tsx','const L = "absolute z-50"\n'+x('<div className={L}/>'),'layer:z-50')
  t('const isolate','a.tsx','const L = "absolute z-50"\nconst B={ root: "isolate p-2" }\n'+x('<div className={B.root}><div className={L}/></div>'),'')
  t('portal 逃出 isolate','a.tsx',x('<div className="isolate">{createPortal(<div className="fixed z-50"/>, document.body)}</div>'),'layer:z-50')
  t('浮層內容','a.tsx',x('<Popover><PopoverContent><div className="absolute z-50"/></PopoverContent></Popover>'),'')
  t('浮層改自己','a.tsx',x('<PopoverContent className="z-[70]"/>'),'layer:z-[70]')
  t('理由同行','a.tsx',x('<div className="fixed z-50" /* @layer-allow: 全頁編輯器 */ />'),'')
  t('理由上行','a.tsx','export function A(){ return (\n // @layer-allow: 全頁編輯器\n <div\n className="fixed z-50"/>)}','')
  t('空理由','a.tsx','export function A(){ return (\n // @layer-allow:\n <div className="fixed z-50"/>)}','layer:z-50')
  t('空理由2','a.tsx',x('<div className="fixed z-50" /* @layer-allow: */ />'),'layer:z-50')
  t('理由寫在字串','a.tsx',x('<div title="@layer-allow: x" className="fixed z-50"/>'),'layer:z-50')
  t('拖影','a.tsx',x('<DragOverlay zIndex={999}/>'),''); t('拖影別的','a.tsx',x('<DragOverlay zIndex={1000}/>'),'layer:zIndex={1000}')
  t('同檔元件都在 isolate','a.tsx','function H(){ return <i className="absolute z-50"/> }\n'+x('<div className="isolate"><H/></div>'),'')
  t('同檔元件有一處沒有','a.tsx','function H(){ return <i className="absolute z-50"/> }\n'+x('<div><div className="isolate"><H/></div><H/></div>'),'layer:z-50')
  t('變數值','a.tsx',x('<div className="z-[var(--n)]" style={{zIndex: i}}/>'),'')
  t('.ts fixed','a.ts','export const L = "fixed inset-0 z-50"','layer:z-50'); t('.ts 局部','a.ts','export const L = "absolute z-50"','')
  t('duration-150','a.tsx',x('<div className="transition-colors duration-150"/>'),''); t('duration-700','a.tsx',x('<div className="transition-colors duration-700"/>'),'motion:duration-700')
  t('duration-[300ms]','a.tsx',x('<div className="duration-[300ms] duration-[.25s] duration-[var(--motion-duration-surface)]"/>'),'motion:duration-[300ms]')
  t('animate','a.tsx',x('<div className="motion-safe:animate-[pop_700ms_both] animate-[a_1s_infinite] animate-[b_150ms_300ms_ease-out]"/>'),'motion:motion-safe:animate-[pop_700ms_both]')
  t('style transition','a.tsx',x('<div style={{ transition: "opacity 300ms cubic-bezier(0,0,.2s,1) 100ms, width 150ms" }}/>'),'motion:transition: opacity 300ms cubic-bezier(0,0,.2s,1) 100ms, width 150ms')
  t('style var','a.tsx',x('<div style={{ transition: "opacity var(--motion-duration-overlay) var(--motion-easing-enter)" }}/>'),'')
  t('spin','a.tsx',x('<div className="animate-spin duration-1000 delay-300"/>'),''); t('duration-0','a.tsx',x('<div className="duration-0"/>'),'')
  t('動效理由','a.tsx',x('<div className="duration-700" /* @motion-allow: 底色提示要停得夠久 */ />'),'')
  t('字串說明','a.tsx',x('<p>duration-700 z-50</p>'),'')
  t('css','a.css','.a { position: fixed; z-index: 50; }\n.b { z-index: 10 }','layer:z-index: 50')
  t('css isolate','a.css','.b { isolation: isolate }\n.b .c { z-index: 90 }\n.b__d { z-index: 90 }\n.b{ &:hover { z-index: 90 } }\n.e .c{z-index:90}','layer:z-index: 90|layer:z-index: 90')
  t('css 路徑萬用字元後面','a.css','@source "../src/*.tsx";\n.a { position: fixed; z-index: 50; }\n/* 說明 */\n.b { transition: opacity 700ms; }','layer:z-index: 50|motion:transition: opacity 700ms')
  t('css 理由','a.css','.a {\n /* @layer-allow: 蓋住狀態列 */\n z-index: 50; }',''); t('css apply','a.css','.a { @apply fixed z-50 duration-300; }','layer:z-50|motion:duration-300')
  t('css 時長','a.css','.a { transition: opacity .15s, width .3s ease; animation: blink 1.06s steps(1) infinite; }\n@keyframes x { to { z-index: 99 } }\n.c{animation-duration: 1s}','motion:transition: opacity .15s, width .3s ease|motion:animation-duration: 1s')
  t('任意屬性','a.tsx',x('<div className="absolute [z-index:50] [transition:opacity_300ms]"/>'),'layer:[z-index:50]|motion:[transition:opacity_300ms]')
  t('條件裡的字不是 class','a.tsx',x('<div className={m === "fixed" ? "p-2" : "p-1"}><i className="absolute z-50"/></div>'),'layer:z-50')
  t('常數的理由寫在用的地方','a.tsx','const L = "duration-700"\n'+x('<div className={L} /* @motion-allow: 要看得清楚 */ />'),'')
  t('匯出常數','a.ts','export const L = "transition duration-700"','motion:duration-700')
  t('說明用的屬性','a.tsx',x('<Code code="duration-700"/>'),'')
  t('理由兩行','a.tsx','export function A(){ return (\n // @layer-allow: 全頁編輯器\n // 要蓋過側欄\n <div className="fixed z-50"/>)}','')
  t('理由在 JSX 子層','a.tsx',x('<section>\n{/* @layer-allow: 全頁編輯器 */}\n<div className="fixed z-50"/></section>'),'')
  t('網址裡的字不算理由','a.tsx',x('<div title="http://a @layer-allow: x" className="fixed z-50"/>'),'layer:z-50')
  // 規格核對找到的寫法(BL-732):規格說可以自由做的要放行,寫死的值不管怎麼寫都要判。
  const free = [
    ['浮層零件拆檔', 'a.tsx', x('<DialogBody><div className="relative"><i className="absolute z-50"/></div></DialogBody>')],
    ['SheetBody 與 PopoverBody', 'a.tsx', x('<><SheetBody><i className="z-30"/></SheetBody><PopoverBody><i className="z-50"/></PopoverBody></>')],
    ['Coachmark 的內容', 'a.tsx', x('<Coachmark open title="看板" description={<span className="relative block"><i className="absolute z-50"/></span>}><Button/></Coachmark>')],
    ['css 外層 sticky', 'a.css', '.bar { position: sticky; top: 0; }\n.bar .badge { z-index: 30; }'],
    ['css 外層合寫', 'a.css', '.card, .tile { isolation: isolate; }\n.card .x, .tile > .y { z-index: 40; }'],
    ['css 外層帶狀態', 'a.css', '.card { isolation: isolate; }\n.card.open .x { z-index: 40; }\n.card__badge { z-index: 40; }'],
    ['css 巢狀', 'a.css', '.card, .tile { isolation: isolate; & > .x { z-index: 40; } }'],
    ['style 一直重複', 'a.tsx', x('<i style={{ animationName: "blink", animationDuration: "1.2s", animationIterationCount: "infinite" }}/>')],
    ['class 一直重複', 'a.tsx', x('<i className="animate-[blink_1.2s_linear_infinite] duration-1000"/>')],
    ['JSDoc 理由', 'a.tsx', 'export const A = () => (\n  /** @layer-allow: 全頁白板要蓋過側欄 */\n  <div className="fixed z-[46]"/>\n)'],
    ['理由在註解第二行', 'a.tsx', 'export const A = () => (\n  /*\n   * @layer-allow: 全頁白板\n   * 要蓋過側欄\n   */\n  <div className="fixed z-[46]"/>\n)'],
    ['css 理由在註解第二行', 'a.css', '.a {\n  /*\n   * @layer-allow: 蓋住狀態列\n   */\n  z-index: 50; }'],
    ['css 理由在整條規則上面', 'a.css', '/* @motion-allow: 提示要看得清楚 */\n.a {\n  color: red;\n  transition: opacity 400ms;\n}'],
    ['render 函式畫在 isolate 裡', 'a.tsx', 'export function A({ rows }){ const badge = r => <b className="absolute z-[100]">{r.n}</b>\n return <div className="isolate">{rows.map(badge)}</div> }'],
    ['不是 class 的字串', 'a.ts', "export const PRESETS = [{ id: 'duration-30' }]; track('filter', 'duration-60')"],
    ['變數是時長、數字是延遲', 'a.css', '.a { transition: opacity var(--motion-duration-overlay) var(--motion-easing-enter) 400ms; }'],
    ['css 容器自己的偽元素', 'a.css', '.card { isolation: isolate; &::after { z-index: 40; } }\n.card::before, .card:hover:after { z-index: 30; }'],
    ['class 容器自己的偽元素與子元素', 'a.tsx', x('<div className="relative isolate after:absolute after:z-[99] [&>img]:z-50 *:z-30"/>')],
    ['同名常數各看各的', 'a.tsx', 'function P(){ const style = { zIndex: 9 }; return <i style={style}/> }\nfunction Q(){ const style = { zIndex: 50 }; return <div className="isolate"><i style={style}/></div> }'],
    ['css 零件自己的偽元素與零件裡面', 'a.css', '.card { isolation: isolate; }\n.card__badge::after { z-index: 40; }\n.card__body .badge { z-index: 40; }'],
    ['方括號裡還有方括號', 'a.tsx', x('<div className="isolate [&[data-open]>img]:z-50"/>')],
    ['變體的名稱不是 class', 'a.ts', "export const slot = cva('p-2', { variants: { slot: { 'duration-30': 'h-4' } }, defaultVariants: { slot: 'duration-30' } })"],
    ['參數跟外層常數同名', 'a.tsx', 'const style = { zIndex: 9999 }\nexport const Dot = ({ style }) => <i style={style}/>'],
    ['只匯出的單一 class', 'a.ts', "export const SLOW = 'duration-700'"],
    ['減少動態', 'a.css', '* { transition-duration: 1ms !important; animation-duration: 0.01ms !important; }'],
  ]
  for (const [name, file, content] of free) t(name, file, content, '')
  const written = [
    ['style 條件式', 'a.tsx', x('<div style={{ position: "fixed", zIndex: open ? 1000 : 1 }}/>'), 'layer:zIndex: 1000'],
    ['style 字串', 'a.tsx', x('<div style={{ zIndex: "1000" }}/>'), 'layer:zIndex: 1000'],
    ['style 常數', 'a.tsx', 'const S = { mask: { position: "fixed", zIndex: 9999 } } as const\n' + x('<div style={S.mask}/>'), 'layer:zIndex: 9999'],
    ['匯出的 style', 'a.ts', "export const mask = { position: 'fixed', inset: 0, zIndex: 9999 } as const", 'layer:zIndex: 9999'],
    ['匯出的局部 style', 'a.ts', "export const mark = { position: 'absolute', zIndex: 9999 }", ''],
    ['transition 條件式', 'a.tsx', x('<div style={{ transition: open ? "opacity 400ms" : "none" }}/>'), 'motion:transition: opacity 400ms'],
    ['transition 樣板', 'a.tsx', x('<div style={{ transition: `opacity 400ms ${ease}` }}/>'), 'motion:transition: opacity 400ms ?'],
    ['偽元素沒有容器', 'a.tsx', x('<div className="relative after:absolute after:z-[99]"/>'), 'layer:after:z-[99]'],
    ['css 偽元素沒有容器', 'a.css', '.card { position: relative; }\n.card::before { z-index: 30; }', 'layer:z-index: 30'],
    ['自己的狀態不是偽元素', 'a.tsx', x('<div className="isolate [&:hover]:z-50"/>'), 'layer:[&:hover]:z-50'],
    ['自己含有圖片的狀態', 'a.tsx', x('<div className="isolate [&:has(>img)]:z-50"/>'), 'layer:[&:has(>img)]:z-50'],
    ['cva 的變體', 'a.ts', "export const card = cva('transition-colors', { variants: { slow: { true: 'duration-700' } } })", 'motion:duration-700'],
    ['opacity-100 不成容器', 'a.tsx', x('<div className="relative opacity-100"><i className="absolute z-50"/></div>'), 'layer:z-50'],
    ['css 名字開頭相同', 'a.css', '.app { isolation: isolate; }\n.app-mask { position: fixed; z-index: 999; }', 'layer:z-index: 999'],
    ['css 同一個元素', 'a.css', '.card { isolation: isolate; }\n.card.open { z-index: 90; }', 'layer:z-index: 90'],
    ['css 旁邊的元素', 'a.css', '.card { isolation: isolate; }\n.card + .x { z-index: 90; }', 'layer:z-index: 90'],
    ['css 只有一半在容器裡', 'a.css', '.card { isolation: isolate; }\n.card .x, .other { z-index: 40; }', 'layer:z-index: 40'],
    ['Coachmark 指著的元素不算內容', 'a.tsx', x('<Coachmark open title="看板"><i className="absolute z-50"/></Coachmark>'), 'layer:z-50'],
    ['空的 JSDoc 理由', 'a.tsx', 'export const A = () => (\n  /** @layer-allow: */\n  <div className="fixed z-[46]"/>\n)', 'layer:z-[46]'],
  ]
  for (const [name, file, content, want] of written) t(name, file, content, want)
  // 浮層零件對公開出口:出口多一個零件,這裡就要說得出它在浮層裡面還是外面。
  const outside = /(?:Trigger|Anchor|Portal|Overlay|Provider|Surface|Labels|Props)$/
  const parts = [...new Set(readFileSync('packages/design-system/src/index.ts', 'utf8').match(/\b(?:Dialog|Sheet|Popover|HoverCard|DropdownMenu|ContextMenu|Tooltip)[A-Z]\w*/g))]
  for (const part of parts.filter(name => !outside.test(name) || name === 'DropdownMenuSubTrigger')) t(`浮層零件 ${part}`, 'a.tsx', x(`<${part}><i className="absolute z-50"/></${part}>`), '')
  assert.ok(parts.includes('DialogBody') && parts.includes('DropdownMenuItem'), '公開出口讀得到浮層零件')
  t('理由隔一行不算','a.tsx','export function A(){ return (<section>\n{/* @layer-allow: 全頁編輯器 */}\n<p/>\n<div className="fixed z-50"/></section>)}','layer:z-50')
})

// 2026-11-27(上游判定 B4):規範位置的建置輸出清單只住 scripts/lib/consumer-output-roots.mjs。
// lint-ds-internal-imports / consumer-source-harness import 它;governance-check.mjs(單一檔出貨)與 hook 端 _micro_geometry.sh
// 不能 import,寫成字面值 —— 這裡守兩處字面值與正本逐字相同(漂移就紅),並兩面驗 lint 只在規範位置略過。
test('consumer output roots: one canonical list, and lint skips build output only at canonical roots', async () => {
  const { CONSUMER_OUTPUT_DIRECTORY_NAMES } = await import('../lib/consumer-output-roots.mjs')
  const literal = (source, pattern, label) => {
    const match = source.match(pattern)
    assert.ok(match, `${label}: output-root list literal not found`)
    return [...match[1].matchAll(/'([^']+)'/g)].map((m) => m[1])
  }
  assert.deepEqual(literal(readFileSync('scripts/governance-check.mjs', 'utf8'), /const generatedOutputNames = \[([^\]]*)\]/, 'governance-check.mjs'), [...CONSUMER_OUTPUT_DIRECTORY_NAMES])
  assert.deepEqual(literal(readFileSync('packages/design-system/ds-canonical/hooks/lib/_micro_geometry.sh', 'utf8'), /output_names = \(([^)]*)\)/, '_micro_geometry.sh'), [...CONSUMER_OUTPUT_DIRECTORY_NAMES])
  for (const path of ['scripts/lint-ds-internal-imports.mjs', 'scripts/consumer-source-harness.mjs']) {
    assert.match(readFileSync(path, 'utf8'), /from '\.\/lib\/consumer-output-roots\.mjs'/, `${path} must import the canonical output-root list`)
  }
  const forkManifest = JSON.parse(readFileSync('packages/design-system/ds-canonical/fork/manifest.json', 'utf8'))
  assert.ok(forkManifest.consumer.managedFiles['scripts/lib/consumer-output-roots.mjs'], 'the shared list ships with the scripts that import it')

  const { findDsInternalImportViolations } = await import('../lint-ds-internal-imports.mjs')
  const repo = mkdtempSync(join(tmpdir(), 'output-roots-'))
  temporary.push(repo)
  const bad = "import x from '@qijenchen/design-system/src/components/Button/button'\n"
  mkdirSync(join(repo, 'apps/x/storybook-static'), { recursive: true })
  mkdirSync(join(repo, 'apps/x/dist'), { recursive: true })
  writeFileSync(join(repo, 'apps/x/storybook-static/built.js'), bad)
  writeFileSync(join(repo, 'apps/x/dist/built.js'), bad)
  assert.deepEqual(findDsInternalImportViolations(repo), [], 'apps/x/storybook-static and apps/x/dist are canonical build output: not reported')
  mkdirSync(join(repo, 'apps/x/src/dist'), { recursive: true })
  writeFileSync(join(repo, 'apps/x/src/dist/source.ts'), bad)
  assert.deepEqual(findDsInternalImportViolations(repo).map((v) => v.file), ['apps/x/src/dist/source.ts'], 'source under a dist-named folder outside the canonical root is still scanned')
})

test('consumer output roots (BL-138): nested project output is skipped only when git proves the whole folder untracked and ignored', async () => {
  const { UNTRACKED_IGNORED_GIT_ARGS, readUntrackedIgnoredOutputDirectories, untrackedIgnoredOutputDirectories } = await import('../lib/consumer-output-roots.mjs')
  // 三處跑同一組 git 參數(governance-check 單一檔出貨寫字面值、hook 端 python 寫字面值)
  const quoted = (source, pattern, label) => {
    const match = source.match(pattern)
    assert.ok(match, `${label}: untracked-ignored git argument literal not found`)
    return [...match[1].matchAll(/['"]([^'"]+)['"]/g)].map((m) => m[1])
  }
  assert.deepEqual(quoted(readFileSync('scripts/governance-check.mjs', 'utf8'), /const nestedOutputs = runClosedGit\(\[([^\]]*)\]/, 'governance-check.mjs'), [...UNTRACKED_IGNORED_GIT_ARGS])
  assert.deepEqual(quoted(readFileSync('packages/design-system/ds-canonical/hooks/lib/_micro_geometry.sh', 'utf8'), /untracked_ignored_git_args = \(([^)]*)\)/, '_micro_geometry.sh'), [...UNTRACKED_IGNORED_GIT_ARGS])

  // 純函式:只收「整個資料夾」(結尾 /)、名字在清單裡;單檔、別的名字、怪路徑都不收
  assert.deepEqual(
    [...untrackedIgnoredOutputDirectories('/r', 'apps/m/x/dist/\0apps/t/\0apps/y/dist/one.js\0apps/m/x/out/\0../dist/\0apps//dist/\0node_modules/\0')],
    ['/r/apps/m/x/dist', '/r/node_modules'],
  )

  const { findDsInternalImportViolations } = await import('../lint-ds-internal-imports.mjs')
  const repo = realpathSync(mkdtempSync(join(tmpdir(), 'output-roots-git-')))
  temporary.push(repo)
  const git = (...args) => {
    const run = spawnSync('git', ['-c', 'core.fsmonitor=false', ...args], { cwd: repo, encoding: 'utf8' })
    assert.equal(run.status, 0, `git ${args.join(' ')}: ${run.stderr}`)
  }
  const bad = "import x from '@qijenchen/design-system/src/components/Button/button'\n"
  const put = (path) => { mkdirSync(join(repo, dirname(path)), { recursive: true }); writeFileSync(join(repo, path), bad) }
  put('apps/mail/nested/dist/built.js')
  put('apps/mail/nested/build/built.js')
  put('apps/mail/src/dist/source.ts')
  put('apps/mail/nested/out/built.js')
  const files = () => findDsInternalImportViolations(repo).map((v) => v.file).sort()
  // 對照組 0:不是 git repo → 一個巢狀資料夾都不略過(照舊全掃)
  assert.deepEqual(files(), ['apps/mail/nested/build/built.js', 'apps/mail/nested/dist/built.js', 'apps/mail/nested/out/built.js', 'apps/mail/src/dist/source.ts'])
  git('init', '-q')
  writeFileSync(join(repo, '.gitignore'), 'dist/\nbuild/\n')
  git('add', '-f', 'apps/mail/src/dist/source.ts')
  // 綠:巢狀 dist / build 未追蹤且被忽略 → 不報;追蹤中的 src/dist 照報;未追蹤沒被忽略的 out/ 照報
  assert.deepEqual(files(), ['apps/mail/nested/out/built.js', 'apps/mail/src/dist/source.ts'])
  assert.deepEqual([...readUntrackedIgnoredOutputDirectories(repo)].sort(), [join(repo, 'apps/mail/nested/build'), join(repo, 'apps/mail/nested/dist')])
  // 紅:同一個巢狀 dist 改成追蹤中 → 照報
  git('add', '-f', 'apps/mail/nested/dist/built.js')
  assert.deepEqual(files(), ['apps/mail/nested/dist/built.js', 'apps/mail/nested/out/built.js', 'apps/mail/src/dist/source.ts'])
  // 紅:資料夾裡有一個追蹤中的檔 → git 不列整個資料夾,同資料夾未追蹤的檔也照報
  put('apps/mail/nested/dist/extra.js')
  assert.ok(files().includes('apps/mail/nested/dist/extra.js'), 'an untracked file beside a tracked one in dist/ is still scanned')
  // 對照組:外層 repo 的子資料夾不是 git 頂層 → 不略過
  const inner = join(repo, 'apps/mail')
  assert.deepEqual([...readUntrackedIgnoredOutputDirectories(inner)], [], 'a folder inside an outer repository is not that repository top level')
})

// 2026-12-06(BL-153):產品 repo 的 workspace 版圖與匯入邊界只住 scripts/lib/product-workspaces.mjs(checker 與 harness 都 import)。
// 兩面:登記過的共用層放行、沒登記 / 形狀錯照擋;跨 app 匯入與共用層匯入 app 會紅,app → 共用層、共用層 → 共用層不紅。
test('product workspaces (BL-153): registered shared layers, closed registry, and the cross-app import boundary', async () => {
  const {
    moduleSpecifiers, readSharedWorkspaceRegistry, scanWorkspaceBoundaries, sharedWorkspaceLayout, workspaceBoundaryViolations,
  } = await import('../lib/product-workspaces.mjs')
  const repo = mkdtempSync(join(tmpdir(), 'product-workspaces-'))
  temporary.push(repo)
  const write = (path, text) => { mkdirSync(dirname(join(repo, path)), { recursive: true }); writeFileSync(join(repo, path), text) }
  write('apps/billing/package.json', '{"name":"@product/billing","private":true}\n')
  write('apps/orders/package.json', '{"name":"@product/orders","private":true}\n')

  // 沒有登記檔 = 沒有共用層,workspaces 只能是 apps/*(與修前相同)
  assert.deepEqual(readSharedWorkspaceRegistry(repo), { present: false, registered: [], hosts: [], problems: [] })
  assert.deepEqual(sharedWorkspaceLayout(repo, ['apps/*']).problems, [])
  assert.equal(sharedWorkspaceLayout(repo, ['apps/*']).workspacesProblem, null)
  assert.match(sharedWorkspaceLayout(repo, ['apps/*', 'packages/*']).workspacesProblem, /register shared layers/)

  // 登記一個共用層 → workspaces 必須正好是 apps/* + packages/*,packages/ 底下每個資料夾都要登記
  write('governance/shared-workspaces.json', '{"schemaVersion":1,"sharedWorkspaces":["packages/ui"]}\n')
  write('packages/ui/package.json', '{"name":"@product/ui","private":true}\n')
  const layout = sharedWorkspaceLayout(repo, ['apps/*', 'packages/*'])
  assert.deepEqual(layout.problems, [])
  assert.equal(layout.workspacesProblem, null)
  assert.deepEqual(layout.shared, ['packages/ui'])
  assert.match(sharedWorkspaceLayout(repo, ['apps/*']).workspacesProblem, /must equal \["apps\/\*","packages\/\*"\]/)
  write('packages/stray/package.json', '{"name":"@product/stray","private":true}\n')
  assert.match(sharedWorkspaceLayout(repo, ['apps/*', 'packages/*']).problems.join('\n'), /packages\/stray is a workspace under packages\/\* but is not registered/)
  rmSync(join(repo, 'packages/stray'), { recursive: true })
  // 共用層與 app 同名 → 兩個 workspace 都叫 @product/<名稱>,擋
  write('apps/ui/package.json', '{"name":"@product/ui","private":true}\n')
  assert.match(sharedWorkspaceLayout(repo, ['apps/*', 'packages/*']).problems.join('\n'), /packages\/ui has the same name as apps\/ui/)
  rmSync(join(repo, 'apps/ui'), { recursive: true })
  for (const [text, needle] of [
    ['{"schemaVersion":1,"sharedWorkspaces":["packages/ui"],"extra":1}\n', /exactly schemaVersion and sharedWorkspaces/],
    ['{"schemaVersion":1,"sharedWorkspaces":["apps/ui"]}\n', /must look like packages\/<lowercase-name>/],
    ['{"schemaVersion":1,"sharedWorkspaces":["packages/ui","packages/ui"]}\n', /lists packages\/ui twice/],
    ['{"schemaVersion":1,"sharedWorkspaces":["packages/missing"]}\n', /packages\/missing is missing/],
  ]) {
    write('governance/shared-workspaces.json', text)
    assert.match(sharedWorkspaceLayout(repo, ['apps/*', 'packages/*']).problems.join('\n'), needle, text)
  }
  write('governance/shared-workspaces.json', '{"schemaVersion":1,"sharedWorkspaces":["packages/ui"]}\n')

  // 匯入抽取:註解、字串內容、樣板字串裡的字不算匯入;import / export from / import() / require() 都算
  assert.deepEqual(moduleSpecifiers([
    "import a from '../../orders/src/a'",
    "export { b } from '@product/orders'",
    "const c = await import('@product/ui')",
    "const d = require('./d')",
    "// import x from '../../orders/src/x'",
    "const s = \"import y from '../../orders/src/y'\"",
    'const t = `import z from "../../orders/src/z"`',
  ].join('\n')).map((entry) => entry.specifier), ['../../orders/src/a', '@product/orders', '@product/ui', './d'])

  // 邊界判定(純函式):app → 別的 app 紅、共用層 → app 紅;app → 共用層、app 內部、共用層 → 共用層不紅
  const workspaces = [
    { path: 'apps/billing', kind: 'app', packageName: '@product/billing' },
    { path: 'apps/orders', kind: 'app', packageName: '@product/orders' },
    { path: 'packages/ui', kind: 'shared', packageName: '@product/ui' },
    { path: 'packages/format', kind: 'shared', packageName: '@product/format' },
  ]
  const violations = (repositoryFile, source) => workspaceBoundaryViolations({ repositoryFile, source, workspaces }).map((entry) => `${entry.from}->${entry.to}`)
  assert.deepEqual(violations('apps/billing/src/Invoice.tsx', "import { OrderRow } from '../../orders/src/OrderRow'\n"), ['apps/billing->apps/orders'])
  assert.deepEqual(violations('apps/billing/src/Invoice.tsx', "import { OrderRow } from '@product/orders/src/OrderRow'\n"), ['apps/billing->apps/orders'])
  assert.deepEqual(violations('packages/ui/src/Badge.tsx', "import { total } from '../../../apps/billing/src/total'\n"), ['packages/ui->apps/billing'])
  assert.deepEqual(violations('apps/billing/src/Invoice.tsx', "import { Badge } from '@product/ui'\nimport { money } from '../../../packages/format/src/money'\nimport { Line } from './Line'\n"), [])
  assert.deepEqual(violations('packages/ui/src/Badge.tsx', "import { money } from '@product/format'\n"), [])
  // 豁免只認註解記號後面的 @workspace-boundary-allow: <理由>;字串裡提到標記名稱不算
  assert.deepEqual(violations('apps/billing/src/Invoice.tsx', "// @workspace-boundary-allow: migration copies one type until packages/types lands\nimport { OrderRow } from '../../orders/src/OrderRow'\n"), [])
  assert.deepEqual(violations('apps/billing/src/Invoice.tsx', "const hint = '@workspace-boundary-allow: x'\nimport { OrderRow } from '../../orders/src/OrderRow'\n"), ['apps/billing->apps/orders'])

  // 整個 repo 掃描:node_modules 與呼叫端排除的輸出不掃;太大的檔列進 unreadable(沒讀到 ≠ 沒越界)
  write('apps/billing/src/Invoice.tsx', "import { OrderRow } from '../../orders/src/OrderRow'\n")
  write('apps/billing/node_modules/x/index.js', "import a from '../../../orders/src/a'\n")
  write('apps/billing/dist/bundle.js', "import a from '../../orders/src/a'\n")
  write('packages/ui/src/huge.ts', `export const big = '${'x'.repeat(64)}'\n`)
  const scan = scanWorkspaceBoundaries(repo, [
    { path: 'apps/billing', kind: 'app' }, { path: 'apps/orders', kind: 'app' }, { path: 'packages/ui', kind: 'shared' },
  ], { isExcludedDirectory: (absolute) => absolute === join(realpathSync(repo), 'apps/billing/dist') || absolute === join(repo, 'apps/billing/dist'), maxFileBytes: 64 })
  assert.deepEqual(scan.violations.map((entry) => `${entry.file}:${entry.line}`), ['apps/billing/src/Invoice.tsx:1'])
  assert.deepEqual(scan.unreadable.map((entry) => entry.split(':')[0]), ['packages/ui/src/huge.ts'])
})

// 2026-12-11(BL-422):組合殼 = 登記檔可省略的 hosts 列的 apps/<名稱>(把各 app 組成一個平台的那個 app)。
// 判定表 = 匯入端 × 目標角色全九格(workspaceImportBlocked)+ 實際 import 字串的格(相對路徑與 @product/<名稱>);
// 對照組 = 同一批殼的匯入,登記檔拿掉 hosts 就轉紅(綠燈來自登記,不是判定放水);
// 突變 = 本檔對 lib 原始碼做兩個單一改壞版(殼的例外套到所有匯入端 / 殼當目標時放行),各自必須讓指定的格紅。
test('product workspaces (BL-422): host apps may import apps and shared layers; nothing imports a host', async () => {
  const { fileURLToPath } = await import('node:url')
  const libraryPath = fileURLToPath(new URL('../lib/product-workspaces.mjs', import.meta.url))
  const lib = await import('../lib/product-workspaces.mjs')
  const { boundaryWorkspaceRoles, readSharedWorkspaceRegistry, scanWorkspaceBoundaries, sharedWorkspaceLayout, workspaceImportBlocked } = lib
  const repo = mkdtempSync(join(tmpdir(), 'product-workspaces-hosts-'))
  temporary.push(repo)
  const write = (path, text) => { mkdirSync(dirname(join(repo, path)), { recursive: true }); writeFileSync(join(repo, path), text) }
  for (const name of ['platform', 'admin', 'billing', 'orders']) write(`apps/${name}/package.json`, `{"name":"@product/${name}","private":true}\n`)
  write('packages/ui/package.json', '{"name":"@product/ui","private":true}\n')

  // ── 登記檔形狀:hosts 可省略;有就要是存在的 apps/<小寫名>、有 package.json、不重複 ──
  write('governance/shared-workspaces.json', '{"schemaVersion":1,"sharedWorkspaces":["packages/ui"],"hosts":["apps/platform","apps/admin"]}\n')
  const layout = sharedWorkspaceLayout(repo, ['apps/*', 'packages/*'])
  assert.deepEqual(layout.problems, [])
  assert.deepEqual(layout.hosts, ['apps/platform', 'apps/admin'])
  assert.deepEqual(layout.expectedWorkspaces, ['apps/*', 'packages/*'], 'hosts do not change the workspaces patterns')
  // 只有殼、沒有共用層:workspaces 照舊只能是 apps/*
  write('governance/shared-workspaces.json', '{"schemaVersion":1,"sharedWorkspaces":[],"hosts":["apps/platform"]}\n')
  assert.equal(sharedWorkspaceLayout(repo, ['apps/*']).workspacesProblem, null)
  assert.deepEqual(sharedWorkspaceLayout(repo, ['apps/*']).hosts, ['apps/platform'])
  // 沒寫 hosts = 沒有殼(與修前同一個形狀照樣合法)
  write('governance/shared-workspaces.json', '{"schemaVersion":1,"sharedWorkspaces":["packages/ui"]}\n')
  assert.deepEqual(readSharedWorkspaceRegistry(repo), { present: true, registered: ['packages/ui'], hosts: [], problems: [] })
  mkdirSync(join(repo, 'apps/nopkg'), { recursive: true })
  for (const [text, needle] of [
    ['{"schemaVersion":1,"sharedWorkspaces":[],"hosts":["packages/ui"]}\n', /hosts\[0\] must look like apps\/<lowercase-name>/],
    ['{"schemaVersion":1,"sharedWorkspaces":[],"hosts":["apps/Platform"]}\n', /hosts\[0\] must look like apps\/<lowercase-name>/],
    ['{"schemaVersion":1,"sharedWorkspaces":[],"hosts":["apps/platform","apps/platform"]}\n', /lists apps\/platform twice/],
    ['{"schemaVersion":1,"sharedWorkspaces":[],"hosts":"apps/platform"}\n', /hosts must be an array/],
    ['{"schemaVersion":1,"sharedWorkspaces":[],"hosts":["apps/missing"]}\n', /host app apps\/missing is missing/],
    ['{"schemaVersion":1,"sharedWorkspaces":[],"hosts":["apps/nopkg"]}\n', /host app apps\/nopkg has no regular package\.json/],
    ['{"schemaVersion":1,"sharedWorkspaces":[],"hosts":[],"extra":1}\n', /exactly schemaVersion and sharedWorkspaces, plus optional hosts/],
  ]) {
    write('governance/shared-workspaces.json', text)
    const broken = sharedWorkspaceLayout(repo, ['apps/*'])
    assert.match(broken.problems.join('\n'), needle, text)
    assert.deepEqual(broken.hosts, [], `a broken registry never marks a host: ${text}`)
  }
  rmSync(join(repo, 'apps/nopkg'), { recursive: true })
  // 登記檔半壞(共用層那半錯)→ hosts 一起不算:不拿半壞的登記判邊界
  write('governance/shared-workspaces.json', '{"schemaVersion":1,"sharedWorkspaces":["apps/ui"],"hosts":["apps/platform"]}\n')
  assert.deepEqual(readSharedWorkspaceRegistry(repo).hosts, [])

  // ── 判定表:匯入端 × 目標角色(兩個不同的 workspace)──
  const ROLE_TABLE = [
    ['host', 'app', false], ['host', 'shared', false], ['host', 'host', true],
    ['app', 'app', true], ['app', 'shared', false], ['app', 'host', true],
    ['shared', 'app', true], ['shared', 'shared', false], ['shared', 'host', true],
  ]
  for (const [importer, target, blocked] of ROLE_TABLE) assert.equal(workspaceImportBlocked(importer, target), blocked, `${importer} -> ${target}`)
  assert.throws(() => workspaceImportBlocked('app', 'shell'), /unknown workspace kind "shell"/)

  // ── 實際 import 字串的格:角色由 boundaryWorkspaceRoles 從版圖算(governance-check 用同一支)──
  // 每格 = [名稱, 匯入端檔, 原始碼, 期望的 from->to(空 = 綠), 訊息要含的字]
  const CELLS = [
    ['G1 host -> app (relative path)', 'apps/platform/src/apps.ts', "import { BillingApp } from '../../billing/src/BillingApp'\n", [], null],
    ['G2 host -> app (@product/<name>)', 'apps/platform/src/Workspace.tsx', "import { OrdersApp } from '@product/orders'\n", [], null],
    ['G3 host -> shared layer', 'apps/platform/src/Frame.tsx', "import { Badge } from '@product/ui'\n", [], null],
    ['R1 app -> host', 'apps/billing/src/Back.tsx', "import { PlatformNav } from '@product/platform'\n", ['apps/billing->apps/platform'], 'imports the host app apps/platform'],
    ['R2 shared layer -> host', 'packages/ui/src/Chrome.tsx', "import { PlatformNav } from '../../../apps/platform/src/PlatformNav'\n", ['packages/ui->apps/platform'], 'shared layer packages/ui imports the host app apps/platform'],
    ['R3 host -> another host', 'apps/platform/src/Admin.tsx', "import { AdminApp } from '@product/admin'\n", ['apps/platform->apps/admin'], 'imports another host app apps/admin'],
    ['R4 app -> app', 'apps/billing/src/Invoice.tsx', "import { OrderRow } from '@product/orders'\n", ['apps/billing->apps/orders'], 'imports another app apps/orders'],
    ['R5 shared layer -> app', 'packages/ui/src/Total.tsx', "import { total } from '@product/billing'\n", ['packages/ui->apps/billing'], 'shared layer packages/ui imports app apps/billing'],
  ]
  for (const [, file, source] of CELLS) write(file, source)
  write('governance/shared-workspaces.json', '{"schemaVersion":1,"sharedWorkspaces":["packages/ui"],"hosts":["apps/platform","apps/admin"]}\n')
  const appPaths = ['apps/admin', 'apps/billing', 'apps/orders', 'apps/platform']
  const scanWith = (library, hostsLayout) => library.scanWorkspaceBoundaries(repo, library.boundaryWorkspaceRoles(appPaths, hostsLayout)).violations
  const cellResults = (violations) => CELLS.map(([name, file, , expected, needle]) => {
    const found = violations.filter((entry) => entry.file === file)
    const ok = JSON.stringify(found.map((entry) => `${entry.from}->${entry.to}`)) === JSON.stringify(expected)
      && (!needle || found.every((entry) => entry.reason.includes(needle)))
    return { name, ok, found: found.map((entry) => `${entry.from}->${entry.to}: ${entry.reason}`) }
  })
  const registered = sharedWorkspaceLayout(repo, ['apps/*', 'packages/*'])
  assert.deepEqual(registered.problems, [])
  assert.deepEqual(boundaryWorkspaceRoles(appPaths, registered).map((entry) => `${entry.path}:${entry.kind}`),
    ['apps/admin:host', 'apps/billing:app', 'apps/orders:app', 'apps/platform:host', 'packages/ui:shared'])
  const current = cellResults(scanWith(lib, registered))
  assert.deepEqual(current.filter((cell) => !cell.ok), [], 'every cell holds with hosts registered')
  // 訊息白話、指名兩端;豁免標記照舊只管那一行
  const scanned = scanWorkspaceBoundaries(repo, boundaryWorkspaceRoles(appPaths, registered)).violations
  assert.ok(scanned.every((entry) => !/BL-\d/.test(entry.reason)), 'consumer-facing reasons carry no internal backlog ids')

  // 對照組:同一批檔,登記檔拿掉 hosts → 殼的 G1 / G2 轉紅(殼回到一般 app),R1 / R3 照紅
  write('governance/shared-workspaces.json', '{"schemaVersion":1,"sharedWorkspaces":["packages/ui"]}\n')
  const unregistered = sharedWorkspaceLayout(repo, ['apps/*', 'packages/*'])
  assert.deepEqual(unregistered.hosts, [])
  const control = cellResults(scanWith(lib, unregistered))
  assert.deepEqual(control.filter((cell) => !cell.ok).map((cell) => cell.name).filter((name) => name.startsWith('G')),
    ['G1 host -> app (relative path)', 'G2 host -> app (@product/<name>)'], 'without hosts the host imports of apps turn red')
  // 訊息指出正解:殼就登記進 hosts(不是逐行豁免)
  assert.ok(control.find((cell) => cell.name.startsWith('G1')).found.some((line) => line.startsWith('apps/platform->apps/billing: app apps/platform imports another app apps/billing')
    && line.includes('if apps/platform is the host app that puts the other apps together, list it under hosts in governance/shared-workspaces.json')))
  write('governance/shared-workspaces.json', '{"schemaVersion":1,"sharedWorkspaces":["packages/ui"],"hosts":["apps/platform","apps/admin"]}\n')

  // 突變:對 lib 原始碼做單一改壞,錨點必須正好出現一次(沒套到 = 儀器失效,不是通過)。
  // 改壞版寫到 scripts/.gate-bundles/ 的固定檔名、以字面字串 import —— 治理 harness 只允許字面字串的 import()
  // (infra/governance/lib/harness-source-inventory.mjs「forbidden dynamic module loading」;做法同 scripts/.gate-bundles/README.md)。
  // 每個改壞版一個檔名,不會吃到模組快取;每次執行先覆寫,不會測到舊的。
  const original = readFileSync(libraryPath, 'utf8')
  const MUTANTS = [
    ['M1 殼的例外套到所有匯入端', "if (importerKind === 'host' && targetKind === 'app') return false", "if (targetKind === 'app') return false", 'R4 app -> app', 'product-workspaces-mutant-1.mjs'],
    ['M2 殼當目標時放行', "if (targetKind !== 'app' && targetKind !== 'host') return false", "if (targetKind !== 'app') return false", 'R1 app -> host', 'product-workspaces-mutant-2.mjs'],
  ]
  const bundles = fileURLToPath(new URL('../.gate-bundles/', import.meta.url))
  mkdirSync(bundles, { recursive: true })
  for (const [label, anchor, replacement, , file] of MUTANTS) {
    assert.equal(original.split(anchor).length - 1, 1, `${label}: anchor must occur exactly once in scripts/lib/product-workspaces.mjs`)
    writeFileSync(join(bundles, file), original.replace(anchor, replacement))
  }
  const mutants = [
    await import('../.gate-bundles/product-workspaces-mutant-1.mjs'),
    await import('../.gate-bundles/product-workspaces-mutant-2.mjs'),
  ]
  for (const [index, [label, , , mustFail]] of MUTANTS.entries()) {
    const mutant = mutants[index]
    const failing = cellResults(scanWith(mutant, mutant.sharedWorkspaceLayout(repo, ['apps/*', 'packages/*']))).filter((cell) => !cell.ok).map((cell) => cell.name)
    assert.ok(failing.includes(mustFail), `${label} must turn ${mustFail} red; red cells: ${JSON.stringify(failing)}`)
  }
})


// ─────────────────────────────────────────────────────────────────────────────
// BL-576 第 2、4 點:沒有 GitHub 時的推送前關卡(setup:all 寫 pre-push 跑 npm run verify:consumer;--no-verify 由 governance:check 列出)
// ─────────────────────────────────────────────────────────────────────────────

test('BL-576 pre-push gate: setup writes it once, keeps a foreign hook, follows core.hooksPath; a failing verify:consumer blocks the push, a passing one records the commit', () => {
  const base = realpathSync(mkdtempSync(join(tmpdir(), 'verify-consumer-pre-push-')))
  const env = { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1', GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@example.invalid', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@example.invalid' }
  const git = (cwd, ...args) => spawnSync('git', args, { cwd, env, encoding: 'utf8' })
  const ok = (result, label) => { assert.equal(result.status, 0, `${label}: ${result.stderr}`); return result.stdout.trim() }
  const runGit = (args, options) => spawnSync('git', args, { cwd: options.cwd, env, encoding: 'utf8' })
  try {
    const remote = join(base, 'remote.git')
    const repo = join(base, 'product')
    ok(git(base, 'init', '-q', '--bare', remote), 'bare remote')
    mkdirSync(repo)
    ok(git(repo, 'init', '-q', '-b', 'main'), 'init')
    // verify:consumer 的替身:結束碼由環境變數決定(真的 5 項由 CI 的全新消費端格實跑,registry-install-runner.mjs 違規對照組)
    writeFileSync(join(repo, 'package.json'), JSON.stringify({ name: 'p', private: true, scripts: { 'verify:consumer': 'node -e "process.exit(Number(process.env.VERIFY_EXIT))"' } }, null, 2) + '\n')
    ok(git(repo, 'add', '-A'), 'add')
    ok(git(repo, 'commit', '-q', '-m', 'c1'), 'commit')
    ok(git(repo, 'remote', 'add', 'origin', remote), 'remote')

    // 寫入:第一次寫、第二次不變(同一份),0755,第二行是標記
    assert.equal(installVerifyConsumerPrePush({ root: repo, git: runGit, report: () => {} }), 'verify-consumer-pre-push')
    const hookPath = join(repo, '.git/hooks/pre-push')
    assert.equal(readFileSync(hookPath, 'utf8'), PRE_PUSH_HOOK_TEXT)
    assert.ok(isOwnPrePushHook(readFileSync(hookPath, 'utf8')))
    assert.equal(installVerifyConsumerPrePush({ root: repo, git: runGit, report: () => {} }), 'verify-consumer-pre-push')

    // 兩面 ①:verify:consumer 沒過 → 推送被擋、遠端沒有這個 commit、沒有通過紀錄
    const head = ok(git(repo, 'rev-parse', 'HEAD'), 'head')
    const blocked = spawnSync('git', ['push', '-q', 'origin', 'main'], { cwd: repo, env: { ...env, VERIFY_EXIT: '1' }, encoding: 'utf8' })
    assert.notEqual(blocked.status, 0, 'failing verify:consumer must block the push')
    assert.match(blocked.stderr, /npm run verify:consumer failed, push blocked/)
    assert.notEqual(git(remote, 'rev-parse', '-q', '--verify', 'refs/heads/main').status, 0, 'the remote did not receive the commit')
    const receipt = join(repo, '.git', PRE_PUSH_RECEIPT_GIT_PATH)
    assert.equal(existsSync(receipt), false)

    // 工作樹有改動 → 擋(量到的不會是要推的 commit),連 verify:consumer 都不跑
    writeFileSync(join(repo, 'scratch.txt'), 'x\n')
    const dirty = spawnSync('git', ['push', '-q', 'origin', 'main'], { cwd: repo, env: { ...env, VERIFY_EXIT: '0' }, encoding: 'utf8' })
    assert.notEqual(dirty.status, 0)
    assert.match(dirty.stderr, /working tree has uncommitted or untracked changes/)
    rmSync(join(repo, 'scratch.txt'))

    // 兩面 ②:verify:consumer 通過 → 推送成功、通過紀錄記下這個 commit
    const pushed = spawnSync('git', ['push', '-q', '-u', 'origin', 'main'], { cwd: repo, env: { ...env, VERIFY_EXIT: '0' }, encoding: 'utf8' })
    assert.equal(pushed.status, 0, pushed.stderr)
    assert.equal(ok(git(remote, 'rev-parse', 'refs/heads/main'), 'remote head'), head)
    assert.equal(readFileSync(receipt, 'utf8').trim(), head)

    // governance:check 的判定(GOV-PRE-PUSH-001,WARNING):有紀錄 → 不列;--no-verify(沒紀錄)→ 列;GitHub → 不列;關卡沒裝 → 列
    const hookText = readFileSync(hookPath, 'utf8')
    const passedText = readFileSync(receipt, 'utf8')
    assert.equal(unverifiedPushNotice({ hookText, upstreamSha: head, upstreamUrl: remote, passedText }), null)
    assert.match(unverifiedPushNotice({ hookText, upstreamSha: head, upstreamUrl: remote, passedText: null }), /沒有 npm run verify:consumer 通過紀錄/)
    assert.equal(unverifiedPushNotice({ hookText, upstreamSha: head, upstreamUrl: 'https://github.com/acme/product.git', passedText: null }), null)
    assert.match(unverifiedPushNotice({ hookText: null, upstreamSha: head, upstreamUrl: remote }), /推送前的關卡沒裝/)
    assert.equal(unverifiedPushNotice({ hookText, upstreamSha: null, upstreamUrl: remote }), null, '還沒推過:沒有東西可列')
    // 同一批網址直接餵給 hook 與治理判定，無需連上這些主機。內網鏡像路徑也可能含 github.com。
    for (const [url, github] of [
      ['git@github.com:acme/product.git', true],
      ['https://build@GitHub.com/acme/product.git', true],
      ['ssh://git@github.com:22/acme/product.git', true],
      ['https://gitlab.corp.example/github.com/acme/product.git', false],
      ['git@mirror-github.com:acme/product.git', false],
      ['https://github.com:443@internal.example/acme/product.git', false],
      ['/srv/github.com/acme/product.git', false],
    ]) {
      const result = spawnSync('sh', ['--', '.git/hooks/pre-push', 'origin', url], { cwd: repo, env: { ...env, VERIFY_EXIT: '1' }, input: `refs/heads/main ${head} refs/heads/main ${'0'.repeat(40)}\n`, encoding: 'utf8' })
      assert.equal(result.status, github ? 0 : 1, url)
      if (!github) assert.match(result.stderr, /verify:consumer failed, push blocked/)
      assert.equal(isGitHubRemoteUrl(url), github, url)
      assert.equal(unverifiedPushNotice({ hookText, upstreamSha: head, upstreamUrl: url }) === null, github, url)
    }
    const missing = unverifiedPushNotice({ upstreamSha: head, upstreamUrl: 'https://build:example-value@internal.example/acme/product.git' })
    assert.match(missing, /關卡沒裝/)
    assert.doesNotMatch(missing, /example-value/)
    // 已安裝的 checker 真的呼叫這支判定、以 WARNING 列(M37:純函式要有人消費)
    const checker = readFileSync('scripts/governance-check.mjs', 'utf8')
    assert.match(checker, /const prePushNotice = unverifiedPushNotice\(/)
    assert.match(checker, /if \(prePushNotice\) add\(PRE_PUSH_RULE, 'WARNING', prePushNotice\)/)

    // 已有別人的 pre-push → 不覆寫;repo 自己設 core.hooksPath → 寫到那個資料夾
    writeFileSync(hookPath, '#!/bin/sh\nexit 0\n')
    const notes = []
    assert.equal(installVerifyConsumerPrePush({ root: repo, git: runGit, report: (line) => notes.push(line) }), 'pre-push-existing-hook-kept')
    assert.equal(readFileSync(hookPath, 'utf8'), '#!/bin/sh\nexit 0\n')
    assert.match(notes.join('\n'), /GOV-PRE-PUSH-001/)
    ok(git(repo, 'config', 'core.hooksPath', '.husky'), 'hooksPath')
    assert.equal(installVerifyConsumerPrePush({ root: repo, git: runGit, report: () => {} }), 'verify-consumer-pre-push')
    assert.equal(readFileSync(join(repo, '.husky/pre-push'), 'utf8'), PRE_PUSH_HOOK_TEXT)

    // 不在 git 工作樹 → 不寫
    const plain = join(base, 'plain')
    mkdirSync(plain)
    assert.equal(installVerifyConsumerPrePush({ root: plain, git: (args, options) => spawnSync('git', args, { cwd: options.cwd, env: { ...env, GIT_CEILING_DIRECTORIES: base }, encoding: 'utf8' }), report: () => {} }), 'pre-push-not-a-git-checkout')
  } finally {
    rmSync(base, { recursive: true, force: true })
  }
})
