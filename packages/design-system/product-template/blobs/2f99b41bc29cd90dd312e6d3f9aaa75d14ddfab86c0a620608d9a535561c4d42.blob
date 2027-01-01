#!/usr/bin/env node
// @implements packages/design-system/ds-canonical/references/scenario-definition.md#Scenario B 「依 lock 安裝、驗簽、執行 hooks-off check」
// Fresh consumer bootstrap shared by local shells and hosted setup-script environments.
// It installs only the committed lock, authenticates registry signatures, then executes the
// exact installed provider-neutral checker with native hooks disabled. SessionStart never calls it.
// Full setup then provisions the lock-pinned Playwright Chromium (BL-021) through the same
// provisioner the DS side uses (scripts/lib/playwright-runtime.mjs; DS entry:
// scripts/gates/static/ensure-playwright-browsers.mjs) — the closed-network tradeoff lives in that lib's header.

import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import {
  chmodSync,
  closeSync,
  constants as fsConstants,
  existsSync,
  fstatSync,
  fsyncSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readFileSync,
  readdirSync,
  realpathSync,
  renameSync,
  rmSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  CONSUMER_RELEASE_VULNERABILITY_POLICY,
  GOVERNANCE_CLOSED_PROJECT_NPM_CONFIG_LINES,
  GOVERNANCE_DEPENDENCY_CERTIFIED_NPM_VERSIONS,
  GOVERNANCE_DEPENDENCY_EXACT_NPM_VERSION,
  GOVERNANCE_DEPENDENCY_MINIMUM_NODE_VERSION,
  GOVERNANCE_DEPENDENCY_NPM_STEPS,
  GOVERNANCE_DEPENDENCY_REQUIRED_EXECUTABLES,
  assertClosedProjectNpmConfig as assertClosedProjectNpmConfigShared,
  assertNoRootNpmShrinkwrap,
  assertGovernanceBootstrapRuntime,
  runClosedBootstrapStep,
  runVerifiedGovernanceDependencyBootstrap,
  sanitizeGovernanceBootstrapEnvironment,
} from './lib/governance-dependency-bootstrap.mjs'
import { readNpmRegistryPolicy } from './lib/npm-registry-mirror.mjs'
import { provisionPlaywrightBrowsers } from './lib/playwright-runtime.mjs'
import {
  resolveExactNpmArtifact,
  verifiedNodeTrustArgs,
} from './lib/verified-exact-npm-runtime.mjs'
import {
  assertGitVisibleWorktreeUnchanged,
  captureGitVisibleWorktree,
} from './lib/worktree-fingerprint.mjs'
import {
  resolveClosedPrivateRuntimeBase,
  runClosedGit,
} from './lib/closed-tool-execution.mjs'
import { refreshSkillPointers } from './lib/package-skills.mjs'
import { PRE_PUSH_HOOK_TEXT, isOwnPrePushHook, prePushHookPath } from './lib/verify-consumer-gate.mjs'

export const SETUP_GOVERNANCE_SCRIPT = 'node scripts/setup-governance.mjs'
export const SETUP_GOVERNANCE_MINIMUM_NODE_VERSION = GOVERNANCE_DEPENDENCY_MINIMUM_NODE_VERSION
export const SETUP_GOVERNANCE_EXACT_NPM_VERSION = GOVERNANCE_DEPENDENCY_EXACT_NPM_VERSION
// 產品 repo 鎖哪一版 npm 由已安裝 DS 的消費端契約(executionRuntime.exactNpmVersion,governance-check GOV-RUNTIME-001 逐字比)定;
// 這裡只擋「不是認證過的 exact npm」(BL-582:0.1.0-beta.168 起 DS 與消費端契約都是 11.21.3;歷史認證版 11.19.0 已由 BL-591 移除)。
export const SETUP_GOVERNANCE_CERTIFIED_NPM_VERSIONS = GOVERNANCE_DEPENDENCY_CERTIFIED_NPM_VERSIONS
export const SETUP_GOVERNANCE_REQUIRED_EXECUTABLES = GOVERNANCE_DEPENDENCY_REQUIRED_EXECUTABLES
export const SETUP_GOVERNANCE_NPM_STEPS = GOVERNANCE_DEPENDENCY_NPM_STEPS

const EXACT_VERSION = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z][0-9A-Za-z.-]*)?(?:\+[0-9A-Za-z][0-9A-Za-z.-]*)?$/
const INTERNAL_PACKAGES = Object.freeze([
  '@qijenchen/design-system',
  '@qijenchen/storybook-config',
])
const SETUP_AUTHORITY_PATHS = Object.freeze([
  'package.json',
  'package-lock.json',
  '.npmrc',
  'scripts/lib/governance-dependency-bootstrap.mjs',
  'scripts/lib/closed-tool-execution.mjs',
  'scripts/lib/npm-registry-mirror.mjs',
  'scripts/lib/playwright-runtime.mjs',
  'scripts/lib/verified-exact-npm-runtime.mjs',
  'scripts/lib/worktree-fingerprint.mjs',
  'scripts/setup-governance.mjs',
])
const SHA256 = /^[a-f0-9]{64}$/
const MAX_SETUP_AUTHORITY_FILE_BYTES = 32 * 1024 * 1024
const MAX_SETUP_AUTHORITY_TOTAL_BYTES = 256 * 1024 * 1024

function invariant(condition, message) {
  if (!condition) throw new Error(`GOV-SETUP-001:${message}`)
}

function pathExists(path) {
  try {
    lstatSync(path)
    return true
  } catch (error) {
    if (error?.code === 'ENOENT') return false
    throw error
  }
}

function sha256(bytes) {
  return createHash('sha256').update(bytes).digest('hex')
}

function sameFileIdentity(left, right) {
  return left.dev === right.dev
    && left.ino === right.ino
    && left.mode === right.mode
    && left.nlink === right.nlink
    && left.size === right.size
    && left.mtimeNs === right.mtimeNs
    && left.ctimeNs === right.ctimeNs
}

function stableRegularFile(path, label, maxBytes = MAX_SETUP_AUTHORITY_FILE_BYTES) {
  let descriptor
  try {
    const beforePath = lstatSync(path, { bigint: true })
    invariant(
      beforePath.isFile()
        && !beforePath.isSymbolicLink()
        && beforePath.nlink === 1n
        && beforePath.size <= BigInt(maxBytes)
        && realpathSync(path) === resolve(path),
      `${label} must be one bounded single-link regular file with no symlink ancestry`,
    )
    descriptor = openSync(
      path,
      fsConstants.O_RDONLY
        | (fsConstants.O_CLOEXEC ?? 0)
        | (fsConstants.O_NOFOLLOW ?? 0),
    )
    const before = fstatSync(descriptor, { bigint: true })
    invariant(sameFileIdentity(beforePath, before), `${label} changed before it was opened`)
    const bytes = readFileSync(descriptor)
    const after = fstatSync(descriptor, { bigint: true })
    const afterPath = lstatSync(path, { bigint: true })
    invariant(
      sameFileIdentity(before, after)
        && sameFileIdentity(after, afterPath)
        && BigInt(bytes.length) === before.size,
      `${label} changed while it was captured`,
    )
    return {
      bytes,
      mode: Number(before.mode & 0o777n),
    }
  } finally {
    if (descriptor !== undefined) closeSync(descriptor)
  }
}

function stableRegularBytes(path, label, maxBytes = MAX_SETUP_AUTHORITY_FILE_BYTES) {
  return stableRegularFile(path, label, maxBytes).bytes
}

function canonicalForkPath(value) {
  return typeof value === 'string'
    && value.length > 0
    && value === value.normalize('NFC')
    && !value.includes('\\')
    && !value.includes('\0')
    && !isAbsolute(value)
    && value.split('/').every(part => part && part !== '.' && part !== '..')
}

function regularForkInventory(root) {
  const rows = []
  const visit = (directory, prefix = '') => {
    const directoryInfo = lstatSync(directory)
    invariant(
      directoryInfo.isDirectory()
        && !directoryInfo.isSymbolicLink()
        && (directoryInfo.mode & 0o777) === 0o755
        && realpathSync(directory) === directory,
      `installed governance corpus directory is unsafe or has a non-canonical mode:${prefix || '.'}`,
    )
    for (const name of readdirSync(directory).sort()) {
      invariant(name === name.normalize('NFC') && name !== '.' && name !== '..', `installed governance corpus name is not canonical:${name}`)
      const absolute = join(directory, name)
      const path = prefix ? `${prefix}/${name}` : name
      const info = lstatSync(absolute)
      if (info.isDirectory() && !info.isSymbolicLink()) visit(absolute, path)
      else {
        invariant(info.isFile() && !info.isSymbolicLink() && info.nlink === 1, `installed governance corpus leaf is unsafe:${path}`)
        rows.push(path)
      }
    }
  }
  visit(root)
  // 回傳整串路徑排序(與 lock 端 expectedInventory 同一種排序):逐層走訪在「資料夾名是同層檔名前綴」時
  // (`x/…` 對 `x.sh`)順序與整串排序相反('.' 0x2E < '/' 0x2F)。比對的是同一組檔,不是走訪順序(BL-196)。
  return rows.sort()
}

function frozenSnapshotFileMode(sourceMode, label) {
  invariant([0o644, 0o755].includes(sourceMode), `${label} has a non-canonical source mode`)
  return sourceMode === 0o755 ? 0o500 : 0o400
}

function writeExclusiveSnapshotFile(path, record, label) {
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 })
  const frozenMode = frozenSnapshotFileMode(record.mode, label)
  let descriptor
  try {
    descriptor = openSync(path, 'wx', frozenMode)
    writeFileSync(descriptor, record.bytes)
    fsyncSync(descriptor)
  } finally {
    if (descriptor !== undefined) closeSync(descriptor)
  }
  const written = stableRegularFile(path, `private checker snapshot ${path}`)
  invariant(
    written.mode === frozenMode && sha256(written.bytes) === sha256(record.bytes),
    'private checker snapshot write did not preserve authenticated bytes and frozen source-mode identity',
  )
}

function freezeSnapshotDirectories(root) {
  const directories = []
  const visit = directory => {
    directories.push(directory)
    for (const name of readdirSync(directory)) {
      const path = join(directory, name)
      if (lstatSync(path).isDirectory()) visit(path)
    }
  }
  visit(root)
  for (const directory of directories.reverse()) chmodSync(directory, 0o500)
}

function removePrivateSnapshot(root) {
  if (!pathExists(root)) return
  const thaw = directory => {
    chmodSync(directory, 0o700)
    for (const name of readdirSync(directory)) {
      const path = join(directory, name)
      const info = lstatSync(path)
      if (info.isDirectory() && !info.isSymbolicLink()) thaw(path)
    }
  }
  thaw(root)
  rmSync(root, { recursive: true, force: true })
}

// export 給 scripts/tests/test-product-template-init.mjs:對 npm pack 出來的真套件跑消費端 setup:all 的同一段盤點(BL-196)。
export function materializeInstalledCheckerClosure(root) {
  const installedFork = join(root, 'node_modules/@qijenchen/design-system/ds-canonical/fork')
  const forkInfo = lstatSync(installedFork)
  invariant(
    forkInfo.isDirectory()
      && !forkInfo.isSymbolicLink()
      && realpathSync(installedFork) === installedFork,
    'installed governance corpus root is missing or has symlink ancestry',
  )
  const corpusLockRecord = stableRegularFile(join(installedFork, 'governance.lock'), 'installed governance corpus lock')
  const corpusLockBytes = corpusLockRecord.bytes
  let corpusLock
  let committedBom
  try {
    corpusLock = JSON.parse(corpusLockBytes.toString('utf8'))
    committedBom = JSON.parse(stableRegularBytes(join(root, 'governance/lock.json'), 'committed governance lock').toString('utf8'))
  } catch (error) {
    throw new Error(`GOV-SETUP-001:installed checker authority is invalid JSON:${error.message}`)
  }
  invariant(
    corpusLock?.schemaVersion === 1
      && corpusLock?.kind === 'fork-governance-corpus-lock'
      && corpusLock?.hashAlgorithm === 'sha256'
      && Array.isArray(corpusLock.entries),
    'installed governance corpus lock has an invalid closed shape',
  )
  invariant(
    committedBom?.payload?.forkCorpusLockSha256 === sha256(corpusLockBytes),
    'committed governance lock does not authenticate the installed corpus lock',
  )
  const shippedBomRecord = stableRegularFile(join(installedFork, 'consumer/lock.json'), 'installed governance release lock')
  const shippedBom = shippedBomRecord.bytes
  const committedBomBytes = stableRegularBytes(join(root, 'governance/lock.json'), 'committed governance lock')
  invariant(shippedBom.equals(committedBomBytes), 'installed governance release lock differs from the committed lock')
  const shippedSchemaRecord = stableRegularFile(join(installedFork, 'consumer/lock.schema.json'), 'installed governance lock schema')
  const shippedSchema = shippedSchemaRecord.bytes
  const committedSchema = stableRegularBytes(join(root, 'governance/lock.schema.json'), 'committed governance lock schema')
  invariant(shippedSchema.equals(committedSchema), 'installed governance lock schema differs from the committed schema')

  const entries = new Map()
  let totalBytes = corpusLockBytes.length + shippedBom.length + shippedSchema.length
  for (const [index, entry] of corpusLock.entries.entries()) {
    invariant(
      entry
        && Object.keys(entry).sort().join(',') === 'classification,destination,file,schemaVersion,sha256,source'
        && entry.schemaVersion === 1
        && canonicalForkPath(entry.file)
        && SHA256.test(entry.sha256 || '')
        && !entries.has(entry.file),
      `installed governance corpus lock entry is invalid or duplicated:${index}`,
    )
    const record = stableRegularFile(join(installedFork, ...entry.file.split('/')), `installed governance corpus ${entry.file}`)
    frozenSnapshotFileMode(record.mode, `installed governance corpus ${entry.file}`)
    invariant(sha256(record.bytes) === entry.sha256, `installed governance corpus digest mismatch:${entry.file}`)
    totalBytes += record.bytes.length
    invariant(totalBytes <= MAX_SETUP_AUTHORITY_TOTAL_BYTES, 'installed governance corpus exceeds the closed snapshot budget')
    entries.set(entry.file, record)
  }
  const checkerRelative = 'consumer/governance-check.mjs'
  invariant(
    entries.has(checkerRelative)
      && committedBom?.payload?.governanceCheckSha256 === sha256(entries.get(checkerRelative).bytes),
    'committed governance lock does not authenticate the installed checker',
  )
  const expectedInventory = [...entries.keys(), 'consumer/lock.json', 'consumer/lock.schema.json', 'governance.lock'].sort()
  invariant(
    JSON.stringify(regularForkInventory(installedFork)) === JSON.stringify(expectedInventory),
    'installed governance corpus inventory is not exactly closed by its lock',
  )
  const sourceClosure = new Map([
    ...entries,
    ['governance.lock', corpusLockRecord],
    ['consumer/lock.json', shippedBomRecord],
    ['consumer/lock.schema.json', shippedSchemaRecord],
  ])

  const privateBase = resolveClosedPrivateRuntimeBase(process.platform)
  const snapshotRoot = realpathSync(mkdtempSync(join(privateBase, 'qijenchen-governance-checker-')))
  chmodSync(snapshotRoot, 0o700)
  const snapshotFork = join(snapshotRoot, 'fork')
  mkdirSync(snapshotFork, { mode: 0o700 })
  try {
    for (const [path, record] of entries) {
      writeExclusiveSnapshotFile(join(snapshotFork, ...path.split('/')), record, `installed governance corpus ${path}`)
    }
    writeExclusiveSnapshotFile(join(snapshotFork, 'governance.lock'), corpusLockRecord, 'installed governance corpus lock')
    writeExclusiveSnapshotFile(join(snapshotFork, 'consumer/lock.json'), shippedBomRecord, 'installed governance release lock')
    writeExclusiveSnapshotFile(join(snapshotFork, 'consumer/lock.schema.json'), shippedSchemaRecord, 'installed governance lock schema')
    freezeSnapshotDirectories(snapshotRoot)
    return {
      checker: join(snapshotFork, checkerRelative),
      cleanup: () => removePrivateSnapshot(snapshotRoot),
      corpusSha256: sha256(corpusLockBytes),
      root: snapshotRoot,
      verify() {
        invariant(
          JSON.stringify(regularForkInventory(installedFork)) === JSON.stringify(expectedInventory),
          'installed governance corpus inventory changed after checker snapshot',
        )
        for (const [path, expected] of sourceClosure) {
          const current = stableRegularFile(
            join(installedFork, ...path.split('/')),
            `installed checker closure CAS ${path}`,
          )
          invariant(
            current.mode === expected.mode && current.bytes.equals(expected.bytes),
            `installed checker closure changed after authenticated snapshot:${path}`,
          )
        }
        return true
      },
    }
  } catch (error) {
    removePrivateSnapshot(snapshotRoot)
    throw error
  }
}

function removeTransactionPath(path) {
  if (!pathExists(path)) return
  const info = lstatSync(path)
  if (info.isDirectory() && !info.isSymbolicLink()) rmSync(path, { recursive: true, force: true })
  else unlinkSync(path)
}

// 還原成功時說清楚現況(BL-347,workspace 升 161 回報):失敗後 node_modules 退回執行前那份、鎖檔仍是新版,
// 只看到錯誤會以為裝了新版卻拿到舊版。版本只拿來印,讀不到就照實說,不影響還原本身。
const DESIGN_SYSTEM_PACKAGE = '@qijenchen/design-system'
const NOTICE_VERSION_PATTERN = /^[0-9A-Za-z][0-9A-Za-z.+-]{0,63}$/

function noticeVersion(value) {
  return typeof value === 'string' && NOTICE_VERSION_PATTERN.test(value) ? value : '版本讀不到'
}

function installedDesignSystemVersion(root) {
  const manifest = join(root, 'node_modules', DESIGN_SYSTEM_PACKAGE, 'package.json')
  if (!pathExists(manifest)) return '沒有安裝'
  try {
    return noticeVersion(readRegularJson(manifest, `${DESIGN_SYSTEM_PACKAGE} package.json`).version)
  } catch {
    return '版本讀不到'
  }
}

function lockedDesignSystemVersion(root) {
  try {
    const packages = readRegularJson(join(root, 'package-lock.json'), 'package-lock.json').packages ?? {}
    const entry = packages[`node_modules/${DESIGN_SYSTEM_PACKAGE}`]
    if (!entry) return '沒有列'
    // workspace 連結(DS repo 自己):版本住被連到的那一格
    const target = entry.link === true && typeof entry.resolved === 'string' ? packages[entry.resolved] : entry
    return noticeVersion(target?.version)
  } catch {
    return '版本讀不到'
  }
}

function nodeModulesRollbackNotice({ beforePresent, installed, locked }) {
  const rerun = `鎖檔是 ${locked},修好上面的問題後重跑 npm run setup:all`
  return beforePresent
    ? `node_modules 已還原成執行前的狀態(${DESIGN_SYSTEM_PACKAGE} ${installed});${rerun}`
    : `新裝的 node_modules 已移除(執行前沒有 node_modules);${rerun}`
}

function withRollbackNotice(error, notice) {
  if (error instanceof Error) {
    error.message = `${error.message}\n${notice}`
    return error
  }
  return new Error(`${String(error)}\n${notice}`)
}

// 弱點稽核擋下產品自己的相依(critical)時,把要改哪幾處、下哪一條指令接在錯誤後面 —— 只說「有重大弱點」的話,產品不知道要升到哪一版、
// 也不知道每個宣告它的 workspace 要放在同一條指令(只升根目錄會留下舊的那一份)。修法的判斷與升級回合共用 ownCriticalRemediations。
// 算不出不跨大版的修法、或提示本身出錯 → 原本的錯誤照丟,不加字。
async function withCriticalRemediation(error, root) {
  if (!error?.auditReport) return error
  try {
    const { ownCriticalRemediations, remediationCommands } = await import('./lib/registry-install-verification.mjs')
    const lock = readRegularJson(join(root, 'package-lock.json'), 'package-lock.json')
    const manifests = Object.fromEntries(Object.entries(lock.packages ?? {}).filter(([location]) => !location.split('/').includes('node_modules')))
    const { fixes } = ownCriticalRemediations(error.auditReport, manifests, { lock })
    if (fixes.length) {
      error.message += `\n${fixes.map((fix) => fix.version ? `${fix.name} 要升到 ${fix.version}(宣告在 ${fix.targets.map((target) => join(target.location, 'package.json')).join('、')})` : `${fix.name} 要更新`).join(';')}。`
        + `在 repo 根目錄跑下面的指令並提交 package.json 與 package-lock.json(不要照 npm 印的 npm audit fix --force 做,它會改掉設計系統鎖定的版本):\n${remediationCommands(fixes).map((argv) => `  ${argv.join(' ')}`).join('\n')}`
    }
  } catch { /* 提示算不出來:照丟原本的錯誤 */ }
  return error
}

async function withNodeModulesRollback(root, operation) {
  const parent = realpathSync(dirname(root))
  const transactionRoot = realpathSync(mkdtempSync(join(parent, `.${basename(root)}.governance-setup-`)))
  chmodSync(transactionRoot, 0o700)
  const live = join(root, 'node_modules')
  const backup = join(transactionRoot, 'before-node_modules')
  const beforePresent = pathExists(live)
  if (beforePresent) {
    const info = lstatSync(live)
    invariant(
      info.isDirectory() && !info.isSymbolicLink() && realpathSync(live) === live,
      'preexisting node_modules must be one real directory',
    )
    renameSync(live, backup)
  }
  let committed = false
  try {
    const result = await operation()
    if (beforePresent) removeTransactionPath(backup)
    committed = true
    return result
  } catch (error) {
    let rollbackError = null
    try {
      removeTransactionPath(live)
      if (beforePresent) renameSync(backup, live)
    } catch (failure) {
      rollbackError = failure
    }
    if (rollbackError) {
      throw new AggregateError(
        [error, rollbackError],
        `GOV-SETUP-001:setup failed and node_modules rollback also failed; recovery root preserved:${transactionRoot}`,
      )
    }
    throw withRollbackNotice(await withCriticalRemediation(error, root), nodeModulesRollbackNotice({
      beforePresent,
      installed: beforePresent ? installedDesignSystemVersion(root) : null,
      locked: lockedDesignSystemVersion(root),
    }))
  } finally {
    if (committed || !pathExists(backup)) removeTransactionPath(transactionRoot)
  }
}

function readRegularBytes(path, label) {
  const info = lstatSync(path)
  invariant(
    info.isFile() && !info.isSymbolicLink() && info.nlink === 1 && realpathSync(path) === resolve(path),
    `${label} must be a single-link regular file with no symlink ancestry`,
  )
  return readFileSync(path)
}

function readRegularJson(path, label) {
  try {
    return JSON.parse(readRegularBytes(path, label).toString('utf8'))
  } catch (error) {
    throw new Error(`GOV-SETUP-001:${label} is invalid JSON:${error.message}`)
  }
}

function assertClosedProjectNpmConfig(root) {
  return assertClosedProjectNpmConfigShared(root, GOVERNANCE_CLOSED_PROJECT_NPM_CONFIG_LINES, { errorPrefix: 'GOV-SETUP-001' })
}

export function assertSupportedSetupPlatform(platform = process.platform) {
  assertGovernanceBootstrapRuntime({
    platform,
    nodeVersion: process.versions.node,
    runner: () => ({ status: 0 }),
    environment: { PATH: process.env.PATH },
    errorPrefix: 'GOV-SETUP-001',
  })
  return platform
}

export function assertSupportedSetupRuntime({
  platform = process.platform,
  nodeVersion = process.versions.node,
  runner = spawnSync,
  env = process.env,
} = {}) {
  return assertGovernanceBootstrapRuntime({
    platform,
    nodeVersion,
    runner,
    environment: env,
    errorPrefix: 'GOV-SETUP-001',
  })
}

export function assertCommittedSetupSnapshot(rootPath) {
  const root = realpathSync(resolve(rootPath))
  const rootInfo = lstatSync(root)
  invariant(rootInfo.isDirectory() && !rootInfo.isSymbolicLink(), 'repository root must be a real directory')
  assertNoRootNpmShrinkwrap(root, { errorPrefix: 'GOV-SETUP-001' })

  const manifest = readRegularJson(join(root, 'package.json'), 'package.json')
  const lock = readRegularJson(join(root, 'package-lock.json'), 'package-lock.json')
  assertClosedProjectNpmConfig(root)
  invariant(manifest?.scripts?.['setup:governance'] === SETUP_GOVERNANCE_SCRIPT, 'package.json setup:governance command drifted')
  invariant(lock.lockfileVersion === 3 && lock.packages && typeof lock.packages === 'object', 'package-lock.json must be lockfileVersion 3')
  const lockedRoot = lock.packages['']
  invariant(lockedRoot && typeof lockedRoot === 'object', 'package-lock.json is missing its root package record')
  const requiredNodeRange = `>=${SETUP_GOVERNANCE_MINIMUM_NODE_VERSION}`
  invariant(manifest?.engines?.node === requiredNodeRange, `package.json engines.node must equal ${requiredNodeRange}`)
  invariant(lockedRoot?.engines?.node === requiredNodeRange, `package-lock.json root engines.node must equal ${requiredNodeRange}`)
  const pinnedNpm = manifest?.devDependencies?.npm
  const certifiedNpm = SETUP_GOVERNANCE_CERTIFIED_NPM_VERSIONS.join(' or ')
  invariant(SETUP_GOVERNANCE_CERTIFIED_NPM_VERSIONS.includes(pinnedNpm), `package.json must pin npm ${certifiedNpm}`)
  invariant(lockedRoot?.devDependencies?.npm === pinnedNpm, `package-lock.json root must pin npm ${pinnedNpm}`)
  const npmArtifact = resolveExactNpmArtifact(root)
  invariant(npmArtifact.version === pinnedNpm, `package-lock.json npm artifact must equal ${pinnedNpm}`)

  for (const name of INTERNAL_PACKAGES) {
    const declared = manifest?.dependencies?.[name]
    invariant(typeof declared === 'string' && EXACT_VERSION.test(declared), `${name} must use an exact immutable version`)
    invariant(lockedRoot?.dependencies?.[name] === declared, `package-lock.json root dependency differs for ${name}`)
  }
  return root
}

function runStep(command, args, { root, runner, env = process.env }) {
  return runClosedBootstrapStep(command, args, {
    root,
    environment: env,
    runner,
    errorPrefix: 'GOV-SETUP-001',
  })
}

async function runGovernanceDependencyBootstrap({
  root,
  platform = process.platform,
  nodeVersion = process.versions.node,
  baseEnvironment = process.env,
  runner = spawnSync,
  runtimeFactory,
}) {
  const callerWorktree = captureGitVisibleWorktree(root)
  const dependencies = await runVerifiedGovernanceDependencyBootstrap({
    root,
    platform,
    nodeVersion,
    baseEnvironment,
    runner,
    ...(runtimeFactory ? { runtimeFactory } : {}),
    authorityPaths: SETUP_AUTHORITY_PATHS,
    expectedNpmrcLines: GOVERNANCE_CLOSED_PROJECT_NPM_CONFIG_LINES,
    errorPrefix: 'GOV-SETUP-001',
    // 消費端跑的是已發布、不可變的那一版:發版後才登記、只打在治理用 npm 樹裡的通報印提醒並指向升級,不鎖死(說明在
    // governance-dependency-bootstrap.mjs CONSUMER_RELEASE_VULNERABILITY_POLICY 上方)
    vulnerabilityPolicy: CONSUMER_RELEASE_VULNERABILITY_POLICY,
    validateRoleRepository: assertCommittedSetupSnapshot,
    afterStage({ index }) {
      assertGitVisibleWorktreeUnchanged(root, callerWorktree, { label: `consumer dependency stage ${index + 1}` })
    },
  })
  return { callerWorktree, dependencies }
}

export async function runInstalledGovernanceCheck({
  root: rootPath = join(dirname(fileURLToPath(import.meta.url)), '..'),
  baseEnvironment = process.env,
  runner = spawnSync,
  callerWorktree: requestedCallerWorktree,
} = {}) {
  const root = realpathSync(resolve(rootPath))
  const callerWorktree = requestedCallerWorktree || captureGitVisibleWorktree(root)
  const checkerCapability = materializeInstalledCheckerClosure(root)
  const environment = sanitizeGovernanceBootstrapEnvironment(baseEnvironment)
  try {
    runStep(process.execPath, [checkerCapability.checker, '--repo', root, '--hooks-off'], { root, runner, env: environment })
    checkerCapability.verify()
    assertGitVisibleWorktreeUnchanged(root, callerWorktree, { label: 'installed provider-neutral governance check' })
    return {
      checkerCorpusSha256: checkerCapability.corpusSha256,
      root,
      status: 'passed',
    }
  } finally {
    checkerCapability.cleanup()
  }
}

export async function runGovernanceDependencySetup({
  root: rootPath = join(dirname(fileURLToPath(import.meta.url)), '..'),
  platform = process.platform,
  nodeVersion = process.versions.node,
  baseEnvironment = process.env,
  runner = spawnSync,
  runtimeFactory,
} = {}) {
  const root = realpathSync(resolve(rootPath))
  return withNodeModulesRollback(root, async () => {
    const { dependencies } = await runGovernanceDependencyBootstrap({
      root,
      platform,
      nodeVersion,
      baseEnvironment,
      runner,
      runtimeFactory,
    })
    return {
      root,
      steps: ['verified-exact-npm-runtime', 'locked-install', 'exact-npm-signature-audit', 'high-vulnerability-audit'],
      toolchain: dependencies.toolchain,
    }
  })
}

/**
 * 消費端 setup:all 的 Playwright 瀏覽器(BL-021):裝 package-lock 鎖定的那一版 Chromium 到 node_modules 並讀回確切版本,
 * audit:a11y 與共用的 launch-browser 啟動時用這一份。DS 這側同一件事在 scripts/gates/static/ensure-playwright-browsers.mjs;
 * 兩邊都呼叫 lib/playwright-runtime.mjs 的 provisionPlaywrightBrowsers —— Linux 另裝系統函式庫(apt 只讀發行版簽章的來源)、宣告封閉網路
 *(governance/npm-registry.json 的 closedNetwork)時下載不到只印一行提醒,取捨與理由只住那支的檔頭。
 * 只在完整 setup 跑(--dependencies-only / --installed-check-only 不裝瀏覽器)。
 */
export function runPlaywrightBrowserSetup({
  root: rootPath = join(dirname(fileURLToPath(import.meta.url)), '..'),
  platform = process.platform,
  baseEnvironment = process.env,
  runner = spawnSync,
  registryPolicy,
  report = (line) => console.error(line),
  // 測試注入用;預設 = /etc/apt/sources.list.d(lib/playwright-runtime.mjs APT_SOURCE_PARTS_DIR)
  aptSourcePartsDir,
} = {}) {
  const root = realpathSync(resolve(rootPath))
  const callerWorktree = captureGitVisibleWorktree(root)
  let result
  try {
    result = provisionPlaywrightBrowsers({
      root,
      withDeps: platform === 'linux',
      environment: sanitizeGovernanceBootstrapEnvironment(baseEnvironment),
      runner,
      trustArgs: verifiedNodeTrustArgs(),
      registryPolicy: registryPolicy ?? readNpmRegistryPolicy(root),
      ...(aptSourcePartsDir ? { aptSourcePartsDir } : {}),
      report,
    })
  } catch (error) {
    throw new Error(`GOV-SETUP-001:Playwright 瀏覽器這一步沒過(相依套件已裝好、治理檢查已通過,node_modules 不還原):${error.message}`, { cause: error })
  }
  assertGitVisibleWorktreeUnchanged(root, callerWorktree, { label: 'exact Playwright setup' })
  if (result.status === 'unavailable') report(result.notice)
  return result
}

/**
 * 沒有 GitHub 時的強制關卡(BL-576 第 2 點;規則與 hook 內容住 lib/verify-consumer-gate.mjs):在這個 clone 的 git hooks 位置
 * (prePushHookPath:照 repo 本地的 core.hooksPath,沒設就是 <git common dir>/hooks)寫 pre-push。沒有 pre-push 或是本檔寫的那一份 → 寫成現行內容(0755);
 * 已有別人的 pre-push → 不覆寫,印一行說明(governance:check 照樣以 GOV-PRE-PUSH-001 列出關卡沒裝)。
 * 不在 git 工作樹裡(讀不到 hooks 位置)→ 不寫,回 'pre-push-not-a-git-checkout'。回 setup 的步驟名。
 */
export function installVerifyConsumerPrePush({ root, report = (line) => console.error(line), git = runClosedGit } = {}) {
  const gitValue = (args) => {
    try {
      const result = git(args, { cwd: root, timeoutMs: 3000 })
      return result?.status === 0 ? String(result.stdout ?? '').trim() || null : null
    } catch {
      return null
    }
  }
  const hookPath = prePushHookPath(root, gitValue)
  if (!hookPath) return 'pre-push-not-a-git-checkout'
  let existing = null
  try {
    const info = lstatSync(hookPath)
    if (info.isSymbolicLink() || !info.isFile()) existing = ''
    else existing = readFileSync(hookPath, 'utf8')
  } catch (error) {
    if (error?.code !== 'ENOENT') throw error
  }
  if (existing !== null && !isOwnPrePushHook(existing)) {
    report(`ℹ️  GOV-PRE-PUSH-001:${relative(root, hookPath) || hookPath} 已有別的 pre-push,setup:all 不覆寫;`
      + '推到 GitHub 以外的遠端前要跑檢查,就在裡面加一行 npm run verify:consumer(docs/01-first-time-setup.md「Without GitHub」)')
    return 'pre-push-existing-hook-kept'
  }
  if (existing !== PRE_PUSH_HOOK_TEXT) {
    mkdirSync(dirname(hookPath), { recursive: true })
    writeFileSync(hookPath, PRE_PUSH_HOOK_TEXT, { mode: 0o755 })
  }
  chmodSync(hookPath, 0o755)
  return 'verify-consumer-pre-push'
}

export async function runGovernanceSetup({
  root: rootPath = join(dirname(fileURLToPath(import.meta.url)), '..'),
  platform = process.platform,
  nodeVersion = process.versions.node,
  baseEnvironment = process.env,
  runner = spawnSync,
  runtimeFactory,
  // 測試注入用;預設 = 這個 repo 提交的 governance/npm-registry.json(readNpmRegistryPolicy)
  registryPolicy,
  // 測試注入用;預設 = /etc/apt/sources.list.d
  aptSourcePartsDir,
} = {}) {
  const root = realpathSync(resolve(rootPath))
  const setup = await withNodeModulesRollback(root, async () => {
    const { callerWorktree, dependencies } = await runGovernanceDependencyBootstrap({
      root,
      platform,
      nodeVersion,
      baseEnvironment,
      runner,
      runtimeFactory,
    })
    // 名單裡的套件帶來的 AI 技能(BL-1608):相依套件剛裝好,先照裝著的版本重生指路檔(git 看不到)再檢查。沒有名單就什麼都不做。
    const packageSkills = refreshSkillPointers(root)
    for (const notice of packageSkills.notices) console.error(`ℹ️  GOV-SKILL-005:${notice}`)
    await runInstalledGovernanceCheck({ root, baseEnvironment, runner, callerWorktree })
    return {
      root,
      steps: [...(packageSkills.present ? ['package-skills'] : []), 'verified-exact-npm-runtime', 'locked-install', 'exact-npm-signature-audit', 'high-vulnerability-audit', 'installed-hooks-off-check'],
      // checker 驗過的那棵 git 看得到的樹(runInstalledGovernanceCheck 跑完斷言沒變);CLI 印成收據,
      // 讓呼叫端判「同一棵樹已驗過、governance:check 不必重跑」(BL-541;registry-install-verification.mjs governanceCheckAlreadyVerified)
      checkedWorktree: { digest: callerWorktree.digest, indexSha256: callerWorktree.indexSha256 },
      toolchain: dependencies.toolchain,
    }
  })
  // 瀏覽器在相依套件交易之後:沒裝成時,已驗過的相依套件不跟著還原(錯誤訊息照實說)。
  const browsers = runPlaywrightBrowserSetup({ root, platform, baseEnvironment, runner, registryPolicy, aptSourcePartsDir })
  const prePush = installVerifyConsumerPrePush({ root })
  return {
    ...setup,
    steps: [...setup.steps, browsers.status === 'ready' ? 'exact-playwright-runtime' : 'playwright-runtime-unavailable-closed-network', prePush],
  }
}

const isMain = process.argv[1] && realpathSync(fileURLToPath(import.meta.url)) === realpathSync(process.argv[1])
if (isMain) {
  try {
    const args = process.argv.slice(2)
    const closedMode = args[0]
    const hasClosedRoot = args.length === 3
      && (closedMode === '--dependencies-only' || closedMode === '--installed-check-only')
      && args[1] === '--root'
      && typeof args[2] === 'string'
      && args[2].length > 0
      && !args[2].startsWith('--')
    invariant(
      args.length === 0 || hasClosedRoot,
      'usage: setup-governance.mjs [--dependencies-only|--installed-check-only --root <repository>]',
    )
    const result = args.length === 0
      ? await runGovernanceSetup()
      : closedMode === '--dependencies-only'
        ? await runGovernanceDependencySetup({ root: args[2] })
        : await runInstalledGovernanceCheck({ root: args[2] })
    const label = args.length === 0
      ? 'setup'
      : closedMode === '--dependencies-only'
        ? 'dependency setup'
        : 'installed check'
    console.log(`✅ provider-neutral governance ${label} verified:${result.root}`)
    if (args.length === 0) console.log(`steps=${result.steps.join(',')}\nworktree=${result.checkedWorktree.digest} index=${result.checkedWorktree.indexSha256}`)
  } catch (error) {
    console.error(`❌ provider-neutral governance setup failed:${error.message}`)
    process.exit(1)
  }
}
