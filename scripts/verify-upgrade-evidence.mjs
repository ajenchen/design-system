#!/usr/bin/env node
// @implements infra/governance/consumer-upgrade-protocol.json#lockProjection 「protected-base-disposable-reconstruction」

// Protected-base verifier for credential-free consumer upgrades.
//
// The certifier job may execute the authenticated incoming checker, but its receipt is never a
// writer trust root. Before a writer token exists, this protected-base implementation installs the
// exact incoming release with scripts disabled in a disposable copy of the protected base, verifies
// npm/SLSA/immutable-Release provenance, validates both fork corpora and their lifecycle transition,
// and materializes the expected tree with the protected-base materializer. Only a byte-identical
// patch/tree/operation receipt may then be applied to the writer checkout.

import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import {
  chmodSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, isAbsolute, join, resolve, sep } from 'node:path'
import {
  assertNoSymlinkPath,
  authorizeDisposableProviderRefreshTransaction,
  canonicalRepositoryRoot,
  refreshLaunchers,
  validateInstalledForkCorpus,
  validateInstalledProviderTransition,
} from './refresh-fork-launchers.mjs'
import {
  NPM_REGISTRY_RELEASE_LANE,
  validateUpgradeTrustPolicy,
  verifyNpmRegistryRelease,
  verifyUpgradeProvenance,
} from './verify-upgrade-provenance.mjs'
import {
  assertNoRootNpmShrinkwrap,
  assertNoIntroducedAuditFindings,
  diagnoseNpmAttestationFailure,
  diffAuditFindings,
  isCriticalAuditFinding,
  runAuditFindingsJson,
  probeMirrorAdvisoryEndpoint,
  GOVERNANCE_SIGNATURE_AUDIT_ARGS,
  confirmMissingPublishAttestations,
  missingPublishAttestationNotice,
  readVerifiedAttestations,
  runPolicyRegistrySignatureAudit,
  runPolicyVulnerabilityAudit,
} from './lib/governance-dependency-bootstrap.mjs'
import {
  CANONICAL_NPM_REGISTRY_POLICY,
  describeNpmRegistryPolicy,
  isRegistryTarballForPolicy,
  npmRegistryInstallNotices,
  readNpmRegistryPolicy,
  resolveNpmRegistryCredential,
} from './lib/npm-registry-mirror.mjs'
import {
  NPM_RUNTIME_CERTIFIED_PINS,
  NPM_RUNTIME_HISTORICAL_PINS,
  assertVerifiedExactNpmRuntimeCapability,
  prepareVerifiedExactNpmRuntime,
  reportGovernanceProxyNoticesOnce,
  resolveExactNpmRuntimeContract,
  resolveGovernanceProxyForwarding,
  verifiedNpmNodeArgv,
  verifiedRuntimeForInstalledTree,
} from './lib/verified-exact-npm-runtime.mjs'
import {
  REVIEWED_CONTROL_PLANE_UPDATE_ROUTE,
  packageScriptsAreIdentical,
  requiresReviewedControlPlaneUpdate,
} from './lib/consumer-control-plane-policy.mjs'
import {
  assertClosedGitLocalConfiguration,
  runClosedGit,
} from './lib/closed-tool-execution.mjs'
import { compareUtf8Bytes } from './lib/provider-lifecycle.mjs'
import {
  assertDependencyOnlyManifestChange,
  discoverWorkspaceManifestPaths,
  pinExactWorkspaceDependencies,
  verifyExactWorkspaceDependencies,
} from './lib/exact-workspace-dependencies.mjs'
import { fileURLToPath } from 'node:url'

// 出貨給消費端的檔(消費端以同一路徑收到),不 import 沒出貨的 scripts/lib/direct-run.mjs;判法與它的 isDirectRun 相同:
// 兩邊 realpath 後比(經 /tmp → /private/tmp 這類符號連結呼叫也認得;BL-325)。
const isDirectRun = (importMetaUrl, argv1 = process.argv[1]) => {
  if (!argv1) return false
  try {
    return realpathSync(resolve(argv1)) === realpathSync(fileURLToPath(importMetaUrl))
  } catch {
    return false
  }
}

const RECEIPT_KEYS = Object.freeze([
  'schemaVersion', 'baseSha', 'version', 'patchSha256', 'treeSha256', 'paths', 'operations',
  'previousCorpus', 'incomingCorpus', 'provenance', 'authoritySha256', 'toolchain',
])
const CORPUS_EVIDENCE_KEYS = Object.freeze([
  'releaseVersion', 'consumerBomSha256', 'forkCorpusLockSha256', 'manifestSha256', 'providerLifecycleSha256',
])
const PROVENANCE_KEYS = Object.freeze([
  'repository', 'workflow', 'tag', 'tagObject', 'gitCommit', 'gitTree',
  'bomSha256', 'releaseAssetDigest', 'releaseSetSha256',
  'finalizationReceiptSha256', 'releaseTrustEvidenceSha256', 'packages',
])
// 只連得到 npm 的升級車道(BL-516):出處只有 npm registry 簽章,沒有 GitHub 的 tag / commit / tree / BOM;用 lane 分開兩種形狀,
// 收據上一眼看得出是哪一種驗法(規則住處 scripts/lib/npm-registry-mirror.mjs「只連得到 npm 的環境也能升級」)。
const NPM_LANE_PROVENANCE_KEYS = Object.freeze([
  'lane', 'repository', 'workflow', 'tag', 'registry', 'keyids', 'packages',
])
const TOOLCHAIN_KEYS = Object.freeze(['node', 'npm'])
const OPERATION_KEYS = Object.freeze(['path', 'status'])
const AUTHORITY_KEYS = Object.freeze([
  'schemaVersion', 'previousCorpus', 'incomingCorpus', 'provenance', 'toolchain',
  'previousMaterialization', 'incomingMaterialization', 'retirementDeletes',
  'workspaceDependencyManifests',
])
const MATERIALIZATION_KEYS = Object.freeze(['exactPaths', 'pathPrefixes'])
const SHA256 = /^[a-f0-9]{64}$/
const GIT_OBJECT = /^[a-f0-9]{40}(?:[a-f0-9]{24})?$/
const VERSION = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z][0-9A-Za-z.-]*)?(?:\+[0-9A-Za-z][0-9A-Za-z.-]*)?$/

const invariant = (condition, message) => { if (!condition) throw new Error(message) }
const sha256 = value => createHash('sha256').update(value).digest('hex')
const exactKeys = (value, keys, label) => {
  invariant(value && typeof value === 'object' && !Array.isArray(value), `${label} must be an object`)
  const actual = Object.keys(value).sort()
  const expected = [...keys].sort()
  invariant(actual.length === expected.length && actual.every((key, index) => key === expected[index]), `${label} has an open or incomplete shape`)
  return value
}

// ── 安全釘版遷移(BL-194,2026-12-03)──────────────────────────────────────────────────────────────────────
// 範本 package.json 的 `overrides` 與 `npm-runtime-*-patch` 修補層釘版是設計系統維護的安全釘版,原本升級交易只改 DS 版號與
// package.json#scripts,這兩類永遠停在 consumer 建立當時(workspace 2026-12-02:範本 158 已把 glob 釘到 14.0.6,
// workspace main 仍是 14.0.3,要下游自己開 PR #48)。現在交易在重建時三方對照:
//   B = protected base 已裝的那一版 DS 帶的範本(node_modules/@qijenchen/design-system/product-template,內容定址、逐檔驗雜湊)
//   C = 目標版 DS 帶的範本(同上,安裝後讀;套件本身已由鎖檔完整性 + BOM SHA-512 + 出處驗過)
//   X = consumer 現在的值
// X 等於 C → 不動;X 等於 B(consumer 沒改過範本給的值)→ 改成 C;consumer 沒有、範本也從沒給過 → 補上 C;
// 範本不再給、X 等於 B → 移除。其餘(consumer 自己改過、自己刪過、或 base 太舊沒有範本 payload 判不出)一律保留並印一行 INFO。
// 修補層釘版另加一條:C 必須是執行交易的這份程式認證的那一份(NPM_RUNTIME_CERTIFIED_OVERLAY_PINS)才改 ——
// 遷移後套修補層、驗修補層的 runtime 依遷移後的樹另建(verifiedRuntimeForInstalledTree),它只認得本程式認證的版本,
// 不認得的裝上去只會在建 runtime 時失敗;保留下游原值,由新版的程式接受。
// 修補層釘版的「範本給的值」不只 B:以前的範本給過、本版 runtime 仍接受的歷史釘版(NPM_RUNTIME_HISTORICAL_OVERLAY_PINS)也算
//(2026-12-06,BL-194 0.1.0-beta.161):160 → 161 由 160 的程式執行、釘版留在 7.5.22(上一條),161 → 162 時 B = 161 範本的
// 7.5.24 ≠ X,只看 B 會把 7.5.22 誤判成「consumer 自己改過」而永遠不跟範本升。
// 改了任何一項就用候選同一條 install 指令重算鎖檔,之後才套修補層、跑簽章與差集稽核 —— 稽核的是遷移後真正會合進去的那棵樹;
// 套修補層的 runtime 也依遷移後的樹建(verifiedRuntimeForInstalledTree;BL-194 規格核對必修 1:原本沿用 base 的 runtime,
// 下游 7.5.22 遷到 7.5.24 那一步會擋在 GOV-NPM-RUNTIME-001,161 → 162 根本跟不上)。
// npm 本體(devDependencies.npm)同一條規則(BL-582,0.1.0-beta.167 的程式起):消費端的 npm 由目標版契約定
//(fork manifest consumer.executionRuntime.exactNpmVersion;交易後段以本程式的 validateInstalledForkCorpus 逐字比 package.json 的 npm),
// 範本換 npm 而交易不跟,那一次升級必定擋在那一步。166 以前的程式不管這一鍵,所以範本(消費端契約)最早在 168 才換 npm,
// 由 167 的這一段在 167 → 168 那次跟上;目標 npm 必須是本程式認證的現行版(NPM_RUNTIME_CERTIFIED_PINS.npm),
// 下游停在以前範本給過的版本(NPM_RUNTIME_HISTORICAL_PINS.npm,11.19.0)算範本給的值。npm 一換,套修補層的 runtime 依遷移後的樹另建
//(verifiedRuntimeForInstalledTree),兩邊的稽核照舊用 base 的 verified npm。
const PRODUCT_TEMPLATE_PAYLOAD = join('node_modules', '@qijenchen', 'design-system', 'product-template')
const NPM_RUNTIME_PIN = /^npm-runtime-[a-z0-9-]+-patch$/
const isRuntimePinKey = (key) => key === 'npm' || NPM_RUNTIME_PIN.test(key)
const sameManifestValue = (left, right) => JSON.stringify(left) === JSON.stringify(right)

export function readInstalledTemplatePackageManifest(root) {
  const payload = join(root, PRODUCT_TEMPLATE_PAYLOAD)
  const manifestPath = join(payload, 'manifest.json')
  if (!existsSync(manifestPath)) return null
  const manifest = JSON.parse(readFileSync(regularFile(manifestPath, 'product-template manifest'), 'utf8'))
  invariant(manifest?.schemaVersion === 1 && Array.isArray(manifest.files), 'GOV-UPGRADE-PIN-001: product-template manifest schema is unsupported')
  const entries = manifest.files.filter((file) => file?.path === 'package.json')
  invariant(entries.length === 1 && SHA256.test(entries[0].sha256 || ''), 'GOV-UPGRADE-PIN-001: product-template manifest must list package.json exactly once')
  const body = readFileSync(regularFile(join(payload, 'blobs', `${entries[0].sha256}.blob`), 'product-template package.json blob'))
  invariant(sha256(body) === entries[0].sha256, 'GOV-UPGRADE-PIN-001: product-template package.json differs from its manifest digest')
  const parsed = JSON.parse(body.toString('utf8'))
  invariant(parsed && typeof parsed === 'object' && !Array.isArray(parsed), 'GOV-UPGRADE-PIN-001: product-template package.json is not an object')
  return parsed
}

/** 純函式:回 { manifest(新物件), changes:[{field,key,from,to}], notes:[字串] }。判定表在 scripts/tests/test-verify-upgrade-evidence.mjs。 */
export function alignTemplateSecurityPins({
  consumer,
  baseTemplate = null,
  candidateTemplate,
  certifiedRuntimePins = NPM_RUNTIME_CERTIFIED_PINS,
  historicalRuntimePins = NPM_RUNTIME_HISTORICAL_PINS,
}) {
  const manifest = structuredClone(consumer)
  const changes = []
  const notes = []
  if (!candidateTemplate) {
    notes.push('security pins: the target release ships no product-template payload; package.json overrides / npm-runtime pins / npm left as they are')
    return Object.freeze({ manifest, changes, notes })
  }
  const fields = [
    ['overrides', () => true, false],
    ['devDependencies', isRuntimePinKey, true],
  ]
  for (const [field, managed, runtimePin] of fields) {
    const candidateValues = candidateTemplate[field] || {}
    const baseValues = baseTemplate?.[field] || {}
    const keys = [...new Set([...Object.keys(baseValues), ...Object.keys(candidateValues)])].filter(managed).sort()
    for (const key of keys) {
      const target = candidateValues[key]
      const previous = baseTemplate ? baseValues[key] : undefined
      const current = manifest[field]?.[key]
      if (sameManifestValue(current, target)) continue
      const label = `${field}.${key}`
      if (target === undefined) {
        if (!runtimePin && baseTemplate && previous !== undefined && sameManifestValue(current, previous)) {
          delete manifest[field][key]
          changes.push({ field, key, from: current, to: undefined })
        } else if (current !== undefined) {
          notes.push(`security pins: ${label} kept at ${JSON.stringify(current)} (the target template no longer sets it, and this value is not the one the previous template set)`)
        }
        continue
      }
      const historicalTemplateValue = runtimePin && current !== undefined
        && (Object.hasOwn(historicalRuntimePins, key) ? historicalRuntimePins[key] : []).some((value) => sameManifestValue(current, value))
      const adopt = current === undefined
        ? (!baseTemplate || previous === undefined)
        : historicalTemplateValue || (Boolean(baseTemplate) && previous !== undefined && sameManifestValue(current, previous))
      if (!adopt) {
        const reason = current === undefined
          ? 'this repository removed it after the previous template set it'
          : baseTemplate ? 'this repository changed it from the template value' : 'the installed release has no product-template payload to tell whether it is still the template value'
        notes.push(`security pins: ${label} kept at ${JSON.stringify(current)} instead of the target template's ${JSON.stringify(target)} (${reason})`)
        continue
      }
      if (runtimePin && certifiedRuntimePins[key] !== target) {
        notes.push(`security pins: ${label} kept at ${JSON.stringify(current)}; the target template pins ${JSON.stringify(target)}, which the npm runtime on the protected base does not certify (the target release must accept the current pin)`)
        continue
      }
      if (!manifest[field] || typeof manifest[field] !== 'object') manifest[field] = {}
      manifest[field][key] = structuredClone(target)
      changes.push({ field, key, from: current, to: target })
    }
  }
  return Object.freeze({ manifest, changes, notes })
}

const packageManifestIndent = (text) => /^\{\r?\n([ \t]+)"/.exec(text)?.[1] ?? 2

function regularFile(path, label) {
  const stat = lstatSync(path)
  invariant(stat.isFile() && !stat.isSymbolicLink() && stat.nlink === 1, `${label} must be one regular unaliased file`)
  return path
}

function run(command, args, { cwd, input = undefined, env = process.env, encoding = 'utf8', label = command } = {}) {
  const result = spawnSync(command, args, {
    cwd,
    input,
    env,
    encoding,
    stdio: ['pipe', 'pipe', 'pipe'],
    maxBuffer: 64 * 1024 * 1024,
  })
  if (result.error) throw result.error
  if (result.status !== 0) {
    const stdout = Buffer.isBuffer(result.stdout) ? result.stdout.toString('utf8') : String(result.stdout || '')
    const stderr = Buffer.isBuffer(result.stderr) ? result.stderr.toString('utf8') : String(result.stderr || '')
    throw new Error(`${label} failed(exit ${result.status}):${stderr.trim() || stdout.trim() || '<no output>'}`)
  }
  return result.stdout
}

function git(repository, args, options = {}) {
  const {
    encoding = 'utf8',
    gitIdentity,
    input,
  } = options
  const cwd = resolve(repository)
  if (args[0] !== 'init') assertClosedGitLocalConfiguration(cwd)
  const result = runClosedGit(args, {
    cwd,
    gitIdentity,
    input,
    maxOutputBytes: 64 * 1024 * 1024,
    output: encoding === null ? 'buffer' : 'capture',
    timeoutMs: 30_000,
  })
  if (result.error || result.signal !== null || result.status !== 0) {
    const stdout = Buffer.isBuffer(result.stdout) ? result.stdout.toString('utf8') : String(result.stdout || '')
    const stderr = Buffer.isBuffer(result.stderr) ? result.stderr.toString('utf8') : String(result.stderr || '')
    throw new Error(`git ${args.join(' ')} failed(exit ${result.status}):${stderr.trim() || stdout.trim() || result.error?.message || '<no output>'}`)
  }
  return result.stdout
}

function normalizedPath(path) {
  invariant(typeof path === 'string' && path.length > 0 && path.length <= 512, 'GOV-UPGRADE-PATH-005: receipt path is invalid')
  invariant(!isAbsolute(path) && !path.includes('\\') && !path.includes('\0') && !path.includes('\n') && !path.includes('\r'), `GOV-UPGRADE-PATH-005: unsafe receipt path: ${JSON.stringify(path)}`)
  const normalized = path.split('/').filter(part => part !== '').join('/')
  invariant(normalized === path && path.split('/').every(part => part !== '.' && part !== '..'), `GOV-UPGRADE-PATH-005: non-canonical receipt path: ${path}`)
  invariant(path !== '.git' && !path.startsWith('.git/'), `GOV-UPGRADE-PATH-005: git metadata path is forbidden: ${path}`)
  return path
}

function canonicalCorpusEvidence(value, label) {
  exactKeys(value, CORPUS_EVIDENCE_KEYS, label)
  invariant(VERSION.test(value.releaseVersion || ''), `${label}.releaseVersion is invalid`)
  for (const key of CORPUS_EVIDENCE_KEYS.filter(key => key !== 'releaseVersion')) {
    invariant(SHA256.test(value[key] || ''), `${label}.${key} is invalid`)
  }
  return Object.fromEntries(CORPUS_EVIDENCE_KEYS.map(key => [key, value[key]]))
}

function canonicalPackages(packages, label) {
  invariant(Array.isArray(packages) && packages.length === 2, `${label} must contain the exact upgrade package pair`)
  const normalized = packages.map((item, index) => {
    exactKeys(item, ['name', 'version', 'integrity'], `${label}[${index}]`)
    invariant(['@qijenchen/design-system', '@qijenchen/storybook-config'].includes(item.name), `${label}[${index}].name is invalid`)
    invariant(VERSION.test(item.version || '') && typeof item.integrity === 'string' && /^sha512-[A-Za-z0-9+/]+={0,2}$/.test(item.integrity), `${label}[${index}] identity is invalid`)
    return { name: item.name, version: item.version, integrity: item.integrity }
  })
  invariant(JSON.stringify(normalized.map(item => item.name)) === JSON.stringify(['@qijenchen/design-system', '@qijenchen/storybook-config']), `${label} order/set is invalid`)
  return normalized
}

function canonicalNpmLaneProvenance(value, label) {
  exactKeys(value, NPM_LANE_PROVENANCE_KEYS, label)
  invariant(value.lane === NPM_REGISTRY_RELEASE_LANE, `${label}.lane is invalid`)
  invariant(value.repository === 'ajenchen/design-system', `${label}.repository is invalid`)
  invariant(value.workflow === '.github/workflows/release.yml', `${label}.workflow is invalid`)
  const packages = canonicalPackages(value.packages, `${label}.packages`)
  invariant(packages.every(item => item.version === packages[0].version), `${label}.packages do not bind one exact release version`)
  invariant(typeof value.tag === 'string' && value.tag === `v${packages[0].version}`, `${label}.tag is invalid`)
  invariant(typeof value.registry === 'string' && /^https?:\/\/[^\s@?#]+\/$/.test(value.registry), `${label}.registry is invalid`)
  invariant(Array.isArray(value.keyids) && value.keyids.length > 0
    && value.keyids.every(keyid => typeof keyid === 'string' && /^SHA256:[A-Za-z0-9+/]+$/.test(keyid))
    && JSON.stringify(value.keyids) === JSON.stringify([...new Set(value.keyids)].sort()), `${label}.keyids is invalid`)
  return {
    lane: value.lane,
    repository: value.repository,
    workflow: value.workflow,
    tag: value.tag,
    registry: value.registry,
    keyids: [...value.keyids],
    packages,
  }
}

function canonicalProvenance(value, label = 'upgrade provenance') {
  if (value && typeof value === 'object' && !Array.isArray(value) && 'lane' in value) return canonicalNpmLaneProvenance(value, label)
  exactKeys(value, PROVENANCE_KEYS, label)
  invariant(value.repository === 'ajenchen/design-system', `${label}.repository is invalid`)
  invariant(value.workflow === '.github/workflows/release.yml', `${label}.workflow is invalid`)
  const packages = canonicalPackages(value.packages, `${label}.packages`)
  invariant(packages.every(item => item.version === packages[0].version), `${label}.packages do not bind one exact release version`)
  invariant(typeof value.tag === 'string' && value.tag === `v${packages[0].version}`, `${label}.tag is invalid`)
  invariant(GIT_OBJECT.test(value.tagObject || ''), `${label}.tagObject is invalid`)
  invariant(GIT_OBJECT.test(value.gitCommit || ''), `${label}.gitCommit is invalid`)
  invariant(GIT_OBJECT.test(value.gitTree || ''), `${label}.gitTree is invalid`)
  invariant(SHA256.test(value.bomSha256 || '') && value.releaseAssetDigest === `sha256:${value.bomSha256}`, `${label} immutable Release BOM binding is invalid`)
  invariant(SHA256.test(value.releaseSetSha256 || ''), `${label}.releaseSetSha256 is invalid`)
  // 兩個 finalizer evidence 資產屬 opt-in 高保證車道 —— 已 retired ceremony,標準 six-file
  // release 不產生(producer 端 verify-upgrade-provenance.mjs:670-671 即輸出 null,並將其排除
  // 出 releaseSetSha256)。契約:**有值 → 必為 sha256(present-but-wrong 仍 fail-closed);
  // 無值 → 必為 null(key 不得缺席,exactKeys 守閉合 shape);且兩者必成對**(對齊 producer
  // 配對律)。2026-08-05 修:原本無條件要求 sha256 → 標準 release 的 consumer 自動升級
  // 永遠不可能通過(WM 長期只能手動同步的真因)。
  for (const field of ['finalizationReceiptSha256', 'releaseTrustEvidenceSha256']) {
    invariant(value[field] === null || SHA256.test(value[field] || ''), `${label}.${field} is invalid`)
  }
  invariant((value.finalizationReceiptSha256 === null) === (value.releaseTrustEvidenceSha256 === null),
    `${label} finalization receipt requires its paired release trust evidence`)
  return {
    repository: value.repository,
    workflow: value.workflow,
    tag: value.tag,
    tagObject: value.tagObject,
    gitCommit: value.gitCommit,
    gitTree: value.gitTree,
    bomSha256: value.bomSha256,
    releaseAssetDigest: value.releaseAssetDigest,
    releaseSetSha256: value.releaseSetSha256,
    finalizationReceiptSha256: value.finalizationReceiptSha256,
    releaseTrustEvidenceSha256: value.releaseTrustEvidenceSha256,
    packages,
  }
}

function canonicalToolchain(value, label = 'upgrade toolchain') {
  exactKeys(value, TOOLCHAIN_KEYS, label)
  invariant(/^v\d+\.\d+\.\d+$/.test(value.node || ''), `${label}.node is invalid`)
  invariant(/^\d+\.\d+\.\d+$/.test(value.npm || ''), `${label}.npm is invalid`)
  return { node: value.node, npm: value.npm }
}

function canonicalMaterialization(value, label) {
  exactKeys(value, MATERIALIZATION_KEYS, label)
  invariant(Array.isArray(value.exactPaths) && Array.isArray(value.pathPrefixes), `${label} is invalid`)
  const exactPaths = value.exactPaths.map(normalizedPath)
  const pathPrefixes = value.pathPrefixes.map(prefix => {
    invariant(typeof prefix === 'string' && prefix.endsWith('/'), `${label} prefix must end in slash`)
    return `${normalizedPath(prefix.slice(0, -1))}/`
  })
  invariant(JSON.stringify(exactPaths) === JSON.stringify([...new Set(exactPaths)].sort()), `${label}.exactPaths must be sorted and unique`)
  invariant(JSON.stringify(pathPrefixes) === JSON.stringify([...new Set(pathPrefixes)].sort()), `${label}.pathPrefixes must be sorted and unique`)
  for (const exact of exactPaths) for (const prefix of pathPrefixes) {
    invariant(!exact.startsWith(prefix), `${label} exact path overlaps a tree prefix:${exact}:${prefix}`)
  }
  for (let left = 0; left < pathPrefixes.length; left += 1) for (let right = left + 1; right < pathPrefixes.length; right += 1) {
    invariant(!pathPrefixes[right].startsWith(pathPrefixes[left]), `${label} tree prefixes overlap:${pathPrefixes[left]}:${pathPrefixes[right]}`)
  }
  return { exactPaths, pathPrefixes }
}

function canonicalOperations(operations, label = 'upgrade operations') {
  invariant(Array.isArray(operations) && operations.length > 0, `${label} must be a non-empty array`)
  const normalized = operations.map((item, index) => {
    exactKeys(item, OPERATION_KEYS, `${label}[${index}]`)
    invariant(['A', 'M', 'D'].includes(item.status), `${label}[${index}].status is unsupported`)
    return { path: normalizedPath(item.path), status: item.status }
  })
  invariant(new Set(normalized.map(item => item.path)).size === normalized.length, `${label} contains duplicate paths`)
  invariant(JSON.stringify(normalized) === JSON.stringify([...normalized].sort((left, right) => compareUtf8Bytes(left.path, right.path))), `${label} must be sorted by path`)
  return normalized
}

// 2026-11-26(產品 canary 回報缺陷 1):升級交易原本只改根目錄 package.json,每個 app 的
// apps/*/package.json 仍鎖舊版,lock 因此替每個 app 各裝一份舊版巢狀副本。交易現在一併把 workspace
// manifest 的受管相依改成目標版號 —— 這些檔不在 DS 受管清單(materialization)裡,所以授權另列:
// 只認「重建時逐檔驗證過、只改了受管相依版號」的 workspace manifest,而且只認修改(M)。
function canonicalWorkspaceDependencyManifests(value, label = 'workspace dependency manifests') {
  invariant(Array.isArray(value), `${label} must be an array`)
  const paths = value.map((path) => {
    const normalized = normalizedPath(path)
    invariant(normalized !== 'package.json' && normalized.endsWith('/package.json') && !normalized.split('/').includes('node_modules'), `${label} contains a non-workspace manifest:${normalized}`)
    return normalized
  })
  invariant(JSON.stringify(paths) === JSON.stringify([...new Set(paths)].sort(compareUtf8Bytes)), `${label} must be sorted and unique`)
  return paths
}

export function stagedWorkspaceDependencyManifests(repository, baseRef, expectedVersion, operations) {
  const workspaceManifests = new Set(discoverWorkspaceManifestPaths(repository))
  const verified = []
  for (const { path, status } of operations) {
    if (status !== 'M' || !workspaceManifests.has(path)) continue
    const before = git(repository, ['show', `${baseRef}:${path}`])
    const after = git(repository, ['show', `:${path}`])
    assertDependencyOnlyManifestChange(before, after, expectedVersion, path)
    verified.push(path)
  }
  return canonicalWorkspaceDependencyManifests(verified)
}

function policyAllows(policy, path) {
  return policy.exactPaths.includes(path) || policy.pathPrefixes.some(prefix => path.startsWith(prefix))
}

function retirementAllows(retirements, path) {
  return retirements.some(surface => surface.kind === 'file' ? surface.path === path : path === surface.path || path.startsWith(`${surface.path}/`))
}

export function requiresReviewedBootstrap(path) {
  const normalized = normalizedPath(path)
  return requiresReviewedControlPlaneUpdate(normalized)
}

export function validateUpgradeOperations(operations, authority) {
  exactKeys(authority, AUTHORITY_KEYS, 'upgrade mutation authority')
  invariant(authority.schemaVersion === 1, 'upgrade mutation authority schema is unsupported')
  const previous = canonicalMaterialization(authority.previousMaterialization, 'previous materialization')
  const incoming = canonicalMaterialization(authority.incomingMaterialization, 'incoming materialization')
  invariant(Array.isArray(authority.retirementDeletes), 'upgrade retirement deletion authority is invalid')
  const retirements = authority.retirementDeletes.map((surface, index) => {
    exactKeys(surface, ['kind', 'path', 'sha256'], `retirement deletion[${index}]`)
    invariant(['file', 'tree'].includes(surface.kind) && SHA256.test(surface.sha256 || ''), `retirement deletion[${index}] is invalid`)
    return { kind: surface.kind, path: normalizedPath(surface.path), sha256: surface.sha256 }
  })
  invariant(JSON.stringify(retirements) === JSON.stringify([...retirements].sort((left, right) => compareUtf8Bytes(left.path, right.path))), 'retirement deletions must be sorted')
  const workspaceDependencyManifests = new Set(canonicalWorkspaceDependencyManifests(authority.workspaceDependencyManifests))
  const normalized = canonicalOperations(operations)
  for (const operation of normalized) {
    if (operation.status === 'M' && workspaceDependencyManifests.has(operation.path)) continue
    // 2026-08-12 GOV-UPGRADE-BOOTSTRAP-001 退役(canonical:AGENTS.md「簽章儀式對 standard
    // small-team release 已退役,不得阻斷」;policy 註解自承 reviewed lane 需非作者簽署,
    // 單人 fleet 結構上不可滿足 = 控制面更新永久死路)。補償控制完整:上游 protected main
    // + required CI、release 不可變 + 出處驗證(GOV-SUPPLY-002/003,本交易稍早已驗)、
    // 下游 consumer PR + required check。控制面改動以資料入 PR diff 受審;stderr 留痕。
    if (requiresReviewedBootstrap(operation.path)) {
      console.error(`INFO: release-bound control-plane update(GOV-UPGRADE-BOOTSTRAP-001 retired 2026-08-12): ${operation.path}`)
    }
    const before = policyAllows(previous, operation.path)
    const after = policyAllows(incoming, operation.path)
    const retired = retirementAllows(retirements, operation.path)
    if (operation.status === 'A') invariant(after, `GOV-UPGRADE-PATH-007: added path is outside incoming authority: ${operation.path}`)
    else if (operation.status === 'M') invariant(before && after, `GOV-UPGRADE-PATH-007: modified path is not retained governance authority: ${operation.path}`)
    else invariant((before && after) || retired, `GOV-UPGRADE-PATH-007: deleted path has no retained authority or current retirement tombstone: ${operation.path}`)
  }
  return normalized
}

export function buildUpgradeAuthority({ previousCorpus, incomingCorpus, provenance, toolchain, providerTransition = null, workspaceDependencyManifests = [] }) {
  const transition = providerTransition || validateInstalledProviderTransition(previousCorpus, incomingCorpus)
  invariant(transition.mode === 'upgrade', 'upgrade authority requires one monotonic lifecycle transition')
  const retirementDeletes = transition.retirements
    .flatMap(retirement => retirement.surfaces.map(surface => ({ kind: surface.kind, path: normalizedPath(surface.path), sha256: surface.sha256 })))
    .sort((left, right) => compareUtf8Bytes(left.path, right.path))
  invariant(new Set(retirementDeletes.map(item => item.path)).size === retirementDeletes.length, 'upgrade authority retirement paths are duplicated')
  return {
    schemaVersion: 1,
    previousCorpus: canonicalCorpusEvidence(previousCorpus.evidence, 'previous corpus evidence'),
    incomingCorpus: canonicalCorpusEvidence(incomingCorpus.evidence, 'incoming corpus evidence'),
    provenance: canonicalProvenance(provenance),
    toolchain: canonicalToolchain(toolchain),
    previousMaterialization: canonicalMaterialization(previousCorpus.manifest.consumer.materialization, 'previous materialization'),
    incomingMaterialization: canonicalMaterialization(incomingCorpus.manifest.consumer.materialization, 'incoming materialization'),
    retirementDeletes,
    workspaceDependencyManifests: canonicalWorkspaceDependencyManifests(workspaceDependencyManifests),
  }
}

export function upgradeAuthoritySha256(authority) {
  exactKeys(authority, AUTHORITY_KEYS, 'upgrade mutation authority')
  return sha256(JSON.stringify(authority))
}

export function validateUpgradeReceipt({
  receipt,
  patchBytes,
  expectedBaseSha,
  expectedVersion,
  expectedPatchSha256 = null,
  expectedTreeSha = null,
  expectedAuthoritySha256 = null,
  authority = null,
}) {
  exactKeys(receipt, RECEIPT_KEYS, 'GOV-UPGRADE-EVIDENCE-001: receipt')
  invariant(receipt.schemaVersion === 2, 'GOV-UPGRADE-EVIDENCE-001: unsupported receipt version')
  invariant(GIT_OBJECT.test(expectedBaseSha || '') && receipt.baseSha === expectedBaseSha, 'GOV-UPGRADE-EVIDENCE-002: receipt base SHA mismatch')
  invariant(VERSION.test(expectedVersion || '') && receipt.version === expectedVersion, 'GOV-UPGRADE-EVIDENCE-003: receipt version mismatch')
  invariant(SHA256.test(receipt.patchSha256 || '') && sha256(patchBytes) === receipt.patchSha256, 'GOV-UPGRADE-EVIDENCE-004: patch digest mismatch')
  if (expectedPatchSha256 !== null) invariant(SHA256.test(expectedPatchSha256) && receipt.patchSha256 === expectedPatchSha256, 'GOV-UPGRADE-EVIDENCE-004: receipt differs from certifier patch output')
  invariant(GIT_OBJECT.test(receipt.treeSha256 || ''), 'GOV-UPGRADE-EVIDENCE-005: tree identity is invalid')
  if (expectedTreeSha !== null) invariant(GIT_OBJECT.test(expectedTreeSha) && receipt.treeSha256 === expectedTreeSha, 'GOV-UPGRADE-EVIDENCE-005: receipt differs from certifier tree output')
  const operations = canonicalOperations(receipt.operations, 'receipt operations')
  const paths = receipt.paths.map(normalizedPath)
  invariant(JSON.stringify(paths) === JSON.stringify(operations.map(item => item.path)), 'GOV-UPGRADE-PATH-005: receipt paths differ from its closed operations')
  canonicalCorpusEvidence(receipt.previousCorpus, 'receipt previous corpus')
  canonicalCorpusEvidence(receipt.incomingCorpus, 'receipt incoming corpus')
  canonicalProvenance(receipt.provenance, 'receipt provenance')
  canonicalToolchain(receipt.toolchain, 'receipt toolchain')
  invariant(SHA256.test(receipt.authoritySha256 || ''), 'receipt authority digest is invalid')
  if (expectedAuthoritySha256 !== null) invariant(SHA256.test(expectedAuthoritySha256) && receipt.authoritySha256 === expectedAuthoritySha256, 'receipt differs from certifier authority output')
  if (authority !== null) {
    const digest = upgradeAuthoritySha256(authority)
    invariant(receipt.authoritySha256 === digest, 'receipt authority differs from protected-base reconstruction')
    invariant(JSON.stringify(receipt.previousCorpus) === JSON.stringify(authority.previousCorpus), 'receipt previous corpus differs from protected-base reconstruction')
    invariant(JSON.stringify(receipt.incomingCorpus) === JSON.stringify(authority.incomingCorpus), 'receipt incoming corpus differs from protected-base reconstruction')
    invariant(JSON.stringify(receipt.provenance) === JSON.stringify(authority.provenance), 'receipt provenance differs from protected-base reconstruction')
    invariant(JSON.stringify(receipt.toolchain) === JSON.stringify(authority.toolchain), 'receipt toolchain differs from protected-base reconstruction')
    validateUpgradeOperations(operations, authority)
  }
  return { ...receipt, paths, operations }
}

export function stagedUpgradeOperations(repository) {
  const raw = git(repository, ['diff', '--cached', '--name-status', '-z', '--no-renames'], { encoding: null })
  const tokens = raw.toString('utf8').split('\0')
  if (tokens.at(-1) === '') tokens.pop()
  invariant(tokens.length > 0 && tokens.length % 2 === 0, 'GOV-UPGRADE-PATH-003: staged name-status inventory is malformed or empty')
  const operations = []
  for (let index = 0; index < tokens.length; index += 2) {
    const status = tokens[index]
    invariant(['A', 'M', 'D'].includes(status), `GOV-UPGRADE-PATH-004: staged path has unsupported type/status:${status}`)
    operations.push({ path: normalizedPath(tokens[index + 1]), status })
  }
  return canonicalOperations(operations)
}

function stagedPatch(repository) {
  return git(repository, ['diff', '--cached', '--binary', '--full-index', '--no-ext-diff', '--no-textconv', '--no-renames'], { encoding: null })
}

function assertNoChangedSymlinkOrSubmodule(repository) {
  const summary = git(repository, ['diff', '--cached', '--summary', '--no-renames'])
  invariant(!/(?:create|mode change) mode (?:120000|160000)/.test(summary), 'GOV-UPGRADE-PATH-004: evidence contains a symlink/submodule mutation')
  const raw = git(repository, ['diff', '--cached', '--raw', '-z', '--no-renames'], { encoding: null }).toString('utf8')
  invariant(!/(?:^|\s)(?:120000|160000)\s/.test(raw), 'GOV-UPGRADE-PATH-004: evidence raw diff contains a symlink/submodule')
}

function stagedTree(repository) {
  return git(repository, ['write-tree']).trim()
}

function assertProtectedBase(repository, expectedBaseSha) {
  invariant(git(repository, ['rev-parse', 'HEAD']).trim() === expectedBaseSha, 'GOV-UPGRADE-SOURCE-003: checkout does not match the protected base')
  invariant(git(repository, ['diff', '--cached', '--name-only', '-z'], { encoding: null }).length === 0, 'GOV-UPGRADE-SOURCE-004: protected base index is dirty')
  const status = git(repository, ['status', '--porcelain=v1', '-z', '--untracked-files=all', '--ignore-submodules=none', '--no-renames'], { encoding: null })
  invariant(status.length === 0, 'GOV-UPGRADE-SOURCE-004: protected base worktree or untracked inventory is dirty')
}

export function assertLiveProtectedMain(repository, expectedBaseSha, remote = 'origin') {
  invariant(typeof remote === 'string' && /^[A-Za-z0-9._-]+$/.test(remote), 'GOV-UPGRADE-SOURCE-006: live-main remote is invalid')
  const remoteUrls = git(repository, [
    'config',
    '--local',
    '--no-includes',
    '--get-all',
    `remote.${remote}.url`,
  ]).trim().split(/\r?\n/).filter(Boolean)
  invariant(remoteUrls.length === 1, 'GOV-UPGRADE-SOURCE-006: live-main remote URL must resolve exactly once')
  let parsedRemote
  try {
    parsedRemote = new URL(remoteUrls[0])
  } catch {
    throw new Error('GOV-UPGRADE-SOURCE-006: live-main remote URL is invalid')
  }
  invariant(
    parsedRemote.protocol === 'https:'
      && parsedRemote.hostname.toLowerCase() === 'github.com'
      && !parsedRemote.username
      && !parsedRemote.password
      && !parsedRemote.port
      && !parsedRemote.search
      && !parsedRemote.hash
      && /^\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+(?:\.git)?$/.test(parsedRemote.pathname),
    'GOV-UPGRADE-SOURCE-006: live-main remote must be one credential-free canonical GitHub HTTPS URL',
  )
  const canonicalRemote = `https://github.com/${parsedRemote.pathname.replace(/^\/+/, '').replace(/\.git$/, '')}.git`
  const output = git(repository, ['ls-remote', '--exit-code', canonicalRemote, 'refs/heads/main']).trim()
  const lines = output.split(/\r?\n/).filter(Boolean)
  invariant(lines.length === 1, 'GOV-UPGRADE-SOURCE-006: live protected main did not resolve exactly once')
  const [sha, ref, ...extra] = lines[0].split(/\s+/)
  invariant(extra.length === 0 && ref === 'refs/heads/main' && GIT_OBJECT.test(sha || ''), 'GOV-UPGRADE-SOURCE-006: live protected main response is malformed')
  invariant(sha === expectedBaseSha, `GOV-UPGRADE-SOURCE-006: protected main moved after reconstruction:${expectedBaseSha}:${sha}`)
  return sha
}

export function assertProtectedPackageScripts(repository, expectedBaseSha, incomingRepository = repository) {
  const base = JSON.parse(git(repository, ['show', `${expectedBaseSha}:package.json`]))
  const incoming = JSON.parse(readFileSync(regularFile(join(incomingRepository, 'package.json'), 'upgrade package manifest'), 'utf8'))
  // 2026-08-12 GOV-UPGRADE-BOOTSTRAP-002 同族退役(理由同 001;package scripts 改動以資料
  // 入 PR diff 受 required check 審視,本交易期間執行的 scripts 仍出自 protected base)。
  if (!packageScriptsAreIdentical(base, incoming, {
    previousLabel: 'protected-base package manifest',
    incomingLabel: 'incoming package manifest',
  })) {
    console.error('INFO: release-bound package-scripts update carried as data(GOV-UPGRADE-BOOTSTRAP-002 retired 2026-08-12)')
  }
}

function readEvidence(evidenceDirectory) {
  const evidence = realpathSync(evidenceDirectory)
  const entries = readdirSync(evidence).sort()
  invariant(JSON.stringify(entries) === JSON.stringify(['receipt.json', 'upgrade.patch']), 'GOV-UPGRADE-EVIDENCE-006: evidence inventory must contain exactly receipt.json and upgrade.patch')
  const receiptPath = regularFile(join(evidence, 'receipt.json'), 'receipt')
  const patchPath = regularFile(join(evidence, 'upgrade.patch'), 'patch')
  return {
    evidence,
    receipt: JSON.parse(readFileSync(receiptPath, 'utf8')),
    patchBytes: readFileSync(patchPath),
  }
}

// 這份環境不繼承任何變數;唯一的例外是代理路由(2026-11-26,同族全修 M10):只放回 resolveGovernanceProxyForwarding 判定
// 不帶帳密的 HTTPS_PROXY / NO_PROXY,與 setup / 候選安裝的鎖定 npm 同一支判定(verified-exact-npm-runtime.mjs「代理轉送」)。
// registryPolicy / registryCredential(BL-217):鏡像網址只來自 protected base 提交的 governance/npm-registry.json;
// 要認證時只把那一行憑證寫進這份隔離的使用者 npmrc(0600、在重建用的暫存根底下、用完隨暫存根刪除)。
export function isolatedNpmEnvironment(root, baseEnvironment = process.env, {
  registryPolicy = CANONICAL_NPM_REGISTRY_POLICY,
  registryCredential = null,
} = {}) {
  invariant(registryCredential === null || (registryPolicy.mirror && typeof registryCredential?.line === 'string' && !registryCredential.line.includes('\n')), 'npm registry credential is only valid for a configured mirror')
  const forwarding = resolveGovernanceProxyForwarding(baseEnvironment)
  reportGovernanceProxyNoticesOnce(forwarding)
  const configRoot = join(root, '.npm-config')
  const cacheRoot = join(root, '.npm-cache')
  const homeRoot = join(root, '.npm-home')
  const temporaryRoot = join(root, '.npm-tmp')
  mkdirSync(configRoot, { mode: 0o700 })
  mkdirSync(cacheRoot, { mode: 0o700 })
  mkdirSync(homeRoot, { mode: 0o700 })
  mkdirSync(temporaryRoot, { mode: 0o700 })
  const user = join(configRoot, 'user.npmrc')
  const global = join(configRoot, 'global.npmrc')
  const config = [
    `registry=${registryPolicy.registry}`,
    'provenance=true',
    'ignore-scripts=true',
    'strict-ssl=true',
    'fund=false',
    'update-notifier=false',
    'color=false',
    'progress=false',
    '',
  ].join('\n')
  writeFileSync(user, registryCredential ? `${config}${registryCredential.line}\n` : config, { flag: 'wx', mode: 0o600 })
  writeFileSync(global, config, { flag: 'wx', mode: 0o600 })
  chmodSync(user, 0o600)
  chmodSync(global, 0o600)
  return Object.freeze({
    HOME: homeRoot,
    LANG: 'C',
    LC_ALL: 'C',
    LOGNAME: 'governance',
    NO_COLOR: '1',
    PATH: process.platform === 'win32'
      ? String(process.env.SystemRoot || 'C:\\Windows') + '\\System32'
      : '/usr/bin:/bin',
    TMPDIR: temporaryRoot,
    TZ: 'UTC',
    USER: 'governance',
    NPM_CONFIG_CACHE: cacheRoot,
    NPM_CONFIG_COLOR: 'false',
    NPM_CONFIG_FUND: 'false',
    NPM_CONFIG_USERCONFIG: user,
    NPM_CONFIG_GLOBALCONFIG: global,
    NPM_CONFIG_REGISTRY: registryPolicy.registry,
    NPM_CONFIG_IGNORE_SCRIPTS: 'true',
    NPM_CONFIG_PROGRESS: 'false',
    NPM_CONFIG_PROVENANCE: 'true',
    NPM_CONFIG_STRICT_SSL: 'true',
    NPM_CONFIG_UPDATE_NOTIFIER: 'false',
    ...(process.platform === 'darwin' ? { __CF_USER_TEXT_ENCODING: '0x1F5:0x0:0x0' } : {}),
    ...forwarding.forwarded,
  })
}

function prepareSandboxFromProtectedBase(repository, sandbox, expectedBaseSha) {
  mkdirSync(sandbox, { recursive: true, mode: 0o700 })
  git(repository, ['checkout-index', '--all', '--force', `--prefix=${sandbox}${sep}`])
  git(sandbox, ['init', '--quiet'])
  mkdirSync(join(sandbox, '.git', 'info'), { recursive: true })
  writeFileSync(join(sandbox, '.git', 'info', 'exclude'), 'node_modules/\n.governance-upgrade-journal.json\n')
  git(sandbox, ['config', 'core.autocrlf', 'false'])
  git(sandbox, ['config', 'core.filemode', 'true'])
  git(sandbox, ['add', '-A', '--', '.'])
  const baseTree = stagedTree(sandbox)
  const expectedTree = git(repository, ['rev-parse', `${expectedBaseSha}^{tree}`]).trim()
  invariant(baseTree === expectedTree, 'GOV-UPGRADE-SOURCE-005: disposable protected-base tree differs from the source commit')
  const commit = git(sandbox, ['commit-tree', baseTree, '-m', 'protected base'], {
    gitIdentity: {
      authorName: 'Governance verifier',
      authorEmail: 'governance-verifier@example.invalid',
      committerName: 'Governance verifier',
      committerEmail: 'governance-verifier@example.invalid',
      authorDate: '2000-01-01T00:00:00Z',
      committerDate: '2000-01-01T00:00:00Z',
    },
  }).trim()
  git(sandbox, ['symbolic-ref', 'HEAD', 'refs/heads/protected-base'])
  git(sandbox, ['update-ref', 'refs/heads/protected-base', commit])
  git(sandbox, ['reset', '--quiet', '--mixed', commit])
}

function exactInstalledUpgradePackages(repository, version, policy, registryPolicy = CANONICAL_NPM_REGISTRY_POLICY) {
  const lock = JSON.parse(readFileSync(regularFile(join(repository, 'package-lock.json'), 'reconstructed package lock'), 'utf8'))
  invariant(lock.lockfileVersion === 3 && lock.packages && typeof lock.packages === 'object' && !Array.isArray(lock.packages), 'reconstructed npm lock must use closed lockfileVersion 3')
  return policy.upgradePackages.map(name => {
    const entry = lock.packages[`node_modules/${name}`]
    // 官方網址,或設定的鏡像底下同名同版(npm 以鏡像為 registry 新增條目時寫鏡像網址,BL-217 實測);integrity 之後與 BOM 比。
    invariant(entry?.version === version && isRegistryTarballForPolicy(registryPolicy, entry?.resolved, name, version), `${name}: reconstructed lock is not the exact canonical npm artifact`)
    invariant(typeof entry.integrity === 'string', `${name}: reconstructed lock lacks integrity`)
    return { name, version: entry.version, integrity: entry.integrity }
  })
}

function temporaryRefreshCapability(projectDir, verifiedCorpus, providerTransition) {
  return authorizeDisposableProviderRefreshTransaction({
    projectDir,
    verifiedCorpus,
    providerTransition,
  })
}

// 一般網路的發版演練不跑升級後的 CI。沿用 setup 對候選鎖檔的 critical 判定，
// 不能把差集沒有新增、修補層抵銷差異或端點沒跑當成零。不再發出稽核請求。
export function upgradeAuditCounts(base, candidate) {
  let critical = null
  if (candidate instanceof Map) {
    critical = 0
    for (const [name, finding] of candidate) {
      if (isCriticalAuditFinding(finding)) critical += 1
      else invariant(['info', 'low', 'moderate', 'high'].includes(finding?.severity),
        `GOV-UPGRADE-DEPENDENCY-001:candidate npm audit has unknown severity:${name}`)
    }
  }
  return { baseFindings: base?.size ?? null, candidateFindings: candidate?.size ?? null, candidateCritical: critical }
}

export async function reconstructExpectedUpgrade({
  repository,
  expectedBaseSha,
  expectedVersion,
  releaseLookup = undefined,
  captureMaterialized = undefined,
  runtimeFactory = prepareVerifiedExactNpmRuntime,
  stopAfterDependencyAudit = false,
  // 只給 DS CI 的升級 dry-run(本機鏡像替本 commit 打包的候選簽章,BL-516);sync-all 與升級證據驗證不傳 = 內附的 npm 官方公鑰。
  npmReleaseKeys = undefined,
}) {
  invariant(typeof stopAfterDependencyAudit === 'boolean', 'stopAfterDependencyAudit must be a boolean')
  invariant(npmReleaseKeys === undefined || (Array.isArray(npmReleaseKeys) && npmReleaseKeys.length > 0), 'npmReleaseKeys must be a non-empty array when given')
  invariant(!(stopAfterDependencyAudit && captureMaterialized !== undefined), 'a dependency-audit dry run never materializes a candidate')
  const repo = canonicalRepositoryRoot(repository)
  assertNoRootNpmShrinkwrap(repo, { errorPrefix: 'GOV-UPGRADE-LOCK-001' })
  assertProtectedBase(repo, expectedBaseSha)
  // 下載來源只讀 protected base 提交的設定(不讀環境變數);憑證依設定指名的來源取。
  const registryPolicy = readNpmRegistryPolicy(repo)
  const registryCredential = resolveNpmRegistryCredential(registryPolicy)
  if (registryPolicy.mirror || registryPolicy.closedNetwork) console.error(`ℹ️  升級重建的 npm 下載來源:${describeNpmRegistryPolicy(registryPolicy)}`)
  const registry = registryPolicy.registry
  // 封閉網路宣告(BL-516):升級與安裝同一條規則 —— 不連 Sigstore / GitHub(經鏡像也不連官方);沒做的檢查逐項收進 skippedChecks,
  // 結束時(成敗都)印成同一個 GOV-NPM-REGISTRY-NOTICE 區塊。DS 兩個套件改以 npm registry 簽章驗(verifyNpmRegistryRelease)。
  const closedNetwork = registryPolicy.closedNetwork === true
  const skippedChecks = []
  const expectedNpmArtifact = resolveExactNpmRuntimeContract(repo, { registryPolicy })
  const trustPolicy = validateUpgradeTrustPolicy(JSON.parse(readFileSync(regularFile(join(repo, 'governance/lock.json'), 'protected-base governance lock'), 'utf8')).upgradeTrust)
  const temporaryRoot = realpathSync(mkdtempSync(join(tmpdir(), 'governance-upgrade-reconstruct-')))
  const sandbox = join(temporaryRoot, 'repository')
  let npmRuntime = null
  let migratedNpmRuntime = null
  try {
    prepareSandboxFromProtectedBase(repo, sandbox, expectedBaseSha)
    assertNoRootNpmShrinkwrap(sandbox, { errorPrefix: 'GOV-UPGRADE-LOCK-001' })
    const npmEnv = isolatedNpmEnvironment(temporaryRoot, process.env, { registryPolicy, registryCredential })
    invariant(typeof runtimeFactory === 'function', 'verified exact npm runtime factory must be a function')
    npmRuntime = await runtimeFactory({
      repositoryRoot: repo,
      parentDirectory: temporaryRoot,
      env: npmEnv,
      ...(registryPolicy.mirror ? { registryPolicy, registryCredential } : {}),
    })
    try {
      assertVerifiedExactNpmRuntimeCapability(npmRuntime, expectedNpmArtifact)
    } catch {
      invariant(false, 'verified exact npm runtime factory returned an invalid overlay-bound capability')
    }
    const { cli, toolchain } = npmRuntime
    // Reconstruct the previous corpus from the protected commit and its committed lock. The host
    // checkout's ignored node_modules (including npm itself) is intentionally never an authority.
    run(process.execPath, verifiedNpmNodeArgv(cli, [
      'ci', '--legacy-peer-deps', '--ignore-scripts', '--no-audit', '--no-fund',
      `--registry=${registry}`,
    ]), { cwd: sandbox, env: npmEnv, label: 'verified exact npm protected-base reconstruction' })
    // BL-197(2026-12-03):base 與候選的稽核用同一個口徑。npm audit 讀的是鎖檔(arborist loadVirtual),不是磁碟;
    // `npm ci` 原樣沿用 consumer 提交的鎖檔,候選那邊的 `npm install` 卻由同一個 verified npm 依 package.json(含 overrides)
    // 重算整份鎖檔。提交的鎖檔若沒跟上 package.json(例:改了 overrides 卻沒重算,npm ci 照收),同一棵 base 樹兩種口徑
    // 稽核結果不同,繼承的弱點被判成「這次升級新引入」(workspace 2026-12-02 main 0fb0373:外掛 0.7.0 底下的 glob 在提交的
    // 鎖檔裡是巢狀舊版,overrides 釘的 14.0.3 只在重算後生效 → 外掛與 react-vite 兩筆 package-not-vulnerable-in-base)。
    // 所以 base 稽核前先跑候選同一條指令、不帶新版號:之後兩邊唯一的差別就是這次升級改的版號。這一步只影響差集的
    // base 那一邊;候選的安裝、簽章、overlay 與完整性檢查一律照舊(兩面對照在 scripts/tests/test-verify-upgrade-evidence.mjs)。
    run(process.execPath, verifiedNpmNodeArgv(cli, [
      'install', '--legacy-peer-deps', '--ignore-scripts', '--no-audit', '--no-fund',
      `--registry=${registry}`,
    ]), { cwd: sandbox, env: npmEnv, label: 'verified exact npm protected-base lock normalization (the candidate install command without new versions)' })
    // 差集式弱點稽核(2026-09-30):升級前的 protected base 與升級後各跑一次同樣的 \`npm audit --json\`(同一時刻、
    // 同一份 advisory 資料庫、同一個 verified npm),只擋「這次升級新帶進來的」。原本這裡對升級後的樹跑 exact-shape
    // 認列(enforce),而執行的是 consumer protected main 上**凍結**的腳本 —— 它不可能認得發版之後才登記的通報,
    // 於是上游每發一則通報,連「帶著修補的那次升級」都裝不起來(beta.146 / 147 的 WM 同步連環 GOV-SUPPLY-005)。
    // 升級前就存在的弱點照樣印出來(owner 是 consumer 自己的安全更新,例如 Dependabot),不再擋住升級本身 ——
    // 對齊 GitHub dependency review「只擋 PR 新引入的」分工。完整性(lock 精確安裝 / 簽章 / overlay)照舊擋。
    const closedNetworkAdvisories = closedNetwork
      ? await probeMirrorAdvisoryEndpoint(registryPolicy, { authorization: registryCredential?.header ?? null })
      : null
    const baseVulnerabilityAudit = runPolicyVulnerabilityAudit({
      registryPolicy,
      closedNetworkAdvisories,
      run: (auditRegistry) => runAuditFindingsJson(cli, sandbox, {
        environment: npmEnv,
        label: 'protected-base',
        prefix: 'GOV-UPGRADE-DEPENDENCY-001',
        registry: auditRegistry,
      }),
    })
    const previousCorpus = validateInstalledForkCorpus(sandbox)
    // BL-194:目標版安裝會換掉 node_modules 裡的 DS,base 範本要在那之前讀。
    const baseTemplateManifest = readInstalledTemplatePackageManifest(sandbox)
    // 缺陷 1(2026-11-26):先把每個 workspace manifest 的受管相依改成目標版號、清掉舊版的巢狀 lock 條目,
    // 再走同一次鎖定安裝重算 lockfile —— 否則 npm 只改根目錄,替還鎖舊版的每個 app 各裝一份舊版副本。
    const workspaceManifests = discoverWorkspaceManifestPaths(sandbox)
    if (workspaceManifests.length) pinExactWorkspaceDependencies(sandbox, expectedVersion)
    run(process.execPath, verifiedNpmNodeArgv(cli, [
      'install',
      `@qijenchen/design-system@${expectedVersion}`,
      `@qijenchen/storybook-config@${expectedVersion}`,
      '--save-exact', '--legacy-peer-deps', '--ignore-scripts', '--no-audit', '--no-fund',
      `--registry=${registry}`,
    ]), { cwd: sandbox, env: npmEnv, label: 'protected-base exact npm install in disposable reconstruction' })
    // BL-194:範本管的安全釘版(overrides、npm-runtime-*-patch;BL-582 起含 devDependencies.npm)三方對照後對齊目標版範本,改了就以同一條 install 指令重算鎖檔。
    const sandboxManifestPath = regularFile(join(sandbox, 'package.json'), 'reconstructed package manifest')
    const sandboxManifestText = readFileSync(sandboxManifestPath, 'utf8')
    const securityPins = alignTemplateSecurityPins({
      consumer: JSON.parse(sandboxManifestText),
      baseTemplate: baseTemplateManifest,
      candidateTemplate: readInstalledTemplatePackageManifest(sandbox),
    })
    for (const note of securityPins.notes) console.error(`INFO: ${note}`)
    if (securityPins.changes.length) {
      for (const change of securityPins.changes) console.error(`INFO: security pins: ${change.field}.${change.key} ${JSON.stringify(change.from)} → ${JSON.stringify(change.to)} (target template)`)
      writeFileSync(sandboxManifestPath, `${JSON.stringify(securityPins.manifest, null, packageManifestIndent(sandboxManifestText))}\n`)
      run(process.execPath, verifiedNpmNodeArgv(cli, [
        'install', '--legacy-peer-deps', '--ignore-scripts', '--no-audit', '--no-fund',
        `--registry=${registry}`,
      ]), { cwd: sandbox, env: npmEnv, label: 'verified exact npm security pin migration (recompute the lock after aligning the template-managed pins)' })
    }
    // 套修補層的 runtime 由遷移後的這棵樹決定(BL-194 規格核對必修 1):釘版沒變 → 沿用 base 的 runtime;
    // 釘版遷移改了修補層(下游 7.5.22 → 範本 7.5.24)→ 依 sandbox 的 package.json + 重算的鎖檔另建一個已驗 runtime。
    // 只換「套用 / 驗證修補層」這一步;兩邊的稽核照舊用同一個 verified npm(cli),口徑不變。
    const overlay = await verifiedRuntimeForInstalledTree({
      treeRoot: sandbox,
      runtime: npmRuntime,
      registryPolicy,
      createRuntime: () => runtimeFactory({
        repositoryRoot: sandbox,
        parentDirectory: temporaryRoot,
        env: npmEnv,
        ...(registryPolicy.mirror ? { registryPolicy, registryCredential } : {}),
      }),
    })
    migratedNpmRuntime = overlay.created
    if (migratedNpmRuntime) console.error(`INFO: security pins: the npm security overlay is applied with a runtime verified against the migrated tree (npm ${migratedNpmRuntime.artifact.version}, secondary ${migratedNpmRuntime.artifact.securityOverlay.secondaryVersion})`)
    const installedOverlayReceipt = overlay.runtime.applyInstalledSecurityOverlay(sandbox)
    // 鏡像沒轉送公鑰端點時改以官方公鑰驗 registry 簽章與 attestation(兩件都驗,與 npm audit signatures 相同;
    // governance-dependency-bootstrap.mjs「鏡像的唯讀端點」),結果同一個形狀。
    const signatureAudit = await runPolicyRegistrySignatureAudit({
      root: sandbox,
      cli,
      environment: npmEnv,
      errorPrefix: 'GOV-UPGRADE-DEPENDENCY-001',
      registryPolicy,
      registryCredential,
      baseEnvironment: process.env,
      // 封閉網路宣告下整棵樹照安裝的規則(registry 自己的公鑰;沒有就提醒),BL-516
      allowClosedNetworkSkips: closedNetwork,
      runSignatureAudit: async (auditRegistry) => {
        let signatureJson
        try {
          signatureJson = run(process.execPath, verifiedNpmNodeArgv(cli, [
            ...GOVERNANCE_SIGNATURE_AUDIT_ARGS, `--registry=${auditRegistry}`,
          ]), { cwd: sandbox, env: npmEnv, label: 'protected-base npm signature audit' })
        } catch (error) {
          // 與 setup 同一支判定(BL-485):attestations 端點讀不成 JSON → 讀回那個網址、換成具名的儀器失效;照舊不跳過
          const diagnosis = await diagnoseNpmAttestationFailure(String(error?.message || error), {
            environment: process.env,
            registryPolicy,
            authorization: registryCredential?.header ?? null,
          })
          if (diagnosis) throw new Error(`${diagnosis}\n  (${String(error?.message || error)})`)
          throw error
        }
        // 宣告有證明卻一份都沒回 → 擋;只少發布證明 → 列出來(BL-1294)。回傳照舊是封閉的 { invalid, missing }
        const { invalid, missing, lackingPublish } = readVerifiedAttestations(signatureJson, { errorPrefix: 'GOV-UPGRADE-DEPENDENCY-001' })
        const notice = missingPublishAttestationNotice(await confirmMissingPublishAttestations(lackingPublish, { registryPolicy, authorization: registryCredential?.header ?? null }))
        if (notice) console.error(notice)
        return { invalid, missing }
      },
    })
    const auditReport = signatureAudit.result
    skippedChecks.push(...(signatureAudit.skipped ?? []))
    invariant(installedOverlayReceipt?.status === 'verified', 'GOV-UPGRADE-DEPENDENCY-001:npm security overlay was not verified on the reconstructed tree')
    // lock 只剩一份:每個 workspace 宣告與 lock 條目都是目標版號,巢狀的舊版副本不存在。
    if (workspaceManifests.length) verifyExactWorkspaceDependencies(sandbox, expectedVersion)
    const candidateVulnerabilityAudit = runPolicyVulnerabilityAudit({
      registryPolicy,
      closedNetworkAdvisories,
      run: (auditRegistry) => runAuditFindingsJson(cli, sandbox, {
        environment: npmEnv,
        label: 'candidate',
        prefix: 'GOV-UPGRADE-DEPENDENCY-001',
        registry: auditRegistry,
      }),
    })
    // 2026-11-28(workspace 0.1.0-beta.151 → 152 被誤擋):npm 內附的 tar / brace-expansion 兩邊用同一個修補層口徑比
    //(governance-dependency-bootstrap.mjs「修補層口徑」):base 鎖檔記修補層版本、交易在原裝磁碟上重算的鎖檔記原裝版本,
    // 磁碟內容其實相同。slot 只由上一步已驗過的 installedOverlayReceipt 推導;修補層範圍外的套件與節點照舊嚴格。
    // 封閉網路宣告、registry 沒有弱點端點(同一次探測,兩邊一定同為略過):差集沒得比,收進提醒,不擋(與安裝同一條規則)
    const vulnerabilityAuditSkipped = [baseVulnerabilityAudit, candidateVulnerabilityAudit].map((audit) => audit?.status === 'skipped-closed-network')
    invariant(vulnerabilityAuditSkipped[0] === vulnerabilityAuditSkipped[1], 'GOV-UPGRADE-DEPENDENCY-001:closed-network vulnerability audit ran on only one side of the upgrade diff')
    if (vulnerabilityAuditSkipped[0]) {
      skippedChecks.push(...(baseVulnerabilityAudit.skipped ?? []))
    } else {
      assertNoIntroducedAuditFindings(diffAuditFindings(baseVulnerabilityAudit.findings, candidateVulnerabilityAudit.findings, {
        installedOverlayReceipt,
      }), {
        prefix: 'GOV-UPGRADE-DEPENDENCY-001',
        subject: `upgrade to ${expectedVersion}`,
        baseLabel: 'the consumer protected base',
      })
    }
    const packages = exactInstalledUpgradePackages(sandbox, expectedVersion, trustPolicy, registryPolicy)
    // BL-197 發版前的升級 dry-run(0.1.0-beta.164 起;0.1.0-beta.166 起是 scripts/lib/registry-install-runner.mjs --mode=https-open --round=upgrade)停在這裡:
    // 差集已裁決(introduced 一律在上一行之前擋下)、候選是鎖檔精確安裝的那一份(packages 帶 integrity,呼叫端比對本 commit 打包的位元組)。
    // 之後的出處驗證要已發布的 GitHub Release 與 npm attestation,發版前不可能有,所以 dry-run 不往下走、也不產生任何可套用的證據。
    if (stopAfterDependencyAudit) {
      return Object.freeze({
        dryRun: 'dependency-audit',
        version: expectedVersion,
        packages: Object.freeze(packages.map((item) => Object.freeze({ ...item }))),
        securityPinChanges: Object.freeze(securityPins.changes.map((change) => Object.freeze({ ...change }))),
        ...upgradeAuditCounts(baseVulnerabilityAudit.findings, candidateVulnerabilityAudit.findings),
      })
    }
    const provenance = closedNetwork
      // 只連得到 npm 的車道(BL-516):不讀 GitHub Release、不驗 Sigstore;兩個升級套件的 npm registry 簽章以內附的官方公鑰驗
      ? await verifyNpmRegistryRelease({
        packages,
        version: expectedVersion,
        policy: trustPolicy,
        registryPolicy,
        registryAuthorization: registryCredential?.header ?? null,
        ...(npmReleaseKeys ? { keys: npmReleaseKeys } : {}),
      })
      : await verifyUpgradeProvenance({
        auditReport,
        packages,
        version: expectedVersion,
        policy: trustPolicy,
        ...(registryPolicy.mirror ? { registryPolicy, registryAuthorization: registryCredential?.header ?? null } : {}),
        // Consumer 升級走 ordinary 車道:tag→commit→tree + BOM + npm SLSA provenance;
        // GitHub-verified 簽章與 finalizer evidence 屬 opt-in 高保證 finalizer(RELEASE_HIGH_ASSURANCE)。
        ordinaryRelease: true,
        ...(releaseLookup ? { releaseLookup } : {}),
      })
    if (closedNetwork) {
      skippedChecks.push(`設計系統的發布來源:${packages.map((item) => `${item.name}@${item.version}`).join('、')} 只以 npm registry 簽章(DS 程式內附的 npm 官方公鑰 ${provenance.keyids.join('、')})確認是 npm 上那一版的正式位元組;GitHub Release BOM 與 Sigstore 來源證明要連得到 github.com 與 tuf-repo-cdn.sigstore.dev,這次沒有驗`)
    }
    const incomingCorpus = validateInstalledForkCorpus(sandbox)
    invariant(incomingCorpus.evidence.releaseVersion === expectedVersion, 'reconstructed incoming corpus release differs from requested exact version')
    const providerTransition = validateInstalledProviderTransition(previousCorpus, incomingCorpus)
    const transactionCapability = temporaryRefreshCapability(sandbox, incomingCorpus, providerTransition)
    const refresh = refreshLaunchers(sandbox, {
      dryRun: false,
      verifiedCorpus: incomingCorpus,
      providerTransition,
      transactionCapability,
    })
    invariant(!refresh?.error && !refresh?.skipped, `protected-base materializer did not converge:${refresh?.error || refresh?.skipped}`)
    assertProtectedPackageScripts(repo, expectedBaseSha, sandbox)
    git(sandbox, ['add', '-A', '--', '.'])
    assertNoChangedSymlinkOrSubmodule(sandbox)
    const operations = stagedUpgradeOperations(sandbox)
    const workspaceDependencyManifests = stagedWorkspaceDependencyManifests(sandbox, 'HEAD', expectedVersion, operations)
    const authority = buildUpgradeAuthority({ previousCorpus, incomingCorpus, provenance, toolchain, providerTransition, workspaceDependencyManifests })
    validateUpgradeOperations(operations, authority)
    if (captureMaterialized !== undefined) {
      invariant(typeof captureMaterialized === 'function', 'protected-base materialization capture must be a function')
      await captureMaterialized({
        sandbox,
        previousCorpus,
        incomingCorpus,
        providerTransition,
        provenance,
        toolchain,
        authority,
        operations,
      })
    }
    return {
      authority,
      authoritySha256: upgradeAuthoritySha256(authority),
      operations,
      paths: operations.map(item => item.path),
      patchBytes: stagedPatch(sandbox),
      treeSha256: stagedTree(sandbox),
    }
  } finally {
    for (const line of npmRegistryInstallNotices(registryPolicy, { skipped: [...new Set(skippedChecks)] })) console.error(line)
    try { migratedNpmRuntime?.cleanup?.() } finally {
      try { npmRuntime?.cleanup?.() } finally { rmSync(temporaryRoot, { recursive: true, force: true }) }
    }
  }
}

function verifyStagedTree({ repository, receipt, patchBytes, authority = null }) {
  assertNoChangedSymlinkOrSubmodule(repository)
  const operations = stagedUpgradeOperations(repository)
  invariant(JSON.stringify(operations) === JSON.stringify(receipt.operations), 'GOV-UPGRADE-PATH-003: applied operations differ from certified receipt')
  if (authority) validateUpgradeOperations(operations, authority)
  invariant(stagedTree(repository) === receipt.treeSha256, 'GOV-UPGRADE-TREE-002: independently applied tree differs from receipt')
  invariant(stagedPatch(repository).equals(patchBytes), 'GOV-UPGRADE-EVIDENCE-007: independently applied patch bytes differ from receipt artifact')
}

function applyVerifiedPatchTransaction({
  repository,
  expectedBaseSha,
  receipt,
  patchBytes,
  authority = null,
}) {
  let applied = false
  try {
    git(repository, ['apply', '--binary', '--index', '-'], { input: patchBytes, encoding: null })
    applied = true
    verifyStagedTree({ repository, receipt, patchBytes, authority })
  } catch (error) {
    if (!applied) throw error
    try {
      git(repository, ['apply', '--reverse', '--binary', '--index', '-'], { input: patchBytes, encoding: null })
      assertProtectedBase(repository, expectedBaseSha)
    } catch (rollbackError) {
      throw new AggregateError(
        [error, rollbackError],
        `GOV-UPGRADE-ROLLBACK-001: applied evidence failed post-verification and rollback did not restore the protected base; verification=${error.message}; rollback=${rollbackError.message}`,
      )
    }
    throw error
  }
}

export function upgradeVerificationSha256(receipt, patchBytes) {
  exactKeys(receipt, RECEIPT_KEYS, 'verified upgrade receipt')
  invariant(Buffer.isBuffer(patchBytes), 'verified upgrade patch must be bytes')
  const canonicalReceipt = Object.fromEntries(RECEIPT_KEYS.map(key => [key, receipt[key]]))
  return sha256(Buffer.concat([
    Buffer.from('protected-base-upgrade-verification-v1\0'),
    Buffer.from(JSON.stringify(canonicalReceipt)),
    Buffer.from('\0'),
    patchBytes,
  ]))
}

export async function verifyAndApplyUpgradeEvidence({
  repository,
  evidenceDirectory,
  expectedBaseSha,
  expectedVersion,
  expectedPatchSha256,
  expectedTreeSha,
  expectedAuthoritySha256,
  reconstruct = reconstructExpectedUpgrade,
  verificationOnly = false,
  liveMainRemote = null,
  liveMainVerifier = assertLiveProtectedMain,
}) {
  invariant(typeof liveMainVerifier === 'function', 'GOV-UPGRADE-SOURCE-006: live-main verifier must be callable')
  const repo = canonicalRepositoryRoot(repository)
  assertProtectedBase(repo, expectedBaseSha)
  const { receipt: rawReceipt, patchBytes } = readEvidence(evidenceDirectory)
  const basic = validateUpgradeReceipt({
    receipt: rawReceipt,
    patchBytes,
    expectedBaseSha,
    expectedVersion,
    expectedPatchSha256,
    expectedTreeSha,
    expectedAuthoritySha256,
  })
  const reconstructed = await reconstruct({ repository: repo, expectedBaseSha, expectedVersion })
  invariant(reconstructed.treeSha256 === basic.treeSha256, 'GOV-UPGRADE-TREE-003: certifier tree differs from protected-base reconstruction')
  invariant(reconstructed.patchBytes.equals(patchBytes), 'GOV-UPGRADE-EVIDENCE-007: certifier patch differs from protected-base reconstruction')
  invariant(JSON.stringify(reconstructed.operations) === JSON.stringify(basic.operations), 'GOV-UPGRADE-PATH-003: certifier operations differ from protected-base reconstruction')
  const receipt = validateUpgradeReceipt({
    receipt: basic,
    patchBytes,
    expectedBaseSha,
    expectedVersion,
    expectedPatchSha256,
    expectedTreeSha,
    expectedAuthoritySha256,
    authority: reconstructed.authority,
  })
  // Reconstruction can take many minutes. Re-prove both the local checkout and the live default
  // branch after it completes and before applying bytes or handing anything to a writer job.
  assertProtectedBase(repo, expectedBaseSha)
  if (liveMainRemote !== null) liveMainVerifier(repo, expectedBaseSha, liveMainRemote)
  const verificationSha256 = upgradeVerificationSha256(receipt, patchBytes)
  if (!verificationOnly) {
    applyVerifiedPatchTransaction({
      repository: repo,
      expectedBaseSha,
      receipt,
      patchBytes,
      authority: reconstructed.authority,
    })
  }
  return { ...receipt, verificationSha256 }
}

export function applyPreverifiedUpgradeEvidence({
  repository,
  evidenceDirectory,
  expectedBaseSha,
  expectedVersion,
  expectedPatchSha256,
  expectedTreeSha,
  expectedAuthoritySha256,
  expectedVerificationSha256,
  liveMainRemote,
  liveMainVerifier = assertLiveProtectedMain,
}) {
  const repo = canonicalRepositoryRoot(repository)
  assertProtectedBase(repo, expectedBaseSha)
  invariant(SHA256.test(expectedVerificationSha256 || ''), 'GOV-UPGRADE-EVIDENCE-008: trusted verification digest is invalid')
  invariant(typeof liveMainRemote === 'string', 'GOV-UPGRADE-SOURCE-006: apply mode requires a live-main remote')
  invariant(typeof liveMainVerifier === 'function', 'GOV-UPGRADE-SOURCE-006: live-main verifier must be callable')
  const { receipt: rawReceipt, patchBytes } = readEvidence(evidenceDirectory)
  const receipt = validateUpgradeReceipt({
    receipt: rawReceipt,
    patchBytes,
    expectedBaseSha,
    expectedVersion,
    expectedPatchSha256,
    expectedTreeSha,
    expectedAuthoritySha256,
  })
  invariant(
    upgradeVerificationSha256(receipt, patchBytes) === expectedVerificationSha256,
    'GOV-UPGRADE-EVIDENCE-008: evidence differs from the protected-base verification job',
  )
  assertProtectedBase(repo, expectedBaseSha)
  liveMainVerifier(repo, expectedBaseSha, liveMainRemote)
  applyVerifiedPatchTransaction({
    repository: repo,
    expectedBaseSha,
    receipt,
    patchBytes,
  })
  return { ...receipt, verificationSha256: expectedVerificationSha256 }
}

function syncReportIdentity(report, expectedVersion) {
  invariant(report && report.ok === true && report.mode === 'apply' && report.mutationAuthorized === true, 'certifier sync-all report is not a successful mutation receipt')
  invariant(report.target?.designSystem === expectedVersion && report.target?.storybook === expectedVersion, 'certifier sync-all report target differs from requested release')
  return {
    provenance: canonicalProvenance(report.provenance, 'certifier sync-all provenance'),
    toolchain: canonicalToolchain(report.toolchain, 'certifier sync-all toolchain'),
  }
}

export function certifyStagedUpgradeEvidence({
  repository,
  evidenceDirectory,
  previousRoot,
  syncReportPath,
  expectedBaseSha,
  expectedVersion,
}) {
  const repo = canonicalRepositoryRoot(repository)
  invariant(git(repo, ['rev-parse', 'HEAD']).trim() === expectedBaseSha, 'certifier checkout does not match protected base')
  const previousCorpus = validateInstalledForkCorpus(previousRoot)
  const incomingCorpus = validateInstalledForkCorpus(repo)
  invariant(incomingCorpus.evidence.releaseVersion === expectedVersion, 'certifier incoming corpus release differs from requested exact version')
  const identity = syncReportIdentity(JSON.parse(readFileSync(regularFile(syncReportPath, 'sync-all report'), 'utf8')), expectedVersion)
  const providerTransition = validateInstalledProviderTransition(previousCorpus, incomingCorpus)
  assertProtectedPackageScripts(repo, expectedBaseSha)
  const operations = stagedUpgradeOperations(repo)
  const workspaceDependencyManifests = stagedWorkspaceDependencyManifests(repo, expectedBaseSha, expectedVersion, operations)
  const authority = buildUpgradeAuthority({ previousCorpus, incomingCorpus, providerTransition, workspaceDependencyManifests, ...identity })
  validateUpgradeOperations(operations, authority)
  assertNoChangedSymlinkOrSubmodule(repo)
  const patchBytes = stagedPatch(repo)
  invariant(patchBytes.length > 0, 'certifier produced an empty upgrade patch')
  const receipt = {
    schemaVersion: 2,
    baseSha: expectedBaseSha,
    version: expectedVersion,
    patchSha256: sha256(patchBytes),
    treeSha256: stagedTree(repo),
    paths: operations.map(item => item.path),
    operations,
    previousCorpus: authority.previousCorpus,
    incomingCorpus: authority.incomingCorpus,
    provenance: authority.provenance,
    authoritySha256: upgradeAuthoritySha256(authority),
    toolchain: authority.toolchain,
  }
  validateUpgradeReceipt({ receipt, patchBytes, expectedBaseSha, expectedVersion, authority })
  const output = resolve(evidenceDirectory)
  invariant(!existsSync(output) || readdirSync(output).length === 0, 'certifier evidence output must be absent or empty')
  mkdirSync(output, { recursive: true, mode: 0o700 })
  assertNoSymlinkPath(dirname(output), output, 'certifier evidence directory', { allowMissing: false })
  writeFileSync(join(output, 'upgrade.patch'), patchBytes, { flag: 'wx', mode: 0o600 })
  writeFileSync(join(output, 'receipt.json'), `${JSON.stringify(receipt, null, 2)}\n`, { flag: 'wx', mode: 0o600 })
  return receipt
}

function parseCli(args) {
  const flags = new Set(['--certify-staged', '--verify-only', '--apply-preverified'])
  const values = new Set([
    '--repo', '--evidence', '--previous-root', '--sync-report', '--base-sha', '--version',
    '--expected-patch-sha256', '--expected-tree-sha', '--expected-authority-sha256',
    '--expected-verification-sha256', '--live-main-remote',
  ])
  const parsed = new Map()
  for (let index = 0; index < args.length; index += 1) {
    const token = args[index]
    invariant(flags.has(token) || values.has(token), `unknown or positional option:${token}`)
    invariant(!parsed.has(token), `duplicate option:${token}`)
    if (flags.has(token)) parsed.set(token, true)
    else {
      const value = args[index + 1]
      invariant(value && !value.startsWith('--'), `missing ${token}`)
      parsed.set(token, value)
      index += 1
    }
  }
  const modes = ['--certify-staged', '--verify-only', '--apply-preverified'].filter(flag => parsed.has(flag))
  invariant(modes.length === 1, 'exactly one evidence mode is required')
  const required = parsed.has('--certify-staged')
    ? ['--repo', '--evidence', '--previous-root', '--sync-report', '--base-sha', '--version']
    : [
        '--repo', '--evidence', '--base-sha', '--version', '--expected-patch-sha256',
        '--expected-tree-sha', '--expected-authority-sha256', '--live-main-remote',
        ...(parsed.has('--apply-preverified') ? ['--expected-verification-sha256'] : []),
      ]
  for (const flag of required) invariant(parsed.has(flag), `missing ${flag}`)
  if (!parsed.has('--certify-staged')) {
    invariant(!parsed.has('--previous-root') && !parsed.has('--sync-report'), 'writer mode may not accept certifier-only inputs')
  } else {
    invariant(
      !parsed.has('--expected-patch-sha256') && !parsed.has('--expected-tree-sha')
        && !parsed.has('--expected-authority-sha256') && !parsed.has('--expected-verification-sha256')
        && !parsed.has('--live-main-remote'),
      'certifier mode may not accept writer output bindings',
    )
  }
  if (parsed.has('--verify-only')) invariant(!parsed.has('--expected-verification-sha256'), 'verification mode may not accept a preverified digest')
  return parsed
}

async function main() {
  const args = parseCli(process.argv.slice(2))
  const common = {
    repository: resolve(args.get('--repo')),
    evidenceDirectory: resolve(args.get('--evidence')),
    expectedBaseSha: args.get('--base-sha'),
    expectedVersion: args.get('--version').replace(/^v/, ''),
  }
  const expected = {
    expectedPatchSha256: args.get('--expected-patch-sha256'),
    expectedTreeSha: args.get('--expected-tree-sha'),
    expectedAuthoritySha256: args.get('--expected-authority-sha256'),
  }
  const result = args.has('--certify-staged')
    ? certifyStagedUpgradeEvidence({
        ...common,
        previousRoot: resolve(args.get('--previous-root')),
        syncReportPath: resolve(args.get('--sync-report')),
      })
    : args.has('--verify-only')
      ? await verifyAndApplyUpgradeEvidence({
          ...common,
          ...expected,
          verificationOnly: true,
          liveMainRemote: args.get('--live-main-remote'),
        })
      : applyPreverifiedUpgradeEvidence({
          ...common,
          ...expected,
          expectedVerificationSha256: args.get('--expected-verification-sha256'),
          liveMainRemote: args.get('--live-main-remote'),
        })
  if (process.env.GITHUB_OUTPUT) {
    const output = regularFile(process.env.GITHUB_OUTPUT, 'GitHub step output')
    const lines = [
      `base_sha=${result.baseSha}`,
      `version=${result.version}`,
      `patch_sha256=${result.patchSha256}`,
      `tree_sha256=${result.treeSha256}`,
      `authority_sha256=${result.authoritySha256}`,
      ...(result.verificationSha256 ? [`verification_sha256=${result.verificationSha256}`] : []),
    ]
    writeFileSync(output, `${lines.join('\n')}\n`, { flag: 'a' })
  }
  const action = args.has('--certify-staged')
    ? 'upgrade evidence certified'
    : args.has('--verify-only')
      ? 'upgrade evidence independently reconstructed and verified'
      : 'preverified upgrade evidence applied'
  console.log(`${action} (${result.paths.length} paths)`)
}

if (isDirectRun(import.meta.url)) {
  Promise.resolve(main()).catch(error => { console.error(error.message); process.exit(1) })
}
